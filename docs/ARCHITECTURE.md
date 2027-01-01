# 구조

모든 파일은 번들러 없이 `<script>`로 순서대로 불린다. 각 파일은 `window`에 이름 하나를 내놓는다.

```
engine.js ─ Asteria      세계 상태(World)·주민·하루 흐름·사건 기록·저장 형식
content.js ─ (extend)     기본 콘텐츠 팩
pack-*.js  ─ (extend)     추가 콘텐츠 팩 (pack-jeweler.js = 세공사. pack-greenhill.js = 도토리골 마을과 양봉가는 예시로만 두고 기본으로 불러오지 않는다)
game.js    ─ Game        타일 지도·이동·충돌·아이템·만들기·농사·사냥·건물 메뉴·범죄·공사·도감·업무 마무리
sound.js   ─ Sound       소리: 효과음과 음악 틀기, 곳마다의 곡 표 (docs/AUDIO.md)
sims.js    ─ Sims        업무 조작 화면: 조작 부품(손)과 단계 진행기
story.js   ─ Story       대화 선택지·미션·신문·에피소드
play.js    ─ Play        지도 위에서 하는 놀이: 낚시, 잔칫날 겨루기, 공사, 함께 보내는 시간 (조작·판정·그리기. 게이지는 `drawGauge`, 날씨와 밤 빛깔 위에 그린다)
handwork.js ─ Game       지도 위에서 하는 업무: 짐 나르기, 장작 패기, 집 수리, 풀밭 몰이, 가축 돌보기 (조작은 `Play.begin`)
making.js  ─ Play        손으로 만들기: 도구 · 가구 · 음식 · 물약 · 일터 설비 · 마탑 일 · 수선 · 주민 일 거들기 · 유적의 석판 · 흙더미 (`Play.make`, 차례는 제작법의 `how`, docs/HANDS_ON.md 2-1 ~ 2-3)
test.js    ─ AsteriaTest 시나리오 테스트 (세계 복사본에서 실행)
art16.js   ─ Art16       도트 키트 (art/ 폴더를 bundle_art.py로 묶은 것)
sprites16.js ─ Spr16     작은 그림 (작물·동물·들풀·소품)
render.js  ─ WorldView, drawPortrait, drawMap, itemIcon
ui.js      ─ (화면 전체) HUD·창·대화·제목 화면·저장 칸·터치
```

## 세계와 시간

