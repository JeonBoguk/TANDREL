"""마계 그림 (docs/FIGHT_LAYOUT.md 4-2): 관문 · 요새 · 마왕성 · 깃발 둘 · 말뚝 둘 · 뼈 무더기를 Gemini로 한 장(4×2)에.
dev_gen.py와 같은 길 (기준 그림 B_scene + 정면 시점 기준 + 격자 다듬기):
  ART_WORK=<작업 폴더> python realm_gen.py gen | cut | final
  WHAT="dark fortress pieces" python refine.py <작업 폴더>/snap <작업 폴더>/refined realm
결과: game/tex/realm/{이름}.png + realm.json
"""
import json
import os
import sys
import time

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bld_cut import snap, is_bg  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_realm"))
OUT = os.path.join(ROOT, "game", "tex", "realm")
# 칸 순서(왼쪽 위부터 4×2)와 목표 높이(그림 픽셀, RES 2: 그림 2픽셀 = 세계 1픽셀)
ITEMS = [("gate", "a dark grey stone fortress gatehouse: a wide stone wall with crenellations, a tall arched doorway closed by a heavy iron-banded dark wooden gate, a short square tower on each side", 84),
         ("fort", "a squat dark reddish-brown stone fortress keep with crenellations, a narrow dark doorway, small slit windows, two ragged purple banners hanging on the front wall", 80),
         ("castle", "a large ominous castle of dark purple-grey stone: a wide front wall with a big dark gate, three tall towers with pointed dark slate roofs, a few small glowing amber windows", 130),
         ("banner_foe", "a tall wooden pole with a ragged dark purple war banner with a pale horned skull emblem", 72),
         ("banner_ours", "a tall wooden pole with a clean blue war banner with a white sun emblem", 72),
         ("stake", "a single tall wooden palisade log, sharpened to a point at the top, standing upright", 30),
         ("stake_broken", "a single broken palisade log stump, splintered at the top, short", 14),
         ("bones", "a small pile of old bones with one horned skull, lying on the ground", 16)]
NAME = "realm"


def gen():
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    view = open(os.path.join(HERE, "view_ref.png"), "rb").read()   # 게임에 이미 있는 장식 그림: 시점 기준 (정면, 조금 위에서)
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", f"{NAME}.png")
    if os.path.exists(path):
        print("skip"); return
    lst = "; ".join(f"{k + 1}) {d}" for k, (_, d, _) in enumerate(ITEMS))
    prompt = ("The first image is a style reference only (colors and pixel handling). The second image shows props that are already in the game: copy their CAMERA ANGLE exactly. "
              f"Draw eight objects in a 4x2 grid (four per row, two rows), each centered in its own cell with empty space around it, in this order (left to right, top row first): {lst}. "
              "CAMERA: a flat straight-on front elevation seen only slightly from above, exactly like the second image: the front face looks straight at the viewer, NO side faces visible, "
              "NO isometric, NO three-quarter or diagonal view, no vanishing perspective. Symmetric objects are drawn left-right symmetric. Buildings show only their front wall and roofs, like a building in the second image. "
              "Pixel art in the style of the first image: warm slightly muted palette, soft dark brown outline, light from the upper left, crisp square pixels, shading in a few flat tone steps "
              "with solid clusters (no speckled noise texture). Pure flat magenta #FF00FF background everywhere, no ground, no grass, no shadow, no grid lines, no text. Output only the image.")
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=view, mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


NATIVE = int(os.environ.get("NATIVE", "0"))   # Gemini 그림의 도트 한 칸 크기(원본 픽셀). 0이면 목표 높이로 줄인다


