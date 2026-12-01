"""마탑 여섯(속성마다)과 마차(짐수레·손님 마차, 옆·앞·뒤)를 Gemini로.
  python tw_gen.py gen [이름…] | cut
cut: 덩어리를 떼어 목표 크기로 줄여 snap/에 (그다음 refine.py로 격자 다듬기, 그다음 tw_gen.py final)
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

OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex", "bld")
TOWER = ("a tall slender round wizard tower of grey stone blocks, drawn in a straight-on FRONT view (not isometric), a low stone base, an arched wooden door at the bottom center, "
         "two narrow glowing windows, a stone ledge under a tall pointed conical roof, a glowing orb on the tip, {}. "
         "Pixel art with RICH, DEEP, SATURATED colors and strong shading exactly like the trees in the second image (not pale, not washed out, dark shadows on the stone), soft dark brown outline, light from the upper left, crisp square pixels. "
         "One single tower only, centered, filling the image height. Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no text.")
TOWERS = {
    "tower_fire": "crimson red roof and orange-red glowing windows and orb, small iron braziers with flames beside the door, faint glowing ember cracks in the base",
    "tower_frost": "icy pale blue roof with icicles hanging from the ledge, light blue glowing windows and orb, a little frost on the base stones",
    "tower_earth": "earthy brown-ochre roof, amber glowing windows, big moss-covered boulders leaning against the base",
    "tower_wind": "pale mint green roof, a weather vane and little fluttering pennants, pale green glowing windows",
    "tower_verdant": "leaf green roof, climbing ivy vines on the walls, green glowing windows and orb, small flowers at the base",
    "tower_light": "cream white and gold roof, warm golden glowing windows and orb, a golden sun emblem above the door",
}
WAGON = ("{}, drawn three times side by side from left to right: 1) side view moving to the RIGHT, 2) front view coming toward the viewer, 3) back view going away from the viewer. "
         "Each pulled by one brown horse, same size in all three views. Top-down life-sim pixel art with RICH, DEEP, SATURATED colors and strong shading like the trees in the second image "
         "(not pale, not washed out), soft dark brown outline, light from the upper left, crisp square pixels. Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no people, no text.")
WAGONS = {"cart": "a small horse-drawn covered cargo wagon with a cream canvas top and wooden wheels, sacks and crates inside",
          "coach": "a small horse-drawn passenger carriage, wooden with a little roof and a driver's bench, red-brown paint and yellow wheels"}
TARGET = {"tower": 230}                      # 탑 높이(실제 픽셀)
WAGON_W = {"side": 96, "front": 40, "back": 40}   # 앞·뒤는 말까지 세로로 길어 폭을 좁게 (옆모습 길이 3칸과 맞춘다)


def gen(names):
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(HERE, "..", "B_scene.png"), "rb").read()
    trees = open(os.path.join(HERE, "..", "props", "raw", "oak.png"), "rb").read()   # 색 기준: 나무
    for name in names:
        path = os.path.join(HERE, "raw", f"{name}.png")
        if os.path.exists(path):
            print(name, "skip"); continue
        if name in TOWERS:
            prompt, ar = "The first image is a pixel-style reference only (ignore its diagonal angle); the second image shows the required color richness. Draw " + TOWER.format(TOWERS[name]) + " Output only the image.", "9:16"
        else:
            prompt, ar = "The first image is a pixel-style reference only; the second image shows the required color richness. Draw " + WAGON.format(WAGONS[name]) + " Output only the image.", "16:9"
        for attempt in range(3):
            try:
                parts = [types.Part.from_bytes(data=style, mime_type="image/png")] + [types.Part.from_bytes(data=trees, mime_type="image/png")]
                r = client.models.generate_content(model="gemini-3.1-flash-image", contents=parts + [prompt],
                                                   config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
                ok = False
                for pt in r.candidates[0].content.parts:
                    if pt.inline_data and pt.inline_data.data:
                        open(path, "wb").write(pt.inline_data.data); ok = True; break
                if ok:
                    print(name, "ok", flush=True); break
            except Exception as ex:  # noqa: BLE001
                print(name, "retry", str(ex)[:160])


def blobs(im, k):
    fg = ndimage.binary_opening(~is_bg(im), iterations=2)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
    sl = sorted(ndimage.find_objects(lab), key=lambda s: -((s[0].stop - s[0].start) * (s[1].stop - s[1].start)))[:k]
    return sorted(sl, key=lambda s: s[1].start), fg


def cut():
    os.makedirs(os.path.join(HERE, "snap"), exist_ok=True)
    for name in TOWERS:
        p = os.path.join(HERE, "raw", f"{name}.png")
        if not os.path.exists(p):
            continue
        im = np.array(Image.open(p).convert("RGB")); (s,), fg = blobs(im, 1)
        crop = im[s]; gh = TARGET["tower"]; gw = int(round(crop.shape[1] * gh / crop.shape[0]))
        Image.fromarray(snap(crop, gw, gh), "RGBA").save(os.path.join(HERE, "snap", f"{name}.png")); print(name, gw, gh)
    for name in WAGONS:
        p = os.path.join(HERE, "raw", f"{name}.png")
        if not os.path.exists(p):
            continue
        im = np.array(Image.open(p).convert("RGB")); sls, fg = blobs(im, 8)
        W = im.shape[1]
        def third(k):   # 화면을 셋으로 나눈 칸마다 가장 큰 덩어리 (옆모습이 두 번 그려지기도 한다)
            c = [s for s in sls if k * W / 3 <= (s[1].start + s[1].stop) / 2 < (k + 1) * W / 3]
            return max(c, key=lambda s: (s[0].stop - s[0].start) * (s[1].stop - s[1].start)) if c else None
        for k, view in enumerate(["side", "front", "back"]):
            s = third(k)
            if s is None:
                continue
            crop = im[s]; gw = WAGON_W[view]; gh = int(round(crop.shape[0] * gw / crop.shape[1]))
            Image.fromarray(snap(crop, gw, gh), "RGBA").save(os.path.join(HERE, "snap", f"{name}_{view}.png")); print(name, view, gw, gh)


def final():
    meta = {}
    os.makedirs(os.path.join(OUT, "tower"), exist_ok=True)
    for f in sorted(os.listdir(os.path.join(HERE, "snap"))):
        n = f[:-4]
        if not (n.startswith("tower_") or n.startswith("cart_") or n.startswith("coach_")):
            continue
        src = os.path.join(HERE, "refined", f) if os.path.exists(os.path.join(HERE, "refined", f)) else os.path.join(HERE, "snap", f)
        a = np.array(Image.open(src).convert("RGBA"))
        c = a[..., :3].astype(int); a[(a[..., 3] > 0) & (c[..., 0] - c[..., 1] > 30) & (c[..., 2] - c[..., 1] > 30)] = 0
        ys, xs = np.nonzero(a[..., 3]); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(a, "RGBA").save(os.path.join(OUT, "tower", f)); meta[n] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
    json.dump(meta, open(os.path.join(OUT, "tower", "tower.json"), "w")); print(meta)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "gen":
        gen(sys.argv[2:] or list(TOWERS) + list(WAGONS))
    elif cmd == "cut":
        cut()
    else:
        final()
