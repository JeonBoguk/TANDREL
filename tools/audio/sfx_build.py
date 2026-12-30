#!/usr/bin/env python3
"""CC0 묶음의 소리를 자르고 겹치고 다듬어 game/audio/sfx/<이름>_<번호>.mp3로 만든다. 새로 합성하는 소리는 없다.

    python3 tools/audio/sfx_build.py <묶음 폴더> [이름 ...]     # 이름을 적으면 그 소리만
    python3 tools/audio/sfx_build.py <묶음 폴더> --check        # 만든 파일을 다시 풀어 잰다

묶음 폴더에는 kenney-impact · kenney-rpg · kenney-ui · oga-rpg · vsco가 들어 있어야 한다(출처: game/audio/CREDITS.md).
한 벌 = 겹칠 소리의 목록. 소리 하나는 "파일" 또는 ("파일", {설정}):
    db 크기 · rate 빠르기(높이도 같이) · at 늦춤(초) · cut (처음, 끝)초 · fade 서서히 커지는 시간(초) · hp · lp 거르기(Hz)
필요한 것: ffmpeg, numpy, scipy.
"""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, resample_poly

RATE = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'game', 'audio', 'sfx')
LOUD, PEAK, GAP = -20.0, -2.0, 7.0   # 0.1초 창에서 잰 가장 큰 크기(LKFS)와 넘지 않을 꼭대기(dBFS). 소리마다의 크기는 sound.js의 표가 정한다
I, R, U, O, V = 'kenney-impact/', 'kenney-rpg/', 'kenney-ui/', 'oga-rpg/', 'vsco/'


def many(n, f):
    return [f(k) for k in range(n)]


