# 001 산적 싸움 (지도 위 싸움 틀 다시 쓰기)
상태: 할 일

## 왜
마을 밖 길이 늘 안전하다. 세계에 "산적 떼가 ○○ 근처 길목에 나타났다"는 소식이 도는데, 플레이어는 그 산적을 만날 일이 없다.
국경 싸움·전선에서 쓰는 지도 위 싸움(`game/game.js`의 `startFight`·`updateFight`·`endFight`)을 그대로 써서, 마을 밖에서 산적과 마주치게 한다.

## 할 일
1. **언제 나타나나** (`game/game.js` `move(w, dx, dy, dt, running)` 끝부분, 플레이어가 마을 밖(`p.outside === true`)일 때):
   - 마을 밖에서 걸은 거리를 `ext(w).banditWalk`에 쌓고, 30칸마다 한 번 굴린다.
   - 가장 가까운 마을에 최근 60일 안 산적 소식이 있으면(`A.recent(w, ["bandits"], 60)`, 그 사건의 `town`이 가장 가까운 마을) 확률 0.25, 없으면 0.02.
   - 밤(`isNight(w)`)이면 두 배. 이미 싸우는 중(`fight`)이거나 마차 위(`p.trip`)·전선 복무(`p.at_war`)면 굴리지 않는다.
   - 하루 한 번까지(`ext(w).banditDay === w.day`면 건너뜀).
2. **싸움 시작** (`startFight(w, kind)`에 `kind === "bandit"` 갈래):
   - 싸움터는 지금 자리 둘레: `openGround(w, w.ppos.x, w.ppos.y)`. 플레이어를 옮기지 않는다(`arenaFor`에 bandit 갈래를 더하거나 startFight 안에서 따로).
   - 적 3명, 체력 2, 공격은 `["arrow"]`(활)만. 아군은 없다(`allies = []`).
   - 겉모습: `soldierLook(w, null, i, false)`를 쓰되 `job: "mercenary"`.
   - `foeName: "산적"`. 시작 기록 문구는 "길목에서 산적이 덮쳤다!"로.
3. **싸움 끝** (`finishBattle(w, pl, id, scores, field)`): 지금 `else` 갈래가 전선(마왕군)이라, 그 앞에 `id === "bandit"` 갈래를 따로 둔다. 전선(`w.war.front`)·나라 전쟁은 건드리지 않는다.
   - 이기면: 금화 `5 + 10*q`, 명성 +1, 가끔(0.3) `old_coin` 1개. 가장 가까운 마을에 `w.record("bandits_beaten", "<이름>이/가 <마을> 근처 길목에서 산적을 몰아냈다", { actor: p.id, town, imp: 3, wr: 0.5 })`.
   - 지면: 가진 금화의 30%를 빼앗기고 다친다(국경 싸움과 같은 다침 규칙).
   - 도망(`endFight(w, "fled")`, 싸움터에서 18칸 넘게 벗어남): 지금 규칙 그대로.
4. **알림**: 시작할 때 `log(..., "warn")` 한 줄. 끝 알림은 이미 `G.onFightEnd`가 띄운다.

## 하지 말 것
- 새 화면·새 창을 만들지 않는다. 싸움 화면(`ui.js renderFight`, `render.js fightLayer`)은 그대로 쓴다.
- 국경 싸움·전선 싸움의 동작을 바꾸지 않는다.
- 주민(NPC) 판단에 AI 호출을 쓰지 않는다.

## 다 됐는지 보는 법
- 시험: `game/test.js`의 `fieldfight` 시나리오 다음에 `banditfight` 시나리오를 더한다.
  - `G.startFight(W, "bandit")` → 적 3명, 아군 0명, 플레이어 위치가 거의 그대로(2칸 안).
  - 적을 모두 쓰러뜨리고 `G.endFight(W, "won")` → 금화가 늘고, `w.war.front`가 그대로, `bandits_beaten` 기록이 생김.
  - 다시 시작해 `G.endFight(W, "down")` → 금화가 줄었다.
  - 산적 소식이 있는 마을 밖에서 `G.move`로 오래 걸으면(난수는 `W.rng`를 쓰니 여러 번 시도) 싸움이 한 번은 시작된다.
- `node tools/runtests.js` 모두 통과.
- 화면: 마을 밖에서 산적 셋이 화살을 쏘고, F로 공격·걸어서 피하기가 된다 (데스크톱·휴대폰).

## 결과
(작업한 쪽이 쓴다)
