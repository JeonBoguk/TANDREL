const fs = require("fs");
const path = require("path");
global.window = globalThis;
const G = path.join(__dirname, "..", "game");
require(path.join(G, "art16.js"));
require(path.join(G, "mannequin32.js"));
require(path.join(G, "parts32.js"));
const ART = globalThis.Art16, R = ART.RAMPS;

const base = {
  skin: R.skin.fair,
  hair: ["#4a3020", "#6a4830", "#8a6440"],
  hairStyle32: "short",
  eye: "#4a6a8a",
  shirt: ["#a82e2a", "#d0463e", "#e87066"],
  pants: ["#3a485a", "#526680", "#7088a4"],
  top: "shirt"
};

// Tailor custom tartan plaid pattern (8x8)
const TARTAN = {
  fw: 8, fh: 8,
  cols: ["#2a3c6a", "#c83832", "#e8c458", "#f4f0e6"],
  f: [
    "00100010",
    "00100010",
    "11211121",
    "00100010",
    "00100010",
    "00100010",
    "11211121",
    "00100010"
  ].join("")
};

const OUTFITS = {
  shirt:    { ...base, top: "shirt" },
  tunic:    { ...base, top: "tunic", shirt: ["#2e6a3e", "#449058", "#6cb47a"] },
  robe:     { ...base, top: "robe",  shirt: ["#502888", "#7444b8", "#9e6ee0"] },
  skirt:    { ...base, top: "shirt", shirt: ["#d8cfc0", "#f0e8da", "#ffffff"], bottom: "skirt", pants: ["#7a2648", "#a43864", "#c85886"], over: "apron", apron: ["#c8a858", "#e4c878", "#f8e4a0"] },
  vest:     { ...base, top: "shirt", shirt: ["#d8cfc0", "#f0e8da", "#ffffff"], over: "vest", vest: ["#583822", "#7c5234", "#a47450"] },
  overalls: { ...base, top: "shirt", over: "overalls", overPal: ["#2c528c", "#4270b4", "#6494d8"] },
  tailor:   { ...base, top: "tunic", topD: TARTAN, bottom: "skirt", bottomD: TARTAN },
  beast:    { ...base, top: "tunic", shirt: ["#2e6a3e", "#449058", "#6cb47a"], beast: "fox", short: false },
  shorty:   { ...base, top: "shirt", short: true }
};

function analyzeBuf(B, opts = {}) {
  const { w, h, px } = B;
  let x0 = w, x1 = -1, y0 = h, y1 = -1, total = 0;
  const rowW = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let rx0 = w, rx1 = -1, cnt = 0;
    for (let x = 0; x < w; x++) {
      if ((px[y * w + x] >>> 24) > 0) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x < rx0) rx0 = x; if (x > rx1) rx1 = x;
        cnt++; total++;
      }
    }
    rowW[y] = cnt;
  }
  const issues = [];
  if (total < 150) issues.push(`too_few_pixels(${total})`);
  if (x0 < 1 || x1 >= w - 1) issues.push(`horiz_clip(x=${x0}..${x1})`);
  if (y0 < 1) issues.push(`top_clip(y0=${y0})`);
  const expectedMinY1 = opts.lift ? 73 : 76;
  if (y1 < expectedMinY1 || y1 > 79) issues.push(`ground_y1(${y1})`);

  // Check neck connectivity (scan middle 35%..65% of character height for 0-pixel breaks or <4px stick necks)
  if (!opts.skipNeck) {
    const chH = y1 - y0;
    const ny0 = Math.floor(y0 + chH * 0.30), ny1 = Math.floor(y0 + chH * 0.62);
    let minW = 999, minY = -1;
    for (let y = ny0; y <= ny1; y++) {
      if (rowW[y] < minW) { minW = rowW[y]; minY = y; }
    }
    if (minW === 0) issues.push(`detached_gap(y=${minY})`);
    else if (minW < 4) issues.push(`thin_stick_neck(w=${minW},y=${minY})`);
  }

  // Connected components (8-connected) when no VFX/prop expected
  if (!opts.allowMultiCC) {
    const vis = new Uint8Array(w * h);
    const comps = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const idx = y * w + x;
      if ((px[idx] >>> 24) === 0 || vis[idx]) continue;
      let sz = 0, q = [idx]; vis[idx] = 1;
      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi], cx = cur % w, cy = (cur / w) | 0;
        sz++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const ni = ny * w + nx;
          if (!vis[ni] && (px[ni] >>> 24) > 0) { vis[ni] = 1; q.push(ni); }
        }
      }
      comps.push(sz);
    }
    comps.sort((a, b) => b - a);
    if (comps.length > 1 && comps[1] >= 6) {
      issues.push(`detached_blob(sizes=${comps.slice(0, 3).join(",")})`);
    }
  }
  return { x0, x1, y0, y1, total, issues };
}

