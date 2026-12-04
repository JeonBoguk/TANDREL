"""알림 봉투(U4) 도트: python tools/ui_env.py → game/ui/env_red|gold|blue|green.png (24×17)
종이 세 톤 + 굵은 외곽선, 빛은 왼쪽 위. 밀랍 색이 봉투의 종류다 (docs/UI_U4_NOTICE.md)"""
from PIL import Image
OL, P0, P1, P2 = (58, 36, 22), (250, 240, 214), (226, 206, 166), (178, 144, 100)
SEALS = {"red": ((120, 30, 26), (176, 52, 40), (226, 108, 84)), "gold": ((128, 88, 20), (196, 146, 42), (240, 204, 110)),
         "blue": ((34, 58, 98), (66, 106, 160), (128, 170, 214)), "green": ((44, 82, 36), (84, 134, 62), (146, 192, 108))}
W, H = 24, 17
for name, (s0, s1, s2) in SEALS.items():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); px = im.load()
    for y in range(H):
        for x in range(W):
            if x in (0, W - 1) or y in (0, H - 1): px[x, y] = OL; continue
            px[x, y] = P0 if (x < 3 or y < 3) else P1
            if y >= H - 3 or x >= W - 3: px[x, y] = P2 if (y == H - 2 or x == W - 2) else P1
    for x in range(1, W - 1):   # 덮개 V
        y = 1 + round(min(x - 1, W - 2 - x) * 0.62)
        if y < H - 1: px[x, y] = OL
        for yy in range(1, y): px[x, yy] = P1 if yy > 1 else P0
    cx, cy = W // 2, 10
    for y in range(cy - 3, cy + 4):
        for x in range(cx - 3, cx + 4):
            d = (x - cx) ** 2 + (y - cy) ** 2
            if d <= 12: px[x, y] = OL
            if d <= 6: px[x, y] = s1
    for x, y in ((cx - 1, cy - 1), (cx - 2, cy), (cx - 1, cy)): px[x, y] = s2
    for x, y in ((cx + 1, cy + 1), (cx, cy + 2), (cx + 2, cy)): px[x, y] = s0
    im.save(f"game/ui/env_{name}.png")
print("ok")
# 편지 종이 (9칸 자르기 8px): 굵은 외곽선 + 바랜 가장자리 + 종이 속. 모서리 한 칸은 깎는다
S = 24
im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); px = im.load()
for y in range(S):
    for x in range(S):
        e = min(x, y, S - 1 - x, S - 1 - y)
        corner = min(x, S - 1 - x) == 0 and min(y, S - 1 - y) == 0
        if corner: continue
        px[x, y] = OL if e == 0 else P2 if e == 1 else P1 if e in (2, 3) and (x + y) % 3 else P0 if e >= 3 else P1
        if e == 1 and (x < 2 or y < 2): px[x, y] = P1   # 빛은 왼쪽 위
im.save("game/ui/letter.png")
print("letter ok")
