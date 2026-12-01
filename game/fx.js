/* 픽셀 효과: 밤 조명·불빛·날씨·햇살. 모든 좌표는 버퍼의 실제 픽셀(예전 16px 단위 × RES)이다.
 * 방식은 patch-gg/pixelfx(MIT; 레시피는 Sprite Fusion, Hugo Duprez, MIT)를 참고해 다시 짰다:
 *  빛은 (1 - 거리)² 로 줄어드는 원을 몇 단계로 끊고 4×4 바이어 디더로 단계 사이를 섞는다(흐린 그라데이션 대신 계단진 픽셀 빛).
 *  비는 깊이 넷(먼 것일수록 짧고 느리고 어둡게), 비스듬히(SLANT) 내리고 땅에 닿으면 튄다. 눈은 깊이 셋, 가까운 눈송이는 결정 모양.
 *  불꽃은 위로 갈수록 가늘어지는 혀 모양을 뜨거운 색부터 네 겹으로, 흔들림은 주기가 다른 잡음 둘을 더한 것.
 * 무작위는 모두 해시라 같은 시각엔 같은 그림이 나온다. */
(function (root) {
  "use strict";
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  const hash = (a, b = 0, c = 0) => { let n = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  /** 1차원 값 잡음 (부드럽게 이은 해시), 0~1 */
  const noise = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, seed, 7) * (1 - u) + hash(i + 1, seed, 7) * u; };
  const N = (t, rate, seed) => noise(t * rate, seed) * 2 - 1;   // -1~1
  /** 개수 배율: pixelfx는 320×180 화면 기준이라 화면 넓이에 맞춰 늘린다 (성능 때문에 세 배까지) */
  const AREA = (W, H) => Math.min(3, (W * H) / (320 * 180));
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  // ------------------------------------------------------------ 빛 도장: 반지름·색마다 한 번 만들어 둔다
  const STAMPS = new Map();
  /** 반지름 r의 디더 빛 원. 색이 없으면 하양(어둠을 지우는 데 쓴다). 단계 levels로 끊는다 */
  function stamp(r, color, levels = 5) {
    r = Math.max(2, Math.round(r));
    const key = r + "|" + (color || "") + "|" + levels;
    let c = STAMPS.get(key);
    if (c) return c;
    const s = 2 * r + 1; c = canvas(s, s);
    const x = c.getContext("2d"), img = x.createImageData(s, s), d = img.data, [cr, cg, cb] = color ? rgb(color) : [255, 255, 255];
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const dx = i - r, dy = j - r, q = (dx * dx + dy * dy) / (r * r);
      if (q >= 1) continue;
      const f = (1 - Math.sqrt(q)) ** 2, a = Math.min(levels, Math.floor(f * levels + bay(i, j))) / levels;
      const o = (j * s + i) * 4; d[o] = cr; d[o + 1] = cg; d[o + 2] = cb; d[o + 3] = Math.round(a * 255);
    }
    x.putImageData(img, 0, 0);
    if (STAMPS.size > 400) STAMPS.clear();
    STAMPS.set(key, c);
    return c;
  }

  // ------------------------------------------------------------ 밤: 어둠 층에 빛 자리를 디더로 파내고, 따뜻한 빛을 더한다
  let NIGHT = null;
  /** lights: [{x, y, r, k(0~1 세기), color}] (버퍼 픽셀). dark 0~1. tint: 어둠 색 */
  function night(ctx, W, H, dark, lights, tint = "#0e1638") {
    if (!NIGHT || NIGHT.width !== W || NIGHT.height !== H) NIGHT = canvas(W, H);
    const n = NIGHT.getContext("2d");
    n.globalCompositeOperation = "source-over"; n.clearRect(0, 0, W, H);
    n.globalAlpha = 1; n.fillStyle = tint; n.globalAlpha = dark; n.fillRect(0, 0, W, H);
    n.globalCompositeOperation = "destination-out";
    for (const L of lights) { const s = stamp(L.r); n.globalAlpha = Math.min(1, L.k); n.drawImage(s, Math.round(L.x - L.r), Math.round(L.y - L.r)); }
    n.globalCompositeOperation = "source-over"; n.globalAlpha = 1;
    ctx.drawImage(NIGHT, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    for (const L of lights) { const r = L.r * 0.8, s = stamp(r, L.color || "#ffb060", 4); ctx.globalAlpha = Math.min(1, 0.7 * L.k * Math.min(1, dark * 1.8)); ctx.drawImage(s, Math.round(L.x - r), Math.round(L.y - r)); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
  /** 흔들리는 불빛 세기 (0.74~1) */
  const flicker = (t, seed) => 0.74 + 0.16 * (N(t, 7.3, seed) * 0.5 + 0.5) + 0.10 * (N(t, 19, seed + 1) * 0.5 + 0.5);

  // ------------------------------------------------------------ 불꽃: 뜨거운 색부터 네 겹의 혀
  const FIRE = ["#fff7d6", "#ffe27a", "#ffb63a", "#f2762a", "#c0401e", "#6a1e14"];
  const LAYERS = [[1, 1, 4], [0.76, 0.86, 3], [0.54, 0.68, 2], [0.3, 0.42, 0]];
  const px = (ctx, x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  /** (x, y) 밑동, 키 h, 반폭 w, 혀 몇 갈래 tongues */
  function flame(ctx, x, y, h, w, t, seed, tongues = 1) {
    const fl = flicker(t, seed);
    for (let k = 0; k < tongues; k++) {
      const sd = seed * 13 + k * 7, off = tongues > 1 ? (k - (tongues - 1) / 2) * w * 0.9 : 0;
      const leap = Math.max(0, N(t, 2.6, sd + 70) - 0.1) * 0.6, H0 = h * (tongues > 1 ? 0.7 + 0.3 * hash(k, seed) : 1) * (1 + 0.25 * N(t, 3.3, sd) + leap) * (0.9 + 0.1 * fl);
      for (const [lw, lh, ci] of LAYERS) {
        const Hl = Math.max(2, H0 * lh);
        for (let r = 0; r < Hl; r++) {
          const u = r / Hl, half = w * lw * Math.pow(1 - u, 0.85) * Math.min(1, (r + 1.5) / 3.5) + N(t + r * 0.13, 9, sd + r) * 0.35;
          if (half < 0.3) continue;
          const sx = x + off + N(t, 2.2, sd + 40) * u * u * h * 0.35;
          ctx.fillStyle = FIRE[ci]; ctx.fillRect(Math.round(sx - half), Math.round(y - r), Math.max(1, Math.round(half * 2)), 1);
        }
      }
    }
    // 불티: 위로 오르며 식는다
    for (let i = 0; i < (tongues > 1 ? 6 : 2); i++) {
      const life = 0.9 + hash(i, seed, 3) * 0.6, s = (t / life + hash(i, seed, 4)) % 1, ex = x + (hash(i, seed, 5) - 0.5) * w * 2 + Math.sin(t * 3 + i) * 1.5 * s, ey = y - h * 0.6 - s * h * 1.6;
      px(ctx, ex, ey, FIRE[Math.min(5, 1 + Math.floor(s * 4))]);
    }
  }
  /** 횃불: 벽에 단 막대 + 불꽃 */
  function torch(ctx, x, y, t, seed) {
    ctx.fillStyle = "#3a2618"; ctx.fillRect(Math.round(x) - 1, Math.round(y), 2, 7);
    ctx.fillStyle = "#6a4630"; ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, 7);
    ctx.fillStyle = "#26180f"; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 2);
    flame(ctx, x, y - 1, 8, 2.2, t, seed);
  }
  /** 모닥불: 엇갈린 장작 + 갈래 불꽃 + 연기 */
  function campfire(ctx, x, y, t, seed) {
    const X = Math.round(x), Y = Math.round(y);
    for (const [dx, dy, c] of [[-6, 0, "#4a3020"], [-5, -1, "#6a4630"], [5, 0, "#4a3020"], [4, -1, "#6a4630"]]) { ctx.fillStyle = c; ctx.fillRect(X + (dx < 0 ? dx : dx - 4), Y + dy, 6, 2); }
    ctx.fillStyle = "#8a8078"; for (const dx of [-8, -4, 0, 4, 7]) ctx.fillRect(X + dx, Y + 1, 2, 1);
    ctx.fillStyle = "#c0401e"; ctx.fillRect(X - 3, Y - 1, 6, 1);
    flame(ctx, x, y - 1, 13, 3.2, t, seed, 3);
    for (let i = 0; i < 5; i++) {   // 연기
      const s = (t * 0.35 + hash(i, seed, 9)) % 1, sx = x + Math.sin(t * 0.9 + i * 2) * 2 + s * 5, sy = y - 16 - s * 26, a = (1 - s) * 0.35;
      ctx.globalAlpha = a; ctx.fillStyle = "#8a8a92"; const r = 1 + Math.floor(s * 3); ctx.fillRect(Math.round(sx - r / 2), Math.round(sy - r / 2), r, r);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ 비: 깊이 넷 (먼 것 → 가까운 것)
  const RAIN = ["#4a5a72", "#6a7c96", "#8c9db6", "#aebcd0", "#c8d4e4", "#dce6f0", "#eef4fa", "#ffffff"];   // 밝은 쪽으로 (낮의 회색 바닥 위에서도 보이게)
  const RLAY = [{ n: 110, len: 2, sp: 200, c: [2, 2, 3], a: 0.55, air: true }, { n: 80, len: 4, sp: 300, c: [2, 3, 4], a: 0.7, air: true },
    { n: 50, len: 7, sp: 470, c: [3, 4, 5], a: 0.85 }, { n: 22, len: 13, sp: 640, c: [3, 5, 7], a: 0.9, near: true }];
  function rain(ctx, W, H, t, ox, oy, storm) {
    const SLANT = storm ? -0.42 : -0.2, mul = storm ? 1.6 : 1;
    for (let l = 0; l < RLAY.length; l++) {
      const L = RLAY[l], n = Math.round(L.n * mul * AREA(W, H));
      for (let i = 0; i < n; i++) {
        const span = H + 40, dur = span / (L.sp * (0.85 + 0.3 * hash(i, l, 1))), s = t / dur + hash(i, l, 2), k = Math.floor(s), u = s - k;
        const endY = L.air ? (0.35 + 0.65 * hash(i, k, l + 3)) * H : (0.2 + 0.8 * hash(i, k, l + 4)) * H;
        const y0 = -L.len - 4, y = y0 + (endY + 20 - y0) * u;
        let x = ((hash(i, k, l + 5) * (W + 80) - 40 - ((ox * (0.4 + l * 0.2)) % (W + 80))) % (W + 80) + W + 80) % (W + 80) - 40;
        x -= (endY - y) * SLANT;
        if (y > endY) {   // 땅에 닿음: 짧게 튄다 (먼 것은 그냥 사라진다)
          if (L.air || y > endY + 8) continue;
          const g = (y - endY) / 8, c = RAIN[L.c[2]];
          ctx.globalAlpha = (1 - g) * L.a; ctx.fillStyle = c;
          const sp = L.near ? 1 + Math.round(g * 3) : 1 + Math.round(g * 2);
          ctx.fillRect(Math.round(x - sp), Math.round(endY - 1 - g * 2), 1, 1); ctx.fillRect(Math.round(x + sp), Math.round(endY - 1 - g * 2), 1, 1);
          if (L.near) ctx.fillRect(Math.round(x), Math.round(endY), 1, 1);
          continue;
        }
        const a = L.air ? Math.min(1, (1 - u) * 5) * L.a : L.a;
        for (let q = 0; q < L.len; q++) {   // 꼬리(어두움) → 몸 → 머리(밝음)
          const v = q / L.len, ci = q === L.len - 1 ? L.c[2] : v < 0.5 ? L.c[0] : L.c[1];
          ctx.globalAlpha = a * (q === L.len - 1 ? 1 : 0.35 + 0.65 * v); ctx.fillStyle = RAIN[ci];
          ctx.fillRect(Math.round(x - (L.len - 1 - q) * SLANT), Math.round(y - (L.len - 1 - q)), 1, 1);   // 꼬리는 지나온 쪽(위·바람 반대쪽)
        }
      }
    }
    ctx.globalAlpha = 1;
    if (storm) {   // 번개: 몇 초마다 한 번 화면이 번쩍
      const cyc = 7, s = t / cyc, k = Math.floor(s), u = (s - k) * cyc;
      if (hash(k, 77) < 0.55 && (u < 0.08 || (u > 0.16 && u < 0.22))) { ctx.globalAlpha = u < 0.08 ? 0.35 : 0.2; ctx.fillStyle = "#e8eeff"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    }
  }

  // ------------------------------------------------------------ 눈: 깊이 셋
  const SLAY = [{ n: 120, sp: 18, sway: 2, c: "#c8d0dc", a: 0.7 }, { n: 70, sp: 40, sway: 5, c: "#e8eef6", a: 0.9, big: 0.3 }, { n: 14, sp: 52, sway: 11, c: "#ffffff", a: 1, crystal: true }];
  function snow(ctx, W, H, t, ox, oy) {
    const gust = (tt) => 10 * Math.sin(tt * 0.52 + 0.6) + 4 * Math.sin(tt * 1.05 + 2.1);
    for (let l = 0; l < SLAY.length; l++) {
      const L = SLAY[l], n = Math.round(L.n * AREA(W, H));
      for (let i = 0; i < n; i++) {
        const sp = L.sp * (0.7 + 0.6 * hash(i, l, 1)), span = H + 20;
        const yy = ((hash(i, l, 2) * span + t * sp - oy * (0.3 + l * 0.35)) % span + span) % span - 10;
        const f = 0.25 + hash(i, l, 3) * 0.35, ph = hash(i, l, 4) * 6.28;
        const x = ((hash(i, l, 5) * (W + 40) + gust(t) * (l + 1) * 0.5 + L.sway * Math.sin(t * f * 6.28 + ph) - ox * (0.3 + l * 0.35)) % (W + 40) + W + 40) % (W + 40) - 20;
        const X = Math.round(x), Y = Math.round(yy);
        ctx.globalAlpha = L.a; ctx.fillStyle = L.c;
        if (L.crystal) {   // 여섯 갈래 결정을 돌린다: + 와 x 를 번갈아
          const rot = Math.floor(t * 2 + i) % 2;
          ctx.fillRect(X, Y, 1, 1);
          for (const [dx, dy] of rot ? [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] : [[1, 1], [-1, -1], [1, -1], [-1, 1], [2, 2], [-2, -2], [2, -2], [-2, 2]]) { ctx.globalAlpha = L.a * (Math.abs(dx) + Math.abs(dy) > 2 ? 0.55 : 0.9); ctx.fillRect(X + dx, Y + dy, 1, 1); }
        } else if (L.big && hash(i, l, 6) < L.big) { ctx.fillRect(X, Y, 1, 1); ctx.globalAlpha = L.a * 0.5; ctx.fillRect(X - 1, Y, 1, 1); ctx.fillRect(X + 1, Y, 1, 1); ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X, Y + 1, 1, 1); }
        else ctx.fillRect(X, Y, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ 안개: 디더로 끊은 잡음 띠를 미리 그려 두고 흘린다
  let FOG = null;
  function fogTex() {
    if (FOG) return FOG;
    const w = 320, h = 160; FOG = canvas(w, h);
    const x = FOG.getContext("2d"), img = x.createImageData(w, h), d = img.data;
    const n2 = (u, v, s) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = (p, q) => hash(((p % 10) + 10) % 10, q, s), su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
      return (a(i, j) * (1 - su) + a(i + 1, j) * su) * (1 - sv) + (a(i, j + 1) * (1 - su) + a(i + 1, j + 1) * su) * sv; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = 0.6 * n2(i / 32, j / 20, 1) + 0.3 * n2(i / 16, j / 10, 2) + 0.1 * n2(i / 8, j / 5, 3), band = Math.sin((j / h) * Math.PI * 3) * 0.15;
      const f = v + band, th = bay(i, j) * 0.12, lev = f > 0.7 + th ? 3 : f > 0.55 + th ? 2 : f > 0.42 + th ? 1 : 0;
      const o = (j * w + i) * 4; d[o] = 210; d[o + 1] = 216; d[o + 2] = 226; d[o + 3] = [0, 40, 80, 120][lev];
    }
    x.putImageData(img, 0, 0);
    return FOG;
  }
  function fog(ctx, W, H, t, ox, oy, amount) {
    const T = fogTex();
    for (let layer = 0; layer < 2; layer++) {
      const sp = layer ? 9 : 5, sx = (((-t * sp - ox * (0.5 + layer * 0.3)) % T.width) + T.width) % T.width, sy = (((-oy * 0.4 + layer * 70) % T.height) + T.height) % T.height;
      ctx.globalAlpha = amount * (layer ? 0.6 : 0.85);
      for (let y = -sy; y < H; y += T.height) for (let x = -sx; x < W; x += T.width) ctx.drawImage(T, Math.round(x), Math.round(y));
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ 햇살: 왼쪽 위 해에서 퍼지는 빛줄기 (계단진 단계로), 줄기 안의 먼지
  let RAYS = null;
  const SHAFTS = [[0.62, 0.05, 1], [0.78, 0.035, 0.7], [0.9, 0.06, 0.9], [1.02, 0.03, 0.6], [1.12, 0.05, 0.8], [1.25, 0.04, 0.55]];
  function raysTex(W, H) {
    if (RAYS && RAYS.width === W && RAYS.height === H) return RAYS;
    RAYS = canvas(W, H);
    const x = RAYS.getContext("2d"), img = x.createImageData(W, H), d = img.data, sx = -W * 0.25, sy = -H * 0.6;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const ang = Math.atan2(j - sy, i - sx); let e = 0;
      for (const [c, h, k] of SHAFTS) { const q = (ang - c) / h; if (q > -1 && q < 1) { const w = 1 - q * q; e += k * w * Math.sqrt(w); } }
      const r = Math.hypot(i - sx, j - sy) / Math.hypot(W, H), fall = Math.max(0, 1.3 - r * 1.1);
      e *= fall; const th = bay(i, j) * 0.2, lev = e > 0.95 + th ? 3 : e > 0.6 + th ? 2 : e > 0.32 + th ? 1 : 0;
      const o = (j * W + i) * 4; d[o] = 255; d[o + 1] = 226; d[o + 2] = 160; d[o + 3] = [0, 46, 80, 120][lev];
    }
    x.putImageData(img, 0, 0);
    return RAYS;
  }
  function rays(ctx, W, H, t, amount, ox, oy) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = amount * (0.85 + 0.15 * Math.sin(t * 0.6));
    ctx.drawImage(raysTex(W, H), 0, 0);
    ctx.globalAlpha = amount;
    for (let i = 0; i < 40; i++) {   // 먼지: 줄기 안에서만 반짝인다
      const x = ((hash(i, 31) * W + Math.sin(t * 0.3 + i) * 14 - ox * 0.6) % W + W) % W, y = ((hash(i, 32) * H + Math.sin(t * 0.21 + i * 2) * 10 - oy * 0.6) % H + H) % H;
      const ang = Math.atan2(y + H * 0.6, x + W * 0.25);
      if (!SHAFTS.some(([c, h]) => Math.abs(ang - c) < h * 0.8)) continue;
      ctx.fillStyle = (Math.floor(t * 3 + i) % 3) ? "#fff0c8" : "#ffffff"; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  // ------------------------------------------------------------ 반딧불 (여름밤): 맴돌며 깜박이고 둘레를 밝힌다
  function fireflies(ctx, W, H, t, ox, oy, dark) {
    const out = [];
    for (let i = 0; i < 26; i++) {
      const k = i < 10 ? 0.5 : i < 20 ? 0.8 : 1, cx = hash(i, 51) * (W + 60), cy = hash(i, 52) * H;
      const x = ((cx + Math.sin(t * (0.3 + hash(i, 53) * 0.4) + i) * 26 * k + N(t, 0.4, i) * 10 - ox * k) % (W + 60) + W + 60) % (W + 60) - 30;
      const y = ((cy + Math.cos(t * (0.25 + hash(i, 54) * 0.3) + i) * 14 * k - oy * k) % H + H) % H;
      const per = 2 + hash(i, 55) * 2, v = ((t / per + hash(i, 56)) % 1), g = v < 0.06 ? v / 0.06 : v < 0.14 ? 1 : v < 0.4 ? 1 - (v - 0.14) / 0.26 : 0;
      if (g <= 0) continue;
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 * g * dark; ctx.drawImage(stamp(6 * k + 3, "#c8f06a", 3), Math.round(x - 6 * k - 3), Math.round(y - 6 * k - 3));
      ctx.globalAlpha = g; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = g > 0.6 ? "#f6ffc8" : "#c8f06a"; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    return out;
  }

  root.PFX = { stamp, night, flicker, flame, torch, campfire, rain, snow, fog, rays, fireflies, bay };
})(typeof window !== "undefined" ? window : globalThis);
