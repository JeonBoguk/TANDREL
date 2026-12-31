/* 16px 도트 키트 (proto/*.js를 묶은 것: 직접 고치지 말고 proto에서 고친 뒤 bundle_art.py로 다시 만든다) */
(function (root) {
"use strict";
const M_art = (() => {
/* 새 도트 시안: 32px 타일, 명암 램프, 빛 레이어.
 * 모든 그림은 코드로 찍는다(이미지 파일 없음). 색은 램프(어두움→밝음)에서만 고른다. */

// ------------------------------------------------------------ 색
/* 재질마다 실제로는 세 톤(그림자·기본·밝음)과 선·반짝임만 쓴다. 같은 색이 반복되는 칸은 일부러 같게 둔 것 */
const RAMP = {
  grass: ["#3a5a3c", "#557a48", "#6a9150", "#7ea25a", "#7ea25a", "#98b86a", "#b2cc80"],
  dirt: ["#5e4230", "#80603f", "#9c784e", "#b89060", "#b89060", "#caa674", "#dabc8c"],
  sand: ["#a8916c", "#bba37c", "#cbb58e", "#cbb58e", "#dccaa4"],
  water: ["#2c4c68", "#3a6280", "#4a7c9c", "#4a7c9c", "#4a7c9c", "#5e92b0", "#86b2c6", "#d4e6e4"],
  wood: ["#33241f", "#4d362b", "#6a4b39", "#7f5c45", "#7f5c45", "#987456", "#ad8a68"],
  roof: ["#3a2228", "#5a3032", "#7a4038", "#93503f", "#93503f", "#a8654c", "#bb7c5e"],
  plaster: ["#7a6656", "#9a8470", "#b7a088", "#cbb69a", "#cbb69a", "#dccab0", "#e8dcc6"],
  stone: ["#3a3a42", "#55565e", "#6d6f77", "#868890", "#868890", "#a2a4a8", "#bfc0c0"],
  leaf: ["#203a30", "#2e5038", "#3e6840", "#548050", "#548050", "#71a05c", "#92ba70"],
  paint: ["#2c3c3a", "#3d5250", "#516c66", "#6a867c", "#86a092"],
  glass: ["#26303e", "#38485a", "#526a80", "#7894a6", "#a8bcc6"],
  warm: ["#3a1a10", "#7a3a14", "#c8661c", "#f09a30", "#ffc65a", "#ffe9a0", "#fffbe6"],
  red: ["#3a1a1e", "#6a2a2c", "#94403a", "#b45a4a", "#cc7a66"],
  petal: ["#5a4466", "#8a6a94", "#b494b8", "#d8c0d6"],
  yellow: ["#7a6430", "#b0944a", "#d6bc66", "#ece0a0"],
  white: ["#7c8088", "#b0b4b8", "#dcdcd6", "#f0eee6"],
};
const INK = "#2a2226";
const U32 = new Map();
function u32(hex) {
  let v = U32.get(hex);
  if (v !== undefined) return v;
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  v = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  U32.set(hex, v);
  return v;
}

// ------------------------------------------------------------ 잡음
const hash = (a, b, c = 0) => { let n = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; n ^= n >>> 16; return (n >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  const u = sm(xf), v = sm(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 7) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 13) * 0.15;

// ------------------------------------------------------------ 버퍼
class Buf {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Uint32Array(w * h); }
  set(x, y, hex) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || !hex) return; this.px[y * this.w + x] = u32(hex); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[y * this.w + x]; }
  rect(x, y, w, h, hex) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex); }
  /** 그림자: 이미 있는 색을 어둡고 차갑게 */
  shade(x, y, k, cool = 0.25) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, c = this.px[i]; if (!(c >>> 24)) return;
    const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, f = 1 - k;
    const nr = r * f * (1 - cool * k), ng = g * f, nb = Math.min(255, b * f + 40 * k * cool);
    this.px[i] = ((255 << 24) | (Math.round(nb) << 16) | (Math.round(ng) << 8) | Math.round(nr)) >>> 0;
  }
  /** 다른 버퍼를 (dx,dy)에 겹친다. 투명은 건너뛴다 */
  blit(src, dx, dy, flip = false) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const c = src.px[j * src.w + (flip ? src.w - 1 - i : i)]; if (!(c >>> 24)) continue;
      const x = dx + i, y = dy + j; if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
      this.px[y * this.w + x] = c;
    }
  }
  /** 바깥 테두리: 투명 픽셀 중 칠한 픽셀과 맞닿은 곳에 잉크 */
  outline(hex = INK, diag = false) {
    const out = new Uint32Array(this.px), v = u32(hex), w = this.w;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < w; x++) {
      if (this.get(x, y) >>> 24) continue;
      const n = (this.get(x - 1, y) | this.get(x + 1, y) | this.get(x, y - 1) | this.get(x, y + 1) | (diag ? this.get(x - 1, y - 1) | this.get(x + 1, y + 1) | this.get(x + 1, y - 1) | this.get(x - 1, y + 1) : 0)) >>> 24;
      if (n) out[y * w + x] = v;
    }
    this.px = out;
  }
}

return { RAMP, INK, u32, hash, vnoise, fbm, Buf };
})();
const M_props16 = (() => {
  const { RAMP, Buf, hash, fbm, INK } = M_art;
/* 16px 소품: 나무·덤불·바위·그루터기·울타리. 빛은 왼쪽 위. 굵은 외곽선 + 덩어리 안쪽 선. */

const lit = (nx, ny) => -(nx * -0.55 + ny * -0.83);

/** 덩어리들의 합집합을 칠한다. 앞(아래) 덩어리가 뒤 덩어리를 덮고, 덮인 경계에 어두운 선을 긋는다 */
function clumpMass(B, clumps, ramp, seed, opts = {}) {
  const { w: W, h: H } = B, owner = new Int16Array(W * H).fill(-1);
  clumps.sort((a, b) => a.y - b.y);
  clumps.forEach((c, k) => {
    for (let y = Math.floor(c.y - c.r - 1); y <= c.y + c.r + 1; y++) for (let x = Math.floor(c.x - c.r - 1); x <= c.x + c.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const nx = (x + 0.5 - c.x) / c.r, ny = (y + 0.5 - c.y) / c.r;
      if (nx * nx + ny * ny > 1 + (hash(x, y, seed + k) - 0.5) * 0.25) continue;
      owner[y * W + x] = k;
    }
  });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = owner[y * W + x]; if (k < 0) continue;
    const c = clumps[k], nx = (x + 0.5 - c.x) / c.r, ny = (y + 0.5 - c.y) / c.r;
    // 밝은 테는 덩어리의 왼쪽 위 가장자리에만, 그림자는 전체 수관의 오른쪽 아래에만
    const g = lit(nx, ny), whole = opts.whole ? lit(...opts.whole(x, y)) : 0, rim = nx * nx + ny * ny > 0.45;
    let idx = g > 0.55 && rim && whole > -0.2 ? 5 : whole < -0.45 || (g < -0.6 && rim) ? 2 : 4;
    // 위쪽 덩어리와 맞닿은 경계: 짙은 선 (덩어리가 겹쳐 보이게)
    const up = y > 0 ? owner[(y - 1) * W + x] : -1;
    if (up >= 0 && up !== k && clumps[up].y < c.y) idx = 1;
    // 잎 무늬: 밝은 곳엔 작은 밝은 잎, 어두운 곳엔 짙은 잎
    if (idx === 5 && hash(x, y, seed + 7) < 0.1) idx = 6;
    B.set(x, y, ramp[idx]);
  }
  return owner;
}

function tree(seed = 1, kind = "oak", leafRamp) {
  const W = 48, H = 64, B = new Buf(W, H), cx = 24, base = 61, Wd = RAMP.wood;
  // 줄기: 밑동이 벌어진다
  for (let y = base - 22; y <= base; y++) {
    const k = (y - (base - 22)) / 22, half = 3 + (k > 0.75 ? Math.round((k - 0.75) * 12) : 0);
    for (let x = cx - half; x <= cx + half - 1; x++) {
      const u = (x - (cx - half)) / (2 * half - 1);
      let c = u < 0.3 ? Wd[4] : u < 0.7 ? Wd[3] : Wd[2];
      if ((x === cx - 1 || x === cx + 1) && hash(x, y >> 1, seed) < 0.6 && k < 0.8) c = Wd[2]; // 결
      B.set(x, y, c);
    }
  }
  const R = (n) => hash(seed, n, 31);
  const spots = [[0, -40, 12], [-10, -35, 9], [10, -36, 9], [-6, -47, 8], [6, -48, 8], [-13, -26, 8], [13, -27, 8], [0, -27, 10], [-6, -21, 7], [7, -21, 7]];
  const clumps = spots.map(([dx, dy, r], i) => ({ x: cx + dx + (R(i) - 0.5) * 2, y: base + dy + (R(i + 20) - 0.5) * 2, r: r + (R(i + 40) - 0.5) * 1.5 }));
  const ramp = leafRamp ? leafRamp : kind === "autumn" ? ["#3a2420", "#5a3226", "#7e4630", "#a0603c", "#a0603c", "#b97c4e", "#cc9866"] : RAMP.leaf;
  clumpMass(B, clumps, ramp, seed, { whole: (x, y) => [(x - cx) / 22, (y - (base - 34)) / 26] });
  if (kind === "apple") for (let i = 0; i < 6; i++) {
    const c = clumps[(i * 3 + 1) % clumps.length], a = R(60 + i) * 6.28, rr = c.r * 0.5;
    const x = Math.round(c.x + Math.cos(a) * rr), y = Math.round(c.y + Math.sin(a) * rr);
    B.set(x, y, RAMP.red[3]); B.set(x + 1, y, RAMP.red[2]); B.set(x, y + 1, RAMP.red[2]); B.set(x + 1, y + 1, RAMP.red[1]); B.set(x, y - 1, RAMP.red[4]);
  }
  B.outline(INK);
  return { buf: B, ax: cx, ay: base, shadow: { rx: 14, ry: 4, dy: 0 } };
}
function pine(seed = 1, leafRamp) {
  const W = 32, H = 64, B = new Buf(W, H), cx = 16, base = 61, Lf = leafRamp || ["#1e2e2c", "#2a4038", "#365442", "#46684c", "#46684c", "#5c7e58", "#749366"], Wd = RAMP.wood;
  for (let y = base - 8; y <= base; y++) for (let x = cx - 2; x < cx + 2; x++) B.set(x, y, x < cx - 1 ? Wd[4] : x > cx ? Wd[2] : Wd[3]);
  // 층층이 쌓인 삼각형 가지
  const tiers = [[base - 9, 14, 12], [base - 19, 12, 11], [base - 28, 10, 10], [base - 36, 7, 9], [base - 43, 4, 8]];
  for (const [by, half, th] of tiers) for (let y = by - th; y <= by; y++) {
    const k = (y - (by - th)) / th, hw = Math.round(half * k + 1);
    for (let x = cx - hw; x < cx + hw; x++) {
      const u = (x - (cx - hw)) / (2 * hw);
      let idx = u < 0.3 ? 5 : u < 0.6 ? 4 : u < 0.85 ? 3 : 2;
      if (y === by) idx = 1; else if (y === by - 1 && (x + y) % 2) idx = 2;
      if (idx >= 4 && hash(x, y, seed) < 0.12) idx = 6;
      B.set(x, y, Lf[idx]);
    }
  }
  B.outline(INK);
  return { buf: B, ax: cx, ay: base, shadow: { rx: 10, ry: 3, dy: 0 } };
}
function bush(seed = 1, berries = true, leafRamp) {
  const W = 22, H = 18, B = new Buf(W, H);
  const clumps = [{ x: 7, y: 10, r: 6 }, { x: 15, y: 10, r: 6 }, { x: 11, y: 7, r: 6.5 }, { x: 11, y: 12, r: 5.5 }];
  clumpMass(B, clumps, leafRamp || RAMP.leaf, seed, { whole: (x, y) => [(x - 11) / 10, (y - 9) / 8] });
  if (berries) for (let i = 0; i < 4; i++) { const x = 5 + Math.floor(hash(seed, i, 3) * 12), y = 5 + Math.floor(hash(seed, i, 4) * 8); B.set(x, y, RAMP.petal[2]); B.set(x + 1, y, RAMP.petal[1]); B.set(x, y - 1, RAMP.petal[3]); }
  B.outline(INK);
  return { buf: B, ax: 11, ay: H - 2, shadow: { rx: 9, ry: 2, dy: 0 } };
}
function rock(seed = 1) {
  const W = 16, H = 13, B = new Buf(W, H), St = RAMP.stone, cx = 8, cy = 8;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = (x + 0.5 - cx) / 7, ny = (y + 0.5 - cy) / 5;
    if (nx * nx + ny * ny * (ny < 0 ? 1 : 2.2) > 1 + (hash(x, y, seed) - 0.5) * 0.2) continue;
    const g = lit(nx, ny);
    B.set(x, y, ny > 0.5 ? St[2] : St[g > 0.5 ? 5 : g > 0 ? 4 : 3]);
  }
  B.set(cx, cy - 2, St[2]); B.set(cx + 1, cy - 1, St[2]); B.set(cx + 1, cy, St[1]); B.set(cx - 3, cy - 3, St[6]);
  B.outline(INK);
  return { buf: B, ax: cx, ay: H - 2, shadow: { rx: 7, ry: 2, dy: 0 } };
}
function stump(seed = 1) {
  const W = 16, H = 13, B = new Buf(W, H), Wd = RAMP.wood;
  for (let y = 4; y < 12; y++) for (let x = 3; x < 13; x++) B.set(x, y, x < 5 ? Wd[4] : x > 10 ? Wd[2] : Wd[3]);
  for (let y = 1; y < 6; y++) for (let x = 3; x < 13; x++) { const nx = (x + 0.5 - 8) / 5, ny = (y + 0.5 - 3.5) / 2.5; if (nx * nx + ny * ny <= 1) B.set(x, y, (Math.round(Math.hypot(nx * 3, ny * 3)) % 2) ? Wd[5] : Wd[6]); }
  B.rect(2, 11, 3, 1, Wd[3]); B.rect(11, 11, 3, 1, Wd[2]);
  B.outline(INK);
  return { buf: B, ax: 8, ay: 11, shadow: { rx: 7, ry: 2, dy: 0 } };
}
function fence(n = 4) {
  const W = n * 8 + 3, H = 13, B = new Buf(W, H), Wd = RAMP.wood;
  for (const y of [4, 8]) { B.rect(0, y, W, 2, Wd[3]); B.rect(0, y, W, 1, Wd[5]); }
  for (let i = 0; i <= n; i++) { const x = i * 8; B.rect(x, 1, 3, 12, Wd[3]); B.rect(x, 1, 1, 12, Wd[5]); B.rect(x + 2, 1, 1, 12, Wd[2]); B.rect(x, 0, 3, 1, Wd[6]); }
  B.outline(INK);
  return { buf: B, ax: 0, ay: H - 1 };
}

return { tree, pine, bush, rock, stump, fence };
})();
const M_house16 = (() => {
  const { Buf, hash, INK } = M_art;
/* 건물 조립 키트 (16px 기준). 앞으로 박공이 보이는 지붕 + 벽 + 문·창·굴뚝·간판.
 * building({ w, wallH, roofDepth, gableH, wall, roof, door, windows, chimney, sign, gableWindow }) */

const MAT = {
  plank: ["#3a2a22", "#5a4030", "#7a583e", "#94704c", "#94704c", "#ac8a60", "#c2a276"],
  plaster: ["#6e5c4e", "#9a8470", "#bba48a", "#d2bea0", "#d2bea0", "#e2d2b8", "#eee4d0"],
  stone: ["#2e2e36", "#4a4b54", "#62646c", "#7a7c84", "#7a7c84", "#9698a0", "#b2b4b6"],
  log: ["#3a2618", "#5e3e28", "#7c5436", "#956a44", "#956a44", "#ae8458", "#c49e70"],
  timber: ["#2e1e18", "#4a3024", "#634232", "#7a5640", "#7a5640", "#8e6a50", "#a28062"],
  red: ["#3c2024", "#62302e", "#874236", "#a4553f", "#a4553f", "#bc6e50", "#cf8a66"],
  slate: ["#262c38", "#36404e", "#4a5666", "#5e6c7c", "#5e6c7c", "#76869a", "#90a0b0"],
  thatch: ["#4a3a20", "#6e5630", "#8e7240", "#a88c52", "#a88c52", "#c0a666", "#d4be80"],
  blue: ["#232a44", "#323e64", "#465886", "#5c72a4", "#5c72a4", "#7a90bc", "#98acd0"],
  green: ["#22362a", "#30503a", "#42684a", "#58845c", "#58845c", "#72a074", "#90ba8e"],
  gold: ["#4a3a1a", "#705828", "#987a36", "#b89648", "#b89648", "#ceb060", "#e2c87e"],
  purple: ["#30223e", "#46325a", "#5e4678", "#785e96", "#785e96", "#9278ae", "#ac96c6"],
  brick: ["#3a1e1c", "#5e2e28", "#844236", "#a05444", "#a05444", "#b86a56", "#cc8470"],
  teal: ["#22383a", "#30504e", "#426a64", "#58847a", "#58847a", "#72a092", "#90b8a8"],
  glass: ["#26324a", "#38506c", "#557a96", "#86a8bc", "#c0d6de"],
  green: ["#2a3c2c", "#3c5640", "#527456", "#6c9070", "#88aa86"],
  flower: ["#9a4a5a", "#c46a74", "#e0a0a0", "#e8c46a"],
};

function building(o) {
  const tw = o.w, Wp = tw * 16, ov = 3, wallH = o.wallH ?? 26, gableH = o.gableH ?? 18, depth = o.roofDepth ?? 22, fnd = 3;
  const ax = o.annex ? (o.annex.w || 22) : 0, padL = o.annex && o.annex.side === "left" ? ax : 0, padR = (o.annex && o.annex.side !== "left" ? ax : 0) + (o.sign && o.sign.x == null ? 12 : 0);
  const pd = o.porch ? (o.porch.depth || 8) : 0;
  const W = Wp + ov * 2 + 2 + padL + padR, cx = padL + (Wp + ov * 2 + 2) / 2, eaveY = depth + gableH + 4, baseY = eaveY + wallH + fnd, H = baseY + 1 + pd + (pd ? 2 : 0);
  const B = new Buf(W, H), Wm = MAT[o.wall], Rm = MAT[o.roof], Tm = MAT.timber;
  // 재질 칸 표시 (두 배 해상도로 다시 그릴 때 재질 그림을 입힐 자리): 1 벽 · 2 지붕 왼쪽 면 · 3 지붕 오른쪽 면, mv는 지붕이면 앞선에서 떨어진 거리.
  // 그 칸에 나중에 다른 것(문·창·간판·뼈대)이 그려지면 표시를 지운다(끝에서 색이 바뀌었는지로 가린다)
  const MK = new Uint8Array(W * H), MV = new Float32Array(W * H), MC = new Uint32Array(W * H);
  const mark = (x, y, k, v = 0) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; MK[i] = k; MV[i] = v; MC[i] = B.px[i]; };
  const left = cx - Wp / 2, right = cx + Wp / 2; // 벽 좌우
  const apexY = eaveY - gableH, topY = apexY - depth;
  const halfRoof = Wp / 2 + ov;
  const edgeY = (x) => apexY + (Math.abs(x + 0.5 - cx) / halfRoof) * gableH; // 박공 앞선의 높이
  // ---------------- 벽 (재질별 결)
  const wallPx = (x, y, top) => {
    const u = x - left, v = y - top;
    switch (o.wall) {
      case "plank": { const k = u % 5; return k === 0 ? Wm[1] : k === 1 ? Wm[5] : hash(Math.floor(u / 5), Math.floor(v / 7), 3) < 0.25 && k === 3 ? Wm[2] : Wm[3]; }
      case "log": { const k = (v + 100) % 5; return k === 4 ? Wm[1] : k === 0 ? Wm[5] : k === 3 ? Wm[2] : Wm[3]; }
      case "brick": { const row = Math.floor((v + 100) / 3), off = (row % 2) * 3, k = (u + off) % 6, j = (v + 100) % 3; return j === 2 || k === 0 ? MAT.plaster[2] : hash(Math.floor((u + off) / 6), row, 7) < 0.3 ? Wm[2] : j === 0 ? Wm[4] : Wm[3]; }
      case "stone": { const row = Math.floor((v + 100) / 5), off = (row % 2) * 4, k = (u + off) % 8, j = (v + 100) % 5; return j === 4 || k === 0 ? Wm[1] : j === 0 || k === 1 ? Wm[5] : hash(Math.floor((u + off) / 8), row, 7) < 0.3 ? Wm[2] : Wm[3]; }
      default: return hash(x >> 2, y >> 2, 5) < 0.08 ? Wm[2] : Wm[3];
    }
  };
  for (let y = eaveY; y < baseY - fnd; y++) for (let x = left; x < right; x++) { B.set(x, y, wallPx(x, y, eaveY)); mark(x, y, 1); }
  // 박공 벽(삼각형)
  for (let y = apexY; y < eaveY; y++) for (let x = left; x < right; x++) if (y > edgeY(x) + 2) { B.set(x, y, wallPx(x, y, eaveY)); mark(x, y, 1); }
  // 회벽은 나무 뼈대를 두른다
  if (o.wall === "plaster") {
    const beam = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let s = 0; s <= n; s++) { const x = Math.round(x0 + (x1 - x0) * s / n), y = Math.round(y0 + (y1 - y0) * s / n); B.set(x, y, Tm[3]); B.set(x + 1, y, Tm[2]); } };
    for (let x = left; x < right; x++) { B.set(x, eaveY, Tm[3]); B.set(x, eaveY + 1, Tm[2]); B.set(x, baseY - fnd - 2, Tm[3]); B.set(x, baseY - fnd - 1, Tm[2]); }
    for (const x of [left, right - 2, ...(o.posts || [])]) for (let y = eaveY; y < baseY - fnd; y++) { B.set(x, y, Tm[3]); B.set(x + 1, y, Tm[2]); }
    if (o.braces) for (const [x0, x1] of o.braces) beam(x0, baseY - fnd - 2, x1, eaveY + 1);
  }
  // 벽 그늘: 처마 밑 두 줄, 오른쪽 끝 한 줄
  for (let x = left; x < right; x++) { B.set(x, eaveY, Wm[1]); B.set(x, eaveY + 1, Wm[2]); }
  for (let y = eaveY; y < baseY - fnd; y++) B.set(right - 1, y, Wm[2]);
  // 주춧돌
  const St = MAT.stone;
  for (let y = baseY - fnd; y < baseY; y++) for (let x = left - 1; x < right + 1; x++) B.set(x, y, y === baseY - fnd ? St[5] : (x + (y % 2) * 3) % 7 === 0 ? St[1] : St[3]);
  // ---------------- 부속채 (외쪽 지붕을 단 낮은 칸)
  if (o.annex) {
    const R = o.annex.side !== "left", x0 = R ? right : left - ax, x1 = R ? right + ax : left, wTop = eaveY + 8, Rn = MAT[o.annex.roof || o.roof];
    for (let y = wTop; y < baseY - fnd; y++) for (let x = x0; x < x1; x++) {
      if (o.annex.kind === "woodpile") { // 통나무 단면을 쌓은 벽
        const row = Math.floor((y - wTop) / 4), cxl = x0 + 2 + ((row % 2) * 2) + Math.round((x - x0 - 2 - (row % 2) * 2) / 4) * 4, cyl = wTop + row * 4 + 2;
        const d = Math.hypot(x - cxl, (y - cyl) * 1.1);
        B.set(x, y, d < 1 ? MAT.log[5] : d < 1.8 ? MAT.log[4] : MAT.log[1]);
      } else B.set(x, y, (x - x0) % 5 === 0 ? MAT.plank[1] : (x - x0) % 5 === 1 ? MAT.plank[5] : MAT.plank[2]);
    }
    for (let x = x0; x < x1; x++) { B.set(x, wTop, MAT.timber[1]); B.set(x, wTop + 1, MAT.timber[2]); }
    for (let y = baseY - fnd; y < baseY; y++) for (let x = x0; x < x1; x++) B.set(x, y, y === baseY - fnd ? St[5] : St[3]);
    // 외쪽 지붕: 본채에서 바깥으로 내려간다
    for (let x = x0 - (R ? 0 : 2); x < x1 + (R ? 2 : 0); x++) {
      const t = R ? (x - x0) / ax : (x1 - x) / ax, eY = Math.round(wTop - 2 + t * 4), tY = Math.round(eaveY - 12 + t * 4);
      for (let y = tY; y <= eY; y++) { const k = (eY - y) % 4; B.set(x, y, y === eY ? MAT.timber[3] : k === 0 ? Rn[1] : k === 3 ? Rn[5] : (x + Math.floor((eY - y) / 4) * 3) % 6 === 0 ? Rn[2] : Rn[3]); }
    }
  }
  // ---------------- 지붕
  for (let y = topY; y < eaveY + 1; y++) for (let x = Math.floor(cx - halfRoof); x < cx + halfRoof; x++) {
    const e = edgeY(x);
    if (y > e + 2) continue; // 박공 벽 쪽
    if (y < Math.ceil(e - depth)) continue; // 뒤쪽 박공 선 위로는 하늘
    if (y === Math.ceil(e - depth)) { B.set(x, y, Tm[x + 0.5 < cx ? 4 : 3]); continue; } // 뒤쪽 장식널
    const leftSide = x + 0.5 < cx;
    if (y > e - 1) { B.set(x, y, Tm[y > e + 1 ? 2 : 4]); continue; } // 앞선 장식널
    // 기와 줄: 지붕면을 따라 비스듬히(앞선과 평행) 4px 간격
    const d = Math.floor(e - y), row = Math.floor(d / 4), k = d - row * 4;
    const along = Math.floor((x + (row % 2) * 3) / 6), seam = (x + (row % 2) * 3) % 6 === 0;
    const hi = leftSide ? Rm[5] : Rm[3], lo = leftSide ? Rm[3] : Rm[2];
    let c;
    if (o.roof === "thatch") {
      // 짚: 세로 결이 촘촘한 묶음, 묶음 아래 끝은 어둡다
      // 짚단을 층층이: 5px 층, 층 아래 끝은 들쭉날쭉한 그늘, 세로 결
      const r5 = Math.floor(d / 5), k5 = d - r5 * 5, strand = hash(x, r5, 4), rag = hash(x, r5, 7) < 0.45;
      c = k5 === 0 || (k5 === 1 && rag) ? Rm[1] : k5 === 4 && strand > 0.4 ? (leftSide ? Rm[6] : Rm[4]) : strand < 0.22 ? lo : hi;
    } else {
      // 비늘 기와: 아래 가장자리가 둥근 조각. 이음매는 조각 윗부분에만
      const u = (x + (row % 2) * 3) % 6;
      c = k === 0 ? Rm[1] : k === 1 && (u === 0 || u === 5) ? Rm[1] : k === 3 && u > 0 && u < 4 ? (leftSide ? Rm[6] : Rm[4]) : u === 0 && k >= 2 ? lo : hi;
      if (hash(along, row, 9) < 0.1 && k > 0 && u !== 0) c = lo; // 색이 조금 다른 조각
    }
    B.set(x, y, c); mark(x, y, leftSide ? 2 : 3, e - y);
  }
  // 눈: 지붕 뒤쪽 끝에서 앞으로 두껍게 덮이고, 기와 줄마다 조금씩 얹힌다
  if (o.snow) for (let x = Math.floor(cx - halfRoof); x < cx + halfRoof; x++) {
    const e = edgeY(x), top = Math.ceil(e - depth), cover = Math.floor(depth * 0.55 + hash(x >> 1, 3, 77) * 4);
    for (let y = top; y < top + cover && y < e - 1; y++) B.set(x, y, y === top ? "#ffffff" : (x + 0.5 < cx ? "#eef3f5" : "#d2dee4"));
    for (let y = top + cover; y < e - 1; y++) if (Math.floor(e - y) % 4 === 3 && hash(x, y, 78) < 0.55) B.set(x, y, x + 0.5 < cx ? "#eef3f5" : "#d2dee4");
  }
  // 용마루: 가운데 세로줄
  for (let y = topY; y < apexY + 1; y++) { B.set(Math.floor(cx) - 1, y, Rm[6]); B.set(Math.floor(cx), y, Rm[2]); }
  // 처마 끝 그림자를 벽에
  // ---------------- 박공 창
  if (o.gableWindow) { const gx = Math.floor(cx), gy = apexY + Math.floor(gableH * 0.62); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const r = Math.hypot(x, y); if (r <= 3.3) B.set(gx + x, gy + y, r > 2.3 ? Tm[2] : (x === 0 || y === 0) ? Tm[3] : x + y < 0 ? MAT.glass[3] : MAT.glass[2]); } }
  // ---------------- 앞 데크 (널마루 + 계단)
  if (o.porch) {
    const Pm = MAT.plank, x0 = left - 2, x1 = right + 2;
    for (let y = baseY - 1; y < baseY + pd; y++) for (let x = x0; x < x1; x++) { const k = (y - baseY + 1) % 3; B.set(x, y, k === 2 ? Pm[1] : k === 0 ? Pm[5] : Pm[3]); }
    for (let x = x0; x < x1; x++) { B.set(x, baseY + pd, Pm[2]); B.set(x, baseY + pd + 1, Pm[1]); }
    for (const px of [x0, x1 - 2]) for (let y = baseY - 1; y < baseY + pd + 2; y++) { B.set(px, y, Pm[1]); B.set(px + 1, y, Pm[2]); }
  }
  // ---------------- 문
  const lights = [];
  if (o.door) {
    const dw = o.door.w || 12, dh = o.door.h || 25, dx = Math.round(left + (o.door.x ?? (Wp - dw) / 2)), dy = baseY - fnd - dh;
    const Dm = MAT[o.door.mat || "plank"];
    for (let y = dy - 2; y < baseY - fnd; y++) for (let x = dx - 2; x < dx + dw + 2; x++) B.set(x, y, Tm[x < dx || y < dy ? 4 : 2]);
    for (let y = dy; y < baseY - fnd; y++) for (let x = dx; x < dx + dw; x++) { const k = (x - dx) % 4; B.set(x, y, k === 0 ? Dm[1] : k === 1 ? Dm[5] : Dm[3]); }
    if (o.door.window) for (let y = dy + 3; y < dy + 7; y++) for (let x = dx + 3; x < dx + dw - 3; x++) B.set(x, y, y === dy + 3 ? MAT.glass[3] : MAT.glass[2]);
    B.set(dx + dw - 3, dy + 10, "#d8c070"); B.set(dx + dw - 3, dy + 11, "#8a6a30");
    if (o.porch) for (let x = dx - 1; x < dx + dw + 1; x++) { B.set(x, baseY + pd + 1, MAT.plank[5]); B.set(x, baseY + pd + 2, MAT.plank[2]); }
    else for (let x = dx - 3; x < dx + dw + 3; x++) { B.set(x, baseY - 1, St[5]); B.set(x, baseY, St[2]); }
    o._door = { x: dx + dw / 2, y: baseY + pd };
  }
  // ---------------- 창
  for (const wn of o.windows || []) {
    const x0 = Math.round(left + wn.x), y0 = eaveY + (wn.y ?? 6), ww = wn.w || 10, wh = wn.h || 9;
    if (wn.shutters) for (const sx of [x0 - 4, x0 + ww]) for (let y = y0; y < y0 + wh; y++) for (let x = sx; x < sx + 4; x++) B.set(x, y, (y - y0) % 3 === 0 ? MAT[wn.shutters][1] : x === sx ? MAT[wn.shutters][4] : MAT[wn.shutters][2]);
    for (let y = y0 - 1; y < y0 + wh + 1; y++) for (let x = x0 - 1; x < x0 + ww + 1; x++) B.set(x, y, Tm[y === y0 - 1 ? 4 : 2]);
    for (let y = y0; y < y0 + wh; y++) for (let x = x0; x < x0 + ww; x++) {
      const mid = x === x0 + (ww >> 1) || y === y0 + (wh >> 1);
      B.set(x, y, mid ? Tm[3] : (x - x0) + (y - y0) === 2 || (x - x0) + (y - y0) === 3 ? MAT.glass[4] : y < y0 + 2 ? MAT.glass[3] : MAT.glass[2]);
    }
    if (wn.box) { for (let x = x0 - 1; x < x0 + ww + 1; x++) { B.set(x, y0 + wh + 1, Tm[4]); B.set(x, y0 + wh + 2, Tm[2]); } for (let x = x0; x < x0 + ww; x += 2) { B.set(x, y0 + wh, MAT.flower[hash(x, y0, 1) < 0.5 ? 1 : 3]); B.set(x + 1, y0 + wh, MAT.green[3]); } }
    lights.push({ x: x0 + ww / 2, y: y0 + wh / 2, r: 22, k: 0.7 });
  }
  // ---------------- 굴뚝
  if (o.chimney) {
    const chx = Math.round(cx + halfRoof * (o.chimney.at ?? 0.5)), chTop = Math.round(edgeY(chx + 4) - depth) - 6, chBot = Math.round(edgeY(chx) - 6);
    for (let y = chTop; y < chBot; y++) for (let x = chx; x < chx + 8; x++) {
      if (y < 0) continue;
      const row = Math.floor((y - chTop) / 3), k = (x + (row % 2) * 2) % 4, j = (y - chTop) % 3;
      B.set(x, y, j === 2 || k === 0 ? St[1] : x === chx + 1 ? St[5] : St[3]);
    }
    for (let x = chx - 1; x < chx + 9; x++) { B.set(x, Math.max(0, chTop), St[5]); B.set(x, Math.max(0, chTop) + 1, St[2]); }
    o._chimney = { x: chx + 4, y: chTop };
  }
  // ---------------- 간판 (처마에 매단 나무판 + 그림)
  if (o.sign) {
    const sx = Math.round(o.sign.x != null ? left + o.sign.x : right + 1), sy = eaveY + 3;
    B.set(sx, sy - 2, Tm[2]); B.set(sx + 1, sy - 2, Tm[2]); B.set(sx + 2, sy - 2, Tm[2]); B.set(sx + 7, sy - 2, Tm[2]); B.set(sx + 8, sy - 2, Tm[2]);
    for (let y = sy; y < sy + 9; y++) for (let x = sx; x < sx + 10; x++) B.set(x, y, y === sy ? MAT.plank[5] : y === sy + 8 ? MAT.plank[1] : MAT.plank[3]);
    B.set(sx + 1, sy - 1, Tm[1]); B.set(sx + 8, sy - 1, Tm[1]);
    if (o.sign.icon) o.sign.icon(B, sx + 2, sy + 1);
  }
  for (let i = 0; i < W * H; i++) if (MK[i] && B.px[i] !== MC[i]) MK[i] = 0;   // 덮어 그린 칸은 재질 자리가 아니다
  // 벽 그늘(처마 밑 두 줄·오른쪽 끝)은 재질 위에 다시 얹도록 표시만 남긴다
  B.outline(INK);
  return { buf: B, ax: Math.round(cx), ay: baseY + pd, shadow: null, lights, door: o._door, chimney: o._chimney, roofH: eaveY - topY, w: W, h: H,
    mat: { mk: MK, mv: MV, left, eaveY, wall: o.wall, roof: o.roof } };
}
/* 간판 그림 (6×6) */
const SIGN = {
  mug: (B, x, y) => { for (let j = 1; j < 6; j++) for (let i = 0; i < 4; i++) B.set(x + i, y + j, j === 1 ? "#f0e6c8" : "#d6a640"); B.set(x + 4, y + 2, "#8a6a30"); B.set(x + 5, y + 3, "#8a6a30"); B.set(x + 4, y + 4, "#8a6a30"); },
  anvil: (B, x, y) => { for (let i = 0; i < 6; i++) B.set(x + i, y + 2, "#3a3c44"); for (let i = 1; i < 5; i++) B.set(x + i, y + 1, "#6a6c74"); B.set(x + 2, y + 3, "#3a3c44"); B.set(x + 3, y + 3, "#3a3c44"); for (let i = 1; i < 5; i++) B.set(x + i, y + 4, "#3a3c44"); },
  spool: (B, x, y) => { for (let i = 0; i < 6; i++) { B.set(x + i, y, "#8a5a32"); B.set(x + i, y + 5, "#8a5a32"); } for (let j = 1; j < 5; j++) for (let i = 1; i < 5; i++) B.set(x + i, y + j, j === 1 ? "#b898e0" : i === 4 ? "#6e5290" : "#8a6ab0"); B.set(x + 5, y + 2, "#c8ced6"); B.set(x + 5, y + 3, "#c8ced6"); },   /* 재봉 가게 간판: 실패 + 바늘 */
  bread: (B, x, y) => { for (let i = 0; i < 6; i++) for (let j = 2; j < 5; j++) B.set(x + i, y + j, j === 2 ? "#e0a860" : "#b87838"); B.set(x + 1, y + 2, "#f0c880"); B.set(x + 3, y + 2, "#f0c880"); },
};

