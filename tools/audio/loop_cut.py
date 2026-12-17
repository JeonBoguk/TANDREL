#!/usr/bin/env python3
"""소리 파일을 끝과 처음이 이어지게 잘라 반복용 mp3로 만든다.

    python3 tools/audio/loop_cut.py flow_cover.wav game/audio/bgm/lumen.mp3 --bpm 96 --bars 16
    python3 tools/audio/loop_cut.py flow_cover.wav out.mp3 --length 92.5 --start 1.2

자르는 길이는 --bpm·--bars·--beats(한 마디 박 수, 기본 4)로 정하거나 --length(초)로 바로 준다.
--start부터 길이만큼 자르고, 그 뒤 --fade초(기본 2)를 처음과 겹쳐 흐리게 잇는다.
그래서 원본은 start + 길이 + fade보다 길어야 한다. 크기는 -16 LUFS 언저리로 맞춘다.
필요한 것: ffmpeg, numpy.
"""
import argparse, subprocess, sys
import numpy as np

RATE = 44100


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def loop(x, start, length, fade):
    """[start, start+length)를 자르고, 그 바로 뒤 fade만큼을 처음에 겹친다.
    반복될 때 끝 → 처음이 원본에서 바로 이어지는 두 점이 되어 이음매가 없다."""
    s, n, f = (round(v * RATE) for v in (start, length, fade))
    if s + n + f > len(x):
        sys.exit(f'원본이 짧다: {len(x) / RATE:.2f}초, 필요 {(s + n + f) / RATE:.2f}초 (start + 길이 + fade)')
    out = x[s:s + n].copy()
    if f:
        t = np.linspace(0, np.pi / 2, f, dtype=np.float32)[:, None]
        out[:f] = out[:f] * np.sin(t) + x[s + n:s + n + f] * np.cos(t)  # 같은 힘으로 겹치기
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('src')
    p.add_argument('out', help='.mp3면 --kbps로, .wav면 그대로 쓴다')
    p.add_argument('--bpm', type=float)
    p.add_argument('--bars', type=int)
    p.add_argument('--beats', type=int, default=4)
    p.add_argument('--length', type=float, help='자를 길이(초). --bpm·--bars 대신')
    p.add_argument('--start', type=float, default=0.0)
    p.add_argument('--fade', type=float, default=2.0)
    p.add_argument('--kbps', type=int, default=96)
    a = p.parse_args()

    if a.length is None:
        if not (a.bpm and a.bars):
            sys.exit('--bpm과 --bars, 또는 --length를 준다')
        a.length = a.bars * a.beats * 60 / a.bpm

    out = loop(load(a.src), a.start, a.length, a.fade)
    # 크기 맞추기는 한 번에 통째로 재는 방식(linear)만 쓴다. 곡 안에서 크기가 흔들리면 이음매가 드러난다.
    enc = ['-c:a', 'libmp3lame', '-b:a', f'{a.kbps}k'] if a.out.endswith('.mp3') else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1:LRA=20:linear=true', '-ar', str(RATE), *enc, a.out],
                   input=out.tobytes(), check=True)
    print(f'{a.out}  {a.length:.2f}초')


if __name__ == '__main__':
    main()
