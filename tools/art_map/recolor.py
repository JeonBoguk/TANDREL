"""생성 재질(tex_*.png)을 참고 그림(B 시안) 색으로: 밝기 순서만 남기고 재질별 차분한 색 단계로 다시 칠한다.
풀은 계절마다 다른 단계를 쓰므로 명암 번호로 저장한다(R = 번호, A = 255). 풀이 아닌 칸(조약돌 등)은 A = 254, 색 그대로(채도를 낮춰).
  python recolor.py  ->  ../../tandrel/game/tex/*.png, recolor_preview.png
"""
import colorsys
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex")
H = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]

# 참고 그림(B 시안)에서 뽑은 색을 바탕으로 정한 단계 (어두움 → 밝음)
RAMPS = {
    "dirt": ["#4a3428", "#5e4232", "#74533c", "#8a6646", "#9c7852", "#b08c64", "#c4a47c"],
    "pave": ["#4e4038", "#6e594e", "#8d7c67", "#a28e72", "#b29a77", "#c1a181", "#d0b494"],
    "field": ["#3a2420", "#4e3028", "#5e3c30", "#704a38", "#7e563e", "#8b6a4a", "#9c7e58"],
    "sand": ["#8a7a5e", "#a08c6a", "#b49e78", "#c4ae88", "#d0bc98", "#dccaa8", "#e8d8b8"],
    "water": ["#22343e", "#2a4250", "#33505e", "#3c5e6c", "#4a6e7a", "#66888e", "#9cb4b0"],
    "waste": ["#4a3a36", "#5e4a42", "#72584e", "#86685a", "#967664", "#a8887a", "#bca090"],
}
RANK = {"pave", "field", "sand", "waste"}
SPRING = ["#3e4a2c", "#56622f", "#6e7a38", "#848c40", "#949a46", "#a8a85a", "#bcb674"]   # 미리보기용 (게임은 render.js의 계절 단계)


def lum(a):
    return a[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])


def tones(a, n, mask=None, step=13, k=8, rank=False):
    """원본 색을 k개 무리로 묶고(무리마다 한 단계: 칸마다 매기면 돌의 면이 얼룩진다), 무리 밝기가 가운데 밝기에서 step만큼 멀어질 때마다 한 단계씩.
    가운데(중앙값)는 기본 단계 n//2 (순위로 나누면 거의 단색인 재질의 잡음이 커진다)"""
    flat = a.reshape(-1, 3)
    q = Image.fromarray(flat.reshape(-1, 1, 3).astype(np.uint8)).quantize(k, method=Image.Quantize.MEDIANCUT)
    idx = np.array(q).ravel()
    pal = np.array(q.getpalette()[: 3 * k]).reshape(k, 3)
    Lc = pal @ np.array([0.3, 0.59, 0.11])
    L = Lc[idx].reshape(a.shape[:2])
    if rank:   # 명암 차가 큰 재질: 무리를 밝기 순서대로 단계 하나씩 (어두운 틈과 돌 그늘이 한 색으로 뭉치지 않게)
        order = np.argsort(Lc)
        lv = np.zeros(k, int)
        lv[order] = np.round(np.linspace(0, n - 1, k)).astype(int)
        return lv[idx].reshape(a.shape[:2])
    sel = L[mask] if mask is not None else L.ravel()
    med = np.median(sel)
    return np.clip(np.round((L - med) / step) + n // 2, 0, n - 1).astype(int)


def main():
    os.makedirs(OUT, exist_ok=True)
    prev = []
    for name in ["grass", "dirt", "pave", "field", "sand", "water", "waste"]:
        a = np.array(Image.open(os.path.join(HERE, f"tex_{name}.png")).convert("RGB"))
        if name == "grass":
            hsv = np.array([colorsys.rgb_to_hsv(*(p / 255)) for p in a.reshape(-1, 3)]).reshape(a.shape)
            green = (hsv[..., 0] > 0.12) & (hsv[..., 0] < 0.45) & (hsv[..., 1] > 0.2)
            t = tones(a, 7, green)
            out = np.zeros(a.shape[:2] + (4,), np.uint8)
            out[..., 0] = t; out[..., 3] = 255
            other = ~green
            g = a[other].astype(float); m = g.mean(1, keepdims=True)
            out[other, :3] = np.clip(m + (g - m) * 0.5, 0, 255).astype(np.uint8); out[other, 3] = 254
            Image.fromarray(out, "RGBA").save(os.path.join(OUT, "grass.png"))
            vis = np.where(green[..., None], np.array([H(c) for c in SPRING])[t], out[..., :3]).astype(np.uint8)
        else:
            R = np.array([H(c) for c in RAMPS[name]])
            vis = R[tones(a, len(R), k=7 if name in RANK else 8, rank=name in RANK)].astype(np.uint8)
            Image.fromarray(vis, "RGB").save(os.path.join(OUT, f"{name}.png"))
        prev.append(np.tile(vis, (2, 2, 1))[:256, :256])
        print(name, a.shape[:2])
    K = 2
    img = Image.new("RGB", (len(prev) * (256 * K + 6), 256 * K), (30, 30, 30))
    for i, v in enumerate(prev):
        img.paste(Image.fromarray(v).resize((256 * K, 256 * K), Image.NEAREST), (i * (256 * K + 6), 0))
    img.save(os.path.join(HERE, "recolor_preview.png"))


if __name__ == "__main__":
    main()