SOUNDS = {
    # 걷기. 나무 · 돌 발소리는 낮은 울림뿐이라 휴대폰 스피커에서 들리지 않는다: 같은 재질의 가벼운 소리를 얹는다
    'step_grass': many(5, lambda k: [(f'{I}footstep_grass_00{k}.ogg', dict(hp=90, cut=(0, .4)))]),
    'step_dirt': [[(f'{R}footstep0{k}.ogg', dict(hp=90))] for k in (0, 1, 3, 7, 8)],
    'step_stone': many(5, lambda k: [(f'{I}footstep_concrete_00{k}.ogg', dict(hp=90)), (f'{I}impactPlate_light_00{k}.ogg', dict(db=-16, hp=400, cut=(0, .1)))]),
    'step_wood': many(5, lambda k: [(f'{I}footstep_wood_00{k}.ogg', dict(hp=80, db=-6)), (f'{I}impactWood_light_00{k}.ogg', dict(db=-5, rate=.8))]),
    'step_snow': many(5, lambda k: [(f'{I}footstep_snow_00{k}.ogg', dict(hp=90))]),
    # 일
    'axe': [[(f'{R}chop.ogg', dict(rate=r)), (f'{I}impactWood_heavy_00{k}.ogg', dict(db=-4, at=.046 / r, hp=60))] for k, r in ((0, 1), (1, .93), (3, 1.07))],
    'pick': [[(f'{I}impactMining_00{k}.ogg', dict(hp=60)), (f'{I}impactMetal_light_00{j}.ogg', dict(db=-9))] for k, j in ((0, 0), (1, 1), (3, 4))],
    'anvil': [[(f'{I}impactMetal_medium_00{k}.ogg', {}), (f'{I}impactBell_heavy_00{j}.ogg', dict(db=-7, rate=1.5)), (f'{I}impactMetal_light_00{k}.ogg', dict(db=-12))] for k, j in ((0, 3), (1, 2), (3, 0))],
    'knock': [[(f'{I}impactPlank_medium_00{k}.ogg', dict(hp=80, cut=(0, .3))), (f'{I}impactWood_medium_00{k}.ogg', dict(db=-3)), (f'{I}impactMetal_light_00{j}.ogg', dict(db=-15, cut=(0, .12)))] for k, j in ((0, 1), (1, 2), (3, 4))],
    'stone': [[(f'{I}impactPlate_medium_00{k}.ogg', dict(hp=80, cut=(0, .35)))] for k in (0, 1, 3)],
    'hoe': [[(f'{R}footstep0{k}.ogg', dict(rate=.74)), (f'{I}impactSoft_medium_00{k % 5}.ogg', dict(db=-9, at=.03, hp=60)), (f'{I}footstep_snow_00{k % 5}.ogg', dict(db=-6, at=.05, rate=.9, hp=200))] for k in (1, 3, 8)],
    'pot': [[(f'{R}metalPot1.ogg', dict(cut=(.08, .75)))], [(f'{R}metalPot2.ogg', dict(cut=(.27, .75)))], [(f'{R}metalPot3.ogg', dict(cut=(.05, .55)))]],
    'thud': [[(f'{I}impactWood_medium_00{k}.ogg', dict(rate=.82)), (f'{I}impactSoft_medium_00{k}.ogg', dict(db=-5, hp=50)), (f'{R}dropLeather.ogg', dict(db=-6, hp=120))] for k in (0, 2, 3)],
    'slam': [[(f'{I}impactWood_heavy_00{k}.ogg', dict(hp=50)), (f'{I}impactPlate_heavy_00{j}.ogg', dict(db=-3)), (f'{I}impactPlank_medium_00{k}.ogg', dict(db=-4, hp=80))] for k, j in ((0, 1), (1, 3), (3, 4))],
    # 살림
    'door': [[(f'{R}doorOpen_1.ogg', dict(hp=70, cut=(.02, .8)))], [(f'{R}doorOpen_2.ogg', dict(hp=70, cut=(.02, .8)))]],
    'door_shut': [[(f'{R}doorClose_{k}.ogg', dict(hp=70, cut=(0, .5)))] for k in (1, 2, 4)],
    'pickup': [[(f'{R}handleSmallLeather.ogg', {})], [(f'{R}handleSmallLeather2.ogg', {})], [(f'{R}cloth2.ogg', dict(hp=90, cut=(.04, .3)))]],
    'coin': [[f'{O}coin3.wav'], [(f'{O}coin3.wav', dict(rate=.94))], [(f'{O}coin2.wav', dict(cut=(0, .33)))]],
    'coins': [[(f'{R}handleCoins.ogg', dict(cut=(.1, .5)))], [f'{R}handleCoins2.ogg'], [(f'{O}coin2.wav', dict(cut=(.4, .95)))]],
    # 싸움
    'swing': [[f'{O}swing.wav'], [f'{O}swing2.wav'], [f'{O}swing3.wav']],
    'hit': [[(f'{I}impactPunch_medium_00{k}.ogg', dict(hp=60)), (f'{I}impactGeneric_light_00{k}.ogg', dict(db=-5))] for k in (0, 1, 3)],
    'hit_mid': [[(f'{I}impactPunch_heavy_00{k}.ogg', dict(hp=60)), (f'{I}impactGeneric_light_00{k}.ogg', dict(db=-4, rate=.9, at=.01))] for k in (0, 1, 3)],
    'hit_big': [[(f'{I}impactPunch_heavy_00{k}.ogg', dict(hp=50, rate=.86)), (f'{I}impactWood_heavy_00{k}.ogg', dict(db=-5, hp=50, at=.01)), (f'{I}impactPlate_medium_00{k}.ogg', dict(db=-9, at=.01))] for k in (0, 1, 2)],
    'roll': [[f'{O}cloth-heavy.wav'], [f'{O}cloth.wav']],
    'fall': [[(f'{O}cloth-heavy.wav', {}), (f'{I}impactSoft_heavy_000.ogg', dict(at=.12, db=-6, hp=45, cut=(0, .3))), (f'{R}dropLeather.ogg', dict(at=.1, hp=100))]],
    'magic': [[(f'{O}magic1.wav', dict(hp=90))]],
    # 창
    'open': [[(f'{R}bookOpen.ogg', dict(hp=80, db=6)), (f'{R}bookFlip3.ogg', dict(at=.04, db=-4))], [(f'{R}bookOpen.ogg', dict(hp=80, db=6, rate=1.07)), (f'{R}bookFlip2.ogg', dict(at=.02, cut=(.03, .3)))]],
    'close': [[f'{R}bookClose.ogg'], [f'{R}bookPlace3.ogg']],
    'page': [[f'{R}bookFlip2.ogg'], [f'{R}bookFlip3.ogg'], [(f'{R}bookFlip1.ogg', dict(cut=(.28, .69)))]],
    'letter': [[(f'{R}bookFlip3.ogg', dict(rate=1.12)), (f'{R}bookPlace1.ogg', dict(at=.14, db=-14, rate=1.25))], [(f'{R}bookFlip2.ogg', dict(rate=1.15, cut=(.03, .3))), (f'{R}bookPlace1.ogg', dict(at=.2, db=-20, rate=1.2))]],
    'tap': [[f'{U}click_001.ogg'], [f'{U}click_002.ogg'], [f'{U}click_003.ogg']],
    'no': [[(f'{I}impactWood_light_00{k}.ogg', dict(rate=.8)), (f'{I}impactWood_light_00{k}.ogg', dict(rate=.71, at=.1))] for k in (1, 3)],
    'bell': [[(f'{I}impactBell_heavy_001.ogg', dict(rate=2.2)), (f'{I}impactBell_heavy_001.ogg', dict(rate=2.94, at=.2, db=-1))]],
    'good': [[f'{U}confirmation_001.ogg']],
    'great': [[f'{U}confirmation_001.ogg', (f'{U}confirmation_001.ogg', dict(rate=1.335, at=.2))]],
    # 물가 · 잔칫날 놀이
    'plop': [[(f'{O}bubble.wav', dict(cut=(.03, .22))), (f'{U}drop_004.ogg', dict(rate=.6, db=-3))], [(f'{O}bubble2.wav', dict(cut=(.05, .2))), (f'{U}drop_003.ogg', dict(rate=.55, db=-3))], [(f'{O}bubble3.wav', dict(cut=(.04, .2))), (f'{U}drop_002.ogg', dict(rate=.5, db=-3))]],
    'nib': [[(f'{U}drop_00{k}.ogg', dict(rate=.9))] for k in (2, 3)],
    'bite': [[(f'{O}bubble3.wav', dict(rate=.8, cut=(.04, .33))), (f'{U}drop_003.ogg', dict(rate=.42))]],
    'slap': [[f'{O}slime5.wav'], [f'{O}slime4.wav'], [(f'{O}slime2.wav', dict(cut=(0, .16)))]],
    'reel': [[(f'{R}metalClick.ogg', dict(cut=(.262, .31)))], [(f'{R}metalLatch.ogg', dict(cut=(.03, .085)))]],
    'creak': [[(f'{R}creak3.ogg', dict(cut=(.02, .25)))], [(f'{R}creak1.ogg', dict(cut=(.36, .56)))], [(f'{R}creak2.ogg', dict(cut=(0, .2)))], [(f'{R}creak2.ogg', dict(cut=(.5, .67)))]],
    'snap': [[f'{U}pluck_002.ogg', (f'{O}swing2.wav', dict(rate=1.5, db=-4)), (f'{I}impactWood_light_000.ogg', dict(rate=1.3, db=-3))]],
    'stick': [[(f'{I}impactWood_medium_00{k}.ogg', dict(rate=1.1)), (f'{I}impactWood_light_00{k}.ogg', dict(db=-3)), (f'{I}impactGeneric_light_00{k}.ogg', dict(db=-9, rate=1.4))] for k in (0, 2, 4)],
    # 음이 있는 소리: 벌마다 높이가 다르다. 높이를 다시 재어 sound.js의 NOTES에 적는다. 바이올린은 활이 자리 잡은 고른 가운데를 쓴다
    'pluck': [[(f'{V}KSHarp_D4_mf.wav', dict(hp=80, cut=(0, 1.35)))], [(f'{V}KSHarp_A4_mf.wav', dict(hp=80, cut=(0, 1.85)))]],
    'bow': [[(f'{V}LLVln_ArcoVib_C4_p.wav', dict(hp=150, cut=(7.65, 8.95), fade=.06))], [(f'{V}LLVln_ArcoVib_G4_p.wav', dict(hp=150, cut=(8.7, 10.45), fade=.06))]],
}


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'],
                         stdin=subprocess.DEVNULL, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def layer(base, spec, cache):
    name, o = spec if isinstance(spec, tuple) else (spec, {})
    if name not in cache:
        cache[name] = load(os.path.join(base, name))
    x = cache[name]
    if 'cut' in o:
        a, b = (int(v * RATE) for v in o['cut'])
        x = x[a:b].copy(); n = min(len(x), int(.012 * RATE)); x[-n:] *= np.linspace(1, 0, n)
        if a:
            m = int(o.get('fade', .002) * RATE); x[:m] *= np.linspace(0, 1, m)
    if o.get('rate', 1) != 1:
        q = round(o['rate'] * 200); x = resample_poly(x, 200, q)   # 빨리 틀면 높아지고 짧아진다
    for key, kind in (('hp', 'highpass'), ('lp', 'lowpass')):
        if o.get(key):
            x = sosfilt(butter(2, o[key], kind, fs=RATE, output='sos'), x)
    return np.r_[np.zeros(int(o.get('at', 0) * RATE)), x / (np.abs(x).max() or 1) * 10 ** (o.get('db', 0) / 20)]


