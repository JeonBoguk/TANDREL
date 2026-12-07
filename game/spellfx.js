/* 마법 픽셀 효과 (docs/MAGIC_COMBOS.md 8장). 그림 재료는 pixelfx(MIT, Patch, vendor/pixelfx)의 효과, 그리는 칸마다 stylize로 게임 그림체(1px 도트·B 톤·외곽선)로 다시 찍는다.
 * 마법 하나 = pixelfx 효과 한두 개를 어디에(나 · 목표 · 날아감 · 돌진) 얼마나 빠르게 놓을지 적은 한 줄(LIST).
 * 다른 속성의 효과를 빌릴 때만 그 속성 색 램프(RAMP)로 다시 칠한다(paint). 새 마법은 한 줄 더하기, 맞는 효과가 없으면
 * pixelfx 스킬(.claude/skills/pixelfx)로 새 효과를 만든다.
 * 좌표: 버퍼의 실제 픽셀(타일 한 칸 = 32px). pixelfx 1px = 실제 1px = 인물 그림의 도트 한 칸. */
import { createFrame, clearFrame, createFx, composite } from "./vendor/pixelfx/src/core/index.js";

const RAMP = {   /* 어두움 → 밝음 */
  fire: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"],
  frost: ["#1a2a4a", "#24457a", "#2f6aa8", "#4a9ad0", "#7cc4ea", "#a8e0f6", "#d6f4ff", "#ffffff"],
  storm: ["#2a2440", "#4a4060", "#8a7a30", "#c9a830", "#f0d860", "#fff09a", "#fffbd6", "#ffffff"],
  earth: ["#2a1e14", "#3a2a1a", "#5a4026", "#7a5a34", "#a08050", "#c8a878", "#e8d6a8"],
  wind: ["#1f3a34", "#2f5a4a", "#4a8a6a", "#78b090", "#a8d8b8", "#d8f0e0", "#ffffff"],
  verdant: ["#14301c", "#1f4a28", "#2f6a34", "#4a9a40", "#6cbf5a", "#a8e080", "#e0ffc0"],
  light: ["#6a5020", "#a08040", "#d8b050", "#f0d070", "#fff0b0", "#fffbe0", "#ffffff"],
  shadow: ["#0c0814", "#1a1028", "#2e1a46", "#4a2a6a", "#6a4a90", "#9a7ac0", "#d8c8f0"],
};
/* 게임 그림체 맞춤(DESIGN.md 16px 규칙): pixelfx가 그린 것을 인물과 같은 도트 칸(DOT)으로 다시 찍고, 밝기만 보고 B 톤 세 톤 + 반짝임으로
 * 다시 칠한 뒤 짙은 선을 두른다. 빛 번짐(글로우)과 반투명은 버린다. [선, 그늘, 바탕, 밝음, 반짝임] */
