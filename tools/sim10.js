global.window = globalThis;
const path = require('path');
const dir = path.join(__dirname, '../game/');
for (const f of ['engine', 'content', 'pack-jeweler', 'pack-magic', 'game', 'sims', 'story']) require(dir + f + '.js');
const A = Asteria;

const seeds = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1, 2, 3];
for (const seed of seeds) {
  const t0 = Date.now();
  const w = A.newWorld(seed, 'sim10');
  const days = A.DPY * 10;
  for (let i = 0; i < days; i++) A.step(w);
  const ms = Date.now() - t0;
  const ev = w.events.filter(Boolean);
  const leasedNow = Object.values(w.assets || {}).filter((a) => a.lessor && a.owner !== null && a.owner !== undefined).length;
  const leaseEnd = ev.filter((e) => e.kind === 'lease_end').length;
  const debtNew = ev.filter((e) => e.kind === 'debt').length;
  const debtPaid = ev.filter((e) => e.kind === 'debt_paid' && !(e.data && e.data.dead)).length;
  const debtDef = ev.filter((e) => e.kind === 'debt_default').length;
  const hireNew = ev.filter((e) => e.kind === 'hire').length;
  const handOut = ev.filter((e) => e.kind === 'hand_out').length;
  const work = Object.values(w.assets || {}).filter((a) => ['plot', 'stall', 'workshop'].includes(a.kind));   // 017 땅
  const ownedNow = work.filter((a) => a.lessor === null || typeof a.lessor === 'number').length, rentedOut = work.filter((a) => typeof a.lessor === 'number').length, fallowNow = work.filter((a) => a.fallowing).length;
  const loans = ev.filter((e) => e.kind === 'loan').length, loanBad = ev.filter((e) => e.kind === 'debt_default' && e.data && typeof (w.debts || []).find(() => false) === 'undefined' && /에게 진/.test(e.text)).length, forgiven = ev.filter((e) => e.kind === 'debt_forgiven').length;   // 018
  const usurer = (w.defs.jobs || []).find((j) => /고리대금/.test(j.name)), usurerYear = usurer ? Math.floor(usurer.born / A.DPY) + 1 : null;
  const unions = (w.unions || []).length, unionMembers = (w.unions || []).reduce((a, u) => a + u.members.length, 0), unionHelp = ev.filter((e) => e.kind === 'union_help').length, unionFound = ev.filter((e) => e.kind === 'union_found').length;   // 019
  const landBuy = ev.filter((e) => e.kind === 'land_buy').length, landSell = ev.filter((e) => e.kind === 'land_sell').length, landRent = ev.filter((e) => e.kind === 'land_rent').length, landFallow = ev.filter((e) => e.kind === 'land_fallow').length;
  const alive = w.alive().filter((n) => A.isAdult(n));
  const golds = alive.map((n) => Math.max(0, n.gold || 0)).sort((a, b) => b - a);
  const totG = golds.reduce((a, b) => a + b, 0) || 1;
  const topN = Math.max(1, Math.ceil(golds.length * 0.1));
  const top10 = (golds.slice(0, topN).reduce((a, b) => a + b, 0) / totG) * 100;
  const careers = ev.filter((e) => e.kind === 'career').length;
  const avgCareer = careers / Math.max(1, w.npcs.length);
  const saveKB = (w.serialize().length / 1024).toFixed(0);
  console.log(JSON.stringify({
    seed, days, ms,
    leasedNow, leaseEnd,
    debtNew, debtPaid, debtDef,
    hireNew, handOut,
    unions, unionMembers, unionFound, unionHelp,
    loans, loanBad, forgiven, usurerYear,
    ownedNow, rentedOut, fallowNow, landBuy, landSell, landRent, landFallow,
    top10Pct: Number(top10.toFixed(1)),
    avgCareerPerNpc: Number(avgCareer.toFixed(2)),
    saveKB: Number(saveKB),
    aliveAdults: alive.length,
  }));
}
