#!/usr/bin/env python3
"""ABC 악보를 소리 파일(wav)로 뽑는다. abc2midi · fluidsynth · 사운드폰트 없이 numpy로 악기를 흉내 낸다.

    python tools/audio/abc_synth.py audio/src/iron_town.abc            # → audio/src/iron_town.wav
    python tools/audio/abc_synth.py audio/src/iron_town.abc -o out.wav --loop
    python tools/audio/abc_synth.py audio/src/*.abc --check            # 마디 수와 마디 길이만 본다

선율을 들어 보고 Flow Music의 Cover에 올리기 위한 소리다. 게임에는 넣지 않는다(docs/AUDIO.md 3장).
--loop는 끝에 남는 울림을 처음에 겹쳐 되풀이해 들을 수 있게 만든다.
악기 이름은 abc_render.py의 표를 그대로 쓴다. 박과 세기는 악보마다 정해진 씨앗으로 조금 흔든다(같은 악보면 같은 소리).
필요한 것: numpy, scipy.
"""
import argparse, os, re, sys, zlib
from fractions import Fraction as Fr
import numpy as np
from scipy.signal import butter, lfilter, oaconvolve, sosfilt
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abc_render import INSTRUMENTS
from sfx_build import kweight

R = 44100
TWO = 2 * np.pi

# ---------------------------------------------------------------- 악보 읽기
SHARPS = 'FCGDAEB'
MODES = {'': 0, 'maj': 0, 'ion': 0, 'mix': -1, 'dor': -2, 'm': -3, 'min': -3, 'aeo': -3, 'phr': -4, 'loc': -5, 'lyd': 1}
FIFTHS = {'C': 0, 'G': 1, 'D': 2, 'A': 3, 'E': 4, 'B': 5, 'F#': 6, 'F': -1, 'Bb': -2, 'Eb': -3, 'Ab': -4, 'Db': -5}
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
TOKEN = re.compile(r"(?P<bar>\|)|(?P<rest>z)|(?P<chord>\[(?:[\^_=]*[A-Ga-g][,']*)+\])|(?P<note>[\^_=]*[A-Ga-g][,']*)|(?P<bad>[^\s])")
LEN = re.compile(r'(\d*)(/\d*)?(-?)')


def key_of(text):
    m = re.match(r'([A-G][#b]?)\s*([A-Za-z]*)', text)
    n = FIFTHS[m.group(1)] + MODES[m.group(2).lower()[:3]]
    return {c: 1 for c in SHARPS[:n]} if n >= 0 else {c: -1 for c in SHARPS[::-1][:-n]}


