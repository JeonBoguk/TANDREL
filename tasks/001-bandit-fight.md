# 001 산적 싸움 (지도 위 싸움 틀 다시 쓰기)
상태: 끝

## 왜
세계에 "산적 떼가 ○○ 근처 길목에 나타났다"는 소식(`bandits` 사건)이 도는데, 플레이어는 그 산적을 만날 일이 없다.
그 소식이 있는 동안 그 마을 근처를 오래 걸으면 **드물게** 산적과 마주치게 한다. 싸움은 국경 싸움·전선에서 쓰는 지도 위 싸움을 그대로 쓴다.

## 얼마나 자주인가 (가장 중요)
- **산적 소식이 없으면 절대 나오지 않는다.** 마을 밖에 나갔다고 나오는 것이 아니다. 기본 확률은 0이다.
- 산적 소식은 세계에 드물게 생긴다(`content.js`의 `bandits` 사건, 25일 넘게 간격을 두고 하루 1.2% 확률). 소식이 생기면 그 마을 근처에서 40일 동안만 위험하다.
- 그 40일 동안에도 마을 밖에서 **40칸 걸을 때마다 10%**(밤 20%)만 굴린다. 한 번 만나면 **7일 동안 다시 나오지 않는다.** 누가 산적을 몰아내면(`bandits_beaten`) 그 소식은 끝난다.
- 결과: 보통 플레이에서는 몇 주에 한 번 있을까 말까 한 일이다. 시험으로 이 빈도를 확인한다(아래).

## 할 일 (모두 `game/game.js`. 아래 코드를 그대로 넣으면 된다)

### 1) 산적 확인 함수 셋: `function startFight(w, kind) {` 바로 **위**에 넣는다
```js
  /* 산적: 그 마을 근처에 최근(40일) 산적 소식이 있고 아직 아무도 몰아내지 않았을 때만, 마을 밖을 오래 걸으면 드물게 덮친다 */
  const nearTown = (w) => Object.keys(TOWN_POS).filter((id) => w.towns[id] && !w.towns[id].fallen).sort((a, b) => dist(w.ppos.x, w.ppos.y, ...TOWN_POS[a]) - dist(w.ppos.x, w.ppos.y, ...TOWN_POS[b]))[0];
  function banditNews(w, town) {
    const news = w.events.filter((e) => e && e.kind === "bandits" && e.town === town && w.day - e.day <= 40).pop();
    return !!news && !w.events.some((e) => e && e.kind === "bandits_beaten" && e.town === town && e.day >= news.day);
  }
  function banditCheck(w, stepLen) {
    const p = w.player, e = ext(w);
    if (!p || fight || p.trip || p.at_war || !p.outside) return false;
    e.banditWalk = (e.banditWalk || 0) + stepLen;
    if (e.banditWalk < 40) return false;
    e.banditWalk = 0;
    if (w.day - (e.banditDay ?? -99) < 7) return false;
    const town = nearTown(w);
    if (!town || dist(w.ppos.x, w.ppos.y, ...TOWN_POS[town]) > 60 || !banditNews(w, town)) return false;
    if (w.rng.next() > (isNight(w) ? 0.2 : 0.1)) return false;
    e.banditDay = w.day;
    return startFight(w, "bandit").ok;
  }
  function startBandit(w) {
    const [ax, ay] = openGround(w, w.ppos.x, w.ppos.y - 3), foes = [];
    for (let i = 0; i < 3; i++) {
      let fx = ax + (i - 1) * 2.2, fy = ay - 3;
      for (let k = 0; k < 6 && !walkable(w, Math.floor(fx), Math.floor(fy)); k++) fy += 0.8;
      foes.push({ x: fx, y: fy, hp: 2, max: 2, kind: "arrow", cd: 1.5 + Math.random() * 1.5, dir: i % 2 ? 1 : -1, frozen: 0, rooted: 0, burn: 0, n: { ...soldierLook(w, null, i + 30, false), job: "mercenary" } });
    }
    fight = { kind: "bandit", arena: [w.ppos.x, w.ppos.y], foes, allies: [], shots: [], warns: [], fx: [], t: 0, dur: 120, hits: 0, maxHit: 5, spec: 0, fire: 0, wall: 0, slow: 0, root: 0, inv: 0,
      foeName: "산적", myEls: myMagic(w), done: null };
    ensureSpell(w);
    log(w, "길목에서 산적이 덮쳤다! F 공격, G 특기, X 속성 바꾸기. 멀리 달아나면 물러난다.", "warn");
    return { ok: true, text: "산적이 덮쳤다." };
  }
```
플레이어 자리를 옮기지 않는다(그 자리에서 싸운다). 아군은 없다.

### 2) `startFight` 안 첫 줄들
```js
    if (kind === "duel") return startDuel(w); // 마탑 학회 대련
```
바로 **아래**에 한 줄:
```js
    if (kind === "bandit") return startBandit(w);
```

### 3) 걸을 때 확인: `move(w, dx, dy, dt, running)` 끝부분
```js
    } else {
      p.outside = true;
```
의 `p.outside = true;` 바로 **아래**에 한 줄:
```js
      banditCheck(w, sp);
```
(`sp`는 이 함수 위쪽에서 이미 계산한 이번 걸음 길이다.)

