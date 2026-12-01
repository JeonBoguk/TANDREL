"""격자 다듬기: 게임 크기로 줄인 그림(한 칸 = 한 픽셀)을 정확한 격자로 키워 Gemini에 주고, 같은 격자 그대로 또렷하게 다시 그리게 한다.
(Gemini는 처음부터 그리면 칸 크기를 제멋대로 정하지만, 주어진 격자를 고쳐 그릴 때는 칸을 지킨다.) 결과를 다시 그 격자로 떼면 한 칸 = 한 픽셀.
  python refine.py <입력 폴더> <출력 폴더> [이름…]
"""
import os
import sys
import time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bld_cut import snap  # noqa: E402

ASPECTS = {"1:1": 1.0, "5:4": 1.25, "4:3": 4 / 3, "3:2": 1.5, "16:9": 16 / 9, "21:9": 21 / 9, "4:5": 0.8, "3:4": 0.75, "2:3": 2 / 3, "9:16": 9 / 16}
MAG = np.array([255, 0, 255], np.uint8)


def pad_to_aspect(a):
    h, w = a.shape[:2]
    name = min(ASPECTS, key=lambda k: abs(np.log(ASPECTS[k] / (w / h))))
    r = ASPECTS[name]
    W, H = (w, int(round(w / r))) if w / h > r else (int(round(h * r)), h)
    W, H = max(W, w), max(H, h)
    out = np.zeros((H, W, 4), np.uint8)
    ox, oy = (W - w) // 2, (H - h) // 2
    out[oy:oy + h, ox:ox + w] = a
    return out, name, ox, oy


def refine(src, dst, what):
    from google import genai
    from google.genai import types
    client = genai.Client()
    a = np.array(Image.open(src).convert("RGBA"))
    h, w = a.shape[:2]
    P, ar, ox, oy = pad_to_aspect(a)
    GH, GW = P.shape[:2]
    up = max(4, min(8, 1400 // GW))
    rgb = np.where(P[..., 3:4] > 0, P[..., :3], MAG).astype(np.uint8)
    base = Image.fromarray(rgb, "RGB").resize((GW * up, GH * up), Image.NEAREST)
    bp = dst + ".base.png"; base.save(bp)
    prompt = (f"The image is pixel art of {what} on a {GW}x{GH} pixel grid, enlarged {up}x (every {up}x{up} block is one pixel), on a pure magenta #FF00FF background. "
              "It was shrunk from a larger drawing, so small details are muddy. Redraw it as clean, crisp, well-crafted pixel art at EXACTLY this pixel grid: "
              f"keep every block a solid {up}x{up} square, keep the same design, layout, silhouette, size, position and colors, keep the dark outline, "
              "make each small detail (window panes, door planks, timber beams, roof tile rows, leaves, stones) read clearly at this size with deliberate single pixels and clean shading, "
              "light from the upper left, no anti-aliasing, no gradients, no blur. Keep the background pure flat magenta #FF00FF. Output only the image.")
    t0, ok = time.time(), False
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=open(bp, "rb").read(), mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(dst + ".raw.png", "wb").write(pt.inline_data.data); ok = True; break
            if ok:
                break
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])
    if not ok:
        print(os.path.basename(src), "FAILED"); return
    im = np.array(Image.open(dst + ".raw.png").convert("RGB"))
    out = snap(im, GW, GH)[oy:oy + h, ox:ox + w]
    Image.fromarray(out, "RGBA").save(dst)
    print(os.path.basename(src), f"{w}×{h} 격자, {ar}, {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    src_dir, dst_dir = sys.argv[1], sys.argv[2]
    os.makedirs(dst_dir, exist_ok=True)
    names = sys.argv[3:] or sorted(f[:-4] for f in os.listdir(src_dir) if f.endswith(".png"))
    what = os.environ.get("WHAT", "a village building seen from the front")
    for n in names:
        if os.path.exists(os.path.join(dst_dir, n + ".png")):
            print(n, "skip"); continue
        refine(os.path.join(src_dir, n + ".png"), os.path.join(dst_dir, n + ".png"), what)