def read(path):
    """성부마다 [(시작 박, 길이 박, [음 높이…])]. 박은 4분음표가 1"""
    head, voices, v, unit = {}, [], None, Fr(1, 8)
    for ln, line in enumerate(open(path, encoding='utf-8').read().split('\n'), 1):
        line = line.strip()
        if m := re.match(r'([A-Za-z]):\s*(.*)', line):
            k, val = m.groups()
            if k == 'V': v = dict(name=val.split('name=')[-1], inst='피아노', vol=1.0, key=head['K'], notes=[], bars=[], at=Fr(0), tie={}); voices.append(v)
            elif k == 'K' and v: v['key'] = key_of(val)
            elif k == 'K': head['K'] = key_of(val)
            else: head[k] = val
            continue
        if line.startswith('%%MIDI'):
            w = line.split()
            if w[1] == 'program': v['inst'] = w[2]
            elif w[1] == 'channel' and w[2] == '10': v['inst'] = '타악'
            elif w[1] == 'control' and w[2] == '7': v['vol'] = int(w[3]) / 100
            continue
        if not line or line.startswith('%'): continue
        unit = Fr(head.get('L', '1/8')); pos, acc, start = 0, {}, v['at']
        while pos < len(line):
            m = TOKEN.search(line, pos)
            if not m: break
            pos = m.end()
            if m.group('bad'): sys.exit(f"{path} {ln}줄: 모르는 글자 {m.group('bad')!r}")
            if m.group('bar'): v['bars'].append(v['at'] - start); start, acc = v['at'], {}; continue
            q = LEN.match(line, pos); pos = q.end()
            d = Fr(int(q.group(1) or 1)) * unit * 4
            if q.group(2): d /= int(q.group(2)[1:] or 2)
            if not m.group('rest'):
                ps = []
                for a, c, o in re.findall(r"([\^_=]*)([A-Ga-g])([,']*)", m.group(0)):
                    p = 60 + STEP[c.upper()] + (12 if c.islower() else 0) + 12 * (o.count("'") - o.count(','))
                    if a: acc[p] = {'^': 1, '_': -1, '=': 0}[a[0]] * len(a)
                    ps.append(p + acc.get(p, v['key'].get(c.upper(), 0)))
                tied = v['tie'] if v['tie'].get('end') == v['at'] and v['tie']['ps'] == ps else None
                if tied: n = v['notes'][-1]; v['notes'][-1] = (n[0], n[1] + d, ps)
                else: v['notes'].append((v['at'], d, ps))
                v['tie'] = dict(end=v['at'] + d, ps=ps) if q.group(3) else {}
            v['at'] += d
    beat, bpm = head['Q'].split('='); head['spb'] = 60 / float(bpm) / float(Fr(beat) * 4)   # 4분음표 한 박의 초
    head['bar'] = Fr(head['M']) * 4
    return head, voices


def check(path):
    head, voices = read(path); n = len(voices[0]['bars']); bad = []
    for v in voices:
        if len(v['bars']) != n: bad.append(f"{v['name']}: 마디 {len(v['bars'])} (첫 성부는 {n})")
        bad += [f"{v['name']} {i + 1}마디: {float(b)}박 (한 마디 {float(head['bar'])}박)" for i, b in enumerate(v['bars']) if b != head['bar']]
        if v['inst'] != '타악' and v['inst'] not in INSTRUMENTS: bad.append(f"모르는 악기 {v['inst']}")
    return head, voices, n, bad


# ---------------------------------------------------------------- 도구
def filt(x, kind, f, order=2): return sosfilt(butter(order, np.clip(np.asarray(f) / (R / 2), 1e-4, 0.98), kind, output='sos'), x)
def body(x, peaks):
    """울림통: 몇 군데 높이가 더 울린다. peaks = [(높이, 폭, 크기)]"""
    y = x.copy()
    for f, w, g in peaks: y += g * filt(x, 'band', (f - w / 2, f + w / 2), 1)
    return y
def fade(x, n0, n1):
    if n0: x[:n0] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(n0) / n0)
    if n1: x[-n1:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(n1) / n1)
    return x


