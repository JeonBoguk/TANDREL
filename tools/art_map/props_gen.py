"""자연물 스프라이트: 나무·사과나무·소나무·덤불·바위·그루터기를 Gemini로 (참고 그림 B 시안 그림체), 마젠타 배경 3×2 시트.
  python props_gen.py gen [시트…] | cut
cut: 칸마다 덩어리를 찾아 목표 키(실제 픽셀)에 맞춰 칸을 나눠 떼어 내고, 잎(초록)은 명암 번호로 저장한다(계절 색으로 칠하려고).
결과: ../../tandrel/game/tex/props/{종류}{번호}.png  (잎: R = 단계 0~3, A = 255 / 그 밖: 원래 색, A = 254) + props.json(기준점)
"""
import json
import os
import sys
import time

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "tandrel", "game", "tex", "props")
STYLE = ("top-down 3/4 view pixel art for a cozy fantasy life-sim game, in the rendering style of the second image (warm slightly muted palette, "
         "dark outline, light from the upper left, crisp square pixels, three or four tones per material)")
SHEETS = {
    "oak": ("six different broadleaf trees with full round leafy canopies and short brown trunks, varied canopy shapes", "oak", 120),
    "apple": ("six different apple trees with round leafy canopies, small red apples among the leaves and short brown trunks", "apple", 116),
    "pine": ("six different tall conifer pine trees, layered dark green branches, short brown trunks", "pine", 124),
    "bush": ("six different round leafy bushes, three plain and three with small red berries", "bush", 38),
    "rock": ("six different grey boulders and rocks of medium size with small moss patches", "rock", 30),
    "stump": ("six different cut tree stumps with visible rings on top and small roots", "stump", 28),
}


def gen(names):
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(HERE, "..", "B_scene.png"), "rb").read()
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    for name in names:
        path = os.path.join(HERE, "raw", f"{name}.png")
        if os.path.exists(path):
            print(name, "skip"); continue
        desc = SHEETS[name][0]
        prompt = (f"Draw {desc}, arranged in a 3x2 grid (three per row, two rows), each one centered in its own cell with plenty of empty space around it, "
                  f"all about the same size. {STYLE}. Each object stands on the ground at the bottom of its cell. "
                  "Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no grass, no text, no border lines. Output only the image.")
        t0, ok = time.time(), False
        for attempt in range(3):
            try:
                r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), "The image above is a style reference only. " + prompt],
                                                   config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
                for pt in r.candidates[0].content.parts:
                    if pt.inline_data and pt.inline_data.data:
                        open(path, "wb").write(pt.inline_data.data); ok = True; break
                if ok:
                    break
            except Exception as ex:  # noqa: BLE001
                print(name, "retry", str(ex)[:160])
        print(name, "ok" if ok else "FAILED", f"{time.time() - t0:.0f}s", flush=True)


def is_bg(a):
    a = a.astype(int)
    return (a[..., 0] > 110) & (a[..., 2] > 110) & (a[..., 1] < 90) & (np.abs(a[..., 0] - a[..., 2]) < 70)   # 마젠타와 칸 경계선(어두운 자주)


def snap_block(crop, block):
    """crop(배경 포함)을 block 크기 칸으로 나눠 칸마다 가장 흔한 색. 배경이 반 넘으면 비움"""
    H, W = crop.shape[:2]
    gh, gw = max(1, int(round(H / block))), max(1, int(round(W / block)))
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


def leafy(a):
    import colorsys
    m = a[..., 3] > 0
    hsv = np.zeros(a.shape[:2] + (3,))
    for y, x in zip(*np.nonzero(m)):
        hsv[y, x] = colorsys.rgb_to_hsv(*(a[y, x, :3] / 255))
    return m & (hsv[..., 0] > 0.14) & (hsv[..., 0] < 0.5) & (hsv[..., 1] > 0.18) & (hsv[..., 2] > 0.15)


def cut():
    os.makedirs(OUT, exist_ok=True)
    meta, prev = {}, []
    for name, (_, kind, target) in SHEETS.items():
        p = os.path.join(HERE, "raw", f"{name}.png")
        if not os.path.exists(p):
            continue
        im = np.array(Image.open(p).convert("RGB"))
        fg = ~is_bg(im)
        fg = ndimage.binary_opening(fg, iterations=2)
        lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=6))
        objs = sorted(ndimage.find_objects(lab), key=lambda s: (s[0].start // (im.shape[0] // 2), s[1].start))
        objs = [s for s in objs if (s[0].stop - s[0].start) > im.shape[0] * 0.15][:6]
        for k, (sy, sx) in enumerate(objs):
            crop = im[sy, sx]
            block = (sy.stop - sy.start) / target          # 목표 키에 맞춘 칸 크기
            a = snap_block(crop, block)
            ys, xs = np.nonzero(a[..., 3])
            a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            # 잎: 명암 번호(가운데 밝기 기준 네 단계)로
            lf = leafy(a)
            out = a.copy(); out[..., 3] = np.where(a[..., 3] > 0, 254, 0)
            if lf.any():
                L = a[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])
                med = np.median(L[lf]); g = 18
                lv = np.clip(np.round((L - med) / g) + 2, 0, 3).astype(int)
                out[lf, 0] = lv[lf]; out[lf, 1] = 0; out[lf, 2] = 0; out[lf, 3] = 255
            fn = f"{kind}{k}.png"
            Image.fromarray(out, "RGBA").save(os.path.join(OUT, fn))
            h, w = out.shape[:2]
            meta[f"{kind}{k}"] = {"w": w, "h": h, "ax": w // 2, "ay": h - 2, "leaf": bool(lf.any())}
            prev.append((f"{kind}{k}", a))
            print(kind, k, f"{w}×{h}", "잎" if lf.any() else "", f"칸 {block:.1f}px")
    json.dump(meta, open(os.path.join(OUT, "props.json"), "w"), ensure_ascii=False, indent=0)
    # 미리보기 (원래 색, 3배)
    K = 3
    Wt = sum(a.shape[1] * K + 8 for _, a in prev) + 8
    Ht = max(a.shape[0] for _, a in prev) * K + 16
    img = Image.new("RGBA", (min(Wt, 4000), Ht * (1 + Wt // 4000)), (226, 220, 204, 255))
    x = y = 8
    for _, a in prev:
        if x + a.shape[1] * K > 4000:
            x = 8; y += Ht
        img.alpha_composite(Image.fromarray(a, "RGBA").resize((a.shape[1] * K, a.shape[0] * K), Image.NEAREST), (x, y + Ht - 16 - a.shape[0] * K))
        x += a.shape[1] * K + 8
    img.save(os.path.join(HERE, "props_preview.png"))


if __name__ == "__main__":
    if sys.argv[1] == "gen":
        gen(sys.argv[2:] or list(SHEETS))
    else:
        cut()
