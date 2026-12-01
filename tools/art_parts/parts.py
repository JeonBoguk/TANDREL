"""인물 조각 묶음 1: 머리 모양·수염·옷을 Gemini flash로 한 장에 여섯씩 생성 → 떼기 → 색 등급 나누기 → 게임 데이터(game/parts32.js).

  python parts.py gen [view…]   시트 생성 (정면 먼저, 옆·뒤는 정면 시트를 참고로)
  python parts.py build         조각 떼기 + 미리보기 + game/parts32.js

조각은 기준색으로 생성한다(옷: 파랑, 머리: 갈색). 게임에서 명암 등급(0 가장 짙음 ~ 3 밝음)만 남겨 그 사람의 색 램프로 다시 칠한다.
금빛 단·단추·허리띠 같은 다른 색과 외곽선은 그대로 둔다.
"""
import colorsys
import json
import os
import sys
import time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # pilot.py(떼기·격자·외곽선)는 같은 폴더
import pilot as P  # noqa: E402

GAME = os.path.join(HERE, "..", "..", "game")
MODEL = "gemini-3.1-flash-image"
VIEWS = ["down", "right", "up"]
VIEW_WORD = {"down": "facing the viewer (front view)", "right": "facing right (strict side profile)", "up": "seen from behind (back view)"}
CW, CH, COLS, ROWS = 50, 56, 3, 2
SW, SH, UP = CW * COLS, CH * ROWS, 8
BLUE = "plain medium blue cloth (#4a6aa8)"
BROWN = "plain medium brown"

# 조각: (id, 종류, 설명). 종류 hair: 머리카락색으로 다시 칠함, cloth: 옷 색으로, beard: 머리카락색
ITEMS = {
    "short": ("hair", f"short tousled hair, {BROWN}"),
    "bob": ("hair", f"a chin-length straight bob with bangs, {BROWN}"),
    "long": ("hair", f"long straight hair falling past the shoulders, {BROWN}"),
    "spiky": ("hair", f"short spiky hair, {BROWN}"),
    "curly": ("hair", f"a big curly mop of hair, {BROWN}"),
    "bun": ("hair", f"hair tied up in a round bun on top of the head, {BROWN}"),
    "pony": ("hair", f"hair pulled back into a ponytail, {BROWN}"),
    "braid": ("hair", f"hair in one long braid hanging over one shoulder, {BROWN}"),
    "beard": ("beard", f"a long full beard and moustache reaching mid-chest, {BROWN}, no hair on the head"),
    "beard_short": ("beard", f"a short neatly trimmed beard and moustache, {BROWN}, no hair on the head"),
    # 얼굴: 민머리 그대로, 머리(얼굴)만 다시 그린다. 나이·성별에 따른 생김새. 피부색은 코드로 다시 칠한다
    "face_ym": ("face", "a young man's face: clear skin, straight eyebrows, a small straight nose, a calm mouth"),
    "face_yf": ("face", "a young woman's face: soft features, eyelashes, a small nose, light pink lips"),
    "face_mm": ("face", "a middle-aged man's face: stronger jaw, thicker eyebrows, a broader nose, faint lines beside the eyes"),
    "face_mf": ("face", "a middle-aged woman's face: soft jaw, defined eyebrows, faint laugh lines"),
    "face_om": ("face", "an old man's face: wrinkles on the forehead and around the eyes, drooping eyelids, sagging cheeks, a larger nose"),
    "face_of": ("face", "an old woman's face: wrinkles around the eyes and mouth, thin lips, soft sagging cheeks"),
    "shirt": ("cloth", f"a long-sleeved linen shirt with a small collar, tucked in, made of {BLUE}; sleeves reach the wrists"),
    "tunic": ("cloth", f"a long-sleeved tunic reaching the knees with a brown leather belt, made of {BLUE}"),
    "robe": ("cloth", f"a long robe reaching the ankles with wide sleeves, a dark sash at the waist and a thin gold trim at the hem and cuffs, made of {BLUE}"),
    "skirt": ("cloth", f"a long skirt from the waist to just above the ankles, made of {BLUE}; keep the grey shirt"),
    "apron": ("cloth", f"a work apron with a bib and a neck strap, from the chest down to the knees, made of {BLUE}; keep the grey shirt and trousers under it"),
    "vest": ("cloth", f"a sleeveless vest worn open over the grey shirt, made of {BLUE}, with two brass buttons"),
    "overalls": ("cloth", f"the bib and two shoulder straps of overalls over the grey shirt, made of {BLUE}, with brass buttons; upper body only, keep the trousers"),
}
SHEETS_FACE = [["face_ym", "face_yf", "face_mm", "face_mf", "face_om", "face_of"]]
SHEETS = [
    ["short", "bob", "long", "spiky", "curly", "bun"],
    ["pony", "braid", "beard", "beard_short", "shirt", "tunic"],
    ["robe", "skirt", "apron", "vest", "overalls", None],
]
KEEP = {"hair": (0, 34), "beard": (14, 40), "cloth": (15, 56), "face": (0, 24)}
KEEP_ITEM = {"overalls": (15, 37)}                                   # 멜빵은 가슴받이·끈만 (다리는 코드 바지가 걷는다)
# 다시 그린 시트: 옆모습에서 셔츠·튜닉을 정면 몸통으로 그려서, 엄격한 옆모습 지시로 그 둘만 다시 (뒤 시트가 앞 시트를 덮는다)
EXTRA = {"right": [["shirt", "tunic", None, None, None, None], ["beard_short", "vest", None, None, None, None], ["beard_short", "vest", None, None, None, None]]}
NOREF = {("right", 5)}   # 정면 참고 그림을 주면 정면으로 따라 그려 버리는 조각: 글 설명과 옆 마네킹만으로
STRICT = " The torso must stay a narrow strict side profile exactly like the mannequin: only ONE arm (the near arm) is visible, the chest faces right. Do not draw a front-facing torso."
ALIGN_ROWS = {"hair": (30, 56), "beard": (34, 56), "cloth": (0, 14), "face": (8, 24)}  # 얼굴은 머리 윤곽으로 맞춘다 (옆 시트에서 몸을 정면으로 그려 버리기도 한다)  # 조각이 건드리지 않는 줄로 위치를 맞춘다
COVERS = {"shirt", "tunic", "robe", "skirt"}                        # 마네킹 일부를 지울 수 있는 조각


