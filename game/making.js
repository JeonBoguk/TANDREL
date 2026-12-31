/* 손으로 만들기 (docs/HANDS_ON.md 2): 도구 · 가구 · 음식 · 약 · 일터 설비를 그 자리에서 손으로 만든다.
 * 차례(how)는 제작법(content.js)과 설비 표(game.js GEAR)에 적는다: "tap.stone:3 bind:3" = 종류.재질:횟수.
 *   tap 두드리기 · line 선 따라 자르기 · weave 엮기(bind 묶기) · beat 찧기 · roast 굽기(roast.iron 달구기) · boil 끓이기
 *   sew 꿰매기 · hone 숫돌에 갈기 · flow 마력의 흐름 맞추기 · cast 시전하기 · rock 석판 들추기 · dig 파기(dig.hand 맨손으로)
 * 만드는 것이 아닌 일(옷 수선 · 도구 수리 · 마력 연구 · 마법 배우기 · 주민의 일 거들기)도 같은 길로 한다. mate가 있으면 곁에서 함께 한다.
 * 재료는 손을 댈 때 쓰고, 자리를 뜨면 하다 만 것이 그대로 남는다(ext.half). 셈과 결과는 game.js makeJob · makeEnd. */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game, Play = root.Play; if (!A || !G || !Play) return;
  const K = Play.kit, { clamp, snd, jolt, dot, draw, stump, shadow, open, seen, OUT } = K, ITEMS = G.ITEMS;
  const land = (w, x, y) => open(w, x, y) && G.MAP.getT(x, y) !== G.T.FIELD;   /* 밭에는 판을 벌이지 않는다 */
  const bare = (w, x, y) => land(w, x, y) && !G.MAP.obj[G.MAP.I(x, y)] && !(G.MAP.yard[G.MAP.I(x, y)] > 1);   /* 꽃 · 풀 · 화단도 없는 빈 땅 */
  const parse = (J) => (J.how || "tap:4").split(" ").map((s) => { const [a, n] = s.split(":"), [kind, of] = a.split("."); return { kind, of: of || "", n: +n }; });
  const icon = (id) => (id && ITEMS[id] ? root.WorldView.icon(id === "fish" ? "trout" : id) : null), half = (v) => Math.round(v * 2) / 2;
  const mats = (J) => J.show || Object.keys(J.needs), pick = (J, L) => L.find((id) => mats(J).includes(id));
  const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const wide = (P) => 0.1 + P.J.lv * 0.012;   /* 알맞은 폭: 솜씨가 늘수록 넓다 */

  // ================================================================ 자리: 대장간은 화덕 앞과 모루 옆, 작업대는 그 옆, 나머지는 서 있는 곳 가까운 빈 땅
  function ground(w) {
    const X = Math.floor(w.ppos.x), Y = Math.floor(w.ppos.y), room = G.insideBuilding(w), fine = (x, y) => (room ? G.walkable(w, x, y) && G.MAP.solid[G.MAP.I(x, y)] === G.MAP.solid[G.MAP.I(X, Y)] : land(w, x, y));
    for (const see of room ? [false] : [true, false]) for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = X + dx, y = Y + dy; if (!fine(x, y) || (see && !seen(w, x, y))) continue;
      for (const s of [1, -1]) if (fine(x + s, y) && (!see || seen(w, x + s, y)) && (!r || G.findPath(w, w.ppos.x, w.ppos.y, x, y, 4000))) return { x: x + 0.5, y: y + 0.6, dir: s > 0 ? "right" : "left", at: { x: x + 0.5 + s * 1.05, y: y + 0.62 }, on: "ground" };
    }
    return { x: w.ppos.x, y: w.ppos.y, dir: "right", at: { x: w.ppos.x + 1.05, y: w.ppos.y }, on: "ground" };
  }
  /** 나란히 일할 자리: 그 사람 집 앞, 문간을 비켜 세 칸이 트인 곳 (나 · 일감 · 그 사람). 벽 · 울타리 · 화단에서 한 줄 떨어지고 꽃이나 풀이 겹치지 않는 데부터 (발 앞에 일감을 펼칠 두 줄이 비었으면 더 좋다) */
  function yard(w, id) {
    const h = G.houseOfNpc(w.npcs[id]), bd = h && G.MAP.buildings.find((q) => q.kind === "house" && q.town === h.town && q.hid === h.hid && Math.hypot(q.door[0] - w.ppos.x, q.door[1] - w.ppos.y) < 60), k = G.walkers.get(id), [X, Y] = bd ? [bd.door[0], bd.door[1] + 1] : [Math.floor((k || w.ppos).x), Math.floor((k || w.ppos).y)]; let tries = 6;
    for (const [see, room] of [[true, 2], [true, 1], [true, 0], [false, 0]]) for (let r = 0; r < 9; r++) for (let dy = 0; dy <= Math.min(r, 5); dy++) for (const dx of dy === r ? Array.from({ length: 2 * r + 3 }, (_, i) => r - i) : [r, -r - 2]) if ([0, 1, 2].every((i) => land(w, X + dx + i, Y + dy) && !(bd && X + dx + i === X && dy < 2) && (!see || seen(w, X + dx + i, Y + dy)) && (!room || [-1, 0, 1].every((q) => bare(w, X + dx + i, Y + dy + q)))) && (room < 2 || [-1, 0, 1, 2, 3].every((i) => [1, 2].every((q) => bare(w, X + dx + i, Y + dy + q)))) && tries-- > 0 && (Math.hypot(X + dx + 0.5 - w.ppos.x, Y + dy + 0.5 - w.ppos.y) < 0.8 || (G.findPath(w, w.ppos.x, w.ppos.y, X + dx, Y + dy, 20000) || []).length)) { const x = X + dx + 0.5, y = Y + dy + 0.6; return { x, y, dir: "right", at: { x: x + 1, y: y + 0.02 }, with: { x: x + 2, y, dir: "left" }, on: "ground" }; }
    return ground(w);
  }
  /** 작업대 앞: 등으로 가리지 않게 왼쪽으로 비켜 선다 */
  const bench = (w) => { const at = G.benchAt(w); return { x: at.x - 0.75, y: at.y + 0.45, dir: "up", at, on: "bench" }; };
  function spot(w, J, s, was) {
    const bd = G.insideBuilding(w), fire = s.kind === "roast" || s.kind === "boil";
    if (J.help !== undefined) return was || yard(w, J.help);
    if (J.find !== undefined) { const x = J.x + 0.5, y = J.y + 0.62, off = J.kin === "ruin" ? 1 : 0.95, left = J.kin === "ruin" || G.walkable(w, J.x - 1, J.y) || !G.walkable(w, J.x + 1, J.y); return { x: x + (left ? -off : off), y, dir: left ? "right" : "left", at: { x, y: J.y + 0.6 }, on: "find" }; }
    if (J.el && bd && bd.kind === "tower") return s.kind === "cast" ? { x: bd.x + 1.25, y: bd.y + 3.5, dir: "right", at: { x: bd.x + 3.4, y: bd.y + 3.45 }, with: { x: bd.x + 0.55, y: bd.y + 2.5, dir: "right" }, on: "room" } : { x: bd.x + 0.95, y: bd.y + 3.2, dir: "right", at: { x: bd.x + 2, y: bd.y + 3.3 }, with: { x: bd.x + 3.05, y: bd.y + 3.2, dir: "left" }, on: "room" };
    if (s.kind === "hone" && bd && bd.kind === "forge") return { x: bd.x + 1.5, y: bd.y + 3.2, dir: "right", at: { x: bd.x + 2.55, y: bd.y + 3.25 }, on: "room" };
    if (J.gear && bd && bd.kind === "forge") return fire ? { x: bd.x + 1, y: bd.y + 2.45, dir: "up", at: { x: bd.x + 1, y: bd.y + 2 }, on: "furnace" } : { x: bd.x + 4.45, y: bd.y + 2.8, dir: "left", at: { x: bd.x + 3.5, y: bd.y + 2.86 }, on: "anvil" };
    if ((J.station || J.build) && !fire) return bench(w);
    return was || ground(w);
  }

  K.ground = ground;   /* handwork.js 살피기도 쓴다 */

  // ================================================================ 그림
  const IRON = ["#6e7686", "#4c5262", "#343846"], ROCK = ["#c4bfb4", "#9a958a", "#726c64"], PLANK = ["#dcac6c", "#c08c50", "#94643a"], SKIN = ["#c89468", "#a87448", "#80542f"];
  const CLOTH = { "": ["#e6d08c", "#c8ac60", "#987a3c"], wool: ["#fbf6ea", "#e2dac8", "#b4aa96"], dye: ["#e6d08c", "#c8ac60", "#987a3c"], hide: SKIN }, DYE = ["#d88a78", "#b85c4c", "#8c4036"];
  /** 볏단: 가운데를 묶어 세운 것(stand)과 눕혀 놓고 묶는 것. 이삭은 위(오른쪽)로 벌어진다 */
  const STRAW = ["#f2d484", "#d8ac4c", "#a8782c"], sheaf = () => draw("sheaf", 24, 34, (x, y) => { const u = Math.abs(x - 11.5), w = y < 9 ? 6.5 + y * 0.42 - (x % 3) * 0.9 : y < 19 ? 10.2 - (y - 9) * 0.5 : 5.2 + (y - 19) * 0.3, top = y < 2 + (x * 7 % 4); if (u > w || top) return null; if (u > w - 1.1 || y === 33) return OUT; if (y >= 17 && y <= 20) return y === 17 || y === 20 ? OUT : x < 9 ? "#b07c46" : "#7e4d2a"; if (y < 9 && (x + y * 2) % 5 < 2) return "#fff0b4"; return (x * 5 + (y >> 3)) % 7 === 0 ? STRAW[2] : x < 9 ? STRAW[0] : x > 15 ? STRAW[2] : STRAW[1]; });
  /** 아직 안 묶은 짚 한 아름: 허리가 넓고 위아래로 퍼진다. 줄은 허리(y 20)를 건너간다 */
  const armful = () => draw("armful", 46, 38, (x, y) => { const u = Math.abs(x - 22.5), w = y < 20 ? 17 + (20 - y) * 0.27 - (x * 5 % 4) * 0.5 : 17 + (y - 20) * 0.16, top = y < 2 + (x * 7 % 5); if (u > w || top) return null; if (u > w - 1.1 || y === 37) return OUT; if (y < 10 && (x + y * 2) % 5 < 2) return "#fff0b4"; return (x * 5 + (y >> 3)) % 7 === 0 ? STRAW[2] : x < 17 ? STRAW[0] : x > 31 ? STRAW[2] : STRAW[1]; });
  /** 볏단 묶기: 앞에 선 짚의 허리로 줄이 건너가고, 묶은 볏단은 그 너머 빈 땅에 선다 */
  function bundles(P, b, V, w) {
    const z = P.z, d = P.at.x < w.ppos.x ? -1 : 1, W = 34;
    if (!z.lot) { z.lot = []; const at = [0, 1, 2, 3].flatMap((c) => [[P.at.x + d * (1.2 + c * 0.8), P.at.y - 0.12], [P.at.x + d * (1.6 + c * 0.8), P.at.y - 0.52]]), back = [0, 1, 2, 3].flatMap((c) => [[w.ppos.x - d * (1.05 + c * 0.8), P.at.y - 0.12], [w.ppos.x - d * (1.45 + c * 0.8), P.at.y - 0.52]]); z.lot = [...at, ...back].filter(([x, y]) => { const X = Math.floor(x), Y = Math.floor(y); return [-1, 0, 1].every((i) => (y - Y < 0.4 ? [-1, 0] : [0]).every((j) => Math.abs(X + i + 0.5 - x) > 0.95 || bare(w, X + i, Y + j))); }); }   /* 팻말 · 울타리 · 꽃과 겹치지 않는 빈 땅. 이쪽이 좁으면 등 뒤에 */
    z.lot.slice(0, P.h.i).sort((a, c) => a[1] - c[1]).forEach(([x, y]) => { const [a, c] = V.toBuf(x, y); shadow(b, a, c, 6); K.put(b, sheaf(), half(a - 6), half(c - 16)); });
    if (P.ph === "rest" || P.h.i >= P.n) return; const [x, y] = V.toBuf(P.at.x, P.at.y), X = half(x - 11.5), Y = half(y - 18.5), x0 = d > 0 ? X + 3 : X + 20, L = (P.ph === "pull" ? Math.min(z.len / z.W, 1.2) : 0) * W / 2; shadow(b, x, y, 11); K.put(b, armful(), X, Y);
    const far = x0 + d * W / 2, tip = half(x0 + d * L); if (L > 0) { const a = Math.min(x0, tip), n = Math.abs(tip - x0); b.fillStyle = OUT; b.fillRect(a, Y + 9, n, 3); b.fillStyle = "#b07c46"; b.fillRect(a, Y + 9.5, n, 2); b.fillStyle = "#e0b070"; for (let q = 0; q < n; q += 2) b.fillRect(a + q, Y + 9.5, 1, 1); }
    dot(b, far - 1, Y + 8.5, 2, OUT); dot(b, far - 1, Y + 11, 2, OUT); dot(b, far - 0.5, Y + 9, 1, "#b07c46"); dot(b, far - 0.5, Y + 11.5, 1, "#b07c46"); dot(b, tip - 1.5, Y + 9, 3, OUT); dot(b, tip - 1, Y + 9.5, 2, P.ph === "pull" || Math.floor(K.now * 3) % 2 ? "#ffe08a" : "#fff8e4");
  }
  /** 자를 것 · 갈 것: 나뭇결, 돌 얼룩, 가죽 */
  const slab = (of, W, H) => { const c = { stone: ROCK, rune: ROCK, hide: SKIN, iron: IRON }[of] || PLANK, wood = c === PLANK;
    return draw(`slab${of}${W}`, W, H, (x, y) => { if (!x || !y || x === W - 1 || y === H - 1) return OUT; if (y < 3) return c[0]; if (y > H - 4) return c[2]; const v = Math.sin(x * 12.9 + y * 78.2) * 43758.5, r = v - Math.floor(v);
      if (wood) return (y + Math.round(Math.sin(x * 0.07 + y) * 1.4)) % 9 === 0 ? c[2] : y % 9 === 4 && (x >> 3) % 3 === 0 ? c[0] : c[1]; return r > 0.94 ? c[0] : r < 0.07 ? c[2] : c[1]; }); };
  const SAW = ["..oooo...", ".owwwwo..", "owwoowwo.", "owo..owo.", "owwoowwo.", ".owwwwo..", "..oddo...", "..osho...", ".ossho...", "..osho...", ".ossho...", "..osho...", ".ossho...", "..osho...", ".ossho...", "..osho...", ".ossho...", "..osho...", "...oo...."], KNIFE = ["..oo.", ".owdo", ".owdo", ".owdo", ".owdo", "oggo.", "oshho", "oshho", "oshho", "oshho", "oshho", ".osho", ".osho", "..oo."], CHISEL = [".ooo.", "owwdo", "owwdo", "owwdo", ".oggo", ".osho", ".osho", ".osho", ".osho", "ossho", "ossho", "ooooo"];
  const TOOLC = { o: OUT, w: "#b07c46", d: "#7e4d2a", s: "#a8b0bc", h: "#e4e8ee", g: "#6a7080" };
  /** 솥: 배가 부른 무쇠솥과 발 셋. 빛은 왼쪽 위 */
  const pot = () => draw("kettle", 38, 28, (x, y) => {
    const u = (x - 18.5) / 16.5, t = (y - 6) / 4, lip = u * u + t * t, b = (y - 9) / 14.5, body = u * u * 1.02 + b * b;
    if (lip <= 1) return lip > 0.72 ? (y < 6 ? "#9098a8" : IRON[1]) : "#241a1c"; if (y >= 6 && body <= 1) return body > 0.88 ? OUT : u < -0.45 && b < 0.45 ? IRON[0] : u > 0.4 || b > 0.72 ? IRON[2] : IRON[1];
    if (y > 17 && [6, 18, 30].some((q) => x >= q && x < q + 2)) return OUT; return null; });
  const mortar = () => draw("mortar", 26, 19, (x, y) => { const u = (x - 12.5) / 12.5, t = (y - 5) / 4.5, lip = u * u + t * t, w = 12 - Math.max(0, y - 6) * 0.42; if (lip <= 1) return lip > 0.62 ? (y < 5 ? "#dedad0" : ROCK[1]) : "#4e4a46"; if (y >= 5 && y < 19 && Math.abs(x - 12.5) <= w) return Math.abs(x - 12.5) > w - 1.2 || y === 18 ? OUT : x < 8 ? ROCK[0] : x < 17 ? ROCK[1] : ROCK[2]; return null; });
  const PESTLE = [".oo.", "owdo", "owdo", "owdo", "owdo", "owdo", "owdo", "owdo", "owdo", "owdo", "owdo", "owwdo", "owwdo", ".ooo."].map((r) => r.padEnd(5, "."));
  const board = () => draw("board", 34, 15, (x, y) => { if (y > 11 && (x < 3 || x > 30)) return null; const e = !x || !y || x === 33 || y === 14 || (y === 11 && (x < 3 || x > 30)); return e ? OUT : y > 10 ? PLANK[2] : y < 2 ? PLANK[0] : (y + (x >> 4)) % 5 === 0 ? PLANK[2] : PLANK[1]; });
  const pan = () => draw("pan", 44, 13, (x, y) => { const u = (x - 14) / 14, t = (y - 6) / 6, q = u * u + t * t; if (q <= 1) return q > 0.86 ? OUT : q > 0.6 ? (y < 6 ? IRON[0] : IRON[2]) : "#2a2628"; if (x > 26 && y > 3 && y < 9) return y === 4 || y === 8 || x === 43 ? OUT : x > 32 ? (y < 6 ? "#b07c46" : "#7e4d2a") : IRON[1]; return null; });
  /** 익는 빛깔: v 0 날것 → 0.72 노릇 → 1 숯 */
  const cooked = {}; function toned(im, id, v, pale) {
    const L = Math.round(clamp(v, 0, 1) * 16), k = id + L; if (cooked[k]) return cooked[k]; const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-atop"; const q = L / 16;
    if (pale) { g.globalAlpha = clamp(0.75 - q, 0, 1); g.fillStyle = "#fff4d8"; } else { g.globalAlpha = clamp(q, 0, 0.75) * 0.6; g.fillStyle = "#a05a20"; } g.fillRect(0, 0, c.width, c.height); if (q > 0.8) { g.globalAlpha = (q - 0.8) * 4; g.fillStyle = "#1e1210"; g.fillRect(0, 0, c.width, c.height); } return (cooked[k] = c); }
  const hot = (v) => (v < 0.4 ? mix("#4c5262", "#a03020", v / 0.4) : v < 0.7 ? mix("#a03020", "#f08030", (v - 0.4) / 0.3) : mix("#f08030", "#fff2c0", clamp((v - 0.7) / 0.3, 0, 1)));
  /** 쇳덩이: 두드릴수록 길고 얇아진다. 왼쪽 끝이 더 뜨겁다. z 크기 */
  function bar(b, x, y, v, k = 0, z = 1) {
    const W = Math.round((20 + k * 9) * z), H = Math.round((9 - k * 3) * z), L = Math.round(v * 14), K1 = Math.round(k * 6);
    const im = draw(`bar${W}_${H}_${L}_${K1}`, W, H, (i, j) => {
      const e = i < 2 || i >= W - 2, tip = i < W * 0.3 * k ? Math.round((W * 0.3 * k - i) * 0.35) : 0; if (j < tip || j >= H - tip || ((i === 0 || i === W - 1) && (j === tip || j === H - 1 - tip))) return null;
      if (i === 0 || i === W - 1 || j === tip || j === H - 1 - tip) return v > 0.45 ? "#5a1c18" : OUT; const heat = clamp(L / 14 - (i / W) * 0.22 + ((i + j) % 2 ? 0.03 : -0.03), 0, 1), c = hot(heat); return j <= tip + 1 ? mix(c, "#ffffff", 0.3) : j >= H - 2 - tip - (z > 1 ? 1 : 0) || (e && i > W / 2) ? mix(c, "#2a1218", 0.35) : c; });
    K.put(b, im, x - W / 4, y - H / 4);
  }
  /** 화로: 건물 안에서는 바닥에 장작을 쌓지 않는다 */
  const brazier = () => draw("brazier", 26, 14, (x, y) => { const u = (x - 12.5) / 12.5, t = (y - 3) / 3, q = u * u + t * t, d = (y - 3) / 7; if (q <= 1) return q > 0.7 ? (y < 3 ? "#9098a8" : IRON[1]) : (x + y) % 3 ? "#c8482c" : "#f08a3c"; if (y >= 3 && u * u + d * d <= 1) return u * u + d * d > 0.8 ? OUT : u < -0.3 ? IRON[0] : u > 0.4 ? IRON[2] : IRON[1]; if (y > 7 && [4, 12, 20].some((s) => x === s || x === s + 1)) return OUT; return null; });
  /** 불: 장작과 돌, 불꽃은 v만큼 크다. 밤에는 둘레가 밝다 */
  function fire(P, V, b, x, y, v) {
    if (P.room) { shadow(b, x, y + 0.5, 7); V.lamps.push([Math.round(x * 2), Math.round(y * 2) - 8, 5]); K.put(b, brazier(), x - 6.5, y - 5); b.save(); b.scale(0.5, 0.5); if (root.PFX) root.PFX.flame(b, Math.round(x * 2), Math.round(y * 2) - 6, 5 + v * 11, 3, K.now, 7, 3); b.restore(); return; }
    const F = root.PFX, X = Math.round(x * 2), Y = Math.round(y * 2); shadow(b, x, y + 0.5, 8); V.lamps.push([X, Y - 8, 5]); b.save(); b.scale(0.5, 0.5);
    for (const [dx, dy, c] of [[-8, 0, "#4a3020"], [-7, -2, "#6a4630"], [2, 0, "#4a3020"], [1, -2, "#6a4630"]]) { b.fillStyle = OUT; b.fillRect(X + dx - 1, Y + dy - 1, 9, 4); b.fillStyle = c; b.fillRect(X + dx, Y + dy, 7, 2); } b.fillStyle = "#8a8078"; for (const dx of [-12, -7, -1, 5, 10]) b.fillRect(X + dx, Y + 2, 3, 2);
    if (F) F.flame(b, X, Y - 1, 8 + v * 14, 3.4, K.now, 7, 3); b.restore();
  }
  const steam = (b, x, y, n, a = 0.5) => { for (let i = 0; i < n; i++) { const u = (K.now * 0.5 + i / n) % 1; b.globalAlpha = a * (1 - u); const r = 1 + u * 2; dot(b, half(x + Math.sin(u * 5 + i * 2) * 3 + (i - n / 2) * 2), half(y - u * 14), half(r), "#ffffff"); } b.globalAlpha = 1; };
  /** 갓 깎은 모양: 온전한 모양 그대로 재료 빛깔이다가, 손이 갈수록(k) 제 빛깔이 된다 */
  const TONE = { stone: "#a8a398", rune: "#a8a398", iron: "#6e7686", wool: "#e2dac8" }; function rough(im, id, k, of) {
    const L = Math.round(clamp(k, 0, 1) * 6), key = "rough" + id + L; if (cooked[key]) return cooked[key]; const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); if (L === 6) return (cooked[key] = c);
    g.globalAlpha = 1 - L / 6; g.fillStyle = TONE[of] || "#d8ae74"; g.globalCompositeOperation = "color"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 0.45 * (1 - L / 6); g.globalCompositeOperation = "soft-light"; g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.drawImage(im, 0, 0); return (cooked[key] = c);
  }
  /** 놓인 물건. 작업대를 만드는 중이면 그 자리에 작업대가 서 간다 */
  function piece(P, b, V, w) {
    let [x, y] = V.toBuf(P.at.x, P.at.y); const J = P.J, last = P.h.k === P.L.length - 1, one = P.L.length === 1, k = P.h.i / P.n;
if (J.build) return;   /* 세우는 작업대는 drawBench */
    const top = { bench: 15, anvil: 17.5 }[P.on] || 9; if (P.on === "bench") x += 7;
    if (P.on === "ground") { shadow(b, x, y, 9); K.put(b, stump("block", 27, 17), x - 6.75, y - 7.5); }
    if (P.s.of === "iron" || mats(J).includes("iron_bar")) return bar(b, x, y - top + 2.5, P.s.of === "iron" && P.s.kind === "tap" ? 0.78 - 0.4 * k : 0, (P.h.n.slice(0, P.h.k).reduce((a, n) => a + n, 0) + P.h.i) / P.all);
    const of = P.s.of, to = icon(J.out), made = to && last && (!one || k >= 0.5), from = of === "stone" ? pick(J, ["rough_gem"]) || "stone" : of === "rune" ? mats(J)[0] : pick(J, ["wood", "branch", "stone"]) || mats(J)[0], im = made ? rough(to, J.out, one ? k * 2 - 1 : k, of) : icon(from);
    if (im) b.drawImage(im, half(x - 6), half(y - top - 6), 12, 12);
  }

  /** 세우는 작업대의 모습: 다리와 선반만 짠 틀(0) · 상판을 얹은 것(1). 다 된 그림에서 부재째 떼고 드러난 자리는 외곽선으로 막는다 */
  const frames = []; function benchPart(im, n) {
    if (frames[n]) return frames[n]; const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"), cp = (x, y, w, h, X = x, Y = y, W = w, H = h) => g.drawImage(im, x, y, w, h, X, Y, W, H), R = (x, y, w, h) => { g.fillStyle = OUT; g.fillRect(x, y, w, h); }; g.imageSmoothingEnabled = false;
    cp(2, 28, 52, 8); cp(2, 18, 6, 10); cp(48, 18, 6, 10);
    if (n) { cp(20, 19, 1, 1, 8, 18, 40, 10); cp(0, 4, 56, 15); cp(20, 19, 1, 1, 8, 18, 40, 1); R(1, 4, 54, 1); cp(3, 5, 1, 1, 44, 5, 11, 1); cp(3, 6, 1, 7, 8, 6, 47, 7); } else { R(3, 17, 5, 1); R(48, 17, 5, 1); R(8, 18, 1, 10); R(47, 18, 1, 10); R(8, 27, 40, 1); }
    return (frames[n] = c);
  }
  /** 집 옆의 작업대 (render.js가 울타리 줄에서 부른다). 자른 널빤지가 쌓이고, 틀을 짜고, 상판을 얹고, 연장을 올린다. 남은 널빤지는 선반에 */
  Play.drawBench = (V, b, w) => {
    const im = V.decor("workbench"), at = G.benchAt(w), v = G.benchDone(w); if (!im) return; const [x, y] = V.toBuf(at.x, at.y), W = im.width / 2, H = im.height / 2, pile = (n, z) => { for (let i = 0; i < n; i++) K.put(b, K.pic("plank", K.PLANK, K.PLANKC), x - 8 + (i % 2), y - z - i * 2.5); };
    if (v <= 1) { shadow(b, x, y, 9); pile(Math.min(3, 1 + Math.floor(v * 3)), 4); return; }
    shadow(b, x, y, W / 2 + 1); K.put(b, v >= 2 ? im : benchPart(im, v < 1.5 ? 0 : 1), x - W / 2, y - H); if (v < 2) pile(v < 1.5 ? 2 : 1, 7.5);
  };

  // ================================================================ 여섯 가지 손일. press · step · pose · draw(땅 위) · gauge(머리 위). 한 번 될 때마다 unit(점수)
  function unit(P, w, score) {
    const h = P.h, J = P.J; h.i++; h.c++; h.s += clamp(score, 0, 1); P.m += J.mins * P.quick / P.all; const m = Math.floor(P.m); P.m -= m; G.spend(w, m, J.energy * P.quick / P.all); if (K.P !== P) return false;
    if (h.i >= P.n) { P.ph = "rest"; P.t = 0; } return true;
  }
  /** 누르면 오르고 떼면 내려가는 것: 무게가 있어 조금 늦게 따라온다 */
  const heave = (z, up, dt) => { z.u = clamp(z.u + ((up ? 0.95 : -0.75) - z.u * 1.6) * dt, -0.5, 0.6); z.v = clamp(z.v + z.u * dt, 0, 1); if (z.v <= 0 || z.v >= 1) z.u = 0; };
  /* 속성마다 마력이 흐르는 결이 다르다: 불꽃은 확 치솟았다 잦아들고, 얼음은 멈췄다 옮겨 가고, 대지는 느리고, 바람은 빠르고, 덩굴은 자라다 꺾이고, 빛은 고르게 숨 쉰다 */
  const FLOW = {
    fire: (t) => { const u = t % 3.2; return 0.4 + 0.08 * Math.sin(t * 1.3) + 0.32 * (u < 0.6 ? u / 0.6 : Math.exp((0.6 - u) * 1.5)); }, frost: (t, s) => { const i = Math.floor(t / 2.6), h = (k) => (k < 0 ? 0.5 : 0.28 + 0.5 * (G.hashN(s, k) % 100) / 100), u = clamp((t % 2.6) / 0.9, 0, 1); return h(i - 1) * (1 - u) + h(i) * u; },
    earth: (t) => 0.52 + 0.24 * Math.sin(t * 0.6), wind: (t) => 0.5 + 0.14 * Math.sin(t * 1.9) + 0.08 * Math.sin(t * 3.1), verdant: (t) => { const u = (t % 5) / 5; return u < 0.8 ? 0.26 + 0.65 * u : 0.78 - 2.6 * (u - 0.8); }, light: (t) => 0.52 + 0.2 * Math.sin(t * 1.25),
  };
  const hue = (el) => (root.MAGIC_EL[el] || {}).color || "#c8b8f0";
  const ringOf = (b, x, y, r, c, s = 1, gap = 0) => { b.fillStyle = c; const n = Math.ceil(r * 9); for (let i = 0; i < n; i++) if (!gap || (i + Math.floor(K.now * 6)) % gap < gap / 2) { const a = i / n * Math.PI * 2; b.fillRect(half(x + Math.cos(a) * r - s / 2), half(y + Math.sin(a) * r - s / 2), s, s); } };
  /** 마력을 재는 돌: 받침에 박힌 수정. lit만큼 받침의 눈금에 불이 들어온다 */
  const crystal = (el) => { const c = hue(el), C = [mix(c, "#ffffff", 0.6), c, mix(c, "#2a1a30", 0.35), mix(c, "#2a1a30", 0.6)]; return draw("crystal" + el, 18, 26, (x, y) => { const u = Math.abs(x - 8.5), w = y < 9 ? y * 0.95 : (26 - y) * 0.52 + 0.4; if (u > w) return null; if (u > w - 1.1) return OUT; return x < 6 ? (y < 9 ? C[0] : C[1]) : x < 11 ? (y < 9 ? C[1] : y < 18 ? C[0] : C[1]) : y < 9 ? C[2] : C[3]; }); };
  const stand = () => draw("mstand", 30, 15, (x, y) => { const u = (x - 14.5) / 14.5, t = (y - 4) / 4, lip = u * u + t * t, w = 14.5 - Math.max(0, y - 5) * 0.5 + (y > 11 ? 3 : 0); if (lip <= 1) return lip > 0.8 ? OUT : y < 4 ? ROCK[0] : ROCK[1]; if (y < 4 || Math.abs(x - 14.5) > w) return null; return Math.abs(x - 14.5) > w - 1.2 || y === 14 ? OUT : x < 9 ? ROCK[0] : x < 20 ? ROCK[1] : ROCK[2]; });
  /** 손끝에 모인 마력 */
  const orb = (b, x, y, r, c) => { for (let i = 0; i < 3; i++) { const a = K.now * 5 + i * 2.1; dot(b, half(x + Math.cos(a) * (r + 2)), half(y + Math.sin(a) * (r + 2) * 0.7), 1, mix(c, "#ffffff", 0.5)); } for (const [q, k] of [[r + 0.5, OUT], [r, c], [r * 0.55, mix(c, "#ffffff", 0.7)]]) { b.fillStyle = k; for (let j = -q; j <= q; j += 0.5) { const h = Math.sqrt(Math.max(0, q * q - j * j)); b.fillRect(half(x - h), half(y + j), half(h * 2), 0.5); } } };
  const CELLS = 26, nicks = (P, w) => { const c = Array(CELLS).fill(0); for (let i = 0; i < 3; i++) { const h = G.hashN(w.seed, w.day, P.h.c, i), at = 1 + i * 8 + h % 5, n = 2 + (h >> 4) % 3; for (let j = 0; j < n; j++) c[at + j] = 1; } return c; };
  const TAPS = [0.74, 0.62, 0.82, 0.68, 0.78];
  const lay = (P, V, b, w, W, H) => K.lay(V, b, w, W, H, P.on === "ground" ? P.at : null);
  const LINE_H = 21, SEG = 15.5, line = (z, x) => LINE_H / 2 + (z.rune ? (Math.abs(((x / 13 + z.a) % 2) - 1) - 0.5) * 11 : Math.sin(x * 0.11 + z.a) * 4.4 + Math.sin(x * 0.26 + z.a * 2) * 1.6);
  const STEP = {
    tap: {
      word: () => "두드리기", press: K.press, init(P) { P.z = { p: 0, q: [] }; },
      step(P, w, dt) {
        K.swing(P, w, dt, TAPS[(P.h.c + P.h.k) % 5], wide(P), (o, off) => {
          const z = P.z, iron = P.s.of === "iron", stone = P.s.of === "stone"; z.p += o ? 0.5 : 1; z.q.push(o ? 0.3 : 1 - off * 0.35); snd(iron ? "anvil" : stone ? "stone" : "knock", o ? 0.1 : 0.6); jolt(o > 0 ? 0.12 : 0.07);
          if (iron) for (let i = 0; i < (o ? 3 : 8); i++) K.spray({ x: P.at.x, y: P.at.y, z: 1.1, vx: K.rnd(-2.4, 2.4), vy: K.rnd(-0.4, 0.4), vz: K.rnd(1, 3.6), t: 1, c: i % 2 ? "#ffd870" : "#ff8c32" }); else K.chips(P.at.x, P.at.y, P.on === "bench" ? 1 : 0.6, o ? 2 : 5, stone);
          if (!o) G.hitStop = 0.03; if (z.p >= 1) { const s = z.q.reduce((a, q) => a + q, 0) / z.q.length; P.z = { p: 0, q: [] }; unit(P, w, s); }
        });
      },
      pose: (P) => K.swingPose(P, "hammer"), draw: piece, gauge(P, V, b, w) { K.force(P, V, b, w, P.c ?? 0.7, wide(P)); },
    },
    line: {   /* 누르면 연장이 올라가고 떼면 내려간다 */
      word: (P) => ({ stone: "갈기", rune: "새기기", iron: "새기기" }[P.s.of] || "자르기"),
      press(P, w, down) { if (down && P.ph === "stand") { P.ph = "go"; P.t = 0; } },
      init(P, w) { const z = P.z = { a: G.hashN(w.seed, w.day, P.h.k, P.J.kin.length) % 60 / 10, rune: P.s.of === "rune", W: SEG * P.n, x: SEG * P.h.i, vy: 0, cut: [], e: 0 }; for (let i = 0; i < z.x * 2; i++) z.cut.push(line(z, i / 2)); z.y = line(z, z.x); },
      step(P, w, dt) {
        const z = P.z; if (P.ph !== "go") return; z.vy = clamp(z.vy + (P.hold ? -75 : 75) * dt, -17, 17); z.y = clamp(z.y + z.vy * dt, 1.5, LINE_H - 1.5); if (z.y <= 1.5 || z.y >= LINE_H - 1.5) z.vy = 0; z.x += 13 * dt; z.want = line(z, z.x + 1.5);
        while (z.cut.length < z.x * 2 && z.cut.length < z.W * 2) { const e = Math.abs(z.y - line(z, z.cut.length / 2)); z.cut.push(z.y); z.e += clamp(1 - (e - 1) / 3.6, 0, 1); if (z.cut.length % 12 === 0) snd(P.s.of ? "stick" : "creak", e < 2 ? 0.4 : 0.1); if (z.cut.length % (SEG * 2) === 0) { const s = z.e / (SEG * 2); z.e = 0; if (!unit(P, w, s)) return; } }
      },
      pose: (P) => ({ pose: P.ph === "go" && Math.floor(P.t * 5) % 2 ? "stir0" : "stir1" }), draw: piece,
      gauge(P, V, b, w) {
        const z = P.z, im = slab(P.s.of, z.W * 2 + 2, LINE_H * 2 + 2), [X, Y] = lay(P, V, b, w, z.W, LINE_H); K.put(b, im, X - 1, Y - 1);
        z.cut.forEach((q, i) => { b.fillStyle = z.rune ? "#7fd8ff" : OUT; b.fillRect(X + i / 2, half(Y + q - 0.75), 0.5, 1.5); }); for (let i = Math.ceil(z.x * 2); i < z.W * 2; i++) if (i % 8 < 5) dot(b, X + i / 2, half(Y + line(z, i / 2) - 0.5), 1, "#fffdf2");
        const saw = !P.s.of, T = K.pic(saw ? "saw" : P.s.of === "hide" ? "knife" : "chisel", saw ? SAW : P.s.of === "hide" ? KNIFE : CHISEL, TOOLC), bob = P.ph === "go" && saw ? Math.sin(P.t * 22) * 1.5 : 0; K.put(b, T, X + z.x - T.width / 4, Y + z.y - T.height / 2 + (saw ? 3 : 0) + bob);
      },
    },
    weave: {   /* 누르고 있으면 올이 건너간다: 반대쪽 끝에 맞춰 뗀다 */
      word: (P) => (P.s.kind === "bind" ? "묶기" : "엮기"),
      init(P) { P.z = { W: P.s.kind === "bind" ? 24 : 40, rows: Array(P.h.i).fill(0), len: 0 }; },
      press(P, w, down) { if (down && P.ph === "stand") { P.ph = "pull"; P.t = 0; P.z.len = 0; P.z.tk = 0; } else if (!down && P.ph === "pull") STEP.weave.tie(P, w); },
      tie(P, w) { const z = P.z, e = z.len - z.W; z.rows.push(clamp(e, -9, 5)); P.hold = false; P.ph = "stand"; P.t = 0; snd("stick", Math.abs(e) < 2 ? 0.8 : 0.2); unit(P, w, 1 - (Math.abs(e) - 1) / 7); },
      step(P, w, dt) { const z = P.z; if (P.ph !== "pull") return; z.len += (z.W * 0.55 + P.t * z.W * 0.6) * dt; if (z.len - z.tk > 4) { z.tk = z.len; snd("tick", z.len / z.W); } if (z.len > z.W + 5) STEP.weave.tie(P, w); },
      pose: (P) => ({ pose: P.ph === "pull" ? "stir1" : "stir0" }), draw(P, b, V, w) { if (P.s.of === "straw") return bundles(P, b, V, w); if (P.on === "bench" || P.J.help !== undefined) piece(P, b, V, w); },
      gauge(P, V, b, w) {
        if (P.s.of === "straw") return;
        const z = P.z, c = CLOTH[P.s.of] || CLOTH[""], bind = P.s.kind === "bind", R = 3, H = P.n * R, [X, Y] = lay(P, V, b, w, z.W, H);
        if (bind) { b.fillStyle = OUT; b.fillRect(X - 5, Y + H / 2 - 3, z.W + 10, 6); b.fillStyle = PLANK[1]; b.fillRect(X - 4, Y + H / 2 - 2, z.W + 8, 4); b.fillStyle = PLANK[0]; b.fillRect(X - 4, Y + H / 2 - 2, z.W + 8, 1); }
        else { b.fillStyle = OUT; b.fillRect(X - 1, Y - 2, z.W + 2, H + 4); b.fillStyle = "#4a3424"; b.fillRect(X, Y - 1, z.W, H + 2); b.fillStyle = mix(c[2], "#2a1a14", 0.35); for (let i = 1; i < z.W; i += 3) b.fillRect(X + i, Y - 1, 1, H + 2); }
        for (const x of [X - 2, X + z.W]) { b.fillStyle = OUT; b.fillRect(x - 0.5, Y - 3, 3, H + 6); b.fillStyle = PLANK[0]; b.fillRect(x, Y - 2.5, 2, H + 5); }
        const row = (i, len, live) => { const q = P.s.of === "dye" && i % 3 === 1 ? DYE : c, L = Math.max(0, len), left = i % 2 === 0, y = Y + H - (i + 1) * R; if (!L) return; const x0 = left ? X : X + z.W - L; b.fillStyle = OUT; b.fillRect(x0 - 0.5, y - 0.5, L + 1, R); b.fillStyle = q[1]; b.fillRect(x0, y, L, R - 1); for (let j = 0; j < L; j += 3) { b.fillStyle = (j / 3 + i) % 2 < 1 ? q[0] : q[2]; b.fillRect(left ? x0 + j : X + z.W - j - Math.min(2, L - j), y, Math.min(2, L - j), R - 1.5); } if (live) { dot(b, (left ? x0 + L : x0) - 1.5, y - 1, 3.5, OUT); dot(b, (left ? x0 + L : x0) - 1, y - 0.5, 2.5, "#ffe08a"); } };
        z.rows.forEach((e, i) => row(i, z.W + e)); if (P.ph === "pull") row(z.rows.length, z.len, true); else if (P.ph === "stand" && z.rows.length < P.n) { const left = z.rows.length % 2 === 0, y = Y + H - (z.rows.length + 1) * R; dot(b, (left ? X : X + z.W) - 1.5, y - 1, 3.5, OUT); dot(b, (left ? X : X + z.W) - 1, y - 0.5, 2.5, Math.floor(K.now * 3) % 2 ? "#ffe08a" : "#fff8e4"); }
      },
    },
    beat: {   /* 고리가 닿는 순간에 맞춰 찧는다 */
      word: (P) => ({ chop: "썰기", dough: "반죽하기" }[P.s.of] || "찧기"),
      init(P) { P.z = { b: -0.5, run: 0, k: 1 }; },
      press(P, w, down) {
        if (!down) return; const z = P.z, T = STEP.beat.T(z), e = Math.min(Math.abs(z.b), Math.abs(T - z.b)); P.hold = false; z.dip = 0.16; if (z.lock || e > 0.17) { z.k = 0.6; z.run = 0; snd("dull", 0); return; }
        const s = clamp(1 - (e - 0.05) / 0.17, 0.3, 1) * z.k; z.b = z.b > T / 2 ? z.b - T : z.b; z.lock = true; z.k = 1; z.run = s > 0.75 ? z.run + 1 : 0; snd(P.s.of === "chop" ? "knock" : P.s.of === "dough" ? "thud" : "stone", 0.3 + Math.min(0.6, z.run * 0.12)); K.chips(P.at.x, P.at.y, 0.5, 2, true); unit(P, w, s);
      },
      T: (z) => 0.86 - Math.min(5, z.run) * 0.035,
      step(P, w, dt) { const z = P.z, T = STEP.beat.T(z); z.b += dt; z.dip = Math.max(0, (z.dip || 0) - dt); if (z.lock && z.b > T * 0.4) z.lock = false; if (!z.lock && z.b > T) z.b -= T; },
      pose: (P) => ({ pose: P.z.dip > 0 ? "crouch0" : "crouch1" }),
      draw(P, b, V, w) {
        const z = P.z, [x, y0] = V.toBuf(P.at.x, P.at.y), y = P.on === "bench" ? y0 - 11 : y0, k = P.h.i / P.n, down = z.dip > 0 ? 0 : 5 + Math.sin(K.now * 5) * 0.7; if (P.on !== "bench") shadow(b, x, y, 8);
        if (P.s.of === "chop") {   /* 재료를 하나씩: 통째로 놓였다가 깍둑 조각으로 쌓인다 */
          K.put(b, board(), x - 8.5, y - 6.5); const L = mats(P.J).slice(0, 2), t = k * L.length, X = (q) => x + (q - (L.length - 1) / 2) * 8, cur = Math.min(L.length - 1, Math.floor(t));
          L.forEach((id, q) => { const im = icon(id), v = clamp(t - q, 0, 1); if (!v) { if (im) b.drawImage(im, half(X(q) - 4.5), half(y - 14), 9, 9); return; }
            const c = (ITEMS[id] || {}).art, m = id === "fish" ? "#e8b8a0" : c && /^#[0-9a-f]{6}$/i.test(c[1]) ? c[1] : "#d8b888", n = Math.round(v * 6); for (let a = 0; a < n; a++) { const cx = half(X(q) - 3.5 + (a % 3) * 2.2 + (a > 2 ? 1 : 0)), cy = half(y - 7.5 - (a > 2 ? 1.8 : 0) + (a % 2) * 0.5); dot(b, cx - 0.5, cy - 0.5, 3, OUT); dot(b, cx, cy, 2, mix(m, "#ffffff", 0.45)); dot(b, cx + 0.5, cy + 0.5, 1.5, m); } });
          K.put(b, K.pic("knife", KNIFE, TOOLC), X(cur) - 1, y - 12 - down); return; }
        if (P.s.of === "dough") { K.put(b, board(), x - 8.5, y - 6.5); const r = 4 + k * 3, u = 3.4 - k * 1.6 - (z.dip > 0 ? 0.8 : 0); for (const [q, c] of [[1, OUT], [0, "#ecd6a4"]]) { b.fillStyle = c; b.beginPath(); b.ellipse(x, y - 6 - u / 2, r + q, u + q, 0, 0, Math.PI * 2); b.fill(); } b.fillStyle = "#fff2cc"; b.beginPath(); b.ellipse(x - 1, y - 6.5 - u / 2, r * 0.55, u * 0.45, 0, 0, Math.PI * 2); b.fill(); return; }
        K.put(b, mortar(), x - 6.5, y - 9); const c = brew(P.J); b.fillStyle = mix("#5e9a46", c, k); b.beginPath(); b.ellipse(x - 0.25, y - 6.5, 2.4 + k * 1.8, 0.7 + k * 0.6, 0, 0, Math.PI * 2); b.fill();
        for (let i = Math.round((1 - k) * 9); i > 0; i--) { const a = i * 2.4; dot(b, half(x + Math.cos(a) * 3.4), half(y - 7 + Math.sin(a) * 1.3), 1, i % 3 ? "#7cc05a" : "#b8e08a"); } K.put(b, K.pic("pestle", PESTLE, TOOLC), x - 1.2, y - 13 - down);
      },
      gauge(P, V, b, w) { const z = P.z, [x, y] = V.toBuf(P.at.x, P.at.y); if (P.ph === "rest" || z.lock) return; K.closing(b, x, y - (P.on === "bench" ? 36 : 27), clamp(1 - Math.max(0, z.b) / STEP.beat.T(z), 0, 1), 10); },
    },
    roast: {   /* 알맞게 익었을 때 뒤집는다 · 꺼낸다 */
      word: (P) => (P.s.of ? "꺼내기" : "뒤집기"), init(P) { P.z = { v: 0, a: 0, j: 0.5 }; },
      press(P, w, down) { if (!down || P.z.a > 0) return; P.hold = false; const z = P.z, e = Math.abs(z.v - 0.72); STEP.roast.turn(P, w, e < 0.05 ? 1 : 1 - (e - 0.05) / 0.32); },
      turn(P, w, s) { const z = P.z; z.a = 0.4; z.v0 = z.v; z.v = 0; snd(s > 0.6 ? "stick" : "dull", 0.6); if (s > 0.8) K.dust(P.at.x, P.at.y, 3); unit(P, w, s); },
      step(P, w, dt) { const z = P.z; z.a = Math.max(0, z.a - dt); if (z.a > 0.05 || P.ph === "rest") return; z.j = clamp(z.j + (Math.sin(K.now * 2.1) + Math.sin(K.now * 3.7)) * dt * 0.6, 0.1, 1); z.v += dt * (0.13 + 0.12 * z.j) * (P.quick < 1 ? 1.25 : 1); if (z.v >= 1) { P.h.burn = (P.h.burn || 0) + 1; snd("hiss"); STEP.roast.turn(P, w, 0); } },
      pose: (P) => ({ pose: P.on === "furnace" ? "raise0" : P.z.a > 0 ? "crouch0" : "crouch1" }),
      draw(P, b, V, w) {
        const z = P.z, [x, y] = V.toBuf(P.at.x, P.at.y); if (P.on === "furnace") return; fire(P, V, b, x, y, 0.35 + z.j * 0.5); const v = z.a > 0.2 ? z.v0 : z.v, f = z.a > 0 ? Math.abs(Math.cos(z.a / 0.4 * Math.PI)) : 1;
        if (P.s.of === "pan") { K.put(b, pan(), x - 7, y - 11); const im = icon(P.J.out); if (im) { const c = toned(im, P.J.out, v, true), s = 9 * Math.max(0.15, f); b.drawImage(c, half(x - 4.5), half(y - 8.5 - s / 2 - (1 - f) * 7), 9, half(s)); } if (z.v > 0.35) steam(b, x, y - 12, 3, 0.4); return; }
        for (const s of [-1, 1]) { b.fillStyle = OUT; b.fillRect(x + s * 9 - 1, y - 12, 2, 13); b.fillStyle = "#7e4d2a"; b.fillRect(x + s * 9 - 0.5, y - 11.5, 1, 12); } b.fillStyle = OUT; b.fillRect(x - 11, y - 11.5, 22, 2); b.fillStyle = "#b07c46"; b.fillRect(x - 10.5, y - 11, 21, 1);
        const id = pick(P.J, ["meat", "fish"]) || mats(P.J)[0], im = icon(id); if (im) { const c = toned(im, id, v), s = Math.max(0.15, f) * 11; b.drawImage(c, half(x - 5.5), half(y - 10.5 - s / 2), 11, half(s)); } if (z.v > 0.4) steam(b, x, y - 15, 3, 0.45);
      },
      gauge(P, V, b, w) { const z = P.z, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y); if (P.s.of === "iron") bar(b, sx, sy - 50, z.a > 0 ? z.v0 : z.v, 0, 2); K.meter(b, sx, sy - 41, 34, z.a > 0 ? 0 : z.v, (q) => (q < 0.62 ? "calm" : q <= 0.84 ? "good" : "hot"), true); },
    },
    boil: {   /* 누르고 있으면 부채질: 끓는 자리에 불을 붙들어 둔다 */
      word: () => "부채질", press() {}, init(P) { P.z = { v: 0.15, u: 0, p: 0, bad: 0 }; },
      step(P, w, dt) {
        const z = P.z, k = wide(P) + 0.04, c = z.c = 0.6 + Math.sin(P.t * 0.55) * 0.13; heave(z, P.hold, dt); z.tk = (z.tk || 0) + dt; if (P.hold && z.tk > 0.3) { z.tk = 0; snd("whoosh"); }
        if (P.ph === "rest") return; const ok = Math.abs(z.v - c) <= k; if (ok) { z.on = true; z.p += dt / 1.45; if ((z.bb = (z.bb || 0) + dt) > 0.4) { z.bb = 0; snd("plop", 0.2); } } else if (z.on) z.bad += dt; if (z.v > 0.94 && !z.over) { z.over = true; z.bad += 0.6; snd("hiss"); K.dust(P.at.x, P.at.y, 6); } if (z.v < 0.85) z.over = false;
        if (z.p >= 1) { const s = 1 - z.bad * 0.4; z.p = 0; z.bad = 0; unit(P, w, s); }
      },
      pose: (P) => (P.hold ? { pose: Math.floor(P.t * 6) % 2 ? "crouch0" : "crouch1" } : { pose: ["stir0", "stir2", "stir1", "stir2"][Math.floor(P.t * 3) % 4], prop: "ladle" }),
      draw(P, b, V, w) {
        const z = P.z, [x, y] = V.toBuf(P.at.x, P.at.y), k = clamp((P.h.i + z.p) / P.n, 0, 1); shadow(b, x, y, 10); K.put(b, pot(), x - 9.5, y - 15); const c = mix("#8fb0a8", brew(P.J), k); b.fillStyle = mix(c, "#1a1014", 0.35); b.beginPath(); b.ellipse(x - 0.25, y - 12, 6.8, 1.5, 0, 0, Math.PI * 2); b.fill(); b.fillStyle = c; b.beginPath(); b.ellipse(x - 0.25, y - 12.2, 6.2, 1.1, 0, 0, Math.PI * 2); b.fill();
        for (let i = 0; i < Math.round(z.v * 8); i++) { const u = (K.now * (0.9 + z.v) + i * 0.37) % 1, q = half(x + Math.sin(i * 4.1) * 5); dot(b, q, half(y - 12.5 - u * 2 * z.v), u > 0.8 ? 0.5 : 1, mix(c, "#ffffff", 0.45)); } fire(P, V, b, x, y + 0.5, z.v * 0.9); steam(b, x, y - 15, 2 + Math.round(z.v * 5), 0.25 + z.v * 0.35);
      },
      gauge(P, V, b, w) { const z = P.z, k = wide(P) + 0.04, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y); K.meter(b, sx, sy - 41, 34, z.v, (q) => (q < (z.c ?? 0.6) - k ? "calm" : q <= (z.c ?? 0.6) + k ? "good" : "hot"), true); },
    },
  };
  STEP.bind = STEP.weave;
  Object.assign(STEP, {
    sew: {   /* 바늘땀 자리에 맞춰 찌른다 (handwork.js SEW와 같은 손일). 한 번이 해진 데 하나 */
      word: () => "꿰매기", init(P, w) { STEP.sew.next(P, w); },
      next(P, w) { P.z = { ph: "stand", t: 0, x: 0, i: 0, st: [], ok: 0, streak: 0, at: K.holes(w, { who: P.h.c }), own: { c: G.hashN(w.seed, P.J.kin.length) }, done(w2, q) { if (unit(P, w2, q) && P.ph !== "rest") STEP.sew.next(P, w2); } }; },
      press(P, w, down) { K.SEW.press(P.z, w, down); P.hold = false; }, step(P, w, dt) { if (P.ph === "rest") return; P.z.t += dt; K.SEW.step(P.z, w, dt); },
      pose: (P) => ({ pose: P.z.dip > 0 ? "stir1" : "stir0" }),
      draw(P, b, V) { if (P.J.help === undefined) return; const [x, y] = V.toBuf(P.at.x, P.at.y), c = K.dye(P.z.own); shadow(b, x, y, 9); K.put(b, stump("block", 27, 17), x - 6.75, y - 7.5); [5, 4.5, 4].forEach((r, i) => { const q = i % 2 ? CLOTH.wool : c, X = half(x - r), Y = half(y - 8.5 - i * 2.5); b.fillStyle = OUT; b.fillRect(X - 0.5, Y - 0.5, r * 2 + 1, 4); b.fillStyle = q[1]; b.fillRect(X, Y, r * 2, 3); b.fillStyle = q[0]; b.fillRect(X, Y, r * 2 - 1, 1); b.fillStyle = q[2]; b.fillRect(X, Y + 2, r * 2, 0.5); }); },   /* 꿰맬 옷가지 */ gauge(P, V, b, w) { if (P.ph !== "rest") K.SEW.gauge(P.z, V, b, w, P.on === "ground" ? P.at : null); },
    },
    hone: {   /* 날이 숫돌 위를 오간다. 이가 빠진 데서만 누른다. 멀쩡한 데를 누르면 달아오른다 */
      word: () => "갈기", press() {}, init(P, w) { P.z = { x: 0, d: 1, c: nicks(P, w), hot: 0, over: 0, tk: 0 }; },
      step(P, w, dt) {
        const z = P.z; if (P.ph === "rest") return; z.x += z.d * 13 * dt; if (z.x > CELLS - 0.01) { z.x = CELLS - 0.01; z.d = -1; } else if (z.x < 0) { z.x = 0; z.d = 1; } const i = Math.floor(z.x), near = z.c[i] > 0 || z.c[i - 1] > 0 || z.c[i + 1] > 0;
        if (!P.hold) { z.hot = Math.max(0, z.hot - dt * 1.4); return; } z.tk += dt; if (z.tk > 0.09) { z.tk = 0; snd(near ? "creak" : "hiss", near ? 0.5 : 0.1); for (let q = near ? 3 : 1; q--;) K.spray({ x: P.at.x, y: P.at.y, z: 1, vx: K.rnd(0.4, 2.6), vy: K.rnd(-0.3, 0.3), vz: K.rnd(0.6, 2.4), t: 1, c: q % 2 ? "#ffd870" : "#ff8c32" }); }
        if (z.c[i] > 0) z.c[i] = Math.max(0, z.c[i] - dt * 9); else if (!near) { z.hot = Math.min(1, z.hot + dt * 1.6); z.over += dt * (0.4 + z.hot); }
        if (z.c.every((q) => q <= 0)) { const s = 1 - z.over * 0.5; snd("good"); if (unit(P, w, Math.max(0.15, s)) && P.ph !== "rest") P.z = { x: z.x, d: z.d, c: nicks(P, w), hot: z.hot * 0.5, over: 0, tk: 0 }; }
      },
      pose: (P) => ({ pose: P.hold ? "stir1" : "stir0" }),
      draw(P, b, V) { const [x, y] = V.toBuf(P.at.x, P.at.y), im = V.decor("grindstone"); shadow(b, x, y, 9); if (im) K.put(b, im, x - im.width / 4, y - im.height / 2); },
      gauge(P, V, b, w) {
        const z = P.z, W = CELLS * 2, low = P.on === "ground", [X0, Y] = lay(P, V, b, w, W, low ? 25 : 19), X = X0 + 4, T = (x, y, W2, H2, c) => { b.fillStyle = c; b.fillRect(half(x), half(y), W2, H2); };
        if (low) { T(X - 18, Y - 3, W + 22, 29, OUT); T(X - 17, Y - 2, W + 20, 27, PLANK[1]); T(X - 17, Y - 2, W + 20, 1.5, PLANK[0]); T(X - 17, Y + 11, W + 20, 0.5, PLANK[2]); T(X - 17, Y + 23, W + 20, 2, PLANK[2]); }   /* 땅에 놓은 받침판 */
        T(X - 15, Y + 1.5, 15, 6, OUT); T(X - 14, Y + 2.5, 13, 4, "#7e4d2a"); T(X - 14, Y + 2.5, 13, 1.5, "#b07c46"); T(X - 2, Y - 1, 3, 11, OUT); T(X - 1.5, Y - 0.5, 2, 10, "#6a7080");   /* 자루와 코등이 */
        for (let i = 0; i < CELLS; i++) { const x = X + i * 2, tip = Math.max(0, i - CELLS + 7) * 0.9, n = Math.max(0, z.c[i]) * 3.5, warm = z.hot > 0 ? clamp(z.hot - Math.abs(i - z.x) * 0.12, 0, 1) : 0; T(x, Y + tip - 0.5, 2, 10 - tip - n + 0.5, OUT); T(x, Y + tip + 0.5, 2, Math.max(0, 8.5 - tip - n), "#8a94a4"); T(x, Y + tip + 0.5, 2, 1.5, "#c4ccd8"); T(x, Y + 8 - n, 2, 1.5, n > 0.3 ? "#4c5262" : warm > 0.1 ? mix("#f4f8ff", "#ff6a30", warm) : "#f4f8ff"); }
        T(X + W, Y + 6, 1, 3.5, OUT); const gx = X + z.x * 2, up = P.hold ? 0 : 3; ringOf(b, gx, Y + 16 + up, 5, OUT); b.fillStyle = ROCK[1]; b.beginPath(); b.arc(gx, Y + 16 + up, 4.6, 0, Math.PI * 2); b.fill(); b.fillStyle = ROCK[0]; b.fillRect(half(gx - 2), half(Y + 12.5 + up), 3, 1.5); for (let i = 0; i < 3; i++) { const a = K.now * 14 + i * 2.1; dot(b, half(gx + Math.cos(a) * 2.8), half(Y + 16 + up + Math.sin(a) * 2.8), 1, ROCK[2]); }
      },
    },
    flow: {   /* 수정의 고리가 마력을 따라 커졌다 작아진다. 누르면 내 고리가 커진다: 둘을 겹쳐 둔다 */
      word: () => "마력 맞추기", press() {}, init(P, w) { P.z = { v: 0.2, u: 0, p: 0, bad: 0, c: 0.5, s: G.hashN(w.seed, w.day, P.J.key.length) }; },
      step(P, w, dt) {
        const z = P.z, k = wide(P) + 0.02; z.c = (FLOW[P.J.el] || FLOW.light)(P.t, z.s); heave(z, P.hold, dt); if (P.ph === "rest") return; z.ok = Math.abs(z.v - z.c) <= k;
        if (z.ok) { z.on = true; z.p += dt / 2.1; z.tk = (z.tk || 0) + dt; if (z.tk > 0.32) { z.tk = 0; snd("tick", 0.3 + z.p * 0.6); const a = K.rnd(0, 6.3); K.spray({ x: P.at.x + Math.cos(a) * 0.5, y: P.at.y, z: 1 + Math.sin(a) * 0.4, vx: -Math.cos(a), vy: 0, vz: 1.4, t: 0.7, c: mix(hue(P.J.el), "#ffffff", 0.4) }); } } else if (z.on) z.bad += dt;
        if (z.p >= 1) { const s = 1 - z.bad * 0.3; z.p = 0; z.bad = 0; z.on = false; snd("good"); unit(P, w, Math.max(0.2, s)); }
      },
      pose: (P) => ({ pose: P.hold ? "raise1" : "raise0" }),
      draw(P, b, V) {
        const z = P.z, [x, y] = V.toBuf(P.at.x, P.at.y), c = hue(P.J.el), n = P.n, i0 = P.h.i, bob = Math.sin(K.now * 2) * 0.6; shadow(b, x, y, 9); K.put(b, stand(), x - 7.5, y - 7); if (z.ok) V.lamps.push([Math.round(x * 2), Math.round(y * 2) - 34, 5]);
        for (let i = 0; i < n; i++) { const q = half(x + (i - (n - 1) / 2) * 3 - 0.75), lit = i < i0 ? 1 : i === i0 ? z.p : 0; dot(b, q - 0.5, y - 3.5, 2.5, OUT); dot(b, q, y - 3, 1.5, lit >= 1 ? mix(c, "#ffffff", 0.5) : mix("#4a4448", c, lit * 0.8)); }
        K.put(b, crystal(P.J.el), x - 4.5, y - 20 + bob); if (z.ok) { b.globalAlpha = 0.35 + 0.2 * Math.sin(K.now * 9); K.put(b, draw("shine", 18, 26, (a, d) => (Math.abs(a - 8.5) < (d < 9 ? d * 0.95 : (26 - d) * 0.52) - 1 ? "#ffffff" : null)), x - 4.5, y - 20 + bob); b.globalAlpha = 1; }
      },
      gauge(P, V, b) { if (P.ph === "rest") return; const z = P.z, [x, y0] = V.toBuf(P.at.x, P.at.y), y = y0 - 13.5, c = hue(P.J.el), R = (v) => 6.5 + v * 10, k = wide(P) + 0.02; ringOf(b, x, y, R(z.c + k), OUT, 1); ringOf(b, x, y, Math.max(2, R(z.c - k)), OUT, 1); for (let q = -2; q <= 2; q++) ringOf(b, x, y, R(z.c + k * q / 2.6), q % 2 ? c : mix(c, "#ffffff", 0.35), 1, z.ok ? 0 : 4); ringOf(b, x, y, R(z.v), OUT, 2.5); ringOf(b, x, y, R(z.v), z.ok ? "#ffffff" : "#ffe08a", 1.5); },
    },
    cast: {   /* 탑주가 먼저 보여 준다. 누르고 있으면 손끝에 마력이 모이고 겨눈 자리가 오르내린다: 모였을 때 허수아비에 맞춰 뗀다 */
      word: () => "시전", init(P) { P.z = { demo: P.J.mate !== undefined && !P.h.i ? 0 : null, y: 0, pw: 0 }; },
      press(P, w, down) { const z = P.z; if (z.demo !== null || z.fly || z.pop > 0) return; if (down && P.ph === "stand") { P.ph = "gather"; P.t = 0; } else if (!down && P.ph === "gather") { z.fly = { t: 0, x: P.x0, y: P.y0, dy: z.y, pw: z.pw }; P.ph = "stand"; P.t = 0; P.hold = false; snd("whoosh"); } },
      land(P, w, f) {
        const z = P.z, e = Math.abs(f.dy), hit = f.demo || (f.pw > 0.6 && e < 7); z.hit = { t: 0, dy: f.dy, near: f.pw <= 0.6 && !f.demo ? 0.35 + f.pw * 0.5 : null, miss: !hit }; if (hit) { z.rock = 0.7; snd(e < 3 ? "great" : "thud"); jolt(0.12); G.hitStop = 0.03; } else snd("dull");
        if (f.demo) return; if (hit) unit(P, w, 1 - e / 12); else { P.h.c++; P.h.s += 0.25; G.spend(w, 4, 1.2); }   /* 빗나가도 다시 하면 된다 */
      },
      step(P, w, dt) {
        const z = P.z; if (z.fly && (z.fly.t += dt / 0.34) >= 1) { const f = z.fly; z.fly = null; STEP.cast.land(P, w, f); if (K.P !== P) return; } if (z.hit && (z.hit.t += dt) > 0.5) z.hit = null; z.rock = Math.max(0, (z.rock || 0) - dt); z.pop = Math.max(0, (z.pop || 0) - dt); if (P.ph === "rest") return;
        if (P.mate === undefined) z.demo = null; if (z.demo !== null) { if (!P.met) return; const d0 = z.demo; z.demo += dt; if (d0 < 1 && z.demo >= 1) { z.fly = { t: 0, x: 0, y: 0, dy: 0, pw: 1, demo: true }; snd("whoosh"); } if (z.demo > 2.1) { z.demo = null; P.ph = "stand"; P.t = 0; } return; }
        if (P.ph !== "gather") { z.pw = 0; return; } z.pw = Math.min(1, P.t / 1.1); z.y = Math.sin(P.t * (2.3 + P.h.i * 0.35) + P.h.c * 1.7) * (10 + P.h.i * 2); z.tk = (z.tk || 0) + dt; if (z.tk > 0.12) { z.tk = 0; snd("tick", z.pw); }
        if (P.t > 3.4) { P.ph = "stand"; P.t = 0; P.hold = false; z.pop = 0.5; snd("dull"); K.dust(w.ppos.x + 0.4, w.ppos.y, 6); G.spend(w, 4, 1.2); }   /* 너무 오래 쥐면 흩어진다 */
      },
      pose: (P) => ({ pose: P.ph === "gather" ? "raise1" : P.z.fly && !P.z.fly.demo ? "raise0" : 0 }),
      draw(P, b, V, w) { const z = P.z, [x, y] = V.toBuf(P.at.x, P.at.y), im = V.decor("dummy"), q = z.rock > 0 ? Math.sin(z.rock * 26) * z.rock * 2.4 : 0; shadow(b, x, y, 6); if (im) { b.save(); b.translate(half(x), half(y)); b.rotate(q * 0.09); b.drawImage(im, -im.width / 4, -im.height / 2, im.width / 2, im.height / 2); b.restore(); } },
      gauge(P, V, b, w) {
        const z = P.z, c = hue(P.J.el), [tx, ty0] = V.toBuf(P.at.x, P.at.y), ty = ty0 - 15, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), hx = sx + 9, hy = sy - 24; P.x0 = hx; P.y0 = hy; const k = P.mate !== undefined ? G.walkers.get(P.mate) : null, [mx, my] = k ? V.toBuf(k.x, k.y) : [hx, hy];
        if (z.demo !== null && z.demo < 1 && k && P.met) orb(b, mx + 9, my - 24, 1 + z.demo * 2.5, c);
        if (P.ph === "gather") {
          const n = 14, ex = tx, ey = ty + z.y; for (let i = 1; i < n; i++) if ((i + Math.floor(K.now * 8)) % 3) dot(b, half(hx + (ex - hx) * i / n), half(hy + (ey - hy) * i / n), 1, z.pw > 0.6 ? mix(c, "#ffffff", 0.45) : "#b8b0a8");
          const on = Math.abs(z.y) < 7 && z.pw > 0.6; ringOf(b, ex, ey, 4.5, OUT, 2); ringOf(b, ex, ey, 4.5, on ? "#ffffff" : "#ffe08a", 1); const shake = P.t > 2.4 ? Math.sin(K.now * 60) * 0.7 : 0; orb(b, hx + shake, hy, 1 + z.pw * 3, c);
        }
        if (z.fly) { const f = z.fly, x0 = f.demo ? mx + 9 : f.x, y0 = f.demo ? my - 24 : f.y, end = f.pw > 0.6 ? 1 : 0.35 + f.pw * 0.5, t = f.t * end, drop = end < 1 ? f.t * f.t * 20 : 0; for (let i = 3; i >= 0; i--) { const q = Math.max(0, t - i * 0.06); if (i) dot(b, half(x0 + (tx - x0) * q), half(y0 + (ty + f.dy - y0) * q + drop), 3 - i * 0.5, mix(c, "#ffffff", 0.2)); else orb(b, x0 + (tx - x0) * q, y0 + (ty + f.dy - y0) * q + drop, 3, c); } }
        if (z.hit && root.PFX && root.PFX.hit) { const h = z.hit, x = h.near !== null ? hx + (tx - hx) * h.near : tx + (h.miss ? 8 : 0), y = h.near !== null ? sy - 2 : ty + h.dy; b.save(); b.setTransform(1, 0, 0, 1, 0, 0); root.PFX.hit(b, x * 2, y * 2, Math.min(1, h.t / 0.45), h.miss ? null : P.J.el, h.miss ? "#b8b0a8" : c, 7 + P.h.c); b.restore(); }
      },
    },
  });
  // ================================================================ 유적의 석판 · 흙더미 (docs/HANDS_ON.md 2-3)
  /* 석판은 왼쪽 끝을 들어 오른쪽으로 넘긴다. 도트마다 어느 면인지 센다: 윗면(새긴 무늬 · 이끼), 옆면, 넘어가면 흙 묻은 밑면. a 0 누움 → 1 곧추섬 → 2 넘어감 */
  const SW = 40, SD = 19, ST = 6, FACE = ["#c7bca0", "#b0a489", "#857f6b"], SIDE = ["#857f6b", "#645f52"], BACK = ["#8a7a62", "#6c5c48", "#4e3e30"], EARTH = ["#6a4a30", "#4c3220"];
  function slabPic(a) {
    const k = Math.round(a * 14), W = SW * 2 + ST * 2 + 6, H = SW + SD + ST + 4, hx = SW + ST + 3, base = H - 3, key = "relicslab" + k; let M = slabPic[k];
    if (!M) {
      M = slabPic[k] = Array(W * H).fill(null); const t = k / 14 * Math.PI / 2, c = Math.cos(t), s = Math.sin(t), up = c < 0 ? -ST * c : 0, hn = (x, y) => { const v = Math.sin(x * 12.9 + y * 78.2) * 43758.5; return v - Math.floor(v); };
      const put = (u, th, v, col) => { const x = Math.round(hx - u * c + th * s), y = Math.round(base - v - (u * s + th * c + up)); if (x > 0 && y > 0 && x < W - 1 && y < H - 1) M[y * W + x] = col; };
      for (let v = SD; v >= 0; v -= 0.5) {
        if (c > 0.02) for (let u = 0; u <= SW; u += 0.5) { const e = Math.min(u, SW - u, v, SD - v), r = Math.hypot(u - SW / 2, (v - SD / 2) * 1.5), rune = (r > 7.4 && r < 9) || (r < 6 && Math.abs(u - SW / 2) < 0.8) || (r < 6 && Math.abs(v - SD / 2 - Math.abs(u - SW / 2) * 0.5) < 0.6), crack = Math.abs(u - 31 - Math.sin(v * 0.8) * 1.6) < 0.6 && v > 7, moss = Math.sin(u * 0.33 + 1) + Math.sin(v * 0.5 + u * 0.11) > 1.35;
          put(u, ST, v, moss ? (hn(u | 0, v | 0) < 0.5 ? "#6f7a3c" : "#5c6832") : e < 1.5 ? (v > SD / 2 || u > SW / 2 ? FACE[0] : FACE[2]) : rune || crack ? FACE[2] : FACE[1]); }
        else for (let u = 0; u <= SW; u += 0.5) { const q = hn(Math.floor(u / 3), Math.floor(v / 2.5)); put(u, 0, v, q < 0.22 ? BACK[2] : q > 0.8 ? BACK[0] : BACK[1]); }
        if (s > 0.02) for (let th = 0; th <= ST; th += 0.5) put(SW, th, v, v > SD - 2 ? SIDE[1] : FACE[0]);
      }
      for (let u = 0; u <= SW; u += 0.5) for (let th = 0; th <= ST; th += 0.5) put(u, th, 0, hn(Math.floor(u / 5), th | 0) < 0.16 ? SIDE[1] : (c >= 0 ? th > ST - 1.5 : th < 1.5) ? FACE[1] : SIDE[0]);
      const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : M[y * W + x]), edge = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) edge.push(y * W + x); for (const i of edge) M[i] = OUT;
    }
    return { im: draw(key, W, H, (x, y) => M[y * W + x]), hx: hx / 2, base: base / 2 };
  }
  const finding = (i) => { const P = K.P; return P && P.X === MAKE && P.J.find === i ? P : null; };
  Play.dugAt = (w, i) => { const e = G.ext(w), lt = (e.looted || {})[i]; return lt !== undefined ? w.day - lt < 15 : ((finding(i) || {}).h || (e.half || {})["dig:" + i] || { i: 0 }).i > 0; };   /* 판 자리는 보름쯤 지나면 풀이 덮는다 */
  /** 석판(slab)이나 흙더미 하나. 손대기 전 · 하던 중 · 뒤진 뒤 */
  Play.drawFind = (V, b, w, i, slab) => {
    const e = G.ext(w), P = finding(i), h = P ? P.h : (e.half || {})[(slab ? "ruin:" : "dig:") + i], done = (e.looted || {})[i] !== undefined, [x, y] = V.toBuf((i % G.MW) + 0.5, Math.floor(i / G.MW) + 0.6), n = h ? h.n[h.n.length - 1] : 1, d = done ? 1 : h && h.k === h.n.length - 1 ? h.i / n : 0;
    if (!slab) { K.pit(b, x, y, Math.round(d * 4), 4, K.SOIL[0].col); return; }
    const a = done || (h && h.k > 0) ? 2 : P && P.z && P.z.a ? P.z.a : 0, q = slabPic(a), X = half(x + SW / 4), Y = half(y + SD / 4);
    if (a > 0.04) { b.fillStyle = OUT; b.fillRect(X - SW / 2 - 0.5, Y - SD / 2 + 0.5, SW / 2 + 0.5, SD / 2 + 0.5); b.fillStyle = EARTH[1]; b.fillRect(X - SW / 2, Y - SD / 2 + 1, SW / 2 - 0.5, SD / 2 - 0.5); b.fillStyle = EARTH[0]; for (let k = 0; k < 16; k++) b.fillRect(half(X - SW / 2 + 1 + (k * 7.3 % (SW / 2 - 4))), half(Y - SD / 2 + 2.5 + (k * 3.7 % (SD / 2 - 4))), 2, 1); if (d > 0) { const r = (rx, ry, c) => { b.fillStyle = c; b.beginPath(); b.ellipse(X - SW / 4, Y - SD / 4 + 0.5, rx, ry, 0, 0, Math.PI * 2); b.fill(); }; r(3 + d * 4.5, 1.4 + d * 2, EARTH[0]); r(2 + d * 4.5, 0.8 + d * 2, "#22140c"); for (let k = 0; k < d * 7; k++) dot(b, X - SW / 2 - 1 + (k * 5.3 % 17), Y + 0.5 + (k % 2), 1.5, EARTH[k % 2]); } }   /* 석판이 덮고 있던 축축한 흙 */
    if (a > 0.05 && a < 1.95) { b.fillStyle = "rgba(20,12,8,0.28)"; const c = Math.cos(a * Math.PI / 2) * SW / 2; b.fillRect(Math.min(X, X - c), Y - SD / 2 + 1, Math.abs(c), SD / 2); }
    K.put(b, q.im, X - q.hx, Y - q.base);
  };
  const soilOf = (P) => (P.s.of === "hand" ? K.SOIL[0] : P.h.i >= P.n - 1 ? { ...K.LID, c: 0.42, k: 0.11 } : K.SOIL[(P.J.find + P.h.i) % 3]);
  Object.assign(STEP, {
    rock: {   /* 석판 들추기: 누르면 들어 올린다. 힘은 금세 빠지니 떼고, 내려앉았다 튀어 오를 때 다시 민다. 흔들릴수록 땅에서 헐거워진다 */
      word: () => "들추기", init(P) { P.z = { a: 0, v: 0, g: 1, lo: 0, n: 0 }; },
      press(P, w, down) { const z = P.z; if (!down || z.a >= 1) return; z.n++; z.lo = Math.min(0.55, z.lo + 0.045); snd("creak", 0.4 + z.a * 0.5); G.spend(w, 1, 0.4); },
      step(P, w, dt) {
        const z = P.z; if (P.ph === "rest") return; const c = Math.cos(z.a * Math.PI / 2), up = z.a < 1;
        z.g = clamp(z.g + (P.hold ? -dt / 0.5 : dt / 0.6), 0, 1); z.v += (-3.2 * (up ? 1 - z.lo : 1.6) * c + (up && P.hold ? (7.3 + P.J.lv * 0.15) * z.g : 0) - 0.5 * z.v) * dt; z.a += z.v * dt;
        if (z.a <= 0) { if (z.v < -0.45) { snd("thud", 0.4); jolt(0.05); K.dust(P.at.x - 0.6, P.at.y + 0.2, 3); } z.v = z.v < -0.25 ? -z.v * 0.55 : 0; z.a = 0; }
        if (z.a >= 1 && z.a - z.v * dt < 1) { P.hold = false; snd("whoosh"); z.v = Math.max(z.v, 0.7); }
        if (z.a >= 2) { z.a = 2; snd("thud"); snd("dull"); jolt(0.24); for (const q of [0.7, 1.2, 1.7]) K.dust(P.at.x + q, P.at.y + 0.2, 6); unit(P, w, 1 - Math.max(0, z.n - 4) * 0.08); }
      },
      pose: (P) => ({ pose: P.z.a >= 1 ? 0 : P.z.a > 0.55 ? "raise0" : P.z.a > 0.22 ? "stir1" : P.hold ? "crouch0" : "crouch1" }), draw() {},
      gauge(P, V, b, w) { if (P.ph === "rest" || P.z.a >= 1) return; const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y); K.meter(b, sx, sy - 41, 34, P.z.g, (q) => (q < 0.3 ? "hot" : "good"), true); },
    },
    dig: {   /* 파기: 힘을 재어 내리친다. 괭이로 마지막 한 번은 살살 (세게 찍으면 묻힌 것이 부서진다) */
      word: () => "파기", init(P) { P.z = {}; }, press(P, w, down) { K.press(P, w, down); },
      step(P, w, dt) { const S = soilOf(P), hand = P.s.of === "hand", last = P.h.i >= P.n - 1; if (P.ph === "rest") return;
        K.swing(P, w, dt, S.c, S.k + P.J.lv * 0.01, (o) => { snd(hand ? "pickup" : S === K.SOIL[1] ? "pick" : "hoe", 0.6); jolt(hand ? 0.04 : o ? 0.06 : 0.12); K.dust(P.at.x, P.at.y, o ? 3 : 6);
          if (last && o > 0 && !hand) { P.h.crack = true; unit(P, w, 0.2); return; } P.z.half = (P.z.half || 0) + (o ? 0.5 : 1); if (P.z.half >= 1) { P.z.half = 0; unit(P, w, o ? 0.5 : 1); } else G.spend(w, 3, 1); }, hand ? 0.8 : 0.95); },
      pose: (P) => (P.s.of === "hand" ? { pose: P.ph === "raise" ? "crouch0" : "crouch1" } : K.swingPose(P, "hoe")), draw() {}, gauge(P, V, b, w) { const S = soilOf(P); K.force(P, V, b, w, S.c, S.k + P.J.lv * 0.01); },
    },
  });
  /** 나란히 일하는 사람의 몸짓 */
  const MATE = { tap: (t) => ({ prop: "hammer", pose: t % 1.2 < 0.75 ? "ham0" : t % 1.2 < 0.85 ? "ham2" : "ham1" }), beat: (t) => ({ pose: t % 0.9 < 0.2 ? "crouch0" : "crouch1" }), roast: (t) => ({ pose: "crouch1" }), boil: (t) => ({ prop: "ladle", pose: ["stir0", "stir2", "stir1", "stir2"][Math.floor(t * 3) % 4] }), flow: (t) => ({ prop: "book", pose: t % 3 < 2.2 ? "stir0" : "stir1" }), cast: () => null };
  const brew = (J) => { const a = (ITEMS[J.out] || {}).art; return a && /^#[0-9a-f]{6}$/i.test(a[1]) ? a[1] : "#c88a4a"; };

  // ================================================================ 한 판: 차례를 이어 하고, 자리가 다르면 걸어간다
  function enter(P, w) {
    if (P.h.i >= P.h.n[P.h.k]) { P.h.k++; P.h.i = 0; } if (P.h.k >= P.L.length) return finish(P, w); const s = P.s = P.L[P.h.k], q = spot(w, P.J, s, P.base); P.at = q.at; P.on = q.on; P.n = P.h.n[P.h.k]; P.face = q.dir; P.room = !!G.insideBuilding(w); P.hold = false; P.with = q.with || P.with; P.met = false; STEP[s.kind].init(P, w); P.to = q;
    if (Math.hypot(q.x - w.ppos.x, q.y - w.ppos.y) > 0.4) { const L = G.findPath(w, w.ppos.x, w.ppos.y, Math.floor(q.x), Math.floor(q.y), 4000) || []; P.way = [...L.slice(0, -1), [q.x, q.y]]; P.ph = "walk"; P.t = 0; } else settle(P, w);
  }
  function settle(P, w) { w.ppos.x = P.to.x; w.ppos.y = P.to.y; P.dir = P.face; G.ext(w).facing = P.dir; P.ph = "stand"; P.t = 0; }
  function finish(P, w) {
    const h = P.h, q = h.s / Math.max(1, h.c), J = P.J; if (J.done) { K.end(); J.done(q); return; } const food = J.out && ITEMS[J.out].food; K.end(); { const k = J.help !== undefined && G.walkers.get(J.help); if (k) k.come = null; } J.crack = h.crack; const burnt = !!food && h.burn >= h.c, r = G.makeEnd(w, J, q, burnt); if (r.got === false || J.find !== undefined) snd(r.got === false ? "dull" : "good"); else G.rankDone(burnt ? 0 : q); G.log(w, r.text, r.loud && r.got === false ? "good" : "quiet", "think"); if (Play.onDone) Play.onDone(r);
  }
  /** 함께 일하는 사람을 제자리로: 집 앞으로는 제 발로 걸어오고(beckon), 탑주는 위층에 있었으면 계단으로 내려온다 */
  function join(P, w, dt) {
    const id = P.J.mate, k = id !== undefined && P.with ? G.walkers.get(id) : null, T = P.with; if (!k || A.asleep(w, w.npcs[id])) { P.mate = undefined; return; }
    if (P.J.help !== undefined && P.mate === undefined) { if (!k.inside && Math.hypot(k.x - T.x, k.y - T.y) < 1.2) P.mate = id; else G.beckon(w, id, Math.floor(T.x), Math.floor(T.y), T.dir); return; }
    const bd = G.insideBuilding(w), f = w.ppos.f || 0; if (P.J.el && (!bd || !k.inside || k.bd !== bd.id)) { P.mate = undefined; return; } P.mate = id; if (bd && (k.f || 0) !== f) { const s = G.stairsOn(bd, f, (k.f || 0) > f ? 1 : -1); k.f = k.tf = f; if (s) { k.x = bd.x + s[0] + 0.5; k.y = bd.y + s[1] + 0.6; } }
    const d = Math.hypot(T.x - k.x, T.y - k.y), go = 2.2 * dt; P.met = d <= go; if (P.met) { k.x = T.x; k.y = T.y; k.dir = T.dir; return; } k.dir = Math.abs(T.x - k.x) > Math.abs(T.y - k.y) ? (T.x < k.x ? "left" : "right") : T.y < k.y ? "up" : "down"; k.x += (T.x - k.x) / d * go; k.y += (T.y - k.y) / d * go;
  }
  const MAKE = {
    mate: (P) => { if (!P.met) return { pose: "w" + Math.floor(K.now * 11) % 8 }; if (P.s.kind === "cast") return { pose: P.z.demo !== null ? (P.z.demo < 1 ? "raise1" : P.z.demo < 1.4 ? "raise0" : 0) : P.z.rock > 0 ? "wave1" : 0 }; return P.ph === "walk" ? null : (MATE[P.s.kind] || ((t) => ({ pose: Math.floor(t * 2.2) % 2 ? "stir0" : "stir1" })))(K.now); },
    get word() { const P = K.P; return P && P.s ? STEP[P.s.kind].word(P) : "제작"; },
    press(P, w, down) { if (P.ph !== "walk" && P.ph !== "rest") STEP[P.s.kind].press(P, w, down); },
    step(P, w, dt) {
      if (w.player.energy < 1) return Play.stop(); if (P.J.mate !== undefined) join(P, w, dt);
      if (P.ph === "walk") { const q = P.way[0], d = Math.hypot(q[0] - w.ppos.x, q[1] - w.ppos.y), go = dt * 3.4; if (d <= go) { P.way.shift(); w.ppos.x = q[0]; w.ppos.y = q[1]; if (!P.way.length) settle(P, w); return; } P.dir = G.ext(w).facing = K.toward(w, q[0], q[1]); w.ppos.x += (q[0] - w.ppos.x) / d * go; w.ppos.y += (q[1] - w.ppos.y) / d * go; return; }
      if (P.ph === "rest") { if (P.s.kind !== "tap") STEP[P.s.kind].step(P, w, dt); if (P.t < 0.5) return; return enter(P, w); }
      STEP[P.s.kind].step(P, w, dt);
    },
    pose: (P) => (P.ph === "walk" ? { pose: "w" + Math.floor(P.t * 11) % 8 } : STEP[P.s.kind].pose(P)),
    quit(P) { const k = P.J.help !== undefined && G.walkers.get(P.J.help); if (k) k.come = null; },
    draw(P, V, b, w) { if (P.ph !== "walk") STEP[P.s.kind].draw(P, b, V, w); }, gauge(P, V, b, w) { if (P.ph !== "walk") STEP[P.s.kind].gauge(P, V, b, w); },
  };
  /** 일의 한 단계를 같은 손일로 (handwork.js step:make). 재료와 시간은 그 일이 셈한다. h 하다 만 것. 반환: 지금의 h */
  Play.makeStep = (w, o, h, done) => {
    const J = { name: "", needs: {}, kin: "step", key: "step", mins: 0, energy: 6, lv: 1, ...o, done }, L = parse(J), n = L.map((s) => s.n); if (!h) h = { k: 0, i: 0, s: 0, c: 0, n };
    enter(Play.begin(w, MAKE, { J, L, h, all: n.reduce((a, q) => a + q, 0), m: 0, quick: 1, base: null }), w); return h;
  };
  /** 만들기 시작. 반환: 못 하면 { no 까닭 }, 되면 { x, y 설 자리, run() } */
  Play.make = (w, id) => {
    const why = G.blockedReason(w); if (why) return { no: why }; if (id.startsWith("craft:")) { const c = G.recipes(w).find((x) => x.r.id === id.slice(6)); if (!c || !c.ok) return { no: (c && (c.where || (c.lack.length && `재료가 부족하다: ${c.lack.join(", ")}`))) || "기력이 부족하다" }; }
    if (id.startsWith("t_") && w.ppos.f) return { no: "1층 연구실에서 할 수 있다." };
    if (w.player.energy < 2) return { no: "기력이 부족하다." }; const J = G.makeJob(w, id), L = parse(J), e = G.ext(w), s0 = L[(G.halfOf(w, J.key) || { k: 0 }).k], q = spot(w, J, s0); if (J.help !== undefined && q.with) G.beckon(w, J.help, Math.floor(q.with.x), Math.floor(q.with.y), q.with.dir);
    return { x: q.x, y: q.y, run() {
      const ease = J.find !== undefined ? 1 : 1 - Math.min(0.5, ((e.makeN || {})[J.kin] || 0) * 0.1), n = L.map((s) => (s.kind === "roast" ? s.n : Math.max(Math.min(2, s.n), Math.round(s.n * ease))));   /* 만들어 본 물건은 손이 덜 간다 (절반까지) */
      let h = G.halfOf(w, J.key); if (!h) { for (const [k, c] of Object.entries(J.needs)) if (!G.has(w, k, c)) return; for (const [k, c] of Object.entries(J.needs)) G.take(w, k, c); if (J.start) J.start(); h = (e.half = e.half || {})[J.key] = { k: 0, i: 0, s: 0, c: 0, n }; }
      if (h.n.length !== L.length) Object.assign(h, { k: 0, i: 0, n });   /* 예전 저장: 차례가 바뀐 제작법 */
      const all = h.n.reduce((a, n) => a + n, 0), P = Play.begin(w, MAKE, { J, L, h, all, m: 0, quick: all / L.reduce((a, s) => a + s.n, 0), base: q.on === "ground" ? q : null }); enter(P, w);
    } };
  };
  /** 미션 창의 '지금 하는 일' (game.js workNow) */
  Play.making = () => { const P = K.P; if (!P || P.X !== MAKE || P.J.done) return null; return { name: P.J.title || `${P.J.name} 제작`, now: MAKE.word, who: P.J.order ? P.J.order.for : P.J.help ?? null, note: "", list: P.L.map((s, i) => ({ t: s.kind === "roast" ? (s.of === "iron" ? "달구기" : "굽기") : s.kind === "boil" ? "끓이기" : STEP[s.kind].word({ s }), n: `${i < P.h.k ? P.h.n[i] : i === P.h.k ? P.h.i : 0}/${P.h.n[i]}`, done: i < P.h.k, on: i === P.h.k })) }; };
})(typeof window !== "undefined" ? window : globalThis);