return { MAT, building, SIGN };
})();
const M_person16 = (() => {
  const { Buf, INK } = M_art;
/* 16×32 인물. 손으로 찍은 틀(글자 그림)에 색 램프를 입힌다. 4방향 × 걷기 4프레임.
 * 글자: s/S/k 피부(기본/밝음/그늘) · h/H/j 머리 · c/C/d 윗옷 · p/P/q 바지 · b/B 신발 · e 눈 · i 눈동자 · r 볼 · m 입 · t 허리띠 · a/A/z 앞치마 */

const HEAD = {
  down: [
    "................", "................", "................", "................",
    "....ssssssss....", "...sSSssssssk...", "..sSSsssssssskk.", "..sSsssssssssk..",
    "..ssssssssssskk.", "..ssssssssssskk.", "..ssssssssssskk.", "..ssssssssssskk.",
    "..ssssssssssskk.", "...sssssssssk...", "....sssssskk....", "......kkkk......",
  ],
  side: [
    "................", "................", "................", "................",
    "....ssssssss....", "...sssssssSSs...", "..ssssssssSSss..", "..sssssssssssss.",
    "..sssssssssssss.", "..ssssssssssssss", "..ssssssssssssss", "..sssssssssssss.",
    "..kssssssssssss.", "...kssssssssss..", "....kkssssss....", ".....kkkk.......",
  ],
  up: [
    "................", "................", "................", "................",
    "....ssssssss....", "...ssssssssss...", "..ssssssssssss..", "..ssssssssssss..",
    "..ssssssssssss..", "..ssssssssssss..", "..ssssssssssss..", "..ssssssssssss..",
    "..ssssssssssss..", "...ssssssssss...", "....ssssssss....", "......kkkk......",
  ],
};
const FACE = {
  down: [[4, 9, "e"], [5, 9, "e"], [4, 10, "w"], [5, 10, "i"], [4, 11, "i"], [5, 11, "I"],
         [10, 9, "e"], [11, 9, "e"], [10, 10, "w"], [11, 10, "i"], [10, 11, "i"], [11, 11, "I"],
         [3, 12, "r"], [12, 12, "r"], [8, 12, "k"], [7, 13, "m"], [8, 13, "m"]],
  side: [[10, 9, "e"], [11, 9, "e"], [10, 10, "w"], [11, 10, "i"], [10, 11, "i"], [11, 11, "I"], [12, 12, "r"], [13, 13, "m"], [14, 10, "s"], [14, 11, "k"], [7, 10, "k"], [7, 11, "k"]],
  up: [],
};
/* 머리 모양: 방향별 틀. j 짙음 · h 기본 · H 밝음 · g 윤기. '.'은 비움 */
const TOP = ["................", "................", ".....hhhhhh.....", "...hhHgHHhhhh...", "..hHgHHhhhhhhj..", ".hHgHhhhjhhhhhj.", ".hHHhhhjhhhjhhj.", ".hhhhhjhhhhjhhj.", ".hhhjhhhhjhhhhj."];
const TOPS = ["................", "................", ".....hhhhhh.....", "...hhHgHHhhh....", "..hHgHHhhhhhh...", ".hHgHhhhhhhhhh..", ".hHHhhhjhhhhhhh.", ".hhhhhjhhhhjhhh.", ".hhhjhhhhhjhhh.h"];
const BACKTOP = ["................", "................", ".....hhhhhh.....", "...hhHgHHhhhh...", "..hHgHHhhhhhhj..", ".hHgHhhhhhhhhhj.", ".hHHhhjhhhjhhhj.", ".hhhhjhhhhjhhhj.", ".hhhjhhhhjhhhhj."];
const BUN = ["......jhhj......", ".....hHghhj.....", ".....hhhhjj....."];
const HAIR = {
  short: {
    down: [...TOP, ".hh...jhh....hj.", ".hj..........hj.", "..j..........j.."],
    side: [...TOPS, ".hhjhhhj.h......", ".hjhhhj.........", ".jhhhhj.........", "..jhhj..........", "...jj..........."],
    up: [...BACKTOP, ".hhjhhhhjhhhhjj.", ".hhjhhhjhhhhhjj.", ".jhhhhhjhhhhjjj.", "..jhhhhhhhhhjj..", "...jjhhhhhjjj...", "......jjjj......"],
  },
  long: {
    down: [...TOP, ".hh...jhh....hj.", ".hhj.........hj.", ".hHj........jhj.", ".hhj........jhj.", ".hhj........jhj.", ".hhj........jhj.", ".hjj........jjj.", ".jj..........jj."],
    side: [...TOPS, ".hhjhhhj.h......", ".hjhhhj.........", ".hhhhhj.........", ".hhhhj..........", ".hHhhj..........", ".hhhhj..........", ".jhhj...........", "..jj............"],
    up: [...BACKTOP, ".hhjhhhhjhhhhjj.", ".hhjhhhjhhhhhjj.", ".hhjhhhjhhhhjhj.", ".hHjhhhjhhhhjhj.", ".hhjhhhjhhhhjhj.", ".hhjhhhjhhhjjhj.", ".jhjhhhjhhhjjjj.", ".jjjjhjjjhjjjj..", "..jj..jj..jj...."],
  },
  bun: {
    down: [BUN[0], BUN[1], BUN[2], ...TOP.slice(3), ".hh...jhh....hj.", ".hj..........hj.", "..j..........j.."],
    side: ["...jhhj.........", "..hHghhj........", "..hhhhjj........", ...TOPS.slice(3), ".hhjhhhj.h......", ".hjhhhj.........", ".jhhhhj.........", "..jhhj..........", "...jj..........."],
    up: [BUN[0], BUN[1], BUN[2], ...BACKTOP.slice(3), ".hhjhhhhjhhhhjj.", ".jhhhhhjhhhhjjj.", "..jhhhhhhhhhjj..", "...jjhhhhhjjj...", "......jjjj......"],
  },
};
const lighten = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * f)); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };
const darken = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - f))); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };


/* 모자: 숫자 글자 1(짙음)·2(기본)·3(밝음)·4·5·6(장식). y는 머리 틀 기준 위치(음수면 머리 위로) */
const sideOf = (rows) => rows;
const HATS = {
  straw: { pal: { 1: "#8a6a30", 2: "#c8a050", 3: "#e4c478", 4: "#a24a2e" },
    down: { y: 1, rows: ["................", ".....333333.....", "....33222222....", "....34444441....", "3333222222221111", ".22222222222211.", "..111111111111.."] },
    side: { y: 1, rows: ["................", ".....33333......", "....3322222.....", "....3444441.....", ".333222222221111", "..22222222222211", "...111111111111."] },
    up: { y: 1, rows: ["................", ".....333333.....", "....33222222....", "....34444441....", "3333222222221111", ".22222222222211.", "..111111111111.."] } },
  chef: { pal: { 1: "#b8b4aa", 2: "#e8e6e0", 3: "#ffffff", 4: "#c8c2b4" },
    down: { y: -5, rows: ["....333.333.....", "...33332223.....", "...333222222....", "...322222221....", "....2222221.....", "....2222221.....", "....4444441.....", "...222222221...."] },
    side: { y: -5, rows: [".....333.33.....", "....3332223.....", "....3322222.....", "....3222221.....", ".....222221.....", ".....222221.....", ".....444441.....", "....22222221...."] },
    up: { y: -5, rows: ["....333.333.....", "...33332223.....", "...333222222....", "...322222221....", "....2222221.....", "....2222221.....", "....4444441.....", "...222222221...."] } },
  wizard: { pal: { 1: "#2a2440", 2: "#46407a", 3: "#6a62a8", 4: "#d6b45a", 5: "#f0dc8a" },
    down: { y: -8, rows: ["..........11....", ".........121....", "........2221....", ".......32221....", "......322221....", ".....3222221....", ".....3225221....", "....32222221....", "....34444441....", "..3322222222211.", ".222222222222211", "..111111111111.."] },
    side: { y: -8, rows: ["....11..........", "....121.........", "....1222........", "....12223.......", "....122223......", "....1222223.....", "....1225223.....", "....12222223....", "....14444443....", "..3322222222211.", ".222222222222211", "..111111111111.."] },
    up: { y: -8, rows: ["..........11....", ".........121....", "........2221....", ".......32221....", "......322221....", ".....3222221....", ".....3222221....", "....32222221....", "....34444441....", "..3322222222211.", ".222222222222211", "..111111111111.."] } },
  helmet: { pal: { 1: "#3a3c48", 2: "#7a7e8c", 3: "#b4b8c2", 4: "#5a5e6a", 5: "#e0e2e6" },
    down: { y: 1, rows: [".....355333.....", "...3332222221...", "..332222222211..", ".33222222222211.", ".32222222222221.", ".44444444444441.", ".32..........21.", ".32..........21.", ".1............1."] },
    side: { y: 1, rows: [".....355333.....", "...3332222221...", "..332222222211..", ".33222222222211.", ".32222222222221.", ".44444444444441.", ".322222.........", ".322222.........", ".11111.........."] },
    up: { y: 1, rows: [".....355333.....", "...3332222221...", "..332222222211..", ".33222222222211.", ".32222222222221.", ".44444444444441.", ".32222222222221.", ".32222222222221.", ".11111111111111."] } },
  hood: { pal: { 1: "#3a2a22", 2: "#6a5040", 3: "#8e705a" },
    down: { y: 1, rows: [".....222222.....", "...2233222221...", "..223322222221..", ".22332222222221.", ".2332222222.221.", ".232..........1.", ".22...........1.", ".22...........1.", ".21..........11.", ".21..........11.", "..11........11.."] },
    side: { y: 1, rows: [".....222222.....", "...22332222.....", "..2233222222....", ".22332222222....", ".23322222222....", ".2322222........", ".222222.........", ".222222.........", ".22222..........", ".2222...........", "..11............"] },
    up: { y: 1, rows: [".....222222.....", "...2233222221...", "..223322222221..", ".22332222222221.", ".23322222222221.", ".23222222222221.", ".22222222222221.", ".22222222222221.", ".22222222222211.", ".12222222222211.", "..112222222211..", "....11111111...."] } },
  beanie: { pal: { 1: "#2e4a4a", 2: "#4a7470", 3: "#6e9a92", 4: "#d8d0b8", 5: "#efe8d4" },
    down: { y: 0, rows: ["......55........", ".....335333.....", "...3332222221...", "..332222222221..", ".3322222222221..", ".45454545454541.", ".44444444444441."] },
    side: { y: 0, rows: [".......55.......", ".....335333.....", "...3332222221...", "..332222222221..", ".3322222222221..", ".45454545454541.", ".44444444444441."] },
    up: { y: 0, rows: ["......55........", ".....335333.....", "...3332222221...", "..332222222221..", ".3322222222221..", ".45454545454541.", ".44444444444441."] } },
  cap: { pal: { 1: "#2a3a5a", 2: "#3d5a8a", 3: "#5a7aaa", 4: "#e2b84a" },
    down: { y: 2, rows: [".....333333.....", "...3332222221...", "..332222222221..", ".33222222222221.", ".22444444444421.", "..111111111111.."] },
    side: { y: 2, rows: [".....33333......", "...3332222221...", "..332222222221..", ".332222222222221", ".224444444442222", "...111111111111."] },
    up: { y: 2, rows: [".....333333.....", "...3332222221...", "..332222222221..", ".33222222222221.", ".22222222222221.", "..111111111111.."] } },
  bandana: { pal: { 1: "#5a2a2a", 2: "#8a4038", 3: "#b05a48", 4: "#e8d8b0" },
    down: { y: 4, rows: ["..332222222211..", ".3224222242222..", ".222222222222211"] },
    side: { y: 4, rows: ["..332222222211..", ".3224222242222..", ".222222222222211"] },
    up: { y: 4, rows: ["..332222222211..", ".3222222222222..", ".222222222222211", ".......22.......", "......2..2......"] } },
  crown: { pal: { 1: "#3e6a3a", 2: "#5e8a4a", 4: "#e8a0b0", 5: "#f0d878", 6: "#fff4d8" },
    down: { y: 4, rows: [".24.25.24.25.24.", "2.22.22.22.22.21"] },
    side: { y: 4, rows: [".24.25.24.25....", "2.22.22.22.21..."] },
    up: { y: 4, rows: [".25.24.25.24.25.", "2.22.22.22.22.21"] } },
  ribbon: { pal: { 4: "#c0485a", 5: "#e47886", 1: "#8a2a3a" },
    down: { y: 2, rows: ["..........4.4...", ".........45144..", "..........4.4..."] },
    side: { y: 3, rows: [".4.4............", "45144...........", ".4.4............"] },
    up: { y: 2, rows: ["...4.4..........", "..44154.........", "...4.4.........."] } },
};
/* 손에 든 것: ax·ay = 손이 쥐는 곳. back이면 뒷모습에서 등 뒤로 보인다 */
const PROPS = {
  hammer: { ax: 2, ay: 4, pal: { 1: "#3a3c44", 2: "#7a7e88", 3: "#b4b8c0", 4: "#7a5436", 5: "#a07448" }, rows: ["12222", "13332", "12221", "..45.", "..45.", "..45."] },
  staff: { ax: 1, ay: 9, back: true, pal: { 1: "#2a4a6a", 4: "#6a4630", 5: "#5a9ad0", 6: "#c8ecff", 7: "#94704a" }, rows: [".5.", "565", "515", ".5.", ".7.", ".4.", ".4.", ".4.", ".4.", ".4.", ".4.", ".4.", ".4.", ".4."] },
  sword: { ax: 1, ay: 10, back: true, pal: { 1: "#4a3a22", 2: "#8a909c", 3: "#e4e8ee", 4: "#c49a3a", 5: "#7a2a2a" }, rows: [".3.", ".32", ".32", ".32", ".32", ".32", ".32", ".32", "4444", ".1.", ".1.", ".5."] },
  basket: { ax: 2, ay: 0, pal: { 1: "#5a3a22", 2: "#9a7040", 3: "#c49a5a", 4: "#d04a4a", 5: "#e8c070" }, rows: [".111.", "1...1", "24542", "23332", "22222", ".222."] },
  book: { ax: 1, ay: 1, pal: { 1: "#3a2030", 2: "#8a3a4a", 3: "#efe4c8", 4: "#d6b45a" }, rows: ["22222", "24332", "23332", "23332", "11111"] },
};
const RAMPS = {
  skin: { fair: ["#c48464", "#ecb48e", "#f8d2b0"], tan: ["#9a5c3e", "#c8865e", "#dca47a"], deep: ["#5e3626", "#87523a", "#a06a4c"], pale: ["#c89a8a", "#f0d0c0", "#fce6da"], green: ["#5e7e52", "#86a874", "#a4c08e"], scale: ["#7a6a8c", "#a08eb2", "#bcaecc"] },
  hair: { brown: ["#3e2a22", "#6a4632", "#8e6444"], black: ["#1e1c26", "#34303e", "#4c4656"], blond: ["#8a6a30", "#c8a050", "#e4c478"], red: ["#6a2a1e", "#a24a2e", "#c86a40"], white: ["#8c8c96", "#c4c4c8", "#e8e8e6"], blue: ["#26385a", "#3e5a86", "#6080aa"], green: ["#2e4a34", "#4c7050", "#6e9468"] },
  cloth: { blue: ["#2e4058", "#46627e", "#6486a0"], red: ["#5a2a2a", "#8a4038", "#a85a4a"], green: ["#2e4632", "#4a6a48", "#6a8a5e"], cream: ["#8a7a62", "#c4b292", "#ddd0b2"], purple: ["#3e2e4e", "#5e4874", "#7e6694"], brown: ["#4a3426", "#6e5038", "#8e6c4c"], gray: ["#3a3c44", "#5a5e66", "#7c8088"] },
};

/** look: { skin, hair, hairStyle, shirt, pants, boots, eye, apron, hat, ears, horns, tail, beard } — 각 색은 3톤 램프
 *  종족 조각: ears "long"|"animal"|"fin"|"small" · horns 모양 "long"|"short"|"curl"|"crown" (hornColor) · tail "thin"|"fluffy"|"scale"
 *  marks "stripes"|"spots"|"scales" (markColor) — 새 종족은 이 조각들을 골라 조합한다 */
function personFrame(L, dir, frame) {
  const OX = 2, OY = 8, B = new Buf(20, 40), view = dir === "left" || dir === "right" ? "side" : dir;
  const pal = {
    s: L.skin[1], S: L.skin[2], k: L.skin[0], h: L.hair[1], H: L.hair[2], j: L.hair[0],
    c: L.shirt[1], C: L.shirt[2], d: L.shirt[0], p: L.pants[1], P: L.pants[2], q: L.pants[0],
    b: L.boots ? L.boots[1] : "#5a3e30", B: L.boots ? L.boots[0] : "#3a2620",
    g: lighten(L.hair[2], 0.35), w: "#ffffff", I: darken(L.eye || "#3e5a86", 0.35),
    e: INK, i: L.eye || "#3e5a86", r: "#e8908a", m: "#8a4a44", t: L.belt || "#5a3a28",
    o: "#e6dcc0", O: "#a8987a", W: lighten(L.shirt[2], 0.55), N: darken(L.shirt[0], 0.3), n: "#e8dcb8", y: "#d8b45a", F: lighten(L.boots ? L.boots[1] : "#5a3e30", 0.3),
    v: L.vest ? L.vest[1] : null, V: L.vest ? L.vest[2] : null, u: L.vest ? L.vest[0] : null,
    a: L.apron ? L.apron[1] : null, A: L.apron ? L.apron[2] : null, z: L.apron ? L.apron[0] : null,
    x: L.markColor || darken(L.skin[0], 0.25), X: lighten(L.markColor || L.skin[1], 0.25),
  };
  if (L.hornColor) { pal.o = L.hornColor; pal.O = darken(L.hornColor, 0.3); }
  const put = (x, y, ch) => { if (ch && ch !== "." && pal[ch]) B.set(x + OX, y + OY, pal[ch]); };
  const paint = (rows, ox, oy, P) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) B.set(x + ox + OX, y + oy + OY + bob, P[ch]); }));
  const step = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  const bob = step ? -1 : 0;
  const tmpl = (rows, ox = 0, oy = 0) => rows.forEach((r, y) => [...r].forEach((ch, x) => put(x + ox, y + oy + bob, ch)));
  // ---- 꼬리 (몸 뒤)
  if (L.tail && view !== "up") {
    const T = L.tail === "fluffy" ? [".HHh", "hHhh", "hhhj", ".hj.", "hj.."] : L.tail === "scale" ? ["..sk", ".skk", "sKk.", "sk..", "k..."] : ["..hh", ".hhj", "hhj.", "hj.."];
    tmpl(T.map((r) => r.replace(/K/g, "x")), view === "side" ? 2 : 11, L.tail === "fluffy" || L.tail === "scale" ? 19 : 20);
  }
  if (L.prop && PROPS[L.prop] && view === "up" && PROPS[L.prop].back) { const Pp = PROPS[L.prop]; paint(Pp.rows, 11 - Pp.ax, 21 - Pp.ay, Pp.pal); }
  const top = L.top || "shirt", over = L.over || null, bottom = top === "robe" ? "robe" : L.bottom || "pants";
  const U = (x, y, ch) => put(x, y + bob, ch); // 윗몸은 걸을 때 1px 오르내린다
  // ---- 다리·신발
  if (view === "side") {
    const legs = step === 0 ? [[6, "q"], [7, "p"]] : [[6 - step, "q"], [7 + step, "p"]];
    for (const [x0, tone] of legs) {
      const y0 = bottom === "skirt" ? 26 : 23 + bob;
      if (bottom !== "robe") for (let y = y0; y < 28; y++) for (let x = x0; x < x0 + 3; x++) put(x, y, bottom === "skirt" ? "q" : tone === "q" ? "q" : x === x0 ? "P" : "p");
      for (let x = x0; x < x0 + 4; x++) { put(x, 28, x === x0 + 1 ? "F" : "b"); put(x, 29, "B"); }
    }
  } else {
    const lift = (side) => (step === 0 ? 0 : (view === "down" ? side === step : side !== step) ? 1 : 0);
    for (const [x0, side] of [[5, 1], [9, -1]]) {
      const l = lift(side), y0 = bottom === "skirt" ? 26 : 25 + bob;
      if (bottom !== "robe") for (let y = y0; y < 28 - l; y++) for (let x = x0; x < x0 + 2; x++) put(x, y, bottom === "skirt" ? "q" : x === x0 && side > 0 ? "P" : x === x0 + 1 && side < 0 ? "q" : "p");
      const sx = side > 0 ? 4 : 9;
      if (side < 0) { put(8, 28 - l, null); }
      for (let x = sx; x < sx + 3; x++) { put(x, 28 - l, x === sx + 1 ? "F" : "b"); put(x, 29 - l, "B"); }
    }
  }
  // ---- 하의 윗부분·치마·로브 자락
  const torsoX = view === "side" ? [6, 11] : [5, 11];
  if (bottom === "pants") for (let y = 23; y < 25; y++) for (let x = torsoX[0]; x < torsoX[1]; x++) U(x, y, x === torsoX[0] ? "P" : x === torsoX[1] - 1 ? "q" : "p");
  if (bottom === "skirt") { const rows = view === "side" ? [[6, 11], [5, 11], [5, 12], [5, 12]] : [[5, 11], [4, 12], [4, 12], [4, 12]]; rows.forEach(([x0, x1], j) => { for (let x = x0; x < x1; x++) U(x, 23 + j, j === 3 ? "q" : x === x0 ? "P" : x >= x1 - 2 ? "q" : "p"); }); }
  if (bottom === "robe") { const rows = view === "side" ? [[6, 11], [5, 11], [5, 11], [5, 12], [5, 12]] : [[5, 11], [4, 12], [4, 12], [4, 12], [4, 12]]; rows.forEach(([x0, x1], j) => { for (let x = x0; x < x1; x++) U(x, 23 + j, j === 4 ? "d" : x === x0 ? "C" : x >= x1 - 2 ? "d" : "c"); }); }
  // ---- 몸통
  for (let y = 16; y < 23; y++) for (let x = torsoX[0]; x < torsoX[1]; x++) {
    if (y === 22) { U(x, y, (x === 7 || x === 8) && view === "down" && top !== "robe" ? "y" : "t"); continue; }
    U(x, y, x === torsoX[0] ? "C" : x === torsoX[1] - 1 ? "d" : "c");
  }
  for (const x of view === "side" ? [] : [4, 11]) U(x, 16, x === 4 ? "C" : "d"); // 어깨
  if (view === "down") {
    if (top === "shirt") { U(6, 16, "W"); U(9, 16, "W"); U(7, 16, "k"); U(8, 16, "k"); U(7, 17, "d"); U(8, 17, "W"); U(8, 19, "N"); U(8, 21, "N"); }
    else { U(7, 16, "k"); U(8, 16, "k"); U(7, 17, "d"); U(8, 17, "d"); }
  } else if (view === "side") { if (top === "shirt") { U(9, 16, "W"); U(10, 16, "W"); U(10, 17, "W"); } else U(10, 16, "k"); }
  else if (top === "shirt") for (let x = 6; x < 10; x++) U(x, 16, "W");
  // ---- 덧옷
  if (over === "vest") {
    if (view === "down") for (let y = 17; y < 22; y++) { U(5, y, "V"); U(6, y, y === 21 ? "u" : "v"); U(9, y, y === 21 ? "u" : "v"); U(10, y, "u"); if (y === 18 || y === 20) U(6, y, "n"); }
    else if (view === "up") for (let y = 17; y < 22; y++) for (let x = 5; x < 11; x++) U(x, y, x === 5 ? "V" : x === 10 ? "u" : "v");
    else for (let y = 17; y < 22; y++) { U(6, y, "V"); U(7, y, "v"); U(10, y, "u"); }
  }
  if (over === "overalls") {
    if (view === "down") { U(6, 16, "p"); U(9, 16, "p"); U(6, 17, "p"); U(9, 17, "p"); for (let y = 18; y < 22; y++) for (let x = 6; x < 10; x++) U(x, y, x === 6 ? "P" : x === 9 ? "q" : "p"); U(6, 18, "y"); U(9, 18, "y"); for (let x = 5; x < 11; x++) U(x, 22, x === 5 ? "P" : x === 10 ? "q" : "p"); }
    else if (view === "up") { for (let y = 16; y < 22; y++) { U(6 + Math.floor((y - 16) / 3), y, "p"); U(9 - Math.floor((y - 16) / 3), y, "p"); } for (let x = 5; x < 11; x++) U(x, 22, "p"); }
    else { for (let y = 18; y < 23; y++) { U(9, y, "p"); U(10, y, "q"); } U(9, 17, "p"); U(9, 16, "p"); }
  }
  if (over === "apron") {
    if (view === "down") { U(6, 16, "A"); U(9, 16, "A"); U(6, 17, "a"); U(9, 17, "a"); for (let y = 18; y < 28; y++) for (let x = (y < 21 ? 6 : 5); x < (y < 21 ? 10 : 11); x++) U(x, y, y === 18 || y === 21 ? "A" : y === 24 ? "z" : x >= (y < 21 ? 9 : 10) ? "z" : "a"); }
    else if (view === "up") for (let x = 5; x < 11; x++) U(x, 22, "z");
    else for (let y = 17; y < 28; y++) { U(10, y, y < 21 ? "a" : "a"); U(11, y, y >= 21 ? "z" : null); }
  }
  // ---- 팔: 소매·소맷부리·손
  const arm = (x0, dy, near) => {
    for (let y = 17 + dy; y < 23 + dy; y++) for (let x = x0; x < x0 + 2; x++) {
      const cuff = y === 20 + dy, hand = y >= 21 + dy;
      U(x, y, hand ? (near ? "s" : "k") : cuff ? (top === "robe" ? "d" : "W") : near ? (x === x0 ? "C" : "c") : "d");
    }
  };
  if (view === "side") arm(7 + step, 0, true);
  else if (view === "down") { arm(3, -step, true); arm(11, step, false); }
  else { arm(3, step, true); arm(11, -step, false); }
  // ---- 머리
  tmpl(HEAD[view], 0, 0);
  for (const [x, y, ch] of FACE[view]) put(x, y, ch);
  if (L.beard && view !== "up") tmpl(view === "side" ? ["........hhhhhh..", ".......hhhhhhh..", "........hhhhh...", ".........hhh...."] : ["..hh........hh..", "..hhhhhmmhhhhj..", "...hhhhhhhhhj...", "....hhhhhhhj....", ".....jhhhhj....."], view === "side" ? 0 : 0, 11);
  tmpl(HAIR[L.hairStyle || "short"][view], 0, 0);
  // ---- 무늬 (얼굴과 손등): 줄무늬·점박이·비늘
  if (L.marks && view !== "up") {
    const M = view === "side"
      ? { stripes: [[9, 6, "x"], [10, 6, "x"], [12, 7, "x"], [13, 7, "x"], [11, 14, "x"]], spots: [[9, 6, "x"], [12, 8, "x"], [7, 12, "x"], [11, 13, "x"]], scales: [[8, 12, "x"], [9, 13, "X"], [10, 12, "x"], [7, 13, "X"], [6, 12, "x"]] }
      : { stripes: [[2, 10, "x"], [3, 10, "x"], [12, 10, "x"], [13, 10, "x"], [7, 6, "x"], [8, 6, "x"], [2, 12, "x"], [13, 12, "x"]], spots: [[3, 7, "x"], [12, 6, "x"], [2, 12, "x"], [13, 13, "x"], [6, 6, "x"]], scales: [[2, 11, "x"], [3, 12, "X"], [2, 13, "x"], [13, 11, "x"], [12, 12, "X"], [13, 13, "x"]] };
    for (const [x, y, ch] of M[L.marks] || []) put(x, y + bob, ch);
  }
  if (L.ears === "fin" && view !== "up") { if (view === "down") tmpl(["S..............k", "sx............xk", "sS............kx", ".x............x."], 0, 8); else tmpl(["....S...........", "....xS..........", "....sx..........", ".....x.........."], 0, 8); }
  if (L.ears === "small" && view !== "up") { if (view === "down") tmpl([".S............k.", ".sS..........kk."], 0, 8); else tmpl([".....S..........", ".....sk.........."], 0, 8); }
  if (L.ears === "long" && view !== "up") { if (view === "down") tmpl(["S..............k", "sS............kk", ".ss..........kk."], 0, 8); else tmpl(["....S...........", "....sS..........", ".....sk........."], 0, 8); }
  if (L.ears === "animal") { tmpl(view === "side" ? ["...hh...........", "..hHhj..........", "..hhhj.........."] : ["..hh.......hh...", ".hHhj.....hHhj..", ".hhhj.....hhhj.."].map((r) => r.slice(0, 16)), 0, 0); }
  const HORN = {
    long: { down: ["................", ".oo..........oo.", ".Ooo........ooO.", "..Oo........oO.."], side: ["..........", "..oo......", "..Ooo.....", "...Oo....."], up: ["................", ".oo..........oo.", ".Ooo........ooO."] },
    short: { down: ["................", "................", "..oo........oo..", "..Oo........oO.."], side: ["..........", "..........", "...oo.....", "...Oo....."], up: ["................", "................", "..oo........oo.."] },
    curl: { down: ["oo............oo", "O.o..........o.O", ".Oo..........oO.", "..Oo........oO.."], side: ["..........", ".ooo......", "O..o......", ".OOo......"], up: ["oo............oo", "O.o..........o.O", ".Oo..........oO."] },
    crown: { down: ["...o...oo...o...", "...O..oOOo..O...", "...OooOooOooO...", "................"], side: ["..........", "....o.o...", "....OoOo..", ".........."], up: ["...o...oo...o...", "...O..oOOo..O...", "...OooOooOooO..."] },
  };
  if (L.horns) { const hs = HORN[L.horns] || HORN.long; tmpl((hs[view] || hs.down).map((r) => r.padEnd(16, ".")), 0, 0); }
  // ---- 모자 (머리 위에 얹는 독립 조각: 방향별 틀 + 자기 색)
  if (L.hat && HATS[L.hat]) {
    const H = HATS[L.hat], P = { ...H.pal, ...(L.hatPal ? { 1: L.hatPal[0], 2: L.hatPal[1], 3: L.hatPal[2] } : {}) };
    const v = H[view] || H.down;
    paint(v.rows, v.x || 0, v.y, P);
  }
  // ---- 손에 든 것 (손 위치에 붙이고, 손가락을 다시 위에 그린다)
  if (L.prop && PROPS[L.prop]) {
    const Pp = PROPS[L.prop], hand = view === "side" ? [7 + step, 21] : view === "down" ? [3, 21 - step] : [3, 21 + step];
    if (view !== "up") {
      paint(Pp.rows, hand[0] - Pp.ax, hand[1] - Pp.ay, Pp.pal);
      U(hand[0], hand[1], "s"); U(hand[0] + 1, hand[1], "s");
    }
  }
  B.outline(INK);
  if (dir === "left") { const F = new Buf(20, 40); F.blit(B, 0, 0, true); return F; }
  return B;
}
function personSheet(L) {
  const out = {};
  for (const d of ["down", "left", "right", "up"]) out[d] = [0, 1, 2, 3].map((f) => personFrame(L, d, f));
  return out;
}

