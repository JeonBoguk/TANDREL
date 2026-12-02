# 004 타격감 다듬기 (game-feel 스킬 적용)
상태: 끝

## 왜
002로 효과(흔들림·번쩍임·터짐)는 들어갔지만 크기가 모두 같다: 적을 살짝 맞혀도, 쓰러뜨려도, 내가 맞아도 똑같이 흔들린다. 맞는 순간의 '멈칫'(hit-stop)도 없고, 흔들림·번쩍임을 끌 수도 없다.
`.claude/skills/game-feel/SKILL.md`(Tiers 표, trauma 흔들림, hit-stop, 접근성 설정)를 이 게임에 맞춘다. 스킬 문서는 읽지 않아도 아래대로 하면 된다.

| 단계 | 흔들림(trauma) | 멈춤 | 어떤 일 |
|---|---|---|---|
| 작게 | 0.15 | 없음 | 적·짐승을 맞힘 |
| 중간 | 0.40 | 0.05초 | 내가 맞음, 짐승을 잡음 |
| 크게 | 0.80 | 0.12초 | 적을 쓰러뜨림 |

## 할 일
아래 고칠 곳을 **차례대로** 그대로 바꾼다. `찾기`의 글은 파일에 정확히 한 번 있다(편집기의 찾기로 찾는다). 그 글을 `바꾸기`의 글로 바꾼다. 다른 곳은 건드리지 않는다.

### 1) `game/game.js` — 단계 표와 `feel()`을 `tickFx` 위에, 흔들림은 trauma로
찾기:
```js
  function tickFx(dt, inFight) {
    if (!inFight) { G.shake = Math.max(0, G.shake - dt); G.meFlash = Math.max(0, G.meFlash - dt); }
```
바꾸기:
```js
  /* 타격감 단계 (.claude/skills/game-feel): 사건마다 흔들림(trauma)과 멈춤(hit-stop)을 정해진 크기로 준다.
   *  흔들림 세기 = trauma의 제곱, trauma는 초당 1.6씩 준다(작은 일은 금방, 큰 일은 길게). 멈춤 동안 세계는 서고 화면·입력은 돈다 */
  const FEEL = { small: { trauma: 0.15, stop: 0 }, medium: { trauma: 0.4, stop: 0.05 }, large: { trauma: 0.8, stop: 0.12 } };
  function feel(tier) { const f = FEEL[tier]; if (!f) return; G.trauma = Math.min(1, (G.trauma || 0) + f.trauma); G.hitStop = Math.max(G.hitStop || 0, f.stop); }
  function tickFx(dt, inFight) {
    G.trauma = Math.max(0, (G.trauma || 0) - dt * 1.6); G.hitStop = Math.max(0, (G.hitStop || 0) - dt); G.shake = G.trauma * G.trauma; // 실제 시간으로 줄인다 (render.js가 매 장면 부른다)
    if (!inFight) G.meFlash = Math.max(0, G.meFlash - dt);
```

### 2) `game/game.js` — `fHitMe`: 내가 맞으면 중간
찾기:
```js
G.shake = 0.15; G.meFlash = 0.1;
```
바꾸기:
```js
feel("medium"); G.meFlash = 0.1;
```

### 3) `game/game.js` — `fDamage`: 적을 맞히면 작게, 쓰러뜨리면 크게
찾기:
```js
f.hp -= d * (opp ? 1.5 : 1); f.hurt = 0.1;
```
바꾸기:
```js
f.hp -= d * (opp ? 1.5 : 1); f.hurt = 0.1; feel(f.hp <= 0 ? "large" : "small");
```

### 4) `game/game.js` — `hitAnimal`: 사냥감을 맞히면 작게, 잡으면 중간
찾기:
```js
a.hp -= dmg; a.hurt = 0.3;
```
바꾸기:
```js
a.hp -= dmg; a.hurt = 0.3; feel(a.hp <= 0 ? "medium" : "small");
```