- `Asteria.newWorld(seed, name)` / `freshWorld` 로 세계를 만들고(화면에서는 `ui.js` `freshWorld`가 워커에서 만들어 저장 글로 받는다. 세계를 만드는 데 필요한 스크립트를 더하면 `BREW_JS`에도 적는다), `Asteria.advance(w, 분)`으로 흐른다.
- 하루는 06:00에 바뀐다(`beginDay` / `finishDay`). 계절은 `w.season`(날짜에서 계산). 날씨는 `w.weather`(`newWeather`).
- 주민의 하루: 큰 결정(`ACTIONS`)은 하루 한 번, 할 일은 한 시간마다(`lifeUntil` → `liveHour` → `planHour`·`placeFor`). 지금 할 일은 `n.life{act, until, place, with, host}`, 그날의 기록은 `n.today{intent, worked, ate}`, 피로 `n.fatigue`·기분 `n.mood`. 일은 하루 끝 `settleWork`에서 일한 시간만큼 정산. 화면(game.js `scheduleSpot`)은 `n.life`를 따른다.
- 달력: `holidayOf`(철마다 15일 잔치, 이레마다 쉬는 날), 그날의 것은 `w.holiday`·`w.festivalToday{마을}`(`calendarDay`). 잔치 날 오후엔 `n.life.feast`로 광장에 모인다.
- 약속: `w.appts[{id, a, b, day, hour, act(fish·play·meal·shop·star·stroll), place, date, state(planned·kept·moved·broken)}]`. 함께 있을 때 `maybePromise`, 그 시간에 `apptNow`. 플레이어 쪽 결과는 story.js `checkAppts`(미션 type "appt").
- 마을 재고: `t.stock{물건: 개수}`, 주민 소지품 `n.inv`. 넣기 `stockAdd`·빼기 `stockTake`, 하루 끝에 만든 것 보태기와 넘침 나눔(`stockSupply`, 어른 수만큼 상한), 값 `stockPrice`/`stockSellPrice`. 장보기 `shopFor`(필요는 `wantList`), 쓰기 `useOwn`. game.js `buyPrice`가 시장·대장간 값에 쓴다. 모자람 `t.short`(`shortDay`).
- 길 위의 일: `w.trips`·`w.waiting`, 사람은 `n.trip`. 아침 7시 `haulHour`가 짐꾼(`job.haul: goods`)·마부(`people`)를 내보내고 `arriveDue`가 도착을 처리한다. 경로 `routeOf`, 자리 `tripPoint`(game.js `scheduleSpot`이 길 위에 그림). 플레이어의 마차는 game.js `boardCoach`·`rideTick`.
- 다니러 가기: `n.going{to, kind: move|visit|home, why}`(떠나려는 길) → `depart`(마차 기다리기 `w.waiting` 또는 걷기 trip `walk`) → `land`(닿음). 머무는 중은 `n.away{at, until, why, host}`(사는 마을 `n.town`은 그대로, `residents`에서 빠짐). 지금 있는 곳은 `locOf(n)`. 아침 7시 `visitDay`가 까닭(see·shop·heal·tour)을 정하고 돌아올 사람을 보낸다. 화면 자리는 game.js `awaySpot`.
- 생애 주기(engine `lifeCourse`, 하루 끝 `upkeep` 다음): 병·다침 `n.ill{id: cold|fever|hurt|frail, since, until}`(표 `ILLS`, 걸리기 `fallIll`, 치료 `treat`), 늙음 `lifeFrac(n)`·`isElder`·`healthCap`(회복할 수 있는 체력의 끝), 일을 놓음 `n.retired`(날짜), 밥값을 식구가 댐 `supportFor`, 슬픔 `n.grief{of, until, len}`(`mourn`), 유산 `estate`(금화·소지품 → 배우자, 없으면 자녀), 아이가 부모 일을 거듦(삶의 층 할 일 `help`, 거든 시간 `n.helped{job: 시간}` → 어른이 될 때 그 일을 이을 가능성). 앓는 사람은 `planHour`에서 쉬기만 하고, 약속·길 나서기(`visitDay`·`haulHour`)도 건너뛴다
- 혼례·장례 `w.rites[{id, kind: wedding|funeral, town, day, hour, a, b, place, text, state, far}]`(`planWedding`·`planFuneral`·`riteDay`·`riteNow`), 풍습 표 `CONTENT.rites`(종족 id → {wedding, funeral}, `byValue`: 문화 가치별). 그 시간엔 삶의 층 할 일 `rite`. 먼 가족은 `going.why = "rite"`로 다니러 온다
- 새 집 `t.extra[hid]`·공사 `t.build{hid, by, done, need, pot}`(engine `townBuild`·`finishHouse`, 짓기는 game.js 공사 터 `siteHour`·`siteHaul`·`siteBuild`, docs/TOWN_GROWTH.md 5), 자리 표 game.js `EXTRA_HOUSES`·`houseSlots`(지형으로 정함). 집 번호 목록은 `hidsOf`
- 전쟁: 마왕 `w.war.lord{greed, cruelty, cunning, pride}`, 마계 `w.realm.wealth`, 왕 `w.nations[id].ruler`(`ensureRulers`), 왕들 기질 `kingsMood`. 평화 중 `peaceDay`(마계 흉년·도발·공물·개전), 전쟁 중 `warDay`(휴전·화친·전선·약탈, 시작한 날 `w.war.since`), 멎음 `endWar`, 마탑 결계 `wardOf`·`wardWill`(지난 철 세금 `n.wardPay`), 함락 `fall`(피난 `n.fled`)·되찾음 `liberate`
- 전쟁이 생활에 닿는 일(docs/FIGHT_LAYOUT.md 11장 5단계): 나라끼리 전쟁 `w.natWar{a, b, town, from, front, at}`(`at` = 쳐들어간 쪽이 쥔 초소 수, 자리는 game.js `warPosts`), 끝난 전쟁 `w.natWarHist`(불탄 자리), 군량 `w.war.sup{군대: 몫}`(군대 = `camp` 또는 나라 id)와 상자 `t.crate{to, from, at, goods, day, fee}`(`supplyDay`·`crateHour`·`dropCrate`), 다친 병사 돌봄 `n.ill.nursed`(`nurse`·`careDay`), 군장(저장 없이 game.js `armyLook`이 그때그때), 피난 `n.away.why = "refuge"`(`flee`)
- 배움 `school`(글방, `teacherIn`·`schoolSubject`·`schoolP`), 견습 `n.apprentice{master, since, until}`. 소문 말투 story.js `speak(w, n, text, how)`
- 주민 행동은 `ACTIONS`(행동 후보)의 효용 점수 + 꿈(`dreams[].bias`) + 성격 가중치로 고른다.
- 일어난 일은 `w.record(kind, text, {actor, target, town, imp, ...})`로 사건이 되고,
  본 사람·들은 사람의 기억(`n.mem`)으로 퍼진다. 중요한 사건은 신문과 연대기에 오른다.
