# 006 빌리는 일터와 마을 금고 (주민 쪽)
상태: 끝

## 왜
직업 성장의 첫 걸음: 일손으로 일하던 주민이 돈이 모이면 마을에서 **일터(밭·노점 자리·공방)를 빌려** 제 일을 한다. 설계는 `docs/CAREER.md` 2장.\n- 마을마다 밭 4 · 노점 자리 2 · 공방 2. 세는 철(30일)마다 밭 6 · 노점 8 · 공방 10닢, 마을 금고(`town.treasury`)로 들어간다.\n- 두 철 밀리면 돌려준다. 주인이 죽거나 마을을 떠나면 같은 일을 하는 배우자·자녀가 잇고, 없으면 돌려준다. 다른 일을 하게 되어도 돌려준다.\n- 빌린 사람은 품삯이 1.25배. 주민은 열흘에 한 번, 돈(세 세 철 몫)이 있고 야망이 클수록 빌린다.\n- 이번에는 **주민 쪽(엔진)만** 한다. 플레이어가 빌리는 메뉴와 지도 위 밭 그림, 빚은 다음 지시서(007~)에서.

## 할 일
아래 고칠 곳을 **차례대로** 그대로 바꾼다. `찾기`의 글은 파일에 정확히 한 번 있다(편집기의 찾기로 찾는다). 그 글을 `바꾸기`의 글로 바꾼다. 다른 곳은 건드리지 않는다.

