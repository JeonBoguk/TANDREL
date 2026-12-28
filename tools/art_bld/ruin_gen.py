"""무너진 건물 그림 (docs/DIVERSITY.md 9장): 마왕군이 짓밟은 마을.
게임에 쓰는 건물 통 그림(game/tex/bld/kind)을 제 지붕 색으로 칠해 격자째 키워 주고, 같은 격자 · 같은 자리에서 불타고 무너진 모습으로 다시 그리게 한다.
  ART_WORK=<작업 폴더> python ruin_gen.py gen [이름…] | cut [이름…] | pub [이름…]
남은 기와 칸은 본 그림처럼 명암 번호로 둔다(목수가 고른 지붕 색). kinds.json에는 <이름>_ruin으로 넣는다. 크기가 본 그림과 같아 문 자리와 넓히기가 그대로 맞는다.
"""
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bld_cut import snap  # noqa: E402
from refine import MAG, pad_to_aspect  # noqa: E402

KIND = os.path.join(HERE, "..", "..", "game", "tex", "bld", "kind")
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "ruin"))
ROOF = json.loads(os.environ.get("ROOFS", "{}"))   # 이름 → 색표 7단 (게임 art16.js MAT)
WHAT = {
    "house_a": "a small cottage", "house_b": "a small plank cottage", "inn": "a two-storey village inn", "tavern": "a wide village tavern", "forge": "a stone blacksmith's forge",
    "temple": "a small village temple", "guild": "a log-walled guild hall", "market": "a market hall with a striped awning", "tailor": "a tailor's shop",
}
HOW = ("The village was stormed and burned by an invading army a few days ago. Redraw this SAME building as a burnt, broken ruin: "
       "the roof is partly caved in, with one or two big ragged holes where charred black rafters and dark interior show through, many roof tiles missing, the remaining tiles sooty and dull; "
       "the top outline of the roof is broken and uneven, the chimney (if any) snapped short; "
       "walls cracked, plaster fallen off in patches, black soot stains rising above the windows and the door; windows smashed, dark and empty, a shutter hanging loose; "
       "the door in the middle is smashed in, dark inside, with a few broken planks across it; signs, awnings, banners and flower boxes torn or broken; a little rubble, fallen tiles and splintered beams piled against the foot of the wall. ")


def base(name):
    meta = json.load(open(os.path.join(KIND, "kinds.json")))[name]
    a = np.array(Image.open(os.path.join(KIND, name + ".png")).convert("RGBA"))
    pal = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in ROOF[name]], np.uint8)
    roof = a[..., 3] == 255
    a[roof, :3] = pal[np.minimum(a[roof, 0], len(pal) - 1)]
    a[..., 3] = np.where(a[..., 3] > 0, 255, 0)
    assert meta["tones"] == 7
    return a


