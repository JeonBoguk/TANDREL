/* 게임 층: 탑다운 지도, 시계와 기력, 이동, 도구, 농사, 채집, 동물, 주민의 움직임, 범죄와 수배, 가게.
 * 세계의 역사(engine.js) 위에 얹혀서, 플레이어가 그 세계를 몸으로 살게 한다.
 */
(function (root) {
  "use strict";
  const A = root.Asteria;
  const { maxBy, clamp, adjust, power, rWork, enlist } = A._;
  const { JOBS, RACES, jo, opinion, family, isAdult, age } = A;

  // ================================================================ 지도
  /* 지도는 마을 정의(CONTENT.towns의 pos·roads)로 만든다. 새 마을이 지도 밖에 있으면 지도가 그만큼 넓어진다. */
  /* 지도는 마을 정의(CONTENT.towns + 이 세계에서 세워진 마을 w.founded)로 만든다.
   * 동쪽과 남쪽은 아직 아무도 살지 않는 빈 땅이고, 주민이 새 나라를 세우면 그 자리에 마을이 생긴다. */
  const TOWN_POS = {};
  const FRONT = (A.CONTENT.towns.find((t) => t.border) || A.CONTENT.towns[0]).id; // 마왕군과 맞닿은 국경 마을
  const MW = Math.max(300, ...A.CONTENT.towns.map((t) => t.pos[0] + 22)), MH = Math.max(200, ...A.CONTENT.towns.map((t) => t.pos[1] + 22));
  const T = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, DEEP: 4, CLIFF: 5, FLOOR: 6, PAVE: 7, FIELD: 8, WASTE: 9, BRIDGE: 10, GRAVEL: 11 };
  const O = { NONE: 0, OAK: 1, PINE: 2, APPLE: 3, BUSH: 4, ROCK: 5, HERB: 6, SHROOM: 7, FENCE: 8, FLOWER: 9, STUMP: 10, TENT: 11, SIGN: 12, RUIN: 13, MOUND: 14, DECOR: 15, REST: 16, MONUMENT: 17, WELL: 18, FOUNTAIN: 19, STALL: 20, STALL2: 21, PALI: 22, STONEW: 23, SITE: 24, DEVSIGN: 25, PALIV: 26, STONEWV: 27, TROUGH: 28, COOP: 29, GATE: 30, PLOW: 31, COMPOST: 32, BED: 33, BENCH: 34 };   /* 31~32: 빌린 밭의 농부 설비 (docs/WORK_LOOP.md 5) */   /* 18~25: 마을 발전 (docs/TOWN_GROWTH.md) */   /* REST·MONUMENT: 잠든 곳·기념비 (U7) */
  const BLOCK_OBJ = new Set([O.OAK, O.PINE, O.APPLE, O.BUSH, O.ROCK, O.FENCE, O.TENT, O.SIGN, O.RUIN, O.DECOR, O.WELL, O.FOUNTAIN, O.STALL, O.STALL2, O.PALI, O.STONEW, O.SITE, O.DEVSIGN, O.PALIV, O.STONEWV, O.TROUGH, O.COOP, O.GATE, O.PLOW, O.COMPOST, O.BED, O.BENCH]);
  const TOWN_BOX = { x0: -17, x1: 16, y0: -11, y1: 16 };
  const BUILD_DEF = [
    { kind: "tavern", name: "주점", x: 4, y: -8, w: 7, h: 5 },
    { kind: "forge", name: "대장간", x: -2, y: -10, w: 5, h: 4 },
    { kind: "temple", name: "신전", x: -12, y: -10, w: 6, h: 6 },
    { kind: "guild", name: "경비대·길드", x: -12, y: 1, w: 6, h: 5 },
    { kind: "market", name: "시장", x: 5, y: 1, w: 7, h: 4 },
    { kind: "inn", name: "여관", x: -10, y: 8, w: 4, h: 3 },
    { kind: "tailor", name: "재봉 가게", x: -5, y: 4, w: 4, h: 4 },   /* 광장 왼쪽 아래 빈터 (docs/TAILOR.md) */ // 경비대 건물에 붙어 있던 것을 두 줄 띄웠다
    { kind: "house", name: "", x: 6, y: 7, w: 4, h: 3, hid: 1 },
    { kind: "house", name: "", x: 12, y: -5, w: 4, h: 3, hid: 2 },
    { kind: "house", name: "", x: -17, y: -4, w: 4, h: 3, hid: 3 },
    { kind: "house", name: "", x: 13, y: 2, w: 4, h: 3, hid: 4 },
    { kind: "house", name: "", x: -17, y: 4, w: 4, h: 3, hid: 5 },
  ];
  const FIELD_BOX = { x0: -4, x1: 4, y0: 11, y1: 15 };
  /* 공동 우리 자리 (docs/RANCH.md 4): 울타리 테두리(마을 가운데에서). 앞에서부터 지형 · 건물 · 길 · 새 집 터와 겹치지 않는 첫 자리.
   *  밭 아래 큰길 서쪽(5×3) → 동쪽(4×3) → 밭 왼쪽 여관 아래(3×3). 문은 윗줄 가운데 */
  /* 빌리는 밭(지시서 015, docs/CAREER.md 2): 마을 틀 바깥 양옆 · 아래의 작은 울타리 밭 후보. 울타리 포함 6×5, 안쪽 4×3. 앞에서부터 쓸 수 있는 자리를 마을마다 넷까지 */
  const PLOT_SITES = [{ x0: -24, x1: -19, y0: 10, y1: 14 }, { x0: 19, x1: 24, y0: 10, y1: 14 }, { x0: -6, x1: -1, y0: 24, y1: 28 }, { x0: 2, x1: 7, y0: 24, y1: 28 },
    { x0: -24, x1: -19, y0: -11, y1: -7 }, { x0: 19, x1: 24, y0: -11, y1: -7 }, { x0: -14, x1: -9, y0: 24, y1: 28 }, { x0: 10, x1: 15, y0: 24, y1: 28 }, { x0: -24, x1: -19, y0: 16, y1: 20 }, { x0: 19, x1: 24, y0: 16, y1: 20 },
    { x0: -6, x1: -1, y0: 31, y1: 35 }, { x0: 2, x1: 7, y0: 31, y1: 35 }, { x0: -31, x1: -26, y0: 4, y1: 8 }, { x0: 26, x1: 31, y0: 4, y1: 8 }, { x0: -31, x1: -26, y0: 12, y1: 16 }, { x0: 26, x1: 31, y0: 12, y1: 16 }];   /* 빽빽한 마을을 위해 조금 더 바깥 */
  const PEN_SITES = [{ x0: -8, x1: -2, y0: 18, y1: 22 }, { x0: 2, x1: 7, y0: 18, y1: 22 }, { x0: -10, x1: -6, y0: 12, y1: 16 }];
  /* 사람이 늘면 새로 짓는 집 자리 (hid 6부터). 앞의 셋은 마을 안 빈터, 뒤(wide)는 울타리 밖으로 마을을 넓혀 짓는 자리.
   * 지형(물·절벽·밭)이나 다른 건물과 겹치는 자리는 그 마을에선 쓰지 않는다 (houseSlots) */
  /* 가장 발전한 마을(길 3등급)의 돌마당 [x0, y0, x1, y1]과 화단 [x, y, w, h, 심은 것] (마을 가운데에서).
   *  밭 쪽 아래 땅과 네 모서리(신전 뒤뜰 · 새 집 자리)는 풀밭으로 남긴다. 심은 것: h 둥근 나무 · a b c 꽃 (render.js bed_*) */
  const YARDS = [[-13, -9, 11, -2], [-17, -5, 16, -2], [-17, 2, 16, 7], [-11, 8, 10, 9]];
  const BEDS = [[-12, -3, 2, 1, "ha"], [-7, -3, 2, 1, "ah"], [-5, -8, 2, 3, "hacbah"], [9, -2, 3, 1, "bhb"], [3, 6, 2, 3, "habcah"], [11, 6, 3, 1, "aha"], [-13, 7, 2, 1, "bh"], [11, -6, 1, 3, "hbh"]];
  const EXTRA_HOUSES = [
    { hid: 6, x: 9, y: 12 }, { hid: 7, x: -15, y: 12 }, { hid: 8, x: 12, y: -10 }, // 6: 밭 옆 집(1번)의 문 앞을 막지 않게 한 줄 띄운다
    { hid: 9, x: 19, y: -4, wide: true }, { hid: 10, x: 19, y: 4, wide: true }, { hid: 11, x: -23, y: -4, wide: true },
    { hid: 12, x: -23, y: 4, wide: true }, { hid: 13, x: -13, y: 18, wide: true }, { hid: 14, x: 9, y: 18, wide: true },
  ].map((b) => ({ kind: "house", name: "", w: 4, h: 3, ...b }));
  /* 마을마다 다른 배치 (tasks/035 6번). 자리표 하나를 네 가지로 쓴다: 1이 켜지면 좌우를 뒤집고, 2가 켜지면 신전과 주점, 여관과 2번 집이 자리를 바꾼다.
   *  뒤집어도 마을 틀(TOWN_BOX)이 그대로이게 축은 0과 -1 사이. 새로 만든 세계(w.land.lay)에만 쓴다: 하던 세계의 마을은 옮기지 않는다 */
  let LAY = {};   /* 지금 지도의 { 마을: 0~3 } (buildMap이 정한다) */
  const layOf = (town) => LAY[town] || 0, flipX = (x, w = 1) => -x - w, flipB = (b) => ({ ...b, x: flipX(b.x, b.w) });
  const SWAP = BUILD_DEF.map((b) => (b.kind === "temple" ? { ...b, x: 5, y: -9 } : b.kind === "tavern" ? { ...b, x: -13, y: -10 } : b.kind === "inn" ? { ...b, x: 12, y: -5 } : b.hid === 2 ? { ...b, x: -10, y: 8 } : b));
  const BUILDS = [BUILD_DEF, BUILD_DEF.map(flipB), SWAP, SWAP.map(flipB)], EXTRAS = [EXTRA_HOUSES, EXTRA_HOUSES.map(flipB)];
  const YARDS2 = [YARDS, YARDS.map(([x0, y0, x1, y1]) => [flipX(x1), y0, flipX(x0), y1])], BEDS2 = [BEDS, BEDS.filter(([x, y]) => x !== -7 || y !== -3).map(([x, y, w, h, what]) => [flipX(x, w), y, w, h, what])];   /* 뒤집으면 우물에 닿는 화단 하나는 뺀다 */
  const APPLES = [[[14, 10], [-15, 11], [11, -10], [-6, -2]], [[-15, 10], [14, 11], [-12, -10]]];
  const forgeGap = (town) => (layOf(town) & 1 ? 2 : 3);   /* 대장간 동쪽 틈: 북쪽 길이 드나드는 칸 (engine.js roadLineOf와 같다) */
  const extraHouses = (town) => EXTRAS[layOf(town) & 1];

  function h2(x, y, s) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vnoise(x, y, sc, seed) {
    const gx = x / sc, gy = y / sc, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const a = h2(x0, y0, seed), b = h2(x0 + 1, y0, seed), c = h2(x0, y0 + 1, seed), d = h2(x0 + 1, y0 + 1, seed);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  /** 옛 유적 터의 짜임. w · h 바닥돌의 반지름, parts [조각, 가로, 세로, 칸 수], slabs 들춰 볼 석판이 놓인 칸 */
  const RELICS = {
    temple: { w: 5, h: 3, parts: [["rl_pair", 0, -2], ["rl_tall", -3, -2], ["rl_half", 3, -2], ["rl_stump", 5, -2], ["rl_altar", 0, -1], ["rl_half", -5, 1], ["rl_fallen", 3, 2, 2]], slabs: [[-2, 1], [2, 0]] },
    gate: { w: 5, h: 2, parts: [["rl_arch", 0, -1], ["rl_wall", 3, -1, 2], ["rl_wall", -4, -1, 2], ["rl_stump", 5, 1], ["rl_fallen", -5, 2, 2]], slabs: [[-2, 1], [2, 1]] },
    shrine: { w: 3, h: 2, parts: [["rl_statue", 0, -1], ["rl_half", -2, -1], ["rl_stump", 2, -1], ["rl_wall", 2, 2, 2]], slabs: [[0, 1]] },
    hall: { w: 6, h: 2, parts: [["rl_tall", -5, -2], ["rl_half", -2, -2], ["rl_tall", 1, -2], ["rl_stump", 4, -2], ["rl_stump", -5, 1], ["rl_fallen", -3, 2, 2], ["rl_half", 5, 1]], slabs: [[-1, 0], [2, 0]] },
  };
  let BARE = null;   /* 마을이 서기 전의 맨땅: 늘 같으니 한 번만 그린다 */
  function buildMap(defs, mods = {}) {
    LAY = mods["#lay"] || {};
    for (const k of Object.keys(TOWN_POS)) delete TOWN_POS[k];
    for (const t of defs) TOWN_POS[t.id] = t.pos;
    const tile = new Uint8Array(MW * MH), obj = new Uint8Array(MW * MH), solid = new Int16Array(MW * MH).fill(-1);
    const glade = new Uint8Array(MW * MH);   /* 유적 둘레의 공터 */
    const yard = new Uint8Array(MW * MH);    /* 발전한 마을의 돌마당: 1 마당 · 2 나무나 비석을 두른 풀 칸 · 3~6 화단(둥근 나무 · 꽃 셋) */
    const block = new Uint8Array(MW * MH);   /* 3등급 길(넓힌 큰길 · 마찻길 · 그 마을 광장)이 깔린 칸: 돌길과 같은 칸인데 네모 블록으로 그린다 */
    const I = (x, y) => y * MW + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
    const setT = (x, y, t) => { if (inb(x, y)) tile[I(x, y)] = t; };
    const getT = (x, y) => (inb(x, y) ? tile[I(x, y)] : T.DEEP);
    if (BARE) tile.set(BARE); else for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const n = vnoise(x, y, 9, 1), n3 = vnoise(x, y, 4, 3);
      const coast = 6 + n * 7 + Math.sin(y / 7) * 2;
      let t = T.GRASS;
      if (x < coast - 3) t = T.DEEP;
      else if (x < coast - 1) t = T.WATER;
      else if (x < coast + 1.5) t = T.SAND;
      else if (y < 7 + n * 5) t = T.WASTE;
      else if (dist(x, y, 30, 40) < 17 + n * 9 || dist(x, y, 20, 80) < 13 + n * 7 || dist(x, y, 172, 100) < 14 + n * 8 || dist(x, y, 128, 138) < 12 + n * 7 || dist(x, y, 208, 50) < 11 + n * 6) t = T.FLOOR;
      else if (dist(x, y, 138, 104) < 18 + n * 8 || dist(x, y, 140, 20) < 12 + n * 6 || (n3 > 0.86 && y > 12)) t = T.CLIFF;
      else if (x >= 150 || y >= 112) { // 아직 아무도 살지 않는 동쪽·남쪽 땅: 숲·호수·산
        const f = vnoise(x, y, 15, 21), l = vnoise(x, y, 18, 33), m = vnoise(x, y, 14, 44);
        if (l > 0.84) t = T.WATER; else if (l > 0.81) t = T.SAND; else if (m > 0.86) t = T.CLIFF; else if (f > 0.62) t = T.FLOOR;
      }
      tile[I(x, y)] = t;
    }
    if (!BARE) BARE = tile.slice();
    // 강과 호수
    const river = [[149, 40], [130, 52], [110, 66], [98, 84], [92, 111]];
    for (let i = 0; i + 1 < river.length; i++) {
      const [ax, ay] = river[i], [bx, by] = river[i + 1];
      for (let t = 0; t <= 1; t += 0.004) {
        const x = Math.round(ax + (bx - ax) * t + Math.sin(t * 9 + i) * 1.5), y = Math.round(ay + (by - ay) * t);
        for (let dx = -1; dx <= 1; dx++) setT(x + dx, y, T.WATER);
        if (getT(x - 2, y) === T.GRASS) setT(x - 2, y, T.SAND);
        if (getT(x + 2, y) === T.GRASS) setT(x + 2, y, T.SAND);
      }
    }
    for (let y = 26; y < 40; y++) for (let x = 8; x < 30; x++) {
      const d = ((x - 18) / 8) ** 2 + ((y - 32) / 5) ** 2;
      if (d < 1) setT(x, y, T.WATER); else if (d < 1.35 && getT(x, y) !== T.WATER) setT(x, y, T.SAND);
    }
    // 마을 터. 큰길은 길 등급(mods["#roads"].t, 엔진 roadLife)대로: 1 낡은 자갈길 · 2 돌길(처음) · 3 세 칸 폭 마찻길
    const RG = mods["#roads"] || { t: {}, l: {} };
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      const g = RG.t[town] === undefined ? 2 : RG.t[town], st = g <= 1 ? T.GRAVEL : T.PAVE, half = g >= 3 ? 1 : 0, sq = g >= 3 ? 4 : 3;
      for (let y = cy + TOWN_BOX.y0 - 1; y <= cy + TOWN_BOX.y1 + 1; y++) for (let x = cx + TOWN_BOX.x0 - 1; x <= cx + TOWN_BOX.x1 + 1; x++) setT(x, y, T.GRASS);
      for (let x = cx + TOWN_BOX.x0; x <= cx + TOWN_BOX.x1; x++) for (let d = -half; d <= half; d++) { setT(x, cy + d, st); if (g >= 3) block[I(x, cy + d)] = 1; }
      for (let y = cy + TOWN_BOX.y0; y <= cy + 10; y++) for (let d = -half; d <= half; d++) { setT(cx + d, y, st); if (g >= 3) block[I(cx + d, y)] = 1; }
      for (let y = cy - sq; y <= cy + sq; y++) for (let x = cx - sq; x <= cx + sq; x++) { setT(x, y, T.PAVE); if (g >= 3) block[I(x, y)] = 1; }
      for (let y = cy + FIELD_BOX.y0; y <= cy + FIELD_BOX.y1; y++) for (let x = cx + FIELD_BOX.x0; x <= cx + FIELD_BOX.x1; x++) setT(x, y, T.FIELD);
    }
    // 마을 사이 길
    const ROADS = [];
    for (const t of defs) for (const r of t.roads || []) if (TOWN_POS[r]) ROADS.push([t.id, r]);
    for (const t of defs) { // 길이 하나도 없는 마을은 가장 가까운 마을과 잇는다
      if (ROADS.some(([a, b]) => a === t.id || b === t.id)) continue;
      const near = defs.filter((x) => x.id !== t.id).sort((a, b) => dist(...a.pos, ...t.pos) - dist(...b.pos, ...t.pos))[0];
      if (near) ROADS.push([t.id, near.id]);
    }
    /** 길 긋기. 등급(grade) 0 흙길 · 1 자갈길 · 2 돌길 · 3 세 칸 폭 마찻길 */
    const isWet = (x, y) => { const c = getT(x, y); return c === T.WATER || c === T.DEEP || c === T.BRIDGE; };
    const onRoad = new Uint8Array(MW * MH), lay = new Uint8Array(MW * MH); let layId = 0, mark = null; const kept = new Uint8Array(MW * MH);   /* mark: 지금 긋는 길이 지나간 칸을 적을 곳 (곧은 새 길이 나면 걷어 낼 옛길을 가려낸다) */   /* 이 칸에 마지막으로 길을 그은 차례 (옛 흙길 자리를 가려낸다) */
    const road = (x0, y0, x1, y1, grade = 0, depth = 0) => {
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      const fill = grade === 1 ? T.GRAVEL : grade >= 2 ? T.PAVE : T.DIRT, foot = grade >= 3 ? [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1]] : [[0, 0], [1, 0], [0, 1]];
      let err = dx + dy;
      for (;;) {
        // 물을 만나면 곧은 다리로 건넌다(비스듬히 계단진 다리가 생기지 않게): 더 많이 가야 하는 쪽으로 물이 끝날 때까지, 두 칸 폭
        if (depth < 8 && isWet(x0, y0) && !(x0 === x1 && y0 === y1)) {
          const vert = Math.abs(y1 - y0) >= Math.abs(x1 - x0), stx = vert ? 0 : Math.sign(x1 - x0), sty = vert ? Math.sign(y1 - y0) : 0;
          let n = 0;
          while (n < 40 && isWet(x0, y0) && inb(x0, y0)) { if (mark) { const g1 = Math.min(3, grade + 1); for (const [p, q] of [[0, 0], vert ? [1, 0] : [0, 1]]) if (inb(x0 + p, y0 + q)) mark[I(x0 + p, y0 + q)] = Math.max(mark[I(x0 + p, y0 + q)], g1); } setT(x0, y0, T.BRIDGE); setT(x0 + (vert ? 1 : 0), y0 + (vert ? 0 : 1), isWet(x0 + (vert ? 1 : 0), y0 + (vert ? 0 : 1)) ? T.BRIDGE : fill); x0 += stx; y0 += sty; n++; }
          return road(x0, y0, x1, y1, grade, depth + 1);
        }
        for (const [ox, oy] of foot) {
          const c = getT(x0 + ox, y0 + oy);
          if (c === T.WATER || c === T.DEEP || c === T.BRIDGE) { if (depth >= 8) setT(x0 + ox, y0 + oy, T.BRIDGE); } // 길 가장자리 칸이 물이면 그대로 둔다 (다리는 위의 곧은 건너기만)
          else if (c !== T.PAVE && c !== T.FIELD && !(fill === T.DIRT && c === T.GRAVEL)) setT(x0 + ox, y0 + oy, fill);
          if (inb(x0 + ox, y0 + oy) && grade >= 3) block[I(x0 + ox, y0 + oy)] = block[I(x0 + ox, y0 + oy)] || 2;   /* 2 = 마을 밖 */
          if (inb(x0 + ox, y0 + oy)) { lay[I(x0 + ox, y0 + oy)] = layId; if (mark) mark[I(x0 + ox, y0 + oy)] = Math.max(mark[I(x0 + ox, y0 + oy)], Math.min(3, grade + 1)); }
          if (inb(x0 + ox, y0 + oy)) onRoad[I(x0 + ox, y0 + oy)] = 1;   /* 우리 자리가 길을 끊지 않게 (흙길과 맨땅은 같은 흙이라 따로 적는다) */
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    };
    // 마을 사이 길은 마을 한가운데가 아니라 상대 마을 쪽 큰길 끝(어귀)에서 나간다: 마을 안 풀밭을 비스듬히 가로지르는 흙 띠가 생기지 않게
    const gateOf = (a, b) => { const [cx, cy] = TOWN_POS[a], [tx, ty] = TOWN_POS[b], G = [[cx + TOWN_BOX.x0, cy], [cx + TOWN_BOX.x1, cy], [cx, cy + TOWN_BOX.y0], [cx, cy + 10]];
      return G.reduce((p, q) => (dist(...q, tx, ty) < dist(...p, tx, ty) ? q : p)); };
    const gradeOf = (a, b) => RG.l[a < b ? `${a}|${b}` : `${b}|${a}`] || 0;
    const base = tile.slice(), old = {}, stubs = {};   /* base: 길을 긋기 전 땅. old[길]: 3등급 길의 옛 비스듬한 자리 (곧은 길을 내면 걷는다) */
    const lk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), markOf = (a, b) => (gradeOf(a, b) >= 3 ? (old[lk(a, b)] = old[lk(a, b)] || new Uint8Array(MW * MH)) : kept);
    for (const good of [true, false]) for (const [a, b] of ROADS) if (gradeOf(a, b) >= 2 === good) { mark = markOf(a, b); const [x0, y0] = TOWN_POS[a], [x1, y1] = TOWN_POS[b]; layId = good ? 1 : 2; road(x0, y0, x1, y1); }   // 처음엔 모두 흙길로. 건물·탑 자리는 이 길로 정한다 (예전 세계와 같은 자리): 탑 자리 등은 이것을 기준으로 정해 길 공사로 건물이 옮겨지지 않는다
    // 건물
    const buildings = [], places = [], siteList = {};   /* siteList: 공사 중인 시설이 서는 칸들 */
    const townMask = new Uint8Array(MW * MH);   /* 칸마다 마을을 다 훑으면 지도 짓기의 절반이 여기서 간다: 한 번 칠해 두고 본다 */
    for (const [cx, cy] of Object.values(TOWN_POS)) for (let y = Math.max(0, cy + TOWN_BOX.y0 - 1); y <= Math.min(MH - 1, cy + TOWN_BOX.y1 + 1); y++) townMask.fill(1, I(Math.max(0, cx + TOWN_BOX.x0 - 1), y), I(Math.min(MW - 1, cx + TOWN_BOX.x1 + 1), y) + 1);
    const inTown = (x, y) => inb(x, y) && !!townMask[I(x, y)];
    const extraOf = (mods["#houses"] || {}), clear = new Uint8Array(MW * MH);
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      for (const b0 of [...BUILDS[layOf(town)], ...extraHouses(town).filter((b) => (extraOf[town] || []).includes(b.hid))]) {
        const m = b0.kind === "inn" ? mods[town] : b0.kind === "house" ? mods[town + ":" + b0.hid] : null; // 목수가 넓힌 집 (내 집·주민 집)
        const b = m ? { ...b0, x: b0.x + (m.dx || 0), w: b0.w + (m.dw || 0), h: b0.h + (m.dh || 0) } : b0;
        const bx = cx + b.x, by = cy + b.y;
        const bd = { town, kind: b.kind, name: b.name, x: bx, y: by, w: b.w, h: b.h, hid: b.hid || 0, door: [bx + Math.floor(b.w / 2), by + b.h] };
        if (b.hid >= 6) for (let y = by - 1; y <= by + b.h; y++) for (let x = bx - 1; x <= bx + b.w; x++) { if (inb(x, y)) { obj[I(x, y)] = 0; clear[I(x, y)] = 1; if (getT(x, y) === T.FLOOR || getT(x, y) === T.SAND) setT(x, y, T.GRASS); } } // 새 집 터를 닦는다
        bd.id = buildings.length;
        buildings.push(bd);
        for (let y = by; y < by + b.h; y++) for (let x = bx; x < bx + b.w; x++) solid[I(x, y)] = bd.id;
        const [dx, dy] = bd.door;
        setT(dx, dy, T.PAVE); kept[I(dx, dy)] = 3;
        // 문 앞길: 문에서 큰길(가운데 가로줄)까지 곧게 한 줄 돌길 (예전엔 ㄱ자 흙길이라 마을에 흙 얼룩이 넓게 퍼졌다)
        for (let y = dy; y !== cy; y += dy < cy ? 1 : -1) { const c = getT(dx, y); if (c === T.PAVE || c === T.GRAVEL) break; if (c === T.GRASS || c === T.DIRT) { setT(dx, y, T.PAVE); kept[I(dx, y)] = 3; } }
        places.push({ town, kind: b.kind, name: b.name, x: dx, y: dy, b: bd.id });
      }
      places.push({ town, kind: "square", name: "광장", x: cx, y: cy });
      // 공동 밭: 울타리 + 표지판
      const fx0 = cx + FIELD_BOX.x0 - 1, fx1 = cx + FIELD_BOX.x1 + 1, fy0 = cy + FIELD_BOX.y0 - 1, fy1 = cy + FIELD_BOX.y1 + 1;
      for (let x = fx0; x <= fx1; x++) { if (x !== cx) obj[I(x, fy0)] = O.FENCE; if (x !== cx) obj[I(x, fy1)] = O.FENCE; }
      for (let y = fy0; y <= fy1; y++) if (y !== fy0 + 1) { obj[I(fx0, y)] = O.FENCE; obj[I(fx1, y)] = O.FENCE; } // 문: 위·아래 가운데, 양옆 맨 윗줄 (밭 둘레를 빙 돌지 않게)
      obj[I(cx + 1, fy0 - 1)] = O.SIGN;
      places.push({ town, kind: "fields", name: "공동 밭", x: cx, y: fy0 });
      // 마을 안 과일나무와 꽃
      for (const [ox, oy] of APPLES[layOf(town) & 1]) obj[I(cx + ox, cy + oy)] = O.APPLE;
      for (let k = 0; k < 18; k++) { const x = cx + Math.floor(h2(k, cx, 7) * 32) - 16, y = cy + Math.floor(h2(k, cy, 8) * 26) - 10; if (getT(x, y) === T.GRASS && solid[I(x, y)] < 0 && !obj[I(x, y)]) obj[I(x, y)] = O.FLOWER; }
      // 마을 발전: 공사 표지판은 늘, 단계가 오른 시설은 그 그림, 공사 중이면 공사 터 (docs/TOWN_GROWTH.md 7)
      { const DV = (mods["#dev"] || {})[town] || {}, put = (ox, oy, o) => { const x = cx + ox, y = cy + oy; if (inb(x, y) && solid[I(x, y)] < 0 && [O.NONE, O.FLOWER].includes(obj[I(x, y)])) obj[I(x, y)] = o; };
        put(4, -2, O.DEVSIGN);   /* 광장 오른쪽 위 풀밭 (주점 아래) */
        /* 그 시설이 그 단계에서 놓이는 칸들 [x, y, 그림]. 공사는 이 차례대로 하나씩 세운다 */
        const free = (x, y) => inb(x, y) && solid[I(x, y)] < 0 && [O.NONE, O.FLOWER].includes(obj[I(x, y)]);
        const plan = (fac, lv) => {
          const out = [], at = (ox, oy, o) => { if (free(cx + ox, cy + oy)) out.push([cx + ox, cy + oy, o]); }; if (lv < 2) return out;
          if (fac === "well") at(6, -2, lv >= 3 ? O.FOUNTAIN : O.WELL);
          else if (fac === "market") {   /* 장날 노점: 광장 윗변에 줄지어(가운데 · 큰길은 비운다), 장수는 그 앞(광장 쪽)에 선다. 수는 마을 크기대로 (2026-12-09) */
            const want = (DV.stalls || {})[lv] || (lv >= 3 ? 4 : 2);
            for (const [ox, oy] of STALL_AT) { if (out.length >= want) break; const x = cx + ox, y = cy + oy; if (free(x, y) && free(x, y + 1) && ![T.WATER, T.DEEP, T.CLIFF].includes(getT(x, y + 1))) out.push([x, y, lv >= 3 ? O.STALL2 : O.STALL]); }
          } else { const X0 = TOWN_BOX.x0, X1 = TOWN_BOX.x1, Y0 = TOWN_BOX.y0, Y1 = TOWN_BOX.y1;
            for (const [ax, ay, sx, sy] of [[X0, Y0, 1, 1], [X1, Y0, -1, 1], [X1, Y1, -1, -1], [X0, Y1, 1, -1]]) { for (let k = 2; k >= 0; k--) at(ax + sx * k, ay, lv >= 3 ? O.STONEW : O.PALI); for (let k = 1; k < 3; k++) at(ax, ay + sy * k, lv >= 3 ? O.STONEWV : O.PALIV); } }   /* 가로는 정면 그림, 세로는 위에서 본 얇은 줄 (탑다운 울타리 · 옆벽 레퍼런스) */
          return out; };
        for (const fac of ["well", "market", "wall"]) {
          const lv = DV[fac] || 1, now = plan(fac, lv), next = DV.site === fac ? plan(fac, lv + 1) : [];
          for (const [x, y, o] of now) { obj[I(x, y)] = o; if (fac === "market") obj[I(x, y + 1)] = 0; }
          next.forEach(([x, y, o], i) => { if (i < DV.built) obj[I(x, y)] = o; else if (fac !== "wall" && !now.some((q) => q[0] === x && q[1] === y)) obj[I(x, y)] = O.SITE; });
          if (next.length) siteList[town] = { fac, list: next }; }
        /* 다리 공사 터는 냇물을 판 뒤에 둔다 (아래 마을 곁 냇물) */ }
    }
    // 전선 진지
    const [gx, gy] = TOWN_POS[FRONT];
    for (let y = gy - 22; y <= gy - 16; y++) for (let x = gx - 6; x <= gx + 6; x++) { setT(x, y, T.WASTE); }
    for (let y = gy - 16; y <= gy - 11; y++) setT(gx, y, T.DIRT);
    for (const [ox, oy] of [[-4, -21], [3, -21], [-4, -18], [4, -18]]) obj[I(gx + ox, gy + oy)] = O.TENT;
    places.push({ town: FRONT, kind: "camp", name: "전선 진지", x: gx, y: gy - 17 });
    // 마탑: 속성마다 그 힘이 짙은 땅 곁에 하나 (마을에서 떨어져, 서로도 떨어져). 마을로 이어지는 흙길을 낸다
    const LAND = { waste: [T.WASTE], deep: [T.WATER, T.DEEP], cliff: [T.CLIFF], sand: [T.SAND], forest: [T.FLOOR], plain: [T.GRASS] };
    // 속성마다, 가장 가까운 마을별로 가장 좋은 자리를 하나씩 구한 뒤, 모든 마을에 탑이 고루 서도록(한 마을에 둘까지) 짝을 고른다
    const TWR = Object.entries(root.MAGIC_EL || {}).filter(([, E]) => E.tower && LAND[E.land]), TOWNS = Object.keys(TOWN_POS);
    const nearestTown = (x, y) => TOWNS.reduce((a, k) => (dist(x, y, ...TOWN_POS[k]) < dist(x, y, ...TOWN_POS[a]) ? k : a), TOWNS[0]);
    const twAt = mods["#towers"], onPlot = (x, y) => Object.entries(mods["#plotSites"] || {}).some(([t, L]) => TOWN_POS[t] && L.some(([px, py]) => { const a = TOWN_POS[t][0] + px, b = TOWN_POS[t][1] + py; return x + 5 >= a && x - 2 <= a + 5 && y + 6 >= b && y - 2 <= b + 4; }));   /* 이미 빌려주는 밭 위에는 세우지 않는다 */
    const cand = twAt ? [] : TWR.map(([, E]) => {   /* 한 번 선 탑은 그 자리 그대로다: 새 마을이 서도 옮겨 가지 않게 세계에 적어 둔다 */
      const want = new Set(LAND[E.land]), per = {};
      for (let y = 14; y < MH - 10; y += 3) for (let x = 4; x < MW - 10; x += 3) { /* 위쪽 끝은 탑 꼭대기가 지도 밖으로 나가 피한다 */
        let okFoot = true;
        for (let yy = y - 1; yy <= y + 5 && okFoot; yy++) for (let xx = x - 1; xx <= x + 4; xx++) { const c = getT(xx, yy); if (!inb(xx, yy) || c === T.WATER || c === T.DEEP || c === T.CLIFF || c === T.FIELD || c === T.PAVE || c === T.BRIDGE || solid[I(xx, yy)] >= 0) { okFoot = false; break; } }
        if (!okFoot || onPlot(x, y)) continue;
        const town = nearestTown(x, y), near = dist(x, y, ...TOWN_POS[town]);
        if (near < 28 || near > 75 || dist(x, y, gx, gy - 17) < 32) continue;
        let land = 0; for (let yy = y - 6; yy <= y + 9; yy++) for (let xx = x - 6; xx <= x + 9; xx++) if (want.has(getT(xx, yy))) land++;
        if (land < 24) continue; // 그 힘이 짙은 땅이 곁에 있어야 한다
        const sc = land - near * 0.4; // 너무 멀면 찾아가기 어렵다
        if (!per[town] || sc > per[town].sc) per[town] = { x, y, sc, town };
      }
      return Object.values(per);
    });
    let pick = null; // 탑 수가 적어 다 따져 봐도 된다: 고루 선 마을 수 먼저, 그다음 자리 점수
    const walk = (i, acc, cnt) => {
      if (i === cand.length) {
        const val = Object.keys(cnt).length * 1000 + acc.reduce((s, c) => s + (c ? c.sc : -500), 0);
        if (!pick || val > pick.val) pick = { val, at: acc.slice() };
        return;
      }
      const opts = [...cand[i], null];
      for (const c of opts) {
        if (c && ((cnt[c.town] || 0) >= 2 || acc.some((a) => a && dist(a.x, a.y, c.x, c.y) < 36))) continue;
        if (c) cnt[c.town] = (cnt[c.town] || 0) + 1;
        acc.push(c); walk(i + 1, acc, cnt); acc.pop();
        if (c && !--cnt[c.town]) delete cnt[c.town];
      }
    };
    walk(0, [], {});
    TWR.forEach(([el, E], i) => {
      const f = twAt && twAt[el], best = twAt ? f && { x: f[0], y: f[1], town: TOWN_POS[f[2]] ? f[2] : nearestTown(f[0], f[1]) } : pick && pick.at[i];
      if (!best) return;
      const { x: bx, y: by } = best;
      const bd = { town: best.town, kind: "tower", el: el, name: E.tower, x: bx, y: by, w: 4, h: 4, hid: 0, door: [bx + 2, by + 4] };
      bd.id = buildings.length; buildings.push(bd);
      for (let yy = by - 3; yy <= by + 8; yy++) for (let xx = bx - 3; xx <= bx + 6; xx++) if (inb(xx, yy) && solid[I(xx, yy)] < 0) { clear[I(xx, yy)] = 1; if (getT(xx, yy) === T.FLOOR) setT(xx, yy, T.GRASS); } // 탑 둘레 빈터
      for (let yy = by; yy < by + 4; yy++) for (let xx = bx; xx < bx + 4; xx++) solid[I(xx, yy)] = bd.id;
      setT(bd.door[0], bd.door[1], T.PAVE); mark = kept; mark[I(bd.door[0], bd.door[1])] = 3;
      const [tx, ty] = TOWN_POS[bd.town], side = tx < bx ? bx - 2 : bx + 5; road(bd.door[0], bd.door[1] + 1, side, bd.door[1] + 1); road(side, bd.door[1] + 1, tx, ty); // 문에서 옆으로 돌아 마을로
      places.push({ town: bd.town, kind: "tower", el: el, name: E.tower, x: bd.door[0], y: bd.door[1], b: bd.id });
    });
    // 마을 안 흙길 정리: 마을 가운데까지 비스듬히 들어온 길(마을 사이·탑 길)은 지우고, 상대 쪽 큰길 끝(어귀)에서 잇는다.
    // 자리 정하기가 끝난 뒤라 건물·탑 자리는 바뀌지 않는다
    for (const [cx, cy] of Object.values(TOWN_POS)) for (let y = cy + TOWN_BOX.y0; y <= cy + TOWN_BOX.y1; y++) for (let x = cx + TOWN_BOX.x0; x <= cx + TOWN_BOX.x1; x++) if (getT(x, y) === T.DIRT) setT(x, y, T.GRASS);
    layId = 3; for (const [a, b] of ROADS) { mark = markOf(a, b); const [x0, y0] = gateOf(a, b), [x1, y1] = gateOf(b, a); road(x0, y0, x1, y1); }
    mark = kept; for (const q of places) if (q.kind === "tower") { const bd = buildings[q.b], [tx, ty] = TOWN_POS[bd.town], side = tx < bd.x ? bd.x - 2 : bd.x + 5, G = [[tx + TOWN_BOX.x0, ty], [tx + TOWN_BOX.x1, ty], [tx, ty + TOWN_BOX.y0], [tx, ty + 10]].reduce((p, r) => (dist(...r, side, bd.door[1] + 1) < dist(...p, side, bd.door[1] + 1) ? r : p)); road(side, bd.door[1] + 1, G[0], G[1]); }
    // 길 등급을 덮어 그린다 (자갈·돌·넓힌 마찻길). 건물 자리는 이미 정해졌다
    for (const [a, b] of ROADS) { const g = gradeOf(a, b); if (g > 0) { mark = markOf(a, b); const [x0, y0] = gateOf(a, b), [x1, y1] = gateOf(b, a); road(x0, y0, x1, y1, g); } }
    for (let i = 0; i < lay.length; i++) if (lay[i] === 1 && tile[i] === T.DIRT && solid[i] < 0) tile[i] = T.GRASS;   /* 돌을 깐 길 곁에 남은 옛 흙길(마을 한가운데끼리 이은 줄)은 풀밭으로 */
    // 벼랑 부스러기 정리: 마을 터를 네모로 닦고 길을 내며 잘려 남은 가는 벼랑 띠(한두 칸 폭)와 마을 둘레 네 칸 안의 벼랑은 풀밭으로
    for (const [cx, cy] of Object.values(TOWN_POS)) for (let y = cy + TOWN_BOX.y0 - 5; y <= cy + TOWN_BOX.y1 + 5; y++) for (let x = cx + TOWN_BOX.x0 - 5; x <= cx + TOWN_BOX.x1 + 5; x++) if (getT(x, y) === T.CLIFF && solid[I(x, y)] < 0) setT(x, y, T.GRASS);
    for (let pass = 0; pass < 3; pass++) {
      const thin = [];
      for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
        if (tile[y * MW + x] !== T.CLIFF || solid[I(x, y)] >= 0) continue;
        const c = (dx, dy) => getT(x + dx, y + dy) === T.CLIFF;
        if ((!c(-1, 0) && !c(1, 0)) || (!c(0, -1) && !c(0, 1))) thin.push(I(x, y)); // 가로나 세로로 한 칸 폭
      }
      if (!thin.length) break;
      for (const i of thin) tile[i] = T.GRASS;
    }
    /* 마을 곁 냇물 (docs/TOWN_GROWTH.md 13 다리): 이웃 마을 쪽 동 · 서 어귀 밖에 남북으로 흐르는 세 칸 냇물. 길 · 건물을 다 놓은 뒤 파서, 위아래로는 다른 길 · 물을 만나기 전에 멈춘다(다른 길에 다리가 또 생기지 않게).
     *  큰길이 건너는 자리(두 줄)가 다리 터다 */
    const creeks = {}, inBox = (x, y) => Object.values(TOWN_POS).some(([qx, qy]) => x >= qx + TOWN_BOX.x0 - 2 && x <= qx + TOWN_BOX.x1 + 2 && y >= qy + TOWN_BOX.y0 - 2 && y <= qy + TOWN_BOX.y1 + 2);
    const natural = (x, y) => { const c = getT(x, y); return inb(x, y) && !inBox(x, y) && solid[I(x, y)] < 0 && (c === T.GRASS || c === T.SAND || c === T.FLOOR || c === T.WASTE || c === T.CLIFF); };   /* 벼랑도 판다: 냇물이 바위를 가르고 흐른다 (벼랑에 막혀 냇물이 안 생기던 마을이 있었다) */   /* 길 · 물 · 벼랑 · 건물이 아닌 땅 (숲이면 둘레 나무는 아래에서 비운다) */
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      const rd = ROADS.find(([a, b]) => a === town || b === town), oth = rd ? (rd[0] === town ? rd[1] : rd[0]) : null;
      const pref = oth && TOWN_POS[oth] && TOWN_POS[oth][0] < cx ? -1 : 1;
      const wob = (y) => (Math.abs(y - cy) <= 3 ? 0 : Math.round(Math.sin((y - cy) * 0.17 + (cx % 7)) * 1.2));   /* 길게 휘도록 (자주 꺾이면 울퉁불퉁해 보인다) */
      const road2 = (X, y) => [0, 1, 2].some((k) => { const c = getT(X + wob(y) + k, y); return c === T.DIRT || c === T.GRAVEL || c === T.PAVE || c === T.BRIDGE; });   /* 그 줄에 길이 지나간다 */
      let best = null;   /* 이웃 쪽 어귀부터, 어귀에서 4~12칸: 위아래로 막힘 없이 가장 길게 흐를 수 있는 자리 */
      for (const side of [pref, -pref]) for (let off = 4; off <= 12; off++) {
        const X = side > 0 ? cx + TOWN_BOX.x1 + off : cx + TOWN_BOX.x0 - off - 2;
        if (![0, 1, 2].every((k) => [cy - 1, cy, cy + 1, cy + 2].every((y) => inb(X + k, y) && !inBox(X + k, y)) && natural(X + k, cy - 1) && natural(X + k, cy + 2))) continue;   /* 건너는 자리 바로 위아래가 다른 길이면 다리가 겹친다 */
        const wet = (x, y) => { const c = getT(x, y); return c === T.WATER || c === T.DEEP; };
        const rowOk = (y) => [0, 1, 2].every((k) => natural(X + wob(y) + k, y) || wet(X + wob(y) + k, y));   /* 땅이거나 이미 물(호수 · 강에 이어진다). 길 · 벼랑 · 건물 앞에서 멈춘다 (냇물은 길을 다 그은 뒤에 파서 다른 길이 건너오지 않는다) */
        let ya = cy - 1, yb = cy + 2;
        while (ya > cy - 13 && rowOk(ya - 1) && ![0, 1, 2].every((k) => wet(X + wob(ya) + k, ya))) ya--;
        while (yb < cy + 13 && rowOk(yb + 1) && ![0, 1, 2].every((k) => wet(X + wob(yb) + k, yb))) yb++;   /* 물에 닿으면 거기서 이어진 것 */
        const ja = [0, 1, 2].every((k) => wet(X + wob(ya) + k, ya)), jb = [0, 1, 2].every((k) => wet(X + wob(yb) + k, yb));
        if (yb < cy + 5 && !jb && !road2(X, yb + 1)) continue;   /* 다리 밑(아래 다섯 칸)까지 냇물이 흘러야 기둥 · 받침이 물과 둑에 제대로 선다. 위는 한 칸이면 된다(길 밑으로 흘러든다) */
        const isRd = (x, y) => { const c = getT(x, y); return c === T.DIRT || c === T.GRAVEL || c === T.PAVE; };
        const clean = [-3, -2, -1, 3, 4, 5].every((k) => !isRd(X + k, cy - 1) && !isRd(X + k, cy + 2));   /* 다리 양쪽 둑의 길이 깔끔한 두 줄(다른 길이 곁에 붙지 않음)이면 다리가 길 띠에 꼭 맞는다 */
        if (Object.entries(mods["#plotSites"] || {}).some(([t, L]) => t !== town && TOWN_POS[t] && L.some(([px, py]) => { const a = TOWN_POS[t][0] + px, b = TOWN_POS[t][1] + py, on = (x, y) => x >= a && x <= a + 5 && y >= b && y <= b + 4;
          for (let y = ya + 2; y <= yb - 2; y++) if (on(X + wob(y), y) || on(X + wob(y) + 2, y)) return true;
          for (let x = X - 4; x <= X + 6; x++) if (on(x, cy) || on(x, cy + 1)) return true; return false; }))) continue;   /* 이웃 마을이 빌려주는 밭 위로 냇물과 다리를 내지 않는다 */
        const score = yb - ya + (clean ? 100 : 0);
        if (!best || score > best.score + 3) best = { side, X, ya, yb, ja, jb, score };
      }
      if (!best || (best.yb - best.ya < 8 && !best.ja && !best.jb)) continue;   /* 못 · 강에 이어지면 짧아도 된다 */
      const { side, X, ya, yb, ja, jb } = best;
      for (let y = ya; y <= yb; y++) { const ea = ja || road2(X, ya - 1), eb = jb || road2(X, yb + 1), dd = Math.min(ea ? 9 : y - ya, eb ? 9 : yb - y), wd = dd === 0 ? 1 : dd === 1 ? 2 : 3;   /* 막힌 끝은 1 · 2칸으로 좁혀 둥글게 닫는다 (물에 이어지거나 길 밑으로 드는 끝은 그대로) */
        for (let k = 0; k < wd; k++) setT(X + wob(y) + k + (wd === 1 ? 1 : 0), y, T.WATER); for (let k = -2; k < 5; k++) if (inb(X + wob(y) + k, y)) { obj[I(X + wob(y) + k, y)] = O.NONE; clear[I(X + wob(y) + k, y)] = 1; } }   /* 물과 둑에는 나무 · 덤불을 두지 않는다 */
      for (let y = cy - 2; y <= cy + 7; y++) for (let x = X - 5; x <= X + 7; x++) if (inb(x, y)) { clear[I(x, y)] = 1; if (getT(x, y) === T.FLOOR) setT(x, y, T.GRASS); }
      /* 다리 받침이 설 둑은 흙 · 풀로: 벼랑(넓적한 바위판)이면 풀밭으로 바꾸고, 그 바람에 남은 가는 벼랑 조각도 지운다 (세계마다 둑 모양이 다르다) */
      for (let y = cy - 1; y <= cy + 4; y++) for (let x = X - 4; x <= X + 6; x++) if (inb(x, y) && getT(x, y) === T.CLIFF && solid[I(x, y)] < 0) setT(x, y, T.GRASS);
      for (let pass = 0; pass < 3; pass++) { let n2 = 0;
        for (let y = cy - 5; y <= cy + 9; y++) for (let x = X - 9; x <= X + 11; x++) {
          if (!inb(x, y) || getT(x, y) !== T.CLIFF || solid[I(x, y)] >= 0) continue; const cc = (dx, dy) => getT(x + dx, y + dy) === T.CLIFF;
          if ((!cc(-1, 0) && !cc(1, 0)) || (!cc(0, -1) && !cc(0, 1))) { setT(x, y, T.GRASS); n2++; } }
        if (!n2) break; }   /* 건너는 자리 둘레: 큰 나무가 다리를 가리지 않게 비우고 풀밭으로 */
      creeks[town] = { side, X, y: cy, fx: side > 0 ? X + 6 : X - 4, ends: [ja ? null : ya, jb ? null : yb], wob };
      const gx = side > 0 ? cx + TOWN_BOX.x1 : cx + TOWN_BOX.x0;
      const fx = side > 0 ? X + 6 : X - 4;   /* 건너편 둑: 다리 끝(그림이 둑으로 한 칸 반쯤 올라선다) 너머 */
      mark = kept; road(gx, cy, fx, cy, 1);   /* 어귀에서 냇물 건너까지 큰길: 물 칸은 곧은 다리(T.BRIDGE)가 된다 */
      { /* 건너편 길은 가까운 길(마을 사이 길 등)로 잇는다: 다리 끝에서 길이 끊기지 않게. 가는 길에 물(못 · 냇물)이 있으면 그 길은 고르지 않는다(다리가 또 생긴다).
         *  이을 길이 없으면 곧게 여덟 칸, 물 앞에서 멈춘다 */
        const wetT = (x, y) => { const c = getT(x, y); return c === T.WATER || c === T.DEEP || c === T.BRIDGE; };
        const dry = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) if (wetT(x + ox, y + oy)) return false; } return true; };
        const sx0 = fx + side * 3; let tgt = null, bd = 1e9;
        if (dry(fx, cy, sx0, cy)) for (let dy = -14; dy <= 14; dy++) for (let dx = 2; dx <= 16; dx++) { const x = fx + side * dx, y = cy + dy, c = getT(x, y);
          if (!inb(x, y) || inBox(x, y) || !(c === T.DIRT || c === T.GRAVEL || c === T.PAVE)) continue; const dd = dx + Math.abs(dy) * 1.5; if (dd < bd && dry(sx0, cy, x, y)) { bd = dd; tgt = [x, y]; } }
        mark = new Uint8Array(MW * MH); stubs[town] = { on: mark, tgt };
        if (tgt) { road(fx, cy, sx0, cy, 1); road(sx0, cy, tgt[0], tgt[1], 1); }
        else { let ex = fx; while (Math.abs(ex - fx) < 8 && inb(ex + side, cy) && !wetT(ex + side, cy) && !wetT(ex + side, cy + 1)) ex += side; if (ex !== fx) road(fx, cy, ex, cy, 1); } }
      const xs = []; for (let x = X - 2; x <= X + 4; x++) if (getT(x, cy) === T.BRIDGE) xs.push(x);
      if (xs.length) { creeks[town].x0 = Math.min(...xs); creeks[town].x1 = Math.max(...xs); } else { delete creeks[town]; continue; }
      creeks[town].r0 = cy; creeks[town].r1 = cy + 1;   /* 건너는 줄 = 둑의 길 두 줄. 돌다리 윗면도 두 줄 깊이라 그대로 이어진다 */
      if (((mods["#dev"] || {})[town] || {}).site === "bridge") siteList[town] = { fac: "bridge", side, list: [[side > 0 ? creeks[town].x0 : creeks[town].x1, cy, 0]] };   /* 다리는 마을 쪽 둑에서 건너편으로 놓아 간다 */
    }
    // 공동 우리 (docs/RANCH.md 4): 울타리 · 여물통 · 닭장. 들어갈 자리가 없는 마을은 우리가 없다(닭은 예전처럼 마을을 돌아다닌다)
    const pens = {};
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      const hold = (x, y) => extraHouses(town).some((b) => x >= cx + b.x - 1 && x <= cx + b.x + b.w && y >= cy + b.y - 1 && y <= cy + b.y + b.h);   /* 아직 안 지은 새 집 터 */
      const door = (x, y) => buildings.some((o) => o.door[0] === x && o.door[1] === y);
      const site = PEN_SITES.find((s) => { const gx = cx + Math.floor((s.x0 + s.x1) / 2), gy = cy + s.y1; if (Object.entries(TOWN_POS).some(([id, [ox, oy]]) => id !== town && gx >= ox + TOWN_BOX.x0 - 1 && gx <= ox + TOWN_BOX.x1 + 2 && gy >= oy + TOWN_BOX.y0 - 1 && gy <= oy + TOWN_BOX.y1 + 2)) return false;   /* 옆 마을 땅에 걸치는 자리는 안 된다 (가까이 선 새 마을) */
        for (let y = cy + s.y0 - 1; y <= cy + s.y1; y++) for (let x = cx + s.x0; x <= cx + s.x1; x++) {
        const c = getT(x, y), edge = y < cy + s.y0;   /* 윗줄 바깥 한 줄은 문 앞이라 밟을 수 있기만 하면 된다 */
        if (!inb(x, y) || solid[I(x, y)] >= 0 || (!edge && door(x, y)) || (edge ? [T.WATER, T.DEEP, T.CLIFF, T.FIELD].includes(c) || BLOCK_OBJ.has(obj[I(x, y)]) && obj[I(x, y)] !== O.FENCE : ![T.GRASS, T.FLOOR, T.SAND, T.DIRT].includes(c) || onRoad[I(x, y)] || hold(x, y))) return false; }
        return true; });
      if (!site) continue;
      const X0 = cx + site.x0, X1 = cx + site.x1, Y0 = cy + site.y0, Y1 = cy + site.y1, gx = Math.floor((X0 + X1) / 2);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = I(x, y); clear[i] = 1; setT(x, y, T.GRASS); obj[i] = (y === Y0 || y === Y1 || x === X0 || x === X1) && !(y === Y0 && x === gx) ? O.FENCE : 0; }
      for (let y = Y0 - 1; y <= Y1 + 2; y++) for (let x = X0 - 2; x <= X1 + 2; x++) if (inb(x, y)) clear[I(x, y)] = 1;   /* 둘레 두 칸엔 들의 나무를 두지 않는다 (나무 갓이 울타리를 가린다) */
      obj[I(X0 + 1, Y0 + 1)] = O.TROUGH; obj[I(X1 - 1, Y0 + 1)] = O.COOP; obj[I(gx, Y0)] = O.GATE;   /* 문은 열고 닫는다 (docs/RANCH.md 4-1) */
      pens[town] = { key: town, town, x0: X0 + 1, x1: X1 - 1, y0: Y0 + 1, y1: Y1 - 1, gx, gy: Y0 };
      places.push({ town, kind: "ranch", name: "공동 우리", x: X1, y: Y0 - 1 });   /* 목동 일터: 문에서 비켜 오른쪽 모서리 위 (문 앞에서는 문 열기가 먼저) */
    }
    /* 빌리는 밭 자리: 빌렸든 안 빌렸든 지도 모양으로만 정한다(언제나 같은 곳). 빌린 자리(mods["#plots"])만 울타리와 밭을 그린다 */
    const plots = {}, PL = mods["#plots"] || {}, taken = new Uint8Array(MW * MH);
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      const hold = (x, y) => extraHouses(town).some((b) => x >= cx + b.x - 1 && x <= cx + b.x + b.w && y >= cy + b.y - 1 && y <= cy + b.y + b.h);
      const door = (x, y) => buildings.some((o) => o.door[0] === x && o.door[1] === y);
      const other = (x, y) => Object.entries(TOWN_POS).some(([id, [ox, oy]]) => id !== town && x >= ox + TOWN_BOX.x0 - 3 && x <= ox + TOWN_BOX.x1 + 4 && y >= oy + TOWN_BOX.y0 - 3 && y <= oy + TOWN_BOX.y1 + 4);   /* 옆 마을 땅(과 그 둘레 두 칸)에 걸치지 않는다 */
      const ok = (s) => { const gx = cx + Math.floor((s.x0 + s.x1) / 2);
        for (let y = cy + s.y0 - 1; y <= cy + s.y1 + 1; y++) for (let x = cx + s.x0 - 1; x <= cx + s.x1 + 1; x++) {
          if (!inb(x, y) || other(x, y) || taken[I(x, y)]) return false;
          const c = getT(x, y), o = obj[I(x, y)], rim = y < cy + s.y0 || y > cy + s.y1 || x < cx + s.x0 || x > cx + s.x1;   /* 둘레 한 칸: 다른 밭 · 우리와 붙지 않게, 문 앞은 밟을 수 있게 */
          if (rim) { if (taken[I(x, y)] || solid[I(x, y)] >= 0 || o === O.FENCE || o === O.GATE || (y === cy + s.y0 - 1 && x === gx && ([T.WATER, T.DEEP, T.CLIFF, T.FIELD].includes(c) || solid[I(x, y)] >= 0 || BLOCK_OBJ.has(o)))) return false; continue; }
          if (solid[I(x, y)] >= 0 || door(x, y) || (o && o !== O.FLOWER) || ![T.GRASS, T.FLOOR, T.SAND, T.DIRT].includes(c) || onRoad[I(x, y)] || hold(x, y)) return false;
        }
        return true; };
      const list = [], fixed = (mods["#plotSites"] || {})[town];   /* 한 번 고른 자리는 세계에 적어 두고 그대로 쓴다: 길이 넓어지거나 집이 서도 빌린 밭이 옮겨 가지 않게 */
      for (const s of fixed ? fixed.map(([x0, y0]) => ({ x0, y0, x1: x0 + 5, y1: y0 + 4 })) : PLOT_SITES) { if (list.length >= 4) break; if (!fixed && !ok(s)) continue;
        const X0 = cx + s.x0, X1 = cx + s.x1, Y0 = cy + s.y0, Y1 = cy + s.y1, gx = Math.floor((X0 + X1) / 2), slot = list.length + 1;
        for (let y = Y0 - 1; y <= Y1 + 1; y++) for (let x = X0 - 1; x <= X1 + 1; x++) taken[I(x, y)] = 1;
        for (let y = Y0 - 1; y <= Y1 + 4; y++) for (let x = X0 - 3; x <= X1 + 3; x++) if (inb(x, y)) clear[I(x, y)] = 1;   /* 들의 나무를 두지 않는다: 빌리면 그 자리에 밭이 선다. 아래는 넉넉히(나무 갓이 울타리를 가린다) */
        const owner = (PL[town] || {})[slot];
        if (owner !== undefined) {
          const asPen = !!((mods["#plotPens"] || {})[town] || {})[slot];   /* 우리로 고친 빌린 밭 (docs/RANCH.md 8): 밭 대신 풀, 문 · 여물통 · 닭장 */
          if (asPen) {
            for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = I(x, y), edge = y === Y0 || y === Y1 || x === X0 || x === X1; setT(x, y, T.GRASS); obj[i] = edge ? (y === Y0 && x === gx ? O.GATE : O.FENCE) : 0; }
            obj[I(X0 + 1, Y0 + 1)] = O.TROUGH; obj[I(X1 - 1, Y0 + 1)] = O.COOP;
            const key = `@${town}:${slot}`; pens[key] = { key, town, own: true, x0: X0 + 1, x1: X1 - 1, y0: Y0 + 1, y1: Y1 - 1, gx, gy: Y0 };
            places.push({ town, kind: "mypen", slot, name: owner ? `${owner}네 우리` : "우리", x: X1, y: Y0 - 1 });
            list.push({ slot, pen: key, x0: X0 + 1, x1: X1 - 1, y0: Y0 + 1, y1: Y1 - 1, gx, gy: Y0, rel: [s.x0, s.y0] }); continue;
          }
          for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = I(x, y), edge = y === Y0 || y === Y1 || x === X0 || x === X1; if (!edge) setT(x, y, T.FIELD);   /* 울타리 밑은 둘레 땅 그대로 */ obj[i] = edge && !(y === Y0 && x === gx) ? O.FENCE : 0; }
          if (owner) places.push({ town, kind: "plot", slot, name: `${owner}네 밭`, x: gx, y: Y0 - 1 });
          for (const [g, x, d] of [["compost", X0 - 1, 1], ["plow", X1 + 1, -1]]) {   /* 들인 농부 설비: 울타리 밖 아래 모서리. 길이나 집에 막혔으면 그 곁의 빈 풀밭 (들였는데 안 보이는 일이 없게) */
            if (!(((mods["#plotGear"] || {})[town] || {})[slot] || []).includes(g)) continue;
            const at = [[x, Y1 + 1], [x, Y1], [x + d, Y1 + 1], [x, Y1 - 1], [x + 2 * d, Y1 + 1], [x, Y0], [x, Y0 - 1]].find(([u, v]) => inb(u, v) && solid[I(u, v)] < 0 && !obj[I(u, v)] && !onRoad[I(u, v)] && !door(u, v) && [T.GRASS, T.FLOOR, T.SAND, T.DIRT].includes(getT(u, v)));
            if (at) obj[I(...at)] = g === "plow" ? O.PLOW : O.COMPOST;
          }
        }
        list.push({ slot, x0: X0 + 1, x1: X1 - 1, y0: Y0 + 1, y1: Y1 - 1, gx, gy: Y0, rel: [s.x0, s.y0] });   /* x0~y1은 밭 안쪽(심는 칸) */
      }
      if (list.length) plots[town] = list;
    }
    // 건물 곁 살림살이(통·상자·장작·화분…): 앞쪽 양 모서리 바로 옆 풀밭에 한 칸씩. 무엇인지는 화면이 옆 건물 종류로 고른다.
    // 문 앞길·다른 건물·길과 겹치지 않는 칸에만, 자리마다 정해진 운으로(모든 건물에 다 놓지는 않는다)
    for (const bd of buildings) {
      if (bd.kind === "tower") continue;
      for (const [x, y, p] of [[bd.x - 1, bd.y + bd.h - 1, 0.85], [bd.x + bd.w, bd.y + bd.h - 1, 0.85], [bd.x - 1, bd.y + bd.h - 2, 0.45], [bd.x + bd.w, bd.y + bd.h - 2, 0.45]]) {   // 앞 모서리 옆, 그 한 줄 위(옆면)
        if (!inb(x, y) || h2(x, y, 91) > p) continue;
        const i = I(x, y);
        if (obj[i] || clear[i] || solid[i] >= 0 || getT(x, y) !== T.GRASS || getT(x, y + 1) === T.PAVE && x === bd.door[0]) continue;
        const doorFront = (o, ax, ay) => o.door[1] === ay && (o.door[0] === ax || (o.w % 2 === 0 && o.door[0] - 1 === ax));
        if (buildings.some((o) => o !== bd && doorFront(o, x, y))) continue;
        const shut = (ax, ay) => !inb(ax, ay) || solid[I(ax, ay)] >= 0 || BLOCK_OBJ.has(obj[I(ax, ay)]) || [T.WATER, T.DEEP, T.CLIFF].includes(getT(ax, ay)) || buildings.some((o) => doorFront(o, ax, ay));
        if ((shut(x - 1, y) && shut(x + 1, y)) || (shut(x, y - 1) && shut(x, y + 1))) continue; // 한 칸짜리 통로(건물과 울타리 사이 등)는 막지 않는다
        obj[i] = O.DECOR;
      }
    }
    // 나중에 놓인 장식이 앞의 장식과 함께 통로를 막았으면 걷어 낸다 (더 걷어 낼 것이 없을 때까지)
    for (let again = true; again;) {
      again = false;
      for (const bd of buildings) for (const [x, y] of [[bd.x - 1, bd.y + bd.h - 1], [bd.x + bd.w, bd.y + bd.h - 1], [bd.x - 1, bd.y + bd.h - 2], [bd.x + bd.w, bd.y + bd.h - 2]]) {
        if (!inb(x, y) || obj[I(x, y)] !== O.DECOR) continue;
        const shut = (ax, ay) => !inb(ax, ay) || solid[I(ax, ay)] >= 0 || BLOCK_OBJ.has(obj[I(ax, ay)]) || [T.WATER, T.DEEP, T.CLIFF].includes(getT(ax, ay));
        if ((shut(x - 1, y) && shut(x + 1, y)) || (shut(x, y - 1) && shut(x, y + 1))) { obj[I(x, y)] = 0; again = true; }
      }
    }
    /* ---------------------------------------------------------------- 곧은 길 (docs/TOWN_GROWTH.md 14): 마차가 엇갈려 다닐 만큼 넓힌 길(3등급)은 마을 밖에서도 일자로 낸다.
     *  어귀에서 곧게 나가 꼭 필요할 때만 직각으로 꺾는다. 건물 · 집터 · 밭 · 우리 자리가 다 정해진 뒤에 내므로 그 자리들은 그대로다. 옛 비스듬한 길은 걷고 밑땅을 되돌린다.
     *  한 번 낸 길은 세계에 적어 두고(mods["#lines"]) 그대로 쓴다. 자리가 막혔을 때만 다시 찾는다 */
    const lines = {}, SL = [...new Set(ROADS.filter(([a, b]) => gradeOf(a, b) >= 3).map(([a, b]) => lk(a, b)))];
    if (SL.length) {
      const N = MW * MH, no = new Uint8Array(N), crk = new Uint8Array(N), fast = new Uint8Array(N);   /* no: 2 절대 못 지나는 칸 · 1 되도록 비우는 칸 */
      const box = (x0, y0, x1, y1, v) => { for (let y = Math.max(0, y0); y <= Math.min(MH - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(MW - 1, x1); x++) no[I(x, y)] = Math.max(no[I(x, y)], v); };
      box(0, 0, MW - 1, 3, 2); box(0, MH - 4, MW - 1, MH - 1, 2); box(0, 0, 3, MH - 1, 2); box(MW - 4, 0, MW - 1, MH - 1, 2);
      for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) { box(cx + TOWN_BOX.x0 - 1, cy + TOWN_BOX.y0 - 1, cx + TOWN_BOX.x1 + 1, cy + TOWN_BOX.y1 + 1, 1);
        for (const e of extraHouses(town)) if (e.wide) box(cx + e.x, cy + e.y - 1, cx + e.x + e.w - 1, cy + e.y + e.h - (e.y < 0 ? 1 : 0), 1); }
      for (const b of buildings) { box(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, 2); if (b.kind === "tower") box(b.x - 2, b.y - 3, b.x + b.w + 1, b.y + b.h + 2, 1); }
      for (const p of Object.values(pens)) box(p.x0 - 2, p.y0 - 2, p.x1 + 2, p.y1 + 2, 2);
      for (const L of Object.values(plots)) for (const q of L) box(q.x0 - 2, q.y0 - 2, q.x1 + 2, q.y1 + 2, 2);
      box(gx - 7, gy - 23, gx + 7, gy - 15, 2);   /* 전선 진지 */
      for (const c of Object.values(creeks)) for (let y = c.y - 14; y <= c.y + 14; y++) for (let k = -1; k <= 3; k++) { const x = c.X + c.wob(y) + k; if (inb(x, y)) crk[I(x, y)] = 1; }
      const gnd = tile.slice(); for (const k of SL) if (old[k]) { const m = old[k]; for (let i = 0; i < N; i++) if (m[i] && !kept[i]) gnd[i] = base[i]; }
      const ground = (i) => gnd[i];
      const wet = (i) => { const c = ground(i); return c === T.WATER || c === T.DEEP || c === T.BRIDGE; };
      const lot = new Uint8Array(N), wat = new Uint8Array(N);   /* 세 칸 폭 길의 가운데로 삼을 수 있는가 (둘레 3×3의 가장 나쁜 값) · 둘레에 물이 있는가 */
      for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { let m = 0, w = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const i = I(x + p, y + q); if (no[i] > m) m = no[i]; if (!w && wet(i)) w = 1; } lot[I(x, y)] = m; wat[I(x, y)] = w; }
      /* 어귀: 동 · 서 · 북 (남쪽은 밭이라 옆으로 나가 돌아간다). 옆 마을 넓힐 집터를 지날 때까지, 냇물 쪽은 다리를 건널 때까지 곧게 나간다 */
      const gates = (town) => { const [cx, cy] = TOWN_POS[town], c = creeks[town], out = [];
        for (const [dx, dy, x0, y0, run] of [[1, 0, cx + TOWN_BOX.x1, cy, 9], [-1, 0, cx + TOWN_BOX.x0, cy, 9], [0, -1, cx, cy + TOWN_BOX.y0, 3]]) {
          const byCreek = !!c && dx === c.side && !!dx, far = byCreek ? Math.max(run, Math.abs(c.fx - x0) + 1) : run; let x = x0, y = y0, n = 0, hit = false;
          while (n < far) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny) || lot[I(nx, ny)] === 2 || Object.entries(TOWN_POS).some(([id, [ox, oy]]) => id !== town && nx >= ox + TOWN_BOX.x0 - 3 && nx <= ox + TOWN_BOX.x1 + 3 && ny >= oy + TOWN_BOX.y0 - 3 && ny <= oy + TOWN_BOX.y1 + 3)) { hit = true; break; } x = nx; y = ny; n++; }
          if ((hit && n < 2) || (byCreek && n < far) || (!byCreek && wat[I(x, y)])) continue;
          out.push({ x, y, dx, dy, x0, y0, cost: byCreek ? 0 : c ? 14 : 0 }); }   /* 다리를 놓을 수 있는 마을은 되도록 그 다리로 나간다 */
        return out; };
      const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], dirOf = (dx, dy) => DX.findIndex((v, k) => v === dx && DY[k] === dy);
      /** 가장 싼 직각 길 (다익스트라). 꺾을 때마다 값을 크게 매겨 되도록 곧게 간다 */
      const trace = (from, goalAt, x0, y0, x1, y1) => {
        const D = new Float32Array(N * 4).fill(1e9), P = new Int32Array(N * 4).fill(-1), hk = [], hv = [];
        const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
        const pop = () => { const v = hv[0], k = hk.pop(), u = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = u; } return v; };
        for (const g of from) { const s = I(g.x, g.y) * 4 + dirOf(g.dx, g.dy); if (g.cost < D[s]) { D[s] = g.cost; push(g.cost, s); } }
        let end = -1;
        while (hk.length) { const key = hk[0], s = pop(), i = s >> 2, d = s & 3; if (key > D[s] + 1e-3) continue;
          if (goalAt(i, d)) { end = s; break; }
          const x = i % MW, y = (i / MW) | 0;
          for (let e = 0; e < 4; e++) { if (e === ((d + 2) & 3)) continue; const turn = e !== d; if (turn && wat[i]) continue;
            const nx = x + DX[e], ny = y + DY[e]; if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue; const j = I(nx, ny), goal = goalAt(j, e); if (lot[j] && !goal) continue;
            const g = ground(j), c = key + (turn ? 12 : 0) + (fast[j] === 1 ? 0.25 : crk[j] ? 30 : wet(j) ? 5 : g === T.CLIFF ? 2 : 1) + (fast[j] === 2 ? 1.5 : 0), t = j * 4 + e;
            if (c < D[t] - 1e-3) { D[t] = c; P[t] = s; push(c, t); } } }
        if (end < 0) return null;
        const pts = []; let pd = -1; for (let s = end; s >= 0; s = P[s]) { const i = s >> 2, d = s & 3; if (d !== pd || P[s] < 0) pts.unshift([i % MW, (i / MW) | 0]); pd = d; }
        const last = [(end >> 2) % MW, ((end >> 2) / MW) | 0]; if (pts[pts.length - 1][0] !== last[0] || pts[pts.length - 1][1] !== last[1]) pts.push(last);
        return pts; };
      /** 꺾이는 점만 남긴다 */
      const corners = (P) => P.filter((q, i) => { const a = P[i - 1], b = P[i + 1]; return (!a || a[0] !== q[0] || a[1] !== q[1]) && (!a || !b || !((a[0] === q[0] && b[0] === q[0]) || (a[1] === q[1] && b[1] === q[1]))); });
      const along = (P, f) => { for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], [bx, by] = P[k + 1], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), ux = Math.sign(bx - ax), uy = Math.sign(by - ay); for (let q = 0; q <= n; q++) if (f(ax + ux * q, ay + uy * q) === false) return false; } return true; };
      const near4 = (P) => { along(P, (x, y) => { for (let q = -5; q <= 5; q++) for (let p = -5; p <= 5; p++) if (inb(x + p, y + q) && !fast[I(x + p, y + q)]) fast[I(x + p, y + q)] = 2; }); along(P, (x, y) => { fast[I(x, y)] = 1; }); };   /* 1 이미 낸 길 · 2 그 바로 곁(나란히 가지 않게 비싸다) */
      /** 세 칸 폭 블록 길을 깐다. 물은 같은 폭 돌다리로 건넌다 (마을 곁 냇물 자리는 다리 그림이 따로 있어 그대로 둔다) */
      const lay3 = (P) => { near4(P); for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], [bx, by] = P[k + 1], hor = ay === by, n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), ux = Math.sign(bx - ax), uy = Math.sign(by - ay);
        for (let q = -1; q <= n + 1; q++) { if ((q < 0 && !k) || (q > n && k + 2 === P.length)) continue; const x = ax + ux * q, y = ay + uy * q, row = [-1, 0, 1].map((d) => (hor ? [x, y + d] : [x + d, y])).filter(([u, v]) => inb(u, v));
          const ford = row.some(([u, v]) => getT(u, v) === T.BRIDGE && kept[I(u, v)] && crk[I(u, v)]), deep = !ford && row.some(([u, v]) => isWet(u, v));
          for (const [u, v] of row) { const i = I(u, v); if (solid[i] >= 0 || tile[i] === T.FIELD || (ford && isWet(u, v))) continue; tile[i] = deep ? T.BRIDGE : T.PAVE; block[i] = block[i] || 2; }
          for (let e = -2; e <= (hor ? 5 : 2); e++) for (let f = -2; f <= 2; f++) { const u = hor ? x + f : x + e, v = hor ? y + e : y + f; if (inb(u, v) && solid[I(u, v)] < 0) clear[I(u, v)] = 1; } } } };   /* 길섶에는 나무를 두지 않는다. 남쪽은 넉넉히 (나무 갓이 길을 덮는다) */
      const saved = mods["#lines"] || {}, found = {};
      /* 두 번 돈다: 둘째 번에는 다른 길이 다 난 뒤에 다시 골라, 나란히 가던 두 길이 하나로 합쳐진다 */
      for (const key of [...SL, ...SL]) {
        const again = found[key]; if (again && again === saved[key]) continue;
        if (again) { delete found[key]; fast.fill(0); for (const Q of Object.values(found)) near4(Q); }
        const [a, b] = key.split("|"), A2 = TOWN_POS[a], B2 = TOWN_POS[b], mine = (x, y, [cx, cy]) => x >= cx + TOWN_BOX.x0 - 2 && x <= cx + TOWN_BOX.x1 + 2 && y >= cy + TOWN_BOX.y0 - 2 && y <= cy + TOWN_BOX.y1 + 2;
        const S = saved[key], atGate = (p, [cx, cy]) => (p[1] === cy && (p[0] === cx + TOWN_BOX.x0 || p[0] === cx + TOWN_BOX.x1)) || (p[0] === cx && p[1] === cy + TOWN_BOX.y0);
        let P = S && S.length > 1 && atGate(S[0], A2) && atGate(S[S.length - 1], B2) && S.every((p, i) => !i || p[0] === S[i - 1][0] || p[1] === S[i - 1][1]) && along(S, (x, y) => inb(x, y) && (mine(x, y, A2) || mine(x, y, B2) || (lot[I(x, y)] < 2 && !Object.entries(TOWN_POS).some(([id, c]) => id !== a && id !== b && mine(x, y, c))))) ? S : null;
        if (!P) {
          const ga = gates(a), gb = gates(b), to = new Map(gb.map((g) => [I(g.x, g.y) * 4 + dirOf(-g.dx, -g.dy), g]));
          const t = ga.length && gb.length ? trace(ga, (i, d) => to.has(i * 4 + d), Math.max(4, Math.min(A2[0], B2[0]) - 45), Math.max(4, Math.min(A2[1], B2[1]) - 40), Math.min(MW - 5, Math.max(A2[0], B2[0]) + 45), Math.min(MH - 5, Math.max(A2[1], B2[1]) + 40)) : null;
          if (t) { const s = ga.find((g) => g.x === t[0][0] && g.y === t[0][1]), z = t[t.length - 1], e = gb.find((g) => g.x === z[0] && g.y === z[1]); if (s && e) P = corners([[s.x0, s.y0], ...t, [e.x0, e.y0]]); }
        }
        if (P || again) { found[key] = P || again; near4(found[key]); }   /* 다음 길은 이미 낸 길에 붙는 편이 싸다 */
      }
      /* 옛길을 걷는다: 남은 길 · 문 앞길 · 새 길이 쓰지 않는 칸만 밑땅으로 */
      const lift = (m) => { for (let i = 0; i < N; i++) if (m[i] && kept[i]) { if (block[i] === 2 && tile[i] === T.PAVE) { block[i] = 0; tile[i] = [T.DIRT, T.GRAVEL, T.PAVE][kept[i] - 1]; } } else if (m[i] && solid[i] < 0 && [T.DIRT, T.GRAVEL, T.PAVE, T.BRIDGE].includes(tile[i])) { const c = base[i]; tile[i] = c === T.CLIFF || (clear[i] && c === T.FLOOR) ? T.GRASS : c; block[i] = tile[i] === T.PAVE ? block[i] : 0; } };
      for (const key of SL) if (!found[key]) { const m = old[key]; for (let i = 0; i < N; i++) if (m[i]) kept[i] = 3; }   /* 곧게 낼 자리가 없는 길은 예전 그대로 둔다 */
      const keep3 = SL.filter((k) => !found[k]).map((k) => old[k]);
      for (const key of Object.keys(found)) { const m = old[key]; if (keep3.length) for (let i = 0; i < N; i++) if (m[i] && keep3.some((q) => q[i])) m[i] = 0; lift(m); }
      for (const P of Object.values(found)) lay3(P);
      /* 냇물 다리: 큰길이 지나지 않는 다리도 건너편을 가까운 새 길에 곧게 잇는다 (멀면 예전 자갈길 그대로) */
      const isRoad = (x, y) => [T.DIRT, T.GRAVEL, T.PAVE].includes(getT(x, y));
      for (const [town, st] of Object.entries(stubs)) { const c = creeks[town]; if (!c || !SL.some((k) => found[k] && k.split("|").includes(town))) continue;
        const cx = TOWN_POS[town][0], from = c.side > 0 ? cx + TOWN_BOX.x1 : cx + TOWN_BOX.x0; let Q = null;
        if (Object.values(found).every((P) => along(P, (x, y) => !(x === c.fx && y === c.y)))) {
          const t = trace([{ x: c.fx, y: c.y, dx: c.side, dy: 0, cost: 0 }], (i) => fast[i] === 1, Math.max(4, c.fx - 45), Math.max(4, c.y - 45), Math.min(MW - 5, c.fx + 45), Math.min(MH - 5, c.y + 45));
          if (t && t.reduce((n, p, i) => n + (i ? Math.abs(p[0] - t[i - 1][0]) + Math.abs(p[1] - t[i - 1][1]) : 0), 0) <= 40) Q = corners([[from, c.y], ...t]); else if (!st.tgt || kept[I(...st.tgt)]) continue; else Q = [[from, c.y], [c.fx + c.side * 6, c.y]]; }
        for (let i = 0; i < N; i++) if (st.on[i] && !kept[i] && !block[i] && tile[i] === T.GRAVEL) tile[i] = base[i] === T.CLIFF || (clear[i] && base[i] === T.FLOOR) ? T.GRASS : base[i];
        if (Q) lay3(Q); }
      /* 옛길 밑으로 흘러들던 냇물 끝이 드러났으면 둥글게 오므린다 */
      for (const c of Object.values(creeks)) c.ends.forEach((y, k) => { if (y === null) return; const s = k ? 1 : -1, over = [0, 1, 2].some((q) => isRoad(c.X + c.wob(y) + q, y + s) || getT(c.X + c.wob(y) + q, y + s) === T.WATER); if (over) return;
        for (const [r, L] of [[0, [0, 2]], [1, [2]]]) for (const q of L) { const x = c.X + c.wob(y - s * r) + q, yy = y - s * r; if (getT(x, yy) === T.WATER) setT(x, yy, T.GRASS); } });
      for (const [key, P] of Object.entries(found)) { lines[key] = P;
        key.split("|").forEach((id, k) => { const [cx, cy] = TOWN_POS[id], g = k ? P[P.length - 1] : P[0], e = cx + forgeGap(id); if (g[0] === cx && g[1] < cy) for (let y = g[1]; y <= cy - 4; y++) if (obj[I(e, y)] === O.DECOR) obj[I(e, y)] = O.NONE; });   /* 북쪽 길은 대장간 옆 틈으로 드나든다: 그 자리의 살림살이는 치운다 */
        for (const c of Object.values(creeks)) if (!along(P, (x, y) => !(x === c.fx && y === c.y))) c.cart = true; }   /* 마찻길이 지나는 냇물에는 적어도 나무다리가 있다 */
    }
    /* ---------------------------------------------------------------- 돌마당과 화단: 가장 발전한 마을은 건물 둘레까지 돌을 깔고, 남는 풀은 테두리 돌을 두른 화단으로 가꾼다 */
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      if ((RG.t[town] === undefined ? 2 : RG.t[town]) < 3) continue;
      const green = new Set((mods["#green"] || {})[town] || []), hold = (x, y) => extraHouses(town).some((b) => x >= cx + b.x - 1 && x <= cx + b.x + b.w && y >= cy + b.y - 1 && y <= cy + b.y + b.h);
      for (const [x0, y0, x1, y1] of YARDS2[layOf(town) & 1]) for (let y = cy + y0; y <= cy + y1; y++) for (let x = cx + x0; x <= cx + x1; x++) { const i = I(x, y);
        if (!inb(x, y) || block[i] || yard[i] || (hold(x, y) && y < cy - 6)) continue;
        if (solid[i] >= 0) { if (tile[i] === T.GRASS) { tile[i] = T.PAVE; yard[i] = 1; } continue; }   /* 건물 발치도 마당으로 */
        if (tile[i] === T.PAVE) { yard[i] = 1; continue; }   /* 문 앞길도 마당에 묻힌다 */
        if (tile[i] !== T.GRASS) continue;
        tile[i] = T.PAVE; yard[i] = obj[i] === O.APPLE || green.has(x + "," + y) ? 2 : 1; if (obj[i] === O.FLOWER) obj[i] = O.NONE; }
      const open = (x, y) => inb(x, y) && solid[I(x, y)] < 0 && !BLOCK_OBJ.has(obj[I(x, y)]) && ![T.WATER, T.DEEP, T.CLIFF].includes(getT(x, y));
      const doorway = (x, y) => buildings.some((o) => Math.abs(o.door[0] - x) <= 1 && y >= o.door[1] && y <= o.door[1] + 1);
      for (const [bx, by, bw, bh, what] of BEDS2[layOf(town) & 1]) { const X = cx + bx, Y = cy + by, cells = [];
        for (let y = Y; y < Y + bh; y++) for (let x = X; x < X + bw; x++) cells.push([x, y]);
        if (!cells.every(([x, y]) => yard[I(x, y)] === 1 && solid[I(x, y)] < 0 && !obj[I(x, y)] && !doorway(x, y))) continue;   /* 넓힌 집에는 자리를 내준다 */
        /* 둘레 길을 끊지 않는가: 두 칸 안의 디딜 칸들이 화단을 놓은 뒤에도 서로 이어져야 한다 */
        const comps = () => { const seen = new Set(); let n = 0; for (let y = Y - 2; y < Y + bh + 2; y++) for (let x = X - 2; x < X + bw + 2; x++) { if (seen.has(I(x, y)) || !open(x, y)) continue; n++; const q = [[x, y]]; seen.add(I(x, y));
          while (q.length) { const [u, v] = q.pop(); for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = u + p, z = v + r; if (m < X - 2 || z < Y - 2 || m >= X + bw + 2 || z >= Y + bh + 2 || seen.has(I(m, z)) || !open(m, z)) continue; seen.add(I(m, z)); q.push([m, z]); } } } return n; };
        const before = comps(); for (const [x, y] of cells) obj[I(x, y)] = O.BED;
        if (comps() > before) {   /* 곁의 살림살이에 막히면 그것을 치우고, 그래도 막히면 화단을 두지 않는다 */
          const junk = []; for (let y = Y - 1; y <= Y + bh; y++) for (let x = X - 1; x <= X + bw; x++) if (obj[I(x, y)] === O.DECOR) { junk.push(I(x, y)); obj[I(x, y)] = O.NONE; }
          if (!junk.length || comps() > before) { for (const i of junk) obj[i] = O.DECOR; for (const [x, y] of cells) obj[I(x, y)] = O.NONE; continue; } }
        cells.forEach(([x, y], k) => { yard[I(x, y)] = 3 + "habc".indexOf(what[k % what.length]); }); }
    }
    // 마계 (docs/FIGHT_LAYOUT.md 4-2): 진지 너머 북쪽 땅. 재 · 바위 땅이고, 처음엔 가려져 있다(ext.realmSeen)
    REALM.gx = gx; REALM.gy = gy; REALM.y1 = gy - 23;   /* 진지 바로 너머부터 */
    for (let y = 0; y <= REALM.y1; y++) for (let x = gx - 46; x <= gx + 46; x++) {
      if (!inb(x, y) || Math.abs(x - gx) > 38 + vnoise(x, y, 6, 51) * 8 || y > REALM.y1 - vnoise(x, y, 5, 52) * 3) continue;
      const t = getT(x, y), i = I(x, y);
      if (t === T.WATER || t === T.DEEP || t === T.BRIDGE || t === T.DIRT || t === T.GRAVEL || t === T.PAVE || solid[i] >= 0 || inTown(x, y)) continue;   /* 다리 · 길은 남긴다: 마계 가까이 선 마을의 냇물 다리 · 길이 재로 덮여 끊기던 것 */
      tile[i] = T.WASTE; if (obj[i] !== O.TENT) obj[i] = 0;
    }
    for (let y = REALM.y1 - 4; y <= gy - 22; y++) setT(gx, y, T.DIRT);   // 진지에서 관문으로 가는 길
    /* ---------------------------------------------------------------- 옛 유적 터 (docs/HANDS_ON.md 2-3): 오가는 길에서 멀지 않은 곳에 몇 군데. 나무가 물러난 공터에 깨진 바닥돌과 기둥이 서고, 길 쪽으로 옛길의 돌이 띄엄띄엄 이어진다.
     *  어디에 무엇이 서는지는 세계마다 다르고(mods["#seed"]), 한 번 정한 자리는 세계에 적어 두고(mods["#ruins"]) 그대로 쓴다. 나중에 길이나 집이 들어서면 그 칸의 조각만 사라진다 */
    const relic = new Uint8Array(MW * MH), sites = [], slabs = [];
    {
      const seed = mods["#seed"] || 0, wildT = new Set([T.GRASS, T.FLOOR, T.WASTE, T.SAND]), roadT = new Set([T.DIRT, T.GRAVEL, T.PAVE, T.BRIDGE]);
      const free = (x, y) => inb(x, y) && wildT.has(tile[I(x, y)]) && solid[I(x, y)] < 0 && !clear[I(x, y)] && !obj[I(x, y)] && !(y <= gy - 14 && Math.abs(x - gx) < 60) && !(Math.abs(x - gx) < 10 && Math.abs(y - gy + 18) < 9);
      const far = (x, y, L, r) => L.every(([u, v]) => dist(u, v, x, y) >= r);
      const pickSites = () => {
        const R = new Int16Array(MW * MH).fill(99), q = [], out = [], cand = [];   /* R: 길까지의 거리 (열여섯 칸까지) */
        for (let i = 0; i < MW * MH; i++) if (roadT.has(tile[i])) { R[i] = 0; q.push(i); }
        for (let k = 0; k < q.length; k++) { const i = q[k]; if (R[i] >= 16) continue; for (const j of [i - 1, i + 1, i - MW, i + MW]) if (j >= 0 && j < MW * MH && R[j] > R[i] + 1) { R[j] = R[i] + 1; q.push(j); } }
        for (let y = 14; y < MH - 12; y += 2) for (let x = 14; x < MW - 14; x += 2) if (R[I(x, y)] > 8 && R[I(x, y)] <= 16) cand.push([h2(x, y, seed % 9973 + 71), x, y]);
        const towns = Object.values(TOWN_POS), n = 6 + Math.floor(h2(seed % 997, 3, 72) * 4);
        for (const [h, x, y] of cand.sort((a, b) => a[0] - b[0])) {
          if (out.length >= n) break; if (!far(x, y, towns, 30) || !far(x, y, A.CONTENT.frontier || [], 26) || !far(x, y, out, 34)) continue;
          const pool = Object.keys(RELICS).filter((k) => out.filter((s) => s[2] === k).length <= out.length / 4), kind = pool[Math.floor(h2(x, y, seed % 9973 + 73) * pool.length)], K = RELICS[kind]; let ok = true;
          for (let v = -K.h - 1; v <= K.h + 2 && ok; v++) for (let u = -K.w - 1; u <= K.w + 1 && ok; u++) ok = free(x + u, y + v);
          if (ok) out.push([x, y, kind, h2(x, y, seed % 9973 + 74) < 0.5 ? 1 : 0]);
        }
        for (let k = 0; k < 400; k++) {   /* 북쪽 황무지에도 하나: 멀고 길이 없지만 다른 데 없는 것이 나온다 */
          const x = 14 + Math.floor(h2(seed % 9973, k, 81) * (MW - 28)), y = 6 + Math.floor(h2(seed % 9973, k, 82) * 24), K = RELICS.shrine; let ok = far(x, y, towns, 20) && far(x, y, out, 20);
          for (let v = -K.h - 1; v <= K.h + 2 && ok; v++) for (let u = -K.w - 1; u <= K.w + 1 && ok; u++) ok = free(x + u, y + v) && tile[I(x + u, y + v)] === T.WASTE;
          if (ok) { out.push([x, y, "shrine", k & 1]); break; }
        }
        return out;
      };
      for (const [cx, cy, kind, flip] of mods["#ruins"] || pickSites()) {
        const K = RELICS[kind], s = flip ? -1 : 1, S = { x: cx, y: cy, kind, flip, parts: [] }; if (!K) continue;
        const ground = (x, y, d) => { if (!free(x, y)) return; const i = I(x, y); relic[i] = Math.max(relic[i], d); };
        for (let v = -K.h - 5; v <= K.h + 6; v++) for (let u = -K.w - 5; u <= K.w + 5; u++) {   /* 공터: 가장자리는 들쭉날쭉하게. 남쪽은 나무 갓이 터를 가리지 않게 넉넉히 */
          const x = cx + u, y = cy + v, q = (u / (K.w + 3.4)) ** 2 + ((v - 0.8) / (K.h + 3.8)) ** 2; if (!inb(x, y) || q > 0.82 + vnoise(x, y, 3, 75) * 0.5) continue;
          if (tile[I(x, y)] === T.FLOOR && solid[I(x, y)] < 0 && !clear[I(x, y)]) tile[I(x, y)] = T.GRASS; if (free(x, y)) glade[I(x, y)] = Math.abs(u) <= K.w + 2 && v >= -K.h - 3 && v <= K.h + 2 ? 2 : 1; }
        for (let v = -K.h; v <= K.h; v++) for (let u = -K.w; u <= K.w; u++) ground(cx + u, cy + v, 88 - Math.round(((u / K.w) ** 2 + (v / K.h) ** 2) * 26));
        { let to = null, bd = 1e9; for (let v = -18; v <= 18; v++) for (let u = -18; u <= 18; u++) if (inb(cx + u, cy + v) && roadT.has(getT(cx + u, cy + v)) && Math.hypot(u, v) < bd) { bd = Math.hypot(u, v); to = [cx + u, cy + v]; }   /* 옛길: 가까운 길까지 곧게, 멀어질수록 성기게 */
          if (to) for (let k = 0; k <= bd * 2; k++) { const t = k / (bd * 2), x = Math.round(cx + (to[0] - cx) * t), y = Math.round(cy + (to[1] - cy) * t); ground(x, y, 84 - Math.round(t * 40)); ground(x + 1, y, 46 - Math.round(t * 26)); for (let e = -1; e <= 1; e++) for (let f = -1; f <= 2; f++) if (free(x + e, y + f)) glade[I(x + e, y + f)] = glade[I(x + e, y + f)] || 1; } }
        for (const [p, dx, dy, n = 1] of K.parts) {   /* n: 두 칸에 걸친 조각. 칸이 막혔으면 그 조각은 없다 */
          const x = cx + dx * s - (flip && n === 2 ? 1 : 0), y = cy + dy, cells = p === "rl_arch" ? [-2, -1, 1, 2] : p === "rl_pair" ? [-1, 1] : n === 2 ? [0, 1] : [0]; if (!cells.every((c) => free(x + c, y))) continue;
          for (const c of cells) { obj[I(x + c, y)] = O.RUIN; relic[I(x + c, y)] = Math.max(relic[I(x + c, y)], 90); } S.parts.push({ p, x: x + n / 2, y, flip: !!flip !== (dx < 0) }); }
        for (const [dx, dy] of K.slabs) { const x = cx + dx * s, y = cy + dy; if ([-1, 0, 1, 2].every((c) => free(x + c, y))) slabs.push({ i: I(x, y), x, y }); }   /* 왼쪽에 서서 오른쪽으로 넘긴다 */
        sites.push(S);
      }
      for (const { i } of slabs) clear[i] = clear[i - 1] = clear[i + 1] = clear[i + 2] = 1;
    }
    // 자연물
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = I(x, y), t = tile[i];
      if (obj[i] || solid[i] >= 0 || clear[i] || inTown(x, y)) continue;
      const r = h2(x, y, 11), r2 = h2(x, y, 12);
      const r3 = h2(x, y, 31);
      if (t === T.WASTE && r3 < 0.01 && y <= REALM.y1 + 1 && Math.abs(x - REALM.gx) <= 47) { obj[i] = O.RUIN; continue; }   /* 마계의 죽은 나무 · 뼈 토템 (render.js) */
      if (glade[i] || relic[i]) { if (r > (relic[i] ? 0.97 : 0.94)) obj[i] = r2 < 0.65 ? O.FLOWER : r2 < 0.85 || relic[i] || glade[i] > 1 ? O.HERB : O.BUSH; continue; }   /* 유적의 공터에는 풀꽃만, 덤불은 가장자리에 */
      if ((t === T.GRASS || t === T.FLOOR) && r3 > 0.9975) { obj[i] = O.MOUND; continue; } // 수상한 흙더미
      if (t === T.FLOOR) obj[i] = r < 0.42 ? (r2 < 0.5 ? O.OAK : O.PINE) : r < 0.45 ? O.SHROOM : r < 0.48 ? O.HERB : r < 0.5 ? O.BUSH : 0;
      else if (t === T.GRASS) obj[i] = r < 0.03 ? O.OAK : r < 0.036 ? O.APPLE : r < 0.046 ? O.BUSH : r < 0.054 ? O.ROCK : r < 0.06 ? O.HERB : r < 0.1 ? O.FLOWER : 0;
      else if (t === T.WASTE) obj[i] = r < 0.03 ? O.ROCK : 0;
      else if (t === T.SAND) obj[i] = r < 0.01 ? O.ROCK : 0;
    }
    if (mods["#camp"]) {   /* 마을을 빼앗기면 진지는 그 마을과 다음 마을 사이로 물러난다: 천막 넷이 들어갈 마른 땅 가운데 가까운 곳 */
      const c = places.find((p) => p.kind === "camp"), tents = [[-4, -4], [3, -4], [-4, -1], [4, -1]], wild = new Set([O.NONE, O.OAK, O.PINE, O.APPLE, O.BUSH, O.ROCK, O.HERB, O.FLOWER, O.SHROOM, O.MOUND]), wet = new Set([T.WATER, T.DEEP, T.CLIFF, T.FIELD, T.BRIDGE]), [hx, hy] = mods["#camp"];
      const cells = (x, y, f, low) => { for (let v = y - 5; v <= y + low; v++) for (let u = x - 6; u <= x + 6; u++) if (!f(u, v)) return false; return true; }, fit = (x, y, low) => cells(x, y, (u, v) => inb(u, v) && solid[I(u, v)] < 0 && wild.has(obj[I(u, v)]) && !wet.has(tile[I(u, v)]) && !inTown(u, v) && !inRealm(u, v), low);
      let at = null; for (const low of [7, 4]) for (let r = 0; r <= 32 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r && !at; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && fit(hx + dx, hy + dy, low)) at = [hx + dx, hy + dy];
      if (at) { for (const [ox, oy] of tents) obj[I(c.x + ox, c.y + oy)] = 0; cells(at[0], at[1], (u, v) => { obj[I(u, v)] = 0; return true; }, 4); [c.x, c.y] = at; for (const [ox, oy] of tents) obj[I(c.x + ox, c.y + oy)] = O.TENT; }
    }
    return { tile, obj, solid, block, yard, relic, sites, slabs, lines, buildings, places, I, getT, inb, creeks, siteList, pens, plots, sig: defs.map((t) => t.id).join(",") };
  }
  const REALM = { gx: 0, gy: 0, y1: -1 };   /* 마계 땅의 자리 (buildMap이 채운다) */
  const MAP = buildMap(A.CONTENT.towns);
  const inRealm = (x, y) => y <= REALM.y1 + 1 && Math.abs(x - REALM.gx) <= 47;
  /** 거점 사슬: 관문 → 요새(마왕 성격대로 1~4) → 마왕성. 전쟁마다 새로 짠다 (engine.js warDay가 at을 움직인다) */
  const OFFICERS = ["가르드", "모르칸", "시엘", "바쿠르", "네리아", "도르간", "하스크", "이레트", "벨자", "카론"];
  function ensureChain(w) {
    const war = w.war; if (!war || !war.active || !REALM.y1) return null;
    if (war.chain && war.chain.nodes) return war.chain;
    const L = A.lordOf(w) || {}, E = EL(), kinds = foeKinds(w, "demon"), { gx, gy } = REALM;
    const n = clamp(2 + ((L.cunning ?? 0.5) > 0.6 ? 1 : 0) + ((L.greed ?? 0.5) > 0.6 ? 1 : 0) - ((L.pride ?? 0.5) > 0.7 ? 1 : 0), 1, 4);   /* 교활 · 욕심은 요새를 늘리고, 오만은 제가 나선다 */
    const seed = (war.lord_index || 0) * 7 + w.day;
    const gateY = gy - 33, castleY = Math.max(12, gy - 58), fy = Math.min(gateY - 4, castleY + 4);   /* 관문은 들판 싸움터(진지 너머 10칸)보다 더 너머, 마왕성은 지도 위 끝에서 10칸 안쪽(카메라가 닿게), 요새는 그 사이 */
    const nodes = [{ id: "gate", kind: "gate", name: "마계 관문", x: gx, y: gateY }];
    const els = [...kinds, ...["fire", "shadow", "storm", "frost", "wind"].filter((k) => !kinds.includes(k))];   /* 요새마다 다른 속성 (마왕 성격의 속성부터) */
    for (let i = 0; i < n; i++) { const el = els[i % els.length], en = E[el] ? E[el].name : "어둠"; nodes.push({ id: "fort" + i, kind: "fort", el, name: `${en} 요새`, officer: `간부 ${OFFICERS[(seed + i * 3) % OFFICERS.length]}`, x: gx + [-12, 12, -26, 26][i], y: fy + (i % 2) * 3 }); }   /* 마왕성 바로 밑은 비우고 양옆으로 */
    war.chain = { at: 0, nodes, castle: { x: gx, y: castleY }, lord: war.lord_index || 0 };
    return war.chain;
  }
  /** 마계는 가 본 곳만 열린다 (2칸 덩어리). 관문 둘레는 진지에서 보인다 */
  const seenKey = (x, y) => `${Math.floor(x / 2)},${Math.floor(y / 2)}`;   /* 2칸 덩어리 */
  function realmSeen(w, x, y) {
    if (!inRealm(x, y)) return true;
    if (Math.hypot(x - REALM.gx, y - (REALM.gy - 33)) < 5) return true;
    const e = w && w.ext; return !!(e && e.realmSeen && e.realmSeen[seenKey(x, y)]);
  }
  function revealRealm(w, at) {
    const p = at || w.ppos; if (!p || !inRealm(p.x, p.y)) return; const e = ext(w); e.realmSeen = e.realmSeen || {};
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) if (dx * dx + dy * dy <= 50) e.realmSeen[seenKey(p.x + dx, p.y + dy)] = 1;
  }
  /** 거점 건물 자리 (걸어 들어가지 못한다): 관문 3×2, 요새 3×2, 마왕성 5×3 */
  function nodeAt(w, x, y) {
    const ch = w && w.war && w.war.chain; if (!ch || !ch.nodes) return null;
    for (const nd of [...ch.nodes, { ...ch.castle, kind: "castle" }]) { const hw = nd.kind === "fort" ? 1.1 : 2.3, hh = 1.3; if (x > nd.x - hw && x < nd.x + hw && y > nd.y - hh && y < nd.y + 0.1) return nd; }   /* 그림 앞면 너비 (관문 · 마왕성 4.7칸, 요새 2.3칸) */
    return null;
  }
  // ================================================================ 집 공사
  /* ext.home[town] = { done: [공사 id…], dx, dw, dh, roof, wall, floor }, ext.reno = 진행 중인 공사 { id, town, builder, until, paid } */
  function homeMods(w) {
    const e = w && w.ext && w.ext.home ? w.ext.home : {}, out = {}; if (w) out["#seed"] = w.seed; if (w && w.land && w.land.lay) out["#lay"] = Object.fromEntries(Object.keys(w.towns).map((t) => [t, A.townLay(w, t)])); if (w && w.land && w.land.ruins) out["#ruins"] = w.land.ruins;   // 유적 터는 처음 정한 자리 그대로
    for (const [town, h] of Object.entries(e)) if (h.dx || h.dw || h.dh) out[town] = { dx: h.dx || 0, dw: h.dw || 0, dh: h.dh || 0 };
    for (const a of Object.values((w && w.assets) || {})) { const h = a.mods || {}; if (a.kind === "house" && (h.dx || h.dw || h.dh)) out[`${a.town}:${a.hid}`] = { dx: h.dx || 0, dw: h.dw || 0, dh: h.dh || 0 }; }
    const extra = {}; for (const t of Object.values((w && w.towns) || {})) if (t.extra && t.extra.length) extra[t.id] = [...t.extra];
    if (Object.keys(extra).length) out["#houses"] = extra;
    const td = w && w.land && w.land.townDev; if (td) { const dv = {}; for (const [t, d] of Object.entries(td)) dv[t] = { ...d.lv, site: d.proj && d.proj.started ? d.proj.fac : null, built: (d.proj && d.proj.built) || 0, stalls: { 2: 2, 3: stallMax(w, t) } }; out["#dev"] = dv; }   // 마을 발전 단계
    const rd = w && w.roads; if (rd && (Object.keys(rd.t || {}).length || Object.keys(rd.l || {}).length)) out["#roads"] = { t: { ...rd.t }, l: { ...rd.l } };   // 길 등급 (엔진 roadLife)
    { const L = w && w.towns ? A.lostTowns(w).filter((t) => (t.fell ?? -1) < w.day && TOWN_POS[t.id]).map((t) => TOWN_POS[t.id]) : [];   // 물러난 진지 (함락된 다음 날부터): 다음에 노리는 마을 앞을 막아선다. 노리는 마을이 없으면 마지막에 넘어간 마을 남쪽
      if (L.length) { const aim = w.war.active && A.aimOf(w), b = aim && TOWN_POS[aim.id], a = b ? [...L].sort((p, q) => dist(...p, ...b) - dist(...q, ...b))[0] : L[0], [ux, uy] = b ? [b[0] - a[0], b[1] - a[1]] : [0, 1], d = Math.hypot(ux, uy) || 1, r = Math.max(27, b ? d - 36 : 0); out["#camp"] = [Math.round(a[0] + ux / d * r), Math.round(a[1] + uy / d * r)]; } }
    if (w && w.land && w.land.plotSites) out["#plotSites"] = w.land.plotSites;
    if (w && w.land && w.land.towers) out["#towers"] = w.land.towers;
    if (w && w.land && w.land.roadLines && Object.keys(w.land.roadLines).length) out["#lines"] = w.land.roadLines;   // 곧게 낸 길: 한 번 낸 자리 그대로
    if (w && w.land && rd) for (const r of [...(w.land.rests || []), ...(w.land.monuments || [])]) if (r.x !== undefined && r.town && (rd.t || {})[r.town] >= 3) ((out["#green"] = out["#green"] || {})[r.town] = out["#green"][r.town] || []).push(r.x + "," + r.y);   // 돌마당 안의 무덤 · 비석은 풀 한 칸을 남긴다
    for (const a of Object.values((w && w.assets) || {})) if (a.kind === "plot" && !a.pen && a.owner !== null && a.owner !== undefined && (a.gear || []).some((g) => g === "plow" || g === "compost")) ((out["#plotGear"] = out["#plotGear"] || {})[a.town] = (out["#plotGear"] || {})[a.town] || {})[a.slot] = a.gear.filter((g) => g === "plow" || g === "compost");   // 빌린 밭에 들인 농부 설비 (지도에 놓인다)
    for (const a of Object.values((w && w.assets) || {})) if (a.kind === "plot" && a.pen && a.owner !== null && a.owner !== undefined) ((out["#plotPens"] = out["#plotPens"] || {})[a.town] = (out["#plotPens"] || {})[a.town] || {})[a.slot] = 1;   // 우리로 고친 빌린 밭
    for (const a of Object.values((w && w.assets) || {})) if (a.kind === "plot" && a.owner !== null && a.owner !== undefined) { const n = w.npcs[a.owner]; (out["#plots"] = out["#plots"] || {})[a.town] = { ...(out["#plots"] || {})[a.town], [a.slot]: n ? n.name : "" }; }   // 빌린 밭 (지시서 015)
    for (const [town, h] of Object.entries((w && w.innMods) || {})) { const o = out[town] = out[town] || { dx: 0, dw: 0, dh: 0 }; o.dx += h.dx || 0; o.dw += h.dw || 0; o.dh += h.dh || 0; }
    return out;
  }
  /** 건물을 (dx, dw, dh)만큼 넓힐 수 있는가: 다른 건물·울타리·물·절벽과 겹치지 않고, 새 문 앞이 막히지 않아야 한다 */
  function canExpand(w, bd, m) {
    const x0 = bd.x + (m.dx || 0), ww = bd.w + (m.dw || 0), hh = bd.h + (m.dh || 0), y0 = bd.y;
    const door = [x0 + Math.floor(ww / 2), y0 + hh];
    for (let y = y0; y <= y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) {
      if (!MAP.inb(x, y)) return false;
      const t = MAP.getT(x, y), o = MAP.obj[MAP.I(x, y)], sid = MAP.solid[MAP.I(x, y)];
      if (y === y0 + hh && x !== door[0]) continue; // 문 줄은 문 자리만 본다
      if (t === T.WATER || t === T.DEEP || t === T.CLIFF || t === T.FIELD || o === O.FENCE || o === O.SIGN || o === O.TENT) return false;
      if (sid >= 0 && sid !== bd.id) return false;
    }
    for (const ob of MAP.buildings) { // 이웃 건물과 겹치지 않고, 남의 문 앞을 막지 않는다. 옆으로 한 칸, 위아래로 두 줄(지붕이 그 위로 그려진다)은 띄운다
      if (ob.id === bd.id) continue;
      const gx = Math.max(x0 - (ob.x + ob.w), ob.x - (x0 + ww)), gy = Math.max(y0 - (ob.y + ob.h), ob.y - (y0 + hh));
      if (ob.town === bd.town && ((gx < 1 && gy < 2) || (gy < 1 && gx < 1))) return false;
      if (x0 < ob.x + ob.w && ob.x < x0 + ww && y0 < ob.y + ob.h && ob.y < y0 + hh) return false;
      if (door[0] >= ob.x && door[0] < ob.x + ob.w && door[1] >= ob.y && door[1] < ob.y + ob.h) return false;
      if (ob.door[0] >= x0 && ob.door[0] < x0 + ww && ob.door[1] >= y0 && ob.door[1] <= y0 + hh) return false;
    }
    return true;
  }
  const EXPAND_STEPS = [{ dx: -2, dw: 2, name: "왼쪽으로 한 칸" }, { dw: 2, name: "오른쪽으로 한 칸" }, { dh: 1, name: "앞쪽으로 한 줄" }];
  /** 주민 집을 넓힐 수 있는 방법들 (최대 두 번) */
  function houseExpandOptions(w, town, hid) {
    rebuildMap(w); // 지도가 이 세계 것인지 확인 (새 세계를 만들자마자 흘려보낼 때 이전 세계 지도가 남아 있을 수 있다)
    const bd = MAP.buildings.find((b) => b.town === town && b.kind === "house" && b.hid === hid);
    const cur = (houseAsset(w, town, hid) || {}).mods || {};
    if (!bd || (cur.grown || 0) >= 2) return [];
    return EXPAND_STEPS.filter((m) => canExpand(w, bd, m));
  }
  /** 주민 집 공사를 실제로 반영한다 (지붕·벽·넓히기) */
  function applyHouseWork(w, town, hid, job) {
    const a = houseAsset(w, town, hid);
    if (!a) return;
    const h = a.mods = a.mods || {};
    if (job.kind === "expand") { h.dx = (h.dx || 0) + (job.mod.dx || 0); h.dw = (h.dw || 0) + (job.mod.dw || 0); h.dh = (h.dh || 0) + (job.mod.dh || 0); h.grown = (h.grown || 0) + 1; if (w.onMapChange) w.onMapChange(true); else rebuildMap(w); }
    else (a.style = a.style || {})[job.kind] = job.style;
  }
  /** 주민 집 자산 (마을·번호로) */
  const houseAsset = (w, town, hid) => { A.pickHouse(w, town); return w.assets[A.houseId(town, hid)] || null; };
  /** 이 사람이 사는 집 {town, hid}. 집이 없으면(플레이어 등) hid 0 */
  const houseOfNpc = (n) => { const m = /^house:(.+):(\d+)$/.exec(n.house || ""); return m ? { town: m[1], hid: +m[2] } : { town: n.town, hid: 0 }; };
  /** 가구를 놓는 자리 (건물 번호는 지도를 다시 만들면 바뀔 수 있어서 쓰지 않는다) */
  const furnKey = (bd) => `${bd.kind}:${bd.town}:${bd.hid || 0}`;
  /** 목수인 내가 맡은 집: 자재를 그 집 앞에 부리면 공사가 시작된다 (짓는 일은 공사 터에서, siteBuild) */
  function startBuildWork(w, m) {
    const lack = Object.entries(m.needs).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - (ext(w).inv[id] || 0)}`);
    if (lack.length) return { text: `재료가 부족하다: ${lack.join(", ")}` };
    for (const [id, n] of Object.entries(m.needs)) take(w, id, n); m.started = true; m.have = 0; syncSites(w); return { ok: true, text: "자재를 내려놓았다." };
  }
  function finishBuildWork(w, m) {
    const p = w.player, client = w.npcs[m.from]; applyHouseWork(w, m.town, m.hid, m); if (client) adjust(client, p.id, 2); p.fame += m.kind === "expand" ? 2 : 1;
    w.record("renovate", `목수 ${jo(p.name, "이/가")} ${client ? client.name + "의 " : ""}집 공사를 마쳤다 (${m.desc})`, { actor: p.id, target: m.from, town: m.town, imp: m.kind === "expand" ? 4 : 3, sent: 4, wr: 0.6 });
    if (root.Story) root.Story.completeMission(w, m, `${m.desc} 공사를 끝냈다.`);
  }
  /** 주민 목수가 맡은 집: 품삯을 미리 받아 두고 며칠 그 집 앞에서 일한 뒤에 모습이 바뀐다 */
  function startFix(w, n, b, job) {
    const t = w.towns[job.town]; if ((t.fixes || []).some((f) => f.hid === job.hid || f.by === b.id)) return false; n.gold -= job.fee;
    (t.fixes = t.fixes || []).push({ ...job, from: n.id, by: b.id, pay: job.fee, got: 0, have: 0, started: true, since: w.day }); syncSites(w); return true;
  }
  function finishFix(w, t, f) {
    const n = w.npcs[f.from], b = w.npcs[f.by]; t.fixes = t.fixes.filter((q) => q !== f); if (b && f.pay > 0) b.gold += f.pay; applyHouseWork(w, f.town, f.hid, f); if (!n || !b) return;
    b.fame += f.kind === "expand" ? 2 : 1; adjust(n, b.id, 6);
    w.record("renovate", `${jo(n.name, "이/가")} 목수 ${b.name}에게 금화 ${f.fee}닢을 주고 집을 고쳤다 (${f.desc})`, { actor: n.id, target: b.id, town: f.town, imp: f.kind === "expand" ? 4 : 3, sent: 2, wr: 0.5 });
  }
  /** 맡은 목수가 떠났거나 죽었으면 다른 목수가 잇고, 아무도 없으면 남은 돈을 돌려준다 */
  function fixDawn(w) {
    for (const t of Object.values(w.towns)) for (const f of [...(t.fixes || [])]) {
      const b = w.npcs[f.by], n = w.npcs[f.from]; if (!t.fallen && b && b.alive && b.town === t.id && !b.at_war) continue;
      const nb = t.fallen ? null : w.residents(t.id, true).find((m) => m.job === "builder" && m.controller !== "player" && !m.at_war && !t.fixes.some((q) => q.by === m.id)); if (nb) { f.by = nb.id; continue; }
      if (w.day - f.since < 30 && !t.fallen) continue; t.fixes = t.fixes.filter((q) => q !== f); if (n && n.alive) n.gold += f.pay; else t.treasury = (t.treasury || 0) + f.pay;
    }
  }
  // ================================================================ 혼자 익히기 (같은 일을 거듭하면 깨닫는다)
  function practice(w, stat, k = 1) {
    const p = w.player;
    for (const K of A.CONTENT.knowledge) {
      if (!K.practice || K.practice.stat !== stat) continue;
      if (!A.addXp(p, K.id, k, K.practice.n)) continue; // 익히는 중이거나 이미 안다(아는 기술은 솜씨가 는다)
      w.record("discovery", `${jo(p.name, "이/가")} 누구에게도 배우지 않고 스스로 ‘${K.name}’${jo(K.name, "을/를").slice(K.name.length)} 깨우쳤다`, { actor: p.id, town: p.town, imp: 4, wr: 0.3, data: { skill: K.id, how: "practice" } });
      log(w, `${K.practice.text || "꾸준히 하다 보니 요령이 생겼다."} ‘${K.name}’${jo(K.name, "을/를").slice(K.name.length)} 익혔다!`, "good", "mail:blue");
    }
  }
  /** 건물의 겉모습: 내 집이면 내가 고른 것, 주민 집이면 그 주민이 고친 것 */
  function styleOf(w, bd) {
    const S = A.CONTENT.styles, out = {};
    let st = null;
    if (bd.kind === "inn" && w.innMods && w.innMods[bd.town]) st = w.innMods[bd.town];
    if (bd.kind === "inn" && w.player && w.player.home === bd.town && w.ext && w.ext.home && w.ext.home[bd.town]) st = { ...(st || {}), ...w.ext.home[bd.town] };
    if (bd.kind === "house") { const a = (w.assets || {})[A.houseId(bd.town, bd.hid)]; if (a) st = { ...(a.style || {}) }; }
    if (st) { out.roofKey = st.roof; out.wallKey = st.wall; if (st.roof && S.roof[st.roof]) out.roof = S.roof[st.roof].c; if (st.wall && S.wall[st.wall]) out.wall = S.wall[st.wall].c; if (st.floor && S.floor[st.floor]) out.floor = S.floor[st.floor].c; }
    const r = w.ext && w.ext.reno; if (bd.kind === "inn" && r && r.town === bd.town) out.scaffold = true;
    return out;
  }
  /** 이 목수에게 맡길 수 있는 공사 목록 */
  function renoOptions(w) {
    const p = w.player, e = ext(w), h = (e.home || {})[p.home] || {}, done = h.done || [];
    const hb = homeBuilding(w), level = h.grown || done.filter((d) => d.startsWith("expand")).length, out = [];
    for (const r of A.CONTENT.renovations) {
      if (r.kind !== "expand" && (done.includes(r.id) || (r.requires && !done.includes(r.requires)) || (r.style && h[r.kind] === r.style))) continue;
      const k = r.kind === "expand" ? 1 + level * 0.5 : 1, needs = Object.fromEntries(Object.entries(r.needs || {}).map(([id, n]) => [id, Math.ceil(n * k)]));
      const short = Object.entries(needs).map(([id, n]) => [id, Math.max(0, n - (e.inv[id] || 0))]).filter(([, n]) => n > 0);
      const extra = short.reduce((sum, [id, n]) => sum + n * (ITEMS[id].sell || 2) * 2, 0);
      const base = { needs, days: r.days + (r.kind === "expand" ? level : 0) };
      if (r.kind === "expand") {
        if (!hb || level >= (r.max || 3)) continue;
        for (const m of EXPAND_STEPS) if (canExpand(w, hb, m)) out.push({ r: { ...r, ...base, mod: m }, name: `집을 ${m.name} 넓히기`, cost: Math.round(r.gold * k) + extra, extra, short });
      } else out.push({ r: { ...r, ...base }, name: renoName(r), cost: r.gold + extra, extra, short });
    }
    return out;
  }
  const renoName = (r) => r.name || `${{ roof: "지붕", wall: "벽", floor: "바닥" }[r.kind]}을 ${jo(A.CONTENT.styles[r.kind][r.style].name, "으로/로")}`;
  function orderReno(w, builder, id, mod) {
    const p = w.player, e = ext(w);
    if (e.reno) return "이미 공사가 진행 중이다.";
    if (!p.home) return "집이 있어야 한다.";
    const o = renoOptions(w).find((x) => x.r.id === id && (!mod || (x.r.mod && x.r.mod.name === mod.name))) || renoOptions(w).find((x) => x.r.id === id);
    if (!o) return "그 공사는 할 수 없다.";
    if (p.gold < o.cost) return `금화가 부족하다 (금화 ${o.cost}닢 필요).`;
    for (const [it, n] of Object.entries(o.r.needs || {})) take(w, it, Math.min(n, e.inv[it] || 0));
    p.gold -= o.cost; builder.gold += o.cost;
    e.reno = { id, town: p.home, builder: builder.id, until: w.day + o.r.days, paid: o.cost, mod: o.r.mod || null, name: o.name };
    w.record("renovate", `${jo(p.name, "이/가")} 목수 ${builder.name}에게 금화 ${o.cost}닢을 주고 집 공사를 맡겼다 (${o.name})`, { actor: p.id, target: builder.id, town: p.town, imp: 3, sent: 3, wr: 0.4 });
    return `${jo(builder.name, "이/가")} 내일부터 공사를 시작한다. ${o.r.days}일 뒤에 끝난다.`;
  }
  /** 아침마다: 공사가 끝났는지 본다 */
  function renoDawn(w) {
    const e = ext(w), r = e.reno, p = w.player;
    if (!r || !p) return;
    const b = w.npcs[r.builder];
    if (!b || !b.alive || b.at_war) { const src = b && b.alive ? b : null, T = w.towns[r.town], v = clamp(Math.round(r.paid / 2), 0, Math.floor(src ? src.gold : T.treasury || 0)); if (src) src.gold -= v; else T.treasury -= v; e.reno = null; log(w, "목수가 공사를 마치지 못하게 되었다.", "warn", "mail:red"); root.Story.handTo(w, v, { board: p.home, what: "집 공사비 환불" }); return; }
    if (w.day < r.until) return;
    const def0 = A.CONTENT.renovations.find((x) => x.id === r.id) || { kind: "expand" };
    const def = { ...def0, ...(r.mod || {}) }; // 넓히기는 맡길 때 고른 방향(dx·dw·dh)을 쓴다
    e.home = e.home || {}; const h = e.home[r.town] = e.home[r.town] || { done: [] };
    h.done = h.done || [];
    if (def.kind === "expand") {
      h.dx = (h.dx || 0) + (def.dx || 0); h.dw = (h.dw || 0) + (def.dw || 0); h.dh = (h.dh || 0) + (def.dh || 0); h.done.push(def.id); h.grown = (h.grown || 0) + 1;
      const bd = MAP.buildings.find((x) => x.town === r.town && x.kind === "inn");
      if (bd && def.dx && e.furn && e.furn[furnKey(bd)]) for (const f of e.furn[furnKey(bd)]) f.rx -= def.dx; // 벽이 밀려난 만큼 가구 자리를 옮긴다
    } else h[def.kind] = def.style;
    e.reno = null;
    b.fame += 1; adjust(b, p.id, 6); adjust(p, b.id, 6);
    w.record("renovate_done", `목수 ${jo(b.name, "이/가")} ${p.name}의 집 공사를 마쳤다 (${r.name || renoName(def)})`, { actor: b.id, target: p.id, town: r.town, imp: 3, sent: 2, wr: 0.5 });
    if (def.kind === "expand") w.onMapChange(true);
    log(w, `집 공사가 끝났다: ${r.name || renoName(def)}`, "good", "mail:blue");
  }
  /** 이 마을에 아직 짓지 않은 새 집 자리 가운데 지을 수 있는 것 (마을 안 빈터 먼저, 그다음 울타리 밖) */
  function houseSlots(town) {
    const pos = TOWN_POS[town]; if (!pos) return [];
    const [cx, cy] = pos, built = new Set(MAP.buildings.filter((b) => b.town === town && b.kind === "house").map((b) => b.hid));
    return extraHouses(town).filter((b) => !built.has(b.hid) && (() => {
      for (let y = cy + b.y - 2; y <= cy + b.y + b.h + 1; y++) for (let x = cx + b.x - 1; x <= cx + b.x + b.w; x++) { // 위로 두 줄: 지붕이 윗집에 붙어 보이지 않게
        if (!MAP.inb(x, y)) return false;
        const t = MAP.getT(x, y), o = MAP.obj[MAP.I(x, y)];
        if (t === T.WATER || t === T.DEEP || t === T.CLIFF || t === T.FIELD || t === T.BRIDGE || MAP.solid[MAP.I(x, y)] >= 0 || o === O.FENCE || o === O.SIGN || o === O.TENT) return false;
      }
      // 다른 건물의 문 앞(문과 그 아래 두 칸)을 막지 않는다
      const x0 = cx + b.x, x1 = cx + b.x + b.w - 1, y0 = cy + b.y - 1, y1 = cy + b.y + b.h;
      if (MAP.buildings.some((o) => [0, 1, 2].some((k) => o.door[0] >= x0 && o.door[0] <= x1 && o.door[1] + k >= y0 && o.door[1] + k <= y1))) return false;
      return true;
    })()).map((b) => ({ hid: b.hid, wide: !!b.wide, x: cx + b.x, y: cy + b.y }));
  }
  /** 새 나라를 세울 빈 땅을 지도에서 찾는다. 다른 마을과 겹치지 않고, 물·절벽·황무지가 적은 곳 */
  function findSite(w, origin) {
    const towns = A.allTownDefs(w).map((t) => t.pos);
    let best = null, bs = -1e9;
    for (let y = 24; y <= MH - 20; y += 6) for (let x = 22; x <= MW - 20; x += 6) {
      if (towns.some(([tx, ty]) => Math.abs(tx - x) < 37 && Math.abs(ty - y) < 37)) continue;   /* 세로로는 위 마을의 공동 우리(가운데에서 +22)까지 띄운다 */
      if (y - 11 <= REALM.y1 + 6 && Math.abs(x - REALM.gx) <= 47 + 17) continue;   /* 마계 땅과 그 바로 앞에는 마을을 세우지 않는다 */
      // 넓힌 집처럼 마을 틀 밖으로 나온 건물과도 겹치지 않게 (새 마을 건물은 가운데에서 ±17·±10, 넓힐 자리까지 넉넉히)
      if (MAP.buildings.some((b) => b.x < x + 24 && b.x + b.w > x - 24 && b.y < y + 14 && b.y + b.h > y - 14)) continue;
      if (Object.values(MAP.plots || {}).some((L) => L.some((q) => q.x0 - 2 <= x + 18 && q.x1 + 2 >= x - 18 && q.y0 - 2 <= y + 18 && q.y1 + 2 >= y - 12))) continue;   /* 이웃 마을이 빌려주는 밭을 새 마을이 깔고 앉지 않는다 */
      let bad = 0, n = 0;
      for (let yy = y - 11; yy <= y + 16; yy += 3) for (let xx = x - 17; xx <= x + 16; xx += 3) { const t = MAP.getT(xx, yy); n++; if (t === T.WATER || t === T.DEEP || t === T.CLIFF || t === T.WASTE) bad++; }
      if (bad / n > 0.18) continue;
      const sc = -dist(x, y, origin[0], origin[1]) + w.rng.next() * 40 - (((w.land || {}).ruins || []).some(([rx, ry]) => Math.abs(rx - x) < 26 && Math.abs(ry - y) < 22) ? 80 : 0);   /* 옛 유적을 깔고 앉지 않는 자리부터 */
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    return best;
  }
  /** 세계에 세워진 마을까지 넣어 지도를 다시 만든다 (같은 MAP 객체를 고쳐 쓴다) */
  function rebuildMap(w) {
    const defs = A.allTownDefs(w), mods = homeMods(w), sig = defs.map((t) => t.id).join(",") + JSON.stringify(mods);
    if (MAP.sig === sig) return false;
    const was = MAP.buildings; Object.assign(MAP, buildMap(defs, mods));
    MAP.sig = sig;
    { const ob = MAP.obj, fence = O.FENCE; for (let y = 1; y < MH - 1; y++) for (let x = 1, i = y * MW + 1; x < MW - 1; x++, i++) if (ob[i] === fence && ![i - 1, i + 1, i - MW, i + MW].some((j) => ob[j] === fence || ob[j] === O.GATE)) ob[i] = O.NONE; }   /* 이어지지 않은 말뚝 한 토막은 울타리가 아니다 */
    MAP.ver = (MAP.ver || 0) + 1;
    const same = (i) => { const a = was[i]; return a && MAP.buildings.find((b) => b.kind === a.kind && b.town === a.town && b.x === a.x && b.y === a.y && b.w === a.w && b.h === a.h); };   /* 바뀌지 않은 건물 안의 사람은 있던 자리에 그대로 있다 (번호만 새로) */
    for (const [id, k] of walkers) if (k.inside && k.bd !== undefined && same(k.bd)) { k.bd = same(k.bd).id; k.goal = null; } else if (k.inside || !walkable(w, Math.floor(k.x), Math.floor(k.y))) walkers.delete(id); else { k.goal = null; k.path = []; }   /* 밖에 있던 사람은 그 자리에서 가던 길을 다시 찾는다 */
    if (w.land) stampRests(w);
    if (w.towns && w.player !== undefined) syncSites(w);
    if (w.land) { const ps = w.land.plotSites = w.land.plotSites || {}; let add = false;
      { const rl = w.land.roadLines = w.land.roadLines || {}, now = JSON.stringify(MAP.lines); if (JSON.stringify(rl) !== now) { w.land.roadLines = JSON.parse(now); add = true; }
        for (const [town, c] of Object.entries(MAP.creeks || {})) { const d = c.cart && (w.land.townDev || {})[town]; if (d && (d.lv.bridge || 1) < 2 && !(d.proj && d.proj.fac === "bridge")) { d.lv.bridge = 2; add = true; } } }   /* 마찻길을 낼 때 나무다리도 놓았다 */
      if (!w.land.towers) { w.land.towers = Object.fromEntries(MAP.buildings.filter((b) => b.kind === "tower").map((b) => [b.el, [b.x, b.y, b.town]])); add = true; }
      if (!w.land.ruins) { w.land.ruins = MAP.sites.map((s) => [s.x, s.y, s.kind, s.flip]); add = true; }
      for (const [town, list] of Object.entries(MAP.plots || {})) if (!ps[town]) { ps[town] = list.map((q) => q.rel); add = true; }
      if (add) MAP.sig = defs.map((t) => t.id).join(",") + JSON.stringify(homeMods(w)); }   /* 그림은 같다: 서명만 새로 */
    { const farm = w.ext && w.ext.farm; if (farm) for (const [town, list] of Object.entries(MAP.plots || {})) for (const pl of list) {   /* 돌려주거나 넘긴 밭: 심어 둔 것은 두고 간다 */
      const a = (w.assets || {})[`plot:${town}:${pl.slot}`], own = a ? a.owner : null;
      for (let y = pl.y0; y <= pl.y1; y++) for (let x = pl.x0; x <= pl.x1; x++) { const f = farm[fkey(x, y)]; if (f && (own === null || own === undefined || f.owner !== own)) delete farm[fkey(x, y)]; } } }
    return true;
  }
  function objAt(w, x, y) {
    if (!MAP.inb(x, y)) return O.NONE;
    const o = MAP.obj[MAP.I(x, y)];
    if (w && w.player) { const q = benchAt(w); if (q && y === q.ty && (x === q.tx || x === q.tx + 1) && benchDone(w)) return O.BENCH; }
    if ((o === O.OAK || o === O.PINE) && w && w.ext && w.ext.removed[MAP.I(x, y)] !== undefined) return O.STUMP;
    if ((o === O.FLOWER || o === O.HERB || o === O.SHROOM || o === O.BUSH) && w && scorched(w, x, y)) return O.NONE;   /* 집과 함께 탄 풀 */
    if (o === O.MOUND && w && w.ext && w.ext.looted && w.ext.looted[MAP.I(x, y)] !== undefined) return O.NONE;
    return o;
  }
  /* 발자국: 막히는 것들이 칸 전체가 아니라 실제로 그려진 땅 위 자리만 막도록 [x0, x1, y0, y1] (칸 안 비율). 그림의 픽셀 크기에서 잰 것.
   *  나무는 줄기, 덤불·바위는 아랫부분, 표지판은 기둥, 울타리는 가로대(세로로 이어지면 기둥 줄), 가구는 그려진 몸통. 없는 것(침대·화덕·천막·유적)은 칸 전체 */
  const OBJ_FOOT = { [O.OAK]: [0.3, 0.7, 0.55, 1], [O.APPLE]: [0.3, 0.7, 0.55, 1], [O.PINE]: [0.36, 0.64, 0.55, 1], [O.BUSH]: [0.12, 0.88, 0.4, 1], [O.ROCK]: [0.1, 0.9, 0.5, 1], [O.SIGN]: [0.38, 0.62, 0.55, 1], [O.BENCH]: [0, 1, 0.35, 0.98] };
  const FURN_FOOT = { bench: [0, 1, 0.38, 0.82], chest: [0.12, 0.88, 0.45, 0.9], barrel: [0.18, 0.82, 0.45, 0.9], counter: [0, 1, 0.4, 0.9], table: [0.06, 0.94, 0.4, 0.82], anvil: [0.12, 0.88, 0.5, 0.85], rack: [0.12, 0.88, 0.25, 0.65], staffrack: [0.12, 0.88, 0.25, 0.65], altar: [0, 1, 0.35, 0.9], desk: [0, 1, 0.4, 0.82], crate: [0.12, 0.88, 0.4, 0.9], crate_veg: [0.12, 0.88, 0.4, 0.9], quench: [0.12, 0.88, 0.4, 0.9], chair: [0.25, 0.75, 0.4, 0.85], pot: [0.3, 0.7, 0.5, 0.85], basket: [0.18, 0.82, 0.4, 0.85], loom: [0.06, 0.94, 0.35, 0.9], dress: [0.25, 0.75, 0.55, 0.9], mirror: [0.18, 0.82, 0.55, 0.9], sewtable: [0.06, 0.94, 0.4, 0.82], clothrack: [0.06, 0.94, 0.45, 0.85] };
  /** 막힌 칸의 막는 부분들: [] = 디딜 수 있음, null = 칸 전체가 막힘 */
  /* 지붕 뒤: 건물 통 그림(game/tex/bld/kind, 두 배 해상도) [그림 높이, 처마 윗변, 지붕 아랫변(열 넷 중 셋은 지붕이 여기까지 내려온다)] (여관은 2층집이라 2층 벽 아랫변까지).
   *  밖에서 걸어 들어온 사람은 지붕 아랫변까지 터 안으로 들어갈 수 있다(지붕 뒤에 가린다). 문간 줄(맨 아랫줄)에는 닿지 않는다.
   *  문으로 들어온 사람(건물 안)과는 ppos.roof(지붕 뒤에 선 건물 id)로 가른다. 집은 그림 둘 중 render.js kindSprite와 같은 식으로 고른다 */
  const BLD_ART = { house_a: [116, 13, 56], house_b: [112, 11, 54], inn: [122, 9, 72], tavern: [142, 12, 54], forge: [138, 21, 73], temple: [174, 63, 102], guild: [156, 35, 87], market: [140, 17, 56], tailor: [116, 11, 56] };
  const BLD_NAMES = { house: ["house_a", "house_b"], inn: ["inn"], tavern: ["tavern"], forge: ["forge"], temple: ["temple"], guild: ["guild"], market: ["market"], tailor: ["tailor"] };
  /** 밖에서 이 건물 터 안으로 들어갈 수 있는 깊이(칸, 터 윗변에서). 0이면 못 들어간다 */
  const roofDepth = (bd) => {
    const ns = BLD_NAMES[bd.kind]; if (!ns) return 0;
    const a = BLD_ART[ns[(bd.x * 7 + bd.y * 3) % ns.length]]; if (!a) return 0;
    const top = bd.h - (a[0] / 2 - 2) / 16; // 그림 맨 위가 터 윗변에서 얼마나 아래인가
    return Math.max(0, Math.min(bd.h - 1, top + a[2] / 32, top + a[1] / 32 + 1.3)); // 사람 키가 1.5칸쯤이라 처마 줄+1.3칸까지면 머리는 지붕 위로 보인다
  };
  /** 지붕 뒤에 선 건물 (밖에서 걸어 들어왔을 때만) */
  const roofOf = (w) => (w && w.ppos && w.ppos.roof !== undefined ? w.ppos.roof : null); // ppos에 붙여 두어, 어디로 옮겨지면(새 ppos) 저절로 풀린다
  function footRects(w, tx, ty) {
    if (MAP.inb(tx, ty) && MAP.solid[MAP.I(tx, ty)] >= 0) { // 건물 터인데 내가 그 건물 밖이면: 지붕 뒤 깊이까지만 (문간은 그대로)
      const bd = MAP.buildings[MAP.solid[MAP.I(tx, ty)]], [ex, ey] = entryOf(bd);
      if (insideBuilding(w) !== bd) {
        if (bd.w % 2 === 0 && tx === ex - 1 && ty === ey) return canEnter(w, bd) && interiorWalkable(w, bd, tx, ty) ? [[0, 0.5, 0, 1]] : null;
        if (!(tx === ex && ty === ey)) { const D = roofDepth(bd), row = ty - bd.y; return row + 1 <= D ? [] : row < D ? [[0, 1, D - row, 1]] : null; }
      }
    }
    if (walkable(w, tx, ty)) return [];
    if (!MAP.inb(tx, ty)) return null;
    const t = MAP.tile[MAP.I(tx, ty)]; if (t === T.WATER || t === T.DEEP || t === T.CLIFF) return null;
    const sid = MAP.solid[MAP.I(tx, ty)];
    if (sid >= 0) { // 건물 안 가구
      const bd = MAP.buildings[sid], f = furnitureIn(w, bd).find((q) => q.block && q.rx === tx - bd.x && q.ry === ty - bd.y), r = f && FURN_FOOT[f.type];
      return r && interiorWalkable(w, bd, tx, ty, true) ? [r] : null;
    }
    const o = objAt(w, tx, ty);
    if (o === O.FENCE) {
      const isF = (ax, ay) => objAt(w, ax, ay) === O.FENCE, horiz = isF(tx - 1, ty) || isF(tx + 1, ty), vert = isF(tx, ty - 1) || isF(tx, ty + 1);
      return [...(horiz ? [[0, 1, 0.35, 0.95]] : []), ...(vert || !horiz ? [[0.3, 0.7, 0, 1]] : [])];
    }
    if (o === O.GATE) return penPass(w, gateTown(tx, ty)) ? [] : [[0, 1, 0.35, 0.95]];   // 닫힌 문은 가로 울타리처럼 가로대만 막는다
    return OBJ_FOOT[o] ? [OBJ_FOOT[o]] : null;
  }
  /** 내 몸(발 둘레의 상자)이 (x, y)에 들어가는가: 상자가 겹치는 칸마다 그 칸의 막는 부분과 겹치지 않아야 한다 */
  const BODY = { l: 0.28, r: 0.28, u: 0.1, d: 0.25 };
  function bodyFits(w, x, y) {
    const x0 = x - BODY.l, x1 = x + BODY.r, y0 = y - BODY.u, y1 = y + BODY.d;
    for (let ty = Math.floor(y0); ty <= Math.floor(y1); ty++) for (let tx = Math.floor(x0); tx <= Math.floor(x1); tx++) {
      const rs = footRects(w, tx, ty);
      if (rs === null) return false;
      for (const [a, b, c, d] of rs) if (x0 < tx + b && x1 > tx + a && y0 < ty + d && y1 > ty + c) return false;
    }
    return true;
  }
  /** 한 점에 설 수 있는가 (발자국 기준) */
  function standOK(w, x, y) { const tx = Math.floor(x), ty = Math.floor(y), rs = footRects(w, tx, ty); if (rs === null) return false; const fx = x - tx, fy = y - ty; return !rs.some(([a, b, c, d]) => fx > a && fx < b && fy > c && fy < d); }
  function walkable(w, x, y) {
    if (!MAP.inb(x, y)) return false;
    const i = MAP.I(x, y), t = MAP.tile[i];
    if (t === T.WATER || t === T.DEEP || t === T.CLIFF) return false;
    if (MAP.solid[i] >= 0) return interiorWalkable(w, MAP.buildings[MAP.solid[i]], x, y);
    const o = objAt(w, x, y);
    if (o === O.GATE) return gateOpen(w, gateTown(x, y));   // 우리 문: 열려 있을 때만 지나간다
    return !BLOCK_OBJ.has(o) && !warBlock(w, x, y) && !(fair.solid.size && fair.solid.has(i)) && !(sites.solid.size && sites.solid.has(i));
  }
  /* ---------------------------------------------------------------- 잔칫날 겨루기 자리 (docs/DIVERSITY.md 8장): 그날 열리는 셋을 광장 둘레 빈터에 놓는다. 새벽에 차려 두고 이튿날 새벽에 치운다 */
  let fair = { key: "", map: null, list: [], solid: new Set(), room: new Set(), idle: {} };
  /* 종목마다 드는 칸 (소품이 0,0). at 소품 칸, me 내가 서는 칸, foe 나서는 셋이 서는 칸, room 비어 있어야 하는 칸 */
  const FAIR_SHAPE = {
    bow: { me: [-6, 0], foe: [[-6, -2], [-6, 2], [-8, 0]], room: [-8, -2, 1, 2] }, arm: { me: [-1, 0], foe: [[1, 0], [-1, 0], [-2, 1]], room: [-2, -1, 2, 1] },
    song: { me: [0, 1], foe: [[-1, 0], [1, 0], [2, 1]], room: [-1, 0, 2, 2] }, cook: { me: [0, 1], foe: [[-1, 0], [1, 0], [2, 0]], room: [-1, -1, 2, 1] }, fish: { me: [0, 1], foe: [[1, 0], [-1, 0], [2, 1]], room: [-1, -1, 2, 1] },
  };
  function fairs(w) {
    const key = w.seed + ":" + w.day + ":" + Object.keys(w.festivalToday || {}).join();
    if (fair.key === key && fair.map === MAP) return fair.list;
    fair = { key, map: MAP, list: [], solid: new Set(), room: new Set(), idle: {} };
    for (const town of Object.keys(w.festivalToday || {})) {
      const T = w.towns[town], c = placeOf(town, "square"); if (!T || T.fallen || !c) continue;
      const used = new Set(), room = new Set(), R = A.feastRivals(w, T), spots = [], from = fair.list.length;
      for (let dy = -13; dy <= 13; dy++) for (let dx = -14; dx <= 20; dx++) spots.push([c.x + dx, c.y + dy, Math.hypot(dx, dy * 1.3)]);
      spots.sort((a, b) => a[2] - b[2]);
      const free = (x, y) => MAP.inb(x, y) && walkable(w, x, y) && MAP.solid[MAP.I(x, y)] < 0 && !used.has(MAP.I(x, y));
      for (const kind of Object.keys(R).sort((a, b) => (b === "bow") - (a === "bow"))) {   /* 자리가 많이 드는 활터부터 */
        const S = FAIR_SHAPE[kind], [x0, y0, x1, y1] = S.room;
        const at = spots.find(([x, y, d]) => { if (d < 3) return false; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (!free(x + i, y + j)) return false; return true; }); if (!at) continue;
        for (let j = y0 - 1; j <= y1 + 1; j++) for (let i = x0 - 1; i <= x1 + 1; i++) { const q = MAP.I(at[0] + i, at[1] + j); used.add(q); if (i >= x0 && i <= x1 && j >= y0 && j <= y1) room.add(q); }
        fair.solid.add(MAP.I(at[0], at[1])); fair.list.push({ kind, town, x: at[0], y: at[1], me: [at[0] + S.me[0], at[1] + S.me[1]], foe: S.foe.map(([i, j]) => [at[0] + i, at[1] + j]), rivals: R[kind] });
      }
      for (const F of fair.list.slice(from)) {   /* 구경할 자리: 겨루는 칸 바로 둘레를 한 칸 걸러. 과녁 뒤에는 서지 않는다 */
        const [x0, y0, x1, y1] = FAIR_SHAPE[F.kind].room; F.watch = [];
        const front = [F.me, ...F.foe, [F.x, F.y]];   /* 앞을 막고 서지 않는다 */
        for (let j = y0 - 2; j <= y1 + 3; j++) for (let i = x0 - 1; i <= x1 + 1; i++) { const x = F.x + i, y = F.y + j, q = MAP.I(x, y); if ((x + y) % 2 || front.some(([a, b]) => Math.abs(x - a) <= 1 && y > b && y - b <= 2) || room.has(q) || (F.kind === "bow" && i >= -1) || !MAP.inb(x, y) || !walkable(w, x, y) || MAP.solid[q] >= 0) continue; F.watch.push([x, y]); }
        F.watch.sort((a, b) => hashN(a[0], a[1], w.day) - hashN(b[0], b[1], w.day)); for (const [x, y] of F.watch.slice(0, 8)) room.add(MAP.I(x, y));
        for (const [a, b] of front) for (let j = 0; j <= 2; j++) for (let i = -1; i <= 1; i++) room.add(MAP.I(a + i, b + j));
      }
      for (const q of room) fair.room.add(q);
      fair.idle[town] = spots.filter(([x, y, d]) => d < 9 && (x + y) % 2 === 0 && MAP.inb(x, y) && !room.has(MAP.I(x, y)) && walkable(w, x, y) && MAP.solid[MAP.I(x, y)] < 0);
    }
    return fair.list;
  }
  const FAIR_OPEN = [420, 900];   /* 낮 1시 ~ 밤 9시 */
  const fairOpen = (w, F) => w.clock >= FAIR_OPEN[0] && w.clock < FAIR_OPEN[1] && !!(w.festivalToday || {})[F.town] && !(((w.towns[F.town].fair || {}).day === w.day && w.towns[F.town].fair.done) || {})[F.kind];
  /** 겨루러 나온 사람이 설 자리. 내가 팔씨름 자리에 앉으면 상대가 바뀌어 앉는다 */
  function fairSeat(w, n) {
    if (!(w.festivalToday || {})[n.town] || w.clock < FAIR_OPEN[0] || w.clock >= FAIR_OPEN[1]) return null;
    for (const F of fairs(w)) { if (F.town !== n.town || !(fairOpen(w, F) || w.clock - F.endAt < 30)) continue; const i = F.rivals.findIndex((r) => r[0] === n.id); if (i >= 0) { const j = F.seat ? F.seat.indexOf(n.id) : i; return j < 0 ? null : F.foe[j]; } }
    return null;
  }
  /** 잔치에 나온 사람이 설 자리: 겨루는 사람은 제자리, 열에 일곱은 아직 안 끝난 겨루기 하나를 골라 둘러서서 본다 */
  function fairSpot(w, n) {
    const s = fairSeat(w, n); if (s) return s;
    const L = w.clock < FAIR_OPEN[0] ? [] : fairs(w).filter((F) => F.town === n.town && fairOpen(w, F)); if (!L.length || hashN(n.id, w.day, 77) % 10 < 3) return null;
    const F = L[hashN(n.id, w.day, 5) % L.length], C = (F.crowd = F.crowd || new Map()); if (!C.has(n.id)) C.set(n.id, F.watch[C.size] || null);
    return C.get(n.id);
  }
  /** 겨루는 칸에는 아무도 서지 않는다: 다른 일로 광장에 온 사람은 곁의 빈자리로 비켜선다 */
  function fairDodge(w, n, s) {
    if (!s || s[2] || !fair.room.size || !(w.festivalToday || {})[n.town] || w.clock < FAIR_OPEN[0] || w.clock >= FAIR_OPEN[1] || !fair.room.has(MAP.I(Math.floor(s[0]), Math.floor(s[1])))) return s;
    const I = fair.idle[n.town]; if (!I || !I.length || (n.life && n.life.feast && fairSpot(w, n))) return s;
    const q = I[hashN(n.id, w.day, 9) % I.length]; return [q[0], q[1]];
  }
  /** 가려던 자리에 닿아 있나 (가는 길에 멈춰 선 것은 아니다). 집 안이면 나도 그 안에 있어야 한다 */
  function arrived(w, n) {
    const k = walkers.get(n.id), s = k && !k.road && !k.exit && !(k.path && k.path.length) ? fairDodge(w, n, scheduleSpot(w, n)) : null;
    if (!s || !k.goal || !k.goal.startsWith(s[0] + "," + s[1])) return false;
    return k.inside ? (insideBuilding(w) || {}).id === k.bd && (k.tix === undefined || dist(k.x, k.y, k.tix, k.tiy) < 0.3) : dist(k.x, k.y, s[0] + 0.5, s[1] + 0.5) < 1.5;
  }
  /** 그 사람이 바라볼 곳 [x, y] */
  function fairLook(w, n) {
    for (const F of fairs(w)) if (F.town === n.town) { if (F.rivals.some((r) => r[0] === n.id) && fairSeat(w, n)) return [F.x + 0.5, F.y + 0.5, 0.4]; if (fairOpen(w, F) && F.crowd && F.crowd.get(n.id)) return [F.x + (F.kind === "bow" ? -2.5 : 0.5), F.y + 0.5, 1]; }
    return null;
  }
  /* ---------------------------------------------------------------- 우리 문 (docs/RANCH.md 4-1): 플레이어만 연다. 열어 두면 가축이 빠져나간다 */
  const gateTown = (x, y) => { for (const [t, P] of Object.entries(MAP.pens || {})) if (P.gx === x && P.gy === y) return t; return null; };
  const gateOpen = (w, town) => !!(town !== null && (ext(w).penGate || {})[town]);
  /** 문짝이 열려 보이나: 열어 두었거나 주민이 지나는 중 */
  const gateAjar = (w, x, y) => { if (gateOpen(w, gateTown(x, y))) return true; for (const k of [w.ppos || {}, ...walkers.values()]) if (!k.inside && Math.abs(k.x - x - 0.5) < 0.6 && Math.abs(k.y - y - 0.5) < 1) return true; return false; };
  /** 닫힌 문도 여닫으며 지나간다: 가축 돌보기를 하는 동안과, 우리 안에서 나올 때 (열어 두지 않으니 가축이 나가지 않는다) */
  const penPass = (w, town) => { const P = MAP.pens && MAP.pens[town], ws = w.player && ext(w).ws; return !!P && !!w.ppos && ((!!ws && ws.wid === "tend_pen" && !!ws.h && ws.h.town === town) || inPenRect(P, w.ppos.x, w.ppos.y)); };
  function toggleGate(w, town) {
    const e = ext(w); e.penGate = e.penGate || {}; e.penGate[town] = !e.penGate[town];
    const P = MAP.pens[town];
    if (!e.penGate[town] && w.ppos && Math.floor(w.ppos.x) === P.gx && Math.floor(w.ppos.y) === P.gy) w.ppos = { x: P.gx + 0.5, y: P.gy - 0.5 };   // 문간에 선 채로 닫으면 문 밖으로 비켜선다
    return e.penGate[town] ? "우리 문을 열었다." : "우리 문을 닫았다.";
  }
  // ================================================================ 건물 안
  /* 문으로 걸어 들어가면 지붕이 사라지고 안이 보인다. 맨 윗줄은 뒷벽, 가구 자리는 막혀 있다. */
  const ENTER = new Set(["tavern", "forge", "temple", "guild", "market", "inn", "tower", "tailor"]);
  const FURN = {
    inn: [[0, 1, "bed"], [3, 1, "chest"]],
    tavern: [[0, 1, "barrel"], [1, 1, "counter"], [2, 1, "counter"], [6, 1, "barrel"], [1, 3, "table"], [5, 3, "table"], [0, 3, "stool", -0.06], [2, 3, "stool", 0.06], [4, 3, "stool", -0.06], [6, 3, "stool", 0.06]],
    forge: [[0, 1, "furnace"], [1, 1, "hold"], [2, 1, "quench"], [3, 1, "workbench"], [4, 1, "hold"], [3, 2, "anvil"], [0, 3, "crate"]],   /* hold: 옆 칸의 두 칸짜리 가구가 차지한 자리 (걸을 수 없다) */
    temple: [[2, 1, "altar"], [3, 1, "altar"], [1, 3, "bench"], [4, 3, "bench"], [1, 4, "bench"], [4, 4, "bench"]],
    guild: [[1, 2, "desk"], [2, 2, "desk"], [5, 1, "rack"]],
    market: [[1, 1, "counter"], [2, 1, "counter"], [4, 1, "crate_veg"], [5, 1, "crate"], [0, 2, "barrel"]],
    house: [[0, 1, "bed"], [3, 1, "chest"], [3, 2, "stool", -0.2], [3, 2, "stool", 0.2], [3, 2, "table"]],   /* 걸상은 탁자 밑에 밀어 둔다 */
    tower: [[0, 1, "staffrack"], [1, 1, "desk"], [3, 1, "stairs_up"]],
    tailor: [[0, 1, "loom"], [1, 1, "dress"], [2, 1, "dress"], [3, 1, "mirror"], [0, 2, "sewtable"], [3, 2, "clothrack"]],   /* 재봉 가게: 베틀 · 마네킹 둘 · 거울 · 재봉 탁자 · 옷걸이 */
  };
  /* 층: FLOORS[건물 종류] = [층마다 { name, furn }]. 0층의 가구는 FURN이다. 같은 자리(건물 칸) 위에 층마다 다른 가구를 그린다.
   * 계단 칸(stairs_up·stairs_down)을 디디면 위·아래층의 같은 칸에 선다. 그래서 위층의 내려가는 계단은 아래층 올라가는 계단과 같은 칸에 둔다.
   * 플레이어의 층은 w.ppos.f(0이면 없음), 주민은 걷는 이(walker)의 k.f. 위층에서는 문으로 나갈 수 없다. 나중에 집도 층을 더할 수 있다. */
  const FLOORS = {
    tower: [
      { name: "연구실" },
      { name: "서고", furn: [[0, 1, "shelf"], [1, 1, "shelf"], [3, 1, "stairs_down"], [0, 3, "stairs_up"], [3, 3, "desk"]] },
      { name: "꼭대기 방", furn: [[0, 1, "bed"], [3, 1, "altar"], [0, 3, "stairs_down"], [3, 3, "chest"]] },
    ],
  };
  const floorsOf = (bd) => (bd && FLOORS[bd.kind]) || null;
  const STAIRS = { stairs_up: 1, stairs_down: -1 };
  /** 플레이어가 지금 이 건물의 몇 층에 있나 (건물 밖이거나 다른 건물이면 0) */
  function floorOf(w, bd) {
    const here = insideBuilding(w);
    if (!here || (bd && here.id !== bd.id)) return 0;
    const F = floorsOf(here), f = (w.ppos && w.ppos.f) || 0;
    return F ? Math.max(0, Math.min(F.length - 1, f)) : 0;
  }
  /** 이 층에서 dir(1 위, -1 아래)으로 가는 계단 칸 [rx, ry] */
  function stairsOn(bd, f, dir) {
    const F = floorsOf(bd); if (!F || !F[f]) return null;
    const list = f === 0 ? FURN[bd.kind] || [] : F[f].furn || [];
    const s = list.find(([, , type]) => STAIRS[type] === dir);
    return s ? [s[0], s[1]] : null;
  }
  const floorName = (bd, f) => { const F = floorsOf(bd); return F && F[f] ? F[f].name : ""; };
  // ================================================================ 초대
  /* 주민 집은 잠겨 있다. 초대(미션 type "visit": to, town, hid, day, from~until 시)가 있는 동안만 들어갈 수 있다. */
  function inviteAt(w, bd) {
    if (!bd || bd.kind !== "house" || !w || !w.ext) return null;
    const h = hour(w);
    return (w.ext.missions || []).find((m) => !m.done && m.type === "visit" && m.town === bd.town && m.hid === bd.hid && m.day === w.day && h >= m.start && h < m.until) || null;
  }
  const hostSpot = (bd) => [bd.x + 1, bd.y + 1];
  /** 초대가 끝났는데 남의 집 안에 있으면 문밖으로 배웅받는다. 지나간 초대는 정리한다 */
  function seeOut(w) {
    const e = ext(w), h = hour(w);
    for (const m of e.missions || []) if (!m.done && m.type === "visit" && (m.day < w.day || h >= m.until)) {
      m.done = true; if (!m.visited && w.npcs[m.to]) adjust(w.npcs[m.to], w.player.id, -4); // 기다렸는데 오지 않았다
    }
    const bd = insideBuilding(w);
    if (bd && bd.kind === "house" && breakinAt(w, bd)) return;
    if (e.breakin && absMin(w) >= e.breakin.until) e.breakin = null;
    if (bd && bd.kind === "house" && !inviteAt(w, bd)) {
      w.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 0.6 };
      const host = homeIn(w, bd)[0], k = host && walkers.get(host.id); if (k) { k.inside = false; k.x = bd.x + bd.w / 2; k.y = bd.door[1] + 0.05; k.goal = null; k.path = []; speak(host, "벌써 시간이 이렇게 됐네요. 조심히 가요!"); }
    } else if (bd && bd.kind === "house" && inviteAt(w, bd)) {
      const m = inviteAt(w, bd);
      if (!m.visited) { m.visited = m.quiet = true; if (root.Story) root.Story.guideBack(w, m); const host = w.npcs[m.to]; adjust(host, w.player.id, 4);
        { const k = walkers.get(host.id); if (k && !host.trip && !(k.inside && k.bd === bd.id) && dist(k.x, k.y, bd.door[0] + 0.5, bd.door[1]) > 3) { k.inside = false; k.x = bd.door[0] + 0.5; k.y = bd.door[1] + 1.2; k.goal = null; k.path = []; } }   /* 아직 밖에 있던 주인은 문으로 뒤따라 들어온다 */
        w.record("visit", `${jo(w.player.name, "이/가")} ${host.name}의 집에 초대받아 놀러 갔다`, { actor: w.player.id, target: host.id, town: bd.town, imp: 2, sent: 2, wr: 0.2 });
        speak(host, "어서 와요, 들어와요!"); }
    }
  }
  const entryOf = (bd) => [bd.door[0], bd.y + bd.h - 1];
  const isEntry = (bd, x, y) => { const [ex, ey] = entryOf(bd); return y === ey && (x === ex || (bd.w % 2 === 0 && x === ex - 1)); };
  /** 벽: 건물 안과 밖은 문(문간 ↔ 문 앞)으로만 오갈 수 있다 */
  function crossOK(ax, ay, bx, by) {
    if (!MAP.inb(ax, ay) || !MAP.inb(bx, by)) return true;
    const sa = MAP.solid[MAP.I(ax, ay)], sb = MAP.solid[MAP.I(bx, by)];
    if (sa === sb) return true;
    const pair = (s, ix, iy, ox, oy) => {
      if (s < 0) return false;
      const bd = MAP.buildings[s], [ex, ey] = entryOf(bd);
      const xOk = (x) => x === ex || (bd.w % 2 === 0 && x === ex - 1);
      return iy === ey && oy === bd.door[1] && xOk(ix) && xOk(ox);
    };
    if (sa >= 0 && sb >= 0) return false; // 건물에서 건물로 바로 넘어갈 수 없다
    return pair(sa, ax, ay, bx, by) || pair(sb, bx, by, ax, ay);
  }
  /** 이 건물 안에 놓인 것들: 원래 가구 + (내 집이면) 내가 놓은 가구 */
  function furnitureIn(w, bd, f) {
    if (f === undefined) f = w ? floorOf(w, bd) : 0; // 층을 말하지 않으면 플레이어가 서 있는 층
    const F = floorsOf(bd), list = f > 0 && F && F[f] ? F[f].furn || [] : FURN[bd.kind] || [];
    const base = list.filter(([rx, ry]) => f > 0 || !isEntry(bd, bd.x + rx, bd.y + ry)).map(([rx, ry, type, ox]) => ({ rx, ry, type, ox: ox || 0, block: !STAIRS[type] && type !== "stool", stairs: STAIRS[type] || 0 }));
    if (f > 0) return base; // 내가 놓은 가구는 아직 1층에만
    if (bd.kind === "tailor" && w && w.land && w.land.racks) { const rk = w.land.racks[bd.town] || 6; if (rk >= 9) base.push({ rx: 0, ry: 3, type: "clothrack", block: true, stairs: 0 }); if (rk >= 12) base.push({ rx: 3, ry: 3, type: "clothrack", block: true, stairs: 0 }); }   /* 늘린 걸이 */
    const mine = w && w.ext && w.ext.furn && w.ext.furn[furnKey(bd)] ? w.ext.furn[furnKey(bd)].map((f) => ({ rx: f.rx, ry: f.ry, type: ITEMS[f.id] ? ITEMS[f.id].furniture : "crate", item: f.id, block: !(ITEMS[f.id] && ITEMS[f.id].walk) })) : [];
    return [...base, ...mine];
  }
  const canEnter = (w, bd) => !shutBd(w, bd) && (ENTER.has(bd.kind) || !!inviteAt(w, bd) || !!breakinAt(w, bd));
  // ================================================================ 침입과 도둑질
  function breakinAt(w, bd) { const b = w && w.ext && w.ext.breakin; return b && bd && b.bd === bd.id && absMin(w) < b.until ? b : null; }
  const residentsOf = (w, bd) => { const id = A.houseId(bd.town, bd.hid); return w.alive().filter((n) => n.house === id && n.controller !== "player" && !n.at_war && n.jail === 0); };
  /** 지금 그 집 안에 있는 식구들, 그 가운데 자는 사람. 깨어 있는 사람이 있으면 들키기 쉽다 */
  const homeIn = (w, bd) => residentsOf(w, bd).filter((n) => { const k = walkers.get(n.id); return k ? k.inside && k.x >= bd.x && k.x < bd.x + bd.w && k.y >= bd.y && k.y < bd.y + bd.h : A.asleep(w, n); });
  const sleepersIn = (w, bd) => homeIn(w, bd).filter((n) => A.asleep(w, n));
  /** 거리에서 나를 보는 사람들 */
  const streetEyes = (w) => [...walkers.entries()].filter(([, k]) => !k.inside && w.ppos && dist(k.x, k.y, w.ppos.x, w.ppos.y) < 8).map(([id]) => w.npcs[id]).filter((n) => n && n.alive);
  /** 밤에 불이 켜진 건물인가: 집은 깨어 있는 식구가 있으면, 주점은 요리사가 있는 동안, 일터는 밤 열 시까지나 누가 일하는 동안. 한 시간마다 다시 본다 */
  const litMemo = new Map(); let litKey = "";
  function litBd(w, bd) {
    const key = `${w.seed}:${w.day}:${Math.floor(w.clock / 20)}`; if (key !== litKey) { litKey = key; litMemo.clear(); }
    let v = litMemo.get(bd.id); if (v !== undefined) return v;
    const p = w.player, late = hour(w) >= 22;
    if (bd.kind === "house") { const L = residentsOf(w, bd).filter((n) => !n.trip && !n.away); v = L.some((n) => !A.asleep(w, n)) || !late && L.length > 0 || !!(p && w.ppos && inBd(w, bd)); }
    else if (bd.kind === "tavern") v = !late || A.tavernUp(w, bd.town);
    else if (["market", "forge", "guild", "temple", "tailor"].includes(bd.kind)) v = !late || w.residents(bd.town, true).some((n) => n.life && n.life.day === w.day && n.life.act === "work" && (JOBS[n.job] || {}).workplace === bd.kind && !(n.job === "guard" && A.nightWatch(w, n)));
    else v = true;
    litMemo.set(bd.id, v); return v;
  }
  const inBd = (w, bd) => w.ppos.x >= bd.x && w.ppos.x < bd.x + bd.w && w.ppos.y >= bd.y && w.ppos.y < bd.y + bd.h;
  function breakIn(w, bd) {
    const p = w.player, e = ext(w);
    const eyes = streetEyes(w).filter(() => w.rng.next() < 0.6);
    spend(w, 10, 3);
    if (eyes.length) { crime(w, "trespass", residentsOf(w, bd)[0] || null, 1, `${jo(p.name, "이/가")} 남의 집 자물쇠를 따려다 ${eyes[0].name}에게 들켰다`); return "누군가 보고 있었다! 소리를 지른다."; }
    if (w.rng.next() > 0.65 + (isNight(w) ? 0.1 : 0)) return "자물쇠가 꿈쩍도 하지 않는다. 다시 해 볼까.";
    e.breakin = { bd: bd.id, until: absMin(w) + 90, looted: false };
    const [ex, ey] = entryOf(bd); w.ppos = { x: ex + 0.5, y: ey - 0.4 };
    return homeIn(w, bd).some((n) => !A.asleep(w, n)) ? "딸깍. 문이 열렸다… 안에 불빛이 새어 나온다. 누가 깨어 있다." : sleepersIn(w, bd).length ? "딸깍. 문이 열렸다… 안에서 누군가 자는 숨소리가 들린다." : "딸깍. 문이 열렸다. 집 안은 비어 있다.";
  }
  /** 침입한 집에서 무언가 하면, 자던 식구가 깰 수 있다 */
  function wakeCheck(w, bd, chance) {
    const p = w.player, s = homeIn(w, bd).find((n) => w.rng.next() < (A.asleep(w, n) ? chance : chance + 0.45)), dozing = s && A.asleep(w, s);
    if (!s) return null;
    ext(w).breakin = null;
    adjust(s, p.id, -40);
    const k = walkers.get(s.id); if (k) { k.say = "도둑이야!"; k.sayT = 3; }
    crime(w, "burglary", s, 2, `${jo(p.name, "이/가")} ${s.name}의 집에 몰래 들어왔다가 들켰다`);
    w.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 0.6 };
    return `${jo(s.name, "이/가")} ${dozing ? "눈을 떴다!" : "돌아보았다!"} "도둑이야!" 허겁지겁 도망쳐 나왔다.`;
  }
  function rummage(w, bd) {
    const p = w.player, e = ext(w), b = e.breakin;
    spend(w, 20, 3);
    const woke = wakeCheck(w, bd, 0.3); if (woke) return woke;
    if (b.looted) return "더 뒤질 곳이 없다.";
    b.looted = true;
    const res = residentsOf(w, bd), v = maxBy(res, (n) => n.gold);
    if (!v || v.gold < 2) { if (w.rng.next() < 0.5) { give(w, "bread", 1, "남의 집 서랍"); return "서랍에는 먹다 남은 빵 한 조각뿐이었다."; } return "가난한 집이다. 가져갈 게 없었다."; }
    const amt = Math.max(1, Math.round(Math.min(v.gold * 0.3, 40)));
    v.gold -= amt; p.gold += amt;
    if (w.rng.next() < 0.25) give(w, w.rng.choice(["old_coin", "bread", "potion"]), 1, "남의 집 서랍");
    w.record("theft_unknown", `누군가 ${v.name}의 집에 몰래 들어와 금화 ${amt}닢을 훔쳐 갔다`, { target: v.id, town: bd.town, imp: 3, wr: 0.5, secret: p.id });
    return `서랍 깊숙한 곳에서 금화 ${amt}닢을 찾아 챙겼다.`;
  }
  function insideBuilding(w) {
    if (!w || !w.ppos) return null;
    const x = Math.floor(w.ppos.x), y = Math.floor(w.ppos.y);
    if (!MAP.inb(x, y)) return null;
    const id = MAP.solid[MAP.I(x, y)];
    if (id < 0) return null;
    const bd = MAP.buildings[id];
    return roofOf(w) === bd.id ? null : bd; // 지붕 뒤에 선 것은 밖이다
  }
  function interiorWalkable(w, bd, x, y, thinOK = false) {
    if (!canEnter(w, bd) || y <= bd.y) return false;
    const rx = x - bd.x, ry = y - bd.y;
    if (furnitureIn(w, bd).some((f) => f.block && f.rx === rx && f.ry === ry && !(thinOK && FURN_FOOT[f.type]))) return false;
    if (isEntry(bd, x, y)) return true; // 문간은 누구나 디딜 수 있다
    if (bd.kind === "house") return true;   // 초대받은 집: 집주인도 손님도 안을 걸어 다닌다
    const cur = insideBuilding(w);
    return !!cur && cur.id === bd.id;
  }
  /** 빌리는 밭 자리: 그 칸이 든 밭 { town, slot, ... }. rim이면 울타리 칸까지 */
  function plotAt(x, y, rim) {
    const d = rim ? 1 : 0;
    for (const [town, list] of Object.entries(MAP.plots || {})) for (const pl of list) if (x >= pl.x0 - d && x <= pl.x1 + d && y >= pl.y0 - d && y <= pl.y1 + d) return { town, ...pl };
    return null;
  }
  function townAt(x, y) {
    for (const [id, [cx, cy]] of Object.entries(TOWN_POS))
      if (x >= cx + TOWN_BOX.x0 - 1 && x <= cx + TOWN_BOX.x1 + 2 && y >= cy + TOWN_BOX.y0 - 1 && y <= cy + TOWN_BOX.y1 + 2) return id;
    { const pl = plotAt(x, y, true); if (pl) return pl.town; }   // 빌리는 밭 자리(울타리까지)도 그 마을 땅이다
    // 울타리 밖으로 넓힌 마을: 새로 지은 집과 그 앞마당까지 그 마을이다
    for (const b of MAP.buildings) if (b.hid >= 9 && x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 2 && y <= b.y + b.h + 3) return b.town;
    for (const P of Object.values(MAP.pens || {})) if (x >= P.x0 - 2 && x <= P.x1 + 3 && y >= P.y0 - 2 && y <= P.y1 + 3) return P.town;   /* 내 우리(@마을:밭)도 그 마을 땅 */   // 공동 우리와 그 둘레도 그 마을이다 (docs/RANCH.md 4)
    return null;
  }
  const placeOf = (town, kind) => MAP.places.find((p) => p.town === town && p.kind === kind);
  /** folk: 주민은 닫힌 우리 문도 여닫고 지나간다 (목동이 우리에 갇히거나 못 들어가던 것) */
  function findPath(w, sx, sy, tx, ty, limit = 9000, folk = false) {
    const rf = w.ppos && sx === w.ppos.x && sy === w.ppos.y ? roofOf(w) : null, rb = rf !== null && MAP.buildings[rf], RD = rb ? roofDepth(rb) : 0;   /* 지붕 뒤에 선 나: 그 줄을 따라 밖으로 나간다 (예전엔 건물 안으로 여겨 길이 없었다) */
    const behind = (x, y) => !!rb && MAP.solid[MAP.I(x, y)] === rf && y - rb.y + 1 <= RD;
    sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
    if (!walkable(w, tx, ty)) {
      let best = null, bd = 1e9;
      for (let r = 1; r <= 2 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
        if (walkable(w, tx + dx, ty + dy)) { const d = dist(sx, sy, tx + dx, ty + dy) + Math.hypot(dx, dy) * 3; if (d < bd) { bd = d; best = [tx + dx, ty + dy]; } }
      if (!best) return null;
      [tx, ty] = best;
    }
    const start = MAP.I(sx, sy), goal = MAP.I(tx, ty);
    if (start === goal) return [];
    const prev = new Map([[start, start]]), q = [start];
    for (let i = 0; i < q.length && q.length < limit; i++) {
      const c = q[i];
      if (c === goal) break;
      const cx = c % MW, cy = (c / MW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy, ni = ny * MW + nx;
        if (prev.has(ni)) continue;
        if (rb && MAP.inb(nx, ny) && MAP.solid[c] === rf && (c === start || behind(cx, cy))) { if (!(behind(nx, ny) || (MAP.solid[ni] < 0 && walkable(w, nx, ny)))) continue; }
        else if (!(walkable(w, nx, ny) || (folk && MAP.obj[ni] === O.GATE && (folk === true || folk(nx, ny)))) || !crossOK(cx, cy, nx, ny)) continue;
        prev.set(ni, c); q.push(ni);
      }
    }
    if (!prev.has(goal)) return null;
    const path = [];
    for (let c = goal; c !== start; c = prev.get(c)) path.push([c % MW + 0.5, ((c / MW) | 0) + 0.5]);
    return path.reverse();
  }

  // ================================================================ 아이템
  const ITEMS = {
    hand: { name: "맨손", tool: true, hint: "줍기·수확·말 걸기" },
    hoe: { name: "괭이", tool: true, act: "till", price: 20, sell: 12, hint: "밭을 간다" },
    can: { name: "물뿌리개", tool: true, act: "water", price: 15, sell: 5, hint: "작물에 물을 준다" },
    axe: { name: "쇠도끼", tool: true, act: "chop", yield: 3, price: 25, sell: 15, hint: "나무를 벤다 (나무 3)" },
    dagger: { name: "단검", tool: true, weapon: 2, price: 20, sell: 6, hint: "가벼운 근접 무기" },
    sword: { name: "강철 검", tool: true, weapon: 4, price: 90, sell: 30, hint: "강한 근접 무기" },
    skill: { name: "직업 기술", tool: true },
    seed_turnip: { name: "순무 씨앗", seed: "turnip", price: 2 }, seed_potato: { name: "감자 씨앗", seed: "potato", price: 3 },
    seed_wheat: { name: "밀 씨앗", seed: "wheat", price: 2 }, seed_berry: { name: "딸기 씨앗", seed: "strawberry", price: 5 },
    seed_pumpkin: { name: "호박 씨앗", seed: "pumpkin", price: 6 },
    turnip: { name: "순무", food: 2, energy: 6, sell: 6 }, potato: { name: "감자", food: 3, energy: 8, sell: 9 }, wheat: { name: "밀", sell: 5 },
    strawberry: { name: "딸기", food: 1, energy: 12, sell: 14 }, pumpkin: { name: "호박", food: 4, energy: 12, sell: 24 },
    apple: { name: "사과", food: 2, energy: 8, sell: 4 }, berry: { name: "산딸기", food: 1, energy: 6, sell: 3 },
    mushroom: { name: "버섯", food: 2, energy: 5, sell: 5 }, herb: { name: "약초", sell: 6 }, flower: { name: "들꽃", sell: 2 },
    meat: { name: "고기", food: 3, energy: 6, sell: 8 }, hide: { name: "가죽", sell: 12 },
    rope: { name: "밧줄", tool: true, price: 6, sell: 2, hint: "달아난 가축에게 목줄을 건다" },
    rod: { name: "낚싯대", tool: true, act: "fish", price: 9, sell: 3, hint: "물가에서 낚시할 때 쓴다" },
    egg: { name: "달걀", food: 1, energy: 5, sell: 3 }, milk: { name: "우유", food: 1, energy: 10, sell: 5 }, wool: { name: "양털", sell: 8 },
    yarn: { name: "털실", sell: 20, hint: "털옷 · 털모자를 만드는 재료" }, fried_egg: { name: "달걀부침", food: 2, energy: 14, sell: 6 }, cheese: { name: "치즈", food: 2, energy: 18, sell: 16 },
    milk_stew: { name: "우유 스튜", food: 4, energy: 26, sell: 12 }, egg_bread: { name: "달걀빵", food: 4, energy: 20, sell: 7 }, wood: { name: "나무", sell: 3 },
    bread: { name: "빵", food: 4, energy: 15, price: 5, sell: 3 }, meal: { name: "고기 스튜", food: 5, energy: 30, sell: 10 },
    potion: { name: "치유 물약", heal: 5, price: 15, sell: 8 },
  };
  Object.assign(ITEMS, A.CONTENT.items); // 콘텐츠 팩의 아이템
  /** 세계에서 생긴 물건(gen)을 아이템 표에 맞춘다: 이전 세계의 것은 빼고 지금 세계의 것을 넣는다 (engine applyDefs가 부른다) */
  function syncGenItems() { for (const k of Object.keys(ITEMS)) if (ITEMS[k].gen) delete ITEMS[k]; for (const [k, v] of Object.entries(A.CONTENT.items)) if (v.gen) ITEMS[k] = v; }
  const CROPS = {
    turnip: { name: "순무", days: 4, seasons: ["봄", "가을"], item: "turnip", y: [1, 2] },
    potato: { name: "감자", days: 6, seasons: ["봄", "여름"], item: "potato", y: [1, 3] },
    wheat: { name: "밀", days: 7, seasons: ["봄", "여름", "가을"], item: "wheat", y: [2, 3] },
    strawberry: { name: "딸기", days: 8, seasons: ["봄", "여름"], item: "strawberry", y: [2, 3], regrow: 3 },
    pumpkin: { name: "호박", days: 10, seasons: ["가을"], item: "pumpkin", y: [1, 1] },
  };
  const SEED_OF = { turnip: "seed_turnip", potato: "seed_potato", wheat: "seed_wheat", strawberry: "seed_berry", pumpkin: "seed_pumpkin" };
  /** 직업 기술은 직업 정의(engine.js·content.js)의 skill에서 온다. 정의가 없으면 기본 기술. */
  const SKILL = new Proxy({}, { get: (_, id) => (JOBS[id] && JOBS[id].skill) || { name: "성실함", hint: "마음을 다잡아 기력을 조금 회복한다" } });
  // ================================================================ 플레이어 상태
  /* ext(w): 플레이어로 사는 동안의 상태를 읽고 쓰는 창구. 값은 실제로 세 곳에 나뉘어 산다 (Asteria.extStore 표):
   *   w.land(세계에 남는 흔적) · w.session(화면) · 지금 조종하는 인물의 n.ext(소지품·도감·미션·수배·집…)
   * 그래서 다시 태어나거나 다른 사람으로 살면, 이전 인물의 것은 그 인물에게 남는다. */
  const charDefaults = () => ({ inv: {}, hot: [], sel: 0, missions: [], msSeq: 0, wanted: { town: null, level: 0, lastSeen: 0 }, trackUntil: 0, dates: [], log: [] });
  function extOf(n) { if (!n.ext) n.ext = charDefaults(); return n.ext; }
  /* 옷장: 재단사가 지어 준 옷처럼 이 세계에서 얻은 옷 (docs/UI_CHARACTER.md 6-3). 세계 저장(ext)에 들어 있어 다른 세계의 생김새 화면에는 나오지 않는다.
   * bound: "world"가 지금의 규칙이다. 나중에 세계 밖으로 가져가는 옷(계정 옷장)을 만들면 bound만 바꿔 같은 자리에 둔다 */
  function closetOf(w) { const e = ext(w); if (!e.closet) e.closet = []; return e.closet; }
  function grantOutfit(w, slot, id, how) {
    if (!A.wardrobeHas(slot, id)) return false;
    const c = closetOf(w); if (c.some((x) => x.slot === slot && x.id === id)) return false;
    c.push({ slot, id, how: how || "", day: w.day, bound: "world" }); return true;
  }
  const closetIds = (w) => closetOf(w).map((x) => x.id);

  /* 옷 도안 (docs/TAILOR.md): 이 세계의 도안 목록 ext.designs (세계에 묶임). 도안 = 흰 옷 틀(base)의 앞(f)·뒤(b) 판.
   * 판 글자 '.'는 칠하지 않은 흰 천, 그 밖은 cols의 36진 번호. 판 크기는 그림 조각의 칠하는 칸 묶음 (art/person32.js partBand) */
  const DESIGN_SIZE = { shirt: { f: [20, 13], b: [20, 15] }, tunic: { f: [20, 23], b: [20, 25] }, robe: { f: [22, 26], b: [22, 27] }, skirt: { f: [16, 17], b: [16, 17] },
    vest: { f: [12, 12], b: [15, 13] }, apron: { f: [14, 22], b: [14, 14] }, overalls: { f: [11, 13], b: [15, 13] } };
  const DESIGN_SLOT = { shirt: "top", tunic: "top", robe: "top", skirt: "bottom", vest: "over", apron: "over", overalls: "over" };
  const DESIGN_BASE_NAME = { shirt: "셔츠", tunic: "튜닉", robe: "로브", skirt: "치마", vest: "조끼", apron: "앞치마", overalls: "멜빵" };
  const PATTERNS = { plain: "민무늬", stripe: "줄무늬", check: "체크", dots: "물방울", flower: "꽃무늬", star: "별무늬" };
  const designsOf = (w) => { const e = ext(w); if (!e.designs) e.designs = []; return e.designs; };
  let curW = null, previewD = null;   /* 지금 세계 (그림이 도안 번호로 찾는다) · 의뢰서의 입혀 보기 (번호 -1) */
  const designOf = (id, w = curW) => (id === -1 ? previewD : id && w ? designsOf(w).find((d) => d.id === id) || null : null);
  /** 도안에서 가장 많이 쓴 색 (멀리 보이는 16px 인물의 옷 색) */
  function designMain(d) {
    if (d._main) return d._main;
    const cnt = {}; for (const ch of d.f || "") cnt[ch] = (cnt[ch] || 0) + 1;
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    return (d._main = !top || top === "." ? "#f4f0e6" : d.cols[parseInt(top, 36)] || "#f4f0e6");
  }
  /** 무늬 판: 재봉사마다(seed) 무늬 자리가 조금씩 다르다. 0 바탕 · 1 무늬 · 2 꽃술 */
  function patternGrid(pat, W, H, seed) {
    const o = seed % 3, out = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let c = "0";
      if (pat === "stripe") c = (j + o) % 3 === 0 ? "1" : "0";
      else if (pat === "check") c = (((i + o) >> 1) + (j >> 1)) % 2 ? "1" : "0";
      else if (pat === "dots") { const a = (i + o) % 4, b = j % 4; c = (a === 1 && b === 1) || (a === 3 && b === 3) ? "1" : "0"; }
      else if (pat === "flower") { const a = (i + o) % 6, b = (j + (Math.floor((i + o) / 6) % 2) * 3) % 6; c = a === 2 && b === 2 ? "2" : [[2, 1], [1, 2], [3, 2], [2, 3]].some(([u, v]) => u === a && v === b) ? "1" : "0"; }
      else if (pat === "star") { const a = (i + o) % 7, b = (j + (Math.floor((i + o) / 7) % 2) * 3) % 6; c = [[3, 1], [2, 2], [3, 2], [4, 2], [3, 3]].some(([u, v]) => u === a && v === b) ? "1" : "0"; }
      out.push(c);
    }
    return out.join("");
  }
  /** 무늬 도안을 짓는다 (재봉사의 의뢰 · 견본). save가 거짓이면 목록에 넣지 않는다 (입혀 보기) */
  function makeDesign(w, { base, pat, c1, c2, name, by, seed = 1 }, save = true) {
    const S = DESIGN_SIZE[base]; if (!S || !PATTERNS[pat]) return null;
    const d = { id: save ? designsOf(w).reduce((m, x) => Math.max(m, x.id), 0) + 1 : -1, base, slot: DESIGN_SLOT[base], name: name || `${pat === "plain" ? "" : PATTERNS[pat] + " "}${DESIGN_BASE_NAME[base]}`.trim(),
      cols: [c1, c2, "#e0c060"], f: patternGrid(pat, S.f[0], S.f[1], seed), fw: S.f[0], fh: S.f[1], b: patternGrid(pat, S.b[0], S.b[1], seed + 1), bw: S.b[0], bh: S.b[1], by: by || "", day: w.day, v: 1 };
    if (save) designsOf(w).push(d); else { d.v = ((previewD && previewD.v) || 0) + 1; previewD = d; }
    return d;
  }
  const tailorOf = (w, town) => w.alive().find((n) => n.town === town && n.job === "tailor") || null;
  /** 솜씨(별 1~3)와 값: 솜씨 좋은 재봉사일수록 비싸다 */
  const tailorStars = (n) => 1 + (n.id % 3);
  const tailorPrice = (n) => Math.max(15 + tailorStars(n) * 10, n.fine ? A.fineAsk(n) : 0);   /* 이름을 건 재봉사는 제가 부르는 값 (docs/ECONOMY.md 17) */
  const ordersOf = (w) => { const e = ext(w); if (!e.orders) e.orders = []; return e.orders; };
  /** 제작 의뢰: 틀 · 무늬 · 바탕 색 · 무늬 색을 고르고 돈을 내면 이틀 뒤에 찾는다 */
  function orderOutfit(w, town, spec) {
    const p = w.player, t = tailorOf(w, town);
    if (!t) return { text: "이 마을엔 재봉사가 없다." };
    if (ordersOf(w).some((o) => o.town === town)) return { text: "주문한 옷을 먼저 찾아야 한다." };
    const price = tailorPrice(t); if (p.gold < price) return { text: `금화 ${price}닢이 필요하다.` };
    if (spec.wool && !has(w, "yarn", 2)) return { text: "털실 2가 필요하다." };   // 털옷 (docs/RANCH.md 6 · 7-1)
    const d = makeDesign(w, { ...spec, by: t.name, seed: t.id, name: spec.wool ? "털 " + DESIGN_BASE_NAME[spec.base] : undefined }); if (!d) return { text: "만들 수 없는 옷이다." };
    if (spec.wool) { take(w, "yarn", 2); d.wool = true; }
    d.pending = true; p.gold -= price; t.gold = (t.gold || 0) + price;
    ordersOf(w).push({ did: d.id, town, ready: w.day + 2, tid: t.id });
    return { ok: true, text: `${t.name}에게 ${jo(d.name, "을/를")} 주문했다. 이틀 뒤에 완성된다.` };
  }
  /** 새 옷을 입는다: 그때의 형편이 옷에 남는다 (주민의 wearDay와 같다) */
  function newClothes(p) { p.wear = 0; p.dress = A.dressBy(p); }
  /** 맞춘 옷 찾기: 다 됐으면 옷장에 넣고 그 도안을 돌려준다 */
  function pickupOutfit(w, town) {
    const o = ordersOf(w).find((x) => x.town === town && w.day >= x.ready); if (!o) return null;
    ext(w).orders = ordersOf(w).filter((x) => x !== o);
    const d = designOf(o.did, w); if (!d) return null;
    delete d.pending; closetOf(w).push({ slot: d.slot, id: "d:" + d.id, how: "재봉사 " + d.by, day: w.day, bound: "world" });
    newClothes(w.player);   // 025: 새로 지은 옷을 입는다 (옷장 도안은 닳지 않고 입은 한 벌이 닳는다)
    return d;
  }
  /** 옷장의 도안 (내가 가진 것) */
  const myDesigns = (w) => closetOf(w).filter((x) => typeof x.id === "string" && x.id.startsWith("d:")).map((x) => designOf(+x.id.slice(2), w)).filter(Boolean);
  /** 도안 입기 · 벗기: 그 자리의 옷 모양을 틀로 바꾸고, 벗으면 전에 입던 모양으로 */
  function wearDesign(w, id) {
    const p = w.player, d = designOf(id, w); if (!p || !d) return false;
    const lk = p.look || (p.look = {}); lk.dz = lk.dz || {}; lk.dzPrev = lk.dzPrev || {};
    if (!lk.dz[d.slot]) lk.dzPrev[d.slot] = lk[d.slot] === undefined ? null : lk[d.slot];
    lk.dz[d.slot] = d.id; lk[d.slot] = d.base; if (d.base === "robe") lk.bottom = lk.bottom || "pants";
    return true;
  }
  /* ---- 추위 (docs/RANCH.md 7-1): 겨울에 밖에 있으면 기력이 더 든다. 털옷(털실로 지은 도안)이나 털모자를 입으면 막는다 */
  const isWarm = (w) => { const p = w.player, lk = (p && p.look) || {}; return Object.values(lk.dz || {}).some((id) => { const d = designOf(id, w); return d && d.wool; }) || (lk.hat === "beanie" && !!ext(w).woolHat); };
  const coldK = (w) => (w.season !== "겨울" || !w.player || insideBuilding(w) || isWarm(w) ? 1 : w.weather && w.weather.kind === "눈" ? 1.5 : 1.3);
  /** 털모자 맞추기: 털실 하나와 금화로, 그 자리에서 씌워 준다 */
  function woolHat(w, town) {
    const p = w.player, t = tailorOf(w, town), price = 8;
    if (!t) return { text: "이 마을엔 재봉사가 없다." };
    if (!has(w, "yarn", 1)) return { text: "털실 1이 필요하다." };
    if (p.gold < price) return { text: `금화 ${price}닢이 필요하다.` };
    take(w, "yarn", 1); p.gold -= price; t.gold = (t.gold || 0) + price;
    const lk = p.look || (p.look = {}); lk.hat = "beanie"; ext(w).woolHat = true; grantOutfit(w, "hat", "beanie", "재봉사 " + t.name);
    return { ok: true, text: `${jo(t.name, "이/가")} 털모자를 떠서 씌워 주었다.` };
  }
  /* 진열대 걸이 (docs/TAILOR.md 11): 처음 여섯. 목수에게 맡기면 아홉 · 열둘로 는다 (가게 안 옷걸이도 늘어난다) */
  const RACK_STEPS = { 6: { to: 9, gold: 60, wood: 6 }, 9: { to: 12, gold: 120, wood: 10 } };
  function rackWork(w) { const e = ext(w), o = e.rackOrder; if (!o || w.day < o.until) return null; e.racks = { ...(e.racks || {}), [o.town]: o.to }; e.rackOrder = null; return o; }
  const racksOf = (w, town) => { rackWork(w); return ((ext(w).racks || {})[town]) || 6; };
  /** 걸이를 맡길 목수: 이 마을에 있으면 그 사람, 없으면 가장 가까운 마을의 목수 */
  function rackBuilder(w, town) {
    const bs = w.alive().filter((n) => n.job === "builder" && n !== w.player); if (!bs.length) return null;
    const [cx, cy] = TOWN_POS[town] || [0, 0], d = (n) => (n.town === town ? -1 : Math.hypot(...((TOWN_POS[n.town] || [0, 0]).map((v, i) => v - [cx, cy][i]))));
    return bs.sort((a, b) => d(a) - d(b))[0];
  }
  function orderRacks(w, town) {
    const p = w.player, e = ext(w), st = RACK_STEPS[racksOf(w, town)];
    if (!st) return { text: "진열 칸을 더 늘릴 수 없다." };
    if (e.rackOrder) return { text: "이미 공사가 진행 중이다." };
    const b = rackBuilder(w, town); if (!b) return { text: "맡길 목수가 없다." };
    if (p.gold < st.gold) return { text: `금화 ${st.gold}닢이 필요하다.` };
    if (!has(w, "wood", st.wood)) return { text: `나무 ${st.wood}개가 필요하다.` };
    take(w, "wood", st.wood); p.gold -= st.gold; b.gold = (b.gold || 0) + st.gold;
    e.rackOrder = { town, to: st.to, until: w.day + 2, builder: b.id };
    return { ok: true, text: `${jo(b.name, "이/가")} 진열 칸을 ${st.to}개로 늘린다. 이틀 뒤에 끝난다.` };
  }
  /* ---- 재봉사 일 (docs/TAILOR.md 7): 도안 판은 재봉사만 연다. 주문 쪽지 · 진열대 */
  const DESIGN_PAL = ["#f4f0e6", "#c8c0a8", "#8a8f9a", "#3a3a42", "#7a3a3a", "#c04a4a", "#d0803a", "#e0c060", "#6f8f33", "#3a7a5a", "#3a6a8a", "#4a6aa8", "#6a4a8a", "#a05a8a", "#7a5230", "#5a3d28"];
  const COLOR_WORD = { 3: "검정", 5: "빨강", 6: "주황", 7: "노랑", 8: "초록", 10: "하늘색", 11: "파랑", 12: "보라", 14: "갈색" };
  const tjobOf = (w) => { const e = ext(w); if (!e.tjob) e.tjob = { orders: [], day: -1, shelf: [], shelfDay: w.day, earned: 0, seq: 0 }; return e.tjob; };
  const isTailor = (w) => !!(w.player && w.player.job === "tailor");
  /** 내가 그린 도안을 저장한다: 새것이면 번호를 주고 옷장에 넣는다. 고친 것이면 판 번호(v)를 올려 그림을 새로 그리게 한다 */
  function saveDesign(w, d) {
    if (!isTailor(w) || !d || !DESIGN_SIZE[d.base]) return null;
    const list = designsOf(w), old = d.id > 0 ? list.find((x) => x.id === d.id && x.mine) : null;
    const name = String(d.name || "").trim().slice(0, 12) || DESIGN_BASE_NAME[d.base];
    if (old) { Object.assign(old, { name, f: d.f, b: d.b, cols: d.cols.slice() }); old.v = (old.v || 1) + 1; delete old._main; return old; }
    const nd = { id: list.reduce((m, x) => Math.max(m, x.id), 0) + 1, base: d.base, slot: DESIGN_SLOT[d.base], name, cols: d.cols.slice(), f: d.f, fw: d.fw, fh: d.fh, b: d.b, bw: d.bw, bh: d.bh, by: w.player.name, mine: true, day: w.day, v: 1, sold: 0 };
    list.push(nd); closetOf(w).push({ slot: nd.slot, id: "d:" + nd.id, how: "직접 만든 도안", day: w.day, bound: "world" }); newClothes(w.player);
    return nd;
  }
  /** 빈 도안 (흰 천) */
  function blankDesign(base) { const S = DESIGN_SIZE[base]; return S ? { id: 0, base, slot: DESIGN_SLOT[base], name: "", cols: DESIGN_PAL.slice(), f: ".".repeat(S.f[0] * S.f[1]), fw: S.f[0], fh: S.f[1], b: ".".repeat(S.b[0] * S.b[1]), bw: S.b[0], bh: S.b[1], v: 1 } : null; }
  /** 도안의 앞 판에서 그 색이 차지하는 몫 (칠하지 않은 칸은 흰색으로 센다) */
  function colorShare(d, ci) { const g = d.f || ""; let n = 0; for (const ch of g) if ((ch === "." ? 0 : parseInt(ch, 36)) === ci) n++; return g.length ? n / g.length : 0; }
  /** 주문 쪽지: 하루에 한두 장, 많아야 셋. 조건은 틀과 한 가지 색이 얼마나 드나 */
  function tailorOrders(w) {
    const T = tjobOf(w), p = w.player;
    if (!isTailor(w)) return [];
    if (T.day !== w.day) {
      T.day = w.day;
      const ppl = w.alive().filter((n) => n.town === p.town && n !== p && A.isAdult(n) && A.needCash(w, n) >= 10);   /* 옷값을 낼 수 있는 사람 */
      const k = Math.min(3 - T.orders.length, 1 + (w.rng.next() < 0.5 ? 1 : 0));
      const WANT = [["skirt", "봄 축제에 입을 치마"], ["vest", "비 오는 날 조끼"], ["robe", "기도할 때 입을 로브"], ["shirt", "장날 입을 셔츠"], ["apron", "일할 때 두를 앞치마"], ["tunic", "나들이 튜닉"], ["overalls", "밭일 멜빵"]];
      for (let i = 0; i < k && ppl.length; i++) {
        const n = ppl[Math.floor(w.rng.next() * ppl.length)], [base, what] = WANT[Math.floor(w.rng.next() * WANT.length)], cis = Object.keys(COLOR_WORD).map(Number), ci = cis[Math.floor(w.rng.next() * cis.length)];
        T.orders.push({ id: ++T.seq, who: n.id, base, what, ci, share: 0.35, pay: Math.min(25 + Math.floor(w.rng.next() * 4) * 5, Math.floor(A.needCash(w, n))), day: w.day });
      }
    }
    T.orders = T.orders.filter((o) => w.npcs[o.who] && w.npcs[o.who].alive && w.day - o.day <= 5);   /* 닷새 지난 주문은 거둔다 */
    return T.orders;
  }
  const orderText = (o) => `${DESIGN_BASE_NAME[o.base]} · ${COLOR_WORD[o.ci]} 위주`;
  /** 주문에 도안을 낸다: 틀이 같고 그 색이 35% 넘으면 품삯. 손님은 그 옷을 입고 다닌다 */
  function fillOrder(w, oid, did) {
    const T = tjobOf(w), o = T.orders.find((x) => x.id === oid), d = designOf(did, w), n = o && w.npcs[o.who];
    if (!o || !d || !n) return { text: "주문이 없다." };
    if (d.base !== o.base) return { text: `${DESIGN_BASE_NAME[o.base]} 도안이 필요하다.` };
    const sh = colorShare(d, o.ci); if (sh < o.share) return { text: `${jo(COLOR_WORD[o.ci], "이/가")} 부족하다 (${Math.round(sh * 100)}%).` };
    const tip = sh >= 0.6 ? 10 : 0;
    T.orders = T.orders.filter((x) => x !== o);
    root.Story.owe(w, { from: n.id, what: d.name, reward: o.pay + tip, did: d.id, me: "주문하신 옷 다 됐어요.", see: tip ? "와, 색이 정말 마음에 들어요! 조금 더 드릴게요." : "딱 제가 바라던 옷이에요. 고마워요!" });
    return { ok: true, text: `${jo(d.name, "을/를")} 완성했다. ${n.name}에게 가져다주자.` };
  }
  /** 주문한 옷을 건넸다: 그 자리에서 갈아입는다. v 받은 값 */
  function wearOrder(w, m, v) { const n = w.npcs[m.from], d = designOf(m.did, w); if (!d) return; dressNpc(n, d); newClothes(n); adjust(n, w.player.id, 6); d.sold = (d.sold || 0) + 1; tjobOf(w).earned += v; }
  /** 주민에게 도안을 입힌다 (그 사람의 생김새는 그대로, 그 자리 옷만) */
  function dressNpc(n, d) { n.dz = n.dz || {}; n.dz[d.slot] = d.id; }
  /** 진열대: 걸이 여섯 */
  function hangDesign(w, id) { const T = tjobOf(w), d = designOf(id, w); if (!isTailor(w) || !d || !d.mine || T.shelf.includes(id) || T.shelf.length >= racksOf(w, w.player.town)) return false; T.shelf.push(id); (T.hungAt = T.hungAt || {})[id] = w.day; return true; }
  function unhangDesign(w, id) { const T = tjobOf(w); const k = T.shelf.indexOf(id); if (k < 0) return false; T.shelf.splice(k, 1); return true; }
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const colDist = (a, b) => { const [x, y, z] = hexRGB(a), [u, v, q] = hexRGB(b); return Math.hypot(x - u, y - v, z - q) / 441; };
  /** 지난 날 동안 진열대에서 팔린 것: 날마다 한두 사람이 들러, 평소 옷 색과 가까운 도안을 산다 (규칙, AI 없음) */
  function shelfDay(w) {
    const T = tjobOf(w), p = w.player, out = [];
    if (!isTailor(w)) return out;
    const from = T.shelfDay || w.day, days = Math.min(7, w.day - from); T.shelfDay = w.day; T.shelfDay0 = w.day - days;
    const ds = T.shelf.map((id) => designOf(id, w)).filter(Boolean);
    if (!ds.length) return out;
    for (let k = 0; k < days; k++) {
      const ppl = w.alive().filter((n) => n.town === p.town && n !== p && A.isAdult(n) && A.needCash(w, n) >= 6 && !(n.dz && Object.values(n.dz).some((id) => { const d = designOf(id, w); return d && d.line === undefined; })));   // 다른 재봉사 옷을 입은 사람도 산다
      const day = (T.shelfDay0 || w.day - days) + k + 1;
      for (let c = 0; c < Math.floor(racksOf(w, p.town) / 3) && ppl.length; c++) {
        if (w.rng.next() < 0.4) continue;
        const n = ppl.splice(Math.floor(w.rng.next() * ppl.length), 1)[0], col = (n.look && n.look.topC) || (A.JOBS[n.job] || {}).color || "#8a8f9a";
        const d = ds.slice().sort((a, b) => colDist(designMain(a), col) - colDist(designMain(b), col))[0];
        dressNpc(n, d); d.sold = (d.sold || 0) + 1; d.lastSold = day; n.gold -= 6; A.gotPaid(w, p, 6); T.earned += 6; out.push({ n: n.name, d: d.name });
        w.record("dressed", `${jo(n.name, "이/가")} ${jo(p.name, "이/가")} 지은 '${d.name}'${jo(d.name, "을/를").slice(d.name.length)} 사 입었다`, { actor: n.id, town: p.town, imp: 2, wr: 0.2, data: { name: d.name, maker: p.id, mk: p.name, mine: true } });   // 지은 사람 이름이 옷에 남는다
        if (!d.trend && wearers(w, d.id) >= 5) { d.trend = true; p.fame = (p.fame || 0) + 1; w.record("trend", `${jo(p.name, "이/가")} 지은 '${d.name}'${jo(d.name, "이/가").slice(d.name.length)} ${w.towns[p.town].name}에서 유행이다`, { actor: p.id, town: p.town, imp: 4, wr: 0.5, data: { name: d.name } }); }
      }
    }
    return out;
  }
  /** 주민 재봉사의 이번 철 옷: 재봉사마다 철에 한 벌, 이름은 색 · 무늬 · 틀 ("물빛 줄 셔츠"). 아무도 안 입는 지난 철 옷은 지운다 */
  function tailorLine(w, t, fine = false) {
    const sn = Math.floor(w.day / A.DPS), ds = designsOf(w), had = ds.find((d) => d.line === t.id && d.sn === sn && !!d.fine === fine); if (had) return had;
    const e = ext(w); e.designs = ds.filter((d) => d.line === undefined || wearers(w, d.id) > 0);
    const h = (k) => Math.abs((t.id * 73856093) ^ ((sn + (fine ? 5000 : 0)) * 19349663) ^ (k * 83492791)), bases = fine ? ["robe", "tunic", "vest", "skirt"] : ["shirt", "tunic", "vest", "apron", "skirt"], pats = fine ? ["check", "flower", "star"] : ["plain", "stripe", "dots"];   /* 이름을 건 옷은 손이 많이 가는 무늬 */
    const ci = Object.keys(COLOR_WORD).map(Number), nc = nationCloth((w.towns[t.town] || {}).nation), near = nc ? ci.slice().sort((a, b) => colDist(DESIGN_PAL[a], nc) - colDist(DESIGN_PAL[b], nc)).slice(0, 3) : ci, c1 = h(5) % 2 ? near[h(1) % near.length] : ci[h(1) % ci.length],   /* 두 벌에 한 벌은 나라 빛깔로 물들인다 */ c2 = [0, 1, 7][h(2) % 3], pat = pats[h(3) % pats.length], base = bases[h(4) % bases.length];
    const d = makeDesign(w, { base, pat, c1: DESIGN_PAL[c1], c2: DESIGN_PAL[c2], by: t.name, seed: t.id });
    d.name = `${COLOR_WORD[c1]} ${d.name}`; d.line = t.id; d.sn = sn; if (fine) d.fine = true;
    return d;
  }
  /** 하루 끝: 재봉사에게 옷을 새로 산 주민이 그 재봉사의 이번 철 옷을 입는다. 다섯이 입으면 유행 */
  function tailorLines(w) {
    for (const n of w.alive()) {
      if (n.clothBy === undefined) continue;
      const t = w.npcs[n.clothBy], paid = n.clothFine; delete n.clothBy; delete n.clothFine; if (!t || !t.alive || t.job !== "tailor") continue;
      const d = tailorLine(w, t, !!paid); dressNpc(n, d);
      if (paid) w.record("dressed", `${jo(n.name, "이/가")} 금화 ${paid}닢을 주고 재봉사 ${t.name}의 '${d.name}'${jo(d.name, "을/를").slice(d.name.length)} 맞춰 입었다`, { actor: n.id, target: t.id, town: n.town, imp: 2, sent: 2, wr: 0.2, data: { name: d.name, maker: t.id, mk: t.name, v: paid } });
      else w.record("dressed", `${jo(n.name, "이/가")} ${jo(t.name, "이/가")} 지은 '${d.name}'${jo(d.name, "을/를").slice(d.name.length)} 사 입었다`, { actor: n.id, town: n.town, imp: 1, wr: 0.1, data: { name: d.name, maker: t.id, mk: t.name } });
      if (!d.trend && wearers(w, d.id) >= 5) { d.trend = true; t.fame = (t.fame || 0) + 1; w.record("trend", `${jo(t.name, "이/가")} 지은 '${d.name}'${jo(d.name, "이/가").slice(d.name.length)} ${w.towns[t.town].name}에서 유행이다`, { actor: t.id, town: t.town, imp: 4, wr: 0.5, data: { name: d.name } }); }
    }
  }
  /** 이레 동안 한 벌도 안 팔린 도안은 저절로 내려 빈 걸이를 만든다 (도안은 옷장에 남는다) */
  function unhangStale(w) {
    const T = tjobOf(w), down = []; T.hungAt = T.hungAt || {};
    for (const id of T.shelf.slice()) { const d = designOf(id, w), since = Math.max(T.hungAt[id] ?? w.day, (d && d.lastSold) || 0); if (!d || w.day - since >= 7) { unhangDesign(w, id); delete T.hungAt[id]; if (d) down.push(d.name); } }
    return down;
  }
  /** 이 도안을 입은 사람 수 */
  const wearers = (w, id) => w.alive().filter((n) => n.dz && Object.values(n.dz).includes(id)).length;
  const setPreview = (d) => { previewD = { ...d, id: -1, v: ((previewD && previewD.v) || 0) + 1 }; return previewD; };
  function takeOffDesign(w, slot) {
    const lk = w.player && w.player.look; if (!lk || !lk.dz || !lk.dz[slot]) return false;
    delete lk.dz[slot]; const prev = lk.dzPrev && lk.dzPrev[slot];
    if (prev === null) delete lk[slot]; else if (prev !== undefined) lk[slot] = prev;
    return true;
  }
  function ext(w) {
    if (w.ext && w.ext.__view) return w.ext;
    w.land = { v: 1, farm: {}, picked: {}, removed: {}, ...(w.land || {}) };
    w.session = { facing: "down", ...(w.session || {}) };
    const store = (k) => { const s = A.extStore(k); if (s === "land") return w.land; if (s === "session") return w.session; return w.player ? extOf(w.player) : (w._nobody = w._nobody || charDefaults()); };
    const keys = () => [...new Set([...Object.keys(w.land), ...Object.keys(w.session), ...Object.keys(w.player ? extOf(w.player) : {})])];
    w.ext = new Proxy({}, {
      get: (_, k) => (k === "__view" ? true : typeof k === "string" ? store(k)[k] : undefined),
      set: (_, k, v) => { store(k)[k] = v; return true; },
      has: (_, k) => k in store(k),
      deleteProperty: (_, k) => { delete store(k)[k]; return true; },
      ownKeys: () => keys(),
      getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, writable: true, value: store(k)[k] }),
    });
    return w.ext;
  }
  const absMin = (w) => w.day * 1440 + w.clock;
  /** 갈래 물건(fish: 아무 물고기)이면 가진 것 가운데 그 갈래를 싼 것부터 */
  const kindsOf = (w, id) => ((ITEMS[id] || {}).any ? Object.keys(ext(w).inv).filter((k) => ITEMS[k] && ITEMS[k][ITEMS[id].any]).sort((a, b) => ITEMS[a].sell - ITEMS[b].sell) : [id]);
  const haveN = (w, id) => kindsOf(w, id).reduce((s, k) => s + (ext(w).inv[k] || 0), 0);
  const has = (w, id, n = 1) => haveN(w, id) >= n;
  // ================================================================ 도감
  /* 내가 실제로 얻어 본 것만 적힌다. 얻은 방법과 곳도 내가 겪은 만큼만 쌓인다. */
  const CODEX_CATS = [["mat", "재료"], ["food", "음식"], ["weapon", "무기"], ["tool", "도구"], ["thing", "물건"], ["magic", "마법"], ["tech", "기술"]];
  /** 품종 산지: 내가 아는 곳만. 그 마을 시장에서 직접 보았거나(seeSrc), 발견 소식을 들었거나 */
  function seeSrc(w, t) { const e = ext(w); for (const id of t.veins || []) { const a = ((e.srcSeen = e.srcSeen || {})[id] = e.srcSeen[id] || []); if (!a.includes(t.id)) a.push(t.id); } }
  function srcKnown(w, id) {
    const p = w.player, s = new Set((ext(w).srcSeen || {})[id] || []);
    for (const ev of w.events) if (ev && ev.kind === "discovery" && ev.data && ev.data.item === id && p && p.known.has(ev.id)) s.add(ev.town);
    return [...s].filter((t) => w.towns[t] && (w.towns[t].veins || []).includes(id)).map((t) => w.towns[t].name);
  }
  function catOf(id) {
    const it = ITEMS[id];
    if (!it) return null;
    if (it.weapon) return "weapon";
    if (it.tool) return "tool";
    if (it.food || it.heal || it.energy) return "food";
    if (it.furniture || it.teaches || it.sell >= 15 && !it.seed) return "thing";
    return "mat";
  }
  function zoneName(w) {
    if (!w.ppos) return "";
    const ib = insideBuilding(w);
    if (ib && ib.kind === "tower") { const f = floorOf(w, ib); return f > 0 ? `${ib.name} ${floorName(ib, f)}` : ib.name; } // 마탑 안: 탑 이름과 층
    const t = townAt(w.ppos.x, w.ppos.y);
    if (t) return w.towns[t].name;
    const tile = MAP.tile[MAP.I(Math.floor(w.ppos.x), Math.floor(w.ppos.y))];
    if (inRealm(w.ppos.x, w.ppos.y)) return "마계";
    return tile === T.FLOOR ? "깊은 숲" : tile === T.WASTE ? "북쪽 황무지" : tile === T.SAND ? "모래사장" : "들판";
  }
  /** 도감에 적는다. how: 얻은 방법(짧은 명사구), at: 곳(없으면 지금 있는 곳) */
  function note(w, id, how, at, quiet) {
    if (!ITEMS[id] || id === "hand" || id === "skill") return false;
    const e = ext(w), c = (e.codex = e.codex || {});
    const fresh = !c[id];
    const ent = c[id] = c[id] || { d: w.day, ways: [] };
    if (how) {
      let wy = ent.ways.find((x) => x.how === how);
      if (!wy) { wy = { how, at: [] }; ent.ways.push(wy); }
      const place = at === undefined ? zoneName(w) : at;
      if (place && !wy.at.includes(place) && wy.at.length < 4) wy.at.push(place);
    }
    if (fresh && !quiet && G.onCodex) G.onCodex(id);
    return fresh;
  }
  const codexHas = (w, id) => !!(ext(w).codex || {})[id];
  /** 내가 아는 만드는 법: 필요한 지식을 알거나 지식이 필요 없는 것 */
  const knownRecipes = (w) => A.CONTENT.recipes.filter((r) => !r.know || (w.player && A.knows(w.player, r.know)));
  const MAX_FX = 60;
  function pushFx(list, item) { if (list.length >= MAX_FX) list.shift(); list.push(item); }
  /* 솜씨 단계(능숙 · 숙련 · 명인)에 오르면 발밑에서 금빛이 솟는다: 말풍선 대신 효과, 기록은 한 줄 */
  function lvCheck(w) {
    const p = w && w.player; if (!p || !p.skills || !w.ppos) return;
    if (!G._lvSeen || G._lvSeen.id !== p.id) G._lvSeen = { id: p.id, lv: Object.fromEntries(Object.entries(p.skills).map(([k, s]) => [k, s.lv])) };
    const seen = G._lvSeen.lv;
    for (const [k, s] of Object.entries(p.skills)) {
      const was = seen[k]; seen[k] = s.lv;
      if (was === undefined || s.lv <= was || s.lv < 2) continue;
      pushFx(G.popups, { kind: "lvup", x: w.ppos.x, y: w.ppos.y, t: 1.1, max: 1.1, seed: Math.floor(Math.random() * 9999) });
      const K = A.CONTENT.knowledge.find((q) => q.id === k);
      log(w, `${K ? K.name : k} 숙련도가 ‘${A.SKILL_LV_NAME[s.lv]}’ 단계로 올랐다.`, "quiet");   /* 글은 하루 기록에만 (머리 위 말풍선 없이) */
    }
  }
  /** 일을 마쳤다. 물건을 만든 일(wk)은 결과판이 랭크를 찍고(sims.js finish), 나머지는 소리와 몸짓으로만 알린다 (ui.js onRank). 반환: 매긴 랭크 */
  function rankDone(q, wk) { const r = A.rankOf(q), on = !!wk && A.ranked(wk); if (G.onRank) G.onRank(r, on); return on ? r : undefined; }
  function popHeal(w) { if (w && w.ppos) pushFx(G.popups, { kind: "heal", x: w.ppos.x, y: w.ppos.y, t: 0.65, max: 0.65, seed: Math.floor(Math.random() * 9999) }); }
  /* 타격감 단계 (.claude/skills/game-feel): 사건마다 흔들림(trauma)과 멈춤(hit-stop)을 정해진 크기로 준다.
   *  흔들림 세기 = trauma의 제곱, trauma는 초당 1.6씩 준다(작은 일은 금방, 큰 일은 길게). 멈춤 동안 세계는 서고 화면·입력은 돈다 */
  const FEEL = { small: { trauma: 0.15, stop: 0 }, medium: { trauma: 0.4, stop: 0.05 }, large: { trauma: 0.8, stop: 0.12 } };
  function feel(tier) { const f = FEEL[tier]; if (!f) return; G.trauma = Math.min(1, (G.trauma || 0) + f.trauma); G.hitStop = Math.max(G.hitStop || 0, f.stop); G.onFeel && G.onFeel(tier); }   /* onFeel: 화면이 맞는 소리를 낸다 */
  function tickFx(dt, inFight) {
    G.trauma = Math.max(0, (G.trauma || 0) - dt * 1.6); G.hitStop = Math.max(0, (G.hitStop || 0) - dt); G.shake = G.trauma * G.trauma; // 실제 시간으로 줄인다 (render.js가 매 장면 부른다)
    if (!inFight) G.meFlash = Math.max(0, G.meFlash - dt);
    for (let i = G.popups.length - 1; i >= 0; i--) { G.popups[i].t -= dt; if (G.popups[i].t <= 0) G.popups.splice(i, 1); }
    for (let i = G.worldFx.length - 1; i >= 0; i--) { G.worldFx[i].t -= dt; if (G.worldFx[i].t <= 0) G.worldFx.splice(i, 1); }
  }
  function give(w, id, n = 1, how, at) {
    const e = ext(w);
    if (n > 0) note(w, id, how, at);
    e.inv[id] = (e.inv[id] || 0) + n;
    if (e.inv[id] <= 0) { delete e.inv[id]; const i = ITEMS[id] && ITEMS[id].tool && id !== "hand" ? e.hot.indexOf(id) : -1; if (i >= 0) { e.hot.splice(i, 1); if (e.sel === i) e.sel = Math.max(0, e.hot.indexOf("hand")); else if (e.sel > i) e.sel--; } }   /* 돌려준 연장은 손에서도 내려놓는다 */
    if (n < 0) A.trimNamed(e.named, id, e.inv[id] || 0);   // 이름 적힌 연장은 가진 개수를 넘지 않는다
    if (n > 0 && w.player && w.ppos && ITEMS[id]) { pushFx(G.popups, { kind: "item", id, n, x: w.ppos.x, y: w.ppos.y, t: 0.6, max: 0.6 }); G.onGain && G.onGain(id, n); }
    if (n > 0 && !e.hot.includes(id) && e.hot.length < 10 && (ITEMS[id].tool || ITEMS[id].act || ITEMS[id].seed || ITEMS[id].food || ITEMS[id].heal)) e.hot.push(id);
    if (typeof root.Story !== "undefined") root.Story.onItem(w, id, n);
  }
  function take(w, id, n = 1) { if (!has(w, id, n)) return false; for (const k of kindsOf(w, id)) { const q = Math.min(n, ext(w).inv[k] || 0); if (q > 0) { give(w, k, -q); n -= q; } } return true; }
  /** 왕국 전쟁에서 내 편: 내가 사는(집이 있는) 마을의 나라가 싸우는 중이면 그 나라 */
  function natSide(w) {
    const p = w.player, N = w.natWar; if (!p || !N || !A.isAdult(p) || p.at_war) return null;
    const home = w.towns[p.home]; return home && [N.a, N.b].includes(home.nation) ? home.nation : null;
  }
  // ================================================================ 마법 (pack-magic.js의 여덟 속성)
  const EL = () => root.MAGIC_EL || {};
  /** 내가 익힌 속성들 [{ id, lv }] */
  function myMagic(w) { const p = w.player; return p ? Object.keys(EL()).filter((id) => A.knows(p, "magic_" + id)).map((id) => ({ id, lv: Math.max(1, A.skillLv(p, "magic_" + id)) })) : []; }
  /** 마법을 하나라도 익혔으면 '주문'을 쥐여 주고, 고른 속성이 없으면 첫 속성을 고른다 */
  function ensureSpell(w) {
    const e = ext(w), mm = myMagic(w); if (!mm.length) return;
    if (!e.inv.spell) give(w, "spell", 1, "마법을 익히며");
    if (!e.spell || !mm.some((m) => m.id === e.spell)) e.spell = mm[0].id;
  }
  /** 보유한 지팡이 최고 등급 (맨손 1, 나무 2, 은심 3, 보석 4, 고대 5) */
  function staffTierOf(w) {
    const inv = ext(w).inv || {};
    let best = 1;
    for (const [id, n] of Object.entries(inv)) if (n > 0 && ITEMS[id] && ITEMS[id].staffTier) best = Math.max(best, ITEMS[id].staffTier);
    return best;
  }
  /** 학회 대련 우승 상품 '마력 반지' 보유 여부 (배틀메이지 속성 검기 해금) */
  function hasManaRing(w) { return !!((ext(w).inv || {}).mana_ring > 0); }
  /** 속성별 현재 시전 가능한 최고 계층 (1~5: 촉매 등급과 숙련도 중 작은 값, 단 보유 지팡이가 2등급 이상이면 최소 2계층) */
  function magicTier(w, el) {
    const p = w.player; if (!p || !el || !A.knows(p, "magic_" + el)) return 0;
    return Math.max(1, Math.min(5, staffTierOf(w)));
  }
  /** 속성의 마법 전부: 계층 마법 다섯 + 속성다운 마법(MORE), 계층 순 */
  function spellsOf(el) { const D = EL()[el]; return D ? [...(D.tiers || []), ...(D.more || [])].sort((a, b) => a.tier - b.tier) : []; }
  /** 싸움 특기로 쓸 마법: 고른 것(ext.spellPick)이 촉매 계층 안이면 그것, 아니면 계층 마법 */
  function spellOf(w, el) {
    const D = EL()[el]; if (!D || !D.tiers) return null;
    const t = Math.max(1, magicTier(w, el)), pick = (ext(w).spellPick || {})[el], sp = pick && spellsOf(el).find((s) => s.name === pick && s.tier <= t);
    return sp || D.tiers[t - 1] || D.tiers[0];
  }
  function pickSpell(w, el, name) {
    const sp = spellsOf(el).find((s) => s.name === name); if (!sp || sp.tier > magicTier(w, el)) return false;
    const e = ext(w); (e.spellPick = e.spellPick || {})[el] = name; return true;
  }
  /** 장착한 마법 셋 (docs/UI_MAGIC_BOOK.md): 칸마다 마법 이름 하나, 빈 칸은 null. 처음엔 익힌 속성의 지금 특기로 채운다 */
  function spellSlots(w) {
    const e = ext(w); if (Array.isArray(e.spellSlots)) return e.spellSlots;
    const names = myMagic(w).map((m) => (spellOf(w, m.id) || {}).name).filter(Boolean);
    if (!names.length) return [null, null, null];
    e.spellSlots = [0, 1, 2].map((i) => names[i] || null); return e.spellSlots;
  }
  function spellInfo(name) { for (const el of Object.keys(EL())) { const sp = spellsOf(el).find((s) => s.name === name); if (sp) return { el, sp }; } return null; }
  /** 쓸 수 있는 마법: 그 속성을 익혔고 촉매 계층이 닿는다 */
  function knowsSpell(w, name) { const s = spellInfo(name); return !!s && s.sp.tier <= magicTier(w, s.el); }
  /** 바꾸는 곳: 싸움 밖, 여관(집·쉼터)이나 마탑 안 */
  function canSwapSpells(w) { const ib = insideBuilding(w); return !(fight && !fight.done) && !!ib && (ib.kind === "inn" || ib.kind === "tower"); }
  function equipSpell(w, name, at) {
    if (!knowsSpell(w, name) || !canSwapSpells(w)) return false;
    const sl = spellSlots(w); if (!ext(w).spellSlots) ext(w).spellSlots = sl;
    const j = sl.indexOf(name), i = at >= 0 && at < 3 ? at : sl.indexOf(null) >= 0 ? sl.indexOf(null) : 2;
    if (j >= 0) sl[j] = sl[i];   /* 이미 장착한 마법이면 자리만 맞바꾼다 */
    sl[i] = name; return true;
  }
  function unequipSpell(w, i) { if (!canSwapSpells(w)) return false; const sl = spellSlots(w); if (!sl[i]) return false; sl[i] = null; return true; }
  /** 싸움 밖에서 주문을 부린다: 고른 속성마다 쓰임이 다르다 */
  function castSpell(w, tx, ty, npc, f, o) {
    const p = w.player, e = ext(w); ensureSpell(w);
    const el = e.spell, D = EL()[el]; if (!el || !D) return "아직 익힌 마법이 없다.";
    if (p.energy < 8) return "마력이 바닥났다. 쉬어야 한다.";
    const out = (t, mins = 10, en = 8) => { spend(w, mins, en); A.addXp(p, "magic_" + el, 1); log(w, t); return t; };
    const beast = insideBuilding(w) ? null : animals.find((a) => dist(a.x, a.y, tx + 0.5, ty + 0.5) < 1.2);
    if (beast || (npc && el !== "light")) {   // 짐승이나 사람을 겨누면 그 속성의 공격 마법(계층 마법)이 나간다
      const sp = D.tiers[Math.max(1, magicTier(w, el)) - 1] || D.tiers[0], dmg = 2 + magicTier(w, el);
      const t = beast ? hitAnimal(w, beast, dmg, "맞혔다") : attackNPC(w, npc, dmg, "맞혔다", "마법에 맞아");
      return out(`${sp.name}! ${t}${spellLaw(w, beast)}`, 2, 8);
    }
    switch (el) {
      case "fire": if (take(w, "meat", 1)) { give(w, "meal", 1, "불꽃 마법으로 굽기"); return out("손끝의 불꽃으로 고기를 노릇하게 구웠다."); } return out("손끝에 불꽃이 일었다. 구울 고기가 없다.", 2, 2);
      case "frost": { let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const ff = e.farm[fkey(tx + dx, ty + dy)]; if (ff && ff.crop && ff.watered !== w.day) { ff.watered = w.day; k++; } } return k ? out(`서리를 녹여 주변 밭 ${k}칸에 물을 줬다.`) : out("공기가 서늘해졌다. 물이 필요한 밭 앞에서 쓰자.", 2, 2); }
      case "storm": if (o === O.OAK || o === O.PINE) { if (e.stormDay === w.day) return "벼락은 하루에 한 번만 내릴 수 있다."; e.stormDay = w.day; give(w, "wood", 3, "벼락 마법"); return out("하늘을 가르는 벼락이 나무를 쪼갰다. 나무 3을 얻었다.", 10, 12); } return out("손바닥에 번개가 튀었다. 나무 앞에서 쓰면 벼락을 내릴 수 있다.", 2, 2);
      case "earth": if (o === O.ROCK) { give(w, "stone", 3, "대지 마법"); return out("땅이 울리며 바위가 쪼개졌다. 돌멩이 3을 얻었다."); } return out("땅이 울린다. 바위 앞에서 쓰면 쪼갤 수 있다.", 2, 2);
      case "wind": e.hasteUntil = absMin(w) + 60; return out("바람이 등을 밀어 준다. 한 시간 동안 이동 속도가 빨라진다.");
      case "verdant": if (f && f.crop) { if (f.crop.boost === w.day) return "오늘은 이미 돌봤다."; f.crop.boost = w.day; if (f.watered !== w.day) f.watered = w.day; return out(`${jo(CROPS[f.crop.type].name, "이/가")} 생기를 얻었다. 내일은 두 배로 자란다.`); } return out("풀잎이 살짝 흔들렸다. 작물 앞에서 쓰자.", 2, 2);
      case "light": if (npc) { npc.health = Math.min(A.healthCap(npc), npc.health + 3); adjust(npc, p.id, 5); return out(`따스한 빛이 ${npc.name}의 상처를 감쌌다.`, 15, 10); } p.health = Math.min(10, p.health + 3); return out("따스한 빛이 몸을 감쌌다. 체력 +3", 15, 10);
      case "shadow": e.shadeUntil = absMin(w) + 60; return out("그림자가 몸에 스며든다. 한 시간 동안 눈에 덜 띈다.");
    }
    return null;
  }
  // ================================================================ 지도 위 싸움 (국경 싸움·전선 전투, 나중엔 산적도 같은 틀)
  /* fight = { kind, arena:[x,y], foes, allies, shots, warns, fx, t, dur, hits, maxHit, spec, fire, wall, slow, root, inv, foeName }
   * 출전하면 마을 밖 들판(전선이면 진지 북쪽)으로 나가 싸운다. 적 부대는 속성(foeKinds)에 따라 지도 위로 화살·총탄·마법을 쏘고,
   * 같은 편 병사들이 곁에서 활을 쏜다. 나는 평소처럼 걸어 다니며 피하고, F는 기본 공격(마법을 익혔으면 고른 속성의 마법탄, 아니면 가까운 적을 친다),
   * G는 속성 특기, X는 속성 바꾸기. 다섯 번 맞거나 체력이 다하면 쓰러지고, 싸움터에서 멀리(18칸) 벗어나면 물러난 것이 된다.
   * 시간은 그대로 흐른다(현실 1초 = 게임 1분). 저장하지 않는다(불러오면 싸움은 없던 일) */
  let fight = null;
  const FS = { arrow: 6, bullet: 13, fireball: 4, ember: 3.5, shard: 8, blade: 6, shade: 7, seek: 4, web: 5.5 };
  /* 국경 초소 (docs/FIGHT_LAYOUT.md 11장 5단계): 나라끼리 싸우는 길 옆에 셋. 주인은 전선을 따라 바뀌고(natWar.at), 싸움이 끝나면 한 해 동안 불탄 자리로 남는다.
   * 자리는 지도만 보고 정해서 언제 물어도 같다. 초소 하나 = 가로 두 칸 (x, y)와 (x + 1, y) */
  const postC = { spots: {}, list: [] };
  function postSpots(w, N) {
    const key = `${w.worldId}|${N.from}|${N.town}|${MAP.sig}`; if (postC.spots[key]) return postC.spots[key];
    const tree = new Set([O.OAK, O.PINE, O.APPLE]), land = new Set([T.GRASS, T.FLOOR, T.SAND, T.WASTE]), out = [];
    const all = (x, y, dx0, dx1, dy0, dy1, f) => { for (let dy = dy0; dy <= dy1; dy++) for (let dx = dx0; dx <= dx1; dx++) if (!MAP.inb(x + dx, y + dy) || !f(MAP.I(x + dx, y + dy))) return false; return true; };
    const flat = (i) => MAP.solid[i] < 0 && !BLOCK_OBJ.has(MAP.obj[i]) && land.has(MAP.tile[i]);
    const free = (x, y, k) => !townAt(x, y) && all(x, y, -3, 4, -2, 1, flat) && out.every((q) => dist(q[0], q[1], x, y) > 10) && (k < 1 || all(x, y, -1, 2, 2, 4, flat)) && (k < 2 || all(x, y, -4, 5, 2, 7, (i) => !tree.has(MAP.obj[i])));
    for (const [px, py, ux, uy] of A.postPoints(w, N)) {   /* 길에서 세 칸 비켜선 데서부터 가까운 차례로: 앞이 트이고 나무가 가리지 않는 곳(2) → 앞이 트인 곳(1) → 설 수만 있는 곳(0) */
      const bx = Math.round(px - uy * 3), by = Math.round(py + ux * 3), near = (k, R) => { for (let r = 0; r <= R; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(bx + dx, by + dy, k)) return [bx + dx, by + dy]; return null; };
      out.push(near(2, 12) || near(1, 30) || near(0, 30) || [bx, by]);
    }
    return (postC.spots[key] = out);
  }
  function warPosts(w) {
    const N = w && w.natWar, H = (w && w.natWarHist) || [], C = postC; if (!N && !H.length) return [];
    if (C.w === w && C.N === N && C.at === (N && N.at) && C.h === H.length && C.d === w.day && C.s === MAP.sig) return C.list;
    const list = [];
    if (N && N.from) postSpots(w, N).forEach(([x, y], i) => { const mine = i < N.at; list.push({ kind: "post", i, x, y, name: A.postName(w, N, i), side: mine ? N.a : N.b, town: mine ? N.from : N.town }); });
    for (const h of H) if (h.from && w.day - h.end < 120) postSpots(w, h).forEach(([x, y], i) => { if (!list.some((q) => dist(q.x, q.y, x, y) < 3)) list.push({ kind: "ruin", i, x, y, name: "불탄 초소", a: h.a, b: h.b, end: h.end }); });
    return Object.assign(C, { w, N, at: N && N.at, h: H.length, d: w.day, s: MAP.sig, list }).list;
  }
  /** 싸움이 세운 것이 선 칸: 초소 · 불탄 자리, 진지의 치료 천막 */
  function warBlock(w, x, y) {
    if (warPosts(w).some((q) => { const k = q.kind === "post" ? 1 : 0; return y === q.y && x >= q.x - k && x <= q.x + 1 + k; })) return true;   /* 초소 곁의 깃발 · 가시 울타리까지 */
    const g = w && garrison(w); if (g && g.block.has(x + "," + y)) return true;
    const c = w && w.war && w.war.active && placeOf(FRONT, "camp"); return !!c && y === c.y - 2 && Math.abs(x - c.x) <= 1;
  }
  /** 초소를 지키는 병사 둘의 모습 (그 나라 사람을 본뜬다) */
  function postGuards(w, q) { const k = `${w.worldId}|${q.side}|${q.i}|${w.day}`; if (q.guards && q.gk === k) return q.guards; q.gk = k; return (q.guards = [0, 1].map((i) => soldierLook(w, q.side, q.i * 5 + i, false))); }
  // ================================================================ 부서진 마을과 마왕군의 주둔 (docs/DIVERSITY.md 9장)
  /* t.ruin(무너진 몫 0~1)을 이 지도의 건물로 옮긴다. 타는 차례는 세계와 건물마다 정해져 있고(북쪽부터), 고칠 때는 거꾸로다: 가게가 먼저 털리고 타며, 신전과 여관은 가장 늦게 타고 가장 먼저 선다. 그다음이 살림집, 가게는 마지막이다 */
  const NOSET = new Set(), ruinC = { w: null, key: {}, list: {}, set: {} }, bkey = (bd) => bd.x + "," + bd.y, burnable = (tid) => MAP.buildings.filter((b) => b.town === tid && BLD_NAMES[b.kind]);
  function ruinList(w, tid) {
    const t = w && w.towns && w.towns[tid]; if (!t || !(t.ruin > 0)) return NOSET;
    if (ruinC.w !== w) Object.assign(ruinC, { w, key: {}, list: {}, set: {} });
    const key = `${t.ruin}|${MAP.ver}`; if (ruinC.key[tid] === key) return ruinC.set[tid];
    const all = burnOrder(w, tid), list = all.slice(0, Math.ceil(t.ruin * all.length - 1e-6));
    ruinC.key[tid] = key; ruinC.list[tid] = list; return (ruinC.set[tid] = new Set(list.map(bkey)));
  }
  function burnOrder(w, tid) {
    const late = (b) => ({ temple: 3, inn: 2, house: 1 }[b.kind] || 0) + h2(b.x + (w.seed % 977), b.y, 5) * 0.6 + (b.y - TOWN_POS[tid][1]) / 40;   /* 적이 오는 북쪽 집부터 */
    return burnable(tid).sort((a, b) => late(a) - late(b));
  }
  const ruined = (w, bd) => ruinList(w, bd.town).has(bkey(bd));
  /** 이미 불이 휩쓴 건물 (눈앞에서 타는 중이면 불이 제법 번진 뒤부터) */
  const wrecked = (w, bd) => ruined(w, bd) && !((burnOf(bd) || { t: 99 }).t < 4);
  /* 불이 번진 땅: 건물 둘레를 따라 타는 게 아니라, 바람을 탄 불길이 풀밭을 가로질러 뻗고(혀) 불티가 떨어진 곳이 따로 탄다(점). 겹치면 한 덩이로 이어진다.
   * 덩이 하나: 건물 src, 몸(네모 또는 선분), 두께 R, 늦게 붙는 정도 late, 둘레 상자 box (칸 단위) */
  const fireC = {};
  /** 이 조건에 맞는 마을 가운데 (x, y)에서 가장 가까운 곳 (화면에 두 마을이 함께 들어오지는 않는다) */
  const nearTid = (w, x, y, f) => { let at = null, best = 1e9; for (const id in TOWN_POS) { const t = w.towns[id]; if (!t || !f(t)) continue; const d = dist(x, y, ...TOWN_POS[id]); if (d < best) { best = d; at = id; } } return at; };
  const burntTown = (w, x, y) => nearTid(w, x, y, (t) => t.scar > 0), heldTown = (w, x = w.ppos ? w.ppos.x : 0, y = w.ppos ? w.ppos.y : 0) => nearTid(w, x, y, (t) => t.fallen);
  function fires(w, tid) {
    const t = w.towns && w.towns[tid]; if (!t || !(t.scar > 0)) return null;
    const key = `${w.worldId}|${tid}|${t.scar}|${t.ruinDay}|${MAP.ver}`; if (fireC[tid] && fireC[tid].key === key) return fireC[tid];
    const all = burnOrder(w, tid), L = [], wind = Math.PI * (0.12 + 0.76 * h2(w.seed % 977, t.ruinDay, 9));   /* 적이 북쪽에서 오니 불은 남쪽 어딘가로 번진다 */
    const add = (src, ax, ay, bx, by, R, late, rect) => L.push({ src, ax, ay, bx, by, R, late, rect, box: [Math.min(ax, bx) - R - 2, Math.min(ay, by) - R - 2, Math.max(ax, bx) + R + 2, Math.max(ay, by) + R + 2] });
    for (const b of all.slice(0, Math.ceil(t.scar * all.length - 1e-6))) {
      const r = (k) => h2(b.x * 7 + k, b.y * 5 - k, 11), cx = b.x + b.w / 2, cy = b.y + b.h / 2, go = (a, d) => [cx + Math.cos(a) * (b.w / 2 + d), cy + Math.sin(a) * (b.h / 2 + d)];
      add(b, b.x + 0.4, b.y + 1.4, b.x + b.w - 0.4, b.y + b.h - 0.3, 0.5 + 0.7 * r(1), 0, true);
      for (let k = 0; k < 3; k++) if (!k || r(20 + k) < 0.65) { const a = wind + [0, 0.9, -0.9][k] + (r(30 + k) - 0.5) * 0.7; add(b, cx, cy, ...go(a, (k ? 1.5 : 3) + 3.5 * r(40 + k)), 1.1 + 1.1 * r(50 + k), 0.1); }
      for (let k = 0; k < 4; k++) { const d = 2.5 + 6 * r(60 + k), p = go(wind + (r(70 + k) - 0.5) * 2.4, d), e = r(80 + k) * 1.6; add(b, p[0] - e * Math.cos(wind + 1), p[1] - e * Math.sin(wind + 1) * 0.6, p[0] + e, p[1] + e * 0.3, 0.5 + 1 * r(90 + k), 0.2 + d * 0.05); }
    }
    return (fireC[tid] = { key, L, day: t.ruinDay });
  }
  /** 그 건물의 불이 번진 정도 0~1과 아직 타는 중인지. 눈앞의 불이 아니면 다 번져 있다 */
  function fireGrow(b) { const q = burnOf(b); return q ? [clamp((q.t - 1.5) / (BURN.dur - 2), 0, 1), q.t > 1.5 && q.t < BURN.dur - 0.8] : [1, false]; }
  const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (v) => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), a = h2(i, j, 21), b = h2(i + 1, j, 21), c = h2(i, j + 1, 21); return a + (b - a) * u + (c - a) * v + (a - b - c + h2(i + 1, j + 1, 21)) * u * v; };   /* 부드러운 얼룩 0~1 */
  /** (x, y)가 얼마나 깊이 탔나 (칸 단위, 0보다 크면 탄 땅). 열흘이 지나면 가장자리부터 풀이 다시 돋는다. out에는 아직 타는 불의 몫인지를 적는다 */
  function fireAt(w, F, grow, x, y, out) {
    const n = wave(x / 2.7, y / 2.7) * 0.65 + wave(x / 1.2, y / 1.2) * 0.35 - 0.5, L = F.L, back = Math.max(0, w.day - F.day - 10) / 22; let a = -9, c = -9, hot = false;
    for (let i = 0; i < L.length; i++) {
      const q = L[i], g = grow(q.src), k = (g[0] - q.late) / (1 - q.late); if (k <= 0) continue; let d;
      if (q.rect) d = Math.hypot(Math.max(q.ax - x, 0, x - q.bx), Math.max(q.ay - y, 0, y - q.by));
      else { const ux = q.bx - q.ax, uy = q.by - q.ay, s = clamp(((x - q.ax) * ux + (y - q.ay) * uy) / (ux * ux + uy * uy || 1), 0, k); d = Math.hypot(x - q.ax - ux * s, y - q.ay - uy * s) + s * 0.5; }
      const v = q.R * Math.min(1, k * 1.6) - d + n * 3.4 * k; if (v > a) { c = a; a = v; hot = g[1]; } else if (v > c) c = v;
    }
    if (out) out.hot = hot; return a + Math.max(0, 1.1 - (a - c)) * 0.4 - back;   /* 가까운 두 불은 사이까지 타서 하나가 된다 */
  }
  /** 불에 탄 칸인가 (꽃 · 약초 · 덤불은 없어지고 나무는 숯이 된다) */
  function scorched(w, x, y) {
    for (const id in TOWN_POS) { const t = w.towns[id], [cx, cy] = TOWN_POS[id]; if (t && t.scar > 0 && Math.abs(x - cx) < 34 && Math.abs(y - cy) < 34) return fireAt(w, fires(w, id), fireGrow, x + 0.5, y + 0.8) > 0.15; }
    return false;
  }
  /** 지금 고치고 있는 집이면 얼마나 올렸는지(0~1), 아니면 null (비계를 세운다) */
  function mending(w, bd) {
    const t = w.towns[bd.town]; if (t.fallen || !ruined(w, bd)) return null;
    const L = ruinC.list[bd.town], n = t.ruin * burnable(bd.town).length; return L[L.length - 1] === bd ? clamp(L.length - n, 0, 1) : null;
  }
  const shutBd = (w, bd) => !!(w && w.towns && w.towns[bd.town] && BLD_NAMES[bd.kind] && (w.towns[bd.town].fallen || ruined(w, bd)));
  /** 이곳을 쓸 수 없는 까닭 (쓸 수 있으면 null) */
  function shutWhy(w, pl) {
    const t = pl.town && w.towns[pl.town]; if (!t || !(t.fallen || t.ruin > 0) || ["camp", "post", "station", "tower"].includes(pl.kind)) return null;
    return t.fallen ? "마왕군이 차지했다" : pl.b !== undefined && MAP.buildings[pl.b] && ruined(w, MAP.buildings[pl.b]) ? "무너져서 복구 중이다" : null;
  }
  /** 건물 하나가 더 탄다 (들이친 마왕군이 목책을 넘을 때마다) */
  function burnNext(w, tid) { const t = w.towns[tid], n = burnable(tid).length; t.ruin = Math.min((n - 2) / n, (Math.ceil((t.ruin || 0) * n - 1e-6) + 1) / n); t.scar = Math.max(t.scar || 0, t.ruin); t.ruinDay = w.day; }
  /* 눈앞에서 타는 집: 새로 무너진 건물이 가까이 있으면 북쪽 집부터 하나씩 불이 붙는다. t < 0이면 아직 성하고, FALL에서 지붕이 내려앉는다. 저장하지 않는다(다시 열면 이미 무너져 있다) */
  const BURN = { gap: 1.7, dur: 13, fall: 9 }, burnS = { w: null, seen: {}, list: [] };
  const burnOf = (bd) => burnS.list.find((q) => q.key === bkey(bd)) || null;
  function ruinFx(w, dt) {
    const S = burnS; if (S.w !== w) { Object.assign(S, { w, seen: {}, list: [], fell: null }); for (const t of Object.keys(TOWN_POS)) S.seen[t] = ruinList(w, t); }
    garGrace = Math.max(0, garGrace - dt);
    { const L = A.lostTowns(w).map((t) => t.id), was = S.fell; S.fell = L; if (was) for (const id of L) if (!was.includes(id)) takeOver(w, id); }
    for (const tid of Object.keys(TOWN_POS)) {
      const now = ruinList(w, tid), was = S.seen[tid] || NOSET; if (now === was) continue; S.seen[tid] = now;
      const fresh = MAP.buildings.filter((b) => b.town === tid && now.has(bkey(b)) && !was.has(bkey(b))).sort((a, b) => a.y - b.y), p = w.player, me = w.ppos && insideBuilding(w);
      if (me && fresh.includes(me)) { w.ppos = { x: me.door[0] + 0.5, y: me.door[1] + 0.6 }; log(w, "불이 번졌다. 밖으로 뛰쳐나왔다.", "warn"); }
      if (!w.ppos || !p || p.asleep || w.towns[tid].ruinDay !== w.day || dist(w.ppos.x, w.ppos.y, ...TOWN_POS[tid]) > 45) continue;   /* 먼 데 있거나 자고 있었으면 이미 무너져 있다 */
      const t0 = Math.max(0, ...S.list.filter((q) => q.t < 0).map((q) => -q.t + BURN.gap)); fresh.forEach((b, i) => S.list.push({ key: bkey(b), x: b.x, y: b.y, t: -t0 - i * BURN.gap - 0.01 }));
    }
    for (let i = S.list.length - 1; i >= 0; i--) { const q = S.list[i], a = q.t; q.t += dt; if (a < BURN.fall && q.t >= BURN.fall && w.ppos && dist(w.ppos.x, w.ppos.y, q.x, q.y) < 20) feel("medium"); if (q.t >= BURN.dur) S.list.splice(i, 1); }
    const g = garrison(w); if (!g) return;
    for (const q of g.guards) {   /* 보초는 제자리를 천천히 오간다. 아직 제자리에 없으면 걸어간다 */
      if (!q.path) { q.ph += dt; q.x = q.x0 + Math.sin(q.ph * 0.45) * q.span; continue; }
      if (q.wait > 0) { q.wait -= dt; continue; }
      const [nx, ny] = q.path[0] || [q.x0, q.y0], d = dist(q.x, q.y, nx, ny), sp = 3.2 * dt; if (d > sp) { q.x += (nx - q.x) / d * sp; q.y += (ny - q.y) / d * sp; } else { q.x = nx; q.y = ny; if (q.path.length) q.path.shift(); else { q.path = null; q.ph = 0; } }
    }
    for (const q of g.things) if (!q.on && w.ppos) { const me = dist(q.x, q.y, w.ppos.x, w.ppos.y); if (me > 1.2 && (me > 14 || g.guards.some((u) => dist(u.x, u.y, q.x, q.y) < 2.4))) { q.on = true; if (q.k !== "bones") g.block.add(Math.floor(q.x) + "," + Math.floor(q.y)); if (q === g.flag && me < 14) feel("small"); } }   /* 깃발과 울타리는 보초가 와서 세운다 */
    if (dt) garrisonCheck(w);
  }
  /** 마왕군이 눌러앉은 마을: 광장의 깃발, 길목의 가시 울타리, 보초 여덟. 쓰러뜨린 보초(t.thin)는 며칠 뒤 다시 찬다 */
  const GUARDS = [["shield", -2, -1], ["shoot", 3, 0], ["pounce", 0, -8], ["charge", -9, 0], ["shoot", 9, 0], ["pounce", 0, 6], ["charge", -4, 6], ["shield", 1, -10]];
  const garC = {}; let garGrace = 0;
  function garrison(w, tid = heldTown(w)) {
    const t = w && w.towns && w.towns[tid]; if (!t || !t.fallen) return null;
    const key = `${w.worldId}|${t.fell}|${MAP.ver}`, thin = (t.thin || []).join(), sift = (g) => { if (g.thin !== thin) { g.thin = thin; g.guards = g.all.filter((q) => !(t.thin || []).includes(q.i)); } return g; }; if (garC[tid] && garC[tid].key === key) return sift(garC[tid]);
    const [cx, cy] = TOWN_POS[tid], used = [], land = (x, y) => { if (!MAP.inb(x, y)) return false; const i = MAP.I(x, y); return MAP.solid[i] < 0 && !BLOCK_OBJ.has(MAP.obj[i]) && ![T.WATER, T.DEEP, T.CLIFF, T.FIELD].includes(MAP.tile[i]); };
    const spot = (dx, dy, gap = 1.5) => { for (let r = 0; r <= 5; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const x = cx + dx + u, y = cy + dy + v; if (Math.max(Math.abs(u), Math.abs(v)) === r && land(x, y) && used.every((q) => dist(q[0], q[1], x, y) >= gap)) { used.push([x, y]); return [x, y]; } } return [cx + dx, cy + dy]; };
    const things = [["banner_foe", 0, -2], ["spikes", -3, -12], ["spikes", 3, -12], ["spikes", -16, 1], ["spikes", 14, 1], ["spikes", -3, 15], ["spikes", 3, 9], ["stake_broken", 2, -9], ["bones", 4, 2], ["bones", -7, -1], ["stake_broken", -4, 3]].map(([k, dx, dy]) => { const [x, y] = spot(dx, dy, 2); return { k, x: x + 0.5, y: y + 0.8, on: true }; });
    const all = GUARDS.map(([role, dx, dy], i) => { const [x, y] = spot(dx, dy), q = demonLook({ role, kind: "arrow", i, hp: 1, max: 1, idle: true, id: i + 3, x: x + 0.5, x0: x + 0.5, y: y + 0.7, y0: y + 0.7, ph: i * 1.7 }); q.span = land(x - 1, y) && land(x + 1, y) ? 1.1 : 0; return q; });
    return sift(garC[tid] = { key, tid, flag: things[0], things, all, block: new Set(things.filter((q) => q.k !== "bones").map((q) => Math.floor(q.x) + "," + Math.floor(q.y))) });
  }
  /** 눈앞에서 넘어간 마을: 깃발도 보초도 아직 없다. 들이친 적이 그대로, 나머지는 북쪽에서 걸어 들어와 자리를 잡는다 */
  function takeOver(w, tid) {
    const p = w.player, g = garrison(w, tid); if (!g || !w.ppos || !p || p.asleep || dist(w.ppos.x, w.ppos.y, ...TOWN_POS[tid]) > 45) return;
    for (const q of g.things) q.on = false; g.block.clear(); regroup(w, g.guards);
  }
  /** 싸움이 끝나고 살아남은 적은 그 자리에서 제 보초 자리로 걸어간다. 자리가 남으면 화면 밖 북쪽에서 온다 */
  function regroup(w, list) {
    const L = fight ? fight.foes.filter((f) => f.hp > 0 && f.role !== "flag") : [], [cx, cy] = TOWN_POS[heldTown(w)], y0 = Math.min(cy - 14, w.ppos.y - 13); if (fight) fight.foes = fight.foes.filter((f) => !L.includes(f));
    list.forEach((q, i) => {
      const f = L.find((u) => u.sp === q.sp); if (f) { L.splice(L.indexOf(f), 1); q.x = f.x; q.y = f.y; q.wait = 0; } else { q.x = cx + (i % 3) - 0.5; q.y = y0 - i * 0.4; for (let r = 0; r < 8 && !walkable(w, Math.floor(q.x), Math.floor(q.y)); r++) q.y -= 1; q.wait = i * 0.7; }
      q.path = findPath(w, q.x, q.y, q.x0, q.y0, 6000) || [];
    });
  }
  /** 빼앗긴 마을에 들어서면: 깃발 가까이 가면 마을을 건 싸움, 보초 눈에 띄면 그 둘레의 보초들과 */
  function garrisonCheck(w) {
    const p = w.player; if (fight || garGrace > 0 || !w.ppos || !p || !p.alive || p.at_war || p.asleep || p.trip) return;
    const g = garrison(w), d = (x, y) => dist(x, y, w.ppos.x, w.ppos.y); if (g.flag.on && d(g.flag.x, g.flag.y) < 5.5) startFight(w, "assault"); else if (g.guards.some((q) => d(q.x, q.y) < 5.5)) startFight(w, "patrol");
  }
  function startPatrol(w) {
    const g = garrison(w), P = w.ppos, L = g.guards.filter((q) => dist(q.x, q.y, P.x, P.y) < 13).sort((a, b) => dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y)).slice(0, 4); if (!L.length) return { ok: false, text: "아무도 없다." };
    fight = { kind: "patrol", town: g.tid, ids: L.map((q) => q.i), arena: [P.x, P.y], foes: [], allies: [], shots: [], warns: [], fx: [], t: 0, dur: 120, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0, foeName: "마왕군", myEls: myMagic(w), done: null };
    for (const q of L) { q.path = null; fSpawn(w, fight, q.role, q.x, q.y, foeKinds(w, "demon")); }
    ensureSpell(w); return { ok: true, text: "보초에게 들켰다." };
  }
  const campNear = (w, tid) => { const c = placeOf(FRONT, "camp"); return !!c && (A.campTown(w).id === tid || dist(c.x, c.y, ...TOWN_POS[tid]) < 55); };   /* 진지가 지키는 마을과 그 곁의 마을에는 병사들이 달려온다 (진지는 36칸 앞에 서지만 물가면 마른 땅으로 더 물러난다) */
  const campLost = (w) => { const t = w.towns[FRONT]; return !!(t && t.fallen && t.fell === w.day); };   /* 마을은 넘어갔는데 진지는 아직 북쪽에 있다 (다음 날 옮긴다) */
  /** 들이치는 때, 그 마을에서 함께 나설 사람: 경비와 싸움꾼, 그리고 겁 없는 사람 */
  const stormAt = (St) => St.day * 1440 + St.hour * 60;
  const stormFolk = (w, tid) => w.residents(tid, true).filter((n) => n.controller !== "player" && n.health > 3 && !n.ill && (JOBS[n.job].guard || JOBS[n.job].fighter || n.traits.bravery > 0.7));
  /** 그 군대에 짐을 부릴 곳: 마왕과 싸우는 군대는 전선 진지, 나라 군대는 맨 앞의 제 초소 (다 빼앗겼으면 모이는 마을의 길드) */
  function armySpot(w, id) {
    if (id === "camp") return w.war.active ? placeOf(FRONT, "camp") : null;
    const N = w.natWar; if (!N || ![N.a, N.b].includes(id)) return null;
    return warPosts(w).find((q) => q.kind === "post" && q.i === (id === N.a ? N.at - 1 : N.at)) || placeOf(A.frontTown(N, id), "guild");
  }
  const spotName = (w, q) => (q.kind === "guild" ? `${w.towns[q.town].name} 길드` : q.name);
  /** 싸우지 않는 사람도 거들 일: 군량 나르기 · 부리기, 먹을거리 넘기기 (길드 · 진지 · 초소) */
  function armyMenu(w, pl, add) {
    const e = ext(w), same = (q) => !!q && q.kind === pl.kind && q.town === pl.town && q.i === pl.i, m = (e.missions || []).find((x) => !x.done && x.type === "supply"), c = pl.kind === "guild" && w.towns[pl.town].crate;
    if (m && same(armySpot(w, m.crate.to))) add({ id: "supply:drop", label: "군량 전달하기", min: 20, e: 4, hint: m.what });
    const to = c && armySpot(w, c.to);
    if (to && !same(to)) add({ id: "supply:take", label: `군량 운반하기 (금화 ${c.fee})`, min: 10, e: 3, hint: `${A.cargoText(c.goods)} · ${spotName(w, to)}까지`, ok: !m, why: "이미 운반 중인 군량이 있다" });
    const id = pl.kind === "camp" ? "camp" : natSide(w); if (!id || !same(armySpot(w, id))) return;
    for (const k of Object.keys(e.inv)) if (e.inv[k] > 0 && ITEMS[k] && (ITEMS[k].food || k === "wheat")) { const q = A.armyBuy(w, id, k, e.inv[k], true); add({ id: "army:" + k, label: `${ITEMS[k].name} ${q.n || e.inv[k]}개 납품하기 (금화 ${(q.n || e.inv[k]) * q.price})`, min: 5, e: 0, hint: "군량으로 납품한다", ok: q.n > 0, why: "금고가 비었다" }); }
  }
  /** (x, y) 가까이에서 둘레가 트인 빈 땅 (싸움터 자리) */
  function openGround(w, x, y) {
    const open = (cx, cy) => { let k = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -5; dx <= 5; dx++) if (walkable(w, cx + dx, cy + dy) && !townAt(cx + dx, cy + dy)) k++; return k; };
    let best = [Math.floor(x), Math.floor(y)], bk = -1;
    for (let r = 0; r <= 12 && bk < 90; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy; if (!walkable(w, cx, cy)) continue;
      const k = open(cx, cy); if (k > bk) { bk = k; best = [cx, cy]; }
    }
    return [best[0] + 0.5, best[1] + 0.5];
  }
  function arenaFor(w, kind) {
    const p = w.player;
    if (kind === "frontline") { const c = placeOf(FRONT, "camp"); return openGround(w, c.x, c.y - 10); }
    const ch = ensureChain(w);
    const lost = !!heldTown(w);
    if (kind === "assault" && lost) { const g = garrison(w).flag; return [g.x, g.y + 3.6]; }   /* 빼앗긴 마을: 광장에 꽂힌 깃발 앞 */
    if (kind === "defend" && w.war.storm) { const [cx, cy] = TOWN_POS[w.war.storm.town]; return w.war.storm.town === FRONT ? [cx + 6.5, cy - 13.5] : openGround(w, cx + 4, cy - 15); }   /* 들이친 날: 마을 북쪽 문간. 바로 등 뒤로 대장간과 주막 지붕이 보인다 */
    if (kind === "defend" && lost) { const c = placeOf(FRONT, "camp"); return openGround(w, c.x, c.y - 6); }
    if (kind === "assault") { const nd = ch && ch.nodes[ch.at]; if (nd) return walkable(w, Math.floor(nd.x), Math.floor(nd.y + 4)) ? [nd.x + 0.5, nd.y + 4] : openGround(w, nd.x, nd.y + 4); const c = placeOf(FRONT, "camp"); return openGround(w, c.x, c.y - 12); }   /* 치러 갈 다음 거점 앞 */
    if (kind === "defend") { const nd = ch && ch.at > 0 && ch.nodes[ch.at - 1]; if (nd) return walkable(w, Math.floor(nd.x), Math.floor(nd.y - 5)) ? [nd.x + 0.5, nd.y - 5] : openGround(w, nd.x, nd.y - 5);   /* 우리 거점의 마계 쪽(북쪽): 적은 더 깊은 마계에서 온다 */ const T = TOWN_POS[FRONT]; return openGround(w, T[0], T[1] - 8); }   /* 지킬 곳: 마지막에 얻은 거점, 없으면 국경 마을 목책 앞 */
    const N = w.natWar, T = TOWN_POS[N.town], foeNat = natSide(w) === N.a ? N.b : N.a, q = warPosts(w).find((x) => x.kind === "post" && x.i === Math.min(N.at, 2));
    if (q) return openGround(w, q.x + 1, q.y + 5);   /* 지금 다투는 초소 앞 */
    const ft = Object.values(w.towns).filter((t) => t.nation === foeNat && TOWN_POS[t.id]).map((t) => TOWN_POS[t.id]);
    const [fx0, fy0] = ft.length ? ft.reduce((a, b) => (Math.hypot(b[0] - T[0], b[1] - T[1]) < Math.hypot(a[0] - T[0], a[1] - T[1]) ? b : a)) : [T[0], T[1] - 40];
    const d = Math.hypot(fx0 - T[0], fy0 - T[1]) || 1, ux = (fx0 - T[0]) / d, uy = (fy0 - T[1]) / d; // 적의 나라 쪽으로 마을 밖 들판
    return openGround(w, T[0] + ux * 18, T[1] + uy * 18);
  }
  /** 싸움에 나설 사람 모습: 적 나라 사람(없으면 아무 어른)을 본뜬다. 마왕군은 보랏빛 살결의 마물 */
  /* 군장: 전장에 나간 사람은 제 옷과 연장을 두고 나라가 준 것을 입고 든다. 옷 도안(designOf)과 같은 꼴이라 모든 몸짓에 그대로 입혀진다.
   * 싸움이 일인 사람은 사슬 갑옷에 나라 빛깔 겉옷(깃발의 가름 무늬), 불려 온 사람은 누비옷(빛깔은 제각각, 더러는 나라 빛깔로 물들인 것)에 창, 전투 마법사는 로브 그대로 지팡이, 사람을 고치는 이는 책이나 물약 */
  const QUILTS = [["#cdb88f", "#ad966c", "#dccaa4"], ["#b79a72", "#957a55", "#c9ae87"], ["#a9a184", "#878063", "#bfb799"], ["#9c8a78", "#7b6b5b", "#b2a08d"]], armyD = {};
  const tone = (hex, k) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(k < 0 ? parseInt(hex.slice(i, i + 2), 16) * (1 + k) : parseInt(hex.slice(i, i + 2), 16) + (255 - parseInt(hex.slice(i, i + 2), 16)) * k))).toString(16).padStart(2, "0")).join("");
  function armyDesign(w, nid, v) {   /* v: 누비옷 빛깔 0~3 · 4는 나라 빛깔, 사슬 갑옷은 -1 */
    const key = `${w.worldId}|${nid}|${v}`; if (armyD[key]) return armyD[key];
    const cr = A.crestIn(w, nid), mail = v < 0, base = mail ? ["#9aa0aa", "#7d838e", "#b4bac4"] : QUILTS[v] || [tone(cr.field, 0.3), tone(cr.field, 0.05), tone(cr.field, 0.45)];
    const cell = (i, j, H) => {
      const on = i >= 5 && i <= 14, belt = Math.round(H * 0.56);
      if (j === belt && i >= 4 && i <= 15) return i === 9 || i === 10 ? 6 : 5;   // 허리띠와 고리
      if (mail && on && j >= 1) {
        if (i === 5 || i === 14 || j >= H - 2) return 4;
        return (cr.pattern === "chief" && j <= 5) || (cr.pattern === "pale" && (i === 9 || i === 10)) || (cr.pattern === "bend" && Math.abs((i - 5) * 1.6 - j) < 1.3) ? 4 : 3;
      }
      if (mail) return (i + j * 2) % 4 === 0 ? 1 : (i + j) % 2 ? 0 : 2;
      if ((j <= 1 && i >= 4 && i <= 15) || j >= H - 2) return 3;
      const o = ((j >> 2) % 2) * 2; return i % 4 === o || j % 4 === 3 ? 1 : i % 4 === o + 1 ? 2 : 0;
    };
    const grid = (H) => { let s = ""; for (let j = 0; j < H; j++) for (let i = 0; i < 20; i++) s += cell(i, j, H); return s; };
    return (armyD[key] = { base: "tunic", cols: [...base, cr.field, cr.trim, "#5a4030", "#c8a45a"], f: grid(23), fw: 20, fh: 23, b: grid(25), bw: 20, bh: 25, field: cr.field });
  }
  /** 나라 빛깔 (docs/DIVERSITY.md 8장): 깃발 바탕색을 옷감에 어울리게 눅인 것. 그림이 옷 색을 고를 때 섞는다 */
  const clothC = {};
  function nationCloth(nid) { const w = curW; if (!w || !nid || !w.nations[nid]) return null; const k = `${w.worldId}|${nid}`; return clothC[k] || (clothC[k] = tone(A.crestIn(w, nid).field, 0.16)); }
  const townNation = (n) => (curW && curW.towns[n.town] ? curW.towns[n.town].nation : null);
  /** 전장에 나간 사람의 차림 (그림이 lookOf에서 겹쳐 쓴다). 전장에 있지 않으면 null */
  function armyLook(n) {
    const w = curW, nid = n.gear || (n.at_war && w && (w.towns[n.home] || w.towns[n.town] || {}).nation); if (!w || !nid || !w.nations[nid]) return null;
    const J = JOBS[n.job] || {}, pro = !!(J.fighter || J.guard) || n.role === "hero", mage = n.job === "mage", r = (k, m) => Math.floor(h2((n.look && n.look.no !== undefined ? n.look.no : n.id) + 7, k, 3) * m), v = pro ? -1 : r(31, 6) > 3 ? 4 : r(31, 6), d = armyDesign(w, nid, v), me = n.controller === "player";
    if (mage) return { war: "war" + nid + "|", over: "vest", overC: d.field, overD: null, held: "staff" };
    const hat = me || n.role === "hero" ? {} : [{ hat: "helmet" }, { hat: "helmet" }, { hat: "hood", hatC: "#8a909a" }, pro ? { hat: "helmet" } : { hat: "bandana", hatC: d.field }, pro ? { hat: null } : { hat: "hood", hatC: QUILTS[(v + 1) % 4][1] }, { hat: null }][r(32, 6)];
    return { war: `war${nid}${v}|`, top: "tunic", topD: d, over: null, overD: null, bottom: "pants", bottomD: null, cloth: d.field, apron: null, ...hat, ...(A.healsJob(n) ? {} : { held: pro ? ["sword", "spear", "sword"][r(33, 3)] : ["spear", "spear", "sword"][r(33, 3)] }) };
  }
  function soldierLook(w, nid, i, demon) {
    const pool = w.alive().filter((n) => A.isAdult(n) && n.controller !== "player" && (!nid || (w.towns[n.town] && w.towns[n.town].nation === nid)));
    const base = pool.length ? pool[(i * 7 + 3) % pool.length] : w.alive().find((n) => A.isAdult(n));
    const n = { ...base, id: -1000 - i - (demon ? 50 : 0), job: demon ? "mercenary" : i % 3 === 0 ? "guard" : "mercenary", role: null, title: null, gear: demon ? null : nid, look: { ...(base.look || {}), no: undefined } };
    if (demon) { n.race = A.RACES.dragonkin ? "dragonkin" : base.race; n.look = { ...n.look, skin: ["#7a5a9a", "#5a4a7a", "#8a4a6a"][i % 3], hair: "#20142a", eye: "#e05040" }; }
    return n;
  }
  /* 산적: 그 마을 근처에 최근(40일) 산적 소식이 있고 아직 아무도 몰아내지 않았을 때만, 마을 밖을 오래 걸으면 드물게 덮친다 */
  const nearTown = (w) => Object.keys(TOWN_POS).filter((id) => w.towns[id] && !w.towns[id].fallen).sort((a, b) => dist(w.ppos.x, w.ppos.y, ...TOWN_POS[a]) - dist(w.ppos.x, w.ppos.y, ...TOWN_POS[b]))[0];
  function banditNews(w, town) {
    const news = w.events.filter((e) => e && e.kind === "bandits" && e.town === town && w.day - e.day <= 40).pop();
    return !!news && !w.events.some((e) => e && (e.kind === "bandits_beaten" || e.kind === "bandit_raid") && e.town === town && e.day >= news.day);
  }
  function banditCheck(w, stepLen) {
    const p = w.player, e = ext(w);
    if (!p || fight || p.trip || p.at_war || !p.outside) return false;
    e.banditWalk = (e.banditWalk || 0) + stepLen;
    if (e.banditWalk < 40) return false;
    e.banditWalk = 0;
    const town = nearTown(w), hunt = (e.missions || []).some((m) => !m.done && m.type === "bandits" && m.town === town);   /* 산적을 찾아 나섰으면 더 잘 만난다 */
    if (!hunt && w.day - (e.banditDay ?? -99) < 7) return false;
    if (!town || dist(w.ppos.x, w.ppos.y, ...TOWN_POS[town]) > 60 || !banditNews(w, town)) return false;
    if (w.rng.next() > (hunt ? 0.6 : isNight(w) ? 0.2 : 0.1)) return false;
    e.banditDay = w.day;
    const ok = startFight(w, "bandit").ok;
    if (ok && root.Story && root.Story.onEpisode) root.Story.parley(w, town);   /* 칼을 뽑기 전에 말이 오간다 */
    return ok;
  }
  /** 굶주린 산적의 습격 (마을 안): 내 둘레 5칸쯤에서 다섯이 들이치고, 그 마을 경비가 둘까지 곁에서 싸운다 */
  function startRaid(w) {
    const tid = townAt(w.ppos.x, w.ppos.y), P = w.ppos, foes = [], allies = [];
    const spot = (r, a) => { for (let k = 0; k < 12; k++) { const x = P.x + Math.cos(a + k * 0.5) * r, y = P.y + Math.sin(a + k * 0.5) * r; if (walkable(w, Math.floor(x), Math.floor(y)) && MAP.solid[MAP.I(Math.floor(x), Math.floor(y))] < 0) return [x, y]; } return [P.x, P.y - r]; };
    for (let i = 0; i < 5; i++) { const [x, y] = spot(5, -Math.PI / 2 + (i - 2) * 0.45); foes.push({ x, y, hp: 2, max: 2, kind: "arrow", role: ROLES.bandit[i % ROLES.bandit.length], face: [0, 1], cd: 1.5 + Math.random() * 1.5, dir: i % 2 ? 1 : -1, frozen: 0, rooted: 0, burn: 0, n: { ...soldierLook(w, null, i + 30, false), job: "mercenary" } }); }
    for (const g of w.residents(tid, true).filter((n) => n.controller !== "player" && JOBS[n.job].guard && n.health > 3).slice(0, 2)) { const [x, y] = spot(2, Math.PI / 2 + allies.length); allies.push({ x, y, hp: 3, cd: 1 + Math.random(), n: g }); }
    fight = { kind: "raid", town: tid, arena: [P.x, P.y], foes, allies, shots: [], warns: [], fx: [], t: 0, dur: 150, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0, foeName: "산적", myEls: myMagic(w), done: null };
    ensureSpell(w);
    return { ok: true, text: "산적 떼가 마을을 습격했다." };
  }
  /** 습격 시각: 그 마을에 깨어 있으면 맞서 싸우고, 두 시간이 지나도록 없으면 마을 사람들끼리 맞는다 */
  function raidCheck(w) {
    const p = w.player, St = w.war.storm;
    if (St && !fight) {
      const T = w.towns[St.town], at = stormAt(St), now = absMin(w);
      if (!St.told) { St.told = true; log(w, `${St.small ? "마왕군 무리가 내려온다." : "마왕군 대군이 몰려온다."} ${clockText({ clock: St.hour * 60 })}쯤 ${St.small ? "약탈대가" : "마왕군이"} ${jo(T.name, "으로/로")} 쳐들어온다.`, "warn", "life"); }
      if (now >= at) {
        const [tx, ty] = TOWN_POS[St.town], here = p.alive && !p.asleep && !(p.jail > 0) && !p.trip && (p.at_war || dist(w.ppos.x, w.ppos.y, tx, ty) < 32);
        if (here && !(w.autoDays > 0)) { startFight(w, "defend"); log(w, `마왕군이 ${jo(T.name, "으로/로")} 쳐들어온다!`, "warn"); } else { A.stormEnd(w, false); log(w, St.small ? `약탈대가 ${T.name} 곳간을 털어 갔다.` : `${jo(T.name, "이/가")} 마왕군에게 넘어갔다.`, "warn", "life"); }
        return;
      }
    }
    if (fight || !w.raids) return;
    for (const [tid, r] of Object.entries(w.raids)) {
      const at = r.day * 1440 + r.hour * 60, now = absMin(w); if (now < at) continue;
      const here = p.alive && !p.asleep && !(p.jail > 0) && !p.trip && !p.at_war && townAt(w.ppos.x, w.ppos.y) === tid;
      if (here && now < at + 120) { delete w.raids[tid]; startFight(w, "raid"); log(w, `굶주린 산적 떼가 ${w.towns[tid].name}에 쳐들어왔다!`, "warn", "life"); return; }
      if (now >= at + 120) { const ev = A.raidResolve(w, tid); if (ev && p.town === tid) log(w, ev.text, ev.kind === "bandit_raid" ? "warn" : "good"); }
    }
  }
  /** 싸움 앞의 말: 말하는 동안 적은 서 있고(hold), 풀리면 덤비거나(가림막도 이때) 제 길로 걸어간다 */
  function holdFight(w, on) { const F = fight; if (!F || F.done) return; F.hold = !!on; if (on) F.cover = []; else placeCover(w, F, F.arena[0], F.arena[1] - 3); }
  function sendOff() { const F = fight; if (!F || F.done) return; F.done = "left"; F.doneT = 4.5; F.hold = false; F.cover = []; }
  /** 주민과의 결투: 둘이서만, 문밖에서. 창칼 든 이는 막아 가며, 마법사는 마법으로, 나머지는 맨몸으로 덤빈다 */
  function startBout(w, n, o = {}) {
    const p = w.player, k = n && walkers.get(n.id); if (fight || !k || !n.alive || !w.ppos || p.trip || p.at_war || p.jail > 0 || n.at_war || n.jail > 0 || !root.Story || !root.Story.onOpenTalk) return { ok: false };
    fW = w;
    const bd = insideBuilding(w); if (bd) { w.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 2.5 }; unstick(w); }
    const P = w.ppos; let at = null;
    for (let i = 0; i < 16 && !at; i++) { const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, x = P.x + Math.cos(a) * 3, y = P.y + Math.sin(a) * 2.6; if (walkable(w, Math.floor(x), Math.floor(y)) && MAP.solid[MAP.I(Math.floor(x), Math.floor(y))] < 0) at = [x, y]; }
    if (!at) return { ok: false };
    const J = JOBS[n.job], el = J.mage || n.job === "mage" ? Object.keys(EL()).find((q) => A.skillLv(n, "magic_" + q) > 0) : null, hp = Math.round((3 + n.traits.bravery * 3 + (J.fighter || J.guard ? 2 : 0)) * Math.max(1, weaponDmg(w) * 0.6));
    fight = { kind: "bout", why: o.why, arena: [P.x, P.y], foes: [{ x: at[0], y: at[1], hp, max: hp, kind: el || "arrow", role: el ? "shoot" : J.guard ? "shield" : "charge", face: [0, 1], cd: 1.2, dir: 1, frozen: 0, rooted: 0, burn: 0, n }], allies: [], cover: [], shots: [], warns: [], fx: [], t: 0, dur: 75, hits: 0, maxHit: 4, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: n.name, myEls: myMagic(w), done: null };
    ensureSpell(w); p.outside = !townAt(P.x, P.y); ext(w).facing = faceOf(at[0] - P.x, at[1] - P.y, "up");
    return { ok: true };
  }
  function startBandit(w) {
    const [ax, ay] = openGround(w, w.ppos.x, w.ppos.y - 3), foes = [];
    for (let i = 0; i < 3; i++) {
      let fx = ax + (i - 1) * 2.2, fy = ay - 3;
      for (let k = 0; k < 6 && !walkable(w, Math.floor(fx), Math.floor(fy)); k++) fy += 0.8;
      foes.push({ x: fx, y: fy, hp: 2, max: 2, kind: "arrow", role: ROLES.bandit[i], face: [0, 1], cd: 1.5 + Math.random() * 1.5, dir: i % 2 ? 1 : -1, frozen: 0, rooted: 0, burn: 0, n: { ...soldierLook(w, null, i + 30, false), job: "mercenary" } });
    }
    fight = { kind: "bandit", arena: [ax, ay + 3], /* 싸움터 가운데 = 산적이 선 탁 트인 땅 (예전엔 내 자리라, 땅이 멀면 산적이 좌우로 꼼짝 못 했다) */ foes, allies: [], shots: [], warns: [], fx: [], t: 0, dur: 120, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: "산적", myEls: myMagic(w), done: null };
    placeCover(w, fight, ax, ay);
    ensureSpell(w);
    /* 싸움 시작은 말로 알리지 않는다: 적이 보이고 싸움 띠가 뜬다 */
    return { ok: true, text: "산적이 습격했다." };
  }
  function startFight(w, kind) {
    fW = w;   /* 엮기 기록 등: 싸움 밖에서 부른 피해도 이 세계에 */
    const p = w.player; if (fight) return { ok: false, text: "이미 싸우는 중이다." };
    if (kind === "duel") return startDuel(w); // 마탑 학회 대련
    if (kind === "bandit") return startBandit(w);
    if (kind === "raid") return startRaid(w);
    if (kind === "patrol") return startPatrol(w);
    if (kind === "defend" || kind === "assault") return startSiege(w, kind);
    if (kind === "lord") return startLord(w);
    const isFront = kind === "frontline", foeNat = isFront ? "demon" : (natSide(w) === w.natWar.a ? w.natWar.b : w.natWar.a);
    const kinds = foeKinds(w, foeNat), [ax, ay] = arenaFor(w, kind), n = isFront ? 5 : 4, hp = isFront ? 4 : 3;
    w.ppos = { x: ax, y: ay + 3.5 }; if (!walkable(w, Math.floor(ax), Math.floor(ay + 3.5))) w.ppos = { x: ax, y: ay };   /* 화면(세로 12칸 남짓)에 나와 적이 함께 들어오게 */ ext(w).facing = "up"; p.outside = true;
    const foes = [], allies = [];
    for (let i = 0; i < n; i++) {
      let fx = ax + (i - (n - 1) / 2) * 2.2, fy = ay - 3.5 - (i % 2) * 1.0;
      for (let k = 0; k < 6 && !walkable(w, Math.floor(fx), Math.floor(fy)); k++) fy += 0.8; // 걸을 수 있는 칸에 세운다
      const role = (ROLES[isFront ? "demon" : battleStyle(w, foeNat) === "gun" ? "gun" : "def"])[i % 5] || "shoot", fh = role === "bat" ? 1.5 : hp + (role === "shield" ? 1 : 0);
      const fo = { x: fx, y: fy, hp: fh, max: fh, kind: kinds[i % kinds.length], role, beast: role === "charge" && isFront && i % 2 ? "boar" : null, face: [0, 1], cd: 1.2 + Math.random() * 1.5, dir: Math.random() < 0.5 ? -1 : 1, frozen: 0, rooted: 0, burn: 0, n: soldierLook(w, isFront ? null : foeNat, i, isFront) };
      foes.push(isFront ? demonLook(fo) : fo);   /* 마왕군은 마왕군 그림 · 마수 */
    }
    const myNat = isFront ? (w.towns[p.home] || {}).nation : natSide(w);
    for (let i = 0; i < 3; i++) allies.push({ x: ax + (i - 1) * 2.5, y: ay + 5, hp: 3, cd: 1 + Math.random(), n: soldierLook(w, myNat, i + 10, false) });
    fight = { kind, arena: [ax, ay], foes, allies, shots: [], warns: [], fx: [], t: 0, dur: 150, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: isFront ? "마왕군" : `${A.nationName(w, foeNat)} 병사`, myEls: myMagic(w), done: null };
    placeCover(w, fight, ax, ay); revealRealm(w, { x: ax, y: ay - 3 });
    ensureSpell(w);
    const what = kinds.map(battleStyleName).join("·");
    return { ok: true, text: "전장에 나섰다." };
  }
  /* 2단계 (docs/FIGHT_LAYOUT.md 4-4): 전선 값이 판을 정한다. 밀리면 마을 지키기(목책 · 물결 셋 · 틈 막기), 밀면 관문 치기(적 목책 · 대장 · 깃발) */
  const SIEGE = { defend: { dur: 100, gap: 3, breachMax: 3, waves: [["raider", "pounce", "raider", "shoot"], ["shield", "raider", "bat", "charge", "raider"], ["golem", "raider", "pounce", "raider", "bat", "web"]] },
    assault: { dur: 150, flagHp: 8, capHp: 14, slamR: 2.4 } };
  /* 마왕군 식구 그림 (tools/art_bld/realm_roster_gen.py): 역할 · 속성으로 고른다. 사람 그림 대신 */
  const OFFICER_EL = new Set(["fire", "frost", "storm", "shadow", "wind"]);
  function demonLook(f) {
    const r = f.role, k = f.kind;
    f.sp = r === "pounce" || r === "raider" ? "b_wolf" : r === "bat" ? "b_bat" : r === "web" ? "b_spider" : r === "golem" ? "b_golem"
      : r === "charge" ? (f.beast === "boar" ? "b_boar" : "s_spear") : r === "shield" ? "s_shield" : r === "shoot" ? (k === "arrow" || k === "gun" ? "s_archer" : "s_shaman")
      : r === "captain" ? (OFFICER_EL.has(k) ? "o_" + k : "boss_officer") : null;
    if (r === "bat") f.fly = true;
    return f;
  }
  function fSpawn(w, F, role, x, y, kinds) {
    let fy = y; for (let k = 0; k < 6 && !walkable(w, Math.floor(x), Math.floor(fy)); k++) fy += 0.8;
    const hp = role === "raider" ? 2 : role === "shield" ? 4 : role === "captain" ? SIEGE.assault.capHp : role === "lord" ? LORD.hp : role === "bat" ? 1.5 : role === "golem" ? 8 : 3;
    F.foes.push(demonLook({ x, y: fy, hp, max: hp, kind: role === "web" ? "web" : kinds[F.foes.length % kinds.length], role, beast: role === "charge" && Math.random() < 0.4 ? "boar" : null, face: [0, 1], cd: 1 + Math.random() * 1.5, dir: Math.random() < 0.5 ? -1 : 1, frozen: 0, rooted: 0, burn: 0, n: soldierLook(w, null, F.foes.length + 40, true) }));
  }
  function spawnWave(w, F, roles) { const [ax, ay] = F.arena, kinds = foeKinds(w, "demon"); roles.forEach((r, i) => fSpawn(w, F, r, ax + (i - (roles.length - 1) / 2) * 1.8, ay - 5 - (i % 2) * 0.8, kinds)); }
  function startSiege(w, kind) {
    const p = w.player, def = kind === "defend", [ax, ay] = arenaFor(w, kind), kinds = foeKinds(w, "demon");
    const my = def ? 3.5 : 2.5; w.ppos = { x: ax, y: ay + my }; if (!walkable(w, Math.floor(ax), Math.floor(ay + my))) w.ppos = { x: ax, y: ay }; ext(w).facing = "up"; p.outside = true;
    const myNat = (w.towns[p.home] || {}).nation, allies = [], storm = def && w.war.storm ? w.war.storm.town : null, small = storm && w.war.storm.small, lost = !!heldTown(w);
    if (storm) [...stormFolk(w, storm).slice(0, 5), ...(campNear(w, storm) ? w.alive().filter((n) => n.at_war && n !== p && !n.ill && n.health > 3).slice(0, 3) : [])].forEach((n, i) => allies.push({ x: ax + (i % 2 ? 1 : -1) * (2.2 + (i >> 1) * 2), y: ay + 3, hp: 4, cd: 1 + Math.random(), melee: i % 2 === 0, n }));   /* 마을이 들이닥친 날: 그 마을에서 나선 사람들과 진지의 병사 셋 */
    else if (!lost || p.at_war) for (let i = 0; i < 3; i++) allies.push({ x: ax + (i - 1) * 2.5, y: ay + 5, hp: 3, cd: 1 + Math.random(), melee: !def, n: soldierLook(w, myNat, i + 10, false) });   /* 치러 갈 때는 병사가 앞에 선다. 혼자 들어간 마을에서는 혼자다 */
    const S = SIEGE[kind];
    const ch = lost ? null : ensureChain(w), node = ch ? (def ? (ch.at > 0 ? ch.nodes[ch.at - 1] : null) : ch.nodes[ch.at]) : null;
    if (node) { revealRealm(w, { x: node.x, y: node.y - 1 }); revealRealm(w, { x: ax, y: ay }); }   /* 거점 싸움: 거점과 싸움터가 보이게 */
    fight = { kind, arena: [ax, ay], foes: [], allies, shots: [], warns: [], fx: [], t: 0, dur: S.dur, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: node && node.officer && !def ? node.officer : "마왕군", node: node ? node.id : null, myEls: myMagic(w), done: null, cover: [] };
    /* 목책 한 줄. 지키기: 내 앞, 처음부터 두 군데가 무너져 있다(E로 고친다). 관문: 적 앞, 가운데가 문 */
    const line = def ? ay + 1.2 : ay - 1.6; fight.line = line;   /* 화면(세로 12칸 남짓)에 깃발까지 들어오게 */
    /* 마을 앞에서 지킬 때는 그 마을 방벽 단계가 버티는 힘 (docs/TOWN_GROWTH.md 13): 2 말뚝 6 · 무너진 곳 없음, 3 말뚝 8 · 뚫림 한도 +1 · 활잡이 둘 */
    if (storm) Object.assign(fight, { storm, small, dur: small ? S.dur : 160 }); if (lost && !def) Object.assign(fight, { retake: true, town: heldTown(w) });
    const wl = storm ? wallLevelAt(w, storm) : def && !node && w.natWar ? wallLevelAt(w, w.natWar.town) : 1, smax = wl >= 3 ? 8 : wl >= 2 ? 6 : 4;
    fight.wallLv = wl; fight.breachMax = SIEGE.defend.breachMax + (wl >= 3 ? 1 : 0) + (storm && !small ? 2 : 0);
    if (wl >= 3) for (const sx of [-5, 5]) allies.push({ x: ax + sx, y: line + 0.9, hp: 4, cd: 0.5 + Math.random(), n: soldierLook(w, myNat, 20 + sx, false) });
    for (let x = -7; x <= 7.01; x += 0.9) {
      const cx = ax + x; if (!walkable(w, Math.floor(cx), Math.floor(line))) continue;
      if (!def && (Math.abs(x) < 1.2 || lost)) continue;
      fight.cover.push({ x: cx, y: line, kind: "stake", r: 0.42, max: smax, hp: def ? (wl < 2 && (Math.abs(x + 3.1) < 0.5 || Math.abs(x - 3.2) < 0.5) ? 0 : smax) : -1 });
    }
    if (def) { fight.waves = [...S.waves, ...(storm && !small ? [["raider", "charge", "raider", "shoot", "raider", "bat"]] : [])].map((r) => r.slice()); fight.waveN = fight.waves.length; fight.wave = 0; fight.breach = 0; spawnWave(w, fight, fight.waves.shift()); fight.wave = 1; }
    else {
      fight.foes.push({ x: ax, y: ay - 3.6, hp: S.flagHp, max: S.flagHp, kind: "none", role: "flag", face: [0, 1], cd: 99, dir: 1, frozen: 0, rooted: 0, burn: 0, n: null });
      fSpawn(w, fight, "captain", ax, ay - 2.6, node && node.el ? [node.el] : kinds); fight.foes[fight.foes.length - 1].cd = 2.5;   /* 요새 간부는 그 요새의 속성 */
      for (const [r, ox, oy] of [["shoot", -4, -2.4], ["web", 4, -2.4], ["pounce", -2.5, -0.2], ["shield", 0, -0.4], ["charge", 2.5, -0.2], ["bat", 0, -3.2]]) fSpawn(w, fight, r, ax + ox, ay + oy, kinds);
      fight.cover.push(...[[-5.5, 1.0, "rock"], [5, 1.4, "barrel"], [-2.5, 2.2, "crates"]].map(([ox, oy, k]) => ({ x: ax + ox, y: ay + oy, kind: k, r: k === "rock" ? 0.6 : 0.5, hp: k === "rock" ? -1 : 3 })).filter((c) => walkable(w, Math.floor(c.x), Math.floor(c.y))));
    }
    ensureSpell(w);
    return { ok: true, text: def ? "목책 앞에 섰다." : lost ? "광장의 깃발 앞에 섰다." : "관문 앞에 섰다." };
  }
  /** 지키기: 곁(1.6칸)의 상한 말뚝을 고친다. dry면 고칠 것이 있는지만 */
  function fightRepair(w, dry) {
    const F = fight; if (!F || F.done || F.kind !== "defend") return false;
    const c = (F.cover || []).filter((k) => k.kind === "stake" && k.hp < k.max && Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) < 1.6).sort((a, b) => a.hp - b.hp)[0];
    if (!c) return false; if (dry) return true;
    c.hp = c.max; pushFx(F.fx, { x: c.x, y: c.y, t: 0.3, ring: 0.6, color: "#ad8a68" }); feel("small"); return true;
  }
  /** 관문의 대장: 깃발 곁을 지키며 내려찍기(차오르는 둘레)와 속성 공격을 번갈아. 반쯤 다치면 졸개 둘을 부른다 */
  function captainStep(w, F, f, dt) {
    const me = w.ppos, d = Math.hypot(me.x - f.x, me.y - f.y), flag = F.foes.find((g) => g.role === "flag" && g.hp > 0), R = SIEGE.assault.slamR;
    if (f.wind > 0 && f.move === "shot" && !f.reaim && f.wind <= LEAD.late) { f.reaim = true; if (Math.random() >= LEAD.plain) f.aim = leadAt(F, me, f.wind + d / 9); }   /* 쏘기 직전에 한 번 더 고쳐 노린다 */
    if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { f.swing = 0.25; if (f.move === "slam") { pushFx(F.fx, { x: f.x, y: f.y, t: 0.35, ring: R, color: "#cc7a66" }); feel("medium"); if (d < R) fHitMe(w, "내려찍기"); } else fightFoeAttack(f, f.aim.x, f.aim.y); f.rec = 0.9; f.cd = 2.6; } return; }
    if (f.rec > 0) { f.rec -= dt; return; }
    if (!f.called && f.hp <= f.max / 2) { f.called = true; const kinds = foeKinds(w, "demon"); fSpawn(w, F, "charge", F.arena[0] - 1.5, F.line - 0.8, kinds); fSpawn(w, F, "charge", F.arena[0] + 1.5, F.line - 0.8, kinds); }
    if (d > 2.0 && (!flag || Math.hypot(f.x - flag.x, f.y - flag.y) < 4.5)) { const nx = f.x + (me.x - f.x) / d * 0.9 * dt, ny = f.y + (me.y - f.y) / d * 0.9 * dt; if (fWalk(w, nx, f.y)) f.x = nx; if (fWalk(w, f.x, ny)) f.y = ny; }
    f.cd -= dt;
    if (f.cd <= 0) { f.move = d < 3.2 ? "slam" : "shot"; f.wind = f.move === "slam" ? 1.0 : 0.6; f.aim = aimFor(F, me, f.wind + d / 9); f.reaim = false; f.cd = 9; if (f.move === "slam") F.warns.push({ type: "slam", f, r: R, t: 1.0, t0: 1.0 }); }
  }
  /* 엮기 (docs/MAGIC_COMBOS.md 3장): 먼저 건 상태 위에 다른 속성을 맞히면 터진다. 처음 터지면 ext.combosSeen에 적힌다(도감) */
  const COMBOS = [
    { id: "shatter", name: "얼음 깨기", st: "frozen", el: "storm", color: "#bfe4f4" },
    { id: "wildfire", name: "불길", st: "burn", el: "wind", color: "#f09a30" },
    { id: "vinefire", name: "덩굴 화염", st: "rooted", el: "fire", color: "#e0703a" },
    { id: "steam", name: "증기", st: "frozen", el: "fire", color: "#e8e4dc" },
  ];
  function fCombo(f, k) {
    const c = COMBOS.find((x) => x.el === k && (f[x.st] || 0) > 0); if (!c) return null;
    const near = (r) => fight.foes.filter((g) => g !== f && g.hp > 0 && g.role !== "flag" && Math.hypot(g.x - f.x, g.y - f.y) < r);
    let bonus = 0;
    if (c.id === "shatter") { f.frozen = 0; bonus = 3; for (const g of near(2.2)) { g.hp -= 1.5; g.hurt = 0.1; } }   // 얼음이 깨지며 둘레로 번진다
    else if (c.id === "wildfire") { bonus = 1; for (const g of near(2.6)) g.burn = Math.max(g.burn || 0, 3); }   // 불이 둘레로 옮겨붙는다
    else if (c.id === "vinefire") { bonus = 2; f.burn = Math.max(f.burn || 0, 4); }   // 묶인 채 크게 탄다
    else if (c.id === "steam") { f.frozen = 0; bonus = 0.5; for (const g of [f, ...near(3)]) { g.wind = 0; g.cd = Math.max(g.cd || 0, 2.5); } }   // 김: 적이 잠깐 나를 놓친다
    pushFx(fight.fx, { x: f.x, y: f.y - 0.6, t: 0.5, ring: 1.6, color: c.color }); feel("large");
    if (fW) { const e = ext(fW); e.combosSeen = e.combosSeen || {}; if (!e.combosSeen[c.id]) e.combosSeen[c.id] = fW.day; }
    if (f.role === "lord") f.broken = 2.2;   // 마왕은 엮기를 맞아야 휘청인다
    return { c, bonus };
  }
  /* 4단계 마왕성 결전 (docs/FIGHT_LAYOUT.md 4-4): 용사만, 병사들과 함께. 세 단계: ① 속성 무늬 ② 졸개를 부르고 바닥이 끓는다 ③ 엮기를 맞아야 휘청인다(그 밖엔 1/4만 들어간다). 지면 용사는 죽는다 */
  const LORD = { intro: 2.8, hp: 320, slamR: 3.0, call: 16, guard: 0.25 };   /* 피 320 (사용자: 마왕은 많이 어려워도 괜찮다). 60일 땐 4계층 마법 셋에 몇 초 만에 쓰러졌다 */
  const lordPhase = (f) => (f.hp > f.max * 2 / 3 ? 1 : f.hp > f.max / 3 ? 2 : 3);
  function startLord(w) {
    const p = w.player, ch = ensureChain(w); if (!ch) return { ok: false, text: "전쟁이 없다." };
    const c = ch.castle, [ax, ay] = walkable(w, Math.floor(c.x), Math.floor(c.y + 4)) ? [c.x + 0.5, c.y + 4] : openGround(w, c.x, c.y + 4), kinds = foeKinds(w, "demon");   /* 마왕성 바로 앞 (관문과 가까운 세계에서도 겹치지 않게 촘촘히) */
    w.ppos = { x: ax, y: ay + 2.3 }; revealRealm(w, { x: c.x, y: c.y - 1 }); revealRealm(w, { x: ax, y: ay }); ext(w).facing = "up"; p.outside = true;
    const mates = w.alive().filter((n) => n.at_war && n !== p && n.controller !== "player").slice(0, 4), allies = [];
    for (let i = 0; i < 4; i++) allies.push({ x: ax + (i - 1.5) * 1.6, y: ay + 3.3, hp: 4, cd: 1 + Math.random(), melee: true, n: mates[i] || soldierLook(w, (w.towns[p.home] || {}).nation, i + 10, false) });   /* 진지의 참전 주민이 원정대가 된다 */
    fight = { kind: "lord", arena: [ax, ay], foes: [], allies, shots: [], warns: [], fx: [], t: 0, dur: 240, hits: 0, maxHit: 6, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: A.lordName(w), node: "castle", realm: true, myEls: myMagic(w), done: null, cover: [], intro: LORD.intro };   /* 보스 등장 연출(LORD.intro초): 그동안 싸움 시계 · 손이 멈춘다 */
    fSpawn(w, fight, "lord", ax, ay - 1.8, kinds); const L = fight.foes[0]; L.cd = 2.5; L.callT = LORD.call;
    fSpawn(w, fight, "shield", ax - 2.6, ay - 0.6, kinds); fSpawn(w, fight, "shield", ax + 2.6, ay - 0.6, kinds);
    fight.cover.push(...[[-5, -1, "rock"], [5, -1, "rock"], [-4.5, 2.2, "rock"], [4.5, 2.2, "rock"]].map(([ox, oy, k]) => ({ x: ax + ox, y: ay + oy, kind: k, r: 0.6, hp: -1 })).filter((q) => walkable(w, Math.floor(q.x), Math.floor(q.y))));   /* 기둥: 긋기 · 탄을 피해 돌아 든다 */
    ensureSpell(w);
    return { ok: true, text: "마왕성 앞에 섰다." };
  }
  /* 마왕 무늬 (docs/FIGHT_LAYOUT.md 9-1, 참고: 아이작 · 데스 도어 · 컬트 오브 더 램 · 엔터 더 건전 · 메이플스토리 보스전).
   * 단계가 오를수록 무늬가 늘고 틈이 줄어든다. 같은 무늬는 잇달아 쓰지 않는다. 무늬마다 몸짓(pose)이 있다 */
  const LORD_MOVES = {
    slam:     { ph: 1, wind: 1.0, pose: "raise", near: true },   // 내려찍기: 발밑 둘레
    volley:   { ph: 1, wind: 0.7, pose: "cast" },                // 속성탄 부채꼴
    charge:   { ph: 1, wind: 0.9, pose: "raise" },               // 돌진 베기: 넓은 띠. 기둥에 부딪히면 휘청
    ring:     { ph: 1, wind: 0.8, pose: "cast" },                // 탄 고리: 틈으로 빠진다
    summon:   { ph: 2, wind: 0.9, pose: "summon" },              // 마수 · 졸개 부르기
    meteor:   { ph: 2, wind: 0.6, pose: "cast" },                // 운석: 내 자리를 쫓아 떨어진다
    sweep:    { ph: 2, wind: 0.8, pose: "cast" },                // 빛줄기 셋을 부채처럼
    blink:    { ph: 3, wind: 0.5, pose: "summon" },              // 그림자로 사라져 곁에 나타나 바로 내려찍기
  };
  const LORD_CD = { 1: 2.3, 2: 1.8, 3: 1.3 };
  /* 앞질러 노리기 (간부 · 마왕, 사용자: 내 움직임을 읽고, 방향 유도에 순순히 당하지 않게): 내 속도를 0.35초로 고르게 본 값(F.meV)으로
     공격이 닿을 때 내가 있을 곳을 노린다. 한 번 튼 척은 고른 속도를 거의 못 움직여 속지 않는다. 늘 앞지르면 멈춰 서서 거꾸로 속일 수 있어 3할은 지금 자리를 노린다 */
  const LEAD = { tau: 0.35, max: 3.2, plain: 0.3, late: 0.3, pillar: 0.7 };
  function leadAt(F, me, t) {
    const v = F.meV || { x: 0, y: 0 }; let dx = v.x * t, dy = v.y * t; const L = Math.hypot(dx, dy);
    if (L > LEAD.max) { dx *= LEAD.max / L; dy *= LEAD.max / L; }
    return { x: me.x + dx, y: me.y + dy };
  }
  const aimFor = (F, me, t) => (Math.random() < LEAD.plain ? { x: me.x, y: me.y } : leadAt(F, me, t));
  function lordPick(f, d, ph) {
    const pool = Object.keys(LORD_MOVES).filter((k) => LORD_MOVES[k].ph <= ph && k !== f.last && (k !== "slam" || d < LORD.slamR + 0.6) && (k !== "summon" || F_alive() < 6));
    const near = pool.filter((k) => LORD_MOVES[k].near);
    if (near.length && d < LORD.slamR + 0.6 && Math.random() < 0.55) return near[0];
    return pool[Math.floor(Math.random() * pool.length)] || "volley";
  }
  const F_alive = () => (fight ? fight.foes.filter((g) => g.hp > 0 && g.role !== "lord").length : 0);
  const fx = (F, spell, x, y, tx, ty) => pushFx(F.fx, { spell, x, y, tx: tx ?? x, ty: ty ?? y, t: 4, seed: Math.floor(Math.random() * 9999) });
  function lordStep(w, F, f, dt) {
    const me = w.ppos, d = Math.hypot(me.x - f.x, me.y - f.y), ph = lordPhase(f), R = LORD.slamR, kinds = foeKinds(w, "demon");
    if (f.broken > 0) { f.broken -= dt; f.dash = null; f.wind = 0; f.seq = null; return; }   // 휘청: 무릎 꿇는다
    if (f.dash) {   // 돌진 베기
      const nx = f.x + f.dash.vx * dt, ny = f.y + f.dash.vy * dt;
      if (!fWalk(w, nx, ny)) { f.dash = null; f.broken = 1.4; pushFx(F.fx, { x: f.x, y: f.y - 1, t: 0.4, ring: 1.4, color: "#efe3c4" }); feel("large"); return; }   // 기둥 · 벽에 부딪히면 휘청 (틈)
      f.x = nx; f.y = ny; if (Math.hypot(me.x - f.x, me.y - f.y) < 1.1) fHitMe(w, "돌진 베기");
      for (const a of F.allies) if (a.hp > 0 && Math.hypot(a.x - f.x, a.y - f.y) < 1.1) a.hp -= 1;
      if ((f.dash.t -= dt) <= 0) { f.dash = null; f.rec = 0.8; f.after = "slam"; }
      return;
    }
    if (f.seq && f.seq.length) {   // 이어지는 무늬 (운석 · 빛줄기 · 탄 고리 둘째 바퀴)
      f.seqT = (f.seqT || 0) - dt; if (f.seqT > 0) return; const st = f.seq.shift(); f.seqT = st.gap || 0.25; st.go(); if (!f.seq.length) { f.rec = ph === 3 ? 0.5 : 0.8; } return;
    }
    if (f.wind > 0) {
      f.wind -= dt; if (f.wind > 0) return;
      f.swing = 0.3;
      const m = f.move, lt = aimFor(F, me, 0.35), a0 = Math.atan2(lt.y - f.y, lt.x - f.x);   /* 탄은 날아가는 동안 내가 갈 곳으로 */
      if (m === "slam") { fx(F, "대지 분쇄", f.x, f.y); pushFx(F.fx, { x: f.x, y: f.y, t: 0.4, ring: R, color: "#b494b8" }); feel("large"); if (Math.hypot(me.x - f.x, me.y - f.y) < R) fHitMe(w, "내려찍기"); for (const a of F.allies) if (a.hp > 0 && Math.hypot(a.x - f.x, a.y - f.y) < R) a.hp -= 1; f.after = "slam"; f.rec = ph === 3 ? 0.5 : 0.9; }
      else if (m === "volley") { const n = ph === 1 ? 3 : 5; for (let i = 0; i < n; i++) fShoot(f.x, f.y - 1, a0 + (i - (n - 1) / 2) * 0.22, f.kind === "fire" ? "fireball" : "shade", "foe", f.kind === "fire" ? { boom: 1.1 } : {}); if (ph >= 2) f.seq = [{ gap: 0.45, go: () => { const a1 = Math.atan2(w.ppos.y - f.y, w.ppos.x - f.x); for (let i = 0; i < n; i++) fShoot(f.x, f.y - 1, a1 + (i - (n - 1) / 2) * 0.22 + 0.11, "shade", "foe"); } }]; else f.rec = 0.9; }
      else if (m === "charge") { const len = Math.min(9, d + 2.5); f.dash = { vx: Math.cos(f.aimA) * 10, vy: Math.sin(f.aimA) * 10, t: len / 10 }; }
      else if (m === "ring") { const ring = (off) => { for (let i = 0; i < 14; i++) fShoot(f.x, f.y - 1, off + i * Math.PI * 2 / 14, "shade", "foe"); }; fx(F, "심연의 낫", f.x, f.y); ring(0); f.seq = ph >= 3 ? [{ gap: 0.35, go: () => ring(Math.PI / 14) }, { gap: 0.35, go: () => ring(0) }] : [{ gap: 0.4, go: () => ring(Math.PI / 14) }]; }
      else if (m === "summon") { fx(F, "암흑 장막", f.x, f.y); const pick = ph >= 3 ? ["golem", "pounce"] : [Math.random() < 0.5 ? "pounce" : "web", "bat"]; pick.forEach((r, i) => fSpawn(w, F, r, f.x + (i ? 2.2 : -2.2), f.y + 1.2, kinds)); f.rec = 0.8; }   // 마수를 부른다
      else if (m === "meteor") { const n = ph >= 3 ? 6 : 4; f.seq = Array.from({ length: n }, (_, i) => ({ gap: 0.32, go: () => { const t = i ? w.ppos : leadAt(F, w.ppos, 0.9), x = t.x + (i ? (Math.random() - 0.5) * 2.5 : 0), y = t.y + (i ? (Math.random() - 0.5) * 2 : 0); F.warns.push({ type: "vent", meteor: true, x, y, r: 1.2, t: 0.9, t0: 0.9 }); } })); }
      else if (m === "sweep") { f.seq = [-0.5, 0, 0.5].map((o, i) => ({ gap: 0.3, go: () => { const t = leadAt(F, w.ppos, 0.4), a = Math.atan2(t.y - f.y, t.x - f.x) + (ph >= 3 ? o * 1.4 : o); F.warns.push({ type: "beam", x0: f.x, y0: f.y - 1, a, t: 0.75 }); } })); }
      else if (m === "blink") { fx(F, "그림자 걸음", f.x, f.y); const a = Math.random() * Math.PI * 2; let nx = me.x + Math.cos(a) * 2.2, ny = me.y + Math.sin(a) * 2.2; if (!fWalk(w, nx, ny)) { nx = me.x; ny = me.y - 2.2; } if (fWalk(w, nx, ny)) { f.x = nx; f.y = ny; } fx(F, "그림자 걸음", f.x, f.y); f.move = "slam"; f.last = "slam"; f.wind = 0.55; F.warns.push({ type: "slam", f, r: R, t: 0.55, t0: 0.55 }); return; }
      f.cd = LORD_CD[ph]; return;
    }
    if (f.rec > 0) { f.rec -= dt; if (f.rec <= 0) f.after = null; return; }
    if (ph >= 2 && (f.callT -= dt) <= 0) { f.callT = LORD.call; f.wind = 0; }
    if (d > 2.6 && Math.hypot(f.x - F.arena[0], f.y - F.arena[1]) < 6) { const v = ph === 3 ? 1.2 : 0.8, nx = f.x + (me.x - f.x) / d * v * dt, ny = f.y + (me.y - f.y) / d * v * dt; if (fWalk(w, nx, f.y)) f.x = nx; if (fWalk(w, f.x, ny)) f.y = ny; }
    f.cd -= dt; if (f.cd > 0) return;
    let m = lordPick(f, d, ph);
    const at = aimFor(F, me, LORD_MOVES[m].wind * 0.8 + 0.3), aA = Math.atan2(at.y - f.y, at.x - f.x);
    if (m === "charge" && Math.random() < LEAD.pillar) {   /* 돌진 길에 기둥이 있으면 대개 다른 수를 쓴다: 기둥으로 꾀어 휘청이게 하기가 늘 먹히지 않게 */
      const len = Math.min(9, d + 2.5); for (let s = 1; s <= len; s += 0.5) if (!fWalk(w, f.x + Math.cos(aA) * s, f.y + Math.sin(aA) * s)) { m = f.last === "volley" ? "ring" : "volley"; break; }
    }
    const M = LORD_MOVES[m]; f.move = m; f.last = m; f.wind = M.wind * (ph === 3 ? 0.8 : 1); f.cd = 9; f.aimA = aA;
    if (m === "slam") F.warns.push({ type: "slam", f, r: R, t: f.wind, t0: f.wind });
    if (m === "charge") F.warns.push({ type: "lane", f, a: f.aimA, len: Math.min(9, d + 2.5), wide: true, t: f.wind, t0: f.wind });
  }
  const fLive = () => (fight ? fight.foes.filter((f) => f.hp > 0) : []);
  function fNearest(x, y, list) { let best = null, bd = 1e9; for (const f of list) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } } return best; }
  /* 적의 한 번 공격 = 예고(wind, 머리 위 '!') → 공격 → 빈틈(rec, 멈춰 선다). 맞으면 비틀거리며(stag) 밀려나고, 예고 중에 맞으면 그 공격은 끊긴다.
   * (.claude/skills/design-action-combat · tune-enemy-ai: 읽을 수 있는 예고, 반격할 빈틈, 끊기) */
  const FOE = { wind: 0.5, rec: 0.6, stag: 0.35, push: 3.2, interruptCd: 1.1, closeRetreat: 1.0,
    chargeWind: 0.75, dashV: 11, dashLen: 7, bonk: 1.3, shieldWind: 0.55, turn: 1.6, guard: 0.35 };
  /* 적의 역할 (docs/FIGHT_LAYOUT.md 8): 돌격 = 띠로 예고하고 곧게 달려든다(막히면 멈칫) · 사수 = 가림막 뒤에서 쏜다 · 방패 = 앞을 막고 다가와 친다(옆 · 뒤가 빈다) */
  const ROLES = { demon: ["pounce", "shoot", "shield", "charge", "bat"], gun: ["shoot", "shield", "shoot", "charge"], bandit: ["charge", "shoot", "shoot"], def: ["shield", "shoot", "charge", "shoot"] };
  /* 가림막: 바위 · 상자 · 통은 탄과 걸음을 막는다(상자 · 통은 세 번 맞으면 부서진다). 풀숲은 막지 않고 숨겨 준다 */
  const COVER_SPOTS = [[-5.5, -1.8, "rock"], [-1.5, -1.2, "crates"], [2.5, -2.0, "rock"], [6, -1.0, "barrel"], [-3, 1.4, "barrel"], [3.8, 1.0, "rock"], [-7.5, 0.5, "bush"], [7.5, 2.0, "bush"]];
  function placeCover(w, F, ax, ay) {
    F.cover = [];
    for (const [ox, oy, kind] of COVER_SPOTS) {
      const x = ax + ox + (Math.random() - 0.5), y = ay + oy + (Math.random() - 0.5) * 0.6;
      if (!walkable(w, Math.floor(x), Math.floor(y)) || [...F.foes, ...F.allies, w.ppos].some((p) => Math.hypot(p.x - x, p.y - y) < 1.4)) continue;
      F.cover.push({ x, y, kind, r: kind === "bush" ? 1.3 : kind === "rock" ? 0.6 : 0.5, hp: kind === "crates" || kind === "barrel" ? 3 : -1 });
    }
  }
  const coverAt = (x, y, pad = 0) => (fight && fight.cover ? fight.cover.find((c) => c.kind !== "bush" && c.hp !== 0 && Math.hypot(x - c.x, (y - c.y) * 1.6) < c.r + pad) || null : null);
  const inBush = (x, y) => !!(fight && fight.cover && fight.cover.some((c) => c.kind === "bush" && Math.hypot(x - c.x, y - c.y) < c.r));
  const fWalk = (w, x, y) => walkable(w, Math.floor(x), Math.floor(y)) && !coverAt(x, y, 0.25) && !nodeAt(w, x, y);
  /* 구르기: 3칸, 짧게 무적. PC Shift(싸움 중), 휴대폰은 막대를 빠르게 두 번 */
  const ROLL = { len: 3, time: 0.2, inv: 0.3, cd: 0.8 };
  const FACE_V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function fightRoll(w, dx, dy) {
    const F = fight; if (!F || F.done || F.intro > 0 || (F.rollCd || 0) > 0 || F.root > 0) return false;
    if (!dx && !dy) [dx, dy] = F.dir || FACE_V[ext(w).facing] || [0, 1];
    const L = Math.hypot(dx, dy) || 1, v = ROLL.len / ROLL.time;
    F.roll = { vx: dx / L * v, vy: dy / L * v, t: ROLL.time }; F.inv = Math.max(F.inv, ROLL.inv); F.rollCd = ROLL.cd + ROLL.time; F.dir = [dx / L, dy / L];
    ext(w).facing = faceOf(dx, dy, ext(w).facing);
    pushFx(F.fx, { x: w.ppos.x, y: w.ppos.y, t: 0.25, ring: 0.5, color: "#cbb58e" });
    return true;
  }
  /** 싸움 중 카메라: 나와 적들 사이 (나 쪽으로 기울게) */
  function fightCam(w) {
    if (fight && fight.intro > 0) { const L = fight.foes.find((f) => f.role === "lord"); if (L) return { x: L.x, y: L.y - 2.2 }; }   /* 등장 연출: 마왕을 비춘다 */
    const live = fLive(); if (!fight || fight.done || !live.length || !w.ppos) return null;
    const cx = live.reduce((a, f) => a + f.x, 0) / live.length, cy = live.reduce((a, f) => a + f.y, 0) / live.length;
    const top = Math.min(w.ppos.y - 1.5, ...live.map((f) => f.y - (f.role === "lord" ? 4.8 : f.role === "captain" ? 3.3 : f.role === "flag" ? 2.6 : 1.6))), bot = Math.max(w.ppos.y + 0.6, cy);   /* 가장 위 머리와 내 발밑 사이 */
    return { x: w.ppos.x * 0.55 + cx * 0.45, y: Math.max(w.ppos.y - 4.5, (top + bot) / 2) };
  }
  /** 기본 공격이 노릴 적: 걷던(바라보는) 쪽 부채꼴 안에서 가까운 적, 없으면 가장 가까운 적 */
  function fAimTarget(w, list) {
    const me = w.ppos, d = (fight && fight.dir) || FACE_V[ext(w).facing] || [0, -1]; let best = null, bs = 1e9;
    for (const f of list) { const vx = f.x - me.x, vy = f.y - me.y, L = Math.hypot(vx, vy) || 1, dot = (vx * d[0] + vy * d[1]) / L; if (dot < 0.35) continue; const s = L * (1.6 - dot); if (s < bs) { bs = s; best = f; } }
    return best || fNearest(me.x, me.y, list);
  }
  let fW = null;
  let aimAt = null;   /* 겨눈 곳 (싸움 특기 한 번 동안만): { x, y, dx, dy } — 없으면 가까운 적에게 */   // 싸움 중인 세계 (맞은 적이 내 반대쪽으로 밀려나게: 내 자리는 그때그때 w.ppos)
  function fDamage(f, d, k, src) {
    if (f.role === "shield" && src && f.face && !(f.stag > 0)) {   /* 방패: 앞에서 온 것은 막는다 (마법 범위 · 땅은 막지 못한다) */
      const vx = src.x - f.x, vy = src.y - f.y, L = Math.hypot(vx, vy) || 1;
      if ((vx * f.face[0] + vy * f.face[1]) / L > FOE.guard) { pushFx(fight.fx, { x: f.x + f.face[0] * 0.7, y: f.y + f.face[1] * 0.7, t: 0.2, ring: 0.5, color: "#c8c8c8" }); feel("small"); return false; }
    }
    const cb = k && f.role !== "flag" ? fCombo(f, k) : null; if (cb) d += cb.bonus;
    if (f.role === "lord" && lordPhase(f) === 3 && !(f.broken > 0)) d *= LORD.guard;   /* 셋째 단계: 엮기 없이는 1/4만 */
    const E = EL(), opp = k && E[k] && E[k].opp === f.kind; f.hp -= d * (opp ? 1.5 : 1);
    if (f.role === "lord") { f.hurt = 0.1; feel(f.hp <= 0 ? "large" : "small"); pushFx(fight.fx, { kind: "hit", x: f.x, y: f.y - 1.4, t: 0.3, max: 0.3, el: k || null, seed: Math.floor(Math.random() * 9999) }); return; }   // 마왕은 밀리지도 끊기지도 않는다
    if (f.role === "flag" || f.role === "captain") {   /* 깃발은 꿈쩍 않고, 대장은 조금만 흔들린다 */
      f.hurt = 0.1; if (f.role === "captain") { f.stag = Math.max(f.stag || 0, 0.12); if (f.wind > 0 && f.move === "shot") { f.wind = 0; f.cd = FOE.interruptCd; } }
      feel(f.hp <= 0 ? "large" : "small"); pushFx(fight.fx, { kind: "hit", x: f.x, y: f.y - (f.role === "captain" ? 1 : 0.8), t: 0.3, max: 0.3, el: k || null, seed: Math.floor(Math.random() * 9999) }); return;
    } f.hurt = 0.1; f.sleep = 0;
    f.stag = FOE.stag; if (f.wind > 0) { f.wind = 0; f.cd = FOE.interruptCd; fight.warns = fight.warns.filter((a) => a.f !== f || a.type !== "lane"); pushFx(fight.fx, { x: f.x, y: f.y - 0.9, t: 0.3, ring: 0.7, color: "#efe3c4" });   /* 끊김: 글자 대신 옅은 고리 하나 */ }
    const fMe = fW && fW.ppos; if (fMe) { const dx = f.x - fMe.x, dy = f.y - fMe.y, L = Math.hypot(dx, dy) || 1; f.kx = dx / L * FOE.push; f.ky = dy / L * FOE.push; } feel(f.hp <= 0 ? "large" : "small"); pushFx(fight.fx, { kind: "hit", x: f.x, y: f.y - 0.5, t: k ? 0.34 : 0.26, max: k ? 0.34 : 0.26, el: k || null, seed: Math.floor(Math.random() * 9999) }); }
  function fShoot(x, y, a, kind, from, extra = {}) { const v = FS[kind] || 5; fight.shots.push({ x, y, ox: x, oy: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, from, life: 5, t: 0, ...extra }); }
  const fCur = (w) => { const e = ext(w); return fight && fight.myEls.some((m) => m.id === e.spell) ? e.spell : null; };
  const fLv = (w) => { const k = fCur(w); return k ? Math.max(1, A.skillLv(w.player, "magic_" + k)) : 1; };
  /** F/Space: 기본 공격 (무기를 쥐고 있으면 근접 베기 + 마력 반지 시 속성 검기; 주문/지팡이면 계층별 마법탄) */
  function fightAttack(w, aim) {
    if (!fight || fight.done || fight.intro > 0) return null; if (fight.fire > 0) return null;
    if (aim) { const dx = aim.x - w.ppos.x, dy = aim.y - w.ppos.y, L = Math.hypot(dx, dy); if (L > 0.1) fight.dir = [dx / L, dy / L]; }   /* 마우스 조작: 누른 쪽의 적을 친다 */
    const e = ext(w), held = (e.hot && e.hot[e.sel]) || "hand", it = ITEMS[held];
    const k = fCur(w), me = w.ppos, useMelee = !!(it && it.weapon) || !k, reach = it && it.weapon ? 2.0 : 1.7;
    const near = fLive().filter((g) => Math.hypot(g.x - me.x, g.y - me.y) < reach), f = useMelee && near.length ? fAimTarget(w, near) : fAimTarget(w, fLive()); if (!f) return null;
    if (!useMelee && k) {
      const tier = magicTier(w, k), lv = fLv(w);
      // 1계층 맨손 마법은 사거리·위력이 낮아 강철 검을 대체하지 않음; 지팡이 등급이 오를수록 본격 강화
      const dmg = tier === 1 ? (1.0 + 0.1 * (lv - 1)) : (1.25 + (tier - 1) * 0.55) * (1 + 0.12 * (lv - 1));
      fight.fire = tier === 1 ? 0.52 : Math.max(0.32, 0.44 - (tier - 2) * 0.03);
      const life = tier === 1 ? 0.95 : 2.0;
      fight.shots.push({ x: me.x, y: me.y - 0.5, ox: me.x, oy: me.y - 0.5, vx: 0, vy: 0, kind: "mine", from: "me", k, dmg, life, target: f });
      if (tier >= 4) {
        const f2 = fLive().find((g) => g !== f);
        if (f2) fight.shots.push({ x: me.x, y: me.y - 0.5, ox: me.x, oy: me.y - 0.5, vx: 0, vy: 0, kind: "mine", from: "me", k, dmg: dmg * 0.7, life, target: f2 });
      }
      return "주문 시전";
    }
    // 근접 공격: 빠른 연타(0.38초), 마력 소모 0, 적 예고 끊기 & 밀쳐내기
    fight.fire = it && it.weapon ? 0.38 : 0.48; G.onSwing && G.onSwing();
    if (Math.hypot(f.x - me.x, f.y - me.y) < reach) {
      const bm = !!(it && it.weapon && hasManaRing(w) && k);
      const baseDmg = Math.max(1, weaponDmg(w)) + (bm ? 1 : 0);
      if (fDamage(f, baseDmg, bm ? k : null, me) === false) return "막혔다";
      if (bm) {
        const E = EL();
        if (k === "fire") f.burn = Math.max(f.burn || 0, 2.5);
        else if (k === "frost") f.frozen = Math.max(f.frozen || 0, 1.2);
        else if (k === "storm") { const g2 = fLive().find((g) => g !== f && Math.hypot(g.x - f.x, g.y - f.y) < 3.2); if (g2) { fDamage(g2, 1, k); fight.fx.push({ x: g2.x, y: g2.y, t: 0.25, bolt: true, color: E.storm.color }); } }
        else if (k === "earth") fight.wall = Math.max(fight.wall || 0, 1.6);
        else if (k === "wind") fight.shots = fight.shots.filter((b) => b.from !== "foe" || Math.hypot(b.x - me.x, b.y - me.y) > 2.4);
        else if (k === "verdant") f.rooted = Math.max(f.rooted || 0, 1.6);
        else if (k === "light" && w.player.health < 10 && Math.random() < 0.3) { w.player.health = Math.min(10, w.player.health + 1); popHeal(w); }
        else if (k === "shadow") fight.inv = Math.max(fight.inv || 0, 0.45);
        return `${E[k].name} 검기!`;
      }
      return "베었다";
    }
    return "사거리 밖이다";
  }
  /** G/Z: 5계층 속성 특기 (마법이 없으면 돌진 베기) */
  /** 겨누기 모양 (docs/UI_MAGIC_BOOK.md 8): self 바로 · ring 내 둘레 · area 겨눈 곳 둘레 · target 겨눈 곳의 적 · line 그 방향으로 내달림.
   *  r = 범위(칸), range = 겨눌 수 있는 거리(칸) */
  const AIM_KIND = { ignite: "target", jail: "target", pit: "target", behind: "target", chain: "target", ward: "ring", leap: "ring", fear: "ring", mire: "area", cage: "area", sleep: "area", dash: "line" };
  const AIM_EL = { fire: "area", frost: "ring", storm: "target", earth: "ring", wind: "ring", verdant: "ring", light: "ring", shadow: "line" };
  function spellAim(w, si) {
    const s = spellInfo(spellSlots(w)[si]); if (!s) return null;
    const sp = s.sp, type = sp.kind ? AIM_KIND[sp.kind] || "self" : AIM_EL[s.el] || "self", tier = magicTier(w, s.el);
    const r = !sp.kind && s.el === "frost" ? sp.r + 1.5 : !sp.kind && s.el === "verdant" ? sp.r + 1.2 : sp.r || 1;
    const len = sp.kind === "dash" ? sp.r : !sp.kind && s.el === "shadow" ? (tier >= 3 ? 4 : 2.5) : 0;
    return { type, r: type === "target" ? 0.9 : r, range: type === "line" ? len : 6.5, el: s.el };
  }
  /** 특기. si(0~2)를 주면 장착한 마법 그 칸을 쓴다(칸마다 쿨이 따로 돈다). aim(세계 좌표)을 주면 그쪽으로 */
  function fightSpecial(w, si, aim) {
    if (!fight || fight.done || fight.intro > 0) return null;
    const slot = si >= 0 ? spellInfo(spellSlots(w)[si]) : null;
    if (si >= 0 && (!slot || !knowsSpell(w, slot.sp.name) || ((fight.specs || [])[si] || 0) > 0)) return null;
    if (!(si >= 0) && fight.spec > 0) return null;
    aimAt = null;
    const A0 = aim && slot ? spellAim(w, si) : null;
    if (A0 && A0.type !== "self" && A0.type !== "ring") {
      const dx = aim.x - w.ppos.x, dy = aim.y - w.ppos.y, L = Math.hypot(dx, dy);
      if (L > 0.2) { const k2 = Math.min(1, A0.range / L); aimAt = { x: w.ppos.x + dx * k2, y: w.ppos.y + dy * k2, dx: dx / L, dy: dy / L }; ext(w).facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"; }
    }
    if (slot) ext(w).spell = slot.el;   /* 기본 공격(마법탄)도 마지막에 쓴 속성을 따른다 */
    const k = slot ? slot.el : fCur(w), lv = slot ? Math.max(1, A.skillLv(w.player, "magic_" + k)) : fLv(w), me = w.ppos, E = EL();
    if (!k) {
      const d = Math.max(1, weaponDmg(w)) + lv;
      fight.spec = Math.max(2.5, 5 - (lv - 1) * 0.6);
      for (const f of fLive()) if (Math.hypot(f.x - me.x, f.y - me.y) < 2.6) fDamage(f, d, null);
      fight.fx.push({ x: me.x, y: me.y, t: 0.4, ring: 2.6, color: "#e8e8e8" });
      return "휘둘러 베기!";
    }
    const sp = slot ? slot.sp : spellOf(w, k) || { tier: magicTier(w, k), name: E[k].special, cd: 5, mul: 1.2, r: 2.6 }, tier = slot && !sp.kind ? sp.tier : magicTier(w, k);
    const n0 = fight.fx.length, me0 = { x: me.x, y: me.y };
    const d = Math.max(1, Math.round((1.5 + lv * 0.6) * sp.mul * 10) / 10), cd = Math.max(2.2, sp.cd - (lv - 1) * 0.35);
    if (slot) { fight.specs = fight.specs || [0, 0, 0]; fight.specs[si] = cd; } else fight.spec = cd;
    if (sp.kind) moreSpell(w, sp, k, tier, d);
    else if (k === "fire") {
      const f = aimAt ? { x: aimAt.x, y: aimAt.y } : fNearest(me.x, me.y, fLive());   /* 겨눈 곳 둘레가 탄다 */
      if (f) {
        fight.fx.push({ x: f.x, y: f.y, t: 0.55, ring: sp.r, color: E.fire.color });
        if (tier >= 5) fight.fx.push({ x: f.x, y: f.y, t: 0.5, column: true, color: E.fire.color });
        for (const g of fLive()) if (Math.hypot(g.x - f.x, g.y - f.y) < sp.r) { fDamage(g, d, k); g.burn = 2 + tier; }
      }
    } else if (k === "frost") {
      fight.fx.push({ x: me.x, y: me.y, t: 0.5, ring: sp.r, color: E.frost.color });
      for (const g of fLive()) {
        if (tier >= 3 || Math.hypot(g.x - me.x, g.y - me.y) < sp.r + 1.5) {
          g.frozen = 1.8 + tier * 0.6 + lv * 0.3;
          if (tier >= 2 || g.kind === "fire") fDamage(g, tier >= 4 ? d : Math.max(1, d * 0.6), k);
        }
      }
    } else if (k === "storm") {
      const cnt = Math.min(fLive().length, tier + 1);
      const o = aimAt || me;   /* 겨눈 곳에서 가까운 적부터 */
      fLive().sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y)).slice(0, cnt).forEach((g) => {
        fDamage(g, d, k);
        fight.fx.push({ x: g.x, y: g.y, t: 0.4, bolt: true, color: E.storm.color });
        if (tier >= 5) fight.fx.push({ x: g.x, y: g.y, t: 0.45, ring: 1.5, color: E.storm.color });
      });
    } else if (k === "earth") {
      fight.wall = 2.5 + tier * 0.9 + lv * 0.3;
      if (tier >= 2) {
        fight.fx.push({ x: me.x, y: me.y, t: 0.45, ring: sp.r, color: E.earth.color });
        for (const g of fLive()) if (Math.hypot(g.x - me.x, g.y - me.y) < sp.r) fDamage(g, d * 0.85, k);
      }
    } else if (k === "wind") {
      fight.shots = fight.shots.filter((b) => b.from !== "foe" || (tier === 1 && Math.hypot(b.x - me.x, b.y - me.y) > sp.r));
      if (tier >= 3) fight.warns.length = 0;
      fight.fx.push({ x: me.x, y: me.y, t: 0.5, ring: sp.r, color: E.wind.color });
      if (tier >= 2) for (const g of fLive()) if (Math.hypot(g.x - me.x, g.y - me.y) < sp.r) fDamage(g, d * 0.75, k);
    } else if (k === "verdant") {
      fight.fx.push({ x: me.x, y: me.y, t: 0.5, ring: sp.r, color: E.verdant.color });
      for (const g of fLive()) {
        if (tier >= 3 || Math.hypot(g.x - me.x, g.y - me.y) < sp.r + 1.2) {
          g.rooted = 2.0 + tier * 0.6 + lv * 0.3;
          if (tier >= 2) fDamage(g, d * 0.75, k);
        }
      }
      if (tier >= 5 && w.player.health < 10) { w.player.health = Math.min(10, w.player.health + 1); popHeal(w); }
    } else if (k === "light") {
      if (fight.hits > 0) fight.hits = Math.max(0, fight.hits - (tier >= 5 ? 2 : 1));
      const h0 = w.player.health, heal = tier >= 5 ? 3 : tier >= 3 ? 2 : 1;
      w.player.health = Math.min(10, w.player.health + heal);
      if (w.player.health > h0) popHeal(w);
      pushFx(fight.fx, { x: me.x, y: me.y, t: 0.6, ring: sp.r, color: E.light.color });
      if (tier >= 4) for (const g of fLive()) if (Math.hypot(g.x - me.x, g.y - me.y) < sp.r) fDamage(g, d * 0.8, k);
    } else if (k === "shadow") {
      const dir = aimAt ? [aimAt.dx, aimAt.dy] : { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[ext(w).facing] || [0, -1];
      const step = tier >= 3 ? 4 : 2.5, nx = me.x + dir[0] * step, ny = me.y + dir[1] * step;
      if (walkable(w, Math.floor(nx), Math.floor(ny))) w.ppos = { x: nx, y: ny };
      fight.inv = 0.8 + tier * 0.25;
      if (tier >= 2) {
        const f = fNearest(w.ppos.x, w.ppos.y, fLive());
        if (f && Math.hypot(f.x - w.ppos.x, f.y - w.ppos.y) < sp.r) fDamage(f, d, k);
      }
    }
    if (root.SFX && root.SFX.SPELLS[sp.name]) {   /* 마법 그림(spellfx.js)이 있으면 옛 고리·기둥 대신 그 마법 그림 한 벌을 띄운다 */
      for (let i = Math.min(n0, fight.fx.length); i < fight.fx.length; i++) if (!fight.fx[i].kind) fight.fx[i].alt = true;
      const f = fNearest(me0.x, me0.y, fLive()), moved = k === "shadow" || MOVES[sp.kind], to = moved ? w.ppos : aimAt || f || { x: me0.x + 2, y: me0.y };
      pushFx(fight.fx, { spell: sp.name, x: me0.x, y: me0.y, tx: to.x, ty: to.y, t: 4, seed: Math.floor(Math.random() * 9999) });
    }
    aimAt = null;
    return `[${tier}계층] ${sp.name}!`;
  }
  const MOVES = { dash: 1, leap: 1, behind: 1 };
  function healMe(w, n) { const p = w.player, h0 = p.health; p.health = Math.min(10, p.health + n); if (p.health > h0) popHeal(w); }
  /** 바라보는 쪽으로 dist칸 내달린다(막히면 거기서 멈춤). 지나간 길 [처음,끝] */
  function fDash(w, dist, aim) {
    const dir = aim ? [aim.dx, aim.dy] : { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[ext(w).facing] || [0, -1], a = { x: w.ppos.x, y: w.ppos.y };
    let x = a.x, y = a.y;
    for (let s = 0.25; s <= dist; s += 0.25) { const nx = a.x + dir[0] * s, ny = a.y + dir[1] * s; if (!walkable(w, Math.floor(nx), Math.floor(ny))) break; x = nx; y = ny; }
    w.ppos = { x, y }; return [a, { x, y }];
  }
  const segDist = (g, [a, b]) => { const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1, t = clamp(((g.x - a.x) * vx + (g.y - a.y) * vy) / L2, 0, 1); return Math.hypot(g.x - a.x - vx * t, g.y - a.y - vy * t); };
  /** 속성다운 마법 25개의 쓰임 (pack-magic.js MORE). kind 하나가 한 갈래 */
  function moreSpell(w, sp, k, tier, d) {
    const F = fight, me = w.ppos, live = fLive(), near = aimAt ? fNearest(aimAt.x, aimAt.y, live) : fNearest(me.x, me.y, live), ctr = aimAt || near;   /* 겨눈 곳이 있으면 거기 둘레·거기서 가까운 적 */
    const around = (x, y, r) => live.filter((g) => Math.hypot(g.x - x, g.y - y) < r);
    switch (sp.kind) {
      case "ignite": if (near) { fDamage(near, d, k); near.burn = 4 + tier; near.fear = 2 + tier * 0.3; near.wind = 0; } break;
      case "ward": F.ward = { t: 4 + tier * 0.5, r: sp.r }; for (const g of around(me.x, me.y, sp.r)) { fDamage(g, d, k); g.burn = 2; } break;
      case "dash": { const path = fDash(w, sp.r, aimAt); F.inv = Math.max(F.inv, 0.4);
        for (const g of live) if (segDist(g, path) < 1.2) { if (d > 0 && sp.mul > 0) fDamage(g, d, k); if (k === "fire") g.burn = 2 + tier; if (k === "storm") g.stag = 1.2 + tier * 0.2; }
        break; }
      case "mire": if (ctr) for (const g of around(ctr.x, ctr.y, sp.r)) { g.slowF = 3 + tier * 0.6; fDamage(g, d, k); } break;
      case "armor": F.armor = sp.n || 2; F.armorT = 10; F.armorEl = k; break;
      case "jail": if (near) { fDamage(near, d, k); near.frozen = 3.5 + tier * 0.5; } break;
      case "chain": if (near) [near, ...live.filter((g) => g !== near).sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y)).slice(0, 2)].forEach((g) => { fDamage(g, d, k); g.stag = 1.6 + tier * 0.3; }); break;
      case "pit": if (near) { fDamage(near, d, k); near.rooted = 2.5 + tier * 0.4; } break;
      case "cage": if (ctr) for (const g of around(ctr.x, ctr.y, sp.r)) { fDamage(g, d, k); g.rooted = 2.5 + tier * 0.4; } break;
      case "haste": F.haste = 6 + tier; break;
      case "leap": for (const g of around(me.x, me.y, sp.r)) { fDamage(g, d, k); const dx = g.x - me.x, dy = g.y - me.y, L = Math.hypot(dx, dy) || 1; g.kx = dx / L * 9; g.ky = dy / L * 9; }
        fDash(w, 3); F.inv = Math.max(F.inv, 0.5); break;
      case "regen": F.regen = sp.n || 6; F.regenAcc = 0; break;
      case "sleep": if (ctr) for (const g of around(ctr.x, ctr.y, sp.r)) { g.sleep = 4 + tier * 0.5; g.wind = 0; } break;
      case "cleanse": F.slow = 0; F.root = 0; healMe(w, 1); break;
      case "fade": F.inv = Math.max(F.inv, 1.6 + tier * 0.25); break;
      case "fear": for (const g of around(me.x, me.y, sp.r)) { g.fear = 2.5 + tier * 0.4; g.wind = 0; } break;
      case "behind": if (near) { const dx = near.x - me.x, dy = near.y - me.y, L = Math.hypot(dx, dy) || 1, nx = near.x + dx / L * 1.2, ny = near.y + dy / L * 1.2;
        if (walkable(w, Math.floor(nx), Math.floor(ny))) w.ppos = { x: nx, y: ny }; fDamage(near, d, k); near.stag = 1; F.inv = Math.max(F.inv, 0.8); } break;
    }
  }
  /** X: 익힌 속성을 돌아가며 고른다 */
  function fightCycle(w) { const e = ext(w), mm = fight ? fight.myEls : myMagic(w); if (!mm.length) return null; const i = mm.findIndex((m) => m.id === e.spell); e.spell = mm[(i + 1) % mm.length].id; return `${EL()[e.spell].name} 마법으로`; }
  function fHitMe(w, why) {
    if (!fight || fight.inv > 0 || fight.done) return false;
    if (fight.armor > 0) {   /* 갑옷(얼음·돌·나무껍질·빛): 한 번 막고 하나 줄어든다. 나무껍질은 가까운 적을 가시로 찌른다 */
      fight.armor--; fight.inv = 0.5; feel("small"); pushFx(fight.fx, { x: w.ppos.x, y: w.ppos.y - 0.6, t: 0.3, ring: 0.8, color: (EL()[fight.armorEl] || {}).color || "#e8e4dc" });
      if (fight.armorEl === "verdant") { const f = fNearest(w.ppos.x, w.ppos.y, fLive()); if (f && Math.hypot(f.x - w.ppos.x, f.y - w.ppos.y) < 2.5) fDamage(f, 1, "verdant"); }
      return false;
    }
    const p = w.player; fight.hits++; fight.inv = 0.9; p.health = Math.max(0, p.health - 1); feel("medium"); G.meFlash = 0.1; G.onHurt && G.onHurt(why || "공격");
    if (fight.hits >= fight.maxHit || p.health <= 0) endFight(w, "down");
    return true;
  }
  function fightFoeAttack(f, tx, ty) {
    const a = Math.atan2(ty - f.y, tx - f.x), k = f.kind;
    if (k === "arrow") { f.cd = 1.8 + Math.random(); for (const d of [-0.15, 0, 0.15]) fShoot(f.x, f.y, a + d, "arrow", "foe"); }
    else if (k === "gun") { f.cd = 2.4 + Math.random(); fight.warns.push({ type: "aim", f, a, t: 0.7 }); }
    else if (k === "fire") { f.cd = 2.2 + Math.random(); fShoot(f.x, f.y, a, "fireball", "foe", { boom: Math.min(1.6, Math.hypot(tx - f.x, ty - f.y) / FS.fireball) }); }
    else if (k === "frost") { f.cd = 2 + Math.random(); for (let d = -2; d <= 2; d++) fShoot(f.x, f.y, a + d * 0.14, "shard", "foe"); }
    else if (k === "storm") { f.cd = 2.5 + Math.random(); fight.warns.push({ type: "bolt", x: tx, y: ty, t: 0.8 }); }
    else if (k === "earth") { f.cd = 2.2 + Math.random(); fight.warns.push({ type: "rock", x: tx + (Math.random() - 0.5) * 1.5, y: ty + (Math.random() - 0.5) * 1.5, t: 0.95 }); }
    else if (k === "wind") { f.cd = 1.9 + Math.random(); for (const c of [-1, 1]) fShoot(f.x, f.y, a - c * 0.5, "blade", "foe", { curve: c }); }
    else if (k === "verdant") { f.cd = 2.2 + Math.random(); for (let i = 0; i < 2; i++) fight.warns.push({ type: "root", x: tx + (Math.random() - 0.5) * 3, y: ty + (Math.random() - 0.5) * 2, t: 0.9 }); }
    else if (k === "light") { f.cd = 2.8 + Math.random(); fight.warns.push({ type: "beam", x0: f.x, y0: f.y, a, t: 0.8 }); }
    else if (k === "shadow") { f.cd = 1.6 + Math.random(); fShoot(f.x, f.y, a, "shade", "foe"); }
    else if (k === "web") { f.cd = 2.4 + Math.random(); fShoot(f.x, f.y, a, "web", "foe"); }   // 거미줄: 맞으면 느려진다
    else { f.cd = 2; fShoot(f.x, f.y, a, "seek", "foe"); }
  }
  /** 실시간: 화면이 매 프레임 부른다 */
  function updateFight(w, dt) {
    if (!fight) return; const F = fight, me = w.ppos, p = w.player;
    if (F.hold) return;   /* 아직 말이 오가는 중 */
    if (F.done) { G.meFlash = Math.max(0, G.meFlash - dt); F.doneT -= dt; if (F.done === "left") for (const f of F.foes) { const v = 2.8 * dt, ok = (x, y) => walkable(w, Math.floor(x), Math.floor(y)); if (ok(f.x, f.y - v - 0.3)) f.y -= v; else { if (!ok(f.x + f.dir * (v + 0.3), f.y)) f.dir *= -1; f.x += f.dir * v; } }   /* 말로 끝났다: 걸어서 물러간다 */ if (F.done === "won" && F.kind !== "lord") for (const f of F.foes) if (f.hp > 0 && f.role !== "flag") { f.wind = 0; f.y -= 5.5 * dt; }   /* 이기면 남은 적은 달아난다 */ if (F.doneT <= 0) { fight = null; if (w.player && w.player.at_war && w.player.alive) syncPos(w); } return; } // 전선 복무 중이면 진지로 돌아온다
    if (!p || !p.alive || !me) { fight = null; return; }
    if (F.intro > 0) { F.intro -= dt; return; }   /* 등장 연출 동안은 아무도 움직이지 않는다 */
    F.t += dt; F.inv = Math.max(0, F.inv - dt); F.spec = Math.max(0, F.spec - dt); if (F.specs) for (let i = 0; i < 3; i++) F.specs[i] = Math.max(0, F.specs[i] - dt); F.fire = Math.max(0, F.fire - dt); F.wall = Math.max(0, F.wall - dt);
    F.rollCd = Math.max(0, (F.rollCd || 0) - dt);
    revealRealm(w);   /* 마계 안에서 싸우면 싸우는 곳 둘레가 열린다 */
    if (F.roll) {   /* 구르기: 막히면 거기서 멈춘다 */
      const nx = me.x + F.roll.vx * dt, ny = me.y + F.roll.vy * dt;
      if (fWalk(w, nx, me.y)) w.ppos.x = nx; if (fWalk(w, w.ppos.x, ny)) w.ppos.y = ny;
      if ((F.roll.t -= dt) <= 0) F.roll = null;
    }
    if (dt > 0) { const pv = F.meP || me, k = 1 - Math.exp(-dt / LEAD.tau), v0 = F.meV || { x: 0, y: 0 }; F.meV = { x: v0.x + ((me.x - pv.x) / dt - v0.x) * k, y: v0.y + ((me.y - pv.y) / dt - v0.y) * k }; F.meP = { x: me.x, y: me.y }; }   /* 앞질러 노리기용 내 속도 */
    G.meFlash = Math.max(0, G.meFlash - dt);   // 흔들림은 tickFx가 trauma로 줄인다
    if (F.haste > 0) F.haste -= dt; if (F.armorT > 0 && (F.armorT -= dt) <= 0) F.armor = 0; if (F.ward && (F.ward.t -= dt) <= 0) F.ward = null;
    if (F.regen > 0) { F.regen -= dt; F.regenAcc = (F.regenAcc || 0) + dt; if (F.regenAcc >= 2) { F.regenAcc -= 2; healMe(w, 1); } }
    for (const f of F.foes) if (f.hurt > 0) f.hurt = Math.max(0, f.hurt - dt);
    if (Math.hypot(me.x - F.arena[0], me.y - F.arena[1]) > 18) { endFight(w, "fled"); return; }
    // 적: 거리를 두고 좌우로 움직이며 나(또는 가까운 아군)를 노린다
    fW = w;
    for (const f of fLive()) {
      if (f.role === "flag") continue;
      if (f.burn > 0) { f.burn -= dt; f.hp -= dt * 0.5; }
      if (F.kind === "defend" && f.y > F.line + 2.5) {   // 목책을 넘어 마을로 들이쳤다
        f.hp = 0; F.breach = (F.breach || 0) + 1; if (F.storm) burnNext(w, F.storm); pushFx(F.fx, { x: f.x, y: f.y, t: 0.4, ring: 1, color: "#e0604a" }); feel("medium");
        if (F.breach >= (F.breachMax || SIEGE.defend.breachMax)) { endFight(w, "breached"); return; }
        continue;
      }
      if (f.kx || f.ky) {   // 밀려남 (빠르게 잦아든다)
        const nx = f.x + f.kx * dt, ny = f.y + f.ky * dt;
        if (fWalk(w, nx, f.y)) f.x = nx; if (fWalk(w, f.x, ny)) f.y = ny;
        const dmp = Math.max(0, 1 - dt * 9); f.kx *= dmp; f.ky *= dmp; if (Math.hypot(f.kx, f.ky) < 0.05) f.kx = f.ky = 0;
      }
      if (f.swing > 0) f.swing -= dt;   /* 치는 몸짓(그림 atk1) 남은 시간 */
      if (f.frozen > 0) { f.frozen -= dt; continue; }
      if (f.rooted > 0) { f.rooted -= dt; continue; }
      if (f.stag > 0) { f.stag -= dt; continue; }   // 비틀거림: 움직이지도 쏘지도 못한다
      if (f.sleep > 0) { f.sleep -= dt; continue; }   // 졸음(꽃가루): 맞으면 깬다
      if (f.fear > 0) {   // 겁먹음(공포·점화): 쏘지 않고 나에게서 달아난다
        f.fear -= dt; const dd = Math.hypot(f.x - me.x, f.y - me.y) || 1, nx = f.x + (f.x - me.x) / dd * 2.2 * dt, ny = f.y + (f.y - me.y) / dd * 2.2 * dt;
        if (fWalk(w, nx, f.y) && Math.abs(nx - F.arena[0]) < 7) f.x = nx; if (fWalk(w, f.x, ny)) f.y = ny; continue;
      }
      if (f.slowF > 0) { f.slowF -= dt; f.slowAcc = (f.slowAcc || 0) + 0.4; if (f.slowAcc < 1) continue; f.slowAcc -= 1; }   // 늪·빙판: 열 번에 네 번만 움직이고 노린다
      if (f.role === "captain") { captainStep(w, F, f, dt); continue; }
      if (f.role === "lord") { lordStep(w, F, f, dt); continue; }
      if (f.role === "shield") {   // 방패는 천천히 나를 향해 돈다: 빨리 돌아 들어가면 옆 · 뒤가 빈다
        const ta = Math.atan2(me.y - f.y, me.x - f.x), ca = Math.atan2(f.face[1], f.face[0]); let dd = ta - ca; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
        const na = ca + clamp(dd, -FOE.turn * dt, FOE.turn * dt); f.face = [Math.cos(na), Math.sin(na)];
      }
      if (f.dash) {   // 돌진: 곧게 달린다. 가림막 · 벽에 부딪히면 멈칫(빈틈)
        const nx = f.x + f.dash.vx * dt, ny = f.y + f.dash.vy * dt;
        if (!f.fly && !fWalk(w, nx, ny)) { f.dash = null; f.stag = FOE.bonk; pushFx(F.fx, { x: f.x, y: f.y - 0.6, t: 0.3, ring: 0.7, color: "#efe3c4" }); feel("small"); continue; }
        f.x = nx; f.y = ny;
        if (Math.hypot(me.x - f.x, me.y - f.y) < 0.8) { fHitMe(w, "돌진"); f.dash = null; f.rec = FOE.rec; continue; }
        if ((f.dash.t -= dt) <= 0) { f.dash = null; f.rec = 0.9; }
        continue;
      }
      if (f.wind > 0) {   // 예고: 선 채로 노린다
        f.wind -= dt;
        if (f.wind <= 0) {
          f.swing = 0.22;
          if (f.role === "pounce" || f.role === "bat") { const a = Math.atan2(f.aim.y - f.y, f.aim.x - f.x), len = Math.min(f.role === "bat" ? 5 : 4.5, Math.hypot(f.aim.x - f.x, f.aim.y - f.y) + 0.8), v = f.role === "bat" ? 9 : 12; f.dash = { vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: len / v }; }   // 마랑은 뛰어들고, 박쥐는 내리꽂는다
          else if (f.role === "golem") { pushFx(F.fx, { x: f.x, y: f.y, t: 0.35, ring: 2, color: "#cc7a66" }); feel("medium"); if (Math.hypot(me.x - f.x, me.y - f.y) < 2) fHitMe(w, "골렘"); for (const a of F.allies) if (a.hp > 0 && Math.hypot(a.x - f.x, a.y - f.y) < 2) a.hp -= 1; f.rec = 1.2; }   // 돌 골렘: 두 주먹 내려찍기
          else if (f.role === "charge") { const a = Math.atan2(f.aim.y - f.y, f.aim.x - f.x), len = Math.min(FOE.dashLen, Math.hypot(f.aim.x - f.x, f.aim.y - f.y) + 1.5); f.dash = { vx: Math.cos(a) * FOE.dashV, vy: Math.sin(a) * FOE.dashV, t: len / FOE.dashV }; }   /* 노린 자리 조금 너머까지만 */
          else if (f.role === "shield") { if (Math.hypot(me.x - f.x, me.y - f.y) < 1.9) fHitMe(w, "방패"); pushFx(F.fx, { x: f.x + f.face[0] * 0.8, y: f.y + f.face[1] * 0.8, t: 0.25, ring: 0.6, color: "#c8c8c8" }); f.rec = FOE.rec; }
          else { fightFoeAttack(f, f.aim.x, f.aim.y); f.rec = FOE.rec; }
        }
        continue;
      }
      if (f.rec > 0) { f.rec -= dt; continue; }   // 빈틈: 쏜 뒤 잠깐 멈춰 선다 (다가가 칠 때)
      const d = Math.hypot(me.x - f.x, me.y - f.y), want = f.kind === "gun" || f.kind === "arrow" ? 7 : 5.5;
      const step = (vx, vy) => { const nx = f.x + vx * dt, ny = f.y + vy * dt; let ok = false; if (fWalk(w, nx, f.y) && Math.abs(nx - F.arena[0]) < 7) { f.x = nx; ok = true; } if (fWalk(w, f.x, ny)) { f.y = ny; ok = true; }
        if (!ok && F.kind === "defend") { const cv = coverAt(nx, ny, 0.25); if (cv && cv.kind === "stake" && cv.hp > 0 && (cv.hp = Math.max(0, cv.hp - dt * 1.2)) === 0) pushFx(F.fx, { x: cv.x, y: cv.y, t: 0.35, ring: 0.7, color: "#ad8a68" }); }   // 막히면 목책을 찍는다
        return ok; };
      const toward = (tx, ty, v) => { const L = Math.hypot(tx - f.x, ty - f.y); if (L <= 0.2) return; step((tx - f.x) / L * v, (ty - f.y) / L * v); if (Math.hypot(tx - f.x, ty - f.y) > L - v * dt * 0.3 && !step(f.dir * v, 0)) f.dir *= -1; };   /* 막히면 옆으로 비켜 돌아간다 */
      if (f.role === "raider") {   // 약탈꾼: 싸우지 않고 무너진 목책 틈(없으면 가까운 말뚝)으로 가서 마을로 들이친다
        if (f.y < F.line - 0.2) { const st = (F.cover || []).filter((c) => c.kind === "stake"), op = st.filter((c) => c.hp === 0), tg = (op.length ? op : st).sort((a, c) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(c.x - f.x, c.y - f.y))[0]; if (tg) toward(tg.x, tg.y + 0.9, 2.0); }
        else toward(f.x, F.line + 3, 2.0);
      }
      else if (f.role === "bat") { f.ang = (f.ang ?? Math.random() * 6) + dt * 1.6; const tx = me.x + Math.cos(f.ang) * 3, ty = me.y + Math.sin(f.ang) * 2 - 0.4, L = Math.hypot(tx - f.x, ty - f.y) || 1; f.x += (tx - f.x) / L * 3 * dt; f.y += (ty - f.y) / L * 3 * dt; }   // 박쥐: 날아서 가림막을 넘어 내 둘레를 돈다
      else if (f.role === "golem") { if (d > 1.8) toward(me.x, me.y, 0.6); }   // 돌 골렘: 느리게 다가온다
      else if (f.role === "pounce") { if (d > 3) toward(me.x, me.y, 3.0); else if (!step(f.dir * 1.6, 0)) f.dir *= -1; }   // 마랑: 빠르게 다가와 둘레를 맴돈다
      else if (f.role === "shield") { if (d > 1.4) toward(me.x, me.y, 1.1); }   // 방패: 천천히 다가온다
      else if (f.role === "charge") { if (d > 5.5) toward(me.x, me.y, 1.6); else if (d < 3) toward(f.x * 2 - me.x, f.y * 2 - me.y, 1.2); else if (!step(f.dir * 1.0, 0)) f.dir *= -1; }   // 돌격: 달려들 거리를 잡는다
      else {   // 사수: 가까운 가림막 뒤(나와 반대쪽)에 선다. 없으면 예전처럼 좌우로
        const cv = (F.cover || []).filter((c) => c.kind !== "bush" && c.hp !== 0 && Math.hypot(c.x - f.x, c.y - f.y) < 6).sort((a, c) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(c.x - f.x, c.y - f.y))[0];
        if (cv && d > 2.2) { const L = Math.hypot(cv.x - me.x, cv.y - me.y) || 1; toward(cv.x + (cv.x - me.x) / L * 1.3, cv.y + (cv.y - me.y) / L * 1.3, 1.6); }
        else if (d < 2.2) {   // 바짝 붙으면 물러나되 내 걸음보다 느리게: 쫓아가 칠 수 있다
          step((f.x - me.x) / (d || 1) * FOE.closeRetreat, (f.y - me.y) / (d || 1) * FOE.closeRetreat);
        } else {
          const vy = (d > want + 1 ? 1.4 : d < want - 1 ? -1.4 : 0) * (Math.sign(me.y - f.y) || 1);
          if (!step(f.dir * 1.2, 0)) f.dir *= -1; step(0, vy);
        }
      }
      f.cd -= dt;
      if (f.role === "shoot" && inBush(me.x, me.y) && d > 2.5) f.cd = Math.max(f.cd, 0.3);   // 풀숲에 숨으면 사수가 나를 놓친다
      if (f.role === "shield" && d > 1.9) f.cd = Math.max(f.cd, 0.2);   // 방패는 붙어서 친다
      if (f.role === "charge" && d > 8) f.cd = Math.max(f.cd, 0.3);
      if (f.role === "raider") f.cd = 99;
      if ((f.role === "pounce" || f.role === "bat") && d > 3.8) f.cd = Math.max(f.cd, 0.2);
      if (f.role === "golem" && d > 2.3) f.cd = Math.max(f.cd, 0.2);
      if (f.cd <= 0) {   // 예고부터 (칠 때 cd를 다시 정한다)
        const al = F.allies.filter((x) => x.hp > 0), tgt = f.role !== "shoot" || Math.random() < 0.75 || !al.length ? me : fNearest(f.x, f.y, al);
        f.aim = { x: tgt.x, y: tgt.y };
        if (f.role === "charge") { f.wind = FOE.chargeWind; f.cd = 3 + Math.random() * 1.5; F.warns.push({ type: "lane", f, a: Math.atan2(tgt.y - f.y, tgt.x - f.x), len: Math.min(FOE.dashLen, Math.hypot(tgt.x - f.x, tgt.y - f.y) + 1.5), t: FOE.chargeWind, t0: FOE.chargeWind }); }
        else if (f.role === "pounce") { f.wind = 0.45; f.cd = 2.2 + Math.random(); F.warns.push({ type: "lane", f, a: Math.atan2(tgt.y - f.y, tgt.x - f.x), len: Math.min(4.5, Math.hypot(tgt.x - f.x, tgt.y - f.y) + 0.8), t: 0.45, t0: 0.45 }); }
        else if (f.role === "bat") { f.wind = 0.35; f.cd = 2.6 + Math.random(); }
        else if (f.role === "golem") { f.wind = 1.0; f.cd = 3 + Math.random(); F.warns.push({ type: "slam", f, r: 2, t: 1.0, t0: 1.0 }); }
        else if (f.role === "shield") { f.wind = FOE.shieldWind; f.cd = 2.2 + Math.random(); }
        else { f.wind = FOE.wind; f.cd = 9; }
      }
    }
    // 아군: 가까운 적에게 활을 쏜다
    for (const a of F.allies) {
      if (a.hp <= 0) continue; a.cd -= dt;
      if (a.melee) {   /* 원정대 병사: 앞에 나서 가까운 적을 친다 (깃발은 용사 몫) */
        const f = fNearest(a.x, a.y, fLive().filter((g) => g.role !== "flag")); if (!f) continue;
        const d = Math.hypot(f.x - a.x, f.y - a.y);
        if (d > 1.1) { const nx = a.x + (f.x - a.x) / d * 2.0 * dt, ny = a.y + (f.y - a.y) / d * 2.0 * dt; if (fWalk(w, nx, a.y)) a.x = nx; if (fWalk(w, a.x, ny)) a.y = ny; }
        else if (a.cd <= 0) { a.cd = 1.1 + Math.random() * 0.4; fDamage(f, 1, null, a); }
        continue;
      }
      if (a.cd <= 0) { a.cd = 1.8 + Math.random(); const f = fNearest(a.x, a.y, fLive()); if (f) fShoot(a.x, a.y - 0.4, Math.atan2(f.y - a.y, f.x - a.x), "arrow", "ally"); }
    }
    if (F.realm || F.node) {   /* 마계 땅이 끓는다: 몇 초마다 내 곁에 불씨 틈이 예고 뒤 터진다 */
      F.ventT = (F.ventT ?? 3.2) - dt;
      if (F.ventT <= 0) { F.ventT = F.kind === "lord" ? 2.4 : 3.6; F.warns.push({ type: "vent", x: me.x + (Math.random() - 0.5) * 5, y: me.y + (Math.random() - 0.5) * 3.5, r: 0.9, t: 1.1, t0: 1.1 }); }
    }
    // 경고 뒤에 오는 것
    for (let i = F.warns.length - 1; i >= 0; i--) {
      const A2 = F.warns[i]; A2.t -= dt; if (A2.t > 0) continue; F.warns.splice(i, 1);
      if (A2.type === "aim") { if (A2.f.hp > 0) fShoot(A2.f.x, A2.f.y, A2.a, "bullet", "foe"); }
      else if (A2.type === "lane") { /* 돌진 띠: 그리기만 한다 (돌진은 적 쪽에서) */ }
      else if (A2.type === "vent") { if (A2.meteor) fx(F, "홍련 운석", A2.x, A2.y); F.fx.push({ x: A2.x, y: A2.y, t: 0.35, ring: A2.r || 0.9, color: "#f09a30" }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < (A2.r || 0.9)) fHitMe(w, A2.meteor ? "운석" : "불씨"); for (const a of F.allies) if (a.hp > 0 && Math.hypot(a.x - A2.x, a.y - A2.y) < 0.9) a.hp -= 1; }
      else if (A2.type === "bolt") { F.fx.push({ x: A2.x, y: A2.y, t: 0.3, column: true, color: (EL().storm || {}).color }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 0.9) fHitMe(w, "벼락"); }
      else if (A2.type === "rock") { F.fx.push({ x: A2.x, y: A2.y, t: 0.3, ring: 1.2, color: (EL().earth || {}).color }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 1.2 && !(F.wall > 0)) fHitMe(w, "바위"); }
      else if (A2.type === "root") { F.fx.push({ x: A2.x, y: A2.y, t: 0.5, ring: 0.9, color: (EL().verdant || {}).color }); if (Math.hypot(me.x - A2.x, me.y - A2.y) < 0.9 && F.inv <= 0) { F.root = 1; fHitMe(w, "뿌리"); } }
      else if (A2.type === "beam") { F.fx.push({ x: A2.x0, y: A2.y0, a: A2.a, t: 0.35, beam: true, color: (EL().light || {}).color }); const rx = me.x - A2.x0, ry = me.y - A2.y0, along = rx * Math.cos(A2.a) + ry * Math.sin(A2.a), off = Math.abs(-rx * Math.sin(A2.a) + ry * Math.cos(A2.a)); if (along > 0 && off < 0.8 && !(F.wall > 0)) fHitMe(w, "빛줄기"); }
    }
    // 탄
    for (let i = F.shots.length - 1; i >= 0; i--) {
      const b = F.shots[i]; b.life -= dt; b.t += dt;
      if (b.kind === "mine") { const tg = b.target && b.target.hp > 0 ? b.target : fNearest(b.x, b.y, fLive()); if (!tg) { F.shots.splice(i, 1); continue; } const a = Math.atan2(tg.y - b.y, tg.x - b.x); b.vx = Math.cos(a) * 11; b.vy = Math.sin(a) * 11; }
      if (b.kind === "blade") { const a = Math.atan2(b.vy, b.vx) + b.curve * 1.4 * dt, v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
      if (b.kind === "seek") { const a = Math.atan2(me.y - b.y, me.x - b.x), v = Math.hypot(b.vx, b.vy), c0 = Math.atan2(b.vy, b.vx); let dd = a - c0; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; const na = c0 + clamp(dd, -1.2 * dt, 1.2 * dt); b.vx = Math.cos(na) * v; b.vy = Math.sin(na) * v; }
      if (b.kind === "fireball" && b.t >= b.boom) { F.shots.splice(i, 1); F.fx.push({ x: b.x, y: b.y, t: 0.3, ring: 0.8, color: (EL().fire || {}).color }); for (let k = 0; k < 6; k++) fShoot(b.x, b.y, k * Math.PI / 3 + Math.random() * 0.3, "ember", "foe", { life: 1.2 }); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0 || !walkable(w, Math.floor(b.x), Math.floor(b.y)) && b.kind !== "mine") { F.shots.splice(i, 1); continue; }
      { const cv = coverAt(b.x, b.y); if (cv && Math.hypot(b.x - (b.ox ?? b.x), b.y - (b.oy ?? b.y)) > 1.2) {   // 가림막에 막힌다 (쏜 자리 바로 곁 가림막은 넘는다). 상자 · 통은 세 번에 부서진다
        if (cv.hp > 0 && --cv.hp === 0) pushFx(F.fx, { x: cv.x, y: cv.y, t: 0.35, ring: 0.8, color: "#ad8a68" });
        F.shots.splice(i, 1); continue; } }
      if (b.from === "foe") {
        if (F.wall > 0 && b.y < me.y && b.y > me.y - 2 && Math.abs(b.x - me.x) < 2.2) { F.shots.splice(i, 1); continue; } // 바위 방벽
        if (F.ward && Math.hypot(b.x - me.x, b.y - me.y) < F.ward.r) { F.shots.splice(i, 1); continue; }   // 불의 장막
        const rr = { fireball: 0.45, ember: 0.25, shard: 0.25, blade: 0.3, shade: 0.25, seek: 0.3 }[b.kind] || 0.2;
        if (Math.hypot(b.x - me.x, b.y - me.y) < 0.35 + rr) { if (fHitMe(w, b.kind) && (b.kind === "shard" || b.kind === "web")) F.slow = b.kind === "web" ? 2.2 : 1.5; F.shots.splice(i, 1); continue; }
        const al = F.allies.find((x) => x.hp > 0 && Math.hypot(b.x - x.x, b.y - x.y) < 0.5); if (al) { al.hp -= 1; F.shots.splice(i, 1); }
      } else {
        const f = fLive().find((x) => Math.hypot(x.x - b.x, x.y - b.y) < 0.55); if (f) { fDamage(f, b.from === "ally" ? (Math.random() < 0.5 ? 1 : 0) : b.dmg, b.k, { x: b.x - b.vx, y: b.y - b.vy }); F.shots.splice(i, 1); }
      }
    }
    for (let i = F.fx.length - 1; i >= 0; i--) { F.fx[i].t -= dt; if (F.fx[i].t <= 0) F.fx.splice(i, 1); }
    F.slow = Math.max(0, F.slow - dt); F.root = Math.max(0, F.root - dt);
    if (F.waves && F.waves.length && !fLive().length) { F.waveGap = (F.waveGap ?? SIEGE.defend.gap) - dt; if (F.waveGap <= 0) { F.waveGap = null; spawnWave(w, F, F.waves.shift()); F.wave++; } }   // 다음 물결
    if (F.kind === "assault" && !F.foes.some((f) => f.role === "flag" && f.hp > 0)) endFight(w, "won");
    else if (F.kind === "lord" && !F.foes.some((f) => f.role === "lord" && f.hp > 0)) endFight(w, "won");   // 마왕만 쓰러뜨리면 된다   // 깃발을 꺾으면 이긴다
    else if (!fLive().length && !(F.waves && F.waves.length)) endFight(w, "won");
    else if (F.t >= F.dur) endFight(w, F.kind === "defend" ? "won" : "time");   // 지키기는 버티면 이긴다
  }
  /** 걷는 속도: 얼음 파편에 맞으면 느려지고, 뿌리에 걸리면 묶인다 */
  const fightSpeedMul = () => (!fight || fight.done ? 1 : fight.root > 0 ? 0 : (fight.slow > 0 ? 0.5 : 1) * (fight.haste > 0 ? 1.5 : 1));   /* 순풍: 1.5배 */
  function endFight(w, how) {
    const F = fight; if (!F || F.done) return;
    const killed = F.foes.filter((f) => f.hp <= 0).length / F.foes.length;
    let q = clamp(0.55 * killed + 0.45 * (1 - F.hits / F.maxHit) + (how === "won" ? 0.1 : 0) - (how === "fled" ? 0.3 : 0), 0, 1);
    if (how === "breached") q = Math.min(q, 0.3); else if (how === "won" && (F.kind === "defend" || F.kind === "assault")) q = Math.max(q, 0.55);
    F.done = how; F.doneT = 2.5; garGrace = 9; root.__battleSpell = fCur(w);
    const qs = [q]; if (how === "down") qs.down = true;
    const r = finishBattle(w, null, F.kind, qs, true);
    const head = F.kind === "bout" ? "" : F.kind === "lord" && how === "won" ? "마왕을 쓰러뜨렸다!" : F.kind === "defend" && how === "won" ? "목책을 지켜 냈다!" : F.kind === "assault" && how === "won" ? (F.retake ? "광장의 깃발을 파괴했다!" : "관문의 깃발을 파괴했다!") : { won: "적을 모두 물리쳤다!", time: "전투가 끝났다.", fled: "전장에서 후퇴했다.", down: "쓰러졌다…", breached: "마왕군이 목책을 넘었다…" }[how];
    log(w, `${head} ${r.text || ""}`.trim(), how === "won" ? "good" : "warn");
    if (how === "down" && (w.player.health <= 0 || F.kind === "patrol" || F.retake || F.storm) && F.kind !== "lord" && w.player.alive) faint(w, "전투 중에 쓰러졌다.");
    G.onFightEnd && G.onFightEnd(how, r.text);
  }
  /* 싸움의 상대가 쏘는 것: 마계는 마법. 나라는 종족·문명에 따라 — 엘프 같은 숲의 나라는 마법과 활, 드워프 같은 대장장이 나라는 화승총, 그 밖엔 활 */
  function battleStyle(w, nid) {
    if (nid === "demon") return "magic";
    const N = (w.nations || {})[nid] || {}, towns = Object.values(w.towns).filter((t) => t.nation === nid);
    const race = N.race || (() => { const c = {}; for (const t of towns) for (const n of w.residents(t.id, true)) c[n.race] = (c[n.race] || 0) + 1; return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; })();
    const R = A.RACES[race] || {}, smith = towns.some((t) => w.residents(t.id, true).filter((n) => n.job === "blacksmith").length >= 2);
    if (/elf|엘프|요정|fae/.test(race + (R.name || ""))) return "magic";
    if (/dwarf|드워프/.test(race + (R.name || "")) || (smith && w.jobOpen && w.jobOpen("w_rune"))) return "gun";
    return "arrow";
  }
  const battleStyleName = (st) => ({ arrow: "활", gun: "화승총", magic: "마법" })[st] || (EL()[st] ? `${EL()[st].name} 마법` : st);
  /** 적 부대가 쓰는 공격들 (속성 id 또는 arrow·gun) */
  function foeKinds(w, nid) {
    if (nid === "demon") { const L = A.lordOf(w) || {}, ks = []; if ((L.cruelty ?? 0.5) > 0.6) ks.push("fire", "shadow"); if ((L.cunning ?? 0.5) > 0.6) ks.push("shadow", "wind"); if ((L.pride ?? 0.5) > 0.6) ks.push("storm", "fire"); if ((L.greed ?? 0.5) > 0.6) ks.push("earth"); return [...new Set(ks.length ? ks : ["fire", "frost"])].slice(0, 3); }
    const st = battleStyle(w, nid), h = String(nid).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    if (st === "magic") return ["verdant", "light", "wind"].slice(0, 2 + (h % 2));
    if (st === "gun") return ["gun", "earth"];
    return h % 3 === 0 ? ["arrow", "light"] : h % 3 === 1 ? ["arrow", "frost"] : ["arrow"];
  }
  /** 싸움을 업무처럼 띄운다 (조작 부품 battle 하나) */
  function battleWork(w, id) {
    const p = w.player, N = w.natWar, foeNat = id === "frontline" ? "demon" : (natSide(w) === N.a ? N.b : N.a);
    const style = battleStyle(w, foeNat), foe = id === "frontline" ? "마왕군" : `${A.nationName(w, foeNat)} 병사`, kinds = foeKinds(w, foeNat), e = ext(w); ensureSpell(w);
    return { id, name: id === "frontline" ? "전선 전투" : "국경 싸움", job: p.job, mins: 240, energy: 25, place: "guild",
      steps: [{ name: `${jo(foe, "과/와")} 싸우기`, tool: "battle", p: { style, foe, foeKinds: kinds, myEls: myMagic(w), spell: e.spell || null, enemies: id === "frontline" ? 5 : 4, tough: id === "frontline" ? 1 : 0, dmg: Math.max(1, weaponDmg(w)), color: id === "frontline" ? "#8a5cc8" : "#c85a4a" } }] };
  }
  A.registerTool("battle", (pp, lv, rng, n) => clamp(0.25 + (n ? n.traits.bravery : 0.5) * 0.3 + (lv - 1) * 0.06 + rng.gauss(0, 0.12), 0, 1), ["body"]);
  /** 싸움이 끝나면: 점수(0~1)만큼 전선이 움직이고, 이기면 금화와 이름, 지면 다친다 */
  function finishBattle(w, pl, id, scores, field) {
    const p = w.player, q = scores && scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : TOOL_AUTO_BATTLE(w, p), win = q >= 0.5;
    if (id === "duel") return finishDuel(w, q);
    if (id === "bout") {   /* 결투한 주민은 싸우던 자리에 그대로 선다 */
      const f = fight.foes[0], k = walkers.get(f.n.id); if (k) Object.assign(k, { x: f.x, y: f.y, inside: false, goal: null, path: [], pause: 2 });
      fight.foes = []; spend(w, 10, 10); return { text: root.Story.boutEnd(w, f.n, fight.done, fight.why) };
    }
    if (id === "bandit" && fight && fight.done === "fled") { spend(w, 0, 12); return { text: "산적을 따돌렸다." }; }   /* 달아났으면 빼앗기지 않는다 */
    if (fight) fight.allies = fight.allies.filter((a) => { const k = a.n && w.npcs[a.n.id] === a.n && walkers.get(a.n.id); if (k) Object.assign(k, { x: a.x, y: a.y, inside: false, goal: null, path: [] }); return !k; });   /* 함께 싸운 주민은 싸우던 자리에서 제 길을 간다 */
    let text;
    if (id === "skirmish") {
      const N = w.natWar, side = natSide(w); if (!N || !side) return finish(w, "전투는 이미 끝났다.", 0, 0);
      const dir = side === N.a ? 1 : -1, foe = A.nationName(w, side === N.a ? N.b : N.a);
      N.front = clamp(N.front + dir * (win ? 2 + 6 * q : -(1 + 3 * (1 - q))), 0, 100);
      text = win ? `${foe} 병사들을 물리쳤다. 전황이 유리해졌다.` : `${foe} 병사들에게 밀려 후퇴했다.`;
      if (win) w.record("skirmish", `${jo(p.name, "이/가")} ${w.towns[N.town] ? w.towns[N.town].name : ""} 국경 싸움에서 ${A.nationName(w, side)}의 이름을 높였다`, { actor: p.id, town: N.town, imp: 3, wr: 0.3 });
    } else if (id === "bandit") {
      const town = nearTown(w);
      if (win) {
        if (w.rng.next() < 0.3) give(w, "old_coin", 1, "산적에게서", "길목");
        w.record("bandits_beaten", `${jo(p.name, "이/가")} ${w.towns[town].name} 근처 길목에서 산적을 몰아냈다`, { actor: p.id, town, imp: 3, wr: 0.5 }); if (root.Story) root.Story.onBandits(w, town);
        text = "산적을 몰아냈다.";
      } else { const lost = Math.round(p.gold * 0.3); p.gold -= lost; A.outsideOf(w).gold += lost; text = `산적에게 금화 ${lost}닢을 빼앗겼다.`; if (lost > 0) w.record("bandits_robbed", `${w.towns[town].name} 근처 길목에서 산적이 여행자의 금화를 빼앗았다`, { target: p.id, town, imp: 2, wr: 0.3 }); }
    } else if (id === "raid") {
      const tid = fight && fight.town, T = w.towns[tid]; if (!T) return finish(w, "전투가 끝났다.", 0, 0);
      if (win) {
        for (const n of w.residents(tid)) adjust(n, p.id, 4);
        w.record("bandits_beaten", `${jo(p.name, "이/가")} ${T.name}에 쳐들어온 굶주린 산적 떼를 막아 냈다`, { actor: p.id, town: tid, imp: 5, wr: 0.8 });
        text = `${jo(T.name, "을/를")} 지켜 냈다.`;
      } else { const ev = A.raidResolve(w, tid); text = ev && ev.kind === "bandits_beaten" ? "마을 사람들이 끝내 산적을 몰아냈다." : "산적들이 곳간을 털어 달아났다."; }
    } else if (id === "lord") {   /* 마왕성 결전: 이기면 전쟁이 끝나고, 지면(쓰러지면) 용사는 죽는다. 물러나면 전선이 밀린다 */
      if (win) { A.resolveFinal(w, p, true); text = `${jo(A.lordName(w), "을/를")} 쓰러뜨렸다.`; }
      else if (scores && scores.down) { A.resolveFinal(w, p, false); return { text: "마왕에게 졌다." }; }
      else { w.war.front = clamp(w.war.front - 5, 0, 100); text = "마왕성 앞에서 후퇴했다."; }
    } else if (fight && (fight.storm || fight.retake) && (id === "defend" || id === "assault")) {   /* 마을이 걸린 싸움: 막아 내거나 넘어가거나, 되찾거나 */
      const T = w.towns[fight.storm || fight.town];
      if (fight.storm) { A.stormEnd(w, win); text = win ? `${jo(T.name, "을/를")} 지켜 냈다. 마왕군이 북쪽으로 후퇴한다.` : fight.small ? `약탈대가 ${T.name} 곳간을 털어 갔다.` : `${jo(T.name, "이/가")} 마왕군에게 넘어갔다.`; }
      else if (win) { w.war.front = Math.max(w.war.front, 60); A.liberate(w, T, `${jo(p.name, "이/가")} 광장의 깃발을 파괴하고 ${jo(T.name, "을/를")} 되찾았다`); text = `${jo(T.name, "을/를")} 되찾았다.`; }
      else { w.war.front = clamp(w.war.front - 3, 0, 100); text = "광장에서 밀려났다."; regroup(w, garrison(w).guards); }
    } else if (id === "patrol") {   /* 빼앗긴 마을의 보초 */
      const T = w.towns[fight.town];
      if (win) { T.thin = [...(T.thin || []), ...fight.ids]; w.war.front = clamp(w.war.front + 1 + 2 * q, 0, 100); text = "보초들을 쓰러뜨렸다."; } else { text = "보초들에게 밀려났다."; regroup(w, garrison(w).guards.filter((g) => fight.ids.includes(g.i))); }
    } else if (id === "defend" || id === "assault") {
      const big = id === "assault", town = !w.towns[FRONT] ? "국경" : heldTown(w) ? "진지" : w.towns[FRONT].name;
      w.war.front = clamp(w.war.front + (win ? (big ? 6 + 8 * q : 3 + 4 * q) : -(big ? 2 + 2 * (1 - q) : 4 + 4 * (1 - q))), 0, 100);
      text = big ? (win ? "마계 관문의 깃발을 파괴했다. 전선이 크게 전진했다." : "관문 앞에서 밀려났다.") : (win ? `${town} 목책을 지켜 냈다.` : `마왕군이 목책을 넘어 ${jo(town, "으로/로")} 쳐들어왔다.`);
      const ch = ensureChain(w), nd = ch && big && win && ch.at < ch.nodes.length ? ch.nodes[ch.at] : null;
      if (nd) {   /* 깃발을 꺾으면 그 거점을 빼앗는다 */
        nd.taken = true; ch.at++; w.war.front = 55;
        text = `${nd.name}의 깃발을 파괴했다.${nd.officer ? ` ${jo(nd.officer, "이/가")} 쓰러졌다.` : ""}`;
        w.record("deed", `${jo(p.name, "이/가")} ${nd.name}의 깃발을 파괴했다${nd.officer ? ` (${nd.officer})` : ""}`, { actor: p.id, imp: 7, wr: 0 });
      } else if (win && big) w.record("deed", `${jo(p.name, "이/가")} 마계 관문의 깃발을 파괴했다`, { actor: p.id, imp: 6, wr: 0 });
    } else {
      w.war.front = clamp(w.war.front + (win ? 1 + 4 * q : -(1 + 2 * (1 - q))), 0, 100);
      text = win ? "마왕군의 마법사들을 쓰러뜨렸다. 전선이 조금 전진했다." : "마왕군의 마법에 밀려 후퇴했다.";
    }
    if (win) { const T = id === "bandit" ? null : maxBy(Object.values(w.towns).filter((t) => !t.fallen && t.nation === (w.towns[p.home] || {}).nation), (t) => t.treasury || 0), g = clamp(Math.round(4 + 8 * q), 0, Math.floor(Math.max(0, T ? T.treasury || 0 : A.outsideOf(w).gold))); p.fame += 1;
      if (T) { T.treasury -= g; root.Story.handTo(w, g, { board: p.home, what: "전투 보상", quiet: true }); if (g) text += ` 보상 ${g}닢은 ${w.towns[p.home].name} 길드에서 받는다.`; }
      else { A.outsideOf(w).gold -= g; p.gold += g; if (g) text += ` 산적이 떨어뜨린 금화 ${g}닢을 주웠다.`; }
      text += " (명성 +1)"; }   /* 상은 나라에서 가장 넉넉한 금고가 낸다 */
    else { p.health = Math.max(1, p.health - Math.round(2 + 3 * (1 - q))); if (p.health <= 3) A.fallIll(w, p, "hurt"); text += ` 다쳤다. (체력 ${Math.round(p.health)})`; }
    if (id === "skirmish" && root.Story && root.Story.onSkirmish) root.Story.onSkirmish(w, win);
    const used = root.__battleSpell || ext(w).spell; root.__battleSpell = null; // 싸움에서 쓴 마법은 솜씨가 는다
    if (used && A.knows(p, "magic_" + used)) A.addXp(p, "magic_" + used, win ? 4 : 2);
    if (field) { spend(w, 0, 20); return { text }; } // 지도 위 싸움: 시간은 이미 흘렀다
    return finish(w, text, 240, 25);
  }
  const TOOL_AUTO_BATTLE = (w, p) => A.TOOL_AUTO.battle(null, Math.max(1, A.skillLv(p, "battle") || 1), w.rng, p);
  function weaponDmg(w) { const e = ext(w); const best = Math.max(0, ...Object.keys(e.inv).filter((id) => ITEMS[id] && ITEMS[id].weapon && e.inv[id] > 0).map((id) => ITEMS[id].weapon)); return best ? best + (e.sharp ? 1 : 0) : 1; }

  // ================================================================ 시계·기력
  const clockText = (w) => { const t = 360 + w.clock, hh = Math.floor(t / 60) % 24, mm = t % 60; return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; };
  const hour = (w) => 6 + w.clock / 60;
  const isNight = (w) => w.clock >= 1020;
  /** 졸음이 몰려오는 때: 여느 사람은 자정. 타고난 잠에 따라 이르거나 늦고, 그날 눈을 붙인 만큼 미뤄진다 */
  const tiredAt = (w) => { const p = w.player, N = p && ext(w).nap; return p ? clamp(1080 + A.owl(p) * 60 + (N && N.day === w.day ? N.h * 60 : 0), 1000, 1440) : 1080; };
  const afterMidnight = (w) => w.clock >= tiredAt(w);
  /** kind: 알림 모양(U4, docs/UI_U4_NOTICE.md). "mail:색" 봉투 · "life" 삶을 바꾸는 일 · 없으면 머리 위 생각 거품 */
  function log(w, text, tone, kind) { w.todayLog.push({ t: clockText(w), d: w.day, text, tone }); if (w.todayLog.length > 80) w.todayLog.shift(); G.onLog && G.onLog(text, tone, kind); }

  /** 자리마다 한 사람: 비었으면 그 마을 어른 가운데 지금 일보다 그 일이 가장 맞는 사람이 이어받고 한 해는 해 본다 (docs/ECONOMY.md 14-1).
   *  공동 우리마다 목동(docs/RANCH.md 7), 재봉 가게마다 재봉사(docs/TAILOR.md 6). 하나뿐인 다른 일손은 되도록 빼 오지 않는다 */
  function fillPost(w, town, job) {
    const ppl = w.alive().filter((n) => n.town === town && n !== w.player && A.isAdult(n));
    if (!A.JOBS[job] || !ppl.length || ppl.some((n) => n.job === job)) return;
    const cnt = {}; for (const n of ppl) cnt[n.job] = (cnt[n.job] || 0) + 1;
    const free = ppl.filter((n) => !["guard", "priest", "tailor", "herder", "towerlord"].includes(n.job) && !n.towerLord && !n.towerApprentice), pool = free.filter((n) => cnt[n.job] > 1);
    const fit = (n) => A._.jobFit(w, n, A.JOBS[job], 1) / Math.max(0.01, A._.jobFit(w, n, A.JOBS[n.job], 0));
    const best = (pool.length ? pool : free).map((n) => [fit(n), n]).sort((x, y) => y[0] - x[0] || x[1].id - y[1].id)[0];
    if (best) { A.setJob(best[1], job); best[1].job_cooldown = 120; }
  }
  const ensureHerders = (w) => { for (const t of Object.keys(MAP.pens || {})) fillPost(w, t, "herder"); };
  const ensureTailors = (w) => { for (const t of Object.keys(w.towns)) if (MAP.buildings.some((b) => b.town === t && b.kind === "tailor")) fillPost(w, t, "tailor"); };
  /* ================================================================ 마을 발전 (docs/TOWN_GROWTH.md): 공사 표지판 · 모금 · 공사 일 · 시설 넷 × 단계 셋 */
  const DEV_FAC = {
    well: { name: "우물", st: ["개울", "우물", "분수"], use: ["", "물뿌리개 채우기", "물 효과 2일"], days: { 2: 6, 3: 12 } },
    bridge: { name: "다리", st: ["징검다리", "나무다리", "돌다리"], use: ["이동 속도 감소", "이동 속도 정상", "장날 외지 상인"], days: { 2: 8, 3: 14 } },
    market: { name: "광장", st: ["빈 광장", "천막 노점", "돌 노점"], use: ["", "장날 노점 2개", "장날 노점 4개"], days: { 2: 5, 3: 10 } },
    wall: { name: "방벽", st: ["울타리", "나무 방벽", "돌 성벽"], use: ["", "목책 내구도 증가", "궁수 2명 배치"], days: { 2: 8, 3: 16 } },
  };
  const DEV_ORDER = { lumen: ["market", "wall", "well", "bridge"], millbrook: ["well", "bridge", "market", "wall"], greytower: ["wall", "well", "market", "bridge"], granok: ["bridge", "wall", "well", "market"], silvaren: ["well", "market", "bridge", "wall"] };
  const DEV_DEFAULT = ["well", "market", "wall", "bridge"];
  const DAY_COST = 18, DAY_PAY = 12;   /* 하루치 공사 값: 품삯 열둘 + 자재 여섯 */
  const devAll = (w) => { const e = ext(w); if (!e.townDev) e.townDev = {}; return e.townDev; };
  /** 다음 공사: 순서표대로 모두 2단계로 올린 뒤 3단계로 */
  function nextProject(town, d) {
    const ord = DEV_ORDER[town] || DEV_DEFAULT;
    for (const s of [2, 3]) for (const f of ord) if ((d.lv[f] || 1) === s - 1 && !(f === "bridge" && !(MAP.creeks || {})[town])) {   /* 둘레에 냇물 자리가 없는 마을(빽빽한 새 마을 등)은 다리를 짓지 않는다 */ const work = DEV_FAC[f].days[s]; return { fac: f, to: s, need: work * DAY_COST, fund: 0, work, got: 0, started: false }; }
    return null;
  }
  const wallLevelAt = (w, town) => (town !== undefined && town !== null ? (devOf(w, town).lv.wall || 1) : 1);   /* 싸움 쪽이 읽는 고리 */
  function devOf(w, town) {
    const all = devAll(w); let d = all[town];
    if (!d) d = all[town] = { lv: { well: 1, bridge: 1, market: 1, wall: 1 }, proj: null, done: [] };
    { const p = d.proj, F = p && DEV_FAC[p.fac]; if (p && F && p.need !== p.work * DAY_COST) { const k = p.work * DAY_COST / p.need; p.need = p.work * DAY_COST; p.fund = p.started ? Math.max(0, p.work - p.got) * DAY_PAY : Math.min(p.need, Math.round(p.fund * k)); delete d.worked; } }   /* 예전 저장: 모금 자릿수를 새 값에 맞춘다 */
    if (!d.proj && !d.fin) { d.proj = nextProject(town, d); if (!d.proj) d.fin = true; }
    return d;
  }
  const devName = (p) => `${DEV_FAC[p.fac].name} · ${DEV_FAC[p.fac].st[p.to - 1]}`;
  const stoneWork = (p) => p.to >= 3 || p.fac === "well";
  /** 공사가 끝났다: 단계를 올리고, 소식을 남기고, 지도를 다시 그린다 */
  function devFinish(w, town, d) {
    const p = d.proj, F = DEV_FAC[p.fac], st = F.st[p.to - 1]; d.lv[p.fac] = p.to; d.done.push({ fac: p.fac, to: p.to, day: w.day }); d.proj = null; d.crew = null; devOf(w, town);
    if (p.fund > 0) w.towns[town].treasury = (w.towns[town].treasury || 0) + p.fund;   /* 남은 돈은 마을 금고로 */
    const top = Object.entries(p.hands || {}).sort((x, y) => y[1] - x[1])[0], who = top && w.npcs[top[0]]; if (who) who.fame = (who.fame || 0) + 1;
    w.record("town_dev", `${w.towns[town].name}에 ${jo(st, "이/가")} 완공됐다${F.use[p.to - 1] ? ` (${F.use[p.to - 1]})` : ""}${who ? `. ${jo(who.name, "이/가")} 가장 많이 일했다` : ""}`, { actor: who ? who.id : null, town, imp: 3, sent: 3, wr: 0.5 });
    if (w.onMapChange) w.onMapChange(true); else rebuildMap(w);
  }
  /** 모금이 끝났다: 자재부터 산다. 시장에 있는 것은 제값에 사고, 없는 것은 마을 사람이 베고 캐 와서 그 값을 받는다 */
  function devStart(w, t, d) {
    const p = d.proj, id = stoneWork(p) ? "stone" : "wood", price = A.stockPrice(w, t, id); let m = p.work * (DAY_COST - DAY_PAY);
    p.started = true; p.have = 0; p.built = 0; p.fund -= m;
    const k = Math.min(Math.floor(m / price), Math.floor((t.stock || {})[id] || 0)); if (k > 0) { A.stockTake(t, id, k); A.paySale(w, t, id, k * price, undefined, k); m -= k * price; }
    const who = handsFor(w, t, 3); if (who.length) for (const n of who) A.gotPaid(w, n, m / who.length); else p.fund += m;
    w.record("build_start", `${t.name} 사람들이 모은 금화 ${p.need}닢으로 ${jo(DEV_FAC[p.fac].st[p.to - 1], "을/를")} 짓기 시작했다`, { town: t.id, imp: 2, wr: 0.2, data: { fac: p.fac, to: p.to } });
    if (w.onMapChange) w.onMapChange(true); else rebuildMap(w);
  }
  /** 아침마다: 형편이 되는 주민이 모금함에 보탠다. 다 모이면 공사를 시작한다. 공사는 사람이 터에 나와 일한 만큼만 나아간다 (siteHour) */
  function devDawn(w) {
    fixDawn(w);
    for (const t of Object.values(w.towns)) {
      if (t.fallen || !MAP.buildings.some((b) => b.town === t.id)) continue;
      const d = devOf(w, t.id), p = d.proj; if (!p) continue;
      if (!p.started) { p.fund += A.chipIn(w, t, p.need - p.fund, (p.by = p.by || {})); if (p.fund >= p.need - 0.01) devStart(w, t, d); }
      else { const lack = (p.work - p.got) * DAY_PAY * 0.5 - p.fund; if (lack > 0) p.fund += A.chipIn(w, t, lack, (p.by = p.by || {})); }
    }
    for (const t of Object.values(w.towns)) { siteCrew(w, t.id); houseHand(w, t); }   /* 오늘 나올 사람은 아침에 정해진다 */
    syncSites(w);
  }
  /** 플레이어가 보탠다 */
  function devDonate(w, town, n = 10) {
    const pl = w.player, d = devOf(w, town), p = d.proj;
    if (!p || p.started) return { text: "지금은 모금하지 않는다." };
    n = Math.min(n, Math.ceil(p.need - p.fund)); if (pl.gold < n) return { text: `금화 ${n}닢이 필요하다.` };
    pl.gold -= n; p.fund += n; p.by = p.by || {}; p.by[pl.id] = (p.by[pl.id] || 0) + n; const nm = devName(p); if (p.fund >= p.need - 0.01) devStart(w, w.towns[town], d);
    return { ok: true, text: p.started ? `${nm} 모금이 완료됐다. 공사를 시작한다.` : `${n}닢을 기부했다.` };
  }

  /* ================================================================ 공사 터 (docs/TOWN_GROWTH.md 5): 마을 시설 · 새 집 · 집 고치기가 모두 같은 길로 지어진다.
   *  자재 더미에서 들고 와(나르기) 터에서 한 토막씩 짓는다(짓기). 주민도 플레이어도 한 토막에 같은 품삯을 모인 돈에서 받고, 일한 만큼만 솟는다.
   *  열쇠: dev:마을 · house:마을 · job:마을:의뢰(목수인 내가 맡은 집) · fix:마을:집(주민 목수가 맡은 집) */
  const PART = 16, HOUR_PART = 3, HAUL = 0.35;   /* 하루 일 = 열여섯 토막 (주민은 한 시간에 둘). 집 고치기는 한 시간치가 세 토막. 나르기가 품삯의 3.5할 */
  function siteOf(w, key) {
    const [kind, town, id] = key.split(":"), t = w.towns[town]; let src = null, f = "got", per = PART, purse = null, stone = false, work = 0; if (!t) return null;
    if (kind === "dev") { src = ((devAll(w)[town] || {}).proj) || null; if (!src || !src.started) return null; purse = "fund"; stone = stoneWork(src); work = src.work; }
    else if (kind === "house") { src = t.build; if (!src) return null; f = "done"; purse = "pot"; work = src.need; }
    else { src = kind === "job" ? (ext(w).missions || []).find((m) => String(m.id) === id && !m.done && !m.ready) : (t.fixes || []).find((m) => String(m.hid) === id); if (!src || !src.started) return null; per = HOUR_PART; purse = kind === "fix" ? "pay" : null; stone = src.kind === "wall" && src.style !== "log"; work = src.work; }
    const total = work * per, done = Math.min(total, (src[f] || 0) * per);
    return { key, kind, town, src, f, per, purse, stone, total, done, left: Math.max(0, total - done), have: src.have || 0, k: total ? done / total : 1 };
  }
  const siteRate = (S) => (S.purse ? Math.max(0, S.src[S.purse] || 0) / Math.max(1, S.left - HAUL * S.have) : 0);
  function sitePay(w, S, n, v) { v = Math.min(v, S.purse ? S.src[S.purse] || 0 : 0); if (v > 0) { S.src[S.purse] -= v; if (n === w.player) { const b = S.kind === "fix" ? w.npcs[S.src.by] : null; root.Story.handTo(w, v, b && b.alive ? { from: b.id, why: "wage" } : { board: S.town, what: "공사 품삯", quiet: true }); } else A.gotPaid(w, n, v); } return v; }   /* 플레이어 몫: 주민 목수의 일은 그 목수가 이튿날 들고 오고, 마을 공사는 길드에서 받는다 */
  /** 자재 k토막을 터에 날라 두었다. 받은 품삯을 돌려준다 */
  function siteHaul(w, key, n, k) { const S = siteOf(w, key); if (!S) return 0; k = Math.min(k, S.left - S.have); if (!(k > 0)) return 0; const v = sitePay(w, S, n, siteRate(S) * HAUL * k); S.src.have = S.have + k; return v; }
  /** k토막을 지었다 (q: 솜씨 0.6~1.35, 좋을수록 더 나아간다). 날라 둔 것이 있으면 그것부터. 받은 품삯을 돌려준다 */
  function siteBuild(w, key, n, k, q = 1) {
    const S = siteOf(w, key); if (!S) return 0; const h = Math.min(S.have, k), v = sitePay(w, S, n, siteRate(S) * ((1 - HAUL) * h + (k - h)) * q), src = S.src;
    src.have = S.have - h; src[S.f] = (src[S.f] || 0) + k * q / S.per; src.hands = src.hands || {}; src.hands[n.id] = Math.round(((src.hands[n.id] || 0) + k * q) * 100) / 100;
    const N = siteOf(w, key); if (!N || N.left <= 1e-6) siteDone(w, S); else if (src.have > N.left) src.have = N.left;
    if (N && S.kind === "dev") siteStep(w, S.town);
    return v;
  }
  function siteDone(w, S) {
    const t = w.towns[S.town];
    if (S.kind === "dev") devFinish(w, S.town, devAll(w)[S.town]); else if (S.kind === "house") A.finishHouse(w, t); else if (S.kind === "job") finishBuildWork(w, S.src); else finishFix(w, t, S.src);
    syncSites(w);
  }
  /** 칸 하나를 다 세웠으면(방벽 한 도막 · 노점 하나) 그 자리에 바로 선다. 지도를 새로 빚지 않는다 */
  function siteStep(w, town) {
    const p = (devAll(w)[town] || {}).proj, L = (MAP.siteList || {})[town]; if (!p || !p.started || !L || L.fac !== p.fac) return;
    const i = Math.min(L.list.length - 1, Math.floor(p.got / p.work * L.list.length + 1e-6)); if (i <= (p.built || 0)) return;
    for (let j = p.built || 0; j < i; j++) { const [x, y, o] = L.list[j]; if (o) MAP.obj[MAP.I(x, y)] = o; } p.built = i;
    MAP.sig = A.allTownDefs(w).map((t) => t.id).join(",") + JSON.stringify(homeMods(w)); syncSites(w);
  }
  /** 오늘 공사 터에 나갈 만한 사람 순서: 목수, 일감이 적은 사람, 형편이 어려운 사람, 어제 하던 사람. 혼자 그 일을 맡은 사람은 자리를 비우기 어렵다 */
  function handsFor(w, t, k) {
    const all = w.residents(t.id, true).filter((n) => A.isAdult(n)), rn = ext(w).reno, prev = (((devAll(w)[t.id] || {}).crew) || {}).ids || [];
    const ok = all.filter((n) => n.controller !== "player" && !n.at_war && !(n.jail > 0) && !n.trip && !n.away && !n.retired && !A.illOf(n) && !n.towerLord && !n.towerApprentice && n.job !== "guard" && !(t.build && t.build.by === n.id) && !(rn && rn.builder === n.id) && !(t.fixes || []).some((f) => f.by === n.id));
    const score = (n) => { const pay = (t.pay || {})[n.job], solo = n.job !== "builder" && n.job !== "hand" && all.filter((m) => m.job === n.job).length < 2;
      return (n.job === "builder" ? 3 : 0) + (A.knows(n, "woodwork") ? 1 : 0) + (n.job === "hand" ? 1.5 : 0) + (n.gold < A.keepOf(w, n) ? 1 : 0) + clamp((DAY_PAY - (pay === undefined ? 6 : pay)) / 6, -1.5, 1.5) + (n.traits.kindness || 0) * 0.6 + (prev.includes(n.id) ? 0.8 : 0) - (solo ? 1.5 : 0) + (hashN(w.day >> 2, n.id, "site") % 100) / 66; };
    return ok.map((n) => [score(n), n]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).filter(([v], i) => i === 0 || v > 0.8).slice(0, k).map(([, n]) => n);
  }
  function siteCrew(w, town) {
    const d = devAll(w)[town], p = d && d.proj, t = w.towns[town]; if (!p || !p.started || t.fallen) return [];
    if (!d.crew || d.crew.day !== w.day) d.crew = { day: w.day, ids: handsFor(w, t, clamp(Math.round(w.residents(town, true).length / 5), 1, 4)).map((n) => n.id) };
    return d.crew.ids;
  }
  /** 새 집을 짓는 사람: 맡은 목수, 없으면 그날 손이 비는 마을 사람 */
  function houseHand(w, t) { const b = t.build; if (!b) return null; if (b.by !== null) return b.by; if (!b.hand || b.hand.day !== w.day) { const q = handsFor(w, t, 1)[0]; b.hand = { day: w.day, id: q ? q.id : null }; } return b.hand.id; }
  /** 이 사람이 오늘 일하는 공사 터의 열쇠 (없으면 null) */
  function siteKeyOf(w, n) {
    const t = w.towns[n.town]; if (!t || t.fallen || n.away || n.trip) return null;
    if (houseHand(w, t) === n.id) return "house:" + t.id; const f = (t.fixes || []).find((q) => q.by === n.id); if (f) return `fix:${t.id}:${f.hid}`;
    return siteCrew(w, t.id).includes(n.id) ? "dev:" + t.id : null;
  }
  /** 일하는 한 시간 (engine liveHour): 터에 나온 사람이면 그만큼 짓고 품삯을 받는다 */
  function siteHour(w, n) {
    if (n.controller === "player") return false; const key = siteKeyOf(w, n), S = key && siteOf(w, key); if (!S) return false;
    let e = 2 * A.vigor(n) * (0.85 + 0.1 * A.skillLv(n, "woodwork")) * (S.per === PART ? 1 : 1.5); const h = Math.min(S.have, e / (1 - HAUL)); e -= h * (1 - HAUL);
    siteBuild(w, key, n, Math.min(S.left, h + e)); A.addXp(n, "woodwork", 0.25);
    return true;
  }
  /* 터의 자리: 더미와 짓는 칸, 일꾼이 서는 칸. 지도가 바뀌거나 공사가 시작 · 이동 · 끝날 때만 다시 셈한다 */
  let sites = { list: [], solid: new Set() };
  function syncSites(w) {
    const list = [], solid = new Set(), add = (s, src) => { s.stand = standsOf(w, s, solid); { const o = src.pile, a = s.stand[0]; s.pile = o && a && standOk(w, o[0], o[1], solid) && standOk(w, o[0] + 1, o[1], solid) && !laneAt(s.town, o[0], o[1]) && !laneAt(s.town, o[0] + 1, o[1]) && dist(o[0], o[1], a[0], a[1]) < 13 ? o : pileFor(w, s, solid); if (s.pile) src.pile = s.pile; }   /* 더미는 한 번 부리면 터에서 멀어질 때까지 그 자리에 있다 */ list.push(s); for (let i = 0; i < 2; i++) if (s.pile) solid.add(MAP.I(s.pile[0] + i, s.pile[1])); if (s.lot && s.kind === "house") for (let y = s.lot.y; y < s.lot.y + s.lot.h; y++) for (let x = s.lot.x; x < s.lot.x + s.lot.w; x++) solid.add(MAP.I(x, y)); };
    sites = { list: [], solid: new Set() };
    for (const t of Object.values(w.towns)) {
      const c = TOWN_POS[t.id], p = (devAll(w)[t.id] || {}).proj, L = (MAP.siteList || {})[t.id]; if (!c || t.fallen) continue;
      if (p && p.started && L && L.fac === p.fac && L.list.length) { const i = Math.min(p.built || 0, L.list.length - 1), [x, y, o] = L.list[i]; add({ key: "dev:" + t.id, kind: "dev", town: t.id, fac: p.fac, to: p.to, i, n: L.list.length, at: [x, y], o, side: L.side }, p); if (p.fac === "wall") solid.add(MAP.I(x, y)); }
      const b = t.build, sl = b && extraHouses(t.id).find((q) => q.hid === b.hid); if (sl) add({ key: "house:" + t.id, kind: "house", town: t.id, at: [c[0] + sl.x + 2, c[1] + sl.y + sl.h - 1], lot: { x: c[0] + sl.x, y: c[1] + sl.y, w: sl.w, h: sl.h, hid: sl.hid } }, b);
    }
    const jobs = [...(w.player ? ext(w).missions || [] : []).filter((m) => m.type === "build" && !m.done && !m.ready && m.started).map((m) => [`job:${m.town}:${m.id}`, m]), ...Object.values(w.towns).flatMap((t) => (t.fixes || []).map((m) => [`fix:${t.id}:${m.hid}`, m]))];
    for (const [key, m] of jobs) { const bd = MAP.buildings.find((q) => q.town === m.town && q.kind === "house" && q.hid === m.hid); if (bd) add({ key, kind: key.split(":")[0], town: m.town, at: [bd.x + Math.floor(bd.w / 2), bd.y + bd.h - 1], lot: { x: bd.x, y: bd.y, w: bd.w, h: bd.h, hid: bd.hid }, door: bd.door }, m); }
    sites = { list, solid };
  }
  const standOk = (w, x, y, solid) => MAP.inb(x, y) && MAP.solid[MAP.I(x, y)] < 0 && !solid.has(MAP.I(x, y)) && walkable(w, x, y);
  /** 일꾼이 서는 칸: 짓는 것의 앞과 옆 */
  function standsOf(w, s, solid) {
    const [x, y] = s.at, out = [];
    if (s.lot) { for (const dx of [s.lot.w - 1, 1, 2, 3, 0]) out.push([s.lot.x + dx, s.lot.y + s.lot.h]); }
    else if (s.fac === "bridge") { const d = s.side > 0 ? -1 : 1; out.push([x + d, y + 1], [x + d, y], [x + 2 * d, y + 1], [x + 2 * d, y]); }
    else out.push([x - 1, y + 1], [x + 1, y + 1], [x - 2, y], [x + 2, y], [x, y + 1], [x - 1, y], [x + 1, y], [x - 1, y - 1], [x + 1, y - 1], [x, y - 1]);
    return out.filter(([a, b], i) => out.findIndex(([c, d]) => c === a && d === b) === i && standOk(w, a, b, solid) && !(s.door && a === s.door[0] && b === s.door[1]));
  }
  /** 마차가 지나는 칸: 광장을 가로지르는 두 줄과 북쪽 어귀로 돌아 나가는 줄(engine roadLineOf), 마을 사이 곧은 길 */
  function laneAt(town, x, y) {
    const [cx, cy] = TOWN_POS[town]; if (x === cx || y === cy || (y <= cy - 4 && x === cx + forgeGap(town)) || (y === cy - 4 && x > cx && x < cx + 3)) return true;
    return Object.values(MAP.lines || {}).some((L) => L.some(([ax, ay], i) => i && x >= Math.min(ax, L[i - 1][0]) - 1 && x <= Math.max(ax, L[i - 1][0]) + 1 && y >= Math.min(ay, L[i - 1][1]) - 1 && y <= Math.max(ay, L[i - 1][1]) + 1));
  }
  /** 자재 더미 자리: 터에서 대여섯 걸음 떨어진 두 칸. 길 · 문 앞 · 다른 터를 피하고, 마을 안쪽이 좋다 */
  function pileFor(w, s, solid) {
    const from = s.stand[0]; if (!from) return null; const [cx, cy] = TOWN_POS[s.town], seen = new Map([[from[0] + "," + from[1], 0]]), q = [from]; let best = null;
    const clear = (x, y) => standOk(w, x, y, solid) && [O.NONE, O.FLOWER].includes(MAP.obj[MAP.I(x, y)]) && !plotAt(x, y) && !extraHouses(s.town).some((b) => x >= cx + b.x - 1 && x <= cx + b.x + b.w && y >= cy + b.y - 1 && y <= cy + b.y + b.h);
    while (q.length) {
      const [x, y] = q.shift(), d = seen.get(x + "," + y);
      if (d >= 5 && !laneAt(s.town, x, y) && !laneAt(s.town, x + 1, y) && clear(x, y) && clear(x + 1, y) && clear(x, y + 1) && clear(x + 1, y + 1) && !MAP.buildings.some((b) => Math.abs(b.door[0] - x) <= 2 && y - b.door[1] >= -1 && y - b.door[1] <= 3)) {
        const g = [x, x + 1].filter((a) => [T.GRASS, T.SAND, T.FLOOR].includes(MAP.getT(a, y))).length, v = Math.abs(d - 6) * 1.5 + dist(x, y, cx, cy) * 0.12 - g * 3 + (x === s.at[0] ? 1 : 0); if (!best || v < best[0]) best = [v, x, y];
      }
      if (d < 10) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, key = X + "," + Y; if (!seen.has(key) && standOk(w, X, Y, solid)) { seen.set(key, d + 1); q.push([X, Y]); } }
    }
    return best && [best[1], best[2]];
  }
  /** 공사 터의 주민 자리: 더미와 터를 오간다. [x, y, 더미 쪽인가] */
  function siteStand(w, key, n) {
    const s = sites.list.find((q) => q.key === key); if (!s || !s.stand.length) return null;
    const c = (w.clock + n.id * 11) % 32, L = s.stand.slice(0, Math.max(1, s.stand.length - 1)), i = (s.kind === "dev" ? Math.max(0, siteCrew(w, s.town).indexOf(n.id)) : 0) % L.length;   /* 한 자리에 한 사람. 마지막 자리에는 날라 둔 자재가 놓인다 */
    if (c < 8 && s.pile) for (const [dx, dy] of [[n.id % 2, 1], [1 - n.id % 2, 1], [-1, 0], [2, 0]]) if (walkable(w, s.pile[0] + dx, s.pile[1] + dy)) return [s.pile[0] + dx, s.pile[1] + dy, true];
    return [...L[i], false];
  }
  /** 그 자리의 공사 터: 더미("pile")인가 짓는 곳("work")인가 */
  function siteAt(w, x, y, r = 0) {
    for (const s of sites.list) { if (s.kind === "fix") continue;
      if (s.pile && x > s.pile[0] - 0.2 - r && x < s.pile[0] + 2.2 + r && y > s.pile[1] - 0.6 - r && y < s.pile[1] + 1.1 + r) return { s, what: "pile" };
      const B = s.lot ? [s.lot.x, s.lot.y - (s.kind === "job" ? 1 : 0), s.lot.x + s.lot.w, s.lot.y + s.lot.h] : [s.at[0] - 0.6, s.at[1] - 1, s.at[0] + 1.6, s.at[1] + 1]; if (x > B[0] - r && x < B[2] + r && y > B[1] - r && y < B[3] + r) return { s, what: "work" }; }
    return null;
  }
  const buildSites = () => sites.list;
  /** 공사 터에 나온 주민의 지금: 더미로 가는 때(haul)인가, 자재를 들고 와 짓는 때인가 */
  function siteTurn(w, n) { const key = workingNow(w, n) && siteKeyOf(w, n), s = key && sites.list.find((q) => q.key === key); return s && s.stand.length ? { s, haul: !!s.pile && (w.clock + n.id * 11) % 32 < 8 } : null; }
  /** 공사 표지판 칸이면 그 마을 */
  /* 장날 노점 (docs/TOWN_GROWTH.md 13): 이레마다(day % 7 === 0) 8시~18시. 2단계는 이 마을 것을 조금 싸게, 3단계 뒤 두 노점은 다른 마을 물건 */
  /* 냇물 건너는 자리 (13절 다리): 1 징검돌은 느리게(0.55), 2 나무다리는 제 빠르기, 3 돌다리는 장날에 다른 마을 장수가 온다 */
  const bridgeLevelAt = (w, town) => Math.max(devOf(w, town).lv.bridge || 1, ((MAP.creeks || {})[town] || {}).cart ? 2 : 1);
  function creekAt(x, y) { for (const [town, c] of Object.entries(MAP.creeks || {})) if (c.x0 !== undefined && x >= c.x0 && x <= c.x1 && y >= (c.r0 ?? c.y) && y <= (c.r1 ?? c.y + 1)) return town; return null; }   /* 건너는 줄: r0~r1 (둑의 길 폭) */
  const creekCross = (x, y) => MAP.getT(x, y) === T.BRIDGE && creekAt(x, y) !== null;
  const onStones = (w) => { const x = Math.floor(w.ppos.x), y = Math.floor(w.ppos.y), t = creekCross(x, y) ? creekAt(x, y) : null; return t !== null && bridgeLevelAt(w, t) < 2; };
  const STALL_AT = [[-3, -3], [3, -3], [-2, -3], [2, -3], [-4, -3], [4, -3]];   /* 광장(7×7) 윗변 → 그 바깥. 앞에서부터 놓을 수 있는 자리에 */
  /* 장날은 마을마다: 그 마을을 세운 겨레의 장 주기(RACES market, 사람은 오일장). 가게는 날마다 연다 */
  const isMarketDay = (w, town) => A.marketDay(w, town);
  const stallOpen = (w, town) => isMarketDay(w, town) && !(town && w.towns[town].fallen) && w.clock >= 120 && w.clock < 720;
  function stallAt(w, x, y) {
    const o = objAt(w, x, y); if (o !== O.STALL && o !== O.STALL2) return null;
    const t = townAt(x + 0.5, y + 0.5); if (t === null || t === undefined || !TOWN_POS[t]) return null; const [cx, cy] = TOWN_POS[t];
    const i = STALL_AT.findIndex(([dx, dy]) => cx + dx === x && cy + dy === y); return i < 0 ? null : { town: t, i };
  }
  const hashN = (...a) => { let h = 2166136261; for (const c of a.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  function stallGoods(w, town, i) {
    const lv = devOf(w, town).lv.market || 1; if (lv < 2) return [];
    const far = (lv >= 3 && i >= 2) || (i === 1 && bridgeLevelAt(w, town) >= 3), others = Object.values(w.towns).filter((t) => String(t.id) !== String(town) && TOWN_POS[t.id]).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const src = far && others.length ? others[hashN(w.day, town, i) % others.length] : w.towns[town]; if (!src) return [];
    const st = src.stock || {}, ids = Object.keys(st).filter((id) => ITEMS[id] && !ITEMS[id].tool && st[id] > 0).sort();
    const out = [];
    for (let k = 0; out.length < 3 && k < ids.length * 2; k++) { const id = ids[hashN(w.day, town, i, k) % ids.length]; if (!out.some((g) => g.id === id)) out.push({ id, src: src.id, price: Math.max(1, Math.round(A.stockPrice(w, src, id) * (far ? 1.1 : 0.85))) }); }
    return out;
  }
  /** 노점 장수: 같은 마을 노점은 그 마을 어른 하나(노점마다 다른 사람, 날마다 바뀜), 먼 마을 장수 노점은 그 마을 사람 { n, far } */
  const stallCount = (w, town) => ((devOf(w, town).lv.market || 1) >= 2 ? STALL_AT.length : 0);   // 후보 수 (실제로 놓였는지는 지도로 본다)
  /** 놓을 노점 수: 2단계 둘, 3단계는 마을 사람 수대로 셋 · 넷 · 여섯 */
  const stallMax = (w, t) => { const pop = w.residents ? w.residents(t, true).length : 0; return pop >= 16 ? 6 : pop >= 9 ? 4 : 3; };
  function stallVendor(w, town, i) {
    if (i >= stallCount(w, town) || !TOWN_POS[town]) return null;
    { const [cx, cy] = TOWN_POS[town], [dx, dy] = STALL_AT[i], o = MAP.obj[MAP.I(cx + dx, cy + dy)]; if (o !== O.STALL && o !== O.STALL2) return null; }   // 노점이 실제로 놓인 자리만 (집에 막혀 못 놓인 자리도 있다)
    const g = stallGoods(w, town, i)[0], ok = (m) => m.controller !== "player" && !m.towerLord && !m.towerApprentice && !(m.jail > 0) && !(A.illOf && A.illOf(m)) && !m.retired && m.job !== "guard";
    if (g && String(g.src) !== String(town)) {   // 먼 마을 장수 (그 마을에 나설 사람이 없으면 이 마을 사람이 본다)
      const far = w.residents(g.src, true).filter(ok).sort((a, b) => a.id - b.id);
      if (far.length) return { n: far[hashN(w.day, town, i, "s") % far.length], far: true };
    }
    const folk = w.residents(town, true).filter(ok).sort((a, b) => a.id - b.id); if (!folk.length) return null;
    const used = new Set();
    for (let j = 0; j <= i; j++) {   // 같은 마을 노점끼리 같은 사람이 겹치지 않게
      const gj = stallGoods(w, town, j)[0]; if (gj && String(gj.src) !== String(town) && w.residents(gj.src, true).some(ok)) continue;
      let k = hashN(w.day, town, j, "s") % folk.length, tries = 0; while (used.has(folk[k].id) && tries++ < folk.length) k = (k + 1) % folk.length;
      used.add(folk[k].id); if (j === i) return { n: folk[k], far: false };
    }
    return null;
  }
  function stallSeller(w, town, i) {
    const v = stallVendor(w, town, i); if (!v) return "주민";
    return v.far ? `${w.towns[v.n.town].name} 상인 ${v.n.name}` : v.n.name;
  }
  /** 장날 노점을 보는 중이면 그 노점 번호 (같은 마을 장수만, 몸이 실제로 선다) */
  function sellingAt(w, n) {
    const t = n.town; if (!TOWN_POS[t] || !stallOpen(w, t)) return -1;
    for (let i = 0; i < stallCount(w, t); i++) { const v = stallVendor(w, t, i); if (v && !v.far && v.n.id === n.id) return i; }
    return -1;
  }
  const devSignAt = (w, x, y) => (objAt(w, x, y) === O.DEVSIGN ? townAt(x + 0.5, y + 0.5) : null);
  /* 물뿌리개 (docs/TOWN_GROWTH.md 13): 담는 양과 채울 곳. 우물 · 분수는 마을 발전 시설 */
  const CAN_MAX = 20;
  const canLeft = (w) => { const e = ext(w); return e.can === undefined ? CAN_MAX : e.can; };
  const canSource = (w, x, y) => { const o = objAt(w, x, y), t = MAP.getT(x, y); return o === O.FOUNTAIN ? "fountain" : o === O.WELL ? "well" : t === T.WATER || t === T.DEEP ? "water" : null; };
  function setup(w) {
    A.applyDefs(w);   /* 이 세계에서 생긴 직업 · 종족 · 물건으로 맞춘다 (다른 세계를 만들었다가 돌아왔을 수 있다) */
    ext(w); fight = null; curW = w; // 싸움은 저장하지 않는다
    A.syncContent(w); // 저장된 세계에 새로 더해진 마을·인물을 들인다
    rebuildMap(w); applyDishNames(w);
    w.onMapChange = (quiet) => { rebuildMap(w); if (G.onMapChange) G.onMapChange(quiet); };
    syncRests(w);   /* 잠든 곳·기념비 (U7) */
    syncSites(w);
    const e0 = ext(w);
    if (e0.respread) { // 마을 사이가 넓어진 저장: 땅의 기록을 가장 가까운 마을과의 거리를 지켜 새 마을 자리로 옮긴다
      const k = e0.respread, oldW = e0.mw || MW, towns = A.allTownDefs(w).map((t) => ({ nx: t.pos[0], ny: t.pos[1], ox: Math.round(t.pos[0] / k), oy: Math.round(t.pos[1] / k) }));
      const move = (x, y) => { const t = towns.reduce((b, c) => (Math.hypot(c.ox - x, c.oy - y) < Math.hypot(b.ox - x, b.oy - y) ? c : b)); return [Math.max(1, Math.min(MW - 2, t.nx + (x - t.ox))), Math.max(1, Math.min(MH - 2, t.ny + (y - t.oy)))]; };
      const mvIdx = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([key, v]) => { const pre = /^[a-z]/.test(key) ? key[0] : "", i = +key.slice(pre.length); const [x, y] = move(i % oldW, Math.floor(i / oldW)); return [pre + (y * MW + x), v]; }));
      e0.removed = mvIdx(e0.removed); e0.picked = mvIdx(e0.picked); e0.looted = mvIdx(e0.looted);
      e0.farm = Object.fromEntries(Object.entries(e0.farm || {}).map(([key, v]) => { const [x, y] = key.split(",").map(Number); const [nx, ny] = move(x, y); return [nx + "," + ny, v]; }));
      if (w.ppos) { const [x, y] = move(Math.floor(w.ppos.x), Math.floor(w.ppos.y)); w.ppos = { ...w.ppos, x: x + 0.5, y: y + 0.5 }; }
      e0.mw = MW; delete e0.respread;
    }
    if (e0.mw !== MW) { // 지도 크기가 바뀐 저장: 타일 번호로 적어 둔 기록을 옮긴다
      if (e0.mw === undefined) { e0.removed = {}; e0.picked = {}; }
      else { const mv = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => { const pre = /^[a-z]/.test(k) ? k[0] : "", i = +k.slice(pre.length); return [pre + ((Math.floor(i / e0.mw)) * MW + i % e0.mw), v]; })); e0.removed = mv(e0.removed); e0.picked = mv(e0.picked); e0.looted = mv(e0.looted); }
      e0.mw = MW;
    }
    if (root.Story) root.Story.setup(w);
    { const ws = e0.ws, wk = ws && w.player && wsWork(w); if (ws && !ws.hand && ws.steps && ws.steps.some((s) => s.do === "search" || (s.mode === "game" && !(wk && A.ranked(wk))))) { wsReturn(w, ws); e0.ws = null; } }   /* 옛 저장: 창에서 하던 순찰 · 기도 같은 일은 접고 빌린 것만 돌려준다 */
    if (e0.furn) for (const k of Object.keys(e0.furn)) if (/^\d+$/.test(k)) { const bd = MAP.buildings[+k]; if (bd) e0.furn[furnKey(bd)] = e0.furn[k]; delete e0.furn[k]; } // 옛 저장: 건물 번호 → 고정 키
    if (!e0.codex && w.player) { e0.codex = {}; for (const id of Object.keys(e0.inv)) note(w, id, null, "", true); } // 도감이 생기기 전의 저장
    const p = w.player;
    if (p && p.energy === undefined) p.energy = 100;
    if (p && (!w.ppos || !Number.isFinite(w.ppos.x) || !walkable(w, Math.floor(w.ppos.x), Math.floor(w.ppos.y)))) placeIn(w, p.town, "square");
    if (!w.dayOpen) A.beginDay(w);
    ensureTowerLords(w); towerWorldDay(w); lordDay = w.day;
    ensureTailors(w); ensureHerders(w);
    walkers.clear(); sitting.clear(); animals.length = 0; G.shake = 0; G.trauma = 0; G.hitStop = 0; G._lvSeen = null; G.meFlash = 0; G.popups.length = 0; G.worldFx.length = 0;
  }
  function placeIn(w, town, kind) {
    const pl = placeOf(town, kind) || placeOf(town, "square");
    w.ppos = { x: pl.x + 0.5, y: pl.y + 0.5 };
    const p = w.player;
    if (p) { p.outside = false; p.town = town; }
  }
  /* 새 삶: 이번 삶의 것(가방·수배·미션…)은 이전 인물에게 그대로 남고(n.ext), 새 인물은 빈손으로 시작한다.
   * 세계의 흔적(w.land)은 그대로, 화면 상태(w.session)는 새로. 지난 삶에서 고친 집은 건물로 남는다(w.innMods). */
  function resetLife(w) {
    const e = ext(w);
    w.innMods = w.innMods || {};
    for (const [town, h] of Object.entries(e.home || {})) { // 지난 삶의 집 공사는 건물로 남는다
      const m = w.innMods[town] = w.innMods[town] || {};
      for (const k of ["dx", "dw", "dh"]) m[k] = (m[k] || 0) + (h[k] || 0);
      for (const k of ["roof", "wall", "floor"]) if (h[k]) m[k] = h[k];
    }
    if (e.home) e.home = {}; // 건물로 옮겼으니 같은 공사가 두 번 더해지지 않게
    w.session = { facing: "down" };
    w.journal = []; w.papers = []; w.episodes = []; w.autoDays = 0; w.todayLog = []; w.lastPaper = w.day;
    for (const k of walkers.values()) { k.chase = false; k.fight = false; k.seek = null; }
  }
  /** 이 세계의 다른 사람으로 산다. 세상을 떠난 내 가족이면 내가 남긴 것을 그 사람이 모두 잇는다 (유산: engine inheritAs · 집과 수첩: 여기) */
  const HEIR_ALL = ["home", "furn", "stations", "herds", "trough", "rich", "codex", "dishName", "srcSeen", "realmSeen", "combosSeen"], HEIR_ONE = ["reno", "named", "gearOrders", "herdDay"];
  function liveAs(w, n) {
    const old = w.player, kin = old && !old.alive && A.kinList(w, old).some((k) => k.x === n), left = kin ? A.legacyOf(w, old) : [];
    if (old && old.alive) old.controller = "ai";
    if (kin) {
      A.inheritAs(w, old, n);
      const a = extOf(old), b = extOf(n);
      for (const k of HEIR_ALL) if (a[k]) { b[k] = { ...a[k], ...b[k] }; delete a[k]; }
      for (const k of HEIR_ONE) if (a[k]) { b[k] = a[k]; delete a[k]; }
      if (old.home && !A.isRuler(w, n)) n.home = old.home;   /* 왕이던 식구는 제 왕도에 그대로 산다 */
    }
    n.controller = "player"; n.energy = 100; if (!n.home) n.home = n.town;
    resetLife(w);
    w.playerId = n.id; w.ppos = null;
    const e = ext(w), oc = G.onCodex; G.onCodex = null;
    for (const [id, k] of Object.entries(n.inv || {})) if (ITEMS[id] && k >= 1) { give(w, id, Math.floor(k)); delete n.inv[id]; }   // 그 사람이 지니던 것 (물려받은 것도 여기 들어 있다)
    for (const id of ["hand", "hoe", "can", "seed_turnip", "axe", JOBS[n.job].fighter ? "sword" : "dagger", "skill", "bread"]) if (!has(w, id)) give(w, id, id === "seed_turnip" ? 6 : id === "bread" ? 2 : 1);
    G.onCodex = oc; if (e.named) for (const id of new Set(e.named.map((x) => x.id))) A.trimNamed(e.named, id, e.inv[id] || 0);
    for (const m of n.mem) if (w.events[m.e]) w.journal.push({ e: m.e, d: w.events[m.e].day, t: 0, s: m.f ? (w.events[m.e].actor === n.id || w.events[m.e].target === n.id ? "self" : "seen") : "told", v: m.v });
    if (kin && n.home === n.town && !n.at_war) { placeIn(w, n.home, "inn"); w.ppos.y += 0.6; }
    setup(w);
    for (const a of Object.values(w.assets || {})) if (a.owner === n.id && a.pending) log(w, `물려받은 ${jo(A.LEASE_NAME[a.kind], "은/는")} 열흘 안에 관련 일을 시작해야 유지된다.`);
    w.record("takeover", kin ? `${jo(n.name, "이/가")} ${old.name}의 뒤를 이었다${left.length ? `. 남긴 것은 ${left.join(" · ")}` : ""}` : `${jo(n.name, "이/가")} 새로운 마음가짐으로 하루를 시작했다`, { actor: n.id, target: kin ? old.id : null, town: n.town, imp: kin ? 4 : 3, wr: 0 });
  }
  function newLife(w, opts) {
    resetLife(w);
    const p = A.addPlayer(w, opts);
    p.energy = 100; p.home = opts.town;
    const e = ext(w);
    e.inv = {}; e.hot = []; e.codex = {};
    // 누구나 아는 것: 빵, 그리고 맨손으로 모으는 세 가지
    for (const [id, how] of [["bread", "빵집에서 구매"], ["branch", "나무 밑에서 줍기"], ["stone", "바위 주변에서 줍기"], ["fiber", "풀 뜯기"]]) note(w, id, how, "", true);
    // 빈손으로 시작한다: 맨손과 직업 기술, 빵 한 조각. 도구는 주워 모아 만들거나 가게에서 산다.
    for (const id of ["hand", "skill", "bread"]) give(w, id, 1);
    placeIn(w, opts.town, "inn");
    w.ppos.y += 0.6;
    setup(w);
    return p;
  }
  /** 시험 싸움 (테스트 창 → 싸움 시험): 내가 용사가 되어 마법 셋(불 · 얼음 · 번개, 보석 지팡이 계층)을 들고 바로 마왕과 붙는다.
   *  세계 되돌리기는 화면 쪽(ui.js sandbox)이 맡는다. 살아 있는 내가 없으면(용사가 죽은 세계 등) 첫 마을에서 새로 태어난다 */
  const TEST_ELS = ["fire", "frost", "storm"];
  function testLordFight(w) {
    if (fight && !fight.done) endFight(w, "fled");
    fight = null;
    let p = w.player;
    if (!p || !p.alive) { const town = Object.keys(w.towns)[0]; p = newLife(w, { name: "시험 용사", race: "human", job: "guard", town }); }
    p.role = "hero"; w.war.hero = p.id; w.war.active = true; p.at_war = true; p.jail = 0; w.autoDays = 0;
    p.health = Math.max(p.health, 10); p.energy = 100; p.hunger = 0;
    for (const el of TEST_ELS) if (EL()[el]) A.learn(p, "magic_" + el);
    const e = ext(w); give(w, "staff_silver", 1, "시험");   /* 은심 지팡이(3계층): 마왕까지 간 용사쯤 */
    ensureSpell(w);
    e.spellSlots = TEST_ELS.map((el) => (spellOf(w, el) || {}).name || null);
    startFight(w, "lord");
    return fight && fight.kind === "lord" ? e.spellSlots.filter(Boolean) : null;
  }
  function blockedReason(w) {
    const p = w.player;
    if (!p) return "캐릭터가 없다";
    if (!p.alive) return "세상을 떠났다";
    if (p.at_war && !(fight && !fight.done)) return p.role === "hero" ? "용사로서 전선에 있다" : `전선에서 복무 중 (${p.service_left}일 남음)`; // 진지에서 싸우러 나가 있는 동안은 움직인다
    if (p.jail > 0) return `감옥에 갇혀 있다 (${p.jail}일 남음)`;
    if (w.autoDays > 0) return `성격대로 지내는 중 (${w.autoDays}일 남음)`;
    if (p.trip) return "마차를 타고 가는 중";
    return null;
  }
  // ================================================================ 잠든 곳과 기념비 (U7, docs/UI_U7_STORY.md)
  /* 장례가 끝나면 그 겨레의 풍습대로 잠든 곳이 생긴다(인간 묘비 · 엘프 나무 · 드워프 돌무덤 · 수인 바람 장대 · 하플링 들꽃 봉분).
     큰 일(승리·해방·나라 세움·용사·산적 물리침)이 있던 마을 광장에는 기념비가 선다 (마을마다 셋까지).
     w.land.rests / w.land.monuments에 새긴 글까지 함께 적어 둔다 (사건 기록은 저장할 때 솎아지므로) */
  const REST_RACE = { human: "stone", elf: "tree", dwarf: "cairn", beastkin: "pole", halfling: "mound" };
  const REST_VALUE = { honor: "stone", wealth: "stone", harmony: "mound", lore: "book", wild: "tree", craft: "cairn" };
  const REST_WHERE = { stone: "신전 뒤뜰에 안장됐다", tree: "숲가에 추모 나무를 심었다", cairn: "돌무덤에 이름과 업적을 새겼다", pole: "바람에 유해를 뿌렸다", mound: "들꽃 언덕에 안장됐다", book: "마을 책에 이름을 남겼다" };
  const REST_ANCHOR = { stone: ["temple", 0, -1], tree: ["square", -13, 11], cairn: ["square", 9, -7], pole: ["square", 14, 11], mound: ["square", -13, -9] };
  const MONUMENT_KINDS = { victory: "승리", liberation: "해방", nation_founded: "건국", hero: "용사", bandits_beaten: "산적 격퇴", storm_held: "마을 수호", independence: "독립" };
  function restKindOf(n) { const r = A.RACES[n.race] || {}; return REST_RACE[n.race] || REST_RACE[r.base] || (r.culture && REST_VALUE[r.culture.value]) || "stone"; }
  const RESTS = (w) => (w.land.rests = w.land.rests || []), MONS = (w) => (w.land.monuments = w.land.monuments || []);
  function freeSpot(w, town, ax, ay, taken, paved) {   /* 앞 칸 둘레에서 풀밭 빈 칸 (길·건물·나무 위가 아닌 곳). paved면 돌마당도 된다 */
    const yd = (i) => !!MAP.yard && MAP.yard[i] === 1, doorNear = (x, y) => MAP.buildings.some((b) => Math.abs(b.door[0] - x) <= 1 && y >= b.door[1] && y <= b.door[1] + 2);
    for (let r = 0; r <= 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = ax + dx, y = ay + dy; if (!MAP.inb(x, y)) continue;
      const i = MAP.I(x, y), t = MAP.tile[i];
      if ((t !== T.GRASS && t !== T.DIRT && !(paved && yd(i) && !doorNear(x, y))) || MAP.solid[i] >= 0 || MAP.obj[i] !== O.NONE || taken.has(i) || townAt(x, y) !== town) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => MAP.inb(x + u, y + v) && MAP.tile[MAP.I(x + u, y + v)] === T.PAVE && !(paved && yd(MAP.I(x + u, y + v))))) continue;   // 길가는 비운다
      return [x, y];
    }
    return paved === false ? freeSpot(w, town, ax, ay, taken, true) : null;   /* 무덤은 풀밭 먼저, 없으면 마당에 */
  }
  function stampRests(w) {   /* 지도를 다시 지을 때마다 잠든 곳·기념비를 지도 칸에 다시 놓는다 (걸을 수는 있다) */
    for (const r of RESTS(w)) if (r.x !== undefined && MAP.inb(r.x, r.y) && MAP.obj[MAP.I(r.x, r.y)] === O.NONE) MAP.obj[MAP.I(r.x, r.y)] = O.REST;
    for (const m of MONS(w)) if (MAP.inb(m.x, m.y) && MAP.obj[MAP.I(m.x, m.y)] === O.NONE) MAP.obj[MAP.I(m.x, m.y)] = O.MONUMENT;
    if (MAP.yard) { let n = 0; for (const r of [...RESTS(w), ...MONS(w)]) if (r.x !== undefined && MAP.inb(r.x, r.y) && MAP.yard[MAP.I(r.x, r.y)] === 1) { MAP.yard[MAP.I(r.x, r.y)] = 2; n++; } if (n) MAP.ver = (MAP.ver || 0) + 1; }   /* 돌마당에 선 것은 테두리 돌을 두른 풀 한 칸 */
  }
  function epitaphOf(w, n) {   /* 한 줄: 그 사람 삶에서 가장 큰 일 (죽음·장례 말고) */
    const SKIP = new Set(["death", "murder", "fallen", "burial", "funeral", "ill", "injury", "enlist", "travel", "return", "arrival", "journey", "caught", "arrest", "theft", "quarrel", "insult", "gossip"]);   /* 떠남·다툼·병 같은 일은 묘비에 새기지 않는다 */
    const life = w.lifeOf(n.id, 2).filter((e) => !SKIP.has(e.kind) && (e.sent || 0) >= 0).sort((a, b) => b.imp - a.imp || b.day - a.day);
    if (n.dream && n.dreamDone) return `꿈을 이뤘다: ${A.dreamName ? A.dreamName(n) : ""}`;
    const good = A.deedLines(n).find((d) => d.good && d.w >= 4.5);   /* 평생 남을 도운 사람은 그 일이 남는다 (일을 바꾼 것보다) */
    if (good && !(life[0] && life[0].imp >= 5 && life[0].kind !== "career")) return good.text;
    return life[0] ? life[0].text.split(". ")[0].replace(/\.$/, "") : `${w.towns[n.home] ? w.towns[n.home].name : "이 땅"}에서 살았다`;
  }
  function syncRests(w) {   /* 장례가 치러진 사람마다 잠든 곳을 하나 (옛 저장은 불러올 때 남아 있는 장례 기록으로) */
    const have = new Set(RESTS(w).map((r) => r.nid)), taken = new Set(RESTS(w).filter((r) => r.x !== undefined).map((r) => MAP.I(r.x, r.y)));
    for (const e of w.events) {
      if (!e || e.kind !== "burial" || e.target === null || e.target === undefined || have.has(e.target) || !w.towns[e.town]) continue;
      const n = w.npcs[e.target]; if (!n) continue;
      const kind = restKindOf(n), death = w.events.find((x) => x && x.target === n.id && ["death", "murder", "fallen"].includes(x.kind)), dday = n.death_day ?? (death ? death.day : e.day - 2);
      const rec = { nid: n.id, name: n.name, town: e.town, kind, day: e.day, born: w.date(Math.max(0, dday - (n.age_days || 0))).replace(/ \d+일$/, ""), age: A.age(n), died: w.date(dday).replace(/ \d+일$/, ""), job: w.jobName(n), line: epitaphOf(w, n), where: REST_WHERE[kind] };
      const a = REST_ANCHOR[kind];
      if (a) {
        const pole = kind === "pole" && RESTS(w).find((r) => r.town === e.town && r.kind === "pole" && r.x !== undefined);   /* 바람 장대는 마을에 하나, 천 조각만 늘어난다 */
        const pl = placeOf(e.town, a[0]) || placeOf(e.town, "square");
        const spot = pole ? [pole.x, pole.y] : pl ? freeSpot(w, e.town, pl.x + a[1], pl.y + a[2], taken, false) : null;
        if (spot) { rec.x = spot[0]; rec.y = spot[1]; taken.add(MAP.I(spot[0], spot[1])); }
      }
      RESTS(w).push(rec); have.add(n.id);
    }
    for (const e of w.events) {   /* 기념비 */
      if (!e || !MONUMENT_KINDS[e.kind] || !w.towns[e.town] || MONS(w).some((m) => m.e === e.id) || MONS(w).filter((m) => m.town === e.town).length >= 3) continue;
      const sq = placeOf(e.town, "square"); if (!sq) continue;
      const spot = freeSpot(w, e.town, sq.x + 2, sq.y - 3, taken, true); if (!spot) continue;
      const names = [e.actor, e.target].filter((id) => id !== null && id !== undefined && w.npcs[id]).map((id) => w.npcs[id].name);
      MONS(w).push({ e: e.id, town: e.town, x: spot[0], y: spot[1], title: `${w.towns[e.town].name}의 ${MONUMENT_KINDS[e.kind]}`, line: e.text.replace(/\.$/, ""), when: w.date(e.day).replace(/ \d+일$/, ""), names });
      taken.add(MAP.I(spot[0], spot[1]));
    }
    stampRests(w);
  }
  const restAt = (w, x, y) => RESTS(w).filter((r) => r.x === x && r.y === y);
  const monumentAt = (w, x, y) => MONS(w).find((m) => m.x === x && m.y === y) || null;
  const restOf = (w, nid) => RESTS(w).find((r) => r.nid === nid) || null;
  function tick(w, mins) {
    if (w.player && w.player.alive && (!w.__spellChk || w.__spellChk !== w.day * 100 + Math.floor(w.clock / 60))) { w.__spellChk = w.day * 100 + Math.floor(w.clock / 60); ensureSpell(w); }
    const p = w.player;
    const d0 = w.day; A.advance(w, mins); if (w.day !== d0) { syncRests(w); gearDay(w); tailorLines(w); }   /* 장례·큰 일은 하루 끝에 기록된다 */
    // 배고픔: 깨어 있는 동안 조금씩 찬다 (반나절에 1). 먹으면 준다. 하루 끝에는 그날 먹은 끼니 수로 정산한다(셋 −2 · 둘 −1 · 하나 그대로 · 없음 +1, 저녁을 거르면 돈이 있을 때 집밥). 4가 넘으면 몸이 상한다
    if (p && p.alive && !p.at_war && !p.asleep) { p.hunger = Math.min(6, (p.hunger || 0) + mins / 720); if (p.hunger >= 3) p.energy = Math.max(0, p.energy - mins * 0.03); }
    if (p && p.alive && !p.at_war && p.jail === 0 && afterMidnight(w)) {
      p.energy = Math.max(0, p.energy - mins * 0.12);
      if (p.energy <= 0) faint(w, "기력이 다해 그 자리에 쓰러졌다.");
    }
    decayWanted(w); raidCheck(w); gearArrive(w);
    A.arriveDue(w);
    rideTick(w);
    syncPos(w);
    seeOut(w);
    if (w.ppos && w.player && w.player.alive) unstick(w);
    hungerWarn(w);
    if (root.Story) root.Story.afterTick(w);
  }
  /** 하루에 한 번: 배고픔이 위험하면 알린다. 예전엔 HUD 막대 색만 바뀌어, 돈이 떨어진 사람이 모르는 사이 굶어 죽었다 */
  function hungerWarn(w) {
    const p = w.player, e = ext(w);
    if (!p || !p.alive || p.at_war || (p.hunger || 0) < 2 || e.hungerDay === w.day) return;
    const town = w.towns[p.town] || w.towns[p.home], broke = p.gold < (town ? A.mealPrice(w, town) : 1);   // 집밥 한 끼 값. 마을 밖(떠도는 중)이면 1로 본다
    if (p.hunger >= 4) { e.hungerDay = w.day; log(w, `굶주려 몸이 상하고 있다 (체력 ${Math.round(p.health)}). 빵·사과·고기를 먹거나 주점에서 밥을 사 먹어야 한다.`, "warn"); }
    else if (broke && w.clock >= 600) { e.hungerDay = w.day; log(w, "배가 고프다. 밥값이 부족해 오늘 저녁 집밥을 먹을 수 없다. 일해서 돈을 벌거나 음식을 구해야 한다.", "warn"); }
  }
  function spend(w, mins, energy) {
    const p = w.player;
    if (mins) A.advance(w, mins);
    const ck = energy > 0 ? coldK(w) : 1;   // 겨울 바깥일은 기력이 더 든다 (털옷 · 털모자 · 건물 안이면 그대로)
    if (ck > 1 && ext(w).coldTold !== Math.floor(w.day / A.DPY)) { ext(w).coldTold = Math.floor(w.day / A.DPY); log(w, "추위 때문에 기력이 더 빨리 줄어든다."); }
    p.energy = clamp(p.energy - (energy > 0 ? energy * ck / A.vigor(p) : energy || 0), 0, 100);   // 기분이 좋으면 같은 일도 덜 지친다
    if (afterMidnight(w)) p.energy = Math.max(0, p.energy - mins * 0.12);
    syncPos(w);
    if (p.alive && p.energy <= 0 && !p.at_war && p.jail === 0) faint(w, "기력이 다해 쓰러졌다.");
    hungerWarn(w);
    if (root.Story) root.Story.afterTick(w);
  }
  /** 약속을 두고 잤다: 안 나간 것은 나다 (자는 동안은 상대가 왔는지 살피지 않는다) */
  const sleptOver = (w, mins) => { for (const ap of w.appts || []) if (ap.state === "planned" && ap.day === w.day && (ap.a === w.player.id || ap.b === w.player.id) && w.clock + mins >= (ap.hour - 4) * 60) ap.slept = true; };
  function sleep(w, how) {
    const p = w.player, mins = 1440 - w.clock, hours = mins / 60;
    let q = 1, text = how === "inn" ? "여관에서 하룻밤을 묵었다." : how === "home" ? "집에서 푹 잠들었다." : how === "guest" ? `${arguments[2] || "친구"}의 집에서 하룻밤 신세를 졌다.` : "바닥에 누워 잠들었다.";
    if (how === "inn") { const v = A.innStay(w, p.town, p); if (v) text += ` 방값으로 금화 ${v}닢을 냈다.`; }   // 024: 여관이 부르는 값, 여관 주인(요리사)에게
    if (how === "rough") q = 0.7;
    sleptOver(w, mins); delete p.supper; p.asleep = true; A.advance(w, mins); p.asleep = false; if (p.supper >= 1) text += ` 저녁값으로 금화 ${Math.round(p.supper)}닢을 냈다.`; delete p.supper; ext(w).round = null;
    p.energy = Math.round(Math.min(100, (40 + hours * 8) * q));
    p.health = Math.min(10, p.health + (how === "rough" ? 1 : 3));
    if (how === "rough" && !townAt(w.ppos.x, w.ppos.y) && w.rng.next() < 0.15) { const lost = Math.round(p.gold * 0.2); p.gold -= lost; text += ` 깨어 보니 금화 ${lost}닢이 사라졌다.`; }
    syncPos(w);
    log(w, `${text} 기력이 ${p.energy}까지 회복되었다.`);
    if (root.Story) root.Story.afterTick(w);
  }
  /** 잠깐 눈 붙이기: 낮에는 저녁까지, 저녁에는 새벽까지. 밤에 일하거나 새벽에 나설 사람의 잠 */
  const napTo = (w) => (w.clock < 600 ? 780 : w.clock >= 690 && w.clock < 1200 ? 1320 : null);
  function nap(w) {
    const p = w.player, to = napTo(w), h = (to - w.clock) / 60;
    sleptOver(w, to - w.clock); p.asleep = true; A.advance(w, to - w.clock); p.asleep = false; ext(w).nap = { day: w.day, h: Math.round(h * 10) / 10 };
    p.energy = Math.round(Math.min(100, p.energy + h * 8)); p.health = Math.min(10, p.health + h * 0.3); syncPos(w);
    return to === 780 ? "눈을 뜨니 창밖이 어둑하다." : "아직 어두운 새벽에 눈을 떴다.";
  }
  function faint(w, why) {
    const p = w.player;
    if (!p.alive) return;
    const mins = 1440 - w.clock;
    p.health = Math.max(p.health, 4);   /* 쓰러진 것뿐이다: 업혀 가는 동안 배고픔으로 숨지지 않게 먼저 돌본다 */
    p.asleep = true; A.advance(w, mins); p.asleep = false; ext(w).round = null;
    p.energy = 45; p.health = Math.max(p.health, 4);
    let text = why;
    let town = townAt(w.ppos.x, w.ppos.y) || p.town; if (w.towns[town].fallen) town = p.home && !w.towns[p.home].fallen ? p.home : nearTown(w);   /* 빼앗긴 마을에서 쓰러지면 사람들이 업고 나온다 */
    const hall = placeOf(town, "temple"), bed = hall && hall.b !== undefined && !ruined(w, MAP.buildings[hall.b]) ? "temple" : "square";
    if (!p.at_war && p.jail === 0 && p.alive) { p.town = town; placeIn(w, town, bed); w.ppos.y += 0.6; text += ` ${w.towns[town].name} ${bed === "temple" ? "신전" : "광장"}에서 눈을 떴다.`; }
    if (w.rng.next() < 0.3) { const lost = Math.round(p.gold * 0.15); p.gold -= lost; if (lost) text += ` 금화 ${lost}닢이 없어졌다.`; }
    log(w, text, "warn", "life");
    if (G.onFaint) G.onFaint(); // 화면: 열려 있던 업무 창·대화를 닫는다
  }
  // ---- 길에서 만나는 사람 (docs/DIVERSITY.md 8장): 앞길 화면 밖에 서 있다가 만난다. ext.road = { kind, x, y, d, who }
  const ROAD_GAP = 45;
  function roadStep(w, sp, dx, dy) {
    const e = ext(w), p = w.player, R = e.road;
    if (R) { const d = dist(w.ppos.x, w.ppos.y, R.x, R.y); if (d < 7) R.seen = true; if (d > 34 || w.day > R.day + 1) { e.road = null; if (root.Story) root.Story.roadGone(w, R); } return; }
    if (!p.outside || p.trip || p.at_war || fight) return;
    e.roadWalk = (e.roadWalk || 0) + sp; if (e.roadWalk < ROAD_GAP) return;
    e.roadWalk = 0;
    if (w.day <= (e.roadDay ?? -9) || w.rng.next() > 0.55 || !root.Story || inRealm(w.ppos.x, w.ppos.y)) return;
    for (let i = 0; i < 10; i++) {   /* 화면 밖 (가로 14칸, 세로 9칸 넘게) */
      const a = Math.atan2(dy, dx) + (w.rng.next() - 0.5) * 0.9, x = w.ppos.x + Math.cos(a) * 18, y = w.ppos.y + Math.sin(a) * 14;
      if (!walkable(w, Math.floor(x), Math.floor(y)) || townAt(x, y) || inRealm(x, y)) continue;
      const q = root.Story.roadPick(w); if (!q) return;
      e.road = { ...q, x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, day: w.day, i: Math.floor(w.rng.next() * 900) }; e.roadDay = w.day; return;
    }
  }
  /** 길에 선 사람의 모습 (바깥에서 온 사람이라 주민이 아니다) */
  let roadCache = null;
  function roadPerson(w, R) {
    if (!R || R.kind === "bag") return null;
    if (!roadCache || roadCache.i !== R.i) { const n = soldierLook(w, null, R.i, false); roadCache = { i: R.i, n: { ...n, id: -5000 - R.i, job: R.job || "farmer", gear: null, at_war: false, name: R.name || "" } }; }
    return roadCache.n;
  }
  const roadNear = (w, r = 1.9) => { const R = ext(w).road; return R && w.ppos && !fight && dist(w.ppos.x, w.ppos.y, R.x, R.y) < r ? R : null; };
  /** 마차: 타고 가는 동안은 수레를 따라가고, 닿으면 그 마을 광장에 내린다 */
  function rideTick(w, dt) {
    const p = w.player, e = ext(w); if (!p || !w.ppos) return;
    if (p.trip) {
      const tr = (w.trips || []).find((x) => x.id === p.trip);
      if (!tr) { p.trip = null; return; }
      e.ride = { ...(e.ride || {}), to: tr.to };
      if (!e.ride.met && absMin(w) >= tr.t0 + (tr.t1 - tr.t0) * 0.4) { e.ride.met = true; if (root.Story && root.Story.onEpisode) root.Story.rideMeet(w, tr); }   /* 마차 길에 일 하나 */
      const pt = A.tripPoint(w, tr), d = Math.hypot(pt[2], pt[3]) || 1, i = tr.riders.indexOf(p.id) + 1;
      const tx = pt[0] - pt[2] / d * i * 0.9 + 0.5, ty = pt[1] - pt[3] / d * i * 0.9 + 1;
      const f = dt === undefined ? 1 : Math.min(1, dt * 3);
      w.ppos = { x: w.ppos.x + (tx - w.ppos.x) * f, y: w.ppos.y + (ty - w.ppos.y) * f }; p.outside = true;
      return;
    }
    if (e.ride) {
      const to = e.ride.to; e.ride = null;
      p.outside = false; p.town = to; placeIn(w, to, "square");
      log(w, `마차가 ${w.towns[to].name}에 도착했다.`, "good");
      if (root.Story) root.Story.onEnterTown(w, to);
    }
  }
  /** 마부의 마차를 탄다 (요금은 길이에 따라) */
  function rideFare(w, from, to) { const r = A.routeOf(w, from, to); return r ? Math.max(4, Math.round(3 + r.len / 25)) : null; }
  function boardCoach(w, driver, to) {
    const p = w.player, fare = rideFare(w, driver.town, to);
    if (fare === null || p.gold < fare || driver.trip) return false;
    p.gold -= fare; driver.gold += fare;
    const now = w.day * 1440 + w.clock;
    const waiting = (w.waiting || []).filter((x) => x.to === to && w.npcs[x.id] && w.npcs[x.id].town === driver.town && !w.npcs[x.id].trip).slice(0, 3).map((x) => x.id);
    const tr = A.startTrip(w, driver, "people", driver.town, to, now + 2, { riders: [p.id, ...waiting] });
    if (!tr) { p.gold += fare; driver.gold -= fare; return false; }
    ext(w).ride = { to };
    log(w, `${driver.name}의 마차에 올랐다. ${w.towns[to].name}까지 ${Math.round((tr.t1 - tr.t0) / 60 * 10) / 10}시간.`);
    return true;
  }
  function syncPos(w) {
    const p = w.player;
    if (!p || !w.ppos || p.trip) return;
    if (p.at_war && fight && !fight.done) return; // 진지 밖 싸움터에 나가 있다
    if (p.at_war) { const c = placeOf(FRONT, "camp"); w.ppos = { x: c.x + 0.5, y: c.y + 1.5 }; p.outside = false; return; }
    if (p.jail > 0) { // 갇힌 동안은 경비대 건물 안 감방(안쪽 구석)에
      const bd = MAP.buildings.find((b) => b.town === p.town && b.kind === "guild");
      if (bd) { const fur = furnitureIn(w, bd), cell = [[bd.w - 2, bd.h - 1], [bd.w - 1, bd.h - 1], [1, bd.h - 1], [bd.w - 2, 2]].find(([rx, ry]) => !fur.some((f) => f.block && f.rx === rx && f.ry === ry)) || [1, 1];
        w.ppos = { x: bd.x + cell[0] + 0.5, y: bd.y + cell[1] + 0.5 }; }
      else { const g = placeOf(p.town, "guild"); w.ppos = { x: g.x + 0.5, y: g.y + 0.6 }; }
      p.outside = false; return;
    }
    const t = townAt(w.ppos.x, w.ppos.y);
    if (!p.outside && t !== p.town) placeIn(w, p.town, "square");
  }

  /** 벽이나 물체에 끼었으면 가장 가까운 설 수 있는 곳으로 꺼내 준다 */
  function unstick(w) {
    const x = Math.floor(w.ppos.x), y = Math.floor(w.ppos.y);
    const fits = (fx, fy) => bodyFits(w, fx, fy);
    if (standOK(w, w.ppos.x, w.ppos.y) && fits(w.ppos.x, w.ppos.y)) return false;
    if (walkable(w, x, y)) { w.ppos = { x: x + 0.5, y: y + 0.5 }; return true; } // 타일 가운데로
    const sid = MAP.inb(x, y) ? MAP.solid[MAP.I(x, y)] : -1;
    if (sid >= 0) { const bd = MAP.buildings[sid]; w.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5 }; return true; } // 건물 벽 속이면 문 앞으로
    for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (walkable(w, x + dx, y + dy)) { w.ppos = { x: x + dx + 0.5, y: y + dy + 0.5 }; return true; }
    return false;
  }
  // ================================================================ 움직임
  const SPEED = 4.2, RUN = 6.2;
  /** 연속 이동. dx, dy는 -1~1. dt는 실제 초. 마을 밖에서는 시간이 더 흐른다. */
  function move(w, dx, dy, dt, running) {
    const p = w.player;
    if (!p || blockedReason(w) || (fight && fight.intro > 0)) return false;
    const e = ext(w);
    if (dx || dy) {
      const len = Math.hypot(dx, dy); dx /= len; dy /= len;
      e.facing = faceOf(dx, dy, e.facing);
      if (fight && !fight.done) fight.dir = [dx, dy];   /* 기본 공격 · 구르기가 이쪽을 따른다 */
    } else return false;
    const sp = (running && p.energy > 5 ? RUN : SPEED) * dt * ((e.hasteUntil || 0) > absMin(w) ? 1.4 : 1) * fightSpeedMul() * (onStones(w) ? 0.55 : 1) * (root.Play && root.Play.load ? Math.max(0.5, 1 - 0.13 * root.Play.load.n) : 1);   /* 징검돌은 디디며 건넌다 (13절) */ // 바람 마법: 발이 가볍다 · 싸움 중 느려짐·묶임
    const nx = w.ppos.x + dx * sp, ny = w.ppos.y + dy * sp;
    unstick(w);
    const cx0 = Math.floor(w.ppos.x), cy0 = Math.floor(w.ppos.y);
    const upBd = (w.ppos.f || 0) > 0 ? insideBuilding(w) : null; // 위층에서는 문 밖으로 나갈 수 없다
    const roofX = (bx, by) => { // 지붕 뒤로 드나들기: 밖 → 지붕 깊이 안의 터, 지붕 뒤 → 밖
      if (!MAP.inb(bx, by) || !MAP.inb(cx0, cy0)) return false;
      const sa = MAP.solid[MAP.I(cx0, cy0)], sb = MAP.solid[MAP.I(bx, by)];
      if (sa < 0 && sb >= 0) return by - MAP.buildings[sb].y < roofDepth(MAP.buildings[sb]);
      if (sa >= 0 && sb < 0) return roofOf(w) === sa;
      return false;
    };
    const wallOut = (x, y) => { // 짝수 폭 건물 안쪽 (ex-1, ey) 왼쪽 절반은 앞벽이라 밖으로 나가지 못한다
      const bx = Math.floor(x), by = Math.floor(y);
      if (!MAP.inb(bx, by) || !MAP.inb(cx0, cy0)) return false;
      const sa = MAP.solid[MAP.I(cx0, cy0)], sb = MAP.solid[MAP.I(bx, by)];
      if (sa < 0 || sb >= 0 || roofOf(w) === sa) return false;
      const bd = MAP.buildings[sa], [ex] = entryOf(bd);
      return bd.w % 2 === 0 && cx0 === ex - 1 && x - BODY.l < ex - 0.5;
    };
    const ok = (x, y) => (crossOK(cx0, cy0, Math.floor(x), Math.floor(y)) || roofX(Math.floor(x), Math.floor(y))) && !wallOut(x, y) && bodyFits(w, x, y) && (!upBd || MAP.solid[MAP.I(Math.floor(x), Math.floor(y))] === upBd.id) && !(fight && !fight.done && coverAt(x, y, 0.2)) && !nodeAt(w, x, y);
    let moved = false;
    if (nx !== w.ppos.x && ok(nx, w.ppos.y)) { w.ppos.x = nx; moved = true; }   /* 실제로 움직였을 때만 (제자리 걸음을 '움직였다'로 치면 문턱에 걸려도 비껴 가지 않는다) */
    if (ny !== w.ppos.y && ok(w.ppos.x, ny)) { w.ppos.y = ny; moved = true; }
    if (dy > 0.3 && wallOut(w.ppos.x, ny) && ok(w.ppos.x + sp, w.ppos.y)) { w.ppos.x += sp; moved = true; }   /* 짝수 폭 문의 앞벽 쪽 절반에서 밖으로 나가려 하면 문 쪽으로 비껴 선다 (예전엔 문턱에 붙어 제자리 걸음) */
    if (!moved) return false;
    { const sid = MAP.solid[MAP.I(Math.floor(w.ppos.x), Math.floor(w.ppos.y))], sa = MAP.solid[MAP.I(cx0, cy0)];
      if (sid < 0) delete w.ppos.roof; else if (sa < 0 && !isEntry(MAP.buildings[sid], Math.floor(w.ppos.x), Math.floor(w.ppos.y))) w.ppos.roof = sid; } // 문 말고 다른 데로 터에 들어서면 지붕 뒤
    if (Math.floor(w.ppos.x) !== cx0 || Math.floor(w.ppos.y) !== cy0) stepOnStairs(w); // 계단 칸에 막 들어섰으면 층을 옮긴다
    if (running) p.energy = Math.max(0, p.energy - dt * 1.2);
    revealRealm(w);
    const t = townAt(w.ppos.x, w.ppos.y);
    if (t) {
      if (p.outside || p.town !== t) { p.outside = false; p.town = t; log(w, `${w.towns[t].name}에 들어섰다.`, "quiet"); G.onPlace && G.onPlace(w.towns[t].name); if (root.Story) root.Story.onEnterTown(w, t); }
    } else {
      p.outside = true;
      if (!banditCheck(w, sp)) roadStep(w, sp, dx, dy);
      // 마을 밖에서도 시간은 평소처럼 흐른다 (예전엔 한 칸에 4분씩 더 흘렀다)
    }
    stepRound(w); stepWs(w);
    return true;
  }
  /** 계단 칸을 디뎠다: 위·아래층의 같은 칸에 선다. 그 칸을 벗어났다가 다시 디뎌야 또 옮긴다(칸에 막 들어설 때만 불린다) */
  function stepOnStairs(w) {
    const bd = insideBuilding(w); if (!bd || !floorsOf(bd)) { if (w.ppos.f) w.ppos.f = 0; return false; }
    const f = floorOf(w, bd), tx = Math.floor(w.ppos.x), ty = Math.floor(w.ppos.y);
    const s = furnitureIn(w, bd, f).find((q) => q.stairs && bd.x + q.rx === tx && bd.y + q.ry === ty);
    if (!s) return false;
    const to = f + s.stairs; if (to < 0 || to >= floorsOf(bd).length) return false;
    w.ppos.f = to; w.ppos.x = tx + 0.5; w.ppos.y = ty + 0.5;
    if (G.onFloor) G.onFloor(bd, to);
    log(w, `${s.stairs > 0 ? "계단을 올라" : "계단을 내려가"} ${floorName(bd, to) || to + 1 + "층"}에 왔다.`);
    return true;
  }
  function facingTile(w) {
    const e = ext(w), d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[e.facing];
    return [Math.floor(w.ppos.x + d[0] * 0.8), Math.floor(w.ppos.y + d[1] * 0.8)];
  }
  function face(w, tx, ty) {
    const dx = tx + 0.5 - w.ppos.x, dy = ty + 0.5 - w.ppos.y;
    ext(w).facing = faceOf(dx, dy, ext(w).facing);
  }

  // ================================================================ 농사
  const fkey = (x, y) => x + "," + y;
  function canTill(w, x, y) {
    const p = w.player, t = MAP.getT(x, y);
    if (objAt(w, x, y) && objAt(w, x, y) !== O.FLOWER) return false;
    if (MAP.solid[MAP.I(x, y)] >= 0 || MAP.relic[MAP.I(x, y)]) return false;
    if (t === T.FIELD) { const pl = plotAt(x, y); if (pl) { const a = (w.assets || {})[`plot:${pl.town}:${pl.slot}`]; return !!a && a.owner === p.id; } }   // 빌린 밭은 빌린 사람만
    if (t === T.FIELD) return townAt(x, y) === p.town; // 공동 밭은 그 마을 사람만
    if (t === T.GRASS && p.home) {
      const h = homeBuilding(w);
      if (h && Math.hypot(x - h.door[0], y - h.door[1]) <= 6 && y > h.y + h.h - 1) return true;
    }
    return false;
  }
  function homeBuilding(w) { const p = w.player; return p && p.home ? MAP.buildings.find((b) => b.town === p.home && b.kind === "inn") : null; }
  /** 거름 편 땅에 심으면 하루 앞서 자란다 (거름은 그때 다 쓴다) */
  function richSoil(e, x, y) { const k = fkey(x, y); if (!(e.rich || {})[k]) return 0; delete e.rich[k]; return 1; }
  function farmDawn(w) {
    const e = ext(w), season = w.season;
    if (w.weather && ["비", "폭풍"].includes(w.weather.kind)) for (const f of Object.values(e.farm)) f.watered = w.day - 1; // 비 오는 날 아침엔 밭이 젖어 있다 (물 준 것과 같다)
    for (const [k, f] of Object.entries(e.farm)) {
      if (f.crop) {
        const c = CROPS[f.crop.type];
        if (!c.seasons.includes(season) && !(f.crop.common && season !== "겨울")) {   /* 공동 밭의 곡식은 봄에 심어 가을에 벤다 */ if (!f.crop.dead) { f.crop.dead = true; } }
        else if ((f.watered === w.day - 1 || f.soak === w.day - 1) && f.crop.g < c.days && !(f.weed && w.rng.next() < 0.5)) f.crop.g += 1 + (f.crop.boost === w.day - 1 ? 1 : 0);   /* 잡초가 난 칸은 이틀에 하루꼴로만 자란다 */
        if (!f.crop.dead && !f.weed && f.crop.g < c.days && w.rng.next() < 0.12) f.weed = true;   /* 자라는 밭에는 잡초가 난다 (잡초 뽑기 일은 이 칸이 있을 때만) */
      } else if (f.watered < w.day - 6 && w.rng.next() < 0.2) delete e.farm[k];
    }
    for (const [k, d] of Object.entries(e.rich || {})) if (w.day - d > A.DPY) delete e.rich[k];   /* 한 해 넘게 안 심으면 거름 기운이 빠진다 */
  }

  // ================================================================ 동물
  const ANIMAL = {
    rabbit: { name: "토끼", hp: 2, speed: 2.2, flee: 6, fleeSpeed: 5.6, drop: [["meat", 1]], zone: [T.GRASS], cap: 16 },
    deer: { name: "사슴", hp: 4, speed: 1.8, flee: 7, fleeSpeed: 5.2, drop: [["meat", 2], ["hide", 1]], zone: [T.GRASS, T.FLOOR], cap: 10 },
    boar: { name: "멧돼지", hp: 7, speed: 1.6, chase: 4.3, dmg: 1.5, aggro: 3, drop: [["meat", 3], ["hide", 1]], zone: [T.FLOOR], cap: 8 },
    wolf: { name: "늑대", hp: 5, speed: 2.4, chase: 4.8, dmg: 1.2, aggro: 6, drop: [["hide", 2]], zone: [T.WASTE, T.FLOOR], cap: 6, night: true },
    chicken: { name: "닭", hp: 1, speed: 1.2, flee: 2.5, fleeSpeed: 3, drop: [["meat", 1]], town: true, herd: 4, cap: 0 },
    /* 가축 (docs/RANCH.md 3): 공동 우리 안에서만 걷고 달아나거나 덤비지 않는다. herd는 우리 하나에 두는 수. 그림은 game/tex/beast/l_* */
    sheep: { name: "양", hp: 4, speed: 0.7, drop: [["meat", 2]], town: true, herd: 2, sheet: "l_sheep", cap: 0 },
    cow: { name: "소", hp: 8, speed: 0.5, drop: [["meat", 4], ["hide", 2]], town: true, herd: 1, sheet: "l_cow", cap: 0 },
    pig: { name: "돼지", hp: 5, speed: 0.8, drop: [["meat", 6], ["hide", 1]], town: true, herd: 2, sheet: "l_pig", cap: 0 },
  };
  /* ---------------------------------------------------------------- 공동 우리의 가축 한 마리 한 마리 (docs/RANCH.md 3 · 5): 세계에 적는다
   *  ext.herds[마을] = [{ k, town, type, name, vari, trust(정 0~5), pet(쓰다듬은 날), hungry(굶은 날 수), ready(쌓인 산물), shorn(털 깎은 날), out({x, y, day} 우리 밖) }]
   *  ext.trough[마을] = 여물통의 여물 수. 화면의 animals는 이 기록을 보이게 한 것(a.rec). 처음 볼 때 ANIMAL[].herd 수만큼 만든다 */
  const HERD_NAMES = { chicken: ["꼬꼬", "삐약이", "노랑이", "콩이", "보리", "깃털이"], sheep: ["몽실이", "구름이", "복실이", "솜이"], cow: ["누렁이", "얼룩이", "점박이", "음메"], pig: ["꿀꿀이", "통통이", "분홍이", "도토리"] };
  const TROUGH_MAX = 20, WOOL_DAYS = 6, PEN_CAP = 12, GROW_DAYS = 6, BROOD_DAYS = 3, BREED_GAP = 30;   /* 번식 (docs/RANCH.md 5) */
  const YOUNG_SHEET = { chicken: "l_chick", cow: "l_calf", sheep: "l_lamb", pig: "l_piglet" };
  /** 처음 무리의 암수: 닭은 첫째가 수탉, 양 · 돼지는 첫째 암컷 둘째 수컷, 소는 암소 */
  const firstSex = (type, k) => (type === "chicken" ? (k === 0 ? "m" : "f") : type === "cow" ? "f" : k % 2 ? "m" : "f");
  const herds = (w) => { const e = ext(w); return (e.herds = e.herds || {}); };
  const townKey = (town) => [...town].reduce((s, c) => s + c.charCodeAt(0), 0);
  function newHerd(w, town, type, k) {
    const e = ext(w), tk = townKey(town), H = herds(w)[town] || [], used = new Set(H.map((r) => r.name)), names = HERD_NAMES[type];
    let name = null; for (let i = 0; i < names.length && !name; i++) { const n = names[(tk + k + i) % names.length]; if (!used.has(n)) name = n; }
    for (let i = 2; !name; i++) if (!used.has(`${names[0]} ${i}`)) name = `${names[0]} ${i}`;
    e.herdSeq = (e.herdSeq || 0) + 1;
    return { k: e.herdSeq, town, type, name, sex: firstSex(type, k), vari: Math.floor(h2(tk, k, type.length * 13) * 64), trust: 1, pet: -1, hungry: 0, ready: 0, shorn: -99, out: null };
  }
  /** 그 마을 우리의 가축 기록 (처음이면 만든다. 2단계 · 2-1단계 저장의 잡힌 수 · 밖에 나온 것을 옮겨 온다) */
  function herdOf(w, town) {
    const H = herds(w);
    if (H[town]) { if (H[town].some((r) => !r.sex)) { const seen = {}; for (const r of H[town]) { const k = seen[r.type] = (seen[r.type] ?? -1) + 1; if (!r.sex) r.sex = firstSex(r.type, k); } } return H[town]; }   // 3~5단계 저장엔 암수가 없다
    const e = ext(w), list = H[town] = [];
    if (town[0] === "@") return list;   // 내 우리는 빈 채로 시작 (가축은 사 온다)
    for (const [type, def] of Object.entries(ANIMAL)) {
      if (!def.herd) continue;
      const gone = type === "chicken" ? (e.chickenGone || {})[town] || 0 : (e.herdGone || {})[town + ":" + type] || 0;
      for (let k = 0; k < def.herd - gone; k++) list.push(newHerd(w, town, type, k));
    }
    for (const s of (e.strays || []).filter((s) => s.town === town)) { const h = list.find((q) => q.type === s.type && !q.out); if (h) h.out = { x: s.x, y: s.y, day: s.day }; }
    return list;
  }
  /** 우리에서 모자란 수 (잡히거나 늑대에게 잃은 것) */
  const herdGone = (w, town, type) => Math.max(0, ANIMAL[type].herd - herdOf(w, town).filter((r) => r.type === type).length);
  function herdKilled(w, rec) {
    const H = herdOf(w, rec.town), k = H.indexOf(rec); if (k >= 0) H.splice(k, 1);
    const a = animals.find((q) => q.rec === rec); if (a) animals.splice(animals.indexOf(a), 1);
  }
  /* 우리 밖에 나온 가축 (docs/RANCH.md 4-1): 기록의 out에 자리를 적어 두어 멀리 갔다 와도 그 자리에 있다. 밤을 밖에서 나면 늑대가 물어 간다 */
  const strays = (w) => Object.values(herds(w)).flat().filter((r) => r.out);
  const inPenRect = (P, x, y) => x >= P.x0 && x < P.x1 + 1 && y >= P.y0 && y < P.y1 + 1;
  const sheetOf = (w, rec) => (rec.young ? YOUNG_SHEET[rec.type] : rec.type === "sheep" && w.day - rec.shorn < WOOL_DAYS ? "l_sheep_shorn" : ANIMAL[rec.type].sheet);
  /** 가축 한 마리의 우리 쪽 움직임. 몸을 직접 옮겼으면(목줄 · 안음) true */
  function herdMove(w, a, def, dt, inPen) {
    const P = a.pen, me = w.ppos, R = a.rec;
    if (a.carry || a.lead) {
      if (!me) return false;
      if (inPenRect(P, a.x, a.y) || (a.carry && inPenRect(P, me.x, me.y))) { const held = a.carry; bringIn(w, a); if (held) { const at = penSpot(w, P, a.id); if (at) { a.x = at[0]; a.y = at[1]; } } return true; }   // 안은 닭은 우리 안 빈 자리에 내려놓는다
      if (a.carry) { a.x = me.x + 0.15; a.y = me.y + 0.05; a.vx = a.vy = 0; if (R.out) { R.out.x = a.x; R.out.y = a.y; } return true; }   // 품에 안긴 닭
      const d = dist(a.x, a.y, me.x, me.y);   // 목줄: 한 칸 남짓 뒤를 따라온다 (막히면 사람 쪽으로 끌려온다)
      if (d > 1.1) { const sp = Math.min(4.2, d * 2.4); a.vx = (me.x - a.x) / d * sp; a.vy = (me.y - a.y) / d * sp; const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt, ok = (x, y) => walkable(w, Math.floor(x), Math.floor(y));
        if (ok(nx, ny) || d > 3 || !ok(a.x, a.y)) { a.x = nx; a.y = ny; } else if (ok(nx, a.y)) a.x = nx; else if (ok(a.x, ny)) a.y = ny; }   // 막히면 울타리를 따라 미끄러진다. 끌려 넘다 울타리 칸에 선 것은 마저 넘는다
      else a.vx = a.vy = 0;
      if (R.out) { R.out.x = a.x; R.out.y = a.y; }
      return true;
    }
    if (!a.out && !(a.calm > 0) && gateOpen(w, a.town) && !(handNow(w) && ext(w).ws.wid === "drive_herd")) {   // 문이 열려 있으면 가끔 문 쪽으로 기웃거리다, 문간에서 머뭇대다 빠져나간다 (한두 분에 한 마리쯤)
      const gx = P.gx + 0.5, gy = P.gy + 0.5;
      if (dist(a.x, a.y, gx, gy) < 1.25 && Math.random() < dt * 0.5) {
        a.x = gx + (a.x - gx) * 0.3; a.y = P.gy + 0.8; a.vx = 0; a.vy = -Math.max(0.6, def.speed); a.t = 1.5;   // 문간으로 한 걸음 (우리 안에 선 채면 곧 '돌아왔다'로 친다)
        a.out = true; R.out = { x: a.x, y: a.y, day: w.day }; a.stray = R;
        if (ext(w).strayTold !== w.day) { ext(w).strayTold = w.day; log(w, `우리 문이 열려 있다. ${jo(R.name, "이/가")} 밖으로 나갔다.`, "warn"); }
        return true;   // 이번 걸음은 문간으로 옮긴 것으로 끝 (앞서 잰 다음 자리로 되돌아가지 않게)
      } else if (Math.random() < dt * 0.04) { const d = dist(a.x, a.y, gx, gy); a.vx = (gx - a.x) / d * def.speed; a.vy = (gy - a.y) / d * def.speed; a.t = 1 + Math.random() * 2; }
    }
    if (a.out) {
      if (R.out) { R.out.x = a.x; R.out.y = a.y; }
      if (inPenRect(P, a.x, a.y)) bringIn(w, a);   // 제 발로 돌아왔다
    }
    return false;
  }
  /** 우리로 들였다: 밖에 나왔던 기록을 지운다 */
  function bringIn(w, a) {
    const led = a.lead || a.carry; a.out = false; a.lead = false; a.carry = false; a.calm = 30;   // 막 들어온 것은 한동안 문 쪽으로 가지 않는다
    if (a.rec) a.rec.out = null; a.stray = null;
    if (led) log(w, `${jo(a.rec ? a.rec.name : ANIMAL[a.type].name, "을/를")} 우리에 넣었다.`);
  }
  /* ---------------------------------------------------------------- 하루 (docs/RANCH.md 4 · 5): 날이 바뀔 때마다 우리마다 한 번 */
  const grazeDay = (w) => w.season !== "겨울" && !(w.weather && ["비", "폭풍", "눈"].includes(w.weather.kind));
  const troughOf = (w, town) => (ext(w).trough || {})[town] || 0;
  function herdDays(w) {
    const e = ext(w);
    for (const a of Object.values(w.assets || {})) if (a.kind === "plot") {   // 내 우리 공사 (목수, 하루) · 빌린 밭을 돌려주면 다시 밭
      if (a.penOrder !== undefined && w.day >= a.penOrder) { delete a.penOrder; a.pen = true; a.penOwner = a.owner; rebuildMap(w); if (a.owner === (w.player && w.player.id)) log(w, "내 우리가 완공됐다.", "good"); }
      if (a.pen && a.owner !== a.penOwner) { a.pen = false; rebuildMap(w); }
    }
    if (e.herdDay === undefined) e.herdDay = e.strayDay !== undefined ? Math.min(e.strayDay, w.day) : w.day;   // 2-1단계 저장은 strayDay부터
    if (w.day - e.herdDay > 30) e.herdDay = w.day - 30;
    while (e.herdDay < w.day) { e.herdDay++; for (const town of Object.keys(MAP.pens || {})) herdDay(w, town, e.herdDay); }
  }
  /* ---- 내 우리 (docs/RANCH.md 8): 빌린 밭을 목수에게 맡겨 우리로 고친다. 목동과 가까워지면(사이 30) 공동 우리에서 가축을 사고판다 */
  const OWN_CAP = 6, HERD_PRICE = { chicken: 30, sheep: 120, cow: 250, pig: 100 };
  const SEX_NAME = { chicken: { f: "암탉", m: "수탉" }, sheep: { f: "암양", m: "숫양" }, cow: { f: "암소", m: "황소" }, pig: { f: "암퇘지", m: "수퇘지" } };
  const plotAsset = (w, town, slot) => Object.values(w.assets || {}).find((a) => a.kind === "plot" && a.town === town && a.slot === slot) || null;
  /** 내가 가진 우리 (우리로 고친 내 빌린 밭) */
  const myPenKey = (w) => { const p = w.player; if (!p) return null; const a = Object.values(w.assets || {}).find((q) => q.kind === "plot" && q.pen && q.owner === p.id); const k = a && `@${a.town}:${a.slot}`; return k && MAP.pens && MAP.pens[k] ? k : null; };
  const herdUnlocked = (w, town) => { const p = w.player, hd = townHerder(w, town); return !!p && (p.job === "herder" || (!!hd && A.opinion(hd, p.id) >= 30)); };
  /** 살 때 암수: 그 종류 암컷이 있고 수컷이 없으면 수컷, 아니면 암컷 */
  const buySex = (H, type) => (H.some((r) => r.type === type && r.sex === "f") && !H.some((r) => r.type === type && r.sex === "m") ? "m" : "f");
  /** 그 마을의 목동 주민 (플레이어 말고) */
  const townHerder = (w, town) => w.alive().find((n) => n.town === town && n.job === "herder" && n !== w.player && A.isAdult(n) && !n.ill) || null;
  const PIG_DAYS = 10;
  /** 목동의 밤일 (docs/RANCH.md 7): 낮에 아무도 거두지 않은 산물을 곳간에, 늦은 털을 깎고, 여물통을 채우고, 밖에 나온 하나를 데려오고, 다 큰 돼지 하나를 잡는다 (둘 이상일 때) */
  function herderNight(w, town, day, H) {
    const T = w.towns[town], e = ext(w);
    let got = 0;
    for (const r of H) {
      if (r.out) continue;
      if ((r.type === "chicken" || r.type === "cow") && r.ready > 0) { const n = herdYield(r, r.ready); r.ready = 0; if (T) A.stockAdd(T, r.type === "cow" ? "milk" : "egg", n); got += n; }
      if (r.type === "sheep" && r.ready > 0 && day - 1 - r.shorn >= WOOL_DAYS) { const n = herdYield(r, 2); r.ready = 0; r.shorn = day - 1; if (T) A.stockAdd(T, "wool", n); }
      r.trust = Math.min(5, r.trust + 0.2); r.pet = Math.max(r.pet, day - 1);   // 목동이 하루 돌봐 주었다
    }
    if (!grazeDay(w)) e.trough[town] = Math.max(e.trough[town] || 0, Math.min(TROUGH_MAX, H.length));   // 풀을 베어 와 채운다
    const lost = H.find((r) => r.out && r.out.day < day && !animals.some((a) => a.rec === r && (a.lead || a.carry)));
    if (lost) { lost.out = null; const a = animals.find((q) => q.rec === lost); if (a) { a.out = false; a.stray = null; const at = penSpot(w, MAP.pens[town], lost.k * 7 + 3); if (at) { a.x = at[0]; a.y = at[1]; } } }   // 해 질 녘 하나는 찾아 들인다
    if (w.season === "봄" && H.length < PEN_CAP && H.some((r) => r.type === "cow" && r.sex === "f" && !r.young) && !H.some((r) => r.type === "cow" && r.sex === "m") && Math.random() < 0.1) {   // 봄이면 목동이 황소를 데려온다 (송아지가 나게)
      const b = newHerd(w, town, "cow", H.length); b.sex = "m"; b.name = H.some((r) => r.name === "황소") ? b.name : "황소"; H.push(b);
      if (w.ppos && townAt(w.ppos.x, w.ppos.y) === town) log(w, `${jo(townHerder(w, town).name, "이/가")} 황소를 데려왔다.`, "quiet");
    }
    const pigs = H.filter((r) => r.type === "pig" && !r.out), big = pigs.find((r) => r.ready >= PIG_DAYS);
    if (big && pigs.length >= 2) { herdKilled(w, big); if (T) { A.stockAdd(T, "meat", 6); A.stockAdd(T, "hide", 1); } }
    return got;
  }
  function herdDay(w, town, day) {
    const e = ext(w), H = herdOf(w, town), T = w.towns[town], graze = grazeDay(w);
    e.trough = e.trough || {};
    if (townHerder(w, town)) herderNight(w, town, day, H);
    for (const r of H.slice()) {
      if (r.out && r.out.day < day) {   // 밤을 밖에서 났다: 늑대가 물어 갔다 (데려오는 중이면 봐준다)
        const a = animals.find((q) => q.rec === r); if (a && (a.lead || a.carry)) { r.out.day = day; continue; }
        herdKilled(w, r); if (!T) { log(w, `밤사이 늑대가 내 우리 밖에 있던 ${jo(r.name, "을/를")} 물어 갔다.`, "warn"); continue; }
        w.record("herd_lost", `밤사이 늑대가 ${T.name}의 ${ANIMAL[r.type].name} ${r.name}${jo(r.name, "을/를").slice(-1)} 물어 갔다`, { town, imp: 2, sent: -2 });
        log(w, `밤사이 늑대가 ${T.name} 우리 밖에 있던 ${jo(r.name, "을/를")} 물어 갔다.`, "warn");
        for (const n of w.residents(town)) adjust(n, w.player.id, -3);   // 문을 열어 둔 것은 나다
        continue;
      }
      if (r.out) continue;
      const fed = graze || (e.trough[town] || 0) > 0;
      if (!graze && fed) e.trough[town]--;
      if (r.young && day - r.born >= GROW_DAYS) { r.young = false; if (T && w.ppos && townAt(w.ppos.x, w.ppos.y) === town) log(w, `${jo(r.name, "이/가")} 다 자랐다.`); }
      if (fed && (r.young || r.brood !== undefined && r.brood !== null)) { r.hungry = 0; }   // 새끼 · 알 품는 닭은 산물이 없다
      else if (fed) {
        r.hungry = 0;
        if (r.type === "chicken") r.ready = Math.min(3, r.ready + 1);
        else if (r.type === "cow") r.ready = Math.min(2, r.ready + 1);
        else if (r.type === "sheep") r.ready = day - r.shorn >= WOOL_DAYS ? 1 : 0;
        else if (r.type === "pig") r.ready = Math.min(PIG_DAYS, r.ready + 1);   // 돼지는 먹은 날만큼 자란다
      } else { r.hungry++; r.trust = Math.max(0, r.trust - 0.5); }
      if (r.pet < day - 1) r.trust = Math.max(0, r.trust - 0.1);   // 하루를 거르면 조금씩 멀어진다
    }
    herdBreed(w, town, day, H);
    const a = animals.filter((q) => q.town === town && q.rec); for (const q of a) q.sheet = sheetOf(w, q.rec);
  }
  /** 번식 (docs/RANCH.md 5): 봄 · 가을에 정 3 이상인 암수가 있으면 가끔 새끼가 난다(암컷마다 서른 날에 한 번). 닭은 둥지에 달걀이 쌓이면 품어 사흘 뒤 병아리. 우리가 차면 나지 않는다 */
  function herdBreed(w, town, day, H) {
    const P = (MAP.pens || {})[town] || {}, cap = P.own ? OWN_CAP : PEN_CAP, T = w.towns[town], near = w.ppos && townAt(w.ppos.x, w.ppos.y) === P.town, room = () => H.length < cap;
    const adult = (r) => !r.young && !r.out && r.hungry === 0;
    const born = (mother, type) => {
      const baby = newHerd(w, town, type, H.length); baby.young = true; baby.born = day; baby.sex = Math.random() < 0.5 ? "m" : "f"; baby.vari = mother.vari; baby.trust = Math.min(5, mother.trust / 2); H.push(baby);
      if (T) w.record("herd_born", `${T.name} 공동 우리에서 ${jo(mother.name, "이/가")} ${ANIMAL[type].name} 새끼 ${jo(baby.name, "을/를")} 낳았다`, { town, imp: 1, sent: 1 });
      if (near) log(w, type === "chicken" ? `${mother.name}의 둥지에서 병아리 ${jo(baby.name, "이/가")} 태어났다.` : `${jo(mother.name, "이/가")} 새끼 ${jo(baby.name, "을/를")} 낳았다.`);
      return baby;
    };
    for (const r of H.slice()) if (r.brood !== undefined && r.brood !== null && day - r.brood >= BROOD_DAYS) { r.brood = null; if (room()) born(r, "chicken"); }   // 품던 알이 깼다
    const broods = () => H.filter((q) => q.brood !== undefined && q.brood !== null).length;
    const rooster = H.some((r) => r.type === "chicken" && r.sex === "m" && adult(r));
    for (const r of H) if (r.type === "chicken" && r.sex === "f" && adult(r) && r.ready >= 1 && (r.brood === undefined || r.brood === null) && rooster && H.length + broods() < cap - 2 && H.filter((q) => q.type === "chicken").length + broods() < 6 && Math.random() < 0.15) { r.brood = day; r.ready = 0; }   // 닭은 품는 알까지 세어 여섯까지, 큰 가축 몫으로 두 칸은 비워 둔다
    if (!["봄", "가을"].includes(w.season)) return;
    for (const type of ["sheep", "cow", "pig"]) {
      if (!room()) return;
      const male = H.find((r) => r.type === type && r.sex === "m" && adult(r) && r.trust >= 3);
      if (!male) continue;
      for (const f of H.filter((r) => r.type === type && r.sex === "f" && adult(r) && r.trust >= 3 && day - (r.bred ?? -99) >= BREED_GAP)) if (room() && Math.random() < 0.12) { f.bred = day; born(f, type); }
    }
  }
  /* ---------------------------------------------------------------- 돌보기 (docs/RANCH.md 5 · 6). 공동 우리는 마을 것이라 거둔 것의 반은 마을 곳간에 */
  /** 정에 따른 산물 수: 기본 수 × 품질 배수 (GRADES, 정 0~5) */
  const herdYield = (rec, base) => { const g = A.gradeOf(rec.trust / 5); return Math.max(1, Math.floor(base * g.mult + Math.random() * 0.999)); };
  function shareOut(w, town, id, n, how) {
    if (town[0] === "@") { give(w, id, n, how, "내 우리"); return ""; }   // 내 우리의 것은 다 내 것
    const mine = Math.ceil(n / 2), T = w.towns[town];
    give(w, id, mine, how, T ? T.name : ""); if (T && n > mine) A.stockAdd(T, id, n - mine);
    return n > mine ? ` (마을 몫 ${n - mine})` : "";
  }
  const TRUST_LINE = [[4.5, "{n}는 나만 보면 달려온다."], [3, "{n}는 나를 잘 따른다."], [1.5, "{n}가 나를 알아본다."], [0, "{n}는 아직 나를 낯설어한다."]];
  const PET_LINE = { chicken: ["{n}가 꼬꼬댁 하고 고개를 갸웃했다.", "{n}가 손바닥을 콕 쪼았다."], sheep: ["{n}가 매애 하고 운다.", "{n}의 털이 폭신하다."], cow: ["{n}가 꼬리를 흔든다.", "{n}가 느릿하게 눈을 끔벅인다."], pig: ["{n}가 코를 킁킁댄다.", "{n}가 꿀꿀거린다."] };
  const fillName = (s, n) => s.replace(/\{n\}(는|가|의)/g, (_, j) => j === "의" ? n + "의" : jo(n, j === "는" ? "은/는" : "이/가"));
  /** 가축 앞에서 할 일 하나: 젖 짜기 · 털 깎기 · 쓰다듬기 */
  function herdChore(w, a) {
    const R = a.rec; if (!R) return { label: "쓰다듬기", run: () => "순하다." };
    if (R.type === "cow" && R.ready > 0) return { label: "젖 짜기", run: () => { const n = herdYield(R, R.ready); R.ready = 0; const s = shareOut(w, a.town, "milk", n, "젖 짜기"); spend(w, 10, 2); return `${R.name}의 젖을 짜 ${jo(`우유 ${n}`, "을/를")} 얻었다${s}.`; } };
    if (R.type === "pig" && R.ready >= PIG_DAYS && (w.player.job === "herder" || a.town[0] === "@")) return { label: "잡기", run: () => { herdKilled(w, R); shareOut(w, a.town, "meat", 6, "돼지 잡기"); shareOut(w, a.town, "hide", 2, "돼지 잡기"); spend(w, 30, 6); return `${jo(R.name, "을/를")} 잡았다. 고기 3 · 가죽 1을 얻고 나머지는 마을 곳간에 넣었다.`; } };   // 목동의 일 (목동이 아니면 도둑질)
    if (R.type === "sheep" && R.ready > 0 && w.day - R.shorn >= WOOL_DAYS) return { label: "털 깎기", run: () => { const n = herdYield(R, 2); R.ready = 0; R.shorn = w.day; a.sheet = sheetOf(w, R); const s = shareOut(w, a.town, "wool", n, "털 깎기"); spend(w, 15, 3); return `${R.name}의 털을 깎아 ${jo(`양털 ${n}`, "을/를")} 얻었다${s}.`; } };
    return { label: "쓰다듬기", run: () => {
      if (R.pet === w.day) return fillName(TRUST_LINE.find(([k]) => R.trust >= k)[1], R.name);
      R.pet = w.day; R.trust = Math.min(5, R.trust + 0.5);
      const L = PET_LINE[R.type]; return fillName(L[Math.floor(Math.random() * L.length)], R.name);
    } };
  }
  /** 여물통 앞: 가방의 풀섬유를 채운다 */
  function feedTrough(w, town) {
    const e = ext(w); e.trough = e.trough || {};
    const have = e.inv.fiber || 0, room = TROUGH_MAX - (e.trough[town] || 0);
    if (room <= 0) return "여물통이 가득하다.";
    if (!have) return (e.trough[town] || 0) ? `여물이 ${e.trough[town]} 남았다. 풀섬유가 있으면 더 채운다.` : "여물통이 비었다. 덤불에서 풀섬유를 뜯어 오자.";
    const k = Math.min(have, room); take(w, "fiber", k); e.trough[town] = (e.trough[town] || 0) + k; spend(w, 5, 1);
    return `여물통에 ${jo(`풀섬유 ${k}`, "을/를")} 넣었다 (${e.trough[town]}/${TROUGH_MAX}).`;
  }
  /** 닭장 앞: 쌓인 달걀을 모두 줍는다 */
  function collectEggs(w, town) {
    const hens = herdOf(w, town).filter((r) => r.type === "chicken" && !r.out && r.ready > 0);
    if (!hens.length) return null;
    let n = 0; for (const r of hens) { n += herdYield(r, r.ready); r.ready = 0; }
    const s = shareOut(w, town, "egg", n, "달걀 줍기"); spend(w, 5, 1);
    return `닭장에서 달걀 ${n}개를 주웠다${s}.`;
  }
  const penOfObj = (x, y) => Object.values(MAP.pens || {}).find((P) => x >= P.x0 && x <= P.x1 && y >= P.y0 && y <= P.y1) || null;
  /** 밖에 나온 가축에게: 밧줄을 들었으면 목줄을 건다, 닭은 맨손으로 안는다 */
  function leadAnimal(w, a) {
    const e = ext(w), item = e.hot[e.sel] || "hand", def = ANIMAL[a.type];
    if (!a.out) return null;
    const nm = a.rec ? a.rec.name : def.name;
    if (a.type === "chicken") { if (animals.some((q) => q.carry)) return "이미 닭을 안고 있다."; a.carry = true; return `${jo(nm, "을/를")} 품에 안았다.`; }
    if (item !== "rope") return `${jo(nm, "을/를")} 데려가려면 밧줄이 있어야 한다.`;
    if (animals.some((q) => q.lead)) return "밧줄은 하나뿐이다.";
    a.lead = true; return `${nm}에게 목줄을 걸었다.`;
  }
  /** 우리 안 빈 칸 하나 (여물통 · 닭장 칸은 뺀다) */
  function penSpot(w, pen, k) {
    for (let tries = 0; tries < 12; tries++) {
      const x = pen.x0 + Math.floor(h2(k, tries, 77) * (pen.x1 - pen.x0 + 1)), y = pen.y0 + Math.floor(h2(k, tries, 78) * (pen.y1 - pen.y0 + 1));
      if (walkable(w, x, y)) return [x + 0.5, y + 0.6];
    }
    return null;
  }
  const animals = [];
  let animalSeq = 0;
  const NEAR2 = [-2, 0, 2].flatMap((i) => [-2, 0, 2].map((j) => [i, j]));
  function updateAnimals(w, dt) {
    herdDays(w);
    if (hour(w) >= 19 || hour(w) < 6) for (const town of Object.keys((ext(w).penGate) || {})) if (gateOpen(w, town) && townHerder(w, town)) {   // 해 질 녘 목동의 문단속
      ext(w).penGate[town] = false;
      if (w.ppos && townAt(w.ppos.x, w.ppos.y) === town) log(w, `${jo(townHerder(w, town).name, "이/가")} 우리 문을 닫았다.`, "quiet");
    }
    const p = w.player, px = w.ppos ? w.ppos.x : 75, py = w.ppos ? w.ppos.y : 60;
    // 주변에 짐승을 채운다
    const counts = {};
    for (const a of animals) counts[a.type] = (counts[a.type] || 0) + 1;
    for (let i = animals.length - 1; i >= 0; i--) if (dist(animals[i].x, animals[i].y, px, py) > 55) animals.splice(i, 1);
    for (const [type, def] of Object.entries(ANIMAL)) {
      if (def.town) continue;
      const cap = def.night && !isNight(w) && hour(w) < 20 ? Math.floor(def.cap / 2) : def.cap;
      if ((counts[type] || 0) >= cap) continue;
      for (let tries = 0; tries < 6; tries++) {
        const ang = Math.random() * Math.PI * 2, r = 16 + Math.random() * 30;
        const x = Math.floor(px + Math.cos(ang) * r), y = Math.floor(py + Math.sin(ang) * r);
        if (!walkable(w, x, y) || townAt(x, y) || !def.zone.includes(MAP.getT(x, y))) continue;
        animals.push({ id: ++animalSeq, type, x: x + 0.5, y: y + 0.5, hp: def.hp, vx: 0, vy: 0, t: 0, state: "idle", hurt: 0, cd: 0 });
        break;
      }
    }
    // 공동 우리의 가축 (docs/RANCH.md 4). 털빛(vari)은 마을 · 종류 · 차례로 정해 다시 나도 같다. 우리가 없는 마을은 닭만 예전처럼 마을을 돈다
    for (const [key, P] of Object.entries(MAP.pens || {})) if (P.own && dist(P.gx, P.gy, px, py) <= 45) for (const R of herdOf(w, key)) if (!animals.some((a) => a.rec === R)) {   // 내 우리 (docs/RANCH.md 8)
      const def = ANIMAL[R.type], at = R.out ? [R.out.x, R.out.y] : penSpot(w, P, R.k * 7 + 3); if (!at) continue;
      animals.push({ id: ++animalSeq, type: R.type, town: key, pen: P, rec: R, sheet: sheetOf(w, R), vari: R.vari, out: !!R.out, stray: R.out ? R : null, x: at[0], y: at[1], hp: def.hp, vx: 0, vy: 0, t: Math.random() * 3, state: "idle", hurt: 0, cd: 0 });
    }
    for (const [town, [cx, cy]] of Object.entries(TOWN_POS)) {
      if (dist(cx, cy, px, py) > 45) continue;
      const pen = MAP.pens && MAP.pens[town];
      if (pen) {
        for (const R of herdOf(w, town)) if (!animals.some((a) => a.rec === R)) {   // 기록마다 한 마리 (밖에 나온 것은 그 자리에)
          const def = ANIMAL[R.type], at = R.out ? [R.out.x, R.out.y] : penSpot(w, pen, R.k * 7 + 3); if (!at) continue;
          animals.push({ id: ++animalSeq, type: R.type, town, pen, rec: R, sheet: sheetOf(w, R), vari: R.vari, out: !!R.out, stray: R.out ? R : null, x: at[0], y: at[1], hp: def.hp, vx: 0, vy: 0, t: Math.random() * 3, state: "idle", hurt: 0, cd: 0 });
        }
        continue;
      }
      const n = animals.filter((a) => a.type === "chicken" && a.town === town).length;
      const killed = (ext(w).chickenGone || {})[town] || 0;
      if (n + killed < 4) { const x = cx + 6 + (n % 3), y = cy + 10 + Math.floor(n / 3); if (walkable(w, x, y)) animals.push({ id: ++animalSeq, type: "chicken", town, x: x + 0.5, y: y + 0.5, hp: 1, vx: 0, vy: 0, t: 0, state: "idle", hurt: 0, cd: 0 }); }
    }
    const safe = !!insideBuilding(w) || !!townAt(px, py);   /* 집 안이나 마을에 있으면 들짐승이 더 쫓지 않는다 */
    const byTown = (x, y) => [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]].map(([i, j]) => townAt(x + i, y + j)).find(Boolean) || null, wallBy = (x, y, chase) => (chase ? [[-1, 0], [1, 0]] : NEAR2).some(([i, j]) => MAP.inb(Math.floor(x + i), Math.floor(y + j)) && MAP.solid[MAP.I(Math.floor(x + i), Math.floor(y + j))] >= 0);
    for (const a of animals) {
      const def = ANIMAL[a.type], d = dist(a.x, a.y, px, py);
      if (a.flock && a.rec) { a.flock(a, dt); continue; }   /* 풀밭 몰이 중 (handwork.js) */
      a.t -= dt; a.cd -= dt; a.hurt = Math.max(0, a.hurt - dt); a.turn = Math.max(0, (a.turn || 0) - dt); a.calm = Math.max(0, (a.calm || 0) - dt);
      const alive = p && p.alive && !p.at_war && p.jail === 0 && w.ppos;
      if (safe && a.state === "chase") { const s = def.chase / Math.max(0.1, d); a.state = "idle"; a.vx = (a.x - px) * s; a.vy = (a.y - py) * s; a.turn = 1.6; a.t = 1.6; }   /* 놓쳤다: 등을 돌려 물러난다 */
      else if (a.turn > 0) { /* 벽을 돌아가는 중: 정한 길로 */ }
      else if (def.chase && a.state !== "chase" && (safe || d >= def.aggro) && byTown(a.x, a.y)) { const [cx, cy] = TOWN_POS[byTown(a.x, a.y)], s = def.speed / Math.max(0.1, dist(a.x, a.y, cx, cy)); a.vx = (a.x - cx) * s; a.vy = (a.y - cy) * s; a.turn = 0.8; }   /* 사나운 짐승은 마을 곁에 머물지 않는다: 들로 돌아간다 */
      else if (def.chase && alive && !safe && (a.state === "chase" || (d < def.aggro && (a.type === "wolf" || a.hp < def.hp)))) {
        a.state = "chase";
        if (d > 14) a.state = "idle";
        const sp = def.chase;
        a.vx = (px - a.x) / d * sp; a.vy = (py - a.y) / d * sp;
        if (d < 0.9 && a.cd <= 0) { a.cd = 0.9; p.health -= def.dmg; G.onHurt && G.onHurt(def.name); if (p.health <= 0) { faint(w, `${def.name}에게 당해 쓰러졌다.`); } }
      } else if (def.flee && alive && d < def.flee) {
        a.state = "flee";
        a.vx = (a.x - px) / d * def.fleeSpeed; a.vy = (a.y - py) / d * def.fleeSpeed;
      } else if (a.t <= 0) {
        a.state = "idle"; a.t = 1 + Math.random() * 3;
        if (Math.random() < 0.6) { const ang = Math.random() * Math.PI * 2; a.vx = Math.cos(ang) * def.speed; a.vy = Math.sin(ang) * def.speed; } else { a.vx = a.vy = 0; }
      }
      const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt;
      const inPen = (x, y) => x >= a.pen.x0 + 0.2 && x <= a.pen.x1 + 0.8 && y >= a.pen.y0 + 0.35 && y <= a.pen.y1 + 0.9;   /* 가축은 우리 안에서만. 빠져나온 것은 그 마을 땅 안에서 */
      if (a.pen && herdMove(w, a, def, dt, inPen)) continue;
      const okA = (x, y) => walkable(w, Math.floor(x), Math.floor(y)) && MAP.solid[MAP.I(Math.floor(x), Math.floor(y))] < 0 && (a.pen ? (a.out ? townAt(x, y) === a.pen.town : inPen(x, y)) : (def.town || !townAt(x, y) || townAt(a.x, a.y)) && (!def.town || townAt(x, y) === a.town) && (!def.chase || ((a.state === "chase" || !byTown(x, y) || byTown(a.x, a.y)) && (!wallBy(x, y, a.state === "chase") || wallBy(a.x, a.y, a.state === "chase"))))); /* 몸이 긴 짐승은 벽에 바짝 붙지 않는다. 쫓을 때가 아니면 두 칸 띄운다 (마을 틀 밖으로 나온 집도) */ // 짐승은 건물(마탑 포함) 안으로 들어오지 않는다
      const bx = !okA(nx, a.y), by = !okA(bx ? a.x : nx, ny);   /* 가로로 간 자리에서 세로를 본다: 모서리에 대각선으로 파고들지 않게 */
      if (!bx) a.x = nx; if (!by) a.y = ny;
      if (bx || by) {   // 막혔다: 되튀어 같은 구석으로 다시 박지 않게, 트인 쪽으로 몸을 돌려 잠깐 그 길로 간다 (쫓기 · 달아나기도 그동안은 벽을 따라 돈다)
        const sp = Math.hypot(a.vx, a.vy) || def.speed, base = Math.atan2(a.vy, a.vx), side = Math.random() < 0.5 ? 1 : -1;
        for (const off of [0.5, 0.9, 1.4, 2.0, 2.6, Math.PI]) {
          const ang = base + off * side, tx = a.x + Math.cos(ang) * 0.45, ty = a.y + Math.sin(ang) * 0.45;
          if (okA(tx, ty)) { a.vx = Math.cos(ang) * sp; a.vy = Math.sin(ang) * sp; a.turn = 0.5 + Math.random() * 0.4; if (a.state === "idle") a.t = Math.max(a.t, 1 + Math.random() * 1.5); break; }
        }
      }
    }
    for (let i = 0; i < animals.length; i++) for (let j = i + 1; j < animals.length; j++) {   /* 가축끼리 한 덩어리로 뭉치지 않게: 서로 천천히 비켜난다 */
      const a = animals[i], b = animals[j]; if (!a.pen || a.pen !== b.pen || a.out || b.out || a.lead || b.lead || a.carry || b.carry || a.flock || b.flock) continue;
      const d = dist(a.x, a.y, b.x, b.y), far = a.type === "cow" || b.type === "cow" ? 1.5 : a.type === "chicken" && b.type === "chicken" ? 0.7 : 1.1; if (d >= far) continue;
      const g = d > 0.01 ? [(a.x - b.x) / d, (a.y - b.y) / d] : [1, 0], s = Math.min(0.5, far - d) * dt;
      for (const [q, k] of [[a, s], [b, -s]]) { const x = q.x + g[0] * k, y = q.y + g[1] * k, P = q.pen; if (x >= P.x0 + 0.2 && x <= P.x1 + 0.8 && y >= P.y0 + 0.35 && y <= P.y1 + 0.9 && walkable(w, Math.floor(x), Math.floor(y))) { q.x = x; q.y = y; } }
    }
  }
  /** 맨손 주먹질 (Space): 앞 칸의 야생 짐승을 약하게 친다. 마을 닭·사람은 치지 않는다(일부러 치려면 F). 짐승이 없으면 허공에 휘두를 뿐 */
  const PUNCH = 0.7;   // 토끼(2)는 세 번, 늑대(5)는 여덟 번: 맨손 사냥은 되지만 사나운 짐승은 무기가 낫다
  function punch(w, tx, ty) {
    const p = w.player;
    p.energy = Math.max(0, p.energy - 1);
    G.onSwing && G.onSwing();
    const a = !insideBuilding(w) && animals.find((x) => !ANIMAL[x.type].herd && (dist(x.x, x.y, tx + 0.5, ty + 0.5) < 1.1 || dist(x.x, x.y, w.ppos.x, w.ppos.y) < 1.4));   /* 바로 곁이면 비스듬해도 맞는다 */
    if (!a) return null;
    const t = hitAnimal(w, a, PUNCH, "주먹으로 쳤다");
    log(w, t); return t;
  }
  const FIST = 1.2;   // 사람을 주먹으로 (열 번 남짓이면 주저앉는다. 주먹으로는 죽지 않는다)
  /** 마을 가축이나 주민을 친다 (T: { an } | { n }. 화면이 먼저 한 번 묻는다). 무기를 들었으면 무기로, 아니면 주먹으로 */
  function hitSoft(w, T) {
    const p = w.player, e = ext(w), arm = (ITEMS[e.hot[e.sel]] || {}).weapon && has(w, e.hot[e.sel]);
    p.energy = Math.max(0, p.energy - (arm ? 1.5 : 1)); G.onSwing && G.onSwing();
    const t = T.n ? attackNPC(w, T.n, arm ? weaponDmg(w) : FIST, arm ? "베었다" : "때렸다", null, !arm) : hitAnimal(w, T.an, arm ? weaponDmg(w) : PUNCH, arm ? "베었다" : "주먹으로 쳤다");
    log(w, t, "quiet"); return t;
  }
  function hitAnimal(w, a, dmg, verb = "베었다") {
    const def = ANIMAL[a.type];
    if (def.herd && w.ppos) { const d = Math.max(0.1, dist(a.x, a.y, w.ppos.x, w.ppos.y)); a.vx = (a.x - w.ppos.x) / d * 2.2; a.vy = (a.y - w.ppos.y) / d * 2.2; a.turn = a.t = 0.8; }   /* 맞은 가축은 달아난다 */
    a.hp -= dmg; a.hurt = 0.3; feel(a.hp <= 0 ? "medium" : "small"); pushFx(G.worldFx, { kind: "hit", x: a.x, y: a.y - 0.3, t: 0.26, max: 0.26, seed: a.id });
    if (def.chase) a.state = "chase";
    if (a.hp > 0) return `${jo(def.name, "을/를")} ${verb}.`;
    animals.splice(animals.indexOf(a), 1);
    const got = [];
    for (const [id, n] of def.drop) { const k = n + (w.player.job === "adventurer" && Math.random() < 0.5 ? 1 : 0); give(w, id, k, `${def.name} 사냥`); got.push(`${ITEMS[id].name} ${k}`); }
    if (root.Story) root.Story.onKill(w, a.type);
    if (a.hunt) a.hunt();   /* 흔적을 쫓던 짐승 (handwork.js) */
    if (a.rec && a.rec.town[0] === "@") herdKilled(w, a.rec);   // 내 가축: 도둑질이 아니다
    else if (def.herd && a.town !== undefined && w.towns[a.town]) {   // 마을 가축: 주인이 있다
      if (a.rec) herdKilled(w, a.rec); else { const e = ext(w); e.chickenGone = e.chickenGone || {}; e.chickenGone[a.town] = (e.chickenGone[a.town] || 0) + 1; }   // 우리 없는 마을의 닭
      const what = `${w.towns[a.town].name}의 ${def.name} ${jo(a.rec ? a.rec.name : def.name, "을/를")}`, wit = witnesses(w, w.ppos.x, w.ppos.y, -1);
      if (wit.length) { crime(w, "livestock", null, 1, `${jo(w.player.name, "이/가")} ${what} 잡아 버렸다`); for (const n of wit) adjust(n, w.player.id, -8); }
      else w.record("theft_unknown", `누군가 ${what} 죽이고 달아났다`, { town: a.town, imp: 3, wr: 0.5, secret: w.player.id });   /* 본 사람이 없으면 소문만 돈다 */
    }
    return `${jo(def.name, "을/를")} 잡았다! (${got.join(", ")})`;
  }

  /** 걷는 방향 → 그림 방향. 대각선은 옆모습으로(정면·옆이 번갈아 깜빡이지 않게), 이미 옆을 보고 있으면 세로가 꽤 커져야 바꾼다 */
  function faceOf(dx, dy, prev) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax + ay < 1e-6) return prev || "down";
    const side = prev === "left" || prev === "right" ? ax >= ay * 0.45 : ax >= ay * 0.7;
    return side ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
  }
  // ================================================================ 주민의 움직임
  const walkers = new Map();
  const INTENT_LABEL = { forage: "음식을 구하러 나감", heal: "치료받으러 신전에", job: "새 일자리 알아보는 중", travel: "떠날 준비 중" };
  function dailyIntentWindow(w, n) {
    const dur = 2 + Math.floor(h2(n.id, w.day, 31) * 3);
    const start = 8 + Math.floor(h2(n.id, w.day, 37) * (10 - dur));
    return [start, start + dur];
  }
  function dailyIntentActive(w, n) {
    if (!n || !n.alive || n.controller === "player" || !isAdult(n) || n.at_war || n.trip || n.away || n.jail > 0 || n.towerLord || n.towerApprentice) return null;   // 아이는 혼자 숲·길목으로 나가지 않는다
    const h = hour(w);
    if (h < 8 || h >= 17) return null;
    const L = n.life && n.life.day === w.day ? n.life : null;
    if (L && (L.act === "sleep" || L.act === "meal" || L.act === "rite")) return null;
    const d = A.dayOf && A.dayOf(n, w), intent = d && d.intent;
    if (!intent || !INTENT_LABEL[intent]) return null;
    const [s, e] = dailyIntentWindow(w, n);
    return h >= s && h < e ? intent : null;
  }
  function scheduleSpot(w, n) {
    if (!n.alive || n.outside || n.controller === "player") return null;
    if (n.at_war) { const c = placeOf(FRONT, "camp"), St = w.war.storm, [fx, fy] = TOWN_POS[(St && St.town) || FRONT];
      if (campLost(w)) return [fx + (n.id % 9) - 4, fy + 24 + (n.id % 3)];   /* 마을이 넘어간 날: 북쪽 진지를 버리고 남쪽 길로 물러난다 */
      if (St && campNear(w, St.town) && !n.ill && absMin(w) >= stormAt(St) - 60) return [fx + (n.id % 2 ? -15 : 13), fy + 1 + (n.id % 3)];   /* 들이치는 때: 셋은 북쪽 문간에서 함께 싸우고(startSiege) 나머지는 동서 길목을 막는다 */
      const i = n.ill ? A.lying(w).indexOf(n) : -1; return n.ill ? [c.x + [-2, 2, -4, 4][i % 4], c.y + (i > 3 ? 2 : 0)] : [c.x + ((n.id % 7) - 3), c.y + 2 + (n.id % 3)]; }   /* 다친 병사는 치료 천막 앞 */
    if (n.trip) { // 길 위: 짐꾼·마부와 탄 사람들은 길을 따라 움직인다
      const tr = (w.trips || []).find((x) => x.id === n.trip), pt = tr && A.tripPoint(w, tr);
      if (pt) { const i = n.id === tr.by ? 0 : tr.riders.indexOf(n.id) + 1, d = Math.hypot(pt[2], pt[3]) || 1; return [pt[0] - pt[2] / d * i * 0.9, pt[1] - pt[3] / d * i * 0.9 + 0.5, false, undefined, undefined, undefined, "road"]; }
    }
    if (n.away && TOWN_POS[n.away.at]) return awaySpot(w, n);
    { const St = w.war.storm; if (St && St.town === n.town && !(n.jail > 0) && absMin(w) >= stormAt(St) - 60) { const [sx, sy] = TOWN_POS[n.town]; return stormFolk(w, n.town).includes(n) ? [sx + (n.id % 9) - 4, sy - 11] : [sx + (n.id % 7) - 3, sy + 17 + (n.id % 3)]; } }   /* 나선 사람은 북쪽 문간으로, 나머지는 남쪽 길로 */
    const atRite = n.life && n.life.day === w.day && n.life.act === "rite"; // 혼례·장례에는 탑주도 마을로 내려간다
    if (n.towerLord && !atRite) { const sp = lordSpot(w, n); if (sp) return sp; }
    if (n.towerApprentice && !atRite) { const sp = apprenticeSpot(w, n); if (sp) return sp; }
    const h = hour(w), hs = h2(n.id, w.day, 7), t = n.town;
    const [cx, cy] = TOWN_POS[t];
    const hh = houseOfNpc(n);
    const houseOf = () => { if (!n.house && A.withPlayer(w, n)) { const sp = workSpot(w, homeBuilding(w), n, A.asleep(w, n) ? 99 : Math.floor(h)); if (sp) return sp; }   /* 나와 한집에 사는 식구 */
      const b = MAP.buildings.find((q) => q.town === hh.town && q.kind === "house" && q.hid === hh.hid); if (b) return [b.door[0], b.door[1], true]; const pl = placeOf(t, myInn(w, t) ? "tavern" : "inn"); return [pl.x, pl.y, true]; }; // 집이 없으면 여관(내 방이면 주점)에서
    if (n.jail > 0) { const g = placeOf(t, "guild"); return [g.x, g.y, true]; }
    { const si = sellingAt(w, n); if (si >= 0) { const [dx, dy] = STALL_AT[si]; return [cx + dx, cy + dy + 1]; } }   // 장날: 제 노점 앞(광장 쪽)에 선다
    // 손님을 초대한 날: 약속 시간에는 집 안에서 기다린다
    // 집주인은 가운데, 같은 집 식구들은 저마다 빈자리에서 손님을 맞는다
    const vm = w.ext && (w.ext.missions || []).find((m) => !m.done && m.type === "visit" && m.town === hh.town && m.hid === hh.hid && m.day === w.day && h >= m.start - 0.5 && h < m.until);
    if (vm) {
      const hb = MAP.buildings.find((b) => b.town === vm.town && b.kind === "house" && b.hid === vm.hid);
      if (hb) {
        if (vm.to === n.id) return hostSpot(hb);
        const mates = w.residents(n.town, true).filter((x) => x.id !== vm.to && x.house === n.house && x.controller !== "player").map((x) => x.id);
        const free = []; const fur = furnitureIn(w, hb), [ex, ey] = entryOf(hb), [hx, hy] = hostSpot(hb);
        for (let ry = 1; ry < hb.h; ry++) for (let rx = 0; rx < hb.w; rx++) { const x = hb.x + rx, y = hb.y + ry; if ((x === ex && y === ey) || (x === hx && y === hy) || fur.some((f) => f.block && f.rx === rx && f.ry === ry)) continue; free.push([x, y]); }
        const i = mates.indexOf(n.id);
        if (i >= 0 && i < free.length) return free[i];
      }
    }
    // 낮(8~17시) 중 2~4시간은 그날 마음먹은 일(intent)을 화면에서도 한다
    const di = dailyIntentActive(w, n);
    if (di) {
      const bdOf = (kind) => MAP.buildings.find((q) => q.town === t && q.kind === kind);
      const slotI = Math.floor(h);
      if (di === "forage") {
        const baseAng = h2(n.id, w.day, 43) * Math.PI * 2 + Math.floor(h * 2) * 0.15;
        const baseR = 20 + Math.floor(h2(n.id, w.day, 47) * 11);
        for (let tries = 0; tries < 24; tries++) {
          const ang = baseAng + (tries * 0.35), r = tries < 12 ? baseR : 20 + (tries % 11);
          const x = Math.round(cx + Math.cos(ang) * r), y = Math.round(cy + Math.sin(ang) * r);
          if (walkable(w, x, y) && !townAt(x, y)) return [x, y, false];
        }
      } else if (di === "heal") {
        const sp = workSpot(w, bdOf("temple"), n, slotI + 53);
        if (sp) return sp;
        return spotNear(w, placeOf(t, "temple"), n.id, 2);
      } else if (di === "job") {
        const want = n.pioneer && JOBS[n.pioneer] ? n.pioneer : (n.dream && n.dream.job && JOBS[n.dream.job] ? n.dream.job : null);
        const kind = (want && JOBS[want] && JOBS[want].workplace) || "guild";
        return spotNear(w, placeOf(t, kind) || placeOf(t, "guild"), n.id, 2);
      } else if (di === "travel") {
        const gates = [[cx + TOWN_BOX.x0, cy], [cx + TOWN_BOX.x1, cy], [cx, cy + TOWN_BOX.y0], [cx, cy + 10]];
        const others = Object.keys(TOWN_POS).filter((id) => id !== t && w.towns[id] && !w.towns[id].fallen);
        const to = n.going && n.going.to && TOWN_POS[n.going.to] ? n.going.to : others[Math.floor(h2(n.id, w.day, 59) * others.length)];
        const g = to && TOWN_POS[to] ? gates.reduce((p, r) => (dist(...r, ...TOWN_POS[to]) < dist(...p, ...TOWN_POS[to]) ? r : p)) : gates[0];
        for (let k = 0; k < 16; k++) {
          const x = g[0] + ((k * 3 + n.id) % 3) - 1, y = g[1] + (Math.floor(k / 3) % 3) - 1;
          if (walkable(w, x, y)) return [x, y, false];
        }
        return [g[0], g[1], false];
      }
    }
    // 삶의 층(engine)이 정한 지금 할 일을 따라간다
    const L = n.life && n.life.day === w.day ? n.life : null;
    if (L) {
      const bdOf = (kind) => MAP.buildings.find((q) => q.town === t && q.kind === kind);
      const slotL = Math.floor(h);
      switch (L.act) {
        case "sleep": case "rest": case "chores": return houseOf();
        case "meal": { if (L.place === "tavern") { const sp = tavernSpot(w, bdOf("tavern"), n, slotL + 77); if (sp) return sp; } return houseOf(); }
        case "shop": { const sp = workSpot(w, bdOf("market"), n, slotL + 31); if (sp) return sp; break; }
        case "pray": { const sp = workSpot(w, bdOf("temple"), n, slotL + 41); if (sp) return sp; break; }
        case "social": {
          if (L.place === "tavern") { const sp = tavernSpot(w, bdOf("tavern"), n, slotL + 77); if (sp) return sp; }
          if (L.place === "house" && L.host !== undefined && w.npcs[L.host]) {
            const hn = houseOfNpc(w.npcs[L.host]), hb = hn && MAP.buildings.find((b) => b.town === hn.town && b.kind === "house" && b.hid === hn.hid);
            const sp = hb && workSpot(w, hb, n, slotL + 91); if (sp) return sp;
          }
          return spotNear(w, placeOf(t, "square"), n.id, 3);
        }
        case "rite": if (["temple", "forge", "market", "tavern"].includes(L.place)) { const sp = workSpot(w, bdOf(L.place), n, slotL + 61); if (sp) return sp; return spotNear(w, placeOf(t, L.place), n.id, 3); } // falls through: 광장·들판·언덕·냇가
        case "fish": case "play": {
          if (L.feast) { const f = fairSpot(w, n); if (f) return f; }
          if (L.place === "river") { // 냇가: 마을에서 가장 가까운 물가 근처에 앉는다
            const R0 = 30; let best = null, bd = 1e9;
            for (let y = cy - R0; y <= cy + R0; y += 2) for (let x = cx - R0; x <= cx + R0; x += 2) { const tt = MAP.getT(x, y); if (tt === T.WATER) { const d = dist(x, y, cx, cy) + ((L.spot || 0) % 7); if (d < bd && d > 8) { bd = d; best = [x, y]; } } }
            if (best) for (let r = 1; r <= 7; r++) { const ring = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && walkable(w, best[0] + x, best[1] + y)) ring.push([best[0] + x, best[1] + y]); if (ring.length) return ring[n.id % ring.length]; }   /* 그 물에서 가장 가까운 물가: 풀밭으로 새지 않게 */
          }
          if (L.place === "square") return spotNear(w, placeOf(t, "square"), n.id + (L.with || 0), 3);
          if (L.place === "tavern") { const sp = tavernSpot(w, bdOf("tavern"), n, slotL + 77); if (sp) return sp; }
          // 들판·냇가·언덕: 마을 밖 한 곳에 같이 간 사람들이 모여 논다
          const seed = (L.spot || 0) + (L.with !== undefined ? Math.min(n.id, L.with) * 7 : n.id), ang = (seed % 360) * Math.PI / 180, R = 22 + (seed % 9);
          const ox = Math.round(cx + Math.cos(ang) * R), oy = Math.round(cy + Math.sin(ang) * R * 0.7);
          for (let k = 0; k < 20; k++) { const x = ox + ((k * 7 + n.id) % 5) - 2, y = oy + ((k * 3 + n.id) % 4) - 1; if (walkable(w, x, y)) return [x, y]; }
          return spotNear(w, placeOf(t, "square"), n.id, 3);
        }
        case "kid": return L.place === "home" ? houseOf() : [cx - 2 + (n.id % 5), cy - 2 + (n.id % 4)];
        case "school": { const sp = workSpot(w, bdOf("temple"), n, slotL + 57); if (sp) return sp; return spotNear(w, placeOf(t, "temple"), n.id, 2); }
        case "help": { // 부모의 일터에서 곁을 지킨다
          const kind = (JOBS[L.job] && JOBS[L.job].workplace) || "square";
          if (kind === "fields") return [cx + FIELD_BOX.x0 + (n.id * 3 + slotL + 1) % 9, cy + FIELD_BOX.y0 + ((n.id + slotL) % 5)];
          if (ENTER.has(kind)) { const sp = workSpot(w, bdOf(kind), n, slotL + 13); if (sp) return sp; }
          return spotNear(w, placeOf(t, kind), n.id, 2);
        }
        default: break; // work: 아래의 일터 자리
      }
    }
    const onJob = L && L.act === "work";   /* 일하는 때는 사람마다 다르다: 새벽 빵집, 밤 경비 */
    if (!onJob && (h >= 22.5 || h < 6.5)) return houseOf();
    if (!isAdult(n)) return h < 18 ? [cx - 2 + (n.id % 5), cy - 2 + (n.id % 4)] : houseOf();
    if (workingNow(w, n)) { const key = siteKeyOf(w, n), at = key && siteStand(w, key, n); if (at) return [at[0], at[1]]; }   // 공사 터에 나온 사람: 일하는 동안은 광장에 가지 않고 더미와 터를 오간다
    if (!onJob && h >= 18) return hs < 0.25 + (1 - n.traits.greed) * 0.4 ? spotNear(w, placeOf(t, "tavern"), n.id, 3) : houseOf();
    if (h >= 12 && h < 13.5 && hs < 0.6) return spotNear(w, placeOf(t, "square"), n.id, 3);
    if (h >= 15 && h < 18 && hs > 0.7) return spotNear(w, placeOf(t, "square"), n.id, 3);
    const rn = w.ext && w.ext.reno;
    if (rn && rn.builder === n.id && h >= 8 && h < 17) { const hb = MAP.buildings.find((b) => b.town === rn.town && b.kind === "inn"); if (hb && n.town === rn.town) return [hb.x + hb.w, hb.y + hb.h + 1]; }
    if (onJob && n.job === "guard" && (h >= 18 || h < 7) && A.nightWatch(w, n)) { const beat = ["square", "market", "tavern", "temple", "forge", "inn", "guild"].filter((q) => placeOf(t, q)); return spotNear(w, placeOf(t, beat[(n.id * 3 + Math.floor(h * 3)) % beat.length]), n.id, 2); }   /* 밤을 지키는 경비: 불 꺼진 마을을 한 바퀴씩 돈다 */
    const kind = n.job === "guard" && n.id % 2 ? "square" : (JOBS[n.job] && JOBS[n.job].workplace) || "square";
    const slot = Math.floor(h); // 한 시간마다 자리를 바꾼다
    if (kind === "fields") return [cx + FIELD_BOX.x0 + (n.id * 3 + slot) % 9, cy + FIELD_BOX.y0 + ((n.id + slot) % 5)];
    // 일터 건물이 있으면 대개 안에서 일한다 (가끔 문 앞에 나와 있다)
    if (ENTER.has(kind) && !(kind === "inn" && myInn(w, t)) && h2(n.id, slot + w.day * 24, 19) > 0.22) { // 내 방이 된 여관 안에는 주민이 들어오지 않는다
      const b = MAP.buildings.find((q) => q.town === t && q.kind === kind);
      const sp = b && workSpot(w, b, n, slot);
      if (sp) return sp;
    }
    return spotNear(w, placeOf(t, kind) || placeOf(t, "square"), n.id, 2);   /* 그 마을에 일터 장소가 없으면(우리 없는 마을의 목동 등) 광장에서 */
  }
  // ================================================================ 마탑의 탑주
  /* 탑마다 마법사 한 사람이 탑주(n.towerLord = 속성)로 탑에 산다. 낮엔 층을 오가며 연구하고 밤엔 꼭대기 방에서 잔다.
   * 탑주가 죽거나 다른 일을 하게 되면, 그 속성을 아는 마법사 → 다른 마법사(그 속성을 익힌다) 순으로 탑을 잇고, 없으면 먼 곳에서 마법사가 온다. */
  const towerOf = (el) => MAP.buildings.find((b) => b.kind === "tower" && b.el === el) || null;
  const lordOfTower = (w, el) => w.npcs.find((n) => n.alive && n.towerLord === el && n.controller !== "player") || null;
  /* 탑 둘레의 그 속성 땅: 탑주가 표본을 모으러 나가는 곳. 물가·절벽은 그 곁의 걸을 수 있는 땅 */
  const LORD_LAND = {
    waste: { tiles: [T.WASTE], edge: false, name: "황무지", sample: "그을린 돌" },
    deep: { tiles: [T.WATER, T.DEEP], edge: true, name: "물가", sample: "차가운 물" },
    cliff: { tiles: [T.CLIFF], edge: true, name: "바위 절벽 아래", sample: "바위 조각" },
    sand: { tiles: [T.SAND], edge: false, name: "모래톱", sample: "바람에 깎인 모래" },
    forest: { tiles: [T.FLOOR], edge: false, name: "숲", sample: "이끼와 씨앗" },
    plain: { tiles: [T.GRASS], edge: false, name: "들판", sample: "볕에 바랜 풀" },
  };
  const lordLandOf = (el) => LORD_LAND[((root.MAGIC_EL || {})[el] || {}).land] || LORD_LAND.plain;
  const fieldCache = new WeakMap(); // 탑 건물마다 (지도를 다시 빚으면 건물도 새로 생긴다)
  function fieldTiles(w, bd) {
    if (fieldCache.has(bd)) return fieldCache.get(bd);
    const LL = lordLandOf(bd.el), want = new Set(LL.tiles), out = [], cx = bd.x + 2, cy = bd.y + 2;
    for (let y = cy - 13; y <= cy + 13; y++) for (let x = cx - 13; x <= cx + 13; x++) {
      if (!MAP.inb(x, y) || x < 6 || y < 8 || x > MW - 7 || y > MH - 6 || dist(x, y, cx, cy) < 4 || dist(x, y, cx, cy) > 13 || MAP.solid[MAP.I(x, y)] >= 0 || !walkable(w, x, y) || plotAt(x, y)) continue;
      const on = want.has(MAP.getT(x, y)), by = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => want.has(MAP.getT(x + dx, y + dy)));
      if (LL.edge ? by : on) out.push([x, y]);
    }
    fieldCache.set(bd, out);
    return out;
  }
  /** 지금 수습 마법사가 표본을 모으러 나가 있을 때인가: 아침(8~12시)·오후(14~17시)에 두 시간 단위로 대개, 궂은 날은 안 나간다 */
  function fieldOut(w, n) {
    const h = hour(w), bd = n.towerApprentice && towerOf(n.towerApprentice);
    if (!bd || !((h >= 8 && h < 12) || (h >= 14 && h < 17))) return false;
    if (w.weather && ["비", "폭풍", "눈"].includes(w.weather.kind)) return false;
    return h2(n.id, Math.floor(h / 2) + w.day * 12, 31) < 0.65 && fieldTiles(w, bd).length > 0;
  }
  /** 수습 마법사의 자리: 밤엔 서고에서 자고, 낮엔 표본을 모으러 나가거나 연구실·서고에서 탑주를 거든다 */
  function apprenticeSpot(w, n) {
    const bd = towerOf(n.towerApprentice); if (!bd) return null;
    const h = hour(w), slot = Math.floor(h), F = floorsOf(bd);
    if (A.asleep(w, n)) return workSpot(w, bd, n, 3, F ? Math.min(1, F.length - 1) : 0);
    if (fieldOut(w, n)) { const ft = fieldTiles(w, bd); return ft[Math.floor(h2(n.id, slot + w.day * 24, 37) * ft.length)]; } // 한 시간마다 자리를 옮기며 표본을 모은다
    return workSpot(w, bd, n, slot + 5, F ? h2(n.id, slot + w.day * 24, 43) < 0.5 ? 0 : 1 : 0);
  }
  const apprenticesOf = (w, el) => w.npcs.filter((n) => n.alive && n.towerApprentice === el && n.controller !== "player");
  // ---------------------------------------------------------------- 플레이어 수습 (ext.pupil = { el, since, from, samples, carry, research, got })
  /* 탑주의 수습으로 들어가면 하던 일을 놓고 '수습 마법사'가 된다. 탑 둘레의 그 속성 땅에서 맨손으로 표본을 모아(한 칸에 하루 한 번, 주머니에 넷까지)
   * 탑에 넘기고, 탑주의 연구를 거든다. 표본 8 · 연구 4를 채우면 '수습 마치기'로 그 탑의 마법사가 된다. 그만두면 옛 일로 돌아간다. */
  const PUPIL = { samples: 8, research: 4, carry: 4 };
  const pupilReady = (pu) => pu.samples >= PUPIL.samples && pu.research >= PUPIL.research;
  /** (tx, ty)가 내가 수습으로 있는 탑의 표본 자리인가 (바로 앞 칸이나 서 있는 칸) */
  function sampleSpot(w, tx, ty) {
    const p = w.player, e = ext(w), pu = e.pupil;
    if (!p || !pu || p.towerApprentice !== pu.el || !w.ppos) return null;
    const bd = towerOf(pu.el); if (!bd) return null;
    const ft = fieldTiles(w, bd), px = Math.floor(w.ppos.x), py = Math.floor(w.ppos.y);
    const hit = ft.find(([x, y]) => x === tx && y === ty) || ft.find(([x, y]) => x === px && y === py);
    return hit ? { bd, key: hit[0] + "," + hit[1], pu } : null;
  }
  function takeSample(w, tx, ty) {
    const s = sampleSpot(w, tx, ty); if (!s) return null;
    const { pu, key } = s, LL = lordLandOf(pu.el);
    if ((pu.carry || 0) >= PUPIL.carry) return `표본 주머니가 가득 찼다 (${PUPIL.carry}/${PUPIL.carry}). 탑에 가져가 제출하자.`;
    pu.got = pu.got || {};
    if (pu.got[key] === w.day) return "여기서는 오늘 이미 채집했다. 다른 자리로 가 보자.";
    pu.got[key] = w.day; pu.carry = (pu.carry || 0) + 1;
    spend(w, 10, 1);
    const t = `${jo(LL.sample, "을/를")} 채집해 표본 주머니에 담았다 (${pu.carry}/${PUPIL.carry}).`; log(w, t); return t;
  }
  // ================================================================ 탑 사이와 마탑 학회 (w.land.mt)
  /* 탑 사이: 두 탑마다 -100~100. 기준 = 상극(-25) + 두 탑주의 기질(너그러움은 가깝게, 야망·욕심은 멀게) + 두 탑주끼리의 호감
   *  + 지난 일(hist: 교류·다툼·학회의 승부, 날마다 조금씩 잊힌다). 사이는 날마다 기준 쪽으로 5%씩 다가간다.
   *  가까우면(30↑) 필사본·표본을 주고받고, 멀면(-30↓) 서로의 연구를 깎아내린다. 두 탑마다 보름에 한 번꼴로 소식에 오른다.
   * 학회: 해마다 가을 22일, 탑들이 돌아가며 연다(가을 16일에 알림). 탑마다 대표 하나(탑주, 또는 대표로 나가겠다고 한 플레이어)가
   *  토너먼트로 겨룬다(6강이면 솜씨 좋은 둘은 부전승). 주민끼리는 솜씨·기질·운으로, 플레이어는 연 탑 앞 들판에서 실제로 싸운다(지도 위 싸움 duel).
   *  우승 금화 60·명성 5, 준우승 25·2. 상금은 탑주들이 나눠 내고(모자라면 모인 만큼), 플레이어가 받을 때는 연 탑의 탑주가 건넨다. 대련의 승부는 두 탑 사이에 남는다(사이가 나쁘면 앙금, 좋으면 존중). 그날 안 나온 플레이어는 기권 */
  const CUP = { announce: 2 * A.DPS + 15, day: 2 * A.DPS + 21, prize: [60, 25], fame: [5, 2] };
  const MT = (w) => { const L = w.land || (w.land = {}); return (L.mt = L.mt || { ties: {}, hist: {}, cups: [], cup: null, day: null, levy: {} }); };
  const towerEls = () => MAP.places.filter((q) => q.kind === "tower").map((q) => q.el);
  const towerPlace = (el) => MAP.places.find((q) => q.kind === "tower" && q.el === el) || null;
  const tieKey = (a, b) => (a < b ? a + "|" + b : b + "|" + a);
  const towerName = (el) => ((root.MAGIC_EL || {})[el] || {}).tower || "마탑";
  function towerTieBase(w, a, b) {
    const EL0 = root.MAGIC_EL || {}, La = lordOfTower(w, a), Lb = lordOfTower(w, b);
    let v = EL0[a] && EL0[a].opp === b ? -25 : 0;
    for (const L of [La, Lb]) if (L) v += (L.traits.kindness - 0.5) * 40 - (L.traits.ambition - 0.5) * 30 - (L.traits.greed - 0.5) * 20;
    if (La && Lb) v += (A.opinion(La, Lb.id) + A.opinion(Lb, La.id)) * 0.15;
    return clamp(v, -80, 80);
  }
  function towerTie(w, a, b) { const M = MT(w), k = tieKey(a, b); if (M.ties[k] === undefined) M.ties[k] = Math.round(towerTieBase(w, a, b)); return M.ties[k]; }
  const tieBandName = (v) => (v >= 30 ? "우호" : v > -30 ? "보통" : v > -60 ? "냉랭" : "적대");
  function towerTieNudge(w, a, b, d) { if (a === b) return; const M = MT(w), k = tieKey(a, b); M.hist[k] = clamp((M.hist[k] || 0) + d, -60, 60); M.ties[k] = clamp(towerTie(w, a, b) + d, -100, 100); }
  /** 이 탑과 가장 가까운 탑·가장 먼 탑 (탑주 대사에 쓴다) */
  function towerFriends(w, el) {
    const others = towerEls().filter((x) => x !== el).map((x) => [x, towerTie(w, el, x)]);
    const fr = others.filter(([, v]) => v >= 30).sort((a, b) => b[1] - a[1])[0], rv = others.filter(([, v]) => v <= -30).sort((a, b) => a[1] - b[1])[0];
    return { friend: fr ? fr[0] : null, rival: rv ? rv[0] : null };
  }
  function towerTiesDay(w, d) {
    const M = MT(w), els = towerEls();
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j], k = tieKey(a, b), v = towerTie(w, a, b);
      M.hist[k] = (M.hist[k] || 0) * 0.99;
      M.ties[k] = clamp(v + (towerTieBase(w, a, b) + M.hist[k] - v) * 0.05, -100, 100);
      if (h2(i * 13 + j, d, 59) > 0.07) continue; // 두 탑마다 보름에 한 번꼴
      const La = lordOfTower(w, a), Lb = lordOfTower(w, b); if (!La || !Lb) continue;
      const flip = h2(j, d, 61) < 0.5, x = flip ? a : b, y = flip ? b : a, Lx = flip ? La : Lb, Ly = flip ? Lb : La, town = (towerPlace(x) || {}).town || null;
      if (M.ties[k] >= 30) {
        const text = h2(i, d, 67) < 0.5 ? `${towerName(x)}의 탑주 ${jo(Lx.name, "이/가")} ${towerName(y)}에 서고의 필사본을 보냈다` : `${jo(towerName(x), "과/와")} ${towerName(y)}의 수습들이 ${jo(lordLandOf(x).sample, "과/와")} ${jo(lordLandOf(y).sample, "을/를")} 교환해 비교했다`;
        w.record("tower_tie", text, { actor: Lx.id, target: Ly.id, town, imp: 1, sent: 1, wr: 0.15, data: { towers: [x, y], good: true } });
        adjust(Lx, Ly.id, 2); adjust(Ly, Lx.id, 2); M.hist[k] += 1;
      } else if (M.ties[k] <= -30) {
        w.record("tower_tie", `${towerName(x)}의 탑주 ${jo(Lx.name, "이/가")} ${towerName(y)}의 연구를 두고 “시간 낭비”라고 깎아내렸다`, { actor: Lx.id, target: Ly.id, town, imp: 1, sent: -1, wr: 0.2, data: { towers: [x, y], good: false } });
        adjust(Lx, Ly.id, -2); adjust(Ly, Lx.id, -3); M.hist[k] -= 1;
      }
    }
  }
  // ---------------------------------------------------------------- 학회
  const yearDay = (d) => ((d % A.DPY) + A.DPY) % A.DPY;
  /** 플레이어가 대표로 나갈 수 있는 탑: 그 탑의 수습이거나 그 탑의 마법사 */
  const myTowerEl = (w) => { const p = w.player; return p && p.alive ? p.towerApprentice || (p.job === "mage" && p.tower) || null : null; };
  function cupHostOf(w, year) { const els = towerEls().filter((el) => lordOfTower(w, el)); return els.length ? els[year % els.length] : null; }
  const cupPower = (w, n, el) => 2 + A.skillLv(n, "magic_" + el) * 1.2 + (n.towerLord === el ? 1 : 0) + ((n.traits || {}).bravery ?? 0.5);
  const cupWho = (w, C, i) => w.npcs[C.ents[i].id];
  function cupRound(C) { const left = (C.cur || []).filter((x) => x !== null && x !== undefined).length; return left > 4 ? `${left}강` : left > 2 ? "4강" : "결승"; }
  function cupOpp(w, C) { if (!C || !C.pend) return null; const i = C.ents[C.pend.a].player ? C.pend.b : C.pend.a; return { i, el: C.ents[i].el, n: cupWho(w, C, i), name: cupWho(w, C, i).name }; }
  function cupMission(w) { return (ext(w).missions || []).find((m) => !m.done && m.type === "cup") || null; }
  function cupAnnounce(w, d) {
    const M = MT(w), year = Math.floor(d / A.DPY), host = cupHostOf(w, year);
    if (!host || (M.cup && M.cup.year === year)) return;
    const day = d - yearDay(d) + CUP.day, hq = towerPlace(host);
    M.cup = { year, host, day, reg: false, ents: null, cur: null, r: 0, won: {}, pend: null, done: false, last: null };
    w.record("tower_cup", `올해 마탑 학회는 ${towerName(host)}에서 가을 22일에 열린다. 탑마다 대표가 나와 마법 대련으로 겨룬다`, { town: hq ? hq.town : null, imp: 3, wr: 0.6, data: { cup: year, host } });
    const mine = myTowerEl(w);
    if (mine && root.Story) root.Story.addMission(w, { type: "cup", el: host, mine, year });
  }
  function cupStart(w, d) {
    const M = MT(w), C = M.cup; if (!C || C.cur || C.done) return;
    const p = w.player, mine = C.reg ? myTowerEl(w) : null;
    const ents = towerEls().map((el) => { const who = mine === el ? p : lordOfTower(w, el); return who ? { el, id: who.id, player: who === p } : null; }).filter(Boolean);
    if (!C.reg) { const m = cupMission(w); if (m) m.done = true; } // 대표로 나가겠다고 하지 않았으면 구경만
    if (ents.length < 2) { C.done = true; return; }
    ents.sort((a, b) => cupPower(w, w.npcs[b.id], b.el) - cupPower(w, w.npcs[a.id], a.el));
    C.ents = ents;
    let size = 2; while (size < ents.length) size *= 2;
    const order = size === 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : size === 4 ? [0, 3, 1, 2] : [0, 1];
    C.cur = order.map((i) => (i < ents.length ? i : null)); C.r = 0; C.won = {};
  }
  /** 대련 하나의 결과를 적는다: 두 탑 사이에 남는다 */
  function cupNote(w, C, a, b, win, how) {
    const ea = C.ents[a].el, eb = C.ents[b].el, v = towerTie(w, ea, eb);
    towerTieNudge(w, ea, eb, v < 0 ? -3 : 1);
    C.last = { win, lose: win === a ? b : a, how };
    (C.log = C.log || []).push({ r: C.r, a, b, win, how });
  }
  /** 막히지 않는 데까지 판을 진행한다. 플레이어의 판은 플레이어가 싸울 때까지 기다리고, forfeit이면 기권으로 넘긴다 */
  function cupAdvance(w, d, forfeit) {
    const C = MT(w).cup; if (!C || !C.cur || C.done) return;
    for (let guard = 0; guard < 8 && !C.done; guard++) {
      const cur = C.cur, next = [];
      for (let i = 0; i < cur.length; i += 2) {
        const a = cur[i], b = cur[i + 1];
        if (a === null || a === undefined || b === null || b === undefined) { next.push(a ?? b ?? null); continue; }
        const key = C.r + ":" + i;
        if (C.won[key] === undefined) {
          if (C.ents[a].player || C.ents[b].player) {
            if (!forfeit) { C.pend = { a, b, key }; return; }
            C.won[key] = C.ents[a].player ? b : a; cupNote(w, C, a, b, C.won[key], "forfeit");
            const m = cupMission(w); if (m) m.done = true;
            log(w, "학회 대련에 나가지 않아 기권 처리됐다.", "warn", "mail:red");
          } else {
            const na = cupWho(w, C, a), nb = cupWho(w, C, b);
            const pa = cupPower(w, na, C.ents[a].el) + h2(na.id, d * 4 + C.r, 71) * 3, pb = cupPower(w, nb, C.ents[b].el) + h2(nb.id, d * 4 + C.r, 71) * 3;
            C.won[key] = pa >= pb ? a : b; cupNote(w, C, a, b, C.won[key], "duel");
          }
        }
        next.push(C.won[key]);
      }
      C.pend = null; C.r += 1; C.cur = next;
      if (next.filter((x) => x !== null && x !== undefined).length <= 1) { cupFinish(w, next.find((x) => x !== null && x !== undefined)); return; }
    }
  }
  function cupFinish(w, champ) {
    const M = MT(w), C = M.cup; C.done = true; C.pend = null;
    if (champ === undefined || champ === null) return;
    const runner = C.last && C.last.win === champ ? C.last.lose : null, p = w.player;
    const lords = towerEls().map((el) => lordOfTower(w, el)).filter(Boolean), sum = CUP.prize[0] + CUP.prize[1]; let pot = 0; for (const l of lords) { const v = clamp(sum / lords.length, 0, l.gold || 0); l.gold -= v; pot += v; }
    const hostL = lordOfTower(w, C.host), prize = (i, k) => { const v = pot * CUP.prize[k] / sum; if (i === null || i === undefined) { if (lords[0]) lords[0].gold += v; return; } const n = cupWho(w, C, i); n.fame = (n.fame || 0) + CUP.fame[k]; if (n === p) root.Story.handTo(w, v, { from: hostL ? hostL.id : null, why: "prize", now: true, board: p.home, what: "학회 상금" }); else n.gold += v; };
    prize(champ, 0); prize(runner, 1);
    const cn = cupWho(w, C, champ), rn = runner !== null ? cupWho(w, C, runner) : null, hq = towerPlace(C.host);
    w.record("tower_cup", `마탑 학회의 마법 대련에서 ${towerName(C.ents[champ].el)}의 ${jo(cn.name, "이/가")} 우승했다${rn ? `. 결승 상대는 ${towerName(C.ents[runner].el)}의 ${rn.name}` : ""}`, { actor: cn.id, target: rn ? rn.id : null, town: hq ? hq.town : null, imp: cn === p ? 6 : 5, wr: 0.9, data: { cup: C.year, host: C.host, champ: C.ents[champ].el } });
    M.cups.push({ year: C.year, host: C.host, champ: { el: C.ents[champ].el, id: cn.id, name: cn.name }, runner: rn ? { el: C.ents[runner].el, id: rn.id, name: rn.name } : null });
    if (M.cups.length > 20) M.cups.shift();
    const m = cupMission(w); if (m) m.done = true;
    if (cn === p) log(w, `학회 대련에서 우승했다! 명성 +${CUP.fame[0]}.`, "good", "mail:gold");
    else if (rn === p) log(w, `학회 대련에서 준우승했다. 명성 +${CUP.fame[1]}.`, "good", "mail:gold");
  }
  /** 하루마다(밀린 날까지): 탑 사이, 학회 알림·진행, 전쟁 때 전투 마법사 소집 소식 */
  function towerWorldDay(w) {
    const M = MT(w);
    if (M.day === null || M.day === undefined || M.day > w.day || w.day - M.day > A.DPY) M.day = w.day - 1;
    for (let d = M.day + 1; d <= w.day; d++) {
      towerTiesDay(w, d);
      if (yearDay(d) === CUP.announce) cupAnnounce(w, d);
      const C = M.cup;
      if (C && !C.done && d >= C.day) { cupStart(w, d); cupAdvance(w, d, d > C.day); }
    }
    M.day = w.day;
    const N = w.natWar; // 나라끼리 싸우면 그 나라의 마법사들이 먼저 전투 마법사로 불려 간다 (엔진이 전력·전사자에 반영)
    if (N && !(M.levy || (M.levy = {}))[N.since]) {
      M.levy[N.since] = true;
      for (const side of [N.a, N.b]) { const k = battleMages(w, side).length; if (k) w.record("battle_mages", `${jo(A.nationName(w, side), "이/가")} 마법사 ${k}명을 전투 마법사로 소집했다`, { town: N.town, imp: 3, wr: 0.5, data: { side, n: k } }); }
    }
  }
  /** 이 나라의 전투 마법사가 될 사람: 마을의 마법사들 (탑주·수습은 빠진다) */
  const battleMages = (w, side) => w.alive().filter((n) => n.job === "mage" && !n.towerLord && !n.towerApprentice && A.isAdult(n) && n.controller !== "player" && w.towns[n.town] && w.towns[n.town].nation === side);
  function startDuel(w) {
    const p = w.player, C = MT(w).cup, o = cupOpp(w, C); if (!o) return { ok: false, text: "지금은 참가할 대련이 없다." };
    const hb = towerOf(C.host), E = EL(), [ax, ay] = openGround(w, hb.door[0] + 0.5, hb.door[1] + 7);
    w.ppos = { x: ax, y: ay + 2 }; if (!walkable(w, Math.floor(ax), Math.floor(ay + 2))) w.ppos = { x: ax, y: ay }; ext(w).facing = "up"; p.outside = true; // 작은 화면에서도 둘이 함께 보이게 가까이
    const lv = Math.max(1, A.skillLv(o.n, "magic_" + o.el)), hp = 5 + lv;
    const foes = [{ x: ax, y: ay - 2, hp, max: hp, kind: o.el, cd: 1.4, dir: 1, frozen: 0, rooted: 0, burn: 0, n: { ...o.n, id: -3000 } }];
    fight = { kind: "duel", arena: [ax, ay], foes, allies: [], shots: [], warns: [], fx: [], t: 0, dur: 90, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: `${towerName(o.el)}의 ${o.name}`, myEls: myMagic(w), done: null };
    ensureSpell(w);
    const what = `${cupRound(C)}: ${jo(fight.foeName, "과/와")}의 대련. 상대는 ${E[o.el] ? E[o.el].name : ""} 마법.`;
    return { ok: true, text: what };
  }
  function finishDuel(w, q) {
    const p = w.player, C = MT(w).cup, used = root.__battleSpell || ext(w).spell; root.__battleSpell = null;
    if (used && A.knows(p, "magic_" + used)) A.addXp(p, "magic_" + used, 3);
    spend(w, 0, 10);
    if (!C || !C.pend) return { text: "" };
    const me = C.ents[C.pend.a].player ? C.pend.a : C.pend.b, opp = me === C.pend.a ? C.pend.b : C.pend.a, win = q >= 0.5, rn = cupRound(C), on = cupWho(w, C, opp);
    C.won[C.pend.key] = win ? me : opp; cupNote(w, C, C.pend.a, C.pend.b, C.won[C.pend.key], "fight"); C.pend = null;
    if (!win) { p.health = Math.max(1, p.health - 1); const m = cupMission(w); if (m) m.done = true; }
    adjust(on, p.id, win ? -1 : 2);
    cupAdvance(w, w.day, false);
    let text = win ? `${rn}에서 ${jo(on.name, "을/를")} 이겼다!` : `${rn}에서 ${on.name}에게 졌다.`;
    if (C.done && win) {
      const e = ext(w), trophies = [];
      if (!e.inv.mana_ring) { give(w, "mana_ring", 1, "학회 대련 우승"); trophies.push("마력 반지"); }
      if (!e.inv.staff_ancient) { give(w, "staff_ancient", 1, "학회 대련 우승"); trophies.push("고대 지팡이"); }
      text += ` 학회 대련 우승! 명성 +${CUP.fame[0]}.${trophies.length ? ` 우승 부상으로 ${jo(trophies.join("·"), "을/를")} 받았다!` : ""}`;
    }
    else if (C.done && !win && C.last && C.last.lose === me) text += " 학회 대련 준우승.";
    if (!C.done && C.pend) { const o = cupOpp(w, C); text += ` 다음은 ${cupRound(C)}, 상대는 ${towerName(o.el)}의 ${o.name}. 탑에서 ‘학회 대련’으로 나간다.`; }
    return { text };
  }
  function pupilAct(w, pl, id) {
    const p = w.player, e = ext(w), el = pl.el, E = (root.MAGIC_EL || {})[el] || {}, k = "magic_" + el, L = lordOfTower(w, el), lord = L ? `탑주 ${L.name}` : "탑의 마법사", LL = lordLandOf(el);
    const ms = () => (e.missions || []).find((m) => !m.done && m.type === "pupil");
    if (id === "t_pupil") {
      const from = p.job;
      const st = (e.missions || []).find((m) => !m.done && m.type === "story"); // 첫 걸음(또는 마을 일 거들기)은 수습이 대신한다. 마치거나 그만두면 그때 그 일의 첫 걸음
      if (st) { st.done = true; e.pupilStory = true; }
      A.setJob(p, "mage"); p.towerApprentice = el;
      e.pupil = { el, since: w.day, from, samples: 0, carry: 0, research: 0, got: {} };
      let learned = "";
      if (!A.knows(p, k)) { A.learn(p, k, "tower"); ensureSpell(w); e.spell = el; learned = ` ${E.name} 마법의 기초부터 배웠다. ‘마법’ 창에서 장착해 쓴다.`; }
      if (L) adjust(L, p.id, 8);
      if (root.Story) root.Story.addMission(w, { type: "pupil", el });
      w.record("career", `${jo(JOBS[from].name, "이었던/였던")} ${jo(p.name, "이/가")} ${E.tower}에 들어가 ${lord} 밑에서 마법을 배우기 시작했다`, { actor: p.id, target: L ? L.id : null, town: pl.town, imp: 3, wr: 0.3, data: { from, to: "mage", tower: el, pupil: true } });
      return `${jo(lord, "이/가")} 고개를 끄덕였다. “오늘부터 수습이에요. 탑 주변 ${LL.name}에서 ${jo(LL.sample, "을/를")} 모아 오고, 연구도 도와주세요.”${learned}`;
    }
    const pu = e.pupil;
    if (!pu || p.towerApprentice !== el) return "이 탑의 수습이 아니다.";
    if (id === "t_give") {
      const n = pu.carry || 0; if (!n) return "제출할 표본이 없다.";
      pu.samples += n; pu.carry = 0; const g = clamp(n * 2, 0, L ? Math.floor(L.gold || 0) : 0); if (L) L.gold -= g; p.gold += g; A.addXp(p, k, n * 2); if (L) adjust(L, p.id, n);
      return `${jo(lord, "이/가")} 표본 ${n}개를 장부에 적었다. ${g ? `금화 ${g}닢을 받았다.` : "탑 살림이 빠듯해 보수는 없었다."} (표본 ${Math.min(pu.samples, PUPIL.samples)}/${PUPIL.samples})${pupilReady(pu) ? " “이만하면 수습을 마쳐도 되겠어요.”" : ""}`;
    }
    if (id === "t_grad") {
      if (!pupilReady(pu)) return "아직 수습을 마칠 때가 아니다.";
      p.towerApprentice = null; p.tower = el; e.pupil = null; A.addXp(p, k, 8); p.fame = (p.fame || 0) + 2;
      if (L) adjust(L, p.id, 10);
      const m = ms(); if (m) m.done = true;
      w.record("career", `${jo(p.name, "이/가")} ${E.tower}의 수습을 마치고 어엿한 마법사가 되었다`, { actor: p.id, target: L ? L.id : null, town: pl.town, imp: 4, wr: 0.4, data: { from: pu.from, to: "mage", tower: el } });
      if (e.pupilStory && root.Story) { delete e.pupilStory; root.Story.beginStory(w, true); } // 마을에서 마법사로 첫 걸음
      return `${jo(lord, "이/가")} 탑의 문장이 새겨진 지팡이 끈을 매어 주었다. 이제 나는 ${E.tower}의 마법사다.`;
    }
    if (id === "t_quit") {
      const back = JOBS[pu.from] && pu.from !== "mage" ? pu.from : "farmer";
      A.setJob(p, back); p.towerApprentice = null; e.pupil = null;
      if (L) adjust(L, p.id, -8);
      const m = ms(); if (m) m.done = true;
      if (e.pupilStory && root.Story) { delete e.pupilStory; root.Story.beginStory(w, true); }
      w.record("career", `${jo(p.name, "이/가")} ${E.tower}의 수습을 그만두고 다시 ${JOBS[back].name} 일로 돌아갔다`, { actor: p.id, town: pl.town, imp: 2, wr: 0.2 });
      return `${L ? jo(L.name, "은/는") + " 아쉬운 얼굴로 배웅했다. " : ""}다시 ${JOBS[back].name} 일로 돌아간다. 익힌 마법은 그대로 남는다.`;
    }
    return null;
  }
  function lordSpot(w, n) {
    const bd = towerOf(n.towerLord); if (!bd) return null;
    const h = hour(w), slot = Math.floor(h);
    if (A.asleep(w, n)) return workSpot(w, bd, n, 1, floorsOf(bd) ? floorsOf(bd).length - 1 : 0); // 꼭대기 방에서 잔다
    const C = MT(w).cup;
    if (C && C.day === w.day && h >= 9 && h < 17) { const hb = towerOf(C.host); if (hb) return spotNear(w, { x: hb.door[0], y: hb.door[1] + 4 }, n.id, 4); } // 학회 날: 연 탑 앞에 모인다
    const F = floorsOf(bd), fl = F ? [0, 0, 1, 1, 2][Math.floor(h2(n.id, Math.floor(slot / 2) + w.day * 12, 29) * 5)] % F.length : 0; // 두 시간마다 연구실·서고·꼭대기 제단을 오간다
    return workSpot(w, bd, n, slot, fl);
  }
  function ensureTowerLords(w) {
    if (!w || !w.npcs || !w.towns) return;
    for (const q of MAP.places.filter((x) => x.kind === "tower")) {
      const el = q.el, E = (root.MAGIC_EL || {})[el] || {}, k = "magic_" + el, town = w.towns[q.town];
      if (!town || town.fallen) continue;
      let L = lordOfTower(w, el);
      if (L && L.job !== "mage") { L.towerLord = null; w.record("career", `${jo(L.name, "이/가")} ${jo(E.tower, "을/를")} 떠났다`, { actor: L.id, town: q.town, imp: 2, wr: 0.2 }); L = null; }
      if (L) { if (L.town !== q.town && !L.away && !L.trip && !L.at_war) w.move(L, q.town, false); continue; } // 탑 자리가 다른 마을 곁으로 옮겨졌으면 따라간다
      const free = (n) => n.alive && n.controller !== "player" && A.isAdult(n) && !n.towerLord && !n.at_war && !(n.jail > 0) && !n.trip && !n.away && !A.isRuler(w, n);
      const mages = w.npcs.filter((n) => free(n) && n.job === "mage");
      L = maxBy(mages, (n) => (A.knows(n, k) ? 100 : 0) + (n.town === q.town ? 20 : 0) + A.skillLv(n, k) * 5 + A.age(n) * 0.1);
      let text;
      if (L) {
        if (!A.knows(L, k)) A.learn(L, k, "tower");
        text = L.town === q.town ? `마법사 ${jo(L.name, "이/가")} ${E.tower}의 탑주가 되었다` : `${w.towns[L.town].name}의 마법사 ${jo(L.name, "이/가")} 옮겨 와 ${E.tower}의 탑주가 되었다`;
        if (L.town !== q.town) w.move(L, q.town, false);
      } else {
        L = w.spawn(q.town, { job: "mage", ageYears: 38 + Math.floor(w.rng.next() * 30) }); A.learn(L, k, "tower");
        text = `먼 곳에서 온 마법사 ${jo(L.name, "이/가")} ${E.tower}의 탑주가 되었다`;
      }
      L.towerLord = el; L.towerApprentice = null;
      w.record("career", text, { actor: L.id, town: q.town, imp: 3, wr: 0.3, data: { to: "mage", tower: el, lord: true } });
    }
    for (const q of MAP.places.filter((x) => x.kind === "tower")) towerApprentices(w, q);
  }
  /* 수습 마법사: 탑주의 견습생(엔진의 n.apprentice, 스승 = 탑주)으로 탑에 산다. 견습이 끝나면(한 해) 어엿한 마법사가 되어 마을로 내려가고,
   * 스승이 떠나거나 죽어도 수습이 끝난다. 탑마다 둘까지, 탑 마을의 젊은 어른 가운데 마법 소질이 있는 사람이 스무 날 남짓에 한 번꼴로 들어온다. 수습을 마치면 마을에 마법사가 모자랄 때만(스무 명에 하나) 마법사로 남고, 아니면 마법을 익힌 채 옛 일로 돌아간다.
   * 마을에 같은 일을 하는 사람이 없는 사람은 데려가지 않는다(마을의 하나뿐인 대장장이를 빼 가지 않게). */
  const TOWER_PUPILS = 2;
  function towerApprentices(w, q) {
    const el = q.el, E = (root.MAGIC_EL || {})[el] || {}, k = "magic_" + el, L = lordOfTower(w, el);
    for (const n of apprenticesOf(w, el)) {
      if (n.apprentice && L && n.apprentice.master === L.id && n.job === "mage") continue;
      n.towerApprentice = null;
      if (n.job === "mage" && !n.apprentice && L) { // 수습을 마쳤다: 마을에 마법사가 모자라면 마법사로, 넉넉하면 마법을 익힌 채 옛 일로
        const res = w.residents(n.town, true), mages = res.filter((x) => x !== n && x.job === "mage" && !x.towerLord && !x.towerApprentice).length;
        const back = n.towerFrom && n.towerFrom !== "mage" && JOBS[n.towerFrom] && mages >= Math.max(1, Math.round(res.length / 20));
        if (back) A.setJob(n, n.towerFrom);
        const tn = w.towns[n.town] ? jo(w.towns[n.town].name, "으로/로") : "마을로";
        w.record("apprentice_done", back ? `${jo(n.name, "이/가")} ${E.tower}의 수습을 마치고, ${E.name} 마법을 익힌 채 ${tn} 내려가 다시 ${(JOBS[n.job] || { name: "옛" }).name} 일을 한다` : `${jo(n.name, "이/가")} ${E.tower}의 수습을 마치고 어엿한 마법사가 되어 ${tn} 내려갔다`, { actor: n.id, target: L.id, town: q.town, imp: 2, sent: 2, wr: 0.1, data: { tower: el, back: !!back } });
      }
      delete n.towerFrom;
    }
    const mine = w.player && w.player.alive && w.player.towerApprentice === el ? 1 : 0; // 플레이어 수습도 한 자리
    if (!L || L.town !== q.town || apprenticesOf(w, el).length + mine >= TOWER_PUPILS || h2(q.b, w.day, 41) > 0.04) return;
    const same = (n) => w.residents(n.town, true).some((x) => x !== n && x.job === n.job && x.controller !== "player");
    const pool = w.residents(q.town, true).filter((n) => n.alive && n.controller !== "player" && A.isAdult(n) && A.lifeFrac(n) <= 0.45 && !n.towerLord && !n.towerApprentice && !n.apprentice && !n.at_war && !(n.jail > 0) && !n.trip && !n.away && !n.retired && !n.role && !A.isRuler(w, n) && w.towns[q.town].chief !== n.id && (n.job === "mage" || same(n)));
    const pick = maxBy(pool, (n) => ((A.RACES[n.race] || {}).magic || 0.3) + (n.job === "mage" ? 0.5 : 0) + h2(n.id, w.day, 47) * 0.4);
    if (!pick) return;
    const from = pick.job;
    if (from !== "mage") A.setJob(pick, "mage");
    if (!A.knows(pick, k)) A.learn(pick, k, "tower");
    pick.apprentice = { master: L.id, since: w.day, until: w.day + A.DPY };
    pick.towerApprentice = el; pick.towerFrom = from; adjust(pick, L.id, 10); adjust(L, pick.id, 8);
    w.record("career", `${from !== "mage" ? jo((A.JOBS[from] || { name: "일꾼" }).name, "이었던/였던") + " " : ""}${jo(pick.name, "이/가")} ${E.tower}에 들어가 탑주 ${L.name} 밑에서 마법을 배우기 시작했다`, { actor: pick.id, target: L.id, town: q.town, imp: 2, wr: 0.2, data: { from, to: "mage", tower: el, pupil: true } });
  }
  /** 이 마을의 여관이 플레이어의 집(방)인가 */
  const myInn = (w, town) => !!(w.player && w.player.alive && w.player.home === town);
  /** 다른 마을에 다니러 온 사람의 자리: 밤엔 여관(보러 온 사람이 있으면 그 집), 낮엔 온 까닭에 따라 */
  function awaySpot(w, n) {
    const a = n.away, t = a.at, h = hour(w), slot = Math.floor(h);
    const bd = (kind) => MAP.buildings.find((q) => q.town === t && q.kind === kind);
    if (a.why === "care" && t === A.campTown(w).id && w.war.active && h >= 7 && h < 21) { const c = placeOf(FRONT, "camp"); return [c.x + (n.id % 3) - 1, c.y]; }   /* 다친 병사를 돌보러 왔다 */
    const host = a.host !== undefined ? w.npcs[a.host] : null, hh = host && host.town === t ? houseOfNpc(host) : null;
    const hostHouse = host && host === w.player && host.home === t ? homeBuilding(w) : hh && MAP.buildings.find((b) => b.town === hh.town && b.kind === "house" && b.hid === hh.hid);
    if (h >= 21 || h < 7) return (hostHouse && workSpot(w, hostHouse, n, 5)) || (!myInn(w, t) && workSpot(w, bd("inn"), n, 3)) || workSpot(w, bd("tavern"), n, slot + 3) || spotNear(w, placeOf(t, "square"), n.id, 3);
    const R = (w.rites || []).find((x) => x.state === "planned" && x.day === w.day && x.town === t && h >= x.hour && h < x.hour + 3 && (x.id === a.rite || (host && [x.a, x.b].includes(host.id))));
    if (R) return (["temple", "forge", "market", "tavern"].includes(R.place) && workSpot(w, bd(R.place), n, slot + 61)) || spotNear(w, placeOf(t, R.place === "meadow" || R.place === "hill" || R.place === "river" ? "square" : R.place) || placeOf(t, "square"), n.id, 3);
    if (h >= 12 && h < 13.5) return workSpot(w, bd("tavern"), n, slot + 77) || spotNear(w, placeOf(t, "square"), n.id, 3);
    if (a.why === "see" && host) { const k = walkers.get(host.id); if (h >= 17 && hostHouse) return workSpot(w, hostHouse, n, slot + 91) || spotNear(w, placeOf(t, "square"), n.id, 3); if (k && !k.inside && !k.road) return [Math.floor(k.x) + 1, Math.floor(k.y)]; return spotNear(w, placeOf(t, "square"), n.id + host.id, 3); }
    if (a.why === "shop") return workSpot(w, bd("market"), n, slot + 31) || spotNear(w, placeOf(t, "market"), n.id, 2);
    if (a.why === "heal") return workSpot(w, bd("temple"), n, slot + 41) || spotNear(w, placeOf(t, "temple"), n.id, 2);
    return slot % 3 === 0 ? (tavernSpot(w, bd("tavern"), n, slot + 77) || spotNear(w, placeOf(t, "square"), n.id, 3)) : spotNear(w, placeOf(t, slot % 3 === 1 ? "square" : "market"), n.id + slot, 3);
  }
  /** 건물 안 자리: [문 x, 문 y, 안, 안쪽 x, 안쪽 y, 건물 id]. 가구에 막히지 않고 문간이 아닌 칸 가운데 사람마다·시간마다 다른 곳 */
  function workSpot(w, b, n, slot, fl = 0) {
    if (!b || !b.door) return null;
    const fur = furnitureIn(w, b, fl), [ex, ey] = entryOf(b), free = [];
    for (let ry = 1; ry < b.h; ry++) for (let rx = 0; rx < b.w; rx++) {
      const x = b.x + rx, y = b.y + ry;
      if ((x === ex && y === ey) || fur.some((f) => (f.block || f.stairs || f.type === "stool") && f.rx === rx && f.ry === ry)) continue; // 계단 위 · 걸상 자리에는 서 있지 않는다
      free.push([x, y]);
    }
    if (!free.length) return null;
    let i = Math.floor(h2(n.id, slot, 23) * free.length); const P = root.Play && root.Play.now, S = P && P.kind === "stay" && P.S.b === b.id && P.S;   /* 내가 머무는 자리 · 마주한 사람의 자리는 비켜 선다 */
    if (S) for (let q = free.length; q-- && [S.me, S.with].some((a) => a && Math.hypot(a.x - free[i][0] - 0.5, a.y - free[i][1] - 0.5) < 1.2);) i = (i + 1) % free.length;
    const [ix, iy] = free[i];
    return [b.door[0], b.door[1], true, ix, iy, b.id, undefined, fl];
  }
  function spotNear(w, pl, id, r) {
    for (let k = 0; k < 12; k++) {
      const dx = Math.floor(h2(id, k, 3) * (2 * r + 1)) - r, dy = Math.floor(h2(id, k, 4) * (r + 1));
      if (walkable(w, pl.x + dx, pl.y + dy)) return [pl.x + dx, pl.y + dy];
    }
    return [pl.x, pl.y];
  }
  // 일하는 중인가: 오늘 하루 계획이 '일'이고 일터 자리에 와 멈춰 있으면. 일하는 동안은 옆(왼·오른쪽)을 보고 그 직업의 몸짓을 한다(그림은 render.js)
  const workingNow = (w, n) => { if (n.at_war || dailyIntentActive(w, n)) return false; const L = n.life && n.life.day === w.day ? n.life : null; return !!(L && L.act === "work") || (!L && isAdult(n) && 6 + w.clock / 60 >= 8 && 6 + w.clock / 60 < 17); };   // clock은 아침 6시부터 센 분
  const sideDir = (n) => (n.id % 2 ? "right" : "left");
  // 밖에서 일하는 몸짓을 하는 경우: 밭이 일터인 직업, 공사를 맡은 목수, 길을 쓰는 일손, 가게 앞에서 손님을 부르는 상인.
  // 건물이 일터인 사람(요리사·대장장이·사제…)은 건물 안 자리에서만 일하고, 문 앞에 나와 있으면 쉬며 둘러본다
  const outdoorWork = (w, n) => {
    const J = JOBS[n.job] || {};
    if (J.workplace === "fields" || J.workplace === "ranch" || n.job === "hand" || n.job === "merchant") return true;
    const rn = w.ext && w.ext.reno; return !!(rn && rn.builder === n.id) || !!siteKeyOf(w, n);
  };
  let lordDay = -1;
  /** 028 눈치: 플레이어가 가까이 있을 때 짝사랑하는 주민이 가끔 그 사람 쪽을 본다(얼굴 방향만). 따로 두 번 보면 '눈치챘다' */
  function crushGlance(w, n, k, px, py, dt) {
    if (!root.Story || !root.Story.crushOf || dist(k.x, k.y, px, py) > 7) return false;
    if (k.gazeT > 0) { k.gazeT -= dt; return k.gazeT > 0; }
    if (Math.random() > dt * 0.25) return false;
    const c = root.Story.crushOf(w, n), z = c && c[0], kz = z && walkers.get(z.id);
    if (!kz || !!kz.inside !== !!k.inside || dist(k.x, k.y, kz.x, kz.y) > 8) return false;
    k.dir = faceOf(kz.x - k.x, kz.y - k.y, k.dir); k.gazeT = 2.5; k.gazeAt = z.id; k.gazeEnd = Date.now() + 2500;
    const e = ext(w), G0 = (e.glance = e.glance || {}), g = G0[n.id] && G0[n.id].to === z.id ? G0[n.id] : (G0[n.id] = { to: z.id, c: 0, at: -1e9 });
    const now = w.day * 1440 + (w.clock || 0);
    if (now - g.at >= 20) { g.c++; g.at = now; if (g.c === 2) { const cs = root.Story.crushSeen(w, n.id); if (!cs || !cs.sure) { root.Story.noteCrush(w, n.id, z.id, "saw", false); log(w, `${jo(n.name, "이/가")} 자꾸 ${z.name} 쪽을 본다.`, "quiet"); } } }
    return true;
  }
  /** 032 고백 몸짓: 둘이 가까이 있으면 마주 보고, 거절이면 받는 쪽이 돌아선다 (새 그림 없이 얼굴 방향만) */
  function confessPose(w, a, b, yes) {
    const ka = walkers.get(a.id), kb = walkers.get(b.id);
    if (!ka || !kb || !!ka.inside !== !!kb.inside || dist(ka.x, ka.y, kb.x, kb.y) > 4) return false;
    ka.dir = faceOf(kb.x - ka.x, kb.y - ka.y, ka.dir); kb.dir = faceOf(yes ? ka.x - kb.x : kb.x - ka.x, yes ? ka.y - kb.y : kb.y - ka.y, kb.dir);
    ka.gazeT = kb.gazeT = 4; return true;
  }
  function updateWalkers(w, dt) {
    if (lordDay !== w.day) { lordDay = w.day; ensureTowerLords(w); towerWorldDay(w); ensureTailors(w); ensureHerders(w); }   // 재봉사 · 목동이 다른 일로 떠나면 다음 날 누군가 이어받는다 // 하루에 한 번: 빈 탑이 있으면 탑주를 들이고, 탑 사이·학회
    if (w.player && w.player.trip) rideTick(w, dt);
    const px = w.ppos ? w.ppos.x : 75, py = w.ppos ? w.ppos.y : 60;
    const seen = new Set(); laterTick(w);
    for (const n of w.npcs) {
      if (!n.alive || n.controller === "player") continue;
      const k0 = walkers.get(n.id); if (k0 && k0.come && k0.come.ws !== ext(w).ws) k0.come = null;
      const spot = k0 && k0.come ? [k0.come.x, k0.come.y, false] : fairDodge(w, n, scheduleSpot(w, n));   /* 일하는 내가 부른 사람은 그 자리로 온다 (beckon) */
      if (!spot) continue;
      seen.add(n.id);
      let k = walkers.get(n.id);
      const loc = A.locOf(n), exit = k && !k.road && !k.inside && (n.at_war ? campLost(w) : k.town !== loc && (w.towns[k.town] || {}).fallen) && dist(k.x, k.y, px, py) < 17 ? [TOWN_POS[n.at_war ? FRONT : k.town][0] + (n.id % 3) - 1, TOWN_POS[n.at_war ? FRONT : k.town][1] + 26] : null;   /* 함락된 마을에서 눈앞의 사람은 사라지지 않고 남쪽 길로 달아난다 */
      if (k && k.hold > 0) { k.hold -= dt; if (k.hold <= 0) k.inside = false; continue; }
      if (k) k.exit = !!exit && dist(k.x, k.y, exit[0] + 0.5, exit[1] + 0.5) > 1.5;
      const [sx, sy, inside, ix, iy, bid, road, fl] = k && k.exit ? exit : spot;
      const tx = sx + 0.5, ty = sy + 0.5;
      if (road) { // 길 위: 정해진 자리를 부드럽게 따라간다
        k = walkers.get(n.id);
        if (!k || !k.road || dist(k.x, k.y, sx, sy) > 6) { k = { x: sx, y: sy, town: n.town, war: false, road: true, path: [], goal: null, inside: false, flee: 0, chase: false, say: k ? k.say : null, sayT: k ? k.sayT : 0, dir: "down", hitCd: 0, fight: false }; walkers.set(n.id, k); }
        const ddx = sx - k.x, ddy = sy - k.y;
        if (Math.abs(ddx) + Math.abs(ddy) > 0.01) k.dir = faceOf(ddx, ddy, k.dir);
        k.x += ddx * Math.min(1, dt * 3); k.y += ddy * Math.min(1, dt * 3); k.sayT = Math.max(0, k.sayT - dt);
        continue;
      }
      if (!k || k.road || (k.town !== loc && !k.exit) || k.war !== n.at_war) {
        const T = w.towns[loc], back = k && !k.road && T && T.fell !== undefined && !T.fallen && dist(tx, ty, px, py) < 20;   /* 되찾은 마을로 돌아오는 사람은 남쪽 길로 걸어 들어온다 */
        k = { x: tx, y: ty, town: A.locOf(n), war: n.at_war, path: [], goal: null, inside: !!inside, flee: 0, chase: false, say: null, sayT: 0, dir: "down", hitCd: 0, fight: false };
        if (back) Object.assign(k, { x: TOWN_POS[loc][0] + 0.5, y: TOWN_POS[loc][1] + 24.5, inside: true, hold: 0.5 + ((n.id * 7) % 17) * 1.3 });   /* 하나씩 들어온다 */
        walkers.set(n.id, k);
      }
      k.sayT = Math.max(0, k.sayT - dt); if (k.next && (k.next.wait -= dt) <= 0) say(n.id, k.next.text, k.next.t); k.flee = Math.max(0, k.flee - dt); k.hitCd -= dt;
      const wasWork = k.work; k.work = false;   // 일하는 중은 아래의 '일터 자리에 서 있음'에서만 다시 켠다 (말 걸기·도망·추격·걷기 중엔 꺼진다)
      if (w.holdNpc === n.id) {   /* 나와 이야기하는 사람은 그 자리에 선다. 몸이 겹쳐 있으면 옆으로 한 걸음 비켜 마주 본다 */
        const dx = k.x - px, s = dx > 0 || (dx === 0 && n.id % 2) ? 1 : -1;
        if (w.holdApart && !k.inside && Math.abs(dx) < 0.95 && Math.abs(k.y - py) < 0.9) { const nx = k.x + s * 1.8 * dt; if (walkable(w, Math.floor(nx + s * 0.3), Math.floor(k.y))) { k.x = nx; k.dir = s > 0 ? "left" : "right"; ext(w).facing = s > 0 ? "right" : "left"; } }
        continue;
      }
      const near = dist(k.x, k.y, px, py) < 45;
      { const q = near ? siteTurn(w, n) : null; const P = q && q.s.pile; if (P && k.site && k.site.haul && !q.haul && dist(k.x, k.y, P[0] + 1, P[1] + 1) < 2.5) k.load = 2; else if (!q || q.haul || (!k.path.length && k.work0)) k.load = 0; k.site = q; k.work0 = wasWork; }   /* 더미에서 돌아서면 자재를 메고 온다 */
      const goalKey = sx + "," + sy + (ix !== undefined ? ">" + ix + "," + iy + (fl ? "@" + fl : "") : "") + (k0 && k0.come ? "!" : "");   /* 불려 온 자리가 제 집 문 앞이어도 볼일이 끝나면 들어간다 */
      // 이미 그 건물 안이면 안에서 걸어 자리를 옮긴다 (다른 층이면 계단까지 걸어가 층을 옮긴다)
      if (k.inside && ix !== undefined && k.bd === bid && k.goal !== goalKey) { k.goal = goalKey; k.tix = ix + 0.5; k.tiy = iy + 0.5; k.tf = fl || 0; }
      if (k.inside && k.tix !== undefined && k.bd === bid) {
        let gx = k.tix, gy = k.tiy;
        const kf = k.f || 0, tf = k.tf || 0;
        if (kf !== tf) {
          const sb = MAP.buildings[bid], dir = tf > kf ? 1 : -1, st = stairsOn(sb, kf, dir);
          if (!st) k.f = tf;
          else { gx = sb.x + st[0] + 0.5; gy = sb.y + st[1] + 0.5; if (dist(k.x, k.y, gx, gy) < 0.06) { k.f = kf + dir; continue; } }
        }
        const d = dist(k.x, k.y, gx, gy), sp = 1.6 * dt;
        if (d > 0.05) { k.dir = faceOf(gx - k.x, gy - k.y, k.dir); if (d <= sp) { k.x = gx; k.y = gy; } else { k.x += (gx - k.x) / d * sp; k.y += (gy - k.y) / d * sp; } }
        else if (workingNow(w, n)) { if (!wasWork) k.dir = sideDir(n); k.work = true; }   // 일터 안 자리에 닿으면 일한다
        else if (!crushGlance(w, n, k, px, py, dt) && Math.random() < dt * 0.2) k.dir = ["down", "left", "right", "down"][Math.floor(Math.random() * 4)];
        continue;
      }
      // 건물 안에서 다른 곳으로 가야 하면: 위층이면 계단으로 내려와 문간까지 걸어 나간 뒤, 문 밖에서 길을 찾는다 (가까이 있을 때만. 멀면 아래에서 바로 옮겨진다)
      if (k.inside && k.bd !== undefined && k.tix !== undefined && (ix === undefined || bid !== k.bd) && near && MAP.buildings[k.bd] && !k.chase && !k.fight) {
        const ob = MAP.buildings[k.bd], kf = k.f || 0;
        let gx, gy, out = false;
        if (kf > 0) { const st = stairsOn(ob, kf, -1); if (!st) { k.f = 0; continue; } gx = ob.x + st[0] + 0.5; gy = ob.y + st[1] + 0.5; if (dist(k.x, k.y, gx, gy) < 0.06) { k.f = kf - 1; continue; } }
        else { const [ex, ey] = entryOf(ob); gx = ex + 0.5; gy = ey + 0.5; if (dist(k.x, k.y, gx, gy) < 0.06) out = true; }
        if (out) { k.inside = false; k.bd = undefined; k.tix = undefined; k.f = k.tf = 0; k.x = ob.door[0] + 0.5; k.y = ob.door[1] + 0.5; k.goal = null; }
        else {
          const d = dist(k.x, k.y, gx, gy), sp = 1.8 * dt;
          k.dir = faceOf(gx - k.x, gy - k.y, k.dir);
          if (d <= sp) { k.x = gx; k.y = gy; } else { k.x += (gx - k.x) / d * sp; k.y += (gy - k.y) / d * sp; }
          continue;
        }
      }
      if (k.chase || k.fight) {
        const d = dist(k.x, k.y, px, py);
        const p = w.player;
        if (!p || !p.alive || blockedReason(w) || d > 25 || (k.chase && ext(w).wanted.level <= 0)) { k.chase = false; k.fight = false; }
        else {
          const sp = k.chase ? 4.0 : 3.6, way = k.way && k.way[0];
          if (way && dist(px, py, ...k.way[k.way.length - 1]) < 3) { stepToward(w, k, way[0], way[1], sp * dt); if (dist(k.x, k.y, way[0], way[1]) < 0.1) k.way.shift(); }
          else { stepToward(w, k, px, py, sp * dt); k.way = null; if (d > 1.2 && d - dist(k.x, k.y, px, py) < sp * dt * 0.3 && k.wayAt !== absMin(w)) { k.wayAt = absMin(w); k.way = findPath(w, k.x, k.y, px, py, 4000); } }   /* 집이나 울타리에 막히면 돌아서 온다 */
          if (d < 0.8) {
            if (k.chase) { if (!(root.Story && root.Story.onOpenTalk)) arrest(w, n); else if (w.holdNpc === undefined) { if (root.Play && root.Play.now) root.Play.stop(); for (const q of walkers.values()) q.chase = false; root.Story.onOpenTalk(n.id, "caught"); } }   /* 붙잡으면 말로 한다 (story.js caughtTalk) */
            else if (k.hitCd <= 0 && MAP.solid[MAP.I(Math.floor(k.x), Math.floor(k.y))] === MAP.solid[MAP.I(Math.floor(px), Math.floor(py))]) { k.hitCd = 1.1; p.health -= 1 + (n.traits.bravery > 0.8 ? 0.5 : 0); G.onHurt && G.onHurt(n.name); if (p.health <= 0) { k.fight = false; faint(w, `${n.name}에게 맞아 쓰러졌다.`); const q = ext(w).wanted; if (q.level > 0 && q.town === p.town && p.alive) arrest(w, n); } }   /* 죄를 짓고 덤비다 쓰러지면 감옥에서 깬다 */
          }
        }
        k.inside = false;
        continue;
      }
      if (k.flee > 0) { const d = Math.max(0.1, dist(k.x, k.y, px, py)); stepToward(w, k, k.x + (k.x - px) / d * 3, k.y + (k.y - py) / d * 3, 4.5 * dt); continue; }
      if (k.seek && !k.come && w.ppos && !w.war.storm && !fight && !k.exit && !(root.Play && root.Play.now && root.Play.now.kind === "stay") && !onMyWay(w)) {   /* 난리 통이거나 내가 누구와 앉아 있거나, 쫓고 지키는 중이면 인사하러 오지 않는다 */
        const d0 = dist(k.x, k.y, px, py), way = k.way && k.way[0];
        if (way) { stepToward(w, k, way[0], way[1], 3.2 * dt); if (dist(k.x, k.y, way[0], way[1]) < 0.1) k.way.shift(); }
        else if (d0 >= (root.Play && root.Play.now ? 3 : 1.3)) { stepToward(w, k, px, py, 3.2 * dt);   /* 일하는 중이면 두어 걸음 떨어져 기다린다 (환자나 거드는 사람과 겹치지 않게) */
          if (d0 - dist(k.x, k.y, px, py) < dt) { k.way = findPath(w, k.x, k.y, px, py, 4000); if (!k.way || !k.way.length) k.seek = k.way = null; } }   /* 곧장 못 오면 돌아서 오고, 길이 없으면 다음에 다시 온다 */
        if (k.seek && dist(k.x, k.y, px, py) < 1.3 && w.holdNpc === undefined && !(root.Play && root.Play.now)) {   /* 망치질 · 낚시 중이면 하던 동작이 끝날 때까지 옆에서 기다린다 */
          const f = k.seek; k.seek = k.way = null; f(); }
        continue;
      }
      const enter = (walked) => { k.inside = !!inside; k.bd = bid; k.tix = undefined; k.f = k.tf = fl || 0; if (ix !== undefined) { k.x = ix + 0.5; k.y = iy + 0.5; k.tix = k.x; k.tiy = k.y; const b = walked && MAP.buildings[bid]; if (b && insideBuilding(w) === b) { const [ex, ey] = entryOf(b); k.x = ex + 0.5; k.y = ey + 0.5; } } }; // 문에 닿으면 안쪽 자리로. 내가 그 안에 있으면 문간부터 걸어 들어온다
      const cell = near ? MAP.solid[MAP.I(Math.floor(k.x), Math.floor(k.y))] : -1, shut = cell >= 0 && cell !== MAP.solid[MAP.I(Math.floor(tx), Math.floor(ty))] && MAP.buildings[cell]; if (shut && !k.inside && !k.path.length) k.goal = null;
      if (k.goal !== goalKey) {
        k.goal = goalKey; k.inside = false; k.bd = undefined; k.tix = undefined; k.f = 0; k.amble = null;
        k.path = near ? findPath(w, k.x, k.y, tx, ty, k.come ? 16000 : 4000, true) || [] : [];   /* 불려 가는 사람은 돌아가는 길도 찾는다 (도둑이 숨을 데까지 못 가고 서 있던 것) */
        if (shut && !k.path.length) { k.x = shut.door[0] + 0.5; k.y = shut.door[1] + 0.5; k.path = findPath(w, k.x, k.y, tx, ty, k.come ? 16000 : 4000, true) || []; }   /* 안에 있다가 밖으로 불려 나온 사람은 문 앞에서 나선다 (벽 안에 갇히지 않게) */
        if (!near) { k.x = tx; k.y = ty; enter(); }
        else if (!k.path.length && dist(k.x, k.y, tx, ty) < 1.5) enter(); // 이미 문 앞이면 바로 들어간다 (문 앞에서 서성이지 않게)
      }
      if (k.path.length) {
        const [nx, ny] = k.path[0], d = dist(k.x, k.y, nx, ny), sp = (k.exit ? 4 : k.come ? k.come.sp || 3.3 : 2.6) * dt;
        k.dir = faceOf(nx - k.x, ny - k.y, k.dir);
        if (d <= sp) { k.x = nx; k.y = ny; k.path.shift(); if (!k.path.length) enter(true); }
        else { k.x += (nx - k.x) / d * sp; k.y += (ny - k.y) / d * sp; }
      } else if (k.come) { k.amble = null; const d = dist(k.x, k.y, tx, ty), sp = Math.min(1, 2 * dt / (d || 1)); if (d < 1.5) { k.x += (tx - k.x) * sp; k.y += (ty - k.y) * sp; } if (k.come.dir) k.dir = k.come.dir;   // 불려 온 자리에서 기다린다. 이미 그 칸에 있던 사람도 가운데로 옮겨 선다
      } else if (!k.inside && workingNow(w, n) && outdoorWork(w, n)) {   // 밖이 일터인 자리: 옆을 보고 일한다 (그 밖의 사람은 아래에서 둘러보며 선다)
        if (!wasWork) { k.dir = sideDir(n); k.amble = null; }
        if (k.site) { const [ax] = k.site.haul && k.site.s.pile ? k.site.s.pile : k.site.s.at; k.dir = ax + 0.5 < k.x ? "left" : "right"; }
        k.work = true;
      } else if (!k.inside && n.life && n.life.feast && fairLook(w, n)) {   /* 겨루는 자리: 서성이지 않고 상대나 과녁을 본다 */
        const [lx, ly, fy] = fairLook(w, n); k.amble = null; k.dir = faceOf(lx - k.x, (ly - k.y) * fy, k.dir);
      } else if (!k.inside) {   // 제자리: 순간 이동하지 않는다. 가끔 둘러보거나, 자리 둘레 한두 걸음을 실제로 걸어 옮긴다
        if (k.amble) {
          const [gx, gy] = k.amble, d = dist(k.x, k.y, gx, gy), sp = 0.9 * dt;
          if (d <= sp) { k.x = gx; k.y = gy; k.amble = null; } else { k.dir = faceOf(gx - k.x, gy - k.y, k.dir); k.x += (gx - k.x) / d * sp; k.y += (gy - k.y) / d * sp; }
        } else {
          // 경비는 일하는 시간에 자리 둘레를 천천히 순찰하고 자주 좌우를 둘러본다 (다른 사람은 가끔 둘러보거나 한두 걸음)
          const patrol = n.job === "guard" && workingNow(w, n), rate = patrol ? 0.35 : 0.12, R = patrol ? 5 : 1.6;
          if (!patrol && crushGlance(w, n, k, px, py, dt)) {}
          else if (Math.random() < dt * rate) {
            if (Math.random() < (patrol ? 0.45 : 0.6)) k.dir = patrol ? ["left", "right", "down"][Math.floor(Math.random() * 3)] : ["down", "left", "right", "down", "up"][Math.floor(Math.random() * 5)];
            else { const gx = tx + (Math.random() - 0.5) * R, gy = ty + (Math.random() - 0.5) * R * 0.7; if (walkable(w, Math.floor(gx), Math.floor(gy)) && dist(k.x, k.y, gx, gy) > 0.4) k.amble = [gx, gy]; }
          }
        }
      }
    }
    for (const id of walkers.keys()) if (!seen.has(id)) walkers.delete(id);
    if (!w.war.storm) sideStep(w, dt);
  }
  /** 가만히 선 사람이 나나 다른 사람과 포개지면 옆으로 한 걸음 비킨다 (불려 온 사람 · 앉은 사람은 제자리) */
  function sideStep(w, dt) {
    const P = w.ppos; if (!P) return; const now = root.Play && root.Play.now, idle = [];
    for (const [id, k] of walkers) if (dist(k.x, k.y, P.x, P.y) < 12 && !k.path.length && !k.come && !k.road && !k.fight && !k.chase && !k.seek && !k.exit && !(k.flee > 0) && !(k.inside && k.tix === undefined) && w.holdNpc !== id && !(now && now.mate === id)) idle.push([id, k]);
    const cell = (x, y) => MAP.solid[MAP.I(Math.floor(x), Math.floor(y))], push = (k, s) => { for (const d of [s, -s]) { const nx = k.x + d * 1.4 * dt, ex = nx + d * 0.3; if (walkable(w, Math.floor(ex), Math.floor(k.y)) && cell(ex, k.y) === cell(k.x, k.y)) { k.x = nx; if (k.inside) k.tix = nx; k.amble = null; return; } } };
    idle.forEach(([id, k], i) => {
      if (!now && Math.abs(k.x - P.x) < 0.7 && Math.abs(k.y - P.y) < 0.45 && !(k.inside && !insideBuilding(w)) && !(root.Play && root.Play.posed && root.Play.posed(w, w.npcs[id], k))) return push(k, k.x > P.x || (k.x === P.x && id % 2) ? 1 : -1);
      if (!k.inside) for (let j = 0; j < i; j++) { const q = idle[j][1]; if (!q.inside && Math.abs(k.x - q.x) < 0.6 && Math.abs(k.y - q.y) < 0.4) return push(k, k.x >= q.x ? 1 : -1); }
    });
  }
  function stepToward(w, k, tx, ty, sp) {
    const d = dist(k.x, k.y, tx, ty);
    if (d < 0.05) return;
    const nx = k.x + (tx - k.x) / d * Math.min(sp, d), ny = k.y + (ty - k.y) / d * Math.min(sp, d);
    if (walkable(w, Math.floor(nx), Math.floor(k.y)) && crossOK(Math.floor(k.x), Math.floor(k.y), Math.floor(nx), Math.floor(k.y))) k.x = nx;
    if (walkable(w, Math.floor(k.x), Math.floor(ny)) && crossOK(Math.floor(k.x), Math.floor(k.y), Math.floor(k.x), Math.floor(ny))) k.y = ny;
    k.dir = faceOf(tx - k.x, ty - k.y, k.dir);
  }
  function visibleNPCs(w) {
    const out = [], here = insideBuilding(w); // 플레이어가 들어간 건물 안의 사람은 보인다
    const hf = here ? floorOf(w, here) : 0;
    const inFight = fight ? [...fight.allies, ...fight.foes].map((a) => a.n && a.n.id) : [];   /* 곁에서 싸우는 사람은 싸움 그림으로 한 번만 */
    for (const [id, k] of walkers) { if (inFight.includes(id)) continue; if (k.inside && !(here && k.bd === here.id && k.tix !== undefined && (k.f || 0) === hf)) continue; out.push({ n: w.npcs[id], k }); } // 다른 층의 사람은 보이지 않는다
    return out;
  }
  function say(id, text, t = 3, wait = 0) { const k = walkers.get(id); if (!k) return; if (wait) k.next = { text, t, wait }; else { k.say = text; k.sayT = t; k.next = null; } }   /* wait초 뒤에 말한다: 두 사람이 번갈아 말할 때 */
  /** 그 사람이 제 말투로 한마디 한다 (머리 위 말풍선) */
  const speak = (n, text) => say(n.id, root.Story ? root.Story.voice(n, text) : text, Math.min(5, 2 + text.length * 0.08));

  /** 그 사람의 말로 알린다: 곁에 있으면 머리 위 말풍선, 없으면 '이름: “말”' (kind "mail:red"면 그 사람이 보낸 편지) */
  const tells = (w, n, text, tone, kind) => log(w, `${n.name}: “${root.Story ? root.Story.voice(n, text) : text}”`, tone, kind);

  // ================================================================ 범죄와 수배
  function witnesses(w, x, y, exclude) {
    const out = [];
    for (const [id, k] of walkers) {
      if (k.inside || id === exclude) continue;
      const n = w.npcs[id];
      if (!n.alive || n.at_war) continue;
      if (dist(k.x, k.y, x, y) < ((ext(w).shadeUntil || 0) > absMin(w) && w.player && x === w.ppos.x && y === w.ppos.y ? 3.5 : 9)) out.push(n); // 그림자 마법: 눈에 덜 띈다
    }
    return out;
  }
  /** 죄인을 잡으러 나설 사람: 그 마을 경비병, 없으면 본 사람 가운데 촌장이나 가장 용감한 어른 하나 */
  function catchers(w, town, wit) {
    const p = w.player, on = (n) => n.town === town && walkers.has(n.id) && n !== p && !(n.jail > 0) && !n.trip && A.isAdult(n) && n.spouse !== p.id && n.lover !== p.id;
    const g = w.residents(town, true).filter((n) => JOBS[n.job].guard && on(n)); if (g.length) return g;
    const free = wit.filter(on), c = free.find((n) => n.id === w.towns[town].chief) || free.filter((n) => n.traits.bravery > 0.5).sort((a, b) => b.traits.bravery - a.traits.bravery)[0];
    return c ? [c] : [];
  }
  function giveChase(w, list) { for (const n of list) { const k = walkers.get(n.id); k.chase = true; k.way = null; k.flee = 0; k.say = "거기 서!"; k.sayT = 3; } return list.length; }
  /** 남의 나라 마을에서 죄를 들키면 두 나라 사이가 나빠진다 */
  function crimeTie(w, town, d) {
    const my = (w.towns[w.player.home] || {}).nation, o = (w.towns[town] || {}).nation; if (!my || !o || my === o) return;
    A.adjustTie(w, my, o, -d); log(w, `${A.jo(A.nationName(w, o), "과/와")}의 관계가 나빠졌다.`, "quiet");
  }
  /** 플레이어가 저지른 범죄. 본 사람이 있으면 수배가 붙는다. */
  function crime(w, kind, victim, sev, text) {
    const p = w.player, town = townAt(w.ppos.x, w.ppos.y);
    const wit = witnesses(w, w.ppos.x, w.ppos.y, victim ? victim.id : -1);
    const seen = wit.length > 0 || (victim && victim.alive);
    const ev = w.record(kind, text, { actor: p.id, target: victim ? victim.id : null, town: town || p.town, imp: 3 + sev, sent: victim ? -6 * sev : 0, wr: 0, notify: wit.map((n) => n.id) });
    for (const n of wit) { if (!JOBS[n.job].guard) { const k = walkers.get(n.id); if (k) { k.flee = 4; k.say = "!"; k.sayT = 2; } } }
    if (seen && town) {
      const e = ext(w);
      const same = e.wanted.town === town; e.wanted = { town, level: Math.min(3, (same ? e.wanted.level : 0) + sev), lastSeen: absMin(w), kill: same && e.wanted.kill };
      e.sinAt = absMin(w); for (const k of walkers.values()) k.seek = null;   /* 반갑게 찾아오던 이웃은 걸음을 돌린다 */
      const by = catchers(w, town, wit); giveChase(w, by);
      log(w, `수배되었다 (${"★".repeat(e.wanted.level)}). ${by.length ? `${jo(by[0].name, "이/가")} 쫓아온다!` : "잡으러 올 사람이 없다."}`, "quiet");   /* 글 상자는 띄우지 않는다: 별과 쫓아오는 사람이 말한다 */
      crimeTie(w, town, 4 * sev);
    }
    return ev;
  }
  function decayWanted(w) {
    const e = ext(w);
    if (!e.wanted.level) return;
    const p = w.player;
    const inTown = p && !p.outside && p.town === e.wanted.town;
    const chasers = [...walkers.values()].some((k) => k.chase && w.ppos && dist(k.x, k.y, w.ppos.x, w.ppos.y) < 12);
    if (inTown && chasers) e.wanted.lastSeen = absMin(w);
    else if (inTown && w.ppos && !(absMin(w) < e.wanted.loose) && !blockedReason(w)) {   /* 수배된 마을에서 다시 눈에 띄면 또 쫓아온다 */
      const wit = witnesses(w, w.ppos.x, w.ppos.y, -1); if (wit.length) giveChase(w, catchers(w, e.wanted.town, wit).filter((n) => wit.includes(n)));
    }
    if (absMin(w) - e.wanted.lastSeen > 120) { e.wanted.level -= 1; e.wanted.lastSeen = absMin(w); if (e.wanted.level <= 0) { e.wanted.level = 0; log(w, "수배가 풀렸다.", "good", "mail:green"); for (const k of walkers.values()) k.chase = false; } }
  }
  /** 감옥에서: 하루를 보낸다 (아침까지) */
  function jailDay(w) {
    const p = w.player; if (!(p.jail > 0)) return "";
    const mins = 1440 - w.clock; p.asleep = true; A.advance(w, mins); p.asleep = false;
    if (p.jailServed !== w.day) { p.jail = Math.max(0, p.jail - 1); p.jailServed = w.day; } // 갇힌 하루를 센다
    p.energy = Math.min(100, Math.max(p.energy, 60)); syncPos(w);
    const t = p.jail > 0 ? `차가운 바닥에서 하룻밤을 보냈다. ${p.jail}일 남았다.` : "형기를 마치고 풀려났다.";
    if (!(p.jail > 0)) releaseJail(w);
    log(w, t); return t;
  }
  const bailOf = (w) => 12 * (w.player.jail || 0);
  /** 보석금을 내고 나간다 */
  function bail(w) {
    const p = w.player, cost = bailOf(w);
    if (!(p.jail > 0)) return "";
    if (p.gold < cost) { const t = `보석금 ${cost}닢이 없다.`; log(w, t, "warn"); return t; }
    p.gold -= cost; w.towns[p.town].treasury = (w.towns[p.town].treasury || 0) + cost; p.jail = 0; releaseJail(w);
    const t = `보석금 ${cost}닢을 내고 풀려났다.`; log(w, t); return t;
  }
  function releaseJail(w) { const g = placeOf(w.player.town, "guild"); if (g) w.ppos = { x: g.x + 0.5, y: g.y + 1.5 }; }
  const fineOf = (w) => 15 * ext(w).wanted.level;
  /** 수배가 끝난다: 쫓던 사람도 싸우던 사람도 물러선다 */
  function calmDown(w) { ext(w).wanted = { town: null, level: 0, lastSeen: 0 }; for (const k of walkers.values()) { k.chase = false; k.fight = false; } }
  /** 벌금은 그 마을 금고로 간다 */
  function payFine(w) { const f = fineOf(w), t = w.towns[ext(w).wanted.town]; w.player.gold -= f; if (t) t.treasury = (t.treasury || 0) + f; calmDown(w); return f; }
  /** 붙잡은 사람을 뿌리친다: 죄가 무거워지고, 몇 걸음 앞서 달아난다 */
  function breakLoose(w, n) { const q = ext(w).wanted; q.level = Math.min(3, q.level + 1); q.loose = absMin(w) + 3; q.lastSeen = absMin(w); for (const k of walkers.values()) k.chase = false; say(n.id, "저놈 잡아라!", 2.5); }
  function arrest(w, guard) {
    const p = w.player, e = ext(w);
    p.jail = Math.max(1, e.wanted.level) * (e.wanted.kill ? 5 : 2); if (w.towns[e.wanted.town] && !w.towns[e.wanted.town].fallen) p.town = e.wanted.town;
    calmDown(w);
    w.record("arrest", `${jo(guard.name, "이/가")} 수배 중이던 ${jo(p.name, "을/를")} 붙잡았다`, { actor: guard.id, target: p.id, town: p.town, imp: 4, sent: -4, wr: 0.5 });
    syncPos(w);
    log(w, `${guard.name}에게 붙잡혔다. ${p.jail}일 동안 갇힌다.`, "warn");
  }

  // ================================================================ 도구 쓰기
  /** 앞 칸에 나무가 없으면 손이 닿는 가장 가까운 나무 */
  function treeNear(w, tx, ty) {
    const P = w.ppos, tree = (x, y) => [O.OAK, O.PINE].includes(objAt(w, x, y)); if (tree(tx, ty)) return [tx, ty];
    const out = []; for (let y = Math.floor(P.y) - 2; y <= P.y + 2; y++) for (let x = Math.floor(P.x) - 2; x <= P.x + 2; x++) if (tree(x, y) && dist(x + 0.5, y + 0.5, P.x, P.y) < 2.1) out.push([x, y, dist(x + 0.5, y + 0.5, P.x, P.y)]);
    return out.sort((a, b) => a[2] - b[2])[0] || null;
  }
  /** (tx, ty) 타일에 손에 든 것을 쓴다. 결과 문장을 돌려준다. */
  function useAt(w, tx, ty) {
    const p = w.player, e = ext(w);
    const why = blockedReason(w);
    if (why) return why;
    const item = e.hot[e.sel] || "hand";
    face(w, tx, ty);
    const tool = ITEMS[item];
    if (!tool) return null;
    if (item !== "hand" && !tool.tool && !has(w, item)) return `${jo(tool.name, "이/가")} 없다.`;
    const key = fkey(tx, ty), f = e.farm[key], o = objAt(w, tx, ty), i = MAP.I(tx, ty);
    const npcHere = npcAtTile(w, tx, ty);
    const animal = insideBuilding(w) ? null : animals.find((a) => dist(a.x, a.y, tx + 0.5, ty + 0.5) < 1.1);   /* 벽 너머는 닿지 않는다 */
    const out = (t, mins, en) => { if (mins || en) spend(w, mins || 0, en || 0); if (t) log(w, t); return t; };
    if (tool.weapon) {   // 맨손으로 짐승을 치는 것은 punch (Space)
      p.energy = Math.max(0, p.energy - 1.5);
      G.onSwing && G.onSwing();
      if (animal) return out(hitAnimal(w, animal, weaponDmg(w)));
      if (npcHere && A.isAdult(npcHere)) return out(attackNPC(w, npcHere, weaponDmg(w)));
      if (o === O.BUSH || o === O.FLOWER) return null;
      return null;
    }
    if (tool.act === "throw") return throwAt(w, tx + 0.5, ty + 0.5, item);
    // 집 안: 가구 놓기·치우기
    const inBd = insideBuilding(w);
    if (inBd && homeBuilding(w) && inBd.id === homeBuilding(w).id && MAP.solid[MAP.I(tx, ty)] === inBd.id) {
      const rx = tx - inBd.x, ry = ty - inBd.y, list = (e.furn = e.furn || {})[furnKey(inBd)] = e.furn[furnKey(inBd)] || [];
      const here = list.findIndex((f) => f.rx === rx && f.ry === ry);
      if (tool.furniture) {
        if (ry < 1 || here >= 0 || furnitureIn(w, inBd).some((f) => f.rx === rx && f.ry === ry) || isEntry(inBd, tx, ty)) return "거기엔 놓을 수 없다.";
        take(w, item, 1); list.push({ id: item, rx, ry });
        return out(`${jo(tool.name, "을/를")} 놓았다. 집이 조금 더 내 집 같아졌다.`, 5, 1);
      }
      if (item === "hand" && here >= 0) { const f = list.splice(here, 1)[0]; give(w, f.id, 1); return out(`${jo(ITEMS[f.id].name, "을/를")} 가방에 넣었다.`, 3, 0); }
    }
    if (tool.teaches) return readScroll(w, item);
    { const q = item === "hand" || tool.act === "till" ? findAt(w, tx + 0.5, ty + 0.5, 1.1) : null; if (q) return q.no || makeNow(w, q.id).text; }   /* 화면에서는 손으로 한다 (making.js) */
    switch (tool.act || item) {
      case "hand": {
        if (npcHere) { G.onTalk && G.onTalk(npcHere.id); return null; }
        if (f && f.crop && f.crop.dead) { delete f.crop; return out("시든 작물을 뽑아냈다.", 5, 1); }
        if (f && f.crop && f.crop.g >= CROPS[f.crop.type].days) {
          const c = CROPS[f.crop.type], n = w.rng.randint(c.y[0], c.y[1]) + (p.job === "farmer" && w.rng.next() < 0.4 ? 1 : 0);
          give(w, c.item, n, "밭에서 수확"); made(w, c.item, n);
          if (c.regrow) f.crop.g = c.days - c.regrow; else delete f.crop;
          ext(w).tally = ext(w).tally || {}; ext(w).tally.harvest = (ext(w).tally.harvest || 0) + 1; // 첫 걸음 이야기가 센다
          return out(`${c.name} ${n}개를 수확했다.`, 5, 1);
        }
        if (f && f.crop) return `${jo(CROPS[f.crop.type].name, "이/가")} 자라는 중이다 (${f.crop.g}/${CROPS[f.crop.type].days}일).${f.watered === w.day ? "" : " 오늘은 아직 물을 주지 않았다."}`;
        { const st = takeSample(w, tx, ty); if (st) return st; } // 수습: 탑 둘레 그 속성 땅의 표본
        { const inv0 = Object.values(e.inv).reduce((a, b) => a + b, 0), t = forage(w, tx, ty, o, false); if (Object.values(e.inv).reduce((a, b) => a + b, 0) > inv0) { const g = wsGathered(w); if (g && g.text) return out(`${t || ""} ${g.text}`.trim()); } return out(t); }
      }
      case "spell": return castSpell(w, tx, ty, npcHere, f, o);
      case "till": {
        if (f) return "이미 갈아 둔 땅이다.";
        if (!canTill(w, tx, ty)) return MAP.getT(tx, ty) === T.FIELD ? `${w.towns[townAt(tx, ty)] ? w.towns[townAt(tx, ty)].name + " 사람들의" : "남의"} 공동 밭이다. 내 마을 공동 밭이나 내 집 주변 풀밭을 갈 수 있다.` : "여기는 갈 수 없는 땅이다. 마을 공동 밭이나 내 집 주변 풀밭을 갈 수 있다.";
        e.farm[key] = { watered: -1, crop: null, owner: p.id };
        return out("땅을 갈았다.", 10, 3);
      }
      case "water": {   /* 물뿌리개는 CAN_MAX번 담는다. 물가 · 우물 · 분수에서 채운다 (docs/TOWN_GROWTH.md 13) */
        const src = canSource(w, tx, ty);
        if (src && !(f && f.crop)) { e.can = CAN_MAX; e.canSoak = src === "fountain"; return src === "fountain" ? "분수에서 맑은 물을 가득 채웠다. 이 물을 주면 땅이 이틀 동안 마르지 않는다." : src === "well" ? "우물에서 물을 가득 채웠다." : "물을 가득 채웠다."; }
        if (!f) return "물을 줄 밭이 없다.";
        if (f.watered === w.day) return "오늘은 이미 물을 줬다.";
        if (canLeft(w) <= 0) return "물뿌리개가 비었다. 물가나 우물에서 채워야 한다.";
        e.can = canLeft(w) - 1; f.watered = w.day; if (e.canSoak) f.soak = w.day + 1;
        return out(f.crop ? `${CROPS[f.crop.type].name}에 물을 줬다.` : "갈아 둔 땅에 물을 뿌렸다.", 3, 1);
      }
      case "fish": return "물가에서만 쓸 수 있다.";
      case "chop": {
        if (o === O.OAK || o === O.PINE) {
          const y = tool.yield || 2;
          e.removed[i] = w.day;
          give(w, "wood", y, "나무 베기"); practice(w, "chop");
          if (townAt(tx, ty) && w.rng.next() < 0.3) crime(w, "vandal", null, 1, `${jo(p.name, "이/가")} 마을의 나무를 함부로 베었다`);
          return out(`나무를 베어 나무 ${y}개를 얻었다.`, y >= 3 ? 20 : 35, y >= 3 ? 6 : 9);
        }
        if (o === O.APPLE) return "과일나무는 베지 않는 게 좋겠다.";
        { const t = treeNear(w, tx, ty); if (t) return useAt(w, t[0], t[1]); }
        return "가까이에 벨 나무가 없다.";
      }
      case "skill": return jobSkill(w, tx, ty, npcHere, f, o);
      default: {
        if (tool.seed) {
          { const s = wsNow(w); if (s && s.do === "till" && s.armed && s.tiles && s.tiles.some(([x, y]) => x === tx && y === ty)) return s.done.includes(key) ? "노란 칸을 다 갈고 나서 심어야 한다." : "먼저 땅을 갈아야 한다."; }
          if (!f) return "먼저 괭이로 땅을 갈아야 한다.";
          if (f.crop) return "이미 무언가 심겨 있다.";
          const c = CROPS[tool.seed];
          if (!c.seasons.includes(w.season)) return `${jo(c.name, "은/는")} ${c.seasons.join("·")}에만 자란다.`;
          take(w, item); f.crop = { type: tool.seed, g: richSoil(e, tx, ty), planted: w.day };
          return out(`${jo(c.name, "을/를")} 심었다. 매일 물을 주면 ${c.days}일 뒤에 수확할 수 있다.`, 3, 1);
        }
        if (tool.food || tool.heal) return eat(w, item);
      }
    }
    return null;
  }
  // ================================================================ 던지기
  const projectiles = [];
  /** 돌멩이처럼 던지는 물건. (x, y) 쪽으로 7칸까지 날아가고, 길목의 첫 짐승을 맞힐 수 있다. */
  function throwAt(w, x, y, item) {
    const p = w.player, it = ITEMS[item];
    if (!take(w, item, 1)) return `${jo(it.name, "이/가")} 없다.`;
    const sx = w.ppos.x, sy = w.ppos.y - 0.4, d0 = Math.max(0.1, dist(sx, sy, x, y)), ux = (x - sx) / d0, uy = (y - sy) / d0, R = 7;
    face(w, Math.floor(sx + ux * 2), Math.floor(sy + uy * 2));
    p.energy = Math.max(0, p.energy - 1);
    let hit = null, hd = R;
    for (const a of animals) {
      if (ANIMAL[a.type].herd || insideBuilding(w)) continue;   // 돌멩이는 가축을 노리지 않는다 (docs/RANCH.md 3)
      const t = (a.x - sx) * ux + (a.y - 0.3 - sy) * uy;
      if (t < 0 || t > R) continue;
      const off = Math.abs((a.x - sx) * uy - (a.y - 0.3 - sy) * ux);
      if (off < 0.8 && t < hd) { hd = t; hit = a; }
    }
    const end = hit ? [hit.x, hit.y - 0.3] : [sx + ux * Math.min(R, d0 + 2), sy + uy * Math.min(R, d0 + 2)];
    projectiles.push({ x0: sx, y0: sy, x1: end[0], y1: end[1], t: 0, dur: 0.12 + dist(sx, sy, ...end) * 0.04 });
    if (!hit) return "돌멩이가 빗나갔다.";
    if (w.rng.next() > 0.92 - hd * 0.07) { hit.state = "idle"; return `빗나갔다! ${jo(ANIMAL[hit.type].name, "이/가")} 놀라 달아난다.`; }
    const r = hitAnimal(w, hit, it.dmg || 1, "맞혔다");
    log(w, r);
    return r;
  }
  function updateProjectiles(dt) { for (let i = projectiles.length - 1; i >= 0; i--) { projectiles[i].t += dt; if (projectiles[i].t > projectiles[i].dur + 0.15) projectiles.splice(i, 1); } }

  // ================================================================ 만들기
  /* 제작법은 CONTENT.recipes(content.js)에 있다: { id, out, n, needs: {아이템: 개수}, how 손일의 차례(making.js), station, mins, energy, hint, build }
   * station: 없으면 맨손으로 어디서나 / "workbench": 내 집 작업대 앞 / "home": 내 집 앞
   * build: 아이템 대신 설비가 생긴다 (예: "workbench") */
  const STATION_NAME = { workbench: "작업대", home: "내 집" };
  function nearHome(w) { const h = homeBuilding(w); return !!(h && w.ppos && dist(h.door[0] + 0.5, h.door[1] + 0.5, w.ppos.x, w.ppos.y) < 5); }
  function stationReady(w, st) {
    const e = ext(w), p = w.player;
    if (!st) return null;
    if (st === "home") return p.home ? (nearHome(w) ? null : "내 집 앞에서 만들 수 있다") : "집이 있어야 한다";
    if (e.stations && e.stations[st] && e.stations[st] === p.home) return nearHome(w) ? null : `집 앞 ${STATION_NAME[st] || st}에 가야 한다`;
    return st === "workbench" ? "집 앞에 작업대를 설치해야 한다" : `${jo(STATION_NAME[st] || st, "이/가")} 있어야 한다`;
  }
  /** 집 앞에 세운 설비(작업대 등). 누르면 그 설비에서 만들 수 있는 것들이 나온다 */
  /** 작업대 자리: 집 오른쪽, 한 칸 떨어진 공동 밭 모서리의 울타리 두 칸. 세우기 시작하면 그 울타리를 걷고 들어선다(objAt이 BENCH로 바꾼다). x · y는 아래쪽 가운데 */
  let bn = {};
  function benchAt(w) {
    const home = w.player && w.player.home; if (bn.sig !== MAP.sig || bn.town !== home) { const h = homeBuilding(w); bn = { sig: MAP.sig, town: home, home: h, tx: h ? h.x + h.w + 1 : -9, ty: h ? h.y + h.h - 1 : -9 }; bn.x = bn.tx + 1; bn.y = bn.ty + 0.98; } return bn.home ? bn : null;
  }
  /** 작업대가 얼마나 섰나: 0 없다 · ~1 널빤지 자르기 · ~2 짜 맞추기 · 2 다 됐다 (그림은 making.js drawBench) */
  function benchDone(w) {
    const e = ext(w), q = benchAt(w), h = halfOf(w, "craft:workbench"); if (!q || (w.towns[q.town] || {}).fallen || ruined(w, q.home)) return 0;
    return e.stations && e.stations.workbench === q.town ? 2 : h ? Math.max(0.01, h.k + h.i / h.n[h.k]) : 0;
  }
  function stationPlaces(w) {
    const e = ext(w), p = w.player, h = homeBuilding(w);
    if (!p || !h || !e.stations) return [];
    return Object.entries(e.stations).filter(([, town]) => town === p.home).map(([id], i) => ({ kind: "station", station: id, town: p.home, name: STATION_NAME[id] || id, x: h.x + h.w + 1 + i, y: h.y + h.h - 1 }));
  }
  function recipes(w) {
    const p = w.player, e = ext(w);
    return A.CONTENT.recipes.filter((r) => !(r.build && e.stations && e.stations[r.build] === p.home)).map((r) => {
      const half = halfOf(w, "craft:" + r.id), lack = half ? [] : Object.entries(r.needs).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - haveN(w, id)}`);
      const unknown = r.know && !A.knows(p, r.know) ? r.know : null;
      const where = unknown ? `‘${A.KNOW(unknown).name}’ 지식이 필요하다` : stationReady(w, r.station) || (/roast|boil/.test(r.how) && insideBuilding(w) ? "불은 밖에서만 피울 수 있다" : null);
      return { r, lack, where, unknown, half, ok: !lack.length && !where && p.energy >= (half ? 1 : r.energy || 0) };
    });
  }
  /* 만드는 일 하나 (docs/HANDS_ON.md 2): 재료와 결과는 여기, 손일은 making.js. 한꺼번에 끝내는 길(craft · doBuilding)도 같은 makeEnd를 쓴다.
   * id: "craft:제작법" · "gear:make:설비" · "gear:deliver:번호" · "brew" · "patch" · "toolfix" · "sharpen" · "t_help:속성" · "t_learn:속성" · "help:주민" · "ruin:칸" · "dig:칸". key는 하다 만 것의 이름표(ext.half), kin은 같은 물건: 만들어 본 만큼 손이 빨라진다(ext.makeN) */
  const halfOf = (w, key) => (ext(w).half || {})[key] || null;
  /* 거들 일: 그 사람의 직업마다 다르다. [이름, 차례, 앞에 놓는 재료, 되어 가는 모양] */
  const HELP = {
    farmer: ["바구니 엮기", "weave:6", ["fiber"], "basket"], baker: ["빵 반죽", "beat.dough:6 roast.pan:3", ["wheat"], "bread"], cook: ["재료 손질", "beat.chop:6 boil:3", ["potato", "turnip"], "fish_stew"], builder: ["목재 손질", "line:3 tap:4", ["wood"], "chair"],
    herder: ["실 잣기", "weave.wool:6", ["wool"], "yarn"], tailor: ["바느질", "sew:2"], blacksmith: ["연장 갈기", "hone:3"], jeweler: ["원석 다듬기", "tap.stone:3 line.rune:2", ["rough_gem"], "gem"], beekeeper: ["벌통 수리", "line:2 tap:4", ["wood"]],
    alchemist: ["약초 손질", "beat:7 boil:2", ["herb"], "potion"], merchant: ["짐 꾸리기", "bind:6", ["hide"]], guard: ["무기 손질", "hone:3"], hand: ["땔감 손질", "line:3 tap:3", ["wood"], "branch"],
  };
  Object.assign(HELP, { priest: HELP.alchemist, doctor: HELP.alchemist, courier: HELP.merchant, matchmaker: HELP.merchant, mercenary: HELP.guard, adventurer: HELP.guard });
  /** 지금 이 탑에서 나를 맞을 수 있는 탑주 (자거나 나갔으면 null) */
  function lordHere(w, el) { const L = lordOfTower(w, el), k = L && walkers.get(L.id), bd = towerOf(el); return L && !L.trip && !L.away && !L.jail && !L.at_war && !A.asleep(w, L) && (!k || (k.inside && bd && k.bd === bd.id)) ? L : null; }
  function makeJob(w, id) {
    const p = w.player, know = (k) => Math.min(4, k ? A.skillLv(p, k) : 1);
    if (id.startsWith("craft:")) { const r = A.CONTENT.recipes.find((x) => x.id === id.slice(6)); return { key: id, kin: id, how: r.how, name: r.build ? r.name : ITEMS[r.out].name, needs: r.needs, mins: r.mins || 0, energy: r.energy || 0, out: r.out, n: r.n || 1, build: r.build, station: r.station, lv: know(r.know) }; }
    if (id === "patch") return { key: id, kin: id, how: "sew:2", name: "옷", title: "옷 수선", needs: { fiber: 2 }, mins: 60, energy: 3, lv: know("weaving") };
    if (id === "toolfix" || id === "sharpen") return { key: id, kin: "hone", how: id === "toolfix" ? "hone:3" : "hone:2", name: "연장", title: id === "toolfix" ? "도구 수리" : "무기 연마", needs: {}, mins: 30, energy: 4, lv: know("smithing") };
    if (id.startsWith("help:")) { const n = w.npcs[+id.slice(5)], h = HELP[n.job] || HELP.hand; return { key: id, kin: "help:" + h[0], how: h[1], name: h[0], title: h[0], needs: {}, show: h[2] || [], out: h[3], mins: 120, energy: 14, help: n.id, mate: n.id, lv: 1 }; }
    if (id.startsWith("t_")) {
      const [t, el] = id.split(":"), E = (root.MAGIC_EL || {})[el], learn = t === "t_learn", L = lordHere(w, el);
      return { key: id, kin: t, how: learn ? "cast:3" : "flow:4", name: E.name, title: learn ? `${E.name} 마법 배우기` : "마력 연구", needs: {}, mins: learn ? 180 : 120, energy: learn ? 10 : 12, el, learn, mate: L ? L.id : undefined, lv: know("magic_" + el),
        start() { if (learn && ((ext(w).tower || {})[el] || 0) < 2) payTo(w, lordOfTower(w, el), w.towns[towerPlace(el).town], 40); } };   /* 수업료는 시작할 때 탑주에게 */
    }
    if (id.startsWith("ruin:") || id.startsWith("dig:")) { const i = +id.split(":")[1], ruin = id[0] === "r"; return { key: id, kin: ruin ? "ruin" : "dig", how: ruin ? "rock:1 dig.hand:3" : "dig:4", name: ruin ? "석판" : "흙더미", title: ruin ? "유적 조사" : "흙더미 파기", needs: {}, mins: ruin ? 60 : 30, energy: ruin ? 6 : 10, find: i, x: i % MW, y: Math.floor(i / MW), lv: know("wayfind") }; }
    if (id === "brew") return { key: id, kin: id, how: "beat:5 boil:4", name: ITEMS.potion.name, needs: { herb: 3 }, mins: 60, energy: 8, out: "potion", n: 2, lv: know("herbal") };
    const j = id.startsWith("gear:deliver:") ? ext(w).gearJobs[+id.slice(13)] : null, gid = j ? j.gid : id.slice(10), gd = GEAR[gid];
    return { key: j ? `gear:${gid}:${j.for}` : `gear:${gid}`, kin: `gear:${gid}`, how: gd.how, name: gd.name, needs: gd.needs, mins: 90, energy: 8, gear: gid, order: j, lv: Math.max(1, ...((JOBS[p.job] || {}).teaches || []).map(know)) };
  }
  /** 다 만들었다. q 손일의 완성도(0~1), 없으면 한꺼번에 끝낸 것. burnt 다 태웠다. 반환: { text, loud 혼잣말로 알릴 일 } */
  function makeEnd(w, J, q = null, burnt = false) {
    const e = ext(w), p = w.player, g = q === null ? null : A.gradeOf(q), fine = g && g.at >= 0.7 ? g.name + " " : ""; if (e.half) delete e.half[J.key];
    if (J.help !== undefined) return root.Story.aided(w, J.help, J.name, burnt ? 0 : q);
    if (J.find !== undefined) return digEnd(w, J);
    if (burnt) return { text: `${jo(J.name, "이/가")} 까맣게 타 버렸다.`, loud: true };
    if (g) (e.makeN = e.makeN || {})[J.kin] = (e.makeN[J.kin] || 0) + 1;
    if (J.el) return towerEnd(w, J, q);
    if (J.key === "patch") { p.wear = q === null ? 2 : clamp(3 - 2.2 * q, 1, 2.8); p.dress = A.dressBy(p); return { text: "해진 옷을 수선했다." }; }
    if (J.key === "toolfix") { e.wear = q === null ? 0 : Math.round((e.wear || 0) * 0.5 * (1 - q)); return { text: "숫돌에 갈아 도구를 수리했다." }; }
    if (J.key === "sharpen") { e.sharp = true; return { text: "숫돌에 갈아 무기를 날카롭게 했다." }; }
    if (J.order) {
      const n = w.npcs[J.order.for]; e.gearJobs.splice(e.gearJobs.indexOf(J.order), 1);
      root.Story.owe(w, { from: n.id, what: J.name, reward: J.order.price, gear: J.gear, me: `맡기신 ${J.name}, 다 만들었어요.`, ...(g ? { q, grade: g.id } : {}) });
      return { text: `${jo(J.name, "을/를")} 완성했다. ${n.name}에게 가져다주자.` };
    }
    if (J.gear) { const L = myPlace(w, p); if (!L) { for (const [k, n] of Object.entries(J.needs)) give(w, k, n, "", ""); return { text: "설치할 일터가 없어 재료만 챙겼다.", got: false, loud: true }; } const z = gearPut(w, L, J.gear, p, g); return { text: `${jo((z.at >= 0.7 ? z.name + " " : "") + J.name, "을/를")} 일터에 설치했다.`, loud: true }; }
    if (J.build) { (e.stations = e.stations || {})[J.build] = p.home; w.record("build", `${jo(p.name, "이/가")} 집 앞에 직접 ${jo(J.name, "을/를")} 설치했다`, { actor: p.id, town: p.town, imp: 2, wr: 0.3 }); return { text: `집 앞에 ${jo(J.name, "을/를")} 설치했다. 이제 더 많은 물건을 제작할 수 있다.` }; }
    const n = g && J.n > 1 ? Math.max(1, Math.round(J.n * g.mult)) : J.n, it = ITEMS[J.out]; give(w, J.out, n, J.key === "brew" ? "약초 달이기" : "제작", ""); made(w, J.out, n);
    const mine = fine && (it.tool || it.furniture); if (mine) for (let i = 0; i < n; i++) (e.named = e.named || []).push({ id: J.out, by: p.id, q: g.id });   /* 좋은 · 걸작에는 내 이름이 적힌다 (finishWork와 같다) */
    return { text: n > 1 ? `${J.name} ${n}개를 만들었다.` : `${jo((mine ? fine : "") + J.name, "을/를")} 만들었다.`, loud: !!mine };
  }
  /** 마탑에서 한 일: 연구의 보수는 탑주를 만나 측정한 값을 보여 주고 받는다 */
  function towerEnd(w, J, q) {
    const p = w.player, e = ext(w), el = J.el, E = root.MAGIC_EL[el], k = "magic_" + el, tw = e.tower = e.tower || {}, L = lordOfTower(w, el), town = towerPlace(el).town;
    if (J.learn) {
      if (L) adjust(L, p.id, 3); A.learn(p, k, "tower"); if (q !== null && q > 0.8) A.addXp(p, k, 3); ensureSpell(w); e.spell = el;
      w.record("learn", `${jo(p.name, "이/가")} ${E.tower}에서 ${E.name} 마법을 배웠다`, { actor: p.id, town, imp: 2, wr: 0.2 });
      return { text: `${L ? `탑주 ${L.name}에게서` : `${E.tower}에서`} ${E.name} 마법의 기초를 익혔다. ‘마법’ 창에서 장착해 쓴다. 전투에서는 특기 ‘${E.special}’.`, loud: true };
    }
    if (e.pupil && p.towerApprentice === el) e.pupil.research = (e.pupil.research || 0) + 1;   /* 수습: 연구를 거든 횟수 */
    const knew = A.knows(p, k); if (knew) A.addXp(p, k, q === null ? 3 : 1 + Math.round(3 * q)); else tw[el] = (tw[el] || 0) + 1;
    if (!L) return { text: `${E.name}의 흐름을 측정해 기록했다.` };
    const me = p.job === "mage", g = Math.min(Math.round(((me ? 4 : 2) + w.rng.next() * (me ? 5 : 3)) * (q === null ? 1 : 0.6 + 0.5 * q)), Math.floor(Math.max(0, L.gold || 0))); adjust(L, p.id, 2);
    root.Story.owe(w, { from: L.id, what: "마력 연구", reward: g, q: q === null ? 0.7 : q, me: "측정한 값이에요.", ...(!knew && tw[el] === 2 ? { see: "고마워요. 이제 기초는 가르쳐 줄 수 있겠어요." } : {}) });
    return { text: J.mate === L.id ? `탑주 ${jo(L.name, "과/와")} ${E.name}의 흐름을 측정했다.` : `${E.name}의 흐름을 측정했다. 탑주 ${L.name}에게 보여 주자.` };
  }
  /** 손으로 하는 일을 한 번에 끝낸다 (시험 · 자동 진행) */
  function makeNow(w, id) { const J = makeJob(w, id); if (!halfOf(w, J.key)) { if (J.start) J.start(); for (const [k, n] of Object.entries(J.needs)) take(w, k, n); } const r = makeEnd(w, J); log(w, r.text); spend(w, J.mins, J.energy); return { text: r.text }; }
  function craft(w, id) {
    const why = blockedReason(w);
    if (why) return why;
    const c = recipes(w).find((x) => x.r.id === id);
    if (!c) return "만들 수 없다.";
    if (c.where) return c.where;
    if (c.lack.length) return `재료가 부족하다: ${c.lack.join(", ")}`;
    const r = c.r, J = makeJob(w, "craft:" + id);
    if (!c.half) for (const [it, n] of Object.entries(r.needs)) take(w, it, n);
    const text = makeEnd(w, J).text;
    spend(w, r.mins || 0, r.energy || 0);
    log(w, text, "good");
    return text;
  }

  // ================================================================ 유적·흙더미·두루마리
  /* 보물 지도의 상자: 열에 넷은 허탕이고 큰 보물은 드물다. 두루마리는 유적의 것에서 (스무 번에 한 번쯤) */
  const CHEST = [
    { id: null, w: 24, text: "안은 비어 있었다. 누가 먼저 다녀간 모양이다." }, { id: null, w: 16, text: "삭은 헝겊과 녹슨 못뿐이었다." }, { id: "rope", w: 8 },
    { id: "old_coin", n: [1, 3], w: 28 }, { id: "rough_gem", n: [1, 2], w: 9 }, { id: "relic", w: 5 }, { id: "gem", w: 4 }, { id: "old_coin", n: [6, 10], w: 2 },
  ];
  function rollLoot(w, where, crack) {
    const box = where === "chest" || where === "cracked", L = A.CONTENT.loot.filter((l) => !l.where || (!box && l.where.includes(where)));
    const pool = box ? [...CHEST, ...L.filter((l) => (ITEMS[l.id] || {}).teaches).map((l) => ({ ...l, w: l.w * 0.7 }))] : L.map((l) => ({ ...l, w: l.w * (l.id && ITEMS[l.id].teaches ? (where === "mound" ? 0.4 : 0.8) : where === "mound" ? 1 : !l.id ? 0.6 : { stone: 0.25, relic: 2 }[l.id] || 1) })), pick = w.rng.choices(pool, pool.map((l) => l.w));
    if (where === "cracked" && pick.id === "relic") return { text: "안에 있던 유물도 산산조각이 났다." };
    if (crack && pick.id === "relic") return { text: "유물이 괭이 끝에 부서졌다." };
    if (!pick.id) return { text: pick.text || "아무것도 없었다" };
    const n = pick.n && where !== "cracked" ? w.rng.randint(pick.n[0], pick.n[1]) : 1;
    give(w, pick.id, n, { ruin: "유적 조사", mound: "흙더미 파기", waste: "황무지 유적", chest: "보물찾기", cracked: "보물찾기" }[where] || "유적 조사");
    return { id: pick.id, n, text: n > 1 ? `${ITEMS[pick.id].name} ${n}개를 찾았다!` : `${jo(ITEMS[pick.id].name, "을/를")} 찾았다!` };
  }
  /** (x, y)에서 뒤져 볼 것: 유적의 석판 · 수상한 흙더미. 이미 뒤진 것은 null */
  function findAt(w, x, y, r = 0.8) {
    const lt = ext(w).looted || {}, s = MAP.slabs.find((q) => lt[q.i] === undefined && Math.abs(x - q.x - 0.5) < r && y > q.y - 0.1 && y < q.y + 1.1); if (s) return { id: "ruin:" + s.i, label: "조사하기", x: s.x + 0.5, y: s.y + 0.6 };
    const tx = Math.floor(x), ty = Math.floor(y); if (objAt(w, tx, ty) !== O.MOUND) return null;
    return { id: "dig:" + MAP.I(tx, ty), label: "파기", x: tx + 0.5, y: ty + 0.6, no: Object.keys(ext(w).inv).some((k) => ITEMS[k] && ITEMS[k].act === "till" && has(w, k)) ? "" : "흙이 단단하다. 괭이가 필요하다." };
  }
  /** 석판 밑 · 흙더미 속에서 나온 것 (한 자리에 한 번) */
  function digEnd(w, J) {
    const e = ext(w), i = J.find, p = w.player, mound = J.kin === "dig", where = mound ? "mound" : MAP.tile[i] === T.WASTE ? "waste" : "ruin"; (e.looted = e.looted || {})[i] = w.day;
    const r = rollLoot(w, where, mound && J.crack);
    if (r.id && ITEMS[r.id].teaches) w.record("find", `${jo(p.name, "이/가")} ${where === "waste" ? "마왕군 땅의 무너진 보고" : where === "mound" ? "흙더미" : "옛 유적"}에서 ${jo(ITEMS[r.id].name, "을/를")} 찾아냈다`, { actor: p.id, imp: 5, wr: 0 });
    return { text: `${mound ? "흙더미" : "석판 밑"}${r.id ? "에서 " + r.text : r.text.startsWith("유물") ? "에서 나온 " + r.text : "에는 " + r.text + "."}`, got: !!r.id };
  }
  /** 두루마리를 읽어 지식을 익힌다. 익힌 지식은 다른 사람에게 가르칠 수 있다 */
  function readScroll(w, item) {
    const p = w.player, it = ITEMS[item], k = A.KNOW(it.teaches);
    if (A.knows(p, k.id)) return `이미 아는 내용이다: ${k.name}`;
    take(w, item, 1); A.learn(p, k.id); spend(w, 60, 4);
    w.record("discovery", `${jo(p.name, "이/가")} 두루마리를 읽고 ‘${k.name}’${jo(k.name, "을/를").slice((k.name).length)} 익혔다`, { actor: p.id, town: p.town, imp: k.lost ? 6 : 3, wr: 0.1, data: { skill: k.id, how: "scroll" } });
    const t = `두루마리를 끝까지 읽었다. ‘${k.name}’${jo(k.name, "을/를").slice((k.name).length)} 익혔다! — ${k.desc || ""}`;
    log(w, t, "good");
    return t;
  }

  function eat(w, item) {
    const p = w.player, it = ITEMS[item];
    if (!take(w, item)) return `${jo(it.name, "이/가")} 없다.`;
    if (it.food) { p.hunger = Math.max(0, p.hunger - it.food); A.ateMeal(w, p, hour(w)); A.lift(p, A.tasty(p, item) ? 0.16 : 0.08); }   // 끼니 하나로 센다 (지시서 022)
    if (it.energy) p.energy = Math.min(100, p.energy + it.energy);
    if (it.heal) { const h0 = p.health; p.health = Math.min(10, p.health + it.heal); if (p.health > h0) popHeal(w); }
    const t = `${jo(it.name, "을/를")} 먹었다.${it.energy ? ` 기력 +${it.energy}` : ""}${it.heal ? ` 체력 +${it.heal}` : ""}`;
    log(w, t); spend(w, 5, 0);
    return t;
  }
  const REGROW = { [O.APPLE]: 4, [O.BUSH]: 3, [O.HERB]: 3, [O.SHROOM]: 3, [O.FLOWER]: 2, [O.OAK]: 2, [O.PINE]: 2, [O.ROCK]: 1 };
  const berryReady = (w, x, y) => { const last = ext(w).picked[MAP.I(x, y)]; return (w.season === "여름" || w.season === "봄") && (last === undefined || w.day - last >= 3); };
  const fiberReady = (w, x, y) => { const last = ext(w).picked["f" + MAP.I(x, y)]; return last === undefined || w.day - last >= 2; };
  /** 맨손으로 풀을 뜯을 수 있는 땅 (마을 밖 풀밭·숲 바닥) */
  const grassy = (w, x, y) => !objAt(w, x, y) && [T.GRASS, T.FLOOR].includes(MAP.getT(x, y)) && !townAt(x, y) && !ext(w).farm[fkey(x, y)];
  function forageReady(w, x, y) {
    const o = objAt(w, x, y), i = MAP.I(x, y), last = ext(w).picked[i];
    if (o === O.BUSH) return berryReady(w, x, y) || fiberReady(w, x, y);
    if (!REGROW[o]) return false;
    if (o === O.APPLE && !["여름", "가을"].includes(w.season)) return false;
    if (o === O.BUSH && w.season !== "여름" && w.season !== "봄") return false;
    if ((o === O.SHROOM || o === O.HERB || o === O.FLOWER) && w.season === "겨울") return false;
    return last === undefined || w.day - last >= REGROW[o];
  }
  function forage(w, x, y, o, double) {
    const i = MAP.I(x, y), e = ext(w);
    if (!o && grassy(w, x, y)) {
      if (!fiberReady(w, x, y)) return "여기 풀은 방금 뜯었다.";
      e.picked["f" + i] = w.day; const k = w.rng.next() < 0.3 ? 2 : 1; give(w, "fiber", k, "풀 뜯기"); spend(w, 5, 1); practice(w, "fiber", k);
      return `질긴 풀을 뜯어 풀섬유 ${k}개를 얻었다.`;
    }
    if (o === O.BUSH) {
      if (berryReady(w, x, y)) { const k = w.rng.randint(2, 3) * (double ? 2 : 1); e.picked[i] = w.day; give(w, "berry", k, "덤불에서 따기"); spend(w, 5, 1); return `산딸기 ${k}개를 땄다.`; }
      if (!fiberReady(w, x, y)) return "덤불이 다시 무성해질 때까지 기다려야 한다.";
      e.picked["f" + i] = w.day; const k = w.rng.randint(1, 2); give(w, "fiber", k, "덤불 줄기 꺾기"); spend(w, 8, 1); practice(w, "fiber", k);
      return `덤불 줄기를 꺾어 풀섬유 ${k}개를 얻었다.`;
    }
    if (o === O.OAK || o === O.PINE) {
      if (!forageReady(w, x, y)) return "주울 만한 가지가 없다. 도끼가 있으면 벨 수 있다.";
      const k = w.rng.randint(1, 3); e.picked[i] = w.day; give(w, "branch", k, "나무 밑에서 줍기"); spend(w, 6, 1);
      return `나무 밑에서 마른 나뭇가지 ${k}개를 주웠다.`;
    }
    if (o === O.ROCK) {
      if (!forageReady(w, x, y)) return "쓸 만한 돌멩이는 다 주웠다.";
      const k = w.rng.randint(1, 2); e.picked[i] = w.day; give(w, "stone", k, "바위 주변에서 줍기"); spend(w, 6, 2);
      const extra = Object.entries(ITEMS).filter(([, it]) => it.foundAt === "rock" && w.rng.next() < (it.chance || 0.05)).map(([id]) => { give(w, id, 1, "바위 주변에서 줍기"); return ITEMS[id].name; }); // 팩의 아이템: foundAt·chance
      return `바위 주변에서 돌멩이 ${k}개를 주웠다.${extra.length ? ` ${extra.join(", ")}도 하나 나왔다!` : ""}`;
    }
    if (!REGROW[o]) return null;
    if (!forageReady(w, x, y)) return o === O.APPLE ? (["여름", "가을"].includes(w.season) ? "아직 열매가 다시 열리지 않았다." : "지금은 사과가 열리는 철이 아니다.") : "아직 채집할 것이 없다.";
    const [id, n] = { [O.APPLE]: ["apple", w.rng.randint(2, 4)], [O.HERB]: ["herb", 1], [O.SHROOM]: ["mushroom", 1], [O.FLOWER]: ["flower", 1] }[o];
    const k = n * (double ? 2 : 1);
    ext(w).picked[i] = w.day;
    give(w, id, k, { apple: "사과나무에서 따기", herb: "약초 캐기", mushroom: "버섯 따기", flower: "들꽃 꺾기" }[id]);
    if (id === "herb" || id === "mushroom") practice(w, "herb", k);
    spend(w, 5, 1);
    return `${ITEMS[id].name} ${k}개를 땄다.`;
  }
  function npcAtTile(w, tx, ty) {
    let best = null, bd = 1.2;
    for (const { n, k } of visibleNPCs(w)) { const d = dist(k.x, k.y, tx + 0.5, ty + 0.5); if (d < bd) { bd = d; best = n; } } // 같은 건물·같은 층에서 일하는 사람도 앞에 있으면 잡힌다
    return best;
  }
  /** 마을 안 공격 마법: 덤벼드는 짐승(멧돼지 · 늑대)을 막는 것은 괜찮고, 그 밖에 본 사람이 있으면 벌금. 거듭할수록 무겁고 세 번째부터는 수배 */
  function spellLaw(w, beast) {
    const town = townAt(w.ppos.x, w.ppos.y), e = ext(w);
    if (!town || (beast && ANIMAL[beast.type].chase) || !witnesses(w, w.ppos.x, w.ppos.y, -1).length) return "";
    const k = (e.spellFines = (e.spellFines || 0) + 1), fine = Math.min(Math.floor(w.player.gold), 10 * k);
    w.player.gold -= fine;
    if (k >= 3) crime(w, "spell_misuse", null, 1, `${jo(w.player.name, "이/가")} ${w.towns[town].name} 안에서 또 공격 마법을 썼다`);
    return ` 마을 안에서 공격 마법을 썼다고 벌금 ${fine}닢을 물었다${k >= 3 ? "." : ` (${k}번째).`}`;
  }
  function attackNPC(w, x, dmg, verb = "베었다", how = null, fist = false) {
    const p = w.player, k = walkers.get(x.id);
    const first = !k || !k.fight;
    x.health = fist ? Math.max(1, x.health - dmg * 0.7) : x.health - dmg * 0.7;
    if (k) { k.say = x.health > 0 ? (x.traits.bravery > 0.55 ? "이게 무슨 짓이야!" : "사, 살려줘!") : "…"; k.sayT = 2; }
    if (first) crime(w, "assault", x, 2, `${jo(p.name, "이/가")} ${jo(x.name, "을/를")} 공격했다`);
    if (x.health <= 0) {
      w.die(x, `${p.name}의 ${how || "칼에 맞아"}`, { killer: p.id, imp: 8, kind: "murder" });
      const q = ext(w).wanted; if (q.town) { q.level = 3; q.kill = true; q.lastSeen = absMin(w); crimeTie(w, q.town, 15); }
      return `${jo(x.name, "이/가")} 쓰러져 숨을 거뒀다…`;
    }
    if (k) { if (x.traits.bravery > 0.55 && x.health > 3) k.fight = true; else { k.fight = k.chase = false; k.flee = 6; } }
    if (fist && x.health <= 1) { if (k) k.say = "그만, 그만!"; if (root.Story) root.Story.onHitNPC(w, x); return `${jo(x.name, "이/가")} 더는 못 버티고 달아난다.`; }
    if (root.Story) root.Story.onHitNPC(w, x);
    return `${jo(x.name, "을/를")} ${verb}.`;
  }
  function jobSkill(w, tx, ty, npc, f, o) {
    const p = w.player, e = ext(w);
    const out = (t, mins, en) => { spend(w, mins, en); log(w, t); return t; };
    const heard = (n, line, note, mins, en) => { if (note) { spend(w, mins, en); log(w, note, "quiet"); } speak(n, line); return ""; };   /* 상대의 반응은 그 사람이 말한다 */
    if (p.energy < 5) return "기력이 없다.";
    switch (p.job) {
      case "farmer":
        if (!f || !f.crop) return "작물에 써야 한다.";
        if (f.crop.boost === w.day) return "오늘은 이미 돌봤다.";
        f.crop.boost = w.day; if (f.watered !== w.day) f.watered = w.day;
        return out(`${jo(CROPS[f.crop.type].name, "을/를")} 정성껏 돌봤다. 내일은 두 배로 자랄 것이다.`, 10, 5);
      case "priest":
        if (!npc) { p.health = Math.min(10, p.health + 2); return out("스스로를 위해 기도했다. 체력 +2", 20, 6); }
        npc.health = Math.min(10, npc.health + 4); adjust(npc, p.id, 8); p.fame += npc.health < 6 ? 1 : 0;
        e.tally = e.tally || {}; e.tally.heal = (e.tally.heal || 0) + 1;
        w.record("bless", `${jo(p.name, "이/가")} ${jo(npc.name, "을/를")} 위해 치유의 기도를 올렸다`, { actor: p.id, target: npc.id, town: p.town, imp: 2, sent: 3, wr: 0.3 });
        return heard(npc, npc.health < 10 ? "한결 나아요. 고마워요." : "마음이 편해졌어요. 고마워요.", `${jo(npc.name, "을/를")} 위해 기도했다.`, 20, 8);
      case "alchemist": {
        if (o === O.HERB || o === O.SHROOM) return out(forage(w, tx, ty, o, true), 0, 4);
        return "약초나 버섯에 써야 한다.";
      }
      case "guard": {
        if (!npc) return "체포할 사람에게 써야 한다.";
        const guilty = w.events.slice(-1500).some((ev) => ev && ev.actor === npc.id && ["theft", "caught", "revenge", "murder", "duel", "assault"].includes(ev.kind) && w.day - ev.day < 40);
        if (!guilty) { adjust(npc, p.id, -10); return heard(npc, "제가 뭘 했다고 이래요!", `죄 없는 ${jo(npc.name, "을/를")} 붙잡으려 했다.`, 5, 3); }
        npc.jail = Math.max(npc.jail, 5); p.fame += 2;
        e.tally = e.tally || {}; e.tally.arrest = (e.tally.arrest || 0) + 1;
        w.record("report", `경비병 ${jo(p.name, "이/가")} ${jo(npc.name, "을/를")} 체포했다`, { actor: p.id, target: npc.id, town: p.town, imp: 4, sent: -8, wr: 0.5 });
        if (root.Story) root.Story.onArrest(w, npc);
        return out(`${jo(npc.name, "을/를")} 체포했다.`, 20, 8);
      }
      case "mage": return castSpell(w, tx, ty, npc, f, o);
      case "adventurer": e.trackUntil = absMin(w) + 180; return out("짐승의 흔적을 추적하기 시작했다. 한동안 지도에 짐승이 표시된다.", 10, 5);
      case "blacksmith":
        if (npc) {
          if (!((npc.toolWear || 0) >= 1)) return heard(npc, "제 도구는 아직 멀쩡해요.");
          const v = Math.round(A.fixAsk(p)), r = A.payOrCredit(w, p, npc, v); if (r === "refuse") return heard(npc, `금화 ${v}닢은 지금 없어요. 다음에 부탁할게요.`);
          npc.toolWear = 0; adjust(npc, p.id, 6); return out(`${npc.name}의 도구를 고쳐 주${r === "paid" ? `고 금화 ${v}닢을 받았다` : r === "credit" ? `었다. 금화 ${v}닢은 외상이다` : "었다. 값은 받지 않았다"}.`, 30, 8);
        }
        e.sharp = true; return out("내 무기를 날카롭게 갈았다.", 30, 6);
      case "baker":
        if (!take(w, "wheat", 2)) return "밀 2개가 필요하다.";
        give(w, "bread", 3, "직접 굽기", ""); made(w, "bread", 3); return out("고소한 빵 3개를 구웠다.", 40, 6);
      default: {
        const sk = JOBS[p.job] && JOBS[p.job].skill;
        if (sk && sk.use) return sk.use({ w, p, npc, tile: [tx, ty], farm: f, obj: o, inv: e.inv, ITEMS, adjust, has: (id, n) => has(w, id, n), take: (id, n) => take(w, id, n), give: (id, n) => give(w, id, n, SKILL[p.job].name, ""), out });
        p.energy = Math.min(100, p.energy + 8); return out("숨을 고르고 마음을 다잡았다.", 10, 0);
      }
      case "merchant": {
        if (!npc) return "물건을 팔 사람에게 써야 한다.";
        const sellable = Object.keys(e.inv).filter((id) => ITEMS[id].sell && !ITEMS[id].tool);
        if (!sellable.length) return "팔 물건이 없다.";
        let total = 0;
        for (const id of sellable) { const n = e.inv[id], v = Math.round(ITEMS[id].sell * 1.3) * n; if (npc.gold < v) continue; npc.gold -= v; total += v; take(w, id, n); }
        if (!total) return heard(npc, "사고 싶은데 지금은 돈이 없어요.");
        p.gold += total; adjust(npc, p.id, 2);
        return heard(npc, "고마워요. 잘 쓸게요.", `${npc.name}에게 물건을 팔아 금화 ${total}닢을 벌었다.`, 20, 4);
      }
    }
    return null;
  }

  /** 한 판의 형편 (docs/WORK_LOOP.md 3장): 날씨 · 철 · 밤 · 잔치 · 손님 주문이 미니게임 값과 장면 소품을 바꾼다.
   *  주사위가 아니라 세계의 형편이라 같은 때 같은 일은 같은 형편이다 (돌발만 sims.js가 몇 판에 한 번 정한다) */
  /* 일의 고리 2단계: 일터 설비 (WORK_LOOP 5장). 제 직업 자리를 빌린 사람만 들이고, 설비는 그 자리(a.gear)에 붙는다.
   *  fx: gauge·timing 칸 넓이, rhythm 판정 폭, measure 차오르는 빠르기, lens 돋보기 크기, lamp 밤에도 환하게, wear 연장이 닳는 빠르기 */
  /* how: 손으로 만드는 차례 (making.js) */
  const GEAR = {
    bellows: { name: "풀무", job: "blacksmith", maker: "blacksmith", needs: { iron_bar: 1, hide: 2 }, how: "roast.iron:1 tap.iron:3 weave.hide:4", price: 120, fx: { timing: 1.3 }, hint: "담금질 판정 범위가 넓어진다" },
    hammer_good: { name: "좋은 망치", job: "blacksmith", maker: "blacksmith", needs: { iron_bar: 2, wood: 1 }, how: "roast.iron:1 tap.iron:4 line:3 bind:2", price: 90, fx: { rhythm: 1.3 }, hint: "망치질 판정 범위가 넓어진다" },
    whetstone: { name: "숫돌", job: "blacksmith", maker: "builder", needs: { stone: 4 }, how: "tap.stone:4 line.stone:3", price: 60, fx: { wear: 0.5, sharpen: true }, hint: "도구를 만들 때 날 세우기 단계가 추가되고, 내 도구가 덜 무뎌진다" },
    oven: { name: "큰 화덕", job: "baker", maker: "builder", needs: { stone: 6, wood: 2 }, how: "tap.stone:6 line.stone:3", price: 150, fx: { timing: 1.3 }, hint: "빵을 꺼내는 판정 범위가 넓어진다" },
    rolling: { name: "밀대", job: "baker", maker: "builder", needs: { wood: 2 }, how: "line:3 line:3", price: 60, fx: { rhythm: 1.3 }, hint: "반죽 판정 범위가 넓어진다" },
    pot: { name: "큰 솥", job: "cook", maker: "blacksmith", needs: { iron_bar: 2 }, how: "roast.iron:1 tap.iron:4 roast.iron:1 tap.iron:4", price: 110, fx: { gauge: 1.3 }, hint: "불 세기 판정 범위가 넓어진다" },
    ladle: { name: "계량 국자", job: "cook", maker: "blacksmith", needs: { iron_bar: 1 }, how: "roast.iron:1 tap.iron:5", price: 60, fx: { measure: 0.8 }, hint: "간 맞추기 게이지가 천천히 찬다" },
    lens: { name: "놋쇠 돋보기", job: "doctor", maker: "blacksmith", needs: { iron_bar: 1 }, how: "roast.iron:1 tap.iron:3 line.iron:3", price: 90, fx: { lens: 1.5 }, hint: "아픈 곳을 짚기 쉬워진다" },
    plow: { name: "쟁기", job: "farmer", maker: "blacksmith", needs: { iron_bar: 2, wood: 2 }, how: "roast.iron:1 tap.iron:5 line:3 tap:3", price: 140, fx: { plow: true }, hint: "한 번에 두 고랑을 간다" },
    compost: { name: "퇴비 더미", job: "farmer", maker: "farmer", needs: { wood: 3, fiber: 4 }, how: "line:3 tap:4", price: 50, fx: { compost: true }, hint: "심은 작물이 하루 빨리 자란다" },
    lamp: { name: "등잔", job: "doctor", maker: "blacksmith", needs: { iron_bar: 1 }, how: "roast.iron:1 tap.iron:4 line.iron:3", price: 70, fx: { lamp: true, gauge: 1.15 }, hint: "밤에도 밝다" },
    censer: { name: "향로", job: "priest", maker: "blacksmith", needs: { iron_bar: 1 }, how: "roast.iron:1 tap.iron:4 line.iron:3", price: 70, fx: { gauge: 1.3 }, hint: "촛불이 덜 흔들린다" },
    candles: { name: "큰 촛대", job: "priest", maker: "blacksmith", needs: { iron_bar: 2 }, how: "roast.iron:1 tap.iron:4 roast.iron:1 tap.iron:3", price: 100, fx: { bless: true }, hint: "축복 효과가 커진다: 찾아온 사람이 더 많이 회복하고 더 고마워한다" },
    /* 통역 · 서기: 낱말 옮기기(match)를 쓰는 일이면 어느 직업이든 (새로 생긴 말 분야 직업). 사전은 제 손으로 엮는다 */
    dict: { name: "사전", mg: "match", maker: "self", needs: { hide: 1, fiber: 3 }, how: "line.hide:3 weave:4", price: 60, fx: { match: 1.4 }, hint: "낱말을 옮기는 제한 시간이 늘어난다" },
    brush: { name: "좋은 붓", mg: "match", maker: "builder", needs: { wood: 1, hide: 1 }, how: "line:3 bind.hide:3", price: 70, fx: { finish: 0.08 }, hint: "글씨가 깔끔해져 완성도가 오른다" },
  };
  /** 숫돌이 있으면 연장을 만드는 일 끝에 '날 세우기'(갈기)가 붙는다. 잘 갈면 완성도가 오른다 */
  const SHARPEN = { do: "craft", name: "날 세우기", mg: "grind", p: { n: 12, secs: 5 }, w: 1.5 };
  function withGear(w, wk) {
    const p = w.player;
    if (!wk || !wk.steps || wk.job !== p.job || !(gearFx(w, p, wk) || {}).sharpen || wk.steps.some((s) => s.name === SHARPEN.name)) return wk;
    if (!Object.keys(wk.gives || {}).some((id) => ITEMS[id] && ITEMS[id].tool)) return wk;
    return { ...wk, steps: [...wk.steps, SHARPEN] };
  }
  const gearsFor = (job) => Object.keys(GEAR).filter((id) => GEAR[id].job ? GEAR[id].job === job : A.worksOf(job).some((x) => (x.steps || []).some((s) => s.mg === GEAR[id].mg)));
  const selfMade = (gd, job) => gd.maker === job || gd.maker === "self";
  /** 내 일터: 지금 마을에서 빌린 제 직업 자리 */
  function myPlace(w, n = w.player) { const L = A.leaseOf(w, n); return L && L.town === n.town && L.kind === A.ownKind(n.job) ? L : null; }
  /** 이 일에 닿는 설비 효과 (제 직업 일을 제 일터에서 할 때만) */
  function gearFx(w, n, wk) {
    const L = myPlace(w, n); if (!L || !(L.gear || []).length || !wk || (wk.job && wk.job !== n.job)) return null;
    const fx = { ids: L.gear.slice() }; for (const id of L.gear) if (GEAR[id]) Object.assign(fx, GEAR[id].fx); return fx;
  }
  /** 플레이어 연장: 손일(craft 단계가 있는 일)을 마칠 때마다 닳는다. TOOL_LIFE번이면 무디다 */
  const toolDull = (w) => (ext(w).wear || 0) >= A.TOOL_LIFE;
  const handWork = (wk) => !!wk && (wk.steps || []).some((s) => s.do === "craft");
  /** 이 마을에서 그 직업으로 일하는 주민 (설비를 맞추고 연장을 벼려 줄 사람) */
  /** 그 일터 건물 안에서 지금 일하는 장인. 지도에 걸어 다니는 모습이 있으면 그 건물 안에 있어야 한다 */
  function makerAt(w, pl, job) {
    return w.residents(pl.town, true).find((x) => {
      if (x.job !== job || x.controller === "player" || !A.isAdult(x) || x.trip || x.away || x.jail || !workingNow(w, x)) return false;
      const k = walkers.get(x.id); return !k || (k.inside && k.bd === pl.b);
    });
  }
  const makerIn = (w, tid, job) => w.residents(tid, true).find((x) => x.job === job && x.controller !== "player" && A.isAdult(x) && !x.trip && !x.away && !x.jail);
  /** 맞춘 설비: 날이 차면 내 일터에 들어온다 (자리가 그 마을에 없으면 기다린다) */
  function gearArrive(w) {
    if (!w.player) return;   // 첫 장면 전(아직 플레이어가 없을 때)
    const e = ext(w), L = A.leaseOf(w, w.player), got = [];
    for (const o of (e.gearOrders || []).slice()) {
      if (w.day < o.due || !L || L.town !== o.town) continue;
      const g = gearPut(w, L, o.id, w.npcs[o.maker]);
      e.gearOrders.splice(e.gearOrders.indexOf(o), 1); got.push((g.at >= 0.7 ? g.name + " " : "") + GEAR[o.id].name);
    }
    if (got.length) log(w, `주문한 ${jo(got.join(", "), "이/가")} 일터에 설치됐다.`);
  }
  /* 주민의 설비 주문 (일의 고리 2단계): 돈이 모인 세입자가 제 일터에 설비를 들인다.
   *  만들 사람이 플레이어면 대화창으로 묻고(ext.gearAsk), 맡으면 닷새 안에 만들어 준다(ext.gearJobs). 아니면 마을의 다른 장인에게 */
  const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
  /* 일의 고리 3단계: 만든 사람의 이름 (WORK_LOOP 6장). 설비마다 만든 사람과 솜씨(L.gearBy[gid] = { by, q })를 적는다.
   *  솜씨는 만든 사람의 직업 솜씨 단계로 정해진다. 좋은 것은 쓰는 사람이 기억해 이야기하고, 걸작은 이름(명성)을 올린다 */
  function gearGrade(w, mk) {
    const t = (mk && (A.JOBS[mk.job] || {}).teaches) || [], lv = t.length ? Math.max(...t.map((k) => A.skillLv(mk, k))) : 1;
    return mk ? A.gradeOf(Math.min(0.99, 0.25 + 0.15 * lv + w.rng.next() * 0.2)) : A.GRADES[1];
  }
  function gearPut(w, L, gid, mk, gr) {
    const g = gr || gearGrade(w, mk); L.gear = L.gear || []; if (!L.gear.includes(gid)) L.gear.push(gid);
    if (mk) (L.gearBy = L.gearBy || {})[gid] = { by: mk.id, q: g.id };
    if (mk && g.id === "master") mk.fame = (mk.fame || 0) + 1;
    if (L.kind === "plot") rebuildMap(w);   // 밭 설비는 지도에 보인다
    return g;
  }
  /** 이름난 장인에게 주문이 몰린다: 마을에서 그 직업 가운데 명성이 가장 높은 사람 */
  const rivalOf = (w, n, job) => w.residents(n.town, true).filter((x) => x.job === job && x !== n && x.controller !== "player" && A.isAdult(x) && !x.trip && !x.away && !x.jail).sort((a, b) => (b.fame || 0) - (a.fame || 0))[0];
  /** 내가 만든 좋은 · 걸작 설비가 세상에 몇 개 쓰이나 (이름이 값으로 돌아온다) */
  const namedGear = (w, id) => Object.values(w.assets || {}).reduce((s, a) => s + Object.values(a.gearBy || {}).filter((x) => x.by === id && (x.q === "good" || x.q === "master")).length, 0);
  function gearBought(w, n, gid, mk, price, grade) {
    const L = A.leaseOf(w, n); if (!L) return null;
    n.gold -= price; if (mk === w.player) mk.gold += price; else A.gotPaid(w, mk, price);
    const g = gearPut(w, L, gid, mk, A.GRADES.find((x) => x.id === grade)), good = g.at >= 0.7, gn = GEAR[gid].name;
    if (good) adjust(n, mk.id, g.id === "master" ? 6 : 3);
    w.record("gear", `${jo(n.name, "이/가")} ${mk.name}에게 주문한 ${jo((good ? g.name + " " : "") + gn, "을/를")} 일터에 설치했다`, { actor: n.id, town: n.town, imp: good ? 2 : 1, wr: good ? 0.3 : 0.25, data: { gear: gid, maker: mk.id, q: g.id, name: gn, mk: mk.name, mine: mk === w.player } });
    return g;
  }
  function gearDay(w) {
    const p = w.player, e = ext(w);
    for (const j of (e.gearJobs || []).slice()) if (w.day > j.due) {
      const n = w.npcs[j.for]; e.gearJobs.splice(e.gearJobs.indexOf(j), 1); if (e.half) delete e.half[`gear:${j.gid}:${j.for}`];
      if (n && n.alive) { adjust(n, p.id, -8); log(w, `${jo(n.name, "이/가")} ${jo(GEAR[j.gid].name, "을/를")} 기다리다 지쳐 주문을 취소했다.`); }
    }
    for (const n of w.alive()) {
      if (n.controller === "player" || !A.isAdult(n) || n.trip || n.away) continue;
      const L = myPlace(w, n); if (!L) continue;
      const gid = gearsFor(n.job).find((g) => !(L.gear || []).includes(g)), gd = gid && GEAR[gid];
      if (!gd || (n.gold || 0) < gd.price * 2.5 || w.rng.next() > 0.04) continue;
      if ((e.gearJobs || []).some((j) => j.for === n.id)) continue;
      if (gd.maker === "self") { n.gold -= Math.round(gd.price * 0.4); gearPut(w, L, gid, n); continue; }   // 제 손으로 (재료값만)
      const mine = p && p.alive && p.job === gd.maker && (p.home === n.town || p.town === n.town) && A.opinion(n, p.id) > -20, mk = rivalOf(w, n, gd.maker);
      if (mine && !e.gearAsk && (!mk || w.rng.next() < 0.5 + A.opinion(n, p.id) / 200 + clamp(((p.fame || 0) - (mk.fame || 0)) / 40, -0.3, 0.3))) { e.gearAsk = { from: n.id, gid, day: w.day, round: 0 }; continue; }
      if (mk) gearBought(w, n, gid, mk, Math.min(gd.price, n.gold));
    }
  }
  /** 주문한 사람이 마음속에 둔 값의 끝: 형편(금화) · 사이 · 이름 · 마을에 다른 장인이 있나 */
  function dealTop(w, n, gid) {
    const gd = GEAR[gid], p = w.player, op = A.opinion(n, p.id), rival = !!rivalOf(w, n, gd.maker);
    return Math.round(Math.min(n.gold * 0.7, gd.price * (1 + clamp(op, -40, 60) / 200) * (rival ? 1 : 1.2) * (1 + Math.min(0.4, namedGear(w, p.id) * 0.08)) + (p.fame || 0) * 0.3));
  }
  /** 대화창을 열 차례인 주문: 주문한 사람이 있는 마을에서, 낮에 */
  function gearAskNow(w) {
    const e = ext(w), a = e.gearAsk, p = w.player; if (!a) return null;
    const n = w.npcs[a.from];
    if (!n || !n.alive || w.day > a.day + 2) { e.gearAsk = null; return null; }
    if (p.town !== n.town || p.asleep || hour(w) < 8 || hour(w) > 20) return null;
    const gd = GEAR[a.gid]; a.ask = a.ask || round5(Math.min(gd.price, dealTop(w, n, a.gid)) * 0.9);
    return { from: a.from, gid: a.gid, ask: a.ask, price: gd.price, say: `${gd.name} 하나 맞추고 싶어요. 금화 ${a.ask}닢이면 될까요?` };
  }
  /** 주문에 답하기: yes(부른 값에) · offer(값을 불러 흥정, 두 번까지) · counter(되부른 값에) · no(거절, 다른 장인에게 간다) */
  function gearAnswer(w, kind, v) {
    const e = ext(w), a = e.gearAsk, p = w.player; if (!a) return { text: "" };
    const n = w.npcs[a.from], gd = GEAR[a.gid], jn = A.JOBS[gd.maker].name;
    const take = (price, say) => {
      (e.gearJobs = e.gearJobs || []).push({ for: n.id, gid: a.gid, price, due: w.day + 5 }); e.gearAsk = null; adjust(n, p.id, 2);
      return { text: `${say} ${n.name}의 ${jo(gd.name, "을/를")} 금화 ${price}닢에 맡았다. 닷새 안에 일터에서 만들어 주자.` };
    };
    const leave = (say, hurt) => {
      e.gearAsk = null; adjust(n, p.id, -hurt); const mk = rivalOf(w, n, gd.maker);
      if (mk && n.gold >= gd.price) gearBought(w, n, a.gid, mk, gd.price);
      return { text: `${say}${mk ? ` ${jo(n.name, "은/는")} ${jn} ${mk.name}에게 가 보겠다고 했다.` : ""}` };
    };
    if (kind === "yes") return take(a.ask, "“고마워요.”");
    if (kind === "counter") return take(a.counter, "“좋아요, 그렇게 해요.”");
    if (kind === "no") return leave("“그럼 할 수 없죠.”", 1);
    const top = dealTop(w, n, a.gid); a.round++;
    if (v <= top) return take(v, v > a.ask ? "“음… 실력을 믿고 그 가격에 할게요.”" : "“그럼 더 좋죠.”");
    if (v <= top * 1.3 && a.round < 2) { a.counter = round5(Math.max(a.ask, (a.ask + top) / 2)); return { counter: a.counter, text: `“${v}닢은 좀 비싸요. ${a.counter}닢이면 어때요?”` }; }
    return leave(`“${v}닢이라니, 너무하네요.”`, 4);
  }
  const needText = (needs) => Object.entries(needs).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(", ");
  /* 재료 성질: 가방에 같은 갈래의 품종 재료(푸른 쇠 · 참나무)가 넉넉하면 그것을 쓴다 */
  /* 요리 섞기 (docs/WORK_LOOP.md 7-4): 솥 옆 선반에 놓이는 재료. 요리법 재료 + 가방에 있는 먹을거리 */
  const MIX_RAW = ["meat", "turnip", "potato", "milk", "egg", "cheese", "mushroom", "herb", "berry", "apple", "strawberry", "pumpkin", "wheat", "salt", "spice"];
  const mixBase = (id) => (A.MATS[id] ? A.MATS[id].base : id);
  function mixShelf(w, wk) {
    if (!wk || !wk.mix) return null;
    const e = ext(w), nd = e.ws && e.ws.wid === wk.id && e.ws.took ? e.ws.took : matNeeds(w, wk), nb = Object.keys(nd).map(mixBase);
    const out = Object.entries(nd).map(([id, n]) => ({ id, n, need: true }));
    for (const [id, n] of Object.entries(e.inv)) if (n > 0 && ITEMS[id] && MIX_RAW.includes(mixBase(id)) && !nb.includes(mixBase(id))) out.push({ id, n: Math.min(n, 3) });
    return out;
  }
  /* 솥에 넣은 것 하나: "id"(끓기 전) 또는 { id, late }(끓을 때) */
  const addOf = (a) => (typeof a === "string" ? { id: a, late: false } : a);
  /** 더 넣은 것(요리법 밖의 재료)과 넣은 때 → { out, key }. 다 끓을 때 넣었으면 late. 없는 짝은 멀건 국 */
  function mixPick(wk, added) {
    const nb = Object.keys(wk.needs || {}), ex = (added || []).map(addOf).filter((a) => ITEMS[a.id] && !nb.includes(mixBase(a.id)));
    if (!wk.mix || !ex.length) return null;
    const bases = [...new Set(ex.map((a) => mixBase(a.id)))].sort().join("+"), late = ex.every((a) => a.late), v = wk.mix[bases];
    const out = !v ? "thin_soup" : typeof v === "string" ? v : v[late ? "late" : "early"] || "thin_soup";
    return { out, key: bases + (v && typeof v !== "string" ? (late ? "|late" : "|early") : ""), ids: ex.map((a) => a.id) };
  }
  const mixOut = (wk, added) => (mixPick(wk, added) || {}).out || null;
  /** 솥에서 나오는 음식인가 (도감에서 이름을 고쳐 지을 수 있는 것) */
  const mixDish = (id) => A.CONTENT.works.some((x) => x.mix && Object.values(x.mix).some((v) => v === id || (v && typeof v === "object" && Object.values(v).includes(id))));
  /** 내가 지은 음식 이름(ext.dishName)을 아이템 이름에 입힌다. 세계를 바꾸면 원래 이름으로 */
  function applyDishNames(w) {
    const nm = (ext(w).dishName || {});
    for (const [id, it] of Object.entries(ITEMS)) { if (it.name0 !== undefined) it.name = it.name0; if (nm[id]) { if (it.name0 === undefined) it.name0 = it.name; it.name = nm[id]; } }
  }
  function nameDish(w, id, name) {
    const t = String(name || "").replace(/\s+/g, " ").trim().slice(0, 12); if (!mixDish(id) || !ITEMS[id] || !(ext(w).codex || {})[id]) return false;
    const e = ext(w); e.dishName = e.dishName || {}; if (t) e.dishName[id] = t; else delete e.dishName[id]; applyDishNames(w); return true;
  }
  /** 솥 장면의 국물 빛 (그르친 것은 김이 탁하다) */
  const mixLook = (wk, added) => { const o = mixOut(wk, added); return o ? { col: (ITEMS[o].art || [])[1] || "#b8b0a0", bad: !!ITEMS[o].flop } : null; };
  function matNeeds(w, wk) { const e = ext(w), out = {}; for (const [id, n] of Object.entries(wk.needs || {})) { const v = A.matsOf(id, wk.job).find((m) => (e.inv[m] || 0) >= n); out[v || id] = n; } return out; }
  function workCond(w, p, wk) {
    const e = ext(w), mat = A.matIn(e.ws && e.ws.wid === wk.id ? e.ws.took : matNeeds(w, wk));
    const k = w.weather && w.weather.kind, out = Object.keys(wk.gives || {})[0];
    const order = out ? ext(w).missions.find((m) => !m.done && m.order && m.item === out) : null;
    return { cold: w.season === "겨울" || k === "눈", snow: k === "눈", rain: k === "비" || k === "폭풍", night: isNight(w) && !(gearFx(w, p, wk) || {}).lamp,
      feast: !!(w.festivalToday || {})[p.town], order: order ? { who: (w.npcs[order.from] || {}).name || "" } : null,
      gear: gearFx(w, p, wk), dull: handWork(wk) && toolDull(w), matFx: mat ? A.MATS[mat].fx : null };
  }
  /* 일터의 작은 일: 같은 일을 되풀이해도 가끔 다른 일이 끼어든다. 열에 셋쯤, 같은 종류가 연달아 나오지 않게.
   *  구경꾼의 칭찬과 팁 · 손님의 주문(만든 물건을 갖다주면 시장보다 후하게) · 손이 잘 풀리는 날(솜씨) · 연장 말썽(20분 늦음) · 옆자리의 소문 */
  /** 지금 곁에 있는 사람인가 (같은 건물 안이거나, 밖에서 열 칸 안) */
  const besideMe = (w, n) => { const k = walkers.get(n.id), bd = insideBuilding(w); return !!k && !k.road && !!w.ppos && (bd ? k.inside && k.bd === bd.id : !k.inside && dist(k.x, k.y, w.ppos.x, w.ppos.y) < 10); };
  const WORK_EVENTS = {
    tip(w, wk, town, g) {
      if (g && g.id === "rough") return null; // 서툰 솜씨에 칭찬은 없다
      const p = w.player, n = pick(w, w.residents(town.id, true).filter((x) => x.controller !== "player" && A.isAdult(x) && !x.trip && !x.away && A.opinion(x, p.id) >= 0 && x.gold >= 3 && besideMe(w, x))); if (!n) return null;
      n.gold -= 2; adjust(n, p.id, 3); root.Story.handTo(w, 2, { from: n.id, why: "tip", now: true });   /* 다가와서 건넨다 */
      return `${jo(n.name, "이/가")} 곁에서 한참 구경했다.`;
    },
    order(w, wk, town) {
      const p = w.player, e = ext(w), out = Object.keys(wk.gives || {}).find((id) => ITEMS[id] && ITEMS[id].sell); if (!out || !root.Story) return null;
      if (e.missions.some((m) => !m.done && m.order) || (e.threads || []).some((t) => t.kind === "order")) return null;
      const n = pick(w, w.residents(town.id, true).filter((x) => x.controller !== "player" && A.isAdult(x) && !x.trip && !x.away && x.job !== p.job && besideMe(w, x))); if (!n) return null;
      const reward = Math.max(6, Math.round(ITEMS[out].sell * 2));
      root.Story.today(w, "order", n.id, { item: out, reward });   /* 다가와서 묻는다. 맡을지는 내가 정한다 */
      return `${jo(n.name, "이/가")} 곁에서 한참 구경했다.`;
    },
    knack(w, wk) {
      const p = w.player, sk = wk.skill || ((JOBS[p.job] || {}).teaches || [])[0]; if (!sk) return null;
      A.addXp(p, sk, 4); return "일이 잘 풀리는 날이었다. 숙련도가 조금 올랐다.";
    },
    gossip(w, wk, town) {
      const p = w.player, n = pick(w, w.residents(town.id, true).filter((x) => x.controller !== "player" && A.isAdult(x) && x.job === p.job && !x.trip && !x.away && besideMe(w, x))); if (!n) return null;
      const news = n.mem.filter((m) => !p.known.has(m.e) && w.events[m.e] && w.events[m.e].imp >= 3); if (!news.length) return null; // 들을 만한 일만
      const ev = w.events[maxBy(news, (m) => w.events[m.e].imp * A.memS(w, m)).e]; w.remember(p, ev, false, n.id); adjust(n, p.id, 1);
      G.say(n.id, root.Story.speak(w, n, ev.text), 6); return `${jo(n.name, "이/가")} 옆에서 이야기를 들려주었다.`;
    },
  };
  const pick = (w, a) => (a.length ? w.rng.choice(a) : null);
  function workEvent(w, wk, town, g) {
    const e = ext(w), recent = Array.isArray(e.workEvs) ? e.workEvs : [];
    if (!town || w.rng.next() > 0.3) return { text: "" };
    const kinds = Object.keys(WORK_EVENTS).filter((k) => !recent.includes(k)); // 최근 두 번 안에 나온 것은 쉰다
    for (const k of w.rng.shuffle ? w.rng.shuffle(kinds) : kinds.sort(() => w.rng.next() - 0.5)) {
      const r = WORK_EVENTS[k](w, wk, town, g); if (!r) continue;
      e.workEvs = [...recent, k].slice(-2); return { text: " " + r, kind: k };
    }
    e.workEvs = [...recent, ""].slice(-2);   /* 나올 것이 없었던 것도 한 번으로 친다: 혼자 일하는 사람에게도 잘 풀리는 날은 또 온다 */
    return { text: "" };
  }
  /* 플레이어가 남의 일손일 때 (지시서 016): 그 일터 마을에서 그 직업 일을 하면 playerWage 대신 품삯을 받는다.
   *  품삯은 하루 한 번, 일을 마쳤다고 주인에게 말하면 주인 금화에서 받는다(wagePaid). 주인이 사흘 못 주면 끝난다. 일손이 아니거나 다른 곳 · 다른 일이면 null */
  function handPay(w, town, g) {
    const p = w.player, h = A.hireOfHand(w, p.id); if (!h) return null;
    const a = w.assets[h.asset], boss = w.npcs[h.boss];
    if (!a || !boss || !town || a.town !== town.id || p.job !== boss.job) return null;
    const where = `${boss.name}네 ${A.LEASE_NAME[a.kind]}`;
    if (h.paid === w.day) return { boss, text: `${where}에서 일했다.` };
    const pay = Math.max(1, Math.round(h.wage * (g ? { rough: 0.7, plain: 1, good: 1.1, master: 1.2 }[g.id] : 1)));   /* 만드는 일은 솜씨만큼 */
    h.paid = w.day; root.Story.owe(w, { from: boss.id, what: "오늘 일", reward: pay, wage: true, me: "오늘 일 끝냈어요.", see: g && !g.at ? "수고했어요. 다음엔 조금 더 꼼꼼히 부탁해요." : pay > h.wage ? "솜씨가 좋네요. 조금 더 넣었어요." : "수고했어요." });
    return { boss, text: `${where}에서 일했다. 보수는 ${boss.name}에게 받는다.` };
  }
  /** 일을 마쳤다는 말을 듣고 주인이 하루 보수를 준다 */
  function wagePaid(w, boss, m) {
    const h = A.hireOfHand(w, w.player.id), mine = h && h.boss === boss.id; if ((boss.gold || 0) >= m.reward) { boss.gold -= m.reward; A.gotPaid(w, w.player, m.reward, true); if (mine) h.behind = 0; return { v: m.reward, tail: "" }; }
    if (mine && (h.behind = (h.behind || 0) + 1) >= 3) { A.unhire(w, h, "보수가 밀려"); return { v: 0, tail: "미안해요. 더는 보수를 줄 수가 없어요. 다른 일을 찾아봐요." }; }
    return { v: 0, tail: "미안해요. 오늘은 보수를 못 주겠어요." };
  }
  /** 아침: 일손 · 주인인 플레이어에게 알린다 (지시서 016) */
  /* 027 내 가게: 빌린(가진) 노점 · 공방이 있는 마을이면 물건을 내놓고 값을 부른다. ext.myShop[마을] = { kind, items: { id: { n, price } } } */
  function myShopHere(w, town) {
    const p = w.player, L = p && A.leaseOf(w, p); if (!L || L.town !== town || !["stall", "workshop"].includes(L.kind)) return null;
    const e = ext(w); e.myShop = e.myShop || {}; const ms = (e.myShop[town] = e.myShop[town] || { items: {} }); ms.kind = L.kind; return ms;
  }
  /** 아침: 지난날 내 가게에 들른 주민 손님. 낼 마음(willPay, 없으면 그 마을 값) 아래면 하나씩 산다. 먹을 것이 아니면 그날 쓸 돈 안에서 (021 · 025 규칙) */
  function myShopDay(w) {
    const p = w.player, e = ext(w); if (!p || !e.myShop) return 0;
    let got = 0, k = 0;
    for (const [town, ms] of Object.entries(e.myShop)) {
      const t = w.towns[town]; if (!t || !myShopHere(w, town)) continue;
      const ppl = w.residents(town, true).filter((m) => m.controller !== "player");
      for (const [id, g] of Object.entries(ms.items)) {
        for (const m of ppl) {
          if (!(g.n > 0)) break;
          if (w.rng.next() > 0.15) continue;   // 그날 들른 손님
          const will = (m.willPay && m.willPay[id]) ?? A.stockPrice(w, t, id), it = ITEMS[id] || {};
          if (g.price > will || (m.gold || 0) < g.price || (!it.food && A.spareOf(w, m) < g.price)) continue;
          m.gold -= g.price; A.gotPaid(w, p, g.price); g.n--; got += g.price; k++;
        }
        if (!(g.n > 0)) delete ms.items[id];
      }
    }
    if (k) log(w, `내 가게에서 물건 ${k}개가 팔려 금화 ${got}닢이 돈궤에 모였다.`);
    return k;
  }
  /** 받을 돈이 모이는 곳: 길드에 맡겨 둔 것(p.box), 일터 돈궤(p.till)와 일꾼이 거둔 곡식(p.barn) */
  const r1 = (v) => Math.round((v || 0) * 10) / 10;
  const boxAt = (w, town) => { const L = Object.entries((w.player.box || {})[town] || {}).map(([k, v]) => [k, r1(v)]).filter(([, v]) => v > 0); return { list: L, sum: r1(L.reduce((s, [, v]) => s + v, 0)) }; };
  const tillAt = (w, town) => { const p = w.player; return { gold: r1((p.till || {})[town]), grain: Math.floor((p.barn || {})[town] || 0) }; };
  function tillPlaces(w, town) {
    const p = w.player, L = A.leaseOf(w, p), K = [L && L.town === town ? (L.kind === "plot" ? "fields" : "market") : null, (JOBS[p.job] || {}).workplace].filter((k) => k && placeOf(town, k)); return K.length ? K : ["guild"];
  }
  function takeBox(w, town) { const p = w.player, B = boxAt(w, town); for (const v of Object.values((p.box || {})[town] || {})) p.gold += v; if (p.box) delete p.box[town]; clink(); return `${B.list.map(([k, v]) => `${k} ${v}닢`).join(", ")}을 받았다.`; }
  function takeTill(w, town) {
    const p = w.player, T = tillAt(w, town); if (T.gold > 0) { p.gold += p.till[town]; delete p.till[town]; clink(); } if (T.grain > 0) { p.barn[town] -= T.grain; give(w, "wheat", T.grain, "내 일터", w.towns[town].name); }
    return `${[T.gold > 0 ? `금화 ${T.gold}닢` : "", T.grain > 0 ? `밀 ${T.grain}개` : ""].filter(Boolean).map((t, i, a) => (i === a.length - 1 ? jo(t, "을/를") : t)).join(", ")} 챙겼다.`;
  }
  const clink = () => { if (root.Play && root.Play.onSound) root.Play.onSound("coins"); };
  function hireDawn(w) {
    const p = w.player; if (!p || !p.alive) return;
    myShopDay(w);
    { const e = ext(w), t = w.towns[p.town]; if (t) { e.askLog = e.askLog || {}; const o = e.askLog[p.town]; e.askLog[p.town] = { day: w.day, ask: Object.fromEntries(Object.keys(t.stock || {}).filter((id) => ITEMS[id] && STOCKED(id)).map((id) => [id, A.stockPrice(w, t, id)])), prev: o && o.day < w.day ? o.ask : (o && o.prev) || {} }; } }   // 수첩 '요즘 값'
    const mine = A.hiresOf(w, p.id);
    if (mine.length) {
      const got = mine.filter((h) => h.shareDay !== undefined && h.shareDay >= w.day - 1 && h.toldShare !== h.shareDay);
      if (got.length) { const sum = Math.round(got.reduce((a, h) => a + (h.share || 0), 0)); got.forEach((h) => (h.toldShare = h.shareDay)); if (sum > 0) log(w, `일꾼이 만든 물건이 팔려 금화 ${sum}닢이 돈궤에 모였다.`); }
      const gr = mine.filter((h) => h.grainDay !== undefined && h.grainDay >= w.day - 1 && h.toldGrain !== h.grainDay);
      if (gr.length) { const sum = Math.round(gr.reduce((a, h) => a + (h.grain || 0), 0) * 10) / 10; gr.forEach((h) => (h.toldGrain = h.grainDay)); if (sum > 0) log(w, `일꾼이 수확한 곡식 ${sum}말을 일터에 쌓아 두었다.`); }
      for (const h of mine) if (h.behind > 0 && h.toldBehind !== w.day) { h.toldBehind = w.day; const n = w.npcs[h.hand]; if (n) tells(w, n, `품삯을 ${h.behind}일째 못 받았어요. 사흘이면 그만둘게요.`, "warn", "mail:red"); }
    }
    { const U = A.unionOf(w, p); if (U && w.day % A.DPS === 0 && U.paidDay !== w.day) { U.paidDay = w.day;   // 019 조합 회비: 철이 바뀌는 아침에
      if ((p.gold || 0) >= U.dues) { p.gold -= U.dues; U.chest += U.dues; U.behind[p.id] = 0; log(w, `${U.name} 회비 ${U.dues}닢을 냈다.`); }
      else if ((U.behind[p.id] = (U.behind[p.id] || 0) + 1) >= 2) { A.leaveUnion(w, U, p.id); log(w, `회비를 두 계절 내지 못해 ${U.name}에서 탈퇴됐다.`, "warn"); }
      else log(w, `${U.name} 회비를 못 냈다.`, "warn"); } }
    const h = A.hireOfHand(w, p.id);
    if (h && !h.toldOut) {
      const a = w.assets[h.asset];
      if (a && w.day - h.since > 120 && (p.gold || 0) >= a.rent * 3 && A.freeLease(w, a.town, a.kind)) { h.toldOut = true; log(w, `이제 내 ${jo(A.LEASE_NAME[a.kind], "을/를")} 빌릴 수 있다. 길드에서 신청한다.`); }
    }
  }
  /* 조작 부품의 손(플레이어 조작 화면). sims.js가 Sims.register로 채운다. 엔진의 자동 모델(A.TOOL_AUTO)과 둘 다 있어야 쓸 수 있다 */
  const HANDS = {};
  function registerHand(id, impl) { HANDS[id] = impl; }
  const toolReady = (t) => !!(HANDS[t] && A.TOOL_AUTO[t]);
  const workReady = (wk) => !!wk.hand || (!!wk.steps && A.toolsOf(wk).every(toolReady));
  /** 플레이어가 이 직업을 가질 수 있는가: 준비된 업무가 하나는 있어야 한다 */
  const jobReady = (j) => A.worksOf(j.id).some(workReady);
  /** 공동 밭에서 일한 시간을 그 마을 밭 진행에 바로 보탠다 (농부가 아니어도 거들면 보태진다) */
  function addFieldWork(w, town, mins) {
    const f = town && town.field; if (!f) return;
    const h = (mins || 60) / 60;
    if (w.season === "봄" || w.season === "여름") f.planted = Math.min(45, (f.planted || 0) + h / 3);
    else if (w.season === "가을") f.harvested = Math.min(f.planted || 0, (f.harvested || 0) + h / 2.5);
  }
  /** 순찰·현장 돌기(wk.route): 마을 안 몇 곳을 직접 돈 뒤 마무리 조작으로 이어진다 */
  function startRound(w, pl, wk) {
    const e = ext(w);
    e.round = { wid: wk.id, job: wk.job, name: wk.name, town: pl.town, place: pl.kind, spots: roundSpots(w, pl, Math.max(1, wk.route || 3)), i: 0, night: hour(w) >= 19.5 || hour(w) < 5, ready: false };
    return e.round;
  }
  function stepRound(w) {
    const e = ext(w), r = e.round;
    if (!r || r.ready || !w.ppos) return false;
    const s = r.spots[r.i]; if (!s) { r.ready = true; return true; }
    if (Math.hypot(w.ppos.x - s.x, w.ppos.y - s.y) > 2.6) return false;
    r.i++;
    if (r.i >= r.spots.length) {
      r.ready = true;
      log(w, `${r.name} (${r.spots.length}/${r.spots.length}): ${s.label}까지 다 돌았다!`, "good", "think");
    } else {
      log(w, `${r.name} (${r.i}/${r.spots.length}): ${s.label} 이상 없음. 다음은 ${r.spots[r.i].label}.`, "good", "think");
    }
    return true;
  }
  function roundGoal(w) {
    const r = ext(w).round;
    if (!r || r.ready) return null;
    const s = r.spots[r.i];
    return s ? { x: s.x, y: s.y, label: `${r.name} ${r.i + 1}/${r.spots.length}: ${s.label}` } : null;
  }
  function takeReadyRound(w) {
    const e = ext(w), r = e.round;
    if (!r || !r.ready) return null;
    e.round = null;
    e.roundNight = !!r.night;
    const p = w.player;
    const tr = root.Story && root.Story.trialWork ? root.Story.trialWork(w) : null;
    const pl = placeOf(r.town, r.place) || MAP.places.find((q) => q.town === r.town && q.kind === r.place);
    const fv = pl && root.Story && root.Story.favorWorks ? root.Story.favorWorks(w, pl).map((x) => x.wk) : [];
    const wk = [...A.worksOf(p.job), ...(p.side ? A.worksOf(p.side) : []), ...(tr ? [tr] : []), ...fv].find((x) => x.id === r.wid)
      || A.worksOf(r.job).find((x) => x.id === r.wid);
    return wk && pl ? { wk, pl, night: !!r.night } : null;
  }
  // ================================================================ 일 단계: 세상 행동 (docs/WORK_STEPS.md)
  /* 업무 단계가 { do: 행동 } 꼴이면 플레이어는 세상에서 직접 한다. 단계마다 세상에서 할지(world), 대신 미니게임으로 할지(game) 정한다 (3-8):
   *  세상 행동이 여기 놓여 있고(WORLD_DO) · 그 장소가 이 마을에 있고 · 도구 물건이 게임에 있어야 world. 아니면 행동의 '대신' 미니게임.
   *  손맛(do: "craft")은 늘 미니게임이고 일터 앞에서 한다. 주민은 그대로 자동 점수(autoScores)로 일한다.
   *  도구: given은 시작할 때 건네고 끝나면 남은 것을 돌려받는다. own은 내 것, 없으면 일터가 빌려주고(끝나면 돌려받음), 빌릴 것도 없으면 맨손(품삯이 깎인다).
   *  진행은 ext(w).ws에 저장된다. 화면(ui)은 wsHere(누를 것)·wsGoal(길 안내)·wsTiles(금빛 칸)·wsTakeGame(미니게임 차례)만 본다 */
  const WORLD_DO = new Set(["till", "plant", "water", "weed", "feed", "reap", "gather", "carry", "deliver", "visit", "talk", "give"]);
  const FIELD_DO = new Set(["till", "plant", "water", "weed", "feed", "reap"]);
  const isStepWork = (wk) => !!(wk && (wk.hand || (wk.steps || []).some((s) => s.do)));
  /* 손으로 하는 일 (hand: true, docs/WORK_STEPS.md 8장): 단계표 대신 한 판이 지도 위에서 이어진다. 규칙과 그림은 handwork.js가 등록한다.
   * none(w, pl) 못 하는 까닭 · start(w, pl, ws) 여는 말 · spots(w, ws) 지금 할 수 있는 자리들(첫 자리로 길 안내) · tick(w, ws, dt) · leave(w, ws) 접을 때 · items · ground · over 그리기.
   * 자리: { x, y, h 단추 높이, r 닿는 거리, label, name 길 안내 글, stand 설 자리, npc · animal, hold 누르고 있으면 이어진다, run(hold) } */
  const HAND = {}, registerHandWork = (id, def) => { HAND[id] = def; };
  /** 도둑을 쫓거나 손님을 데리고 가는 중 */
  const onMyWay = (w) => { const ws = ext(w).ws, s = ws && ws.steps && ws.steps[ws.i]; return !!(ws && ws.h && ["run", "go", "fight"].includes(ws.h.st)) || !!(s && s.armed && w.ppos && ws.x !== undefined && dist(ws.x, ws.y, w.ppos.x, w.ppos.y) < 6); };   /* 일하는 자리에서 손을 놀리는 동안에도 */
  /** 이 일을 맡길 손님. 손으로 하는 단계가 손님을 직접 고르면(호위) 그 사람 */
  const clientFor = (w, pl, wk) => { const H = (wk.steps || []).map((s) => s.play && HAND["step:" + s.play]).find((h) => h && h.pick); return !wk.client ? null : H ? H.pick(w, pl.town) : A.workClient(w, w.player, wk); };
  const handNow = (w) => { const ws = w.player && ext(w).ws, s = ws && ws.steps[ws.i]; return !ws ? null : ws.hand ? HAND[ws.wid] || null : (s && s.play && s.armed && HAND[s.play]) || null; };   /* 여러 단계짜리 일도 손맛 차례에는 같은 길로 한다 (step:*) */
  const handAll = (w) => { const h = handNow(w); return h && w.ppos ? h.spots(w, ext(w).ws) : []; };   /* 건물 안에 있어도 다음 자리는 안다 (화살표 · 미션 창) */
  const handSpots = (w) => { const h = handNow(w); return h && w.ppos && (h.inside ? h.inside(w, ext(w).ws) : !insideBuilding(w)) ? handAll(w) : []; };
  /** 그 사람의 일을 바로 시작한다 (특기 '손보기'가 부른다). 할 일이 없으면 까닭 */
  function startFor(w, n, wid) { const wk = A.worksOf(w.player.job).find((x) => x.id === wid), pl = placeOf(n.town, wk.place); if (ext(w).ws) return "하던 일부터 끝내야 한다."; return startHand(w, { ...pl, who: n.id }, wk).text; }
  function startHand(w, pl, wk) {
    const h = HAND[wk.id], no = h.none && h.none(w, pl); if (no) return { text: `${no}.` };
    const ws = ext(w).ws = { wid: wk.id, job: wk.job, name: wk.name, town: pl.town, place: pl.kind, x: pl.x + 0.5, y: pl.y + 0.5, i: 0, steps: [{ i: 0, do: "hand", mode: "world", armed: true, name: wk.name, n: 0, got: 0 }], scores: [], hand: true, h: {}, day: w.day, t0: absMin(w) };
    return { text: ws.note = h.start(w, pl, ws), round: true };
  }
  /* 마친 자리(날라 둔 짐 · 쌓은 장작)는 그날 그대로 남아 있다. 이튿날 내가 멀리 있을 때 집 안으로 들어간다 */
  const handLeft = (w) => (ext(w).left || []).filter((q) => HAND[q.wid] && (q.day === w.day || (w.ppos && dist(q.x, q.y, w.ppos.x, w.ppos.y) < 18)));
  function handItems(V, b, w) { const h = handNow(w), out = h && h.items ? h.items(V, b, w, ext(w).ws) : []; for (const q of handLeft(w)) out.push(...HAND[q.wid].items(V, b, w, q)); for (const q of ext(w).placed || []) if (dist(q.x, q.y, w.ppos.x, w.ppos.y) < 26) out.push({ d: q.y, f: () => root.Play.drawPlaced(V, b, q) }); return out; }
  /** 사람을 그 칸으로 부른다: 이 일을 하는 동안 거기 와서 선다 (updateWalkers). 반환: 걷는 이, 다 왔으면 here */
  function beckon(w, id, x, y, dir, sp) { const k = walkers.get(id); if (!k) return null; if (!k.come || k.come.x !== x || k.come.y !== y) k.come = { x, y, ws: ext(w).ws }; k.come.dir = dir; k.come.sp = sp; k.here = !k.inside && dist(k.x, k.y, x + 0.5, y + 0.5) < 0.3; return k; }
  /** 값을 치른 손님에게 건넨다 (옷). story.js reportTalk */
  const handGiven = (w, m) => { const h = HAND[m.wid]; if (h && h.given) h.given(w, m.h); };
  /** 손님이 본 지금 상태. src 하고 있는 일(ws)이나 보고할 일(미션) */
  const handCheck = (w, src) => HAND[src.wid].check(w, src.h);
  /** 여기까지만 하고 접는다: 한 만큼은 남고, 손도 안 댔으면 그만둔 것이다 */
  function handStop(w) { const ws = ext(w).ws, h = HAND[ws.wid], part = h.check(w, ws.h).part, q = root.Play && (root.Play.now || root.Play.load); if (q && q.X) root.Play.stop(); if (!(part > 0)) { wsCancel(w); return; } if (h.stop) h.stop(w, ws, part); handDone(w, "", 0.7 * part, ws.h.who); }
  /** 흐르는 동안: 날이 바뀌거나 일할 수 없게 되면 접는다 */
  function handTick(w, dt) {
    const h = handNow(w), ws = ext(w).ws; if (!h) { if (ws && ws.hand) ext(w).ws = null; return; }
    if ((ws.hand && ws.day !== w.day) || !w.player.alive || w.player.jail > 0 || w.player.trip) { log(w, wsCancel(w).text); return; }
    if (h.tick) h.tick(w, ws, dt);
    if (h.along && ext(w).ws === ws && handNow(w) === h) { ws.f = clamp(h.along(ws.h) || 0, 0, 1); wsFlow(w); }   /* 단계를 하는 동안 시계도 그만큼씩 간다 */
  }
  /** 일한 만큼(분 / 420, 하루 합 1.3까지)의 몫. 저녁에 나누는 곳간 주머니도 일한 시간을 본다 */
  function dayShare(w, mins) { const d = A.dayOf(w.player, w), sc = Math.max(0, Math.min(1.3 - (d.scaled || 0), mins / 420)); d.scaled = (d.scaled || 0) + sc; d.worked = (d.worked || 0) + mins / 60; return sc; }
  /** 한 번 일한 것이 사람에게 남긴다: 솜씨 · 기분 · 경험 · 기록 */
  function didWork(w, wk, q, hired) {
    const p = w.player, e = ext(w);
    if (wk.skill) A.addXp(p, wk.skill, (2 + Math.round(q * 4)) * (hired ? 2 : 1) * A.knack(p, wk.skill));   // 일손은 곁에서 배워 솜씨가 두 배로. 타고난 소질만큼 빨리 는다
    p.mood = Math.max(0, (p.mood ?? A.moodBase(p)) - 0.025 * (wk.mins || 0) / 60);
    if (e.expDay !== w.day) { e.expDay = w.day; for (const [d, s] of (A.JOBS[p.job] || {}).exp || []) A.gainExp(p, d, s); }   // 하루 일한 만큼 쌓이는 경험 (새 앎의 씨앗)
    e.works = e.works || {}; const rec = e.works[wk.id] || (e.works[wk.id] = { n: 0, best: 0 }); rec.n++; rec.best = Math.max(rec.best, Math.round(q * 100) / 100);
  }
  function tallyWork(w, wk, night) { const e = ext(w), t = e.tally = e.tally || {}; if (night || hour(w) >= 19.5 || hour(w) < 5) t.night = (t.night || 0) + 1; t.work = (t.work || 0) + 1; t.wk = t.wk || {}; t.wk[wk.id] = (t.wk[wk.id] || 0) + 1; }   // 밤일 (경비병의 밤 순찰)
  /** 손으로 하는 일을 마쳤다. 손님(who)의 돈은 만나서 받는다 (Story.owe). 남의 가게 일손이면 손님 돈은 주인 몫이다. 걸린 시간은 이미 흘렀다 */
  function handDone(w, text, q = 0.7, who = null) {
    const e = ext(w), ws = e.ws, p = w.player, wk = wsWork(w), town = w.towns[ws.town]; e.ws = null; if (HAND[ws.wid].items && w.ppos) e.left = [...handLeft(w), { wid: ws.wid, h: ws.h, x: w.ppos.x, y: w.ppos.y, day: w.day }]; if (!wk) return { text, done: true };
    const mins = Math.min(420, Math.max(30, absMin(w) - ws.t0)), sc = dayShare(w, who === null ? Math.max(mins, wk.mins || 0) : mins), hp = handPay(w, town), J = JOBS[p.job] || {};
    const owed = who !== null || !!hp;   /* 만나서 받을 돈이 있으면 미션 창에 보고할 일로 남는다 */
    if (who !== null) { const v = handCheck(w, ws).pay, hr = hp && A.hireOfHand(w, p.id); if (hr) A.payOrCredit(w, w.npcs[hr.boss], w.npcs[who], v); else root.Story.owe(w, { from: who, what: ws.name, wid: ws.wid, h: ws.h, reward: v }); }
    if (who === null && !hp && wk.job === p.job && A.TOWN_PAID(J) && sc > 0) { const v = A.townPays(w, p, A.dayEarn(w, p, sc), true); if (v > 0 && root.Story) root.Story.handTo(w, v, { board: p.town, what: `${J.name} 보수` }); }   /* 손님이 없는 마을 일: 길드에서 찾아가라는 편지가 온다 */
    if (J.food && wk.job === p.job) { rWork(p, w, sc); if (!hp) text += " 곡식 판 돈은 저녁에 일한 만큼 나눠 받는다."; }
    tallyWork(w, wk); didWork(w, { ...wk, mins }, q, hp);
    if (root.Story && root.Story.onWork) root.Story.onWork(w, wk.id, town && town.id);
    const say = hp ? `${text} ${hp.text}` : text; log(w, `${wk.name}: ${say || "중간에 그만두었다."}`, "quiet"); rankDone(q); return { text: say, done: true, owed, fin: true };
  }
  const wsNight = (w) => hour(w) >= 19.5 || hour(w) < 5;
  /** 단계의 때(when): 밤·낮·계절·장날(이레마다 한 번, 아직 장날 체계가 없어 날짜로) */
  const whenOk = (w, when) => !when || (when === "night" ? wsNight(w) : when === "day" ? !wsNight(w) : when === "market" ? w.day % 7 === 0 : when === w.season);
  const WHEN_WORD = { night: "밤에", day: "낮에", market: "장날에" };
  /** 순찰·돌기에 쓰는 마을 안 몇 곳 */
  function roundSpots(w, pl, n) {
    const kindName = { market: "시장 앞", tavern: "주점 앞", temple: "신전 앞", forge: "대장간 앞", inn: "여관 앞", fields: "공동 밭", guild: "길드 앞" };
    const cand = MAP.places.filter((q) => q.town === pl.town && q.kind !== "house" && q.kind !== "station" && q.kind !== pl.kind && q.kind !== "tower")
      .map((q) => ({ x: q.x + 0.5, y: q.y + 0.5, label: kindName[q.kind] || q.name || q.kind }));
    if (TOWN_POS[pl.town]) cand.push({ x: TOWN_POS[pl.town][0] + 0.5, y: TOWN_POS[pl.town][1] + 0.5, label: "마을 광장" });
    const picked = (w.rng.shuffle ? w.rng.shuffle(cand) : cand.slice()).filter((q, i, a) => a.findIndex((o) => dist(o.x, o.y, q.x, q.y) < 3) === i).slice(0, Math.max(1, n));   /* 한자리에 겹친 곳(광장 · 마을 광장)은 하나로 */
    if (!picked.length) picked.push({ x: pl.x + 0.5, y: pl.y + 0.5, label: pl.name || "일터 앞" });
    return picked;
  }
  /** 그 마을 공동 밭 칸 가운데 이 행동을 할 수 있는 칸 (밭 자리에서 가까운 순) */
  function farmTiles(w, town, kind) {
    const fp = placeOf(town, "fields"); if (!fp) return [];
    const e = ext(w), out = [];
    for (let y = fp.y - 14; y <= fp.y + 14; y++) for (let x = fp.x - 14; x <= fp.x + 14; x++) {
      if (MAP.getT(x, y) !== T.FIELD || townAt(x, y) !== town || MAP.solid[MAP.I(x, y)] >= 0 || plotAt(x, y)) continue;   // 빌린 밭은 공동 밭 일에 넣지 않는다
      const f = e.farm[fkey(x, y)];
      const ok = kind === "till" ? !f && canTill(w, x, y) : kind === "plant" ? f && !f.crop : kind === "water" ? f && f.crop && !f.crop.dead && f.watered !== w.day
        : kind === "weed" ? !!(f && f.weed) : kind === "feed" ? (f && f.crop && !f.crop.dead ? f.crop.boost !== w.day && CROPS[f.crop.type] && f.crop.g < CROPS[f.crop.type].days : !(e.rich || {})[fkey(x, y)] && (!!f || canTill(w, x, y)))   /* 자라는 곡식, 또는 빈 땅(겨울에 펴 두면 봄에 심은 곡식이 앞서 자란다) */
        : kind === "reap" ? (f && f.crop && !f.crop.dead && CROPS[f.crop.type] && f.crop.g >= CROPS[f.crop.type].days) || (!f && !objAt(w, x, y)) : false;
      if (ok) out.push([x, y]);
    }
    return out.sort((a, b) => dist(a[0], a[1], fp.x, fp.y) - dist(b[0], b[1], fp.x, fp.y) || a[1] - b[1] || a[0] - b[0]);
  }
  /** 이 마을에서 말을 걸 만한 사람 (손님이 있으면 손님) */
  function wsPerson(w, town, prefer) {
    if (prefer !== null && prefer !== undefined && w.npcs[prefer] && w.npcs[prefer].alive && walkers.get(prefer)) return prefer;
    const P = w.ppos || { x: 0, y: 0 };
    const c = visibleNPCs(w).filter(({ n }) => n.town === town && A.isAdult(n) && n.controller !== "player" && !n.trip && !n.away)
      .sort((a, b) => dist(a.k.x, a.k.y, P.x, P.y) - dist(b.k.x, b.k.y, P.x, P.y))[0];
    return c ? c.n.id : null;
  }
  /** 이 단계의 장소가 이 마을에 있나 (3-8) */
  /** 세상에서 할 거리가 몇 개 있나: null = 셀 것 없음, 0 = 없음 (그러면 그 일은 지금 할 수 없다. 미니게임으로 대신하지 않는다) */
  function wsRoom(w, pl, s, prev) {
    if (FIELD_DO.has(s.do)) {
      if (!placeOf(pl.town, "fields") || pl.town !== w.player.town) return 0;
      if ((s.do === "plant" && prev && prev.do === "till") || (s.do === "water" && prev && prev.do === "plant")) return prev.n;   /* 앞 단계에서 간 칸 · 심은 칸에 이어서 */
      return farmTiles(w, pl.town, s.do).length;
    }
    if (s.do === "talk" || s.do === "give" || s.do === "deliver") return w.residents(pl.town).some((n) => A.isAdult(n) && n.controller !== "player" && !n.trip && !n.away && !n.jail) ? null : 0;
    return null;
  }
  const NONE_WHY = { till: "갈 땅이 없다", plant: "씨 뿌릴 땅이 없다", water: "물 줄 밭이 없다", weed: "잡초 난 칸이 없다", feed: "퇴비를 줄 밭이 없다", reap: "수확할 작물이 없다", talk: "만날 사람이 없다", give: "건넬 사람이 없다", deliver: "받을 사람이 없다" };
  /** 이 일을 지금 할 수 없는 까닭 (할 거리가 없을 때). 할 수 있으면 null */
  function workNone(w, pl, wk) {
    if (!isStepWork(wk)) return null;
    if (wk.hand) return HAND[wk.id] ? (HAND[wk.id].none ? HAND[wk.id].none(w, pl) : null) : "아직 할 수 없는 일이다";
    const s = planSteps(w, pl, wk).find((x) => x.none);
    return s ? s.none : null;
  }
  /** 이 마을 공동 밭에 올해 심는 것의 씨앗 */
  const fieldSeed = (w, town) => { const f = (w.towns[town] || {}).field; return f && SEED_OF[f.crop] && ITEMS[SEED_OF[f.crop]] ? SEED_OF[f.crop] : null; };
  /** 업무의 단계마다 어떻게 할지 정한다: 세상 행동은 마을에서, 물건을 만드는 일의 손맛은 미니게임 창에서, 나머지 일의 손맛은 마을에서 손으로 (handwork.js step:*) */
  const STEP_PLAY = { observe: "exam", talk: "talk", match: "talk", memory: "talk" };
  function planSteps(w, pl, wk) {
    const out = [];
    wk.steps.forEach((s0, i) => {
      const s = A.stepView(s0), prev = out[out.length - 1];
      const world = !s.craft && WORLD_DO.has(s.do), room = world ? wsRoom(w, pl, s, prev) : null, play = world || A.ranked(wk) ? null : "step:" + (s.play || STEP_PLAY[s.game] || "make"), no = play && HAND[play].none && HAND[play].none(w, pl);
      if (play) { out.push({ i, do: "hand", play, name: s.name, n: 0, got: 0, mo: s.mo, craft: s.craft, mode: "world", game: s.game, p: s.p, w: s.w, how: s.how, home: s.home, ...(s.thief ? { thief: true } : {}), ...(no ? { none: no } : {}) }); return; }   /* 물건이 나오지 않는 일은 끝까지 마을에서 한다 */
      out.push({ i, do: s.do, name: s.name, n: world ? (room === null ? s.n : Math.min(s.n, room)) : 1, mo: s.mo, craft: s.craft, mode: world ? "world" : "game", game: s.game, p: s.p, w: s.w,
        tool: world && s.tool && ITEMS[s.tool.item] ? (s.do === "plant" && s.tool.from === "given" ? { ...s.tool, item: fieldSeed(w, pl.town) || s.tool.item } : s.tool) : null,   /* 게임에 없는 도구 물건이면 맨손으로 */
        ...(room === 0 ? { none: FIELD_DO.has(s.do) && !placeOf(pl.town, "fields") ? "이 마을엔 공동 밭이 없다" : NONE_WHY[s.do] || "할 일이 없다" } : {}),
        when: s.when || null, wait: s.wait || 0, law: s.law || null, got: 0 });
    });
    return out;
  }
  /** 일을 시작한다: 도구를 건네거나 빌려주고 첫 단계를 준비한다 */
  function startWs(w, pl, wk) {
    if (wk.hand) return startHand(w, pl, wk);
    const e = ext(w), p = w.player, plan = planSteps(w, pl, wk), town = w.towns[pl.town];
    const none = plan.find((x) => x.none); if (none) return { text: `${none.none}. 지금은 ${wk.name}${jo(wk.name, "을/를").slice(wk.name.length)} 할 수 없다.` };
    const nd = matNeeds(w, wk);
    if (Object.entries(nd).some(([id, n]) => !has(w, id, n))) return { text: "재료가 부족하다" };
    const client = clientFor(w, pl, wk);
    const ws = e.ws = { wid: wk.id, job: wk.job, name: wk.name, town: pl.town, place: pl.kind, x: pl.x + 0.5, y: pl.y + 0.5, i: 0, steps: plan, scores: [], given: {}, used: {}, lent: {}, bare: false, client: client ? client.id : null, night: wsNight(w), t0: absMin(w) };
    for (const [id, n] of Object.entries(nd)) take(w, id, n);
    ws.took = { ...nd };   /* 재료는 시작할 때 일에 묶는다: 도중에 팔거나 다른 데 써서 끝에 헛일이 되지 않게. 그만두면 돌려받는다 */
    if (plan.some((s) => s.thief)) {   /* 순찰의 도둑은 주사위가 아니라 이 마을에서 실제로 훔치고 아직 안 잡힌 사람이다. 없으면 조용히 돌고 끝난다 */
      const t = thiefAtLarge(w, pl.town);
      if (t) ws.thief = t.id; else for (const s of plan) if (s.thief) s.skip = true;
    }
    const got = [];
    for (const s of plan) {
      if (!s.tool) continue;
      const it = s.tool.item;
      if (s.tool.from === "given") { give(w, it, s.tool.n, wk.name, town.name); ws.given[it] = (ws.given[it] || 0) + s.tool.n; got.push(`${ITEMS[it].name} ${s.tool.n}`); }
      else if (s.tool.from === "own" && !has(w, it) && !ws.lent[it]) {
        if (ITEMS[it].price || ITEMS[it].sell) { give(w, it, 1, wk.name, town.name); ws.lent[it] = 1; got.push(`${ITEMS[it].name}(대여)`); }
        else { ws.bare = true; s.bare = true; }
      }
    }
    armWs(w);
    if (wsNow(w) && wsNow(w).skip) { const r = wsAdvance(w); if (r) return r; }
    const s = wsNow(w);
    const lead = got.length ? `받은 것: ${got.join(", ")}. ` : "";
    if (s && s.mode === "game" && !s.due) return { sim: wsGameWork(w), text: lead };
    ws.note = lead.trim() || ws.note; return { text: `${wk.name} 시작. ${lead}`.trim(), round: true };
  }
  const wsNow = (w) => { const ws = ext(w).ws; return ws ? ws.steps[ws.i] || null : null; };
  /** 이 마을에서 최근(20일) 남의 금화를 훔치고 아직 붙잡히지 않은 사람 */
  function thiefAtLarge(w, town) {
    const seen = new Set(), caught = new Set();
    for (const ev of w.events.slice(-1500)) {
      if (!ev || w.day - ev.day > 20) continue;
      const who = ev.kind === "theft" ? ev.actor : ev.kind === "theft_unknown" ? ev.secret : null;
      if (who !== null && who !== undefined && ev.town === town) seen.add(who);
      if (["caught", "report", "arrest"].includes(ev.kind)) caught.add(ev.kind === "report" ? ev.target : ev.actor);
    }
    return [...seen].map((id) => w.npcs[id]).find((n) => n && n.alive && n.controller !== "player" && n.town === town && !(n.jail > 0) && !caught.has(n.id)) || null;
  }
  /** 지금 단계의 대상(칸·사람·곳)을 정한다 */
  function armWs(w) {
    const ws = ext(w).ws, s = wsNow(w); if (!s || s.armed) return;
    if (s.wait && s.due === undefined) { s.due = w.day + s.wait; log(w, `${ws.name}: ${s.wait}일 뒤 ${s.name}`, "quiet"); }
    if (s.due !== undefined && w.day < s.due) return;
    s.armed = true;
    if (s.mode !== "world") return;
    if (s.play) { ws.h = {}; ws.f = 0; const note = HAND[s.play].start(w, placeOf(ws.town, ws.place), ws, s); if (note === false) s.skip = true; else if (note) ws.note = note; return; }
    const prev = ws.steps[ws.i - 1];
    if (FIELD_DO.has(s.do)) {
      const chain = prev && prev.tiles && ((s.do === "plant" && prev.do === "till") || (s.do === "water" && prev.do === "plant"));
      s.tiles = (chain ? prev.tiles : farmTiles(w, ws.town, s.do)).slice(0, s.n).map(([x, y]) => [x, y]);
      s.done = [];
      s.n = s.tiles.length; if (!s.n) s.skip = true;   /* 그새 칸이 줄었으면 남은 만큼만, 하나도 없으면 이 단계는 건너뛴다 (미니게임으로 대신하지 않는다) */
    } else if (s.do === "visit") s.spots = roundSpots(w, { town: ws.town, kind: ws.place, x: Math.floor(ws.x), y: Math.floor(ws.y) }, s.n), s.n = s.spots.length;
    else if (s.do === "carry") s.spots = [{ x: ws.x, y: ws.y, label: placeOf(ws.town, ws.place) ? placeOf(ws.town, ws.place).name || "일터" : "일터" }];
    else if (s.do === "talk" || s.do === "give" || s.do === "deliver") { s.who = wsPerson(w, ws.town, ws.client); s.n = 1; if (s.who === null) s.skip = true; }
  }
  /** 다음 단계로. 다 했으면 일을 마친다 */
  function wsAdvance(w) {
    const ws = ext(w).ws; if (!ws) return null;
    ws.i++; while (ws.i < ws.steps.length && ws.steps[ws.i].skip) ws.i++;   /* 일어나지 않은 단계는 건너뛴다 */
    if (ws.i >= ws.steps.length) return wsFinish(w);
    armWs(w);
    if (wsNow(w) && wsNow(w).skip) return wsAdvance(w);   /* 막상 가 보니 할 거리가 없어진 단계 */
    return null;
  }
  /** 마을에서 손으로 하는 단계를 마쳤다 (handwork.js step:*). q 점수 */
  function stepDone(w, q) { const ws = ext(w).ws, s = wsNow(w); if (!s || !s.play) return null; ws.scores[s.i] = clamp(q, 0, 1); const r = wsAdvance(w); if (!r) wsFlow(w); return r; }
  /** 순찰에서 붙잡은 도둑은 제 발로 길드 감옥까지 간다 */
  function nabThief(w, n) {
    const p = w.player; n.jail = Math.max(n.jail || 0, 5); p.fame += 2;
    w.record("report", `경비병 ${jo(p.name, "이/가")} 골목에서 ${jo(n.name, "을/를")} 붙잡았다`, { actor: p.id, target: n.id, town: n.town, imp: 4, sent: -8, wr: 0.5 });
    if (root.Story && root.Story.onArrest) root.Story.onArrest(w, n);
  }
  /** 세상 행동 한 번의 점수: 다 하면 끝이고 잘하고 못하고가 없다. 솜씨만큼 (손맛이 없는 일의 품질) */
  const worldScore = (w, wk) => clamp(0.45 + 0.1 * A.workLv(w.player, wk), 0, 0.85);
  function wsWork(w) {
    const ws = ext(w).ws, p = w.player; if (!ws) return null;
    const tr = root.Story && root.Story.trialWork ? root.Story.trialWork(w) : null;
    const pl = placeOf(ws.town, ws.place);
    const fv = pl && root.Story && root.Story.favorWorks ? root.Story.favorWorks(w, pl).map((x) => x.wk) : [];
    const wk = [...A.worksOf(p.job), ...(p.side ? A.worksOf(p.side) : []), ...(tr ? [tr] : []), ...fv].find((x) => x.id === ws.wid) || A.worksOf(ws.job).find((x) => x.id === ws.wid) || null;
    return wk && wk.steps && ws.steps.length > wk.steps.length ? withGear(w, wk) : wk;   /* 숫돌 단계가 붙은 채로 시작한 일 */
  }
  /** 세상 행동 한 번 (칸 하나 · 한 사람 · 한 곳). 결과 { text, mo, done } */
  /** 일한 만큼 시계가 간다: 한 칸 · 한 단계마다 그만큼 흐른다 (예전엔 마지막 칸에서 네 시간이 한꺼번에 갔다). 걷느라 이미 흐른 시간은 뺀다 */
  const wsRan = (w, ws) => Math.max(ws.ran || 0, ws.t0 === undefined ? 0 : absMin(w) - ws.t0);
  function wsFlow(w) {
    const ws = ext(w).ws, wk = ws && wsWork(w), s = wsNow(w); if (!wk || !s || !wk.mins) return;
    if (ws.t0 === undefined) ws.t0 = absMin(w) - (ws.ran || 0);
    const v = Math.floor(wk.mins * (ws.i + (s.mode === "world" && s.n ? s.got / s.n : s.play ? ws.f || 0 : 0)) / ws.steps.length - wsRan(w, ws)); if (v > 0) spend(w, v, 0);
  }
  function wsDo(w, s, target) {
    const ws = ext(w).ws, p = w.player, e = ext(w), wk = wsWork(w);
    if (!whenOk(w, s.when)) return { text: `${WHEN_WORD[s.when] || s.when + "에"} 할 수 있어요.` };
    if (FIELD_DO.has(s.do)) {
      const [x, y] = target, key = fkey(x, y);
      if (s.done.includes(key)) return null;
      if (s.do === "till") {
        if (!e.farm[key]) e.farm[key] = { watered: -1, crop: null, owner: p.id };
        if ((gearFx(w, p, wk) || {}).plow && s.got + 2 <= s.n) {   /* 쟁기: 붙은 칸 하나를 함께 간다 */
          const nb = (s.tiles || []).find(([tx, ty]) => Math.abs(tx - x) + Math.abs(ty - y) === 1 && !s.done.includes(fkey(tx, ty)));
          if (nb) { const k2 = fkey(nb[0], nb[1]); if (!e.farm[k2]) e.farm[k2] = { watered: -1, crop: null, owner: p.id }; s.done.push(k2); s.got++; }
        }
      }
      else if (s.do === "plant") {
        const f = e.farm[key] || (e.farm[key] = { watered: -1, crop: null, owner: p.id });
        const it = s.tool && s.tool.item, seed = it && ITEMS[it] && ITEMS[it].seed ? it : null;
        if (seed && !take(w, seed, 1)) return { text: `${ITEMS[seed].name}${jo(ITEMS[seed].name, "이/가").slice(ITEMS[seed].name.length)} 다 떨어졌어요.` };
        if (seed) { ws.used[seed] = (ws.used[seed] || 0) + 1; if (!f.crop) f.crop = { type: ITEMS[seed].seed, g: Math.max(richSoil(e, x, y), (gearFx(w, p, wk) || {}).compost ? 1 : 0), planted: w.day, common: 1 }; }   /* 거름 더미가 있으면 하루 앞서 */
      } else if (s.do === "water") { const f = e.farm[key]; if (f) f.watered = w.day; }
      else if (s.do === "weed") { const f = e.farm[key]; if (f) delete f.weed; }
      else if (s.do === "feed") {
        const f = e.farm[key], it = s.tool && s.tool.item;
        if (it && ITEMS[it] && !take(w, it, 1)) return { text: `${ITEMS[it].name}${jo(ITEMS[it].name, "이/가").slice(ITEMS[it].name.length)} 다 떨어졌어요.` };
        if (it && ITEMS[it]) ws.used[it] = (ws.used[it] || 0) + 1;
        if (f && f.crop && !f.crop.dead) f.crop.boost = w.day;   /* 거름 준 다음 날은 하루 더 자란다 */
        else (e.rich = e.rich || {})[key] = w.day;   /* 빈 땅에 편 거름은 다음에 심을 때까지 남는다 */
      }
      else if (s.do === "reap") { const f = e.farm[key]; if (f && f.crop) { const c = CROPS[f.crop.type]; if (c && c.regrow) f.crop.g = c.days - c.regrow; else delete f.crop; } }
      s.done.push(key);
    } else if (s.do === "deliver" || s.do === "give") {
      const it = s.tool && s.tool.item, n = w.npcs[s.who];
      if (it && take(w, it, 1)) ws.used[it] = (ws.used[it] || 0) + 1;
      if (n) adjust(n, p.id, 2);
    } else if (s.do === "talk") { const n = w.npcs[s.who]; if (n) adjust(n, p.id, 1); }
    s.got++;
    const mo = s.mo;
    if (s.got < s.n) { wsFlow(w); return { text: "", mo }; }
    ws.scores[s.i] = worldScore(w, wk || {});
    const r = wsAdvance(w); if (!r) wsFlow(w);
    return r ? { ...r, mo, done: true } : { text: "", mo };
  }
  /** (tx, ty) 둘레에서 지금 할 수 있는 세상 행동 { label, run } (없으면 null). npcId: 앞에 선 사람 */
  function wsHere(w, tx, ty, npcId) {
    const s = wsNow(w); if (!s || s.mode !== "world" || !s.armed || !w.ppos) return null;
    const P = w.ppos;
    if (s.do === "hand") { const q = handSpots(w).map((o) => [o, o.any ? 1.4 : o.npc !== undefined && o.npc === npcId ? 0 : dist((o.stand || [o.x])[0], o.stand ? o.stand[1] : o.y, P.x, P.y)]).filter(([o, d]) => d < (o.r ?? 1.5)).sort((a, b) => a[1] - b[1])[0]; return q ? { label: q[0].label, at: q[0].any ? null : [q[0].x, q[0].y, q[0].h || 20], hold: q[0].hold, run: q[0].run } : null; }
    if (s.tiles) {
      const open = s.tiles.filter(([x, y]) => !s.done.includes(fkey(x, y)));
      const t = open.find(([x, y]) => x === tx && y === ty) || open.find(([x, y]) => x === Math.floor(P.x) && y === Math.floor(P.y)) || open.filter(([x, y]) => dist(x + 0.5, y + 0.5, P.x, P.y) < 1.6).sort((a, b) => dist(a[0] + 0.5, a[1] + 0.5, P.x, P.y) - dist(b[0] + 0.5, b[1] + 0.5, P.x, P.y))[0];
      return t ? { label: s.name, at: [t[0] + 0.5, t[1] + 0.5, 16], run: () => { face(w, t[0], t[1]); return wsDo(w, s, t); } } : null;
    }
    if (s.who !== undefined && s.who !== null) {
      const k = walkers.get(s.who);
      if (k && (npcId === s.who || dist(k.x, k.y, P.x, P.y) < 1.8)) return { label: s.name, at: [k.x, k.y, 40], run: () => { face(w, Math.floor(k.x), Math.floor(k.y)); return wsDo(w, s, null); } };
      return null;
    }
    if (s.do === "carry") { const sp = s.spots[0]; return dist(sp.x, sp.y, P.x, P.y) < 2.6 ? { label: s.name, at: [sp.x, sp.y, 20], run: () => wsDo(w, s, null) } : null; }
    return null;
  }
  /** 걸을 때마다: 돌기 단계는 그곳에 닿으면 저절로 센다 */
  function stepWs(w) {
    const ws = ext(w).ws, s = wsNow(w);
    if (!s || !s.armed || s.mode !== "world" || s.do !== "visit" || !w.ppos) return false;
    const sp = s.spots[s.got]; if (!sp || dist(w.ppos.x, w.ppos.y, sp.x, sp.y) > 2.6) return false;
    const r = wsDo(w, s, null);
    if (r && !r.done) log(w, `${ws.name} ${s.got}/${s.n}: ${sp.label}${r.text ? `. ${r.text}` : ""}`, "quiet");
    else if (r && r.text) log(w, r.text, "good");
    return true;
  }
  /** 맨손 줍기를 했다: 줍기 단계면 센다 */
  function wsGathered(w) {
    const s = wsNow(w); if (!s || !s.armed || s.mode !== "world" || s.do !== "gather") return null;
    return wsDo(w, s, null);
  }
  /** 지금 갈 곳 (길 안내) */
  function wsGoal(w) {
    const ws = ext(w).ws, s = wsNow(w); if (!ws || !s) return null;
    if (!s.armed) armWs(w); /* 기다리던 날이 오면 그때 대상을 정한다 */
    if (s.due !== undefined && w.day < s.due) return null;
    if (s.mode === "game") return s.craft || ws.place !== "fields" ? { x: ws.x, y: ws.y, label: `${ws.name}: ${s.name} (일터)` } : null;
    if (!w.ppos) return null;
    if (s.do === "hand") { const H = handNow(w), q = handAll(w).find((o) => !o.any); return H && H.inside && !H.inside(w, ws) ? { x: ws.x, y: ws.y, label: ws.name } : q ? { x: q.x, y: q.y, who: q.npc, label: (q.name || q.label) === ws.name ? ws.name : `${ws.name}: ${q.name || q.label}` } : null; }
    const P = w.ppos, tag = `${ws.name}: ${s.name} ${s.got}/${s.n}`;
    if (s.tiles) { const t = s.tiles.filter(([x, y]) => !s.done.includes(fkey(x, y))).sort((a, b) => dist(a[0], a[1], P.x, P.y) - dist(b[0], b[1], P.x, P.y))[0]; return t ? { x: t[0] + 0.5, y: t[1] + 0.5, label: tag } : null; }
    if (s.spots) { const sp = s.spots[s.do === "visit" ? s.got : 0]; return sp ? { x: sp.x, y: sp.y, label: `${tag}: ${sp.label}` } : null; }
    if (s.who !== undefined) {
      let k = s.who !== null && walkers.get(s.who);
      if (!k) { s.who = wsPerson(w, ws.town, null); k = s.who !== null && walkers.get(s.who); }
      return k ? { x: k.x, y: k.y, who: s.who, label: `${tag}: ${w.npcs[s.who].name}` } : null;
    }
    return null;
  }
  /** 금빛 테를 두를 밭 칸 */
  function wsTiles(w) { const s = wsNow(w); return s && s.armed && s.tiles ? s.tiles.map(([x, y]) => ({ x, y, done: s.done.includes(fkey(x, y)) })) : null; }
  /** 진행 글 (일터 메뉴의 그만두기 옆에만 나온다): "씨뿌리기 · 밭 갈기 3/6 · 씨 심기 0/6" */
  function wsHud(w) {
    const ws = ext(w).ws; if (!ws) return "";
    const parts = ws.steps.map((s, i) => (s.skip || (i > ws.i && s.thief) ? null : s.do === "hand" && !s.n ? `${s.name}${i < ws.i ? " ✓" : ""}` : s.mode === "world" ? `${s.name} ${i < ws.i ? s.n : i === ws.i ? s.got : 0}/${s.n}` : i < ws.i ? `${s.name} ✓` : s.name)).filter(Boolean);   /* 일어날지 모르는 단계(도둑 찾기 포함)는 차례가 와야 보인다 */
    const s = wsNow(w), wait = s && s.due !== undefined && w.day < s.due ? ` · ${s.due - w.day}일 뒤` : s && !whenOk(w, s.when) ? ` · ${WHEN_WORD[s.when] || s.when}` : "";
    return ws.steps.length === 1 && ws.steps[0].name === ws.name ? `${parts[0] || ws.name}${wait}` : `${ws.name} · ${parts.join(" · ")}${wait}`;   /* 한 단계짜리 일은 이름을 두 번 적지 않는다 ("잡초 뽑기 3/6") */
  }
  /** 미션 창의 '지금 하는 일': { name, note 시작할 때 들은 말, who 맡긴 사람, now 지금 할 일, list 단계 [{ t, n, done, on }] }. 하는 일이 없으면 null */
  function workNow(w) {
    const e = w.player ? ext(w) : {}, ws = e.ws, r = e.round, M = root.Play && root.Play.making && root.Play.making(); if (M) return M;   /* 손으로 만드는 중 (making.js) */
    if (!ws) return r && !r.ready ? { name: r.name, now: r.spots[r.i].label, list: r.spots.map((q, i) => ({ t: q.label, done: i < r.i, on: i === r.i })) } : null;
    const s = wsNow(w), P = root.Play && root.Play.now, hand = !!s.play || ws.hand, q = hand && handAll(w)[0], g = wsGoal(w);
    const now = hand ? (P && P.X ? P.X.word : q ? [...new Set([q.name, q.label].filter((x) => x && x !== ws.name))].join(" · ") : "")
      : s.due !== undefined && w.day < s.due ? `${s.name} (${s.due - w.day}일 뒤)` : !whenOk(w, s.when) ? `${s.name} (${WHEN_WORD[s.when] || s.when})` : g ? g.label.replace(`${ws.name}: `, "") : s.name;
    const list = ws.hand ? [] : ws.steps.map((z, i) => ({ t: z.name, n: z.mode === "world" && z.n && !z.skip ? `${i < ws.i ? z.n : i === ws.i ? z.got : 0}/${z.n}` : "", done: i < ws.i, on: i === ws.i, hide: z.skip || (i > ws.i && z.thief) })).filter((z) => !z.hide);
    return { name: ws.name, note: ws.note || "", who: (ws.h && ws.h.who) ?? (s.who ?? null), now, list };
  }
  function wsHint(w) {
    const s = wsNow(w); if (!s) return "";
    if (s.do === "hand") return "진행 중이다";
    if (s.due !== undefined && w.day < s.due) return `${s.name}${jo(s.name, "은/는").slice(s.name.length)} ${s.due - w.day}일 뒤에 해요.`;
    if (s.mode === "game") { const ws = ext(w).ws; return w.ppos && dist(ws.x, ws.y, w.ppos.x, w.ppos.y) < 3.2 ? "" : `${s.name}${jo(s.name, "은/는").slice(s.name.length)} 일터에서 해요.`; }
    if (s.tiles) return `금빛 칸에서 ‘${s.name}’${jo(s.name, "을/를").slice(s.name.length)} 눌러요.`;
    if (s.do === "visit") return `길 안내를 따라 ${s.n}곳을 돌아요.`;
    if (s.do === "gather") return `맨손으로 ${s.n}번 주워요.`;
    if (s.who !== undefined && s.who !== null && w.npcs[s.who]) return `${w.npcs[s.who].name}에게 가서 ‘${s.name}’${jo(s.name, "을/를").slice(s.name.length)} 눌러요.`;
    return `‘${s.name}’${jo(s.name, "을/를").slice(s.name.length)} 눌러요.`;
  }
  /** 지금 미니게임 차례면 이어진 미니게임 단계를 한 판으로 묶어 준다 (손맛은 일터 앞에서) */
  function wsGameWork(w) {
    const ws = ext(w).ws, s = wsNow(w), wk = wsWork(w); if (!ws || !s || s.mode !== "game" || !wk) return null;
    if (s.due !== undefined && w.day < s.due) return null;
    const run = [];
    for (let i = ws.i; i < ws.steps.length && ws.steps[i].mode === "game" && (i === ws.i || (!ws.steps[i].wait && !ws.steps[i].skip)); i++) run.push(ws.steps[i]);
    /* all · at · prior: 화면 위 단계 띠와 완성도가 이 일 전체(지도에서 한 단계 포함)를 보인다. scored: 랭크에 드는 단계, q: 지금까지의 점수로 셈한 완성도 (끝날 때와 같은 셈) */
    const any = wk.steps.some(A.isCraft);
    return { ...wk, steps: run.map((x) => ({ name: x.name, tool: x.game, p: x.p, w: x.w, craft: x.craft, do: x.do })), ws: true,
      all: ws.steps.map((x, i) => ({ name: x.name, tool: x.mode === "game" ? x.game : null, do: x.do, craft: x.craft, skip: !!x.skip, scored: !any || A.isCraft(wk.steps[i]) })), at: ws.i, prior: ws.scores.slice(),
      q: (live) => A.workQuality(wk, wk.steps.map((s, i) => live[i] ?? ws.scores[i] ?? 0)) };
  }
  /** 화면이 미니게임을 열어야 하나: 손맛은 일터 가까이에서만 */
  function wsTakeGame(w) {
    const ws = ext(w).ws, s = wsNow(w); if (!ws || !s || s.mode !== "game" || !w.ppos) return null;
    if (!whenOk(w, s.when)) return null;
    const near = dist(ws.x, ws.y, w.ppos.x, w.ppos.y) < 3.2 || (!s.craft && ws.place === "fields") || (!s.craft && s.do !== "carry");
    if (!near) return null;
    const sub = wsGameWork(w), pl = placeOf(ws.town, ws.place);
    return sub && pl ? { wk: sub, pl } : null;
  }
  /** 미니게임 판이 끝났다. scores: 직접 한 점수, null이면 손에 익은 대로(자동, 조금 서툴다) */
  function wsGameDone(w, scores, added, upto) {
    const ws = ext(w).ws, wk = wsWork(w); if (!ws || !wk) return { text: "" };
    if (added && added.length) ws.added = [...(ws.added || []), ...added];   /* 솥에 넣은 것: 끝낼 때 쓴다 */
    const sub = wsGameWork(w); if (!sub) return { text: "" };
    const auto = !scores;
    const sc = auto ? A.autoScores(w.player, sub, w.rng, 0.12) : scores;
    for (let k = 0; k < Math.min(upto ?? 99, sub.steps.length); k++) { ws.scores[ws.i] = sc[k] ?? 0.5; if (auto) ws.auto = true; const r = wsAdvance(w); if (r) return { ...r, done: true }; if (wsNow(w) && wsNow(w).mode !== "game") break; }
    wsFlow(w); return { text: "" };
  }
  /* 자동 진행 (docs/HANDS_ON.md 2-5): 조작을 맡기면 내 인물이 일터에서 그 단계들을 한다. 시간이 흐른 만큼만 일이 되고, 도중에 자리를 뜨면 남은 단계는 그대로 남는다 */
  const AUTO_ACT = { blacksmith: ["ham", "hammer"], jeweler: ["ham", "hammer"], baker: ["stir", "ladle", true], cook: ["stir", "ladle", true], alchemist: ["stir", "ladle", true], doctor: ["read", "book"], priest: ["pray", null], mage: ["raise", "staff"], mercenary: ["ham", "sword"] }, PROP_ACT = { hammer: ["ham", "hammer"], staff: ["raise", "staff"], book: ["read", "book"], sword: ["ham", "sword"] };
  function autoStay(w, pl, wk, after) {
    const p = w.player, e = ext(w), bd = MAP.buildings[pl.b], job = wk.job || p.job, n = wk.steps.length, all = wk.all ? wk.all.filter((s) => !s.skip).length : n, mins = Math.max(10, Math.round((wk.mins || 60) * n / Math.max(n, all)));
    /* 모루 · 작업대 · 제단 곁에 선다. 곁이 막혔으면 아무 빈자리 */
    const fur = bd ? furnitureIn(w, bd, 0) : [], shut = (x, y) => x < 0 || x >= bd.w || fur.some((f) => f.block && f.rx === x && f.ry === y), by = ["anvil", "counter", "altar", "desk"].flatMap((t) => fur.filter((f) => f.type === t)).flatMap((f) => [1, -1].map((d) => [f.rx + d, f.ry, d])).find(([x, y]) => !shut(x, y)), c = bd && !by && workSpot(w, bd, p, 0);
    const me = by ? { x: bd.x + by[0] + 0.5 - by[2] * 0.05, y: bd.y + by[1] + 0.8, dir: by[2] > 0 ? "left" : "right" } : c ? { x: c[3] + 0.5, y: c[4] + 0.75, dir: sideDir(p) } : null;
    return { mins, b: pl.b, f: 0, me, work: true, act: { task: AUTO_ACT[job] || PROP_ACT[((JOBS[job] || {}).look || {}).prop] || ["crouch", null] }, after(f) {
      const k = Math.floor(f * n + 0.001), ran = mins * f; if (wk.ws && !e.ws) return;
      if (wk.ws) { e.ws.ran = (e.ws.ran || 0) + ran; after(k ? wsGameDone(w, null, null, k) : { text: "" }); return; }
      e.ran = ran; after(f >= 1 ? finishWork(w, pl, wk.id, null) : { text: "" });
    } };
  }
  /** 다 했다: 업무를 마치고(finishWork), 건넨 것·빌려준 것을 돌려받는다 */
  function wsFinish(w) {
    const e = ext(w), ws = e.ws, p = w.player, wk = wsWork(w), pl = placeOf(ws.town, ws.place);
    e.ws = null;
    if (!wk || !pl) { const back = wsReturn(w, ws); return { text: `일을 마치지 못했다.${back}` }; }
    const scores = wk.steps.map((s, i) => ws.scores[i] ?? worldScore(w, wk));
    const g0 = p.gold;
    e.ran = wsRan(w, ws); e.roundNight = !!ws.night; /* 밤에 시작한 일은 밤일로 센다 (경비병의 밤 순찰) */
    const quiet = ws.steps.some((s) => s.skip), wk2 = quiet && wk.effects ? { ...wk, effects: { ...wk.effects, record: undefined, fame: undefined } } : wk;   /* 일이 일어나지 않았으면 기록 · 명성도 없다 */
    const r = finishWork(w, pl, { ...wk2, who: ws.client, face: ws.face, ...(ws.took ? { needs: undefined, mat: A.matIn(ws.took) } : {}) }, scores, null, null, ws.auto, (ws.added || []).filter((a) => !(ws.took || {})[addOf(a).id]));   /* 재료는 시작할 때 이미 가져갔다 (옛 저장의 일은 끝에서 가져간다) */
    if (ws.took && r.q !== undefined) ws.took = null;   /* 만들었으면 재료는 쓰였다. 못 만들었으면 아래에서 돌려받는다 */
    let text = r.text || "";
    if (ws.bare && p.gold > g0) { const cut = Math.max(1, Math.round((p.gold - g0) * 0.2)); p.gold -= cut; text += ` 맨손이라 보수에서 ${cut}닢이 빠졌다.`; }
    return { ...r, text: text + wsReturn(w, ws) };
  }
  /** 남은 given을 돌려받고 빌린 도구를 돌려준다. 잃은 도구는 값을 문다 (7장 제안) */
  function wsReturn(w, ws) {
    const p = w.player, out = [];
    const back = Object.entries(ws.took || {}).filter(([id, n]) => n > 0 && ITEMS[id]);
    for (const [id, n] of back) give(w, id, n);
    if (back.length) out.push(`쓰지 않은 재료를 돌려받았다 (${back.map(([id, n]) => `${ITEMS[id].name} ${n}`).join(" · ")}).`);
    for (const [id, n] of Object.entries(ws.given || {})) { const k = Math.min(ext(w).inv[id] || 0, n - ((ws.used || {})[id] || 0)); if (k > 0) { take(w, id, k); out.push(`남은 ${ITEMS[id].name} ${k}개를 돌려줬다.`); } }
    for (const id of Object.keys(ws.lent || {})) {
      if (take(w, id, 1)) out.push(`빌린 ${jo(ITEMS[id].name, "을/를")} 돌려줬다.`);
      else { const v = Math.min(p.gold, ITEMS[id].price || ITEMS[id].sell || 0); p.gold -= v; out.push(`빌린 ${jo(ITEMS[id].name, "을/를")} 잃어 금화 ${v}닢을 물었다.`); }
    }
    return out.length ? " " + out.join(" ") : "";
  }
  /** 하던 일을 접는다 */
  function wsCancel(w) { const ws = ext(w).ws, h = handNow(w); if (!ws) return { text: "" }; let t = ""; if (h) { const q = root.Play && (root.Play.now || root.Play.load); if (q && q.X) root.Play.stop(); t = h.leave && h.leave(w, ws); } ext(w).ws = null; if (ws.hand) return { text: `${jo(ws.name, "을/를")} 그만두었다.${t ? ` ${t}` : ""}` }; return { text: `${ws.name}${jo(ws.name, "을/를").slice(ws.name.length)} 그만두었다.${wsReturn(w, ws)}` }; }
  /** 업무를 마친다. scores: 단계별 점수(직접 조작) 또는 null(맡기기 → 자동, 조금 서툴다). grade를 직접 주면 단계 없이 그 품질로 */
  function finishWork(w, pl, wk, scores, grade, townArg, autoTag, added) {
    const wid = typeof wk === "string" ? wk : wk && wk.id;
    if (wid === "skirmish" || wid === "frontline") return finishBattle(w, pl, wid, scores);
    const p = w.player, town = townArg || w.towns[pl.town];
    if (typeof wk === "string") {
      if (wk === "tend_field") wk = (A.fieldWorkFor(w) || {}).id || wk; // 예전 저장 호환
      const tr = root.Story && root.Story.trialWork ? root.Story.trialWork(w) : null;
      const fv = root.Story && root.Story.favorWorks ? root.Story.favorWorks(w, pl).map((x) => x.wk) : [];
      wk = [...A.worksOf(p.job), ...(p.side ? A.worksOf(p.side) : []), ...(tr ? [tr] : []), ...fv].find((x) => x.id === wk);
    }
    if (!wk) return { text: "할 수 없는 일이다" };
    const e = ext(w), wasNight = !!e.roundNight, ran = e.ran || 0; e.roundNight = false; e.ran = 0;   /* ran: 자동 진행으로 이미 흐른 시간 */
    if (e.round && e.round.wid === wk.id) e.round = null;
    const nd = matNeeds(w, wk), lack = Object.entries(nd).filter(([id, n]) => !has(w, id, n));
    if (lack.length) return { text: "재료가 부족하다" };
    tallyWork(w, wk, wasNight);
    const auto = !scores && !grade;
    if (auto) scores = A.autoScores(p, wk, w.rng, 0.12);
    const mat = wk.mat || A.matIn(nd), mt = mat && A.MATS[mat];
    const gf = gearFx(w, p, wk) || {}, q = grade ? A.GRADES.find((g) => g.id === grade).at + 0.05 : Math.min(1, A.workQuality(wk, scores) + (gf.finish || 0) + (mt ? mt.q : 0)), g = A.gradeOf(q);   // 좋은 붓: 글씨가 곱다
    const client = !wk.client ? null : w.npcs[wk.who] && w.npcs[wk.who].alive ? w.npcs[wk.who] : A.workClient(w, p, wk);   /* 시작할 때 맡은 손님 그대로 */
    if (wk.client && !client) return { text: "손님이 없다" };
    for (const [id, n] of Object.entries(nd)) take(w, id, n);
    const mp = mixPick(wk, (added || []).map(addOf).filter((a) => !(a.id in nd) && has(w, a.id, 1))), mo = mp && mp.out;   /* 솥에 더 넣은 것 */
    if (mp) { for (const id of mp.ids) take(w, id, 1); (e.mixed = e.mixed || {})[`${wk.id}:${mp.key}`] = mo; }
    const got = [], gave = [];
    for (const [id, n] of Object.entries(mo ? { [mo]: Object.values(wk.gives || {})[0] || 1 } : wk.gives || {})) { const k = Math.max(1, Math.round(n * g.mult)); give(w, id, k, wk.name, town.name); made(w, id, k); gave.push([id, k]); got.push(`${(g.at >= 0.7 || !g.at) && ITEMS[id].tool ? g.name + " " : ""}${mt ? jo(mt.word, "으로/로") + " 만든 " : ""}${ITEMS[id].name} ${k}개`);
      { const sg = A.dishDone(w, p, id, g.id, mat); if (sg) log(w, `내 ${jo(sg.dish, "이/가")} 유명해졌다. 사람들이 찾아온다.`); }   // 대표 음식
      if ((g.at >= 0.7 || !g.at || mt) && ITEMS[id].tool) for (let i = 0; i < k; i++) (e.named = e.named || []).push(mt ? { id, by: p.id, q: g.id, mat } : { id, by: p.id, q: g.id }); }   // 좋은 · 걸작 연장, 품종 재료로 만든 연장에는 내 이름이 적힌다 (3단계). 거친 연장도 적어 두었다가 제값을 못 받는다
    const nursed = !!(wk.effects && wk.effects.nurse), hp = nursed ? null : handPay(w, town, A.ranked(wk) ? g : null);
    const hold = client && !nursed ? {} : null;   /* 손님 돈은 만나서 받는다 (Story.owe). 다른 마을 손님은 우리 마을 길드로 부치고, 남의 일손이면 주인 몫이다 */
    const fx0 = wk.effects ? A.applyEffects(w, p, wk, q, client, hold) : [];
    if (hold && hold.fee > 0) {
      if (hp) A.payOrCredit(w, hp.boss, client, hold.fee); else if (wk.face) A.payOrCredit(w, p, client, hold.fee); else if (A.locOf(client) === p.town) root.Story.owe(w, { from: client.id, what: wk.name, reward: hold.fee, q });
      else if (client.gold >= hold.fee) { client.gold -= hold.fee; root.Story.handTo(w, hold.fee, { board: p.town, what: `${wk.name} 보수` }); }
    }
    const fx = fx0;
    if (gf.bless && client) { client.health = Math.min(A.healthCap(client), client.health + 1); adjust(client, p.id, 3); client.mood = Math.min(1, (client.mood ?? 0.6) + 0.05); fx.push("큰 촛대 덕분에 축복 효과가 커졌다"); }   // 큰 촛대
    if (hp) fx.push(hp.text.replace(/\.$/, ""));   // 일손은 제 벌이 대신 품삯
    { const sc = wk.job === p.job ? dayShare(w, wk.mins || 0) : 0, pub = !hp && sc > 0 && !client && A.TOWN_PAID(JOBS[p.job]);   /* 순찰 · 우편처럼 손님이 없는 마을 일은 주민과 같이 금고가 일한 만큼 낸다 */
      if (pub) { const v = A.townPays(w, p, A.dayEarn(w, p, sc), true); root.Story.handTo(w, v, { board: p.town, what: `${JOBS[p.job].name} 보수`, quiet: true }); fx.push(v > 0 ? `보수 ${r1(v)}닢은 길드에서 받는다` : "금고가 비어 보수가 없었다"); }
      else if (!hp && !client && wk.job === p.job) { if ((JOBS[p.job] || {}).food) fx.push("곡식 판 돈은 저녁에 나눠 받는다"); else if (A.TOWN_PAID(JOBS[p.job])) fx.push("오늘 보수는 이미 다 받았다"); } }
    if ((A.JOBS[p.job] || {}).needKnow === "statecraft" || wk.skill === "statecraft") { // 외교관의 일: 내 나라와 가장 사이가 나쁜 나라 사이가 조금 누그러진다
      const my = (w.towns[p.town] || {}).nation, o = my && A.liveNations(w).filter((x) => x !== my).sort((a, b) => A.tieOf(w, my, a) - A.tieOf(w, my, b))[0];
      if (o) { A.adjustTie(w, my, o, 1 + q * 3); fx.push(`${A.jo(A.nationName(w, o), "과/와")}의 관계가 조금 좋아졌다`); }
    }
    didWork(w, wk, q, hp);
    if (wk.place === "fields") addFieldWork(w, town, wk.mins);
    if (handWork(wk)) e.wear = (e.wear || 0) + ((gearFx(w, p, wk) || {}).wear || 1);   // 손일마다 연장이 닳는다 (숫돌이 있으면 덜)
    if ((wk.steps || []).some((x) => x.name === "농기구 날 갈기")) e.wear = 0;   // 겨울 손질에서 연장 날을 세우면 내 연장도 다시 선다 (농부)
    if (root.Story && root.Story.onWork) root.Story.onWork(w, wk.id, town && town.id);
    if (g.id === "master" && !nursed) {
      p.fame += 1;
      const fm = A.firstMatWork(w, mat);   // 품종 재료로 지은 첫 걸작은 신문에 실린다
      w.record("masterwork", fm ? A.matWorkText(w, p, wk, mat, town.id) : `${jo(p.name, "이/가")} ${wk.name}에서 걸작을 만들었다`, { actor: p.id, town: town.id, imp: fm ? 5 : 3, wr: fm ? 0.4 : 0.2, data: { work: wk.id, q: Math.round(q * 100) / 100, ...(mat ? { mat } : {}) } });
    }
    const text = nursed ? `${client.name}의 상처를 돌봤다. 보수 ${jo(fx[0], "은/는")} ${w.towns[p.home].name} 길드에서 받는다.` : `${wk.name}${auto || autoTag ? "(자동)" : ""}: ${[A.ranked(wk) && A.rankOf(q), client && `손님 ${client.name}`].filter(Boolean).map((s, i) => (i ? ", " : "") + s).join("")}. ${got.length ? `${got.join(", ")}를 만들었다.` : ""}${fx.length ? ` ${fx.join(", ")}.` : got.length ? "" : "일을 마쳤다."}`.replace(": . ", ": ").replace(/\s+/g, " ").trim();
    if (pl) { const ev = workEvent(w, wk, town, g); log(w, text + ev.text, "quiet"); spend(w, Math.max(0, wk.mins - ran), wk.energy); return { text: text + ev.text, q, grade: g, rank: rankDone(q, wk), gave, fin: true }; }
    return { text, q, grade: g, gave };
  }

  // ================================================================ 직업 만들기 (플레이어가 직업·업무를 짠다)
  /* 초안(draft)은 데이터만 담는다. 검사(checkJobDraft)를 통과하고 한 번 시험해 본 뒤 등록(createJob)하면 w.defs에 저장된다.
   * 균형: 만드는 일은 결과물의 값 ≤ 재료 값 + 품삯(시간). 봉사하는 일의 금화는 시간에 비례한다. */
  const JOBMAKE = {
    cost: 20, maxSteps: 5,
    places: [["market", "시장"], ["forge", "대장간"], ["temple", "신전"], ["guild", "길드"], ["inn", "여관"], ["tavern", "주점"], ["fields", "밭"]],
    hats: [["", "없음"], ["straw", "밀짚모자"], ["chef", "요리 모자"], ["cap", "챙 모자"], ["bandana", "두건"], ["hood", "후드"], ["witch", "고깔모자"], ["helmet", "투구"], ["circlet", "화관"]],
    props: [["", "없음"], ["hammer", "망치"], ["staff", "지팡이"], ["sword", "검"], ["basket", "바구니"], ["book", "책"]],
    colors: ["#c8603a", "#d8b84a", "#6a9a4a", "#4a9a8a", "#5a7ad8", "#9a7ad8", "#d89ab8", "#e4e6e8", "#8a6a5a"],
    mins: [30, 60, 90, 120, 180, 240],
    levels: [["쉬움", -0.04], ["보통", 0], ["어려움", 0.08]],
    serve: { // 봉사하는 일의 결과 꼴: 손님 조건과 결과
      pay: { name: "보수를 받는 일", client: "any", fx: (m) => ({ gold: [0.5, Math.round(m / 30 * 10) / 10], rel: 3 }) },
      heal: { name: "아픈 사람 돌보기", client: "sick", fx: (m) => ({ heal: 3, gold: [0.5, Math.round(m / 50 * 10) / 10], rel: 6 }) },
      bond: { name: "외지인과 주민 이어 주기", client: "foreign", fx: (m) => ({ bond: 3, gold: [0.5, Math.round(m / 50 * 10) / 10], rel: 4 }) },
      cheer: { name: "위로하기", client: "any", fx: (m) => ({ rel: 8, gold: [0, Math.round(m / 60 * 10) / 10] }) },
    },
  };
  const itemValue = (bag) => Object.entries(bag || {}).reduce((s, [id, n]) => s + ((ITEMS[id] && (ITEMS[id].sell || (ITEMS[id].price || 3) / 3)) || 1) * n, 0);
  /* 일의 정체: 무엇을 내놓는가. 만드는 일은 결과물, 봉사하는 일은 손님과 결과의 종류.
   * 새 직업은 이 세계에 처음 나오는 일일 때만 만들 수 있다 (이미 누가 하는 일이면 그 직업이 있는 것) */
  const fxKind = (fx) => (!fx ? "" : fx.heal >= 2 ? "heal" : fx.bond ? "bond" : fx.rel >= 8 && !(fx.gold && fx.gold[1] > 2) ? "cheer" : "pay");
  function workSig(wk) {
    if (wk.gives && Object.keys(wk.gives).length) return "make:" + Object.keys(wk.gives).sort().join("+");
    if (wk.effects) { const c = wk.client || "any"; return "serve:" + fxKind(wk.effects) + ":" + (c.startsWith("race:") ? "foreign" : c); }
    return "";
  }
  /** 이 업무와 같은 일을 이미 하는 직업 (없으면 null) */
  function sameWork(w, wk) {
    const sig = workSig(wk);
    if (!sig) return null;
    const x = A.CONTENT.works.find((o) => o.job !== wk.job && JOBS[o.job] && w.jobOpen(o.job) && workSig(o) === sig);
    return x ? { job: JOBS[x.job], work: x } : null;
  }
  function jobDraft(w, addTo) {
    const p = w.player, sk = A.knownSkills(p)[0] || null, J = addTo ? JOBS[addTo] : null;
    return { addTo: addTo || null, name: J ? J.name : "", skill: J ? J.teaches[0] : sk, place: J ? J.workplace : "market", hat: J ? (J.look || {}).hat || "" : "cap", prop: J ? (J.look || {}).prop || "" : "", color: J ? J.color : JOBMAKE.colors[0],
      work: { name: "", mins: 120, kind: "make", needs: {}, gives: {}, serve: "pay", client: "", steps: [{ name: "", tool: "gauge", level: 1 }] }, tried: false };
  }
  /** 초안 검사: 고쳐야 할 것들의 목록 (비면 등록할 수 있다) */
  function checkJobDraft(w, d) {
    const p = w.player, err = [], wd = d.work;
    if (!d.addTo) {
      const nm = (d.name || "").trim();
      if (nm.length < 2 || nm.length > 10) err.push("직업 이름은 2~10자");
      else if (A.CONTENT.jobs.some((j) => j.name === nm)) err.push("이미 있는 직업 이름이다");
      if (!d.skill || !A.knows(p, d.skill)) err.push("기반 기술은 내가 배운 기술이어야 한다");
      if (p.gold < JOBMAKE.cost) err.push(`등록하려면 금화 ${JOBMAKE.cost}닢이 필요하다`);
    } else if (!JOBS[d.addTo] || JOBS[d.addTo].creator !== p.id) err.push("내가 만든 직업에만 업무를 추가할 수 있다");
    const wn = (wd.name || "").trim();
    if (wn.length < 2 || wn.length > 12) err.push("업무 이름은 2~12자");
    if (!wd.steps.length || wd.steps.length > JOBMAKE.maxSteps) err.push(`단계는 1~${JOBMAKE.maxSteps}개`);
    if (wd.steps.some((s) => !toolReady(s.tool))) err.push("사용할 수 없는 조작 방식이 있다");
    if (wd.kind === "make") {
      const nv = itemValue(wd.needs), gv = itemValue(wd.gives), labor = wd.mins / 30;
      if (!Object.keys(wd.gives).length) err.push("제작할 물건을 골라야 한다");
      if (!Object.keys(wd.needs).length) err.push("재료를 하나 이상 골라야 한다");
      if (gv > nv + labor) err.push(`결과물 가격(${Math.round(gv)})이 재료비(${Math.round(nv)})와 보수(${Math.round(labor)})를 넘는다`);
      if (Object.keys(wd.gives).some((id) => wd.needs[id])) err.push("재료와 결과물이 같으면 안 된다");
    }
    if (!d.addTo) { // 새 직업은 처음 나오는 일이어야 한다
      const same = sameWork(w, draftWork(d, "draft", "draft"));
      if (same) err.push(`이미 ‘${same.job.name}’${jo(same.job.name, "이/가").slice(same.job.name.length)} 하는 일이다 (${same.work.name}). 기존에 없던 업무여야 새 직업을 만들 수 있다`);
    }
    return err;
  }
  /** 초안 → 업무 정의 (시험할 때도 쓴다) */
  function draftWork(d, jobId, id) {
    const wd = d.work, S = JOBMAKE.serve[wd.serve] || JOBMAKE.serve.pay;
    const steps = wd.steps.map((s) => ({ name: (s.name || "").trim() || (HANDS[s.tool] || {}).name || s.tool, tool: s.tool, p: { level: s.level, hard: JOBMAKE.levels[s.level][1] } }));
    const wk = { id, job: jobId, name: wd.name.trim(), mins: wd.mins, energy: Math.round(wd.mins / 12), skill: d.skill, steps, hint: "" };
    if (wd.kind === "make") { wk.needs = { ...wd.needs }; wk.gives = { ...wd.gives }; }
    else { wk.client = wd.client || S.client; wk.effects = S.fx(wd.mins); }
    wk.place = d.place;
    return wk;
  }
  /** 등록: 새 직업(또는 내 직업의 새 업무)을 이 세계에 남긴다 */
  function createJob(w, d) {
    const p = w.player, err = checkJobDraft(w, d);
    if (err.length) return { ok: false, text: err[0], errors: err };
    w.defs = w.defs || { jobs: [], works: [] };
    if (d.addTo) {
      const J = JOBS[d.addTo], wk = draftWork(d, J.id, `${J.id}_w${A.CONTENT.works.filter((x) => x.job === J.id).length + 1}`);
      wk.place = J.workplace; w.defs.works.push(wk); A.applyDefs(w);
      return { ok: true, text: `${J.name}의 새 업무를 추가했다: ${wk.name}`, work: wk };
    }
    const id = `p${w.defs.jobs.length + 1}_${w.day}`, nm = d.name.trim();
    const job = { id, name: nm, income: [1.5, 4.5], entry_cost: JOBMAKE.cost, weight: 0, teaches: [d.skill], needKnow: d.skill,
      color: d.color, workplace: d.place, look: { ...(d.hat ? { hat: d.hat } : {}), ...(d.prop ? { prop: d.prop } : {}) }, born: w.day, creator: p.id, from: d.skill };
    const wk = draftWork(d, id, id + "_w1");
    w.defs.jobs.push(job); w.defs.works.push(wk); A.applyDefs(w);
    p.gold -= JOBMAKE.cost;
    const old = JOBS[p.job] ? JOBS[p.job].name : "", from = p.job;
    A.setJob(p, id); p.pioneer = id; p.fame += 3;
    const K = A.KNOW(d.skill);
    w.record("job_born", `${K.name}${jo(K.name, "을/를").slice(K.name.length)} 익힌 ${jo(p.name, "이/가")} 이 세계에 없던 일, ‘${nm}’${jo(nm, "을/를").slice(nm.length)} 스스로 만들었다`, { actor: p.id, town: p.town, imp: 7, wr: 0.8, data: { job: id, from, skill: d.skill, made: true } });
    return { ok: true, text: `이제 나는 이 세계 최초의 ${jo(nm, "이다/다")}.${old ? ` (${old} 일을 그만두었다)` : ""}`, job, work: wk };
  }

  // ================================================================ 건물 안에서
  function seedsOnSale(w) { return Object.entries(CROPS).filter(([, c]) => c.seasons.includes(w.season)).map(([k]) => SEED_OF[k]); }
  /** 파는 값: 그 마을 재고가 넘치면 덜 쳐준다 (상인은 흥정을 잘한다) */
  function sellPrice(w, id) { const p = w.player, t = w.towns[p.town]; return Math.max(1, Math.round(A.stockSellPrice(w, t, id) * (p.job === "merchant" ? 1.3 : 1))); }
  /** 재고로 파는 물건(마을에서 만드는 것)은 재고에 따라, 그 밖(씨앗·만들지 않는 연장)은 정해진 값 */
  const STOCKED = (id) => !id.startsWith("seed") && !["can", "dagger", "sword", "potion", "rope", "rod"].includes(id);
  const buyPrice = (w, t, id) => (STOCKED(id) ? A.stockPrice(w, t, id) : ITEMS[id].price);
  /** 건물의 메뉴. {id, label, hint, ok, why, min, e, arg} */
  /** 지금 이 집 안에 있는 식구 (집 안 자리에 있는 사람) */
  function whoIsHome(w, bd) {
    return residentsOf(w, bd).filter((n) => { const k = walkers.get(n.id); return k && k.inside && Math.hypot(k.x - (bd.door[0] + 0.5), k.y - (bd.door[1] + 0.5)) < 3 && !n.trip && !n.away; });
  }
  /** 그 사람이 지금 들어가 있는 건물 */
  function insideOf(w, id) {
    const k = walkers.get(id); if (!k || !k.inside) return null;
    return MAP.buildings[k.bd] || MAP.buildings.find((b) => b.town === k.town && dist(k.x, k.y, b.door[0] + 0.5, b.door[1] + 0.5) < 3) || null;
  }
  /* 노크: 안에 있는 사람이 제 말로 대답한다. who: 찾아온 사람 (없으면 볼일이 있는 사람 → 어른 → 친한 사람 차례).
   * 돌려줌: 아무도 없으면 null, 아니면 { who, say?, talk?: 나와서 이야기를 들어준다 }. 식사 중이거나 손님이 와 있으면 언제 오라고 하고, 그 시각에 문 앞에 나와 기다린다(e.later) */
  function knock(w, bd, who) {
    const p = w.player, e = ext(w), home = whoIsHome(w, bd), c = w.npcs[who];
    if (c && insideOf(w, who) === bd && !home.includes(c)) home.push(c);   /* 놀러 와 있는 사람 */
    if (!home.length) { spend(w, 2, 0); return null; }
    const want = new Set([...(e.missions || []).filter((m) => !m.done).flatMap((m) => [m.to, m.b, m.target, m.from, m.mentor]), e.ws && e.ws.h && e.ws.h.who]);
    const n = home.includes(c) ? c : home.sort((a, b) => want.has(b.id) - want.has(a.id) || A.isAdult(b) - A.isAdult(a) || A.opinion(b, p.id) - A.opinion(a, p.id))[0], errand = want.has(n.id);
    const op = A.opinion(n, p.id), fam = A.family(p).has(n.id) || p.spouse === n.id || p.lover === n.id, h = hour(w), late = A.asleep(w, n), I = A.illOf(n), kind = n.traits.kindness, L = n.life && n.life.day === w.day ? n.life : null, left = L ? L.until - w.clock : 0;
    spend(w, 2, 0);
    const k = walkers.get(n.id), no = (say) => ({ who: n.id, say });
    const out = () => { if (k) { k.inside = false; k.x = bd.x + bd.w / 2; k.y = bd.door[1] + 0.05; k.path = []; k.goal = null; k.dir = "down"; } };   /* 말을 마치면 goal이 비어 있어 제 발로 돌아간다 */
    if (op < -20 && !errand) { adjust(n, p.id, -1); return no("…볼일 없어요. 가세요."); }   /* 맡긴 일이 있으면 미워도 나온다 */
    if (late && !fam && op < 60) { adjust(n, p.id, -2); return no(h >= 8 && h < 20 ? "밤새 일하고 이제 누웠어요… 저녁에 와요." : "이 시간에 누구예요…? 내일 와요."); }
    if (I && I !== A.ILLS.cold && !fam && !errand) return no(`${I.hurt ? "다쳐서 누워 있어요" : `${jo(I.name, "이/가")} 들어서 누워 있어요`}… 다음에 와 줄래요?`);
    if (!A.isAdult(n) && !errand && !fam) { out(); return no("지금 집에 어른이 없어요."); }
    const inv = (e.missions || []).find((m) => !m.done && m.type === "visit" && m.to === n.id && m.day === w.day && h < m.start);
    if (inv) { out(); return no(`${Math.floor(inv.start)}시에 보기로 했잖아요. 이따 봐요!`); }
    const mine = n.house === A.houseId(bd.town, bd.hid);
    if (mine && (fam || op >= 40) && !late) {   /* 들어오라고 한다: 한 시간 반 동안 이 집에 들어갈 수 있다 */
      const start = Math.floor(h * 2) / 2; out();
      e.missions.push({ id: ++e.msSeq, type: "visit", to: n.id, town: bd.town, hid: bd.hid, day: w.day, start, until: Math.min(start + 1.5, 22), reward: 0, got: 0, done: false, knocked: true });
      return no(`${p.name}! 마침 잘 왔어요. 들어와요.`);
    }
    const pal = L && L.with !== undefined && w.npcs[L.with] && insideOf(w, L.with) === bd;
    const busy = left > 10 && !late && (L.act === "meal" ? "식사 중이에요." : L.act === "social" && pal ? (mine ? "손님이 와 있어요." : "놀러 와 있어요.") : "");
    out();
    if (!busy) return { who: n.id, talk: true, say: late ? "…무슨 일이에요, 이 시간에?" : undefined };
    if (kind > 0.6 || (errand && kind > 0.35)) return { who: n.id, talk: true, say: `${busy.replace("이에요.", "이었어요.").replace("있어요.", "있었어요.")} 무슨 일이에요?` };
    const min = left <= 40 ? 30 : Math.max(1, Math.round(left / 60)) * 60;
    if (A.asleepAt(A.clockOf(w, n), h + min / 60)) return no(`${busy} 오늘은 늦었으니 내일 봐요.`);
    e.later = { id: n.id, at: absMin(w) + min, x: bd.door[0], y: bd.door[1] };
    return no(`${busy} ${min === 30 ? "30분" : `${min / 60}시간`} 뒤에 봐요.`);
  }
  /** 이따 보자고 한 사람: 그 시각이 되면 문 앞에 나와 한 시간 기다린다 */
  function laterTick(w) {
    const e = ext(w), L = e.later, k = L && walkers.get(L.id), n = L && w.npcs[L.id]; if (!L || absMin(w) < L.at) return;
    if (!k || !n.alive || n.trip || n.away || n.at_war || n.jail > 0 || absMin(w) >= L.at + 60) { if (k && k.come && k.come.later) k.come = null; e.later = null; return; }
    if (!k.come) { beckon(w, L.id, L.x, L.y, "down"); k.come.later = true; }
  }
  /** 사람 손으로 기르거나 만드는 물건인가 (작물, 업무·제작의 결과물) */
  /** 모자란 재료가 어디서 나는지 짧게: ' · 원석은 바위에서 찾기' */
  function whereFrom(w, id) {
    const g = id && root.Story && root.Story.gatherGoal ? root.Story.gatherGoal(w, id) : null;
    if (g && g.label) return ` · ${g.label}`;
    const pl = id && w.player && placeOf(w.player.town, "market"), st = pl && (w.towns[w.player.town].stock || {})[id];
    return st > 0 || (id && ITEMS[id] && ITEMS[id].price) ? " · 시장에서 살 수 있다" : "";
  }
  /** 시장에 내놓을 개수: 연장은 내가 만든 것만 (손에 쥔 연장까지 팔아 버리지 않게) */
  function sellCount(w, id) { const e = ext(w), n = e.inv[id] || 0; return ITEMS[id] && ITEMS[id].tool ? Math.min(n, (e.made || {})[id] || 0) : n; }
  /** 내가 기르거나 만든 물건을 센다 (선물로 받은 것과 가르려고) */
  function made(w, id, k) { const e = ext(w); e.made = e.made || {}; e.made[id] = (e.made[id] || 0) + k; }
  function buildingMenu(w, pl) {
    const p = w.player, e = ext(w), v = [];
    const add = (o) => {
      if (o.ok === undefined) o.ok = true;
      /* 졸린 때를 넘기면 기력이 더 빠진다(spend): 메뉴에선 할 수 있다더니 하고 나면 쓰러지던 것 */
      const late = o.min && w.clock + o.min >= tiredAt(w) ? o.min * 0.12 : 0, need = (o.e > 0 ? o.e * coldK(w) : 0) + late;
      if (need > 0 && p.energy <= need) { o.ok = false; o.why = p.energy < (o.e || 0) ? "기력이 없다" : "지금 하면 쓰러진다"; }
      v.push(o);
    };
    const shut = shutWhy(w, pl); if (shut) { add({ id: "shut", label: "들어갈 수 없다", ok: false, why: shut }); return v; }
    armyMenu(w, pl, add);
    { const B = pl.kind === "guild" ? boxAt(w, pl.town) : null; if (B && B.sum > 0) add({ id: "box", label: `보수 받기 (금화 ${B.sum})`, min: 0, e: 0, hint: B.list.map(([k, v]) => `${k} ${v}닢`).join(" · ") });
      const T = tillAt(w, pl.town); if ((T.gold > 0 || T.grain > 0) && tillPlaces(w, pl.town).includes(pl.kind)) add({ id: "till", label: `정산하기 (${[T.gold > 0 ? `금화 ${T.gold}` : "", T.grain > 0 ? `밀 ${T.grain}` : ""].filter(Boolean).join(" · ")})`, min: 0, e: 0, hint: "일터에 모인 수입" }); }
    if (pl.kind === "camp" || pl.kind === "guild" || pl.kind === "post") { const N = w.natWar, side = natSide(w);
      if (side && (pl.kind === "post" || (pl.kind === "guild" && A.frontTown(N, side) === pl.town))) add({ id: "skirmish", label: "국경 싸움에 출전하기", min: 240, e: 25, hint: `${A.nationName(w, side)} 편 · 상대는 ${battleStyleName(battleStyle(w, side === N.a ? N.b : N.a))}${weaponDmg(w) > 1 ? "" : " · 무기 없음"}`, ok: p.health > 3 && !A.illOf(p), why: "몸 상태가 좋지 않다" }); }
    if (pl.kind === "post") return v;
    if (pl.kind === "station") {
      for (const c of recipes(w).filter((c) => c.r.station === pl.station && !c.unknown)) {
        const r = c.r, it = ITEMS[r.out];
        add({ id: "craft:" + r.id, label: `${it.name} ${c.half ? "이어서 제작" : "제작"}`, min: r.mins, e: r.energy || 0, hint: `${Object.entries(r.needs).map(([id, n]) => `${ITEMS[id].name} ${Math.min(haveN(w, id), n)}/${n}`).join(" · ")}`, ok: c.ok, why: c.lack.length ? `부족한 재료: ${c.lack.join(", ")}` : c.where || "" });
      }
      return v;
    }
    const myWorks = [...A.worksOf(p.job), ...(p.side && p.side !== p.job ? A.worksOf(p.side).filter((x) => x.steps || x.hand) : [])].filter((x) => A.workOpen(w, x)).map((x) => withGear(w, x));
    if (e.round && e.round.town === pl.town && e.round.place === pl.kind) {
      add({ id: "wk_auto:" + e.round.wid, label: `${e.round.name} 자동 완료`, min: 0, e: 0, hint: "직접 돌지 않고 자동으로 끝낸다" });
      add({ id: "round:cancel", label: `${e.round.name} 그만두기`, min: 0, e: 0, hint: `진행 상황: ${e.round.i}/${e.round.spots.length}` });
    }
    if (e.ws && e.ws.town === pl.town && e.ws.place === pl.kind) add({ id: "ws:cancel", label: `${e.ws.name} 그만두기`, min: 0, e: 0, hint: e.ws.hand ? "" : wsHud(w) });
    const wkTag = (wk) => [wk.route ? `${wk.route}곳 방문` : "", ...Object.keys(matNeeds(w, wk)).filter((id) => A.MATS[id]).map((id) => ITEMS[id].name)].filter(Boolean).join(" · ");
    for (const wk of myWorks.filter((x) => x.place === pl.kind)) {
      if (pl.kind === "fields" && pl.town !== p.town) { add({ id: "locked", label: `${wk.name}`, ok: false, why: `${w.towns[pl.town].name} 사람들의 공동 밭이다` }); continue; } // 남의 마을 밭에서는 일하지 않는다
      const lack = Object.entries(matNeeds(w, wk)).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - (e.inv[id] || 0)}`);
      const client = clientFor(w, pl, wk);
      const busyR = (e.round && e.round.wid === wk.id) || (e.ws && e.ws.wid === wk.id), none = workNone(w, pl, wk);
      add({ id: "wk:" + wk.id, label: e.ws && e.ws.wid === wk.id ? `${wk.name} (진행 중)` : busyR ? `${wk.name} (진행 중 ${e.round.i}/${e.round.spots.length})` : wkTag(wk) ? `${wk.name} · ${wkTag(wk)}` : wk.name, min: wk.mins, e: wk.energy, hint: [wk.hint, client ? `손님 ${client.name}` : "", handWork(wk) && toolDull(w) ? "도구가 무디다 · 대장간에서 수리하자" : "", wk.needs ? `재료 ${Object.entries(wk.needs).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(", ")}` : ""].filter(Boolean).join(" · "),
        ok: !busyR && workReady(wk) && !lack.length && (!wk.client || !!client) && !none, why: none && !busyR ? none : busyR ? (e.ws && e.ws.wid === wk.id ? wsHint(w) : `길 안내를 따라 ${e.round.spots[e.round.i] ? e.round.spots[e.round.i].label : "다음 곳"}으로 걸어가자`) : lack.length ? `재료가 부족하다: ${lack.join(", ")}${whereFrom(w, Object.keys(wk.needs).find((id) => !has(w, id, wk.needs[id])))}` : wk.client && !client ? "지금 이 마을엔 이 일을 맡길 손님이 없다" : "아직 할 수 없는 일이다", work: wk, client });
    }
    /* 일터 설비 (일의 고리 2단계): 내 직업이 만드는 설비는 내 일터에서 손수. 남이 만드는 것은 그 장인의 일터(대장간 · 길드)로 찾아가 안에서 일하는 사람에게 맞춘다 */
    const myL = myPlace(w, p), gears = gearsFor(p.job).filter((x) => !(myL && (myL.gear || []).includes(x)));
    const selfG = gears.filter((x) => selfMade(GEAR[x], p.job)), ordG = gears.filter((x) => !selfMade(GEAR[x], p.job) && A.JOBS[GEAR[x].maker].workplace === pl.kind);
    if (pl.town === p.town && (selfG.length && myWorks.some((x) => x.place === pl.kind) || ordG.length)) {
      if (!myL) add({ id: "gear:none", label: "설비 설치", ok: false, why: `${jo(A.LEASE_NAME[A.ownKind(p.job)], "을/를")} 빌려야 설비를 설치할 수 있다` });
      else for (const gid of myWorks.some((x) => x.place === pl.kind) ? [...selfG, ...ordG] : ordG) {
        const gd = GEAR[gid], wait = (e.gearOrders || []).find((o) => o.id === gid);
        if (wait) { add({ id: "gear:wait:" + gid, label: `${gd.name} (제작 중)`, ok: false, why: `${Math.max(1, wait.due - w.day)}일 뒤에 도착한다` }); continue; }
        if (selfMade(gd, p.job)) {
          const half = halfOf(w, "gear:" + gid), lack = half ? null : Object.entries(gd.needs).find(([k, n]) => !has(w, k, n));
          add({ id: "gear:make:" + gid, label: `${gd.name} ${half ? "이어서" : "직접"} 제작`, min: 90, e: 8, hint: `${gd.hint} · 재료 ${needText(gd.needs)}`, ok: !lack,
            why: lack ? `${ITEMS[lack[0]].name} ${lack[1] - (e.inv[lack[0]] || 0)}개가 부족하다${whereFrom(w, lack[0]) || ` · ${(sourcesOf(w, lack[0])[0] || "").split(":")[0]}`}` : "" });
        } else {
          const mk = makerAt(w, pl, gd.maker), jn = A.JOBS[gd.maker].name;
          add({ id: "gear:order:" + gid, label: `${gd.name} 제작 의뢰 (금화 ${gd.price})`, min: 10, e: 0, hint: `${gd.hint} · ${mk ? `${jn} ${mk.name}` : jn} · 사흘 걸린다`, ok: !!mk && p.gold >= gd.price,
            why: mk ? "금화가 부족하다" : makerIn(w, pl.town, gd.maker) ? `${jo(jn, "이/가")} 지금 ${pl.name || "일터"}에서 일하고 있지 않다` : `이 마을에 ${jo(jn, "이/가")} 없다` });
        }
      }
    }
    if (myL && pl.town === p.town && myWorks.some((x) => x.place === pl.kind)) for (const gid of myL.gear || []) {   /* 들인 설비: 누가 만들었나 */
      const gd = GEAR[gid], b = (myL.gearBy || {})[gid], g = b && A.GRADES.find((x) => x.id === b.q), mk = b && (b.by === p.id ? null : w.npcs[b.by]);
      if (!gd || !gearsFor(p.job).includes(gid)) continue;
      const who = !b ? "" : b.by === p.id ? (g.id === "master" ? " · 내 걸작" : ` · 직접 만든 ${g.name} 것`) : mk ? (g.id === "master" ? ` · ${mk.name}의 걸작` : ` · ${jo(mk.name, "이/가")} 만든 ${g.name} 것`) : "";
      add({ id: "gear:have:" + gid, label: gd.name + who, ok: false, why: gd.hint });
    }
    if (myWorks.some((x) => x.place === pl.kind)) for (const [i, j] of (e.gearJobs || []).entries()) {   /* 맡은 설비 주문 */
      const n = w.npcs[j.for], gd = GEAR[j.gid], half = halfOf(w, `gear:${j.gid}:${j.for}`), lack = half ? null : Object.entries(gd.needs).find(([k, c]) => !has(w, k, c));
      add({ id: "gear:deliver:" + i, label: `${n.name}의 ${gd.name} ${half ? "이어서 제작" : "제작"} (금화 ${j.price})`, min: 90, e: 8, hint: `재료 ${needText(gd.needs)} · ${Math.max(0, j.due - w.day)}일 남음`, ok: !lack && pl.town === n.town,
        why: lack ? `${ITEMS[lack[0]].name} ${lack[1] - (e.inv[lack[0]] || 0)}개가 부족하다${whereFrom(w, lack[0])}` : `${w.towns[n.town].name}의 일터에서 만든다` });
    }
    // 일손이 여러 일을 거들어 보는 동안: 지금 차례인 남의 일을 그 일터에서 해 본다
    const tr = root.Story && root.Story.trialWork ? root.Story.trialWork(w) : null;
    if (tr && tr.place === pl.kind && pl.town === p.town && !myWorks.some((x) => x.id === tr.id)) {
      const lack = Object.entries(matNeeds(w, tr)).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - (e.inv[id] || 0)}`), client = tr.client ? A.workClient(w, p, tr) : null;
      const busyR = (e.round && e.round.wid === tr.id) || (e.ws && e.ws.wid === tr.id);
      add({ id: "wk:" + tr.id, label: busyR ? `${tr.name} (진행 중)` : [`${tr.name} 체험`, wkTag(tr)].filter(Boolean).join(" · "), min: tr.mins, e: tr.energy, hint: `${JOBS[tr.job].name}의 일${client ? ` · 손님 ${client.name}` : ""}`, ok: !busyR && workReady(tr) && !lack.length && (!tr.client || !!client) && !workNone(w, pl, tr), why: busyR ? `길 안내를 따라 걸어가자` : workNone(w, pl, tr) || (lack.length ? `재료가 부족하다: ${lack.join(", ")}` : "지금은 손님이 없다"), work: tr, client });
    }
    // 이웃 부탁(type: "work"): 농부가 아니어도 그 마을 공동 밭 등에서 거들기 업무가 열린다
    for (const { wk, m } of (root.Story && root.Story.favorWorks ? root.Story.favorWorks(w, pl) : [])) {
      if (v.some((x) => x.id === "wk:" + wk.id)) continue;
      if (wk.who !== undefined) { add({ id: "wk:" + wk.id, label: `${wk.name} · ${w.npcs[wk.who].name}`, min: wk.mins, e: wk.energy, hint: "상처를 살피고 붕대를 감는다", ok: workReady(wk), work: wk }); continue; }
      const lack = Object.entries(matNeeds(w, wk)).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - (e.inv[id] || 0)}`), client = clientFor(w, pl, wk);
      const who = w.npcs[m.from] ? w.npcs[m.from].name : "이웃";
      add({ id: "wk:" + wk.id, label: `${wk.name} 돕기${wkTag(wk) ? ` · ${wkTag(wk)}` : ""}`, min: wk.mins, e: wk.energy, hint: `${who}의 부탁${client ? ` · 손님 ${client.name}` : ""}`, ok: workReady(wk) && !lack.length && (!wk.client || !!client) && !workNone(w, pl, wk), why: workNone(w, pl, wk) || (lack.length ? `재료가 부족하다: ${lack.join(", ")}` : "지금은 손님이 없다"), work: wk, client });
    }
    const jobsHere = A.CONTENT.jobs.filter((j) => (j.workplace || "square") === pl.kind && !j.hidden && !j.tower && w.jobOpen(j.id) && jobReady(j)).map((j) => j.id);
    // 부업: 이 일터의 직업 기술을 안다면, 지금 직업은 그대로 두고 그 일도 맡는다
    for (const j of jobsHere) if (j !== p.job && j !== p.side && (JOBS[j].teaches || []).some((k) => A.knows(p, k)) && A.worksOf(j).some((x) => (x.steps || x.hand) && workReady(x)))
      add({ id: "side:" + j, label: `${JOBS[j].name} 일을 부업으로 삼기`, min: 0, e: 0, hint: `${JOBS[p.job].name} 일은 그대로 하면서 ${JOBS[j].name}의 업무도 맡는다` });
    for (const j of jobsHere) if (j !== p.job) {
      const c = p.job === "hand" ? 0 : JOBS[j].entry_cost, nk = JOBS[j].needKnow, known = !nk || A.knows(p, nk); /* 일손이 처음 정하는 일은 밑천을 받지 않는다 */
      if (!known && pl.kind === "inn" && p.home === pl.town) continue;   /* 내 방 침대에서 아직 못 하는 직업까지 늘어놓지 않는다 */
      add({ id: "job:" + j, label: `${JOBS[j].name}${c ? ` 되기 (금화 ${c})` : " 되기"}`, min: 60, e: 5, hint: p.job === "hand" ? "첫 직업은 돈이 들지 않는다. 나중에 바꿀 때는 값을 낸다" : "직업을 바꾼다", ok: p.gold >= c && known, why: !known ? `‘${A.KNOW(nk).name}’${jo(A.KNOW(nk).name, "을/를").slice((A.KNOW(nk).name).length)} 알아야 한다` : `금화 ${c}닢이 필요하다` });
    }
    // 아직 이 세계에 없는 직업: 드는 지식이 없으면 찾는 사람이 있을 때, 지식이 들면 그것을 알 때 내가 처음 시작할 수 있다
    for (const j of A.CONTENT.jobs) if (j.emerge && j.emerge.demand && !w.jobOpen(j.id) && (j.workplace || "square") === pl.kind && (j.needKnow ? A.knows(p, j.needKnow) : p.job !== "hand" && (A.jobNeed(w, j) >= 1 || (p.dream && p.dream.job === j.id))))
      add({ id: "pioneer:" + j.id, label: `이 세계 최초의 ${jo(j.name, "이/가")} 되기`, min: 60, e: 5, hint: j.needKnow ? `‘${A.KNOW(j.needKnow).name}’${jo(A.KNOW(j.needKnow).name, "을/를").slice((A.KNOW(j.needKnow).name).length)} 아는 내가 처음으로 이 일을 시작한다` : "아직 아무도 하지 않는 일", ok: !!j.needKnow || A.jobNeed(w, j) >= 1, why: "아직 찾는 사람이 드물다" });
    if (pl.kind === "house") {
      const bd = MAP.buildings[pl.b], ms = (e.missions || []).filter((m) => !m.done && !m.ready && m.type === "build" && m.town === pl.town && m.hid === bd.hid);
      for (const m of ms) {
        const lack = !m.started ? Object.entries(m.needs).filter(([id, n]) => !has(w, id, n)).map(([id, n]) => `${ITEMS[id].name} ${n - (e.inv[id] || 0)}`) : [];
        if (!m.started) add({ id: "build:" + m.id, label: "공사 시작하기", min: 0, e: 0, hint: `${m.desc} · 재료 ${Object.entries(m.needs).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(", ")}`, ok: !lack.length, why: `재료가 부족하다: ${lack.join(", ")}` });
      }
      const inv = inviteAt(w, bd), inside = insideBuilding(w) === bd;
      if (inv && inside) {
        const host = w.npcs[inv.to];
        add({ id: "visit:tea", label: `${jo(host.name, "과/와")} 차 마시기`, min: 60, e: -5, hint: "더 가까워진다. 속 이야기를 들을지도 모른다" });
        if (hour(w) >= 17) add({ id: "visit:meal", label: "저녁 대접받기", min: 60, e: 0, hint: "배를 채우고 기력 +25", ok: !inv.ate, why: "이미 배불리 먹었다" });
        add({ id: "visit:look", label: "집 구경하기 (10분)", min: 10, e: 0, hint: "집을 칭찬한다", ok: !inv.looked, why: "이미 구경했다" });
        if (hour(w) >= 20.5 && (host.lover === p.id || host.spouse === p.id || A.opinion(host, p.id) >= 70)) add({ id: "visit:stay", label: "하룻밤 묵어가기", min: 0, e: 0, hint: "이 집에서 자고 간다" });
      } else if (inv && !inside) add({ id: "locked", label: `${w.npcs[inv.to].name}의 집 (초대받음)`, ok: false, why: "문으로 걸어 들어가면 된다" });
      const bi = breakinAt(w, bd);
      if (bi && inside) { add({ id: "steal:rummage", label: "서랍 뒤지기 (20분)", min: 0, e: 0, hint: sleepersIn(w, bd).length ? "자는 사람이 깰 수도 있다" : "아무도 없다", ok: !bi.looted, why: "이미 다 뒤졌다" }); add({ id: "steal:leave", label: "조용히 빠져나가기", min: 0, e: 0, hint: "" }); }
      const home = whoIsHome(w, bd);
      if (!inv && !bi && !inside && home.length) add({ id: "knock", label: "노크하기", min: 0, e: 0, hint: `집에 ${home.length === 1 ? home[0].name : `${home[0].name} 등 ${home.length}명`}이 있는 것 같다` });
      if (!inv && !bi && !inside) add({ id: "steal:breakin", label: "몰래 들어가기 (10분)", min: 0, e: 3, hint: isNight(w) ? "밤이라 거리엔 사람이 적다. 들키면 수배된다" : "대낮이다. 지나가는 사람이 볼 수 있다" });
      if (!ms.length && !inv && !bi) add({ id: "locked", label: "남의 집이다", ok: false, why: p.job === "builder" ? "집주인에게 ‘고칠 데 없어요?’라고 물어 일을 받아 보자" : "문이 잠겨 있다" });
    }
    if (pl.kind === "guild") { const dv = devOf(w, pl.town), pj = dv.proj;   /* 마을 발전: 게시판의 공사 구인 (docs/TOWN_GROWTH.md 5) */
      if (pj && pj.started) add({ id: "dev:site", label: `공사장으로 가기 · ${DEV_FAC[pj.fac].st[pj.to - 1]}`, min: 0, e: 0, hint: `하루 보수 금화 ${Math.round(siteRate(siteOf(w, "dev:" + pl.town)) * PART)}닢` }); }
    if (pl.kind === "tailor") {   /* 재봉 가게 (docs/TAILOR.md 6): 재봉사가 아니면 제작 의뢰 */
      const t = tailorOf(w, pl.town), o = ordersOf(w).find((x) => x.town === pl.town);
      if (p.job !== "tailor") add({ id: "tailor:order", label: t ? `옷 맞추기 (금화 ${tailorPrice(t)})` : "옷 맞추기", min: 0, e: 0, hint: "모양 · 무늬 · 색을 골라 주문한다. 이틀 뒤에 완성된다", ok: !!t && !o, why: !t ? "재봉사가 없다" : "주문한 옷을 먼저 찾아야 한다" });
      if (p.job === "tailor") { const ro = ext(w).rackOrder, cur = racksOf(w, pl.town), st = RACK_STEPS[cur], bld = rackBuilder(w, pl.town);
        if (ro && ro.town === pl.town) add({ id: "tailor:racks", label: `진열 칸 늘리기 (공사 중)`, ok: false, why: `${ro.until - w.day}일 뒤에 끝난다` });
        else if (st) add({ id: "tailor:racks", label: `진열 칸 늘리기 ${cur}→${st.to} (금화 ${st.gold} · 나무 ${st.wood})`, min: 0, e: 0, hint: bld ? `목수 ${bld.name}에게 맡긴다. 이틀 걸린다` : "", ok: !!bld && !ro && p.gold >= st.gold && has(w, "wood", st.wood), why: !bld ? "맡길 목수가 없다" : ro ? "다른 공사가 진행 중이다" : p.gold < st.gold ? "금화가 부족하다" : "나무가 부족하다" }); }
      if (p.job === "tailor") add({ id: "tailor:job", label: "재봉사 업무 (주문 · 진열대)", min: 0, e: 0, hint: "주문을 받아 도안을 그리고, 진열대에 걸어 판다" }, { id: "tailor:draw", label: "도안 그리기", min: 0, e: 0, hint: "기본 옷에 무늬를 그린다" });
      if (p.job !== "tailor" && t) add({ id: "tailor:woolhat", label: "털모자 맞추기 (털실 1 · 금화 8)", min: 0, e: 0, hint: "겨울 추위를 막는다", ok: has(w, "yarn", 1) && p.gold >= 8, why: has(w, "yarn", 1) ? "금화가 부족하다" : "털실이 없다" });
      if (t && t !== p && (p.wear || 0) >= 1) add({ id: "tailor:renew", label: `입은 옷 새로 맞추기 (금화 ${A.clothAsk(t)})`, min: 30, e: 0, hint: "같은 모양 · 같은 색으로", ok: !!makerAt(w, pl, "tailor") && p.gold >= A.clothAsk(t), why: p.gold < A.clothAsk(t) ? "금화가 부족하다" : "재봉사가 지금 가게에 없다" });
      if (o) add({ id: "tailor:pickup", label: "맞춘 옷 찾기", min: 0, e: 0, hint: "주문한 옷을 받는다", ok: w.day >= o.ready, why: `${o.ready - w.day}일 뒤에 완성된다` });
    }
    if (pl.kind === "stall") {   /* 장날 노점 */
      if (!stallOpen(w, pl.town)) { const N = A.marketEvery(w, pl.town); add({ id: "stall:closed", label: "닫힌 노점", ok: false, why: isMarketDay(w, pl.town) ? "8시~18시에 연다" : `장날까지 ${N - (w.day % N)}일 남았다` }); return v; }
      for (const g of stallGoods(w, pl.town, pl.i)) add({ id: `stall:${g.id}`, label: `${ITEMS[g.id].name} 구매 (금화 ${g.price})`, min: 0, e: 0, hint: String(g.src) === String(pl.town) ? "장날 가격" : `${w.towns[g.src].name}에서 온 물건`, ok: p.gold >= g.price, why: "금화가 부족하다" });
      return v;
    }
    if (pl.kind === "market") {
      add({ id: "market:open", label: "거래하기", min: 0, e: 0, hint: "물건을 사고판다" });
      const tw = w.towns[pl.town], st = tw.stock || {}; seeSrc(w, tw);
      for (const id of Object.keys(st).filter((id) => ITEMS[id] && STOCKED(id) && st[id] > 0).sort((a, b) => st[b] - st[a])) {   /* 시장 수첩(marketGoods)에 보이는 것은 모두 살 수 있다 */
        const pr = buyPrice(w, tw, id); add({ id: "buy:" + id, label: `${ITEMS[id].name} 구매 (금화 ${pr})`, min: 0, e: 0, hint: `이 마을 재고 ${st[id]}개${(tw.veins || []).includes(id) ? " · 이 마을의 특산물" : ""}${A.sigOf(w, tw.id, id) ? ` · ${A.sigOf(w, tw.id, id).name}네 것이 유명해졌다` : ""}`, ok: p.gold >= pr, why: "금화가 부족하다" });
      }
      if (!(st.bread > 0)) add({ id: "soldout:bread", label: "빵 (품절)", ok: false, why: "빵집에서 아직 굽지 않았다" });
      for (const id of ["rope", "rod"]) add({ id: "buy:" + id, label: `${ITEMS[id].name} 구매 (금화 ${ITEMS[id].price})`, min: 0, e: 0, hint: ITEMS[id].hint, ok: p.gold >= ITEMS[id].price, why: "금화가 부족하다" });
      for (const id of seedsOnSale(w)) add({ id: "buy:" + id, label: `${ITEMS[id].name} 구매 (금화 ${ITEMS[id].price})`, min: 0, e: 0, hint: id.startsWith("seed") ? `${CROPS[ITEMS[id].seed].days}일이면 자란다` : "먹으면 기력을 회복한다", ok: p.gold >= ITEMS[id].price, why: "금화가 부족하다" });
      const sell = Object.keys(e.inv).filter((id) => ITEMS[id] && ITEMS[id].sell && (!ITEMS[id].tool || sellCount(w, id) > 0));
      const ms = myShopHere(w, pl.town);   /* 내 노점 · 공방: 내가 값을 부른다 (지시서 027) */
      if (ms) {
        for (const [id, g] of Object.entries(ms.items)) if (ITEMS[id]) {
          add({ id: "myshop:up:" + id, label: `${ITEMS[id].name} ${g.n}개 · 가격 올리기 ${g.price}→${g.price + 1}`, min: 0, e: 0, hint: `이 마을 시세 ${buyPrice(w, w.towns[pl.town], id)}` });
          add({ id: "myshop:down:" + id, label: `${ITEMS[id].name} 가격 내리기 ${g.price}→${Math.max(1, g.price - 1)}`, min: 0, e: 0, hint: "싸면 빨리 팔린다", ok: g.price > 1, why: "더 내릴 수 없다" });
          add({ id: "myshop:take:" + id, label: `${ITEMS[id].name} 회수`, min: 0, e: 0, hint: "가방에 넣는다" });
        }
        for (const id of sell.filter((x) => !ms.items[x])) add({ id: "myshop:put:" + id, label: `${ITEMS[id].name} ×${sellCount(w, id)} 내 ${A.LEASE_NAME[ms.kind]}에 진열하기`, min: 0, e: 0, hint: `처음 가격은 이 마을 시세 ${buyPrice(w, w.towns[pl.town], id)}` });
      }
      for (const id of sell) add({ id: "sell:" + id, label: `${ITEMS[id].name} 판매 ×${sellCount(w, id)} (개당 ${sellPrice(w, id)})`, min: 0, e: 0, hint: ITEMS[id].tool ? "내가 만든 것만 판다" : "전부 판다" });
    }
    if (pl.kind === "forge") {
      const tw = w.towns[pl.town], st = tw.stock || {};
      for (const id of ["hoe", "can", "axe", "dagger", "sword"]) if (!e.inv[id]) {
        if (STOCKED(id) && !(st[id] > 0)) { add({ id: "soldout:" + id, label: `${ITEMS[id].name} (품절)`, ok: false, why: "대장간에 재고가 없다. 대장장이가 만들어야 한다" }); continue; }
        const nx = (tw.named || []).find((x) => x.id === id);
        add({ id: "buy:" + id, label: `${ITEMS[id].name} 구매 (금화 ${nx ? Math.round(buyPrice(w, tw, id) * (1 + A.nameBonus(w, nx))) : buyPrice(w, tw, id)})`, min: 0, e: 0, hint: nx ? `${A.namedText(w, nx)} · 재고 ${st[id]}개` : ITEMS[id].hint + (STOCKED(id) ? ` · 재고 ${st[id]}개` : ""), ok: p.gold >= buyPrice(w, tw, id), why: "금화가 부족하다" });
      }
      const self = p.job === "blacksmith", smh = self ? null : makerAt(w, pl, "blacksmith"), away = makerIn(w, pl.town, "blacksmith") ? "대장장이가 지금 대장간에서 일하고 있지 않다" : "이 마을에 대장장이가 없다";
      if ((e.wear || 0) >= 5) {   /* 내 연장: 손일마다 닳는다. 대장장이는 제 손으로, 아니면 대장장이에게 맡긴다 */
        const v = smh ? A.fixAsk(smh) : 0;
        add({ id: "toolfix", label: self ? "내 도구 수리" : `도구 수리 (금화 ${v})`, min: 30, e: self ? 4 : 0, hint: `마모도 ${Math.min(A.TOOL_LIFE, Math.round(e.wear))}/${A.TOOL_LIFE}`, ok: self || (!!smh && p.gold >= v), why: smh ? "금화가 부족하다" : away });
      }
      if (!e.sharp) add({ id: "sharpen", label: self ? "무기 연마" : "무기 연마 (금화 10)", min: 30, e: self ? 4 : 0, hint: "무기 공격력이 오른다", ok: self || (!!smh && p.gold >= 10), why: smh ? "금화가 부족하다" : away });
    }
    if (pl.kind === "tavern") {
      { const tm = A.tavernOffer(w, pl.town, p);   /* 주점 밥: 그날 일한 요리사가 부르는 값 (주민과 같은 길, 지시서 022) */
        const sg = tm && tm.cook.sig;   // 요리사네 대표 음식이면 그것이 나온다
        add({ id: "meal", label: sg ? `${tm.cook.name}네 ${sg.dish} (금화 ${tm.price})` : tm ? `따뜻한 식사 (금화 ${tm.price})` : "따뜻한 식사", min: 40, e: 0, hint: sg ? "한 끼 식사 · 기력 +40 · 유명한 음식" : "한 끼 식사 · 기력 +30", ok: !!tm, why: tm ? "" : "오늘은 일하는 요리사가 없다" }); }
      const L = company(w, pl), alone = !!L && !L.length;
      add({ id: "cook", label: "고기 스튜 주문 (고기 2, 금화 2)", min: 30, e: 0, hint: "든든한 스튜를 얻는다", ok: !!A.tavernOffer(w, pl.town, p) && has(w, "meat", 2) && p.gold >= 2, why: A.tavernOffer(w, pl.town, p) ? "고기 2개와 금화 2닢이 필요하다" : "오늘은 일하는 요리사가 없다" });
      add({ id: "drink", label: "술 한 잔 (금화 2)", min: 60, e: 2, hint: "옆자리 사람에게 소문을 듣는다", ok: p.gold >= 2 });
      add({ id: "prices", label: "다른 마을 시세 묻기 (금화 2)", min: 30, e: 1, hint: "가까운 두 마을의 물건 값", ok: p.gold >= 2 && !alone, why: alone ? "주점에 아무도 없다" : "금화가 부족하다" });
      add({ id: "treat", label: "모두에게 한턱내기 (금화 15)", min: 60, e: 4, hint: "마을 사람들과 가까워지고 명성이 오른다", ok: p.gold >= 15 && !alone, why: alone ? "주점에 아무도 없다" : "금화가 부족하다" });
      add({ id: "story", label: "내가 아는 이야기 들려주기", min: 60, e: 4, hint: "소문을 퍼뜨린다", ok: !alone && !!tale(w), why: alone ? "주점에 아무도 없다" : "들려줄 만한 이야기가 없다" });
    }
    if (pl.kind === "temple") {
      add({ id: "heal", label: "치료받기 (금화 4)", min: 30, e: 0, hint: "체력을 회복한다", ok: p.gold >= 4 && p.health < 10, why: p.health >= 10 ? "다친 데가 없다" : "금화가 모자란다" });
      add({ id: "buy:potion", label: "치유 물약 구매 (금화 15)", min: 0, e: 0, hint: "언제든 마시면 체력 +5", ok: p.gold >= 15 });
      if (p.job === "alchemist") add({ id: "brew", label: halfOf(w, "brew") ? "물약 이어서 제조" : "물약 제조 (약초 3)", min: 60, e: 8, hint: "치유 물약 2개", ok: !!halfOf(w, "brew") || has(w, "herb", 3), why: "약초 3개가 필요하다" });
      add({ id: "pray", label: "기도하기", min: 30, e: -5, hint: "마음이 차분해진다" });
    }
    if (pl.kind === "ranch") {   // 공동 우리: 목동에게서 가축을 사고 판다 (docs/RANCH.md 8)
      const hd = townHerder(w, pl.town), open = herdUnlocked(w, pl.town), mk = myPenKey(w), mine = mk ? herdOf(w, mk) : [];
      if (!open) add({ id: "herd:locked", label: "가축 구매", ok: false, why: hd ? `${jo(hd.name, "과/와")} 더 친해져야 살 수 있다` : "목동이 없다" });
      else if (!mk) add({ id: "herd:nopen", label: "가축 구매", ok: false, why: "가축을 둘 우리가 없다. 빌린 밭을 우리로 개조해야 한다" });
      else {
        for (const type of ["chicken", "sheep", "cow", "pig"]) { const sx = buySex(mine, type), pr = HERD_PRICE[type];
          add({ id: "herd:buy:" + type, label: `${SEX_NAME[type][sx]} 구매 (금화 ${pr})`, min: 10, e: 0, hint: "내 우리에 넣는다", ok: p.gold >= pr && mine.length < OWN_CAP, why: mine.length >= OWN_CAP ? "내 우리가 가득 찼다" : "금화가 부족하다" }); }
        for (const r of mine.filter((q) => !q.out).slice(0, 8)) add({ id: "herd:sell:" + r.k, label: `${r.name} 판매 (금화 ${Math.floor(HERD_PRICE[r.type] / 2)})`, min: 10, e: 0, hint: `${SEX_NAME[r.type][r.sex || "f"]}${r.young ? " · 새끼" : ""}` });
      }
    }
    if (pl.kind === "plot" && pl.town === p.town) {   // 빌린 밭을 우리로 고치기 (목수)
      const a = plotAsset(w, pl.town, pl.slot);
      if (a && a.owner === p.id && !a.pen && herdUnlocked(w, pl.town)) {
        const b = rackBuilder(w, pl.town);
        if (a.penOrder !== undefined) add({ id: "plot:pen", label: "우리로 개조하기 (공사 중)", ok: false, why: "내일 완공된다" });
        else add({ id: "plot:pen", label: `우리로 개조하기 (금화 40 · 나무 8)`, min: 0, e: 0, hint: b ? `목수 ${b.name}에게 맡긴다. 하루 걸린다` : "", ok: !!b && p.gold >= 40 && has(w, "wood", 8), why: !b ? "맡길 목수가 없다" : p.gold < 40 ? "금화가 부족하다" : "나무 8이 필요하다" });
      }
    }
    if (pl.kind === "guild") {
      add({ id: "board", label: "의뢰 게시판 보기", min: 0, e: 0, hint: "사냥·채집·현상금 의뢰" });
      add({ id: "report", label: "범죄 신고하기", min: 30, e: 2, hint: "내가 아는 범죄를 고발한다" });
      if (pl.town === p.town) {
        const myL = A.leaseOf(w, p), kind = A.ownKind(p.job), tr = (w.towns[pl.town] && w.towns[pl.town].treasury) || 0;
        if (!myL && kind) {
          const fl = A.freeLease(w, pl.town, kind);
          if (fl) add({ id: "lease:take", label: `${A.LEASE_NAME[kind]} 빌리기 (계절마다 ${fl.rent}닢)`, min: 20, e: 0, hint: `첫 임대료 ${fl.rent}닢 · 보수 1.25배`, ok: (p.gold || 0) >= fl.rent, why: `첫 임대료 ${fl.rent}닢이 부족하다` });
        }
        {   /* 017 땅 사기 · 팔기 · 세 놓기 */
          const buyA = myL ? (myL.lessor === "town" ? myL : null) : kind ? A.freeLease(w, pl.town, kind) : null;
          if (buyA) { const pr = A.landPrice(w, buyA), g = Math.floor(p.gold || 0), short = Math.max(0, pr - g), viaDebt = short > 0 && short <= pr / 2 && !A.debtOf(w, p) && tr >= short;
            add({ id: "land:buy", label: `${A.LEASE_NAME[buyA.kind]} 구매 (${pr}닢)`, min: 30, e: 0, hint: short > 0 ? (viaDebt ? `부족한 ${short}닢은 빚으로 처리` : `${short}닢 부족하다`) : "더 이상 임대료를 내지 않는다", ok: short === 0 || viaDebt, why: `금화가 부족하다 (${g}/${pr}닢, 절반까지만 빚 가능)` }); }
          const mine = A.landsOf(w, p)[0];
          if (mine) { const pr = A.landPrice(w, mine), by = A.landBuyer(w, mine, p.id), town = w.towns[mine.town];
            add({ id: "land:sell", label: `${A.LEASE_NAME[mine.kind]} 판매 (${by ? pr : Math.round(pr * 0.7)}닢)`, min: 30, e: 0, hint: by ? `${jo(by.name, "이/가")} 산다` : "마을이 시세의 0.7배에 산다", ok: !!by || ((town && town.treasury) || 0) >= Math.round(pr * 0.7), why: "마을 금고에 돈이 부족하다" });
            if (mine.lessor === null) { const tn = A.landTenant(w, mine, p.id); add({ id: "land:rent", label: `${A.LEASE_NAME[mine.kind]} 임대하기 (계절마다 ${A.rentAsk(w, mine.town, mine.kind)}닢)`, min: 20, e: 0, hint: tn ? `${jo(tn.name, "이/가")} 빌린다` : "", ok: !!tn, why: "빌릴 사람이 없다" }); } }
        }
        if (myL && myL.lessor !== null) add({ id: "lease:end", label: `빌린 ${A.LEASE_NAME[myL.kind]} 돌려주기`, min: 20, e: 0, hint: `임대료 ${myL.rent}닢 · 다음 납부 ${w.date(myL.due)}${myL.kind === "plot" ? " · 심은 작물은 두고 간다" : ""}` });
        const myD = A.debtOf(w, p);
        if (!myD) {
          const amt = kind ? A.rentAsk(w, p.town, kind) * 3 : 20;
          add({ id: "debt:borrow", label: `금고에서 빌리기 (${amt}닢)`, min: 20, e: 0, hint: `금고 ${Math.floor(tr)}닢 · 4계절 뒤 상환`, ok: tr >= amt, why: `마을 금고에 돈이 부족하다 (${Math.floor(tr)}/${amt}닢)` });
        } else {
          add({ id: "debt:repay", label: `빚 갚기 (남은 ${myD.left}닢)`, min: 10, e: 0, hint: `상환일 ${w.date(myD.due)}`, ok: Math.floor(p.gold || 0) > 0, why: "가진 금화가 없다" });
        }
      }
      const mine = JOBS[p.job] && JOBS[p.job].creator === p.id;
      add({ id: "jobmake", label: mine ? "내 직업에 업무 추가하기" : "새 직업 만들기", min: 0, e: 0, hint: mine ? `${JOBS[p.job].name}의 업무를 하나 더 만든다` : "아는 기술로 이 세계에 없던 일을 만든다", ok: A.knownSkills(p).length > 0, why: "기반이 될 기술을 하나 이상 배워야 한다" });
      if (e.wanted.level > 0 && e.wanted.town === pl.town && !e.wanted.kill) add({ id: "surrender", label: `자수하기 (벌금 ${15 * e.wanted.level})`, min: 30, e: 0, hint: "감옥에 가지 않고 수배를 푼다", ok: p.gold >= 15 * e.wanted.level, why: "벌금 낼 금화가 부족하다" });
      if (w.war.active) add({ id: "enlist", label: "전쟁에 참전하기", min: 0, e: 0, hint: A.isRuler(w, p) ? "통치자 자리에서 물러나고 떠난다" : "몇 계절 동안 전선에서 싸운다" });
    }
    if (pl.kind === "tower") {
      const el = pl.el, E = (root.MAGIC_EL || {})[el] || {}, known = A.knows(p, "magic_" + el), hp = (e.tower || {})[el] || 0;
      const L = lordOfTower(w, el), pay = L && L.gold >= 1 ? " · 보수 있음" : "", half = halfOf(w, "t_learn:" + el), can = hp >= 2 || p.gold >= 40;
      add({ id: "t_help", label: p.job === "mage" ? "마력 연구하기" : "마력 연구 돕기", min: 120, e: 12, hint: known ? `${E.name} 마법 숙련도가 오른다${pay}` : `${E.name}의 힘이 흐르는 정도를 측정한다 · 두 번 도우면 기초를 가르쳐 준다 (${Math.min(hp, 2)}/2)` });
      if (!known) add({ id: "t_learn", label: `${E.name} 마법 ${half ? "이어서 배우기" : "배우기"}${hp >= 2 || half ? "" : " (금화 40)"}`, min: 180, e: 10, hint: `${E.special}: ${E.specialHint} · 전투 외에는 ${E.use}`, ok: (half || can) && (!L || !!lordHere(w, el)), why: half || can ? (L && A.asleep(w, L) ? "탑주가 자고 있다" : "탑주가 지금 자리에 없다") : "연구를 두 번 돕거나 금화 40닢이 있어야 한다" });
      const pu = e.pupil && p.towerApprentice === el ? e.pupil : null;
      const C = MT(w).cup, mine = myTowerEl(w);
      if (C && !C.done && C.pend && C.host === el && w.day === C.day) { const o = cupOpp(w, C); add({ id: "t_duel", label: `학회 대련 ${cupRound(C)}: ${o.name}`, min: 0, e: 0, hint: `${towerName(o.el)} · ${(root.MAGIC_EL[o.el] || {}).name} 마법 · 이기면 다음 경기로` }); }
      if (C && !C.done && !C.cur && !C.reg && mine === el && w.day <= C.day) add({ id: "t_cupjoin", label: "학회 대련에 대표로 나가기", min: 10, e: 0, hint: `가을 22일 ${towerName(C.host)} · 우승 금화 ${CUP.prize[0]}` });
      add({ id: "t_ties", label: "다른 탑과의 관계", min: 0, e: 0, hint: "탑주들의 관계 · 학회 소식" });
      if (myMagic(w).length > 0 && root.STAFF_TIERS) {
        const curT = staffTierOf(w);
        const nextSt = root.STAFF_TIERS.find((s) => s.tier === curT + 1 && s.price > 0);
        if (nextSt) {
          const hasGem = !nextSt.needGem || (e.inv.gem || 0) >= nextSt.needGem;
          const costTxt = nextSt.needGem ? `금화 ${nextSt.price} · 보석 ${nextSt.needGem}` : `금화 ${nextSt.price}`;
          add({ id: "t_staff:" + nextSt.id, label: `${nextSt.name} 제작 의뢰 (${costTxt})`, min: 30, e: 0, hint: nextSt.hint, ok: p.gold >= nextSt.price && hasGem, why: !hasGem ? "다듬은 보석이 필요하다 (세공사)" : `금화 ${nextSt.price}닢이 필요하다` });
        }
      }
      if (pu) { // 이 탑의 수습: 표본 넘기기·마치기·그만두기
        add({ id: "t_give", label: `모은 표본 제출하기 (${pu.carry || 0})`, min: 20, e: 2, hint: `${lordLandOf(el).sample} · 표본 ${pu.samples}/${PUPIL.samples}`, ok: (pu.carry || 0) > 0, why: `탑 주변 ${lordLandOf(el).name}에서 맨손으로 표본을 모아 와야 한다` });
        add({ id: "t_grad", label: "수습 마치기", min: 60, e: 5, hint: `${E.tower}의 마법사가 된다`, ok: pupilReady(pu), why: `표본 ${pu.samples}/${PUPIL.samples} · 연구 ${pu.research}/${PUPIL.research}` });
        add({ id: "t_quit", label: "수습 그만두기", min: 10, e: 0, hint: `${JOBS[pu.from] ? JOBS[pu.from].name + " 일로 돌아간다" : "하던 일로 돌아간다"} · 탑주가 서운해한다` });
      } else if (L && p.job !== "mage" && !p.towerApprentice) add({ id: "t_pupil", label: `탑주 ${L.name}의 수습으로 들어가기`, min: 60, e: 5, hint: `표본을 모으고 연구를 도와 ${E.tower}의 마법사가 된다 · 하던 일은 그만둔다`, ok: hp >= 2 || known || A.opinion(L, p.id) >= 20, why: "연구를 두 번 도와 탑주에게 인정받아야 한다" });
      else if (!L && known && p.job !== "mage") add({ id: "t_join", label: `${E.tower}의 마법사 되기`, min: 60, e: 5, hint: "마법사로 산다. 마을에서는 신전 곁방에서 등불·결계 일을 맡는다" }); // 탑주가 없는 드문 때만 곧장
    }
    if (pl.kind === "inn") {
      if (p.home === pl.town) add({ id: "sleep:home", label: "잠자기", min: 0, e: 0, hint: "다음 날 아침까지. 일찍 잘수록 개운하다" });
      else add({ id: "sleep:inn", label: `여관에서 묵기 (금화 ${A.innAsk(w, pl.town)})`, min: 0, e: 0, hint: "다음 날 아침까지", ok: p.gold >= A.innAsk(w, pl.town) });
      if (p.home === pl.town && napTo(w)) add({ id: "nap", label: napTo(w) === 780 ? "저녁까지 눈 붙이기" : "새벽까지 자기", min: 0, e: 0, hint: napTo(w) === 780 ? "밤에 덜 졸린다" : "새벽 네 시에 일어난다" });
      if (p.home === pl.town && e.reno) add({ id: "reno_info", label: `공사 중 (${Math.max(0, e.reno.until - w.day)}일 남음)`, ok: false, why: `${jo(w.npcs[e.reno.builder].name, "이/가")} ‘${e.reno.name || "집"}’ 공사를 하고 있다` });
      if (p.home === pl.town && !e.reno && w.alive().some((n) => n.job === "builder")) add({ id: "reno_hint", label: "집 고치기", ok: false, why: "목수를 찾아가 ‘집을 고치고 싶어요’라고 말하자" });
      if (p.home === pl.town) add({ id: "craft", label: "제작", min: 0, e: 0, hint: e.stations && e.stations.workbench === p.home ? "작업대에서 도구와 물건을 만든다" : "맨손으로 만들거나 작업대를 설치한다" });
      if (p.home === pl.town) add({ id: "closet", label: "옷 갈아입기", min: 0, e: 0, hint: "옷장에서 맞춘 옷을 입는다" });
      if (p.home === pl.town && (p.wear || 0) >= 3) add({ id: "patch", label: "해진 옷 수선하기", min: 60, e: 3, hint: "풀섬유 2개로 해진 곳을 꿰맨다", ok: !!halfOf(w, "patch") || has(w, "fiber", 2), why: "풀섬유 2가 필요하다" });
    }
    if (pl.kind === "camp" && w.war.active && !p.at_war) add({ id: "enlist", label: "전쟁에 참전하기", min: 0, e: 0, hint: A.isRuler(w, p) ? "통치자 자리에서 물러나고 싸운다" : "전선에서 싸운다" });
    if (pl.kind === "camp" && w.war.active && p.at_war) { const ch = ensureChain(w), fr = w.war.front, next = ch && ch.nodes[ch.at], held = ch && ch.at > 0 && ch.nodes[ch.at - 1];
      const lost = heldTown(w), home = w.towns[lost || FRONT].name;
      if (lost) add({ id: "assault", label: `${home} 되찾기`, min: 240, e: 25, hint: "광장에 꽂힌 깃발을 파괴한다", ok: p.health > 3 && !A.illOf(p), why: "몸 상태가 좋지 않다" });
      const sid = fr < 35 ? "defend" : fr > 65 && next && !lost ? "assault" : null;   /* 전선이 판을 정한다. 거점을 다 빼앗으면 마왕성(4단계) */
      if (ch && ch.at >= ch.nodes.length && p.role === "hero") add({ id: "lord", label: "마왕성으로", min: 240, e: 25, hint: "지면 돌아오지 못한다", ok: p.health > 5 && !A.illOf(p), why: "몸 상태가 좋지 않다" });   /* 거점을 다 빼앗으면 용사만 */
      if (sid) add({ id: sid, label: sid === "defend" ? `${lost ? "진지" : held ? held.name : home} 지키기` : `${next.name} 공격하러 가기`, min: 240, e: 25, hint: sid === "defend" ? (lost ? "마왕군이 진지로 몰려온다" : "마왕군이 국경 마을로 몰려온다") : "관문의 깃발을 파괴하면 전선이 크게 전진한다", ok: p.health > 3 && !A.illOf(p), why: "몸 상태가 좋지 않다" }); }
    if (pl.kind === "camp" && w.war.active && p.at_war) add({ id: "frontline", label: "마왕군과 싸우러 나가기", min: 240, e: 25, hint: `상대: ${foeKinds(w, "demon").map((k) => battleStyleName(k)).join("·")}`, ok: p.health > 3 && !A.illOf(p), why: "몸 상태가 좋지 않다" });
    return v.sort((a, b) => /:cancel$/.test(a.id) - /:cancel$/.test(b.id));   /* 그만두기는 맨 아래 */
  }
  // ================================================================ 함께 보내는 시간 (docs/HANDS_ON.md 3)
  /* 먹고 · 마시고 · 기도하고 · 배우는 일은 그 자리에 머무는 동안 세계가 흐르고, 머문 만큼만 얻는다 (화면은 play.js stay).
   *  S = { mins 끝까지 머물면 걸리는 시간, e 드는 기력, f 머문 몫(0~1), pay() 앉으면서 치를 것(못 하면 까닭), on(a, b) a에서 b까지의 몫, end(f) 일어나며 남는 말,
   *        me · with 나와 상대의 자리, mate 마주한 사람, act · mateAct 몸짓 } */
  const SEATS = { tavern: [[0, 3, "right", 1], [2, 3, "left", 0], [4, 3, "right", 3], [6, 3, "left", 2]] }, sitting = new Map();   /* [칸, 보는 쪽, 맞은편 번호] */
  /** 걸상의 임자: 맡은 지 3분이 넘으면 비었다 */
  const seatOwner = (w, bd, i) => { const q = sitting.get(bd.id + ":" + i); return q && Math.abs(absMin(w) - q.t) <= 3 ? q.id : null; };
  const takeSeat = (w, bd, i, id) => { sitting.set(bd.id + ":" + i, { id, t: absMin(w) }); };
  /** 주점에 온 손님: 빈 걸상이 있으면 앉고, 없으면 서서 어울린다 */
  function tavernSpot(w, bd, n, slot) {
    const sp = workSpot(w, bd, n, slot), k = walkers.get(n.id); if (!sp || !k || !k.inside || k.bd !== bd.id) return sp;   /* 자리는 들어와서 맡는다 */
    const L = SEATS.tavern.map((_, j) => (j + n.id) % SEATS.tavern.length), i = L.find((j) => seatOwner(w, bd, j) === n.id) ?? L.find((j) => seatOwner(w, bd, j) === null);
    if (i === undefined) return sp; takeSeat(w, bd, i, n.id); sp[3] = bd.x + SEATS.tavern[i][0]; sp[4] = bd.y + SEATS.tavern[i][1]; return sp;
  }
  /** 이 사람이 지금 걸상에 앉아 있으면 보는 쪽 */
  function seatOf(k) { const bd = k.inside && MAP.buildings[k.bd], s = bd && SEATS[bd.kind] && SEATS[bd.kind].find(([x, y]) => Math.abs(bd.x + x + 0.5 - k.x) < 0.06 && Math.abs(bd.y + y + 0.5 - k.y) < 0.06); return s ? s[2] : null; }
  /** 이 건물 안에 같이 있는 사람들. 밖에서 시키면(시험 · 자동 진행) null */
  const company = (w, pl) => { const bd = MAP.buildings[pl.b]; return bd && insideBuilding(w) === bd ? visibleNPCs(w).filter(({ k }) => k.inside && k.bd === bd.id).map(({ n }) => n) : null; };
  /** 값을 치른다: 받을 사람이 없으면 마을 금고로 간다. 돈은 옮겨 다닐 뿐 사라지지 않는다 */
  function payTo(w, who, t, v) { if (who === w.player) return; w.player.gold -= v; if (who) A.gotPaid(w, who, v); else t.treasury = (t.treasury || 0) + v; }
  /** 앉을 탁자: 함께할 만한 사람(cand)의 맞은편부터, 없으면 빈 탁자에 앉고 그 가운데 하나가 맞은편으로 온다 */
  function tableFor(w, pl, cand, must) {   /* must: 꼭 그 사람과 함께 (약속한 저녁) */
    const bd = MAP.buildings[pl.b]; if (!bd || bd.kind !== "tavern") return cand && cand.length ? { mate: cand[0].id } : {};
    const L = SEATS.tavern, own = L.map((_, i) => seatOwner(w, bd, i)), at = (i) => ({ x: bd.x + L[i][0] + 0.5, y: bd.y + L[i][1] + 0.5, dir: L[i][2], seat: i }), free = L.map((_, i) => i).filter((i) => own[i] === null || own[i] === w.player.id);
    const by = free.find((i) => cand && cand.some((n) => n.id === own[L[i][3]])), empty = by ?? free.find((i) => free.includes(L[i][3])), i = empty ?? (must ? undefined : free[0]);
    if (i === undefined) { const L2 = (cand || []).filter((n) => must || !own.includes(n.id)), n = L2.length ? w.rng.choice(L2) : null; return n ? { mate: n.id, ...faceSpot(w, n.id) } : {}; }   /* 자리가 없으면 서서 */
    const n = by !== undefined ? w.npcs[own[L[i][3]]] : empty !== undefined && cand && cand.length ? w.rng.choice(cand) : null; return { me: at(i), mate: n ? n.id : null, with: n ? at(L[i][3]) : null };
  }
  /** 그 자리에서 마주 선다: 상대가 내 옆으로 온다. 설 데가 없으면 있던 자리에서 본다 */
  function faceSpot(w, id, gap = 1.1) {
    const P = w.ppos, k = walkers.get(id); if (!k) return {}; const near = k.x < P.x ? -1 : 1;
    for (const s of [near, -near]) if (walkable(w, Math.floor(P.x + s * gap), Math.floor(P.y)) && crossOK(Math.floor(P.x), Math.floor(P.y), Math.floor(P.x + s * gap), Math.floor(P.y))) return { me: { x: P.x, y: P.y, dir: s > 0 ? "right" : "left" }, with: { x: P.x + s * gap, y: P.y, dir: s > 0 ? "left" : "right" } };
    return { me: { x: P.x, y: P.y, dir: near > 0 ? "right" : "left" }, with: { x: k.x, y: k.y, dir: near > 0 ? "left" : "right" } };
  }
  function stayFor(w, pl, id, def, mate) {
    const p = w.player, e = ext(w), town = w.towns[pl.town], bd = MAP.buildings[pl.b], S = { id, mins: def.min, e: def.e, f: 0, b: pl.b }, put = (o) => Object.assign(S, o);
    const mid = (a, b) => a < 0.5 && b >= 0.5, at = (rx, ry, dir) => (bd ? { x: bd.x + rx + 0.5, y: bd.y + ry + 0.5, dir } : null), open = (rx, ry) => ![...walkers.values()].some((k) => k.inside && k.bd === bd.id && dist(k.x, k.y, bd.x + rx + 0.5, bd.y + ry + 0.5) < 0.7);
    const grown = () => (company(w, pl) || []).filter((n) => A.isAdult(n) && !A.asleep(w, n)), keeper = () => { const tm = A.tavernOffer(w, pl.town, p); return tm && tm.cook; };
    const eat = (a, b, v) => { p.hunger = (p.hunger || 0) * (1 - b) / (1 - a); p.energy = Math.min(100, p.energy + v * (b - a)); if (mid(a, b)) A.ateMeal(w, p, hour(w)); }, cheer = (x, a, b) => A.lift(p, (1 - Math.pow(Math.max(0, 1 - 4 * x), b - a)) / 4);
    const fresh = (x) => { const L = x.mem.filter((m) => !p.known.has(m.e) && w.events[m.e] && w.events[m.e].imp >= 2); if (!L.length) return null; const m = maxBy(L, (q) => w.events[q.e].imp * A.memS(w, q)), ev = w.events[m.e]; return { ev, line: root.Story ? root.Story.speak(w, x, ev.text, m.f ? "seen" : "heard") : ev.text }; };   /* 아직 못 들은 소식과 그 사람의 말투 */
    const turns = (L, f) => (a, b) => L.forEach((x, i) => { const q = (i + 0.5) / L.length; if (a < q && b >= q) f(x, i); });   /* 하나씩 차례로 */
    const got = new Set(), round = (L0, f) => (a, b) => { const L = company(w, pl) || L0; for (const x of L) if (!got.has(x) && got.size < Math.round(b * L.length)) { got.add(x); f(x, got.size); } };   /* 지금 여기 있는 사람들에게 한 명씩. 나중에 들어온 사람도 낀다 */
    if (id === "meal") {
      const tm = A.tavernOffer(w, pl.town, p), c = tm.cook, sg = c.sig;
      return put({ ...tableFor(w, pl, mate ? [mate] : null, !!mate), act: "sip", mateAct: "sip", icon: "meal",
        pay() { const r = A.tavernServe(w, c, p, tm.price); if (r === "refuse") return `${c.name}: “${root.Story ? root.Story.voice(c, "돈이 없으면 밥은 못 드려요.") : "돈이 없으면 밥은 못 드려요."}”`; if (r !== "paid") tells(w, c, r === "free" ? "오늘은 그냥 먹어요. 돈은 됐어요." : `${tm.price}닢은 달아 둘게요. 열흘 안에 갚아요.`); },
        bye: [c, sg ? `우리 집 ${jo(sg.dish, "은/는")} 어땠어요?` : "맛있게 먹었어요?"],
        on: (a, b) => eat(a, b, sg ? 40 : 30),
        end: (f) => (f < 0.5 ? "몇 술 뜨다 말고 일어났다." : f < 1 ? "반쯤 먹고 일어났다." : sg ? `${c.name}네 유명한 ${jo(sg.dish, "으로/로")} 배를 채웠다.` : `${jo(c.name, "이/가")} 만든 따끈한 스튜와 빵으로 배를 채웠다.`) });
    }
    if (id === "cook") { const c = keeper(); return put({ ...tableFor(w, pl, null), act: "sit", icon: "meal", bye: [c, "다 됐어요. 뜨거우니 조심해요."], end(f) { if (f < 1) return "스튜가 끓기 전에 일어났다."; take(w, "meat", 2); payTo(w, c, town, 2); give(w, "meal", 1, "주점에서 요리 주문", town.name); return c ? `${jo(c.name, "이/가")} 고기 스튜를 끓여 주었다.` : "고기 스튜가 다 됐다."; } }); }
    if (id === "prices") {
      const T = tableFor(w, pl, grown()), L = priceTalk(w, pl.town), heard = [];
      return put({ ...T, act: "sit", mateAct: "sit", icon: "old_coin", pay() { if (!L.length) return "다른 마을 소식을 아는 사람이 없다."; payTo(w, T.mate != null ? w.npcs[T.mate] : keeper(), town, 2); },
        on: turns(L, (f) => { const s = f(); heard.push(s); if (T.mate != null) { say(T.mate, s, 6); S.told = true; } }), end: () => (heard.length ? `${T.mate != null ? w.npcs[T.mate].name : "주점 손님"}: “${heard.join(" ")}”` : "이야기를 듣기 전에 일어났다.") });
    }
    if (id === "drink") {
      const T = tableFor(w, pl, grown()), x = T.mate != null ? w.npcs[T.mate] : null, crowd = () => (company(w, pl) || []).length; let told = null;
      return put({ ...T, act: "sip", mateAct: "sip", icon: "ale", bye: [x, "잘 마셨어요. 또 봐요."], pay() { payTo(w, keeper(), town, 2); },
        on(a, b) { cheer(0.14, a, b); if (!x || !mid(a, b)) return; adjust(x, p.id, 2); told = fresh(x); if (told) { w.remember(p, told.ev, false, x.id); say(x.id, told.line, 5); S.told = true; } },
        end: (f) => (f < 0.5 ? "몇 모금 마시고 일어났다." : told ? `${T.me && T.me.seat !== undefined ? "맞은편의" : "곁에 있던"} ${jo(x.name, "이/가")} 취해서 털어놓았다. "${told.line}"` : x ? `${jo(x.name, "과/와")} 잔을 부딪쳤다.` : crowd() >= 4 ? "북적이는 주점에서 혼자 한 잔 마셨다." : crowd() ? "혼자 조용히 마셨다." : "혼자 조용히 마셨다. 주점이 한산하다.") });
    }
    if (id === "treat") {
      const L = company(w, pl), here = L || [];
      return put({ me: at(3, 3, "right"), act: "cheer", turn: true, icon: "ale",
        pay() { payTo(w, keeper(), town, 15); p.fame += 1; for (const x of w.residents(pl.town, true)) if (x.id !== p.id && !here.includes(x)) adjust(x, p.id, L ? 2 : 4); w.record("treat", `${jo(p.name, "이/가")} ${town.name} 주점에서 모두에게 한턱을 냈다`, { actor: p.id, town: pl.town, imp: 3, wr: 0.6 }); },
        on: round(here, (x, i) => { adjust(x, p.id, 6); say(x.id, ["잘 마실게요!", "건배!", "오늘은 운이 좋네요!", "이 은혜는 꼭 갚을게요."][(i + x.id) % 4], 3); }),
        end: (f) => (f < 1 ? "잔을 다 돌리기 전에 자리를 떴다." : got.size && got.size < 3 ? `${jo([...got].map((x) => x.name).join(", "), "과/와")} 잔을 부딪쳤다.` : "주점이 떠들썩해졌다. 다들 내 이름을 기억할 것이다.") });
    }
    if (id === "story") {
      const ev = tale(w), L = company(w, pl) || w.rng.shuffle(w.residents(pl.town, true).filter((x) => x.id !== p.id)).slice(0, 4);
      return put({ me: at(3, 3, "right"), act: "talk", turn: true, icon: "scroll_rune", on: round(L, (x, i) => { w.remember(x, ev, false, p.id); say(x.id, ["정말요?", "그래서요?", "세상에…", "처음 듣는 얘기예요."][(i + x.id) % 4], 2.5); }),
        end(f) { if (f >= 1 && ev.imp >= 6) p.fame += 1; return got.size ? `"${ev.text}" 이야기를 들려주자 ${got.size}명이 귀를 기울였다.` : "이야기를 꺼내다 말았다."; } });
    }
    if (id === "pray") {
      let eased = false; const left = !bd || open(1, 1);
      return put({ me: left ? at(1, 1, "right") : at(4, 1, "left"), act: "kneel", icon: "flower", on(a, b) { p.energy = Math.min(100, p.energy + 5 * (b - a)); cheer(0.04, a, b); if (mid(a, b) && p.goal && w.rng.next() < 0.3) { adjust(p, p.goal.target, 15); eased = true; } },
        end: (f) => (eased ? `기도하는 동안 ${w.npcs[p.goal.target].name}에 대한 미움이 조금 누그러졌다.` : f < 1 ? "기도를 마치지 못하고 일어섰다." : "조용히 기도했다. 마음이 차분해졌다.") });
    }
    if (id === "heal") {
      const x = makerAt(w, pl, "priest"), lack = 10 - p.health;
      return put({ me: at(2, 2, "right"), act: "kneel", mate: x ? x.id : null, with: at(3, 2, "left"), mateAct: "bless", icon: "potion", bye: [x, "다 됐어요. 무리하지 마세요."], pay() { payTo(w, x, town, 4); }, on(a, b) { p.health = Math.min(10, p.health + lack * (b - a)); },
        end: (f) => (f < 1 ? "치료를 받다 말고 일어났다." : x ? `${jo(x.name, "이/가")} 상처를 돌봐 주었다.` : "신전에 있는 약으로 상처를 돌봤다.") });
    }
    if (id === "toolfix" || id === "sharpen") {
      const x = makerAt(w, pl, "blacksmith"), v = id === "toolfix" ? A.fixAsk(x) : 10, w0 = e.wear || 0, ham = { task: ["ham", "hammer"] };
      return put({ me: at(2, 2, "right"), act: "stand", mate: x.id, with: at(4, 2, "left"), mateAct: ham, icon: id === "toolfix" ? "hoe" : "sword", bye: [x, id === "toolfix" ? "다 고쳤어요. 한동안은 멀쩡할 거예요." : "날이 잘 섰어요. 손 조심해요."], on: id === "toolfix" ? (a, b) => { e.wear = w0 * (1 - b); } : null,
        end(f) {   /* 삯은 해 준 만큼 */
          if (id === "sharpen") { if (f < 1) return "무기를 다 갈기 전에 나왔다."; payTo(w, x, town, v); e.sharp = true; return `${jo(x.name, "이/가")} 무기를 날카롭게 갈아 주었다.`; }
          payTo(w, x, town, Math.round(v * f)); if (f >= 0.5) x.fixSold = (x.fixSold || 0) + 1; return f < 1 ? "도구를 다 고치기 전에 나왔다." : `${jo(x.name, "이/가")} 도구를 수리해 주었다.`; } });
    }
    if (id === "tailor:renew") {
      const x = makerAt(w, pl, "tailor"), v = A.clothAsk(x);
      return put({ me: at(2, 2, "left"), act: "stand", mate: x.id, with: at(1, 2, "right"), mateAct: "fit", icon: "yarn", bye: [x, "다 됐어요. 잘 어울리네요."], end(f) { if (f < 1) return "치수를 재다 말고 나왔다."; payTo(w, x, town, v); x.clothSold = (x.clothSold || 0) + 1; newClothes(p); return `${jo(x.name, "이/가")} 옷을 새로 지어 주었다.`; } });
    }
    if (["visit:tea", "visit:meal", "visit:look"].includes(id)) {
      const inv = inviteAt(w, bd), host = inv && w.npcs[inv.to]; if (!host) return null;
      const table = { me: at(1, 2, "right"), mate: host.id, with: at(3, 2, "left"), act: "sip", mateAct: "sip", table: true };
      if (id === "visit:tea") {
        let text = `${jo(host.name, "과/와")} 차를 마시며 시시콜콜한 이야기를 나눴다. 시간 가는 줄 몰랐다.`;
        return put({ ...table, icon: "milk", bye: [host, "얘기하다 보니 시간 가는 줄 몰랐네요."], on(a, b) {
          adjust(host, p.id, 6 * (b - a)); adjust(p, host.id, 4 * (b - a)); if (!mid(a, b)) return; const q = fresh(host);
          if (host.dream && w.rng.next() < 0.5) { e.dreams = e.dreams || {}; e.dreams[host.id] = host.dream.id + "@" + host.dream.since; const s = `사실 나는… ‘${A.dreamName(host)}’, 그게 꿈이에요.`; say(host.id, s, 5); S.told = true; text = `따뜻한 차를 마시며 ${jo(host.name, "이/가")} 털어놓았다. "${s}"`; }
          else if (q) { w.remember(p, q.ev, false, host.id); say(host.id, q.line, 5); S.told = true; text = `차를 마시며 ${jo(host.name, "이/가")} 이야기를 들려주었다. "${q.line}"`; }
        }, end: (f) => (f < 0.5 ? "차를 다 마시기 전에 일어났다." : text) });
      }
      if (id === "visit:meal") return put({ ...table, icon: "meal", bye: [host, "맛있게 먹었어요? 또 놀러 와요."], pay() { const c = Math.min(2, Math.floor(Math.max(0, host.gold || 0))); host.gold -= c; A.granPay(town, c); town.food = Math.max(0, town.food - 2 / 3); inv.ate = true; },   /* 두 사람 몫의 곡식 값 */
        on(a, b) { eat(a, b, 25); adjust(host, p.id, 5 * (b - a)); }, end: (f) => (f < 1 ? "저녁을 먹다 말고 일어났다." : `${jo(host.name, "이/가")} 정성껏 차린 저녁을 함께 먹었다. ${JOBS[host.job].id === "cook" ? "요리사의 솜씨라 그런지 기가 막혔다." : "소박하지만 따뜻한 밥이었다."}`) });
      return put({ ...(w.ppos ? faceSpot(w, host.id) : {}), mate: host.id, act: "look", mateAct: "talk", bye: [host, "누추하죠? 그래도 정든 집이에요."], on(a, b) { adjust(host, p.id, 3 * (b - a)); if (mid(a, b)) inv.looked = true; },
        end(f) {
          if (f < 0.5) return ""; const ha = houseAsset(w, bd.town, bd.hid) || {}, st = { ...(ha.style || {}), grown: (ha.mods || {}).grown }, Y = A.CONTENT.styles, bits = [];
          if (st.roof && Y.roof[st.roof]) bits.push(Y.roof[st.roof].name + " 지붕"); if (st.wall && Y.wall[st.wall]) bits.push(Y.wall[st.wall].name); if (st.grown) bits.push("넓힌 방");
          return bits.length ? `${jo(bits.join(", "), "이/가")} 눈에 띈다. 칭찬하자 ${jo(host.name, "이/가")} 쑥스러운 듯 웃었다.` : `작지만 깔끔한 집이다. ${jo(host.name, "이/가")} "누추하죠?" 하며 웃었다.`;
        } });
    }
    return null;
  }
  /** 머문 몫을 b(0~1)까지 받는다 */
  function stayOn(w, S, b) { const a = S.f; b = Math.min(1, b); if (b <= a) return; S.f = b; if (S.e) spend(w, 0, S.e * (b - a)); if (S.on) S.on(a, b); }
  /** 일어난다: 있었던 일은 하루 기록에만 적고, 끝까지 함께했으면 상대가 제 말로 인사한다 (bye) */
  function stayEnd(w, S) { const t = S.end ? S.end(S.f) : ""; if (t) log(w, t, "quiet"); if (S.f >= 1 && S.bye && S.bye[0] && !S.told) tells(w, S.bye[0], S.bye[1]); return t; }
  /** 한 번에 끝까지 (시험 · 자동 진행) */
  function stayAll(w, S) { const no = S.pay && S.pay(); if (no) return { text: no }; if (S.on) S.on(0, 1); S.f = 1; return finish(w, S.end ? S.end(1) : "", S.mins, S.e); }
  /** 남에게 들려줄 만한 가장 큰 이야기 */
  const tale = (w) => { const L = w.player.mem.map((m) => w.events[m.e]).filter((v) => v && v.imp >= 4); return L.length ? maxBy(L, (v) => v.imp) : null; };
  function doBuilding(w, pl, id, arg) {
    const p = w.player, e = ext(w);
    const why = blockedReason(w);
    if (why && !((id === "frontline" || id === "defend" || id === "assault" || id === "lord") && p.at_war && pl.kind === "camp")) return { text: why }; // 전선 복무 중에도 진지에서 싸우러는 나간다
    if (id.startsWith("sleep:")) { sleep(w, id.slice(6)); return { text: null, slept: true }; }
    const def = buildingMenu(w, pl).find((a) => a.id === id);
    if (id === "closet") return { win: "closet" };
    if (id === "box" && def) return { text: takeBox(w, pl.town) };
    if (id === "till" && def) return { text: takeTill(w, pl.town) };
    if (id === "dev:site" && def && def.ok) return { text: "", site: "dev:" + pl.town };
    if (pl.kind === "stall" && id.startsWith("stall:") && def && def.ok) {
      const g = stallGoods(w, pl.town, pl.i).find((x) => x.id === id.slice(6)), src = g && w.towns[g.src];
      if (!g || !A.stockTake(src, g.id)) return { text: "방금 다 팔렸다." };
      p.gold -= g.price; A.paySale(w, src, g.id, g.price, p); give(w, g.id, 1, "장날", `${w.towns[pl.town].name} 노점`);
      return { text: `${jo(ITEMS[g.id].name, "을/를")} 금화 ${g.price}닢에 샀다.` };
    }
    if (id === "tailor:order" && def && def.ok) return { win: "order" };
    if (id === "tailor:job" && def) { const sold = shelfDay(w), down = unhangStale(w); return { win: "tjob", text: [sold.length ? `진열대에서 ${sold.length}벌이 팔려 금화 ${sold.length * 6}닢이 돈궤에 모였다.` : "", down.length ? `안 팔린 ${down.length}벌을 내렸다.` : ""].filter(Boolean).join(" ") || null }; }
    if (id === "tailor:racks" && def && def.ok) return { text: orderRacks(w, pl.town).text };
    if (id === "plot:pen" && def && def.ok) { const a = plotAsset(w, pl.town, pl.slot), b = rackBuilder(w, pl.town); take(w, "wood", 8); p.gold -= 40; if (b) b.gold = (b.gold || 0) + 40; a.penOrder = w.day + 1; return { text: `${jo(b ? b.name : "목수", "이/가")} 밭을 우리로 개조한다. 내일 완공된다.` }; }
    if (id.startsWith("herd:buy:") && def && def.ok) {
      const type = id.slice(9), mk = myPenKey(w), H = herdOf(w, mk), r = newHerd(w, mk, type, H.length), pr = HERD_PRICE[type], hd = townHerder(w, pl.town);
      r.sex = buySex(H, type); H.push(r); p.gold -= pr; if (hd) hd.gold = (hd.gold || 0) + pr; else w.towns[pl.town].treasury += pr;
      return { text: `${SEX_NAME[type][r.sex]} ${jo(r.name, "을/를")} 사서 내 우리에 넣었다.` };
    }
    if (id.startsWith("herd:sell:")) {
      const mk = myPenKey(w), H = mk ? herdOf(w, mk) : [], r = H.find((q) => String(q.k) === id.slice(10)); if (!r) return { text: "팔 가축이 없다." };
      const hd = townHerder(w, pl.town), pr = hd ? Math.min(Math.floor(HERD_PRICE[r.type] / 2), Math.floor(hd.gold || 0)) : 0; if (!(pr > 0)) return { text: hd ? `${hd.name}: “지금은 가축 살 돈이 없어요.”` : "가축을 살 목동이 없다." };
      herdKilled(w, r); p.gold += pr; hd.gold -= pr; clink();
      return { text: `${hd.name}에게 ${jo(r.name, "을/를")} 금화 ${pr}닢에 팔았다.` };
    }
    if (id === "tailor:woolhat" && def && def.ok) return { text: woolHat(w, pl.town).text };
    if (id === "tailor:draw" && def) return { win: "design" };
    if (id === "tailor:pickup" && def && def.ok) { const d = pickupOutfit(w, pl.town); return d ? { text: `${jo(d.name, "을/를")} 받았다.`, win: "closet" } : { text: "아직 완성되지 않았다." }; }
    if (def && def.ok) {   /* 화면에서는 손으로 한다 (making.js) */
      const mk = /^t_(help|learn)$/.test(id) ? `${id}:${pl.el}` : /^(patch|brew)$/.test(id) || (/^(toolfix|sharpen)$/.test(id) && p.job === "blacksmith") ? id : null;
      if (arg === "stay" && (mk || /^(craft:|gear:make:|gear:deliver:)/.test(id))) return { text: "", make: mk || id }; if (mk) return makeNow(w, mk);
    }
    if (id.startsWith("craft:") && def && def.ok) return { text: craft(w, id.slice(6)) };
    if (id.startsWith("build:") && def && def.ok) { const m = ext(w).missions.find((q) => q.id === +id.slice(6)), r = startBuildWork(w, m); return { text: r.text, site: r.ok ? `job:${m.town}:${m.id}` : null }; }
    if (id.startsWith("steal:") && def && def.ok) {
      const bd = MAP.buildings[pl.b], what = id.slice(6);
      if (what === "breakin") return { text: breakIn(w, bd) };
      if (what === "rummage") return { text: rummage(w, bd) };
      if (what === "leave") { e.breakin = null; w.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 0.6 }; const t = wakeCheck(w, bd, 0.1); return { text: t || "아무도 모르게 빠져나왔다." }; }
    }
    if (id === "visit:stay" && def && def.ok) {
      const bd = MAP.buildings[pl.b], inv = inviteAt(w, bd), host = inv && w.npcs[inv.to];
      if (!host) return { text: "초대가 끝났다." };
      adjust(host, p.id, 8); adjust(p, host.id, 6); inv.done = true;
      w.record("visit", `${jo(p.name, "이/가")} ${host.name}의 집에서 하룻밤을 묵었다`, { actor: p.id, target: host.id, town: bd.town, imp: 3, sent: 2, wr: 0.25 });
      sleep(w, "guest", host.name); return { text: null, slept: true };
    }
    if (id.startsWith("pioneer:") && def && def.ok) {
      const j = JOBS[id.slice(8)]; delete p.called;
      A.openJob(w, p, j.id, `${JOBS[p.job].name} 일을 하던 ${jo(p.name, "이/가")} 이 세계에서 처음으로 ‘${j.name}’ 일을 시작했다`);
      return finish(w, `이제 나는 이 세계 최초의 ${jo(j.name, "이다/다")}! 사람들이 신기한 눈으로 본다.`, 60, 5);
    }
    if (!def || !def.ok) return { text: def && def.why ? def.why : "지금은 할 수 없다" };
    { const S = stayFor(w, pl, id, def, arg && arg.mate); if (S) return arg === "stay" || (arg && arg.mate) ? { text: "", stay: S } : stayAll(w, S); }   /* 화면에서는 그 자리에 머문다 */
    const town = w.towns[pl.town];
    let text = "";
    if (id === "round:cancel") { e.round = null; return { text: "하던 순찰을 그만두었다." }; }
    if (id === "ws:cancel") return finish(w, wsCancel(w).text, 0, 0);
    if (id.startsWith("wk:") && isStepWork(def.work)) { if (e.ws) return { text: "하던 일부터 마쳐야 한다." }; return startWs(w, pl, def.work); }
    if (id.startsWith("wk_auto:")) { e.round = null; return finishWork(w, pl, id.slice(8), null); }
    if (id === "jobmake") return { jobmake: true };
    if (id === "knock") return { knock: pl.b };
    if (id.startsWith("side:")) { p.side = id.slice(5); return finish(w, `이제 ${JOBS[p.side].name} 일을 부업으로 한다.`, 0, 0); }
    if (id.startsWith("wk:") && def.work.route && arg !== "auto") { const r = startRound(w, pl, def.work); return { text: `${def.work.name} 시작: ${r.spots[0].label}부터 돌아보자 (1/${r.spots.length})`, round: true }; }
    if (id.startsWith("wk:") && def.work.steps) return { sim: def.work }; // 조작 화면을 연다 (ui → Sims.run → finishWork)
    if (id.startsWith("job:")) {
      const j = JOBS[id.slice(4)], old = JOBS[p.job].name, from = p.job;
      const cost = from === "hand" ? 0 : j.entry_cost; p.gold -= cost; A.setJob(p, j.id);
      w.record("career", `${jo(old, "이었던/였던")} ${jo(p.name, "이/가")} ${j.start_text || jo(j.name, "이/가") + " 되었다"}`, { actor: p.id, town: p.town, imp: 4, wr: 0.4, data: { from, to: j.id, cost } });
      text = `이제 나는 ${jo(j.name, "이다/다")}. 직업 기술이 ‘${SKILL[j.id].name}’(으)로 바뀌었다.`;
    } else if (id === "market:open") { return { win: "market", arg: pl, text: "" };
    } else if (id.startsWith("buy:")) {   /* arg: 몇 개 (시장 수첩, 9-5). 하나씩 값을 치른다 */
      const it = id.split(":")[1], want = Math.max(1, Math.floor(arg) || 1); let got = 0, paid = 0;
      const mine = [];
      for (let i = 0; i < want; i++) {
        let pr = buyPrice(w, town, it); if (p.gold < pr) break;
        const ni = STOCKED(it) ? (town.named || []).findIndex((x) => x.id === it) : -1, nx = ni >= 0 ? town.named[ni] : null;   /* 이름난 연장이 있으면 그것부터 (이름값만큼 더) */
        const plain = ((town.stock || {})[it] || 0) - (town.named || []).filter((x) => x.id === it).length;
        if (nx && p.gold >= Math.round(pr * (1 + A.nameBonus(w, nx)))) { pr = Math.round(pr * (1 + A.nameBonus(w, nx))); town.named.splice(ni, 1); mine.push(nx); }
        else if (nx && plain <= 0) break;
        if (STOCKED(it) && !A.stockTake(town, it)) break;
        if (STOCKED(it)) { A.stockSold(town, it); A.paySale(w, town, it, pr, p); }   // 판 값은 만든 사람에게 (지시서 023)
        p.gold -= pr; got++; paid += pr;
      }
      if (!got) return { text: "방금 다 팔렸다." };
      give(w, it, got, "구매", `${town.name} ${pl.name}`); (e.named = e.named || []).push(...mine);
      text = `${jo(ITEMS[it].name + (got > 1 ? ` ${got}개` : ""), "을/를")} 금화 ${paid}닢에 샀다.${mine.length ? ` ${A.namedText(w, mine[0])}이다.` : ""}`;
      e.tally = e.tally || {}; e.tally.bought = (e.tally.bought || 0) + got; e.tally.buyGold = (e.tally.buyGold || 0) + paid;
      return finish(w, text, 0, 0);
    } else if (id.startsWith("myshop:")) {
      const [, how, it] = id.split(":"), ms = myShopHere(w, pl.town); if (!ms || !ITEMS[it]) return { text: "내 가게가 아니다." };
      const g = ms.items[it];
      if (how === "put") { const k = sellCount(w, it); if (!(k > 0)) return { text: "진열할 물건이 없다." }; take(w, it, k); ms.items[it] = { n: k, price: Math.max(1, Math.round(buyPrice(w, town, it))) }; return { text: `${ITEMS[it].name} ${k}개를 진열했다. 가격은 ${ms.items[it].price}닢.` }; }
      if (!g) return { text: "진열한 물건이 없다." };
      if (how === "up") { g.price += 1; return { text: `${ITEMS[it].name} 가격을 ${g.price}닢으로 정했다.` }; }
      if (how === "down") { g.price = Math.max(1, g.price - 1); return { text: `${ITEMS[it].name} 가격을 ${g.price}닢으로 정했다.` }; }
      if (how === "take") { give(w, it, g.n, "내 가게에서 회수", town.name); delete ms.items[it]; return { text: `${ITEMS[it].name} ${g.n}개를 회수했다.` }; }
      return { text: "" };
    } else if (id.startsWith("sell:")) {
      /* 가게(마을 금고)가 가진 돈만큼만 산다. 금고가 모자라면 그 마을 상인이 제 돈으로 사 간다 (돈은 생겨나지 않는다, 지시서 023 · 027) */
      const it = id.split(":")[1], pr1 = sellPrice(w, it), have = Math.min(sellCount(w, it), arg > 0 ? Math.floor(arg) : Infinity);   /* arg: 몇 개 (시장 수첩) */
      const mer = w.residents(town.id, true).filter((m) => m.job === "merchant" && m.controller !== "player").sort((a, b) => (b.gold || 0) - (a.gold || 0))[0];
      const O = A.outsideOf(w), cap = (g) => Math.min(have, Math.floor((g || 0) / pr1));   // 금고 → 상인 → 떠돌이 장사꾼(바깥 주머니) 차례로, 다 살 수 있는 쪽, 없으면 가장 많이 사는 쪽
      const who = [["t", cap(town.treasury)], ["m", mer ? cap(mer.gold) : 0], ["o", cap(O.gold)]].reduce((b, x) => (b[1] >= have || x[1] <= b[1] ? b : x));
      const fromT = who[0] === "t", payer = who[0] === "m" ? mer : null;
      const n = who[1], v = pr1 * n;
      if (!(have > 0)) return { text: "팔 물건이 없다." };
      if (!(n > 0)) return { text: "지금은 살 사람이 없다." };
      if (fromT) town.treasury -= v; else if (payer) payer.gold -= v; else O.gold -= v;
      e.tally = e.tally || {}; e.tally.sold = (e.tally.sold || 0) + 1;
      const mine = Math.min(n, (e.made || {})[it] || 0); if (mine > 0) { e.tally.soldMade = (e.tally.soldMade || 0) + 1; e.made[it] -= mine; } // 받은 빵이 아니라 내가 기르거나 만든 것
      e.tally.sellGold = (e.tally.sellGold || 0) + v; if (pl.town !== p.home) e.tally.soldAway = (e.tally.soldAway || 0) + 1;
      const nm = (e.named || []).filter((x) => x.id === it).slice(0, n), extra = nm.reduce((s2, x) => s2 + Math.round(pr1 * A.nameBonus(w, x)), 0);   /* 이름 적힌 연장은 이름값만큼 더 (살 사람이 낼 수 있으면) */
      const bonus = extra < 0 ? Math.max(extra, 1 - v) : extra > 0 && (fromT ? town.treasury : payer ? payer.gold : O.gold) >= extra ? extra : 0;
      if (bonus) { if (fromT) town.treasury -= bonus; else if (payer) payer.gold -= bonus; else O.gold -= bonus; }
      e.named = (e.named || []).filter((x) => !nm.includes(x));
      take(w, it, n); p.gold += v + bonus; A.stockAdd(town, it, n); (town.named = town.named || []).push(...nm);
      text = `${ITEMS[it].name} ${n}개를 팔아 금화 ${v + bonus}닢을 받았다.${bonus < 0 ? ` 거칠게 만든 물건이라 ${-bonus}닢을 덜 받았다.` : bonus ? ` 좋은 물건 ${nm.length}개는 이름값으로 ${bonus}닢을 더 받았다.` : ""}`;
      return finish(w, text, 0, 0);
    } else if (/^gear:(make|deliver):/.test(id)) {
      const J = makeJob(w, id); if (!halfOf(w, J.key)) for (const [k, n] of Object.entries(J.needs)) take(w, k, n);
      text = makeEnd(w, J).text;
    } else if (id.startsWith("gear:order:")) {
      const gid = id.slice(11), gd = GEAR[gid], mk = makerAt(w, pl, gd.maker);
      p.gold -= gd.price; A.gotPaid(w, mk, gd.price); adjust(mk, p.id, 3);
      (e.gearOrders = e.gearOrders || []).push({ id: gid, town: pl.town, due: w.day + 3, maker: mk.id });
      text = `${mk.name}에게 ${gd.name} 제작을 의뢰했다. 사흘 뒤 일터에 도착한다.`;
    }
    else if (["t_pupil", "t_give", "t_grad", "t_quit"].includes(id)) text = pupilAct(w, pl, id);
    else if (id === "t_duel") { const r = startFight(w, "duel"); return r.ok ? { text: r.text, fight: true } : { text: r.text }; }
    else if (id === "t_cupjoin") { const C = MT(w).cup, L = lordOfTower(w, pl.el); C.reg = true; text = `${L ? jo("탑주 " + L.name, "이/가") + " 고개를 끄덕였다. “" : "“"}좋아요, 올해는 ${jo(w.player.name, "이/가")} 우리 탑의 대표예요. 가을 22일 ${towerName(C.host)}에서 봐요.”`; }
    else if (id === "t_ties") {
      const M = MT(w), C = M.cup, last = M.cups[M.cups.length - 1];
      const ties = towerEls().filter((x) => x !== pl.el).map((x) => `${towerName(x)} ${tieBandName(towerTie(w, pl.el, x))}`).join(" · ");
      const cup = C && !C.done ? ` 올해 학회는 가을 22일 ${towerName(C.host)}.` : "";
      text = `${ties}.${cup}${last ? ` 지난 학회 우승은 ${towerName(last.champ.el)}의 ${last.champ.name}.` : ""}`;
    }
    else if (id.startsWith("t_staff:")) {
      const sid = id.slice(8), st = (root.STAFF_TIERS || []).find((s) => s.id === sid);
      if (!st || p.gold < st.price || (st.needGem && (e.inv.gem || 0) < st.needGem)) text = "재료나 금화가 부족하다.";
      else {
        payTo(w, lordOfTower(w, pl.el), town, st.price);
        if (st.needGem) take(w, "gem", st.needGem);
        give(w, st.id, 1, "마탑에서 지팡이 제작");
        text = `${jo(st.name, "을/를")} 획득했다! 이제 ${st.tier}계층 마법까지 시전할 수 있다.`;
      }
    }
    else if (id === "t_join") {
      const el = pl.el, E = (root.MAGIC_EL || {})[el] || {}, from = p.job, old = JOBS[from].name; A.setJob(p, "mage"); p.tower = el;
      w.record("career", `${jo(old, "이었던/였던")} ${jo(p.name, "이/가")} ${E.tower}의 마법사가 되었다`, { actor: p.id, town: pl.town, imp: 4, wr: 0.4, data: { from, to: "mage", tower: el } });
      text = `이제 나는 ${E.tower}의 마법사다. 직업 기술이 ‘${SKILL.mage.name}’(으)로 바뀌었다.`;
    }
    else if (id === "board") return { text: null, board: true };
    else if (id === "craft") return { text: null, craft: true };
    else if (id === "report") return { text: null, report: true };
    else if (id === "lease:take") {
      const kind = A.ownKind(p.job), fl = kind && A.freeLease(w, pl.town, kind);
      const hh = A.hireOfHand(w, p.id), boss0 = hh && w.npcs[hh.boss];
      if (fl && A.takeLease(w, p, fl)) {
        text = `${w.towns[pl.town].name}에서 ${jo(A.LEASE_NAME[kind], "을/를")} 빌렸다. 첫 임대료 ${fl.rent}닢을 금고에 냈다.`;
        if (hh) { A.unhire(w, hh, null); w.record("hand_out", `${boss0 ? boss0.name : "남"}의 일터에서 일하던 ${jo(p.name, "이/가")} 자기 ${jo(A.LEASE_NAME[kind], "을/를")} 얻었다`, { actor: p.id, target: boss0 ? boss0.id : null, town: pl.town, imp: 3, wr: 0.3, cause: hh.ev ?? null, data: { asset: fl.id, from: hh.asset } }); text += " 일꾼 일은 그만두었다."; }
      }
      else text = "일터를 빌릴 수 없다.";
    }
    else if (id === "land:buy") {
      const myL = A.leaseOf(w, p), kind = A.ownKind(p.job), a = myL ? (myL.lessor === "town" ? myL : null) : kind ? A.freeLease(w, pl.town, kind) : null, pr = a ? A.landPrice(w, a) : 0;
      if (a && A.buyFromTown(w, p, a)) { text = `${w.towns[a.town].name}의 ${jo(A.LEASE_NAME[a.kind], "을/를")} 금화 ${pr}닢에 샀다. 이제 임대료를 내지 않는다.`; const hh = A.hireOfHand(w, p.id); if (hh) A.unhire(w, hh, null); }
      else text = "살 수 없다.";
    }
    else if (id === "land:sell") {
      const a = A.landsOf(w, p)[0], by = a && A.landBuyer(w, a, p.id), g0 = p.gold;
      if (a && A.sellLand(w, a)) text = `${jo(A.LEASE_NAME[a.kind], "을/를")} ${by ? by.name + "에게" : "마을에"} 팔고 금화 ${Math.round(p.gold - g0)}닢을 받았다.`;
      else text = "팔 수 없다.";
    }
    else if (id === "land:rent") {
      const a = A.landsOf(w, p).find((x) => x.lessor === null), tn = a && A.landTenant(w, a, p.id);
      if (a && tn && A.rentOut(w, a, tn)) text = `${jo(A.LEASE_NAME[a.kind], "을/를")} ${tn.name}에게 임대했다. 계절마다 ${a.rent}닢이 들어온다.`;
      else text = "빌릴 사람이 없다.";
    }
    else if (id === "lease:end") {
      const myL = A.leaseOf(w, p);
      if (!myL) text = "빌린 일터가 없다.";
      else if (A.passLease(w, myL, p)) text = `빌린 ${jo(A.LEASE_NAME[myL.kind], "을/를")} 이웃에게 넘기고 웃돈 ${myL.rent * 3}닢을 받았다.`;
      else { A.endLease(w, myL, "스스로"); text = `빌린 ${jo(A.LEASE_NAME[myL.kind], "을/를")} 마을에 돌려주었다.`; }
    }
    else if (id === "debt:borrow") {
      const kind = A.ownKind(p.job), amt = kind ? A.rentAsk(w, p.town, kind) * 3 : 20;
      const d = A.borrow(w, p, amt, "길드에서 빌림");
      text = d ? `마을 금고에서 금화 ${amt}닢을 빌렸다. ${w.date(d.due)}까지 갚는다.` : "금고에서 빌릴 수 없다.";
    }
    else if (id === "debt:repay") {
      const myD = A.debtOf(w, p);
      if (!myD) text = "갚을 빚이 없다.";
      else {
        const paid = A.repay(w, myD, Math.floor(p.gold || 0));
        text = myD.left <= 0 ? `금화 ${paid}닢을 내고 빚을 다 갚았다.` : `금화 ${paid}닢을 갚았다. 남은 빚 ${myD.left}닢.`;
      }
    }
    else if (id === "surrender") { const f = payFine(w); text = `벌금 ${f}닢을 내고 수배를 풀었다.`; }
    else if (id === "supply:take") {
      const c = w.towns[pl.town].crate, what = A.cargoText(c.goods), m = root.Story.addMission(w, { type: "supply", crate: c, what, town: pl.town, due: w.day + 3, reward: c.fee });
      if (!m) return { text: "맡은 일이 너무 많다." };
      delete w.towns[pl.town].crate; e.nav = m.id; text = `${jo(what, "을/를")} 챙겼다.`;
    }
    else if (id === "supply:drop") text = root.Story.dropSupply(w);
    else if (id.startsWith("army:")) { const k = id.slice(5), r = A.armyBuy(w, pl.kind === "camp" ? "camp" : natSide(w), k, e.inv[k]); take(w, k, r.n); p.gold += r.gold; text = `${ITEMS[k].name} ${r.n}개를 납품하고 금화 ${r.gold}닢을 받았다.`; }
    else if (id === "skirmish" || id === "frontline" || id === "defend" || id === "assault" || id === "lord") { const r = startFight(w, id); return r.ok ? { text: r.text, fight: true } : { text: r.text }; }
    else if (id === "enlist") { enlist(p, w); syncPos(w); text = "전선으로 떠났다."; return finish(w, text, 0, 0); }
    else if (id === "nap") return finish(w, nap(w), 0, 0);
    else if (id === "rest") { p.energy = Math.min(100, p.energy + 12); p.health = Math.min(10, p.health + 0.5); p.mood = (p.mood ?? A.moodBase(p)) * 0.95 + A.moodBase(p) * 0.05; text = "한숨 돌렸다."; }
    else if (id === "family") {
      const fam = [...family(p)].map((i) => w.npcs[i]).filter((x) => x.alive && x.town === p.town && !x.at_war);
      for (const x of fam) { adjust(x, p.id, 6); adjust(p, x.id, 5); A.lift(x, 0.1); A.lift(p, 0.1); }
      text = fam.length ? `${jo(fam.map((x) => x.name).join(", "), "과/와")} 함께 시간을 보냈다.` : "함께할 가족이 이 마을에 없다.";
    } else if (id === "settle") { const kin = A.moveHome(w, pl.town); text = `${jo(town.name, "이/가")} 이제 내 집이다. ${kin.length ? `${jo(kin.map((x) => x.name).join(", "), "이/가")} 짐을 꾸려 길을 나선다.` : "집 앞마당을 밭으로 일굴 수 있다."}`; w.record("travel", `${jo(p.name, "이/가")} ${jo(town.name, "에/에")} 자리를 잡았다`, { actor: p.id, town: pl.town, imp: 3, wr: 0.3 }); }
    return finish(w, text, def.min, def.e);
  }
  /** 주점의 여행자가 들려주는 가까운 두 마을의 시세: 이 마을보다 비싸게 팔릴 것과 넉넉한 것. 하나씩 들을 때마다 장부(ext.stockSeen)에 적힌다 */
  function priceTalk(w, here) {
    const e = ext(w), [hx, hy] = TOWN_POS[here] || [0, 0]; e.stockSeen = e.stockSeen || {};
    const all = Object.values(w.towns).filter((t) => t.id !== here && !t.fallen && !t.border && TOWN_POS[t.id]).sort((a, b) => Math.hypot(TOWN_POS[a.id][0] - hx, TOWN_POS[a.id][1] - hy) - Math.hypot(TOWN_POS[b.id][0] - hx, TOWN_POS[b.id][1] - hy));
    const note = (t) => { e.stockSeen[t.id] = { day: w.day, stock: { ...(t.stock || {}) }, ask: { ...(t.ask || {}) }, short: Object.keys(t.short || {}).filter((id) => t.short[id] >= 2), how: "주점 손님" }; };
    // 여행자는 가까운 마을부터, 그중에서도 값 좋은 물건이 있는 마을 얘기를 먼저 한다 (없으면 가까운 두 마을)
    const old = { ...e.stockSeen }; all.forEach(note);
    const good = all.filter((t) => bestDeal(w, here, t.id, w.player ? w.player.gold : Infinity));
    for (const t of all) if (old[t.id]) e.stockSeen[t.id] = old[t.id]; else delete e.stockSeen[t.id];
    return [...good, ...all.filter((t) => !good.includes(t))].slice(0, 2).map((t) => () => {
      note(t);
      const d = bestDeal(w, here, t.id, w.player ? w.player.gold : Infinity), lots = Object.entries(t.stock || {}).filter(([id]) => ITEMS[id]).sort((a, b) => b[1] - a[1]).slice(0, 1).map(([id]) => ITEMS[id].name);
      return d ? `${t.name}에선 ${jo(ITEMS[d.id].name, "이/가")} ${d.sell}닢쯤 해요. 여기보다 ${d.sell - d.buy}닢 비싸요.` : lots.length ? `${t.name}엔 ${jo(lots[0], "이/가")} 남아돌아요.` : `${t.name} 시장은 텅 비었어요.`;
    });
  }
  /** 여기서 사서 다른 마을(to)에 팔면 가장 남는 물건 (내가 아는 그 마을 재고로 셈한다) */
  function bestDeal(w, here, to, budget = Infinity) {
    const e = ext(w), seen = (e.stockSeen || {})[to], home = w.towns[here]; if (!seen || !home) return null;
    const merch = w.player && w.player.job === "merchant" ? 1.3 : 1;
    let best = null;
    for (const id of Object.keys(home.stock || {})) {
      if (!ITEMS[id] || !STOCKED(id) || !(home.stock[id] > 0) || ITEMS[id].tool) continue;
      const buy = buyPrice(w, home, id), sell = Math.round(A.stockSellPrice(w, { id: to, stock: seen.stock || {}, ask: { ...(seen.ask || {}) } }, id) * merch);
      const n = Math.min(3, home.stock[id], Math.floor(budget / buy)); // 가진 돈으로 살 수 있는 만큼 (많아야 셋)
      if (n < 1 || sell - buy <= 0) continue;
      if (!best || (sell - buy) * n > best.gain * best.n) best = { id, to, buy, sell, gain: sell - buy, n };
    }
    return best;
  }
  function finish(w, text, mins, energy) { if (text) log(w, text); spend(w, mins || 0, energy || 0); return { text }; }
  function reportCrime(w, evId) {
    const p = w.player;
    const j = [...w.journal].reverse().find((x) => x.e === evId);
    const ev = w.events[evId];
    if (!ev || !j) return "신고할 일을 골라야 한다.";
    const guards = w.residents(p.town, true).filter((g) => JOBS[g.job].guard && g.controller !== "player").length;
    if (!guards) return "이 마을엔 경비병이 없다.";
    j.r = 1;
    const c = w.npcs[ev.actor];
    if (j.s === "seen" || j.s === "self" || w.rng.next() < 0.4) {
      c.jail = Math.max(c.jail, ev.kind === "murder" ? 20 : w.rng.randint(4, 8));
      w.record("report", `${jo(p.name, "이/가")} ${c.name}의 일을 고발해 ${jo(c.name, "이/가")} 감옥에 갇혔다 (${ev.text})`, { actor: p.id, target: c.id, town: p.town, imp: 4, sent: -8, wr: 0.4 });
      if (root.Story) root.Story.onArrest(w, c);
      spend(w, 30, 2);
      return `${jo(c.name, "이/가")} 붙잡혀 갔다.`;
    }
    spend(w, 30, 2);
    return `경비대는 "소문만으로는 잡아갈 수 없다"며 돌려보냈다.`;
  }
  function knownCrimes(w) {
    const p = w.player, seen = new Set(), out = [];
    for (let i = w.journal.length - 1; i >= 0; i--) {
      const j = w.journal[i], e = w.events[j.e];
      if (!e || seen.has(e.id) || !["theft", "revenge", "murder", "duel", "assault"].includes(e.kind) || e.actor === null || e.actor === p.id || j.r) continue;
      const c = w.npcs[e.actor];
      if (!c.alive || c.at_war || c.jail > 0) continue;
      seen.add(e.id); out.push({ e, j });
      if (out.length >= 8) break;
    }
    return out;
  }

  // ================================================================ 이곳의 사람들
  /** 요즘 형편 한마디 (인물 수첩): 앓는 중·일을 놓음·상중 */
  function lifeState(w, n) {
    if (!n.alive) return "";
    const I = A.illOf(n), out = [];
    if (I) out.push(I.hurt ? "다쳐서 쉬는 중" : `${jo(I.name, "으로/로")} 앓는 중`);
    if (n.retired) out.push(`${w.ago(n.retired)} 은퇴했다`);
    if (n.grief && w.npcs[n.grief.of]) out.push(`${jo(w.npcs[n.grief.of].name, "을/를")} 잃고 상중`);
    return out.join(" · ");
  }
  const riteWhy = (w, a) => { const R = (w.rites || []).find((x) => x.id === a.rite); return !R ? "방문 중" : R.kind === "wedding" ? "혼례 보러" : `${w.npcs[R.a].name}의 장례에`; };
  function activity(w, n) {
    if (n.away && w.towns[n.away.at]) { const home = w.towns[n.town].name, a = n.away, hn = a.host !== undefined && w.npcs[a.host] ? w.npcs[a.host].name : ""; return `${home}에서 온 손님 · ${{ see: hn ? jo(hn, "을/를") + " 보러" : "방문 중", shop: "장 보러", heal: "치료받으러", tour: "구경하러", refuge: "피난", care: "다친 사람을 돌보러", rite: riteWhy(w, a) }[a.why] || "방문 중"}`; }
    if (n.going && !n.trip) return "마차 기다리는 중";
    if (sellingAt(w, n) >= 0) return "장날 노점을 보는 중";
    const towerEl = n.towerLord || n.towerApprentice;
    if (towerEl && !n.trip && !n.away && !n.at_war && !(n.jail > 0) && !(n.life && n.life.day === w.day && n.life.act === "rite")) { // 탑주·수습 마법사
      const k = walkers.get(n.id), h = hour(w), bd = towerOf(towerEl), who = n.towerLord ? "탑주" : "수습", LL = lordLandOf(towerEl);
      const C = MT(w).cup, cupDay = C && C.day === w.day && h >= 9 && h < 17 && n.towerLord;
      const what = cupDay ? (C.ents && C.ents.some((x) => x.id === n.id) && !C.done ? "학회 대련에 나옴" : "학회 구경 중") : A.asleep(w, n) ? "탑에서 자는 중" : k && k.inside && bd ? `${floorName(bd, k.f || 0) || "탑"}에서 ${w.war.active ? "결계 치는" : n.towerLord ? "연구" : "연구 돕는"} 중` : n.towerApprentice && fieldOut(w, n) ? (k && k.path && k.path.length ? "표본 채집하러 가는 중" : `${LL.name}에서 표본 채집`) : "탑으로 돌아가는 중";
      return `${who} · ${what}`;
    }
    { const L = n.life && n.life.day === w.day ? n.life : null, I = A.illOf(n);
      if (I && !n.trip && (!L || ["rest", "sleep"].includes(L.act))) return I.hurt ? "다쳐서 쉬는 중" : `${jo(I.name, "으로/로")} 앓는 중`;
      if (L && L.act === "rite") { const R = (w.rites || []).find((x) => x.id === L.rite); if (R) return R.kind === "wedding" ? ([R.a, R.b].includes(n.id) ? `${jo(w.npcs[n.id === R.a ? R.b : R.a].name, "과/와")} 혼례 올리는 중` : `${jo(w.npcs[R.a].name, "과/와")} ${w.npcs[R.b].name}의 혼례에`) : `${w.npcs[R.a].name}의 장례에`; }
      if (L && L.act === "help") { const par = w.npcs[L.with]; return `${par ? par.name + " 곁에서 " : ""}${(JOBS[L.job] || {}).name || ""} 일 돕는 중`; } }
    const di = dailyIntentActive(w, n);
    if (di) return INTENT_LABEL[di];
    const k = walkers.get(n.id);
    if (!k) return n.at_war ? "전선" : "어딘가";
    if (n.jail > 0) return "감옥";
    const tr = n.trip && (w.trips || []).find((x) => x.id === n.trip);
    if (tr) { const to = w.towns[tr.to].name, wait = w.day * 1440 + w.clock < tr.t0; return tr.by !== n.id ? `${jo(to, "으로/로")} 마차 타고 가는 중` : wait ? `${jo(to, "으로/로")} 떠날 준비 중` : tr.kind === "goods" ? `${jo(to, "으로/로")} 짐 나르는 중` : tr.kind === "walk" ? `${jo(to, "으로/로")} 걸어가는 중` : `${jo(to, "으로/로")} 마차 모는 중`; }
    const L = n.life && n.life.day === w.day ? n.life : null;
    if (L) {
      const where = { tavern: "주점에서 ", market: "시장에서 ", temple: "신전에서 ", meadow: "들판에서 ", river: "냇가에서 ", hill: "언덕에서 ", square: "광장에서 ", house: "집에서 " }[L.place] || "";
      // '○○와 함께'는 그 사람이 지금 실제로 같은 자리에서 나와 함께일 때만 (그 사람의 하루가 바뀌었으면 쓰지 않는다)
      const fw = L.with !== undefined ? w.npcs[L.with] : null, FL = fw && fw.life && fw.life.day === w.day ? fw.life : null;
      const together = fw && fw.alive && (fw.controller === "player" ? L.appt !== undefined : FL && FL.with === n.id && FL.place === L.place && FL.act === L.act);
      const withN = together ? ` (${jo(fw.name, "과/와")})` : "";
      if (k.path && k.path.length && L.act !== "sleep") return { work: "일하러 가는 중", meal: "밥 먹으러 가는 중", play: "놀러 가는 중", social: "만나러 가는 중", shop: "장 보러 가는 중", pray: "기도하러 가는 중" }[L.act] || "걷는 중";
      if (L.act === "work" && n.job === "guard" && A.nightWatch(w, n)) return "야간 순찰 중";
      if (L.act === "work" && siteKeyOf(w, n)) return "공사장에서 일하는 중";
      if (L.act === "work") return `${(JOBS[n.job] || {}).name || ""} 일하는 중`;
      if (L.feast) return `광장에서 ${A.LIFE_LABEL_FEAST}`;
      return (L.act === "meal" || L.act === "social" || L.act === "play" ? where : "") + A.LIFE_LABEL[L.act] + withN;
    }
    if (k.inside) return A.asleep(w, n) ? "집에서 자는 중" : "건물 안";
    if (k.chase) return "나를 쫓는 중!";
    if (k.fight) return "나와 싸우는 중!";
    const near = MAP.places.filter((p) => p.town === n.town).map((p) => [p, dist(p.x, p.y, k.x, k.y)]).sort((a, b) => a[1] - b[1])[0];
    if (!near || near[1] > 4) return "걷는 중";
    const pk = near[0].kind;
    return { fields: "밭일 중", tavern: "주점에서 쉬는 중", market: "시장에서", forge: "대장간에서", temple: "신전에서", guild: "길드에서", square: "광장에서", inn: "여관 앞", house: "집 앞" }[pk] || "근처";
  }
  function peopleHere(w) {
    const p = w.player;
    if (!p || !w.ppos) return [];
    const t = townAt(w.ppos.x, w.ppos.y);
    const out = [];
    for (const [id, k] of walkers) {
      const n = w.npcs[id];
      if (t ? A.locOf(n) !== t || n.trip || n.at_war : dist(k.x, k.y, w.ppos.x, w.ppos.y) > 14) continue; // 마을 안: 지금 이 마을에 있는 사람 (다니러 온 손님 포함)
      out.push({ n, k, act: activity(w, n), d: dist(k.x, k.y, w.ppos.x, w.ppos.y) });
    }
    return out.sort((a, b) => (a.k.inside - b.k.inside) || a.d - b.d);
  }

  // ================================================================ 얻는 곳
  /* 아이템을 어디서 얻는지. 채집물·작물·짐승·제작법·가게·직업 기술·유적 정보에서 만든다.
   * 새 아이템은 정의에 source: ["…"]를 주면 그 문장이 맨 앞에 붙는다. */
  const FORAGE_SRC = {
    apple: "사과나무에서 딴다 (여름·가을)", berry: "덤불에서 딴다 (봄·여름)", herb: "숲의 약초를 딴다 (겨울 제외)", mushroom: "숲의 버섯을 딴다 (겨울 제외)",
    flower: "들판의 들꽃을 딴다 (겨울 제외)", branch: "나무 밑에서 줍는다 (맨손, 같은 나무는 2일 뒤 다시)", stone: "바위 주변에서 줍는다 (맨손, 다음 날 다시)",
    fiber: "마을 밖 풀밭이나 덤불에서 뜯는다 (맨손)", wood: "도끼로 나무를 벤다",
  };
  const ANIMAL_ZONE = { rabbit: "들판", deer: "들판·숲", boar: "숲", wolf: "북쪽 황무지·숲, 밤", chicken: "공동 우리 (잡으면 범죄)", sheep: "공동 우리 (잡으면 범죄)", cow: "공동 우리 (잡으면 범죄)", pig: "공동 우리 (잡으면 범죄)" };
  const SKILL_SRC = { bread: "빵집 주인 기술: 밀 2개로 빵 3개", honey: "양봉가 기술: 하루 한 번", dish: "요리사 기술: 먹을거리 2개로" };
  /* ---- 시장 수첩 (docs/ECONOMY.md 9-4 · 9-5): 칸 · 물건 줄 · 두 문장 설명 · 내놓는 사람 */
  const USES = () => { const u = {}; const add = (id, out) => { (u[id] = u[id] || []); if (!u[id].includes(out)) u[id].push(out); };
    for (const x of A.CONTENT.works) for (const id of Object.keys(x.needs || {})) for (const o of Object.keys(x.gives || {})) add(id, o);
    for (const r of A.CONTENT.recipes) for (const id of Object.keys(r.needs || {})) add(id, r.out);
    add("wheat", "meal"); return u; };
  let usesMemo = null;
  const usesOf = (id) => ((usesMemo = usesMemo || USES())[id] || []).filter((o) => ITEMS[o]);
  /** 칸: food 음식 · tool 도구 · mat 재료 · cons 소모품 · etc 기타 (물건 표시로 저절로) */
  function marketCat(id) {
    const it = ITEMS[id] || {};
    if (it.tool || it.weapon) return "tool";
    if (it.heal || it.teaches || ["salve", "fever_tonic", "potion", "elixir", "rope", "letter", "love_letter"].includes(id)) return "cons";
    if ((it.food || it.energy) && !id.startsWith("seed")) return "food";
    if (usesOf(id).length || (A.SOURCES || {})[id]) return "mat";
    return "etc";
  }
  /** 두 문장 설명: 무엇인지 · 어디에 쓰이는지 (레시피에서 저절로) */
  function itemDesc(w, id) {
    const it = ITEMS[id] || {}, us = usesOf(id).slice(0, 2).map((o) => ITEMS[o].name);
    const S = (A.SOURCES || {})[id] || {}, maker = A.CONTENT.works.find((x) => x.gives && x.gives[id] && A.JOBS[x.job]);
    const from = S.by && S.by.includes("@seasonal") ? "밭에서 수확한 작물." : S.ranch ? "목장에서 생산한 물건." : S.by && S.by.includes("adventurer") ? "모험가가 들에서 구해 온 물건." : S.by && S.by.includes("builder") ? "목수가 구해 온 물건." : S.out ? "바깥 상단이 들여오는 물건." : maker ? `${jo(A.JOBS[maker.job].name, "이/가")} 만든 물건.` : `${it.name || id}.`;
    const what = it.hint ? it.hint.replace(/[.。]?$/, ".") : from;
    const use = us.length ? `${us.length > 1 ? `${jo(us[0], "이나/나")} ${us[1]}` : us[0]}의 재료로 쓰인다.` : "";
    return [what, use].filter(Boolean);
  }
  /** 이 물건을 시장에 내놓는 사람들 (직업 이름 · 바깥 상단 · 목장) */
  function sellersOf(w, id) {
    const out = new Set(), S = (A.SOURCES || {})[id] || {};
    for (const x of A.CONTENT.works) if (x.gives && x.gives[id] && A.JOBS[x.job]) out.add(A.JOBS[x.job].name);
    for (const b of S.by || []) { if (b === "@seasonal") out.add(A.JOBS.farmer.name); else if (A.JOBS[b]) out.add(A.JOBS[b].name); }
    if (S.ranch) out.add("목장"); if (S.out || ["iron_bar", "salt", "herb", "spice"].includes(id)) out.add("바깥 상단");
    if (!STOCKED(id)) out.add("가게");
    return [...out];
  }
  /** 시장 물건 줄: 재고가 있거나 값이 불린 것 + 늘 파는 것(밧줄 · 철 씨앗). 값 · 어제 값 · 재고 · 칸 */
  function marketGoods(w, tid) {
    const t = w.towns[tid], st = (t && t.stock) || {}, prev = (t && t.askPrev) || {}, out = [];
    for (const id of new Set([...Object.keys(st), ...Object.keys((t && t.ask) || {})])) {
      if (!ITEMS[id] || !STOCKED(id) || ["hoe", "axe"].includes(id) && !(st[id] > 0)) continue;
      if (!(st[id] > 0) && !(t.ask || {})[id]) continue;
      const price = buyPrice(w, t, id), pv = prev[id] != null ? Math.max(1, Math.round(prev[id])) : null;
      out.push({ id, price, prev: pv, stock: st[id] || 0, cat: marketCat(id) });
    }
    for (const id of ["rope", "rod", ...seedsOnSale(w)]) if (ITEMS[id]) out.push({ id, price: ITEMS[id].price, prev: null, stock: Infinity, cat: marketCat(id), fixed: true });
    return out.sort((a, b) => (b.stock > 0) - (a.stock > 0));   /* 살 때마다 자리가 바뀌지 않게 재고 수로는 줄 세우지 않는다 */
  }
  /** 내가 팔 수 있는 것: 개수 · 개당 받는 값 */
  function marketSells(w) {
    const e = ext(w); return Object.keys(e.inv).filter((id) => ITEMS[id] && ITEMS[id].sell && sellCount(w, id) > 0).map((id) => ({ id, n: sellCount(w, id), price: sellPrice(w, id), cat: "sell" }));
  }
  function sourcesOf(w, id) {
    const it = ITEMS[id] || {}, out = [...(it.source || [])];
    if (FORAGE_SRC[id]) out.push(FORAGE_SRC[id]);
    for (const [cid, c] of Object.entries(CROPS)) if (c.item === id) out.push(`밭에서 기른다: ${ITEMS[SEED_OF[cid]].name}(시장) · ${c.seasons.join("·")} · ${c.days}일`);
    const hunters = Object.entries(ANIMAL).filter(([, a]) => a.drop.some(([d]) => d === id)).map(([k, a]) => `${a.name}(${ANIMAL_ZONE[k] || ""})`);
    if (hunters.length) out.push(`사냥한다: ${hunters.join(", ")}`);
    if (it.fish) out.push(`낚는다: 물가 · ${it.hint}`); else if (it.any === "fish") out.push("낚는다: 물가에서 낚싯대로"); else if (id === "rod") out.push("시장에서 산다");
    for (const r of A.CONTENT.recipes) if (r.out === id) out.push(`만든다: ${Object.entries(r.needs).map(([n, k]) => `${ITEMS[n].name} ${k}`).join(", ")}${r.station === "workbench" ? " (집 작업대)" : ""}${r.know ? ` · ‘${A.KNOW(r.know).name}’ 필요` : ""}`);
    if (["hoe", "can", "axe", "dagger", "sword"].includes(id)) out.push("대장간에서 산다");
    if (id === "bread" || id.startsWith("seed_")) out.push("시장에서 산다");
    if (id === "potion") out.push(`신전에서 산다 (금화 ${it.price})`);
    if (SKILL_SRC[id]) out.push(SKILL_SRC[id]);
    if (A.CONTENT.loot.some((l) => l.id === id)) out.push("옛 유적의 석판 밑이나 흙더미에서 드물게 나온다");
    return out.length ? out : ["얻는 곳이 알려지지 않았다"];
  }

  const G = { litBd, tiredAt, haveN, hashN, fairs, fairOpen, fairSeat, banditNews, holdFight, sendOff, startBout, roadStep, roadPerson, roadNear, boardCoach, rideFare, lifeState,
    nationCloth, townNation, CAN_MAX, canLeft, canSource, isMarketDay, stallOpen, arrived, stallAt, stallGoods, stallSeller, stallVendor, stallCount, sellingAt, STALL_AT, wallLevelAt, bridgeLevelAt, creekAt, creekCross, get fight() { return fight; }, startRound, stepRound, roundGoal, takeReadyRound, roundSpots, workNow, WORLD_DO, isStepWork, planSteps, workNone, thiefAtLarge, nabThief, stepDone, startWs, wsNow, wsDo, wsHere, stepWs, wsGathered, wsGoal, wsTiles, wsHud, wsHint, wsTakeGame, wsGameWork, wsGameDone, autoStay, wsCancel, registerHandWork, handNow, handSpots, handTick, handDone, handItems, handCheck, handStop, bringIn, penSpot, inPenRect, grazeDay, faceOf, mixShelf, mixOut, mixLook, mixDish, nameDish, whenOk, farmTiles, DEV_FAC, DEV_ORDER, devOf, devDawn, devDonate, devSignAt, devName, nextProject, closetOf, grantOutfit, closetIds, RACK_STEPS, racksOf, orderRacks, rackBuilder, unhangStale, DESIGN_PAL, COLOR_WORD, tjobOf, isTailor, saveDesign, blankDesign, colorShare, tailorOrders, orderText, fillOrder, dressNpc, hangDesign, unhangDesign, shelfDay, wearers, tailorLine, tailorLines, setPreview, designOf, designMain, designsOf, makeDesign, orderOutfit, pickupOutfit, myDesigns, wearDesign, takeOffDesign, tailorOf, tailorStars, tailorPrice, ordersOf, DESIGN_SIZE, DESIGN_SLOT, DESIGN_BASE_NAME, PATTERNS, syncRests, restAt, monumentAt, restOf, restKindOf, startFight, testLordFight, skipIntro: () => { if (fight && fight.intro > 0.5) fight.intro = 0.5; }, updateFight, fightAttack, fightSpecial, fightCycle, fightRoll, fightCam, coverAt, inBush, fightRepair, SIEGE, LORD, LORD_MOVES, LEAD, leadAt, COMBOS, lordPhase, ensureChain, realmSeen, revealRealm, inRealm, nodeAt, REALM, endFight, banditCheck, banditNews, raidCheck, myMagic, ensureSpell, castSpell, staffTierOf, magicTier, hasManaRing, spellOf, spellsOf, pickSpell, soldierLook, armyLook, spellAim, spellSlots, spellInfo, knowsSpell, canSwapSpells, equipSpell, unequipSpell, foeKinds, absMin, natSide, battleWork, battleStyle, finishBattle, placeIn, buyPrice, STOCKED, bestDeal, workEvent, WORK_EVENTS, syncGenItems, JOBMAKE, jobDraft, checkJobDraft, workSig, sameWork, draftWork, createJob, itemValue, HANDS, registerHand, toolReady, workReady, finishWork, GEAR, gearFx, myPlace, gearArrive, gearDay, gearAskNow, gearAnswer, dealTop, gearPut, namedGear, jobReady, houseAsset, furnKey, sourcesOf, note, codexHas, catOf, CODEX_CATS, knownRecipes, zoneName,
    makeJob, makeEnd, makeNow, lordHere, halfOf, take, benchAt, benchDone,
    ruined, wrecked, scorched, burntTown, heldTown, fires, fireGrow, fireAt, mending, burnOf, ruinFx, ruinList, shutWhy, garrison, garrisonCheck, BURN, warPosts, postGuards, armySpot, spotName, MAP, T, O, MW, MH, TOWN_POS, FRONT, REALM, rebuildMap, plotAt, styleOf, crossOK, unstick, inviteAt, seeOut, breakinAt, residentsOf, canExpand, houseExpandOptions, applyHouseWork, houseOfNpc, practice, startBuildWork, siteOf, siteAt, siteHaul, siteBuild, siteRate, siteKeyOf, siteTurn, siteHour, buildSites, syncSites, siteCrew, startFix, spend, renoOptions, orderReno, renoDawn, renoName, stationPlaces, findSite, insideBuilding, furnitureIn, entryOf, canEnter, readScroll, ITEMS, berryReady, projectiles, updateProjectiles, throwAt, recipes, craft, stationReady, nearHome, grassy, CROPS, SKILL, ANIMAL, animals, walkers,
    walkable, standOK, bodyFits, footRects, FLOORS, floorsOf, floorOf, floorName, stairsOn, stepOnStairs, ensureTowerLords, lordOfTower, towerOf, towerWorldDay, towerTiesDay, towerTie, towerTieBase, tieBandName, towerFriends, towerEls, MT, CUP, cupRound, cupOpp, cupAdvance, battleMages, PUPIL, pupilReady, sampleSpot, takeSample, pupilAct, fieldOut, lordSpot, apprenticeSpot, apprenticesOf, towerApprentices, lordLandOf, fieldTiles, townAt, placeOf, findPath, objAt, ext, has, give, take, absMin, clockText, hour, isNight,
    setup, newLife, liveAs, resetLife, extOf, blockedReason, tick, jailDay, bail, bailOf, knock, insideOf, whoIsHome, spend, sleep, nap, napTo, faint, syncPos, placeIn, move, facingTile, face, useAt, eat,
    beckon, handGiven, rollLoot, findAt, updateAnimals, updateWalkers, crushGlance, confessPose, visibleNPCs, say, npcAtTile, forageReady, farmDawn, canTill, homeBuilding, handPay, wagePaid, wearOrder, gearBought, startFor, boxAt, tillAt, tillPlaces, takeBox, takeTill, hireDawn, myShopHere, myShopDay,
    buildingMenu, srcKnown, seeSrc, workCond, doBuilding, stayOn, stayEnd, stayAll, faceSpot, seatOf, takeSeat, marketGoods, marketSells, marketCat, itemDesc, sellersOf, reportCrime, knownCrimes, crime, peopleHere, activity, scheduleSpot, dailyIntentWindow, weaponDmg, log, attackNPC,
    fHitMe, fDamage, feel, FEEL, punch, PUNCH, hitSoft, fineOf, payFine, breakLoose, arrest, isWarm, coldK, woolHat, hitAnimal, herdGone, gateOpen, gateAjar, penPass, gateTown, toggleGate, leadAnimal, strays, herdDays, herdOf, herdChore, townHerder, myPenKey, herdUnlocked, plotAsset, HERD_PRICE, OWN_CAP, ensureHerders, PIG_DAYS, PEN_CAP, GROW_DAYS, BROOD_DAYS, herdBreed, feedTrough, collectEggs, troughOf, penOfObj, herdYield, TROUGH_MAX, FOE, tickFx, popHeal, rankDone, lvCheck, shake: 0, meFlash: 0, popups: [], worldFx: [],
    pendingMins: 0, onLog: null, onPlace: null, onGain: null, onHurt: null, onSwing: null, onTalk: null,
  };
  root.Game = G;
  G.findSite = findSite;
  G.houseSlots = houseSlots;
})(typeof window !== "undefined" ? window : globalThis);
