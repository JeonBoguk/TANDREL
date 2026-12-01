"""건물 통 그림을 게임 크기로: 바닥 폭(타일 수)에 맞춰 칸을 나눠 떼어 내고, 지붕(종류별 지붕 색 계열)은 명암 번호로.
결과: ../../tandrel/game/tex/bld/kind/{이름}.png  (지붕: R = 단계 0~3, A = 255 / 그 밖: 원래 색, A = 254) + kinds.json
"""
import colorsys
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex", "bld", "kind")
# 이름: (바닥 폭 타일, 지붕 색상 범위(hue 0~1), 지붕 최소 채도)
KINDS = {
    "house_a": (4, [(0.97, 1.0), (0.0, 0.06)], 0.35), "house_b": (4, [(0.97, 1.0), (0.0, 0.06)], 0.35), "inn": (4, [(0.97, 1.0), (0.0, 0.06)], 0.35),
    "tavern": (7, [(0.42, 0.52)], 0.3), "forge": (5, [(0.52, 0.66)], 0.12), "temple": (6, [(0.55, 0.68)], 0.3),
    "guild": (6, [(0.25, 0.42)], 0.3), "market": (7, [(0.09, 0.19)], 0.3),
}


def is_bg(a):
    a = a.astype(int)
    return (a[..., 0] > 110) & (a[..., 2] > 110) & (a[..., 1] < 90) & (np.abs(a[..., 0] - a[..., 2]) < 70)


def snap(crop, gw, gh):
    H, W = crop.shape[:2]
    out = np.zeros((gh, gw, 4), np.uint8)
    for j in range(gh):
        for i in range(gw):
            y0, y1, x0, x1 = int(j * H / gh), int((j + 1) * H / gh), int(i * W / gw), int((i + 1) * W / gw)
            blk = crop[y0:y1, x0:x1].reshape(-1, 3)
            bg = is_bg(blk.reshape(-1, 1, 3)).ravel()
            if bg.mean() > 0.5:
                continue
            px = blk[~bg] // 8 * 8
            v, c = np.unique(px, axis=0, return_counts=True)
            out[j, i, :3] = v[c.argmax()] + 4; out[j, i, 3] = 255
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    meta, prev = {}, []
    for name, (tiles, hues, smin) in KINDS.items():
        im = np.array(Image.open(os.path.join(HERE, "raw", f"{name}.png")).convert("RGB"))
        fg = ndimage.binary_opening(~is_bg(im), iterations=2)
        lab, n = ndimage.label(fg)
        big = max(range(1, n + 1), key=lambda k: (lab == k).sum())
        ys, xs = np.nonzero(ndimage.binary_dilation(lab == big, iterations=4) & fg)
        crop = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        tw = (tiles * 16 + 8) * 2                           # 바닥 폭 + 양쪽 처마 (실제 픽셀)
        gw = tw; gh = int(round(crop.shape[0] * tw / crop.shape[1]))
        a = snap(crop, gw, gh)
        if os.environ.get("FROM_REFINE") and os.path.exists(os.path.join(HERE, "refined", f"{name}.png")):
            a = np.array(Image.open(os.path.join(HERE, "refined", f"{name}.png")).convert("RGBA")); gh, gw = a.shape[:2]   # 격자 다듬기를 마친 그림
        c = a[..., :3].astype(int); pink = (a[..., 3] > 0) & (c[..., 0] - c[..., 1] > 30) & (c[..., 2] - c[..., 1] > 30)
        a[pink] = 0                                       # 마젠타가 섞인 칸(연기 등)
        os.makedirs(os.path.join(HERE, "snap"), exist_ok=True)
        if not os.environ.get("FROM_REFINE"):
            Image.fromarray(a, "RGBA").save(os.path.join(HERE, "snap", f"{name}.png"))   # 다듬기(refine.py)의 바탕
        # 지붕: 그 종류 지붕 색 계열 + 위쪽 2/3 안
        m = a[..., 3] > 0
        hsv = np.zeros(a.shape[:2] + (3,))
        for y, x in zip(*np.nonzero(m)):
            hsv[y, x] = colorsys.rgb_to_hsv(*(a[y, x, :3] / 255))
        hm = np.zeros(m.shape, bool)
        for lo, hi in hues:
            hm |= (hsv[..., 0] >= lo) & (hsv[..., 0] <= hi)
        roof = m & hm & (hsv[..., 1] >= smin) & (hsv[..., 2] > 0.18)
        roof[int(a.shape[0] * (0.45 if name == "market" else 0.72)):] = False   # 시장은 아래 차양·나무벽이 지붕 색과 비슷하다
        out = a.copy(); out[..., 3] = np.where(m, 254, 0)
        if roof.any():
            L = a[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])
            med = np.median(L[roof]); g = 16
            lv = np.clip(np.round((L - med) / g) + 2, 0, 3).astype(int)
            out[roof, 0] = lv[roof]; out[roof, 1] = 0; out[roof, 2] = 0; out[roof, 3] = 255
        Image.fromarray(out, "RGBA").save(os.path.join(OUT, f"{name}.png"))
        meta[name] = {"w": gw, "h": gh, "tiles": tiles, "roof": float(roof.mean())}
        prev.append(a)
        print(name, f"{gw}×{gh}", "지붕 칸", round(float(roof.sum()) / max(1, m.sum()), 2))
    json.dump(meta, open(os.path.join(OUT, "kinds.json"), "w"), indent=0)
    K = 2
    Wt = sum(a.shape[1] * K + 10 for a in prev); Ht = max(a.shape[0] for a in prev) * K + 10
    img = Image.new("RGBA", (Wt, Ht), (226, 220, 204, 255)); x = 5
    for a in prev:
        img.alpha_composite(Image.fromarray(a, "RGBA").resize((a.shape[1] * K, a.shape[0] * K), Image.NEAREST), (x, Ht - 5 - a.shape[0] * K)); x += a.shape[1] * K + 10
    img.save(os.path.join(HERE, "kinds_preview.png"))


if __name__ == "__main__":
    main()