const TONE = {
  fire: ["#3a1a10", "#a8462a", "#d8782e", "#f0b050", "#fbe4a8"],
  frost: ["#26303e", "#4a7c9c", "#86b2c6", "#c4dde0", "#f0f4ee"],
  storm: ["#2e2a30", "#8a7440", "#d6bc66", "#ece0a0", "#fbf6dc"],
  earth: ["#33241f", "#6a4b39", "#9c784e", "#caa674", "#e0caa0"],
  wind: ["#2c3c3a", "#6a867c", "#a8c0b0", "#d4e2d4", "#f0eee6"],
  verdant: ["#203a30", "#3e6840", "#71a05c", "#92ba70", "#c8dc9c"],
  light: ["#5a4428", "#b0944a", "#d6bc66", "#ece0a0", "#fffbe6"],
  shadow: ["#1a1420", "#3a2a46", "#5a4466", "#8a6a94", "#b494b8"],
};
const RGB = Object.fromEntries(Object.entries(TONE).map(([k, a]) => [k, a.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))]));
const SMOKY = { wind: 1, shadow: 1 };   /* 바람·어둠은 잿빛도 제 몸이다. 흙먼지는 납작한 덩어리가 되어 버린다(돌 조각만 남긴다) */
const CUT = { shadow: [0.12, 0.3, 0.5], light: [0.5, 0.72, 0.92], storm: [0.45, 0.68, 0.9], frost: [0.35, 0.6, 0.86] };   /* 밝기 → 톤 경계: 빛·번개는 거의 흰빛이라 위로 올려야 금빛이 산다 */
const DOT = 1;   /* 도트 한 칸 = 실제 1px: 인물 그림(32×48)과 같은 굵기. 2로 두면 효과만 투박해진다 */
const SIZE = 0.8;   /* pixelfx 효과는 우리 인물에 견주어 크다: 기본으로 0.8배 */
/** 효과 프레임(RGBA, w×h) → 도트 덩이 그림(out: ow×oh). B = 덩이 한 칸이 덮는 효과 픽셀 수 */
function stylize(d, w, h, B, el, out, ow, oh, cell, aw, ah) {
  const P = RGB[el] || RGB.light, [lo, mid, hi] = CUT[el] || [0.22, 0.5, 0.78];
  for (let cy = 0; cy < ah; cy++) for (let cx = 0; cx < aw; cx++) {
    const x0 = Math.floor(cx * B), x1 = Math.min(w, Math.floor((cx + 1) * B)), y0 = Math.floor(cy * B), y1 = Math.min(h, Math.floor((cy + 1) * B));
    let best = 0, lum = 0, sat = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4, a = d[i + 3]; if (a > best) { best = a; const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b); lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255; sat = mx ? (mx - Math.min(r, g, b)) / mx : 0; } }
    if (best >= 120 && sat < 0.18 && lum < 0.8 && !SMOKY[el]) best = 0;   /* 잿빛 연기는 버린다: 불·번개·빛·얼음은 연기 없이 깔끔하게 */
    cell[cy * aw + cx] = best < 120 ? 0 : lum < lo ? 1 : lum < mid ? 2 : lum < hi ? 3 : 4;
  }
  const o = out.data, on = (x, y) => x >= 0 && y >= 0 && x < aw && y < ah && cell[y * aw + x] > 0; o.fill(0);
  for (let cy = 0; cy < ah; cy++) for (let cx = 0; cx < aw; cx++) {
    let v = cell[cy * aw + cx]; if (!v) continue;
    let nb = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && on(cx + i, cy + j)) nb++;
    if (!nb) continue;   /* 외톨이 점은 버린다: 덩이로만 */
    if (nb >= 3) { if (!on(cx - 1, cy) || !on(cx, cy - 1)) v = Math.min(4, v + 1); else if (!on(cx + 1, cy) || !on(cx, cy + 1)) v = Math.max(1, v - 1); }   /* 빛은 왼쪽 위: 그쪽 가장자리는 밝게, 오른쪽 아래는 그늘 */
    const c = P[v];
    for (let j = 0; j < DOT; j++) for (let i = 0; i < DOT; i++) { const k = ((1 + cy * DOT + j) * ow + 1 + cx * DOT + i) * 4; o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 255; }
  }
  const L = P[0], fill = (xx, yy) => xx >= 0 && yy >= 0 && xx < ow && yy < oh && o[(yy * ow + xx) * 4 + 3] === 255;
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const k = (y * ow + x) * 4; if (o[k + 3]) continue;
    if (fill(x - 1, y) || fill(x + 1, y) || fill(x, y - 1) || fill(x, y + 1)) { o[k] = L[0]; o[k + 1] = L[1]; o[k + 2] = L[2]; o[k + 3] = 254; }   /* 선은 254로 표시해 선끼리 번지지 않게 */
  }
}
/* at: self(내 발밑) · target(목표 발밑) · fly(내 → 목표로 날아감, 고리 효과) · ahead(내 앞 d칸) · land(돌진해 닿는 곳, 내 앞 d칸)
 * speed: 재생 빠르기(pixelfx 효과는 2~5초짜리가 많아 싸움에선 빠르게), delay: 늦게 시작(초), paint: 이 속성 색으로 다시 칠하기 */