### 4) 싸움 끝: `finishBattle(w, pl, id, scores, field)`
지금 모양은 `if (id === "skirmish") { ... } else { 전선 ... }`이다. 가운데에 `else if (id === "bandit") { ... }`를 넣어 전선 갈래로 가지 않게 한다:
```js
    } else if (id === "bandit") {
      const town = nearTown(w);
      if (win) {
        if (w.rng.next() < 0.3) give(w, "old_coin", 1, "산적에게서", "길목");
        w.record("bandits_beaten", `${jo(p.name, "이/가")} ${w.towns[town].name} 근처 길목에서 산적을 몰아냈다`, { actor: p.id, town, imp: 3, wr: 0.5 });
        text = "산적을 몰아냈다.";
      } else { const lost = Math.round(p.gold * 0.3); p.gold -= lost; text = `산적에게 금화 ${lost}닢을 빼앗겼다.`; }
    } else {
```
(뒤따르는 공통 줄이 이기면 금화·명성을, 지면 다침을 더한다. 그대로 둔다.)

### 5) 내보내기
파일 맨 아래 `Game` 내보내기 목록(`startFight, updateFight, fightAttack, ...`가 있는 줄)에 `banditCheck, banditNews`를 더한다.

## 하지 말 것
- 산적 소식이 없을 때 나오게 하지 않는다. "마을을 나서면", "날마다" 같은 조건을 쓰지 않는다.
- 국경 싸움·전선 싸움(`skirmish`, `frontline`)의 동작, `w.war.front`, 나라 전쟁을 바꾸지 않는다.
- 새 화면·새 창을 만들지 않는다. 싸움 화면(`ui.js renderFight`, `render.js fightLayer`)은 그대로 쓴다.
- 위 코드 말고 다른 곳을 고치지 않는다. 막히면 `## 결과`에 적고 멈춘다.

## 다 됐는지 보는 법
`game/test.js`에서 `{ id: "fieldfight",` 시나리오 **앞**에 아래 시나리오를 그대로 넣는다:
```js
    { id: "bandit", name: "산적: 소식이 없으면 안 나오고, 소식이 있으면 그 근처를 오래 걸을 때 드물게, 이기면 소식이 끝난다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town, [cx, cy] = G.TOWN_POS[town];
      W.events = W.events.filter((x) => !x || (x.kind !== "bandits" && x.kind !== "bandits_beaten"));
      const reset = () => { p.outside = true; p.trip = null; p.at_war = false; p.energy = 100; p.health = 10; W.ppos = { x: cx + 25.5, y: cy + 0.5 }; e.banditDay = -99; }; // 싸움마다 기력이 줄어 쓰러지면 마을로 옮겨지므로 매번 되돌린다
      reset();
      let n0 = 0; for (let i = 0; i < 500; i++) { reset(); if (G.banditCheck(W, 40)) { n0++; G.endFight(W, "fled"); G.updateFight(W, 3); } }
      t.check(n0 === 0, `소식이 없으면 500번 굴려도 0번 (${n0})`);
      W.record("bandits", "산적 떼가 근처 길목에 나타났다", { town, imp: 4 });
      let n1 = 0; for (let i = 0; i < 200; i++) { reset(); if (G.banditCheck(W, 40)) { n1++; G.endFight(W, "fled"); G.updateFight(W, 3); } }
      t.check(n1 > 5 && n1 < 60, `소식이 있으면 200번에 ${n1}번 (10~20%쯤)`);
      reset(); e.banditDay = W.day; let n2 = 0; for (let i = 0; i < 200; i++) if (G.banditCheck(W, 40)) n2++;
      t.check(n2 === 0, "한 번 만나면 7일 동안 안 나온다");
      let ok = false; for (let i = 0; i < 300 && !ok; i++) { reset(); ok = G.banditCheck(W, 40); }
      const F = G.fight; // (끝난 싸움은 2.5초 뒤에 치워지므로 위에서 G.updateFight(W, 3)으로 넘긴다)
      t.check(ok && F && F.kind === "bandit" && F.foes.length === 3 && F.allies.length === 0 && Math.hypot(W.ppos.x - (cx + 25.5), W.ppos.y - (cy + 0.5)) < 0.01, "산적 셋, 아군 없음, 그 자리에서");
      const g0 = p.gold, front = W.war.front; for (const f of F.foes) f.hp = 0; G.endFight(W, "won");
      t.check(p.gold > g0 && W.war.front === front && !G.banditNews(W, town), "이기면 금화, 전선은 그대로, 소식이 끝난다");
    } },
```
- `node tools/runtests.js` 모두 통과.
- 화면: 산적 소식이 있는 마을 밖을 걸으면 가끔 산적 셋이 화살을 쏘고, F로 공격·걸어서 피하기가 된다.

## 결과
- `game/game.js`: 최신 지시서(커밋 `12fe7a2`) 기준으로 `nearTown`, `banditNews`, `banditCheck`, `startBandit` 추가, `startFight`·`move`·`finishBattle`의 `bandit` 갈래 추가, `Game`에 `banditCheck`, `banditNews` 내보내기 반영.
- `game/test.js`: `fieldfight` 앞에 `bandit` 시나리오 추가(소식 없을 때 0회, 소식 있을 때 10~20% 빈도, 7일 쿨다운, 산적 3명/아군 0명/제자리 전투, 승리 시 금화 증가·전선 유지·소식 종료 확인).
- 검증: `node tools/runtests.js` 전체 8시드 통과. (웹 브라우저 실화면 확인은 별도 환경에서 권장)
