# 007 새 마을 지도 고치기: 마계에 덮인 다리 · 옆 마을에 걸친 우리
상태: 끝

**006을 먼저 끝낸 뒤에 한다.** 006 없이 이것만 넣으면 세계 흐름이 달라져, 운에 기대던 다른 시험(seed 2 · 11)이 흔들린다.

## 왜
006을 넣고 시험하면 세계 흐름이 바뀌어, 나중에 선 새 마을(f1~f5)에서 지도가 깨지는 일이 드러났다. 006 탓이 아니라 원래 있던 버그다.
- **냇물 다리**: 마계(전초 기지 북쪽)를 재 땅(WASTE)으로 칠할 때 다리 · 길 칸까지 덮어, 마계 가까이 선 새 마을의 냇물을 건널 수 없었다(seed 2 'f2: 건너는 자리 … 걸을 수 있다' 실패). 다리 · 흙길 · 자갈길 · 포장길은 칠하지 않는다.
- **공동 우리**: 새 마을이 옛 마을에 바짝 붙어 서면, 우리 자리가 옆 마을 땅에 걸쳐 그 마을 것으로 잡혔다(seed 3 'f1: 여물통 · 닭장, 우리는 그 마을 땅' 실패). 우리 문 아래 칸이 다른 마을 땅 안이면 그 자리는 쓰지 않는다.

## 할 일
아래 고칠 곳을 **차례대로** 그대로 바꾼다. `찾기`의 글은 파일에 정확히 한 번 있다(편집기의 찾기로 찾는다). 그 글을 `바꾸기`의 글로 바꾼다. 다른 곳은 건드리지 않는다.

### 1) `game/game.js` — 공동 우리 자리 고르기 (buildMap)
찾기:
```js
      const site = PEN_SITES.find((s) => { for (let y = cy + s.y0 - 1; y <= cy + s.y1; y++) for (let x = cx + s.x0; x <= cx + s.x1; x++) {
```
바꾸기:
```js
      const site = PEN_SITES.find((s) => { const gx = cx + Math.floor((s.x0 + s.x1) / 2), gy = cy + s.y1; if (Object.entries(TOWN_POS).some(([id, [ox, oy]]) => id !== town && gx >= ox + TOWN_BOX.x0 - 1 && gx <= ox + TOWN_BOX.x1 + 2 && gy >= oy + TOWN_BOX.y0 - 1 && gy <= oy + TOWN_BOX.y1 + 2)) return false;   /* 옆 마을 땅에 걸치는 자리는 안 된다 (가까이 선 새 마을) */
        for (let y = cy + s.y0 - 1; y <= cy + s.y1; y++) for (let x = cx + s.x0; x <= cx + s.x1; x++) {
```

### 2) `game/game.js` — `// 마계` 칠하기 (buildMap)
찾기:
```js
      if (t === T.WATER || t === T.DEEP || solid[i] >= 0 || inTown(x, y)) continue;
```
바꾸기:
```js
      if (t === T.WATER || t === T.DEEP || t === T.BRIDGE || t === T.DIRT || t === T.GRAVEL || t === T.PAVE || solid[i] >= 0 || inTown(x, y)) continue;   /* 다리 · 길은 남긴다: 마계 가까이 선 마을의 냇물 다리 · 길이 재로 덮여 끊기던 것 */
```

### 시험 더하기: `game/test.js`
`    { id: "fieldfight",` 줄 **바로 위**에 아래를 넣는다:
```js
    { id: "mapkeep", name: "새 마을 지도: 마계 칠하기가 다리 · 길을 지우지 않고, 공동 우리가 옆 마을 땅에 걸치지 않는다", run: (t) => {
      const M = G.MAP, T = G.T;
      let bad = 0; for (const c of Object.values(M.creeks || {})) for (let y = c.r0; y <= c.r1; y++) for (let x = c.x0; x <= c.x1; x++) bad += M.tile[M.I(x, y)] === T.WASTE;
      t.check(bad === 0, `냇물 건너는 줄이 재(마계 땅)로 덮이지 않았다: ${bad}칸`);
      const P = M.pens || {}, odd = Object.keys(P).filter((town) => G.townAt(P[town].gx + 0.5, P[town].y1 + 0.5) !== town);
      t.check(odd.length === 0, `우리가 제 마을 땅에 있다 ${odd.join(" · ")}`);
    } },
```

## 하지 말 것
- 위 두 곳 말고 고치지 않는다.
- 새 마을이 마계 안이나 옛 마을 곁에 서는 규칙 자체는 이번에 바꾸지 않는다(따로 볼 일).
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과`에 적고 멈춘다.

## 다 됐는지 보는 법
- `node tools/runtests.js` 모두 통과 (새 시나리오 `mapkeep` 포함). 만든 쪽 확인: 006 + 007을 넣고 913/913.
- 그림이 바뀌는 일은 없어 화면 찍기는 하지 않아도 된다.

## 결과
- `game/game.js`: `buildMap` 공동 우리 자리 고르기에서 옆 마을 땅에 걸치는 자리 제외, 마계(`WASTE`) 칠하기에서 `T.BRIDGE`, `T.DIRT`, `T.GRAVEL`, `T.PAVE` 보존.
- `game/test.js`: `mapkeep` 시나리오 추가.
- 검증: 006+007 단독 `929/929` 통과, 008~009 포함 전체 8시드 통과.
