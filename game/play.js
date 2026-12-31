/* 세상 안에서 그대로 하는 놀이 (docs/DIVERSITY.md 8장). 창을 띄우지 않고, 알려 주는 글자도 쓰지 않는다: 게이지 · 몸짓 · 줄 색 · 물보라 · 소리 · 떨림으로 알린다.
 *  조작은 하나: 누르기 · 누르고 있기 · 떼기 (마우스 오른쪽 · E · 휴대폰 큰 단추 · 물을 누르기). 상태(P)는 저장하지 않는다. 결과(잡은 것 · 기록)만 남는다.
 *  낚시: 누르고 있는 만큼 멀리 던진다 → 그림자가 다가와 톡톡 건드린다 → 찌가 쑥 들어갈 때 누르면 걸린다 → 누르면 감고 떼면 풀며 버틴다 → 끌어 올린다
 *  공사: 더미에서 누르고 있는 만큼 들어 올린다 → 메고 걷는다(무거우면 느리고, 뛰면 흔들려 떨어뜨린다) → 터에 내려놓고, 나무는 망치를 들었다 알맞은 힘에 떼고, 돌은 흔들리다 틈 위에 왔을 때 놓는다 */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game, { ITEMS, T } = G, R = Math.random;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + R() * (b - a);
  const snd = (kind, v) => { if (Play.onSound) Play.onSound(kind, v); };
  const jolt = (v) => { G.trauma = Math.min(1, (G.trauma || 0) + v); };
  const wet = (x, y) => { const t = G.MAP.getT(Math.floor(x), Math.floor(y)); return t === T.WATER || t === T.DEEP; };
  const swim = (x, y, r = 0.3) => wet(x - r, y) && wet(x + r, y) && wet(x, y - r) && wet(x, y + r * 0.6);
  let P = null, shoal = [], drops = [], rings = [], spawnT = 0, now = 0;

  // ================================================================ 물고기
  const FISHES = () => Object.keys(ITEMS).filter((id) => ITEMS[id].fish);
  const nearTown = (x, y) => Object.keys(G.TOWN_POS).reduce((a, k) => (Math.hypot(x - G.TOWN_POS[k][0], y - G.TOWN_POS[k][1]) < Math.hypot(x - G.TOWN_POS[a][0], y - G.TOWN_POS[a][1]) ? k : a));
  const LORDS = ["은비늘", "늙은 검정이", "이끼등", "달그림자", "외눈이", "바위등", "흰수염", "물안개"];
  /** 그 마을 물에 하나뿐인 큰 놈: 이름과 크기가 세계마다 다르다. 잡으면 다시 나오지 않는다 */
  const lordOf = (w, town) => { const h = G.hashN(w.seed, town, "lord"), big = FISHES().filter((id) => ITEMS[id].fish.cm[1] >= 85); return { name: LORDS[h % LORDS.length], id: big[(h >>> 4) % big.length], cm: 112 + ((h >>> 8) % 46) }; };
  function rollFish(w, town, luck = 1) {
    const id = A.pickFish(w, w.towns[town], R()), F = ITEMS[id].fish;
    return { id, cm: Math.round(lerp(F.cm[0], F.cm[1], Math.pow(R(), 1.7 / luck))) };
  }
  const lenOf = (cm) => clamp(0.28 + cm / 95, 0.34, 1.75);   /* 그림자 길이 (칸) */
  function spawn(w, x, y, town) {
    const e = G.ext(w), lord = (e.fishN || 0) >= 6 && !(e.fishLord || {})[town] && !shoal.some((f) => f.lord) && R() < 0.03 ? lordOf(w, town) : null, q = lord || rollFish(w, town), F = ITEMS[q.id].fish;
    shoal.push({ ...q, lord: !!lord, x, y, h: rnd(0, Math.PI * 2), sp: 0.25, a: 0, wig: rnd(0, 6), turn: 0, scare: 0, pull: clamp(F.pull * (0.7 + 0.6 * (q.cm - F.cm[0]) / (F.cm[1] - F.cm[0])), 0.1, 1), F });
  }
  /** 물속 그림자들: 가까운 물에서 스르르 떠올라 제멋대로 헤엄치고, 멀어지면 사라진다 */
  function stepShoal(w, dt) {
    const me = w.ppos; if (!me) { shoal = []; return; }
    spawnT -= dt;
    if (spawnT <= 0) {
      const F = G.ext(w).fishDay, few = F && F.d === w.day ? F.n || 0 : 0; spawnT = 1.2 + few * 1.2;   /* 오늘 많이 낚은 물은 뜸해진다 */ const spots = [];
      for (let y = -9; y <= 9; y++) for (let x = -12; x <= 12; x++) { const X = Math.floor(me.x) + x + 0.5, Y = Math.floor(me.y) + y + 0.5; if (swim(X, Y, 0.55)) spots.push([X, Y]); }
      const cap = Math.min(6, Math.ceil(spots.length / 9)), far = spots.filter(([x, y]) => Math.hypot(x - me.x, y - me.y) > 2.2);
      if (shoal.length < cap && far.length) { const [x, y] = far[Math.floor(R() * far.length)]; spawn(w, x, y, nearTown(x, y)); }
    }
    for (const f of shoal) {
      const mine = P && P.f === f; f.wig += dt * (4 + f.sp * 9); if (mine && P.ph !== "wait") continue;
      f.out = f.out || Math.hypot(f.x - me.x, f.y - me.y) > 16; f.a = clamp(f.a + dt * (f.out ? -0.8 : 0.7), 0, 1);
      if (mine) continue;
      f.scare = Math.max(0, f.scare - dt); f.turn -= dt; if (f.turn <= 0) { f.turn = rnd(0.8, 2.6); f.to = f.h + rnd(-1.1, 1.1); f.want = R() < 0.25 ? 0.05 : rnd(0.18, 0.5); }
      const v = f.scare > 0 ? 3.2 : f.want; f.sp += (v - f.sp) * Math.min(1, dt * 3); if (f.scare <= 0) f.h += Math.atan2(Math.sin(f.to - f.h), Math.cos(f.to - f.h)) * Math.min(1, dt * 1.6);
      drift(f, f.sp * dt);
    }
    shoal = shoal.filter((f) => f.a > 0 || !f.out || (P && P.f === f));
  }
  /** 바라보는 쪽으로 나아간다. 물 끝이면 물 있는 쪽으로 튼다 */
  function drift(f, step) {
    for (const o of [0, 0.5, -0.5, 1.1, -1.1, 1.9, -1.9, Math.PI]) { const h = f.h + o, x = f.x + Math.cos(h) * step, y = f.y + Math.sin(h) * step; if (swim(x + Math.cos(h) * 0.25, y + Math.sin(h) * 0.25)) { f.x = x; f.y = y; if (o) { f.h += o * 0.35; f.to = f.h; } return true; } }
    return false;
  }
  const flee = (f, x, y) => { f.scare = rnd(1, 1.8); f.h = f.to = Math.atan2(f.y - y, f.x - x) + rnd(-0.5, 0.5); f.a = Math.min(1, f.a); };

  // ================================================================ 낚시
  /** 서 있는 곳에서 그쪽으로 물이 닿나 (물 끝까지의 거리, 없으면 null) */
  function bankTo(w, x, y, me = w.ppos) { const L = Math.hypot(x - me.x, y - me.y) || 1, ux = (x - me.x) / L, uy = (y - me.y) / L; for (let d = 0.3; d <= 1.9; d += 0.2) if (wet(me.x + ux * d, me.y + uy * d)) return d; return null; }
  /** 그 물에 던질 수 있는, 내가 걸어갈 만한 물가 칸 */
  function bankSpot(w, x, y) {
    const me = w.ppos, out = [];
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const X = Math.floor(x) + dx, Y = Math.floor(y) + dy, c = { x: X + 0.5, y: Y + 0.5 }; if (G.walkable(w, X, Y) && bankTo(w, x, y, c) !== null) out.push([X, Y, Math.hypot(c.x - me.x, c.y - me.y) + Math.hypot(dx, dy) * 0.6]); }
    return out.sort((a, b) => a[2] - b[2]).slice(0, 12).find((s) => G.findPath(w, me.x, me.y, s[0], s[1], 20000)) || null;
  }
  const rodIn = (w) => !!w.player && (G.has(w, "rod") || !!(root.Story && root.Story.fishMate(w)));   /* 함께 낚으러 온 사람이 빌려준 대로도 된다 */
  const canFish = (w) => rodIn(w) && !G.blockedReason(w) && !G.insideBuilding(w) && (!G.fight || G.fight.done) && w.player.energy >= 3;
  const reachOf = (w) => 5.6 + Math.min(2, Math.sqrt(G.ext(w).fishN || 0) * 0.25);
  /** 힘 0~1이 떨어지는 거리: 물이 시작되는 곳부터 팔이 닿는 데까지. 좁은 냇물에선 건너편 물가를 조금 넘기는 데까지가 힘껏이다 */
  function throwTo(w, pw) {
    const me = w.ppos, max = reachOf(w); let near = null, far = 0; for (let d = 0.4; d <= max; d += 0.2) if (wet(me.x + P.ux * d, me.y + P.uy * d)) { near = near ?? d; far = d; } else if (near !== null && d - far > 1) break;
    return near === null ? lerp(1, max, pw) : lerp(near + 0.25, Math.min(max, far + 0.45), pw);
  }
  const easeOf = (w) => 1 + Math.min(0.35, Math.sqrt(G.ext(w).fishN || 0) * 0.04);   /* 낚아 본 만큼 여유가 는다 */
  const splash = (x, y, n, k = 1) => { for (let i = 0; i < n; i++) drops.push({ x: x + rnd(-0.12, 0.12), y, z: 0, vx: rnd(-1.4, 1.4) * k, vy: rnd(-0.5, 0.5) * k, vz: rnd(1.6, 4.2) * k, t: 1, c: i % 3 ? "#d8f0fa" : "#8cc4e0" }); rings.push({ x, y, t: 0, r: 0.35 + 0.35 * k }); };
  const go = (ph) => { P.ph = ph; P.t = 0; };
  function aimAt(w, x, y) { const me = w.ppos, L = Math.hypot(x - me.x, y - me.y); if (L > 0.3) { P.ux = (x - me.x) / L; P.uy = (y - me.y) / L; } P.dir = Math.abs(P.ux) > Math.abs(P.uy) * 0.55 ? (P.ux < 0 ? "left" : "right") : P.uy < 0 ? "up" : "down"; G.ext(w).facing = P.dir; }
  /** 누르기 · 떼기. 놀이가 받았으면 true */
  function press(w, down, x, y) {
    if (P && P.kind === "stay") { if (down && P.t > 0.5 && !P.S.work) rise(w); return true; }   /* 맡긴 일은 글쇠로 끊기지 않는다: 걸어 나가면 그만둔다 */
    if (P && P.X) { if (!down && !P.hold) return false; P.hold = !!down; P.X.press(P, w, !!down); return true; }
    if (P && P.F) return pressFair(w, down); if (P && P.kind === "build") return pressBuild(w, down);
    if (!down) { if (!P || !P.hold) return false; P.hold = false; if (P.ph === "charge") { if (P.t < 0.2) P.pw = 0.5; cast(w); } return true; }   /* 톡 누르면 알맞게 던진다: 발밑에 떨어져 헛일이 되지 않게 */
    if (!P) {
      if (!canFish(w) || x === undefined || bankTo(w, x, y) === null) return false;
      P = { kind: "fish", ph: "charge", t: 0, pw: 0, hold: true, lift: 0.5, ux: 1, uy: 0 }; aimAt(w, x, y); return true;
    }
    P.hold = true;
    if (P.ph === "ready") { if (!canFish(w)) { stop(); return true; } if (x !== undefined) aimAt(w, x, y); go("charge"); P.pw = 0; return true; }
    if (P.ph === "wait") {
      if (P.bite > 0) hook(w);
      else { const f = P.f; if (f && Math.hypot(f.x - P.x, f.y - P.y) < 0.8) flee(f, P.x, P.y); P.f = null; back(); }
    } else if (P.ph === "thrash") { if (P.calm > 0) land(w); else { P.T += 0.4; P.S = Math.min(1, P.S + 0.3); bolt(w); jolt(0.35); } }
    return true;
  }
  /** 던지지 않고 물가에 대를 들고 서기 */
  function ready(w, x, y) { if (P || !canFish(w) || bankTo(w, x, y) === null) return false; P = { kind: "fish", ph: "ready", t: 0, pw: 0, hold: false, lift: 0.5, ux: 1, uy: 0 }; aimAt(w, x, y); return true; }
  function cast(w) {
    const d = throwTo(w, P.pw), me = w.ppos; w.player.energy = Math.max(0, w.player.energy - 1.2);
    P.x0 = me.x; P.y0 = me.y; P.x = me.x + P.ux * d; P.y = me.y + P.uy * d; P.dur = 0.3 + d * 0.07; P.casts = (P.casts || 0) + 1; go("fly"); snd("cast", P.pw);
  }
  const back = () => { P.f = null; P.bx = P.x; P.by = P.y; go("back"); snd("reel", 0.6); };
  function hook(w) {
    const f = P.f; P.q = clamp(P.bite / P.win, 0, 1); P.S = P.S0 = f.lord ? 1.6 : clamp(0.35 + f.pull * 0.8, 0.35, 1); P.T = 0.45; P.mode = "tire"; P.modeT = 0.5; P.over = 0; P.slack = 0; f.h = Math.atan2(f.y - w.ppos.y, f.x - w.ppos.x); f.a = 1; f.z = 0;
    splash(f.x, f.y, 12, 1); G.hitStop = 0.07; jolt(0.3); snd("hook"); go("fight");
  }
  /** 달아난다: 줄이 확 당겨지고, 나에게서 먼 쪽으로 비껴 내닫는다 */
  function bolt(w, mode = "run") { const f = P.f; P.mode = mode; P.modeT = mode === "leap" ? 0.8 : rnd(0.6, 1.1) + f.pull * 0.7; f.h = Math.atan2(f.y - w.ppos.y, f.x - w.ppos.x) + (R() < 0.5 ? -1 : 1) * rnd(0.3, 1.2); go("fight"); if (mode === "run") { P.T += 0.06 + 0.2 * f.pull; splash(f.x, f.y, 5, 0.7); snd("drag"); jolt(0.12); } else if (mode === "leap") { splash(f.x, f.y, 12, 1.1); snd("leap"); } }
  function lost(w, how) { const f = P.f; if (f) { f.z = 0; flee(f, w.ppos.x, w.ppos.y); } if (how === "snap") { snd("snap"); jolt(0.5); P.snapX = f.x; P.snapY = f.y; P.f = null; go("snap"); } else { snd("plop"); back(); } P.hold = false; }
  function land(w) { const f = P.f; f.z = 0; splash(f.x, f.y, 14, 1.1); snd("lift"); G.hitStop = 0.05; P.bx = f.x; P.by = f.y; shoal = shoal.filter((q) => q !== f); P.hold = false; go("up"); }
  function caught(w) {
    const f = P.f, e = G.ext(w), p = w.player, B = (e.fishBest = e.fishBest || {}), best = f.cm > (B[f.id] || 0), n = f.lord ? 4 : (f.cm - f.F.cm[0]) / (f.F.cm[1] - f.F.cm[0]) > 0.75 ? 2 : 1, town = nearTown(f.x, f.y);
    e.fishN = (e.fishN || 0) + 1; if (best) B[f.id] = f.cm; P.best = best && e.fishN > 1; G.give(w, f.id, n, "물가에서 낚시"); G.popups.pop();   /* 들어 올린 물고기가 곧 그림이다: 줍기 그림은 겹쳐 띄우지 않는다 */
    p.energy = Math.max(0, p.energy - 1.5 - f.pull * 3); A.lift(p, 0.04); A.hobby(p, "river");
    if (!e.fishDay || e.fishDay.d !== w.day) e.fishDay = { d: w.day, cm: 0, n: 0 }; e.fishDay.n++; if (f.cm > e.fishDay.cm) Object.assign(e.fishDay, { cm: f.cm, id: f.id, town });
    if (f.lord) { (e.fishLord = e.fishLord || {})[town] = f.cm; const nm = lordOf(w, town).name; p.fame = (p.fame || 0) + 3; w.record("fish_lord", `${A.jo(p.name, "이/가")} ${w.towns[town].name} 물에서 ${f.cm}cm짜리 ‘${nm}’${A.jo(nm, "을/를").slice(nm.length)} 낚았다`, { actor: p.id, town, imp: 3 }); }
    if (root.Story && root.Story.onCatch) root.Story.onCatch(w, { id: f.id, cm: f.cm, town });
    snd("got", f.lord ? 2 : 1);
  }
  const free = () => !!P && (P.ph === "carry" || !!(P.X && P.X.free && P.X.free(P)));   /* 걸어 다니며 하는 때 */
  /** 손으로 하는 일 한 판 (handwork.js). X: press · step · pose · draw · gauge · word, 있으면 free · stay · held · quit */
  function begin(w, X, o) { const was = P; if (P && !(P.X && P.ph === "carry")) stop(); P = { kind: "hand", X, w, ph: "stand", t: 0, hold: false, dir: G.ext(w).facing, wob: 0, wv: 0, ...o }; if (was && was.made) P.made = was.made; G.ext(w).facing = P.dir; return P; }
  const stop = () => { if (P && P.kind === "stay") return rise(P.w); if (P && P.X) { const q = P; P = null; if (q.X.quit) q.X.quit(q, q.w); return; } if (P && P.F) { P.F.seat = null; if (P.on && !P.over && G.fairOpen(P.w, P.F)) finishFair(P.w); } P = null; };
  /** 걸어서 자리를 뜨면 거둔다. 걷는 것을 막는 때(던지는 중 · 버티는 중)면 true */
  function walkOff() { if (!P) return false; if (P.kind === "stay") { rise(P.w); return false; } if (P.X) { if (free()) return false; if (P.X.stay && P.X.stay(P)) return true; stop(); return false; } if (P.kind === "build") { if (P.n > 0) go("carry"); else P = null; return false; } if (P.F) { if (P.over || !P.on) { stop(); return false; } return true; } if (["ready", "wait", "back", "snap"].includes(P.ph)) { P = null; return false; } return true; }

  function stepFish(w, dt, inp) {
    const me = w.ppos, f = P.f; P.t += dt;
    if (P.ph === "charge") { if (inp) aimAt(w, inp.x ?? me.x + inp.dx, inp.y ?? me.y + inp.dy); const k = (P.t % 2.3) / 1.15, u = k < 1 ? k : 2 - k; P.pw = u * u * (3 - 2 * u); P.tk = (P.tk || 0) + dt; if (P.tk > 0.11) { P.tk = 0; snd("tick", P.pw); } return; }
    if (P.ph === "fly") {
      if (P.t < P.dur) return;
      if (!wet(P.x, P.y)) { snd("thud"); P.dry = true; go("wait"); return; }
      P.dry = false; splash(P.x, P.y, 6, 0.7); snd("plop"); go("wait"); P.dip = 0.7; P.bite = 0; P.f = null; P.look = 0.35;
      for (const q of shoal) if (Math.hypot(q.x - P.x, q.y - P.y) < 0.45) flee(q, P.x, P.y);   /* 머리 위에 떨어뜨리면 놀란다 */
      return;
    }
    if (P.ph === "wait") {
      if (P.dry) { if (P.t > 0.5) { P.dry = false; back(); } return; }
      P.dip = Math.max(P.bite > 0 ? 1 : 0, P.dip - dt * 3);
      if (!f) { P.look -= dt; if (P.look <= 0) { P.look = 0.5; const q = shoal.filter((s) => s.scare <= 0 && !s.out && s.a > 0.5).map((s) => [Math.hypot(s.x - P.x, s.y - P.y), s]).sort((a, b) => a[0] - b[0])[0]; if (q && q[0] < 2.7 && R() < 0.75) { P.f = q[1]; P.nib = q[1].F.nib + (R() < 0.4 ? 1 : 0); P.next = 0; } } return; }
      const dx = P.x - f.x, dy = P.y - f.y, L = Math.hypot(dx, dy);
      if (P.bite > 0) { P.bite -= dt; if (P.bite <= 0) { flee(f, P.x, P.y); P.f = null; P.look = 2; P.dip = 0; } return; }
      f.h += Math.atan2(Math.sin(Math.atan2(dy, dx) - f.h), Math.cos(Math.atan2(dy, dx) - f.h)) * Math.min(1, dt * 4);
      const gap = 0.2 + lenOf(f.cm) * 0.5; f.sp = L > gap + 0.05 ? clamp(L * 0.8, 0.25, 1.1) : 0.06; if (L > gap + 0.04) { f.x += dx / L * Math.min(L - gap, f.sp * dt); f.y += dy / L * Math.min(L - gap, f.sp * dt); P.next = now + rnd(0.4, 1); }
      else if (now > P.next) {
        if (P.nib > 0) { P.nib--; P.dip = 0.4; rings.push({ x: P.x, y: P.y, t: 0, r: 0.3 }); snd("nib"); P.next = now + rnd(0.45, 1.3); }
        else { P.win = P.bite = f.F.win * easeOf(w); P.dip = 1; splash(P.x, P.y, 7, 0.8); snd("bite"); jolt(0.16); }
      }
      return;
    }
    if (P.ph === "fight" && f) {
      const k = f.pull, away = Math.atan2(f.y - me.y, f.x - me.x), d = Math.hypot(f.x - me.x, f.y - me.y), tired = P.S < 0.3, reel = P.hold; P.modeT -= dt;
      /* 달아나는 반대쪽으로 대를 눕히면(커서 · 방향키) 더 빨리 지친다 */
      const cr = Math.cos(away) * Math.sin(f.h) - Math.sin(away) * Math.cos(f.h); P.lay = P.mode === "run" && Math.abs(cr) > 0.25 ? -Math.sign(cr) : 0;
      let side = 0; if (inp && (inp.x !== undefined || inp.dx || inp.dy)) { let ix = inp.dx || 0, iy = inp.dy || 0; if (!ix && !iy && inp.x !== undefined) { ix = inp.x - me.x; iy = inp.y - me.y; } const L = Math.hypot(ix, iy) || 1, ci = Math.cos(away) * iy / L - Math.sin(away) * ix / L; side = clamp(-cr * ci * 2, -1, 1); P.sway = lerp(P.sway || 0, ci, Math.min(1, dt * 7)); } else P.sway = (P.sway || 0) * (1 - Math.min(1, dt * 4)); P.side = side;
      if (P.modeT <= 0) { if (P.mode !== "tire") { P.mode = "tire"; P.modeT = rnd(0.9, 1.7) + (1 - clamp(P.S, 0, 1)) * 1.2; } else { const M = Object.entries(f.F.moves), sum = M.reduce((a, [, v]) => a + v, 0); let r = R() * sum; bolt(w, (M.find(([, v]) => (r -= v) <= 0) || M[0])[0]); if (tired) P.modeT *= 0.5; } }
      f.z = 0;
      if (P.mode === "tire") { P.T += dt * (reel ? 0.3 + k * 0.24 : -0.55); f.sp = 0.3; if (reel) { f.h = away + Math.PI + Math.sin(now * 5) * 0.5; pullIn(f, me, dt * (tired ? 1.5 : 1.05 - k * 0.45)); } else { f.h += Math.sin(now * 2) * dt; drift(f, 0.2 * dt); } }
      else if (P.mode === "run") { const t = tired ? 0.5 : 1; P.T += dt * (reel ? (0.75 + k * 0.8) * t : P.T > 0.32 + k * 0.25 ? -0.75 : 0.5); f.sp = 2.2; if (d < 9) drift(f, (reel ? 0.35 : 1.1 + k * 1.3) * t * dt); else P.T += dt * 0.5; if (R() < dt * 12) splash(f.x, f.y, 2, 0.5); }
      else if (P.mode === "leap") { P.T += dt * (reel ? 1.6 : -0.5); const u = clamp(1 - P.modeT / 0.8, 0, 1); f.z = Math.sin(Math.PI * u) * 1.1; if (u < 0.95) drift(f, 0.7 * dt); if (u > 0.93 && !P.fell) { P.fell = true; splash(f.x, f.y, 14, 1.2); snd("plop"); } if (u < 0.5) P.fell = false; }
      else { P.T += dt * (reel ? 0.95 : -0.6); f.sp = 0; f.deep = 1; P.S = Math.min(1, P.S + dt * 0.03); }   /* 바닥에 버틴다: 감아도 안 움직인다 */
      if (P.mode !== "dig") f.deep = Math.max(0, (f.deep || 0) - dt * 3);
      P.T = clamp(P.T, 0, 1.12); const inn = P.T > 0.28 && P.T < 0.82; P.S = Math.max(0, P.S - dt * (0.27 - k * 0.17) * (inn ? 1 : 0.3) * (1 + Math.max(0, side) * 0.8) * easeOf(w));
      P.over = P.T >= 1 ? P.over + dt : Math.max(0, P.over - dt * 2); P.slack = P.T <= 0.03 ? P.slack + dt : 0;
      P.tk = (P.tk || 0) + dt; if (P.tk > (P.mode === "run" && !reel ? 0.05 : 0.085)) { P.tk = 0; if (P.mode === "run" && !reel) snd("drag2", P.T); else if (reel) snd("reel", P.T); }
      if (P.T > 0.82) { G.trauma = Math.max(G.trauma || 0, (P.T - 0.8) * 1.4); if (R() < dt * 8) snd("creak", P.T); }
      if (P.over > 0.32 * easeOf(w)) return lost(w, "snap"); if (P.slack > 1.4) return lost(w, "off");
      if (P.near) { if (tired) { if (f.cm < 34) land(w); else { go("thrash"); P.calm = 0; P.beat = rnd(0.5, 0.9); P.turns = 0; } } else if (P.mode === "tire") bolt(w, "run"); P.near = false; }
      return;
    }
    if (P.ph === "thrash") {   /* 물가의 큰 놈: 첨벙대다 잠깐 힘이 빠질 때 당겨 올린다 */
      P.beat -= dt; if (P.calm > 0) P.calm -= dt; else if (R() < dt * 16) { splash(f.x, f.y, 3, 0.8); snd("slap"); } f.h += (P.calm > 0 ? 0 : Math.sin(now * 38)) * dt * 9;
      if (P.beat <= 0) { if (P.calm > 0 || P.beat < -9) { P.calm = 0; P.beat = rnd(0.45, 0.9); if (++P.turns > 5) { P.S = Math.max(P.S, 0.35); bolt(w); } } else { P.calm = P.beat = P.win = rnd(0.5, 0.75) * easeOf(w); } }
      return;
    }
    if (P.ph === "up" && P.t > 0.42) { caught(w); go("got"); return; }
    if (P.ph === "got" && P.t > 1.5) { P.f = null; go("ready"); return; }
    if (P.ph === "back" && P.t > 0.4) { go("ready"); return; }
    if (P.ph === "snap" && P.t > 0.8) { go("ready"); return; }
    if (P.ph === "ready" && P.t > 6) stop();
  }
  /** 감아들인다: 물길을 따라 나에게 온다. 코앞이거나 더 올 물이 없으면 물가에 닿은 것 */
  function pullIn(f, me, step) {
    const L = Math.hypot(me.x - f.x, me.y - f.y), ux = (me.x - f.x) / L, uy = (me.y - f.y) / L; if (L < 1.15) { P.near = true; return; }
    for (const o of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(o), s = Math.sin(o), x = f.x + (ux * c - uy * s) * step, y = f.y + (ux * s + uy * c) * step; if (swim(x, y, 0.12)) { f.x = x; f.y = y; return; } }
    if (L < 2.6) P.near = true; else { f.x += ux * step; f.y += uy * step; }   /* 다리나 모래톱에 걸리면 끌려 넘어온다 */
  }
  function step(w, dt, inp) {
    now += dt; stepShoal(w, dt); slide = clamp(slide + (P && P.kind === "stay" && P.S.table ? dt : -dt) / 0.45, 0, 1);
    for (const q of drops) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= (q.soft ? 5 : 13) * dt; if (q.soft && q.vz < -1.1) q.vz = -1.1; if (q.z < 0) q.t = 0; } drops = drops.filter((q) => q.t > 0); for (const q of rings) q.t += dt * 1.3; rings = rings.filter((q) => q.t < 1);
    if (dt > 0) G.handTick(w, dt);
    if (!P) return;
    if (G.blockedReason(w) || (G.fight && !G.fight.done) || !w.player.alive) return stop();
    if (P.kind === "stay") stepStay(w, dt); else if (P.X) { P.t += dt; P.X.step(P, w, dt, inp); } else if (P.F) stepFair(w, dt, inp); else if (P.kind === "build") stepBuild(w, dt); else stepFish(w, dt, inp);
  }

  // ================================================================ 공사 (자리 · 돈 · 진척은 game.js 공사 터, docs/TOWN_GROWTH.md 5)
  const BAND = (w) => 0.1 + Math.min(4, A.skillLv(w.player, "woodwork")) * 0.012, SWEET = 0.74;   /* 알맞은 힘: 솜씨가 늘수록 넓어진다 */
  const capOf = (w) => 3 + (A.skillLv(w.player, "woodwork") >= 3 ? 1 : 0);
  const siteNow = () => G.buildSites().find((s) => s.key === P.key);
  const sideTo = (w, x) => (x < w.ppos.x ? "left" : "right");
  /** 더미에 남은 토막 (내가 메고 있는 것은 뺀다) */
  const pileLeft = (w, key) => { const S = G.siteOf(w, key); return S ? Math.max(0, Math.ceil(S.left - S.have - 1e-6) - (P && P.kind === "build" && P.key === key ? P.n : 0)) : 0; };
  /** 더미("pile")나 짓는 곳("work")에 닿았다. 시작했으면 true, 아니면 까닭 */
  function site(w, s, what, hold) {
    if (!w.player || G.blockedReason(w) || (G.fight && !G.fight.done)) return "none";
    const S = G.siteOf(w, s.key); if (!S) return "none"; if (w.player.energy < 5) return "tired";
    if (P && (P.kind !== "build" || P.key !== s.key)) stop();
    const n = P ? P.n : 0, base = { kind: "build", key: s.key, stone: S.stone, t: 0, n, hold: !!hold, wob: 0, wv: 0, streak: 0 };
    if (what === "pile") { if (n >= capOf(w)) return "full"; if (!pileLeft(w, s.key)) return "empty"; P = { ...base, ph: "lift", dir: sideTo(w, s.pile[0] + 1) }; G.ext(w).facing = P.dir; return true; }
    if (!n && S.have < 0.01) return "bare";
    P = { ...base, ph: "stand", dir: sideTo(w, s.lot ? s.lot.x + s.lot.w / 2 : s.at[0] + 0.5) }; G.ext(w).facing = P.dir;
    if (n) { coin(w, G.siteHaul(w, s.key, w.player, n)); G.spend(w, 0, 0.8 * n); if (P) { P.n = 0; P.t = -0.15; } snd("thud"); jolt(0.12); dust(w.ppos.x + (base.dir === "left" ? -0.6 : 0.6), w.ppos.y, 6); }
    return true;
  }
  const dust = (x, y, n) => { for (let i = 0; i < n; i++) drops.push({ x: x + rnd(-0.3, 0.3), y: y + rnd(-0.05, 0.1), z: 0.02, vx: rnd(-1, 1), vy: rnd(-0.2, 0.2), vz: rnd(0.5, 1.5), t: 1, soft: true, c: i % 2 ? "#d8c49a" : "#b89c6c" }); };
  const chips = (x, y, z, n, stone) => { for (let i = 0; i < n; i++) drops.push({ x, y, z, vx: rnd(-1.8, 1.8), vy: rnd(-0.3, 0.3), vz: rnd(1, 3.2), t: 1, c: stone ? (i % 2 ? "#b9b5ac" : "#77747a") : i % 3 ? "#e0b070" : "#fff0c0" }); };
  /** 쌓이는 품삯: 한 닢어치 일할 때마다 동전이 떠오른다. 받는 곳은 길드(마을 공사)나 맡은 목수다 */
  function coin(w, v) { if (!(v > 0)) return; const e = G.ext(w), a = e.wageBit || 0; if (P) P.made = (P.made || 0) + v; e.wageBit = (a + v) % 1; if (a + v >= 1) { G.popups.push({ kind: "item", id: "old_coin", n: 1, x: w.ppos.x, y: w.ppos.y - 0.6, t: 0.7, max: 0.7 }); snd("coin"); } }
  function pressBuild(w, down) {
    if (!down) { if (!P.hold) return false; P.hold = false; if (P.ph === "raise") swing(); return true; }
    P.hold = true;
    if (P.ph === "stand" && !P.stone && P.t > 0) raise(w);
    else if (P.ph === "slide") { const o = Math.abs(P.sx), k = 1 + 0.15 * Math.min(4, A.skillLv(w.player, "woodwork")); P.q = o < 0.12 * k ? 1.35 : o < 0.32 * k ? 1.12 : o < 0.6 ? 0.85 : 0.6; go("drop"); }
    return true;
  }
  function raise(w) { const S = G.siteOf(w, P.key); if (!S || S.have < 0.01) { P.bare = 0.6; if (!S) P = null; return; } if (!P.nail) P.nail = { d: 0, q: 0, n: 0 }; go("raise"); P.pw = 0; }
  function swing() { if (P.pw < 0.12) { go("stand"); return; } go("hit"); P.done = false; snd("cast", 0.1); }
  /** 한 토막을 다 지었다 */
  function piece(w, q) {
    const key = P.key, s = siteNow(), p = w.player; P.fly = { t: 0, x: w.ppos.x + (P.dir === "left" ? -1 : 1) * 0.95, y: w.ppos.y, to: s ? [s.at[0] + 0.5, s.at[1] + 0.6] : null }; P.nail = null; P.streak = q > 1.05 ? P.streak + 1 : 0;
    coin(w, G.siteBuild(w, key, p, Math.min(1, G.siteOf(w, key).left), q)); A.addXp(p, "woodwork", 0.2 * A.knack(p, "woodwork")); G.spend(w, 2, 1.8); if (!P) return;
    if (!G.siteOf(w, key)) { snd("got", 1); go("done"); } else go("stand");
  }
  /** 멘 짐은 몸보다 늦게 따라온다: 홱 돌거나 뛰면 기운다. 하나 떨어졌으면 그쪽(±1), 아니면 0. heft는 짐의 흔들림(무거울수록 크다) */
  function sway(w, dt, heft = 1, min = 2) {
    const me = w.ppos, n = P.n * heft, vx = P.px === undefined ? 0 : (me.x - P.px) / Math.max(dt, 1e-3), vy = P.py === undefined ? 0 : (me.y - P.py) / Math.max(dt, 1e-3), v = Math.hypot(vx, vy); P.px = me.x; P.py = me.y; if (v > 12) return 0;
    const ax = clamp(vx - (P.vx || 0), -5, 5), ay = clamp(vy - (P.vy || 0), -5, 5), run = v > 4.2 * Math.max(0.5, 1 - 0.13 * P.n) * 1.08; P.vx = vx; P.vy = vy;
    P.wv += -(ax + ay * 0.6) * 0.42 * n - P.wob * 60 * dt - P.wv * 3.4 * dt + (run ? rnd(-1, 1) * 34 * dt * n : v > 0.3 ? Math.sin(now * 9) * 3.4 * dt : 0); P.wob = clamp(P.wob + P.wv * dt, -1.3, 1.3);
    if (Math.abs(P.wob) <= 1.05 || P.n < min) return 0;
    const d = Math.sign(P.wob); P.wob *= 0.3; P.wv = 0; snd("thud"); jolt(0.2); dust(me.x + d * 0.6, me.y, 6); return d;
  }
  function stepBuild(w, dt) {
    const S = G.siteOf(w, P.key), me = w.ppos; P.t += dt; if (P.fly && (P.fly.t += dt * 2.6) > 1) { if (P.fly.to) dust(P.fly.to[0], P.fly.to[1], 4); P.fly = null; } P.bare = Math.max(0, (P.bare || 0) - dt);
    if (P.ph === "done") { if (P.t > 1.3) P = null; return; }
    if (!S || w.player.energy < 1) return stop();
    if (P.ph === "lift") {
      if (P.t < 0.4) return; P.n++; P.t = 0; snd("knock", P.n * 0.12); jolt(0.05); if (P.stone) dust(me.x + (P.dir === "left" ? -0.6 : 0.6), me.y, 2);
      if (!P.hold || P.n >= capOf(w) || !pileLeft(w, P.key)) { P.hold = false; go("carry"); } return;
    }
    if (P.ph === "carry") { const d = sway(w, dt); if (d) { P.n--; P.fell = { t: 0, x: me.x + d * 0.5, y: me.y, d }; } if (P.fell && (P.fell.t += dt) > 1.2) P.fell = null; return; }
    if (P.ph === "stand") { const s = siteNow(); if (s && !s.lot && Math.hypot(s.at[0] + 0.5 - me.x, s.at[1] + 0.5 - me.y) > 3.5) { P = null; return; }   /* 방벽이 저만치 나아갔으면 따라가서 짓는다 */
      if (P.stone && P.t > 0.16) { if (S.have < 0.01) { P = null; return; } go("slide"); P.w = rnd(3.4, 5.2) + Math.min(1.6, P.streak * 0.2); P.sx = 1; return; } if (P.hold && !P.stone && P.t > 0.05) raise(w); else if (!P.stone && S.have < 0.01 && !P.hold && P.t > 0.7) P = null; return; }
    if (P.ph === "raise") { P.pw = Math.min(1, P.t / 0.95); P.tk = (P.tk || 0) + dt; if (P.tk > 0.1) { P.tk = 0; snd("tick", P.pw); } if (P.t > 1.35) { P.hold = false; swing(); } return; }
    if (P.ph === "hit") {
      if (!P.done && P.t > 0.07) {
        P.done = true; const o = P.pw - SWEET, b = BAND(w), good = Math.abs(o) <= b, N = P.nail, x = me.x + (P.dir === "left" ? -1 : 1) * 0.95;
        N.n++; N.q += good ? 1.35 - 0.2 * Math.abs(o) / b : o < 0 ? 0.95 : 0.65; N.d += good ? 0.52 : o < 0 ? 0.42 * P.pw / SWEET : 0.34; N.bent = !good && o > 0 ? 1 : good ? 0 : N.bent;
        snd("knock", good ? 0.45 + Math.min(0.5, P.streak * 0.07) : 0.1); jolt(good ? 0.16 : 0.07); chips(x, me.y, 0.55, good ? 6 : 3, false); if (good) G.hitStop = 0.03;
      }
      if (P.t > 0.24) { if (P.nail.d >= 1) piece(w, clamp(P.nail.q / P.nail.n, 0.6, 1.35)); else go("stand"); } return;
    }
    if (P.ph === "slide") { P.sx = Math.sin(P.t * P.w + 1.57); return; }
    if (P.ph === "drop" && P.t > 0.16) { if (!P.done2) { P.done2 = true; const good = P.q > 1; snd(good ? "slam" : "thud"); jolt(good ? 0.22 : 0.1); chips(me.x + (P.dir === "left" ? -1 : 1) * 0.95, me.y, 0.15, good ? 4 : 8, true); if (P.q > 1.3) G.hitStop = 0.04; } if (P.t > 0.42) { P.done2 = false; piece(w, P.q); } }
  }

  // ================================================================ 함께 보내는 시간 (규칙은 game.js stayFor)
  /* 앉거나 무릎을 꿇고 있는 동안 세계가 빠르게 흐른다. 움직이거나 단추를 누르면 일어나고, 머문 만큼만 남는다 */
  const MIN = (w) => w.day * 1440 + w.clock, REAL = (S) => clamp(3.5 + S.mins / 16, 4, 11), side = (d) => (d === "left" ? -1 : 1);
  let slide = 0;   /* 남의 집 탁자를 당겨 놓은 정도 */
  const sits = (act) => act === "sit" || act === "sip", beat = (t, T, a, b, k = 0.5) => ({ held: "hand", prop: null, pose: t % T < T * k ? a : b });
  const poseOf = (act, t) => (act && act.task ? { work: true, task: act.task } : act === "sit" ? beat(t, 4, "sit0", "sit0") : act === "sip" ? beat(t, 2.8, "sit1", "sit0", 0.3) : act === "kneel" ? beat(t, 4, "kneel0", "kneel1") : act === "cheer" ? beat(t, 1.6, "raise1", "raise0") : act === "talk" ? beat(t, 2.4, "wave0", 0, 0.45) : act === "toast" ? beat(t, 2.8, "raise0", 0, 0.35) : act === "bless" ? beat(t, 2.6, "raise0", "pray0") : act === "fit" ? beat(t, 2.6, "raise0", "crouch1") : { held: "hand", pose: 0 });
  /** 자리에 앉는다. 못 하면 까닭 */
  function stay(w, S) {
    if (!w.player || G.blockedReason(w) || (G.fight && !G.fight.done)) return "";
    stop(); const no = S.pay && S.pay(); if (no) return no; if (S.pay) snd("coin");
    const at = S.me, face = G.ext(w).facing, dir = at ? at.dir : face === "left" ? "left" : "right"; if (!S.table && !(at && at.seat !== undefined)) for (const q of ["act", "mateAct"]) if (sits(S[q])) S[q] = S[q] === "sip" ? "toast" : "talk";   /* 앉을 데가 없으면 서서 */
    P = { kind: "stay", ph: "in", w, S, t: 0, dir, x0: w.ppos.x, y0: w.ppos.y, x: at ? at.x + (sits(S.act) ? 0.06 * side(dir) : 0) : w.ppos.x, y: at ? at.y + (sits(S.act) ? 0.29 : 0) : w.ppos.y, met: false }; G.ext(w).facing = dir; return "";
  }
  function rise(w) { const S = P.S; P = null; G.stayEnd(w, S); if (S.after) S.after(S.f); }
  function stepStay(w, dt) {
    const S = P.S, me = w.ppos, q = clamp((P.t += dt) / 0.22, 0, 1), k = S.mate != null ? G.walkers.get(S.mate) : null;
    if (P.px !== undefined && Math.hypot(me.x - P.px, me.y - P.py) > 0.4) return rise(w);   /* 배웅받거나 떠밀렸다 */
    if (S.mate != null && (!k || Math.hypot(k.x - me.x, k.y - me.y) > 9)) return rise(w);
    me.x = P.px = lerp(P.x0, P.x, q); me.y = P.py = lerp(P.y0, P.y, q); if (S.me && S.me.seat !== undefined) G.takeSeat(w, G.MAP.buildings[S.b], S.me.seat, w.player.id);
    if (!P.met) {
      const T = S.with, d = k && T ? Math.hypot(T.x - k.x, T.y - k.y) : 0, sp = 2.2 * dt; if (d > sp) { k.dir = Math.abs(T.x - k.x) > Math.abs(T.y - k.y) ? (T.x < k.x ? "left" : "right") : T.y < k.y ? "up" : "down"; k.x += (T.x - k.x) / d * sp; k.y += (T.y - k.y) / d * sp; } else if (d) { k.x = T.x; k.y = T.y; }
      if (q >= 1 && d <= sp) { P.met = true; P.from = MIN(w); } return;
    }
    for (const v of G.walkers.values()) if (v.sayT > 0) v.sayT += dt * 2;   /* 둘레는 세 배로 움직여도 말은 읽을 만큼 떠 있다 */
    G.stayOn(w, S, (MIN(w) - P.from) / S.mins); if (P && P.S === S && S.f >= 1) rise(w);
  }
  /** 마주 앉은 상대 · 걸상에 앉은 손님 · 무릎 꿇고 기도하는 사람의 몸짓 (render.js) */
  function posed(w, n, k) {
    const mine = P && P.kind === "stay" && P.S.mate === n.id, S = mine && P.S, off = (o, d) => ({ ...o, dir: d, ox: 0.06 * side(d), oy: 0.29 });
    if (mine) { if (!P.met) return null; const d = S.with ? S.with.dir : k.dir, o = poseOf(S.mateAct, now + n.id); return sits(S.mateAct) ? off(o, d) : { ...o, dir: d, ox: 0, oy: 0 }; }
    if (P && P.X && P.X.mate && (P.mate === n.id || (P.mates || []).includes(n.id))) { const o = P.X.mate(P, n.id); return o ? { held: "hand", prop: null, pose: 0, ox: 0, oy: 0, ...o, dir: k.dir } : null; }   /* 나와 나란히 일하는 사람 (making.js) */
    if (!k.inside || k.work) return null; const d = G.seatOf(k), act = n.life && n.life.act; if (d) return off(poseOf(act === "meal" ? "sip" : "sit", now + n.id), d);
    return act === "pray" && G.MAP.buildings[k.bd] && G.MAP.buildings[k.bd].kind === "temple" ? { ...poseOf("kneel", now + n.id), dir: k.x < G.MAP.buildings[k.bd].x + 3 ? "right" : "left", ox: 0, oy: 0 } : null;
  }
  /** 남의 집 탁자와 걸상: 함께 앉을 때 방 가운데로 당겨 놓는다 (칸) */
  function shift(bd, f) { if (!slide || bd.kind !== "house") return 0; const q = slide * slide * (3 - 2 * slide); return f.type === "table" ? -q : f.type === "stool" ? (f.ox < 0 ? -1.86 : -0.14) * q : 0; }

  // ================================================================ 잔칫날 겨루기 (자리는 game.js fairs, 나서는 사람과 상금은 engine feastRivals · settleGame)
  /* 활쏘기: 누르고 있으면 시위가 차오르고, 떼면 날아간다. 오래 당기면 팔이 떨린다. 화살 셋.
   * 팔씨름: 누르면 밀고 떼면 숨을 고른다. 상대가 휘청일 때 몰아붙이고, 용을 쓰려 할 때 맞받아 누르면 되친다. 셋을 차례로 이긴다.
   * 연주: 흘러오는 음이 손에 닿을 때 누르고, 긴 음은 누르고 있는다. 이어질수록 듣는 사람들이 들썩인다.
   * 요리 · 큰 고기: 만들어 온 것과 오늘 낚은 것을 상에 올린다 */
  const ROUND = 25, LEAD = 1.7;
  const canFair = (w, F) => G.fairOpen(w, F) && !G.blockedReason(w) && A.isAdult(w.player);
  /** 상에 올릴 음식: 손에 든 것, 아니면 가방에서 가장 값진 요리 */
  const dishOf = (w) => { const e = G.ext(w), hot = (e.hot || [])[e.sel || 0], all = Object.keys(e.inv).filter((id) => e.inv[id] > 0 && ITEMS[id] && ITEMS[id].food && !ITEMS[id].fish); return all.includes(hot) ? hot : all.sort((a, b) => (ITEMS[b].price || ITEMS[b].sell || 0) - (ITEMS[a].price || ITEMS[a].sell || 0))[0] || null; };
  const dayFish = (w, town) => { const f = G.ext(w).fishDay; return f && f.d === w.day && f.cm > 0 && f.town === town ? f : null; };
  /** 그 자리에 섰다. 시작했으면 true, 내놓을 것이 없으면 "dish" · "fish", 팔씨름 상대가 아직 안 왔으면 "none" */
  function fairStart(w, F) {
    if (P || !canFair(w, F)) return false;
    const e = G.ext(w), base = { kind: F.kind, F, w, t: 0, hold: false, ph: "stand", dir: F.kind === "bow" || F.kind === "arm" ? "right" : F.kind === "song" ? "down" : "up", ux: 1, uy: 0 };
    if (F.kind === "cook") { const id = dishOf(w); if (!id) return "dish"; P = { ...base, ph: "taste", id, on: true }; G.take(w, id, 1); snd("thud"); }
    else if (F.kind === "fish") { const f = dayFish(w, F.town); if (!f) return "fish"; P = { ...base, ph: "taste", fish: { id: f.id, cm: f.cm }, on: true }; snd("slap"); }
    else if (F.kind === "bow") P = { ...base, hits: [], pull: 0, ax: 0, ay: 0, bx: 0, by: 0 };
    else if (F.kind === "arm") { const here = F.rivals.filter(([id]) => { const k = G.walkers.get(id); return k && Math.hypot(k.x - F.x, k.y - F.y) < 8; }); if (!here.length) return "none"; P = { ...base, beat: 0, lean: 0, grip: 1, line: here }; seatFoe(w); }   /* 자리에 와 있는 사람하고만 겨룬다 */
    else if (F.kind === "song") P = { ...base, notes: score(w, F), tip: (e.fairTip || {}).song ? 1.25 : 1, combo: 0, got: 0, beat: 0 };
    w.ppos.x = F.me[0] + 0.5; w.ppos.y = F.me[1] + 0.5; e.facing = P.dir; return true;
  }
  function pressFair(w, down) {
    if (!down) { if (!P.hold) return false; P.hold = false; if (P.kind === "bow" && P.ph === "draw") loose(w); if (P.kind === "song") letGo(); return true; }
    P.hold = true;
    if (P.kind === "bow" && P.ph === "stand" && P.hits.length < 3) { P.ph = "draw"; P.t = 0; P.on = true; snd("creak", 0.2); }
    else if (P.kind === "arm" && P.ph === "push") { if (P.mode === "surge" && P.modeT > P.surge - 0.26) { P.lean += 0.2; P.mode = "slip"; P.modeT = 0.8; snd("slap"); jolt(0.2); } }
    else if (P.kind === "song") { if (P.ph === "stand") { P.ph = "play"; P.t = 0; P.on = true; snd("pluck", 262); } else if (P.ph === "play") pluck(); }
    return true;
  }
  function stepFair(w, dt, inp) {
    P.t += dt; const F = P.F;
    if (P.over) { if (P.t > 2.6) stop(); return; }
    if (P.kind === "bow") stepBow(w, dt, inp); else if (P.kind === "arm") stepArm(w, dt); else if (P.kind === "song") stepSong(w, dt); else if (P.t > 2.4) finishFair(w);
    if (P && !P.over && !G.fairOpen(w, F)) stop();
  }
  // ---- 활쏘기: 과녁 한가운데서 벗어난 만큼(세상 자 16 = 한 칸). 고리 반지름은 과녁 그림과 같다
  const RINGS = [[2, 10], [3.75, 8], [5.25, 6], [6.75, 4], [8.3, 2]];
  function stepBow(w, dt, inp) {
    if (P.ph === "draw") {
      P.pull = Math.min(1, P.t / 0.85); const over = Math.max(0, P.t - 1.9), tip = (G.ext(w).fairTip || {}).bow ? 0.8 : 1, amp = (11.5 * (1 - 0.56 * P.pull) + Math.min(9, over * over * 4)) * tip * (w.weather && w.weather.kind === "폭풍" ? 1.4 : 1);
      if (inp) { const mx = inp.dx !== undefined ? P.bx + inp.dx * 26 * dt : (inp.x - F0().x) * 16, my = inp.dx !== undefined ? P.by + inp.dy * 26 * dt : (inp.y - F0().y) * 16; P.bx += (clamp(mx, -11, 11) - P.bx) * Math.min(1, dt * 5); P.by += (clamp(my, -11, 11) - P.by) * Math.min(1, dt * 5); }
      P.ax = P.bx + Math.sin(now * 2.1) * amp * 0.8 + Math.sin(now * 5.3) * amp * 0.25; P.ay = P.by + Math.cos(now * 2.7) * amp * 0.7 + Math.sin(now * 6.1) * amp * 0.22;
      P.tk = (P.tk || 0) + dt; if (P.pull < 1 && P.tk > 0.12) { P.tk = 0; snd("creak", P.pull * 0.6); }
    } else if (P.ph === "loose" && P.t > 0.26) {
      const h = P.shot, d = Math.hypot(h.x, h.y); h.s = (RINGS.find((q) => d <= q[0]) || [0, 0])[1]; h.miss = d > 8.6; P.hits.push(h); P.shot = null; P.ph = "stand"; P.t = 0; P.pull = 0;
      snd(h.miss ? "thud" : "stick", h.s / 10); jolt(h.miss ? 0.05 : 0.14 + h.s * 0.012); if (h.s >= 8) cheer(P.F, h.s >= 10 ? 10 : 4);
    } else if (P.ph === "stand" && P.hits.length === 3 && P.t > 0.7) { P.score = Math.round(P.hits.reduce((a, h) => a + h.s, 0) / 30 * 100); finishFair(w); }
  }
  const F0 = () => ({ x: P.F.x + 0.5, y: P.F.y + 0.5 - 8.75 / 16 });   /* 과녁 한가운데 (세상 칸) */
  function loose() { if (P.pull < 0.35) { P.ph = "stand"; P.t = 0; P.pull = 0; return; } P.shot = { x: P.ax, y: P.ay + (1 - P.pull) * 20 }; P.ph = "loose"; P.t = 0; snd("cast", 0.9); }
  // ---- 팔씨름
  function seatFoe(w) { const ids = P.F.rivals.map((q) => q[0]), foe = P.line[P.line.length - 1 - P.beat]; P.foe = foe; P.F.seat = [foe[0], null, ...ids.filter((id) => id !== foe[0])]; P.F.foe[3] = P.F.foe[3] || [P.F.x - 2, P.F.y - 1]; P.F.seat[1] = null; P.ph = "stand"; P.t = 0; P.lean = 0; P.grip = 1; }
  function stepArm(w, dt) {
    const k = G.walkers.get(P.foe[0]), s = P.foe[1] / 100, tip = (G.ext(w).fairTip || {}).arm ? 1.12 : 1;
    if (P.ph === "stand") { if ((!k || Math.hypot(k.x - P.F.x - 1.5, k.y - P.F.y - 0.5) < 0.35 || P.t > 5) && P.hold && P.t > 0.4) { P.ph = "push"; P.t = 0; P.on = true; P.mode = "even"; P.modeT = 1; snd("thud"); } return; }
    if (P.ph === "slam") { if (P.t > 1.3) { if (P.lean < 0 || P.beat >= P.line.length) { P.score = P.beat; finishFair(w); } else seatFoe(w); } return; }
    P.modeT -= dt; if (P.modeT <= 0) { if (P.mode === "even") { P.mode = R() < 0.5 + s * 0.12 ? "wind" : "tire"; P.modeT = 0.34; } else if (P.mode === "wind") { P.mode = "surge"; P.modeT = P.surge = 0.7 + s * 0.4; snd("creak", 0.9); } else if (P.mode === "tire") { P.mode = "slip"; P.modeT = 1.15 - s * 0.45; } else { P.mode = "even"; P.modeT = rnd(0.7, 1.5); } }
    P.grip = clamp(P.grip + (P.hold ? -(P.mode === "surge" ? 0.5 : 0.25) : 0.42) * dt, 0, 1);
    const me = (P.hold ? (P.grip < 0.06 ? 0.22 : 0.5 + 0.32 * Math.sqrt(P.grip)) : 0.14) * tip, foe = (0.31 + 0.25 * s) * ({ surge: 2, slip: 0.25, tire: 0.7 }[P.mode] || 1); P.lean += (me - foe) * dt * 0.85;
    P.tk = (P.tk || 0) + dt; if (P.tk > (P.mode === "surge" ? 0.09 : 0.2)) { P.tk = 0; snd("creak", clamp(0.5 - P.lean * 0.4, 0, 1)); if (P.mode === "surge") jolt(0.05); }
    if (P.t > ROUND) P.lean = Math.sign(P.lean || -1);
    if (Math.abs(P.lean) >= 1) { P.lean = Math.sign(P.lean); if (P.lean > 0) { P.beat++; cheer(P.F, 8); } P.ph = "slam"; P.t = 0; P.hold = false; snd("slam"); jolt(0.5); G.hitStop = 0.06; }
  }
  // ---- 연주: 음은 [닿을 때, 길이, 높이]. 세계 · 날 · 철마다 가락과 빠르기가 다르다
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  function score(w, F) {
    const beat = { 봄: 0.5, 여름: 0.44, 가을: 0.54, 겨울: 0.6 }[w.season] || 0.5, out = []; let t = LEAD + 0.6, p = 3, i = 0; const h = (k) => G.hashN(w.seed, w.day, F.town, k) % 1000 / 1000;
    while (out.length < 26) { const q = h(i * 3), len = q < 0.16 ? 2 : 0, gap = len ? 3 : q < 0.55 ? 1 : q < 0.8 ? 0.5 : 2; p = clamp(p + Math.round((h(i * 3 + 1) - 0.5) * 5), 0, 7); out.push({ t, len: len * beat, p, s: 0 }); t += gap * beat; i++; }
    out.beat = beat; out.end = t + 0.6; return out;
  }
  function pluck() {
    const T = P.t, n = P.notes.filter((q) => !q.done).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], d = n ? Math.abs(n.t - T) : 9;
    if (d > 0.2) { snd("dull"); P.combo = 0; P.bad = 0.2; return; }
    n.done = true; n.s = d < 0.055 * P.tip ? 1 : d < 0.11 * P.tip ? 0.65 : 0.35; P.combo++; P.ring = 0.25; P.ringS = n.s; snd(n.len ? "bow" : "pluck", SCALE[n.p], n.len); if (n.len) P.long = n;
  }
  function letGo() { const n = P.long; if (!n) return; P.long = null; const k = clamp((P.t - n.t) / n.len, 0, 1); if (k < 0.8) { n.s *= 0.3 + 0.7 * k; P.combo = 0; snd("mute"); } }
  function stepSong(w, dt) {
    P.ring = Math.max(0, (P.ring || 0) - dt); P.bad = Math.max(0, (P.bad || 0) - dt); if (P.ph !== "play") return;
    for (const n of P.notes) if (!n.done && P.t - n.t > 0.2) { n.done = true; n.miss = true; P.combo = 0; }
    if (P.long && P.t > P.long.t + P.long.len) P.long = null;
    if (P.t > P.notes.end) { P.score = Math.round(P.notes.reduce((a, n) => a + n.s, 0) / P.notes.length * 100); cheer(P.F, P.score / 8); finishFair(w); }
  }
  /** 이어서 잘 치면 둘레 사람들이 가락에 맞춰 들썩인다 (render.js가 주민을 그릴 때 올릴 높이) */
  const hop = (n, k) => (P && P.kind === "song" && P.ph === "play" && P.combo >= 4 && n.life && n.life.feast && Math.hypot(k.x - P.F.x, k.y - P.F.y) < 8 ? Math.abs(Math.sin((P.t / P.notes.beat + (n.id % 2) * 0.5) * Math.PI)) * Math.min(3, P.combo / 5) : 0);
  /** 색종이: 머리 위에서 흩날린다 */
  const cheer = (F, n) => { const x = P && P.w ? P.w.ppos.x : F.x + 0.5, y = P && P.w ? P.w.ppos.y : F.y + 0.5, C = ["#e6b840", "#d86050", "#6490b0", "#f2ead0", "#7fae5a"]; for (let i = 0; i < n; i++) drops.push({ x: x + rnd(-0.6, 0.6), y: y + rnd(-0.1, 0.2), z: rnd(1.4, 2), vx: rnd(-1.6, 1.6), vy: rnd(-0.4, 0.4), vz: rnd(2, 5), t: 1, soft: true, c: C[i % 5] }); };
  /** 요리 솜씨를 점수로: 값진 음식일수록, 손에 익을수록, 맛보는 사람 입에 맞을수록 */
  function dishScore(w, id, judge) { const it = ITEMS[id], v = it.price || (it.sell || 1) * 1.6, sk = (w.player.skills || {}).cook, pf = judge && root.Story ? { love: 10, like: 5, neutral: 0, dislike: -8 }[root.Story.pref(w, judge, id)] || 0 : 0; return clamp(Math.round(20 + 17 * Math.log(1 + v) + (sk ? sk.lv * 5 : 0) + ((G.ext(w).fairTip || {}).cook ? 4 : 0) + pf), 5, 100); }
  /** 한 종목이 끝났다: 차례를 매기고 상금을 나눈다. 말과 기록은 story.js onFair */
  function finishFair(w) {
    const F = P.F, T = w.towns[F.town], p = w.player, L = (P.line || F.rivals).filter((q) => w.npcs[q[0]] && w.npcs[q[0]].alive); let list, s;
    if (P.kind === "arm") { const b = P.beat; s = b >= L.length ? 100 : Math.max(5, (L[L.length - b] || [0, 40])[1] - 1); list = [...L.slice(0, L.length - b), [p.id, s], ...L.slice(L.length - b)]; }
    else { s = P.kind === "cook" ? dishScore(w, P.id, w.npcs[L[0] && L[0][0]]) : P.kind === "fish" ? clamp((P.fish.cm - 16) / 0.62, 1, 100) : P.score || Math.round((P.hits || []).reduce((a, h) => a + h.s, 0) / 30 * 100); list = [...L, [p.id, s]].sort((a, b) => b[1] - a[1]); }
    const pay = A.settleGame(w, T, F.kind, list), rank = list.findIndex((q) => q[0] === p.id); P.over = true; P.t = 0; P.hold = false; P.rank = rank; F.seat = null; F.endAt = w.clock;
    p.energy = Math.max(0, p.energy - 5); A.lift(p, rank === 0 ? 0.2 : 0.14); if (rank === 0) cheer(F, 26); snd(rank === 0 ? "got" : rank < 3 ? "pluck" : "dull", rank === 0 ? 2 : 392);
    if (root.Story && root.Story.onFair) root.Story.onFair(w, { kind: F.kind, town: F.town, list, rank, pay: ((pay || []).find((q) => q[0] === p.id) || [0, 0])[1], score: s, cm: P.fish && P.fish.cm, dish: P.id });
  }

  // ================================================================ 그림 (render.js가 부른다. 자는 16px = 한 칸, 붓 한 칸은 0.5)
  const dot = (b, x, y, s, c) => { b.fillStyle = c; b.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, s, s); };
  const curve = (b, x1, y1, mx, my, x2, y2, s, c, wob = 0) => { const n = Math.max(6, Math.ceil((Math.abs(x2 - x1) + Math.abs(y2 - y1)) / 0.5)); for (let i = 0; i <= n; i++) { const k = i / n, q = (1 - k) * (1 - k), r = 2 * k * (1 - k), u = k * k; dot(b, q * x1 + r * mx + u * x2, q * y1 + r * my + u * y2 + (wob ? Math.sin(now * 70 + i * 0.7) * wob * Math.sin(Math.PI * k) : 0), s, c); } };
  /** 물속 그림자 한 마리: 머리가 h쪽, 꼬리가 좌우로 흔들린다 */
  function shade(b, sx, sy, f, col) {
    const L = lenOf(f.cm) * 16, H = L * (f.F.thin ? 0.07 : 0.14) + 0.7, c = Math.cos(f.h), s = Math.sin(f.h), r = Math.ceil(L * 0.75) + 1; b.fillStyle = col;
    for (let j = -r; j <= r; j += 0.5) for (let i = -r; i <= r; i += 0.5) {
      const u = (i * c + j * s) / L + 0.5, bend = Math.sin(f.wig - u * 3) * (1 - u) * L * 0.09, v = Math.abs(-i * s + j * c - bend);   /* u: 0 꼬리 ~ 1 머리 */
      if (u > 1 || u < -0.12) continue; const h = u < 0.14 ? (0.14 - u) / 0.26 * H * 1.15 + 0.5 : Math.pow(Math.sin(Math.PI * Math.pow((u - 0.1) / 0.9, 0.72)), 0.8) * H + 0.3, fork = u < 0 && v < -u / 0.12 * H * 0.6; if (v <= h && !fork) b.fillRect(sx + i, sy + j, 0.5, 0.5);
    }
  }
  function drawWater(V, b) {
    for (const f of shoal) { if (P && P.f === f && f.z > 0) continue; const [sx, sy] = V.toBuf(f.x, f.y), m = P && P.f === f && P.ph !== "wait"; b.globalAlpha = f.a * (m ? 0.62 - (f.deep || 0) * 0.3 : 0.4); shade(b, sx, sy, f, "#0c2236"); }
    b.globalAlpha = 1;
    for (const q of rings) { const [sx, sy] = V.toBuf(q.x, q.y), r = 2 + q.t * q.r * 22, n = Math.ceil(r * 5); b.globalAlpha = (1 - q.t) * 0.8; for (let i = 0; i < n; i++) { if (i % 7 > 4) continue; const a = i / n * Math.PI * 2; dot(b, sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.55, 0.5, "#e2f4fb"); } } b.globalAlpha = 1;
  }
  /** 낚싯대: 손에서 시작해 눕힌 각(tilt: 0 앞, 90° 위, 그 너머 뒤)만큼 선다. 줄이 당기면 끝이 그쪽으로 휜다. 끝점을 돌려준다 */
  function rod(b, hx, hy, ux, uy, tilt, bend, tx, ty) {
    const N = 25, c = Math.cos(tilt), s = Math.sin(tilt), ex = hx + ux * N * c, ey = hy + uy * N * c * 0.75 - N * s, L = Math.hypot(tx - ex, ty - ey) || 1, k = bend * 8, px = ex + (tx - ex) / L * k, py = ey + (ty - ey) / L * k, mx = hx + (ex - hx) * 0.62, my = hy + (ey - hy) * 0.62;
    for (const [o, w, col] of [[0.5, 1.5, "#2c1a10"], [0, 1, "#9a6a38"]]) for (let i = 0; i <= 44; i++) { const q = i / 44, a = (1 - q) * (1 - q), d = 2 * q * (1 - q), u = q * q, z = q > 0.55 ? w * 0.5 : w; dot(b, a * hx + d * mx + u * px + o * 0.5, a * hy + d * my + u * py + o, z, q < 0.16 && !o ? "#5a3a20" : col); }
    return [px, py];
  }
  /** 물 밖에 나온 물고기 (tools/dot/fish.py가 찍은 세 크기 가운데 하나를 제 크기로) */
  const ROWS = ["crucian", "smelt", "carp", "trout", "catfish", "perch", "eel", "mackerel"], SHEET = typeof Image !== "undefined" ? Object.assign(new Image(), { src: "tex/fish.png" }) : null;
  function body(b, f, x, y, rot, flip) {
    if (!SHEET || !SHEET.width) return; const k = f.cm < 26 ? 0 : f.cm < 55 ? 1 : 2;
    b.save(); b.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2); if (flip) b.scale(-1, 1); if (rot) b.rotate(rot); b.drawImage(SHEET, k * 62, ROWS.indexOf(f.id) * 36, 62, 36, -15.5, -9, 31, 18); b.restore();
  }
  const HAND = { right: { hold: [6, -13], back: [-6, -15], up: [3.5, -19] }, left: { hold: [-6, -13], back: [6, -15], up: [-3.5, -19] }, down: { hold: [5, -10], back: [5, -12], up: [5, -14] }, up: { hold: [5, -12], back: [5, -13], up: [5, -15] } };
  /** 낚는 동안의 몸짓 (render.js가 내 몸을 그릴 때) */
  const pose = () => (!P || free() ? null : P.X ? { dir: P.dir, held: "hand", prop: null, pose: 0, ...P.X.pose(P) } : P.kind === "stay" ? { ...poseOf(P.S.act, P.t), dir: P.S.act === "look" ? ["right", "up", "left", "down"][Math.floor(P.t) % 4] : P.S.turn ? (Math.floor(P.t / 2.4) % 2 ? "left" : "right") : P.dir } : P.kind === "build" ? { dir: P.dir, held: "hand", prop: P.stone || P.ph === "lift" || P.ph === "done" ? null : "hammer", pose: P.ph === "lift" ? (P.t < 0.24 ? "crouch0" : "crouch1") : P.ph === "done" ? "raise1" : P.stone ? (P.ph === "drop" ? "crouch1" : "raise0") : P.ph === "raise" ? "ham0" : P.ph === "hit" && P.t < 0.07 ? "ham2" : "ham1" } : P.F ? { dir: P.dir, pose: P.kind === "bow" || P.kind === "arm" ? "raise0" : 0, held: "hand", ox: P.kind === "arm" ? 7 : 0 } : { dir: P.dir, pose: P.dir === "left" || P.dir === "right" ? (P.ph === "charge" ? "atk0" : P.ph === "got" ? "raise1" : "raise0") : 0, held: "hand" });
  const bob = (b, x, y, dip) => { const d = dip * 3; if (d < 2.6) { dot(b, x - 1, y - 3 + d, 2, "#d8402f"); dot(b, x - 1, y - 3 + d, 0.5, "#ff8a70"); if (d < 1.4) { b.fillStyle = "#f6f0e2"; b.fillRect(Math.round(x * 2) / 2 - 1, Math.round((y - 1 + d) * 2) / 2, 2, 1); } } };
  function drawTop(V, b, w) {
    for (const q of drops) { const [sx, sy] = V.toBuf(q.x, q.y); dot(b, sx, sy - q.z * 16, q.z > 0.3 ? 1 : 0.5, q.c); }
    if (P && P.kind === "stay") return; if (P && P.X) { if (w.ppos) P.X.draw(P, V, b, w); return; } if (P && P.F) { drawFairMe(V, b, w); return; } if (P && P.kind === "build") { if (w.ppos) drawBuild(V, b, w); return; }
    if (!P || !w.ppos) return;
    const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), H = HAND[P.dir], hand = P.ph === "charge" ? H.back : P.ph === "got" ? H.up : H.hold, hx = sx + hand[0], hy = sy + hand[1], f = P.f, D = Math.PI / 180;
    const at = (x, y, z = 0) => { const [a, c] = V.toBuf(x, y); return [a, c - z * 16]; };
    const want = P.ph === "charge" ? 100 + P.pw * 48 : P.ph === "fly" ? (P.t < 0.12 ? 12 : 30) : P.ph === "fight" || P.ph === "thrash" ? (P.hold ? 66 : 46) : P.ph === "up" || P.ph === "got" ? 72 : P.ph === "wait" && P.bite > 0 ? 24 : 38; P.lift = lerp(P.lift ?? 0.6, want * D, P.ph === "fly" ? 0.5 : 0.22);
    const line = (tip, x, y, sag, c, s = 0.5, wob = 0) => curve(b, tip[0], tip[1], (tip[0] + x) / 2, (tip[1] + y) / 2 + sag, x, y, s, c, wob);
    const sway = P.sway || 0, ux = P.ux - P.uy * sway * 0.8, uy = P.uy + P.ux * sway * 0.8;
    if (P.ph === "charge") {
      const tip = rod(b, hx, hy, P.ux, P.uy, P.lift, 0, 0, 0); line(tip, tip[0], tip[1] + 6, 0, "rgba(255,255,255,0.8)"); bob(b, tip[0], tip[1] + 9, 0);
      const d = throwTo(w, P.pw), [ax, ay] = at(w.ppos.x + P.ux * d, w.ppos.y + P.uy * d), ok = wet(w.ppos.x + P.ux * d, w.ppos.y + P.uy * d);   /* 떨어질 자리: 물 위의 점선 고리 */
      for (let i = 0; i < 20; i++) { if (i % 4 === 3) continue; const a = i / 20 * Math.PI * 2 + now * 1.5; dot(b, ax + Math.cos(a) * 5, ay + Math.sin(a) * 2.8, 1, ok ? "rgba(255,255,255,0.9)" : "rgba(60,40,30,0.55)"); }
    } else if (P.ph === "fly") {
      const k = clamp(P.t / P.dur, 0, 1), z = Math.sin(Math.PI * k) * (1 + P.dur * 1.6) + (1 - k) * 1.2, [x, y] = at(lerp(P.x0, P.x, k), lerp(P.y0, P.y, k), z), tip = rod(b, hx, hy, P.ux, P.uy, P.lift, 0.1, x, y); line(tip, x, y, 3, "rgba(255,255,255,0.85)"); bob(b, x, y + 1, 0);
    } else if (P.ph === "wait" || P.ph === "back") {
      let x = P.x, y = P.y, z = 0; if (P.ph === "back") { const k = clamp(P.t / 0.4, 0, 1); x = lerp(P.bx, w.ppos.x + P.ux * 0.8, k); y = lerp(P.by, w.ppos.y + P.uy * 0.8, k); z = Math.sin(Math.PI * k) * 0.5 + k * 0.5; }
      const [bx, by] = at(x, y, z), bite = P.ph === "wait" && P.bite > 0, dip = P.ph === "wait" ? P.dip || 0 : 0, tip = rod(b, hx, hy, P.ux, P.uy, P.lift, bite ? 0.55 : 0.05, bx, by);
      line(tip, bx, by - 2 + dip * 3, bite ? 0 : 9, "rgba(255,255,255,0.75)"); bob(b, bx, by + Math.sin(now * 2.6) * 0.5, dip);
      if (P.ph === "wait" && !P.dry && !bite) { const r = 3 + (now * 0.6 % 1) * 5; b.globalAlpha = 0.5 * (1 - (now * 0.6 % 1)); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; dot(b, bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.5, 0.5, "#eaf8ff"); } b.globalAlpha = 1; }
    } else if ((P.ph === "fight" || P.ph === "thrash") && f) {
      const half = lenOf(f.cm) * 0.45, [fx, fy] = at(f.x + Math.cos(f.h) * half, f.y + Math.sin(f.h) * half, f.z || 0), t = clamp(P.ph === "thrash" ? 0.7 : P.T, 0, 1), tip = rod(b, hx, hy, ux, uy, P.lift, 0.25 + t * 0.95, fx, fy);
      line(tip, fx, fy, (1 - t) * 12, t > 0.85 ? "#ff5a48" : t > 0.7 ? "#ffc060" : "#ffffff", t > 0.85 ? 1 : 0.5, t > 0.7 ? (t - 0.6) * 4 : 0);
      if (f.z > 0) { const [x, y] = at(f.x, f.y, f.z); body(b, f, x, y, lerp(-0.9, 0.9, clamp(P.modeT / 0.8, 0, 1)), Math.cos(f.h) > 0); }
    } else if (P.ph === "snap") {
      const k = clamp(P.t / 0.35, 0, 1), [fx, fy] = at(P.snapX, P.snapY), tip = rod(b, hx, hy, P.ux, P.uy, P.lift, -0.3 * (1 - k), fx, fy); line(tip, lerp(fx, tip[0] - P.ux * 6, k), lerp(fy, tip[1] - 6 + k * 14, k), -8 * (1 - k), "rgba(255,255,255,0.8)");
    } else if ((P.ph === "up" || P.ph === "got") && f) {
      const k = P.ph === "got" ? 1 : clamp(P.t / 0.42, 0, 1), [x1, y1] = at(P.bx, P.by), s = 14, x2 = sx, y2 = sy - 36, x = lerp(x1, x2, k), y = lerp(y1, y2, k) - Math.sin(Math.PI * k) * 12;
      if (P.ph === "up") { const tip = rod(b, hx, hy, P.ux, P.uy, P.lift, 0.5, x, y); line(tip, x, y - 4, 0, "#ffffff"); }
      body(b, f, x, y, P.ph === "up" ? 1.2 + Math.sin(P.t * 26) * 0.35 : Math.sin(P.t * 22) * 0.22 * Math.max(0, 0.7 - P.t) / 0.7, P.dir === "right");
      if (P.ph === "got") V.tags.push([`${f.cm}cm`, sx, y2 - s / 2 - 1, P.best]);
    } else rod(b, hx, hy, P.ux, P.uy, P.lift, 0, 0, 0);
  }
  // ================================================================ 게이지: 글자 없이 막대와 고리로만. 나무 · 지붕에 가리지 않게 맨 위에 그린다 (render.js)
  const HUE = { gold: ["#ffe9a0", "#f2c84b", "#c8922e"], clay: ["#d08a6a", "#a85a40", "#7a3c2c"], calm: ["#cfe6f0", "#8fbcd2", "#5f8ea8"], good: ["#a6e0a0", "#6cc46a", "#469a4c"], hot: ["#ff9a88", "#e4584a", "#a8332c"] };
  /** 상태 창 막대와 같은 나무틀. 가운데 x, 윗변 y, 안쪽 너비 n. hue(q)는 그 자리(0~1)의 빛깔: 찬 데까지는 밝게, 나머지는 어둡게 비친다 */
  function meter(b, x, y, n, v, hue, tip) {
    const h = 5, X = Math.round((x - n / 2) * 2) / 2, Y = Math.round(y * 2) / 2, box = (d, c, cut = 0) => { b.fillStyle = c; b.fillRect(X - d + cut, Y - d, n + 2 * (d - cut), h + 2 * d); if (cut) b.fillRect(X - d, Y - d + cut, n + 2 * d, h + 2 * (d - cut)); };
    box(2, "#2a1612", 0.5); box(1.5, "#8a5a3c"); b.fillStyle = "#b07c52"; b.fillRect(X - 1.5, Y - 1.5, n + 3, 0.5); box(0.5, "#2a1612"); box(0, "#4a2c24");
    for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, c = HUE[hue(q)], on = q <= v; b.globalAlpha = on ? 1 : 0.38; b.fillStyle = c[1]; b.fillRect(X + i, Y, 1, h); if (on) { b.fillStyle = c[0]; b.fillRect(X + i, Y, 1, 1); b.fillStyle = c[2]; b.fillRect(X + i, Y + h - 0.5, 1, 0.5); } } b.globalAlpha = 1;
    if (tip) { const e = X + Math.round(clamp(v, 0, 1) * n * 2) / 2; b.fillStyle = "#2a1612"; b.fillRect(e - 1, Y - 1, 2, h + 2); b.fillStyle = "#fff8e4"; b.fillRect(e - 0.5, Y - 0.5, 1, h + 1); }
  }
  /** 조여드는 고리: 안쪽 고리에 닿기 전에 누른다. k 1 → 0 */
  function closing(b, x, y, k, grow = 9) {
    const ring = (r, z, c) => { const m = Math.ceil(r * 7); for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2; dot(b, x + Math.cos(a) * r - z / 2, y + Math.sin(a) * r * 0.62 - z / 2, z, c); } };
    ring(4.5, 1.5, "#2a1612"); ring(4.5, 0.5, "#ffffff"); const r = 4.5 + grow * clamp(k, 0, 1); ring(r, 2, "#2a1612"); ring(r, 1, k > 0.35 ? "#ffd84a" : "#ff7a58");
  }
  /** 세모 화살촉: (vx, vy) 쪽을 가리킨다. 도트가 깨지지 않게 여덟 방향으로만 */
  function arrow(b, x, y, vx, vy, c) { const a = Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) * Math.PI / 4, ux = Math.round(Math.cos(a) * 1e3) / 1e3, uy = Math.round(Math.sin(a) * 1e3) / 1e3; for (const [m, q] of [[1.2, "#2a1612"], [0, c]]) { b.fillStyle = q; for (let j = -8; j <= 8; j += 0.5) for (let i = -8; i <= 8; i += 0.5) { const u = i * ux + j * uy, v = Math.abs(j * ux - i * uy); if (u > -3 - m && v < (4 - u) * 0.72 + m * 1.2 && u < 4 + m) b.fillRect(Math.round(x * 2) / 2 + i, Math.round(y * 2) / 2 + j, 0.5, 0.5); } } }
  function drawGauge(V, b, w) {
    { const H = G.handNow(w); if (H && H.over && w.ppos) H.over(V, b, w, G.ext(w).ws); }
    if (!P || P.over === true || !w.ppos) return;
    const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), y = P.dir === "up" && !P.F ? sy + 8 : sy - (P.F ? 38 : 41), f = P.f, at = (q, z) => { const [a, c] = V.toBuf(q.x, q.y); return [a, c - z]; };
    if (P.X) { if (P.X.gauge) P.X.gauge(P, V, b, w); return; }
    if (P.kind === "stay") {   /* 무엇을 하는 중인지 그림 하나와 머문 만큼 차는 막대 */
      const top = sy - (sits(P.S.act) || P.S.act === "kneel" ? 36 : 41), ic = P.S.icon && root.WorldView.icon(P.S.icon); meter(b, sx + (ic ? 5 : 0), top, 24, P.S.f, () => (P.S.f >= 1 ? "good" : "gold")); if (ic) b.drawImage(ic, Math.round(sx - 19), Math.round(top - 3), 11, 11); return;
    }
    if (P.kind === "build") {
      const m = capOf(w); if (P.ph === "lift") { const v = (P.n + Math.min(1, P.t / 0.4)) / m; meter(b, sx, sy - 41, m * 9, v, () => (v > 0.99 ? "good" : "gold")); b.fillStyle = "#2a1612"; for (let i = 1; i < m; i++) b.fillRect(Math.round((sx - m * 4.5) * 2) / 2 + i * 9 - 0.5, Math.round((sy - 41) * 2) / 2, 1, 5); }
      else if (P.ph === "raise") { const B2 = BAND(w); meter(b, sx + (P.pw > SWEET + B2 ? Math.sin(now * 60) * 0.6 : 0), sy - 41, 34, P.pw, (q) => (q < SWEET - B2 ? "calm" : q <= SWEET + B2 ? "good" : "hot"), true); }
      else if (P.bare > 0) { const q = 1 - P.bare / 0.6; b.globalAlpha = 1 - q; arrow(b, sx, sy - 40 - q * 3, 0, 1, HUE.hot[1]); b.globalAlpha = 1; }
      if (P.ph !== "lift" && P.ph !== "carry" && P.ph !== "done") { const s = siteNow(); siteBar(V, b, w, s && s.lot ? 58 : 34); } return;
    }
    if (P.ph === "charge") meter(b, sx, y, 36, P.pw, (q) => { const d = throwTo(w, q); return wet(w.ppos.x + P.ux * d, w.ppos.y + P.uy * d) ? "gold" : "clay"; }, true);   /* 흙빛은 땅에 떨어지는 데 */
    else if (P.ph === "wait" && P.bite > 0) closing(b, ...at(P, 1), P.bite / P.win);
    else if (P.ph === "fight" && f) {
      meter(b, sx + (P.T > 0.82 || P.slack > 0.4 ? Math.sin(now * 70) * 0.7 : 0), y, 36, P.T, (q) => (q < 0.28 ? "calm" : q < 0.82 ? "good" : "hot"), true);
      const [fx, fy] = at(f, 11 + (f.z || 0) * 16), k = clamp(P.S / P.S0, 0, 1), X = Math.round(fx) - 9, Y = Math.round(fy); b.fillStyle = "#1a1410"; b.fillRect(X, Y, 18, 3); b.fillStyle = P.S < 0.3 ? "#ffd84a" : "#e0604a"; b.fillRect(X + 1, Y + 1, Math.max(1, Math.round(16 * k)), 1);   /* 물고기의 기운. 누렇게 되면 끌어 올릴 수 있다 */
      if (P.lay) { const dx = f.x - w.ppos.x, dy = f.y - w.ppos.y, L = Math.hypot(dx, dy) || 1, vx = -dy / L * P.lay, vy = dx / L * P.lay, [mx, my] = at({ x: lerp(w.ppos.x, f.x, 0.5), y: lerp(w.ppos.y, f.y, 0.5) }, 6), s = 11 + (now * 9 % 4); arrow(b, mx + vx * s, my + vy * s, vx, vy, P.side > 0.3 ? HUE.good[1] : "#ffd84a"); }   /* 대를 눕힐 쪽. 제대로 눕히면 초록 */
    } else if (P.ph === "thrash" && f && P.calm > 0) closing(b, ...at(f, 1), P.calm / P.win);
    else if (P.kind === "bow" && P.ph === "draw") meter(b, sx + (P.t > 1.9 ? Math.sin(now * 60) * 0.6 : 0), y, 24, P.pull, () => (P.t > 1.9 ? "hot" : P.pull < 0.35 ? "calm" : P.pull < 1 ? "gold" : "good"));   /* 푸르면 덜 당긴 것, 붉으면 팔이 떨린다 */
    else if (P.kind === "arm" && P.ph === "push") {
      meter(b, sx + 7, y, 24, P.grip, () => (P.grip < 0.25 ? "hot" : P.grip < 0.5 ? "gold" : "good"));   /* 내 팔에 남은 힘 */
      const left = P.modeT - P.surge + 0.26; if (P.mode === "surge" && left > 0) { const [x, z] = V.toBuf(P.F.x + 0.5, P.F.y + 0.5); closing(b, x + P.lean * 5, z - 14, left / 0.26, 4); }
    }
  }
  /** 물가에 나온 주민: 대를 드리우고 있다. 이따금 찌가 잠기고 한 마리 올린다 (그림만, 곳간에 드는 것은 engine liveHour) */
  function drawAngler(V, b, n, k) {
    const [x, y] = k.rodTo, L = Math.hypot(x - k.x, y - k.y), ux = (x - k.x) / L, uy = (y - k.y) / L, dir = Math.abs(ux) > Math.abs(uy) * 0.55 ? (ux < 0 ? "left" : "right") : uy < 0 ? "up" : "down"; k.dir = dir;
    const [sx, sy] = V.toBuf(k.x, k.y), H = HAND[dir].hold, c = (now + n.id * 7.3) % 23, dip = c < 0.5 ? 1 : c > 21 && c % 1 < 0.2 ? 0.4 : 0, [bx, by] = V.toBuf(x, y), tip = rod(b, sx + H[0], sy + H[1], ux, uy, (dip === 1 ? 60 : 38) * Math.PI / 180, dip === 1 ? 0.6 : 0.05, bx, by);
    curve(b, tip[0], tip[1], (tip[0] + bx) / 2, (tip[1] + by) / 2 + (dip === 1 ? 0 : 8), bx, by - 2, 0.5, "rgba(255,255,255,0.7)"); bob(b, bx, by + Math.sin(now * 2.4 + n.id) * 0.5, dip);
  }
  function angling(n, k) {
    if (!n.life || n.life.act !== "fish" || n.life.place !== "river" || k.inside || !A.isAdult(n) || (k.path && k.path.length)) return false;
    const key = `${Math.floor(k.x)},${Math.floor(k.y)}`;
    if (k.rodAt !== key) { k.rodAt = key; k.rodTo = null; let bd = 9; for (let q = 0; q < 16; q++) { const c = Math.cos(q * Math.PI / 8), s = Math.sin(q * Math.PI / 8); for (let d = 1; d < 4.5; d += 0.5) if (swim(k.x + c * d, k.y + s * d)) { if (d < bd) { bd = d; k.rodTo = [k.x + c * (d + 0.5), k.y + s * (d + 0.5)]; } break; } } }
    return !!k.rodTo;
  }

  // ================================================================ 공사 그림 (한 글자 = 반 칸)
  const LOG = ["..ooooo..", ".obbbbbo.", "obhhhhhBo", "obhrrrhBo", "obhrcrhBo", "obhrrrhBo", "obhhhhhBo", ".oBBBBBo.", "..ooooo.."], LOGC = { o: "#2e1c14", b: "#8f5c34", B: "#5c361e", h: "#e0aa6c", r: "#c0824a", c: "#8a5630" };
  const BLOCK = [".oooooooooooooo.", "ohhhhhhhhhhhhhho", "ohaaaaaaaaaaaaHo", "oaaaaadaaaaaaaHo", "oaaaaaaaaaaaaaHo", "ommmmmmmmmmmmmHo", "ommmmmmmmmdmmmHo", "ommdmmmmmmmmmmHo", "ommmmmmmmmmmmmHo", "oHHHHHHHHHHHHHHo", ".oooooooooooooo."], BLOCKC = { o: "#26252c", h: "#c2beb4", a: "#a5a199", m: "#85827e", d: "#6e6b6a", H: "#605d61" };
  const PLANK = [".oooooooooooooooooooooooooooooo.", "olllllllllllllllllllllllllllllle", "ohhhhhhhhgghhhhhhhhhhhggghhhhhee", "ohhhhhhhhhhhhhhhggghhhhhhhhhhhee", "obbbbggbbbbbbbbbbbbbbbbbggbbbbee", "oBBBBBBBBBBBBBBBBBBBBBBBBBBBBBee", ".oooooooooooooooooooooooooooooo."], PLANKC = { o: "#2e1c14", l: "#f0c48a", h: "#d69c5e", g: "#b87c44", b: "#a86e3c", B: "#7c4c28", e: "#e8c090" };
  const pics = {};
  const pic = (id, map, C) => { if (pics[id]) return pics[id]; const c = document.createElement("canvas"); c.width = Math.max(...map.map((r) => r.length)); c.height = map.length; const g = c.getContext("2d"); map.forEach((r, j) => [...r].forEach((q, i) => { if (C[q]) { g.fillStyle = C[q]; g.fillRect(i, j, 1, 1); } })); return (pics[id] = c); };
  /** 옆에서 본 통나무: 껍질 결이 있는 몸통과 오른쪽 자른 면 */
  const logSide = () => { if (pics.side) return pics.side; const c = document.createElement("canvas"); c.width = 34; c.height = 9; const g = c.getContext("2d"), R = ["#2e1c14", "#a8703e", "#96602f", "#8a5630", "#7e4d2a", "#754626", "#6a3e22", "#55321c", "#2e1c14"]; R.forEach((q, j) => { g.fillStyle = q; g.fillRect(j === 0 || j === 8 ? 1 : 0, j, 28, 1); }); g.fillStyle = "#2e1c14"; g.fillRect(0, 1, 1, 7); for (const [x, y, n] of [[4, 2, 6], [14, 3, 5], [8, 5, 7], [19, 6, 5], [3, 7, 4]]) g.fillRect(x, y, n, 1); g.drawImage(pic("log", LOG, LOGC), 25, 0); return (pics.side = c); };
  const put = (b, c, x, y) => b.drawImage(c, Math.round(x * 2) / 2, Math.round(y * 2) / 2, c.width / 2, c.height / 2);
  /** 메거나 안은 자재 n토막. 옆모습이면 품에 안은 토막의 자른 면이, 앞뒤 모습이면 가로로 놓인 몸통이 보인다 */
  function drawHeld(b, sx, sy, dir, n, stone, wob = 0) {
    const side = dir === "left" || dir === "right", s = dir === "left" ? -1 : 1, L = stone ? pic("block", BLOCK, BLOCKC) : side ? pic("log", LOG, LOGC) : logSide(), w2 = L.width / 2, h2 = L.height / 2 - 0.5;
    for (let i = 0; i < n; i++) { const row = stone ? i : side ? (i < 2 ? 0 : 1) : i, col = !stone && side ? (i < 2 ? i : 0.5) : 0, lean = wob * (1.2 + row * 2.4); put(b, L, sx + (side ? s * (6 + (stone ? 1.5 : col * 4 - 1)) : 0) - w2 / 2 + lean, sy - (side ? 13 : 12) - row * (h2 - (side || stone ? 0 : 0.5)) + Math.abs(lean) * 0.12); }
  }
  /** 자재 더미: 두 칸 너비에 쌓이고, 날라 간 만큼 줄어든다 */
  function drawPile(V, b, w, s) {
    const S = G.siteOf(w, s.key); if (!S) return; const left = pileLeft(w, s.key), k = left / Math.max(1, S.total), [x, y] = V.toBuf(s.pile[0] + 1, s.pile[1] + 0.95), rows = S.stone ? [4, 3, 3, 2] : [7, 6, 5, 4, 3], all = rows.reduce((a, q) => a + q, 0), L = S.stone ? pic("block", BLOCK, BLOCKC) : pic("log", LOG, LOGC), w2 = L.width / 2 - 0.5, h2 = L.height / 2 - (S.stone ? 0.5 : 0.75); let n = left ? Math.max(1, Math.ceil(k * all)) : 0; if (!n) return;
    b.fillStyle = "rgba(20,24,12,0.28)"; b.beginPath(); b.ellipse(x + 1, y, Math.min(n, rows[0]) * w2 / 2 + 3, 2.4, 0, 0, Math.PI * 2); b.fill();
    rows.forEach((m, j) => { const q = Math.min(m, n); n -= q; const x0 = x - rows[0] * w2 / 2 + (rows[0] - m) * w2 / 2 + (S.stone && j === 2 ? 1.5 : 0); for (let i = 0; i < q; i++) put(b, L, x0 + i * w2, y - (j + 1) * h2 - 0.5); });
    if (!S.stone) for (const d of [-1, 1]) { b.fillStyle = "#2e1c14"; b.fillRect(x + d * (rows[0] * w2 / 2 + 1) - 1, y - 9, 2, 9.5); b.fillStyle = "#9a6a3c"; b.fillRect(x + d * (rows[0] * w2 / 2 + 1) - 0.5, y - 8.5, 1, 8.5); }   /* 굴러가지 않게 박은 말뚝 */
  }
  /** 터에 날라 둔 몇 토막 */
  function drawHeap(V, b, w, s) { const S = G.siteOf(w, s.key), n = S ? Math.min(6, Math.ceil(S.have - 1e-6)) : 0; if (!n || !s.stand.length) return; const q = s.stand[s.stand.length - 1], [x, y] = V.toBuf(q[0] + 0.5, q[1] + 0.7), L = S.stone ? pic("block", BLOCK, BLOCKC) : pic("log", LOG, LOGC), w2 = L.width / 2 - 0.5, h2 = L.height / 2 - 0.75; b.fillStyle = "rgba(20,24,12,0.25)"; b.beginPath(); b.ellipse(x, y + 0.5, 8, 2, 0, 0, Math.PI * 2); b.fill(); for (let i = 0; i < n; i++) { const r = i < 3 ? 0 : i < 5 ? 1 : 2, c0 = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0; put(b, L, x + c0 * w2 - w2 / 2, y - (r + 1) * h2); } }
  /** 내 앞에서 짓는 한 토막 */
  function drawBuild(V, b, w) {
    const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), s = P.dir === "left" ? -1 : 1, x = sx + s * 15, y = sy + 1;
    if (P.ph === "lift") { drawHeld(b, sx, sy + 3, P.dir, P.n, P.stone, 0); return; }
    if (P.fell) { const [a, c] = V.toBuf(P.fell.x, P.fell.y), k = Math.min(1, P.fell.t * 5); b.globalAlpha = Math.min(1, (1.2 - P.fell.t) * 3); put(b, P.stone ? pic("block", BLOCK, BLOCKC) : logSide(), a - 7 + P.fell.d * k * 5, c - 13 + k * 10); b.globalAlpha = 1; }
    if (P.ph === "carry") return;
    if (P.fly && P.fly.to) { const k = P.fly.t, [a, c] = V.toBuf(P.fly.x, P.fly.y), [e, f] = V.toBuf(...P.fly.to); put(b, P.stone ? pic("block", BLOCK, BLOCKC) : pic("plank", PLANK, PLANKC), lerp(a, e, k) - (P.stone ? 4 : 8), lerp(c, f, k) - 6 - Math.sin(Math.PI * k) * 14); }
    if (P.ph === "done") return;
    if (P.stone) {   /* 쌓는 줄: 가운데가 빈 한 단. 그 위에서 돌이 좌우로 흔들린다 */
      const B = pic("block", BLOCK, BLOCKC); b.fillStyle = "rgba(20,24,12,0.28)"; b.beginPath(); b.ellipse(x, y + 0.5, 14, 2.4, 0, 0, Math.PI * 2); b.fill(); for (const d of [-1, 1]) put(b, B, x - 4 + d * 8, y - 5);
      if (P.ph === "slide" || P.ph === "drop") { const k = P.ph === "drop" ? Math.min(1, P.t / 0.16) : 0, off = P.sx * 9, yy = y - 17 + k * k * (12 - (Math.abs(P.sx) > 0.32 ? 4.5 : 0)); if (!k) { b.globalAlpha = 0.45; for (let i = 0; i < 6; i++) dot(b, x + off - 0.25, y - 10 + i * 1.6, 0.5, "#ffffff"); b.globalAlpha = 1; } put(b, B, x - 4 + off * (P.ph === "drop" && Math.abs(P.sx) < 0.32 ? 1 - k * 0.8 : 1), yy); }
      return;
    }
    b.fillStyle = "rgba(20,24,12,0.28)"; b.beginPath(); b.ellipse(x, y + 0.5, 10, 2, 0, 0, Math.PI * 2); b.fill();
    for (const d of [-5, 4]) put(b, pic("log", LOG, LOGC), x + d - 2, y - 4);   /* 받침 통나무 둘 위에 널 */
    put(b, pic("plank", PLANK, PLANKC), x - 8, y - 6.5 + (P.ph === "hit" && P.done && P.t < 0.14 ? 0.5 : 0));
    if (P.nail || P.ph === "stand") { const N = P.nail || { d: 0 }, h = 5 * (1 - Math.min(1, N.d)); if (h > 0.4) { const X = x - s * 1.5; for (let i = 0; i <= h * 2; i++) dot(b, X + (N.bent ? i * 0.18 * s : 0), y - 6.5 - i / 2, 1, i >= h * 2 - 1 ? "#e4e8ee" : "#7c828e"); dot(b, X - 0.5 + (N.bent ? h * 0.36 * s : 0), y - 7 - h, 2, "#3a3d46"); dot(b, X + (N.bent ? h * 0.36 * s : 0), y - 7 - h, 1, "#f2f4f8"); } }
  }
  /** 일하는 동안 터 위에 뜨는 얇은 막대: 공사가 얼마나 올라왔나 */
  function siteBar(V, b, w, high) { const s = siteNow(), S = s && G.siteOf(w, s.key); if (!S) return; const [x, y] = V.toBuf(s.lot ? s.lot.x + s.lot.w / 2 : s.at[0] + 0.5, s.at[1]), n = 26, X = Math.round(x) - n / 2, Y = Math.round(y - high); b.fillStyle = "#1a1410"; b.fillRect(X - 1, Y - 1, n + 2, 4); b.fillStyle = "#4a3c30"; b.fillRect(X, Y, n, 2); b.fillStyle = HUE.gold[1]; b.fillRect(X, Y, Math.max(0.5, Math.round(n * S.k * 2) / 2), 2); b.fillStyle = HUE.gold[0]; b.fillRect(X, Y, Math.max(0.5, Math.round(n * S.k * 2) / 2), 0.5); }

  // ================================================================ 겨루기 그림
  /** 활: 손 자리에서 (ux, uy) 쪽을 겨눈다. pull 0~1 당긴 만큼 시위와 화살이 뒤로 온다 */
  function drawBow(b, hx, hy, ux, uy, pull, arrow) {
    const at = (f, s) => [hx + ux * f - uy * s, hy + uy * f + ux * s], N = 22; let q = null; const back = 1 - pull * 6.5;
    for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * 2, [x, y] = at(4.5 - a * a * (4.5 + pull * 1.5), a * (8 - pull)); dot(b, x + 0.5, y + 0.5, 1, "#2c1a10"); q = [x, y]; }
    for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * 2, [x, y] = at(4.5 - a * a * (4.5 + pull * 1.5), a * (8 - pull)); dot(b, x, y, 1, Math.abs(a) < 0.18 ? "#5a3a20" : "#b07a44"); }
    const n = at(back - 1, 0), T = at(-pull * 1.5, 8 - pull), B = at(-pull * 1.5, -(8 - pull)); curve(b, T[0], T[1], (T[0] + n[0]) / 2, (T[1] + n[1]) / 2, n[0], n[1], 0.5, "#efe6cc"); curve(b, B[0], B[1], (B[0] + n[0]) / 2, (B[1] + n[1]) / 2, n[0], n[1], 0.5, "#efe6cc");
    if (arrow) drawArrow(b, n[0] + ux * 10, n[1] + uy * 10, ux, uy, 10);
  }
  function drawArrow(b, x, y, ux, uy, L = 10) { for (let i = 0; i <= L * 2; i++) { const k = i / 2; dot(b, x - ux * k, y - uy * k, 0.5, i < 3 ? "#c8d4dc" : "#8f5a30"); dot(b, x - ux * k, y - uy * k + 0.5, 0.5, i < 3 ? "#7c8c98" : "#4a2a18"); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) dot(b, x - ux * (L - i * 0.5) - uy * s * (1.5 - i * 0.2), y - uy * (L - i * 0.5) + ux * s * (1.5 - i * 0.2), 0.5, s < 0 ? "#e8e0cc" : "#d86050"); }
  const mid = (V, F) => { const [x, y] = V.toBuf(F.x + 0.5, F.y + 0.5); return [x, y - 8.75]; };
  /** 과녁에 꽂힌 화살 */
  const stuck = (b, c, h) => { const x = c[0] + h.x, y = c[1] + h.y; dot(b, x - 0.5, y - 0.5, 1.5, "#2b1810"); drawArrow(b, x, y, 0.9, 0.42, 6); };
  /** 팔씨름: 두 사람이 통 쪽으로 내민 손(사람 그림) 끝에서 팔뚝이 서고, 맞잡은 손이 기우는 만큼 넘어간다. a 왼쪽 사람, c 오른쪽 사람의 살빛 */
  const FIST = [".oooooo.", "oaaaccco", "oAaaccCo", "oaaocCco", "oAaoccCo", ".oooooo."];
  function drawArms(V, b, F, lean, a, c, tense) {
    const [x, y] = V.toBuf(F.x + 0.5, F.y + 0.5), j = tense ? Math.sin(now * 60) * 0.35 * tense : 0, hx = x + lean * 5 + j, hy = y - 15.5 + Math.abs(lean) * 5;
    for (const [s, q] of [[-1, a], [1, c]]) { const ex = x + s * 5, ey = y - 10; curve(b, ex - 1.5, ey - 1.5, (ex + hx) / 2 - 1.5 + s, (ey + hy) / 2 - 1, hx - 1.5, hy - 1.5, 3, "#2b1810"); }
    for (const [s, q] of [[-1, a], [1, c]]) { const ex = x + s * 5, ey = y - 10; curve(b, ex - 1, ey - 1, (ex + hx) / 2 - 1 + s, (ey + hy) / 2 - 0.5, hx - 1, hy - 1, 2, darker(q[0], 0.82)); curve(b, ex - 1, ey - 1.5, (ex + hx) / 2 - 1 + s, (ey + hy) / 2 - 1, hx - 1, hy - 1.5, 1.5, q[0]); }
    const C = { o: "#2b1810", a: a[0], A: darker(a[0], 0.82), c: c[0], C: darker(c[0], 0.82) }, X = Math.round(hx * 2) / 2 - 2, Y = Math.round(hy * 2) / 2 - 1.5; FIST.forEach((row, v) => [...row].forEach((k, u) => { if (k !== ".") { b.fillStyle = C[k]; b.fillRect(X + u / 2, Y + v / 2, 0.5, 0.5); } }));
  }
  const toneOf = (V, n) => (V.tones ? V.tones(n) : ["#e0a878", "#8a6a48"]);
  const lute = (V, b, sx, sy, sway = 0) => { const im = V.decor && V.decor("lute"); if (im) b.drawImage(im, Math.round((sx - 5 + sway) * 2) / 2, Math.round((sy - 17) * 2) / 2, 11, 12); };
  const NOTE_C = ["#d86050", "#e08a4a", "#e6b840", "#9ab84e", "#5aa07a", "#6490b0", "#7f78b8", "#b86a98"];
  /* 음표 도트 (한 글자 = 반 칸): o 바깥선 x 바탕 h 빛 d 그늘 */
  const NOTE = [".....ooo....", ".....oxxo...", ".....oxxxo..", ".....oxoxxo.", ".....oxooxxo", ".....oxo.oxo", ".....oxo.oxo", ".....oxo..o.", ".....oxo....", ".oooooxo....", "oxhhxxxo....", "oxhxxxxo....", "oxxxxxdo....", "oxxxxddo....", ".oodddo.....", "...ooo......"], noteC = {};
  const darker = (c, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  /** 음표 하나. x, y는 머리 한가운데. tail이면 꼬리 달린 짧은 음 */
  function note(b, x, y, p, tail) {
    const key = p + (tail ? "t" : ""); let c = noteC[key];
    if (!c) { c = noteC[key] = document.createElement("canvas"); c.width = 12; c.height = 16; const g = c.getContext("2d"), C = { o: "#2b1810", x: NOTE_C[p], h: "#fff4d8", d: darker(NOTE_C[p], 0.72) }; NOTE.forEach((row, j) => [...row].forEach((q, i) => { if (!tail && j < 8 && i > 7) return; if (q !== ".") { g.fillStyle = C[q]; g.fillRect(i, j, 1, 1); } })); }
    b.drawImage(c, Math.round(x * 2) / 2 - 2, Math.round(y * 2) / 2 - 6, 6, 8);
  }
  function drawFairMe(V, b, w) {
    const F = P.F, [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), c = mid(V, F);
    if (P.kind === "bow") {
      const hx = sx + 7, hy = sy - 12, tx = c[0] + (P.shot ? P.shot.x : P.ax), ty = c[1] + (P.shot ? P.shot.y : P.ay), L = Math.hypot(tx - hx, ty - hy) || 1, ux = (tx - hx) / L, uy = (ty - hy) / L, aim = P.ph === "draw";
      drawBow(b, hx, hy, aim || P.shot ? ux : 0.98, aim || P.shot ? uy : 0.18, aim ? P.pull : 0, aim || (P.ph === "stand" && P.hits.length < 3 && !P.over));
    } else if (P.kind === "arm") {
      const foe = w.npcs[P.foe[0]], k = G.walkers.get(P.foe[0]), near = k && Math.hypot(k.x - F.x - 1.5, k.y - F.y - 0.5) < 0.5; if (near || P.ph !== "stand") drawArms(V, b, F, P.lean || 0, toneOf(V, w.player), toneOf(V, foe), P.ph === "push" ? (P.mode === "surge" ? 2 : P.hold ? 1 : 0.4) : 0);
      const puff = P.ph === "push" && (P.mode === "slip" || P.mode === "tire") ? 1 : P.ph === "push" && P.grip < 0.25 ? -1 : 0; if (puff) { const [fx, fy] = V.toBuf(F.x + 0.5 + puff * 1, F.y + 0.5), q = now * 2 % 1; b.globalAlpha = 1 - q; dot(b, fx - puff * 5 - puff * q * 5, fy - 15 - q * 3, 2, "#ffffff"); dot(b, fx - puff * 4 - puff * q * 3, fy - 14 - q * 2, 1, "#ffffff"); b.globalAlpha = 1; }   /* 숨이 찬 쪽이 입김을 뿜는다 */
      if (P.ph === "push" && (P.mode === "wind" || P.mode === "surge")) { const [fx, fy] = V.toBuf(F.x + 1.5, F.y + 0.5); for (let i = 0; i < 3; i++) { const q = -2.2 + i * 0.6, z = 8 + (now * 14 % 3); dot(b, fx + Math.cos(q) * z, fy - 18 + Math.sin(q) * z * 0.8, 1, "#ffe08a"); } }
    } else if (P.kind === "song") {
      const live = P.ph === "play" && !P.over, bx = sx + 1, by = sy - 10; lute(V, b, sx, sy, live ? Math.sin(P.t / P.notes.beat * Math.PI) * 0.7 : 0);
      if (live) {
        const X = (t) => bx + 6 + (t - P.t) * 34, Y = (t, p) => by - 14 - p * 1.6 + Math.sin((t - P.t) * 3 + p) * 1.5, rx = bx + 6, k = P.ring / 0.25;
        b.globalAlpha = 0.35; for (let i = 0; i < 5; i++) for (let x = 0; x < 58; x += 1) dot(b, rx + x, by - 14 - i * 2.8 + Math.sin(x * 0.12 - now * 2) * 0.8, 0.5, "#fff4d8"); b.globalAlpha = 1;   /* 바람에 흐르는 다섯 줄 */
        for (let i = 0; i < 26; i++) dot(b, rx, by - 27 + i * 0.6, i % 2 ? 1 : 0.5, P.bad > 0 ? "#d86050" : k > 0 && P.ringS === 1 ? "#ffe08a" : "#ffffff");
        for (const n of P.notes) { const hold = P.long === n; if ((n.done && !hold) || n.t - P.t > LEAD) continue; const x = hold ? rx : X(n.t), y = Y(hold ? P.t : n.t, n.p), e = X(n.t + n.len); if (n.len && e > x) { b.fillStyle = NOTE_C[n.p]; b.globalAlpha = 0.7; b.fillRect(x, y - 1, Math.min(e, rx + LEAD * 34) - x, 2); b.globalAlpha = 1; } note(b, Math.round(x * 2) / 2, Math.round(y * 2) / 2, n.p, !n.len); }
        if (k > 0) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, z = 3 + (1 - k) * 7; b.globalAlpha = k; dot(b, rx + Math.cos(a) * z, by - 19 + Math.sin(a) * z, 1, P.ringS === 1 ? "#ffe08a" : "#ffffff"); b.globalAlpha = 1; }
      }
    } else if (P.kind === "cook") { const im = V.constructor && root.WorldView.icon(P.id), q = P.over ? 0 : Math.sin(P.t * 5) * 0.4; if (im) b.drawImage(im, c[0] - 5, c[1] - 1 + q, 10, 10); if (!P.over) for (let i = 0; i < 3; i++) { const u = (now * 0.8 + i / 3) % 1; b.globalAlpha = 0.6 * (1 - u); dot(b, c[0] - 3 + i * 3 + Math.sin(u * 6 + i) * 1.2, c[1] - 2 - u * 9, 1, "#ffffff"); b.globalAlpha = 1; } }
    else if (P.kind === "fish") { const y = c[1] + 1 - Math.min(1, P.t * 2) * 9; body(b, P.fish, c[0], y, P.over ? 0 : Math.sin(P.t * 14) * 0.2 * Math.max(0, 1 - P.t), false); V.tags.push([`${P.fish.cm}cm`, c[0], y - 9, P.over && P.rank === 0]); }
  }
  /** 겨루러 나와 자리에 선 주민의 몸짓과 손에 든 것. 놀이 하는 사람이 아니면 null */
  function seated(w, n, k) {
    if (!n.life || !n.life.feast || k.inside || (k.path && k.path.length)) return null;
    for (const F of G.fairs(w)) { if (F.town !== n.town) continue; const i = F.rivals.findIndex((q) => q[0] === n.id); if (i < 0) continue; const s = G.fairSeat(w, n); return s && Math.hypot(k.x - s[0] - 0.5, k.y - s[1] - 0.5) < 0.4 ? { F, i: F.seat ? F.seat.indexOf(n.id) : i, s: F.rivals[i][1], mine: !!(P && P.F === F), dir: k.dir } : null; }
    return null;
  }
  /** 주민의 활쏘기 한 바퀴: 당기고(0.4~1.5초) 쏘고 꽂힌다. 맞는 자리는 솜씨만큼 한가운데에 모인다 */
  function shotOf(F, i) { const cyc = 5.5, q = now + i * cyc / 2, [id, s] = F.rivals[i], h = (z) => G.hashN(id, Math.floor(q / cyc), z) % 1000 / 1000, r = (1 - s / 110) * 9 * h(1), a = h(2) * 6.28; return { t: q % cyc, x: Math.cos(a) * r, y: Math.sin(a) * r }; }
  /** 그 사람을 그린 바로 뒤에 (활 · 류트). 과녁과 날아가는 화살, 팔씨름 팔은 drawProp이 그린다 */
  function drawSeated(V, b, w, n, k, q) {
    const [sx, sy] = V.toBuf(k.x, k.y), F = q.F;
    if (F.kind === "bow" && q.i < 2) {
      const c = mid(V, F), h = shotOf(F, q.i), hx = sx + 7, hy = sy - 12, dx = c[0] + h.x - hx, dy = c[1] + h.y - hy, L = Math.hypot(dx, dy) || 1, on = !q.mine && h.t < 1.5;
      drawBow(b, hx, hy, dx / L, dy / L, on && h.t > 0.4 ? Math.min(1, (h.t - 0.4) / 0.8) : 0, q.mine || on || h.t > 3);
    } else if (F.kind === "song" && q.i < 1 && !q.mine) {
      lute(V, b, sx, sy, Math.sin(now * 5) * 0.6); for (let i = 0; i < 2; i++) { const u = (now * 0.45 + i / 2) % 1; b.globalAlpha = 1 - u; note(b, Math.round((sx + 6 + Math.sin(u * 5 + i * 2) * 4 + u * 6) * 2) / 2, Math.round((sy - 18 - u * 14) * 2) / 2, (Math.floor(now * 0.45 + i / 2) * 3 + n.id) % 8, true); b.globalAlpha = 1; }
    }
  }
  /** 소품. 과녁 · 통 · 걸상 · 상 */
  function drawProp(V, b, w, F) {
    const [x, y] = V.toBuf(F.x + 0.5, F.y + 0.5), im = V.decor && V.decor({ bow: "target", arm: "barrel", song: "bench", cook: "table", fish: "table" }[F.kind]); if (!im) return;
    b.fillStyle = "rgba(20,24,12,0.28)"; b.beginPath(); b.ellipse(x + 1, y + 4, im.width / 4 + 1, 2.6, 0, 0, Math.PI * 2); b.fill(); b.drawImage(im, Math.round((x - im.width / 4) * 2) / 2, y + 5 - im.height / 2, im.width / 2, im.height / 2);
    if (F.kind === "bow") {
      const c = mid(V, F);
      if (P && P.F === F) {
        for (const h of P.hits) if (!h.miss) stuck(b, c, h);
        const aim = P.ph === "draw", tx = c[0] + (P.shot ? P.shot.x : P.ax), ty = c[1] + (P.shot ? P.shot.y : P.ay);
      if (aim && P.pull > 0.3) { const a = 0.35 + P.pull * 0.6; const cy = ty + (1 - P.pull) * 20; b.globalAlpha = a; for (const [q, z] of [["#2b1810", 1.5], ["#ffffff", 0.5]]) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 2; k <= 4; k += 0.5) dot(b, tx + ux * k - z / 2, cy + uy * k - z / 2, z, q); dot(b, tx - 0.5, cy - 0.5, 1, "#ffffff"); b.globalAlpha = 1; }
      if (P.shot) { const [sx, sy] = V.toBuf(w.ppos.x, w.ppos.y), hx = sx + 7, hy = sy - 12, L = Math.hypot(tx - hx, ty - hy) || 1, ux = (tx - hx) / L, uy = (ty - hy) / L, k = clamp(P.t / 0.26, 0, 1), x = lerp(hx + 8, tx, k), y = lerp(hy, ty, k) - Math.sin(Math.PI * k) * 5; drawArrow(b, x, y, ux, uy + (0.5 - k) * -0.12); }
      } else for (let i = 0; i < Math.min(2, F.rivals.length); i++) {
        const n = w.npcs[F.rivals[i][0]], k = n && G.walkers.get(n.id); if (!k || !G.fairOpen(w, F) || !seated(w, n, k)) continue;
        const h = shotOf(F, i), [sx, sy] = V.toBuf(k.x, k.y), hx = sx + 15, hy = sy - 12, x1 = c[0] + h.x, y1 = c[1] + h.y, L = Math.hypot(x1 - hx, y1 - hy) || 1, u = (h.t - 1.5) / 0.3; if (u >= 1) stuck(b, c, h); else if (u >= 0) drawArrow(b, lerp(hx, x1, u), lerp(hy, y1, u) - Math.sin(Math.PI * u) * 5, (x1 - hx) / L, (y1 - hy) / L);
      }
    }
    if (F.kind === "arm" && !(P && P.F === F) && F.rivals.length > 1) { const [p, q] = F.rivals.map((r) => w.npcs[r[0]]), at = (n, s) => { const k = n && G.walkers.get(n.id); return k && Math.hypot(k.x - s[0] - 0.5, k.y - s[1] - 0.5) < 0.4; }; if (at(p, F.foe[0]) && at(q, F.foe[1])) { const c = now % 9, edge = (F.rivals[0][1] - F.rivals[1][1]) / 60; drawArms(V, b, F, c < 7 ? Math.sin(now * 1.3) * 0.35 - edge * c / 7 : -Math.min(1, 0.4 + (c - 7) * 3), toneOf(V, q), toneOf(V, p), c < 7 ? 1 : 0); } }
    if (F.kind === "fish") { const d = (w.towns[F.town].fair || {}).day === w.day && w.towns[F.town].fair.done[F.kind]; if (!d && !(P && P.F === F)) body(b, { id: ROWS[G.hashN(w.seed, w.day, F.town) % 8], cm: A.fishCm((F.rivals[0] || [0, 40])[1]) }, x, y - 7, 0, false); }
  }

  const Play = root.Play = { stay, posed, shift, get flow() { return P && P.kind === "stay" && P.met ? P.S.mins / REAL(P.S) : 0; }, get mate() { return P && P.kind === "stay" && P.S.mate != null ? P.S.mate : P && P.X ? P.mate : undefined; }, site, full: (w) => !!P && P.kind === "build" && (P.n >= capOf(w) || !pileLeft(w, P.key)), pileLeft, drawHeld, drawPile, drawHeap, fairStart, seated, drawSeated, drawProp, hop, step, press, ready, walkOff, stop, canFish, bankTo, bankSpot, wet, drawWater, drawTop, drawGauge, drawAngler, angling, pose, rollFish, begin,
    /* 손으로 하는 일(handwork.js)이 함께 쓰는 도구 */ kit: { clamp, lerp, rnd, snd, jolt, go, dust, chips, coin, sway, meter, closing, arrow, HUE, pic, put, dot, curve, logSide, LOG, LOGC, PLANK, PLANKC, SWEET, spray: (q) => drops.push(q), get now() { return now; }, get P() { return P; }, end: () => { P = null; } },
    get now() { return free() ? null : P; }, get load() { return P && P.ph === "carry" ? P : null; },   /* 메고 걷는 동안은 다른 일도 할 수 있다 */ get shoal() { return shoal; }, set shoal(v) { shoal = v; },
    cam: (w) => { if (P && P.kind === "bow" && w.ppos) return { x: P.F.x - 2.6, y: P.F.y }; if (!P || !w.ppos || P.kind !== "fish" || ["charge", "ready", "got"].includes(P.ph)) return null; const x = P.f && P.ph !== "wait" ? P.f.x : P.x, y = P.f && P.ph !== "wait" ? P.f.y : P.y; return x === undefined ? null : { x: lerp(w.ppos.x, x, 0.35), y: lerp(w.ppos.y, y, 0.35) }; } };
})(typeof window !== "undefined" ? window : globalThis);
