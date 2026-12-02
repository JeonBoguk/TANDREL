# 003 주민이 그날 마음먹은 일을 화면에서도 하게
상태: 끝

## 왜
엔진(`game/engine.js`)은 주민마다 하루 한 번 '오늘 할 일'을 정한다(`n.today.intent`: forage 먹을 것 찾기, heal 몸 고치기, job 직업 바꾸기, travel 길 떠나기 등).
그런데 화면 자리를 정하는 `game/game.js`의 `scheduleSpot`은 시간 단위 할 일(`n.life`: 밥·잠·일·사교)만 봐서, 먹을 것을 찾으러 나간 사람도 마을 안에 있다.
낮 가운데 사람마다 다른 **두세 시간만** 그날 마음먹은 일을 하러 가게 한다. 나머지 시간은 지금 그대로다.

## 할 일
아래 고칠 곳을 **차례대로** 그대로 바꾼다. `찾기`의 글은 파일에 정확히 한 번 있다(편집기의 찾기로 찾는다). 그 글을 `바꾸기`의 글로 바꾼다. 다른 곳은 건드리지 않는다.

### 1) `game/game.js` — 새 함수 셋을 `scheduleSpot` 바로 위에
찾기:
```js
  function scheduleSpot(w, n) {
```
바꾸기:
```js
  /* 그날 마음먹은 일(engine이 하루에 한 번 정하는 n.today.intent): 낮(8~17시) 가운데 사람마다 다른 두세 시간만 그 일을 하러 간다.
   *  자리와 '주변 사람들' 글자만 바꾼다. 엔진 규칙·저장은 건드리지 않는다 */
  const INTENT_LABEL = { forage: "먹을 것 찾으러 나감", heal: "몸을 고치러 신전에", job: "새 일자리 알아보는 중", travel: "길 떠날 채비" };
  function intentNow(w, n) {
    const td = n.today; if (!td || td.day !== w.day || !INTENT_LABEL[td.intent]) return null;
    const L = n.life && n.life.day === w.day ? n.life : null; if (L && ["sleep", "meal", "rite"].includes(L.act)) return null;
    if (n.controller === "player" || n.towerLord || n.towerApprentice || n.at_war || n.trip || n.away || n.jail > 0 || !A.isAdult(n)) return null;
    const h = hour(w), start = 8 + Math.floor(h2(n.id, w.day, 51) * 7), len = 2 + Math.floor(h2(n.id, w.day, 52) * 3);
    return h >= start && h < Math.min(17, start + len) ? td.intent : null;
  }
  function intentSpot(w, n) {
    const it = intentNow(w, n); if (!it) return null;
    const t = n.town, [cx, cy] = TOWN_POS[t], slot = Math.floor(hour(w));
    if (it === "heal") { const b = MAP.buildings.find((q) => q.town === t && q.kind === "temple"); const sp = b && workSpot(w, b, n, slot + 41); if (sp) return sp; }
    if (it === "job") return spotNear(w, placeOf(t, "guild"), n.id, 2);   // 어느 일을 알아보는지 엔진에 없으니 길드 게시판 앞
    if (it === "travel") { const g = [[cx - 17, cy], [cx + 16, cy], [cx, cy - 11], [cx, cy + 10]][n.id % 4]; return spotNear(w, { x: g[0], y: g[1] }, n.id, 2); }   // 마을 어귀 (큰길 끝 넷 가운데 하나)
    if (it === "forage") for (let k = 0; k < 40; k++) {   // 마을 밖 20~30칸, 걸을 수 있는 풀밭·숲가
      const a = h2(n.id, w.day * 40 + k, 53) * Math.PI * 2, r = 20 + h2(n.id, k, 54) * 10, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (walkable(w, x, y) && !townAt(x, y)) return [x, y];
    }
    return null;
  }
  function scheduleSpot(w, n) {
```

### 2) `game/game.js` — `scheduleSpot` 안에서 그날 마음먹은 일 먼저
찾기:
```js
    // 삶의 층(engine)이 정한 지금 할 일을 따라간다
```
바꾸기:
```js
    { const isp = intentSpot(w, n); if (isp) return isp; }   // 그날 마음먹은 일 (위 intentSpot)
    // 삶의 층(engine)이 정한 지금 할 일을 따라간다
```

### 3) `game/game.js` — `activity` 안 '주변 사람들' 글자
찾기:
```js
    const k = walkers.get(n.id);
    if (!k) return n.at_war ? "전선" : "어딘가";
```
바꾸기:
```js
    { const it = intentNow(w, n); if (it) return INTENT_LABEL[it]; }   // 그날 마음먹은 일
    const k = walkers.get(n.id);
    if (!k) return n.at_war ? "전선" : "어딘가";
```