const S = (name, el, parts, tags) => ({ name, el, parts, tags: tags || [] });
const LIST = [
  /* 불꽃 */
  S("불씨 탄", "fire", [{ fx: "fire/fireball", at: "fly", fly: 0.45, speed: 1.4, size: 0.65 }, { fx: "explosions/small-explosion", at: "target", delay: 0.45, speed: 1.6, cut: 0.4, size: 0.5 }], ["일격"]),
  S("화염 화살", "fire", [{ fx: "ice/ice-lance", at: "fly", fly: 0.35, paint: true }, { fx: "impacts/hit-spark", at: "target", delay: 0.35, paint: true }], ["일격"]),
  S("불기둥", "fire", [{ fx: "fire/flame-pillar", at: "target", speed: 2.6, size: 0.5 }], ["광역"]),
  S("화염 폭풍", "fire", [{ fx: "fire/fire-tornado", at: "target", speed: 1.8, size: 0.65 }], ["광역"]),
  S("홍련 운석", "fire", [{ fx: "fire/meteor", at: "target", speed: 1.6, cut: 1.1, size: 0.55 }], ["광역"]),
  S("불꽃 질주", "fire", [{ fx: "arcane/blink-out", at: "self", speed: 1.6, paint: true }, { fx: "fire/fire-breath", at: "self", speed: 2, size: 0.65 }, { fx: "arcane/blink-in", at: "land", d: 3, delay: 0.3, speed: 1.6, paint: true }], ["대쉬", "광역"]),
  S("불의 장막", "fire", [{ fx: "fire/fire-ring", at: "self", speed: 1.6 }], ["방어"]),
  S("점화", "fire", [{ fx: "status/burning", at: "target", speed: 1 }], ["제어"]),
  /* 얼음 */
  S("서리 침", "frost", [{ fx: "ice/ice-lance", at: "fly", fly: 0.35 }, { fx: "ice/ice-shatter", at: "target", delay: 0.35, speed: 2 }], ["일격", "제어"]),
  S("얼음 파편", "frost", [{ fx: "ice/ice-spikes", at: "ahead", d: 0.5, speed: 1.8 }], ["광역"]),
  S("빙결", "frost", [{ fx: "ice/freeze", at: "target", speed: 1.5 }], ["제어", "광역"]),
  S("서리 고리", "frost", [{ fx: "ice/frost-nova", at: "self", speed: 1.6 }], ["광역", "제어"]),
  S("절대영도", "frost", [{ fx: "ice/blizzard-vortex", at: "target", speed: 1.6, size: 0.65 }], ["광역", "제어"]),
  S("빙판", "frost", [{ fx: "ice/snowflake-burst", at: "target", speed: 1.4 }, { fx: "water/ripples", at: "target", speed: 1.4, paint: true }], ["제어"]),
  S("얼음 갑옷", "frost", [{ fx: "ice/ice-crystal", at: "self", speed: 1.4 }], ["방어"]),
  S("고드름 감옥", "frost", [{ fx: "ice/icicle-fall", at: "target", speed: 1.6 }], ["제어"]),
  /* 번개 */
  S("정전기", "storm", [{ fx: "lightning/zap-hit", at: "target", speed: 1.4 }], ["일격"]),
  S("번개 창", "storm", [{ fx: "lightning/lightning-strike", at: "target", speed: 1.6, size: 0.6 }], ["일격"]),
  S("연쇄 번개", "storm", [{ fx: "lightning/chain-lightning", at: "self", speed: 1.6 }], ["광역"]),
  S("뇌우 소환", "storm", [{ fx: "lightning/storm-cloud", at: "target", speed: 1.4, size: 0.55 }], ["광역"]),
  S("천둥 심판", "storm", [{ fx: "lightning/thunderclap", at: "target", speed: 1.5, size: 0.6 }], ["광역", "일격"]),
  S("번개 걸음", "storm", [{ fx: "arcane/blink-out", at: "self", speed: 2.2, paint: true }, { fx: "arcane/blink-in", at: "land", d: 3.5, delay: 0.12, speed: 2.2, paint: true }, { fx: "lightning/zap-hit", at: "land", d: 3.5, delay: 0.15, speed: 1.6 }], ["대쉬"]),
  S("마비 사슬", "storm", [{ fx: "lightning/electrified", at: "target", speed: 1.2 }], ["제어"]),
  /* 대지 */
  S("자갈 탄", "earth", [{ fx: "nature/boulder", at: "self", speed: 1.8, cut: 1.2 }], ["일격"]),
  S("돌창", "earth", [{ fx: "nature/earth-spike", at: "target", speed: 1.8 }], ["일격", "제어"]),
  S("바위 방벽", "earth", [{ fx: "nature/earth-spike", at: "ahead", d: 1.2, speed: 1.6 }, { fx: "nature/earth-spike", at: "ahead", d: 1.2, side: -0.7, delay: 0.08, speed: 1.6 }, { fx: "nature/earth-spike", at: "ahead", d: 1.2, side: 0.7, delay: 0.16, speed: 1.6 }], ["방어"]),
  S("대지 분쇄", "earth", [{ fx: "nature/quake", at: "self", speed: 1.6 }], ["광역", "방어"]),
  S("태산 붕괴", "earth", [{ fx: "nature/quake", at: "target", speed: 1.4, size: 0.7 }, ...[-0.9, 0, 0.9].map((sd, i) => ({ fx: "nature/earth-spike", at: "target", side: sd, back: i === 1 ? -0.1 : 0.1, delay: 0.15 + i * 0.08, speed: 1.6, size: 0.9 }))], ["광역", "방어"]),   /* 흙먼지 덩어리 대신 땅 울림 + 바위 셋 */
  S("늪", "earth", [{ fx: "nature/toxic-puddle", at: "target", speed: 1, paint: true }], ["제어"]),
  S("땅 꺼짐", "earth", [{ fx: "water/whirlpool", at: "target", speed: 1.6, size: 0.5, tone: "earth" }], ["제어"]),   /* 흙이 소용돌이치며 꺼진다 */
  S("돌 피부", "earth", [{ fx: "impacts/shield-block", at: "self", speed: 1.2, paint: true }], ["방어"]),
  S("돌기둥 감옥", "earth", [-0.6, 0.6, -0.3, 0.3].map((sd, i) => ({ fx: "nature/earth-spike", at: "target", side: sd, back: i < 2 ? 0 : 0.15, delay: i * 0.07, speed: 1.8 })), ["제어"]),
  /* 바람 */
  S("바람결", "wind", [{ fx: "nature/leaf-storm", at: "self", speed: 1.6, paint: true }], ["방어"]),
  S("칼바람", "wind", [{ fx: "melee/double-slash", at: "target", speed: 1.4, paint: true }], ["일격"]),
  S("돌개바람", "wind", [{ fx: "nature/tornado", at: "self", speed: 1.6, size: 0.55 }], ["방어"]),
  S("질풍 파동", "wind", [{ fx: "ice/frost-nova", at: "self", speed: 1.8, paint: true }], ["광역", "제어"]),
  S("태풍의 눈", "wind", [{ fx: "nature/tornado", at: "target", speed: 1.1, size: 0.6 }, { fx: "nature/leaf-storm", at: "target", speed: 1.2, paint: true }], ["광역", "방어"]),
  S("질풍 걸음", "wind", [{ fx: "arcane/blink-out", at: "self", speed: 2, paint: true }, { fx: "arcane/blink-in", at: "land", d: 4, delay: 0.2, speed: 2, paint: true }], ["대쉬"]),
  S("회오리 도약", "wind", [{ fx: "nature/tornado", at: "self", speed: 2.4, size: 0.5 }, { fx: "arcane/blink-in", at: "land", d: 3, delay: 0.35, speed: 2, paint: true }], ["대쉬"]),
  S("순풍", "wind", [{ fx: "status/haste", at: "self", speed: 1, paint: true }], ["보조"]),
  /* 덩굴 */
  S("가시 싹", "verdant", [{ fx: "nature/thorns", at: "ahead", d: 0.5, speed: 1.8, size: 0.55 }], ["제어"]),
  S("채찍 덩굴", "verdant", [{ fx: "nature/vine-whip", at: "self", speed: 1.6 }], ["일격", "제어"]),
  S("휘감는 덩굴", "verdant", [{ fx: "nature/root-snare", at: "target", speed: 1.4 }], ["제어"]),
  S("가시밭 결계", "verdant", [{ fx: "nature/thorns", at: "ahead", d: 0.5, side: -0.5, speed: 1.4 }, { fx: "nature/thorns", at: "ahead", d: 0.5, side: 0.5, delay: 0.1, speed: 1.4 }], ["광역", "제어"]),
  S("세계수의 포옹", "verdant", [{ fx: "nature/root-snare", at: "target", speed: 1.2 }, { fx: "nature/healing-bloom", at: "self", delay: 0.2, speed: 1.4 }], ["제어", "회복"]),
  S("나무껍질", "verdant", [{ fx: "impacts/shield-block", at: "self", speed: 1.2, paint: true }, { fx: "nature/thorns", at: "self", speed: 1.6, cut: 1 }], ["방어"]),
  S("약초 숨결", "verdant", [{ fx: "nature/healing-bloom", at: "self", speed: 1.4 }], ["회복"]),
  S("꽃가루", "verdant", [{ fx: "weather/cherry-blossoms", at: "target", speed: 1.0, size: 0.3, cut: 1.5, tone: "light" }, { fx: "status/sleep", at: "target", delay: 0.3, speed: 1.2, size: 0.7, tone: "wind" }], ["제어"]),   /* 노란 꽃가루가 흩날리고 Z */
  /* 빛 */
  S("빛방울", "light", [{ fx: "nature/healing-bloom", at: "self", speed: 1.6, paint: true }], ["회복"]),
  S("섬광탄", "light", [{ fx: "holy/sunburst", at: "target", speed: 1.6, size: 0.65 }], ["제어", "회복"]),
  S("치유의 빛", "light", [{ fx: "holy/heal-aoe", at: "self", speed: 1.4, paint: true }], ["회복"]),
  S("성광의 축복", "light", [{ fx: "holy/blessing", at: "self", speed: 1.4 }], ["회복", "광역"]),
  S("새벽의 심판", "light", [{ fx: "holy/holy-pillar", at: "target", speed: 1.6, size: 0.4 }, { fx: "holy/smite", at: "target", delay: 0.2, speed: 1.6, size: 0.6 }], ["회복", "광역"]),
  S("빛의 방패", "light", [{ fx: "holy/divine-shield", at: "self", speed: 1.2 }], ["방어"]),
  S("빛살", "light", [{ fx: "arcane/blink-out", at: "self", speed: 2.4, paint: true }, { fx: "arcane/blink-in", at: "land", d: 4, delay: 0.12, speed: 2.4, paint: true }], ["대쉬"]),
  S("새벽 기도", "light", [{ fx: "holy/halo", at: "self", speed: 1 }, { fx: "holy/heal-aoe", at: "self", speed: 0.9, paint: true }], ["회복"]),
  S("정화", "light", [{ fx: "holy/feather-burst", at: "self", speed: 1.4 }], ["회복"]),
  /* 그림자 */
  S("어둠 침", "shadow", [{ fx: "projectiles/magic-missile", at: "self", speed: 1.8, paint: true }], ["일격"]),
  S("그림자 화살", "shadow", [{ fx: "ice/ice-lance", at: "fly", fly: 0.3, paint: true }, { fx: "shadow/dark-explosion", at: "target", delay: 0.3, speed: 2, cut: 0.55, size: 0.5 }], ["일격"]),
  S("그림자 걸음", "shadow", [{ fx: "arcane/blink-out", at: "self", speed: 2, paint: true }, { fx: "arcane/blink-in", at: "land", d: 3, delay: 0.2, speed: 2, paint: true }], ["대쉬"]),
  S("암흑 장막", "shadow", [{ fx: "shadow/shadow-tendrils", at: "self", speed: 1.6 }], ["대쉬", "광역"]),
  S("심연의 낫", "shadow", [{ fx: "melee/scythe-reap", at: "self", speed: 1.4, paint: true }], ["광역"]),
  S("그늘 건너기", "shadow", [{ fx: "arcane/portal", at: "self", speed: 2.2, paint: true }, { fx: "arcane/blink-in", at: "land", d: 5, delay: 0.4, speed: 2, paint: true }], ["대쉬"]),
  S("공포", "shadow", [{ fx: "shadow/grasping-hands", at: "target", speed: 1.4 }], ["제어"]),
  S("흐린 몸", "shadow", [{ fx: "shadow/shadow-flames", at: "self", speed: 1.2 }], ["방어"]),
];
const SPELLS = Object.fromEntries(LIST.map((s) => [s.name, s]));
const MODS = {};
const ready = Promise.all([...new Set(LIST.flatMap((s) => s.parts.map((p) => p.fx)))].map(async (id) => { try { MODS[id] = await import(`./vendor/pixelfx/src/fx/${id}.js`); } catch (e) { console.warn("spellfx: 효과를 못 불렀다", id, e); } }));

