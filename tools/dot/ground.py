"""땅 무늬 (풀 · 흙길 · 자갈길 · 돌길과 짝 pave_ctr · 밭 · 모래 · 물 · 황무지 · 마계 재 · 바위 윗면과 앞면 · 다리)를 코드로 찍는다.
  python tools/dot/ground.py            → tools/dot/out_ground/tex/<이름>.png
  python tools/dot/ground.py --look 폴더 → 2×2로 이어 붙여 3배로 키운 그림도 저장
무늬는 바둑판처럼 이어진다: 모든 찍기가 가장자리를 넘으면 반대쪽으로 돌아온다(put). 쓰는 곳은 game/render.js paintChunk32."""
import os, sys, math
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from pix import rgb, GRASS4, TIMB, IRON
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.join(HERE, 'out_ground', 'tex')


class Tile:
    """이어지는 무늬 한 장. 칸에는 색이 아니라 색표 번호를 둔다"""
    def __init__(s, w, h, pal, base=0): s.w, s.h, s.pal = w, h, pal; s.a = np.full((h, w), base, np.int8)
    def put(s, x, y, k): s.a[y % s.h, x % s.w] = k
    def get(s, x, y): return s.a[y % s.h, x % s.w]
    def stamp(s, art, x, y, key, flip=False):
        """글자 그림 찍기: (x, y)는 밑변 가운데. '.'은 비움"""
        H, W = len(art), max(map(len, art))
        for j, row in enumerate(art):
            row = row.ljust(W, '.')
            for i, ch in enumerate(row[::-1] if flip else row):
                if ch in key: s.put(x - W // 2 + i, y - H + 1 + j, key[ch])
    def rgb(s): return np.array([rgb(c)[:3] for c in s.pal], np.uint8)[s.a]


def noise(w, h, sig, seed):
    """이어지는 부드러운 얼룩 (0~1 고르게 편 값). sig = 얼룩 크기 (가로, 세로)"""
    sx, sy = sig if isinstance(sig, tuple) else (sig, sig)
    n = ndi.gaussian_filter(np.random.RandomState(seed).rand(h, w), (sy, sx), mode='wrap')
    r = np.empty(w * h); r[np.argsort(n.ravel())] = np.linspace(0, 1, w * h); return r.reshape(h, w)


def scatter(w, h, gap, seed, dens=None, taken=None, tries=6000, n=9999):
    """서로 gap칸 넘게 떨어진 자리들 (가장자리 너머까지 잰다). dens가 높은 곳에만, 그리고 taken = [(x, y, r)]을 피해서"""
    rng = np.random.RandomState(seed); P = []; taken = list(taken or [])
    d = lambda ax, ay, bx, by: math.hypot((ax - bx + w / 2) % w - w / 2, (ay - by + h / 2) % h - h / 2)
    for _ in range(tries):
        x, y = rng.randint(w), rng.randint(h)
        if dens is not None and rng.rand() > dens[y, x]: continue
        if any(d(x, y, a, b) < gap for a, b in P) or any(d(x, y, a, b) < r for a, b, r in taken): continue
        P.append((x, y))
        if len(P) >= n: break
    return P


def wrapfill(m, f):
    """이어 붙인 채로 모양 다듬기: 3×3으로 깔고 가운데만 쓴다"""
    h, w = m.shape; return f(np.tile(m, (3, 3)))[h:2 * h, w:2 * w]


# ------------------------------------------------------------------ 풀 (번호 0~3만: 게임이 계절 색으로 칠한다)
SHORT = [
    ["..3....", "..1..3.", "3..1.1.", ".1.1.1.", "..111.."],
    ["....3..", ".3..1..", ".1.1..3", "..11.1.", "..111.."],
    ["3....3", ".1.3.1", ".1.1.1", "..111."],
    [".3.....", "..1..3.", "..1.1..", "3.1.1..", ".1111.."],
    ["3...3..3", ".1..1.1.", ".1.1..1.", "..1.11.."],
    ["...3..", "3..1.3", ".1.11.", ".1.1..", "..11.."],
]
LONG = [
    [".....3......", "..3..1......", "..1..11...3.", "...1..1..1..", "3..1..1.11..", ".1..1.1.1..3", ".11.1.11..1.", "..1.11.1.1..", "...1111.11.."],
    ["......3...", ".3...1....", "..1..1..3.", "..1.11..1.", "...1.1.1..", "3..1.1.1.3", ".1.11.11.1", "..1.1.1.1.", "..11111.1.", "....1111.."],
    ["....3......", "3...1...3..", ".1..1..1...", ".1..11.1...", "..1..1.1..3", "..11.11..1.", "...1.1.11..", "...11111..."],
    [".......3...", "...3...1...", "....1.11...", "3...1.1...3", ".1..1.1..1.", ".11..11.11.", "..1.11..1..", "..111.111..", "....1111..."],
    ["..3.........", "...1...3....", "...1..1...3.", "....1.1..1..", ".3..1.1..1..", "..1.11.1.1..", "..11.1.11...", "...1111.1..."],
]
MAT = [      # 낮게 퍼진 풀 덩이
    [".....3..3.....", "..3..1.1..3...", "..11.111.11.3.", "3.112112111.1.", ".1112111121111", "..11112111211.", "....11111111.."],
    ["...3....3..3...", ".3.1.3.1..1..3.", ".11.11.11.1.11.", "..111211211121.", "3.1121112111111", ".1111112111211.", "...111..11111.."],
]
SPRIG = [["3..", "1.3", ".11"], ["..3", "3.1", ".1."], [".3", "1.", "1."], ["3.", ".1", ".1"], ["3...3", ".1.1.", "..1.."]]
CLOVER = [".31..", ".11..", "31.31", "11.11", "..1.."]
def grass():
    t = Tile(256, 256, GRASS4, 2); w = h = 256; K = {'0': 0, '1': 1, '3': 3}; rng = np.random.RandomState(7)
    lush = noise(w, h, 10, 3); used = []
    # 토끼풀 무더기: 서너 포기씩 드물게
    for x, y in scatter(w, h, 84, 11, n=6):
        for dx, dy in [(0, 0), (6, 2), (-5, 4), (2, 7), (8, 8)][:rng.randint(3, 6)]: t.stamp(CLOVER, x + dx, y + dy, K, rng.rand() < .5)
        used.append((x + 1, y + 1, 15))
    for i, (x, y) in enumerate(scatter(w, h, 88, 27, taken=used, n=5)): t.stamp(MAT[i % 2], x, y, K, i % 3 == 0); used.append((x, y - 3, 16))
    d = np.clip((lush - .42) * 2.2, 0, 1)
    # 우거진 자리: 긴 포기 하나에 짧은 포기가 바싹 붙은 덩어리
    for x, y in scatter(w, h, 30, 31, dens=d, taken=used, n=30):
        f = rng.rand() < .5; t.stamp(LONG[rng.randint(len(LONG))], x, y, K, f); used.append((x, y - 3, 10))
        if rng.rand() < .6: q = -1 if f else 1; t.stamp(SHORT[rng.randint(len(SHORT))], x + q * rng.randint(6, 9), y + rng.randint(1, 4), K, rng.rand() < .5); used.append((x + q * 7, y + 1, 9))
    for x, y in scatter(w, h, 17, 41, dens=d * .85 + .04, taken=used, n=70): t.stamp(SHORT[rng.randint(len(SHORT))], x, y, K, rng.rand() < .5); used.append((x, y - 2, 9))
    for x, y in scatter(w, h, 15, 53, dens=d * .8 + .08, taken=used, n=36): t.stamp(SPRIG[rng.randint(len(SPRIG))], x, y, K, rng.rand() < .5)
    return t


# ------------------------------------------------------------------ 돌길: 틈(가장 어두운 색) · 그늘 · 바탕 · 밝음
PAVE = ['#806a58', '#9a8572', '#b39a80', '#c6aa8a']
def cobbles(w=256, h=256, seed=4):
    """돌 하나하나의 번호판. 큰 돌부터 빈자리에 던져 넣고, 서로 밀어 고르게 한 다음, 둘레를 깎아 둥글린다. 반지름 5~9칸"""
    rng = np.random.RandomState(seed); S = []; W = lambda d, n: (d + n / 2) % n - n / 2
    for r, tries in ((9.2, 160), (8, 700), (6.8, 3000), (5.4, 9000)):
        for _ in range(tries):
            x, y = rng.rand() * w, rng.rand() * h
            if all(math.hypot(W(x - a, w) / 1.12, W(y - b, h)) > (r + q) * .93 for a, b, q in S): S.append([x, y, r])
    Y, X = np.mgrid[0:h, 0:w] + .5
    def cells():
        best = np.full((h, w), 1e9); lab = np.zeros((h, w), int)
        for i, (cx, cy, r) in enumerate(S):
            q = (W(X - cx, w) / 1.12) ** 2 + W(Y - cy, h) ** 2 - r * r * 1.1; m = q < best; best[m] = q[m]; lab[m] = i + 1
        return lab
    for _ in range(5):
        lab = cells()
        for i, s in enumerate(S):
            m = lab == i + 1
            if m.any(): s[0] = (s[0] + W(X[m] - s[0], w).mean()) % w; s[1] = (s[1] + W(Y[m] - s[1], h).mean()) % h
    lab = cells(); big = np.tile(lab, (3, 3)); edge = np.zeros_like(big, bool)
    edge[:, :-1] |= big[:, :-1] != big[:, 1:]; edge[:-1] |= big[:-1] != big[1:]; edge[1:, 1:] |= big[1:, 1:] != big[:-1, :-1]
    out = np.zeros_like(lab); G = np.hypot(*np.mgrid[-6:7, -6:7])
    for i, s in enumerate(S):
        m = (big == i + 1) & ~edge
        for r in (6.2, 5.3, 4.3, 3.2, 2.2):
            q = ndi.binary_opening(m, G <= r)[h:2 * h, w:2 * w]
            if q.sum() > (.86 if r > 4.5 else .72) * m[h:2 * h, w:2 * w].sum(): break
        out[q] = i + 1
    # 돌에서 두 칸 넘게 떨어진 틈(세 돌이 만나는 구석)에는 잔돌: 게임은 돌에서 두 칸 안의 틈만 그리므로 비워 두면 흙이 점처럼 비친다
    far = wrapfill(out == 0, lambda m: ndi.distance_transform_cdt(m, 'chessboard')); lab, n = ndi.label(np.tile(far >= 2, (3, 3))); k = len(S)
    for i in np.unique(lab[h:2 * h, w:2 * w]):
        ys, xs = np.nonzero(lab == i) if i else ((), ())
        if len(ys) and h <= ys[0] < 2 * h and w <= xs[ys == ys[0]].min() < 2 * w and far[ys % h, xs % w].max() >= 3:
            m = lab == i; q = ndi.binary_opening(m, np.hypot(*np.mgrid[-2:3, -2:3]) < 2.3); q = q if q.any() else ndi.binary_opening(m, ndi.generate_binary_structure(2, 1)); q = q if q.any() else m
            if (ndi.distance_transform_cdt(~(q | np.tile(out > 0, (3, 3))), 'chessboard')[m] > 2).any(): q = m
            ys, xs = np.nonzero(q); k += 1; out[ys % h, xs % w] = k
    return out, S, k
def pave():
    lab, S, n2 = cobbles(); n = len(S); h, w = lab.shape; t = Tile(w, h, PAVE, 0); rng = np.random.RandomState(9); at = lambda m, dx, dy: np.roll(m, (dy, dx), (0, 1))
    dome = []                                                            # 등이 밝은 돌: 서로 몰리지 않게 고른다
    for i in rng.permutation(n):
        if sum(math.hypot((S[i][0] - S[j][0] + w / 2) % w - w / 2, (S[i][1] - S[j][1] + h / 2) % h - h / 2) < 25 for j in dome) < 2: dome.append(i)
    for i in range(1, n2 + 1):
        m = lab == i; a = m.sum(); rim = m & ~(at(m, 0, -1) & at(m, -1, 0)); edge = m & ~(at(m, 0, 1) & at(m, 1, 0)) & ~rim
        if not a: continue
        t.a[m] = 2; t.a[rim] = 1; t.a[edge] = 3
        if i > n: t.a[m] = 1; t.a[edge] = 2; continue                 # 구석 잔돌은 어둡게
        if i - 1 in dome:                                                # 볼록한 등: 왼쪽 위에서 이어지는 밝은 면, 오른쪽 아래는 바탕색 초승달
            q = 3 if a < 170 else rng.randint(3, 6); d = max(1, round(q * .7)); t.a[m & at(m, -q, 0) & at(m, 0, -q) & at(m, -d, -d) & ~rim] = 3
    return t
def centers(a):
    """칸마다 '내 돌의 중심까지 얼마나' (tools/art_map/stones.py와 같은 셈: R = dx+128, G = dy+128, B = 255 돌 / 0 틈)"""
    h, w = a.shape[:2]; L = a.astype(int) @ np.array([.3, .59, .11]); lab, n = ndi.label(np.tile(L > L.min() + 1, (3, 3))); I = np.indices(lab.shape)
    cy, cx = (np.concatenate([[0], ndi.mean(I[k], lab, range(1, n + 1))]) for k in (0, 1)); out = np.zeros((h, w, 3), np.uint8)
    L = lab[h:2 * h, w:2 * w]; dx = np.rint(cx[L] - I[1][h:2 * h, w:2 * w]).astype(int); dy = np.rint(cy[L] - I[0][h:2 * h, w:2 * w]).astype(int); m = L > 0
    assert max(abs(dx[m]).max(), abs(dy[m]).max()) <= 20, '돌끼리 붙었다'
    out[m] = np.stack([dx[m] + 128, dy[m] + 128, np.full(m.sum(), 255)], 1); return out


# ------------------------------------------------------------------ 블록 길 (가장 발전한 마을의 큰길 · 마찻길): 크고 작은 네모 돌을 섞어 깐 바닥. 한 단위 = 16칸(반 타일)
# 벽처럼 보이지 않게 줄을 맞추지 않고, 가장자리 테두리 돌은 게임이 길 모양을 따라 두른다 (render.js paintChunk32)
BLOCK = ['#b0a28e', '#a69884', '#b9aa93', '#998b78', '#c3b6a2', '#7c7063']      # 바탕 · 짙은 돌 · 따뜻한 돌 · 그늘 모 · 밝은 모 · 줄눈
def flags(n=16, seed=3):
    """n×n 단위를 네모 돌로 빈틈없이 채운다(가장자리는 반대쪽으로 이어진다): [x, y, 너비, 높이]"""
    rng = np.random.RandomState(seed); full = np.zeros((n, n), bool); R = []; S = [(2, 2), (3, 2), (2, 3), (2, 1), (1, 2), (1, 1)]; W = np.array([.36, .14, .1, .17, .13, .1])
    for y in range(n):
        for x in range(n):
            if full[y, x]: continue
            fit = [k for k, (w, h) in enumerate(S) if not full[np.ix_(np.arange(y, y + h) % n, np.arange(x, x + w) % n)].any()]
            w, h = S[rng.choice(fit, p=W[fit] / W[fit].sum())]; full[np.ix_(np.arange(y, y + h) % n, np.arange(x, x + w) % n)] = True; R.append((x, y, w, h))
    return R
def block():
    t = Tile(256, 256, BLOCK, 0); rng = np.random.RandomState(5); U = 16
    for x, y, w, h in flags():
        x, y, w, h = x * U, y * U, w * U, h * U; k = rng.choice([0, 1, 2], p=[.52, .28, .2])
        for v in range(h):
            for u in range(w):
                c = 5 if u == w - 1 or v == h - 1 else k
                if c == k and (u == 0 and v < h - 3 or v == 0 and u < w - 3): c = 0 if k == 1 else 4      # 왼쪽 위 모만 얇게 밝다
                if c == k and (u == w - 2 and v > 2 or v == h - 2 and u > 2): c = 3 if k == 1 else 1
                if (u, v) in ((0, 0), (w - 2, 0), (0, h - 2), (w - 2, h - 2)): c = 5                     # 모서리는 한 칸 깎인다
                t.put(x + u, y + v, c)
        q = rng.rand(); dk = 3 if k == 1 else 1
        if w * h >= 2 * U * U and q < .4:                                                              # 닳은 자국
            for _ in range(rng.randint(1, 3)): a, b = rng.randint(4, w - 8), rng.randint(4, h - 5); [t.put(x + a + i, y + b, dk) for i in range(rng.randint(2, 5))]
        elif q < .5: [t.put(x + w - 3 - i, y + h - 3 - n, 5 if i + n < 1 else 3) for i in range(3) for n in range(3 - i)]      # 이 빠진 모서리
        elif w * h >= 4 * U * U and q < .62:                                                            # 실금 하나
            a = rng.randint(8, w - 9); [t.put(x + a + (i * 2) // 5, y + 1 + i, 3) for i in range(rng.randint(8, h // 2 + 2))]
    return t


# ------------------------------------------------------------------ 돌마당 (발전한 마을의 건물 둘레)
YARD = ['#a29380', '#ab9c88', '#998a77', '#8a7c6a', '#b6a893', '#7f7262']      # 바탕 셋 · 줄눈 · 왼쪽 위 모 · 짙은 줄눈
def yard():
    """작은 네모 돌을 벽돌처럼 어긋나게 깐다. 큰길의 큰 판돌보다 작고 한 톤 어두워, 길이 먼저 읽힌다"""
    t = Tile(128, 128, YARD, 3); rng = np.random.RandomState(11)
    for r in range(16):
        x = (r % 2) * 5 + int(rng.randint(0, 3)); end = x + 128; L = []
        while end - x > 13: w = int(rng.choice([8, 9, 10, 11, 12])); w = w if end - x - w >= 7 else end - x; L.append((x, w)); x += w
        if end - x: L.append((x, end - x))
        for x0, w in L:
            k = rng.choice([0, 1, 2], p=[.5, .25, .25])
            for v in range(8):
                for u in range(w):
                    c = 3 if u == w - 1 or v == 7 else k
                    if c == k and (v == 0 and 0 < u < w - 2): c = 4 if k == 1 else 1
                    if c == k and v == 6 and u > 0: c = 2
                    if (u, v) in ((0, 0), (w - 2, 0), (0, 6), (w - 2, 6)): c = 3      # 닳아 둥근 모서리
                    t.put(x0 + u, r * 8 + v, c)
            t.put(x0 + w - 1, r * 8 + 7, 5)
            if rng.rand() < .16: a = rng.randint(2, max(3, w - 4)); t.put(x0 + a, r * 8 + 3, 2 if k != 2 else 3); t.put(x0 + a + 1, r * 8 + 3, 2 if k != 2 else 3)
    return t


# ------------------------------------------------------------------ 흙길
DIRT = ['#98704e', '#906a49', '#856044', '#9f7754', '#ab845f']      # 바탕 · 옅은 그늘 · 그늘 · 옅은 밝음 · 밝음
PEB = [[".441.", "44002", "10022", ".222."], [".44.", "4002", ".22."], ["44.", "402", ".22"], [".4440.", "440002", "400022", ".2222."]]
def pebbles(t, P, rng, key, arts=PEB):
    for x, y in P: t.stamp(arts[rng.randint(len(arts))], x, y, key)
def flake(t, x, y, w, h, k, rng):
    """납작한 얼룩 하나: 줄마다 조금씩 어긋난 누운 잎 모양"""
    for j in range(h):
        u = (j + .5) / h * 2 - 1; l = max(2, int(round(w * math.sqrt(1 - u * u * .8)))); o = rng.randint(-1, 2)
        for i in range(l): t.put(x - l // 2 + o + i, y + j, k)
def streak(t, x, y, ang, bend, n, k, wd=1):
    """바퀴 자국 · 모래 물결 따위 휘는 줄"""
    X, Y = x, y
    for i in range(n):
        for q in range(wd if 1 < i < n - 2 else 1): t.put(int(round(X)), int(round(Y)) + q, k)
        X += math.cos(ang); Y += math.sin(ang); ang += bend
def dirt():
    t = Tile(128, 128, DIRT); w = h = 128; rng = np.random.RandomState(3); K = {'0': 0, '1': 3, '2': 2, '4': 4}
    for x, y in scatter(w, h, 13, 8, n=60): flake(t, x, y, rng.randint(6, 15), rng.randint(2, 5), 3 if rng.rand() < .55 else 1, rng)
    for x, y in scatter(w, h, 38, 21, n=7):
        a = rng.uniform(-.16, .16); b = rng.uniform(-.006, .006); l = rng.randint(18, 34)
        for off in (0, 8): o = rng.randint(-3, 4); streak(t, x + o, y + off, a, b, l, 1, 2); streak(t, x + o + 4, y + off + 2, a, b, l // 2, 3)
    pebbles(t, scatter(w, h, 17, 5, n=22), rng, K)
    return t


# ------------------------------------------------------------------ 밭: 한 타일에 이랑 셋(11 · 11 · 10칸), 타일 가장자리는 늘 고랑
FIELD = ['#5a3a2e', '#6e4836', '#80573e', '#8e6648', '#9a7252']
CLOD = [[".34.", "4332", "3221", ".11."], ["34.", "322", ".11"], [".344.", "33322", "32211", ".111."], ["34", "21"], [".433", "3322", ".111"]]
def lumps(w, rng, lo, hi, hs):
    """덩이진 옆모습: 너비 lo~hi칸짜리 덩이가 이어진 줄의 높이 (끝 칸은 한 칸 낮다)"""
    o = []
    while len(o) < w:
        l = min(rng.randint(lo, hi), w - len(o)); k = rng.choice(hs); o += [max(0, k - 1)] + [k] * (l - 2) + [max(0, k - 1)] if l > 2 else [0] * l
    return np.roll(o, rng.randint(w))
def field():
    """이랑 등은 끊긴 밝은 결, 아래는 울퉁불퉁한 그늘, 사이는 짙은 고랑. 흙덩이 몇 개"""
    t = Tile(128, 128, FIELD, 0); w = 128; rng = np.random.RandomState(5)
    for ty in range(4):
        for y0, rh in ((0, 11), (11, 11), (22, 10)):
            Y = ty * 32 + y0; top = 2 - lumps(w, rng, 5, 12, (0, 1, 1, 2, 2)); bot = rh - 2 + lumps(w, rng, 4, 10, (0, 0, 1, 1)); sh = lumps(w, rng, 5, 11, (1, 2, 2, 3)); hi = lumps(w, rng, 4, 10, (0, 1, 1, 2, 3))
            for x in range(w):
                for y in range(top[x], bot[x]): t.put(x, Y + y, 1 if y >= bot[x] - sh[x] and y > top[x] + 2 else 3 if y < top[x] + hi[x] else 2)
                if hi[x] == 3: t.put(x, Y + top[x], 4)
    for x, y in scatter(w, 128, 15, 3, n=34): t.stamp(CLOD[rng.randint(len(CLOD))], x, y, {'1': 1, '2': 2, '3': 3, '4': 4}) if (y % 32) % 11 in (5, 6, 7, 8) else None
    return t


# ------------------------------------------------------------------ 물
WATER = ['#4a6c78', '#436571', '#7899a0']
def water():
    t = Tile(128, 128, WATER); w = h = 128; rng = np.random.RandomState(6)
    for x, y in scatter(w, h, 15, 4, n=44): flake(t, x, y, rng.randint(9, 22), rng.randint(1, 4), 1, rng)
    for x, y in scatter(w, h, 15, 31, n=34):
        l, k = [(4, 0), (5, 0), (6, 1), (8, 1), (9, 2), (11, 2)][rng.randint(6)]; q = rng.choice([-1, 1])
        for i in range(l):                                  # 잔물결: 가운데가 한 칸 솟거나 한쪽 끝이 한 칸 처진다
            dy = 0 if k == 0 else (0 if (i < l * .6) == (q > 0) else 1) if k == 1 else (0 if l * .28 < i < l * .72 else 1)
            t.put(x + i, y + dy, 2); t.put(x + i + 1, y + dy + 1, 1) if t.get(x + i + 1, y + dy + 1) != 2 else None
    return t


# ------------------------------------------------------------------ 모래
SAND = ['#d2bc96', '#c4ad87', '#b09a76', '#dcc8a5']
def sand():
    t = Tile(256, 256, SAND); w = h = 256; rng = np.random.RandomState(8)
    for x, y in scatter(w, h, 36, 12, n=40):                # 바람 물결: 나란한 두세 줄
        a = rng.uniform(-.28, .02); b = rng.uniform(.012, .03); l = rng.randint(12, 24)
        for r in range(rng.randint(1, 4)):
            q = l - r * rng.randint(3, 6); ox = rng.randint(-4, 5)
            if q > 5: streak(t, x + ox, y + r * 5, a, b, q, 1); streak(t, x + ox + 1, y - 1 + r * 5, a, b, q - 2, 3)
    pebbles(t, scatter(w, h, 38, 6, dens=~ndi.binary_dilation(np.pad(t.a > 0, 5, mode='wrap'), np.ones((3, 3)), 4)[5:-5, 5:-5] * 1., n=26), rng, {'0': 0, '1': 3, '2': 2, '4': 3})
    return t


# ------------------------------------------------------------------ 황무지
WASTE = ['#907262', '#886b5c', '#775d50', '#987a69', '#a88a79']
def cracked(pal, sd=0, rate=.4):
    """메마른 땅: 군데군데 갈라진 판(세포 그림의 변 가운데 일부만), 납작한 얼룩, 돌. 갈라진 칸도 돌려준다"""
    t = Tile(256, 256, pal); w = h = 256; rng = np.random.RandomState(12 + sd); W = lambda d, n: (d + n / 2) % n - n / 2
    for x, y in scatter(w, h, 17, 22 + sd, n=130): flake(t, x, y, rng.randint(7, 17), rng.randint(2, 5), 3 if rng.rand() < .5 else 1, rng)
    P = scatter(w, h, 17, 14 + sd); Y, X = np.mgrid[0:h, 0:w]; wx = (noise(w, h, 4, 1 + sd) - .5) * 8; wy = (noise(w, h, 4, 2 + sd) - .5) * 8
    D = np.stack([np.hypot(W(X + wx - a, w), W(Y + wy - b, h) * 1.2) for a, b in P]); lab = D.argmin(0); dry = noise(w, h, 9, 30 + sd) > .33; keep = np.random.RandomState(17 + sd).rand(len(P), len(P)) < rate; keep |= keep.T; cr = np.zeros((h, w), bool)
    for ax in (0, 1): o = np.roll(lab, 1, ax); cr |= (lab != o) & keep[lab, o]            # 판과 판 사이 변마다 갈라졌는지 정한다
    cr &= dry
    big, n = ndi.label(np.tile(cr, (3, 3)), np.ones((3, 3))); sz = ndi.sum(np.ones_like(big), big, range(n + 1)); cr &= (sz[big] > 22)[h:2 * h, w:2 * w]
    lip = np.roll(cr, (1, 1), (0, 1)) & ~cr; t.a[lip] = 3; t.a[cr] = 2
    pebbles(t, scatter(w, h, 27, 6 + sd, dens=~ndi.binary_dilation(np.pad(cr, 4, mode='wrap'), np.ones((3, 3)), 3)[4:-4, 4:-4] * 1., n=44), rng, {'0': 0, '1': 3, '2': 2, '4': 4})
    return t, cr
def waste(): return cracked(WASTE)[0]


# ------------------------------------------------------------------ 마계 재: 차갑고 짙은 잿빛에 금 몇 줄. 불씨는 넣지 않는다(256px마다 격자로 되풀이돼 보인다. 지도에 놓이는 불씨 물건이 맡는다)
ASH = ['#403840', '#3a333b', '#2c262f', '#474047', '#574e59']
def ash(): return cracked(ASH, 60, .22)[0]


# ------------------------------------------------------------------ 자갈길: 흙길 위에 모인 잔돌
GRAVEL = DIRT + ['#c6aa8a', '#b39a80', '#998370', '#7c6856']           # 흙 다섯 + 돌 네 톤 (돌마다 이웃한 세 톤)
GPEB = [["ab.", "bbc", ".cs"], [".ab.", "abbc", ".ccs"], ["aab.", "abbc", "bbcc", ".css"], [".aab.", "aabbc", "abbcc", ".cccs"], ["aabb.", "abbbc", ".cccs"],
        [".aaab.", "aabbbc", "abbbcc", ".bcccs", "..sss."], ["..aab..", ".aabbbc", "aabbbcc", "abbbbcc", ".bccccs", "..ssss."]]
def gravel():
    """잔돌은 무더기로 모인다: 큰 돌 하나에 작은 돌 두엇이 붙고, 무더기 사이에는 흙이 드러난다"""
    t = Tile(256, 256, GRAVEL); t.a = np.tile(dirt().a, (2, 2)); w = h = 256; rng = np.random.RandomState(4); used = []; d = np.clip((noise(w, h, 8, 12) - .2) * 1.6, 0, 1)
    def one(x, y, arts): o = 5 + (rng.rand() < .4); t.stamp(arts[rng.randint(len(arts))], x, y, {'a': o, 'b': o + 1, 'c': o + 2, 's': 2})
    for x, y in scatter(w, h, 15, 1, d * .9 + .04, n=150):
        big = rng.rand() < .4; R = 7 if big else 5.5; a = rng.rand() * 6.28; L = []
        for i in range(rng.randint(1, 5) + big): a += rng.uniform(.9, 1.7); L.append((int(round(x + math.cos(a) * R * rng.uniform(1, 1.25))), int(round(y + math.sin(a) * R * .8)), GPEB[:2] if rng.rand() < .55 else GPEB[2:5]))
        for q in sorted(L + [(x, y, GPEB[5:] if big else GPEB[2:5])], key=lambda q: q[1]): one(*q)          # 아래(앞) 돌이 위 돌을 덮는다
        used.append((x, y, 13))
    for x, y in scatter(w, h, 11, 3, taken=used, n=60): one(x, y, GPEB[:2])
    return t


# ------------------------------------------------------------------ 바위: 윗면(넓은 판), 앞면(가파른 14줄)
CLIFF = ['#a48e76', '#aa957d', '#948069', '#7d6a57', '#b9a58b', '#9e8971']      # 바탕 · 밝은 판 · 그늘 · 금 · 밝은 모 · 어두운 판
def cliff_top():
    """닳은 바위 판 몇 장이 맞물린다. 판마다 톤이 조금 다르고, 왼쪽 위 모는 밝고 오른쪽 아래는 그늘. 틈은 군데군데 닳아 이어진다"""
    t = Tile(256, 256, CLIFF); w = h = 256; rng = np.random.RandomState(5); W = lambda d, n: (d + n / 2) % n - n / 2; at = lambda m, dx, dy: np.roll(m, (dy, dx), (0, 1))
    P = scatter(w, h, 34, 9); Y, X = np.mgrid[0:h, 0:w]; wx = (noise(w, h, 5, 3) - .5) * 9; wy = (noise(w, h, 5, 4) - .5) * 9; R = rng.uniform(0, 260, len(P))
    lab = np.stack([W(X + wx - a, w) ** 2 + (W(Y + wy - b, h) * 1.35) ** 2 - r for (a, b), r in zip(P, R)]).argmin(0)
    nb = np.zeros((len(P), len(P)), int)
    for ax in (0, 1): o = np.roll(lab, 1, ax); np.add.at(nb, (lab, o), 1); np.add.at(nb, (o, lab), 1)
    tone = np.full(len(P), -1)
    for i in np.argsort(-(nb > 0).sum(1)): tone[i] = min((0, 1, 5), key=lambda k: (nb[i][tone == k].sum(), (tone == k).sum()))      # 맞닿은 길이가 가장 짧은 톤을 고른다
    t.a = tone[lab].astype(np.int8); worn = noise(w, h, 7, 6)
    dn = (lab != at(lab, 0, -1)) | (lab != at(lab, -1, 0)); up = at(dn, 1, 1) & ~dn
    odd = (t.a != at(t.a, 0, -1)) | (t.a != at(t.a, -1, 0))
    t.a[up & (worn > .3)] = 4; t.a[at(dn, -1, -1) & ~dn & ~up & (worn > .55)] = 2; t.a[dn & (worn > .2)] = 2; t.a[dn & odd] = 2; t.a[dn & (worn > .42)] = 3
    free = ~ndi.binary_dilation(np.pad(dn, 8, mode='wrap'), np.ones((3, 3)), 6)[8:-8, 8:-8] * 1.
    for x, y in scatter(w, h, 26, 7, dens=free, n=30):
        if rng.rand() < .4:                                              # 가는 금: 꺾인 두 토막, 아래 모가 밝다
            a = rng.uniform(.3, 1) * rng.choice([-1, 1]); l = rng.randint(4, 7)
            for dy, k in ((1, 4), (0, 3)): streak(t, x, y + dy, a, 0, l, k); streak(t, round(x + math.cos(a) * l), round(y + math.sin(a) * l) + dy, a * .2, 0, l - 1, k)
        else: t.stamp([["444..", "45553", ".5533", "..33."], [".444.", "45553", "5553.", ".33.."], ["44.", "453", ".33"]][rng.randint(3)], x, y, {'4': 4, '5': 1, '3': 2})
    return t
FACE = ['#33292a', '#4a3c35', '#66544a', '#806b5a', '#988270', '#b9a58b']
def cliff_face():
    """가파른 앞면: 윗줄은 빛 받은 모, 그 아래 비스듬히 쪼개진 바위 덩이, 맨 아랫줄은 땅에 닿은 짙은 그늘"""
    t = Tile(256, 14, FACE, 3); rng = np.random.RandomState(8); w = 256; X = []; x = 0
    while x < w - 6: X.append((x, rng.uniform(-.5, .5), rng.randint(2))); x += rng.choice([8, 10, 12, 15, 19, 23])
    lab = np.zeros((14, w), int)
    for i, (a, sl, br) in enumerate(X):                                  # 세로 틈마다 기울기가 다르고, 덩이 둘 가운데 하나는 가로로 한 번 더 쪼개진다
        b, sr, _ = X[(i + 1) % len(X)]; b += w if i + 1 == len(X) else 0; my, ms = rng.choice([4, 5, 8, 9]), rng.uniform(-.35, .35)
        for y in range(14):
            l, r = round(a + sl * (y - 7)), round(b + sr * (y - 7))
            for x in range(l, r): lab[y, x % w] = i * 2 + (br > 0 and y > my + ms * (x - (l + r) / 2)) + 1
    R = lambda dx: np.roll(lab, dx, 1); U = np.vstack([lab[:1], lab[:-1]]); D = np.vstack([lab[1:], lab[-1:]])
    gap = (lab != R(-1)) | (lab != D); lit = ((lab != R(1)) | (lab != U)) & ~gap; g2 = np.vstack([gap[1:], gap[-1:]]) | np.roll(gap, -1, 1)
    t.a[g2 & ~gap] = 2; t.a[lit] = 4; t.a[gap] = 1; low = np.arange(14)[:, None] >= 9; t.a = np.where(low & (t.a > 1), t.a - 1, t.a).astype(np.int8)
    t.a[0] = 5; t.a[1] = np.where(t.a[1] == 1, 1, 4); t.a[13] = 0; t.a[12] = np.minimum(t.a[12], 1)
    return t


# ------------------------------------------------------------------ 다리 한 칸: h = 동서로 건넌다(널은 남북), v = 남북으로 건넌다(널은 동서)
def bridge(vert):
    """널 다섯 장. 널마다 왼쪽(위) 모가 밝고 사이는 짙은 틈. 긴 쪽 가장자리 두 줄은 받침 보: 두 칸이 붙으면 널 이음매로 읽힌다"""
    t = Tile(32, 32, TIMB + [IRON[1]], 3); P = (lambda a, b, k: t.put(b, a, k)) if vert else t.put      # a = 건너는 쪽, b = 폭
    a = 0
    for n, wd in enumerate((6, 7, 6, 7, 6)):
        for i in range(wd):
            for b in range(32): P(a + i, b, 1 if i == wd - 1 else 4 if i == 0 or n == 3 else 3)
        for b0, l, i in (((8, 9, 3),), ((17, 8, 2), (6, 5, 4)), ((11, 7, 3),), ((6, 8, 4), (18, 6, 2)), ((15, 9, 2),))[n]:      # 결
            for b in range(b0, b0 + l): P(a + i, b, 3 if n == 3 else 2)
        for b in ((4,), (27,), (), (4,), (27,))[n]: P(a + 2, b, 6)                                                                # 못
        a += wd
    for i in range(32):
        for b, k in ((0, 1), (1, 4), (30, 2), (31, 1)): P(i, b, k)
        b = t.a[i, 2] if vert else t.a[2, i]; P(i, 2, max(1, b - 1))      # 보 밑 그늘
    return t


ALL = dict(grass=grass, dirt=dirt, gravel=gravel, pave=pave, block=block, yard=yard, field=field, sand=sand, water=water, waste=waste, ash=ash, cliff_top=cliff_top, cliff_face=cliff_face, bridge_h=lambda: bridge(False), bridge_v=lambda: bridge(True))
def main():
    look = sys.argv[sys.argv.index('--look') + 1] if '--look' in sys.argv else None
    only = [n for n in sys.argv[1:] if n in ALL] or list(ALL); os.makedirs(TEX, exist_ok=True)
    for n in only:
        t = ALL[n](); a = t.rgb()
        if n == 'grass': g = t.a.astype(np.uint8); Image.fromarray(np.dstack([g, g, g, np.full_like(g, 255)])).save(f'{TEX}/grass.png')
        else: Image.fromarray(a).save(f'{TEX}/{n}.png')
        if n == 'pave': Image.fromarray(centers(a)).save(f'{TEX}/pave_ctr.png')
        if look: b = np.tile(a, (2, 2, 1)); Image.fromarray(b).resize((b.shape[1] * 3, b.shape[0] * 3), 0).save(f'{look}/{n}.png')
        print(n, t.w, t.h, [round(float((t.a == k).mean()), 3) for k in range(len(t.pal))], a.reshape(-1, 3).mean(0).round())
if __name__ == '__main__': main()