- 생각: 겪은 일은 `remember` → `ponder`(제 일 · 식구 일 · 본 일)와 `record` → `ponderAll`(마을 · 나라가 함께 겪는 일)로 `n.mind[갈래] = {s, on, e}`에 쌓인다. 갈래는 `trust` · `love` · `war` · `crown:나라` · `race:겨레`, 무엇이 얼마나 쌓이는지와 말은 `content.js`의 `minds` 표. `mindDay`가 40을 넘으면 굳히고(`settleMind`, 사건 `mind`) 18 밑이면 푼다. 행동은 `mindOf(n, 갈래)`(굳은 것만), 낯선 사람을 대하는 마음은 `lean(n, m)`, 두 사람의 생각이 같은지는 `agree(n, m)`. 플레이어의 생각은 굳지 않고 `mindDawn` → `THREADS.mind`가 묻는다. 새 갈래나 까닭은 표에 더하면 된다.
- 하루 시계: `clockOf(w, n)` → `{up, len, from}`(일어나는 때 · 깨어 있는 시간 · 일 시작)이 직업의 `opens`, 겨레의 `late`, 타고난 잠 `owl(n)`, 밤 경비 `nightWatch(w, n)`로 정해진다. 잠든 사람인지는 시각으로 따지지 말고 `asleep(w, n)`으로 묻는다. 밥때는 `mealAt`, 약속은 `apptHour`, 건물 불빛은 `G.litBd(w, bd)`, 플레이어가 졸린 때는 `G.tiredAt(w)`. 새 직업은 `opens`만 적으면 된다(없으면 8시).
- 마을이 고용하는 일: `CREW`에 든 직업(경비병 · 우편배달부)의 삯은 `wageDay`가 날마다 올리고 내린다(`wageOf(t, J)`). 마을 벌이가 윗선이고 `worksPot` → 금고 차례로 나간다. 일 고르기는 `jobFit` × `calling(n, 직업)`이고 `betterJob`이 더 나은 일 가운데 무게로 고른다.

## 콘텐츠 더하기

```js
Asteria.extend({
  races: [{ id, name, lifespan, adultAge, magic, traitsGenetic, traits, look: { skin: [...], hair: [...], ears, horns, tail, beard } }],
  jobs: [{ id, name, income, entry_cost, color, look: { hat, apron, trim }, workplace, teaches, skill }],
  dreams: [...], worldEvents: [...], items: {...}, recipes: [...], knowledge: [...],
  works: [{ id, job, name, place, mins, energy, needs, gives, skill, sim, hint }],
  towns: [...], npcs: [...], loot: [...], renovations: [...], eventKinds: {...},
});
```