def kweight(x):   # ITU-R BS.1770 거르기 (44.1kHz 값은 양선형 변환으로 다시 구한다)
    def shelf(f0, g, q):
        a, w = 10 ** (g / 40), 2 * np.pi * f0 / RATE; al, c, s = np.sin(w) / (2 * q), np.cos(w), 2 * np.sqrt(a) * np.sin(w) / (2 * q)
        b = [a * ((a + 1) + (a - 1) * c + s), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - s)]
        d = [(a + 1) - (a - 1) * c + s, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - s]
        return np.array(b) / d[0], np.array(d) / d[0]
    def high(f0, q):
        w = 2 * np.pi * f0 / RATE; al, c = np.sin(w) / (2 * q), np.cos(w); a0 = 1 + al
        return np.array([(1 + c) / 2, -(1 + c), (1 + c) / 2]) / a0, np.array([1, -2 * c / a0, (1 - al) / a0])
    return lfilter(*high(38.1, .5), lfilter(*shelf(1681.97, 4.0, .7072), x))


def loud(x, win=.1):
    """가장 큰 0.1초의 크기 (LKFS). 0.4초보다 짧은 소리가 많아 규격의 창을 줄여 쓴다"""
    y = kweight(np.r_[x, np.zeros(int(win * RATE))]) ** 2; c = np.cumsum(np.r_[0, y]); n = int(win * RATE)
    return -0.691 + 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)


