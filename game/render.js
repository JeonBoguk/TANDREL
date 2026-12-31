/* 탑다운(3/4 시점) 픽셀 렌더러. 16px 타일을 낮은 해상도 버퍼에 그린 뒤 정수배로 확대한다.
 * 아트 방향 B(32px)로 옮기는 중: 버퍼는 두 배 해상도(RES)다. 예전 그림(16px 단위 좌표)은 버퍼에 RES배 변환을 걸어 그대로 그리고,
 * 새 그림(인물 32×48)은 그 해상도 그대로 찍는다. 화면 좌표·클릭·카메라는 모두 예전 단위(this.bw × this.bh)로 센다. */
(function (root) {
  "use strict";
  const G = root.Game, A = root.Asteria;
  const { T, O, MAP, MW, MH } = G;
  const RGT = (x, y) => { const t = MAP.getT(x, y); return t === T.BRIDGE && G.creekCross && G.creekCross(x, y) ? T.WATER : t; };   /* 마을 곁 냇물 건너는 자리는 물로 그리고 그 위에 징검돌 · 다리 그림을 얹는다 (docs/TOWN_GROWTH.md 13) */
  const TS = 16, RES = 2;
  /* 할 말 표시: 흰 말풍선 안 붉은 느낌표 (9×10, 둘레 여백 · 테두리 · 아래 꼬리) */
  const MARK = [
    ".#######.",
    "#wwwwwww#",
    "#wwwrwww#",
    "#wwwrwww#",
    "#wwwrwww#",
    "#wwwwwww#",
    "#wwwrwww#",
    "#wwwwwww#",
    ".###w###.",
    "....#....",
  ];
  const MARK_C = { "#": "#2a2226", w: "#fff8ec", r: "#c0402a" };

  const SEASON = {
    봄: { g: ["#78c04f", "#6fb648", "#82c95a"], g2: "#5e9e3d", floor: ["#4f9a46", "#55a04b"], leaf: ["#3e8f3e", "#4ea24a", "#2f7a34"], blossom: "#f2a7c3" },
    여름: { g: ["#67b544", "#5fab3e", "#72be4c"], g2: "#4e9134", floor: ["#3f8c3f", "#459343"], leaf: ["#2f7d36", "#3a8c3c", "#256b2d"], blossom: null },
    가을: { g: ["#b3a54b", "#a89a44", "#bcae54"], g2: "#8d7e36", floor: ["#8a7a3c", "#937f40"], leaf: ["#d98a2f", "#c9622b", "#e3ab3b"], blossom: null },
    겨울: { g: ["#e7eef1", "#dde7eb", "#eef4f6"], g2: "#c4d2d8", floor: ["#d3dfe3", "#dbe5e8"], leaf: ["#3f6b55", "#4b765f", "#355d4a"], blossom: null },
  };
  const C = {
    dirt: ["#c9a067", "#c09661", "#d1a96f"], sand: ["#e8d49a", "#e2cc90", "#eddaa3"], pave: ["#bdb4a3", "#b2a996"], paveL: "#d0c8b8",
    water: "#3f8fd2", water2: "#6fb3e8", deep: "#2a6cb0", foam: "#d9f0ff",
    cliffTop: "#a68a63", cliffTop2: "#98805a", cliffFace: "#7a6347", cliffFace2: "#6a553c", cliffLine: "#584631",
    field: "#8a5f36", tilled: "#6f4a29", wet: "#4f3420", waste: ["#8a6b5c", "#7f6152"], bridge: "#a87a4c", bridge2: "#8b6138",
    trunk: "#6b4a2b", shadow: "rgba(20,30,10,0.28)", stone: "#9a9ea6", stoneD: "#777c85", fence: "#a3743f", fenceD: "#7c5428",
  };
  const ROOF = { tower: ["#7a5ab0", "#5e4590"], tavern: ["#b8463a", "#93362c"], forge: ["#55555f", "#3f3f47"], temple: ["#5b80c2", "#46669f"], guild: ["#4f7041", "#3c5631"], market: ["#e2b84a", "#c4982f"], tailor: ["#8a6ab0", "#6e5290"], inn: ["#c76a3f", "#a65330"], house: ["#9a5a3a", "#7e472d"] };
  const WALL = { tower: "#8f877b", tavern: "#c08a55", forge: "#8f877b", temple: "#ece4d2", guild: "#b19c74", market: "#e8d6a6", tailor: "#e6dcc8", inn: "#e0c79c", house: "#dcc49a" };
  const JOBC = new Proxy({}, { get: (_, id) => (A.JOBS[id] && A.JOBS[id].color) || "#8a8f9a" });
  const SKIN = { human: "#f1c9a5", elf: "#f6dcc7", dwarf: "#e0a982", beastkin: "#c99566" };
  const HAIR = ["#3b2a1e", "#7a4a26", "#d9b25a", "#a33a2a", "#2a2a2a", "#cfcfcf", "#5a3d7a"];
  const hash = (a, b, c = 0) => { let n = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; return n / 4294967296; };

  const noOf = (n) => (n.look && n.look.no !== undefined ? n.look.no : n.id);   /* 생김새 번호: 옷 · 모자 · 얼굴을 고르는 바탕. 세계마다 다르고, 없던 옛 저장은 인물 번호 */

  // ================================================================ 인물 그리기 (도트)
  /* 종족 정의의 look(skin·hair·ears·beard·tail·short·curly)과 직업 정의의 look(hat·apron·trim)·color로 그린다.
   * 새 종족이나 직업을 더하면 따로 그림을 그리지 않아도 그 정의대로 그려진다. 결과는 캐시한다. */
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, bl = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; bl *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; bl += (255 - bl) * f; }
    return "#" + [r, g, bl].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join(""); };
  const HAIR_STYLES = ["short", "long", "pony", "bun", "spiky", "bob", "braid", "curly"];
  const PANTS_POOL = ["#4a4058", "#3a3a46", "#5a4a3a", "#3a4a5a", "#4a4a3a", "#6a5a4a", "#2e3440"];
  const CLOTH_POOL = ["#8a5a3a", "#5a6a3a", "#3a5a7a", "#7a3a3a", "#6a5a7a", "#a08a5a", "#4a6a6a", "#7a6a4a", "#9a6a6a", "#5a5a5a"];
  /* 직업 정의의 모자(look.hat)가 이것이면 사람마다 이 가운데 하나 (null은 안 씀). 제복 모자(투구·요리모자·두건 등)는 그대로 */
  const HAT_CHOICES = { straw: ["straw", "straw", "bandana", "cap", "felt", "kerchief", "beanie", null, null, null], cap: ["cap", "cap", "beanie", "felt", "feather", null, null], bandana: ["bandana", "bandana", "beanie", "kerchief", "felt", null],
    chef: ["chef", "chef", "chef", "bandana", "kerchief"], helmet: ["helmet", "helmet", "helmet", null], witch: ["witch", "witch", "witch", "hood", "felt"], hood: ["hood", "hood", "hood", "kerchief", null],
    veil: ["veil", "veil", "straw", null], "": [null, null, null, null, null, null, "cap", "beanie", "felt", "kerchief", "flower", "ribbon"] };
  const mixc = (a, b, t) => { const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], A = p(a), B = p(b);
    return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  /* 옷에 보이는 삶 (docs/DIVERSITY.md 8장): 자란 나라의 빛깔, 새 옷을 하던 때의 형편(n.dress), 해진 정도(n.wear). 플레이어도 같다: 고른 모양과 색은 그대로 두고 물 빠짐과 덧댄 자리만 얹힌다 */
  const satur = (hex, k) => { const p = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), m = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11; return "#" + p.map((v) => Math.round(Math.max(0, Math.min(255, m + (v - m) * k))).toString(16).padStart(2, "0")).join(""); };
  const lifeCloth = (hex, dress, worn) => { let c = dress === 0 ? mixc(hex, "#9c8d74", 0.45) : dress === 2 ? shade(satur(hex, 1.45), -0.06) : hex; if (worn) c = mixc(c, "#b3a68e", 0.35); return c; };
  /** 기운 자리: 옷 도안(designOf)과 같은 꼴의 판에 다른 천 조각을 덧댄다. D가 없으면 민무늬 옷, knee는 바지 무릎 */
  function patched(D, col, bit, no, knee) {
    const W = D ? D.fw : 20, H = D ? D.fh : 23, k = D ? D.cols.length : 1, u = knee ? (hash(no, 41, 3) < 0.5 ? 0.12 : 0.62) : 0.28 + hash(no, 42, 3) * 0.3, v = knee ? 0.4 : 0.5 + hash(no, 43, 3) * 0.2;
    const x0 = Math.round(u * W), y0 = Math.round(v * H), pw = Math.max(3, Math.round(W * 0.2)), ph = Math.max(3, Math.round(H * 0.17));
    const lay = (g, gw, gh) => { let s = ""; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const a = i - x0, b = j - y0, on = a >= 0 && b >= 0 && a < pw && b < ph; s += !on ? (g ? g[j * gw + i] || "." : "0") : (a + b) % 2 === 0 && (a === 0 || b === 0 || a === pw - 1 || b === ph - 1) ? (k + 1).toString(36) : k.toString(36); } return s; };
    return { ...(D || {}), _main: null, cols: [...(D ? D.cols : [col]), bit, shade(bit, -0.35)], f: lay(D && D.f, W, H), fw: W, fh: H, b: D ? D.b : lay(null, W, H), bw: D ? D.bw : W, bh: D ? D.bh : H };
  }
  function lookOf(n, isPlayer) {
    const race = A.RACES[n.race] || {}, rl = race.look || {}, job = A.JOBS[n.job] || {}, jl = job.look || {};
    const no = noOf(n), hsh = (k) => hash(no + 7, k, 3);
    const skins = rl.skin || ["#f1c9a5"], hairs = rl.hair || HAIR, lk = n.look || null; // 외형은 인물에 저장된 것(n.look)을 쓴다
    const kid = !A.isAdult(n);
    const old = !kid && A.age(n) > (race.lifespan ? race.lifespan[0] * 0.75 : 60);
    // 옷 색: 직업 색을 바탕으로 사람마다 다른 색을 섞고 밝기도 조금씩 (같은 직업이 다 같은 옷을 입어 똑같아 보이던 것)
    const nid = !G.nationCloth ? null : job.guard ? G.townNation(n) : n.culture, natC = nid ? G.nationCloth(nid) : null;
    const dress = n.dress ?? 1, worn = (n.wear || 0) >= 3, live = (c) => lifeCloth(c, dress, worn);
    const base = job.guard && natC ? natC : job.color || "#8a8f9a", pool = natC && hsh(13) < 0.5 ? natC : CLOTH_POOL[Math.floor(hsh(8) * CLOTH_POOL.length)];   /* 경비는 그 마을 나라의 빛깔을 입는다 */
    const own = (slot) => (lk && lk[slot] !== undefined && (lk[slot] === null || A.wardrobeHas(slot, lk[slot])) ? lk[slot] : undefined);   /* 거울에서 고른 것 (목록에서 빠진 id는 무시) */
    const dzSrc = (lk && lk.dz) || n.dz, dz = dzSrc && G.designOf ? { top: G.designOf(dzSrc.top), over: G.designOf(dzSrc.over), bottom: G.designOf(dzSrc.bottom) } : null;
    if (worn && dz) for (const k in dz) if (dz[k]) dz[k] = { ...dz[k], _main: null, cols: dz[k].cols.map(live) };   /* 산 옷도 해지면 바랜다 */   /* 주민은 n.dz (진열대에서 산 옷) */   /* 입은 옷 도안 (docs/TAILOR.md) */
    const dzKey = dz ? ["top", "over", "bottom"].map((k) => (dz[k] ? dz[k].id + "." + (dz[k].v || 0) : "")).join(",") : "";
    const cloth = dz && dz.top ? G.designMain(dz.top) : n.dyed ? live(n.dyed) : lk && lk.topC ? live(lk.topC) : n.role === "hero" ? "#e3c14b" : live(shade(mixc(base, pool, 0.4 + hsh(9) * 0.4), hsh(10) * 0.28 - 0.14));
    const pants = lk && lk.bottomC ? live(lk.bottomC) : live(shade(PANTS_POOL[Math.floor(hsh(12) * PANTS_POOL.length)], hsh(5) * 0.3 - 0.15));
    /* 해진 옷, 돈이 없어 집에서 기운 옷에는 덧댄 자리가 보인다 */
    const mend = n.role !== "hero" && !kid && (worn || (dress === 0 && (n.wear || 0) >= 2)), bit = mend ? CLOTH_POOL[Math.floor(hsh(14) * 9)] : null, apron = kid || !jl.apron ? null : live(jl.apron), low = mend && !apron && hsh(15) < 0.45;   /* 덧댄 천은 다른 옷에서 떼어 온 것이라 덜 바랬다. 앞치마를 둘렀으면 앞치마에 */
    const topD = dz && dz.top ? dz.top : null, bottomD = dz && dz.bottom ? dz.bottom : null;
    // 모자: 직업 모자는 고정이 아니라 후보 가운데 사람마다 (안 쓰는 사람도)
    const hats = HAT_CHOICES[jl.hat || ""], hat = kid ? null : own("hat") !== undefined ? own("hat") : n.role === "hero" ? "circlet" : hats ? hats[Math.floor(hsh(11) * hats.length)] : jl.hat || null;
    const beardOwn = own("beard"), hornOwn = own("horns"), marksOwn = own("marks");
    const war = G.armyLook ? G.armyLook(n) : null;   /* 전장에 나간 사람은 군장 */
    return {
      key: `${war ? war.war : ""}${n.race}|${n.job}|${n.id}.${no}|${kid ? 1 : 0}|${old ? 1 : 0}|${n.role || ""}|${isPlayer ? 1 : 0}|${(lk && lk.sig) || ""}|${dzKey}|${nid || ""}${dress}${worn ? "w" : ""}${mend ? "m" : ""}${n.dyed || ""}`, dress, natC, live,
      skin: lk ? lk.skin : skins[Math.floor(hsh(1) * skins.length)], hair: old ? "#d8d8d2" : lk ? lk.hair : hairs[Math.floor(hsh(2) * hairs.length)],
      style: lk ? lk.style : rl.curly ? "curly" : HAIR_STYLES[Math.floor(hsh(3) * HAIR_STYLES.length)], eye: lk ? lk.eye : ["#2a1e16", "#2b4a7a", "#3d6a3a", "#6a3a1a"][Math.floor(hsh(4) * 4)],
      ears: rl.ears || null, horns: rl.horns ? (lk && lk.hornC) || rl.horns : null, hornShape: hornOwn || rl.hornShape || null, hornColor: (lk && lk.hornC) || rl.hornColor || null,
      beard: beardOwn !== undefined ? !!beardOwn && !kid : rl.beard && !kid, beardPick: beardOwn || null, tail: rl.tail, short: rl.short || kid, kid,
      marks: marksOwn !== undefined ? marksOwn : rl.marks || null, markColor: (lk && lk.markC) || rl.markColor || null,
      cloth, cloth2: shade(cloth, -0.28), pants,
      hat, apron, trim: jl.trim || shade(cloth, 0.35),
      blush: lk && lk.blush !== undefined ? !!lk.blush : hsh(6) < 0.5, player: isPlayer,
      eyeShape: own("eyeShape"), brow: own("brow"), lash: lk && lk.lash !== undefined ? !!lk.lash : undefined, beastPick: own("beast"),
      top: dz && dz.top ? dz.top.base : own("top"), bottom: dz && dz.bottom ? dz.bottom.base : own("bottom"), over: dz && dz.over ? dz.over.base : own("over"), overC: lk && lk.overC ? live(lk.overC) : null, hatC: lk && lk.hatC ? live(lk.hatC) : null,
      topD: mend && !low && !apron ? patched(topD, cloth, bit, no) : topD, overD: mend && apron && !(dz && dz.over) ? patched(null, apron, bit, no) : dz && dz.over, bottomD: low ? patched(bottomD, pants, bit, no, true) : bottomD, ...war,
    };
  }
  /** 작은 캔버스에 픽셀을 찍고, 마지막에 어두운 외곽선을 두른다 */
  function pixelCanvas(wd, ht, paint) {
    const c = document.createElement("canvas"); c.width = wd; c.height = ht;
    const x = c.getContext("2d");
    const R = (px, py, w2, h2, col) => { if (!col) return; x.fillStyle = col; x.fillRect(px, py, w2, h2); };
    paint(R, x);
    const img = x.getImageData(0, 0, wd, ht), d = img.data, out = new Uint8ClampedArray(d);
    const A_ = (i, j) => (i < 0 || j < 0 || i >= wd || j >= ht ? 0 : d[(j * wd + i) * 4 + 3]);
    for (let j = 0; j < ht; j++) for (let i = 0; i < wd; i++) {
      if (A_(i, j)) continue;
      if (A_(i - 1, j) || A_(i + 1, j) || A_(i, j - 1) || A_(i, j + 1)) { const k = (j * wd + i) * 4; out[k] = 38; out[k + 1] = 26; out[k + 2] = 22; out[k + 3] = 235; }
    }
    x.putImageData(new ImageData(out, wd, ht), 0, 0);
    return c;
  }
  /* 머리 (sprite와 초상화 공용). S=배율, ox/oy=머리 왼쪽 위, view: down|up|side */
  function paintHead(R, L, ox, oy, S, view, flip) {
    const P = (x, y, w2, h2, c) => R(ox + (flip ? (12 - x - w2) : x) * S, oy + y * S, w2 * S, h2 * S, c);
    const hair = L.hair, hairD = shade(hair, -0.3), hairL = shade(hair, 0.25), skin = L.skin, skinD = shade(skin, -0.14);
    // 뒷머리 (긴 머리·포니테일·묶음)
    if (L.style === "long") P(0, 4, 12, view === "up" ? 9 : 8, hairD);
    if (L.style === "pony") { if (view === "side") P(-2, 4, 3, 7, hairD); else if (view === "up") P(5, 9, 2, 5, hairD); }
    if (L.style === "bun") P(4, -2, 4, 3, hair);
    // 뿔 (용족 등)
    if (L.horns) { P(1, -2, 2, 3, L.horns); P(0, -4, 2, 2, L.horns); P(9, -2, 2, 3, L.horns); P(10, -4, 2, 2, L.horns); }
    // 동물 귀
    if (L.ears === "animal") { P(0, -2, 3, 4, hair); P(9, -2, 3, 4, hair); P(1, -1, 1, 2, shade(skin, -0.05)); P(10, -1, 1, 2, shade(skin, -0.05)); }
    // 얼굴
    P(1, 1, 10, 10, skin); P(0, 3, 12, 6, skin); P(1, 10, 10, 1, skinD);
    if (L.ears === "long" && view !== "up") { P(-2, 4, 2, 2, skin); P(-1, 6, 1, 1, skin); P(12, 4, 2, 2, skin); P(12, 6, 1, 1, skin); }
    if (view === "up") { P(0, 1, 12, 10, hair); P(1, 0, 10, 1, hair); P(2, 1, 8, 1, hairL); return; }
    // 눈·입
    const ex = view === "side" ? 2 : 0;
    {
      if (view === "side") { P(7 + ex - 1, 5, 2, 2, L.eye); P(7 + ex - 1, 5, 1, 1, "#ffffff"); }
      else { P(3, 5, 2, 2, L.eye); P(7, 5, 2, 2, L.eye); P(3, 5, 1, 1, "#ffffff"); P(7, 5, 1, 1, "#ffffff"); }
      if (L.blush && view !== "side") { P(2, 7, 1, 1, "#f09a9a"); P(9, 7, 1, 1, "#f09a9a"); }
      if (!L.beard) P(5 + (view === "side" ? 3 : 0), 8, 2, 1, "#b8564a");
    }
    if (L.beard) { P(1, 7, 10, 4, hair); P(2, 11, 8, 2, hair); P(3, 13, 6, 1, hairD); P(4 + (view === "side" ? 2 : 0), 7, 4, 1, skin); }
    // 앞머리
    switch (L.style) {
      case "spiky": P(0, 0, 12, 3, hair); P(1, -1, 2, 1, hair); P(5, -1, 2, 1, hair); P(9, -1, 2, 1, hair); P(0, 3, 1, 3, hair); P(11, 3, 1, 3, hair); P(2, 3, 2, 1, hair); P(7, 3, 2, 1, hair); break;
      case "bob": P(0, 0, 12, 3, hair); P(0, 3, 2, 6, hair); P(10, 3, 2, 6, hair); P(2, 3, 3, 1, hair); P(7, 3, 3, 1, hair); break;
      case "curly": P(0, 0, 12, 3, hair); for (let k = 0; k < 12; k += 2) P(k, -1, 1, 1, hair); P(0, 3, 1, 4, hair); P(11, 3, 1, 4, hair); P(1, 3, 1, 1, hairD); P(4, 3, 2, 1, hair); P(8, 3, 1, 1, hair); break;
      default: P(0, 0, 12, 3, hair); P(0, 3, 1, 4, hair); P(11, 3, 1, 4, hair); P(1, 3, 4, 1, hair); P(view === "side" ? 6 : 8, 3, 3, 1, hair);
    }
    P(2, 0, 6, 1, hairL);
  }
  function paintHat(R, L, ox, oy, S, view, flip) {
    const P = (x, y, w2, h2, c) => R(ox + (flip ? (12 - x - w2) : x) * S, oy + y * S, w2 * S, h2 * S, c);
    const t = L.trim, c = L.cloth;
    switch (L.hat) {
      case "straw": P(-2, 1, 16, 2, "#e8c66a"); P(1, -2, 10, 3, "#e8c66a"); P(1, 0, 10, 1, "#c24a3a"); P(-2, 2, 16, 1, "#c9a24a"); break;
      case "chef": P(1, -4, 10, 5, "#fbf8f0"); P(0, -5, 4, 3, "#fbf8f0"); P(8, -5, 4, 3, "#fbf8f0"); P(1, 0, 10, 1, "#ddd6c8"); break;
      case "cap": P(0, -1, 12, 3, c); P(view === "side" ? 8 : 2, 1, view === "side" ? 6 : 8, 1, shade(c, -0.3)); P(5, -1, 2, 1, t); break;
      case "helmet": P(-1, -1, 14, 5, "#aab0b8"); P(0, -1, 12, 1, "#d6dbe2"); P(5, 3, 2, 3, "#8a9098"); P(-1, 3, 2, 4, "#8a9098"); P(11, 3, 2, 4, "#8a9098"); break;
      case "bandana": P(0, 0, 12, 2, c); P(0, 2, 12, 1, shade(c, -0.25)); if (view !== "up") P(view === "side" ? -2 : 11, 2, 3, 2, c); break;
      case "witch": P(-2, 1, 16, 2, shade(c, -0.2)); P(1, -2, 10, 3, c); P(3, -5, 6, 3, c); P(5, -7, 3, 2, c); P(1, 0, 10, 1, t); break;
      case "hood": P(0, -1, 12, 3, shade(c, -0.15)); P(-1, 1, 1, 9, shade(c, -0.15)); P(12, 1, 1, 9, shade(c, -0.15)); P(1, -1, 10, 1, t); break;
      case "veil": P(-2, 1, 16, 2, "#e8d8a8"); P(1, -2, 10, 3, "#e8d8a8"); P(-2, 3, 1, 7, "rgba(255,255,255,0.6)"); P(13, 3, 1, 7, "rgba(255,255,255,0.6)"); P(-1, 9, 14, 1, "rgba(255,255,255,0.5)"); break;
      case "circlet": P(1, 1, 10, 1, "#ffd75a"); P(5, 0, 2, 1, "#ff6a5a"); break;
    }
  }

  // ================================================================ 16px 도트 (art16.js의 키트를 게임에 잇는다)
  const ART = root.Art16;
  const toCanvas = (b) => { const c = document.createElement("canvas"); c.width = b.w; c.height = b.h; c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(b.px.buffer.slice(0)), b.w, b.h), 0, 0); return c; };
  const ramp3 = (hex) => [shade(hex, -0.3), hex, shade(hex, 0.22)];
  const GRASS_S = {
    봄: ART.RAMP.grass,
    여름: ["#2e5434", "#477244", "#5c8a4a", "#6e9a52", "#6e9a52", "#88b060", "#a2c474"],
    가을: ["#4a4a2a", "#6a6a38", "#8a8444", "#a49a50", "#a49a50", "#bcae62", "#d0c27a"],
    겨울: ["#7a8a92", "#a4b2b8", "#c8d2d6", "#e2e8ea", "#e2e8ea", "#f0f4f6", "#ffffff"],
  };
  const LEAF_S = {
    가을: ["#3a2420", "#5a3226", "#7e4630", "#a0603c", "#a0603c", "#b97c4e", "#cc9866"],
    겨울: ["#2a3438", "#3e4c4e", "#5a6a6a", "#9aaaae", "#9aaaae", "#e4ecee", "#ffffff"],
  };
  const PINE_S = { 겨울: ["#1e2e2c", "#2a4038", "#365442", "#9aaaae", "#9aaaae", "#e4ecee", "#ffffff"] };
  const sm3 = (t) => t * t * (3 - 2 * t);
  const CH = 8, CPX = CH * TS, MARG = 2;
  // 지형 묶음: 풀(0)·흙(1)·물(2)·모래(3)·황무지(4). 포장길·밭·다리·벼랑은 타일 그대로 위에 그린다
  const CAT = (t) => (t === T.WATER || t === T.DEEP || t === T.BRIDGE ? 2 : t === T.DIRT || t === T.PAVE || t === T.FIELD || t === T.GRAVEL ? 1 : t === T.SAND ? 3 : t === T.WASTE ? 4 : t === T.CLIFF ? 5 : 0);
  function paintChunk(w, ccx, ccy, phase) {
    const x0t = ccx * CH - MARG, y0t = ccy * CH - MARG, nT = CH + MARG * 2, W = nT * TS, H = W;
    const B = new ART.Buf(W, H), f = new Uint8Array(W * H), gx0 = x0t * TS, gy0 = y0t * TS;
    const cat = (tx, ty) => CAT(RGT(tx, ty));
    const smooth = (c, gx, gy) => {
      const fx = gx / TS - 0.5, fy = gy / TS - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm3(fx - x0), v = sm3(fy - y0);
      const k = (tx, ty) => (cat(tx, ty) === c ? 1 : 0);
      return k(x0, y0) * (1 - u) * (1 - v) + k(x0 + 1, y0) * u * (1 - v) + k(x0, y0 + 1) * (1 - u) * v + k(x0 + 1, y0 + 1) * u * v;
    };
    let hasWater = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gx = gx0 + x, gy = gy0 + y, n = (ART.fbm(gx / 9, gy / 9, 3) - 0.5) * 0.5;
      let c = 0;
      if (smooth(1, gx, gy) + n > 0.5) c = 1;
      if (smooth(4, gx, gy) + n > 0.5) c = 4;
      if (smooth(3, gx, gy) + n > 0.5) c = 3;
      if (smooth(5, gx, gy) + n * 0.6 > 0.5) c = 5;
      if (smooth(2, gx, gy) + n * 0.7 > 0.5) { c = 2; hasWater = true; }
      f[y * W + x] = c;
    }
    const dist = (pred) => { const d = new Int16Array(W * H).fill(99), q = []; for (let i = 0; i < W * H; i++) if (pred(f[i])) { d[i] = 0; q.push(i); }
      for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } } return d; };
    const toWater = dist((v) => v === 2), toLand = hasWater ? dist((v) => v !== 2) : null, toDirt = dist((v) => v === 1);
    const G = GRASS_S[w.season] || GRASS_S.봄, D = ART.RAMP.dirt, Wt = ART.RAMP.water, S = ART.RAMP.sand, X = ["#4a3a36", "#6a5048", "#86685a", "#9a7c6a", "#9a7c6a", "#b0927e", "#c4a894"];
    const tileOf = (x, y) => RGT(x0t + Math.floor(x / TS), y0t + Math.floor(y / TS));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = f[i], gx = gx0 + x, gy = gy0 + y;
      if (t === 2) { const d = toLand[i] + (ART.fbm(gx / 14, gy / 14, 5) - 0.5) * 3, deep = tileOf(x, y) === T.DEEP; B.set(x, y, d < 2.5 ? Wt[5] : deep && d > 6 ? Wt[2] : Wt[3]); continue; }
      if (toWater[i] <= 2) { B.set(x, y, toWater[i] === 1 ? S[1] : S[3]); continue; }
      if (t === 3) { B.set(x, y, ART.fbm(gx / 10, gy / 10, 6) > 0.6 ? S[4] : S[3]); continue; }
      if (t === 4) { B.set(x, y, ART.fbm(gx / 10, gy / 10, 8) > 0.6 ? X[5] : X[3]); continue; }
      if (t === 1) { B.set(x, y, ART.fbm(gx / 10, gy / 10, 11) > 0.63 ? D[4] : D[3]); continue; }
      if (t === 5) { // 벼랑: 윗면은 바위 땅, 아래 끝 7px은 깎아지른 면
        let below = 0; while (below < 8 && y + below + 1 < H && f[(y + below + 1) * W + x] === 5) below++;
        const Cl = ["#3a2e2a", "#54443a", "#6e5a4a", "#8a7460", "#a48e76", "#bca88e"];
        if (below < 7) B.set(x, y, below === 6 ? Cl[4] : below === 0 ? Cl[0] : (ART.hash(gx >> 1, gy, 21) < 0.25 ? Cl[1] : below > 3 ? Cl[3] : Cl[2]));
        else B.set(x, y, ART.fbm(gx / 8, gy / 8, 23) > 0.62 ? Cl[5] : Cl[4]);
        continue;
      }
      const floor = tileOf(x, y) === T.FLOOR;
      B.set(x, y, floor ? G[2] : ART.fbm(gx / 22, gy / 22, 1) > 0.6 ? G[4] : G[3]);
    }
    // 흙 결·자갈
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (f[i] !== 1 || toDirt[i] !== 0) continue;
      const gx = gx0 + x, gy = gy0 + y;
      if (gy % 3 === 0 && ART.hash(gx >> 2, gy, 13) < 0.12) { B.set(x, y, D[2]); B.set(x + 1, y, D[2]); }
      else if (ART.hash(gx, gy, 7) < 0.004) { B.set(x, y, ART.RAMP.stone[5]); B.set(x + 1, y, ART.RAMP.stone[4]); B.set(x, y + 1, ART.RAMP.stone[2]); }
    }
    // 풀 포기
    const small = [[-1, 0, 2], [0, 0, 2], [-1, -1, 4], [0, -1, 5]], mid = [[-1, 0, 2], [0, 0, 2], [1, 0, 2], [-1, -1, 4], [0, -1, 3], [1, -1, 4], [-1, -2, 5], [1, -2, 5]];
    const tall = [[-1, 0, 2], [0, 0, 2], [1, 0, 2], [2, 0, 2], [-1, -1, 3], [0, -1, 4], [1, -1, 3], [2, -1, 4], [-1, -2, 4], [0, -2, 5], [2, -2, 5], [0, -3, 6], [-1, -3, 5]];
    for (let gy = Math.floor(gy0 / 3) * 3; gy < gy0 + H; gy += 3) for (let gx = Math.floor(gx0 / 4) * 4; gx < gx0 + W; gx += 4) {
      const x = gx - gx0 + Math.floor(ART.hash(gx, gy, 1) * 4), y = gy - gy0 + Math.floor(ART.hash(gx, gy, 2) * 3);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x; if (f[i] !== 0 || toWater[i] < 4 || toDirt[i] < 3) continue;
      const wx = gx0 + x, wy = gy0 + y, dens = ART.vnoise(wx / 13, wy / 13, 41), r = ART.hash(gx, gy, 3), floor = tileOf(x, y) === T.FLOOR;
      const up = floor ? -1 : ART.fbm(wx / 22, wy / 22, 1) > 0.6 ? 1 : 0;
      if (r < 0.004 && w.season !== "겨울" && !floor) { const P = [ART.RAMP.white, ART.RAMP.yellow, ART.RAMP.petal][Math.floor(ART.hash(gx, gy, 4) * 3)]; B.set(x, y, G[2]); B.set(x, y - 1, P[2]); B.set(x - 1, y - 1, P[1]); B.set(x + 1, y - 1, P[1]); B.set(x, y - 2, P[3]); continue; }
      if (r > dens * 0.75 - 0.1) continue;
      const shape = r < dens * 0.18 ? tall : r < dens * 0.45 ? mid : small;
      for (const [dx, dy, k] of shape) B.set(x + dx, y + dy, G[Math.max(0, Math.min(6, k + up))]);
    }
    // 풀과 흙 경계
    for (let y = 0; y < H - 2; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (f[i] === 0 && f[i + W] === 1) { B.set(x, y + 1, D[1]); if (ART.hash(gx0 + x, gy0 + y, 12) < 0.45) { B.set(x, y + 1, G[2]); B.set(x, y + 2, D[1]); } B.set(x, y, G[5]); }
      else if (f[i] === 1 && f[i + W] === 0) { B.set(x, y, D[1]); B.set(x, y + 1, G[2]); }
      else if (f[i] === 0 && ((x > 0 && f[i - 1] === 1) || (x < W - 1 && f[i + 1] === 1))) B.set(x, y, G[2]);
    }
    // 물: 물가 거품과 잔물결 (phase마다 다르게)
    if (hasWater) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (f[i] !== 2) continue;
      const d = toLand[i], gx = gx0 + x, gy = gy0 + y, t = phase * 0.9;
      if (d === 1 && Math.sin(t * 2.2 + gx * 0.6 + gy * 0.4) > 0.2) B.set(x, y, Wt[7]);
      else if (d > 3 && gy % 3 === 0) { const ph = (gx + t * 3 + ART.hash(0, gy) * 100) / 13, k = ph - Math.floor(ph); if (k < 0.2 && ART.vnoise(gx / 14, gy / 6 + t * 0.15, 77) > 0.5) B.set(x, y, Wt[6]); }
    }
    // 타일 그대로 그리는 것: 포장길·밭·다리·벼랑
    const St = ART.RAMP.stone, Wd = ART.RAMP.wood;
    for (let ty = 0; ty < nT; ty++) for (let tx = 0; tx < nT; tx++) {
      const t = RGT(x0t + tx, y0t + ty), ox = tx * TS, oy = ty * TS;
      if (t === T.PAVE) for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const row = Math.floor(y / 4), u = (x + (row % 2) * 4 + 16) % 8, v = y % 4; B.set(ox + x, oy + y, u === 0 || v === 3 ? St[2] : v === 0 || u === 1 ? St[5] : ART.hash(Math.floor((x0t + tx) * 2 + (x + (row % 2) * 4) / 8), (y0t + ty) * 4 + row, 3) < 0.3 ? St[3] : St[4]); }
      else if (t === T.FIELD) for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) B.set(ox + x, oy + y, y % 4 === 3 ? D[1] : y % 4 === 0 ? D[4] : D[2]);
      else if (t === T.BRIDGE) {
        const vert = RGT(x0t + tx, y0t + ty - 1) === T.BRIDGE || RGT(x0t + tx, y0t + ty + 1) === T.BRIDGE;
        const hz = RGT(x0t + tx - 1, y0t + ty) === T.BRIDGE || RGT(x0t + tx + 1, y0t + ty) === T.BRIDGE;
        const across = hz || !vert; // 가로 다리면 널빤지가 세로로
        for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const k = (across ? x : y) % 4; B.set(ox + x, oy + y, k === 3 ? Wd[2] : k === 0 ? Wd[6] : Wd[5]); }
        if (across) { for (let x = 0; x < TS; x++) { B.set(ox + x, oy, Wd[1]); B.set(ox + x, oy + 1, Wd[3]); B.set(ox + x, oy + TS - 2, Wd[3]); B.set(ox + x, oy + TS - 1, Wd[1]); } }
        else for (let y = 0; y < TS; y++) { B.set(ox, oy + y, Wd[1]); B.set(ox + 1, oy + y, Wd[3]); B.set(ox + TS - 2, oy + y, Wd[3]); B.set(ox + TS - 1, oy + y, Wd[1]); }
      }
    }
    const c = document.createElement("canvas"); c.width = CPX; c.height = CPX;
    const full = toCanvas(B);
    c.getContext("2d").drawImage(full, MARG * TS, MARG * TS, CPX, CPX, 0, 0, CPX, CPX);
    c._water = hasWater;
    return c;
  }

  // ---------------------------------------------------------------- 바닥 재질(32px): game/tex/*.png (Gemini로 생성, 참고 그림 색으로 다시 칠함)
  // 버퍼 실제 픽셀(RES배)로 그린다. 칸마다 그 자리(세계 좌표)의 재질 색을 가져오고, 재질 경계는 예전처럼 잡음 섞인 경계로 가른다.
  // 풀은 명암 번호(R)로 저장해 계절 단계로 칠한다(A 254인 칸은 조약돌 등 원래 색).
  const TEXN = ["grass", "dirt", "pave", "pave_ctr", "field", "sand", "water", "waste", "ash", "bld/w_plank", "bld/w_plaster", "bld/w_stone", "bld/w_log", "bld/w_brick", "bld/r_tile", "bld/r_slate", "bld/r_thatch"], TEX = {};
  const TEXO = ["gravel", "cliff_top", "cliff_face", "bridge_h", "bridge_v", "block", "yard"];   /* 있으면 쓰고 없으면 아래 코드 그림 */
  let texLoaded = 0;
  if (typeof Image !== "undefined" && typeof document !== "undefined") for (const n of [...TEXN, ...TEXO]) {
    const im = new Image();
    im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
      TEX[n] = { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; texLoaded++; };
    if (TEXO.includes(n)) im.onerror = () => { texLoaded++; };
    im.src = `tex/${n}.png`;
  }
  const texReady = () => texLoaded === TEXN.length + TEXO.length;
  /** 블록 길 그림의 돌마다 가운데가 어디인지 (한 번만 센다): on 돌인가, dx · dy 가운데까지 */
  let STONES = null;
  function stoneMid() {
    if (STONES) return STONES;
    const { w, h, d } = TEX.block, on = new Uint8Array(w * h), dx = new Int16Array(w * h), dy = new Int16Array(w * h), seen = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) on[i] = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] > 380 ? 1 : 0;
    for (let s = 0; s < w * h; s++) if (on[s] && !seen[s]) {
      const q = [[s % w, (s / w) | 0]]; seen[s] = 1; let sx = 0, sy = 0;   /* 그림 끝을 넘어 이어지는 돌도 한 덩어리로 (좌표는 넘어간 채로) */
      for (let k = 0; k < q.length; k++) { const [x, y] = q[k]; sx += x; sy += y; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = ((y + b + h) % h) * w + ((x + a + w) % w); if (on[j] && !seen[j]) { seen[j] = 1; q.push([x + a, y + b]); } } }
      sx = Math.round(sx / q.length); sy = Math.round(sy / q.length);
      for (const [x, y] of q) { const j = ((y + h) % h) * w + ((x + w) % w); dx[j] = sx - x; dy[j] = sy - y; }
    }
    return (STONES = { on, dx, dy });
  }
  const GRASS32 = {   // [아주 어두움, 그늘(풀잎), 바탕, 밝음] — 참고 그림(B 시안)의 풀처럼 바탕 한 색이 대부분
    봄: ["#5a6630", "#7a7e38", "#9b9540", "#aea654"],
    여름: ["#46592c", "#5e7034", "#78883e", "#8c9a4c"],
    가을: ["#665c2e", "#827838", "#9c9042", "#ada050"],
    겨울: ["#8c9aa2", "#aab6bc", "#d2dade", "#eaeff1"],
  };

  const hex2 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function paintChunk32(w, ccx, ccy, phase) {
    const R = RES, x0t = ccx * CH - MARG, y0t = ccy * CH - MARG, nT = CH + MARG * 2, W = nT * TS * R, H = W;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d"), img = ctx.createImageData(W, H), out = img.data;
    /* 블록 길(MAP.block): 다리는 이어진 것으로 쳐서 다리 앞을 테두리로 막지 않는다 */
    const isB = (tx, ty) => !!TEX.block && MAP.inb(tx, ty) && MAP.block[MAP.I(tx, ty)] > 0 && RGT(tx, ty) === T.PAVE;
    /* 돌마당(MAP.yard)과 화단 (docs/TOWN_GROWTH.md 14) */
    const deckAt = (tx, ty) => !!TEX.block && MAP.inb(tx, ty) && MAP.block && MAP.block[MAP.I(tx, ty)] > 0 && RGT(tx, ty) === T.BRIDGE;   /* 블록 길이 강을 건너는 돌다리 */
    const wetAt = (tx, ty) => { const t = RGT(tx, ty); return t === T.WATER || t === T.DEEP; }, deckNear = (tx, ty) => { for (let p = 1; p <= 6; p++) if (deckAt(tx - p, ty) || deckAt(tx + p, ty)) return true; return false; };
    const yardAt = (tx, ty) => (MAP.yard && MAP.inb(tx, ty) ? MAP.yard[MAP.I(tx, ty)] : 0);
    const laid = (tx, ty) => isB(tx, ty) || (!!TEX.yard && yardAt(tx, ty) > 0);   /* 테두리 돌까지 따로 그리는 바닥 */
    /* 블록 길과 마당 밑은 둘레의 땅으로 친다: 테두리 밖에 흙이 남지 않게 (흙길·자갈길과 맞닿은 칸은 흙 그대로) */
    const groundCat = (tx, ty) => { const t = RGT(tx, ty);
      if (deckAt(tx, ty)) { for (let r = 1; r <= 3; r++) for (const [p, q] of [[0, -r], [0, r], [-r, 0], [r, 0]]) { const u = tx + p, v = ty + q; if (deckAt(u, v) || laid(u, v)) continue; const k = CAT(RGT(u, v)); return k === 5 ? 0 : k; } return 2; }   /* 돌다리 밑은 바로 곁의 땅이나 물을 잇는다: 물가 선이 다리를 두르지 않게 */
      if (!laid(tx, ty)) return CAT(t);
      let g = -1; for (let r = 1; r <= 3; r++) for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { if (Math.max(Math.abs(p), Math.abs(q)) !== r || laid(tx + p, ty + q)) continue; const k = CAT(RGT(tx + p, ty + q)); if (k === 1 && r === 1) return 1; if (g < 0 && k !== 1 && k !== 2) g = k === 5 ? 0 : k; }
      return g < 0 ? 1 : g; };
    const tiles = new Int16Array(nT * nT), cats = new Uint8Array((nT + 2) * (nT + 2));
    for (let ty = -1; ty <= nT; ty++) for (let tx = -1; tx <= nT; tx++) { const t = RGT(x0t + tx, y0t + ty); cats[(ty + 1) * (nT + 2) + tx + 1] = groundCat(x0t + tx, y0t + ty); if (tx >= 0 && ty >= 0 && tx < nT && ty < nT) tiles[ty * nT + tx] = t; }
    const catAt = (tx, ty) => { tx -= x0t; ty -= y0t; return tx < -1 || ty < -1 || tx > nT || ty > nT ? groundCat(tx + x0t, ty + y0t) : cats[(ty + 1) * (nT + 2) + tx + 1]; };
    const smooth = (cc, fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm3(fx - x0), v = sm3(fy - y0), k = (tx, ty) => (catAt(tx, ty) === cc ? 1 : 0);
      return k(x0, y0) * (1 - u) * (1 - v) + k(x0 + 1, y0) * u * (1 - v) + k(x0, y0 + 1) * (1 - u) * v + k(x0 + 1, y0 + 1) * u * v; };
    // 돌길은 타일 네모 그대로 가르지 않고, 돌길 타일 비중 + 잡음으로 둥글게 (흙 묶음 안에서만)
    const paveW = (fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm3(fx - x0), v = sm3(fy - y0), k = (tx, ty) => (RGT(tx, ty) === T.PAVE && !laid(tx, ty) ? 1 : 0);
      return k(x0, y0) * (1 - u) * (1 - v) + k(x0 + 1, y0) * u * (1 - v) + k(x0, y0 + 1) * (1 - u) * v + k(x0 + 1, y0 + 1) * u * v; };
    const f = new Uint8Array(W * H), pv = new Uint8Array(W * H), gx0 = x0t * TS * R, gy0 = y0t * TS * R;
    /* 숲 그늘(FLOOR)도 타일 네모로 끊지 않고 흙길처럼 잡음 섞인 경계로 */
    const anyFloor = tiles.includes(T.FLOOR), shadeF = anyFloor ? new Uint8Array(W * H) : null;
    const floorW = (fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm3(fx - x0), v = sm3(fy - y0), k = (tx, ty) => (RGT(tx, ty) === T.FLOOR ? 1 : 0);
      return k(x0, y0) * (1 - u) * (1 - v) + k(x0 + 1, y0) * u * (1 - v) + k(x0, y0 + 1) * (1 - u) * v + k(x0 + 1, y0 + 1) * u * v; };
    /** 버퍼 픽셀 좌표(세계)의 한 점이 돌길인가: 본 그리기와 같은 규칙 */
    const paveAt = (wx, wy) => {
      const gx = wx / R, gy = wy / R, fx = gx / TS - 0.5, fy = gy / TS - 0.5, n = (ART.fbm(gx / 9, gy / 9, 3) - 0.5) * 0.5;
      if (smooth(2, fx, fy) + n * 0.7 > 0.5 || smooth(5, fx, fy) + n * 0.6 > 0.5 || smooth(3, fx, fy) + n > 0.5 || smooth(4, fx, fy) + n > 0.5) return false;
      const d1 = smooth(1, fx, fy); return d1 + n > 0.5 && d1 > 0 && paveW(fx, fy) / d1 + n * 0.4 > 0.5;
    };
    let hasWater = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gx = (gx0 + x) / R, gy = (gy0 + y) / R, fx = gx / TS - 0.5, fy = gy / TS - 0.5, n = (ART.fbm(gx / 9, gy / 9, 3) - 0.5) * 0.5;
      let k = 0;
      if (smooth(1, fx, fy) + n > 0.5) k = 1;
      if (smooth(4, fx, fy) + n > 0.5) k = 4;
      if (smooth(3, fx, fy) + n > 0.5) k = 3;
      if (smooth(5, fx, fy) + n * 0.6 > 0.5) k = 5;
      if (smooth(2, fx, fy) + n * 0.7 > 0.5) { k = 2; hasWater = true; }
      f[y * W + x] = k;
      if (anyFloor && k === 0 && floorW(fx, fy) + n > 0.5) shadeF[y * W + x] = 1;
      if (k === 1) { const d1 = smooth(1, fx, fy); if (d1 > 0 && paveW(fx, fy) / d1 + n * 0.4 > 0.5) pv[y * W + x] = 1; }   // 흙 묶음 가운데 돌길 타일 비율로 (흙 띠가 남지 않게)
    }
    const dist = (pred) => { const d = new Int16Array(W * H).fill(99), q = []; for (let i = 0; i < W * H; i++) if (pred(f[i])) { d[i] = 0; q.push(i); }
      for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i / W) | 0; if (d[i] >= 24) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } } return d; };
    const toLand = hasWater ? dist((v) => v !== 2) : null, toWater = hasWater ? dist((v) => v === 2) : null;
    // 돌길: 돌 중심이 길 안이면 그 돌을 통째로(길 밖으로 조금 나가도), 아니면 통째로 뺀다 → 가장자리에 반쪽 돌이 없다
    const inc = new Uint8Array(W * H), C = TEX.pave_ctr, memo = new Map();
    let anyPave = false; for (let i = 0; i < W * H; i++) if (pv[i]) { anyPave = true; break; }
    if (anyPave) {
      const toPave = (() => { const d = new Int16Array(W * H).fill(99), q = []; for (let i = 0; i < W * H; i++) if (pv[i]) { d[i] = 0; q.push(i); }
        for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = (i / W) | 0; if (d[i] >= 22) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } } return d; })();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (toPave[i] > 21 || f[i] === 2) continue;
        const gx = gx0 + x, gy = gy0 + y, u = ((gx % C.w) + C.w) % C.w, v = ((gy % C.h) + C.h) % C.h, o = (v * C.w + u) * 4;
        if (C.d[o + 2] === 0) { if (pv[i]) inc[i] = 2; continue; }               // 틈: 길 안에서만
        const cx = gx + C.d[o] - 128, cy = gy + C.d[o + 1] - 128, key = cx * 65536 + cy;
        let ok = memo.get(key); if (ok === undefined) { ok = paveAt(cx, cy); memo.set(key, ok); }
        if (ok) inc[i] = 1;
      }
      // 틈은 둘레 두 칸 안에 그리는 돌이 있을 때만 (빠진 돌 사이에 틈 줄만 남지 않게)
      for (let i = 0; i < W * H; i++) if (inc[i] === 2) { const x = i % W, y = (i / W) | 0; let k = false; for (let dy = -2; dy <= 2 && !k; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && inc[yy * W + xx] === 1) { k = true; break; } } if (!k) inc[i] = 0; }
    }
    /* 블록 길 모양: 타일 비중 0.5 선이라 곧은 변은 곧고 모퉁이만 둥글다. bd = 길 끝까지의 거리(1~8): 바깥 줄 · 테두리 돌 · 줄눈 */
    const shape = (hit, on, join) => {
      const bd = new Uint8Array(W * H);
      /* 타일마다의 비중. 마을 안은 그대로, 마을 밖 비스듬한 길은 둘레 다섯 칸을 고르게 섞는다 (곧은 길의 폭은 그대로이고 계단진 가장자리만 펴진다) */
      const N = nT + 2, F = new Float32Array(N * N);
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) F[b * N + a] = join(x0t + a - 1, y0t + b - 1, on);
      const k = (tx, ty) => F[(ty - y0t + 1) * N + tx - x0t + 1];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const fx = (gx0 + x + 0.5) / (TS * R) - 0.5, fy = (gy0 + y + 0.5) / (TS * R) - 0.5, a = Math.floor(fx), c0 = Math.floor(fy), u = sm3(fx - a), v = sm3(fy - c0);
        if (k(a, c0) * (1 - u) * (1 - v) + k(a + 1, c0) * u * (1 - v) + k(a, c0 + 1) * (1 - u) * v + k(a + 1, c0 + 1) * u * v > 0.5) { bd[y * W + x] = 8; hit(y * W + x); } }
      const relax = (i, j) => { if (bd[i] > bd[j] + 1) bd[i] = bd[j] + 1; };
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (bd[i]) { relax(i, i - 1); relax(i, i - W); relax(i, i - W - 1); relax(i, i - W + 1); } }
      for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; if (bd[i]) { relax(i, i + 1); relax(i, i + W); relax(i, i + W + 1); relax(i, i + W - 1); } }
      return bd;
    };
    let hasB = false, hasY = false; for (let i = 0; i < nT * nT; i++) if (tiles[i] === T.PAVE || tiles[i] === T.BRIDGE) { const tx = x0t + (i % nT), ty = y0t + ((i / nT) | 0); if (isB(tx, ty) || deckAt(tx, ty)) hasB = true; if (yardAt(tx, ty)) hasY = true; }
    const bd = !hasB ? null : shape((i) => { inc[i] = 1; }, (tx, ty) => (isB(tx, ty) || MAP.getT(tx, ty) === T.BRIDGE ? 1 : 0), (tx, ty, on) => { let n = 0, town = false, out = false;
        for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { n += on(tx + p, ty + q); const m = MAP.inb(tx + p, ty + q) ? MAP.block[MAP.I(tx + p, ty + q)] : 0; if (m === 1) town = true; if (m === 2) out = true; }
        n /= 25; return !town ? n : on(tx, ty) || (out && n > 0.5 ? n : 0); });   /* 마을 어귀: 두 길 사이에 낀 좁은 틈은 메운다 */
    /* 돌마당도 큰길과 한 덩어리로 테두리 돌을 두른다 */
    const yb = !hasY || !TEX.yard ? null : shape(() => {}, (tx, ty) => (yardAt(tx, ty) || isB(tx, ty) || MAP.getT(tx, ty) === T.BRIDGE ? 1 : 0), (tx, ty, on) => on(tx, ty));
    /* 옛 유적의 바닥돌(MAP.relic): 블록 길의 돌을 하나씩, 돌 가운데가 놓인 칸의 촘촘한 만큼만 깐다. 1 돌 · 2 둘레의 짙은 선 · 3 돌 밑 그늘 */
    let rel = null;
    if (TEX.block && MAP.relic) for (let ty = 0; ty < nT && !rel; ty++) for (let tx = 0; tx < nT; tx++) if (MAP.inb(x0t + tx, y0t + ty) && MAP.relic[MAP.I(x0t + tx, y0t + ty)]) { rel = new Uint8Array(W * H); break; }
    if (rel) {
      const B = stoneMid(), bw = TEX.block.w, bh = TEX.block.h, seen = new Map(), P = TS * R;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (f[i] === 1 || f[i] === 2 || f[i] === 5) continue;
        const gx = gx0 + x, gy = gy0 + y, o = (((gy % bh) + bh) % bh) * bw + (((gx % bw) + bw) % bw); if (!B.on[o]) continue;
        const mx = gx + B.dx[o], my = gy + B.dy[o], key = mx * 65536 + my; let s = seen.get(key);
        if (s === undefined) { const tx = Math.floor(mx / P), ty = Math.floor(my / P), den = MAP.inb(tx, ty) ? MAP.relic[MAP.I(tx, ty)] : 0; s = ART.hash(mx, my, 77) * 100 < den ? (ART.hash(mx, my, 78) < 0.35 ? 2 : 1) : 0; seen.set(key, s); }
        if (s && !(s === 2 && ART.fbm(gx / 9, gy / 9, 79) > 0.6)) rel[i] = 1;   /* 셋에 하나는 귀가 떨어진 돌 */
      }
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!rel[i] && (rel[i - 1] === 1 || rel[i + 1] === 1 || rel[i - W] === 1 || rel[i + W] === 1)) rel[i] = 2; }
      for (let y = 2; y < H - 1; y++) for (let x = 2; x < W - 1; x++) { const i = y * W + x; if (!rel[i] && (rel[i - W] === 2 || rel[i - 1] === 2 || rel[i - W * 2] === 2)) rel[i] = 3; }
    }
    const KERB = ["#5f554b", "#cabeaa", "#bcae9a", "#bcae9a", "#ae9f8b", "#998b78", "#7c7063"].map(hex2), BEDF = hex2("#8a7d6b"), BRF = hex2("#6d6257"), ARCH = hex2("#23323c");
    const near = (i, x, y, pred, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && pred(f[yy * W + xx])) return true; } return false; };
    const G = (GRASS32[w.season] || GRASS32.봄).map(hex2), S = TEX;
    const put = (i, r, g, b) => { out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b; out[i * 4 + 3] = 255; };
    const samp = (n, gx, gy, i) => { const T = S[n], u = ((gx % T.w) + T.w) % T.w, v = ((gy % T.h) + T.h) % T.h, o = (v * T.w + u) * 4; put(i, T.d[o], T.d[o + 1], T.d[o + 2]); return o; };
    const grass = (gx, gy, i, dk) => { const T = S.grass, u = ((gx % T.w) + T.w) % T.w, v = ((gy % T.h) + T.h) % T.h, o = (v * T.w + u) * 4;
      const g = G[Math.max(0, Math.min(3, T.d[o] - dk))]; put(i, g[0], g[1], g[2]); };
    const Cl = ["#3a2e2a", "#54443a", "#6e5a4a", "#8a7460", "#a48e76", "#bca88e"].map(hex2), Wd = ART.RAMP.wood.map(hex2), shade = 0.78;
    const stoneShadow = (i, x, y) => (y > 0 && inc[i - W] === 1) || (x > 0 && inc[i - 1] === 1);   // 길 밖으로 나온 돌의 아래·오른쪽 그늘
    const dim = (i, k) => { out[i * 4] *= k; out[i * 4 + 1] *= k; out[i * 4 + 2] *= k; };
    /** 테두리 돌을 두른 바닥 한 점 (블록 길 · 돌마당) */
    const kerbed = (B, i, gx, gy) => { const d = B[i]; if (d === 8) { samp(B === bd ? "block" : "yard", gx, gy, i); return; }
      const flat = !B[i - d * W] || !B[i + d * W], c = d > 1 && d < 7 && ((flat ? gx : gy) % 24 + 24) % 24 === 0 ? KERB[6] : KERB[d - 1]; put(i, c[0], c[1], c[2]); };   /* 테두리 돌: 스물네 칸마다 이음매 */
    /** 화단 바닥: 테두리 돌(윗면은 밝고 앞면은 짙다)을 두르고 안은 흙, 나무 · 비석 칸은 풀 */
    const bedPx = (i, x, y, gx, gy, yk) => {
      const N = TS * R, tx = x0t + Math.floor(x / N), ty = y0t + Math.floor(y / N), u = x % N, v = y % N, same = (p, q) => { const m = yardAt(tx + p, ty + q); return yk === 2 ? false : m > 2; };
      const l = same(-1, 0) ? 99 : u, r = same(1, 0) ? 99 : N - 1 - u, t = same(0, -1) ? 99 : v, b = same(0, 1) ? 99 : N - 1 - v, s = Math.min(l, r), q = (c) => put(i, c[0], c[1], c[2]);
      if (Math.min(s, t) === 0 || b === 0) return q(KERB[0]);
      if (b <= 4) return q(gx % 16 === 0 ? KERB[0] : b === 4 ? KERB[5] : BEDF);          /* 앞면 */
      if (b <= 8) return q(b === 8 ? KERB[6] : gx % 16 === 0 ? KERB[6] : b === 7 ? KERB[4] : KERB[1]);   /* 앞 테두리 윗면 */
      if (s <= 4) return q(s === 4 ? KERB[6] : gy % 16 === 0 ? KERB[6] : l <= 4 ? KERB[l === 1 ? 1 : 2] : KERB[r === 1 ? 5 : 3]);
      if (t <= 4) return q(t === 4 ? KERB[6] : gx % 16 === 0 ? KERB[6] : t === 1 ? KERB[1] : KERB[2]);
      if (yk === 2 || w.season === "겨울") grass(gx, gy, i, 0); else { samp("dirt", gx, gy, i); dim(i, 0.62); }
      if (Math.min(s, t) <= 6) dim(i, 0.8); };   /* 테두리 그늘 */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, k = f[i], gx = gx0 + x, gy = gy0 + y, tile = tiles[Math.floor(y / (TS * R)) * nT + Math.floor(x / (TS * R))];
      const ptx = x0t + Math.floor(x / (TS * R)), pty = y0t + Math.floor(y / (TS * R)), deck = tile === T.BRIDGE && deckAt(ptx, pty);
      if (bd && bd[i] && (deck || (isB(ptx, pty) && (deckAt(ptx - 1, pty) || deckAt(ptx + 1, pty) || deckAt(ptx, pty - 1) || deckAt(ptx, pty + 1))))) { kerbed(bd, i, gx, gy); continue; }
      if (k === 2 && bd) {   /* 돌다리 앞면: 테두리 돌 밑으로 돌벽과 아치, 물에 비친 그늘 */
        let up = 0; while (up < 14 && y - up - 1 >= 0 && !bd[i - (up + 1) * W]) up++;
        const rty = y0t + Math.floor((y - up - 1) / (TS * R));
        if (up < 14 && y - up - 1 >= 0 && (deckAt(ptx, rty) || (isB(ptx, rty) && deckNear(ptx, rty)))) {
          const at = (((gx % 64) + 64) % 64) - 32, c = Math.abs(at), ac = Math.round((gx - at) / 32), whole = wetAt(ac - 1, rty + 1) && wetAt(ac, rty + 1), hw = up < 4 || !whole ? 0 : up === 4 ? 6 : up === 5 ? 10 : up < 8 ? 12 : 13, seam = up === 3 || up === 8 || (gx + (up > 3 && up < 9 ? 10 : 0)) % 20 === 0;
          const q = up === 13 ? null : c < hw ? ARCH : c < hw + 2 && hw ? KERB[5] : up === 0 ? KERB[0] : seam ? KERB[0] : up < 3 ? KERB[6] : BRF;
          if (q) put(i, q[0], q[1], q[2]); else put(i, 52, 78, 92); continue; } }
      if (tile === T.BRIDGE && !deck) {   // 다리: 물 묶음(CAT 2)에 들지만 물보다 먼저 판자로 그린다
        const end = (dx, dy) => { let q = 1; while (q < 40 && RGT(ptx + dx * q, pty + dy * q) === T.BRIDGE) q++; const t = RGT(ptx + dx * q, pty + dy * q); return t !== T.WATER && t !== T.DEEP; };
        const vert = !(end(-1, 0) && end(1, 0)), br = (dx, dy) => RGT(ptx + dx, pty + dy) === T.BRIDGE;
        if (S.bridge_h && S.bridge_v) { const N = TS * R, u = x % N, v = y % N, m = vert ? u : v, in0 = vert ? br(-1, 0) : br(0, -1), in1 = vert ? br(1, 0) : br(0, 1), sh = (m < 4 && in0) || (m > N - 4 && in1) ? 12 : 0; samp(vert ? "bridge_v" : "bridge_h", gx + (vert && sh ? (m < 4 ? sh : -sh) : 0), gy + (!vert && sh ? (m < 4 ? sh : -sh) : 0), i); continue; }
        const lx = (x >> 1) % TS, ly = (y >> 1) % TS, kk = (vert ? ly : lx) % 4, e = vert ? lx : ly, cw = e === 0 || e === TS - 1 ? Wd[1] : e === 1 || e === TS - 2 ? Wd[3] : kk === 3 ? Wd[2] : kk === 0 ? Wd[6] : Wd[5];
        put(i, cw[0], cw[1], cw[2]); continue;
      }
      if (k === 2) {   // 물: 재질을 phase마다 살짝 밀어 반짝이게, 물가 한두 칸은 밝은 거품
        samp("water", gx + phase * 3, gy, i);
        const dl = toLand[i];
        if (dl <= 1 && ART.hash(gx >> 1, gy >> 1, phase) < 0.7) put(i, 196, 214, 208);
        else if (dl <= 4) dim(i, 1.12);
        if (tile === T.DEEP && dl > 12) dim(i, 0.82);
        continue;
      }
      const yk = yardAt(ptx, pty);
      if (yk >= 2) { bedPx(i, x, y, gx, gy, yk); continue; }
      if (hasWater && toWater[i] <= 4) { samp("sand", gx, gy, i); if (toWater[i] <= 1) dim(i, 0.8); continue; }   // 물가 모래
      if ((bd && bd[i]) || (yb && yb[i])) { kerbed(bd && bd[i] ? bd : yb, i, gx, gy); continue; }
      if (inc[i]) { samp("pave", gx, gy, i); continue; }
      if (rel && (rel[i] === 1 || rel[i] === 2)) {   /* 유적 바닥돌: 볕에 바랜 빛, 틈으로 풀이 올라온다 */
        if (rel[i] === 2) { put(i, 74, 68, 56); continue; }
        if (ART.fbm(gx / 13, gy / 13, 80) > 0.63) { grass(gx, gy, i, 1); continue; }
        samp("block", gx, gy, i); out[i * 4] *= 0.86; out[i * 4 + 1] *= 0.88; out[i * 4 + 2] *= 0.82; continue;
      }
      if (tile === T.FIELD && k === 1) { samp("field", gx, gy, i); if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); continue; }
      if (k === 3) { samp("sand", gx, gy, i); if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); continue; }
      if (k === 4) { const nn = (ART.fbm(gx / 23, gy / 23, 41) - 0.5) * 6; samp(root.Game.inRealm && root.Game.inRealm(gx / (TS * R) + nn, gy / (TS * R) + nn) ? "ash" : "waste", gx, gy, i); if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); continue; }   /* 마계 땅은 잿빛(tex/ash, tools/art_map/tex_gen.py), 둘레는 잡음으로 섞는다 */
      if (k === 1 && tile === T.GRAVEL) {   // 자갈길: 흙 위에 잔돌
        if (S.gravel) { samp("gravel", gx, gy, i); if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); if (stoneShadow(i, x, y)) dim(i, 0.8); continue; }
        samp("dirt", gx, gy, i); const hh = ART.hash(gx >> 1, gy >> 1, 31);
        if (hh < 0.16) { const pc = TEX.pave, o = ((((gy >> 1) * 7) % pc.h) * pc.w + (((gx >> 1) * 5) % pc.w)) * 4; put(i, hh < 0.05 ? 0x8d : 0xc8, hh < 0.05 ? 0x7c : 0xab, hh < 0.05 ? 0x67 : 0x8b); }
        else if (ART.hash((gx >> 1) - 1, (gy >> 1) - 1, 31) < 0.16) dim(i, 0.85);   // 잔돌 아래 그늘
        if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); continue;
      }
      if (k === 1) { samp("dirt", gx, gy, i); if (near(i, x, y, (v) => v === 0, 1)) dim(i, 0.86); if (stoneShadow(i, x, y)) dim(i, 0.8); continue; }   // 흙길: 풀과 닿은 한 칸은 그늘
      if (k === 5) {   // 벼랑: 아래 끝 14칸은 깎아지른 면
        let below = 0; while (below < 16 && y + below + 1 < H && f[(y + below + 1) * W + x] === 5) below++;
        if (S.cliff_top && S.cliff_face) { if (below < 14) samp("cliff_face", gx, 13 - below, i); else samp("cliff_top", gx, gy, i); if (below && near(i, x, y, (v) => v !== 5, 1)) dim(i, 0.62); continue; }
        const cc = below < 14 ? (below >= 12 ? Cl[4] : below === 0 ? Cl[0] : ART.hash(gx >> 2, gy >> 1, 21) < 0.25 ? Cl[1] : below > 6 ? Cl[3] : Cl[2]) : ART.fbm(gx / 16, gy / 16, 23) > 0.62 ? Cl[5] : Cl[4];
        put(i, cc[0], cc[1], cc[2]); continue;
      }
      grass(gx, gy, i, anyFloor ? shadeF[i] : 0);
      if (stoneShadow(i, x, y) || (rel && rel[i] === 3)) dim(i, 0.8);
    }
    ctx.putImageData(img, 0, 0);
    const cc2 = document.createElement("canvas"); cc2.width = CPX * R; cc2.height = CPX * R;
    cc2.getContext("2d").drawImage(c, MARG * TS * R, MARG * TS * R, CPX * R, CPX * R, 0, 0, CPX * R, CPX * R);
    cc2._water = hasWater; cc2._hi = true;
    return cc2;
  }
  // 소품 그림 (위치마다 씨앗이 달라 모양이 조금씩 다르다)
  const SPR = new Map();
  function sprite(key, make) { let s = SPR.get(key); if (!s) { const r = make(); s = { c: toCanvas(r.buf), ax: r.ax, ay: r.ay, sh: r.shadow, buf: r.buf, mat: r.mat }; SPR.set(key, s); } return s; }
  // 자연물(32px): game/tex/props/*.png (Gemini로 생성). 잎은 명암 번호(R, A 255)라 계절 색으로 칠한다
  const PROPS = { meta: null, img: {} }, LEAF4 = {
    봄: ["#34482a", "#4e6630", "#6a8238", "#8a9e4a"], 여름: ["#2c4228", "#425a2e", "#5a7434", "#768c42"],
    가을: ["#5a3424", "#86502e", "#b0743a", "#cc9a52"], 겨울: ["#4a5458", "#7a8a90", "#c8d2d6", "#eef2f4"] };
  const PINE4 = { 봄: ["#1e3428", "#2a4a34", "#3a6040", "#4e7a4c"], 여름: ["#1e3428", "#2a4a34", "#3a6040", "#4e7a4c"], 가을: ["#22362a", "#2e4c36", "#3e6242", "#527a4c"], 겨울: ["#1e3428", "#3a5a48", "#c8d4d8", "#f2f6f8"] };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/props/props.json").then((r) => r.json()).then((m) => {
    for (const k of Object.keys(m)) { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0); PROPS.img[k] = x.getImageData(0, 0, im.width, im.height); if (Object.keys(PROPS.img).length === Object.keys(m).length) PROPS.meta = m; }; im.src = `tex/props/${k}.png`; }
  }).catch(() => {});
  const PSPR = new Map();
  function prop32(name, season, sh) {
    const key = name + "|" + season;
    let s = PSPR.get(key);
    if (s) return s;
    const m = PROPS.meta[name], d = PROPS.img[name], c = document.createElement("canvas"); c.width = m.w; c.height = m.h;
    const x = c.getContext("2d"), out = x.createImageData(m.w, m.h), R = (/^pine/.test(name) ? PINE4 : LEAF4)[season] || LEAF4.봄, RC = R.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
    for (let i = 0; i < m.w * m.h; i++) { const a = d.data[i * 4 + 3]; if (!a) continue; const o = i * 4;
      if (a === 255) { const g = RC[Math.min(3, d.data[o])]; out.data[o] = g[0]; out.data[o + 1] = g[1]; out.data[o + 2] = g[2]; } else { out.data[o] = d.data[o]; out.data[o + 1] = d.data[o + 1]; out.data[o + 2] = d.data[o + 2]; }
      out.data[o + 3] = 255; }
    x.putImageData(out, 0, 0);
    s = { c, ax: m.ax / RES, ay: m.ay / RES, sh, hi: true };
    PSPR.set(key, s);
    return s;
  }
  function propSprite(o, seed, season, ready) {
    if (PROPS.meta) {   // 새 그림: 자리마다 씨앗으로 여섯 가운데 하나
      const v = seed % 6, h = seed % 3;
      switch (o) {
        case O.OAK: return prop32("oak" + v, season, { rx: 15, ry: 4 });
        case O.APPLE: return ready && (season === "여름" || season === "가을") ? prop32("apple" + v, season, { rx: 14, ry: 4 }) : prop32("oak" + v, season, { rx: 15, ry: 4 });
        case O.PINE: return prop32("pine" + v, season, { rx: 11, ry: 3 });
        case O.BUSH: return prop32("bush" + (h + (ready ? 3 : 0)), season, { rx: 9, ry: 2 });
        case O.ROCK: return prop32("rock" + v, season, { rx: 7, ry: 2 });
        case O.STUMP: return prop32("stump" + v, season, { rx: 7, ry: 2 });
      }
    }
    switch (o) {
      case O.OAK: case O.APPLE: { const kind = o === O.APPLE && ready && (season === "여름" || season === "가을") ? "apple" : season === "가을" ? "autumn" : "oak"; return sprite(`t${kind}${seed}${season}`, () => ART.tree(seed, kind, LEAF_S[season] && kind !== "apple" ? LEAF_S[season] : undefined)); }
      case O.PINE: return sprite(`p${seed}${season}`, () => ART.pine(seed, PINE_S[season]));
      case O.BUSH: return sprite(`b${seed}${ready ? 1 : 0}${season}`, () => ART.bush(seed, ready, LEAF_S[season]));
      case O.ROCK: return sprite(`r${seed}`, () => ART.rock(seed));
      case O.STUMP: return sprite(`s${seed}`, () => ART.stump(seed));
    }
    return null;
  }
  // 건물: 종류별 기본 재질 + 목수 공사 결과
  const BKIND = {
    house: { wall: "plank", roof: "red", shutters: "green", box: true, chimney: true },
    inn: { wall: "plaster", roof: "red", chimney: true, gableWindow: true },
    tavern: { wall: "plaster", roof: "teal", sign: "mug", chimney: true, gableWindow: true, braces: true },
    forge: { wall: "stone", roof: "slate", sign: "anvil", chimney: true },
    temple: { wall: "plaster", roof: "blue", gableWindow: true, doorW: 14 },
    guild: { wall: "log", roof: "green", gableWindow: true },
    market: { wall: "plank", roof: "gold", sign: "bread" },
    tailor: { wall: "plaster", roof: "purple", sign: "spool", gableWindow: true },   /* 재봉 가게: 흰 회벽 + 보라 지붕 + 실패 간판 */
    tower: { wall: "stone", roof: "slate" }, // 바깥은 tower()가 따로 그린다. 여기서는 실내 뒷벽 재질만
  };
  function buildingSprite(w, bd, sty, ruin) {
    const K = BKIND[bd.kind] || BKIND.house, roof = sty.roofKey && ART.MAT[sty.roofKey] ? sty.roofKey : K.roof, wall = sty.wallKey && ART.MAT[sty.wallKey] ? sty.wallKey : K.wall;
    const ks = kindSprite(bd, roof, w.season === "겨울", ruin); if (ks) return ks;   // 새 건물 통 그림
    const doorX = Math.round((bd.w * TS - 12) / 2), snow = w.season === "겨울", key = `${bd.kind}|${bd.w}|${bd.h}|${doorX}|${roof}|${wall}|${snow ? 1 : 0}`;
    return sprite(key, () => {
      const Wp = bd.w * TS, wallH = Math.min(40, Math.max(30, bd.h * TS - 14)), gableH = Math.round(Math.min(26, Math.max(12, Wp * 0.2))), depth = Math.max(12, bd.h * TS + 24 - wallH - gableH - 7);
      const windows = [];
      for (let x = 5; x + 10 <= Wp - 4; x += 22) if (Math.abs(x + 5 - (doorX + 6)) > 15) windows.push({ x, y: 7, w: 10, shutters: K.shutters, box: K.box });
      const o = { w: bd.w, wall, roof, wallH, gableH, roofDepth: depth, door: { x: doorX - (K.doorW ? 1 : 0), w: K.doorW || 12, window: bd.kind === "house" }, windows, chimney: K.chimney ? { at: 0.5 } : null, gableWindow: K.gableWindow, sign: K.sign ? { icon: ART.SIGN[K.sign] } : null, snow };
      if (K.braces && wall === "plaster") { o.posts = []; o.braces = [[3, Math.min(20, Wp / 3)], [Wp - 3, Wp - Math.min(20, Wp / 3)]]; }
      const r = ART.building(o);
      return { buf: r.buf, ax: 4, ay: r.ay, shadow: { wallH, h: r.h }, mat: r.mat, hiKey: texReady() };
    });
  }
  /* 건물을 두 배 해상도로: 벽·지붕 칸(r.mat)은 재질 그림(tex/bld, 명암 번호)을 그 건물 재질 색(MAT)으로, 나머지(문·창·뼈대·간판·외곽선)는 예전 그림 그대로.
   * 지붕은 앞선(박공선)에서 떨어진 거리로 줄을 맞춰 기와 줄이 비스듬한 지붕을 따라간다. 오른쪽 면은 한 단계 어둡게 */
  const WALLT = { plank: "w_plank", plaster: "w_plaster", stone: "w_stone", log: "w_log", brick: "w_brick", timber: "w_plank" };
  const ROOFT = (k) => (k === "thatch" ? "r_thatch" : k === "slate" ? "r_slate" : "r_tile");
  function hiBuilding(buf, mat) {
    const W = buf.w, H = buf.h, c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2;
    const x = c.getContext("2d"), img = x.createImageData(W * 2, H * 2), o = img.data, px = buf.px;
    const WT = TEX["bld/" + (WALLT[mat.wall] || "w_plaster")], RT = TEX["bld/" + ROOFT(mat.roof)], Wm = (ART.MAT[mat.wall] || ART.MAT.plaster).map(hex2), Rm = (ART.MAT[mat.roof] || ART.MAT.red).map(hex2);
    const WI = [1, 2, 3, 5], RL = [1, 2, 4, 5], RR = [1, 2, 3, 4];
    for (let Y = 0; Y < H * 2; Y++) for (let X = 0; X < W * 2; X++) {
      const i = (Y >> 1) * W + (X >> 1), k = mat.mk[i], q = (Y * W * 2 + X) * 4;
      let col = null;
      if (k === 1 && WT) { const u = (((X - mat.left * 2) % WT.w) + WT.w) % WT.w, v = (((Y - mat.eaveY * 2) % WT.h) + WT.h) % WT.h; col = Wm[Math.min(Wm.length - 1, WI[WT.d[(v * WT.w + u) * 4]])]; }
      else if ((k === 2 || k === 3) && RT) { const dv = Math.floor(mat.mv[i] * 2 - (Y & 1)), u = ((X % RT.w) + RT.w) % RT.w, v = ((RT.h - 1 - (dv % RT.h)) + RT.h) % RT.h; col = Rm[Math.min(Rm.length - 1, (k === 2 ? RL : RR)[RT.d[(v * RT.w + u) * 4]])]; }
      if (col) { o[q] = col[0]; o[q + 1] = col[1]; o[q + 2] = col[2]; o[q + 3] = 255; continue; }
      const p = px[i]; if (!(p >>> 24)) continue;
      o[q] = p & 255; o[q + 1] = (p >> 8) & 255; o[q + 2] = (p >> 16) & 255; o[q + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  // ---------------------------------------------------------------- 건물 통 그림 (game/tex/bld/kind: Gemini로 그려 격자를 다듬은 것, 한 칸 = 한 픽셀)
  // 지붕 칸은 명암 번호(R, A 255)라 목수가 고른 지붕 색(MAT)으로 칠하고, 겨울엔 위쪽에 눈. 넓힌 건물은 문 양옆 벽 띠를 이어 붙여 늘린다
  const BK = { meta: null, img: {} };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/bld/kind/kinds.json").then((r) => r.json()).then((m) => {
    for (const k of Object.keys(m)) { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0); BK.img[k] = x.getImageData(0, 0, im.width, im.height); if (Object.keys(BK.img).length === Object.keys(m).length) BK.meta = m; }; im.src = `tex/bld/kind/${k}.png`; }
  }).catch(() => {});
  const BK_NAME = { house: ["house_a", "house_b"], inn: ["inn"], tavern: ["tavern"], forge: ["forge"], temple: ["temple"], guild: ["guild"], market: ["market"], tailor: ["tailor"] };
  const SNOW4 = ["#b4c2ca", "#d4dde2", "#eaf0f2", "#ffffff"].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  /* 건물 그림을 부드럽게: 생성 그림의 검은 테두리·선과 줄이며 남은 검은 점이 바닥의 부드러운 색과 따로 놀았다.
   *  바깥 테두리 → 짙은 갈색 한 색, 안쪽의 아주 어두운 칸 → 둘레 색을 어둡게 한 색, 밝은 칸 사이에 혼자 튀는 어두운 점 → 둘레 색 */
  const OUTLINE = [62, 44, 36];
  function softenEdges(d, W, H) {
    const L = (i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, src = d.slice();
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : (y * W + x) * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); if (!src[i + 3]) continue;
      const l = src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11; if (l >= 70) continue;
      let edge = false, n = 0, r = 0, g = 0, b = 0, light = 0, nb = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = at(x + dx, y + dy); if (j < 0 || !src[j + 3]) { edge = true; continue; } nb++; const lj = src[j] * 0.3 + src[j + 1] * 0.59 + src[j + 2] * 0.11; if (lj > l + 45) light++; if (lj >= 60) { n++; r += src[j]; g += src[j + 1]; b += src[j + 2]; } }
      if (edge) { if (l < 50) { d[i] = OUTLINE[0]; d[i + 1] = OUTLINE[1]; d[i + 2] = OUTLINE[2]; } continue; }
      if (light >= 3 && n) { d[i] = (r / n) * 0.82; d[i + 1] = (g / n) * 0.82; d[i + 2] = (b / n) * 0.82; continue; }   // 혼자 튀는 점
      if (l < 45) { if (n) { d[i] = (r / n) * 0.5; d[i + 1] = (g / n) * 0.5; d[i + 2] = (b / n) * 0.5; } else { d[i] = 70; d[i + 1] = 52; d[i + 2] = 42; } }   // 안쪽 검은 선은 둘레 색의 그늘로
    }
  }
  function kindSprite(bd, roofKey, snow, ruin) {
    if (!BK.meta || !BK_NAME[bd.kind]) return null;
    const names = BK_NAME[bd.kind].filter((n) => BK.meta[n]); if (!names.length) return null;
    const name = names[(bd.x * 7 + bd.y * 3) % names.length] + (ruin ? "_ruin" : ""), m = BK.meta[name], d = BK.img[name];
    if (!m || !d) return null;
    const key = `k|${name}|${bd.w}|${roofKey}|${snow ? 1 : 0}`;
    let s = SPR.get(key); if (s) return s;
    const extra = Math.max(0, (bd.w - m.tiles) * 32), W = m.w + extra, H = m.h, half = extra >> 1;
    const bandL = Math.round(m.w * 0.22), bandR = Math.round(m.w * 0.78);
    const srcX = (X) => (X < bandL ? X : X < bandL + half ? bandL - 24 + ((X - bandL) % 24) : X < bandR + half ? X - half : X < bandR + extra ? bandR - 24 + ((X - bandR - half) % 24) : X - extra);   // 늘린 자리는 바로 앞 24칸 띠를 되풀이
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), out = x.createImageData(W, H), R = (ART.MAT[roofKey] || ART.MAT.red).map(hex2), RI = [1, 2, 4, 5];
    let roofTop = H; for (let i = 0; i < m.w * H; i++) if (d.data[i * 4 + 3] === 255) { roofTop = Math.floor(i / m.w); break; }
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const sx = Math.min(m.w - 1, srcX(X)), o = (Y * m.w + sx) * 4, a = d.data[o + 3], q = (Y * W + X) * 4;
      if (!a) continue;
      let col;
      if (a === 255) { const t = d.data[o], t4 = m.tones === 7 ? Math.min(3, Math.round(t * 3 / 6)) : t;   // tones 7: 재질 색표 7단을 그대로 (기와 결이 살게)
        col = snow && Y < roofTop + (H - roofTop) * 0.28 + ((X * 7) % 5) ? SNOW4[t4] : m.tones === 7 ? R[Math.min(R.length - 1, t)] : R[Math.min(R.length - 1, RI[t])]; }
      else col = [d.data[o], d.data[o + 1], d.data[o + 2]];
      out.data[q] = col[0]; out.data[q + 1] = col[1]; out.data[q + 2] = col[2]; out.data[q + 3] = 255;
    }
    if (!m.crisp) softenEdges(out.data, W, H);   // 다시 그린 건물(crisp)은 테두리를 그대로 둔다 (부드럽게 하면 짙은 테두리가 사라져 캐릭터·나무와 따로 놀았다)
    x.putImageData(out, 0, 0);
    const wL = W / RES, hL = H / RES;
    // 굴뚝 꼭대기 (그림마다 재 둔 자리, 늘린 벽 구간만큼 옮김): 연기가 굴뚝에서 나오게
    const CH = CHIMNEY[name]; let chim = null;
    if (CH) { const X = CH[0] < bandL ? CH[0] : CH[0] >= bandR ? CH[0] + extra : CH[0] + half; chim = [X / RES, CH[1] / RES]; }
    s = { full: c, c, ax: (wL - bd.w * TS) / 2, ay: hL - 2, sh: { wallH: Math.round(hL * 0.4), h: hL }, chim };
    SPR.set(key, s);
    return s;
  }
  /* 불타는 집과 고치는 집 (docs/DIVERSITY.md 9장): 성한 그림과 무너진 그림은 같은 격자라 칸마다 어느 쪽을 보일지만 정한다.
   * 칸마다 불이 닿는 때(o 0~1)가 있다. 지붕 한 점에서 얼룩덜룩 번져 벽으로 내려오고, 닿으면 달아올랐다가 숯이 된다. fall초에 버티던 것이 한꺼번에 내려앉는다 */
  const BURNC = new Map(), rgbaOf = (s) => (s._px ||= s.full.getContext("2d").getImageData(0, 0, s.full.width, s.full.height).data);
  function burnMask(s, seed) {
    const W = s.full.width, H = s.full.height, A = rgbaOf(s), O = new Float32Array(W * H), hx = W * (0.25 + 0.5 * hash(seed, 1)), hy = H * 0.22, D = Math.hypot(W, H) * 0.8;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (A[(y * W + x) * 4 + 3]) O[y * W + x] = Math.min(1, 0.62 * Math.hypot(x - hx, (y - hy) * 1.15) / D + 0.3 * ART.vnoise(x / 11, y / 11, seed) + 0.08 * hash(x >> 1, y >> 1, seed));
    const tops = []; for (let k = 0; k < 7; k++) { const x = Math.round(W * (0.14 + 0.72 * (k + 0.3 + 0.4 * hash(seed, k, 3)) / 7)); let y = 0; while (y < H - 1 && !A[(y * W + x) * 4 + 3]) y++; y = Math.min(H - 8, y + 4 + Math.round(hash(seed, k, 5) * H * 0.3)); tops.push([x, y, O[y * W + x]]); }
    return { W, H, O, tops };
  }
  function burnFrame(q, s, r, fall, dur) {
    const seed = (q.x * 31 + q.y * 17) % 997; let C0 = BURNC.get(q.key);
    if (!C0 || C0.s !== s || C0.r !== r) { const c = document.createElement("canvas"); c.width = s.full.width; c.height = s.full.height; C0 = { s, r, c, x: c.getContext("2d"), ...burnMask(s, seed), n: -1 }; if (BURNC.size > 24) BURNC.clear(); BURNC.set(q.key, C0); }
    const n = Math.floor(q.t * 12); if (n === C0.n) return C0; C0.n = n;
    const { W, H, O, x } = C0, A = rgbaOf(s), B = rgbaOf(r), out = x.createImageData(W, H), o = out.data, t = n / 12, p = Math.min(1.2, t / (fall * 0.86) * 1.12), down = t - fall;
    const put = (i, r0, g0, b0) => { o[i] = r0; o[i + 1] = g0; o[i + 2] = b0; o[i + 3] = 255; };
    for (let y = 0; y < H; y++) for (let k = 0; k < W; k++) {
      const j = y * W + k, i = j * 4, a = A[i + 3], bb = B[i + 3], d = a ? p - O[j] : -1;
      if (down < 0) {
        if (!a) continue; const f = hash(k >> 1, y >> 1, n >> 1);
        if (d < 0) { const m = d > -0.07 ? 0.62 : 1; put(i, A[i] * m, A[i + 1] * m, A[i + 2] * m); }
        else if (d < 0.035) f > 0.35 ? put(i, 255, 214, 110) : put(i, 246, 146, 52);
        else if (d < 0.085) f > 0.5 ? put(i, 222, 92, 38) : put(i, 150, 48, 30);
        else if (bb && d > 0.16) put(i, B[i], B[i + 1], B[i + 2]);
        else f > 0.93 ? put(i, 206, 84, 36) : put(i, 40 + A[i] * 0.1, 30 + A[i + 1] * 0.08, 28 + A[i + 2] * 0.08);   /* 숯: 아직 버티고 선 자리 */
      } else if (bb) {   /* 내려앉은 뒤: 숯 사이로 불씨가 남았다 사그라진다 */
        const heat = 1 - down / (dur - fall), dk = B[i] + B[i + 1] + B[i + 2] < 210, f = hash(k >> 1, y >> 1, seed); dk && f > 1 - 0.16 * heat && hash(k >> 1, y >> 1, n >> 2) > 0.3 ? put(i, 226, 96, 38) : put(i, B[i], B[i + 1], B[i + 2]);
      }
    }
    if (down >= 0 && down < 0.9) for (let y = H - 1; y >= 0; y--) for (let k = 0; k < W; k++) {   /* 버티던 지붕과 벽이 덩어리째 떨어진다 */
      const i = (y * W + k) * 4; if (!A[i + 3] || B[i + 3]) continue;
      const v = y + Math.round(520 * down * down * (0.6 + 0.8 * hash(k >> 3, y >> 3, seed))); if (v < H - 3) { const e = (v * W + k) * 4; hash(k >> 1, y >> 1, seed) > 0.85 ? put(e, 196, 80, 36) : put(e, 44, 34, 32); }
    }
    x.putImageData(out, 0, 0); return C0;
  }
  /* 불이 번진 땅 (game.js fires): 여덟 칸짜리 조각마다 한 장. 숯이 된 풀밭, 누렇게 마른 가장자리, 돌길의 그을음, 재와 그루터기, 무너진 집에서 튄 들보. 한창 탈 때는 조각을 돌아가며 다시 그린다 */
  const BURNT = new Map(), BEAMS = [[1, 0], [1, 0.5], [1, -0.5], [0.7, 0.7], [0.7, -0.7], [0.3, 0.95]];
  function burntPaint(w, cx, cy, F) {
    const px = TS * RES, N = CH * px, X0 = cx * N, Y0 = cy * N, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = N; const im = x.createImageData(N, N), o = im.data, T = G.T, VN = ART.vnoise, cold = w.season === "겨울", snowed = cold && w.day - F.day > 1;   /* 겨울: 하루 이틀 뒤면 탄 땅에도 눈이 덮인다 */
    const memo = new Map(), grow = (b) => { let g = memo.get(b); if (!g) memo.set(b, (g = G.fireGrow(b))); return g; }, S = 4, M = N / S + 1, V = new Float32Array(M * M), HOT = new Uint8Array(M * M), out = { hot: false };
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { V[j * M + i] = G.fireAt(w, F, grow, (X0 + i * S) / px, (Y0 + j * S) / px, out) * px; HOT[j * M + i] = out.hot ? 1 : 0; }
    const TT = new Uint8Array((CH + 2) * (CH + 2)); for (let j = 0; j < CH + 2; j++) for (let i = 0; i < CH + 2; i++) { const t = RGT(cx * CH + i - 1, cy * CH + j - 1); TT[j * (CH + 2) + i] = t === T.WATER || t === T.DEEP || t === T.BRIDGE || t === T.CLIFF ? 0 : t === T.GRASS || t === T.FLOOR || t === T.FIELD ? 1 : 2; }
    const put = (i, r, g, b, a) => { o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = a; };
    for (let y = 0; y < N; y++) for (let u = 0; u < N; u++) {
      const X = X0 + u, Y = Y0 + y, i0 = (u / S) | 0, j0 = (y / S) | 0, fu = (u % S) / S, fv = (y % S) / S, q = j0 * M + i0; let v = (V[q] * (1 - fu) + V[q + 1] * fu) * (1 - fv) + (V[q + M] * (1 - fu) + V[q + M + 1] * fu) * fv; if (v < -150) continue;
      const fine = VN(X / 6, Y / 6, 3); v += (fine - 0.5) * 15; const jx = (VN(X / 9, Y / 9, 5) - 0.5) * 16, jy = (VN(X / 9, Y / 9, 6) - 0.5) * 16, t = TT[Math.floor((y + jy) / px + 1) * (CH + 2) + Math.floor((u + jx) / px + 1)]; if (!t) continue;
      const i = (y * N + u) * 4, f = hash(X, Y, 17), f2 = hash(X >> 1, Y >> 1, 19), big = VN(X / 34, Y / 30, 8);
      if (t === 2) { if (v > 0 && f2 < 0.35 + v / 26) put(i, 26, 21, 20, Math.min(125, 36 + v * 2.4 + 40 * (big - 0.5))); if (f > 0.992 && v > -60) put(i, 74, 68, 64, 220); continue; }   /* 돌길과 흙은 그을음만 */
      if (v < 0) {   /* 열기에 마른 풀: 가까울수록 누렇다. 멀리까지는 재만 드문드문 날린다 */
        const wide = 14 + 46 * big, k = 1 + v / wide; if (k > 0 && cold) { if (f2 < k * 0.9 && !snowed) put(i, 176 - 60 * k, 172 - 66 * k, 168 - 72 * k, 60 + 130 * k); } else if (k > 0 && f2 < k * 1.25) put(i, 158 - 44 * k * fine, 132 - 48 * k * fine, 62 - 18 * k, 70 + 125 * k); else if (f > 0.9955 + 0.004 * Math.min(1, -v / 150)) put(i, 104, 98, 92, 200); continue;
      }
      if (snowed) { const s = VN(X / 23, Y / 15, 31) * 0.75 + fine * 0.25 + Math.max(0, 9 - v) / 40; if (s > 0.44) { if (s < 0.48 && f2 < 0.5) put(i, 120, 118, 120, 150); continue; } }
      const hot = HOT[q]; if (hot && v < 3.2) { if (f > 0.55) put(i, 255, 206, 98, 255); else if (f > 0.25) put(i, 240, 128, 44, 255); else put(i, 170, 58, 30, 255); continue; }   /* 타 들어가는 불줄기 */
      const rim = 5 + 16 * big; if (v < rim) { if (f2 < 0.45 + v / rim) put(i, 78 - 24 * v / rim, 58 - 20 * v / rim, 32, 215); else if (cold) put(i, 110, 100, 92, 140); else put(i, 128, 104, 48, 140); continue; }
      const g = VN(X / 13, Y / 10, 4), ash = VN(X / 21, Y / 15, 12);
      if (ash > 0.8 && f2 < (ash - 0.72) * 5) put(i, 92 + 22 * f, 86 + 21 * f, 80 + 20 * f, 215); else if (g < 0.34) put(i, 45, 36, 30, 226); else if (g < 0.72) put(i, 35, 29, 27, 232); else put(i, 54, 46, 40, 222);
      if (f > 0.975) put(i, 74, 66, 60, 235); if (hot && f2 > 0.93 && v < 40) put(i, 214, 84, 36, 255);   /* 재와 불씨 */
    }
    x.putImageData(im, 0, 0);
    const vAt = (u, y) => V[Math.min(M - 1, (y / S) | 0) * M + Math.min(M - 1, (u / S) | 0)], flames = [];
    for (let n = 0; n < 420; n++) {   /* 타다 남은 풀 그루터기 */
      const u = Math.floor(hash(n, cx, 71) * N), y = Math.floor(hash(n, cy, 73 + cx) * N), i = (y * N + u) * 4; if (y < 6 || vAt(u, y) < 6 || TT[Math.floor(y / px + 1) * (CH + 2) + Math.floor(u / px + 1)] !== 1 || !o[i + 3]) continue;
      x.fillStyle = "#171210"; const h = 2 + Math.floor(hash(n, cy, 79) * 5); x.fillRect(u, y - h, 1, h); if (n & 1) x.fillRect(u + 2, y - h + 2, 1, h - 2); if (n % 5 === 0) x.fillRect(u - 2, y - h + 1, 1, h - 1); x.fillStyle = "#5f554e"; x.fillRect(u, y - h, 1, 1);
    }
    for (const b of new Set(F.L.map((q) => q.src))) {   /* 내려앉은 집에서 튄 들보와 돌 */
      if (!G.ruined(w, b) || (G.burnOf(b) || { t: 99 }).t < G.BURN.fall) continue;
      for (let n = 0; n < 11; n++) {
        const r = (k) => hash(b.x * 13 + n, b.y * 7 + k, 91), side = n % 3, bx = Math.round((side === 0 ? b.x - 0.2 - 1.7 * r(1) : side === 1 ? b.x + b.w + 0.2 + 1.7 * r(1) : b.x + b.w * r(1)) * px - X0), by = Math.round((side === 2 ? b.y + b.h + 0.35 + 1.5 * r(2) * r(2) : b.y + 1.5 + (b.h - 1.2) * r(2)) * px - Y0); if (bx < -30 || by < -30 || bx > N + 30 || by > N + 30) continue;
        if (n % 4 === 3) { const s = 3 + Math.floor(r(3) * 4); x.fillStyle = "#1a1412"; x.fillRect(bx - 1, by - 1, s + 3, s + 1); x.fillStyle = "#6e655e"; x.fillRect(bx, by - 1, s + 1, s - 1); x.fillStyle = "#938a80"; x.fillRect(bx, by - 1, s - 1, 1); continue; }
        const [ux, uy] = BEAMS[Math.floor(r(4) * BEAMS.length)], len = 11 + Math.floor(r(5) * 15);
        for (const [c1, w2, dy] of [["#120d0c", 5, -1], ["#34261d", 3, 0]]) { x.fillStyle = c1; for (let k = c1 === "#120d0c" ? -1 : 0; k <= len + (c1 === "#120d0c" ? 1 : 0); k++) x.fillRect(Math.round(bx + ux * k), Math.round(by + uy * k) + dy, uy > 0.8 || uy < -0.8 ? w2 : 1, w2); }
        x.fillStyle = "#6b4c36"; for (let k = 1; k < len; k++) if (hash(k >> 1, n, b.x) > 0.3) x.fillRect(Math.round(bx + ux * k), Math.round(by + uy * k), 1, 1);
      }
    }
    if (HOT.some((h) => h)) for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const u = Math.floor((i + hash(cx * 9 + i, cy * 9 + j, 5)) * N / 9), y = Math.floor((j + hash(cx * 9 + i, cy * 9 + j, 6)) * N / 9), q = ((y / S) | 0) * M + ((u / S) | 0); if (HOT[q] && V[q] > -26 && V[q] < 44 && TT[Math.floor(y / px + 1) * (CH + 2) + Math.floor(u / px + 1)] === 1) flames.push([u, y, V[q], i * 7 + j * 3 + cx]); }
    return { c, flames };
  }
  /** 고치는 집: 아래에서부터 새 벽과 지붕이 올라온다 (8단) */
  function mendFrame(s, r, share) {
    const k = Math.min(7, Math.floor(share * 8)), W = s.full.width, H = s.full.height; if (!k) return r.full; const C = (s._mend ||= {}); if (C[k]) return C[k];
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = W; c.height = H; const out = x.createImageData(W, H), o = out.data, A = rgbaOf(s), B = rgbaOf(r);
    for (let u = 0; u < W; u++) { const cut = H * (1 - k / 8) + hash(u >> 3, 7, k) * 9 - 4; for (let y = 0; y < H; y++) { const i = (y * W + u) * 4, S = y > cut && A[i + 3] ? A : B; for (let q = 0; q < 4; q++) o[i + q] = S[i + q]; } }
    x.putImageData(out, 0, 0); return (C[k] = c);
  }
  /* 검은 연기와 흙먼지 한 덩이 (미리 찍어 두고 붙인다: 여러 집이 한꺼번에 타도 가볍게) */
  const CLOUD = {}, SOOT = ["#7a7276", "#5c5458", "#433c40", "#322c30"], DUST = ["#d6c8ae", "#bfae93", "#a08e76", "#85745f"];
  function cloud(r, a, v, pal) {   /* 울퉁불퉁한 덩이: 작은 동그라미 여럿을 겹치고 왼쪽 위에서 빛을 받는다. a 1~9는 끝에서 흩어지는 정도, v는 모양 넷 */
    const k = r + "|" + a + "|" + v + pal[0]; if (CLOUD[k]) return CLOUD[k];
    const R = Math.ceil(r * 1.5) + 1, c = document.createElement("canvas"), x = c.getContext("2d"), L = [[0, 0, r * 0.72]]; c.width = c.height = R * 2 + 1;
    for (let i = 0; i < 6; i++) { const g = i * 1.047 + hash(i, v, 3) * 0.8, q = r * (0.45 + 0.3 * hash(i, v, 5)); L.push([Math.cos(g) * r * 0.62, Math.sin(g) * r * 0.5, q]); }
    for (let y = -R; y <= R; y++) for (let u = -R; u <= R; u++) {
      let z = 0, lit = 0; for (const [cx, cy, q] of L) { const e = 1 - ((u - cx) ** 2 + (y - cy) ** 2) / (q * q); if (e > z) { z = e; lit = (-(u - cx) - (y - cy) * 1.4) / q; } }
      if (!z || (a < 9 && a / 9 <= root.PFX._.bay(u + R, y + R))) continue;
      x.fillStyle = pal[lit > 0.75 ? 0 : lit > 0.05 ? 1 : lit > -0.8 ? 2 : 3]; x.fillRect(u + R, y + R, 1, 1);
    }
    return (CLOUD[k] = c);
  }
  /** 불붙은 자리에서 솟는 연기 기둥. k 0~1 세기, 좌표는 실제 버퍼 픽셀 */
  function sootPlume(b, X, Y, t, seed, k, n = 9) {
    for (let i = 0; i < n; i++) { const s = (t * 0.22 + hash(seed, i, 31)) % 1, r = Math.round((4 + 13 * Math.sqrt(s)) * (s > 0.75 ? 1 - (s - 0.75) * 2.2 : 1) * (0.7 + 0.5 * hash(seed, i, 5)) * (0.55 + 0.45 * k)), a = s < 0.7 ? 9 : Math.round(9 - (s - 0.7) * 20); if (a < 1 || r < 2) continue; const c = cloud(r, a, i & 3, SOOT); b.drawImage(c, Math.round(X + Math.sin(t * 0.8 + i * 1.9) * (2 + s * 7) + s * 30 - c.width / 2), Math.round(Y - s * 112 - c.height / 2)); }
  }
  const CHIMNEY = { house_a: [127, 0], house_b: [42.5, 0], inn: [124, 0], tavern: [211.5, 0], tailor: [30.5, 2], forge: [156.5, 1] };   // 그림(game/tex/bld/kind)의 굴뚝 꼭대기 (실제 픽셀)
  /* 해: 시간·날씨로 그림자의 길이·방향·진하기를 정한다. 그림의 명암이 '빛은 왼쪽 위'라 방향은 오른쪽 아래 범위에서만 움직인다.
   * 아침(동쪽 낮은 해)은 오른쪽으로 길게, 한낮은 짧고 진하게, 저녁(서쪽 낮은 해)은 아래로 길게, 해 질 녘엔 보랏빛, 밤과 흐린 날은 옅게.
   * R: 오른쪽으로 뻗는 길이, Dn: 아래로 뻗는 길이(버퍼 픽셀), a: 진하기 배율, dusk: 해 질 녘 정도(0~1), len: 그림자 길이(0 한낮 ~ 1 해 뜰 녘·질 녘) */
  let SUN = { R: 20, Dn: 8, a: 1, dusk: 0, len: 0.5 };
  function sunOf(h, wk) {
    const day = Math.max(0, Math.min(1, (h - 6) / 12)), elev = Math.sin(Math.PI * day), len = 1 - elev;
    const R = 4 + len * (day < 0.5 ? 46 : 12), Dn = 3 + len * (day < 0.5 ? 4 : 30);
    let a = 0.6 + elev * 0.4;
    if (h < 5 || h > 20.5) a = 0.18;                                   // 밤: 달빛 그림자만 옅게
    else if (h < 6) a = 0.18 + (a - 0.18) * (h - 5);                  // 새벽: 서서히
    else if (h > 19.5) a = 0.18 + (a - 0.18) * (20.5 - h);            // 저녁 어스름: 서서히
    if (wk && /비|눈|안개|흐림|폭풍/.test(wk)) a *= 0.45;              // 흐린 날은 그림자가 흐리다
    const dusk = h > 16.5 && h < 20 ? Math.min(1, (h - 16.5) / 1.5) * Math.min(1, (20 - h) / 1) : 0;
    return { R, Dn, a, dusk, len };
  }
  /* 건물 그림자: 해(SUN)에 따라 오른쪽 벽 그림자와 발치가 늘고 준다. 디더(체크무늬)로 반투명하게, 벽 밑에 짙은 접지선 */
  let SHADE_PAT = null, SHADE_DUSK = null;
  function groundShadow(b, x, y, w, h) {
    const pat = (rgba) => { const c = document.createElement("canvas"); c.width = c.height = 2; const g = c.getContext("2d"); g.fillStyle = rgba; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return b.createPattern(c, "repeat"); };
    if (!SHADE_PAT) { SHADE_PAT = pat("rgba(30,24,20,0.55)"); SHADE_DUSK = pat("rgba(48,26,54,0.55)"); }
    b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
    const X = Math.round(x * RES), Y = Math.round(y * RES), Wd = Math.round(w * RES), Hd = Math.round(h * RES), R = Math.round(SUN.R), Dn = Math.round(SUN.Dn);
    b.globalAlpha = Math.min(1, SUN.a);
    b.fillStyle = SUN.dusk > 0.5 ? SHADE_DUSK : SHADE_PAT;
    b.beginPath(); b.moveTo(X + Wd - 6, Y + Hd * 0.32); b.lineTo(X + Wd - 6 + R, Y + Hd * (0.32 + 0.08 * SUN.len) + Dn * 0.3); b.lineTo(X + Wd - 6 + R, Y + Hd + Dn); b.lineTo(X + 4 + Math.round(R * 0.3), Y + Hd + Dn); b.lineTo(X + 4, Y + Hd - 2); b.closePath(); b.fill();   // 오른쪽 벽 그림자 + 발치
    b.globalAlpha = 0.5 + 0.5 * Math.min(1, SUN.a);
    b.fillStyle = "rgba(30,24,20,0.35)"; b.fillRect(X + 2, Y + Hd - 3, Wd - 4, 4);   // 접지선 (밤에도 땅에 붙어 보이게 조금 남긴다)
    b.restore();
  }
  // ---------------------------------------------------------------- 건물 둘레 장식 (game/tex/decor: Gemini로 그려 격자를 다듬은 것)
  // 지도의 O.DECOR 칸(건물 앞 모서리 옆, game.js buildMap)에 옆 건물 종류에 어울리는 것을 놓는다. 겨울엔 꽃을 뺀다
  /* tex/<dir>/<dir>.json 의 그림을 모두 받으면 meta를 채운다 */
  function texSet(dir) {
    const T = { meta: null, img: {} };
    if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch(`tex/${dir}/${dir}.json`).then((r) => r.json()).then((m) => {
      const ks = Object.keys(m).filter((k) => k[0] !== "_");   /* _로 시작하는 열쇠는 그림이 아니라 설정 */
      for (const k of ks) { const im = new Image(); im.onload = () => { T.img[k] = im; if (Object.keys(T.img).length === ks.length) T.meta = m; }; im.src = `tex/${dir}/${k}.png`; }
    }).catch(() => {});
    return T;
  }
  const DECOR = texSet("decor"), FURN = texSet("furn"), CROPT = texSet("crop"), OBJT = texSet("obj"), ROOMT = texSet("room");   /* 가구 · 작물 · 들풀과 울타리 · 방 (docs/PIXEL_RULES.md) */
  /* 들풀 · 울타리 그림 한 장: 발치 가운데(cx, by)에 세운다. 없으면 false → 예전 그림 */
  /* 방 그림(tex/room): 벽 · 바닥 · 테두리는 이어 붙이는 조각, _kinds가 건물 종류마다 무엇을 쓰고 벽에 무엇을 거는지 적는다 */
  const roomOf = (kind) => (ROOMT.meta && ROOMT.meta._kinds && ROOMT.meta._kinds[kind]) || null;
  const roomPic = (k) => (k && ROOMT.meta && ROOMT.meta[k] ? ROOMT.img[k] : null);
  function tileFill(b, im, x, y, w, h, ox = x, oy = y) {   /* 그림 im을 (ox, oy)부터 이어 붙여 네모 (x, y, w, h)를 채운다 */
    const iw = im.width / RES, ih = im.height / RES;
    b.save(); b.beginPath(); b.rect(x, y, w, h); b.clip();
    for (let yy = oy; yy < y + h; yy += ih) for (let xx = ox; xx < x + w; xx += iw) if (xx + iw > x && yy + ih > y) b.drawImage(im, xx, yy, iw, ih);
    b.restore();
  }
  const objPic = (b, k, cx, by) => { const m = OBJT.meta && OBJT.meta[k]; if (!m) return false; b.drawImage(OBJT.img[k], Math.round((cx - m.w / RES / 2) * RES) / RES, by - m.h / RES, m.w / RES, m.h / RES); return true; };
  /* 아이템 아이콘 20×20: 받기 전에 만든 아이콘 캔버스는 wait에 두었다가 받으면 다시 그린다 */
  const ITEM_TEX = { img: {}, files: null, wait: new Map() }, ITEM_ALIAS = { spear: "stone_spear", ale: "mead" };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/item/item.json").then((r) => r.json()).then((m) => {
    ITEM_TEX.files = m.files;
    for (const [k, f] of Object.entries(m.files)) {
      const im = new Image();
      im.onload = () => {
        ITEM_TEX.img[k] = im;
        for (const [id, c] of iconCache) if ((ITEM_ALIAS[id] || id) === k) iconCache.delete(id);
        for (const c of ITEM_TEX.wait.get(k) || []) { c.width = c.height = im.width; c.getContext("2d").drawImage(im, 0, 0); }
        ITEM_TEX.wait.delete(k);
      };
      im.src = `tex/item/${f}`;
    }
  }).catch(() => {});
  const DECOR_KIND = { house: ["planter", "pot", "shrub", "bucket", "barrel", "woodpile", "basket", "haybale", "wheelbarrow"], inn: ["bench", "barrel", "pot", "planter", "lamppost", "table", "shrub"],
    tavern: ["barrels", "bench", "table", "lamppost", "barrel", "crates", "bucket"], forge: ["anvil", "grindstone", "woodpile", "crates", "bucket", "barrel", "sacks"],
    market: ["crates", "sacks", "basket", "pumpkins", "wheelbarrow", "barrels", "haybale"], temple: ["candles", "planter", "pot", "shrub", "bench", "lamppost"], guild: ["noticeboard", "dummy", "chest", "crates", "barrel", "bench"], tailor: ["planter", "pot", "bench", "basket", "lamppost"] };
  const FLOWERS = new Set(["planter", "pot"]);
  // ---------------------------------------------------------------- 마탑(속성마다)·마차(짐수레·손님 마차, 옆·앞·뒤): game/tex/bld/tower (Gemini, 격자 다듬기)
  const TW = { meta: null, img: {} };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/bld/tower/tower.json").then((r) => r.json()).then((m) => {
    for (const k of Object.keys(m)) { const im = new Image(); im.onload = () => { TW.img[k] = im; if (Object.keys(TW.img).length === Object.keys(m).length) TW.meta = m; }; im.src = `tex/bld/tower/${k}.png`; }
  }).catch(() => {});
  /** 마차: 길을 따라 가는 방향으로 옆(왼쪽이면 뒤집기)·앞(아래로)·뒤(위로) 그림. (fx, fy)는 버퍼 좌표(예전 단위)의 발치 */
  function drawWagon(b, kind, fx, fy, dx, dy) {
    if (!TW.meta) return false;
    const side = Math.abs(dx) >= Math.abs(dy) * 0.8, name = `${kind}_${side ? "side" : dy > 0 ? "front" : "back"}`, m = TW.meta[name], im = TW.img[name];
    if (!m || !im) return false;
    const w = m.w / RES, h = m.h / RES;
    b.fillStyle = C.shadow; b.beginPath(); b.ellipse(fx, fy, w * 0.45, 3, 0, 0, Math.PI * 2); b.fill();
    if (side && dx < 0) { b.save(); b.translate(fx, 0); b.scale(-1, 1); b.drawImage(im, -w / 2, fy + 2 - h, w, h); b.restore(); }
    else b.drawImage(im, fx - w / 2, fy + 2 - h, w, h);
    return true;
  }
  const HIB = new Map();
  function buildingCanvas(s) {   // 재질 그림을 다 불러왔으면 두 배 해상도 그림, 아니면 예전 그림
    if (!texReady() || !s.mat) return null;
    let c = HIB.get(s); if (!c) { c = hiBuilding(s.buf, s.mat); HIB.set(s, c); }
    return c;
  }
  // 인물: 종족·직업 정의 → 조각 조합
  const HAT16 = { straw: "straw", chef: "chef", cap: "cap", helmet: "helmet", bandana: "bandana", witch: "wizard", hood: "hood", veil: "crown", circlet: "crown" };
  const PROP16 = { herder: "staff", mage: "staff", blacksmith: "hammer", builder: "hammer", guard: "sword", mercenary: "sword", adventurer: "sword", alchemist: "staff", priest: "book", doctor: "book", baker: "basket", cook: "basket" };
  /** 플레이어가 손에 든 것: 지금 고른 도구 (맨손이면 아무것도 들지 않는다) */
  const HELD16 = (id) => { const it = (G.ITEMS || {})[id] || {}; if (!id || id === "hand" || id === "skill") return "none"; if (ART && ART.personFrame32 && /hoe/.test(id)) return "hoe"; if (ART && ART.personFrame32 && /axe/.test(id)) return "axe"; if (ART && ART.personFrame32 && /rod|fishing/.test(id)) return "rod"; if (/sword|dagger|spear|blade/.test(id) || it.weapon) return "sword"; if (/axe|hoe|hammer|pick/.test(id)) return "hammer"; if (/staff|wand/.test(id)) return "staff"; if (/book|scroll/.test(id)) return "book"; if (/basket/.test(id)) return "basket"; return "none"; };
  const STYLE16 = { short: "short", long: "long", pony: "long", bun: "bun", spiky: "short", bob: "short", curly: "short" };
  function look16(n, L) {
    const job = A.JOBS[n.job] || {}, jl = job.look || {}, hat = L.hat ? HAT16[L.hat] || (A.wardrobeItem("hat", L.hat) || {}).art16 || null : null;
    const robe = ["witch", "hood", "veil"].includes(jl.hat);   // 로브는 직업으로 (모자는 사람마다 달라서)
    return {
      skin: ramp3(L.skin), hair: [shade(L.hair, -0.38), L.hair, shade(L.hair, 0.22)], hairStyle: STYLE16[L.style] || (A.wardrobeItem("style", L.style) || {}).art16 || "short", eye: L.eye,
      shirt: ramp3(L.cloth), pants: ramp3(L.pants), top: L.top || (robe ? "robe" : (hash(noOf(n), 5, 9) < 0.5 ? "shirt" : "tunic")),
      over: L.over !== undefined ? L.over : L.apron ? "apron" : null, apron: L.over === "apron" && L.overC ? ramp3(L.overC) : L.apron ? ramp3(L.apron) : null,
      bottom: L.bottom || (!robe && !L.kid && hash(noOf(n), 6, 9) < 0.3 ? "skirt" : "pants"),
      hat, hatPal: hat && ["cap", "bandana", "wizard", "hood", "beanie"].includes(hat) ? ramp3(L.hatC || L.cloth) : null,
      prop: L.kid ? null : L.held !== undefined ? (L.held === "none" ? null : L.held) : jl.prop || PROP16[n.job] || (job.fighter ? "sword" : null),
      ears: L.ears, horns: L.horns ? (typeof L.horns === "string" && !L.horns.startsWith("#") ? L.horns : L.hornShape || "long") : null, hornColor: L.hornColor || (typeof L.horns === "string" && L.horns.startsWith("#") ? L.horns : null),
      tail: L.tail ? (typeof L.tail === "string" ? L.tail : "thin") : null, beard: !!L.beard, marks: L.marks || null, markColor: L.markColor || null,
    };
  }
  const INK16 = ART ? ART.INK : "#26180f";
  /* 가구 색을 새 톤으로 (모양은 그대로) */
  const FMAP = ART ? {
    "#26180f": ART.INK, "#8a5a32": ART.RAMP.wood[3], "#a8743f": ART.RAMP.wood[4], "#b07a44": ART.RAMP.wood[4], "#d29a5c": ART.RAMP.wood[6], "#7a5230": ART.RAMP.wood[2],
    "#5a3a20": ART.RAMP.wood[1], "#9a6a3a": ART.RAMP.wood[4], "#b88050": ART.RAMP.wood[5], "#c99a62": ART.RAMP.wood[6], "#6a4428": ART.RAMP.wood[2], "#b88a50": ART.RAMP.wood[5],
    "#d0a868": ART.RAMP.wood[6], "#8a6030": ART.RAMP.wood[2], "#f4efe4": "#e8dcc6", "#c04a4a": "#a85a4a", "#d86a6a": "#c27660", "#e8c04a": "#d6bc66",
    "#6a6a72": ART.RAMP.stone[3], "#8a8a92": ART.RAMP.stone[5], "#4a4a52": ART.RAMP.stone[2], "#3a3a42": ART.RAMP.stone[1], "#7a7a82": ART.RAMP.stone[4], "#9aa0a8": ART.RAMP.stone[5],
    "#8a6a3a": ART.RAMP.wood[3], "#ece4d2": "#e2d6c0", "#e9d36a": "#d6bc66", "#f2e2b8": "#e8dcc0", "#2a2a3a": "#38404e", "#4f8a4a": ART.RAMP.leaf[3], "#6fae5a": ART.RAMP.leaf[5],
    "#e8c45a": "#d6bc66", "#c46a3a": "#a8643c", "#e08a5a": "#c27c54", "#3a8a3a": ART.RAMP.leaf[3], "#4fae4a": ART.RAMP.leaf[5], "#e57ab0": "#c48aa8", "#c9a24a": "#b8964a", "#a8823a": "#94763a",
  } : {};
  /* 32×48 인물: look16과 같고, 머리 모양은 일곱 가지를 그대로, 모자는 직업 정의 이름 그대로(witch→wizard, veil→crown), 농부는 괭이 */
  const HAT32 = { witch: "wizard" };
  /* 직업 안에서도 사람마다: 들고 다니는 것 후보 (null은 맨손). 덧옷은 앞치마 없는 직업에서 가끔 조끼, 밭일·목공은 멜빵 */
  const PROP_CHOICES = { farmer: ["hoe", "hoe", "pitchfork", "basket", "bucket", null], blacksmith: ["hammer", "hammer", "axe", null], builder: ["hammer", "axe", "hammer", null],
    guard: ["sword", "spear", "sword", "spear"], mercenary: ["sword", "spear", "axe"], adventurer: ["sword", "spear", "staff", "lantern", null], alchemist: ["staff", "potion", "book", null],
    priest: ["book", "lantern", "staff"], doctor: ["book", "potion", null], baker: ["basket", "ladle", null], cook: ["ladle", "basket", "bucket", null], mage: ["staff", "staff", "book", "wand"],
    merchant: ["basket", "book", "lantern", null, null], courier: ["lantern", null, null], beekeeper: ["bucket", "lantern", null], herder: ["staff", "staff", "bucket", null], hand: ["broom", "bucket", "basket", "axe", null] };
  const HAT_COLORS = ["#4a5a8a", "#7a3a3a", "#5a6a3a", "#6a5040", "#3a3a3a", "#8a7a5a", "#5a3a6a", "#3a6a6a", "#a06a3a"];
  function look32(n, L) {
    const l = look16(n, L);
    const held = L.held !== undefined ? L.held : null;
    // 얼굴: 나이(사는 햇수 가운데 얼마나 살았나)로 주름, 사람마다 고정된 눈 모양·눈썹·속눈썹. 비늘 무늬가 있는 종족은 세로 동공
    const fr = A.lifeFrac ? A.lifeFrac(n) : 0.3, band = L.kid || fr < 0.4 ? "y" : fr < 0.7 ? "m" : "o";
    const no = noOf(n), pick = (arr, k) => arr[Math.floor(hash(no + k, 13, 7) * arr.length) % arr.length];
    // 수인: 사람마다 동물 종류(귀·꼬리 모양)가 다르다. 고양이는 세로 동공
    const beast = L.ears === "animal" ? L.beastPick || pick(["cat", "cat", "fox", "dog", "wolf", "rabbit", "bear"], 21) : null;
    const eyeShape = L.eyeShape || (L.marks === "scales" || beast === "cat" ? "slit" : pick(["round", "round", "doll", "calm", "sharp", "gentle", "dot", "wide"], 1));
    const brow = L.brow || pick(["flat", "flat", "thin", "stern", "worry", "thick"], 2);
    const props = PROP_CHOICES[n.job], prop = L.held !== undefined ? l.prop : L.kid ? null : props ? pick(props, 4) : l.prop;
    const dye = (k) => (L.natC && hash(no + k, 19, 5) < 0.45 ? L.natC : pick(HAT_COLORS, k)), dip = L.live || ((c) => c);
    const vestC = L.overC || dip(dye(6)), over = L.over !== undefined ? L.over : l.over || (L.kid ? null : hash(no + 5, 17, 3) < (L.dress === 2 ? 0.55 : L.dress === 0 ? 0.08 : 0.18) ? "vest" : ["farmer", "builder"].includes(n.job) && hash(no + 6, 17, 3) < 0.35 ? "overalls" : null);
    return { ...l, hairStyle32: L.style || "short", hat32: L.hat ? HAT32[L.hat] || L.hat : null, hatPal: ramp3(L.hatC || dip(dye(5))), blush: L.blush, age: band, eyeShape, brow, lash: L.lash !== undefined ? L.lash : hash(no + 3, 11, 5) < 0.45,
      beardPart: L.beardPick || (band === "y" ? "beard_short" : "beard"), over, vest: over === "vest" ? ramp3(vestC) : null, overPal: over === "overalls" && L.overC ? ramp3(L.overC) : null,
      topD: L.topD || null, overD: L.overD || null, bottomD: L.bottomD || null,
      prop: L.workProp !== undefined ? L.workProp : held === "hoe" ? "hoe" : prop, pot: !!L.pot, castCol: L.castCol || null, slashCol: L.slashCol || null, beast };
  }
  const PCACHE32 = new Map(), LAMPC = new Map();
  // 일하는 몸짓: 직업과 그 사람이 든 것으로 고른다. [자세, 이때 쥘 것, 냄비]. 자세 컷은 mannequin32.js의 work(옆모습)
  const WORK_MOTION = (job, pr) => {
    switch (job) {
      case "farmer": return pr === "hoe" || pr === "pitchfork" ? ["till", pr] : ["crouch", null];
      case "blacksmith": return ["ham", pr === "axe" ? "axe" : "hammer"];
      case "builder": return ["ham", pr === "axe" ? "axe" : "hammer"];
      case "cook": case "baker": return ["stir", "ladle", true];
      case "hand": return pr === "axe" ? ["ham", "axe"] : pr === "bucket" || pr === "basket" ? ["crouch", null] : ["sweep", "broom"];
      case "merchant": case "courier": return pr === "book" ? ["read", "book"] : ["wave", null];
      case "priest": return pr === "book" ? ["read", "book"] : ["pray", null];
      case "doctor": return ["read", "book"];
      case "alchemist": return pr === "staff" ? ["raise", "staff"] : ["stir", "ladle", true];
      case "mage": return pr === "book" ? ["read", "book"] : ["raise", "staff"];
      case "beekeeper": return ["crouch", null];
      case "mercenary": return ["wave", null];            // 주점에서 이야기하며 손짓
      case "adventurer": return ["read", "scroll"];       // 길드에서 의뢰서를 읽는다
      default: return null;
    }
  };
  // 자세마다 [컷, 머무는 초] 차례. 0은 서 있는 컷 (손짓·기도는 사이사이 쉰다)
  // 일하는 몸짓: 두 자세 사이에 사이 컷(…2)이나 서기(0)를 넣어 두 장이 깜빡이지 않고 이어지게 (내려치기는 빠르게, 들어 올리기는 천천히)
  const WORK_SEQ = { till: [["till0", 0.45], ["till2", 0.1], ["till1", 0.45], ["till2", 0.2]], ham: [["ham0", 0.28], ["ham2", 0.07], ["ham1", 0.25], ["ham2", 0.12]],
    stir: [["stir0", 0.35], ["stir2", 0.3], ["stir1", 0.35], ["stir2", 0.3]], sweep: [["sweep0", 0.35], ["sweep2", 0.2], ["sweep1", 0.35], ["sweep2", 0.2]],
    raise: [["raise0", 2], ["raise2", 0.35], ["raise1", 1.1], ["raise2", 0.35]], crouch: [[0, 1.1], ["crouch1", 0.14], ["crouch0", 1.3], ["crouch1", 0.14]],   // 줍기: 서기 → 반숙임(crouch1) → 쪼그려 줍기(crouch0) → 반숙임
    pray: [[0, 1.4], ["pray0", 2.6], ["pray1", 2.4], ["pray0", 0.8]], read: [["read0", 3], ["read2", 0.3], ["read1", 0.7], ["read2", 0.3]],
    knock: [["ham0", 0.1], ["ham1", 0.14], ["ham0", 0.1], ["ham1", 0.14], ["ham0", 0.1], ["ham1", 0.32]],   /* 문 두드리기: 세 번 */
    yay: [["raise2", 0.12], ["raise1", 0.26], ["raise2", 0.1], ["raise1", 0.42]], slump: [["crouch1", 0.9]],   /* 마친 일의 랭크를 보고: 두 팔 번쩍 · 어깨가 처진다 */
    wave: [["wave0", 1.8], [0, 2.2], ["wave1", 1.1], [0, 2.6]] };
  const WORK_LEN = Object.fromEntries(Object.entries(WORK_SEQ).map(([k, v]) => [k, v.reduce((a, q) => a + q[1], 0)]));
  const workFrame = (m, t) => { const seq = WORK_SEQ[m]; let x = t % WORK_LEN[m]; for (const [f, d] of seq) { if (x < d) return f; x -= d; } return seq[0][0]; };
  const WALK8 = ["w0", "w1", "w2", "w3", "w4", "w5", "w6", "w7"];   /* 디딤 · 눌림 · 지남 · 올라섬, 그리고 반대 발로 한 번 더 */
  const RUN8 = ["r0", "r1", "r2", "r3", "r4", "r5", "r6", "r7"];   /* 디딤 · 눌림 · 밀기 · 뜸, 그리고 반대 발 */
  const TORCHED = ["temple", "tower"], GLOWS = { tavern: [-0.95, 0.95], guild: [-0.6, 0.6], market: [-0.95, 0.95], inn: [-0.95, 0.95], forge: [-0.6, 2.15] };   /* 밤: 문 양옆 횃불 / 그림에 등 · 화덕이 있는 건물은 그 자리의 빛만 (문에서 칸) */
  const MQ32W = () => { const R = typeof window !== "undefined" ? window : globalThis; return R.MQ32 && R.MQ32.work; };
  function person32(n, L, dir, frame) {
    const key = L.key + "|" + dir + frame;
    let c = PCACHE32.get(key);
    if (!c) { c = toCanvas(ART.personFrame32(look32(n, L), dir, frame)); PCACHE32.set(key, c); if (PCACHE32.size > 3000) PCACHE32.delete(PCACHE32.keys().next().value); }
    return c;
  }
  const PCACHE = new Map();
  function person16(n, L, dir, frame) {
    const key = L.key + "|" + dir + frame;
    let c = PCACHE.get(key);
    if (!c) { c = toCanvas(ART.personFrame(look16(n, L), dir, frame)); PCACHE.set(key, c); if (PCACHE.size > 3000) PCACHE.delete(PCACHE.keys().next().value); }
    return c;
  }
  const spriteCache = new Map();
  /** 걷는 인물 한 장. 16×28, 발끝이 (8, 27) */
  function personSprite(L, dir, frame) {
    const key = L.key + dir + frame;
    let c = spriteCache.get(key);
    if (c) return c;
    const view = dir === "down" ? "down" : dir === "up" ? "up" : "side", flip = dir === "left";
    c = pixelCanvas(20, 30, (R) => {
      const X = 4, sh = L.short ? 2 : 0;              // 키 작은 종족은 다리·몸이 짧다
      const footY = 28, legH = 4 - (L.short ? 1 : 0), bodyY = footY - legH - 7 + (L.short ? 1 : 0), headY = bodyY - 11 + 1;
      const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      // 꼬리
      if (L.tail && view !== "up") R(flip ? X + 12 : X - 2, bodyY + 3, 3, 2, L.hair); else if (L.tail) R(X + 5, bodyY + 4, 2, 4, L.hair);
      // 다리
      if (view === "side") { R(X + 4 + step, footY - legH, 3, legH, L.pants); R(X + 5 - step, footY - legH, 3, legH, shade(L.pants, -0.2)); R(X + 4 + step, footY - 1, 4, 1, "#3a2a20"); }
      else { R(X + 3, footY - legH - (step > 0 ? 1 : 0), 3, legH, L.pants); R(X + 7, footY - legH - (step < 0 ? 1 : 0), 3, legH, L.pants); R(X + 3, footY - 1 - (step > 0 ? 1 : 0), 3, 1, "#3a2a20"); R(X + 7, footY - 1 - (step < 0 ? 1 : 0), 3, 1, "#3a2a20"); }
      // 몸
      R(X + 2, bodyY, 9, 7, L.cloth); R(X + 9, bodyY, 2, 7, L.cloth2); R(X + 2, bodyY + 5, 9, 1, L.trim);
      if (L.apron && view !== "up") R(X + 3, bodyY + 1, 7, 6, L.apron);
      if (view === "down") { R(X + 5, bodyY, 3, 1, L.skin); }
      // 팔
      const arm = frame ? step : 0;
      if (view === "side") { R(X + 5 - arm, bodyY + 1, 3, 4, L.cloth2); R(X + 5 - arm, bodyY + 5, 3, 1, L.skin); }
      else { R(X, bodyY + 1 + arm, 2, 5, L.cloth2); R(X + 11, bodyY + 1 - arm, 2, 5, L.cloth2); R(X, bodyY + 5 + arm, 2, 1, L.skin); R(X + 11, bodyY + 5 - arm, 2, 1, L.skin); }
      // 머리
      paintHead(R, L, X + 1 - (view === "side" ? (flip ? -1 : 0) : 0), headY + sh * 0, 1, view, flip);
      if (L.hat) paintHat(R, L, X + 1, headY, 1, view, flip);
    });
    spriteCache.set(key, c);
    return c;
  }
  /** 032 생각 거품 A: 둥근 흰 거품(B 톤 white, INK 테, 빛은 왼쪽 위) 안에 상대 얼굴을 원래 도트 크기로, 생각 점 둘 */
  const bubbleCache = new Map();
  function thoughtBubble(z) {
    const L = lookOf(z, z.controller === "player");
    let c = bubbleCache.get(L.key); if (c) return c;
    const Wd = 34, Ht = 34, RW = ["#b0b4b8", "#dcdcd6", "#f0eee6"], INK = "#2a2226";
    c = document.createElement("canvas"); c.width = Wd; c.height = Ht;
    const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
    const blob = (cx, cy, rx, ry) => (i, j) => ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1;
    const paint = (inside) => { for (let j = 0; j < Ht; j++) for (let i = 0; i < Wd; i++) { if (!inside(i, j)) continue;
      const edge = !inside(i + 1, j) || !inside(i - 1, j) || !inside(i, j + 1) || !inside(i, j - 1);
      x.fillStyle = edge ? INK : !inside(i + 2, j + 2) ? RW[0] : !inside(i - 2, j - 2) ? RW[2] : RW[1]; x.fillRect(i, j, 1, 1); } };
    paint(blob(16.5, 12, 16, 12)); paint(blob(9, 27, 2.6, 2.6)); paint(blob(5, 31, 1.6, 1.6));
    const face = portrait(z, z.controller === "player");   // 56×56 = 머리 28×28의 두 배: 반으로 그리면 원래 도트
    x.save(); x.beginPath(); x.ellipse(16.5, 12, 12.5, 8.8, 0, 0, Math.PI * 2); x.clip(); x.drawImage(face, 0, 0, 56, 56, 3, -6, 28, 28); x.restore();
    bubbleCache.set(L.key, c); return c;
  }
  const portraitCache = new Map();
  /** 대화창·수첩용 초상화 (40×40 픽셀) */
  function portrait(n, isPlayer) {
    const L = lookOf(n, isPlayer);
    let c = portraitCache.get(L.key);
    if (c) return c;
    if (ART) { // 새 도트: 정면 그림에서 머리와 어깨를 잘라 두 배로
      const src32 = ART.personFrame32 ? person32(n, L, "down", 0) : null, src = src32 || person16(n, L, "down", 0);
      c = document.createElement("canvas"); c.width = src32 ? 56 : 40; c.height = src32 ? 56 : 40;
      const x = c.getContext("2d"); x.imageSmoothingEnabled = false; if (src32) { const ox = (src.width - 40) / 2, oy = src.height - 56; x.drawImage(src, 6 + ox, oy, 28, 28, 0, 0, 56, 56); } else x.drawImage(src, 0, 7, 20, 20, 0, 0, 40, 40); // 32×48: 모자 끝부터 어깨까지(머리 x 13~26)를 두 배로, 칸이 고르게
      portraitCache.set(L.key, c);
      return c;
    }
    c = pixelCanvas(40, 40, (R) => {
      const S = 2, ox = 8, oy = 9 - (L.hat === "chef" || L.hat === "witch" ? -3 : 0);
      // 어깨
      R(5, 34, 30, 6, L.cloth); R(27, 34, 8, 6, L.cloth2); R(5, 37, 30, 1, L.trim);
      if (L.apron) R(11, 35, 18, 5, L.apron);
      R(16, 33, 8, 3, shade(L.skin, -0.12));
      if (L.tail) R(31, 30, 4, 6, L.hair);
      paintHead(R, L, ox, oy, S, "down", false);
      if (L.hat) paintHat(R, L, ox, oy, S, "down", false);
    });
    portraitCache.set(L.key, c);
    return c;
  }

  class View {
    constructor(canvas, opts) {
      this.c = canvas; this.ctx = canvas.getContext("2d");
      this.buf = document.createElement("canvas"); this.b = this.buf.getContext("2d");
      this.opts = opts; this.cam = { x: 76, y: 62 }; this.t = 0; this.hover = null; this.swing = 0; this.swingMax = 0.28; this.castT = 0; this.castCol = "#a87ce8"; this.lastHDir = "right"; this.hurt = 0;
      this.flakes = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), s: 0.4 + hash(i, 3) * 0.8 }));
      this.ents = [];
      this.bind();
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
    }
    resize() {
      const r = this.c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      this.cw = Math.max(200, r.width); this.ch = Math.max(200, r.height); this.dpr = dpr;
      this.c.width = Math.round(this.cw * dpr); this.c.height = Math.round(this.ch * dpr);
      this.px = this.zoomPx || (this.cw < 600 || this.ch < 500 ? 2 : (dpr * 3) % RES === 0 ? 3 : 4);   /* 가로 휴대폰(높이 500 아래)은 2: 3이면 세상이 너무 크게 보인다 */ // 새 그림이 고르게 보이도록: 버퍼 한 칸이 화면 정수 픽셀이 되게
      this.bw = Math.ceil(this.cw / this.px); this.bh = Math.ceil(this.ch / this.px);
      this.buf.width = this.bw * RES; this.buf.height = this.bh * RES;
    }
    zoom(d) { this.zoomPx = Math.max(2, Math.min(6, (this.zoomPx || this.px) + d)); this.resize(); }
    /** 세계 → 버퍼 좌표(예전 16px 단위). 카메라와 물체를 각각 반올림하면 카메라가 움직이는 동안 땅·건물·사람이 서로 1픽셀씩 어긋나 떨린다:
     *  카메라를 실제 버퍼 픽셀(1/RES)에 한 번 맞추고(camQ), 물체도 같은 격자에 맞춘 뒤 뺀다 → 세계에 붙은 것끼리는 늘 같은 간격 */
    toBuf(x, y) {
      const qx = this.camQx ?? Math.round(this.cam.x * TS * RES), qy = this.camQy ?? Math.round(this.cam.y * TS * RES);
      return [(Math.round(x * TS * RES) - qx) / RES + Math.floor(this.bw / 2), (Math.round(y * TS * RES) - qy) / RES + Math.floor(this.bh / 2)];
    }
    toWorld(sx, sy) { const qx = this.camQx ?? this.cam.x * TS * RES, qy = this.camQy ?? this.cam.y * TS * RES; return [(sx / this.px - Math.floor(this.bw / 2)) / TS + qx / (TS * RES), (sy / this.px - Math.floor(this.bh / 2)) / TS + qy / (TS * RES)]; }
    bind() {
      let drag = null;
      this.c.addEventListener("pointerdown", (e) => {
        drag = { x: e.clientX, y: e.clientY, cam: { ...this.cam }, moved: false, btn: e.button }; this.c.setPointerCapture(e.pointerId);
        if (e.pointerType === "mouse" && this.opts.fast && this.opts.fast()) {   /* 마우스 조작: 누르는 순간 한다 (떼기 전에 마우스가 움직여도 놓치지 않게) */
          drag.done = true; const r = this.c.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [wx, wy] = this.toWorld(sx, sy);
          this.opts.onClick({ wx, wy, tx: Math.floor(wx), ty: Math.floor(wy), hit: this.pick(sx, sy), right: e.button === 2 });
        }
      });
      this.c.addEventListener("pointermove", (e) => {
        const r = this.c.getBoundingClientRect();
        this.mouse = [e.clientX - r.left, e.clientY - r.top];
        this.hover = this.pick(...this.mouse);
        if (!drag) return;
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > (e.pointerType === "mouse" ? 8 : 16)) drag.moved = true;   /* 손가락은 누르는 동안에도 조금 미끄러진다 */
        if (drag.moved && !this.opts.hasPlayer()) { this.cam.x = drag.cam.x - (e.clientX - drag.x) / this.px / TS; this.cam.y = drag.cam.y - (e.clientY - drag.y) / this.px / TS; }
      });
      this.c.addEventListener("pointerup", (e) => {
        const d = drag; drag = null;
        if (d && (d.moved || d.done)) return;
        const r = this.c.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
        const [wx, wy] = this.toWorld(sx, sy);
        this.opts.onClick({ wx, wy, tx: Math.floor(wx), ty: Math.floor(wy), hit: this.pick(sx, sy), right: d && d.btn === 2 });
      });
      this.c.addEventListener("contextmenu", (e) => e.preventDefault());
      this.c.addEventListener("pointerleave", () => { this.hover = null; this.mouse = null; });
      this.c.addEventListener("wheel", (e) => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    }
    pick(sx, sy) {
      const bx = sx / this.px, by = sy / this.px;
      /* 그림보다 조금 넉넉하게 잡고, 겹치면 몸 가운데가 가장 가까운 것 (마우스로 누르기 쉽게) */
      let best = null, bd = 1e9;
      for (const s of this.ents) { const tall = s.animal ? 14 : 27; if (bx < s.x - 11 || bx > s.x + 11 || by < s.y - tall - 5 || by > s.y + 6) continue; const d = Math.hypot(bx - s.x, by - (s.y - tall / 2)); if (d < bd) { bd = d; best = s; } }
      if (best) return best;
      const [wx, wy] = this.toWorld(sx, sy);
      const bi = G.MAP.inb(Math.floor(wx), Math.floor(wy)) ? G.MAP.solid[G.MAP.I(Math.floor(wx), Math.floor(wy))] : -1;
      if (bi >= 0) return { building: MAP.buildings[bi] };
      const roof = MAP.buildings.find((q) => wx >= q.x && wx < q.x + q.w && wy >= q.y - 1.2 && wy < q.y);   /* 지붕 위쪽을 눌러도 그 건물 */
      return roof ? { building: roof } : null;
    }

    // ================================================================ 그리기
    draw(w, state) {
      const b = this.b, W = this.bw, H = this.bh, pal = SEASON[w.season];
      b.setTransform(RES, 0, 0, RES, 0, 0); // 예전 그림은 16px 단위로 그린다
      this.t += state.dt; this.w = w;
      this.fires = []; this.lamps = [];
      { const D = root.FXDEBUG; SUN = sunOf(D && D.h !== undefined ? D.h : 6 + w.clock / 60, D && D.wk !== undefined ? D.wk : w.weather && w.weather.kind); }   // 이 프레임의 해
      if (this.pickT > 0) this.pickT -= state.dt;
      if (this.castT > 0) this.castT -= state.dt;
      if (this.actT > 0) this.actT -= state.dt;
      if (w.ppos && state.follow && !this.peek) { const tg = (G.fightCam && G.fightCam(w)) || (root.Play && root.Play.cam(w)) || w.ppos, k = Math.min(1, state.dt * (tg === w.ppos ? 8 : 4)); this.cam.x += (tg.x - this.cam.x) * k; this.cam.y += (tg.y - 0.3 + (state.lift || 0) * H / TS - this.cam.y) * k; }   /* 싸움 중엔 나와 적 사이 */
      const halfW = W / 2 / TS, halfH = H / 2 / TS;
      this.cam.x = Math.max(halfW, Math.min(MW - halfW, this.cam.x));
      this.cam.y = Math.max(halfH, Math.min(MH - halfH, this.cam.y));
      if (G.tickFx) G.tickFx(state.dt, !!G.fight);
      const amp = (G.shake || 0) * (G.shakeScale ?? 1);   // trauma² × 설정의 흔들림 세기 (0이면 끔)
      const shkX = amp > 0 ? Math.round(Math.sin(this.t * 95) * 12 * amp * RES) : 0;
      const shkY = amp > 0 ? Math.round(Math.cos(this.t * 113) * 9 * amp * RES) : 0;
      this.camQx = Math.round(this.cam.x * TS * RES) + shkX; this.camQy = Math.round(this.cam.y * TS * RES) + shkY;   // 이 프레임의 카메라 (실제 버퍼 픽셀 격자)
      b.imageSmoothingEnabled = false;
      b.fillStyle = C.deep; b.fillRect(0, 0, W, H);
      const x0 = Math.max(0, Math.floor(this.cam.x - halfW) - 1), x1 = Math.min(MW - 1, Math.ceil(this.cam.x + halfW) + 1);
      const y0 = Math.max(0, Math.floor(this.cam.y - halfH) - 1), y1 = Math.min(MH - 1, Math.ceil(this.cam.y + halfH) + 3);
      const e = G.ext(w);
      if (ART) this.groundChunks(b, w, x0, x1, y0, y1, e);
      else for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.ground(b, w, x, y, pal, e);
      if (ART) this.burnt(b, w, x0, x1, y0, y1);
      const PY = root.Play; this.tags = []; if (PY) PY.drawWater(this, b);   /* 물속 그림자 · 물결 (play.js) */
      const HW = state.showPlayer && w.ppos && G.handNow(w); if (HW && HW.ground) HW.ground(this, b, w, G.ext(w).ws);   /* 손으로 하는 일: 땅 위 표시 (handwork.js) */
      // 깊이순으로 세울 것들
      const items = [], room = state.showPlayer ? G.insideBuilding(w) : null; if (state.showPlayer && w.ppos) for (const q of G.handItems(this, b, w)) items.push(q);
      const hid = state.showPlayer && w.ppos && !room;   /* 나를 가리는 나무는 비쳐 보인다 */
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const o = G.objAt(w, x, y);
        if (PY && MAP.obj[MAP.I(x, y)] === O.MOUND && PY.dugAt(w, MAP.I(x, y))) items.push({ d: y + 0.3, f: () => PY.drawFind(this, b, w, MAP.I(x, y), false) });   /* 파는 중이거나 파고 난 흙더미 */
        else if (o && !(room && o !== O.FENCE && x >= room.x - 1 && x <= room.x + room.w && y >= room.y - 1 && y <= room.y + room.h - 1)) { const veil = (room && o !== O.FENCE && x >= room.x - 1 && x <= room.x + room.w && y >= room.y + room.h && y <= room.y + room.h + 2) || hid && (o === O.OAK || o === O.PINE || o === O.APPLE) && y + 0.9 > w.ppos.y && y - w.ppos.y < 2.2 && Math.abs(x + 0.5 - w.ppos.x) < 1.4; items.push({ d: y + 0.9, f: veil ? () => { b.globalAlpha = 0.4; this.object(b, w, x, y, o, pal); b.globalAlpha = 1; } : () => this.object(b, w, x, y, o, pal) }); }   /* 방 안에서는 그 건물 곁 살림을 그리지 않는다 (벽에 겹친다) */
      }
      for (const s of MAP.sites || []) if (s.x > x0 - 12 && s.x < x1 + 12 && s.y > y0 - 8 && s.y < y1 + 12) for (const q of s.parts) items.push({ d: q.y + 0.9, f: () => this.relic(b, q) });   /* 옛 유적의 기둥 · 담 · 석상 */
      if (PY) for (const s of MAP.slabs || []) if (s.x > x0 - 4 && s.x < x1 + 3 && s.y > y0 - 2 && s.y < y1 + 3) items.push({ d: s.y + 0.3, f: () => PY.drawFind(this, b, w, s.i, true) });
      // 공동 밭: 마을 농부들이 일한 만큼 이랑이 심기고 자라고 거둬진다 (내가 일군 칸은 내 작물)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (RGT(x, y) !== G.T.FIELD || e.farm[x + "," + y]) continue;
        const tid = G.townAt(x, y), tw = tid && w.towns[tid], fd = tw && tw.field; if (!fd) continue;
        const [cx0, cy0] = G.TOWN_POS[tid], i = (y - cy0 - 11) * 9 + (x - cx0 + 4);
        if (i < 0) continue;
        if (i < Math.floor(fd.harvested)) items.push({ d: y + 0.6, f: () => this.stubble(b, x, y) });
        else if (i < Math.floor(fd.planted)) items.push({ d: y + 0.7, f: () => this.crop(b, w, x, y, { crop: { type: fd.crop, g: fd.growth, town: true } }) });
      }
      for (const [key, f] of Object.entries(e.farm)) {
        if (!f.crop) continue;
        const [fx, fy] = key.split(",").map(Number);
        if (fx < x0 || fx > x1 || fy < y0 || fy > y1) continue;
        items.push({ d: fy + 0.7, f: () => this.crop(b, w, fx, fy, f) });
        if (f.weed) items.push({ d: fy + 0.75, f: () => this.weed(b, fx, fy) });
      }
      const inBd = room;
      for (const bd of MAP.buildings) if (bd.x + bd.w >= x0 && bd.x <= x1 && bd.y + bd.h >= y0 && bd.y - 2 <= y1) {
        if (bd === inBd) { // 안에 들어온 건물: 지붕을 걷고 속을 보여 준다
          items.push({ d: -1e9, f: () => this.interior(b, w, bd) });
          items.push({ d: bd.y + 0.02, f: () => this.interior(b, w, bd, true) });
          for (const f of G.furnitureIn(w, bd)) items.push({ d: f.block ? bd.y + f.ry + 0.8 : f.type === "stairs_up" ? bd.y + 0.03 : -1e8, f: () => this.furniture(b, bd.x + f.rx + (f.ox || 0) + (PY ? PY.shift(bd, f) : 0), bd.y + f.ry, f.type) });
          items.push({ d: bd.y + bd.h + 0.01, f: () => this.frontWall(b, bd, w) });
        } else items.push({ d: bd.y + bd.h - 0.05, f: () => this.building(b, w, bd) });
      }
      for (const s of G.buildSites()) {   /* 공사 터: 솟는 것 · 자재 더미 · 날라 둔 토막 */
        if (s.at[0] < x0 - 8 || s.at[0] > x1 + 8 || s.at[1] < y0 - 8 || s.at[1] > y1 + 8) continue;
        items.push({ d: s.lot ? s.lot.y + s.lot.h - 0.05 : s.at[1] + 0.9, f: () => this.siteWork(b, w, s) });
        if (PY && s.pile) items.push({ d: s.pile[1] + 0.9, f: () => PY.drawPile(this, b, w, s) }); if (PY && s.stand.length) items.push({ d: s.stand[s.stand.length - 1][1] + 0.65, f: () => PY.drawHeap(this, b, w, s) });
      }
      this.ents = [];
      const marks = state.marks || new Set();
      for (const { n, k } of G.visibleNPCs(w)) {
        if (k.x < x0 - 1 || k.x > x1 + 1 || k.y < y0 - 1 || k.y > y1 + 2) continue;
        const [sx, sy] = this.toBuf(k.x, k.y);
        const ent = { x: sx, y: sy, npc: n.id, n, k, mark: marks.has(n.id) };
        this.ents.push(ent);
        const tr = n.trip && (w.trips || []).find((x) => x.id === n.trip);
        if (tr && tr.kind !== "walk" && TW.meta) {   // 마차로 가는 길: 마부 자리에 마차를 그리고, 탄 사람은 마차 안이라 따로 그리지 않는다
          if (n.id === tr.by) { const pt = A.tripPoint(w, tr) || [0, 0, 1, 0]; items.push({ d: k.y, f: () => { if (!drawWagon(b, tr.kind === "people" ? "coach" : "cart", sx, sy, pt[2], pt[3])) this.person(b, n, sx, sy, k.dir, true, false); } }); }
          continue;
        }
        const mv = k.rx !== undefined && Math.hypot(k.x - k.rx, k.y - k.ry) > 0.0005 || (k.rx === undefined && !!(k.path && k.path.length)); k.rx = k.x; k.ry = k.y; // 실제로 움직였을 때만 걷는 그림 (멈춘 동안 제자리걸음 하지 않게)
        if (n.at_war && n.ill && !mv) { items.push({ d: k.y, f: () => this.sickbed(b, n, sx, sy) }); continue; }
        if (n.away && n.away.why === "refuge" && !mv && !k.inside && A.isAdult(n)) { const im = realmImg("bundle"); if (im) items.push({ d: k.y - 0.05, f: () => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 15, sy, 8, 2, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, sx + 15, sy + 1); } }); }   /* 피난 온 사람 곁의 짐수레 */
        const sit = PY && !mv && PY.posed(w, n, k); if (sit) { const [ax, ay] = this.toBuf(k.x + sit.ox, k.y + sit.oy); items.push({ d: k.y + sit.oy, f: () => this.person(b, n, ax, ay, sit.dir, false, false, sit) }); continue; }   /* 마주 앉은 사람 · 걸상에 앉은 손님 */
        const seat = PY && !mv && PY.seated(w, n, k); if (seat) { const ax = seat.F.kind === "arm" && seat.i < 2 ? (k.dir === "left" ? -7 : k.dir === "right" ? 7 : 0) : 0; items.push({ d: k.y, f: () => { this.person(b, n, sx + ax, sy, k.dir, false, false, { pose: (seat.F.kind === "bow" || seat.F.kind === "arm") && seat.i < 2 && (k.dir === "left" || k.dir === "right") ? "raise0" : 0, held: "hand" }); PY.drawSeated(this, b, w, n, k, seat); } }); continue; }   /* 잔칫날 겨루는 사람 */
        const up = PY && !mv ? PY.hop(n, k) : 0; if (up) { items.push({ d: k.y, f: () => this.person(b, n, sx, sy - up, k.dir, false, false) }); continue; }   /* 가락에 들썩이는 구경꾼 */
        if (PY && !mv && PY.angling(n, k)) { items.push({ d: k.y, f: () => { this.person(b, n, sx, sy, k.dir, false, false, { pose: k.dir === "left" || k.dir === "right" ? "raise0" : 0 }); PY.drawAngler(this, b, n, k); } }); continue; }
        if (PY && k.site && !k.inside && !k.fight && !k.flee && (k.load || (k.work && !mv))) { const S = G.siteOf(w, k.site.s.key), at = k.work && !mv, st = !at ? undefined : k.site.haul ? { pose: "crouch0" } : { work: true, task: ["ham", "hammer"] };   /* 공사 터의 일꾼: 더미에서 허리를 숙이고, 메고 오고, 망치질한다 */
          items.push({ d: k.y, f: () => { const load = () => { if (!at && k.load && S) PY.drawHeld(b, sx, sy, k.dir, k.load, S.stone, Math.sin(this.t * 9 + n.id) * 0.12); }; if (k.dir === "up") load(); this.person(b, n, sx, sy, k.dir, mv, false, st); if (k.dir !== "up") load(); } }); continue; }
        items.push({ d: k.y, f: () => this.person(b, n, sx, sy, k.dir, mv || k.fight, false, k.work && !mv && !k.fight ? { work: true } : mv && (k.flee > 0 || k.exit || k.chase || k.fight) ? { running: true } : undefined) });
      }
      if (PY) for (const F of G.fairs(w)) if (F.x > x0 - 3 && F.x < x1 + 3 && F.y > y0 - 3 && F.y < y1 + 4) items.push({ d: F.y + (F.kind === "bow" ? 0.7 : 0.4), f: () => PY.drawProp(this, b, w, F) });   /* 과녁 · 통 · 걸상 · 상 */
      for (const [tid, [cx, cy]] of Object.entries(G.TOWN_POS)) {   // 장날 먼 마을 장수: 그 마을 사람 모습으로 노점 앞에 (몸은 제 마을에 있다)
        if (cx < x0 - 8 || cx > x1 + 8 || cy < y0 - 8 || cy > y1 + 8 || !G.stallOpen(w, tid)) continue;
        for (let i = 0; i < G.stallCount(w, tid); i++) { const v = G.stallVendor(w, tid, i); if (!v || !v.far) continue;
          const [dx, dy] = G.STALL_AT[i], vx = cx + dx + 0.5, vy = cy + dy + 1.5; if (vx < x0 - 1 || vx > x1 + 1 || vy < y0 - 1 || vy > y1 + 2) continue;
          const [sx, sy] = this.toBuf(vx, vy); items.push({ d: vy, f: () => this.person(b, v.n, sx, sy, "down", false, false) }); }
      }
      const RD = (w.ext || {}).road;
      if (RD && RD.x > x0 - 1 && RD.x < x1 + 1 && RD.y > y0 - 1 && RD.y < y1 + 2) {   /* 길에서 만나는 사람 · 떨어진 돈주머니 (story.js roadPick) */
        const [sx, sy] = this.toBuf(RD.x, RD.y), n = G.roadPerson(w, RD), dx = w.ppos ? w.ppos.x - RD.x : 0, dy = w.ppos ? w.ppos.y - RD.y : 1, dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
        const cart = RD.kind === "refugee" || RD.kind === "peddler" ? realmImg("bundle") : null;
        if (cart) items.push({ d: RD.y - 0.05, f: () => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 15, sy, 8, 2, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, cart, sx + 15, sy + 1); } });
        items.push({ d: RD.y, f: n ? () => this.person(b, n, sx, sy, dir, false, false, RD.kind === "hurt" && !RD.done ? { pose: "crouch0" } : undefined) : () => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, 6, 1.6, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, itemIconCanvas("lost_bag"), sx, sy + 1); } });
      }
      if (root.FXDEBUG && root.FXDEBUG.wagons && w.ppos) for (const [ox, oy, dx, dy, kd] of [[-4, 2, 1, 0, "cart"], [4, 2, -1, 0, "coach"], [-2, -3, 0, 1, "coach"], [2, -3, 0, -1, "cart"]]) {   // 콘솔 전용: 마차 네 방향 보기
        const [wx, wy] = this.toBuf(w.ppos.x + ox, w.ppos.y + oy); items.push({ d: w.ppos.y + oy, f: () => drawWagon(b, kd, wx, wy, dx, dy) });
      }
      for (const a of G.animals) {
        if (a.x < x0 - 1 || a.x > x1 + 1 || a.y < y0 - 1 || a.y > y1 + 2) continue;
        const [sx, sy] = this.toBuf(a.x, a.y);
        this.ents.push({ x: sx, y: sy, animal: a });
        items.push({ d: a.y, f: () => this.animal(b, a, sx, sy, w) });
      }
      // 지도 위 싸움: 적과 아군 (사람 그림으로), 머리 위에 체력, 발밑에 속성 빛깔
      const FG = G.fight, ELc = window.MAGIC_EL || {};
      { const ch = w.war && w.war.active && G.ensureChain && G.ensureChain(w);   /* 마계 거점: 관문 · 요새 · 마왕성 (가 본 곳만 그린다) */
        if (ch) for (const nd of [...ch.nodes, { ...ch.castle, kind: "castle", name: "마왕성" }]) {
          if (nd.x < x0 - 4 || nd.x > x1 + 4 || nd.y < y0 - 1 || nd.y > y1 + 6 || !G.realmSeen(w, nd.x, nd.y - 1)) continue;
          const [sx, sy] = this.toBuf(nd.x, nd.y); items.push({ d: nd.y - 0.2, f: () => this.realmNode(b, nd, sx, sy) });
        } }
      for (const q of G.warPosts(w)) {   /* 국경 초소와 지키는 병사 둘, 싸움이 끝난 뒤의 불탄 자리 */
        if (q.x < x0 - 4 || q.x > x1 + 4 || q.y < y0 - 2 || q.y > y1 + 6) continue;
        const [sx, sy] = this.toBuf(q.x + 1, q.y + 1); items.push({ d: q.y + 0.9, f: () => this.warPost(b, w, q, sx, sy) });
        if (q.kind === "post") G.postGuards(w, q).forEach((g, i) => { const gx = q.x + (i ? 1.9 : -1.7), gy = q.y + 1.5 - (i ? 0 : 0.4), [px, py] = this.toBuf(gx, gy); items.push({ d: gy, f: () => this.person(b, g, px, py, "down", false, false) }); });
      }
      if (w.war && w.war.active) {   /* 전선 진지: 치료 천막과 군량 더미 */
        const c = G.placeOf(G.FRONT, "camp"), put = (k, x, y) => { const im = realmImg(k), [sx, sy] = this.toBuf(x, y); if (im) items.push({ d: y - 0.1, f: () => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy, im.width / RES / 2, 2.5, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, sx, sy + 1); } }); };
        if (c && c.x > x0 - 6 && c.x < x1 + 6 && c.y > y0 - 6 && c.y < y1 + 8) { put("medtent", c.x + 0.5, c.y - 1); if ((w.war.sup || {}).camp > 0) put("supply", c.x + 4.6, c.y + 1.6); }
      }
      if (FG && FG.cover) for (const c of FG.cover) {   /* 싸움터 가림막: 바위 · 상자 · 통 · 풀숲 (사람과 함께 앞뒤를 가린다) */
        if (c.hp === 0 || c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 2) continue;
        const [sx, sy] = this.toBuf(c.x, c.y);
        items.push({ d: c.y + (c.kind === "bush" ? 0.45 : 0.1), f: () => { const F = G.fight; b.globalAlpha = F ? Math.max(0, Math.min(1, F.t * 1.6, F.done ? F.doneT : 1)) : 1; this.coverProp(b, w, c, sx, sy); b.globalAlpha = 1; } });   /* 목책은 스르르 서고 스르르 걷힌다 */
      }
      const GR = G.garrison(w, G.heldTown(w, (x0 + x1) / 2, (y0 + y1) / 2));
      if (GR) {   /* 마왕군이 눌러앉은 마을: 광장의 깃발, 길목의 가시 울타리와 뼈 */
        const put = (im, x, y) => { if (!im || x < x0 - 2 || x > x1 + 2 || y < y0 - 1 || y > y1 + 4) return; const [sx, sy] = this.toBuf(x, y); items.push({ d: y, f: () => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy, im.width / RES / 2, 2.5, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, sx, sy + 1); } }); };
        for (const q of GR.things) if (q.on && !(FG && FG.retake && q === GR.flag)) put(realmImg(q.k), q.x, q.y);
      }
      const idle = GR ? GR.guards.filter((q) => !(FG && (FG.retake || (FG.ids || []).includes(q.i)))) : [];   /* 싸우러 나온 보초는 싸움 그림으로 한 번만 */
      for (const [list, foe] of [[idle, true], ...(FG ? [[FG.foes, true], [FG.allies, false]] : [])]) for (const f of list) {
        if (f.x < x0 - 1 || f.x > x1 + 1 || f.y < y0 - 1 || f.y > y1 + 2) continue;
        const [sx, sy] = this.toBuf(f.x, f.y);
        items.push({ d: f.y, f: () => {
          if (f.role === "flag") { this.flagPost(b, f, sx, sy); return; }
          if (f.hp <= 0) {   /* 사망 쓰러짐 연출: 0.55초 동안 뒤로 밀리며 주저앉아 먼지와 함께 사라진다 */
            f._dieT = (f._dieT || 0) + (state.dt || 1 / 60);
            const u = Math.min(1, f._dieT / 0.55);
            b.fillStyle = "rgba(20,12,10,0.5)"; b.fillRect(sx - 6, sy - 2, 12, 3);
            if (u < 1) {
              const alpha = u < 0.5 ? 1 : Math.max(0.05, 1 - (u - 0.5) / 0.5);
              const flip = w.ppos && w.ppos.x < f.x - 0.1, dir = flip ? -1 : 1;
              const drop = Math.round(u * 4) / RES, kb = -Math.round(u * 3) / RES * dir;
              if (u > 0.25 && u < 0.75) drawBeastFx(b, "stomp", sx + kb, sy + 1, flip, this.t);
              if (f.sp && f.sp.startsWith("b_") && BEASTT.meta && BEASTT.meta[f.sp]) {
                drawBeast(b, f.sp, 0, sx + kb, sy + 1 + drop, flip, u < 0.14, 0, this, [-1, 1, 2, 1, 0, 0, 0, 0], alpha);
              } else if (f.sp && ANIMT[f.sp]) {
                const ANd = ANIMT[f.sp], frd = ANd.F.kneel || ANd.F.hurt || ANd.F.idle0;
                drawAnim(b, ANd, frd, sx + kb, sy + 1 + drop, flip, u < 0.14, this, alpha);
              }
            }
            return;
          }
          if (f.role === "lord") {   /* 마왕: 세 배 크기, 단계별 암흑 오라 · 시전 마법진 · 내려찍기 충격파 · 돌진 잔상 · 스프링 반동 */
            const ph = G.lordPhase(f), M = G.LORD_MOVES && G.LORD_MOVES[f.move], LP = M ? M.pose : null;
            const RP = realmPose("boss_lord", { t: this.t, seed: 0, wind: f.wind, swing: f.swing, dash: f.dash, rec: f.rec, hurt: f.hurt, stag: f.stag, broken: f.broken, ph, lordPose: LP, after: f.after, rm: f._rm }); f._rm = RP.rm;
            b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, 16 * RP.shS, 4, 0, 0, Math.PI * 2); b.fill();
            drawRealmFx(b, "boss_lord", RP.fx, sx + RP.dx, sy + 1, false, this.t, ph);
            const pose = f.broken > 0 ? "lord_kneel" : f.dash ? "lord_raise" : f.wind > 0 || (f.seq && f.seq.length) ? (M ? "lord_" + M.pose : "boss_lord") : f.after === "slam" && f.rec > 0 ? "lord_slam" : "boss_lord";
            const lim = realmImg(pose) || realmImg("boss_lord"), lflash = f.hurt > 0.05, LA = ANIMT.boss_lord;
            if (LA) {
              const IN = G.fight && G.fight.intro > 0 ? G.fight.intro : 0, n = IN ? (IN > 2.2 ? "idle0" : IN > 1.7 ? "summon0" : "summon1") : f.broken > 0 ? "kneel" : f.dash ? "charge" : f.swing > 0 ? (LP === "raise" ? "slam" : LP === "cast" ? "cast1" : LP === "summon" ? "summon1" : "idle0")
                : f.wind > 0 ? (LP === "raise" ? "raise" : LP === "cast" ? "cast0" : LP === "summon" ? "summon0" : "idle0") : f.seq && f.seq.length ? "cast1" : f.after === "slam" && f.rec > 0 ? "slam" : animAt(LA.A.idle, RP.phase);
              const frL = LA.F[n] || LA.F.idle0;
              if (RP.ghost) for (let g = RP.ghost; g >= 1; g--) drawAnim(b, LA, frL, sx + RP.dx - g * 3, sy + 1 + RP.dy, false, false, this, 0.24 / g);
              drawAnim(b, LA, frL, sx + RP.dx, sy + 1 + RP.dy, false, lflash, this);
            } else if (lim) blitFoot(b, lflash && this.whiteFlash ? this.whiteFlash(lim) : lim, sx + RP.dx, sy + 1 + RP.dy);
            else this.person(b, f.n, sx, sy, "down", !(f.wind > 0) && !(f.rec > 0) && !(f.broken > 0), false, { scale: 3, flash: lflash });
            if (ph === 3 && !(f.broken > 0)) {   /* 3단계 픽셀 룬 보호막 (공전하는 룬 점선) */
              for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2 + this.t * 1.4, rx2 = Math.round(sx + Math.cos(a) * 21), ry2 = Math.round(sy - 34 + Math.sin(a) * 38);
                b.fillStyle = i % 2 ? "rgba(220,180,245,0.82)" : "rgba(150,104,196,0.68)";
                b.fillRect(rx2, ry2, 1.5, 1.5);
              }
            }
            const top = sy - (LA ? LA.F.idle0.h / RES + 6 : lim ? lim.height / RES + 6 : 120);   /* 체력은 화면 아래 긴 막대(ui.js renderBossBar)로 */
            if (f.wind > 0 && f.move === "shot" && (f.wind > 0.15 || Math.floor(this.t * 20) % 2)) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, top - 12, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, top - 11, 2, 4); b.fillRect(sx - 1, top - 6, 2, 2); }
            return;
          }
          if (f.role === "captain") {   /* 요새 간부: 연속 보행 위상 · 스프링 돌진/반동 · 속성별 오라/잔상/폭발 */
            const OA = ANIMT[f.sp], oim = realmImg(f.sp || "boss_officer") || realmImg("boss_officer"), otop = OA ? sy - OA.F.idle0.h / RES - 8 : oim ? sy - oim.height / RES - 8 : sy - 84;
            if (OA) {
              const mv = f.lx !== undefined && Math.abs(f.x - f.lx) + Math.abs(f.y - f.ly) > 0.001; f.lx = f.x; f.ly = f.y;
              const oflip = w.ppos && w.ppos.x < f.x - 0.1, odir = oflip ? -1 : 1;
              const RP = realmPose(f.sp, { t: this.t, seed: (f.id || 1) * 0.73, mv, flip: oflip, wind: f.wind, swing: f.swing, dash: f.dash, rec: f.rec, hurt: f.hurt, stag: f.stag, rm: f._rm }); f._rm = RP.rm;
              const n = unitCut(OA.A, f, mv, RP, this.t);
              const frO = OA.F[n] || OA.F.idle0;
              b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, 11 * RP.shS, 3, 0, 0, Math.PI * 2); b.fill();
              drawRealmFx(b, f.sp, RP.fx, sx + RP.dx * odir, sy + 1, oflip, this.t, 1);
              if (RP.ghost) drawAnim(b, OA, frO, sx + (RP.dx - 3) * odir, sy + 1 + RP.dy, oflip, false, this, 0.28);
              drawAnim(b, OA, frO, sx + RP.dx * odir, sy + 1 + RP.dy, oflip, f.hurt > 0.05, this);
            } else {
              b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, 11, 3, 0, 0, Math.PI * 2); b.fill();
              if (oim) blitFoot(b, f.hurt > 0 && this.whiteFlash ? this.whiteFlash(oim) : oim, sx, sy + 1 - (f.wind > 0 ? 0 : Math.floor(this.t * 2 + 1) % 2));
              else this.person(b, f.n, sx, sy, "down", !(f.wind > 0) && !(f.rec > 0), false, { scale: 2, flash: f.hurt > 0 });
            }
            b.fillStyle = "#1a1410"; b.fillRect(sx - 15, otop, 30, 4); b.fillStyle = "#e0604a"; b.fillRect(sx - 14, otop + 1, Math.round(28 * Math.max(0, f.hp / f.max)), 2);
            if (f.wind > 0 && f.move === "shot" && (f.wind > 0.15 || Math.floor(this.t * 20) % 2)) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, otop - 11, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, otop - 10, 2, 4); b.fillRect(sx - 1, otop - 5, 2, 2); }
            return;
          }
          if (foe && f.sp && f.sp.startsWith("b_") && BEASTT.meta && BEASTT.meta[f.sp]) {   /* 마수: 종별 보행 · 도약 · 날갯짓 · 예고 떨림 · 덮치기 여운 · 피격 밀림 */
            const mv = f.lx !== undefined && Math.abs(f.x - f.lx) + Math.abs(f.y - f.ly) > 0.001;
            { const dt = this.t - (f._lt || 0), v = f.lx === undefined || dt <= 0 || dt > 0.3 ? f._v || 0 : Math.hypot(f.x - f.lx, f.y - f.ly) / dt; f._v = (f._v || 0) + (v - (f._v || 0)) * Math.min(1, Math.max(0, dt) * 8); f._lt = this.t; f._fast = mv && f._v > (f._fast ? 1.75 : 2.05); }   /* 빠르기(칸/초): 빨리 다가오면 달리는 컷, 둘레를 맴돌면 걷는 컷 */
            f.lx = f.x; f.ly = f.y;
            const me = w.ppos, flip = me && me.x < f.x - 0.1, dir = flip ? -1 : 1;
            const P = beastPose(f.sp, { fast: f._fast, t: this.t, seed: (f.id || f.x || 0) * 1.37, mv, fly: f.fly, flip, wind: f.wind, dash: f.dash, rec: f.rec, hurt: f.hurt, stag: f.stag, bm: f._bm }); f._bm = P.bm;
            const M = BEASTT.meta[f.sp].f[BEASTT.meta[f.sp].a ? 0 : P.fr], hw = M.w / RES / 2;
            const rx = Math.max(5, hw * 0.8 * P.shS), ry = f.sp === "b_golem" ? 4 : 3;
            b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, rx, ry - 1, 0, 0, Math.PI * 2); b.fill();
            b.strokeStyle = "rgba(224,72,58,0.85)"; b.lineWidth = 1; b.beginPath(); b.ellipse(sx, sy, rx + 2, ry, 0, 0, Math.PI * 2); b.stroke();   /* 적 발밑 붉은 고리 (내 발밑 노란 고리와 짝): 어두운 마계 땅에서 마수가 묻히지 않게 */
            drawBeastFx(b, P.fx, sx + P.dx * dir, sy + 1, flip, this.t);
            if (P.ghost) drawBeast(b, f.sp, P.fr, sx + (P.dx - 2.5) * dir, sy + 1 + P.dy, flip, false, 0, this, P.rig, 0.28);
            const d = drawBeast(b, f.sp, P.fr, sx + P.dx * dir, sy + 1 + P.dy, flip, f.hurt > 0 || f.stag > 0.25, 0, this, P.rig);
            const lift = Math.max(0, -P.dy), top = sy - (d ? d.h : 16) - lift - 5, bw = f.sp === "b_golem" ? 20 : 14;
            if (f.idle) return;
            b.fillStyle = "#1a1410"; b.fillRect(sx - bw / 2, top, bw, 3); b.fillStyle = "#e0604a"; b.fillRect(sx - bw / 2 + 1, top + 1, Math.round((bw - 2) * Math.max(0, f.hp / (f.max || 3))), 1);
            if (f.wind > 0 && f.role !== "pounce" && f.role !== "bat" && (f.wind > 0.15 || Math.floor(this.t * 20) % 2)) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, top - 11, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, top - 10, 2, 4); b.fillRect(sx - 1, top - 5, 2, 2); }
            if (f.frozen > 0) { b.strokeStyle = (ELc.frost || {}).color || "#8fd0f0"; b.lineWidth = 1; b.strokeRect(sx - hw - 1, top + 4, hw * 2 + 2, sy - top - 2); }
            if (f.rooted > 0) { b.fillStyle = (ELc.verdant || {}).color || "#6cbf5a"; b.fillRect(sx - hw, sy - 1, hw * 2, 3); }
            return;
          }
          const dim = foe && f.sp && f.role !== "captain" && f.role !== "lord" ? realmImg(f.sp) : null;
          const AN = foe && f.sp && ANIMT[f.sp];
          if (AN && f.role !== "captain" && f.role !== "lord") {   /* 병사 움직임: 연속 보행 위상(f.x 왜곡 제거) · 스프링 돌진/반동 */
            const mv = f.lx !== undefined && Math.abs(f.x - f.lx) + Math.abs(f.y - f.ly) > 0.001; f.lx = f.x; f.ly = f.y;
            const me = w.ppos, flip = me && me.x < f.x - 0.1, sdir = flip ? -1 : 1;
            const RP = realmPose(f.sp, { t: this.t, seed: (f.id || 1) * 0.91, mv, flip, wind: f.wind, swing: f.swing, dash: f.dash, rec: f.rec, hurt: f.hurt, stag: f.stag, rm: f._rm }); f._rm = RP.rm;
            const n = unitCut(AN.A, f, mv, RP, this.t);
            const fr = AN.F[n] || AN.F.idle0;
            b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 1, 6 * RP.shS, 2, 0, 0, Math.PI * 2); b.fill();
            drawRealmFx(b, f.sp, RP.fx, sx + RP.dx * sdir, sy + 1, flip, this.t, 1);
            drawAnim(b, AN, fr, sx + RP.dx * sdir, sy + 1 + RP.dy, flip, f.hurt > 0.05, this);
            const top = sy - AN.F.idle0.h / RES - 5;   /* 막대는 서기 칸 높이에 고정 (몸짓마다 출렁이지 않게) */
            if (f.idle) return;
            b.fillStyle = "#1a1410"; b.fillRect(sx - 7, top, 14, 3); b.fillStyle = "#e0604a"; b.fillRect(sx - 6, top + 1, Math.round(12 * Math.max(0, f.hp / (f.max || 3))), 1);
            if (f.wind > 0 && (f.wind > 0.15 || Math.floor(this.t * 20) % 2)) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, top - 11, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, top - 10, 2, 4); b.fillRect(sx - 1, top - 5, 2, 2); }
            if (f.frozen > 0) { b.strokeStyle = (ELc.frost || {}).color || "#8fd0f0"; b.lineWidth = 1; b.strokeRect(sx - 8, top + 4, 16, sy - top - 2); }
            if (f.rooted > 0) { b.fillStyle = (ELc.verdant || {}).color || "#6cbf5a"; b.fillRect(sx - 8, sy - 1, 16, 3); }
            return;
          }
          if (dim) {   /* 마왕군 · 마수 그림: 예고 · 공격 땐 공격 몸짓, 나를 바라본다. 박쥐는 떠서 출렁인다 */
            const atk = (f.wind > 0 || f.dash || (f.rec > 0 && f.rec > 0.3)) && realmImg(f.sp + "_atk"), im2 = atk || dim, me = w.ppos, flip = me && me.x < f.x - 0.1;
            const lift = f.fly ? 10 + Math.round(Math.sin(this.t * 6 + f.x) * 2) : (f.wind > 0 || f.dash ? 0 : Math.floor(this.t * 2 + f.x) % 2);
            b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 1, Math.max(4, im2.width / RES / 2.5), 2, 0, 0, Math.PI * 2); b.fill();
            blitFootFlip(b, f.hurt > 0 || f.stag > 0.25 ? this.whiteFlash(im2) : im2, sx, sy + 1 - lift, flip);
            const top = sy - im2.height / RES - lift - 5; if (f.idle) return;
            b.fillStyle = "#1a1410"; b.fillRect(sx - 7, top, 14, 3); b.fillStyle = "#e0604a"; b.fillRect(sx - 6, top + 1, Math.round(12 * Math.max(0, f.hp / (f.max || 3))), 1);
            if (f.wind > 0 && f.role !== "pounce" && f.role !== "bat" && (f.wind > 0.15 || Math.floor(this.t * 20) % 2)) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, top - 11, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, top - 10, 2, 4); b.fillRect(sx - 1, top - 5, 2, 2); }
            if (f.frozen > 0) { b.strokeStyle = (ELc.frost || {}).color || "#8fd0f0"; b.lineWidth = 1; b.strokeRect(sx - im2.width / RES / 2 - 1, top + 4, im2.width / RES + 2, sy - top - 2); }
            if (f.rooted > 0) { b.fillStyle = (ELc.verdant || {}).color || "#6cbf5a"; b.fillRect(sx - 8, sy - 1, 16, 3); }
            return;
          }
          if (!f.n) return;   /* 넘어간 마을의 보초는 사람 모습이 없다: 마왕군 그림을 다 읽을 때까지 비워 둔다 */
          if (f.role === "shield" && f.face && f.face[1] < -0.3) this.shieldPlate(b, f, sx, sy);   /* 등을 보이면 방패가 몸 뒤로 */
          const calm = FG && (FG.hold || FG.done === "left");   /* 말이 오가는 동안은 서 있고, 말로 끝나면 등을 돌려 걸어간다 */
          this.person(b, f.n, sx, sy, foe && !(FG && FG.done === "left") ? "down" : "up", !(FG && FG.hold) && !f.frozen && !f.rooted && !(f.wind > 0) && !(f.rec > 0) && !(f.stag > 0), false, f.hurt > 0 || f.stag > 0.25 ? { flash: true } : undefined);   // 예고·빈틈·비틀거림엔 선다
          if (f.role === "shield" && f.face && f.face[1] >= -0.3) this.shieldPlate(b, f, sx, sy);
          if (calm) return;
          b.fillStyle = "#1a1410"; b.fillRect(sx - 7, sy - 44, 14, 3); b.fillStyle = foe ? "#e0604a" : "#8fdc8a"; b.fillRect(sx - 6, sy - 43, Math.round(12 * Math.max(0, f.hp / (f.max || 3))), 1);
          if (foe) { const c = ELc[f.kind] ? ELc[f.kind].color : f.kind === "gun" ? "#e8b040" : "#d8d0c0"; b.fillStyle = c; b.fillRect(sx - 5, sy + 2, 10, 2); }
          if (foe && f.wind > 0) {   // 공격 예고: 머리 위 노란 '!' (끝 무렵 깜빡인다) — 이때 치면 공격이 끊긴다
            if (f.wind > 0.15 || Math.floor(this.t * 20) % 2) { b.fillStyle = "#1a1410"; b.fillRect(sx - 2, sy - 55, 4, 9); b.fillStyle = "#ffd84a"; b.fillRect(sx - 1, sy - 54, 2, 4); b.fillRect(sx - 1, sy - 49, 2, 2); }
          }
          if (f.frozen > 0) { b.strokeStyle = (ELc.frost || {}).color || "#8fd0f0"; b.lineWidth = 1; b.strokeRect(sx - 8, sy - 36, 16, 38); }
          if (f.rooted > 0) { b.fillStyle = (ELc.verdant || {}).color || "#6cbf5a"; b.fillRect(sx - 8, sy - 1, 16, 3); }
        } });
      }
      const p = w.player;
      if (p && p.alive && w.ppos && state.showPlayer) {
        const [sx, sy] = this.toBuf(w.ppos.x, w.ppos.y);
        this.playerBuf = [sx, sy];
        const PP = PY && PY.pose();
        if (PP) { const me = () => this.person(b, p, sx + (PP.ox || 0), sy, PP.dir, false, true, { ...state, ...PP }), rod = () => PY.drawTop(this, b, w); items.push({ d: w.ppos.y, f: PP.dir === "up" ? () => { rod(); me(); } : () => { me(); rod(); } }); }
        else if (PY && PY.load) { const LD = PY.load; items.push({ d: w.ppos.y, f: () => { const load = () => { if (!LD.X) PY.drawHeld(b, sx, sy, e.facing, LD.n, LD.stone, LD.wob); PY.drawTop(this, b, w); }; if (e.facing === "up") load(); this.person(b, p, sx, sy, e.facing, state.walking, true, { ...state, held: "hand", flash: G.meFlash > 0 && G.flashOn !== false }); if (e.facing !== "up") load(); } }); }
        else items.push({ d: w.ppos.y, f: () => this.person(b, p, sx, sy, e.facing, state.walking, true, { ...state, held: (e.hot || [])[e.sel || 0] || "hand", flash: G.meFlash > 0 && G.flashOn !== false }) });
      } else this.playerBuf = null;
      items.sort((a, c) => a.d - c.d);
      for (const it of items) it.f();
      if (G.REALM && G.REALM.y1 > 0 && y0 <= G.REALM.y1 + 2) this.realmFog(b, w, x0, x1, y0, Math.min(y1, G.REALM.y1 + 2));
      if (FG) this.fightLayer(b, FG, ELc);
      this.worldFxLayer(b, ELc);
      for (const pr of G.projectiles) {
        const k = Math.min(1, pr.t / pr.dur), x = pr.x0 + (pr.x1 - pr.x0) * k, y = pr.y0 + (pr.y1 - pr.y0) * k - Math.sin(k * Math.PI) * 0.6;
        const [px, py] = this.toBuf(x, y);
        if (k < 1) { b.fillStyle = "#26180f"; b.fillRect(px - 2, py - 2, 4, 4); b.fillStyle = "#b8bcc4"; b.fillRect(px - 1, py - 1, 2, 2); }
        else { b.fillStyle = "rgba(255,255,255,0.7)"; b.fillRect(px - 3, py, 2, 1); b.fillRect(px + 2, py - 1, 2, 1); b.fillRect(px, py - 3, 1, 2); }
      }
      this.ents.sort((a, c) => a.y - c.y);
      // 건물 안에 있으면 바깥을 어둡게
      if (inBd) {
        const [sx, sy] = this.toBuf(inBd.x, inBd.y), Wd = inBd.w * TS, Hd = inBd.h * TS, top = sy - 10;
        b.fillStyle = `rgba(8,10,24,${(0.58 - Math.min(0.4, (this.dk || 0) * 0.7)).toFixed(2)})`;   /* 밤에는 밤 어둠이 따로 덮는다 */
        b.fillRect(0, 0, W, Math.max(0, top)); b.fillRect(0, sy + Hd + 2, W, H); b.fillRect(0, top, Math.max(0, sx - 2), Hd + 12); b.fillRect(sx + Wd + 2, top, W, Hd + 12);
      }
      // 목표 타일 표시
      if (state.wsTiles) for (const t of state.wsTiles) {   /* 일 단계: 해야 할 밭 칸은 금빛 테, 한 칸은 옅게 */
        const [sx, sy] = this.toBuf(t.x, t.y); b.lineWidth = 2; b.strokeStyle = t.done ? "rgba(255,236,170,0.35)" : `rgba(232,184,64,${0.75 + 0.25 * Math.sin(this.t * 4)})`; b.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2);
      }
      if (G.moveMark && G.moveMark.t > 0) {   /* 누른 곳 표시 (롤의 이동 화살표처럼): 도트 고리가 0.45초 동안 오므라들며 옅어진다 */
        const M = G.moveMark, k = M.t / 0.45, [mx, my] = this.toBuf(M.x, M.y), rx = 3 + k * 7, ry = rx * 0.5, n = 20;
        M.t -= state.dt || 0;
        b.save(); b.globalAlpha = Math.min(1, k * 1.6);
        for (let i = 0; i < n; i++) { if (i % 5 === 4) continue; const a = (i / n) * Math.PI * 2, x = Math.round(mx + Math.cos(a) * rx), y = Math.round(my + Math.sin(a) * ry); b.fillStyle = "#2a2226"; b.fillRect(x, y + 1, 1, 1); b.fillStyle = "#b8e070"; b.fillRect(x, y, 1, 1); }
        b.fillStyle = "#e8f8c8"; b.fillRect(Math.round(mx), Math.round(my), 1, 1); b.restore();
      }
      if (G.holdMark) {   /* 꾹 누르기: 그 칸 위 도트 고리가 시계 방향으로 찬다 */
        const M = G.holdMark, [mx, my] = this.toBuf(M.x, M.y - 0.9), n = 16, on = Math.floor(M.p * n);
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = Math.round(mx + Math.cos(a) * 5), y = Math.round(my + Math.sin(a) * 5); b.fillStyle = "#2a2226"; b.fillRect(x - 1, y - 1, 3, 3); b.fillStyle = i < on ? "#f4e6a0" : "#6b5a48"; b.fillRect(x, y, 1, 1); }
      }
      if (state.target && w.ppos) { const [sx, sy] = this.toBuf(state.target[0], state.target[1]); b.strokeStyle = "rgba(255,240,150,0.9)"; b.lineWidth = 1; b.strokeRect(sx + 0.5, sy + 0.5, TS - 1, TS - 1); }
      // 빛과 날씨 (fx.js의 PFX): 실제 버퍼 픽셀 좌표로 그린다
      const DBG = root.FXDEBUG || null;
      if (DBG && DBG.grab === true) DBG.grab = w;   // 콘솔 전용: FXDEBUG = { grab: true } 로 지금 세계를 받아 본다   // 콘솔에서 window.FXDEBUG = { h: 21, wk: "비" } 로 그림만 시간·날씨를 바꿔 본다 (저장·진행엔 영향 없음)
      const h = DBG && DBG.h !== undefined ? DBG.h : 6 + w.clock / 60, FX = root.PFX, RW = W * RES, RH = H * RES, ox = this.cam.x * TS * RES, oy = this.cam.y * TS * RES;
      const dark = h < 18 ? 0 : h < 20 ? (h - 18) * 0.16 : h < 24 ? 0.32 + (h - 20) * 0.07 : h < 28 ? 0.6 : h < 30 ? 0.6 - (h - 28) * 0.25 : 0.1; this.dk = dark;
      const wk = DBG && DBG.wk ? DBG.wk : (w.weather || {}).kind, indoors = state.showPlayer && G.insideBuilding(w), out = !indoors;
      b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
      // 노을·새벽 빛깔
      const dusk = h > 16.5 && h < 19.5 ? Math.max(0, 1 - Math.abs(h - 18) / 1.5) : 0, dawn = h > 29 && h < 31.5 ? Math.max(0, 1 - Math.abs(h - 30.2) / 1.3) : 0;
      if (dusk > 0 && wk !== "비" && wk !== "폭풍") { b.fillStyle = `rgba(255,140,70,${0.2 * dusk})`; b.fillRect(0, 0, RW, RH); }
      if (dawn > 0) { b.fillStyle = `rgba(255,170,200,${0.1 * dawn})`; b.fillRect(0, 0, RW, RH); }
      if (FX && dark > 0) {
        const lights = [], t = this.t, P = (wx, wy) => { const [bx, by] = this.toBuf(wx, wy); return [bx * RES, by * RES]; };
        for (const bd of MAP.buildings) {
          if (bd.x + bd.w < x0 - 2 || bd.x > x1 + 2 || bd.y + bd.h < y0 - 2 || bd.y > y1 + 2) continue;
          if ((w.towns[bd.town] || {}).fallen || G.ruined(w, bd) && !((G.burnOf(bd) || {}).t < 0)) continue;   /* 아무도 불을 켜지 않는다 */
          const dcx = bd.x + bd.w / 2, asleep = !G.litBd(w, bd), [dx, dy] = P(dcx, bd.y + bd.h - 0.2);
          if (asleep) continue;   /* 불 꺼진 집과 문 닫은 가게 */
          { lights.push({ x: dx, y: dy, r: bd.kind === "tavern" ? 70 : 38, k: 0.9 * FX.flicker(t * 0.4, bd.x), color: "#ffb860" }); const [mx, my] = P(dcx, bd.y + bd.h - 1.3); lights.push({ x: mx, y: my, r: 30, k: 0.55, color: "#ffc070" }); }
          if (TORCHED.includes(bd.kind)) for (const side of [-1, 1]) { const [tx, ty] = P(dcx + side * 0.95, bd.y + bd.h - 1); this.fires.push([tx / RES, ty / RES + 8, bd.x * 7 + side, "torch"]); }
          for (const g of GLOWS[bd.kind] || []) { const [tx, ty] = P(dcx + g, bd.y + bd.h - 1); this.fires.push([tx / RES, ty / RES + 8, bd.x * 7 + g, "glow"]); }
        }
        for (const [fx, fy, sd, kind] of this.fires) lights.push({ x: fx * RES, y: fy * RES - (kind === "blaze" ? 0 : kind ? 16 : 6), r: kind === "blaze" ? 170 : kind ? 56 : 80, k: FX.flicker(t, sd) * 1.15, color: "#ff8a30" });
        for (const [lx, ly, sd] of this.lamps) lights.push({ x: lx, y: ly, r: 34, k: 0.85 * FX.flicker(t * 0.5, sd), color: "#ffd070" });
        if (this.playerBuf) { const [sx, sy] = this.playerBuf; lights.push({ x: sx * RES, y: sy * RES - 14, r: 56, k: 0.45, color: "#ffb870" }); }
        FX.night(b, RW, RH, dark, lights, "#0e1638");
        for (const [fx, fy, sd, kind] of this.fires) { if (kind === "torch") FX.torch(b, fx * RES, fy * RES - 14, t, sd); else if (!kind) FX.campfire(b, fx * RES, fy * RES, t, sd); }
        if (w.season === "여름" && out && dark > 0.25 && !["비", "폭풍"].includes(wk)) FX.fireflies(b, RW, RH, t, ox, oy, dark);
      }
      if (w.day < w.droughtUntil) { b.fillStyle = "rgba(240,170,60,0.08)"; b.fillRect(0, 0, RW, RH); }
      // 날씨 (실내에선 그리지 않는다): 흐림 잿빛·안개, 비·폭풍 빗줄기와 번개, 눈송이, 맑은 아침·늦은 오후 햇살
      if (out && FX) {
        if (wk === "흐림") { b.fillStyle = "rgba(90,100,115,0.12)"; b.fillRect(0, 0, RW, RH); }
        if (wk === "비" || wk === "폭풍") { const storm = wk === "폭풍"; b.fillStyle = storm ? "rgba(40,50,70,0.28)" : "rgba(70,85,105,0.18)"; b.fillRect(0, 0, RW, RH); }
        const mist = (wk === "흐림" ? 0.18 : 0) + (wk === "비" || wk === "폭풍" ? 0.2 : 0) + (h < 8 && wk !== "눈" ? (8 - h) / 2 * 0.22 : 0); /* 아침 안개는 엷게: 게임이 아침 6시에 시작해 첫 화면이 뿌옇지 않도록 */
        if (mist > 0.02) FX.fog(b, RW, RH, this.t, ox, oy, Math.min(0.8, mist));
        if (wk === "비" || wk === "폭풍") FX.rain(b, RW, RH, this.t, ox, oy, wk === "폭풍");
        if (wk === "눈") FX.snow(b, RW, RH, this.t, ox, oy);
        const sun = !wk || wk === "맑음" ? (h > 6.5 && h < 10 ? Math.min(1, (h - 6.5) / 0.8, (10 - h) / 1.5) : h > 15 && h < 18 ? Math.min(1, (h - 15) / 1, (18 - h) / 1) : 0) : 0;
        if (sun > 0) FX.rays(b, RW, RH, this.t, 0.9 * sun, ox, oy);
      }
      b.restore(); if (PY) PY.drawGauge(this, b, w);   /* 밤·비에 어두워지지 않게 날씨 위에 */
      if (this.hurt > 0) { this.hurt -= state.dt; b.fillStyle = `rgba(200,30,30,${Math.max(0, this.hurt) * 0.6})`; b.fillRect(0, 0, W, H); }
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.buf, 0, 0, W * this.px * this.dpr, H * this.px * this.dpr);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.overlay(ctx, w, state);
    }

    /** 길 안내: 화살표만. 목표가 화면 안이면 그 위에, 밖이면 내 둘레에서 그쪽을 가리킨다. 무엇을 하러 가는지는 미션 창에 적는다 */
    /** 화면 위 (x, y) 둘레가 구석의 창들(.tl, .tr, .bl) 밑에 가리는가. 캔버스 좌표(CSS 픽셀) */
    underPanels(cv, x, y, half) {
      if (typeof document === "undefined" || !cv || !cv.getBoundingClientRect) return false;
      const c = cv.getBoundingClientRect();
      for (const el of document.querySelectorAll(".tl, .tr, .bl")) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        if (x + half > r.left - c.left && x - half < r.right - c.left && y + 8 > r.top - c.top && y - 16 < r.bottom - c.top) return true;
      }
      return false;
    }
    navMark(ctx, w, g, P) {
      if (Math.hypot(g.x - w.ppos.x, g.y - w.ppos.y) < 0.9) return;   /* 이미 그 자리 */
      const Wv = this.bw * this.px, Hv = this.bh * this.px;
      const [bx, by] = this.toBuf(g.x, g.y), [sx, sy] = P(bx, by - TS * (g.who === undefined ? 1.6 : 2.9));   /* 사람은 머리 위 느낌표보다 위 */
      ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = "rgba(20,30,20,0.9)"; ctx.fillStyle = "#7be07b";
      const m = 28, hid = this.underPanels(ctx.canvas, sx, sy, 10), on = sx > m && sy > m && sx < Wv - m && sy < Hv - m && !hid; // 구석 창(미션·지도·주변 사람들) 밑이면 화면 밖처럼
      if (on) {
        const bob = Math.sin(this.t * 4) * 3, y = sy + bob;
        ctx.beginPath(); ctx.moveTo(sx - 7, y - 10); ctx.lineTo(sx + 7, y - 10); ctx.lineTo(sx, y); ctx.closePath(); ctx.stroke(); ctx.fill();
      } else { // 화면 밖: 내 둘레에 그쪽을 가리키는 화살표 (구석의 창들에 가리지 않게)
        const [pbx, pby] = this.toBuf(w.ppos.x, w.ppos.y), [pcx, pcy] = P(pbx, pby - TS * 0.6), ang = Math.atan2(sy - pcy, sx - pcx), R = Math.min(90, Math.min(Wv, Hv) * 0.22);
        const ax = pcx + Math.cos(ang) * R, ay = pcy + Math.sin(ang) * R;
        ctx.translate(ax, ay); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.stroke(); ctx.fill();
      }
      ctx.restore();
    }
    groundChunks(b, w, x0, x1, y0, y1, e) {
      if (!this.gcache || this.gver !== MAP.ver || this.gtex !== texReady()) { this.gcache = new Map(); this.gver = MAP.ver; this.gtex = texReady(); }   // 재질을 다 불러오면 새로 그린다
      const PC = this.gtex ? paintChunk32 : paintChunk;
      const ph = Math.floor(this.t * 1.6) % 2;
      for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
        const k0 = `${cx},${cy},${w.season}`;
        let c0 = this.gcache.get(k0 + ",0");
        if (!c0) { c0 = PC(w, cx, cy, 0); this.gcache.set(k0 + ",0", c0); if (this.gcache.size > 400) this.gcache.delete(this.gcache.keys().next().value); }
        let c = c0;
        if (c0._water && ph) { c = this.gcache.get(k0 + ",1"); if (!c) { c = PC(w, cx, cy, 1); this.gcache.set(k0 + ",1", c); } }
        const [sx, sy] = this.toBuf(cx * CH, cy * CH);
        b.drawImage(c, sx, sy, CPX, CPX);
      }
      // 밭은 매일 바뀌므로 따로 얹는다
      const D = ART.RAMP.dirt;
      for (const [key, f] of Object.entries(e.farm)) {
        const [fx, fy] = key.split(",").map(Number);
        if (fx < x0 || fx > x1 || fy < y0 || fy > y1) continue;
        const [sx, sy] = this.toBuf(fx, fy), wet = f.watered === w.day || f.soak === w.day;
        b.fillStyle = wet ? "#4e3a2c" : D[1]; b.fillRect(sx + 1, sy + 1, TS - 2, TS - 2);
        b.fillStyle = wet ? "#6a4e38" : D[2]; for (let k = 2; k < TS - 1; k += 4) b.fillRect(sx + 1, sy + k, TS - 2, 2);
        b.fillStyle = wet ? "#3a2a20" : D[0]; b.fillRect(sx + 1, sy + TS - 2, TS - 2, 1);
      }
      for (const key of Object.keys(e.rich || {})) {   /* 거름 편 땅: 검은 거름 덩이 */
        const [fx, fy] = key.split(",").map(Number);
        if (fx < x0 || fx > x1 || fy < y0 || fy > y1) continue;
        const [sx, sy] = this.toBuf(fx, fy);
        for (const [ox, oy] of [[3, 4], [10, 3], [6, 9], [12, 10], [4, 13]]) { b.fillStyle = D[0]; b.fillRect(sx + ox, sy + oy, 3, 2); b.fillStyle = "#2a1e14"; b.fillRect(sx + ox, sy + oy + 1, 3, 1); }
      }
      for (const [town, c] of Object.entries(MAP.creeks || {})) {   /* 냇물 건너는 자리: 다리 단계 그림 (1 징검돌 · 2 나무다리 · 3 돌다리) */
        if (c.x0 === undefined || c.x1 < x0 - 6 || c.x0 > x1 + 6 || c.y < y0 - 6 || c.y > y1 + 6) continue;
        const BS = G.buildSites().find((q) => q.fac === "bridge" && q.town === town), BK2 = BS && G.siteOf(w, BS.key); for (const [lv, part] of BK2 ? [[G.bridgeLevelAt(w, town), 0], [BS.to, BK2.k]] : [[G.bridgeLevelAt(w, town), 0]]) {   /* 짓는 중이면 다음 단계 다리를 놓은 데까지만 겹쳐 그린다 */
        const im = devImg(lv >= 3 ? "xbridge3" : lv >= 2 ? "xbridge2" : "xstones"); if (!im) continue;
        const [sx] = this.toBuf((c.x0 + c.x1 + 1) / 2, c.y), [, bandT] = this.toBuf(c.x0, c.r0 ?? c.y), [, bandB] = this.toBuf(c.x0, (c.r1 ?? c.y + 1) + 1), dw = im.width / RES, dh = im.height / RES, mid = (bandT + bandB) / 2;   /* 둑의 길 띠(r0~r1)에 맞춘다 */
        if (lv < 2) {   /* 징검돌: 물 칸마다 하나씩, 아랫단은 물에 잠기고 물살 테두리 */
          const SEG = [[0, 37], [44, 38], [89, 39], [135, 38]], sub = 0.58;
          const [bx0] = this.toBuf(c.x0, c.y), span = (c.x1 - c.x0 + 1) * TS, nS = Math.max(2, Math.round(span / 24));   /* 돌 사이로 물이 보이게: 세 칸 냇물에 둘, 엇갈려 */
          for (let j = 0; j < nS; j++) {
            const [s0, sw] = SEG[(j + (c.y & 1)) % 4], w2 = sw / RES, h2 = im.height / RES, cxS = bx0 + span * (j + 0.5) / nS, lx = Math.round((cxS - w2 / 2) * RES) / RES, ty = Math.round((mid - h2 * 0.45 + (j % 2 ? 2 : -1.5)) * RES) / RES, cut = Math.round(h2 * sub * RES) / RES, x = c.x0 + j;
            b.fillStyle = "rgba(20,50,90,0.35)"; b.fillRect(lx + 1, ty + cut, w2 - 1, 1.5);   /* 물속으로 비치는 그림자 */
            b.drawImage(im, s0, 0, sw, Math.round(cut * RES), lx, ty, w2, cut);
            const fl = (Math.floor(this.t * 2) + x) % 2 ? 0.5 : 0;
            b.fillStyle = C.foam; b.fillRect(lx - 0.5 + fl, ty + cut - 0.5, w2 + 0.5, 0.5); b.fillRect(lx - 1.5 + fl, ty + cut, 1.5, 0.5); b.fillRect(lx + w2 - fl, ty + cut, 1.5, 0.5);   /* 물살 테두리 */
          }
          continue;
        }
        const top = Math.round((lv >= 3 ? bandT - ((DEVIMG.meta.xbridge3 || {}).deck0 || 19) / RES : mid - dh * 0.5) * RES) / RES,   /* 돌다리: 그림의 길 첫 줄(dev.json deck0, 뒤 난간 바로 아래)을 둑의 길 윗변에. 길 깊이 = 길 두 줄 */   /* 돌다리는 윗면(뒤 난간)을 길 윗변에 맞춘다: 길이 다리 위로 그대로 이어진다 */ left = Math.round((sx - dw / 2) * RES) / RES;
        /* 땅에 닿는 곳: 그림에서 아래까지 내려온 기둥 · 받침을 찾아, 그 밑 칸이 물이면 물살, 땅이면 그림자 (세계마다 둑 모양이 달라도 맞게) */
        const [, syRow] = this.toBuf(c.x0, c.y), [bxRow] = this.toBuf(c.x0, c.y), feet = footOf(im).map(([f0, f1, fy]) => {
          const ex0 = left + f0 / RES, ex1 = left + (f1 + 1) / RES, ey = top + (fy + 1) / RES;
          const tx = c.x0 + Math.floor(((ex0 + ex1) / 2 - bxRow) / TS), ty = c.y + Math.floor((ey - 0.5 - syRow) / TS), tt = RGT(tx, ty);
          return { ex0, ex1, ey, wet: tt === T.WATER || tt === T.DEEP || tt === T.BRIDGE };
        });
        if (!part) for (const f of feet) if (!f.wet) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse((f.ex0 + f.ex1) / 2 + 1, f.ey, (f.ex1 - f.ex0) / 2 + 2, 1.6, 0, 0, Math.PI * 2); b.fill(); }
        if (part) { for (let y = 0, i = 0; y < im.height; y += 8, i++) { const cw = Math.max(0, Math.min(im.width, Math.round(im.width * part) + (part < 1 ? (i % 2 ? 8 : 0) + (i * 5) % 7 : 0))), x1 = BS.side > 0 ? 0 : im.width - cw, h2 = Math.min(8, im.height - y); if (cw > 0) b.drawImage(im, x1, y, cw, h2, left + x1 / RES, top + y / RES, cw / RES, h2 / RES); } continue; }   /* 끝은 벽돌 · 널 이가 엇갈린 채로 */
        b.drawImage(im, left, top, dw, dh);
        const fl = Math.floor(this.t * 2) % 2 ? 0.5 : 0;
        for (const f of feet) if (f.wet) { b.fillStyle = "rgba(20,50,90,0.35)"; b.fillRect(f.ex0, f.ey - 1, f.ex1 - f.ex0, 1); b.fillStyle = C.foam; b.fillRect(f.ex0 - 1 + fl, f.ey - 1.5, f.ex1 - f.ex0 + 1.5, 0.5); }   /* 물에 선 기둥: 물살 테두리 */
      } }
    }
    ground(b, w, x, y, pal, e) {
      const t = RGT(x, y), [sx, sy] = this.toBuf(x, y), v = hash(x, y);
      const fill = (c) => { b.fillStyle = c; b.fillRect(sx, sy, TS, TS); };
      const dot = (c, dx, dy, ww = 1, hh = 1) => { b.fillStyle = c; b.fillRect(sx + dx, sy + dy, ww, hh); };
      switch (t) {
        case T.GRASS: case T.FLOOR: {
          fill(t === T.FLOOR ? pal.floor[v < 0.5 ? 0 : 1] : pal.g[Math.floor(v * 3)]);
          for (let k = 0; k < 3; k++) { const a = hash(x, y, k + 3); dot(pal.g2, Math.floor(a * 14), Math.floor(hash(x, y, k + 9) * 14), 1, 2); }
          if (pal.blossom && v > 0.93) dot(pal.blossom, 7, 7, 2, 2);
          break;
        }
        case T.DIRT: case T.GRAVEL: fill(C.dirt[Math.floor(v * 3)]); dot("#b38a55", Math.floor(v * 12), Math.floor(hash(x, y, 4) * 12), 2, 1); break;
        case T.SAND: fill(C.sand[Math.floor(v * 3)]); dot("#d4bd7f", Math.floor(v * 13), Math.floor(hash(x, y, 5) * 13)); break;
        case T.PAVE: fill(C.pave[(x + y) & 1]); b.fillStyle = C.paveL; b.fillRect(sx, sy, TS, 1); b.fillRect(sx, sy, 1, TS); break;
        case T.WASTE: fill(C.waste[v < 0.5 ? 0 : 1]); if (v > 0.85 && w.war.active) dot("#c2452e", 6, 8, 2, 1); break;
        case T.FIELD: fill(C.field); dot("#7a5230", 0, 5, TS, 1); dot("#7a5230", 0, 11, TS, 1); break;
        case T.BRIDGE: fill(C.bridge); for (let k = 0; k < TS; k += 4) dot(C.bridge2, 0, k, TS, 1); break;
        case T.WATER: case T.DEEP: {
          fill(t === T.DEEP ? C.deep : C.water);
          const ph = Math.floor(this.t * 2 + v * 8) % 8;
          dot(C.water2, ph * 2, 4 + Math.floor(v * 6), 4, 1);
          const up = RGT(x, y - 1);
          if (up !== T.WATER && up !== T.DEEP && up !== T.BRIDGE) { dot(C.foam, 0, 0, TS, 1); if ((Math.floor(this.t * 3) + x) % 3 === 0) dot(C.foam, 3, 1, 5, 1); }
          break;
        }
        case T.CLIFF: {
          const below = RGT(x, y + 1);
          fill(v < 0.5 ? C.cliffTop : C.cliffTop2);
          dot("#b89a70", Math.floor(v * 10), 3, 4, 1); dot("#8a7150", Math.floor(hash(x, y, 2) * 10), 9, 3, 1);
          if (below !== T.CLIFF) { b.fillStyle = C.cliffFace; b.fillRect(sx, sy + 7, TS, 9); b.fillStyle = C.cliffFace2; b.fillRect(sx + 2 + Math.floor(v * 6), sy + 9, 3, 6); b.fillRect(sx + 9, sy + 8, 2, 7); b.fillStyle = C.cliffLine; b.fillRect(sx, sy + 7, TS, 1); }
          break;
        }
      }
      // 밭
      const f = e.farm[x + "," + y];
      if (f) {
        b.fillStyle = f.watered === w.day ? C.wet : C.tilled; b.fillRect(sx + 1, sy + 1, TS - 2, TS - 2);
        b.fillStyle = "rgba(0,0,0,0.18)"; for (let k = 3; k < TS; k += 4) b.fillRect(sx + 1, sy + k, TS - 2, 1);
      }
    }
    /** 옛 유적의 조각 하나 (tools/art_bld/relic_gen.py). 그림자는 발치에 */
    relic(b, q) {
      const m = OBJT.meta && OBJT.meta[q.p]; if (!m) return; const [sx, sy] = this.toBuf(q.x, q.y), by = sy + 15, dw = m.w / RES, dh = m.h / RES;
      b.fillStyle = C.shadow; for (const [ox, r] of q.p === "rl_arch" ? [[-20, 13], [20, 13]] : q.p === "rl_pair" ? [[-17, 9], [17, 9]] : [[0, dw / 2 + 1]]) { b.beginPath(); b.ellipse(sx + ox + 1.5, by - 0.5, r, 2.5, 0, 0, Math.PI * 2); b.fill(); }
      const x = Math.round((sx - dw / 2) * RES) / RES;
      if (!q.flip) { b.drawImage(OBJT.img[q.p], x, by - dh, dw, dh); return; }
      b.save(); b.translate(x + dw, 0); b.scale(-1, 1); b.drawImage(OBJT.img[q.p], 0, by - dh, dw, dh); b.restore();
    }
    object(b, w, x, y, o, pal) {
      if (o === O.RUIN && !G.inRealm(x + 0.5, y + 0.5)) return;   /* 마계 밖의 유적은 relic이 그린다 */
      if (!this.oldOnly && (o === O.SITE || (o >= O.WELL && o <= O.STONEWV)) && G.buildSites().some((q) => q.kind === "dev" && q.fac !== "bridge" && q.at[0] === x && q.at[1] === y)) return;   /* 짓는 중인 칸은 siteWork가 그린다 */
      if (o === O.BENCH) { if (root.Play && G.objAt(w, x - 1, y) !== o) root.Play.drawBench(this, b, w); return; }   /* 집 옆의 작업대 (두 칸) */
      const [sx, sy] = this.toBuf(x, y), cx = sx + 8, by = sy + 14, v = hash(x, y);
      const sh = (r) => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx, by, r, r * 0.35, 0, 0, Math.PI * 2); b.fill(); };
      const blob = (c, ox, oy, r) => { b.fillStyle = c; b.beginPath(); b.arc(cx + ox, by + oy, r, 0, Math.PI * 2); b.fill(); };
      if ((o === O.ROCK || o === O.RUIN) && G.inRealm && G.inRealm(x + 0.5, y + 0.5)) {   /* 마계 땅: 들판 바위 · 유적 대신 마계 바위 · 장식 (tools/art_bld/realm_deco_gen.py) */
        const pick = o === O.ROCK ? ["r_rock1", "r_rock2", "r_spire", "r_crystal", "r_rock2"] : ["r_tree", "r_totem", "r_skulls", "r_vent"], im = realmImg(pick[Math.floor(v * pick.length) % pick.length]);
        if (im) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx + 1, by, Math.max(4, im.width / RES / 2), 2, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, cx, by + 1); return; }
      }
      if ((o === O.OAK || o === O.PINE || o === O.APPLE) && G.scorched(w, x, y)) { const im = realmImg("r_tree"); if (im) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx + 1, by, 7, 2.5, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, cx, by + 1); return; } }   /* 불에 탄 나무 */
      const ready = G.forageReady(w, x, y);
      if (ART && (o === O.OAK || o === O.APPLE || o === O.PINE || o === O.BUSH || o === O.ROCK || o === O.STUMP)) {
        const s = propSprite(o, 1 + Math.floor(v * 5), w.season, o === O.BUSH ? G.berryReady(w, x, y) : ready);
        if (s.sh) { b.save(); b.globalAlpha = Math.min(1, SUN.a); b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx + (SUN.R - 14) * 0.12, by + 1 + (SUN.Dn - 8) * 0.12, s.sh.rx * (1 + 0.35 * SUN.len), s.sh.ry + 0.5 + 0.6 * SUN.len, 0, 0, Math.PI * 2); b.fill(); b.restore(); }   // 해에 따라 그림자가 비키고 늘어난다
        if (s.hi) b.drawImage(s.c, cx - s.ax, by + 1 - s.ay, s.c.width / RES, s.c.height / RES); else b.drawImage(s.c, cx - s.ax, by + 1 - s.ay);
        return;
      }
      if (o === O.DECOR) {   // 건물 곁 살림살이: 옆 건물 종류에 어울리는 것 2~3개를 앞뒤로 엇갈려, 발치마다 그림자
        if (!DECOR.meta) return;
        const nb = [[x + 1, y], [x - 1, y], [x, y - 1]].map(([u, v]) => (MAP.inb(u, v) ? MAP.solid[MAP.I(u, v)] : -1)).find((k) => k >= 0), kind = nb >= 0 ? MAP.buildings[nb].kind : "house"; if (nb >= 0 && G.wrecked(w, MAP.buildings[nb])) return;   /* 무너진 집 곁 살림은 함께 탔다 */
        let list = DECOR_KIND[kind] || DECOR_KIND.house; if (w.season === "겨울") list = list.filter((it) => !FLOWERS.has(it));
        const rnd = (k) => (hash(x * 131 + k, y * 97 + k * 7, 64) + hash(y + k * 13, x + 5, 65)) % 1;   // 가까운 칸끼리도 고르게
        const n = 2 + (rnd(1) < 0.4 ? 1 : 0), picks = [];
        for (let k = 0; k < n * 3 && picks.length < n; k++) { const it = list[Math.floor(rnd(10 + k) * list.length) % list.length]; if (!picks.includes(it) && DECOR.meta[it]) picks.push(it); }
        const side = MAP.inb(x + 1, y) && MAP.solid[MAP.I(x + 1, y)] >= 0 ? -1 : 1;   // 건물 반대쪽으로 펼친다
        picks.map((it, k) => ({ it, ox: (k === 0 ? 0 : k === 1 ? 6 : -3) * side + (rnd(20 + k) * 2 - 1), oy: k === 0 ? -3 : k === 1 ? 1 : 3 }))
          .sort((a, c) => a.oy - c.oy)
          .forEach(({ it, ox, oy }) => { const m = DECOR.meta[it], dw = m.w / RES, dh = m.h / RES, fx = cx + ox, fy = by + oy;
            b.fillStyle = C.shadow; b.beginPath(); b.ellipse(fx + 1, fy, Math.max(3, dw / 2), 1.6, 0, 0, Math.PI * 2); b.fill();
            b.drawImage(DECOR.img[it], Math.round((fx - dw / 2) * RES) / RES, Math.round((fy + 1 - dh) * RES) / RES, dw, dh); });
        return;
      }
      const PIC = { [O.TENT]: "tent", [O.SIGN]: "sign", [O.MOUND]: "mound", [O.SHROOM]: "shroom", [O.HERB]: ready ? "herb" : "herb_small", [O.FLOWER]: "flower" + Math.floor(v * 8) }[o];
      const SP = root.Spr16;
      if (SP && [O.HERB, O.SHROOM, O.FLOWER, O.TENT, O.SIGN, O.MOUND].includes(o)) {
        let s = null;
        if ((o === O.SHROOM && !ready) || (o === O.FLOWER && (w.season === "겨울" || !ready))) return;
        const pic = OBJT.meta && OBJT.meta[PIC];
        if (pic) s = null;
        else if (o === O.HERB) s = SP.obj(ready ? "herb" : "herbSmall");
        else if (o === O.SHROOM) { if (!ready) return; s = SP.obj("shroom"); }
        else if (o === O.FLOWER) { if (w.season === "겨울" || !ready) return; s = SP.obj("flower", Math.floor(v * 4)); }
        else s = SP.obj({ [O.TENT]: "tent", [O.SIGN]: "sign", [O.MOUND]: "mound" }[o]);
        if (o === O.TENT) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx, by + 1, 9, 2.5, 0, 0, Math.PI * 2); b.fill(); }
        if (o === O.TENT) this.fires.push([cx + 13, by + 4, x * 31 + y]);   // 천막 앞 모닥불 (밤에 불을 피운다)
        if (pic) objPic(b, PIC, cx, by + 2); else b.drawImage(s.c, cx - s.ax, by + 1 - s.ay);
        if (o === O.MOUND && Math.floor(this.t * 2 + y) % 3 === 0) { b.fillStyle = "#fff6b0"; b.fillRect(cx + 2, by - 7, 1, 1); }
        return;
      }
      if ((o >= O.WELL && o <= O.STONEWV) || o === O.TROUGH || o === O.COOP || o === O.PLOW || o === O.COMPOST) { const sx0 = cx - 8, sy0 = by - 13;
        const tp = o === O.TROUGH ? G.penOfObj(x, y) : null, kind = tp && G.troughOf(w, tp.key) <= 0 ? "trough_empty" : DEV_OBJ()[o], di = devImg(kind);   /* 여물통은 비면 빈 그림 (docs/RANCH.md 4) */
        if ((o === O.PALI || o === O.STONEW || o === O.PALIV || o === O.STONEWV) && this.townWall(b, w, x, y, o, cx, by)) return;
        b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx, by + 1, 8, 2.5, 0, 0, Math.PI * 2); b.fill();
        if (di) { const dw = di.width / RES, dh = di.height / RES; b.drawImage(di, Math.round((cx - dw / 2) * RES) / RES, by + 2 - dh, dw, dh); return; }   /* 장식 그림처럼 RES 2 밀도 */
        devPaint((ox, oy, w2, h2, col) => { b.fillStyle = col; b.fillRect(sx0 + ox, sy0 + oy, w2, h2); }, DEV_OBJ()[o], this.t); return; }   /* 마을 발전 그림 */
      if (o === O.MONUMENT && OBJT.meta && OBJT.meta.monument) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx + 1, by + 1, 9, 2, 0, 0, Math.PI * 2); b.fill(); objPic(b, "monument", cx, by + 2); return; }
      if (o === O.REST || o === O.MONUMENT) { this.restProp(b, w, x, y, o, cx, by, v); return; }
      if (o === O.BED) {   /* 화단에 심은 것 (tools/dot/bed.py) */
        const yk = MAP.yard ? MAP.yard[MAP.I(x, y)] : 0, cold = w.season === "겨울", k = yk === 3 ? (cold ? "bed_h_w" : "bed_h") : cold ? "bed_w" : `bed_${"abc"[yk - 4]}_${{ 봄: 0, 여름: 1, 가을: 2 }[w.season] || 0}`;
        objPic(b, k, cx, by + (yk === 3 ? -1.5 : -2)); return; }
      if (o === O.GATE && objPic(b, G.gateAjar(w, x, y) ? "gate_open" : "gate_shut", cx, by + 2)) return;
      if (ART && o === O.GATE) {   /* 우리 문 (docs/RANCH.md 4-1): 닫히면 널문, 열리면 문짝이 안쪽으로 젖혀진다 */
        const Wd = ART.RAMP.wood, R = (ox, oy, w2, h2, c) => { b.fillStyle = c; b.fillRect(sx + ox, by + oy, w2, h2); };
        if (!G.gateAjar(w, x, y)) {
          R(0, -11, TS, 9, "#2a2226"); R(1, -10, TS - 2, 7, Wd[3]); R(1, -10, TS - 2, 1, Wd[5]);   /* 널 두 장 + 사선 버팀대 하나 */
          R(8, -10, 1, 7, "#2a2226");
          for (let k = 0; k < 7; k++) R(1 + k * 2, -4 - Math.floor(k * 5 / 6), 2, 1, Wd[1]);
        } else { R(0, -11, 3, 14, "#2a2226"); R(1, -10, 1, 12, Wd[3]); R(1, -10, 1, 12, Wd[5]); R(0, -3, 3, 1, "#2a2226"); }   /* 왼쪽 기둥에 붙여 젖힌 문짝 (위에서 본 가는 판) */
        return;
      }
      if (ART && o === O.FENCE) {
        const Wd = ART.RAMP.wood, R = (ox, oy, w2, h2, c) => { b.fillStyle = c; b.fillRect(sx + ox, by + oy, w2, h2); };
        const F = (dx, dy) => [O.FENCE, O.GATE].includes(G.objAt(w, x + dx, y + dy)), up = F(0, -1), dn = F(0, 1), lf = F(-1, 0), rt = F(1, 0), lone = !up && !dn && !lf && !rt;
        if (G.scorched(w, x, y)) { b.fillStyle = "#171210"; const h = 4 + Math.floor(v * 6); b.fillRect(cx - 2, by + 1 - h, 4, h); b.fillStyle = "#3d2f27"; b.fillRect(cx - 1, by + 2 - h, 1, h - 2); if (rt && v > 0.4) { b.fillStyle = "#171210"; b.fillRect(cx + 1, by - 2, 8, 2); b.fillStyle = "#3d2f27"; b.fillRect(cx + 1, by - 2, 7, 0.5); } return; }   /* 타다 남은 말뚝 */
        if (OBJT.meta && OBJT.meta.fence_post) {   /* 그림 조각: 왼 가로대 · 오른 가로대 · 남북 가로대 · 기둥 */
          if (lf || lone) objPic(b, "fence_l", cx - 4, by + 2); if (rt || lone) objPic(b, "fence_r", cx + 4, by + 2);
          if (dn) objPic(b, "fence_v", cx, by + 2 + TS - 5); else objPic(b, "fence_post", cx, by + 2);   /* 남쪽으로 이어지는 칸은 기둥 머리까지 든 세로 조각 */
          return;
        }
        const rail = (x0, w2) => { R(x0, -10, w2, 3, "#2a2226"); R(x0, -5, w2, 3, "#2a2226"); R(x0, -9, w2, 1, Wd[5]); R(x0, -4, w2, 1, Wd[5]); };
        if (lf || lone) rail(0, 8); if (rt || lone) rail(8, 8);   /* 가로대는 이웃 울타리 쪽으로만: 모서리 · 문 옆에서 삐져나오지 않게 */
        if (dn) { R(7, -9, 2, TS, "#2a2226"); R(7.5, -9, 1, TS, Wd[4]); }   /* 남북으로 이어진 칸: 위에서 본 가는 가로대가 다음 기둥까지 (기둥보다 가늘게) */
        const ph = lone || lf || rt ? 14 : 9;   /* 남북으로만 이어진 칸은 기둥을 짧게(기둥 사이 가로대가 보여야 울타리로 읽힌다), 모서리 기둥은 가로 기둥과 같은 키 */
        R(6, -13, 4, ph, "#2a2226"); R(7, -12, 2, ph - 2, Wd[3]); R(7, -12, 1, ph - 2, Wd[5]);
        return;
      }
      switch (o) {
        case O.OAK: case O.APPLE: {
          sh(8); b.fillStyle = C.trunk; b.fillRect(cx - 2, by - 9, 4, 9);
          const lc = pal.leaf[Math.floor(v * 3)];
          blob(pal.leaf[2], 0, -15, 10); blob(lc, -4, -17, 7); blob(lc, 4, -18, 7); blob(lc, 0, -22, 7);
          b.fillStyle = "rgba(255,255,255,0.18)"; b.fillRect(cx - 4, by - 24, 4, 3);
          if (w.season === "겨울") { b.fillStyle = "#f2f6f8"; b.fillRect(cx - 6, by - 28, 12, 3); }
          if (o === O.APPLE && ready) { b.fillStyle = "#d8352a"; for (const [ox, oy] of [[-5, -15], [3, -20], [6, -13], [-1, -24], [-6, -21]]) b.fillRect(cx + ox, by + oy, 2, 2); }
          if (o === O.APPLE && pal.blossom) { b.fillStyle = pal.blossom; for (const [ox, oy] of [[-4, -19], [4, -16], [0, -25]]) b.fillRect(cx + ox, by + oy, 2, 2); }
          break;
        }
        case O.PINE: {
          sh(7); b.fillStyle = C.trunk; b.fillRect(cx - 1, by - 6, 3, 6);
          const lc = w.season === "가을" ? "#3d6b3a" : pal.leaf[2];
          for (let k = 0; k < 3; k++) { b.fillStyle = k % 2 ? lc : "#2c5e33"; b.beginPath(); b.moveTo(cx - 9 + k * 2, by - 5 - k * 7); b.lineTo(cx + 1, by - 18 - k * 7); b.lineTo(cx + 10 - k * 2, by - 5 - k * 7); b.closePath(); b.fill(); }
          if (w.season === "겨울") { b.fillStyle = "#f2f6f8"; b.fillRect(cx - 2, by - 30, 5, 3); b.fillRect(cx - 6, by - 17, 4, 1); }
          break;
        }
        case O.BUSH: sh(6); blob("#3b7d3a", 0, -5, 7); blob("#4b9145", -3, -7, 4); if (G.berryReady(w, x, y)) { b.fillStyle = "#b02a5a"; for (const [ox, oy] of [[-3, -6], [2, -8], [4, -3], [-1, -2]]) b.fillRect(cx + ox, by + oy, 2, 2); } break;
        case O.ROCK: sh(6); blob(C.stoneD, 0, -3, 6); blob(C.stone, -1, -5, 5); b.fillStyle = "#c2c6cc"; b.fillRect(cx - 3, by - 8, 3, 2); break;
        case O.HERB: if (ready) { b.fillStyle = "#2f8a4a"; b.fillRect(cx - 1, by - 7, 2, 7); b.fillStyle = "#7fd08a"; b.fillRect(cx - 4, by - 6, 3, 2); b.fillRect(cx + 1, by - 8, 3, 2); b.fillRect(cx - 2, by - 10, 3, 2); } else { b.fillStyle = "#4f8a4a"; b.fillRect(cx - 1, by - 2, 2, 2); } break;
        case O.SHROOM: if (ready) { b.fillStyle = "#f1e6d0"; b.fillRect(cx - 1, by - 4, 2, 4); b.fillRect(cx + 4, by - 3, 2, 3); b.fillStyle = "#c8382d"; b.fillRect(cx - 3, by - 6, 6, 2); b.fillRect(cx + 3, by - 5, 4, 2); b.fillStyle = "#fff"; b.fillRect(cx - 2, by - 6, 1, 1); } break;
        case O.FLOWER: if (w.season !== "겨울" && ready) { const fc = ["#f2d14a", "#f0f0f0", "#e57ab0", "#9ab4f0"][Math.floor(v * 4)]; b.fillStyle = "#3f8a3a"; b.fillRect(cx - 4, by - 3, 1, 3); b.fillRect(cx + 2, by - 4, 1, 4); b.fillStyle = fc; b.fillRect(cx - 5, by - 5, 3, 2); b.fillRect(cx + 1, by - 6, 3, 2); } break;
        case O.FENCE: { b.fillStyle = C.fenceD; b.fillRect(sx + 2, by - 10, 2, 10); b.fillRect(sx + 12, by - 10, 2, 10); b.fillStyle = C.fence; b.fillRect(sx, by - 8, TS, 2); b.fillRect(sx, by - 4, TS, 2); break; }
        case O.STUMP: b.fillStyle = C.trunk; b.fillRect(cx - 3, by - 4, 6, 4); b.fillStyle = "#c9a26b"; b.fillRect(cx - 3, by - 5, 6, 2); break;
        case O.TENT: sh(9); b.fillStyle = "#b9a77c"; b.beginPath(); b.moveTo(cx - 10, by); b.lineTo(cx, by - 14); b.lineTo(cx + 10, by); b.closePath(); b.fill(); b.fillStyle = "#6b5a3a"; b.fillRect(cx - 2, by - 6, 4, 6); break;
        case O.MOUND: { b.fillStyle = "#26180f"; b.fillRect(cx - 7, by - 5, 14, 6); b.fillStyle = "#8a6038"; b.fillRect(cx - 6, by - 4, 12, 4); b.fillStyle = "#a87a48"; b.fillRect(cx - 4, by - 5, 8, 2);
          if (Math.floor(this.t * 2 + y) % 3 === 0) { b.fillStyle = "#fff6b0"; b.fillRect(cx + 2, by - 7, 1, 1); } break; }
        case O.SIGN: b.fillStyle = C.fenceD; b.fillRect(cx - 1, by - 8, 2, 8); b.fillStyle = C.fence; b.fillRect(cx - 6, by - 14, 12, 7); b.fillStyle = "#5a3d1e"; b.fillRect(cx - 4, by - 12, 8, 1); b.fillRect(cx - 4, by - 10, 6, 1); break;
      }
      // 작물
    }
    /** 곡식 사이에 난 잡초 (잡초 뽑기 일의 대상) */
    weed(b, x, y) {
      const [sx, sy] = this.toBuf(x, y), px = (c, ox, oy) => { b.fillStyle = c; b.fillRect(sx + ox, sy + oy, 1, 1); };
      /* 뾰족한 풀잎 다발: 가운데 잎은 곧게, 양옆은 바깥으로 눕는다. 곡식(청록)과 달리 누런 풀빛 */
      const blades = [[0, 0, 6], [-1, -1, 4], [1, 1, 4], [-2, -1, 2], [2, 1, 2]];
      for (const [bx, by] of [[3, 15], [12, 14]]) {
        for (const [ox, lean, hgt] of blades) for (let k = 0; k < hgt; k++) { const xx = bx + ox + (k >= 2 ? lean : 0); px("#2c3f1c", xx - 1, by - k); px("#2c3f1c", xx + 1, by - k); }
        for (const [ox, lean, hgt] of blades) { for (let k = 0; k < hgt; k++) px(k >= hgt - 1 ? "#c8d25a" : "#7a9e2e", bx + ox + (k >= 2 ? lean : 0), by - k); px("#2c3f1c", bx + ox + (hgt >= 2 ? lean : 0), by - hgt); }
      }
    }
    /** 거두고 남은 그루터기 */
    stubble(b, x, y) { const [sx, sy] = this.toBuf(x, y); for (const [ox, oy] of [[3, 6], [9, 5], [6, 12], [12, 11]]) { b.fillStyle = "#7a5a24"; b.fillRect(sx + ox - 1, sy + oy + 2, 4, 1); b.fillStyle = "#d8b45a"; b.fillRect(sx + ox - 1, sy + oy, 1, 2); b.fillRect(sx + ox + 1, sy + oy - 1, 1, 3); b.fillRect(sx + ox + 2, sy + oy, 1, 2); } }
    crop(b, w, x, y, f) {
      const [sx, sy] = this.toBuf(x, y), c = G.CROPS[f.crop.type], cx = sx + 8, by = sy + 13;
      const st = f.crop.town ? f.crop.g : f.crop.dead ? -1 : Math.min(3, Math.floor((f.crop.g / c.days) * 3 + (f.crop.g >= c.days ? 1 : 0)));
      const ck = st < 0 ? "dead" : `${f.crop.type}_${st}`;
      if (CROPT.meta && CROPT.meta[ck]) { const m = CROPT.meta[ck], dw = m.w / RES, dh = m.h / RES; b.drawImage(CROPT.img[ck], Math.round((cx - dw / 2) * RES) / RES, by + 2 - dh, dw, dh); return; }
      if (root.Spr16) {
        const s = root.Spr16.crop(f.crop.type, st);
        b.drawImage(s.c, cx - s.ax, by + 2 - s.ay);
        if (st === 3 && Math.floor(this.t * 2) % 2) { b.fillStyle = "rgba(255,255,220,0.95)"; b.fillRect(cx + 5, by - 12, 1, 1); }
        return;
      }
      if (st < 0) { b.fillStyle = "#7a6a40"; b.fillRect(cx - 3, by - 4, 6, 4); return; }
      const leaf = "#4f9d3a", dark = "#3a7a2a";
      if (st === 0) { b.fillStyle = leaf; b.fillRect(cx - 1, by - 3, 1, 3); b.fillRect(cx + 1, by - 4, 1, 4); return; }
      if (st === 1) { b.fillStyle = dark; b.fillRect(cx, by - 7, 1, 7); b.fillStyle = leaf; b.fillRect(cx - 3, by - 6, 3, 2); b.fillRect(cx + 1, by - 8, 3, 2); return; }
      if (st === 2) { b.fillStyle = dark; b.fillRect(cx, by - 10, 1, 10); b.fillStyle = leaf; b.fillRect(cx - 4, by - 8, 4, 3); b.fillRect(cx + 1, by - 11, 4, 3); b.fillRect(cx - 3, by - 4, 3, 2); return; }
      const col = { turnip: "#f0f0f0", potato: "#c9a06a", wheat: "#e8c45a", strawberry: "#e0303a", pumpkin: "#e8862a" }[f.crop.type];
      if (f.crop.type === "wheat") { b.fillStyle = "#c9a53a"; for (let k = -4; k <= 4; k += 2) b.fillRect(cx + k, by - 12, 1, 12); b.fillStyle = col; for (let k = -4; k <= 4; k += 2) b.fillRect(cx + k - 1, by - 14, 2, 4); return; }
      b.fillStyle = leaf; b.fillRect(cx - 5, by - 9, 4, 4); b.fillRect(cx + 1, by - 10, 4, 4); b.fillRect(cx - 2, by - 12, 4, 4);
      b.fillStyle = col;
      if (f.crop.type === "pumpkin") { b.fillRect(cx - 4, by - 5, 8, 5); b.fillStyle = "#c46a1a"; b.fillRect(cx - 1, by - 5, 1, 5); }
      else if (f.crop.type === "strawberry") { for (const [ox, oy] of [[-4, -4], [2, -6], [-1, -3], [4, -3]]) b.fillRect(cx + ox, by + oy, 2, 2); }
      else b.fillRect(cx - 3, by - 4, 6, 4);
      if (Math.floor(this.t * 2) % 2) { b.fillStyle = "rgba(255,255,200,0.9)"; b.fillRect(cx + 4, by - 13, 1, 1); }
    }
    building(b, w, bd) {
      if (bd.kind === "tower") return this.tower(b, bd);
      if (ART) return this.building16(b, w, bd);
      const [sx, sy] = this.toBuf(bd.x, bd.y), W = bd.w * TS, H = bd.h * TS;
      const sty = G.styleOf(w, bd);
      const [r1, r2] = sty.roof || ROOF[bd.kind] || ROOF.house, wall = sty.wall || WALL[bd.kind] || WALL.house;
      const wallH = Math.min(18, Math.floor(H * 0.45)), roofBottom = sy + H - wallH;
      b.fillStyle = C.shadow; b.fillRect(sx + 3, sy + H - 2, W, 4);
      // 벽
      b.fillStyle = wall; b.fillRect(sx, roofBottom, W, wallH);
      b.fillStyle = "rgba(0,0,0,0.12)"; b.fillRect(sx, roofBottom, W, 2);
      for (let k = 0; k < W; k += 8) { b.fillStyle = "rgba(0,0,0,0.06)"; b.fillRect(sx + k, roofBottom + 2, 1, wallH - 2); }
      // 문
      const dx = Math.round(W / 2 - 4);
      b.fillStyle = "#4a3020"; b.fillRect(sx + dx, sy + H - 12, 8, 12); b.fillStyle = "#e0b04a"; b.fillRect(sx + dx + 6, sy + H - 6, 1, 1);
      // 창
      b.fillStyle = "#f4dd8c";
      for (let k = 6; k < W - 6; k += 16) if (Math.abs(sx + k - (sx + dx)) > 9) { b.fillRect(sx + k, roofBottom + 5, 6, 5); b.fillStyle = "#6a5032"; b.fillRect(sx + k + 2, roofBottom + 5, 1, 5); b.fillStyle = "#f4dd8c"; }
      // 지붕 (3/4 시점: 위로 솟은 면)
      const top = sy - 8;
      b.fillStyle = r2; b.fillRect(sx - 2, top, W + 4, roofBottom - top + 2);
      b.fillStyle = r1; b.fillRect(sx - 2, top, W + 4, Math.floor((roofBottom - top) * 0.62));
      b.fillStyle = "rgba(255,255,255,0.12)";
      for (let k = top + 3; k < roofBottom - 2; k += 4) b.fillRect(sx - 2, k, W + 4, 1);
      b.fillStyle = "rgba(0,0,0,0.25)"; b.fillRect(sx - 2, roofBottom, W + 4, 2);
      if (w.season === "겨울") { b.fillStyle = "#f2f6f8"; b.fillRect(sx - 2, top, W + 4, 4); }
      if (bd.kind === "market") { for (let k = 0; k < W + 4; k += 6) { b.fillStyle = k % 12 ? "#ffffff" : "#d24a3a"; b.fillRect(sx - 2 + k, roofBottom - 4, 6, 5); } }
      if (bd.kind === "forge") { b.fillStyle = "#5a524a"; b.fillRect(sx + W - 12, top - 8, 6, 10); const k = Math.floor(this.t * 3) % 3; b.fillStyle = "rgba(220,220,220,0.6)"; b.fillRect(sx + W - 11 + k, top - 13 - k * 3, 3, 3); }
      if (bd.kind === "temple") { b.fillStyle = "#e9d36a"; b.fillRect(sx + W / 2 - 1, top - 10, 2, 9); b.fillRect(sx + W / 2 - 4, top - 7, 8, 2); }
      if (bd.kind === "guild") { b.fillStyle = "#5a4a3a"; b.fillRect(sx + 4, top - 10, 1, 11); b.fillStyle = "#c2452e"; b.fillRect(sx + 5, top - 10, 7, 4); }
      // 간판
      const sign = ["tavern", "forge", "temple", "guild", "market", "inn"].includes(bd.kind);
      if (sign) { b.fillStyle = "#6b4a2b"; b.fillRect(sx + dx + 10, roofBottom + 3, 9, 8); b.fillStyle = "#f2e2b8"; b.fillRect(sx + dx + 11, roofBottom + 4, 7, 6); bd._signAt = [sx + dx + 14.5, roofBottom + 7.5]; }
      const p = w.player;
      if (sty.scaffold) { // 공사 중: 비계
        b.fillStyle = "#8a6238"; for (let k = -2; k <= W; k += 12) b.fillRect(sx + k, top - 4, 2, H + 6); b.fillRect(sx - 3, roofBottom - 2, W + 6, 2); b.fillRect(sx - 3, top + 6, W + 6, 2);
        b.fillStyle = "#e8c04a"; b.fillRect(sx + W / 2 - 6, sy + H - 20, 12, 4); b.fillStyle = "#26180f"; b.fillRect(sx + W / 2 - 4, sy + H - 19, 2, 2); b.fillRect(sx + W / 2 + 2, sy + H - 19, 2, 2);
      }
      const ex = G.ext(w);
      if ((BKIND[bd.kind] || {}).chimney) this.chimneySmoke(b, w, bd, sx + Math.round(W * 0.7), top + 2);
      if (bd.kind === "inn" && p && p.home === bd.town && ex.stations && ex.stations.workbench === bd.town) {
        const wx = sx + W + 3, wy = sy + H - 9; // 집 오른쪽의 작업대
        b.fillStyle = C.shadow; b.fillRect(wx, wy + 9, 14, 2);
        b.fillStyle = "#26180f"; b.fillRect(wx - 1, wy - 1, 16, 6); b.fillStyle = "#b07a44"; b.fillRect(wx, wy, 14, 4); b.fillStyle = "#d29a5c"; b.fillRect(wx, wy, 14, 1);
        b.fillStyle = "#7a5230"; b.fillRect(wx + 1, wy + 4, 2, 6); b.fillRect(wx + 11, wy + 4, 2, 6);
        b.fillStyle = "#9aa0a8"; b.fillRect(wx + 3, wy - 2, 4, 2); b.fillStyle = "#8a6a3a"; b.fillRect(wx + 9, wy - 3, 1, 3);
      }
    }
    building16(b, w, bd) {
      const [sx, sy] = this.toBuf(bd.x, bd.y), W = bd.w * TS, H = bd.h * TS, sty = G.styleOf(w, bd), gone = G.ruined(w, bd), q = gone ? G.burnOf(bd) : null, s = buildingSprite(w, bd, sty, gone && !(q && q.t < G.BURN.fall)), mend = gone && !q ? G.mending(w, bd) : null;
      if (s.full) groundShadow(b, sx - s.ax, sy + H - s.ay, s.full.width / RES, s.full.height / RES);
      else { b.fillStyle = C.shadow; for (let k = 0; k < 4; k++) b.fillRect(sx + 2 + k, sy + H - 1 + k, W, 1); }
      const hc = s.full ? null : buildingCanvas(s);
      if (s.full) {
        const other = q && q.t >= 0 || mend !== null ? buildingSprite(w, bd, sty, !(gone && !(q && q.t < G.BURN.fall))) : null, whole = other && (q && q.t < G.BURN.fall ? s : other), wreck = other && (whole === s ? other : s);   /* 타는 집과 고치는 집은 두 그림을 섞는다 */
        const BF = other && other.full && q ? burnFrame(q, whole, wreck, G.BURN.fall, G.BURN.dur) : null, pic = BF ? BF.c : other && other.full ? mendFrame(whole, wreck, mend) : s.full;
        b.drawImage(pic, sx - s.ax, sy + H - s.ay, s.full.width / RES, s.full.height / RES);
        if (gone) this.ruinFx(b, w, bd, q, BF, sx - s.ax, sy + H - s.ay, s.full.width, s.full.height);
      }
      else if (hc) b.drawImage(hc, sx - s.ax, sy + H - s.ay, s.c.width, s.c.height); else b.drawImage(s.c, sx - s.ax, sy + H - s.ay);
      const top = sy + H - s.ay;
      bd._signAt = [sx + W / 2, top - 4];
      const p = w.player;
      const fx = gone ? null : G.buildSites().find((q) => (q.kind === "job" || q.kind === "fix") && q.town === bd.town && q.lot.hid === bd.hid && bd.kind === "house"), FS = fx && G.siteOf(w, fx.key);
      if (FS) {
        const J = FS.src, m = J.kind === "expand" ? J.mod : null, nb = m ? { ...bd, w: bd.w + (m.dw || 0) } : bd, s2 = buildingSprite(w, nb, m ? sty : { ...sty, [J.kind + "Key"]: J.style }), pic = s2.full || s2.c, d = s2.full ? RES : 1, h = pic.height / d, up = Math.round(h * FS.k * RES) / RES, x2 = sx + (m ? (m.dx || 0) * TS : 0);
        if (up > 0) { b.save(); b.beginPath(); b.rect(x2 - 30, sy + H - s2.ay + h - up, pic.width / d + 60, up); b.clip(); b.drawImage(pic, x2 - s2.ax, sy + H - s2.ay, pic.width / d, h); b.restore(); }
      }
      if (sty.scaffold || mend !== null || FS) this.scaffold(b, sx, sy + H, W, sy + H - top);
      if (gone || (w.towns[bd.town] || {}).fallen) return;   /* 사람이 없는 집: 굴뚝 연기도 없다 */
      if ((BKIND[bd.kind] || {}).chimney) {   // 그림에 굴뚝이 있으면 그 꼭대기에서, 없으면 연기도 없다
        if (s.chim) this.chimneySmoke(b, w, bd, Math.round(sx - s.ax + s.chim[0]), Math.round(sy + H - s.ay + s.chim[1]));
        else if (!s.full) this.chimneySmoke(b, w, bd, sx + Math.round(W * 0.7), top + 2);
      }
    }
    /** 짓는 중인 것: 땅에서부터 지은 만큼 올라온다. 고쳐 짓는 것이면 아직 안 고친 윗부분은 예전 모습 그대로 */
    siteWork(b, w, s) {
      const S = G.siteOf(w, s.key); if (!S || s.fac === "bridge") return; const cut = (x0, y0, w0, h0, f) => { if (h0 <= 0) return; b.save(); b.beginPath(); b.rect(x0, y0, w0, h0); b.clip(); f(); b.restore(); }, rise = (x0, y0, w0, h0, f) => { if (h0 <= 0) return; b.save(); b.beginPath(); for (let i = 0; i * 4 < w0; i++) { const d = S.k >= 1 ? 0 : Math.min(h0, [0, 2, 1, 3, 0.5, 2.5][i % 6]); b.rect(x0 + i * 4, y0 + d, 4, h0 - d); } b.clip(); f(); b.restore(); };   /* rise: 윗선이 들쭉날쭉한 채로 올라온다 */
      if (s.kind === "house") {
        const L = s.lot, bd = { id: -1, town: s.town, kind: "house", name: "", x: L.x, y: L.y, w: L.w, h: L.h, hid: L.hid, door: [L.x + Math.floor(L.w / 2), L.y + L.h] }, [sx, sy] = this.toBuf(L.x, L.y), W = L.w * TS, by = sy + L.h * TS, sp = buildingSprite(w, bd, G.styleOf(w, bd)), pic = sp.full || sp.c, d = sp.full ? RES : 1, h = pic.height / d, up = Math.round(h * S.k * RES) / RES;
        b.fillStyle = "#2e2119"; b.fillRect(sx - 1, by - 9, W + 2, 10); b.fillStyle = "#8a6a44"; b.fillRect(sx, by - 8, W, 8); b.fillStyle = "#a98556"; b.fillRect(sx, by - 8, W, 1.5); b.fillStyle = "#6e5234"; for (let i = 0; i < W; i += 7) b.fillRect(sx + i + (i % 3), by - 4 + (i % 2), 3, 0.5);   /* 다져 놓은 집터 */
        rise(sx - 20, by - sp.ay + h - up, W + 40, up, () => b.drawImage(pic, sx - sp.ax, by - sp.ay, pic.width / d, h)); this.scaffold(b, sx, by, W, Math.max(30, sp.ay)); return;
      }
      if (s.kind !== "dev") return;
      const [x, y] = s.at, [sx, sy] = this.toBuf(x, y), cx = sx + 8, by = sy + 14, k = Math.max(0, Math.min(1, S.k * s.n - s.i)), old = MAP.obj[MAP.I(x, y)], im = devImg(DEV_OBJ()[s.o]), H = s.fac === "wall" ? 28 : im ? im.height / RES : 30, up = Math.round(H * k * RES) / RES, line = by + 2 - up;
      if (old && old !== O.SITE && old !== s.o) { this.oldOnly = true; cut(cx - 40, by - 70, 80, line - by + 70, () => this.object(b, w, x, y, old)); this.oldOnly = false; }
      if (s.fac === "wall") rise(cx - 9, line, 18, up + 2, () => this.townWall(b, w, x, y, s.o, cx, by));
      else { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx, by + 1, 14, 3, 0, 0, Math.PI * 2); b.fill(); if (im) rise(cx - 40, line, 80, up, () => b.drawImage(im, Math.round((cx - im.width / RES / 2) * RES) / RES, by + 2 - H, im.width / RES, H)); }
      const W = s.fac === "wall" ? 14 : im ? Math.min(34, im.width / RES) : 24; this.scaffold(b, cx - W / 2, by + 2, W, s.fac === "wall" ? 30 : H + 4);
    }
    /** 비계: 통나무 기둥 · 널 발판 · 사다리 (집 공사와 무너진 집 고치기) */
    scaffold(b, sx, by, W, h) {
      const n = Math.max(2, Math.round(W / 26)), px = (x, y, w0, h0, c) => { b.fillStyle = c; b.fillRect(Math.round(x * RES) / RES, Math.round(y * RES) / RES, w0, h0); }, rows = [0.34, 0.66].map((k) => by - h * k), top = by - h * 0.82;
      for (let i = 0; i <= n; i++) { const x = sx - 3 + (W + 3) * i / n; px(x, by, 4, 1, "rgba(30,24,20,0.35)"); px(x - 0.5, top, 3, by - top + 0.5, "#2e2119"); px(x, top + 0.5, 1, by - top - 0.5, "#b98a56"); px(x + 1, top + 0.5, 1, by - top - 0.5, "#7a5734"); }
      for (const y of rows) { px(sx - 5.5, y - 0.5, W + 11, 4, "#2e2119"); px(sx - 5, y, W + 10, 1.5, "#d0a26a"); px(sx - 5, y + 1.5, W + 10, 1.5, "#8f6840"); for (let x = sx + 5; x < sx + W; x += 13) px(x, y, 0.5, 3, "#5e4229"); }
      const lx = sx + W * 0.62; for (const o of [0, 5]) { px(lx + o - 0.5, rows[0] - 3, 2, by - rows[0] + 3, "#2e2119"); px(lx + o, rows[0] - 2.5, 1, by - rows[0] + 2, "#c4965e"); } for (let y = rows[0] + 1; y < by - 2; y += 4) px(lx + 1, y, 4, 1, "#a87a48");
    }
    /** 불이 번진 땅을 바닥에 깐다. 타는 동안에는 불길이 지나가는 자리에 잔불이 선다 */
    burnt(b, w, x0, x1, y0, y1) {
      const F = G.fires(w, G.burntTown(w, (x0 + x1) / 2, (y0 + y1) / 2)); if (!F) return; let left = 2, again = 1; const step = (q) => { const g = G.fireGrow(q.src); return g[1] ? Math.round(g[0] * 40) : g[0] < 1 ? "-" : (G.burnOf(q.src) ? "+" : "") + (G.ruined(w, q.src) ? "r" : ""); };
      for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
        const L = F.L.filter((q) => q.box[2] > cx * CH && q.box[0] < cx * CH + CH && q.box[3] > cy * CH && q.box[1] < cy * CH + CH); if (!L.length) continue;
        const id = cx + "," + cy, key = `${F.key}|${w.season === "겨울" ? Math.min(2, w.day - F.day) : "."}|${Math.max(0, w.day - F.day - 10)}|${L.map(step).join("")}`; let c = BURNT.get(id);
        if (!c ? left > 0 && left-- : c.key !== key && this.t - c.t > 0.4 && again > 0 && again--) { c = Object.assign(burntPaint(w, cx, cy, { L, day: F.day }), { key, t: this.t }); if (BURNT.size > 60) BURNT.clear(); BURNT.set(id, c); }
        if (!c) continue; const [sx, sy] = this.toBuf(cx * CH, cy * CH); b.drawImage(c.c, sx, sy, CPX, CPX);
        if (c.flames.length && root.PFX) { b.save(); b.setTransform(1, 0, 0, 1, 0, 0); for (const [u, y, v, seed] of c.flames) { const at = v + Math.min(1, this.t - c.t) * 7, h = at < 0 ? 0 : at < 8 ? at / 8 : Math.max(0, 1 - (at - 8) / 34); if (h > 0.08) root.PFX.flame(b, Math.round(sx * RES) + u, Math.round(sy * RES) + y, 5 + 13 * h, 1 + 2.4 * h, this.t, seed, h > 0.6 ? 2 : 1); } b.restore(); }
      }
    }
    /** 타는 집의 불꽃과 연기, 내려앉을 때의 먼지, 무너진 뒤 며칠 피어오르는 연기. x · y · W · H는 그림 자리 */
    ruinFx(b, w, bd, q, BF, x, y, W, H) {
      const FX = root.PFX, t = this.t, seed = (bd.x * 31 + bd.y * 17) % 997, X = Math.round(x * RES), Y = Math.round(y * RES), twn = w.towns[bd.town]; if (!FX) return;
      b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
      if (BF) {
        const { fall, dur } = G.BURN, p = q.t / (fall * 0.86) * 1.12, down = q.t - fall; let hot = 0;
        BF.tops.forEach(([u, v, o], i) => {
          const h = Math.max(0, Math.min(1, (p - o) * 5)) * (down < 0 ? 1 : Math.max(0, 1 - down / (dur - fall))), yy = Y + v + (down < 0 ? 0 : Math.min(H - 14 - v, 260 * down * down)); if (h < 0.05) return; hot = Math.max(hot, h);
          FX.flame(b, X + u, yy + 6, 12 + 26 * h * (0.7 + 0.5 * hash(seed, i, 9)), 2.5 + 4 * h, t, seed + i * 11, h > 0.5 ? 3 : 2);
          if (i % 2 === 0) sootPlume(b, X + u, yy - 16, t, seed + i, h);
        });
        if (hot > 0.1) this.fires.push([(X + W / 2) / RES, (Y + H * 0.55) / RES, seed, "blaze"]);
        if (down > 0 && down < 1.6) for (let i = 0; i < 14; i++) { const s = down / 1.6, side = (i / 13 - 0.5) * 2, c = cloud(Math.round((4 + 12 * hash(seed, i, 41)) * (0.6 + 0.9 * Math.sqrt(s))), Math.max(1, Math.round(s < 0.4 ? 9 : 9 - (s - 0.4) * 14)), i & 3, DUST); b.drawImage(c, Math.round(X + W / 2 + side * (W * 0.42 + 46 * Math.sqrt(s)) - c.width / 2), Math.round(Y + H - 4 - 10 * hash(seed, i, 47) - s * 34 * hash(seed, i, 43) - c.height / 2)); }   /* 흙먼지가 양옆으로 퍼진다 */
      } else if (!(q && q.t < 0)) {   /* 무너진 지 사흘까지는 잔불에서 연기가 난다 */
        const age = w.day - (twn.ruinDay ?? -9); if (age >= 0 && age < 4 && hash(bd.x, bd.y, 3) < 0.9 - age * 0.22) { sootPlume(b, X + W * (0.3 + 0.4 * hash(seed, 2)), Y + H * 0.42, t, seed, 0.75 - age * 0.14, 6); if (age < 1) FX.flame(b, X + W * (0.3 + 0.4 * hash(seed, 8)), Y + H * 0.62, 11, 2.6, t, seed, 2); }
      }
      b.restore();
    }
    interior(b, w, bd, wallOnly) {
      this._w = w;
      const sty = G.styleOf(w, bd), [sx, sy] = this.toBuf(bd.x, bd.y), Wd = bd.w * TS, Hd = bd.h * TS, wall = sty.wall || WALL[bd.kind] || WALL.house;
      if (wallOnly) return this.backWall(b, bd, sx, sy, Wd, Hd, wall);
      const RM = roomOf(bd.kind), fim = RM && roomPic("floor_" + RM.floor);
      if (fim) {
        tileFill(b, fim, sx, sy + TS, Wd, Hd - TS);
        b.fillStyle = "rgba(24,14,16,0.45)"; b.fillRect(sx, sy + TS, Wd, 1); b.fillStyle = "rgba(24,14,16,0.2)"; b.fillRect(sx, sy + TS + 1, Wd, 1.5);   /* 벽 밑 그늘 */
        const cp = sty.floor && sty.floor[0]; if (cp) { b.fillStyle = INK16; b.fillRect(sx + 7.5, sy + TS + 5.5, Wd - 15, Hd - TS - 11); b.fillStyle = cp; b.fillRect(sx + 8, sy + TS + 6, Wd - 16, Hd - TS - 12); b.fillStyle = shade(cp, 0.25); b.fillRect(sx + 10, sy + TS + 8, Wd - 20, 1); b.fillRect(sx + 10, sy + Hd - 9, Wd - 20, 1); }
        return;
      }
      if (ART) { // 널마루(또는 돌바닥): 4px 널 줄, 이음매가 엇갈린다
        const stone = !sty.floor && (bd.kind === "temple" || bd.kind === "forge" || bd.kind === "tower"), R = stone ? ART.RAMP.stone : ART.RAMP.wood, carpet = sty.floor && sty.floor[0];
        for (let y = TS; y < bd.h * TS; y++) for (let k = 0; k < Wd; k++) {
          const row = Math.floor(y / 4), v = y % 4, seam = (k + row * 7) % (stone ? 8 : 20) === 0;
          b.fillStyle = v === 3 || seam ? R[2] : v === 0 ? R[stone ? 5 : 6] : R[stone ? 4 : 5];
          b.fillRect(sx + k, sy + y, 1, 1);
        }
        if (carpet) { b.fillStyle = carpet; b.fillRect(sx + 8, sy + TS + 6, Wd - 16, Hd - TS - 12); b.fillStyle = shade(carpet, 0.25); b.fillRect(sx + 10, sy + TS + 8, Wd - 20, 1); b.fillRect(sx + 10, sy + Hd - 8, Wd - 20, 1); }
        return;
      }
      const plank = sty.floor ? sty.floor : bd.kind === "temple" || bd.kind === "tower" ? ["#d8d0c0", "#cdc4b2"] : bd.kind === "forge" ? ["#8a8478", "#7d776c"] : ["#b98a58", "#ad7f50"];
      for (let ry = 1; ry < bd.h; ry++) for (let k = 0; k < bd.w * 2; k++) { b.fillStyle = plank[(k + ry) & 1]; b.fillRect(sx + k * 8, sy + ry * TS, 8, TS); }
      b.fillStyle = "rgba(0,0,0,0.12)"; for (let ry = 1; ry < bd.h; ry++) b.fillRect(sx, sy + ry * TS, Wd, 1);
    }
    backWall(b, bd, sx, sy, Wd, Hd, wall) {
      const RM = roomOf(bd.kind), wk = this._w && G.styleOf(this._w, bd).wallKey, wim = RM && RM.wall && (roomPic("wall_" + wk) || roomPic("wall_" + RM.wall));
      if (wim) {   /* 벽 조각(높이 52) + 벽걸이, 양옆 벽 · 위 테두리 */
        tileFill(b, wim, sx, sy - 10, Wd, TS + 10);
        const FL = this._w && G.floorOf ? G.floorOf(this._w, bd) : 0;   /* 위층 벽걸이는 deco_up[층-1] */
        for (const [k, tx, dy = 0] of (FL ? (RM.deco_up || [])[FL - 1] : RM.deco) || []) { const im = roomPic(k + "_" + bd.el) || roomPic(k); if (im) b.drawImage(im, Math.round((sx + tx * TS - im.width / RES / 2) * RES) / RES, sy + dy / RES, im.width / RES, im.height / RES); }
        const L = roomPic("side_l"), R2 = roomPic("side_r"), cap = roomPic("cap");
        if (L) tileFill(b, L, sx - L.width / RES, sy - 10, L.width / RES, Hd + 11); if (R2) tileFill(b, R2, sx + Wd, sy - 10, R2.width / RES, Hd + 11);
        if (cap) { const e = L ? L.width / RES : 0; tileFill(b, cap, sx - e, sy - 10 - cap.height / RES, Wd + e * 2, cap.height / RES); }
        return;
      }
      if (ART) {
        const K = BKIND[bd.kind] || BKIND.house, M = ART.MAT[(this._w && G.styleOf(this._w, bd).wallKey) || K.wall] || ART.MAT.plaster, Tm = ART.MAT.timber, Gl = ART.MAT.glass;
        for (let y = -10; y < TS; y++) for (let k = 0; k < Wd; k++) {
          const u = k, v = y + 10; let c = M[3];
          if (M === ART.MAT.plank) c = u % 5 === 0 ? M[1] : u % 5 === 1 ? M[5] : M[3];
          else if (M === ART.MAT.log) c = v % 5 === 4 ? M[1] : v % 5 === 0 ? M[5] : M[3];
          else if (M === ART.MAT.stone || M === ART.MAT.brick) { const row = Math.floor(v / 5), kk = (u + (row % 2) * 4) % 8; c = v % 5 === 4 || kk === 0 ? M[1] : v % 5 === 0 ? M[5] : M[3]; }
          else c = hash(sx + k >> 2, y >> 2, 5) < 0.08 ? M[2] : M[3];
          b.fillStyle = c; b.fillRect(sx + k, sy + y, 1, 1);
        }
        if (bd.kind === "tower") { // 마탑: 돌 걸레받이, 속성 빛이 새는 좁은 아치 창 둘, 가운데 벽에 새긴 마법진
          const glow = ((window.MAGIC_EL || {})[bd.el] || {}).color || "#ffe9a8", lit = shade(glow, 0.35), dim = shade(glow, -0.3), St = ART.MAT.stone;
          b.fillStyle = St[1]; b.fillRect(sx, sy + TS - 3, Wd, 3); b.fillStyle = St[4]; b.fillRect(sx, sy + TS - 3, Wd, 1);
          for (const k of [6, Wd - 12]) {
            b.fillStyle = INK16; b.fillRect(sx + k - 1, sy - 7, 8, 13); b.fillRect(sx + k, sy - 8, 6, 1);
            b.fillStyle = dim; b.fillRect(sx + k, sy - 6, 6, 11); b.fillRect(sx + k + 1, sy - 7, 4, 1);
            b.fillStyle = glow; b.fillRect(sx + k + 1, sy - 5, 4, 9);
            b.fillStyle = lit; b.fillRect(sx + k + 1, sy - 5, 1, 4); b.fillRect(sx + k + 2, sy - 6, 2, 1);
            b.fillStyle = St[1]; b.fillRect(sx + k, sy + 5, 6, 1);
          }
          const cx = sx + (Wd >> 1), cy = sy - 1;
          const ring = [[-2, -5], [-1, -5], [0, -5], [1, -5], [-4, -4], [-3, -4], [2, -4], [3, -4], [-5, -3], [4, -3], [-5, -2], [4, -2], [-6, -1], [5, -1], [-6, 0], [5, 0], [-5, 1], [4, 1], [-5, 2], [4, 2], [-4, 3], [-3, 3], [2, 3], [3, 3], [-2, 4], [-1, 4], [0, 4], [1, 4]];
          b.fillStyle = dim; for (const [ox, oy] of ring) b.fillRect(cx + ox, cy + oy, 1, 1);
          b.fillStyle = glow; for (const [ox, oy] of [[-1, -3], [0, -3], [-3, -1], [2, -1], [-1, 2], [0, 2], [-1, -1], [0, -1], [-1, 0], [0, 0]]) b.fillRect(cx + ox, cy + oy, 1, 1);
          b.fillStyle = lit; b.fillRect(cx - 1, cy - 1, 1, 1);
          b.fillStyle = INK16; b.fillRect(sx - 2, sy - 11, 2, Hd + 13); b.fillRect(sx + Wd, sy - 11, 2, Hd + 13); b.fillRect(sx - 2, sy - 11, Wd + 4, 1);
          b.fillStyle = M[1]; b.fillRect(sx - 1, sy - 10, 1, Hd + 11); b.fillRect(sx + Wd, sy - 10, 1, Hd + 11);
          return;
        }
        b.fillStyle = Tm[2]; b.fillRect(sx, sy + TS - 3, Wd, 3); b.fillStyle = Tm[4]; b.fillRect(sx, sy + TS - 3, Wd, 1); // 걸레받이
        for (let k = 8; k < Wd - 10; k += 24) { // 창
          b.fillStyle = Tm[2]; b.fillRect(sx + k - 1, sy - 6, 12, 10); b.fillStyle = Gl[2]; b.fillRect(sx + k, sy - 5, 10, 8); b.fillStyle = Gl[3]; b.fillRect(sx + k, sy - 5, 10, 2); b.fillStyle = Gl[4]; b.fillRect(sx + k + 2, sy - 3, 1, 1); b.fillRect(sx + k + 3, sy - 4, 1, 1);
          b.fillStyle = Tm[3]; b.fillRect(sx + k + 5, sy - 5, 1, 8); b.fillRect(sx + k, sy - 1, 10, 1);
        }
        if (bd.kind === "guild") { b.fillStyle = Tm[3]; b.fillRect(sx + 4 * TS, sy - 6, 22, 14); b.fillStyle = "#e8dcc0"; for (const [ox, oy] of [[2, 2], [10, 3], [4, 8], [13, 8]]) b.fillRect(sx + 4 * TS + ox, sy - 6 + oy, 6, 4); }
        b.fillStyle = INK16; b.fillRect(sx - 2, sy - 11, 2, Hd + 13); b.fillRect(sx + Wd, sy - 11, 2, Hd + 13); b.fillRect(sx - 2, sy - 11, Wd + 4, 1);
        b.fillStyle = M[1]; b.fillRect(sx - 1, sy - 10, 1, Hd + 11); b.fillRect(sx + Wd, sy - 10, 1, Hd + 11);
        return;
      }
      // 뒷벽 (높이감을 주려고 위로 10px 더)
      b.fillStyle = shade(wall, -0.08); b.fillRect(sx, sy - 10, Wd, TS + 10);
      b.fillStyle = shade(wall, -0.3); b.fillRect(sx, sy + TS - 3, Wd, 3);
      b.fillStyle = "#f4dd8c"; for (let k = 8; k < Wd - 8; k += 24) { b.fillRect(sx + k, sy - 4, 8, 7); b.fillStyle = "#6a5032"; b.fillRect(sx + k + 3, sy - 4, 1, 7); b.fillRect(sx + k, sy - 1, 8, 1); b.fillStyle = "#f4dd8c"; }
      if (bd.kind === "guild") { b.fillStyle = "#8a6238"; b.fillRect(sx + 4 * TS, sy - 6, 22, 14); b.fillStyle = "#f2e2b8"; for (const [ox, oy] of [[2, 2], [10, 3], [4, 8], [13, 8]]) b.fillRect(sx + 4 * TS + ox, sy - 6 + oy, 6, 4); }
      // 옆벽
      b.fillStyle = shade(wall, -0.35); b.fillRect(sx - 2, sy - 10, 2, Hd + 12); b.fillRect(sx + Wd, sy - 10, 2, Hd + 12);
    }
    frontWall(b, bd, w) {
      const RM = roomOf(bd.kind), fr = RM && RM.wall && roomPic("front"), sill = roomPic("sill");
      if (fr && sill) {   /* 앞벽 윗면 조각과 문지방 */
        const [fx, fy] = this.toBuf(bd.x, bd.y), W2 = bd.w * TS, y0 = fy + bd.h * TS - 1, e = roomPic("side_l") ? roomPic("side_l").width / RES : 0, h2 = fr.height / RES, d0 = Math.round((W2 - TS) / 2), up = G.floorOf && G.floorOf(w, bd) > 0;
        tileFill(b, fr, fx - e, y0, W2 + e * 2, h2); if (!up) b.drawImage(sill, fx + d0, y0, sill.width / RES, sill.height / RES);
        return;
      }
      if (ART) {
        const [sx, sy] = this.toBuf(bd.x, bd.y), Wd = bd.w * TS, Hd = bd.h * TS, dx = Math.round((Wd - TS) / 2), St = ART.MAT.stone;
        if (G.floorOf && G.floorOf(w, bd) > 0) { b.fillStyle = INK16; b.fillRect(sx - 2, sy + Hd - 3, Wd + 4, 5); b.fillStyle = St[3]; b.fillRect(sx - 2, sy + Hd - 2, Wd + 4, 3); b.fillStyle = St[5]; b.fillRect(sx - 2, sy + Hd - 2, Wd + 4, 1); return; } // 위층: 문이 없는 벽
        for (const [x0, x1] of [[-2, dx], [dx + TS, Wd + 2]]) { b.fillStyle = INK16; b.fillRect(sx + x0, sy + Hd - 3, x1 - x0, 5); b.fillStyle = St[3]; b.fillRect(sx + x0, sy + Hd - 2, x1 - x0, 3); b.fillStyle = St[5]; b.fillRect(sx + x0, sy + Hd - 2, x1 - x0, 1); }
        b.fillStyle = ART.MAT.timber[2]; b.fillRect(sx + dx, sy + Hd, 2, 2); b.fillRect(sx + dx + TS - 2, sy + Hd, 2, 2);
        return;
      }
      const [sx, sy] = this.toBuf(bd.x, bd.y), Wd = bd.w * TS, Hd = bd.h * TS, wall = (w && G.styleOf(w, bd).wall) || WALL[bd.kind] || WALL.house;
      const dx = Math.round((Wd - TS) / 2);
      b.fillStyle = shade(wall, -0.35); b.fillRect(sx - 2, sy + Hd - 2, dx + 2, 4); b.fillRect(sx + dx + TS, sy + Hd - 2, Wd - dx - TS + 2, 4);
      b.fillStyle = "#4a3020"; b.fillRect(sx + dx, sy + Hd, 2, 2); b.fillRect(sx + dx + TS - 2, sy + Hd, 2, 2);
    }
    /** 가구 한 칸 (타일 좌표) */
    furniture(b, x, y, type) {
      if (type === "hold") return;   /* 옆 칸의 큰 가구가 차지한 자리 */
      const [sx, sy] = this.toBuf(x, y), R = (ox, oy, w2, h2, c) => { b.fillStyle = (ART && FMAP[c]) || c; b.fillRect(sx + ox, sy + oy, w2, h2); };
      const T = FURN.meta && FURN.meta[type] ? FURN : DECOR.meta && DECOR.meta[type] ? DECOR : null;
      if (T) {   /* 그림이 있으면 그림: 바닥에 붙는 깔개 · 내려가는 계단은 칸 가운데, 나머지는 칸 아래에 세운다. 1.5배로 키우되 한 칸(15) 너비를 넘지 않게: 옆 가구 · 벽과 겹치지 않도록 */
        const m = T.meta[type], k = m.x1 ? 1 : Math.min(1.5, 15 * RES / m.w), dw = m.w / RES * k, dh = m.h / RES * k, flat = type === "rug" || type === "stairs_down";
        const dx = Math.round((sx + 8 + (m.dx || 0) / RES - dw / 2) * RES) / RES, dy = Math.round((flat ? sy + 8 - dh / 2 : sy + 14 + (m.dy || 0) / RES - dh) * RES) / RES;
        if (!flat && !m.x1) { b.fillStyle = C.shadow; b.fillRect(dx + 1, sy + 12, Math.max(4, dw - 2), 3); }
        if (!flat && m.x1) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(dx + dw / 2 + 1, sy + 14, dw / 2, 2, 0, 0, Math.PI * 2); b.fill(); }
        b.drawImage(T.img[type], dx, dy, dw, dh);
        return;
      }
      const ol = (ox, oy, w2, h2) => R(ox - 1, oy - 1, w2 + 2, h2 + 2, "#26180f");
      switch (type) {
        case "bed": ol(1, -2, 14, 17); R(1, -2, 14, 17, "#8a5a32"); R(2, -1, 12, 4, "#f4efe4"); R(2, 3, 12, 11, "#c04a4a"); R(2, 3, 12, 2, "#d86a6a"); break;
        case "chest": ol(2, 4, 12, 10); R(2, 4, 12, 10, "#9a6a3a"); R(2, 4, 12, 3, "#b88050"); R(7, 7, 2, 3, "#e8c04a"); break;
        case "barrel": ol(3, 1, 10, 13); R(3, 1, 10, 13, "#8a5a32"); R(3, 4, 10, 1, "#5a3a20"); R(3, 10, 10, 1, "#5a3a20"); R(4, 1, 8, 2, "#a8743f"); break;
        case "counter": ol(0, 2, 16, 12); R(0, 2, 16, 4, "#c99a62"); R(0, 6, 16, 8, "#8a5a32"); R(0, 6, 16, 1, "#5a3a20"); break;
        case "table": ol(1, 3, 14, 9); R(1, 3, 14, 6, "#b07a44"); R(1, 3, 14, 1, "#d29a5c"); R(2, 9, 2, 4, "#7a5230"); R(12, 9, 2, 4, "#7a5230"); break;
        case "furnace": ol(1, -4, 14, 18); R(1, -4, 14, 18, "#6a6a72"); R(1, -4, 14, 2, "#8a8a92"); R(4, 4, 8, 7, "#2a1a10"); R(5, 6 + (Math.floor(this.t * 6) % 2), 6, 4, "#f08a2a"); R(6, 8, 4, 2, "#ffd060"); break;
        case "anvil": ol(2, 5, 12, 8); R(2, 5, 12, 3, "#4a4a52"); R(5, 8, 6, 5, "#3a3a42"); R(2, 5, 12, 1, "#7a7a82"); break;
        case "rack": ol(2, -2, 12, 12); R(2, -2, 12, 2, "#7a5230"); R(4, 0, 1, 9, "#9aa0a8"); R(8, 0, 1, 9, "#8a6a3a"); R(11, 0, 1, 9, "#9aa0a8"); break;
        case "altar": ol(0, 2, 16, 12); R(0, 2, 16, 12, "#ece4d2"); R(0, 2, 16, 2, "#ffffff"); R(6, -4, 4, 6, "#e9d36a"); R(4, -2, 8, 2, "#e9d36a"); break;
        case "bench": ol(0, 6, 16, 6); R(0, 6, 16, 3, "#a8743f"); R(1, 9, 2, 4, "#7a5230"); R(13, 9, 2, 4, "#7a5230"); break;
        case "desk": ol(0, 3, 16, 9); R(0, 3, 16, 6, "#9a6a3a"); R(3, 4, 5, 3, "#f2e2b8"); R(10, 4, 2, 3, "#2a2a3a"); R(1, 9, 2, 4, "#6a4428"); R(13, 9, 2, 4, "#6a4428"); break;
        case "crate": ol(2, 3, 12, 11); R(2, 3, 12, 11, "#b88a50"); R(2, 3, 12, 1, "#d0a868"); R(2, 8, 12, 1, "#8a6030"); R(7, 3, 1, 11, "#8a6030"); break;
        case "chair": ol(4, 1, 8, 12); R(4, 1, 8, 3, "#8a5a32"); R(4, 6, 8, 3, "#b07a44"); R(4, 9, 2, 4, "#7a5230"); R(10, 9, 2, 4, "#7a5230"); break;
        case "stairs_up": // 뒤쪽(위)으로 올라가는 나무 계단: 위로 갈수록 밝고, 꼭대기는 위층으로 뚫린 어둠
          R(1, -5, 14, 20, "#26180f"); R(2, -4, 2, 18, "#a8743f"); R(12, -4, 2, 18, "#7a5230"); R(2, -4, 1, 18, "#d29a5c");
          R(4, -4, 8, 3, "#1a100a");
          for (const [y, c] of [[-1, "#e0b070"], [3, "#d29a5c"], [7, "#b07a44"], [11, "#8a5a32"]]) { R(4, y, 8, 3, c); R(4, y + 3, 8, 1, "#5a3a20"); }
          break;
        case "stairs_down": // 바닥에 뚫린 계단 구멍: 아래로 갈수록 어둡다
          R(1, 1, 14, 14, "#26180f"); R(2, 2, 12, 1, "#9a948a"); R(2, 2, 1, 12, "#9a948a");
          for (const [y, c] of [[3, "#b07a44"], [6, "#8a5a32"], [9, "#5a3a20"], [12, "#3a2414"]]) { R(3, y, 10, 2, c); R(3, y + 2, 10, 1, "#1a100a"); }
          break;
        case "shelf": { // 책장: 두 칸에 색색의 책등
          ol(1, -5, 14, 18); R(1, -5, 14, 18, "#7a5230"); R(1, -5, 14, 1, "#a8743f");
          for (const y0 of [-3, 4]) { R(2, y0, 12, 6, "#3a2414"); [["#b8463a", 2], ["#5b80c2", 2], ["#e2b84a", 1], ["#4f7041", 2], ["#ece4d2", 1], ["#7a5ab0", 2]].reduce((x, [c, wd]) => { R(x, y0 + 1 + (x % 3 === 0 ? 1 : 0), wd, 5 - (x % 3 === 0 ? 1 : 0), c); return x + wd + 0; }, 3); }
          R(1, 11, 14, 2, "#5a3a20"); break;
        }
        case "rug": R(1, 1, 14, 14, "#4f8a4a"); R(2, 2, 12, 12, "#6fae5a"); R(4, 4, 8, 8, "#e8c45a"); break;
        case "pot": ol(5, 7, 6, 6); R(5, 7, 6, 6, "#c46a3a"); R(5, 7, 6, 1, "#e08a5a"); R(6, 1, 2, 6, "#3a8a3a"); R(8, 2, 3, 3, "#4fae4a"); R(4, 3, 3, 2, "#e57ab0"); break;
        case "loom": ol(0, -4, 16, 17); R(0, -4, 2, 17, "#7a5230"); R(14, -4, 2, 17, "#7a5230"); R(0, -4, 16, 2, "#a8743f"); R(2, 9, 12, 2, "#a8743f");   /* 베틀: 나무 틀에 날실, 가운데 짜인 천 */
          for (let k = 3; k < 14; k += 2) R(k, -2, 1, 11, "#ece4d2"); R(2, 3, 12, 5, "#8a6ab0"); R(2, 3, 12, 1, "#a88ad0"); R(2, 7, 12, 1, "#6e5290"); R(1, 11, 2, 3, "#5a3a20"); R(13, 11, 2, 3, "#5a3a20"); break;
        case "dress": ol(5, -5, 6, 4); ol(3, -1, 10, 10); R(5, -5, 6, 4, "#ece4d2"); R(3, -1, 10, 10, "#ece4d2"); R(3, -1, 10, 2, "#ffffff"); R(11, 1, 2, 8, "#c8c0a8");   /* 마네킹: 흰 몸통 (도안을 입히면 그 옷) */
          R(7, 9, 2, 4, "#7a5230"); R(4, 12, 8, 2, "#5a3a20"); break;
        case "mirror": ol(3, -5, 10, 17); R(3, -5, 10, 17, "#a8743f"); R(5, -3, 6, 12, "#a8d0e0"); R(5, -3, 2, 12, "#d8f0f8"); R(9, 4, 2, 5, "#88b0c8"); R(4, 12, 8, 2, "#7a5230"); break;   /* 거울: 나무 틀, 빛은 왼쪽 위 */
        case "sewtable": ol(0, 3, 16, 9); R(0, 3, 16, 6, "#b07a44"); R(0, 3, 16, 1, "#d29a5c"); R(2, 4, 6, 3, "#c04a4a"); R(9, 4, 3, 3, "#ece4d2"); R(13, 2, 2, 4, "#9aa0a8"); R(1, 9, 2, 4, "#7a5230"); R(13, 9, 2, 4, "#7a5230"); break;   /* 재봉 탁자: 천 · 실 · 가위 */
        case "clothrack": ol(1, -4, 14, 17); R(1, -4, 14, 2, "#7a5230"); R(1, -4, 2, 17, "#7a5230"); R(13, -4, 2, 17, "#7a5230");   /* 옷걸이: 색색의 옷 넷 */
          [["#c04a4a", 3], ["#4a6aa8", 6], ["#6f8f33", 9]].forEach(([c, x]) => { R(x, -2, 3, 9, c); R(x, -2, 1, 9, shade(c, 0.2)); }); R(1, 11, 14, 2, "#5a3a20"); break;
        case "basket": ol(3, 6, 10, 7); R(3, 6, 10, 7, "#c9a24a"); for (let k = 3; k < 13; k += 2) R(k, 6, 1, 7, "#a8823a"); R(3, 6, 10, 1, "#e8c46a"); break;
        default: ol(3, 4, 10, 9); R(3, 4, 10, 9, "#9a6a3a");
      }
    }
    /** 마탑: 둥근 돌탑(빛은 왼쪽 위, 돌 세 톤) + 속성 빛깔 고깔 지붕 + 깜박이는 창과 꼭대기 구슬. 굵은 외곽선 */
    tower(b, bd) {
      const [sx, sy] = this.toBuf(bd.x, bd.y), W = bd.w * TS, H = bd.h * TS, cx = Math.round(sx + W / 2), bot = sy + H;
      const tn = "tower_" + bd.el, tm = TW.meta && TW.meta[tn];
      if (tm && TW.img[tn]) {   // 새 그림: 속성마다 다른 탑. 충돌 터 정가운데(cx)에 맞춘다
        const w2 = tm.w / RES, h2 = tm.h / RES, dxm = cx;
        groundShadow(b, dxm - w2 / 2, bot + 2 - Math.min(h2, 40), w2, Math.min(h2, 40));   // 키 큰 탑은 발치 쪽만 (온 높이로 지우면 큰 사각 그늘이 진다)
        b.drawImage(TW.img[tn], Math.round((dxm - w2 / 2) * RES) / RES, bot + 2 - h2, w2, h2);
        bd._signAt = [dxm, bot + 2 - h2 - 4];
        return;
      }
      const St = ART ? ART.RAMP.stone : ["#3a3a42", "#55565e", "#6d6f77", "#868890", "#868890", "#a2a4a8", "#bfc0c0"], E = (window.MAGIC_EL || {})[bd.el] || {}, col = E.color || "#c8b8f0";
      const dark = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
      const O = "#26180f", bw = 40, bh = 84, x0 = cx - bw / 2, y0 = bot - bh, blink = Math.floor(this.t * 1.5 + bd.id) % 4 === 0;
      b.fillStyle = C.shadow; b.fillRect(x0 + 4, bot - 2, bw + 6, 5);
      // 받침
      b.fillStyle = O; b.fillRect(x0 - 5, bot - 9, bw + 10, 10); b.fillStyle = St[2]; b.fillRect(x0 - 4, bot - 8, bw + 8, 8); b.fillStyle = St[4]; b.fillRect(x0 - 4, bot - 8, bw + 8, 2);
      // 몸통
      b.fillStyle = O; b.fillRect(x0 - 1, y0 - 1, bw + 2, bh - 7);
      b.fillStyle = St[3]; b.fillRect(x0, y0, bw, bh - 9); b.fillStyle = St[5]; b.fillRect(x0, y0, 9, bh - 9); b.fillStyle = St[1]; b.fillRect(x0 + bw - 9, y0, 9, bh - 9);
      for (let y = y0 + 6, r = 0; y < bot - 9; y += 7, r++) { b.fillStyle = St[2]; b.fillRect(x0, y, bw, 1); for (let x = x0 + (r % 2 ? 6 : 12); x < x0 + bw - 2; x += 12) b.fillRect(x, y - 6, 1, 6); }
      // 문 (아치)
      b.fillStyle = O; b.fillRect(cx - 7, bot - 25, 14, 17); b.fillRect(cx - 5, bot - 27, 10, 2);
      b.fillStyle = "#6a4426"; b.fillRect(cx - 6, bot - 24, 12, 16); b.fillRect(cx - 4, bot - 26, 8, 2); b.fillStyle = "#8a5a32"; b.fillRect(cx - 6, bot - 24, 3, 16); b.fillStyle = "#e0b04a"; b.fillRect(cx + 3, bot - 16, 1, 2);
      // 창 둘 (속성 빛)
      for (const [wx, wy] of [[cx - 1, y0 + 34], [cx - 1, y0 + 12]]) { b.fillStyle = O; b.fillRect(wx - 3, wy - 1, 8, 12); b.fillStyle = blink ? "#fff6d0" : col; b.fillRect(wx - 2, wy, 6, 10); b.fillStyle = dark(col.length === 7 ? col : "#c8b8f0", 0.6); b.fillRect(wx + 2, wy, 2, 10); }
      // 처마 띠
      b.fillStyle = O; b.fillRect(x0 - 5, y0 - 4, bw + 10, 7); b.fillStyle = St[4]; b.fillRect(x0 - 4, y0 - 3, bw + 8, 5); b.fillStyle = St[6]; b.fillRect(x0 - 4, y0 - 3, bw + 8, 1);
      // 고깔 지붕
      const rh = 34, rw = bw + 10, c1 = col.length === 7 ? col : "#c8b8f0";
      for (let k = 0; k < rh; k += 2) {
        const wd = Math.max(2, Math.round(rw * (1 - k / rh))), lx = cx - Math.round(wd / 2), y = y0 - 5 - k;
        b.fillStyle = O; b.fillRect(lx - 1, y - 1, wd + 2, 3);
        b.fillStyle = dark(c1, 0.82); b.fillRect(lx, y, wd, 2); b.fillStyle = c1; b.fillRect(lx, y, Math.ceil(wd * 0.45), 2); b.fillStyle = dark(c1, 0.6); b.fillRect(lx + wd - Math.ceil(wd * 0.25), y, Math.ceil(wd * 0.25), 2);
      }
      // 꼭대기 구슬
      const ty = y0 - 5 - rh - 5;
      b.fillStyle = O; b.fillRect(cx - 3, ty - 1, 6, 7); b.fillStyle = blink ? "#fff6d0" : c1; b.fillRect(cx - 2, ty, 4, 5); b.fillStyle = "#ffffff"; b.fillRect(cx - 2, ty, 1, 1);
      bd._signAt = [cx, ty - 6];
    }
    /** 싸움의 탄·경고·효과 (단색, 그라데이션 없이) */
    /** 가림막 그림: 바위 · 풀숲은 들판 그림 그대로, 상자 · 통은 살림살이 그림. 발치에 그림자 */
    coverProp(b, w, c, sx, sy) {
      if (c.kind === "stake") {   /* 목책: 서 있으면 마을 방벽 그림(tex/dev/pali)에서 말뚝 한 칸 폭을 잘라 이어 붙이고, 무너지면 부러진 그루터기 */
        const pali = devImg("pali"), stump = realmImg("stake_broken");
        if (c.hp === 0 && stump) { blitFoot(b, stump, sx, sy + 2); return; }
        if (c.hp !== 0 && pali) { const sw = 29, x0 = Math.abs(Math.floor(c.x * 16 * RES)) % (pali.width - sw); blitFoot(b, pali, sx, sy + 3, x0, sw);
          if (c.hp > 0 && c.hp < c.max / 2) { b.fillStyle = "#2a2226"; b.fillRect(sx - 2, sy - 14, 1, 5); b.fillRect(sx - 1, sy - 10, 2, 1); }
          return; }
        const h2 = c.hp === 0 ? 4 : 13;
        b.fillStyle = C.shadow; b.fillRect(sx - 2, sy + 1, 7, 2);
        b.fillStyle = "#2a2226"; b.fillRect(sx - 3, sy + 1 - h2, 6, h2 + 1); if (c.hp !== 0) b.fillRect(sx - 2, sy - h2 - 1, 4, 2);
        b.fillStyle = "#7f5c45"; b.fillRect(sx - 2, sy + 1 - h2, 4, h2); b.fillStyle = "#ad8a68"; b.fillRect(sx - 2, sy + 1 - h2, 1, h2); b.fillStyle = "#4d362b"; b.fillRect(sx + 1, sy + 1 - h2, 1, h2);
        if (c.hp > 0 && c.hp < c.max / 2) { b.fillStyle = "#2a2226"; b.fillRect(sx - 1, sy - 9, 1, 4); b.fillRect(sx, sy - 6, 1, 2); }
        return;
      }
      const seed = 1 + (Math.floor(c.x * 7 + c.y * 13) % 5);
      if (c.kind === "rock" && G.inRealm && G.inRealm(c.x, c.y)) { const im = realmImg(seed % 2 ? "r_spire" : "r_rock1"); if (im) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 2, 7, 2, 0, 0, Math.PI * 2); b.fill(); blitFoot(b, im, sx, sy + 3); return; } }   /* 마계 싸움터의 가림 바위 */
      if (c.kind === "rock" || c.kind === "bush") {
        const s = ART && propSprite(c.kind === "rock" ? O.ROCK : O.BUSH, seed, w.season, false);
        if (s) { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 2, s.sh ? s.sh.rx : 7, 2, 0, 0, Math.PI * 2); b.fill(); if (s.hi) b.drawImage(s.c, sx - s.ax, sy + 3 - s.ay, s.c.width / RES, s.c.height / RES); else b.drawImage(s.c, sx - s.ax, sy + 3 - s.ay); return; }
      }
      const m = DECOR.meta && DECOR.meta[c.kind === "crates" ? "crates" : "barrels"];
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 2, 7, 2, 0, 0, Math.PI * 2); b.fill();
      if (m) { const dw = m.w / RES, dh = m.h / RES; b.drawImage(DECOR.img[c.kind === "crates" ? "crates" : "barrels"], Math.round((sx - dw / 2) * RES) / RES, Math.round((sy + 3 - dh) * RES) / RES, dw, dh); }
      else { b.fillStyle = "#2a2226"; b.fillRect(sx - 6, sy - 9, 12, 11); b.fillStyle = "#7f5c45"; b.fillRect(sx - 5, sy - 8, 10, 9); }
      if (c.hp > 0 && c.hp < 3) { b.fillStyle = "#2a2226"; b.fillRect(sx - 3, sy - 6, 1, 4); b.fillRect(sx - 2, sy - 3, 3, 1); if (c.hp < 2) b.fillRect(sx + 2, sy - 8, 1, 5); }   /* 금이 간다 */
    }
    /** 가 보지 않은 마계: 짙은 안개. 본 곳과 맞닿은 칸은 한 점 걸러 찍어(바둑 디더) 가장자리가 부드럽게 */
    realmFog(b, w, x0, x1, y0, y1) {
      const seen = (x, y) => !G.inRealm(x + 0.5, y + 0.5) || G.realmSeen(w, x + 0.5, y + 0.5);
      for (let y = Math.max(0, y0); y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (seen(x, y)) continue;
        const [sx, sy] = this.toBuf(x, y), edge = seen(x - 1, y) || seen(x + 1, y) || seen(x, y - 1) || seen(x, y + 1);
        b.fillStyle = "#2b2329";
        if (!edge) { b.fillRect(sx, sy, TS, TS); if ((x * 5 + y * 3) % 9 === 0) { b.fillStyle = "#3a2f37"; b.fillRect(sx + 4, sy + 7, 7, 1); b.fillRect(sx + 6, sy + 8, 4, 1); } continue; }
        for (let py = 0; py < TS; py += 2) for (let px = (py / 2) % 2 ? 2 : 0; px < TS; px += 4) b.fillRect(sx + px, sy + py, 2, 2);   /* 2×2 바둑: 반쯤 가린 가장자리 */
      }
    }
    /** 마계 거점 건물: 관문(돌빛 아치) · 요새(검붉은 돌, 성가퀴) · 마왕성(보랏빛, 탑 셋). 빼앗은 곳엔 우리 깃발 */
    realmNode(b, nd, sx, sy) {
      const im = realmImg(nd.kind);
      if (im) {
        b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 2, sy + 1, im.width / RES / 2 + 2, 3, 0, 0, Math.PI * 2); b.fill();
        blitFoot(b, im, sx, sy + 2);
        const bo = realmImg("bones"); if (bo && nd.kind !== "gate") { blitFoot(b, bo, sx - im.width / RES / 2 - 8, sy + 3); blitFoot(b, bo, sx + im.width / RES / 2 + 6, sy + 1); }
        const bn = realmImg(nd.taken ? "banner_ours" : "banner_foe"); if (bn && (nd.taken || nd.kind === "gate")) blitFoot(b, bn, sx + im.width / RES / 2 - 6, sy + 3);   /* 빼앗은 곳엔 우리 깃발 */
        return;
      }
      const K = nd.kind === "castle" ? ["#2a2030", "#4a3a5a", "#6a5a7a"] : nd.kind === "fort" ? ["#3a2a30", "#6a4a52", "#8a6a72"] : ["#3a3a42", "#55565e", "#868890"];
      const hw = nd.kind === "castle" ? 38 : 22, h = nd.kind === "castle" ? 40 : 26, x = Math.round(sx - hw), y = Math.round(sy - h);
      b.fillStyle = C.shadow; b.fillRect(x + 3, sy - 1, hw * 2, 4);
      b.fillStyle = "#2a2226"; b.fillRect(x - 1, y - 1, hw * 2 + 2, h + 2);
      b.fillStyle = K[1]; b.fillRect(x, y, hw * 2, h); b.fillStyle = K[2]; b.fillRect(x, y, hw * 2, 3); b.fillStyle = K[0]; b.fillRect(x, sy - 4, hw * 2, 4);
      for (let k = 0; k < hw * 2; k += 8) { b.fillStyle = "#2a2226"; b.fillRect(x + k, y - 5, 5, 5); b.fillStyle = K[1]; b.fillRect(x + k + 1, y - 4, 3, 4); }   // 성가퀴
      for (let r = y + 7; r < sy - 6; r += 6) { b.fillStyle = K[0]; b.fillRect(x + 2, r, hw * 2 - 4, 1); }   // 돌 결
      if (nd.kind === "castle") for (const tx of [x - 4, sx - 6, x + hw * 2 - 8]) { b.fillStyle = "#2a2226"; b.fillRect(tx - 1, y - 21, 14, 22); b.fillStyle = K[1]; b.fillRect(tx, y - 20, 12, 20); b.fillStyle = K[2]; b.fillRect(tx, y - 20, 12, 2); b.fillStyle = "#ffc65a"; b.fillRect(tx + 5, y - 14, 2, 3); }
      b.fillStyle = "#2a2226"; b.fillRect(sx - 7, sy - 15, 14, 15); b.fillStyle = "#1a1418"; b.fillRect(sx - 6, sy - 14, 12, 14);   // 문
      const fc = nd.taken ? ["#38485a", "#526a80", "#7894a6"] : ["#5a4466", "#8a6a94", "#b494b8"], fx = x + hw * 2 - 6, fy = y - (nd.kind === "castle" ? 34 : 20);
      b.fillStyle = "#2a2226"; b.fillRect(fx, fy, 2, 16); b.fillRect(fx + 2, fy, 11, 8); b.fillStyle = fc[1]; b.fillRect(fx + 2, fy + 1, 10, 6); b.fillStyle = fc[2]; b.fillRect(fx + 2, fy + 1, 10, 1); b.fillStyle = fc[0]; b.fillRect(fx + 2, fy + 5, 10, 2);
    }
    warPost(b, w, q, sx, sy) {
      const post = q.kind === "post", im = realmImg(post ? "post" : "post_burnt"); if (!im) return;
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy, im.width / RES / 2 + 1, 3, 0, 0, Math.PI * 2); b.fill();
      blitFoot(b, im, sx, sy + 1); if (!post) return;
      blitFoot(b, natBanner(w, q.side), sx - 23, sy + 1); blitFoot(b, realmImg("spikes"), sx + 27, sy + 1);
    }
    /** 다친 병사: 들것 침상에 누워 얼굴만 내놓는다 */
    sickbed(b, n, sx, sy) {
      const im = realmImg("cot"); if (!im || !(ART && ART.personFrame32)) return this.person(b, n, sx, sy, "down", false, false);
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy, 10, 2.5, 0, 0, Math.PI * 2); b.fill();
      if (this.hover && this.hover.npc === n.id && this.mouse) this.pickRing(b, sx, sy, 12);
      blitFoot(b, im, sx, sy + 1);
      const L = lookOf(n, false), spr = person32(n, { ...L, hat: null, key: L.key + "|bed" }, "down", 0), top = spr.height - 1 - 47;   /* 판 88×80: 발끝에서 47픽셀 위가 머리 끝 */
      b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(spr, spr.width / 2 - 14, top, 28, 25, Math.round(sx * RES) - 14, Math.round((sy + 1) * RES) - im.height, 28, 25);
      const X = Math.round(sx * RES - im.width / 2), Y = Math.round((sy + 1) * RES) - im.height; b.drawImage(im, 0, 20, im.width, im.height - 20, X, Y + 20, im.width, im.height - 20); b.restore();   /* 이불은 턱까지 덮는다 */
    }
    /** 관문의 깃발: 장대와 보랏빛 천. 맞을수록 천이 찢겨 짧아지고, 꺾이면 쓰러진 장대 */
    flagPost(b, f, sx, sy) {
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx + 1, sy + 1, 6, 2, 0, 0, Math.PI * 2); b.fill();
      const fim = realmImg(f.hp > 0 ? "banner_foe" : "stake_broken");
      if (fim) {   /* 그림 깃발: 맞으면 하얗게 번쩍, 꺾이면 부러진 장대 */
        blitFoot(b, f.hurt > 0 && f.hp > 0 && this.whiteFlash ? this.whiteFlash(fim) : fim, sx, sy + 1);
        if (f.hp > 0) { const top = sy - fim.height / RES - 6; b.fillStyle = "#1a1410"; b.fillRect(sx - 9, top, 18, 3); b.fillStyle = "#e0604a"; b.fillRect(sx - 8, top + 1, Math.round(16 * f.hp / f.max), 1); }
        return;
      }
      if (f.hp <= 0) { b.fillStyle = "#2a2226"; b.fillRect(sx - 10, sy - 2, 20, 3); b.fillStyle = "#7f5c45"; b.fillRect(sx - 9, sy - 1, 18, 1); return; }
      b.fillStyle = "#2a2226"; b.fillRect(sx - 2, sy - 34, 4, 35); b.fillStyle = "#7f5c45"; b.fillRect(sx - 1, sy - 33, 2, 33); b.fillStyle = "#ad8a68"; b.fillRect(sx - 1, sy - 33, 1, 33);
      const L = Math.max(4, Math.round(16 * f.hp / f.max)), wv = Math.floor(this.t * 4) % 2;
      b.fillStyle = "#2a2226"; b.fillRect(sx + 1, sy - 33, L + 2, 12); b.fillStyle = "#8a6a94"; b.fillRect(sx + 2, sy - 32, L, 10); b.fillStyle = "#b494b8"; b.fillRect(sx + 2, sy - 32, L, 2); b.fillStyle = "#5a4466"; b.fillRect(sx + 2, sy - 25 + wv, L, 2);
      if (f.hurt > 0) { b.fillStyle = "#fff4d6"; b.fillRect(sx + 2, sy - 32, L, 10); }
      b.fillStyle = "#1a1410"; b.fillRect(sx - 9, sy - 42, 18, 3); b.fillStyle = "#e0604a"; b.fillRect(sx - 8, sy - 41, Math.round(16 * f.hp / f.max), 1);
    }
    /** 방패병의 방패: 바라보는 쪽에 돌빛 판 (짙은 테, 위 밝게) */
    shieldPlate(b, f, sx, sy) {
      const x = Math.round(sx + f.face[0] * 6) - 4, y = Math.round(sy - 16 + f.face[1] * 3);
      b.fillStyle = "#2a2226"; b.fillRect(x, y, 9, 11); b.fillStyle = "#868890"; b.fillRect(x + 1, y + 1, 7, 9); b.fillStyle = "#a2a4a8"; b.fillRect(x + 1, y + 1, 7, 2); b.fillStyle = "#55565e"; b.fillRect(x + 1, y + 8, 7, 2); b.fillRect(x + 4, y + 3, 1, 4);
    }
    fightLayer(b, F, EL) {
      const col = (k) => (EL[k] ? EL[k].color : k === "gun" ? "#e8b040" : "#e8e4dc"), T = (x, y) => this.toBuf(x, y);
      for (const A2 of F.warns) {
        if (A2.type === "slam" || A2.type === "vent") {   /* 대장 · 마왕의 내려찍기, 마계 불씨 틈: 둘레가 안쪽부터 차오른다 */
          if (A2.f && A2.f.hp <= 0) continue;
          const [x, y] = A2.f ? T(A2.f.x, A2.f.y) : T(A2.x, A2.y), k = 1 - Math.max(0, A2.t) / (A2.t0 || 1), r = A2.r * TS;
          b.fillStyle = "rgba(224,96,74,0.10)"; b.beginPath(); b.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2); b.fill();
          b.fillStyle = "rgba(224,96,74,0.22)"; b.beginPath(); b.ellipse(x, y, r * k, r * k * 0.55, 0, 0, Math.PI * 2); b.fill();
          b.strokeStyle = "rgba(224,96,74,0.5)"; b.lineWidth = 1; b.beginPath(); b.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2); b.stroke();
          continue;
        }
        if (A2.type === "lane") {   /* 돌진 예고: 달려올 띠. 안쪽이 적 쪽부터 차오르고, 다 차면 달린다 */
          if (A2.f.hp <= 0) continue;
          const [x0, y0] = T(A2.f.x, A2.f.y), L = A2.len * TS, hw = A2.wide ? 9 : 3, k = 1 - Math.max(0, A2.t) / (A2.t0 || 0.75);   /* 마왕 돌진은 넓은 띠 */   /* 가늘고 옅게: 몸 너비 남짓 */
          b.save(); b.translate(x0, y0); b.rotate(A2.a);
          b.fillStyle = "rgba(224,96,74,0.10)"; b.fillRect(0, -hw, L, hw * 2);
          b.fillStyle = "rgba(224,96,74,0.22)"; b.fillRect(0, -hw, Math.round(L * k), hw * 2);
          b.fillStyle = "rgba(224,96,74,0.45)"; b.fillRect(0, -hw, L, 1); b.fillRect(0, hw - 1, L, 1);
          b.fillStyle = "rgba(224,96,74,0.6)"; for (let i = 0; i < 4; i++) { b.fillRect(L - 4 + i, -hw - 1 + i, 1, 1); b.fillRect(L - 4 + i, hw - i, 1, 1); }   /* 끝 꺾쇠: 적에게서 이쪽으로 */
          b.restore(); continue;
        }
        b.fillStyle = "rgba(230,70,50,0.28)"; b.strokeStyle = "rgba(230,70,50,0.8)"; b.lineWidth = 1;
        if (A2.type === "aim") { const [x0, y0] = T(A2.f.x, A2.f.y - 0.5); b.beginPath(); b.moveTo(x0, y0); b.lineTo(x0 + Math.cos(A2.a) * 400, y0 + Math.sin(A2.a) * 400); b.stroke(); }
        else if (A2.type === "beam") { const [x0, y0] = T(A2.x0, A2.y0 - 0.5); b.save(); b.translate(x0, y0); b.rotate(A2.a); b.fillRect(0, -TS * 0.8, 600, TS * 1.6); b.restore(); }
        else { const [x, y] = T(A2.x, A2.y), r = (A2.type === "rock" ? 1.2 : A2.type === "bolt" ? 0.9 : 0.9) * TS; b.beginPath(); b.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2); b.fill(); }
      }
      for (const s of F.shots) {
        const [x, y] = T(s.x, s.y - 0.5), c = s.from === "me" ? col(s.k) : s.from === "ally" ? "#d8d0c0" : { arrow: "#e8e4dc", bullet: "#f0c040", fireball: col("fire"), ember: col("fire"), shard: col("frost"), blade: col("wind"), shade: col("shadow"), seek: "#c8a0f0" }[s.kind] || "#fff";
        b.fillStyle = "#1a1410";
        if (s.kind === "arrow" || s.kind === "blade" || s.kind === "shard") { const a = Math.atan2(s.vy, s.vx), L = s.kind === "blade" ? 6 : 8; b.strokeStyle = "#1a1410"; b.lineWidth = 3; b.beginPath(); b.moveTo(x, y); b.lineTo(x - Math.cos(a) * L, y - Math.sin(a) * L); b.stroke(); b.strokeStyle = c; b.lineWidth = s.kind === "blade" ? 2 : 1; b.stroke(); }
        else if (s.kind === "shade") { const pb = this.playerBuf, d = pb ? Math.hypot(x - pb[0], y - pb[1]) / TS : 9; /* 그림자 탄은 가까이 와야 보인다 */ b.globalAlpha = Math.max(0.12, Math.min(1, 1 - (d - 2) / 5)); drawOrb(b, "shade", x, y, s.vx, s.vy, 4, this.t + s.ox); b.globalAlpha = 1; }
        else if (s.kind === "mine" && s.from === "me" && ORB[s.k]) { const vx = s.target ? s.target.x - s.x : s.vx, vy = s.target ? s.target.y - s.y : s.vy; drawOrb(b, s.k, x, y, vx || 0.01, vy || 0.01, 4, this.t + s.ox); }   /* 내 기본 마법탄: 쫓는 적 쪽을 향한 속성 색 탄 */
        else if (s.from !== "me" && s.from !== "ally" && (s.kind === "fireball" || s.kind === "seek")) drawOrb(b, s.kind, x, y, s.vx, s.vy, s.kind === "fireball" ? 6 : 4, this.t + s.ox);   /* 마왕 · 간부의 불덩이 · 쫓는 탄 */
        else if (s.kind === "web") drawWeb(b, x, y, s.vx, s.vy, this.t + (s.ox || 0));   /* 거미가 뱉는 거미줄 */
        else { const r = s.kind === "fireball" ? 4 : s.kind === "ember" ? 2 : s.kind === "mine" ? 3 : 2; b.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2); b.fillStyle = c; b.fillRect(x - r, y - r, r * 2, r * 2); }
      }
      for (const f of F.fx) {
        b.strokeStyle = f.color || "#fff"; b.fillStyle = f.color || "#fff"; b.lineWidth = 2;
        if (f.alt && root.SFX) continue;
        if (f.spell) { this.drawSpellFx(b, f); continue; }
        if (f.kind === "hit") { this.drawHitFx(b, f, EL); }
        else if (f.ring) { const [x, y] = T(f.x, f.y); b.beginPath(); b.ellipse(x, y, f.ring * TS, f.ring * TS * 0.5, 0, 0, Math.PI * 2); b.stroke(); }
        else if (f.column) { const [x, y] = T(f.x, f.y); b.fillRect(x - 3, y - 200, 6, 200); b.fillRect(x - 8, y - 2, 16, 4); }
        else if (f.beam) { const [x0, y0] = T(f.x, f.y - 0.5); b.save(); b.translate(x0, y0); b.rotate(f.a); b.globalAlpha = 0.85; b.fillRect(0, -TS * 0.6, 600, TS * 1.2); b.restore(); b.globalAlpha = 1; }
        else if (f.bolt) { const [x, y] = T(f.x, f.y - 1); b.beginPath(); b.moveTo(x - 4, y - 30); b.lineTo(x + 4, y - 14); b.lineTo(x - 2, y - 10); b.lineTo(x + 2, y + 6); b.stroke(); }
        /* 싸움 중 글자 팝업(끊었다·쓰러뜨렸다·상극)은 그리지 않는다: 효과는 그림과 움직임으로만 */
      }
      if (G.aim && G.fight) this.drawAim(b, G.aim, EL);
      if (F.wall > 0 && G.fight) { const p = this.playerBuf; if (p) { b.fillStyle = "#1a1410"; b.fillRect(p[0] - 26, p[1] - 44, 52, 8); b.fillStyle = col("earth"); b.fillRect(p[0] - 25, p[1] - 43, 50, 6); } }
    }
    /** 겨누기 표시 (docs/UI_MAGIC_BOOK.md 8): 모바일 액션 게임처럼(와일드리프트 · 브롤스타즈) 절제해서, 도트로.
     *  닿는 거리 = 아주 옅은 원 + 점선 테 / 날아가는 길·내달리는 길 = 흘러가는 도트 점 / 떨어질 자리 = 옅은 원 + 도트 테 / 노리는 적 = 발밑의 끊긴 고리(돈다) */
    drawAim(b, A2, EL) {
      const col = (EL[A2.el] && EL[A2.el].color) || "#e8e4dc", T = TS, INKA = "rgba(42,34,38,0.7)", t = this.t;
      const [px, py] = this.toBuf(A2.x, A2.y), [qx, qy] = this.toBuf(A2.ax, A2.ay);
      const dot = (x, y, c, s2 = 1) => { b.fillStyle = c; b.fillRect(Math.round(x), Math.round(y), s2, s2); };
      /* 도트 타원: 둘레를 한 점씩 찍는다(번짐 없이). gap이면 점선, seg면 끊긴 고리(조각 수), rot는 도는 각 */
      const ring = (cx, cy, r, c, o = {}) => {
        const rx = r * T, ry = r * T * 0.55, n = Math.max(24, Math.ceil(Math.PI * 2 * rx * 1.4));   /* 둘레 길이보다 촘촘히: 끊김 없는 선 */
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + (o.rot || 0);
          if (o.gap && Math.floor(k / o.gap) % 2) continue;
          if (o.seg && (((a % (Math.PI * 2 / o.seg)) + Math.PI * 2) % (Math.PI * 2 / o.seg)) > (Math.PI * 2 / o.seg) * 0.62) continue;
          const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
          if (o.ink) dot(x, y + 1, INKA, o.w || 1);
          dot(x, y, c, o.w || 1);
        }
      };
      const disc = (cx, cy, r, a) => { b.save(); b.globalAlpha = a; b.fillStyle = col; b.beginPath(); b.ellipse(cx, cy, r * T, r * T * 0.55, 0, 0, Math.PI * 2); b.fill(); b.restore(); };
      const trail = (x0, y0, x1, y1, arc) => {   /* 가는 도트 선(끊김 없이) + 짙은 그림자 한 칸. arc면 던지는 포물선. 밝은 한 점이 길을 따라 흐른다 */
        const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(L)), run = (t * 1.4) % 1, pts = [];
        for (let i = 0; i <= n; i++) { const k = i / n, h = arc ? Math.sin(k * Math.PI) * Math.min(26, L * 0.25) : 0; pts.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - h, k]); }
        for (const [x, y] of pts) dot(x, y + 1, INKA);
        for (const [x, y, k] of pts) if (k > 0.08) dot(x, y, Math.abs(k - run) < 0.06 ? "#fff4d6" : col);
      };
      const feetY = py + 1;
      b.save();
      if (A2.type === "ring") { disc(px, feetY, A2.r, 0.13); ring(px, feetY, A2.r, col, { ink: true }); }
      else {
        disc(px, feetY, A2.range, 0.08);   /* 닿는 거리: 옅은 판뿐 (테 없이) */
        if (A2.type === "line") {
          trail(px, py - 6, qx, qy - 6, false);
          ring(qx, qy + 1, 0.55, col, { ink: true, seg: 4, rot: t * 2 });   /* 닿을 곳 */
        } else if (A2.type === "area") {
          trail(px, py - 10, qx, qy - 2, true);
          disc(qx, qy + 1, A2.r, 0.16); ring(qx, qy + 1, A2.r, col, { ink: true });
        } else {   /* target: 노리는 자리 발밑 끊긴 고리 + 가는 점선 */
          trail(px, py - 6, qx, qy - 6, false);
          ring(qx, qy + 1, 0.7, "#ffd86a", { ink: true, seg: 5, rot: t * 2.5, w: 2 });
        }
      }
      b.restore();
    }
    whiteFlash(spr) {
      if (!this._flashC) this._flashC = document.createElement("canvas");
      const c = this._flashC; if (c.width !== spr.width || c.height !== spr.height) { c.width = spr.width; c.height = spr.height; }
      const x = c.getContext("2d"); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, c.width, c.height);
      x.drawImage(spr, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = "source-over"; return c;
    }
    /** 마법 그림 한 벌 (spellfx.js: pixelfx를 게임 그림체로 맞춘 것). 버퍼 실제 픽셀에 그리고, 카메라가 움직이면 그만큼 따라 옮긴다 */
    drawSpellFx(b, f) {
      if (!root.SFX) return;
      const [x, y] = this.toBuf(f.x, f.y);
      if (!f.inst) { const [tx, ty] = this.toBuf(f.tx, f.ty); f.inst = root.SFX.play(f.spell, { x: x * RES, y: y * RES, tx: tx * RES, ty: ty * RES, seed: f.seed, T: TS * RES }); f.b0 = [x, y]; f.last = this.t; }
      if (!f.inst || f.inst.done()) return;
      f.inst.update(Math.min(0.1, this.t - f.last)); f.last = this.t;
      b.save(); b.setTransform(1, 0, 0, 1, Math.round((x - f.b0[0]) * RES), Math.round((y - f.b0[1]) * RES)); b.imageSmoothingEnabled = false; f.inst.draw(b, 1); b.restore();
    }
    /** 단색 픽셀 타격 파편 및 8속성 마법 피격 효과 (fx.js PFX.hit, 버퍼 실제 픽셀) */
    drawHitFx(b, f, EL) {
      const [cx, cy] = this.toBuf(f.x, f.y), p = Math.min(1, Math.max(0, 1 - f.t / (f.max || 0.3)));
      const col = (f.el && EL[f.el] && EL[f.el].color) || "#e8e4dc";
      if (!root.PFX || !root.PFX.hit) return;
      b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
      root.PFX.hit(b, cx * RES, cy * RES, p, f.el || null, col, f.seed || 1);
      b.restore();
    }
    /** 싸움 밖 타격 파편 + 줍기 아이템 아이콘·회복 효과 (fx.js PFX.pickup / PFX.heal) */
    worldFxLayer(b, EL) {
      for (const f of G.worldFx || []) if (f.kind === "hit") this.drawHitFx(b, f, EL);
      for (const pop of G.popups || []) {
        const [sx, sy] = this.toBuf(pop.x, pop.y), p = Math.min(1, Math.max(0, 1 - pop.t / (pop.max || 0.6)));
        if (pop.kind === "item") {
          const dy = Math.round(sy - 30 - p * 10);
          if (root.PFX && root.PFX.pickup) {
            b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
            root.PFX.pickup(b, sx * RES, (dy + 6) * RES, p, (pop.id || "").length * 17 + (pop.n || 1));
            b.restore();
          }
          if (p > 0.78 && (Math.floor(this.t * 24) & 1)) continue;
          b.drawImage(itemIconCanvas(pop.id), Math.round(sx - 6), dy, 12, 12);
        } else if (pop.kind === "heart") {   /* 쓰다듬기: 도트 하트가 떠오르다 깜빡이며 사라진다 */
          if (p > 0.7 && (Math.floor(this.t * 20) & 1)) continue;
          const hx = Math.round(sx - 3), hy = Math.round(sy - 20 - p * 8);
          [".##.##.", "#rr#rr#", "#rrrrr#", ".#rrr#.", "..#r#..", "...#..."].forEach((row, j) => { for (let i = 0; i < 7; i++) { const c = row[i] === "#" ? "#2a2226" : row[i] === "r" ? (j === 1 && (i === 1 || i === 4) ? "#f4a0a8" : "#d8506a") : null; if (c) { b.fillStyle = c; b.fillRect(hx + i, hy + j, 1, 1); } } });
        } else if ((pop.kind === "heal" || pop.kind === "lvup") && root.PFX && root.PFX[pop.kind]) {
          b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
          root.PFX[pop.kind](b, sx * RES, sy * RES, p, pop.seed || 1);
          b.restore();
        }
      }
    }
    /* 성벽 통로 그림을 눕혀 둔다: 동서 성벽 위 통로 */
    wallTopH(top) {
      if (this._wallTopH && this._wallTopH.src === top) return this._wallTopH.c;
      const c = document.createElement("canvas"); c.width = top.height; c.height = top.width; const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
      g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(top, 0, 0); this._wallTopH = { src: top, c }; return c;
    }
    /* 마을 방벽 · 성벽 (docs/TOWN_GROWTH.md): 가로는 정면 그림, 남북으로 뻗은 쪽은 담 윗면 높이로 올려 모서리에서 이어지고, 남쪽 끝은 정면으로 닫는다 (LPC 성벽 · 울타리 레퍼런스) */
    townWall(b, w, x, y, o, cx, by) {
      const stone = o === O.STONEW || o === O.STONEWV, H = stone ? O.STONEW : O.PALI, V = stone ? O.STONEWV : O.PALIV;
      const front = devImg(stone ? "stonew" : "pali"), top = stone ? devImg("stonewv") : null; if (!front || (stone && !top)) return false;
      const at = (dx, dy) => G.objAt(w, x + dx, y + dy), q = (v) => Math.round(v * RES) / RES, t0 = by - 13, P = TS * RES, dh = front.height / RES, INK = "#2a2226";
      const shadow = (ex, ey, rx, ry) => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); b.fill(); };
      const strip = (yTop) => b.drawImage(top, 2, ((y % 3) + 3) % 3 * P, P, P, cx - 8, yTop, TS, TS);   /* 위에서 본 성벽 통로 한 칸 (양옆 성가퀴) */
      const edge = (x0, yA, yB) => { b.save(); b.beginPath(); b.rect(x0, yA, 4.5, yB - yA); b.clip(); strip(t0 - 2 * TS); strip(t0 - TS); b.restore(); };   /* 통로 가장자리 성가퀴 한 줄 */
      const logCol = (east, n) => { const s0 = east ? 0 : 2 * P, logs = east ? [[9, 10], [0, 10]] : [[79, 10], [87, 10]];
        for (let i = 0; i < n; i++) for (const [sx] of logs) shadow(cx - 8 + (sx - s0) / RES + 3, q(by + 2 - TS + (i + 1) * TS / 3), 3, 1.2);
        for (let i = 0; i < n; i++) for (const [sx, sw] of logs) b.drawImage(front, sx, 0, sw, front.height, cx - 8 + (sx - s0) / RES, q(by + 2 - TS + (i + 1) * TS / 3) - dh, sw / RES, dh); };   /* 한 칸에 셋: 앞(남) 통나무가 뒤 통나무 몸통을 가려 뾰족한 머리가 줄지어 보인다 */
      const vclip = (yA, yB) => { b.save(); b.beginPath(); b.rect(cx - 8, yA, TS, yB - yA); b.clip(); strip(t0 - 2 * TS); strip(t0 - TS); b.restore(); };
      if (o === H) {
        const hW = at(-1, 0) === H, hE = at(1, 0) === H, corner = at(0, -1) === V || at(0, 1) === V, X = (stone ? 6 : 0) + ((hW ? 1 : 0) + (hW && at(-2, 0) === H ? 1 : 0)) * P;   /* 나무 방벽은 0부터: 칸 끝이 통나무 이음매에 와서 모서리 통나무가 반쪽으로 잘리지 않는다 */
        shadow(cx, by + 1, 8, 2.5);
        if (stone) { const hs = this.wallTopH(top); b.drawImage(hs, ((x % 3) + 3) % 3 * P, 0, P, hs.height, cx - 8, t0 - 24, TS, hs.height / RES); b.fillStyle = INK;   /* 가로 성벽 위 통로 (뒤 성가퀴 · 길): 앞 성가퀴가 아랫단을 가린다 */
          if (!hW && !corner) edge(cx - 8, t0 - 24, t0 - 6); if (!hE && !corner) edge(cx + 3.5, t0 - 24, t0 - 6); }   /* 끝 조각: 길 끝을 성가퀴로 막는다 */
        if (corner && !stone && at(0, -1) === V) logCol(hE, 2);   /* 아래 모서리: 세로 통나무 줄을 모서리 칸까지 이어 세워 앞줄과 박자가 끊기지 않게 */
        if (corner && stone && at(0, -1) === V) { b.save(); b.beginPath(); b.rect(hE ? cx - 8 : cx - 3.5, t0 - 24, 11.5, 24); b.clip(); strip(t0 - 2 * TS); strip(t0 - TS); b.restore(); }   /* 아래 모서리: 남북 통로가 앞 성가퀴 뒤까지 내려오고, 안쪽 성가퀴는 빼서 동서 통로와 트인다 */
        b.drawImage(front, X, 0, P, front.height, cx - 8, by + 2 - dh, TS, dh);   /* 가로 세 칸이 그림 한 장을 차례로 나눠 그린다: 이음매가 안 보이게 */
        /* 열린 끝: 나무 방벽은 이음매 외곽선만 더하고, 성벽은 통로 끝과 맞춰 칸 끝에서 자른다 */
        if (stone && !corner) { b.fillStyle = INK; if (!hW) b.fillRect(cx - 8, by + 2 - dh, 0.5, dh); if (!hE) b.fillRect(cx + 7.5, by + 2 - dh, 0.5, dh); }
        if (!hE && !corner && !stone) { const r = 2; b.drawImage(front, X + P, 0, r, front.height, cx + 8, by + 2 - dh, r / RES, dh); }
        if (corner && stone && at(0, -1) !== V) { vclip(t0 - 12, t0); edge(hE ? cx - 8 : cx + 3.5, t0 - 24, t0 - 12); }   /* 위 모서리 조각: 동서 길이 꺾여 내려가고, 뒤 성가퀴와 바깥 성가퀴가 ㄱ자로 만난다 */
        return true;
      }
      if (stone) {
        b.fillStyle = C.shadow; b.fillRect(cx + 8, t0, 3, TS);   /* 빛은 왼쪽 위: 오른쪽 땅에 그림자 */
        strip(t0 - TS); if (at(0, -1) !== V && at(0, -1) !== H) { const hs = this.wallTopH(top); b.save(); b.beginPath(); b.rect(cx - 8, t0 - TS, TS, 4.5); b.clip(); b.drawImage(hs, ((x % 3) + 3) % 3 * P, 0, P, hs.height, cx - 8, t0 - TS, TS, hs.height / RES); b.restore(); }   /* 북쪽 끝 조각: 길 끝을 가로 성가퀴로 막는다 */
        if (at(0, 1) !== V && at(0, 1) !== H) { b.drawImage(front, 38, 0, P, front.height, cx - 8, by + 2 - dh, TS, dh); b.fillStyle = INK; b.fillRect(cx - 8, by + 2 - dh + 5, 0.5, dh - 5); b.fillRect(cx + 7.5, by + 2 - dh + 5, 0.5, dh - 5); }   /* 남쪽 끝은 성가퀴 · 벽면으로 닫는다: 통로 앞에 성가퀴가 솟아 있다 */
        return true;
      }
      const east = [1, 2, -1, -2].some((d) => at(1, d) === H);   /* 모서리 칸의 바깥 통나무 둘(안쪽 먼저)을 그대로 세로로: 가로 방벽과 한 줄로 이어진다 */
      logCol(east, 3);
      return true;
    }
    /** 잠든 곳·기념비 (U7): 겨레 풍습마다 모양이 다르다. 도트로 그 자리에서 그린다 (세 톤 + 굵은 테, 빛은 왼쪽 위) */
    restProp(b, w, x, y, o, cx, by, v) {
      const R = (ox, oy, ww, hh, c) => { b.fillStyle = c; b.fillRect(cx + ox, by + oy, ww, hh); }, OL = "#2a2226";
      const shadow = (rx) => { b.fillStyle = C.shadow; b.beginPath(); b.ellipse(cx + 1, by + 1, rx, 2, 0, 0, Math.PI * 2); b.fill(); };
      if (o === O.MONUMENT) {   /* 기념비: 받침 위 높은 돌, 앞에 새긴 판 */
        shadow(9); R(-8, -4, 17, 5, OL); R(-7, -3, 15, 3, "#8c8478"); R(-7, -3, 15, 1, "#b4ac9c");
        R(-5, -26, 11, 23, OL); R(-4, -25, 9, 21, "#9c968a"); R(-4, -25, 3, 21, "#c2bcae"); R(3, -25, 2, 21, "#77716a"); R(-2, -29, 5, 4, OL); R(-1, -28, 3, 3, "#c2bcae");
        R(-3, -17, 7, 6, "#5a4a2a"); R(-2, -16, 5, 4, "#c8a04a"); return;
      }
      const list = G.restAt(w, x, y), k = list[0] ? list[0].kind : "stone";
      if (k === "stone") { shadow(5); R(-4, -12, 9, 13, OL); R(-3, -11, 7, 11, "#9c968a"); R(-3, -11, 2, 11, "#c2bcae"); R(3, -11, 1, 11, "#77716a"); R(-3, -13, 7, 2, OL); R(-2, -12, 5, 1, "#c2bcae"); R(-1, -8, 3, 1, "#5f5a52"); R(-1, -6, 3, 1, "#5f5a52"); }
      else if (k === "cairn") { shadow(7); for (const [ox, oy, ww] of [[-6, -4, 6], [0, -4, 6], [-3, -8, 6], [-5, -12, 4], [1, -11, 4], [-2, -15, 4]]) { R(ox - 1, oy - 1, ww + 2, 5, OL); R(ox, oy, ww, 3, "#8c8478"); R(ox, oy, ww, 1, "#b4ac9c"); } }
      else if (k === "mound") { shadow(8); b.fillStyle = OL; b.beginPath(); b.ellipse(cx, by - 2, 8, 4, 0, Math.PI, 0); b.fill(); b.fillStyle = "#6f9a4a"; b.beginPath(); b.ellipse(cx, by - 2, 7, 3, 0, Math.PI, 0); b.fill(); R(-4, -5, 4, 1, "#9cc46a");
        if (w.season !== "겨울") for (const [ox, oy, c] of [[-4, -4, "#f0e07a"], [1, -6, "#e8a0c0"], [4, -3, "#fff4f0"]]) R(ox, oy, 2, 2, c); }
      else if (k === "tree") {   /* 엘프: 심은 나무. 잠든 지 오래될수록 커진다 */
        const age = Math.min(1, (w.day - (list[0].day || w.day)) / 120), hh = 8 + Math.round(age * 8), rr = 4 + Math.round(age * 4);
        shadow(rr); R(-1, -hh, 3, hh, OL); R(0, -hh, 1, hh, "#7a5a3a");
        b.fillStyle = OL; b.beginPath(); b.arc(cx, by - hh - rr + 2, rr + 1, 0, Math.PI * 2); b.fill(); b.fillStyle = "#4f8a3a"; b.beginPath(); b.arc(cx, by - hh - rr + 2, rr, 0, Math.PI * 2); b.fill();
        b.fillStyle = "#7cb85a"; b.beginPath(); b.arc(cx - 1, by - hh - rr + 1, Math.max(1, rr - 2), 0, Math.PI * 2); b.fill(); R(2, -3, 4, 3, OL); R(3, -2, 2, 1, "#c8a04a"); }
      else if (k === "pole") {   /* 수인: 바람 장대에 잠든 이마다 천 한 조각, 바람에 살랑 */
        shadow(3); R(-1, -26, 3, 27, OL); R(0, -25, 1, 25, "#9a6a3a");
        const cols = ["#c8503c", "#e0b84a", "#4f7ab8", "#6aa84a", "#a86ab8", "#e8e0d0"], t = this.t || 0;
        list.slice(0, 6).forEach((r, i) => { const yy = -23 + i * 4, sw = Math.round(Math.sin(t * 3 + i) * 1.5); R(1, yy, 6 + sw, 2, cols[(r.nid || i) % cols.length]); });
      }
    }
    /** 굴뚝 연기: fx.js PFX.smoke (4×4 바이어 디더 + 3톤 명암) */
    chimneySmoke(b, w, bd, cx, cy) {
      const h = 6 + w.clock / 60, wk = (w.weather || {}).kind;
      const dense = (h >= 19 || h < 6 || wk === "비" || wk === "폭풍") ? 1 : 0;
      const count = w.season === "겨울" ? 4 : 3, sd = bd.x * 13 + bd.y * 7;
      if (!root.PFX || !root.PFX.smoke) return;
      b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
      root.PFX.smoke(b, Math.round(cx * RES), Math.round(cy * RES), this.t, sd, count, dense);
      b.restore();
    }
    /** 겨루기 그림이 빌려 쓰는 것 (play.js): 살빛과 옷 빛, 소품 그림 */
    tones(n) { const L = lookOf(n, n === (this.w || {}).player); return [L.skin, L.cloth]; }
    decor(k) { return DECOR.img[k] || FURN.img[k] || null; }
    person(b, n, sx, sy, dir, moving, isPlayer, state) {
      let L = lookOf(n, isPlayer);
      if (state && state.held !== undefined) { const hp = HELD16(state.held); L = { ...L, held: hp, key: L.key + "|" + hp }; } // 내 손에는 지금 고른 도구
      else if (n.job === "guard" && n.life && n.life.act === "work" && (this.w || {}).clock >= 780) L = { ...L, held: "lantern", key: L.key + "|lantern" };   /* 밤을 지키는 경비는 등을 든다 */
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, 6, 2, 0, 0, Math.PI * 2); b.fill();
      if (isPlayer) { b.strokeStyle = "rgba(255,220,90,0.9)"; b.lineWidth = 1; b.beginPath(); b.ellipse(sx, sy, 8, 3, 0, 0, Math.PI * 2); b.stroke(); }
      else if (this.hover && this.hover.npc === n.id && this.mouse) this.pickRing(b, sx, sy, 9);   /* 마우스가 가리킨 사람: 발밑 흰 고리 */
      let ht;
      if (this.lamps && !L.kid) { let pr = LAMPC.get(L.key); if (pr === undefined) { pr = (look32(n, L) || {}).prop || null; LAMPC.set(L.key, pr); } if (pr === "lantern" || L.held === "lantern") this.lamps.push([sx * RES - 9, sy * RES - 15, n.id]); }
      if (ART && ART.personFrame32) { // 32×48 (판 40×56, 발끝 (20, 55)): 버퍼 해상도 그대로 찍는다
        const busy = isPlayer && (this.castT > 0 || this.swing > 0 || this.actT > 0 || this.pickT > 0);
        const HP = humanPose({ wx: sx + (this.camQx || 0) / RES, wy: sy + (this.camQy || 0) / RES, t: this.t, seed: (n && n.id || 0) * 1.17 + 0.5, moving, running: !!(state && state.running), isPlayer, work: !!(state && state.work && !L.kid), busy, flash: !!(state && state.flash), dir: dir || "down", hm: n && n._hm });
        if (n) n._hm = HP.hm;
        let pDir = HP.dir;
        let frame = moving ? (state && state.running && MQ32W() ? RUN8[HP.walkIdx % 8] : WALK8[HP.walkIdx % 8]) : 0;   // 연속 위상 걸음 8컷 · 달리기 8컷
        if (isPlayer && (pDir === "left" || pDir === "right")) this.lastHDir = pDir;
        if (isPlayer && this.castT > 0 && MQ32W()) {   // 마법 시전: cast0(영창) → cast2(증폭) → cast1(방출)
          const p = Math.max(0, Math.min(1, 1 - this.castT / 0.45));
          frame = p < 0.34 ? "cast0" : p < 0.68 ? "cast2" : "cast1";
          if (pDir !== "left" && pDir !== "right") pDir = this.lastHDir || "right";
          const cProp = L.held === "staff" || L.held === "wand" ? L.held : null;
          L = { ...L, workProp: cProp, castCol: this.castCol || "#a87ce8", key: L.key + "|cast|" + (cProp || "hand") + "|" + (this.castCol || "") };
        } else if (isPlayer && this.swing > 0 && MQ32W()) {   // 근접 공격: atk0(예비) → atk2(베기) → atk1(마무리)
          const p = Math.max(0, Math.min(1, 1 - this.swing / (this.swingMax || 0.28)));
          frame = p < 0.28 ? "atk0" : p < 0.64 ? "atk2" : "atk1";
          if (pDir !== "left" && pDir !== "right") pDir = this.lastHDir || "right";
          const aProp = L.held && L.held !== "none" ? L.held : null;
          L = { ...L, workProp: aProp, slashCol: this.slashCol || null, key: L.key + "|atk|" + (aProp || "hand") + "|" + (this.slashCol || "") };
        } else if (isPlayer && this.actT > 0 && WORK_SEQ[this.actMo] && MQ32W()) {   /* 일 단계 세상 행동: 그 행동의 몸짓 한 번 (갈기·숙이기·손짓…) */
          frame = workFrame(this.actMo, 0.9 - this.actT) || 0;
          if (pDir !== "left" && pDir !== "right") pDir = this.lastHDir || "right";
          const prop = this.actMo === "till" ? "hoe" : this.actMo === "ham" ? "hammer" : this.actMo === "read" ? "book" : this.actMo === "sweep" ? "broom" : this.actMo === "stir" ? "ladle" : null;
          L = { ...L, workProp: prop, key: L.key + "|act|" + this.actMo + (prop || "") };
        } else if (isPlayer && this.pickT > 0 && MQ32W()) {   // 줍기: 줍는 쪽(네 방향)을 보고 숙여 줍고(crouch0) 바로 선다
          const p = 1 - this.pickT / 0.7; frame = p < 0.10 || p > 0.90 ? 0 : p < 0.24 || p > 0.76 ? "crouch1" : "crouch0"; pDir = this.pickDir;
          L = { ...L, workProp: null, key: L.key + "|pick" };
        }
        if (state && state.work && !moving && !L.kid && (dir === "left" || dir === "right") && MQ32W()) {   // 일하는 몸짓 (자연스러운 숨고르기 포함)
          let pr = LAMPC.get(L.key); if (pr === undefined) { pr = (look32(n, L) || {}).prop || null; LAMPC.set(L.key, pr); }
          const wm = state.task || WORK_MOTION(n.job, pr);
          if (wm && !HP.workPaused) { frame = workFrame(wm[0], HP.workT); if (frame) L = { ...L, workProp: wm[1], pot: !!wm[2], key: L.key + "|w" + wm[1] + (wm[2] ? "p" : "") }; }
        }
        if (state && state.pose && MQ32W()) { frame = state.pose; if (state.prop !== undefined) L = { ...L, workProp: state.prop, key: L.key + "|p" + state.prop }; }   /* 주저앉은 사람 */
        let spr = person32(n, L, pDir || "down", frame);
        if (frame === 0 && HP.mod !== "base") spr = humanVariant(spr, HP.mod);
        const sc = (L.kid ? 0.75 : 1) * ((state && state.scale) || 1); ht = Math.round(24 * sc);   /* scale: 관문 대장처럼 큰 몸 */
        b.save(); b.setTransform(1, 0, 0, 1, 0, 0);
        const fax = spr.width / 2, fay = spr.height - 1;   // 발끝 (판 40×56이면 (20, 55), 여백 둔 88×80이면 (44, 79))
        const srcImg = state && state.flash ? this.whiteFlash(spr) : spr;
        b.drawImage(srcImg, Math.round((sx + HP.dx) * RES - fax * sc), Math.round(sy * RES - fay * sc) - (isPlayer && this.actT > 0 && this.actMo === "yay" ? Math.round(Math.abs(Math.sin((0.9 - this.actT) * 7)) * 6) : 0), Math.round(spr.width * sc), Math.round(spr.height * sc));
        b.restore();
      } else if (ART) {
        const frame = moving ? Math.floor(this.t * 7 + n.id) % 4 : 0, spr = person16(n, L, dir || "down", frame);
        const sc = L.kid ? 0.75 : 1; ht = Math.round(32 * sc);
        b.drawImage(state && state.flash ? this.whiteFlash(spr) : spr, Math.round(sx - 10 * sc), Math.round(sy - 38 * sc), Math.round(20 * sc), Math.round(40 * sc));
      } else {
        const frame = moving ? 1 + (Math.floor(this.t * 8 + n.id) % 2) : 0;
        const spr = personSprite(L, dir || "down", frame);
        const sc = L.kid ? 0.75 : 1, wd = Math.round(20 * sc); ht = Math.round(30 * sc);
        const bob = moving && frame === 1 ? -1 : 0;
        b.drawImage(spr, Math.round(sx - wd / 2), Math.round(sy - ht + 2 * sc) + bob, wd, ht);
      }
      if (isPlayer && state) {
        const item = state.item, it = G.ITEMS[item];
        const dx = { up: 0, down: 4, left: -7, right: 7 }[dir], dy = { up: -8, down: -6, left: -7, right: -7 }[dir];
        if (this.swing > 0) {
          this.swing -= state.dt;
          if (!(ART && ART.personFrame32 && MQ32W())) {
            const a = (1 - this.swing / 0.25) * Math.PI * 0.9 - 0.45 * Math.PI;
            const base = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir];
            b.strokeStyle = "rgba(255,255,255,0.85)"; b.lineWidth = 2; b.beginPath(); b.arc(sx, sy - 9, 12, base + a - 0.6, base + a); b.stroke();
          } else {   /* 휘두른 자국: 베는 순간(p 0.3~0.9) 앞쪽에 도트 초승달이 그어졌다 사라진다. 허공을 쳐도 눌렀다는 게 보이게 */
            const p = Math.max(0, Math.min(1, 1 - this.swing / (this.swingMax || 0.28)));
            if (p > 0.28 && p < 0.95) {
              const f = (dir === "left" || dir === "right" ? dir : this.lastHDir || "right") === "left" ? -1 : 1, k = (p - 0.28) / 0.67, cx = sx + f * 6, cy = sy - 16;
              const col = this.slashCol || "#ffffff", n = 10, shown = Math.min(1, k * 1.8);
              for (let i = 0; i < n; i++) {   /* 굵은 초승달: 어두운 테 위에 밝은 속, 끝으로 갈수록 진하다 */
                const t = i / (n - 1); if (t > shown) break;
                const ang = -1.25 + 2.3 * t, r = 15 - Math.abs(t - 0.5) * 4;
                const px = Math.round(cx + f * Math.cos(ang) * r), py = Math.round(cy + Math.sin(ang) * r);
                b.globalAlpha = Math.max(0, Math.sqrt(1 - k) * (0.6 + 0.4 * t));
                b.fillStyle = "#3a2416"; b.fillRect(px - 1, py - 1, 4, 4);
                b.fillStyle = i > n * 0.6 ? col : "#dfe6ee"; b.fillRect(px, py, 2, 2);
              }
              if (k > 0.25 && k < 0.6) {   /* 주먹·날이 닿는 끝에 작은 별 */
                const ex = Math.round(cx + f * 15), ey = Math.round(cy + 2); b.globalAlpha = 1 - (k - 0.25) / 0.35; b.fillStyle = "#fff4c0";
                b.fillRect(ex - 3, ey, 7, 1); b.fillRect(ex, ey - 3, 1, 7); b.fillRect(ex - 1, ey - 1, 3, 3);
              }
              b.globalAlpha = 1;
            }
          }
        } else if (it && item !== "hand" && item !== "skill" && !(ART && ART.personFrame32 && MQ32W())) {   /* 16px 그림만: 32px 인물은 손에 든 것을 그림으로 쥔다. 그릴 것이 없는 것(주문 · 빵 · 씨앗)에 네모가 떴다 */
          const col = it.weapon ? "#d6dbe2" : it.act === "water" ? "#6fa8d8" : it.act === "chop" || it.act === "till" ? "#8a6a3a" : it.act === "throw" ? "#9a9ea6" : "#e0c070";
          b.fillStyle = "#26180f"; b.fillRect(sx + dx - 1, sy + dy - 1, 5, 5); b.fillStyle = col; b.fillRect(sx + dx, sy + dy, 3, 3);
        }
        if (state.wanted) { b.fillStyle = "#ff5a4a"; const top = sy - ht - 4; for (let i = 0; i < state.wanted; i++) b.fillRect(sx - 5 + i * 4, top, 3, 3); }
      }
    }
    /** 마우스로 고를 대상 표시: 발밑 흰 고리 (내 노란 고리와 같은 모양) */
    pickRing(b, sx, sy, rx) { b.strokeStyle = "rgba(255,255,255,0.95)"; b.lineWidth = 1; b.beginPath(); b.ellipse(sx, sy, rx, rx / 2.6, 0, 0, Math.PI * 2); b.stroke(); }
    animal(b, a, sx, sy, w) {
      const me = w && w.ppos;
      if (this.hover && this.hover.animal === a && this.mouse) this.pickRing(b, sx, sy, a.type === "boar" || a.type === "deer" || a.type === "cow" ? 9 : 6);
      if (a.lead && me) {   /* 목줄: 내 손에서 가축 목까지 한 점 굵기 밧줄 (docs/RANCH.md 4-1) */
        const [mx, my] = this.toBuf(me.x, me.y), x0 = Math.round(mx), y0 = Math.round(my - 14), x1 = Math.round(sx + (a.vx < 0 ? -5 : 5)), y1 = Math.round(sy - 9);
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; b.fillStyle = "#8a6a3a";
        for (let i = 0; i <= n; i++) { const s = i / n; b.fillRect(Math.round(x0 + (x1 - x0) * s), Math.round(y0 + (y1 - y0) * s + Math.sin(s * Math.PI) * 2), 1, 1); }
      }
      const flip = a.vx < 0 ? -1 : 1, hop = Math.abs(a.vx) + Math.abs(a.vy) > 0.2 ? (Math.floor(this.t * 10 + a.id) % 2) : 0;
      const sn = a.sheet || "f_" + a.type;   /* 가축은 l_* 시트 (docs/RANCH.md 10) */
      if (BEASTT.meta && BEASTT.meta[sn]) {   /* 들판 동물 · 가축 시트: 종별 보행 · 뜀 · 풀 뜯기/쪼기 · 호흡 · 피격 밀림 */
        const mv = Math.abs(a.vx) + Math.abs(a.vy) > 0.2, vr = a.vari ?? a.id, fl = flip < 0, dir = fl ? -1 : 1;
        const P = beastPose(sn, { t: this.t, seed: vr * 1.13, mv, flip: fl, hurt: a.hurt, state: a.state, cd: a.cd, isFarm: !!a.sheet, bm: a._bm }); a._bm = P.bm;
        const M = BEASTT.meta[sn].f[BEASTT.meta[sn].a ? 0 : P.fr];
        b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, Math.max(3, M.w / RES / 2.4 * P.shS), 2, 0, 0, Math.PI * 2); b.fill();
        drawBeastFx(b, P.fx, sx + P.dx * dir, sy + 1, fl, this.t);
        drawBeast(b, sn, P.fr, sx + P.dx * dir, sy + 1 + P.dy, fl, a.hurt > 0, vr, this, P.rig);
        return;
      }
      if (root.Spr16) {
        const s = root.Spr16.animal(a.type, hop, a.hurt > 0), big = a.type === "boar" || a.type === "deer" || a.type === "wolf";
        b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, big ? 7 : 4, 2, 0, 0, Math.PI * 2); b.fill();
        if (flip < 0) { b.save(); b.translate(Math.round(sx), 0); b.scale(-1, 1); b.drawImage(s.c, -s.ax, Math.round(sy - s.ay - (a.type === "rabbit" ? hop : 0))); b.restore(); }
        else b.drawImage(s.c, Math.round(sx - s.ax), Math.round(sy - s.ay - (a.type === "rabbit" ? hop : 0)));
        return;
      }
      const R = (x, y, w, h, c) => { b.fillStyle = a.hurt > 0 ? "#ffffff" : c; b.fillRect(flip > 0 ? sx + x : sx - x - w, sy + y, w, h); };
      b.fillStyle = C.shadow; b.beginPath(); b.ellipse(sx, sy, a.type === "boar" || a.type === "deer" ? 6 : 4, 2, 0, 0, Math.PI * 2); b.fill();
      switch (a.type) {
        case "rabbit": R(-3, -5 - hop, 6, 4, "#e9e2d6"); R(2, -8 - hop, 3, 3, "#e9e2d6"); R(3, -11 - hop, 1, 3, "#d9cfc2"); R(4, -7 - hop, 1, 1, "#222"); break;
        case "chicken": R(-3, -6, 6, 5, "#f4f1ea"); R(2, -9, 3, 3, "#f4f1ea"); R(3, -10, 1, 1, "#d33"); R(5, -8, 1, 1, "#e0a030"); R(-1, -1, 1, 1, "#e0a030"); break;
        case "deer": R(-5, -9 - hop, 10, 5, "#a8743f"); R(4, -13 - hop, 3, 5, "#a8743f"); R(5, -16 - hop, 1, 3, "#5a3a20"); R(3, -17 - hop, 1, 2, "#5a3a20"); R(-4, -4, 1, 4, "#7a5430"); R(3, -4, 1, 4, "#7a5430"); R(-5, -8 - hop, 2, 1, "#f0e0c0"); break;
        case "boar": R(-6, -8, 12, 6, "#5a3d2b"); R(5, -7, 3, 4, "#4a3021"); R(7, -5, 2, 1, "#f2ead0"); R(-5, -2, 2, 2, "#3a281c"); R(3, -2, 2, 2, "#3a281c"); R(-3, -9, 6, 1, "#3a281c"); break;
        case "wolf": R(-5, -8, 10, 5, "#8f939a"); R(4, -11, 4, 4, "#8f939a"); R(5, -13, 1, 2, "#6f737a"); R(7, -10, 1, 1, "#f0d040"); R(-7, -9, 3, 2, "#8f939a"); R(-4, -3, 1, 3, "#6f737a"); R(3, -3, 1, 3, "#6f737a"); break;
      }
    }

    // 화면 해상도로 그리는 것: 이름, 말풍선, 마크, 표지
    overlay(ctx, w, state) {
      const P = (bx, by) => [bx * this.px, by * this.px];
      const font = (sz) => `700 ${sz >= 18 ? 24 : 12}px Galmuri11, sans-serif`;   /* 세상 위 글자도 도트 글꼴로, 또렷한 12 · 24px만 */
      if (state.nav && w.ppos && !(root.Play && root.Play.now)) this.navMark(ctx, w, state.nav, P);
      const outline = (text, x, y, sz, fill) => { ctx.font = font(sz); ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,20,10,0.85)"; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); };
      // 건물 간판 글자
      for (const bd of MAP.buildings) {
        if (!bd._signAt || bd.kind === "house") continue;
        const [bx, by] = this.toBuf(bd.x, bd.y);
        if (bx < -100 || by < -60 || bx > this.bw + 100 || by > this.bh + 60) continue;
        const [sx, sy] = P(bd._signAt[0], bd._signAt[1]);
        const sg = { tavern: "meal", forge: "axe", temple: "potion", guild: "sword", market: "old_coin", tailor: "fiber" }[bd.kind]; // 간판 그림 (여관은 벽에 침대 간판이 걸려 있다)
        if (sg && G.insideBuilding(w) !== bd && !(w.towns[bd.town] || {}).fallen && !G.wrecked(w, bd)) { const sz = Math.round(this.px * 7); ctx.imageSmoothingEnabled = false; ctx.drawImage(itemIconCanvas(sg), Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz); }
        const near = w.ppos && Math.hypot(bd.x + bd.w / 2 - w.ppos.x, bd.door[1] + 0.5 - w.ppos.y) < 5;
        if (bd.kind === "tower") { outline(bd.name, sx, sy, 13, ((window.MAGIC_EL || {})[bd.el] || {}).color || "#ffe9a8"); continue; } // 마탑 이름은 멀리서도 보인다
        if (root.Play && root.Play.now && G.insideBuilding(w) === bd) continue;   /* 안에서 일하는 동안에는 간판이 손과 게이지를 가리지 않게 */
        if (near || (this.hover && this.hover.building === bd)) { const [tx, ty] = P(...this.toBuf(bd.x + bd.w / 2, bd.y - 0.7)); outline(bd.kind === "inn" && w.player && w.player.home === bd.town ? `${bd.name} · 내 집` : bd.name, tx, ty, 14, "#ffe9a8"); }
      }
      // 마을 이름
      for (const [id, [x, y]] of Object.entries(G.TOWN_POS)) {
        const [sx, sy] = P(...this.toBuf(x + 0.5, y - 12.5));
        if (sx < -100 || sx > this.cw + 100 || sy < -30 || sy > this.ch + 30) continue;
        outline(w.towns[id].name, sx, sy, 20, "#fff4d6");
      }
      // 주민 이름과 말풍선
      const pp = this.playerBuf;
      for (const e of this.ents) {
        if (e.npc === undefined) continue;   /* 번호가 0인 사람도 사람이다 */
        const [sx, sy] = P(e.x, e.y - 30);
        const near = pp && Math.hypot(e.x - pp[0], e.y - pp[1]) < 40;
        const hov = this.hover && this.hover.npc === e.npc;
        if (e.mark && !(e.k.sayT > 0 && e.k.say)) {   /* 그 사람이 말하는 동안은 말풍선만 */   /* 할 말이 있는 사람: 흰 말풍선 느낌표, 이름표 위로 띄운다 (도트, 1칸씩 까딱인다) */
          const S = Math.max(1, Math.round(this.px)), bob = Math.sin(this.t * 4) > 0 ? S : 0, ox = Math.round(sx - 4.5 * S), oy = Math.round(sy - 14.5 * S - bob);
          MARK.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = MARK_C[row[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(ox + i * S, oy + j * S, S, S); } } });
        }
        else if (e.k.gazeEnd > Date.now() && e.k.gazeAt !== undefined && w.npcs[e.k.gazeAt] && !(typeof Play !== "undefined" && Play.now && Play.now.X)) { const b = thoughtBubble(w.npcs[e.k.gazeAt]), q = Math.max(1, Math.round(this.px / 2)); ctx.imageSmoothingEnabled = false; ctx.drawImage(b, Math.round(sx - 10 * q), Math.round(sy - 2 - b.height * q), b.width * q, b.height * q); }   /* 032 눈치: 마음에 둔 사람 얼굴 */
        if (e.k.chase) outline("★", sx, sy - 14, 14, "#ff6a5a");
        if (near || hov) outline(e.n.name, sx, sy, 13, "#ffffff");
        if (e.k.sayT > 0 && e.k.say) {
          ctx.font = font(13); const L = [""]; for (const q of e.k.say.split(" ")) { const s = L[L.length - 1], t = s ? s + " " + q : q; if (s && ctx.measureText(t).width > 230) L.push(q); else L[L.length - 1] = t; }   /* 긴 말은 여러 줄로 */
          const tw = Math.max(...L.map((s) => ctx.measureText(s).width)) + 14, th = 5 + 17 * L.length;
          const bx = sx - tw / 2, by = sy - 12 - th;
          ctx.fillStyle = "rgba(255,250,235,0.95)"; ctx.strokeStyle = "#5a3d1e"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(bx, by, tw, th, 8); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(sx - 4, by + th); ctx.lineTo(sx, by + th + 6); ctx.lineTo(sx + 4, by + th); ctx.fill();
          ctx.fillStyle = "#3a2a1c"; ctx.textAlign = "center"; L.forEach((s, i) => ctx.fillText(s, sx, by + 16 + 17 * i));
        }
      }
      for (const [text, x, y, big] of this.tags || []) { const [sx, sy] = P(x, y); outline(text, sx, sy, big ? 17 : 14, big ? "#ffd84a" : "#ffffff"); }
      if (this.hoverTile && this.mouse) {   /* 마우스로 고를 한 칸짜리(표지판 · 문 · 노점 · 작업대 · 건물 문): 칸 네 귀퉁이 */
        const [ax, ay] = P(...this.toBuf(this.hoverTile[0], this.hoverTile[1])), [bx2, by2] = P(...this.toBuf(this.hoverTile[0] + 1, this.hoverTile[1] + 1)), L = Math.max(3, (bx2 - ax) / 4);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2, Math.round(this.px / 1.5)); ctx.beginPath();
        for (const [x, y, dx, dy] of [[ax, ay, 1, 1], [bx2, ay, -1, 1], [ax, by2, 1, -1], [bx2, by2, -1, -1]]) { ctx.moveTo(x + dx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy * L); }
        ctx.stroke();
      }
      if (this.hover && this.hover.animal) { const a = this.hover.animal; const [sx, sy] = P(...this.toBuf(a.x, a.y - 1.1)); outline(G.ANIMAL[a.type].name, sx, sy, 12, "#ffeacc"); }
    }
  }

  // ================================================================ 미니맵·전체 지도
  const TILE_COL = (t, season) => {
    const pal = SEASON[season];
    return { [T.GRASS]: pal.g[0], [T.FLOOR]: "#3f7f3c", [T.DIRT]: "#c9a067", [T.GRAVEL]: "#b8a684", [T.SAND]: "#e8d49a", [T.WATER]: "#3f8fd2", [T.DEEP]: "#2a6cb0", [T.CLIFF]: "#8a7150", [T.PAVE]: "#cfc6b4", [T.FIELD]: "#8a5f36", [T.WASTE]: "#8a6b5c", [T.BRIDGE]: "#a87a4c" }[t];
  };
  const MAPGRASS = { 봄: "#8fae62", 여름: "#7fa057" };   /* 지도의 풀밭: 화면의 풀빛은 넓게 칠하면 형광으로 보인다 */
  const baseCache = {};
  function baseMap(w) {
    const key = w.season + (MAP.ver || 0);
    if (baseCache[key]) return baseCache[key];
    const c = document.createElement("canvas"); c.width = MW; c.height = MH;
    const x = c.getContext("2d"), img = x.createImageData(MW, MH);
    for (let i = 0; i < MW * MH; i++) {
      let col = (MAP.tile[i] === T.GRASS && MAPGRASS[w.season]) || TILE_COL(MAP.tile[i], w.season);
      const o = MAP.obj[i];
      if (MAP.block && MAP.block[i] && MAP.tile[i] === T.PAVE) col = "#ded6c6"; else if (MAP.yard && MAP.yard[i]) col = MAP.yard[i] > 1 ? "#6f9a48" : "#b9ae9b";   /* 블록 길 · 화단 · 돌마당 */
      if (o === O.OAK || o === O.PINE || o === O.APPLE) col = "#2f6b34";
      if (MAP.solid[i] >= 0) col = "#9a5a3a";
      const n = parseInt(col.slice(1), 16);
      img.data[i * 4] = n >> 16; img.data[i * 4 + 1] = (n >> 8) & 255; img.data[i * 4 + 2] = n & 255; img.data[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return (baseCache[key] = c);
  }
  /** 지도를 그린다. full이면 전체, 아니면 플레이어 주변을 확대. marks = [{x,y,color,label}] */
  function drawMap(canvas, w, { full, marks = [], scale = 2, zoom = 1, at = null } = {}) {
    const ctx = canvas.getContext("2d"), dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const base = baseMap(w);
    let ox, oy, s;
    if (full) { s = Math.min(r.width / MW, r.height / MH) * zoom; const c = at || w.ppos || { x: MW / 2, y: MH / 2 }, fit = (v, len, all) => (all <= len ? (len - all) / 2 : Math.max(len - all, Math.min(0, len / 2 - v * s))); ox = fit(c.x, r.width, MW * s); oy = fit(c.y, r.height, MH * s); }
    else { s = scale; const c = w.ppos || { x: 76, y: 62 }; ox = r.width / 2 - c.x * s; oy = r.height / 2 - c.y * s; }
    ctx.fillStyle = full ? "#e0d0a8" : "#2a6cb0"; ctx.fillRect(0, 0, r.width, r.height);
    ctx.drawImage(base, ox, oy, MW * s, MH * s);
    const pt = (x, y) => [ox + x * s, oy + y * s];
    if (G.REALM && G.REALM.y1 > 0) {   /* 마계: 가 본 곳만 (2칸 덩어리) */
      for (let y = 0; y <= G.REALM.y1 + 1; y += 2) for (let x = Math.floor((G.REALM.gx - 48) / 2) * 2; x <= G.REALM.gx + 48; x += 2) {
        if (!G.inRealm(x + 1, y + 1) || G.realmSeen(w, x + 1, y + 1)) continue; const [a, c] = pt(x, y); ctx.fillStyle = "#2b2329"; ctx.fillRect(a, c, 2 * s + 0.5, 2 * s + 0.5);
      }
      if (full) { const [q, z] = pt(G.REALM.gx, Math.max(6, G.REALM.y1 * 0.35)); ctx.font = "700 12px Galmuri11, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,6,12,0.9)"; ctx.strokeText("마계", q, z); ctx.fillStyle = "#d8b8e0"; ctx.fillText("마계", q, z); }
      const ch = w.war && w.war.active && G.ensureChain && G.ensureChain(w);
      if (ch) for (const nd of [...ch.nodes, { ...ch.castle, kind: "castle", name: "마왕성" }]) { if (!G.realmSeen(w, nd.x, nd.y - 1)) continue; if (full && nd.name) { const [q, z] = pt(nd.x, nd.y - 1); ctx.font = "700 12px Galmuri11, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,20,10,0.8)"; ctx.strokeText(nd.name, q, z - 9); ctx.fillStyle = "#e8d0f0"; ctx.fillText(nd.name, q, z - 9); } const [a, c] = pt(nd.x, nd.y - 1), r = full ? 5 : 3; ctx.fillStyle = "#2a2226"; ctx.fillRect(a - r - 1, c - r - 1, r * 2 + 2, r * 2 + 2); ctx.fillStyle = nd.taken ? "#526a80" : "#8a6a94"; ctx.fillRect(a - r, c - r, r * 2, r * 2); }
    }
    ctx.font = "700 12px Galmuri11, sans-serif"; ctx.textAlign = "center";
    if (A.gateTowns) {   /* 바깥 길 (지시서 023): 가장자리 마을에서 지도 끝으로 난 길과 그 끝의 표지. 바깥 상단이 이 길로 들고 난다 */
      const ps = Object.values(G.TOWN_POS), cx = ps.reduce((a, p) => a + p[0], 0) / ps.length, cy = ps.reduce((a, p) => a + p[1], 0) / ps.length;
      for (const g of A.gateTowns(w)) {
        const p = G.TOWN_POS[g.id]; if (!p) continue;
        let dx = p[0] - cx, dy = p[1] - cy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const M = 14, k = Math.max(0, Math.min(dx > 0 ? (MW - M - p[0]) / dx : dx < 0 ? (p[0] - M) / -dx : 1e9, dy > 0 ? (MH - M - p[1]) / dy : dy < 0 ? (p[1] - M) / -dy : 1e9));   // 가장자리 바다 · 글자가 잘리지 않게 안쪽에서 멈춘다
        const [a, b] = pt(p[0], p[1]), [c, d] = pt(p[0] + dx * k, p[1] + dy * k), z = full ? 1 : 0.7;
        ctx.strokeStyle = "#7a5a34"; ctx.lineWidth = 2 * z; ctx.setLineDash([4 * z, 3 * z]); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#5a3d20"; ctx.fillRect(c - 1 * z, d - 6 * z, 2 * z, 8 * z);   // 표지 기둥
        ctx.fillStyle = "#d8b878"; ctx.strokeStyle = "#3a2a1c"; ctx.lineWidth = 1; ctx.fillRect(c - 5 * z, d - 9 * z, 10 * z, 5 * z); ctx.strokeRect(c - 5 * z, d - 9 * z, 10 * z, 5 * z);
        if (full) { ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,20,10,0.8)"; ctx.strokeText("바깥 길", c, d - 13); ctx.fillStyle = "#f0dca8"; ctx.fillText("바깥 길", c, d - 13); }
      }
    }
    for (const [id, [x, y]] of Object.entries(G.TOWN_POS)) {
      const [sx, sy] = pt(x, y - (full ? 13 : 12));
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,20,10,0.8)"; ctx.strokeText(w.towns[id].name, sx, sy); ctx.fillStyle = w.towns[id].fallen ? "#ff9b8a" : "#fff4d6"; ctx.fillText(w.towns[id].name, sx, sy);
    }
    const seen = []; if (full) for (const [id, [x, y]] of Object.entries(G.TOWN_POS)) { const [a, c] = pt(x, y - 13), wd = ctx.measureText(w.towns[id].name).width; seen.push([a - wd / 2, c - 12, a + wd / 2, c + 2]); }
    const roomy = (t, x, y) => { const wd = ctx.measureText(t).width, q = [x - wd / 2, y - 12, x + wd / 2, y + 2]; if (seen.some((o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) return false; seen.push(q); return true; };
    for (const m of marks) {
      const [sx, sy] = pt(m.x, m.y);
      if (m.shape === "home") { // 내 집: 작은 집 모양 (지붕 + 벽)
        const r = full ? 6 : 4;
        ctx.fillStyle = m.color; ctx.strokeStyle = "#3a2a1c"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(sx - r, sy - 1); ctx.lineTo(sx, sy - r - 2); ctx.lineTo(sx + r, sy - 1); ctx.lineTo(sx + r - 1, sy - 1); ctx.lineTo(sx + r - 1, sy + r); ctx.lineTo(sx - r + 1, sy + r); ctx.lineTo(sx - r + 1, sy - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (m.shape === "post") {   /* 국경 초소: 나라 빛깔 깃발 */
        ctx.fillStyle = "#f4eedd"; ctx.fillRect(sx - 2, sy - 17, 4, 20); ctx.fillRect(sx, sy - 17, 15, 12); ctx.fillStyle = "#26180f"; ctx.fillRect(sx - 1, sy - 16, 2, 18); ctx.fillStyle = m.color; ctx.fillRect(sx + 1, sy - 16, 13, 10);
      } else if (m.shape === "ruin") {   /* 싸운 자리: 엇갈린 칼자국 */
        for (const [col, lw] of [["#f4eedd", 4], ["#8a2f22", 2]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(sx - 4, sy - 4); ctx.lineTo(sx + 4, sy + 4); ctx.moveTo(sx + 4, sy - 4); ctx.lineTo(sx - 4, sy + 4); ctx.stroke(); }
      } else { ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(sx, sy, m.r || (full ? 4 : 2.5), 0, Math.PI * 2); ctx.fill(); }
      if (m.label && full) { ctx.font = "700 12px Galmuri11, sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,20,10,0.8)"; const ly = sy - (m.shape === "post" ? 21 : 7); if (!roomy(m.label, sx, ly)) continue; ctx.strokeText(m.label, sx, ly); ctx.fillStyle = "#fff"; ctx.fillText(m.label, sx, ly); }
    }
    if (w.ppos) {
      const [sx, sy] = pt(w.ppos.x, w.ppos.y);
      ctx.fillStyle = "#ffd75a"; ctx.strokeStyle = "#3a2a1c"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 5, sy + 4); ctx.lineTo(sx - 5, sy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return { ox, oy, s };
  }

  // ================================================================ 아이템 아이콘 (16×16 도트)
  /* 아이템마다 [모양, 색]. 새 아이템은 정의에 art: [모양, 색]을 주면 되고, 없으면 상자 모양으로 그린다. */
  const ITEM_ART = {
    hand: ["hand", "#e8c4a0"], skill: ["spark", "#e8c86a"], hoe: ["hoe", "#8a8f98"], can: ["can", "#6fa0c8"], axe: ["axe", "#a8aeb6"], stone_axe: ["axe", "#8f8a80"],
    dagger: ["blade", "#c8ced6"], sword: ["sword", "#d6dbe2"], stone_spear: ["spear", "#8f8a80"], rune_spear: ["spear", "#7cb7e8"],
    seed_turnip: ["bag", "#e8e0c8"], seed_potato: ["bag", "#c9a06a"], seed_wheat: ["bag", "#e0c060"], seed_berry: ["bag", "#d05060"], seed_pumpkin: ["bag", "#e08a3a"],
    turnip: ["root", "#efe8f0"], potato: ["round", "#b8915c"], wheat: ["wheat", "#e0c060"], strawberry: ["berry", "#d8404a"], pumpkin: ["round", "#e0842a"],
    apple: ["round", "#d0443a"], berry: ["berries", "#6a4ab0"], mushroom: ["shroom", "#c8483a"], herb: ["leaf", "#5aa84a"], flower: ["flower", "#e8c84a"],
    rope: ["rope", "#c8a46a"], yarn: ["yarn", "#c8705a"], fried_egg: ["friedegg", "#f4f0e6"], cheese: ["cheese", "#e8c050"], milk_stew: ["bowl", "#e8dcc4"], egg_bread: ["eggbread", "#e8c070"], egg: ["egg", "#f2ead8"], milk: ["bottle", "#f4f2ea"], wool: ["wool", "#ece6d6"], meat: ["meat", "#c0605a"], roast: ["meat", "#a05a30"], hide: ["hide", "#8a6038"], wood: ["log", "#a07040"], branch: ["stick", "#9a7448"], stone: ["rock", "#9aa0a6"], fiber: ["fiber", "#8ab060"],
    bread: ["bread", "#d8a860"], meal: ["bowl", "#b8703a"], dish: ["bowl", "#d8903a"], honey_cake: ["cake", "#e8c070"], honey: ["jar", "#e0a830"],
    potion: ["bottle", "#d04a5a"], salve: ["jar", "#9ac08a"], fever_tonic: ["bottle", "#6aa86a"], elixir: ["bottle", "#7cb7e8"],
    old_coin: ["coin", "#d8b84a"], relic: ["urn", "#b08a60"], scroll_medicine: ["scroll", "#e8dcc0"], scroll_rune: ["scroll", "#e8dcc0"], scroll_elixir: ["scroll", "#e8dcc0"], scroll_dragon: ["scroll", "#d8c8a8"],
    lost_bag: ["bag", "#8a5a3a"], basket: ["basket", "#c9a24a"], chair: ["chair", "#a07040"], table: ["table", "#a07040"], rug: ["rug", "#6fae5a"], flowerpot: ["pot", "#c46a3a"],
  };
  /* 품종 재료 16칸 도트 (손으로 찍은 판, 글자는 팔레트, 외곽선은 pixelCanvas가 두른다). 빛은 왼쪽 위 */
  const ITEM_PX = {
    blue_iron: [{"k": "#5c6068", "m": "#8a9098", "l": "#b8bec4", "a": "#2a4a80", "b": "#4a80c0", "c": "#a8d8f8"}, "................/................/......mmll....../....mmlllmmm..../...mllmaammmm.../..mllmabcamkm.../..mlmmabbammkm../..mmmmmaammmkm../.mmmmmmmmaammk../.mlmaammmabcamk./.mmabcamkmabamk./.mmmaamkmmmaakk./..kmmmkmmmmmkk../...kkkkkkkkkk.../................/................"],
    red_iron: [{"k": "#5a4a44", "m": "#86766c", "l": "#b0a296", "a": "#6a2418", "b": "#b04a30", "c": "#e8906a"}, "................/................/......mmll....../....mmlllmmm..../...mllmmmmmmm.../..mllmabbmmkm.../..mlmmbcbammkm../..mmmmabammmkm../.mmmmmmmmmabmk../.mlmmmmmmabcak../.mmmabammmbaamk./.mmmbcbmkmmmmkk./..kmaabmmmmmkk../...kkkkkkkkkk.../................/................"],
    oak: [{"n": "#d0a040", "w": "#f0d080", "k": "#4a2c18", "m": "#6e4426", "l": "#946038", "r": "#c89868", "s": "#a87848", "a": "#8a5a2a", "g": "#5a7a2a"}, "...........k..../.........kakak../........akakaka./........nwwnnnn./.........wnnnn../..........nnn.../..mmmmmmmmrrrr../.mllllllllrsssr./.mlmmlmmmlrsrsr./.mmmmmmmmmrsrsr./.mmkmmmkmmrsssr./.kkkkkkkkkkrrrr./................/................/................/................"],
    pine: [{"c": "#8a5226", "d": "#4e2c14", "e": "#c08848", "k": "#8a5c34", "m": "#b0804a", "l": "#d4a868", "r": "#ecd09a", "s": "#d8b278", "g": "#2e6a3a", "h": "#4a9a4a"}, "..........hg..../........ecece.../........cdcdc.../........ecece.../.........cdc..../..........d...../..mmmmmmmmrrrr../.mllllllllrsssr./.mlmlllmllrsrsr./.mmmmmmmmmrsrsr./.mmkmmmmkmrsssr./.kkkkkkkkkkrrrr./................/................/................/................"],
    moon_herb: [{"y": "#e8c840", "w": "#fff4a8", "o": "#b89020", "g": "#3a7a2a", "h": "#6aa84a"}, "................/......yyy......./.....ywwyy....../...yyywoyyyy..../..ywwyooyowy..../..yyyyyoyyyy..../....yyywyy....../.....yyyy......./.......g......../...hh..g..hh..../..hhhh.g.hhhh.../...hhhhgghhh..../.......g......../.......g......../................/................"],
    dew_herb: [{"k": "#1e5a5a", "m": "#3a8a80", "l": "#7ac0b0", "w": "#e8f8ff", "b": "#8ad0f0", "s": "#2a6a3a"}, ".......b......../......bwb......./...mmm....mmm.../..mllmm..mmllm../..mlwbmm.mmlbm../..mmbbmm.mmbmm../...mmmkm.mkmm.../....mmkk.kkm..../......kssk....../.....mmssmm...../....mllssmlm..../....mmlsmmmm..../.....mmsmmm...../.......s......../.......s......../................"],
    red_cap: [{"a": "#6a1418", "b": "#b02028", "c": "#e85a4a", "w": "#fff0e0", "s": "#e8dcc0", "t": "#b8a888"}, "................/.......cc......./......cccb....../.....ccwcbb...../....cccbbwbb..../...ccwbbbbbab.../..cbbbbbwbbbaa../..aaaaaaaaaaaa../......sst......./......sst......./......sst......./.....ssstt....../.....sstt......./................/................/................"],
    silk_grass: [{"g": "#5a8a3a", "h": "#9ac868", "w": "#e0f0b8", "r": "#c84a5a", "q": "#e88a90"}, "................/...h..w..h..w.../...h.wh.hw.hw.../....hwhghwhw..../....hwhghwh...../.....hwghwh...../.....hwghw....../.....rrrrrr...../.....rqqqqr...../......hwgh....../......hwgh....../.....hwgghw...../.....hw.ghw...../....hw...ghw..../................/................"],
    clear_gem: [{"a": "#2a7a98", "b": "#5ab8d0", "c": "#a8e8f0", "w": "#ffffff", "k": "#6e7178", "m": "#9aa0a6"}, "................/................/......bcc......./.....bcwcb....../....bccwcbb...../...bcccccbba..../...bcbcbbbaa..../..mbccbbbbaam.../..mmbbbbbaamm.../.mmmmbbbaammmm../.mmmmmmammmmkm../..kmmmmmmmmkk.../...kkkkkkkk...../................/................/................"],
    fire_gem: [{"a": "#a82818", "b": "#e86020", "c": "#ffc040", "w": "#fff8c0", "k": "#4a3a34", "m": "#6e5e56"}, "................/................/........c......./.......cwc....../......bcwcb...../..c..bccccbb..../..cb.bcbccba..../..mbbbbcbbaam.../..mmabbbbaamm.../.mmmmabbaammmm../.mmmmmmammmmkm../..kmmmmmmmmkk.../...kkkkkkkk...../................/................/................"],
    silver: [{"k": "#6a6e78", "m": "#a8aeb8", "l": "#d8dce4", "w": "#ffffff"}, "................/................/................/................/....llllllll..../...lwwlllllml.../..lwllllllllml../.lllllllllllmmm./.mmmmmmmmmmmmkk./.mmlmmmmmmmmmkk./.mmmmmmmmmmmmk../.kkkkkkkkkkkk.../................/................/................/................"],
    black_wheat: [{"a": "#2e2028", "b": "#5a4048", "c": "#8a6a6a", "s": "#9a7a40", "t": "#c8a860"}, "................/......c.c......./.....cbcbc....../.....bbcbb....../....cbabcbc...../....bbabbbb...../....cbabcbc...../.....babbb....../.....cbbbc....../......bab......./.......s......../.......s..t...../.......s.tt...../.......stt....../.......s......../................"],
    blue_egg: [{"a": "#4a7a98", "b": "#7ab0c8", "c": "#b8dce8", "w": "#ffffff", "d": "#3a5a78"}, "................/................/......bbbb....../.....bccbbb...../....bcwcbbbb..../....bcwbbdbb..../...bbcbbbbbba.../...bbbbdbbbba.../...bdbbbbbdba.../...bbbbbbbbaa.../....bbbdbbaa..../....abbbbaaa..../.....aaaaaa...../................/................/................"],
    goat_milk: [{"k": "#7a4a2a", "m": "#b0703a", "l": "#d89858", "w": "#f8f0dc", "c": "#e8dcc0"}, "................/................/.....wwwww....../....mwccwwm...../....kmmmmmk...../.....mllmk....../....mllmmmkkk.../...mlllmmmmk.k../...mllmmmmmk.k../...mlmmmmmmkk.../...mmmmmmmmk..../....mmmmmmk...../.....kkkkk....../................/................/................"],
    boar_meat: [{"a": "#5a1e1a", "b": "#8a3a2e", "c": "#b8604a", "f": "#f0e0d0", "g": "#d8c4b0"}, "................/................/....bbbbbb....../...bccfcbbb...../..bcfcbbfbbb..../..bcbbfbbbfbb.../..bbfbbbfbbbba../..bbbbfbbbfbba../...bbfbbbbbbaa../...abbbbbbbaagg./....aabbbbaa.gff/......aaaa....gg/................/................/................/................"],
    red_turnip: [{"a": "#7a1a2e", "b": "#b8304a", "c": "#e8708a", "w": "#f8d8e0", "g": "#3a7a2a", "h": "#6aa84a", "t": "#e8e0d0"}, "................/....h.....h...../...hgh...hgh..../....hgh.hgh...../.....hgggh....../......ggg......./.....bbbbbb...../....bcwcbbbb..../...bccwbbbbba.../...bccbbbbbba.../...bbbbbbbbaa.../....bbbbbbaa..../.....abbbaa...../.......tt......./........t......./................"],
    purple_potato: [{"a": "#3e2050", "b": "#6a3e80", "c": "#9a6ab0", "i": "#c088d8", "j": "#e0b8f0", "e": "#2a1638"}, "................/................/................/.....bbbb......./...bbcccbbb...../..bccbebbbbb..../..bcbbbbbbeba.../.bbbbbebbbbbaa../.bbbbbbbbbbaa.../..abbbbbiiijj.../...aaabiiijjjj../.......iijjiij../.......iiiijji../........iiiii.../................/................"],
  };
  const iconCache = new Map();
  function itemIconCanvas(id) {
    if (iconCache.has(id)) return iconCache.get(id);
    const tex = ITEM_TEX.img[ITEM_ALIAS[id] || id];
    if (tex) { const c = pixelCanvas(tex.width, tex.height, () => {}); c.getContext("2d").drawImage(tex, 0, 0); iconCache.set(id, c); return c; }
    if (ITEM_PX[id]) { const [pal, g] = ITEM_PX[id], c = pixelCanvas(16, 16, (R) => g.split("/").forEach((row, y) => [...row].forEach((ch, x) => R(x, y, 1, 1, pal[ch])))); iconCache.set(id, c); return c; }
    const it = G.ITEMS[id] || {}, [shape, col] = it.art || ITEM_ART[id] || ["box", "#9a8a70"];
    const d = shade(col, -0.3), l = shade(col, 0.3);
    const c = pixelCanvas(16, 16, (R) => {
      switch (shape) {
        case "hand": R(4, 7, 8, 6, col); R(4, 3, 2, 5, col); R(6, 2, 2, 6, col); R(8, 2, 2, 6, col); R(10, 3, 2, 5, col); R(12, 7, 2, 3, col); R(5, 12, 6, 1, d); break;
        case "spark": R(7, 2, 2, 12, col); R(2, 7, 12, 2, col); R(5, 5, 6, 6, l); R(7, 7, 2, 2, "#ffffff"); break;
        case "hoe": R(7, 4, 2, 11, "#8a6238"); R(3, 2, 8, 3, col); R(3, 5, 2, 2, d); break;
        case "can": R(3, 6, 8, 7, col); R(3, 6, 8, 2, l); R(11, 7, 3, 2, col); R(13, 5, 2, 2, d); R(5, 3, 4, 3, d); break;
        case "axe": R(7, 3, 2, 12, "#8a6238"); R(3, 2, 6, 6, col); R(3, 2, 6, 1, l); R(2, 3, 1, 4, d); break;
        case "blade": R(7, 2, 2, 8, col); R(7, 2, 1, 8, l); R(5, 10, 6, 1, "#8a6238"); R(7, 11, 2, 3, "#6a4a2a"); break;
        case "sword": R(7, 1, 2, 10, col); R(7, 1, 1, 10, l); R(4, 11, 8, 1, "#c8a040"); R(7, 12, 2, 3, "#6a4a2a"); break;
        case "spear": R(7, 5, 2, 10, "#8a6238"); R(6, 1, 4, 5, col); R(7, 0, 2, 2, l); break;
        case "bag": R(4, 6, 8, 8, "#c8b088"); R(5, 4, 6, 2, "#a89068"); R(6, 9, 4, 3, col); break;
        case "root": R(5, 4, 6, 7, col); R(6, 11, 4, 2, col); R(7, 13, 2, 2, d); R(5, 2, 2, 3, "#5aa84a"); R(9, 1, 2, 4, "#5aa84a"); R(5, 4, 6, 2, "#c890c8"); break;
        case "round": R(4, 5, 8, 8, col); R(3, 6, 10, 6, col); R(5, 6, 3, 2, l); R(7, 3, 2, 3, "#5a8a3a"); R(4, 11, 8, 2, d); break;
        case "wheat": R(7, 6, 2, 9, "#b89040"); for (let k = 0; k < 4; k++) { R(5, 2 + k * 2, 2, 2, col); R(9, 2 + k * 2, 2, 2, col); } R(7, 1, 2, 2, col); break;
        case "berry": R(4, 5, 8, 8, col); R(5, 12, 6, 2, col); R(5, 6, 1, 1, "#ffe0a0"); R(8, 8, 1, 1, "#ffe0a0"); R(10, 6, 1, 1, "#ffe0a0"); R(5, 3, 6, 2, "#4a9a3a"); break;
        case "berries": R(3, 7, 4, 4, col); R(8, 5, 4, 4, col); R(7, 10, 4, 4, col); R(4, 7, 1, 1, l); R(9, 5, 1, 1, l); R(8, 10, 1, 1, l); break;
        case "shroom": R(3, 4, 10, 4, col); R(4, 3, 8, 1, col); R(6, 8, 4, 6, "#efe6d0"); R(5, 5, 2, 1, "#ffffff"); R(9, 4, 2, 1, "#ffffff"); break;
        case "leaf": R(7, 8, 2, 7, "#3a7a2a"); R(3, 4, 5, 5, col); R(8, 2, 5, 6, col); R(4, 5, 2, 2, l); R(9, 3, 2, 2, l); break;
        case "flower": R(7, 8, 2, 7, "#3a8a3a"); R(5, 3, 6, 6, col); R(4, 5, 8, 2, col); R(7, 5, 2, 2, "#c86a2a"); break;
        case "meat": R(3, 4, 9, 8, col); R(4, 3, 7, 1, col); R(5, 5, 4, 3, l); R(11, 10, 3, 3, "#f0e8d8"); R(13, 12, 2, 2, "#f0e8d8"); break;
        case "hide": R(3, 3, 10, 10, col); R(2, 5, 1, 6, col); R(13, 5, 1, 6, col); R(5, 5, 6, 6, l); break;
        case "log": R(2, 5, 12, 7, col); R(2, 5, 12, 1, l); R(11, 5, 3, 7, "#d8b080"); R(12, 7, 1, 3, d); break;
        case "stick": R(3, 11, 2, 2, col); R(5, 9, 2, 2, col); R(7, 7, 2, 2, col); R(9, 5, 2, 2, col); R(11, 3, 2, 2, col); R(8, 9, 3, 2, col); break;
        case "rock": R(3, 6, 10, 7, col); R(5, 4, 6, 2, col); R(4, 6, 4, 2, l); R(3, 11, 10, 2, d); break;
        case "fiber": for (let k = 0; k < 4; k++) R(4 + k * 2, 3 + (k % 2), 1, 11, col); R(3, 7, 10, 2, d); break;
        case "bread": R(2, 6, 12, 7, col); R(3, 5, 10, 1, col); R(4, 7, 2, 1, l); R(7, 7, 2, 1, l); R(10, 7, 2, 1, l); R(2, 11, 12, 2, d); break;
        case "bowl": R(2, 7, 12, 3, "#efe6d0"); R(3, 10, 10, 3, "#d8ccb0"); R(3, 6, 10, 2, col); R(5, 3, 1, 3, "#e8e8e8"); R(9, 2, 1, 3, "#e8e8e8"); break;
        case "cake": R(3, 7, 10, 6, col); R(3, 6, 10, 2, "#f8f0e0"); R(7, 3, 2, 3, "#d04a4a"); R(3, 10, 10, 1, d); break;
        case "jar": R(4, 5, 8, 9, col); R(5, 3, 6, 2, "#8a6238"); R(5, 6, 2, 5, l); break;
        case "bottle": R(4, 7, 8, 7, col); R(6, 3, 4, 4, "#c8d8e0"); R(6, 2, 4, 1, "#8a6238"); R(5, 8, 2, 3, l); break;
        case "coin": R(3, 3, 10, 10, col); R(4, 2, 8, 12, col); R(6, 5, 4, 6, d); R(5, 4, 2, 2, l); break;
        case "urn": R(4, 5, 8, 9, col); R(5, 3, 6, 2, col); R(3, 7, 1, 4, d); R(12, 7, 1, 4, d); R(5, 9, 6, 1, d); break;
        case "envelope": R(1, 4, 14, 9, "#dcdcd6"); R(1, 4, 14, 1, "#f0eee6"); R(1, 12, 14, 1, "#b0b4b8"); for (let k = 0; k < 4; k++) { R(2 + k, 5 + (k >> 1), 1, 1, "#b0b4b8"); R(13 - k, 5 + (k >> 1), 1, 1, "#b0b4b8"); } R(6, 8, 4, 2, "#94403a"); R(7, 7, 2, 4, "#94403a"); R(7, 7, 1, 1, "#cc7a66"); R(8, 10, 1, 1, "#6a2a2c"); R(9, 9, 1, 1, "#6a2a2c"); break;   /* 032 편지 A: 흰 봉투 + 붉은 봉랍 */
        case "scroll": R(3, 4, 10, 8, col); R(2, 3, 2, 10, "#a8865a"); R(12, 3, 2, 10, "#a8865a"); R(5, 6, 6, 1, "#7a6a50"); R(5, 8, 5, 1, "#7a6a50"); break;
        case "egg": R(5, 4, 6, 9, col); R(4, 6, 8, 6, col); R(6, 3, 4, 1, col); R(6, 5, 2, 3, "#ffffff"); R(5, 11, 6, 2, d); break;
        case "wool": R(3, 6, 10, 6, col); R(4, 4, 4, 3, col); R(8, 4, 4, 3, col); R(2, 8, 2, 3, col); R(12, 8, 2, 3, col); R(5, 5, 2, 1, "#ffffff"); R(4, 11, 8, 2, d); R(6, 8, 1, 1, d); R(9, 9, 1, 1, d); break;
        case "yarn": R(5, 3, 6, 10, col); R(3, 5, 10, 6, col); R(4, 4, 8, 8, col); R(4, 6, 1, 4, d); R(6, 4, 1, 8, d); R(8, 4, 1, 8, d); R(10, 5, 1, 6, d); R(5, 4, 1, 2, l); R(12, 11, 2, 1, col); R(13, 12, 2, 1, col); R(14, 13, 1, 1, d); break;
        case "eggbread": R(2, 7, 12, 6, col); R(3, 6, 10, 1, col); R(3, 6, 10, 1, l); R(6, 8, 4, 3, "#f0c030"); R(7, 8, 2, 1, "#ffe080"); R(2, 12, 12, 1, d); break;
        case "friedegg": R(2, 6, 12, 6, col); R(3, 5, 10, 8, col); R(6, 7, 4, 4, "#e8b020"); R(7, 7, 2, 1, "#ffe080"); R(3, 12, 10, 1, d); break;
        case "cheese": R(3, 7, 10, 6, col); R(5, 5, 8, 2, col); R(9, 3, 4, 2, col); R(3, 7, 10, 1, l); R(6, 9, 2, 2, d); R(10, 10, 1, 1, d); R(3, 12, 10, 1, d); break;
        case "rope": R(4, 3, 8, 2, col); R(3, 5, 2, 6, col); R(11, 5, 2, 6, col); R(4, 11, 8, 2, col); R(6, 6, 4, 1, d); R(6, 9, 4, 1, d); R(5, 5, 6, 1, l); R(11, 12, 3, 2, d); break;
        case "basket": R(2, 7, 12, 7, col); for (let k = 3; k < 14; k += 2) R(k, 7, 1, 7, d); R(4, 3, 8, 1, d); R(3, 4, 1, 3, d); R(12, 4, 1, 3, d); break;
        case "chair": R(4, 2, 8, 6, col); R(4, 8, 8, 2, l); R(4, 10, 2, 5, d); R(10, 10, 2, 5, d); break;
        case "table": R(2, 5, 12, 3, l); R(2, 8, 12, 1, d); R(3, 9, 2, 6, d); R(11, 9, 2, 6, d); break;
        case "stairs_up": // 뒤쪽(위)으로 올라가는 나무 계단: 위로 갈수록 밝고, 꼭대기는 위층으로 뚫린 어둠
          R(1, -5, 14, 20, "#26180f"); R(2, -4, 2, 18, "#a8743f"); R(12, -4, 2, 18, "#7a5230"); R(2, -4, 1, 18, "#d29a5c");
          R(4, -4, 8, 3, "#1a100a");
          for (const [y, c] of [[-1, "#e0b070"], [3, "#d29a5c"], [7, "#b07a44"], [11, "#8a5a32"]]) { R(4, y, 8, 3, c); R(4, y + 3, 8, 1, "#5a3a20"); }
          break;
        case "stairs_down": // 바닥에 뚫린 계단 구멍: 아래로 갈수록 어둡다
          R(1, 1, 14, 14, "#26180f"); R(2, 2, 12, 1, "#9a948a"); R(2, 2, 1, 12, "#9a948a");
          for (const [y, c] of [[3, "#b07a44"], [6, "#8a5a32"], [9, "#5a3a20"], [12, "#3a2414"]]) { R(3, y, 10, 2, c); R(3, y + 2, 10, 1, "#1a100a"); }
          break;
        case "shelf": { // 책장: 두 칸에 색색의 책등
          ol(1, -5, 14, 18); R(1, -5, 14, 18, "#7a5230"); R(1, -5, 14, 1, "#a8743f");
          for (const y0 of [-3, 4]) { R(2, y0, 12, 6, "#3a2414"); [["#b8463a", 2], ["#5b80c2", 2], ["#e2b84a", 1], ["#4f7041", 2], ["#ece4d2", 1], ["#7a5ab0", 2]].reduce((x, [c, wd]) => { R(x, y0 + 1 + (x % 3 === 0 ? 1 : 0), wd, 5 - (x % 3 === 0 ? 1 : 0), c); return x + wd + 0; }, 3); }
          R(1, 11, 14, 2, "#5a3a20"); break;
        }
        case "rug": R(2, 3, 12, 10, col); R(4, 5, 8, 6, "#e8c45a"); R(6, 7, 4, 2, col); break;
        case "pot": R(4, 8, 8, 7, col); R(4, 8, 8, 1, l); R(7, 2, 2, 6, "#3a8a3a"); R(4, 3, 3, 3, "#e57ab0"); R(9, 4, 3, 3, "#4fae4a"); break;
        default: R(3, 4, 10, 10, col); R(3, 4, 10, 2, l); R(7, 6, 2, 6, d);
      }
    });
    iconCache.set(id, c);
    return c;
  }
  root.itemIcon = (id, size = 24) => { const key = ITEM_ALIAS[id] || id, src = itemIconCanvas(id), c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src, 0, 0); if (!ITEM_TEX.img[key] && (!ITEM_TEX.files || ITEM_TEX.files[key])) { if (!ITEM_TEX.wait.has(key)) ITEM_TEX.wait.set(key, []); ITEM_TEX.wait.get(key).push(c); } c.className = "icon"; const z = c.width * Math.max(1, Math.round(size / c.width)); c.style.width = z + "px"; c.style.height = z + "px";   /* 도트 그림은 정수 배로만 */ c.setAttribute("aria-hidden", "true"); return c; };
  root.WorldView = View; View.icon = itemIconCanvas;
  /* 나라 깃발 · 마을 휘장 (docs/UI_TOWN_PICK.md): 칸에 색을 찍고 둘레에 짙은 외곽선. 그림은 Art16.CHARGES(12×12) */
  function pxCanvas(w, hh, paint, scale) {
    const buf = new Array(w * hh).fill(null), set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < hh) buf[y * w + x] = c; }, get = (x, y) => (x >= 0 && y >= 0 && x < w && y < hh ? buf[y * w + x] : null);
    paint(set, get);
    const out = buf.slice(); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (!get(x, y) && (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1))) out[y * w + x] = "#26180f";
    const c = document.createElement("canvas"); c.width = w; c.height = hh; const x = c.getContext("2d");
    out.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(i % w, (i / w) | 0, 1, 1); } });
    c.style.width = w * (scale || 1) + "px"; c.style.height = hh * (scale || 1) + "px"; c.style.imageRendering = "pixelated"; return c;
  }
  const chargeAt = (set, get, kind, ox, oy, col, edge) => { const R = (ART && ART.CHARGES && ART.CHARGES[kind]) || []; const on = (x, y) => R[y] && R[y][x] === "#";
    R.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "#") set(ox + x, oy + y, col); else if (edge && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) set(ox + x, oy + y, edge); })); };
  root.drawBanner = (cr, scale) => pxCanvas(26, 60, (set) => {
    const W0 = 3, W1 = 22, top = 4, body = cr.shape === "fringe" ? 51 : 48, f = cr.field, lt = shade(f, 0.18), dk = shade(f, -0.25), band = shade(f, 0.22);
    for (let x = 0; x < 26; x++) { set(x, 1, "#8a6040"); set(x, 2, "#6a4630"); } set(0, 0, "#6a4630"); set(25, 0, "#6a4630");   /* 깃대 */
    const inCloth = (x, y) => { if (x < W0 || x > W1 || y < top) return false; if (y <= body) return true; const cx = (W0 + W1) / 2, d = Math.abs(x - cx);
      if (cr.shape === "point") return y - body <= 9 - d * 0.9; if (cr.shape === "swallow") return y - body <= 7 && d > (y - body) * 0.9; return false; };
    for (let y = top; y < 60; y++) for (let x = W0; x <= W1; x++) if (inCloth(x, y)) {
      let c = x === W0 ? lt : x === W1 ? dk : f;
      if (cr.pattern === "chief" && y < top + 9) c = band; else if (cr.pattern === "pale" && x >= 10 && x <= 15) c = band; else if (cr.pattern === "bend" && Math.abs((x - W0) - (y - top) * 0.45) < 2.5) c = band;
      if ((x === W0 + 1 || x === W1 - 1) && y > top && y < body - 1) c = cr.trim;   /* 테두리 */
      set(x, y, c); }
    if (cr.shape === "fringe") for (let x = W0; x <= W1; x += 2) { set(x, body + 1, cr.trim); set(x, body + 2, cr.trim); }
    chargeAt(set, null, cr.charge, 7, cr.pattern === "chief" ? 17 : 15, cr.trim, shade(f, -0.4));
  }, scale);
  root.drawSigil = (kind, cr, scale) => pxCanvas(22, 22, (set) => {
    for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) { const d = Math.hypot(x - 10.5, y - 10.5); if (d <= 10) set(x, y, d > 8.6 ? cr.field : "#efe2c4"); }
    chargeAt(set, null, kind, 5, 5, cr.field, null);
  }, scale);
  /** 온몸 한 장 (거울 미리보기·옷 칸): 32×48 그림을 scale배로 */
  root.drawPerson = (n, dir, scale, isPlayer) => { const L = lookOf(n, isPlayer), big = ART && ART.personFrame32, src = big ? person32(n, L, dir || "down", 0) : person16(n, L, dir || "down", 0), c = document.createElement("canvas");
    const [sx, sy, sw, sh] = big && src.width >= 88 ? [24, 18, 40, 62] : [0, 0, src.width, src.height];   /* 32×48 그림 둘레의 빈 칸을 잘라 사람만 */
    c.width = sw; c.height = sh; c.getContext("2d").drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh); c.style.width = sw * (scale || 1) + "px"; c.style.height = sh * (scale || 1) + "px"; c.style.imageRendering = "pixelated"; return c; };
  root.drawPortrait = (n, size, isPlayer) => { if (root.Portrait2D && root.Portrait2D.enabled) { const L = lookOf(n, isPlayer); return root.Portrait2D.renderCanvas(n, L, look32(n, L), size, portrait(n, isPlayer)); } const src = portrait(n, isPlayer), c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src, 0, 0); const u = src.width / 2, z = u * Math.max(1, Math.round(size / u)); c.style.width = z + "px"; c.style.height = z + "px";   /* 얼굴 그림(28칸 · 두 배)은 정수 배로만 */ c.style.imageRendering = "pixelated"; return c; };
  /* 마을 발전 그림 (docs/TOWN_GROWTH.md 7): 16px 칸 하나, 빛은 왼쪽 위, 굵은 외곽선. R(x, y, w, h, 색)은 칸 왼쪽 위 기준 */
  function devPaint(R, kind, t) {
    const INKc = "#26180f";
    switch (kind) {
      case "well": R(1, 6, 14, 9, INKc); R(2, 7, 12, 7, "#8f877b"); R(2, 7, 12, 2, "#b8b0a2"); R(4, 9, 8, 3, "#2a3a5a"); R(1, -6, 2, 13, INKc); R(13, -6, 2, 13, INKc); R(2, -5, 1, 11, "#a8743f"); R(13, -5, 1, 11, "#7a5230");
        R(0, -9, 16, 4, INKc); R(1, -8, 14, 2, "#c04a4a"); R(1, -6, 14, 1, "#93362c"); R(7, -4, 2, 6, "#d8d0c0"); break;
      case "fountain": R(0, 6, 16, 9, INKc); R(1, 7, 14, 7, "#9aa0a8"); R(1, 7, 14, 1, "#c8ced6"); R(2, 9, 12, 3, "#4a7ac0"); R(3, 9, 10, 1, "#8ac0e8"); R(5, 0, 6, 8, INKc); R(6, 1, 4, 6, "#b8bec6"); R(6, 1, 4, 1, "#dfe4ea");
        R(4, -3, 8, 4, INKc); R(5, -2, 6, 2, "#8ac0e8"); { const k = Math.floor(t * 4) % 2; R(4 - k, -5, 1, 4, "#8ac0e8"); R(11 + k, -5, 1, 4, "#8ac0e8"); } break;
      case "stall": case "stall2": { const st = kind === "stall2"; R(1, -7, 2, 20, INKc); R(13, -7, 2, 20, INKc); R(2, -6, 1, 18, "#a8743f"); R(13, -6, 1, 18, "#7a5230");
        R(0, -9, 16, 5, INKc); for (let i = 1; i < 15; i += 2) R(i, -8, 2, 3, st ? (i % 4 === 1 ? "#e0c060" : "#f4f0e6") : (i % 4 === 1 ? "#c04a4a" : "#f4f0e6"));
        R(1, 6, 14, 7, INKc); R(2, 7, 12, 5, st ? "#9aa0a8" : "#b07a44"); R(2, 7, 12, 1, st ? "#c8ced6" : "#d29a5c"); R(3, 4, 3, 3, "#d0803a"); R(7, 4, 3, 3, "#6f8f33"); R(11, 4, 2, 3, "#c04a4a"); break; }
      case "pali": for (let i = 0; i < 16; i += 4) { R(i, -6, 4, 21, INKc); R(i + 1, -5, 2, 19, "#a8743f"); R(i + 1, -5, 1, 19, "#c99a62"); R(i + 1, -7, 2, 2, INKc); } R(0, 6, 16, 2, "#5a3a20"); break;
      case "stonew": R(0, -6, 16, 21, INKc); R(1, -5, 14, 19, "#8f877b"); R(1, -5, 14, 2, "#b8b0a2"); for (const [x, y] of [[1, 0], [8, 0], [4, 5], [11, 5], [1, 10], [8, 10]]) R(x, y, 6, 1, "#6a6458");
        R(1, -9, 4, 4, INKc); R(2, -8, 2, 3, "#b8b0a2"); R(11, -9, 4, 4, INKc); R(12, -8, 2, 3, "#b8b0a2"); break;
      case "site": R(0, 9, 16, 1, "#c8b070"); R(1, 2, 1, 9, INKc); R(14, 2, 1, 9, INKc); R(1, 3, 14, 1, "#e0d0a0"); R(4, 7, 8, 6, INKc); R(5, 8, 6, 4, "#9aa0a8"); R(5, 8, 6, 1, "#c8ced6"); R(7, 5, 4, 3, INKc); R(8, 6, 2, 1, "#a8743f"); break;
      case "devsign": R(7, 0, 2, 14, INKc); R(7, 1, 1, 12, "#a8743f"); R(1, -7, 14, 9, INKc); R(2, -6, 12, 7, "#e8d6a6"); R(2, -6, 12, 1, "#f6ead0"); R(4, -4, 5, 1, "#6b4528"); R(4, -2, 7, 1, "#6b4528"); R(11, -5, 2, 3, "#c04a4a"); break;
      case "creek": R(0, 5, 16, 6, "#4a7ac0"); R(0, 5, 16, 1, "#8ac0e8"); R(10, 1, 4, 4, INKc); R(11, 2, 2, 2, "#a8743f"); break;
      case "stones": R(0, 3, 16, 10, "#4a7ac0"); for (const x of [1, 6, 11]) { R(x, 6, 4, 4, INKc); R(x + 1, 7, 2, 2, "#b8b0a2"); } break;
      case "bridge2": R(0, 3, 16, 10, "#4a7ac0"); R(0, 5, 16, 6, INKc); R(0, 6, 16, 4, "#a8743f"); for (let x = 2; x < 16; x += 4) R(x, 6, 1, 4, "#7a5230"); break;
      case "bridge3": R(0, 3, 16, 10, "#4a7ac0"); R(0, 4, 16, 7, INKc); R(0, 5, 16, 5, "#9aa0a8"); R(0, 5, 16, 1, "#c8ced6"); R(3, 9, 3, 3, "#4a7ac0"); R(10, 9, 3, 3, "#4a7ac0"); break;
      case "empty": R(1, 9, 14, 4, "#c8b070"); break;
      case "fence": R(0, 4, 16, 2, INKc); R(0, 8, 16, 2, INKc); R(0, 4, 16, 1, "#a8743f"); R(0, 8, 16, 1, "#a8743f"); for (const x of [1, 7, 13]) { R(x, 1, 2, 12, INKc); R(x, 2, 1, 10, "#a8743f"); } break;
    }
  }
  /* 구운 그림 (tools/art_dev/bake_dev.py → game/tex/dev): 있으면 그것, 없으면 위의 코드 그림 */
  const DEVIMG = { meta: null, img: {} };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/dev/dev.json").then((r) => r.json()).then((m) => {
    const ks = Object.keys(m); let n = 0;
    for (const k of ks) { const im = new Image(); im.onload = () => { DEVIMG.img[k] = im; if (++n === ks.length) DEVIMG.meta = m; }; im.src = `tex/dev/${k}.png`; }
  }).catch(() => {});
  const devImg = (kind) => (DEVIMG.meta && DEVIMG.img[kind]) || null;
  /* 그림의 '발': 아래쪽(높이의 80% 밑, 그리고 바닥에서 여섯 줄 안)까지 내려온 세로 줄들을 이어 [x0, x1, 바닥 y] 묶음으로 (다리 기둥 · 받침이 땅이나 물에 닿는 곳) */
  const FOOT = new WeakMap(), ENDTOP = new WeakMap();
  /* 그림 양 끝(폭의 6~15%)에서 윗면이 시작하는 줄: 솟은 가운데가 아니라 둑의 길과 닿는 끝을 길에 맞추려고 */
  function endTopOf(im) {
    if (ENDTOP.has(im)) return ENDTOP.get(im);
    const W2 = im.width, H2 = im.height, cv = document.createElement("canvas"); cv.width = W2; cv.height = H2; const g = cv.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, W2, H2).data, tops = [];
    for (const x of [...Array(W2).keys()].filter((x) => (x >= W2 * 0.06 && x <= W2 * 0.15) || (x >= W2 * 0.85 && x <= W2 * 0.94))) { let y = 0; while (y < H2 && d[(y * W2 + x) * 4 + 3] < 128) y++; tops.push(y); }
    tops.sort((a, b) => a - b); const v = tops[Math.floor(tops.length / 2)] || 0; ENDTOP.set(im, v); return v;
  }
  function footOf(im) {
    if (FOOT.has(im)) return FOOT.get(im);
    const W2 = im.width, H2 = im.height, cv = document.createElement("canvas"); cv.width = W2; cv.height = H2; const g = cv.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, W2, H2).data, bot = [];
    for (let x = 0; x < W2; x++) { let y = H2 - 1; while (y >= 0 && d[(y * W2 + x) * 4 + 3] < 128) y--; bot.push(y); }
    const out = [];
    for (let x = 0; x < W2; x++) {
      if (bot[x] < Math.max(H2 * 0.8, H2 - 6)) continue;
      let x1 = x, fy = bot[x]; while (x1 + 1 < W2 && bot[x1 + 1] >= Math.max(H2 * 0.8, H2 - 6) && Math.abs(bot[x1 + 1] - bot[x]) <= 2) { x1++; fy = Math.max(fy, bot[x1]); }
      out.push([x, x1, fy]); x = x1;
    }
    FOOT.set(im, out); return out;
  }
  /* 마계 그림 (tools/art_bld/realm_gen.py → game/tex/realm): 관문 · 요새 · 마왕성 · 깃발 · 부러진 말뚝 · 뼈 */
  const REALMT = { meta: null, img: {} };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/realm/realm.json").then((r) => r.json()).then((m) => {
    const ks = Object.keys(m); let n = 0;
    for (const k of ks) { const im = new Image(); im.onload = () => { REALMT.img[k] = im; if (++n === ks.length) REALMT.meta = m; }; im.src = `tex/realm/${k}.png`; }
  }).catch(() => {});
  const realmImg = (k) => (REALMT.meta && REALMT.img[k]) || null;
  /** 장대에 단 나라 깃발: 무늬 없는 깃발의 잿빛 천에 나라 바탕색을 입히고 가운데에 나라 그림을 찍는다 */
  const natBannerC = {};
  function natBanner(w, nid) {
    const k = w.worldId + "|" + nid; if (natBannerC[k]) return natBannerC[k];
    const im = realmImg("banner_plain"), cr = A.crestIn(w, nid), c = document.createElement("canvas"), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); c.width = im.width; c.height = im.height;
    const g = c.getContext("2d"); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height), d = D.data, f = rgb(cr.field), cloth = (i) => d[i + 3] && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 22 && d[i] > 90;
    for (let i = 0; i < d.length; i += 4) if (cloth(i)) { const v = d[i] / 178; for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, Math.round(f[j] * v)); }
    g.putImageData(D, 0, 0); chargeAt((x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); }, null, cr.charge, 7, 16, cr.trim, shade(cr.field, -0.4));
    return (natBannerC[k] = c);
  }
  /* 들판 동물 · 마수 시트 (tools/art_bld/beast_gen.py): 칸 넷(0 서기 · 1 움직임 · 2 예고 · 3 덮치기), 털빛 v벌({이름}_1.png …) */
  const BEASTT = { img: {}, meta: null };
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") fetch("tex/beast/beast.json").then((r) => r.json()).then((m) => {
    const ks = []; for (const k in m) for (let v = 0; v < m[k].v; v++) ks.push(v ? `${k}_${v}` : k);
    let n = 0; for (const k of ks) { const im = new Image(); im.onload = () => { BEASTT.img[k] = im; if (++n === ks.length) BEASTT.meta = m; }; im.src = `tex/beast/${k}.png`; }
  }).catch(() => {});
  /* 마왕군 병사 움직임 시트 (tools/art_bld/unit_anim_gen.py): 칸 열(서기 둘 · 걷기 넷 · 들이기 · 치기 · 거두기 · 맞음)과 움직임 표 */
  const ANIMT = {};
  if (typeof fetch !== "undefined" && typeof Image !== "undefined") for (const k of ["s_spear", "s_archer", "s_shield", "s_shaman", "o_fire", "o_frost", "o_storm", "o_shadow", "o_wind", "boss_lord"]) fetch(`tex/realm/anim/${k}.json`).then((r) => r.json()).then((m) => {
    const im = new Image(); im.onload = () => { const F = {}; for (const f of m.frames) F[f.name] = f; ANIMT[k] = { im, F, A: m.anims }; }; im.src = `tex/realm/anim/${k}.png`;
  }).catch(() => {});
  /** 병사 · 간부의 지금 칸 이름. 표에 wind · swing · rec 차례가 있으면 여러 칸으로 잇고(마지막 칸에 머문다) 없으면 atk0 · atk1 · atk2 한 칸씩 */
  function unitCut(A, f, mv, RP, t) {
    const k = f.hurt > 0 || f.stag > 0.25 ? "hurt" : f.swing > 0 || f.dash ? "swing" : f.wind > 0 ? "wind" : f.rec > 0 ? "rec" : "", rm = RP.rm || (RP.rm = {});
    if (rm.cutK !== k) { rm.cutK = k; rm.cutT = t; }
    if (k === "hurt") return "hurt";
    if (!k) return animAt(mv ? A.walk : A.idle, RP.phase);
    const q = A[k]; if (!q) return { swing: "atk1", wind: "atk0", rec: "atk2" }[k];
    let u = t - rm.cutT; for (const [n, d] of q) { if (u < d) return n; u -= d; } return q[q.length - 1][0];
  }
  /** 움직임 시트의 칸 하나를 발자리 (fx, fy)에, flip이면 좌우를 뒤집어 (ghostAlpha < 1이면 잔상) */
  function drawAnim(b, AN, fr, fx, fy, flip, flash, view, ghostAlpha) {
    const im = flash ? view.whiteFlash(AN.im) : AN.im, fw = fr.w / RES, fh = fr.h / RES, ox = fr.ax / RES;
    b.save();
    if (ghostAlpha !== undefined && ghostAlpha < 1) b.globalAlpha = ghostAlpha;
    if (flip) { b.translate(Math.round(fx * RES) / RES, 0); b.scale(-1, 1); b.drawImage(im, fr.x, fr.y, fr.w, fr.h, -ox, Math.round((fy - fh) * RES) / RES, fw, fh); }
    else b.drawImage(im, fr.x, fr.y, fr.w, fr.h, Math.round((fx - ox) * RES) / RES, Math.round((fy - fh) * RES) / RES, fw, fh);
    b.restore();
  }
  /* 마왕 · 간부 · 병사 연속 위상 · 스프링 반동 · 속성 연출 믹서 (f.x 위상 왜곡 제거 + 묵직한 타격/돌진/오라) */
  /* 비로봇(Anti-Robotic) 유기적 모션 엔진:
   * - 개체별 결정론적 PRNG(rng)로 반복 주기 · 템포 드리프트(±12%) · 비반복 마르코프 대기 행동(look/sniff/swish/shift/threat)을 생성
   * - 방향 전환(turnT) 착지 감쇠 · 공격 바리에이션(0 기본 · 1 강공/잔상 · 2 빠른 치고 빠지기) · 사망 쓰러짐을 통합 지원 */
  function organicRand(st) {
    st.rng = ((st.rng || 1234567) * 1664525 + 1013904223) >>> 0;
    return (st.rng & 0xffff) / 65536;
  }
  function stepOrganic(st, dt, isIdle, flip, pool) {
    if (st.tempoMod === undefined) {
      st.tempoMod = 0.90 + organicRand(st) * 0.20;
      st.driftT = 1.5 + organicRand(st) * 2.5;
      st.idleAct = "breathe";
      st.idleT = 0.9 + organicRand(st) * 1.4;
      st.idleDur = st.idleT;
      st.turnT = 0;
      st.lastFlip = flip;
      st.atkVar = 0;
    }
    /* 느린 생체 템포 드리프트 (같은 종 둘이 나란히 걸어도 기계적으로 동기화되지 않게) */
    st.driftT -= dt;
    if (st.driftT <= 0) {
      st.tempoTarget = 0.88 + organicRand(st) * 0.24;
      st.driftT = 2.0 + organicRand(st) * 3.0;
    }
    st.tempoMod += ((st.tempoTarget || 1.0) - st.tempoMod) * Math.min(1, dt * 1.6);
    /* 방향 전환 시 0.18초 자연스러운 무게중심 턴 */
    if (flip !== undefined && st.lastFlip !== undefined && flip !== st.lastFlip) st.turnT = 0.18;
    st.lastFlip = flip;
    if (st.turnT > 0) st.turnT = Math.max(0, st.turnT - dt);
    /* 비반복 마르코프 대기 행동 큐 (같은 습성을 두 번 연속 고르지 않음) */
    if (isIdle) {
      st.idleT -= dt;
      if (st.idleT <= 0) {
        const list = pool || ["breathe", "look", "swish", "shift"];
        let pick = list[Math.floor(organicRand(st) * list.length)];
        if (pick === st.idleAct && list.length > 1) pick = list[(list.indexOf(pick) + 1 + Math.floor(organicRand(st) * (list.length - 1))) % list.length];
        st.idleAct = pick;
        st.idleDur = pick === "breathe" ? 1.3 + organicRand(st) * 1.6 : pick === "threat" ? 0.75 + organicRand(st) * 0.35 : 0.85 + organicRand(st) * 0.95;
        st.idleT = st.idleDur;
      }
    } else {
      st.idleAct = "breathe";
      st.idleT = 0.6 + organicRand(st) * 0.8;
    }
  }
  /* 인간 · NPC 비로봇 유기적 모션 엔진 (stepOrganic 공유):
   * - 개체별 보행 템포 드리프트(±10%) · 연속 보행 위상(걷기↔달리기 끊김 방지)
   * - NPC 비반복 마르코프 대기(호흡 · 자연스러운 시선 돌리기 · 체중 이동 · 작업 중 짧은 숨고르기)
   * - 방향 전환 착지 감쇠 · 피격 임계 감쇠 스프링 (플레이어는 조작 방향을 절대 덮어쓰지 않음) */
  const HUMAN_VAR = new Map();
  function humanVariant(spr, mode) {
    if (!mode || mode === "base" || typeof document === "undefined") return spr;
    const key = `${spr._hk || (spr._hk = ++HUMAN_VAR._seq)}|${mode}`;
    let hit = HUMAN_VAR.get(key); if (hit) return hit;
    const W = spr.width, H = spr.height;
    const sc = document.createElement("canvas"); sc.width = W; sc.height = H;
    const sg = sc.getContext("2d"); sg.imageSmoothingEnabled = false;
    sg.drawImage(spr, 0, 0);
    const sd = sg.getImageData(0, 0, W, H).data;
    let y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (sd[(y * W + x) * 4 + 3] >= 128) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (y1 <= y0 + 6) return spr;
    const bh = y1 - y0 + 1;
    /* 허리/무릎 위쪽(상체+머리)만 1px 내려앉거나 미세하게 기울여 발끝은 지면에 100% 고정 */
    const ym = y0 + Math.round(bh * 0.68);
    const oc = document.createElement("canvas"); oc.width = W; oc.height = H;
    const og = oc.getContext("2d"); og.imageSmoothingEnabled = false;
    const oi = og.createImageData(W, H), od = oi.data;
    const copyRow = (sy, dy, dx = 0) => {
      if (sy < 0 || sy >= H || dy < 0 || dy >= H) return;
      for (let x = 0; x < W; x++) {
        const tx = x + dx; if (tx < 0 || tx >= W) continue;
        const si = (sy * W + x) * 4, di = (dy * W + tx) * 4;
        od[di] = sd[si]; od[di + 1] = sd[si + 1]; od[di + 2] = sd[si + 2]; od[di + 3] = sd[si + 3];
      }
    };
    if (mode === "breathe") {
      for (let y = ym + 1; y < H; y++) copyRow(y, y, 0);
      for (let y = 0; y < ym; y++) copyRow(y, y + 1, 0);
    } else if (mode === "shift_r" || mode === "shift_l") {
      const dx = mode === "shift_r" ? 1 : -1;
      for (let y = ym; y < H; y++) copyRow(y, y, 0);
      for (let y = 0; y < ym; y++) copyRow(y, y, dx);
    } else {
      return spr;
    }
    /* 이음매 주변 외곽선 보전 (#2a2226) */
    const op = (x, y) => x >= 0 && x < W && y >= 0 && y < H && od[(y * W + x) * 4 + 3] >= 128;
    const r0 = Math.max(1, ym - 2), r1 = Math.min(H - 2, ym + 2);
    for (let y = r0; y <= r1; y++) for (let x = 1; x < W - 1; x++) {
      if (!op(x, y)) continue;
      if (!(op(x, y - 1) && op(x, y + 1) && op(x - 1, y) && op(x + 1, y))) {
        const i = (y * W + x) * 4;
        if (od[i] + od[i + 1] + od[i + 2] >= 165) { od[i] = 42; od[i + 1] = 34; od[i + 2] = 38; od[i + 3] = 255; }
      }
    }
    og.putImageData(oi, 0, 0);
    if (HUMAN_VAR.size > 640) HUMAN_VAR.clear();
    HUMAN_VAR.set(key, oc);
    return oc;
  }
  HUMAN_VAR._seq = 0;
  function humanPose(o) {
    const t = o.t || 0, seed = o.seed || 0, moving = !!o.moving, running = !!o.running;
    const isPlayer = !!o.isPlayer, work = !!o.work, flash = !!o.flash, dir = o.dir || "down";
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    let hm = o.hm;
    if (!hm) {
      hm = { lt: t, walkP: seed * 1.9, breathP: seed * 2.7, workP: seed * 1.3, workRestT: 0, workRunT: 2.8 + (seed % 3), rng: Math.floor((seed + 3.17) * 8191) >>> 0, kbX: 0, kbV: 0, pFlash: false, lastDir: dir, turnT: 0 };
    }
    const dt = o.dt !== undefined ? o.dt : clamp(t - hm.lt, 0, 0.08);
    hm.lt = t;

    const isIdle = !moving && !work && !o.busy;
    const pool = isPlayer ? ["breathe", "shift"] : ["breathe", "look_l", "look_r", "shift", "breathe"];
    stepOrganic(hm, dt, isIdle, dir, pool);

    /* 방향 전환 시 0.14초 자연스러운 착지 감쇠 */
    if (dir !== hm.lastDir) hm.turnT = 0.14;
    hm.lastDir = dir;
    if (hm.turnT > 0) hm.turnT = Math.max(0, hm.turnT - dt);

    /* 피격 시 임계 감쇠 반동 스프링 */
    if (flash && !hm.pFlash) { hm.kbX -= 1.2; hm.kbV -= 20; }
    hm.pFlash = flash;
    hm.kbV += (-90 * hm.kbX - 16 * hm.kbV) * dt;
    hm.kbX = clamp(hm.kbX + hm.kbV * dt, -3.5, 3.5);

    /* 연속 보행 · 호흡 위상 (개체별 생체 템포 드리프트 적용) */
    const tempo = isPlayer ? 1.0 : hm.tempoMod;
    if (o.wx !== undefined && dt > 0) { const v = hm.wx === undefined ? 0 : Math.min(8, Math.hypot(o.wx - hm.wx, o.wy - hm.wy) / TS / dt); hm.wx = o.wx; hm.wy = o.wy; hm.spd = moving ? (hm.spd ? hm.spd + (v - hm.spd) * Math.min(1, dt * 6) : v) : 0; }
    const pace = hm.spd === undefined ? (running ? 16 : 10) : running ? clamp(hm.spd * 3, 13, 17) : clamp(hm.spd * 5.3, 7, 13);   /* 초당 컷: 한 바퀴(8컷)에 걷기 한 칸 반, 달리기 두 칸 반 */
    if (moving) hm.walkP = (hm.walkP + dt * pace * tempo) % 1000;
    hm.breathP = (hm.breathP + dt * 0.42 * tempo) % 1000;

    /* 작업 중 자연스러운 숨고르기 (3~5초 작업 후 0.8~1.5초 휴식) */
    let workPaused = false;
    if (work && !moving) {
      if (hm.workRestT > 0) {
        hm.workRestT -= dt;
        workPaused = true;
      } else {
        hm.workP = (hm.workP + dt * tempo) % 1000;
        hm.workRunT -= dt;
        if (hm.workRunT <= 0) {
          hm.workRestT = 0.8 + organicRand(hm) * 0.7;
          hm.workRunT = 2.8 + organicRand(hm) * 2.4;
          workPaused = true;
        }
      }
    }

    /* 자연스러운 시선 돌리기 (NPC 대기 중에만, 플레이어 방향은 절대 건드리지 않음) */
    let outDir = dir, mod = "base";
    if (isIdle) {
      if (!isPlayer && (hm.idleAct === "look_l" || hm.idleAct === "look_r")) {
        if (dir === "down") outDir = hm.idleAct === "look_l" ? "left" : "right";
        else if (dir === "left" || dir === "right") mod = hm.idleAct === "look_l" ? "shift_l" : "shift_r";
      } else if (hm.idleAct === "shift") {
        mod = Math.sin(hm.breathP * Math.PI * 2) >= 0 ? "shift_r" : "shift_l";
      } else if (Math.sin(hm.breathP * Math.PI * 2) < -0.35) {
        mod = "breathe";
      }
    } else if (workPaused && Math.sin(hm.breathP * Math.PI * 2) < -0.25) {
      mod = "breathe";
    }
    if (hm.turnT > 0 && !moving) mod = "breathe";

    const kDir = outDir === "left" ? -1 : 1;
    return {
      walkIdx: Math.floor(hm.walkP),
      workT: hm.workP,
      workPaused,
      dir: outDir,
      mod,
      dx: Math.round(hm.kbX * kDir) / RES,
      idleAct: hm.idleAct,
      tempo,
      hm,
    };
  }
  const REALM_EL = {
    o_fire:   { c0: "#ff8c32", c1: "#ffd870", ring: "rgba(240,118,46,0.72)", kind: "fire" },
    o_frost:  { c0: "#86c8e8", c1: "#e6f6ff", ring: "rgba(134,200,232,0.72)", kind: "frost" },
    o_storm:  { c0: "#e8c84a", c1: "#fff6be", ring: "rgba(232,200,74,0.72)", kind: "storm" },
    o_shadow: { c0: "#8a62b0", c1: "#d4b8f0", ring: "rgba(138,98,176,0.72)", kind: "shadow" },
    o_wind:   { c0: "#7ec89a", c1: "#d8f6e2", ring: "rgba(126,200,154,0.72)", kind: "wind" },
    s_shaman: { c0: "#8a62b0", c1: "#d4b8f0", ring: "rgba(138,98,176,0.55)", kind: "shadow" },
    boss_lord:{ c0: "#a864c8", c1: "#f0c8ff", ring: "rgba(180,110,210,0.78)", kind: "lord" },
  };
  function realmPose(sp, o) {
    const t = o.t || 0, seed = o.seed || 0, mv = !!o.mv, S = 1 / RES;
    const wind = o.wind || 0, swing = o.swing || 0, dash = !!o.dash, rec = o.rec || 0;
    const hurt = o.hurt || 0, stag = o.stag || 0, broken = o.broken || 0, ph = o.ph || 1;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    let rm = o.rm;
    if (!rm) rm = { lt: t, phase: seed * 1.31, rng: Math.floor((seed + 1.13) * 9973) >>> 0, kbX: 0, kbV: 0, slamY: 0, slamV: 0, pHurt: false, pAtk: false, pSlam: false, pRec: false };
    const dt = o.dt !== undefined ? o.dt : clamp(t - rm.lt, 0, 0.08);
    rm.lt = t;
    const isHurt = hurt > 0 || stag > 0.25;
    const isAtk = swing > 0 || dash;
    const isSlam = sp === "boss_lord" && ((swing > 0 && o.lordPose === "raise") || (o.after === "slam" && rec > 0.25));
    const isIdle = !mv && !isHurt && !isAtk && wind <= 0 && rec <= 0 && broken <= 0;
    stepOrganic(rm, dt, isIdle, o.flip, sp === "boss_lord" ? ["breathe", "threat", "shift"] : ["breathe", "shift", "threat", "look"]);
    rm.phase = (rm.phase + dt * (mv ? 1.0 : 0.85) * rm.tempoMod) % 1000;

    if (isHurt && !rm.pHurt) {
      const imp = sp === "boss_lord" ? 10 : sp && sp.startsWith("o_") ? 18 : 22;
      rm.kbX -= sp === "boss_lord" ? 0.6 : 1.2;
      rm.kbV -= imp;
    }
    if (isAtk && !rm.pAtk) {
      /* 공격할 때마다 바리에이션 순환: 0 기본 · 1 강공(잔상+깊은 전진) · 2 빠른 치고 빠지기 */
      rm.atkVar = (rm.atkVar + 1 + (organicRand(rm) > 0.55 ? 1 : 0)) % 3;
      const mult = rm.atkVar === 1 ? 1.35 : rm.atkVar === 2 ? 0.85 : 1.0;
      const fwd = (sp === "boss_lord" ? 18 : sp === "o_shadow" || sp === "o_wind" ? 28 : sp && sp.startsWith("o_") ? 22 : 16) * mult;
      rm.kbX += (sp === "boss_lord" ? 0.8 : 1.2) * mult;
      rm.kbV += fwd;
    }
    /* 바리에이션 2(치고 빠지기): 공격 직후 회수 단계에 진입하면 민첩하게 백스텝 회피 */
    if (rec > 0 && !rm.pRec && rm.atkVar === 2 && sp !== "boss_lord") {
      rm.kbX -= 1.0; rm.kbV -= 20;
    }
    if (isSlam && !rm.pSlam) { rm.slamY = 2.0; rm.slamV = 12; }
    rm.pHurt = isHurt; rm.pAtk = isAtk; rm.pSlam = isSlam; rm.pRec = rec > 0;

    /* 임계 감쇠 스프링 적분 */
    rm.kbV += (-85 * rm.kbX - 15 * rm.kbV) * dt;
    rm.kbX = clamp(rm.kbX + rm.kbV * dt, -4.0, 5.5);
    rm.slamV += (-110 * rm.slamY - 18 * rm.slamV) * dt;
    rm.slamY = clamp(rm.slamY + rm.slamV * dt, -1.5, 3.0);

    let dx = rm.kbX * S, dy = rm.slamY * S, shS = 1.0, ghost = 0, fx = null;
    if (sp === "boss_lord") {
      if (broken > 0) { dy = 0; fx = "exhaust"; shS = 1.06; }
      else if (dash) { ghost = 2; fx = "charge"; shS = 0.94; }
      else if (isSlam) { fx = "slam"; shS = 1.18; }
      else if (wind > 0) {
        if (o.lordPose === "raise") { dy = -1 * S; fx = "charge_up"; shS = 1.05; }
        else if (o.lordPose === "cast") { fx = "sigil"; shS = 1.08; }
        else if (o.lordPose === "summon") { fx = "summon"; shS = 1.10; }
      } else if (o.lordPose === "cast" && swing > 0) { fx = "sigil_burst"; }
      else if (o.lordPose === "summon" && swing > 0) { fx = "summon"; }
      else if (ph >= 2) { fx = ph === 3 ? "aura3" : "aura2"; }
      else { fx = "aura1"; }
    } else if (REALM_EL[sp]) {
      if (isAtk) {
        fx = "burst";
        if (sp === "o_shadow" || sp === "o_wind" || dash || rm.atkVar === 1) ghost = rm.atkVar === 1 ? 2 : 1;
        shS = rm.atkVar === 1 ? 1.14 : 1.08;
      } else if (rec > 0 && rm.atkVar === 2) {
        ghost = 1; dy -= 1 * S; shS = 0.92;   /* 치고 빠지기 백스텝 */
      } else if (wind > 0) {
        fx = "charge_up";
        dx -= (rm.atkVar === 1 ? 1.5 : 1) * S;
        shS = 1.04;
      } else if (isIdle && rm.idleAct === "threat" && sp.startsWith("o_")) {
        fx = "charge_up"; shS = 1.05;
      } else if (sp.startsWith("o_")) {
        fx = "ambient";
      }
    }
    if (rm.turnT > 0) dy += 1 * S;
    return { phase: rm.phase, dx: Math.round(dx * RES) / RES, dy: Math.round(dy * RES) / RES, shS, ghost, fx, atkVar: rm.atkVar, idleAct: rm.idleAct, rm };
  }
  /** 마왕 · 간부 속성 픽셀 이펙트 (도트 격자 정렬, 블러 없음) */
  function drawRealmFx(b, sp, fx, x, y, flip, t, ph) {
    if (!fx) return;
    const E = REALM_EL[sp]; if (!E) return;
    const dir = flip ? -1 : 1, S = 1 / RES;
    const px = (ox, oy, w, h, col) => { b.fillStyle = col; b.fillRect(Math.round((x + ox * dir * S) * RES) / RES, Math.round((y + oy * S) * RES) / RES, w * S, h * S); };
    if (fx === "ambient" || fx === "aura1" || fx === "aura2" || fx === "aura3") {
      const cnt = fx === "aura3" ? 5 : fx === "aura2" ? 4 : fx === "aura1" ? 2 : 2;
      const spread = sp === "boss_lord" ? 24 : 14;
      for (let i = 0; i < cnt; i++) {
        const u = ((t * 0.65 + i * 0.37) % 1);
        const ox = Math.round(Math.sin(t * 1.4 + i * 2.3) * spread);
        const oy = -Math.round(4 + u * (sp === "boss_lord" ? 48 : 30));
        px(ox, oy, i % 2 ? 2 : 1, 2, u < 0.5 ? E.c0 : E.c1);
      }
      if (fx === "aura2" || fx === "aura3") {
        b.strokeStyle = E.ring; b.lineWidth = 1;
        b.beginPath(); b.ellipse(x, y, 18 + Math.sin(t * 3) * 1, 5, 0, 0, Math.PI * 2); b.stroke();
      }
    } else if (fx === "charge_up") {
      const k = (t * 4) % 1, r = Math.round((1 - k) * (sp === "boss_lord" ? 24 : 15));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 2.5;
        px(Math.round(Math.cos(a) * r), Math.round(-16 + Math.sin(a) * r * 0.55), 2, 2, i % 2 ? E.c0 : E.c1);
      }
      b.strokeStyle = E.ring; b.lineWidth = 1;
      b.beginPath(); b.ellipse(x, y, sp === "boss_lord" ? 18 : 11, sp === "boss_lord" ? 5 : 3, 0, 0, Math.PI * 2); b.stroke();
    } else if (fx === "burst") {
      const k = Math.floor(t * 12) % 3;
      for (let i = 0; i < 5; i++) {
        const ox = 8 + i * 4 + k * 2, oy = -10 - ((i * 7) % 14);
        px(ox, oy, 2, 1, i % 2 ? E.c1 : E.c0);
      }
      b.strokeStyle = E.ring; b.lineWidth = 1;
      b.beginPath(); b.ellipse(x + 4 * dir * S, y, 13, 3.5, 0, 0, Math.PI * 2); b.stroke();
    } else if (fx === "slam") {
      for (const [ox, oy] of [[-26, -2], [-18, -7], [-9, -4], [9, -4], [18, -7], [26, -2]]) px(ox, oy, 2, 2, E.c1);
      b.strokeStyle = E.ring; b.lineWidth = 1;
      b.beginPath(); b.ellipse(x, y, 24, 6, 0, 0, Math.PI * 2); b.stroke();
      b.strokeStyle = E.c1;
      b.beginPath(); b.ellipse(x, y, 15, 3.5, 0, 0, Math.PI * 2); b.stroke();
    } else if (fx === "sigil" || fx === "sigil_burst") {
      const r = fx === "sigil_burst" ? 26 : 21;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 1.8;
        px(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.28), 2, 1, i % 2 ? E.c1 : E.c0);
      }
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.2 + i * 0.25) % 1;
        px((i - 1.5) * 10, -Math.round(6 + u * 44), 2, 2, E.c1);
      }
    } else if (fx === "summon") {
      for (const sx0 of [-22, 22]) {
        for (let i = 0; i < 4; i++) {
          const u = (t * 1.6 + i * 0.25) % 1;
          px(sx0 + ((i % 2) ? 2 : -2), -Math.round(4 + u * 54), 2, 3, u < 0.5 ? E.c0 : E.c1);
        }
      }
    } else if (fx === "charge") {
      for (let i = 0; i < 4; i++) px(-14 - i * 4, -8 - i * 5, 5, 1, i % 2 ? E.c1 : E.c0);
    } else if (fx === "exhaust") {
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.9 + i * 0.33) % 1;
        px((i - 1) * 10, -Math.round(10 + u * 26), 2, 2, "rgba(180,170,192,0.55)");
      }
    }
  }
  /* 마왕 · 마수의 탄 (사용자: 마왕이 날리는 투사체): 둥근 덩이 하나에 네 톤(빛은 왼쪽 위) + 먹색 테, 두 칸으로 일렁이고, 날아온 쪽으로 작아지는 꼬리 둘.
   톤은 마법 효과(spellfx.js TONE)와 같은 램프. 탄은 많이 날아오니(고리 14발) 미리 그려 두고 찍는다. [테, 그늘, 바탕, 밝음, 반짝임] */
  const ORB = { shade: ["#1a1420", "#3a2a46", "#5a4466", "#8a6a94", "#d8c8f0"], fireball: ["#3a1a10", "#a8462a", "#d8782e", "#f0b050", "#fbe4a8"], seek: ["#1a1420", "#4a2a6a", "#6a4a90", "#9a7ac0", "#e8d8ff"],
    /* 내 지팡이 기본 마법탄(1계층부터): 속성마다 마법 효과와 같은 램프 [테, 그늘, 바탕, 밝음, 반짝임] */
    fire: ["#3a1a10", "#a8462a", "#d8782e", "#f0b050", "#fbe4a8"], frost: ["#26303e", "#4a7c9c", "#86b2c6", "#c4dde0", "#f0f4ee"], storm: ["#2e2a30", "#8a7440", "#d6bc66", "#ece0a0", "#fbf6dc"],
    earth: ["#33241f", "#6a4b39", "#9c784e", "#caa674", "#e0caa0"], wind: ["#2c3c3a", "#6a867c", "#a8c0b0", "#d4e2d4", "#f0eee6"], verdant: ["#203a30", "#3e6840", "#71a05c", "#92ba70", "#c8dc9c"],
    light: ["#5a4428", "#b0944a", "#d6bc66", "#ece0a0", "#fffbe6"], shadow: ["#1a1420", "#3a2a46", "#5a4466", "#8a6a94", "#b494b8"] };
  const ORBC = new Map();
  /** 눈물 꼴 탄: 둥근 머리 + 날아온 쪽으로 가늘어지는 꼬리. 방향은 16갈래로 미리 그려 둔다(도트는 돌리면 뭉개진다).
   *  머리는 왼쪽 위가 밝고 가운데에 밝은 심(불은 노란 심), 꼬리는 멀수록 짙어지고 가장자리가 칸마다 일렁인다 */
  function orbSpr(kind, r, di, fr) {
    const key = kind + r + "/" + di + "/" + fr; let c = ORBC.get(key); if (c) return c;
    const P = ORB[kind] || ORB.shade, tl = r * 2.4, n = Math.ceil((r + tl) * 2) + 3, m = (n - 1) / 2, an = di / 16 * Math.PI * 2, ux = Math.cos(an), uy = Math.sin(an);
    c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d");
    const hash = (x, y) => ((x * 73856093) ^ (y * 19349663) ^ (fr * 83492791)) >>> 0;
    const at = (x, y) => {   /* 0 밖 · 1 꼬리 · 2 머리 */
      const dx = x - m, dy = y - m, back = -(dx * ux + dy * uy), side = Math.abs(dx * -uy + dy * ux);
      if (Math.hypot(dx, dy) <= r + 0.2) return 2;
      if (back > 0 && back < r + tl && side <= r * (1 - back / (r + tl)) * 0.95) return hash(x, y) % 7 === 0 && side > r * 0.3 ? 0 : 1;
      return 0;
    };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = at(x, y);
      if (k) {
        const dx = x - m, dy = y - m, back = -(dx * ux + dy * uy);
        let tone;
        if (k === 2) { const l = (dx + dy) / (r * 2), core = Math.hypot(dx + r * 0.25, dy + r * 0.25) <= r * 0.42; tone = core ? 4 : l < -0.2 ? 3 : l < 0.25 ? 2 : 1; }
        else tone = back < r * 1.4 ? (kind === "fireball" ? 3 : 2) : back < r * 2.4 ? 2 : 1;
        g.fillStyle = P[tone]; g.fillRect(x, y, 1, 1);
      } else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) { g.fillStyle = P[0]; g.fillRect(x, y, 1, 1); }
    }
    ORBC.set(key, c); return c;
  }
  /** 탄 하나를 (x, y)에 머리가 오게. r은 버퍼 실제 픽셀 */
  function drawOrb(b, kind, x, y, vx, vy, r, t) {
    const di = ((Math.round(Math.atan2(vy, vx) / (Math.PI * 2) * 16) % 16) + 16) % 16, c = orbSpr(kind, r, di, Math.floor(t * 12) % 2);
    b.drawImage(c, Math.round(x * RES - c.width / 2) / RES, Math.round(y * RES - c.height / 2) / RES, c.width / RES, c.height / RES);
  }
  /** 거미줄 뭉치: 여덟 갈래 실에 고리 둘. 날면서 펄럭인다(폭이 다른 두 장), 뒤로 실 두 가닥이 끌린다 */
  const WEBC = [];
  function drawWeb(b, x, y, vx, vy, t) {
    const k = Math.floor(t * 9) % 2;
    if (!WEBC[k]) {
      const c = WEBC[k] = document.createElement("canvas"); c.width = c.height = 17; const g = c.getContext("2d"), sq = k ? 0.72 : 1;
      for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
        const ax = Math.abs(i) / sq, ay = Math.abs(j), m = Math.max(ax, ay, (ax + ay) / 1.4), spoke = i === 0 || j === 0 || Math.abs(ax - ay) < 0.55;
        if (m > 7.6) continue;
        g.fillStyle = m > 6.6 ? "#2a2226" : spoke || m < 1.6 ? "#f4f0f8" : Math.round(m) === 6 || Math.round(m) === 3 ? "#c2b8d0" : "rgba(42,34,38,0.6)"; g.fillRect(i + 8, j + 8, 1, 1);
      }
    }
    const a = Math.atan2(vy, vx), px = Math.round(x * RES), py = Math.round(y * RES);
    for (const w of [-3, 3]) for (let q = 8; q < 20; q++) { if (q % 4 === 3) continue; const f = w * (1 - (q - 8) / 14) + Math.sin(t * 14 + q * 0.5 + w); b.fillStyle = q < 14 ? "#c2b8d0" : "#8a8098"; b.fillRect(Math.round(px - Math.cos(a) * q - Math.sin(a) * f) / RES, Math.round(py - Math.sin(a) * q + Math.cos(a) * f) / RES, 1 / RES, 1 / RES); }
    b.drawImage(WEBC[k], (px - 8) / RES, (py - 8) / RES, 17 / RES, 17 / RES);
  }
  /** 움직임 표 [[칸, 초]…]에서 t초 때의 칸 이름 */
  const animAt = (seq, t) => { const T = seq.reduce((s, q) => s + q[1], 0); let u = ((t % T) + T) % T; for (const [n, d] of seq) { if (u < d) return n; u -= d; } return seq[0][0]; };
  /* 마수 · 동물 관절 분리 픽셀 합성기 + 연속 가중치 모션 믹서 (V2)
   * 원본 도트 팔레트와 #2a2226 외곽선을 100% 유지하면서 머리 · 몸통 · 꼬리 · 앞다리 · 뒷다리를 독립 관절로 미세 변형하고,
   * 엔티티별 연속 위상 · 가중치 블렌딩 · 임계 감쇠 스프링으로 대기 ↔ 걷기 ↔ 달리기 ↔ 예고 ↔ 공격 ↔ 피격을 자연스럽게 믹싱한다. */
  const BEAST_ANAT = {
    b_wolf:        { hx: 0.64, rx: 0.28, ly: 0.66, kind: "quad",   walkHz: 2.2, runHz: 3.1, breathHz: 0.48 },
    b_boar:        { hx: 0.64, rx: 0.24, ly: 0.70, kind: "quad",   walkHz: 2.4, runHz: 3.5, breathHz: 0.45 },
    b_bat:         { hx: 0.58, rx: 0.38, ly: 0.72, kind: "fly",    walkHz: 2.8, runHz: 3.6, breathHz: 2.20 },
    b_spider:      { hx: 0.62, rx: 0.32, ly: 0.58, kind: "spider", walkHz: 3.2, runHz: 4.4, breathHz: 0.55 },
    b_golem:       { hx: 0.32, rx: 0.68, ly: 0.65, kind: "biped",  walkHz: 1.25, runHz: 1.7, breathHz: 0.34 },
    f_wolf:        { hx: 0.62, rx: 0.28, ly: 0.66, kind: "quad",   walkHz: 2.9, runHz: 3.0, breathHz: 0.50 },
    f_boar:        { hx: 0.64, rx: 0.24, ly: 0.70, kind: "quad",   walkHz: 2.56, runHz: 3.3, breathHz: 0.48 },
    f_deer:        { hx: 0.58, rx: 0.26, ly: 0.66, kind: "quad",   walkHz: 2.4, runHz: 2.9, breathHz: 0.42 },
    f_rabbit:      { hx: 0.58, rx: 0.28, ly: 0.72, kind: "hop",    walkHz: 2.0, runHz: 3.0, breathHz: 0.62 },
    f_chicken:     { hx: 0.56, rx: 0.28, ly: 0.74, kind: "bird",   walkHz: 2.3, runHz: 3.4, breathHz: 0.58 },
    l_cow:         { hx: 0.66, rx: 0.22, ly: 0.68, kind: "quad",   walkHz: 1.0, runHz: 2.1, breathHz: 0.36 },
    l_sheep:       { hx: 0.66, rx: 0.22, ly: 0.72, kind: "quad",   walkHz: 1.4, runHz: 2.6, breathHz: 0.42 },
    l_sheep_shorn: { hx: 0.64, rx: 0.24, ly: 0.66, kind: "quad",   walkHz: 1.4, runHz: 2.7, breathHz: 0.44 },
    l_pig:         { hx: 0.64, rx: 0.22, ly: 0.72, kind: "quad",   walkHz: 1.6, runHz: 2.9, breathHz: 0.46 },
    /* 새끼 가축: 어미와 같은 몸 비율, 걸음은 조금 잦게 */
    l_chick:       { hx: 0.56, rx: 0.28, ly: 0.74, kind: "bird",   walkHz: 2.8, runHz: 3.8, breathHz: 0.70 },
    l_calf:        { hx: 0.66, rx: 0.22, ly: 0.68, kind: "quad",   walkHz: 1.33, runHz: 2.6, breathHz: 0.44 },
    l_lamb:        { hx: 0.66, rx: 0.22, ly: 0.72, kind: "quad",   walkHz: 1.87, runHz: 3.0, breathHz: 0.50 },
    l_piglet:      { hx: 0.64, rx: 0.22, ly: 0.72, kind: "quad",   walkHz: 2.1, runHz: 3.3, breathHz: 0.54 },
  };
  const BEAST_VAR = new Map();
  function beastVariant(im, f, sp, rig) {
    if (!rig || typeof document === "undefined") return null;
    const [hdx, hdy, tdy, rdy, fldx, fldy, bldx, bldy] = rig;
    if (!hdx && !hdy && !tdy && !rdy && !fldx && !fldy && !bldx && !bldy) return null;
    const key = `${im.src || ""}|${f.x},${f.y},${f.w},${f.h}|${sp}|${rig.join(",")}`;
    let hit = BEAST_VAR.get(key); if (hit) return hit;
    const W = f.w, H = f.h, pt = 3, pb = 2, pl = 3, pr = 3, WO = W + pl + pr, HO = H + pt + pb;
    const sc = document.createElement("canvas"); sc.width = W; sc.height = H;
    const sg = sc.getContext("2d"); sg.imageSmoothingEnabled = false;
    sg.drawImage(im, f.x, f.y, W, H, 0, 0, W, H);
    const sd = sg.getImageData(0, 0, W, H).data;
    let y0 = H, y1 = -1, x0 = W, x1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (sd[(y * W + x) * 4 + 3] >= 128) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    }
    const oc = document.createElement("canvas"); oc.width = WO; oc.height = HO;
    const og = oc.getContext("2d"); og.imageSmoothingEnabled = false;
    const oi = og.createImageData(WO, HO), od = oi.data;
    const put = (sx, sy, tx, ty) => {
      if (tx < 0 || tx >= WO || ty < 0 || ty >= HO) return;
      const si = (sy * W + sx) * 4, di = (ty * WO + tx) * 4;
      od[di] = sd[si]; od[di + 1] = sd[si + 1]; od[di + 2] = sd[si + 2]; od[di + 3] = sd[si + 3];
    };
    const putEmpty = (sx, sy, tx, ty) => {
      if (tx < 0 || tx >= WO || ty < 0 || ty >= HO) return;
      const di = (ty * WO + tx) * 4;
      if (od[di + 3] >= 128) return;
      const si = (sy * W + sx) * 4;
      od[di] = sd[si]; od[di + 1] = sd[si + 1]; od[di + 2] = sd[si + 2]; od[di + 3] = sd[si + 3];
    };
    if (y1 < y0) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (sd[(y * W + x) * 4 + 3] >= 128) put(x, y, x + pl, y + pt);
    } else {
      const bh = Math.max(1, y1 - y0 + 1), bw = Math.max(1, x1 - x0 + 1);
      const an = BEAST_ANAT[sp] || { hx: 0.62, rx: 0.26, ly: 0.68, kind: "quad" };
      const xHead = x0 + Math.round(bw * an.hx), xRear = x0 + Math.round(bw * an.rx), xMid = x0 + Math.round(bw * 0.50);
      const yLeg = y0 + Math.round(bh * an.ly);
      const paintRegion = (pred, dx, dy) => {
        const step = dy > 0 ? -1 : dy < 0 ? 1 : 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (sd[(y * W + x) * 4 + 3] < 128 || !pred(x, y)) continue;
          const tx = x + pl + dx, ty = y + pt + dy;
          put(x, y, tx, ty);
          if (step) putEmpty(x, y, tx, ty + step);
        }
      };
      if (an.kind === "biped") {
        paintRegion((x, y) => y >= yLeg && x < xMid, bldx, bldy);
        paintRegion((x, y) => y >= yLeg && x >= xMid, fldx, fldy);
        paintRegion((x, y) => y <= yLeg + 1, 0, tdy);
        paintRegion((x, y) => y < y0 + Math.round(bh * 0.30) && x >= x0 + Math.round(bw * 0.25) && x <= x0 + Math.round(bw * 0.75), hdx, tdy + hdy);
      } else if (an.kind === "fly") {
        const isBody = (x, y) => x >= x0 + Math.round(bw * 0.30) && x <= x0 + Math.round(bw * 0.78) && y >= y0 + Math.round(bh * 0.32);
        paintRegion((x, y) => !isBody(x, y), rdy, fldy);
        paintRegion((x, y) => isBody(x, y), hdx, tdy);
      } else {
        paintRegion((x, y) => y >= yLeg && x < xMid, bldx, bldy);
        paintRegion((x, y) => y >= yLeg && x >= xMid, fldx, fldy);
        paintRegion((x, y) => y < yLeg && x <= xRear, 0, tdy + rdy);
        paintRegion((x, y) => y <= yLeg + 1 && x > xRear - 2 && x < xHead + 2, 0, tdy);
        paintRegion((x, y) => y < yLeg && x >= xHead, hdx, tdy + hdy);
      }
      /* 1px 내부 빈틈 메우기 (3면 이상 불투명 이웃) */
      const op = (x, y) => x >= 0 && x < WO && y >= 0 && y < HO && od[(y * WO + x) * 4 + 3] >= 128;
      for (let y = 1; y < HO - 1; y++) for (let x = 1; x < WO - 1; x++) {
        if (op(x, y)) continue;
        const c = (op(x, y - 1) ? 1 : 0) + (op(x, y + 1) ? 1 : 0) + (op(x - 1, y) ? 1 : 0) + (op(x + 1, y) ? 1 : 0);
        if (c >= 3) {
          const nb = op(x, y - 1) ? [x, y - 1] : op(x, y + 1) ? [x, y + 1] : [x - 1, y];
          const si = (nb[1] * WO + nb[0]) * 4, di = (y * WO + x) * 4;
          od[di] = od[si]; od[di + 1] = od[si + 1]; od[di + 2] = od[si + 2]; od[di + 3] = 255;
        }
      }
      /* 관절 이음매 외곽선 보전 (#2a2226) */
      for (let y = 1; y < HO - 1; y++) for (let x = 1; x < WO - 1; x++) {
        if (!op(x, y)) continue;
        if (!(op(x, y - 1) && op(x, y + 1) && op(x - 1, y) && op(x + 1, y))) {
          const i = (y * WO + x) * 4;
          if (od[i] + od[i + 1] + od[i + 2] >= 165) { od[i] = 42; od[i + 1] = 34; od[i + 2] = 38; od[i + 3] = 255; }
        }
      }
    }
    og.putImageData(oi, 0, 0);
    hit = { c: oc, w: WO, h: HO, ax: f.ax + pl, ay: H + pt };
    if (BEAST_VAR.size > 960) BEAST_VAR.clear();
    BEAST_VAR.set(key, hit);
    return hit;
  }
  /** 움직임 표 a에서 지금 컷 번호를 고른다. 되풀이: idle(숨) · walk · run · fly(걸음 위상) · chew(뜯기) · wind(예고). 한 번: look · sniff · swish · shift · threat · graze(숙이기) · strike · settle. 한 장: hurt */
  function beastCut(A, bm, o) {
    const loop = (q, u) => q[Math.min(q.length - 1, Math.floor((((u % 1) + 1) % 1) * q.length))], once = (q, u) => q[Math.max(0, Math.min(q.length - 1, Math.floor(u * q.length)))];
    bm.strT = o.activeStrike ? (bm.strT || 0) + o.dt : 0; bm.winT = bm.windW > 0.18 ? (bm.winT || 0) + o.dt : 0; bm.grzT = bm.grazeW > 0.2 ? (bm.grzT || 0) + o.dt : 0;
    if (o.isHurt && A.hurt) return A.hurt[0];
    if (o.activeStrike && A.strike) return once(A.strike, bm.strT / (0.075 * A.strike.length));
    if (bm.strikeW > 0.18 && A.settle) return once(A.settle, 1 - bm.strikeW);
    if (bm.windW > 0.18 && A.wind) { const n = Math.floor(bm.winT / 0.1); return n < A.wind.length ? A.wind[n] : A.wind[A.wind.length - 1 - (Math.floor(bm.winT / 0.14) % Math.min(2, A.wind.length))]; }
    if (o.fly && A.fly) return loop(A.fly, o.gp);
    if (bm.moveW > 0.3) { if (bm.runW > 0.55 && A.run) return loop(A.run, o.gp); if (A.walk) return loop(A.walk, o.gp); }
    if (bm.grazeW > 0.2 && A.graze) { const n = Math.floor(bm.grzT / 0.1); return n < A.graze.length ? A.graze[n] : A.chew ? loop(A.chew, (bm.grzT - A.graze.length * 0.1) / (o.chew * A.chew.length)) : A.graze[A.graze.length - 1]; }
    if (A[bm.idleAct]) return once(A[bm.idleAct], o.actU);
    return A.idle ? loop(A.idle, bm.breathP) : 0;
  }
  /** 연속 가중치 · 스프링 기반 모션 믹서: 엔티티 상태(o.bm)를 매 프레임 부드럽게 적분하여 자연스러운 동작 전환과 믹싱을 만든다 */
  function beastPose(sp, o) {
    const t = o.t || 0, seed = o.seed || 0, mv = !!o.mv, fly = !!o.fly || sp === "b_bat";
    const wind = o.wind || 0, dash = !!o.dash, rec = o.rec || 0, hurt = o.hurt || 0, stag = o.stag || 0;
    const run = dash || !!o.fast || o.state === "flee" || o.state === "chase";
    const an = BEAST_ANAT[sp] || { kind: "quad", walkHz: 2.0, runHz: 3.0, breathHz: 0.45 };
    const S = 1 / RES;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;

    /* 엔티티별 믹서 상태 초기화 · 비로봇 유기적 드리프트 · 마르코프 대기 큐 */
    let bm = o.bm;
    if (!bm) {
      bm = { lt: t, phase: seed * 1.7, breathP: seed * 2.3, rng: Math.floor((seed + 2.71) * 7919) >>> 0, moveW: mv ? 1 : 0, runW: run ? 1 : 0, windW: wind > 0 ? 1 : 0, strikeW: dash ? 1 : 0, grazeW: 0, kbX: 0, kbV: 0, pHurt: false, pStrike: false, pRec: false };
    }
    const dt = o.dt !== undefined ? o.dt : clamp(t - bm.lt, 0, 0.08);
    bm.lt = t;
    const isMonster = sp.startsWith("b_");
    const idlePool = fly ? ["breathe", "look", "shift"] : isMonster ? ["breathe", "look", "threat", "shift", "swish"] : ["breathe", "look", "sniff", "swish", "shift"];
    const idleNow = !mv && !fly && wind <= 0 && !dash && rec <= 0 && hurt <= 0 && stag <= 0.25;
    stepOrganic(bm, dt, idleNow, o.flip, idlePool);

    /* 부드러운 가중치 블렌딩 (지수로 부드럽게 섞여 급격한 컷 방지) */
    const kMove = 1 - Math.exp(-dt * (mv ? 7.5 : 5.5));
    const kRun = 1 - Math.exp(-dt * (run ? 7.0 : 5.0));
    const kWind = 1 - Math.exp(-dt * (wind > 0 ? 9.0 : 8.0));
    const activeStrike = dash || rec > 0.28 || (o.state === "chase" && o.cd > 0.55);
    const kStrike = 1 - Math.exp(-dt * (activeStrike ? 14.0 : 5.5));
    const wantGraze = !mv && !fly && wind <= 0 && !activeStrike && hurt <= 0 && (o.isFarm || ["f_chicken", "f_deer", "f_rabbit", "f_boar"].includes(sp)) && Math.floor(t * (o.isFarm ? 0.22 : 0.55) + seed) % 3 === 0;
    const kGraze = 1 - Math.exp(-dt * (wantGraze ? 4.5 : 6.0));

    bm.moveW = lerp(bm.moveW, mv ? 1 : 0, kMove);
    bm.runW = lerp(bm.runW, run ? 1 : 0, kRun);
    bm.windW = lerp(bm.windW, wind > 0 ? 1 : 0, kWind);
    bm.strikeW = lerp(bm.strikeW, activeStrike ? 1 : 0, kStrike);
    bm.grazeW = lerp(bm.grazeW, wantGraze ? 1 : 0, kGraze);

    /* 임계 감쇠 반동 스프링 + 공격 바리에이션 (0 기본 · 1 강공/잔상 · 2 빠른 치고 빠지기) */
    const isHurt = hurt > 0 || stag > 0.25;
    if (isHurt && !bm.pHurt) { bm.kbX -= (sp === "b_golem" ? 1.0 : 1.5); bm.kbV -= (sp === "b_golem" ? 14 : 24); }
    if (activeStrike && !bm.pStrike) {
      bm.atkVar = (bm.atkVar + 1 + (organicRand(bm) > 0.5 ? 1 : 0)) % 3;
      const mult = bm.atkVar === 1 ? 1.35 : bm.atkVar === 2 ? 0.85 : 1.0;
      bm.kbX += (sp === "b_golem" ? 1.0 : 1.5) * mult;
      bm.kbV += (sp === "b_golem" ? 16 : sp === "b_bat" ? 30 : 24) * mult;
    }
    if (rec > 0 && rec <= 0.28 && !bm.pRec && bm.atkVar === 2 && sp !== "b_golem") {
      bm.kbX -= 1.2; bm.kbV -= 22;   /* 치고 빠지기 백스텝 */
    }
    bm.pHurt = isHurt; bm.pStrike = activeStrike; bm.pRec = (rec > 0 && rec <= 0.28);
    const acc = -85 * bm.kbX - 15 * bm.kbV;
    bm.kbV += acc * dt;
    bm.kbX = clamp(bm.kbX + bm.kbV * dt, -4.5, 5.8);

    /* 연속 위상 적분 × 생체 템포 드리프트 (단순 반복 로봇 느낌 제거) */
    const curHz = lerp(an.walkHz, an.runHz, bm.runW) * (0.45 + 0.55 * Math.max(bm.moveW, fly ? 0.85 : 0)) * bm.tempoMod;
    bm.phase = (bm.phase + dt * curHz) % 1000;
    bm.breathP = (bm.breathP + dt * an.breathHz * bm.tempoMod) % 1000;

    /* 채널 1: 차분한 대기 호흡 + 비반복 마르코프 대기 습성 (look · sniff · swish · shift · threat) */
    const bAng = bm.breathP * Math.PI * 2;
    const breathTorso = Math.sin(bAng) < -0.35 ? 1 : 0;
    const breathHead = Math.sin(bAng - 0.65) < -0.40 ? 1 : 0;
    const actU = bm.idleDur > 0 ? 1 - bm.idleT / bm.idleDur : 0;

    /* 채널 2: 4박 관절 분리 보행/질주 사이클 */
    const gp = bm.phase % 1;
    const gAng = gp * Math.PI * 2;
    const stride = Math.sin(gAng);
    const liftSin = Math.sin(gAng * 2);

    let fr = 0, dx = bm.kbX * S, dy = 0, shS = 1.0, fx = null, ghost = 0;
    let hdx = 0, hdy = breathHead, tdy = breathTorso, rdy = 0, fldx = 0, fldy = 0, bldx = 0, bldy = 0;

    if (!fly && bm.moveW < 0.2 && bm.windW < 0.2 && bm.strikeW < 0.2) {
      if (bm.idleAct === "look") { hdx = 1; hdy = -1; rdy = actU > 0.3 && actU < 0.7 ? -1 : 0; }
      else if (bm.idleAct === "sniff") { hdx = 1; hdy = 1; tdy = actU > 0.25 && actU < 0.75 ? 1 : 0; }
      else if (bm.idleAct === "swish") { rdy = Math.sin(actU * Math.PI * 3) > 0 ? -1 : 1; }
      else if (bm.idleAct === "shift") { fldx = actU < 0.5 ? 1 : 0; bldx = actU >= 0.5 ? -1 : 0; tdy = 1; }
      else if (bm.idleAct === "threat") {
        /* 위협/포효: 뒤로 가슴을 젖혔다 앞으로 내밀며 기세 과시 */
        if (actU < 0.35) { hdx = -1; hdy = -1; tdy = -1; }
        else if (actU < 0.75) { hdx = 1; hdy = 0; tdy = 1; shS = 1.06; if (sp === "b_boar") fx = "snort"; else if (sp === "b_golem") fx = "ember"; }
      }
    }

    /* 보행/이동 블렌딩 (moveW가 0→1로 서서히 섞임) */
    if (fly) {
      /* 박쥐: 부드러운 사인 고도 글라이드 + 날개 관절 위상 */
      const wingS = Math.sin(gAng);
      fr = wingS > 0 ? 1 : 0;
      const baseLift = 10.5 + Math.sin(gAng - 0.55) * 2.2;
      dy = -Math.round(baseLift * RES) / RES;
      shS = clamp(1.0 - baseLift * 0.018, 0.70, 0.96);
      fldy = wingS > 0.55 ? 1 : wingS < -0.55 ? -1 : 0;
      tdy = Math.sin(gAng - 0.7) > 0.4 ? 1 : 0;
      rdy = wingS > 0.4 ? -1 : 0;
    } else if (bm.moveW > 0.12) {
      const w = bm.moveW;
      if (an.kind === "biped") {
        /* 골렘: 느리고 묵직한 4박 발구르기 (좌우 다리 교차 + 착지 시 2px 중량 압축) */
        const step = Math.floor(gp * 4);
        fr = (step === 1 || step === 2) ? 1 : 0;
        if (step === 0) { fldx = 1; fldy = -1; bldx = -1; tdy = 0; hdx = 0; shS = 0.96; }
        else if (step === 1) { fldx = 1; bldx = -1; tdy = -1; dy = -1 * S; hdx = 1; shS = 0.91; }
        else if (step === 2) { fldx = 0; bldx = 0; tdy = 2; hdy = 1; shS = 1.14; if (w > 0.65) fx = "stomp"; }
        else { fldx = -1; bldx = 1; bldy = -1; tdy = 1; hdx = 0; shS = 1.04; }
      } else if (an.kind === "hop") {
        /* 토끼: 착지 휴지가 있는 부드러운 포물선 깡충 (연속 통통 튀기 방지) */
        if (gp < 0.30) { fr = 0; tdy = 1; hdy = 1; shS = 1.06; }
        else if (gp < 0.75) {
          const arc = Math.sin(((gp - 0.30) / 0.45) * Math.PI);
          fr = bm.runW > 0.5 && arc > 0.7 ? 3 : 1;
          const lift = Math.round(arc * (bm.runW > 0.5 ? 4 : 3) * w);
          dy = -lift * S; shS = clamp(1 - lift * 0.055, 0.74, 1.0);
          hdx = 1; hdy = arc > 0.5 ? -1 : 0; rdy = arc > 0.4 ? -1 : 0;
        } else { fr = 0; tdy = 1; shS = 1.05; }
      } else if (an.kind === "bird") {
        /* 닭: 차분한 머리 까딱 걸음 */
        fr = stride > 0 ? 1 : 0;
        fldx = stride > 0.25 ? 1 : stride < -0.25 ? -1 : 0;
        bldx = -fldx;
        hdx = stride > 0.15 ? 1 : 0;
        hdy = liftSin > 0.5 ? 1 : 0;
        tdy = liftSin > 0.6 ? 1 : 0;
        if (bm.runW > 0.55) { fr = 3; dy = -Math.round(Math.max(0, Math.sin(gAng * 2)) * 2) * S; shS = 0.88; }
      } else if (an.kind === "spider") {
        /* 거미: 음산한 교차 다리 스톡킹 (11Hz 진동 제거, 완급 있는 기어가기) */
        const pause = gp > 0.82 && bm.runW < 0.5;
        fr = pause ? 0 : (stride > 0 ? 1 : 0);
        fldx = pause ? 0 : (stride > 0.2 ? 1 : -1);
        bldx = -fldx;
        tdy = pause ? 0 : (liftSin > 0.5 ? 1 : 0);
        hdx = pause ? 0 : (stride > 0.4 ? 1 : 0);
      } else {
        /* 사족 보행 (늑대 · 멧돼지 · 사슴 · 소 · 양 · 돼지): 4박 앞/뒷다리 교차 + 머리·꼬리 2차 움직임 */
        const step = Math.floor(gp * 4);
        fr = (step === 2 || step === 3) ? 1 : 0;
        if (bm.runW > 0.55 && (sp === "f_deer" || sp === "b_wolf" || sp === "f_wolf")) {
          /* 실제 도망/추격 시에만 도약 포물선 블렌딩 */
          const arc = Math.max(0, Math.sin(gAng));
          const maxH = sp === "f_deer" ? 5 : 3;
          const lift = Math.round(arc * maxH * bm.runW);
          fr = arc > 0.55 ? 3 : arc > 0.15 ? 1 : 0;
          dy = -lift * S;
          shS = clamp(1 - lift * 0.06, 0.68, 1.08);
          hdx = arc > 0.3 ? 1 : 0; hdy = arc > 0.5 ? -1 : 0; rdy = arc > 0.3 ? -1 : 1;
          if (arc < 0.12 && bm.runW > 0.65) fx = "dust_s";
        } else {
          /* 일반 걷기/트롯: 발은 땅에 안정적으로 딛고 다리·머리·꼬리가 자연스럽게 교차 */
          if (step === 0) { fldx = 1; fldy = -1; bldx = -1; hdx = 1; hdy = 0; tdy = 0; rdy = 0; }
          else if (step === 1) { fldx = 0; bldx = 0; hdx = 0; hdy = 1; tdy = 1; rdy = -1; shS = 1.04; }
          else if (step === 2) { fldx = -1; bldx = 1; bldy = -1; hdx = 1; hdy = 0; tdy = 0; rdy = -1; if (sp === "f_deer" || sp === "l_sheep") dy = -1 * S; shS = 0.94; }
          else { fldx = 0; bldx = 0; hdx = 0; hdy = 0; tdy = 1; rdy = 1; shS = 1.03; }
          if (w < 0.45) { fldy = 0; bldy = 0; dy = 0; }   /* 출발 · 정지 구간 감쇠 */
        }
      }
    }

    /* 채널 3: 풀 뜯기 / 쪼기 / 경계 블렌딩 (grazeW) */
    if (bm.grazeW > 0.20) {
      if (bm.grazeW < 0.55) {
        /* 고개를 숙이는 중간 전환 포즈 */
        fr = 0; hdx = 1; hdy = 1; tdy = 1;
      } else {
        fr = 2;
        const chew = Math.sin(t * (sp === "f_chicken" ? 6.5 : 3.2) + seed) > 0.35;
        hdy = chew ? 1 : 0; tdy = chew ? 1 : 0; rdy = chew ? -1 : 0;
      }
    } else if (sp === "f_rabbit" && !mv && Math.sin(t * 0.5 + seed * 2) > 0.78) {
      fr = 2; hdy = Math.sin(t * 3 + seed) > 0.5 ? -1 : 0; shS = 0.96;
    }

    /* 채널 4: 공격 예고 블렌딩 (windW: 중간 웅크림 → 본격 예고, 차분한 긴장감) */
    if (bm.windW > 0.18) {
      const w = bm.windW;
      if (w < 0.45) {
        /* 0 → 2 중간 전환: 몸을 낮추며 뒤로 기욺 */
        fr = 0; hdx = -1; hdy = 1; tdy = 1; fldx = -1; dx -= 1 * S;
      } else {
        fr = 2;
        if (sp === "b_golem") {
          tdy = -1; hdy = -1; dy = -1 * S; shS = 1.08;
          if (wind > 0 && wind < 0.4) fx = "ember";
        } else if (sp === "b_bat") {
          dy = -13; dx -= 2 * S; fldy = -1; rdy = -1; shS = 0.74;
        } else if (sp === "b_boar") {
          const paw = Math.sin(t * 7 + seed) > 0.2;
          hdx = -1; hdy = 1; tdy = 1; fldx = paw ? 1 : -1; fldy = paw ? -1 : 0; dx -= 1.5 * S; fx = "snort";
        } else if (sp === "b_spider") {
          tdy = -1; hdy = -1; fldy = -1; dx -= 1 * S; shS = 0.92;
        } else {
          hdx = -1; hdy = 1; tdy = 1; rdy = -1; dx -= 2 * S; shS = 1.05;
        }
      }
    }

    /* 채널 5: 공격 돌진 & 착지 여운 블렌딩 (strikeW) */
    if (bm.strikeW > 0.18) {
      const sw = bm.strikeW;
      if (sw >= 0.45) {
        fr = 3;
        if (sp === "b_golem") { tdy = 2; hdy = 1; shS = 1.20; if (sw > 0.65) fx = "slam"; }
        else if (sp === "b_bat") { dy = -6.5; hdx = 1; fldy = 1; shS = 1.02; if (sw > 0.6) fx = "gust"; }
        else if (sp === "b_boar") { hdx = 1; tdy = 0; fldx = 1; bldx = -1; if (sw > 0.6) fx = "dust"; }
        else if (sp === "b_spider") { hdx = 1; fldx = 1; tdy = 0; }
        else { hdx = 1; hdy = -1; rdy = -1; dy = sw > 0.7 ? -2 * S : 0; shS = sw > 0.7 ? 0.84 : 1.06; if (sw > 0.65) fx = "dust"; }
      } else {
        /* 3 → 0 자연스러운 착지 여운 */
        fr = 0; tdy = 1; hdy = 1; shS = 1.06;
      }
    }

    /* 채널 6: 피격 반동 관절 보정 (스프링 kbX와 결합) */
    if (isHurt) {
      if (o.isFarm && hurt > 0) fr = 3;
      hdx = -1; hdy = -1; tdy = 0; rdy = 1;
    }

    if (bm.strikeW >= 0.45 && bm.atkVar === 1) ghost = 1;
    if (rec > 0 && rec <= 0.28 && bm.atkVar === 2 && sp !== "b_golem") { ghost = 1; dy -= 1 * S; hdx = -1; shS = 0.92; }
    if (bm.turnT > 0 && !fly) { tdy = Math.min(2, tdy + 1); hdx = 1; }

    const AT = BEASTT.meta && BEASTT.meta[sp] && BEASTT.meta[sp].a;
    if (AT) {   /* 컷마다 따로 그린 시트 (docs/PIXEL_RULES.md 움직임 표): 관절을 밀지 않고 컷만 고른다 */
      const cut = beastCut(AT, bm, { t, dt, gp, actU, fly, isHurt, activeStrike, chew: sp === "f_chicken" ? 0.16 : 0.3 });
      return { fr: cut, rig: null, dx: Math.round(dx * RES) / RES, dy: fly ? Math.round(dy * RES) / RES : 0, shS: fly ? shS : 1, fx, ghost, atkVar: bm.atkVar, idleAct: bm.idleAct, bm };
    }
    const rig = [
      clamp(Math.round(hdx), -1, 1),
      clamp(Math.round(hdy), -1, 1),
      clamp(Math.round(tdy), -1, 2),
      clamp(Math.round(rdy), -1, 1),
      clamp(Math.round(fldx), -1, 1),
      clamp(Math.round(fldy), -1, 1),
      clamp(Math.round(bldx), -1, 1),
      clamp(Math.round(bldy), -1, 1),
    ];
    return { fr, rig, dx: Math.round(dx * RES) / RES, dy: Math.round(dy * RES) / RES, shS, fx, ghost, atkVar: bm.atkVar, idleAct: bm.idleAct, bm };
  }
  /** 마수 · 동물 발밑 픽셀 효과 (묵직한 임팩트 위주로 절제해 표현) */
  function drawBeastFx(b, fx, fxPos, fyPos, flip, t) {
    if (!fx) return;
    const dir = flip ? -1 : 1, S = 1 / RES;
    const px = (ox, oy, w, h, col) => { b.fillStyle = col; b.fillRect(Math.round((fxPos + ox * dir * S) * RES) / RES, Math.round((fyPos + oy * S) * RES) / RES, w * S, h * S); };
    if (fx === "dust" || fx === "dust_s") {
      const k = Math.floor(t * 10) % 3;
      px(-10 - k * 2, -2 - k, 2, 2, "rgba(186,174,158,0.68)");
      if (fx === "dust") px(-15 - k * 2, -4 - k, 1, 1, "rgba(154,144,132,0.55)");
    } else if (fx === "stomp") {
      for (const ox of [-11, -6, 6, 11]) px(ox, -2, 2, 2, "rgba(176,162,146,0.78)");
    } else if (fx === "slam") {
      for (const [ox, oy] of [[-16, -2], [-10, -5], [10, -5], [16, -2], [-5, 1], [5, 1]]) px(ox, oy, 2, 2, "rgba(218,180,124,0.86)");
      b.strokeStyle = "rgba(235,130,60,0.72)"; b.lineWidth = 1; b.beginPath(); b.ellipse(fxPos, fyPos, 11, 3, 0, 0, Math.PI * 2); b.stroke();
    } else if (fx === "ember") {
      const k = Math.floor(t * 8) % 4;
      for (const ox of [-9, 0, 9]) px(ox, -(16 + k * 3), 1, 2, k % 2 ? "#ff8c32" : "#ffd060");
    } else if (fx === "snort") {
      const k = Math.floor(t * 7) % 3;
      px(14 + k * 2, -(7 + k * 2), 2, 2, "rgba(232,232,238,0.68)");
    } else if (fx === "gust") {
      px(-14, -18, 6, 1, "rgba(176,154,212,0.72)");
      px(-11, -15, 5, 1, "rgba(130,104,174,0.60)");
    }
  }
  /** 짐승 한 칸을 발자리 (fx, fy)에. rig 관절 변형을 적용해 그린다. 그림이 아직 없으면 null */
  function drawBeast(b, name, k, fx, fy, flip, flash, vari, view, rig, ghostAlpha) {
    const M = BEASTT.meta && BEASTT.meta[name]; if (!M) return null;
    const v = M.v > 1 ? (vari || 0) % M.v : 0, im0 = BEASTT.img[v ? `${name}_${v}` : name]; if (!im0) return null;
    const f = M.f[k % M.f.length], vc = rig ? beastVariant(im0, f, name, rig) : null;
    const src = vc ? vc.c : im0, im = flash && view.whiteFlash ? view.whiteFlash(src) : src;
    const sx0 = vc ? 0 : f.x, sy0 = vc ? 0 : f.y, sw = vc ? vc.w : f.w, sh = vc ? vc.h : f.h;
    const w = sw / RES, h = sh / RES, ox = (vc ? vc.ax : f.ax) / RES, oy = (vc ? vc.ay : f.ay) / RES;   /* ay가 h보다 크면 그만큼 떠 있는 컷 (뜀 · 도약) */
    b.save();
    if (ghostAlpha !== undefined && ghostAlpha < 1) b.globalAlpha = ghostAlpha;
    if (flip) { b.translate(Math.round(fx * RES) / RES, 0); b.scale(-1, 1); b.drawImage(im, sx0, sy0, sw, sh, -ox, Math.round((fy - oy) * RES) / RES, w, h); }
    else b.drawImage(im, sx0, sy0, sw, sh, Math.round((fx - ox) * RES) / RES, Math.round((fy - oy) * RES) / RES, w, h);
    b.restore();
    return { w: f.w / RES, h: f.h / RES };
  }
  /** 좌우를 뒤집어 그리기 (마왕군 · 마수가 나를 바라보게) */
  const blitFootFlip = (b, im, fx, fy, flip) => { if (!flip) return blitFoot(b, im, fx, fy); b.save(); b.translate(Math.round(fx * RES) / RES, 0); b.scale(-1, 1); blitFoot(b, im, 0, fy); b.restore(); };
  /** 그림 한 장을 발끝(가운데 아래)이 (fx, fy)에 오게 (RES 2: 그림 2픽셀 = 세계 1픽셀) */
  const blitFoot = (b, im, fx, fy, sx0 = 0, sw = im.width) => b.drawImage(im, sx0, 0, sw, im.height, Math.round((fx - sw / RES / 2) * RES) / RES, Math.round((fy - im.height / RES) * RES) / RES, sw / RES, im.height / RES);
  const DEV_OBJ = () => ({ [O.TROUGH]: "trough", [O.COOP]: "coop", [O.PLOW]: "plow", [O.COMPOST]: "compost", [O.PALIV]: "paliv", [O.STONEWV]: "stonewv", [O.WELL]: "well", [O.FOUNTAIN]: "fountain", [O.STALL]: "stall", [O.STALL2]: "stall2", [O.PALI]: "pali", [O.STONEW]: "stonew", [O.SITE]: "site", [O.DEVSIGN]: "devsign" });
  /** 발전표 칸 그림: 시설 · 단계 → 16×24 캔버스 (크게 보여도 도트 그대로) */
  root._beastPose = beastPose;
  root._realmPose = realmPose;
  root._humanPose = humanPose;
  root._beastVariant = beastVariant;
  root.drawDevIcon = (fac, st, size = 48) => {
    const kind = { well: ["creek", "well", "fountain"], bridge: ["stones", "bridge2", "bridge3"], market: ["empty", "stall", "stall2"], wall: ["fence", "pali", "stonew"] }[fac][st - 1];
    const c = document.createElement("canvas"); c.width = 64; c.height = 64; const x = c.getContext("2d"), di = devImg(kind);
    if (di) { const k = Math.max(1, Math.floor(Math.min(64 / di.width, 64 / di.height))); x.imageSmoothingEnabled = false; x.drawImage(di, Math.round((64 - di.width * k) / 2), 64 - di.height * k, di.width * k, di.height * k); }   /* 작은 그림은 두 배로 (정수배만) */
    else devPaint((ox, oy, w2, h2, col) => { x.fillStyle = col; x.fillRect(ox * 2 + 16, oy * 2 + 32, w2 * 2, h2 * 2); }, kind, 0);   /* 빈 광장 · 울타리는 코드 그림 */
    c.style.width = size + "px"; c.style.height = size + "px"; c.style.imageRendering = "pixelated"; return c;
  };
  root.drawMap = drawMap; root.mapBase = baseMap;   /* 시계 뒷면 지도: 한 칸 = 한 점 */
})(typeof window !== "undefined" ? window : globalThis);
