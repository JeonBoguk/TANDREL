# 에이전트 팀 (CCCC 단톡방) 설계안

상태: 시안 (2026-12-11). 사용자가 고른 뒤 쓴다.

Claude Code · Gemini · Muse Ember를 CCCC(https://github.com/ChesterRa/cccc) 단톡방에 함께 넣어 일을 나눈다.
지금 있는 짜임(결정은 사람과 Claude, `tasks/` 지시서, 다른 에이전트가 지시서대로 일함)을 그대로 쓰고, 그 위에 단톡방만 얹는다.

## 1. 팀

| actor 이름 | 런타임 · 모델 | 하는 일 | 맡는 파일 |
|---|---|---|---|
| `lead` (foreman) | Claude Code · Opus 5.5 중간 | 사람과 정하기, 지시서 쓰기, 일 나누기, 검토·병합, main에 올리기 | `engine.js`, `game.js`, `story.js`, `test.js`, `docs/`, `tasks/`, `ROADMAP.md` |
| `gem` | Antigravity CLI · Gemini Neon high | 화면 작업과 화면 점검(스크린샷을 보고 HUD 겹침 · 넘침 판단), 그림, 설계 시안, 문서와 코드가 맞는지 큰 판 점검 | `ui.js`, `render.js`, `fx.js`, `spellfx.js`, `art/` (→ `art16.js`), `shots/` |
| `muse-1`, `muse-2` | Muse Ember 1.1 (무료) | 콘텐츠 팩, 대사 · 소문 · 신문 문구 후보, 경제 · 흐름 도구 돌리고 숫자 보고 | 새 `pack-*.js`, `content.js`의 표 부분, `sims.js` |

- 처음엔 이 넷으로 시작한다. muse를 더 늘리는 것은 3절의 충돌 규칙이 일주일 문제없이 돈 뒤에.
- 큰 파일(`engine.js` 5천 줄, `game.js` 5.5천 줄, `test.js` 4.2천 줄)은 한 actor만 고친다. 여럿이 같은 파일을 고치면 병합이 일이 된다.
- 다른 사람 파일을 고쳐야 하면 직접 고치지 않고 단톡방에서 그 주인에게 부탁한다.
- `test.js` 시나리오는 lead가 더한다. 다른 actor는 시나리오 내용(무엇을 확인할지)을 결과에 적어 넘긴다.

## 2. 일의 흐름

1. 사람이 단톡방에 바라는 것을 말한다(또는 `ROADMAP.md`에서 고른다).
2. lead가 `tasks/NNN-이름.md` 지시서를 쓴다. 맨 위에 `맡은 쪽: gem` 같은 줄을 더한다.
3. lead가 단톡방에서 `@gem tasks/041 해 주세요` 처럼 부른다.
4. 맡은 actor는 자기 작업 갈래(3절)에서 지시서 하나만 하고, `node tools/runtests.js` 통과를 확인한 뒤 `## 결과`를 채우고 단톡방에 `끝: 갈래 이름, 바꾼 파일, 시험 결과`를 남긴다.
5. lead가 검토한다. 고칠 게 있으면 같은 actor에게 돌려보내고, 되면 main에 합친다.
6. 큰 설계(전쟁 다시 짜기, 목축 등 사용자가 고를 것)는 gem과 lead가 각자 시안을 내고 사람이 고른다.

## 3. 충돌과 배포 막기 (꼭 지킬 것)

main에 푸시하면 몇 분 뒤 사이트에 그대로 올라간다(`.github/workflows/pages.yml`). 봇 여럿이 main에 바로 올리면 반쯤 된 것이 배포된다.

- main에 올리는 것은 lead(또는 사람)뿐이다.
- 다른 actor는 자기 작업 폴더와 갈래에서만 일한다:
  `git worktree add ../tandrel-gem -b bot/gem/041 origin/main` 처럼, 갈래 이름은 `bot/<actor>/<지시서 번호>`.
- 갈래는 원격에 푸시해 둔다(lead가 받아 볼 수 있게). 지시서의 `상태:` 줄은 lead가 main에서 바꾼다.
- `tasks/README.md`의 '단톡방 팀에서'에 같은 규칙을 적어 두었다. 단톡방 밖 환경(웹 채팅 등)은 지금 규칙 그대로다.
- `game/art16.js`는 묶어서 만드는 파일이라 gem만 다시 묶는다. 다른 갈래에서 이 파일이 바뀌어 있으면 lead가 받지 않는다.

## 4. 각 actor에게 줄 첫 말 (CCCC actor 지시문)

공통 머리말:

```
너는 Tandrel 팀의 <이름>이다. AGENTS.md와 docs/DESIGN.md를 먼저 읽고 그 규칙을 따른다.
단톡방에서 너를 부른 지시서 하나만 한다. 지시서에 없는 것은 바꾸지 않는다.
네가 맡은 파일 밖을 고쳐야 하면 고치지 말고 단톡방에서 그 주인에게 부탁한다.
main에 푸시하지 않는다. 자기 갈래 bot/<이름>/<번호>에만 푸시한다.
끝나면 node tools/runtests.js 결과와 바꾼 파일을 단톡방에 한 줄로 알린다. 막히면 멈추고 적는다.
```

- lead 덧붙임: `너는 foreman이다. 사람과 정하고, 지시서를 쓰고, 일을 나누고, 갈래를 검토해 main에 합친다. 다른 actor의 일을 대신 하지 않는다. 합치기 전에 runtests 전부 통과, 화면을 바꿨으면 gem의 기종별 점검 결과를 본다.`
- gem 덧붙임: `화면을 바꾸면 node tools/shots.js로 기종별로 찍고, 스크린샷을 직접 보고 넘친 HUD · 겹침 · 가로 스크롤 · 페이지 오류를 적는다. 그림은 B 톤, 재질당 세 톤, 굵은 외곽선, 빛은 왼쪽 위.`
- muse 덧붙임: `콘텐츠는 Asteria.extend로 새 pack-*.js 파일에 더한다(docs/ARCHITECTURE.md '콘텐츠 더하기'). engine.js · game.js는 고치지 않는다. 이름 · 문구는 docs/DESIGN.md 문체(쉬운 우리말, 장식 이모티콘 없음)를 따른다. 숫자를 바꾸면 tools/econ.js 결과 전후를 함께 적는다.`

## 5. 한도 아끼기

- lead(Opus)는 설계 · 검토 · 병합에만 쓴다. 긴 코드 읽기는 `graphify explain`/`affected`로 좁힌다(AGENTS.md).
- gem: Gemini 모델들(Neon · Flash 등)이 한 한도 바구니를 같이 쓰고, Antigravity CLI의 사용자 정의 에이전트(`--agent`)는 기본 에이전트보다 약 4배 빨리 닳는다는 보고가 있다. 기본 에이전트로 돌리고, 화면 점검처럼 그림을 보는 일 위주로 맡긴다.
- muse: 무료 쪽은 요청 수 · 속도 제한이 있다. 한꺼번에 둘 이상 오래 돌리지 않는다. 무료 쪽의 자료 처리 정책을 확인하기 전에는 비밀이 담긴 것을 넣지 않는다(이 저장소는 공개라 코드는 괜찮다).

여럿이 나눠 하면 전체 토큰은 혼자 할 때보다 더 든다(각자 문서 · 코드를 따로 읽고, 단톡방 말이 쌓이고, 검토하며 다시 읽는다). 아낄 것은 전체 토큰이 아니라 가장 빡빡한 Opus 한도다.

- `@all`을 쓰지 않는다. 일을 맡길 actor만 부른다. 단톡방 말이 모든 actor의 맥락에 쌓이지 않게.
- lead는 갈래를 검토할 때 파일 전체가 아니라 바뀐 부분(`git diff main...갈래`)과 `runtests` 결과만 본다. 더 볼 곳은 `graphify affected`로 고른다.
- 지시서는 짧고 정확하게: 고칠 파일 · 함수, 하지 말 것, 확인 방법. 작업하는 쪽이 저장소를 넓게 뒤지지 않게 하고, 돌려보내는 일을 줄인다.
- 나눠 맡기는 것은 따로 떨어지는 일만: 콘텐츠 팩, 화면 점검, 숫자 보고. 작은 수정이나 `engine.js` 깊은 곳을 고치는 일은 lead가 직접 한다(지시서 쓰고 검토하는 품이 그 일보다 크다).
- 같은 actor에게 돌려보내는 것은 한 번까지. 두 번째도 안 되면 지시서를 다시 쓰거나 lead가 직접 한다.
- 시험 판에서는 지시서마다 lead의 5시간 · 주간 한도가 몇 % 올랐는지 `## 결과`에 적는다. lead 혼자 했을 때와 견줘 이득이 없으면 actor 수를 줄이거나 맡기는 일을 콘텐츠 쪽으로 좁힌다.

## 6. 시작 순서

1. `pip install cccc-pair` 뒤 CCCC README에서 런타임 목록을 본다. **확인 안 된 것**: Antigravity CLI와 Muse Ember(OpenRouter · Muse Code)가 CCCC 런타임으로 바로 붙는지. 안 붙으면 OpenAI 호환 API를 받는 런타임으로 Muse를 붙이고, gem은 단톡방 밖에서 지시서 방식(tasks/README.md '여러 환경에서')으로 쓴다.
2. actor 등록: `lead`를 먼저(먼저 넣은 쪽이 foreman이 된다), 그다음 `gem`, `muse-1`, `muse-2`.
3. 시험 판: 작은 지시서 셋으로 한 바퀴 돈다.
   - lead → muse-1: 작은 콘텐츠 팩 하나(예: 목축 문서의 짐승 · 생산물 표를 `pack-*.js`로, 기본으로는 불러오지 않게)
   - lead → gem: `tasks/010-poses.md`(상태 '할 일')가 지금 코드와 맞는지 보고, 남은 일 처리 + 기종별 화면 점검
   - lead → muse-2: `tools/econ.js`를 돌려 ROADMAP '경제' 줄(원석 · 밀 쌓임 · 새는 돈)의 지금 숫자를 표로 보고
4. 한 바퀴 뒤 충돌 · 한도 · 품질을 보고 muse 수와 맡는 파일을 다시 정한다.
