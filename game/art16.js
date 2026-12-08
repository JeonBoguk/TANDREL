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
function personFrameMQ(L, dir, frame, MQ, PT) {
  // 그림판: 사람 좌표(40×56, 발끝 (20, 55))는 그대로, 실제 판은 사방에 여백을 둔 64×72 (긴 괭이·창·높은 모자가 잘리지 않게). 발끝은 판 (32, 71)
  const RUN_LIFT = frame === "rF1" || frame === "rF2" ? -2 : 0;
  const PX = 24, PY = 24 + RUN_LIFT, BW = 88, BH = 80;   // 판 40×56 둘레 여백: 길게 뻗은 연장(괭이·지팡이) 끝이 잘리지 않게. 발끝 (PX+20, BH-1), 초상화는 (BW-40)/2·BH-56으로 잰다
  const B = new Buf(BW, BH), view = dir === "left" || dir === "right" ? "right" : dir, fk = frame === 1 ? 1 : frame === 3 ? 3 : MQ.views[view] && MQ.views[view][frame] ? frame : 0;   // 반걸음 "h1"·"h3"도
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
  const beastTail = () => {
    if (!BK) return;
    const T = BK.tail, sw = (SWAY[fk] || 0) * 0.22;
    const root = view === "right" ? [14, 37] : [20, 37];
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
  const pk = (id) => { const p = PT && id && PT[id]; if (!p) return null; return (fk && p.views[view + fk]) || p.views[view] || null; };   // 그 방향 그 컷에 맞춰 다시 입힌 옷(right1·downrA…)이 있으면 그것
  const lay = (pt, ramp, fromY = 0, D = null) => {
    if (!pt) return;
    if (pt.erase) pt.erase.forEach((r, y) => { for (let x = 1; x <= 40 && x < r.length; x++) if (r[x] === "x") B.px[(y + PY + HOY) * BW + x - 1 + PX + HOX] = 0; });
    const dc = D ? designColor(D, pt, view === "up" ? "b" : "f") : null;   /* 옷 도안: 칸마다 도안의 색에 이 칸의 밝기 단계를 얹는다 */
    pt.rows.forEach((r, y) => { if (y < fromY) return; for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== ".") set(x - 1, y, ch >= "0" && ch <= "3" ? (dc ? dc(x, y, +ch) : ramp[+ch]) : pt.pal[SYM.indexOf(ch)]); } });
  };
  // 모자: 조각(PARTS32의 hat·hatfix)이 있으면 그것, 없으면 예전 코드 모자. 쓰면 챙(모자에서 가장 넓은 줄)보다 위의 머리카락은 모자 속이라 그리지 않는다. 머리띠·작은 관은 그대로
  const pHat = hatKey && PT && PT[hatKey] && /^hat/.test(PT[hatKey].kind) ? pk(hatKey) : null, small = ["crown", "circlet", "ribbon", "flower"].includes(hatKey);
  const widest = (rows) => rows.reduce((b, r, i) => (r.replace(/\./g, "").length > rows[b].replace(/\./g, "").length ? i : b), 0);
  const HV = !pHat && hatKey && HATS32[hatKey] && !small ? HATS32[hatKey][view === "right" ? "side" : view] || HATS32[hatKey].down : null;
  const hairFrom = small ? 0 : pHat ? widest(pHat.rows) : HV ? HV.y + 5 + widest(HV.rows) : 0;
  const hand = MQ.hands[view][fk];
  const WK = view === "right" && MQ.work ? MQ.work[fk] || null : (MQ.workv && MQ.workv[view] && MQ.workv[view][fk]) || null;   // 일하는 자세(옆모습): 막대 쥔 자리·방향·주먹 칸·머리 내려감. 정면·뒤 줍기는 머리 내려감만

  // ---- 몸 뒤: 꼬리·긴 들것
  if (BK && view !== "up") beastTail();   // 수인 꼬리는 몸 뒤 (뒷모습은 옷 다음에 몸 앞)
  else if (L.tail && TAIL[L.tail] && view !== "up") {   // 꼬리 뿌리: 옆모습은 엉덩이 뒤(판 x 13), 정면은 몸 오른쪽 옆으로 비어져 나온 끝만
    const T = TAIL[L.tail], rows = view === "right" ? T.rows : T.rows.map((r) => [...r].reverse().join(""));
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (P0[ch]) set((view === "right" ? 8 : 24) + x, 34 + y, P0[ch]); }));
  }
  const drawProp = (flip) => {
    if (!prop) return;
    const hx = flip ? 39 - MQ.hands.up[fk][0] : hand[0], hy = flip ? MQ.hands.up[fk][1] : hand[1];
    const H = prop.rows.length;
    prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === ".") continue;
      const c = prop.gen ? gp.pal[SYM.indexOf(ch)] : prop.pal[ch], X = flip ? hx + prop.ax - x : hx - prop.ax + x;
      set(X, prop.hang ? hy + (prop.ay - y) : hy - prop.ay + (prop.gen && prop.back ? 3 : 0) + y, c); } });   // 긴 것은 자루 끝 세 칸 위를 쥐고, 짧은 연장은 거꾸로 늘어뜨린다   // 긴 것은 자루 끝 세 칸 위를 쥔다
  };
  // 뒷모습: 긴 것만 몸 뒤로 보인다(오른손은 보는 사람 오른쪽). 옆모습: 오른쪽을 보면 오른손이 가까운 손이라 몸 앞, 왼쪽을 보면 몸 뒤
  if (prop && prop.back && view === "up") drawProp(true);
  // 옆모습의 긴 것(검·괭이·지팡이·창): 그 프레임의 손에 쥔 채, 위쪽은 머리 뒤(판 x 9)로 넘어가게 기울인다. 몸 뒤에 그려 손이 자루를 덮는다
  const slung = !WK && prop && prop.gen && prop.back && view === "right";
  const lowBlade = slung && /sword|dagger|blade/.test(L.prop);
  // 앞손에 쥐었으니 몸 앞에 그린다(마네킹·옷 다음). 머리 실루엣 위로는 그리지 않고(머리 뒤로 지나간다), 끝에 주먹을 다시 얹는다
  const putC = (x, y, c) => { if (y >= 0 && y < 25 && x >= 0 && x < 40 && MQ.views.right[0].rows[y][x] !== ".") return; set(x, y, c); };
  const carrySide = () => {
  if (lowBlade) {   // 칼: 앞손에 쥐고 칼날을 위로 세운다. 얼굴(머리 실루엣)에 닿지 않는 가장 작은 앞 기울기를 컷마다 고른다
    const h = prop.rows.length, w = prop.rows[0].length, R0 = Math.ceil(Math.hypot(h, w)), py = prop.ay - 4;
    const px = []; prop.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== ".") px.push([x - prop.ax, y - py, r[x]]); });
    const head = (x, y) => y >= 0 && y < 25 && x >= 0 && x < 40 && MQ.views.right[0].rows[y][x] !== ".";
    const place = (th) => { const c = Math.cos(th), sn = Math.sin(th); return px.map(([dx, dy, ch]) => [Math.round(hand[0] + c * dx - sn * dy), Math.round(hand[1] + sn * dx + c * dy), ch]); };
    let th = 1.2;
    for (let t = 0.12; t <= 1.2; t += 0.06) { if (!place(t).some(([x, y]) => head(x, y) || head(x, y + 1) || y < -15)) { th = t; break; } }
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
  if (!WK && prop && !prop.gen && view === "right" && (dir === "left" || prop.back)) drawProp(false);   // 예전 코드 그림은 그대로

  // ---- 마네킹: 피부·바지·신발은 그 사람 색으로
  const M = MQ.views[view][fk];
  const isCustomAct = typeof fk === "string" && /^(atk|cast)[012]$/.test(fk);
  const shirtR = r4(L.shirt);   // 'T'·'U'·'V': 마네킹 윗옷 3톤 (어둠·중간·밝음)
  const legR = isCustomAct && top === "robe" ? shirtR : pants;
  const mqc = (ch) => (ch >= "0" && ch <= "3" ? skin[+ch] : ch >= "4" && ch <= "6" ? legR[+ch - 4] : ch === "W" ? boots[0] : ch === "X" ? boots[1] : ch === "Y" ? boots[2] : ch === "T" ? shirtR[0] : ch === "U" ? shirtR[2] : ch === "V" ? shirtR[1] : M.pal[ch.charCodeAt(0) - 97]);
  M.rows.forEach((r, y) => { for (let x = 0; x < 40; x++) { const ch = r[x]; if (ch !== ".") set(x, y, mqc(ch)); } });

  // ---- 얼굴: 눈·눈썹·나이·볼
  const HD = WK ? WK.hd || [0, 0] : [0, 0];
  HOX = HD[0]; HOY = HD[1];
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

  // ---- 옷·수염·머리카락 조각 (옆모습은 수염이 머리카락 위, 정면·뒤는 머리카락이 수염 위)
  const pHair = hooded ? null : pk(L.hairStyle32 || "short"), pBeard = L.beard ? pk(L.beardPart || "beard") : null;
  HOX = HOY = 0;
  if (!isCustomAct) {
    lay(pk(top), r4(L.shirt), 0, L.topD);
    if (bottom === "skirt") lay(pk("skirt"), r4(L.pants), 0, L.bottomD);
    if (over) lay(pk(over), r4(over === "apron" && L.apron ? L.apron : over === "vest" && L.vest ? L.vest : L.overPal || L.pants), 0, L.overD);
  }
  HOX = HD[0]; HOY = HD[1];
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
  HOX = HOY = 0;
  // ---- 수인 귀는 모자 위로 (모자를 뚫고 나온다)·뒷모습 꼬리는 몸 앞
  HOX = HD[0]; HOY = HD[1]; beastEars(); HOX = HOY = 0;
  if (BK && view === "up") beastTail();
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

  // ---- 키 작은 종족: 허벅지 네 줄을 빼고 윗몸을 내린다
  if (L.short) { const px = B.px.slice(); B.px.fill(0); for (let y = 4; y < BH; y++) { const sy = y <= 45 + PY ? y - 4 : y; for (let x = 0; x < BW; x++) B.px[y * BW + x] = px[sy * BW + x]; } }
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
