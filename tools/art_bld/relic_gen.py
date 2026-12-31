"""옛 유적 터의 조각(docs/HANDS_ON.md 2-3)을 Gemini로 두 장에: a 작은 것 여덟(4×2), b 큰 것 둘(2×1. 문 아치 · 들보를 인 기둥 한 쌍).
realm_deco_gen.py의 떼기 · 다듬기를 그대로 쓴다. 바닥돌은 render.js가 block.png에서 돌 단위로 깐다.
  ART_WORK=<작업 폴더> python relic_gen.py gen a | cut a | final a    (b도 같다)
Gemini 그림의 도트 한 칸은 4.5픽셀이다: 두 배로 키워 아홉 칸씩 떼면 줄이지 않고 제 도트 그대로 나온다.
결과: game/tex/obj/{이름}.png + obj.json
"""
import io
import json
import os
import sys

import numpy as np
from PIL import Image

import realm_deco_gen as R

R.OUT = os.path.join(R.ROOT, "game", "tex", "obj")
R.NATIVE = 9
INK = [46, 36, 38, 255]
SHEETS = {
    "a": ("eight pieces of one ancient ruined stone temple in a 4x2 grid (four per row, two rows)",
          [("rl_tall", "a tall ancient fluted stone column, its top snapped off at an angle, standing on a square plinth, a little ivy and moss on it"),
           ("rl_half", "a fluted stone column broken at half height, jagged top, on a square plinth, some moss"),
           ("rl_stump", "a very short stump of a fluted stone column, broken near the base, on a square plinth"),
           ("rl_fallen", "a fallen fluted stone column lying on its side horizontally, cracked into three drums in a row, moss on top"),
           ("skip", "a ruined stone gateway: a round arch of big blocks between two thick block pillars, the wall on both sides broken away in steps, ivy hanging, one can see through the opening"),
           ("rl_wall", "a low broken wall of big weathered stone blocks, wide, the top crumbling down in uneven steps, moss"),
           ("rl_altar", "a wide low ancient stone altar block with a worn carved rune band across its front, one corner chipped off"),
           ("rl_statue", "a weathered ancient stone statue of a robed standing figure without a head, hands folded, on a square pedestal, moss")]),
    "b": ("two LARGE pieces of one ancient ruined stone temple side by side (left and right, each filling most of its half of the image height)",
          [("rl_arch", "a tall ruined stone gateway: a round arch of big blocks on two thick block pillars, the wall on both sides broken away in steps, hanging ivy, one can see through the wide opening"),
           ("rl_pair", "two tall fluted stone columns standing apart on square plinths, still carrying one heavy cracked stone lintel block across their tops, a corner of the lintel broken off, ivy hanging from it, one can see through between the columns")]),
}


def gen(sheet):
    from google import genai
    from google.genai import types
    path = os.path.join(R.WORK, "raw", f"{sheet}.png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path):
        print("skip"); return
    what, items = SHEETS[sheet]
    png = lambda p: open(p, "rb").read()
    if sheet == "a":   # 색 기준: 지금 게임의 유적 조각. b는 a의 결과를 기준으로 삼는다
        old = Image.open(os.path.join(R.OUT, "ruin.png")).convert("RGBA"); bg = Image.new("RGBA", old.size, (255, 0, 255, 255)); bg.alpha_composite(old)
        buf = io.BytesIO(); bg.resize((old.width * 10, old.height * 10), 0).save(buf, "PNG"); third, say = buf.getvalue(), "The third image is a small ruin already in the game: use the SAME weathered grey stone colors, the same green moss and the same dark outline. "
    else:
        third, say = png(os.path.join(R.WORK, "raw", "a.png")), "The third image shows the smaller pieces of the SAME temple: use exactly the same stone colors, moss, outline, block size and the same size of pixels. "
    lst = "; ".join(f"{k + 1}) {d}" for k, (_, d) in enumerate(items))
    prompt = ("The first image is a style reference only (colors and pixel handling). The second image shows props that are already in the game: copy their CAMERA ANGLE exactly. " + say
              + f"Draw {what}, with empty space around every piece, in this order (left to right, top row first): {lst}. "
              "All pieces belong together: same stone, same age, same size of blocks. "
              "CAMERA: a flat straight-on front elevation seen only slightly from above, exactly like the second image: the front face looks straight at the viewer, NO side faces visible, "
              "NO isometric, NO three-quarter or diagonal view, no vanishing perspective. "
              "Pixel art in the style of the first image: warm slightly muted palette, soft dark brown outline, light from the upper left, crisp square pixels, shading in a few flat tone steps "
              "with solid clusters (no speckled noise texture). Pure flat magenta #FF00FF background everywhere, also inside every opening, no ground, no grass, no shadow, no grid lines, no text. Output only the image.")
    part = lambda d: types.Part.from_bytes(data=d, mime_type="image/png")
    client = genai.Client()
    r = client.models.generate_content(model="gemini-nano-banana-3", contents=[part(png(os.path.join(R.ROOT, "docs", "art-direction", "B_scene.png"))), part(png(os.path.join(R.HERE, "view_ref.png"))), part(third), prompt],
                                       config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
    for pt in r.candidates[0].content.parts:
        if pt.inline_data and pt.inline_data.data:
            open(path, "wb").write(pt.inline_data.data); print("ok"); return
    print("그림이 오지 않았다")


def cut(sheet):
    if sheet == "a": os.environ.setdefault("ORDER", "rl_tall,rl_half,rl_stump,rl_fallen,skip,rl_statue,rl_wall,rl_altar")   # 떼어 내는 순서: 아랫줄은 키가 달라 석상이 먼저 잡힌다
    im = Image.open(os.path.join(R.WORK, "raw", f"{sheet}.png")).convert("RGB")
    im.resize((im.width * 2, im.height * 2), 0).save(os.path.join(R.WORK, "raw", f"{sheet}2.png"))
    R.NAME = sheet + "2"; R.ITEMS = [(n, d, 0) for n, d in SHEETS[sheet][1]]; R.cut()


def final(sheet):
    """떼어 낸 조각에 바깥 외곽선을 두르고(가장자리가 이미 어두운 데는 그대로) obj.json에 더한다"""
    R.NAME = sheet + "2"; R.final()
    p, q = os.path.join(R.OUT, f"{R.NAME}.json"), os.path.join(R.OUT, "obj.json")
    new, m = json.load(open(p)), json.load(open(q)); os.remove(p)
    for n in new:
        f = os.path.join(R.OUT, f"{n}.png"); a = np.pad(np.array(Image.open(f).convert("RGBA")), ((1, 1), (1, 1), (0, 0)))
        on = a[..., 3] > 0; pale = on & (a[..., :3].astype(int).sum(2) > 230)
        near = np.zeros_like(on); near[1:] |= pale[:-1]; near[:-1] |= pale[1:]; near[:, 1:] |= pale[:, :-1]; near[:, :-1] |= pale[:, 1:]
        a[near & ~on] = INK; ys, xs = np.nonzero(a[..., 3]); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(a, "RGBA").save(f); m[n] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
    json.dump(m, open(q, "w", newline="\n"), indent=1)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "final": final}[sys.argv[1]](sys.argv[2])
