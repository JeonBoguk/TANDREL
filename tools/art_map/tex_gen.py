"""바닥 재질: 128×128칸(32px 타일 4×4) 무늬를 Gemini로. 기준 그림(단색 + 약한 잡음, 8배 확대)을 주고 그 격자 그대로 다시 칠하게 한다.
  python tex_gen.py gen [이름…] | cut [이름…]
cut: 칸 크기로 줄이고(128×128), 이음매 없게(가장자리를 반 칸 밀어 둔 그림과 디더로 섞음) tex_{이름}.png
"""
import os
import sys
import time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))

N, UP = 128, 8
TEX = {
    # 건물 벽·지붕 (정면에서 본 결: 벽은 수직면, 지붕은 기와 줄이 가로)
    "w_plank": ("#94704c", "a wooden house wall of vertical wooden planks seen straight from the front, plank seams every 8 pixels, wood grain and a few knots, flat even lighting"),
    "w_plaster": ("#d2bea0", "a smooth whitewashed plaster wall seen straight from the front, very subtle texture, a few small cracks and faint stains, flat even lighting, no beams"),
    "w_stone": ("#7a7c84", "a stone masonry wall seen straight from the front, rectangular cut stones of mixed widths in staggered courses about 10 pixels tall, thin dark mortar, flat even lighting"),
    "w_log": ("#956a44", "a log cabin wall seen straight from the front, horizontal round logs stacked, each log about 10 pixels tall with a dark gap between logs, flat even lighting"),
    "w_brick": ("#a05444", "a red brick wall seen straight from the front, small bricks about 8x4 pixels in staggered courses with light mortar, flat even lighting"),
    "r_tile": ("#a4553f", "a clay tile roof seen from the front and above, rows of overlapping rounded roof tiles running horizontally, each row about 8 pixels tall with a dark shadow line under each row, flat even lighting"),
    "r_slate": ("#5e6c7c", "a slate roof seen from the front and above, rows of overlapping flat rectangular slate shingles running horizontally, each row about 8 pixels tall, staggered, flat even lighting"),
    "r_thatch": ("#a88c52", "a thatched straw roof seen from the front and above, layered bundles of straw in horizontal rows about 10 pixels tall with vertical straw strands, flat even lighting"),
    "grass": ("#6e9a52", "lush short meadow grass seen from above: many small grass tufts and blades in three or four greens, a few tiny clover leaves and two or three tiny pebbles, evenly spread, no flowers, no big objects"),
    "dirt": ("#a8845a", "a packed dirt path seen from above: brown earth with small pebbles, faint footprints and tiny cracks, evenly spread, no grass"),
    "pave": ("#8a8a8e", "an old cobblestone street seen from above made of MANY SMALL rounded stones, about 24 stones across the width of the image, irregular sizes and staggered rows (not a grid), warm beige and grey stones with thin dark gaps, light from the upper left, evenly spread"),
    "field": ("#8a6440", "tilled farm soil seen from above: straight horizontal furrows every 8 pixels, dark moist brown earth with lighter ridges, a few small clods"),
    "sand": ("#d4bc8e", "beach sand seen from above: pale warm sand with subtle ripples, a few tiny shells and pebbles, evenly spread"),
    "water": ("#4a7c9c", "calm lake water seen from above: blue water with small horizontal light ripples and glints, evenly spread, no shore"),
    "waste": ("#8a7062", "dry barren wasteland ground seen from above: cracked reddish-brown earth with small stones and a few dead grass bits, evenly spread"),
    # 마계 땅바닥 (docs/FIGHT_LAYOUT.md 4-2): 황무지보다 어둡고 잿빛, 갈라진 틈에 식은 용암 빛이 드문드문
    "ash": ("#4e4048", "dark ashen ground of a demon realm seen from above: a UNIFORM layer of dusty grey-purple ash with many SMALL features spread evenly over the whole image: short thin dark cracks (a few with a faint dull ember-orange line inside), small charred pebbles, tiny pale bone chips. All features small (under 12 pixels). No big patches, no large dark areas, no big crack plates, same brightness everywhere, no plants"),
}


def base(hexc, seed):
    r, g, b = [int(hexc[i:i + 2], 16) for i in (1, 3, 5)]
    rng = np.random.default_rng(seed)
    n = rng.integers(-10, 11, (N, N, 1))
    a = np.clip(np.array([r, g, b])[None, None] + n, 0, 255).astype(np.uint8)
    return Image.fromarray(a, "RGB").resize((N * UP, N * UP), Image.NEAREST)