def bald(view):
    a = np.frombuffer(open(os.path.join(HERE, f"bald_{view}.rgba"), "rb").read(), np.uint8).reshape(56, 40, 4)
    o = np.zeros((56, 42, 4), np.uint8); o[:, 1:41] = a
    return o


def sheet_base(view):
    s = np.zeros((SH, SW, 4), np.uint8)
    for r in range(ROWS):
        for c in range(COLS):
            s[r * CH:(r + 1) * CH, c * CW + 4:c * CW + 46] = bald(view)
    return P.to_magenta(s).resize((SW * UP, SH * UP), Image.NEAREST)


def raw_path(i, view):
    return os.path.join(HERE, "raw", f"sheet{i}_{view}.png")


def sheets_for(view):
    return SHEETS + EXTRA.get(view, [])


def gen(views):
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(HERE, "style_ref.png"), "rb").read()  # 그림체 기준: 스타일 보드의 B 시안
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    for view in views:
        sheet_base(view).save(os.path.join(HERE, f"base_{view}.png"))
        base = open(os.path.join(HERE, f"base_{view}.png"), "rb").read()
        for i, items in enumerate(sheets_for(view)):
            path = raw_path(i, view)
            if os.path.exists(path):
                print(view, i, "skip"); continue
            lst = "; ".join(f"{k + 1}) {ITEMS[x][1] if x else 'leave this one completely unchanged'}" for k, x in enumerate(items))
            contents = [types.Part.from_bytes(data=base, mime_type="image/png"), types.Part.from_bytes(data=style, mime_type="image/png")]
            ref = ""
            if view != "down" and (view, i) in NOREF:
                ref = STRICT
            elif view != "down":
                src = next(j for j, sh in enumerate(SHEETS) if any(x and x in sh for x in items))  # 같은 조각이 있는 정면 시트
                contents.append(types.Part.from_bytes(data=open(raw_path(src, "down"), "rb").read(), mime_type="image/png"))
                where = "the character wearing the same item in the third image" if i >= len(SHEETS) else "the character in the same grid position of the third image"
                ref = (f" Each character must get EXACTLY the same item as {where} (same shape, colors and details), only seen "
                       f"{VIEW_WORD[view]}." + (STRICT if i >= len(SHEETS) else ""))
            prompt = (f"The first image is a sheet of six identical pixel-art character mannequins {VIEW_WORD[view]} in a 3x2 grid on a 150x112 pixel grid, enlarged 8x (every 8x8 block is one pixel), on a pure magenta #FF00FF background. "
                      f"Dress each mannequin (numbered left to right, top row then bottom row) as follows: {lst}.{ref} "
                      "Only add the listed item. Keep each face, body, pose, size and grid position EXACTLY the same; do not turn the characters. "
                      "Keep the same pixel grid: every block stays a solid 8x8 square, no anti-aliasing, no gradients, dark outline around new shapes. "
                      "Keep the background pure flat magenta #FF00FF. Match the pixel-art rendering style of the second image (light from the upper left, three tones per material). Output only the edited sheet.")
            contents.append(prompt)
            t0, ok = time.time(), False
            for attempt in range(3):
                try:
                    r = client.models.generate_content(model=MODEL, contents=contents, config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
                    for pt in r.candidates[0].content.parts:
                        if pt.inline_data and pt.inline_data.data:
                            open(path, "wb").write(pt.inline_data.data); ok = True; break
                    if ok:
                        break
                except Exception as ex:  # noqa: BLE001
                    print(view, i, "retry", str(ex)[:160])
            print(view, i, "ok" if ok else "FAILED", f"{time.time() - t0:.0f}s", flush=True)


# ------------------------------------------------------------ 떼기·색 등급
def snap_sheet(path):
    gw, gh = P.GW, P.GH
    P.GW, P.GH = SW, SH
    try:
        return P.snap(path)
    finally:
        P.GW, P.GH = gw, gh


def tiles(sheet):
    return [np.ascontiguousarray(sheet[r * CH:(r + 1) * CH, c * CW + 4:c * CW + 46]) for r in range(ROWS) for c in range(COLS)]


def clear_features(lay, view):
    """얼굴 조각에서 눈·눈썹·입 띠의 뭉개진 어두운 칸을 그 줄의 피부색으로 지운다. 이목구비는 게임 코드가 또렷하게 다시 그린다.
    (얼굴 길이는 12×11칸이라 Gemini가 그린 눈·입이 칸 크기보다 작아 줄이면 뭉개진다.) 이마·볼의 주름, 코의 명암은 남긴다"""
    out = lay.copy()
    m = out[..., 3] > 0
    lum = out[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11])
    x0, x1 = (10, 24) if view == "down" else (11, 25)
    for y in range(15, 23):                                     # 판 y 15~22: 눈썹(16)·눈(17~19)·코(20)·입(21)
        row = [x for x in range(x0, x1) if m[y, x]]
        if not row:
            continue
        skin = np.median(lum[y, row])
        light = [x for x in row if lum[y, x] >= skin - 20]
        if not light:
            continue
        ref = out[y, light[len(light) // 2]].copy()
        for x in row:
            if lum[y, x] < skin - 45 and not (x in (x0, x1 - 1)):   # 얼굴 테두리(외곽선)는 두고 안쪽 어두운 칸만
                out[y, x] = ref
    return out


def classify(lay, kind):
    """칠할 칸(기준색 계열)을 명암 등급 0~3으로, 나머지는 원래 색 그대로"""
    m = lay[..., 3] > 0
    tone = np.full(m.shape, -1, int)
    hsv = np.zeros(m.shape + (3,))
    for y, x in zip(*np.nonzero(m)):
        hsv[y, x] = colorsys.rgb_to_hsv(*(lay[y, x, :3] / 255))
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    if kind == "cloth":
        # 파란 기준색 + 채도가 낮은 회색(파랑의 바랜 명암, 마네킹 속옷이 남은 소매)도 옷감으로. 외곽선(아주 어두움)·금빛·가죽은 그대로
        sel = m & (((h > 0.5) & (h < 0.78) & (s > 0.1)) | ((s < 0.16) & (v > 0.27) & (v < 0.93))) & (v > 0.2)
    elif kind == "face":
        sel = m & (h > 0.01) & (h < 0.12) & (s > 0.12) & (s < 0.62) & (v > 0.5)
    else:
        sel = m & (h > 0.02) & (h < 0.15) & (s > 0.18) & (v > 0.18) & (v < 0.97)
    if sel.any():
        q = np.quantile(v[sel], [0.2, 0.5, 0.8])
        tone[sel] = np.digitize(v[sel], q)          # 0~3
    return tone


def parts_view(view):
    base = bald(view)
    out = {}
    sheets = [(raw_path(i, view), items) for i, items in enumerate(sheets_for(view))]
    if view != "up":
        sheets.append((os.path.join(HERE, "raw", f"face_{view}.png"), SHEETS_FACE[0]))
    for p, items in sheets:
        if not os.path.exists(p):
            continue
        for k, t in enumerate(tiles(snap_sheet(p))):
            pid = items[k]
            if not pid or (view == "up" and ITEMS[pid][0] == "beard"):
                continue
            kind = ITEMS[pid][0]
            g, (score, dx, dy) = P.align(t, base, ALIGN_ROWS[kind])
            lay, er = P.extract(g, base, KEEP_ITEM.get(pid, KEEP[kind]))
            if kind == "face":
                lay = clear_features(lay, view)
            out[pid] = (lay, er if pid in COVERS else np.zeros(er.shape, bool), classify(lay, kind), (dx, dy, score))
    return out


SYM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def encode(lay, er, tone):
    """칸마다 한 글자: '.' 비움 · '0'~'3' 칠할 등급 · 'a'… 원래 색(팔레트) · 지울 칸은 따로"""
    pal, rows = [], []
    for y in range(lay.shape[0]):
        row = ""
        for x in range(lay.shape[1]):
            if lay[y, x, 3] == 0:
                row += "."
            elif tone[y, x] >= 0:
                row += str(tone[y, x])
            else:
                hx = "#%02x%02x%02x" % tuple(lay[y, x, :3])
                if hx not in pal:
                    pal.append(hx)
                row += SYM[pal.index(hx)] if pal.index(hx) < len(SYM) else "z"
        rows.append(row)
    erase = ["".join("x" if er[y, x] else "." for x in range(er.shape[1])) for y in range(er.shape[0])]
    return {"rows": rows, "pal": pal, "erase": erase if er.any() else None}


def build():
    data, report = {}, []
    previews = {}
    for view in VIEWS:
        parts = parts_view(view)
        for pid, (lay, er, tone, (dx, dy, score)) in parts.items():
            data.setdefault(pid, {"kind": ITEMS[pid][0], "views": {}})["views"][view] = encode(lay, er, tone)
            report.append(f"{view:5} {pid:12} 옮김 ({dx},{dy}) 겹침 {score:.2f} 칸 {(lay[..., 3] > 0).sum():3d} 칠할 칸 {(tone >= 0).sum():3d}")
            previews[(pid, view)] = P.outline(P.over(np.where(er[..., None], 0, bald(view)).astype(np.uint8), lay))
    # 미리보기: 조각마다 세 방향 (생성 기준색 그대로)
    K, ids = 4, list(ITEMS)
    sheet = Image.new("RGBA", (len(ids) * (42 * K + 6) + 10, 3 * (56 * K + 6) + 10), (226, 220, 204, 255))
    for c, pid in enumerate(ids):
        for r, view in enumerate(VIEWS):
            if (pid, view) in previews:
                sheet.alpha_composite(Image.fromarray(previews[(pid, view)], "RGBA").resize((42 * K, 56 * K), Image.NEAREST), (10 + c * (42 * K + 6), 10 + r * (56 * K + 6)))
    sheet.save(os.path.join(HERE, "parts_preview.png"))
    js = "/* 인물 조각 묶음 1 (artboard/parts/parts.py가 Gemini 시트에서 떼어 만든 것: 직접 고치지 말 것).\n" \
         " * 조각마다 방향별 42×56 칸(판 40×56 양옆 한 칸씩 더). '.' 비움, '0'~'3' 그 사람의 색 램프로 칠할 명암 등급, 글자는 pal의 원래 색. erase 'x'는 마네킹을 지울 칸 */\n"
    js += "(function (root) { root.PARTS32 = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "; })(typeof window !== \"undefined\" ? window : globalThis);\n"
    open(os.path.join(GAME, "parts32.js"), "w", encoding="utf-8").write(js)
    print("\n".join(report))
    print("parts32.js", len(js) // 1024, "KB")


if __name__ == "__main__":
    if sys.argv[1] == "gen":
        gen(sys.argv[2:] or VIEWS)
    else:
        build()
