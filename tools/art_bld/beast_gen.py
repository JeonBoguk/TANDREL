"""들판 동물 · 마수 (시험판): Gemini로 한 마리당 네 칸(서기 · 걷기 · 예고 · 덮치기)을 한 장에 뽑아 사람과 같은 픽셀 밀도로 다듬는다.
기준 그림이 둘로 갈린다:
  - 들판 동물(field): 마을 풍경 B 시안 + 마을 사람. 살짝 귀여운 선, 따뜻한 색
  - 마수(army): B 시안(픽셀 다루는 법만) + 지금 마왕군 간부 · 마왕 원본(큰 그림). 어두운 갑옷 색, 거친 느낌
AI 티 빼기: 한 배율로 줄이고(서기 칸 높이 기준), 색을 적게(tidy), 바깥 한 칸은 먹색 외곽선.
  ART_WORK=<작업 폴더> ART_REF=<큰 기준 그림 폴더> python beast_gen.py gen|cut <이름>,  python beast_gen.py pub
결과: <작업 폴더>/out/<이름>.png (칸을 가로로 붙인 시트) + .json, pub이 game/tex/beast/로 옮기고 beast.json을 쓴다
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
WORK = os.environ.get("ART_WORK", os.path.join(HERE, "work_beast"))
REF = os.environ.get("ART_REF", WORK)
INK = (42, 34, 38)
FRAMES = ["stand", "move", "windup", "strike"]

# 이름: (갈래, 무엇, 서기 칸 높이(버퍼 픽셀, 사람 = 48), 걷기, 예고, 덮치기, 색 수)
BEASTS = {
    # 들판 동물: 살짝 귀엽게. 칸은 서기 · 움직임 · 예고 · 덮치기(겁 많은 짐승은 놀람 · 달아남)
    "f_rabbit": ("field", "a small brown wild rabbit with big simple dark eyes and long ears", 16, "hopping, body stretched mid-hop",
                 "sitting up alert, ears straight up", "dashing away fast, body stretched long", 12),
    "f_chicken": ("field", "a plump white farm chicken with a red comb and big simple dark eyes", 24, "walking, one foot lifted",
                  "pecking the ground, head down", "flapping its wings, startled", 16),
    "f_deer": ("field", "a slender brown deer with small antlers, a white tail and big simple dark eyes", 40, "walking, one front leg lifted",
               "head raised high, alert, ears turned", "leaping away, all legs stretched", 14),
    "f_boar": ("field", "a stocky brown wild boar with small white tusks, bristly back and small fierce eyes", 26, "trotting",
               "head lowered, pawing the ground, about to charge", "charging forward at full speed, head down", 14),
    "f_wolf": ("field", "a grey forest wolf with NARROW FIERCE amber eyes under a frowning brow (not big round eyes)", 30, "trotting, one front leg and the opposite back leg forward",
               "crouching low, head down, ready to pounce", "lunging forward with jaws open, legs stretched", 14),
    # 가축(docs/RANCH.md): 들판 동물 그림체. 칸은 서기 · 걷기 · 풀 뜯기 · 놀람 (게임 쪽 칸 차례는 같다)
    "l_cow": ("farm", "a gentle dairy cow with a big sturdy body, short curved horns, a pink muzzle, a cream coat with large brown patches and big simple dark eyes", 34,
              "walking slowly, one front leg lifted", "grazing, head lowered to the grass", "startled, head up, stepping back", 16),
    "l_sheep": ("farm", "a sheep with a big round fluffy cream-white wool coat, a black face, black ears and thin black legs, big simple dark eyes", 28,
                "walking, one front leg lifted", "grazing, head lowered to the grass", "startled, hopping sideways", 14),
    "l_sheep_shorn": ("farm", "a sheep with a black face, black ears and thin black legs, big simple dark eyes, right after its wool was SHORN OFF: the big fluffy wool cloud is completely GONE. The body is now SLIM and SMALL, about half as wide as before, a smooth narrow barrel shape of pale cream skin with only a thin short fuzz and a few short uneven clipping tufts. The thin legs look longer because the wool is gone. Same black face, ears and black legs, looking a bit surprised and chilly", 26,
                      "walking, one front leg lifted", "grazing, head lowered to the grass", "startled, hopping sideways", 14),
    "l_pig": ("farm", "a plump pink farm pig with a round snout, floppy ears, a curly tail and big simple dark eyes", 24,
              "trotting, one front leg lifted", "sniffing and rooting the ground with its snout, head down", "startled, squealing, jumping back", 12),
    # 새끼 (docs/RANCH.md 5): 어미 원본 그림을 기준으로 넣어 같은 색 · 무늬 · 선으로 (YOUNG_OF)
    "l_chick": ("farm", "a tiny round fluffy yellow baby chick with a small orange beak and big simple dark eyes", 14,
                "walking, one tiny foot lifted", "pecking the ground, head down", "startled, tiny wings flapping", 10),
    "l_calf": ("farm", "the BABY of this cow: a small calf with a big head, big eyes, short legs, no horns yet, the same cream coat with brown patches", 22,
               "walking, one front leg lifted", "sniffing the grass, head lowered", "startled, hopping back", 14),
    "l_lamb": ("farm", "the BABY of this sheep: a small lamb with a short curly cream wool coat, black face and thin black legs, big eyes", 18,
               "walking, one front leg lifted", "nibbling the grass, head lowered", "startled, bouncing sideways", 12),
    "l_piglet": ("farm", "the BABY of this pig: a tiny round pink piglet with a curly tail, floppy ears and big eyes", 16,
                 "trotting, one front leg lifted", "sniffing the ground, snout down", "startled, jumping back", 10),
    # 마수: 마왕군 그림체
    "b_wolf": ("army", "a demon wolf: lean and bigger than a normal wolf, dark ash-grey fur, a ridge of bone spikes along the spine, glowing red eyes",
               32, "running, legs stretched and gathered", "crouching low with hackles and spikes raised, snarling", "leaping forward in mid-air, jaws open, claws out", 16),
    "b_boar": ("army", "a demon boar: a huge armored boar with dark bristles, big curved bone tusks, cracked plates on its back and glowing red eyes", 34, "trotting heavily",
               "head lowered, pawing the ground, steam from the nostrils", "charging head-down at full speed, all legs off the ground", 16),
    "b_bat": ("army", "a demon bat: a large bat with torn leathery dark-purple wings, a fanged snout and glowing red eyes, always flying", 24, "flying with wings fully down",
              "wings pulled back, claws out, about to dive", "diving forward with wings folded back, claws reaching", 14),
    "b_spider": ("army", "a demon spider: a large dark spider with a spiky carapace, bone-white leg tips and a cluster of glowing red eyes", 24, "scuttling, legs alternating",
                 "rearing up on the back legs, front legs raised", "spitting a thick white web line forward", 14),
    "b_golem": ("army", "a demon stone golem: a hulking hunched giant built of dark rough rock plates, glowing lava cracks between the plates, a small head sunk between huge shoulders, long arms with huge stone fists",
                68, "a heavy stomping step, one foot lifted", "raising both huge fists high above its head", "smashing both fists down into the ground, cracks and dust", 28),
}


def refs_for(kind):
    from google.genai import types
    P = lambda b: types.Part.from_bytes(data=b, mime_type="image/png")
    style = open(os.path.join(ROOT, "docs", "art-direction", "B_scene.png"), "rb").read()
    if kind == "field":
        ch = Image.open(os.path.join(HERE, "ref_char.png")).convert("RGBA")
        ch = ch.resize((ch.width * 8, ch.height * 8), Image.NEAREST); bg = Image.new("RGBA", ch.size, (255, 0, 255, 255)); bg.alpha_composite(ch)
        import io; buf = io.BytesIO(); bg.convert("RGB").save(buf, "PNG")
        return [P(style), P(buf.getvalue())], ("The first image is the game's art style (a cozy village). The second image is a villager already in the game, to show the size of a person and the level of cuteness. "
                                               "Draw the animal in exactly this art style, as a cozy-game animal: soft rounded chunky body, slightly large head, short legs, warm soft colors, few details, simple shapes. "
                                               "It must look clearly cuter and simpler than a realistic animal, like animals in a cozy farming game, but NOT chibi and NOT a plush toy. Simple fur shading with 3 tones, no fur strands.")
    off = open(os.path.join(REF, "officers.png"), "rb").read()
    lord = open(os.path.join(REF, "realm.png"), "rb").read()
    return [P(style), P(off), P(lord)], ("The first image shows only how pixels are handled (crisp square pixels, dark outline, light from the upper left). "
                                         "The second and third images are the demon army already in the game (officers and the demon lord): match their art style, dark palette, outline weight and level of detail exactly, "
                                         "so the creature clearly belongs to this army. Menacing, not cute.")


# 같은 짐승의 다른 모습: 이 원본 그림을 기준으로 함께 넣어 같은 얼굴 · 몸 · 크기로 뽑는다
SAME_AS = {}
YOUNG_OF = {"l_calf": "l_cow", "l_lamb": "l_sheep", "l_piglet": "l_pig"}   # 새끼: 어미 원본을 기준으로   # 털 깎은 양은 기준 그림을 넣으면 몸까지 베껴 와서 글로만 맞춘다


def gen(name):
    from google import genai
    from google.genai import types
    kind, what, _, mv, wu, st, _ = BEASTS[name]
    refs, head = refs_for("field" if kind == "farm" else kind)
    if name in YOUNG_OF:
        refs = refs + [types.Part.from_bytes(data=open(os.path.join(WORK, "raw", f"{YOUNG_OF[name]}.png"), "rb").read(), mime_type="image/png")]
        head += " The last image is the ADULT of this animal already in the game: draw its BABY in exactly the same art style, colors, markings and outline, but small, round and young (big head, short legs). Do not copy the adult's body size."
    if name in SAME_AS:
        refs = refs + [types.Part.from_bytes(data=open(os.path.join(WORK, "raw", f"{SAME_AS[name]}.png"), "rb").read(), mime_type="image/png")]
        head += " The last image is this exact animal before: keep only its head, legs, outline style and the four poses; the body must change exactly as described (do NOT copy its body shape)."
    os.makedirs(os.path.join(WORK, "raw"), exist_ok=True)
    path = os.path.join(WORK, "raw", f"{name}.png")
    if os.path.exists(path):
        print("skip"); return
    prompt = (f"{head} The creature: {what}. Draw it as an animation sprite sheet of FOUR frames in ONE row, each frame in its own equal cell with wide empty space between: "
              + (f"1) standing at rest; 2) {mv}; 3) {wu}; 4) {st}. " if kind == "farm" else f"1) standing at rest; 2) {mv}; 3) WIND-UP: {wu}; 4) STRIKE: {st}. ") +
              "The SAME creature in every frame (same body, colors, proportions and size), side view facing RIGHT, seen slightly from above like a top-down action game, feet on one common ground line. "
              "Each pose must be clearly different. Pixel art: crisp small square pixels, dark outline, light from the upper left, a few flat tone steps per material, no soft gradients, no blur, no glow halos. "
              "Pure flat magenta #FF00FF background everywhere. ABSOLUTELY NO TEXT, NO LABELS, NO NUMBERS, no grid lines, no ground, no shadow. Output only the image.")
    client = genai.Client()
    for attempt in range(3):
        try:
            r = client.models.generate_content(model="gemini-nano-banana-3", contents=[*refs, prompt],
                                               config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="21:9")))
            for pt in r.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(path, "wb").write(pt.inline_data.data); print("ok", name); return
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])


def pieces(name, n=4):
    """몸으로 뗀다: 가까운 조각을 한 몸으로 묶고, 큰 몸 n개를 왼쪽부터"""
    im = np.array(Image.open(os.path.join(WORK, "raw", f"{name}.png")).convert("RGB"))
    H0 = im.shape[0]; dk = im.astype(int).max(axis=2) < 60
    mids = [y for y in range(int(H0 * 0.3), int(H0 * 0.7)) if dk[y].mean() > 0.9]
    if mids: im = im[:mids[0]]   # 같은 칸을 두 줄로 그려 오면 윗줄만 (가운데 격자선 위)
    im = im.copy(); dk = im.astype(int).max(axis=2) < 70; dc = dk.mean(axis=0)
    for x in range(3, im.shape[1] - 3):   # 몸을 가로지르는 세로 격자선: 옆 기둥 색으로 메운다
        if dc[x] > 0.45 and dc[x - 3] < 0.3 and dc[x + 3] < 0.3: im[:, x] = im[:, x - 3]
    dr = dk.mean(axis=1)
    for y in range(3, im.shape[0] - 3):
        if dr[y] > 0.45 and dr[y - 3] < 0.3 and dr[y + 3] < 0.3: im[y] = im[y - 3]
    bg = is_bg(im)
    dark = im.astype(int).max(axis=2) < 45
    nb = ~bg   # 그려 넣은 격자선: 끝에서 끝까지 바탕이 아닌 줄(몸은 칸을 가로지르지 않는다)
    rm, cm = nb.mean(axis=1), nb.mean(axis=0)
    thin = lambda m, i: m[i] > 0.85 and min(m[max(0, i - 5)], m[min(len(m) - 1, i + 5)]) < 0.5   # 가는 줄만 (넓은 몸통은 아니다)
    for y in range(im.shape[0]):
        if thin(rm, y): bg[max(0, y - 2):y + 3] = True
    for x in range(im.shape[1]):
        if thin(cm, x): bg[:, max(0, x - 2):x + 3] = True
    fg = ndimage.binary_opening(~bg, iterations=1)
    prof = fg.mean(axis=1); H1 = len(prof)
    gap = [y for y in range(int(H1 * 0.3), int(H1 * 0.7)) if prof[y] < 0.002]
    if gap and prof[:gap[0]].max() > 0.05 and prof[gap[-1]:].max() > 0.05:   # 격자선 없이 두 줄로 그려 오면 윗줄만
        fg[gap[len(gap) // 2]:] = False
    for x in range(fg.shape[1]):   # 남은 세로 격자선: 몸보다 훨씬 긴 가는 세로줄
        col = fg[:, x]
        if col.mean() > 0.55 and fg[:, max(0, x - 4)].mean() < 0.35 and fg[:, min(fg.shape[1] - 1, x + 4)].mean() < 0.35: fg[:, max(0, x - 1):x + 2] = False
    for it in (10, 6, 3, 1):
        lab, k = ndimage.label(ndimage.binary_dilation(fg, iterations=it))
        sz = ndimage.sum(fg, lab, range(1, k + 1))
        keep = [q for q in range(1, k + 1) if sz[q - 1] >= 0.08 * sz.max()]
        if len(keep) >= n: break
    ctr = {q: np.nonzero(lab == q) for q in keep}
    top = min(ctr[q][0].mean() for q in keep); hgt = np.median([np.ptp(ctr[q][0]) for q in keep])
    row = [q for q in keep if ctr[q][0].mean() < top + hgt * 0.6]   # 같은 칸을 두 줄로 그려 오면 맨 윗줄만
    keep = sorted(sorted(row, key=lambda q: -sz[q - 1])[:n], key=lambda q: ctr[q][1].min())
    out = []
    for q in keep:
        m = (lab == q) & fg
        ys, xs = np.nonzero(m)
        crop = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        crop[~m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]] = [255, 0, 255]
        out.append(crop)
    print(name, "몸", len(out))
    return out


def snap_keep(crop, gw, gh):
    """줄이기: 칸마다 가장 많은 색. 다만 눈(아주 짙은 점) · 부리 · 볏(진한 빨강 · 노랑)처럼 작은 표정 색이 칸의 1/6을 넘으면 그 색을 남긴다"""
    H, W = crop.shape[:2]
    out = np.zeros((gh, gw, 4), np.uint8)
    for j in range(gh):
        for i in range(gw):
            y0, y1, x0, x1 = int(j * H / gh), int((j + 1) * H / gh), int(i * W / gw), int((i + 1) * W / gw)
            blk = crop[y0:y1, x0:x1].reshape(-1, 3).astype(int)
            bg = is_bg(blk.reshape(-1, 1, 3)).ravel()
            if bg.mean() > 0.5: continue
            px = blk[~bg]; mx, mn = px.max(axis=1), px.min(axis=1)
            sat = (mx - mn) / np.maximum(1, mx)
            lum = px @ np.array([0.3, 0.59, 0.11])
            feat = ((mx < 50) | ((sat > 0.55) & (mx > 120)))
            src = px[feat] if feat.mean() > 1 / 6 else px
            q = src // 8 * 8
            v, c = np.unique(q, axis=0, return_counts=True)
            out[j, i, :3] = v[c.argmax()] + 4; out[j, i, 3] = 255
    return out


def ink(a):
    """바깥 한 칸을 먹색으로 (게임의 다른 그림처럼 굵은 외곽선)"""
    al = a[..., 3] > 0
    edge = al & ndimage.binary_dilation(~al, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
    c = a[..., :3].astype(int); mx, mn = c.max(axis=2), c.min(axis=2)
    r_, g_ = c[..., 0], c[..., 1]
    keep = ((mx - mn) / np.maximum(1, mx) > 0.5) & (mx > 140) & (r_ > g_ * 1.35)   # 부리 · 볏 · 발처럼 진한 빨강 · 주황은 테두리에 있어도 남긴다 (노란 병아리 몸은 외곽선이 된다)
    a = a.copy(); a[edge & ~keep, :3] = INK
    return a


def stamp_eyes(crop, a, k):
    """눈 살리기: 원본에서 몸 안에 갇힌 작은 짙은 덩어리(바탕에 닿지 않는 것)를 찾아, 줄인 그림의 그 자리에 먹색 점을 찍는다 (작은 새끼에서 눈이 뭉개지지 않게)"""
    bg = is_bg(crop); dark = (crop.astype(int).max(axis=2) < 80) & ~bg
    lab, n = ndimage.label(dark)
    touch = set(np.unique(lab[ndimage.binary_dilation(bg, iterations=2) & dark])) - {0}   # 외곽선 · 다리처럼 바탕에 닿는 것은 눈이 아니다
    H, W = a.shape[:2]; out = a.copy()
    for q in range(1, n + 1):
        if q in touch: continue
        ys, xs = np.nonzero(lab == q)
        if len(ys) < 6 or len(ys) > crop.shape[0] * crop.shape[1] * 0.01: continue
        y, x = int(ys.mean() / crop.shape[0] * H), int(xs.mean() / crop.shape[1] * W)
        if 0 <= y < H and 0 <= x < W and out[y, x, 3]: out[y, x, :3] = INK
    return out


def cut(name):
    kind, _, th, *_, ncol = BEASTS[name]
    ps = pieces(name)
    k = th / ps[0].shape[0]
    frames, imgs = [], []
    for fn, crop in zip(FRAMES, ps):
        h = max(4, int(round(crop.shape[0] * k))); w = max(4, int(round(crop.shape[1] * k)))
        a = RG.tidy(clean((snap_keep if kind in ("field", "farm") else snap)(crop, w, h)), k=ncol)
        a = ink(a)
        if kind == "farm": a = stamp_eyes(crop, a, k)
        ys, xs = np.nonzero(a[..., 3] > 0)
        frames.append({"name": fn, "w": int(a.shape[1]), "h": int(a.shape[0]), "ax": int(round(np.median(xs))), "ay": int(a.shape[0])}); imgs.append(a)
    Hs = max(f["h"] for f in frames); x = 0
    sheet = np.zeros((Hs, sum(f["w"] for f in frames) + 2 * len(frames), 4), np.uint8)
    for f, a in zip(frames, imgs):
        sheet[Hs - f["h"]:, x:x + f["w"]] = a; f["x"] = x; f["y"] = Hs - f["h"]; x += f["w"] + 2
    os.makedirs(os.path.join(WORK, "out"), exist_ok=True)
    Image.fromarray(sheet, "RGBA").save(os.path.join(WORK, "out", f"{name}.png"))
    json.dump({"frames": frames}, open(os.path.join(WORK, "out", f"{name}.json"), "w"))
    print(name, [(f["name"], f["w"], f["h"]) for f in frames])


# 털빛 바꾸기: 같은 시트의 몸 색만 다른 램프로(눈 · 볏 · 부리 · 외곽선은 그대로). 어두운 → 밝은 차례
VARIANTS = {
    "f_rabbit": [["#4a4650", "#6e6a74", "#96929a", "#bcb8be"],   # 잿빛
                 ["#8a7e70", "#b8ac9a", "#dcd2c0", "#f2ece0"],   # 흰
                 ["#2e2624", "#4a3e38", "#665850", "#84766a"],   # 검은 밤색
                 ["#8a6232", "#b08446", "#cca460", "#e2c282"]],  # 모래
    "f_chicken": [["#5a2e1c", "#844626", "#a8623a", "#c88452"],  # 갈색
                  ["#24222a", "#3a3640", "#544e5a", "#706a76"],  # 검정
                  ["#8a5a1c", "#b47e2c", "#d6a446", "#ecc66a"]], # 금빛
    # 가축: 한 벌이 램프 하나면 몸 색 전체, [[부위, 램프], …]면 부위마다 (소는 바탕 털 · 얼룩을 따로)
    "l_cow": [[["patch", ["#24222a", "#3a3640", "#4e4a54"]]],                                   # 검정 얼룩
              [["cream", ["#9a6a30", "#c08a44", "#d8a85c", "#e8c27a"]], ["patch", ["#6e4222", "#86542c"]]],   # 누렁
              [["patch", ["#40241c", "#562e22", "#6a3a2a"]]]],                                  # 짙은 밤색 얼룩
    "l_sheep": [["#5a5660", "#7e7a84", "#a8a4ac", "#c8c4ca"],   # 잿빛
                ["#5a3a26", "#7a5236", "#9a6c48", "#b8885e"]],  # 밤색
    "l_pig": [["#2e2a30", "#3e3a42", "#524c56", "#686270"],     # 검정
              ["#6a3a24", "#8a5030", "#a86a42", "#c4885a"]],    # 밤색
}
VARIANTS["l_sheep_shorn"] = VARIANTS["l_sheep"]
VARIANTS["l_calf"], VARIANTS["l_lamb"], VARIANTS["l_piglet"] = VARIANTS["l_cow"], VARIANTS["l_sheep"], VARIANTS["l_pig"]   # 새끼는 어미와 같은 차례의 털빛   # 털 깎은 양도 같은 차례의 털빛 (n번 양을 깎으면 n번 그림)


def body_mask(name, a, part=None):
    import colorsys
    c = a[..., :3].astype(float) / 255; al = a[..., 3] > 0
    hsv = np.array([[colorsys.rgb_to_hsv(*c[y, x]) for x in range(a.shape[1])] for y in range(a.shape[0])])
    h, s_, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    ink = (np.abs(a[..., :3].astype(int) - INK).sum(axis=2) < 30)
    if name == "f_chicken": m = (s_ < 0.3) & (v > 0.45)           # 흰 깃털 (볏 · 부리 · 발은 채도가 높다)
    elif name in ("l_cow", "l_calf") and part == "patch": m = (h > 10) & (h < 30) & (s_ > 0.45) & (v > 0.42) & (v < 0.68)   # 밤색 얼룩
    elif name in ("l_cow", "l_calf"): m = (h > 22) & (h < 52) & (s_ < 0.42) & (v > 0.68)   # 크림 바탕 털 (주둥이 분홍 · 뿔 회색은 빠진다)
    elif name.startswith("l_sheep") or name == "l_lamb": m = (h > 20) & (h < 56) & (v > 0.6)        # 크림 털 · 살 (얼굴 · 다리는 검다)
    elif name in ("l_pig", "l_piglet"): m = ((h > 340) | (h < 15)) & (s_ > 0.25) & (v > 0.5)  # 분홍 살 (콧구멍 · 귓속 짙은 색은 남긴다)
    else: m = (h > 10) & (h < 50) & (s_ > 0.15) & (v > 0.18)     # 밤색 털 (눈은 짙고 무채색)
    return m & al & ~ink


def recolor(name, a, ramp):
    if ramp and not isinstance(ramp[0], str):   # 부위마다
        for part, rp in ramp: a = recolor_part(name, a, rp, part)
        return a
    return recolor_part(name, a, ramp)


def recolor_part(name, a, ramp, part=None):
    m = body_mask(name, a, part)
    cols = sorted({tuple(a[y, x, :3]) for y, x in zip(*np.nonzero(m))}, key=lambda q: 0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2])
    R = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ramp]
    to = {}; L = lambda q: 0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2]; lo, hi = L(cols[0]), L(cols[-1])
    for q in cols:   # 밝기 비율로 (차례로 하면 튀는 한 점이 가장 짙은 색이 된다)
        t = (L(q) - lo) / max(1, hi - lo) * (len(R) - 1); i = min(len(R) - 2, int(t)); f = t - i
        to[q] = tuple(int(round(R[i][j] * (1 - f) + R[i + 1][j] * f)) for j in range(3))
    b = a.copy()
    for y, x in zip(*np.nonzero(m)): b[y, x, :3] = to[tuple(a[y, x, :3])]
    return b


def pub(_=None):
    """다 뗀 시트를 게임으로: game/tex/beast/{이름}.png + beast.json {이름: {f: [{x, y, w, h, ax, ay}…], v: 털빛 수}} (털빛은 {이름}_1.png …) (칸 차례: 서기 · 움직임 · 예고 · 덮치기)"""
    import shutil
    dst = os.path.join(ROOT, "game", "tex", "beast"); os.makedirs(dst, exist_ok=True)
    jp = os.path.join(dst, "beast.json")
    meta = json.load(open(jp)) if os.path.exists(jp) else {}   # 이 작업 폴더에 없는 짐승은 지금 게임 것을 그대로 둔다
    for name in BEASTS:
        src = os.path.join(WORK, "out", f"{name}.json")
        if not os.path.exists(src): continue
        shutil.copy(os.path.join(WORK, "out", f"{name}.png"), os.path.join(dst, f"{name}.png"))
        meta[name] = {"f": [{k: f[k] for k in ("x", "y", "w", "h", "ax", "ay")} for f in json.load(open(src))["frames"]], "v": 1 + len(VARIANTS.get(name, []))}
        base = np.array(Image.open(os.path.join(WORK, "out", f"{name}.png")).convert("RGBA"))
        for k, ramp in enumerate(VARIANTS.get(name, [])):
            Image.fromarray(recolor(name, base, ramp), "RGBA").save(os.path.join(dst, f"{name}_{k + 1}.png"))
    json.dump(meta, open(os.path.join(dst, "beast.json"), "w"), separators=(",", ":"))
    print("pub", list(meta))


if __name__ == "__main__":
    {"gen": gen, "cut": cut, "pub": pub}[sys.argv[1]](sys.argv[2] if len(sys.argv) > 2 else None)
