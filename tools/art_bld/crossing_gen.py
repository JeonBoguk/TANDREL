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


GEN4 = ("Image 1 is a style reference only (palette, outline, pixel handling). Image 2 shows props already in our game: copy their CAMERA (front view seen from slightly above). "
        "Image 3 is a rough layout sketch made by the designer for a stone bridge in our game: follow its LAYOUT and proportions, but draw it cleanly and properly. "
        "Draw ONE straight, flat village stone footbridge that spans LEFT TO RIGHT over a small stream, seen from the front and slightly above: "
        "(1) a wide FLAT walkway of pale grey paving slabs running left to right, about two-fifths as deep as the bridge is long, clearly the lightest part; "
        "(2) a LOW PARAPET WALL with flat capstones along the BACK edge of the walkway AND an identical low parapet along the FRONT edge, both clearly raised above the walkway with a darker side face, so it obviously has railings on both sides; "
        "(3) a short square stone post at each of the four corners where the parapets end; "
        "(4) below the front parapet, the front face of the bridge in darker fitted stone blocks with ONE semicircular arch opening in the middle. "
        "Perfectly symmetric left to right, all edges straight and level, NO hump, NO diagonal, NO isometric, nothing recedes. "
        "Draw ONLY the bridge: NO water, NO banks, NO grass, NO shadow; the arch opening is empty background. Pure flat magenta #FF00FF background, no text. Output only the image.")
GEN4B = (" Image 4 is a stone bridge already in our game: use EXACTLY its stone material, warm grey palette, block sizes, mortar lines, dark outline and pixel size for every part "
         "(paving slabs on the walkway are small fitted stones with visible joints and gentle light-dark variation, never large blank panels). "
         "The front parapet is a real low wall: capstones on top and a few courses of blocks below them, the same height as the back parapet.")


