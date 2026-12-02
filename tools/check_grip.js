// 일하는 자세에서 연장이 정말 손에 쥐어졌는지 픽셀로 잰다: 연장을 든 그림과 안 든 그림의 차이(= 연장 칸)가 주먹 덩어리마다 붙어 있어야 한다.
//   node tools/check_grip.js   (실패가 있으면 종료 코드 1)
global.window = globalThis;
const path = require("path"), G = path.join(__dirname, "..", "game");
require(path.join(G, "art16.js")); require(path.join(G, "mannequin32.js")); require(path.join(G, "parts32.js"));
const ART = globalThis.Art16, R = ART.RAMPS, MQ = globalThis.MQ32;
const PX = 24, PY = 24;   // art/person32.js와 같게
const base = { skin: R.skin.fair, hair: ["#4a3020", "#6a4830", "#8a6440"], hairStyle32: "short", eye: "#4a6a8a", shirt: ["#3a4a5a", "#56708a", "#7a96ae"], pants: ["#3a3026", "#5a4a3a", "#7a6650"], top: "shirt" };
const looks = { shirt: base, robe: { ...base, top: "robe" }, overalls: { ...base, over: "overalls" }, apron: { ...base, top: "tunic", over: "apron", apron: ["#8a7a5a", "#b0a07a", "#d0c49c"] } };
const TOOL = { till: ["hoe", "pitchfork"], ham: ["hammer", "axe"], stir: ["ladle"], sweep: ["broom"], raise: ["staff"] };
let bad = 0, n = 0;
for (const [m, tools] of Object.entries(TOOL)) for (const j of [0, 1, 2]) {   // 2: 사이 컷
  const key = m + j, W = MQ.work[key];
  if (!W || !W.grip) { console.log("✗", key, "막대 정보 없음"); bad++; continue; }
  // 주먹 덩어리 (8방향 이웃)
  const left = W.fist.map((p) => p.slice()), blobs = [];
  while (left.length) { const b = [left.pop()]; for (let i = 0; i < b.length; i++) for (let k = left.length - 1; k >= 0; k--) if (Math.abs(left[k][0] - b[i][0]) <= 1 && Math.abs(left[k][1] - b[i][1]) <= 1) b.push(left.splice(k, 1)[0]); blobs.push(b); }
  for (const t of tools) for (const [ln, L] of Object.entries(looks)) for (const dir of ["right", "left"]) {
    n++;
    const G3 = ["#00c000", "#00e000", "#00ff00"];   // 피부를 초록으로: 주먹 칸이 초록이면 손이 연장 위에 있다
    const a = ART.personFrame32({ ...L, skin: G3, prop: t }, dir, key), b = ART.personFrame32({ ...L, skin: G3, prop: null }, dir, key);
    const at = (x, y) => { const X = dir === "left" ? a.w - 1 - (x + PX) : x + PX, Y = y + PY; return Y * a.w + X; };
    const fistIdx = new Set(W.fist.map(([x, y]) => at(x, y)));
    const tool = new Set();
    for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i] && !fistIdx.has(i)) tool.add(i);
    const green = (v) => { const r = v & 255, g = (v >> 8) & 255, bl = (v >> 16) & 255; return g > r + 60 && g > bl + 60; };
    // 주먹 덩어리마다: 주먹 칸이나 그 바로 옆에 연장 칸이 둘 이상
    const res = blobs.map((bl) => { let c = 0; const seen = new Set(); for (const [x, y] of bl) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = at(x + dx, y + dy); if (tool.has(i) && !seen.has(i)) { seen.add(i); c++; } } return c; });
    // 연장이 주먹 위를 덮지 않았나 (주먹 칸이 연장 색이면 손이 연장 뒤에 묻힌 것)
    const M = MQ.views.right[key], covered = W.fist.filter(([x, y]) => /[0-3]/.test(M.rows[y][x]) && !green(a.px[at(x, y)])).length;   // 마네킹에서 피부인 주먹 칸만
    const ok = res.length && res.every((c) => c >= 2) && covered === 0;
    if (!ok) { bad++; console.log("✗", key, t, ln, dir, "주먹별 닿은 연장 칸", res, "주먹을 덮은 칸", covered); }
  }
}
// 걷기·달리기·서기: 든 연장이 그 컷의 손(초록 피부 주먹)에 닿아 있나. 뒷모습은 몸 뒤라 빼고, 왼쪽을 볼 땐 먼 손(몸 뒤)에 들려 손이 가린다
const WALK = [0, 1, 3, "h1", "h3", "rA", "rF1", "rB", "rF2"];
for (const t of ["sword", "hoe", "pitchfork", "hammer", "axe", "staff", "spear", "broom", "ladle"]) for (const dir of ["right", "left", "down"]) for (const f of WALK) {
  n++;
  const view = dir === "down" ? "down" : "right", G3 = ["#00c000", "#00e000", "#00ff00"], L = { ...base, skin: G3 };
  const a = ART.personFrame32({ ...L, prop: t }, dir, f), b = ART.personFrame32({ ...L, prop: null }, dir, f), h = MQ.hands[view][f];
  const green = (v) => { const r = v & 255, g = (v >> 8) & 255, bl = (v >> 16) & 255; return g > r + 60 && g > bl + 60; };
  const X0 = dir === "left" ? a.w - 1 - (h[0] + PX) : h[0] + PX, Y0 = h[1] + PY;
  let fist = 0, touch = 0;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = X0 + dx, y = Y0 + dy, i = y * a.w + x;
    if (green(b.px[i])) fist++;
    if (a.px[i] !== b.px[i] && !green(a.px[i])) { let nb = false; for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (green(a.px[(y + ey) * a.w + x + ex])) nb = true; if (nb || Math.abs(dx) + Math.abs(dy) <= 1) touch++; }
  }
  if (!(fist >= 2 && touch >= 2)) { bad++; console.log("✗ 들고 걷기", t, dir, f, "손 자리 주먹 칸", fist, "주먹에 닿은 연장 칸", touch); }
}
// 달리기(세 방향 4컷)와 줍기(옆모습 쪼그리기) 컷이 있고, 손 자리가 판 안에 있나
for (const v of ["down", "right", "up"]) for (const k of ["rA", "rF1", "rB", "rF2"]) {
  n++; const f = MQ.views[v][k], h = MQ.hands[v][k];
  if (!f || !h || h[0] < 0 || h[0] >= 40 || h[1] < 0 || h[1] >= 56) { bad++; console.log("✗ 달리기", v, k, "컷이나 손 자리가 없다"); }
}
for (const v of ["right", "down", "up"]) for (const k of ["crouch0", "crouch1"]) { n++; if (!MQ.views[v][k]) { bad++; console.log("✗ 줍기", v, k, "없음"); } }   // 줍기는 네 방향 (왼쪽은 오른쪽을 뒤집는다)
// 줍기는 무릎을 펴고 숙인다: 다리(허리 아래) 가장 넓은 줄이 서 있을 때보다 크게 넓지 않다 (쪼그리면 넓적다리가 옆으로 눕는다)
for (const k of ["crouch0", "crouch1"]) {
  n++;
  const w = (rows) => Math.max(...rows.slice(46, 56).map((r) => { const xs = [...r].map((c, i) => (c !== "." ? i : -1)).filter((i) => i >= 0); return xs.length ? xs[xs.length - 1] - xs[0] + 1 : 0; }));
  const ws = w(MQ.views.right[0].rows), wc = w(MQ.views.right[k].rows);
  if (wc > ws + 6) { bad++; console.log("✗ 줍기", k, "다리가 쪼그린 폭", wc, "(서 있을 때", ws + ")"); }
}
console.log(bad ? `실패 ${bad}/${n}` : `통과 ${n}/${n}: 모든 연장이 주먹을 지나가고, 달리기·줍기 컷이 다 있다`);
process.exit(bad ? 1 : 0);