return { HATS, PROPS, RAMPS, personFrame, personSheet };
})();
const M_person32 = (() => {
  const { Buf, INK } = M_art;
/* 32×48 인물 (아트 방향 B). 판은 40×56, 발끝이 (20, 55). 4방향 × 걷기 4프레임.
 * person16과 같은 L(look16)을 받는다: 새 종족·직업은 그림을 따로 그리지 않아도 이 조각 조합으로 그려진다.
 * 좌표는 '인물 좌표'(fx 0~31, fy 0~47)로 쓰고, 판에는 (fx+4, fy+8)로 찍는다. 위 8줄은 모자·뿔 자리.
 * 글자: s/S/k 피부(기본/밝음/그늘) · h/H/j/g 머리(기본/밝음/짙음/윤기) · c/C/d/N/W 윗옷(기본/밝음/그늘/주름/깃) · p/P/q 하의 · b/B/F 신발
 *       e 눈꺼풀(잉크) · i/I/w 눈동자/짙음/반짝임 · r 볼 · m 입 · t 허리띠 · y 쇠붙이(단추·버클) · a/A/z 앞치마 · v/V/u 조끼 · o/O 뿔 · x/X 무늬 */

const lighten = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * f)); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };
const darken = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - f))); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };

// ------------------------------------------------------------ 머리(얼굴) 틀: 14칸 폭(귀 포함), 인물 x 9부터, y 4부터 (머리 12×11 → 약 3.7등신)
const HX = 9, HY = 4;
const HEAD = {
  down: ["....SSssss....", "..sSSsssssss..", ".sSsssssssssk.", ".sssssssssssk.", ".sssssssssssk.", "sssssssssssskk", "sssssssssssskk", ".sssssssssssk.", "..ssssssssskk.", "...sssssskk...", ".....sskk....."],
  // 옆선: 이마(x12) → 코끝 한 칸(x13) → 콧방울 그늘 → 윗입술(x12) → 입(x11) → 턱. 한 칸씩 들어가게 (코가 부리처럼 튀어나오지 않게)
  side: ["....SSsss.....", "..sSSssssss...", ".sSsssssssss..", ".ssssssssssss.", ".ssssssssssss.", ".ssssssssssss.", ".sssssssssssss", ".sssssssssssk.", ".ksssssssssss.", "..ksssssssss..", "....kkkkkk...."],
  up: ["....ssssss....", "..ssssssssss..", ".ssssssssssss.", ".ssssssssssss.", ".ssssssssssss.", "ssssssssssssss", "ssssssssssssss", ".ssssssssssss.", "..ssssssssss..", "...ssssssss...", ".....ssss....."],
};
/* 얼굴: [x, y, 글자] (머리 틀 기준 x, 인물 y). 머리카락 위에 그린다 (눈썹이 앞머리에 가리지 않게) */
const FACE = {
  down: [
    [2, 8, "j"], [3, 8, "j"], [4, 8, "j"], [9, 8, "j"], [10, 8, "j"], [11, 8, "j"],     // 눈썹
    [3, 9, "e"], [4, 9, "e"], [9, 9, "e"], [10, 9, "e"],                                   // 윗눈꺼풀
    [3, 10, "w"], [4, 10, "i"], [9, 10, "w"], [10, 10, "i"],                               // 반짝임·눈동자
    [3, 11, "i"], [4, 11, "I"], [9, 11, "i"], [10, 11, "I"],
    [7, 12, "k"], [6, 13, "m"], [7, 13, "m"],                                               // 코·입
  ],
  side: [[9, 8, "j"], [10, 8, "j"], [9, 9, "e"], [10, 9, "e"], [9, 10, "w"], [10, 10, "i"], [9, 11, "I"], [10, 11, "i"], [10, 13, "m"],
    [4, 9, "k"], [5, 9, "s"], [4, 10, "s"], [5, 10, "k"], [4, 11, "k"]],
  up: [],
};
const BLUSH = { down: [[2, 12], [11, 12]], side: [[10, 12]], up: [] };

// ------------------------------------------------------------ 머리 모양: 방향별 틀 (머리 틀과 같은 x, y 2부터)
const CROWN = ["....hhhhhh....", "..hhHHhhhhhh..", ".hHHgHhhhhhhj.", "hHgHHhhhhhhhjj", "hHgHhhhhhhhhjj", "hHHhhhhhhhhhjj"];
const CROWN_S = ["....hhhhhh....", "..hhHHhhhhhh..", ".hHHgHhhhhhhh.", "hHgHHhhhhhhhhh", "hHgHhhhhhhhhhh", "hHHhhhhhhhhhh."];
const BACK = ["hhHhhhjhhhhhjj", "hhhhhjhhhhjhjj", "hhhhjhhhhjhhjj", "hhhhhhhhhhhhjj", ".hhhhhhhhhhhj.", "..jhhhhhhhjj..", "...jjhhhhjj..."];
const SIDE_BACK = ["hhhhhhjhhhh...", "hhhh..........", "hhhj..........", "hhj...........", ".j............"];
const HAIR = {
  short: {
    down: [...CROWN, "hhHhhhjhhhhhjj", "hh.h......h.jj", "h............j"],
    side: [...CROWN_S, ...SIDE_BACK],
    up: [...CROWN, ...BACK],
  },
  bob: {
    down: [...CROWN, "hhHhhhhhhhhhjj", "hhhhhhhhhhhhjj", "hh..........jj", "hh..........jj", "hh..........jj", "hj..........jj", "jj..........jj"],
    side: [...CROWN_S, "hhhhhhhhhhhh..", "hhhhh.........", "hhhhj.........", "hhhhj.........", "hhhj..........", "jjj..........."],
    up: [...CROWN, ...BACK.slice(0, 4), "hhhhhhhhhhhhjj", "hhhhhhhhhhhhjj", "jjjjjjjjjjjjjj"],
  },
  long: {
    down: [...CROWN, "hhHhhhjhhhhhjj", "hhh.hh...hh.jj", "hh..........jj", "hh..........jj", "hh..........jj", "hh..........jj", "hh..........jj", "hj..........jj",
      "hh..........jj", "hj..........jj", "hh..........hj", "hj..........jj", "jj..........jj", "j............j"],
    side: [...CROWN_S, "hhhhhhjhhhh...", "hhhhh.........", "hhhhhj........", "hhhhhj........", "hhhhhh........", "hhHhhj........", "hhhhhj........", "hhhhhj........",
      "hhHhj.........", "hhhhj.........", "hhhj..........", "jhhj..........", "jhj...........", "jj............"],
    up: [...CROWN, "hhHhhhjhhhhhjj", "hhhhhjhhhhjhjj", "hhhhjhhhhjhhjj", "hHhhhhhhhhhhjj", "hhhhhhHhhhhhjj", "hhhjhhhhhjhhjj", "hhjhhhhhjhhhjj",
      "hhhhhHhhhhhhjj", "hHhhhhhhHhhhjj", "hhhhjhhhhhjhjj", "jhhhhhhhhhhhjj", "jhhhhhhhhhhjj.", "jjhhhhhhhhhjj.", ".jjjhhhhhjjj.."],
  },
  spiky: {
    down: ["..h..h..h..h..", "..hh.hhhhhh...", ".hHHgHhhhhhhj.", "hHgHHhhhhhhhjj", "hHgHhhhhhhhhjj", "hHHhhjhhjhhhjj", "hhhh.hh.hh.hjj", "hh..........jj", "h............j"],
    side: ["..h..h..h..h..", "..hh.hhhhhh...", ".hHHgHhhhhhhh.", "hHgHHhhhhhhhhh", "hHgHhhhhhhhhhh", "hHHhhhjhhjhh..", ...SIDE_BACK],
    up: ["..h..h..h..h..", "..hh.hhhhhh...", ".hHHgHhhhhhhj.", "hHgHHhhhhhhhjj", "hHgHhhhhhhhhjj", "hHHhhhhhhhhhjj", ...BACK],
  },
  curly: {
    down: ["...hh.hh.hh...", ".hhHhhHhhhhh..", "hHHgHhhHhhhhj.", "hHgHhhHhhhhhjj", "hHHhhhhhhjhhjj", "hhHhhhhhhhhhjj", "hhhhHhhhHhhhjj", "hhhh.hh..hh.jj", "hhh.........jj", "hh..........j."],
    side: ["...hh.hh.hh...", ".hhHhhHhhhhh..", "hHHgHhhHhhhhh.", "hHgHhhHhhhhhhh", "hHHhhhhhhhhhhh", "hhHhhhhhhhhhh.", "hhhhhhjhhhh...", "hhhhh.........", "hhhhj.........", "hhhj..........", "jhj...........", ".j............"],
    up: ["...hh.hh.hh...", ".hhHhhHhhhhh..", "hHHgHhhHhhhhj.", "hHgHhhHhhhhhjj", "hHHhhhhhhjhhjj", "hhHhhhhhhhhhjj", "hhhhHhhhHhhhjj", "hHhhhhHhhhHhjj", "hhhhhhhhhhhhjj", ".hhhhHhhhhhhj.", "..jhhhhhhhjj..", "...jjhhhhjj..."],
  },
};
HAIR.bun = { ...HAIR.short, extra: { down: [".....jhhj.....", "....hHghhj....", "....hHhhhj....", ".....jjjj....."], side: ["hhh...........", "Hghj..........", "Hhhj..........", "jjj..........."], up: [".....jhhj.....", "....hHghhj....", "....hHhhhj....", ".....jjjj....."], y: { down: -1, side: 2, up: -1 } } };
HAIR.pony = { ...HAIR.short, extra: { down: [], side: ["hj..", "hhj.", "hhj.", "hhj.", ".hhj", ".hhj", "..hj", "..hj", "..j."], up: [".....hhhh.....", ".....hHhj.....", ".....hhhj.....", "......hhj.....", "......hhj.....", "......hj......", "......j......."], y: { down: 0, side: 9, up: 15 } } };

// ------------------------------------------------------------ 모자: 방향별 틀, 자기 색(1 짙음 · 2 기본 · 3 밝음 · 4·5 덧색 · 6 반짝임). x는 인물 x, y는 인물 y
const HATS32 = {
  straw: { pal: { 1: "#8a6a30", 2: "#c8a050", 3: "#e4c478", 4: "#a24a2e", 5: "#c8664a" },
    down: { x: 3, y: 0, rows: ["..........1222221...........", "........122332222221........", ".......12233322222221.......", ".......12222222222221.......", ".......44444444444444.......", ".1122222222222222222222222211", "1122333333222222222222222211", ".11111111111111111111111111."] },
    side: { x: 3, y: 0, rows: ["............1222221.........", "..........122332222221......", ".........12233322222221.....", ".........12222222222221.....", ".........44444444444444.....", "..112222222222222222222222211", ".11223333332222222222222221.", "..111111111111111111111111.."] },
    up: { x: 3, y: 0, rows: ["..........1222221...........", "........122222222221........", ".......12222222222221.......", ".......12222222222221.......", ".......44444444444444.......", ".1122222222222222222222222211", "1122222222222222222222222211", ".11111111111111111111111111."] } },
  chef: { pal: { 1: "#b8b4aa", 2: "#e8e6e0", 3: "#ffffff", 4: "#c8c2b4" },
    down: { x: 8, y: -7, rows: ["....233322......", "..2333322222....", ".233332222222...", "23333322222221..", "23332222222221..", ".2332222222221..", "..22222222221...", "..42222222221...", "..42222222221...", "..42222222221...", ".1444444444441..", ".1222222222221..", ".1111111111111.."] },
    side: { x: 8, y: -7, rows: ["....233322......", "..2333322222....", ".233332222222...", "23333322222221..", "23332222222221..", ".2332222222221..", "..22222222221...", "..42222222221...", "..42222222221...", "..42222222221...", ".1444444444441..", ".1222222222221..", ".1111111111111.."] },
    up: { x: 8, y: -7, rows: ["....222222......", "..2222222222....", ".222222222222...", "22222222222221..", "22222222222221..", ".2222222222221..", "..22222222221...", "..22222222221...", "..22222222221...", "..22222222221...", ".1444444444441..", ".1222222222221..", ".1111111111111.."] } },
  wizard: { pal: { 1: "#2a2440", 2: "#46407a", 3: "#6a62a8", 4: "#d6b45a", 5: "#f0dc8a" },
    down: { x: 4, y: -7, rows: [".................12.....", "................122.....", "...............1222.....", "..............13221.....", ".............132221.....", "............1322221.....", "...........13322221.....", "..........133222221.....", ".........1332222221.....", "........13322222221.....", ".......1332222222221....", ".......4455544444444....", "..1122333322222222222211", ".112233332222222222222211", "..11111111111111111111..", "........................"] },
    side: { x: 4, y: -7, rows: ["....................12..", "...................122..", "..................1222..", ".................13221..", "................132221..", "...............1322221..", "..............13322221..", ".............133222221..", "............1332222221..", "...........13322222221..", "..........133222222221..", "..........445554444444..", ".....1122333322222222222211", "....112233332222222222222211", ".....11111111111111111111..."] },
    up: { x: 4, y: -7, rows: [".................12.....", "................122.....", "...............1222.....", "..............12221.....", ".............122221.....", "............1222221.....", "...........12222221.....", "..........122222221.....", ".........1222222221.....", "........12222222221.....", ".......1222222222221....", ".......4444444444444....", "..1122222222222222222211", ".112222222222222222222211", "..11111111111111111111..", "........................"] } },
  helmet: { pal: { 1: "#3a3c48", 2: "#7a7e8c", 3: "#b4b8c2", 4: "#5a5e6a", 5: "#e0e2e6" },
    down: { x: 7, y: 1, rows: [".....222222.......", "...2333222222.....", "..235332222222....", ".2353222222222....", ".2332222222222....", "122222222222221...", "144444444444441...", "12..1.2222.1.221..", "12....1221....21..", "12....1221....21..", ".1.....11.....1..."] },
    side: { x: 7, y: 1, rows: [".....222222.......", "...2333222222.....", "..235332222222....", ".2353222222222....", ".2332222222222....", "1222222222222221..", "1444444444444441..", "122222.......21...", "122221............", "12221.............", ".111.............."] },
    up: { x: 7, y: 1, rows: [".....222222.......", "...2222222222.....", "..222222222222....", ".2222222222222....", ".2222222222222....", "122222222222221...", "144444444444441...", "122222222222221...", "122222222222221...", "122222222222221...", ".1111111111111...."] } },
  hood: { pal: { 1: "#3a2a22", 2: "#6a5040", 3: "#8e705a" },
    down: { x: 6, y: 1, rows: [".....22222222.......", "...223333222222.....", "..2333322222222221..", ".233322222222222221.", ".2332222222222222221", "2332............221.", "2322............221.", "2322............221.",
      "2322............221.", "2322............221.", "2322............221.", "2322............221.", "23222..........2221.", "222222........22221.", ".2222222222222222221", "22222222222222222221", "12222222222222222221", ".111111111111111111."] },
    side: { x: 6, y: 1, rows: [".....22222222.......", "...223333222222.....", "..2333322222222.....", ".233322222222222....", ".23322222222222.....", "2332222222..........", "2322222222..........", "2322222222..........",
      "2222222222..........", "2222222222..........", "222222222...........", "222222222...........", "222222222...........", "22222222............", ".2222222222.........", "22222222222222......", "12222222222222......", ".111111111111......."] },
    up: { x: 6, y: 1, rows: [".....22222222.......", "...222222222222.....", "..2222222222222221..", ".222222222222222221.", ".2222222222222222221", "22222222222222222221", "22222222222222222221", "22222222222222222221",
      "22222222222222222221", "22222222222222222221", "22222222222222222221", "22222222222222222221", "22222222222222222221", "22222222222222222221", ".2222222222222222221", "22222222222222222221", "12222222222222222221", ".111111111111111111."] } },
  beanie: { pal: { 1: "#2e4a4a", 2: "#4a7470", 3: "#6e9a92", 4: "#d8d0b8", 5: "#efe8d4" },
    down: { x: 8, y: -1, rows: ["......54......", ".....5444.....", "...22333222...", "..2333222222..", ".233322222221.", ".232222222221.", "45454545454545", "44444444444444"] },
    side: { x: 8, y: -1, rows: ["....54........", "...5444.......", "..22333222....", ".2333222222...", "2333222222221.", "2322222222221.", "45454545454545", "44444444444444"] },
    up: { x: 8, y: -1, rows: ["......54......", ".....5444.....", "...22222222...", "..2222222222..", ".222222222221.", ".222222222221.", "45454545454545", "44444444444444"] } },
  cap: { pal: { 1: "#2a3a5a", 2: "#3d5a8a", 3: "#5a7aaa", 4: "#e2b84a" },
    down: { x: 8, y: 1, rows: [".....4..........", "...2233222......", "..233322222.....", ".23332222222....", ".233222222221...", "1222222222221...", "1111111111111...", ".11111111111111."] },
    side: { x: 8, y: 1, rows: [".....4..........", "...2233222......", "..233322222.....", ".23332222222....", ".233222222221...", "122222222222111.", "111111111111111.", "............11.."] },
    up: { x: 8, y: 1, rows: [".....4..........", "...2222222......", "..22222222222...", ".222222222222...", ".222222222221...", "1222222222221...", "1111111111111...", "................"] } },
  bandana: { pal: { 1: "#5a2a2a", 2: "#8a4038", 3: "#b05a48", 4: "#e8d8b0" },
    down: { x: 8, y: 2, rows: ["....222222......", "..2232422222....", ".223322224222...", ".2342222222242..", "1222222222222221", "1111111111111111"] },
    side: { x: 7, y: 2, rows: ["....222222.......", "..2232422222.....", ".223322224222....", ".2342222222242....", "12222222222222221.", "11111111111111111.", "12.......", "122......", ".12......"] },
    up: { x: 8, y: 2, rows: ["....222222......", "..2222222222....", ".222222222222...", ".2222222222222..", "1222222222222221", "1111111111111111", "......1221......", ".....122.21.....", ".....12...1....."] } },
  crown: { pal: { 1: "#3e6a3a", 2: "#5e8a4a", 4: "#e8a0b0", 5: "#f0d878", 6: "#fff4d8" },
    down: { x: 8, y: 4, rows: ["..4.5..6..4.5...", ".45456546454545.", "1212121212121212"] },
    side: { x: 8, y: 4, rows: ["..4.5..6..4.....", ".454565464545...", "1212121212121..."] },
    up: { x: 8, y: 4, rows: ["..4.5..6..4.5...", ".45456546454545.", "1212121212121212"] } },
  circlet: { pal: { 1: "#8a6a20", 2: "#d6b45a", 3: "#f0dc8a", 4: "#b04040", 5: "#e07070" },
    down: { x: 8, y: 6, rows: ["......45........", "2332223322223322", "1111111111111111"] },
    side: { x: 8, y: 6, rows: ["................", "233222332222332.", "111111111111111."] },
    up: { x: 8, y: 6, rows: ["................", "2222222222222222", "1111111111111111"] } },
  ribbon: { pal: { 4: "#c0485a", 5: "#e47886", 1: "#8a2a3a" },
    down: { x: 17, y: 1, rows: ["45..54", "455554", "414414", ".1..1."] },
    side: { x: 9, y: 1, rows: ["45..54", "455554", "414414", ".1..1."] },
    up: { x: 9, y: 1, rows: ["45..54", "455554", "414414", ".1..1."] } },
};

