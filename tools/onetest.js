/* 고른 시나리오만 돌린다 (전체는 tools/runtests.js): node tools/onetest.js <씨앗> <시나리오 id…>   예: node tools/onetest.js 11 handstart stay
 * GAME=<다른 판의 game 폴더> 를 주면 그 코드로 돌린다. WORLD=<파일> 이 있으면 그 세계를 쓰고, 없으면 만들어 그 파일에 남긴다.
 * 실패가 코드 탓인지 세계 탓인지 가릴 때: 한 판으로 세계를 만들어 남기고 다른 판으로 그 세계를 돌린다. */
global.window = globalThis;
const fs = require('fs'), path = require('path'), dir = path.resolve(process.env.GAME || path.join(__dirname, '../game')) + '/';
for (const f of ['engine', 'content', 'pack-jeweler', 'pack-magic', 'game', 'sound', 'sims', 'story', 'play', 'handwork', 'making', 'test']) require(dir + f + '.js');
const seed = +process.argv[2], ids = process.argv.slice(3), file = process.env.WORLD; let s;
if (file && fs.existsSync(file)) s = JSON.parse(fs.readFileSync(file, 'utf8')).s;
else { const w = Asteria.newWorld(seed, 't'); for (let i = 0; i < 400; i++) Asteria.step(w); Game.setup(w); s = w.serialize(); if (file) fs.writeFileSync(file, JSON.stringify({ s })); }
const T = AsteriaTest, keep = T.SCENARIOS.filter((x) => ids.includes(x.id)); T.SCENARIOS.length = 0; T.SCENARIOS.push(...keep);
for (const r of T.runAll(s)) console.log(seed, r.ok ? '통과' : '실패', r.name.slice(0, 40), r.checks.filter((c) => !c.ok).map((c) => c.msg).join(' | '), (r.error || '').split('\n').slice(0, 2).join(' | '));