### 5) `game/game.js` — 내보내기 (시험에서 쓴다)
찾기:
```js
fHitMe, tickFx,
```
바꾸기:
```js
fHitMe, fDamage, feel, FEEL, tickFx,
```

### 6) `game/render.js` — 흔들림 크기가 단계를 따르게
찾기:
```js
      const shkX = G.shake > 0 ? Math.round(Math.sin(this.t * 95) * 2.5 * RES) : 0;
      const shkY = G.shake > 0 ? Math.round(Math.cos(this.t * 113) * 2 * RES) : 0;
```
바꾸기:
```js
      const amp = (G.shake || 0) * (G.shakeScale ?? 1);   // trauma² × 설정의 흔들림 세기 (0이면 끔)
      const shkX = amp > 0 ? Math.round(Math.sin(this.t * 95) * 12 * amp * RES) : 0;
      const shkY = amp > 0 ? Math.round(Math.cos(this.t * 113) * 9 * amp * RES) : 0;
```

### 7) `game/render.js` — 번쩍임 끄기 설정
찾기:
```js
flash: G.meFlash > 0 })
```
바꾸기:
```js
flash: G.meFlash > 0 && G.flashOn !== false })
```

### 8) `game/ui.js` — 설정 기본값
찾기:
```js
let settings = { speed: 1, autosave: 90, uiScale: 1, hints: true };
```
바꾸기:
```js
let settings = { speed: 1, autosave: 90, uiScale: 1, hints: true, shake: 1, flash: 1 };
```

### 9) `game/ui.js` — 설정을 게임에 건네기
찾기:
```js
function applySettings() { document.documentElement.style.setProperty("--ui-zoom", String(settings.uiScale)); }
```
바꾸기:
```js
function applySettings() { document.documentElement.style.setProperty("--ui-zoom", String(settings.uiScale)); G.shakeScale = settings.shake; G.flashOn = settings.flash !== 0; }
```

### 10) `game/ui.js` — 맞을 때 붉은 번쩍임도 설정을 따른다
찾기:
```js
G.onHurt = () => { view.hurt = 0.35; };
```
바꾸기:
```js
G.onHurt = () => { if (settings.flash !== 0) view.hurt = 0.35; };
```

### 11) `game/ui.js` — 설정 창에 두 줄
찾기:
```js
      row("화면 글자·창 크기", sel("uiScale", [[0.85, "작게"], [1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]])),
```
바꾸기:
```js
      row("화면 글자·창 크기", sel("uiScale", [[0.85, "작게"], [1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]])),
      row("화면 흔들림", sel("shake", [[1, "보통"], [0.5, "약하게"], [0, "끄기"]])),
      row("번쩍임", sel("flash", [[1, "켜기"], [0, "끄기"]])),
```

### 12) `game/ui.js` — 멈춤 적용
찾기:
```js
        G.updateWalkers(W, dt); G.updateAnimals(W, dt); G.updateFight(W, dt);
```
바꾸기:
```js
        { const gdt = G.hitStop > 0 ? 0 : dt; G.updateWalkers(W, gdt); G.updateAnimals(W, gdt); G.updateFight(W, gdt); } // 멈춤(hit-stop) 동안 사람·짐승·싸움이 선다. 내 걸음과 화면은 돈다
```

### 13) `game/test.js` — 기존 시험(타격·줍기·회복 효과 상태)을 trauma에 맞춤: 흔들림 값은 이제 tickFx가 trauma로 계산한다
찾기:
```js
      t.check(G.shake > 0 && G.meFlash > 0, `피격 뒤 흔들림(${G.shake.toFixed(2)})·번쩍임(${G.meFlash.toFixed(2)}) 발생`);
      G.updateFight(W, 0.2);
```
바꾸기:
```js
      t.check(G.trauma > 0 && G.meFlash > 0, `피격 뒤 흔들림(${G.trauma.toFixed(2)})·번쩍임(${G.meFlash.toFixed(2)}) 발생`);
      G.tickFx(1, true); G.updateFight(W, 0.2);
```