// ------------------------------------------------------------ 손에 든 것: ax·ay는 쥔 자리 (손 위치에 맞춘다)
/* 생성 그림보다 코드 그림을 먼저 쓰는 들 것(사용자 점검: 몸 옆에 갈색 상자): 생성 책은 거의 검은 갈색 덩이였고, 등불 · 물약 · 마법봉 · 들통은 쥔 손 덩이가 그림에 남았다(cleanProp은 긴 연장만 손을 지운다) */
const CODE_PROP = new Set(["book", "lantern", "potion", "wand", "bucket"]);   /* 생성 등불 · 물약 · 마법봉 · 들통은 쥔 손 덩이가 그림에 남아 있었다 */
const PROPS32 = {
  hammer: { ax: 3, ay: 9, pal: { 1: "#3a3c44", 2: "#7a7e88", 3: "#b4b8c0", 4: "#6a4630", 5: "#a07448" }, rows: ["1222221", "1233321", "1222221", "1111111", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...44.."] },
  staff: { ax: 1, ay: 25, back: true, pal: { 1: "#2a4a6a", 4: "#5a3c28", 5: "#5a9ad0", 6: "#c8ecff", 7: "#8a6440" }, rows: [".55.", "5665", "5615", ".55.", ".77.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".47.", ".44."] },
  sword: { ax: 2, ay: 17, back: true, pal: { 1: "#4a3a22", 2: "#8a909c", 3: "#e4e8ee", 4: "#c49a3a", 5: "#7a2a2a" }, rows: ["..3..", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", ".332.", "44444", "..1..", "..1..", "..1..", ".555."] },
  basket: { ax: 4, ay: 0, pal: { 1: "#5a3a22", 2: "#9a7040", 3: "#c49a5a", 4: "#d04a4a", 5: "#e8c070", 6: "#6a9a4a" }, rows: ["..1111..", ".1....1.", "1..45..1", "26445662", "23232323", "32323232", "23232323", ".222222."] },
  book: { ax: 2, ay: 2, pal: { 1: "#3a2030", 2: "#8a3a4a", 3: "#efe4c8", 4: "#d6b45a" }, rows: ["2222222", "2422332", "2223332", "2423332", "2223332", "2222222", "1111111"] },
  lantern: { ax: 3, ay: 0, pal: { 1: "#2e2a30", 2: "#5a5560", 3: "#c49a3a", 4: "#ffe08a", 5: "#fff4c8" }, rows: ["..121..", ".2...2.", "..111..", ".13331.", "1344431", "1345431", "1344431", "1344431", ".13331.", "1111111", ".11111."] },
  potion: { ax: 2, ay: 2, pal: { 1: "#3a2a30", 2: "#a8d8d0", 3: "#8a2a5a", 4: "#c0507e", 5: "#a07448", 6: "#f0f8f4" }, rows: ["..5..", ".151.", ".121.", "12621", "14441", "13441", "13331", ".111."] },
  wand: { ax: 1, ay: 8, pal: { 1: "#3a2418", 2: "#7a5030", 3: "#e8f6ff", 4: "#6aaad8" }, rows: [".3.", "343", ".4.", ".2.", ".21", ".21", ".21", ".21", ".21", ".21", ".21", ".11"] },
  bucket: { ax: 3, ay: 0, pal: { 1: "#3a2a22", 2: "#6a4630", 3: "#a07448", 4: "#7a7e88", 5: "#b4b8c0" }, rows: ["..111..", ".1...1.", "1544451", "1332331", "1332331", "1544451", "1332331", ".11111."] },
  hoe: { ax: 1, ay: 14, back: true, pal: { 1: "#3a3c44", 2: "#7a7e88", 3: "#b4b8c0", 4: "#6a4630", 5: "#a07448" }, rows: ["1222...", "13321..", "12221..", ".1.54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...54..", "...44.."] },
};

// ------------------------------------------------------------ 뿔·귀·꼬리 (머리 틀 기준 x, 인물 y)
const HORN = {
  long: { down: ["oo..........oo", "Oo..........oO", ".Oo........oO.", "..Oo......oO.."], side: ["...oo.........", "..oOo.........", ".oOo..........", "Oo............"], y: 0 },
  short: { down: ["..oo......oo..", "..Oo......oO.."], side: ["....oo........", "...oO........."], y: 2 },
  curl: { down: [".oo........oo.", "o..o......o..o", "O.oo......oo.O", ".OO........OO."], side: ["..ooo.........", ".o..o.........", ".O.oo.........", "..OO.........."], y: 0 },
  crown: { down: ["..o..o..o..o..", "..O.oOooOo.O..", "..OoOOooOOoO.."], side: ["....o.o.......", "....OoOo......", "....OOOO......"], y: 0 },
};
const EARS = {
  long: { down: ["S..............k", "sS............kk", ".ss..........kk.", "..s..........k.."], side: ["..S...........", "..sS..........", "...sk.........", "....k........."], x: { down: -1, side: 0 }, y: 7 },
  small: { down: ["S............k", "sS..........kk"], side: ["...S..........", "...sk........."], x: { down: 0, side: 0 }, y: 9 },
  fin: { down: ["S..............k", "sx............xk", "sS............kx", ".x............x."], side: ["..S...........", "..xS..........", "..sx..........", "...x.........."], x: { down: -1, side: 0 }, y: 8 },
  animal: { down: [".hh........hh.", "hHhj......hHhj", "hhhj......hhhj"], side: ["..hh..........", ".hHhj.........", ".hhhj........."], up: [".hh........hh.", "hhhj......hhhj", "hhhj......hhhj"], x: { down: 0, side: 0, up: 0 }, y: 0 },
};
// 수인: 동물 종류마다 귀(정면 왼쪽 귀 그림, 오른쪽은 좌우 뒤집기)와 꼬리(곡선). h 털 · H 밝은 털 · j 짙은 털 · p 귀 안쪽 · t 귀 끝(여우)
// 귀: rows(위→아래), x0(정면 왼쪽 귀 왼쪽 끝), bot(아래 끝 줄), side: 옆모습에서 x0·bot, flop: 머리 옆으로 늘어지는 귀
const BEAST = {
  cat: { ear: ["h.....", "hh....", "hph...", "hpph..", "hpphh.", "jhhhhh"], x0: 11, bot: 11, side: [13, 11],
         tail: { len: 17, r: [1.2, 1.1, 0.9], dir: [-1, 0.35], k: -0.13, tip: null } },
  fox: { ear: ["t......", "tt.....", "tht....", "hph....", "hpph...", "hppph..", "hpppHh.", "jhhhhhh"], x0: 10, bot: 11, side: [12, 11],
         tail: { len: 15, r: [1.6, 3.3, 1.4], dir: [-1, 0.55], k: -0.06, tip: 0.28 } },
  wolf: { ear: ["h.....", "hh....", "hHh...", "hph...", "hpph..", "hpphh.", "jhhhhh"], x0: 11, bot: 11, side: [13, 11],
          tail: { len: 13, r: [1.4, 2.5, 1.2], dir: [-1, 0.95], k: 0.0, tip: null } },
  dog: { ear: [".jj.", "jhhj", "jhhj", "jhjj", "jhjj", "jjjj", "jjj.", ".jj."], x0: 8, bot: 19, flop: true, dark: true, side: [10, 20],
         sideEar: [".kkk.", "kjhjk", "kjhjk", "kjhjk", "kjjhk", "kjjhk", "kjjjk", ".kjjk", "..kk."],   // 옆모습: 머리 안쪽에 겹쳐 머리색에 묻혀서 테두리를 두르고 뒤통수에서 늘어뜨린다
         tail: { len: 11, r: [1.3, 1.7, 1.0], dir: [-1, -0.25], k: -0.16, tip: null } },
  rabbit: { ear: [".hh.", "hHhh", "hHph", "hHph", "hHph", "hHph", "hpph", "hpph", "hpph", "jhhh", ".jh."], x0: 13, bot: 10, side: [14, 10],
            tail: { puff: 2.4 } },
  bear: { ear: [".hhh.", "hHpph", "hpppj", "hpppj", "jhhhj"], x0: 10, bot: 11, side: [13, 11], tail: { puff: 1.6 } },
};
const TAIL = {
  thin: { rows: ["....hh", "...hhj", "..hhj.", ".hhj..", "hhj...", "hj...."], y: 26 },
  fluffy: { rows: ["..HHh.", ".HHhhh", "HHhhhj", "hhhhhj", ".hhhj.", ".hhj..", "hhj..."], y: 24 },
  scale: { rows: ["....sk", "...skk", "..sxk.", ".skk..", "sxk...", "sk....", "k....."], y: 26 },
};


// ------------------------------------------------------------ 새 마네킹(game/mannequin32.js의 MQ32) 위에 겹쳐 그리기
// 마네킹은 Gemini로 그려 키 47칸으로 줄인 것. 눈은 줄이면 뭉개져서 칸 단위로 코드가 찍는다.
// 정면 3×4(왼쪽 눈, 오른쪽 눈은 좌우 뒤집기), 옆 2×4(오른쪽이 얼굴 앞). K 윤곽 · W 흰자 · I 눈동자 · i 눈동자 짙음 · H 반짝임 · P 동공
const EYES32 = {
  round: [["KKK", "WHI", "WPI", ".ii"], ["KK", "WI", "WP", ".i"]],
  doll: [["KKK", "KHI", "WPI", "Kii"], ["KK", "KI", "WP", "Ki"]],
  calm: [["...", "KKK", "WPI", ".ii"], ["..", "KK", "WP", ".i"]],
  sharp: [["K..", "KKK", "WHI", ".Pi"], ["K.", "KK", "WI", ".P"]],
  gentle: [[".KK", "WHI", "WPI", "Kii"], ["KK", "WI", "WP", "Ki"]],
  dot: [["...", ".I.", ".P.", "..."], ["..", ".I", ".P", ".."]],
  wide: [["KKK", "WHI", "WPI", "Wii"], ["KK", "WI", "WP", "Wi"]],
  smile: [["...", ".K.", "K.K", "..."], ["..", ".K", "K.", ".."]],
  squint: [["...", "...", "KKK", "..."], ["..", "..", "KK", ".."]],
  slit: [["KKK", "WPI", "WPI", ".P."], ["KK", "WP", "IP", ".P"]],
};
/* 눈썹: [정면 왼쪽 눈 기준 (dx, dy)들, 옆 눈 기준 (dx, dy)들] */
const BROWS32 = {
  none: [[], []],
  flat: [[[0, -2], [1, -2], [2, -2]], [[-1, -2], [0, -2], [1, -2]]],
  thin: [[[1, -2], [2, -2]], [[0, -2], [1, -2]]],
  stern: [[[0, -2], [1, -2], [2, -1]], [[-1, -2], [0, -2], [1, -1]]],
  worry: [[[0, -1], [1, -2], [2, -2]], [[-1, -1], [0, -2], [1, -2]]],
  thick: [[[0, -2], [1, -2], [2, -2], [1, -3], [2, -3]], [[-1, -2], [0, -2], [1, -2], [0, -3], [1, -3]]],
};
const EYE_Y = 16, EYE_FX = [15, 22], EYE_SX = 23;
const SYM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/* 옷 도안 (docs/TAILOR.md 5): 조각의 칠하는 칸(밝기 0~3)이 가장 많이 이어진 줄 묶음을 판으로 삼고, 칸의 자리(가로 · 세로 비율)로 도안(앞 f · 뒤 b)의 색을 집는다.
 * 도안 칸 글자: '.' 흰 천, 그 밖은 D.cols의 36진 번호. 밝기 단계는 0 어둠 → 3 밝음 */
function partBand(pt) {
  if (pt._bb !== undefined) return pt._bb;
  const R = pt.rows, n = (r) => (r.match(/[0-3]/g) || []).length; let best = null, cur = null;
  R.forEach((r, y) => { const k = n(r); if (k) { if (!cur) cur = { y0: y, y1: y, s: 0 }; cur.y1 = y; cur.s += k; } else if (cur) { if (!best || cur.s > best.s) best = cur; cur = null; } });
  if (cur && (!best || cur.s > best.s)) best = cur;
  if (!best) return (pt._bb = null);
  let x0 = 99, x1 = -1; for (let y = best.y0; y <= best.y1; y++) for (let x = 0; x < R[y].length; x++) { const c = R[y][x]; if (c >= "0" && c <= "3") { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
  return (pt._bb = [x0, best.y0, x1 - x0 + 1, best.y1 - best.y0 + 1]);
}
const DESIGN_TONE = [-0.42, -0.2, 0, 0.14], DESIGN_WHITE = "#f4f0e6";
function designColor(D, pt, side) {
  const bb = partBand(pt), g = D[side] || D.f, gw = D[side + "w"] || D.fw, gh = D[side + "h"] || D.fh;
  if (!bb || !g || !gw || !gh) return null;
  const memo = {};
  return (x, y, t) => {
    const u = Math.max(0, Math.min(1, bb[2] > 1 ? (x - bb[0]) / (bb[2] - 1) : 0)), v = Math.max(0, Math.min(1, bb[3] > 1 ? (y - bb[1]) / (bb[3] - 1) : 0));
    const ch = g[Math.round(v * (gh - 1)) * gw + Math.round(u * (gw - 1))] || ".", base = ch === "." ? DESIGN_WHITE : (D.cols && D.cols[parseInt(ch, 36)]) || DESIGN_WHITE, k = base + t;
    if (memo[k]) return memo[k];
    const f = DESIGN_TONE[t] || 0; return (memo[k] = f < 0 ? darken(base, -f) : f > 0 ? lighten(base, f) : base);
  };
}
// ---- Method B: Organic C-Curve Spine + Tapered Cloth-Fold UV Base Engine (28 side-view action/life poses)
const RIG_UV_POSES = {
  ham0:    { hip_dx: 1.0,  spine_low: -7, spine_up: -16, head: -3, hipR: 14, knR: 16, hipL: -18, knL: 16, shR: -128, elR: 40, shL: -105, elL: 32, squash: 0.96, hem_lag: -1.2 },
  ham2:    { hip_dx: -0.4, spine_low: 6,  spine_up: 16,  head: 0,  hipR: 26, knR: 26, hipL: -24, knL: 14, shR: 122,  elR: 12, shL: 108,  elL: 14, squash: 0.96, hem_lag: 1.4 },
  ham1:    { hip_dx: -2.0, spine_low: 16, spine_up: 34,  head: 3,  hipR: 38, knR: 48, hipL: -28, knL: 22, shR: 64,   elR: 12, shL: 50,   elL: 18, squash: 1.07, hem_lag: 1.4 },
  till0:   { hip_dx: 0.8,  spine_low: -6, spine_up: -14, head: -2, hipR: 12, knR: 14, hipL: -16, knL: 14, shR: -122, elR: 36, shL: -102, elL: 28, squash: 0.97, hem_lag: -0.8 },
  till2:   { hip_dx: -0.6, spine_low: 8,  spine_up: 18,  head: 1,  hipR: 24, knR: 26, hipL: -20, knL: 14, shR: 88,   elR: 14, shL: 78,   elL: 16, squash: 0.98, hem_lag: 1.2 },
  till1:   { hip_dx: -2.2, spine_low: 18, spine_up: 34,  head: 3,  hipR: 34, knR: 44, hipL: -24, knL: 22, shR: 38,   elR: 18, shL: 30,   elL: 22, squash: 1.06, hem_lag: 1.4 },
  atk0:    { hip_dx: 0.8,  spine_low: -6, spine_up: -12, head: -2, hipR: 10, knR: 14, hipL: -14, knL: 14, shR: -115, elR: 45, shL: -40,  elL: 30, squash: 0.97, hem_lag: -1.0 },
  atk2:    { hip_dx: 1.6,  spine_low: 14, spine_up: 26,  head: 1,  hipR: 36, knR: 38, hipL: -28, knL: 16, shR: 92,   elR: 10, shL: -24,  elL: 26, squash: 1.05, hem_lag: 1.4 },
  atk1:    { hip_dx: 0.8,  spine_low: 8,  spine_up: 14,  head: 0,  hipR: 24, knR: 26, hipL: -18, knL: 14, shR: 52,   elR: 16, shL: -12,  elL: 24, squash: 1.01, hem_lag: 0.8 },
  cast0:   { hip_dx: -0.4, spine_low: -4, spine_up: -8,  head: -2, hipR: 8,  knR: 12, hipL: -8,  knL: 12, shR: 65,   elR: 55, shL: 55,   elL: 50, squash: 1.0,  hem_lag: 0.0 },
  cast2:   { hip_dx: 0.4,  spine_low: -4, spine_up: -10, head: -3, hipR: 12, knR: 14, hipL: -10, knL: 14, shR: 108,  elR: 22, shL: 92,   elL: 24, squash: 0.97, hem_lag: -0.6 },
  cast1:   { hip_dx: 0.8,  spine_low: 10, spine_up: 18,  head: 0,  hipR: 22, knR: 24, hipL: -18, knL: 14, shR: 85,   elR: 10, shL: 72,   elL: 14, squash: 1.02, hem_lag: 1.2 },
  crouch0: { hip_dx: -2.6, spine_low: 16, spine_up: 32,  head: 2,  hipR: 62, knR: 98, hipL: 46,  knL: 86, shR: 46,   elR: 8,  shL: 34,   elL: 14, squash: 1.05, hem_lag: 1.2 },
  crouch1: { hip_dx: -2.0, spine_low: 15, spine_up: 28,  head: 0,  hipR: 48, knR: 80, hipL: 34,  knL: 68, shR: 22,   elR: 26, shL: 16,   elL: 24, squash: 1.03, hem_lag: 0.8 },
  wave0:   { hip_dx: 0.0,  spine_low: 2,  spine_up: 3,   head: 0,  hipR: 4,  knR: 6,  hipL: -4,  knL: 6,  shR: 62,   elR: 22, shL: -6,   elL: 12, squash: 1.0,  hem_lag: 0.0 },
  wave1:   { hip_dx: 0.2,  spine_low: 3,  spine_up: 5,   head: -2, hipR: 6,  knR: 8,  hipL: -4,  knL: 8,  shR: 74,   elR: 50, shL: -8,   elL: 14, squash: 1.0,  hem_lag: 0.0 },
  pray0:   { hip_dx: -0.4, spine_low: 4,  spine_up: 8,   head: 3,  hipR: 4,  knR: 8,  hipL: -4,  knL: 8,  shR: 42,   elR: 62, shL: 38,   elL: 60, squash: 1.0,  hem_lag: 0.0 },
  pray1:   { hip_dx: -0.6, spine_low: 6,  spine_up: 12,  head: 4,  hipR: 6,  knR: 10, hipL: -4,  knL: 10, shR: 46,   elR: 68, shL: 42,   elL: 66, squash: 1.01, hem_lag: 0.0 },
  read0:   { hip_dx: -0.2, spine_low: 4,  spine_up: 9,   head: 5,  hipR: 4,  knR: 6,  hipL: -4,  knL: 6,  shR: 44,   elR: 48, shL: 40,   elL: 46, squash: 1.0,  hem_lag: 0.0 },
  read1:   { hip_dx: -0.3, spine_low: 5,  spine_up: 11,  head: 6,  hipR: 5,  knR: 8,  hipL: -4,  knL: 8,  shR: 48,   elR: 52, shL: 44,   elL: 50, squash: 1.0,  hem_lag: 0.0 },
  read2:   { hip_dx: -0.2, spine_low: 4,  spine_up: 10,  head: 5,  hipR: 4,  knR: 6,  hipL: -4,  knL: 6,  shR: 46,   elR: 50, shL: 42,   elL: 48, squash: 1.0,  hem_lag: 0.0 },
  sweep0:  { hip_dx: -0.8, spine_low: 10, spine_up: 18,  head: 2,  hipR: 16, knR: 20, hipL: -14, knL: 14, shR: 48,   elR: 26, shL: 36,   elL: 24, squash: 1.02, hem_lag: 0.8 },
  sweep2:  { hip_dx: -0.4, spine_low: 8,  spine_up: 14,  head: 2,  hipR: 10, knR: 14, hipL: -8,  knL: 12, shR: 28,   elR: 32, shL: 20,   elL: 28, squash: 1.0,  hem_lag: 0.3 },
  sweep1:  { hip_dx: 0.2,  spine_low: 6,  spine_up: 10,  head: 1,  hipR: -10,knR: 14, hipL: 12,  knL: 16, shR: -16,  elR: 38, shL: 10,   elL: 30, squash: 1.0,  hem_lag: -0.5 },
  stir0:   { hip_dx: -0.4, spine_low: 6,  spine_up: 12,  head: 3,  hipR: 8,  knR: 12, hipL: -6,  knL: 10, shR: 38,   elR: 42, shL: 24,   elL: 34, squash: 1.01, hem_lag: 0.0 },
  stir2:   { hip_dx: -0.2, spine_low: 5,  spine_up: 10,  head: 3,  hipR: 6,  knR: 10, hipL: -4,  knL: 10, shR: 48,   elR: 36, shL: 30,   elL: 30, squash: 1.0,  hem_lag: 0.0 },
  stir1:   { hip_dx: -0.5, spine_low: 7,  spine_up: 14,  head: 4,  hipR: 8,  knR: 12, hipL: -6,  knL: 10, shR: 56,   elR: 28, shL: 34,   elL: 26, squash: 1.01, hem_lag: 0.0 },
  sit0:    { hip_dx: -1.6, spine_low: 3, spine_up: 5, head: 1, hipR: 84, knR: 80, hipL: 74, knL: 78, shR: 40, elR: 30, shL: 32, elL: 30, squash: 1.02, hem_lag: 0.2 },
  sit1:    { hip_dx: -1.6, spine_low: 1, spine_up: 2, head: -2, hipR: 84, knR: 80, hipL: 74, knL: 78, shR: 62, elR: 92, shL: 32, elL: 30, squash: 1.0, hem_lag: 0.2 },
  kneel0:  { hip_dx: -1.0, spine_low: 6, spine_up: 14, head: 4, hipR: 10, knR: 98, hipL: 2, knL: 90, shR: 46, elR: 66, shL: 42, elL: 64, squash: 1.02, hem_lag: 0.4 },
  kneel1:  { hip_dx: -1.0, spine_low: 10, spine_up: 22, head: 6, hipR: 14, knR: 100, hipL: 6, knL: 92, shR: 50, elR: 70, shL: 46, elL: 68, squash: 1.03, hem_lag: 0.6 },
  raise0:  { hip_dx: -0.2, spine_low: 4,  spine_up: 6,   head: 0,  hipR: 6,  knR: 10, hipL: -6,  knL: 10, shR: 52,   elR: 36, shL: 42,   elL: 34, squash: 1.0,  hem_lag: 0.0 },
  raise2:  { hip_dx: 0.4,  spine_low: -3, spine_up: -6,  head: -2, hipR: 10, knR: 12, hipL: -10, knL: 12, shR: 110,  elR: 24, shL: 96,   elL: 24, squash: 0.98, hem_lag: -0.4 },
  raise1:  { hip_dx: 0.6,  spine_low: -6, spine_up: -12, head: -3, hipR: 12, knR: 14, hipL: -12, knL: 14, shR: 148,  elR: 14, shL: 132,  elL: 16, squash: 0.97, hem_lag: -0.6 },
};

// ============================================================ 걸음 8컷(w0~w7) · 달리기 8컷(r0~r7)
/* 서 있는 조각(마네킹 · 옷 · 머리)을 부위로 나눠 컷마다 옮겨 다시 겹친다. 다리와 옆모습 팔만 아래 글자 그림으로 새로 찍는다. 옷 · 머리 · 모자 · 도안은 서 있는 그림 그대로라 사람이 바뀌지 않는다.
 * 걸음: 0 디딤 · 1 눌림 · 2 지나감 · 3 솟음, 4~7은 발을 바꿔 되풀이. 달리기: 0 디딤 · 1 눌림 · 2 밀기 · 3 뜸, 4~7은 발을 바꿔 되풀이.
 * 글자: 4~7 바지(짙음→밝음) · W X Y 신발 · a 안쪽 선 · 0~3 소매 · A~D 살 · g 소맷단. 줄마다 [왼쪽 끝 x, 글자], 빈 줄은 0. 바깥 선은 찍을 때 두른다 */
const EDGE = "#1c1418", TRIM = "#dcac44";
// 옆모습 다리 하나의 여덟 자세 (38줄부터). 디딘 발(0~3)은 컷마다 네다섯 칸씩 고르게 뒤로 간다
const LEG_S = [
  [[16, "556666"], [16, "556666"], [17, "556666"], [17, "556666"], [18, "556666"], [19, "556666"], [20, "56666"], [21, "56666"], [22, "55666"], [23, "56665"], [23, "55666"], [24, "56666"], [24, "55665"], [25, "55aaYXXY"], [27, "XXXXX"], [26, "WXXXW"], [27, "XX"]],
  [[16, "556666"], [17, "556666"], [17, "556666"], [18, "556666"], [19, "56666"], [20, "56666"], [21, "56667"], [21, "56667"], [22, "55666"], [22, "55666"], [22, "55666"], [22, "55666"], [22, "55666"], [22, "55555"], 0, [22, "WYYYYX"], [22, "WWXYYYY"]],
  [[16, "556666"], [16, "556666"], [16, "556666"], [16, "556666"], [17, "56666"], [17, "56666"], [17, "55666"], [17, "55666"], [17, "55666"], [17, "55666"], [17, "55666"], [17, "55666"], [17, "55666"], [17, "55555"], 0, [17, "WYYYYX"], [17, "WWXYYYY"]],
  [[16, "556666"], [16, "556666"], [16, "56666"], [15, "56666"], [15, "56666"], [15, "56666"], [14, "55666"], [14, "55666"], [14, "55666"], [13, "55666"], [13, "55666"], [12, "55666"], [12, "55555"], 0, [12, "WXXXX"], [12, "WWXXYYX"], [14, "WWXYYX"]],
  [[16, "556666"], [15, "556666"], [15, "556666"], [15, "55666"], [14, "55666"], [14, "55666"], [13, "55666"], [13, "55666"], [12, "55666"], [11, "555666"], [11, "55566"], [11, "a5556"], [9, "XXa555"], [9, "XXX"], [10, "XXX"], [11, "WXX"], [12, "XXX"]],
  [[16, "556666"], [16, "556666"], [16, "556666"], [16, "556666"], [16, "556666"], [15, "5566666"], [15, "5566666"], [14, "5556666"], [13, "555666"], [12, "555666"], [11, "55556"], [10, "Xa555"], [9, "XXXa"], [9, "XXXX"], [10, "WXXX"], [12, "WXX"]],
  [[16, "556666"], [16, "5566666"], [17, "556666"], [17, "5566666"], [18, "5566667"], [18, "5556667"], [19, "555667"], [18, "555666"], [17, "555666"], [16, "555666"], [16, "55566"], [15, "5555"], [14, "Xaaa"], [14, "WXXXYX"], [14, "WWXXXYY"]],
  [[16, "556666"], [17, "556666"], [17, "5566666"], [18, "556666"], [19, "556666"], [20, "56666"], [21, "56666"], [21, "56667"], [22, "55666"], [22, "55666"], [23, "5566"], [23, "555a.YX"], [24, "55aaYXX"], [25, "XXXXXY"], [25, "WXXXX"], [26, "WWX"]],
];
// 정면 다리 하나(보는 사람 왼쪽, 40줄부터). 앞으로 나온 발은 화면 아래, 뒤에 남은 발은 위에. 오른쪽 다리는 x를 40에서 뺀다
const LEG_D = [
  [[15, "6665"], [15, "6665"], [15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "66665"], [14, "66665"], [14, "66655"], [14, "55555"], 0, [13, "XYYXXW"], [13, "YYYXXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "66665"], [14, "66655"], [14, "55555"], 0, [13, "XXXXWW"], [13, "YYYXXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "5555"], 0, [14, "XXXW"], [13, "YYYXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6655"], [15, "5555"], 0, [14, "XXXW"], [14, "YYXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6655"], [16, "6555"], [16, "5555"], [16, "5554"], [16, "5544"], 0, [15, "XXXW"], [16, "XWW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6655"], [16, "6555"], [16, "5555"], [16, "5554"], [16, "5544"], 0, [16, "XXW"], [16, "XWW"]],
  [[15, "6665"], [15, "6665"], [15, "6666"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66655"], [15, "5555"], [15, "5544"], 0, [14, "XXXW"], [14, "YXXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "66665"], [14, "66655"], [14, "55555"], 0, [13, "XYYXXW"], [13, "YYYYXW"], [13, "WXXWW"]],
];
// 뒷모습 다리 하나(왼쪽, 40줄부터). 앞으로 간 발은 화면 위로 멀어지고, 뒤에 남은 발은 아래에서 뒤꿈치가 들린다. 오른쪽 다리는 x를 39에서 뺀다
const LEG_U = [
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56655"], [14, "5555"], 0, [14, "XYXW"], [14, "XXXW"], [14, "WXWW"], [14, "WWW"]],
  [[14, "5666"], [14, "5666"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56655"], [14, "55555"], 0, [14, "XYXW"], [14, "XXXW"], [14, "XXXW"], [14, "WWWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5665"], [14, "5555"], 0, [14, "XXXW"], [14, "WWWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "WXXWW"]],
];
// 달리는 다리(옆 · 정면 · 뒤). 줄은 몸에 붙어 함께 오르내린다: 0 디딤 · 1 눌림 · 2 밀기 · 3 뜸 · 4 접음 · 5 무릎 내기 · 6 무릎 높이 · 7 뻗음
const RUN_S = [
  [[16, "556666"], [17, "556666"], [17, "5566666"], [18, "5566666"], [20, "556666"], [21, "556667"], [22, "556667"], [22, "556667"], [23, "55666"], [23, "55666"], [24, "55666"], [24, "55666"], [24, "55555"], 0, [24, "WYYYYX"], [24, "WWXYYYY"]],
  [[16, "556666"], [17, "556666"], [18, "5566666"], [19, "5566667"], [20, "5566667"], [20, "5556667"], [20, "555666"], [19, "555666"], [19, "55566"], [18, "55566"], [18, "55566"], [18, "55555"], 0, [18, "WYYYYX"], [18, "WWXYYYY"]],
  [[16, "556666"], [15, "556666"], [15, "556666"], [15, "55666"], [14, "55666"], [14, "55666"], [13, "55666"], [13, "55666"], [12, "55666"], [11, "555666"], [11, "55566"], [11, "a5556"], [9, "XXa555"], [9, "XXX"], [10, "XXX"], [11, "WXX"], [12, "XXX"]],
  [[16, "556666"], [15, "556666"], [15, "556666"], [14, "556666"], [14, "55666"], [13, "55666"], [11, "5556666"], [8, "555556666"], [6, "a5555566"], [4, "XXa5555"], [4, "XXXa"], [4, "XXX"], [5, "WXX"], [6, "WX"]],
  [[16, "556666"], [16, "556666"], [16, "556666"], [16, "556666"], [16, "556667"], [15, "5566667"], [12, "5555566667"], [9, "a55555555666"], [7, "XXa5555555"], [6, "XXXa"], [6, "XXXX"], [7, "WXX"]],
  [[16, "556666"], [17, "5566666"], [18, "55666666"], [19, "55666667"], [19, "555666667"], [19, "555566667"], [19, "55555666"], [18, "555555"], [17, "55555"], [15, "a5555"], [14, "XXa5"], [13, "XXXXa"], [13, "WXXXX"], [14, "WWXXX"]],
  [[16, "5566666"], [17, "5566666666"], [18, "55666666667"], [19, "55566666667"], [21, "555566667"], [24, "555666"], [24, "55566"], [24, "55566"], [24, "55566"], [24, "55555"], 0, [24, "WXXYYX"], [24, "WWXXXYY"]],
  [[16, "556666"], [17, "5566666"], [18, "5566666"], [20, "5566666"], [21, "5566667"], [23, "556667"], [24, "556667"], [25, "55666"], [26, "55666"], [27, "5566"], [27, "5556.YX"], [28, "55aYXX"], [29, "XXXXY"], [29, "WXXX"], [30, "WX"]],
];
const RUN_D = [
  [[15, "6665"], [15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "66665"], [14, "66665"], [14, "66655"], [14, "55555"], 0, [13, "XYYXXW"], [13, "YYYXXW"]],
  [[15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66655"], [15, "6665"], [15, "6665"], [15, "6655"], [15, "5555"], 0, [14, "XXXW"], [13, "YYYXW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "5555"], [15, "5554"], 0, [14, "XXXW"], [15, "XWW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "5555"], [16, "5554"], [16, "5544"], 0, [16, "XWW"], [16, "WWW"]],
  [[15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6665"], [15, "6655"], [15, "5554"], 0, [15, "WWWW"], [16, "WWW"]],
  [[15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "66655"], [15, "5544"], 0, [15, "XXW"], [15, "XWW"]],
  [[14, "66665"], [14, "67775"], [14, "67775"], [14, "66665"], [14, "55555"], [15, "5554"], [15, "5544"], 0, [14, "XXXW"], [14, "YXXW"], [14, "WWWW"]],
  [[15, "6665"], [15, "6665"], [14, "66665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "67665"], [14, "66665"], [14, "55555"], 0, [13, "XYYXXW"], [13, "YYYYXW"], [13, "WXXWW"]],
];
const RUN_U = [
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "YXXWW"]],
  [[14, "5666"], [14, "5666"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "56655"], [14, "5555"], 0, [14, "XYXW"], [14, "XXXW"], [14, "WXWW"], [14, "WWW"]],
  [[14, "5666"], [14, "5666"], [14, "56665"], [14, "56665"], [14, "56665"], [14, "55555"], 0, [14, "XYXW"], [14, "XYXW"], [14, "XXXW"], [14, "WWWW"]],
  [[14, "56665"], [14, "56665"], [14, "56665"], [14, "55555"], 0, [14, "XYXW"], [14, "XYYW"], [14, "XYXW"], [14, "WXXW"], [14, "WWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [14, "XXXW"], [14, "XXWW"], [14, "WWWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5555"], 0, [14, "WYXW"], [14, "WWWW"]],
  [[14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5666"], [14, "5665"], [14, "5555"], 0, [13, "WYXWW"], [13, "WXXWW"]],
];
// 옆모습 팔(27줄부터): 뒤로 끝 b2 · 뒤로 반 b1 · 늘어뜨림 n · 앞으로 반 f1 · 앞으로 끝 f2. hand: 쥔 자리
const ARM_S = {
  b2: { hand: [10, 38], rows: [[17, "2332"], [16, "123321"], [15, "1233321"], [14, "12333210"], [13, "12333210"], [12, "12332210"], [11, "12332110"], [10, "12322100"], [10, "1222110"], [10, "000010"], [8, "CDD0"], [8, "CDDC"], [8, "BCCC"], [9, "BB"]] },
  b1: { hand: [15, 40], rows: [[17, "2332"], [17, "123321"], [16, "1233210"], [16, "1233210"], [15, "1233210"], [15, "1233210"], [14, "1233210"], [14, "1233210"], [14, "1232210"], [14, "122210"], [13, "000000"], [13, "CDDC"], [13, "CDDC"], [13, "BCCC"], [14, "BB"]] },
  n: { hand: [20, 40], rows: [[18, "2332"], [17, "123321"], [17, "123321"], [17, "0123321"], [17, "0123321"], [17, "0123321"], [17, "0123321"], [18, "0123321"], [18, "0123321"], [18, "0122210"], [18, "000000"], [19, "CDDC"], [19, "CDDC"], [19, "BCCC"], [20, "BB"]] },
  f1: { hand: [25, 39], rows: [[18, "2332"], [17, "123321"], [17, "0123321"], [17, "0123321"], [18, "0123321"], [18, "0123321"], [19, "0123321"], [19, "0123321"], [20, "0123321"], [20, "0012221"], [21, "000110"], [23, "CDDC"], [23, "BDDC"], [23, "BCCC"], [24, "BB"]] },
  f2: { hand: [28, 38], rows: [[18, "2332"], [17, "1233321"], [17, "0123332"], [18, "0123332"], [19, "0123332"], [20, "0123332"], [21, "0123332"], [22, "0123321"], [23, "012321"], [24, "01100"], [25, "00DDC"], [26, "CDDC"], [26, "BCCC"], [27, "BB"]] },
};
// 로브 소매: 넓게 벌어지고 금빛 단
const ARM_R = {
  b2: { hand: [9, 38], rows: [[17, "2332"], [16, "123321"], [15, "1233321"], [14, "12333210"], [13, "123333210"], [12, "123333210"], [11, "1233332210"], [10, "12333322100"], [9, "123333221100"], [8, "g12332211000"], [8, "gg122211000"], [7, "CDgg1110"], [7, "CDDCgg0"], [7, "BCCC"], [8, "BB"]] },
  b1: { hand: [14, 40], rows: [[17, "2332"], [17, "123321"], [16, "1233210"], [16, "1233210"], [15, "12333210"], [14, "123333210"], [13, "1233332210"], [13, "1233332210"], [12, "12333322100"], [12, "12233221100"], [11, "g1222211000"], [11, "gggg110000"], [12, "CDDgggg"], [12, "CDDC"], [13, "BCC"]] },
  n: { hand: [19, 41], rows: [[18, "2332"], [17, "123321"], [17, "0123321"], [17, "0123321"], [17, "0123321"], [17, "0123321"], [16, "01233321"], [16, "01233321"], [16, "01233321"], [16, "011223321"], [16, "001122210"], [16, "ggggggggg"], [18, "CDDC"], [18, "CDDC"], [19, "BCC"]] },
  f1: { hand: [25, 40], rows: [[18, "2332"], [17, "123321"], [17, "0123321"], [17, "0123332"], [17, "01233321"], [17, "011233321"], [17, "0112333321"], [18, "0112333321"], [18, "00112333321"], [19, "0011233321"], [19, "0001122221g"], [20, "00011gggg"], [21, "gggg.DC"], [24, "CDDC"], [24, "BCC"]] },
  f2: { hand: [30, 38], rows: [[18, "2332"], [17, "1233321"], [17, "0123332"], [17, "01233332"], [18, "01233332"], [18, "011233321"], [18, "0011233321"], [19, "001123332g"], [19, "000112332g"], [20, "00011222gD"], [21, "0001122gDDC"], [22, "0001gggCDDC"], [23, "gggg.BCCC"]] },
};
// 달리는 팔: 팔꿈치를 굽혀 앞뒤로 친다
const ARM_Q = {
  b2: { hand: [17, 36], rows: [[17, "2332"], [14, "12333321"], [12, "1233333210"], [11, "1233332100"], [10, "123332100"], [10, "0233210"], [10, "0123320"], [11, "012332"], [12, "0012DDC"], [13, "000CDC"], [16, "BCB"]] },
  b1: { hand: [20, 36], rows: [[17, "2332"], [16, "123321"], [15, "1233321"], [14, "1233321"], [13, "1233210"], [12, "1233210"], [12, "1233321"], [12, "01233332"], [13, "001233DDC"], [14, "00011CCB"], [19, "BB"]] },
  n: { hand: [25, 36], rows: [[18, "2332"], [17, "123321"], [17, "123321"], [16, "0123321"], [16, "0123321"], [16, "0123321"], [16, "0123332"], [16, "01233332"], [17, "0012332DDC"], [19, "00110CCB"], [24, "BB"]] },
  f1: { hand: [27, 32], rows: [[18, "2332"], [17, "123321"], [17, "0123321"], [17, "0123321"], [18, "0123332.DD"], [19, "0123332DDC"], [20, "012332CCB"], [21, "0011100"]] },
  f2: { hand: [29, 30], rows: [[18, "2332"], [17, "1233321....DD"], [17, "0123332...1DDC"], [18, "0123332.22DCC"], [19, "012333321CB"], [20, "012333210"], [21, "0112210"], [22, "00110"]] },
};
/* 로브로 달릴 때: 같은 팔에 벌어진 소맷단을 단다 */
const bell = (a) => { const g = a.rows.map((r) => [...".".repeat(r[0]) + r[1]]), top = [...a.rows.keys()].filter((k) => /[A-D]/.test(a.rows[k][1]))[0]; while (g.length < 14) g.push([]);
  const low = {}; g.forEach((r, k) => r.forEach((c, x) => { if (/[0-3]/.test(c) && k >= top - 1) low[x] = k; }));
  for (const x in low) { const k = low[x]; for (const [q, c] of [[1, "1"], [2, "g"]]) if (!g[k + q][x] || g[k + q][x] === ".") { while (g[k + q].length <= x) g[k + q].push("."); g[k + q][x] = c; } }
  return { hand: a.hand, rows: g.map((r) => { const x = r.findIndex((c) => c !== "."); return x < 0 ? 0 : [x, r.slice(x).join("")]; }) }; };
const ARM_QR = Object.fromEntries(Object.entries(ARM_Q).map(([k, a]) => [k, bell(a)]));
// 정면 · 뒷모습 팔: 서 있는 팔 그림의 줄을 골라 옮긴다. src 그림 줄(29줄부터 차례로) · dx 안쪽으로. 화면 가까이 나온 팔은 길고 안쪽으로, 멀어진 팔은 짧게
const ARM_FB = {
  near2: { src: [29, 30, 31, 32, 33, 34, 35, 35, 36, 37, 38, 39, 40, 41, 42], dx: [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2] },
  near1: { src: [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42], dx: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  mid: { src: [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42], dx: [] },
  far1: { src: [29, 30, 31, 32, 34, 35, 36, 37, 38, 39, 40, 41, 42], dx: [] },
  runNear: { src: [29, 30, 31, 32, 37, 38, 39, 40, 41, 42], dx: [0, 0, 1, 1, 2, 3, 3, 3, 3, 3] },
  runMid: { src: [29, 30, 31, 32, 33, 35, 37, 38, 39, 40, 41, 42], dx: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1] },
  farRun: { src: [29, 30, 31, 32, 33, 35, 36, 37], dx: [0, 0, 0, -1, -1, -1, 0, 0] },
  far2: { src: [29, 30, 31, 33, 35, 36, 37, 38, 39, 40, 41, 42], dx: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1] },
};
/* 컷마다의 자리. 앞의 넷이 반 바퀴, 뒤의 넷은 좌우(가까움 · 멂)를 바꾼 것 */
const WALK_T = {
  back: [[0, -1], [-1, -1], [-1, 0], [0, 0]],           // 옆모습 늘어진 머리카락의 위 · 끝이 뒤로 처지는 칸
  dy: [1, 1, 0, 0, 1, 1, 0, 0],                         // 몸이 내려앉는 칸
  sway: [0, -1, -1, 0, 0, 1, 1, 0],                     // 정면 · 뒷모습: 디딘 발 쪽으로 무게가 옮아간다
  armS: ["b2", "b1", "n", "f1", "f2", "f1", "n", "b1"], // 옆모습 가까운 팔 (먼 팔은 네 컷 뒤)
  armD: ["far2", "far1", "mid", "near1", "near2", "near1", "mid", "far1"],   // 정면 왼팔. 뒷모습은 거꾸로
  armU: ["near2", "near1", "mid", "far1", "far2", "far1", "mid", "near1"],
  hemS: [[3, 3, 3], [3, 3, 2], [2, 1, 1], [2, 3, 2]],   // 옆모습 자락이 뒤 · 앞으로 벌어지는 칸, 벌어진 만큼 들리는 줄 (반 바퀴마다 되풀이)
  hemF: [[1, 2], [1, 2], [1, 1], [2, 1], [2, 1], [2, 1], [1, 1], [1, 2]],   // 정면 · 뒷모습 자락 끝이 왼쪽 · 오른쪽에서 들리는 줄: 앞선 발 쪽은 신발이 보이고 뒤쪽은 비스듬히 더 들린다
};
const RUN_T = {
  back: [[-1, -2], [-1, -1], [-1, -2], [-2, -3]],
  dy: [1, 2, 0, -1, 1, 2, 0, -1], sway: [0, -1, -1, 0, 0, 1, 1, 0], lean: 2,
  armS: ["b2", "b1", "n", "f1", "f2", "f1", "n", "b1"],
  armD: ["farRun", "farRun", "runMid", "runNear", "runNear", "runNear", "runMid", "farRun"],
  armU: ["runNear", "runNear", "runMid", "farRun", "farRun", "farRun", "runMid", "runNear"],
  hemS: [[4, 3, 3], [3, 2, 2], [4, 4, 3], [5, 3, 4]],
  hemF: [[1, 3], [1, 3], [2, 2], [3, 3], [3, 1], [3, 1], [2, 2], [3, 3]],
};
function gaitOf(frame, view, L) {
  const m = typeof frame === "string" && /^([wr])([0-7])$/.exec(frame); if (!m) return null;
  const run = m[1] === "r", i = +m[2], T = run ? RUN_T : WALK_T, j = (i + 4) % 8, robe = L.top === "robe", carry = !!L.prop;
  const g = { i, j, run, lean: view === "right" ? T.lean || 0 : 0, dy: T.dy[i], sway: view === "right" ? 0 : T.sway[i], tail: Math.sin((i + 1) / 8 * Math.PI * 2) * 1.2, lag: T.sway[(i + 7) % 8], lag2: T.sway[(i + 6) % 8], back: T.back[i % 4] };
  if (view === "right") {
    const arms = run ? (robe ? ARM_QR : ARM_Q) : robe ? ARM_R : ARM_S, soft = { b2: "b1", f2: "f1" };   // 무얼 들고 걸으면 그 팔은 덜 흔든다
    const long = carry && /hoe|staff|sword|dagger|blade|pitchfork|spear|broom|rod/.test(L.prop);   // 긴 것을 든 팔은 앞에 두고 흔들지 않는다 (자루가 컷마다 흔들려 보이지 않게)
    g.near = long ? (robe ? ARM_R : ARM_S).f1 : carry ? (robe ? ARM_R : ARM_S)[soft[T.armS[i]] || T.armS[i]] : arms[T.armS[i]]; g.far = arms[T.armS[j]];
    g.hand = [g.near.hand[0] + g.lean, g.near.hand[1] + g.dy]; g.hem = T.hemS[i % 4];
  } else {
    g.hem = view === "down" ? T.hemF[i] : T.hemF[j];
    const A = view === "down" ? T.armD : T.armU, soft = { near2: "near1", far2: "far1", farRun: "far1" };
    const own = view === "down" ? A[i] : A[j], held = carry ? soft[own] || own : own;   // 든 손: 정면은 화면 왼쪽, 뒷모습은 화면 오른쪽
    g.armL = view === "down" ? held : A[i]; g.armR = view === "down" ? A[j] : held;
    const a = ARM_FB[held], base = view === "down" ? [11, 40] : [10, 42], k = a.src.lastIndexOf(base[1]);
    g.hand = [base[0] + (a.dx[k] || 0) + (view === "down" ? g.sway : -g.sway), 29 + k + g.dy];
  }
  return g;
}
/* 옆모습 걸음에 쓰는 옷: 서 있는 그림에서 늘어뜨린 팔이 가리던 자리(허리띠 · 옆구리 · 자락)를 메운 줄 */
const WALK_PATCH = {
  tunic: { 36: [16, "agbbbbbcdde"], 37: [16, "dfffffffghe"], 38: [16, "112222221dd"], 39: [16, "112233222id"], 40: [15, "1122333222jd"], 41: [15, "012233322klk0"], 42: [15, "012223331mnd0"] },
  robe: { 30: [15, "f023332320"], 31: [15, "g23332d023"], 32: [15, "f23332a0331d"], 33: [14, "f133323a1330a"], 34: [14, "g123323g0020a"], 35: [14, "gggggggggggggg"], 36: [14, "f00000000000dg"], 37: [14, "ggggggggggaggi"],
    38: [14, "d0122333232a0d"], 39: [14, "d0112333232a0d"], 40: [14, "d0113333232a0g"], 41: [14, "g0113332232a0f"], 42: [14, "g0113332232d0g"] },
  apron: { 38: [22, "e1231c"], 39: [22, "e1233e"], 40: [22, "e1222e"], 41: [22, "e1222e"], 42: [21, "e11122g"] },
  skirt: { 35: [16, "aaaaaaaaaa"], 36: [16, "0011222200"] },
};
function walkRows(id, pt) {
  if (pt._walk) return pt._walk;
  const R = pt.rows.map((r) => [...r]), W = WALK_PATCH[id] || {};
  for (const y in W) { const [x0, s] = W[y]; R[y].fill("."); [...s].forEach((ch, k) => { R[y][x0 + k] = ch; }); }
  if (id === "shirt") R[38].fill(".");
  if (id === "skirt") for (let y = 42; y >= 36; y--) { const a = R[y].findIndex((c) => c !== "."), b = R[y].length - 1 - [...R[y]].reverse().findIndex((c) => c !== "."); for (let x = a; x <= b; x++) if (R[y][x] === ".") R[y][x] = R[y + 1][x]; }
  if (id === "vest" || id === "overalls") for (let y = id === "vest" ? 28 : 34; y <= (id === "vest" ? 37 : 38); y++) { const a = R[y].findIndex((c, x) => x > 18 && c !== "."); for (let x = 17; x < a; x++) R[y][x] = x === 17 ? "1" : x === 18 || y === 34 || y > 36 ? "2" : "3"; }
  if (id === "apron") { const a = R[36].findIndex((c) => c !== "."); for (let x = 17; x < a; x++) R[36][x] = "1"; }
  return (pt._walk = R.map((r) => r.join("")));
}
/* 뒷모습 옷은 거의 한 색(3)으로 찍혀 있다: 왼쪽 위 어깨만 밝게 두고 등판은 제 색, 어깨뼈 아래와 허리에 주름을 넣는다. 자리는 마네킹 x 11~28, 27줄부터 */
const BACK_FOLD = ["..23333332222221..", "..33333332222221..", ".2333333222222211.", ".2333332212222211.", "233233322122212211", "232233222122212211", "232223322222112211", "232212332221122211", "232221233211222211", "222222122112222111", "222112211122112111", "222111111111111111"];
/* 정면 · 뒷모습 옷 그림에 남은 바지 사이 · 자락 밑의 티끌 (판 칸) */
/* 조각에 구워진 살색을 이 사람의 피부색으로 바꾸고(어두운 피부에 밝은 점이 남던 것), 머리 조각에서 떨어져 나온 부스러기(콧등 · 목의 점)를 걷는다 */
const HAIR_PT = new Set(["short", "bob", "long", "spiky", "curly", "bun", "pony", "braid"]), SKINNED = new WeakMap();
const isFlesh = (r, g, b) => r >= 184 && g - b <= 58 && b * 2.4 >= r && r - g >= 40 && r - g <= 88;
function unCrumb(rows) {
  const seen = new Set(), parts = [], at = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== ".";
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { if (!at(x, y) || seen.has(y * 99 + x)) continue; const st = [[x, y]], c = []; seen.add(y * 99 + x);
    while (st.length) { const [a, b] = st.pop(); c.push(b * 99 + a); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (at(a + i, b + j) && !seen.has((b + j) * 99 + a + i)) { seen.add((b + j) * 99 + a + i); st.push([a + i, b + j]); } }
    parts.push(c); } });
  const bad = new Set(parts.filter((c) => c.length <= 14).flat()); return bad.size && parts.length > 1 ? rows.map((r, y) => [...r].map((ch, x) => (bad.has(y * 99 + x) ? "." : ch)).join("")) : rows;
}
function skinned(pt, id, skin) {
  let by = SKINNED.get(pt); if (!by) SKINNED.set(pt, (by = new Map())); const key = skin.join(); if (by.has(key)) return by.get(key);
  const tone = [darken(skin[0], 0.25), skin[0], skin[1], skin[2]], pal = (pt.pal || []).map((h) => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, l = r * 0.3 + g * 0.6 + b * 0.1; return isFlesh(r, g, b) ? tone[l > 205 ? 3 : l > 170 ? 2 : l > 140 ? 1 : 0] : h; });
  const q = { ...pt, pal, rows: HAIR_PT.has(id) ? unCrumb(pt.rows) : pt.rows }; by.set(key, q); return q;
}
const junk = (id, view, x, y) => (view === "up" ? x > 13 && x < 28 && ((id === "shirt" && y > 38 && x < 27) || (id === "tunic" && y > 48)) : view === "down" && ((id === "tunic" && y > 48) || (id === "apron" && y > 47 && x < 16)));
const TUNIC_SKIRT = "3332333221222122";   // 튜닉 뒷자락의 세로 주름 (마네킹 x 12~27)
/* 밀짚모자 옆모습 그림에는 빨간 머리카락이 함께 찍혀 있다: 머리 자리는 비워 제 머리카락이 보이게 하고, 챙 밑은 짚 그늘로 */
function strawSide(pt) {
  if (pt._own) return pt._own;
  const shade = SYM[pt.pal.indexOf("#8c542c")], red = (c) => { const h = pt.pal[SYM.indexOf(c)]; return h && parseInt(h.slice(1, 3), 16) > 140 && parseInt(h.slice(3, 5), 16) < 60; };
  return (pt._own = { ...pt, rows: pt.rows.map((r, y) => (y < 15 ? r : [...r].map((c, x) => (x > 12 && x < 26 && y > 15 ? "." : red(c) ? (y > 16 && x > 12 ? "." : shade) : c)).join(""))) });
}
function backTone(ch, sx, sy, id) {
  if (ch !== "3") return ch;
  if (id === "tunic" && sy > 39) { const c = TUNIC_SKIRT[sx - 12] || "2"; return c === "1" && sy < 42 ? "2" : sy > 46 && c === "3" ? "2" : c; }
  const r = BACK_FOLD[sy - 27], c = r && r[sx - 11];
  if (c && c !== ".") return c;
  return sx < 18 ? "3" : "2";
}

function personFrameMQ(L, dir, frame, MQ, PT) {
  // 그림판: 사람 좌표(40×56, 발끝 (20, 55))는 그대로, 실제 판은 사방에 여백을 둔 64×72 (긴 괭이·창·높은 모자가 잘리지 않게). 발끝은 판 (32, 71)
  const RUN_LIFT = frame === "rF1" || frame === "rF2" ? -2 : (frame === "h1" || frame === "h3" ? -1 : 0);
  const G = gaitOf(frame, dir === "left" || dir === "right" ? "right" : dir, L);   // 걸음(w0~w7) · 달리기(r0~r7): 서 있는 조각을 부위별로 옮겨 다시 겹친다
  const PX = 24, PY = 24 + RUN_LIFT, BW = 88, BH = 80;   // 판 40×56 둘레 여백: 길게 뻗은 연장(괭이·지팡이) 끝이 잘리지 않게. 발끝 (PX+20, BH-1), 초상화는 (BW-40)/2·BH-56으로 잰다
  let B = new Buf(BW, BH);
  const view = dir === "left" || dir === "right" ? "right" : dir, fk = G ? 0 : frame === 1 ? 1 : frame === 3 ? 3 : MQ.views[view] && MQ.views[view][frame] ? frame : view === "right" && RIG_UV_POSES[frame] ? frame : 0;   // 반걸음 "h1"·"h3"도
  const r4 = (r) => [darken(r[0], 0.25), r[0], r[1], r[2]];
  const skin = r4(L.skin), pants = r4(L.pants), boots = L.boots ? [L.boots[0], L.boots[1], lighten(L.boots[1], 0.3)] : ["#3a2620", "#5a3e30", "#8a6a58"];
  let HOX = 0, HOY = 0;   // 머리에 딸린 것(눈·머리카락·모자·귀·뿔)을 옮기는 만큼: 쪼그린 일하는 자세는 머리가 내려간다
  const set = (x, y, c) => { x += PX + HOX; y += PY + HOY; if (c && x >= 0 && y >= 0 && x < BW && y < BH) B.set(x, y, c); };
  const top = L.top || "shirt", over = L.over || null, bottom = top === "robe" ? "robe" : L.bottom || "pants";
  // 손에 든 것: 생성 그림(PARTS32 "prop:이름", 쥔 자리 ax·ay)이 있으면 그것, 없으면 예전 코드 그림
  const gp = PT && L.prop && !CODE_PROP.has(L.prop) && PT["prop:" + L.prop] ? cleanProp(PT["prop:" + L.prop], L.prop) : null, prop = gp ? gpProp(gp, L.prop) : L.prop && PROPS32[L.prop] ? PROPS32[L.prop] : null, hatKey = L.hat32 || L.hat, hooded = hatKey === "hood";
  const P0 = { s: L.skin[1], S: L.skin[2], k: L.skin[0], h: L.hair[1], H: L.hair[2], j: L.hair[0], g: lighten(L.hair[2], 0.35),
    o: L.hornColor || "#e6dcc0", O: darken(L.hornColor || "#a8987a", L.hornColor ? 0.3 : 0), x: L.markColor || darken(L.skin[0], 0.25), X: lighten(L.markColor || L.skin[1], 0.25) };
  // 예전 머리 틀(14칸 폭, 판 x 13·y 12부터) 기준의 귀·뿔·꼬리·무늬를 새 머리(16칸 폭, 판 x 12~27·y 9~24)로: 왼쪽 반은 한 칸 왼쪽, 오른쪽 반은 한 칸 오른쪽, dy만큼 아래로
  const head = (rows, x0, y0, dy, spread = 1) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set(13 + x0 + x + (x0 + x < 7 ? -spread : spread), y0 + y + 8 + dy, P0[ch]); }));
  const paint = (rows, ox, oy, P) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) set(x + ox, y + oy, P[ch]); }));
  // ---- 수인 귀·꼬리 (BEAST): 털은 머리색, 귀 안쪽은 분홍 살색
  const BK = L.beast && BEAST[L.beast] ? BEAST[L.beast] : null;
  const furP = { h: L.hair[1], H: L.hair[2], j: L.hair[0], p: "#e5a49c", t: "#3a2a26" };
  const beastEars = () => {
    if (!BK) return;
    // 사람 귀를 없앤다 (동물 귀와 함께면 귀가 넷): 정면·뒤는 머리 옆으로 튀어나온 칸을 지우고 그 안쪽을 털색으로, 옆모습은 귀 자리를 털색으로
    const clr = (x, y) => { const X = x + PX + HOX, Y = y + PY + HOY; if (X >= 0 && Y >= 0 && X < BW && Y < BH) B.px[Y * BW + X] = 0; };
    if (view === "down" || view === "up") {
      const y0 = view === "down" ? 18 : 19, xo = view === "down" ? [11, 28] : [10, 29];
      for (let y = y0; y < y0 + 3; y++) { clr(xo[0], y); clr(xo[1], y); if (view === "up") { clr(xo[0] - 1, y); clr(xo[1] + 1, y); }
        for (const x of view === "down" ? [12, 27] : [11, 12, 27, 28]) set(x, y, L.hair[0]); }
    } else if (view === "right") {
      // 서 있는 옆모습 머리의 귀: 16~21줄, x 13~18의 어두운 살색 칸('0'·'1')을 모두 털색으로 (밝은 뺨 '2'는 그대로)
      const HR = MQ.views.right[0].rows;
      for (let y = 16; y <= 21; y++) for (let x = 13; x <= 18; x++) { const ch = HR[y][x]; if (ch === "0" || ch === "1") set(x, y, (x + y) % 3 ? L.hair[1] : L.hair[0]); }
    }
    const E = BK.ear, w = E[0].length, h = E.length, back = view === "up";
    let P = back ? { ...furP, p: L.hair[1] } : furP;
    if (BK.dark) P = { ...P, h: L.hair[0], H: L.hair[1], j: darken(L.hair[0], 0.25) };   // 늘어진 개 귀: 머리카락보다 한 단계 짙게 (머리와 섞여 부푼 머리처럼 보이지 않게)
    const stamp = (x0, y0, flip, Pp) => E.forEach((r, y) => [...r].forEach((ch, x) => { if (Pp[ch]) set(flip ? x0 + w - 1 - x : x0 + x, y0 + y, Pp[ch]); }));
    if (view === "right") {
      const [sx, sb] = BK.side, far = { ...P, h: L.hair[0], H: L.hair[1], p: L.hair[0] };
      if (!BK.flop) stamp(sx + 4, sb - h + 2, true, far);   // 먼 귀(조금 앞, 짙게)
      if (BK.sideEar) { const SE = BK.sideEar, Pk = { ...P, k: INK }; SE.forEach((r, y) => [...r].forEach((ch, x) => { if (Pk[ch]) set(sx + x, sb - SE.length + 1 + y, Pk[ch]); })); }
      else stamp(sx, sb - h + 1, BK.flop ? false : true, P);
    } else { stamp(BK.x0, BK.bot - h + 1, false, P); stamp(39 - BK.x0 - w + 1, BK.bot - h + 1, true, P); }
  };
  // 꼬리: 엉덩이에서 시작하는 곡선을 굵기대로 칠한다. 위쪽 가장자리는 밝게, 아래는 짙게, 여우는 끝이 하얗다. 걸음 컷마다 살랑 흔들린다
  const SWAY = { 1: 1, 3: -1, h1: 0.5, h3: -0.5, rA: 1, rB: -1, rF1: 0.4, rF2: -0.4 };
  const beastTail = (rootOverride = null) => {
    if (!BK) return;
    const T = BK.tail, sw = (G ? G.tail : SWAY[fk] || 0) * 0.22;
    const root = rootOverride || (view === "right" ? [14, 37] : [20, 37]);
    if (T.puff) {   // 토끼·곰: 동그란 꼬리 (정면에선 몸에 가린다)
      if (view === "down") return;
      const [cx, cy] = view === "right" ? [root[0] - 1, root[1]] : [root[0], root[1] + 1], R = T.puff;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d <= R) set(cx + x, cy + y, d > R - 0.8 ? (y > 0 ? L.hair[0] : L.hair[1]) : y < 0 ? L.hair[2] : L.hair[1]); }
      return;
    }
    // 방향: 옆모습은 뒤(왼쪽)로, 정면은 몸 뒤에서 보는 사람 오른쪽으로 비어져 나오고, 뒷모습은 아래로 늘어졌다 옆으로 휜다
    const d0 = view === "right" ? T.dir : view === "down" ? [-T.dir[0], T.dir[1] - 0.2] : [0.25, 1];
    const k = view === "right" ? -T.k : view === "down" ? T.k : -Math.abs(T.k || 0.08);
    let a = Math.atan2(d0[1], d0[0]) + sw, x = root[0], y = root[1];
    const steps = Math.ceil(T.len * 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, r = t < 0.5 ? T.r[0] + (T.r[1] - T.r[0]) * t * 2 : T.r[1] + (T.r[2] - T.r[1]) * (t - 0.5) * 2;
      const tipW = T.tip && t > 1 - T.tip;
      for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) {
        const d = Math.hypot(ox, oy); if (d > r) continue;
        const edge = d > r - 0.9, c = tipW ? (edge && oy > 0 ? "#cfc6b8" : "#f1ece2") : edge ? (oy > 0 ? L.hair[0] : L.hair[2]) : L.hair[1];
        set(Math.round(x + ox), Math.round(y + oy), c);
      }
      x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5; a += k * 0.5;
    }
  };
  // 조각: 옆모습 걸음 프레임은 걸음 자세에 맞춰 다시 생성한 옷(right1·right3)이 있으면 그것으로
  const pk = (id) => { const p = PT && id && PT[id]; if (!p) return null; const q = (fk && p.views[view + fk]) || p.views[view] || null; return q && skinned(q, id, L.skin); };   // 그 방향 그 컷에 맞춰 다시 입힌 옷(right1·downrA…)이 있으면 그것
  const lay = (pt, ramp, fromY = 0, D = null, id = null) => {
    if (!pt) return;
    if (pt.erase) pt.erase.forEach((r, y) => { for (let x = 1; x <= 40 && x < r.length; x++) if (r[x] === "x") B.px[(y + PY + HOY) * BW + x - 1 + PX + HOX] = 0; });
    const dc = D ? designColor(D, pt, view === "up" ? "b" : "f") : null;   /* 옷 도안: 칸마다 도안의 색에 이 칸의 밝기 단계를 얹는다 */
    pt.rows.forEach((r, y) => { if (y < fromY) return; for (let x = 0; x < r.length; x++) { let ch = r[x]; if (id && junk(id, view, x, y)) continue; if (id && view === "up") ch = backTone(ch, x - 1, y, id); if (ch !== ".") set(x - 1, y, ch >= "0" && ch <= "3" ? (dc ? dc(x, y, +ch) : ramp[+ch]) : pt.pal[SYM.indexOf(ch)]); } });
  };
  // 모자: 조각(PARTS32의 hat·hatfix)이 있으면 그것, 없으면 예전 코드 모자. 쓰면 챙(모자에서 가장 넓은 줄)보다 위의 머리카락은 모자 속이라 그리지 않는다. 머리띠·작은 관은 그대로
  const pHat = hatKey && PT && PT[hatKey] && /^hat/.test(PT[hatKey].kind) ? (hatKey === "straw" && view === "right" ? strawSide(pk(hatKey)) : pk(hatKey)) : null, small = ["crown", "circlet", "ribbon", "flower"].includes(hatKey);
  const widest = (rows) => rows.reduce((b, r, i) => (r.replace(/\./g, "").length > rows[b].replace(/\./g, "").length ? i : b), 0);
  const HV = !pHat && hatKey && HATS32[hatKey] && !small ? HATS32[hatKey][view === "right" ? "side" : view] || HATS32[hatKey].down : null;
  const hairFrom = small ? 0 : pHat ? widest(pHat.rows) : HV ? HV.y + 5 + widest(HV.rows) : 0;
  const mk = MQ.views[view][fk] ? fk : "crouch1";   // 앉기 · 무릎 꿇기는 관절 각도만 있고 마네킹 그림은 없다: 머리와 쥔 자리는 반숙임 것을 빌린다
  const hand = G ? G.hand : MQ.hands[view][mk];
  const WK = view === "right" && MQ.work ? MQ.work[mk] || null : (MQ.workv && MQ.workv[view] && MQ.workv[view][fk]) || null;   // 일하는 자세(옆모습): 막대 쥔 자리·방향·주먹 칸·머리 내려감. 정면·뒤 줍기는 머리 내려감만

  // ---- 몸 뒤: 꼬리·긴 들것
  if (G) { /* 걸음은 아래에서 부위별로 */ }
  else if (BK && view !== "up") beastTail();   // 수인 꼬리는 몸 뒤 (뒷모습은 옷 다음에 몸 앞)
  else if (L.tail && TAIL[L.tail] && view !== "up") {   // 꼬리 뿌리: 옆모습은 엉덩이 뒤(판 x 13), 정면은 몸 오른쪽 옆으로 비어져 나온 끝만
    const T = TAIL[L.tail], rows = view === "right" ? T.rows : T.rows.map((r) => [...r].reverse().join(""));
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set((view === "right" ? 8 : 24) + x, 34 + y, P0[ch]); }));
  }
  const drawProp = (flip) => {
    if (!prop) return;
    const hx = flip ? 39 - (G ? hand : MQ.hands.up[fk])[0] : hand[0], hy = flip ? (G ? hand : MQ.hands.up[fk])[1] : hand[1];
    const H = prop.rows.length;
    prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === ".") continue;
      const c = prop.gen ? gp.pal[SYM.indexOf(ch)] : prop.pal[ch], X = flip ? hx + prop.ax - x : hx - prop.ax + x;
      set(X, prop.hang ? hy + (prop.ay - y) : hy - prop.ay + (prop.gen && prop.back ? 3 : 0) + y, c); } });   // 긴 것은 자루 끝 세 칸 위를 쥐고, 짧은 연장은 거꾸로 늘어뜨린다   // 긴 것은 자루 끝 세 칸 위를 쥔다
  };
  // 뒷모습: 긴 것만 몸 뒤로 보인다(오른손은 보는 사람 오른쪽). 옆모습: 오른쪽을 보면 오른손이 가까운 손이라 몸 앞, 왼쪽을 보면 몸 뒤
  if (!G && prop && prop.back && view === "up") drawProp(true);
  // 옆모습의 긴 것(검·괭이·지팡이·창): 그 프레임의 손에 쥔 채, 위쪽은 머리 뒤(판 x 9)로 넘어가게 기울인다. 몸 뒤에 그려 손이 자루를 덮는다
  const slung = !WK && prop && prop.gen && prop.back && view === "right";
  const lowBlade = slung && /sword|dagger|blade/.test(L.prop);
  // 앞손에 쥐었으니 몸 앞에 그린다(마네킹·옷 다음). 머리 실루엣 위로는 그리지 않고(머리 뒤로 지나간다), 끝에 주먹을 다시 얹는다
  const HDX = G ? G.lean : 0, HDY = G ? G.dy : 0;   // 걸음마다 머리가 옮겨 간 만큼
  const isHead = (x, y) => { x -= HDX; y -= HDY; return y >= 0 && y < 25 && x >= 0 && x < 40 && MQ.views.right[0].rows[y][x] !== "."; };
  const putC = (x, y, c) => { if (!isHead(x, y)) set(x, y, c); };
  const carrySide = () => {
  if (lowBlade) {   // 칼: 앞손에 쥐고 칼날을 위로 세운다. 얼굴(머리 실루엣)에 닿지 않는 가장 작은 앞 기울기를 컷마다 고른다
    const h = prop.rows.length, w = prop.rows[0].length, R0 = Math.ceil(Math.hypot(h, w)), py = prop.ay - 4;
    const px = []; prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== ".") px.push([x - prop.ax, y - py, r[x]]); });
    const place = (th) => { const c = Math.cos(th), sn = Math.sin(th); return px.map(([dx, dy, ch]) => [Math.round(hand[0] + c * dx - sn * dy), Math.round(hand[1] + sn * dx + c * dy), ch]); };
    let th = 1.2;
    for (let t = 0.12; t <= 1.2; t += 0.06) { if (!place(t).some(([x, y]) => isHead(x, y) || isHead(x, y + 1) || y < -15)) { th = t; break; } }
    const c = Math.cos(th), sn = Math.sin(th);
    for (let dy = -R0; dy <= R0; dy++) for (let dx = -R0; dx <= R0; dx++) {   // 빈칸 없이 찍으려고 역회전으로 원본 칸을 찾는다
      const sx = Math.round(c * dx + sn * dy + prop.ax), sy = Math.round(-sn * dx + c * dy + py);
      if (sy < 0 || sy >= h || sx < 0 || sx >= w) continue; const ch = prop.rows[sy][sx]; if (ch === ".") continue;
      putC(hand[0] + dx, hand[1] + dy, gp.pal[SYM.indexOf(ch)]);
    }
  } else if (slung) {
    const k = Math.max(0, hand[0] - 9) / prop.ay;
    prop.rows.forEach((r, y) => { const sh = Math.round((prop.ay - y) * k); for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== ".") putC(hand[0] - prop.ax + x - sh, hand[1] - prop.ay + y, gp.pal[SYM.indexOf(ch)]); } });
  }
  };
  if (!G && !WK && prop && !prop.gen && view === "right" && (dir === "left" || prop.back)) drawProp(false);   // 예전 코드 그림은 그대로

  // ---- 마네킹: 피부·바지·신발은 그 사람 색으로
  const M = MQ.views[view][mk];
  const isCustomAct = typeof fk === "string" && /^(atk|cast)[012]$/.test(fk);
  const shirtR = r4(L.shirt);   // 'T'·'U'·'V': 마네킹 윗옷 3톤 (어둠·중간·밝음)
  const legR = isCustomAct && top === "robe" ? shirtR : pants;
  const mqc = (ch) => (ch >= "0" && ch <= "3" ? skin[+ch] : ch >= "4" && ch <= "6" ? legR[+ch - 4] : ch === "W" ? boots[0] : ch === "X" ? boots[1] : ch === "Y" ? boots[2] : ch === "T" ? shirtR[0] : ch === "U" ? shirtR[2] : ch === "V" ? shirtR[1] : M.pal[ch.charCodeAt(0) - 97]);
  if (!G) M.rows.forEach((r, y) => { for (let x = 0; x < 40; x++) { const ch = r[x]; if (ch !== ".") set(x, y, mqc(ch)); } });

  // ---- 얼굴: 눈·눈썹·나이·볼
  const HD = WK ? WK.hd || [0, 0] : [0, 0];
  HOX = HD[0]; HOY = HD[1];
  const drawFace = () => {
  if (view !== "up") {
    const E = EYES32[L.eyeShape] || EYES32.round, iris = L.eye || "#6a4a30";
    const C = { K: INK, W: "#f4eee4", I: iris, i: darken(iris, 0.4), H: "#ffffff", P: "#1e141a" };
    const stamp = (rows, x0, flip) => rows.forEach((r, dy) => [...(flip ? [...r].reverse().join("") : r)].forEach((ch, dx) => set(x0 + dx, EYE_Y + dy, C[ch])));
    const brow = L.browColor || darken(L.hair[0], 0.1), BR = BROWS32[L.brow] || BROWS32.flat;
    if (view === "down") {
      stamp(E[0], EYE_FX[0], false); stamp(E[0], EYE_FX[1], true);
      for (const [dx, dy] of BR[0]) { set(EYE_FX[0] + dx, EYE_Y + dy, brow); set(EYE_FX[1] + 2 - dx, EYE_Y + dy, brow); }
      if (L.lash) { set(EYE_FX[0] - 1, EYE_Y, INK); set(EYE_FX[1] + 3, EYE_Y, INK); }
      if (L.age === "o") { for (const x of [15, 17, 22, 24]) set(x, 20, skin[0]); set(18, 23, skin[0]); set(21, 23, skin[0]); for (const x of [16, 19, 22]) set(x, 13, skin[1]); }
      else if (L.age === "m") { set(14, 18, skin[1]); set(25, 18, skin[1]); }
      if (L.blush !== false) { set(14, 21, "#e89a8e"); set(25, 21, "#e89a8e"); }
    } else {
      const eyeDy = view === "right" && fk === "crouch0" ? 1 : 0;
      const oldHOY = HOY; HOY += eyeDy;
      stamp(E[1], EYE_SX, false);
      for (const [dx, dy] of BR[1]) set(EYE_SX + dx, EYE_Y + dy, brow);
      HOY = oldHOY;
      if (L.lash) set(EYE_SX - 1, EYE_Y, INK);
      if (L.age === "o") { set(23, 20, skin[0]); set(24, 20, skin[0]); set(24, 23, skin[0]); }
      else if (L.age === "m") set(21, 18, skin[1]);
      if (L.blush !== false) set(23, 21, "#e89a8e");
    }
  }
  if (L.marks && view !== "up") {
    const MK = view === "right"
      ? { stripes: [[8, 6], [9, 6], [10, 7], [11, 7], [10, 13]], spots: [[8, 6], [11, 7], [7, 12], [10, 13]], scales: [[7, 12], [8, 13], [9, 12], [6, 13]] }
      : { stripes: [[1, 10], [2, 10], [11, 10], [12, 10], [6, 6], [7, 6], [1, 12], [12, 12]], spots: [[2, 7], [11, 6], [1, 12], [12, 13], [5, 6]], scales: [[1, 11], [2, 12], [11, 11], [12, 12], [1, 13], [12, 13]] };
    for (const [x, y] of MK[L.marks] || []) head([(x + y) % 2 ? "x" : "X"], x, y, 3);
  }
  };
  if (!G) drawFace();

  // ---- 옷·수염·머리카락 조각 (옆모습은 수염이 머리카락 위, 정면·뒤는 머리카락이 수염 위)
  const pHair = hooded ? null : pk(L.hairStyle32 || "short"), pBeard = L.beard ? pk(L.beardPart || "beard") : null;
  // 머리카락·수염·귀·뿔·모자·수인 귀 (HOX·HOY만큼 옮긴 자리에)
  const drawHeadTop = () => {
    if (view === "right") { lay(pHair, r4(L.hair), hairFrom); lay(pBeard, r4(L.hair)); }
    else { lay(pBeard, r4(L.hair)); lay(pHair, r4(L.hair), hairFrom); }

    // ---- 귀·뿔
    if (!BK && L.ears && EARS[L.ears] && (view !== "up" || L.ears === "animal") && !(hooded && L.ears !== "animal")) { const E = EARS[L.ears], v = view === "right" ? "side" : view; if (E[v]) head(E[v], E.x[v] || 0, E.y, L.ears === "animal" ? -3 : 1, L.ears === "animal" || v === "side" ? 1 : 3); }   // 귀는 머리카락 밖으로 나오게 더 벌린다
    if (L.horns) { const hs = HORN[L.horns] || HORN.long; head(hs[view === "up" ? "down" : view === "right" ? "side" : view], 0, hs.y, -3); }

    // ---- 모자 (조각이 없으면 예전 머리에 맞춘 코드 모자를 새 머리 꼭대기, 세 칸 위로)
    if (pHat) lay(pHat, r4(L.hatPal || L.shirt));
    else if (hatKey && HATS32[hatKey]) {
      const H = HATS32[hatKey], P = { ...H.pal, ...(L.hatPal ? { 1: L.hatPal[0], 2: L.hatPal[1], 3: L.hatPal[2] } : {}) }, v = H[view === "right" ? "side" : view] || H.down;
      paint(v.rows, v.x + 4, v.y + 8 - 3, P);
    }
    // ---- 수인 귀는 모자 위로 (모자를 뚫고 나온다)
    beastEars();
  };
  if (G) {
    // ---- 걸음 · 달리기: 부위를 뒤에서 앞으로 겹친다
    const side = view === "right", up = view === "up", shirtT = r4(L.shirt), skirted = bottom === "skirt" || top === "robe";
    const dy = G.dy, clampT = (t) => (t < 0 ? 0 : t > 3 ? 3 : t);
    const layer = (fn) => { const keep = B; B = new Buf(BW, BH); fn(); const o = B; B = keep; return o; };
    /* 조각을 얹는다. rim 0 테두리 없이 · 1 빈자리에만 짙은 선 · 2 뒤의 것 위에도 짙은 선(fromY 줄부터) */
    const stamp = (src, rim, fromY = 0) => {
      const e = new Buf(1, 1); e.set(0, 0, EDGE); const ink = e.px[0], s = src.px, d = B.px, y0 = fromY + PY;
      if (rim) for (let y = Math.max(1, y0); y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) {
        const k = y * BW + x; if (s[k] || (rim === 1 && d[k])) continue;
        if (s[k - 1] || s[k + 1] || s[k - BW] || s[k + BW]) d[k] = ink;
      }
      for (let k = 0; k < s.length; k++) if (s[k]) d[k] = s[k];
    };
    /* 서 있는 몸(마네킹 25줄부터 + 옷)을 map(x, y) → [그림 x, 그림 y, 밝기 더하기]로 옮겨 찍는다 */
    const wear = [[pk(top), shirtT, L.topD, top]];
    if (bottom === "skirt") wear.push([pk("skirt"), pants, L.bottomD, "skirt"]);
    if (over) wear.push([pk(over), r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants), L.overD, over]);
    const cloth = wear.filter((w) => w[0]).map(([pt, ramp, D, id]) => ({ rows: side ? walkRows(id, pt) : ["shirt", "tunic", "apron"].includes(id) ? pt.rows.map((r, y) => (y > 38 ? [...r].map((c, x) => (junk(id, view, x, y) ? "." : c)).join("") : r)) : pt.rows, pal: pt.pal, ramp, erase: pt.erase, dc: D ? designColor(D, pt, up ? "b" : "f") : null, id }));
    const tcol = (ch, t) => (ch >= "0" && ch <= "3" ? skin[clampT(+ch + t)] : ch >= "4" && ch <= "7" ? pants[clampT(+ch - 4 + t)] : ch === "T" ? shirtT[0] : ch === "U" ? shirtT[clampT(2 + t)] : ch === "V" ? shirtT[clampT(1 + t)] : M.pal[ch.charCodeAt(0) - 97]);
    const wearAt = (map, y0, y1, only) => {
      for (let y = y0; y <= y1; y++) for (let x = 0; x < 40; x++) {
        const m = map(x, y); if (!m) continue; const [sx, sy, t] = m; if (sx < 0 || sx > 39 || sy < 25 || sy > 55) continue;
        let c = null; const mc = M.rows[sy][sx];
        if (only !== "cloth" && mc !== "." && !(side && sy > 27) && !(sy > 43 || (sy > 39 && sx > 13 && sx < 26))) c = tcol(mc, t);
        for (const w of cloth) {
          if (w.erase && w.erase[sy][sx + 1] === "x") c = null;
          let ch = w.rows[sy][sx + 1]; if (ch === ".") continue;
          if (ch >= "0" && ch <= "3") { if (up) ch = backTone(ch, sx, sy, w.id); const k = clampT(+ch + t); c = w.dc ? w.dc(sx + 1, sy, k) : w.ramp[k]; }
          else c = w.pal[SYM.indexOf(ch)];
        }
        if (c) set(x, y, c);
      }
    };
    /* 다리 · 옆모습 팔 글자 그림 */
    const bootC = { W: boots[0], X: boots[1], Y: boots[2] }, bootF = { W: darken(boots[0], 0.3), X: boots[0], Y: boots[1] };
    const hid = skirted ? 46 : !side && (top === "tunic" || (over === "apron" && !up)) ? 45 + dy : 0;
    const glyph = (rows, y0, dxOf, far, flip) => rows.forEach((r, k) => { if (!r) return; const y = y0 + k; for (let q = 0; q < r[1].length; q++) {
      const ch = r[1][q]; if (ch === ".") continue; if (y < hid) continue; const x = (flip ? flip - r[0] - q : r[0] + q) + dxOf(y);   /* 자락 속 다리는 찍지 않는다 */
      set(x, y, ch >= "4" && ch <= "7" ? pants[clampT(+ch - 4 - far)] : ch === "a" ? EDGE : (far ? bootF : bootC)[ch]);
    } });
    const topC = cloth[0], sleeve = (a, dx, dy, far, fist) => a.rows.forEach((r, k) => { if (!r) return; for (let q = 0; q < r[1].length; q++) {
      const ch = r[1][q], x = r[0] + q + dx, y = 27 + k + dy; if (ch === "." || (fist && !(ch >= "A" && ch <= "D"))) continue;
      set(x, y, ch >= "0" && ch <= "3" ? (topC && topC.dc ? topC.dc(18 + q, 27 + k, clampT(+ch - far)) : shirtT[clampT(+ch - far)]) : ch === "g" ? (far ? darken(TRIM, 0.35) : TRIM) : skin[clampT(ch.charCodeAt(0) - 65 - far)]);
    } });
    /* 머리: 서 있는 머리 그대로 dx · dy만큼. 어깨 아래로 내려온 머리카락은 한 박자 늦게 따라온다 */
    const headAt = (dx, dy, lag) => {
      const hb = layer(() => { for (let y = 0; y <= 25; y++) for (let x = 0; x < 40; x++) { const ch = M.rows[y][x]; if (ch !== "." && !(y === 25 && !(ch >= "0" && ch <= "3"))) set(x, y, tcol(ch, 0)); } drawFace(); drawHeadTop(); });
      const o = new Buf(BW, BH);
      for (let Y = 0; Y < BH; Y++) for (let X = 0; X < BW; X++) { const y = Y - dy, x = X - dx - lag(X - dx - PX, y - PY); if (x >= 0 && x < BW && y >= 0 && y < BH) o.px[Y * BW + X] = hb.px[y * BW + x]; }
      stamp(o, 0);
    };
    const tailT = !BK && L.tail && TAIL[L.tail] ? TAIL[L.tail] : null;
    const oldTail = (x0, y0, flip) => { const rows = flip ? tailT.rows.map((r) => [...r].reverse().join("")) : tailT.rows; rows.forEach((r, y) => { const w = Math.round(Math.sin((G.i - y * 0.8) / 8 * Math.PI * 2) * y / 4); [...r].forEach((ch, x) => { if (P0[ch]) set(x0 + x + w, y0 + y, P0[ch]); }); }); };
    if (side) {
      if (BK) beastTail([14, 37 + dy]); else if (tailT) oldTail(8, 34 + dy, false);
      const LS = G.run ? RUN_S : LEG_S, nearLeg = LS[G.i], farLeg = LS[G.j], still = () => 0, ly = 38 + (G.run ? dy : 0), ln = G.lean;
      stamp(layer(() => sleeve(G.far, 1 + ln, dy, 1)), 1);
      stamp(layer(() => glyph(farLeg, ly, (y) => (G.i === 2 && !G.run && y < ly + 9 ? 1 : 0), 1, 0)), 1);
      stamp(layer(() => glyph(nearLeg, ly, still, 0, 0)), 2);
      const [hb, hf, hl] = G.hem;
      const body = layer(() => wearAt((x, y) => {
        let sy = y - dy; if (sy < 38) return [x - Math.round(ln * (38 - sy) / 10), sy, 0];
        if (skirted && sy > 43) { sy += hl; if (sy > 52) return null; }
        /* 자락: 줄마다 서 있을 때의 폭을 다리가 벌어진 만큼 앞뒤로 늘린다. 가까운 다리가 미는 자리는 밝게, 그 뒤 주름은 짙게 */
        let a = 99, b = -1; for (const w of cloth) for (let q = 0; q < 42; q++) if (w.rows[sy] && w.rows[sy][q] !== ".") { a = Math.min(a, q - 1); b = Math.max(b, q - 1); }
        if (b < 0) return null; const k = Math.pow((y - 37) / 15, 1.1), strip = cloth.length === 2 && over === "apron" && top === "shirt" && bottom !== "skirt";
        const xa = Math.round(a - (strip ? -hf : hb) * k), xb = Math.round(b + hf * k); if (x < xa || x > xb) return null;
        const lr = nearLeg[Math.min(Math.max(0, y - ly), nearLeg.length - 1)] || nearLeg[12] || [18], c = lr[0] + 3, t = skirted && y > 40 && y < 51 ? (Math.abs(x - c) <= 1 ? 1 : x === c - 4 ? -1 : 0) : 0;
        return [xb === xa ? a : Math.round(a + (x - xa) / (xb - xa) * (b - a)), sy, t];
      }, 25, 55));
      stamp(body, skirted || top === "tunic" ? 2 : 1, 28);
      if (prop && !prop.gen && dir === "left") drawProp(false);
      stamp(layer(() => sleeve(G.near, ln, dy, 0)), 1);
      const st = L.hairStyle32, [h1, h2] = G.back;
      headAt(ln, dy, (x, y) => (st === "pony" ? (x < 12 && y > 10 ? (y > 18 ? h2 : h1) : 0) : y > 27 ? h2 : y > 25 || (y > 20 && x < 19 && st === "long") ? h1 : 0));
    } else {
      const sw = G.sway, legs = G.run ? (up ? RUN_U : RUN_D) : up ? LEG_U : LEG_D, ly = 40 + (G.run ? dy : 0), mir = up ? 39 : 40;
      const leg = (i, flip) => stamp(layer(() => glyph(legs[i], ly, (y) => (y < ly + 4 ? sw : 0), 0, flip ? mir : 0)), 2);
      const armR = (m) => (a) => { const A = ARM_FB[a], t = a[0] === "f" ? -1 : 0; return (x, y) => { const k = y - dy - 29; if (k < 0 || k >= A.src.length) return null; const sy = A.src[k], d = A.dx[k] || 0, q = m ? 39 - x + sw : x - sw, s = q - d; return s <= (sy <= 37 ? 14 : top === "robe" || sy <= 42 ? 13 : 13) && s >= 0 ? [m ? 39 - s : s, sy, t] : null; }; };
      const arm = (a, m) => stamp(layer(() => wearAt(armR(m)(a), 25, 55)), 0);
      if (!up) { if (BK) beastTail([20 + sw, 37 + dy]); else if (tailT) oldTail(24 + sw, 34 + dy, true); }
      if (prop && prop.back && up) drawProp(true);
      const behind = [[G.armL, 0], [G.armR, 1]].filter(([a]) => a[0] === "f"), front = [[G.armL, 0], [G.armR, 1]].filter(([a]) => a[0] !== "f");
      for (const [a, m] of behind) arm(a, m);
      const back = up ? [0, 1, 2, 7, 6] : [4, 5, 6, 3];
      if (back.includes(G.i)) { leg(G.i, false); leg(G.j, true); } else { leg(G.j, true); leg(G.i, false); }
      const torso = layer(() => wearAt((x, y) => {
        const sy = y - dy; if (sy > 39 && top === "shirt" && bottom !== "skirt" && over !== "apron") return null;
        const h = sy < 38 ? 0 : sy < 45 ? G.lag - sw : G.lag2 - sw, s = x - sw - h;
        if ((sy >= 29 && sy <= 37 && (s <= 14 || s >= 25)) || (sy >= 38 && sy <= 42 && (s <= 13 || s >= 26))) return null;
        /* 자락: 앞선 발 쪽 끝이 한 줄 내려오고, 그 무릎 자리가 밝다 */
        if (skirted && sy > 45) { const e = G.hem[x < 20 ? 0 : 1], fw = up ? G.i > 3 : G.i < 4, c = fw ? 17 : 23; if (sy + e > 52) return null; return [s, sy + e, Math.abs(s - c) <= 1 && sy < 51 && ![2, 6].includes(G.i) ? 1 : s === 20 ? -1 : 0]; }
        return [s, sy, 0];
      }, 25, 55));
      stamp(torso, 1, 28);
      for (const [a, m] of front) arm(a, m);
      const pony = L.hairStyle32 === "pony", tuft = (x, y) => pony && (up ? x > 15 && x < 24 && y > 17 : x > 27 && y > 12);   /* 말총은 머리 옆 · 뒤에서 흔들린다 */
      headAt(sw, dy, (x, y) => (y > 29 || (pony && y > 21 && tuft(x, y)) ? G.lag2 - sw : y > 25 || tuft(x, y) ? G.lag - sw : 0));
      if (up) { if (BK) beastTail([20 + sw, 37 + dy]); else if (tailT) oldTail(20 + sw, 35 + dy, true); }
    }
    if (prop && !(up && prop.back)) {
      if (slung) carrySide(); else if (!up && !(side && !prop.gen && dir === "left")) drawProp(false);
      /* 자루 위에 주먹을 다시 얹는다 */
      if (side) sleeve(G.near, G.lean, dy, 0, true);
      else if (!up && !prop.gen) { set(hand[0], hand[1], skin[2]); set(hand[0] + 1, hand[1], skin[2]); }
      else if (!up && (prop.back || TOOLS.has(L.prop))) for (let v = -1; v <= 1; v++) for (let q = -1; q <= 1; q++) set(hand[0] + q, hand[1] + v, v === 1 || q === 1 ? skin[0] : skin[1]);
    }
    B.outline(INK);
    { const s = B.px.slice(); for (let y = PY + 38; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) { const k = y * BW + x; const n = !!s[k - 1] + !!s[k + 1] + !!s[k - BW] + !!s[k + BW]; if (!s[k] && n > 2) B.set(x, y, INK);
      else if (s[k] && n === 1) { const q = s[s[k - 1] ? k - 1 : s[k + 1] ? k + 1 : s[k - BW] ? k - BW : k + BW]; if ((q & 255) < 60 && (q >> 8 & 255) < 50 && (q >> 16 & 255) < 60) B.px[k] = 0; } } }   // 다리 사이 한 칸짜리 구멍은 메우고, 외곽선에 돋은 한 칸 가시는 지운다
  } else if (view === "right" && RIG_UV_POSES[fk]) {
    B.px.fill(0);
    HOX = HOY = 0;
    const P = RIG_UV_POSES[fk];
    const W0 = 40, H0 = 56, RAD = Math.PI / 180;
    const step = (p, len, deg) => { const r = deg * RAD; return [p[0] + len * Math.sin(r), p[1] + len * Math.cos(r)]; };
    const hip0 = [20 + (P.hip_dx || 0), 39.0];
    const r1 = (P.spine_low || 0) * RAD, r2 = (P.spine_up || 0) * RAD;
    const mid0 = [hip0[0] + 6.0 * Math.sin(r1), hip0[1] - 6.0 * Math.cos(r1)];
    const chs0 = [mid0[0] + 5.8 * Math.sin(r2), mid0[1] - 5.8 * Math.cos(r2)];
    const nck0 = [chs0[0] + 1.8 * Math.sin(r2), chs0[1] - 1.8 * Math.cos(r2)];
    const sh0  = [chs0[0] + 0.2, chs0[1] + 1.8];
    const knL0 = step([hip0[0] - 0.6, hip0[1]], 6.2, P.hipL || 0), ankL0 = step(knL0, 6.2, (P.hipL || 0) - (P.knL || 0));
    const knR0 = step([hip0[0] + 0.6, hip0[1]], 6.2, P.hipR || 0), ankR0 = step(knR0, 6.2, (P.hipR || 0) - (P.knR || 0));
    const elL0 = step([sh0[0] - 0.8, sh0[1]], 5.0, (P.shL || 0) - (P.spine_up || 0) * 0.5), wrL0 = step(elL0, 4.8, (P.shL || 0) + (P.elL || 0) - (P.spine_up || 0) * 0.5);
    const elR0 = step([sh0[0] + 0.3, sh0[1]], 5.0, (P.shR || 0) - (P.spine_up || 0) * 0.5), wrR0 = step(elR0, 4.8, (P.shR || 0) + (P.elR || 0) - (P.spine_up || 0) * 0.5);
    const dyFix = 52.0 - Math.max(ankL0[1], ankR0[1]);
    const mv = (p) => [p[0], p[1] + dyFix];
    const hip = mv(hip0), mid = mv(mid0), chs = mv(chs0), nck = mv(nck0), sh = mv(sh0);
    const knL = mv(knL0), ankL = mv(ankL0), knR = mv(knR0), ankR = mv(ankR0);
    const elL = mv(elL0), wrL = mv(wrL0), elR = mv(elR0), wrR = mv(wrR0);
    // Attach Beastkin tail or demon/dragon L.tail directly to the moving hip!
    if (BK) beastTail([Math.round(hip[0] - 5), Math.round(hip[1] - 1)]);
    else if (L.tail && TAIL[L.tail]) {
      const T = TAIL[L.tail];
      T.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set(Math.round(hip[0] - 11) + x, Math.round(hip[1] - 4) + y, P0[ch]); }));
    }

    const N = W0 * H0;
    const pBuf = new Uint8Array(N), sBuf = new Uint8Array(N);
    const uBuf = new Float32Array(N), vBuf = new Float32Array(N);
    const putUV = (x, y, pid, u, v, s) => {
      if (x < 0 || x >= W0 || y < 0 || y >= H0) return;
      const i = y * W0 + x;
      pBuf[i] = pid; uBuf[i] = u; vBuf[i] = v; sBuf[i] = s;
    };
    const paintLimb = (p0, p1, p2, pid, hpid, rr, rm, re, isFar, isLeg) => {
      const segs = [[p0, p1, 0.0, 0.5, rr, rm], [p1, p2, 0.5, 1.0, rm, re]];
      for (const [a, b, v0, v1, ra, rb] of segs) {
        const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy + 1e-6, L = Math.sqrt(L2);
        let nx = -dy / L, ny = dx / L; if (nx < 0) { nx = -nx; ny = -ny; }
        const rmax = Math.max(ra, rb) + 1.6;
        for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - rmax)); y <= Math.min(H0 - 1, Math.ceil(Math.max(a[1], b[1]) + rmax)); y++) {
          for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - rmax)); x <= Math.min(W0 - 1, Math.ceil(Math.max(a[0], b[0]) + rmax)); x++) {
            const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
            const px = a[0] + t * dx, py = a[1] + t * dy, vv = v0 + t * (v1 - v0);
            let r = ra * (1 - t) + rb * t;
            // Hand-crafted cloth silhouette: puffed shoulder/cuff, pinched elbow/knee fold (no uniform pipe!)
            if (!isLeg) {
              if (vv < 0.22) r += 0.35;
              else if (vv >= 0.40 && vv <= 0.56) r -= 0.25;
              else if (vv >= 0.72 && vv <= 0.90) r += 0.30;
              else if (vv > 0.90) r -= 0.35;
            } else {
              if (vv < 0.36) r += 0.30;
              else if (vv >= 0.44 && vv <= 0.58) r -= 0.22;
              else if (vv > 0.84) r -= 0.25;
            }
            if (Math.hypot(x - px, y - py) <= r) {
              const side = (x - px) * nx + (y - py) * ny;
              const u = Math.max(0, Math.min(1, 0.5 + side / (2 * Math.max(r, 0.5))));
              // Top-front cel-shading + cloth creases (matching eb31501 pixel art, NOT radial cylinder bands!)
              const topDot = ((x - px) * 0.35 - (y - py) * 0.94) / Math.max(r, 0.5);
              let s = topDot > 0.42 ? 2 : topDot < -0.52 ? 0 : 1;
              // Crisp fabric crease at elbow / knee fold
              if (vv >= 0.43 && vv <= 0.57 && topDot < 0.15) s = 0;
              // Crisp dark cuff band right before wrist on sleeves
              if (!isLeg && vv >= 0.84 && vv <= 0.94) s = 0;
              // Subtle pixel-art cloth fold texture on mid-tones
              if (s === 1 && ((x + y * 2) % 5 === 0) && vv > 0.20 && vv < 0.80 && topDot > 0.10) s = 2;
              if (isFar) s = Math.max(0, s - 1);
              putUV(x, y, pid, u, vv, s);
            }
          }
        }
      }
      if (hpid) {
        // Compact 3x3 pixel-art fist (matching eb31501), NOT a round circle
        const fx = Math.round(p2[0]), fy = Math.round(p2[1]);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (dx === -1 && dy === 1) continue; // slight knuckle shape
          const s = isFar ? 0 : (dy === -1 && dx >= 0 ? 2 : (dy === 1 ? 0 : 1));
          putUV(fx + dx, fy + dy, hpid, 0.5 + dx * 0.25, 0.5 + dy * 0.25, s);
        }
      }
    };
    const paintTorso = (sq) => {
      const NS = 36, pts = [], tans = [];
      for (let i = 0; i < NS; i++) {
        const t = i / (NS - 1), u = 1 - t;
        pts.push([u * u * chs[0] + 2 * u * t * mid[0] + t * t * hip[0], u * u * chs[1] + 2 * u * t * mid[1] + t * t * hip[1]]);
        const dx = 2 * u * (mid[0] - chs[0]) + 2 * t * (hip[0] - mid[0]), dy = 2 * u * (mid[1] - chs[1]) + 2 * t * (hip[1] - mid[1]);
        const L = Math.hypot(dx, dy) + 1e-6;
        tans.push([dx / L, dy / L]);
      }
      for (let y = 14; y < H0 - 4; y++) for (let x = 4; x < W0 - 4; x++) {
        let bd2 = 1e9, bi = 0;
        for (let i = 0; i < NS; i++) { const d2 = (x - pts[i][0]) ** 2 + (y - pts[i][1]) ** 2; if (d2 < bd2) { bd2 = d2; bi = i; } }
        const v = bi / (NS - 1), px = pts[bi][0], py = pts[bi][1], tx = tans[bi][0], ty = tans[bi][1];
        let nx = ty, ny = -tx; if (nx < 0) { nx = -nx; ny = -ny; }
        const sf = (x - px) * nx + (y - py) * ny, st = (x - px) * tx + (y - py) * ty;
        if (Math.abs(st) > 1.6) continue;
        const ct = 0.70 + 0.30 * Math.min(1, v / 0.14);
        const bw = (3.5 + 0.9 * Math.sin(v * Math.PI) - 0.50 * Math.exp(-(((v - 0.72) / 0.18) ** 2)) + 0.55 * v * v) * sq * ct;
        const fw = (3.6 + 1.1 * Math.exp(-(((v - 0.28) / 0.25) ** 2)) - 0.45 * Math.exp(-(((v - 0.7) / 0.2) ** 2)) + 0.45 * v * v) * sq * ct;
        if (sf >= -bw && sf <= fw) {
          const u = (sf + bw) / (bw + fw);
          // Cel-shaded cloth torso with crisp hem shadow & waist crease
          let s = u < 0.22 ? 0 : (u > 0.72 && v < 0.76 ? 2 : 1);
          if (v >= 0.88) s = 0; // crisp shirt hem shadow over pants
          else if (v >= 0.66 && v <= 0.76 && u < 0.52) s = 0; // waist fold crease
          putUV(x, y, 2, u, v, s);
        }
      }
      for (let i = 0; i < 8; i++) {
        const t = i / 7, cx = chs[0] * (1 - t) + nck[0] * t, cy = chs[1] * (1 - t) + nck[1] * t;
        for (let y = Math.floor(cy - 2); y <= Math.ceil(cy + 2); y++)
          for (let x = Math.floor(cx - 2); x <= Math.ceil(cx + 2); x++)
            if (Math.hypot(x - cx, y - cy) <= 1.85 && y >= 0 && y < H0 && x >= 0 && x < W0 && pBuf[y * W0 + x] === 0) putUV(x, y, 1, 0.5, t, 0);
      }
    };
    const paintSkirt = (len = 99, from = 0) => {   /* len: 튜닉 · 앞치마처럼 허벅지까지만 오는 자락의 줄 수, from: 앞치마는 앞쪽 폭만 */
      const y0 = Math.round(hip[1] - 1), y1 = Math.round(Math.max(ankL[1], ankR[1]) + 0.5);
      if (y1 <= y0 + 2) return;
      const lag = P.hem_lag || 0;
      for (let y = Math.max(1, y0); y <= Math.min(H0 - 1, y1, y0 + len); y++) {
        const v = (y - y0) / Math.max(1, y1 - y0);
        const lxL = v < 0.5 ? hip[0] * (1 - v * 2) + knL[0] * (v * 2) : knL[0] * (2 - v * 2) + ankL[0] * (v * 2 - 1);
        const lxR = v < 0.5 ? hip[0] * (1 - v * 2) + knR[0] * (v * 2) : knR[0] * (2 - v * 2) + ankR[0] * (v * 2 - 1);
        const flare = 3.2 + 2.2 * Math.pow(v, 1.15);
        const xb = Math.round(Math.min(lxL, lxR, hip[0]) - flare - Math.min(1.4, lag * 0.45) * Math.pow(v, 1.4));
        const xf = Math.round(Math.max(lxL, lxR, hip[0]) + flare * 0.78);
        for (let x = Math.max(1, xb); x <= Math.min(W0 - 1, xf); x++) {
          const u = (x - xb) / Math.max(1, xf - xb), pl = Math.sin(u * Math.PI * 3) * 0.18; if (u < from) continue;
          putUV(x, y, 11, u, v, u + pl > 0.68 ? 2 : u + pl > 0.28 ? 1 : 0);
        }
      }
    };

    const hasSkirt = bottom === "skirt" || top === "robe";
    paintLimb(sh, elL, wrL, 3, 5, 2.2, 1.75, 1.85, true, false);
    paintLimb(hip, knL, ankL, 7, 0, 2.8, 2.25, 1.95, true, true);
    paintLimb(hip, knR, ankR, 8, 0, 2.9, 2.35, 2.05, false, true);
    if (hasSkirt) paintSkirt(); else if (top === "tunic") paintSkirt(8); else if (over === "apron") paintSkirt(8, 0.5);
    paintTorso(P.squash || 1.0);

    const shirtR = r4(L.shirt);
    const overR0 = over ? r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants) : null;
    const ptTop = PT && PT[top] && PT[top].views && PT[top].views.right;
    const ptBot = bottom === "skirt" && PT && PT.skirt && PT.skirt.views && PT.skirt.views.right;
    const ptOver = over && PT && PT[over] && PT[over].views && PT[over].views.right;
    const dcTop = L.topD && ptTop ? designColor(L.topD, ptTop, "f") : null;
    const dcBot = L.bottomD && ptBot ? designColor(L.bottomD, ptBot, "f") : null;
    const dcOver = L.overD && ptOver ? designColor(L.overD, ptOver, "f") : null;
    const sampDC = (dc, pt, u, v, s) => dc(Math.round(14 + u * 12), Math.round(26 + v * 18), s);
    // Sample REAL eb31501 PARTS32 pixel-art texture onto C-curve torso (preserves exact hand-drawn folds, collar, belt, lapels, buttons!)
    const samplePT = (pt, ramp, dc, u, v, y0, hSpan, x0, wSpan) => {
      if (!pt || !pt.rows) return null;
      const sx = Math.round(x0 + u * wSpan), sy = Math.round(y0 + v * hSpan);
      if (sy < 0 || sy >= pt.rows.length || sx < 0 || sx >= pt.rows[sy].length) return null;
      const ch = pt.rows[sy][sx];
      if (ch === ".") return null;
      if (ch >= "0" && ch <= "3") return dc ? dc(sx, sy, +ch) : ramp[+ch];
      return pt.pal ? pt.pal[SYM.indexOf(ch)] : null;
    };
    const shadeCol = (pid, u, v, s) => {
      const si = Math.min(3, Math.max(0, s));
      if (pid === 1) return skin[0];
      if (pid === 5 || pid === 6) return skin[si];
      if (pid === 2) {
        // Real eb31501 torso sprite mapped cleanly onto C-curve (u: 16..25, v: 25..38)
        let col = samplePT(ptTop, shirtR, dcTop, u, v, 25, 13, 16, 9);
        if (!col) col = dcTop ? sampDC(dcTop, ptTop, u, v, si) : shirtR[si];
        // Real eb31501 overlay sprite (vest / apron / overalls)
        if (ptOver) {
          const ox0 = over === "apron" ? 19 : over === "overalls" ? 19 : 16;
          const ow  = over === "apron" ? 8  : over === "overalls" ? 8  : 11;
          const oc = samplePT(ptOver, overR0, dcOver, u, v, 25, 13, ox0, ow);
          if (oc) col = oc;
        }
        // Bold eb31501 rim contrast: outer/back/bottom edge pixels drop cleanly into dark shadow (even on white shirts/aprons!)
        if (si === 0 && !dcTop) {
          if (col === shirtR[3] || col === shirtR[2]) col = shirtR[1];
          else if (col === shirtR[1]) col = shirtR[0];
          else if (overR0 && (col === overR0[3] || col === overR0[2])) col = overR0[1];
          else if (overR0 && col === overR0[1]) col = overR0[0];
        }
        return col;
      }
      if (pid === 3 || pid === 4) {
        const col = dcTop ? sampDC(dcTop, ptTop, u, v, si) : shirtR[si];
        return top === "robe" && v > 0.80 ? "#e2b84a" : col;
      }
      if (pid === 7 || pid === 8) {
        if (top === "tunic" && v < 0.28) return dcTop ? sampDC(dcTop, ptTop, u, v, si) : shirtR[si];
        return pants[si];
      }
      if (pid === 11) {
        if (!hasSkirt && over === "apron" && u > 0.5) return dcOver ? sampDC(dcOver, ptOver, u, 0.6 + v * 0.4, u < 0.6 ? 1 : 2) : overR0[u < 0.6 ? 1 : 2];
        if (top === "tunic" && !hasSkirt) return dcTop ? sampDC(dcTop, ptTop, u, 0.6 + v * 0.4, si) : shirtR[si];
        if (top === "robe") return v > 0.86 ? "#e2b84a" : v < 0.08 ? "#231826" : (dcTop ? sampDC(dcTop, ptTop, u, v, si) : shirtR[si]);
        if (over === "apron" && u > 0.54 && v < 0.80) return dcOver ? sampDC(dcOver, ptOver, u, v, si) : overR0[si];
        return dcBot ? sampDC(dcBot, ptBot, u, v, si) : pants[si];
      }
      return shirtR[si];
    };

    const drawBoot = (ank) => {
      const m0 = MQ.views.right[0].rows;
      for (let by = 52; by <= 55; by++) for (let bx = 15; bx <= 25; bx++) {
        const ch = m0[by][bx]; if (ch === ".") continue;
        const col = ch === "W" ? boots[0] : ch === "X" ? boots[1] : ch === "Y" ? boots[2] : INK;
        set(Math.round(ank[0] + (bx - 19)), Math.round(ank[1] + (by - 52)), col);
      }
    };

    // Pixel-art 4-tone + eb31501 garment-boundary INK contour pass
    if (hasSkirt) { drawBoot(ankL); drawBoot(ankR); }
    for (let y = 1; y < H0 - 1; y++) for (let x = 1; x < W0 - 1; x++) {
      const i = y * W0 + x, pid = pBuf[i];
      if (!pid) continue;
      // Map 0..2 -> 1..3, then deepen outer/bottom rim to 0 (eb31501 4-tone contrast!)
      let si = Math.min(3, sBuf[i] + 1);
      const isBottomRim = !pBuf[i + W0] || (pid === 2 && (pBuf[i + W0] === 7 || pBuf[i + W0] === 8 || pBuf[i + W0] === 11));
      const isBackRim = !pBuf[i - 1] || !pBuf[i + 1];
      if (pid === 2 && (pBuf[i + W0] === 7 || pBuf[i + W0] === 8 || pBuf[i + W0] === 11)) {
        // Crisp eb31501 INK shirt hem separating top from pants/skirt (튜닉은 허리띠)
        set(x, y, top === "tunic" && !hasSkirt && pBuf[i + W0] === 11 ? "#6c4424" : INK);
        continue;
      }
      if ((pid === 8 && pBuf[i - 1] === 7) || ((pid === 7 || pid === 8) && pBuf[i - W0] === 11)) {
        // Crisp eb31501 INK seam between near leg and far leg (그리고 튜닉 자락 밑)
        set(x, y, INK);
        continue;
      }
      // Bold eb31501 outer rim: every edge pixel bordering background drops to deep tone 0 (matches REF_R_WALK crisp dark border!)
      const isOuterEdge = !pBuf[i - 1] || !pBuf[i + 1] || !pBuf[i - W0] || !pBuf[i + W0];
      if (isOuterEdge && (pid === 2 || pid === 7 || pid === 8 || pid === 3 || pid === 11)) si = 0;
      else if (isBottomRim || (isBackRim && si <= 2)) si = Math.max(0, si - 1);
      if (pid === 3 || pid === 7) si = Math.max(0, si - 1);
      set(x, y, shadeCol(pid, uBuf[i], vBuf[i], si));
    }
    if (!hasSkirt) { drawBoot(ankL); drawBoot(ankR); }

    // Render complete eb31501 Head + Face + Hair + Beard + Ears + Horns + Hat + BeastEars into padded temp buffer, then mount on Neck!
    const HPAD = 16, HB = new Buf(W0, H0 + HPAD);
    const hset = (x, y, c) => { const yy = y + HPAD; if (c && x >= 0 && x < W0 && yy >= 0 && yy < H0 + HPAD) HB.set(x, yy, c); };
    const m0 = MQ.views.right[0];
    for (let y = 0; y <= 25; y++) for (let x = 0; x < W0; x++) {
      const ch = m0.rows[y][x]; if (ch === ".") continue;
      if (y === 25 && !(ch >= "0" && ch <= "3")) continue;
      const col = ch >= "0" && ch <= "3" ? skin[+ch] : m0.pal[ch.charCodeAt(0) - 97];
      hset(x, y, col);
    }
    {
      const E = EYES32[L.eyeShape] || EYES32.round, iris = L.eye || "#6a4a30";
      const C = { K: INK, W: "#f4eee4", I: iris, i: darken(iris, 0.4), H: "#ffffff", P: "#1e141a" };
      const brow = L.browColor || darken(L.hair[0], 0.1), BR = BROWS32[L.brow] || BROWS32.flat;
      E[1].forEach((r, dy) => [...r].forEach((ch, dx) => hset(EYE_SX + dx, EYE_Y + dy, C[ch])));
      for (const [dx, dy] of BR[1]) hset(EYE_SX + dx, EYE_Y + dy, brow);
      if (L.lash) hset(EYE_SX - 1, EYE_Y, INK);
      if (L.age === "o") { hset(23, 20, skin[0]); hset(24, 20, skin[0]); hset(24, 23, skin[0]); }
      else if (L.age === "m") hset(21, 18, skin[1]);
      if (L.blush !== false) hset(22, 21, "#e89a8e");
    }
    const hlay = (pt, ramp, fromY = 0) => {
      if (!pt) return;
      for (let y = fromY; y < pt.rows.length; y++) {
        const r = pt.rows[y];
        for (let x = 0; x < r.length; x++) {
          const ch = r[x]; if (ch === ".") continue;
          const col = ch >= "0" && ch <= "3" ? ramp[+ch] : pt.pal[SYM.indexOf(ch)];
          hset(x - 1, y, col);
        }
      }
    };
    const hhead = (rows, x0, y0, dy, spread = 1) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) hset(13 + x0 + x + (x0 + x < 7 ? -spread : spread), y0 + y + 8 + dy, P0[ch]); }));
    const hr4 = r4(L.hair);
    hlay(pHair, hr4, hairFrom);
    hlay(pBeard, hr4);
    if (!BK && L.ears && EARS[L.ears] && !hooded) {
      const E = EARS[L.ears];
      if (E.side) hhead(E.side, E.x.side || 0, E.y, L.ears === "animal" ? -3 : 1, 1);
    }
    if (L.horns) {
      const hs = HORN[L.horns] || HORN.long;
      if (hs.side) hhead(hs.side, 0, hs.y, -3);
    }
    if (pHat) hlay(pHat, r4(L.hatPal || L.shirt));
    else if (hatKey && HATS32[hatKey]) {
      const HH = HATS32[hatKey], HP = { ...HH.pal, ...(L.hatPal ? { 1: L.hatPal[0], 2: L.hatPal[1], 3: L.hatPal[2] } : {}) }, hv = HH.side || HH.down;
      hv.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (HP[ch]) hset(hv.x + 4 + x, hv.y + 5 + y, HP[ch]); }));
    }
    if (BK) {
      // Exact eb31501 Beastkin side ears (hide human ear, draw far ear + near ear / sideEar!)
      for (let y = 16; y <= 21; y++) for (let x = 13; x <= 18; x++) {
        const ch = m0.rows[y][x]; if (ch === "0" || ch === "1") hset(x, y, (x + y) % 3 ? L.hair[1] : L.hair[0]);
      }
      const E = BK.ear, w = E[0].length, h = E.length;
      let P = BK.dark ? { ...furP, h: L.hair[0], H: L.hair[1], j: darken(L.hair[0], 0.25) } : furP;
      const hstamp = (x0, y0, flip, Pp) => E.forEach((r, y) => [...r].forEach((ch, x) => { if (Pp[ch]) hset(flip ? x0 + w - 1 - x : x0 + x, y0 + y, Pp[ch]); }));
      const [sx, sb] = BK.side, far = { ...P, h: L.hair[0], H: L.hair[1], p: L.hair[0] };
      if (!BK.flop) hstamp(sx + 4, sb - h + 2, true, far);
      if (BK.sideEar) {
        const SE = BK.sideEar, Pk = { ...P, k: INK };
        SE.forEach((r, y) => [...r].forEach((ch, x) => { if (Pk[ch]) hset(sx + x, sb - SE.length + 1 + y, Pk[ch]); }));
      } else {
        hstamp(sx, sb - h + 1, BK.flop ? false : true, P);
      }
    }
    let hDeg = Math.max(-12, Math.min(14, (P.spine_up || 0) * 0.35 + (P.head || 0)));
    if (Math.abs(hDeg) < 3.5) hDeg = 0;
    const headAtPx = new Uint8Array(BW * BH);   /* 머리가 놓인 칸: 당겨 쥔 자루 끝은 머리 뒤로 지나간다 */
    const hRad = hDeg * RAD, hCa = Math.cos(hRad), hSa = Math.sin(hRad);
    for (let y = -HPAD; y < H0; y++) for (let x = 0; x < W0; x++) {
      const dx = x - nck[0], dy = y - (nck[1] + 1.5);
      const sx = Math.round(hCa * dx + hSa * dy + 20), sy = Math.round(-hSa * dx + hCa * dy + 24) + HPAD;
      if (sx >= 0 && sx < W0 && sy >= 0 && sy < H0 + HPAD) {
        const cv = HB.px[sy * W0 + sx];
        if (cv >>> 24 && PY + y >= 0 && PY + y < BH && PX + x >= 0 && PX + x < BW) { B.px[(PY + y) * BW + (PX + x)] = cv; headAtPx[(PY + y) * BW + (PX + x)] = 1; }
      }
    }

    // Tool / Prop held in actual moving hand wrR (or pot stir)
    if (WK && prop && prop.gen && WK.grip) {
      if (L.pot) {
        const soupX = fk === "stir0" ? 26 : fk === "stir1" ? 31 : 29;
        const topX = Math.round(wrR[0]), topY = Math.round(wrR[1] - 5), botY = 50;
        const WD = ["#2a2226", "#5c3c24", "#8c5e38", "#b48252"];
        for (let Y = topY; Y <= botY; Y++) {
          const t = (Y - topY) / Math.max(1, botY - topY), cx = Math.round(topX + (soupX - topX) * t);
          if (Y === topY) { set(cx, Y - 1, WD[0]); set(cx + 1, Y - 1, WD[0]); }
          set(cx - 1, Y, WD[0]); set(cx, Y, Y < wrR[1] ? WD[3] : WD[2]); set(cx + 1, Y, WD[1]); set(cx + 2, Y, WD[0]);
        }
        const POT = ["..aaaaaaaaaa..", ".abbbbbbbbbba.", "acddcdcddcddca", "aeeeeeeeeeeeea", ".affffffffffa.", ".agggggggggga.", "..agggggggga..", "...aaaaaaaa..."];
        const PP = { a: "#22201f", b: "#7a7a80", c: "#a8642c", d: "#c8843c", e: "#4a4a50", f: "#3c3c42", g: "#303036" };
        const ox = 22, oy = 56 - POT.length;
        POT.forEach((r, y) => [...r].forEach((ch, x) => { if (PP[ch] && (y >= 3 || Math.abs(ox + x - soupX) > 1)) set(ox + x, oy + y, PP[ch]); }));
        set(soupX - 1, oy + 2, "#e0a458"); set(soupX + 1, oy + 2, "#e0a458");
      } else {
        const headDown = L.prop === "broom", op = prop.rows.map((r, i) => (/[^.]/.test(r) ? i : -1)).filter((i) => i >= 0);
        /* 쥔 자리: 연장 머리가 땅속이나 그림판 밖으로 나가면 그만큼 자루를 당겨 쥔다 (괭이 날 · 빗자루 솔이 보이게) */
        const gx = Math.round(wrR[0]), gy = Math.round(wrR[1]), tot = op[op.length - 1] - op[0], [ux, uy] = WK.dir, low = L.prop === "hoe" ? 51 : 54;
        const reach = Math.min(uy > 0.05 ? (low - gy) / uy : 99, ux > 0.05 ? (BW - PX - 5 - gx) / ux : ux < -0.05 ? (gx + PX - 5) / -ux : 99);
        const butt = Math.max(Math.round(WK.butt || 0), Math.min(tot, Math.round(tot - reach)));
        const py = headDown ? op[0] + Math.min(tot, butt) : op[op.length - 1] - Math.min(tot, butt);
        const xs = [...prop.rows[py]].map((ch, i) => (ch !== "." ? i : -1)).filter((i) => i >= 0), pxc = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : prop.ax;
        const th = Math.atan2(WK.dir[0], -WK.dir[1]) + (headDown ? Math.PI : 0), c = Math.cos(th), sn = Math.sin(th);
        const h = prop.rows.length, R0 = Math.ceil(Math.hypot(h, Math.max(...prop.rows.map((r) => r.length)))) + 2;
        const flipX = L.prop === "hoe";
        for (let dy = -R0; dy <= R0; dy++) for (let dx = -R0; dx <= R0; dx++) {
          const sx = Math.round((flipX ? -1 : 1) * (c * dx + sn * dy) + pxc), sy = Math.round(-sn * dx + c * dy + py);
          if (sy < 0 || sy >= h || sx < 0 || sx >= prop.rows[sy].length) continue; const ch = prop.rows[sy][sx]; if (ch === ".") continue;
          const X = gx + dx, Y = gy + dy; if (Y > 55 || (dx * ux + dy * uy < -2 && headAtPx[(Y + PY) * BW + X + PX])) continue;
          set(X, Y, gp.pal[SYM.indexOf(ch)]);
        }
      }
    } else if (WK && prop && WK.hand) {
      const h = prop.rows.length, w = Math.max(...prop.rows.map((r) => r.length));
      prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== ".") set(Math.round(wrR[0] - w / 2 + x), Math.round(wrR[1] - h / 2 + y), prop.gen ? gp.pal[SYM.indexOf(ch)] : prop.pal[ch]); } });
    }

    // Near Arm + Hand ON TOP of torso & tool handle: seamless shoulder blend (no black cylinder ring!), soft cloth crease on underside
    pBuf.fill(0);
    paintLimb(sh, elR, wrR, 4, 6, 2.25, 1.85, 1.90, false, false);
    const armCreaseCol = over === "vest" ? overR0[0] : shirtR[0];
    for (let y = 1; y < H0 - 1; y++) for (let x = 1; x < W0 - 1; x++) {
      const i = y * W0 + x, pid = pBuf[i];
      if (pid) {
        let si = Math.min(3, sBuf[i] + 1);
        if (!pBuf[i + W0] || !pBuf[i - 1] || (pid === 4 && vBuf[i] >= 0.82)) si = 0;
        else if (pid === 4 && !pBuf[i - W0] && vBuf[i] > 0.15) si = Math.min(3, si);
        set(x, y, shadeCol(pid, uBuf[i], vBuf[i], si));
      } else {
        // Crisp eb31501 INK seam along lower/back edge of forearm & fist (never around shoulder cap!)
        const nUp = pBuf[i - W0], nLt = pBuf[i - 1], nRt = pBuf[i + 1];
        const vUp = vBuf[i - W0], vLt = vBuf[i - 1], vRt = vBuf[i + 1];
        const hasBg = (B.px[(PY + y) * BW + (PX + x)] >>> 24) > 0;
        if (hasBg && ((nUp === 6 || nLt === 6 || nRt === 6) || (nUp === 4 && vUp > 0.24) || (nLt === 4 && vLt > 0.30))) {
          set(x, y, (nUp === 6 || nLt === 6 || nRt === 6 || vUp > 0.34 || vLt > 0.38) ? INK : armCreaseCol);
        }
      }
    }

    // Crisp eb31501 bold continuous outline: 4-neighbor INK + diagonal staircase corner fill on body/limbs so curved crouch backs & sleeves never look thin or faint!
    {
      const srcPx = new Uint32Array(B.px);
      for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) {
        if (srcPx[y * BW + x] >>> 24) continue;
        const n4 = (srcPx[y * BW + x - 1] | srcPx[y * BW + x + 1] | srcPx[(y - 1) * BW + x] | srcPx[(y + 1) * BW + x]) >>> 24;
        // Fill diagonal corners on body (y >= PY + 22) where curved back/knees/sleeves otherwise look faint
        const nD = y >= PY + 22 ? ((srcPx[(y - 1) * BW + x - 1] | srcPx[(y - 1) * BW + x + 1] | srcPx[(y + 1) * BW + x - 1] | srcPx[(y + 1) * BW + x + 1]) >>> 24) : 0;
        if (n4 || nD) B.set(x, y, INK);
      }
    }
  } else if ((view === "down" || view === "up") && (fk === "crouch0" || fk === "crouch1")) {
    // ---- Method B Front/Back Genuine Deep Squat Crouch:
    // Hips drop low (headDrop 9px / 6px), legs genuinely fold to HALF vertical height (6px vs 12px standing!),
    // torso uses REAL eb31501 PARTS32 sprite for 100% identical art style & bold INK outlines!
    B.px.fill(0);
    HOX = HOY = 0;
    const isUp = view === "up", deep = fk === "crouch0";
    const W0 = 40, H0 = 56, N = W0 * H0;
    const pBuf = new Uint8Array(N), sBuf = new Uint8Array(N);
    const uBuf = new Float32Array(N), vBuf = new Float32Array(N);
    const putUV = (x, y, pid, u, v, s) => {
      if (x < 0 || x >= W0 || y < 0 || y >= H0) return;
      const i = y * W0 + x;
      pBuf[i] = pid; uBuf[i] = u; vBuf[i] = v; sBuf[i] = s;
    };
    const headDrop = deep ? 9 : 6; // Genuine deep squat drop! (Standing total h=47 -> Squat h=38!)
    const ty0 = 25 + headDrop;     // 34 (deep) or 31 (half)
    const ty1 = deep ? 46 : 44;    // Torso drops down between bent knees!
    const kneeY = deep ? 47.5 : 46.0; // Knees compressed right above boots (y=52..55)!
    const kneeSpread = deep ? 6.6 : 5.6;
    const hasSkirt = bottom === "skirt" || top === "robe";
    if (BK && !isUp) beastTail([20, ty1 - 2]);
    else if (L.tail && TAIL[L.tail] && !isUp) {
      const T = TAIL[L.tail], rows = T.rows.map((r) => [...r].reverse().join(""));
      rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set(24 + x, ty1 - 5 + y, P0[ch]); }));
    }

    // 1. Folded, genuinely half-height legs (thighs flare horizontally out to splayed knees, tiny tucked shins into boots!)
    const drawLeg = (sgn) => {
      const hipP = [19.5 + sgn * 2.5, ty1 - 1.5];
      const knP  = [19.5 + sgn * kneeSpread, kneeY];
      const ankP = [19.5 + sgn * 4.4, 52.0];
      const segs = [[hipP, knP, 0.0, 0.65, 2.8, 2.7], [knP, ankP, 0.65, 1.0, 2.3, 1.9]];
      for (const [a, b, v0, v1, ra, rb] of segs) {
        const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy + 1e-6;
        for (let y = Math.floor(Math.min(a[1], b[1]) - 4); y <= Math.ceil(Math.max(a[1], b[1]) + 4); y++) {
          for (let x = Math.floor(Math.min(a[0], b[0]) - 4); x <= Math.ceil(Math.max(a[0], b[0]) + 4); x++) {
            const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
            const px = a[0] + t * dx, py = a[1] + t * dy, vv = v0 + t * (v1 - v0);
            const r = ra * (1 - t) + rb * t;
            if (Math.hypot(x - px, y - py) <= r) {
              const u = Math.max(0, Math.min(1, 0.5 + (x - 19.5) / 14));
              let s = 1;
              if (!isUp && vv >= 0.35 && vv <= 0.68 && y <= knP[1]) s = 2; // bright bent knee cap
              else if (y > knP[1] + 0.8 || Math.abs(x - 19.5) < 2.2) s = 0; // deep under-knee shadow
              putUV(x, y, sgn < 0 ? 7 : 8, u, vv, s);
            }
          }
        }
      }
    };
    drawLeg(-1); drawLeg(1);

    // 2. Draped Skirt/Robe pooling low over the compressed bent knees (y = ty1-3 .. 53)
    if (hasSkirt) {
      const sy0 = ty1 - 3, sy1 = 53;
      for (let y = sy0; y <= sy1; y++) {
        const v = (y - sy0) / Math.max(1, sy1 - sy0);
        const hw = 5.8 + 3.6 * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.65) + 0.8 * v - (y === sy1 ? 1 : 0);   /* 맨 아랫줄은 모서리를 굴린다 */
        const x0 = Math.round(19.5 - hw), x1 = Math.round(19.5 + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          const dc = Math.abs(x - 19.5);
          /* s: 0 그늘 · 3 어두운 주름 · 1 제 색 · 2 밝은 데. 정면은 두 무릎이 밝고 사이가 골, 뒷모습은 허리에서 퍼지는 주름 */
          let s = x < 20 && isUp ? 2 : 1;
          if (y === sy1 || x <= x0 + 1 || x >= x1 - 1) s = 3;
          else if (isUp) { const k = Math.round((x - 19.5) / hw * 9); if (k === -5 || k === -1 || k === 4 || k === 7) s = v < 0.3 && k !== -1 ? s : 3; else if (k > -1 && k < 1) s = 1; }
          else if (dc < 1) s = v > 0.35 ? 0 : 3;
          else if (dc < 2.6) s = 3;
          else if (v > 0.2 && v < 0.62 && dc >= 3.2 && dc <= 6.8) s = x < 19.5 || dc < 5 ? 2 : 1;
          else if (v >= 0.62 && Math.abs(dc - 4.6 - v) < 0.6) s = 3;
          putUV(x, y, 11, u, v, s);
        }
      }
    }

    // 3. Shade legs & skirt with true 4-tone eb31501 contrast + Tailor designColor
    const shirtR = r4(L.shirt);
    const overR0 = over ? r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants) : null;
    const ptTop = PT && PT[top] && PT[top].views && PT[top].views[view];
    const ptBot = bottom === "skirt" && PT && PT.skirt && PT.skirt.views && PT.skirt.views[view];
    const ptOver = over && PT && PT[over] && PT[over].views && PT[over].views[view];
    const sideKey = isUp ? "b" : "f";
    const dcTop = L.topD && ptTop ? designColor(L.topD, ptTop, sideKey) : null;
    const dcBot = L.bottomD && ptBot ? designColor(L.bottomD, ptBot, sideKey) : null;
    const dcOver = L.overD && ptOver ? designColor(L.overD, ptOver, sideKey) : null;
    const sampDC = (dc, u, v, s) => dc(Math.round(13 + u * 14), Math.round(26 + v * 18), s);
    const shadeLegSkirt = (pid, u, v, s) => {
      const si = Math.min(3, Math.max(0, s));
      if (pid === 7 || pid === 8) {
        if (top === "tunic" && v < 0.25) return dcTop ? sampDC(dcTop, u, v, si) : shirtR[si];
        return pants[si];
      }
      if (pid === 11) {
        if (top === "robe") return v > 0.88 ? "#e2b84a" : v < 0.10 ? "#231826" : (dcTop ? sampDC(dcTop, u, v, si) : shirtR[si]);
        if (over === "apron" && !isUp && u > 0.24 && u < 0.76 && v < 0.80) return dcOver ? sampDC(dcOver, u, v, si) : overR0[si];
        return dcBot ? sampDC(dcBot, u, v, si) : pants[si];
      }
      return pants[si];
    };

    const drawBootsFB = () => {
      const m0 = MQ.views[view][0].rows;
      for (const [sgn, bx0, bx1] of [[-1, 13, 19], [1, 20, 26]]) {
        for (let by = 52; by <= 55; by++) for (let bx = bx0; bx <= bx1; bx++) {
          const ch = m0[by][bx]; if (ch === ".") continue;
          const col = ch === "W" ? boots[0] : ch === "X" ? boots[1] : ch === "Y" ? boots[2] : INK;
          set(bx + sgn * 1, by, col);
        }
      }
    };
    if (hasSkirt) drawBootsFB();
    for (let y = 1; y < H0 - 1; y++) for (let x = 1; x < W0 - 1; x++) {
      const i = y * W0 + x, pid = pBuf[i];
      if (!pid) continue;
      if ((pid === 7 && pBuf[i + 1] === 8) || (pid === 8 && pBuf[i - 1] === 7)) { set(x, y, INK); continue; }
      let si = Math.min(3, sBuf[i] + 1);
      if (!pBuf[i - 1] || !pBuf[i + 1] || !pBuf[i + W0]) si = 0; // bold dark rim
      else if (sBuf[i] === 0) si = 0;
      else if (pid === 11 && sBuf[i] === 3) si = 1;
      set(x, y, shadeLegSkirt(pid, uBuf[i], vBuf[i], si));
    }
    if (!hasSkirt) drawBootsFB();
    // Crisp under-knee horizontal fold crease right above boots
    if (!isUp && !hasSkirt) {
      for (const kx of [12, 13, 14, 15, 24, 25, 26, 27]) set(kx, Math.round(kneeY + 2), INK);
    }

    // 4. Stamp REAL eb31501 Torso + Sleeves + Overlays (shirt/tunic/robe/vest/apron/overalls) shifted down by headDrop!
    // This guarantees 100% identical eb31501 art style, bold outlines, collar, buttons, belt & folds!
    const stampTorsoPT = (pt, ramp, D, maxY, id) => {
      if (!pt || !pt.rows) return;
      const dc = D ? designColor(D, pt, sideKey) : null;
      for (let sy = 25; sy <= maxY && sy < pt.rows.length; sy++) {
        const dy = sy + headDrop - (deep && sy >= 36 ? 1 : 0); // subtle 1px foreshortening on deep squat
        if (dy >= 52) continue;
        const r = pt.rows[sy];
        for (let sx = 0; sx < r.length; sx++) {
          let ch = r[sx]; if (ch === "." || junk(id, view, sx, sy)) continue;
          if (isUp) ch = backTone(ch, sx - 1, sy, id);
          const col = ch >= "0" && ch <= "3" ? (dc ? dc(sx, sy, +ch) : ramp[+ch]) : pt.pal[SYM.indexOf(ch)];
          set(sx - 1, dy, col);
        }
      }
    };
    // Fill torso base mannequin (y=25..38) shifted down so no gaps behind sleeves/collar
    const m0 = MQ.views[view][0];
    for (let sy = 25; sy <= 38; sy++) {
      const dy = sy + headDrop - (deep && sy >= 36 ? 1 : 0);
      if (dy >= 52) continue;
      for (let sx = 10; sx <= 29; sx++) {
        const ch = m0.rows[sy][sx]; if (ch === ".") continue;
        set(sx, dy, ch >= "0" && ch <= "3" ? skin[+ch] : ch >= "4" && ch <= "6" ? pants[+ch - 4] : m0.pal[ch.charCodeAt(0) - 97]);
      }
    }
    stampTorsoPT(ptTop, shirtR, L.topD, top === "tunic" ? 41 : 39, top);
    if (ptOver) stampTorsoPT(ptOver, overR0, L.overD, over === "apron" ? 41 : 39, over);
    // Crisp INK hem line separating crouched torso from bent legs
    for (let x = 14; x <= 25; x++) set(x, ty1, INK);
    // Compact hands resting near knees/ground on front view
    if (!isUp) {
      const hy = deep ? 48 : 46;
      for (const hx of [14, 25]) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          set(hx + dx, hy + dy, dy === -1 ? skin[3] : dy === 1 ? skin[1] : skin[2]);
        }
        set(hx - 1, hy - 2, INK); set(hx, hy - 2, INK); set(hx + 1, hy - 2, INK);
      }
    }

    // 5. Real eb31501 Head + Eyes + Hair + Beard + Ears + Horns + Hat + BeastEars dropped cleanly by headDrop!
    HOX = 0; HOY = headDrop;
    for (let y = 0; y <= 25; y++) for (let x = 0; x < W0; x++) {
      const ch = m0.rows[y][x]; if (ch === ".") continue;
      if (y === 25 && !(ch >= "0" && ch <= "3")) continue;
      set(x, y, ch >= "0" && ch <= "3" ? skin[+ch] : m0.pal[ch.charCodeAt(0) - 97]);
    }
    if (!isUp) {
      const E = EYES32[L.eyeShape] || EYES32.round, iris = L.eye || "#6a4a30";
      const C = { K: INK, W: "#f4eee4", I: iris, i: darken(iris, 0.4), H: "#ffffff", P: "#1e141a" };
      const stamp = (rows, x0, flip) => rows.forEach((r, dy) => [...(flip ? [...r].reverse().join("") : r)].forEach((ch, dx) => set(x0 + dx, EYE_Y + dy, C[ch])));
      const brow = L.browColor || darken(L.hair[0], 0.1), BR = BROWS32[L.brow] || BROWS32.flat;
      stamp(E[0], EYE_FX[0], false); stamp(E[0], EYE_FX[1], true);
      for (const [dx, dy] of BR[0]) { set(EYE_FX[0] + dx, EYE_Y + dy, brow); set(EYE_FX[1] + 2 - dx, EYE_Y + dy, brow); }
      if (L.lash) { set(EYE_FX[0] - 1, EYE_Y, INK); set(EYE_FX[1] + 3, EYE_Y, INK); }
      if (L.blush !== false) { set(14, 21, "#e89a8e"); set(25, 21, "#e89a8e"); }
    }
    lay(pBeard, r4(L.hair));
    lay(pHair, r4(L.hair), hairFrom);
    if (!BK && L.ears && EARS[L.ears] && (!isUp || L.ears === "animal") && !(hooded && L.ears !== "animal")) {
      const E = EARS[L.ears]; if (E[view]) head(E[view], E.x[view] || 0, E.y, L.ears === "animal" ? -3 : 1, L.ears === "animal" ? 1 : 3);
    }
    if (L.horns) { const hs = HORN[L.horns] || HORN.long; head(hs.down, 0, hs.y, -3); }
    if (pHat) lay(pHat, r4(L.hatPal || L.shirt));
    else if (hatKey && HATS32[hatKey]) {
      const HH = HATS32[hatKey], HP = { ...HH.pal, ...(L.hatPal ? { 1: L.hatPal[0], 2: L.hatPal[1], 3: L.hatPal[2] } : {}) }, hv = HH[view] || HH.down;
      paint(hv.rows, hv.x + 4, hv.y + 5, HP);
    }
    beastEars();
    HOX = HOY = 0;
    if (BK && isUp) beastTail([20, ty1 - 2]);
    else if (L.tail && TAIL[L.tail] && isUp) {
      const T = TAIL[L.tail], rows = T.rows.map((r) => [...r].reverse().join(""));
      rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set(20 + x, ty1 - 3 + y, P0[ch]); }));
    }
    B.outline(INK);
  } else {
  HOX = HOY = 0;
  if (!isCustomAct) {
    lay(pk(top), r4(L.shirt), 0, L.topD, top);
    if (bottom === "skirt") lay(pk("skirt"), r4(L.pants), 0, L.bottomD, "skirt");
    if (over) lay(pk(over), r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants), 0, L.overD, over);
  }
  HOX = HD[0]; HOY = HD[1]; drawHeadTop(); HOX = HOY = 0;
  // ---- 뒷모습 꼬리는 몸 앞
  if (BK && view === "up") beastTail();
  else if (L.tail && TAIL[L.tail] && view === "up") {
    const T = TAIL[L.tail], rows = T.rows.map((r) => [...r].reverse().join(""));
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set(20 + x, 35 + y, P0[ch]); }));
  }
  // ---- 일하는 자세의 연장: 생성 때 쥔 초록 막대의 방향(dir)대로 진짜 연장을 돌려, 막대를 쥔 자리(grip)에 연장의 같은 자리(자루 끝에서 butt칸)를 맞춘다.
  //      머리 실루엣 위로는 그리지 않고(머리 뒤로 지나간다), 마지막에 막대를 쥔 주먹 칸을 다시 얹어 손이 자루를 감싸게 한다
  if (WK && prop && prop.gen) {
    if (WK.grip) {
      const headDown = L.prop === "broom", op = prop.rows.map((r, i) => (/[^.]/.test(r) ? i : -1)).filter((i) => i >= 0);
      const py = headDown ? Math.min(op[op.length - 1], op[0] + Math.round(WK.butt || 0)) : Math.max(op[0], op[op.length - 1] - Math.round(WK.butt || 0));
      const xs = [...prop.rows[py]].map((ch, i) => (ch !== "." ? i : -1)).filter((i) => i >= 0), pxc = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : prop.ax;
      const th = Math.atan2(WK.dir[0], -WK.dir[1]) + (headDown ? Math.PI : 0), c = Math.cos(th), sn = Math.sin(th);
      const h = prop.rows.length, w = Math.max(...prop.rows.map((r) => r.length)), R0 = Math.ceil(Math.hypot(h, w)) + 2, gx = Math.round(WK.grip[0]), gy = Math.round(WK.grip[1]);
      let tipX = gx, tipY = -99;
      if (L.pot) {   // 가마솥 젓기: 고정된 냄비 안쪽(x=24..33, y<=50)으로만 들어가는 깔끔한 나무 국자
        const soupX = fk === "stir0" ? 26 : fk === "stir1" ? 31 : 29;
        const topX = fk === "stir0" ? gx + 1 : fk === "stir1" ? gx - 1 : gx;
        const topY = gy - 5, botY = 50;
        const WD = ["#2a2226", "#5c3c24", "#8c5e38", "#b48252"];
        // 국자 자루 (손잡이 위쪽부터 솥 수면 y=50까지, 솥 밖으로 절대 나가지 않게)
        for (let Y = topY; Y <= botY; Y++) {
          const t = (Y - topY) / (botY - topY);
          const cx = Math.round(topX + (soupX - topX) * t);
          if (Y === topY) {
            set(cx, Y - 1, WD[0]); set(cx + 1, Y - 1, WD[0]);
          }
          set(cx - 1, Y, WD[0]);
          set(cx, Y, Y < gy ? WD[3] : WD[2]);
          set(cx + 1, Y, WD[1]);
          set(cx + 2, Y, WD[0]);
        }
        const POT = ["..aaaaaaaaaa..", ".abbbbbbbbbba.", "acddcdcddcddca", "aeeeeeeeeeeeea", ".affffffffffa.", ".agggggggggga.", "..agggggggga..", "...aaaaaaaa..."];
        const PP = { a: "#22201f", b: "#7a7a80", c: "#a8642c", d: "#c8843c", e: "#4a4a50", f: "#3c3c42", g: "#303036" };
        const ox = 22, oy = 56 - POT.length;
        // 뒤쪽 테두리와 국물(0~2줄)은 국자 뒤로, 앞쪽 솥 벽(3~7줄)은 국자 앞으로 그려 솥 안에 담긴 입체감
        POT.forEach((r, y) => [...r].forEach((ch, x) => {
          if (!PP[ch]) return;
          if (y >= 3 || (y === 2 && (x <= 1 || x >= 12))) set(ox + x, oy + y, PP[ch]);
          else if (y <= 1) {
            const pxX = ox + x, pxY = oy + y;
            if (Math.abs(pxX - soupX) > 1) set(pxX, pxY, PP[ch]);
          } else if (y === 2 && Math.abs(ox + x - soupX) > 1) {
            set(ox + x, oy + y, PP[ch]);
          }
        }));
        // 국자가 국물에 닿는 지점의 잔물결 하이라이트
        set(soupX - 1, oy + 2, "#e0a458");
        set(soupX + 1, oy + 2, "#e0a458");
      } else {
        const flipX = L.prop === "hoe";
        for (let dy = -R0; dy <= R0; dy++) for (let dx = -R0; dx <= R0; dx++) {
          const sx = Math.round((flipX ? -1 : 1) * (c * dx + sn * dy) + pxc), sy = Math.round(-sn * dx + c * dy + py);
          if (sy < 0 || sy >= h || sx < 0 || sx >= prop.rows[sy].length) continue; const ch = prop.rows[sy][sx]; if (ch === ".") continue;
          const X = gx + dx, Y = gy + dy;
          if (Y > 55) continue;   // 땅 밑
          const hy0 = Y - HD[1];   // 서 있는 머리 실루엣(0~24줄)을 hd만큼 옮긴 자리만 머리다 (들어 올린 팔은 아니다)
          if (hy0 >= 0 && hy0 < 25 && X >= 0 && X < 40 && MQ.views.right[0].rows[hy0][X] !== "." && !(WK.fistSet || (WK.fistSet = new Set(WK.fist.map(([a, b]) => a + "," + b)))).has(X + "," + Y)) continue;   // 머리 뒤로
          set(X, Y, gp.pal[SYM.indexOf(ch)]);
          if (Y > tipY) { tipY = Y; tipX = X; }
        }
      }
      for (const [x, y] of WK.fist || []) { const ch = M.rows[y][x]; if (ch !== ".") set(x, y, mqc(ch)); }
    } else if (WK.hand) {   // 막대 없는 자세(책 읽기 등): 손 자리에 물건을 그대로
      const h = prop.rows.length, w = Math.max(...prop.rows.map((r) => r.length));
      prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== ".") set(WK.hand[0] - Math.floor(w / 2) + x, WK.hand[1] - Math.floor(h / 2) + y, gp.pal[SYM.indexOf(ch)]); } });
    }
  }
  // ---- 손에 든 것 (손 자리는 마네킹 프레임마다)
  // 옆모습에서 든 것의 주먹: 마네킹의 그 손 둘레 피부 칸을 다시 얹는다
  const fistSide = () => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.hypot(dx, dy) > 2.2) continue; const x = hand[0] + dx, y = hand[1] + dy; if (y < 0 || y >= 56 || x < 0 || x >= 40) continue; const ch = M.rows[y][x]; if (ch >= "0" && ch <= "3") set(x, y, mqc(ch)); } };
  if (slung) { carrySide(); fistSide(); }
  else if (!WK && view === "down" && /^r/.test(String(fk))) fistSide();   // 정면 달리기: 배 앞으로 흔든 주먹이 서 있는 모양 옷에 가리지 않게
  if (prop && !slung && !WK && (view === "down" || (view === "right" && (prop.gen || (dir === "right" && !prop.back))))) { drawProp(false); if (!prop.gen) { set(hand[0], hand[1], skin[2]); set(hand[0] + 1, hand[1], skin[2]); } else if (view === "right" || /^r/.test(String(fk))) fistSide(); else if ((prop.back || TOOLS.has(L.prop)) && view === "down") { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(hand[0] + dx, hand[1] + dy, dy === 1 || dx === 1 ? skin[0] : skin[1]); } }   // 정면: 긴 자루 위에 주먹을 다시 얹는다
  B.outline(INK);
  }

  // ---- 키 작은 종족: 허벅지 네 줄을 빼고 윗몸을 내린다
  if (L.short && G) {   /* 걸음은 다리가 비스듬하니 한 줄 걸러 뺀다: 이어진 네 줄을 빼면 다리가 끊긴다 */
    const px = B.px.slice(), cut = view === "right" ? (G.run ? [39, 41, 43, 45] : [44, 46, 48, 50]) : [44, 46, 47, 49], dy = G.run ? G.dy : 0; B.px.fill(0);
    let Y = BH - 1; for (let y = BH - 1; y >= 0; y--) { if (cut.includes(y - PY - dy)) continue; for (let x = 0; x < BW; x++) B.px[Y * BW + x] = px[y * BW + x]; Y--; }
  } else if (L.short) { const px = B.px.slice(); B.px.fill(0); for (let y = 4; y < BH; y++) { const sy = y <= 45 + PY ? y - 4 : y; for (let x = 0; x < BW; x++) B.px[y * BW + x] = px[sy * BW + x]; } }
  // 공격 베기 궤적 & 마법 시전 이펙트 (pixelfx MIT by Patch, agent-sprite-forge fx_pixelfx.py로 추출·팔레트 스냅)
  if (WK && fk === "atk2") {
    const hasWpn = !!L.prop;
    const sc = L.slashCol;
    const ramp = sc ? { 1: darken(sc, 0.38), 2: sc, 3: lighten(sc, 0.48), 4: "#ffffff" } : { 1: "#2a2226", 2: "#667890", 3: "#a8bdd4", 4: "#f4f8fc" };
    if (hasWpn) {
      const PFX_SLASH = ["..........4...............", "..........3.444444........", ".........333333334444.....", "......323..233332334444...", "...............222234444..", "..................233444..", "...................333444.", "...................333444.", "....................33444.", "....................33444.", "....................3344..", "....................3444..", "..................23344...", "..................23443...", "..................34443...", ".................44332....", "................44333.....", "...................4......", "..................4.......", ".........................."];
      const ox = 25, oy = 16;
      PFX_SLASH.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(ox + x, oy + y, c); } });
    } else {
      const PFX_PUNCH = ["..34.", "...34", "....4", "...34", "..34."];
      PFX_PUNCH.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(31 + x, 29 + y, c); } });
    }
  }
  if (WK && typeof fk === "string" && fk.startsWith("cast")) {
    const mc = L.castCol || "#a87ce8", mcHi = lighten(mc, 0.55), mcDk = darken(mc, 0.35);
    const ramp = { 1: mcDk, 2: mc, 3: mcHi, 4: "#ffffff" };
    const hasStaff = !!L.prop;
    const fx = fk === "cast0" ? (hasStaff ? 26 : 32) : fk === "cast2" ? (hasStaff ? 38 : 36) : (hasStaff ? 52 : 36);
    const fy = fk === "cast0" ? (hasStaff ? 7 : 32) : fk === "cast2" ? (hasStaff ? 4 : 23) : (hasStaff ? 16 : 30);
    if (fk === "cast0") {
      const PFX_CHARGE = ["..3..", ".343.", "34443", ".343.", "..3.."];
      PFX_CHARGE.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(fx - 2 + x, fy - 2 + y, c); } });
      for (const [dx, dy] of [[4,0],[-4,0],[0,4],[0,-4]]) set(fx + dx, fy + dy, mc);
    } else if (fk === "cast2") {
      if (!hasStaff) {
        const T1_FLARE = ["...2...","..232..",".23432.","2344432",".23432.","..232..","...2..."];
        T1_FLARE.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(33 - 3 + x, 24 - 3 + y, c); } });
      } else {
      const PFX_BURST = [".....4444444.....", "....44......4....", "..44....4....44..", "..4.....33....4..", ".4...333333....4.", "4....34332333..34", "4....33332333...4", "4...322333333...4", "4..443333323234.4", "4...3443343334..4", "4...333333333...4", "43...3222223....3", ".4......2......4.", "................."];
      const ox = fx - Math.floor(PFX_BURST[0].length / 2), oy = fy - Math.floor(PFX_BURST.length / 2);
      PFX_BURST.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(ox + x, oy + y, c); } });
      }
    } else {
      const PFX_REL = [
        "..23..........",
        ".2343...32....",
        "2344432..43...",
        ".2343...2.....",
        "..23.........."
      ];
      PFX_REL.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ramp[r[x]]; if (c) set(fx - 2 + x, fy - 2 + y, c); } });
    }
  }
  if (dir === "left") { const F = new Buf(BW, BH); F.blit(B, 0, 0, true); return F; }
  return B;
}