### 1) `game/engine.js` — 새 함수들을 `ensureHouses` 바로 위에
찾기:
```js
  function ensureHouses(w, town) {
```
바꾸기:
```js
  /* 빌리는 일터 (docs/CAREER.md 2장): 마을마다 밭 4 · 노점 2 · 공방 2 자리를 마을이 빌려준다.
   *  자산은 집과 같은 w.assets에 둔다(owner·상속). lessor가 "town"이면 빌린 것(나중에 사람이면 세 놓기, 없으면 산 것).
   *  철(DPS일)마다 마을 금고(town.treasury)에 세를 내고, 두 철 밀리면 돌려준다. 빌린 사람은 품삯이 1.25배 */
  const LEASE_SLOTS = { plot: 4, stall: 2, workshop: 2 }, LEASE_RENT = { plot: 6, stall: 8, workshop: 10 }, LEASE_NAME = { plot: "밭", stall: "노점 자리", workshop: "공방" };
  /** 이 직업의 '내 일터' 종류: 직업 정의의 own, 없으면 일터 장소로 (밭 → plot, 시장 → stall, 그 밖 건물 → workshop) */
  const ownKind = (job) => { const J = JOBS[job] || {}; return J.own || (!J.workplace || J.workplace === "square" ? null : J.workplace === "fields" ? "plot" : J.workplace === "market" ? "stall" : "workshop"); };
  function ensureLeases(w, town) {
    w.assets = w.assets || {};
    for (const [kind, k] of Object.entries(LEASE_SLOTS)) for (let s = 1; s <= k; s++) { const id = `${kind}:${town}:${s}`; if (!w.assets[id]) w.assets[id] = { id, kind, town, slot: s, owner: null, lessor: "town", rent: LEASE_RENT[kind], due: null, behind: 0, since: null }; }
  }
  const leaseOf = (w, n) => Object.values(w.assets || {}).find((a) => a.lessor && a.owner === n.id) || null;
  const freeLease = (w, town, kind) => { ensureLeases(w, town); return Object.values(w.assets).find((a) => a.lessor && a.kind === kind && a.town === town && (a.owner === null || a.owner === undefined)) || null; };
  /** n이 일터 a를 빌린다: 첫 철 세를 먼저 금고에 낸다 */
  function takeLease(w, n, a) {
    if (!a || !a.lessor || (a.owner !== null && a.owner !== undefined) || (n.gold || 0) < a.rent || leaseOf(w, n)) return false;
    const t = w.towns[a.town]; n.gold -= a.rent; t.treasury = (t.treasury || 0) + a.rent;
    a.owner = n.id; a.since = w.day; a.due = w.day + DPS; a.behind = 0;
    const nm = LEASE_NAME[a.kind];
    w.record("lease", `${jo(n.name, "이/가")} ${t.name}에서 ${jo(nm, "을/를")} 빌려 제 일을 시작했다`, { actor: n.id, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, kind: a.kind, rent: a.rent } });
    return true;
  }
  function endLease(w, a, why) {
    const n = w.npcs[a.owner], t = w.towns[a.town];
    if (n) w.record("lease_end", `${why} ${n.name}${jo(n.name, "이/가").slice(n.name.length)} 빌린 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} ${t ? t.name : "마을"}에 돌려주었다`, { actor: n.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, why } });
    a.owner = null; a.since = null; a.due = null; a.behind = 0; delete a.pending;
  }
  /** 일터를 다른 주민에게 넘긴다(양도): 같은 종류 일을 하고 일터가 없는 사람 가운데 돈 많은 사람이 웃돈(세 세 철 몫)을 내고 받는다. 받을 사람이 없으면 false */
  function passLease(w, a, seller) {
    const fee = a.rent * 3;
    const buyer = w.residents(a.town, true).filter((m) => m.alive && m.controller !== "player" && isAdult(m) && m.id !== (seller && seller.id) && ownKind(m.job) === a.kind && !leaseOf(w, m) && (m.gold || 0) >= fee + a.rent).sort((x, y) => y.gold - x.gold)[0];
    if (!buyer) return false;
    buyer.gold -= fee; if (seller) seller.gold = (seller.gold || 0) + fee;
    a.owner = buyer.id; a.since = w.day; a.behind = 0; delete a.pending;
    w.record("lease_pass", `${jo(buyer.name, "이/가")} ${seller ? seller.name + "에게서 " : ""}${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} 금화 ${fee}닢에 넘겨받았다`, { actor: buyer.id, target: seller ? seller.id : null, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, fee } });
    return true;
  }
  /** 물려받은 사람이 그 일을 하지 않을 때: 열흘 안에 정한다. 그 일을 배우거나(정 · 마음이 깊을수록, 제 일에 아직 서툴수록), 넘기거나(웃돈을 받는다), 돌려준다.
   *  (일손을 두어 맡기는 길은 고용 지시서에서 더한다) */
  function decideInherited(w, a) {
    const h = w.npcs[a.owner], P = a.pending, J = JOBS[P.job]; delete a.pending;
    const main = (JOBS[h.job] && JOBS[h.job].teaches || [])[0], green = !main || skillLv(h, main) <= 1;
    if (J && !h.retired && w.rng.next() < (green ? 0.5 : 0.15) + h.traits.kindness * 0.3) {
      setJob(h, P.job); h.job_cooldown = 120;
      w.record("lease_learn", `${jo(h.name, "이/가")} ${w.npcs[P.from].name}의 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} 지키려 ${J.name} 일을 배우기 시작했다`, { actor: h.id, target: P.from, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, job: P.job } });
      return;
    }
    if (!passLease(w, a, h)) endLease(w, a, "물려받았지만 맡을 사람이 없어");
  }
  /** 날마다: 철마다 세 받기 · 밀리면 돌려주기 · 주인이 죽거나 떠나면 잇기(같은 일을 하는 식구 → 그 밖의 식구는 열흘 안에 배우기 · 넘기기 · 돌려주기) · 일을 바꾸면 넘기거나 돌려주기 · 주민이 빌릴지 고르기 */
  function leaseLife(w) {
    for (const a of Object.values(w.assets || {})) {
      if (!a.lessor || a.owner === null || a.owner === undefined) continue;
      const n = w.npcs[a.owner], t = w.towns[a.town];
      if (!n || !n.alive || n.town !== a.town) {
        const fam = n ? [n.spouse, ...(n.children || [])].map((i) => (i !== null && i !== undefined ? w.npcs[i] : null)).filter((m) => m && m.alive && m.town === a.town && isAdult(m) && m.controller !== "player" && !leaseOf(w, m)) : [];
        const same = fam.find((m) => ownKind(m.job) === a.kind), heir = same || fam[0];
        if (heir) {
          a.owner = heir.id; if (!same) a.pending = { from: n.id, job: n.job, by: w.day + 10 };
          w.record("lease_heir", `${jo(heir.name, "이/가")} ${n.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 물려받았다`, { actor: heir.id, target: n.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, same: !!same } });
        } else if (!passLease(w, a, null)) endLease(w, a, n && !n.alive ? "주인이 세상을 떠나" : "주인이 마을을 떠나");
        continue;
      }
      if (a.pending) { if (w.day >= a.pending.by) decideInherited(w, a); }
      else if (ownKind(n.job) !== a.kind) { if (!passLease(w, a, n)) endLease(w, a, "다른 일을 하게 되어"); continue; }
      if (w.day < a.due) continue;
      if ((n.gold || 0) >= a.rent) { n.gold -= a.rent; t.treasury = (t.treasury || 0) + a.rent; a.behind = 0; }
      else {
        a.behind += 1;
        if (a.behind >= 2) { endLease(w, a, "세가 두 철 밀려"); continue; }
        w.record("rent_behind", `${jo(n.name, "이/가")} ${LEASE_NAME[a.kind]} 세를 내지 못했다`, { actor: n.id, town: a.town, imp: 1, wr: 0.1, data: { asset: a.id } });
      }
      a.due += DPS;
    }
    if (w.day % 10 !== 3) return;   // 주민이 빌릴지: 열흘에 한 번
    for (const n of w.alive()) {
      if (n.controller === "player" || !isAdult(n) || n.at_war || n.trip || n.away || n.retired || n.job_cooldown > 0 || leaseOf(w, n)) continue;
      const kind = ownKind(n.job); if (!kind) continue;
      const a = freeLease(w, n.town, kind); if (!a || (n.gold || 0) < a.rent * 3) continue;   // 세 세 철 몫은 모아 두고
      const want = 0.05 + n.traits.ambition * 0.25 + (n.dream && n.dream.id === "wealth" ? 0.1 : 0);
      if (w.rng.next() < want) takeLease(w, n, a);
    }
  }
  function ensureHouses(w, town) {
```

### 2) `game/engine.js` — `beginDay`에서 날마다 부른다
찾기:
```js
    roadLife(w);
```
바꾸기:
```js
    roadLife(w);
    leaseLife(w);
```

### 3) `game/engine.js` — `rWork`: 빌린 일터가 있으면 품삯 1.25배
찾기:
```js
    if (knows(n, "letters")) earn *= 1.05;
```
바꾸기:
```js
    if (knows(n, "letters")) earn *= 1.05;
    { const L = leaseOf(w, n); if (L && L.kind === ownKind(n.job)) earn *= 1.25; }   // 제 일터에서 일하면 제 몫이 크다
```

### 4) `game/engine.js` — 세 놓기 체계가 섰다고 알린다
찾기:
```js
tax: () => false, debt: () => false, lease: () => false, rooms: () => false,
```
바꾸기:
```js
tax: () => false, debt: () => false, lease: () => true, rooms: () => false,
```

### 5) `game/engine.js` — 내보내기 (`root.Asteria = {` 줄 안)
찾기:
```js
prosperity, ROAD_NAME,
```
바꾸기:
```js
prosperity, ROAD_NAME, leaseLife, takeLease, endLease, passLease, leaseOf, freeLease, ensureLeases, ownKind, LEASE_SLOTS, LEASE_RENT,
```

### 6) `game/story.js` — 신문 칸: 일터 소식은 살림·장사
찾기:
```js
    if (["career", "treasure", "drought"].includes(kind)) return "살림·장사";
```
바꾸기:
```js
    if (["career", "treasure", "drought", "lease", "lease_end", "lease_heir", "lease_pass", "lease_learn", "rent_behind"].includes(kind)) return "살림·장사";
```

### 7) `game/test.js` — 기존 시험 '농법'을 운에 흔들리지 않게 (일터 세로 세계 흐름이 바뀌자 운에 따라 지는 일이 생겼다)
찾기:
```js
      const f0 = T.food; A._.rWork(f, W); const gain = T.food - f0;
      T.agri.ids = []; const f1 = T.food; A._.rWork(f, W); const base = T.food - f1; T.agri.ids = ["rotation"];
```
바꾸기:
```js
      W.rng.next = () => 0.5;   // 두 번의 일을 같은 운으로 견준다 (세계 흐름에 따라 흔들리지 않게)
      const f0 = T.food; A._.rWork(f, W); const gain = T.food - f0;
      T.agri.ids = []; const f1 = T.food; A._.rWork(f, W); const base = T.food - f1; T.agri.ids = ["rotation"]; W.rng.next = r0;
```

### 시험 더하기: `game/test.js`
`    { id: "fieldfight",` 줄 **바로 위**에 아래를 넣는다:
```js
    { id: "lease", name: "빌리는 일터: 세를 먼저 내고 빌리고, 철마다 금고에 세가 들고, 두 철 밀리면 돌려주며, 일을 바꾸거나 떠나면 끝나고, 주민도 스스로 빌린다", run(t) {
      const W = t.w, town = t.p().town, T = W.towns[town];
      A.ensureLeases(W, town);
      const n = W.residents(town, true).find((x) => x.controller !== "player" && A.isAdult(x) && x.town === town && A.ownKind(x.job) && !A.leaseOf(W, x) && A.freeLease(W, town, A.ownKind(x.job)));   // 세계를 400일 돌린 뒤라 이미 찬 자리도 있다
      if (!n) { t.check(true, "알맞은 주민이 없어 건너뜀"); return; }
      const kind = A.ownKind(n.job), a = A.freeLease(W, town, kind);
      t.check(!!a && a.rent === A.LEASE_RENT[kind], `${n.name}(${A.JOBS[n.job].name})의 일터 종류 ${kind}, 빈자리 있음`);
      n.gold = 100; const tr0 = T.treasury || 0;
      t.check(A.takeLease(W, n, a) && a.owner === n.id && n.gold === 100 - a.rent && T.treasury === tr0 + a.rent, "빌리면 첫 세가 금고로");
      t.check(!A.takeLease(W, n, A.freeLease(W, town, kind)), "한 사람은 일터 하나만");
      const due0 = a.due, g0 = n.gold; W.day = a.due; A.leaseLife(W);
      t.check(a.owner === n.id && a.behind === 0 && n.gold === g0 - a.rent && a.due === due0 + 30, "철이 바뀌면 세를 또 낸다");
      n.gold = 0; W.day = a.due; A.leaseLife(W);
      t.check(a.owner === n.id && a.behind === 1, "못 내면 한 철 밀림");
      W.day = a.due; A.leaseLife(W);
      t.check(a.owner === null && W.events.some((e) => e && e.kind === "lease_end" && e.data && e.data.asset === a.id), "두 철 밀리면 돌려준다");
      n.gold = 100; A.takeLease(W, n, a); const job0 = n.job; n.job = A.CONTENT.jobs.find((j) => A.ownKind(j.id) && A.ownKind(j.id) !== kind).id; A.leaseLife(W);
      t.check(a.owner !== n.id, "다른 일을 하게 되면 넘기거나 돌려준다"); n.job = job0; if (a.owner !== null) A.endLease(W, a, "시험");
      // 넘기기: 같은 일을 하는 돈 있는 이웃이 웃돈을 내고 받는다
      const buyer = W.residents(town, true).find((x) => x !== n && x.controller !== "player" && A.isAdult(x) && A.ownKind(x.job) === kind && !A.leaseOf(W, x));
      if (buyer) { n.gold = 100; A.takeLease(W, n, a); buyer.gold = 200; const gs = n.gold; t.check(A.passLease(W, a, n) && a.owner !== n.id && n.gold === gs + a.rent * 3, "넘기면 웃돈(세 세 철 몫)이 판 사람에게"); A.endLease(W, a, "시험"); }
      // 물려받은 식구가 그 일을 하지 않으면: 열흘 안에 배우거나 · 넘기거나 · 돌려준다
      const kid = W.residents(town, true).find((x) => x !== n && x.town === town && x.controller !== "player" && A.isAdult(x) && A.ownKind(x.job) !== kind && !A.leaseOf(W, x));
      if (kid) { n.gold = 100; A.takeLease(W, n, a); n.children = [...(n.children || []), kid.id]; const home = n.town; n.town = "__away"; A.leaseLife(W);   // 주인이 마을을 떠난 것으로 (결정이 끝날 때까지)
        const fam = [n.spouse, ...n.children], h = W.npcs[a.owner];
        t.check(h && fam.includes(h.id) && (A.ownKind(h.job) === kind ? !a.pending : !!a.pending), `식구가 물려받는다 (${h ? h.name : "-"}: ${a.pending ? "그 일을 안 해 열흘 안에 정함" : "같은 일이라 바로 이음"})`);
        if (a.pending) { W.day = a.pending.by; A.leaseLife(W);
          t.check(!a.pending && (a.owner === null || (a.owner === h.id && A.ownKind(h.job) === kind) || (a.owner !== h.id && a.owner !== n.id)), `열흘 뒤 정했다: ${a.owner === null ? "돌려줌" : a.owner === h.id ? "그 일을 배움" : "넘김"}`); }
        n.town = home;
        n.children = n.children.filter((c) => c !== kid.id); if (a.owner !== null) A.endLease(W, a, "시험"); }
      for (const x of W.alive()) if (A.isAdult(x) && x.controller !== "player") { x.gold = 300; x.job_cooldown = 0; }
      for (let k = 0; k < 20; k++) { W.day += 10 - ((W.day - 3) % 10 + 10) % 10 || 10; A.leaseLife(W); }
      const leased = Object.values(W.assets).filter((x) => x.lessor && x.owner !== null && x.owner !== undefined).length;
      t.check(leased > 0, `돈 있는 주민들이 스스로 빌렸다: ${leased}곳`);
    } },
```

## 하지 말 것
- 위에 적은 곳 말고 고치지 않는다. 다른 수치(품삯·물가·확률)를 바꾸지 않는다.
- 화면(ui.js·render.js)은 건드리지 않는다. 플레이어 메뉴는 다음 지시서다.
- `찾기` 글이 파일에 없거나 두 번 이상 나오면 고치지 말고 `## 결과`에 적고 멈춘다.

### 알고 있는 실패 (이 지시서 탓이 아니다, 007에서 고친다)
- 일터 세로 세계 흐름이 바뀌어 새 마을(f1~f5)이 다르게 서면서, 원래 있던 지도 버그가 드러난다: 시드 2 `f2: 건너는 자리 … 걸을 수 있다`, 시드 3 `f1: 여물통 · 닭장, 우리는 그 마을 땅`. 이 둘만 지면 고치지 말고 `## 결과`에 그렇게 적는다. 다른 시험이 지면 멈춘다. 이어서 `tasks/007-map-fix.md`를 한다.

## 다 됐는지 보는 법
- `node tools/runtests.js` 모두 통과 (새 시나리오 `lease` 포함).
- `## 결과`에 적을 것: 10년 돌려 본 결과가 있으면 빌린 일터 수·돌려준 수(선택).

## 결과
- `game/engine.js`: `LEASE_SLOTS`/`LEASE_RENT`/`LEASE_NAME`, `ownKind`, `ensureLeases`, `leaseOf`, `freeLease`, `takeLease`, `endLease`, `passLease`, `decideInherited`, `leaseLife` 추가, `beginDay`에서 호출, `rWork` 빌린 일터 품삯 1.25배, `SYSTEMS.lease: () => true`, `Asteria` 내보내기 추가.
- `game/story.js`: `lease`, `lease_end`, `lease_heir`, `lease_pass`, `lease_learn`, `rent_behind` 신문 칸 `"살림·장사"` 연결.
- `game/test.js`: 기존 농법 시험 난수 고정 및 `lease` 시나리오 추가.
- 검증: 007~009까지 순차 적용 후 `node tools/runtests.js` 전체 8시드 통과.
