"""건물 그림체 맞추기: 지금 건물(game/tex/bld/kind)을 같은 격자·배치 그대로 두고, 캐릭터·나무와 같은 그림체(단순한 덩어리, 재질당 3~4단 명암, 차분한 색)로 다시 그리게 한다.
문·창·굴뚝 자리와 크기가 그대로라 게임의 배치(문 칸, 굴뚝 연기 CHIMNEY)를 고칠 필요가 없다.
지붕 칸(A 255, R = 명암 번호)은 원래 지붕 칸 그대로, 새 그림의 밝기 순서로 원래 명암 비율대로 번호를 다시 매긴다(목수가 고른 지붕 색·눈이 그대로 먹게).
  python restyle.py [이름…]     결과: tools/art_bld/restyle_work/<이름>.final.png (확인 뒤 game/tex/bld/kind 로 옮긴다)
Gemini 이미지 모델(GEMINI_API_KEY)
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
KIND = os.path.join(HERE, "..", "..", "game", "tex", "bld", "kind")
WORK = os.path.join(HERE, "restyle_work")
MAG = np.array([255, 0, 255], np.uint8)
ROOF_SHOW = ["#5a2a24", "#7a3a2c", "#9a4e36", "#b86a46"]   # 그리게 할 때 지붕을 칠해 보일 색 (붉은 기와)
LEAF = ["#34482a", "#4e6630", "#6a8238", "#8a9e4a"]
ASPECTS = {"1:1": 1.0, "5:4": 1.25, "4:3": 4 / 3, "3:2": 1.5, "16:9": 16 / 9, "21:9": 21 / 9, "4:5": 0.8, "3:4": 0.75, "2:3": 2 / 3, "9:16": 9 / 16}
WHAT = {"house_a": "a small cottage with plaster walls, timber beams, a tile roof, a chimney and flower boxes", "house_b": "a small wooden plank cottage with a tile roof, a chimney and shutters",
        "inn": "a two-storey village inn with plaster walls, timber frame, a tile roof and a chimney", "tavern": "a wide village tavern with a tile roof, a round gable window, a chimney and a hanging sign",
        "forge": "a blacksmith's forge of grey stone with a slate roof, a stone chimney and a furnace", "temple": "a small village temple with arched windows, a tile roof and a bell turret",
        "guild": "a log guild hall with a tile roof, a round gable window and a banner", "market": "a market hall with an open front, a striped awning and a tile roof"}
rgb = lambda h: np.array([int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)], np.uint8)


def color_of(a):
    """명암 번호 지붕을 보일 색으로 칠한 컬러 그림"""
    out = a.copy(); roof = a[..., 3] == 255
    R = np.stack([rgb(h) for h in ROOF_SHOW]); out[roof, :3] = R[np.clip(a[roof, 0], 0, 3)]
    out[..., 3] = np.where(a[..., 3] > 0, 255, 0)
    return out, roof


def back(c, a0, roof):
    """새 컬러 → 원래 지붕 칸은 밝기 순서로 명암 번호(원래 비율), 그 밖은 원래 색(A 254). 비었던 칸은 비우고, 원래 있던 칸이 비면 원래 칸으로"""
    out = np.zeros_like(a0)
    m0 = a0[..., 3] > 0
    mc = c[..., 3] > 0
    keep = m0 & mc
    out[keep, :3] = c[keep, :3]; out[keep, 3] = 254
    lost = m0 & ~mc
    out[lost] = a0[lost]                                       # 새 그림이 비운 칸은 원래 칸 (실루엣을 지킨다)
    rf = roof & mc
    if rf.any():
        L = c[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])
        lv0 = a0[roof, 0]
        frac = np.cumsum([np.mean(lv0 == k) for k in range(4)])[:3]
        cuts = np.quantile(L[rf], frac)
        out[rf, 0] = np.searchsorted(cuts, L[rf], side="right"); out[rf, 1] = 0; out[rf, 2] = 0; out[rf, 3] = 255
    out[roof & ~mc] = a0[roof & ~mc]
    return out


RED7 = ["#3c2024", "#62302e", "#874236", "#a4553f", "#a4553f", "#bc6e50", "#cf8a66"]   # art/house16.js MAT.red (게임이 지붕에 칠하는 7단 색표)


def back7(c, a0, roof):
    """새 컬러 → 지붕 칸은 재질 색표 7단 가운데 밝기가 가장 가까운 칸 번호(R 0~6, A 255). 지붕 자리라도 기와 색이 아닌 칸(굴뚝 돌 등)은 원래 색(A 254).
    4단으로 줄이면 기와 틈·밝은 면의 결이 뭉개져서 7단을 다 쓴다 (kinds.json tones: 7)"""
    import colorsys
    out = back(c, a0, roof)
    m = c[..., 3] > 0
    rf = roof & m
    L = c[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])
    RL = np.array([rgb(h).astype(float) @ np.array([0.3, 0.59, 0.11]) for h in RED7])
    hsv = {}
    for y, x in zip(*np.nonzero(rf)): hsv[(y, x)] = colorsys.rgb_to_hsv(*(c[y, x, :3] / 255.0))
    hs = np.array([h for h, sat, v in hsv.values() if sat > 0.25 and v > 0.3])
    rh = float(np.median(hs)) if len(hs) else 0.03   # 새 지붕의 주된 색상
    for (y, x), (hh, ss, vv) in hsv.items():
        dh = min(abs(hh - rh), 1 - abs(hh - rh))
        tile = (dh < 0.05 and ss > 0.2) or vv < 0.25   # 지붕 색상에 가까운 칸과 짙은 기와 틈만 기와 (창빛·회색 돌·나무 장식은 원래 색)
        if tile:
            out[y, x, 0] = int(np.argmin(np.abs(RL - L[y, x]))); out[y, x, 1] = 0; out[y, x, 2] = 0; out[y, x, 3] = 255
        else:
            out[y, x, :3] = c[y, x, :3]; out[y, x, 3] = 254
    return out


def pad(a):
    h, w = a.shape[:2]
    name = min(ASPECTS, key=lambda k: abs(np.log(ASPECTS[k] / (w / h)))); r = ASPECTS[name]
    W, H = (w, int(round(w / r))) if w / h > r else (int(round(h * r)), h); W, H = max(W, w), max(H, h)
    o = np.zeros((H, W, 4), np.uint8); ox, oy = (W - w) // 2, (H - h) // 2; o[oy:oy + h, ox:ox + w] = a
    return o, name, ox, oy


def magenta(a):
    return np.where(a[..., 3:4] > 0, a[..., :3], MAG).astype(np.uint8)


def restyle(name, char_ref, tree_ref):
    from google import genai
    from google.genai import types
    sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "artboard", "bld"))
    from bld_cut import snap
    a0 = np.array(Image.open(os.path.join(KIND, name + ".png")).convert("RGBA"))
    col, roof = color_of(a0)
    P, ar, ox, oy = pad(col); GH, GW = P.shape[:2]; up = max(4, min(9, 1400 // GW))
    files = []
    for tag, img in (("base", P), ("char", char_ref), ("tree", tree_ref)):
        f = os.path.join(WORK, f"{name}.{tag}.png"); Image.fromarray(magenta(img), "RGB").resize((img.shape[1] * up, img.shape[0] * up), Image.NEAREST).save(f); files.append(f)
    h, w = a0.shape[:2]
    prompt = (f"The first image is pixel art of {WHAT.get(name, 'a village building')} on a {GW}x{GH} pixel grid, enlarged {up}x (every {up}x{up} block is one pixel), on a pure magenta #FF00FF background. "
              f"The second image (a villager) and the third image (a tree) are from the SAME game at the SAME {up}x enlargement. The building looks out of place next to them: "
              "too many colors, busy wood-grain and roof-tile noise, harsh dark contrast and heavy saturation. "
              "Redraw the FIRST image in the art style of the villager and the tree: simple chunky readable shapes, only 3 or 4 tones per material, flat calm shading, "
              "warm slightly muted colors like the tree, a soft dark-brown outline around the silhouette and main parts only, roof tiles as a few clean rows (not noise), walls as clean planes with a few beams. "
              f"Keep EXACTLY the same {GW}x{GH} grid, the same silhouette, size and position, the same door, windows, chimney and roof shape in the same places. "
              "Light from the upper left, every block a solid square pixel, no anti-aliasing, no gradients, no blur. Keep the background pure flat magenta #FF00FF. No text. Output only the redrawn first image.")
    client = genai.Client()
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=open(f, "rb").read(), mime_type="image/png") for f in files] + [prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    raw = os.path.join(WORK, name + ".raw.png"); open(raw, "wb").write(pt.inline_data.data)
                    c = snap(np.array(Image.open(raw).convert("RGB")), GW, GH)[oy:oy + h, ox:ox + w]
                    Image.fromarray(c, "RGBA").save(os.path.join(WORK, name + ".color.png"))
                    Image.fromarray(back(c, a0, roof), "RGBA").save(os.path.join(WORK, name + ".final.png"))
                    print(name, "ok", flush=True); return True
        except Exception as ex:  # noqa: BLE001
            print(name, "retry", str(ex)[:160])
    print(name, "FAILED"); return False


if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "tower":   # 마탑·마차(game/tex/bld/tower): 명암 번호 없이 색 그대로, 실루엣은 원래대로
    KIND = os.path.join(HERE, "..", "..", "game", "tex", "bld", "tower")
    os.makedirs(WORK, exist_ok=True)
    TOWER = {"fire": "crimson roof, orange glowing windows, braziers", "frost": "icy pale blue roof with icicles, light blue glowing windows", "earth": "brown-ochre roof, amber windows, mossy boulders",
             "wind": "mint green roof with pennants and a weather vane", "verdant": "leaf green roof, ivy vines, green windows", "light": "cream and gold roof, golden windows, a sun emblem"}
    cr = np.array(Image.open(os.path.join(HERE, "ref_char.png")).convert("RGBA"))
    t = np.array(Image.open(os.path.join(HERE, "..", "..", "game", "tex", "props", "oak0.png")).convert("RGBA"))
    leaf = t[..., 3] == 255; t[leaf, :3] = np.stack([rgb(h) for h in LEAF])[np.clip(t[leaf, 0], 0, 3)]; t[..., 3] = np.where(t[..., 3] > 0, 255, 0)
    WAGON = {"cart_side": "a small horse-drawn covered cargo wagon seen from the side, one brown horse", "cart_front": "a small horse-drawn covered cargo wagon seen from the front with a CREAM WHITE canvas cover (keep it cream canvas, not wood), one brown horse in front",
             "cart_back": "a small horse-drawn covered cargo wagon seen from behind, one brown horse ahead", "coach_side": "a small horse-drawn passenger carriage painted DEEP RED-BROWN with yellow wheels (keep the red paint) seen from the side, one brown horse",
             "coach_front": "a small horse-drawn passenger carriage painted DEEP RED-BROWN with yellow wheels (keep the red paint) seen from the front, one brown horse in front", "coach_back": "a small horse-drawn passenger carriage seen from behind, one brown horse ahead"}
    for el in sys.argv[2:] or list(TOWER):
        if el in WAGON: n = el; WHAT[n] = WAGON[el]   # 마차도 같은 방식 (python restyle.py tower cart_side …)
        else: n = "tower_" + el; WHAT[n] = f"a tall round wizard tower of grey stone with a conical roof, {TOWER[el]}"
        a0 = np.array(Image.open(os.path.join(KIND, n + ".png")).convert("RGBA"))
        Image.fromarray(np.where(a0[..., 3:4] > 0, np.concatenate([a0[..., :3], np.full(a0.shape[:2] + (1,), 254, np.uint8)], -1), 0).astype(np.uint8), "RGBA").save(os.path.join(WORK, n + ".src.png"))
        KIND_SAVE = KIND
        globals()["KIND"] = os.path.join(WORK); os.replace(os.path.join(WORK, n + ".src.png"), os.path.join(WORK, n + ".png"))
        ok = restyle(n, cr, t)
        globals()["KIND"] = KIND_SAVE
        if ok:
            c = np.array(Image.open(os.path.join(WORK, n + ".color.png")).convert("RGBA")); m0 = a0[..., 3] > 0; mc = c[..., 3] > 0
            out = np.zeros_like(a0); out[m0 & mc] = c[m0 & mc]; out[m0 & ~mc] = a0[m0 & ~mc]; out[..., 3] = np.where(m0, 255, 0)
            Image.fromarray(out, "RGBA").save(os.path.join(WORK, n + ".final.png"))
    sys.exit(0)
if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "rebuild":   # 이미 받은 컬러 그림에서 다시 바꾸기 (생성 없이)
    import json
    km = os.path.join(KIND, "kinds.json"); meta = json.load(open(km))
    orig = os.path.join(HERE, "kind_v1")
    for n in sys.argv[2:] or ["house_a", "house_b", "inn", "tavern", "forge", "temple", "guild", "market"]:
        a0 = np.array(Image.open(os.path.join(orig, n + ".png")).convert("RGBA")); roof = a0[..., 3] == 255
        from scipy import ndimage as nd   # 예전 지붕 칸은 예전 기와 무늬를 따라 듬성듬성해서, 틈을 메운 덩어리를 지붕 영역으로 (새 기와 틈 줄이 원래 색으로 남지 않게)
        roof = nd.binary_closing(roof, iterations=3) & (a0[..., 3] > 0)   # 지붕 영역 후보. 실제 기와인지는 back7이 색으로 가린다
        c = np.array(Image.open(os.path.join(WORK, n + ".color.png")).convert("RGBA"))
        Image.fromarray(back7(c, a0, roof), "RGBA").save(os.path.join(KIND, n + ".png"))
        meta[n]["tones"] = 7; meta[n]["crisp"] = True
        print(n, "다시 바꿈")
    json.dump(meta, open(km, "w"), indent=0)
    sys.exit(0)
if __name__ == "__main__":
    os.makedirs(WORK, exist_ok=True)
    # 참고: 캐릭터(정면 서기 한 컷)와 나무(봄 색)
    cr = np.array(Image.open(os.path.join(HERE, "ref_char.png")).convert("RGBA"))
    t = np.array(Image.open(os.path.join(HERE, "..", "..", "game", "tex", "props", "oak0.png")).convert("RGBA"))
    leaf = t[..., 3] == 255; t[leaf, :3] = np.stack([rgb(h) for h in LEAF])[np.clip(t[leaf, 0], 0, 3)]; t[..., 3] = np.where(t[..., 3] > 0, 255, 0)
    for n in sys.argv[1:] or ["house_a", "house_b", "inn", "tavern", "forge", "temple", "guild", "market"]:
        restyle(n, cr, t)
