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
  const css = (name) => (root.getComputedStyle ? getComputedStyle(document.querySelector(".simcard") || document.documentElement).getPropertyValue(name).trim() : "") || "#888";   /* 일터 글 판 안이면 그 판의 색 */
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
  const narrow = ([a, b], k) => (k === 1 ? [a, b] : widen([a, b], k));
  /** 일터 설비(cond.gear)는 판정 폭을 넓히고, 무딘 연장(cond.dull)은 좁힌다 */
  const gearK = (c, k) => ((c.gear || {})[k] || 1) * ((c.matFx || {})[k] || 1) * (c.dull ? 0.8 : 1);   // 단단한 재료는 구간이 좁다

  /** 글자 무늬: 씨앗 문자열로 정해지는 5×5 좌우 대칭 도트 (낯선 문자, 증상, 기도문 표식) */
  function glyph(seed) {
    let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const cells = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { h = Math.imul(h ^ (h >>> 13), 1274126177); if ((h >>> 8) % 100 < 48) { cells.push([x, y]); if (x < 2) cells.push([4 - x, y]); } }
    return cells.length < 5 ? glyph(seed + "+") : cells;
  }

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* 말 고르기: 손님의 성격이 원하는 말투. 성격 수치 → 말투와 겉으로 보이는 기색. say는 내가 먼저 꺼내는 말이라 어느 기색 앞에서도 말이 된다 */
  const TONES = [
    { id: "warm", name: "다정하게", say: "와 주셔서 고마워요. 편하게 계세요.", trait: "kindness", cue: ["눈치를 보며 머뭇거린다", "작은 목소리로 겨우 말을 꺼낸다"] },
    { id: "plain", name: "솔직하게", say: "돌려 말하지 않을게요. 본론부터요.", trait: "bravery", cue: ["팔짱을 끼고 본론을 기다린다", "단도직입적으로 묻는다"] },
    { id: "polite", name: "정중하게", say: "귀한 걸음 해 주셨습니다.", trait: "ambition", cue: ["고개를 꼿꼿이 들고 있다", "자기 체면을 신경 쓰는 눈치다"] },
    { id: "calm", name: "차분하게", say: "걱정 마세요. 하나씩 차근차근 짚어 드릴게요.", trait: "greed", cue: ["주위를 두리번거리며 불안해한다", "손익을 따지듯 말을 아낀다"] },
  ];

  /* ================================================================ 일터 판 (B안: 탄 호두나무 바탕 · 크림색 테두리 상자 하나 · 도트 그림. 색은 UI '밤의 등불' 판과 같다)
   * 일자리(모루 · 솥 · 화덕 · 그루터기 …)는 흰 단색, 만드는 물건만 색이 있다. 만드는 물건의 모양이 곧 진행도다
   * (쇠막대 → 도끼날, 반죽 → 노릇한 빵, 통나무 → 장작, 바위 → 깨진 돌과 광석, 맨땅 → 고랑).
   * 누를 표시(박자 길 · 바늘 판)는 상자 위쪽 한 줄. 맞으면 흔들림 · 번쩍임 · 불똥 · 쇳소리, 놓치면 붉은 테두리와 둔탁한 소리 */
  const INK = "#17110c", WHITE = "#efe7d2", DIM = "#8a7a62", FAINT = "#3a2e22", HEAT = ["#c8661c", "#f09a30", "#ffe9a0"], GOOD = "#92ba70", BAD = "#d8574a";
  const COL = { "#": WHITE, o: INK, s: "#9a9aa6", d: "#55565e", h: "#ad8a68", H: "#7f5c45", a: HEAT[0], b: HEAT[1], c: HEAT[2],
    n: "#caa674", m: "#9c784e", e: "#5e4230", y: "#d6bc66", q: "#e8dcc6", g: "#548050", G: "#92ba70", w: "#4a7c9c", W: "#86b2c6", r: "#b45a4a", R: "#6a2a2c", k: "#3a2c24", x: DIM };
  /* 도트 그림: 글자 하나가 한 칸 (빈칸은 비움) */
  const BIT = {
    anvil: ["  ######################  ", "##########################", "  ######################  ", "        ##########        ", "         ########         ", "         ########         ", "       ############       ", "     ################     ", "     ################     "],
    stump: ["   ################   ", " ####oooooooooooo#### ", "##o################o##", " ####oooooooooooo#### ", "  ##################  ", "  ##o#####o######o##  ", "  ##o#####o######o##  ", "  ##o#####o######o##  ", " #################### "],
    pot: ["  ################  ", " #oooooooooooooooo# ", "####################", " ################## ", "####################", "####################", "####################", " ################## ", "  ################  ", "   ##          ##   "],
    oven: ["        ########        ", "     ##############     ", "   ##################   ", "  ####################  ", " ###################### ", " ######oooooooooo###### ", "######oooooooooooo######", "######oooooooooooo######", "######oooooooooooo######", "######oooooooooooo######", "########################", "##o####o####o####o####o#", "########################"],
    stove: ["############################", "############################", " ##oooooooooooooooooooooo## ", " ##oooooooooooooooooooooo## ", " ######################## ", " ##                    ## ", " ##                    ## "],
    pan: ["##oooooooooooo##           ", " ############## ##########", "  ############             "],
    table: ["################################", "################################", "  ###                    ###  ", "  ###                    ###  ", "  ###                    ###  ", "  ###                    ###  ", "  ###                    ###  "],
    stone: ["   ####################   ", "  ######################  ", "  ######################  ", "                          ", "##########################", " ###                  ### ", " ###                  ### ", " ###                  ### "],
    bucket: ["##            ##", " ##          ## ", " ############## ", "################", "#oWWWWWWWWWWWWo#", "################", " ############## ", " ##o########o## ", " ############## ", "  ############  "],
    holder: ["   ######   ", "############", "  ########  ", "    ####    ", "    ####    ", "  ########  ", "############"],
    mortar: ["#oooooooooooooooo#", "##################", " ################ ", "  ##############  ", "    ##########    ", "   ############   ", "  ##############  "],
    /* 일터 설비 (game.js GEAR): 바닥 양 끝에 놓인다. 일자리와 달리 나무 · 가죽 · 쇠 제 빛깔 */
    bellows: ["hh                 ", " hhh               ", "  hnnnnnnnnnnn     ", "  nmmmmmmmmmmmnn   ", " nmmmmmmmmmmmmmmn##", " nmmmmmmmmmmmmmmn##", "  nmmmmmmmmmmmnn   ", "  hnnnnnnnnnnn     ", " hhh               ", "hh                 "],
    wheel: ["     ######      ", "   ##ssssss##    ", "  #ssssssssss#   ", " #ssssssssssss#  ", " #ssssdddsssss#  ", " #sssddHddssss#hh", " #ssssdddsssss# h", " #ssssssssssss#  ", "  #ssssssssss#   ", "   ##ssssss##    ", "  hh  ####  hh   ", "  hh   WW   hh   ", " hhhhhhhhhhhhhh  ", " hh          hh  "],
    rolling: ["   nnnnnnnnnnnn   ", "hhhnnnnnnnnnnnnhhh", "HHHmmmmmmmmmmmmHHH", "   mmmmmmmmmmmm   "],
    ladle: ["     ss ", "     s  ", "    s   ", "    s   ", " mmmmmm ", "mnnnnnnm", "mnnnnnnm", "mnnnnnnm", " mmmmmm "],
    lamp: ["   cc   ", "  cbbc  ", "   ba   ", "   oo   ", " ssssss ", "ssssssss", " ssssss ", "   ss   ", "  ssss  "],
    censer: ["    q   ", "   q    ", "    q   ", "  ssss  ", " sddddds", "sddddddd", " ssssss ", "   ss   ", "  ssss  "],
    candles: [" c  c  c ", " b  b  c ", " q  q  b ", " q  q  q ", " q  q  q ", " yyyyyyy ", "    y    ", "    y    ", "    y    ", "   yyy   ", "  yyyyy  "],
    brushpot: ["      hy", "     h  ", "     h  ", "    h   ", "    H   ", " ###### ", "#oooooo#", "#kkkkkk#", "#kkkkkk#", " ###### "],
    hammer2: ["                #cc#", "                ssss", "                ssss", "hhhhhhhhhhhhhhhhssss", "HHHHHHHHHHHHHHHHssss", "                ssss", "                dddd", "                dddd"],
    /* 연장 (자루가 +x 쪽으로, 머리는 끝) */
    hammer: ["                ####", "                ####", "                ####", "####################", "####################", "                ####", "                ####", "                ####"],
    axe: ["                    ", "                    ", "               ##   ", "####################", "####################", "              ######", "             #######", "             #######", "              ######"],
    pick: ["             ##     ", "              ##    ", "               ###  ", "####################", "####################", "               ###  ", "              ##    ", "             ##     "],
    hoe: ["                    ", "                    ", "                    ", "####################", "####################", "                ####", "                ####", "               #####", "               #####"],
    /* 쇠가 도끼날이 되어 가는 네 모습 (a 겉 · b 속 · c 날) */
    s0: ["abbbbbbbba ", "bbbbbbbbbbc", "abbbbbbbba "],
    s1: ["abbbbbbbb  ", "bbbbbbbbbc ", "obbbbbbbbbc", "bbbbbbbbbc ", "abbbbbbbb  "],
    s2: ["abbbbbb    ", "bbbbbbbc   ", "bbbbbbbbc  ", "obbbbbbbbc ", "bbbbbbbbc  ", "bbbbbbbc   ", "abbbbbb    "],
    s3: ["aabbbbb    ", "abbbbbbbc  ", "bbbbbbbbc  ", "bbbbbbbbbc ", "obbbbbbbbc ", "bbbbbbbbbc ", "bbbbbbbbc  ", "abbbbbbbc  ", "aabbbbb    "],
    blade: ["aabbbbbbbbbbbbbbbbbbbb  ", "bbbbbbbbbbbbbbbbbbbbbbbc", "cccccccccccccccccccccc  "],
    /* 사람 (붙잡기): 나는 흰색, 도둑은 잿빛에 검은 복면 */
    me: ["   ####   ", "  ######  ", "  ######  ", "  ######  ", "   ####   ", " ######## ", "##########", "## #### ##", "## #### ##", "## #### ##", "   ####   ", "  ##  ##  ", "  ##  ##  ", "  ##  ##  ", " ###  ### "],
    thief: ["   ssss   ", "  ssssss  ", "  oooooo  ", "  ssssss  ", "   ssss   ", " ssssssss ", "ssssssssss", "ss ssss ss", "ss ssss ss", "c  ssss  c", "   ssss   ", "  ss  ss  ", "  ss  ss  ", "  ss  ss  ", " sss  sss "],
  };
  const bcache = {};
  /** 그림 한 장 (색 바꾸기 re = { 글자: 색 }) */
  function bsprite(name, re) {
    const key = name + (re ? JSON.stringify(re) : "");
    if (bcache[key]) return bcache[key];
    const rows = BIT[name], c = document.createElement("canvas"); c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
    const x = c.getContext("2d"), full = (i, j) => rows[j] && rows[j][i] && rows[j][i] !== " "; rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== " ") { x.fillStyle = (re && re[ch]) || (ch === "#" ? (!full(i, j - 1) || !full(i - 1, j) ? "#d8c49c" : !full(i, j + 1) || !full(i + 1, j) ? "#6e563c" : "#a88c66") : COL[ch]) || WHITE; x.fillRect(i, j, 1, 1); } }));   /* 일자리도 게임 그림처럼 세 톤: 빛은 왼쪽 위 */
    return (bcache[key] = c);
  }
  const bw = (n) => bsprite(n).width, bh = (n) => BIT[n].length;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* 소리: sound.js의 파일. 일자리마다 내리치는 소리가 다르고, 잘 맞을수록 조금씩 높아진다 */
  const play = (kind, o) => { if (root.Sound) root.Sound.play(kind, o); };
  const HIT = { anvil: "anvil", quench: "anvil", whet: "anvil", rock: "pick", tree: "axe", soil: "hoe", pan: "pot", pot: "pot", oven: "pot", mortar: "stone", dough: "thud", candle: "tap" };
  const SOUND = {
    hit: (kind, k) => play(HIT[kind] || "knock", { r: (kind === "whet" ? 1.3 : 1) + Math.min(k, 12) * 0.012 }),
    miss: () => play("dull"), tick: () => play("tick"), done: () => play("got", { v: 1 }), hiss: () => play("hiss"),
    note: (f) => play("pluck", { v: f }),
  };

  /* 일자리 종류: 단계 이름 · 표시 · 업무 이름 · 행동으로 고른다 */
  const SCENE_RULES = [["quench", /담금|담글/], ["oven", /화덕|꺼내|굽|구이|훈연/], ["pan", /뒤집|부치/], ["dough", /반죽|물기 짜기|치즈/], ["candle", /촛불|기도|축복/],
    ["rock", /캐기|쪼개|광석|바위|정을/], ["anvil", /두드리|망치|쇠|날 갈|모루|주물|철물|금속/], ["tree", /베기|장작|나무|벌목/],
    ["soil", /갈기|밭|파기|심기|씨|잡초|거름|물 주기|수확|볏단|재배|발굴|다지기/], ["pot", /불|끓|졸이|달이|데우|우유|탕약|국|차리|소금|약/]];
  const SCENE_DO = { chop: "tree", mine: "rock", till: "soil", dig: "soil", plant: "soil", water: "soil", feed: "soil", reap: "soil", weed: "soil" };
  function sceneOf(s, wk) {
    if (s.tool === "react") return "thief";
    if (s.tool === "trace") return "paper";
    if (s.tool === "drop") return "pot";
    if (s.tool === "grind") return /빻|찧|으깨/.test(s.name || "") ? "mortar" : "whet";
    if (SCENE_DO[s.do]) return SCENE_DO[s.do];
    for (const t of [s.name, (s.p || {}).label, wk && wk.name]) if (t) for (const [k, re] of SCENE_RULES) if (re.test(t)) return k;   /* 단계 이름이 먼저, 업무 이름은 나중 */
    return ["gauge", "measure"].includes(s.tool) ? "pot" : "bench";
  }
  /* 내리치는 연장과 그 짓의 이름 (박자 맞추기) */
  const SWING = { anvil: "hammer", quench: "hammer", bench: "hammer", tree: "axe", rock: "pick", soil: "hoe" };
  const VERB = { anvil: "망치질", quench: "망치질", bench: "망치질", tree: "도끼질", rock: "곡괭이질", soil: "괭이질", dough: "반죽" };
  const SPARK = { anvil: [HEAT[2], WHITE], quench: [HEAT[2], WHITE], whet: [HEAT[2], WHITE], rock: [COL.s, WHITE], tree: [COL.n, COL.h], soil: [COL.m, COL.e], dough: [COL.q, WHITE], mortar: [COL.G, COL.g], bench: [COL.n, WHITE], pot: [WHITE], pan: [COL.y], oven: [HEAT[1]], candle: [HEAT[2]] };

  /* 형편 소품 (docs/WORK_LOOP.md 3장): 왼쪽 위 창(눈 · 비 · 밤 · 추위), 오른쪽 위 손님 주문 쪽지. 일자리와 겹치지 않는 자리 */
  const ORDER_WORD = { anvil: "날카롭게", quench: "날카롭게", whet: "날카롭게", oven: "바삭하게", pan: "바삭하게", dough: "쫄깃하게", pot: "진하게", mortar: "곱게", soil: "깊게", tree: "곧게", rock: "크게" };
  const GEAR_SPOT = { bellows: ["bellows", 0], whetstone: ["wheel", 1], rolling: ["rolling", 0], ladle: ["ladle", 1], lamp: ["lamp", 0], censer: ["censer", 0], candles: ["candles", 1] };   /* 0 왼쪽 · 1 오른쪽 */
  function props(B, t) {
    const c = B.cond, P = B.P, gp = Math.round(P * 1.5);
    for (const id of (c.gear || {}).ids || []) {
      const s = GEAR_SPOT[id]; if (!s || (id === "whetstone" && B.kind === "whet")) continue;   /* 숫돌 판에선 가운데 숫돌과 겹치지 않게 */
      B.spr(s[0], s[1] ? B.W - 6 * P - bw(s[0]) * gp : 6 * P, B.floor - bh(s[0]) * gp, null, gp);
    }
    if (c.snow || c.rain || c.night || c.cold) {
      const x = 6 * P, y = B.top + 8 * P, ww = 22 * P, wh = 16 * P;
      B.rect(x, y, ww, wh, WHITE); B.rect(x + P, y + P, ww - 2 * P, wh - 2 * P, INK);
      if (c.snow) for (let i = 0; i < 9; i++) B.rect(x + (2 + ((i * 7) % 18)) * P, y + P + ((i * 5 * P + t * 3 * P) % (wh - 3 * P)), P, P, DIM);
      else if (c.rain) for (let i = 0; i < 7; i++) { const yy = y + P + ((i * 4 * P + t * 26 * P) % (wh - 4 * P)), xx = x + (2 + ((i * 5) % 17)) * P; B.rect(xx, yy, P, P, DIM); B.rect(xx - P, yy + P, P, P, FAINT); }
      else if (c.night) { const mx = x + 4 * P, my = y + 3 * P; B.rect(mx + P, my, 2 * P, P, DIM); B.rect(mx, my + P, P, 3 * P, DIM); B.rect(mx + P, my + 4 * P, 2 * P, P, DIM); }
      if (c.cold && !c.rain) { B.rect(x + P, y + wh - 3 * P, ww - 2 * P, 2 * P, c.snow ? DIM : FAINT); for (const [a, b] of [[1, 1], [2, 1], [1, 2]]) { B.rect(x + a * P, y + b * P, P, P, FAINT); B.rect(x + ww - (a + 1) * P, y + b * P, P, P, FAINT); } }
      B.rect(x + ww / 2 - P / 2, y, P, wh, WHITE); B.rect(x, y + wh / 2 - P / 2, ww, P, WHITE);
    }
    if (c.order) {
      const x = B.W - 24 * P, y = B.top + 8 * P, sw = 18 * P, sh = 14 * P;
      B.rect(x, y, sw, sh, WHITE); B.rect(x + 8 * P, y - P, 2 * P, 2 * P, HEAT[0]);
      B.rect(x + 3 * P, y + 4 * P, 12 * P, P, FAINT); B.rect(x + 3 * P, y + 6 * P, 8 * P, P, FAINT);
      B.text(ORDER_WORD[B.kind] || "꼼꼼히", x + sw / 2, y + 12 * P, Math.max(11, Math.round(2.6 * P)), INK, "center", true);
    }
  }
  /** 판 하나: 상자(캔버스)와 그리기 도구. 전체 화면이면 상자가 몸통을 꽉 채운다 */
  function bbox(ctx) {
    const box = ctx.box, full = !!ctx.full, c = el("canvas", { class: "simcv b", role: "img" });
    box.append(c);
    const g = c.getContext("2d"), B = { c, g, cond: ctx.cond || {}, kind: ctx.scene || "bench", W: 0, H: 0, P: 3, shake: 0, flash: 0, flashC: WHITE, sparks: [], puffs: [], k: 0, kTo: 0, wk: ctx.wk || null };
    let dpr = 1;
    B.size = () => {
      const small = root.innerHeight && root.innerHeight <= 500;
      const w = Math.max(240, Math.floor(box.clientWidth || 360)), h = full ? Math.max(100, Math.floor(box.clientHeight || 300)) : small ? 170 : 230;
      if (w === B.W && h === B.H) return;
      dpr = Math.min(2, root.devicePixelRatio || 1); B.W = w; B.H = h; c.width = w * dpr; c.height = h * dpr; c.style.width = w + "px"; c.style.height = h + "px";
      B.P = Math.max(2, Math.floor(Math.min(w / 100, h / 52)));
      B.floor = h - 5 * B.P; B.cx = Math.round(w * (B.cxK || (B.kind === "pot" ? 0.5 : 0.56)));   /* 솥은 가운데 (재료 넣기는 선반 때문에 오른쪽) */ B.top = 11 * B.P;
    };
    B.size();
    /** 그림 한 장: (x, y) 왼쪽 위 */
    B.spr = (name, x, y, re, p = B.P) => { const s = bsprite(name, re); g.drawImage(s, Math.round(x), Math.round(y), s.width * p, s.height * p); };
    /** 바닥 가운데에 세운다. 돌려주는 값은 그림의 위쪽 y */
    B.stand = (name, cx, re, bottom = B.floor) => { const y = bottom - bh(name) * B.P; B.spr(name, cx - (bw(name) * B.P) / 2, y, re); return y; };
    B.rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    B.text = (s, x, y, size, col, align = "left", bold = false) => { size = size >= 30 ? 36 : size >= 18 ? 24 : 12; g.font = `${bold ? 700 : 400} ${size}px Galmuri11, sans-serif`; g.fillStyle = col; g.textAlign = align; g.textBaseline = "alphabetic"; g.fillText(s, Math.round(x), Math.round(y)); };
    B.frame = (x, y, w, h, col, th) => { B.rect(x, y, w, th, col); B.rect(x, y + h - th, w, th, col); B.rect(x, y, th, h, col); B.rect(x + w - th, y, th, h, col); };
    /** 맞음: 흔들림 · 번쩍임 · 불똥 · 소리. q = 0~1 잘한 정도 */
    B.hit = (q, x = B.hx, y = B.hy) => {
      B.shake = 5 * q * (B.P / 4); B.flash = 0.18; B.flashC = q > 0.8 ? HEAT[2] : WHITE; SOUND.hit(B.kind, B.hits = (B.hits || 0) + 1);
      const cols = SPARK[B.kind] || [WHITE], P = B.P;
      for (let i = 0; i < 12; i++) B.sparks.push({ x: x ?? B.cx, y: y ?? B.floor - 14 * P, vx: (Math.random() - 0.5) * 130 * P, vy: (-30 - Math.random() * 95) * P, t: 0.3 + Math.random() * 0.35, c: cols[i % cols.length] });
    };
    B.miss = () => { B.shake = 3 * (B.P / 4); B.flash = 0.25; B.flashC = BAD; SOUND.miss(); };
    /** 김 · 연기 한 줌 */
    B.puff = (x, y, col = WHITE, n = 1) => { for (let i = 0; i < n; i++) B.puffs.push({ x: x + (Math.random() - 0.5) * 6 * B.P, y, vy: -(10 + Math.random() * 8) * B.P, t: 0.9 + Math.random() * 0.5, c: col }); };
    /** 상자 안 한 칸에 자리 잡은 글: 왼쪽 위 이름표 (판 위 설명) */
    B.label = (s) => { if (s) B.text(s, 6 * B.P, B.top - 4 * B.P, Math.max(12, 3.4 * B.P), DIM); };
    /** 전체 화면이 아니면 상자 오른쪽 위에 횟수 · 초를 적는다 */
    B.count = (s) => { if (ctx.count) ctx.count(s); else if (s) B.text(s, B.W - 6 * B.P, B.top - 4 * B.P, Math.max(12, 3.4 * B.P), WHITE, "right"); };
    /** 매 프레임: 지우기 → 흔들기 → fn → 불똥 · 김 → 테두리 */
    let off = 0;
    B.loop = (fn) => loop((dt, t) => {
      if (ctx.wait && ctx.wait()) { off = t; dt = 0; } t -= off;   /* 첫 손이 닿을 때까지 멈춰 있다 */
      B.size();
      B.shake = Math.max(0, B.shake - dt * 30); B.flash = Math.max(0, B.flash - dt); B.k += (B.kTo - B.k) * Math.min(1, dt * 12);
      const P = B.P, sx = Math.round((Math.random() - 0.5) * B.shake), sy = Math.round((Math.random() - 0.5) * B.shake);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = INK; g.fillRect(0, 0, B.W, B.H);
      g.save(); g.beginPath(); g.rect(P, P, B.W - 2 * P, B.H - 2 * P); g.clip(); g.translate(sx, sy);
      fn(dt, t);
      if (!B.noProps) props(B, t);
      for (let i = B.puffs.length - 1; i >= 0; i--) { const f = B.puffs[i]; f.t -= dt; if (f.t <= 0) { B.puffs.splice(i, 1); continue; } f.y += f.vy * dt; f.x += Math.sin(f.t * 6) * P * 0.3; const s = f.t > 0.5 ? 2 : 1; B.rect(f.x, f.y, s * P, s * P, f.c); }
      for (let i = B.sparks.length - 1; i >= 0; i--) { const s = B.sparks[i]; s.t -= dt; if (s.t <= 0) { B.sparks.splice(i, 1); continue; } s.vy += 220 * P * dt; s.x += s.vx * dt; s.y += s.vy * dt; B.rect(s.x, s.y, P, P, s.c); }
      g.restore();
      g.setTransform(dpr, 0, 0, dpr, 0, 0); B.frame(0, 0, B.W, B.H, B.flash > 0 ? B.flashC : WHITE, P);
    });
    /** 박자 길: 상자 위쪽. 왼쪽 고리로 흰 마름모가 다가온다. 맞힌 것은 초록, 놓친 것은 붉게 */
    B.lane = (notes, t, gap, ring) => {
      const P = B.P, ly = B.top, rx = 18 * P, pxs = (B.W - 30 * P) / (gap * 4.2);
      B.rect(8 * P, ly, B.W - 16 * P, Math.max(2, P / 2), FAINT);
      B.frame(rx - 4 * P, ly - 4 * P, 9 * P, 9 * P, ring ? WHITE : DIM, Math.max(2, P / 2));
      for (const n of notes) {
        const x = rx + (n.at - t) * pxs; if (x < 4 * P || x > B.W - 4 * P) continue;
        const col = n.s === null ? WHITE : n.s > 0.5 ? GOOD : BAD, r = n.s === null ? 2 : 1;
        for (let k = -r; k <= r; k++) B.rect(x + k * P - P / 2, ly - (r - Math.abs(k)) * P, P, (2 * (r - Math.abs(k)) + 1) * P, col);
      }
    };
    /** 바늘 판: 상자 위쪽 가로 줄. zone은 흰 괄호로, 바늘은 세로 막대 */
    B.meter = (v, zone, col = WHITE) => {
      const P = B.P, x = 18 * P, w = B.W - 36 * P, y = B.top;
      B.rect(x, y, w, Math.max(2, P / 2), FAINT);
      const a = x + zone[0] * w, b = x + zone[1] * w;
      B.rect(a, y - 2 * P, b - a, 5 * P, FAINT);
      B.rect(a, y - 3 * P, P, 7 * P, WHITE); B.rect(b - P, y - 3 * P, P, 7 * P, WHITE);
      const nx = x + clamp(v, 0, 1) * w; B.rect(nx - P, y - 4 * P, 2 * P, 9 * P, col);
    };
    /** 연장 휘두르기: 자루 끝(손)을 축으로 들었다가 (tx, ty) 위로 내리친다. a: 1 = 막 내리침, 0 = 들어 올림 */
    B.swing = (name, a, tx, ty) => {
      const P = B.P, L = 18 * P, hitA = 0.18, ang = a > 0 ? lerp(hitA, -1.15, Math.pow(1 - a, 0.6)) : -1.15;
      const px = tx - Math.cos(hitA) * L, py = ty - Math.sin(hitA) * L - 2 * P;
      if (name === "hammer" && ((B.cond.gear || {}).ids || []).includes("hammer_good")) name = "hammer2";
      g.save(); g.translate(px, py); g.rotate(ang); B.spr(name, 0, -4 * P, B.cond.dull ? { "#": DIM } : null); g.restore();   /* 무딘 연장은 잿빛 */
    };
    return B;
  }

  /* ---------------------------------------------------------------- 일자리마다 만드는 물건 (k = 0~1 진행, o = 지금 손의 상태) */
  const steel = { a: COL.d, b: COL.s, c: WHITE };
  /** 달군 정도에 따른 쇠 빛깔 (zone 안이 알맞은 빛, 넘치면 허옇게) */
  const heatCol = (v, z) => (v < z[0] - 0.3 ? { a: COL.R, b: COL.r, c: HEAT[0] } : v < z[0] ? { a: COL.r, b: HEAT[0], c: HEAT[1] } : v <= z[1] ? { a: HEAT[0], b: HEAT[1], c: HEAT[2] } : { a: HEAT[1], b: HEAT[2], c: WHITE });
  /** 굽기 · 부치기 빛깔: 날것 → 노릇 → 알맞음 → 짙음 → 탐 */
  const bakeCol = (v, z) => (v < z[0] - 0.25 ? COL.q : v < z[0] ? COL.y : v <= z[1] ? COL.n : v <= z[1] + 0.15 ? COL.m : COL.k);
  const liquidOf = (wk) => { const s = (wk && wk.name) || ""; return /우유|치즈/.test(s) ? [COL.q, WHITE] : /약|연고|탕|물약/.test(s) ? [COL.g, COL.G] : [COL.m, COL.n]; };
  /** 밭일 갈래 */
  const soilOf = (s, wk) => { const t = `${s.do || ""} ${s.name || ""} ${(wk && wk.name) || ""}`; return /reap|수확|볏단|베기/.test(t) ? "reap" : /weed|잡초/.test(t) ? "weed" : /plant|심|씨/.test(t) ? "plant" : /water|물 주/.test(t) ? "water" : "till"; };
  /** 이 일이 내놓는 물건 (새로 생긴 일은 그 물건 그림을 다듬어 간다) */
  const giveOf = (wk) => (wk && wk.gives ? Object.keys(wk.gives)[0] : null);
  /** 16칸 그림을 상자 안에 정수 배로만 (늘이면 칸이 고르지 않다) */
  const iconAt = (B, im, x, y, box) => { if (!im) return; const z = im.width * Math.max(1, Math.floor(box / im.width)); B.g.drawImage(im, Math.round(x + (box - z) / 2), Math.round(y + (box - z) / 2), z, z); };
  function iconImg(id) { try { return id && root.itemIcon ? root.itemIcon(id, 16) : null; } catch (e) { return null; } }

  const DRAW = {
    anvil(B, k) {
      const ay = B.stand("anvil", B.cx), n = ["s0", "s1", "s2", "s3"][Math.min(3, Math.floor(k * 4 + 0.001))];
      B.stand(n, B.cx, null, ay); B.hx = B.cx; B.hy = ay - 3 * B.P;
    },
    quench(B, k, o) {   /* 집게로 든 날이 물통 위에서 달아오르고, 누르면 물에 잠긴다 */
      const P = B.P, by = B.stand("bucket", B.cx), dip = o.dip || 0, re = o.stopped ? (dip > 0.6 ? steel : heatCol(o.v, o.zone)) : heatCol(o.v, o.zone);
      const x = B.cx - 12 * P, y = lerp(by - 14 * P, by + 2 * P, dip);
      B.rect(x - 10 * P, y + P, 12 * P, P, WHITE); B.rect(x - 10 * P, y + 3 * P, 10 * P, P, WHITE);   /* 집게 */
      B.g.save(); B.g.beginPath(); B.g.rect(0, 0, B.W, by + 4 * P); B.g.clip(); B.spr("blade", x, y, re); B.g.restore();
      B.stand("bucket", B.cx); B.hx = B.cx; B.hy = by;
    },
    oven(B, k, o) {   /* 화덕 안 빵이 부풀며 빛깔이 바뀐다. 누르면 밖으로 꺼낸다 */
      const P = B.P, oy = B.stand("oven", B.cx), ox = B.cx - (bw("oven") * P) / 2, v = o.v ?? k, z = o.zone || [0.6, 0.75];
      const out = o.out || 0, rise = clamp(v * 2, 0, 1), bwid = 10, bht = Math.round(2 + rise * 2), col = bakeCol(v, z);
      const bx = ox + 7 * P + out * 18 * P, base = oy + 10 * P - P + (out > 0 ? 0 : 0);
      B.rect(ox + 6 * P, oy + 9 * P, 12 * P, P, HEAT[0]); if (!out) for (let i = 0; i < 5; i++) if (Math.sin(o.t * 9 + i * 2) > 0) B.rect(ox + (7 + i * 2) * P, oy + 8 * P, P, P, HEAT[1]);
      for (let j = 0; j < bht; j++) { const inset = j === bht - 1 ? 2 : j === bht - 2 ? 1 : 0; B.rect(bx + inset * P, base - (j + 1) * P, (bwid - inset * 2) * P, P, col); }
      if (v > z[0] - 0.05) for (let i = 0; i < 3; i++) B.rect(bx + (2 + i * 3) * P, base - bht * P + P, 2 * P, P, INK);   /* 칼집 */
      B.hx = bx + 5 * P; B.hy = base - bht * P;
      if (v > z[1] + 0.15 && Math.random() < 0.15) B.puff(bx + 5 * P, base - bht * P, COL.d);
    },
    pan(B, k, o) {   /* 화로 위 팬에서 달걀이 익는다. 누르면 튀어 올라 뒤집힌다 */
      const P = B.P, sy = B.stand("stove", B.cx), v = o.v ?? k, z = o.zone || [0.6, 0.76], fl = o.flip || 0;
      const px = B.cx - 13 * P, py = sy - 3 * P;
      for (let i = 0; i < 6; i++) if (Math.sin(o.t * 11 + i * 1.7) > -0.2) B.rect(B.cx - 10 * P + i * 4 * P, sy + 2 * P - P, 2 * P, P, HEAT[i % 2]);
      B.spr("pan", px, py);
      const ey = py - P - Math.sin(fl * Math.PI) * 10 * P, flipped = fl > 0.5, edge = flipped ? COL.n : bakeCol(v, z);
      B.rect(px + 3 * P, ey, 10 * P, P, edge); B.rect(px + 4 * P, ey - P, 8 * P, P, flipped ? COL.y : WHITE);
      if (!flipped) B.rect(px + 7 * P, ey - 2 * P, 3 * P, 2 * P, COL.b);
      B.hx = px + 8 * P; B.hy = ey;
    },
    dough(B, k, o) {   /* 반죽: 울퉁불퉁 → 매끈 → 빵 모양. 누를 때마다 납작해진다 */
      const P = B.P, ty = B.stand("table", B.cx), sq = o.hit || 0, w = 12 + Math.round(sq * 3), h = 5 - Math.round(sq * 2);
      for (let j = 0; j < h; j++) {
        const inset = j === h - 1 ? 2 : j === h - 2 ? 1 : 0, rough = k < 0.5 ? (j * 7 + Math.floor(k * 8)) % 3 === 0 : false;
        B.rect(B.cx - (w / 2 - inset - (rough ? 1 : 0)) * P, ty - (j + 1) * P, (w - inset * 2 - (rough ? 1 : 0)) * P, P, j === h - 1 ? WHITE : COL.q);
      }
      if (k > 0.75) for (let i = 0; i < 3; i++) B.rect(B.cx - 4 * P + i * 3 * P, ty - h * P + P, 2 * P, P, COL.n);
      if (o.drip) for (let i = 0; i < 3; i++) B.rect(B.cx - 5 * P + i * 5 * P, ty + ((o.t * 30 + i * 4) % 6) * P, P, P, COL.W);   /* 짜낸 물기 */
      B.hx = B.cx; B.hy = ty - h * P;
    },
    tree(B, k, o) {   /* 그루터기 위 통나무: 금이 가고 → 둘로 갈라져 벌어진다 */
      const P = B.P, sy = B.stand("stump", B.cx), lw = 10, lh = 13, split = k >= 0.6 ? clamp((k - 0.6) / 0.4, 0, 1) : 0, gap = Math.round(split * 4) * P;
      const half = (x, w, lean) => { for (let j = 0; j < lh; j++) { const dx = Math.round(lean * j / lh) * P; B.rect(x + dx, sy - (j + 1) * P, w * P, P, j === lh - 1 ? COL.n : COL.h); B.rect(x + dx + (lean < 0 ? 0 : (w - 1) * P), sy - (j + 1) * P, P, P, COL.H); } };
      const x0 = B.cx - (lw / 2) * P;
      if (!split) { half(x0, lw, 0); const cr = Math.floor(k / 0.6 * 9); for (let j = 0; j < cr; j++) B.rect(B.cx - (j % 2) * P, sy - (lh - j) * P, P, P, INK); }
      else { half(x0 - gap, lw / 2, -split * 3); half(B.cx + gap, lw / 2, split * 3); }
      B.hx = B.cx; B.hy = sy - lh * P;
    },
    rock(B, k) {   /* 바위: 금이 늘다가 → 쪼개져 속의 광석이 보인다 */
      const P = B.P, R = ["     ssssss     ", "   ssWWssssss   ", "  sWWssssssssd  ", " sssssssssssdd  ", "sssssssssssssddd", "sssssssssssssddd", "ssssssssssssdddd", " ssssssssssdddd ", "  dddddddddddd  "];
      const crack = [[8, 0], [8, 1], [7, 2], [7, 3], [8, 4], [9, 5], [9, 6], [8, 7], [4, 4], [5, 4], [6, 3], [11, 5], [12, 5], [13, 6]];
      const x0 = B.cx - 8 * P, y0 = B.floor - R.length * P, open = k >= 1 ? 2 : 0;
      R.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === " ") return; const dx = open ? (i < 8 ? -open : open) * P : 0; B.rect(x0 + i * P + dx, y0 + j * P, P, P, COL[ch]); }));
      if (k >= 1) { B.rect(x0 + 6 * P - 2 * P, y0 + 4 * P, 2 * P, 2 * P, COL.y); B.rect(x0 + 8 * P + 2 * P, y0 + 5 * P, 2 * P, P, COL.y); }
      else crack.slice(0, Math.floor(k * crack.length)).forEach(([i, j]) => B.rect(x0 + i * P, y0 + j * P, P, P, INK));
      B.hx = B.cx; B.hy = y0;
    },
    soil(B, k, o) {   /* 밭 한 줄: 갈면 고랑이, 심으면 싹이, 거두면 볏단이 는다 */
      const P = B.P, kind = o.soil || "till", n = 6, x0 = B.cx - 22 * P, y = B.floor - 3 * P, done = Math.round(k * n);
      B.rect(x0, y, 44 * P, 3 * P, COL.m); B.rect(x0, y + 3 * P, 44 * P, 2 * P, COL.e);
      for (let i = 0; i < n; i++) {
        const x = x0 + 2 * P + i * 7 * P, on = i < done;
        if (kind === "till" || kind === "plant" || kind === "water") { if (on || kind !== "till") { B.rect(x, y, 4 * P, P, COL.e); B.rect(x, y - P, 4 * P, P, COL.n); } }
        if (kind === "plant" && on) { B.rect(x + P, y - 3 * P, P, 2 * P, COL.g); B.rect(x + 2 * P, y - 4 * P, P, P, COL.G); }
        if (kind === "water" && on) B.rect(x, y, 4 * P, P, COL.w);
        if (kind === "weed" && !on) { B.rect(x + P, y - 3 * P, P, 3 * P, COL.G); B.rect(x, y - 2 * P, P, P, COL.g); B.rect(x + 2 * P, y - 4 * P, P, 2 * P, COL.g); }
        if (kind === "reap") { if (!on) { B.rect(x + P, y - 8 * P, P, 8 * P, COL.y); B.rect(x + 2 * P, y - 7 * P, P, 7 * P, COL.n); B.rect(x, y - 10 * P, 3 * P, 2 * P, COL.y); } else B.rect(x + P, y - P, 2 * P, P, COL.n); }
      }
      if (kind === "reap" && done) for (let i = 0; i < done; i++) B.rect(x0 + 46 * P, y - (i + 1) * 2 * P, 6 * P, 2 * P, i % 2 ? COL.n : COL.y);   /* 볏단 */
      const nx = Math.min(n - 1, done), tx = x0 + 4 * P + nx * 7 * P;
      B.hx = tx; B.hy = y - P;
    },
    pot(B, k, o) {   /* 장작불 위 솥: 불꽃은 불 세기, 끓는 모양은 알맞은지, 채우기는 옆 눈금 */
      const P = B.P, heat = o.heat ?? 0.4, z = o.zone || [0, 1], mx = B.cond.mix, [liq, hi] = mx ? [mx.col, mx.bad ? COL.d : WHITE] : liquidOf(B.wk);   /* 더 넣은 재료가 국물 빛을 바꾼다 */
      const fy = B.floor, py = fy - 3 * P - bh("pot") * P, px = B.cx - 10 * P;
      B.rect(B.cx - 7 * P, fy - 2 * P, 14 * P, 2 * P, COL.H);   /* 장작 */
      const fh = 1 + heat * 7;
      for (let i = 0; i < 7; i++) { const hh = Math.max(1, Math.round(fh * (0.6 + 0.4 * Math.sin(o.t * 13 + i * 1.9)) * (1 - Math.abs(i - 3) / 5))); B.rect(B.cx - 7 * P + i * 2 * P, fy - 2 * P - hh * P, 2 * P, hh * P, HEAT[0]); if (hh > 2) B.rect(B.cx - 7 * P + i * 2 * P, fy - 2 * P - Math.ceil(hh * 0.6) * P, 2 * P, Math.ceil(hh * 0.6) * P, HEAT[1]); if (hh > 4) B.rect(B.cx - 7 * P + i * 2 * P, fy - 2 * P - Math.ceil(hh * 0.3) * P, 2 * P, Math.ceil(hh * 0.3) * P, HEAT[2]); }
      B.spr("pot", px, py);
      const lvl = o.level ?? 0.75; B.rect(px + 2 * P, py + P, 16 * P, mx ? 2 * P : P, o.over ? BAD : lvl > 0.02 ? liq : INK);
      const boil = heat >= z[0], burn = heat > z[1] + 0.08;
      if (boil) { for (let i = 0; i < 4; i++) if (Math.sin(o.t * (burn ? 18 : 8) + i * 2.3) > 0.4) B.rect(px + (4 + i * 4) * P, py, 2 * P, P, hi); if (Math.random() < (burn ? 0.35 : 0.12)) B.puff(px + (5 + Math.random() * 10) * P, py - P, burn || (mx && mx.bad) ? COL.d : WHITE); }   /* 안 맞는 짝: 김이 탁하다 */
      if (o.target !== undefined) {   /* 채우는 양: 솥 오른쪽 눈금 */
        const rx = px + 24 * P, rh = 16 * P, ry = fy - rh, f = clamp(o.level, 0, 1.05);
        B.frame(rx, ry, 5 * P, rh, WHITE, P); B.rect(rx + P, ry + rh - P - (rh - 2 * P) * Math.min(1, f), 3 * P, (rh - 2 * P) * Math.min(1, f), o.over ? BAD : liq);
        const ty = ry + rh - P - (rh - 2 * P) * o.target; B.rect(rx - 2 * P, ty - P / 2, 9 * P, P, WHITE);
        if (o.pour) { const salt = /소금/.test(o.label || ""); for (let i = 0; i < 6; i++) B.rect(B.cx - P + (salt ? (i % 2) * P : 0), py - (18 - i * 3 - ((o.t * 40) % 3)) * P, salt ? P : 2 * P, salt ? P : 3 * P, salt ? WHITE : liq); }
      }
      B.hx = B.cx; B.hy = py;
    },
    candle(B, k, o) {   /* 촛불: 불꽃 크기는 손, 둘레 빛은 지금까지 지킨 만큼 */
      const P = B.P, hy = B.stand("holder", B.cx), heat = o.heat ?? 0.4, ch = 9, cy = hy - ch * P, z = o.zone || [0.35, 0.55];
      for (let j = 0; j < ch; j++) B.rect(B.cx - 2 * P, hy - (j + 1) * P, 4 * P, P, j === ch - 1 ? WHITE : COL.q);
      B.rect(B.cx - P / 2, cy - P, P, P, INK);
      const fh = Math.round(1 + heat * 8), wob = Math.sin(o.t * (heat > z[1] ? 25 : 9)) * (heat > z[1] ? 1 : 0.4);
      for (let j = 0; j < fh; j++) { const w = j < fh * 0.4 ? 3 : j < fh * 0.8 ? 2 : 1; B.rect(B.cx - (w / 2) * P + wob * P * (j / fh), cy - (j + 2) * P, w * P, P, j < 2 ? HEAT[0] : j < fh * 0.6 ? HEAT[1] : HEAT[2]); }
      const r = 6 + k * 14; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + o.t * 0.4; if (k > 0.05) B.rect(B.cx + Math.cos(a) * r * P, cy - 4 * P + Math.sin(a) * r * 0.6 * P, P, P, i % 2 ? HEAT[2] : FAINT); }
      if (heat > z[1] + 0.1 && Math.random() < 0.2) B.puff(B.cx, cy - fh * P, COL.d);
      B.hx = B.cx; B.hy = cy - 3 * P;
    },
    whet(B, k, o) {   /* 숫돌 위로 날을 민다: 갈수록 날 끝에 빛이 늘어난다 */
      const P = B.P, sy = B.stand("stone", B.cx), x = B.cx - 12 * P + (o.side || 0) * 7 * P, y = sy - 3 * P;
      B.spr("blade", x, y, steel); B.rect(x - 7 * P, y + P, 7 * P, P, COL.h); B.rect(x - 7 * P, y, 7 * P, P, COL.H);
      const shine = Math.round(k * 7); for (let i = 0; i < shine; i++) if (Math.sin(o.t * 5 + i * 1.3) > -0.3) B.rect(x + (2 + i * 3) * P, y + 2 * P, P, P, WHITE);
      if (k >= 1) { const s = Math.sin(o.t * 4) > 0 ? WHITE : HEAT[2]; B.rect(x + 20 * P, y, P, 3 * P, s); B.rect(x + 19 * P, y + P, 3 * P, P, s); }
      B.hx = B.cx; B.hy = y + 2 * P;
    },
    mortar(B, k, o) {   /* 절구: 잎이 줄고 곱게 빻인 것이 차오른다 */
      const P = B.P, my = B.stand("mortar", B.cx), n = Math.round((1 - k) * 6);
      B.rect(B.cx - 7 * P, my + P - P, 14 * P, P, k > 0.1 ? COL.g : INK);
      for (let i = 0; i < n; i++) B.rect(B.cx - 6 * P + i * 2 * P, my - P - (i % 2) * P, 2 * P, P, i % 2 ? COL.G : COL.g);
      g2pestle(B, my, o.side || 0);
      B.hx = B.cx; B.hy = my;
    },
    bench(B, k, o) {   /* 작업대 위 물건이 제 모양을 갖춰 간다 (그 일이 내놓는 물건 그림, 없으면 널빤지) */
      const P = B.P, ty = B.stand("table", B.cx), im = iconImg(giveOf(B.wk)), N = im ? im.width : 16, s = Math.max(1, Math.round(32 * P / N)), size = N * s, x = Math.round(B.cx - size / 2), y = ty - size;
      if (im) {
        const cut = Math.round(N * clamp(k, 0, 1));
        B.g.save(); B.g.globalAlpha = 0.28; B.g.drawImage(im, x, y, size, size); B.g.restore();   /* 아직 다듬지 않은 모양 */
        if (cut) B.g.drawImage(im, 0, N - cut, N, cut, x, y + size - cut * s, size, cut * s);   /* 다듬은 만큼 아래에서 위로 */
        B.hx = B.cx; B.hy = y + size - cut * s;
      } else {
        const rough = Math.round((1 - k) * 4); B.rect(B.cx - 9 * P, ty - 3 * P, 18 * P, 3 * P, COL.h); B.rect(B.cx - 9 * P, ty - 3 * P, 18 * P, P, COL.n);
        for (let i = 0; i < rough; i++) B.rect(B.cx - 8 * P + i * 5 * P, ty - 4 * P, 2 * P, P, COL.H);
        B.hx = B.cx; B.hy = ty - 3 * P;
      }
      if (o.hit) B.rect(B.cx - 9 * P, ty - P, 18 * P, P, WHITE);
    },
  };
  /** 절굿공이 (좌우로 기운다) */
  function g2pestle(B, my, side) {
    const P = B.P, g = B.g; g.save(); g.translate(B.cx + side * 3 * P, my - P); g.rotate(side * 0.35); B.rect(-P, -16 * P, 2 * P, 14 * P, WHITE); B.rect(-2 * P, -4 * P, 4 * P, 3 * P, WHITE); g.restore();
  }
  const drawKind = (B, k, o) => (DRAW[B.kind] || DRAW.bench)(B, k, o);
  const MID = "#5e4f3c";
  /* ================================================================ 가까이 보는 그림 (살피기 · 순서 외우기 · 낱말 옮기기)
   * 몸의 한 곳(진료): 손님의 병 · 다친 곳으로 정한다. 고뿔 · 열병은 얼굴, 노환은 손, 다친 곳은 다칠 때 적은 부위(손 · 팔 · 다리) */
  const partOf = (n) => { const ill = n && n.ill; if (!n) return null; if (!ill) return "face"; return ill.id === "frail" ? "hand" : ill.id === "hurt" ? ill.part || "arm" : "face"; };
  const HAND_ROWS = ["                  ##  ##              ", "            ##   #oo##oo#             ", "           #oo#  #oo##oo#             ", "           #oo#  #oo##oo#  ##         ", "           #oo#  #oo##oo# #oo#        ", "           #oo####oo##oo# #oo#        ",
    "           #oo#oo#oo##oo# #oo#        ", "           #oo#oo#oo##oo# #oo#        ", "  ##       #oooooooooooooo#oo#        ", " #oo#      #ooooooooooooooooo#        ", " #ooo#     #ooooooooooooooooo#        ", "  #ooo#    #ooooooooooooooooo#        ", "   #oooo#  #ooooooooooooooooo#        ",
    "    #ooooo#oooooooooooooooooo#        ", "     #ooooooooooooooooooooooo#        ", "      #oooooooooooooooooooooo#        ", "       #ooooooooooooooooooooo#        ", "        #ooooooooooooooooooo#         ", "         #ooooooooooooooooo#          ", "          #ooooooooooooooo#           ",
    "          #ooooooooooooooo#           ", "          #ooooooooooooooo#           ", "          #xxxxxxxxxxxxxxx#           ", "          #xxxxxxxxxxxxxxx#           "];
  /* 부위: 크기 · 안쪽인가(테두리를 저절로 긋는다) · 덧칠(머리칼 · 소매 · 눈코입) · 증상 자리 */
  const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  /* 선 다리 (위가 엉덩이, 발끝이 오른쪽) */
  const UP_LEG = { w: 28, h: 35, inside: (x, y) => {
        if (y < 0) return false;
        let l = null, r = null;
        if (y <= 7) { l = 6; r = 20; }
        else if (y <= 26) {
          l = y >= 9 ? 7 - 2.2 * Math.sin(Math.PI * Math.min(1, (y - 9) / 12)) : 7;
          if (y > 21) l = 7 + (y - 21) * 0.45;
          r = y <= 12 ? 18 + 1.4 * Math.sin(Math.PI * (y - 7) / 5) : 18 - (y - 12) * 0.13;
        }
        if (l !== null && x >= l && x <= r) return true;
        return y >= 26 && y <= 33 && x >= 6 && x <= 27 && y >= (x < 16 ? 26 : 26 + (x - 16) * 0.42) && !(x === 6 && (y <= 27 || y === 33)) && !(x >= 27 && y <= 31);
      },
      over: (x, y) => (x >= 7 && x <= 19 && y >= 1 && y <= 6 && x % 4 === 1 ? DIM : (x === 16 && y >= 9 && y <= 11) || (x === 17 && (y === 8 || y === 12)) ? WHITE
        : (x === 15 && y === 25) ? WHITE : ((x === 22 || x === 25) && y >= 31 && y <= 32) ? WHITE : null),
      spots: [[15, 10], [14, 15], [10, 17], [13, 21], [14, 25], [22, 30]] };
  /** 누운 다리: 엉덩이가 왼쪽, 발끝이 위 (휴대폰 가로 화면에 크게 들어간다) */
  const lie = (D) => ({ w: D.h, h: D.w, inside: (x, y) => D.inside(D.w - 1 - y, x), over: (x, y) => D.over(D.w - 1 - y, x), spots: D.spots.map(([x, y]) => [y, D.w - 1 - x]) });
  const PARTS = {
    hand: { w: 38, h: 24, rows: HAND_ROWS, spots: [[18, 12], [9, 10], [13, 3], [19, 2], [23, 3], [27, 6], [17, 20], [21, 8]] },
    face: { w: 30, h: 29, inside: (x, y) => ell(x, y, 15, 13, 10, 12) || ell(x, y, 4.6, 14, 1.8, 2.6) || ell(x, y, 25.4, 14, 1.8, 2.6) || (x >= 11 && x <= 19 && y >= 22 && y <= 28),
      over: (x, y) => (ell(x, y, 15, 13, 10, 12) && (y <= 5 || (y <= 10 && (x <= 7 || x >= 23))) ? DIM : (y === 10 && ((x >= 9 && x <= 12) || (x >= 18 && x <= 21))) ? DIM
        : (y === 12 && (x === 10 || x === 11 || x === 19 || x === 20)) || (x === 15 && (y === 14 || y === 15)) || (y === 16 && (x === 15 || x === 16)) || (y === 20 && x >= 13 && x <= 17) ? WHITE : null),
      spots: [[15, 16], [9, 16], [21, 16], [15, 7], [15, 25], [15, 22], [11, 13]] },
    arm: { w: 54, h: 16, inside: (x, y) => (x >= 0 && x <= 11 && y >= 1 && y <= 14)
        || (x >= 10 && x <= 37 && y >= 3.5 + (x - 10) * 0.06 && y <= 12.5 - (x - 10) * 0.09)
        || (x >= 37 && x <= 45 && y >= 4 && y <= 11 && !(x === 45 && (y === 4 || y === 11)))
        || [[4, 51], [7, 53], [10, 50]].some(([t, L]) => x >= 45 && x <= L && y >= t && y <= t + 1)
        || (x >= 39 && x <= 44 && y >= 1 && y <= 4 && y >= 4 - (x - 39) * 0.8),
      over: (x, y) => (x === 3 || x === 7) && y >= 3 && y <= 12 ? DIM : (x === 36 && y >= 6 && y <= 9) ? WHITE : null,
      spots: [[16, 7], [22, 8], [28, 6], [33, 9], [41, 7], [49, 8]] },
    leg: lie(UP_LEG),
  };
  const pcache = {};
  /** 부위 그림 한 장 (밝음 · 어스름 두 벌: 밤엔 돋보기 밖이 어스름) */
  function partSprite(id, dark) {
    const key = id + (dark ? ":d" : ""); if (pcache[key]) return pcache[key];
    const D = PARTS[id], c = document.createElement("canvas"); c.width = D.w; c.height = D.h;
    const x = c.getContext("2d"), line = dark ? MID : WHITE, dim = dark ? FAINT : DIM;
    const put = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
    if (D.rows) D.rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "#") put(i, j, line); else if (ch === "x") put(i, j, dim); }));
    else for (let j = 0; j < D.h; j++) for (let i = 0; i < D.w; i++) {
      if (!D.inside(i, j)) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !D.inside(i + a, j + b));
      const o = D.over(i, j);
      if (edge) put(i, j, line); else if (o) put(i, j, o === WHITE ? line : dim);
    }
    return (pcache[key] = c);
  }
  /** 증상 한 점: red 붉은 곳 · cut 벤 곳 · swell 부은 곳 · sweat 땀 */
  function mark(B, type, x, y, s) {
    const R = (a, b, col) => B.rect(x + a * s, y + b * s, s, s, col);
    if (type === "cut") { for (let i = -2; i <= 2; i++) { R(i, -i, BAD); if (i < 2) R(i + 1, -i, COL.R); } }
    else if (type === "swell") { for (const [a, b] of [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]]) R(a, b, "#e8a0a8"); }
    else if (type === "sweat") { for (const [a, b] of [[-1, -1], [1, 0], [-1, 1]]) { R(a, b, COL.W); R(a, b + 1, COL.w); } }
    else { for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) R(a, b, BAD); R(0, 0, COL.R); }
  }
  const markOf = (n, i) => { const id = n && n.ill && n.ill.id; return id === "hurt" ? "cut" : id === "frail" ? "swell" : id === "fever" ? (i % 2 ? "red" : "sweat") : "red"; };
  /* 살피기의 물건 줄 (손님이 없을 때): 선반의 단지 */
  BIT.jar = ["  #####  ", "  #ooo#  ", " ####### ", "#ooooooo#", "#ooooooo#", "#ooooooo#", "#ooooooo#", "#ooooooo#", "#ooooooo#", " #ooooo# ", "  #####  "];
  /** 돋보기 테: 둥근 테와 자루 */
  function lensRing(B, x, y, r, s) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d >= r - 1 && d < r) B.rect(x + i * s, y + j * s, s, s, WHITE); }
    for (let k = 0; k < 3; k++) B.rect(x + (r * 0.7 + k * 1.4) * s, y + (r * 0.7 + k * 1.4) * s, 2 * s, 2 * s, WHITE);
  }
  /** 캔버스 위 누른 자리 → 그림 칸 좌표 */
  const tapAt = (B, e, ox, oy, s) => { const r = B.c.getBoundingClientRect(), k = B.W / (r.width || B.W); return [((e.clientX - r.left) * k - ox) / s, ((e.clientY - r.top) * k - oy) / s]; };
  /* 불을 다루는 일자리 (추위 · 돌발이 닿는 곳) */
  const HOT = { anvil: 1, quench: 1, oven: 1, pan: 1, pot: 1, candle: 1 };
  /** 돌발: 일자리 둘레로 치솟는 불길 (f = 1 → 0) */
  function flames(B, f, t) {
    const P = B.P;
    for (let i = -5; i <= 5; i++) { const h = Math.round((7 - Math.abs(i)) * f * (0.7 + 0.3 * Math.sin(t * 30 + i * 2))); for (let j = 0; j < h; j++) B.rect(B.hx + i * 2 * P, B.hy - (j + 1) * P, 2 * P, P, j < h * 0.4 ? HEAT[0] : j < h * 0.8 ? HEAT[1] : HEAT[2]); }
    if (Math.random() < f) B.sparks.push({ x: B.hx + (Math.random() - 0.5) * 16 * P, y: B.hy - 6 * P, vx: (Math.random() - 0.5) * 60 * P, vy: -80 * P, t: 0.4, c: HEAT[2] });
  }
  const KEY_RHYTHM = { dough: "반죽" };
  /* 누를 키: 문장 대신 키 모양과 한두 낱말 */
  const KEYS = { drop: [["1~8", "재료 넣기"], ["Enter", "완료"]], gauge: [["Space", "길게 누르기"]], rhythm: [["Space", "내려치기"]], timing: [["Space", "멈추기"]], measure: [["Space", "붓기"], ["Enter", "완료"]], grind: [["← →", "번갈아 누르기"]],
    react: [["← → ↓", "회피"], ["Space", "제압"]], trace: [["드래그", "선 따라 그리기"]], battle: [["방향키", "이동"], ["Space", "특기"]],
    observe: [["방향키", "돋보기 이동"], ["Space", "조사"]], memory: [["← →", "이동"], ["Space", "선택"]], match: [["1~4", "선택"]] };
  const KEYS_TOUCH = { drop: [["터치", "재료 넣기"]], gauge: [["길게 누르기", ""]], rhythm: [["터치", "내려치기"]], timing: [["터치", "멈추기"]], measure: [["길게 누르기", "붓기"]], grind: [["왼쪽 · 오른쪽", "번갈아 터치"]], react: [["방향 터치", "회피"], ["터치", "제압"]], battle: [["드래그", "이동"]],
    observe: [["터치", "조사"]], memory: [["터치", "선택"]], match: [["터치", "선택"]] };
  const HANDS = {
    // ---------------------------------------------------------------- 재료 넣기 (솥 옆 선반에서 솥으로. 요리법에 없는 것도 넣을 수 있다)
    drop: { name: "재료 넣기", how: "선반의 재료를 선택해 솥에 넣는다. Enter로 완료", play(ctx) {
      const B = bbox(ctx), shelf = (ctx.shelf || []).map((x) => ({ ...x, left: x.n })), fly = [];
      B.cxK = 0.75; B.cx = Math.round(B.W * B.cxK);   /* 왼쪽 반은 선반, 오른쪽 반 가운데에 솥 */
      const need = shelf.filter((x) => x.need).length, put = new Set();
      let end = 0, pg = 0, heat = 0.12, hissed = false;   /* 솥은 처음엔 미지근하고 점점 끓는다. 끓기 전에 넣느냐 끓을 때 넣느냐도 맛이다 */
      /* 선반: 왼쪽 반의 가운데에 한 덩어리(칸 + 다 넣었다 줄)로, 위아래도 가운데. 넘치면 ◀ ▶로 쪽을 넘긴다 (스크롤 없음, 한 쪽에 여덟까지) */
      const lay = () => { const P = B.P, g = 3 * P, bh2 = 8 * P, half = B.W / 2, wide = half - 16 * P, tall = B.H - 16 * P - bh2 - g;
        const n = Math.max(1, shelf.length), s = Math.min(Math.max(14 * P, 34), tall - g);
        const c = Math.max(1, Math.min(4, Math.floor((wide + g) / (s + g)))), r = Math.max(1, Math.min(2, Math.floor((tall + g) / (s + g))));
        const per = Math.min(8, c * r), pages = Math.max(1, Math.ceil(n / per)), cc = Math.min(c, n), rr = Math.ceil(Math.min(per, n) / cc);
        const gw = Math.max(cc * (s + g) - g, 34 * P), gh = rr * (s + g) + bh2;
        return { s, g, c: cc, r: rr, per, pages, bh2, x0: Math.round((half - gw) / 2), y0: Math.round((B.H - gh) / 2), gw }; };
      const vis = () => { const L = lay(); pg = Math.min(pg, L.pages - 1); return shelf.map((it, i) => [it, i]).slice(pg * L.per, (pg + 1) * L.per); };
      const slot = (j) => { const L = lay(), cw = L.c * (L.s + L.g) - L.g; return [L.x0 + (L.gw - cw) / 2 + (j % L.c) * (L.s + L.g), L.y0 + Math.floor(j / L.c) * (L.s + L.g), L.s]; };
      const doneBtn = () => { const P = B.P, L = lay(), ar = L.pages > 1 ? 10 * P : 0; return [L.x0 + ar, L.y0 + L.r * (L.s + L.g), L.gw - 2 * ar, L.bh2]; };
      const arrows = () => { const P = B.P, L = lay(); if (L.pages < 2) return []; const [, by] = doneBtn(); return [[-1, L.x0, by], [1, L.x0 + L.gw - 8 * P, by]]; };
      const flip = (d) => { const L = lay(), n = clamp(pg + d, 0, L.pages - 1); if (n !== pg) { pg = n; SOUND.tick(); } };
      const mouth = () => [B.cx, B.floor - 3 * B.P - bh("pot") * B.P];
      const drop = (i) => {
        const it = shelf[i]; if (!it || it.left <= 0 || end) return;
        it.left--; if (it.need) put.add(it.id);
        const j = vis().findIndex(([, k]) => k === i), [x, y, s] = slot(Math.max(0, j)); fly.push({ id: it.id, im: iconImg(it.id), x, y, s, t: 0 });
        ctx.prog(need ? put.size / need : 1); SOUND.tick();
      };
      const finish = () => { if (end) return; end = 1; SOUND.done(); setTimeout(() => ctx.done(need ? put.size / need : 1), 250); };
      ctx.num((k) => { const v = vis()[k - 1]; if (v) drop(v[1]); }); ctx.onEnter(finish); ctx.side((d) => (d === "L" ? flip(-1) : d === "R" ? flip(1) : null));
      const tap = (e) => {
        const r = B.c.getBoundingClientRect(), k = B.W / (r.width || B.W), x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
        const [bx, by, bw2, bh2] = doneBtn(); if (x >= bx && x <= bx + bw2 && y >= by && y <= by + bh2) return finish();
        for (const [d, ax, ay] of arrows()) if (x >= ax && x <= ax + 8 * B.P && y >= ay && y <= ay + 8 * B.P) return flip(d);
        vis().forEach(([, i], j) => { const [sx, sy, s] = slot(j); if (x >= sx && x <= sx + s && y >= sy && y <= sy + s) drop(i); });
      };
      B.c.addEventListener("pointerdown", tap);
      if (lay().pages > 1 && !touchy()) ctx.keys([["1~8", "재료 넣기"], ["← →", "페이지"], ["Enter", "완료"]]);
      const stop = B.loop((dt, t) => {
        const P = B.P;
        heat = Math.min(0.72, heat + dt * 0.075); if (heat >= 0.4 && !hissed) { hissed = true; SOUND.hiss(); }
        drawKind(B, 0, { heat, zone: [0.4, 0.7], t, level: 0.7 });
        vis().forEach(([it], i) => {
          const [x, y, s] = slot(i), im = iconImg(it.id);
          B.frame(x, y, s, s, it.left > 0 ? WHITE : FAINT, Math.max(1, P / 2));
          if (it.left > 0) iconAt(B, im, x + P, y + P, s - 2 * P);
          B.text(String(it.left), x + s - P, y + s - P, Math.max(10, 3 * P), it.left > 0 ? WHITE : DIM, "right", true);
          if (!touchy()) B.text(String(i + 1), x + P, y + 3.4 * P, Math.max(10, 3 * P), DIM);
        });
        const [bx, by, bw2, bh2] = doneBtn(); B.frame(bx, by, bw2, bh2, WHITE, Math.max(1, P / 2)); B.text("다 넣었다", bx + bw2 / 2, by + bh2 - 2.4 * P, Math.max(11, 3.2 * P), WHITE, "center", true);
        const L = lay();
        for (const [d, ax, ay] of arrows()) { const on = d < 0 ? pg > 0 : pg < L.pages - 1, c = on ? WHITE : FAINT;   /* ◀ ▶ 삼각형 */
          for (let k = 0; k < 4; k++) B.rect(ax + P + (d < 0 ? k : 3 - k) * P, ay + 4 * P - (k + 1) * P, P, 2 * (k + 1) * P, c); }
        const [mx, my] = mouth();
        for (let i = fly.length - 1; i >= 0; i--) {
          const f = fly[i]; f.t += dt * 2.6;
          const a = Math.min(1, f.t), x = lerp(f.x, mx - f.s / 2, a), y = lerp(f.y, my - f.s, a) - Math.sin(a * Math.PI) * 14 * P;
          iconAt(B, f.im, x, y, f.s - 2 * P);
          if (a >= 1) { fly.splice(i, 1); B.cond.mix = ctx.put(f.id, heat >= 0.4) || B.cond.mix; B.hit(0.4, mx, my); B.puff(mx, my - P, WHITE, 3); }   /* 풍덩: 국물 빛이 바뀐다 */
        }
      });
      return () => { stop(); B.c.removeEventListener("pointerdown", tap); };
    } },
    // ---------------------------------------------------------------- 불 지키기 (솥 · 촛불 아래 불꽃이 커졌다 작아졌다)
    gauge: { name: "화력 조절", how: "누르고 있으면 불이 세지고, 떼면 약해진다. 바늘을 흰 괄호 안에 유지한다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {}, secs = ctx.p.secs || 5, hot = HOT[B.kind];
      const zone = narrow(widen(ctx.p.zone || [0.6, 0.8], ctx.ease), (c.order ? 0.75 : 1) * gearK(c, "gauge"));   /* 주문: 구간이 좁다 · 설비는 넓히고 무딘 연장은 좁힌다 */
      const fall = c.cold && hot ? 0.56 : 0.38;   /* 추운 날: 떼면 빨리 식는다 */
      let v = 0.15, hold = false, inside = 0, total = 0, flare = 0;
      const burstAt = c.burst && hot ? 1.5 + Math.random() * Math.max(0.5, secs - 2.5) : Infinity;   /* 돌발: 불이 확 인다 */
      ctx.press((down) => { hold = down; });
      return B.loop((dt, t) => {
        if (t >= burstAt && flare === 0) { flare = 1; v = clamp(v + 0.42, 0, 1); B.shake = 6 * (B.P / 4); B.flash = 0.45; B.flashC = BAD; SOUND.miss(); }
        if (flare > 0) flare = Math.max(0.001, flare - dt * 1.4);
        v = clamp(v + (hold ? 0.5 : -fall) * dt + Math.sin(t * 7) * 0.02 * dt, 0, 1);
        const on = v >= zone[0] && v <= zone[1];
        if (t > 0.8) { total += dt; if (on) inside += dt; }
        B.kTo = clamp(inside / secs, 0, 1);
        B.label(ctx.p.label || "불 세기"); B.meter(v, zone, on ? WHITE : BAD);
        drawKind(B, B.k, { heat: v, zone, t });
        if (flare > 0.05) flames(B, flare, t);
        B.count(`${Math.max(0, Math.ceil(secs + 0.8 - t))}초`); ctx.prog(B.kTo);
        if (t >= secs + 0.8) { SOUND.done(); ctx.done(total ? inside / total : 0); }
      });
    } },
    // ---------------------------------------------------------------- 박자 맞추기 (모루 · 그루터기 · 바위 · 밭 · 반죽)
    rhythm: { name: "리듬", how: "오른쪽에서 오는 마름모가 왼쪽 네모와 겹칠 때 누른다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {}, n = (ctx.p.beats || 8) + (c.order ? 3 : 0), gap = (60 / (ctx.p.bpm || 90)) * (c.order ? 0.87 : 1), lead = 1.8, win = 0.16 * ctx.ease * gearK(c, "rhythm");   /* 주문: 더 많이, 더 촘촘히 */
      const notes = Array.from({ length: n }, (_, i) => ({ at: lead + i * gap, s: null })), tie = /묶기$/.test((ctx.step || {}).name || ""), tool = tie ? null : SWING[B.kind], verb = tie ? "묶기" : VERB[B.kind] || "", key = tie ? "묶기" : KEY_RHYTHM[B.kind];   /* 볏단은 괭이로 묶지 않는다 */
      if (key) ctx.keys([[touchy() ? "터치" : "Space", key]]);
      let now = 0, sw = 0, good = 0, fin = false;
      ctx.press((down) => {
        if (!down || fin) return;
        sw = 1;
        const cand = notes.filter((x) => x.s === null && Math.abs(x.at - now) <= win * 1.8).sort((a, b) => Math.abs(a.at - now) - Math.abs(b.at - now))[0];
        if (cand) { cand.s = clamp(1 - Math.abs(cand.at - now) / (win * 1.8), 0, 1); if (cand.s > 0.45) { good++; B.kTo = good / n; B.hit(cand.s); } else B.miss(); } else B.miss();
      });
      return B.loop((dt, t) => {
        now = t; sw = Math.max(0, sw - dt * 5);
        for (const x of notes) if (x.s === null && t > x.at + win * 1.8) { x.s = 0; B.miss(); }
        B.lane(notes, t, gap, sw > 0.6);
        drawKind(B, B.k, { hit: sw, t, soil: soilOf(ctx.step, ctx.wk) });
        if (tool) B.swing(tool, sw, B.hx, B.hy);
        const judged = notes.filter((x) => x.s !== null).length;
        B.count(`${verb ? verb + " " : ""}${judged} / ${n}`); ctx.prog(notes.reduce((s, x) => s + (x.s || 0), 0) / n);
        if (!fin && judged === n && t > notes[n - 1].at + 0.6) { fin = true; SOUND.done(); ctx.done(notes.reduce((s, x) => s + x.s, 0) / n); }
      });
    } },
    // ---------------------------------------------------------------- 때 맞추기 (빵이 익어 가고, 쇠가 달아오르고, 달걀이 부쳐진다)
    timing: { name: "타이밍", how: "움직이는 바늘이 흰 괄호 안에 들어올 때 누른다. 물건의 색도 함께 변한다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {}, zone = narrow(widen(ctx.p.zone || [0.65, 0.8], ctx.ease), (c.order ? 0.75 : 1) * gearK(c, "timing"));
      const sp = (ctx.p.speed || 1) * 0.55 * (2 - ctx.ease) * (c.rain && (B.kind === "oven" || B.kind === "dough") ? 0.8 : c.cold && HOT[B.kind] ? 1.15 : 1);   /* 궂은 날 반죽은 더디 부풀고, 추운 날 쇠는 빨리 식는다 */
      let got = 0, v = 0, dir = 1, stopped = null, ok = null, after = 0, sw = 0;
      ctx.press((down) => {
        if (!down || stopped !== null) return;
        stopped = v; sw = 1;
        const m = (zone[0] + zone[1]) / 2, half = (zone[1] - zone[0]) / 2;
        ok = v >= zone[0] && v <= zone[1];
        const s = ok ? 1 - (Math.abs(v - m) / half) * 0.3 : clamp(0.6 - Math.min(Math.abs(v - zone[0]), Math.abs(v - zone[1])) * 4, 0, 0.6);
        B.kTo = 1; if (ok) B.hit(s); else B.miss();
        if (B.kind === "quench") { SOUND.hiss(); for (let i = 0; i < 6; i++) B.puff(B.cx + (Math.random() - 0.5) * 10 * B.P, B.hy - B.P, WHITE); }
        got = s; setTimeout(() => ctx.done(s), 900);
      });
      return B.loop((dt, t) => {
        if (stopped === null) { v += dir * sp * dt; if (v > 1) { v = 1; dir = -1; } if (v < 0) { v = 0; dir = 1; } if (t > 12) { stopped = v; ok = false; ctx.done(0); } }
        else after = Math.min(1, after + dt * 3);
        sw = Math.max(0, sw - dt * 4);
        B.label(ctx.p.label || "타이밍"); B.meter(v, zone, stopped === null ? WHITE : ok ? GOOD : BAD);
        drawKind(B, stopped === null ? 0 : B.k, { v, zone, t, stopped: stopped !== null, dip: B.kind === "quench" ? after : 0, out: B.kind === "oven" ? after : 0, flip: B.kind === "pan" ? after : 0, hit: sw, drip: B.kind === "dough" && stopped !== null });
        if (SWING[B.kind] && B.kind !== "quench") B.swing(SWING[B.kind], sw, B.hx, B.hy);
        ctx.prog(got);
      });
    } },
    // ---------------------------------------------------------------- 붓기 (솥 옆 눈금에 흰 선까지)
    measure: { name: "붓기", how: "누르고 있으면 차오른다. 흰 선에 맞춰 멈추고 Enter로 완료. 넘치면 실패", play(ctx) {
      const B = bbox(ctx), target = ctx.p.target || 0.6, sp = (ctx.p.speed || 0.5) * (2.1 - ctx.ease) * (((ctx.cond || {}).gear || {}).measure || 1), tol = 0.03 * ctx.ease;
      let v = 0, hold = false, fin = false;
      const score = () => (v > target + tol * 2 ? clamp(0.5 - (v - target) * 3, 0, 0.5) : clamp(1 - Math.max(0, Math.abs(v - target) - tol) * 4, 0, 1));
      ctx.press((down) => { hold = down; });
      const ok = el("button", { type: "button", class: "wbtn simstop" }, "그만 붓기");
      const finish = () => { if (fin) return; fin = true; hold = false; const s = score(); if (s >= 0.7) B.hit(s); else B.miss(); setTimeout(() => ctx.done(s), 600); };
      ok.addEventListener("click", finish); ctx.box.append(ok); ctx.onEnter(finish);
      return B.loop((dt, t) => {
        if (hold && !fin) v = clamp(v + sp * dt * (0.6 + v), 0, 1.05);
        const over = v > target + tol * 2;
        B.label(ctx.p.label || "양");
        drawKind(B, 0, { heat: 0.3, level: v, target, over, pour: hold && !fin, label: ctx.p.label, t });
        ctx.prog(v ? score() : 0);
      });
    } },
    // ---------------------------------------------------------------- 선 따라가기 (종이 위에)
    trace: { name: "선 따라 그리기", how: "왼쪽 동그라미에서 시작해 선을 따라 끝까지 드래그한다", play(ctx) {
      const S = stage(ctx.box, 150), { W, H } = S, shape = ctx.p.shape || "line", N = 48, tol = 12 * ctx.ease;
      const pts = Array.from({ length: N }, (_, i) => { const u = i / (N - 1), x = 24 + u * (W - 48);
        const y = shape === "arc" ? H / 2 + 40 - Math.sin(u * Math.PI) * 70 : shape === "zigzag" ? H / 2 + (Math.abs(((u * 4) % 2) - 1) - 0.5) * 70 : H / 2;
        return [x, y]; });
      let next = 0, dev = 0, cnt = 0, drag = false, ended = false;
      const pos = (e) => { const r = S.c.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
      const end = () => { if (ended) return; ended = true; ctx.done(score()); };
      const score = () => (next / N) * (0.5 + 0.5 * (cnt ? clamp(1 - dev / cnt / tol, 0, 1) : 0));
      S.c.style.touchAction = "none";
      S.c.addEventListener("pointerdown", (e) => { const [x, y] = pos(e); if (Math.hypot(x - pts[0][0], y - pts[0][1]) < 24) { drag = true; S.c.setPointerCapture(e.pointerId); } });
      S.c.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const [x, y] = pos(e);
        let d = Infinity; for (let i = Math.max(0, next - 3); i < Math.min(N, next + 6); i++) d = Math.min(d, Math.hypot(x - pts[i][0], y - pts[i][1]));
        dev += Math.min(d, tol * 2); cnt++;
        while (next < N && Math.hypot(x - pts[next][0], y - pts[next][1]) < tol * 1.6) next++;
        ctx.prog(score()); if (next >= N) end();
      });
      S.c.addEventListener("pointerup", () => { if (drag && next > 2) end(); drag = false; });
      return loop(() => {
        const { g } = S;
        g.clearRect(0, 0, W, H); bar(g, 0, 0, W, H, WHITE); bar(g, 3, 3, W - 6, H - 6, INK);   /* 검은 판 · 흰 테두리 */
        g.lineWidth = tol * 2; g.lineCap = "round"; g.strokeStyle = FAINT; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeStyle = DIM; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
        g.lineWidth = 4; g.strokeStyle = WHITE; g.beginPath(); pts.slice(0, Math.max(1, next)).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        g.fillStyle = HEAT[1]; g.beginPath(); g.arc(pts[0][0], pts[0][1], 9, 0, 7); g.fill();
        g.strokeStyle = WHITE; g.lineWidth = 2; g.beginPath(); g.arc(pts[N - 1][0], pts[N - 1][1], 9, 0, 7); g.stroke();
      });
    } },
    // ---------------------------------------------------------------- 갈기 · 빻기 (숫돌 · 절구 위에서 좌우로)
    grind: { name: "연마", how: "←와 →(또는 상자 왼쪽 · 오른쪽)를 일정한 속도로 번갈아 누른다", play(ctx) {
      const B = bbox(ctx), n = ctx.p.n || 14, secs = (ctx.p.secs || 6) * ctx.ease;
      let side = null, good = 0, slip = 0, last = 0, gaps = [], t0 = 0, pos = 0, fin = false;
      const score = () => { const m = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 1, sd = gaps.length ? Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length) : 1; return clamp(good / n, 0, 1) * (0.65 + 0.35 * clamp(1 - sd / Math.max(0.05, m), 0, 1)) * Math.pow(0.95, slip); };
      const hit = (s) => {
        if (fin || (s !== "L" && s !== "R")) return;
        if (side === s) { slip++; B.miss(); return; }
        if (last) gaps.push(t0 - last); last = t0; side = s; good++; B.kTo = clamp(good / n, 0, 1);
        if (good % 3 === 0) B.hit(0.7, B.cx + (s === "L" ? -6 : 6) * B.P, B.hy); else { SOUND.tick(); B.sparks.push(...[0, 1, 2].map(() => ({ x: B.cx + (s === "L" ? -8 : 8) * B.P, y: B.hy, vx: (Math.random() - 0.5) * 50 * B.P, vy: (-15 - Math.random() * 30) * B.P, t: 0.3, c: (SPARK[B.kind] || [WHITE])[0] }))); }
      };
      ctx.side(hit);
      B.c.addEventListener("pointerdown", (e) => { e.stopPropagation(); const r = B.c.getBoundingClientRect(); hit(e.clientX - r.left < r.width / 2 ? "L" : "R"); });
      return B.loop((dt, t) => {
        t0 = t; pos += ((side === "L" ? -1 : side === "R" ? 1 : 0) - pos) * Math.min(1, dt * 18);
        const P = B.P, want = side === "L" ? "R" : side === "R" ? "L" : null, sz = Math.max(16, 7 * P);
        B.text("←", 8 * P, B.floor - 6 * P, sz, want === "L" || !want ? WHITE : FAINT, "left", true);
        B.text("→", B.W - 8 * P, B.floor - 6 * P, sz, want === "R" || !want ? WHITE : FAINT, "right", true);
        drawKind(B, B.k, { side: pos, t });
        B.count(`${Math.max(0, Math.ceil(secs - t))}초`); ctx.prog(score());
        if (!fin && (good >= n || t >= secs)) {
          fin = true; SOUND.done();
          ctx.done(score());
        }
      });
    } },
    // ---------------------------------------------------------------- 피하고 붙잡기 (덤비는 도둑 · 산적)
    react: { name: "회피와 제압", how: "화살표 방향으로 회피한 뒤, ‘지금!’이 뜨면 Space로 제압한다 (상자를 눌러도 된다)", play(ctx) {
      const B = bbox(ctx), rounds = ctx.p.rounds || 4, win = 0.75 * ctx.ease, ready = 1.4;
      const dirs = [["L", "→"], ["R", "←"], ["U", "↓"]], away = { L: "R", R: "L", U: "D" };   /* 덤벼 오는 쪽에 피할 방향 화살표 */
      let r = 0, sum = 0, phase = "ready", t0 = performance.now(), cur = dirs[Math.floor(Math.random() * 3)], msg = "", dodge = 0, dodged = null, marks = [];
      const next = () => { cur = dirs[Math.floor(Math.random() * 3)]; phase = "warn"; t0 = performance.now(); msg = ""; dodged = null; SOUND.tick(); };
      const score = (s, good) => { sum += s; r++; marks.push(good); if (good) B.hit(s, foeX(), B.floor - 10 * B.P); else B.miss(); if (r >= rounds) setTimeout(() => ctx.done(sum / rounds), 600); else setTimeout(next, 700); phase = "rest"; };
      const foeX = () => (cur[0] === "L" ? B.W / 2 - 16 * B.P : cur[0] === "R" ? B.W / 2 + 16 * B.P : B.W / 2);
      ctx.side((s) => { if (phase !== "warn") return; const dt = (performance.now() - t0) / 1000; if (s === away[cur[0]] || (cur[0] === "U" && s === "D")) { dodge = clamp(1 - Math.max(0, dt - 0.3) / win, 0.3, 1); dodged = s; phase = "counter"; t0 = performance.now(); } else { msg = "hit"; score(0, false); } });
      ctx.press((down) => { if (!down) return; if (phase === "counter") { const dt = (performance.now() - t0) / 1000, ok = dt > 0.35 && dt < 0.35 + win; msg = ok ? "back" : ""; score(dodge * (ok ? 1 : 0.5), ok); } });
      B.c.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); const b = B.c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        if (phase === "counter") { ctx.pressNow(); return; } ctx.sideNow(y - 0.5 > Math.abs(x - 0.5) ? "D" : x < 0.5 ? "L" : "R"); });   /* 피할 쪽(왼쪽 · 오른쪽 · 아래)을 누른다 */
      return B.loop(() => {
        const P = B.P, W = B.W, now = (performance.now() - t0) / 1000, fs = Math.max(14, 4 * P);
        if (phase === "ready" && now > ready) next();
        if (phase === "warn" && now > win + 0.3) { msg = "hit"; score(0, false); }
        if (phase === "counter" && now > 0.35 + win + 0.3) { msg = ""; score(dodge * 0.4, false); }
        /* 나 (가운데) · 도둑 (덤벼 오는 쪽에서 다가온다) */
        const k = phase === "warn" ? clamp(now / (win + 0.3), 0, 1) : phase === "ready" ? 0 : 1;
        const fx0 = cur[0] === "L" ? 14 * P : cur[0] === "R" ? W - 14 * P : W / 2, fx = lerp(fx0, foeX(), k);
        const stagger = phase === "rest" && msg === "back" ? (cur[0] === "L" ? -6 : 6) * P : 0;
        const fy = cur[0] === "U" && phase !== "ready" ? lerp(B.top + 6 * P, B.floor - bh("thief") * P, k) : B.floor - bh("thief") * P;
        if (phase !== "ready" || cur[0] !== "U") B.spr("thief", fx - (bw("thief") * P) / 2 + stagger, fy);
        const dx = dodged === "L" ? -12 * P : dodged === "R" ? 12 * P : phase === "rest" && msg === "hit" ? (cur[0] === "L" ? 4 : cur[0] === "R" ? -4 : 0) * P : 0, dy = dodged === "D" ? 5 * P : 0;
        if (dy) B.rect(W / 2 - 5 * P + dx, B.floor - 10 * P, 10 * P, 10 * P, WHITE); else B.spr("me", W / 2 - 5 * P + dx, B.floor - bh("me") * P);
        if (phase === "warn") B.text(cur[1], cur[0] === "L" ? 10 * P : cur[0] === "R" ? W - 10 * P : W / 2 + 14 * P, cur[0] === "U" ? B.top + 10 * P : B.floor - 18 * P, Math.max(24, 10 * P), BAD, cur[0] === "L" ? "left" : cur[0] === "R" ? "right" : "center", true);
        if (phase === "counter" && now > 0.35 && now < 0.35 + win) B.text("지금!", W / 2, B.top + 2 * P, fs + 4, WHITE, "center", true);
        if (phase === "ready") B.text("준비", W / 2, B.top + 2 * P, fs, DIM, "center");
        for (let i = 0; i < rounds; i++) B.rect(W - 8 * P - (rounds - i) * 4 * P, B.top - 4 * P, 3 * P, 3 * P, i < marks.length ? (marks[i] ? GOOD : BAD) : FAINT);
        ctx.prog(sum / rounds);
      });
    } },
    // ---------------------------------------------------------------- 싸움 (투사체를 피하며 반격)
    /* p = { foe: 적 이름, foeKinds: 적 부대의 공격들(속성 id·arrow·gun), myEls: 내가 익힌 속성 [{id, lv}], spell: 처음 고른 속성,
     *       enemies: 적 수, tough: 적 체력 더함, dmg: 무기 공격력, color }
     * 화살표·WASD(휴대폰은 끌기)로 피하고, 공격은 가장 가까운 적에게 저절로 나간다. 숫자키(또는 속성 버튼)로 속성을 바꾸고, Space(특기)로 속성의 특기.
     * 적 공격 — 활: 세 발씩 흩뿌림 · 화승총: 붉은 조준선 뒤 빠른 탄 · 불꽃: 날아와 터지는 불덩이 · 얼음: 부채꼴 파편(맞으면 느려짐) · 번개: 경고선 뒤 세로 낙뢰
     *   · 대지: 그림자가 먼저 보이고 떨어지는 바위 · 바람: 휘어 오는 칼바람 · 덩굴: 발밑에서 솟는 뿌리(걸리면 묶임) · 빛: 경고 뒤 넓은 빛줄기 · 그림자: 가까이 와야 보이는 화살
     * 내 특기 — 마법이 없으면 세 갈래 공격. 상극 속성으로 치면 1.5배. 솜씨(lv)가 높을수록 특기가 빨리 돌아온다. 다섯 번 맞으면 쓰러진다 */
    battle: { name: "전투", how: "화살표(드래그)로 이동하고, 공격은 자동. 숫자키로 속성 변경, Space로 특기", play(ctx) {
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
        if (!k) { for (const a of [-0.25, 0, 0.25]) mybolts.push({ x: me.x, y: me.y - 8, vx: Math.sin(a) * 320, vy: -Math.cos(a) * 320, dmg: (P.dmg || 1) + 1, k: null }); msg = "3연발"; return; }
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
        label(g, cel() ? `${EL[cel()].name} Lv${lv()}` : "기본 공격", 8, H - 8, cel() ? colOf(cel()) : col.dim, "left", 12);
        label(g, `${Math.max(0, Math.ceil(dur - t))}초`, W - 8, H - 24, col.dim, "right", 12);
        label(g, spec > 0 ? `${cel() ? EL[cel()].special : "특기"} ${Math.ceil(spec)}` : `${cel() ? EL[cel()].special : "특기"} 준비`, W - 8, H - 8, spec > 0 ? col.dim : col.zone, "right", 12);
        label(g, msg, W / 2, H * 0.45 - 6, col.dim, "center", 12);
      });
      return () => { stopLoop(); };
    } },
    // ---------------------------------------------------------------- 말 고르기 (사람 대하기)
    talk: { name: "대화 선택", how: "손님의 표정을 보고 알맞은 말투를 고른다", play(ctx) {
      /* 일터 화면에서는 평소 대화창(Sims.talkWin, ui.js)에 손님 얼굴과 기색을 띄우고 말을 고른다. 대화창이 없으면 상자 안 글 판 */
      const n = ctx.client, rounds = ctx.p.rounds || 2, tr = n ? n.traits : { kindness: 0.6, bravery: 0.5, ambition: 0.5, greed: 0.4 };
      const rank = TONES.slice().sort((a, b) => tr[b.trait] - tr[a.trait]), win = ctx.full && root.Sims.talkWin;
      const who = n ? n.name : "손님", c = who.charCodeAt(who.length - 1), josa = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "은" : "는";
      let r = 0, sum = 0, off = null; const box = win ? null : el("div", { class: "simtalk" }); if (box) ctx.box.append(box);
      const close = () => { if (off) off(); off = null; };
      const round = () => {
        const want = rank[r % 2 === 0 || rank[1] === undefined ? 0 : (Math.random() < 0.7 ? 0 : 1)], cue = want.cue[r % want.cue.length], opts = shuffle(TONES);
        const pick = (t) => { if (!t) return; sum += t === want ? 1 : t === rank[1] ? 0.5 : 0; r++; ctx.prog(sum / rounds); if (r >= rounds) { close(); ctx.done(sum / rounds); } else round(); };
        const text = `${who}${josa} ${cue}.`;
        ctx.num((k) => pick(opts[k - 1]));
        if (win) { close(); off = win({ who: n, sub: ctx.step.name, text, choices: opts.map((t) => [t.say, t.name]), pick: (i) => pick(opts[i]) }); }
        else box.replaceChildren(el("p", null, text), el("div", { class: "simchoices" }, opts.map((t) => el("button", { type: "button", class: "wbtn", onclick: () => pick(t) }, t.name))));
      };
      round();
      return close;
    } },
    // ---------------------------------------------------------------- 살피기: 돋보기로 훑어 찾는다 (진료는 아픈 부위, 그 밖엔 물건 줄에서 다른 하나)
    observe: { name: "조사", how: "돋보기를 움직여 살펴보고, 찾으면 누른다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {}, P = B.P, rounds = ctx.p.rounds || 3, limit = 9 * ctx.ease, part = partOf(ctx.client);
      B.noProps = true;
      const R = (c.night ? 4 : 5) + ((c.gear || {}).lens || 0);   /* 밤엔 돋보기로 보이는 곳이 좁다 · 놋쇠 돋보기는 넓다 */
      let r = 0, sum = 0, t0 = 0, now = 0, fin = false, lx = 0, ly = 0, s = P, ox = 0, oy = 0, gw = 0, gh = 0;
      /* 진료: 부위와 증상 자리 / 물건: 줄과 다른 하나 */
      const D = part && PARTS[part], marks = D ? shuffle(D.spots).slice(0, Math.min(rounds, D.spots.length)).map(([x, y], i) => ({ x, y, type: markOf(ctx.client, i), found: false })) : [];
      const total = D ? marks.length : rounds, obj = "jar", N = 6;
      let base = null, odd = null, at = 0;
      const newRow = () => { base = glyph("o" + Math.random()); odd = base.slice(); odd.splice(Math.floor(Math.random() * odd.length), 1); at = Math.floor(Math.random() * N); };
      if (!D) newRow();
      const ow = bw(obj) + 4;   /* 물건 하나의 자리 (칸) */
      const layout = () => {
        gw = D ? D.w : N * ow; gh = D ? D.h : bh(obj);
        s = Math.max(2, Math.floor(Math.min((B.W * (D ? 0.62 : 0.86)) / gw, (B.floor - B.top - 6 * P) / gh)));
        ox = Math.round(B.W / 2 - (gw * s) / 2); oy = B.floor - gh * s;
      };
      layout(); lx = gw / 2; ly = gh / 2;
      const next = (score) => { sum += score; r++; t0 = now; if (r >= total) { fin = true; SOUND.done(); setTimeout(() => ctx.done(sum / total), 500); } else if (!D) newRow(); };
      const timeScore = () => clamp(1 - Math.max(0, now - t0 - 2) / limit, 0.4, 1);
      const look = () => {
        if (fin) return;
        if (D) {
          const m = marks.filter((m) => !m.found).sort((a, b) => Math.hypot(a.x - lx, a.y - ly) - Math.hypot(b.x - lx, b.y - ly))[0];
          if (m && Math.hypot(m.x - lx, m.y - ly) <= 3) { m.found = true; B.hit(1, ox + m.x * s, oy + m.y * s); next(timeScore()); } else B.miss();
        } else {
          const i = Math.round((lx - ow / 2) / ow);
          if (i < 0 || i >= N || Math.abs(lx - (i * ow + ow / 2)) > R) return B.miss();
          if (i === at) { B.hit(1, ox + lx * s, oy + gh * s * 0.5); next(timeScore()); } else { B.miss(); next(0); }
        }
      };
      ctx.press((down) => { if (down) look(); });
      B.c.addEventListener("pointerdown", (e) => { [lx, ly] = tapAt(B, e, ox, oy, s); });   /* 누른 곳으로 돋보기를 옮긴다 (그다음 누르기가 살피기) */
      return B.loop((dt, t) => {
        now = t; layout();
        const h = ctx.held, sp = (D ? 16 : 22) * dt;
        lx = clamp(lx + ((h.R ? 1 : 0) - (h.L ? 1 : 0)) * sp, 0, gw); ly = clamp(ly + ((h.D ? 1 : 0) - (h.U ? 1 : 0)) * sp, 0, gh);
        if (!fin && t - t0 > limit) { B.miss(); next(0); }
        /* 남은 시간: 위쪽 줄 */
        B.rect(8 * P, B.top, B.W - 16 * P, Math.max(2, P / 2), FAINT); B.rect(8 * P, B.top, (B.W - 16 * P) * clamp(1 - (t - t0) / limit, 0, 1), Math.max(2, P / 2), DIM);
        const g = B.g, cx = ox + lx * s, cy = oy + ly * s, rr = R * s;
        if (D) {
          g.drawImage(partSprite(part, c.night), ox, oy, D.w * s, D.h * s);
          if (c.night) { g.save(); g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.clip(); g.drawImage(partSprite(part, false), ox, oy, D.w * s, D.h * s); g.restore(); }
          for (const m of marks) if (m.found || Math.hypot(m.x - lx, m.y - ly) < R - 1) mark(B, m.type, ox + m.x * s, oy + m.y * s, s);
        } else {
          B.rect(ox - 2 * s, oy + gh * s, (gw + 4) * s, s, WHITE);   /* 선반 · 창턱 */
          for (let i = 0; i < N; i++) {
            const x = ox + (i * ow + 2) * s, near = Math.abs(lx - (i * ow + ow / 2)) < R - 1;
            g.drawImage(bsprite(obj, c.night && !near ? { "#": MID } : null), x, oy, bw(obj) * s, bh(obj) * s);
            const cells = i === at ? odd : base, gx = x + Math.floor((bw(obj) - 5) / 2) * s, gy = oy + Math.floor((bh(obj) - 5) / 2 + 0.5) * s;
            for (const [a, b] of cells) B.rect(gx + a * s, gy + b * s, s, s, near ? WHITE : c.night ? FAINT : DIM);
          }
        }
        if (!fin) lensRing(B, cx, cy, R, s);
        B.count(`발견 ${D ? marks.filter((m) => m.found).length : r} / ${total}`); ctx.prog(sum / total);
      });
    } },
    // ---------------------------------------------------------------- 순서 외우기: 제단 촛불(기도) · 선반 단지가 차례로 깜빡인다 → 그 차례대로
    memory: { name: "순서 기억하기", how: "켜지는 순서를 기억했다가 그 순서대로 선택한다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {}, P = B.P, altar = B.kind === "candle", feast = altar && c.feast;
      B.noProps = true;
      const len = (ctx.p.len || 4) + (feast ? 1 : 0), K = len >= 5 ? 6 : 5, seq = Array.from({ length: len }, () => Math.floor(Math.random() * K));
      const hs = [9, 14, 18, 13, 8, 11], step = 0.9 / ctx.ease;
      let i = 0, got = 0, input = false, sel = 0, fin = false, lit = new Set(), flash = -1, tapI = -1;
      const pitch = (k) => 392 * Math.pow(2, [0, 2, 4, 7, 9, 12][k] / 12);
      const xs = () => Array.from({ length: K }, (_, k) => Math.round(B.W / 2 + (k - (K - 1) / 2) * 20 * P));
      const light = (k) => {
        if (!input || fin) return;
        sel = k;
        if (k === seq[i]) { got++; i++; lit.add(k); SOUND.note(pitch(k)); B.hit(0.6, xs()[k], B.floor - 30 * P); ctx.prog(got / len); if (i >= len) { fin = true; SOUND.done(); setTimeout(() => ctx.done(1), 600); } }
        else { fin = true; B.miss(); setTimeout(() => ctx.done((got / len) * 0.8), 600); }
      };
      ctx.side((d) => { if (d === "L") sel = (sel + K - 1) % K; if (d === "R") sel = (sel + 1) % K; });
      ctx.num((k) => { if (k <= K) light(k - 1); });
      ctx.press((down) => { if (down) light(tapI >= 0 ? tapI : sel); tapI = -1; });
      B.c.addEventListener("pointerdown", (e) => { const r = B.c.getBoundingClientRect(), x = (e.clientX - r.left) * (B.W / (r.width || B.W)), X = xs(); tapI = X.reduce((b, v, k) => (Math.abs(v - x) < Math.abs(X[b] - x) ? k : b), 0); });
      return B.loop((dt, t) => {
        const P = B.P, X = xs();
        /* 보여 주기: 차례로 하나씩 켰다 끈다 */
        if (!input) { const k = Math.floor((t - 0.4) / step), on = t - 0.4 - k * step < step * 0.7; if (k >= len) input = true; else if (k >= 0 && on) { if (flash !== k) { flash = k; SOUND.note(pitch(seq[k])); } } else flash = -1; }
        const now = !input && flash >= 0 ? seq[flash] : -1;
        /* 차례 칸 */
        for (let j = 0; j < len; j++) { const x = B.W / 2 + (j - (len - 1) / 2) * 9 * P - 3 * P, y = B.top - 3 * P; B.rect(x, y, 6 * P, 6 * P, j < got ? WHITE : FAINT); B.rect(x + P, y + P, 4 * P, 4 * P, j < got ? HEAT[1] : INK); }
        const ay = B.floor - 10 * P;
        if (altar) {   /* 제단: 천 덮인 긴 상 */
          const ax = X[0] - 14 * P, aw = X[K - 1] - X[0] + 28 * P;
          B.rect(ax, ay, aw, 2 * P, WHITE); B.rect(ax + 2 * P, ay + 2 * P, aw - 4 * P, P, WHITE); B.rect(ax + 4 * P, ay + 3 * P, aw - 8 * P, 7 * P, WHITE); B.rect(ax + 6 * P, ay + 4 * P, aw - 12 * P, 6 * P, INK);
          B.rect(B.W / 2 - P, ay + 4 * P, 2 * P, 6 * P, WHITE); B.rect(B.W / 2 - 4 * P, ay + 6 * P, 8 * P, 2 * P, WHITE);
          if (feast) for (let q = 0; q <= (aw - 8 * P) / P; q++) { const x = ax + 4 * P + q * P, sag = Math.round(2.5 * Math.sin(Math.PI * ((q % 18) / 18))); B.rect(x, ay + (3 + sag) * P, P, P, q % 3 ? COL.g : COL.G); if (q % 18 === 9) { B.rect(x - P, ay + (4 + sag) * P, 3 * P, 2 * P, "#e8a0a8"); B.rect(x, ay + (4 + sag) * P, P, P, COL.y); } }
        } else { B.rect(X[0] - 12 * P, ay, X[K - 1] - X[0] + 24 * P, 2 * P, WHITE); B.rect(X[0] - 10 * P, ay + 2 * P, 2 * P, 8 * P, WHITE); B.rect(X[K - 1] + 8 * P, ay + 2 * P, 2 * P, 8 * P, WHITE); }   /* 선반 */
        for (let k = 0; k < K; k++) {
          const x = X[k], on = k === now || lit.has(k);
          if (altar) {
            const h = hs[k], tp = ay - h * P;
            B.rect(x - 4 * P, ay - 2 * P, 8 * P, 2 * P, WHITE); B.rect(x - P, ay - 5 * P, 2 * P, 3 * P, WHITE); B.rect(x - 2 * P, ay - 6 * P, 4 * P, P, WHITE);
            B.rect(x - 1.5 * P, tp, 3 * P, (h - 6) * P, WHITE); B.rect(x + 0.5 * P, tp, P, (h - 6) * P, DIM); B.rect(x - 0.5 * P, tp - P, P, P, DIM);
            if (on) { const w = Math.sin(t * 9 + k) * 0.4 * P; B.rect(x - P + w, tp - 4 * P, 2 * P, 3 * P, HEAT[1]); B.rect(x - 0.5 * P + w, tp - 5 * P, P, P, HEAT[2]); B.rect(x - 0.5 * P, tp - 3 * P, P, 2 * P, HEAT[2]); }
          } else {
            const y = ay - bh("jar") * P - (on ? 2 * P : 0);
            B.spr("jar", x - (bw("jar") * P) / 2, y, on ? { o: HEAT[0] } : null);
          }
          if (input && !fin && k === sel) { const sy = ay - (altar ? hs[k] + 9 : bh("jar") + 5) * P; B.rect(x - 2 * P, sy, 5 * P, P, WHITE); B.rect(x - P, sy + P, 3 * P, P, WHITE); B.rect(x, sy + 2 * P, P, P, WHITE); }
        }
        B.count(input ? `${got} / ${len}` : "순서를 기억하세요");
      });
    } },
    // ---------------------------------------------------------------- 낱말 옮기기: 벽의 사전을 보고 종이의 낯선 글을 우리말로 옮겨 적는다
    match: { name: "단어 번역", how: "벽의 사전을 보고 낯선 글자의 뜻을 고른다", play(ctx) {
      const B = bbox(ctx), c = ctx.cond || {};
      B.noProps = true;
      const vocab = shuffle(ctx.vocab && ctx.vocab.length >= 4 ? ctx.vocab : ["물", "불", "길", "빛", "돌", "숲"]).slice(0, 6), n = Math.min(4, ctx.p.words || 3), limit = 20 * ctx.ease * (c.order ? 0.7 : 1) * ((c.gear || {}).match || 1);   /* 사전 책: 넉넉하다 */   /* 급한 글: 시간이 짧다 */
      const seed = ctx.p.script || "glyphs", gl = Object.fromEntries(vocab.map((v) => [v, glyph(seed + v)]));
      const words = shuffle(vocab).slice(0, n), done = [];
      let i = 0, sum = 0, sel = 0, opts = [], fin = false, now = 0, tapI = -1, q = 4, X0 = 0, Y0 = 0, lo = false;   /* lo: 낮고 넓은 판(휴대폰 가로)은 사전을 두 줄로 접은 낮은 배치 */
      const round = () => { const want = words[i]; opts = shuffle([want, ...shuffle(vocab.filter((v) => v !== want)).slice(0, 3)]); sel = 0; };
      const end = () => { if (fin) return; fin = true; SOUND.done(); setTimeout(() => ctx.done((sum / n) * clamp(1.15 - now / limit * 0.4, 0.6, 1)), 500); };
      const pick = (k) => { if (fin || !opts[k]) return; const ok = opts[k] === words[i]; done.push(ok ? opts[k] : null); if (ok) { sum++; B.hit(0.7, slip(k)[0] + 5 * q, slip(k)[1] + 5 * q); } else B.miss(); i++; if (i >= n) end(); else round(); ctx.prog(sum / n); };
      const slipL = (k) => [132 * q + (k % 2) * 12 * q, (lo ? 6 : 10) * q + Math.floor(k / 2) * (lo ? 12 : 14) * q], slip = (k) => { const [x, y] = slipL(k); return [X0 + x, Y0 + y]; };   /* 판 안 자리 · 화면 자리 */
      ctx.num((k) => pick(k - 1));
      ctx.side((d) => { sel = d === "L" ? sel & 2 : d === "R" ? sel | 1 : d === "U" ? sel & 1 : sel | 2; });
      ctx.press((down) => { if (down) pick(tapI >= 0 ? tapI : sel); tapI = -1; });
      B.c.addEventListener("pointerdown", (e) => { const r = B.c.getBoundingClientRect(), k = B.W / (r.width || B.W), x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; tapI = [0, 1, 2, 3].find((j) => { const [sx, sy] = slip(j); return x >= sx && x <= sx + 10 * q && y >= sy && y <= sy + 10 * q; }) ?? -1; });
      round();
      return B.loop((dt, t) => {
        now = t; q = Math.max(2, Math.floor(Math.min(B.W / 162, B.H / 54))); lo = q < 3 && Math.floor(Math.min(B.W / 162, B.H / 38)) > q; if (lo) q = Math.floor(Math.min(B.W / 162, B.H / 38));
        const D = lo ? 30 : 43, dH = lo ? 24 : 40, ph = lo ? 21 : 34;   /* 책상 높이 · 사전 높이 · 종이 높이 */
        X0 = Math.max(0, Math.round((B.W - 156 * q) / 2)); Y0 = Math.max(0, Math.round((B.H - (D + 5) * q) / 2));
        B.g.save(); B.g.translate(X0, Y0);   /* 판을 상자 가운데에 */
        if (!fin && t > limit * 1.5) end();
        const C = (v) => v * q, gly = (cells, x, y, sz, col) => cells.forEach(([a, b]) => B.rect(x + a * sz, y + b * sz, sz, sz, col));
        /* 남은 시간 */
        B.rect(C(6), C(2), C(144), Math.max(2, q / 2), FAINT); B.rect(C(6), C(2), C(144) * clamp(1 - t / (limit * 1.5), 0, 1), Math.max(2, q / 2), DIM);
        /* 벽의 사전 (사전 책이 있으면 가죽 등 · 책갈피 · 두툼한 책장) */
        const gid = (c.gear || {}).ids || [];
        if (gid.includes("dict")) { B.rect(C(3), C(5), C(3), C(dH), COL.H); B.rect(C(4), C(5), q, C(dH), COL.h); for (let k = 0; k < 3; k++) B.rect(C(7 + k), C(5 + dH + k * 0.6), C(37 - k * 2), Math.max(1, q / 2), k % 2 ? DIM : WHITE); B.rect(C(37), C(5 + dH), C(2), C(5), COL.r); B.rect(C(37), C(10 + dH), q, q, COL.R); }   /* 책갈피는 아래로 늘어진다 */
        B.rect(C(6), C(5), C(38), C(dH), WHITE); B.rect(C(7), C(6), C(36), C(dH - 2), INK); B.rect(C(24.5), C(4), q, C(2), DIM);
        vocab.forEach((v, j) => { const col = lo ? j % 2 : 0, y = C(9 + (lo ? Math.floor(j / 2) : j) * 6); gly(gl[v], C(lo ? 9 + col * 18 : 10), y, Math.max(1, Math.round(0.8 * q)), WHITE); B.text(v, C(lo ? 19 + col * 18 : 22), y + C(3.8), Math.max(11, Math.round(2.8 * q)), WHITE); });
        /* 책상 위 종이: 위는 낯선 글, 아래는 옮겨 적은 말 */
        const px = C(54), pw = C(70), py = C(7), cw = pw / n;
        B.rect(px, py, pw, C(ph), WHITE); B.rect(px + q, py + q, pw - 2 * q, C(ph - 2), INK);
        words.forEach((v, j) => {
          const x = px + j * cw + cw / 2;
          gly(gl[v], x - 4 * q, py + C(lo ? 3 : 5), Math.round((lo ? 1.2 : 1.6) * q), j < i ? DIM : j === i && !fin ? HEAT[1] : FAINT);
          const aY = lo ? ph - 3.5 : ph - 8;   /* 옮겨 적은 말 줄 (낮은 배치는 낯선 글과 겹치지 않게 아래로) */
          if (j < i) { if (done[j]) B.text(done[j], x, py + C(aY), Math.max(14, 4 * q), HEAT[2], "center", true); else B.rect(x - 4 * q, py + C(aY - 1), C(8), q, BAD); }
          else B.rect(x - 4 * q, py + C(aY + 1), C(8), Math.max(1, q / 2), DIM);
        });
        B.rect(-X0, C(D + 2), B.W, q, FAINT); B.rect(px - C(6), C(D), pw + C(12), C(2), WHITE);
        if (gid.includes("brush")) B.spr("brushpot", C(45), C(D) - 10 * q, null, q);   /* 사전과 종이 사이 */   /* 좋은 붓: 책상 위 먹통에 꽂혀 있다 */
        if (c.order) { const hx = px + pw - C(2), hy = C(D - 7); for (const [a, b, w] of [[0, 0, 7], [1, 1, 5], [2, 2, 3], [3, 3, 1], [2, 4, 3], [1, 5, 5], [0, 6, 7]]) B.rect(hx + a * q, hy + b * q, w * q, q, b === 0 || b === 6 ? WHITE : COL.y); B.rect(px - C(4), C(D - 6), C(10), C(6), WHITE); B.rect(px - C(3), C(D - 5), C(8), C(4), INK); B.rect(px, C(D - 4), C(2), C(2), BAD); }   /* 급한 편지: 모래시계와 붉은 봉인 */
        /* 고를 낱말 쪽지 넷 */
        if (!fin) opts.forEach((v, k) => { const [x, y] = slipL(k); B.rect(x, y, C(10), C(10), k === sel ? WHITE : DIM); B.rect(x + q, y + q, C(8), C(8), INK); B.text(v, x + C(5), y + C(7), Math.max(13, Math.round(3.6 * q)), WHITE, "center", true); B.text(String(k + 1), x + C(1.6), y + C(3.2), Math.max(10, Math.round(2.2 * q)), DIM); });
        B.g.restore();
        B.count(`${Math.min(i + 1, n)} / ${n}`);
      });
    } },
  };
  for (const [id, impl] of Object.entries(HANDS)) G.registerHand(id, impl);
  const register = (id, impl) => { HANDS[id] = impl; G.registerHand(id, impl); };
  // ================================================================ 진행기: 단계를 차례로
  /* 상자 그림으로 하는 손 (나머지는 상자 안 글 판에서) */
  const SCENE_TOOLS = new Set(["drop", "gauge", "rhythm", "timing", "measure", "grind", "react", "observe", "memory", "match"]);
  let cur = null, lastWk = null;
  /* 랭크 표시: 단계 옆의 작은 글자와, 완성도 막대에 새긴 D · C · B · A · S 자리 (자리는 engine의 RANKS 그대로) */
  const rankTag = (q, fresh) => { const r = root.Asteria.rankOf(q); return el("b", { class: `rk rk${r[0]}${fresh ? " new" : ""}` }, r); };
  function gradeBar() {
    const from = (c) => root.Asteria.RANKS.filter(([r]) => r[0] === c).pop()[1], L = ["D", "C", "B", "A", "S"];
    return el("div", { class: "simdone" }, el("span", null, "완성도"), el("i", null, el("b"), ...L.map((c, i) => { const a = from(c), z = i < 4 ? from(L[i + 1]) : 1, m = el("s", { "data-at": a }, c); m.style.left = a * 100 + "%"; m.style.width = (z - a) * 100 + "%"; return m; })));
  }
  const setBar = (bar, q) => { bar.querySelector("b").style.width = clamp(q, 0, 1) * 100 + "%"; for (const m of bar.querySelectorAll("s")) m.classList.toggle("on", q >= +m.dataset.at); };
  const touchy = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  /** 업무를 시작한다. host 안에 그린다. onEnd({scores} | {auto:true} | null)
   *  host가 .craft 안에 있으면 전체 화면: 위 왼쪽 일 이름 · 위 오른쪽 단계 글줄, 가운데 상자, 아래 완성도 · 횟수, 맨 아래 키 */
  function run(host, wk, lv, onEnd, extra = {}) {
    stop();
    const steps = wk.steps, scores = [], ranked = root.Asteria.ranked(wk);   /* 물건이 안 나오는 일(기도 · 순찰 · 진료)은 랭크도 완성도 막대도 없다. 마친 단계에 ✓만 */
    const ease = 1 + 0.18 * (Math.max(1, lv) - 1);
    const full = !!(host.closest && host.closest(".craft"));
    const st = { wk, i: 0, cleanup: null, pressCb: null, sideCb: null, enterCb: null, keyDown: null, keyUp: null, onEnd, added: [], held: { L: false, R: false, U: false, D: false }, part: 0 };
    const dirOf = (e) => (/^(arrowleft|a)$/i.test(e.key) ? "L" : /^(arrowright|d)$/i.test(e.key) ? "R" : /^(arrowup|w)$/i.test(e.key) ? "U" : /^(arrowdown|s)$/i.test(e.key) ? "D" : null);
    cur = st; lastWk = wk;
    /* 이 일의 모든 단계 (세상에서 한 단계 포함). wk.all이 없으면 이 판의 단계들 */
    const all = wk.all || steps, at0 = wk.all ? wk.at || 0 : 0, prior = wk.prior || [];
    host.classList.toggle("full", full);
    const head = el("div", { class: "simsteps" }), body = el("div", { class: "simbody" }), keys = el("div", { class: "simkeys" }), foot = el("div", { class: "simfoot" });
    const cnt = el("div", { class: "simcount" }), done = gradeBar();
    const client = extra.client || null, touch = touchy();
    const who = el("div", { class: "simwho" }, el("b", null, wk.name || ""), client ? el("small", null, client.name) : null);
    host.replaceChildren(...(full ? [el("div", { class: "simtop" }, who, head), body, el("div", { class: "simline" }, ranked ? done : null, cnt), foot] : [head, body, foot]));
    const autoBtn = el("button", { type: "button", class: "wbtn simauto", onclick: () => end({ auto: true }) }, full && !touch ? "[Tab] 자동 진행" : "자동 진행");
    foot.append(keys, autoBtn, el("button", { type: "button", class: "wbtn simquit", onclick: () => end(null) }, full && !touch ? "[Esc] 그만두기" : "그만두기"));
    const gi = () => at0 + st.i;   /* 지금 단계의 전체 차례 */
    const scored = (s) => ranked && (s.scored ?? (!all.some(root.Asteria.isCraft) || root.Asteria.isCraft(s))), scoreAt = (i) => (i < at0 ? prior[i] : scores[i - at0]);
    const chips = (fresh) => {
      if (!full) { head.replaceChildren(...steps.map((s, i) => el("span", { class: "simstep" + (i === st.i ? " on" : "") + (i < st.i ? " done" : "") }, s.name))); return; }
      const list = all.map((s, i) => [s, i]).filter(([s]) => !s.skip);
      head.replaceChildren(...list.flatMap(([s, i], j) => [j ? el("span", { class: "simdot" }, "·") : null, el("span", { class: "simstep" + (i < gi() ? " done" : i === gi() ? " on" : "") }, i < gi() && !scored(s) ? "✓ " : "", s.name || "", i < gi() && scored(s) ? rankTag(scoreAt(i) ?? 0, fresh && i === gi() - 1) : "")]).filter(Boolean));
    };
    /* 완성도: 끝낸 단계의 점수와 지금 단계의 점수를 합친 하나의 막대. 멈춘 자리가 곧 랭크다 */
    const showPct = () => {
      const live = all.map((s, i) => (i < gi() ? scoreAt(i) ?? (s.skip ? undefined : 0) : i === gi() ? st.part : undefined));
      setBar(done, wk.q ? wk.q(live) : root.Asteria.workQuality(wk, live));
    };
    let lastCnt = null;
    const count = (text) => { if (text === lastCnt) return; lastCnt = text; cnt.textContent = text || ""; };
    const showKeys = (kk) => keys.replaceChildren(...kk.map(([k, v]) => el("span", null, el("kbd", null, k), v ? " " + v : "")));
    /* 때를 맞추는 놀이는 처음 누를 때 시작한다 (화면이 바뀌자마자 바늘이 달아나지 않게) */
    const GATE = ["gauge", "rhythm", "timing"];
    const press = (down) => { if (down && !st.go) { st.go = true; if (GATE.slice(1).includes((steps[st.i] || {}).tool)) return; } if (st.pressCb) st.pressCb(down); };
    host.addEventListener("pointerdown", (e) => { if (e.target.closest("button") || !st.pressCb) return; e.preventDefault(); press(true); });   /* 판 어디를 눌러도 된다 (휴대폰은 큰 단추가 있던 자리를 누른다) */
    root.addEventListener("pointerup", st.pu = () => press(false));
    st.keyDown = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); end(null); return; }   /* Esc = 그만두기 */
      e.stopImmediatePropagation();
      if (e.key === "Tab") { e.preventDefault(); if (!autoBtn.hidden) end({ auto: true }); }   /* Tab = 맡기기 */
      else if (e.key === " " || e.code === "Space") { e.preventDefault(); if (!e.repeat) press(true); }
      else if (e.key === "Enter") { e.preventDefault(); st.enterCb && st.enterCb(); }
      else if (/^[1-8]$/.test(e.key) && st.numCb) { e.preventDefault(); st.numCb(+e.key); }
      else if (dirOf(e)) { e.preventDefault(); st.held[dirOf(e)] = true; if (!e.repeat) st.sideCb && st.sideCb(dirOf(e)); }
    };
    st.keyUp = (e) => { if (e.key === " " || e.code === "Space") { e.stopImmediatePropagation(); press(false); } else if (dirOf(e)) { e.stopImmediatePropagation(); st.held[dirOf(e)] = false; } };
    root.addEventListener("keydown", st.keyDown, true); root.addEventListener("keyup", st.keyUp, true);
    function begin() {
      chips(); st.part = 0; showPct(); count("");
      const s = steps[st.i], hand = HANDS[s.tool], kind = sceneOf(s, wk);
      autoBtn.hidden = s.craft === false; st.go = !GATE.includes(s.tool);
      st.pressCb = st.sideCb = st.enterCb = st.numCb = null;
      showKeys((touch ? KEYS_TOUCH[s.tool] : null) || KEYS[s.tool] || []);
      host.title = hand.how;   /* 긴 설명은 판 위에 띄우지 않고, 마우스를 올리면 보인다 */
      body.replaceChildren();
      const onStage = SCENE_TOOLS.has(s.tool);
      body.className = "simbody" + (onStage ? " stage" : " panel");
      const box = onStage || !full ? body : body.appendChild(el("div", { class: "simcard" }));   /* 말 · 글 · 무늬 단계는 상자 안 글 판에서 */
      let finished = false;
      const lvEase = ease * ([1.25, 1, 0.8][(s.p || {}).level ?? 1] || 1); // 단계 난이도(직업 만들기에서 고른 것)
      st.cleanup = hand.play({ box, p: s.p || {}, lv, ease: lvEase, client, vocab: extra.vocab || null, held: st.held, scene: kind, me: extra.me || null, wk, step: s,
        cond: { ...(extra.cond || {}), burst: Math.random() < 0.2 },   /* 한 판의 형편 (game.workCond). 돌발은 다섯 판에 한 번쯤 */
        shelf: extra.shelf, put: (id, late) => { st.added.push(late ? { id, late: true } : id); const lk = extra.mixLook ? extra.mixLook(st.added) : null; extra.cond = { ...(extra.cond || {}), mix: lk }; return lk; },   /* 솥에 넣은 것 */
        full, count: full ? count : null, keys: showKeys, prog: (x) => { st.part = clamp(x, 0, 1); showPct(); },
        press: (cb) => { st.pressCb = cb; }, num: (cb) => { st.numCb = cb; }, side: (cb) => { st.sideCb = cb; }, onEnter: (cb) => { st.enterCb = cb; },
        wait: () => !st.go, pressNow: () => press(true), sideNow: (s) => st.sideCb && st.sideCb(s),
        done: (score) => { if (finished || cur !== st) return; finished = true; if (st.cleanup) st.cleanup(); scores[st.i] = clamp(score, 0, 1); st.part = 0; st.i++; showPct(); chips(true); if (st.i >= steps.length) { end({ scores, added: st.added }); } else setTimeout(() => cur === st && begin(), 350); } });
    }
    function end(res) { if (cur !== st) return; stop(); onEnd(res); }
    begin();
  }
  /** 일이 끝난 뒤 같은 상자 안에 다 된 물건이 떠오르고 랭크가 찍힌다. 닫으면(단추 · Space · Enter · Esc) onClose. res: { rank, gave: [[물건, 수]] } (못 끝냈으면 rank 없이 text만) */
  /** 그림에서 실제로 칠해진 자리 (칸) */
  function inkBox(im) {
    const w = im.width, h = im.height, d = im.getContext("2d").getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 8) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function finish(host, res, onClose) {
    const line = res.rank && host.querySelector(".simline"); for (const x of host.querySelectorAll(line ? ".simfoot, .simcount, .simstop" : ".simfoot, .simline, .simstop")) x.remove();
    if (line) setBar(line, res.q);   /* 좋은 연장 · 재료로 더 오른 몫까지 */
    const close = () => { root.removeEventListener("keydown", key, true); stopShow(); onClose(); };
    const key = (e) => { if ([" ", "Enter", "Escape"].includes(e.key) || e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    const ok = el("button", { type: "button", class: "wbtn simok" }, touchy() ? "확인" : "[Space] 확인");
    ok.addEventListener("click", close);
    let stopShow = () => {};
    const body = host.querySelector(".simbody");
    if (body && host.classList.contains("full")) {
      body.className = "simbody stage"; body.replaceChildren();
      const B = bbox({ box: body, full: true, scene: "bench", wk: lastWk }), [id, n] = (res.gave || [])[0] || [giveOf(lastWk), 0], im = iconImg(id), it = id && G.ITEMS && G.ITEMS[id];
      const title = it ? `${it.name}${n > 1 ? ` ${n}개` : ""}` : "";   /* 나온 물건이 없는 일은 도장만 (일 이름은 창 왼쪽 위에 있다) */
      const jolt = (v) => { play("knock", { v }); const a = Math.round(v * 7 * ((root.Game || {}).shakeScale ?? 1)); if (a && host.animate) host.animate([[0, a], [a, -a], [-a, a / 2], [a / 2, 0], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 190 }); };
      const RK = res.rank, at = 0.5 + root.PFX.RANK_HIT, cues = RK ? [[at, () => { jolt({ S: 1, A: 0.75, B: 0.55 }[RK[0]] || 0.35); play(RK[0] === "S" ? "great" : RK === "F" ? "dull" : "good"); }], ...(RK[1] ? [[at + 0.34, () => jolt(RK[1] === "+" ? 0.6 : 0.3)]] : [])] : [];   /* 도장이 닿는 순간의 소리와 흔들림 */
      const hd = root.devicePixelRatio >= 2 ? 2 : 1;   /* 화소가 촘촘한 화면은 반 칸 배율까지 또렷하다 */
      let k = 0, t = 0, bb = null;
      stopShow = B.loop((dt) => {
        k = Math.min(1, k + dt * 2.2); t += dt; while (cues.length && t >= cues[0][0]) cues.shift()[1]();
        if (im && (!bb || t < 1)) bb = inkBox(im);
        /* 제목 아래에 '물건 · 여백 · 도장' 한 줄. 그림의 빈 테두리를 뺀 실제 크기로 재서 묶음째 상자 한가운데에 놓는다 */
        const H = B.H, W = B.W, fs = !im ? 0 : B.P * 6 >= 30 ? 36 : 24, vg = im ? H * 0.1 : 0, z = Math.max(2, Math.floor((H * 0.7 - fs) / 20)), iw = im ? bb.w * z : 0, u = Math.max(1, Math.round((im ? z / 3.6 : z / 2.4) * hd) / hd), ih = im ? bb.h * z : 34 * u;
        const sw = RK ? (RK[1] ? 50.5 : 31) * u : 0, gap = im && RK ? Math.max(iw * 0.4, 28 * u) : 0, top = (H - fs - vg - ih) / 2, cy = top + fs + vg + ih / 2, left = (W - iw - gap - sw) / 2;
        if (im) {
          const g = Math.max(1, Math.round(z * (0.6 + 0.4 * k))), slide = clamp((t - 0.4) / 0.14, 0, 1), cx = lerp(W / 2, left + iw / 2, slide * (2 - slide));   /* 가운데서 커졌다가, 도장 놓을 자리를 내주며 비켜선다 */
          B.g.drawImage(im, Math.round(cx - (bb.x + bb.w / 2) * g), Math.round(lerp(B.floor - ih * 0.3, cy, k) - (bb.y + bb.h / 2) * g), im.width * g, im.height * g);
        }
        if (im && k >= 1) B.text(title, W / 2, top + fs * 0.86, fs, WHITE, "center", true);
        if (RK && t > 0.5) root.PFX.rank(B.g, Math.round(left + iw + gap + (RK[1] ? 21.5 : 15.5) * u), Math.round(cy), RK, t - 0.5, u);
      });
    }
    if (line) line.append(ok); else host.append(el("div", { class: "simresult" }, el("p", null, res.rank ? "" : res.text), ok));
    setTimeout(() => root.addEventListener("keydown", key, true), 250);   /* 마지막으로 누른 Space가 바로 닫지 않게 */
  }
  function stop() {
    if (!cur) return;
    const st = cur; cur = null;
    if (st.cleanup) st.cleanup();
    root.removeEventListener("keydown", st.keyDown, true); root.removeEventListener("keyup", st.keyUp, true); root.removeEventListener("pointerup", st.pu);
  }
  const running = () => !!cur;
  root.Sims = { run, stop, running, finish, register, HANDS, sceneOf, mute: false };
})(typeof window !== "undefined" ? window : globalThis);
