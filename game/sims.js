/* 업무 조작 화면 (window.Sims)
 * 업무(works)는 단계의 나열이고, 단계마다 조작 부품(tool) 하나를 쓴다. 이 파일은 부품의 '손'(플레이어가 직접 하는 화면)과
 * 단계를 차례로 이어 주는 진행기다. 부품의 자동 점수(주민·맡기기)는 engine.js의 TOOL_AUTO에 있다.
 *
 * 새 부품 더하기:
 *   Sims.register("id", { name, how: "조작 설명 한 줄", play(ctx) { ...; return 정리함수; } })
 *   ctx = { box(그릴 곳), p(단계 값), lv(솜씨 1~4), ease(솜씨에 따른 여유 배수), done(점수 0~1), press(콜백 등록) }
 *   그리고 엔진에 자동 점수 모델: Asteria.registerTool("id", (p, lv, rng, n) => 0~1)
 * 둘 다 있어야 그 부품을 쓰는 업무가 열린다.
 *
 * 입력: Space(또는 화면 누르기) = 누르기. 연마는 ←/→ 또는 화면 왼쪽·오른쪽. 선 따라가기는 끌기. Esc = 그만두기 */
(function (root) {
  "use strict";
  const G = root.Game, A = root.Asteria;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const css = (name) => (root.getComputedStyle ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : "") || "#888";
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined) e.setAttribute(k, v); }
    for (const c of kids.flat()) if (c !== null && c !== undefined) e.append(c.nodeType ? c : String(c));
    return e;
  };

  /** 그림판: 폭에 맞춘 캔버스와 색 */
  function stage(box, h = 120, full = false) {
    const c = el("canvas", { class: "simcv", role: "img" });
    box.append(c);
    const cs = root.getComputedStyle ? getComputedStyle(box) : null, inner = (box.clientWidth || 364) - (cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 0);
    const dpr = root.devicePixelRatio || 1, W = full ? Math.max(240, box.clientWidth || 640) : Math.max(240, Math.min(720, inner - 4));
    c.width = W * dpr; c.height = h * dpr; c.style.width = W + "px"; c.style.height = h + "px";
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    const col = { bg: css("--sunk"), line: css("--line-2"), text: css("--text"), dim: css("--text-3"), zone: css("--ok"), accent: css("--accent"), warn: css("--warn"), bad: css("--danger") };
    return { c, g, W, H: h, col };
  }
  /** 매 프레임 (초 단위 dt, 경과 t). stop()으로 멈춘다 */
  function loop(fn) {
    let on = true, last = performance.now(), t = 0;
    const f = (now) => { if (!on) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; fn(dt, t); if (on) requestAnimationFrame(f); };
    requestAnimationFrame(f);
    return () => { on = false; };
  }
  const bar = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const label = (g, text, x, y, color, align = "left", size = 13) => { g.fillStyle = color; g.font = `${size}px ` + (css("--font") || "sans-serif"); g.textAlign = align; g.fillText(text, x, y); };
  /** 구간을 솜씨만큼 넓힌다 */
  const widen = ([a, b], ease) => { const m = (a + b) / 2, h = ((b - a) / 2) * ease; return [clamp(m - h, 0, 1), clamp(m + h, 0, 1)]; };

  /** 글자 무늬: 씨앗 문자열로 정해지는 5×5 좌우 대칭 도트 (낯선 문자, 증상, 기도문 표식) */
  function glyph(seed) {
    let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const cells = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { h = Math.imul(h ^ (h >>> 13), 1274126177); if ((h >>> 8) % 100 < 48) { cells.push([x, y]); if (x < 2) cells.push([4 - x, y]); } }
    return cells.length < 5 ? glyph(seed + "+") : cells;
  }
  function glyphCanvas(cells, px, color, bg) {
    const c = el("canvas", { class: "glyph" }); const s = 5 * px + 4; c.width = s; c.height = s; c.style.width = s + "px"; c.style.height = s + "px";
    const g = c.getContext("2d"); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, s, s); } g.fillStyle = color; for (const [x, y] of cells) g.fillRect(2 + x * px, 2 + y * px, px, px);
    return c;
  }
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* 말 고르기: 손님의 성격이 원하는 말투. 성격 수치 → 말투와 겉으로 보이는 기색 */
  const TONES = [
    { id: "warm", name: "다정하게", trait: "kindness", cue: ["눈치를 보며 머뭇거린다", "작은 목소리로 겨우 말을 꺼낸다"] },
    { id: "plain", name: "솔직하게", trait: "bravery", cue: ["팔짱을 끼고 본론을 기다린다", "단도직입적으로 묻는다"] },
    { id: "polite", name: "정중하게", trait: "ambition", cue: ["고개를 꼿꼿이 들고 있다", "자기 체면을 신경 쓰는 눈치다"] },
    { id: "calm", name: "차분하게", trait: "greed", cue: ["주위를 두리번거리며 불안해한다", "손익을 따지듯 말을 아낀다"] },
  ];

  /* ================================================================ 일하는 자리 그림 (Fantasy Life i 제작 화면을 본뜸: 미니게임이 곧 그 일터 장면)
   * 위쪽은 일터(벽 · 바닥 또는 하늘 · 땅), 가운데 연장 · 재료와 내 모습, 아래 띠는 조작 판. 맞으면 ! 와 별, 놓치면 ✕ 말풍선.
   * 색은 B 톤(art/art.js RAMP)에서, 그라데이션 없이 단색 도트 */
  const PAL = { k: "#2a2226", D: "#3a3a42", 1: "#55565e", 2: "#868890", 3: "#bfc0c0", w: "#4d362b", x: "#7f5c45", y: "#ad8a68", r: "#c8661c", o: "#f09a30", f: "#ffe9a0",
    b: "#2c4c68", c: "#4a7c9c", d: "#86b2c6", g: "#2e5038", h: "#548050", i: "#92ba70", e: "#5e4230", m: "#9c784e", n: "#caa674", R: "#6a2a2c", T: "#b45a4a", Y: "#d6bc66", W: "#f0eee6", p: "#b7a088", q: "#dccab0", P: "#8a6a94" };
  const SPR = {
    anvil: ["kkkkkkkkkkkkkk.", "k3333333333332k", "kk222222222221k", ".kkkk22222kkkk.", "....k22221k....", "....k22221k....", "...k2222211k...", "..k211111111k..", "..kkkkkkkkkkk.."],
    stump: [".kkkkkkkkkkkk.", "knnnnmmmmnnnnk", "kmnnnnnnnnnnmk", "kkkkkkkkkkkkkk", "kxyxxxwxxyxxwk", "kxyxxxwxxyxxwk", "kkkkkkkkkkkkkk"],
    log: [".kkkk.", "knnnnk", "kkkkkk", "kyxxwk", "kyxxwk", "kyxxwk", "kyxxwk", "kkkkkk"],
    rock: ["....kkkkk.....", "..kk33322kk...", ".k3322222211k.", "k332222222211k", "k322221222111k", "k222222221111k", "k122222211111k", ".k1111111111k.", "..kkkkkkkkkk.."],
    pot: [".kkkkkkkkkkkkkk.", "k22222222222221k", ".k111111111111k.", "k12222222222211k", "k22322222222211k", "k12222222222211k", "k11222222222111k", ".k111111111111k.", "..kk11111111kk..", "..k.kkkkkkkk.k.."],
    oven: [".....kkkkkkkkkk.....", "...kk3332222222kk...", "..k33222222222221k..", ".k3222222222222211k.", ".k3222kkkkkkkk2211k.", "k3222k........k2211k", "k3222k........k2211k", "k2222k........k2111k", "k2222kkkkkkkkkk2111k", "k22222222222222211Dk", "kkkkkkkkkkkkkkkkkkkk"],
    bucket: ["k..........k", "kkkkkkkkkkkk", "kbccccccccbk", "kxxxxxxxxxwk", "kyxxxxxxxxwk", "kwwwwwwwwwwk", "kyxxxxxxxxwk", "kxxxxxxxxxwk", ".kkkkkkkkkk."],
    table: ["kkkkkkkkkkkkkkkkkk", "kyyyyyyyyyyyyyyyyk", "kxxxxxxxxxxxxxxxxk", "kkkkkkkkkkkkkkkkkk", ".kxk..........kxk.", ".kxk..........kxk.", ".kxk..........kxk.", ".kkk..........kkk."],
    stone: [".kkkkkkkkkkkkkk.", "k33333333333332k", "k22222222222221k", "kkkkkkkkkkkkkkkk", "kyxxxxxxxxxxxxwk", "kkkkkkkkkkkkkkkk"],
    candle: [".kk.", "kqqk", "kqpk", "kqpk", "kqpk", "kqpk", "kkkk"],
    thief: ["...kkkk...", "..kDDDDk..", ".kD1kk1Dk.", ".kDkWWkDk.", ".kDkkkkDk.", "..kDDDDk..", ".kkD11Dkk.", "kDDDDDDDDk", "kDkD11DkDk", "kDkDDDDkDk", "kkkDDDDkkk", "..kDDDDk..", "..kDkkDk..", "..kDk.kDk.", "..kkk.kkk."],
  };
  /** 문자 그림 한 장. (x, y)는 왼쪽 위, u는 도트 하나의 크기 */
  function spr(g, rows, x, y, u, flip) {
    for (let j = 0; j < rows.length; j++) { const row = rows[j]; for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === ".") continue; g.fillStyle = PAL[ch]; g.fillRect(Math.round(x + (flip ? row.length - 1 - i : i) * u), Math.round(y + j * u), u, u); } }
  }
  const sprW = (name) => SPR[name][0].length, sprH = (name) => SPR[name].length;
  /** 어떤 일터인가: 단계 이름 · 표시 · 업무 이름 · 행동으로 고른다 */
  const SCENE_RULES = [["quench", /담금|담글/], ["oven", /화덕|꺼내|굽/], ["pan", /뒤집|부치/], ["dough", /반죽|짜기|치즈/], ["candle", /촛불|기도|축복/],
    ["rock", /캐기|쪼개|광석|바위|정을/], ["anvil", /두드리|망치|쇠|날 세|벼리|모루/], ["tree", /베기|장작|나무/],
    ["soil", /갈기|밭|파기|심기|씨|잡초|거름|물 주기|거두|볏단|가을걷이/], ["pot", /불|끓|졸이|달이|데우|우유|탕약|국|차리|소금|약/]];
  const SCENE_DO = { chop: "tree", mine: "rock", till: "soil", dig: "soil", plant: "soil", water: "soil", feed: "soil", reap: "soil", weed: "soil" };
  function sceneOf(s, wk) {
    if (s.tool === "react") return "thief";
    if (s.tool === "trace") return "paper";
    if (s.tool === "grind") return "whet";
    if (SCENE_DO[s.do]) return SCENE_DO[s.do];
    for (const t of [s.name, (s.p || {}).label, wk && wk.name]) if (t) for (const [k, re] of SCENE_RULES) if (re.test(t)) return k;   /* 단계 이름이 먼저, 업무 이름은 나중 */
    return ["gauge", "measure"].includes(s.tool) ? "pot" : s.tool === "grind" ? "whet" : "bench";
  }
  const OUTDOOR = { tree: 1, rock: 1, soil: 1, thief: 1 };
  /** 장면 판: stage + 일터 그림 + 맞음 · 놓침 효과. hud는 아래 조작 띠의 높이 */
  function scene(ctx, hud = 40) {
    const full = !!ctx.full, small = root.innerHeight && root.innerHeight <= 500;
    if (full) hud = 0;
    const fh = full ? Math.max(200, ctx.box.clientHeight || 400) : 0, u = full ? clamp(Math.round(fh / 88), 2, 10) : small ? 2 : 4;
    const S = stage(ctx.box, full ? fh : (small ? 112 : 176) + hud, full), { g, W, H } = S;
    g.imageSmoothingEnabled = false;
    S.u = u; S.full = full; S.kind = ctx.scene || "anvil"; S.floor = full ? Math.round(H * 0.74) : H - hud - 6; S.hudY = H - hud; S.hud = hud; S.fx = [];
    S.cx0 = S.cx = Math.round(W * (full ? 0.52 : 0.56)); // 연장 · 재료 자리
    /* 전체 화면: 이 일의 일자리들이 한 줄로 늘어선다. 단계가 바뀌면 다음 자리가 오른쪽에서 밀려 온다 */
    S.row = full && ctx.row ? ctx.row : null; S.at = ctx.at || 0; S.gap = 40 * u; S.slide = full && ctx.slide ? S.gap : 0;
    const pics = {}, pic = (dir) => { if (!(dir in pics)) { try { pics[dir] = ctx.me && root.drawPerson ? root.drawPerson(ctx.me, dir, 1, true) : null; } catch (e) { pics[dir] = null; } } return pics[dir]; };
    const me = pic("right"), mk = full ? 0.42 : 0.5;
    S.meW = me ? me.width * u * mk : 0; S.meH = me ? me.height * u * mk : 0;
    S.meX = S.cx - (full ? 11 : 13) * u - S.meW / 2; S.bob = 0;
    S.back = (dt = 0) => {
      if (S.slide) { S.slide = Math.max(0, S.slide - Math.max(S.gap * 3, S.slide * 9) * dt); }
      S.cx = S.cx0 + S.slide;
      if (OUTDOOR[S.kind]) {
        bar(g, 0, 0, W, S.floor, S.kind === "thief" ? "#868890" : "#d4e6e4");
        if (S.kind === "thief") { for (let y = 4; y < S.floor; y += 5 * u) for (let x = ((y / (5 * u)) % 2) * 5 * u; x < W; x += 10 * u) { bar(g, x, y, 10 * u - u, 5 * u - u, "#a2a4a8"); } }
        else { for (let x = 0; x < W; x += 9 * u) bar(g, x, S.floor - 9 * u - ((x / u) % 3) * u, 9 * u, 9 * u + ((x / u) % 3) * u, "#3e6840"); bar(g, 0, S.floor - 4 * u, W, 4 * u, "#548050"); }
        bar(g, 0, S.floor, W, S.hudY - S.floor, S.kind === "thief" ? "#80603f" : S.kind === "soil" ? "#80603f" : "#6a9150");
      } else {
        bar(g, 0, 0, W, S.floor, "#cbb69a");
        for (let y = 6 * u; y < S.floor - 4 * u; y += 8 * u) bar(g, 0, y, W, u, "#b7a088");
        bar(g, 0, S.floor - 3 * u, W, 3 * u, "#7f5c45"); bar(g, 0, S.floor, W, S.hudY - S.floor, "#6a4b39");
        for (let x = 12 * u; x < W; x += 24 * u) bar(g, x, S.floor, u, S.hudY - S.floor, "#4d362b");
        if (full) decor(S);
      }
      if (hud) { bar(g, 0, S.hudY, W, H - S.hudY, S.col.bg); bar(g, 0, S.hudY, W, 2, PAL.k); }
      if (S.row) {   /* 다른 일자리 (끝낸 곳은 왼쪽, 다음 곳은 오른쪽) */
        const k0 = S.kind, c0 = S.cx;
        S.row.forEach((k, i) => { if (i === S.at || !k) return; const x = S.cx0 + (i - S.at) * S.gap + S.slide; if (x < -30 * u || x > W + 30 * u) return; S.kind = k; S.cx = x; g.globalAlpha = i < S.at ? 0.55 : 0.85; prop(S, { t: 0, heat: 0.3 }); g.globalAlpha = 1; });
        S.kind = k0; S.cx = c0;
      }
    };
    /** 내 모습 (흔들림 bob) */
    S.person = (dx = 0, dir = "right") => { const im = pic(dir); if (im) g.drawImage(im, Math.round(S.meX - S.meW / 2 + dx), Math.round(S.floor - S.meH + (full ? 6 : 2) * u - S.bob), S.meW, S.meH); };
    /** 연장이 닿는 높이 (맞음 효과 자리) */
    S.top = () => S.floor - ({ anvil: 12, quench: 12, tree: 14, rock: 10, soil: 12, pot: 16, candle: 14, oven: 12, pan: 12, dough: 12, whet: 8, bench: 10 }[S.kind] || 12) * u;
    /** 오른쪽 위 쪽지 (남은 수 · 초) */
    S.tag = (text) => { if (full && ctx.count) { ctx.count(text); return; } S.say(text); };
    /** 말풍선 (내 머리 위): 준비 · 지금! 같은 짧은 신호 */
    S.say = (text) => { g.font = `bold ${small ? 12 : 14}px ` + (css("--font") || "sans-serif"); const w = Math.ceil(g.measureText(text).width) + 16, x = full ? Math.round(S.meX - w / 2) : W - w - 8, y = full ? Math.round(S.floor - S.meH - 10 * u) : 8, h = small ? 20 : 24; bar(g, x - 2, y - 2, w + 4, h + 4, PAL.k); bar(g, x, y, w, h, "#e8dcc6"); g.fillStyle = PAL.k; g.textAlign = "center"; g.fillText(text, x + w / 2, y + h - (small ? 6 : 7)); };
    /** 아래 띠의 판: 이름표(있으면)와 테두리 칸. draw(g, x, y, w, h)로 안을 그린다 */
    S.meter = (name, draw) => {
      if (full) {   /* 누를 표시는 물건 위에 뜬다 (아래 띠가 아니라) */
        const w = Math.round(Math.min(W * 0.4, 70 * u)), h = Math.max(14, 4 * u), x = Math.round(S.cx - w / 2), y = Math.round(Math.min(S.top() - 16 * u, S.floor - S.meH - 4 * u) - h);   /* 연장 위, 내 머리보다 위 */
        S.slot(x, y, w, h); g.save(); g.beginPath(); g.rect(x - 4 - h, y - 8, w + 8 + h * 2, h + 16); g.clip(); draw(g, x, y, w, h); g.restore();
        return;
      }
      g.font = `13px ` + (css("--font") || "sans-serif"); const lw = name ? Math.ceil(g.measureText(name).width) + 14 : 0, x = 12 + lw, y = S.hudY + 10, w = W - 24 - lw, h = S.hud - 20;
      if (name) label(g, name, 12, y + h - 5, PAL.k, "left", 13);
      S.slot(x, y, w, h); g.save(); g.beginPath(); g.rect(x - 4, y - 8, w + 8, h + 16); g.clip(); draw(g, x, y, w, h); g.restore();
    };
    /** 바늘: 테두리 있는 세로 막대 */
    S.needle = (x, y, h, c) => { bar(g, x - 3, y - 6, 6, h + 12, PAL.k); bar(g, x - 2, y - 5, 4, h + 10, c); };
    /** 맞음 · 놓침 효과 */
    S.pop = (good, x = S.cx, y = S.floor - 14 * u, bits) => {
      if (good) { for (let k = 0; k < 5; k++) S.fx.push({ kind: "mark", x, y, a: -2.4 + k * 0.45, t: 0.45 }); for (let k = 0; k < 3; k++) S.fx.push({ kind: "star", x: x + (Math.random() - 0.5) * 30 * u / 3, y: y + (Math.random() - 0.5) * 20, t: 0.55 }); }
      else S.fx.push({ kind: "miss", x: S.meX + S.meW / 2, y: S.floor - S.meH + 4 * u, t: 0.7 });
      for (const c of bits || []) for (let k = 0; k < 3; k++) S.fx.push({ kind: "bit", x, y: y + 6 * u, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 120, c, t: 0.5 });
    };
    S.drawFx = (dt) => {
      for (let i = S.fx.length - 1; i >= 0; i--) {
        const f = S.fx[i]; f.t -= dt; if (f.t <= 0) { S.fx.splice(i, 1); continue; }
        if (f.kind === "mark") { const r0 = 12 * u / 3 + (0.45 - f.t) * 60, ca = Math.cos(f.a), sa = Math.sin(f.a); g.save(); g.translate(f.x + ca * r0, f.y + sa * r0); g.rotate(f.a + Math.PI / 2); bar(g, -u - 1, -3 * u - 1, 2 * u + 2, 4 * u + 2, PAL.k); bar(g, -u, -3 * u, 2 * u, 4 * u, PAL.Y); bar(g, -u - 1, 2 * u, 2 * u + 2, 2 * u + 1, PAL.k); bar(g, -u, 2 * u + 1, 2 * u, u, PAL.Y); g.restore(); }
        else if (f.kind === "star") { const s = u; bar(g, f.x - s, f.y - 3 * s, 2 * s, 6 * s, PAL.f); bar(g, f.x - 3 * s, f.y - s, 6 * s, 2 * s, PAL.f); bar(g, f.x - s, f.y - s, 2 * s, 2 * s, PAL.W); }
        else if (f.kind === "bit") { f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt; bar(g, f.x, f.y, u, u, f.c); }
        else if (f.kind === "miss") { const r = 7 * u / 3 * 2; g.fillStyle = PAL.W; g.strokeStyle = PAL.k; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, r, 0, 7); g.fill(); g.stroke(); g.lineWidth = Math.max(2, u); g.beginPath(); g.moveTo(f.x - r / 2.4, f.y - r / 2.4); g.lineTo(f.x + r / 2.4, f.y + r / 2.4); g.moveTo(f.x + r / 2.4, f.y - r / 2.4); g.lineTo(f.x - r / 2.4, f.y + r / 2.4); g.stroke(); }
      }
    };
    /** 아래 띠: 테두리 있는 칸 */
    S.slot = (x, y, w, h) => { bar(g, x - 2, y - 2, w + 4, h + 4, PAL.k); bar(g, x, y, w, h, "#e8dcc6"); };
    return S;
  }
  /** 일터의 연장 · 재료. heat 0~1(불 · 달굼), hit 0~1(내리친 직후), level 0~1(채운 양) */
  function prop(S, { heat = 0.4, hit = 0, level = 0, t = 0, side = 0, target = null, over = false, done = null } = {}) {
    const { g, u, cx, floor } = S, at = (name) => [cx - (sprW(name) * u) / 2, floor - sprH(name) * u];
    const flame = (x, y, w, h) => { // 불꽃: 세 톤 기둥
      const n = Math.max(2, Math.round(w / u));
      for (let i = 0; i < n; i++) { const k = Math.sin(t * 13 + i * 1.7) * 0.25 + 0.75, hh = Math.max(u, Math.round(h * k * (1 - Math.abs(i - (n - 1) / 2) / n) / u) * u);
        bar(g, x + i * u, y - hh, u, hh, PAL.r); if (hh > 2 * u) bar(g, x + i * u, y - hh * 0.7, u, hh * 0.7, PAL.o); if (hh > 4 * u && i > 0 && i < n - 1) bar(g, x + i * u, y - hh * 0.35, u, hh * 0.35, PAL.f); }
    };
    const k = S.kind;
    if (k === "anvil" || k === "quench") {
      const [x, y] = at("anvil"); spr(g, SPR.anvil, x, y, u);
      const glow = heat > 0.66 ? PAL.f : heat > 0.33 ? PAL.o : PAL.r;   /* 달군 쇠: 붉음 → 주황 → 노랑 */
      bar(g, x + 2 * u, y - 2 * u, 9 * u, 2 * u, PAL.k); bar(g, x + 3 * u, y - 2 * u + 1, 7 * u, 2 * u - 2, glow);
      if (k === "quench") { const bx = x + sprW("anvil") * u + 6 * u; spr(g, SPR.bucket, bx, floor - sprH("bucket") * u, u); }
    } else if (k === "tree") {
      const [x, y] = at("stump"); spr(g, SPR.stump, x, y, u);
      if (!hit || hit < 0.5) spr(g, SPR.log, cx - 3 * u, y - 8 * u + u, u);
      else { spr(g, SPR.log.map((r) => r.slice(0, 3) + "k"), cx - 6 * u, y - 8 * u + u, u); spr(g, SPR.log.map((r) => "k" + r.slice(3)), cx + 2 * u, y - 8 * u + u, u); }
    } else if (k === "rock") {
      const [x, y] = at("rock"); spr(g, SPR.rock, x + (hit ? Math.sin(t * 90) * u : 0), y, u);
    } else if (k === "soil") {
      for (let r = 0; r < 3; r++) { const yy = floor - (3 - r) * 5 * u, w = 36 * u; bar(g, cx - w / 2 - u, yy - u, w + 2 * u, 5 * u, PAL.k); bar(g, cx - w / 2, yy, w, 3 * u, r === 2 && hit ? PAL.e : PAL.m); bar(g, cx - w / 2, yy, w, u, PAL.n); }
      if (level) for (let i = 0; i < 6; i++) if (i < level * 6) { bar(g, cx - 15 * u + i * 6 * u, floor - 17 * u, 2 * u, 3 * u, PAL.h); bar(g, cx - 14 * u + i * 6 * u, floor - 18 * u, 2 * u, u, PAL.i); }
    } else if (k === "pot" || k === "candle") {
      if (k === "candle") { const [x, y] = at("candle"); spr(g, SPR.candle, x, y, u); flame(x + u, y, 2 * u, (4 + heat * 10) * u); }
      else {
        const [x, y] = at("pot"); bar(g, x + 3 * u, floor - 3 * u, 10 * u, 3 * u, PAL.w);   /* 장작 */
        flame(x + 3 * u, floor - u, 10 * u, (2 + heat * 5) * u);
        spr(g, SPR.pot, x, y - 3 * u, u);
        const lv = level || 0.7, lq = target !== null ? (over ? PAL.T : PAL.c) : "#e8dcc6";   /* 국물 · 우유 */
        bar(g, x + 2 * u, y - 2 * u, 12 * u, u, lq);
        if (target !== null) { /* 채우는 양: 솥 옆 눈금자 */
          const rx = x + sprW("pot") * u + 4 * u, rh = sprH("pot") * u + 2 * u, ry = floor - rh;
          bar(g, rx - 1, ry - 1, 3 * u + 2, rh + 2, PAL.k); bar(g, rx, ry, 3 * u, rh, "#e8dcc6"); bar(g, rx, ry + rh * (1 - Math.min(1, lv)), 3 * u, rh * Math.min(1, lv), over ? PAL.T : PAL.c);
          bar(g, rx - 2 * u, ry + rh * (1 - target) - 1, 7 * u, 2, PAL.k);
        }
        if (heat > 0.45 && (done === null || done)) for (let i = 0; i < 3; i++) { const ph = (t * 0.8 + i / 3) % 1; bar(g, x + (4 + i * 4) * u + Math.sin(ph * 6) * u, y - 6 * u - ph * 14 * u, 2 * u, 2 * u, heat > 0.85 ? PAL[2] : PAL.W); }   /* 김 (너무 세면 연기) */
      }
    } else if (k === "oven" || k === "pan") {
      if (k === "oven") {
        const [x, y] = at("oven"); bar(g, x + 6 * u, y + 5 * u, 8 * u, 3 * u, heat > 0.5 ? PAL.o : PAL.r); bar(g, x + 6 * u, y + 8 * u, 8 * u, 0, PAL.k);
        flame(x + 7 * u, y + 8 * u, 6 * u, 3 * u);
        spr(g, SPR.oven, x, y, u);
        const bc = done === false ? PAL.k : level < 0.35 ? "#e8dcc6" : level < 0.6 ? PAL.Y : level < 0.82 ? PAL.r : PAL.R;   /* 빵 색: 허연 반죽 → 노릇 → 갈색 → 탐 */
        bar(g, x + 7 * u, y + 6 * u, 6 * u, 2 * u, PAL.k); bar(g, x + 7 * u + 1, y + 6 * u + 1, 6 * u - 2, 2 * u - 2, bc);
      } else {
        const [x, y] = at("table"); spr(g, SPR.table, x, y, u);
        const px = cx - 6 * u, py = y - 2 * u; bar(g, px - u, py, 14 * u, 2 * u, PAL.k); bar(g, px, py, 12 * u, u, PAL[1]); bar(g, px + 12 * u, py, 6 * u, u, PAL.w);
        const flip = hit > 0.5 ? -1 : 1; bar(g, px + 3 * u, py - 2 * u - (hit ? 3 * u : 0), 6 * u, 2 * u, PAL.W); bar(g, px + 5 * u, py - 2 * u - (hit ? 3 * u : 0) + (flip < 0 ? 0 : 0), 2 * u, 2 * u, level > 0.6 ? PAL.o : PAL.Y);
      }
    } else if (k === "bench") {
      const [x, y] = at("table"); spr(g, SPR.table, x, y, u);
      bar(g, cx - 5 * u - 1, y - 3 * u - 1, 10 * u + 2, 3 * u + 2, PAL.k); bar(g, cx - 5 * u, y - 3 * u, 10 * u, 3 * u, hit ? PAL.n : PAL.y); bar(g, cx - 5 * u, y - 3 * u, 10 * u, u, PAL.n);
    } else if (k === "dough") {
      const [x, y] = at("table"); spr(g, SPR.table, x, y, u);
      const sq = hit ? 2 * u : 0, w = 10 * u + sq * 2, hh = 4 * u - sq / 2; bar(g, cx - w / 2 - 1, y - hh - 1, w + 2, hh + 2, PAL.k); bar(g, cx - w / 2, y - hh, w, hh, "#e8dcc6"); bar(g, cx - w / 2 + u, y - hh, w - 2 * u, u, PAL.W);
    } else if (k === "whet") {
      const [x, y] = at("stone"); spr(g, SPR.stone, x, y, u);
      const bx = cx - 9 * u + side * 6 * u; bar(g, bx - 1, y - 2 * u - 1, 14 * u + 2, 2 * u + 2, PAL.k); bar(g, bx, y - 2 * u, 14 * u, u, PAL[3]); bar(g, bx, y - u, 14 * u, u, PAL[2]); bar(g, bx + 14 * u, y - 2 * u, 5 * u, 2 * u, PAL.w);
    }
  }
  /** 벽 소품: 일터마다 다르다 (대장간: 걸린 연장 · 방패 · 창문, 부엌: 선반 · 단지 · 걸린 냄비, 신전: 높은 창 · 깃발, 공방: 선반 · 창문) */
  function decor(S) {
    const { g, u, W, floor } = S, k = S.kind;
    const box = (x, y, w, h, c) => { bar(g, x - u, y - u, w + 2 * u, h + 2 * u, PAL.k); bar(g, x, y, w, h, c); };
    const win = (x, y, w, h) => {   /* 창문: 나무 틀, 유리 두 톤, 십자 살, 창턱 */
      box(x, y, w, h, PAL.x); bar(g, x + u, y + u, w - 2 * u, h - 2 * u, PAL.c); bar(g, x + u, y + u, (w - 2 * u) / 2, (h - 2 * u) / 2, PAL.d);
      bar(g, x + w / 2 - u / 2, y, u, h, PAL.x); bar(g, x, y + h / 2 - u / 2, w, u, PAL.x); box(x - 2 * u, y + h, w + 4 * u, 2 * u, PAL.y);
    };
    const shelf = (x, y, w, jars) => {   /* 선반과 단지들 */
      box(x, y, w, 2 * u, PAL.y); bar(g, x + 2 * u, y + 2 * u, 2 * u, 3 * u, PAL.w); bar(g, x + w - 4 * u, y + 2 * u, 2 * u, 3 * u, PAL.w);
      let jx = x + 2 * u; for (const [jw, jh, c] of jars) { if (jx + jw > x + w - u) break; box(jx, y - jh - u, jw, jh, c); bar(g, jx + u, y - jh - u, jw - 2 * u, u, PAL.W); jx += jw + 3 * u; }
    };
    const rack = (x, y, w) => {   /* 연장 거는 판: 망치 · 집게 · 톱 */
      box(x, y, w, 2 * u, PAL.y);
      const hang = [[3, (hx) => { bar(g, hx, y + 2 * u, u, 9 * u, PAL.x); box(hx - 2 * u, y + 10 * u, 5 * u, 3 * u, PAL[2]); }],
        [11, (hx) => { bar(g, hx - u, y + 2 * u, u, 11 * u, PAL[1]); bar(g, hx + u, y + 2 * u, u, 11 * u, PAL[1]); bar(g, hx - u, y + 4 * u, 3 * u, u, PAL[2]); }],
        [19, (hx) => { box(hx - u, y + 3 * u, 3 * u, 3 * u, PAL.x); box(hx - 2 * u, y + 6 * u, 5 * u, 8 * u, PAL[3]); for (let t = 0; t < 4; t++) bar(g, hx + 3 * u, y + (7 + t * 2) * u, u, u, PAL[1]); }]];
      for (const [ox, f] of hang) if (ox * u < w - 2 * u) f(x + ox * u);
    };
    const shield = (x, y) => { const rows = [10, 10, 10, 9, 8, 6, 4, 2]; rows.forEach((rw, j) => { bar(g, x - (rw / 2) * u - u, y + j * 2 * u - u, (rw + 2) * u, 2 * u + 2 * u, PAL.k); }); rows.forEach((rw, j) => { bar(g, x - (rw / 2) * u, y + j * 2 * u, rw * u, 2 * u, j % 2 ? PAL.R : PAL.T); }); bar(g, x - u / 2, y, u, 15 * u, PAL.Y); bar(g, x - 4 * u, y + 5 * u, 8 * u, u, PAL.Y); };
    const banner = (x, y, c) => { box(x, y, 10 * u, 18 * u, c); bar(g, x + 2 * u, y + 3 * u, 6 * u, u, PAL.Y); bar(g, x + 4 * u, y + 6 * u, 2 * u, 7 * u, PAL.Y); bar(g, x + 3 * u, y + 18 * u, 4 * u, 2 * u, c); };
    const pans = (x, y) => { for (let i = 0; i < 3; i++) { const px = x + i * 9 * u; bar(g, px + 3 * u, y, u, 4 * u, PAL[1]); box(px, y + 4 * u, 7 * u, (4 + i) * u, i === 1 ? PAL.r : PAL[1]); } };
    const top = Math.round(floor * 0.3), L = Math.round(W * 0.07), R = Math.round(W * 0.7);
    if (k === "anvil" || k === "quench" || k === "whet") {
      rack(L, top, 26 * u); win(R, top - 4 * u, 18 * u, 16 * u); shield(R + 34 * u, top - 2 * u);
    } else if (k === "pot" || k === "oven" || k === "pan" || k === "dough") {
      shelf(L, top + 10 * u, 34 * u, [[5 * u, 6 * u, PAL.T], [4 * u, 4 * u, PAL.c], [6 * u, 7 * u, PAL.m], [4 * u, 5 * u, PAL.Y]]); pans(L + 4 * u, top - 14 * u);
      win(R, top - 4 * u, 18 * u, 16 * u);
    } else if (k === "candle") {
      win(L + 4 * u, top - 10 * u, 12 * u, 26 * u); win(R + 14 * u, top - 10 * u, 12 * u, 26 * u); banner(Math.round(W * 0.5) - 5 * u, top - 12 * u, PAL.P);
    } else {
      shelf(L, top + 6 * u, 30 * u, [[4 * u, 5 * u, PAL.n], [6 * u, 4 * u, PAL.m], [4 * u, 6 * u, PAL.c]]); win(R, top - 4 * u, 18 * u, 16 * u);
    }
  }
  /** 단계 띠 · 연장 쪽지의 작은 그림 */
  const TOOLSPR = {
    hammer: ["kkkkkk", "k3322k", "kkkkkk", "..kxk.", "..kxk.", "..kxk.", "..kkk."],
    axe: [".kkk..", "k32kk.", "k322xk", "k32kxk", ".kkkxk", "...kxk", "...kkk"],
    pick: ["kkkkkkk", "k32222k", "kkkxkkk", "..kxk..", "..kxk..", "..kxk..", "..kkk.."],
    hoe: ["kkkk...", "k22kkk.", "kkkkxk.", "...kxk.", "...kxk.", "...kxk.", "...kkk."],
    talk: [".kkkkkk.", "kWWWWWWk", "kWkWkWWk", "kWWWWWWk", ".kkWkkk.", "..kk...."],
    paper: ["kkkkkk", "kqqqqk", "kpqppk", "kqqqqk", "kpppqk", "kqqqqk", "kkkkkk"],
  };
  const KIND_SPR = { anvil: "anvil", quench: "anvil", tree: "stump", rock: "rock", pot: "pot", oven: "oven", pan: "table", dough: "table", bench: "table", candle: "candle", whet: "stone", thief: "thief", soil: "hoe", talk: "talk", paper: "paper" };
  function iconCanvas(name, px = 3) {
    const rows = SPR[name] || TOOLSPR[name]; if (!rows) return null;
    const c = el("canvas", { class: "simicon" }); c.width = rows[0].length * px; c.height = rows.length * px;
    spr(c.getContext("2d"), rows, 0, 0, px); return c;
  }
  /** 내리치는 연장 (망치 · 도끼 · 곡괭이 · 괭이). a: 0 = 들어 올림, 1 = 내리침 */
  function swing(S, a) {
    const { g, u, cx, floor } = S, k = S.kind;
    const head = { tree: "axe", rock: "pick", soil: "hoe" }[k] || "hammer";
    const topY = k === "anvil" || k === "quench" ? floor - sprH("anvil") * u - 2 * u : k === "tree" ? floor - 14 * u : k === "rock" ? floor - sprH("rock") * u : floor - 12 * u;
    const px = S.meW ? S.meX + S.meW * 0.25 : cx - 14 * u, py = Math.min(topY - 2 * u, S.meH ? S.floor - S.meH * 0.55 : topY), reach = Math.hypot(cx - px, topY - py) / u, ang = -1.9 + a * (1.9 + Math.atan2(topY - py, cx - px));
    const L = Math.max(10, reach - 3);   /* 손잡이 끝(손) 기준으로 돈다 */
    g.save(); g.translate(px, py); g.rotate(ang);
    bar(g, -1, -u - 1, L * u + 2, 2 * u + 2, PAL.k); bar(g, 0, -u, L * u, 2 * u, PAL.x); bar(g, 0, -u, L * u, u, PAL.y);
    if (head === "hammer") { bar(g, (L - 2) * u - 1, -4 * u - 1, 5 * u + 2, 8 * u + 2, PAL.k); bar(g, (L - 2) * u, -4 * u, 5 * u, 8 * u, PAL[2]); bar(g, (L - 2) * u, -4 * u, 2 * u, 8 * u, PAL[3]); }
    else if (head === "axe") { bar(g, (L - 2) * u - 1, -u - 1, 4 * u + 2, 7 * u + 2, PAL.k); bar(g, (L - 2) * u, -u, 4 * u, 7 * u, PAL[2]); bar(g, (L - 2) * u, 4 * u, 4 * u, 2 * u, PAL[3]); }
    else if (head === "pick") { bar(g, (L - 2) * u - 1, -6 * u - 1, 3 * u + 2, 12 * u + 2, PAL.k); bar(g, (L - 2) * u, -6 * u, 3 * u, 12 * u, PAL[2]); bar(g, (L - 2) * u, -6 * u, u, 12 * u, PAL[3]); }
    else { bar(g, (L - 2) * u - 1, -u - 1, 3 * u + 2, 6 * u + 2, PAL.k); bar(g, (L - 2) * u, -u, 3 * u, 6 * u, PAL[2]); }
    g.restore();
  }
  /* 누를 키: 문장 대신 키 모양과 한두 낱말 */
  const KEYS = { gauge: [["Space", "누르고 있기"]], rhythm: [["Space", "치기"]], timing: [["Space", "멈추기"]], measure: [["Space", "붓기"], ["Enter", "그만 붓기"]], grind: [["← →", "번갈아 갈기"]],
    react: [["← → ↓", "피하기"], ["Space", "받아치기"]], trace: [["끌기", "따라 긋기"]], battle: [["방향키", "움직이기"], ["Space", "특기"]] };
  const KEYS_TOUCH = { gauge: [["누르고 있기", ""]], rhythm: [["누르기", "치기"]], timing: [["누르기", "멈추기"]], measure: [["누르고 있기", "붓기"]], grind: [["왼쪽 · 오른쪽", "번갈아 갈기"]], react: [["누른 쪽", "피하기"], ["누르기", "받아치기"]], battle: [["끌기", "움직이기"]] };
  const BITS = { anvil: [PAL.o, PAL.f], quench: [PAL.d, PAL.W], tree: [PAL.n, PAL.y], rock: [PAL[2], PAL[3]], soil: [PAL.m, PAL.n], dough: [PAL.W, PAL.q], pot: [PAL.W], oven: [PAL.o], pan: [PAL.Y], whet: [PAL.o, PAL.f], candle: [PAL.f], bench: [PAL.n, PAL.y] };

  const HANDS = {
    // ---------------------------------------------------------------- 불·온도 지키기 (솥 · 화덕 · 촛불 아래 불꽃이 커졌다 작아졌다)
    gauge: { name: "온도 지키기", how: "누르고 있으면 불이 세지고, 떼면 약해진다. 초록 구간 안에 머물게 한다", play(ctx) {
      const S = scene(ctx), zone = widen(ctx.p.zone || [0.6, 0.8], ctx.ease), secs = ctx.p.secs || 5;
      let v = 0.15, hold = false, inside = 0, total = 0, was = null, last = 0;
      ctx.press((down) => { hold = down; });
      return loop((dt, t) => {
        v = clamp(v + (hold ? 0.5 : -0.38) * dt + Math.sin(t * 7) * 0.02 * dt, 0, 1);
        const on = v >= zone[0] && v <= zone[1];
        if (t > 0.8) { total += dt; if (on) inside += dt; if (was !== null && on !== was && t - last > 0.7) { S.pop(on); last = t; } was = on; }
        S.back(dt); prop(S, { heat: v, t, done: on }); S.person(); S.drawFx(dt);
        S.tag(`${Math.max(0, Math.ceil(secs + 0.8 - t))}초`); ctx.prog(total ? inside / (secs) : 0);
        S.meter(ctx.p.label || "온도", (g, x, y, w, h) => {
          bar(g, x + zone[0] * w, y, (zone[1] - zone[0]) * w, h, S.col.zone + "88"); bar(g, x + zone[0] * w, y, 2, h, S.col.zone); bar(g, x + zone[1] * w - 2, y, 2, h, S.col.zone);
          S.needle(x + v * w, y, h, on ? S.col.zone : S.col.warn);
        });
        if (t >= secs + 0.8) ctx.done(total ? inside / total : 0);
      });
    } },
    // ---------------------------------------------------------------- 박자 맞추기 (모루 · 그루터기 · 바위 · 밭을 박자에 맞춰 내리친다)
    rhythm: { name: "박자 맞추기", how: "오른쪽에서 오는 표시가 고리에 닿을 때 누른다", play(ctx) {
      const S = scene(ctx), n = ctx.p.beats || 8, gap = 60 / (ctx.p.bpm || 90), lead = 1.6, win = 0.16 * ctx.ease;
      const notes = Array.from({ length: n }, (_, i) => ({ at: lead + i * gap, s: null }));
      const swings = ["anvil", "quench", "tree", "rock", "soil", "bench"].includes(S.kind);
      let now = 0, sw = 0, good = 0;
      ctx.press((down) => {
        if (!down) return;
        sw = 1;
        const cand = notes.filter((x) => x.s === null && Math.abs(x.at - now) <= win * 1.6).sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
        if (cand) { cand.s = clamp(1 - Math.abs(cand.at - now) / (win * 1.6), 0, 1); if (cand.s > 0.5) { good++; S.pop(true, S.cx, S.top(), BITS[S.kind]); } else S.pop(false); } else S.pop(false);
      });
      return loop((dt, t) => {
        now = t; sw = Math.max(0, sw - dt * 4);
        for (const x of notes) if (x.s === null && t > x.at + win * 1.6) { x.s = 0; S.pop(false); }
        S.back(dt); prop(S, { hit: sw, t, level: good / n }); S.person(); if (swings) swing(S, sw > 0.75 ? 1 : sw / 0.75); S.drawFx(dt);
        S.tag(`${notes.filter((x) => x.s === null).length}번`); ctx.prog(good / n);
        S.meter(null, (g, x, y, w, h) => {
          const hitX = x + 18, pxs = 150;
          g.strokeStyle = PAL.k; g.lineWidth = 3; g.beginPath(); g.arc(hitX, y + h / 2, h / 2 + 2, 0, 7); g.stroke();
          for (const q of notes) { const px = hitX + (q.at - t) * pxs; if (px < x - 6 || px > x + w + 6) continue; const c = q.s === null ? S.col.accent : q.s > 0.5 ? S.col.zone : S.col.dim; bar(g, px - 6, y + 2, 12, h - 4, PAL.k); bar(g, px - 5, y + 3, 10, h - 6, c); }
        });
        if (notes.every((x) => x.s !== null) && t > notes[n - 1].at + 0.5) ctx.done(notes.reduce((s, x) => s + x.s, 0) / n);
      });
    } },
    // ---------------------------------------------------------------- 때 맞추기 (빵이 익어 가고, 쇠가 달아오르고, 달걀이 부쳐진다)
    timing: { name: "때 맞추기", how: "움직이는 바늘이 초록 구간에 올 때 한 번 누른다", play(ctx) {
      const S = scene(ctx), zone = widen(ctx.p.zone || [0.65, 0.8], ctx.ease), sp = (ctx.p.speed || 1) * 0.55 * (2 - ctx.ease);
      let v = 0, dir = 1, stopped = null, sw = 0, ok = null;
      ctx.press((down) => {
        if (!down || stopped !== null) return;
        stopped = v; sw = 1;
        const m = (zone[0] + zone[1]) / 2, half = (zone[1] - zone[0]) / 2;
        ok = v >= zone[0] && v <= zone[1];
        const s = ok ? 1 - (Math.abs(v - m) / half) * 0.3 : clamp(0.6 - Math.min(Math.abs(v - zone[0]), Math.abs(v - zone[1])) * 4, 0, 0.6);
        S.pop(ok, S.cx, S.top(), ok ? BITS[S.kind] : null);
        setTimeout(() => ctx.done(s), 600);
      });
      return loop((dt, t) => {
        if (stopped === null) { v += dir * sp * dt; if (v > 1) { v = 1; dir = -1; } if (v < 0) { v = 0; dir = 1; } if (t > 12) { stopped = v; ctx.done(0); } }
        sw = Math.max(0, sw - dt * 3);
        S.back(dt); prop(S, { heat: v, level: v, hit: sw, t, done: ok === null ? null : ok }); S.person(); if (S.kind === "rock") swing(S, sw > 0.6 ? 1 : 0); S.drawFx(dt);
        S.meter(ctx.p.label || "알맞은 때", (g, x, y, w, h) => {
          bar(g, x + zone[0] * w, y, (zone[1] - zone[0]) * w, h, S.col.zone + "88");
          S.needle(x + v * w, y, h, stopped !== null ? (ok ? S.col.zone : S.col.bad) : PAL.k);
        });
      });
    } },
    // ---------------------------------------------------------------- 계량 (솥 옆 눈금자에 표시선까지 붓는다)
    measure: { name: "계량", how: "누르고 있으면 차오른다. 표시선에 가깝게 맞추고 ‘그만 붓기’를 누른다. 넘치면 안 된다", play(ctx) {
      const S = scene(ctx), target = ctx.p.target || 0.6, sp = (ctx.p.speed || 0.5) * (2.1 - ctx.ease), tol = 0.03 * ctx.ease;
      let v = 0, hold = false, over = false, fin = false;
      ctx.press((down) => { hold = down; });
      const ok = el("button", { type: "button", class: "wbtn simstop" }, "그만 붓기");
      const finish = () => { if (fin) return; fin = true; const d = Math.abs(v - target), s = v > target + tol * 2 ? clamp(0.5 - (v - target) * 3, 0, 0.5) : clamp(1 - Math.max(0, d - tol) * 4, 0, 1); S.pop(s >= 0.7); setTimeout(() => ctx.done(s), 500); };
      ok.addEventListener("click", finish); ctx.box.append(ok); ctx.onEnter(finish);
      return loop((dt, t) => {
        if (hold && !fin) v = clamp(v + sp * dt * (0.6 + v), 0, 1.05);
        over = v > target + tol * 2;
        S.back(dt); prop(S, { heat: 0.3, level: v, target, over, t }); S.person();
        if (hold && !fin) { const x = S.cx - 3 * S.u; bar(S.g, x, S.floor - 34 * S.u, 2 * S.u, 20 * S.u, over ? PAL.T : PAL.W); }   /* 붓는 줄기 */
        S.drawFx(dt);
        S.meter(ctx.p.label || "양", (g, x, y, w, h) => {
          bar(g, x, y, Math.min(1, v) * w, h, over ? S.col.bad : S.col.accent);
          bar(g, x + (target - tol) * w, y, tol * 2 * w, h, S.col.zone + "88"); bar(g, x + target * w - 1, y - 4, 2, h + 8, PAL.k);
        });
      });
    } },
    // ---------------------------------------------------------------- 선 따라가기 (종이 위에)
    trace: { name: "선 따라가기", how: "왼쪽 동그라미에서 시작해 선을 따라 끝까지 끈다", play(ctx) {
      const S = stage(ctx.box, 150), { W, H } = S, shape = ctx.p.shape || "line", N = 48, tol = 12 * ctx.ease;
      const pts = Array.from({ length: N }, (_, i) => { const u = i / (N - 1), x = 24 + u * (W - 48);
        const y = shape === "arc" ? H / 2 + 40 - Math.sin(u * Math.PI) * 70 : shape === "zigzag" ? H / 2 + (Math.abs(((u * 4) % 2) - 1) - 0.5) * 70 : H / 2;
        return [x, y]; });
      let next = 0, dev = 0, cnt = 0, drag = false, ended = false;
      const pos = (e) => { const r = S.c.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
      const end = () => { if (ended) return; ended = true; const cover = next / N, acc = cnt ? clamp(1 - dev / cnt / tol, 0, 1) : 0; ctx.done(cover * (0.5 + 0.5 * acc)); };
      S.c.style.touchAction = "none";
      S.c.addEventListener("pointerdown", (e) => { const [x, y] = pos(e); if (Math.hypot(x - pts[0][0], y - pts[0][1]) < 24) { drag = true; S.c.setPointerCapture(e.pointerId); } });
      S.c.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const [x, y] = pos(e);
        let d = Infinity; for (let i = Math.max(0, next - 3); i < Math.min(N, next + 6); i++) d = Math.min(d, Math.hypot(x - pts[i][0], y - pts[i][1]));
        dev += Math.min(d, tol * 2); cnt++;
        while (next < N && Math.hypot(x - pts[next][0], y - pts[next][1]) < tol * 1.6) next++;
        if (next >= N) end();
      });
      S.c.addEventListener("pointerup", () => { if (drag && next > 2) end(); drag = false; });
      return loop(() => {
        const { g } = S;
        g.clearRect(0, 0, W, H); bar(g, 0, 0, W, H, PAL.k); bar(g, 2, 2, W - 4, H - 4, "#e8dcc6");   /* 종이 */
        g.lineWidth = tol * 2; g.lineCap = "round"; g.strokeStyle = PAL.p + "66"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeStyle = PAL.x; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
        g.lineWidth = 4; g.strokeStyle = PAL.k; g.beginPath(); pts.slice(0, Math.max(1, next)).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.fillStyle = S.col.accent; g.beginPath(); g.arc(pts[0][0], pts[0][1], 9, 0, 7); g.fill();
        g.strokeStyle = PAL.k; g.lineWidth = 2; g.beginPath(); g.arc(pts[N - 1][0], pts[N - 1][1], 9, 0, 7); g.stroke();
      });
    } },
    // ---------------------------------------------------------------- 연마 (숫돌 위에서 날을 좌우로)
    grind: { name: "연마", how: "←와 →(또는 화면 왼쪽·오른쪽)를 번갈아 고르게 누른다", play(ctx) {
      const S = scene(ctx), n = ctx.p.n || 14, secs = (ctx.p.secs || 6) * ctx.ease;
      let side = null, good = 0, slip = 0, last = 0, gaps = [], t0 = 0, pos = 0;
      const hit = (s) => { if (side === s) { slip++; S.pop(false); return; } if (last) gaps.push(t0 - last); last = t0; side = s; good++; if (good % 3 === 0) S.pop(true, S.cx, S.top(), BITS.whet); else S.fx.push(...[0, 1, 2].map(() => ({ kind: "bit", x: S.cx + (s === "L" ? -8 : 8) * S.u, y: S.top() + 4 * S.u, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 80, c: PAL.f, t: 0.4 }))); };
      ctx.side(hit);
      S.c.addEventListener("pointerdown", (e) => { const r = S.c.getBoundingClientRect(); hit(e.clientX - r.left < r.width / 2 ? "L" : "R"); });
      return loop((dt, t) => {
        t0 = t; pos += ((side === "L" ? -1 : side === "R" ? 1 : 0) - pos) * Math.min(1, dt * 18);
        S.back(dt); prop(S, { side: pos, t }); S.person(); S.drawFx(dt);
        const { g, W } = S;
        label(g, "←", 14, S.floor - 8, side === "L" ? PAL.k : PAL.p, "left", 28); label(g, "→", W - 14, S.floor - 8, side === "R" ? PAL.k : PAL.p, "right", 28);
        S.tag(`${Math.max(0, Math.ceil(secs - t))}초`); ctx.prog(clamp(good / n, 0, 1));
        S.meter("고르게", (g, x, y, w, h) => bar(g, x, y, w * clamp(good / n, 0, 1), h, S.col.zone));
        if (good >= n || t >= secs) {
          const m = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 1, sd = gaps.length ? Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length) : 1;
          ctx.done(clamp(good / n, 0, 1) * (0.65 + 0.35 * clamp(1 - sd / Math.max(0.05, m), 0, 1)) * Math.pow(0.95, slip));
        }
      });
    } },
    // ---------------------------------------------------------------- 피하고 받아치기 (덤비는 도둑 · 짐승)
    react: { name: "피하고 받아치기", how: "덤벼 오는 쪽의 화살표(← → ↓)대로 피한 뒤, 틈이 보이면 Space로 받아친다 (판을 눌러도 된다)", play(ctx) {
      const S = scene(ctx), rounds = ctx.p.rounds || 4, win = 0.75 * ctx.ease, ready = 1.4;
      const dirs = [["L", "→"], ["R", "←"], ["U", "↓"]]   /* 덤벼 오는 쪽에 피할 방향 화살표를 그린다: 화살표대로 피하면 된다 */, away = { L: "R", R: "L", U: "D" };
      let r = 0, sum = 0, phase = "ready", t0 = performance.now(), cur = dirs[Math.floor(Math.random() * 3)], msg = "", dodge = 0, dodged = null;
      const next = () => { cur = dirs[Math.floor(Math.random() * 3)]; phase = "warn"; t0 = performance.now(); msg = ""; dodged = null; };
      const score = (s, good) => { sum += s; r++; S.pop(good, foeX(), S.floor - 22 * S.u); if (r >= rounds) setTimeout(() => ctx.done(sum / rounds), 500); else setTimeout(next, 600); phase = "rest"; };
      const foeX = () => (cur[0] === "L" ? S.W / 2 - 22 * S.u : cur[0] === "R" ? S.W / 2 + 22 * S.u : S.W / 2);
      ctx.side((s) => { if (phase !== "warn") return; const dt = (performance.now() - t0) / 1000; if (s === away[cur[0]] || (cur[0] === "U" && s === "D")) { dodge = clamp(1 - Math.max(0, dt - 0.3) / win, 0.3, 1); dodged = s; phase = "counter"; t0 = performance.now(); msg = ""; } else { msg = "hit"; score(0, false); } });
      ctx.press((down) => { if (!down) return; if (phase === "counter") { const dt = (performance.now() - t0) / 1000; const ok = dt > 0.35 && dt < 0.35 + win; msg = ok ? "back" : ""; score(dodge * (ok ? 1 : 0.5), ok); } });
      S.c.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); const b = S.c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        if (phase === "counter") { ctx.pressNow(); return; } ctx.sideNow(y - 0.5 > Math.abs(x - 0.5) ? "D" : x < 0.5 ? "L" : "R"); });   /* 피할 쪽(왼쪽 · 오른쪽 · 아래)을 누른다 */
      S.meX = S.W / 2;
      return loop((dt) => {
        const { g, W, u } = S, now = (performance.now() - t0) / 1000;
        if (phase === "ready" && now > ready) next();
        if (phase === "warn" && now > win + 0.3) { msg = "hit"; score(0, false); }
        if (phase === "counter" && now > 0.35 + win + 0.3) { msg = ""; score(dodge * 0.4, false); }
        S.back(dt);
        /* 도둑: 준비 동안은 멀찍이 웅크리고, 덤빌 때는 다가온다 */
        const k = phase === "warn" ? clamp(now / (win + 0.3), 0, 1) : phase === "ready" ? 0 : 1, tw = sprW("thief") * u, th = sprH("thief") * u;
        const fx0 = cur[0] === "L" ? W / 2 - 60 * u : cur[0] === "R" ? W / 2 + 60 * u : W / 2, fx1 = foeX();
        const fy = cur[0] === "U" ? S.floor - th - (1 - k) * 40 * u - 26 * u : S.floor - th;
        const stagger = phase === "rest" && msg === "back" ? (cur[0] === "L" ? -8 : 8) * u : 0;
        spr(g, SPR.thief, fx0 + (fx1 - fx0) * k - tw / 2 + stagger, fy, u, cur[0] === "R");
        const dx = dodged === "L" ? -14 * u : dodged === "R" ? 14 * u : phase === "rest" && msg === "hit" ? (cur[0] === "L" ? 6 : cur[0] === "R" ? -6 : 0) * u : 0; S.bob = dodged === "D" ? -6 * u : 0;
        S.person(dx, cur[0] === "R" ? "right" : "left");
        if (phase === "warn") { label(g, cur[1], cur[0] === "L" ? 30 : cur[0] === "R" ? W - 30 : W / 2 + 34 * u, cur[0] === "U" ? 46 : S.floor - 30, PAL.T, "center", 44); }
        if (phase === "counter") { const open = now > 0.35 && now < 0.35 + win; if (open) S.say("지금!"); }
        if (phase === "ready") S.say("준비");
        S.drawFx(dt);
        S.meter(null, (g2, x, y, w, h) => {
          for (let i = 0; i < rounds; i++) bar(g2, x + w - (rounds - i) * 12, y + 4, 8, h - 8, i < r ? S.col.zone : S.col.line);
          if (phase === "warn") bar(g2, x, y + h - 3, (w * 0.4) * clamp(1 - now / (win + 0.3), 0, 1), 3, S.col.warn);
        });
      });
    } },
    // ---------------------------------------------------------------- 싸움 (투사체를 피하며 반격)
    /* p = { foe: 적 이름, foeKinds: 적 부대의 공격들(속성 id·arrow·gun), myEls: 내가 익힌 속성 [{id, lv}], spell: 처음 고른 속성,
     *       enemies: 적 수, tough: 적 체력 더함, dmg: 무기 공격력, color }
     * 화살표·WASD(휴대폰은 끌기)로 피하고, 공격은 가장 가까운 적에게 저절로 나간다. 숫자키(또는 속성 버튼)로 속성을 바꾸고, Space(특기)로 속성의 특기.
     * 적 공격 — 활: 세 발씩 흩뿌림 · 화승총: 붉은 조준선 뒤 빠른 탄 · 불꽃: 날아와 터지는 불덩이 · 얼음: 부채꼴 파편(맞으면 느려짐) · 번개: 경고선 뒤 세로 낙뢰
     *   · 대지: 그림자가 먼저 보이고 떨어지는 바위 · 바람: 휘어 오는 칼바람 · 덩굴: 발밑에서 솟는 뿌리(걸리면 묶임) · 빛: 경고 뒤 넓은 빛줄기 · 그림자: 가까이 와야 보이는 화살
     * 내 특기 — 마법이 없으면 세 갈래 공격. 상극 속성으로 치면 1.5배. 솜씨(lv)가 높을수록 특기가 빨리 돌아온다. 다섯 번 맞으면 쓰러진다 */
    battle: { name: "싸움", how: "화살표(끌기)로 피하고, 공격은 저절로. 숫자키로 속성 바꾸기, Space는 특기", play(ctx) {
      const S = stage(ctx.box, root.innerHeight && root.innerHeight <= 500 ? 190 : 250), P = ctx.p, EL = root.MAGIC_EL || {}, maxHit = 5, dur = 34;
      const kinds = (P.foeKinds && P.foeKinds.length ? P.foeKinds : [P.style === "magic" ? "fire" : P.style || "arrow"]);
      const mine = (P.myEls || []).filter((m) => EL[m.id]);
      let cur = Math.max(0, mine.findIndex((m) => m.id === P.spell));
      const me = { x: S.W / 2, y: S.H - 28, r: 6, inv: 0, slow: 0, root: 0 }, foes = [], shots = [], mybolts = [], warns = [], fx = [];
      const n = P.enemies || 4, hp = Math.round(3 + (P.tough || 0));
      for (let i = 0; i < n; i++) foes.push({ x: S.W * (i + 1) / (n + 1), y: 34 + (i % 2) * 18, hp, max: hp, cd: 0.9 + Math.random() * 1.4, dir: Math.random() < 0.5 ? -1 : 1, kind: kinds[i % kinds.length], frozen: 0, rooted: 0, burn: 0 });
      let hits = 0, t = 0, fire = 0, spec = 0, over = false, target = null, msg = "", wall = 0;
      const slowE = 1 / Math.sqrt(ctx.ease);
      const cel = () => (mine[cur] ? mine[cur].id : null), lv = () => (mine[cur] ? mine[cur].lv : 1);
      const colOf = (k) => (EL[k] ? EL[k].color : k === "gun" ? S.col.warn : S.col.text);
      const end = () => { if (over) return; over = true; root.__battleSpell = cel(); const killed = foes.filter((f) => f.hp <= 0).length / n; setTimeout(() => ctx.done(clamp(0.55 * killed + 0.45 * (1 - hits / maxHit) + (killed === 1 ? 0.1 : 0), 0, 1)), 500); };
      const shoot = (x, y, a, v, kind, extra = {}) => shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, life: 6, t: 0, ...extra });
      const hitMe = (why) => { if (me.inv > 0 || over) return false; hits++; me.inv = 0.9; msg = ""; if (hits >= maxHit) { end(); } return true; };
      const dmgTo = (f, d, k) => { const opp = k && EL[k] && EL[k].opp === f.kind; f.hp -= d * (opp ? 1.5 : 1); if (f.hp <= 0) msg = ""; };
      const live = () => foes.filter((f) => f.hp > 0);
      const nearest = () => live().reduce((a, b) => (!a || Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a), null);
      const cdOf = () => Math.max(2, (cel() ? 6 : 4) - (lv() - 1) * 0.8);
      const special = () => {
        if (spec > 0 || over) return; spec = cdOf(); const k = cel(), d = (P.dmg || 1) + lv();
        if (!k) { for (const a of [-0.25, 0, 0.25]) mybolts.push({ x: me.x, y: me.y - 8, vx: Math.sin(a) * 320, vy: -Math.cos(a) * 320, dmg: (P.dmg || 1) + 1, k: null }); msg = "세 갈래"; return; }
        msg = EL[k].special;
        if (k === "fire") { const f = nearest(); if (f) { fx.push({ x: f.x, y: f.y, t: 0.5, ring: 44, color: EL.fire.color }); for (const g of live()) if (Math.hypot(g.x - f.x, g.y - f.y) < 44) { dmgTo(g, d, k); g.burn = 2; } } }
        else if (k === "frost") for (const g of live()) { g.frozen = 2 + lv() * 0.4; if (g.kind === "fire") dmgTo(g, 1, k); }
        else if (k === "storm") { live().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)).slice(0, 3).forEach((g, i) => { dmgTo(g, d, k); fx.push({ x: g.x, y: g.y, t: 0.35, bolt: true, color: EL.storm.color, from: i ? null : me }); }); }
        else if (k === "earth") wall = 3.5 + lv() * 0.5;
        else if (k === "wind") { const k0 = shots.length; shots.length = 0; warns.length = 0; fx.push({ x: me.x, y: me.y, t: 0.5, ring: 80, color: EL.wind.color }); msg = `${EL.wind.special}`; void k0; }
        else if (k === "verdant") for (const g of live()) g.rooted = 2.5 + lv() * 0.4;
        else if (k === "light") { if (hits > 0) hits--; fx.push({ x: me.x, y: me.y, t: 0.6, ring: 20, color: EL.light.color }); msg = EL.light.special; }
        else if (k === "shadow") { const h = ctx.held || {}; const dx = (h.R ? 1 : 0) - (h.L ? 1 : 0), dy = (h.D ? 1 : 0) - (h.U ? 1 : 0); me.x = clamp(me.x + (dx || (Math.random() < 0.5 ? -1 : 1)) * 70, 8, S.W - 8); me.y = clamp(me.y + dy * 40, S.H * 0.45, S.H - 8); me.inv = 1.2; }
      };
      ctx.press((down) => { if (down) special(); });
      ctx.num && ctx.num((k) => { if (mine[k - 1]) { cur = k - 1; msg = ""; } });
      // 휴대폰: 특기 버튼과 속성 버튼
      const row = el("div", { class: "row", style: "gap:4px;flex-wrap:wrap;margin-top:6px" }), small = "padding:4px 8px;min-height:32px;font-size:13px";
      const sbtn = el("button", { type: "button", class: "wbtn", style: small }, "특기 (Space)"); sbtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); special(); }); row.append(sbtn);
      mine.forEach((m, i) => { const b = el("button", { type: "button", class: "wbtn", style: `${small};border-color:${EL[m.id].color}` }, `${i + 1} ${EL[m.id].name}`); b.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); cur = i; msg = ""; }); row.append(b); });
      ctx.box.append(row);
      const toLocal = (e) => { const b = S.c.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * S.W, y: (e.clientY - b.top) / b.height * S.H }; };
      S.c.style.touchAction = "none";
      S.c.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); target = toLocal(e); S.c.setPointerCapture && S.c.setPointerCapture(e.pointerId); });
      S.c.addEventListener("pointermove", (e) => { if (target) target = toLocal(e); });
      S.c.addEventListener("pointerup", () => { target = null; });
      // 적의 한 번 공격
      const attack = (f) => {
        const a = Math.atan2(me.y - f.y, me.x - f.x), k = f.kind;
        if (k === "arrow") { f.cd = 1.6 + Math.random(); for (const d of [-0.18, 0, 0.18]) shoot(f.x, f.y + 8, a + d, 150 * slowE, "arrow"); }
        else if (k === "gun") { f.cd = 2.2 + Math.random(); warns.push({ type: "aim", f, a, t: 0.6 }); }
        else if (k === "fire") { f.cd = 2 + Math.random(); shoot(f.x, f.y + 8, a, 110 * slowE, "fireball", { boom: 0.9 + Math.random() * 0.4 }); }
        else if (k === "frost") { f.cd = 1.9 + Math.random(); for (let d = -2; d <= 2; d++) shoot(f.x, f.y + 8, a + d * 0.16, 200 * slowE, "shard"); }
        else if (k === "storm") { f.cd = 2.3 + Math.random(); warns.push({ type: "bolt", x: me.x, t: 0.75 }); }
        else if (k === "earth") { f.cd = 2.1 + Math.random(); warns.push({ type: "rock", x: me.x + (Math.random() - 0.5) * 30, y: me.y + (Math.random() - 0.5) * 20, t: 0.9 }); }
        else if (k === "wind") { f.cd = 1.7 + Math.random(); for (const s of [-1, 1]) shoot(f.x, f.y + 8, a, 140 * slowE, "blade", { curve: s }); }
        else if (k === "verdant") { f.cd = 2 + Math.random(); for (let i = 0; i < 2; i++) warns.push({ type: "root", x: me.x + (Math.random() - 0.5) * 60, y: me.y + (Math.random() - 0.5) * 30, t: 0.8 }); }
        else if (k === "light") { f.cd = 2.6 + Math.random(); warns.push({ type: "beam", x: f.x, t: 0.7, wide: 26 }); }
        else if (k === "shadow") { f.cd = 1.5 + Math.random(); shoot(f.x, f.y + 8, a, 170 * slowE, "shade"); }
        else { f.cd = 1.8; shoot(f.x, f.y + 8, a, 100 * slowE, "seek"); }
      };
      const stopLoop = loop((dt) => {
        const { g, W, H, col } = S;
        if (!over) {
          t += dt; me.inv = Math.max(0, me.inv - dt); spec = Math.max(0, spec - dt); me.slow = Math.max(0, me.slow - dt); me.root = Math.max(0, me.root - dt); wall = Math.max(0, wall - dt);
          // 움직이기 (얼음에 맞으면 느려지고, 뿌리에 걸리면 묶인다)
          const h = ctx.held || {}, sp = me.root > 0 ? 0 : me.slow > 0 ? 75 : 150; let mx = (h.R ? 1 : 0) - (h.L ? 1 : 0), my = (h.D ? 1 : 0) - (h.U ? 1 : 0);
          if (target) { const dx = target.x - me.x, dy = target.y - me.y, d = Math.hypot(dx, dy); if (d > 3) { mx = dx / d; my = dy / d; } else { mx = 0; my = 0; } }
          const ml = Math.hypot(mx, my) || 1; me.x = clamp(me.x + mx / ml * sp * dt * (mx || my ? 1 : 0), 8, W - 8); me.y = clamp(me.y + my / ml * sp * dt * (mx || my ? 1 : 0), H * 0.45, H - 8);
          // 내 기본 공격: 고른 속성의 빛깔로
          fire -= dt; const nf = nearest();
          if (fire <= 0 && nf) { fire = cel() ? 0.42 : 0.45; const a = Math.atan2(nf.y - me.y, nf.x - me.x); mybolts.push({ x: me.x, y: me.y - 6, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, dmg: (P.dmg || 1) * (cel() ? 1 + 0.15 * (lv() - 1) : 1), k: cel() }); }
          // 적
          for (const f of live()) {
            if (f.burn > 0) { f.burn -= dt; f.hp -= dt * 0.5; if (f.hp <= 0) msg = ""; }
            if (f.frozen > 0) { f.frozen -= dt; continue; }
            if (f.rooted > 0) { f.rooted -= dt; continue; }
            f.x += f.dir * 30 * dt; if (f.x < 16 || f.x > W - 16) f.dir *= -1;
            f.cd -= dt; if (f.cd <= 0) attack(f);
          }
          // 경고 뒤에 오는 것들
          for (let i = warns.length - 1; i >= 0; i--) {
            const A2 = warns[i]; A2.t -= dt; if (A2.t > 0) continue; warns.splice(i, 1);
            if (A2.type === "aim") { if (A2.f.hp > 0) shoot(A2.f.x, A2.f.y + 8, A2.a, 360 * slowE, "bullet"); }
            else if (A2.type === "bolt") { fx.push({ x: A2.x, y: 0, t: 0.25, column: 8, color: EL.storm ? EL.storm.color : col.warn }); if (Math.abs(me.x - A2.x) < 10) hitMe(); }
            else if (A2.type === "rock") { fx.push({ x: A2.x, y: A2.y, t: 0.3, ring: 16, color: EL.earth ? EL.earth.color : col.line }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 16 && !(wall > 0 && Math.abs(me.x - A2.x) < 30)) hitMe(); }
            else if (A2.type === "root") { fx.push({ x: A2.x, y: A2.y, t: 0.5, ring: 12, color: EL.verdant ? EL.verdant.color : col.zone }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 13 && me.inv <= 0) { me.root = 1; hitMe(); } }
            else if (A2.type === "beam") { fx.push({ x: A2.x, y: 0, t: 0.35, column: A2.wide, color: EL.light ? EL.light.color : col.text }); if (Math.abs(me.x - A2.x) < A2.wide / 2 + 4 && !(wall > 0)) hitMe(); }
          }
          // 적의 탄
          for (let i = shots.length - 1; i >= 0; i--) {
            const b = shots[i]; b.life -= dt; b.t += dt;
            if (b.kind === "blade") { const a = Math.atan2(b.vy, b.vx) + b.curve * 1.6 * dt; const v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
            if (b.kind === "seek") { const a = Math.atan2(me.y - b.y, me.x - b.x), v = Math.hypot(b.vx, b.vy), c0 = Math.atan2(b.vy, b.vx); let d = a - c0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const na = c0 + clamp(d, -1.2 * dt, 1.2 * dt); b.vx = Math.cos(na) * v; b.vy = Math.sin(na) * v; }
            if (b.kind === "fireball" && b.t >= b.boom) { shots.splice(i, 1); fx.push({ x: b.x, y: b.y, t: 0.3, ring: 14, color: EL.fire ? EL.fire.color : col.bad }); for (let k = 0; k < 6; k++) shoot(b.x, b.y, k * Math.PI / 3 + Math.random() * 0.3, 90 * slowE, "ember", { life: 1.4 }); continue; }
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) { shots.splice(i, 1); continue; }
            if (wall > 0 && b.y > me.y - 34 && b.y < me.y - 24 && Math.abs(b.x - me.x) < 34) { shots.splice(i, 1); continue; } // 바위 방벽
            const rr = { fireball: 6, ember: 3, shard: 3, orb: 4, seek: 4, blade: 4, shade: 3 }[b.kind] || 2;
            if (Math.hypot(b.x - me.x, b.y - me.y) < me.r + rr) { if (hitMe()) { if (b.kind === "shard") { me.slow = 1.5; msg = ""; } } shots.splice(i, 1); }
          }
          // 내 탄
          for (let i = mybolts.length - 1; i >= 0; i--) {
            const b = mybolts[i]; b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.y < -10 || b.x < -10 || b.x > W + 10) { mybolts.splice(i, 1); continue; }
            const f = foes.find((x) => x.hp > 0 && Math.hypot(x.x - b.x, x.y - b.y) < 10); if (f) { dmgTo(f, b.dmg, b.k); mybolts.splice(i, 1); }
          }
          for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
          if (!live().length) { msg = ""; end(); }
          if (t >= dur) { msg = ""; end(); }
        }
        // 그리기 (그라데이션 없이 단색)
        g.clearRect(0, 0, W, H); bar(g, 0, 0, W, H, col.bg); bar(g, 0, H * 0.45, W, 1, col.line);
        for (const A2 of warns) {
          g.strokeStyle = col.bad; g.fillStyle = col.bad; g.lineWidth = 1;
          if (A2.type === "aim") { g.beginPath(); g.moveTo(A2.f.x, A2.f.y); g.lineTo(A2.f.x + Math.cos(A2.a) * 500, A2.f.y + Math.sin(A2.a) * 500); g.stroke(); }
          else if (A2.type === "bolt" || A2.type === "beam") { const wd = A2.type === "beam" ? A2.wide : 8; g.globalAlpha = 0.25; g.fillRect(A2.x - wd / 2, 0, wd, H); g.globalAlpha = 1; }
          else { g.globalAlpha = 0.35; g.beginPath(); g.arc(A2.x, A2.y, A2.type === "rock" ? 16 : 12, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
        }
        for (const f of foes) {
          if (f.hp <= 0) { bar(g, f.x - 6, f.y + 4, 12, 3, col.line); continue; }
          bar(g, f.x - 5, f.y - 4, 10, 12, P.color || col.bad); bar(g, f.x - 3, f.y - 10, 6, 6, col.text); bar(g, f.x - 5, f.y + 8, 10, 2, colOf(f.kind));
          bar(g, f.x - 7, f.y - 14, 14 * Math.max(0, f.hp / f.max), 2, col.warn);
          if (f.frozen > 0) { g.strokeStyle = EL.frost ? EL.frost.color : col.text; g.strokeRect(f.x - 8, f.y - 12, 16, 22); }
          if (f.rooted > 0) bar(g, f.x - 8, f.y + 10, 16, 3, EL.verdant ? EL.verdant.color : col.zone);
        }
        for (const b of shots) {
          const c = { arrow: col.text, bullet: col.warn, fireball: colOf("fire"), ember: colOf("fire"), shard: colOf("frost"), blade: colOf("wind"), shade: colOf("shadow"), seek: col.accent }[b.kind] || col.accent;
          if (b.kind === "arrow" || b.kind === "blade" || b.kind === "shard") { const a = Math.atan2(b.vy, b.vx), L = b.kind === "blade" ? 7 : 9; g.strokeStyle = c; g.lineWidth = b.kind === "blade" ? 3 : 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - Math.cos(a) * L, b.y - Math.sin(a) * L); g.stroke(); }
          else if (b.kind === "bullet") bar(g, b.x - 2, b.y - 2, 4, 4, c);
          else { if (b.kind === "shade") g.globalAlpha = clamp(1 - (Math.hypot(b.x - me.x, b.y - me.y) - 30) / 70, 0.08, 1); g.fillStyle = c; g.beginPath(); g.arc(b.x, b.y, b.kind === "fireball" ? 6 : b.kind === "ember" ? 2.5 : 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
        }
        for (const b of mybolts) bar(g, b.x - 1.5, b.y - 3, 3, 6, b.k ? colOf(b.k) : col.zone);
        if (wall > 0) bar(g, me.x - 34, me.y - 34, 68, 8, EL.earth ? EL.earth.color : col.line);
        for (const f of fx) {
          g.strokeStyle = f.color || col.text; g.fillStyle = f.color || col.text; g.lineWidth = 2;
          if (f.ring) { g.beginPath(); g.arc(f.x, f.y, f.ring * (1 - f.t * 0.5), 0, Math.PI * 2); g.stroke(); }
          else if (f.column) { g.globalAlpha = 0.8; g.fillRect(f.x - f.column / 2, 0, f.column, H); g.globalAlpha = 1; }
          else if (f.bolt) { g.beginPath(); g.moveTo(f.from ? f.from.x : f.x, f.from ? f.from.y : f.y - 30); g.lineTo(f.x + 6, f.y - 10); g.lineTo(f.x, f.y); g.stroke(); }
          else if (f.text) label(g, f.text, f.x, f.y, col.warn, "center", 11);
        }
        if (!(me.inv > 0 && Math.floor(me.inv * 10) % 2)) { g.fillStyle = cel() ? colOf(cel()) : col.zone; g.beginPath(); g.arc(me.x, me.y, me.r, 0, Math.PI * 2); g.fill(); g.strokeStyle = col.text; g.lineWidth = 1.5; g.stroke(); }
        if (me.root > 0) { g.strokeStyle = EL.verdant ? EL.verdant.color : col.zone; g.strokeRect(me.x - 9, me.y - 9, 18, 18); }
        // 아래 구석에 내 상태 (위쪽은 적 자리라 비워 둔다)
        for (let i = 0; i < maxHit; i++) bar(g, 8 + i * 11, H - 30, 8, 8, i < maxHit - hits ? col.zone : col.line);
        label(g, cel() ? `${EL[cel()].name} Lv${lv()}` : "맨 공격", 8, H - 8, cel() ? colOf(cel()) : col.dim, "left", 12);
        label(g, `${Math.max(0, Math.ceil(dur - t))}초`, W - 8, H - 24, col.dim, "right", 12);
        label(g, spec > 0 ? `${cel() ? EL[cel()].special : "특기"} ${Math.ceil(spec)}` : `${cel() ? EL[cel()].special : "특기"} 준비`, W - 8, H - 8, spec > 0 ? col.dim : col.zone, "right", 12);
        label(g, msg, W / 2, H * 0.45 - 6, col.dim, "center", 12);
      });
      return () => { stopLoop(); };
    } },
    // ---------------------------------------------------------------- 말 고르기 (사람 대하기)
    talk: { name: "말 고르기", how: "손님의 기색을 보고 알맞은 말투를 고른다", play(ctx) {
      const n = ctx.client, rounds = ctx.p.rounds || 2, tr = n ? n.traits : { kindness: 0.6, bravery: 0.5, ambition: 0.5, greed: 0.4 };
      const rank = TONES.slice().sort((a, b) => tr[b.trait] - tr[a.trait]);
      let r = 0, sum = 0; const box = el("div", { class: "simtalk" }); ctx.box.append(box);
      const round = () => {
        const want = rank[r % 2 === 0 || rank[1] === undefined ? 0 : (Math.random() < 0.7 ? 0 : 1)], cue = want.cue[r % want.cue.length];
        box.replaceChildren(el("p", null, `${n ? n.name : "손님"}${n ? "은(는)" : "은"} ${cue}.`), el("div", { class: "simchoices" }, shuffle(TONES).map((t) => el("button", { type: "button", class: "wbtn", onclick: () => {
          sum += t === want ? 1 : t === rank[1] ? 0.5 : 0; r++; if (r >= rounds) ctx.done(sum / rounds); else round(); } }, t.name))));
      };
      round();
      return () => {};
    } },
    // ---------------------------------------------------------------- 살피기 (다른 하나 찾기)
    observe: { name: "살피기", how: "모두 같아 보이지만 하나가 다르다. 그것을 누른다", play(ctx) {
      const rounds = ctx.p.rounds || 3, limit = 9 * ctx.ease; let r = 0, sum = 0, t0 = performance.now(), timer = null;
      const grid = el("div", { class: "simgrid" }), tbar = el("div", { class: "simtime" }); ctx.box.append(grid, tbar);
      const col = css("--text"), bg = css("--sunk");
      const round = () => {
        const base = glyph("o" + Math.random()), odd = base.slice(); const k = Math.floor(Math.random() * odd.length); odd.splice(k, 1); // 한 점이 빠진 것
        const N = 12, at = Math.floor(Math.random() * N); t0 = performance.now();
        grid.replaceChildren(...Array.from({ length: N }, (_, i) => { const b = el("button", { type: "button", class: "simcell" }); b.append(glyphCanvas(i === at ? odd : base, 6, col, bg));
          b.addEventListener("click", () => { const dt = (performance.now() - t0) / 1000; sum += i === at ? clamp(1 - Math.max(0, dt - 2) / limit, 0.4, 1) : 0; next(); }); return b; }));
      };
      const next = () => { r++; if (r >= rounds) { clearInterval(timer); ctx.done(sum / rounds); } else round(); };
      timer = setInterval(() => { const dt = (performance.now() - t0) / 1000; tbar.style.width = `${clamp(1 - dt / limit, 0, 1) * 100}%`; if (dt > limit) next(); }, 100);
      round();
      return () => clearInterval(timer);
    } },
    // ---------------------------------------------------------------- 순서 외우기
    memory: { name: "순서 외우기", how: "나타나는 무늬의 순서를 외웠다가 그대로 누른다", play(ctx) {
      const len = ctx.p.len || 4, opts = Array.from({ length: 6 }, (_, i) => glyph("m" + i + Math.random())), seq = Array.from({ length: len }, () => Math.floor(Math.random() * 6));
      const show = el("div", { class: "simshow" }), pad = el("div", { class: "simgrid" }); ctx.box.append(show, pad);
      const col = css("--text"), acc = css("--accent"), bg = css("--sunk"); let i = 0, got = 0, input = false, timers = [];
      const step = 0.9 / ctx.ease * 1000;
      seq.forEach((k, j) => timers.push(setTimeout(() => show.replaceChildren(glyphCanvas(opts[k], 10, acc, bg), el("span", { class: "small muted" }, `${j + 1} / ${len}`)), 300 + j * step)));
      timers.push(setTimeout(() => { show.replaceChildren(el("span", { class: "small muted" }, "이제 순서대로 누른다")); input = true; }, 300 + len * step));
      pad.append(...opts.map((o, k) => { const b = el("button", { type: "button", class: "simcell" }); b.append(glyphCanvas(o, 6, col, bg));
        b.addEventListener("click", () => { if (!input) return; if (k === seq[i]) { got++; i++; show.replaceChildren(el("span", { class: "small" }, `${i} / ${len}`)); if (i >= len) ctx.done(1); } else ctx.done(got / len * 0.8); }); return b; }));
      return () => timers.forEach(clearTimeout);
    } },
    // ---------------------------------------------------------------- 낱말 옮기기 (사전을 보고 뜻 고르기)
    match: { name: "낱말 옮기기", how: "사전을 보고 낯선 글자가 뜻하는 말을 고른다", play(ctx) {
      const vocab = shuffle(ctx.vocab && ctx.vocab.length >= 4 ? ctx.vocab : ["물", "불", "길", "빛", "돌", "숲"]).slice(0, 6), n = ctx.p.words || 3, limit = 20 * ctx.ease;
      const seed = ctx.p.script || "glyphs", gl = Object.fromEntries(vocab.map((v) => [v, glyph(seed + v)]));
      const col = css("--text"), acc = css("--accent"), bg = css("--sunk");
      const dict = el("div", { class: "simdict" }, vocab.map((v) => el("span", { class: "chip" }, glyphCanvas(gl[v], 3, col, null), " ", v)));
      const q = el("div", { class: "simtalk" }), tbar = el("div", { class: "simtime" }); ctx.box.append(dict, q, tbar);
      const words = shuffle(vocab).slice(0, n); let i = 0, sum = 0; const t0 = performance.now();
      const round = () => {
        const want = words[i], opts = shuffle([want, ...shuffle(vocab.filter((v) => v !== want)).slice(0, 3)]);
        q.replaceChildren(el("div", { class: "simshow" }, glyphCanvas(gl[want], 9, acc, bg), el("span", { class: "small muted" }, `${i + 1} / ${n}`)),
          el("div", { class: "simchoices" }, opts.map((v) => el("button", { type: "button", class: "wbtn", onclick: () => { sum += v === want ? 1 : 0; i++; if (i >= n) end(); else round(); } }, v))));
      };
      let done = false; const end = () => { if (done) return; done = true; clearInterval(timer); const dt = (performance.now() - t0) / 1000; ctx.done((sum / n) * clamp(1.15 - dt / limit * 0.4, 0.6, 1)); };
      const timer = setInterval(() => { const dt = (performance.now() - t0) / 1000; tbar.style.width = `${clamp(1 - dt / (limit * 1.5), 0, 1) * 100}%`; if (dt > limit * 1.5) end(); }, 100);
      round();
      return () => clearInterval(timer);
    } },
  };
  for (const [id, impl] of Object.entries(HANDS)) G.registerHand(id, impl);
  const register = (id, impl) => { HANDS[id] = impl; G.registerHand(id, impl); };

  // ================================================================ 진행기: 단계를 차례로
  /* 장면에서 하는 손 (나머지는 가운데 종이 판에서) */
  const SCENE_TOOLS = new Set(["gauge", "rhythm", "timing", "measure", "grind", "react"]);
  /** 단계 하나의 일자리 종류: 일자리 줄과 단계 띠 그림에 쓴다 */
  const kindOf = (s, wk) => { const tool = s.tool || s.game; if (tool === "talk" || tool === "match" || ["talk", "give", "deliver"].includes(s.do)) return "talk"; if (tool === "trace" || tool === "memory" || tool === "observe") return "paper"; return sceneOf({ ...s, tool }, wk); };
  const HELD = { anvil: "hammer", quench: "hammer", tree: "axe", rock: "pick", soil: "hoe" };
  let cur = null;
  /** 업무를 시작한다. host 안에 그린다. onEnd({scores} | {auto:true} | null)
   *  host가 .craft 안에 있으면 전체 화면 (docs: 배치도 1~9): 위 왼쪽 일 이름, 위 가운데 그림 단계 띠, 위 오른쪽 연장 · 횟수, 아래 왼쪽 완성도, 아래 오른쪽 키와 단추 */
  function run(host, wk, lv, onEnd, extra = {}) {
    stop();
    const steps = wk.steps, scores = [];
    const ease = 1 + 0.18 * (Math.max(1, lv) - 1);
    const full = !!(host.closest && host.closest(".craft"));
    const st = { wk, i: 0, cleanup: null, pressCb: null, sideCb: null, enterCb: null, keyDown: null, keyUp: null, onEnd, held: { L: false, R: false, U: false, D: false }, part: 0 };
    const dirOf = (e) => (/^(arrowleft|a)$/i.test(e.key) ? "L" : /^(arrowright|d)$/i.test(e.key) ? "R" : /^(arrowup|w)$/i.test(e.key) ? "U" : /^(arrowdown|s)$/i.test(e.key) ? "D" : null);
    cur = st;
    /* 이 일의 모든 단계 (세상에서 한 단계 포함). wk.all이 없으면 이 판의 단계들 */
    const all = wk.all || steps, at0 = wk.all ? wk.at || 0 : 0, prior = wk.prior || [];
    const kinds = all.map((s) => (s.skip ? null : kindOf(s, wk)));
    host.classList.toggle("full", full);
    const head = el("div", { class: "simsteps" }), body = el("div", { class: "simbody" }), keys = el("div", { class: "simkeys" }), foot = el("div", { class: "simfoot" });
    const cnt = el("div", { class: "simcount", hidden: "" }), cntTxt = el("b"), fill = el("b"), pct = el("em", null, "0%");
    const done = el("div", { class: "simdone" }, el("span", null, "완성도"), el("i", null, fill), pct);
    const client = extra.client || null;
    const who = el("div", { class: "simwho" }, el("b", null, wk.name || ""), client ? el("small", null, client.name) : null);
    host.replaceChildren(...(full ? [body, who, head, cnt, done, foot] : [head, body, foot]));
    const autoBtn = el("button", { type: "button", class: "wbtn simauto", onclick: () => end({ auto: true }) }, "맡기기");
    foot.append(keys, autoBtn, el("button", { type: "button", class: "wbtn", onclick: () => end(null) }, "그만두기"));
    const gi = () => at0 + st.i;   /* 지금 단계의 전체 차례 */
    const chips = () => {
      if (!full) { head.replaceChildren(...steps.map((s, i) => el("span", { class: "simstep" + (i === st.i ? " on" : "") + (i < st.i ? " done" : "") }, s.name))); return; }
      head.replaceChildren(...all.map((s, i) => {
        if (s.skip) return null;
        const state = i < gi() ? " done" : i === gi() ? " on" : "", ic = iconCanvas(KIND_SPR[kinds[i]] || "table", 2);
        return el("span", { class: "simstep" + state, title: s.name }, ic, state === " done" ? el("i", { class: "ok" }, "✓") : null);
      }));
    };
    /* 완성도: 끝낸 단계의 점수와 지금 단계의 진행을 합친 하나의 막대 */
    let lastPct = -1;
    const showPct = () => {
      const live = all.map((s, i) => (s.skip ? null : i < at0 ? prior[i] ?? 0.6 : i - at0 < st.i ? scores[i - at0] ?? 0 : i === gi() ? st.part : 0)).filter((x) => x !== null);
      const v = Math.round((live.reduce((a, b) => a + b, 0) / Math.max(1, live.length)) * 100);
      if (v !== lastPct) { lastPct = v; fill.style.width = v + "%"; pct.textContent = v + "%"; }
    };
    let lastCnt = "";
    const count = (text) => { if (text === lastCnt) return; lastCnt = text; cntTxt.textContent = text; cnt.hidden = !text; };
    const press = (down) => st.pressCb && st.pressCb(down);
    body.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || !st.pressCb) return; e.preventDefault(); press(true); });
    root.addEventListener("pointerup", st.pu = () => press(false));
    st.keyDown = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); end(null); return; }   /* Esc = 그만두기 */
      e.stopImmediatePropagation();
      if (e.key === " " || e.code === "Space") { e.preventDefault(); if (!e.repeat) press(true); }
      else if (e.key === "Enter") { e.preventDefault(); st.enterCb && st.enterCb(); }
      else if (/^[1-8]$/.test(e.key) && st.numCb) { e.preventDefault(); st.numCb(+e.key); }
      else if (dirOf(e)) { e.preventDefault(); st.held[dirOf(e)] = true; if (!e.repeat) st.sideCb && st.sideCb(dirOf(e)); }
    };
    st.keyUp = (e) => { if (e.key === " " || e.code === "Space") { e.stopImmediatePropagation(); press(false); } else if (dirOf(e)) { e.stopImmediatePropagation(); st.held[dirOf(e)] = false; } };
    root.addEventListener("keydown", st.keyDown, true); root.addEventListener("keyup", st.keyUp, true);
    function begin() {
      chips(); st.part = 0; showPct();
      const s = steps[st.i], hand = HANDS[s.tool], kind = sceneOf(s, wk);
      autoBtn.hidden = s.craft === false;
      st.pressCb = st.sideCb = st.enterCb = st.numCb = null;
      const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
      const kk = (touch ? KEYS_TOUCH[s.tool] : null) || KEYS[s.tool] || [];
      keys.replaceChildren(...kk.map(([k, v]) => el("span", null, el("kbd", null, k), v ? " " + v : "")));
      host.title = hand.how;   /* 긴 설명은 판 위에 띄우지 않고, 마우스를 올리면 보인다 */
      if (full) { const tool = HELD[kind]; count(""); cnt.replaceChildren(...[tool ? iconCanvas(tool, 3) : null, cntTxt].filter(Boolean)); }
      body.replaceChildren();
      const onStage = !full || SCENE_TOOLS.has(s.tool);
      body.className = "simbody" + (full ? (onStage ? " stage" : " panel") : "");
      const box = onStage ? body : body.appendChild(el("div", { class: "simcard" }));   /* 말 · 글 · 무늬 단계는 가운데 종이 판에서 */
      let finished = false;
      const lvEase = ease * ([1.25, 1, 0.8][(s.p || {}).level ?? 1] || 1); // 단계 난이도(직업 만들기에서 고른 것)
      st.cleanup = hand.play({ box, p: s.p || {}, lv, ease: lvEase, client, vocab: extra.vocab || null, held: st.held, scene: kind, me: extra.me || null,
        full, row: kinds, at: gi(), slide: st.i > 0, count: full ? count : null, prog: (x) => { st.part = clamp(x, 0, 1); showPct(); },
        press: (cb) => { st.pressCb = cb; }, num: (cb) => { st.numCb = cb; }, side: (cb) => { st.sideCb = cb; }, onEnter: (cb) => { st.enterCb = cb; },
        pressNow: () => st.pressCb && st.pressCb(true), sideNow: (s) => st.sideCb && st.sideCb(s),
        done: (score) => { if (finished || cur !== st) return; finished = true; if (st.cleanup) st.cleanup(); scores[st.i] = clamp(score, 0, 1); st.part = 0; st.i++; showPct(); if (st.i >= steps.length) { chips(); end({ scores }); } else setTimeout(() => cur === st && begin(), 350); } });
    }
    function end(res) { if (cur !== st) return; stop(); onEnd(res); }
    begin();
  }
  /** 일이 끝난 뒤 같은 화면 가운데에 결과 판. 닫으면(단추 · Space · Enter · Esc) onClose */
  function finish(host, text, onClose) {
    for (const x of host.querySelectorAll(".simfoot, .simcount")) x.remove();
    const close = () => { root.removeEventListener("keydown", key, true); onClose(); };
    const key = (e) => { if ([" ", "Enter", "Escape"].includes(e.key) || e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    const ok = el("button", { type: "button", class: "wbtn", onclick: close }, "확인");
    host.append(el("div", { class: "simresult" }, el("p", null, text), ok));
    setTimeout(() => root.addEventListener("keydown", key, true), 250);   /* 마지막으로 누른 Space가 바로 닫지 않게 */
  }
  function stop() {
    if (!cur) return;
    const st = cur; cur = null;
    if (st.cleanup) st.cleanup();
    root.removeEventListener("keydown", st.keyDown, true); root.removeEventListener("keyup", st.keyUp, true); root.removeEventListener("pointerup", st.pu);
  }
  const running = () => !!cur;
  root.Sims = { run, stop, running, finish, register, HANDS, sceneOf };
})(typeof window !== "undefined" ? window : globalThis);
