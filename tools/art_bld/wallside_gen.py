"""세로로 이어지는 방벽 그림 (docs/TOWN_GROWTH.md): 나무 방벽 · 돌 성벽이 위아래(남북)로 이어질 때의 모습. 정면 그림(game/tex/dev/pali · stonew)을 색 · 재질 기준으로 준다.
  ART_WORK=<작업 폴더> python wallside_gen.py gen | cut
결과: game/tex/dev/paliv.png · stonewv.png (위아래로 이어 붙는 줄, 한 칸 = 그림 32픽셀)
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
from dev_gen import native  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_wall"))
OUT = os.path.join(ROOT, "game", "tex", "dev")


def gen():
    from google import genai
    from google.genai import types
    client = genai.Client()
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", "side.png")
    if os.path.exists(path):
        print("skip"); return
    ref = Image.new("RGB", (720, 360), (255, 0, 255))   # 기준: 지금 게임의 정면 방벽 · 성벽 (6배)
    x = 30
    for k in ("pali", "stonew"):
        im = Image.open(os.path.join(OUT, k + ".png")).convert("RGBA"); im = im.resize((im.width * 3, im.height * 3), Image.NEAREST)
        ref.paste(im, (x, 330 - im.height), im); x += im.width + 30
    ref.save(os.path.join(WORK, "raw", "ref.png"))
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    prompt = ("The first image is a style reference. The second image shows two wall pieces already in our top-down life-sim game, drawn in a straight-on front view: "
              "a wooden palisade of sharpened upright logs, and a grey stone town wall with square crenellations. "
              "Draw the SAME two walls, with exactly the same colors, materials, outline and pixel size, but now running straight UP and DOWN the screen (north to south), "
              "as they would look on the left or right edge of a town in this same top-down camera (seen from the front and slightly above): "
              "a tall narrow vertical strip about as wide as one log or one stone block, showing the walls' tops in a vertical column (the sharpened log tips one behind another, "
              "the stone walkway with crenellations along one edge) and a little of one side face. Make each strip long, straight and evenly repeating so it can be tiled vertically. "
              "Put the palisade strip on the left half and the stone wall strip on the right half, each centered, with empty space around. "
              "Pure flat magenta #FF00FF background, no ground, no shadow, no text. Output only the image.")
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"),
                                               types.Part.from_bytes(data=open(os.path.join(WORK, "raw", "ref.png"), "rb").read(), mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="3:4")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def seamless(a, tile=32):
    """위아래로 이어 붙을 한 토막: 줄 차이가 가장 작은 두 줄 사이(칸 높이의 배수)를 고른다"""
    h = a.shape[0]; best = None
    for n in (3, 2, 1, 4):
        p = n * tile
        if p >= h: continue
        for y0 in range(0, h - p):
            d = np.abs(a[y0, :, :3].astype(int) - a[y0 + p, :, :3].astype(int)).sum() + np.abs(a[y0, :, 3].astype(int) - a[y0 + p, :, 3].astype(int)).sum()
            if best is None or d < best[0]: best = (d, y0, p)
        if best: break
    _, y0, p = best
    return a[y0:y0 + p]


def cut():
    im = np.array(Image.open(os.path.join(WORK, "raw", "side.png")).convert("RGB"))
    fg = ndimage.binary_opening(~is_bg(im), iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    blobs = sorted([q for q in range(1, n + 1) if ((lab == q) & fg).sum() > 3000], key=lambda q: np.nonzero(lab == q)[1].mean())
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    for name, q in zip(("paliv", "stonewv"), blobs):
        if name == "paliv": continue   # 나무 방벽 세로는 pali_side()가 정면 그림으로 만든다 (Gemini는 정면을 쌓은 모양만 그렸다)
        ys, xs = np.nonzero((lab == q) & fg); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        crop = im[y0:y1 + 1, x0:x1 + 1].copy(); crop[~((lab[y0:y1 + 1, x0:x1 + 1] == q) & fg[y0:y1 + 1, x0:x1 + 1])] = [255, 0, 255]
        a = native(crop, int(os.environ.get("NATIVE", "3")))
        while a.shape[1] > 40: a = native(np.where(a[..., 3:4] > 0, a[..., :3], [255, 0, 255]).astype(np.uint8), 2)   # 한 칸 폭(그림 32픽셀) 안팎으로: 칸대로 반씩
        m = a.shape[0] // 8; a = a[m:a.shape[0] - m]   # 끝 마무리(위 · 아래 끝)는 빼고 가운데로 이어 붙인다
        a = seamless(a)
        Image.fromarray(a, "RGBA").save(os.path.join(OUT, name + ".png")); meta[name] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
        print(name, a.shape)
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w"))


def gen_pali():
    """나무 방벽만 다시: 한 줄(통나무 하나 두께)로 남북으로 이어진 모습"""
    from google import genai
    from google.genai import types
    client = genai.Client()
    path = os.path.join(WORK, "raw", "side_pali.png")
    if os.path.exists(path):
        print("skip"); return
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    prompt = ("The first image is a style reference. The second image shows our wooden palisade (sharpened upright logs tied with rope) in a straight-on front view. "
              "Draw the SAME palisade (same colors, outline and pixel size) running straight north to south along the left edge of a town, in the same top-down camera seen from the front and slightly above. "
              "It is ONE log thick: a single vertical column of upright sharpened logs, each log mostly hidden behind the log in front of it (below it on screen), so the strip shows a column of pointed log tops "
              "stepping down the screen, with the dark rope binding running down one side. The strip is only about one log wide. Long, straight and evenly repeating so it tiles vertically. "
              "One strip only, centered. Pure flat magenta #FF00FF background, no ground, no shadow, no text. Output only the image.")
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"),
                                               types.Part.from_bytes(data=open(os.path.join(WORK, "raw", "ref.png"), "rb").read(), mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="9:16")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def pali_side(x0=37, x1=46, step=16):
    """나무 방벽이 남북으로 이어질 때 (레퍼런스: 탑다운 울타리 세트의 세로 조각 · 실내 옆벽은 얇은 띠).
    정면 방벽에서 통나무 하나(양옆 이음매 포함)를 떼어 step픽셀마다 겹쳐 쌓는다: 앞(아래) 통나무가 뒤 통나무를 거의 가린다.
    결과는 위아래로 이어 붙는 64픽셀(두 칸) 토막. 새 그림 없음 (색 · 픽셀이 정면 방벽 그대로)"""
    a = np.array(Image.open(os.path.join(OUT, "pali.png")).convert("RGBA"))
    log = a[:, x0:x1 + 1]
    H = log.shape[0]; n = (64 + H) // step + 2
    can = np.zeros((n * step + H, log.shape[1], 4), np.uint8)
    for k in range(n):   # 위(먼 것)부터 그려서 아래(가까운 것)가 덮는다
        y = k * step; m = log[..., 3] > 0
        can[y:y + H][m] = log[m]
    out = can[H:H + 64]
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    Image.fromarray(out, "RGBA").save(os.path.join(OUT, "paliv.png")); meta["paliv"] = {"w": int(out.shape[1]), "h": int(out.shape[0])}
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w")); print("paliv", out.shape)


if __name__ == "__main__":
    {"gen": gen, "gen_pali": gen_pali, "cut": cut, "pali_side": pali_side}[sys.argv[1]]()
