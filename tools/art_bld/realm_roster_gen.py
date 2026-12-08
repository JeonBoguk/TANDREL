"""마왕군 식구 그림 (docs/FIGHT_LAYOUT.md 9-1): 병사 넷 · 마수 다섯 · 속성 간부 다섯을 Gemini로 시트마다 한 장(칸 격자).
기준 그림 둘: B 시안(그림체) + 지금 요새 간부(game/tex/realm/boss_officer.png, 마왕군 그림체 · 크기 기준).
덩어리가 아니라 칸으로 뗀다(몸짓 둘이 맞닿아도 섞이지 않게): 칸마다 가장 큰 덩어리 하나.
  ART_WORK=<작업 폴더> python realm_roster_gen.py gen soldiers|beasts|officers
  ART_WORK=<작업 폴더> python realm_roster_gen.py cut soldiers|beasts|officers
결과: game/tex/realm/{이름}.png, realm.json에 더한다.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from bld_cut import snap, is_bg  # noqa: E402
import realm_gen as RG  # noqa: E402  (tidy)

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_roster"))
OUT = os.path.join(ROOT, "game", "tex", "realm")

# 시트: (열, 행, 화면비, [(이름, 설명, 목표 높이)…] 왼쪽 위부터 줄 순서, 머리말)
SHEETS = {
    "soldiers": (4, 2, "16:9", [
        ("s_spear", "a demon soldier with a long spear, standing", 52), ("s_archer", "a demon archer with a dark bow, standing", 50),
        ("s_shield", "a demon soldier with a big tower shield and a short sword, standing", 52), ("s_shaman", "a demon shaman in a dark robe with a bone staff and a horned skull mask, standing", 54),
        ("s_spear_atk", "the same spear demon lunging forward with the spear thrust out", 50), ("s_archer_atk", "the same demon archer drawing the bow, arrow ready", 50),
        ("s_shield_atk", "the same shield demon bashing forward with the tower shield", 52), ("s_shaman_atk", "the same demon shaman raising the staff with a glowing purple orb", 56)],
        "Top row: four demon soldiers standing. Bottom row: the SAME four soldiers in an attack pose, each directly under its standing pose. All have dark reddish-grey skin, small horns and dark rusty armor like the officer in the second image, glowing red eyes."),
    "beasts": (5, 2, "21:9", [
        ("b_wolf", "a demon wolf with dark fur, red eyes and bony spikes on its back, standing", 34), ("b_boar", "a big demon boar with curved tusks, dark bristles and red eyes, standing", 38),
        ("b_bat", "a demon bat with leathery purple wings spread, flying", 26), ("b_spider", "a large dark demon spider with red eyes, standing", 30),
        ("b_golem", "a heavy demon stone golem made of dark rock with glowing ember cracks, standing", 66),
        ("b_wolf_atk", "the same demon wolf leaping forward with jaws open", 34), ("b_boar_atk", "the same demon boar charging head down", 36),
        ("b_bat_atk", "the same demon bat diving with claws out and wings folded back", 26), ("b_spider_atk", "the same demon spider rearing up and spitting a web", 34),
        ("b_golem_atk", "the same stone golem raising both huge fists to smash", 70)],
        "Top row: five demon beasts. Bottom row: the SAME five beasts in an attack pose, each directly under its first pose. Beasts face the viewer at a three-quarter angle, slightly turned to the right."),
    "officers": (5, 1, "21:9", [
        ("o_fire", "a demon officer in black armor with glowing fire-orange cracks and a flaming sword", 92), ("o_frost", "a demon officer in pale blue-grey ice-crusted armor with an icy halberd", 92),
        ("o_storm", "a demon officer in dark armor crackling with yellow lightning, holding a lightning spear", 92), ("o_shadow", "a demon officer in a tattered black hooded cloak over armor, with twin curved daggers and purple smoke", 90),
        ("o_wind", "a lean demon officer in grey-green armor with a long curved scimitar and a flowing scarf", 90)],
        "Five demon officers of one army, each themed by an element, standing and facing the viewer, same size as each other."),
}


def gen(name):
    from google import genai
    from google.genai import types
    cols, rows, ar, items, head = SHEETS[name]
    client = genai.Client()
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    ref = open(os.path.join(OUT, "boss_officer.png"), "rb").read()
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", f"{name}.png")
    if os.path.exists(path):
        print("skip"); return
    lst = "; ".join(f"{k + 1}) {d}" for k, (_, d, _) in enumerate(items))
    prompt = ("The first image is a style reference only (colors and pixel handling). The second image is a demon officer already in the game: match its art style, outline and level of detail. "
              f"{head} Draw them in a grid of {cols} columns and {rows} rows, one per cell, each centered in its own cell with plenty of empty space between cells, in this order (left to right, top row first): {lst}. "
              "Full body, seen from the front and slightly above like a top-down action game sprite, feet on the bottom of each cell. "
              "Pixel art in the style of the first image: warm slightly muted palette, dark outline, light from the upper left, crisp square pixels, a few flat tone steps. "
              "Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no grid lines, no text. Output only the image.")
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=ref, mime_type="image/png"), prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def clean(a):
    c = a[..., :3].astype(int)
    a[(c[..., 0] > 190) & (c[..., 2] > 190) & (c[..., 1] < 90)] = 0   # 마젠타 바탕
    a[(c[..., 0] - c[..., 1] > 60) & (c[..., 2] - c[..., 1] > 60) & (c[..., 0] > 110)] = 0   # 발밑에 남은 마젠타 섞인 그림자
    al = a[..., 3] > 0
    near = al & ndimage.binary_dilation(~al, iterations=2)
    tint = (c[..., 1] < 35) & (c[..., 0] - c[..., 1] > 15) & (c[..., 2] - c[..., 1] > 20)
    a[near & tint, :3] = [42, 34, 38]   # 마젠타가 섞인 테는 먹색으로
    al = a[..., 3] > 0
    lab, k = ndimage.label(ndimage.binary_dilation(al, iterations=1))
    if k > 1:
        sz = ndimage.sum(al, lab, range(1, k + 1)); a[~(np.isin(lab, [i + 1 for i, s in enumerate(sz) if s >= 0.04 * sz.max()]) & al)] = 0
    ys, xs = np.nonzero(a[..., 3])
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def cut(name):
    """줄은 고르게 나누고, 줄 안에서는 덩어리를 왼쪽부터 (Gemini가 칸을 늘 지키지는 않는다). 그려 넣은 격자선은 바탕으로 본다"""
    cols, rows, _, items, _ = SHEETS[name]
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{name}.png")).convert("RGB"))
    H, W = im.shape[:2]
    bg = is_bg(im)
    dark = (im.astype(int).max(axis=2) < 45)
    for y in range(H):   # 가로 격자선: 한 줄의 반 넘게 짙으면
        if dark[y].mean() > 0.85: bg[max(0, y - 2):y + 3] = True   # 거의 끝에서 끝까지 짙은 줄만
    for x in range(W):   # 세로 격자선
        if dark[:, x].mean() > 0.85: bg[:, max(0, x - 2):x + 3] = True
    fg = ndimage.binary_opening(~bg, iterations=2)
    meta = json.load(open(os.path.join(OUT, "realm.json"))) if os.path.exists(os.path.join(OUT, "realm.json")) else {}
    for r in range(rows):
        y0, y1 = int(r * H / rows), int((r + 1) * H / rows)
        mk = fg[y0:y1]
        lab, n = ndimage.label(ndimage.binary_dilation(mk, iterations=9))   # 방패 · 지팡이처럼 떨어진 조각도 몸과 한 덩어리로
        sz = ndimage.sum(mk, lab, range(1, n + 1))
        big = sorted(range(1, n + 1), key=lambda q: -sz[q - 1])[:cols]
        big.sort(key=lambda q: np.nonzero(lab == q)[1].min())
        for c, q in enumerate(big):
            nm, _, th = items[r * cols + c]
            keep = (lab == q) & mk
            ys, xs = np.nonzero(keep)
            crop = im[y0:y1][ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
            crop[~keep[ys.min():ys.max() + 1, xs.min():xs.max() + 1]] = [255, 0, 255]
            gw = max(4, int(round(crop.shape[1] * th / crop.shape[0])))
            a = RG.tidy(clean(snap(crop, gw, th)))
            Image.fromarray(a, "RGBA").save(os.path.join(OUT, f"{nm}.png"))
            meta[nm] = {"w": int(a.shape[1]), "h": int(a.shape[0])}
            print(nm, meta[nm])
    json.dump(meta, open(os.path.join(OUT, "realm.json"), "w"))


if __name__ == "__main__":
    {"gen": gen, "cut": cut}[sys.argv[1]](sys.argv[2])
