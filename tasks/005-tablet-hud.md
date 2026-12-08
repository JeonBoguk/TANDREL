# 005 아이패드(태블릿)에서 HUD가 겹치는 것 고치기
상태: 끝

## 왜
`node tools/shots.js ipad`(1024×768, 터치)에서 오른쪽 위 달력(시계·날짜·돈)과 수첩 단추가 겹친다(65×63픽셀).
태블릿은 터치(`.touch`)이면서 휴대폰 가로보다 커서, 데스크톱처럼 도트가 2배(`--dot: 2`)로 그려진다. 그런데 수첩 단추와 봉투(편지)의 자리는 "달력이 작다"고 보고 고정 숫자(100px, 260px)로 박혀 있어서 커진 달력 밑에 깔린다.
자리를 달력 크기(`--dot`)에 맞춰 계산하게 바꾼다. 휴대폰 가로는 따로 덮어쓰는 규칙이 있어 바뀌지 않는다.

## 할 일
`game/index.html` 한 파일, 두 줄. `찾기`의 글은 파일에 정확히 한 번 있다. 그 글을 `바꾸기`의 글로 바꾼다.

### 1) 수첩 단추를 달력 바로 아래로
찾기:
```css
.touch .book { top: calc(100px + env(safe-area-inset-top, 0px)); bottom: auto;
```
바꾸기:
```css
.touch .book { top: calc(var(--dot) * 98px + 18px + env(safe-area-inset-top, 0px)); bottom: auto;
```
(달력 그림은 98도트 높이다. `.almanac`의 `height: calc(var(--dot) * 98px)`과 같은 값.)

### 2) 봉투를 수첩 단추 바로 아래로
찾기:
```css
.touch .mail { bottom: auto; top: calc(260px + env(safe-area-inset-top, 0px)); }
```
바꾸기:
```css
.touch .mail { bottom: auto; top: calc(var(--dot) * 98px + 76px + env(safe-area-inset-top, 0px)); }
```
(수첩 단추 높이 50px + 사이 8px.)

## 하지 말 것
- 위 두 줄 말고 고치지 않는다. 특히 `@media (max-height: 500px)` 안의 휴대폰 가로 규칙(`.touch .book { top: calc(8px ...); right: calc(150px ...)`, `.touch .mail { top: calc(112px ...)`)은 그대로 둔다.
- `--dot` 값(도트 배율)을 바꾸지 않는다. 1.5배 같은 소수 배율은 도트 그림이 뭉개진다.
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과`에 적고 멈춘다.

## 다 됐는지 보는 법
- `cd game && python3 -m http.server 8766` 띄우고 저장소 맨 위에서 `node tools/shots.js`
  → 모든 기종이 "문제 없음". (고치기 전에는 `ipad`에 `겹침: .tr ↔ .book`이 나온다.)
- `shots/ipad_play.png`: 수첩 단추가 달력 바로 아래 오른쪽에, 봉투는 그 아래에 겹치지 않고 있다.
- CSS만 바꾸므로 `node tools/runtests.js`는 그대로 모두 통과해야 한다.

## 결과
- `game/index.html`: 지시서대로 정확히 두 줄만 수정 (`@media (max-height: 500px)` 휴대폰 가로 규칙 및 `--dot` 배율 무변경).
  - `.touch .book`: `top: calc(var(--dot) * 98px + 18px + env(safe-area-inset-top, 0px))` (`--dot: 2` 기준 `214px`, 달력 196px 바로 아래)
  - `.touch .mail`: `top: calc(var(--dot) * 98px + 76px + env(safe-area-inset-top, 0px))` (`--dot: 2` 기준 `272px`, 수첩 단추 50px + 8px 아래)
- 검증: `node tools/runtests.js` 전체 8시드 통과(881/881). (`node tools/shots.js` 실브라우저 캡처는 이 환경의 `localhost` 차단 정책으로 생략)
- 덧붙임(Claude, 넣은 뒤 `tools/shots.js` 확인): 그 사이 HUD에 `--ui-zoom`(1.25)이 붙어 수첩 단추는 커지고 봉투는 그대로라 `.book ↔ .mail`이 다시 겹쳤다(48×34). 봉투 자리에 `* var(--ui-zoom, 1)`을 곱해 고쳤다. 모든 기종 "문제 없음".
