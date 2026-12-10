/* 돈 흐름 잴 도구 (docs/ECONOMY.md 10-4)
 * node tools/flow.js [시드…] [--warm 200] [--days 120] [--json 파일]
 * 세계를 돌리며 금화가 누구(직업 · 금고 · 곳간 …)에게서 누구에게로 갔는지 센다. 게임 코드는 바꾸지 않는다.
 * 재는 법: 주머니(주민 gold, 마을 금고 · 곳간 주머니 · 공사 주머니, 조합 궤, 바깥 상단)마다 값이 바뀔 때를 차례로 적고,
 *  늘어난 쪽을 바로 앞에 줄어든 쪽과 짝짓는다(나중에 줄어든 것부터). 엔진은 '내고 → 받기'를 붙여 쓰므로 거의 맞는다.
 *  짝이 없는 늘어남은 '어디서 왔는지 모름', 줄어들고 아무도 안 받은 것은 '사라짐'으로 적는다. */
global.window = globalThis;
const path = require('path'), fs = require('fs');
const dir = path.join(__dirname, '../game/');
for (const f of ['engine', 'content', 'pack-jeweler', 'pack-magic', 'game', 'sims', 'story']) require(dir + f + '.js');
const A = Asteria;

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const warm = +opt('--warm', 200), days = +opt('--days', 120), out = opt('--json', null);
const seeds = argv.filter((a, i) => /^\d+$/.test(a) && !['--warm', '--days'].includes(argv[i - 1])).map(Number);
if (!seeds.length) seeds.push(1, 2, 3);

let log = null;   // [라벨, 바뀐 값] 차례
const label = new WeakMap();   // 주머니 → 라벨 함수
function watch(obj, key, lab) {
  if (!obj || label.has(obj) && label.get(obj)[key]) return;
  const m = label.get(obj) || {}; m[key] = lab; label.set(obj, m);
  let v = obj[key] || 0;
  Object.defineProperty(obj, key, { configurable: true, enumerable: true,
    get: () => v,
    set: (x) => { const d = (x || 0) - (v || 0); v = x; if (log && d && Number.isFinite(d)) log.push([lab(), d]); } });
}
const jobLabel = (n) => (!A.isAdult(n) ? '아이' : n.retired ? '은퇴' : (A.JOBS[n.job] || {}).name || n.job);
function scan(w) {
  for (const n of w.npcs) if (n.alive) watch(n, 'gold', () => (n.alive ? jobLabel(n) : '(죽은 이)'));
  for (const t of Object.values(w.towns)) {
    watch(t, 'treasury', () => '마을 금고'); watch(t, 'granPot', () => '곳간 주머니'); watch(t, 'worksPot', () => '공사 주머니');
    if (t.build) watch(t.build, 'pot', () => '공사 주머니');
  }
  for (const u of w.unions || []) watch(u, 'chest', () => '조합 궤');
  for (const j of Object.values((w.roads && w.roads.work) || {})) watch(j, 'pot', () => '공사 주머니');
  const O = A.outsideOf ? A.outsideOf(w) : null; if (O) watch(O, 'gold', () => '바깥 상단');
}
const flow = {}, add = (a, b, v) => { if (a === b) return; const k = a + '→' + b; flow[k] = (flow[k] || 0) + v; };
function settle() {
  const neg = [], pos = [];   // 아직 짝이 없는 줄어듦 · 늘어남. 새 것은 반대쪽의 가장 최근 것과 짝짓는다 (받고 나서 비우는 곳도 있다)
  for (const [lab, d] of log) {
    const mine = d < 0 ? neg : pos, other = d < 0 ? pos : neg;
    let left = Math.abs(d);
    while (left > 1e-6 && other.length) { const top = other[other.length - 1], v = Math.min(left, top[1]); if (d < 0) add(lab, top[0], v); else add(top[0], lab, v); top[1] -= v; left -= v; if (top[1] <= 1e-6) other.pop(); }
    if (left > 1e-6) mine.push([lab, left]);
  }
  for (const [lab, v] of neg) add(lab, '(사라짐)', v);
  for (const [lab, v] of pos) add('(어디서 왔는지 모름)', lab, v);
  log = [];
}

const people = {};
const t0 = Date.now();
for (const seed of seeds) {
  const w = A.newWorld(seed, 'econ');
  for (let i = 0; i < warm; i++) A.step(w);
  scan(w); log = [];
  for (let d = 0; d < days; d++) { A.step(w); settle(); scan(w); }
  log = null;
  for (const n of w.alive()) { const k = jobLabel(n); const p = (people[k] = people[k] || { n: 0, gold: 0 }); p.n++; p.gold += Math.max(0, n.gold || 0); }
}
const per = 1 / (seeds.length * days);
const rows = Object.entries(flow).map(([k, v]) => { const [a, b] = k.split('→'); return { from: a, to: b, perDay: Math.round(v * per * 10) / 10 }; }).filter((r) => r.perDay >= 0.1).sort((a, b) => b.perDay - a.perDay);
const nodes = {};
for (const r of rows) { (nodes[r.from] = nodes[r.from] || { in: 0, out: 0 }).out += r.perDay; (nodes[r.to] = nodes[r.to] || { in: 0, out: 0 }).in += r.perDay; }
for (const [k, p] of Object.entries(people)) { const x = (nodes[k] = nodes[k] || { in: 0, out: 0 }); x.people = Math.round(p.n / seeds.length * 10) / 10; x.gold = Math.round(p.gold / seeds.length); }
const res = { seeds, warm, days, secs: Math.round((Date.now() - t0) / 1000), flows: rows, nodes };
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`돈 흐름 (시드 ${seeds.join(',')} · ${warm}일 뒤 ${days}일 · 하루 평균 금화, 한 세계 기준) ${res.secs}초`);
console.log('\n주머니별 (사람 수 · 가진 돈 · 하루 들어옴 · 나감)');
for (const [k, x] of Object.entries(nodes).sort((a, b) => (b[1].in || 0) - (a[1].in || 0))) console.log(`  ${k.padEnd(12)} ${String(x.people ?? '').padStart(5)}명 ${String(x.gold ?? '').padStart(7)} ${x.in.toFixed(1).padStart(8)} ${x.out.toFixed(1).padStart(8)}`);
console.log('\n큰 흐름 30');
for (const r of rows.slice(0, 30)) console.log(`  ${r.from} → ${r.to}: ${r.perDay}`);