/** 효과 하나의 재생기: 제 프레임에 그려 작은 캔버스로 옮긴 뒤, 세상 좌표에 원점을 맞춰 붙인다 */
function player(part, el, o) {
  const mod = MODS[part.fx]; if (!mod) return null;
  const meta = mod.meta || {}, [w, h] = meta.size || [128, 128], [ox, oy] = meta.origin || [w / 2, h - 8], T = o.T || 32;
  const dx = o.tx - o.x, dy = o.ty - o.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, flip = dx < 0;
  const opts = { x: ox, y: oy, flip, seed: (o.seed || 1) + Math.round((part.delay || 0) * 97) };
  if (part.paint && RAMP[el]) opts.palette = RAMP[el];
  const B = DOT / (part.size || SIZE), k2 = DOT / B, aw = Math.ceil(w / B), ah = Math.ceil(h / B), ow = aw * DOT + 2, oh = ah * DOT + 2;
  const fx = createFx(mod, opts), frame = createFrame(w, h), raw = new Uint8ClampedArray(w * h * 4), cell = new Uint8Array(aw * ah);
  const cv = document.createElement("canvas"); cv.width = ow; cv.height = oh;
  const cx = cv.getContext("2d"), img = cx.createImageData(ow, oh);
  let t = -(part.delay || 0);
  const at = part.at || "target", side = (part.side || 0) * T, back = (part.back || 0) * T;
  const anchor = () => {
    if (at === "self") return [o.x, o.y];
    if (at === "ahead" || at === "land") { const d = (part.d || 1.5) * T; return [o.x + ux * d - uy * side, o.y + uy * d * 0.7 + ux * side * 0.5]; }
    if (at === "fly") { const k = Math.min(1, Math.max(0, t) / (part.fly || 0.4)); return [o.x + dx * k, o.y - T * 0.6 + dy * k]; }
    return [o.tx + side, o.ty + back];
  };
  const dur = (meta.duration || 1) / (part.speed || 1);
  return {
    update(dt) { t += dt; if (t > 0) fx.update(dt * (part.speed || 1)); if (part.cut && t >= part.cut) fx.stop(); },   /* cut: 긴 연기 꼬리를 끊고 0.3초에 걸쳐 사라지게 */
    done() { return at === "fly" ? t >= (part.fly || 0.4) : t >= dur || (part.cut && fx.done()); },
    draw(ctx, scale = 1) {
      if (t <= 0 || this.done()) return;
      clearFrame(frame); fx.draw(frame); composite(frame, raw, null, 0); stylize(raw, w, h, B, part.tone || el, img, ow, oh, cell, aw, ah); cx.putImageData(img, 0, 0);
      const [ax, ay] = anchor(), fx0 = (flip ? w - ox : ox) * k2;
      ctx.drawImage(cv, Math.round(ax - (fx0 + 1) * scale), Math.round(ay - (oy * k2 + 1) * scale), ow * scale, oh * scale);
    },
  };
}
/** 마법 하나를 튼다. o = { x, y: 시전자 발밑, tx, ty: 목표 발밑, seed, T }. 돌려받은 것을 update(dt) · draw(ctx) · done() */
function play(name, o) {
  const s = SPELLS[name]; if (!s) return null;
  const ps = s.parts.map((p) => player(p, s.el, o)).filter(Boolean);
  return { name, update(dt) { for (const p of ps) p.update(dt); }, draw(ctx, scale) { for (const p of ps) p.draw(ctx, scale); }, done() { return ps.every((p) => p.done()); } };
}
const SFX = { ready, play, SPELLS, RAMP, list: LIST.map((s) => s.name) };
(typeof window !== "undefined" ? window : globalThis).SFX = SFX;
export default SFX;
