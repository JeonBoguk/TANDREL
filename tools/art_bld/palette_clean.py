"""생성 그림의 색 정리: 칸은 이미 한 칸 = 한 점인데, 그림 모델이 남긴 거의 같은 색 수백 개를 몇 톤으로 모은다.
명암 번호를 담은 그림(땅 · 풀 · 나무 tex/*.png, tex/props, tex/bld 벽·지붕·건물 통)은 색 값이 데이터라 건드리지 않는다.
python3 tools/art_bld/palette_clean.py [--dry] 파일이나 폴더..."""
import sys, glob, os
from PIL import Image

def tones(n_px):   # 작은 그림은 16색 안팎, 큰 판은 32색 안팎까지
    return 16 if n_px < 1500 else 24 if n_px < 6000 else 32

def merge(cnt, T):
    """많이 쓰인 색부터 대표로 세우고, 대표와 T 안으로 가까운 색은 그 대표로. 동떨어진 작은 색(구슬 · 눈)은 남는다"""
    reps, m = [], {}
    for c, _ in cnt.most_common():
        best = min(reps, key=lambda r: sum((x - y) ** 2 for x, y in zip(c, r)), default=None)
        if best is not None and sum((x - y) ** 2 for x, y in zip(c, best)) <= T * T: m[c] = best
        else: reps.append(c); m[c] = c
    return m, len(reps)

def clean(im):
    from collections import Counter
    im = im.convert('RGBA'); px = list(im.getdata())
    cnt = Counter(p[:3] for p in px if p[3]); cap = tones(sum(cnt.values()))
    T = 8
    while True:
        m, k = merge(cnt, T)
        if k <= cap or T > 48: break
        T += 4
    out = Image.new('RGBA', im.size); out.putdata([(*m[p[:3]], 255) if p[3] >= 128 else (0, 0, 0, 0) for p in px]); return out

def colors(im): return len({p[:3] for p in im.convert('RGBA').getdata() if p[3]})

if __name__ == '__main__':
    dry = '--dry' in sys.argv
    for arg in [x for x in sys.argv[1:] if x != '--dry']:
        for f in sorted(glob.glob(os.path.join(arg, '*.png')) if os.path.isdir(arg) else [arg]):
            im = Image.open(f); before = colors(im)
            if before <= 32: continue
            out = clean(im); print(f, before, '->', colors(out))
            if not dry: out.save(f)
