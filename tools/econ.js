/* 경제 잴 도구 (tasks/020, docs/ECONOMY.md 2장 · 4-8장)
 * node tools/econ.js [시드…] [--warm 200] [--days 240] [--json] [--engine]
 * 브라우저 없이 세계를 돌려 직업별 벌이 · 돈 쏠림 · 밥값 · 곳간 · 고용을 재고, 4-8 건강 검사를 찍는다. 게임 코드는 바꾸지 않는다.
 * 워밍업 뒤에는 실제 게임처럼 지도를 세우고 날마다 우리 · 목동 · 재봉사 · 탑주까지 돌린다. 예전 기준값처럼 엔진만 돌리려면 --engine (docs/ECONOMY.md 14) */
global.window = globalThis;
const path = require('path');
const dir = path.join(__dirname, '../game/');
for (const f of ['engine', 'content', 'pack-jeweler', 'pack-magic', 'game', 'sims', 'story']) require(dir + f + '.js');
const A = Asteria;

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? Number(argv[i + 1]) : d; };
const json = argv.includes('--json'), engineOnly = argv.includes('--engine'), warm = opt('--warm', 200), days = opt('--days', 240);
const seeds = argv.filter((a, i) => /^\d+$/.test(a) && !['--warm', '--days'].includes(argv[i - 1])).map(Number);
if (!seeds.length) seeds.push(1, 2, 3, 42);