def gen4():
    """돌다리 다시 그리기 (사용자 시안 + 지적: 평평한 길, 앞뒤 난간, 네 모서리 기둥, 아치 앞벽)"""
    from google import genai
    from google.genai import types
    client = genai.Client()
    path = os.path.join(WORK, "raw", os.environ.get("RAWOUT", "cross4.png"))
    if os.path.exists(path):
        print("skip"); return
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    view = open(os.path.join(HERE, "view_ref.png"), "rb").read()
    sk = os.environ["SKETCH"]; sketch = open(sk, "rb").read(); mt = "image/webp" if sk.endswith(".webp") else "image/png"
    mat = open(os.path.join(HERE, "src_xbridge3.png"), "rb").read()
    for _ in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=view, mime_type="image/png"),
                                               types.Part.from_bytes(data=sketch, mime_type=mt), types.Part.from_bytes(data=mat, mime_type="image/png"), GEN4 + GEN4B],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="16:9")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def flat3():
    """돌다리를 평평하고 깊게 (사용자 시안: 윗면이 둑의 두 줄 길과 같은 깊이로 이어지고, 아래는 아치 앞벽).
    src_xbridge3.png(Gemini 돌다리, 그림 자신의 도트 칸 그대로)에서: 1) 칸마다 위를 맞춰 솟은 가운데를 편다 2) 길돌 띠(19~36줄)를 되풀이해 윗면을 64줄(세계 32 = 길 두 줄)로.
    새 그림 없음, 크기 바꾸지 않음(도트 밀도 그대로)"""
    a = np.array(Image.open(os.path.join(HERE, "src_xbridge3.png")).convert("RGBA")); H, W = a.shape[:2]; al = a[..., 3] > 0
    top = np.array([np.argmax(al[:, x]) if al[:, x].any() else H for x in range(W)])
    ends = top[int(W * 0.06):int(W * 0.15)].tolist() + top[int(W * 0.85):int(W * 0.94)].tolist(); T = int(np.median(ends))
    out = np.zeros((H + T, W, 4), np.uint8)
    for x in range(W):
        s0 = max(0, T - top[x]); out[s0:s0 + H, x] = a[:, x]
    out = out[T:]
    bot = min(int(np.nonzero(out[:, x, 3])[0].max()) for x in range(W) if out[:, x, 3].any() and (x < W * 0.2 or x > W * 0.8))
    out = out[:bot + 1]
    deck = int(os.environ.get("DECK", "64"))   # 윗면(뒤 난간 아래 길돌 띠 시작 19줄부터 앞 난간 37줄까지)을 이만큼으로
    band = out[19:37]; need = deck - (37 - 19); add = np.concatenate([band] * (need // len(band) + 1))[:need]
    out = np.concatenate([out[:37], add, out[37:]])
    # 윗면(0줄 ~ 앞 난간 아래)은 원래 평평하던 가운데 토막을 가로로 이어 깐다: 편 비탈의 이음매가 물결처럼 남지 않게. 양 끝 기둥(12칸)은 그대로
    c0, c1, e = int(W * 0.4), int(W * 0.6), 12; top_end = 37 + need + 5; chunk = out[:top_end, c0:c1]
    for x in range(e, W - e): out[:top_end, x] = chunk[:, (x - e) % (c1 - c0)]
    # 길돌 띠를 통째로 되풀이하면 밝고 어두운 띠 · 앞 턱 줄까지 겹쳐 '다리 셋을 포갠' 것처럼 보인다(검수 지적).
    # 윗면은 한 장의 판석 길: 밝은 판석 한 줄(19~27줄, 아래 줄눈 포함)만 골라, 줄마다 반 장씩 엇갈려 깐다
    course = out[19:28].copy(); ch2 = course.shape[0]; stag = (c1 - c0) // 2
    for k, y in enumerate(range(19, 37 + need, ch2)):
        n = min(ch2, 37 + need - y); sh = (k % 2) * stag
        for x in range(e, W - e): out[y:y + n, x] = course[:n, e + ((x - e + sh) % (W - 2 * e))]
    # 앞쪽(아래) 난간: 뒤 난간(갓돌 + 난간 벽, 0~18줄)과 같은 것을 길 앞 가장자리에 세운다. 난간 없는 쪽이 있으면 다리로 안 읽힌다(검수 지적)
    par = out[:19].copy(); out = np.concatenate([out[:37 + need], par, out[37 + need:]])
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    Image.fromarray(out, "RGBA").save(os.path.join(OUT, "xbridge3.png")); meta["xbridge3"] = {"w": int(out.shape[1]), "h": int(out.shape[0])}
    json.dump(meta, open(os.path.join(OUT, "dev.json"), "w")); print("xbridge3 flat", out.shape, "T", T)


def deck4():
    """새 돌다리(gen4, src_xbridge4.png: 앞뒤 난간 · 네 모서리 기둥 · 아치 앞벽)의 길을 둑의 길 두 줄(그림 64줄) 깊이로 늘리고,
    Gemini가 비워 둔 길에 판석을 깐다: 뒤 난간 벽돌(13~25줄)을 길 밝기로 올려 줄마다 반 장씩 엇갈려 (새 그림 · 크기 바꿈 없음)"""
    a = np.array(Image.open(os.path.join(HERE, "src_xbridge4.png")).convert("RGBA")); H, W = a.shape[:2]
    w0, w1, deck = 31, 60, int(os.environ.get("DECK", "64"))   # 빈 길 줄(그늘 27~30 다음부터 앞 난간 갓돌 전까지)
    add = deck - (w1 - 27); mid = (w0 + w1) // 2
    out = np.concatenate([a[:mid], np.repeat(a[mid:mid + 1], add, axis=0), a[mid:]])
    lum = out[..., :3].astype(int).sum(-1); blank = np.zeros(out.shape[:2], bool); blank[w0:w1 + add] = (lum[w0:w1 + add] > 560) & (out[w0:w1 + add, :, 3] > 0)
    # 판석: 같은 그림의 난간 갓돌(6~12줄, 맨 윗줄 외곽선은 줄눈으로)을 그대로 깐다. 벽돌을 밝히면 푸르고 지저분해진다(해 봄)
    cap = a[6:13, 20:W - 20].copy(); c3 = cap[..., :3].astype(int); dark = c3.sum(-1) < 120
    base = c3[~dark].mean(0); cap[..., :3][dark] = np.clip(base * 0.62, 0, 255).astype(np.uint8)   # 검은 외곽선 줄은 부드러운 줄눈 색으로
    pav = cap[..., :3]; ch, cw = pav.shape[:2]
    for y in range(w0, w1 + add):
        k = (y - w0) // ch; sh = (k % 2) * (cw // 3)
        for x in range(W):
            if blank[y, x]: out[y, x, :3] = pav[(y - w0) % ch, (x + sh) % cw]
    # 얇게 (검수: 너무 높고 두껍다): 뒤 난간은 갓돌만(벽 13~25줄 뺌), 아치 위 앞벽 줄 몇 개 빼고, 아래 다리(물에 잠기는 쪽)를 줄인다. 길 깊이는 그대로
    cut_back = list(range(13, 26)); fw0 = w1 + add + 8; cut_face = list(range(fw0, fw0 + int(os.environ.get("FACECUT", "3"))))
    keep = [y for y in range(out.shape[0]) if y not in cut_back and y not in cut_face]
    out = out[keep][:out.shape[0] - len(cut_back) - len(cut_face) - int(os.environ.get("LEGCUT", "14"))]
    deck0 = 27 - len(cut_back)
    meta = json.load(open(os.path.join(OUT, "dev.json")))
    Image.fromarray(out, "RGBA").save(os.path.join(OUT, "xbridge3.png")); meta["xbridge3"] = {"w": int(out.shape[1]), "h": int(out.shape[0]), "deck0": deck0}
    meta.pop("xbridge4src", None); json.dump(meta, open(os.path.join(OUT, "dev.json"), "w")); print("xbridge3 deck4", out.shape)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "gen2": gen2, "cut2": cut2, "gen3": gen3, "flat3": flat3, "gen4": gen4, "deck4": deck4}[sys.argv[1]]()