const MOVE_FRAMES = [0, 1, "h1", 3, "h3", "rA", "rF1", "rB", "rF2"];
const CROUCH_FRAMES = ["crouch0", "crouch1"];
const ACTION_FRAMES = [
  "ham0", "ham2", "ham1", "till0", "till2", "till1",
  "atk0", "atk2", "atk1", "cast0", "cast2", "cast1",
  "wave0", "wave1", "pray0", "pray1", "read0", "read2", "read1",
  "sweep0", "sweep2", "sweep1", "stir0", "stir2", "stir1",
  "raise0", "raise2", "raise1", "sit0", "sit1", "kneel0", "kneel1"
];

let totalChecked = 0, failures = [];

// 1. Move & Crouch across ALL 4 directions & ALL 9 outfits
for (const dir of ["down", "right", "left", "up"]) {
  for (const fk of [...MOVE_FRAMES, ...CROUCH_FRAMES]) {
    const lift = fk === "rF1" || fk === "rF2" || fk === "h1" || fk === "h3";
    for (const [oname, look] of Object.entries(OUTFITS)) {
      totalChecked++;
      try {
        const B = ART.personFrame32(look, dir, fk);
        const r = analyzeBuf(B, { lift });
        if (r.issues.length) failures.push({ test: `${dir}/${fk}/${oname}`, issues: r.issues, box: [r.x0, r.y0, r.x1, r.y1] });
      } catch (e) {
        failures.push({ test: `${dir}/${fk}/${oname}`, issues: ["CRASH: " + e.message] });
      }
    }
  }
}

// 2. Side Actions across right & left & ALL 9 outfits
for (const dir of ["right", "left"]) {
  for (const fk of ACTION_FRAMES) {
    const hasVfx = fk === "atk2" || fk.startsWith("cast");
    for (const [oname, look] of Object.entries(OUTFITS)) {
      totalChecked++;
      try {
        const B = ART.personFrame32(look, dir, fk);
        const r = analyzeBuf(B, { allowMultiCC: hasVfx });
        if (r.issues.length) failures.push({ test: `${dir}/${fk}/${oname}`, issues: r.issues, box: [r.x0, r.y0, r.x1, r.y1] });
      } catch (e) {
        failures.push({ test: `${dir}/${fk}/${oname}`, issues: ["CRASH: " + e.message] });
      }
    }
  }
}

// 3. Tools & Props in Action poses (verify non-zero tool diff & hand-tool contact!)
const TOOL_CASES = [
  ["ham0", "hammer"], ["ham2", "hammer"], ["ham1", "hammer"],
  ["till0", "hoe"], ["till2", "hoe"], ["till1", "hoe"],
  ["atk0", "sword"], ["atk2", "sword"], ["atk1", "sword"],
  ["cast0", "staff"], ["cast2", "staff"], ["cast1", "staff"],
  ["sweep0", "broom"], ["sweep2", "broom"], ["sweep1", "broom"],
  ["stir0", "ladle", true], ["stir2", "ladle", true], ["stir1", "ladle", true],
  ["raise0", "staff"], ["raise2", "staff"], ["raise1", "staff"],
  ["read0", "book"], ["read1", "book"]
];
const G3 = ["#00c000", "#00e000", "#00ff00"];
const isGreen = (v) => { const r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255; return (v >>> 24) > 0 && g > r + 60 && g > b + 60; };