// ------------------------------------------------------------ 그리기 (MQ32가 없을 때: 예전 코드 마네킹)
// 연장 그림에 같이 그려진 손(붉은 주황 살색 덩어리)을 뺀다: 손은 마네킹의 주먹이 맡는다.
// 손이 있던 줄(손 칸 위아래 두 줄까지)에서는 이웃 줄의 자루 폭 밖 칸을 지우고, 자루 폭 안의 빈칸·손 칸은 위나 아래 자루 칸의 색으로 잇는다. 외곽선은 게임이 다시 두른다
const CLEAN = new Map(), TOOLS = new Set(["hoe", "pitchfork", "hammer", "axe", "ladle", "broom", "staff", "sword", "spear", "rod"]);
function cleanProp(gp, id) {
  if (!TOOLS.has(id)) return gp;
  let c = CLEAN.get(gp); if (c) return c;
  const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const strong = gp.pal.map((h) => { const [r, g, b] = hx(h); return r >= 120 && g > 0 && b / g >= 0.68 && r - g >= 50; });
  const weak = gp.pal.map((h) => { const [r, g, b] = hx(h); return r >= 85 && g > 0 && b / g >= 0.6 && r - g >= 35; });
  const R = gp.rows.map((r) => [...r]), H = R.length;
  const sym = (ch) => SYM.indexOf(ch);
  const handRow = new Array(H).fill(false);
  R.forEach((r, y) => r.forEach((ch) => { if (ch !== "." && strong[sym(ch)]) for (let d = -2; d <= 2; d++) if (y + d >= 0 && y + d < H) handRow[y + d] = true; }));
  if (!handRow.some(Boolean)) { CLEAN.set(gp, gp); return gp; }
  const span = (y) => { const xs = R[y].map((ch, x) => (ch !== "." ? x : -1)).filter((x) => x >= 0); return xs.length ? [xs[0], xs[xs.length - 1]] : null; };
  for (let y0 = 0; y0 < H; y0++) {
    if (!handRow[y0] || (y0 > 0 && handRow[y0 - 1])) continue;
    let y1 = y0; while (y1 + 1 < H && handRow[y1 + 1]) y1++;
    // 위아래에서 손이 아닌 가장 가까운 자루 줄(폭이 반대쪽보다 확 넓은 줄 — 코등이·도끼날 — 은 건너뛴다)
    const find = (y, dir, maxW) => { for (let yy = y; yy >= 0 && yy < H; yy += dir) { if (handRow[yy]) continue; const q = span(yy); if (q && q[1] - q[0] <= maxW) return [yy, q]; } return null; };
    const a0 = find(y0 - 1, -1, 99), b0 = find(y1 + 1, 1, 99);
    const wA = a0 ? a0[1][1] - a0[1][0] : 99, wB = b0 ? b0[1][1] - b0[1][0] : 99;
    const A = wA > wB + 2 ? find(y0 - 1, -1, wB + 2) : a0, B = wB > wA + 2 ? find(y1 + 1, 1, wA + 2) : b0;
    if (!A && !B) continue;
    const [yA, sA] = A || B, [yB, sB] = B || A;
    for (let y = y0; y <= y1; y++) {
      const t = yB === yA ? 0 : (y - yA) / (yB - yA), lo = Math.round(sA[0] + t * (sB[0] - sA[0])), hi = Math.round(sA[1] + t * (sB[1] - sA[1]));
      while (R[y].length <= hi) R[y].push(".");
      for (let x = 0; x < R[y].length; x++) {
        const ch = R[y][x];
        if (x < lo || x > hi) { R[y][x] = "."; continue; }
        if (ch === "." || weak[sym(ch)]) {   // 같은 자리(왼쪽 끝에서 같은 칸)의 위·아래 자루 색
          const k = x - lo, ca = R[yA][sA[0] + k], cb = R[yB][sB[0] + k];
          R[y][x] = ca && ca !== "." && !weak[sym(ca)] ? ca : cb && cb !== "." ? cb : ".";
        }
      }
    }
  }
  c = { ...gp, rows: R.map((r) => r.join("")) }; CLEAN.set(gp, c); return c;
}
// 긴 들것의 쥐는 칸: 생성 때 적은 ax는 실제 자루보다 옆에 있어(그림을 다듬으며 폭이 줄었다) 손에서 떠 보였다. 쥐는 줄(ay)의 칠한 칸 가운데로
function gripX(gp) { const r = gp.rows[Math.min(gp.ay, gp.rows.length - 1)] || ""; let s = 0, n = 0; for (let x = 0; x < r.length; x++) if (r[x] !== ".") { s += x; n++; } return n ? Math.round(s / n) : gp.ax; }
// 생성 연장을 그리기용으로: 짧은 연장(망치·국자)은 자루 끝에서 세 칸 위를 쥔다 (생성 때 적은 ay는 지운 손 자리라 얼굴 높이로 떠올랐다)
function gpProp(gp, id) {
  let ay = gp.ay;
  if (TOOLS.has(id) && !gp.long) { const op = gp.rows.map((r, i) => (/[^.]/.test(r) ? i : -1)).filter((i) => i >= 0); const len = op[op.length - 1] - op[0]; ay = Math.min(op[op.length - 1] - 3, op[0] + 11 + Math.max(0, Math.round((len - 22) / 2))); }   // 늘어뜨린 머리가 발목 위에 오게
  return { rows: gp.rows, ax: gp.long || TOOLS.has(id) ? gripX({ ...gp, ay }) : gp.ax, ay, back: gp.long, gen: true, hang: TOOLS.has(id) && !gp.long };   // hang: 걸을 땐 머리를 아래로 늘어뜨려 든다
}
function personFrame32(L, dir, frame) {
  const R = typeof window !== "undefined" ? window : globalThis;
  if (R.MQ32 && L.parts !== false) return personFrameMQ(L, dir, frame, R.MQ32, R.PARTS32 || null);
  if (/^[wr][0-7]$/.test(frame)) frame = [1, 1, 0, 0, 3, 3, 0, 0][+frame[1]];   // 새 마네킹이 없으면 예전 네 컷으로
  const OX = 4, OY = 8, B = new Buf(40, 56), view = dir === "left" || dir === "right" ? "side" : dir;
  const pal = {
    s: L.skin[1], S: L.skin[2], k: L.skin[0], h: L.hair[1], H: L.hair[2], j: L.hair[0],
    c: L.shirt[1], C: L.shirt[2], d: L.shirt[0], p: L.pants[1], P: L.pants[2], q: L.pants[0],
    b: L.boots ? L.boots[1] : "#5a3e30", B: L.boots ? L.boots[0] : "#3a2620", F: lighten(L.boots ? L.boots[1] : "#5a3e30", 0.3),
    g: lighten(L.hair[2], 0.35), w: "#ffffff", I: darken(L.eye || "#3e5a86", 0.45), e: INK, i: L.eye || "#3e5a86", r: "#e89a8e", m: "#9a5048",
    t: L.belt || "#5a3a28", y: "#d8b45a", W: lighten(L.shirt[2], 0.45), N: darken(L.shirt[0], 0.25),
    v: L.vest ? L.vest[1] : null, V: L.vest ? L.vest[2] : null, u: L.vest ? L.vest[0] : null,
    a: L.apron ? L.apron[1] : null, A: L.apron ? L.apron[2] : null, z: L.apron ? L.apron[0] : null,
    o: L.hornColor || "#e6dcc0", O: darken(L.hornColor || "#a8987a", L.hornColor ? 0.3 : 0), x: L.markColor || darken(L.skin[0], 0.25), X: lighten(L.markColor || L.skin[1], 0.25),
  };
  const step = frame === 1 ? 1 : frame === 3 ? -1 : 0, bob = step ? -1 : 0;
  const sh = L.short ? 4 : 0; // 키 작은 종족: 다리가 짧고 윗몸이 그만큼 내려온다
  const put = (x, y, ch) => { if (ch && ch !== "." && pal[ch]) B.set(x + OX, y + OY, pal[ch]); };
  const U = (x, y, ch) => put(x, y + bob + sh, ch); // 윗몸: 걸을 때 오르내리고, 짧은 종족은 내려온다
  const tmpl = (rows, ox, oy, f = U) => rows.forEach((r, y) => [...r].forEach((ch, x) => f(x + ox, y + oy, ch)));
  const paint = (rows, ox, oy, P) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) B.set(x + ox + OX, y + oy + bob + sh + OY, P[ch]); }));
  const span = (y, x0, x1, chs) => { for (let x = x0; x <= x1; x++) U(x, y, chs(x, x0, x1)); };
  const tone3 = (L0, B0, D0) => (x, x0, x1) => (x === x0 ? L0 : x === x1 || x === x1 - 1 && x1 - x0 > 6 ? D0 : B0);
  const top = L.top || "shirt", over = L.over || null, bottom = top === "robe" ? "robe" : L.bottom || "pants";
  const style = HAIR[L.hairStyle32 || L.hairStyle || "short"] ? L.hairStyle32 || L.hairStyle || "short" : "short";
  const prop = L.prop && PROPS32[L.prop] ? PROPS32[L.prop] : null, hatKey = L.hat32 || L.hat;
  // ---- Gemini 조각 (game/parts32.js의 PARTS32): 있으면 머리카락·수염·얼굴·옷을 조각으로, 없으면 아래의 코드 그림으로
  const PT = (typeof window !== "undefined" ? window : globalThis).PARTS32 || null, pv = view === "side" ? "right" : view;
  const part = (id) => (PT && L.parts !== false && id && PT[id] && PT[id].views[pv] ? PT[id].views[pv] : null);
  const pTop = part(top), pSkirt = bottom === "skirt" ? part("skirt") : null, pOver = over ? part(over) : null;
  const pHair = hatKey === "hood" ? null : part(L.hairStyle32 || "short"), pBeard = L.beard ? part(L.beardPart || "beard") : null, pFace = part(L.face);

  // ---- 꼬리·뒤로 멘 것 (몸 뒤)
  if (L.tail && TAIL[L.tail] && view !== "up") { const T = TAIL[L.tail]; tmpl(view === "side" ? T.rows : T.rows.map((r) => [...r].reverse().join("")), view === "side" ? 4 : 21, T.y); }
  if (prop && prop.back && view === "up") paint(prop.rows, 22 - prop.ax, 26 - prop.ay, prop.pal);
  if (prop && prop.back && view === "side") paint(prop.rows, 16 + step - prop.ax, 29 - prop.ay, prop.pal); // 긴 것(지팡이·검·괭이)은 옆모습에서 몸 뒤로: 얼굴을 가리지 않게
  if (style === "pony" && view === "side" && hatKey !== "hood") tmpl(HAIR.pony.extra.side, HX - 3, HAIR.pony.extra.y.side);

  // ---- 다리·신발 (아래 몸은 오르내리지 않는다)
  const legTop = 30, footY = 47, legX = view === "side" ? null : [10, 17];
  const boot = (x0, y0, w) => { for (let x = x0; x < x0 + w; x++) { put(x, y0, x === x0 + 1 ? "F" : "b"); put(x, y0 + 1, x === x0 ? "b" : "b"); put(x, y0 + 2, "B"); } };
  if (view === "side") {
    const legs = step === 0 ? [[13, "q", 0], [14, "p", 0]] : [[13 - 3 * step, "q", 0], [13 + 3 * step, "p", 0]];
    for (const [x0, tone] of legs) {
      if (bottom !== "robe") for (let y = legTop + sh; y < footY - 2; y++) for (let x = x0; x < x0 + 5; x++) put(x, y, bottom === "skirt" && y < 38 + sh ? null : tone === "q" ? "q" : x === x0 ? "P" : x === x0 + 4 ? "q" : "p");
      boot(x0, footY - 2, 7);
    }
  } else {
    const lift = (side) => (step === 0 ? 0 : (view === "down" ? side === step : side !== step) ? 2 : 0);
    for (const [x0, side] of [[legX[0], 1], [legX[1], -1]]) {
      const l = lift(side);
      if (bottom !== "robe") for (let y = legTop + sh; y < footY - 2 - l; y++) for (let x = x0; x < x0 + 5; x++) put(x, y, bottom === "skirt" && y < 38 + sh ? null : x === x0 && side > 0 ? "P" : x === x0 + 4 ? "q" : bottom === "skirt" ? "q" : "p");
      boot(side > 0 ? x0 - 1 : x0, footY - 2 - l, 6);
    }
    if (bottom === "pants") for (let y = legTop + sh; y < legTop + 4 + sh; y++) for (let x = 15; x <= 16; x++) put(x, y, "q"); // 가랑이
  }

  // ---- 몸통 (윗옷) · 허리띠
  const torso = view === "side" ? [11, 20] : [9, 22];
  for (let y = 17; y <= 29; y++) {
    const [x0, x1] = y === 17 ? [torso[0] + 1, torso[1] - 1] : y >= 25 ? [torso[0] + 1, torso[1] - (view === "side" ? 0 : 1)] : torso;
    span(y, x0, x1, (x) => (x === x0 ? "C" : x === x1 ? "d" : (x === x0 + 1 && y < 21) ? "C" : "c"));
  }
  if (view !== "side") { for (const y of [21, 24, 27]) U(view === "down" ? 12 : 13, y, "N"); U(19, 22, "N"); U(19, 26, "N"); } // 옷 주름
  else { U(13, 22, "N"); U(13, 26, "N"); }
  // 깃·목
  if (view === "down") {
    if (top === "shirt") { for (const [x, y, ch] of [[13, 17, "W"], [14, 17, "k"], [15, 17, "s"], [16, 17, "s"], [17, 17, "k"], [18, 17, "W"], [14, 18, "W"], [15, 18, "k"], [16, 18, "k"], [17, 18, "W"], [15, 19, "d"], [16, 19, "N"]]) U(x, y, ch); for (const y of [21, 24]) U(16, y, "y"); }
    else if (top === "tunic") { for (const [x, y, ch] of [[14, 17, "k"], [15, 17, "s"], [16, 17, "s"], [17, 17, "k"], [15, 18, "k"], [16, 18, "k"]]) U(x, y, ch); for (let x = 13; x <= 18; x++) U(x, 19, x === 13 || x === 18 ? "W" : null); }
    else { for (const [x, y, ch] of [[14, 17, "k"], [15, 17, "s"], [16, 17, "k"], [15, 18, "k"]]) U(x, y, ch); for (let y = 18; y <= 29; y++) { U(15, y, y > 18 ? "y" : null); U(16, y, "N"); } }
  } else if (view === "side") { U(18, 17, "k"); U(19, 17, top === "shirt" ? "W" : "c"); U(18, 18, top === "shirt" ? "W" : "c"); }
  else for (let x = 13; x <= 18; x++) U(x, 17, top === "shirt" ? "W" : "c");
  // 허리띠 (로브는 허리끈)
  for (let x = torso[0] + 1; x <= torso[1] - (view === "side" ? 0 : 1); x++) U(x, 29, top === "robe" ? (x % 3 === 0 ? "y" : "t") : "t");
  if (view === "down" && top !== "robe") { U(15, 29, "y"); U(16, 29, "y"); }
  // 튜닉 자락·치마·로브 자락
  const hemTo = top === "tunic" ? 34 : 0;
  if (top === "tunic") for (let y = 30; y <= hemTo; y++) { const x0 = torso[0] + (view === "side" ? 0 : 1), x1 = torso[1] - (view === "side" ? 0 : 1) + (y - 30 > 2 ? 0 : 0); span(y, x0, x1, (x) => (y === hemTo ? "d" : x === x0 ? "C" : x === x1 ? "d" : "c")); }
  if (bottom === "skirt" && !pSkirt) for (let y = 30; y <= 38; y++) { const g = Math.floor((y - 30) / 3), x0 = torso[0] + 1 - g - (view === "side" ? 0 : 0), x1 = torso[1] - (view === "side" ? 0 : 1) + g; span(y, x0, x1, (x) => (y === 38 ? "q" : x === x0 ? "P" : x === x1 ? "q" : (x - x0) % 4 === 3 ? "q" : "p")); }
  if (bottom === "robe" && !pTop) for (let y = 30; y <= 45; y++) {
    const g = Math.floor((y - 30) / 4), x0 = (view === "side" ? 11 : 10) - g, x1 = (view === "side" ? 20 : 21) + g;
    span(y, x0, x1, (x) => (y >= 44 ? (x % 2 ? "y" : "d") : x === x0 ? "C" : x === x1 ? "d" : view === "down" && (x === 15 || x === 16) ? (x === 15 ? "y" : "N") : (x - x0) % 5 === 4 ? "N" : "c"));
  }
  if (bottom === "robe") { const fx = view === "side" ? [[14 + 2 * step, 7]] : [[11, 5], [17, 5]]; for (const [x0, w] of fx) for (let x = x0; x < x0 + w; x++) { put(x, 46, "b"); put(x, 47, "B"); } }

  // ---- 덧옷
  if (over === "apron" && !pOver) {
    if (view === "down") { for (let y = 18; y <= 38; y++) { const x0 = y < 23 ? 12 : 11, x1 = y < 23 ? 19 : 20; span(y, x0, x1, (x) => (y === 18 ? "A" : y === 38 ? "z" : x === x0 ? "A" : x === x1 ? "z" : y === 31 && x > x0 + 1 && x < x1 - 1 ? "z" : "a")); } for (const y of [17]) { U(12, y, "z"); U(19, y, "z"); } }
    else if (view === "side") for (let y = 18; y <= 38; y++) { U(20, y, "a"); U(21, y, y > 22 ? "z" : null); }
    else for (let x = 10; x <= 21; x++) U(x, 28, "z");
  }
  if (over === "vest" && !pOver) {
    if (view === "down") for (let y = 18; y <= 29; y++) { for (const [x0, x1] of [[9, 13], [18, 22]]) span(y, x0, x1, (x) => (x === x0 ? "V" : x === x1 ? "u" : "v")); if (y === 21 || y === 25) U(13, y, "y"); }
    else if (view === "up") for (let y = 18; y <= 29; y++) span(y, 9, 22, (x) => (x === 9 ? "V" : x === 22 ? "u" : "v"));
    else for (let y = 18; y <= 29; y++) span(y, 11, 16, (x) => (x === 11 ? "V" : x === 16 ? "u" : "v"));
  }
  if (over === "overalls" && !pOver) {
    if (view === "down") { for (let y = 17; y <= 21; y++) { U(12, y, "p"); U(19, y, "p"); } for (let y = 22; y <= 29; y++) span(y, 11, 20, (x) => (x === 11 ? "P" : x === 20 ? "q" : "p")); U(12, 22, "y"); U(19, 22, "y"); }
    else if (view === "up") { for (let y = 17; y <= 27; y++) { U(12 + Math.floor((y - 17) / 3), y, "p"); U(19 - Math.floor((y - 17) / 3), y, "p"); } for (let x = 10; x <= 21; x++) { U(x, 28, "p"); U(x, 29, "p"); } }
    else { for (let y = 22; y <= 29; y++) for (let x = 16; x <= 20; x++) U(x, y, x === 20 ? "q" : "p"); for (let y = 17; y <= 21; y++) U(17, y, "p"); }
  }

  // ---- 팔: 소매(윗옷 따라) · 손
  let sleeve = top === "shirt" ? 23 : 27; const wide = top === "robe";
  const arm = (x0, dy, near, w = 3) => {
    for (let y = 18 + dy; y <= 30 + dy; y++) for (let x = x0 - (wide && y > 23 + dy && near ? 1 : 0); x < x0 + w + (wide && y > 23 + dy ? 1 : 0); x++) {
      const hand = y >= 28 + dy, bare = y > sleeve + dy && !hand;
      U(x, y, hand ? (near ? (y === 28 + dy && x === x0 ? "S" : "s") : "k") : bare ? (near ? "s" : "k") : y === sleeve + dy ? "W" : near ? (x === x0 ? "C" : "c") : "d");
    }
  };
  if (view === "side") arm(15 + step, 0, true, 4);
  else if (view === "down") { arm(6, -step, true); arm(23, step, false); }
  else { arm(6, step, true); arm(23, -step, false); }

  // ---- 목·머리·머리카락·얼굴
  for (let y = 15; y <= 16; y++) for (let x = 14; x <= 17; x++) U(view === "side" ? x - 1 : x, y, x === 17 ? "k" : "s");
  tmpl(HEAD[view], HX, HY);
  const hooded = hatKey === "hood";
  const HS = HAIR[style];
  if (!pHair && (!hooded || L.ears === "animal")) {
    if (HS.extra && HS.extra[view] && HS.extra[view].length && view !== "side") tmpl(HS.extra[view], HX, HS.extra.y[view]);
    if (HS.extra && view === "side" && style === "bun") tmpl(HS.extra.side, HX, HS.extra.y.side);
    tmpl(HS[view], HX, 2);
  }
  if (view !== "up" && !pFace) {
    for (const [x, y, ch] of FACE[view]) U(x + HX, y, ch);
    if (L.blush !== false) for (const [x, y] of BLUSH[view]) U(x + HX, y, "r");
  }
  if (L.beard && view !== "up" && !pBeard) tmpl(view === "side"
    ? ["......hhhhhhh.", "......hhhmmhh.", ".......hhhhhh.", "........hhhhh.", ".........hhhh.", "..........hj.."]
    : ["hh..........hh", "hhh........hhh", "hhhhh.mm.hhhhh", ".hhhhhhhhhhhh.", ".hhhhhhhhhhhj.", "..hhhhhhhhhj..", "...jhhhhhhj...", ".....jhhj....."], HX, view === "side" ? 12 : 11);
  if (pFace || pTop || pSkirt || pOver || pBeard || pHair) {
    // 조각 겹치기: 명암 등급(0~3)은 그 사람의 색 램프로, 다른 글자는 조각의 원래 색. 조각 판은 42칸(판 40칸 양옆 한 칸씩)
    const r4 = (r) => [darken(r[0], 0.25), r[0], r[1], r[2]];
    const SYM = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lay = (pt, ramp, dy, sway = 0, keep = null) => {
      if (pt.erase) pt.erase.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === "x") { const X = x - 1, Y = y + dy; if (X >= 0 && Y >= 0 && X < B.w && Y < B.h) B.px[Y * B.w + X] = 0; } });
      pt.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === "." || (keep && !keep(x, y))) continue; const col = ch >= "0" && ch <= "3" ? ramp[+ch] : pt.pal[SYM.indexOf(ch)]; B.set(x - 1 + (sway && y >= 46 ? sway : 0), y + dy, col); } });
    };
    const up = bob + sh, sway = view === "side" ? step : 0;   // 윗몸은 걸음에 맞춰 오르내리고, 옆모습 로브 자락은 걸음 쪽으로
    if (pFace) {
      lay(pFace, r4(L.skin), up);   // 얼굴 생김새(머리 모양·명암·주름)는 조각, 눈·눈썹·입은 또렷하게 코드로 (작은 칸에서 조각의 이목구비는 뭉개진다)
      for (const [x, y, ch] of FACE[view]) U(x + HX, y, ch);
      if (L.blush !== false) for (const [x, y] of BLUSH[view]) U(x + HX, y, "r");
    }
    if (pTop) lay(pTop, r4(L.shirt), up, top === "robe" ? sway : 0);
    if (pSkirt) lay(pSkirt, r4(L.pants), up);
    if (pOver) lay(pOver, r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants), up);
    if (view === "side") {
      // 옆모습은 겹치는 순서를 정한다: 머리카락(어깨 아래 앞쪽 가닥은 잘라 몸 뒤로) → 가까운 팔(윗옷 색 긴소매로 다시) → 수염(턱 아래 가슴 위까지)
      //  조각마다 마네킹 위에서 따로 생성해서, 팔·앞치마·수염·앞머리가 같은 칸을 두고 뒤섞이던 것
      if (pHair) lay(pHair, r4(L.hair), up, 0, (x, y) => y <= 24 || x <= 21);
      sleeve = 27; arm(15 + step, 0, true, 4);
      if (pBeard) lay(pBeard, r4(L.hair), up, 0, (x, y) => y <= 34);
    } else {
      if (pBeard) lay(pBeard, r4(L.hair), up);
      if (pHair) lay(pHair, r4(L.hair), up);
    }
  }
  // 무늬 (얼굴): 줄·점·비늘
  if (L.marks && view !== "up") {
    const M = view === "side"
      ? { stripes: [[8, 6], [9, 6], [10, 7], [11, 7], [10, 13]], spots: [[8, 6], [11, 7], [7, 12], [10, 13]], scales: [[7, 12], [8, 13], [9, 12], [6, 13]] }
      : { stripes: [[1, 10], [2, 10], [11, 10], [12, 10], [6, 6], [7, 6], [1, 12], [12, 12]], spots: [[2, 7], [11, 6], [1, 12], [12, 13], [5, 6]], scales: [[1, 11], [2, 12], [11, 11], [12, 12], [1, 13], [12, 13]] };
    for (const [x, y] of M[L.marks] || []) U(x + HX, y, (x + y) % 2 ? "x" : "X");
  }
  if (L.ears && EARS[L.ears] && (view !== "up" || L.ears === "animal") && !(hooded && L.ears !== "animal")) { const E = EARS[L.ears]; if (E[view]) tmpl(E[view], HX + (E.x[view] || 0), E.y); }
  if (L.horns) { const hs = HORN[L.horns] || HORN.long; tmpl(hs[view === "up" ? "down" : view], HX, hs.y); }

  // ---- 모자
  if (hatKey && HATS32[hatKey]) {
    const H = HATS32[hatKey], P = { ...H.pal, ...(L.hatPal ? { 1: L.hatPal[0], 2: L.hatPal[1], 3: L.hatPal[2] } : {}) }, v = H[view] || H.down;
    paint(v.rows, v.x, v.y, P);
  }

  // ---- 손에 든 것 (손 위치에 붙이고, 손가락을 다시 위에 그린다)
  if (prop && view !== "up") {
    const hand = view === "side" ? [16 + step, 29] : [7, 29 - step];
    if (!(prop.back && view === "side")) paint(prop.rows, hand[0] - prop.ax, hand[1] - prop.ay, prop.pal);
    U(hand[0], hand[1], "s"); U(hand[0] + 1, hand[1], "s");
  }
  B.outline(INK);
  if (dir === "left") { const F = new Buf(40, 56); F.blit(B, 0, 0, true); return F; }
  return B;
}
function personSheet32(L) {
  const out = {};
  for (const d of ["down", "left", "right", "up"]) out[d] = [0, 1, 2, 3].map((f) => personFrame32(L, d, f));
  return out;
}

