"""생성 재질(tex_*.png)을 참고 그림(B 시안) 색으로 차분하게: 재질마다 네 색(아주 어두움·그늘·바탕·밝음)만.
원본 색을 몇 무리로 묶고, 가장 많은 무리를 바탕으로 삼는다. 바탕보다 밝기가 크게 다를 때만 그늘·밝음으로(작은 차이는 바탕에 녹인다).
참고 그림은 풀이 거의 한 색(올리브 #9b9540, 약 90%)에 어두운 풀잎만 드문드문, 돌길은 가까운 베이지 다섯 단계에 틈도 많이 어둡지 않다.
풀은 계절마다 다른 네 색이라 단계 번호(R = 0~3)로 저장한다. 풀이 아닌 칸(조약돌 등)도 풀 단계로 녹인다.
  python recolor.py  ->  ../../tandrel/game/tex/*.png, recolor_preview.png
"""
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex")
H = lambda s: [int(s[i:i + 2], 16) for i in (1, 3, 5)]

# [아주 어두움, 그늘, 바탕, 밝음] — 참고 그림에서 잰 색 기준
PAL = {
    "grass": ["#5a6630", "#7a7e38", "#9b9540", "#aea654"],          # 봄 (미리보기용, 게임은 render.js GRASS32)
    "pave": ["#806a58", "#9a8572", "#b39a80", "#c8ab8b"],
    "dirt": ["#6e4e38", "#856044", "#98704e", "#a8805c"],
    "field": ["#5a3a2e", "#6e4836", "#80573e", "#8e6648"],
    "sand": ["#b09a76", "#c4ae88", "#d2bc96", "#dccaa6"],
    "water": ["#2e4a58", "#3c5c6a", "#4a6c78", "#86a4a6"],
    "waste": ["#6a524a", "#7e6456", "#907262", "#a08272"],
}
# 바탕과 밝기 차가 이보다 커야 그늘/밝음, 두 배보다 크면 아주 어두움 (재질마다)
GAP = {"grass": 16, "pave": 14, "dirt": 9, "field": 12, "sand": 14, "water": 20, "waste": 14}


def levels(a, gap, k=6):
    flat = a.reshape(-1, 3)
    q = Image.fromarray(flat.reshape(-1, 1, 3).astype(np.uint8)).quantize(k, method=Image.Quantize.MEDIANCUT)
    idx = np.array(q).ravel()
    pal = np.array(q.getpalette()[: 3 * k]).reshape(k, 3)
    L = pal @ np.array([0.3, 0.59, 0.11])
    base = np.median(L[idx])                         # 가운데 밝기를 바탕으로 (가장 많은 무리로 잡으면 돌길은 틈이 바탕이 된다)
    lv = np.where(L < base - 2 * gap, 0, np.where(L < base - gap, 1, np.where(L > base + gap, 3, 2)))
    return lv[idx].reshape(a.shape[:2])


def ranked(a, steps):
    """돌길: 색 무리를 밝기 순서대로 틈·돌 그늘·바탕·바탕·밝은 면에 (틈과 그늘이 한 색으로 뭉치면 돌이 납작해 보인다)"""
    k = len(steps)
    q = Image.fromarray(a.reshape(-1, 1, 3).astype(np.uint8)).quantize(k, method=Image.Quantize.MEDIANCUT)
    idx = np.array(q).ravel()
    L = np.array(q.getpalette()[: 3 * k]).reshape(k, 3) @ np.array([0.3, 0.59, 0.11])
    lv = np.zeros(k, int); lv[np.argsort(L)] = steps
    return lv[idx].reshape(a.shape[:2])


def main():
    os.makedirs(OUT, exist_ok=True)
    prev = []
    for name in PAL:
        a = np.array(Image.open(os.path.join(HERE, f"tex_{name}.png")).convert("RGB"))
        lv = levels(a, GAP[name]) if name != "pave" else ranked(a, [0, 1, 2, 2, 3])
        R = np.array([H(c) for c in PAL[name]])
        vis = R[lv].astype(np.uint8)
        if name == "grass":
            out = np.zeros(a.shape[:2] + (4,), np.uint8); out[..., 0] = lv; out[..., 3] = 255
            Image.fromarray(out, "RGBA").save(os.path.join(OUT, "grass.png"))
        else:
            Image.fromarray(vis, "RGB").save(os.path.join(OUT, f"{name}.png"))
        share = np.bincount(lv.ravel(), minlength=4) / lv.size
        print(name, "단계 비율", np.round(share, 2))
        prev.append(np.tile(vis, (2, 2, 1))[:256, :256])
    K = 2
    img = Image.new("RGB", (len(prev) * (256 * K + 6), 256 * K), (30, 30, 30))
    for i, v in enumerate(prev):
        img.paste(Image.fromarray(v).resize((256 * K, 256 * K), Image.NEAREST), (i * (256 * K + 6), 0))
    img.save(os.path.join(HERE, "recolor_preview.png"))


if __name__ == "__main__":
    main()


# ---------------------------------------------------------------- 건물 벽·지붕: 명암 번호(R = 0~3)만 저장. 색은 게임이 목수 공사로 고른 재질 색(MAT)으로
BLD = {"w_plank": ("gap", 12), "w_plaster": ("gap", 10), "w_stone": ("rank", None), "w_log": ("rank", None), "w_brick": ("rank", None),
       "r_tile": ("rank", None), "r_slate": ("rank", None), "r_thatch": ("gap", 14)}


def buildings():
    out_dir = os.path.join(OUT, "bld")
    os.makedirs(out_dir, exist_ok=True)
    for name, (how, g) in BLD.items():
        a = np.array(Image.open(os.path.join(HERE, f"tex_{name}.png")).convert("RGB"))
        lv = levels(a, g) if how == "gap" else ranked(a, [0, 1, 2, 2, 3])
        o = np.zeros(a.shape[:2] + (4,), np.uint8); o[..., 0] = lv; o[..., 3] = 255
        Image.fromarray(o, "RGBA").save(os.path.join(out_dir, f"{name}.png"))
        print(name, np.round(np.bincount(lv.ravel(), minlength=4) / lv.size, 2))


if __name__ == "__main__" and os.environ.get("BLD"):
    buildings()