def gen(name):
    from google import genai
    from google.genai import types
    dst = os.path.join(WORK, name + ".raw.png")
    if os.path.exists(dst):
        print(name, "skip"); return
    P, ar, _, _ = pad_to_aspect(base(name))
    GH, GW = P.shape[:2]
    up = max(4, min(8, 1400 // GW))
    rgb = np.where(P[..., 3:4] > 0, P[..., :3], MAG).astype(np.uint8)
    bp = os.path.join(WORK, name + ".base.png")
    Image.fromarray(rgb, "RGB").resize((GW * up, GH * up), Image.NEAREST).save(bp)
    prompt = (f"The image is pixel art of {WHAT[name]} seen straight from the front, on a {GW}x{GH} pixel grid enlarged {up}x (every {up}x{up} block is one pixel), on a pure magenta #FF00FF background. "
              + HOW +
              f"Draw it at EXACTLY this pixel grid: keep every block a solid {up}x{up} square; keep the same straight-on front view, the same size, the same width, the same ground line and position, so that it can replace the original sprite; "
              "keep the same wall material and the same hue of roof tiles so it is clearly the same building. Clean, crisp, well-crafted pixel art with the same dark outline, the same rich shading and the same level of detail as the original, light from the upper left, "
              "no anti-aliasing, no gradients, no blur. No flames, no smoke, no people, no ground, no grass, no shadow. Keep the background pure flat magenta #FF00FF. Output only the image.")
    t0, client = time.time(), genai.Client()
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-nano-banana-3", contents=[types.Part.from_bytes(data=open(bp, "rb").read(), mime_type="image/png"), prompt],
                                                       config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(dst, "wb").write(pt.inline_data.data); print(name, "ok", f"{time.time() - t0:.0f}s", flush=True); return
        except Exception as ex:  # noqa: BLE001
            print(name, "retry", str(ex)[:160], flush=True)
    print(name, "FAILED", flush=True)


def cut(name):
    a = base(name)
    P, _, ox, oy = pad_to_aspect(a)
    im = np.array(Image.open(os.path.join(WORK, name + ".raw.png")).convert("RGB"))
    h, w = a.shape[:2]
    out = snap(im, P.shape[1], P.shape[0])[oy:oy + h, ox:ox + w]
    r, g, b = (out[..., i].astype(int) for i in range(3))
    out[(r > 150) & (b > 150) & (g < 110) & (abs(r - b) < 70)] = 0   # 가장자리에 남은 바탕빛
    fg = out[..., 3] > 0
    lab, n = ndimage.label(~fg)
    for k in range(1, n + 1):   # 안쪽에 점점이 뚫린 칸(바탕빛으로 잘못 본 보라 기와)은 둘레 색으로 메운다
        m = lab == k
        if m.sum() <= 12 and not (m[0].any() or m[-1].any() or m[:, 0].any() or m[:, -1].any()):
            ring = ndimage.binary_dilation(m, iterations=1) & ~m & fg
            for y, x in zip(*np.nonzero(m)):
                ys, xs = np.nonzero(ring); j = np.argmin(abs(ys - y) + abs(xs - x)); out[y, x] = out[ys[j], xs[j]]
    out[..., 3] = np.where(out[..., 3] > 0, 128, 0)
    glow = (out[..., 0] > 225) & (out[..., 1] > 175) & (out[..., 2] < 170) & (out[..., 3] > 0) & np.isin(name, ["guild"])   # 불 켜진 등: 사람이 없는 집이라 끈다
    out[glow, :3] = (96, 88, 78)
    pal = np.array([[int(q[i:i + 2], 16) for i in (1, 3, 5)] for q in ROOF[name]], int)   # 남은 기와는 본 그림처럼 명암 번호(A 255)로: 목수가 고른 지붕 색과 겨울 눈을 그대로 받는다
    roof = (np.array(Image.open(os.path.join(KIND, name + ".png")).convert("RGBA"))[..., 3] == 255) & (out[..., 3] > 0)
    d = np.sqrt(((out[..., None, :3].astype(int) - pal[None, None]) ** 2).sum(-1)); near = d.argmin(-1)
    tile = roof & (d.min(-1) < 26) & (near > 0)
    out[tile] = np.stack([near[tile]] * 3 + [np.full(tile.sum(), 255)], -1)
    Image.fromarray(out, "RGBA").save(os.path.join(WORK, name + ".cut.png"))


def sheet(names):
    K, rows = 3, []
    for n in names:
        a, c = base(n), np.array(Image.open(os.path.join(WORK, n + ".cut.png")))
        pal = np.array([[int(q[i:i + 2], 16) for i in (1, 3, 5)] for q in ROOF[n]], np.uint8); t = c[..., 3] == 255
        c[t, :3] = pal[np.minimum(c[t, 0], len(pal) - 1)]; c[..., 3] = np.where(c[..., 3] > 0, 255, 0)
        rows.append((a, c))
    W = max(a.shape[1] for a, _ in rows) * 2 + 30
    img = Image.new("RGBA", (W * K, sum(a.shape[0] + 12 for a, _ in rows) * K), (128, 150, 84, 255)); y = 6
    for a, c in rows:
        for i, q in enumerate((a, c)):
            img.alpha_composite(Image.fromarray(q, "RGBA").resize((q.shape[1] * K, q.shape[0] * K), Image.NEAREST), ((10 + i * (W // 2)) * K, y * K))
        y += a.shape[0] + 12
    img.save(os.path.join(WORK, "sheet.png"))


def pub(names):
    p = os.path.join(KIND, "kinds.json"); m = json.load(open(p))
    for n in names:
        Image.open(os.path.join(WORK, n + ".cut.png")).save(os.path.join(KIND, n + "_ruin.png"), optimize=True)
        m[n + "_ruin"] = {**m[n]}
    json.dump(m, open(p, "w", newline="\n"), indent=1)


if __name__ == "__main__":
    os.makedirs(WORK, exist_ok=True)
    names = sys.argv[2:] or list(WHAT)
    if sys.argv[1] == "gen":
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(gen, names))
    elif sys.argv[1] == "cut":
        for n in names:
            cut(n)
        sheet(names)
    else:
        pub(names)