for (const [fk, prop, pot] of TOOL_CASES) {
  for (const dir of ["right", "left"]) {
    totalChecked++;
    try {
      const L = { ...OUTFITS.shirt, skin: G3, prop, pot: !!pot };
      const a = ART.personFrame32(L, dir, fk);
      const b = ART.personFrame32({ ...L, prop: null, pot: false }, dir, fk);
      let diffPx = 0, touchPx = 0;
      for (let y = 1; y < a.h - 1; y++) for (let x = 1; x < a.w - 1; x++) {
        const i = y * a.w + x;
        if (a.px[i] !== b.px[i] && !isGreen(a.px[i])) {
          diffPx++;
          let nearHand = false;
          for (let dy = -2; dy <= 2 && !nearHand; dy++) for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < a.w && ny >= 0 && ny < a.h && isGreen(a.px[ny * a.w + nx])) { nearHand = true; break; }
          }
          if (nearHand) touchPx++;
        }
      }
      if (diffPx < 10) failures.push({ test: `tool:${dir}/${fk}/${prop}`, issues: [`tool_missing(diff=${diffPx})`] });
      else if (touchPx < 2 && !pot) failures.push({ test: `tool:${dir}/${fk}/${prop}`, issues: [`tool_not_touching_hand(touch=${touchPx},diff=${diffPx})`] });
    } catch (e) {
      failures.push({ test: `tool:${dir}/${fk}/${prop}`, issues: ["CRASH: " + e.message] });
    }
  }
}


// 4. Art-Style Consistency Gate (compare Method B body INK density & 4-tone contrast against eb31501 ground truth!)
function bodyStyleStats(B) {
  const { w, h, px } = B;
  let y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] >>> 24) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bodyY0 = Math.floor(y0 + (y1 - y0) * 0.48);
  let total = 0, ink = 0, deep = 0, bright = 0;
  for (let y = bodyY0; y <= y1; y++) for (let x = 0; x < w; x++) {
    const v = px[y * w + x];
    if ((v >>> 24) === 0) continue;
    total++;
    const r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
    if (r === 0x2a && g === 0x22 && b === 0x26) { ink++; deep++; }
    else {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 75) deep++;
      else if (lum >= 130) bright++;
    }
  }
  return {
    inkPct: +(100 * ink / Math.max(1, total)).toFixed(1),
    deepPct: +(100 * deep / Math.max(1, total)).toFixed(1),
    brightPct: +(100 * bright / Math.max(1, total)).toFixed(1)
  };
}
const REF_STYLE = {
  down:  bodyStyleStats(ART.personFrame32(OUTFITS.shirt, "down", 0)),
  up:    bodyStyleStats(ART.personFrame32(OUTFITS.shirt, "up", 0)),
  right: bodyStyleStats(ART.personFrame32(OUTFITS.shirt, "right", 1)),
};
console.log("Style Ref (eb31501):", REF_STYLE);

