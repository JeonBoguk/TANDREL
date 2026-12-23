/* 사람 컷을 뽑아 JSON으로 적는다 (people_gif.py가 부른다).
     node tools/dot/people_dump.js <art16.js> <mannequin32.js · parts32.js가 있는 폴더> < 줄 목록 JSON
   줄 = [방향, [컷 …], {덮어쓸 모습}] */
const fs = require("fs"), path = require("path");
globalThis.window = globalThis;
const [art, dir] = process.argv.slice(2).map((p) => path.resolve(p));
for (const f of [art, path.join(dir, "mannequin32.js"), path.join(dir, "parts32.js")]) require(f);
const A = globalThis.Art16;
const base = { skin: A.RAMPS.skin.fair, hair: ["#4a3020", "#6a4830", "#8a6440"], hairStyle32: "short", eye: "#4a6a8a", shirt: ["#a82e2a", "#d0463e", "#e87066"], pants: ["#3a485a", "#526680", "#7088a4"], top: "shirt" };
let w = 0, h = 0;
const out = JSON.parse(fs.readFileSync(0, "utf8")).map(([d, frames, look]) => frames.map((f) => {
  const b = A.personFrame32({ ...base, ...look }, d, f); w = b.w; h = b.h;
  return Buffer.from(Uint32Array.from(b.px).buffer).toString("base64");
}));
process.stdout.write(JSON.stringify({ w, h, out }));
