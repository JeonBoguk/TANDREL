# 003 주민이 그날 마음먹은 일을 화면에서도 하게
상태: 할 일

## 왜
주민은 하루 단위로 "오늘 할 일"을 정한다. 엔진 `game/engine.js`에서 `dayOf(n, w).intent = act.id`. 값은 `ACTIONS`의 id로 work·heal·social·help·steal·revenge·travel·job·war·forage·rest가 있다.
그런데 화면 위치를 정하는 `game/game.js scheduleSpot(w, n)`은 시간 단위 할 일(`n.life.act`)만 본다. 그래서 "먹을 것을 찾으러 나간" 주민도 화면에서는 마을 안에 있고, "직업을 바꾸려는" 주민도 평소처럼 일한다.

## 할 일
`scheduleSpot`의 `n.life` 처리(`switch (L.act)`) 앞에서, 낮(8~17시)이고 `n.life.act`가 sleep·meal·rite가 아닐 때만 그날의 intent를 본다. 하루 중 2~4시간만 그 일을 하게 한다(시간대는 `h2(n.id, w.day, 숫자)`로 사람마다 다르게).
1. `forage`: 마을 밖 숲·풀밭 가장자리(마을 가운데에서 20~30칸, `walkable`이고 `townAt`이 아닌 칸)로 나가 그 둘레를 거닌다. 마을 밖에서는 `inside`가 아니다.
2. `heal`: 신전 안 자리(`workSpot(w, 신전 건물, n, 슬롯)`, 이미 쓰는 방식).
3. `job`: 바꾸려는 직업의 일터 건물 앞. 무슨 직업인지 엔진에 없으면 길드 앞.
4. `travel`: 떠나기 전 그 마을 어귀(큰길 끝 네 곳 `[cx-17, cy]`·`[cx+16, cy]`·`[cx, cy-11]`·`[cx, cy+10]` 가운데 가는 곳 쪽, `TOWN_BOX` 참고. `buildMap` 안의 `gateOf`와 같은 규칙)에 서 있다. 실제로 떠나는 것(`n.trip`)은 지금 규칙 그대로.
5. `steal`·`revenge`: 바꾸지 않는다(주민이 수상해 보이는 연출은 나중 일).
6. 그 시간 동안 '주변 사람들' 칸의 하는 일 글자(`game.js activity(w, n)`)도 맞춘다: "먹을 것 찾으러 나감", "몸을 고치러 신전에", "새 일자리 알아보는 중", "길 떠날 채비".

## 하지 말 것
- 엔진(`engine.js`)의 결정 규칙·확률을 바꾸지 않는다. 화면 위치와 글자만.
- AI 호출 없음. 저장 형식을 바꾸지 않는다(새 값을 저장하지 않는다).
- 탑주·수습 마법사(`n.towerLord`, `n.towerApprentice`)와 전선·여행 중인 사람은 지금 규칙 그대로.

## 다 됐는지 보는 법
- 시험: `game/test.js`에 `dailyintent` 시나리오. 주민 하나를 골라 `dayOf(n, W).intent = "forage"`로 두고 시각을 그 사람의 그 시간대로 맞춘 뒤 `G.scheduleSpot(W, n)` 자리가 마을 밖(`G.townAt`이 null)인지. `heal`이면 신전 건물 안인지. `G.activity` 글자가 맞는지.
  (`scheduleSpot`·`activity`가 `Game`에 내보내져 있지 않으면 내보낸다. `dayOf`는 `Asteria.dayOf`.)
- `node tools/runtests.js` 모두 통과.
- 화면: 낮에 마을 밖 숲가에 주민이 몇 보이고, 주변 사람들 칸 글자가 맞다.

## 결과
(작업한 쪽이 쓴다)
