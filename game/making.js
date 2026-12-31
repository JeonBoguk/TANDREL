/* 손으로 만들기 (docs/HANDS_ON.md 2): 도구 · 가구 · 음식 · 약 · 일터 설비를 그 자리에서 손으로 만든다.
 * 차례(how)는 제작법(content.js)과 설비 표(game.js GEAR)에 적는다: "tap.stone:3 bind:3" = 종류.재질:횟수.
 *   tap 두드리기 · line 선 따라 자르기 · weave 엮기(bind 묶기) · beat 찧기 · roast 굽기(roast.iron 달구기) · boil 끓이기
 * 재료는 손을 댈 때 쓰고, 자리를 뜨면 하다 만 것이 그대로 남는다(ext.half). 셈과 결과는 game.js makeJob · makeEnd. */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game, Play = root.Play; if (!A || !G || !Play) return;
  const K = Play.kit, { clamp, snd, jolt, dot, draw, stump, shadow, open, seen, OUT } = K, ITEMS = G.ITEMS;
  const parse = (J) => (J.how || "tap:4").split(" ").map((s) => { const [a, n] = s.split(":"), [kind, of] = a.split("."); return { kind, of: of || "", n: +n }; });
  const icon = (id) => (id && ITEMS[id] ? root.WorldView.icon(id === "fish" ? "trout" : id) : null), half = (v) => Math.round(v * 2) / 2;
  const pick = (J, L) => L.find((id) => id in J.needs);
  const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const wide = (P) => 0.1 + P.J.lv * 0.012;   /* 알맞은 폭: 솜씨가 늘수록 넓다 */

  // ================================================================ 자리: 대장간은 화덕 앞과 모루 옆, 작업대는 그 옆, 나머지는 서 있는 곳 가까운 빈 땅
  function ground(w) {
    const X = Math.floor(w.ppos.x), Y = Math.floor(w.ppos.y), room = G.insideBuilding(w), fine = (x, y) => (room ? G.walkable(w, x, y) && G.MAP.solid[G.MAP.I(x, y)] === G.MAP.solid[G.MAP.I(X, Y)] : open(w, x, y));
    for (const see of room ? [false] : [true, false]) for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = X + dx, y = Y + dy; if (!fine(x, y) || (see && !seen(w, x, y))) continue;
      for (const s of [1, -1]) if (fine(x + s, y) && (!see || seen(w, x + s, y)) && (!r || G.findPath(w, w.ppos.x, w.ppos.y, x, y, 4000))) return { x: x + 0.5, y: y + 0.6, dir: s > 0 ? "right" : "left", at: { x: x + 0.5 + s * 1.05, y: y + 0.62 }, on: "ground" };
    }
    return { x: w.ppos.x, y: w.ppos.y, dir: "right", at: { x: w.ppos.x + 1.05, y: w.ppos.y }, on: "ground" };
  }
  /** 작업대 앞: 등으로 가리지 않게 왼쪽으로 비켜 선다 */
  const bench = (w) => { const at = G.benchAt(w); return { x: at.x - 0.75, y: at.y + 0.45, dir: "up", at, on: "bench" }; };
  function spot(w, J, s, was) {
    const bd = G.insideBuilding(w), fire = s.kind === "roast" || s.kind === "boil";
    if (J.gear && bd && bd.kind === "forge") return fire ? { x: bd.x + 1, y: bd.y + 2.45, dir: "up", at: { x: bd.x + 1, y: bd.y + 2 }, on: "furnace" } : { x: bd.x + 4.45, y: bd.y + 2.8, dir: "left", at: { x: bd.x + 3.5, y: bd.y + 2.86 }, on: "anvil" };
    if ((J.station || J.build) && !fire) return bench(w);
    return was || ground(w);
  }

  // ================================================================ 그림
  const IRON = ["#6e7686", "#4c5262", "#343846"], ROCK = ["#c4bfb4", "#9a958a", "#726c64"], PLANK = ["#dcac6c", "#c08c50", "#94643a"], SKIN = ["#c89468", "#a87448", "#80542f"];
  const CLOTH = { "": ["#e6d08c", "#c8ac60", "#987a3c"], wool: ["#fbf6ea", "#e2dac8", "#b4aa96"], dye: ["#e6d08c", "#c8ac60", "#987a3c"], hide: SKIN }, DYE = ["#d88a78", "#b85c4c", "#8c4036"];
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
    if (P.s.of === "iron" || "iron_bar" in J.needs) return bar(b, x, y - top + 2.5, P.s.of === "iron" && P.s.kind === "tap" ? 0.78 - 0.4 * k : 0, (P.h.n.slice(0, P.h.k).reduce((a, n) => a + n, 0) + P.h.i) / P.all);
    const of = P.s.of, to = icon(J.out), made = to && last && (!one || k >= 0.5), from = of === "stone" ? "stone" : of === "rune" ? Object.keys(J.needs)[0] : pick(J, ["wood", "branch", "stone"]) || Object.keys(J.needs)[0], im = made ? rough(to, J.out, one ? k * 2 - 1 : k, of) : icon(from);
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
  const TAPS = [0.74, 0.62, 0.82, 0.68, 0.78];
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
        const z = P.z, im = slab(P.s.of, z.W * 2 + 2, LINE_H * 2 + 2), [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), X = half(sx - z.W / 2), Y = half(sy - 41 - LINE_H); K.put(b, im, X - 1, Y - 1);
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
      pose: (P) => ({ pose: P.ph === "pull" ? "stir1" : "stir0" }), draw(P, b, V, w) { if (P.on === "bench") piece(P, b, V, w); },
      gauge(P, V, b, w) {
        const z = P.z, c = CLOTH[P.s.of] || CLOTH[""], bind = P.s.kind === "bind", R = 3, H = P.n * R, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), X = half(sx - z.W / 2), Y = half(sy - 41 - H);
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
          K.put(b, board(), x - 8.5, y - 6.5); const L = Object.keys(P.J.needs).slice(0, 2), t = k * L.length, X = (q) => x + (q - (L.length - 1) / 2) * 8, cur = Math.min(L.length - 1, Math.floor(t));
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
        const id = pick(P.J, ["meat", "fish"]) || Object.keys(P.J.needs)[0], im = icon(id); if (im) { const c = toned(im, id, v), s = Math.max(0.15, f) * 11; b.drawImage(c, half(x - 5.5), half(y - 10.5 - s / 2), 11, half(s)); } if (z.v > 0.4) steam(b, x, y - 15, 3, 0.45);
      },
      gauge(P, V, b, w) { const z = P.z, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y); if (P.s.of === "iron") bar(b, sx, sy - 50, z.a > 0 ? z.v0 : z.v, 0, 2); K.meter(b, sx, sy - 41, 34, z.a > 0 ? 0 : z.v, (q) => (q < 0.62 ? "calm" : q <= 0.84 ? "good" : "hot"), true); },
    },
    boil: {   /* 누르고 있으면 부채질: 끓는 자리에 불을 붙들어 둔다 */
      word: () => "부채질", press() {}, init(P) { P.z = { v: 0.15, u: 0, p: 0, bad: 0 }; },
      step(P, w, dt) {
        const z = P.z, k = wide(P) + 0.04, c = z.c = 0.6 + Math.sin(P.t * 0.55) * 0.13; z.u = clamp(z.u + ((P.hold ? 0.95 : -0.75) - z.u * 1.6) * dt, -0.5, 0.6); z.v = clamp(z.v + z.u * dt, 0, 1); if (z.v <= 0 || z.v >= 1) z.u = 0; z.tk = (z.tk || 0) + dt; if (P.hold && z.tk > 0.3) { z.tk = 0; snd("whoosh"); }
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
  const brew = (J) => { const a = (ITEMS[J.out] || {}).art; return a && /^#[0-9a-f]{6}$/i.test(a[1]) ? a[1] : "#c88a4a"; };

  // ================================================================ 한 판: 차례를 이어 하고, 자리가 다르면 걸어간다
  function enter(P, w) {
    if (P.h.i >= P.h.n[P.h.k]) { P.h.k++; P.h.i = 0; } if (P.h.k >= P.L.length) return finish(P, w); const s = P.s = P.L[P.h.k], q = spot(w, P.J, s, P.base); P.at = q.at; P.on = q.on; P.n = P.h.n[P.h.k]; P.face = q.dir; P.room = !!G.insideBuilding(w); P.hold = false; STEP[s.kind].init(P, w); P.to = q;
    if (Math.hypot(q.x - w.ppos.x, q.y - w.ppos.y) > 0.4) { const L = G.findPath(w, w.ppos.x, w.ppos.y, Math.floor(q.x), Math.floor(q.y), 4000) || []; P.way = [...L.slice(0, -1), [q.x, q.y]]; P.ph = "walk"; P.t = 0; } else settle(P, w);
  }
  function settle(P, w) { w.ppos.x = P.to.x; w.ppos.y = P.to.y; P.dir = P.face; G.ext(w).facing = P.dir; P.ph = "stand"; P.t = 0; }
  function finish(P, w) {
    const h = P.h, q = h.s / Math.max(1, h.c), J = P.J, food = J.out && ITEMS[J.out].food; K.end(); const burnt = !!food && h.burn >= h.c, r = G.makeEnd(w, J, q, burnt); snd(burnt ? "dull" : q >= 0.9 ? "great" : "good"); G.log(w, r.text, r.loud ? "good" : "quiet", "think"); if (Play.onDone) Play.onDone(r);
  }
  const MAKE = {
    get word() { const P = K.P; return P && P.s ? STEP[P.s.kind].word(P) : "제작"; },
    press(P, w, down) { if (P.ph !== "walk" && P.ph !== "rest") STEP[P.s.kind].press(P, w, down); },
    step(P, w, dt) {
      if (w.player.energy < 1) return Play.stop();
      if (P.ph === "walk") { const q = P.way[0], d = Math.hypot(q[0] - w.ppos.x, q[1] - w.ppos.y), go = dt * 3.4; if (d <= go) { P.way.shift(); w.ppos.x = q[0]; w.ppos.y = q[1]; if (!P.way.length) settle(P, w); return; } P.dir = G.ext(w).facing = K.toward(w, q[0], q[1]); w.ppos.x += (q[0] - w.ppos.x) / d * go; w.ppos.y += (q[1] - w.ppos.y) / d * go; return; }
      if (P.ph === "rest") { if (P.s.kind !== "tap") STEP[P.s.kind].step(P, w, dt); if (P.t < 0.5) return; return enter(P, w); }
      STEP[P.s.kind].step(P, w, dt);
    },
    pose: (P) => (P.ph === "walk" ? { pose: "w" + Math.floor(P.t * 11) % 8 } : STEP[P.s.kind].pose(P)),
    draw(P, V, b, w) { if (P.ph !== "walk") STEP[P.s.kind].draw(P, b, V, w); }, gauge(P, V, b, w) { if (P.ph !== "walk") STEP[P.s.kind].gauge(P, V, b, w); },
  };
  /** 만들기 시작. 반환: 못 하면 { no 까닭 }, 되면 { x, y 설 자리, run() } */
  Play.make = (w, id) => {
    const why = G.blockedReason(w); if (why) return { no: why }; if (id.startsWith("craft:")) { const c = G.recipes(w).find((x) => x.r.id === id.slice(6)); if (!c || !c.ok) return { no: (c && (c.where || (c.lack.length && `재료가 부족하다: ${c.lack.join(", ")}`))) || "기력이 부족하다" }; }
    const J = G.makeJob(w, id), L = parse(J), e = G.ext(w), s0 = L[(G.halfOf(w, J.key) || { k: 0 }).k], q = spot(w, J, s0);
    return { x: q.x, y: q.y, run() {
      const ease = 1 - Math.min(0.5, ((e.makeN || {})[J.kin] || 0) * 0.1), n = L.map((s) => (s.kind === "roast" ? s.n : Math.max(Math.min(2, s.n), Math.round(s.n * ease))));   /* 만들어 본 물건은 손이 덜 간다 (절반까지) */
      let h = G.halfOf(w, J.key); if (!h) { for (const [k, c] of Object.entries(J.needs)) if (!G.has(w, k, c)) return; for (const [k, c] of Object.entries(J.needs)) G.take(w, k, c); h = (e.half = e.half || {})[J.key] = { k: 0, i: 0, s: 0, c: 0, n }; }
      if (h.n.length !== L.length) Object.assign(h, { k: 0, i: 0, n });   /* 예전 저장: 차례가 바뀐 제작법 */
      const all = h.n.reduce((a, n) => a + n, 0), P = Play.begin(w, MAKE, { J, L, h, all, m: 0, quick: all / L.reduce((a, s) => a + s.n, 0), base: q.on === "ground" ? q : null }); enter(P, w);
    } };
  };
  /** 미션 창의 '지금 하는 일' (game.js workNow) */
  Play.making = () => { const P = K.P; if (!P || P.X !== MAKE) return null; return { name: `${P.J.name} 제작`, now: MAKE.word, who: P.J.order ? P.J.order.for : null, note: "", list: P.L.map((s, i) => ({ t: s.kind === "roast" ? (s.of === "iron" ? "달구기" : "굽기") : s.kind === "boil" ? "끓이기" : STEP[s.kind].word({ s }), n: `${i < P.h.k ? P.h.n[i] : i === P.h.k ? P.h.i : 0}/${P.h.n[i]}`, done: i < P.h.k, on: i === P.h.k })) }; };
})(typeof window !== "undefined" ? window : globalThis);
