"""사람 걸음 · 달리기 · 일 자세를 전(왼쪽) · 후(오른쪽) 움직이는 그림으로 만든다.

    python tools/dot/people_gif.py <저장 폴더> [지금 art16.js] [새 art16.js]
기본: game/art16.js 와 tools/dot/out_people/art16.js. 컷 차례와 빠르기는 game/render.js(전)와 people_render_patch.py(후)에 맞춘다.
"""
import base64
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1])
OLD = sys.argv[2] if len(sys.argv) > 2 else ROOT / "game/art16.js"
NEW = sys.argv[3] if len(sys.argv) > 3 else ROOT / "tools/dot/out_people/art16.js"
GROUND, LINE, Z = (155, 149, 64), (122, 116, 48), 4

WALK_OLD, WALK_NEW = [1, "h1", 0, "h3", 3, "h3", 0, "h1"], [f"w{i}" for i in range(8)]
RUN_OLD, RUN_NEW = ["rA", "rF1", "rB", "rF2"], [f"r{i}" for i in range(8)]
SEQ = {
    "till": [("till0", 450), ("till2", 100), ("till1", 450), ("till2", 200)],
    "sweep": [("sweep0", 350), ("sweep2", 200), ("sweep1", 350), ("sweep2", 200)],
    "ham": [("ham0", 300), ("ham2", 50), ("ham1", 250), ("ham2", 100)],
    "stir": [("stir0", 350), ("stir2", 300), ("stir1", 350), ("stir2", 300)],
    "atk": [("atk0", 100), ("atk2", 100), ("atk1", 100), (0, 500)],
    "cast": [("cast0", 150), ("cast2", 150), ("cast1", 150), (0, 350)],
    "pick": [(0, 300), ("crouch1", 100), ("crouch0", 400), ("crouch1", 100)],
}
APRON = {"over": "apron", "apron": ["#8a7a5a", "#b0a07a", "#d0c49c"]}


def even(frames, ms):
    return [(f, ms) for f in frames]


WALK, RUN = (even(WALK_OLD, 100), even(WALK_NEW, 100)), (even(RUN_OLD, 80), even(RUN_NEW, 60))
# 이름: (한 컷 ms, 폭, [(방향, 모습, 전 차례, 후 차례)])
CLIPS = {
    "people_walk": (100, 48, [("down", {}, *WALK), ("right", {}, *WALK), ("up", {}, *WALK)]),
    "people_robe": (100, 48, [("down", {"top": "robe"}, *WALK), ("right", {"top": "robe"}, *WALK), ("up", {"top": "robe", "hairStyle32": "long"}, *WALK)]),
    "people_skirt_long": (100, 48, [("down", {"bottom": "skirt", "hairStyle32": "long"}, *WALK), ("right", {"bottom": "skirt", "hairStyle32": "pony", **APRON}, *WALK), ("up", {"bottom": "skirt", "hairStyle32": "braid"}, *WALK)]),
    "people_run": (20, 56, [("down", {}, *RUN), ("right", {}, *RUN), ("up", {}, *RUN)]),
    "people_till": (50, 88, [("right", {"prop": "hoe", "top": "tunic", "hat32": "straw"}, SEQ["till"], SEQ["till"])]),
    "people_sweep": (50, 88, [("right", {"prop": "broom", "bottom": "skirt", "hairStyle32": "bun", **APRON}, SEQ["sweep"], SEQ["sweep"])]),
    "people_ham": (50, 88, [("right", {"prop": "hammer", "short": 1, "beard": 1, **APRON}, SEQ["ham"], SEQ["ham"])]),
    "people_stir": (50, 88, [("right", {"prop": "ladle", "pot": True, "top": "tunic", "hat32": "chef", **APRON}, SEQ["stir"], SEQ["stir"])]),
    "people_fight": (50, 88, [("right", {"prop": "spear", "top": "tunic"}, SEQ["atk"], SEQ["atk"]), ("right", {"prop": "staff", "top": "robe", "hairStyle32": "long"}, SEQ["cast"], SEQ["cast"])]),
    "people_pick": (50, 48, [("down", {"bottom": "skirt"}, SEQ["pick"], SEQ["pick"]), ("right", {"top": "tunic"}, SEQ["pick"], SEQ["pick"]), ("up", {"bottom": "skirt", "hairStyle32": "pony"}, SEQ["pick"], SEQ["pick"])]),
}


def dump(art, rows):
    r = subprocess.run(["node", str(ROOT / "tools/dot/people_dump.js"), str(art), str(ROOT / "game")], input=json.dumps(rows).encode(), capture_output=True, check=True)
    j = json.loads(r.stdout)
    return [[Image.fromarray(np.frombuffer(base64.b64decode(b), np.uint8).reshape(j["h"], j["w"], 4).copy(), "RGBA") for b in row] for row in j["out"]]


def at(seq, t):
    t %= sum(ms for _, ms in seq)
    for i, (_, ms) in enumerate(seq):
        if t < ms:
            return i
        t -= ms


OUT.mkdir(parents=True, exist_ok=True)
for name, (step, cw, rows) in CLIPS.items():
    sides = [dump(art, [[d, [f for f, _ in r[k]], look] for d, look, *r in rows]) for k, art in enumerate((OLD, NEW))]
    lens = [sum(ms for _, ms in seq) for _, _, a, b in rows for seq in (a, b)]
    total = int(np.lcm.reduce(lens))
    ch = 78 if cw == 88 else 62
    frames = []
    for t in range(0, total, step):
        im = Image.new("RGB", (cw * len(rows) * 2 + 4, ch + 4), GROUND)
        im.paste(LINE, (0, ch, im.width, ch + 1))
        im.paste((240, 230, 205), (cw * len(rows), 0, cw * len(rows) + 4, im.height))
        for k in (0, 1):
            for i, r in enumerate(rows):
                s = sides[k][i][at(r[2 + k], t)]
                x0 = (s.width - cw) // 2
                s = s.crop((x0, s.height - ch, x0 + cw, s.height))
                im.paste(s, (k * (cw * len(rows) + 4) + i * cw, 0), s)
        frames.append(im.resize((im.width * Z, im.height * Z), Image.NEAREST))
    # 색이 256을 넘지 않으니 한 팔레트로 그대로 옮긴다 (번짐 없이)
    sheet = Image.new("RGB", (frames[0].width, frames[0].height * len(frames)))
    for i, f in enumerate(frames):
        sheet.paste(f, (0, i * f.height))
    pal = sheet.quantize(256, dither=Image.Dither.NONE)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    q[0].save(OUT / f"{name}.gif", save_all=True, append_images=q[1:], duration=step, loop=0, disposal=1)
    print(OUT / f"{name}.gif", len(q), "컷")
