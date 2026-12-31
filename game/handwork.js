/* 손으로 하는 일 (docs/WORK_STEPS.md 8장): 직업마다 지도 위에서 이어지는 한 판.
 * 짐 나르기 · 장작 패기(일꾼), 집 수리(목수), 풀밭 몰이 · 가축 돌보기(목동), 옷 제작 · 옷 수선(재봉사), 흥정 · 저울 장사(상인), 만남 주선 · 편지 전달(중매쟁이), 흔적 추적 · 보물찾기(모험가),
 * 다툼 중재(경비병), 고민 상담(사제), 검술 지도(용병), 옷 염색(연금술사), 먼 마을 편지(우편배달부), 가구 제작(목수).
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
  const load = (V, b, L, x, y) => { if (L.furn) { const [ox, oy] = V.toBuf(0, 0); b.save(); b.translate(x - 8 - ox, y - 14 - oy); V.furniture(b, 0, 0, L.furn); b.restore(); return; } const im = V.decor(L.im); if (im) b.drawImage(im, L.cut[0], 0, L.cut[1], im.height, Math.round((x - L.cut[1] / 4) * 2) / 2, Math.round((y - im.height / 2) * 2) / 2, L.cut[1] / 2, im.height / 2); };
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
      const all = folks(w, pl.town, 3), c = all[hash(w, "haul", served(w).length) % all.length], bd = homeOf(c), kinds = Object.keys(LOADS).filter((k) => !LOADS[k].furn), kind = kinds[hash(w, c.id, "load") % kinds.length];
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

  Object.assign(K, { swing, press, swingPose, force, draw, stump, shadow, open, seen, toward, OUT });   /* 손으로 만들기(making.js)도 쓴다 */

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
  /* 보고할 일로 남으면 미션 창과 그 사람 머리 위 느낌표가 알린다. 혼잣말은 달리 알 길이 없는 결과(장사 · 보물 · 사냥)에만 */
  /** 끝난 일은 하루 기록에만 적는다: 무슨 일이 있었는지는 사람의 말과 그림이 보여 준다. mine 내가 알아낸 것(상자 속)만 혼잣말로 */
  const tell = (w, r) => { if (Play.onDone) Play.onDone(r); };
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
    const h = WS(w).h, o = w.npcs[h.who], q = h.q / Math.max(1, h.hits), p = w.player; K.end(); mend(w, h, 1); p.fixSold = (p.fixSold || 0) + 1; w.record("house_fix", `${jo(p.name, "이/가")} ${o.name}의 낡은 집을 고쳤다`, { actor: p.id, target: o.id, town: h.town, imp: 1, wr: 0.05 });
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
  function field(w, tx, ty, R = 26) { const N = R * 2 + 1, x0 = tx - R, y0 = ty - R, d = new Int16Array(N * N).fill(-1), q = [R * N + R]; d[q[0]] = 0; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % N, y = (c - x) / N; for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + e, k = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || d[k] >= 0 || !open(w, x0 + X, y0 + Y)) continue; d[k] = d[c] + 1; q.push(k); } } return { at: (x, y) => { const X = Math.floor(x) - x0, Y = Math.floor(y) - y0; return X < 0 || Y < 0 || X >= N || Y >= N ? -1 : d[Y * N + X]; } }; }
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
    const ok = (x, y) => open(w, Math.floor(x), Math.floor(y)) /* 내가 드나드는 집 안으로는 들이지 않는다 */, nx = a.x + a.vx * dt, ny = a.y + a.vy * dt; const bx = !ok(nx, a.y), by = !ok(bx ? a.x : nx, ny); if (!bx) a.x = nx; if (!by) a.y = ny; a.jam = (bx || by) && Math.hypot(vx, vy) > 0.5 ? (a.jam || 0) + dt : 0; if (a.jam > 0.4) { a.jam = 0; a.slip = 0.9; }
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

  // ================================================================ 목동: 가축 돌보기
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

  // ================================================================ 사람을 찾아가거나 불러오는 일이 함께 쓰는 것
  const who = (id) => G.walkers.get(id), near = (w, k, d = 42) => !!k && dist(k.x, k.y, w.ppos.x, w.ppos.y) <= d;
  /** 지금 만날 수 있는 어른들: 깨어 있고 이 마을 안을 다니는 사람 */
  const about = (w, town, v = 0) => w.residents(town, true).filter((n) => n !== w.player && A.isAdult(n) && !A.asleep(w, n) && !n.trip && !n.away && !n.at_war && !n.ill && !(n.jail > 0) && near(w, who(n.id)) && !who(n.id).road && A.needCash(w, n) >= v && !served(w).includes(n.id));
  /** 그 사람 앞의 자리. 다른 건물 안에 있으면 그리로 길만 안내한다 */
  const meet = (w, id, label, run, hold) => { const k = who(id), b = G.insideBuilding(w); if (!k) return []; return [{ npc: id, x: k.x, y: k.y, h: 40, r: (b ? k.inside && G.MAP.buildings[k.bd] === b : !k.inside) ? 1.9 : 0, hold, label, name: w.npcs[id].name, run }]; };
  /** 말풍선 (글자 없이 그림만 담는다). (x, y)는 꼬리 끝 */
  function balloon(b, x, y, W, H, c = "#fff8e6") { const X = Math.round((x - W / 2) * 2) / 2, Y = Math.round((y - H - 3) * 2) / 2; b.fillStyle = OUT; b.fillRect(X + 1, Y, W - 2, H); b.fillRect(X, Y + 1, W, H - 2); b.fillRect(X + W / 2 - 2, Y + H, 4, 1); b.fillRect(X + W / 2 - 1, Y + H + 1, 2, 1); b.fillStyle = c; b.fillRect(X + 1, Y + 1, W - 2, H - 2); b.fillRect(X + W / 2 - 1, Y + H - 1, 2, 2); return [X + W / 2, Y + H / 2]; }
  const icon = (b, id, x, y, s = 12) => { const im = root.WorldView.icon(id); if (im) b.drawImage(im, Math.round((x - s / 2) * 2) / 2, Math.round((y - s / 2) * 2) / 2, s, s); };

  // ================================================================ 재봉사: 옷 제작 · 옷 수선
  /* 손님을 찾아가 줄자로 재고(눈금에 맞춰 뗀다), 가게 재봉 탁자에서 초크 선을 따라 자르고(누르면 가위가 올라가고 떼면 내려간다), 바늘이 지나갈 때마다 한 땀씩 누른다.
   * 다 지은 옷은 손님에게 가져다준다: 그때 갈아입고 값을 치른다 (given) */
  const CLOTH = [["#d88a78", "#c06a5a", "#96483e"], ["#8aa6d0", "#6684b4", "#48628e"], ["#9cc088", "#7aa066", "#587a4a"], ["#dcc080", "#c0a05c", "#967840"], ["#b498c4", "#9478a8", "#70587e"], ["#e6dcc8", "#cabda4", "#a09078"]];
  const SW = 62, SH = 21, dye = (h) => CLOTH[h.c % CLOTH.length];
  /** 머리 위에 펼친 옷감. cutY(i)가 있으면 그 위아래로 갈라져 있다 */
  function spread(b, x, y, c, cutY) {
    const X = Math.round((x - SW / 2) * 2) / 2, Y = Math.round(y * 2) / 2;
    b.fillStyle = OUT; b.fillRect(X - 1, Y - 1, SW + 2, SH + 2); b.fillStyle = c[1]; b.fillRect(X, Y, SW, SH); b.fillStyle = c[0]; b.fillRect(X, Y, SW, 1); b.fillRect(X, Y, 1, SH); b.fillStyle = c[2]; b.fillRect(X, Y + SH - 1, SW, 1); b.fillRect(X + SW - 1, Y, 1, SH);
    b.globalAlpha = 0.35; for (let j = 3; j < SH - 2; j += 4) for (let i = 3 + (j % 8 ? 2 : 0); i < SW - 2; i += 4) b.fillRect(X + i, Y + j, 0.5, 0.5); b.globalAlpha = 1;
    if (cutY) for (let i = 0; i < SW * 2; i++) { const q = cutY(i / 2); if (q !== null) { b.fillStyle = OUT; b.fillRect(X + i / 2, Y + q - 1, 0.5, 2); b.fillStyle = c[0]; b.fillRect(X + i / 2, Y + q + 1, 0.5, 0.5); } }
    return [X, Y];
  }
  const SHEAR = ["..........oo..", ".........osso.", "..oooo..osso..", ".orrrroosso...", ".oroorrsso....", ".orrrrrosooo..", "..ooooosssssoo", ".orrrrrosooo..", ".oroorrsso....", ".orrrroosso...", "..oooo..osso..", ".........osso.", "..........oo.."], SHEARC = { o: OUT, s: "#d8dee6", r: "#c0584a" };
  const NEEDLE = ["o.", "so", "so", "so", "so", "so", "so", "so", "so", "o."], NEEDLEC = { o: OUT, s: "#e8eef4" };
  const MEAS = [[-1, -14.5, 12], [-1, -9.5, 10], [1, -15, 13]];   /* 어깨 · 품 · 길이(세로) */
  const TAPE = {
    word: "재기",
    press(P, w, down) { if (down && P.ph === "stand") { P.ph = "pull"; P.t = 0; P.len = 0; P.tk = 0; snd("pickup"); } else if (!down && P.ph === "pull") readTape(P, w); },
    step(P, w, dt) {
      const h = WS(w).h, k = who(h.who); if (!near(w, k, 2.4)) return Play.stop(); P.dir = toward(w, k.x, k.y); k.dir = "down";
      if (P.ph === "pull") { P.len += (7 + P.t * 7) * dt; if (P.len - P.tk > 2) { P.tk = P.len; snd("tick", P.len / 20); } if (P.len > MEAS[h.m][2] + h.body[h.m] + 5) readTape(P, w); }
      else if (P.ph === "read" && P.t > 0.55) { P.ph = "stand"; P.t = 0; if (++h.m >= MEAS.length) { K.end(); snd("good"); h.st = "cut"; } }
    },
    pose: (P) => ({ pose: P.ph === "pull" ? "raise" : 0 }), draw() {},
    gauge(P, V, b, w) {
      const h = WS(w).h, k = who(h.who), q = MEAS[h.m]; if (!k || !q) return; const [sx, sy] = V.toBuf(k.x, k.y), n = q[2] + h.body[h.m], v = q[0] > 0, x = Math.round((v ? sx + 10 : sx - n / 2) * 2) / 2, y = Math.round((sy + q[1]) * 2) / 2, L = Math.round((P.ph === "stand" ? 0 : P.len) * 2) / 2;
      const bar = (o, l, wd, c) => { b.fillStyle = c; if (v) b.fillRect(x - wd / 2, y + o, wd, l); else b.fillRect(x + o, y - wd / 2, l, wd); };
      for (const e of [0, n]) { bar(e - 1, 2, 7, OUT); bar(e - 0.5, 1, 6, P.ph === "read" && e ? (P.err < 1.4 ? K.HUE.good[0] : K.HUE.hot[0]) : "#fff8e4"); }
      if (L > 0) { bar(-0.5, L + 1, 3, OUT); bar(0, L, 2, "#f0cf62"); for (let i = 2; i < L; i += 2) bar(i, 0.5, i % 4 ? 1 : 2, "#8a5a2a"); }
    },
  };
  function readTape(P, w) { const h = WS(w).h; P.err = Math.abs(P.len - MEAS[h.m][2] - h.body[h.m]); h.fit += clamp(1 - (P.err - 0.8) / 4, 0, 1) / MEAS.length; P.ph = "read"; P.t = 0; P.hold = false; snd("stick", P.err < 1.4 ? 0.7 : 0.2); G.spend(w, 2, 0.3); }
  const chalk = (h, x) => SH / 2 + Math.sin(x * 0.115 + h.c) * 4.6 + Math.sin(x * 0.27 + h.c * 2) * 1.7;
  const CUT = {
    word: "자르기",
    press(P, w, down) { if (down && P.ph === "stand") { P.ph = "go"; P.t = 0; } },
    step(P, w, dt) {
      const h = WS(w).h; if (P.ph !== "go") return;
      P.vy = clamp((P.vy || 0) + (P.hold ? -75 : 75) * dt, -17, 17); P.y = clamp(P.y + P.vy * dt, 1.5, SH - 1.5); if (P.y <= 1.5 || P.y >= SH - 1.5) P.vy = 0; P.x += 13 * dt;
      while (P.cut.length < P.x * 2 && P.cut.length < SW * 2) { const x = P.cut.length / 2, e = Math.abs(P.y - chalk(h, x)); P.cut.push(P.y); P.ok += clamp(1 - (e - 1) / 3.4, 0, 1); if (P.cut.length % 14 === 0) { snd("tick", e < 2 ? 0.6 : 0.1); G.spend(w, 1, 0.12); } }
      if (P.x >= SW) { h.cut = P.ok / P.cut.length; h.st = "sew"; snd(h.cut > 0.7 ? "good" : "snap"); K.end(); }
    },
    pose: () => ({ pose: "crouch0" }), draw() {},
    gauge(P, V, b, w) {
      const h = WS(w).h, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), [X, Y] = spread(b, sx, sy - 41 - SH, dye(h), (x) => (x * 2 < P.cut.length ? P.cut[Math.floor(x * 2)] : null));
      for (let i = Math.ceil(P.x * 2); i < SW * 2; i++) if (i % 8 < 5) dot(b, X + i / 2, Y + chalk(h, i / 2) - 0.5, 1, "#fffdf2");
      const im = K.pic("shear", SHEAR, SHEARC); K.put(b, im, X + P.x - 5.5, Y + P.y - 3.3 + (P.ph === "go" && Math.floor(P.t * 9) % 2 ? 0.5 : 0));
    },
  };
  /** 크게 보여 주는 일감(옷감 · 베틀 · 판자 · 갈 칼)의 왼쪽 위: 바깥(at)에서는 발 앞 땅에 내려놓는다. 집 안에서는 머리 위 */
  const lay = (V, b, w, W, H, at) => { const [x, y] = V.toBuf((at || w.ppos).x, (at || w.ppos).y), X = Math.round((x - W / 2) * 2) / 2, Y = Math.round((at ? y + 6 : y - 41 - H) * 2) / 2; if (at) { b.fillStyle = "rgba(20,14,18,.28)"; b.fillRect(X - 1, Y + H, W + 2, 2.5); } return [X, Y]; };
  /** 땀 자리: 사이가 조금씩 다르다 */
  const holes = (w, h) => { const out = []; let x = 11; for (let i = 0; x < SW - 4; i++) { out.push(x); x += 4.6 + (hash(w, h.who, "땀", i) % 5) * 0.8; } return out; };
  const SEW = {
    word: "꿰매기",
    press(P, w, down) {
      if (!down) return; if (P.ph === "stand") { P.ph = "go"; P.t = 0; return; } if (P.ph !== "go") return; P.dip = 0.14; const g = P.at[P.i], e = g === undefined ? 9 : Math.abs(P.x - g); if (e > 2.8) { P.ok -= 0.25; snd("dull", 0); return; }
      const s = clamp(1 - (e - 0.7) / 2.6, 0.2, 1); P.ok += s; P.st.push(P.x); P.streak = s > 0.8 ? P.streak + 1 : 0; P.i++; snd("stick", 0.4 + Math.min(0.6, P.streak * 0.08)); if (!P.own) G.spend(w, 1, 0.15);
    },
    step(P, w, dt) {
      if (P.mate !== undefined && !near(w, who(P.mate), 2.4)) return Play.stop(); if (P.ph !== "go") return; P.dip = Math.max(0, (P.dip || 0) - dt); P.x += (12.5 + P.i * 0.35) * dt;
      if (P.i < P.at.length && P.x > P.at[P.i] + 2.8) { P.st.push(null); P.i++; P.streak = 0; snd("dull", 0); }
      if (P.x >= SW) { const f = P.done, q = clamp(P.ok / P.at.length, 0, 1); if (!P.own) K.end(); f(w, q); }
    },
    pose: (P) => ({ pose: P.mate !== undefined ? "crouch0" : P.dip > 0 ? "stir1" : "stir0" }), draw() {},
    gauge(P, V, b, w, at) {
      const k = P.mate !== undefined && !G.insideBuilding(w) && who(P.mate), c = dye(P.own || WS(w).h), [X0, Y0] = lay(V, b, w, SW, SH, at || (k ? { x: (k.x + w.ppos.x) / 2, y: Math.max(k.y, w.ppos.y) } : null)), [X, Y] = spread(b, X0 + SW / 2, Y0, c), m = Y + SH / 2;
      if (P.mate !== undefined || P.own) { b.fillStyle = OUT; b.fillRect(X + 5, m - 1.5, SW - 10, 3); b.fillStyle = c[2]; b.fillRect(X + 6, m - 1, SW - 12, 2); } else { b.fillStyle = c[2]; b.fillRect(X, m - 0.5, SW, 1); b.fillStyle = c[0]; b.fillRect(X, m + 0.5, SW, 0.5); }   /* 해진 틈 · 맞댄 솔기 */
      P.at.forEach((x, i) => { if (i >= P.i) { dot(b, X + x - 1.5, m - 1.5, 3, OUT); dot(b, X + x - 1, m - 1, 2, i === P.i ? "#ffd84a" : "#fff8e4"); } });
      P.st.forEach((x, i) => { if (x !== null) for (let j = -3; j <= 3; j++) { dot(b, X + x + j * 0.5 - 0.5, m + j - 0.5, 1.5, OUT); dot(b, X + x + j * 0.5, m + j, 0.5, "#fff2c0"); } else { dot(b, X + P.at[i] - 2, m - 1, 4, c[2]); } });
      K.put(b, K.pic("needle", NEEDLE, NEEDLEC), X + P.x - 0.5, m - 5 - (P.dip > 0 ? 0 : 4 + Math.sin(P.t * 9)));
    },
  };
  Object.assign(K, { SEW, holes, dye, lay });   /* 내 옷 수선(making.js)도 쓴다: own = 그 일의 옷감 */
  const sewing = (w, o) => Play.begin(w, SEW, { x: 0, i: 0, st: [], ok: 0, streak: 0, at: holes(w, WS(w).h), ...o });
  const table = (w, town) => { const bd = G.MAP.buildings.find((q) => q.kind === "tailor" && q.town === town), f = bd && G.furnitureIn(w, bd, 0).find((q) => q.type === "sewtable"); return f ? [bd.x + f.rx, bd.y + f.ry] : null; };
  const wearing = (w, town, lo, v) => about(w, town, v).filter((n) => (n.wear || 0) >= lo).sort((a, b) => b.wear - a.wear || a.id - b.id);
  const price = (w) => A.clothAsk(w.player), mendFee = (w) => Math.max(2, Math.round(price(w) * 0.35));
  G.registerHandWork("sew_clothes", {
    none: (w, pl) => (!table(w, pl.town) ? "이 마을에는 재봉 탁자가 없다" : wearing(w, pl.town, 1.5, price(w)).length ? null : "지금은 옷을 맞추려는 사람이 없다"),
    start(w, pl, ws) {
      const c = wearing(w, pl.town, 1.5, price(w))[0]; served(w).push(c.id); ws.h = { who: c.id, st: "size", m: 0, body: MEAS.map((q, i) => (hash(w, c.id, "몸", i) % 7) / 2 - 1.5), fit: 0, cut: 0, c: hash(w, c.id, "감") % CLOTH.length, fee: price(w), at: table(w, pl.town) };
      return `${c.name}의 부탁: 옷 한 벌.`;
    },
    inside(w, ws) { const b = G.insideBuilding(w); return ws.h.st === "size" || !!(b && b.kind === "tailor" && b.town === ws.town); },
    spots(w, ws) {
      const h = ws.h; if (Play.now) return []; if (h.st === "size") return meet(w, h.who, "치수 재기", () => { Play.begin(w, TAPE, { mate: h.who, len: 0 }); });
      const x = h.at[0] + 1.5, y = h.at[1] + 0.65, go = () => { w.ppos.x = x; w.ppos.y = y; w.ppos.f = 0; if (h.st === "cut") Play.begin(w, CUT, { dir: "left", x: 0, y: chalk(h, 0), cut: [], ok: 0 }); else sewing(w, { dir: "left", done: finishSew }); };
      return [{ x: h.at[0] + 0.5, y: h.at[1] + 0.5, h: 18, r: 1.8, stand: [x, y], label: h.st === "cut" ? "옷감 자르기" : "꿰매기", name: "재봉 탁자", run: go }];
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check(w, h) {
      const ok = h.st === "done", q = h.q || 0; return { part: ok ? 1 : 0, pay: Math.max(1, Math.round(h.fee * (q < 0.45 ? 0.7 : 1))), short: !ok, left: h.st === "size" ? "아직 치수도 안 쟀잖아요." : "옷은 아직이죠? 기다릴게요.", me: "부탁하신 옷 다 지었어요.",
        see: q < 0.45 ? "솔기가 비뚤비뚤하네요. 조금 깎아 주세요." : h.fit < 0.5 ? "품이 조금 안 맞지만 입을 만해요. 고마워요." : q > 0.85 ? "세상에, 몸에 딱 맞아요! 고마워요." : "새 옷이네요. 고마워요!" };
    },
    given(w, h) { const n = w.npcs[h.who], p = w.player; n.wear = 0; n.dress = A.dressBy(n); p.clothSold = (p.clothSold || 0) + 1; snd("letter"); },
    items(V, b, w, ws) { const h = ws.h; if (h.st !== "cut" && h.st !== "sew") return []; return [{ d: h.at[1] + 0.95, f: () => { const [x, y] = V.toBuf(h.at[0] + 0.5, h.at[1] + 0.45), c = dye(h); b.fillStyle = OUT; b.fillRect(Math.round(x) - 5, Math.round(y) - 4, 10, 5); b.fillStyle = c[1]; b.fillRect(Math.round(x) - 4.5, Math.round(y) - 3.5, 9, 4); b.fillStyle = c[0]; b.fillRect(Math.round(x) - 4.5, Math.round(y) - 3.5, 9, 1); } }]; },
  });
  function finishSew(w, s) { const h = WS(w).h; h.st = "done"; h.q = Math.min(1, 0.25 * h.fit + 0.3 * h.cut + 0.45 * s); return tell(w, G.handDone(w, `옷이 완성되었다. ${w.npcs[h.who].name}에게 가져다주자.`, clamp(h.q, 0.2, 1), h.who)); }
  G.registerHandWork("mend_clothes", {
    none: (w, pl) => (wearing(w, pl.town, 0.8, mendFee(w)).length ? null : "지금은 해진 옷이 없다"),
    start(w, pl, ws) { const L = wearing(w, pl.town, 0.8, mendFee(w)), c = L[hash(w, "수선", served(w).length) % Math.min(3, L.length)]; served(w).push(c.id); ws.h = { who: c.id, c: hash(w, c.id, "감") % CLOTH.length, fee: mendFee(w), q: null }; return `${c.name}의 부탁: 해진 옷 수선.`; },
    inside: () => true,
    spots(w, ws) { const h = ws.h; return Play.now ? [] : meet(w, h.who, "꿰매기", () => { const k = who(h.who); sewing(w, { mate: h.who, dir: toward(w, k.x, k.y), done: (w2, q) => { const n = w2.npcs[h.who]; h.q = q; n.wear = Math.max(0, n.wear - 0.5 - q); return tell(w2, G.handDone(w2, `${n.name}의 옷을 수선했다.`, clamp(q, 0.2, 1), h.who)); } }); }); },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -1); },
    check: (w, h) => ({ part: h.q === null ? 0 : 1, pay: h.fee, short: h.q === null, left: "소매가 아직 해져 있어요.", me: "해진 데 다 꿰맸어요.", see: h.q > 0.8 ? "감쪽같네요. 고마워요!" : h.q < 0.4 ? "조금 울긴 하는데 구멍은 막혔네요." : "말끔해졌네요. 고마워요." }),
  });

  // ================================================================ 상인: 흥정 · 저울 장사
  /* 시장 앞에 판을 펴면 살 사람이 차례로 걸어온다. 물건은 그 마을 시장의 것이고 값도 시장 값이다: 판 값의 9할은 만든 사람, 1할은 상인 몫(engine paySale by).
   * 흥정: 누르고 있으면 부르는 값이 오른다. 낼 만한 값에 가까워질수록 손님이 안절부절못하고, 넘기면 가 버린다. 얹은 값은 상인이 갖는다.
   * 저울 장사: 누르고 있으면 담긴다. 떼어도 조금 더 쏟아진다. 모자라게 달면 들키고, 넘치면 내 몫에서 빠진다 */
  const WEIGH = new Set(["potato", "turnip", "wheat", "black_wheat", "mushroom", "herb", "salt", "spice", "meat", "boar_meat", "berry", "strawberry", "pumpkin"]);
  const foodsOf = (n) => Object.keys(n.inv || {}).filter((id) => (G.ITEMS[id] || {}).food).reduce((s, id) => s + n.inv[id], 0);
  const wants = {
    haggle: (w, t, n, left) => { const L = A.wantList(w, n).filter((id) => !WEIGH.has(id) && left(id, 1)), M = Object.keys(t.stock || {}).filter((id) => !WEIGH.has(id) && left(id, 1) && (G.ITEMS[id] || {}).food && foodsOf(n) < 3); const S = [...new Set([...L, ...M])]; return [S[hash(w, n.id, "살 것") % (S.length || 1)], 1]; },
    weigh_goods: (w, t, n, left) => { const k = 1 + hash(w, n.id, "근") % 2, need = A.worksOf(n.job).flatMap((x) => Object.keys(x.needs || {})), L = Object.keys(t.stock || {}).filter((id) => WEIGH.has(id) && left(id, k + 1)); return [need.find((id) => L.includes(id)) || (foodsOf(n) < 4 ? L[hash(w, n.id, "살 것") % (L.length || 1)] : undefined), k]; },
  };
  /** 오늘 살 사람: 가까운 데 있는 사람부터 다섯까지. max는 그 사람이 낼 만한 값의 배수: 인색하거나 모르는 사이면 낮고, 급하거나 넉넉하면 높다. 비싼 물건일수록 깐깐하게 따진다 */
  function buyers(w, town, wid) {
    const t = w.towns[town], took = {}, out = []; if (!t) return out;
    for (const n of about(w, town, 2).sort((a, b) => dist(who(a.id).x, who(a.id).y, w.ppos.x, w.ppos.y) - dist(who(b.id).x, who(b.id).y, w.ppos.x, w.ppos.y))) {
      const [id, k] = wants[wid](w, t, n, (q, m) => (t.stock[q] || 0) - (took[q] || 0) >= m); if (!id) continue; const p1 = A.stockPrice(w, t, id) * k, I = G.ITEMS[id] || {}, room = (I.food || I.heal || I.tool ? A.needCash(w, n) : A.spareOf(w, n)) / p1, will = ((n.willPay || {})[id] ?? p1 / k) * k; if (room < 1 || p1 > will * 1.25) continue;   /* 장보기(engine shopFor)와 같은 지갑: 꼭 드는 것은 끼니를 남기고, 좋은 것은 쓸 돈 안에서. 비싸다고 여기는 물건은 사러 오지 않는다 */
      took[id] = (took[id] || 0) + k; const tr = n.traits || {}, sick = n.health < 7 && (G.ITEMS[id] || {}).heal ? 0.25 : 0;
      out.push({ id: n.id, item: id, k, price: p1, max: Math.max(1.02, Math.min(room, 1 + Math.min(1, Math.sqrt(12 / p1)) * (0.06 + 0.26 * (1 - (tr.greed ?? 0.5)) + sick + clamp(A.opinion(n, w.player.id) / 500, -0.06, 0.1) + (hash(w, n.id, "값") % 10) / 90 + skill(w, "speech") * 0.02))), calm: 0.35 + 0.4 * (tr.bravery ?? 0.5) }); if (out.length === 5) break;
    } return out;
  }
  /** 판을 펼 자리: 시장 문 옆, 나 · 판 · 손님 · 기다리는 손님이 나란히 설 데 */
  function pitch(w, town) { const m = G.placeOf(town, "market"); if (!m) return null; for (const see of [true, false]) for (let r = 0; r < 10; r++) for (let y = m.y; y <= m.y + r; y++) for (const s of [1, -1]) { const x = m.x + s * (r + 2), L = [x - 1, x, x + 1, x + 2]; if (L.every((q) => open(w, q, y) && q !== m.x && (!see || seen(w, q, y)))) return [x, y]; } return null; }
  /** 판다: 물건은 시장에서 나가고, 손님은 그 자리에서 치른다. bit 저울이 넘쳐 덜 남은 몫 */
  function sell(w, c, v, bit = 0) {
    const ws = WS(w), h = ws.h, t = w.towns[ws.town], n = w.npcs[c.id], p = w.player; if (!A.stockTake(t, c.item, c.k)) return 0; v = Math.min(v, Math.floor(n.gold)); const base = Math.min(v, c.price);
    t.sold = t.sold || {}; t.sold[c.item] = (t.sold[c.item] || 0) + c.k; n.gold -= v; A.invAdd(n, c.item, c.k); A.paySale(w, t, c.item, base, n, c.k, p);
    const hr = A.hireOfHand(w, p.id), boss = hr && w.npcs[hr.boss], mine = base * 0.1 + v - base; if (v > base) A.gotPaid(w, boss || p, v - base, true); if (bit > 0) { const q = Math.min(bit, p.gold); p.gold -= q; A.gotPaid(w, n, q); }
    h.sold++; h.sum += Math.max(0, mine - bit); snd("coins"); G.popups.push({ kind: "item", id: "old_coin", n: 1, x: w.ppos.x, y: w.ppos.y - 0.6, t: 0.7, max: 0.7 }); return v;
  }
  const part = (P, t) => { P.ph = "gone"; P.t = 0; P.hold = false; P.bye = t; };
  function shop(P, w, dt, act) {
    const h = WS(w).h, c = h.L[h.i], [x, y] = h.at; if (w.player.energy < 1) return Play.stop(); if (!c) return shut(w);
    const k = G.beckon(w, c.id, x + 1, y, "left"), q = h.L[h.i + 1]; if (q) G.beckon(w, q.id, x + 2, y, "left");
    if (P.ph === "stand") { if (!k || P.t > 24 || A.asleep(w, w.npcs[c.id])) turn(P, w); else if (k.here) { P.ph = "ask"; P.t = 0; P.m = 1; P.mass = P.flow = P.ang = P.av = 0; snd("tap"); } }
    else if (P.ph === "gone") { if (P.t > 1) turn(P, w); }
    else if (P.ph === "ask" && P.t > 12) { h.bad++; part(P, "bye"); }   /* 기다리다 간다 */
    else act(P, w, dt, c, k);
  }
  function turn(P, w) { const h = WS(w).h, k = who(h.L[h.i].id); if (k) k.come = null; h.i++; P.ph = "stand"; P.t = 0; P.hold = false; G.spend(w, 2, 0.6); }
  function shut(w) { const h = WS(w).h, sum = Math.round(h.sum * 10) / 10; K.end(); return tell(w, G.handDone(w, h.sold ? `손님 ${CNT[h.sold]} 명에게 팔았다. 내 몫은 금화 ${sum}닢이다.` : "하나도 팔지 못했다.", clamp((h.sold - h.bad * 0.5) / h.L.length, 0.2, 1))); }
  /** 손님 머리 위: 사려는 물건. 안절부절못하면 흔들린다 */
  function ask(V, b, c, k, jig, mark) { const [x, y] = V.toBuf(k.x, k.y), dx = jig ? Math.sin(K.now * (18 + jig * 26)) * jig * 1.3 : 0, [cx, cy] = balloon(b, x + dx, y - 31, 17, 17); if (mark) mark(cx, cy); else icon(b, c.item, cx, cy, 13); if (c.k > 1 && !mark) V.tags.push([`${c.k}`, cx + 6, cy + 7]); return [x, y - 55]; }
  const cross = (b) => (x, y) => { for (let i = -3; i <= 3; i += 0.5) { dot(b, x + i - 0.5, y + i - 0.5, 1.5, "#c8463a"); dot(b, x + i - 0.5, y - i - 0.5, 1.5, "#c8463a"); } };
  const tense = (P, c) => clamp(((P.m - 1) / (c.max - 1) - c.calm) / (1 - c.calm), 0, 1);
  const BARTER = {
    word: "값 부르기", reach: 4,
    press(P, w, down) {
      if (down && P.ph === "ask") { P.ph = "up"; P.t = 0; P.m = 1; } else if (!down && P.ph === "up") { const h = WS(w).h, c = h.L[h.i], n = w.npcs[c.id], v = sell(w, c, Math.max(c.price, Math.round(c.price * P.m))); if (P.m < 1.06) A._.adjust(n, w.player.id, 1); else if (tense(P, c) > 0.85) A._.adjust(n, w.player.id, -1); P.paid = v; part(P, v ? "ok" : "bye"); }
    },
    step(P, w, dt) { shop(P, w, dt, (P2, w2, d, c, k) => { if (P.ph !== "up") return; P.m += d * (0.05 + 0.08 * Math.min(1.6, P.t)); const v = Math.round(c.price * P.m); if (v !== P.v) { P.v = v; snd("tick", clamp((P.m - 1) * 2, 0, 1)); } if (P.m > c.max + 0.02) { WS(w).h.bad++; A._.adjust(w.npcs[c.id], w.player.id, -2); G.say(c.id, "너무 비싸요.", 1.6); snd("no"); part(P, "no"); } }); },
    pose: (P) => ({ pose: P.ph === "up" ? "wave1" : P.ph === "stand" ? "wave0" : 0 }), draw() {},
    gauge(P, V, b, w) {
      const h = WS(w).h, c = h.L[h.i], k = c && who(c.id); if (!k || P.ph === "stand") return; if (P.ph === "gone") { const [x, y] = V.toBuf(k.x, k.y); if (P.bye === "ok") V.tags.push([`${P.paid}`, x, y - 36 - P.t * 6, true]); return; }
      const z = P.ph === "up" ? tense(P, c) : 0, [x, y] = ask(V, b, c, k, z); if (z > 0.55) { const d = (K.now * 1.6) % 1, [kx, ky] = V.toBuf(k.x, k.y); b.fillStyle = OUT; b.fillRect(kx + 5, ky - 26 + d * 5, 2, 3); b.fillStyle = "#a8d8f0"; b.fillRect(kx + 5.5, ky - 25.5 + d * 5, 1, 2); }   /* 식은땀 */
      icon(b, "old_coin", x - 7, y - 4, 9); V.tags.push([`${P.ph === "up" ? P.v : c.price}`, x + 4, y + 0.5, P.ph === "up"]);
    },
  };
  const POUR = {
    word: "담기", reach: 4,
    press(P, w, down) { if (down && P.ph === "ask") { P.ph = "pour"; P.t = 0; P.off = 0; } },
    step(P, w, dt) {
      shop(P, w, dt, (P2, w2, d, c) => {
        P.flow = (P.flow || 0) + ((P.hold && P.ph === "pour" ? 1 : 0) - (P.flow || 0)) * Math.min(1, d * 5.5); P.mass = Math.min(1.7, P.mass + P.flow * 0.4 * d); P.av += ((clamp((P.mass - 1) * 1.9, -1, 1) - P.ang) * 60 - P.av * 6) * d; P.ang += P.av * d;
        P.tk = (P.tk || 0) + d * P.flow; if (P.tk > 0.09) { P.tk = 0; snd("stick", 0.1 + P.mass * 0.3); } P.off = P.hold || P.flow > 0.06 ? 0 : (P.off || 0) + d; if (P.ph === "pour" && P.off > 0.9 && P.mass > 0.3) weighed(P, w, c);
      });
    },
    pose: (P) => ({ pose: P.ph === "pour" && P.hold ? "stir0" : P.ph === "stand" ? "wave0" : 0 }), draw() {},
    gauge(P, V, b, w) {
      const h = WS(w).h, c = h.L[h.i], k = c && who(c.id), [x0, y0] = V.toBuf(h.at[0] + 0.5, h.at[1] + 0.5); if (!k) return; if (P.ph === "ask" || P.ph === "pour") ask(V, b, c, k, 0);
      if (P.ph === "stand") return; if (P.ph === "gone" && P.bye === "ok") { const [x, y] = V.toBuf(k.x, k.y); V.tags.push([`${P.paid}`, x, y - 36 - P.t * 6, true]); }
      const x = Math.round(x0) - 16, y = Math.round(y0) - 47, a = clamp(P.ang || 0, -1, 1) * 5.5, R = (q, r, W, H, col) => { b.fillStyle = col; b.fillRect(Math.round(q * 2) / 2, Math.round(r * 2) / 2, W, H); };
      R(x - 1.5, y - 3, 3, 26, OUT); R(x - 0.5, y - 2, 1, 24, "#c8a050"); R(x - 7, y + 22, 14, 3, OUT); R(x - 6, y + 23, 12, 1, "#c8a050"); for (let i = -30; i <= 30; i++) { R(x + i / 2, y - 1 + a * i / 30, 0.5, 3, OUT); R(x + i / 2, y + a * i / 30, 0.5, 1, "#e8c878"); } R(x - 2, y - 2.5, 4, 5, OUT); R(x - 1, y - 1.5, 2, 3, "#ffe9a0");
      for (const s of [-1, 1]) { const px = x + s * 15, py = y + a * s + 13; for (let i = 0; i < 10; i++) { dot(b, px - i * 0.7, y + a * s + 2 + i, 0.5, OUT); dot(b, px + i * 0.7, y + a * s + 2 + i, 0.5, OUT); } if (s < 0) { R(px - 3.5, py - 7, 7, 7, OUT); R(px - 2.5, py - 6, 5, 5, "#9aa0a8"); R(px - 2.5, py - 6, 5, 1, "#d0d6de"); R(px - 1, py - 8.5, 2, 2, OUT); } else for (let i = 0; i < Math.floor(P.mass * 8); i++) { const row = i < 4 ? 0 : i < 8 ? 1 : i < 11 ? 2 : 3, m = [4, 4, 3, 2][row], j = i - [0, 4, 8, 11][row]; icon(b, c.item, px + (j - (m - 1) / 2) * 3.4 + (row % 2 ? 0.8 : 0), py - 2.5 - row * 2.6, 6.5); } R(px - 8, py - 1, 16, 3, OUT); R(px - 7, py - 0.5, 14, 1.5, "#d8b060"); }
      if (P.flow > 0.12) for (let i = 0; i < 3; i++) { const q = (K.now * 2.4 + i / 3) % 1; icon(b, c.item, x + 15 + Math.sin(i * 9) * 1.5, y - 14 + q * (24 + a), 5); }
    },
  };
  /** 저울에 단 것을 건넨다. 모자라면 눈 밝은 손님은 알아챈다 */
  function weighed(P, w, c) {
    const d = P.mass - 1, n = w.npcs[c.id], p = w.player, light = d < -0.05, caught = light && w.rng.next() < clamp(-d * 4, 0, 1) * (0.5 + 0.5 * (n.traits.greed ?? 0.5)), v = sell(w, c, Math.max(1, Math.round(c.price * (caught ? P.mass : 1))), d > 0.05 ? d * c.price : 0);
    if (caught) { WS(w).h.bad++; A._.adjust(n, p.id, -3); G.say(c.id, "저울이 좀 가벼운데요?", 1.8); snd("no"); } else if (d > 0.05) { A._.adjust(n, p.id, 2); G.say(c.id, "이렇게 많이요?", 1.6); } else if (!light) { A._.adjust(n, p.id, 1); K.P.nice = true; } P.paid = v; part(P, v ? "ok" : "bye");
  }
  for (const [wid, X, no] of [["haggle", BARTER, "지금은 물건을 살 사람이 없다"], ["weigh_goods", POUR, "지금은 장을 보러 온 사람이 없다"]]) G.registerHandWork(wid, {
    none: (w, pl) => (!pitch(w, pl.town) ? "판을 펼 자리가 없다" : !buyers(w, pl.town, wid).length ? no : null),
    start(w, pl, ws) { const L = buyers(w, pl.town, wid); for (const c of L) served(w).push(c.id); ws.h = { at: pitch(w, pl.town), L, i: 0, sold: 0, sum: 0, bad: 0 }; return "시장 앞에 판을 편다."; },
    spots(w, ws) { const h = ws.h, [x, y] = h.at; return Play.now ? [] : [{ x: x + 0.5, y: y + 0.5, h: 24, r: 1.7, stand: [x - 0.45, y + 0.6], label: "장사하기", name: "가판", run: () => { w.ppos.x = x - 0.45; w.ppos.y = y + 0.6; Play.begin(w, X, { dir: "right", m: 1, mass: 0, flow: 0, ang: 0, av: 0 }); } }]; },
    tick(w, ws) { if (!(B() && B().X === X)) for (const c of ws.h.L) { const k = who(c.id); if (k) k.come = null; } },
    check: (w, h) => ({ part: h.sold / h.L.length }),
    items(V, b, w, ws) { const h = ws.h, c = h.L[Math.min(h.i, h.L.length - 1)]; return [{ d: h.at[1] + 0.75, f: () => {
      const [x, y] = V.toBuf(h.at[0] + 0.5, h.at[1] + 0.75), im = V.decor("table"); shadow(b, x, y, 9); if (im) b.drawImage(im, Math.round((x - im.width / 4) * 2) / 2, Math.round((y - im.height / 2) * 2) / 2, im.width / 2, im.height / 2);
      h.L.slice(h.i, h.i + 3).forEach((q, i) => icon(b, q.item, x + (i - 1) * 6, y - (im ? im.height / 2 : 10) + 1, 9)); } }]; },
  });

  // ================================================================ 중매쟁이: 만남 주선 · 편지 전달
  /* 홀로인 어른 둘. 부탁한 사람은 광장 한쪽에서 기다리고, 나는 마음에 둔 사람을 데려온다. 둘이 이야기하다 말이 끊기면 고리가 조여드는 동안 거든다.
   * 얼마나 잘 풀리는지는 두 사람의 사이와 성격에 달렸다. 편지는 둘레에 보는 눈이 없을 때 건넨다 */
  const single = (n) => n.spouse === null && n.lover === null && !n.engaged && !n.towerLord;
  /** 마음이 기운 짝: 부탁하는 a가 b를 좋아할수록 앞에 온다 */
  function pairs(w, town, v, letter) { const L = about(w, town), out = [], love = (a, c) => single(a) && single(c) && !A._.related(a, c); for (const a of L) if (A.needCash(w, a) >= v) for (const c of L) if (c !== a && (love(a, c) ? A.opinion(a, c.id) >= 0 : letter && a.spouse !== c.id && a.lover !== c.id && A.opinion(a, c.id) >= 15 && A.opinion(c, a.id) < 45)) out.push([a, c, A.opinion(a, c.id) + (hash(w, a.id, c.id) % 20) + (love(a, c) ? 30 : 0)]); return out.sort((p, q) => q[2] - p[2] || p[0].id - q[0].id); }
  /** 두 사람이 얼마나 잘 맞나 0~1: 닮은 성격과 서로의 마음 */
  const match = (a, c) => { const T = ["kindness", "bravery", "greed", "ambition"], d = T.reduce((s, k) => s + Math.abs(((a.traits || {})[k] ?? 0.5) - ((c.traits || {})[k] ?? 0.5)), 0) / T.length; return clamp(0.75 - d * 0.9 + (A.opinion(a, c.id) + A.opinion(c, a.id)) / 400, 0.1, 0.95); };
  const NOTE = ["..ooo.", "..o.oo", "..o..o", "..o...", "ooo...", "oooo..", ".oo..."], HEART = [".oo.oo.", "ooooooo", "ooooooo", ".ooooo.", "..ooo..", "...o..."], DOTS = [".......", ".......", "oo.oo.o", "oo.oo.o"], SMILE = ["o....o", "o....o", "......", "o....o", ".oooo."];
  const SIGN = [["note", NOTE, "#5f8ea8"], ["smile", SMILE, "#8a5a2a"], ["heart", HEART, "#d8607a"], ["dots", DOTS, "#8a7a68"]];
  const sign = (b, i, x, y) => { const [id, M, c] = SIGN[i], im = K.pic("sg_" + id, M, { o: c }); b.drawImage(im, Math.round((x - im.width / 2) * 2) / 2, Math.round((y - im.height / 2) * 2) / 2, im.width, im.height); };
  const CHAT = {
    word: "말 거들기", reach: 3.2,
    press(P, w, down) {
      if (!down || P.ph !== "talk") return; const h = WS(w).h; P.nod = 0.35;
      if (P.gap > 0) { const z = P.gap / P.win; h.warm = clamp(h.warm + 0.1 + 0.05 * (1 - Math.abs(z - 0.3)), 0, 1); P.gap = 0; P.next = 0.25; P.mine = 1; snd("good"); } else { h.warm = clamp(h.warm - 0.05, 0, 1); snd("dull", 0); }   /* 한창 이야기하는데 끼어들었다 */
    },
    step(P, w, dt) {
      const h = WS(w).h, a = who(h.who), c = who(h.b), [x, y] = h.at; if (!a || !c || dist(w.ppos.x, w.ppos.y, x + 0.5, y + 0.5) > 3.4) return Play.stop(); P.dir = toward(w, x + 0.5, y + 0.4); P.nod = Math.max(0, (P.nod || 0) - dt); P.mine = Math.max(0, (P.mine || 0) - dt); if (!a.here || !c.here) return;
      h.t += dt; if (P.gap > 0) { P.gap -= dt; if (P.gap <= 0) { h.warm = clamp(h.warm - 0.13, 0, 1); snd("no"); P.next = 0.5; } }
      else if ((P.next -= dt) <= 0) {
        P.turn = 1 - (P.turn || 0); P.run = (P.run || 0) + 1; h.warm = clamp(h.warm + 0.012 + h.fit * 0.03, 0, 1);
        if (P.run > 2 && Math.random() < 0.22 + 0.4 * (1 - h.fit)) { P.run = 0; P.win = P.gap = 1.5; P.bub = 3; snd("tick", 0.2); } else { P.bub = h.warm > 0.7 && Math.random() < 0.5 ? 2 : Math.random() < 0.6 ? 0 : 1; P.next = rnd(0.9, 1.4); snd("tap"); }
      }
      if (h.t > 30 || h.warm >= 1) over2(w);
    },
    pose: (P) => ({ pose: P.nod > 0 ? "wave1" : 0 }), draw() {},
    gauge(P, V, b, w) {
      const h = WS(w).h, a = who(h.who), c = who(h.b); if (!a || !c || !a.here || !c.here) return; const [ax, ay] = V.toBuf(a.x, a.y), [cx, cy] = V.toBuf(c.x, c.y), mx = (ax + cx) / 2;
      K.meter(b, mx, ay - 58, 40, h.warm, () => (h.warm > 0.66 ? "good" : h.warm > 0.33 ? "gold" : "calm")); sign(b, 2, mx - 26, ay - 55.5);
      if (P.gap > 0) { for (const [x, y] of [[ax, ay], [cx, cy]]) { const [bx, by] = balloon(b, x, y - 31, 13, 11); sign(b, 3, bx, by); } K.closing(b, mx, ay - 18, P.gap / P.win); } else if (P.bub !== undefined && P.next > 0) { const [x, y] = P.turn ? [ax, ay] : [cx, cy], [bx, by] = balloon(b, x, y - 31, 13, 13); sign(b, P.bub, bx, by); }
      if (P.mine > 0) { const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), [bx, by] = balloon(b, sx, sy - 31, 13, 13); sign(b, 1, bx, by); }
    },
  };
  function over2(w) {
    const h = WS(w).h, a = w.npcs[h.who], c = w.npcs[h.b], q = h.warm; K.end(); h.st = "done"; A._.adjust(a, c.id, Math.round(q * 9 - 2)); A._.adjust(c, a.id, Math.round(q * 13 - 3)); if (q > 0.6) { a.mood = Math.min(1, (a.mood ?? 0.6) + 0.06); c.mood = Math.min(1, (c.mood ?? 0.6) + 0.06); }
    if (q > 0.75) w.record("meet", `${jo(w.player.name, "이/가")} 마련한 자리에서 ${jo(a.name, "과/와")} ${jo(c.name, "이/가")} 가까워졌다`, { actor: w.player.id, target: a.id, town: a.town, imp: 2, sent: 2, wr: 0.1 });
    return tell(w, G.handDone(w, q > 0.75 ? "두 사람은 시간 가는 줄 몰랐다." : q > 0.4 ? "두 사람은 웃으며 헤어졌다." : "두 사람은 서먹하게 헤어졌다.", clamp(q, 0.2, 1), h.who));
  }
  const kept = (h) => h.who !== undefined && [h.who, h.b].every((id) => who(id));
  G.registerHandWork("arrange_meet", {
    none: (w, pl) => (pairs(w, pl.town, 3).length ? null : "오늘은 만남을 부탁하는 사람이 없다"),
    start(w, pl, ws) {
      const [a, c] = pairs(w, pl.town, 3)[0], sq = G.placeOf(pl.town, "square") || pl; let at = null; for (let r = 1; r < 9 && !at; r++) for (let j = 0; j <= r && !at; j++) for (const i of [r, -r, 0]) if ([-1, 0, 1].every((k) => open(w, sq.x + i + k, sq.y + j) && seen(w, sq.x + i + k, sq.y + j)) && open(w, sq.x + i, sq.y + j + 1)) { at = [sq.x + i, sq.y + j]; break; }
      served(w).push(a.id, c.id); ws.h = { who: a.id, b: c.id, at: at || [pl.x, pl.y + 1], st: "find", fit: match(a, c), warm: 0.3, t: 0, fee: 3 }; return `${a.name}의 부탁: ${jo(c.name, "을/를")} 만나게 해 달라.`;
    },
    inside: (w, ws) => ws.h.st === "find" || !G.insideBuilding(w),
    spots(w, ws) {
      const h = ws.h, [x, y] = h.at; if (Play.now) return [];
      if (h.st === "find") return meet(w, h.b, "데려가기", () => { h.st = "walk"; snd("good"); G.say(h.b, h.fit > 0.5 ? "좋아요, 같이 가요." : "…잠깐이면 괜찮아요.", 2.2); return null; });
      const c = who(h.b), ok = h.st === "talk" || (c && !c.inside && dist(c.x, c.y, x + 0.5, y + 0.5) < 4.5); return [{ x: x + 0.5, y: y + 0.5, h: 30, r: ok ? 2.4 : 0, stand: [x + 0.5, y + 1.3], label: h.st === "talk" ? "이어 가기" : "소개하기", name: w.npcs[h.who].name, run: () => { h.st = "talk"; w.ppos.x = x + 0.5; w.ppos.y = y + 1.3; Play.begin(w, CHAT, { dir: "up", next: 0.8, gap: 0 }); } }];
    },
    tick(w, ws) {
      const h = ws.h, [x, y] = h.at; if (!kept(h)) return; G.beckon(w, h.who, x - 1, y, "right"); if (h.st === "talk") { G.beckon(w, h.b, x + 1, y, "left"); return; }
      if (h.st === "walk" && !G.insideBuilding(w)) { const c = who(h.b), me = w.ppos; if (dist(c.x, c.y, me.x, me.y) > 2.2) G.beckon(w, h.b, Math.floor(me.x), Math.floor(me.y)); else if (c.come && !c.path.length) c.come.dir = toward(w, c.x, c.y) === "left" ? "right" : "left"; }
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check: (w, h) => ({ part: h.st === "done" ? 1 : 0, pay: h.fee, short: h.st !== "done", left: "아직 이야기도 못 나눠 봤는데요.", me: `${jo(w.npcs[h.b].name, "과/와")} 이야기해 보니 어땠어요?`, see: h.warm > 0.75 ? "말이 정말 잘 통했어요. 또 만나기로 했어요!" : h.warm > 0.4 ? "조금 떨렸지만 좋았어요. 고마워요." : "할 말이 없어서 혼났어요. 그래도 애써 줘서 고마워요." }),
    ground(V, b, w, ws) { const h = ws.h; if (h.st === "find" || h.st === "walk") mark(V, b, h.at[0] + 0.5, h.at[1] + 0.6, 9); },
  });
  /** b가 편지를 받는 것을 볼 수 있는 사람들: 같은 곳에서 그쪽을 보고 있는 이웃 */
  const DIRV = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  function eyes(w, h, all) { const c = who(h.b); if (!c) return []; return G.visibleNPCs(w).filter(({ n, k }) => { if (n.id === h.b || n.id === h.who || A.asleep(w, n) || !!k.inside !== !!c.inside || (k.inside && k.bd !== c.bd)) return false; const d = dist(k.x, k.y, c.x, c.y), [vx, vy] = DIRV[k.dir] || [0, 1]; if (d > 6.5) return false; const on = d < 1 || ((c.x - k.x) * vx + (c.y - k.y) * vy) / d > 0.45; return all ? (k.sees = on, true) : on; }).map((q) => q.n); }
  const EYE = ["..ooooo..", ".owwwwwo.", "owwbbbwwo", "owwbbbwwo", ".owwwwwo.", "..ooooo.."], SHUTE = [".........", ".........", "o.......o", ".oo...oo.", "...ooo...", "........."];
  G.registerHandWork("pass_letter", {
    none: (w, pl) => (pairs(w, pl.town, 2, true).length ? null : "오늘은 전할 편지가 없다"),
    start(w, pl, ws) { const L = pairs(w, pl.town, 2, true), [a, c] = L[hash(w, "편지", served(w).length) % Math.min(4, L.length)]; served(w).push(a.id, c.id); ws.h = { who: a.id, b: c.id, fee: 2, seen: 0, ans: null, love: single(a) && single(c) && !A._.related(a, c) }; return `${a.name}의 부탁: ${c.name}에게 남몰래 편지를 전해 달라.`; },
    inside: () => true,
    spots(w, ws) {
      const h = ws.h; return meet(w, h.b, "편지 건네기", () => {
        const a = w.npcs[h.who], c = w.npcs[h.b], z = eyes(w, h), op = A.opinion(c, a.id) + match(a, c) * 30 - (z.length ? 8 : 0); h.seen = z.length; h.ans = op >= 45 ? 2 : op >= 14 ? 1 : 0; const k = who(h.b); k.dir = toward(w, k.x, k.y) === "left" ? "right" : "left"; snd("letter");
        A._.adjust(c, a.id, [-2, 3, 6][h.ans]); A._.adjust(a, c.id, [-6, 1, 6][h.ans]); G.say(h.b, z.length ? "여기서요? 다들 보잖아요…" : (h.love ? ["…마음만 받을게요.", "…생각해 볼게요.", "고마워요. 꼭 답장할게요."] : ["갑자기 웬 편지예요?", "…이따 읽어 볼게요.", "고마워요. 꼭 답장할게요."])[h.ans], 2.6); G.spend(w, 3, 0.5);
        if (z.length) { a.mood = Math.max(0, (a.mood ?? 0.6) - 0.05); G.say(z[0].id, "저거 편지 아니에요?", 2.6); w.record("gossip", `${jo(z[0].name, "이/가")} ${c.name}에게 온 편지를 보고 소문을 냈다`, { actor: z[0].id, target: a.id, town: c.town, imp: 1, sent: -1, wr: 0.05 }); }
        return G.handDone(w, "편지를 전했다.", z.length ? 0.5 : 1, h.who);
      });
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check: (w, h) => ({ part: h.ans === null ? 0 : 1, pay: h.seen ? 1 : h.fee, short: h.ans === null, left: "편지는 아직이죠? 떨려서 아무것도 못 하겠어요.", me: `편지 전했어요. ${(h.love ? ["마음만 받겠대요.", "생각해 보겠대요.", "꼭 답장하겠대요."] : ["조금 놀란 눈치였어요.", "이따 읽어 보겠대요.", "꼭 답장하겠대요."])[h.ans || 0]}${h.seen ? " 그런데 옆에서 누가 봤어요." : ""}`,
      see: h.seen ? "소문나면 어떡하죠… 그래도 전해 줘서 고마워요." : ["그렇군요… 그래도 고마워요. 속은 시원하네요.", "기다려 볼게요. 고마워요.", "정말요? 정말 고마워요!"][h.ans || 0] }),
    over(V, b, w, ws) { const h = ws.h, c = who(h.b); if (!c || !near(w, c, 7) || !G.visibleNPCs(w).some((q) => q.n.id === h.b)) return; for (const n of eyes(w, h, true)) { const k = who(n.id), [x, y] = V.toBuf(k.x, k.y), im = K.pic(k.sees ? "eye" : "shut", k.sees ? EYE : SHUTE, { o: OUT, w: "#fff8e6", b: "#c8463a" }); b.drawImage(im, Math.round(x - 4.5), Math.round(y - 42), 9, 6); } },
  });

  // ================================================================ 모험가: 흔적 추적 · 보물찾기
  /* 마을 어귀에서 시작되는 발자국은 가까이 가야 보인다. 다른 짐승의 발자국이 가로지르니 모양을 보고 따라간다. 끝에는 진짜 짐승이 있다.
   * 보물 지도는 어쩌다 한 장 들어온다(마을마다 하루 12%). 상자가 비어 있을 때도 많고 큰 보물은 드물다(game.js CHEST). 묻힌 것은 땅을 짚어 찾는다: 가까울수록 울림이 뜨겁고 높다. 파다가 상자가 보이면 살살 */
  const wild = (w, x, y) => open(w, x, y) && !G.objAt(w, x, y) && !G.townAt(x, y) && (G.MAP.getT(x, y) === G.T.GRASS || G.MAP.getT(x, y) === G.T.FLOOR);
  /** 마을에서 r0~r1칸 떨어진, 걸어서 갈 수 있는 들 */
  function afield(w, pl, key, r0, r1) { const clear = (x, y) => { for (let j = -1; j < 5; j++) for (let i = -2; i < 3; i++) if (!open(w, x + i, y + j) || G.objAt(w, x + i, y + j)) return false; return true; }; for (let i = 0; i < 200; i++) { const a = (hash(w, pl.town, key, i) % 360) * Math.PI / 180, r = r0 + hash(w, pl.town, key, i, 1) % (r1 - r0), x = Math.round(pl.x + Math.cos(a) * r * 1.2), y = Math.round(pl.y + Math.sin(a) * r); if (!wild(w, x, y) || !seen(w, x, y) || !clear(x, y)) continue; const P = G.findPath(w, pl.x, pl.y + 1, x, y, 12000); if (P && P.length > 12 && P.length < 110) return { x, y, P }; } return null; }
  const beastOf = (w, pl) => (hash(w, pl.town, "짐승", served(w).length) % 2 ? "wolf" : "boar");
  const PAW = { wolf: ["o.o.o", "o.o.o", ".....", ".ooo.", "ooooo", ".ooo."], boar: ["oo.oo", "oo.oo", "oo.oo", ".....", "o...o"], deer: [".o.o.", "oo.oo", "oo.oo", "oo.oo"] };
  const plea = (w, town) => { const L = about(w, town, 5); return L.filter((n) => ["farmer", "herder", "hand", "courier", "beekeeper"].includes(n.job)).concat(L)[0] || null; };
  let lair = null;   /* 짐승을 굴에 둔 일감. 짐승은 저장되지 않아, 굴 가까이에서 다시 열면 그 자리에 다시 둔다 */
  G.registerHandWork("track_beast", {
    none: (w, pl) => (hash(w, pl.town, "짐승 소식") % 10 > 5 || served(w).includes("beast" + pl.town) || !plea(w, pl.town) ? "지금은 짐승을 잡아 달라는 사람이 없다" : afield(w, pl, "굴" + served(w).length, 34, 52) ? null : "마을 둘레에서 짐승 흔적을 찾지 못했다"),
    start(w, pl, ws) {
      const n = plea(w, pl.town), kind = beastOf(w, pl), at = afield(w, pl, "굴" + served(w).length, 34, 52), L = at.P.filter(([x, y]) => !G.townAt(x, y)); served(w).push(n.id, "beast" + pl.town); let turn = 0;
      const pts = L.map(([x, y], i) => { turn = ((turn * 3 + (hash(w, i, "비틀") % 7) - 3) / 4); return [Math.round((x + turn * 0.3) * 10) / 10, Math.round((y + turn * 0.2) * 10) / 10]; });
      const cross = [0.3, 0.62].map((q, k) => { const i = Math.floor(pts.length * q), [x, y] = pts[i], a = (hash(w, k, "길") % 360) * Math.PI / 180; return Array.from({ length: 15 }, (_, j) => [x + Math.cos(a) * (j - 5) * 0.95, y + Math.sin(a) * (j - 5) * 0.95]).filter(([u, v]) => open(w, Math.floor(u), Math.floor(v))); });
      ws.h = { who: n.id, kind, pts, cross, den: [at.x, at.y], got: 0, st: "track", fee: 5 + (kind === "boar" ? 2 : 0) }; return `${n.name}의 부탁: 마을 가까이 온 ${G.ANIMAL[kind].name} 잡기.`;
    },
    spots(w, ws) { const h = ws.h; return h.st === "track" && !h.got && h.pts.length ? [{ x: h.pts[0][0], y: h.pts[0][1], r: 0, w: 0, far: true, label: "발자국", run: () => null }] : []; },
    tick(w, ws) {
      const h = ws.h, me = w.ppos; if (!me || h.st !== "track") return; h.pts.forEach(([x, y], i) => { if (i >= h.got && i < h.got + 6 && dist(x, y, me.x, me.y) < 3) h.got = i + 1; });
      const [x, y] = h.den, d = dist(x, y, me.x, me.y); if (d < 34 && (d > 17 || lair !== ws) && !G.animals.some((a) => a.hunt)) { lair = ws; const D = G.ANIMAL[h.kind]; G.animals.push({ id: 900000 + w.day, type: h.kind, x: x + 0.5, y: y + 0.5, hp: D.hp, vx: 0, vy: 0, t: 1, state: "idle", hurt: 0, cd: 0, hunt: () => { if (WS(w) !== ws) return; h.st = "done"; K.end && B() && K.end(); tell(w, G.handDone(w, `${jo(D.name, "을/를")} 잡았다. ${w.npcs[h.who].name}에게 알리자.`, 1, h.who)); } }); }
      for (const a of G.animals) if (a.hunt && a.state === "idle" && dist(a.x, a.y, x, y) > 3.5) { a.vx = (x - a.x) * 0.3; a.vy = (y - a.y) * 0.3; a.t = 1; }   /* 제 자리를 멀리 떠나지 않는다 */
    },
    leave(w, ws) { for (const a of G.animals) if (a.hunt) a.hunt = null; A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check: (w, h) => { const nm = G.ANIMAL[h.kind].name; return { part: h.st === "done" ? 1 : 0, pay: h.fee, short: h.st !== "done", left: "어젯밤에도 우는 소리를 들었어요. 조심해요.", me: `${jo(nm, "을/를")} 잡았어요.`, see: say(w, h, [`정말요? 이제 마음 놓고 다니겠네요.`, `다친 데는 없어요? 고마워요!`, `이제 ${nm} 걱정은 덜었네요. 고마워요.`]) }; },
    ground(V, b, w, ws) {
      const h = ws.h, me = w.ppos, step = (L, i, kind, fade) => { const [x, y] = L[i], [x2, y2] = L[Math.min(i + 1, L.length - 1)], [x1, y1] = L[Math.max(0, i - 1)], d = dist(x, y, me.x, me.y); if (d > 5.2) return; const a = Math.atan2(y2 - y1, x2 - x1), s = i % 2 ? 1 : -1, [sx, sy] = V.toBuf(x + 0.5 - Math.sin(a) * 0.16 * s, y + 0.5 + Math.cos(a) * 0.16 * s), im = K.pic("paw_" + kind, PAW[kind], { o: "#3a2a1c" }); b.save(); b.globalAlpha = clamp((5.2 - d) / 2, 0, 1) * fade; b.translate(Math.round(sx * 2) / 2, Math.round(sy * 2) / 2); b.rotate(Math.round((a + Math.PI / 2) / (Math.PI / 4)) * Math.PI / 4); b.drawImage(im, -im.width / 2, -im.height / 2, im.width, im.height); b.restore(); };
      if (h.st !== "track") return; for (const L of h.cross) for (let i = 0; i < L.length; i++) step(L, i, "deer", 0.55); for (let i = 0; i < h.pts.length; i++) step(h.pts, i, h.kind, 0.8);
    },
  });
  const PROBE = { word: "짚어 보기", press() {}, step(P) { if (P.t > 0.4) K.end(); }, pose: (P) => ({ prop: "hoe", pose: P.t < 0.12 ? "ham0" : "ham2" }), draw() {} };
  let echo = [];   /* 땅을 짚은 울림 {x, y, t, k}. 저장하지 않는다 */
  const SOIL = [{ c: 0.55, k: 0.13, col: ["#a87848", "#7a5430"] }, { c: 0.82, k: 0.1, col: ["#8a8478", "#5e5a52"] }, { c: 0.68, k: 0.12, col: ["#94643c", "#684528"] }], LID = { c: 0.34, k: 0.09 };
  const soil = (h) => (h.d >= h.n - 1 ? LID : SOIL[h.s[h.d] || 0]);
  /** 판 구덩이와 옆에 쌓인 흙. d/n 판 만큼, c 흙빛 */
  function pit(b, x, y, d, n, c) {
    const f = d / n, el = (rx, ry, col) => { b.fillStyle = col; for (let j = -ry; j <= ry; j += 0.5) { const q = Math.round(Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)) * rx * 2) / 2; b.fillRect(Math.round((x - q) * 2) / 2, Math.round((y + j) * 2) / 2, q * 2, 0.5); } };
    el(8, 4, OUT); el(7.5, 3.5, c[0]); if (d > 0) { el(4 + f * 3, 1.6 + f * 1.4, c[1]); y += 0.5; el(3.5 + f * 3, 1 + f * 1.4, "#22140c"); y -= 0.5; for (let i = 0; i < d * 3; i++) dot(b, x + 9 + (i * 7 % 9) * 0.9, y + 2 - (i % 4), 2, c[i % 2]); }
  }
  Object.assign(K, { pit, SOIL, LID });
  const DIG = {
    word: "파기", press,
    step(P, w, dt) {
      const h = WS(w).h, S = soil(h); if (w.player.energy < 1) return Play.stop();
      swing(P, w, dt, S.c, S.k + skill(w, "wayfind") * 0.01, (o) => {
        const last = h.d >= h.n - 1, x = h.x + 0.5, y = h.y + 0.6; G.spend(w, 4, 1.8); snd(S === SOIL[1] ? "pick" : last ? "knock" : "hoe", 0.6); jolt(o ? 0.06 : 0.13); K.dust(x, y, o ? 3 : 7);
        if (last && o > 0) { h.crack = true; h.d = h.n; snd("snap"); } else { h.half = o ? (h.half || 0) + 0.5 : 1; if (h.half >= 1) { h.half = 0; h.d++; } } if (h.d >= h.n) { P.rest = 0.7; P.end = true; }
      });
      if (P.end && P.ph === "stand") unearth(w);
    },
    pose: (P) => swingPose(P, "hoe"), draw() {}, gauge(P, V, b, w) { const h = WS(w).h; if (h.d >= h.n) return; const S = soil(h); force(P, V, b, w, S.c, S.k + skill(w, "wayfind") * 0.01); },
  };
  function unearth(w) {
    const h = WS(w).h, r = G.rollLoot(w, h.crack ? "cracked" : "chest"); K.end();
    return tell(w, G.handDone(w, `${h.crack ? (r.id && r.id !== "rope" ? "상자가 깨졌다. 성한 것은 하나뿐이다." : "상자가 깨졌다.") : "묻힌 상자를 열었다."} ${r.text}`, h.crack ? 0.5 : 1));
  }
  G.registerHandWork("dig_treasure", {
    none: (w, pl) => (served(w).includes("dig") || hash(w, pl.town, "지도") % 100 >= 12 ? "오늘은 들어온 보물 지도가 없다" : afield(w, pl, "보물", 30, 50) ? null : "보물 지도에 적힌 곳을 찾지 못했다"),
    start(w, pl, ws) { const q = afield(w, pl, "보물", 30, 50); served(w).push("dig"); const n = 4 + hash(w, "깊이") % 3; ws.h = { x: q.x, y: q.y, near: [q.x + (hash(w, "x") % 13) - 6, q.y + (hash(w, "y") % 11) - 5], st: "seek", n, d: 0, s: Array.from({ length: n }, (_, i) => hash(w, i, "흙") % 3) }; echo = []; return "길드에 들어온 낡은 지도를 들고 나선다."; },
    spots(w, ws) {
      const h = ws.h, me = w.ppos, d = dist(me.x, me.y, h.near[0], h.near[1]); if (Play.now) return [];
      if (h.st === "dig") return [{ x: h.x + 0.5, y: h.y + 0.5, h: 18, r: 1.7, hold: true, stand: [h.x - 0.45, h.y + 0.6], label: "파기", name: "묻힌 자리", run: (held) => { me.x = h.x - 0.45; me.y = h.y + 0.6; Play.begin(w, DIG, { dir: "right", hold: !!held }); } }];
      const probe = { any: true, aim: true, label: "짚어 보기", run: () => { const me = w.ppos, D = dist(me.x, me.y, h.x + 0.5, h.y + 0.5), k = clamp(1 - D / 13, 0, 1); Play.begin(w, PROBE, { dir: G.ext(w).facing }); echo.push({ x: me.x, y: me.y, t: 0, k }); snd("thud"); snd("stick", k); G.spend(w, 2, 0.5); if (D < 1.9) { h.st = "dig"; snd("good"); K.dust(h.x + 0.5, h.y + 0.6, 6); } } };
      return d > 10 ? [{ x: h.near[0], y: h.near[1], r: 0, w: 0, far: true, label: "지도에 적힌 곳", run: () => null }] : [probe];
    },
    tick(w, ws, dt) { for (const q of echo) q.t += dt; echo = echo.filter((q) => q.t < 6); },
    check: (w, h) => ({ part: h.d >= h.n ? 1 : 0 }),
    ground(V, b, w, ws) {
      const h = ws.h; for (const q of echo) { const [x, y] = V.toBuf(q.x, q.y), hue = K.HUE[q.k > 0.8 ? "hot" : q.k > 0.5 ? "gold" : q.k > 0.2 ? "good" : "calm"][1], m = 1 + Math.floor(q.k * 3.99); for (let i = 0; i < m; i++) { const t = q.t - i * 0.16; if (t < 0 || t > 1.1) continue; const r = t * 26; b.globalAlpha = 1 - t / 1.1; for (let j = 0; j < r * 5; j++) { const a = j / (r * 5) * 6.283; dot(b, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, 1.5, hue); } } b.globalAlpha = clamp((6 - q.t) / 2, 0, 1) * 0.9; dot(b, x - 1.5, y - 1.5, 3, OUT); dot(b, x - 1, y - 1, 2, hue); } b.globalAlpha = 1;   /* 짚은 자리에 남는 점: 뜨거울수록 가깝다 */
    },
    items(V, b, w, ws) {   /* 판 구덩이와 상자. 다 파고 떠나도 그날은 남는다 */
      const h = ws.h; return h.st !== "dig" ? [] : [{ d: h.y - 0.4, f: () => { const [x, y] = V.toBuf(h.x + 0.5, h.y + 0.6); pit(b, x, y, h.d, h.n, SOIL[h.s[Math.min(h.d, h.n - 1)] || 0].col);
        if (h.d >= h.n - 1) { const im = V.decor("chest"); if (im) b.drawImage(im, 0, 0, im.width, Math.ceil(im.height * 0.6), Math.round(x - im.width / 4), Math.round(y - 3 - (h.d >= h.n ? 3 : 0)), im.width / 2, Math.ceil(im.height * 0.6) / 2); } } }];
    },
  });

  // ================================================================ 경비병 · 사제 · 용병의 둘째 일: 다툼 중재 · 고민 상담 · 검술 지도
  /* 다툼 중재: 사이가 틀어진 두 사람 사이에 선다. 누르고 있으면 보고 있는 쪽이 가라앉고, 떼면 반대쪽으로 돌아선다. 등 뒤가 달아오르면 달려드니 돌아서서 막는다.
   * 고민 상담: 숨을 맞춘다. 누르면 고리가 커지고 떼면 작아진다. 맞을수록 상대의 숨이 느려진다.
   * 검술 지도: 고리가 조여들 때 눌러 막고, 빈틈이 보이면 곧바로 친다 */
  const S0 = () => root.Story, sour = (a, c) => Math.min(A.opinion(a, c.id), A.opinion(c, a.id));
  const feuds = (w, town) => { const L = about(w, town), out = []; L.forEach((a, i) => { for (const c of L.slice(i + 1)) { const v = sour(a, c); if (v < -5) out.push([a, c, v]); } }); return out.sort((p, q) => p[2] - q[2] || p[0].id - q[0].id); };
  /** (x, y) 둘레에서 세 사람이 나란히 설 데 */
  function trio(w, p) { for (const see of [true, false]) for (let r = 1; r < 9; r++) for (let j = 0; j <= r; j++) for (const i of [r, -r, 0]) if ([-1, 0, 1].every((k) => open(w, p.x + i + k, p.y + j) && (!see || seen(w, p.x + i + k, p.y + j))) && open(w, p.x + i, p.y + j + 1)) return [p.x + i, p.y + j]; return [p.x, p.y + 1]; }
  const CALM = {
    word: "말리기", reach: 3,
    press(P, w, down) { if (down) { P.ph = "calm"; P.t = 0; } else if (P.ph === "calm") { P.ph = "stand"; P.t = 0; P.face = 1 - P.face; P.dir = P.face ? "right" : "left"; G.ext(w).facing = P.dir; snd("tap", 0.3); } },
    step(P, w, dt) {
      const h = WS(w).h, K2 = [who(h.a), who(h.b)]; if (!K2[0] || !K2[1] || w.player.energy < 1) return Play.stop(); h.t += dt; G.spend(w, 0, dt * 0.14); P.shove = Math.max(0, (P.shove || 0) - dt);
      const on = P.ph === "calm" && P.t > 0.08; for (const i of [0, 1]) { const mine = on && P.face === i; h.ang[i] = clamp(h.ang[i] + (mine ? -0.3 : h.ang[i] < 0.1 ? 0.012 : 0.035 + h.heat * 0.035) * dt, 0, 1); }
      if (P.rush !== undefined) {
        P.gap -= dt; const i = P.rush; if (P.gap <= 0.12 && on && P.face === i) { h.ang[i] = Math.max(0, h.ang[i] - 0.14); P.rush = undefined; P.shove = 0.25; P.next = rnd(1.5, 2.6); snd("thud", 0.5); jolt(0.12); K.dust(K2[i].x, K2[i].y + 0.1, 4); }
        else if (P.gap <= 0) { h.hits++; h.ang[0] = Math.min(1, h.ang[0] + 0.2); h.ang[1] = Math.min(1, h.ang[1] + 0.2); P.rush = undefined; P.next = rnd(1.6, 2.6); snd("slap"); jolt(0.3); G.say(i ? h.a : h.b, "아야!", 1.4); }
      } else if ((P.next -= dt) <= 0) { const back = 1 - P.face, i = h.ang[back] > 0.22 ? back : h.ang[P.face] > 0.35 ? P.face : -1; if (i < 0) P.next = 0.6; else { P.rush = i; P.gap = P.win = 1.15 - h.heat * 0.25; snd("tick", 0.6); } }
      if ((P.talk = (P.talk ?? 1.2) - dt) <= 0) { P.talk = rnd(2.2, 3.4); const i = h.ang[0] > h.ang[1] ? 0 : 1, v = h.ang[i]; G.say(i ? h.b : h.a, v > 0.5 ? ["말 다 했어요?", "비켜 봐요!", "먼저 시작한 게 누군데요!"][Math.floor(Math.random() * 3)] : v > 0.2 ? ["…그래도 그건 아니죠.", "내 말도 좀 들어 봐요."][Math.floor(Math.random() * 2)] : "…알았어요.", 1.8); }
      if (h.ang[0] <= 0.08 && h.ang[1] <= 0.08) return parted(w, true); if (h.ang[0] >= 1 || h.ang[1] >= 1 || h.t > 70) return parted(w, false);
    },
    pose: (P) => ({ prop: null, pose: P.shove > 0 ? "raise0" : P.ph === "calm" ? "wave0" : 0 }), draw() {},
    mate(P, id) { const h = WS(P.w).h, i = id === h.a ? 0 : 1, v = h.ang[i], s = i ? -1 : 1, q = P.rush === i ? 1 - P.gap / P.win : 0; return { pose: q ? (q > 0.7 ? "raise1" : "raise0") : v > 0.35 && (K.now * 1.7 + i * 0.5) % 1 < 0.45 ? "wave1" : 0, ox: s * q * q * 0.32 }; },
    gauge(P, V, b, w) {
      const h = WS(w).h; [h.a, h.b].forEach((id, i) => { const k = who(id); if (!k) return; const [x, y] = V.toBuf(k.x, k.y), v = h.ang[i]; K.meter(b, x, y + 3.5, 15, v, () => (v > 0.6 ? "hot" : v > 0.3 ? "gold" : "good")); if (P.rush === i) K.closing(b, x, y - 9, P.gap / P.win); });
    },
  };
  function parted(w, ok) {
    const h = WS(w).h, a = w.npcs[h.a], c = w.npcs[h.b], q = ok ? clamp(1 - h.hits * 0.16 - Math.max(0, h.t - 25) * 0.01, 0.35, 1) : 0.2; K.end(); h.st = "done"; h.ok = ok; const v = ok ? Math.round(9 + 11 * q) : -4; A._.adjust(a, c.id, v); A._.adjust(c, a.id, v);
    if (ok) { A._.adjust(a, w.player.id, 2); A._.adjust(c, w.player.id, 2); if (sour(a, c) >= -5) w.record("reconcile", `${jo(w.player.name, "이/가")} 말려서 ${jo(a.name, "과/와")} ${jo(c.name, "이/가")} 화해했다`, { actor: a.id, target: c.id, town: a.town, imp: 3, sent: 4, wr: 0.2 }); }
    G.say(h.a, ok ? "…내가 말이 심했어요." : "됐어요. 말을 말죠!", 2.6); G.say(h.b, ok ? "나도요. 미안해요." : "두고 봐요!", 2.6, 2.6);
    return tell(w, G.handDone(w, ok ? `${jo(a.name, "과/와")} ${c.name}의 다툼을 말렸다.` : `${jo(a.name, "과/와")} ${c.name}의 다툼을 말리지 못했다.`, q));
  }
  G.registerHandWork("calm_quarrel", {
    none: (w, pl) => (feuds(w, pl.town).length ? null : "오늘은 다투는 사람이 없다"),
    start(w, pl, ws) { const [a, c, v] = feuds(w, pl.town)[0]; served(w).push(a.id, c.id); ws.h = { a: a.id, b: c.id, at: trio(w, G.placeOf(pl.town, "square") || pl), heat: clamp(-v / 60, 0.1, 1), ang: [0.62, 0.62], hits: 0, t: 0, st: "hot" }; ws.h.ang = [a, c].map((n) => clamp(0.48 + ws.h.heat * 0.16 + (0.5 - (n.traits.kindness ?? 0.5)) * 0.24, 0.4, 0.72)); return `${jo(a.name, "과/와")} ${jo(c.name, "이/가")} 광장에서 다툰다.`; },
    spots(w, ws) { const h = ws.h, [x, y] = h.at, a = who(h.a), c = who(h.b); if (Play.now || !a || !c) return []; const ok = a.here && c.here; return [{ x: x + 0.5, y: y + 0.5, h: 34, r: ok ? 2.6 : 0, stand: [x + 0.5, y + 0.6], label: "말리기", name: "다툼", run: () => { w.ppos.x = x + 0.5; w.ppos.y = y + 0.6; Play.begin(w, CALM, { dir: "right", face: 1, next: 1.4, mates: [h.a, h.b] }); } }]; },
    tick(w, ws, dt) {
      const h = ws.h, [x, y] = h.at, a = who(h.a), c = who(h.b); if (!a || !c) return; G.beckon(w, h.a, x - 1, y, "right"); G.beckon(w, h.b, x + 1, y, "left");
      if (a.here && c.here && !(B() && B().X === CALM) && (h.bark = (h.bark ?? 0) - dt) <= 0) { h.bark = 3.2; h.who2 = !h.who2; G.say(h.who2 ? h.a : h.b, ["그걸 왜 나한테 그래요?", "말 좀 가려서 해요!", "내가 언제요!", "사람을 뭘로 보고!"][Math.floor(Math.random() * 4)], 2.2); }
    },
    check: (w, h) => ({ part: h.st === "done" ? 1 : 0 }),
  });

  /** 지금 그 사람에게 정말로 있는 걱정. 없으면 null */
  function worry(w, n) {
    const g = n.grief && n.grief.until > w.day && w.npcs[n.grief.of]; if (g) return { k: "grief", v: 5, line: `${g.name} 생각이 자꾸 나요.` };
    const kin = [n.spouse, n.lover, ...(n.children || []), ...(n.parents || [])].map((id) => w.npcs[id]).find((x) => x && x.alive && x.at_war); if (kin) return { k: "war", v: 4, line: `${jo(kin.name, "이/가")} 전쟁터에 있어서 잠이 안 와요.` };
    const N = (S0().needsOf(w, n) || []).find((x) => ["poor", "tired", "lonely"].includes(x.ref)); if (N) return { k: N.ref, v: 3, line: N.line };
    const foe = w.residents(n.town, true).filter((x) => x !== n && x !== w.player && A.opinion(n, x.id) < -20).sort((x, y) => A.opinion(n, x.id) - A.opinion(n, y.id))[0]; if (foe) return { k: "foe", v: 2, line: `${jo(foe.name, "이랑/랑")} 사이가 나빠져서 마음이 무거워요.` };
    return (n.mood ?? 0.6) < 0.4 ? { k: "low", v: 1, line: "요즘 통 기운이 없어요." } : null;
  }
  const worried = (w, town) => about(w, town).map((n) => [n, worry(w, n)]).filter((q) => q[1]).sort((p, q) => q[1].v - p[1].v || (p[0].mood ?? 0.6) - (q[0].mood ?? 0.6));
  const hoop = (b, x, y, r, c, s, flat = 1) => { const n = Math.ceil(r * 7); b.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.fillRect(Math.round((x + Math.cos(a) * r) * 2) / 2 - s / 2, Math.round((y + Math.sin(a) * r * flat) * 2) / 2 - s / 2, s, s); } };
  /** 마주 선 두 사람의 발치 한가운데 */
  const mid = (V, w, h) => { const k = who(h.who); if (!k) return null; const [ax, ay] = V.toBuf(k.x, k.y), [mx, my] = V.toBuf(w.ppos.x, w.ppos.y); return [(ax + mx) / 2, (ay + my) / 2]; };
  const BREATH = {
    word: "숨 맞추기", reach: 3, press() {},
    step(P, w, dt) {
      const h = WS(w).h, k = who(h.who); if (!k || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 3) return Play.stop(); k.hold = 0.4; k.dir = P.dir === "left" ? "right" : "left"; const T = 3 + h.calm * 2.4; P.a = (P.a || 0) + dt / T; P.r = 0.5 - 0.5 * Math.cos(P.a * Math.PI * 2); P.m = clamp((P.m ?? 0) + (P.hold ? 1 : -1) * dt * 2.1 / T, 0, 1);
      const o = Math.abs(P.r - P.m); P.near = o < 0.2 ? 1 : o < 0.36 ? 0.4 : -0.5; h.calm = clamp(h.calm + P.near * dt * 0.075, 0, 1); h.t += dt; G.spend(w, 0, dt * 0.06); const n = Math.floor(P.a); if (n !== P.n) { P.n = n; snd("tap", 0.2); }
      if (!h.step && !h.mid && h.calm > 0.5) { h.mid = true; G.say(h.who, { grief: "…같이 있을 때 더 잘해 줄걸 그랬어요.", war: "…무사히 돌아오겠죠?", poor: "…그래도 굶지는 않았으니까요.", tired: "…좀 쉬어도 되는 거겠죠?", lonely: "…이렇게 이야기하니 좋네요.", foe: "…제가 먼저 말을 걸어 볼까요.", low: "…누가 들어 주니까 좀 낫네요." }[h.k], 3); }
      if (h.calm >= 1 || h.t > 45) return h.step ? over(w, clamp(h.calm, 0.25, 1)) : heardOut(w);
    },
    pose: (P) => ({ prop: null, pose: P.m > 0.55 ? "pray0" : "pray1" }), draw() {},
    mate: (P) => ({ pose: P.r > 0.55 ? "crouch1" : 0 }),
    gauge(P, V, b, w) {
      const h = WS(w).h, m = mid(V, w, h); if (m) K.meter(b, m[0], m[1] + 17, 30, h.calm, () => (h.calm > 0.66 ? "good" : h.calm > 0.33 ? "gold" : "calm"));
    },
  };
  /* 숨: 두 사람 발치의 고리. 밝은 것이 상대, 빛깔이 바뀌는 것이 나 */
  function hoops(V, b, w, ws) { const P = B(), m = P && P.X === BREATH && mid(V, w, ws.h); if (!m) return; const [x, y] = m, R = (v) => 13 + v * 15; for (const [v, c, s] of [[P.r || 0, "#fff2c0", 1.5], [P.m || 0, K.HUE[P.near > 0.9 ? "good" : P.near > 0 ? "gold" : "calm"][1], 2]]) { hoop(b, x, y, R(v), OUT, s + 1, 0.5); hoop(b, x, y, R(v), c, s, 0.5); } }
  function heardOut(w) {
    const h = WS(w).h, n = w.npcs[h.who], q = h.calm; K.end(); h.st = "done"; n.mood = Math.min(1, (n.mood ?? 0.6) + 0.04 + 0.12 * q); if (n.grief) n.grief.until = Math.max(w.day + 1, n.grief.until - Math.round((n.grief.until - w.day) * 0.35 * q)); if (h.k === "tired") n.fatigue = Math.max(0, (n.fatigue || 0) - 0.25 * q); A._.adjust(n, w.player.id, Math.round(2 + 4 * q));
    return tell(w, G.handDone(w, `${n.name}의 고민을 들어 주었다.`, clamp(q, 0.2, 1), h.who));
  }
  G.registerHandWork("counsel", {
    none: (w, pl) => (worried(w, pl.town).length ? null : "오늘은 고민이 있는 사람이 없다"),
    start(w, pl, ws) { const [n, q] = worried(w, pl.town)[0]; served(w).push(n.id); ws.h = { who: n.id, k: q.k, line: q.line, calm: 0, t: 0, st: "find" }; return `${jo(n.name, "이/가")} 요즘 고민이 있는 듯하다.`; },
    inside: () => true,
    ground: hoops,
    spots: (w, ws) => (Play.now ? [] : meet(w, ws.h.who, "고민 듣기", () => { const h = ws.h, dir = beside(w, h.who); G.say(h.who, h.line, 3.2); Play.begin(w, BREATH, { dir, mate: h.who }); return null; })),
    check(w, h) { const n = w.npcs[h.who], v = ["poor"].includes(h.k) ? 0 : Math.min(2, Math.floor(Math.max(0, A.needCash(w, n)))); return { part: h.st === "done" ? 1 : 0, pay: v, short: h.st !== "done", left: "…아니에요, 다음에 이야기해요.", me: "마음은 좀 어때요?", see: h.calm > 0.7 ? "한결 가벼워졌어요. 들어 줘서 고마워요." : h.calm > 0.35 ? "털어놓으니 조금은 낫네요. 고마워요." : "잘 모르겠어요. 그래도 들어 줘서 고마워요." }; },
  });

  const drill = (w, town) => about(w, town, 5).filter((n) => n.health >= 7 && (n.traits.bravery ?? 0.5) > 0.35 && !A.JOBS[n.job].fighter && !A.JOBS[n.job].guard);
  const SPAR = {
    word: "막기 · 치기", reach: 3, prop: "sword",
    press(P, w, down) {
      if (!down) return; const h = WS(w).h;
      if (P.ph === "wind") { const z = P.gap / P.win; if (z < 0.34) { h.good++; P.ph = "open"; P.t = 0; P.gap = P.win = 0.75; snd("pick", 0.7); jolt(0.14); G.hitStop = 0.05; P.spark = 0.2; } else { P.early = true; snd("dull", 0.2); P.act = "ham0"; P.actT = 0.25; } }
      else if (P.ph === "open") { h.good++; P.ph = "wait"; P.t = 0; P.next = rnd(0.7, 1.2); P.act = "ham2"; P.actT = 0.28; P.flinch = 0.3; snd("knock", 0.6); jolt(0.1); round1(P, w); }
    },
    step(P, w, dt) {
      const h = WS(w).h, k = who(h.who); if (!k || w.player.energy < 1) return Play.stop(); P.actT = Math.max(0, (P.actT || 0) - dt); P.spark = Math.max(0, (P.spark || 0) - dt); P.flinch = Math.max(0, (P.flinch || 0) - dt); P.struck = Math.max(0, (P.struck || 0) - dt);
      if (P.ph === "wait" || P.ph === "stand") { P.ph = "wait"; if (P.t > P.next) { if (h.i >= h.n) return trained(w); P.ph = "wind"; P.t = 0; P.early = false; P.win = P.gap = h.beat * rnd(0.85, 1.2); snd("creak", 0.4); } }
      else if (P.ph === "wind") { P.gap -= dt; if (P.gap <= 0) { P.ph = "wait"; P.t = 0; P.next = rnd(0.8, 1.3); P.struck = 0.3; G.spend(w, 0, 1.6); snd("slap"); jolt(0.25); round1(P, w); } }
      else if (P.ph === "open") { P.gap -= dt; if (P.gap <= 0) { P.ph = "wait"; P.t = 0; P.next = rnd(0.7, 1.2); round1(P, w); } }
    },
    pose: (P) => ({ prop: "sword", pose: P.actT > 0 ? P.act : P.ph === "open" ? "ham1" : P.struck > 0 ? "crouch1" : "ham1" }), draw() {},
    mate: (P) => ({ prop: "sword", held: "sword", pose: P.struck > 0 ? "ham2" : P.ph === "wind" ? "ham0" : P.flinch > 0 ? "crouch1" : P.ph === "open" ? "crouch1" : "ham1", ox: P.struck > 0 ? -0.12 : P.flinch > 0 ? 0.08 : 0 }),
    gauge(P, V, b, w) {
      const h = WS(w).h, k = who(h.who); if (!k) return; const [x, y] = V.toBuf(k.x, k.y), [mx, my] = V.toBuf(w.ppos.x, w.ppos.y); if (P.ph === "wind") K.closing(b, (x + mx) / 2, my - 12, P.gap / P.win); if (P.ph === "open") { const z = 6 + Math.sin(K.now * 20) * 1.2; hoop(b, x, y - 14, z, "#ffe9a0", 1.5); dot(b, x - 1, y - 15, 2, "#ffe9a0"); }
      if (P.spark > 0) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, r = 3 + (0.2 - P.spark) * 40; dot(b, (x + mx) / 2 + Math.cos(a) * r, my - 17 + Math.sin(a) * r, 1.5, i % 2 ? "#fff8e6" : "#ffd86a"); }
      for (let i = 0; i < h.n; i++) dot(b, x - h.n * 2 + i * 4, y + 4, 3, OUT), dot(b, x - h.n * 2 + i * 4 + 0.5, y + 4.5, 2, i < h.i ? (h.log[i] > 1 ? "#8fe08a" : h.log[i] ? "#ffd86a" : "#c8463a") : "#6a5a4a");
    },
  };
  function round1(P, w) { const h = WS(w).h, got = h.good - h.was; h.was = h.good; h.log.push(got); h.i++; G.spend(w, 4, 1); if (h.i === 3) G.say(h.who, got > 1 ? "방금 어떻게 한 거예요?" : "이렇게 하는 거 맞아요?", 1.8); }
  function trained(w) {
    const h = WS(w).h, n = w.npcs[h.who], q = h.good / (h.n * 2), l0 = A.skillLv(n, "battle"); K.end(); h.st = "done"; A.addXp(n, "battle", 3 + Math.round(9 * q)); h.up = A.skillLv(n, "battle") > l0; A.addXp(w.player, "battle", 2);
    return tell(w, G.handDone(w, `${n.name}에게 검술을 가르쳤다.`, clamp(q, 0.2, 1), h.who));
  }
  G.registerHandWork("spar", {
    none: (w, pl) => (drill(w, pl.town).length ? null : "오늘은 검술을 배우려는 사람이 없다"),
    start(w, pl, ws) { const L = drill(w, pl.town), n = L[hash(w, "검술", served(w).length) % L.length]; served(w).push(n.id); ws.h = { who: n.id, at: trio(w, pl), n: 6, i: 0, good: 0, was: 0, log: [], beat: 1.15 - (n.traits.bravery ?? 0.5) * 0.35, st: "find" }; return `${n.name}의 부탁: 검술을 가르쳐 달라.`; },
    spots(w, ws) { const h = ws.h, [x, y] = h.at, k = who(h.who); return Play.now || !k ? [] : [{ x: x + 0.5, y: y + 0.5, h: 30, r: k.here ? 2.2 : 0, stand: [x - 0.1, y + 0.5], label: "가르치기", name: w.npcs[h.who].name, run: () => { w.ppos.x = x - 0.1; w.ppos.y = y + 0.5; G.say(h.who, h.i ? "이어서 해요." : "잘 부탁해요!", 1.8); Play.begin(w, SPAR, { dir: "right", mate: h.who, next: 1.2 }); } }]; },
    tick(w, ws) { G.beckon(w, ws.h.who, ws.h.at[0] + 1, ws.h.at[1], "left"); },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check(w, h) { const q = h.good / (h.n * 2), part = h.st === "done" ? 1 : h.i / h.n; return { part, pay: Math.max(1, Math.round((q > 0.35 ? 5 : 3) * part)), short: part < 1, left: "아직 다 안 배웠는데요.", me: "오늘은 여기까지예요. 어땠어요?", see: h.up ? "몸이 먼저 움직이던데요? 확실히 늘었어요!" : q > 0.6 ? "막는 때를 이제 알 것 같아요. 고마워요!" : q > 0.35 ? "팔이 후들거려요. 그래도 재밌었어요." : "…저보다 많이 맞으시던데요?" }; },
  });

  // ================================================================ 연금술사 · 우편배달부 · 목수의 둘째 일: 옷 염색 · 먼 마을 편지 · 가구 제작
  /* 옷 염색: 세 물감을 통에 부어 견본 천의 빛깔을 맞춘다. 짧게 누르면 다음 병, 누르고 있으면 붓는다. 통이 차면 옷을 담근다. 물든 빛깔은 그 사람 옷에 남는다(n.dyed, render.js) */
  const PIG = [[214, 74, 78], [238, 200, 84], [72, 118, 188]], hex = (c) => "#" + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const blend = (a) => { const s = a[0] + a[1] + a[2]; if (!s) return null; const c = [0, 1, 2].map((j) => Math.exp(a.reduce((q, v, i) => q + v / s * Math.log(PIG[i][j]), 0))), m = (c[0] + c[1] + c[2]) / 3; return hex(c.map((v) => m + (v - m) * 1.3)); };
  const HUES = [["주황색", 1, 1, 0], ["초록색", 0, 1, 1], ["보라색", 1, 0, 1], ["다홍색", 2, 1, 0], ["귤색", 1, 2, 0], ["연두색", 0, 2, 1], ["청록색", 0, 1, 2], ["자주색", 2, 0, 1], ["남보라색", 1, 0, 2], ["밤색", 1, 1, 1]];
  const undyed = (w, town) => folks(w, town, 8).filter((n) => !(n.dz && n.dz.top) && !A.JOBS[n.job].guard && !A.asleep(w, n) && !n.trip);
  const tub = () => draw("dyetub", 34, 25, (x, y) => { const u = (x - 16.5) / 17, top = u * u + ((y - 5) / 5) ** 2, bot = (u / 0.94) ** 2 + ((y - 19) / 5) ** 2; if (y < 5 ? top > 1 : y > 19 ? bot > 1 : Math.abs(u) > 1 - (y - 5) * 0.004) return null; if (top <= 1) return top > 0.82 ? OUT : top > 0.6 ? CORE[1] : BARK[3]; if (Math.abs(u) > 0.94 || (y > 19 && bot > 0.84)) return OUT; const j = Math.round(y - 4.5 * Math.sqrt(Math.max(0, 1 - u * u))); return j === 8 || j === 9 || j === 15 || j === 16 ? (j % 2 ? "#6b6f78" : "#9aa0a8") : (x + 2) % 6 === 0 ? BARK[3] : BARK[u < -0.3 ? 0 : u < 0.35 ? 1 : 2]; });
  const flask = (b, x, y, c) => { b.fillStyle = OUT; b.fillRect(x - 1.5, y - 7, 3, 3); b.fillRect(x - 3, y - 4.5, 6, 5.5); b.fillStyle = "#e8dcc0"; b.fillRect(x - 0.5, y - 6.5, 1, 2); b.fillStyle = c; b.fillRect(x - 2.5, y - 4, 5, 4.5); b.fillStyle = "rgba(255,255,255,0.5)"; b.fillRect(x - 2, y - 3.5, 1, 2); };
  const cloth1 = (b, x, y, c, W2, H2) => { b.fillStyle = OUT; b.fillRect(x - W2 / 2 - 0.5, y - 0.5, W2 + 1, H2 + 1); b.fillStyle = c; b.fillRect(x - W2 / 2, y, W2, H2); b.fillStyle = "rgba(255,255,255,0.22)"; b.fillRect(x - W2 / 2, y, W2, 1); b.fillStyle = "rgba(30,16,20,0.2)"; b.fillRect(x + W2 / 2 - 1.5, y, 1.5, H2); };
  const full = (h) => h.a[0] + h.a[1] + h.a[2];
  const DYE = {
    word: "물감 붓기", reach: 3,
    press(P, w, down) { if (P.ph === "dip") return; if (down) { P.ph = "pour"; P.t = 0; return; } if (P.ph === "pour" && P.t < 0.2) { const h = WS(w).h; h.i = (h.i + 1) % 3; snd("knock", 0.3); } P.ph = "stand"; P.t = 0; },
    step(P, w, dt) {
      const h = WS(w).h; if (P.ph === "dip") { if (P.t > 0.9 && !P.up) { P.up = true; snd("plop", 0.7); K.dust(h.at[0] + 1.2, h.at[1] + 0.6, 3); } if (P.t > 2) return dyed(w); return; }
      if (P.ph !== "pour" || P.t < 0.2) return; if (!h.paid) { h.paid = true; G.take(w, "flower", 2); } h.a[h.i] += dt * 0.15; G.spend(w, 0, dt * 0.2); if ((P.drip = (P.drip || 0) - dt) <= 0) { P.drip = 0.28; snd("plop", 0.2); } if (full(h) >= 1) { P.ph = "dip"; P.t = 0; P.hold = false; snd("good"); G.spend(w, 20, 2); }
    },
    pose: (P) => ({ prop: null, pose: P.ph === "pour" && P.t >= 0.2 ? "wave0" : P.ph === "dip" ? (P.t > 0.9 ? "raise0" : Math.floor(P.t * 5) % 2 ? "crouch0" : "crouch1") : 0 }),
    draw(P, V, b, w) {
      const h = WS(w).h, [mx, my] = V.toBuf(w.ppos.x, w.ppos.y), [x, y] = V.toBuf(h.at[0] + 1.2, h.at[1] + 0.75); if (P.ph === "dip") { if (P.t > 0.9) { const u = Math.min(1, (P.t - 0.9) * 2); cloth1(b, x - 1, y - 11 - 14 * u, blend(h.a), 11, 4 + 10 * u); } return; }
      const c = hex(PIG[h.i]); if (P.ph === "pour" && P.t >= 0.2) { b.save(); b.translate(mx + 11, my - 15); b.rotate(1.9); flask(b, 0, 3, c); b.restore(); for (let i = 0; i < 6; i++) { const u = (K.now * 3 + i / 6) % 1; dot(b, mx + 14 + u * 2, my - 14 + u * 5, 1.5, c); } } else flask(b, mx + 7, my - 11, c);
    },
    gauge(P, V, b, w) {
      const h = WS(w).h, [x, y] = V.toBuf(h.at[0] + 1.2, h.at[1] + 0.75), [mx, my] = V.toBuf(w.ppos.x, w.ppos.y); if (P.ph === "dip") return; K.meter(b, x, y + 5, 22, Math.min(1, full(h)), () => "calm");
      PIG.forEach((c, i) => { const q = mx - 9 + i * 9, on = i === h.i, s = on ? 7 : 5; b.fillStyle = on ? "#fff2c0" : OUT; b.fillRect(q - s / 2 - 1, my - 43 - s / 2 - 1, s + 2, s + 2); b.fillStyle = OUT; b.fillRect(q - s / 2 - 0.5, my - 43 - s / 2 - 0.5, s + 1, s + 1); b.fillStyle = hex(c); b.fillRect(q - s / 2, my - 43 - s / 2, s, s); });
    },
  };
  const missBy = (h) => { const [, ...t] = HUES[h.want], S = t[0] + t[1] + t[2], s = full(h) || 1; return h.a.reduce((q, v, i) => q + Math.abs(v / s - t[i] / S), 0) / 2; };
  function dyed(w) { const h = WS(w).h, q = clamp(1 - missBy(h) * 2.2, 0, 1); K.end(); h.st = "done"; h.q = q; h.col = blend(h.a); return tell(w, G.handDone(w, "옷을 물들였다.", clamp(q, 0.2, 1), h.who)); }
  G.registerHandWork("dye_clothes", {
    none: (w, pl) => (!G.has(w, "flower", 2) ? "재료가 부족하다: 들꽃 2" : undyed(w, pl.town).length ? null : "오늘은 옷을 물들이려는 사람이 없다"),
    start(w, pl, ws) { const L = undyed(w, pl.town), n = L[hash(w, "염색", served(w).length) % L.length], want = hash(w, n.id, "빛깔") % HUES.length; served(w).push(n.id); ws.h = { who: n.id, at: trio(w, { x: pl.x, y: pl.y + 1 }), want, a: [0, 0, 0], i: 0, st: "pour" }; return `${n.name}의 부탁: 옷을 ${jo(HUES[want][0], "으로/로")} 물들여 달라.`; },
    spots(w, ws) { const h = ws.h, [x, y] = h.at; return Play.now ? [] : [{ x: x + 1.2, y: y + 0.7, h: 26, r: 2, stand: [x - 0.1, y + 0.7], label: "물감 붓기", name: "염색 통", run: () => { w.ppos.x = x - 0.1; w.ppos.y = y + 0.7; Play.begin(w, DYE, { dir: "right" }); } }]; },
    items(V, b, w, ws) { const h = ws.h; return [{ d: h.at[1] + 0.75, f: () => { const [x, y] = V.toBuf(h.at[0] + 1.2, h.at[1] + 0.75), v = Math.min(1, full(h)), c = blend(h.a); shadow(b, x, y, 10); K.put(b, tub(), x - 8.5, y - 12); if (v > 0.01) { b.fillStyle = c; b.beginPath(); b.ellipse(x - 0.25, y - 9.6 + (1 - v) * 0.8, 5.2 + v * 1.6, 1.1 + v * 0.7, 0, 0, Math.PI * 2); b.fill(); } const [, ...t] = HUES[h.want]; cloth1(b, x, y - 6, blend(t), 7, 7); } }]; },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    given(w, h) { const n = w.npcs[h.who]; if (n) { n.dyed = h.col; n.mood = Math.min(1, (n.mood ?? 0.6) + 0.06 * h.q); } },
    check(w, h) { const ok = h.st === "done", nm = HUES[h.want][0]; return { part: ok ? 1 : 0, pay: !ok ? 0 : h.q > 0.8 ? 8 : h.q > 0.5 ? 6 : 3, short: !ok, left: "옷은 아직이에요?", me: "옷 다 물들였어요.", see: h.q > 0.8 ? `제가 말한 ${jo(nm, "이에요/예요")}! 바로 입어 볼게요.` : h.q > 0.5 ? `${nm}하고 조금 다르지만 예쁘네요. 고마워요.` : `음… ${jo(nm, "이/가")} 아닌데요. 할 수 없죠, 입을게요.` }; },
  });

  /** 다른 마을에 식구나 친한 사람이 있는 사람들: [보내는 이, 받는 이, 거리] */
  function afar(w, town) {
    const T = G.TOWN_POS, out = []; for (const id of Object.keys(w.towns)) { if (id === town || w.towns[id].fallen || w.towns[id].border || !T[id] || !T[town]) continue; const d = dist(...T[id], ...T[town]); if (d > 130) continue; const L = w.residents(id, true).filter((c) => c !== w.player && A.isAdult(c) && !c.trip && !c.away && !c.at_war && !(c.jail > 0) && !served(w).includes(c.id)); for (const a of about(w, town, 5)) for (const c of L) if (A._.related(a, c) || A.opinion(a, c.id) >= 25) out.push([a, c, d]); }
    return out.sort((p, q) => p[2] - q[2] || p[0].id - q[0].id || p[1].id - q[1].id);
  }
  const NEWS = { grief: "요즘 마음이 힘들대요.", war: "식구가 전쟁터에 있어서 걱정이 많대요.", poor: "요즘 벌이가 시원치 않대요.", tired: "일이 많아서 지쳤대요.", lonely: "적적했는데 편지를 받고 좋아했어요.", foe: "이웃과 사이가 틀어져서 속상하대요.", low: "요즘 통 기운이 없대요." };
  G.registerHandWork("far_letter", {
    none: (w, pl) => (afar(w, pl.town).length ? null : "오늘은 다른 마을로 보낼 편지가 없다"),
    start(w, pl, ws) { const L = afar(w, pl.town), [a, c, d] = L[hash(w, "먼 편지", served(w).length) % Math.min(6, L.length)]; served(w).push(a.id, c.id); ws.h = { who: a.id, b: c.id, to: c.town, fee: 3 + Math.round(d / 20), st: "go", t: 0 }; return `${a.name}의 부탁: ${w.towns[c.town].name}의 ${c.name}에게 편지를 전하고 답장을 받아 달라.`; },
    inside: () => true,
    spots(w, ws) {
      const h = ws.h, k = who(h.b); if (h.st !== "go") return []; if (!k || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 42) { const q = G.placeOf(h.to, "square") || { x: G.TOWN_POS[h.to][0], y: G.TOWN_POS[h.to][1] }; return [{ x: q.x + 0.5, y: q.y + 0.5, h: 0, r: 0, label: "", name: w.towns[h.to].name }]; }
      return meet(w, h.b, "편지 건네기", () => { const c = w.npcs[h.b], q = worry(w, c); h.st = "write"; h.t = 0; h.news = q ? q.k : "ok"; h.line = q && q.line; k.dir = toward(w, k.x, k.y) === "left" ? "right" : "left"; snd("letter"); G.spend(w, 3, 0.5); G.say(h.b, `${jo(w.npcs[h.who].name, "이/가")} 보냈다고요? 반가워라!`, 2.6); return null; });
    },
    tick(w, ws, dt) {
      const h = ws.h, k = h.st === "write" && who(h.b); if (!k || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 6) return; k.hold = 0.4; const t0 = h.t; h.t += dt; if (t0 < 3 && h.t >= 3) G.say(h.b, h.line || "저는 잘 지내요. 얼른 답장을 쓸게요.", 3); if (h.t < 6.5) return;
      const a = w.npcs[h.who], c = w.npcs[h.b]; h.st = "done"; A._.adjust(a, c.id, 4); A._.adjust(c, a.id, 4); A._.adjust(c, w.player.id, 2); c.mood = Math.min(1, (c.mood ?? 0.6) + (h.news === "lonely" ? 0.12 : 0.05)); G.say(h.b, "답장이에요. 잘 부탁해요.", 2.8); snd("letter"); tell(w, G.handDone(w, `${c.name}의 답장을 받았다.`, 1, h.who));
    },
    leave: (w, ws) => { A._.adjust(w.npcs[ws.h.who], w.player.id, -2); },
    check: (w, h) => ({ part: h.st === "done" ? 1 : 0, pay: h.fee, short: h.st !== "done", left: "답장은 아직이죠? 기다릴게요.", me: `${w.npcs[h.b].name}의 답장이에요. ${NEWS[h.news] || "잘 지낸대요."}`, see: h.news === "ok" ? "잘 지낸다니 마음이 놓여요. 먼 길 고마워요!" : h.news === "lonely" ? "저도 보고 싶었는데… 또 써야겠어요. 고마워요." : "그랬군요… 또 편지를 써야겠어요. 고마워요." }),
  });

  /* 가구 제작: 내 목재로 만들어 들고 가서 그 집 안에 놓는다. 만드는 손일은 making.js, 드는 것은 짐 나르기와 같다. 놓은 가구는 그 집에 남는다(ext.furn) */
  LOADS.chair = { name: "나무 의자", furn: "chair", cut: [0, 22], h: 9, heft: 1.2, cap: 1, snd: "knock", fee: 26 }; LOADS.table = { name: "나무 탁자", furn: "table", cut: [0, 28], h: 9, heft: 1.6, cap: 1, snd: "knock", fee: 34 };
  const canMake = (w, id) => G.has(w, id) || !!(G.recipes(w).find((x) => x.r.id === id) || {}).ok;
  /** 그 집에서 가구를 더 놓을 칸: 벽에 붙고, 앞에 설 자리가 있고, 문간 · 집주인 자리가 아니다 */
  function nook(w, bd) { const F = G.furnitureIn(w, bd, 0), has = (x, y) => F.some((f) => f.rx === x && f.ry === y), free = (x, y) => x >= 0 && x < bd.w && y >= 1 && y < bd.h && !has(x, y), door = G.entryOf(bd)[0] - bd.x; for (let y = bd.h - 1; y >= 1; y--) for (const x of [0, bd.w - 1]) if (free(x, y) && x !== door && !(bd.w % 2 === 0 && x === door - 1) && !(x === 1 && y === 1) && free(x + (x ? -1 : 1), y)) return [x, y]; return null; }
  const roomy = (w, town, v) => folks(w, town, v).filter((n) => { const bd = homeOf(n), mine = (G.ext(w).furn || {})[G.furnKey(bd)] || []; return mine.length < 2 && !!nook(w, bd) && !n.trip && !n.away && !n.at_war && !A.asleep(w, n); });
  G.registerHandWork("make_furniture", {
    none(w, pl) { const L = ["chair", "table"].filter((k) => canMake(w, k)); if (!L.length) { const c = G.recipes(w).find((x) => x.r.id === "chair"); return c.where || (c.lack.length ? `재료가 부족하다: ${c.lack.join(", ")}` : "기력이 부족하다"); } return L.some((k) => roomy(w, pl.town, LOADS[k].fee).length) ? null : "오늘은 가구를 맡기려는 사람이 없다"; },
    start(w, pl, ws) { const L = ["chair", "table"].filter((k) => canMake(w, k) && roomy(w, pl.town, LOADS[k].fee).length), kind = L[hash(w, "가구", served(w).length) % L.length], C = roomy(w, pl.town, LOADS[kind].fee), n = C[hash(w, "가구 손님", served(w).length) % C.length]; served(w).push(n.id); ws.h = { who: n.id, kind, n: 1, left: 1, put: 0, broken: 0, drops: 0, fell: [], fee: LOADS[kind].fee, st: "make", q: 0.8 }; return `${n.name}의 부탁: 집에 놓을 ${LOADS[kind].name}.`; },
    inside: () => true,
    spots(w, ws) {
      const h = ws.h, P = mine(), bd = homeOf(w.npcs[h.who]), L = LOADS[h.kind], inn = G.insideBuilding(w), me = w.ppos; if (Play.now && !P) return []; if (P && P.ph === "lift") return [];
      if (h.st === "make") {
        if (G.has(w, h.kind)) return [{ x: me.x, y: me.y, h: 40, r: 9, label: "들기", name: L.name, run: () => { const hr = G.hour(w), n = w.npcs[h.who]; G.take(w, h.kind, 1); h.st = "carry"; const e = G.ext(w); e.missions.push({ id: ++e.msSeq, type: "visit", to: n.id, town: bd.town, hid: bd.hid, day: w.day, start: Math.floor(hr * 2) / 2, until: Math.min(24, hr + 5), reward: 0, got: 0, done: false, knocked: true, visited: true }); lift(w, null, false); } }];
        const q = Play.make(w, "craft:" + h.kind); return q.no ? [] : [{ x: q.x, y: q.y, h: 34, r: 3, label: "만들기", name: L.name, run: () => { const r = Play.make(w, "craft:" + h.kind); if (r.no) return { text: r.no + "." }; r.run(); return null; } }];
      }
      if (!P) return h.fell.map((q) => ({ x: q.x, y: q.y, h: 16, r: 1.5, label: "줍기", name: L.name, run: () => lift(w, q) }));
      if (inn !== bd) { const home = G.insideOf(w, h.who) === bd; return [{ x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, h: 30, r: home ? 1.5 : 0, label: "들어가기", name: w.npcs[h.who].name, run: () => { const [ex, ey] = G.entryOf(bd); w.ppos.x = ex + 0.5; w.ppos.y = ey + 0.5; snd("door"); G.say(h.who, "어서 와요. 저기에 놓아 주세요.", 2.6); } }]; }
      const at = nook(w, bd); if (!at) return []; const [x, y] = [bd.x + at[0] + 0.5, bd.y + at[1] + 0.5];
      return [{ x, y, h: 20, r: 1.8, label: "놓기", name: L.name, run: () => { const e = G.ext(w), key = G.furnKey(bd); K.end(); ((e.furn = e.furn || {})[key] = e.furn[key] || []).push({ id: h.kind, rx: at[0], ry: at[1] }); if (Math.floor(me.x) === bd.x + at[0] && Math.floor(me.y) === bd.y + at[1]) me.x += at[0] ? -1 : 1; h.put = 1; h.st = "done"; snd("thud", 0.6); K.dust(x, y + 0.3, 5); G.spend(w, 5, 1); return G.handDone(w, `${w.npcs[h.who].name}의 집에 ${jo(L.name, "을/를")} 놓았다.`, clamp(1 - h.drops * 0.15, 0.3, 1), h.who); } }];
    },
    leave(w, ws) { const h = ws.h; if (h.st === "carry") G.give(w, h.kind, 1); A._.adjust(w.npcs[h.who], w.player.id, -2); },   /* 못 전한 가구는 도로 가방에 */
    check(w, h) { const ok = h.st === "done", nm = LOADS[h.kind].name; return { part: ok ? 1 : 0, pay: Math.max(1, h.fee - h.drops * 3), short: !ok, left: `${jo(nm, "은/는")} 아직이죠? 기다리고 있어요.`, me: `${jo(nm, "을/를")} 놓아 드렸어요.`, see: h.drops ? "모서리가 좀 긁혔네요. 그만큼은 빼고 드릴게요." : say(w, h, ["튼튼하네요! 오래 쓸게요.", "자리에 꼭 맞네요. 고마워요!", "집이 한결 나아 보여요. 고마워요."]) }; },
    items(V, b, w, ws) { const h = ws.h, L = LOADS[h.kind]; return h.fell.map((q) => ({ d: q.y, f: () => { const [x, y] = V.toBuf(q.x, q.y); shadow(b, x, y, 6); load(V, b, L, x, y); } })); },
    ground(V, b, w, ws) { const h = ws.h, bd = homeOf(w.npcs[h.who]); if (h.st !== "carry" || G.insideBuilding(w) !== bd) return; const at = nook(w, bd); if (at) mark(V, b, bd.x + at[0] + 0.5, bd.y + at[1] + 0.6, 7); },
  });

  // ================================================================ 여러 단계짜리 일의 손맛을 마을에서 (docs/WORK_STEPS.md 8-4)
  /* 물건이 나오지 않는 일(밭일 · 순찰 · 호위 · 기도 · 진료 · 마법)은 검은 창을 열지 않는다. game.js planSteps가 그런 단계에 "step:이름"을 붙이고, 차례가 오면 start로 연다(false면 건너뛴다).
   * 끝나면 over(점수)로 다음 단계가 이어진다. make 만들기와 같은 손일 · exam 살피기 · talk 숨 맞추기 · pray 기도 · chase 추격 · escort 호위 · ward 결계석 */
  const over = (w, q) => { if (B()) K.end(); const r = G.stepDone(w, q); if (r) tell(w, r); return r; };
  const cry = (w, id, text, t = 2.6) => G.say(id, S0().voice(w.npcs[id], text), t);
  const kit = (w, ws, k) => (G.workCond(w, w.player, A.worksOf(ws.job).find((q) => q.id === ws.wid) || {}).gear || {})[k] || 1;   /* 내 일터의 설비 (향로 · 돋보기) */
  const guest = (w, ws) => { for (let i = ws.i; i >= 0; i--) if (ws.steps[i].who !== undefined && ws.steps[i].who !== null) return ws.steps[i].who; return ws.client; };
  /** 그 사람 옆에 나란히 선다. 반환: 내가 볼 쪽 */
  function beside(w, id) {
    const k = who(id), d = toward(w, k.x, k.y), s0 = d === "left" || (d !== "right" && w.ppos.x > k.x) ? -1 : 1, fits = (v) => G.walkable(w, Math.floor(k.x - v * 1.05), Math.floor(k.y)), s = [s0, -s0].find(fits) || s0;
    if (fits(s)) { w.ppos.x = k.x - s * 1.05; w.ppos.y = k.y; } return s > 0 ? "right" : "left";
  }
  const pips = (b, x, y, n, i, c) => { for (let j = 0; j < n; j++) { dot(b, x - n * 2 + j * 4, y, 3, OUT); dot(b, x - n * 2 + j * 4 + 0.5, y + 0.5, 2, j < i ? c : "#6a5a4a"); } };

  /* 만들기와 같은 손일(making.js)을 일터나 손님 집 앞에서 한다. how는 단계에 적고, 없으면 손맛 종류를 따른다 */
  const HOW = { timing: "beat:4", grind: "hone:2", gauge: "flow:3", trace: "line.rune:1", measure: "beat:4" };
  G.registerHandWork("step:make", {
    inside: () => true,
    start(w, pl, ws, s) {
      const n = s.home && w.npcs[ws.client], bd = n && homeOf(n), fx = bd ? front(w, bd).filter((x) => seen(w, x, bd.y + bd.h)).sort((a, b) => Math.abs(a - bd.door[0]) - Math.abs(b - bd.door[0])) : [];
      ws.h = { at: bd ? [(fx.length ? fx[0] : bd.door[0]) + 0.5, bd.y + bd.h + 0.6] : [ws.x, ws.y], b: bd ? bd.id : null }; if (n) return `${n.name}의 집에서 할 일이다.`;
    },
    spots(w, ws) {
      if (Play.now) return []; const s = G.wsNow(w), h = ws.h, [x, y] = h.at, wk = A.worksOf(ws.job).find((q) => q.id === ws.wid) || {}, lamp = s.home;
      return [{ x, y, h: 20, r: 1.9, label: s.name, name: s.name, run: () => { h.m = Play.makeStep(w, { how: s.how || HOW[s.game] || "tap:5", el: "light", lv: A.workLv(w.player, { skill: wk.skill, job: ws.job }), show: lamp ? ["stone"] : ["wood"] }, h.m, (q) => { if (lamp) place(w, "lamp", x, y); return over(w, q); }); } }];
    },
  });
  /** 내가 놓은 등불 · 결계석은 그 집 앞에 그대로 남는다 */
  const place = (w, k, x, y) => { const e = G.ext(w); (e.placed = (e.placed || []).filter((q) => q.k !== k || dist(q.x, q.y, x, y) > 0.8)).push({ k, x, y }); };
  const sealPic = (on) => draw("seal" + (on ? 1 : 0), 14, 20, (x, y) => { const u = (x - 6.5) / 6.5, w = y < 6 ? Math.sqrt(1 - ((6 - y) / 6.4) ** 2) : 1; if (Math.abs(u) > w || (y > 17 && Math.abs(u) > 0.9)) return null; if (Math.abs(u) > w - 0.17 || y === 19 || y === 0) return OUT; if ((x === 6 || x === 7) && y > 4 && y < 15) return on ? "#d8f6ff" : "#5a6470"; if ((y === 6 || y === 11) && Math.abs(u) < 0.5) return on ? "#7fd8ff" : "#5a6470"; return u < -0.35 ? "#c4bfb4" : u > 0.4 || y > 16 ? "#726c64" : "#9a958a"; });
  Play.drawPlaced = (V, b, q) => {
    const [x, y] = V.toBuf(q.x, q.y), im = q.k === "lamp" ? V.decor("lamppost") : sealPic(q.k === "ward"); if (!im) return; shadow(b, x, y, 5); K.put(b, im, x - im.width / 4, y - im.height / 2);
    if (q.k !== "seal") V.lamps.push([Math.round(x * 2), Math.round(y * 2) - (q.k === "lamp" ? im.height - 8 : 10), 5]);
  };

  /* 살피기: 손이 몸을 오르내린다. 아픈 데를 지나면 움찔하니, 손이 그 자리에 왔을 때 누른다. 사람이 아니면 일감 위를 훑고 흠이 반짝인다 */
  const HANDP = ["...oo.oo..", "..oshoshoo", "..oshoshsho", "oo.oshshsho", "oshohhhhsho", ".oshhhhhhso", "..oshhhhhso", "...oshhhso.", "....osssso.", "....ooooo.."].map((r) => r.padEnd(11, "."));
  const tint = (c, k) => "#" + [1, 3, 5].map((i) => clamp(Math.round(parseInt(c.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, "0")).join(""), skinOf = (V, w) => { const c = V.tones(w.player)[0] || "#f1c9a5"; return { o: OUT, s: tint(c, 0.86), h: c }; };
  const EXAM = {
    word: "살피기", reach: 3,
    press(P, w, down) {
      if (!down || P.ph === "got") return; const h = WS(w).h, e = Math.abs(P.y - h.at[h.i]);
      if (e < 0.13 * h.g) { h.q += Math.max(0.3, 1 - Math.max(0, e - 0.04) * 3 - P.bad * 0.22); h.i++; P.ph = "got"; P.t = 0; P.hit = h.at[h.i - 1]; snd("great", 0.6); jolt(0.08); G.hitStop = 0.03; G.spend(w, 3, 0.8); } else { P.bad++; P.no = 0.3; snd("dull", 0.4); }
    },
    step(P, w, dt) {
      const h = WS(w).h; if (h.who !== null) { const k = who(h.who); if (!k || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 3) return Play.stop(); k.hold = 0.4; k.dir = P.dir === "left" ? "right" : "left"; } if (w.player.energy < 1) return Play.stop();
      P.wince = Math.max(0, (P.wince || 0) - dt); P.no = Math.max(0, (P.no || 0) - dt);
      if (P.ph === "got") { if (P.t < 0.7) return; if (h.i >= h.at.length) return over(w, h.q / h.at.length); P.ph = "scan"; P.bad = 0; }
      const y0 = P.y; P.a += dt * Math.PI * 2 / (3.1 - h.i * 0.45); P.y = 0.5 - 0.5 * Math.cos(P.a); const s = h.at[h.i]; if ((y0 - s) * (P.y - s) <= 0 && y0 !== P.y) { P.wince = 0.24; snd(h.who === null ? "tick" : "creak", 0.5); }
    },
    pose: (P) => ({ prop: null, pose: P.y < 0.35 ? "raise0" : P.y < 0.72 ? "stir0" : "crouch0" }), draw() {},
    mate: (P) => ({ pose: P.wince > 0 ? "crouch1" : 0, ox: P.wince > 0 ? Math.sin(K.now * 60) * 0.03 : 0 }),
    gauge(P, V, b, w) {
      const h = WS(w).h, k = h.who === null ? { x: P.ox, y: P.oy } : who(h.who); if (!k) return; const [x, y] = V.toBuf(k.x, k.y), H = h.who === null ? 15 : 27, Y = (v) => y - 2 - (1 - v) * H, burst = (v, c, r0) => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; dot(b, x + Math.cos(a) * r0 - 0.75, Y(v) + Math.sin(a) * r0 * 0.8 - 0.75, 1.5, c); } };
      if (P.wince > 0) burst(h.at[h.i], h.who === null ? "#fff2c0" : "#ff6a4a", 4 + (0.24 - P.wince) * 18);
      if (P.ph === "got") burst(P.hit, "#8fe08a", 4 + P.t * 10); else { const c = skinOf(V, w), im = K.pic("examhand" + c.h, HANDP, c); K.put(b, im, x - im.width / 4 + (P.no > 0 ? Math.sin(K.now * 50) : 0), Y(P.y) - im.height / 4); }
      pips(b, x, y + 4, h.at.length, h.i, "#8fe08a");
    },
  };
  G.registerHandWork("step:exam", {
    along: (h) => h.i / 3,
    inside: () => true,
    start(w, pl, ws) { const wk = A.worksOf(ws.job).find((q) => q.id === ws.wid) || {}, body = wk.client === "sick" || !!((wk.effects || {}).heal), id = body ? guest(w, ws) : null; if (body && !who(id)) return false; let v = 0.1; const at = [0, 1, 2].map((i) => { v = (v + 0.27 + (hash(w, ws.wid, i, served(w).length) % 40) / 100) % 0.84; return Math.round((0.08 + v) * 100) / 100; }); ws.h = { who: id, g: kit(w, ws, "lens"), i: 0, q: 0, at }; },
    items: (V, b, w, ws) => (ws.h.who === null && ws.h.o ? [{ d: ws.h.o[1], f: () => { const [x, y] = V.toBuf(...ws.h.o), im = V.decor("basket"); shadow(b, x, y, 9); K.put(b, stump("block", 27, 17), x - 6.75, y - 7.5); if (im) b.drawImage(im, 0, 0, 17, im.height, x - 4.5, y - 9 - im.height / 2, 8.5, im.height / 2); } }] : []),
    spots(w, ws) {
      if (Play.now) return []; const h = ws.h, s = G.wsNow(w), go = (o) => { Play.begin(w, EXAM, { ph: "scan", a: 0, y: 0, bad: 0, ...o }); };
      if (h.who !== null) return meet(w, h.who, s.name, () => go({ dir: beside(w, h.who), mate: h.who }));
      return [{ x: ws.x, y: ws.y, h: 20, r: 1.9, label: s.name, name: s.name, run: () => { const q = K.ground(w); w.ppos.x = q.x; w.ppos.y = q.y; h.o = [q.at.x, q.at.y]; go({ dir: q.dir, ox: q.at.x, oy: q.at.y - 0.5 }); } }];
    },
  });

  /* 말을 주고받는 일(통역 · 흥정): 고민 상담과 같은 숨 맞추기 */
  G.registerHandWork("step:talk", {
    along: (h) => h.calm,
    inside: () => true, ground: hoops,
    start(w, pl, ws) { const id = guest(w, ws), k = who(id) ? id : (about(w, ws.town)[0] || {}).id; if (k === undefined) return false; ws.h = { who: k, calm: 0, t: 0, step: true }; },
    spots: (w, ws) => (Play.now ? [] : meet(w, ws.h.who, G.wsNow(w).name, () => { Play.begin(w, BREATH, { dir: beside(w, ws.h.who), mate: ws.h.who }); })),
  });

  /* 기도: 두 사람 사이에 촛불을 켜 두고 기도한다. 바람이 불어오면 누르고 있는 동안 손으로 불을 가린다. 가린 동안에는 기도가 멈추고, 오래 가리면 불이 숨이 막힌다 */
  const wax = () => draw("prayer", 16, 20, (x, y) => { const u = Math.abs(x - 7.5); if (y >= 15) return u > (y < 18 ? 7.4 : 5) ? null : y === 15 || y === 19 || u > (y < 18 ? 6.4 : 4) ? OUT : y === 16 ? "#e0b050" : "#a87830"; if (u > 3.6) return null; return u > 2.6 || y === 0 ? OUT : x < 6 ? "#fffaf0" : x < 9 ? "#efe4cc" : "#cbb894"; });
  const CUP = ["...ooo..", "..ohho..", ".ohhso..", ".ohso...", "ohhso...", "ohso....", "ohso....", "ohhso...", ".ohso...", ".ohhso..", "..ohhso.", "...ohhso", "....oooo"];
  const PRAY = {
    word: "기도", reach: 3, press(P, w, down) { if (down) snd("tap", 0.2); },
    step(P, w, dt) {
      const h = WS(w).h, k = who(h.who); if (!k || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 3 || w.player.energy < 1) return Play.stop(); k.hold = 0.4; k.dir = P.dir === "left" ? "right" : "left"; G.spend(w, 0, dt * 0.05);
      if (P.wind) { const q = P.wind; q.t += dt; q.on = q.t > 0.65 && q.t < 0.65 + q.T; if (q.on && !q.s) { q.s = true; snd("whoosh", 0.4); } if (q.t > 0.9 + q.T) { P.wind = null; P.next = rnd(1.5, 3.2); } } else if ((P.next -= dt) <= 0) P.wind = { t: 0, T: rnd(1.1, 1.6), d: P.dir === "left" ? -1 : 1 };   /* 바람은 늘 내 등 뒤에서 온다: 막는 손이 촛불의 내 쪽에 선다 */
      if (P.out > 0) { P.out -= dt; if (P.out <= 0) { h.f = 0.55; snd("hiss", 0.4); } return; }
      const blow = P.wind && P.wind.on; h.f = clamp(h.f + dt * (P.hold ? -0.16 : blow ? -1 / h.g : 0.3), 0, 1); h.sum += h.f * dt; h.t += dt; if (!P.hold && !blow) h.p = Math.min(1, h.p + dt / 11);
      if (h.f <= 0) { P.out = 1.3; h.outs++; snd("dull", 0.5); } if (h.p >= 1) { snd("good"); return over(w, clamp(0.35 + 0.65 * h.sum / h.t - h.outs * 0.2, 0.1, 1)); }
    },
    pose: (P) => ({ prop: null, pose: P.out > 0 ? "crouch0" : P.hold ? "stir0" : K.now % 3 < 1.5 ? "pray0" : "pray1" }), draw() {}, mate: () => ({ pose: K.now % 3.4 < 1.7 ? "pray0" : "pray1" }),
    gauge(P, V, b, w) {
      const h = WS(w).h, m = mid(V, w, h); if (!m) return; const [x, y] = m, q = P.wind;
      if (q) for (let i = 0; i < 9; i++) { const u = (q.t * 1.5 + i * 0.37) % 1, L = 5 + i % 3 * 3; b.globalAlpha = (q.on ? 0.9 : 0.45) * Math.sin(u * Math.PI); b.fillStyle = "#ffffff"; b.fillRect(Math.round((x + q.d * (u * 64 - 32) - L / 2) * 2) / 2, Math.round((y - 4 - (i * 7 % 30)) * 2) / 2, L, 1); } b.globalAlpha = 1;
      if (P.hold && !(P.out > 0)) { const c = skinOf(V, w), d = P.dir === "left" ? 1 : -1, im = K.pic("cup" + c.h, CUP, c); b.save(); b.translate(Math.round((x + d * 3.5) * 2) / 2, y - 9); b.scale(d < 0 ? 1 : -1, 1); K.put(b, im, -im.width / 4, -im.height / 4); b.restore(); }   /* 촛불을 손으로 감싼다 */
      K.meter(b, x, y + 9, 30, h.p, () => "gold");
    },
  };
  G.registerHandWork("step:pray", {
    along: (h) => h.p,
    inside: () => true,
    start(w, pl, ws) { const id = guest(w, ws); if (!who(id)) return false; ws.h = { who: id, g: kit(w, ws, "gauge"), p: 0, f: 1, outs: 0, sum: 0, t: 0 }; },
    items(V, b, w, ws) {
      const P = B(), h = ws.h, m = P && P.X === PRAY && mid(V, w, h); if (!m) return []; return [{ d: w.ppos.y + 0.2, f: () => {
        const [x, y0] = m, y = y0 + 3, lean = P.wind && P.wind.on ? P.wind.d * (P.hold ? 0 : 0.8) : 0, X = Math.round(x * 2), Y = Math.round(y * 2); shadow(b, x, y, 5); K.put(b, wax(), x - 4, y - 10);
        if (h.f > 0 && !(P.out > 0)) { V.lamps.push([X, Y - 24, 5]); b.save(); b.scale(0.5, 0.5); b.transform(1, 0, -lean, 1, X, Y - 19); if (root.PFX) root.PFX.flame(b, 0, 0, 5 + h.f * 11, 2.6, K.now, 7, 1); b.restore(); } else for (let i = 0; i < 4; i++) { const u = (K.now * 0.8 + i / 4) % 1; b.globalAlpha = 0.6 * (1 - u); dot(b, x + Math.sin(u * 6 + i) * 1.5, y - 11 - u * 12, 1 + u, "#e8e4dc"); b.globalAlpha = 1; }
      } }];
    },
    spots: (w, ws) => (Play.now ? [] : meet(w, ws.h.who, G.wsNow(w).name, () => { Play.begin(w, PRAY, { dir: beside(w, ws.h.who), mate: ws.h.who, next: 2.2 }); })),
  });

  /* 추격(순찰): 훔치고 달아난 사람이 건물 뒤 어딘가에 숨어 있다. 마지막으로 돈 곳에서 발자국이 이어진다. 가까이 가면 달아나니 뒤쫓아 붙잡는다. 오래 뛰면 지친다 */
  const BOOT = ["oo", "oo", "oo", "..", "oo"], tile = (v) => Math.floor(v);
  function lurk(w, town) {
    const me = w.ppos, L = []; for (let j = -16; j <= 16; j++) for (let i = -20; i <= 20; i++) { const x = tile(me.x) + i, y = tile(me.y) + j, d = Math.hypot(i, j); if (d > 9 && d < 20 && G.townAt(x, y) === town && open(w, x, y) && !G.objAt(w, x, y)) L.push([(seen(w, x, y) ? 100 : 0) + hash(w, x, y) % 90, x, y]); }
    for (const [, x, y] of L.sort((a, b) => a[0] - b[0]).slice(0, 14)) { const P = G.findPath(w, me.x, me.y, x, y, 6000); if (P && P.length > 8 && P.length < 46) return { x, y, P }; } return null;
  }
  /** 나에게서 멀어지는 쪽으로 달아날 자리. 막다른 데면 null */
  function bolt(w, k) {
    const me = w.ppos, a0 = Math.atan2(k.y - me.y, k.x - me.x), d0 = dist(k.x, k.y, me.x, me.y);
    for (let i = 0; i < 12; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42, r = i < 7 ? 13 : 8, x = tile(k.x + Math.cos(a) * r), y = tile(k.y + Math.sin(a) * r * 0.85); if (!open(w, x, y)) continue; const P = G.findPath(w, k.x, k.y, x, y, 2500); if (P && P.length > 3 && P.length < r * 2.2 && !P.slice(0, 5).some(([u, v]) => dist(u, v, me.x, me.y) < d0 - 0.7)) return [x, y]; } return null;
  }
  G.registerHandWork("step:chase", {
    along: (h) => h.got / h.pts.length,
    start(w, pl, ws) {
      const k = who(ws.thief), at = k && w.ppos && lurk(w, ws.town); if (!at) return false; let v = 0; ws.h = { who: ws.thief, den: [at.x, at.y], got: 0, st: "trail", t: 0, pts: at.P.map(([x, y], i) => { v = (v * 3 + (hash(w, i, "비틀") % 7) - 3) / 4; return [Math.round((x + v * 0.12) * 10) / 10, Math.round((y + v * 0.12) * 10) / 10]; }) };
      if (k.inside || dist(k.x, k.y, w.ppos.x, w.ppos.y) > 12) Object.assign(k, { x: at.x + 0.5, y: at.y + 0.5, inside: false, bd: undefined, tix: undefined, f: 0, tf: 0, path: [], goal: null });   /* 눈에 띄지 않는 데 있었으면 벌써 숨어 있다 */
    },
    spots(w, ws) {
      const h = ws.h, k = who(h.who); if (!k || Play.now) return []; if (h.st === "trail") return h.got || !h.pts.length ? [] : [{ x: h.pts[0][0], y: h.pts[0][1], r: 0, w: 0, far: true, label: "발자국", run: () => null }];
      return [{ npc: h.who, x: k.x, y: k.y, h: 40, r: 1.35, label: "붙잡기", name: "도둑", run: () => { const q = clamp(1.08 - h.t * 0.03, 0.4, 1); G.ext(w).facing = toward(w, k.x, k.y); snd("thud"); jolt(0.3); G.hitStop = 0.07; K.dust(k.x, k.y, 9); cry(w, h.who, ["…들켰네요. 갈게요, 간다고요.", "아야! 알았어요, 놓아줘요.", "돈이 급해서 그랬어요…"][hash(w, h.who) % 3], 3.4); G.nabThief(w, w.npcs[h.who]); return over(w, q); } }];
    },
    tick(w, ws, dt) {
      const h = ws.h, me = w.ppos, k = who(h.who), n = w.npcs[h.who]; if (!me || !k || !n.alive || n.jail > 0) { over(w, 0.3); return; } const d = dist(k.x, k.y, me.x, me.y);
      if (h.st === "trail") {
        h.pts.forEach(([x, y], i) => { if (i >= h.got && i < h.got + 6 && dist(x, y, me.x, me.y) < 3) h.got = i + 1; }); G.beckon(w, h.who, ...h.den, "down", 5.2);   /* 뒤쫓는 사람보다 먼저 숨을 데에 닿는다 */
        if (d < 3.7 && !k.inside && !G.insideBuilding(w)) { h.st = "run"; h.t = 0; snd("leap"); cry(w, h.who, ["앗!", "경비병이다!", "이런!"][hash(w, h.who, 1) % 3], 1.6); } return;
      }
      h.t += dt; if (!h.to || dist(k.x, k.y, h.to[0] + 0.5, h.to[1] + 0.5) < 1.3 || (h.still = Math.hypot(k.x - (h.lx ?? 0), k.y - (h.ly ?? 0)) < dt ? (h.still || 0) + dt : 0) > 0.4) { h.to = bolt(w, k); h.still = 0; } h.lx = k.x; h.ly = k.y;
      const sp = h.t < 4 ? 4.9 : Math.max(3.2, 4.9 - (h.t - 4) * 0.3); if (h.to) G.beckon(w, h.who, ...h.to, k.dir, sp); else G.beckon(w, h.who, tile(k.x), tile(k.y), k.dir);
      if ((h.puff = (h.puff || 0) + dt) > 0.22) { h.puff = 0; if (h.to) K.dust(k.x, k.y + 0.1, 1); } h.far = d > 17 ? (h.far || 0) + dt : 0; if (h.far > 1.2 || h.t > 30) { G.log(w, `${ws.name}: 도둑을 놓쳤다.`, "quiet"); snd("dull"); over(w, 0.25); }
    },
    ground(V, b, w, ws) { const h = ws.h; if (h.st !== "trail") return; h.pts.forEach(([x, y], i) => { const d = dist(x, y, w.ppos.x, w.ppos.y); if (d > 5.4) return; const [x2, y2] = h.pts[Math.min(i + 1, h.pts.length - 1)], [x1, y1] = h.pts[Math.max(0, i - 1)], a = Math.atan2(y2 - y1, x2 - x1), s = i % 2 ? 1 : -1, [sx, sy] = V.toBuf(x - Math.sin(a) * 0.15 * s, y + Math.cos(a) * 0.15 * s), im = K.pic("boot", BOOT, { o: "#3a2a1c" }); b.save(); b.globalAlpha = clamp((5.4 - d) / 2, 0, 1) * 0.75; b.translate(Math.round(sx * 2) / 2, Math.round(sy * 2) / 2); b.rotate(Math.round((a + Math.PI / 2) / (Math.PI / 4)) * Math.PI / 4); b.drawImage(im, -1, -2.5, 2, 5); b.restore(); }); },
  });

  /* 호위: 이웃 마을로 가는 사람과 함께 걷는다. 그 사람은 내 발자국을 따라온다. 길에서 산적이 덮치면 정말로 싸우고(startFight), 고갯길을 벗어나면 값을 받고 헤어진다. 그 사람은 그대로 그 마을까지 걸어간다 */
  const WALK = 0.35, FAR = 54; let steps = [];   /* 내가 지나온 자리 */
  function wayOut(w, town) {
    const L = Object.keys(w.towns).filter((id) => id !== town && !w.towns[id].fallen).map((id) => [id, A.routeOf(w, town, id)]).filter(([, r]) => r && r.path.length === 2 && r.len > 70).sort((a, b) => a[1].len - b[1].len);
    for (const [to, r] of L.slice(0, 3)) for (const D of [FAR, FAR - 8, FAR - 16]) { const q = A.tripPoint(w, { path: r.path, len: r.len, t0: 0, t1: r.len }, D); if (!q) continue; const x = tile(q[0]), y = tile(q[1]); if (!G.townAt(x, y) && open(w, x, y) && (!w.ppos || (G.findPath(w, w.ppos.x, w.ppos.y, x, y, 24000) || []).length)) return { to, D, x, y }; } return null;
  }
  const goer = (w, town) => { const L = about(w, town, 3).filter((n) => !A.JOBS[n.job].fighter && !A.JOBS[n.job].guard && !n.going && !n.towerLord && !n.ill && !A.isRuler(w, n) && !(G.ext(w).missions || []).some((m) => !m.done && [m.from, m.mentor, m.target, m.to, m.who, m.a, m.b].includes(n.id))); return L.length ? L[hash(w, town, "길손", served(w).length) % L.length] : null; };
  G.registerHandWork("step:escort", {
    along: (h) => h.f,
    pick: (w, town) => (w.ppos ? goer(w, town) : null),
    none: (w, pl) => (!w.ppos ? null : !goer(w, pl.town) ? "지금은 호위를 맡길 사람이 없다" : wayOut(w, pl.town) ? null : "지금은 나설 길이 없다"), inside: (w, ws) => ws.h.st === "meet",
    start(w, pl, ws) { const n = w.npcs[ws.client] || goer(w, ws.town), q = wayOut(w, ws.town); if (!n || !q) return false; served(w).push(n.id); steps = []; ws.client = n.id; ws.face = true; ws.h = { who: n.id, ...q, st: "meet", q: 0.8, amb: hash(w, n.id, "산적") % 100 < (G.isNight(w) ? 90 : 70) ? 0.3 + (hash(w, n.id, "목") % 30) / 100 : null }; return `${n.name}의 부탁: ${w.towns[q.to].name} 가는 길, 고개까지 함께 가 주기.`; },
    spots(w, ws) { const h = ws.h; return h.st === "meet" ? meet(w, h.who, "같이 가기", () => { h.st = "go"; h.d0 = dist(w.ppos.x, w.ppos.y, h.x, h.y); steps = []; cry(w, h.who, "잘 부탁해요. 저는 뒤에서 따라갈게요.", 3); return null; }) : h.st === "go" ? [{ x: h.x + 0.5, y: h.y + 0.5, r: 0, w: 0, far: true, label: `${w.towns[h.to].name} 가는 길`, run: () => null }] : []; },
    tick(w, ws, dt) {
      const h = ws.h, me = w.ppos, k = who(h.who), n = w.npcs[h.who], F = G.fight; if (!me || h.st === "meet") return; if (!k || !n.alive) { G.log(w, G.wsCancel(w).text, "quiet"); return; } const d = dist(k.x, k.y, me.x, me.y);
      if (h.st === "fight") {
        G.beckon(w, h.who, tile(k.x), tile(k.y), k.dir); if (F) { if (F.done) { h.end = F.done; h.hits = F.hits; } return; }
        if (d > 30) { cry(w, h.who, "저… 저 먼저 돌아갈게요!"); G.log(w, G.wsCancel(w).text, "quiet"); return; }   /* 쓰러져 실려 갔다 */
        h.st = "go"; steps = []; h.q = h.end === "won" ? clamp(1 - (h.hits || 0) * 0.08, 0.5, 1) : 0.4; cry(w, h.who, h.end === "won" ? "덕분에 살았어요!" : "휴… 얼른 가요.", 3); return;
      }
      const L = steps[steps.length - 1]; if (!L || dist(L[0], L[1], me.x, me.y) > 0.6) { steps.push([me.x, me.y]); if (steps.length > 4) steps.shift(); }
      if (d > 16) { G.beckon(w, h.who, tile(k.x), tile(k.y), k.dir); if ((h.call = (h.call || 0) - dt) <= 0) { h.call = 5; cry(w, h.who, "같이 가요!"); } } else if (d > 1.7) G.beckon(w, h.who, tile(steps[0][0]), tile(steps[0][1]), undefined, d > 6 ? 6 : d > 3 ? 4.8 : 4);
      const left = dist(me.x, me.y, h.x, h.y); if (d < 8) h.f = Math.max(h.f || 0, 1 - left / h.d0); if (h.amb !== null && !F && d < 8 && left < h.d0 * h.amb && !G.townAt(tile(me.x), tile(me.y))) { h.amb = null; if (G.startFight(w, "bandit").ok) { h.st = "fight"; cry(w, h.who, "산적이에요!"); } return; }
      if (left < 2.6 && d < 4) { cry(w, h.who, "여기서부터는 혼자 갈 수 있어요. 고마웠어요!", 4); snd("coins"); over(w, h.q); setOff(w, n, h); }
    },
    leave(w, ws) { if (ws.h.st !== "meet") A._.adjust(w.npcs[ws.h.who], w.player.id, -3); },
  });
  /** 헤어진 사람은 그 자리에서부터 남은 길을 걷는다 */
  function setOff(w, n, h) { n.going = { kind: "visit", to: h.to, stay: 2, why: "see" }; const now = w.day * 1440 + w.clock, tr = A.startTrip(w, n, "walk", A.locOf(n), h.to, now, { speed: WALK }); if (!tr) { n.going = null; return; } const el = (tr.t1 - tr.t0) * h.D / tr.len; tr.t0 -= el; tr.t1 -= el; }

  /** 돌 옆에 설 자리: 집 반대쪽부터 */
  const side4 = (w, x, y, mid) => { const o = x + 0.5 < mid ? -1 : 1, q = [[o, 0], [0, 1], [0, -1], [-o, 0]].find(([i, j]) => open(w, x + i, y + j)) || [0, 1]; return [x + q[0] + 0.5, y + q[1] + 0.7]; };
  /* 결계(마법사): 집 네 귀에 결계석을 세우고 돌마다 마력을 넣는다. 다 서면 돌과 돌 사이로 빛이 이어진다 */
  const SEAL = {
    word: "마력 넣기", press,
    step(P, w, dt) {
      const h = WS(w).h; if (w.player.energy < 1) return Play.stop();
      swing(P, w, dt, P.c0, 0.11 + skill(w, "magic_light") * 0.01, (o, off) => { h.q += o ? Math.max(0.3, 1 - off * 0.28) : 1 - off * 0.15; h.done.push(P.i); snd(o ? "knock" : "great", 0.6); jolt(0.08); for (let i = 0; i < 10; i++) K.spray({ x: h.pts[P.i][0] + 0.5, y: h.pts[P.i][1] + 0.6, z: 0.4, vx: rnd(-1.2, 1.2), vy: rnd(-0.3, 0.3), vz: rnd(0.8, 2.4), t: 0.9, c: i % 2 ? "#7fd8ff" : "#e4faff" }); G.spend(w, 6, 1.5); P.end = true; }, 1.1);
      if (P.end && P.ph === "stand") { K.end(); if (h.done.length >= h.pts.length) { h.st = "shine"; h.t = 0; snd("good"); for (const [x, y] of h.pts) place(w, "ward", x + 0.5, y + 0.7); } }
    },
    pose: (P) => ({ prop: "staff", pose: P.ph === "raise" ? "raise1" : "raise0" }), draw() {}, gauge(P, V, b, w) { force(P, V, b, w, P.c0, 0.11 + skill(w, "magic_light") * 0.01); },
  };
  G.registerHandWork("step:ward", {
    along: (h) => h.done.length / h.pts.length,
    start(w, pl, ws) {
      const n = w.npcs[ws.client], bd = n && homeOf(n); if (!bd) return false; const used = [], near4 = (x, y) => { for (let r = 0; r < 3; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && open(w, x + i, y + j) && !G.objAt(w, x + i, y + j) && !used.some(([u, v]) => dist(u, v, x + i, y + j) < 2)) return [x + i, y + j]; return null; };
      for (const [x, y] of [[bd.x - 1, bd.y + bd.h], [bd.x - 1, bd.y + 1], [bd.x + bd.w, bd.y + 1], [bd.x + bd.w, bd.y + bd.h]]) { const q = near4(x, y); if (q) used.push(q); } if (used.length < 2) return false;
      ws.h = { who: n.id, pts: used, mid: bd.x + bd.w / 2, done: [], q: 0, st: "set" }; return `${n.name}의 집 둘레에 결계석을 세운다.`;
    },
    spots(w, ws) { const h = ws.h; if (Play.now || h.st !== "set") return []; return h.pts.map(([x, y], i) => ({ i, x: x + 0.5, y: y + 0.7, stand: side4(w, x, y, h.mid), h: 22, r: 1.6, label: "마력 넣기", name: "결계석", run: () => { G.ext(w).facing = toward(w, x + 0.5, y + 0.7); Play.begin(w, SEAL, { i, c0: 0.5 + (hash(w, i, "돌") % 38) / 100 }); return null; } })).filter((q) => !h.done.includes(q.i)).sort((a, c) => dist(a.x, a.y, w.ppos.x, w.ppos.y) - dist(c.x, c.y, w.ppos.x, w.ppos.y)); },
    tick(w, ws, dt) { const h = ws.h; if (h.st === "shine" && (h.t += dt) > 1.9) over(w, h.q / h.pts.length); },
    items(V, b, w, ws) {   /* 빛은 땅을 따라 돌과 돌을 잇는다: 집 뒤쪽 줄은 집에 가린다 */
      const h = ws.h, L = h.pts; if (h.st === "set") return L.map(([x, y], i) => ({ d: y + 0.7, f: () => Play.drawPlaced(V, b, { k: h.done.includes(i) ? "ward" : "seal", x: x + 0.5, y: y + 0.7 }) })); if (h.st !== "shine") return [];
      const f = clamp(h.t / 1.1, 0, 1) * L.length, out = [];
      L.forEach(([x, y], i) => { const [u, v] = L[(i + 1) % L.length], n = Math.ceil(dist(x, y, u, v) * 2), k = clamp(f - i, 0, 1) * n; for (let j = 0; j < k; j++) { const q = Math.min(1, k - j), X = x + 0.5 + (u - x) * j / n, Y = y + 0.72 + (v - y) * j / n, X2 = X + (u - x) / n * q, Y2 = Y + (v - y) / n * q; out.push({ d: Math.min(Y, Y2) - 0.03, f: () => { const [a, c] = V.toBuf(X, Y), [e, g] = V.toBuf(X2, Y2), m = Math.max(1, Math.ceil(Math.hypot(e - a, g - c) / 1.5)), z = 7 + Math.sin(K.now * 5 + i * 2 + j) * 2; b.save(); const A0 = clamp((1.9 - h.t) / 0.5, 0, 1); for (let s = 0; s <= m; s++) { const px = Math.round((a + (e - a) * s / m) * 2) / 2, py = Math.round((c + (g - c) * s / m) * 2) / 2; b.globalAlpha = A0 * 0.28; b.fillStyle = "#7fd8ff"; b.fillRect(px - 0.75, py - z, 1.5, z); b.globalAlpha = A0; b.fillRect(px - 1, py - 1, 2, 2); b.fillStyle = "#ffffff"; b.fillRect(px - 0.5, py - 0.5, 1, 1); } b.restore(); } }); } });
      return out;
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
