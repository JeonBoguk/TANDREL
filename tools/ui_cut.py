"""AI로 만든 UI 조각 그림(art/ui_src/kit.png, icons.png: 자홍 배경)을 잘라 도트 격자로 줄인다 → game/ui/*.png
원본 한 도트 ≈ 5.2px. 칸마다 가운데 쪽 픽셀의 중앙값으로 색을 고르고, 배경이 반 넘는 칸은 투명.
  python tools/ui_cut.py"""
import numpy as np
from PIL import Image
from scipy import ndimage
DOT = 5.2
def load(p):
    im = np.array(Image.open(p).convert("RGB")).astype(int); r, g, b = im[..., 0], im[..., 1], im[..., 2]
    return im, (r > 170) & (b > 170) & (g < 120) & (abs(r - b) < 90)
def pixelize(im, bg, x0, y0, x1, y1, dot=None):
    dot = dot or DOT; W, H = max(1, round((x1 - x0) / dot)), max(1, round((y1 - y0) / dot)); out = np.zeros((H, W, 4), np.uint8)
    for j in range(H):
        for i in range(W):
            ya, yb = y0 + (j + .25) * (y1 - y0) / H, y0 + (j + .75) * (y1 - y0) / H; xa, xb = x0 + (i + .25) * (x1 - x0) / W, x0 + (i + .75) * (x1 - x0) / W
            ys, xs = slice(int(ya), max(int(ya) + 1, int(yb))), slice(int(xa), max(int(xa) + 1, int(xb)))
            m = ~bg[ys, xs]
            if m.mean() < .5: continue
            c = np.median(im[ys, xs][m], axis=0)
            if c[0] > 150 and c[2] > 150 and c[1] < c[0] - 40: continue   # 자홍 배경이 번진 가장자리
            if c[1] < 15 and c[0] > 20: c = (40, 24, 16)   # 외곽선이 자홍으로 물든 것 → 짙은 밤색
            out[j, i, :3] = c; out[j, i, 3] = 255
    return Image.fromarray(out)
def boxes(bg, minarea=400):
    lab, _ = ndimage.label(~bg); res = []
    for sl in ndimage.find_objects(lab):
        if (sl[0].stop - sl[0].start) * (sl[1].stop - sl[1].start) >= minarea: res.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
    return res
def find(bs, x, y):   # (x, y)를 품은 상자
    return next(b for b in bs if b[0] <= x < b[2] and b[1] <= y < b[3])
def cell(bg, x0, y0, x1, y1):   # 칸 안 모든 조각을 한데 묶은 상자 (달+별처럼 떨어진 조각)
    ys, xs = np.where(~bg[y0:y1, x0:x1]); return (x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1)
im, bg = load("art/ui_src/kit.png"); bs = boxes(bg)
KIT = {"panel_a": (200, 200), "plaque": (300, 470), "slot": (140, 680), "slot_sel": (400, 680), "book": (880, 770), "track": (600, 935)}
for name, (x, y) in KIT.items(): pixelize(im, bg, *find(bs, x, y)).save(f"game/ui/{name}.png")
im, bg = load("art/ui_src/icons.png")
ICONS = ["hp", "en", "fd", "coin", "sun", "suncloud", "rain", "moon", "snow", "arrow", "letter", "scroll"]
for k, name in enumerate(ICONS):
    cx, cy = k % 4, k // 4; pixelize(im, bg, *cell(bg, cx * 256, [20, 270, 520][cy], cx * 256 + 256, [250, 500, 760][cy])).save(f"game/ui/ic_{name}.png")
# 위 오른쪽 달력(시계 + 날짜 + 날씨 + 돈)과 위 왼쪽 상태판(얼굴 창 + 막대 셋)은 한 덩어리 그림 (시안처럼 판끼리 엮인 구성)
for name, dot in (("almanac", 8.5), ("status", 10)):
    im, bg = load(f"art/ui_src/{name}.png"); ys, xs = np.where(~bg)
    pixelize(im, bg, xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, dot).save(f"game/ui/{name}.png")
# 수첩(U3): 창 하나의 가죽 표지 + 종이 + 왼쪽 고리, 책갈피 리본 여섯(위에서부터 나·가방·소식·세계·지도·도감)
im, bg = load("art/ui_src/notebook.png"); ys, xs = np.where(~bg)
pixelize(im, bg, xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, 6).save("game/ui/notebook.png")
im, bg = load("art/ui_src/ribbons.png")
for k, b in enumerate(sorted(boxes(bg), key=lambda b: b[1])[:6]): pixelize(im, bg, *b, dot=6).save(f"game/ui/ribbon{k}.png")
print("ok")
