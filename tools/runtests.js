global.window = globalThis;
const dir = require('path').join(__dirname, '../game/');
for (const f of ['engine', 'content', 'pack-jeweler', 'pack-magic', 'game', 'sound', 'sims', 'story', 'play', 'handwork', 'making', 'test']) require(dir + f + '.js');
const A = Asteria;
let all = 0, ok = 0;
// 화면 쪽 파일(ui.js·render.js…)은 시험이 불러오지 않는다: 문법만이라도 본다 (한 줄 주석이 줄 나머지를 지워 사이트 전체가 멈춘 적이 있다)
const fs = require('fs'), vm = require('vm');
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
  all++;
  const src = fs.readFileSync(dir + f, 'utf8');
  try { if (/^import /m.test(src)) require('child_process').execFileSync(process.execPath, ['--check', '--input-type=module'], { input: src }); else new vm.Script(src, {filename: f}); ok++; } catch (e) { console.log('문법 오류', f, e.message); }   /* import로 시작하는 파일(spellfx.js)은 모듈로 본다 */
}
for (const seed of (process.env.SEEDS ? process.env.SEEDS.split(",").map(Number) : [1, 2, 3, 5, 7, 8, 11, 42])) {
  const w = A.newWorld(seed, 't'); for (let i = 0; i < 400; i++) A.step(w); Game.setup(w);
  const r = AsteriaTest.runAll(w.serialize());
  all += r.length; ok += r.filter((x) => x.ok).length;
  for (const x of r) if (!x.ok) console.log(seed, x.name, x.checks.filter((c) => !c.ok).map((c) => c.msg), x.error && x.error.split('\n').slice(0, 2).join(' | '));
}
console.log('pass', ok + '/' + all);
process.exitCode = ok === all ? 0 : 1;   // 실패를 실패로 알린다: 배포(.github/workflows/pages.yml)가 이것을 보고 멈춘다
