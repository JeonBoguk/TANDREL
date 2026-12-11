#!/usr/bin/env node
'use strict';
/**
 * Permanent Anti-Robotic Human/NPC Motion QA Gate (tools/qa_human_organic.js)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = {
  window: {
    Game: { T: {}, O: {}, MAP: { getT: () => 0, buildings: [] }, MW: 64, MH: 64 },
    Asteria: {},
    Art16: { RAMP: new Proxy({}, { get: () => ['#000', '#111', '#222', '#333'] }) },
  },
  console, Math, Map, Set, Array, Object, Number, String, Boolean, JSON, Promise,
  setTimeout: () => 0, clearTimeout: () => {},
};
sandbox.window.window = sandbox.window;
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'game/render.js'), 'utf8'), sandbox, { filename: 'game/render.js' });

const humanPose = sandbox.window._humanPose;
if (typeof humanPose !== 'function') {
  console.error('FAIL: _humanPose not exported from game/render.js');
  process.exit(1);
}

let checked = 0;
const failures = [];
function check(cond, msg) {
  checked++;
  if (!cond) failures.push(msg);
}

const dt = 1 / 30;

// 1) Twin NPCs standing & walking must diverge organically (no robotic lockstep)
{
  let hmA = null, hmB = null;
  const actsA = [], actsB = [], dirsA = new Set(), modsA = new Set();
  for (let i = 0; i < 420; i++) {
    const t = i * dt;
    const mv = t >= 8.0;
    const pA = humanPose({ t, dt, seed: 1.2, moving: mv, dir: 'down', hm: hmA }); hmA = pA.hm;
    const pB = humanPose({ t, dt, seed: 8.7, moving: mv, dir: 'down', hm: hmB }); hmB = pB.hm;
    if (!mv) {
      if (actsA[actsA.length - 1] !== pA.idleAct) actsA.push(pA.idleAct);
      if (actsB[actsB.length - 1] !== pB.idleAct) actsB.push(pB.idleAct);
      dirsA.add(pA.dir);
      modsA.add(pA.mod);
    }
    check(Number.isFinite(pA.dx) && Number.isInteger(pA.walkIdx), 'non-finite humanPose');
  }
  check(new Set(actsA).size >= 3, `NPC idle lacks variety: ${actsA.join(',')}`);
  check(actsA.join(',') !== actsB.join(','), 'Twin NPCs stayed in robotic lockstep');
  check(dirsA.has('down') && (dirsA.has('left') || dirsA.has('right')), `NPC never glanced around: ${[...dirsA]}`);
  check(modsA.has('breathe') && (modsA.has('shift_l') || modsA.has('shift_r')), `NPC missing breathe/shift mods: ${[...modsA]}`);
  check(Math.abs(hmA.tempoMod - hmB.tempoMod) > 0.001, 'Twin NPCs lacked tempo drift');
}

// 2) Working NPC must take natural breather pauses (not nonstop wind-up toy)
{
  let hm = null, pausedFrames = 0, activeFrames = 0;
  for (let i = 0; i < 360; i++) {
    const p = humanPose({ t: i * dt, dt, seed: 2.3, moving: false, work: true, dir: 'right', hm }); hm = p.hm;
    if (p.workPaused) pausedFrames++; else activeFrames++;
  }
  check(pausedFrames > 10 && activeFrames > 100, `Working NPC should mix active (${activeFrames}) and breather pauses (${pausedFrames})`);
}

// 3) Player direction must NEVER be overridden by NPC glances, and hurt flash must recoil smoothly
{
  let hm = null, minDx = 0;
  for (let i = 0; i < 240; i++) {
    const t = i * dt;
    const flash = t >= 4.0 && t < 4.25;
    const p = humanPose({ t, dt, seed: 0.5, moving: false, isPlayer: true, dir: 'down', flash, hm }); hm = p.hm;
    check(p.dir === 'down', `Player dir overridden to ${p.dir}`);
    if (flash && p.dx < minDx) minDx = p.dx;
  }
  check(minDx < 0, `Player hurt recoil expected dx < 0, got ${minDx}`);
}

if (failures.length) {
  console.error(`HUMAN ORGANIC QA FAILED: ${failures.length} failures out of ${checked} checks:`);
  for (const f of failures.slice(0, 20)) console.error('  -', f);
  process.exit(1);
}
console.log(`Human Organic QA Checked: ${checked} | Failures: 0`);
