// 사용법: game/ 폴더를 8766 포트로 띄운 뒤 (cd game && python3 -m http.server 8766) 저장소 루트에서
//   node tools/shots.js            → 모든 기종
//   node tools/shots.js iphone14pro ipad   → 고른 기종만
// 기종마다 shots/<기종>_title|play|talk.png 를 찍고, 화면 밖으로 나가거나 서로 겹치는 HUD를 적는다.
// 휴대폰은 가로만(세로는 '눕혀 주세요' 화면). 크기는 CSS 픽셀, '-safari'는 주소창·아래 막대를 뺀 대략의 크기.
const { chromium } = require('playwright');
const phone = (w, h, dpr = 3) => ({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
const DEVICES = {
  desk: { viewport: { width: 1280, height: 800 } },
  'desk-small': { viewport: { width: 1024, height: 640 } },
  ipad: phone(1024, 768, 2),                 // 4:3 태블릿
  iphone14pro: phone(852, 393),              // 2.17:1, 홈 화면에 추가해 전체 화면으로
  'iphone14pro-safari': phone(852, 340),     // 사파리 가로: 주소창이 세로를 먹는다 (대략)
  'iphone-se': phone(667, 375, 2),           // 16:9 작은 아이폰
  'galaxy-s23': phone(780, 360),             // 흔한 안드로이드
  'android-small': phone(640, 360, 2),       // 작은 안드로이드
};
const D = 'shots/';
async function start(p) {
  await p.goto('http://localhost:8766/index.html'); await p.waitForSelector('.tbtn', { timeout: 20000 }); await p.waitForTimeout(800);
  await p.click('.tbtn:has-text("새 게임")', { timeout: 30000 }); await p.waitForTimeout(2500);
  for (let i = 0; i < 14; i++) {   // 마을 고르기·면담: 보이는 대로 첫 칸을 고른다
    if (await p.evaluate(() => !!(window.asteriaWorld && asteriaWorld() && asteriaWorld().player))) break;
    const c = (sel) => p.click(sel, { timeout: 3000 }).catch(() => {});
    if (await p.locator('#bName').count()) { await p.fill('#bName', '하늘'); await c('#win button[type=submit]'); }
    else if (await p.locator('#win .wbtn.gold').count()) await c('#win .wbtn.gold');
    else if (await p.locator('#win .ntowns button').count()) await c('#win .ntowns button >> nth=0');
    else if (await p.locator('#win .opt').count()) await c('#win .opt >> nth=0');
    await p.waitForTimeout(1200);
  }
  await p.waitForSelector('#talk .tsay', { timeout: 12000 }).catch(() => {});   // 촌장이 다가와 첫 일을 말한다
  for (let k = 0; k < 14 && !(await p.evaluate(() => document.querySelector('#talk').hidden)); k++) { await p.waitForTimeout(550); await p.click(await p.locator('#talk .opt').count() ? '#talk .opt >> nth=0' : '#talk .tpanel', { timeout: 2000 }).catch(() => {}); }
}
/** 화면 밖으로 나간 것, 서로 겹치는 HUD, 가로 스크롤 */
const LAYOUT = () => {
  const vw = innerWidth, vh = innerHeight, out = [], boxes = [];
  if (document.scrollingElement.scrollWidth > vw + 1) out.push(`가로 스크롤 ${document.scrollingElement.scrollWidth}>${vw}`);
  for (const sel of ['.tl', '.tr', '.hotbar', '#pad .padbig, #pad .padbtn.big', '.padbtn.atk', '.padbtn.run', '.book', '#talk:not([hidden]) .tpanel', '#win:not([hidden])', '.mail', '.handname']) {
    for (const e of document.querySelectorAll(sel)) {
      const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') continue;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.push(`${sel} 화면 밖 (${Math.round(r.left)},${Math.round(r.top)})-(${Math.round(r.right)},${Math.round(r.bottom)}) / ${vw}x${vh}`);
      boxes.push([sel, r]);
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, r] = boxes[i], [b, s] = boxes[j]; if (a.includes('talk') || b.includes('talk') || a.includes('#win') || b.includes('#win')) continue;   // 창·대화는 HUD를 덮어도 된다
    const ox = Math.min(r.right, s.right) - Math.max(r.left, s.left), oy = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
    if (ox > 4 && oy > 4) out.push(`겹침: ${a} ↔ ${b} (${Math.round(ox)}x${Math.round(oy)})`);
  }
  return out;
};
(async () => {
  const pick = process.argv.slice(2).filter((a) => DEVICES[a]), names = pick.length ? pick : Object.keys(DEVICES);
  if (process.argv[2] === 'mobile') names.splice(0, names.length, 'iphone14pro', 'iphone14pro-safari', 'iphone-se', 'android-small');   // 예전 사용법
  require('fs').mkdirSync(D, { recursive: true });
  const b = await chromium.launch(); let bad = 0;
  for (const name of names) {
    const p = await (await b.newContext(DEVICES[name])).newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const shot = (n) => p.screenshot({ path: `${D}${name}_${n}.png` });
    try {
      await start(p); await shot('play');
      const lay = await p.evaluate(LAYOUT);
      // 대화창: 가까운 어른 앞에서 행동
      await p.evaluate(() => { const W = asteriaWorld(), G = Game; const v = G.visibleNPCs(W).filter(({ n, k }) => !k.inside && Asteria.isAdult(n))[0]; if (v) { v.k.path = []; W.ppos = { x: v.k.x, y: v.k.y + 1 }; G.ext(W).facing = 'up'; } W.clock = 360; });
      if (DEVICES[name].hasTouch) await p.click('.padbtn.big', { timeout: 3000 }).catch(() => {}); else { await p.locator('#world').focus().catch(() => {}); await p.keyboard.press('Space'); }
      await p.waitForTimeout(600);
      for (let k = 0; k < 6 && !(await p.evaluate(() => !!document.querySelector('#talk .tlist') || document.querySelector('#talk').hidden)); k++) { await p.click('#talk .tpanel', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(350); }
      await shot('talk');
      const talkLay = (await p.evaluate(LAYOUT)).filter((x) => x.includes('talk'));
      const all = [...lay, ...talkLay, ...errs.map((e) => '오류: ' + e)]; bad += all.length;
      console.log(`${name.padEnd(20)} ${DEVICES[name].viewport.width}x${DEVICES[name].viewport.height}  ${all.length ? '\n  - ' + all.join('\n  - ') : '문제 없음'}`);
    } catch (e) { bad++; console.log(`${name}: 실패 ${e.message.split('\n')[0]}`); }
    await p.context().close();   // 열어 둔 게임이 쌓이면 뒤 기종이 느려져 누르기가 실패한다
  }
  await b.close(); process.exitCode = bad ? 1 : 0;
})();
