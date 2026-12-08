"""마을 발전 그림 굽기 (docs/TOWN_GROWTH.md 10). 비용 없는 절차 그림: pixelcore의 방법(모양 · 면의 방향 · 재질, 계산한 빛, 램프 단계, 덩어리)을 빌려
게임의 B 톤 재질 램프(art16 MAT · RAMP)로 칠하고 굵은 외곽선을 두른다. 결과는 game/tex/dev/*.png + dev.json (render.js가 읽는다).
  python tools/art_dev/bake_dev.py
"""
import json
import math
import os

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "game", "tex", "dev")
INK = (42, 34, 38, 255)   # 외곽선 (game INK16 쪽 색)

def hx(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
# 게임 재질 램프 (art16 ART.MAT / ART.RAMP 그대로). 0 가장 어둠 … 6 가장 밝음
R = {k: [hx(c) for c in v] for k, v in {
    "stone": ["#2e2e36", "#4a4b54", "#62646c", "#7a7c84", "#7a7c84", "#9698a0", "#b2b4b6"],
    "stone2": ["#3a3a42", "#55565e", "#6d6f77", "#868890", "#868890", "#a2a4a8", "#bfc0c0"],
    "timber": ["#2e1e18", "#4a3024", "#634232", "#7a5640", "#7a5640", "#8e6a50", "#a28062"],
    "log": ["#3a2618", "#5e3e28", "#7c5436", "#956a44", "#956a44", "#ae8458", "#c49e70"],
    "plank": ["#3a2a22", "#5a4030", "#7a583e", "#94704c", "#94704c", "#ac8a60", "#c2a276"],
    "red": ["#3c2024", "#62302e", "#874236", "#a4553f", "#a4553f", "#bc6e50", "#cf8a66"],
    "plaster": ["#6e5c4e", "#9a8470", "#bba48a", "#d2bea0", "#d2bea0", "#e2d2b8", "#eee4d0"],
    "gold": ["#4a3a1a", "#705828", "#987a36", "#b89648", "#b89648", "#ceb060", "#e2c87e"],
    "water": ["#2c4c68", "#3a6280", "#4a7c9c", "#4a7c9c", "#5e92b0", "#86b2c6", "#d4e6e4"],
    "thatch": ["#4a3a20", "#6e5630", "#8e7240", "#a88c52", "#a88c52", "#c0a666", "#d4be80"],
    "green": ["#2a3c2c", "#3c5640", "#527456", "#6c9070", "#6c9070", "#88aa86", "#a8c4a0"],
    "orange": ["#4a2a18", "#7a4220", "#a85c28", "#cc7a34", "#cc7a34", "#e09a4c", "#f0bc70"],
    "grass": ["#3a5a3c", "#557a48", "#6a9150", "#7ea25a", "#7ea25a", "#98b86a", "#b2cc80"],
}.items()}
L = (-0.55, -0.62, 0.56)   # 빛: 왼쪽 위 앞 (x 오른쪽 +, y 아래 +, z 보는 쪽 +)
LN = math.sqrt(sum(c * c for c in L)); L = tuple(c / LN for c in L)

def tone(n, bias=0.0):
    """면의 방향 n(정규화 전 괜찮음) → 램프 단계 1..6 (0은 외곽선 몫으로 남긴다)"""
    m = math.sqrt(sum(c * c for c in n)) or 1
    d = sum(a * b for a, b in zip(n, L)) / m + bias
    return max(1, min(6, int(round(1 + (d + 0.35) / 1.25 * 5))))


class Pic:
    def __init__(s, w, h): s.w, s.h = w, h; s.px = [[None] * w for _ in range(h)]
    def put(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h and c: s.px[y][x] = c
    def get(s, x, y): return s.px[y][x] if 0 <= x < s.w and 0 <= y < s.h else None
    # ---- 모양 + 면 + 재질
    def box(s, x0, y0, w, h, top, ramp, pat=None, side=0):
        """앞면(보는 쪽) + 윗면(top 줄) + 오른쪽 옆면(side 칸). pat(u, v) → 단계 보정(-1·0·+1)"""
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                u, v = x - x0, y - y0
                if v < top: n = (0, -1, 0.35)          # 윗면: 하늘을 본다
                elif u >= w - side: n = (1, 0.2, 0.5)  # 오른쪽 옆면: 그늘
                else: n = (-0.15 * (1 - 2 * u / max(1, w - 1)), 0.1, 1)   # 앞면: 왼쪽이 조금 밝다
                t = tone(n) + (pat(u, v - top if v >= top else -1) if pat else 0)
                s.put(x, y, ramp[max(1, min(6, t))])
    def cyl(s, cx, y0, r, h, ramp, pat=None, cap=None, capr=None):
        """선 원통 (중심 cx, 위 y0, 반지름 r, 높이 h). cap: 윗면 타원을 그 램프로"""
        for y in range(y0, y0 + h):
            for x in range(int(cx - r), int(cx + r) + 1):
                nx = (x + 0.5 - cx) / r
                if abs(nx) > 1: continue
                t = tone((nx, 0.15, math.sqrt(max(0, 1 - nx * nx)))) + (pat(x, y - y0) if pat else 0)
                s.put(x, y, ramp[max(1, min(6, t))])
        if cap:
            ry = max(1, round(r * 0.38))
            for yy in range(-ry, ry + 1):
                for x in range(int(cx - r), int(cx + r) + 1):
                    nx = (x + 0.5 - cx) / r
                    if nx * nx + (yy / (ry + 0.3)) ** 2 <= 1:
                        s.put(x, y0 + yy, (capr or cap)(nx, yy / (ry + 0.3)))
    def sphere(s, cx, cy, r, ramp):
        for y in range(int(cy - r), int(cy + r) + 1):
            for x in range(int(cx - r), int(cx + r) + 1):
                nx, ny = (x + 0.5 - cx) / r, (y + 0.5 - cy) / r
                if nx * nx + ny * ny > 1: continue
                s.put(x, y, ramp[tone((nx, ny, math.sqrt(max(0, 1 - nx * nx - ny * ny))))])
    # ---- 마무리: 혼자 튀는 점 지우기(덩어리 규칙) + 굵은 외곽선
    def finish(s):
        for _ in range(1):
            for y in range(s.h):
                for x in range(s.w):
                    c = s.px[y][x]
                    if not c: continue
                    nb = [s.get(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                    nb = [n for n in nb if n]
                    if len(nb) >= 3 and all(n != c for n in nb):
                        s.px[y][x] = max(set(nb), key=nb.count)
        edge = [(x, y) for y in range(s.h) for x in range(s.w) if not s.px[y][x] and any(s.get(x + dx, y + dy) and s.get(x + dx, y + dy) != INK for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in edge: s.px[y][x] = INK
    def img(s):
        im = Image.new("RGBA", (s.w, s.h), (0, 0, 0, 0))
        for y in range(s.h):
            for x in range(s.w):
                if s.px[y][x]: im.putpixel((x, y), s.px[y][x])
        return im


# ---- 재질 무늬
def courses(bw=5, bh=3, off=2):   # 쌓은 돌: 줄눈(어둡게)과 돌 윗단(밝게)
    def f(u, v):
        if v < 0: return 0
        row = v // bh
        if v % bh == bh - 1: return -2
        if (u + (off if row % 2 else 0)) % bw == bw - 1: return -2
        return 1 if v % bh == 0 else 0
    return f
def grain(k=3, vertical=True):   # 판자 결
    return lambda u, v: (-1 if ((u if vertical else max(v, 0)) % k == k - 1) else 0)
def stripes(a, b, k=3):   # 차양 줄무늬: 램프 둘을 번갈아
    return lambda x: a if (x // k) % 2 == 0 else b


def well():
    p = Pic(18, 30)
    for x in (2, 14):   # 기둥
        p.cyl(x + 0.5, 6, 1.2, 17, R["timber"], grain(4, False))
    for y in range(2, 9):   # 맞배지붕: 왼쪽 비탈은 빛, 오른쪽은 그늘, 기와 줄
        half = 9 - (y - 2) * 0
        for x in range(0, 18):
            left = x < 9
            t = (5 if left else 3) + (-1 if (y - 2) % 2 == 1 else 0) + (1 if y == 2 else 0)
            p.put(x, y, R["red"][max(1, min(6, t))])
    for x in range(1, 17): p.put(x, 9, R["red"][1])   # 처마 그늘
    for y in range(9, 14): p.put(9, y, R["thatch"][4])   # 밧줄
    p.box(7, 14, 4, 4, 1, R["plank"], grain(2))   # 두레박
    p.cyl(9, 22, 7.5, 8, R["stone"], courses(4, 3), cap=lambda nx, ny: R["water"][1] if nx * nx + ny * ny < 0.55 else R["stone"][6 if ny < 0 else 5])
    p.finish(); return p

def fountain(frame):
    p = Pic(22, 28)
    p.cyl(11, 21, 10, 6, R["stone"], courses(5, 3),
          cap=lambda nx, ny: (R["water"][6] if (nx * 3 + ny * 2 + frame) % 2 > 1.6 else R["water"][4 if ny < 0.2 else 3]) if nx * nx + ny * ny < 0.62 else R["stone"][6 if ny < 0 else 5])
    p.cyl(11, 9, 2.2, 12, R["stone2"], courses(3, 4, 1))
    p.cyl(11, 8, 5, 2, R["stone2"], cap=lambda nx, ny: R["water"][5] if nx * nx + ny * ny < 0.5 else R["stone2"][6])
    for y in range(3, 7): p.put(11, y, R["water"][6]); p.put(10, y, R["water"][5])
    for k, (x0, d) in enumerate(((5, -1), (17, 1))):   # 떨어지는 물: 두 컷
        for y in range(9, 20):
            if (y + frame * 2) % 4 != 3: p.put(x0 + (0 if y < 12 else d), y, R["water"][5 if y % 2 else 6])
    p.finish(); return p

def stall(roof_a, roof_b, counter, stone=False):
    p = Pic(24, 30)
    for x in (1, 21): p.box(x, 8, 2, 20, 0, R["timber"], grain(5, False), side=1)
    for y in range(1, 9):   # 차양: 위로 갈수록 밝은 비탈 + 줄무늬
        for x in range(0, 24):
            ramp = stripes(roof_a, roof_b, 3)(x)
            t = 6 - (y - 1) // 2
            p.put(x, y, ramp[max(2, min(6, t))])
    for x in range(0, 24):   # 물결 끝단
        if x % 3 != 1: p.put(x, 9, stripes(roof_a, roof_b, 3)(x)[2])
    p.box(0, 18, 24, 11, 3, counter, courses(6, 3) if stone else grain(4), side=3)
    p.sphere(5, 16, 2.6, R["orange"]); p.sphere(10, 16.5, 2.2, R["red"]); p.sphere(15, 16, 2.6, R["green"]); p.sphere(19.5, 16.5, 2, R["gold"])
    p.finish(); return p

def pali():
    p = Pic(16, 26)
    for i, x in enumerate((2, 6, 10, 14)):
        top = 3 + (i % 2)
        p.cyl(x, top + 2, 2, 22 - top, R["log"], lambda xx, v: -1 if v % 7 == 6 else 0)
        for k in range(3): p.put(x - 1 + k, top + 1 if k != 1 else top, R["log"][5 if k == 0 else 4])   # 깎은 끝
    for x in range(0, 16): p.put(x, 10, R["thatch"][3]); p.put(x, 18, R["thatch"][2])   # 묶은 줄
    p.finish(); return p

def stonew():
    p = Pic(16, 28)
    p.box(0, 7, 16, 21, 3, R["stone"], courses(5, 3), side=0)
    for x0 in (0, 10): p.box(x0, 1, 6, 7, 2, R["stone"], courses(6, 3), side=1)
    p.finish(); return p

def site():
    p = Pic(18, 18)
    for x in (1, 16): p.cyl(x + 0.5, 3, 1, 13, R["timber"])
    for x in range(2, 16): p.put(x, 5 + (1 if 5 < x < 12 else 0), R["thatch"][5])
    p.box(3, 11, 6, 5, 2, R["stone"], courses(3, 3), side=1); p.box(8, 13, 6, 4, 2, R["stone"], courses(3, 3), side=1); p.box(5, 8, 5, 4, 2, R["stone"], None, side=1)
    p.box(11, 9, 6, 2, 1, R["plank"], None)
    p.finish(); return p

def devsign():
    p = Pic(16, 26)
    p.cyl(8, 12, 1.4, 14, R["log"])
    p.box(1, 1, 14, 11, 2, R["plank"], grain(3, False), side=1)
    p.box(3, 4, 8, 6, 0, R["plaster"], lambda u, v: -2 if v in (1, 3) and 1 <= u <= 6 else 0)
    p.put(10, 4, R["red"][5]); p.put(4, 4, R["red"][4])
    p.finish(); return p

def creek():
    p = Pic(16, 16)
    for y in range(6, 13):
        for x in range(16): p.put(x, y, R["water"][6 if y == 6 else 4 if y < 9 else 3])
    p.box(10, 1, 5, 5, 1, R["plank"], grain(2))
    p.finish(); return p

def stones():
    p = Pic(16, 16)
    for y in range(4, 13):
        for x in range(16): p.put(x, y, R["water"][6 if y == 4 else 4 if y < 8 else 3])
    for x in (1, 6, 11): p.box(x, 6, 4, 4, 2, R["stone2"], None, side=1)
    p.finish(); return p

def empty():   # 빈 광장: 깔린 돌판 몇 장
    p = Pic(18, 12)
    for i, (x, y) in enumerate(((0, 3), (6, 2), (12, 3), (3, 7), (9, 7))):
        p.box(x, y, 6 if i < 3 else 6, 4, 1, R["stone2"], None, side=1)
    p.finish(); return p

def fence():   # 울타리: 기둥 셋, 가로대 둘
    p = Pic(18, 16)
    for y in (5, 10): p.box(0, y, 18, 2, 1, R["plank"], grain(5))
    for x in (1, 8, 15): p.cyl(x + 0.5, 2, 1.2, 13, R["timber"])
    p.finish(); return p

def bridge(stone):
    p = Pic(18, 18)
    for y in range(5, 15):
        for x in range(18): p.put(x, y, R["water"][6 if y == 5 else 4 if y < 9 else 3])
    if stone:
        p.box(0, 4, 18, 8, 2, R["stone"], courses(4, 3))
        for x0 in (3, 11):
            for y in range(10, 13):
                for x in range(x0, x0 + 4): p.put(x, y, R["water"][2])
    else:
        p.box(0, 6, 18, 5, 2, R["plank"], grain(3))
        for x in (1, 16): p.cyl(x + 0.5, 3, 1, 11, R["timber"])
    p.finish(); return p


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    pics = {"well": well(), "fountain": fountain(0), "fountain1": fountain(1), "stall": stall(R["red"], R["plaster"], R["plank"]), "stall2": stall(R["gold"], R["plaster"], R["stone"], True),
            "pali": pali(), "stonew": stonew(), "site": site(), "devsign": devsign(), "creek": creek(), "stones": stones(), "bridge2": bridge(False), "bridge3": bridge(True), "empty": empty(), "fence": fence()}
    meta = {}
    for k, p in pics.items(): p.img().save(os.path.join(OUT, k + ".png")); meta[k] = {"w": p.w, "h": p.h}
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w"))
    sheet = Image.new("RGBA", (sum(p.w for p in pics.values()) + 4 * len(pics), 32), (120, 150, 90, 255)); x = 2
    for p in pics.values(): sheet.alpha_composite(p.img(), (x, 31 - p.h)); x += p.w + 4
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(os.path.join(OUT, "..", "..", "..", "tools", "art_dev", "sheet.png"))
    print(meta)