# ---------------------------------------------------------------- 뜯거나 때리는 소리: 음 하나씩
def pluck(f, dur, vel, rng, bright, t60, where, ring, peaks, knock):
    """줄 하나: 한 주기의 모양을 만들어 되돌리며 줄인다(Karplus-Strong). where = 뜯는 자리(줄 길이의 몇)"""
    n = int(R * (min(dur, ring) + min(ring, t60) * 0.7 + 0.2)); P = R / f
    k = np.arange(1, max(2, int(min(R * 0.45, 9000) / f)) + 1); tilt = np.exp(-k * f / (bright * (0.6 + 0.8 * vel)))
    a = np.abs(np.sin(np.pi * k * (where + rng.normal(0, 0.006)))) / k ** 0.75 * tilt; ph = rng.uniform(-0.5, 0.5, len(k)) + np.pi / 2
    t = np.arange(int(P * 1.25) + 1) / P; ex = (a[:, None] * np.sin(TWO * k[:, None] * t + ph[:, None])).sum(0) * np.clip(np.minimum(t / 0.25, (1.25 - t) / 0.25), 0, 1)   # 앞뒤를 비스듬히 겹쳐 돌 때마다 튀지 않게
    s = 0.06 + 0.10 * min(1, 700 / bright * 1.2)   # 높은 배음일수록 빨리 준다
    d = P - 1 - 1; i = int(d); u = d - i + 1       # 고르기 거름 1표본 + 끼워 넣기 1표본
    lag = np.array([-(u - 1) * (u - 2) * (u - 3) / 6, u * (u - 2) * (u - 3) / 2, -u * (u - 1) * (u - 3) / 2, u * (u - 1) * (u - 2) / 6])
    c = np.convolve(lag, [s / 2, 1 - s, s / 2]) * 10 ** (-3 / (f * t60))
    x = np.zeros(n); x[:len(ex)] = ex
    y = lfilter([1.0], np.concatenate([[1.0], np.zeros(i - 1), -c]), x)
    y = body(y / (np.abs(y).max() + 1e-9), peaks)
    if knock: m = int(0.03 * R); y[:m] += knock * vel * filt(rng.normal(0, 1, m), 'low', 900) * np.exp(-np.arange(m) / (0.006 * R)) * 3
    end = int(R * (dur + 0.12)) if ring < 1 else n   # 류트는 다음 음에서 손으로 막는다, 하프는 울리게 둔다
    y = y[:min(n, max(end, int(R * min(ring, dur + ring))))]
    return fade(y, int((0.0035 if ring > 1 else 0.0014) * R), min(len(y) // 2, int(0.12 * R)))   # 손끝으로 뜯어 시작이 날카롭지 않다

LUTE = [(118, 40, 0.8), (225, 60, 0.7), (430, 120, 0.4), (2300, 1200, 0.25)]
HARP = [(160, 80, 0.5), (320, 140, 0.35)]
def lute(f, d, v, g): return pluck(f, d, v, g, 2300, 2.6 * (220 / f) ** 0.45, 0.17, 0.5, LUTE, 0.10) + 0
def guitar(f, d, v, g): return pluck(f, d, v, g, 1500, 3.0 * (220 / f) ** 0.45, 0.26, 0.6, LUTE, 0.08)
def harp(f, d, v, g): return pluck(f, d, v, g, 1700, 3.6 * (261 / f) ** 0.6, 0.38, 2.4, HARP, 0.03)
def dulcimer(f, d, v, g):
    a = pluck(f * 1.0007, d, v, g, 3800, 2.4 * (261 / f) ** 0.5, 0.11, 1.6, HARP, 0.05); b = pluck(f * 0.9993, d, v, g, 3800, 2.4 * (261 / f) ** 0.5, 0.11, 1.6, HARP, 0)
    n = min(len(a), len(b)); return (a[:n] + b[:n]) / 2

def piano(f, dur, vel, rng):
    """배음을 하나하나 더한다: 줄이 뻣뻣해 배음이 조금씩 높고, 처음엔 빨리 나중엔 천천히 준다"""
    n = int(R * (dur + 0.9)); t = np.arange(n) / R; B = 0.00035 * (f / 261) ** 1.4; y = np.zeros(n); T = 9.0 * (261 / f) ** 0.75
    for k in range(1, 40):
        fk = k * f * np.sqrt(1 + B * k * k)
        if fk > 11000: break
        a = abs(np.sin(np.pi * k * 0.122)) / k ** 1.05 * np.exp(-fk / (900 + 2600 * vel))
        if a < 1e-4: continue
        q = 1 + 0.22 * k; env = 0.8 * np.exp(-6.9 * t * q / (T * 0.45)) + 0.2 * np.exp(-6.9 * t * q / (T * 1.6)); w = TWO * fk * t; p = rng.uniform(0, 0.6)
        y += a * env * (np.sin(w * 1.00022 + p) + np.sin(w * 0.99978 + p + 0.3)) / 2
    y /= np.abs(y).max() + 1e-9; m = int(0.05 * R)
    y[:m] += 0.10 * vel * filt(rng.normal(0, 1, m), 'low', 350) * np.exp(-np.arange(m) / (0.010 * R)) * 6
    r = int(R * dur); y[r:] *= np.exp(-np.arange(n - r) / (0.16 * R))   # 발판을 살짝 밟은 정도로 남긴다
    return fade(filt(y, 'low', 5200, 1), 30, int(0.05 * R))

def modes(f, ratios, amps, decays, n, rng, drop=0.0):
    t = np.arange(n) / R; bend = 1 + drop * np.exp(-t / 0.03); y = np.zeros(n)
    for r, a, d in zip(ratios, amps, decays): y += a * np.sin(TWO * np.cumsum(f * r * bend) / R + rng.uniform(0, 0.4)) * np.exp(-t * 6.9 / d)
    return y
def bell(f, dur, vel, rng):
    n = int(R * 5); y = modes(f, [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.16], [.5, 1, .55, .3, .6, .25, .15, .1], [6, 5, 3.5, 3, 2.6, 1.6, 1.1, .7], n, rng); return fade(y / 3, 60, R // 2)
def timpani(f, dur, vel, rng):
    n = int(R * 1.9); y = modes(f, [1, 1.5, 1.98, 2.44, 2.89], [1, .55, .32, .16, .08], [1.8, 1.2, .8, .5, .35], n, rng, 0.015); m = int(0.06 * R)
    y[:m] += 1.2 * vel * filt(rng.normal(0, 1, m), 'low', 700) * np.exp(-np.arange(m) / (0.009 * R)); return fade(y / 1.6, 40, R // 4)

# ---------------------------------------------------------------- 타악: 음 번호가 곧 악기다 (GM)
def burst(rng, n, lo, hi, tau, late=0.0):
    x = filt(rng.normal(0, 1, n), 'band', (lo, hi)); k = np.arange(n) - late * R; return x * np.where(k >= 0, np.exp(-np.maximum(k, 0) / (tau * R)), 0)
def drum(p, vel, rng):
    n = int(R * 0.9)
    if p in (35, 36):   # 큰북
        y = modes(62 * rng.normal(1, .006), [1, 1.59, 2.14, 2.65], [1, .42, .22, .1], [.62, .36, .25, .16], n, rng, 0.35) + 0.35 * vel * burst(rng, n, 120, 1100, 0.008); return y * 0.95
    if p == 38:         # 작은북 (줄 울림을 줄인 옛 북)
        return 0.55 * modes(185 * rng.normal(1, .008), [1, 1.6, 2.2], [1, .5, .25], [.24, .16, .1], n, rng, 0.06) + 0.5 * burst(rng, n, 900, 6500, 0.05) + 0.2 * burst(rng, n, 200, 900, 0.02)
    if p == 39:         # 손뼉: 몇 사람이 조금씩 어긋난다
        y = sum(rng.uniform(.5, 1) * burst(rng, n, rng.uniform(750, 1000), rng.uniform(2100, 3000), rng.uniform(.010, .018), max(0, rng.normal(.012, .008))) for _ in range(6)); return y * 0.55
    if p in (42, 44):   # 가죽 북의 테를 두드림
        return 0.5 * burst(rng, n, 1800, 5200, 0.012) + 0.25 * modes(820, [1, 1.47], [1, .5], [.05, .04], n, rng)
    if p == 54:         # 탬버린: 짤랑이 여러 짝
        y = 0.35 * burst(rng, n, 5200, 13000, 0.045) + 0.12 * burst(rng, n, 5200, 13000, 0.12)
        for _ in range(7): y += 0.035 * modes(rng.uniform(5200, 10500), [1], [1], [rng.uniform(.12, .3)], n, rng)
        return y + 0.18 * modes(230, [1, 1.6], [1, .4], [.12, .08], n, rng)
    if p in (67, 68):   # 모루: 배음이 어긋난 쇳소리
        f = (1180 if p == 67 else 930) * rng.normal(1, .003); y = modes(f, [1, 1.52, 2.41, 3.18, 4.27, 5.63], [.8, .5, .6, .35, .28, .15], [.75, .5, .42, .3, .2, .12], n, rng)
        return 0.42 * (y + 1.4 * vel * burst(rng, n, 2500, 9000, 0.004))
    sys.exit(f'모르는 타악기 번호: {p}')


# ---------------------------------------------------------------- 불거나 켜는 소리: 성부 한 줄을 한숨에 잇는다
CTL = 64   # 표본 64개마다 높이와 세기를 정하고 사이는 잇는다
def shape(f, peaks):
    """울림통 · 관의 높이별 크기"""
    g = np.full_like(f, 0.28)
    for c, w, a in peaks: g += a * np.exp(-0.5 * (np.log2(np.maximum(f, 20) / c) / w) ** 2)
    return g
WINDS = {   # attack 초, 음 사이 꺼짐, 떨림(센트, 빠르기, 늦음), 숨소리, 배음
    'flute':    dict(atk=.055, dip=.35, vib=(13, 5.1, .28), breath=.050, harm=[1, .50, .22, .09, .05, .025, .012], lo=0),
    'recorder': dict(atk=.028, dip=.55, vib=(5, 4.6, .40), breath=.032, harm=[1, .10, .30, .05, .10, .02, .03], lo=0),
    'oboe':     dict(atk=.040, dip=.45, vib=(11, 5.3, .25), breath=.010, peaks=[(1050, .45, 1.6), (2900, .35, .7)], tilt=2600),
    'bassoon':  dict(atk=.045, dip=.50, vib=(8, 4.8, .30), breath=.010, peaks=[(470, .45, 1.9), (1150, .35, .7)], tilt=1500),
    'horn':     dict(atk=.075, dip=.40, vib=(3, 4.5, .50), breath=.006, peaks=[(340, .7, 1.0)], tilt=780, blare=1100),
    'trombone': dict(atk=.055, dip=.55, vib=(3, 4.6, .50), breath=.006, peaks=[(520, .8, 1.0)], tilt=1100, blare=2300),
    'brass':    dict(atk=.045, dip=.60, vib=(4, 5.0, .45), breath=.006, peaks=[(1100, .8, .9)], tilt=1500, blare=2900),
    'cello':    dict(atk=.085, dip=.38, vib=(15, 5.2, .22), breath=.020, peaks=[(110, .3, .9), (230, .3, .9), (480, .3, .8), (1100, .4, .5), (2300, .3, .35)], tilt=2600, bow=1),
    'violin':   dict(atk=.065, dip=.38, vib=(17, 5.6, .20), breath=.018, peaks=[(290, .22, .8), (470, .22, .9), (1000, .3, .6), (2600, .4, .7)], tilt=4200, bow=1),
    'fiddle':   dict(atk=.028, dip=.60, vib=(9, 5.8, .30), breath=.026, peaks=[(290, .22, .8), (470, .22, 1.0), (1000, .3, .6), (2800, .4, .9)], tilt=5200, bow=1),
    'strings':  dict(atk=.140, dip=.18, vib=(13, 5.0, .15), breath=.010, peaks=[(230, .4, .6), (480, .4, .6), (1100, .5, .4), (2500, .4, .3)], tilt=2700, bow=1),
}

def line(notes, total, W, rng, cents=0.0, lag=0.0):
    """notes = [(시작 초, 길이 초, 음 높이, 세기)] 한 줄. 이어지는 음은 끊지 않고 미끄러뜨린다"""
    n = int((total + 0.8) * R) // CTL + 1; tc = np.arange(n) * CTL / R
    f, amp, age = np.full(n, 0.0), np.zeros(n), np.zeros(n); last = None
    for i, (t0, d, p, v) in enumerate(notes):
        t0 = max(0, t0 + lag); nxt = notes[i + 1][0] + lag if i + 1 < len(notes) else 1e9; joined = nxt - (t0 + d) < 0.06; t1 = min(nxt, t0 + d) if joined else t0 + d * 0.96
        a, b = np.searchsorted(tc, [t0, t1]); s = tc[a:b] - t0
        if b <= a: continue
        hz = 440 * 2 ** ((p - 69 + (cents + rng.normal(0, 2.0)) / 100) / 12); f[a:b] = hz
        if last and t0 - last[1] < 0.06: f[a:b] = hz * (last[0] / hz) ** np.exp(-s / 0.012); rise = 1 - W['dip'] * np.exp(-s / (W['atk'] * 0.9)) if last[2] != p else 1 - min(.9, W['dip'] * 1.7) * np.exp(-s / (W['atk'] * 0.7))
        else: f[a:b] = hz * (1 - 0.010 * np.exp(-s / 0.03)); rise = 1 - np.exp(-s / (W['atk'] * 0.55))   # 새로 시작하는 음은 조금 아래에서 올라온다
        swell = 0.86 + 0.14 * np.sin(np.pi * np.clip(s / max(d, .3), 0, 1)) if d > 0.35 else 1.0
        tail = 1 if joined else np.clip((t1 - tc[a:b]) / 0.09, 0, 1) ** 0.8
        amp[a:b] = v * rise * swell * tail; age[a:b] = s; last = (hz, t1, p)
        if b < n: f[b:] = hz
    f[f == 0] = f[f > 0][0] if (f > 0).any() else 220
    amp = np.convolve(amp, np.hanning(9) / np.hanning(9).sum(), 'same')
    c, rate, late = W['vib']; dep = c * np.clip((age - late) / 0.35, 0, 1); wob = np.cumsum(np.full(n, rate) + np.interp(tc, np.arange(0, tc[-1] + 1, .5), rng.normal(0, .35, len(np.arange(0, tc[-1] + 1, .5))))) * CTL / R
    f = f * 2 ** (dep * np.sin(TWO * wob + rng.uniform(0, 6)) / 1200); amp = amp * (1 + 0.05 * dep / max(c, 1) * np.sin(TWO * wob + 1.0))
    N = n * CTL; grid = np.arange(CTL, dtype=np.float32) / CTL; up = lambda y: (y[:, None] + np.diff(y, append=y[-1])[:, None] * grid).ravel(); ph = np.cumsum(up(f)) / R; z = np.exp(1j * (TWO * (ph % 1.0) + (0.4 if W.get('bow') else 0))).astype(np.complex64); turn = np.ones(N, dtype=np.complex64); y = np.zeros(N, dtype=np.float32); lo = f[amp > 0.01].min() if (amp > .01).any() else 220
    for k in range(1, int(min(R * 0.42, 10000) / lo) + 1):
        fk = f * k
        turn *= z   # k번째 배음
        if 'harm' in W:
            if k > len(W['harm']): break
            a = W['harm'][k - 1] * amp ** (1 + 0.28 * (k - 1))   # 세게 불면 배음이 는다
        else:
            cut = W['tilt'] + W.get('blare', 0) * amp ** 1.5; a = amp * shape(fk, W['peaks']) / k ** (0.95 if W.get('bow') else 0.35) * np.exp(-fk / cut)
        a = a * np.clip((R * 0.45 - fk) / 2000, 0, 1)
        if a.max() < 2e-4: continue
        y += up(a.astype(np.float32)) * turn.imag
    air = rng.normal(0, 1, N); mid = 440 * 2 ** ((np.median([q[2] for q in notes]) - 69) / 12)
    air = filt(air, 'band', (max(900, mid * 1.5), 7000 if not W.get('bow') else 5000), 1); e = up(amp); start = up(np.exp(-age / 0.035) * (amp > 0.005))
    return y + W['breath'] * air * e * (1 + 2.2 * start)

SOLO = {'플루트': 'flute', '피리': 'recorder', '피콜로': 'recorder', '팬플루트': 'recorder', '오보에': 'oboe', '클라리넷': 'oboe', '바순': 'bassoon', '호른': 'horn', '튜바': 'horn',
        '트롬본': 'trombone', '트럼펫': 'brass', '첼로': 'cello', '콘트라베이스': 'cello', '비올라': 'cello', '바이올린': 'violin', '피들': 'fiddle'}
GROUP = {'현악': ('strings', 6), '느린현악': ('strings', 6), '금관': ('brass', 3)}   # 여럿이 함께: 저마다 높이와 때가 조금 다르다
HIT = {'류트': lute, '기타': guitar, '하프': harp, '덜시머': dulcimer, '피아노': piano, '팀파니': timpani, '종': bell, '글로켄': bell}
ROLL = {'하프': 0.034, '류트': 0.016, '기타': 0.018, '피아노': 0.007}   # 화음을 한꺼번에 짚지 않고 아래부터 훑는다
#        자리(-1 왼쪽 ~ 1 오른쪽), 방에 보내는 양, 크기
PLACE = {'플루트': (.18, .34, .50), '피리': (.15, .26, .46), '오보에': (.1, .3, .4), '바순': (-.15, .26, .55), '호른': (.3, .42, .62), '트롬본': (.22, .32, .62), '금관': (.25, .32, .55), '첼로': (-.22, .32, .62),
         '바이올린': (-.3, .34, .46), '피들': (-.12, .22, .48), '현악': (-.1, .40, .60), '류트': (-.28, .18, .62), '기타': (-.28, .2, .66), '하프': (.32, .30, .62), '피아노': (0, .26, .75), '팀파니': (.12, .36, .62), '종': (.35, .55, .30), '타악': (0, .20, .60)}


def room(rng, t60=(2.3, 1.7, 0.8), pre=0.018):
    """작은 홀: 가까운 벽에서 몇 번 되돌아온 뒤 낮은 소리부터 오래 남는다. 왼쪽과 오른쪽이 다르다"""
    n = int(2.4 * R); t = np.arange(n) / R; out = []
    for side in range(2):
        x = np.zeros(n)
        for _ in range(11): x[int(rng.uniform(.007, .055) * R)] += rng.choice([-1, 1]) * rng.uniform(.25, .7)
        z = rng.normal(0, 1, n); tail = sum(filt(z, 'band', b, 2) * np.exp(-6.9 * t / d) for b, d in zip(((60, 400), (400, 2500), (2500, 9000)), t60)) * np.clip((t - pre) / 0.03, 0, 1)
        out.append(x * 0.5 + tail * 0.9); out[-1] = filt(out[-1], 'high', 110, 1)
    e = np.sqrt((np.stack(out) ** 2).sum() / 2); return np.stack(out) / e


def play(path):
    """악보 → (스테레오, 곡 길이 초). 곡 뒤에 울림 2.5초가 남는다"""
    head, voices, bars, bad = check(path)
    if bad: sys.exit(f'{path}\n  ' + '\n  '.join(bad))
    spb, bar = head['spb'], float(head['bar']); length = bars * bar * spb; N = int((length + 5.5) * R); dry, wet = np.zeros((2, N)), np.zeros((2, N))
    for vi, v in enumerate(voices):
        rng = np.random.default_rng(zlib.crc32((os.path.basename(path) + v['name'] + str(vi)).encode())); pan, send, gain = PLACE[v['inst']]; perc = v['inst'] == '타악'
        ps = [p for _, _, q in v['notes'] for p in q]; mid, drift, out = np.mean(ps), 0.0, np.zeros(N); lead = vi == 0; ev = []
        for t0, d, q in v['notes']:
            b = float(t0) % bar; drift = drift * 0.92 + rng.normal(0, 0.0022)
            vel = 0.70 + (0.12 if b == 0 else 0.05 if abs(b - bar / 2) < 1e-6 else -0.05 if b % 1 else 0) + 0.09 * np.sin(np.pi * ((float(t0) / bar) % 4) / 4) + rng.normal(0, 0.03)
            if not perc: vel += 0.010 * np.clip(max(q) - mid, -9, 9)
            ev.append((max(0.0, float(t0) * spb + drift + rng.normal(0, 0.0035) + (0.006 if lead and not perc else 0)), float(d) * spb, q, float(np.clip(vel, .3, 1))))
        def put(x, t, g):
            a = max(0, int(t * R)); m = min(len(x), N - a); out[a:a + m] += g * x[:m]
        if perc:
            for t, d, q, vel in ev:
                for p in q: put(fade(drum(p, vel, rng), 40, 0), t + rng.normal(0, .002), vel ** 1.6)
        elif v['inst'] in HIT:
            f = HIT[v['inst']]
            for t, d, q, vel in ev:
                for i, p in enumerate(sorted(q)): put(f(440 * 2 ** ((p - 69) / 12), d, vel, rng), t + i * ROLL.get(v['inst'], 0) * rng.uniform(.8, 1.2), vel ** 1.5 * (1 if i in (0, len(q) - 1) else .85))
        else:
            kind, many = GROUP.get(v['inst'], (SOLO.get(v['inst']), 1))
            if not kind: sys.exit(f"{path}: 아직 흉내 내지 못하는 악기 {v['inst']}")
            for k in range(max(len(q) for _, _, q, _ in ev)):
                part = [(t, d, sorted(q)[k], vel) for t, d, q, vel in ev if len(q) > k]
                for j in range(many): out[:] += (lambda y: np.pad(y, (0, max(0, N - len(y))))[:N])(line(part, length, WINDS[kind], rng, (j - (many - 1) / 2) * (4.5 if many > 3 else 3), rng.uniform(0, .022) if many > 1 else 0)) / many ** 0.6
        # 성부마다 크기를 고르게 맞춘 다음 자리의 크기를 곱한다. 첫 성부가 선율이라 조금 앞세운다
        h = kweight(out)[:N // 2205 * 2205].reshape(-1, 2205) ** 2; h = h.mean(1); loud = np.sqrt(h[h > h.max() * 0.01].mean())   # 귀에 들리는 크기, 쉬는 곳은 빼고
        out *= gain * v['vol'] * 0.16 / (loud + 1e-9) * (1.25 if lead else 1)
        a = (pan + 1) * np.pi / 4; st = np.stack([np.cos(a) * out, np.sin(a) * out]) * 1.2; dry += st * (1 - send * 0.5); wet += np.stack([out, out]) * send * (0.7 if perc else 1)
    ir = room(np.random.default_rng(7)); mix = dry + np.stack([oaconvolve(wet[c], ir[c])[:N] for c in range(2)]) * 0.55
    mix = np.stack([filt(m, 'high', 32) for m in mix]); return mix, length


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0]); a.add_argument('src', nargs='+'); a.add_argument('-o', dest='out'); a.add_argument('--dir', help='여러 개를 뽑을 때 둘 폴더')
    a.add_argument('--loop', action='store_true', help='남는 울림을 처음에 겹쳐 곡 길이에 딱 맞춘다'); a.add_argument('--check', action='store_true'); a = a.parse_args(); wrong = 0
    for p in a.src:
        if a.check:
            head, voices, n, bad = check(p); wrong += len(bad); print(f"{os.path.basename(p):24} {n}마디 {float(n * head['bar']) * head['spb']:5.1f}초  " + ' · '.join(v['inst'] for v in voices), *(['\n  ' + x for x in bad])); continue
        x, length = play(p); n = round(length * R)
        if a.loop: y = x[:, :n].copy(); r = x[:, n:]; y[:, :r.shape[1]] += r; x = y
        else: x = np.stack([fade(c.copy(), 0, R) for c in x[:, :n + int(2.5 * R)]])
        x *= 0.89 / np.abs(x).max(); out = a.out or os.path.join(a.dir or os.path.dirname(p), os.path.splitext(os.path.basename(p))[0] + '.wav')
        wavfile.write(out, R, (x.T * 32767).astype(np.int16)); print(f'{out}  {x.shape[1] / R:.2f}초')
    sys.exit(1 if wrong else 0)


if __name__ == '__main__':
    main()
