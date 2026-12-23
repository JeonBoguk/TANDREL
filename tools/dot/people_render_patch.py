"""사람 걸음 · 달리기 8컷(art/person32.js의 w0~w7 · r0~r7)을 쓰도록 game/render.js를 바꾼다.

    python tools/dot/people_render_patch.py [읽을 render.js] [쓸 render.js]
기본: game/render.js → tools/dot/out_people/render.js. 찾는 글이 딱 한 번 나오지 않으면 아무것도 쓰지 않고 멈춘다.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "game/render.js"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "tools/dot/out_people/render.js"

EDITS = [
    # 컷 이름
    ('const WALK8 = [1, "h1", 0, "h3", 3, "h3", 0, "h1"];',
     'const WALK8 = ["w0", "w1", "w2", "w3", "w4", "w5", "w6", "w7"];   /* 디딤 · 눌림 · 지남 · 올라섬, 그리고 반대 발로 한 번 더 */'),
    ('const RUN4 = ["rA", "rF1", "rB", "rF2"];   // 달리기: 내딛기 A → 뜬 순간 → 내딛기 B → 뜬 순간   // 디딤A → 반걸음A → 서기 → 반걸음B → 디딤B → 반걸음B → 서기 → 반걸음A',
     'const RUN8 = ["r0", "r1", "r2", "r3", "r4", "r5", "r6", "r7"];   /* 디딤 · 눌림 · 밀기 · 뜸, 그리고 반대 발 */'),
    ('RUN4[HP.walkIdx % 4] : WALK8[HP.walkIdx % 8]) : 0;   // 연속 위상 걸음 8컷 · 달리기 4컷',
     'RUN8[HP.walkIdx % 8] : WALK8[HP.walkIdx % 8]) : 0;   // 연속 위상 걸음 8컷 · 달리기 8컷'),
    # 발 빠르기를 실제로 움직인 거리에 맞춘다 (느리게 걷는 사람이 종종거리거나 발이 미끄러지지 않게)
    ('const HP = humanPose({ t: this.t,',
     'const HP = humanPose({ wx: sx + (this.camQx || 0) / RES, wy: sy + (this.camQy || 0) / RES, t: this.t,'),
    ('if (moving) hm.walkP = (hm.walkP + dt * (running ? 12 : 10) * tempo) % 1000;',
     'if (o.wx !== undefined && dt > 0) { const v = hm.wx === undefined ? 0 : Math.min(8, Math.hypot(o.wx - hm.wx, o.wy - hm.wy) / TS / dt); hm.wx = o.wx; hm.wy = o.wy; hm.spd = moving ? (hm.spd ? hm.spd + (v - hm.spd) * Math.min(1, dt * 6) : v) : 0; }\n'
     '    const pace = hm.spd === undefined ? (running ? 16 : 10) : running ? clamp(hm.spd * 3, 13, 17) : clamp(hm.spd * 5.3, 7, 13);   /* 초당 컷: 한 바퀴(8컷)에 걷기 한 칸 반, 달리기 두 칸 반 */\n'
     '    if (moving) hm.walkP = (hm.walkP + dt * pace * tempo) % 1000;'),
]

raw = SRC.read_bytes().decode("utf-8")
crlf = "\r\n" in raw
text = raw.replace("\r\n", "\n")
for a, b in EDITS:
    n = text.count(a)
    if n != 1:
        sys.exit(f"render.js 짜임이 달라졌다: {n}번 나옴 → {a[:70]}")
    text = text.replace(a, b)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_bytes((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))
print("ok", OUT)
