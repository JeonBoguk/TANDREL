# 010 몸짓 더하기: 맞음 · 쓰러짐 · 숨쉬기, 싸우는 주민도 공격 자세
상태: 할 일

## 왜
움직임을 더 살린다. 스켈레탈 애니메이션(부위 회전)은 16~32px 도트를 깨뜨리므로 쓰지 않는다. 대신 **이미 있는 마네킹 자세 표**(`game/mannequin32.js`의 `MQ32`, 그리는 곳 `art/person32.js`의 `personFrameMQ`)를 넓힌다.
지금 있는 것: 걷기 8컷(`WALK8`), 달리기 4컷(`RUN4`), 일 몸짓(till · ham · stir · sweep · raise · read · pray · wave · crouch), 공격 `atk0/2/1`, 마법 `cast0/2/1`. 모자란 것:
1. **맞는 자세가 없다.** 사람은 맞으면 흰 번쩍임(`state.flash`)만 있다.
2. **쓰러지는 자세가 없다.** 싸움에서 진 사람 · 기절한 플레이어가 선 채로 그려진다.
3. **공격 · 마법 · 맞음 자세는 플레이어만 쓴다.** `game/render.js`의 `person()`에서 `isPlayer && this.swing`처럼 플레이어에게만 걸려 있다. 지도 위 싸움의 주민 · 산적(`this.person(b, f.n, ... f.hurt > 0 || f.stag > 0.25 ? { flash: true } : undefined)`, render.js 990줄 근처)은 예고(`f.wind`) · 공격(`f.swing`) · 마무리(`f.rec`) 동안 그냥 서 있다.
4. **서 있을 때 완전히 멈춰 있다.** 숨쉬기 같은 작은 움직임이 없다.

## 할 일
### 1) 새 자세 두 가지: `hurt`, `down` (옆모습 `right` 하나만)
- 새 그림을 손으로 그리지 않는다. **이미 있는 자세의 칸 줄(rows)을 옮겨** 만든다. 회전 · 늘리기는 쓰지 않는다(정수 칸 이동만).
  - `hurt`: `right`의 `0`에서 허리 위 줄(머리 · 몸통 · 팔)을 뒤쪽(왼쪽)으로 1칸, 머리 줄만 한 칸 더(모두 2칸) 옮긴다. 손 자리(`MQ32.hands.right`)도 같은 만큼 옮긴다.
  - `down`: `crouch1`을 바탕으로 머리를 1칸 더 내린 무릎 꿇은 자세. 완전히 눕히는 그림은 이번에 하지 않는다.
- 만드는 곳: `art/person32.js`가 `MQ32`를 읽을 때 이 두 자세를 **코드로 만들어 붙인다**(`views.right.hurt`, `views.right.down`, `hands.right.hurt` …). `game/mannequin32.js`(데이터 파일)는 손대지 않는다.
- `art/person32.js`를 고쳤으면 `python3 art/bundle_art.py game/art16.js`로 다시 묶는다(`game/art16.js`는 직접 고치지 않는다).
- 왼쪽을 볼 때는 지금처럼 뒤집어 그린다. 앞 · 뒤 모습(`down`, `up`)에서 맞으면 옆모습으로 돌려 그린다(공격 자세가 이미 그렇게 한다: `dir = this.lastHDir || "right"`).

### 2) `person()`이 자세를 밖에서 받는다
- `game/render.js`의 `person(b, n, sx, sy, dir, moving, isPlayer, state)`에서 `state.pose`를 받는다. 값은 `"atk0" | "atk2" | "atk1" | "cast0" | "cast2" | "cast1" | "hurt" | "down"`.
- `state.pose`가 있으면 그 자세를 쓴다(플레이어 분기보다 앞에서). 옆모습이 아니면 옆으로 돌린다. 캐시 키(`L.key`)에 자세 이름을 붙인다(이미 `"|atk|"`처럼 붙이는 방식 그대로).

### 3) 지도 위 싸움에서 주민 · 산적 · 아군도 자세를 쓴다
- 위 3번에 적은 `this.person(...)` 호출에 `pose`를 넘긴다. 정하는 규칙은 이미 있는 괴물 그림 규칙(render.js 938 · 965줄: `f.hurt > 0 || f.stag > 0.25 ? "hurt" : f.swing > 0 ? "atk1" : f.wind > 0 ? "atk0" : f.rec > 0 ? "atk2"`)을 그대로 따른다. 쓰러진 사람(체력 0 · 진 사람)은 `"down"`.
- 마법을 쓰는 적(속성 공격)은 `atk` 대신 `cast`를 쓴다(이미 `f.kind`에 속성이 있다).
- 흰 번쩍임(`flash`)은 그대로 둔다. `hurt` 자세와 함께 쓴다.

### 4) 플레이어
- 맞으면 짧게(0.2초쯤) `hurt`, 쓰러지면(체력 0, 기절) `down`. 플레이어가 맞는 순간을 알리는 값이 이미 있으면 그것을 쓰고, 없으면 `this.hurtT`를 하나 만들어 맞는 곳에서 0.2를 넣는다.

### 5) 서 있을 때 숨쉬기
- 서 있고(`!moving`) 다른 자세가 없을 때, 1.6초 주기로 0.4초 동안 몸 전체를 위로 1칸(버퍼 해상도로) 올렸다 내린다. 사람마다 `n.id`로 박자를 엇갈린다.
- 그림은 새로 만들지 않고 찍는 위치만 옮긴다(걷기의 `bob`과 같은 방식). 아이 · 작은 크기에서는 하지 않는다.

## 시험 더하기: `game/test.js`
시나리오 `poses` 하나:
- `ART.personFrame32`(테스트에서 쓸 수 있으면)로 `right` 방향의 `"hurt"`, `"down"`을 그려, `0`과 다른 그림이 나오고 오류가 없는지 본다.
- 테스트에서 ART를 못 쓰면, 2)~3)의 자세 고르기를 순수 함수(예: `G.fightPose(f)`)로 빼서 `f.wind` · `f.swing` · `f.rec` · `f.hurt` · 체력 0에 맞는 이름이 나오는지 본다.

## 하지 말 것
- 스켈레탈(회전 · 늘리기 · 보간) 코드를 넣지 않는다. WebGL로 바꾸지 않는다.
- `game/mannequin32.js`와 `game/art16.js`를 직접 고치지 않는다.
- 싸움 규칙(타이밍 · 피해 · 판정)은 바꾸지 않는다. 그리는 것만 바꾼다.

## 다 됐는지 보는 법
- `node tools/runtests.js` 모두 통과(새 시나리오 `poses` 포함).
- 화면을 바꿨으므로 `node tools/shots.js` (먼저 `cd game && python3 -m http.server 8766`)로 여러 기종에서 찍는다. 그리고 지도 위 싸움 장면에서 주민 · 적이 예고 · 공격 · 맞음 · 쓰러짐 자세로 바뀌는지 한 장씩 찍어 `shots/`에 남긴다.
- `## 결과`에 찍은 그림 이름과 눈으로 본 것(깨진 칸, 뒤집힘 오류)을 적는다.

## 결과
(작업한 쪽이 쓴다.)