### 시험 더하기: `game/test.js`
`    { id: "fieldfight",` 줄 **바로 위**에 아래를 넣는다:
```js
    { id: "feel", name: "타격감 단계: 작은 일·중간·큰 일마다 흔들림과 멈춤이 정해진 크기, 쌓여도 1을 넘지 않고, 시간이 지나면 0으로 돌아온다", run(t) {
      const W = t.w, p = t.p();
      W.war.active = true; p.at_war = true; p.health = 10; W.war.front = 50; G.startFight(W, "frontline"); const F = G.fight;
      const zero = () => { G.trauma = 0; G.hitStop = 0; G.shake = 0; };
      zero(); G.fDamage(F.foes[0], 0.01, null);
      t.check(Math.abs(G.trauma - G.FEEL.small.trauma) < 1e-9 && G.hitStop === 0, `적을 맞히면 작게: 흔들림 ${G.trauma}, 멈춤 없음`);
      zero(); G.fDamage(F.foes[1], 99, null);
      t.check(Math.abs(G.trauma - G.FEEL.large.trauma) < 1e-9 && G.hitStop === G.FEEL.large.stop, `쓰러뜨리면 크게: 흔들림 ${G.trauma}, 멈춤 ${G.hitStop}초`);
      for (let i = 0; i < 5; i++) G.feel("large");
      t.check(G.trauma <= 1, "여러 번 쌓여도 1을 넘지 않는다");
      G.tickFx(0.016, true); t.check(Math.abs(G.shake - G.trauma * G.trauma) < 1e-9, "흔들림 세기 = trauma²");
      G.tickFx(1 / 1.6 + 0.01, true); t.check(G.trauma === 0 && G.hitStop === 0 && G.shake === 0, "시간이 지나면 0으로 돌아온다");
      G.endFight(W, "fled"); G.updateFight(W, 3); p.at_war = false; W.war.active = false; zero();
    } },
```

## 하지 말 것
- 위에 적은 곳 말고 고치지 않는다. 피해량·체력·싸움 시간 같은 게임 수치를 바꾸지 않는다.
- 흔들림이 사람·적의 실제 자리를 움직이게 하지 않는다(카메라만 흔든다).
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과`에 적고 멈춘다 (다른 환경이 먼저 그 줄을 바꿨을 수 있다).

## 다 됐는지 보는 법
- `node tools/runtests.js` 모두 통과 (새 시나리오 `feel` 포함).
- 화면: 적을 맞히면 살짝, 쓰러뜨리면 크게 흔들리며 잠깐 멈칫한다. 메인 화면 설정에서 '화면 흔들림: 끄기', '번쩍임: 끄기'를 고르면 흔들림·번쩍임이 없다 (데스크톱·휴대폰).

## 결과
- `game/game.js`: `FEEL` 3단계 표(small/medium/large)와 `feel()` 추가, `tickFx`에서 `trauma`(-1.6/s)·`hitStop` 감쇠 및 `G.shake = G.trauma²` 계산, `fHitMe`(medium)·`fDamage`(small/large)·`hitAnimal`(small/medium) 적용 및 `fDamage, feel, FEEL` 내보내기 추가.
- `game/render.js`: `amp = G.shake * G.shakeScale` 비례 카메라 흔들림 및 `G.flashOn !== false` 번쩍임 토글 반영.
- `game/ui.js`: 설정 기본값(`shake: 1, flash: 1`), `applySettings`·`onHurt` 연동, 설정 창 '화면 흔들림'·'번쩍임' 항목 추가, `hitStop > 0` 시 `updateWalkers`/`updateAnimals`/`updateFight`에 `gdt = 0` 전달.
- `game/test.js`: 기존 `fxstate`를 `trauma` 기준으로 수정하고 `feel` 시나리오 추가.
- 검증: `node tools/runtests.js` 전체 8시드 통과(640/640). (실화면 데스크톱·휴대폰 확인은 이 환경의 `localhost` 차단으로 생략)