const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const r2 = (v) => (v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v * 100) / 100);
const asks = {}, jobs = {}, prices = {}, granary = [], hire = { active: 0, samples: 0, lens: [] }, worlds = [];
const mealN = [0, 0, 0, 0]; let oneMeal3 = 0;   // 하루 끼니 0~3 (지시서 022) · 사흘 넘게 한 끼 이하인 어른
let hungry3 = 0, adultDays = 0;   // 사흘 넘게 배고픈 어른 (끼니 체계가 생기기 전에는 hunger ≥ 2가 사흘 넘게)
const t0 = Date.now();
for (const seed of seeds) {
  const w = A.newWorld(seed, 'econ');
  for (let i = 0; i < warm; i++) A.step(w);
  if (!engineOnly) Game.setup(w);
  const money = () => (A.worldMoney ? A.worldMoney(w) : w.npcs.filter((n) => n.alive).reduce((s, n) => s + (n.gold || 0), 0));   // 세계 돈 = 소지 + 금고 (+ 곳간 · 공사 · 조합 주머니)
  const treasury = () => Object.values(w.towns).reduce((s, t) => s + (t.treasury || 0), 0);
  const m0 = money(), tr0 = treasury(), since = new Map(), streak = new Map();
  for (let d = 0; d < days; d++) {
    const before = new Map();
    for (const n of w.alive()) if (A.isAdult(n) && n.controller !== 'player')
      before.set(n.id, { g: n.gold || 0, job: n.job, h: n.hunger, tag: A.hireOfHand(w, n.id) ? '일손' : A.hiresOf(w, n.id).length ? '주인' : A.leaseOf(w, n) ? '세' : '' });
    for (const t of Object.values(w.towns)) {
      const res = w.residents(t.id).length; if (!res || t.fallen) continue;
      const p = w.foodPrice(t); prices[p] = (prices[p] || 0) + 1; granary.push(t.food / res);
    }
    A.step(w); if (!engineOnly) { Game.herdDays(w); Game.updateWalkers(w, 0.05); }
    if (A.priceFloor) for (const t of Object.values(w.towns)) if (!t.fallen) for (const id of Object.keys(t.ask || {})) {   /* 부르는 값 (지시서 021) */
      const k = `${seed}:${t.id}:${id}`, v = t.ask[id], a = asks[k];
      if (!a) asks[k] = { id, v0: v, max: v, min: v, v }; else { a.max = Math.max(a.max, v); a.min = Math.min(a.min, v); a.v = v; }
    }
    for (const [id, b] of before) {
      const n = w.npcs[id]; if (!n.alive || n.job !== b.job) continue;
      for (const key of b.tag ? [b.job, `${b.job}(${b.tag})`] : [b.job]) {
        const a = (jobs[key] = jobs[key] || { days: 0, net: 0, gold: 0, hungry: 0 });
        a.days++; a.net += (n.gold || 0) - b.g; a.gold += n.gold || 0; a.hungry += n.hunger > b.h ? 1 : 0;
      }
      const s = n.hunger >= 2 ? (streak.get(id) || 0) + 1 : 0; streak.set(id, s); adultDays++; if (s > 3) hungry3++;
      if (n.meals && n.meals.length) { const k = Math.min(3, n.meals[n.meals.length - 1]); mealN[k]++; if (n.meals.length >= 4 && n.meals.slice(-4).every((x) => x <= 1)) oneMeal3++; }
    }
    const hs = w.hires || []; hire.active += hs.length; hire.samples++;
    const now = new Set(hs.map((h) => `${h.boss}:${h.hand}:${h.since}`));
    for (const k of now) if (!since.has(k)) since.set(k, +k.split(':')[2]);
    for (const [k, s] of [...since]) if (!now.has(k)) { hire.lens.push(w.day - s); since.delete(k); }
  }
  const adults = w.alive().filter((n) => A.isAdult(n)), gs = adults.map((n) => Math.max(0, n.gold || 0)).sort((a, b) => b - a), tot = gs.reduce((a, b) => a + b, 0) || 1;
  const byJob = {}; for (const n of adults) byJob[n.job] = (byJob[n.job] || 0) + Math.max(0, n.gold || 0);
  const topJob = Object.entries(byJob).sort((a, b) => b[1] - a[1])[0] || ['-', 0];
  const m1 = money(), tr1 = treasury();
  worlds.push({ seed, adults: adults.length, money0: Math.round(m0), money1: Math.round(m1), moneyPct: Math.round((m1 / Math.max(1, m0) - 1) * 100),
    treasury0: Math.round(tr0), treasury1: Math.round(tr1), top10Pct: Math.round(gs.slice(0, Math.ceil(gs.length / 10)).reduce((a, b) => a + b, 0) / tot * 100),
    median: Math.round(q(gs, 0.5) || 0), topJob: topJob[0], topJobPct: Math.round(topJob[1] / tot * 100),
    farmShare: Math.round(adults.filter((n) => n.job === 'farmer').length / Math.max(1, adults.length) * 100),
    farmRatio: (() => { const f = adults.filter((n) => n.job === 'farmer').map((n) => n.earn30 || 0), o = adults.filter((n) => n.job !== 'farmer').map((n) => n.earn30 || 0).sort((a, b) => a - b); const om = o.length ? o[Math.floor(o.length / 2)] : 0; return om > 0 && f.length ? Math.round(f.reduce((a, b) => a + b, 0) / f.length / om * 100) / 100 : null; })() });   /* 8장 농부 */
}
const jobRows = Object.entries(jobs).filter(([, a]) => a.days >= 100).map(([k, a]) => {
  const id = k.replace(/\(.*/, ''), tag = (k.match(/\((.*)\)/) || [])[1];
  return { job: k, name: ((A.JOBS[id] || {}).name || id) + (tag ? `(${tag})` : ''), days: a.days, net: r2(a.net / a.days), gold: Math.round(a.gold / a.days), hungryPct: r2(a.hungry / a.days * 100) };
}).sort((a, b) => b.net - a.net);
const askRows = {}; for (const a of Object.values(asks)) { const r = (askRows[a.id] = askRows[a.id] || { id: a.id, n: 0, v0: [], v: [], jump: 0, floor: 0 }); r.n++; r.v0.push(a.v0); r.v.push(a.v); if (a.max > a.v0 * 10) r.jump++; if (a.v <= A.priceFloor(a.id) + 0.01) r.floor++; }
const askTable = Object.values(askRows).filter((r) => r.n >= 2).map((r) => ({ id: r.id, towns: r.n, start: r2(q(r.v0, 0.5)), end: r2(q(r.v, 0.5)), endMax: r2(Math.max(...r.v)), jumpPct: r2(r.jump / r.n * 100), floorPct: r2(r.floor / r.n * 100) })).sort((a, b) => a.id.localeCompare(b.id));
const askAll = Object.values(asks), jumpPct = askAll.length ? r2(askAll.filter((a) => a.max > a.v0 * 10).length / askAll.length * 100) : null, floorPct = askAll.length ? r2(askAll.filter((a) => a.v <= A.priceFloor(a.id) + 0.01).length / askAll.length * 100) : null;
const totP = Object.values(prices).reduce((a, b) => a + b, 0) || 1;
const lens = hire.lens;
const out = {
  seeds, warm, days, ms: Date.now() - t0, jobs: jobRows, worlds,
  foodPrice: Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, r2(v / totP * 100)])),
  granaryDays: { p10: r2(q(granary, 0.1)), p50: r2(q(granary, 0.5)), p90: r2(q(granary, 0.9)) },
  hires: { perWorld: r2(hire.active / Math.max(1, hire.samples)), ended: lens.length, lenMedian: q(lens, 0.5), lenMean: r2(lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length)) },
  longHungryPct: r2(hungry3 / Math.max(1, adultDays) * 100),
  mealPct: mealN.map((v) => r2(v / Math.max(1, mealN.reduce((a, b) => a + b, 0)) * 100)), oneMealPct: r2(oneMeal3 / Math.max(1, adultDays) * 100),
  asks: askTable, askJumpPct: jumpPct, askFloorPct: floorPct,
};
/* 4-8 건강 검사: 아직 없는 체계는 '-' (끼니 수 · 물건 값 · 바깥 문) */
const mx = (k) => Math.max(...worlds.map((x) => x[k])), mn = (k) => Math.min(...worlds.map((x) => x[k]));
const nets = jobRows.filter((r) => !r.job.includes('(')).map((r) => r.net);
out.health = [
  ['오래 굶는 어른 (사흘 넘게 배고픔) < 5%', `${out.longHungryPct}%`, out.longHungryPct < 5],
  ['사흘 넘게 하루 한 끼 이하인 어른 < 5%', `${out.oneMealPct}%`, out.oneMealPct < 5],
  ['끼니 1 · 2 · 3이 고루', `0끼 ${out.mealPct[0]}% · 1끼 ${out.mealPct[1]}% · 2끼 ${out.mealPct[2]}% · 3끼 ${out.mealPct[3]}%`, out.mealPct[1] > 0 && out.mealPct[2] > 0 && out.mealPct[3] > 0],
  ['물건 값이 열 배 넘게 뛰거나 바닥에 붙지 않음 (뛴 것 0% · 바닥 < 30%)', jumpPct === null ? '-' : `열 배 ${jumpPct}% · 바닥 ${floorPct}%`, jumpPct === null ? null : jumpPct === 0 && floorPct < 30],
  ['위 10%가 쥔 돈 < 60%', `${mn('top10Pct')}~${mx('top10Pct')}%`, mx('top10Pct') < 60],
  ['한 직업이 쥔 돈 < 25%', `${mn('topJobPct')}~${mx('topJobPct')}%`, mx('topJobPct') < 25],
  ['세계 돈 ±20%', `${mn('moneyPct')}~${mx('moneyPct')}%`, mx('moneyPct') <= 20 && mn('moneyPct') >= -20],
  ['금고가 쌓이기만 하지 않음 (끝 ≤ 처음 × 1.5)', worlds.map((x) => `${x.treasury0}→${x.treasury1}`).join(' '), worlds.every((x) => x.treasury1 <= x.treasury0 * 1.5)],
  ['곳간: 어른당 15~40일 치 (가운데 값)', `${out.granaryDays.p50}일`, out.granaryDays.p50 >= 15 && out.granaryDays.p50 <= 40],
  ['밀 값이 바닥에 붙은 날 < 30%', (() => { const r = askTable.find((x) => x.id === 'wheat'); return r ? `${r.floorPct}%` : '-'; })(), (() => { const r = askTable.find((x) => x.id === 'wheat'); return r ? r.floorPct < 30 : null; })()],
  ['농부 한 철 벌이 ≥ 다른 일 가운데 값 × 0.6', worlds.map((x) => x.farmRatio).join(' · '), worlds.every((x) => x.farmRatio === null || x.farmRatio >= 0.6)],
  ['농부 몫: 어른의 20~45%', `${mn('farmShare')}~${mx('farmShare')}%`, mn('farmShare') >= 20 && mx('farmShare') <= 45],
  ['직업별 하루 순벌이가 한쪽으로 쏠리지 않음 (최대 − 최소 < 3닢)', `${r2(Math.min(...nets))} ~ ${r2(Math.max(...nets))}`, Math.max(...nets) - Math.min(...nets) < 3],
].map(([name, value, ok]) => ({ name, value, ok }));

