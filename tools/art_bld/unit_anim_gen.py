"""유닛 움직임 시트 (docs/FIGHT_LAYOUT.md 9-1): 마왕군 한 식구의 서기 · 걷기 · 공격(들이기 → 치기 → 거두기) · 맞음을 한 장(두 줄)에.
지금 그 유닛 그림(game/tex/realm/{이름}.png)을 같은 인물 기준으로 주고 Gemini로 그린다.
흔들림 없이 이어 보이게:
  - 모든 칸을 한 배율로 줄인다 (서기 칸 높이를 목표 높이에 맞춘 배율 하나. 칸마다 따로 맞추면 몸 크기가 출렁인다)
  - 발끝으로 맞춘다: 칸마다 발밑 줄들의 가운데(ax)와 맨 아래(ay)를 적어 두고, 게임은 그 점을 발자리에 놓는다
움직임 규칙은 pixelcore에서 빌린다: 온 픽셀로만, 칸을 고르게 쥐었다 넘긴다.
  ART_WORK=<작업 폴더> python unit_anim_gen.py gen s_spear | cut s_spear | gif s_spear
결과: game/tex/realm/anim/{이름}.png (칸을 가로로 붙인 시트) + {이름}.json { frames: [{x, w, h, ax, ay}], anims: {이름: [[칸, 초]…]} }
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
import realm_gen as RG  # noqa: E402
from realm_roster_gen import clean  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_anim"))
SRC = os.path.join(ROOT, "game", "tex", "realm")
OUT = os.path.join(SRC, "anim")

# 칸: 두 줄 다섯 칸씩 (왼쪽 위부터). 이름, 설명
FRAMES = [("idle0", "IDLE: standing at rest"), ("idle1", "IDLE 2: the same stance, breathing in, chest and shoulders 1 pixel higher"),
          ("walk0", "WALK 1: stepping, front foot forward"), ("walk1", "WALK 2: feet passing under the body"), ("walk2", "WALK 3: stepping, back foot forward"),
          ("walk3", "WALK 4: feet passing under the body, other leg"), ("atk0", "ATTACK 1 WIND-UP: weapon pulled back, body coiled, weight on the back foot"),
          ("atk1", "ATTACK 2 STRIKE: full extension of the attack, weight on the front foot"), ("atk2", "ATTACK 3 RECOVER: pulling the weapon back to guard"),
          ("hurt", "HIT: flinching backwards from a blow, head turned away")]
# 유닛: (무엇, 서기 칸 높이, 걷기 설명, 공격 셋 설명(들이기 · 치기 · 거두기)). 칸 이름은 FRAMES 그대로, 설명만 유닛마다
UNITS = {
    "s_spear": ("a demon spear soldier with a long spear (thrust attack)", 52, None, None),
    "s_archer": ("a demon archer with a dark bow", 50, None, ("drawing the bowstring back to the cheek, arrow nocked", "releasing the arrow, bow arm extended, string snapping forward", "lowering the bow, reaching for the next arrow")),
    "s_shield": ("a demon soldier with a big tower shield and a short sword", 52, None, ("crouching behind the raised tower shield, sword held back", "bashing forward with the tower shield, stepping in hard", "pulling the shield back to guard")),
    "s_shaman": ("a demon shaman holding EXACTLY ONE bone staff in one hand (never a second staff, nothing standing beside him)", 54, None, ("raising the bone staff high, a small purple glow gathering", "thrusting the staff forward, a purple orb flying out of it", "lowering the staff, robe settling")),
}
# 간부 다섯: 공격 셋(들이기 · 치기 · 거두기)만 다르다
UNITS.update({
    "o_fire": ("a demon officer in black armor with glowing fire-orange cracks and a flaming sword", 92, "a heavy armored march",
               ("raising the flaming sword high over the shoulder, flames flaring", "a huge diagonal slash downward, a wide arc of fire", "lowering the sword, embers falling")),
    "o_frost": ("a demon officer in pale blue-grey ice-crusted armor with an icy halberd", 92, "a heavy armored march",
                ("lifting the icy halberd high with both hands", "slamming the halberd down, ice shards bursting from the ground", "pulling the halberd back up, frost mist")),
    "o_storm": ("a demon officer in dark armor crackling with yellow lightning, holding a lightning spear", 92, "a heavy armored march",
                ("pulling the lightning spear back to throw, sparks gathering", "thrusting the spear forward, a bolt of yellow lightning shooting out", "recovering the stance, lightning fading")),
    "o_shadow": ("a demon officer in a tattered black hooded cloak over armor, with twin curved daggers and purple smoke", 90, "a low stalking walk, cloak trailing",
                 ("crouching low with both daggers crossed, purple smoke gathering", "lunging forward with a double slash of both daggers, smoke trailing", "rising up, daggers held ready")),
    "o_wind": ("a lean demon officer in grey-green armor with a long curved scimitar and a flowing scarf", 90, "a light quick stride, scarf flowing",
               ("drawing the scimitar back for a sweep, scarf whipping", "a wide horizontal spinning sweep of the scimitar, wind streaks", "finishing the spin, blade lowered")),
})
LABEL_TOP = {"boss_lord": 0.16}   # 그리지 말라 해도 칸 위에 이름 글자를 써 온 시트: 칸 위쪽을 잘라 낸다
SKIP = {"o_fire": {7}}   # 불 간부: 들이기를 두 칸 그려 왔다
WALK_AS_IDLE = {"s_shaman", "o_storm"}   # 걷기 칸에서 지팡이 · 창이 사라지는 유닛
# 마왕: 칸 열을 따로 (게임의 기술 몸짓에 맞춘다: 들어올리기 · 돌진 베기 · 내려찍기 · 시전 둘 · 부르기 둘 · 무릎)
LORD_FRAMES = [("idle0", "IDLE: standing tall, both hands resting on the greatsword pommel in front of him"), ("idle1", "IDLE 2: the same, breathing in, cape moving slightly"),
               ("raise", "WIND-UP: lifting the greatsword high above his head with both hands"), ("charge", "CHARGING SLASH: lunging forward, greatsword swung low and wide"),
               ("slam", "SLAM: the greatsword smashed down into the ground in front of him, cracks"), ("cast0", "CAST 1: one hand raised, dark purple magic gathering in the palm, sword in the other hand"),
               ("cast1", "CAST 2: the hand thrust forward releasing a dark purple blast"), ("summon0", "SUMMON 1: both arms spread wide, dark aura rising from the ground"),
               ("summon1", "SUMMON 2: both arms raised high, dark smoke swirling around him"), ("kneel", "BROKEN: down on one knee, leaning on the planted sword, exhausted")]
UNITS["boss_lord"] = ("the demon lord: a towering knight in black spiked armor with huge curled horns, a red-lined tattered cape and a giant greatsword", 140, None, None, LORD_FRAMES)
# 움직임: [칸, 초]. 공격은 들이기를 길게 쥐고(예고) 치기는 짧게
ANIMS = {"idle": [["idle0", 0.5], ["idle1", 0.5]], "walk": [["walk0", 0.12], ["walk1", 0.12], ["walk2", 0.12], ["walk3", 0.12]],
         "atk": [["atk0", 0.35], ["atk1", 0.15], ["atk2", 0.25]], "hurt": [["hurt", 0.25]]}


def gen(name):
    from google import genai
    from google.genai import types
    what, _, walk, atk = UNITS[name][:4]
    fr = [list(f) for f in (UNITS[name][4] if len(UNITS[name]) > 4 else FRAMES)]
    if walk: fr[2][1] = f"WALK 1 of {walk}"; fr[3][1] = f"WALK 2 of {walk}"; fr[4][1] = f"WALK 3 of {walk}"; fr[5][1] = f"WALK 4 of {walk}"
    if name == "b_bat": fr[0][1] = "IDLE: hovering, wings up"; fr[1][1] = "IDLE 2: hovering, wings down"
    if atk: fr[6][1] = "ATTACK 1 WIND-UP: " + atk[0]; fr[7][1] = "ATTACK 2 STRIKE: " + atk[1]; fr[8][1] = "ATTACK 3 RECOVER: " + atk[2]
    client = genai.Client()
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    RD = os.environ.get("ART_REF")   # 원래 Gemini 그림에서 뗀 큰 기준 그림(작은 게임 그림을 주면 그 거친 칸을 그대로 따라 그린다)
    ref = open(os.path.join(RD, f"{name}.png") if RD else os.path.join(SRC, f"{name}.png"), "rb").read()
    refs = [types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=ref, mime_type="image/png")]
    atk = os.path.join(RD, f"{name}_atk.png") if RD else os.path.join(SRC, f"{name}_atk.png")
    if os.path.exists(atk): refs.append(types.Part.from_bytes(data=open(atk, "rb").read(), mime_type="image/png"))
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", f"{name}.png")
    if os.path.exists(path):
        print("skip"); return
    lst = "; ".join(f"{k + 1}) {d}" for k, (_, d) in enumerate(fr))
    prompt = ("The first image is a style reference only (colors and pixel handling). The second image (and the third, if given, its attack pose) is THE CHARACTER already in the game: "
              f"{what}. Draw exactly this same character (same body, armor, colors, weapon, proportions and size) as an animation sprite sheet of ten frames: "
              f"two rows of five frames, each frame in its own equal cell with empty space around it, in this order (left to right, top row first): {lst}. "
              "Every frame: same scale, same facing (turned three-quarters to the right like the reference), feet on the bottom line of the cell, the body in the middle of the cell. "
              "Frames must be consistent so they play as a smooth animation, but each pose must be CLEARLY different: walk frames swing the legs and arms wide, the wind-up pulls far back, the strike reaches far forward. "
              "Keep the weapon inside its own cell. Same fine pixel detail as the reference (small crisp pixels), dark outline, light from the upper left, a few flat tone steps. "
              "Pure flat magenta #FF00FF background everywhere. ABSOLUTELY NO TEXT, NO LABELS, NO LETTERS, NO NUMBERS, no grid lines, no ground, no shadow. Output only the image.")
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[*refs, prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="16:9")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok"); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def pieces(name):
    """칸 대신 몸으로 뗀다(Gemini가 5×2를 늘 지키지는 않는다: 6+4, 3줄…): 가까운 조각을 한 몸으로 묶고, 작은 티끌(글자 등, 가장 큰 몸의 4% 아래)은 버리고,
    몸의 세로 가운데로 줄을 나눠 위 줄부터 왼쪽부터 열 칸. 그려 넣은 격자선은 바탕으로 본다. 몸이 열 개보다 적으면(맞닿음) 묶는 폭을 줄여 다시"""
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{name}.png")).convert("RGB"))
    H, W = im.shape[:2]
    bg = is_bg(im)
    dark = (im.astype(int).max(axis=2) < 45)
    for y in range(H):
        if dark[y].mean() > 0.85: bg[max(0, y - 2):y + 3] = True
    for x in range(W):
        if dark[:, x].mean() > 0.85: bg[:, max(0, x - 2):x + 3] = True
    fg = ndimage.binary_opening(~bg, iterations=1)
    for it in (8, 5, 3, 1):
        lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=it))
        sz = ndimage.sum(fg, lab, range(1, n + 1))
        keep = [q for q in range(1, n + 1) if sz[q - 1] >= 0.04 * sz.max()]
        if len(keep) >= 10: break
    boxes = []
    for q in keep:
        ys, xs = np.nonzero((lab == q) & fg); boxes.append(((ys.min() + ys.max()) / 2, xs.min(), q, ys.max() - ys.min()))
    hmed = float(np.median([b[3] for b in boxes]))
    boxes.sort(key=lambda b: b[0]); rows = []
    for b in boxes:
        if rows and abs(b[0] - rows[-1][0][0]) < hmed * 0.5: rows[-1].append(b)
        else: rows.append([b])
    order = [b for r in rows for b in sorted(r, key=lambda b: b[1])][:10]
    out = []
    for k, (_, _, q, _) in enumerate(order):
        m = (lab == q) & fg
        ys, xs = np.nonzero(m)
        crop = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        crop[~m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]] = [255, 0, 255]
        out.append((FRAMES[k][0], crop))
    print(name, "몸", len(order), "줄", [len(r) for r in rows])
    return out


def pieces_cells(name):
    """칸으로 뗀다(두 줄 다섯 칸). 이어진 덩어리는 그 픽셀 대부분(8할)이 있는 칸 것으로: 칸 밖으로 뻗은 창끝도 제 몸을 따라간다.
    두 몸이 맞닿아 한 덩어리가 된 것만 칸 경계로 나눈다. 그려 넣은 격자선 · 글자는 바탕으로 본다"""
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{name}.png")).convert("RGB"))
    H, W = im.shape[:2]
    bg = is_bg(im)
    dark = (im.astype(int).max(axis=2) < 45)
    for y in range(H):
        if dark[y].mean() > 0.85: bg[max(0, y - 2):y + 3] = True
    for x in range(W):
        if dark[:, x].mean() > 0.85: bg[:, max(0, x - 2):x + 3] = True
    fg = ndimage.binary_opening(~bg, iterations=1)
    cell = np.zeros((H, W), np.int16)
    for r in range(2):
        for c in range(5): cell[int(r * H / 2):int((r + 1) * H / 2), int(c * W / 5):int((c + 1) * W / 5)] = r * 5 + c
    lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
    own = np.full((H, W), -1, np.int16)
    for q in range(1, n + 1):
        m = lab == q; cnt = np.bincount(cell[m], minlength=10)
        if cnt.sum() < 30: continue   # 티끌
        k = int(cnt.argmax())
        if cnt[k] >= 0.8 * cnt.sum(): own[m] = k
        else: own[m] = cell[m]
    out = []
    for k in range(10):
        m = own == k
        if m.sum() < 200: print(FRAMES[k][0], "빈 칸"); continue
        ys, xs = np.nonzero(m)
        crop = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        crop[~m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]] = [255, 0, 255]
        out.append((FRAMES[k][0], crop))
    return out


def pieces_lines(name):
    """그려 온 검은 칸 선으로 뗀다(Gemini가 칸 수를 줄마다 다르게 그려도: 6+4, 5+5): 가로 선으로 줄을, 줄 안의 세로 선으로 칸을 나누고
    칸마다 가장 큰 몸 + 그 곁(몸 상자 안팎 20%)의 조각(떨어진 마법 구슬 등). 옆 칸에서 넘어온 지팡이 끝은 몸 상자 밖이라 버린다"""
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{name}.png")).convert("RGB"))
    H, W = im.shape[:2]
    c = im.astype(int); nbg = ~is_bg(im)
    col = nbg & (c[..., 1] < 30) & (np.abs(c[..., 0] - c[..., 2]) < 45)   # 칸 선 색: 짙은 자주 · 검정 (초록이 거의 없고 빨강 ≈ 파랑)
    def runs(frac, thr, thin=99):
        out, i = [], 0
        while i < len(frac):
            if frac[i] > thr:
                j = i
                while j < len(frac) and frac[j] > thr: j += 1
                if j - i <= thin: out.append((i + j) // 2)
                i = j
            else: i += 1
        return out
    def lines(c_frac, n_frac, size, gap):
        """후보 선(선 색 7할 · 바탕 아님 9할의 가는 줄)에서 칸이 너무 좁아지는 선은 버린다(몸 · 지팡이가 선처럼 보인 것)"""
        def pick(cand):
            keep = [0]
            for x in sorted(set(cand)):
                if x - keep[-1] >= gap: keep.append(x)
            if size - keep[-1] < gap and len(keep) > 1: keep.pop()
            return keep + [size]
        k = pick(runs(c_frac, 0.7))   # 선 색으로 먼저, 너무 적으면 바탕 아닌 가는 줄을 보탠다(짙은 칼 · 지팡이도 가는 줄이라 뒤로)
        return k if len(k) - 1 >= 4 or size < 2000 and len(k) - 1 >= size // 400 else pick(runs(c_frac, 0.7) + runs(n_frac, 0.9, 6))
    ys = lines(col.mean(axis=1), nbg.mean(axis=1), H, H * 0.2)
    bands = [(ys[i], ys[i + 1]) for i in range(len(ys) - 1)]
    need = 10 + len(SKIP.get(name, ()))
    cols_of = {bd: lines(col[bd[0] + 4:bd[1] - 4].mean(axis=0), nbg[bd[0] + 4:bd[1] - 4].mean(axis=0), W, W * 0.11) for bd in bands}
    while sum(len(v) - 1 for v in cols_of.values()) < need:   # 선이 빠져 두 몸이 한 칸에 들었다: 가장 넓은 칸을 반으로
        bd, i = max(((bd, i) for bd, v in cols_of.items() for i in range(len(v) - 1)), key=lambda q: cols_of[q[0]][q[1] + 1] - cols_of[q[0]][q[1]])
        v = cols_of[bd]; v.insert(i + 1, (v[i] + v[i + 1]) // 2)
    out = []
    for y0, y1 in bands:
        xs = cols_of[(y0, y1)]
        for i in range(len(xs) - 1):
            x0, x1 = xs[i], xs[i + 1]
            if x1 - x0 < W * 0.06: continue
            cell = im[y0 + 7:y1 - 7, x0 + 7:x1 - 7].copy()
            if name in LABEL_TOP:   # 글자(흰 바탕 · 검은 테)만 지운다: 칸 위쪽에서 흰 점과 그 둘레 2칸의 짙은 점
                band = int(cell.shape[0] * LABEL_TOP[name]); top = cell[:band].astype(int)
                white = top.min(axis=2) > 170; dark = top.max(axis=2) < 70
                kill = ndimage.binary_dilation(white, iterations=2) & (white | dark)
                cell[:band][kill] = [255, 0, 255]
            fg = ~is_bg(cell)   # 칸 선은 안쪽으로 4칸 들여 잘라 이미 빠졌다
            fg = ndimage.binary_opening(fg, iterations=1)
            lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=1), structure=np.ones((3, 3)))
            if not n: continue
            sz = ndimage.sum(fg, lab, range(1, n + 1)); big = int(np.argmax(sz)) + 1
            by, bx = np.nonzero(lab == big); bh, bw = np.ptp(by) + 1, np.ptp(bx) + 1
            keep = lab == big
            for q in range(1, n + 1):
                if q == big or sz[q - 1] < 12: continue
                qy, qx = np.nonzero(lab == q)
                px = cell[lab == q].astype(int); mx, mn = px.max(axis=1), px.min(axis=1)
                fx = ((mx - mn) / np.maximum(1, mx) > 0.45) & (mx > 120)   # 마법 구슬 · 불꽃처럼 진한 색 조각만 (옆 칸 지팡이 · 칸 선 조각은 버린다)
                if fx.mean() > 0.3 and qx.min() >= bx.min() - bw * 0.6 and qx.max() <= bx.max() + bw * 0.6: keep |= lab == q
            m = keep & fg
            yy, xx = np.nonzero(m)
            crop = cell[yy.min():yy.max() + 1, xx.min():xx.max() + 1].copy()
            crop[~m[yy.min():yy.max() + 1, xx.min():xx.max() + 1]] = [255, 0, 255]
            out.append(crop)
    print(name, "칸", len(out), "줄", len(bands))
    FR = UNITS[name][4] if len(UNITS[name]) > 4 else FRAMES
    if name in SKIP: out = [c for k, c in enumerate(out) if k not in SKIP[name]]   # 칸을 하나 더 그려 온 시트: 남는 칸을 뺀다
    return [(FR[k][0], c) for k, c in enumerate(out[:10])]


def feet(a):
    """발자리: 맨 아래 줄(ay)과 몸통 가운데(ax). 몸통 = 높이 35~70% 줄들의 불투명 칸 가운데값.
    발밑으로 재면 땅에 짚은 창대 · 뻗은 무기에 끌려 몸이 좌우로 튄다"""
    al = a[..., 3] > 0
    ys, xs = np.nonzero(al)
    h = a.shape[0]; mid = (ys >= h * 0.35) & (ys <= h * 0.7)
    return int(round(np.median(xs[mid]))), h


def cut(name):
    th = UNITS[name][1]
    ps = pieces_lines(name)
    base = dict(ps).get("idle0")
    k = th / base.shape[0]   # 한 배율
    frames, imgs = [], []
    for fn, crop in ps:
        h = max(4, int(round(crop.shape[0] * k))); w = max(4, int(round(crop.shape[1] * k)))
        a = RG.tidy(clean(snap(crop, w, h)))
        ax, ay = feet(a)
        imgs.append(a); frames.append({"name": fn, "w": int(a.shape[1]), "h": int(a.shape[0]), "ax": ax, "ay": ay})
    Hs = max(f["h"] for f in frames); x = 0
    sheet = np.zeros((Hs, sum(f["w"] for f in frames) + 2 * len(frames), 4), np.uint8)
    for f, a in zip(frames, imgs):
        sheet[Hs - f["h"]:, x:x + f["w"]] = a; f["x"] = x; f["y"] = Hs - f["h"]; x += f["w"] + 2
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(sheet, "RGBA").save(os.path.join(OUT, f"{name}.png"))
    anims = dict(ANIMS)
    if name in WALK_AS_IDLE: anims["walk"] = [["idle0", 0.25], ["idle1", 0.25]]   # 걷기 칸에서 무기가 사라져 깜빡인다: 걸을 때도 서기 칸으로
    if name == "boss_lord": anims = {"idle": [["idle0", 0.6], ["idle1", 0.6]]}   # 걷기 칸엔 둘째 지팡이가 없어 깜빡인다: 걸을 때도 서기 칸으로
    json.dump({"frames": frames, "anims": anims}, open(os.path.join(OUT, f"{name}.json"), "w"))
    print(name, [(f["name"], f["w"], f["h"], f["ax"]) for f in frames])


def gif(name, scale=4):
    """미리보기: 서기 → 걷기 두 바퀴 → 공격 → 맞음을 발자리를 맞춰 이어 붙인 GIF"""
    m = json.load(open(os.path.join(OUT, f"{name}.json"))); sh = Image.open(os.path.join(OUT, f"{name}.png")).convert("RGBA")
    F = {f["name"]: f for f in m["frames"]}
    seq = m["anims"]["idle"] * 2 + m["anims"]["walk"] * 2 + m["anims"]["atk"] + m["anims"]["idle"] + m["anims"]["hurt"] + m["anims"]["idle"]
    W = max(f["w"] for f in m["frames"]) * 2 + 8; H = max(f["h"] for f in m["frames"]) + 8; cx = W // 2
    out, durs = [], []
    for fn, t in seq:
        f = F[fn]; c = Image.new("RGBA", (W, H), (110, 92, 84, 255))
        c.alpha_composite(sh.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])), (cx - f["ax"], H - 4 - f["ay"]))
        out.append(c.resize((W * scale, H * scale), Image.NEAREST).convert("P", palette=Image.ADAPTIVE)); durs.append(int(t * 1000))
    p = os.path.join(WORK, f"{name}.gif"); out[0].save(p, save_all=True, append_images=out[1:], duration=durs, loop=0, disposal=2)
    print(p)


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "gif": gif}[sys.argv[1]](sys.argv[2])