### 4) `game/game.js` — 시험에서 쓰도록 내보내기
찾기:
```js
buildingMenu, doBuilding, reportCrime, knownCrimes,
```
바꾸기:
```js
scheduleSpot, intentNow, buildingMenu, doBuilding, reportCrime, knownCrimes,
```

### 시험 더하기: `game/test.js`
`    { id: "fieldfight",` 줄 **바로 위**에 아래를 넣는다:
```js
    { id: "dailyintent", name: "주민이 그날 마음먹은 일: 먹을 것 찾기는 마을 밖, 아프면 신전, 일자리는 길드 앞, 길 떠날 채비는 어귀. 그 시간대에만, 주변 사람들 글자도", run(t) {
      const W = t.w, p = t.p();
      const n = W.residents(p.town, true).find((x) => x.controller !== "player" && A.isAdult(x) && !x.towerLord && !x.towerApprentice && !x.at_war && !x.trip && !x.away && !(x.jail > 0));
      if (!n) { t.check(true, "알맞은 주민이 없어 건너뜀"); return; }
      n.life = null; const td = A.dayOf(n, W), [cx, cy] = G.TOWN_POS[n.town];
      const at = (intent) => { td.intent = intent; for (let m = 2 * 60; m < 11 * 60; m += 30) { W.clock = m; if (G.intentNow(W, n) === intent) return G.scheduleSpot(W, n); } return null; };
      const f = at("forage"); t.check(f && !G.townAt(f[0] + 0.5, f[1] + 0.5), `먹을 것 찾기: 마을 밖 ${f}`);
      const tm = G.MAP.buildings.find((b) => b.town === n.town && b.kind === "temple"), h = at("heal");
      t.check(h && h[2] === true && h[5] === tm.id, "아프면 신전 안");
      t.check(G.activity(W, n) === "몸을 고치러 신전에", `글자: ${G.activity(W, n)}`);
      const g = G.placeOf(n.town, "guild"), j = at("job"); t.check(j && Math.hypot(j[0] - g.x, j[1] - g.y) <= 3, "일자리: 길드 앞");
      const tr = at("travel"); t.check(tr && Math.min(...[[cx - 17, cy], [cx + 16, cy], [cx, cy - 11], [cx, cy + 10]].map(([x, y]) => Math.hypot(tr[0] - x, tr[1] - y))) <= 3, "길 떠날 채비: 어귀");
      td.intent = "forage"; let off = 0; for (let m = 0; m < 11 * 60; m += 30) { W.clock = m; if (!G.intentNow(W, n)) off++; }
      t.check(off >= 10, `하루 가운데 그 일을 하는 건 몇 시간뿐 (안 하는 칸 ${off}/22)`);
      td.intent = "work"; W.clock = 4 * 60; t.check(G.intentNow(W, n) === null, "일하는 날은 그대로");
    } },
```

## 하지 말 것
- 위에 적은 곳 말고 고치지 않는다. `engine.js`(결정 규칙·확률)와 저장 형식은 건드리지 않는다.
- steal·revenge·work·social 등 다른 intent는 바꾸지 않는다(지금 그대로).
- 탑주·수습 마법사·전선·여행·감옥에 있는 사람은 지금 규칙 그대로다(`intentNow`가 이미 거른다).
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과
- 제미나이가 이 지시서를 고쳐 쓰기 전 판으로 작업했다.
- `game/game.js`: `dailyIntentWindow`·`dailyIntentActive`(낮 8~17시 중 2~4시간), `scheduleSpot`에 먹을 것 찾기(마을 밖 20~30칸)·몸 고치기(신전 안)·일자리 알아보기(그 일터나 길드 앞)·길 떠날 채비(목적지 쪽 마을 어귀), `activity` 문구 넷.
- `game/test.js`: `dailyintent` 시나리오.
- 검토하며 고친 것 (Claude):
  - 아이도 혼자 마을 밖 20~30칸으로 먹을 것을 찾으러 가던 것: 어른만.
  - 먹을 것을 찾으러 숲에 간 농부가 '일하는 시간'으로 판정돼 숲 한가운데서 괭이질하던 것: 그날 의도를 하는 동안은 일하는 몸짓을 하지 않는다. 시나리오에 아이 검사를 더했다.
- 검증: `node tools/runtests.js` 전체 통과.