- 저장된 세계에도 새 마을·주민이 들어온다(`syncContent`).
- 직업의 `look.hat`은 인물 그림의 모자 조각으로 이어진다 (`render.js`의 `HAT16`). 새 모자는 `art/person16.js`의 `HATS`에.
- 업무(works)는 단계의 나열이다: `steps: [{ name, tool, p, w }]`. `tool`은 조작 부품으로, 두 얼굴이 모두 있어야 쓸 수 있다.
  - 자동 점수: engine.js `Asteria.registerTool(id, (p, lv, rng, n) => 0~1)` (주민이 일할 때, 플레이어가 맡길 때)
  - 조작 화면: sims.js `Sims.register(id, { name, how, play(ctx) })` (플레이어가 직접)
  - 단계 점수의 가중 평균이 품질(`GRADES`: 거친·보통·좋은·걸작)이 되고, 결과 수량·솜씨 경험·소식에 반영된다(`Game.finishWork`).
  - 업무의 부품이 모두 준비돼야 그 직업이 플레이어에게 열린다(`Game.workReady` · `jobReady`).
  - 봉사하는 일: `client`(손님 조건)와 `effects`(금화·치료·마음·유대·곳간·명성·소식 `record.text`의 `{me:이/가}` 자리)를 적는다. 엔진 `applyEffects`가 주민·플레이어 모두에게 같게 적용.
  - 부품은 분야(`TOOL_DOMAINS`)를, 지식은 `domain`을 가진다. 지식에 `demand`(`{race}`·`{events, within, n}`·`{sick}`·`{war}`)를 달면, 수요가 생기고 아는 사람이 있을 때 세계 안에서 직업이 생긴다(engine `genesis`, `makeJobDef`). 만든 정의는 `w.defs{jobs, works}`에 저장되고 `applyDefs(w)`가 그 세계를 열 때 콘텐츠에 올린다(다른 세계엔 없다).
  - 플레이어가 만드는 직업: game.js `jobDraft` → `checkJobDraft`(이름·기술·균형 규칙) → `draftWork`(시험용) → `createJob`(w.defs에 저장, `creator`). 화면은 ui.js `winJobMake`. 단계의 난이도 `p.level`(0~2)은 조작 화면의 여유와 자동 점수(`p.hard`)에 반영된다.
  - 지식의 `born`(삶에서 태어나는 조건: `{job, lv}`·`{flag}`·`{life, n}`·`{fame}`·`{title}`·`{mixed}`, `p`는 세계 하나에 하루 한 번의 기회)과 `jobName`·`workName`·`makes`·`client`·`effects`로 생길 직업을 데이터로 정한다(engine `knowledgeBirth`). 종족의 `knows`는 태어날 때부터 아는 지식.
  - 끝없이 생기는 앎(engine `experienceBirth`): 인물의 경험 `n.exp{"분야:대상": 값}`이 80을 넘으면, 그 사람의 일 밖 경험(또는 두 경험의 만남)에서 지식이 처음 생긴다(`makeKnowledge`, 대상의 `doms`·`names`). 직업의 `exp: [[분야, 대상]]`이 일에서 쌓이는 경험. 대상은 `CONTENT.subjects` + `race:<id>` + `env:<id>`.
  - 종족의 탄생과 사라짐(engine `raceLife`): 혼혈이 굳어짐·땅에 적응(`ENVS`, 마을 위치로 `envOf`)·마력의 폭풍·사라짐(`race_gone`). 새 종족은 `w.defs.races`, 자기 말은 지식 `lang_<id>`.
  - 직업의 생애(engine `jobLife`, 한 달에 한 번): 전문화(업무의 `specName`), 소멸(`job_gone`)·부활(`job_revived`). 부업은 인물의 `n.side`.
  - 직업 플래그: `hidden`(일손처럼 목록·주민에게 나오지 않음), `tower`(마법사처럼 일터의 '~ 되기'·처음 고르는 목록에 없고 마탑에서만). 마탑은 `MAGIC_EL[el].tower`·`land`가 있는 속성마다 지도를 빚을 때 세운다(장소 kind "tower", `el`).
  - 새 직업은 팩 하나로 더할 수 있다: `game/pack-jeweler.js`가 예. 아이템의 `foundAt: "rock"`, `chance`로 바위에서 나오게 할 수 있다. 직업 그림은 `look.hat`·`look.prop`.
- 지도 위에서 하는 업무는 `hand: true`로 적고 조작은 `game/handwork.js`에 둔다(`Game.registerHandWork(id, {start, spots, tick, check …})`, docs/WORK_STEPS.md 8장).
- 플레이어에게 줄 돈은 `p.gold`에 바로 더하지 않는다. 맡긴 사람이 있으면 `Story.owe`, 누가 들고 오거나 마을이 주는 돈이면 `Story.handTo`, 가게 수입이면 `Asteria.gotPaid`를 쓴다(docs/WORK_STEPS.md 8-2).
- 직업의 일은 `works`에 적는다. 모든 업무는 단계(`steps`)가 있거나 지도 위에서 이어진다(`hand: true`). 누르면 시간만 지나고 결과가 나오는 업무는 두지 않는다. 업무가 없는 직업은 플레이어에게 열리지 않는다. 목록은 `Asteria.worksOf(직업)`.
- 직업별로 손에 드는 것은 `render.js`의 `PROP16`.

## 플레이어로 사는 동안의 상태