const STYLE_TARGETS = [
  ["down", "crouch0"], ["down", "crouch1"],
  ["up", "crouch0"], ["up", "crouch1"],
  ...ACTION_FRAMES.map((fk) => ["right", fk]),
  ["right", "crouch0"], ["right", "crouch1"]
];
for (const [dir, fk] of STYLE_TARGETS) {
  totalChecked++;
  const st = bodyStyleStats(ART.personFrame32(OUTFITS.shirt, dir, fk));
  const ref = REF_STYLE[dir];
  const errs = [];
  if (st.inkPct < ref.inkPct - 8) errs.push(`faint_outline(ink=${st.inkPct}% vs ref ${ref.inkPct}%)`);
  if (st.deepPct < ref.deepPct - 12) errs.push(`washed_out_shading(deep=${st.deepPct}% vs ref ${ref.deepPct}%)`);
  if (st.brightPct > ref.brightPct + 9) errs.push(`too_bright(bright=${st.brightPct}% vs ref ${ref.brightPct}%)`);
  if (errs.length) failures.push({ test: `style:${dir}/${fk}`, issues: errs });
}


// 5. Crouch Leg-Compression Check (front/back deep crouch MUST be genuinely shorter than standing!)
for (const dir of ["down", "up"]) {
  totalChecked++;
  const idleR = analyzeBuf(ART.personFrame32(OUTFITS.shirt, dir, 0));
  const crR   = analyzeBuf(ART.personFrame32(OUTFITS.shirt, dir, "crouch0"));
  const drop  = (idleR.y1 - idleR.y0) - (crR.y1 - crR.y0);
  if (drop < 7) failures.push({ test: `crouch_compress:${dir}`, issues: [`legs_not_compressed(height_drop=${drop}px < 7px)`] });
}

// 6. Race & Customization Matrix QA (Beastkin ears/tails, Wizard hat, Hood, Long hair+Beard, Horns+Tail, Short Dwarf)
const RACE_CASES = {
  fox:      { ...base, hair: ["#a8481c", "#d46a2c", "#f0944c"], beast: "fox", top: "tunic" },
  rabbit:   { ...base, hair: ["#8a7a70", "#b8a89e", "#dcd0c8"], beast: "rabbit", bottom: "skirt" },
  dog:      { ...base, hair: ["#5a3e28", "#845e3e", "#b0845c"], beast: "dog", over: "overalls" },
  wizard:   { ...base, hat32: "wizard", top: "robe" },
  hood:     { ...base, hat32: "hood", top: "robe" },
  longbrd:  { ...base, hairStyle32: "long", beard: true, over: "vest" },
  horns:    { ...base, horns: "long", tail: "scale", top: "tunic" },
  shorty2:  { ...base, short: true, beard: true, hat32: "helmet", top: "tunic" },
};
for (const [rname, look] of Object.entries(RACE_CASES)) {
  for (const [dir, fk] of [["right", "ham1"], ["right", "crouch0"], ["left", "crouch0"], ["down", "crouch0"], ["up", "crouch0"]]) {
    totalChecked++;
    const r = analyzeBuf(ART.personFrame32(look, dir, fk));
    if (r.issues.length) failures.push({ test: `race:${rname}/${dir}/${fk}`, issues: r.issues, box: [r.x0, r.y0, r.x1, r.y1] });
  }
}

// 7. Back-view L.tail (dragon/demon tail) presence check across up idle & up crouch0
for (const fk of [0, "crouch0"]) {
  totalChecked++;
  const withT = ART.personFrame32({ ...base, horns: "long", tail: "scale", top: "tunic" }, "up", fk);
  const noT   = ART.personFrame32({ ...base, horns: "long", tail: null, top: "tunic" }, "up", fk);
  let diff = 0;
  for (let i = 0; i < withT.px.length; i++) if (withT.px[i] !== noT.px[i]) diff++;
  if (diff < 8) failures.push({ test: `up_tail:${fk}`, issues: [`dragon_tail_missing(diff=${diff})`] });
}
console.log(`QA Checked: ${totalChecked} | Failures: ${failures.length}`);
for (const f of failures.slice(0, 40)) {
  console.log("  FAIL:", f.test, f.issues.join(", "), f.box ? `box=${f.box.join(",")}` : "");
}
if (failures.length > 40) console.log(`  ... and ${failures.length - 40} more`);
process.exit(failures.length ? 1 : 0);
