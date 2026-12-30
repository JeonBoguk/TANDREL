/* 손으로 하는 일 (docs/WORK_STEPS.md 8장): 직업마다 지도 위에서 이어지는 한 판.
 * 짐 나르기 · 장작 패기(일꾼), 집 수리(목수), 풀밭 몰이 · 우리 돌보기(목동).
 * 규칙은 G.registerHandWork로, 몸짓과 게이지는 Play.begin으로 붙는다. 시간과 체력은 손을 쓸 때마다 든다. 글자 대신 게이지로 알린다. */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game, Play = root.Play; if (!A || !G || !Play) return;
  const { jo } = A, K = Play.kit, { clamp, rnd, snd, jolt, dot } = K, B = () => K.P;
  const WS = (w) => G.ext(w).ws, hash = (w, ...k) => G.hashN(w.seed, w.day, ...k), dist = (a, b, c, d) => Math.hypot(a - c, b - d), NUM = ["영", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];
  const side = (d) => (d === "left" ? -1 : 1), skill = (w, k) => Math.min(4, A.skillLv(w.player, k));

  // ================================================================ 손님: 그 마을에 사는, 낼 돈이 있는 어른. 한 사람이 하루 한 번
  const served = (w) => { const e = G.ext(w); if (!e.handDay || e.handDay.d !== w.day) e.handDay = { d: w.day, ids: [] }; return e.handDay.ids; };
  const homeOf = (n) => { const m = /^house:(.+):(\d+)$/.exec(n.house || ""); return m ? G.MAP.buildings.find((b) => b.kind === "house" && b.town === m[1] && b.hid === +m[2]) || null : null; };
  const folks = (w, town, v) => w.residents(town, true).filter((n) => n !== w.player && A.isAdult(n) && n.house !== w.player.house && A.needCash(w, n) >= v && !served(w).includes(n.id) && homeOf(n));
  /* 값은 손님을 만나 끝났다고 말하고 받는다 (story.js reportTalk). 손님은 check로 실제 상태를 본다:
   * { me 내 말, see 손님이 보고 하는 말, pay 받을 값, part 한 만큼(0~1), short 다 못 했다, left 하다 만 일을 보고 하는 말, wrong 맡긴 대로가 아니다(값을 안 준다) } */
  const CNT = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"], say = (w, h, L) => L[hash(w, h.who, "말") % L.length];

  // ================================================================ 자리와 그림
  const open = (w, x, y) => G.walkable(w, x, y) && G.MAP.solid[G.MAP.I(x, y)] < 0;
  /** 앞의 지붕 · 나무 · 성벽에 가리지 않는 칸 */
  const O = G.O, TREE = new Set([O.OAK, O.PINE, O.APPLE]), TALL = new Set([...TREE, O.RUIN, O.TENT, O.STONEW, O.STONEWV, O.PALI, O.PALIV, O.FOUNTAIN, O.STALL, O.STALL2]);
  const seen = (w, x, y) => [1, 2, 3].every((k) => G.MAP.solid[G.MAP.I(x, y + k)] < 0 && !TALL.has(G.objAt(w, x, y + k)) && !TREE.has(G.objAt(w, x - 1, y + k)) && !TREE.has(G.objAt(w, x + 1, y + k)));
  /** 집 앞줄에서 문간을 뺀 칸 */
  const front = (w, bd) => { const out = []; for (let x = bd.x; x < bd.x + bd.w; x++) if (x !== bd.door[0] && open(w, x, bd.y + bd.h)) out.push(x); return out; };
  const shadow = (b, x, y, r) => { b.fillStyle = "rgba(20,24,12,0.28)"; b.beginPath(); b.ellipse(x, y, r, Math.max(1.4, r * 0.24), 0, 0, Math.PI * 2); b.fill(); };
  /** 도트 하나하나 찍어 두는 작은 그림 */
  const pics = {}, draw = (id, W, H, f) => { if (pics[id]) return pics[id]; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = f(x, y); if (q) { g.fillStyle = q; g.fillRect(x, y, 1, 1); } } return (pics[id] = c); };
  const OUT = "#2e1c14", BARK = ["#b07c46", "#96602f", "#7e4d2a", "#5c361e"], CORE = ["#f0c48a", "#e0aa6c", "#c0824a"];
  /** 세워 둔 통나무: 위는 자른 면, 아래는 껍질. knot 옹이, half 쪼갠 반쪽(-1 왼쪽, 1 오른쪽: 속살이 보인다) */
  const stump = (id, W, H, o = {}) => draw(id, W, H, (x, y) => {
    const r = (W - 1) / 2, h = Math.max(2.5, W * 0.2), u = (x - r) / (r + 0.01), t = (y - h) / h, top = u * u + t * t, bot = u * u + ((y - (H - 1 - h)) / h) ** 2;
    if (Math.abs(u) > 1 || (y < h && top > 1.02) || (y > H - 1 - h && bot > 1.02)) return null;
    if (top <= 1.02) return top > 0.78 ? OUT : top > 0.5 ? CORE[1] : top > 0.2 ? CORE[0] : CORE[2];
    if (Math.abs(u) > 0.93 || (y > H - 1 - h && bot > 0.8)) return OUT;
    if (o.half && (o.half < 0 ? u > -0.1 : u < 0.1)) return (x + y * 3) % 7 === 0 ? CORE[2] : CORE[o.half < 0 ? 1 : 0];
    if (o.knot && ((x - r - 1) / 2.6) ** 2 + ((y - H * 0.6) / 2.4) ** 2 < 1) return ((x - r - 1) / 1.4) ** 2 + ((y - H * 0.6) / 1.2) ** 2 < 1 ? OUT : BARK[3];
    return (x * 5 + (y >> 2)) % 9 === 0 ? BARK[3] : BARK[u < -0.35 ? 0 : u < 0.25 ? 1 : 2];
  });

  // ================================================================ 일꾼: 짐 나르기
  /* 누르고 있으면 하나씩 안고, 걷는 동안 짐이 몸보다 늦게 따라온다(Play.kit.sway). 떨어지면 그 자리에 남고, 화분은 깨진다 */
  const LOADS = {
    crate: { name: "상자", im: "crate", cut: [0, 20], h: 8, heft: 1, cap: 3, snd: "thud" }, sack: { name: "자루", im: "sacks", cut: [0, 12], h: 8.5, heft: 0.7, cap: 3, snd: "pickup" },
    barrel: { name: "통", im: "barrel", cut: [0, 18], h: 11, heft: 1.5, cap: 2, snd: "thud" }, basket: { name: "사과 바구니", im: "basket", cut: [0, 17], h: 6.5, heft: 1.1, cap: 3, snd: "pickup" }, pot: { name: "화분", im: "pot", cut: [0, 16], h: 9, heft: 1, cap: 2, snd: "knock", brittle: true },
  };
  const load = (V, b, L, x, y) => { const im = V.decor(L.im); if (im) b.drawImage(im, L.cut[0], 0, L.cut[1], im.height, Math.round((x - L.cut[1] / 4) * 2) / 2, Math.round((y - im.height / 2) * 2) / 2, L.cut[1] / 2, im.height / 2); };
  /** 땅에 쌓은 짐: 셋 · 둘 · 하나 */
  function heap(V, b, L, n, tx, ty) { if (n < 1) return; const [x, y] = V.toBuf(tx + 0.5, ty + 0.8), s = L.cut[1] / 2 - 0.5; shadow(b, x, y, Math.min(3, n) * s / 2 + 2); let left = n; [3, 2, 1].forEach((m, j) => { const q = Math.min(m, left); left -= q; for (let i = 0; i < q; i++) load(V, b, L, x + (i - (Math.min(3, n) - 1) / 2 + j * 0.5) * s, y - j * L.h); }); }
  const LOAD = {
    word: "들기",
    press(P, w, down) { if (P.ph === "lift" && !down) P.hold = false; },
    step(P, w, dt) {
      const h = WS(w).h, L = LOADS[h.kind], me = w.ppos;
      if (P.ph === "lift") {
        if (P.t < 0.34) return; P.t = 0; P.n++; if (P.src) { h.fell = h.fell.filter((q) => q !== P.src); P.src = null; P.hold = false; } else h.left--;
        snd(L.snd, 0.3); jolt(0.04); G.spend(w, 0, 0.7); if (!P.hold || P.n >= L.cap || h.left < 1) { P.hold = false; P.ph = "carry"; P.t = 0; } return;
      }
      const d = K.sway(w, dt, L.heft); if (!d) return; P.n--; const x = me.x + d * 0.7, y = me.y + 0.1; h.drops++;
      if (L.brittle) { h.broken++; K.chips(x, y, 0.4, 12, true); snd("stone", 0.6); const r = finishHaul(w); if (r) tell(w, r); } else h.fell.push({ x: open(w, Math.floor(x), Math.floor(y)) ? x : me.x, y });
    },
    pose: (P) => ({ pose: P.t < 0.2 ? "crouch0" : "crouch1" }),
    draw(P, V, b, w) { const L = LOADS[WS(w).h.kind], [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), d = P.ph === "lift" ? P.dir : G.ext(w).facing, sd = d === "left" || d === "right", low = P.ph === "lift" ? 3 : 0; for (let i = 0; i < P.n; i++) { const lean = P.wob * (1.2 + i * 2.6); load(V, b, L, sx + (sd ? side(d) * 6 : 0) + lean, sy - (sd ? 4.5 : 3.5) + low - i * L.h + Math.abs(lean) * 0.12); } },
    gauge(P, V, b, w) { if (P.ph !== "lift") return; const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), m = LOADS[WS(w).h.kind].cap, v = (P.n + Math.min(1, P.t / 0.34)) / m; K.meter(b, sx, sy - 41, m * 9, v, () => (v > 0.99 ? "good" : "gold")); b.fillStyle = "#2a1612"; for (let i = 1; i < m; i++) b.fillRect(Math.round((sx - m * 4.5) * 2) / 2 + i * 9 - 0.5, Math.round((sy - 41) * 2) / 2, 1, 5); },
    quit(P, w) { const ws = WS(w); if (ws && ws.hand && ws.h.fell) for (let i = 0; i < P.n; i++) ws.h.fell.push({ x: w.ppos.x + (i - 0.5) * 0.5, y: w.ppos.y + 0.1 }); },
  };
  const mine = () => { const P = B(); return P && P.X === LOAD ? P : null; };
  function lift(w, src, held) { const P = mine() || Play.begin(w, LOAD, { n: 0 }); P.ph = "lift"; P.t = 0; P.src = src; P.hold = !!held && !src; P.dir = G.ext(w).facing; }
  function finishHaul(w) {
    const h = WS(w).h, P = mine(); if (h.put + h.broken < h.n) return null; if (P) K.end();
    return G.handDone(w, h.put ? `${h.broken ? "남은 " : ""}${jo(LOADS[h.kind].name, "을/를")} 다 옮겼다.` : `${jo(LOADS[h.kind].name, "이/가")} 모두 깨졌다.`, clamp(1 - h.drops * 0.12 - h.broken * 0.15, 0.2, 1), h.who);
  }
  G.registerHandWork("haul_load", {
    none: (w, pl) => (folks(w, pl.town, 3).length ? null : "오늘은 짐을 맡길 사람이 없다"),
    start(w, pl, ws) {
      const all = folks(w, pl.town, 3), c = all[hash(w, "haul", served(w).length) % all.length], bd = homeOf(c), kinds = Object.keys(LOADS), kind = kinds[hash(w, c.id, "load") % kinds.length];
      const mk = G.placeOf(pl.town, "market") || pl, A0 = spare(w, mk.x, mk.y + 1), fx = front(w, bd).filter((x) => seen(w, x, bd.y + bd.h)), hx = fx.length ? [fx[hash(w, c.id, 3) % fx.length], bd.y + bd.h] : spare(w, bd.door[0], bd.y + bd.h + 1), sell = hash(w, c.id, "way") % 3 === 0, [from, to] = sell ? [hx, A0] : [A0, hx], n = 4 + hash(w, c.id, "n") % 3;
      served(w).push(c.id); ws.h = { who: c.id, kind, n, left: n, put: 0, broken: 0, drops: 0, fell: [], from, to, fee: 2 + Math.round(dist(from[0], from[1], to[0], to[1]) / 18) };
      return `${c.name}의 부탁: ${LOADS[kind].name} ${NUM[n]}, ${sell ? "집에서 시장까지" : "시장에서 집까지"}.`;
    },
    spots(w, ws) {
      const h = ws.h, P = mine(), L = LOADS[h.kind], room = !P || (P.ph === "carry" && P.n < L.cap), out = [];
      const put = { x: h.to[0] + 0.5, y: h.to[1] + 0.5, h: 22, r: 1.6, label: "내려놓기", run: () => { const n = P.n; K.end(); h.put += n; snd(L.snd, 0.6); K.dust(h.to[0] + 0.5, h.to[1] + 0.7, 5); G.spend(w, 1, 0.3); return finishHaul(w); } };
      if (P && P.ph === "carry") out.push(put); if (!room) return out;
      if (h.left) out.push({ x: h.from[0] + 0.5, y: h.from[1] + 0.5, h: 24, r: 1.6, hold: true, label: P ? "더 들기" : "들기", name: "짐 들기", run: (held) => { G.ext(w).facing = toward(w, h.from[0] + 0.5, h.from[1] + 0.5); lift(w, null, held); } });
      for (const q of h.fell) out.push({ x: q.x, y: q.y, h: 14, r: 1.4, label: "줍기", name: "떨어뜨린 짐", run: () => lift(w, q) }); return out;
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check(w, h) {
      const nm = LOADS[h.kind].name, miss = h.n - h.put, all = !miss, k = `${CNT[h.put]} 개`;
      return { part: h.put / h.n, pay: Math.round(h.fee * h.put / h.n), short: !all, left: h.put ? `${jo(nm, "이/가")} 아직 ${CNT[miss]} 개 안 왔던데요.` : `${jo(nm, "이/가")} 아직 하나도 안 왔던데요.`,
        me: all ? `${nm} 다 옮겨 놨어요.` : h.broken === miss ? `${jo(nm, "을/를")} 옮기다가 ${CNT[miss]} 개를 깨뜨렸어요.` : `${jo(nm, "을/를")} ${k}만 옮겼어요.`,
        see: all ? say(w, h, [`${k} 다 왔네요. 고마워요!`, `벌써요? ${k} 다 잘 와 있네요.`, `세어 봤는데 ${k} 맞아요. 수고했어요.`]) : h.put ? `${k}만 왔네요. 온 만큼만 드릴게요.` : "하나도 안 남았다고요? …할 수 없죠." };
    },
    items(V, b, w, ws) { const h = ws.h, L = LOADS[h.kind]; return [{ d: h.from[1] + 0.8, f: () => heap(V, b, L, h.left, ...h.from) }, { d: h.to[1] + 0.8, f: () => heap(V, b, L, h.put, ...h.to) }, ...h.fell.map((q) => ({ d: q.y, f: () => { const [x, y] = V.toBuf(q.x, q.y); shadow(b, x, y, L.cut[1] / 4 + 1); load(V, b, L, x, y); } }))]; },
    ground(V, b, w, ws) { const h = ws.h; if (!h.put) mark(V, b, h.to[0] + 0.5, h.to[1] + 0.62, 9); },
  });
  /** 내가 서 있는 데서 그쪽 */
  const toward = (w, x, y) => { const dx = x - w.ppos.x, dy = y - w.ppos.y; return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down"; };
  /** 내려놓을 자리: 땅에 그은 점선 고리 */
  function mark(V, b, x, y, r) { const [sx, sy] = V.toBuf(x, y), n = Math.ceil(r * 5); b.globalAlpha = 0.75; for (let i = 0; i < n; i++) { if ((i + Math.floor(K.now * 4)) % 6 > 3) continue; const a = i / n * Math.PI * 2; dot(b, sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.5, 1, "#ffe9a0"); } b.globalAlpha = 1; }
  /** (x, y) 가까이 비어 있는 칸 */
  function spare(w, x, y) { for (const see of [true, false]) for (let r = 0; r < 6; r++) for (let j = 0; j <= r; j++) for (const i of [-r, r, ...Array.from({ length: Math.max(0, 2 * r - 1) }, (_, k) => k - r + 1)]) if ((j === r || Math.abs(i) === r) && (i || r) && open(w, x + i, y + j) && (!see || seen(w, x + i, y + j))) return [x + i, y + j]; return [x, y]; }

  // ================================================================ 힘 재기: 누르면 연장이 올라가고, 알맞을 때 떼면 제대로 맞는다 (장작 · 못이 함께 쓴다)
  /** c 알맞은 힘, k 너비. 반환 ph: stand → raise → hit */
  function swing(P, w, dt, c, k, land, T = 0.95) {
    P.c = c;
    if (P.ph === "raise") { P.pw = Math.min(1, P.t / T); P.tk = (P.tk || 0) + dt; if (P.tk > 0.1) { P.tk = 0; snd("tick", P.pw); } if (P.t > T * 1.45) release(P); }
    else if (P.ph === "hit") { if (!P.done && P.t > 0.07) { P.done = true; const o = P.pw - c; land(Math.abs(o) <= k ? 0 : Math.sign(o), Math.abs(o) / k); } if (P.t > (P.rest || 0.26)) { P.ph = "stand"; P.t = 0; } }
    else if (P.hold && P.t > 0.05) { P.ph = "raise"; P.t = 0; P.pw = 0; P.done = false; }
  }
  const release = (P) => { P.hold = false; P.ph = "hit"; P.t = 0; snd("cast", P.pw * 0.6); };
  const press = (P, w, down) => { if (!down && P.ph === "raise") release(P); };
  const swingPose = (P, prop) => ({ prop, pose: P.ph === "raise" ? "ham0" : P.ph === "hit" && P.t < 0.07 ? "ham2" : "ham1" });
  function force(P, V, b, w, c, k) { if (P.ph !== "raise") return; const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y); K.meter(b, sx + (P.pw > c + k ? Math.sin(K.now * 60) * 0.6 : 0), sy - 41, 34, P.pw, (q) => (q < c - k ? "calm" : q <= c + k ? "good" : "hot"), true); }

  // ================================================================ 일꾼: 장작 패기
  /* 통나무마다 알맞은 힘이 다르다: 가는 것은 살짝, 굵은 것은 세게, 옹이 진 것은 딱 맞게. 약하면 도끼가 박히고, 세면 통나무가 넘어간다 */
  const LOGS = [{ id: "thin", W: 13, H: 19, c: 0.5, k: 0.1 }, { id: "mid", W: 18, H: 20, c: 0.68, k: 0.1 }, { id: "thick", W: 23, H: 21, c: 0.86, k: 0.09 }, { id: "knot", W: 18, H: 20, c: 0.74, k: 0.055, knot: true }];
  const logOf = (w, h) => LOGS[[0, 1, 1, 2, 1, 0, 3, 2][hash(w, h.who, "log", h.i) % 8]];
  const CHOP = {
    word: "내려치기", press,
    step(P, w, dt) {
      const h = WS(w).h, L = logOf(w, h), k = L.k + skill(w, "woodwork") * 0.01; if (w.player.energy < 1) return Play.stop(); P.halves = (P.halves || []).filter((q) => (q.t += dt) < 0.7);
      if (P.set > 0) { P.set -= dt; if (P.ph === "hit" && P.t > 0.26) { P.ph = "stand"; P.t = 0; } if (P.set <= 0) { snd("knock", 0.1); if (h.i >= h.n) return finishChop(w); } return; }   /* 다음 통나무를 올려놓는 동안 */
      swing(P, w, dt, L.c, k, (o, off) => {
        const x = h.at[0] + 0.5, y = h.at[1] + 0.55; G.spend(w, 2, 0.9);
        if (o < 0) { P.d = (P.d || 0) + 0.45; h.q -= 0.03; snd("axe", 0.2); jolt(0.06); K.chips(x, y, 0.9, 3, false); }   /* 박혔다: 두세 번이면 갈라진다 */
        else if (o > 0) { h.q -= 0.05; P.tip = P.dir === "left" ? -1 : 1; snd("thud"); jolt(0.14); K.dust(x, y, 5); P.set = 0.75; }
        if (!o || P.d >= 1) { P.halves = [{ s: -1, t: 0, L }, { s: 1, t: 0, L }]; P.d = 0; h.i++; P.set = 0.5; P.streak = o ? 0 : (P.streak || 0) + 1; snd("axe", 0.6); snd("knock", 0.5 + Math.min(0.4, P.streak * 0.06)); jolt(o ? 0.1 : 0.18); K.chips(x, y, 0.9, 9, false); if (!o && off < 0.4) G.hitStop = 0.03; }
      }, 1);
    },
    pose: (P) => (P.set > 0 && P.ph === "stand" ? { pose: "crouch1" } : swingPose(P, "axe")),
    draw() {}, gauge(P, V, b, w) { const h = WS(w).h, L = logOf(w, h); force(P, V, b, w, L.c, L.k + skill(w, "woodwork") * 0.01); },
  };
  function finishChop(w) { const h = WS(w).h; K.end(); return tell(w, G.handDone(w, `${w.npcs[h.who].name}의 집 앞에 장작을 쌓았다.`, clamp(h.q, 0.3, 1), h.who)); }
  /** 놀이가 끝난 말은 화면 알림으로 (ui.js) */
  const tell = (w, r) => { if (Play.onDone) Play.onDone(r); else G.log(w, r.text, "good"); };
  /** 집 앞 두 칸: 모탕 자리와 설 자리 */
  const yard = (w, bd) => { for (const see of [true, false]) for (const y of [bd.y + bd.h, bd.y + bd.h + 1]) for (let x = bd.x + bd.w; x >= bd.x - 1; x--) for (const s of [-1, 1]) if (x !== bd.door[0] && x + s !== bd.door[0] && ![bd.door[0], bd.door[0] - 1].includes(x - s) && open(w, x, y) && open(w, x + s, y) && open(w, x - s, y) && (!see || [x, x + s, x - s].every((q) => seen(w, q, y)))) return { at: [x, y], stand: [x + s, y], pile: [x - s, y] }; return null; };
  G.registerHandWork("chop_wood", {
    none: (w, pl) => (folks(w, pl.town, 2 + cold(w)).some((n) => yard(w, homeOf(n))) ? null : "오늘은 장작을 맡길 사람이 없다"),
    start(w, pl, ws) {
      const all = folks(w, pl.town, 2 + cold(w)).filter((n) => yard(w, homeOf(n))), c = all[hash(w, "chop", served(w).length) % all.length], n = 6 + cold(w) * 2;
      served(w).push(c.id); ws.h = { who: c.id, ...yard(w, homeOf(c)), n, i: 0, q: 1, fee: 2 + cold(w) }; return `${c.name}의 부탁: 집 앞에서 장작 패기.`;
    },
    spots(w, ws) { const h = ws.h; if (Play.now) return []; return [{ x: h.at[0] + 0.5, y: h.at[1] + 0.5, h: 26, r: 1.7, hold: true, stand: [h.stand[0] + 0.5, h.stand[1] + 0.6], label: "장작 패기", run: (held) => { w.ppos.x = h.stand[0] + 0.5 + (h.at[0] - h.stand[0]) * 0.1; w.ppos.y = h.stand[1] + 0.6; Play.begin(w, CHOP, { dir: h.at[0] < h.stand[0] ? "left" : "right", hold: !!held, set: 0.01, d: 0 }); } }]; },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check(w, h) {
      const miss = h.n - h.i; return { part: h.i / h.n, pay: Math.round(h.fee * h.i / h.n), short: miss > 0, left: `통나무가 아직 ${CNT[miss]} 개 남았던데요.`, me: miss ? `통나무 ${CNT[h.n]} 개 중에 ${CNT[h.i]} 개를 팼어요.` : "장작 다 패서 쌓아 뒀어요.",
        see: miss ? "집 앞에 있는 거 봤어요. 한 만큼만 드릴게요." : h.q < 0.5 ? "크기가 들쭉날쭉하지만 불은 잘 붙겠네요. 고마워요." : cold(w) ? "집 앞에 쌓인 거 봤어요. 이제 춥지 않겠네요. 고마워요!" : "집 앞에 쌓인 거 봤어요. 한동안 든든하겠네요. 고마워요!" };
    },
    items(V, b, w, ws) {
      const h = ws.h, P = B() && WS(w) === ws && B().X === CHOP ? B() : null;
      return [{ d: h.at[1] + 0.58, f: () => {
        const [x, y] = V.toBuf(h.at[0] + 0.5, h.at[1] + 0.58), blk = stump("block", 27, 17); shadow(b, x, y, 9); K.put(b, blk, x - 6.75, y - 8);
        if (h.i < h.n && !(P && P.halves && P.halves.length)) { const L = logOf(w, h), im = stump(L.id, L.W, L.H, L), t = P && P.set > 0 && P.tip ? clamp((0.75 - P.set) * 5, 0, 1) : 0; if (P && !(P.set > 0)) P.tip = 0; b.save(); b.translate(Math.round((x + (t ? P.tip * t * 9 : 0)) * 2) / 2, Math.round((y - 5.5 + t * 5) * 2) / 2); if (t) b.rotate(P.tip * t * Math.PI / 2); b.drawImage(im, -L.W / 4, -L.H / 2, L.W / 2, L.H / 2); b.restore(); if (P && P.d > 0) for (let i = 0; i < 5; i++) dot(b, x - 0.5, y - 5.5 - L.H / 2 + 2 + i, 0.5, "#2e1c14"); }
        if (P) for (const q of P.halves || []) { const im = stump(q.L.id + q.s, q.L.W, q.L.H, { half: q.s }), t = q.t; b.save(); b.globalAlpha = clamp((0.7 - t) * 5, 0, 1); b.translate(x + q.s * (2 + t * 26), y - 8 - Math.sin(Math.min(1, t * 1.6) * Math.PI) * 9 + Math.min(1, t * 1.6) * 7); b.rotate(q.s * t * 4); b.drawImage(im, q.s < 0 ? 0 : Math.floor(q.L.W / 2), 0, Math.ceil(q.L.W / 2), q.L.H, -q.L.W / 8, -q.L.H / 4, q.L.W / 4, q.L.H / 2); b.restore(); }
      } }, { d: h.pile[1] + 0.35, f: () => { const [x, y] = V.toBuf(h.pile[0] + 0.5, h.pile[1] + 0.35), L = K.pic("log", K.LOG, K.LOGC); let n = h.i * 2, row = 0; if (n) shadow(b, x, y, Math.min(n, 5) * 2 + 3); for (const m of [5, 4, 4, 3, 2, 1]) { const q = Math.min(m, n); n -= q; for (let i = 0; i < q; i++) K.put(b, L, x - 10 + (5 - m) * 2 + i * 4, y - (row + 1) * 3.6); row++; } } }];
    },
  });
  const cold = (w) => (["가을", "겨울"].includes(w.season) ? 1 : 0);

  // ================================================================ 목수: 집 수리
  /* 낡은 집 앞벽에 덧댄 널이 들떠 있다. 널마다 못 둘. 알맞은 힘이면 두 번에 박히고, 너무 세면 못이 휜다 */
  const old = (w, town) => G.MAP.buildings.filter((bd) => bd.kind === "house" && bd.town === town && !G.ruined(w, bd) && (() => { const a = w.assets[A.houseId(town, bd.hid)], o = a && a.owner != null && w.npcs[a.owner]; return o && o.alive && o !== w.player && o.town === town && a.worn >= 1.5 && A.needCash(w, o) >= A.fixAsk(w.player) * 2 && !served(w).includes(o.id) && front(w, bd).length; })());
  const boardAt = (h) => h.b.findIndex((q) => q.d[0] < 1 || q.d[1] < 1);
  const NAIL = {
    word: "망치질", press, reach: 1.9,
    step(P, w, dt) {
      const h = WS(w).h, i = boardAt(h), k = 0.1 + skill(w, "woodwork") * 0.012; if (w.player.energy < 1) return Play.stop();
      if (i < 0) { if (P.ph !== "hit" || P.t > 0.24) finishFix(w); return; } if (i !== P.i && P.ph === "stand") { Play.stop(); return; }
      swing(P, w, dt, K.SWEET, k, (o, off) => { const q = h.b[P.i], s = q.d[0] < 1 ? 0 : 1; G.spend(w, 2, 0.9); q.d[s] += o ? (o < 0 ? 0.35 : 0.4) : 0.52; h.hits++; h.q += o ? 0 : 1 - off * 0.2; if (o > 0) q.bent = 1; if (q.d[s] >= 1) q.d[s] = 1; snd("knock", o ? 0.1 : 0.5); jolt(o ? 0.06 : 0.15); K.chips(q.x + (s ? 0.28 : -0.28), h.y, 0.75, o ? 2 : 5, false); if (!o) G.hitStop = 0.03; });
    },
    pose: (P) => swingPose(P, "hammer"), draw() {}, gauge(P, V, b, w) { force(P, V, b, w, K.SWEET, 0.1 + skill(w, "woodwork") * 0.012); },
  };
  function finishFix(w) {
    const h = WS(w).h, o = w.npcs[h.who], q = h.q / Math.max(1, h.hits), p = w.player; K.end(); snd("great"); mend(w, h, 1); p.fixSold = (p.fixSold || 0) + 1; w.record("house_fix", `${jo(p.name, "이/가")} ${o.name}의 낡은 집을 고쳤다`, { actor: p.id, target: o.id, town: h.town, imp: 1, wr: 0.05 });
    return tell(w, G.handDone(w, `${o.name}의 집을 고쳤다.`, clamp(q, 0.3, 1), h.who));
  }
  /** 고친 만큼 집이 덜 낡는다 */
  function mend(w, h, part) { const a = w.assets[A.houseId(h.town, h.hid)], to = Math.max(0, 0.6 * (0.8 - h.q / Math.max(1, h.hits))); a.worn = Math.max(0, a.worn - Math.max(0, a.worn - to) * part); }
  /* pl.who: 특기로 고른 집주인의 집만 */
  const worn = (w, pl) => old(w, pl.town).filter((b) => pl.who === undefined || w.assets[A.houseId(pl.town, b.hid)].owner === pl.who);
  G.registerHandWork("fix_house", {
    none: (w, pl) => (worn(w, pl).length ? null : pl.who === undefined ? "지금 고칠 집이 없다" : "그 집은 아직 멀쩡하다"),
    start(w, pl, ws) {
      const bd = worn(w, pl).sort((a, b) => w.assets[A.houseId(pl.town, b.hid)].worn - w.assets[A.houseId(pl.town, a.hid)].worn)[0], a = w.assets[A.houseId(pl.town, bd.hid)], mid = bd.x + bd.w / 2, y = bd.y + bd.h, xs = [-1.58, -0.84, 0.97].slice(a.worn >= 3 ? 0 : 1).map((k) => { const x = mid + k, s = [k < 0 ? -1 : 1, k < 0 ? 1 : -1].find((q) => open(w, Math.floor(x + q * 0.95), y)) || 0; return [x, s]; });   /* 문 왼쪽에 둘, 오른쪽에 하나 (그림의 창 아래 빈 벽) */
      served(w).push(a.owner); ws.h = { who: a.owner, fee: A.fixAsk(w.player) * 2, town: pl.town, hid: bd.hid, y: bd.y + bd.h, b: xs.map(([x, s], i) => ({ x: Math.round(x * 100) / 100, s, t: hash(w, bd.hid, i) % 2 ? 1 : -1, d: [0, 0] })), hits: 0, q: 0 }; return `${w.npcs[a.owner].name}의 부탁: 낡은 집 고치기.`;
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    stop: (w, ws, part) => mend(w, ws.h, part),
    check(w, h) {
      const a = w.assets[A.houseId(h.town, h.hid)], ok = h.b.filter((q) => q.d[0] >= 1 && q.d[1] >= 1).length, miss = h.b.length - ok; return { part: ok / h.b.length, pay: Math.round(h.fee * ok / h.b.length), short: miss > 0, left: `들뜬 널이 아직 ${CNT[miss]} 장 남았던데요.`,
        wrong: !miss && a && a.worn >= 1.5 ? "벽이 아직도 덜컹거리는데요. 다시 봐 줘요." : null, me: miss ? `널을 ${CNT[ok]} 장만 다시 박았어요.` : "집 앞벽 다 고쳤어요.",
        see: miss ? "봤어요. 고친 만큼만 드릴게요." : h.b.some((q) => q.bent) ? "못이 좀 휘었지만 이제 안 덜컹거리네요. 고마워요." : "벽이 이제 안 덜컹거리네요. 고마워요!" };
    },
    spots(w, ws) { const h = ws.h; if (Play.now) return []; return h.b.filter((q) => q.d[0] < 1 || q.d[1] < 1).map((q) => ({ x: q.x, y: h.y - 0.3, h: 12, w: 0.5, r: 1.3, tall: 1.4, hold: true, stand: [q.x + q.s * 0.95, h.y + 0.35], label: "못 박기", name: "들뜬 널", run: (held) => { w.ppos.x = q.x + q.s * 0.95; w.ppos.y = h.y + 0.3; const i = h.b.indexOf(q); [h.b[0], h.b[i]] = [h.b[i], h.b[0]]; Play.begin(w, NAIL, { dir: q.s < 0 ? "right" : q.s ? "left" : "up", hold: !!held, i: boardAt(h) }); } })); },
    items(V, b, w, ws) {
      const h = ws.h, L = K.pic("plank", K.PLANK, K.PLANKC);
      return h.b.map((q) => ({ d: h.y + 0.01, f: () => {
        const [x, y] = V.toBuf(q.x, h.y), k = (q.d[0] + q.d[1]) / 2, off = 1 - k; b.fillStyle = "#1e120c"; if (off > 0.05) { b.fillRect(Math.round(x * 2) / 2 - 5, Math.round(y * 2) / 2 - 10.5, 10, 3); b.fillRect(Math.round(x * 2) / 2 - 3.5, Math.round(y * 2) / 2 - 11, 6, 4); }
        b.save(); b.translate(Math.round(x * 2) / 2, Math.round((y - 9 + off * 2) * 2) / 2); b.rotate(q.t * 0.2 * off); b.drawImage(L, 0, 0, 12, 7, -6, -1.75, 6, 3.5); b.drawImage(L, 20, 0, 12, 7, 0, -1.75, 6, 3.5); for (const s of [0, 1]) { const X = (s ? 1 : -1) * 4.25, d = q.d[s], live = s === (q.d[0] < 1 ? 0 : 1); if (d >= 1) { dot(b, X - 0.5, -0.75, 1.5, "#3a3d46"); dot(b, X - 0.5, -0.75, 0.5, "#c8ccd4"); } else if (live) { const n = 4 * (1 - d); for (let i = 0; i < n * 2; i++) dot(b, X + (q.bent ? i * 0.2 : 0), -0.5 - i / 2, 0.5, "#c8ccd4"); dot(b, X - 0.5 + (q.bent ? n * 0.4 : 0), -1 - n, 1.5, "#4a4d58"); } } b.restore();
      } }));
    },
  });

  // ================================================================ 목동: 풀밭 몰이
  /* 문을 열면 가축이 나온다. 뒤에서 다가가면 앞으로 달아난다: 그렇게 풀밭까지 몰고, 풀을 뜯는 동안 새는 녀석을 붙들고, 도로 몰아 문을 닫는다. 부르면 잠깐 내 쪽으로 온다 */
  const RING = 3.4, herdIn = (w, h) => G.animals.filter((a) => a.rec && a.town === h.town && h.ks.includes(a.rec.k));
  /** 그 자리까지 걸어갈 길의 지도(가까울수록 작은 수): 가축은 이 내리막을 따라 밀린다 */
  function field(w, tx, ty, R = 26) { const N = R * 2 + 1, x0 = tx - R, y0 = ty - R, d = new Int16Array(N * N).fill(-1), q = [R * N + R]; d[q[0]] = 0; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % N, y = (c - x) / N; for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + e, k = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || d[k] >= 0 || !G.walkable(w, x0 + X, y0 + Y)) continue; d[k] = d[c] + 1; q.push(k); } } return { at: (x, y) => { const X = Math.floor(x) - x0, Y = Math.floor(y) - y0; return X < 0 || Y < 0 || X >= N || Y >= N ? -1 : d[Y * N + X]; } }; }
  let F = null;   /* 지금 단계의 길 지도 (저장하지 않는다) */
  const goal = (w, h) => { const P = G.MAP.pens[h.town], key = `${h.st}:${h.town}:${w.day}`; if (!F || F.key !== key) F = { key, ...field(w, ...(h.st === "out" ? h.to : [P.gx, P.gy + 1])) }; return F; };
  function flow(f, x, y) { const c = f.at(x, y); if (c < 0) return [0, 0]; let bx = 0, by = 0, m = c; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = f.at(x + i, y + j); if (v < 0 || v >= m || (i && j && (f.at(x + i, y) < 0 || f.at(x, y + j) < 0))) continue; m = v; bx = Math.floor(x) + i + 0.5 - x; by = Math.floor(y) + j + 0.5 - y; } const L = Math.hypot(bx, by) || 1; return [bx / L, by / L]; }
  function graze(w, ws, a, dt) {
    const h = ws.h, me = w.ppos, P = a.pen, f = goal(w, h), inPen = G.inPenRect(P, a.x, a.y), dp = dist(a.x, a.y, me.x, me.y), far = h.st === "out" ? dist(a.x, a.y, h.to[0] + 0.5, h.to[1] + 0.5) : 99; let vx = 0, vy = 0;
    const [fx, fy] = flow(f, a.x, a.y), gd = f.at(a.x, a.y), ux = (a.x - me.x) / (dp || 1), uy = (a.y - me.y) / (dp || 1), fear = clamp((3 - dp) / 3, 0, 1);
    if (h.st === "home" && inPen) { if (a.out) { G.bringIn(w, a); snd("pickup"); a.gap = 0; } vx = a.gap > 0 ? a.wx : 0; vy = a.gap > 0 ? Math.max(0, a.wy) : 0; if (a.y < P.y0 + 1) vy = 0.9; }
    else if ((a.slip = Math.max(0, (a.slip || 0) - dt)) > 0) { vx = fx * 1.8; vy = fy * 1.8; }   /* 울타리에 걸렸으면 잠깐 길을 따라 빠져나온다 */
    else if (h.st === "home" && gd >= 0 && gd < 5) { vx = fx * 1.6; vy = fy * 1.6; }   /* 문이 보이면 스스로 들어간다 */
    else if (h.call > 0 && dp > 1.8 && dp < 11 && !inPen) { vx = -ux * 2.5; vy = -uy * 2.5; }
    else if (inPen) { vx = fx * 1.1; vy = fy * 1.1; if (fear) { vx += fx * 1.4 * fear; vy += fy * 1.4 * fear; } }
    else if (fear > 0.05) { const back = ux * fx + uy * fy < -0.35, s = 1 + 2.5 * fear; vx = (ux * (back ? 1 : 0.5) + fx * (back ? 0 : 0.8)) * s; vy = (uy * (back ? 1 : 0.5) + fy * (back ? 0 : 0.8)) * s; }   /* 앞을 막아서면 뒤로 물러난다 */
    else if (h.st === "out" && gd >= 0 && far > RING && dist(a.x, a.y, P.gx + 0.5, P.gy) < 3) { vx = fx; vy = fy; }   /* 문 앞은 비켜 준다 */
    else {
      a.gap = (a.gap || 0) - dt; if (a.gap <= 0) { const stray = h.st === "out" && far < RING && Math.random() < 0.16, ang = stray ? Math.atan2(a.y - h.to[1], a.x - h.to[0]) : rnd(0, 6.28); a.gap = rnd(1.2, 3); a.wx = a.wy = 0; if (stray) { a.gap = 3; a.wx = Math.cos(ang) * 1.1; a.wy = Math.sin(ang) * 1.1; } else if (Math.random() < 0.45) { a.wx = Math.cos(ang) * 0.45; a.wy = Math.sin(ang) * 0.45; } }
      vx = a.wx || 0; vy = a.wy || 0;
    }
    for (const o of h.live || []) { const d = dist(a.x, a.y, o.x, o.y); if (o !== a && d < 0.75) { const s = (0.75 - d) * (gd >= 0 && gd < 4 && h.st === "home" ? 0.6 : 3) / (d || 1); vx += (a.x - o.x) * s; vy += (a.y - o.y) * s; } }
    const k = Math.min(1, dt * 6); a.vx += (vx - a.vx) * k; a.vy += (vy - a.vy) * k; if (Math.hypot(a.vx, a.vy) < 0.12) a.vx = Math.sign(a.vx || 1) * 0.01, a.vy = 0;
    const ok = (x, y) => G.walkable(w, Math.floor(x), Math.floor(y)), nx = a.x + a.vx * dt, ny = a.y + a.vy * dt; const bx = !ok(nx, a.y), by = !ok(bx ? a.x : nx, ny); if (!bx) a.x = nx; if (!by) a.y = ny; a.jam = (bx || by) && Math.hypot(vx, vy) > 0.5 ? (a.jam || 0) + dt : 0; if (a.jam > 0.4) { a.jam = 0; a.slip = 0.9; }
    if (!G.inPenRect(P, a.x, a.y) && h.st !== "home" && !a.out) { a.out = true; a.stray = a.rec; } if (a.out) a.rec.out = { x: a.x, y: a.y, day: w.day }; a.state = "idle"; a.t = 1;
  }
  /** 우리 문에서 걸어서 열 칸 남짓 떨어진 트인 풀밭. 날마다 다른 곳 */
  function meadow(w, town) {
    const P = G.MAP.pens[town], f = field(w, P.gx, P.gy - 1), M = G.MAP, out = [];
    for (let y = P.gy - 20; y <= P.gy + 20; y++) for (let x = P.gx - 20; x <= P.gx + 20; x++) { const d = f.at(x, y); if (d < 9 || d > 22 || G.townAt(x, y) !== town) continue; let n = 0; for (let j = -2; j <= 4; j++) for (let i = -3; i <= 3; i++) if (M.getT(x + i, y + j) === G.T.GRASS && f.at(x + i, y + j) >= 0) n++; if (n >= 34) out.push([x, y, n]); }
    out.sort((a, b) => b[2] - a[2] || hash(w, a[0], a[1]) % 97 - hash(w, b[0], b[1]) % 97); const top = out.filter((q) => q[2] >= out[0][2] - 2); return top.length ? top[hash(w, town, "풀") % top.length].slice(0, 2) : null;
  }
  const big = (w, town) => G.herdOf(w, town).filter((r) => r.type !== "chicken" && !r.out), penHome = (w, pl) => (G.MAP.pens || {})[pl.town];
  function folded(w) {   /* 문을 닫고 센다 */
    const ws = WS(w), h = ws.h, all = herdIn(w, h), out = all.filter((a) => a.out), n = all.length - out.length; loose(w, h); if (G.gateOpen(w, h.town)) G.toggleGate(w, h.town); snd("door_shut");
    for (const a of all) if (!a.out) { const r = a.rec; r.hungry = 0; r.trust = Math.min(5, r.trust + 0.3); if (r.type === "cow" && !r.young) r.ready = Math.min(2, r.ready + 1); if (r.type === "pig" && !r.young) r.ready = Math.min(10, r.ready + 1); }
    const left = out.length ? ` ${jo(out[0].rec.name, "이/가")} 아직 밖에 있다.` : ""; return G.handDone(w, `가축 ${n}마리가 풀을 뜯고 돌아왔다.${left}`, clamp(n / Math.max(1, all.length), 0.2, 1));
  }
  function loose(w, h) { for (const a of herdIn(w, h)) { a.flock = null; a.t = 0; } h.live = null; F = null; }
  G.registerHandWork("drive_herd", {
    none: (w, pl) => (!penHome(w, pl) ? "이 마을에는 공동 우리가 없다" : !G.grazeDay(w) ? "오늘은 풀밭에 못 나간다" : G.hour(w) >= 17 || G.hour(w) < 5 ? "해가 있을 때 나가야 한다" : big(w, pl.town).length ? null : "몰고 나갈 가축이 없다"),
    start(w, pl, ws) {
      const to = meadow(w, pl.town); if (!to) { G.ext(w).ws = null; return "가까운 데에 풀밭이 없다."; }
      ws.h = { town: pl.town, ks: big(w, pl.town).map((r) => r.k), st: "gate", to, k: 0 }; return "우리 문을 열고 풀밭까지 몰고 간다.";
    },
    spots(w, ws) {
      const h = ws.h, P = G.MAP.pens[h.town], gate = { x: P.gx + 0.5, y: P.gy + 0.5, h: 20, r: 1.7 }, call = { any: true, label: "부르기", run: () => { h.call = 1.8; snd("bow", 784, 0.3); } }, far = (h.live || []).filter((a) => a.out).map((a) => ({ animal: a, far: true, x: a.x, y: a.y, h: 18, r: 0, label: "부르기", run: call.run }));
      if (h.st === "gate") return [{ ...gate, label: "문 열기", run: () => { if (!G.gateOpen(w, h.town)) G.toggleGate(w, h.town); snd("door"); h.st = "out"; } }];
      if (h.st === "home" && herdIn(w, h).some((a) => !a.out)) return [{ ...gate, label: "문 닫기", run: () => folded(w) }, call, ...far];
      return [{ x: (h.st === "out" ? h.to[0] : P.gx) + 0.5, y: (h.st === "out" ? h.to[1] : P.gy) + 0.5, r: 0, label: h.st === "out" ? "풀밭" : "우리", far: true, w: 0, run: () => null }, call, ...far];
    },
    tick(w, ws, dt) {
      const h = ws.h; if (h.st === "gate" || !w.ppos) return; h.call = Math.max(0, (h.call || 0) - dt); const live = herdIn(w, h); Object.defineProperty(h, "live", { value: live, enumerable: false, configurable: true, writable: true });
      for (const a of live) if (!a.flock) { a.gap = 0; a.flock = (q, t) => (WS(w) === ws ? graze(w, ws, q, t) : (q.flock = null)); }
      if (!G.gateOpen(w, h.town)) G.toggleGate(w, h.town); const near = live.filter((a) => a.out && dist(a.x, a.y, h.to[0] + 0.5, h.to[1] + 0.5) < RING).length; h.near = near;
      if (h.st === "out" && live.length && near / live.length > 0.5) { h.k = Math.min(1, h.k + dt / 14 * near / live.length); if (h.k >= 1) { h.st = "home"; snd("good"); G.spend(w, 0, 3); } }
    },
    leave(w, ws) { const h = ws.h, out = herdIn(w, h).filter((a) => a.out); loose(w, h); return out.length ? `가축 ${out.length}마리가 밖에 있다.` : ""; },
    ground(V, b, w, ws) { const h = ws.h; if (h.st !== "out") return; const [x, y] = V.toBuf(h.to[0] + 0.5, h.to[1] + 0.5), r = RING * 16, n = 120, on = Math.round(h.k * n); for (let i = 0; i < n; i++) { if (i % 5 > 2) continue; const a = i / n * Math.PI * 2 - Math.PI / 2; b.globalAlpha = i < on ? 0.95 : 0.5; dot(b, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, i < on ? 1.5 : 1, i < on ? "#8fe08a" : "#fff2c0"); } b.globalAlpha = 1; },
    over(V, b, w, ws) {
      const h = ws.h; if (h.st === "gate" || !h.live) return; const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y);
      if (h.st === "out" && h.k > 0) K.meter(b, sx, sy - 41, 30, h.k, () => "good");
      if (h.call > 0) { const r = (1.8 - h.call) * 40; b.globalAlpha = h.call / 1.8 * 0.6; for (let i = 0; i < 60; i++) if (i % 4 < 2) dot(b, sx + Math.cos(i / 60 * 6.283) * r, sy - 8 + Math.sin(i / 60 * 6.283) * r * 0.6, 1, "#fff2c0"); b.globalAlpha = 1; }
      for (const a of h.live) if (h.st === "home" ? a.out && dist(a.x, a.y, w.ppos.x, w.ppos.y) > 7 : h.near && a.out && dist(a.x, a.y, h.to[0] + 0.5, h.to[1] + 0.5) > RING) { const [x, y] = V.toBuf(a.x, a.y), up = Math.abs(Math.sin(K.now * 5)) * 2; K.arrow(b, x, y - 20 - up, 0, 1, "#ffd84a"); }   /* 새는 녀석 */
    },
  });

  // ================================================================ 목동: 우리 돌보기
  /* 오늘 손이 가야 하는 일만 세어 돈다: 빈 여물통, 둥지의 달걀, 젖, 털, 아직 쓰다듬지 않은 녀석 */
  const chores = (w, town) => {
    const H = G.herdOf(w, town).filter((r) => !r.out), out = [], live = (r) => G.animals.find((a) => a.rec === r), e = G.ext(w);
    if ((e.inv.fiber || 0) > 0 && !G.grazeDay(w) && G.troughOf(w, town) < H.length) out.push({ k: "feed" });
    if (H.some((r) => r.type === "chicken" && r.ready > 0 && r.brood == null)) out.push({ k: "egg" });
    for (const r of H) { const a = live(r); if (a && (r.pet !== w.day || (r.type === "cow" && r.ready > 0))) out.push({ k: "a" + r.k, a }); } return out;
  };
  G.registerHandWork("tend_pen", {
    none: (w, pl) => (!penHome(w, pl) ? "이 마을에는 공동 우리가 없다" : G.herdOf(w, pl.town).some((r) => !r.out && (r.pet !== w.day || (r.type === "cow" && r.ready > 0))) ? null : "오늘은 다 돌봤다"),
    start(w, pl, ws) { ws.h = { town: pl.town, got: 0 }; ws.steps[0].n = 0; return "우리에 들어가 가축을 돌본다."; },
    spots(w, ws) {
      const h = ws.h, P = G.MAP.pens[h.town], list = chores(w, h.town), s = ws.steps[0]; if (!list.length && !h.got) return [{ x: P.gx + 0.5, y: P.gy + 0.5, r: 0, w: 0, label: "우리", run: () => null }]; s.n = Math.min(8, Math.max(s.n, h.got + list.length)); s.got = h.got;
      const did = (t) => { h.got++; s.got = h.got; const end = h.got >= s.n || !chores(w, h.town).length; if (!end) return t ? { text: t } : null; const r = G.handDone(w, "가축을 다 돌봤다.", 0.8); return { ...r, text: `${t ? t + " " : ""}${r.text}` }; };
      return list.map((c) => { if (c.k === "feed" || c.k === "egg") { const t = inPen(w, h.town, c.k === "feed" ? G.O.TROUGH : G.O.COOP); if (!t) return null; return { x: t[0] + 0.5, y: t[1] + 0.5, h: 16, r: 1.7, label: c.k === "feed" ? "여물 주기" : "달걀 줍기", run: () => { const x = c.k === "feed" ? G.feedTrough(w, h.town) : G.collectEggs(w, h.town); snd("pickup"); return did(typeof x === "string" ? x : ""); } }; } const j = G.herdChore(w, c.a); return { animal: c.a, x: c.a.x, y: c.a.y, h: 18, r: 1.6, label: j.label, run: () => { const x = G.herdChore(w, c.a).run(); snd("good", 0.4); return did(x); } }; }).filter(Boolean).sort((a, b) => dist(a.x, a.y, w.ppos.x, w.ppos.y) - dist(b.x, b.y, w.ppos.x, w.ppos.y));
    },
  });
  const inPen = (w, town, o) => { const P = G.MAP.pens[town]; for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) if (G.objAt(w, x, y) === o) return [x, y]; return null; };
})(typeof window !== "undefined" ? window : globalThis);