- **플레이어도 같은 규칙**: 사람에게 일어나는 일(사별, 다툼, 이별, 성격, 기분, 깨침, 옷이 해지는 것)에는 `controller === "player"`로 예외를 두지 않는다. 예외는 엔진이 대신 고르게 되는 자리(돈 쓰기, 일 고르기, 이사, 고백)뿐이고, 그런 일은 짝이나 이웃이 말을 꺼내 플레이어가 정하게 한다.
- 한집: 플레이어와 사는 식구는 `withPlayer(w, n)`이 정하고 `n.house`가 비어 있다(플레이어의 집은 `p.home` 마을의 여관 방). `homeDay`가 하루 끝과 혼례 · 이별 · 이사 뒤에 식구를 맞춘다. 짝에게 남는 말: `n.sulk{day, why}`(다툼), `n.leave{day, why}`(헤어질 마음), `n.wish{to, why, day, no, go}`(이사. `go`면 그날 밤 `setOut`이 길을 나서게 한다). 기분은 `vigor`로 드는 기력에 걸린다.
- 왕위: `nextKing(w, N)`이 핏줄, 나라의 잣대 차례로 다음 왕을 고르고 플레이어도 같이 견준다. 플레이어 차례면 `ensureRulers`가 `N.call{to, day, how}`를 남기고 `ANSWER`(8일) 동안 비워 둔다. `answerCrown` · `crown` · `abdicate`가 자리를 바꾸고, 사양한 사람은 `N.no`에 남아 이번 차례만 건너뛴다. 왕의 집이 나라 밖이면 `N.lost`. 플레이어 왕의 뜻은 `p.reign`(firm · even · mild)이고 `kingTr`이 성격 대신 읽는다. 엔진이 왕 대신 정하던 일은 `askKing`이 `N.ask`에 넣고, story.js `royalDawn`이 `THREADS.throne` · `THREADS.realm`으로 옮겨 사람을 보낸다. 왕이 먼저 하는 일은 `realmMenu`(사절은 `N.envoy`로 철마다 한 번, 강화는 `N.sued`로 열흘에 한 번).
- 독립: `foundNation`은 마을이 통째로 갈라질 때 왕이 있으면 바로 선포하지 않고 `plead`로 넘긴다(`n.plea{nid, name, style, race, day}`). 주민 왕은 그 자리에서 `answerPlea(w, n, how, give)`로 답하고(`talk` · `free` · `force`), 플레이어 왕이면 `N.ask`에 `plea`가 들어가 그 사람이 직접 찾아온다(`THREADS.plea`). `ANSWER`일이 지나면 `pleaDay`가 `breakAway`로 선포한다. 바로 세우게 하려면 `foundNation(n, w, { go: true })`. 무엇을 바라는지는 `pleaWant`, 붙잡힐 가능성은 `holdOdds`, 마음을 돌린 날은 `n.held`. 배웅받은 나라는 `N.bless`라 갈라져 나온 원한이 없다.

- `Game.ext(w)`는 **창구**다. 값은 `Asteria.extStore(키)` 표에 따라 세 곳에 산다.
  - `w.land`: 세계에 남는 흔적 (밭 `farm`, 채집 `picked`, 벌목 `removed`, 유적 터 `ruins` · 뒤진 자리 `looted`, 의뢰 게시판 `board`, 마을마다 다른 배치를 쓰는 세계라는 표시 `lay` …)
  - `w.session`: 화면·조작 (`facing`, `trail`)
  - 지금 조종하는 인물의 `n.ext`: 그 밖의 모든 것 (가방 `inv`, 단축바 `hot`, 도감 `codex`, 미션 `missions`, 수배 `wanted`, 집 `home`·`furn`·`stations`·`reno`, 데이트 `dates`, 아는 꿈 `dreams` …)
- 새 값을 ext에 넣을 때 세계 쪽이면 engine.js `EXT_STORE`에 등록한다. 등록하지 않으면 인물 쪽이다.
- 다시 태어나거나 다른 주민으로 살면 이전 인물의 것은 그 인물의 `n.ext`에 남는다. 죽은 뒤 가족으로 이어 살면(`G.liveAs`) 가방 · 집 · 도감이 그 가족의 `n.ext`로 옮겨 간다 (docs/AFTERLIFE.md 10장). 지난 삶의 집 공사는 `w.innMods`로 건물에 남는다.
- 도감: `give(w, id, n, how, at)`가 얻은 방법·곳을 `codex`에 적는다.

## 그리기

- 땅: 8×8 타일 묶음을 처음 보일 때 한 번 그려 캐시한다 (`paintChunk`). 지형 경계는 타일 사이를 부드럽게 이은 뒤 잡음으로 흔든다.
  물이 있는 묶음은 두 장을 번갈아 보여 준다. 지도가 바뀌면(`MAP.ver`) 캐시를 비운다.
