"""UI 도트 테(9칸 조각) 두 벌을 그린다 → game/ui/frame_a.png, frame_b.png (16×16, 조각 5칸).
A '마을 수첩': 호두나무 테 + 종이 속. B '밤의 등불'(체력·기력·허기 판): 짙은 나무 + 놋쇠 모서리 + 등불빛 안쪽 줄.
CSS: border: 10px solid transparent; border-image: url(ui/frame_a.png) 5 fill / 10px round (휴대폰은 5px). 빛은 왼쪽 위.
  python tools/ui_frames.py"""
from PIL import Image
N, S = 16, 5
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
def draw(P, brass=False):
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0)); px = im.load()
    for y in range(N):
        for x in range(N):
            dx, dy = min(x, N - 1 - x), min(y, N - 1 - y); d = min(dx, dy)
            if dx == 0 and dy == 0: continue                         # 모서리 한 칸 둥글게
            lit = (y < N / 2 and dy <= dx) or (x < N / 2 and dx <= dy)  # 위·왼쪽 테가 밝다
            if d == 0: c = P["out"]
            elif d == 1: c = P["hi"] if lit else P["lo"]
            elif d in (2, 3):
                c = P["wood"]
                if (x * 7 + y * 3) % 11 == 0 or (x * 5 + y * 9) % 13 == 0: c = P["grain"]   # 나뭇결 점
            elif d == 4: c = P["inner"]
            else: c = P["fill"]
            if brass and dx <= 3 and dy <= 3 and d >= 1:              # 놋쇠 모서리 (4×4)
                c = P["brass_hi"] if (dx, dy) in ((1, 1), (2, 1), (1, 2)) else P["brass_lo"] if (dx == 3 or dy == 3) else P["brass"]
            px[x, y] = hexc(c)
    return im
A = dict(out="#2b1d12", hi="#9a6c40", lo="#4a2f1c", wood="#6b4528", grain="#583820", inner="#2b1d12", fill="#efe7d2")
B = dict(out="#0f0b08", hi="#4a3626", lo="#1c140d", wood="#33251a", grain="#2a1e14", inner="#e3a650", fill="#241a14",
         brass="#c99a3a", brass_hi="#f0c96a", brass_lo="#8a6420")
draw(A).save("game/ui/frame_a.png"); draw(B, brass=True).save("game/ui/frame_b.png")
big = Image.new("RGBA", (N * 2 * 8 + 8, N * 8), (90, 120, 70, 255))
big.paste(draw(A).resize((N * 8, N * 8), Image.NEAREST), (0, 0)); big.paste(draw(B, True).resize((N * 8, N * 8), Image.NEAREST), (N * 8 + 8, 0))
big.save("tools/_ui_frames_preview.png")
print("ok")