def native(crop, k):
    """원본의 도트 칸(k×k)을 맞춰 칸마다 가장 많은 색 하나로: 칸 경계가 어긋나지 않게 0..k-1 어긋남 가운데 칸 안 색 차이가 가장 작은 것을 고른다"""
    H, W = crop.shape[:2]
    bg = is_bg(crop)
    best = None
    for oy in range(k):
        for ox in range(k):
            c = crop[oy:oy + (H - oy) // k * k, ox:ox + (W - ox) // k * k].astype(int)
            h, w = c.shape[0] // k, c.shape[1] // k
            blk = c.reshape(h, k, w, k, 3)
            var = blk.std(axis=(1, 3)).sum()
            if best is None or var < best[0]: best = (var, oy, ox)
    _, oy, ox = best
    c = crop[oy:oy + (H - oy) // k * k, ox:ox + (W - ox) // k * k]; m = bg[oy:oy + (H - oy) // k * k, ox:ox + (W - ox) // k * k]
    h, w = c.shape[0] // k, c.shape[1] // k
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        for x in range(w):
            cell = c[y * k:(y + 1) * k, x * k:(x + 1) * k].reshape(-1, 3); mb = m[y * k:(y + 1) * k, x * k:(x + 1) * k].reshape(-1)
            if mb.sum() * 2 > len(mb): continue   # 칸의 반 넘게 바탕이면 빈칸
            px = cell[~mb]; q = (px // 8).astype(int); key = q[:, 0] * 1024 + q[:, 1] * 32 + q[:, 2]
            vals, cnt = np.unique(key, return_counts=True); sel = px[key == vals[cnt.argmax()]]
            out[y, x, :3] = sel.mean(axis=0); out[y, x, 3] = 255
    return out


def cut():
    """칸이 아니라 덩어리로 뗀다(Gemini가 4×3을 늘 지키지는 않는다): 큰 덩어리를 줄 → 왼쪽부터 읽는 순서로 놓고 ORDER 이름을 붙인다. 'skip'은 버린다"""
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{NAME}.png")).convert("RGB"))
    fg = ndimage.binary_opening(~is_bg(im), iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    boxes = []
    for q in range(1, n + 1):
        ys, xs = np.nonzero((lab == q) & fg)
        if len(ys) < 1500: continue
        boxes.append((ys.min(), ys.max(), xs.min(), xs.max(), q))
    boxes.sort(key=lambda b: (b[0] + b[1]) / 2)
    rows = []
    for bx in boxes:
        cy = (bx[0] + bx[1]) / 2
        if rows and abs(cy - rows[-1][0]) < 90: rows[-1][1].append(bx)
        else: rows.append([cy, [bx]])
    ordered = [bx for _, r in rows for bx in sorted(r, key=lambda b: b[2])]
    order = os.environ.get("ORDER", ",".join(k for k, _, _ in ITEMS)).split(",")
    print("덩어리", len(ordered), "이름", len(order))
    th = {k: h for k, _, h in ITEMS}
    pieces = []
    for (y0, y1, x0, x1, q), name in zip(ordered, order):
        if name == "skip": continue
        crop = im[y0:y1 + 1, x0:x1 + 1].copy(); crop[~((lab[y0:y1 + 1, x0:x1 + 1] == q) & fg[y0:y1 + 1, x0:x1 + 1])] = [255, 0, 255]
        if NATIVE: pieces.append((name, native(crop, NATIVE)))   # 그림 자신의 도트 칸 그대로 (줄이지 않는다)
        else:
            gh = th[name]; gw = max(4, int(round(crop.shape[1] * gh / crop.shape[0])))
            pieces.append((name, snap(crop, gw, gh)))
    CW = max(p.shape[1] for _, p in pieces) + 8; CH = max(p.shape[0] for _, p in pieces) + 8
    sheet = np.zeros((CH * 2, CW * 4, 4), np.uint8); pos = {}
    for k, (name, p) in enumerate(pieces):
        r, c = divmod(k, 4); x = c * CW + (CW - p.shape[1]) // 2; y = r * CH + CH - 4 - p.shape[0]
        sheet[y:y + p.shape[0], x:x + p.shape[1]] = p; pos[name] = [x, y, p.shape[1], p.shape[0]]
    os.makedirs(os.path.join(WORK, "snap"), exist_ok=True)
    Image.fromarray(sheet, "RGBA").save(os.path.join(WORK, "snap", f"{NAME}.png"))
    json.dump(pos, open(os.path.join(WORK, "snap", "pos.json"), "w"))
    print("시트", sheet.shape[1], "×", sheet.shape[0])


def tidy(a, k=24):
    """정리: 색을 k개로 줄이고(디더 없이) 혼자 튀는 점을 둘레 색으로 메운다. 줄이며 남은 얼룩을 덩어리로 (pixelcore: clusters, not speckle)"""
    al = a[..., 3] > 0
    src = a[..., :3].copy(); src[~al] = np.median(src[al], axis=0).astype(np.uint8)   # 빈 칸을 검정으로 세면 색이 어두워진다: 그림 자신의 가운데 색으로 채운다
    b = np.array(Image.fromarray(src).quantize(colors=k, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB"))
    H, W = al.shape
    for _ in range(1):
        nb = b.copy()
        for y in range(H):
            for x in range(W):
                if not al[y, x]: continue
                cols = [tuple(b[y + dy, x + dx]) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and 0 <= y + dy < H and 0 <= x + dx < W and al[y + dy, x + dx]]
                me = tuple(b[y, x])
                top = max(set(cols), key=cols.count) if cols else me
                if cols and sum(c == me for c in cols) == 0 and cols.count(top) >= 5: nb[y, x] = top   # 둘레가 거의 한 색인데 혼자 다른 점만 (작은 무늬 · 과일 같은 덩어리는 남긴다)
        b = nb
    return np.dstack([b, a[..., 3]]).astype(np.uint8)


def final():
    pos = json.load(open(os.path.join(WORK, "snap", "pos.json")))
    src = os.path.join(WORK, "refined", f"{NAME}.png")
    refined = np.array(Image.open(src if os.path.exists(src) else os.path.join(WORK, "snap", f"{NAME}.png")).convert("RGBA"))
    snapped = np.array(Image.open(os.path.join(WORK, "snap", f"{NAME}.png")).convert("RGBA"))
    KEEP_SNAP = set(os.environ.get("KEEP_SNAP", "").split(",")) - {""}   # 격자 다듬기가 모양을 바꾼 칸은 다듬기 전 그림으로 (예: KEEP_SNAP=site,creek)
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, (x, y, w, h) in pos.items():
        a = (snapped if name in KEEP_SNAP else refined)[y:y + h, x:x + w].copy()
        c = a[..., :3].astype(int); a[(c[..., 0] > 190) & (c[..., 2] > 190) & (c[..., 1] < 90)] = 0   # 마젠타 바탕만 (보랏빛 깃발 · 돌은 남긴다)
        ys, xs = np.nonzero(a[..., 3]);
        if not len(ys):
            continue
        a = tidy(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
        Image.fromarray(a, "RGBA").save(os.path.join(OUT, f"{name}.png"))
        meta[name] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
    old = json.load(open(os.path.join(OUT, f"{NAME}.json"))) if os.path.exists(os.path.join(OUT, f"{NAME}.json")) else {}
    json.dump({**old, **meta}, open(os.path.join(OUT, f"{NAME}.json"), "w"))   # 따로 둔 칸 그림(빈 광장 · 울타리)은 남긴다
    print(meta)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "final": final}[sys.argv[1]]()