def small(x):
    """작은 스피커(휴대폰)로 들릴 크기: 300Hz 아래를 뺀 크기"""
    return loud(sosfilt(butter(4, 300, 'highpass', fs=RATE, output='sos'), x))


def lift(x):
    """낮은 울림뿐인 소리는 휴대폰에서 사라진다: 작은 스피커 크기가 전체보다 GAP 넘게 작으면 낮은 쪽을 그만큼 덜어 낸다"""
    low = sosfilt(butter(1, 250, 'lowpass', fs=RATE, output='sos'), x)
    for db in range(0, 19, 2):
        y = x - low * (1 - 10 ** (-db / 20))
        if loud(y) - small(y) <= GAP:
            break
    return y


def make(base, layers, cache):
    parts = [layer(base, s, cache) for s in layers]
    x = np.zeros(max(map(len, parts)))
    for p in parts:
        x[:len(p)] += p
    x = lift(x); pk = np.abs(x).max(); on = np.nonzero(np.abs(x) > pk * .02)[0]
    x = x[max(0, on[0] - 44):]                                          # 앞의 빈 소리: 1ms만 남긴다
    e = np.convolve(np.abs(x), np.ones(441) / 441, 'same'); end = np.nonzero(e > e.max() * .01)[0][-1]
    x = x[:min(len(x), end + 441)]; n = min(len(x) // 3, int(.03 * RATE)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    x *= 10 ** ((LOUD - loud(x)) / 20); top = 10 ** (PEAK / 20)
    if np.abs(x).max() > top:                                           # 뾰족한 꼭대기는 4dB까지만 눌러 담고, 그래도 넘으면 통째로 줄인다
        x *= min(1, top * 10 ** (4 / 20) / np.abs(x).max()); k = top * .7
        a = np.abs(x); x = np.where(a > k, np.sign(x) * (k + (top - k) * np.tanh((a - k) / (top - k))), x)
    return x


def measure(path):
    x = load(path); pk = np.abs(x).max(); on = np.nonzero(np.abs(x) > pk * .05)[0]
    return dict(ms=len(x) / RATE * 1000, on=on[0] / RATE * 1000, pk=20 * np.log10(pk), loud=loud(x), small=small(x), kb=os.path.getsize(path) / 1024)


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    base, want = args[0], [a for a in args[1:] if a != '--check']
    os.makedirs(OUT, exist_ok=True); cache, total = {}, 0
    for name, sets in SOUNDS.items():
        if want and name not in want:
            continue
        for k, layers in enumerate(sets, 1):
            path = os.path.join(OUT, f'{name}_{k}.mp3')
            if '--check' not in args:
                pcm = make(base, layers, cache).astype(np.float32).tobytes()
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-i', '-', '-map_metadata', '-1',
                                '-c:a', 'libmp3lame', '-b:a', '96k', path], input=pcm, check=True)
            m = measure(path); total += m['kb']
            print(f"{name}_{k:<2} {m['ms']:6.0f}ms 앞 {m['on']:3.0f}ms 꼭대기 {m['pk']:6.1f} 크기 {m['loud']:6.1f} 작은 스피커 {m['small']:6.1f} {m['kb']:5.1f}KB")
    print(f'모두 {total:.0f}KB')


if __name__ == '__main__':
    main()