if (json) { console.log(JSON.stringify(out)); process.exit(0); }
console.log(`경제 잼: 시드 ${seeds.join(' ')} · ${warm}일 뒤 ${days}일 · ${(out.ms / 1000).toFixed(1)}초`);
console.log('\n직업별 (같은 직업으로 산 날만, 하루 순벌이 · 평균 소지 · 배고파진 날)');
for (const r of jobRows) console.log(`  ${r.name.padEnd(12)} ${String(r.net).padStart(7)}  ${String(r.gold).padStart(6)}  ${String(r.hungryPct).padStart(5)}%  (${r.days}일)`);
console.log('\n세계');
for (const x of worlds) console.log(`  시드 ${String(x.seed).padStart(3)}  어른 ${x.adults}  돈 ${x.money0}→${x.money1} (${x.moneyPct >= 0 ? '+' : ''}${x.moneyPct}%)  금고 ${x.treasury0}→${x.treasury1}  위10% ${x.top10Pct}%  중앙값 ${x.median}  가장 많이 쥔 직업 ${(A.JOBS[x.topJob] || {}).name || x.topJob} ${x.topJobPct}%`);
console.log(`\n밥값(마을 · 날): ${Object.entries(out.foodPrice).map(([k, v]) => `${k}닢 ${v}%`).join(' · ')}`);
console.log(`곳간 일수(식량 / 사람) 10 · 50 · 90%: ${out.granaryDays.p10} · ${out.granaryDays.p50} · ${out.granaryDays.p90}`);
console.log(`고용: 한 세계 늘 ${out.hires.perWorld}건 · 끝난 고용 ${out.hires.ended}건 · 길이 중앙값 ${out.hires.lenMedian}일 · 평균 ${out.hires.lenMean}일`);
if (askTable.length) { console.log('\n부르는 값 (마을 × 물건, 중앙값 처음 → 끝 · 끝 최댓값 · 열 배 뛴 % · 바닥 %)'); for (const r of askTable) console.log(`  ${(((Game.ITEMS || {})[r.id] || {}).name || r.id).padEnd(8)} ${String(r.start).padStart(6)} → ${String(r.end).padStart(6)}  최대 ${String(r.endMax).padStart(6)}  ${r.jumpPct}%  ${r.floorPct}%  (${r.towns}곳)`); }
console.log('\n건강 검사 (docs/ECONOMY.md 4-8)');
for (const h of out.health) console.log(`  ${h.ok === null ? '  -  ' : h.ok ? ' OK  ' : '넘음 '} ${h.name}: ${h.value}`);
