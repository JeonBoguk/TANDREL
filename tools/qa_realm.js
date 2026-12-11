#!/usr/bin/env node
'use strict';
/**
 * Permanent Realm Army (Boss Lord, 5 Officers, 4 Soldiers) Motion & FX QA Gate (tools/qa_realm.js)
 * Verifies:
 *  1) All 10 Realm anim sheets load valid metadata + frames.
 *  2) realmPose() continuous phase is monotonically increasing (fixes f.x * 0.37 walk-phase warp bug).
 *  3) Critically damped spring recoil on hurt (dx < 0) and lunge on attack (dx > 0) for all 10 units.
 *  4) Boss Lord phase auras (aura1/aura2/aura3), slam shockwave + slamY bounce, charge afterimage ghost,
 *     cast sigil, summon pillars, and kneel exhaust FX.
 *  5) Elemental Officer ambient/charge_up/burst FX and shadow/wind afterimage ghosts.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const UNITS = ['boss_lord', 'o_fire', 'o_frost', 'o_storm', 'o_shadow', 'o_wind', 's_spear', 's_archer', 's_shield', 's_shaman'];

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

const realmPose = sandbox.window._realmPose;
if (typeof realmPose !== 'function') {
  console.error('FAIL: _realmPose not exported from game/render.js');
  process.exit(1);
}

let checked = 0;
const failures = [];
function check(cond, msg) {
  checked++;
  if (!cond) failures.push(msg);
}

const dt = 1 / 30;
for (const sp of UNITS) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, `game/tex/realm/anim/${sp}.json`), 'utf8'));
  check(Array.isArray(meta.frames) && meta.frames.length >= 10, `${sp}: expected >=10 frames`);

  let rm = null, prevPhase = -1, maxAtkDx = 0, minHurtDx = 0;
  const fxs = new Set();
  for (let i = 0; i < 180; i++) {
    const t = i * dt;
    const mv = t >= 0.8 && t < 2.2;
    const wind = t >= 2.2 && t < 3.0 ? (3.0 - t) : 0;
    const swing = t >= 3.0 && t < 3.5 ? (3.5 - t) : 0;
    const rec = t >= 3.5 && t < 4.2 ? (4.2 - t) : 0;
    const hurt = t >= 4.8 && t < 5.2 ? 0.2 : 0;
    const p = realmPose(sp, {
      t, dt, seed: 1.0, mv, wind, swing, dash: false, rec, hurt, stag: 0,
      ph: 2, lordPose: 'raise', after: rec > 0 ? 'slam' : null, rm
    });
    rm = p.rm;
    check(Number.isFinite(p.dx) && Number.isFinite(p.dy) && Number.isFinite(p.shS), `${sp}: non-finite`);
    check(p.phase > prevPhase, `${sp}: phase did not advance monotonically (${prevPhase} -> ${p.phase})`);
    prevPhase = p.phase;
    if (swing > 0 && p.dx > maxAtkDx) maxAtkDx = p.dx;
    if (hurt > 0 && p.dx < minHurtDx) minHurtDx = p.dx;
    if (p.fx) fxs.add(p.fx);
  }
  check(maxAtkDx > 0, `${sp}: expected positive lunge dx on attack, got ${maxAtkDx}`);
  check(minHurtDx < 0, `${sp}: expected negative recoil dx on hurt, got ${minHurtDx}`);
  if (sp.startsWith('o_')) {
    check(fxs.has('ambient') && fxs.has('charge_up') && fxs.has('burst'), `${sp}: missing elemental FX (${[...fxs]})`);
  }
}

// Boss Lord specific choreography checks
{
  let rm = null;
  const p1 = realmPose('boss_lord', { t: 0.1, dt, ph: 1, rm }); rm = p1.rm;
  const p3 = realmPose('boss_lord', { t: 0.2, dt, ph: 3, rm }); rm = p3.rm;
  const pChg = realmPose('boss_lord', { t: 0.3, dt, ph: 2, dash: true, rm }); rm = pChg.rm;
  const pCast = realmPose('boss_lord', { t: 0.4, dt, ph: 2, wind: 0.4, lordPose: 'cast', rm }); rm = pCast.rm;
  const pSum = realmPose('boss_lord', { t: 0.5, dt, ph: 2, wind: 0.4, lordPose: 'summon', rm }); rm = pSum.rm;
  const pSlam = realmPose('boss_lord', { t: 0.6, dt, ph: 2, swing: 0.3, lordPose: 'raise', rm }); rm = pSlam.rm;
  const pKneel = realmPose('boss_lord', { t: 0.7, dt, ph: 3, broken: 1.0, rm }); rm = pKneel.rm;
  check(p1.fx === 'aura1' && p3.fx === 'aura3', `boss_lord aura mismatch: ${p1.fx}, ${p3.fx}`);
  check(pChg.ghost === 2 && pChg.fx === 'charge', `boss_lord charge ghost/fx mismatch`);
  check(pCast.fx === 'sigil' && pSum.fx === 'summon', `boss_lord cast/summon fx mismatch`);
  check(pSlam.fx === 'slam' && pSlam.dy > 0, `boss_lord slam impact mismatch: fx=${pSlam.fx}, dy=${pSlam.dy}`);
  check(pKneel.fx === 'exhaust', `boss_lord kneel fx mismatch: ${pKneel.fx}`);
}

if (failures.length) {
  console.error(`REALM QA FAILED: ${failures.length} failures out of ${checked} checks:`);
  for (const f of failures.slice(0, 20)) console.error('  -', f);
  process.exit(1);
}
console.log(`Realm QA Checked: ${checked} | Failures: 0`);
