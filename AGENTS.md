# 작업 안내 (AI 에이전트용)

Tandrel(탄드렐): 브라우저에서 도는 판타지 생활 시뮬레이션. 번들러 없는 순수 JavaScript, 빌드 단계 없음.

## 먼저 읽을 것

1. `README.md`: 폴더 구조와 실행법
2. `docs/DESIGN.md`: 게임 방향, UI 규칙, 16px 그림 규칙, 문체 (**반드시 지킨다**). 화면에 나오는 글은 `docs/WORDING.md`를 따른다
3. `docs/ARCHITECTURE.md`: 모듈 경계, 콘텐츠 더하는 법, 저장 형식
4. `ROADMAP.md`: 한 일과 할 일
5. 구조를 바꾸는 작업이면 `docs/DATA_ARCHITECTURE.md`, 죽음·사후 관련이면 `docs/AFTERLIFE.md`

## 작업 지시서

`tasks/`의 지시서로 일한다(쓰는 법은 `tasks/README.md`). 지시서를 받은 에이전트는 그 지시서 하나만 하고, 끝나면 `## 결과`를 채운다.

## 토큰 아끼기

- 코드는 필요한 만큼만: `docs/PONYTAIL.md`(ponytail, MIT)의 규칙을 따른다. 묻지 않은 기능·추상화·설정을 더하지 않고, 이미 있는 함수와 짜임을 쓴다. 이 문서의 규칙(시험 시나리오, 화면 확인 등)이 먼저다.
- 검토 · 둘러보기: `.claude/skills/ponytail-review`(바꾼 것과 그것을 부르는 곳까지 읽고 버그 · 빠진 시험 · 지울 코드를 짚는다, 큰 기능을 main에 넣기 전), `.claude/skills/ponytail-audit`(저장소 전체를 급한 순서로 훑는다). 둘 다 보고만 하고 코드를 바꾸지 않는다(ponytail, MIT, `.claude/skills/LICENSE-ponytail`). 보고는 한국어로 한다.
- 코드 지도(graphify, 로컬에서만 돌고 AI 호출 없음): `uv tool install graphifyy` 한 번, 작업 전 `graphify update game`(몇 초).
  파일을 통째로 읽기 전에 `graphify explain "함수이름"`(누가 부르고 무엇을 부르나), `graphify affected "함수이름"`(바꾸면 닿는 곳)으로 범위를 좁힌다.
  `const 이름 = () =>` 꼴은 잡히지 않으니 grep을 함께 쓴다. `game/graphify-out/`은 커밋하지 않는다.

## 게임 개발 스킬

`.claude/skills/`에 게임 개발 지침 열세 개가 있다(pixelcore 하나 MIT, gamedev-skills 일곱 개 Apache-2.0, MengTo/Skills 다섯 개 MIT. 엔진에 매이지 않는 것만 골랐다. Three.js 전용·3D 모델 스킬과 반투명 유리 UI 스킬은 일부러 뺐다: 이 게임의 UI는 종이·나무 재질의 불투명 판이다, docs/UI_DIRECTION.md). Claude Code는 저절로 찾아 쓰고, 다른 AI는 해당 일을 할 때만 그 `SKILL.md` 하나를 읽는다(필요하면 그 폴더의 `references/`).
예시 코드가 Godot·Unity 등으로 되어 있어도 원리만 가져와 이 프로젝트(순수 JS) 짜임에 맞춘다. 이 문서의 규칙이 먼저다.

| 일 | 스킬 |
|---|---|
| 타격감·흔들림·멈춤·번쩍임 | `game-feel` |
| 주민 판단(점수로 고르기) | `ai-behavior-trees-utility-ai` |
| 저장·불러오기·저장 형식 옮기기 | `save-systems` |
| 대화·선택지 | `dialogue-systems` |
| 화면·창·휴대폰 배치 | `game-ui-ux` |
| 능력치·경험치·장비·의뢰 | `rpg` |
| 채집·제작·배고픔 | `survival-crafting` |
| 싸움 동작(공격 타이밍·막기·맞음 판정·타격 반응) | `design-action-combat` |
| 적의 판단(알아채기·거리·공격 예고·물러나기) | `tune-enemy-ai` |
| 브라우저에서 처음부터 끝까지 시험(조작·휴대폰·저장·콘솔) | `test-playable-web-games` |
| 행동에 맞춘 효과음 | `author-game-foley` |
| 도트 그림 만들기(시설 단계 · 깃발 · 배경 · UI 화면 그림), 빛 · 그림자 · 밤 조명 | `pixelcore` (방법과 점검 도구만 빌린다. 게임 그림 엔진은 지금의 Canvas2D 그대로, WebGL2 엔진으로 갈아타지 않는다. 결과는 B 톤 팔레트로 맞춘다) |
| 소리 전체 설계(음악·음량·음소거·휴대폰 소리 잠금) | `build-game-audio-feedback` |

## 작업 규칙

- 시작 전에 원격의 최신 내용을 받아온다. 여러 환경(다른 계정, 다른 AI)에서 같이 작업한다.
- `game/art16.js`는 직접 고치지 않는다. `art/`의 원본을 고친 뒤 `python3 art/bundle_art.py game/art16.js`로 다시 묶는다.
- 바꾼 뒤에는 `node tools/runtests.js`가 모두 통과해야 한다. 새 기능에는 `game/test.js`에 시나리오를 하나 더한다.
- 저장 · 메인 화면 · 화면 그리기(`ui.js`, `render.js`)를 바꿨으면 `python tools/test_browser.py`도 통과해야 한다. 브라우저로 새 게임, 걷기, 닫고 다시 열기, 두 탭을 해 본다(30초). 이 둘 중 하나라도 깨지면 배포가 멈춘다.
- 화면을 바꿨으면 여러 기종에서 확인한다: `node tools/shots.js` (먼저 `cd game && python3 -m http.server 8766`).
  데스크톱 둘, 아이패드, 아이폰 14 Pro(전체 화면·사파리), 아이폰 SE, 갤럭시, 작은 안드로이드를 차례로 찍어 `shots/<기종>_play|talk.png`로 남기고,
  화면 밖으로 나간 HUD·서로 겹치는 HUD·가로 스크롤·페이지 오류를 적는다. 휴대폰은 가로만 낸다(세로는 '눕혀 주세요' 화면). 기종 하나만: `node tools/shots.js iphone14pro`.
- UI에 장식용 이모티콘, 그라데이션, 긴 설명 문장을 넣지 않는다. 세부 정보는 도감·창 안으로.
- 그림은 B 톤 색 램프, 재질당 세 톤, 굵은 외곽선, 빛은 왼쪽 위. 특정 게임의 그림을 베끼지 않는다.
- 주민 판단에 AI 호출을 쓰지 않는다(비용 0, 규칙 기반).
- 저장 키(`asteria.*`)와 코드 전역 이름(`Asteria`, `Game`, `Story`)은 예전 저장과의 호환 때문에 그대로 둔다.
- main에 푸시하면 `game/`이 https://jeonboguk.github.io/TANDREL/ 에 저절로 올라간다(.github/workflows/pages.yml, 몇 분). 따로 배포하지 않는다.
- 한 일은 `ROADMAP.md`에 체크하고, 새 아이디어도 거기에 적는다.
- 커밋 메시지는 한국어로, 무엇을 왜 바꿨는지 한두 줄.
