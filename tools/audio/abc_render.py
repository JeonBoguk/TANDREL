#!/usr/bin/env python3
"""ABC 악보를 소리 파일(wav)로 뽑는다. 성부(V:)마다 악기를 따로 정할 수 있다.

    python3 tools/audio/abc_render.py audio/src/tandrel.abc            # → audio/src/tandrel.wav
    python3 tools/audio/abc_render.py audio/src/tandrel.abc -o out.wav

악기는 성부 바로 아래에 `%%MIDI program <번호 또는 이름>`으로 적는다. 적지 않으면 피아노다.

    V:1
    %%MIDI program 플루트
    V:2
    %%MIDI program 류트
    V:3
    %%MIDI channel 10        <- 타악기. 음 높이가 곧 악기다(C,,=베이스 북, D,,=작은북, ^F,,=하이햇, ^F,=탬버린 ...)
    K:C                      <- 타악기 성부는 조표를 C로 되돌린다. 아니면 조표에 따라 다른 북이 난다

필요한 것: abc2midi, fluidsynth, GM 사운드폰트(apt-get install abcmidi fluidsynth fluid-soundfont-gm).
"""
import argparse, os, re, subprocess, sys, tempfile

# GM 악기 번호. 류트는 GM에 없어 나일론 기타로 낸다.
INSTRUMENTS = {
    '피아노': 0, '하프시코드': 6, '첼레스타': 8, '글로켄': 9, '오르골': 10, '마림바': 12, '실로폰': 13, '종': 14,
    '덜시머': 15, '오르간': 19, '아코디언': 21, '류트': 24, '기타': 24, '베이스': 32,
    '바이올린': 40, '비올라': 41, '첼로': 42, '콘트라베이스': 43, '하프': 46, '팀파니': 47,
    '현악': 48, '느린현악': 49, '합창': 52, '트럼펫': 56, '트롬본': 57, '튜바': 58, '호른': 60, '금관': 61,
    '오보에': 68, '바순': 70, '클라리넷': 71, '피콜로': 72, '플루트': 73, '피리': 74, '팬플루트': 75,
    '칼림바': 108, '백파이프': 109, '피들': 110,
}
SOUNDFONT = '/usr/share/sounds/sf2/FluidR3_GM.sf2'


def name_to_program(text):
    """`%%MIDI program 플루트`를 `%%MIDI program 73`으로 바꾼다. 모르는 이름이면 멈춘다."""
    def sub(m):
        name = m.group(1)
        if name.isdigit():
            return m.group(0)
        if name not in INSTRUMENTS:
            sys.exit(f'모르는 악기: {name}\n쓸 수 있는 이름: {" ".join(INSTRUMENTS)}')
        return f'%%MIDI program {INSTRUMENTS[name]}'
    return re.sub(r'^%%MIDI program\s+(\S+)\s*$', sub, text, flags=re.M)


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('abc')
    p.add_argument('-o', '--out', help='내보낼 wav (기본: 악보 옆에 같은 이름)')
    p.add_argument('--soundfont', default=SOUNDFONT)
    p.add_argument('--tail', type=float, default=2.0, help='끝음이 울리도록 뒤에 남길 초 (기본 2)')
    a = p.parse_args()

    out = a.out or os.path.splitext(a.abc)[0] + '.wav'
    with open(a.abc, encoding='utf-8') as f:
        abc = name_to_program(f.read())

    with tempfile.TemporaryDirectory() as tmp:
        src, mid, raw = (os.path.join(tmp, n) for n in ('in.abc', 'in.mid', 'raw.wav'))
        with open(src, 'w', encoding='utf-8') as f:
            f.write(abc)
        r = subprocess.run(['abc2midi', src, '-o', mid], capture_output=True, text=True)
        if not os.path.exists(mid):
            sys.exit('abc2midi 실패:\n' + r.stdout + r.stderr)
        for line in (r.stdout + r.stderr).splitlines():
            if 'Error' in line or 'Warning' in line:
                print(line, file=sys.stderr)
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-r', '44100', '-F', raw, a.soundfont, mid],
                       check=True, stdout=subprocess.DEVNULL)
        # fluidsynth는 마지막 음이 끝나는 곳에서 끊는다. 울림이 남도록 뒤를 채우고, 가장 큰 소리를 -1dB에 맞춘다.
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw,
                        '-af', f'apad=pad_dur={a.tail},loudnorm=I=-16:TP=-1:LRA=11', '-ar', '44100', out], check=True)
    print(out)


if __name__ == '__main__':
    main()