- 소품·건물·인물 그림도 키별로 캐시한다.
- 건물은 발밑(바닥 타일) 기준으로 위로 솟는다. 건물 안에 들어가면 지붕 대신 실내를 그린다.
- 여러 층: 실내는 따로 된 지도가 아니라 건물 칸 그 자리에 그린다. 그래서 층도 같은 칸 위에 층마다 다른 가구를 그리는 식이다.
  - 정의: `game.js`의 `FLOORS[건물 종류] = [{ name, furn }]`. 0층 가구는 `FURN`. 지금은 마탑(연구실·서고·꼭대기 방)만.
  - 층 이동: 계단 칸(`stairs_up`·`stairs_down`)에 막 들어서면 위·아래층의 같은 칸에 선다(그 칸을 벗어났다 다시 디뎌야 또 옮긴다). 그래서 위층의 내려가는 계단은 아래층 올라가는 계단과 같은 칸에 둔다.
  - 상태: 플레이어는 `w.ppos.f`(없으면 0), 주민은 걷는 이의 `k.f`·`k.tf`(목표 층). 다른 층으로 갈 주민은 계단까지 걸어가 층을 옮긴다. 다른 층의 사람은 보이지 않고, 위층에서는 문으로 나갈 수 없다.
  - 집에도 층을 더하려면 `FLOORS.house`를 두면 된다. 다만 집은 넓히기 공사로 크기가 바뀌므로, 위층 가구 자리를 넓힌 크기에 맞추는 규칙(그리고 내가 놓은 가구 `ext.furn`에 층 번호)을 함께 정해야 한다.

## 저장