def gen(names):
    from google import genai
    from google.genai import types
    client = genai.Client()
    sp = os.path.join(HERE, "..", "B_scene.png"); sp = sp if os.path.exists(sp) else os.path.join(HERE, "..", "..", "docs", "art-direction", "B_scene.png")   # 기준 그림: 예전 작업 폴더 또는 저장소의 B 시안
    style = open(sp, "rb").read()
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    for i, name in enumerate(names):
        path = os.path.join(HERE, "raw", f"{name}.png")
        if os.path.exists(path):
            print(name, "skip"); continue
        bp = os.path.join(HERE, f"_base_{name}.png"); base(TEX[name][0], i).save(bp)
        prompt = (f"The first image is a {N}x{N} pixel grid enlarged {UP}x (every {UP}x{UP} block is one pixel), filled with a flat base color. "
                  f"Repaint it as a seamless tileable pixel-art ground texture for a top-down cozy fantasy life-sim game: {TEX[name][1]}. "
                  "Match the ground rendering style of the second image (warm slightly muted palette, light from the upper left, crisp pixels, three or four tones per material). "
                  "The texture must tile seamlessly: the left edge must continue into the right edge and the top into the bottom. Keep the overall brightness even, no vignette, no lighting gradient across the image. "
                  f"Keep the exact same pixel grid: every block stays a solid {UP}x{UP} square, no anti-aliasing, no gradients, no text, no border. Output only the image.")
        t0, ok = time.time(), False
        for attempt in range(3):
            try:
                r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=open(bp, "rb").read(), mime_type="image/png"), types.Part.from_bytes(data=style, mime_type="image/png"), prompt],
                                                   config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="1:1")))
                for pt in r.candidates[0].content.parts:
                    if pt.inline_data and pt.inline_data.data:
                        open(path, "wb").write(pt.inline_data.data); ok = True; break
                if ok:
                    break
            except Exception as ex:  # noqa: BLE001
                print(name, "retry", str(ex)[:160])
        print(name, "ok" if ok else "FAILED", f"{time.time() - t0:.0f}s", flush=True)


BAYER = (np.array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]) + 0.5) / 16


def seamless(a, band=16):
    """가장자리 band칸 안에서, 반 칸(N/2) 밀어 둔 그림으로 디더를 섞어 넘어간다 (밀어 둔 그림은 가운데가 이음매라 가장자리는 이어져 있다)"""
    h, w = a.shape[:2]
    s = np.roll(a, (h // 2, w // 2), (0, 1))
    out = a.copy()
    for y in range(h):
        for x in range(w):
            d = min(x, w - 1 - x, y, h - 1 - y)
            if d >= band:
                continue
            k = 1 - d / band                          # 가장자리일수록 밀어 둔 그림
            if k > BAYER[(y % 4) * 4 + x % 4]:
                out[y, x] = s[y, x]
    return out


def dot_size(im):
    """같은색 가로 구간 길이 가운데 4와 8 중 더 흔한 쪽 (Gemini는 8칸을 달라 해도 4칸으로 잘게 그리기도 한다)"""
    from collections import Counter
    c = Counter()
    a = im.astype(int)
    for r in a[::5]:
        d = np.abs(np.diff(r, axis=0)).sum(1) >= 24
        for L in np.diff(np.r_[0, np.nonzero(d)[0] + 1, len(r)]):
            c[int(L)] += 1
    return 4 if c[4] + c[3] > c[8] + c[7] else 8


def snap_plain(im, N):
    """배경을 떼지 않는 칸 맞추기: 그림을 N×N칸으로 나눠 칸마다 가운데 부분의 가장 흔한 색"""
    H, W = im.shape[:2]
    out = np.zeros((N, N, 3), np.uint8)
    for j in range(N):
        for i in range(N):
            y0, y1, x0, x1 = int(j * H / N), int((j + 1) * H / N), int(i * W / N), int((i + 1) * W / N)
            m = max(1, (y1 - y0) // 4)
            blk = im[y0 + m:y1 - m, x0 + m:x1 - m].reshape(-1, 3) // 4 * 4
            v, c = np.unique(blk, axis=0, return_counts=True)
            out[j, i] = v[c.argmax()]
    return out


def cut(names):
    tiles = []
    for name in names:
        src = os.path.join(HERE, "raw", f"{name}.png")
        im = Image.open(src).convert("RGB")
        arr = np.array(im)
        n = im.size[0] // dot_size(arr)
        a = snap_plain(arr, n)
        a = seamless(a, band=max(8, n // 8))
        Image.fromarray(a).save(os.path.join(HERE, f"tex_{name}.png"))
        tiles.append((name, a))
        print(name, im.size, "->", a.shape[:2])
    # 미리보기: 각 재질을 3×3으로 깔아 이음매 확인 (2배)
    K, S = 2, 320                                    # 320칸(타일 10개)만큼 깔아 본다
    img = Image.new("RGB", (len(tiles) * (S * K + 8), S * K), (30, 30, 30))
    for i, (name, a) in enumerate(tiles):
        t = np.tile(a, (4, 4, 1))[:S, :S]
        img.paste(Image.fromarray(t).resize((S * K, S * K), Image.NEAREST), (i * (S * K + 8), 0))
    img.save(os.path.join(HERE, "tex_preview.png"))


if __name__ == "__main__":
    names = sys.argv[2:] or list(TEX)
    gen(names) if sys.argv[1] == "gen" else cut(names)
