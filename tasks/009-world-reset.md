# 009 새 세계를 만들 때 앞 세계의 흔적 지우기
상태: 끝

**008을 끝낸 뒤에 한다.**

## 왜
한 탭(한 프로세스)에서 세계를 새로 만들면, 처음 켜서 만든 같은 시드의 세계와 다르게 나온다. 앞 세계에서 바뀐 전역 값이 남기 때문이다. 게임 안 '새 게임'에서도 같은 일이 생긴다(앞 판에서 저절로 생긴 직업 · 종족이 새 판에 섞이는 식).
- 확인법: `SEEDS=2 node tools/runtests.js`(시드 2만)와 `SEEDS=1,2 node tools/runtests.js`(시드 1 다음 시드 2)에서 시드 2의 새 마을(f1~f5) 이름 · 자리가 다르다.

## 할 일
1. **원인 찾기**: 세계를 만들 때(`new A.World(...)` / `G.setup`) 읽는 전역 값 가운데, 세계가 돌면서 바뀌는 것을 찾는다. 짐작 가는 곳:
   - `engine.js`의 `CONTENT`(저절로 생긴 직업이 `CONTENT.jobs`류에 더해지는지, 종족 · 지식 정의)
   - `JOBS` 같은 표를 직접 고치는 곳(`genJob` · `genRace` 류, `SYSTEMS`)
   - `game.js`의 `TOWN_POS`, `MAP`, `REALM`, `walkers`, 가축 · 발사체 목록 등 모듈 전역
   - `spreadPos`가 붙이는 `_spread` 같은 표시
   방법: 시드 1을 400일 돌린 뒤와 처음 상태의 `JSON.stringify(CONTENT)` 등을 비교해 달라진 키를 찾는다.
2. **고치기**: 원본 정의는 처음 불러올 때 한 벌 떠 두고(깊은 복사), 세계를 새로 만들 때 그 벌로 되돌린 뒤 **그 세계의 저장값**(생긴 직업 · 종족 등은 이미 저장에 있다)에서 다시 더한다. 불러오기(`deserialize`)도 같은 길을 탄다.
   - 저장 형식(`asteria.*` 키, 저장 구조)은 바꾸지 않는다.
3. **시험 더하기**: 시나리오 `freshworld`: 시드 하나로 세계 A를 만들어 몇십 일 돌리고 버린 뒤, 같은 시드로 세계 B · C를 연달아 새로 만들어 첫날 상태(`W.serialize()`)가 B와 C에서 같은지 본다. 처음 상태끼리만 비교한다.

## 알고 있는 것
이것을 고치면 시드 2부터의 세계가 '처음 켠 세계'로 바뀌어, 운에 기대던 시험이 몇 개 질 수 있다. 008처럼 시험이 고르는 대상 · 조건을 바로잡되 검사는 지우지 않는다. 게임 쪽 버그로 보이면 고치고 `## 결과`에 적는다.

## 하지 말 것
- 직업 생성 · 종족 생성 규칙 자체는 바꾸지 않는다. 남는 것만 없앤다.

## 다 됐는지 보는 법
- `node tools/runtests.js` 모두 통과(새 시나리오 `freshworld` 포함).
- `SEEDS=2`만 돌렸을 때와 `SEEDS=1,2`로 돌렸을 때 시드 2의 결과가 같다.

## 결과
- 찾은 전역 오염 원인:
  1. `game/engine.js`의 `CONTENT.jobs` / `CONTENT.works` / `CONTENT.knowledge` / `CONTENT.races` / `CONTENT.items` 및 인덱스 `JOBS` / `RACES` (`newWorld()`가 `applyDefs(w)`를 부르지 않아 앞 세계의 `.gen` 정의가 다음 세계로 남음).
  2. `game/game.js`의 모듈 전역 지도 `MAP` / `TOWN_POS` / `houseSlots` (`newWorld()`가 `root.Game.rebuildMap(w)`를 부르지 않아 `Game.setup(w)` 전 `step(w)`가 앞 세계의 추가 집·새 마을이 남은 지도를 읽음 — 시드 2 53일차 `build_start` `hid 7` vs `11` 분기).
- 고친 내용:
  - `game/engine.js`: `newWorld(seed, name)`에서 `applyDefs(w)`로 `.gen` 정의 초기화 후, `w.populate()`/`initWar(w)` 뒤 `root.Game.rebuildMap(w)`로 지도도 새 세계에 맞게 초기화.
  - `game/test.js`: `freshworld` 시나리오 추가. (시드 42 `genesis` 시험 초기화 시 이미 전직한 옛 개척자의 `n.pioneer === "w_dragon_tongue"`가 남아 있던 누락만 함께 정리.)
- 검증: `SEEDS=2` 단독과 `SEEDS=1,2` 시드 2의 400일 직렬화 결과(878,450바이트) 100% 일치 확인, `node tools/runtests.js` 전체 8시드 통과.
