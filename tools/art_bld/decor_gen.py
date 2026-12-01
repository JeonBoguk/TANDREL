"""건물 둘레 장식: 통·상자·화분·화단·벤치·장작·자루·덤불… 열둘을 Gemini로 한 장(4×3)에, 떼어 목표 크기로 줄이고 한 장에 모아 격자 다듬기.
  python decor_gen.py gen | cut | refine | final
결과: ../../tandrel/game/tex/decor/{이름}.png + decor.json
"""
import json
import os
import sys
import time

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "bld"))
from bld_cut import snap, is_bg  # noqa: E402

OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex", "decor")
# 칸 순서(왼쪽 위부터 4×3)와 목표 높이(실제 픽셀)
ITEMS = [("barrel", "a wooden barrel with iron hoops", 22), ("barrels", "two wooden barrels side by side", 22), ("crate", "a wooden crate", 18), ("crates", "a stack of three wooden crates", 30),
         ("planter", "a long low wooden planter box full of colorful flowers", 16), ("pot", "a round clay flower pot with flowers", 16), ("bench", "a simple wooden bench", 18), ("woodpile", "a neat pile of split firewood logs", 20),
         ("sacks", "two tied burlap grain sacks", 18), ("shrub", "a small round green shrub", 20), ("basket", "a woven basket of red apples", 14), ("bucket", "a wooden water bucket", 14)]


def gen():
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(HERE, "..", "B_scene.png"), "rb").read()
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    path = os.path.join(HERE, "raw", "decor.png")
    if os.path.exists(path):
        print("skip"); return
    lst = "; ".join(f"{k + 1}) {d}" for k, (_, d, _) in enumerate(ITEMS))
    prompt = ("The image above is a style reference only. Draw twelve small village props in a 4x3 grid (four per row, three rows), each centered in its own cell with empty space around it, "
              f"in this order (left to right, top row first): {lst}. Straight-on front view seen slightly from above, like props standing against a house wall in a top-down life-sim game. "
              "Pixel art in the style of the reference (warm slightly muted palette, soft dark brown outline, light from the upper left, crisp square pixels). "
              "Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no grid lines, no text. Output only the image.")
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def cut():
    """칸마다 가장 큰 덩어리 → 목표 높이로 줄여 한 장(시트)에 모은다 (격자 다듬기 바탕)"""
    im = np.array(Image.open(os.path.join(HERE, "raw", "decor.png")).convert("RGB"))
    H, W = im.shape[:2]
    pieces = []
    for k, (name, _, th) in enumerate(ITEMS):
        r, c = divmod(k, 4)
        cell = im[int(r * H / 3):int((r + 1) * H / 3), int(c * W / 4):int((c + 1) * W / 4)]
        fg = ndimage.binary_opening(~is_bg(cell), iterations=2)
        lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=5))
        big = max(range(1, n + 1), key=lambda q: (lab == q).sum())
        ys, xs = np.nonzero((lab == big) & fg)
        crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        gh = th; gw = max(4, int(round(crop.shape[1] * th / crop.shape[0])))
        pieces.append((name, snap(crop, gw, gh)))
    # 한 장에 4×3 칸으로 (가로 한 줄로 늘어놓으면 화면비를 맞추느라 빈칸이 커져 Gemini가 멋대로 다시 배치했다)
    CW = max(p.shape[1] for _, p in pieces) + 8; CH = max(p.shape[0] for _, p in pieces) + 8
    sheet = np.zeros((CH * 3, CW * 4, 4), np.uint8); pos = {}
    for k, (name, p) in enumerate(pieces):
        r, c = divmod(k, 4); x = c * CW + (CW - p.shape[1]) // 2; y = r * CH + CH - 4 - p.shape[0]
        sheet[y:y + p.shape[0], x:x + p.shape[1]] = p; pos[name] = [x, y, p.shape[1], p.shape[0]]
    os.makedirs(os.path.join(HERE, "snap"), exist_ok=True)
    Image.fromarray(sheet, "RGBA").save(os.path.join(HERE, "snap", "decor.png"))
    json.dump(pos, open(os.path.join(HERE, "snap", "pos.json"), "w"))
    print("시트", sheet.shape[1], "×", sheet.shape[0])


def final():
    pos = json.load(open(os.path.join(HERE, "snap", "pos.json")))
    src = os.path.join(HERE, "refined", "decor.png")
    sheet = np.array(Image.open(src if os.path.exists(src) else os.path.join(HERE, "snap", "decor.png")).convert("RGBA"))
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, (x, y, w, h) in pos.items():
        a = sheet[y:y + h, x:x + w].copy()
        c = a[..., :3].astype(int); a[(c[..., 0] - c[..., 1] > 30) & (c[..., 2] - c[..., 1] > 30)] = 0   # 마젠타 섞인 칸
        ys, xs = np.nonzero(a[..., 3]);
        if not len(ys):
            continue
        a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(a, "RGBA").save(os.path.join(OUT, f"{name}.png"))
        meta[name] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
    json.dump(meta, open(os.path.join(OUT, "decor.json"), "w"))
    print(meta)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "final": final}[sys.argv[1]]()