return { HATS32, CODE_PROP, PROPS32, EYES32, BROWS32, cleanProp, personFrame32, personSheet32 };
})();
const M_crests16 = (() => {
/* 깃발 · 휘장 그림 (12×12, #만 칠한다). 색은 코드가 나라 문장에서 칠한다 (docs/UI_TOWN_PICK.md). 그림을 더하면 content.js crests.charges에도 이름을 더한다 */
const CHARGES = {
  crown: ["............", "............", "#....##....#", "##..####..##", "###.####.###", "############", "############", "#.##.##.##.#", "############", "############", "............", "............"],
  hammer: ["............", ".##########.", ".##########.", ".##########.", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", "............"],
  leaf: [".....##.....", "....####....", "...######...", "..########..", "..########..", "..########..", "...######...", "....####....", ".....##.....", ".....##.....", ".....##.....", "............"],
  castle: ["............", "............", "#.##.##.##.#", "############", ".##########.", ".##########.", ".####..####.", ".###....###.", ".###....###.", ".###....###.", ".###....###.", "............"],
  wheat: [".....##.....", "....####....", "...#.##.#...", "....####....", "...#.##.#...", "....####....", "...#.##.#...", "....####....", ".....##.....", ".....##.....", ".....##.....", "............"],
  tower: ["...#.##.#...", "...######...", "....####....", "....####....", "....#..#....", "....####....", "....####....", "....####....", "...######...", "..########..", "............", "............"],
  anvil: ["............", "............", "############", "..#########.", "....######..", ".....####...", ".....####...", "....######..", "...########.", "...########.", "............", "............"],
  tree: ["....####....", "..########..", ".##########.", "############", "############", ".##########.", "..########..", "....####....", ".....##.....", ".....##.....", "....####....", "............"],
  star: [".....##.....", ".....##.....", "....####....", "############", ".##########.", "..########..", "...######...", "..########..", "..###..###..", ".###....###.", ".##......##.", "............"],
  sun: ["..#..##..#..", "...#.##.#...", "....####....", "##.######.##", "..########..", "..########..", "..########..", "..########..", "##.######.##", "....####....", "...#.##.#...", "..#..##..#.."],
  moon: ["...######...", "..#####.....", ".####.......", ".####.......", "####........", "####........", "####........", "####........", ".####.......", ".####.......", "..#####.....", "...######..."],
  key: ["....####....", "...##..##...", "...##..##...", "....####....", ".....##.....", ".....##.....", ".....##.....", ".....####...", ".....##.....", ".....####...", "............", "............"],
  sword: [".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", "..########..", "..########..", ".....##.....", ".....##.....", "....####...."],
  fish: ["............", "............", "....####....", "..#######..#", ".#########.#", "############", ".#########.#", "..#######..#", "....####....", "............", "............", "............"],
  mountain: ["............", "............", ".....##.....", "....####....", "....####....", "...######...", "...######.#.", "..#########.", "..##########", ".###########", "############", "............"],
  flower: ["............", "....####....", "...######...", ".###.##.###.", "####....####", "####....####", ".###.##.###.", "...######...", "....####....", ".....##.....", ".....##.....", "............"],
};

return { CHARGES };
})();
root.Art16 = Object.assign({}, M_art, M_props16, M_house16, M_person16, M_person32, M_crests16);
})(typeof window !== "undefined" ? window : globalThis);
