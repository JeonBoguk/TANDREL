"""마을 곁 냇물을 건너는 자리 그림 (docs/TOWN_GROWTH.md 13 다리): 징검돌 · 나무다리 · 돌다리. 지도 냇물(물 칸) 위에 얹으므로 물 · 둑 · 풀 없이 건너는 것만.
dev_gen.py와 같은 길 (기준 그림 B_scene + 시점 view_ref + 그림 자신의 도트 칸 읽기 + 정리):
  ART_WORK=<작업 폴더> python crossing_gen.py gen | cut
결과: game/tex/dev/xstones.png · xbridge2.png · xbridge3.png (+ dev.json)
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bld_cut import is_bg  # noqa: E402
from dev_gen import native, tidy  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_cross"))
OUT = os.path.join(ROOT, "game", "tex", "dev")
NAMES = ["xstones", "xbridge2", "xbridge3"]


def gen():
    from google import genai
    from google.genai import types
    client = genai.Client()
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", "cross.png")
    if os.path.exists(path):
        print("skip"); return
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    view = open(os.path.join(HERE, "view_ref.png"), "rb").read()
    prompt = ("The first image is a style reference only (colors and pixel handling). The second image shows props already in the game: copy their CAMERA ANGLE exactly. "
              "Draw three ways to cross a small stream, side by side in one row, each with lots of empty space around it, left to right: "
              "1) four flat grey stepping stones in a straight horizontal row, evenly spaced, each a low rounded slab seen from the front and slightly above; "
              "2) a short wooden plank footbridge spanning left to right: a flat deck of planks with a low post at each corner, seen from the front and slightly above; "
              "3) a short arched grey stone bridge spanning left to right, its arched side facing the viewer, a flat walkway on top with low stone parapets. "
              "All three are the same width (about four times as wide as tall) so they can sit over the same stream. "
              "Draw ONLY the stones and the bridges: NO water, NO stream banks, NO grass, NO ground, NO shadow under them; the arch opening is empty background. "
              "CAMERA: flat straight-on front view seen only slightly from above, like the second image. NO isometric, NO diagonal view. "
              "Pixel art in the style of the first image: warm slightly muted palette, soft dark brown outline, light from the upper left, crisp square pixels, a few flat tone steps, "
              "solid clusters, no speckled noise. Pure flat magenta #FF00FF background everywhere, no text. Output only the image.")
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=view, mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="21:9")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def cut():
    """세 덩어리를 왼쪽부터 (징검돌은 돌 여럿이 한 덩어리가 되게 넓게 이어 붙여 센다)"""
    im = np.array(Image.open(os.path.join(WORK, "raw", "cross.png")).convert("RGB"))
    fg = ndimage.binary_opening(~is_bg(im), iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=int(os.environ.get("JOIN", "18"))))
    qs = sorted([q for q in range(1, n + 1) if ((lab == q) & fg).sum() > 1500], key=lambda q: np.nonzero(lab == q)[1].mean())
    print("덩어리", len(qs))
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    k = int(os.environ.get("NATIVE", "3"))
    for name, q in zip(NAMES, qs):
        ys, xs = np.nonzero((lab == q) & fg); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        crop = im[y0:y1 + 1, x0:x1 + 1].copy(); crop[~((lab[y0:y1 + 1, x0:x1 + 1] == q) & fg[y0:y1 + 1, x0:x1 + 1])] = [255, 0, 255]
        a = native(crop, k)
        c = a[..., :3].astype(int); a[(c[..., 0] - c[..., 1] > 30) & (c[..., 2] - c[..., 1] > 30)] = 0
        ys, xs = np.nonzero(a[..., 3]); a = tidy(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
        Image.fromarray(a, "RGBA").save(os.path.join(OUT, name + ".png")); meta[name] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
        print(name, a.shape)
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w"))


GEN2 = ("The first image is a style reference. The second image shows three stream crossings; the stone arch bridge on the right is correct: it spans LEFT TO RIGHT and we see its long side. "
        "Draw ONE new wooden plank footbridge in exactly that same orientation, size and camera as the stone arch bridge: it spans left to right, we look at its long side from the front and slightly above. "
        "Show: a flat wooden deck as a long horizontal band (the plank ends visible as a row of short vertical lines along its front edge, a thin strip of the deck top visible), "
        "a simple wooden railing along the front and a lower one behind, two pairs of thick wooden support posts going down from the deck, and short ramps at both ends. "
        "Same width and height as the stone arch bridge. Draw ONLY the bridge: NO water, NO banks, NO grass, NO shadow. Same pixel size and style as the second image. "
        "Pure flat magenta #FF00FF background, no text. Output only the image.")
GEN3 = ("The first image is a style reference. The second image shows three stream crossings in our game. Redraw ONLY the stone bridge on the right as a calm village footbridge, same width, "
        "same orientation (spans LEFT TO RIGHT, we see its long side from the front and slightly above), same pixel size, palette and outline: "
        "one wide low semicircular arch of fitted grey stones over the stream, a gently humped flat walkway on top, and a LOW SMOOTH SOLID parapet wall along the front edge topped with flat capstones "
        "(a thin strip of the walkway and the back parapet visible behind it). NO battlements, NO crenellations, NO merlons, NO towers: it must not look like a castle wall. "
        "Both ends finish in short sloping stone abutments that would rest on the stream banks. About three times as wide as tall. "
        "CAMERA: a perfectly flat side ELEVATION like an architect's drawing seen only slightly from above, exactly like the stone bridge in the second image: the bridge is LEFT-RIGHT SYMMETRIC, "
        "its ends are at the same height, the front parapet runs straight across the picture, NO diagonal, NO isometric, NO three-quarter view, nothing recedes into depth. "
        "Draw ONLY the bridge: NO water (the arch opening is empty background), NO banks, NO grass, NO shadow. Pure flat magenta #FF00FF background, no text. Output only the image.")


def gen2(name="cross2.png", prompt=GEN2):
    """나무다리만 다시: 첫 그림은 남북으로 놓인 다리(갑판이 멀어지는 모습)였다. 냇물을 왼쪽에서 오른쪽으로 건너는 옆모습으로"""
    from google import genai
    from google.genai import types
    client = genai.Client()
    path = os.path.join(WORK, "raw", name)
    if os.path.exists(path):
        print("skip"); return
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    ref = open(os.path.join(WORK, "raw", "cross.png"), "rb").read()
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=ref, mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="16:9")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def gen3():
    """돌다리 다시: 첫 그림은 성가퀴가 있어 성벽처럼 보였다 (검수 지적). 낮고 매끈한 난간의 마을 돌다리로"""
    gen2(os.environ.get("RAWOUT", "cross3.png"), GEN3)


def cut2():
    im = np.array(Image.open(os.path.join(WORK, "raw", os.environ.get("RAW", "cross2.png"))).convert("RGB"))
    fg = ndimage.binary_opening(~is_bg(im), iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=10))
    q = max(range(1, n + 1), key=lambda q: ((lab == q) & fg).sum())
    ys, xs = np.nonzero((lab == q) & fg); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    if os.environ.get("CROPX"): x0, x1 = map(int, os.environ["CROPX"].split(","))   # 양 끝 비스듬한 판(원근으로 그린 경사로)은 떼고 다리 몸만
    crop = im[y0:y1 + 1, x0:x1 + 1].copy(); crop[~((lab[y0:y1 + 1, x0:x1 + 1] == q) & fg[y0:y1 + 1, x0:x1 + 1])] = [255, 0, 255]
    a = native(crop, int(os.environ.get("NATIVE", "3")))
    c = a[..., :3].astype(int); a[(c[..., 0] - c[..., 1] > 30) & (c[..., 2] - c[..., 1] > 30)] = 0
    ys, xs = np.nonzero(a[..., 3]); a = tidy(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    nm = os.environ.get("NAME", "xbridge2")
    Image.fromarray(a, "RGBA").save(os.path.join(OUT, nm + ".png")); meta[nm] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w")); print(nm, a.shape)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "gen2": gen2, "cut2": cut2, "gen3": gen3}[sys.argv[1]]()
