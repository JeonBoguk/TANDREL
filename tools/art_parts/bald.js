// 조각 생성용 마네킹: 머리카락 없음(머리색 = 피부색), 회색 속옷. 세 방향 정지 프레임
global.window = globalThis;
require(process.argv[2] + '/game/art16.js');
const ART = globalThis.Art16, fs = require('fs'), R = ART.RAMPS;
const gray = ['#5a5c62', '#7c7f86', '#9fa2a8'];
const L = { skin: R.skin.fair, hair: R.skin.fair, hairStyle32: 'short', eye: '#4a6a8a', shirt: gray, pants: gray, top: 'shirt', blush: true };
for (const d of ['down', 'right', 'up']) {
  const b = ART.personFrame32(L, d, 0), out = Buffer.alloc(40 * 56 * 4);
  for (let i = 0; i < 40 * 56; i++) { const v = b.px[i]; if (!(v >>> 24)) continue; out[i * 4] = v & 255; out[i * 4 + 1] = (v >> 8) & 255; out[i * 4 + 2] = (v >> 16) & 255; out[i * 4 + 3] = 255; }
  fs.writeFileSync(`${process.argv[3]}/bald_${d}.rgba`, out);
}
console.log('ok');