- 형식 버전 `Asteria.SAVE_VERSION`(지금 12). 형식을 바꾸면 버전을 올리고 engine.js의 `MIGRATIONS[옛 버전]`에 이전 함수를 더한다. `deserialize`가 차례로 적용한다.
- `w.nations{id}`: 나라 목록 `{name, since, founder, from(갈라져 나온 나라), ended, revolution}`. 마을은 `town.nation`에 **나라 id**를 가진다. 이름은 `Asteria.nationName(w, id)`. 이 세계에서 생긴 나라는 `n1, n2…`
- `w.assets{id}`: 자산. 지금은 주민 집 `house:마을:번호` = `{kind, town, hid, owner, style(roof·wall·floor), mods(dx·dw·dh·grown)}`. 인물은 사는 집 `n.house`를 가진다. 배정·승계는 engine.js의 `settleIn`, `joinHousehold`, `pickHouse`, `passHouses`. 마을마다 집 수는 `CONTENT.housesPerTown`(game.js `BUILD_DEF`와 맞출 것)
- 인물의 혈통·외형: `n.heritage{종족: 비율}`(아이는 부모 평균 `blendHeritage`), `n.look{skin, hair, style, eye}`(태어날 때 정해짐, 아이는 `inheritLook`으로 부모를 닮음. 그림은 `render.js lookOf`가 이 값을 쓴다. `look.no`는 생김새 번호로 세계 씨앗을 섞어 정하며, 얼굴 · 옷 · 모자를 뽑는 데 쓴다. 없으면(옛 저장) 인물 번호를 쓴다), `n.birthplace{town, nation, day}`, `n.culture`(나라 id, 어른이 될 때 사는 나라).
- 사람의 바탕(docs/DIVERSITY.md 8장): `n.gift{up, low}`(소질과 서툰 것), `n.taste`(좋아하는 재료), `n.low`(힘든 일로 낮아진 평소 기분), `n.turned`(성격이 마지막으로 바뀐 날), `n.cold`(부부 사이가 차가웠던 날수), `n.parted{of, day}`(헤어진 일), `n.dress`(옷을 새로 할 때의 형편 0~2). 소질과 입맛은 없으면 생김새 번호로 정해 채운다(`giftOf` · `tasteOf`). 평소 기분은 `moodBase`, 기쁜 일은 `lift`, 일에 끌리는 정도는 `leanTo`, 자주 가는 곳은 `hauntOf`. 겨레 정의의 `gifts` · `tastes` · `haunts` · `court`가 치우침을 정한다. 직업의 일 이야기는 `talk`과 `says`. 제 이야기는 story.js `ownLines`, 옷 빛깔은 render.js `lookOf`와 game.js `nationCloth`
- 기술: `n.skills{지식 id: {lv, xp, from}}`. lv 0은 익히는 중, 1 기초·2 능숙·3 숙련·4 명인(`SKILL_LV`의 xp). `knows(n,k)`는 lv ≥ 1. 직업은 `setJob(n, id)`로 바꾼다(teaches를 `from:"job"`으로 익힘, 전직해도 남음). 경험은 `addXp`(일 `rWork`, 혼자 익히기 `practice`). 직업 솜씨는 수입에 `mastery(n)`으로 곱한다. 친한 사람에게 퍼지는 것은 직업 밖에서 익힌 기술뿐(`sharedSkills`).
- 식량: 마을의 `t.food`(오늘 먹을 것)와 `t.store`(가을에 비축한 곳간). 규칙은 engine.js `granaries`와 `FOOD` 기준(한 사람당 일수). `t.worry`는 겨울 양식 걱정(농부가 밭에 남음, `betterJob`).
- 첫날(docs/DIVERSITY.md 8장): 처음 사람 · 식구 · 돈은 engine.js `populate`, 시작 상황과 지난 전쟁은 `initWar` · `oldWars`가 시드로 정한다. 나라는 왕을 세우는 잣대이자 기풍인 `nation.kingBy`(`KING_BY`의 열쇠, 없으면 이름난 사람)를 가진다. 내 출신은 `player.origin`(story.js `ORIGINS`), 첫 걸음의 갈래는 이야기 미션의 `alt`(0이면 본래 과제), 자리 잡기 목표는 `ARC`에서 `fit` 무게로 넷을 뽑는다(`pickGoals`).
- 무너진 마을(docs/DIVERSITY.md 9장): `t.ruin`(무너진 건물의 몫 0~1), `t.scar`(탄 땅의 몫, 풀이 돋을 때까지 남음), `t.fell`(함락된 날), `t.ruinDay`(마지막으로 불탄 날), `t.thin`(쓰러뜨린 보초 번호), `war.storm{town, day, hour, small}`(들이치는 날. small이면 약탈대). 규칙은 engine.js `fall` · `raid` · `mendDay` · `stormEnd` · `liberate`. 어느 건물이 무너졌는지는 저장하지 않고 game.js `ruinList`가 몫과 시드로 정한다. 탄 땅은 `fires` · `fireAt`, 눈앞에서 타는 순서는 `ruinFx`(저장하지 않음), 주둔한 마왕군은 `garrison`. 그림은 render.js `burnFrame` · `burntPaint` · `mendFrame`과 `<종류>_ruin.png`
- 번지는 전쟁(docs/DIVERSITY.md 9장): `war.drive{until, by}`(총공세가 끝나는 날과 하루에 더 미는 힘), `war.lull`(이날까지는 새 총공세가 없음), `war.aim`(노리는 마을. 국경이 서 있으면 비어 있고 국경을 노린다), `war.aimWhy`(까닭의 열쇠: greed · cruelty · cunning · pride). 규칙은 engine.js `driveOf` · `aimOf` · `strike` · `lostTowns`(마지막에 넘어간 마을이 앞) · `campTown`(진지 뒤 마을). 진지 자리는 game.js `mods["#camp"] = [x, y]`, 불과 주둔은 마을마다 따로 센다(`fires(w, id)` · `garrison(w, id)`)
- 이어지는 이야기(docs/DIVERSITY.md 8장): 모두 플레이어의 ext에 산다.
  - 돌아오는 일 `threads[{kind, who, day, d}]`: 갈래 표 story.js `THREADS`(`open` 첫마디, `opts` 고를 것, `end` 뒤끝). 넣기 `later(w, 갈래, 사람, 자료, [몇 날, 몇 날])`, 아침마다 `threadDawn`이 때가 된 것을 고른다. 나중에 마을로 오는 사람은 `comers`.
  - 게시판: 후보와 무게는 `boardIdeas`, 붙이고 떼기는 `refreshBoard`(글마다 `day`·`till`·`why`).
  - 길: 걸은 만큼 `roadWalk`가 차면 `road{kind, x, y, d, who}`가 앞길 화면 밖에 선다(game.js `roadStep`, 고르기 story.js `roadPick`, 말 `roadTalk`). 마차 길은 `rideMeet`.
  - 산적: 싸움을 붙들어 두고(`holdFight`) `parley`가 말을 붙인다. 말로 끝나면 `sendOff`. 결투는 `startBout` → `boutEnd`.
  - 약속: 만난 자리의 대화는 `meetTalk`(할 말 표 `TOPICS`), 함께한 기록은 `meets{사람: {n, day, act, said, big}}`.
  - 낚시: `fishBest{물고기: cm}`, 오늘 잡은 것 `fishDay`, 마을 기록 `fishLord`. 물고기 값은 content.js 아이템의 `fish`, 무엇이 무는지는 engine.js `fishOdds`.
