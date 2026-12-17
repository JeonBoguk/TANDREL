/* TANDREL 2D Anime Modular Portrait Renderer v3.1 (Open-Source Paper-Doll Hybrid)
 * Architecture:
 *  - PixelDoll / paper-doll-studio: 1:1 base-locked layers (f/m/d + native dwarf outfits)
 *  - see-through / still2rig-psd: 3-layer neck-collar occlusion (collar_back -> neck -> collar_front)
 *    + front/back hair split (hair_back behind neck & collar, hair_front in front of face)
 *  - Universal-LPC: runtime destination-out hair crown cutout masks (hat/<id>_mask.png)
 *  - hysts/anime-face-detector-calibrated 28-pt facial rig + dedicated nose/default.png
 *  - Reference-matched high-key luminous anime cel LUTs (soft warm ink, 2-tone cel shadow, hair shine)
 */
(function (root) {
  "use strict";
  if (typeof document === "undefined" || typeof Image === "undefined") {
    root.Portrait2D = { enabled: false };
    return;
  }

  const SIZE = 320;
  const BASE_URL = "tex/portraits/";
  const HATS = {
    straw:    { back: true,  front: true, mask: true,  tint: false, fixed: "#e8cca9" },
    kerchief: { back: true,  front: true, mask: true,  tint: true },
    cap:      { back: false, front: true, mask: true,  tint: true },
    beanie:   { back: false, front: true, mask: true,  tint: true },
    bandana:  { back: true,  front: true, mask: true,  tint: true },
    felt:     { back: true,  front: true, mask: true,  tint: true },
    feather:  { back: false, front: true, mask: true,  tint: true },
    wizard:   { back: true,  front: true, mask: true,  tint: true },
    witch:    { back: true,  front: true, mask: true,  tint: true, id: "wizard" },
    chef:     { back: false, front: true, mask: true,  tint: false, fixed: "#f8f8fa" },
    helmet:   { back: false, front: true, mask: true,  tint: false, fixed: "#b2bac6" },
    hood:     { back: true,  front: true, mask: true,  tint: true },
    veil:     { back: true,  front: true, mask: false, tint: false, fixed: "#f0e6cc" },
    flower:   { back: false, front: true, mask: false, tint: false, fixed: "#e88a9e" },
    ribbon:   { back: false, front: true, mask: false, tint: false, fixed: "#d45a68" },
    circlet:  { back: false, front: true, mask: false, tint: false, fixed: "#ecc454" },
  };
  const ENCLOSING_HATS = new Set(["chef", "cap", "beanie", "kerchief", "bandana", "wizard", "straw", "felt", "feather", "helmet", "helmet_f", "helmet_m", "helmet_d", "hood"]);
  const VALID_EYES = new Set(["round", "doll", "calm", "sharp", "gentle", "dot", "wide", "smile", "squint", "slit"]);
  const VALID_BROWS = new Set(["flat", "thin", "stern", "worry", "thick"]);
  const VALID_EARS = new Set(["elf", "cat", "fox", "wolf", "dog", "rabbit", "bear"]);
  const VALID_HORNS = new Set(["long", "short", "curl", "crown"]);
  const VALID_MARKS = new Set(["spots", "stripes", "scales"]);
  const VALID_TOPS = new Set(["shirt", "tunic", "robe"]);
  const VALID_OVERS = new Set(["apron", "vest", "overalls"]);

  // Layer image cache: relPath -> { img, canvas, data, w, h, ready, failed, cbs }
  const imgCache = new Map();
  const tintCache = new Map();
  const portCache = new Map();
  const MAX_TINT = 360;
  const MAX_PORT = 180;

  function loadLayer(relPath, onReady) {
    let entry = imgCache.get(relPath);
    if (entry) {
      if (entry.ready) return entry;
      if (onReady) entry.cbs.push(onReady);
      return null;
    }
    entry = { ready: false, failed: false, canvas: null, data: null, w: SIZE, h: SIZE, cbs: onReady ? [onReady] : [] };
    imgCache.set(relPath, entry);
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = im.width;
      c.height = im.height;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      entry.w = im.width;
      entry.h = im.height;
      entry.canvas = c;
      entry.data = g.getImageData(0, 0, im.width, im.height).data;
      entry.ready = true;
      const cbs = entry.cbs;
      entry.cbs = [];
      for (const fn of cbs) fn();
    };
    im.onerror = () => {
      entry.failed = true;
      entry.ready = true;
      const cbs = entry.cbs;
      entry.cbs = [];
      for (const fn of cbs) fn();
    };
    im.src = BASE_URL + relPath;
    return null;
  }

  function hexToRgb(hex) {
    if (!hex || typeof hex !== "string") return [180, 165, 150];
    let h = hex.trim();
    if (h[0] === "#") h = h.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    if (isNaN(n)) return [180, 165, 150];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }

  function buildLut(stops) {
    const lut = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      let s0 = stops[0], s1 = stops[stops.length - 1];
      for (let k = 0; k < stops.length - 1; k++) {
        if (i >= stops[k][0] && i <= stops[k + 1][0]) { s0 = stops[k]; s1 = stops[k + 1]; break; }
      }
      const span = Math.max(1, s1[0] - s0[0]);
      const t = Math.max(0, Math.min(1, (i - s0[0]) / span));
      lut[i * 3]     = clamp255(s0[1][0] + (s1[1][0] - s0[1][0]) * t);
      lut[i * 3 + 1] = clamp255(s0[1][1] + (s1[1][1] - s0[1][1]) * t);
      lut[i * 3 + 2] = clamp255(s0[1][2] + (s1[1][2] - s0[1][2]) * t);
    }
    return lut;
  }

  // Gentle high-key lift so legacy dark/murky palette hexes harmonize with airy anime studio tones
  function liftHighKey(rgb, amt) {
    return [
      clamp255(rgb[0] + (255 - rgb[0]) * amt),
      clamp255(rgb[1] + (255 - rgb[1]) * amt),
      clamp255(rgb[2] + (255 - rgb[2]) * amt),
    ];
  }

  const INK_LUT = buildLut([
    [0,   [74, 56, 52]],
    [135, [96, 78, 74]],
    [210, [215, 208, 206]],
    [245, [255, 255, 255]],
    [255, [255, 255, 255]],
  ]);

  function getLut(hex, mode) {
    if (mode === "ink") return INK_LUT;
    const raw = hexToRgb(hex);

    if (mode === "skin") {
      // Reference-matched luminous porcelain/apricot anime skin (image_2fa2f7 / image_3a8c06)
      const [r, g, b] = liftHighKey(raw, 0.14);
      const ink = [clamp255(r * 0.35 + 12), clamp255(g * 0.35 + 5), clamp255(b * 0.35 + 4)];
      const sh  = [clamp255(r * 0.94), clamp255(g * 0.82), clamp255(b * 0.78)];
      const hi  = [clamp255(r * 1.03 + 6), clamp255(g * 1.02 + 5), clamp255(b * 1.01 + 4)];
      return buildLut([
        [0, ink], [55, ink], [145, ink],
        [213, sh], [225, sh],
        [236, [r, g, b]], [250, hi], [255, hi],
      ]);
    }

    if (mode === "eye") {
      // Luminous jewel 3-tone anime iris with pure white sclera & specular catchlights
      const [r, g, b] = liftHighKey(raw, 0.10);
      const ink = [78, 56, 54];
      const dk  = [clamp255(r * 0.56), clamp255(g * 0.56), clamp255(b * 0.56)];
      const lt  = [clamp255(r * 1.32 + 52), clamp255(g * 1.32 + 52), clamp255(b * 1.32 + 52)];
      return buildLut([
        [0, ink], [35, ink], [78, dk], [135, [r, g, b]], [190, lt],
        [226, [237, 240, 247]], [244, [255, 255, 255]], [255, [255, 255, 255]],
      ]);
    }

    if (mode === "hair") {
      // Airy 4-stop hue-shifted anime hair with crisp specular ribbon at lum 244..255
      const [r, g, b] = liftHighKey(raw, 0.16);
      const ink = [clamp255(r * 0.36 + 16), clamp255(g * 0.36 + 10), clamp255(b * 0.36 + 10)];
      const sh  = [clamp255(r * 0.84), clamp255(g * 0.76), clamp255(b * 0.78)];
      const hi  = [clamp255(r * 1.18 + 38), clamp255(g * 1.18 + 36), clamp255(b * 1.16 + 32)];
      return buildLut([
        [0, ink], [55, ink], [125, ink],
        [188, sh], [212, [r, g, b]], [233, [r, g, b]],
        [244, hi], [255, hi],
      ]);
    }

    if (mode === "collar_back") {
      // Deep cool-shaded inner collar cavity behind neck (seals neck-to-collar seam)
      const [r, g, b] = liftHighKey(raw, 0.14);
      const ink = [clamp255(r * 0.34 + 10), clamp255(g * 0.34 + 10), clamp255(b * 0.34 + 14)];
      const sh  = [clamp255(r * 0.74), clamp255(g * 0.75), clamp255(b * 0.80)];
      return buildLut([[0, ink], [55, ink], [120, ink], [200, sh], [255, sh]]);
    }

    // cloth / hat / horn / mark
    const [r, g, b] = liftHighKey(raw, 0.14);
    const ink = [clamp255(r * 0.34 + 12), clamp255(g * 0.34 + 12), clamp255(b * 0.34 + 16)];
    const sh  = [clamp255(r * 0.84), clamp255(g * 0.84), clamp255(b * 0.88)];
    const hi  = [clamp255(r * 1.08 + 10), clamp255(g * 1.08 + 10), clamp255(b * 1.06 + 8)];
    return buildLut([
      [0, ink], [55, ink], [120, ink],
      [205, sh], [234, [r, g, b]], [250, hi], [255, hi],
    ]);
  }

  function getTintedCanvas(relPath, hex, mode) {
    const key = `${relPath}|${hex || ""}|${mode}`;
    let c = tintCache.get(key);
    if (c) return c;
    const entry = imgCache.get(relPath);
    if (!entry || !entry.ready || entry.failed || !entry.data) return null;
    const w = entry.w, h = entry.h, src = entry.data;
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const out = ctx.createImageData(w, h);
    const dst = out.data;
    const lut = getLut(hex, mode);
    for (let i = 0, len = src.length; i < len; i += 4) {
      const a = src[i + 3];
      if (!a) continue;
      const lum = src[i];
      const o = lum * 3;
      dst[i]     = lut[o];
      dst[i + 1] = lut[o + 1];
      dst[i + 2] = lut[o + 2];
      dst[i + 3] = a;
    }
    ctx.putImageData(out, 0, 0);
    tintCache.set(key, c);
    if (tintCache.size > MAX_TINT) tintCache.delete(tintCache.keys().next().value);
    return c;
  }

  function pickBase(n, L, L32) {
    if (L.kid) return "f";
    if (n && n.race === "dwarf") return L.beard ? "d" : ((n.id || 0) % 3 === 0 ? "f" : "d");
    if (L.beard) return L32.age === "o" ? "d" : "m";
    if (L32.age === "o" && ((n && n.id) || 0) % 2 === 0) return "d";
    const st = L32.hairStyle32 || L.style || "short";
    if (st === "long" || st === "braid" || st === "bun" || st === "bob") return "f";
    if (st === "spiky") return "m";
    return L32.lash ? "f" : (((n && n.id) || 0) % 2 === 0 ? "f" : "m");
  }

  function mapHair(style, base, hasBeard) {
    const masc = base !== "f" || hasBeard;
    switch (style) {
      case "long":  return "long";
      case "bob":   return "bob";
      case "bun":   return masc ? "pony_m" : "bun";
      case "braid": return "braid";
      case "spiky": return "spiky";
      case "curly": return "curly";
      case "pony":  return masc ? "pony_m" : "pony";
      case "short":
      default:      return masc ? "short_m" : "short_f";
    }
  }

  function resolvePlan(n, L, L32) {
    const base = pickBase(n, L, L32);
    const eyeShape = VALID_EYES.has(L32.eyeShape) ? L32.eyeShape : "round";
    const brow = L32.brow === "none" ? null : (VALID_BROWS.has(L32.brow) ? L32.brow : "flat");
    const hairStyle = mapHair(L32.hairStyle32 || L.style || "short", base, !!L.beard);
    const ear = L.ears === "long" ? "elf" : (L.ears === "animal" && VALID_EARS.has(L32.beast) ? L32.beast : (L.ears === "animal" ? "cat" : null));
    const horn = L32.horns ? (VALID_HORNS.has(L32.horns) ? L32.horns : "long") : null;
    const hornC = L32.hornColor || L.hornColor || "#efe4c8";
    const mark = VALID_MARKS.has(L32.marks) ? L32.marks : null;
    const markC = L32.markColor || L.markColor || "#7a5238";
    const beard = L.beard ? (L32.beardPart === "beard_short" ? "short" : "long") : null;
    const top = VALID_TOPS.has(L32.top) ? L32.top : "shirt";
    const over = VALID_OVERS.has(L32.over) ? L32.over : null;
    const skinC = L.skin || "#fce7dc";
    const hairC = L.hair || "#8c644c";
    const topC = L.cloth || "#f4f5f8";
    const overC = L.overC || (over === "apron" ? (L.apron || "#8c6d58") : (L32.vest && L32.vest[1]) || "#525b73");
    const hatKey = L32.hat32 || L.hat || null;
    const hatInfo = hatKey ? HATS[hatKey] || null : null;
    const rawHatId = hatInfo ? (hatInfo.id || hatKey) : null;
    const hatId = (rawHatId === "helmet") ? `helmet_${base}` : rawHatId;
    const hatC = hatInfo ? (hatInfo.tint ? (L.hatC || (L32.hatPal && L32.hatPal[1]) || L.cloth || "#6b7896") : hatInfo.fixed) : null;
    const hatMask = (hatInfo && hatInfo.mask) ? `hat/${hatId}_mask.png` : null;
    const mouth = eyeShape === "smile" || L.blush ? "smile" : (brow === "stern" || base === "d" ? "serious" : (((n && n.id) || 0) % 2 === 0 ? "smile" : "calm"));
    const old = L32.age === "o";

    // Universal-LPC per-body-type outfits: native 1:1 shirt_m/vest_m on m_base & tunic_d/apron_d on d_base (zero stretch!)
    const topKey = (base === "d" && top === "tunic") ? "tunic_d" : ((base === "m" && top === "shirt") ? "shirt_m" : top);
    const topScaleX = (topKey === "tunic_d" || topKey === "shirt_m") ? 1.0 : (base === "d" ? 1.22 : (base === "m" ? 1.05 : 1.0));
    const overKey = (base === "d" && (over === "apron" || over === "overalls")) ? "apron_d" : ((base === "m" && over === "vest") ? "vest_m" : over);
    const overScaleX = (overKey === "apron_d" || overKey === "vest_m") ? 1.0 : topScaleX;
    const hatScaleX = (rawHatId === "helmet") ? 1.0 : ((base === "d") ? 1.045 : 1.0);

    const steps = [];
    // 1. Hat back brim / veil / hood cavity / kerchief tails
    if (hatInfo && hatInfo.back) steps.push({ path: `hat/${hatId}_back.png`, hex: hatC, mode: (hatId === "hood") ? "collar_back" : "cloth", a: 1, scaleX: hatScaleX });
    // 2. Back hair / ponytail (behind collar_back, neck & clothes; clipped by Universal-LPC hat crown mask!)
    steps.push({ path: `hair/${hairStyle}_back.png`, hex: hairC, mode: "hair", a: 1, maskPath: hatMask });
    // 3. Collar back behind neck (3-layer neck-collar occlusion)
    steps.push({ path: `top/${topKey}_back.png`, hex: topC, mode: "collar_back", a: 1, scaleX: topScaleX });
    // 4. Base body / skin + blush + elf ears + marks + age
    steps.push({ path: `base/${base}.png`, hex: skinC, mode: "skin", a: 1 });
    if (L.blush || base === "f") steps.push({ special: "blush", strong: !!L.blush });
    if (ear === "elf") steps.push({ path: "ear/elf.png", hex: skinC, mode: "skin", a: 1 });
    if (mark) steps.push({ path: `mark/${mark}.png`, hex: markC, mode: "cloth", a: 0.85 });
    if (old) steps.push({ path: "age/old.png", hex: "", mode: "ink", a: 0.85 });
    // 5. Dedicated nose + eyes + mouth + beard
    steps.push({ path: "nose/default.png", hex: skinC, mode: "skin", a: 1 });
    steps.push({ path: `eye/${eyeShape}_iris.png`, hex: L.eye || "#4482ba", mode: "eye", a: 1 });
    steps.push({ path: `eye/${eyeShape}_ink.png`, hex: skinC, mode: "skin", a: 1 });
    steps.push({ path: `mouth/${mouth}.png`, hex: skinC, mode: "skin", a: 1 });
    if (beard) steps.push({ path: `beard/${beard}.png`, hex: hairC, mode: "hair", a: 1 });
    // 6. Top garment, then Over garment (vest has exact collar cutout so shirt lapels drape cleanly over vest)
    steps.push({ path: `top/${topKey}.png`, hex: topC, mode: "cloth", a: 1, scaleX: topScaleX });
    if (overKey) steps.push({ path: `over/${overKey}.png`, hex: overC, mode: "cloth", a: 1, scaleX: overScaleX });
    // 7. Front hair (bangs & side locks; clipped by Universal-LPC hat crown mask!)
    steps.push({ path: `hair/${hairStyle}_front.png`, hex: hairC, mode: "hair", a: 1, maskPath: hatMask, castShadow: "bangs" });
    // 8. Eyebrows (single clean brow at natural anime opacity)
    if (brow) steps.push({ path: `brow/${brow}.png`, hex: hairC, mode: "hair", a: 0.78 });
    // 9. Hat front + animal ears (Universal-LPC rule: enclosing hats tuck/hide animal ears cleanly)
    const enclosingHat = !!(hatId && ENCLOSING_HATS.has(hatId));
    if (hatInfo && hatInfo.front) steps.push({ path: `hat/${hatId}_front.png`, hex: hatC, mode: "cloth", a: 1, scaleX: hatScaleX, castShadow: (hatId !== "circlet" && hatId !== "flower" && hatId !== "ribbon" && hatId !== "veil") ? "hat" : null });
    if (ear && ear !== "elf" && !enclosingHat) steps.push({ path: `ear/${ear}.png`, hex: hairC, mode: "hair", a: 1 });
    if (horn) steps.push({ path: `horn/${horn}.png`, hex: hornC, mode: "cloth", a: 1 });

    const key = [base, skinC, hairC, L.eye, eyeShape, brow, mouth, hairStyle, ear, horn, hornC, mark, markC, beard, topKey, topC, overKey, overC, hatId, hatC, L.blush ? 1 : 0, old ? 1 : 0, L.kid ? 1 : 0].join("|");
    return { key, steps, kid: !!L.kid };
  }

  function paintBlush(ctx, strong) {
    ctx.save();
    const peak = strong ? 0.30 : 0.16;
    for (const bx of [127, 193]) {
      const grd = ctx.createRadialGradient(bx, 174, 2, bx, 174, 19);
      grd.addColorStop(0, `rgba(247, 158, 152, ${peak})`);
      grd.addColorStop(1, "rgba(247, 158, 152, 0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.ellipse(bx, 174, 19, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMasked(bctx, tc, maskCanvas, alpha, castShadow) {
    const tmp = document.createElement("canvas");
    tmp.width = SIZE;
    tmp.height = SIZE;
    const tctx = tmp.getContext("2d");
    tctx.drawImage(tc, 0, 0, SIZE, SIZE);
    tctx.globalCompositeOperation = "destination-out";
    tctx.drawImage(maskCanvas, 0, 0, SIZE, SIZE);

    bctx.save();
    if (castShadow) {
      bctx.shadowColor = "rgba(130, 68, 56, 0.20)";
      bctx.shadowBlur = 2.5;
      bctx.shadowOffsetX = 0;
      bctx.shadowOffsetY = 3;
    }
    bctx.globalAlpha = alpha;
    bctx.drawImage(tmp, 0, 0, SIZE, SIZE);
    bctx.restore();
  }

  function composeToCanvas(target, plan) {
    const cached = portCache.get(plan.key);
    const ctx = target.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (cached) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(cached, 0, 0, target.width, target.height);
      return true;
    }

    let missing = 0;
    const retry = () => composeToCanvas(target, plan);
    for (const st of plan.steps) {
      if (st.special) continue;
      if (!loadLayer(st.path, retry)) missing++;
      if (st.maskPath && !loadLayer(st.maskPath, retry)) missing++;
    }
    if (missing > 0) return false;

    const buf = document.createElement("canvas");
    buf.width = SIZE;
    buf.height = SIZE;
    const bctx = buf.getContext("2d");
    bctx.fillStyle = "#faf6f2";
    bctx.fillRect(0, 0, SIZE, SIZE);
    bctx.save();
    if (plan.kid) {
      bctx.translate(SIZE * 0.04, SIZE * 0.06);
      bctx.scale(0.92, 0.92);
    }
    for (const st of plan.steps) {
      if (st.special === "blush") { paintBlush(bctx, st.strong); continue; }
      const tc = getTintedCanvas(st.path, st.hex, st.mode);
      if (!tc) continue;
      const maskEntry = st.maskPath ? imgCache.get(st.maskPath) : null;
      if (maskEntry && maskEntry.ready && !maskEntry.failed && maskEntry.canvas) {
        drawMasked(bctx, tc, maskEntry.canvas, st.a, st.castShadow);
        continue;
      }
      bctx.save();
      if (st.castShadow) {
        bctx.shadowColor = st.castShadow === "bangs" ? "rgba(130, 68, 56, 0.20)" : "rgba(56, 40, 52, 0.22)";
        bctx.shadowBlur = 2.5;
        bctx.shadowOffsetX = 0;
        bctx.shadowOffsetY = st.castShadow === "bangs" ? 3 : 2.5;
      }
      bctx.globalAlpha = st.a;
      const sx = st.scaleX || 1.0;
      if (sx !== 1.0) {
        const dw = SIZE * sx;
        bctx.drawImage(tc, (SIZE - dw) / 2, 0, dw, SIZE);
      } else {
        bctx.drawImage(tc, 0, 0, SIZE, SIZE);
      }
      bctx.restore();
    }
    bctx.restore();

    portCache.set(plan.key, buf);
    if (portCache.size > MAX_PORT) portCache.delete(portCache.keys().next().value);

    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(buf, 0, 0, target.width, target.height);
    return true;
  }

  function renderCanvas(n, L, L32, size, fallbackCanvas) {
    const px = Math.max(96, Math.min(SIZE, Math.round((size || 64) * 2)));
    const c = document.createElement("canvas");
    c.width = px;
    c.height = px;
    c.style.width = (size || 64) + "px";
    c.style.height = (size || 64) + "px";
    c.style.imageRendering = "auto";
    c.dataset.p2d = "1";
    const plan = resolvePlan(n, L, L32);
    const done = composeToCanvas(c, plan);
    if (!done && fallbackCanvas) {
      const ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fallbackCanvas, 0, 0, px, px);
    }
    return c;
  }

  // Warm-preload core bases, nose, and common layers
  for (const p of [
    "base/f.png", "base/m.png", "base/d.png", "nose/default.png",
    "mouth/smile.png", "mouth/calm.png", "mouth/serious.png",
    "top/shirt.png", "top/shirt_back.png", "top/shirt_m.png", "top/shirt_m_back.png", "over/vest_m.png", "top/tunic.png", "top/tunic_back.png",
    "top/tunic_d.png", "top/tunic_d_back.png", "top/robe.png", "top/robe_back.png",
  ]) {
    loadLayer(p);
  }

  root.Portrait2D = {
    enabled: true,
    SIZE,
    renderCanvas,
    clearCache() { portCache.clear(); tintCache.clear(); },
  };
})(typeof window !== "undefined" ? window : globalThis);
