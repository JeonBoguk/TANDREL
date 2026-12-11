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
  function stage(box, h = 120) {
    const c = el("canvas", { class: "simcv", role: "img" });
    box.append(c);
    const dpr = root.devicePixelRatio || 1, W = Math.max(240, Math.min(520, box.clientWidth || 360));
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

  const HANDS = {
    // ---------------------------------------------------------------- 불·온도 지키기
    gauge: { name: "온도 지키기", how: "누르고 있으면 오르고, 떼면 내려간다. 초록 구간 안에 머물게 한다", play(ctx) {
      const S = stage(ctx.box), zone = widen(ctx.p.zone || [0.6, 0.8], ctx.ease), secs = ctx.p.secs || 5;
      let v = 0.15, hold = false, inside = 0, total = 0;
      ctx.press((down) => { hold = down; });
      return loop((dt, t) => {
        v = clamp(v + (hold ? 0.5 : -0.38) * dt + Math.sin(t * 7) * 0.02 * dt, 0, 1);
        if (t > 0.8) { total += dt; if (v >= zone[0] && v <= zone[1]) inside += dt; }
        const { g, W, H, col } = S, x0 = 16, w = W - 32, y = 44, h = 26;
        g.clearRect(0, 0, W, H);
        label(g, ctx.p.label || "온도", x0, 24, col.dim);
        bar(g, x0, y, w, h, col.bg); bar(g, x0 + zone[0] * w, y, (zone[1] - zone[0]) * w, h, col.zone + "55");
        bar(g, x0 + zone[0] * w, y, 2, h, col.zone); bar(g, x0 + zone[1] * w - 2, y, 2, h, col.zone);
        bar(g, x0 + v * w - 2, y - 6, 4, h + 12, v >= zone[0] && v <= zone[1] ? col.zone : col.warn);
        bar(g, x0, 96, w, 6, col.bg); bar(g, x0, 96, w * clamp(t / (secs + 0.8), 0, 1), 6, col.line);
        if (t >= secs + 0.8) ctx.done(total ? inside / total : 0);
      });
    } },
    // ---------------------------------------------------------------- 박자 맞추기
    rhythm: { name: "박자 맞추기", how: "오른쪽에서 오는 표시가 세로선에 닿을 때 누른다", play(ctx) {
      const S = stage(ctx.box), n = ctx.p.beats || 8, gap = 60 / (ctx.p.bpm || 90), lead = 1.6, win = 0.16 * ctx.ease;
      const notes = Array.from({ length: n }, (_, i) => ({ at: lead + i * gap, s: null }));
      let now = 0, flash = 0;
      ctx.press((down) => {
        if (!down) return;
        const cand = notes.filter((x) => x.s === null && Math.abs(x.at - now) <= win * 1.6).sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
        if (cand) { cand.s = clamp(1 - Math.abs(cand.at - now) / (win * 1.6), 0, 1); flash = cand.s > 0.5 ? 1 : -1; } else flash = -1;
      });
      return loop((dt, t) => {
        now = t;
        for (const x of notes) if (x.s === null && t > x.at + win * 1.6) x.s = 0;
        const { g, W, H, col } = S, hitX = 64, pxs = 150;
        g.clearRect(0, 0, W, H);
        bar(g, 0, 40, W, 34, col.bg);
        bar(g, hitX - 2, 30, 4, 54, flash > 0 ? col.zone : flash < 0 ? col.bad : col.line);
        flash *= 0.9; if (Math.abs(flash) < 0.05) flash = 0;
        for (const x of notes) { const px = hitX + (x.at - t) * pxs; if (px < -10 || px > W + 10) continue; bar(g, px - 6, 46, 12, 22, x.s === null ? col.accent : x.s > 0.5 ? col.zone : col.dim); }
        const hit = notes.filter((x) => x.s !== null).length;
        label(g, `${hit} / ${n}`, W - 16, 24, col.dim, "right");
        if (notes.every((x) => x.s !== null) && t > notes[n - 1].at + 0.5) ctx.done(notes.reduce((s, x) => s + x.s, 0) / n);
      });
    } },
    // ---------------------------------------------------------------- 때 맞추기
    timing: { name: "때 맞추기", how: "움직이는 바늘이 초록 구간에 올 때 한 번 누른다", play(ctx) {
      const S = stage(ctx.box), zone = widen(ctx.p.zone || [0.65, 0.8], ctx.ease), sp = (ctx.p.speed || 1) * 0.55 * (2 - ctx.ease);
      let v = 0, dir = 1, stopped = null;
      ctx.press((down) => {
        if (!down || stopped !== null) return;
        stopped = v;
        const m = (zone[0] + zone[1]) / 2, half = (zone[1] - zone[0]) / 2;
        const s = v >= zone[0] && v <= zone[1] ? 1 - (Math.abs(v - m) / half) * 0.3 : clamp(0.6 - Math.min(Math.abs(v - zone[0]), Math.abs(v - zone[1])) * 4, 0, 0.6);
        setTimeout(() => ctx.done(s), 500);
      });
      return loop((dt, t) => {
        if (stopped === null) { v += dir * sp * dt; if (v > 1) { v = 1; dir = -1; } if (v < 0) { v = 0; dir = 1; } if (t > 12) { stopped = v; ctx.done(0); } }
        const { g, W, H, col } = S, x0 = 16, w = W - 32, y = 44, h = 26;
        g.clearRect(0, 0, W, H);
        label(g, ctx.p.label || "알맞은 때", x0, 24, col.dim);
        bar(g, x0, y, w, h, col.bg); bar(g, x0 + zone[0] * w, y, (zone[1] - zone[0]) * w, h, col.zone + "55");
        const on = v >= zone[0] && v <= zone[1];
        bar(g, x0 + v * w - 2, y - 6, 4, h + 12, stopped !== null ? (on ? col.zone : col.bad) : col.text);
      });
    } },
    // ---------------------------------------------------------------- 계량
    measure: { name: "계량", how: "누르고 있으면 차오른다. 표시선에 가깝게 맞추고 ‘다 됐다’를 누른다. 넘치면 안 된다", play(ctx) {
      const S = stage(ctx.box), target = ctx.p.target || 0.6, sp = (ctx.p.speed || 0.5) * (2.1 - ctx.ease), tol = 0.03 * ctx.ease;
      let v = 0, hold = false, over = false;
      ctx.press((down) => { hold = down; });
      const ok = el("button", { type: "button", class: "wbtn" }, "다 됐다 (Enter)");
      const finish = () => { const d = Math.abs(v - target); ctx.done(v > target + tol * 2 ? clamp(0.5 - (v - target) * 3, 0, 0.5) : clamp(1 - Math.max(0, d - tol) * 4, 0, 1)); };
      ok.addEventListener("click", finish); ctx.box.append(ok); ctx.onEnter(finish);
      return loop((dt) => {
        if (hold) v = clamp(v + sp * dt * (0.6 + v), 0, 1.05);
        over = v > target + tol * 2;
        const { g, W, H, col } = S, x0 = 16, w = W - 32, y = 44, h = 26;
        g.clearRect(0, 0, W, H);
        label(g, ctx.p.label || "양", x0, 24, col.dim);
        bar(g, x0, y, w, h, col.bg); bar(g, x0, y, Math.min(1, v) * w, h, over ? col.bad : col.accent);
        bar(g, x0 + target * w - 1, y - 8, 2, h + 16, col.text);
        bar(g, x0 + (target - tol) * w, y + h + 4, tol * 2 * w, 3, col.zone);
      });
    } },
    // ---------------------------------------------------------------- 선 따라가기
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
        const { g, col } = S;
        g.clearRect(0, 0, W, H); bar(g, 0, 0, W, H, col.bg);
        g.lineWidth = tol * 2; g.lineCap = "round"; g.strokeStyle = col.line + "66"; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.lineWidth = 3; g.strokeStyle = col.zone; g.beginPath(); pts.slice(0, Math.max(1, next)).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.fillStyle = col.accent; g.beginPath(); g.arc(pts[0][0], pts[0][1], 9, 0, 7); g.fill();
        g.strokeStyle = col.text; g.lineWidth = 2; g.beginPath(); g.arc(pts[N - 1][0], pts[N - 1][1], 9, 0, 7); g.stroke();
      });
    } },
    // ---------------------------------------------------------------- 연마
    grind: { name: "연마", how: "←와 →(또는 화면 왼쪽·오른쪽)를 번갈아 고르게 누른다", play(ctx) {
      const S = stage(ctx.box), n = ctx.p.n || 14, secs = (ctx.p.secs || 6) * ctx.ease;
      let side = null, good = 0, slip = 0, last = 0, gaps = [], t0 = 0;
      const hit = (s) => { if (side === s) { slip++; return; } if (last) gaps.push(t0 - last); last = t0; side = s; good++; };
      ctx.side(hit);
      S.c.addEventListener("pointerdown", (e) => { const r = S.c.getBoundingClientRect(); hit(e.clientX - r.left < r.width / 2 ? "L" : "R"); });
      return loop((dt, t) => {
        t0 = t;
        const { g, W, H, col } = S;
        g.clearRect(0, 0, W, H);
        bar(g, 0, 0, W / 2 - 2, 84, side === "L" ? col.line : col.bg); bar(g, W / 2 + 2, 0, W / 2 - 2, 84, side === "R" ? col.line : col.bg);
        label(g, "←", W / 4, 50, col.text, "center"); label(g, "→", (W * 3) / 4, 50, col.text, "center");
        bar(g, 16, 96, W - 32, 6, col.bg); bar(g, 16, 96, (W - 32) * clamp(good / n, 0, 1), 6, col.zone);
        bar(g, 16, 108, (W - 32) * clamp(1 - t / secs, 0, 1), 3, col.line);
        if (good >= n || t >= secs) {
          const m = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 1, sd = gaps.length ? Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length) : 1;
          ctx.done(clamp(good / n, 0, 1) * (0.65 + 0.35 * clamp(1 - sd / Math.max(0.05, m), 0, 1)) * Math.pow(0.95, slip));
        }
      });
    } },
    // ---------------------------------------------------------------- 피하고 받아치기 (전투와 대응)
    react: { name: "피하고 받아치기", how: "공격이 날아오는 화살표 쪽(← → ↓)으로 피한 뒤, 틈이 보이면 Space로 받아친다 (판을 눌러도 된다)", play(ctx) {
      const S = stage(ctx.box, 130), rounds = ctx.p.rounds || 4, win = 0.75 * ctx.ease;
      const dirs = [["L", "→"], ["R", "←"], ["U", "↓"]]   /* 공격이 날아오는 쪽에 그 움직임 방향 화살표를 그린다: 화살표 방향으로 피하면 된다 (예전엔 오는 쪽을 가리켜 반대로 눌러야 해서 헷갈렸다) */, away = { L: "R", R: "L", U: "D" };
      let r = 0, sum = 0, phase = "warn", t0 = 0, cur = null, msg = "", dodge = 0;
      const next = () => { cur = dirs[Math.floor(Math.random() * 3)]; phase = "warn"; t0 = performance.now(); msg = ""; };
      const score = (s) => { sum += s; r++; if (r >= rounds) setTimeout(() => ctx.done(sum / rounds), 300); else setTimeout(next, 450); phase = "rest"; };
      ctx.side((s) => { if (phase !== "warn") return; const dt = (performance.now() - t0) / 1000; if (s === away[cur[0]] || (cur[0] === "U" && s === "D")) { dodge = clamp(1 - Math.max(0, dt - 0.3) / win, 0.3, 1); phase = "counter"; t0 = performance.now(); msg = "피했다! 틈을 노린다"; } else { msg = "맞았다"; score(0); } });
      ctx.press((down) => { if (!down) return; if (phase === "counter") { const dt = (performance.now() - t0) / 1000; const ok = dt > 0.35 && dt < 0.35 + win; msg = ok ? "받아쳤다!" : "헛손질"; score(dodge * (ok ? 1 : 0.5)); } });
      // 판을 누르면 그쪽으로 피한다, 피한 뒤에는 아무 데나 받아치기
      S.c.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); const b = S.c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        if (phase === "counter") { ctx.pressNow(); return; } ctx.sideNow(y - 0.5 > Math.abs(x - 0.5) ? "D" : x < 0.5 ? "L" : "R"); });   /* 피할 쪽(왼쪽 · 오른쪽 · 아래)을 누른다 */
      next();
      return loop(() => {
        const { g, W, H, col } = S, now = (performance.now() - t0) / 1000;
        g.clearRect(0, 0, W, H); bar(g, 0, 0, W, H, col.bg);
        if (phase === "warn" && now > win + 0.3) { msg = "맞았다"; score(0); }
        if (phase === "counter" && now > 0.35 + win + 0.3) { msg = "틈을 놓쳤다"; score(dodge * 0.4); }
        if (cur && phase === "warn") { label(g, cur[1], cur[0] === "L" ? 40 : cur[0] === "R" ? W - 40 : W / 2, cur[0] === "U" ? 50 : 78, col.bad, "center", 44); bar(g, W / 2 - 60, 90, 120 * clamp(1 - now / (win + 0.3), 0, 1), 4, col.warn); }
        if (phase === "counter") { const open = now > 0.35 && now < 0.35 + win; bar(g, W / 2 - 30, 50, 60, 30, open ? col.zone : col.line); label(g, open ? "지금!" : "…", W / 2, 70, col.text, "center"); }
        label(g, msg, W / 2, 118, col.dim, "center"); label(g, `${r} / ${rounds}`, W - 12, 20, col.dim, "right");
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
      const hitMe = (why) => { if (me.inv > 0 || over) return false; hits++; me.inv = 0.9; msg = why || "맞았다!"; if (hits >= maxHit) { msg = "쓰러졌다…"; end(); } return true; };
      const dmgTo = (f, d, k) => { const opp = k && EL[k] && EL[k].opp === f.kind; f.hp -= d * (opp ? 1.5 : 1); if (f.hp <= 0) msg = `${P.foe || "적"} 하나를 쓰러뜨렸다`; };
      const live = () => foes.filter((f) => f.hp > 0);
      const nearest = () => live().reduce((a, b) => (!a || Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a), null);
      const cdOf = () => Math.max(2, (cel() ? 6 : 4) - (lv() - 1) * 0.8);
      const special = () => {
        if (spec > 0 || over) return; spec = cdOf(); const k = cel(), d = (P.dmg || 1) + lv();
        if (!k) { for (const a of [-0.25, 0, 0.25]) mybolts.push({ x: me.x, y: me.y - 8, vx: Math.sin(a) * 320, vy: -Math.cos(a) * 320, dmg: (P.dmg || 1) + 1, k: null }); msg = "세 갈래 공격!"; return; }
        msg = `${EL[k].special}!`;
        if (k === "fire") { const f = nearest(); if (f) { fx.push({ x: f.x, y: f.y, t: 0.5, ring: 44, color: EL.fire.color }); for (const g of live()) if (Math.hypot(g.x - f.x, g.y - f.y) < 44) { dmgTo(g, d, k); g.burn = 2; } } }
        else if (k === "frost") for (const g of live()) { g.frozen = 2 + lv() * 0.4; if (g.kind === "fire") dmgTo(g, 1, k); }
        else if (k === "storm") { live().sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)).slice(0, 3).forEach((g, i) => { dmgTo(g, d, k); fx.push({ x: g.x, y: g.y, t: 0.35, bolt: true, color: EL.storm.color, from: i ? null : me }); }); }
        else if (k === "earth") wall = 3.5 + lv() * 0.5;
        else if (k === "wind") { const k0 = shots.length; shots.length = 0; warns.length = 0; fx.push({ x: me.x, y: me.y, t: 0.5, ring: 80, color: EL.wind.color }); msg = `돌개바람! (${k0}개를 흩었다)`; }
        else if (k === "verdant") for (const g of live()) g.rooted = 2.5 + lv() * 0.4;
        else if (k === "light") { if (hits > 0) hits--; fx.push({ x: me.x, y: me.y, t: 0.6, ring: 20, color: EL.light.color }); msg = "치유의 빛!"; }
        else if (k === "shadow") { const h = ctx.held || {}; const dx = (h.R ? 1 : 0) - (h.L ? 1 : 0), dy = (h.D ? 1 : 0) - (h.U ? 1 : 0); me.x = clamp(me.x + (dx || (Math.random() < 0.5 ? -1 : 1)) * 70, 8, S.W - 8); me.y = clamp(me.y + dy * 40, S.H * 0.45, S.H - 8); me.inv = 1.2; }
      };
      ctx.press((down) => { if (down) special(); });
      ctx.num && ctx.num((k) => { if (mine[k - 1]) { cur = k - 1; msg = `${EL[mine[cur].id].name} 마법으로`; } });
      // 휴대폰: 특기 버튼과 속성 버튼
      const row = el("div", { class: "row", style: "gap:4px;flex-wrap:wrap;margin-top:6px" }), small = "padding:4px 8px;min-height:32px;font-size:13px";
      const sbtn = el("button", { type: "button", class: "wbtn", style: small }, "특기 (Space)"); sbtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); special(); }); row.append(sbtn);
      mine.forEach((m, i) => { const b = el("button", { type: "button", class: "wbtn", style: `${small};border-color:${EL[m.id].color}` }, `${i + 1} ${EL[m.id].name}`); b.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); cur = i; msg = `${EL[m.id].name} 마법으로`; }); row.append(b); });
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
            if (f.burn > 0) { f.burn -= dt; f.hp -= dt * 0.5; if (f.hp <= 0) msg = `${P.foe || "적"} 하나가 불길에 쓰러졌다`; }
            if (f.frozen > 0) { f.frozen -= dt; continue; }
            if (f.rooted > 0) { f.rooted -= dt; continue; }
            f.x += f.dir * 30 * dt; if (f.x < 16 || f.x > W - 16) f.dir *= -1;
            f.cd -= dt; if (f.cd <= 0) attack(f);
          }
          // 경고 뒤에 오는 것들
          for (let i = warns.length - 1; i >= 0; i--) {
            const A2 = warns[i]; A2.t -= dt; if (A2.t > 0) continue; warns.splice(i, 1);
            if (A2.type === "aim") { if (A2.f.hp > 0) shoot(A2.f.x, A2.f.y + 8, A2.a, 360 * slowE, "bullet"); }
            else if (A2.type === "bolt") { fx.push({ x: A2.x, y: 0, t: 0.25, column: 8, color: EL.storm ? EL.storm.color : col.warn }); if (Math.abs(me.x - A2.x) < 10) hitMe("벼락에 맞았다!"); }
            else if (A2.type === "rock") { fx.push({ x: A2.x, y: A2.y, t: 0.3, ring: 16, color: EL.earth ? EL.earth.color : col.line }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 16 && !(wall > 0 && Math.abs(me.x - A2.x) < 30)) hitMe("바위에 깔렸다!"); }
            else if (A2.type === "root") { fx.push({ x: A2.x, y: A2.y, t: 0.5, ring: 12, color: EL.verdant ? EL.verdant.color : col.zone }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 13 && me.inv <= 0) { me.root = 1; hitMe("뿌리에 묶였다!"); } }
            else if (A2.type === "beam") { fx.push({ x: A2.x, y: 0, t: 0.35, column: A2.wide, color: EL.light ? EL.light.color : col.text }); if (Math.abs(me.x - A2.x) < A2.wide / 2 + 4 && !(wall > 0)) hitMe("빛줄기에 맞았다!"); }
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
            if (Math.hypot(b.x - me.x, b.y - me.y) < me.r + rr) { if (hitMe()) { if (b.kind === "shard") { me.slow = 1.5; msg = "얼어서 몸이 굳는다!"; } } shots.splice(i, 1); }
          }
          // 내 탄
          for (let i = mybolts.length - 1; i >= 0; i--) {
            const b = mybolts[i]; b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.y < -10 || b.x < -10 || b.x > W + 10) { mybolts.splice(i, 1); continue; }
            const f = foes.find((x) => x.hp > 0 && Math.hypot(x.x - b.x, x.y - b.y) < 10); if (f) { dmgTo(f, b.dmg, b.k); mybolts.splice(i, 1); }
          }
          for (let i = fx.length - 1; i >= 0; i--) { fx[i].t -= dt; if (fx[i].t <= 0) fx.splice(i, 1); }
          if (!live().length) { msg = "모두 물리쳤다!"; end(); }
          if (t >= dur) { msg = "싸움이 끝났다"; end(); }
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
  let cur = null;
  /** 업무를 시작한다. host 안에 그린다. onEnd({scores} | {auto:true} | null) */
  function run(host, wk, lv, onEnd, extra = {}) {
    stop();
    const steps = wk.steps, scores = [];
    const ease = 1 + 0.18 * (Math.max(1, lv) - 1);
    const st = { wk, i: 0, cleanup: null, pressCb: null, sideCb: null, enterCb: null, keyDown: null, keyUp: null, onEnd, held: { L: false, R: false, U: false, D: false } };
    const dirOf = (e) => (/^(arrowleft|a)$/i.test(e.key) ? "L" : /^(arrowright|d)$/i.test(e.key) ? "R" : /^(arrowup|w)$/i.test(e.key) ? "U" : /^(arrowdown|s)$/i.test(e.key) ? "D" : null);
    cur = st;
    const head = el("div", { class: "simhead" }), body = el("div", { class: "simbody" }), how = el("div", { class: "simhow small muted" }), foot = el("div", { class: "simfoot" });
    host.replaceChildren(head, how, body, foot);
    /* 손에 익은 대로 맡기기: 손맛 단계에만, 누르는 칸에서 떨어진 오른쪽 위에 작게 (휴대폰에서 잘못 눌리지 않게) */
    const autoBtn = el("button", { type: "button", class: "wbtn simauto", onclick: () => end({ auto: true }) }, "손에 익은 대로 맡기기");
    const chips = () => head.replaceChildren(el("b", null, wk.name), autoBtn, el("div", { class: "chips" }, steps.map((s, i) => el("span", { class: "chip" + (i === st.i ? " accent" : "") + (i < st.i ? " done" : "") }, `${i + 1}. ${s.name}${i < st.i ? ` ${Math.round(scores[i] * 100)}` : ""}`))));
    foot.append(el("button", { type: "button", class: "wbtn", onclick: () => end(null) }, "그만두기"));
    const press = (down) => st.pressCb && st.pressCb(down);
    body.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || !st.pressCb) return; e.preventDefault(); press(true); });
    root.addEventListener("pointerup", st.pu = () => press(false));
    st.keyDown = (e) => {
      if (e.key === "Escape") { stop(); return; } // Esc는 ui가 메뉴를 닫는다
      e.stopImmediatePropagation();
      if (e.key === " " || e.code === "Space") { e.preventDefault(); if (!e.repeat) press(true); }
      else if (e.key === "Enter") { e.preventDefault(); st.enterCb && st.enterCb(); }
      else if (/^[1-8]$/.test(e.key) && st.numCb) { e.preventDefault(); st.numCb(+e.key); }
      else if (dirOf(e)) { e.preventDefault(); st.held[dirOf(e)] = true; if (!e.repeat) st.sideCb && st.sideCb(dirOf(e)); }
      else if (/^(arrowleft|a)$/i.test(e.key)) { e.preventDefault(); st.sideCb && st.sideCb("L"); }
      else if (/^(arrowright|d)$/i.test(e.key)) { e.preventDefault(); st.sideCb && st.sideCb("R"); }
      else if (/^(arrowup|w)$/i.test(e.key)) { e.preventDefault(); st.sideCb && st.sideCb("U"); }
      else if (/^(arrowdown|s)$/i.test(e.key)) { e.preventDefault(); st.sideCb && st.sideCb("D"); }
    };
    st.keyUp = (e) => { if (e.key === " " || e.code === "Space") { e.stopImmediatePropagation(); press(false); } else if (dirOf(e)) { e.stopImmediatePropagation(); st.held[dirOf(e)] = false; } };
    root.addEventListener("keydown", st.keyDown, true); root.addEventListener("keyup", st.keyUp, true);
    function begin() {
      chips();
      const s = steps[st.i], hand = HANDS[s.tool];
      autoBtn.hidden = s.craft === false;
      st.pressCb = st.sideCb = st.enterCb = st.numCb = null;
      const keyWord = ["rhythm", "timing", "measure"].includes(s.tool) ? (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? " (화면을 누른다)" : " (Space 또는 이 판을 클릭)") : "";   /* 무엇을 누르는지 적혀 있지 않았다 */
      how.textContent = `${s.name}: ${hand.how}${keyWord}`;
      body.replaceChildren();
      let finished = false;
      const lvEase = ease * ([1.25, 1, 0.8][(s.p || {}).level ?? 1] || 1); // 단계 난이도(직업 만들기에서 고른 것)
      st.cleanup = hand.play({ box: body, p: s.p || {}, lv, ease: lvEase, client: extra.client || null, vocab: extra.vocab || null, held: st.held,
        press: (cb) => { st.pressCb = cb; }, num: (cb) => { st.numCb = cb; }, side: (cb) => { st.sideCb = cb; }, onEnter: (cb) => { st.enterCb = cb; },
        pressNow: () => st.pressCb && st.pressCb(true), sideNow: (s) => st.sideCb && st.sideCb(s),
        done: (score) => { if (finished || cur !== st) return; finished = true; if (st.cleanup) st.cleanup(); scores[st.i] = clamp(score, 0, 1); st.i++; if (st.i >= steps.length) { chips(); end({ scores }); } else setTimeout(() => cur === st && begin(), 350); } });
    }
    function end(res) { if (cur !== st) return; stop(); onEnd(res); }
    begin();
  }
  function stop() {
    if (!cur) return;
    const st = cur; cur = null;
    if (st.cleanup) st.cleanup();
    root.removeEventListener("keydown", st.keyDown, true); root.removeEventListener("keyup", st.keyUp, true); root.removeEventListener("pointerup", st.pu);
  }
  const running = () => !!cur;
  root.Sims = { run, stop, running, register, HANDS };
})(typeof window !== "undefined" ? window : globalThis);
