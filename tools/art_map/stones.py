"""돌길 무늬에서 돌 하나하나를 찾아, 칸마다 '내 돌의 중심까지 얼마나'를 적은 그림(pave_ctr.png)을 만든다.
R = dx + 128, G = dy + 128 (이 칸에서 돌 중심까지), B = 255 돌 / 0 틈. 무늬는 바둑판처럼 이어 붙으므로 가장자리를 넘는 돌도 하나로 센다.
게임은 돌 중심이 길 안에 있는 돌만 통째로 그린다 (잡음 경계로 오리면 가장자리 돌이 반쪽이 된다)."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "..", "..", "tandrel", "game", "tex")
a = np.array(Image.open(os.path.join(TEX, "pave.png")).convert("RGB")).astype(int)
h, w = a.shape[:2]
L = a @ np.array([0.3, 0.59, 0.11])
gap = L <= L.min() + 1                      # 틈 = 가장 어두운 색
big = np.tile(~gap, (3, 3))
lab, n = ndimage.label(big)
out = np.zeros((h, w, 3), np.uint8)
ys, xs = np.nonzero(np.ones_like(big))
cy = ndimage.mean(np.indices(big.shape)[0], lab, range(1, n + 1))
cx = ndimage.mean(np.indices(big.shape)[1], lab, range(1, n + 1))
sizes = ndimage.sum(np.ones_like(big), lab, range(1, n + 1))
for y in range(h):
    for x in range(w):
        Y, X = y + h, x + w
        k = lab[Y, X]
        if k == 0:
            continue
        dx, dy = cx[k - 1] - X, cy[k - 1] - Y
        if abs(dx) > 120 or abs(dy) > 120:
            continue
        out[y, x] = (int(round(dx)) + 128, int(round(dy)) + 128, 255)
Image.fromarray(out, "RGB").save(os.path.join(TEX, "pave_ctr.png"))
print("돌", len([s for s in sizes]) // 9, "개쯤, 돌 칸 비율", round((out[..., 2] > 0).mean(), 2), "가장 큰 돌", int(sizes.max()))