- 잔칫날 겨루기: 그날의 판 `t.fair{day, who{겨루기: [[사람, 솜씨]…]}, done{겨루기: [등수대로 사람]}}`, 지난 승자 `t.champ{겨루기: {id, day, n, s}}`. 종목 · 나올 사람 · 솜씨는 engine.js `feastGames` · `feastRivals` · `gameScore`, 결과와 상금은 `settleGame`. 자리와 구경꾼은 game.js `fairs` · `fairSpot`(소품 칸은 걸을 수 없다). 놀이 규칙과 소품 그리기는 play.js, 소품 도트는 tools/dot/feast.py · fish.py.
- 꿈: 표는 content.js `dreams`, 플레이어의 길은 story.js `DREAM_PATHS`(`chooseDream` → `dreamPath` → `dreamTick`). 끌리는 일은 engine.js `pulls`. 촌장이 부르는 새 일은 `openJob` · `answerCall`(`p.called`), 나라 세우기는 `foundNation(n, w, opts)`, 왕에게 구한 허락의 답은 `THREADS.verdict`. 앞선 삶이 남긴 출신은 `afterLife`(`p.after`).
- 화면에 나오는 글은 모두 docs/WORDING.md를 따른다.
- 처음 직업은 `settleJobs`, 왕이 된 까닭은 `nation.how`, 세상 이야기는 story.js `worldLines(w, n)`(그 세계에 정말 있는 일만).
- 어른: 종족의 `adultAge`(기본 18)에 이르면 `comeOfAge`가 `n.grown = true`로 바꾼다. 판정은 `Asteria.isAdult(n)`.
- `w.worldId`: 세계 식별자(새 세계를 만들 때 정함). 창작물·기록이 어느 세계 것인지 가리킨다.
- 사건의 `data`: 문장과 별개인 구조화 값. `w.record(kind, text, { …, data: { from, to } })`. 저장 배열의 11번째 칸(있을 때만).
- 영향력: `n.inf{t:{마을: 값}, n:{나라: 값}}`(0~100, 날마다 `influenceDay`가 목표치로 한 걸음), `n.deed{마을: 날}`(마지막 공적인 일 = imp 2 이상 기록의 주인공). 마을 촌장 `t.chief`(왕이 아닌 어른 가운데 영향력이 가장 큰 사람. 플레이어도 될 수 있다. 왕은 촌장을 겸하지 않는다). 읽기는 `Asteria.influence(n, 마을)`, `nationInfluence(n, 나라)`, 내역은 `infTarget`.
- `w.lifeOf(id, minImp)`: 인물별 사건 색인(`w.byChar`, 저장하지 않고 불러올 때 다시 만듦).

- `localStorage`: `asteria.slots.v1`(칸 목록), `asteria.slot.v1.<id>`(세계: `gz:` + gzip을 base64로 · 옛 저장은 JSON 그대로, 둘 다 읽는다), `asteria.settings.v1`(설정). 칸은 최대 8개. 세계는 10년이면 JSON 2MB쯤이라 줄여 둔다(사이트 저장 공간 약 5MB를 칸들이 나눠 쓴다). 저장 실패는 알림으로 한 번 띄운다. 자동 저장은 30초마다(설정에서 바꾼다), 날이 바뀔 때, 화면을 떠날 때 한다. 떠날 때는 줄이지 않은 글을 바로 쓰고(줄이는 동안 페이지가 사라진다) 페이지가 살아 있으면 곧 줄인 것으로 바꾼다. 하고 있는 칸은 그 탭이 쥔다(Web Locks, 탭이 닫히면 저절로 풀린다). 같은 칸을 다른 탭에서 또 열 때만 확인창을 한 번 띄우고, 이어하면 먼저 탭은 저장을 멈추고 메인 화면으로 물러난다. 세계는 시드로만 나눈다. 세이브를 파일로 받고 여는 기능은 두지 않는다: 고친 세이브가 돌면 악용된다(2026-12-23 사용자 결정).
