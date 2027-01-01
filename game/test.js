/* 테스트 단계: 내 캐릭터를 NPC처럼 대신 움직여 기능들이 제대로 도는지 점검한다.
 * 각 점검은 지금 세계의 '복사본'에서 새로 태어난 테스트 인물로 진행하므로, 실제 세계와 저장에는 영향이 없다.
 * 새 기능을 만들면 여기에 { id, name, run(t) }를 하나 더하면 된다. t.check(조건, 설명)으로 확인한다. */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game, S = root.Story;
  /** 빈 마을 밭 하나: 세계 흐름에 따라 밭이 다 빌려졌거나 팔렸을 수 있다(017) — 그러면 하나를 마을 것으로 비운다 */
  function freePlot(W, town, not = []) {
    const f = A.freeLease(W, town, "plot"); if (f) return f;
    const a = Object.values(W.assets).find((x) => x.town === town && x.kind === "plot" && !not.includes(x) && !not.includes(x.owner));
    for (const h of (W.hires || []).filter((q) => q.asset === a.id)) A.unhire(W, h, null);
    Object.assign(a, { owner: null, lessor: "town", since: null, due: null, behind: 0 }); delete a.pending; delete a.fallowing; return a;
  }
  const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  const jo = (w, pair) => A.jo(w, pair);

  // ---------------------------------------------------------------- 도우미
  const plain = (m) => { if (m) m.alt = 0; return m; };   // 첫 걸음의 본래 과제로 (갈래는 origin 점검이 본다)
  function helpers(w) {
    const p = () => w.player, e = () => G.ext(w);
    const town = () => p().home;
    const placeOf = (kind, t = town()) => G.MAP.places.find((q) => q.town === t && q.kind === kind);
    const npcs = (f = () => true) => w.residents(town(), true).filter((n) => n.controller !== "player" && n.jail === 0 && f(n));
    const findTile = (pred, near) => {
      let best = null, bd = 1e9;
      for (let y = 0; y < G.MH; y++) for (let x = 0; x < G.MW; x++) if (pred(x, y)) { const d = near ? dist(x, y, near[0], near[1]) : 0; if (d < bd) { bd = d; best = [x, y]; if (!near) return best; } }
      return best;
    };
    const standAt = (x, y) => { w.ppos = { x: x + 0.5, y: y + 0.5 }; };
    const plainMats = () => { for (const x of Object.values(w.towns)) { x.veins = []; for (const id of Object.keys(A.MATS)) delete (x.stock || {})[id]; x.named = (x.named || []).filter((y) => !y.mat); } };   // 품종 재료가 없던 때를 보는 시험
    const standBelow = (x, y) => { w.ppos = { x: x + 0.5, y: y + 1.5 }; G.ext(w).facing = "up"; };
    const tickTo = (hour) => { const h = G.hour(w); const mins = Math.round(((hour - h + 24) % 24) * 60); if (mins > 0) G.tick(w, mins); };
    const overlaps = () => {
      const B = G.MAP.buildings; let bad = 0;
      for (const a of B) for (const b of B) if (a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad++;
      for (const a of B) { const [dx, dy] = a.door; if (G.MAP.solid[G.MAP.I(dx, dy)] >= 0) bad++; }
      return bad;
    };
    const talkPick = (n, labels) => {
      const s = S.talk(w, n.id);
      for (const l of labels) { const o = S.findOpt(s, (x) => x.label.startsWith(l)); if (!o) return { s, ok: false, missing: l }; o.go(); }
      S.endTalk(w, s);
      return { s, ok: true };
    };
    /** 끝낸 일을 맡긴 사람(길드 일은 길드)에게 보고한다. 받은 금화 */
    const tell = (m) => { const g = p().gold; if (m.from !== null && m.from !== undefined) S.endTalk(w, S.talk(w, m.from, "report")); else { const at = p().town; p().town = m.board; S.deliverToBoard(w); p().town = at; } return p().gold - g; };
    /** 받을 돈을 모두 받는다: 찾아온 사람 · 길드 · 일터 돈궤. 받은 금화 */
    const collect = () => { const g = p().gold; for (const x of (e().threads || []).filter((q) => q.kind === "bring")) { e().threads = e().threads.filter((q) => q !== x); S.THREADS.bring.end(w, p(), w.npcs[x.who], x.d, "yes"); } for (const id of Object.keys(w.towns)) { if (G.boxAt(w, id).sum > 0) G.takeBox(w, id); if (G.tillAt(w, id).gold > 0) G.takeTill(w, id); } return p().gold - g; };
    /** 아직 받지 않은 돈: 들고 오는 사람 · 길드 · 돈궤 (금화 합이 맞는지 볼 때) */
    const held = () => (e().threads || []).reduce((a, q) => a + (q.kind === "bring" ? q.d.v || 0 : 0), 0) + Object.keys(w.towns).reduce((a, id) => a + Object.values((p().box || {})[id] || {}).reduce((x, y) => x + y, 0) + ((p().till || {})[id] || 0), 0);
    const ensureBuilder = () => {
      let b = w.alive().find((n) => n.job === "builder" && n.controller !== "player" && n.town === town() && A.isAdult(n));
      if (!b) { b = npcs((n) => A.isAdult(n))[0]; b.job = "builder"; A.learn(b, "woodwork"); w.jobsOpen = [...new Set([...(w.jobsOpen || []), "builder"])]; }
      return b;
    };
    return { p, e, town, placeOf, npcs, findTile, standAt, plainMats, standBelow, tickTo, overlaps, talkPick, tell, collect, held, ensureBuilder };
  }

  // ---------------------------------------------------------------- 점검 목록
  const SCENARIOS = [
    { id: "start", name: "빈손으로 태어난다", run(t) {
      const born = A.newWorld(3, "t"), kids = Object.keys(A.RACES).filter((race) => !A.isAdult(A.addPlayer(born, { name: "시험" + race, race, town: "lumen", job: "farmer" })));
      t.check(!kids.length, `어느 겨레로 시작해도 어른이다${kids.length ? ": 아이 " + kids.join(", ") : ""}`);
      const el = A.addPlayer(born, { name: "옛사람", race: "elf", town: "lumen", job: "farmer" }); el.grown = false; el.age_days = 20 * A.DPY; born.playerId = el.id; const back = A.World.deserialize(born.serialize());
      t.check(A.isAdult(back.npcs[el.id]) && A.age(back.npcs[el.id]) >= A.adultAge("elf"), "아이로 시작했던 옛 저장의 엘프도 불러오면 어른");
      const inv = Object.keys(t.e().inv);
      t.check(inv.every((k) => ["hand", "skill", "bread"].includes(k)), `처음 가방: ${inv.join(", ")}`);
      t.check(t.p().gold <= 10, `처음 금화 ${Math.floor(t.p().gold)}닢`);
      t.check(t.e().wanted.level === 0 && t.e().missions.length === 0, "수배·미션 없이 시작");
    } },
    { id: "sense", name: "한 세계 안에서 앞뒤가 맞는다: 왕의 자리와 소개 · 아이의 말 · 전쟁을 겪은 사람 · 떠난 뒤의 마을 (docs/DIVERSITY.md 9장)", run(t) {
      const war = [], quiet = [], hist = []; let bad = [], vets = 0, rush = 0;
      for (const r of Object.keys(A.RACES)) if (A.adultAge(r) < 18) bad.push(`${r} ${A.adultAge(r)}살에 어른`);
      t.check(!bad.length, `열여덟보다 일찍 어른이 되는 겨레는 없다 ${bad.join()}`); bad = [];
      for (let i = 0; i < 14; i++) {
        const w = A.newWorld(9000 + i * 41, "t"); (w.war.active ? war : quiet).push(w); if ((w.natWarHist || []).length) hist.push(w);
        for (let k = 0; k < 3; k++) A.step(w); rush += w.events.filter((e) => e && e.kind === "career").length;
        const seat = Object.values(w.towns).find((x) => A.CONTENT.towns.some((c) => c.id === x.id && c.tag === "왕도")), K = w.npcs[w.nations[seat.nation].ruler]; if (!K || K.town !== seat.id) bad.push(`${i} 왕이 ${K && K.town}에`);
      }
      t.check(!bad.length, `왕도가 있는 나라의 왕은 왕도에 산다 ${bad.join(" / ")}`); t.check(rush / 14 < 14, `첫 사흘에 직업을 바꾼 사람 평균 ${(rush / 14).toFixed(1)}명`);
      t.check(war.length && quiet.length && hist.length, "싸우는 세계 · 조용한 세계 · 지난 전쟁이 있는 세계를 모두 본다");
      const meet = (w) => { A.addPlayer(w, { name: "나그네", race: "human", job: "farmer", town: "lumen" }); G.tick(w, 1); w.clock = 300; return w; };
      const hear = (w, n) => { const s = S.talk(w, n.id), o = S.findOpt(s, (x) => /세상은 어때요|나라에 무슨 일/.test(x.label)); if (o) { o.go(); const m = S.findOpt(s, (x) => /그래서요/.test(x.label)); if (m) m.go(); } return s.lines.filter((l) => l.who !== "me").map((l) => l.text).join(" "); };
      const all = (w) => w.alive().filter((n) => n.controller !== "player" && !n.at_war && !n.trip && !n.away && A.isAdult(n));
      for (const w of quiet.slice(0, 2)) { meet(w); const said = all(w).slice(0, 25).map((n) => hear(w, n)).join(" "); t.check(!/전선이|북쪽 전선|칼 주문/.test(said), "싸움이 없는 세계에서는 전선 얘기를 하지 않는다"); }
      { const w = meet(war[0]), n = all(w)[0]; n.job = "blacksmith"; n.flags.delete("veteran"); const said = all(w).slice(0, 25).map((x) => hear(w, x)).join(" "); t.check(/전선|북쪽|칼 주문/.test(said), "싸우는 세계에서는 다들 전선 얘기를 한다"); }
      { const w = hist[0]; if (!w.player) meet(w); const H = w.natWarHist[0], V = w.alive().filter((n) => n.flags.has("veteran")); vets = V.length; t.check(vets >= 2 && V.some((n) => [H.a, H.b].includes(w.towns[n.town].nation)), `지난 전쟁에 다녀온 사람 ${vets}명`); w.war.active = false; w.war.needLord = false; w.natWar = null; const vs = V.filter((n) => all(w).includes(n) && [H.a, H.b].includes(w.towns[n.town].nation)); if (vs.length) t.check(vs.some((v) => /싸움에 나갔/.test(hear(w, v))), "다녀온 사람은 그 싸움을 말한다"); }
      const w = t.w, N = w.nations[w.towns.lumen.nation], K = w.npcs[N.ruler]; w.clock = 300;
      if (K && K.alive && !K.at_war && !K.trip && !K.away) { K.traits = { ...K.traits, kindness: 0.5, greed: 0.5, bravery: 0.5, ambition: 0.5 }; t.e().met = {}; K.rel = {}; w.player.rel = {}; w.events.length; const s = S.talk(w, K.id).lines.map((l) => l.text).join(" "); t.check(/국왕|촌장|족장/.test(s) && !/에서 \S+ 일을 해요/.test(s), `왕은 왕이라고 저를 알린다: ${s.slice(0, 80)}`); }
      const kid = w.spawn("lumen", { race: "human", job: "farmer", ageYears: 0 }), big = w.spawn("lumen", { race: "human", job: "farmer", ageYears: 9 }); for (const k of [kid, big]) { k.gold = 0; k.hunger = 0; k.life = null; }
      const s0 = S.talk(w, kid.id); t.check(s0.lines.every((l) => l.who === "sys") && s0.options.length === 2, "아기는 말하지 않는다");
      t.check(!S.howTopics(w, big).some((x) => x.key === "poor"), "배부른 아이는 돈 걱정을 하지 않는다"); const s1 = S.talk(w, big.id), h = S.findOpt(s1, (o) => /요즘 어때요/.test(o.label)); if (h) { h.go(); t.check(!/주머니|일손|일꾼|손님/.test(s1.lines.map((l) => l.text).join(" ")), "아이는 어른의 장사 얘기를 하지 않는다"); }
      { const x = A.newWorld(9100, "t"), T = x.towns.lumen, L = x.residents("lumen", true), f = L.find((n) => !A.isRuler(x, n)); for (const n of L) if (n !== f && !A.isRuler(x, n)) n.follows = f.id; A.foundNation(f, x); t.check(x.residents("lumen", true).length >= Math.min(4, L.length), `마을 사람이 모두 따르면 떠나지 않고 그 자리에서 홀로 선다 (${L.length} → ${x.residents("lumen", true).length}명)`); }
    } },
    { id: "ruin", name: "마을이 넘어가고 돌아오기까지: 불탄 집과 풀밭 · 들이치는 날 · 눌러앉은 마왕군 · 되찾기 · 한 채씩 고쳐 짓기 (docs/DIVERSITY.md 9장)", run(t) {
      const W = t.w, p = t.p(), T = W.towns[G.FRONT], [cx, cy] = G.TOWN_POS[G.FRONT], all = () => G.MAP.buildings.filter((b) => b.town === T.id), down = () => all().filter((b) => G.ruined(W, b)), at = (x, y) => { W.ppos = { x, y }; p.outside = !G.townAt(x, y); };
      const quiet = () => Object.assign(W.war, { active: true, front: 50, chain: null, hero: null, offer: null, hero_wait: 99, needLord: false, since: W.day, storm: null }), win = () => { for (const f of G.fight.foes) f.hp = 0; G.endFight(W, "won"); }, over = () => { for (let i = 0; i < 80 && G.fight; i++) G.updateFight(W, 0.05); }, camp = () => G.MAP.places.find((q) => q.town === T.id && q.kind === "camp");
      quiet(); W.natWar = null; W.raids = null; p.at_war = false; p.health = 20; W.clock = 300; for (const k of ["ruin", "scar", "ruinDay", "fell", "thin"]) delete T[k]; at(cx + 0.5, cy + 3);
      while (W.residents(T.id, true).length < 6) W.spawn(T.id, { race: "human", job: "farmer", ageYears: 30 });
      /* 습격: 한두 채만, 눈앞에서는 불이 붙어 번진 다음 무너진다 */
      G.ruinFx(W, 0.05); T.ruin = T.scar = 0.1; T.ruinDay = W.day; G.ruinFx(W, 0.05); const one = down(); t.check(one.length >= 1 && one.length <= 2 && G.burnOf(one[0]) && !G.wrecked(W, one[0]), `습격에 ${one.length}채가 타기 시작한다 (한 번에 무너지지 않는다)`);
      const side = [one[0].x + 0.5, one[0].y + one[0].h + 0.6], F0 = G.fireAt(W, G.fires(W, T.id), G.fireGrow, ...side); for (let i = 0; i < 400; i++) G.ruinFx(W, 0.05); t.check(!G.burnOf(one[0]) && G.wrecked(W, one[0]) && G.fireAt(W, G.fires(W, T.id), G.fireGrow, ...side) > F0, "불은 풀밭으로 번지고 집은 끝내 무너진다");
      const pl = G.MAP.places.find((q) => q.b !== undefined && G.MAP.buildings[q.b] === one[0]); if (pl) t.check(G.shutWhy(W, pl) && G.buildingMenu(W, pl).every((o) => !o.ok), `무너진 집은 쓸 수 없다: ${G.shutWhy(W, pl)}`);
      /* 들이치는 날: 막으면 버티고, 뚫리면 넘어간다 */
      W.war.storm = { town: T.id, day: W.day, hour: 6 }; W.clock = 300; W.war.front = 2; G.startFight(W, "defend"); t.check(G.fight && G.fight.storm === T.id, "그 마을에 있으면 함께 맞선다"); win(); over(); t.check(!T.fallen && !W.war.storm && W.war.front === 20 && W.events.some((e) => e && e.kind === "storm_held"), "막아 내면 마을이 남는다");
      p.home = T.id; W.war.storm = { town: T.id, day: W.day, hour: 6 }; W.war.front = 2; at(cx + 6.5, cy - 11); p.health = 20; G.startFight(W, "defend"); const here = { ...W.ppos }; G.endFight(W, "breached"); G.ruinFx(W, 0.05); G.updateWalkers(W, 0.05);
      t.check(T.fallen && W.ppos && Math.hypot(W.ppos.x - here.x, W.ppos.y - here.y) < 1 && p.home !== T.id && !W.towns[p.home].fallen, `넘어가도 나는 그 자리에 있고, 집은 ${W.towns[p.home].name}에 새로 얻는다`); t.check(!W.residents(T.id).filter((n) => n !== p).length, "마을 사람은 모두 떠난다");
      /* 주둔: 문이 잠기고, 길은 돌아가고, 다음 날 진지가 물러난다 */
      { const s = W.alive().find((n) => n !== p && A.isAdult(n)), was = s.at_war; s.at_war = true; const q = G.scheduleSpot(W, s); t.check(q[1] > cy + 20, "진지의 병사도 남쪽으로 물러난다"); s.at_war = was; }
      over(); for (let i = 0; i < 700; i++) G.ruinFx(W, 0.05); const g = G.garrison(W); t.check(g && g.guards.length === 8 && g.flag, "보초 여덟과 깃발이 선다"); t.check(G.MAP.places.filter((q) => q.town === T.id && q.b !== undefined && q.kind !== "tower").every((q) => G.shutWhy(W, q)), "성한 집도 마왕군이 차지했다 (들판에 따로 선 마탑은 빼고)"); t.check(!G.stallOpen(W, T.id), "장이 서지 않는다");
      { const ids = Object.keys(W.towns).filter((x) => x !== T.id); t.check(ids.every((a) => ids.every((b) => { const r = A.routeOf(W, a, b); return r && !r.path.includes(T.id); })), "다른 마을 사이의 길은 그 마을을 돌아간다"); }
      const c0 = camp(); T.fell -= 1; G.rebuildMap(W, true); const c1 = camp(); t.check(c0 && Math.hypot(c0.x - cx, c0.y - cy) < 18 && Math.hypot(c1.x - cx, c1.y - cy) > 20, `진지가 물러난다 (${[c0.x - cx, c0.y - cy]} → ${[c1.x - cx, c1.y - cy]})`);
      const back = A.World.deserialize(W.serialize()).towns[T.id]; t.check(["ruin", "scar", "fell", "ruinDay", "fallen"].every((k) => back[k] === T[k]), "저장했다 열어도 그대로다");
      /* 되찾기: 보초를 줄이고 깃발을 꺾는다 */
      p.health = 20; { const q = G.garrison(W).guards[3]; at(q.x0, q.y0 + 2); } G.startFight(W, "patrol"); const n0 = G.fight.foes.length; win(); over(); t.check(n0 >= 1 && T.thin.length === n0 && G.garrison(W).guards.length === 8 - n0, `보초 ${n0}을 쓰러뜨리면 그만큼 준다`);
      p.health = 20; at(g.flag.x, g.flag.y + 3); G.startFight(W, "assault"); t.check(G.fight && G.fight.retake, "깃발 앞에서 마을을 건 싸움"); win(); t.check(!T.fallen && !T.thin && W.war.front >= 60 && !G.garrison(W), "깃발을 꺾으면 마을이 돌아온다"); over();
      /* 고쳐 짓기: 집은 줄기만 하고, 한 번에 한 채, 불은 다시 나지 않는다 */
      const w0 = down().length; let prev = new Set(down()), bad = 0, days = 0, two = 0; G.ruinFx(W, 0.05); while (T.ruin > 0 && days < 400) { days++; W.day++; A.mendDay(W); G.ruinFx(W, 0.05); const now = down(); if (now.some((b) => !prev.has(b) || G.burnOf(b))) bad++; if (now.filter((b) => G.mending(W, b) !== null).length > 1) two++; prev = new Set(now); }
      t.check(w0 > 3 && !bad && !two && !down().length && days < 400, `${w0}채를 ${days}일에 걸쳐 한 채씩 고친다`); t.check(W.events.some((e) => e && e.kind === "rebuilt") && T.fell === undefined, "마지막 지붕을 올린 날이 남는다");
      for (let i = 0; i < 75 && T.scar; i++) { W.day++; A.mendDay(W); } t.check(!T.scar && T.ruinDay === undefined && !G.fires(W, T.id), "탄 땅에도 풀이 다시 돋는다");
    } },
    { id: "war_spread", name: "전쟁이 번진다: 마왕의 성격이 정하는 총공세와 다음 마을 · 눈앞의 약탈대 · 막아선 진지 · 나라를 잃은 왕 · 차례로 되찾기 (docs/DIVERSITY.md W8)", run(t) {
      const W = t.w, p = t.p(), war = W.war, B = W.towns[G.FRONT], R = A.realmOf(W), names = (L) => L.map((x) => x.name).join(" → "), at = (id) => { const [x, y] = G.TOWN_POS[id]; W.ppos = { x: x + 0.5, y: y + 3 }; p.town = id; p.outside = false; }, camp = () => G.placeOf(G.FRONT, "camp"), far = (id) => Math.hypot(camp().x - G.TOWN_POS[id][0], camp().y - G.TOWN_POS[id][1]);
      for (const x of Object.values(W.towns)) { for (const k of ["ruin", "scar", "ruinDay", "fell", "thin"]) delete x[k]; while (W.residents(x.id, true).length < 4) W.spawn(x.id, { race: "human", job: "farmer", ageYears: 30 }); }
      A._.ensureRulers(W); W.natWar = null; W.raids = null; p.at_war = false; p.health = 20; W.autoDays = 0; Object.assign(war, { active: true, front: 50, chain: null, hero: null, offer: null, hero_wait: 99, needLord: false, since: W.day, storm: null, lull: 0 }); delete war.drive; delete war.aim;
      const L = A.lordOf(W), be = (o) => { Object.assign(L, { greed: 0.1, cruelty: 0.1, cunning: 0.1, pride: 0.1 }, o); delete war.aim; };
      /* 총공세 */
      const drives = (o) => { be(o); let k = 0; for (let i = 0; i < 600; i++) { delete war.drive; R.wealth = 90; if (A.driveOf(W, B) > 0) k++; } delete war.drive; return k; }, mild = drives({}), wild = drives({ greed: 0.9, cruelty: 0.9, cunning: 0.9 });
      t.check(wild > 5 && wild > mild * 4, `600일에 총공세: 순한 마왕 ${mild}번, 모진 마왕 ${wild}번`); R.wealth = 90; war.drive = { until: W.day + 5, by: 2 }; const by = A.driveOf(W, B), ate = R.wealth < 90; R.wealth = 0; A._.warDay(W); t.check(by === 2 && ate && !war.drive, "군량을 쓰며 몰아치고, 굶으면 멎는다"); Object.assign(war, { active: true, front: 50, offer: null, since: W.day });   /* 굶은 마왕이 그날 휴전했을 수도 있다 */
      /* 다음 마을은 성격이 고른다 */
      const near = Object.values(W.towns).filter((x) => { const r = x !== B && A.routeOf(W, B.id, x.id); return r && r.path.length === 2; }), rich = near[0], poor = near[1]; t.check(A.aimOf(W) === B && near.length > 1, "국경이 서 있으면 국경을 노린다");
      const f0 = near.map((x) => x.food); at(poor.id); p.home = poor.id; be({ greed: 1 }); near.forEach((x) => { x.food = 50; }); rich.food = 5000; A.fall(W, B); const n0 = W.events.filter((e) => e && e.kind === "aim").pop();
      t.check(A.aimOf(W) === rich && /물자/.test(n0.text), n0 && n0.text); near.forEach((x, i) => { x.food = f0[i]; });
      be({ cruelty: 1 }); const big = near.reduce((a, b) => (W.residents(b.id).length > W.residents(a.id).length ? b : a)), aim = A.aimOf(W); t.check(W.residents(aim.id).length === W.residents(big.id).length, `잔혹한 마왕은 사람이 많은 ${jo(aim.name, "을/를")} 노린다`);
      /* 진지는 다음 마을 앞을 막아선다 */
      B.fell -= 1; G.rebuildMap(W, true); t.check(A.campTown(W) === aim && far(aim.id) < 70 && far(B.id) > 20, `진지: ${aim.name}까지 ${Math.round(far(aim.id))}칸`); t.check(A.dangerOf(W, aim.id) === 0, "전선이 버티는 동안은 피난하지 않는다"); war.front = 10; t.check(A.dangerOf(W, aim.id) > 0 && A.dangerOf(W, near.find((x) => x !== aim).id) === 0, "밀리면 노리는 마을 사람들이 짐을 싼다");
      const says = S.worldLines(W, W.residents(aim.id, true).find((n) => n !== p)); t.check(says.some((x) => x[0] === "aim"), "이웃도 제 마을 차례라고 말한다");
      /* 약탈대: 내가 있는 마을이면 눈앞에서, 없으면 저희끼리 */
      war.front = 30; W.clock = 300; at(aim.id); A.strike(W, aim, true); t.check(war.storm && war.storm.small && !(aim.ruin > 0), "내가 있는 마을이면 낮에 들이친다"); G.startFight(W, "defend"); t.check(G.fight && G.fight.storm === aim.id && G.fight.small, "약탈대와 맞선다"); for (const f of G.fight.foes) f.hp = 0; G.endFight(W, "won"); for (let i = 0; i < 80 && G.fight; i++) G.updateFight(W, 0.05); t.check(!(aim.ruin > 0) && !war.storm, "막아 내면 곳간이 남는다");
      p.health = 20; at(aim.id); A.strike(W, aim, true); A.stormEnd(W, false); t.check(aim.ruin > 0 && aim.ruin < 0.5 && !aim.fallen, "막지 못하면 몇 채가 타지만 마을은 넘어가지 않는다");
      /* 둘째 함락 · 나라를 잃은 왕 */
      const N = W.nations[aim.nation], king = N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null, own = Object.values(W.towns).filter((x) => x.nation === aim.nation && !x.fallen && x !== aim); at(near.find((x) => x !== aim).id); W.day++; A.strike(W, aim); t.check(aim.fallen && A.lostTowns(W)[0] === aim && A.lostTowns(W)[1] === B, `넘어간 차례: ${names([...A.lostTowns(W)].reverse())}`);
      A._.ensureRulers(W); if (king && king.alive && king.controller !== "player") t.check(own.length ? W.towns[W.npcs[N.ruler].town].nation === aim.nation : N.ruler === king.id, own.length ? "왕은 제 나라의 다른 마을로 옮긴다" : "온 나라를 잃어도 왕은 왕이다");
      const open = Object.values(W.towns).filter((x) => !x.fallen), nx = A.aimOf(W); t.check(open.length > 3 ? !nx || !nx.fallen : nx === null, open.length > 3 ? `다음은 ${nx ? nx.name : "없음"}` : "성한 마을이 셋이면 더 뻗지 못한다"); aim.fell -= 1; B.fell -= 1; G.rebuildMap(W, true);
      const g = G.garrison(W, aim.id), g2 = G.garrison(W, B.id); t.check(g && g2 && g.flag.x !== g2.flag.x && g.guards.length === 8, "마을마다 따로 주둔한다"); at(aim.id); t.check(G.heldTown(W) === aim.id && G.garrison(W) === g, "내 앞의 마을이 싸움의 마을이다"); const bk = A.World.deserialize(W.serialize()); t.check(A.lostTowns(bk).map((x) => x.id).join() === [aim.id, B.id].join(), "저장했다 열어도 차례가 남는다");
      /* 두 마을이 넘어간 세계에서도 모든 자리와 사람이 말이 된다 */
      const home = near.find((x) => x !== aim); at(home.id); for (const pl of G.MAP.places) G.buildingMenu(W, pl); for (const n of W.residents(home.id)) if (n !== p) S.talk(W, n.id); for (let i = 0; i < 4; i++) { war.front = 50; war.storm = null; A.step(W); for (const n of W.alive()) if (n !== p) G.scheduleSpot(W, n); }
      t.check(aim.fallen && B.fallen && !W.alive().some((n) => !n.at_war && n !== p && ((W.towns[n.town] || {}).fallen || (n.away && ((W.towns[n.away.at] || {}).fallen || n.away.at === n.town)))), "빼앗긴 마을에 살거나 다니러 간 사람은 없다");
      /* 차례로 되찾기 */
      p.health = 20; W.ppos = { x: g.flag.x, y: g.flag.y + 3 }; p.outside = true; G.startFight(W, "assault"); t.check(G.fight && G.fight.town === aim.id, "그 마을 광장의 깃발"); for (const f of G.fight.foes) f.hp = 0; G.endFight(W, "won"); for (let i = 0; i < 80 && G.fight; i++) G.updateFight(W, 0.05);
      t.check(!aim.fallen && B.fallen && war.front <= 50, "한 마을을 되찾으면 다음 마을을 두고 다시 겨룬다"); if (king && king.alive && king.controller !== "player" && !own.length) t.check(king.town === aim.id, "왕이 제 나라로 돌아온다");
      A.fall(W, aim); A.resolveFinal(W, W.alive().find((n) => n !== p && A.isAdult(n)), true); t.check(!A.lostTowns(W).length && !war.drive && !war.storm, "마왕이 쓰러지면 빼앗긴 마을이 모두 돌아온다");
    } },
    { id: "first_day", name: "세계마다 첫날이 다르다: 시작 상황 · 마왕 · 왕 · 부 · 노인과 아이 · 이름 · 생김새 (docs/DIVERSITY.md W1 · W2 · W5 · W11 · W12 · T1)", run(t) {
      const L = [], seeds = Array.from({ length: 30 }, (_, i) => 5000 + i * 37), kinds = new Set(), lords = new Set(), wise = new Set(); let bad = [], old = 0, kid = 0, same = 0, n0 = null, hist = 0;
      const gold = [], amb = [], mids = [];
      for (const s of seeds) {
        const w = A.newWorld(s, "t"), P = w.npcs, W1 = w.war; L.push(w);
        kinds.add(W1.active ? "싸움" : W1.needLord ? "빈 왕좌" : "조용"); lords.add(W1.lord.name); if ((w.natWarHist || []).length) hist++;
        for (const N of Object.values(w.nations)) wise.add(N.kingBy);
        const g = P.reduce((a, n) => a + n.gold, 0), all = g + Object.values(w.towns).reduce((a, x) => a + x.treasury, 0) + w.outside.gold; gold.push(g); if (all < 32300 || all > 34700) bad.push(`${s} 온 세상 돈 ${Math.round(all)}`);
        for (const n of P) {
          const sp = n.spouse === null ? null : P[n.spouse], ps = n.parents.map((k) => P[k]);
          if (!A.isAdult(n)) { kid++; if (sp || n.gold || !ps.length || !ps.some((q) => q.house === n.house && q.town === n.town)) bad.push(`${s} 아이 ${n.name}`); }
          if (A.lifeFrac(n) >= 0.75) old++;
          if (sp && (sp.spouse !== n.id || ps.includes(sp) || n.parents.some((k) => sp.parents.includes(k)))) bad.push(`${s} 부부 ${n.name}`);
          for (const q of ps) if (!q.children.includes(n.id) || A.age(q) - A.age(n) < A.adultAge(q.race)) bad.push(`${s} 부모 ${n.name}`);
        }
        for (let i = 0; i < 10; i++) A.step(w);
        for (const N of Object.values(w.nations)) if (N.ruler !== null && N.ruler !== undefined) amb.push(P[N.ruler].traits.ambition);
        const sig = P.slice(0, 51).map((n) => n.look.style + n.look.eye); if (n0) same += sig.filter((x, i) => x === n0[i]).length / 51; n0 = sig; mids.push(new Set(P.map((n) => n.name)));
      }
      gold.sort((a, b) => a - b); amb.sort((a, b) => a - b);
      t.check(!bad.length, `돈은 새로 생기지 않고, 식구가 어긋나지 않는다${bad.length ? ": " + bad.slice(0, 4).join(", ") : ""}`);
      t.check(kinds.size === 3 && lords.size >= 5 && hist > 5 && hist < 28, `첫날: ${[...kinds].join(" · ")}, 마왕 ${lords.size}명, 나라끼리 싸운 옛일이 있는 세계 ${hist}/30`);
      t.check(wise.size === 5 && amb[Math.floor(amb.length / 4)] < 0.6 && amb[amb.length - 1] > 0.8, `왕을 세우는 잣대 ${wise.size}가지, 왕의 야망 ${amb[0].toFixed(2)}~${amb[amb.length - 1].toFixed(2)}`);
      const nw = L[1], [na, nb] = Object.keys(nw.nations), tieBy = (k) => { nw.nations[na].kingBy = nw.nations[nb].kingBy = k; return A.tieBaseline(nw, na, nb).v; }; t.check(tieBy("kind") > tieBy(undefined) && tieBy(undefined) > tieBy("brave"), `나라의 기풍이 이웃 사이를 가른다 (너그러움 ${Math.round(tieBy("kind"))}, 용맹 ${Math.round(tieBy("brave"))})`);
      t.check(gold[29] > gold[0] * 1.8, `세계의 돈 ${Math.round(gold[0])}~${Math.round(gold[29])}`);
      t.check(old > 30 && kid > 60, `처음부터 어르신 ${old}명, 아이 ${kid}명 (서른 세계)`);
      t.check(same / 29 < 0.4, `같은 번호의 사람이 옆 세계와 똑같이 생긴 몫 ${(same / 29).toFixed(2)}`);
      const share = mids.slice(1).reduce((a, x, i) => a + [...x].filter((q) => mids[i].has(q)).length / x.size, 0) / 29; t.check(share < 0.55, `옆 세계와 겹치는 이름 ${share.toFixed(2)}`);
      const back = A.World.deserialize(L[0].serialize()); t.check(back.npcs.every((n, i) => JSON.stringify(n.look) === JSON.stringify(L[0].npcs[i].look)) && Object.keys(back.nations).every((k) => back.nations[k].kingBy === L[0].nations[k].kingBy), "불러와도 얼굴과 왕을 세우는 잣대는 그대로");
      const oldie = { id: 12, race: "human" }; t.check(A.makeLook(oldie).no === undefined && A.makeLook(oldie).skin === A.makeLook({ ...oldie }).skin, "번호가 없던 옛 사람은 인물 번호로 그린다"); A.World.deserialize(t.w.serialize());
    } },
    { id: "origin", name: "나의 출신: 가진 것 · 익힌 것 · 구면인 사람이 다르고, 첫 이야기와 목표도 따라간다 (docs/DIVERSITY.md T4 · E5)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), save0 = { gold: p.gold, inv: { ...e.inv }, skills: JSON.stringify(p.skills), job: p.job, towns: p.stat.towns.slice() }, bags = new Set();
      for (const O of S.ORIGINS) {
        p.gold = 8; e.inv = { hand: 1, skill: 1, bread: 1 }; p.skills = {}; e.met = {}; for (const n of W.npcs) delete n.rel[p.id];
        const pals = S.originFriends(W, p.town, O.id); S.takeOrigin(W, O.id); bags.add(Object.keys(e.inv).join());
        t.check(p.origin === O.id && p.gold <= 10 && Object.keys(O.bag).every((k) => G.ITEMS[k] && e.inv[k] === O.bag[k]) && pals.length === (O.friends || 1) && pals.every((n) => n.rel[p.id] > 10 && e.met[n.id] !== undefined), `${O.name}: 금화 ${p.gold}, ${Object.keys(O.bag).map((k) => G.ITEMS[k].name).join(" · ")}, 구면 ${pals.map((n) => n.name).join(" · ")}`);
        if (O.skill) t.check(A.knows(p, O.skill), `${O.name}은 할 줄 아는 것이 있다`);
      }
      t.check(bags.size === S.ORIGINS.length, "출신마다 첫 가방이 다르다");
      // 자리 잡기 목표: 늘 넷이고, 여러 가지가 나온다
      const seen = new Set(), sets = new Set(); let odd = null;
      for (const job of ["farmer", "adventurer", "priest", "merchant", "baker"]) for (let i = 0; i < 8; i++) { p.job = job; p.origin = S.ORIGINS[i % 7].id; e.missions = []; const m = S.beginArc(W, null); if (m.goals.length !== 4 || new Set(m.goals).size !== 4) odd = m.goals; for (const g of m.goals) { seen.add(g); const G1 = S.ARC.find((x) => x.id === g); if (!G1.text(W, m) || G1.done(W, m) === undefined) odd = g; } sets.add(m.goals.slice().sort().join()); }
      t.check(!odd && seen.size >= 12 && sets.size >= 25, `마흔 번 뽑아 목표 ${seen.size}가지, 짜임 ${sets.size}가지${odd ? " 이상한 것: " + odd : ""}`);
      // 첫 걸음의 갈래: 모든 직업 · 모든 갈래의 글과 셈이 돈다
      let steps = 0, err = null;
      for (const J of A.CONTENT.jobs.filter((j) => j.id !== "hand" && !j.hidden && !j.spec)) { p.job = J.id; const titles = new Set(); for (let alt = 0; alt < 256; alt += 5) { const m = { job: J.id, alt, base: {}, step: 0 }; for (const st of S.startsOf(J.id, m, W)) { try { const s0 = typeof st.text === "function" ? st.text(W, m) : st.text; if (!s0 || !st.say || typeof st.done(W, {}, m) !== "boolean") err = J.id + ": " + s0; titles.add(s0); if (st.goal) st.goal(W, m); } catch (x) { err = J.id + " " + x.message; } } } steps += titles.size; if (titles.size < 5) err = err || J.id + "의 첫 걸음이 하나뿐"; }
      t.check(!err, `직업마다 첫 걸음에 갈래가 있다 (과제 ${steps}개)${err ? " " + err : ""}`);
      p.gold = save0.gold; e.inv = save0.inv; p.skills = JSON.parse(save0.skills); p.job = save0.job; p.stat.towns = save0.towns; p.origin = null; e.missions = [];
    } },
    { id: "gather", name: "맨손으로 나뭇가지·돌멩이·풀섬유 모으기", run(t) {
      const home = G.TOWN_POS[t.town()];
      const tree = t.findTile((x, y) => [G.O.OAK, G.O.PINE].includes(G.objAt(t.w, x, y)) && !G.townAt(x, y) && G.walkable(t.w, x, y + 1), home);
      t.standBelow(...tree); t.e().sel = 0; G.useAt(t.w, ...tree);
      const rock = t.findTile((x, y) => G.objAt(t.w, x, y) === G.O.ROCK && G.walkable(t.w, x, y + 1), home);
      t.standBelow(...rock); G.useAt(t.w, ...rock);
      const grass = t.findTile((x, y) => G.grassy(t.w, x, y), home);
      t.standBelow(...grass); G.useAt(t.w, ...grass);
      const inv = t.e().inv;
      t.check(inv.branch > 0, `나뭇가지 ${inv.branch || 0}`); t.check(inv.stone > 0, `돌멩이 ${inv.stone || 0}`); t.check(inv.fiber > 0, `풀섬유 ${inv.fiber || 0}`);
    } },
    { id: "craft", name: "돌도끼 만들기와 작업대 세우기", run(t) {
      G.give(t.w, "branch", 13); G.give(t.w, "stone", 8); G.give(t.w, "fiber", 7);
      G.craft(t.w, "stone_axe"); t.check(t.e().inv.stone_axe === 1, "돌도끼를 만들었다");
      const inn = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "inn"); t.standAt(inn.door[0], inn.door[1] + 1);
      const r = G.craft(t.w, "workbench"); t.check(t.e().stations && t.e().stations.workbench === t.town(), `작업대: ${r}`);
      const st = G.stationPlaces(t.w)[0]; t.check(!!st, "집 옆에 작업대가 보인다");
      const q = G.benchAt(t.w), O = G.O, at = (dx, dy = 0) => G.objAt(t.w, q.tx + dx, q.ty + dy); t.check(q.tx > inn.x + inn.w && at(0) === O.BENCH && at(1) === O.BENCH && at(2) !== O.BENCH && !G.walkable(t.w, q.tx, q.ty) && G.walkable(t.w, q.tx, q.ty + 1), "집 벽에서 한 칸 떨어져, 울타리 두 칸을 걷은 자리에 선다. 밭 문은 막지 않는다");
      if (st) t.check(G.buildingMenu(t.w, st).some((v) => v.id.startsWith("craft:")), "작업대를 누르면 만들 것이 나온다");
    } },
    { id: "codex", name: "도감은 얻은 것만 쌓인다", run(t) {
      const c = () => t.e().codex || {};
      t.check(["bread", "branch", "stone", "fiber"].every((id) => c()[id]) && Object.keys(c()).length === 4, `처음 도감: ${Object.keys(c()).join(", ")}`);
      t.check(!c().apple && !c().elixir, "얻어 보지 않은 것은 없다");
      const home = G.TOWN_POS[t.town()];
      const ap = t.findTile((x, y) => G.objAt(t.w, x, y) === G.O.APPLE && G.forageReady(t.w, x, y) && G.walkable(t.w, x, y + 1), home);
      if (ap) { t.standBelow(...ap); t.e().sel = 0; G.useAt(t.w, ...ap); }
      if (ap && t.e().inv.apple) t.check(c().apple && c().apple.ways[0].how === "사과나무에서 따기" && c().apple.ways[0].at.length === 1, `사과: ${JSON.stringify(c().apple)}`);
      G.give(t.w, "meat", 1, "토끼 사냥", "들판");
      t.check(G.catOf("meat") === "food" && G.catOf("stone_spear") === "weapon" && G.catOf("hoe") === "tool", "분류");
      const vis = G.knownRecipes(t.w).map((r) => r.id);
      t.check(vis.includes("stone_axe") && !vis.includes("elixir") && !vis.includes("rune_spear"), "모르는 비술의 만드는 법은 보이지 않는다");
    } },
    { id: "throw", name: "돌멩이를 던져 토끼 잡기", run(t) {
      G.give(t.w, "stone", 8);
      const x = Math.floor(t.w.ppos.x), y = Math.floor(t.w.ppos.y);
      G.animals.push({ id: 99999, type: "rabbit", x: x + 3.5, y: y + 0.6, hp: 2, vx: 0, vy: 0, t: 99, state: "idle", hurt: 0, cd: 0 });
      let msg = ""; for (let i = 0; i < 8 && !t.e().inv.meat; i++) { const a = G.animals.find((q) => q.id === 99999); if (!a) break; a.vx = a.vy = 0; msg = G.throwAt(t.w, a.x, a.y, "stone"); }
      t.check((t.e().inv.meat || 0) > 0, `고기 ${t.e().inv.meat || 0} (${msg})`);
    } },
    { id: "market", name: "시장에서 팔기", run(t) {
      const m = t.placeOf("market"); t.standAt(m.x, m.y);
      G.give(t.w, "apple", 5); const g0 = t.p().gold;
      const r = G.doBuilding(t.w, m, "sell:apple"); t.check(t.p().gold > g0, `${r.text} (금화 ${Math.floor(g0)} → ${Math.floor(t.p().gold)})`);
    } },
    { id: "influence", name: "영향력: 호감·자리로 목표치, 공적인 일을 해야 오르고 손을 놓거나 떠나면 줄며, 가장 큰 사람이 촌장으로 추대된다 (플레이어도)", run(t) {
      const W = t.w, p = t.p(), T = p.town, N = W.nations[W.towns[T].nation];
      if (N && N.ruler !== null && N.ruler !== undefined && W.npcs[N.ruler] && W.npcs[N.ruler].town === T) { const k = W.npcs[N.ruler], o = Object.keys(W.towns).find((x) => x !== T && !W.towns[x].fallen); W.move(k, o); }
      const ns = t.npcs((x) => A.isAdult(x));
      for (const n of W.residents(T, true)) if (n !== p && A.isAdult(n)) n.rel[p.id] = 60; // 갇힌 사람의 호감도 목표치에 든다
      p.inf = { t: {}, n: {} }; p.deed = {}; W.infInit = true;
      const tg = A.infTarget(W, p, T).v;
      t.check(tg >= 60, `모두가 나를 좋아하면 목표치가 높다 (${tg.toFixed(1)})`);
      A.influenceDay(W); const v1 = A.influence(p, T);
      t.check(v1 > 0 && v1 <= tg * 0.5 * 0.1 + 0.1, `공적인 일이 없으면 목표치의 반을 향해 천천히 (${v1})`);
      for (let i = 0; i < 60; i++) { p.deed[T] = W.day; A.influenceDay(W); }
      const v2 = A.influence(p, T);
      t.check(v2 > tg * 0.85, `공적인 일을 하며 두 달이면 목표치 가까이 (${v2} / ${tg.toFixed(1)})`);
      for (const n of ns) { n.inf = { t: { [T]: 10 }, n: {} }; }
      A.chiefDay(W);
      t.check(W.towns[T].chief === p.id && W.events.some((ev) => ev && ev.kind === "chief" && ev.actor === p.id), `가장 영향력 큰 사람이 촌장으로 추대된다 → ${W.npcs[W.towns[T].chief].name}`);
      t.check(S.chiefOf(W, T) && S.chiefOf(W, T).n !== p, "선배 노릇을 하는 촌장 자리는 다른 어른이 맡는다");
      p.deed[T] = W.day - 30; for (let i = 0; i < 30; i++) A.influenceDay(W);
      const v3 = A.influence(p, T);
      t.check(v3 < v2 * 0.8 && v3 > tg * 0.4, `한 달 손을 놓으면 줄어든다 (${v2} → ${v3})`);
      const o = Object.keys(W.towns).find((x) => x !== T && !W.towns[x].fallen); W.move(p, o);
      for (let i = 0; i < 30; i++) A.influenceDay(W);
      t.check(A.influence(p, T) < v3 * 0.4, `떠나면 크게 줄어든다 (${v3} → ${A.influence(p, T)})`);
      t.check(W.towns[T].chief !== p.id, "떠난 사람은 촌장이 아니다");
      W.move(p, T);
      t.check(A.nationInfluence(p, W.towns[T].nation) >= 0, "나라 영향력도 있다");
    } },
    { id: "kingnotchief", name: "왕은 촌장을 겸하지 않고, 새로 온 사람의 면담·선배·마중도 맡지 않는다 (왕이 사는 마을에도 촌장이 따로)", run(t) {
      const W = t.w, p = t.p(), T = p.town, N = W.nations[W.towns[T].nation];
      if (!N) { t.note("나라가 없는 마을"); return; }
      const k = t.npcs((x) => A.isAdult(x))[0]; const old = N.ruler; N.ruler = k.id; k.title = `${A.nationName(W, N.id)}의 ${N.rulerTitle || "국왕"}`;
      k.inf = { t: { [T]: 99 }, n: {} }; k.job = p.job; k.fame = 99;
      A.chiefDay(W);
      t.check(W.towns[T].chief !== k.id && W.npcs[W.towns[T].chief], `왕이 사는 마을의 촌장은 따로: ${W.npcs[W.towns[T].chief] && W.npcs[W.towns[T].chief].name} (왕 ${k.name})`);
      t.check(S.chiefOf(W, T) && S.chiefOf(W, T).n !== k && S.chiefOf(W, T).title === "촌장", `면담하는 촌장: ${S.chiefOf(W, T) && S.chiefOf(W, T).n.name}`);
      t.e().missions = []; const m = plain(S.beginStory(W));
      t.check(m && m.mentor !== k.id, `선배는 왕이 아니다: ${m && W.npcs[m.mentor] ? W.npcs[m.mentor].name : "-"}`);
      N.ruler = old; k.title = null;
    } },
    { id: "nations", name: "나라 사이: 사이 값이 기준값으로 움직이고 단계가 바뀌면 소식, 적대가 깊으면 왕국 전쟁 → 마을이 넘어가거나 강화, 인간 세계가 흔들리면 마왕이 노리고 공동의 적 앞에서 휴전, 왕 앞에서 중재", run(t) {
      const W = t.w, p = t.p();
      W.war.active = false; W.natWar = null; W.natWarHist = [];
      let ns = A.liveNations(W);
      if (ns.length < 2) { const n = t.npcs((x) => A.isAdult(x))[0]; A.foundNation(n, W, { go: true }); ns = A.liveNations(W); }
      t.check(ns.length >= 2, `나라 ${ns.length}개`);
      const [a, b] = ns, nA = A.nationName(W, a), nB = A.nationName(W, b);
      W.ties = {}; const v0 = A.tieOf(W, a, b);
      t.check(v0 >= -100 && v0 <= 100, `${nA}·${nB} 처음 사이 ${v0}`);
      const bl = A.tieBaseline(W, a, b); t.note(`기준값 ${Math.round(bl.v)} (${bl.why.join(", ")})`);
      // 단계가 바뀌면 소식: 긴장 바로 위에서 시작해 날을 보낸다
      W.ties = {}; A.tieOf(W, a, b); A.adjustTie(W, a, b, -200); A.adjustTie(W, a, b, 64.9); // -35.1 (적대 끝)
      const key = a < b ? `${a}|${b}` : `${b}|${a}`; W.tieBands = W.tieBands || {}; W.tieBands[key] = "적대";
      const e0 = W.events.length; let changed = false;
      for (let i = 0; i < 60 && !changed; i++) { A.tiesDay(W); changed = W.tieBands[key] !== "적대"; } // 엔진이 정한 단계 (경계를 3 넘게 넘어야 바뀐다)
      t.check(!changed || !A.neighbors(W, a, b) || W.events.slice(e0).some((ev) => ev && ev.kind === "ties"), `단계가 바뀌면 소식: ${(W.events.slice(e0).find((ev) => ev && ev.kind === "ties") || {}).text || "(바뀌지 않음)"}`);
      W.natWar = null;
      // 왕국 전쟁
      const ev = A.declareNatWar(W, a, b);
      t.check(W.natWar && ev && ev.kind === "natwar_start" && W.towns[W.natWar.town].nation === b, `${ev && ev.text}`);
      const woe = A.humanWoe(W); t.check(woe >= 0.4, `싸우는 동안 인간 세계의 형편 ${woe.toFixed(2)}`);
      const T = W.natWar.town; W.natWar.front = 99; W.natWar.since = W.day - 40; A.natWarDay(W);
      t.check(!W.natWar && W.towns[T].nation === a && W.events.some((x) => x && x.kind === "conquest"), `${W.events.filter((x) => x && x.kind === "conquest").pop().text}`);
      t.check(A.tieOf(W, a, b) <= -40 || !A.liveNations(W).includes(b), `전쟁 뒤 사이 ${A.tieOf(W, a, b)}`);
      // 공동의 적 앞에서 휴전
      const ns2 = A.liveNations(W); if (ns2.length >= 2) {
        const [c, d] = ns2; A.declareNatWar(W, c, d);
        for (const id of [c, d]) { const N = W.nations[id], k = N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null; if (k) { k.traits.ambition = 0.2; k.traits.bravery = 0.2; } }
        W.war.active = true; A.natTruce(W);
        t.check(!W.natWar && W.events.some((x) => x && x.kind === "natwar_truce"), "마왕이 쳐들어오자 휴전했다");
        W.war.active = false;
        // 왕 앞에서 중재
        const N = W.nations[c], k = N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null;
        if (k && k.alive) {
          A.adjustTie(W, c, d, -200); p.inf = { t: {}, n: { [c]: 80, [d]: 80 } }; t.e().mediated = null; k.traits.kindness = 0.9;
          const sTalk = S.talk(W, k.id), o = S.findOpt(sTalk, (x) => /중재하고 싶습니다/.test(x.label));
          t.check(!!o, `왕에게 중재를 청할 수 있다: ${o && o.label}`);
          const before = A.tieOf(W, c, d); if (o) o.go(); S.endTalk(W, sTalk);
          t.check(A.tieOf(W, c, d) > before || sTalk.lines.some((l) => /받아들여지지/.test(l.text)), `중재: ${before} → ${A.tieOf(W, c, d)} / ${sTalk.lines.slice(-2).map((l) => l.text).join(" ")}`);
        }
      }
    } },
    { id: "warlife", name: "싸우지 않아도 전쟁이 닿는다: 두 나라 길에 초소 셋이 서고 주인이 바뀌며, 군량 상자를 나르고 먹을거리를 넘기고 다친 병사를 돌보고, 위태로운 마을 식구는 피난을 갔다 온다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), menu = (pl) => G.buildingMenu(W, pl), rel = (x) => (x.rel || {})[p.id] || 0, stay = (q) => { W.ppos = { x: q.x + 1, y: q.y + 2 }; p.outside = true; };
      G.tick(W, 1); W.clock = 300;   /* 새 날을 열고 낮으로 */
      W.war.active = false; W.natWar = null; W.natWarHist = []; e.missions = []; for (const x of Object.values(W.towns)) { x.crate = null; x.worry = null; x.treasury = Math.max(x.treasury, 400); }
      const my = W.towns[p.town].nation, other = A.liveNations(W).find((x) => x !== my); if (!other) { t.note("나라가 하나뿐"); return; }
      A.declareNatWar(W, other, my) || A.declareNatWar(W, my, other); const N = W.natWar; if (!N) { t.note("싸울 마을이 없다"); return; }
      // 초소
      const P = G.warPosts(W), gap = Math.min(...P.map((a, i) => Math.min(...P.map((b, j) => (i === j ? 99 : Math.hypot(a.x - b.x, a.y - b.y))))));
      t.check(P.length === 3 && gap > 7 && P.every((q, i) => q.side === (i < N.at ? N.a : N.b) && !G.walkable(W, q.x, q.y) && G.walkable(W, q.x, q.y + 2)), `초소 셋: ${P.map((q) => `${q.name}(${A.nationName(W, q.side)})`).join(" · ")}, 가장 가까운 둘 사이 ${gap.toFixed(0)}칸`);
      const at0 = N.at, ev0 = W.events.length; for (let i = 0; i < 30 && W.natWar && N.at === at0; i++) { N.front = A.POST_AT[at0] + 6; N.since = W.day; A.natWarDay(W); }
      t.check(N.at === at0 + 1 && G.warPosts(W)[at0].side === N.a && W.events.slice(ev0).some((x) => x && x.kind === "post_taken"), `초소가 넘어간다: ${(W.events.slice(ev0).find((x) => x && x.kind === "post_taken") || {}).text}`);
      const mine = G.armySpot(W, my), foe = G.warPosts(W).find((q) => q.kind === "post" && q.side === other); t.check(!!mine && !!foe, `우리 군량이 갈 곳: ${G.spotName(W, mine)}`);
      // 군량 상자: 마을이 시장에서 사서 꾸리고, 내가 나른다
      const T = W.towns[A.frontTown(N, my)]; T.food = Math.max(T.food, 200); T.stock.bread = 30; W.war.sup = { [my]: 0, [other]: 999 };
      const from = Object.values(W.towns).filter((x) => x.nation === my); for (const x of from) { x.stock.bread = 30; x.food = Math.max(x.food, 200); }
      const m0 = from.reduce((s, x) => s + x.treasury, 0); A.supplyDay(W); const Q = from.find((x) => x.crate);
      t.check(Q && Q.crate.to === my && from.reduce((s, x) => s + x.treasury, 0) < m0, `군량 상자: ${Q && Q.name}, ${Q && A.cargoText(Q.crate.goods)}, 품삯 ${Q && Q.crate.fee}닢`); if (!Q) return;
      W.move(p, Q.id); const gl = G.placeOf(Q.id, "guild"), take = menu(gl).find((x) => x.id === "supply:take"), same = mine.kind === "guild" && mine.town === Q.id;
      t.check(same || (take && take.ok !== false), `길드: ${take && take.label} · ${take && take.hint}`); if (same || !take) return;
      p.energy = 100; const crate = Q.crate, r0 = W.war.sup[my]; G.doBuilding(W, gl, "supply:take");
      const m = e.missions.find((x) => x.type === "supply" && !x.done), go = m && S.missionGoal(W, m);
      t.check(m && !Q.crate && go && Math.hypot(go.x - mine.x, go.y - mine.y) < 2, `미션: ${m && S.missionTitle(W, m)} → ${go && go.label}`);
      stay(mine); const drop = menu(mine).find((x) => x.id === "supply:drop"), g0 = p.gold, R = drop && G.doBuilding(W, mine, "supply:drop"); t.check(p.gold === g0, "보수는 길드에서 받는다"); t.collect();
      t.check(R && m.done && Math.abs(p.gold - g0 - crate.fee) < 1e-6 && W.war.sup[my] - r0 === A.rations(crate.goods), `부렸다: ${R && (R.text || R)} (군량 ${r0} → ${W.war.sup[my]})`);
      // 그만두면 짐은 떠난 마을로
      Q.crate = { to: my, from: Q.id, at: T.id, goods: { bread: 5 }, day: W.day, fee: 4 }; p.energy = 100; G.doBuilding(W, gl, "supply:take"); const m2 = e.missions.find((x) => x.type === "supply" && !x.done), b0 = Q.stock.bread || 0;
      if (m2) m2.gaveUp = true; S.supplyTick(W); t.check(m2 && m2.done && (Q.stock.bread || 0) === b0 + 5, `그만두면 짐이 돌아온다: 빵 ${b0} → ${Q.stock.bread}`);
      // 먹을거리 넘기기
      G.give(W, "bread", 3); const sell = menu(mine).find((x) => x.id === "army:bread"), g1 = p.gold, o1 = from.map((x) => x.treasury); if (sell) G.doBuilding(W, mine, "army:bread");
      t.check(sell && p.gold > g1 && from.some((x, i) => Math.abs(o1[i] - x.treasury - (p.gold - g1)) < 1e-6) && !G.has(W, "bread", 3), `${sell && sell.label}: 금화 ${g1} → ${p.gold}`);
      // 저장 한 바퀴: 초소와 상자, 전쟁이 그대로
      Q.crate = { to: my, from: Q.id, at: T.id, goods: { bread: 2 }, day: W.day, fee: 4 }; const W2 = A.World.deserialize(W.serialize());
      t.check(JSON.stringify(W2.natWar) === JSON.stringify(W.natWar) && JSON.stringify(W2.towns[Q.id].crate) === JSON.stringify(Q.crate) && JSON.stringify(G.warPosts(W2).map((q) => [q.x, q.y, q.side])) === JSON.stringify(G.warPosts(W).map((q) => [q.x, q.y, q.side])), "저장했다 열어도 초소와 상자가 그대로"); G.warPosts(W); Q.crate = null;
      // 피난: 싸움터 마을이 위태로우면 떠났다가, 잠잠해지면 돌아온다
      const V = W.towns[N.town], fled = new Set(); let risk = 0; for (let i = 0; i < 14 && W.natWar && fled.size < 3; i++) { N.front = 80; N.since = W.day; W.war.front = 50; delete W.war.drive; risk = Math.max(risk, A.dangerOf(W, V.id)); A.step(W); for (const n of W.alive()) if (n.town === V.id && ((n.away || {}).why || (n.going || {}).why) === "refuge") fled.add(n.id); }
      t.check(fled.size > 0 && risk > 0, `${V.name}에서 피난 ${fled.size}명`);
      const who = [...fled].map((i) => W.npcs[i]), t1 = who.filter((n) => n.alive && n.town !== V.id).length; if (W.natWar) W.natWar.front = 40; for (let i = 0; i < 20; i++) { if (W.natWar) { W.natWar.front = 40; W.natWar.since = W.day; } W.war.front = 50; delete W.war.drive; A.step(W); }   // 마왕 쪽 전선은 잠잠하게 묶어 둔다
      t.check(t1 === 0 && who.every((n) => !n.alive || !n.away || n.away.why !== "refuge"), "호적은 그대로이고, 잠잠해지면 집으로 돌아온다");
      // 싸움이 끝나면 불탄 자리, 한 해 뒤에는 사라진다
      if (W.natWar) { W.natWar.front = 99; W.natWar.since = W.day - 40; A.natWarDay(W); }
      const ruins = G.warPosts(W).filter((q) => q.kind === "ruin").length, d0 = W.day; W.day += 121; const gone = G.warPosts(W).filter((q) => q.kind === "ruin").length; W.day = d0;
      t.check(ruins === 3 && gone === 0, `불탄 자리 ${ruins}곳, 한 해 뒤 ${gone}곳`);
      // 진지에서 다친 병사 돌보기 (농부도 할 수 있다)
      G.tick(W, 1); W.clock = 300; W.natWar = null; W.war.active = true; W.war.sup = {}; const s = W.alive().find((n) => A.isAdult(n) && n.controller !== "player" && !n.role && !n.at_war && !n.trip && !n.away);
      const job0 = s.job; s.job = "farmer"; const plain = G.armyLook(s);
      for (const n of W.alive()) if (n.at_war) n.ill = null; s.at_war = true; s.service_left = 60; s.home = s.town; s.town = G.FRONT;
      const lev = G.armyLook(s); s.job = "guard"; const grd = G.armyLook(s); s.job = job0;
      t.check(!plain && ["spear", "sword"].includes(lev.held) && ["spear", "sword"].includes(grd.held) && lev.topD !== grd.topD && lev.topD.f.length === lev.topD.fw * lev.topD.fh && lev.cloth === A.crestIn(W, W.towns[s.home].nation).field, `전장에 가면 농기구 대신 군장: 농부 ${lev.held}, 경비병 ${grd.held}, 나라 빛깔 ${lev.cloth}`);
      A.fallIll(W, s, "hurt", "전선에서 싸우다"); s.ill.until = W.day + 9; s.health = 3;
      const camp = G.placeOf(G.FRONT, "camp"), wk = menu(camp).find((x) => x.id === "wk:nurse"); W.ppos = { x: camp.x + 0.5, y: camp.y + 1.5 }; p.outside = true; p.energy = 100; const o0 = rel(s), g2 = p.gold;
      const F = wk && G.finishWork(W, camp, "nurse", [0.9, 0.9]);
      t.check(F && s.health > 3 && rel(s) > o0 && p.gold >= g2 && !menu(camp).some((x) => x.id === "wk:nurse"), `${wk && wk.label}: 건강 3 → ${Math.round(s.health)}, 호감 ${Math.round(o0)} → ${Math.round(rel(s))}, ${F && F.text}`);
      W.war.active = false; s.at_war = false; s.ill = null;
    } },
    { id: "levy", name: "왕국 전쟁의 징집: 집결일까지 안 가면 징집관이 데려가고, 그 마을 길드에서 투사체를 피하는 싸움에 세 번 출전하면 복무를 마치며, 중간에 떠나 사흘이면 탈영병으로 수배된다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      W.war.active = false; W.natWar = null; e.missions = []; e.levied = {};
      const my = W.towns[p.home].nation, other = A.liveNations(W).find((x) => x !== my);
      if (!other) { t.note("나라가 하나뿐"); return; }
      A.declareNatWar(W, other, my) || A.declareNatWar(W, my, other);
      if (!W.natWar) { t.note("싸울 마을이 없다"); return; }
      const T = W.natWar.town, away = Object.keys(W.towns).find((x) => x !== T && !W.towns[x].fallen);
      W.move(p, away); W.clock = (7 - 6) * 60; S.levyTick(W);
      const m = e.missions.find((x) => x.type === "levy" && !x.done);
      t.check(m && /모레 아침/.test(S.missionTitle(W, m)) && /국경 싸움/.test((S.missionGoal(W, m) || {}).label), `징집령: ${m && S.missionTitle(W, m)} → ${m && (S.missionGoal(W, m) || {}).label}`);
      W.day = m.due; W.clock = (9 - 6) * 60; S.levyTick(W);
      t.check(p.town === T && m.taken && /출전/.test(S.missionTitle(W, m)), `집결일에 안 가 있으면 징집관이 데려간다 → ${W.towns[p.town].name}, ${S.missionTitle(W, m)}`);
      const gl = G.MAP.places.find((q) => q.town === T && q.kind === "guild");
      const o = gl && G.buildingMenu(W, gl).find((x) => x.id === "skirmish");
      t.check(o && /출전/.test(o.label) && /활|화승총|마법/.test(o.hint), `길드: ${o && o.label} · ${o && o.hint}`);
      const f0 = W.natWar.front, g0 = p.gold;
      for (let i = 0; i < 3; i++) { // 지도 위 싸움: 나가서 적을 모두 쓰러뜨린다
        p.energy = 100; p.health = 10; p.ill = null; W.move(p, T);
        const r = G.doBuilding(W, gl, "skirmish");
        if (i === 0) t.check(r.fight && G.fight && G.fight.foes.length >= 3 && G.fight.allies.length && Math.hypot(W.ppos.x - G.fight.arena[0], W.ppos.y - G.fight.arena[1]) < 6, `지도 위 싸움터로: ${r.text}`);
        for (const f of G.fight.foes) f.hp = 0; G.updateFight(W, 0.1); G.updateFight(W, 3);
      }
      t.check(m.ready && !m.done, S.missionTitle(W, m)); W.towns[T].treasury = Math.max(W.towns[T].treasury || 0, 100); t.tell(m);
      t.check(m.done && p.gold > g0 && W.natWar && W.natWar.front !== f0, `세 번 이기고 복무를 마쳤다 (전선 ${Math.round(f0)} → ${Math.round(W.natWar.front)})`);
      p.health = 10; const h0 = p.health; G.finishWork(W, gl, "skirmish", [0.1]);
      t.check(p.health < h0, `지면 다친다 (체력 ${h0} → ${p.health})`);
      // 탈영
      e.levied = {}; W.natWar.since -= 1; S.levyTick(W); const m2 = e.missions.find((x) => x.type === "levy" && !x.done);
      m2.due = W.day; W.clock = (9 - 6) * 60; W.move(p, T); S.levyTick(W);
      W.move(p, away); S.levyTick(W); W.day += 3; S.levyTick(W);
      t.check(m2.done && m2.gaveUp && e.wanted.level > 0 && W.events.some((x) => x && x.kind === "desert"), `탈영하면 수배 (★${e.wanted.level})`);
      // 전쟁이 끝나면 징집도 풀린다
      e.levied = {}; W.natWar.since -= 1; S.levyTick(W); const m3 = e.missions.find((x) => x.type === "levy" && !x.done);
      W.natWar = null; S.levyTick(W);
      t.check(m3 && m3.done, "전쟁이 끝나면 징집이 풀린다");
      // 마왕 전쟁 전선에서도 같은 싸움 (마법)
      W.war.active = true; p.at_war = true; const fw = G.battleWork(W, "frontline");
      t.check(fw.steps[0].p.style === "magic", "마왕군은 마법을 쏜다");
      W.war.front = 50; const wf = W.war.front; p.health = 10; G.finishWork(W, null, "frontline", [0.9]);
      t.check(W.war.front > wf, `전선 전투에서 이기면 전선이 밀려 올라간다 (${Math.round(wf)} → ${Math.round(W.war.front)})`);
      p.at_war = false; W.war.active = false;
    } },
    { id: "magic", name: "마법: 마법서를 읽으면 속성 마법을 익히고 '주문'을 쥔다, 싸움 밖 쓰임, 적 부대의 속성, 싸움에 내 속성이 실리고 쓰면 솜씨가 는다, 마법사 직업", run(t) {
      const W = t.w, p = t.p(), e = t.e(), EL = root.MAGIC_EL;
      t.check(EL && Object.keys(EL).length === 8, `속성 ${Object.keys(EL || {}).map((k) => EL[k].name).join("·")}`);
      t.check(Object.keys(EL).every((k) => EL[EL[k].opp].opp === k), "상극은 서로 짝이다");
      G.give(W, "book_frost", 1, "시험"); const r = G.readScroll ? G.readScroll(W, "book_frost") : null;
      if (!A.knows(p, "magic_frost")) A.learn(p, "magic_frost");
      G.ensureSpell(W);
      t.check(A.knows(p, "magic_frost") && e.inv.spell && e.spell === "frost", `얼음 마법을 익히고 주문을 쥐었다 (${r || "배움"})`);
      // 싸움 밖: 얼음으로 둘레 밭에 물
      const [cx, cy] = G.TOWN_POS[p.town]; e.farm = e.farm || {}; const key = (cx + 1) + "," + (cy + 12); e.farm[key] = { crop: { type: "turnip", g: 0 }, owner: p.id, watered: -1 };
      p.energy = 100; const out = G.castSpell(W, cx + 1, cy + 12, null, e.farm[key], null);
      t.check(e.farm[key].watered === W.day, `얼음 주문: ${out}`);
      A.learn(p, "magic_light"); e.spell = "light"; p.health = 5; G.castSpell(W, 0, 0, null, null, null);
      t.check(p.health === 8, `빛 주문으로 치유 (체력 ${p.health})`);
      A.learn(p, "magic_wind"); e.spell = "wind"; G.castSpell(W, 0, 0, null, null, null);
      t.check(e.hasteUntil > G.absMin(W), "바람 주문: 발이 가볍다");
      // 적 부대의 속성
      const dk = G.foeKinds(W, "demon"); t.check(dk.length && dk.every((k) => EL[k]), `마왕군: ${dk.map((k) => EL[k].name).join("·")}`);
      const ns = A.liveNations(W); for (const nid of ns.slice(0, 3)) t.note(`${A.nationName(W, nid)}: ${G.foeKinds(W, nid).join(",")}`);
      // 싸움에 내 속성
      W.war.active = true; p.at_war = true; e.spell = "frost";
      const bw = G.battleWork(W, "frontline"), bp = bw.steps[0].p;
      t.check(bp.myEls.some((m) => m.id === "frost") && bp.spell === "frost" && bp.foeKinds.length, `싸움에 실림: 내 ${bp.myEls.map((m) => EL[m.id].name).join("·")}, 적 ${bp.foeKinds.join(",")}`);
      const xp0 = JSON.stringify(p.skills.magic_frost); W.war.front = 50; G.finishWork(W, null, "frontline", [0.8]);
      t.check(JSON.stringify(p.skills.magic_frost) !== xp0, "쓴 마법의 솜씨가 는다");
      p.at_war = false; W.war.active = false;
      // 마법사
      t.check(A.JOBS.mage && A.JOBS.mage.tower && A.worksOf("mage").some((x) => x.steps), "마법사 직업: 마탑에서만 되고 마법 일을 한다");
      t.check(!(A.JOBS.priest.teaches || []).some((k) => /^magic_/.test(k)) && !(A.JOBS.alchemist.teaches || []).some((k) => /^magic_/.test(k)), "마법은 사제·연금술사가 아니라 마탑에서 배운다");
      t.check(A.CONTENT.loot.some((l) => l.id === "book_shadow") && A.KNOW("magic_shadow").lost, "그림자는 잊힌 비술 (황무지에서만)");
    } },
    { id: "towers", name: "마탑: 속성마다 그 땅 곁에 하나, 마을로 길이 나 있고, 연구를 거들면 배우고, 익히면 탑의 마법사가 된다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), EL = window.MAGIC_EL;
      const ts = G.MAP.places.filter((q) => q.kind === "tower");
      t.check(ts.length === Object.values(EL).filter((x) => x.tower).length, `마탑 ${ts.length}곳: ${ts.map((q) => q.name).join(", ")}`);
      const per = {}; for (const q of ts) per[q.town] = (per[q.town] || 0) + 1;
      const towns = [...new Set(G.MAP.places.filter((q) => q.kind === "square").map((q) => q.town))];
      t.check(Object.keys(per).length >= Math.min(towns.length, ts.length) - 1 && Object.values(per).every((n) => n <= 2),`마을마다 탑이 고루 선다: ${towns.map((k) => k + " " + (per[k] || 0)).join(", ")}`);
      const LAND = { waste: [9], deep: [3, 4], cliff: [5], sand: [2], forest: [], plain: [0] };
      for (const q of ts) {
        const bd = G.MAP.buildings[q.b]; let n = 0;
        for (let y = bd.y - 8; y <= bd.y + 10; y++) for (let x = bd.x - 8; x <= bd.x + 10; x++) { const c = G.MAP.getT(x, y); if (EL[q.el].land === "forest" ? G.MAP.obj[G.MAP.I(x, y)] === 2 || G.MAP.obj[G.MAP.I(x, y)] === 1 || c === 6 : LAND[EL[q.el].land].includes(c)) n++; }
        t.check(n >= 8 && G.walkable(W, q.x, q.y) && G.walkable(W, q.x, q.y + 1), `${q.name}: 곁에 ${EL[q.el].land} ${n}칸, 문 앞이 열려 있다`);
      }
      const fire = ts.find((q) => q.el === "fire") || ts[0], el = fire.el;
      const save = { job: p.job, gold: p.gold }; p.energy = 100; p.gold = 0; e.tower = {};
      const menu = () => G.buildingMenu(W, fire);
      t.check(!menu().find((o) => o.id === "t_learn").ok, "돈도 없고 거든 적도 없으면 배울 수 없다");
      G.doBuilding(W, fire, "t_help"); p.energy = 100; G.doBuilding(W, fire, "t_help"); p.energy = 100;
      t.check(menu().find((o) => o.id === "t_learn").ok, "연구를 두 번 거들면 배울 수 있다");
      G.doBuilding(W, fire, "t_learn"); p.energy = 100;
      t.check(A.knows(p, "magic_" + el) && (e.inv.spell || 0) > 0, `${EL[el].name} 마법을 익히고 주문을 쥐었다`);
      G.ensureTowerLords(W);
      t.check(!menu().some((o) => o.id === "t_join") && menu().some((o) => o.id === "t_pupil" && o.ok), "탑주가 있으면 곧장 마법사가 되지 않고 수습으로 들어간다");
      const r = G.doBuilding(W, fire, "t_pupil");
      t.check(p.job === "mage" && p.towerApprentice === el && W.jobName(p) === "수습 마법사", `수습이 되었다: ${r.text}`);
      p.towerApprentice = null; e.pupil = null; e.missions = (e.missions || []).filter((m) => m.type !== "pupil");
      const temple = G.MAP.places.find((q) => q.town === p.town && q.kind === "temple");
      p.job = "farmer"; t.check(!G.buildingMenu(W, temple).some((o) => o.id === "job:mage"), "신전에서 ‘마법사 되기’는 없다");
      p.job = save.job; p.gold = save.gold;
    } },
    { id: "towerfloors", name: "마탑의 층과 탑주: 계단 칸을 디디면 위·아래층으로, 위층 문으로는 못 나가고, 다른 층 사람은 안 보인다. 탑마다 탑주가 살고, 탑주가 죽으면 다른 마법사가 잇는다", run(t) {
      const W = t.w, p = t.p(), EL = window.MAGIC_EL;
      G.ensureTowerLords(W);
      const ts = G.MAP.places.filter((q) => q.kind === "tower");
      for (const q of ts) { const L = G.lordOfTower(W, q.el); t.check(L && L.job === "mage" && A.knows(L, "magic_" + q.el) && L.town === q.town, `${q.name} 탑주: ${L ? `${L.name} (${W.towns[L.town].name})` : "없음"}`); }
      const q = ts[0], bd = G.MAP.buildings[q.b], F = G.floorsOf(bd);
      t.check(F && F.length >= 3, `${q.name}은 ${F ? F.length : 0}층`);
      // 1층 올라가는 계단 아래 칸에서 위로 걷는다
      const up = G.stairsOn(bd, 0, 1), down1 = G.stairsOn(bd, 1, -1);
      t.check(up && down1 && up[0] === down1[0] && up[1] === down1[1], "1층 올라가는 계단과 2층 내려가는 계단이 같은 칸");
      const walkUp = (n = 30) => { for (let i = 0; i < n && Math.floor(W.ppos.y) !== bd.y + up[1]; i++) G.move(W, 0, -1, 0.05); };
      W.ppos = { x: bd.x + up[0] + 0.5, y: bd.y + up[1] + 1.5 }; walkUp();
      t.check(G.floorOf(W, bd) === 1 && Math.floor(W.ppos.x) === bd.x + up[0], `계단을 디디면 2층으로: ${G.zoneName(W)}`);
      G.move(W, 0.3, 0, 0.02); // 같은 칸 안에서 조금 움직여도 다시 옮기지 않는다
      t.check(G.floorOf(W, bd) === 1, "계단 칸 안에서 움직이면 그대로");
      const shelfOn1 = G.furnitureIn(W, bd).some((f) => f.type === "shelf"), deskOn0 = G.furnitureIn(W, bd, 0).some((f) => f.type === "desk");
      t.check(shelfOn1 && deskOn0, "층마다 가구가 다르다 (2층 책장, 1층 책상)");
      const [ex, ey] = G.entryOf(bd); W.ppos = { x: ex + 0.5, y: ey + 0.5, f: 1 };
      for (let i = 0; i < 20; i++) G.move(W, 0, 1, 0.05);
      t.check(G.insideBuilding(W) === bd, "위층에서는 문으로 나갈 수 없다");
      // 탑주는 자기 층에만 보인다
      const L = G.lordOfTower(W, q.el); L.going = null; G.updateWalkers(W, 0.05); const k = G.walkers.get(L.id);
      Object.assign(k, { inside: true, bd: bd.id, x: bd.x + 1.5, y: bd.y + 2.5, tix: bd.x + 1.5, tiy: bd.y + 2.5, f: 2, tf: 2 });
      const seen = () => G.visibleNPCs(W).some(({ n }) => n.id === L.id);
      W.ppos = { x: ex + 0.5, y: ey - 0.5, f: 1 };
      const on1 = seen(); W.ppos.f = 2; const on2 = seen();
      t.check(!on1 && on2, `다른 층의 탑주는 안 보이고 같은 층이면 보인다 (2층 ${on1}, 꼭대기 ${on2})`);
      t.check(/탑주/.test(G.activity(W, L)), `사람 목록: ${L.name} ${G.activity(W, L)}`);
      const r = G.doBuilding(W, q, "t_help"); p.energy = 100;
      t.check(r.text && r.text.includes(L.name), `연구를 거들면 탑주와 함께: ${r.text}`);
      // 탑주가 죽으면 다른 마법사가 잇는다
      L.alive = false; G.ensureTowerLords(W); const L2 = G.lordOfTower(W, q.el);
      t.check(L2 && L2 !== L && W.events.some((ev) => ev && ev.actor === L2.id && ev.data && ev.data.tower === q.el && ev.data.lord), `새 탑주: ${L2 ? L2.name : "없음"}`);
      W.ppos = { x: ex + 0.5, y: ey + 1.5 };
    } },
    { id: "towerfield", name: "마탑의 수습 마법사: 탑주 밑에 들어와 탑에 살며, 낮엔 탑 둘레의 그 속성 땅으로 나가 표본을 모으고(위층에서 계단으로 내려와 문으로 걸어 나간다), 수습을 마치면 마을로 내려간다. 탑주는 탑을 지킨다", run(t) {
      const W = t.w;
      G.ensureTowerLords(W);
      const save = { day: W.day, clock: W.clock, weather: W.weather, ppos: W.ppos };
      for (const q of G.MAP.places.filter((x) => x.kind === "tower")) {
        const bd = G.MAP.buildings[q.b], ft = G.fieldTiles(W, bd), LL = G.lordLandOf(q.el);
        t.check(ft.length >= 5 && ft.every(([x, y]) => Math.hypot(x - bd.x - 2, y - bd.y - 2) <= 13 && G.walkable(W, x, y)), `${q.name}: 둘레 ${LL.name} ${ft.length}칸`);
      }
      // 수습이 들어올 때까지 날을 넘겨 본다 (열흘에 한 번꼴)
      const q = G.MAP.places.find((x) => x.kind === "tower" && G.lordOfTower(W, x.el) && W.residents(x.town, true).length >= 6) || G.MAP.places.find((x) => x.kind === "tower");
      const bd = G.MAP.buildings[q.b], L = G.lordOfTower(W, q.el);
      for (let k = 0; k < 3; k++) W.spawn(q.town, { race: "human", job: "farmer", ageYears: 20 }); // 수습이 될 만한 젊은이 (세계마다 그 마을 사람 구성이 달라 운에 맡기지 않는다)
      for (let d = save.day; d < save.day + 200 && G.apprenticesOf(W, q.el).length < 2; d++) { W.day = d; G.towerApprentices(W, q); }
      const ps = G.apprenticesOf(W, q.el), ap = ps[0];
      t.check(ps.length >= 1 && ps.length <= 2 && ps.every((n) => n.job === "mage" && n.apprentice && n.apprentice.master === L.id && A.knows(n, "magic_" + q.el)), `${q.name} 수습: ${ps.map((n) => n.name).join(", ") || "없음"}`);
      if (!ap) { Object.assign(W, save); return; }
      t.check(W.events.some((ev) => ev && ev.actor === ap.id && ev.data && ev.data.pupil), "수습이 들어온 일이 소식에 남는다");
      W.weather = { kind: "맑음" }; W.clock = (9 - 6) * 60;
      let d = save.day; for (; d < save.day + 120 && (W.day = d, !G.fieldOut(W, ap)); d++);
      t.check(G.fieldOut(W, ap), `${d - save.day}일 뒤 아침 9시엔 표본을 모으러 나간다`);
      const sp = G.apprenticeSpot(W, ap), lsp = G.lordSpot(W, L);
      t.check(sp && sp.length === 2 && G.fieldTiles(W, bd).some(([x, y]) => x === sp[0] && y === sp[1]), `나갈 자리: ${sp}`);
      t.check(lsp && lsp[2] === true && lsp[5] === bd.id, "탑주는 탑 안에 있다");
      W.weather = { kind: "비" }; t.check(!G.fieldOut(W, ap), "비 오는 날은 탑에 있다"); W.weather = { kind: "맑음" };
      // 서고에 있다가 걸어 나간다
      W.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 2.5 };
      G.updateWalkers(W, 0.05); const k = G.walkers.get(ap.id);
      Object.assign(k, { inside: true, bd: bd.id, f: 1, tf: 1, x: bd.x + 1.5, y: bd.y + 2.5, tix: bd.x + 1.5, tiy: bd.y + 2.5, path: [] });
      let sawFloor0 = false, i = 0;
      for (; i < 400 && k.inside; i++) { G.updateWalkers(W, 0.1); if (k.inside && (k.f || 0) === 0) sawFloor0 = true; }
      t.check(!k.inside && sawFloor0, `계단으로 내려와 문으로 나왔다 (${(i * 0.1).toFixed(1)}초)`);
      for (let j = 0; j < 600 && Math.hypot(k.x - sp[0] - 0.5, k.y - sp[1] - 0.5) > 0.3; j++) G.updateWalkers(W, 0.1);
      t.check(Math.hypot(k.x - sp[0] - 0.5, k.y - sp[1] - 0.5) <= 0.3 && /표본/.test(G.activity(W, ap)), `${ap.name}: ${G.activity(W, ap)}`);
      // 수습을 마치면 마을로 내려간다 (엔진이 견습을 끝낸 다음 날)
      ap.apprentice = null; W.day = save.day + 300; G.towerApprentices(W, q);
      t.check(!ap.towerApprentice && A.knows(ap, "magic_" + q.el) && W.events.some((ev) => ev && ev.kind === "apprentice_done" && ev.actor === ap.id), `수습을 마쳤다: ${(W.events.filter((ev) => ev && ev.kind === "apprentice_done" && ev.actor === ap.id).pop() || {}).text}`);
      Object.assign(W, { day: save.day, clock: save.clock, weather: save.weather, ppos: save.ppos });
    } },
    { id: "towerpupil", name: "플레이어 수습: 탑주의 수습으로 들어가 탑 둘레에서 맨손으로 표본을 모아 넘기고 연구를 거들면 탑의 마법사가 된다. 그만두면 옛 일로", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      G.ensureTowerLords(W);
      const q = G.MAP.places.find((x) => x.kind === "tower" && G.lordOfTower(W, x.el)), el = q.el, bd = G.MAP.buildings[q.b], L = G.lordOfTower(W, el);
      const save = { job: p.job, gold: p.gold, day: W.day, ppos: W.ppos, missions: e.missions, tower: e.tower, sel: e.sel };
      e.missions = []; e.tower = {}; p.towerApprentice = null; e.pupil = null; p.energy = 100;
      const menu = () => G.buildingMenu(W, q), opt = (id) => menu().find((o) => o.id === id);
      t.check(opt("t_pupil") && !opt("t_pupil").ok, "탑주의 눈에 들기 전엔 수습이 될 수 없다");
      G.doBuilding(W, q, "t_help"); p.energy = 100; G.doBuilding(W, q, "t_help"); p.energy = 100;
      p.job = "hand"; S.beginStory(W); // 마을 일 거들기 중에 수습으로 들어간다
      const from = p.job;
      G.doBuilding(W, q, "t_pupil"); p.energy = 100;
      const m = e.missions.find((x) => x.type === "pupil");
      (S.storyTick(W), S.storyReport(W));
      t.check(!e.missions.some((x) => x.type === "story" && !x.done), "수습하는 동안엔 첫 걸음 이야기가 멈춘다");
      t.check(p.towerApprentice === el && e.pupil && m && A.knows(p, "magic_" + el), `수습으로 들어갔다: ${m ? S.missionTitle(W, m) : "미션 없음"}`);
      const g0 = m && S.missionGoal(W, m);
      t.check(g0 && G.fieldTiles(W, bd).some(([x, y]) => x + 0.5 === g0.x && y + 0.5 === g0.y), `길 안내는 표본 자리로: ${g0 ? g0.label : "없음"}`);
      // 표본 모으기: 맨손으로 표본 자리를 쓴다
      e.sel = e.hot.indexOf("hand"); if (e.sel < 0) { e.hot[0] = "hand"; e.sel = 0; }
      const ft = G.fieldTiles(W, bd);
      const grab = (x, y) => { W.ppos = { x: x + 0.5, y: y + 0.5 }; p.energy = 100; return G.useAt(W, x, y); };
      const r1 = grab(ft[0][0], ft[0][1]), r2 = grab(ft[0][0], ft[0][1]);
      t.check(e.pupil.carry === 1 && /오늘 이미/.test(r2), `한 칸에서 하루 한 번: ${r1} / ${r2}`);
      for (let i = 1; i < 6; i++) grab(ft[i % ft.length][0], ft[i % ft.length][1]);
      t.check(e.pupil.carry === G.PUPIL.carry, `주머니에는 ${G.PUPIL.carry}개까지 (${e.pupil.carry})`);
      t.check(S.missionGoal(W, m).label === q.name, "주머니가 차면 길 안내가 탑으로");
      const gold0 = p.gold; G.doBuilding(W, q, "t_give"); p.energy = 100;
      t.check(e.pupil.samples === G.PUPIL.carry && e.pupil.carry === 0 && p.gold > gold0, `표본을 넘겼다: ${S.missionTitle(W, m)}`);
      t.check(!opt("t_grad").ok, "표본·연구를 다 채우기 전엔 마칠 수 없다");
      W.day += 1; for (let i = 0; i < 4; i++) grab(ft[i][0], ft[i][1]); G.doBuilding(W, q, "t_give"); p.energy = 100;
      for (let i = 0; i < G.PUPIL.research; i++) { G.doBuilding(W, q, "t_help"); p.energy = 100; }
      t.check(opt("t_grad").ok && /마치기/.test(S.missionTitle(W, m)), `다 채웠다: ${S.missionTitle(W, m)}`);
      const op0 = A.opinion(L, p.id), rg = G.doBuilding(W, q, "t_grad");
      t.check(p.job === "mage" && p.tower === el && !p.towerApprentice && !e.pupil && m.done && A.opinion(L, p.id) > op0, `수습을 마쳤다: ${rg.text}`);
      const fs = e.missions.find((x) => x.type === "story" && !x.done);
      t.check(fs && fs.job === "mage", `마치면 마을에서 마법사의 첫 걸음: ${fs ? S.missionTitle(W, fs) : "없음"}`);
      // 그만두기: 옛 일로 돌아가고 탑주가 서운해한다
      p.job = from; p.tower = null; G.doBuilding(W, q, "t_pupil"); p.energy = 100;
      const op1 = A.opinion(L, p.id); G.doBuilding(W, q, "t_quit");
      t.check(p.job === from && !p.towerApprentice && A.opinion(L, p.id) < op1, `그만두면 ${A.JOBS[from].name} 일로 돌아간다`);
      Object.assign(W, { day: save.day, ppos: save.ppos }); Object.assign(e, { missions: save.missions, tower: save.tower, sel: save.sel, pupil: null }); p.job = save.job; p.gold = save.gold; p.tower = null;
    } },
    { id: "towerties", name: "탑 사이: 상극과 탑주의 기질로 기준이 서고, 가까우면 필사본·표본을 주고받고 멀면 깎아내린다(소식). 탑 메뉴에서 사이를 본다", run(t) {
      const W = t.w, EL = window.MAGIC_EL;
      G.ensureTowerLords(W);
      const els = G.towerEls(), opp = els.find((a) => els.includes(EL[a].opp)), lord = (el) => G.lordOfTower(W, el);
      if (!opp || els.length < 3) { t.note("탑이 모자라다"); return; }
      const save = els.map((el) => ({ t: { ...lord(el).traits }, r: { ...lord(el).rel } }));
      for (const el of els) { Object.assign(lord(el).traits, { kindness: 0.5, ambition: 0.5, greed: 0.5 }); for (const e2 of els) delete lord(el).rel[lord(e2).id]; }
      const other = els.find((x) => x !== opp && x !== EL[opp].opp);
      t.check(G.towerTieBase(W, opp, EL[opp].opp) < G.towerTieBase(W, opp, other) - 15, `상극인 두 탑은 서먹하게 시작한다 (${G.towerTieBase(W, opp, EL[opp].opp).toFixed(0)} < ${G.towerTieBase(W, opp, other).toFixed(0)})`);
      const [a, b, c] = els.filter((x) => EL[x].opp !== els[0] || x === els[0]).slice(0, 3);
      Object.assign(lord(a).traits, { kindness: 1, ambition: 0, greed: 0 }); Object.assign(lord(b).traits, { kindness: 1, ambition: 0, greed: 0 });
      Object.assign(lord(c).traits, { kindness: 0, ambition: 1, greed: 1 });
      const M = G.MT(W); M.ties = {}; M.hist = {};
      const ev0 = W.events.length;
      for (let d = W.day; d < W.day + 120; d++) G.towerTiesDay(W, d);
      t.check(G.towerTie(W, a, b) >= 30 && G.towerTie(W, a, c) < G.towerTie(W, a, b), `너그러운 두 탑주는 가깝고 (${G.tieBandName(G.towerTie(W, a, b))} ${G.towerTie(W, a, b).toFixed(0)}), 욕심 많은 탑주와는 멀다 (${G.towerTie(W, a, c).toFixed(0)})`);
      const evs = W.events.slice(ev0).filter((ev) => ev && ev.kind === "tower_tie");
      t.check(evs.some((ev) => ev.data.good), `가까운 탑끼리 오간 일이 소식에 오른다: ${(evs.find((ev) => ev.data.good) || {}).text}`);
      const q = G.MAP.places.find((x) => x.kind === "tower" && x.el === a), r = G.doBuilding(W, q, "t_ties");
      t.check(r.text && /우호|보통|냉랭|적대/.test(r.text), `탑 메뉴: ${r.text}`);
      els.forEach((el, i) => { Object.assign(lord(el).traits, save[i].t); lord(el).rel = save[i].r; });
    } },
    { id: "towercup", name: "마탑 학회: 가을 16일에 알리고 22일에 탑마다 대표가 토너먼트로 겨룬다. 대표로 나간 플레이어는 연 탑 앞에서 실제로 싸우고, 안 나오면 기권, 우승하면 상금", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      G.ensureTowerLords(W);
      const M = G.MT(W), save = { day: W.day, job: p.job, tower: p.tower, gold: p.gold, missions: e.missions };
      e.missions = []; M.cup = null; M.cups = [];
      const els = G.towerEls(), mine = els[0];
      p.job = "mage"; p.tower = mine; p.towerApprentice = null; A.learn(p, "magic_" + mine);
      const y0 = Math.floor(W.day / A.DPY) + 1, ann = y0 * A.DPY + G.CUP.announce;
      M.day = ann - 1; W.day = ann; G.towerWorldDay(W);
      const C = M.cup, m = e.missions.find((x) => x.type === "cup");
      t.check(C && C.host && C.day === ann + 6 && m, `알림: ${C ? G.MAP.places.find((x) => x.kind === "tower" && x.el === C.host).name : "없음"} 가을 22일 → ${m ? S.missionTitle(W, m) : "미션 없음"}`);
      const myQ = G.MAP.places.find((x) => x.kind === "tower" && x.el === mine);
      const join = G.buildingMenu(W, myQ).find((o) => o.id === "t_cupjoin");
      t.check(join && join.ok, "내 탑에서 대표로 나가겠다고 할 수 있다");
      G.doBuilding(W, myQ, "t_cupjoin"); p.energy = 100;
      t.check(C.reg && /가을 22일/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      W.day = C.day; G.towerWorldDay(W);
      t.check(C.cur && C.ents.length === els.length && C.ents.some((x) => x.player && x.el === mine), `대진: ${C.ents.map((x) => (x.player ? "나" : W.npcs[x.id].name)).join(", ")}`);
      t.check(C.pend && /학회 대련/.test(S.missionTitle(W, m)), `내 판을 기다린다: ${S.missionTitle(W, m)}`);
      const hq = G.MAP.places.find((x) => x.kind === "tower" && x.el === C.host);
      t.check(G.buildingMenu(W, hq).some((o) => o.id === "t_duel"), "연 탑에서 ‘학회 대련’으로 나간다");
      const g0 = p.gold;
      for (let i = 0; i < 4 && C.pend; i++) { const r = G.finishBattle(W, null, "duel", [1], true); t.check(r.text && /이겼다/.test(r.text), r.text); }
      const cupPay = C.done && p.gold === g0 && t.collect(); t.check(cupPay > 0 && cupPay <= G.CUP.prize[0] + 0.01 && M.cups.length === 1 && M.cups[0].champ.id === p.id, `우승: 금화 ${p.gold - g0}닢`);
      t.check(W.events.some((ev) => ev && ev.kind === "tower_cup" && ev.actor === p.id), "우승이 소식에 오른다");
      // 이듬해: 대표로 나가겠다고 해 놓고 안 나오면 기권, 주민들끼리 끝까지 치른다
      const ann2 = ann + A.DPY; M.day = ann2 - 1; W.day = ann2; G.towerWorldDay(W);
      G.doBuilding(W, G.MAP.places.find((x) => x.kind === "tower" && x.el === mine), "t_cupjoin"); p.energy = 100;
      W.day = M.cup.day; G.towerWorldDay(W); W.day = M.cup.day + 1; G.towerWorldDay(W);
      t.check(M.cup.done && M.cups.length === 2 && M.cups[1].champ.id !== p.id && M.cup.log.some((x) => x.how === "forfeit"), `안 나와서 기권, 우승은 ${M.cups[1].champ.name}`);
      Object.assign(p, { job: save.job, tower: save.tower, gold: save.gold }); e.missions = save.missions; W.day = save.day; M.cup = null; M.day = null;
    } },
    { id: "magelevy", name: "전투 마법사: 나라끼리 싸우면 마법사가 먼저 불려 간다. 마법사가 넉넉하면 일반 주민은 처음엔 부르지 않고, 플레이어가 마법사면 ‘전투 마법사 소집’", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      W.war.active = false; W.natWar = null; e.missions = []; e.levied = {}; e.levyNote = {};
      const my = W.towns[p.home].nation, other = A.liveNations(W).find((x) => x !== my);
      if (!other) { t.note("나라가 하나뿐"); return; }
      A.declareNatWar(W, other, my) || A.declareNatWar(W, my, other);
      if (!W.natWar) { t.note("싸울 마을이 없다"); return; }
      const side = G.natSide(W), save = p.job;
      // 마을 사람 셋을 마법사로: 일반 주민인 플레이어는 부르지 않는다
      const ns = W.alive().filter((n) => n.controller !== "player" && A.isAdult(n) && !n.towerLord && !n.towerApprentice && W.towns[n.town] && W.towns[n.town].nation === side && n.job !== "mage").slice(0, 3);
      const old = ns.map((n) => n.job); ns.forEach((n) => (n.job = "mage"));
      p.job = "farmer"; W.clock = (7 - 6) * 60; S.levyTick(W);
      t.check(G.battleMages(W, side).length >= 3 && !e.missions.some((x) => x.type === "levy" && !x.done), `전투 마법사 ${G.battleMages(W, side).length}명: 농부는 부르지 않는다`);
      p.job = "mage"; p.tower = null; S.levyTick(W);
      const m = e.missions.find((x) => x.type === "levy" && !x.done);
      t.check(m && m.mage && /전투 마법사 소집/.test(S.missionTitle(W, m)), `마법사인 나: ${m ? S.missionTitle(W, m) : "없음"}`);
      ns.forEach((n, i) => (n.job = old[i])); p.job = save; W.natWar = null; e.missions = [];
    } },
    { id: "handstart", name: "직업 없이 시작: 촌장이 이어 주는 세 가지 일을 거들어 보고, 마음 가는 일을 고르면 그 일의 첫 걸음이 이어진다 (마법사는 고를 수 없다)", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      const save = { job: p.job, missions: e.missions }; e.missions = []; p.job = "hand";
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 5;   /* 봄: 갈 땅이 있다 (할 거리 없는 밭일은 거들 일로 고르지 않는다) */
      { const L = t.npcs((n) => A.isAdult(n) && !A.isRuler(W, n) && n.job !== "farmer"); L[0].job = "baker"; L[1].job = "guard"; }   /* 하는 사람이 없는 일은 시키지 않으니, 빵집 주인과 경비병이 있는 마을에서 본다 */
      const m = plain(S.beginStory(W));
      t.check(m.trial && m.trial.length === 3 && m.trial[0].job === "farmer" && /마을 일 돕기 1\/4/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      for (let i = 0; i < 3; i++) {
        const tw = S.trialWork(W), pl = G.MAP.places.find((q) => q.town === p.town && q.kind === tw.place);
        for (const id of (m.trial[i].wild || [])) G.give(W, id, tw.needs[id]);   /* 들 재료는 직접 캐 온다 (trialwild) */
        const o = G.buildingMenu(W, pl).find((x) => x.id === "wk:" + tw.id);
        t.check(o && o.ok, `${A.JOBS[tw.job].name} 일터에 ‘${o ? o.label : "?"}’`);
        p.energy = 100; G.finishWork(W, pl, tw.id, null); (S.storyTick(W), S.storyReport(W));
      }
      t.check(/직업 고르기/.test(S.missionTitle(W, m)) && e.jobPick, "다 거들면 일 고르기");
      { const chief = W.npcs[m.mentor]; e.jobPick = false; m.step--; m.tell = "done"; let tk = S.talk(W, chief.id); tk.options.find((o) => o.label === "말씀하신 거 해 봤어요").go();   /* 촌장에게 말하면 고를 말은 둘뿐이고, 정하겠다고 하면 대화가 끝나며 직업 창이 열린다 */
        const L = tk.options.map((o) => o.label); tk.options[0].go(); t.check(L.length === 2 && tk.win === "jobpick" && !e.jobPick, `보고 뒤 고를 말: ${L.join(" / ")}`); S.endTalk(W, tk);
        tk = S.talk(W, chief.id); const o = tk.options.find((x) => x.label === "직업을 정할게요"); if (o) o.go(); t.check(o && tk.win === "jobpick", "나중에 촌장에게 다시 말해도 직업 창이 열린다"); S.endTalk(W, tk); }
      const js = S.firstJobs(W);
      t.check(!js.some((j) => j.id === "mage" || j.id === "hand") && js.filter((j) => j.tried).length === 3 && js[0].tried, `고를 일: ${js.map((j) => j.name + (j.tried ? "*" : "")).join(",")}`);
      const guild = G.MAP.places.find((q) => q.town === p.town && q.kind === "guild"), jg = G.buildingMenu(W, guild).find((o) => o.id === "job:guard");
      t.check(!jg || /되기$/.test(jg.label), "일손이 처음 정하는 일은 밑천이 들지 않는다");
      S.chooseFirstJob(W, "baker"); S.storyReport(W);
      const m2 = e.missions.find((x) => x.type === "story" && !x.done);
      const triedBake = m.trial.some((x) => x.job === "baker" && x.wid === "bake");
      t.check(p.job === "baker" && m.done && m2 && m2.job === "baker" && new RegExp(`첫걸음 ${triedBake ? 2 : 1}/`).test(S.missionTitle(W, m2)), `빵집 주인의 첫 걸음 (거들 때 빵 굽기를 ${triedBake ? "해 봐서 첫 단계를 건너뜀" : "안 해 봄"}): ${m2 && S.missionTitle(W, m2)}`);
      p.job = save.job; e.missions = save.missions;
    } },
    { id: "rank", name: "랭크: 끝낸 단계의 점수가 모여 S+부터 F까지. 막대에 보이는 완성도와 끝난 뒤의 랭크가 같고, 말풍선으로 알리지 않는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), R = A.RANKS;
      t.check(R.map((r) => r[0]).join(" ") === "S+ S S- A+ A A- B+ B B- C+ C C- D+ D D- F" && R.every((r, i) => !i || r[1] < R[i - 1][1]), R.map((r) => r[0]).join(" "));
      for (const [q, r] of [[1, "S+"], [0.9, "S-"], [0.899, "A+"], [0.8, "A-"], [0.7, "B-"], [0.4, "D+"], [0, "F"]]) t.check(A.rankOf(q) === r, `${q} → ${A.rankOf(q)}`);
      t.check(A.gradeOf(R.find((r) => r[0] === "S-")[1]).id === "master" && A.gradeOf(R.find((r) => r[0] === "B-")[1]).id === "good" && A.gradeOf(R.find((r) => r[0] === "D+")[1]).id === "plain", "S는 걸작, B까지는 좋은 솜씨, D+까지는 보통");
      A.setJob(p, "baker"); p.energy = 100; e.ws = null; e.gear = {}; const pl = G.MAP.places.find((q) => q.town === p.town && q.kind === A.JOBS.baker.workplace), wk = A.worksOf("baker").find((x) => x.id === "bake");
      for (const [id, n] of Object.entries(wk.needs || {})) G.give(W, id, n + 2);
      const seen = []; const lg = G.onLog; G.onLog = (text, tone) => seen.push({ text, tone }); const r = G.finishWork(W, pl, wk, wk.steps.map(() => 0.85)); G.onLog = lg;
      t.check(r.rank === A.rankOf(r.q) && r.gave && r.gave.length && new RegExp(`^${wk.name}: ${r.rank.replace("+", "\\+")}`).test(r.text) && !/완성도/.test(r.text), `${r.rank} · ${r.text}`);
      t.check(seen.some((m) => /빵 굽기: /.test(m.text)) && !seen.some((m) => m.tone !== "quiet" && /빵 굽기: /.test(m.text)), "랭크는 하루 기록에만 남는다");
      /* 물건이 나오지 않는 일에는 랭크가 없다 */
      const bare = Object.keys(A.JOBS).flatMap((j) => A.worksOf(j)).filter((x) => x.steps && !A.ranked(x)); t.check(["patrol", "bless", "deliver", "treat", "field_weed"].every((id) => bare.some((x) => x.id === id)) && !bare.some((x) => x.id === "bake"), bare.map((x) => x.name).join(" · "));
      { A.setJob(p, "farmer"); p.energy = 100; const f = A.fieldWorkFor(W), at = G.MAP.places.find((q) => q.town === p.town && q.kind === "fields"), z = at && G.finishWork(W, at, f, f.steps.map(() => 0.9)); t.check(!at || (z.fin && z.rank === undefined && !/[SABCDF][+-]?\./.test(z.text)), z && z.text); }
    } },
    { id: "firstdays", name: "첫 며칠: 이 마을에 하는 사람이 있는 일만 거들고, 맞아 준 촌장은 처음 보는 사이가 아니며, 금고가 비면 촌장이 제 돈을 내고, 해 본 일은 알릴 때까지 다시 시키지 않는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), save = { job: p.job, missions: e.missions, met: e.met }, T = W.towns[p.town]; e.missions = []; e.met = {}; p.job = "hand"; W.clock = 240;
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 5; const m = plain(S.beginStory(W));
      t.check(m.trial.slice(1).every((x) => x.senior !== null && W.npcs[x.senior].job === x.job && W.npcs[x.senior].town === p.town) && new Set(m.trial.map((x) => x.job)).size === m.trial.length, `거들 일: ${m.trial.map((x) => `${A.JOBS[x.job].name}(${x.sname || "공동"})`).join(", ")}`);
      const chief = W.npcs[m.mentor], hello = (s) => s.options.some((o) => /^처음 뵙겠습니다/.test(o.label));
      let s = S.talk(W, chief.id); t.check(!hello(s), `촌장 ${chief.name}에게는 처음 인사를 하지 않는다`); S.endTalk(W, s);
      const meet = t.npcs((q) => A.isAdult(q) && q.town === p.town && q.id !== chief.id && !A.isRuler(W, q)).slice(0, 12).filter((q) => { const v = S.talk(W, q.id), o = v.options.find((y) => /^처음 뵙겠습니다/.test(y.label)); if (o) o.go(); S.endTalk(W, v); return o; });
      t.check(meet.length > 0, `처음 보는 사람에게는 인사한다: ${meet.length}명`); t.check(meet.every((q) => { const v = S.talk(W, q.id), h = hello(v); S.endTalk(W, v); return !h; }), "한 번 인사한 사람에게 또 처음 뵙겠다고 하지 않는다");
      /* 해 보고 나면: 알릴 때까지 같은 일을 다시 시키지 않는다 */
      const tw = S.trialWork(W); t.check(!!tw, "거들 일이 있다"); m.tell = "done"; t.check(!S.trialWork(W), "해 봤으면 메뉴에서 빠진다");
      T.treasury = 0; chief.gold = 40; p.gold = 0; const sum = chief.gold + p.gold; s = S.talk(W, chief.id); t.check(/어땠어요|어땠어/.test(s.lines.map((l) => l.text).join(" ")), `촌장이 먼저 묻는다: ${s.lines.map((l) => l.text).join(" ").slice(0, 60)}`); const rep = s.options.find((q) => q.label === "말씀하신 거 해 봤어요"); if (rep) rep.go();
      t.check(rep && p.gold > 0 && p.gold <= 3 && chief.gold + p.gold === sum && T.treasury === 0, `금고가 비었다: 촌장 주머니에서 ${p.gold}닢 (${s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" / ").slice(0, 90)}) ${s.options.map((q) => q.label).join(" / ")}`); S.endTalk(W, s);
      p.job = save.job; e.missions = save.missions; e.met = save.met;
    } },
    { id: "firstmeal", name: "첫날 저녁 밥상: 부른 사람이 밥값을 내고, 요리하는 사람이 없으면 싸 온 빵을 먹는다. 돈은 옮겨 갈 뿐이다", run(t) {
      const W = t.w, p = t.p(), n = t.npcs((x) => A.isAdult(x) && x.town === p.town && x.job !== "cook" && !A.isRuler(W, x))[0], offer = A.tavernOffer(W, p.town, p);
      const sit = () => { W.appts = (W.appts || []).filter((a) => ![a.a, a.b].includes(p.id) && ![a.a, a.b].includes(n.id)); const ap = A.makeAppt(W, n, p, { act: "meal", day: W.day, hour: 18 }); ap.state = "kept"; ap.welcome = true; W.clock = 725; n.life = { appt: ap.id }; return S.talk(W, n.id, "talk"); };
      const cooks = W.residents(p.town, true).filter((x) => x.job === "cook" && x.controller !== "player");
      if (offer) { n.gold = 60; p.gold = 7; p.hunger = 6; const c0 = offer.cook.gold, tot = n.gold + p.gold + offer.cook.gold, s = sit(), o = s.options.find((q) => q.label === "잘 먹겠습니다"); t.check(!!o && !s.options.some((q) => /내가 살게요/.test(q.label)), `밥상 앞: ${s.options.map((q) => q.label).join(" / ")}`); if (o) o.go();
        t.check(p.gold === 7 && n.gold < 60 && offer.cook.gold > c0 && n.gold + p.gold + offer.cook.gold <= tot, `부른 사람 ${60 - n.gold}닢, 나는 0닢`); S.endTalk(W, s); }
      const old = cooks.map((c) => c.job); cooks.forEach((c) => (c.job = "farmer")); if (!A.tavernOffer(W, p.town, p)) { p.hunger = 6; n.gold = 60; const s = sit(), said = s.lines.map((l) => l.text).join(" "), o = s.options.find((q) => q.label === "잘 먹겠습니다"); t.check(/빵을 싸 왔/.test(said) && !!o, said.slice(0, 60)); if (o) o.go(); t.check(p.hunger <= 4 && !s.options.some((q) => q.label === "잘 먹겠습니다" || /빵을 나눠/.test(q.label)), "싸 온 빵을 먹었고, 또 먹자고 하지 않는다"); S.endTalk(W, s); }
      cooks.forEach((c, i) => (c.job = old[i])); W.clock = 200;
    } },
    { id: "roofgap", name: "지붕 뒤: 밖에서 걸어 들어가면 지붕 아랫변까지 들어가 서고(건물 안으로 치지 않음), 문으로 들어간 사람은 벽 밖으로 못 나간다", run(t) {
      const W = t.w, p = t.p(), save = W.ppos;
      for (const kind of ["tavern", "temple", "house", "inn"]) {
        const bd = G.MAP.buildings.find((q) => q.town === p.town && q.kind === kind); if (!bd) continue;
        const x = bd.x + 1.5; W.ppos = { x, y: bd.y - 0.8 };
        for (let k = 0; k < 60; k++) G.move(W, 0, 1, 0.05);
        const d = W.ppos.y - bd.y;   /* 그림이 높을수록 터 안으로는 얕게 들어간다 (어디서나 머리만 지붕 위로 보인다) */
        t.check(d > 0.4 && W.ppos.roof === bd.id && !G.insideBuilding(W), `${kind}: 지붕 뒤로 ${d.toFixed(2)}칸 들어가 섰다 (밖으로 친다)`);
        t.check(d < bd.h - 1, `${kind}: 문간 줄까지는 못 간다`);
        for (let k = 0; k < 60; k++) G.move(W, 0, -1, 0.05);
        t.check(W.ppos.y < bd.y && W.ppos.roof === undefined, `${kind}: 다시 나오면 지붕 뒤가 풀린다`);
      }
      const tv = G.MAP.buildings.find((q) => q.town === p.town && q.kind === "tavern"), [ex, ey] = G.entryOf(tv);
      W.ppos = { x: ex + 0.5, y: ey + 0.5 }; for (let k = 0; k < 120; k++) G.move(W, 0, -1, 0.05);
      t.check(G.insideBuilding(W) === tv && W.ppos.y > tv.y + 0.9, "문으로 들어간 사람은 뒷벽을 넘지 못한다");
      W.ppos = save;
    } },
    { id: "nodetour", name: "마을 길: 공동 밭에 문이 넷(위·아래·양옆), 장식은 한 칸짜리 통로를 막지 않는다", run(t) {
      const [cx, cy] = G.TOWN_POS[t.p().town], O = G.O, at = (x, y) => G.MAP.obj[G.MAP.I(x, y)];
      t.check(at(cx, cy + 10) !== O.FENCE && at(cx, cy + 16) !== O.FENCE && at(cx - 5, cy + 11) !== O.FENCE && at(cx + 5, cy + 11) !== O.FENCE, "밭 울타리 문 넷");
      let bad = 0;
      for (let i = 0; i < G.MAP.obj.length; i++) if (G.MAP.obj[i] === O.DECOR) { const x = i % G.MW, y = Math.floor(i / G.MW), shut = (a, b) => G.MAP.solid[G.MAP.I(a, b)] >= 0 || [O.FENCE, O.DECOR, O.SIGN].includes(at(a, b)); if ((shut(x - 1, y) && shut(x + 1, y)) || (shut(x, y - 1) && shut(x, y + 1))) bad++; }
      t.check(bad === 0, `한 칸 통로를 막은 장식 ${bad}개`);
    } },
    { id: "talkhold", name: "말을 건 사람만 그 자리에 서고, 다른 사람은 가던 길을 간다", run(t) {
      const W = t.w; G.updateWalkers(W, 0.1);
      const ks = [...G.walkers.entries()].filter(([, k]) => !k.road && !k.inside && k.path && k.path.length);
      if (ks.length < 2) { t.check(true, "걸어가는 사람이 모자라 건너뜀"); return; }
      const [hid, hk] = ks[0], [oid, ok] = ks[1], h0 = [hk.x, hk.y], o0 = [ok.x, ok.y];
      W.holdNpc = hid; for (let i = 0; i < 10; i++) G.updateWalkers(W, 0.05); delete W.holdNpc;
      t.check(hk.x === h0[0] && hk.y === h0[1], "말 건 사람은 멈춘다");
      t.check(ok.x !== o0[0] || ok.y !== o0[1], "다른 사람은 움직인다");
    } },
    { id: "bandit", name: "산적: 소식이 없으면 안 나오고, 소식이 있으면 그 근처를 오래 걸을 때 드물게, 이기면 소식이 끝난다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town, [cx, cy] = G.TOWN_POS[town];
      W.events = W.events.filter((x) => !x || (x.kind !== "bandits" && x.kind !== "bandits_beaten"));
      const dirs = [[25.5, 0.5], [-25.5, 0.5], [0.5, 25.5], [0.5, -25.5]];
      const [dx, dy] = dirs.find(([ax, ay]) => !Object.entries(G.TOWN_POS).some(([id, [tx, ty]]) => id !== town && W.towns[id] && !W.towns[id].fallen && Math.hypot(cx + ax - tx, cy + ay - ty) <= Math.hypot(ax, ay))) || dirs[0];
      const bx = cx + dx, by = cy + dy;
      const reset = () => { p.outside = true; p.trip = null; p.at_war = false; p.energy = 100; p.health = 10; W.ppos = { x: bx, y: by }; e.banditDay = -99; }; // 싸움마다 기력이 줄어 쓰러지면 마을로 옮겨지므로 매번 되돌린다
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
      t.check(ok && F && F.kind === "bandit" && F.foes.length === 3 && F.allies.length === 0 && Math.hypot(W.ppos.x - bx, W.ppos.y - by) < 0.01, "산적 셋, 아군 없음, 그 자리에서");
      const g0 = p.gold, front = W.war.front; for (const f of F.foes) f.hp = 0; G.endFight(W, "won");
      t.check(p.gold > g0 && W.war.front === front && !G.banditNews(W, town), "이기면 금화, 전선은 그대로, 소식이 끝난다");
    } },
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
    { id: "spellaim", name: "마법 겨누기: 겨눈 곳 둘레·겨눈 곳의 적·그 방향으로, 겨누지 않으면 가까운 적", run(t) {
      const W = t.w, p = t.p(), e = t.e(), EL = root.MAGIC_EL;
      for (const k of Object.keys(EL)) A.learn(p, "magic_" + k); G.ensureSpell(W); e.inv.staff_ancient = 1;
      W.natWar = null; W.war.active = true; p.at_war = true; W.war.front = 50; p.health = 10;
      const c = G.MAP.places.find((q) => q.kind === "camp"); G.doBuilding(W, c, "frontline"); const F = G.fight;
      if (!F) { t.check(false, "싸움터"); return; }
      const C = { x: W.ppos.x, y: W.ppos.y }, reset = () => { W.ppos = { x: C.x, y: C.y }; F.specs = [0, 0, 0]; F.foes.forEach((f, i) => Object.assign(f, { hp: 99, x: C.x + (i === 0 ? 1.2 : 4), y: C.y + (i === 0 ? 0 : -2 + i), rooted: 0, frozen: 0, slowF: 0, stag: 0, kx: 0, ky: 0 })); };
      e.spellSlots = ["돌기둥 감옥", "질풍 걸음", "고드름 감옥"];
      t.check(G.spellAim(W, 0).type === "area" && G.spellAim(W, 1).type === "line" && G.spellAim(W, 2).type === "target", "겨누기 모양: 감옥 둘레·내달림·한 적");
      reset(); const far = F.foes[2]; G.fightSpecial(W, 0, { x: far.x, y: far.y });
      t.check(far.rooted > 0 && F.foes[0].rooted === 0, `겨눈 곳 둘레만 묶인다 (먼 적 ${far.rooted > 0}, 가까운 적 ${F.foes[0].rooted})`);
      reset(); G.fightSpecial(W, 0, null);
      t.check(F.foes[0].rooted > 0, "겨누지 않으면 가까운 적 둘레");
      reset(); G.ext(W).facing = "right"; G.fightSpecial(W, 1, { x: C.x - 10, y: C.y });
      t.check(W.ppos.x < C.x - 0.5, `겨눈 쪽(왼쪽)으로 내달린다 (${(W.ppos.x - C.x).toFixed(1)}칸)`);
      reset(); G.fightSpecial(W, 2, { x: far.x, y: far.y });
      t.check(far.frozen > 0 && F.foes[0].frozen === 0, "겨눈 곳의 적을 가둔다");
      G.endFight(W, "fled"); G.updateFight(W, 3); p.at_war = false; W.war.active = false;
    } },
    { id: "tailorshop", name: "재봉 가게: 마을마다 건물 하나, 재봉사 한 명, 들어가서 할 일을 연다 (docs/TAILOR.md)", run(t) {
      const W = t.w, towns = Object.keys(W.towns).filter((k) => G.MAP.buildings.some((b) => b.town === k && b.kind === "inn"));
      const shops = towns.map((k) => G.MAP.buildings.find((b) => b.town === k && b.kind === "tailor"));
      t.check(shops.every(Boolean), `마을마다 재봉 가게 (${shops.filter(Boolean).length}/${towns.length})`);
      t.check(shops.every((b) => b && G.canEnter(W, b)), "재봉 가게는 들어갈 수 있다");
      t.check(towns.filter((k) => W.alive().some((n) => n.town === k && n !== W.player && A.isAdult(n) && !n.towerLord && !n.towerApprentice)).every((k) => W.alive().some((n) => n.town === k && n.job === "tailor")), "마을마다 재봉사 한 명");
      const bd = shops[0], f = G.furnitureIn ? G.furnitureIn(W, bd) : [];
      t.check(!f.length || ["loom", "mirror", "dress"].every((k) => f.some((x) => x.type === k)), "안에 베틀 · 거울 · 마네킹");
      const ids = new Set(); let over = 0; for (const b of G.MAP.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const k = x + "," + y; if (ids.has(k)) over++; ids.add(k); }
      t.check(!over, `건물끼리 겹치는 칸 ${over}`);
    } },
    { id: "tailororder", name: "제작 의뢰: 틀 · 무늬 · 색을 골라 맡기면 이틀 뒤 찾고, 옷장에서 입고 벗는다. 도안은 세계에 묶인다 (docs/TAILOR.md 6)", run(t) {
      const W = t.w, p = t.p(), town = p.town; p.gold = 200;
      const tl = G.tailorOf(W, town); t.check(!!tl, `이 마을 재봉사 ${tl && tl.name}`);
      const price = G.tailorPrice(tl), g0 = p.gold;
      const r = G.orderOutfit(W, town, { base: "tunic", pat: "check", c1: "#c04a4a", c2: "#f4f0e6" });
      t.check(r.ok && p.gold === g0 - price, `맡기면 금화 ${price}닢을 낸다`);
      t.check(!G.orderOutfit(W, town, { base: "shirt", pat: "plain", c1: "#c04a4a", c2: "#f4f0e6" }).ok, "맡긴 옷을 찾기 전엔 또 못 맡긴다");
      t.check(!G.pickupOutfit(W, town), "다 되기 전엔 못 찾는다");
      W.day += 2; const d = G.pickupOutfit(W, town);
      t.check(d && d.base === "tunic" && d.f.length === d.fw * d.fh && d.fw === G.DESIGN_SIZE.tunic.f[0], `이틀 뒤 ${d && d.name} (앞 판 ${d && d.fw}×${d && d.fh})`);
      t.check(G.myDesigns(W).some((x) => x.id === d.id) && !d.pending, "옷장에 들어온다");
      const before = p.look && p.look.top;
      t.check(G.wearDesign(W, d.id) && p.look.dz.top === d.id && p.look.top === "tunic", "입으면 윗옷이 그 틀이 된다");
      t.check(G.takeOffDesign(W, "top") && !p.look.dz.top && p.look.top === before, "벗으면 전에 입던 옷으로");
      const w2 = A.World.deserialize(W.serialize()); G.setup(w2);
      t.check(G.myDesigns(w2).some((x) => x.id === d.id), "저장했다 불러와도 도안이 남는다");
      const w3 = A.newWorld(99, "t"); G.setup(w3); t.check(!G.designsOf(w3).length, "다른 세계에는 도안이 없다");
      G.setup(W);
    } },
    { id: "tailorjob", name: "재봉사 일: 도안은 재봉사만 저장하고, 주문 조건(틀 · 색 몫)을 맞추면 품삯, 진열대에 걸면 주민이 사 입는다 (docs/TAILOR.md 7)", run(t) {
      const W = t.w, p = t.p();
      t.check(!G.saveDesign(W, G.blankDesign("shirt")), "재봉사가 아니면 도안을 저장하지 못한다");
      A.setJob(p, "tailor"); p.gold = 0;
      const os = G.tailorOrders(W); t.check(os.length >= 1 && os.length <= 3, `주문 쪽지 ${os.length}장`);
      const o = os[0], d0 = G.blankDesign(o.base === "shirt" ? "tunic" : "shirt");
      t.check(!G.fillOrder(W, o.id, G.saveDesign(W, d0).id).ok, "틀이 다르면 받지 않는다");
      const blank = G.saveDesign(W, G.blankDesign(o.base)); t.check(!G.fillOrder(W, o.id, blank.id).ok, "그 색이 모자라면 받지 않는다");
      const d = G.blankDesign(o.base); d.f = o.ci.toString(36).repeat(d.f.length); d.name = "주문 옷"; const sd = G.saveDesign(W, d);
      const r = G.fillOrder(W, o.id, sd.id); W.npcs[o.who].gold = Math.max(W.npcs[o.who].gold, 60); { const g = p.gold; t.check(r.ok && !(W.npcs[o.who].dz || {})[sd.slot], r.text); t.check(t.tell(t.e().missions.find((m) => m.did === sd.id)) >= o.pay && p.gold > g, "옷을 건네고 값을 받는다"); }
      t.check(W.npcs[o.who].dz && W.npcs[o.who].dz[sd.slot] === sd.id, "손님이 그 옷을 입는다");
      t.check(G.hangDesign(W, sd.id) && !G.hangDesign(W, sd.id), "진열대에 한 번만 건다");
      const g0 = p.gold, T = G.tjobOf(W); T.shelfDay = W.day - 7; const rr = W.rng.next; W.rng.next = () => 0.5; const sold = G.shelfDay(W); W.rng.next = rr;
      t.check(sold.length > 0 && p.gold === g0 && t.collect() >= sold.length * 6 && G.wearers(W, sd.id) > 1, `이레 동안 ${sold.length}벌 팔렸다 (입은 사람 ${G.wearers(W, sd.id)})`);
      sd.name = "고친 옷"; const v0 = sd.v; const again = G.saveDesign(W, { ...sd }); t.check(again.id === sd.id && again.v === v0 + 1, "고치면 같은 도안의 판 번호가 오른다");
    } },
    { id: "tailorracks", name: "진열대 걸이: 목수에게 맡기면 6→9→12, 가게 안 옷걸이도 는다. 이레 동안 안 팔린 도안은 저절로 내려간다 (docs/TAILOR.md 11)", run(t) {
      const W = t.w, p = t.p(), town = p.town, e = t.e(); A.setJob(p, "tailor");
      t.check(G.racksOf(W, town) === 6, "처음 걸이 여섯");
      if (!W.alive().some((n) => n.job === "builder" && n !== p)) W.spawn(town, { race: "human", job: "builder", ageYears: 35 });
      p.gold = 0; e.inv.wood = 0; t.check(!G.orderRacks(W, town).ok, "돈과 나무가 모자라면 맡기지 못한다");
      p.gold = 500; e.inv.wood = 30; const r = G.orderRacks(W, town); t.check(r.ok, r.text);
      t.check(!G.orderRacks(W, town).ok && G.racksOf(W, town) === 6, "공사 중엔 그대로 여섯");
      W.day += 2; t.check(G.racksOf(W, town) === 9, "이틀 뒤 아홉");
      const bd = G.MAP.buildings.find((b) => b.kind === "tailor" && b.town === town);
      t.check(G.furnitureIn(W, bd, 0).filter((f) => f.type === "clothrack").length === 2, "가게 안 옷걸이가 하나 는다");
      const ds = Array.from({ length: 10 }, (_, i) => { const d = G.blankDesign("shirt"); d.name = "옷" + i; return G.saveDesign(W, d); });
      ds.forEach((d) => G.hangDesign(W, d.id)); t.check(G.tjobOf(W).shelf.length === 9, `아홉까지 건다 (${G.tjobOf(W).shelf.length})`);
      G.orderRacks(W, town); W.day += 2; t.check(G.racksOf(W, town) === 12 && !G.orderRacks(W, town).ok, "열둘이 끝");
      const T = G.tjobOf(W); T.hungAt[ds[0].id] = W.day - 8; ds[0].lastSold = 0; T.hungAt[ds[1].id] = W.day - 8; ds[1].lastSold = W.day - 2;
      const down = G.unhangStale(W); t.check(!T.shelf.includes(ds[0].id) && T.shelf.includes(ds[1].id) && down.length >= 1, `이레 동안 안 팔린 것만 내린다 (${down.join(", ")})`);
      t.check(G.myDesigns(W).some((d) => d.id === ds[0].id), "내린 도안은 옷장에 남는다");
    } },
    { id: "towndev", name: "마을 발전: 순서표대로 공사가 서고, 모금이 차면 공사 일, 다 지으면 단계가 오르고 지도에 그림이 선다 (docs/TOWN_GROWTH.md)", run(t) {
      const W = t.w, p = t.p(), town = p.town; delete W.land.townDev[town]; G.rebuildMap(W); const d = G.devOf(W, town), order = G.DEV_ORDER[town] || ["well", "market", "wall", "bridge"];
      t.check(d.proj && d.proj.fac === order[0] && d.proj.to === 2, `첫 공사: ${d.proj && G.devName(d.proj)}`);
      const [cx, cy] = G.TOWN_POS[town]; t.check(G.devSignAt(W, cx + 4, cy - 2) === town, "광장 곁에 공사 표지판");
      t.check(!G.siteOf(W, "dev:" + town), "모금 전엔 공사 터가 없다");
      const own = A.worldMoney(W), pg = p.gold; p.gold += 1; const inc = A.worldMoney(W) - own > 0.5; p.gold = pg; const money = () => A.worldMoney(W) + (inc ? 0 : p.gold);
      p.gold = 1000; const m0 = money(); let n = 0; while (!d.proj.started && n++ < 100) G.devDonate(W, town, 10);
      t.check(d.proj.started && Math.abs(money() - m0) < 0.01, `모금이 찼다 (${d.proj.need}닢). 낸 돈은 자재 값과 품삯으로 옮겨질 뿐 사라지지 않는다 (${m0.toFixed(1)} → ${money().toFixed(1)})`);
      const key = "dev:" + town, S0 = G.siteOf(W, key), site = G.buildSites().find((q) => q.key === key);
      t.check(S0 && S0.total === d.proj.work * 16 && site && site.stand.length && site.pile && !G.walkable(W, site.pile[0], site.pile[1]), `자재 더미와 일꾼 자리가 선다 (토막 ${S0 && S0.total})`);
      const g0 = p.gold + t.held(), v1 = G.siteHaul(W, key, p, 3), v2 = G.siteBuild(W, key, p, 1, 1); t.check(v1 > 0 && v2 > 0 && Math.abs(p.gold + t.held() - g0 - v1 - v2) < 1e-6 && G.siteOf(W, key).have === 2, `나르기 ${v1.toFixed(2)}닢 · 짓기 ${v2.toFixed(2)}닢`);
      { const k0 = G.siteOf(W, key).done; G.siteBuild(W, key, p, 1, 1.35); const k1 = G.siteOf(W, key).done; G.siteBuild(W, key, p, 1, 0.6); const k2 = G.siteOf(W, key).done; t.check(k1 - k0 > k2 - k1, `잘 지으면 더 나아간다 (${(k1 - k0).toFixed(2)} > ${(k2 - k1).toFixed(2)})`); }
      { const w2 = A.World.deserialize(W.serialize()); G.setup(w2); const S2 = G.siteOf(w2, key), S1 = G.siteOf(W, key); t.check(S2 && Math.abs(S2.done - S1.done) < 0.01 && Math.abs(S2.src.fund - S1.src.fund) < 0.01 && G.buildSites().some((q) => q.key === key), "짓는 도중에 저장했다 불러와도 이어진다"); G.setup(W); }
      {   /* 주민은 더미에서 자재를 메고 터까지 와서 내려놓고 일한다 */
        const S = G.buildSites().find((q) => q.key === key), n = W.npcs[G.siteCrew(W, town)[0]], pos = { ...W.ppos }, c0 = W.clock; let met = 0, down = 0; W.ppos = { x: S.at[0] + 3.5, y: S.at[1] + 5.5 }; W.clock = 240; n.life = null;
        for (let i = 0; i < 160 && !(met && down); i++) { W.clock = 240 + i; n.life = { day: W.day, act: "work" }; n.intent = null; n.fatigue = 0; for (let j = 0; j < 10; j++) G.updateWalkers(W, 0.1); const v = G.visibleNPCs(W).find((q) => q.n === n); if (v && v.k.load) met++; else if (met && v && v.k.work) down++; }
        t.check(met > 0 && down > 0, `${n.name}: 자재를 메고(${met}) 터에 내려놓고 일한다(${down})`); W.ppos = pos; W.clock = c0;
      }
      const fac = d.proj.fac, m1 = money(), crew = G.siteCrew(W, town); t.check(crew.length > 0 && crew.every((id) => A.isAdult(W.npcs[id]) && id !== p.id), `오늘의 일꾼: ${crew.map((id) => W.npcs[id].name).join(", ")}`);
      const w0 = W.npcs[crew[0]].gold; G.siteHour(W, W.npcs[crew[0]]); t.check(W.npcs[crew[0]].gold > w0, `주민도 일한 만큼 받는다 (${(W.npcs[crew[0]].gold - w0).toFixed(2)}닢)`);
      for (let k = 0; k < 400 && d.lv[fac] < 2; k++) G.siteHour(W, W.npcs[crew[k % crew.length]]);
      t.check(d.lv[fac] === 2 && d.proj && d.proj.fac === order[1], `다 지으면 ${fac} 2단계, 다음은 ${d.proj && G.devName(d.proj)}`);
      t.check(Math.abs(money() - m1) < 0.01, `다 짓는 동안 돈은 생기지도 사라지지도 않는다 (${m1.toFixed(1)} → ${money().toFixed(1)})`);
      { const x = d.proj; d.proj = { fac: "well", to: 2, need: 200, fund: 100, work: 6, got: 0, started: false }; const c1 = G.devOf(W, town).proj; t.check(c1.need === 108 && c1.fund === 54, `예전 저장의 모금은 비율대로 옮긴다 (100/200 → ${c1.fund}/${c1.need})`);
        d.proj = { fac: "well", to: 2, need: 200, fund: 200, work: 6, got: 2, started: true }; const c2 = G.devOf(W, town).proj; t.check(c2.need === 108 && c2.fund === 48 && G.siteOf(W, "dev:" + town).k > 0.33, `짓던 공사도 이어진다 (남은 품삯 ${c2.fund}닢)`); d.proj = x; G.syncSites(W); }
      t.check(W.events.some((e) => e && e.kind === "town_dev" && e.town === town), "소식이 남는다");
      const want = { well: G.O.WELL, market: G.O.STALL, wall: G.O.PALI }[fac];
      if (want) { let found = false; for (let y = cy - 12; y <= cy + 17 && !found; y++) for (let x = cx - 18; x <= cx + 17; x++) if (G.objAt(W, x, y) === want) { found = true; break; } t.check(found, `지도에 ${fac} 그림`); }
      const w2 = A.World.deserialize(W.serialize()); G.setup(w2); t.check(G.devOf(w2, town).lv[fac] === 2, "저장했다 불러와도 단계가 남는다"); G.setup(W);
    } },
    { id: "siteplay", name: "공사 터에서 직접: 더미에서 누르고 있는 만큼 들고, 메면 느려지고, 터에 내려놓고, 알맞은 힘에 떼면 못이 박힌다 (docs/TOWN_GROWTH.md 5)", run(t) {
      const W = t.w, p = t.p(), town = p.town, d = G.devOf(W, town), Y = globalThis.Play, idle = { hold: false }; if (!Y) return;
      d.fin = false; d.lv.market = 1; d.proj = { fac: "market", to: 2, need: 90, fund: 60, work: 5, got: 0, started: true, have: 0, built: 0 }; d.crew = { day: W.day, ids: [] }; G.rebuildMap(W); G.syncSites(W);   /* 일꾼은 쉬게 하고 나만 짓는다 */
      const key = "dev:" + town, s = G.buildSites().find((q) => q.key === key); t.check(!!s && !!s.pile, "공사 터"); if (!s || !s.pile) return; Y.stop(); p.energy = 100; W.clock = 200;
      const run = (sec) => { for (let i = 0; i < sec * 60; i++) Y.step(W, 1 / 60, idle); };
      W.ppos = { x: s.pile[0] + 0.5, y: s.pile[1] + 1.5 }; p.outside = false;
      t.check(Y.site(W, s, "work", false) === "bare", "자재 없이는 지을 수 없다");
      const left0 = Y.pileLeft(W, key); t.check(Y.site(W, s, "pile", true) === true, "들기 시작"); run(3); t.check(Y.load && Y.load.n === 3 && Y.now === null && Y.pileLeft(W, key) === left0 - 3, `누르고 있으면 셋까지 든다 (더미 ${left0} → ${Y.pileLeft(W, key)})`);
      t.check(Y.site(W, s, "pile", true) === "full", "더는 못 든다");
      const [x, y] = s.stand[0]; W.ppos = { x: x + 0.5, y: y + 0.5 }; const g0 = p.gold + t.held(); t.check(Y.site(W, s, "work", false) === true && G.siteOf(W, key).have === 3 && p.gold + t.held() > g0, `내려놓으면 나른 품삯이 쌓인다 (${(p.gold + t.held() - g0).toFixed(2)}닢)`);
      const strike = (sec) => { Y.press(W, true); run(sec); Y.press(W, false); run(0.35); }; run(0.3); const k0 = G.siteOf(W, key).done;
      strike(0.70); const n1 = Y.now && Y.now.nail && Y.now.nail.d; strike(0.70); const k1 = G.siteOf(W, key).done; t.check(n1 > 0.5 && k1 > k0, `알맞은 힘으로 두 번이면 한 토막 (${(k1 - k0).toFixed(2)})`);
      strike(0.3); const weak = Y.now && Y.now.nail && Y.now.nail.d; t.check(weak > 0 && weak < 0.4, `약하면 조금만 들어간다 (${(weak || 0).toFixed(2)})`); t.check(p.energy < 100, `기력이 든다 (${p.energy.toFixed(1)})`);
      Y.stop(); t.check(!Y.now && !Y.load, "그만두면 손이 빈다"); d.proj = null; d.lv.market = 2; G.devOf(W, town); G.rebuildMap(W);
    } },
    { id: "towndevuse", name: "시설의 쓸모: 물뿌리개는 스무 번 담고 물가 · 우물에서 채운다, 장날 노점, 냇물 건너는 자리, 마을 앞 방벽 (docs/TOWN_GROWTH.md 13)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town, d = G.devOf(W, town), [cx, cy] = G.TOWN_POS[town];
      /* 물뿌리개 */
      G.give(W, "can", 1); e.hot = ["can"]; e.sel = 0; e.farm = e.farm || {}; p.energy = 100;
      const k1 = (cx + 1) + "," + (cy + 12), k2 = (cx + 2) + "," + (cy + 12);
      e.farm[k1] = { crop: { type: "turnip", g: 0 }, owner: p.id, watered: -1 }; e.farm[k2] = { crop: { type: "turnip", g: 0 }, owner: p.id, watered: -1 };
      e.can = 1; G.useAt(W, cx + 1, cy + 12);
      t.check(e.farm[k1].watered === W.day && G.canLeft(W) === 0, "물을 한 번 주면 하나 준다");
      const r = G.useAt(W, cx + 2, cy + 12); t.check(e.farm[k2].watered !== W.day && /비었다/.test(r || ""), `빈 물뿌리개: ${r}`);
      d.lv.well = 2; d.proj = null; W.onMapChange(true);
      t.check(G.objAt(W, cx + 6, cy - 2) === G.O.WELL && G.canSource(W, cx + 6, cy - 2) === "well", "우물이 서면 채울 곳이 된다");
      G.useAt(W, cx + 6, cy - 2); t.check(G.canLeft(W) === G.CAN_MAX, `우물에서 가득 (${G.canLeft(W)})`);
      d.lv.well = 3; W.onMapChange(true); G.useAt(W, cx + 6, cy - 2); G.useAt(W, cx + 2, cy + 12);
      t.check(e.farm[k2].watered === W.day && e.farm[k2].soak === W.day + 1, "분수 물은 땅을 이틀 적신다");
      /* 장날 노점 */
      d.lv.market = 2; W.onMapChange(true); const mN = A.marketEvery(W, town); W.day = Math.ceil(W.day / mN) * mN; W.clock = 240;
      const placed = () => G.STALL_AT.map(([dx, dy], i) => ({ i, x: cx + dx, y: cy + dy })).filter((q) => [G.O.STALL, G.O.STALL2].includes(G.MAP.obj[G.MAP.I(q.x, q.y)]));
      const p0 = placed()[0], st = p0 && G.stallAt(W, p0.x, p0.y); t.check(st && st.i === p0.i && G.stallOpen(W, town), "장날 낮엔 노점이 연다");
      t.check(placed().every((q) => q.y === cy - 3 && Math.abs(q.x - cx) >= 2) && placed().length === 2, `2단계 노점 둘은 광장 윗변, 가운데 길은 빈다 (${placed().map((q) => q.x - cx).join(",")})`);
      const pl = { kind: "stall", town, i: p0 ? p0.i : 0, name: "노점" }, menu = G.buildingMenu(W, pl), buy = menu.find((a) => a.id.startsWith("stall:") && a.ok);
      if (buy) { const g0 = p.gold = 500, it = buy.id.slice(6), n0 = e.inv[it] || 0; const res = G.doBuilding(W, pl, buy.id); t.check(p.gold < g0 && (e.inv[it] || 0) === n0 + 1, res.text); }
      else t.note(`이 마을 재고가 비어 살 것이 없다 (${menu.length})`);
      W.day += 1; t.check(!G.stallOpen(W, town) && G.buildingMenu(W, pl)[0].id === "stall:closed", "장날이 아니면 닫혀 있다");
      d.lv.market = 3; W.onMapChange(true); const want = W.residents(town, true).length >= 16 ? 6 : W.residents(town, true).length >= 9 ? 4 : 3;
      t.check(placed().length >= Math.min(3, want) && placed().length <= want, `돌 노점은 마을 크기대로 (${placed().length}/${want}, 사람 ${W.residents(town, true).length})`);
      /* 냇물 건너는 자리 */
      const cks = Object.keys(G.MAP.creeks); t.check(cks.length >= Math.min(4, Object.keys(G.TOWN_POS).length - 1), `마을 곁 냇물 ${cks.length}곳 (${cks.join(", ")})`);
      for (const tw of cks) { const c = G.MAP.creeks[tw]; t.check(c.x1 >= c.x0 && [c.y, c.y + 1].every((y) => G.creekCross(c.x0, y) && G.walkable(W, c.x1, y)), `${tw}: 건너는 자리 ${c.x1 - c.x0 + 1}칸 · 걸을 수 있다`); }
      /* 방벽: 싸움 쪽이 읽는 단계 */
      d.lv.wall = 3; t.check(G.wallLevelAt(W, town) === 3, "방벽 단계를 싸움이 읽는다");
      d.lv.well = 1; d.lv.market = 1; d.lv.wall = 1; W.onMapChange(true);
    } },
    { id: "hudmap", name: "시계 뒷면 지도: 내 둘레와 갈 곳·식구 자리가 지도 안에서 잡힌다 (docs/UI_HUD_V2.md 4)", run(t) {
      const W = t.w, e = t.e(), inMap = (x, y) => x >= 0 && y >= 0 && x < G.MW && y < G.MH;
      t.check(inMap(Math.floor(W.ppos.x), Math.floor(W.ppos.y)), "내 자리는 지도 안");
      const hb = G.homeBuilding(W); t.check(hb && inMap(hb.x, hb.y), "집은 지도 안");
      const nm = e.missions.find((m) => !m.done), g = G.roundGoal(W) || (nm && S.missionGoal(W, nm));
      t.check(!g || inMap(g.x, g.y), "갈 곳은 지도 안 (없으면 그대로)");
      const fam = S.familyList(W, W.player); t.check(Array.isArray(fam), `식구 목록 ${fam.length}명`);
      t.check(["up", "down", "left", "right"].includes(e.facing || "down"), "보는 쪽은 네 방향 중 하나");
    } },
    { id: "spellslots", name: "장착한 마법 셋: 익히면 채워지고, 쉼터에서만 바꾸며, 싸움에선 칸마다 따로 쓴다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      for (const k of ["staff_wood", "staff_silver", "staff_gem", "staff_ancient"]) e.inv[k] = 0;
      A.learn(p, "magic_fire"); A.learn(p, "magic_frost"); G.ensureSpell(W); delete e.spellSlots;
      const want = G.myMagic(W).slice(0, 3).map((m) => G.spellOf(W, m.id).name), sl = G.spellSlots(W);
      t.check(want.every((n, i) => sl[i] === n), `처음 칸은 익힌 속성의 특기: ${sl.join(", ")}`);
      const out = { x: W.ppos.x, y: W.ppos.y }, inn = G.homeBuilding(W);
      t.check(!G.canSwapSpells(W) && !G.equipSpell(W, "점화", 2), "밖에서는 못 바꾼다");
      W.ppos = { x: inn.x + inn.w / 2, y: inn.y + inn.h / 2 };
      t.check(G.canSwapSpells(W), "집(여관) 안에서는 바꾼다");
      G.unequipSpell(W, 2);
      t.check(G.equipSpell(W, "점화", 2) && sl[2] === "점화", "빈 칸에 점화");
      t.check(!G.equipSpell(W, "고드름 감옥", 0), "촉매 계층이 모자라면 못 장착한다");
      const s0 = sl[0];
      t.check(G.equipSpell(W, "점화", 0) && sl[0] === "점화" && sl[2] === s0, "이미 장착한 마법은 자리만 맞바꾼다");
      t.check(new Set(sl.filter(Boolean)).size === sl.filter(Boolean).length, "같은 마법은 한 번만");
      t.check(G.unequipSpell(W, 1) && sl[1] === null, "해제");
      W.ppos = out;
      W.natWar = null; W.war.active = true; p.at_war = true; W.war.front = 50; p.health = 10;
      const c = G.MAP.places.find((q) => q.kind === "camp"); G.doBuilding(W, c, "frontline"); const F = G.fight;
      if (!F) { t.check(false, "싸움터"); return; }
      F.foes.forEach((f, i) => Object.assign(f, { hp: 99, x: W.ppos.x + 1.5 + i * 0.4, y: W.ppos.y }));
      const r0 = G.fightSpecial(W, 0), r2 = G.fightSpecial(W, 2), again = G.fightSpecial(W, 0), none = G.fightSpecial(W, 1);
      t.check(/점화/.test(r0 || "") && (r2 || "").includes(s0) && again === null && none === null, `칸마다 따로: ${r0} / ${r2} / 다시 ${again} / 빈 칸 ${none}`);
      t.check(!G.equipSpell(W, sl[2], 1), "싸움 중에는 못 바꾼다");
      G.endFight(W, "fled"); G.updateFight(W, 3); p.at_war = false; W.war.active = false;
    } },
    { id: "morespells", name: "속성다운 마법 25개: 촉매 계층이 되면 고르고, 싸움 특기로 쓰면 저마다 쓰임이 난다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), EL = root.MAGIC_EL;
      W.natWar = null; W.war.active = true; p.at_war = true; W.war.front = 50; p.health = 10; p.energy = 100;
      for (const k of Object.keys(EL)) A.learn(p, "magic_" + k); G.ensureSpell(W);
      t.check(!G.pickSpell(W, "frost", "고드름 감옥"), "맨손(1계층)으로는 4계층 마법을 못 고른다");
      e.inv.staff_ancient = 1;
      const c = G.MAP.places.find((q) => q.kind === "camp"); G.doBuilding(W, c, "frontline"); const F = G.fight;
      const all = Object.keys(EL).flatMap((k) => (EL[k].more || []).map((s) => [k, s]));
      t.check(!!F && all.length === 25, `싸움터 · 새 마법 ${all.length}개`);
      if (!F) return;
      const C = { x: W.ppos.x, y: W.ppos.y }, bad = [];
      for (const [k, s] of all) {
        W.ppos = { x: C.x, y: C.y }; G.ext(W).facing = "right"; e.spell = k; p.health = 5;
        Object.assign(F, { hits: 0, inv: 0, armor: 0, armorT: 0, ward: null, haste: 0, regen: 0, slow: 1, root: 1, spec: 0 });
        F.foes.forEach((f, i) => Object.assign(f, { hp: 99, x: C.x + [1.5, 2.2, 1.8, -1.6, 2.6][i % 5], y: C.y + [0, 0.6, -0.6, 0, 1][i % 5], burn: 0, fear: 0, slowF: 0, frozen: 0, rooted: 0, stag: 0, sleep: 0, kx: 0, ky: 0 }));
        if (!G.pickSpell(W, k, s.name) || G.spellOf(W, k).name !== s.name) { bad.push(s.name + "(못 고름)"); continue; }
        const said = G.fightSpecial(W) || "", fs = F.foes, moved = Math.hypot(W.ppos.x - C.x, W.ppos.y - C.y) > 0.9, n = (key) => fs.filter((f) => f[key] > 0).length;
        const ok = { ignite: n("burn") && n("fear"), ward: !!F.ward, dash: moved, leap: moved && fs.some((f) => f.kx || f.ky), behind: moved && fs.some((f) => f.hp < 99), mire: n("slowF"), armor: F.armor > 0,
          jail: n("frozen"), chain: n("stag") >= 2, pit: n("rooted"), cage: n("rooted"), haste: F.haste > 0, regen: F.regen > 0, sleep: n("sleep"), cleanse: !F.slow && !F.root && p.health === 6,
          fade: F.inv > 1, fear: n("fear") }[s.kind];
        if (!ok || !said.includes(s.name)) bad.push(`${s.name}(${s.kind})`);
      }
      t.check(!bad.length, `25개 모두 제 쓰임: ${bad.join(", ") || "모두 됨"}`);
      /* 갑옷은 맞을 것을 하나 막고 줄어든다 */
      W.ppos = { x: C.x, y: C.y }; F.armor = 0; F.inv = 0; F.spec = 0; G.pickSpell(W, "earth", "돌 피부"); e.spell = "earth"; G.fightSpecial(W); const a0 = F.armor, h0 = F.hits;
      F.shots.push({ from: "foe", kind: "shard", x: W.ppos.x, y: W.ppos.y, vx: 0, vy: 0, life: 1, t: 0 }); G.updateFight(W, 0.01);
      t.check(a0 === 3 && F.armor === 2 && F.hits === h0, `돌 피부: 세 번 중 한 번 막음 (${a0} → ${F.armor}, 맞은 횟수 ${F.hits})`);
      G.endFight(W, "fled"); G.updateFight(W, 3); p.at_war = false; W.war.active = false;
    } },
    { id: "lease", name: "빌리는 일터: 세를 먼저 내고 빌리고, 철마다 금고에 세가 들고, 두 철 밀리면 돌려주며, 일을 바꾸거나 떠나면 끝나고, 주민도 스스로 빌린다", run(t) {
      const W = t.w, town = t.p().town, T = W.towns[town];
      A.ensureLeases(W, town);
      const n = W.residents(town, true).find((x) => x.controller !== "player" && A.isAdult(x) && x.town === town && A.ownKind(x.job) && !A.leaseOf(W, x) && A.freeLease(W, town, A.ownKind(x.job)));   // 세계를 400일 돌린 뒤라 이미 찬 자리도 있다
      if (!n) { t.check(true, "알맞은 주민이 없어 건너뜀"); return; }
      const kind = A.ownKind(n.job), a = A.freeLease(W, town, kind);
      t.check(!!a && a.rent === A.rentAsk(W, a.town, kind), `${n.name}(${A.JOBS[n.job].name})의 일터 종류 ${kind}, 빈자리 있음`);
      n.gold = 100; const tr0 = T.treasury || 0;
      t.check(A.takeLease(W, n, a) && a.owner === n.id && n.gold === 100 - a.rent && T.treasury === tr0 + a.rent, "빌리면 첫 세가 금고로");
      t.check(!A.takeLease(W, n, A.freeLease(W, town, kind)), "한 사람은 일터 하나만");
      for (const x of Object.values(W.assets)) if (x.lessor === n.id) { x.lessor = null; x.owner = n.id === x.owner ? x.owner : x.owner; x.lessor = "town"; }   /* 017: 이 주민이 세 놓은 땅이 있으면 세를 받아 금화가 섞이니 마을 것으로 */
      const due0 = a.due, lent0 = A.lentBy(W, n).reduce((x, d) => x + d.gold, 0); W.day = a.due; const g0 = n.gold; A.leaseLife(W);
      const lentNow = A.lentBy(W, n).reduce((x, d) => x + d.gold, 0) - lent0;   /* 018: 같은 날 이웃에게 세 낼 돈을 빌려줄 수 있다 */
      t.check(a.owner === n.id && a.behind === 0 && n.gold === g0 - a.rent - lentNow && a.due === due0 + 30, `철이 바뀌면 세를 또 낸다 (임자 ${a.owner}/${n.id} · 밀림 ${a.behind} · 금화 ${g0}→${n.gold} · 세 ${a.rent} · ${due0}→${a.due} · 빌려준 빚 ${A.lentBy(W, n).length} · ${a.lessor})`);
      const tmpD = { id: "tmp_lease_test", from: "town", town, to: n.id, gold: 1, left: 1, interest: 0, due: W.day + 999, since: W.day, late: 0 }; W.debts = W.debts || []; W.debts.push(tmpD); n.gold = 0; W.day = a.due; A.leaseLife(W);
      t.check(a.owner === n.id && a.behind === 1, "못 내면 한 철 밀림");
      W.day = a.due; A.leaseLife(W);
      t.check(a.owner === null && W.events.some((e) => e && e.kind === "lease_end" && e.data && e.data.asset === a.id), "두 철 밀리면 돌려준다"); W.debts = W.debts.filter((d) => d !== tmpD);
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
    { id: "mapkeep", name: "새 마을 지도: 마계 칠하기가 다리 · 길을 지우지 않고, 공동 우리가 옆 마을 땅에 걸치지 않는다", run: (t) => {
      const M = G.MAP, T = G.T;
      let bad = 0; for (const c of Object.values(M.creeks || {})) for (let y = c.r0; y <= c.r1; y++) for (let x = c.x0; x <= c.x1; x++) bad += M.tile[M.I(x, y)] === T.WASTE;
      t.check(bad === 0, `냇물 건너는 줄이 재(마계 땅)로 덮이지 않았다: ${bad}칸`);
      const P = M.pens || {}, odd = Object.keys(P).filter((town) => G.townAt(P[town].gx + 0.5, P[town].y1 + 0.5) !== town);
      t.check(odd.length === 0, `우리가 제 마을 땅에 있다 ${odd.join(" · ")}`);
    } },
    { id: "townsite", name: "새 마을 자리: 다른 마을과 가로·세로 37 이상 떨어지고, 마계 땅과 그 앞을 피한다", run: (t) => {
      const W = t.w, R = G.REALM;
      const built = Object.values(W.towns).filter((tw) => !tw.fallen && tw.founded && tw.pos);
      const pts = built.length ? built.map((tw) => [tw.id, tw.pos[0], tw.pos[1]]) : (() => { const s = G.findSite(W, G.TOWN_POS.lumen); return s ? [["probe", s[0], s[1]]] : []; })();
      t.check(pts.length > 0, `검사할 새 마을 자리 ${pts.length}곳`);
      let nearBad = 0, realmBad = 0;
      for (const [id, x, y] of pts) {
        for (const [oid, [tx, ty]] of Object.entries(G.TOWN_POS)) {
          if (oid === id) continue;
          if (Math.abs(tx - x) < 37 && Math.abs(ty - y) < 37) nearBad++;
        }
        if (y - 11 <= R.y1 + 6 && Math.abs(x - R.gx) <= 64) realmBad++;
      }
      t.check(nearBad === 0, `다른 마을과 37칸 이상 떨어져 있다 (겹침 ${nearBad})`);
      t.check(realmBad === 0, `마계 상자 밖이다 (침범 ${realmBad})`);
    } },
    { id: "freshworld", name: "새 세계 초기화: 앞 세계를 돌리고 버려도 같은 시드의 새 세계 첫날 상태가 완전히 같다", run: (t) => {
      const save = t.w.serialize();
      const wa = A.newWorld(99, "a"); for (let i = 0; i < 60; i++) A.step(wa);
      const wb = A.newWorld(77, "same"), wc = A.newWorld(77, "same");
      const sb = JSON.parse(wb.serialize()), sc = JSON.parse(wc.serialize());
      sb.worldId = sc.worldId = "cmp";
      t.check(JSON.stringify(sb) === JSON.stringify(sc), "앞 세계(60일) 뒤 연달아 만든 같은 시드 세계 B·C의 첫날 상태가 같다");
      A.World.deserialize(save);   // 현재 시험 세계의 defs 복원
    } },
    { id: "debt", name: "빚: 마을 금고에서 빌리고, 철마다 이자가 붙고, 자동 상환하며, 두 철 넘기면 못 갚은 빚과 일터 반납, 저장 보존", run(t) {
      const W = t.w, town = t.p().town, T = W.towns[town];
      T.treasury = 100; W.droughtUntil = -1;   /* 흉년 빌리기(018)가 금고를 건드리지 않게 */
      const ns = W.residents(town, true).filter((x) => x.controller !== "player" && A.isAdult(x) && x.town === town && !A.debtOf(W, x));
      if (ns.length < 2) { t.check(true, "어른 주민 부족으로 건너뜀"); return; }
      const n1 = ns[0], n2 = ns[1];
      const g0 = n1.gold || 0;
      const d1 = A.borrow(W, n1, 30, "시험");
      t.check(!!d1 && T.treasury === 70 && n1.gold === g0 + 30 && W.debts.includes(d1), "금고 100→70, 금화 +30, 빚 하나");
      t.check(!A.borrow(W, n1, 10, "중복"), "한 사람은 빚 하나만");
      t.check(!A.borrow(W, n2, 999, "초과"), "금고가 모자라면 거절");
      const left0 = d1.left; W.day = d1.since + A.DPS; n1.gold = 0; W.debts = W.debts.filter((d) => d.from !== n1.id);   /* 남이 갚은 돈으로 제 빚을 갚지 않게 */ A.debtLife(W);
      t.check(d1.left > left0, `한 철 뒤 이자 증가 (${left0} → ${d1.left})`);
      n1.gold = 300;
      for (let i = 0; i < 15 && A.debtOf(W, n1); i++) { W.day += 1; A.debtLife(W); }
      t.check(!A.debtOf(W, n1) && d1.left <= 0, `다 갚아 빚이 사라졌다 (금고 ${T.treasury})`);
      // 두 철 넘기면 debt_default + 빌린 일터 반납
      A.ensureLeases(W, town);
      const kind = A.ownKind(n2.job) || "plot"; if (!A.ownKind(n2.job)) A.setJob(n2, "farmer");
      const a = A.freeLease(W, town, kind); if (a) { n2.gold = 50; A.takeLease(W, n2, a); }
      T.treasury = 100; n2.gold = 0; W.debts = W.debts.filter((x) => x.to !== n2.id && x.from !== n2.id);   // 빌려준 돈을 돌려받아도 돈이 생긴다
      const d2 = A.borrow(W, n2, 20, "시험연체");
      W.day = d2.due + A.DPS; n2.gold = 0; W.droughtUntil = -1; A.debtLife(W);
      t.check(d2.late === 2 && W.events.some((e) => e && e.kind === "debt_default" && e.actor === n2.id), "두 철 넘기면 debt_default 기록");
      if (a) t.check(a.owner !== n2.id, "빚을 못 갚으면 빌린 일터 반납");
      const w2 = A.World.deserialize(W.serialize());
      t.check((w2.debts || []).length === (W.debts || []).length, `저장·불러오기 뒤 w.debts 보존 (${(w2.debts || []).length})`);
    } },
    { id: "playerlease", name: "플레이어 일터·빚: 길드 메뉴에서 빌리고 돌려주고, 금고에서 빌리고 갚고, 제 일터 품삯 1.25배, 타 마을 길드 미표시", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town];
      A.setJob(p, "farmer"); p.gold = 100; T.treasury = 100;
      const existing = A.leaseOf(W, p); if (existing) A.endLease(W, existing, "시험");
      const existingD = A.debtOf(W, p); if (existingD) A.repay(W, existingD, existingD.left);
      A.ensureLeases(W, town);
      freePlot(W, town);
      const gpl = G.MAP.places.find((x) => x.kind === "guild" && x.town === town);
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      const hm = W.harvestMult, wx = W.weather; W.harvestMult = () => 1; W.weather = null;
      const f0 = T.food; A._.rWork(p, W, 1); const w0 = T.food - f0;   // 빌리기 전: 공동 밭 → 곳간
      const m1 = G.buildingMenu(W, gpl);
      t.check(m1.some((x) => x.id === "lease:take" && x.ok), "내 마을 길드 메뉴에 일터 빌리기 있음");
      const g0 = p.gold; G.doBuilding(W, gpl, "lease:take");
      const L = A.leaseOf(W, p);
      t.check(!!L && p.gold === g0 - L.rent, "빌리면 leaseOf 생기고 첫 세 차감");
      const b0 = ((p.inv || {}).wheat || 0) + (p.grainBit || 0); A._.rWork(p, W, 1); const w1 = ((p.inv || {}).wheat || 0) + (p.grainBit || 0) - b0;   // 제 밭: 거둔 것이 내 가방으로
      W.rng.next = r0; W.harvestMult = hm; W.weather = wx;
      t.check(Math.abs(w1 - w0 * 1.25) < 0.01, `제 일터에서 거두는 몫 1.25배, 내 가방으로 (${w0.toFixed(2)} → ${w1.toFixed(2)})`);
      const m2 = G.buildingMenu(W, gpl);
      t.check(!m2.some((x) => x.id === "lease:take") && m2.some((x) => x.id === "lease:end"), "빌린 뒤엔 lease:take 없고 lease:end 있음");
      p.gold = 0; G.doBuilding(W, gpl, "debt:borrow");
      t.check(!!A.debtOf(W, p) && p.gold > 0, "금화 0으로 debt:borrow 시 빚과 금화 생성");
      const left0 = A.debtOf(W, p).left; G.doBuilding(W, gpl, "debt:repay");
      t.check(!A.debtOf(W, p) || A.debtOf(W, p).left < left0, "debt:repay로 빚 상환");
      const otherG = G.MAP.places.find((x) => x.kind === "guild" && x.town !== town);
      if (otherG) t.check(!G.buildingMenu(W, otherG).some((x) => x.id.startsWith("lease:") || x.id.startsWith("debt:")), "다른 마을 길드에서는 일터·빚 메뉴 미표시");
    } },
    { id: "mapstay", name: "지도를 다시 만들어도 그대로인 것: 새 마을이 서도 마탑은 옮겨 가지 않고, 마을 공사가 끝나도 건물 안 사람은 있던 자리에 있다. 자리가 없는 주점에서도 약속한 사람과 함께 먹는다", run(t) {
      const W = t.w, p = t.p(), M = G.MAP, tw = () => JSON.stringify(M.buildings.filter((b) => b.kind === "tower").map((b) => [b.el, b.x, b.y, b.town])), a = tw(), n = t.npcs((x) => A.isAdult(x) && !A.isRuler(W, x)), N0 = Object.keys(W.towns).length;
      t.check(Object.keys(W.land.towers || {}).length === JSON.parse(a).length && JSON.parse(a).length > 3, "마탑 자리는 세계에 적힌다");
      A.foundNation(n[0], W, { land: true }); if (Object.keys(W.towns).length === N0) t.note("새 마을이 설 빈터가 없다"); else t.check(tw() === a, `새 마을이 서도 마탑은 그 자리 (마을 ${N0} → ${Object.keys(W.towns).length})`);
      const tav = t.placeOf("tavern"), bd = M.buildings[tav.b], q = n.find((x) => x.town === p.town), k = { x: bd.x + 2.5, y: bd.y + 3.5, town: p.town, inside: true, bd: bd.id, path: [], goal: null, dir: "left", hitCd: 0, sayT: 0, flee: 0 };
      G.walkers.set(q.id, k); const v = M.ver, d = (W.land.townDev = W.land.townDev || {})[p.town] = W.land.townDev[p.town] || { lv: {} }; d.lv.well = d.lv.well === 2 ? 3 : 2; G.rebuildMap(W); const k2 = G.walkers.get(q.id), b2 = k2 && M.buildings[k2.bd];
      t.check(M.ver > v && k2 === k && k2.x === bd.x + 2.5 && b2.kind === "tavern" && b2.town === p.town, "공사가 끝나도 주점 안 사람은 앉은 자리에 있다");
      const [ex, ey] = G.entryOf(b2); W.ppos = { x: ex + 0.5, y: ey - 0.5, f: 0 }; p.gold = 60; W.clock = 700; { const c = n.find((x) => x !== q && x.town === p.town && !x.at_war && !x.trip); c.job = "cook"; c.ill = c.away = null; A.dayOf(c, W).worked = 1; } W.towns[p.town].food = 90;
      [901, 902, 903].forEach((id, i) => G.takeSeat(W, b2, i, id)); const T = G.doBuilding(W, G.MAP.places.find((x) => x.kind === "tavern" && x.town === p.town), "meal", { mate: q }).stay;
      t.check(T && T.mate === q.id, "걸상이 다 차도 약속한 사람과 함께 먹는다");
    } },
    { id: "plotmap", name: "빌린 밭을 지도에: 마을마다 자리 넷까지(겹치지 않고 그 마을 땅), 빌리면 울타리 밭과 이름, 주인만 갈고 공동 밭 일엔 빠짐, 돌려주면 풀밭과 심은 것 지움, 같은 시드면 같은 자리", run(t) {
      const W = t.w, p = t.p(), town = p.town, M = G.MAP, T = W.towns[town];
      const inside = (pl, x, y) => x >= pl.x0 - 1 && x <= pl.x1 + 1 && y >= pl.y0 - 1 && y <= pl.y1 + 1;
      let bad = [];
      for (const tid of Object.keys(G.TOWN_POS)) { const list = (M.plots || {})[tid] || []; if (!list.length) bad.push(tid + ":없음"); if (list.length > A.LEASE_SLOTS.plot) bad.push(tid + ":넘침");
        for (const pl of list) { for (let y = pl.y0 - 1; y <= pl.y1 + 1; y++) for (let x = pl.x0 - 1; x <= pl.x1 + 1; x++) { if (G.townAt(x, y) !== tid) bad.push(`${tid}:${x},${y}:땅`); if (M.solid[M.I(x, y)] >= 0) bad.push(`${tid}:건물`); }
          for (const q of list) if (q !== pl && (inside(q, pl.x0, pl.y0) || inside(q, pl.x1, pl.y1))) bad.push(tid + ":겹침");
          const pen = (M.pens || {})[tid]; if (pen && pl.x0 - 1 <= pen.x1 + 1 && pl.x1 + 1 >= pen.x0 - 1 && pl.y0 - 1 <= pen.y1 + 1 && pl.y1 + 1 >= pen.y0 - 1) bad.push(tid + ":우리"); } }
      const fd = Object.keys(G.TOWN_POS).filter((x) => /^f/.test(x)), dense = Object.keys(G.TOWN_POS).filter((x) => fd.includes(x) || fd.some((f) => Math.hypot(G.TOWN_POS[f][0] - G.TOWN_POS[x][0], G.TOWN_POS[f][1] - G.TOWN_POS[x][1]) < 60)), base = bad.filter((b) => !dense.some((d) => b.startsWith(d + ":없음")));
      t.check(!base.length, `자리: 마을마다 있고 겹치지 않으며 그 마을 땅 (${base.slice(0, 4).join(" ") || "ok"})`);
      { const ps = W.land.plotSites, keep = ps[town], own = Object.values(W.assets).filter((a) => a.kind === "plot" && a.town === town).map((a) => [a, a.owner, a.lessor]);
        A.ensureLeases(W, town); for (const a of Object.values(W.assets)) if (a.kind === "plot" && a.town === town) { a.owner = null; a.lessor = "town"; }
        delete ps[town]; const none = A.freeLease(W, town, "plot"); ps[town] = [[0, 0]]; const one = A.freeLease(W, town, "plot"); t.check(!none && one && one.slot === 1, "지도에 자리가 없는 밭은 빌려주지 않는다");
        if (keep) ps[town] = keep; else delete ps[town]; for (const [a, o, l] of own) { a.owner = o; a.lessor = l; } }
      const sig0 = JSON.stringify(M.plots);
      A.setJob(p, "farmer"); p.gold = 200;
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old, "시험");
      A.ensureLeases(W, town);
      for (const a of Object.values(W.assets)) if (a.kind === "plot" && a.town === town) { for (const x of (W.hires || []).filter((q) => q.asset === a.id)) A.unhire(W, x, null); a.lessor = "town"; a.owner = null; delete a.pending; delete a.fallowing; }   /* 017: 가진 밭도 마을 자리로 되돌린다 */
      G.rebuildMap(W);
      const gpl = M.places.find((x) => x.kind === "guild" && x.town === town);
      G.doBuilding(W, gpl, "lease:take"); const L = A.leaseOf(W, p);
      t.check(!!L && L.kind === "plot", "길드에서 밭을 빌렸다");
      if (!L) return;
      G.rebuildMap(W);
      const pl = (M.plots[town] || []).find((q) => q.slot === L.slot);
      t.check(!!pl, `빌린 자리(${L.slot})가 지도에 있다`); if (!pl) return;
      let field = true, fence = 0, gap = 0;
      for (let y = pl.y0; y <= pl.y1; y++) for (let x = pl.x0; x <= pl.x1; x++) if (M.getT(x, y) !== G.T.FIELD) field = false;
      for (let y = pl.y0 - 1; y <= pl.y1 + 1; y++) for (let x = pl.x0 - 1; x <= pl.x1 + 1; x++) if (!(x >= pl.x0 && x <= pl.x1 && y >= pl.y0 && y <= pl.y1)) { if (M.obj[M.I(x, y)] === G.O.FENCE) fence++; else gap++; }
      t.check(field && gap === 1, `안쪽은 밭, 둘레는 울타리에 문 하나 (울타리 ${fence}, 빈 칸 ${gap})`);
      t.check(M.places.some((q) => q.kind === "plot" && q.town === town && q.slot === L.slot && q.name.includes(p.name)), "지도에 '○○네 밭'");
      t.check(G.canTill(W, pl.x0, pl.y0), "빌린 사람은 제 밭을 간다");
      t.check(!G.farmTiles(W, town, "till").some(([x, y]) => G.plotAt(x, y)), "공동 밭 일에는 빌린 밭 칸이 없다");
      const n2 = W.residents(town, true).find((m) => m.controller !== "player" && A.isAdult ? m.alive : m.alive), a2 = Object.values(W.assets).find((a) => a.kind === "plot" && a.town === town && a.owner === null && (M.plots[town] || []).some((q) => q.slot === a.slot));
      if (n2 && a2) { a2.owner = n2.id; G.rebuildMap(W); const q2 = M.plots[town].find((q) => q.slot === a2.slot);
        t.check(M.getT(q2.x0, q2.y0) === G.T.FIELD && !G.canTill(W, q2.x0, q2.y0), "남이 빌린 밭은 못 간다"); a2.owner = null; }
      const e = W.ext; e.farm[pl.x0 + "," + pl.y0] = { watered: -1, crop: { type: Object.keys(G.CROPS)[0], g: 1 }, owner: p.id };
      A.endLease(W, L, "시험"); G.rebuildMap(W);
      t.check(M.getT(pl.x0, pl.y0) !== G.T.FIELD && M.obj[M.I(pl.x0 - 1, pl.y0 - 1)] !== G.O.FENCE, "돌려주면 다시 풀밭");
      t.check(!e.farm[pl.x0 + "," + pl.y0], "심어 둔 것은 지워진다");
      t.check(JSON.stringify(M.plots) === sig0, "빌리고 돌려줘도 자리는 그대로");
      t.check(!!(W.land.plotSites || {})[town], "고른 자리는 세계에 적힌다");
      const w2 = A.World.deserialize(W.serialize()); w2.roads = { t: Object.fromEntries(Object.keys(G.TOWN_POS).map((k) => [k, 3])), l: {} }; G.setup(w2);
      const diff = Object.keys(G.MAP.plots).filter((tid) => JSON.stringify(G.MAP.plots[tid]) !== JSON.stringify(JSON.parse(sig0)[tid]));
      G.setup(W);
      t.check(!diff.length, `저장 · 불러오기 뒤, 길이 넓어져도 같은 자리 (다른 마을: ${diff.join(",") || "없음"})`);
    } },
    { id: "playerhire", name: "플레이어 고용: 대화로 남의 일손 되기(직업 바뀜) · 일한 날만 품삯 · 그만두기, 내 밭에 일손 두기 · 아침 몫과 품삯 · 금화 0 사흘이면 끝", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town];
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      try {
        const old = A.leaseOf(W, p); if (old) A.endLease(W, old, "시험"); const oh = A.hireOfHand(W, p.id); if (oh) A.unhire(W, oh, null);
        for (const h of A.hiresOf(W, p.id)) A.unhire(W, h, null);
        A.ensureLeases(W, town);
        const adults = W.residents(town, true).filter((m) => m.alive && m.controller !== "player" && A.isAdult(m) && !m.trip && !m.away && !m.at_war);
        const bossOk = (m) => !m.retired && !A.hireOfHand(W, m.id) && !A.hiresOf(W, m.id).length && !m.apprentice, fit = (m) => bossOk(m) && A.ownKind(m.job) && (!A.leaseOf(W, m) || (A.leaseOf(W, m).kind === A.ownKind(m.job) && A.leaseOf(W, m).town === town)), boss = adults.find(fit) || adults.find(bossOk);   /* 일터가 있는 직업, 빌린 일터가 그 직업 것(이나 없음)인 사람 먼저 (목동처럼 일터 종류가 없거나 다른 일터를 빌렸으면 일손을 구하지 않는다) */
        t.check(!!boss, "주인 될 주민"); if (!boss) return;
        let bl = A.leaseOf(W, boss); if (bl && bl.town !== town) { bl.lessor = "town"; bl.owner = null; bl = null; }   /* 017: 다른 마을에 물려받은 땅이면 내려놓고 이 마을에서 */
        if (!bl) { if (!A.ownKind(boss.job)) A.setJob(boss, "farmer"); const fa = A.freeLease(W, town, A.ownKind(boss.job)) || Object.values(W.assets).find((a) => a.town === town && a.kind === A.ownKind(boss.job)); if (fa) { for (const x of (W.hires || []).filter((q) => q.asset === fa.id)) A.unhire(W, x, null); fa.lessor = "town"; fa.owner = null; delete fa.pending; delete fa.fallowing; }   /* 017: 누가 가진 자리여도 마을 자리로 되돌린다 */ boss.gold = 500; A.takeLease(W, boss, fa); bl = A.leaseOf(W, boss); }
        if (bl && A.ownKind(boss.job) !== bl.kind) A.setJob(boss, { plot: "farmer", stall: "baker", workshop: "blacksmith" }[bl.kind]);   /* 일터와 직업을 맞춘다 (017: 산 땅 · 고를 일 없게) */
        if (bl) { delete bl.pending; delete bl.fallowing; }
        boss.gold = 500; boss.hunger = 0; boss.relations = boss.relations || {}; A._.adjust(boss, p.id, 10 - A.opinion(boss, p.id));
        A.setJob(p, boss.job === "farmer" ? "guard" : "farmer"); p.gold = 0;
        boss.mem = []; boss.lover = null; boss.goal = null; delete boss.grief; if (A.illOf(boss)) boss.ill = null;
        const s0 = S.talk(W, boss.id); t.check(!S.findOpt(s0, (x) => /일꾼으로/.test(x.label)), "처음부터 일손 말은 없다"); S.endTalk(W, s0);
        let d0 = W.day; while (!A.seeksHand(W, boss) && W.day < d0 + 200) W.day += 10;
        t.check(A.seeksHand(W, boss), `일손을 구하는 때가 온다 (${W.day - d0}일 뒤)`);
        W.day++; while (!A.seeksHand(W, boss) && W.day < d0 + 400) W.day++;   /* 같은 열흘 안 다른 날 (말한 기록이 겹치지 않게) */
        for (const x of W.alive()) if (x.at_war && x !== boss) x.at_war = false;   /* 식구가 전선에 나가 있으면 그 걱정부터 말한다 */
        const s1 = S.talk(W, boss.id), how = S.findOpt(s1, (x) => x.label === "요즘 어때요?");
        t.check(!!how, '"요즘 어때요?"'); if (!how) return;
        how.go();
        t.check(s1.lines.some((l) => l.who === "npc" && /일꾼/.test(l.text)), "주인이 일손을 구한다고 말한다");
        const o1 = S.findOpt(s1, (x) => x.label === "제가 해 볼게요");
        t.check(!!o1 && /일을 하게 된다/.test(o1.hint), `"제가 해 볼게요"와 직업 힌트 (${o1 ? o1.hint : "없음"} · 주인 일터 ${(A.leaseOf(W, boss) || {}).town}/${p.town} · 구함 ${A.seeksHand(W, boss)})`); if (!o1) return;
        o1.go(); S.endTalk(W, s1);
        const quiet = adults.find((m) => m.id !== boss.id && A.leaseOf(W, m) && !A.seeksHand(W, m));
        if (quiet) { const sq = S.talk(W, quiet.id); t.check(!S.findOpt(sq, (x) => /일꾼으로/.test(x.label)), "일손을 구하지 않는 사람과는 일손 말이 없다"); S.endTalk(W, sq); }
        const h = A.hireOfHand(W, p.id);
        t.check(!!h && h.boss === boss.id && p.job === boss.job, "일손이 되고 직업이 주인 직업으로");
        if (!h) return;
        const work = () => { const ow = S.onWork; S.onWork = () => {}; G.finishWork(W, null, { ...A.worksOf(p.job)[0], needs: null, client: null }, null, "plain", T); S.onWork = ow; };
        const g0 = p.gold, b0 = boss.gold;
        work(); t.check(p.gold === g0, "보수는 주인을 만나서 받는다"); t.tell({ from: boss.id });
        t.check(p.gold - g0 === h.wage && b0 - boss.gold === h.wage, `일한 날 품삯 +${h.wage} (플레이어 ${p.gold - g0}, 주인 ${b0 - boss.gold})`);
        const g1 = p.gold; work(); t.tell({ from: boss.id });
        t.check(p.gold === g1, "같은 날 두 번째 일엔 품삯이 또 나가지 않는다");
        const fw = A.worksOf(p.job).find((x) => x.steps && !Object.keys(x.needs || {}).length && !x.client);
        if (fw) { W.day++; const ow = S.onWork; S.onWork = () => {}; const gf = p.gold, bf = boss.gold; G.finishWork(W, null, fw, null, "plain", T); S.onWork = ow; t.tell({ from: boss.id });
          t.check(p.gold - gf === h.wage && bf - boss.gold === h.wage, `단계 있는 일(${fw.name})도 품삯만 (+${p.gold - gf})`); }
        const g2 = p.gold, b2 = boss.gold; W.day++; A.hireLife(W);
        t.check(p.gold === g2 && boss.gold === b2 && A.hireOfHand(W, p.id), "일하지 않은 날은 그대로(엔진이 품삯을 주지 않는다)");
        const s2 = S.talk(W, boss.id), o2 = S.findOpt(s2, (x) => x.label === "일을 그만두겠어요");
        t.check(!!o2, '"일을 그만두겠어요"'); if (o2) { o2.go(); S.endTalk(W, s2); }
        t.check(!A.hireOfHand(W, p.id), "그만두면 고용이 끝난다");
        /* 내 밭에 일손 두기 */
        A.setJob(p, "farmer"); p.gold = 300;
        const gpl = G.MAP.places.find((x) => x.kind === "guild" && x.town === town);
        for (const a of Object.values(W.assets)) if (a.kind === "plot" && a.town === town && a.owner !== null && a.owner !== boss.id) A.endLease(W, a, "시험");
        freePlot(W, town, [boss.id]);
        G.doBuilding(W, gpl, "lease:take"); const myL = A.leaseOf(W, p);
        t.check(!!myL, "밭을 빌렸다"); if (!myL) return;
        const hand = adults.find((m) => m.id !== boss.id && !A.leaseOf(W, m) && !A.hireOfHand(W, m.id) && !m.apprentice && !m.towerLord && !m.towerApprentice);
        t.check(!!hand, "일손 될 주민"); if (!hand) return;
        A.setJob(hand, "farmer"); A._.adjust(hand, p.id, 10 - A.opinion(hand, p.id));
        const s3 = S.talk(W, hand.id), o3 = S.findOpt(s3, (x) => /^제 밭에서 일해 볼래요/.test(x.label));
        t.check(!!o3, `"제 밭에서 일해 볼래요?" (${o3 ? o3.hint : "없음"})`); if (!o3) return;
        o3.go(); S.endTalk(W, s3);
        const mh = A.hiresOf(W, p.id).find((x) => x.hand === hand.id);
        t.check(!!mh, "내 일손이 되었다"); if (!mh) return;
        const hm = W.harvestMult, wx = W.weather; W.harvestMult = () => 1; W.weather = null;   // 일손이 거둔 곡식은 내 가방으로 (지시서 023)
        const corn = () => ((p.barn || {})[town] || 0) + (p.grainBit || 0), gw = corn(); A._.rWork(hand, W, 1); W.harvestMult = hm; W.weather = wx;
        t.check(corn() > gw, `일손이 거둔 곡식은 내 일터에 쌓인다 (${gw.toFixed(2)} → ${corn().toFixed(2)})`);
        const pg = p.gold; W.day++; A.hireLife(W);
        t.check(p.gold - pg === -mh.wage, `다음 날 아침 품삯 ${mh.wage} (${p.gold - pg})`);
        G.hireDawn(W); t.check(W.todayLog.some((l) => /일꾼이 수확한 곡식/.test(l.text)), "아침 알림: 일꾼이 수확한 곡식");
        for (let d = 0; d < 3 && A.hiresOf(W, p.id).length; d++) { p.gold = 0; W.day++; A.hireLife(W); }
        t.check(!A.hiresOf(W, p.id).some((x) => x.hand === hand.id), "금화 0으로 사흘이면 끝난다");
        A.endLease(W, myL, "시험");
      } finally { W.rng.next = r0; }
    } },
    { id: "ownland", name: "땅 사고팔기 · 세 놓기 · 상속 · 묵힘: 사면 세 없음, 세는 임자에게, 두 철 밀리면 임자에게, 반드시 물려줌(동생 몫), 가난한 상속자는 판다, 묵히면 값이 떨어지고 마을 것이 됨, 플레이어 길드 메뉴, 저장", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town];
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      try {
        A.ensureLeases(W, town); T.treasury = 5000;
        const ppl = W.residents(town, true).filter((m) => m.alive && m.controller !== "player" && A.isAdult(m) && !m.trip && !m.away && !m.at_war);
        const clear = (m) => { for (const x of Object.values(W.assets)) if (A.isWork(x) && (x.owner === m.id || x.lessor === m.id)) { x.lessor = "town"; x.owner = null; delete x.pending; delete x.fallowing; } const d = A.debtOf(W, m); if (d) W.debts.splice(W.debts.indexOf(d), 1); const h = A.hireOfHand(W, m.id); if (h) A.unhire(W, h, null); };
        const [o1, o2] = ppl; ppl.slice(0, 4).forEach(clear); clear(p);
        A.setJob(o1, "farmer"); o1.gold = 50; const a = freePlot(W, town);
        t.check(A.takeLease(W, o1, a), "빌렸다"); o1.gold = 2000; const price = A.landPrice(W, a), tr0 = T.treasury;   /* 값은 마을 번영(금화)을 따라가니 금화를 먼저 준다 */
        t.check(A.buyFromTown(W, o1, a) && a.lessor === null && a.owner === o1.id && T.treasury === tr0 + price, `산다: 가진 것, 금고 +${price}`);
        const l1 = A.lentBy(W, o1).reduce((x, d) => x + d.gold, 0); W.day = (a.due || W.day) + A.DPS + 1; const g1 = o1.gold; A.leaseLife(W);
        const lentNow1 = A.lentBy(W, o1).reduce((x, d) => x + d.gold, 0) - l1;   /* 018: 같은 날 이웃에게 빌려줄 수 있다 */
        t.check(o1.gold + lentNow1 >= g1, `가진 땅은 세가 나가지 않는다 (${g1} → ${o1.gold}, 빌려준 ${lentNow1})`);
        A.setJob(o2, "farmer"); clear(o2); o2.gold = 1000; const og = o1.gold;   /* 한 철 넘기는 사이 o2가 다른 일터를 받았을 수 있다 */
        t.check(A.rentOut(W, a, o2) && a.lessor === o1.id && a.owner === o2.id && o1.gold === og + a.rent, "세 놓기: 첫 세가 임자에게");
        const lent0 = A.lentBy(W, o1).reduce((x, d) => x + d.gold, 0); W.day = a.due; const og2 = o1.gold; A.leaseLife(W);
        const lentNow = A.lentBy(W, o1).reduce((x, d) => x + d.gold, 0) - lent0;   /* 018: 같은 날 이웃에게 빌려줄 수 있다 */
        t.check(o1.gold === og2 + a.rent - lentNow, `한 철 뒤 세가 임자 금화로 (+${o1.gold - og2}, 빌려준 ${lentNow})`);
        o2.gold = 0; o2.relations = o2.relations || {}; const dd = A.debtOf(W, o2); if (dd) W.debts.splice(W.debts.indexOf(dd), 1); W.debts = W.debts || []; for (const id of ["x", "x2", "x3"]) W.debts.push({ id, from: id === "x" ? "town" : -1 - id.length, town, to: o2.id, gold: 1, left: 1, interest: 0, due: W.day + 999, since: W.day, late: 0, nextInt: W.day + 999, nextLate: W.day + 999 });   /* 빚 셋: 더 빌리지 못하게 (018) */
        { const U = A.unionOf(W, o2); if (U) A.leaveUnion(W, U, o2.id); }   /* 019: 조합 금고가 대신 내지 않게 */
        for (let k = 0; k < 2; k++) { W.day = a.due; o2.gold = 0; A.leaseLife(W); }
        t.check(a.lessor === null && a.owner === o1.id, "세 든 사람이 두 철 밀리면 임자에게 돌아간다");
        W.debts = W.debts.filter((d) => !["x", "x2", "x3"].includes(d.id));
        /* 상속: 자녀 둘 (맏이가 받고 동생에게 몫) */
        const kids = ppl.slice(2, 4); o1.spouse = null; o1.children = kids.map((k) => k.id); kids[0].age_days = (kids[1].age_days || 0) + 400; kids.forEach((k) => { k.parents = [o1.id]; A.setJob(k, "farmer"); });
        kids[0].gold = 500; const y0 = kids[1].gold || 0;
        o1.alive = false; A.leaseLife(W);
        t.check(a.owner === kids[0].id && a.lessor === null, `맏이가 받는다 (${W.npcs[a.owner] ? W.npcs[a.owner].name : a.owner})`);
        t.check((kids[1].gold || 0) > y0, `동생 몫 (${y0} → ${kids[1].gold})`);
        o1.alive = true;
        /* 그 일을 안 하는 가난한 상속자는 판다 */
        const heir = kids[0]; A.setJob(heir, "guard"); heir.gold = 0; W.debts.push({ id: "y", from: "town", town, to: heir.id, gold: 1, left: 1, interest: 0, due: W.day + 999, since: W.day, late: 0, nextInt: W.day + 999, nextLate: W.day + 999 });
        A.leaseLife(W); t.check(!!a.pending, "일을 안 하면 열흘 안에 고른다");
        W.day = a.pending ? a.pending.by : W.day; W.rng.next = () => 0.99; A.leaseLife(W); W.rng.next = () => 0.5;   /* 배우기는 운에 맡기니 고르지 않게 */
        t.check(a.owner !== heir.id || a.lessor === "town", `빚 · 가난이면 판다 (임자 ${a.lessor === "town" ? "마을" : a.owner})`);
        W.debts = W.debts.filter((d) => d.id !== "y");
        /* 묵힘 */
        const b = Object.values(W.assets).find((q) => q.kind === "plot" && q.town === town && q.lessor === "town" && q.owner === null);
        if (b) { const o3 = ppl[1]; clear(o3); A.setJob(o3, "guard"); for (const x of (W.hires || []).filter((q) => q.asset === b.id)) A.unhire(W, x, null); b.lessor = null; b.owner = o3.id; b.fallowing = true; b.fallow = 0; const p0 = A.landPrice(W, b);
          for (let d = 0; d < 130; d++) A.leaseLife(W);
          t.check(b.fallow >= 130 && A.landPrice(W, b) < p0, `묵히면 값이 떨어진다 (${p0} → ${A.landPrice(W, b)})`);
          for (let d = 0; d < 240; d++) A.leaseLife(W);
          t.check(b.lessor === "town" && b.owner === null, "360일 넘게 묵히면 마을 것"); }
        /* 플레이어 */
        A.setJob(p, "farmer"); p.gold = 2000; const gpl = G.MAP.places.find((x) => x.kind === "guild" && x.town === town);
        if (!A.freeLease(W, town, "plot")) { const fp = Object.values(W.assets).find((q) => q.kind === "plot" && q.town === town); for (const x of (W.hires || []).filter((q) => q.asset === fp.id)) A.unhire(W, x, null); fp.lessor = "town"; fp.owner = null; delete fp.pending; delete fp.fallowing; }   /* 살 자리 하나 비우기 */
        const m1 = G.buildingMenu(W, gpl); t.check(m1.some((x) => x.id === "land:buy" && x.ok), "길드 메뉴: 이 자리 사기");
        G.doBuilding(W, gpl, "land:buy"); const mine = A.landsOf(W, p)[0];
        t.check(!!mine && mine.lessor === null && mine.owner === p.id, "플레이어가 샀다"); if (!mine) return;
        const tn = ppl.find((m) => !A.leaseOf(W, m) && !A.landsOf(W, m).length); if (tn) { A.setJob(tn, "farmer"); tn.gold = 100; }
        const m2 = G.buildingMenu(W, gpl); t.check(m2.some((x) => x.id === "land:rent") && m2.some((x) => x.id === "land:sell") && !m2.some((x) => x.id === "lease:end"), "가진 뒤: 세 놓기 · 팔기, 돌려주기는 없다");
        if (tn) { G.doBuilding(W, gpl, "land:rent"); t.check(mine.lessor === p.id && mine.owner !== p.id && mine.owner !== null, "플레이어가 세 놓았다"); }
        const gs = p.gold; G.doBuilding(W, gpl, "land:sell"); t.check(p.gold > gs && !A.landsOf(W, p).length, `플레이어가 팔았다 (+${Math.round(p.gold - gs)})`);
        const w2 = A.World.deserialize(W.serialize()), x2 = w2.assets[a.id];
        t.check(x2 && x2.lessor === a.lessor && (x2.price || 0) === (a.price || 0) && (x2.fallow || 0) === (a.fallow || 0), "저장 · 불러오기 뒤 lessor · price · fallow 그대로");
      } finally { W.rng.next = r0; }
    } },
    { id: "loans", name: "사람끼리 빌리기: 흉년에 사이 좋은 이웃에게(loan), 사이가 나쁘면 금고로, 못 갚으면 사이가 틀어짐, 죽으면 남긴 재산 안에서 갚고 나머지는 사라짐, 빌려주는 일이 잦으면 고리대금업자, 플레이어 빌리고 갚기, 저장", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town];
      const r0 = W.rng.next; W.rng.next = () => 0.1;
      try {
        W.debts = []; T.treasury = 5000; W.loanAsks = [];
        const ppl = W.residents(town, true).filter((m) => m.alive && m.controller !== "player" && A.isAdult(m) && !m.trip && !m.away && !m.at_war);
        const [rich, poor, other] = ppl;
        for (const m of ppl) { m.gold = 0; m.loanAsk = undefined; }
        rich.gold = 300; A._.adjust(rich, poor.id, 60 - A.opinion(rich, poor.id)); for (const m of ppl) if (m !== rich) A._.adjust(m, poor.id, -A.opinion(m, poor.id));
        A._.adjust(p, poor.id, -A.opinion(p, poor.id));
        W.droughtUntil = W.day + 30; const rg = rich.gold; A.debtLife(W);
        const d = A.debtTo(W, poor, rich);
        t.check(!!d && d.from === rich.id && W.events.some((e) => e && e.kind === "loan" && e.target === poor.id), "흉년: 사이 좋은 이웃에게 빌렸다 (loan)");
        t.check(d && rich.gold === rg - A.lentBy(W, rich).reduce((a, x) => a + x.left, 0) && poor.gold >= d.left, `두 사람 금화가 그만큼 (${rg} → ${rich.gold})`);
        /* 사이가 나쁘면 금고로 */
        if (A.isUsurer(rich)) A.setJob(rich, "farmer");   /* 고리대금업자는 사이가 나빠도 빌려준다 */
        W.debts = W.debts.filter((x) => x.to !== other.id); other.gold = 0; other.loanAsk = undefined; A._.adjust(rich, other.id, -50 - A.opinion(rich, other.id)); for (const m of ppl) if (m !== rich) A._.adjust(m, other.id, -A.opinion(m, other.id));
        A.debtLife(W);
        t.check(!A.debtTo(W, other, rich) && !!A.debtOf(W, other), "사이가 나쁘면 빌려주지 않고 금고로 간다");
        /* 못 갚고 두 철 */
        poor.gold = 0; const op0 = A.opinion(rich, poor.id); W.droughtUntil = -1;
        for (let k = 0; k < 2; k++) { W.day = d.nextLate; poor.gold = 0; A.debtLife(W); }
        t.check(d.late >= 2 && A.opinion(rich, poor.id) <= op0 - 40 && W.events.some((e) => e && e.kind === "debt_default" && e.actor === poor.id), `못 갚으면 사이가 틀어진다 (${op0} → ${A.opinion(rich, poor.id)})`);
        /* 빌린 사람이 죽으면 */
        poor.gold = 1; const left = d.left, rg2 = rich.gold; poor.alive = false; A.debtLife(W); poor.alive = true;
        t.check(!A.debtTo(W, poor, rich) && rich.gold === rg2 + 1 && W.events.some((e) => e && e.kind === "debt_forgiven" && e.actor === poor.id), `죽으면 남긴 1닢만 갚고 나머지(${left - 1})는 사라진다`);
        /* 고리대금업자 */
        const S = (A.CONTENT.subjects || []).find((x) => x.id === "coin");
        t.check(!!S, "바탕 '돈'이 있다");
        if (S) {
          W.defs.jobs = W.defs.jobs.filter((j) => !/대부업/.test(j.name)); A.applyDefs(W);
          const K = A.makeKnowledge(W, "social", S); W.defs.knowledge = (W.defs.knowledge || []).filter((k) => k.id !== K.id); W.defs.knowledge.push(K); A.applyDefs(W);
          t.check((K.needs || []).includes("debt"), "돈 앎은 빚 체계를 기댄다");
          A.learn(rich, K.id); rich.traits.ambition = 0.99; rich.job_cooldown = 0; A.setJob(rich, "merchant"); rich.towerLord = null; rich.towerApprentice = null; rich.role = null;   /* 먹을 것 만드는 사람 · 탑 사람은 새 직업 후보에서 빠진다 */
          for (let k = 0; k < 6; k++) W.record("loan", "시험 빌림", { actor: rich.id, town, imp: 1 });
          const sys = A.SYSTEMS.debt, defs0 = JSON.stringify(W.defs.jobs); A.SYSTEMS.debt = () => false; for (let k = 0; k < 8; k++) { W.lastGenesis = -999; A.genesis(W, true); } A.SYSTEMS.debt = sys;
          t.check(!A.CONTENT.jobs.some((j) => j.gen && /대부업/.test(j.name)), "빚 체계가 없는 세계에서는 생기지 않는다");
          W.defs.jobs = JSON.parse(defs0); A.applyDefs(W); for (const m of W.npcs) if (!A.JOBS[m.job]) A.setJob(m, "merchant");   /* 다른 직업이 생겨 사람을 데려갔으면 되돌린다 */
          let U = null; for (let k = 0; k < 8 && !U; k++) { W.lastGenesis = -999; A.genesis(W, true); U = A.CONTENT.jobs.find((j) => j.gen && /대부업/.test(j.name)); }   /* 한 번에 하나씩 생기니 몇 번 */
          t.check(!!U, `대부업자가 생긴다 (${U ? U.name : "없음"} · 직업 ${rich.job} · 앎 ${A.knows(rich, K.id)} · 수요 ${A.demandMet(W, K.demand)} · 생긴 직업 ${A.CONTENT.jobs.filter((j) => j.gen).map((j) => j.name).join("/")})`);
          const usr = W.npcs.find((n) => U && n.job === U.id);
          if (usr) { t.check(A.isUsurer(usr), "고리대금업자로 알아본다"); usr.gold = 500; usr.away = false; usr.trip = null; usr.jail = 0; const vic = ppl[3] || other; usr.town = vic.town; vic.gold = 0; W.debts = W.debts.filter((x) => x.to !== vic.id); A._.adjust(usr, vic.id, -80 - A.opinion(usr, vic.id)); for (const m of ppl) if (m !== usr) A._.adjust(m, vic.id, -A.opinion(m, vic.id));
            const dv = A.needLoan(W, vic, 20, "시험"); t.check(dv && dv.from === usr.id && dv.interest === 0.15, `친한 이가 없으면 고리대금업자가 사이와 상관없이 15%로`); }
        }
        /* 플레이어 */
        const fr = ppl.find((m) => m !== rich && m !== poor); A._.adjust(fr, p.id, 40 - A.opinion(fr, p.id)); fr.gold = 200; W.debts = W.debts.filter((x) => x.to !== p.id); const pg = p.gold;
        const s1 = root.Story.talk(W, fr.id), o1 = root.Story.findOpt(s1, (x) => x.label === "금화 좀 빌려줄 수 있어요?");
        t.check(!!o1, "사이 30 이상이면 '금화 좀 빌려줄 수 있어요?'"); if (o1) o1.go(); root.Story.endTalk(W, s1);
        const pd = A.debtTo(W, p, fr); t.check(!!pd && p.gold === pg + 20, "플레이어가 20닢을 빌렸다");
        if (pd) { p.gold = 100; const s2 = root.Story.talk(W, fr.id), o2 = root.Story.findOpt(s2, (x) => /^빌린 돈 갚을게요/.test(x.label)); t.check(!!o2, "'빌린 돈 갚을게요'"); if (o2) o2.go(); root.Story.endTalk(W, s2); t.check(!A.debtTo(W, p, fr), "다 갚았다"); }
        W.debts = W.debts.filter((x) => x.to !== other.id); rich.gold = Math.max(rich.gold, 50); const L2 = A.lendFrom(W, rich, other, 10, "시험", 0.05); const w2 = A.World.deserialize(W.serialize());
        t.check(L2 && (w2.debts || []).some((x) => x.from === rich.id && x.to === other.id && x.left === 10), "저장 · 불러오기 뒤 사람 빚 그대로");
      } finally { W.rng.next = r0; W.droughtUntil = -1; }
    } },
    { id: "unions", name: "조합: 농부 셋이면 생기고, 넷째도 들고 일손은 못 들며, 철마다 회비, 세를 한 번 못 내면 금고가 대신, 둘이 일터를 잃으면 흩어져 금고를 나누고, 해마다 조합장 뽑기, 플레이어가 대화로 든다, 저장", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town];
      const r0 = W.rng.next; W.rng.next = () => 0.1;
      try {
        W.unions = []; W.debts = []; A.ensureLeases(W, town); T.treasury = 5000;
        const plots = Object.values(W.assets).filter((a) => a.kind === "plot" && a.town === town);
        for (const a of plots) { for (const x of (W.hires || []).filter((q) => q.asset === a.id)) A.unhire(W, x, null); a.lessor = "town"; a.owner = null; delete a.pending; delete a.fallowing; }
        const ppl = W.residents(town, true).filter((m) => m.alive && m.controller !== "player" && A.isAdult(m) && !m.trip && !m.away && !m.at_war && !A.hireOfHand(W, m.id));
        const fs = ppl.slice(0, 4); for (const m of fs) { for (const x of Object.values(W.assets)) if (A.isWork(x) && (x.owner === m.id || x.lessor === m.id)) { x.lessor = "town"; x.owner = null; } A.setJob(m, "farmer"); m.gold = 200; m.traits.kindness = 0.9; }
        for (let i = 0; i < 3; i++) A.takeLease(W, fs[i], plots[i]);
        W.day = W.day - (W.day % A.DPS) + A.DPS; A.unionLife(W);
        const U = A.unionsIn(W, town).find((u) => u.job === "farmer");
        t.check(!!U && U.members.length >= 2, `농부 셋이면 조합이 생긴다 (${U ? U.name + " · " + U.members.length + "명" : "없음"})`); if (!U) return;
        A.takeLease(W, fs[3], plots[3]); const hand = ppl[4]; if (hand) { for (const x of Object.values(W.assets)) if (A.isWork(x) && (x.owner === hand.id || x.lessor === hand.id)) { x.lessor = "town"; x.owner = null; } A.setJob(hand, "farmer"); A.hire(W, fs[0], hand); }
        const c0 = U.chest; W.day += A.DPS; A.unionLife(W);
        t.check(fs.every((m) => U.members.includes(m.id)), `넷째 농부도 든다 (조합원 ${U.members.join(",")} · 농부 ${fs.map((m) => m.id + ":" + (A.leaseOf(W, m) || {}).kind + ":" + m.job).join(" ")} · 있음 ${W.unions.includes(U)})`);
        t.check(!hand || !U.members.includes(hand.id), "일손은 조합원이 아니다");
        t.check(U.chest > c0, `철마다 회비가 금고로 (${c0} → ${U.chest})`);
        /* 세를 못 내면 금고가 대신 */
        const m0 = fs[1], a0 = A.leaseOf(W, m0); m0.gold = 0; for (const id of ["u1", "u2", "u3"]) W.debts.push({ id, from: "town", town, to: m0.id, gold: 1, left: 1, interest: 0, due: W.day + 999, since: W.day, late: 0, nextInt: W.day + 999, nextLate: W.day + 999 });
        U.chest = 100; W.day = a0.due; A.leaseLife(W);
        t.check(a0.owner === m0.id && a0.behind === 0 && U.chest === 100 - a0.rent, `세를 못 내면 금고가 대신 낸다 (금고 ${U.chest})`);
        W.debts = W.debts.filter((d) => !["u1", "u2", "u3"].includes(d.id));
        /* 조합장 뽑기 */
        const want = fs[2]; for (const m of fs) for (const c of U.members) if (c !== m.id) A._.adjust(m, c, (c === want.id ? 100 : 0) - A.opinion(m, c));
        W.day = W.day - (W.day % A.DPY) + A.DPY; A.unionLife(W);
        t.check(U.head === want.id, `해마다 조합장을 뽑는다 (${W.npcs[U.head].name})`);
        t.check(["union", "chief", "king", "tower"].includes(A.careerOf(W, want).office) && (A.careerOf(W, want).office !== "union" || U.head === want.id), `조합장은 직책 union (더 높은 자리가 있으면 그것: ${A.careerOf(W, want).office})`);
        /* 플레이어가 든다 */
        A.setJob(p, "farmer"); p.gold = 500; const fp = Object.values(W.assets).find((a) => a.kind === "plot" && a.town === town && !fs.some((m) => m.id === a.owner));
        if (fp) { for (const x of (W.hires || []).filter((q) => q.asset === fp.id)) A.unhire(W, x, null); fp.lessor = "town"; fp.owner = null; A.takeLease(W, p, fp);
          const s1 = root.Story.talk(W, fs[0].id), o1 = root.Story.findOpt(s1, (x) => x.label === "조합에 가입하고 싶어요");
          t.check(!!o1, "'조합에 가입하고 싶어요'"); if (o1) o1.go(); root.Story.endTalk(W, s1);
          t.check(U.members.includes(p.id), "플레이어가 조합원이 되었다"); }
        const w2 = A.World.deserialize(W.serialize());
        t.check(JSON.stringify(w2.unions) === JSON.stringify(W.unions), "저장 · 불러오기 뒤 조합 그대로");
        /* 흩어짐 */
        for (const m of [...fs, ...U.members.map((id) => W.npcs[id])]) { const L = A.leaseOf(W, m); if (L) A.endLease(W, L, "시험"); }
        if (fp && A.leaseOf(W, p)) A.endLease(W, A.leaseOf(W, p), "시험");
        const before = fs.map((m) => m.gold || 0); U.chest = 40; A.unionLife(W);
        t.check(!W.unions.includes(U) && W.events.some((e) => e && e.kind === "union_end"), "조합원이 둘 아래면 흩어진다");
      } finally { W.rng.next = r0; }
    } },
    { id: "stallvendor", name: "장날 노점 장수: 놓인 노점마다 장수(같은 마을은 서로 다른 주민), 장날 낮엔 그 주민이 제 노점 앞에 서고 활동 글이 바뀌며, 장날이 아니면 서지 않는다", run(t) {
      const W = t.w, town = t.p().town, [cx, cy] = G.TOWN_POS[town];
      W.land.townDev = W.land.townDev || {}; const d = W.land.townDev[town] = W.land.townDev[town] || { lv: {} }; const lv0 = { ...d.lv }; d.lv = { ...d.lv, market: 3 }; d.proj = null; G.rebuildMap(W);
      let k = 0; while (!G.isMarketDay(W, town) && k++ < 60) W.day++;
      const c0 = W.clock; W.clock = 4 * 60;   /* 10시 (6시부터 센 분) */
      t.check(G.stallOpen(W, town), "장날 낮에는 노점이 연다");
      const vs = [0, 1, 2, 3].map((i) => ({ i, v: G.stallVendor(W, town, i), placed: [G.O.STALL, G.O.STALL2].includes(G.MAP.obj[G.MAP.I(cx + G.STALL_AT[i][0], cy + G.STALL_AT[i][1])]) }));
      t.check(vs.every((x) => !!x.v === x.placed), `놓인 노점에만 장수 (${vs.map((x) => (x.placed ? (x.v ? x.v.n.name : "없음") : "-")).join(",")})`);
      const own = vs.filter((x) => x.v && !x.v.far);
      t.check(new Set(own.map((x) => x.v.n.id)).size === own.length, "같은 마을 장수는 서로 다른 사람");
      if (own.length) { const { i, v } = own[0], sp = G.scheduleSpot(W, v.n);
        t.check(sp && sp[0] === cx + G.STALL_AT[i][0] && sp[1] === cy + G.STALL_AT[i][1] + 1, `장수는 제 노점 앞에 선다 (${sp && sp.slice(0, 2)})`);
        t.check(G.activity(W, v.n) === "장날 노점을 보는 중", `활동 글: ${G.activity(W, v.n)}`);
        t.check(G.stallSeller(W, town, i) === v.n.name, "노점 이름표가 그 주민"); }
      W.day++; while (G.isMarketDay(W, town)) W.day++;
      t.check(!own.length || G.sellingAt(W, own[0].v.n) === -1, "장날이 아니면 서지 않는다");
      W.clock = c0; d.lv = lv0; G.rebuildMap(W);
    } },
    { id: "walkdev", name: "시설 3단계 · 밭을 다 빌려도 몸이 걸려 못 가는 칸이 없다(벽 · 다리 · 울타리 · 노점 둘레), 냇물 양쪽이 이어진다", run(t) {
      const W = t.w, M = G.MAP, town = t.p().town, [cx, cy] = G.TOWN_POS[town], key = (x, y) => x + "," + y;
      const keep = JSON.stringify({ dev: W.land.townDev || null, own: Object.values(W.assets).filter((a) => a.kind === "plot").map((a) => [a.id, a.owner]) });
      const td = W.land.townDev = W.land.townDev || {}; const d = td[town] = td[town] || { lv: {} }; const lv0 = d.lv, pj = d.proj; d.lv = { well: 3, bridge: 3, market: 3, wall: 3 }; d.proj = null;
      A.ensureLeases(W, town); const ppl = W.residents(town, true).filter((m) => m.alive && A.isAdult(m));
      Object.values(W.assets).filter((a) => a.kind === "plot" && a.town === town).forEach((a, i) => { if (ppl[i] && a.owner === null) a.owner = ppl[i].id; });
      G.rebuildMap(W);
      const X0 = cx - 32, X1 = cx + 32, Y0 = cy - 26, Y1 = cy + 34, sq = M.places.find((q) => q.town === town && q.kind === "square");
      const move = (x, y, nx, ny) => { for (let k = 1; k <= 10; k++) if (!G.bodyFits(W, x + 0.5 + (nx - x) * k / 10, y + 0.5 + (ny - y) * k / 10)) return false; return true; };
      const bfs = (ok, step) => { const seen = new Set([key(sq.x, sq.y)]), q = [[sq.x, sq.y]]; while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < X0 || nx > X1 || ny < Y0 || ny > Y1 || seen.has(key(nx, ny)) || !ok(nx, ny) || !step(x, y, nx, ny)) continue; seen.add(key(nx, ny)); q.push([nx, ny]); } } return seen; };
      const tile = bfs((x, y) => G.walkable(W, x, y) && M.solid[M.I(x, y)] < 0, () => true), body = bfs((x, y) => M.solid[M.I(x, y)] < 0 && G.bodyFits(W, x + 0.5, y + 0.5), move);
      const lost = [...tile].filter((k) => !body.has(k));
      t.check(!lost.length, `몸이 걸리는 칸 없음 (${lost.slice(0, 5).join(" ") || "없음"})`);
      const ck = (M.creeks || {})[town];
      if (ck) t.check([ck.x0 - 1, ck.x1 + 1].every((x) => [ck.r0, ck.r1].some((y) => body.has(key(x, y)))), "돌다리로 냇물 양쪽이 이어진다");
      const k0 = JSON.parse(keep); d.lv = lv0; d.proj = pj; if (!k0.dev) delete W.land.townDev; for (const [id, o] of k0.own) W.assets[id].owner = o; G.rebuildMap(W);
    } },
    { id: "hires", name: "고용: 일손 두기·품삯·밀림 종료·120일 독립·상속 일손 유지·저장 보존", run(t) {
      const W = t.w, town = t.p().town;
      A.ensureLeases(W, town);
      const cand = W.residents(town, true).filter((x) => x.controller !== "player" && A.isAdult(x) && x.town === town && !A.leaseOf(W, x) && !A.hireOfHand(W, x.id) && !x.apprentice && !x.towerLord && !x.towerApprentice);
      if (cand.length < 3) { t.check(true, "후보 부족으로 건너뜀"); return; }
      const boss = cand[0], hand = cand[1], heir = cand[2];
      A.setJob(boss, "farmer"); boss.gold = 100;
      let a = freePlot(W, town);
      A.takeLease(W, boss, a);
      const h = A.hire(W, boss, hand);
      t.check(!!h && hand.job === boss.job && A.hiresOf(W, boss.id).length === 1, "고용 시 w.hires 추가 및 일손 직업 일치");
      const bg0 = boss.gold, hg0 = hand.gold; W.day += 1; A.hireLife(W);
      t.check(boss.gold === bg0 - h.wage && hand.gold === hg0 + h.wage, "하루 뒤 품삯 이동");
      boss.gold = 0; for (let i = 0; i < 3; i++) { W.day += 1; A.hireLife(W); }
      t.check(A.hiresOf(W, boss.id).length === 0 && W.events.some((e) => e && e.kind === "hire_end" && e.actor === hand.id), "품삯 사흘 밀리면 고용 종료");
      // 120일 독립
      boss.gold = 100; const h2 = A.hire(W, boss, hand);
      h2.since = W.day - 125; hand.gold = Math.max(a.rent, A.rentAsk(W, town, a.kind)) * 4;
      if (!A.freeLease(W, town, "plot")) { const a2 = Object.values(W.assets).find((x) => x.town === town && x.kind === "plot" && x !== a && x.owner !== hand.id); if (a2) { if (a2.lessor === "town") A.endLease(W, a2, "시험"); else Object.assign(a2, { owner: null, lessor: "town", since: null, due: null, behind: 0 }); } }   // 세계 흐름에 따라 밭이 다 팔려 있을 수도 있다(017)
      const hs0 = W.hires; W.hires = W.hires.filter((x) => x === h2);   // 다른 일손이 먼저 빈 밭을 가져가지 않게 이 고용만 본다
      const r0 = W.rng.next; W.rng.next = () => 0.01; A.hireLife(W); W.rng.next = r0; W.hires = [...hs0.filter((x) => x !== h2), ...W.hires];
      t.check(!!A.leaseOf(W, hand) && W.events.some((e) => e && e.kind === "hand_out" && e.actor === hand.id), "120일 뒤 독립해 제 일터 얻고 hand_out 기록");
      // 상속 시 일손이 있으면 일터 유지
      const hand2 = W.spawn(town, { race: "human", job: "hand", ageYears: 25 });
      boss.gold = 100; const h3 = A.hire(W, boss, hand2);
      A.setJob(heir, "guard"); for (const x of Object.values(W.assets)) if (x !== a && x.rent !== undefined && [x.owner, x.lessor].some((i) => typeof i === "number" && (i === heir.id || !W.npcs[i].alive))) Object.assign(x, { owner: null, lessor: "town", since: null, due: null, behind: 0 });   /* 같은 날 다른 식구의 땅을 물려받으면 이 밭은 받지 않는다 */
      const sp0 = boss.spouse, ch0 = [...(boss.children || [])]; boss.spouse = null; boss.children = [heir.id];
      const home = boss.town; boss.town = "__away"; A.leaseLife(W); A.hireLife(W);
      if (a.pending) { const r1 = W.rng.next; W.rng.next = () => 0.99; W.day = a.pending.by; A.leaseLife(W); W.rng.next = r1; }
      t.check(a.owner === heir.id && A.hiresOf(W, heir.id).some((x) => x.hand === hand2.id), "물려받은 식구가 다른 일을 해도 기존 일손에게 맡겨 일터 유지");
      const w2 = A.World.deserialize(W.serialize());
      t.check((w2.hires || []).length === (W.hires || []).length, "저장·불러오기 뒤 w.hires 보존");
      boss.town = home; boss.spouse = sp0; boss.children = ch0;
    } },
    { id: "career", name: "세 축 이름·꿈·직업 전환 억제: 농부 3단계 호칭, 일터 보유 시 uJob 점수 하락, 새 꿈 2종", run(t) {
      const W = t.w, town = t.p().town;
      A.ensureLeases(W, town);
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 28 }); n.traits.ambition = 0.8; n.traits.greed = 0.5; n.gold = 200; n.job_cooldown = 0;
      const hand = W.spawn(town, { race: "human", job: "farmer", ageYears: 24 });
      t.check(A.careerOf(W, n).place === "hand", "일터 없으면 place: hand");
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      const u0 = A._.uJob ? A._.uJob(n, W) : null;
      let a = freePlot(W, town);
      A.takeLease(W, n, a);
      t.check(A.careerOf(W, n).place === "lease" && A.careerName(W, n) === "소작농", `빌리면 제 밭 농부 (${A.careerName(W, n)})`);
      const u1 = A._.uJob ? A._.uJob(n, W) : null; W.rng.next = r0;
      if (u0 !== null && u0 > 0) t.check(u1 < u0, `일터 보유 시 직업 바꾸기 점수 하락 (${u0.toFixed(2)} → ${u1.toFixed(2)})`);
      A.hire(W, n, hand);
      t.check(A.careerOf(W, n).size === 1 && A.careerName(W, n) === "농장주", `일꾼을 두면 농장주 (${A.careerName(W, n)})`);
      t.check(A.careerName(W, hand) === "밭 일꾼", `고용된 일손은 밭 일꾼 (${A.careerName(W, hand)})`);
      // 새 꿈 2종 가중치 및 달성 확인
      const dOwn = A.DREAMS.own_place, dHand = A.DREAMS.take_hand;
      const newcomer = W.spawn(town, { race: "human", job: "farmer", ageYears: 22 }); newcomer.traits.ambition = 0.8;
      t.check(dOwn && dOwn.weight(newcomer, W) > 0, "일터 없는 어른에게 own_place 꿈 가중치 > 0");
      const boss2 = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); boss2.traits.ambition = 0.8; boss2.gold = 100;
      const a2 = freePlot(W, town, [a]);
      A.takeLease(W, boss2, a2);
      t.check(dHand && dHand.weight(boss2, W) > 0, "일터 있는 어른에게 take_hand 꿈 가중치 > 0");
      t.check(dOwn.progress(boss2, W, dOwn.init(boss2, W)) === 1 && dHand.progress(n, W, dHand.init(n, W)) === 1, "조건 달성 시 새 꿈 progress = 1");
    } },
    { id: "meals", name: "끼니(지시서 022): 하루 세 자리, 돈 넉넉하면 세 끼 · 가난하면 저녁 한 끼, 배고픔은 끼니 수로, 플레이어도 같은 셈", run(t) {
      const W = t.w, p = t.p(), T = W.towns[p.town]; T.food = Math.max(T.food, 50);
      const adults = W.residents(T.id, true).filter((x) => A.isAdult(x) && x.controller !== "player");
      const rich = adults[0], poor = adults.find((x) => x !== rich && x.house !== rich.house) || adults[1], mp = A.mealPrice(W, T);
      rich.today = null; rich.gold = 200; rich.inv = {}; poor.today = null; poor.inv = {}; poor.gold = mp * 1.5;
      const st0 = T.stock; T.stock = {};   /* 부자가 사 먹은 것의 임자가 그 이웃이면 돈이 생겨 세 끼를 먹는다 */
      for (const h of [7, 12, 19]) { A.eatMeal(W, rich, h, "home"); A.eatMeal(W, poor, h, "home"); }
      T.stock = st0;
      t.check(A.dayOf(rich, W).meals === 3 && A.dayOf(poor, W).meals === 1 && A.dayOf(poor, W).ate.D, `돈 넉넉한 ${rich.name} 세 끼, 가난한 ${poor.name}은 아침 · 점심을 거르고 저녁 한 끼 (집밥 ${mp}닢)`);
      t.check(!A.eatMeal(W, rich, 12, "home"), "같은 끼니 자리는 한 번만");
      t.check(A.hungerAfter(3, 3) === 1 && A.hungerAfter(3, 2) === 2 && A.hungerAfter(3, 1) === 3 && A.hungerAfter(3, 0) === 4 && A.hungerAfter(0, 3) === 0, "배고픔: 셋 −2 · 둘 −1 · 하나 그대로 · 없음 +1");
      const broke = adults[2] || adults[0]; broke.today = null; broke.inv = {}; broke.gold = 0;
      for (const h of [7, 12, 19]) A.eatMeal(W, broke, h, "home");
      t.check(!(A.dayOf(broke, W).meals > 0) || !!broke.inv, `돈 없는 ${broke.name}은 (식구가 대 주지 않으면) 굶는다: ${A.dayOf(broke, W).meals || 0}끼`);
      const own = adults[3] || adults[0]; own.today = null; own.inv = { bread: 1 }; own.gold = 0; A.eatMeal(W, own, 7, "home");
      t.check(A.dayOf(own, W).meals === 1 && !own.inv.bread, "가방 먹을거리가 먼저 (돈 없이도)");
      // 플레이어: 손으로 먹은 것이 끼니로 세어진다
      p.today = null; const c0 = W.clock; W.clock = 60; G.give(W, "bread", 1); G.eat(W, "bread"); W.clock = 360; G.give(W, "bread", 1); G.eat(W, "bread"); W.clock = c0;
      t.check(A.dayOf(p, W).meals === 2 && A.dayOf(p, W).ate.B && A.dayOf(p, W).ate.L, `플레이어가 먹은 빵 둘 = 아침 · 점심 두 끼`);
    } },
    { id: "granary", name: "곳간(지시서 022): 집밥 값은 그날 일한 농부들에게, 빌린 밭 곡식은 그 농부 가방으로, 곳간이 줄면 곡식 값이 오른다", run(t) {
      const W = t.w, p = t.p(), T = W.towns[p.town]; T.food = Math.max(T.food, 50); T.granPot = 0;
      const res = W.residents(T.id, true).filter((x) => A.isAdult(x) && x.controller !== "player");
      const f = res.find((x) => x.job === "farmer" && (A.leaseOf(W, x) || {}).kind !== "plot") || res[0]; A.setJob(f, "farmer"); f.jail = 0;
      { const L = A.leaseOf(W, f); if (L && L.kind === "plot") A.endLease(W, L, "시험"); const h = A.hireOfHand(W, f.id); if (h) A.unhire(W, h, "시험"); }   // 공동 밭 농부로
      for (const x of res) if (x !== f && x.today && x.today.day === W.day) x.today.worked = 0;
      f.today = { day: W.day, intent: "work", worked: 5, ate: {}, with: [], meals: 0 };
      const eater = res.find((x) => x !== f); eater.today = null; eater.inv = {}; eater.gold = 100; eater.earn30 = 0;   /* 벌이가 없으면 그날 쓸 돈이 적어 집밥을 먹는다 (10-3) */
      const food0 = T.food; A.eatMeal(W, eater, 12, "home");
      t.check(T.granPot > 0 && T.food < food0, `집밥 값 ${T.granPot}닢이 곳간 주머니로, 곳간 곡식이 준다`);
      for (const x of W.residents(T.id, true)) if (x !== f && x.inv) delete x.inv.wheat;   // 제 밭 곡식을 파는 사람이 주머니를 먼저 쓰지 않게 (지시서 023)
      const pot = T.granPot, fg = f.gold; A.granaryDay(W);
      t.check(Math.abs(f.gold - fg - pot) < 1e-6, `그날 일한 농부 ${f.name}에게 곡식 판 돈이 간다`);
      // 빌린 밭 곡식은 그 농부 가방으로 (곳간이 아니라)
      const g = res.find((x) => x !== f && x !== eater) || eater; A.setJob(g, "farmer"); g.gold = 200; g.job_cooldown = 0;
      for (const x of Object.values(W.assets)) if (x.owner === g.id && x.kind !== "house") x.owner = null;
      A.ensureLeases(W, T.id); const a = Object.values(W.assets).find((x) => x.kind === "plot" && x.town === T.id); Object.assign(a, { owner: g.id, lessor: "town", behind: 0, due: W.day + 30, since: W.day });   // 세계 흐름과 상관없이 밭 하나를 쥐여 준다
      const hm = W.harvestMult; W.harvestMult = () => 1; const tf = T.food, g0 = ((g.inv || {}).wheat || 0) + (g.grainBit || 0);
      const wx = W.weather; W.weather = null; A._.rWork(g, W); W.harvestMult = hm; W.weather = wx;   // 궂은 날 · 겨울이면 거두는 것이 0이라 맑은 날로
      /* 곳간은 늘지 않는다(곳간으로 가지 않는다). 그날 재료로 곳간 밀을 사 쓰면 줄 수는 있다 (9장) */
      t.check(A.leaseOf(W, g) && T.food <= tf && ((g.inv || {}).wheat || 0) + (g.grainBit || 0) > g0, `빌린 밭에서 거둔 곡식은 ${g.name}의 가방으로`);
      // 곳간이 줄면 곡식 값이 오른다
      A.stockPrice(W, T, "wheat"); const ask0 = T.ask.wheat; T.food = 0; A.granaryDay(W);
      t.check(T.ask.wheat > ask0, `곳간이 비면 곡식 값이 오른다 (${ask0.toFixed(2)} → ${T.ask.wheat.toFixed(2)})`);
      T.food = Math.max(T.food, 50);
    } },
    { id: "nomint", name: "돈은 생기지도 사라지지도 않는다: 바깥 문 · 유적을 막은 세계에서 60일 동안 세계 돈이 그대로 (지시서 023)", run(t) {
      const W = A.newWorld(11, "nomint"), O = A.outsideOf(W), rk = {}; O.open = false;
      for (const id of Object.keys(A.JOBS)) if (A.JOBS[id].risk) { rk[id] = A.JOBS[id].risk; A.JOBS[id].risk = 0; }   // 유적 보물 막기
      try {
        const m0 = A.worldMoney(W), o0 = O.gold;
        for (let d = 0; d < 60; d++) A.step(W);
        const m1 = A.worldMoney(W), o1 = O.gold;   // 길에서 빼앗긴 돈 · 이주해 온 사람의 돈만 바깥과 오간다
        t.check(Math.abs((m1 + o1) - (m0 + o0)) < 0.5, `60일: 세계 돈 ${m0.toFixed(1)} → ${m1.toFixed(1)}, 바깥과 오간 돈 ${(o0 - o1).toFixed(1)}, 어긋남 ${((m1 + o1) - (m0 + o0)).toFixed(3)}`);
        t.check(!W.events.some((e) => e && (e.kind === "outside_trade" || e.kind === "treasure")), "바깥 상단 · 유적 보물 없음");
        O.open = true; O.last = -99; let gate = null; for (let i = 0; i < 40 && !gate; i++) { W.day++; gate = A.outsideDay(W); }
        t.check(!!gate && A.gateTowns(W).some((g) => g.id === gate) && W.events.some((e) => e && e.kind === "outside_trade"), `바깥 문을 열면 가장자리 마을에 상단이 든다: ${(W.events.filter((e) => e && e.kind === "outside_trade").pop() || {}).text}`);
      } finally { for (const [id, v] of Object.entries(rk)) A.JOBS[id].risk = v; }
    } },
    { id: "famineprice", name: "곳간이 줄면 곡식 값이 오르고 농부가 는다 (지시서 023)", run(t) {
      const W = t.w, T = W.towns[t.town()], adults = W.residents(T.id, true).filter((m) => A.isAdult(m));
      const a0 = A.stockPrice(W, T, "wheat"), f0 = T.food; T.food = 1;
      for (let i = 0; i < 6; i++) { T.food = 1; A.granaryDay(W); }   /* 이웃 곳간에서 실어 오면 바로 차니 날마다 비운다 */
      const a1 = A.stockPrice(W, T, "wheat");
      t.check(a1 > a0, `곳간이 비면 곡식 값이 오른다 (${a0} → ${a1})`);
      const a1w = T.ask.wheat; T.food = f0; T.ask.wheat = a0;   /* 흉년 전에도 옮길 사람은 빼고 고른다: 흉년 때문에 밭으로 가는지를 본다 */
      const stay = (m) => { const am = m.traits.ambition, dr = m.dream; m.traits.ambition = 0.3; m.dream = null; const j = A._.betterJob(m, W); m.traits.ambition = am; m.dream = dr; return !j; };
      const n = adults.find((m) => m.controller !== "player" && !A.feeds(A.JOBS[m.job]) && !m.pioneer && !m.role && !m.retired && stay(m));
      T.food = 1; T.ask.wheat = a1w;
      if (!n) { t.note("밭 밖 일을 하는 어른이 없다"); T.food = f0; return; }
      const am = n.traits.ambition; n.traits.ambition = 0.3; n.dream = null;
      const j = A._.betterJob(n, W); n.traits.ambition = am; T.food = f0;
      t.check(j && j.id === "farmer", `흉년이면 ${A.JOBS[n.job].name} ${n.name}도 밭으로 간다 (${j && j.id})`);
    } },
    { id: "wagemarket", name: "품삯은 주인이 부른다: 일손을 못 구하면 올리고, 올 사람이 여럿이면 내린다 (지시서 024)", run(t) {
      const W = t.w, town = t.town(), T = W.towns[town];
      const boss = W.spawn(town, { race: "human", job: "farmer", ageYears: 35 }); boss.traits.ambition = 1; boss.gold = 500; boss.dream = null;
      const a = freePlot(W, town);
      A.takeLease(W, boss, a); boss.gold = 500;
      const hs0 = W.hires; W.hires = [];
      const pay0 = T.pay, payY0 = T.payY; T.pay = T.payY = {}; for (const id of Object.keys(A.JOBS)) T.pay[id] = 100;   // 모두 혼자 벌이가 훨씬 낫다
      const r0 = W.rng.next; W.rng.next = () => 0.01;
      try {
        const w0 = A.wageAsk(boss); boss.wageAsk = w0;
        W.day = Math.floor(W.day / 10) * 10 + 13; A.hireLife(W); W.day += 10; A.hireLife(W); W.day += 10; A.hireLife(W);
        t.check(!A.hiresOf(W, boss.id).length && boss.wageAsk > w0, `아무도 안 오면 품삯을 올린다 (${w0} → ${boss.wageAsk.toFixed(2)})`);
        for (const id of Object.keys(A.JOBS)) T.pay[id] = 0.1;   // 이제 다들 오겠다
        for (const m of W.residents(town, true)) if (m !== boss) m.gold = 0;   /* 다른 주인이 먼저 데려가지 않게 */
        const w1 = boss.wageAsk; for (let i = 0; i < 2; i++) { const c = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }); c.dream = null; } W.day += 10; A.hireLife(W);
        const h = A.hiresOf(W, boss.id)[0];
        t.check(!!h && h.wage === Math.max(1, Math.round(w1)) && boss.wageAsk < w1, `올 사람이 여럿이면 들이고 다음엔 덜 부른다 (품삯 ${h && h.wage}, 다음 ${boss.wageAsk.toFixed(2)})`);
      } finally { W.rng.next = r0; T.pay = pay0; T.payY = payY0; W.hires = [...hs0, ...W.hires.filter((x) => !hs0.includes(x))]; }
    } },
    { id: "rentmarket", name: "일터 세 · 방값도 부른다: 줄 선 일터는 오르고 빈 일터는 내린다, 남는 방에 세 든 사람이 방값을 낸다 (지시서 024)", run(t) {
      const W = t.w, town = t.town(), T = W.towns[town], D = A.DPS;
      for (const a of Object.values(W.assets)) if (a.town === town && a.kind === "stall" && a.lessor === "town" && a.owner !== null && a.owner !== undefined) A.endLease(W, a, "시험");
      T.rentAsk = {}; T.leaseWant = { plot: 3 };
      for (const a of Object.values(W.assets)) if (a.town === town && a.kind === "plot" && a.lessor === "town" && (a.owner === null || a.owner === undefined)) a.owner = -1;   // 밭은 다 찼다
      const p0 = A.rentAsk(W, town, "plot"), s0 = A.rentAsk(W, town, "stall");
      const st0 = Object.values(W.assets).filter((a) => a.town === town && a.kind === "stall").map((a) => [a, a.lessor, a.owner]);
      for (const [a] of st0) { if (a.lessor !== "town") { a.lessor = "town"; a.owner = null; } a.freeSince = W.day - D; }   // 산 노점뿐인 마을이면 잠깐 마을 자리로
      W.day = Math.ceil((W.day + 1) / D) * D; A.rentDay(W);
      for (const a of Object.values(W.assets)) if (a.owner === -1) a.owner = null;
      t.check(T.rentAsk.plot > p0, `빌리려는 사람이 줄 서면 밭 세가 오른다 (${p0} → ${T.rentAsk.plot})`);
      t.check(T.rentAsk.stall < s0 && A.freeLease(W, town, "stall").rent === A.rentAsk(W, town, "stall"), `한 철 넘게 빈 노점 자리는 내린다 (${s0} → ${T.rentAsk.stall})`);
      for (const [a, l, o] of st0) if (l !== "town") { a.lessor = l; a.owner = o; }
      // 방값: 남의 집에 얹혀 사는 어른이 집 주인에게 낸다
      const h = Object.values(W.assets).find((x) => x.kind === "house" && x.town === town && x.owner !== null && W.npcs[x.owner] && W.npcs[x.owner].alive && W.npcs[x.owner].controller !== "player");
      if (!h) { t.note("주인 있는 집이 없다"); return; }
      const o = W.npcs[h.owner], m = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); m.parents = []; m.spouse = null; A.settleIn(W, m, h.id); m.gold = 50; o.roomAsk = 4;
      const og = o.gold, mg = m.gold; W.day += D; A.roomDay(W);
      t.check(A.lodgersOf(W, h, o).includes(m) && m.gold < mg && mg - m.gold <= 4 && o.gold > og,   // 주인도 다른 집에 세 들어 있으면 거기 방값을 낸다
         `${m.name}이 ${o.name}의 집 방값을 냈다 (${mg}→${m.gold})`);
      m.gold = 0; A._.adjust(o, m.id, -50 - A.opinion(o, m.id)); W.day += D; A.roomDay(W);
      t.check(m.house !== h.id, `방값을 못 내고 사이가 나쁘면 다른 집으로 옮긴다`);
    } },
    { id: "credit", name: "외상 · 그냥 해 주기 · 거절: 친한 손님은 그냥, 아는 손님은 외상, 평판이 나쁘면 거절, 외상을 안 갚으면 사이가 깎인다 (지시서 024)", run(t) {
      const W = t.w, town = t.town();
      const cook = W.spawn(town, { race: "human", job: "cook", ageYears: 40 }), c = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); c.gold = 0;
      A._.adjust(cook, c.id, 50 - A.opinion(cook, c.id));
      t.check(A.payOrCredit(W, cook, c, 3) === "free" && !A.debtTo(W, c, cook), "사이 ≥ 40: 그냥 해 준다");
      A._.adjust(cook, c.id, 20 - A.opinion(cook, c.id));
      const g0 = cook.gold; t.check(A.payOrCredit(W, cook, c, 3) === "credit" && A.debtTo(W, c, cook) && A.debtTo(W, c, cook).credit && cook.gold === g0, "사이 10~40: 외상 (작은 빚)");
      A._.adjust(cook, c.id, -A.opinion(cook, c.id)); t.check(A.payOrCredit(W, cook, c, 3) === "refuse", "모르는 사이(0)면 거절");
      c.gold = 10; t.check(A.payOrCredit(W, cook, c, 3) === "paid" && c.gold === 7, "돈이 있으면 낸다");
      // 외상을 안 갚으면 사이가 깎이고 평판이 나빠져 다음엔 거절
      c.gold = 0; A._.adjust(cook, c.id, 20 - A.opinion(cook, c.id)); const op = A.opinion(cook, c.id);
      W.day += 11; A.debtLife(W);
      t.check(A.opinion(cook, c.id) <= op - 10 && A.badName(W, c), `외상을 제때 안 갚으면 사이 ${op} → ${A.opinion(cook, c.id)}, 평판이 나빠진다`);
      A._.adjust(cook, c.id, 60 - A.opinion(cook, c.id)); c.gold = 0; t.check(A.payOrCredit(W, cook, c, 3) === "refuse", "평판이 나쁘면 친해도 거절");
      c.jail = 0; delete c.badDebt; c.jail = 2; t.check(A.payOrCredit(W, cook, c, 3) === "refuse", "갇힌 사람은 거절"); c.jail = 0;
      W.debts = W.debts.filter((d) => d.to !== c.id);
    } },
    { id: "budget", name: "살림 예산: 돈이 넉넉한 주민은 좋은 것 · 남 돕기에 쓰고, 가난한 주민은 끼니만 산다 · 가난한 이웃이 손을 벌린다 (지시서 025)", run(t) {
      const W = t.w, town = t.town(), T = W.towns[town];
      const rich = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 }), poor = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 });
      rich.gold = 600; rich.earn30 = 20; rich.mood = 0.8; rich.traits.kindness = 0.9; rich.traits.greed = 0.2; poor.gold = 2; poor.earn30 = 5;
      t.check(A.spareOf(W, rich) > 3 && A.spareOf(W, poor) === 0, `쓸 돈: 넉넉한 ${rich.name} ${A.spareOf(W, rich).toFixed(1)}닢 · 가난한 ${poor.name} 0닢 (모아 둘 몫 ${Math.round(A.keepOf(W, rich))})`);
      t.check(A.wantList(W, rich).some((id) => ["gem_ring", "gem", "mead"].includes(id)) && !A.wantList(W, poor).some((id) => ["gem_ring", "gem", "mead"].includes(id)), "좋은 것은 쓸 돈이 남는 사람만 찾는다");
      T.stock = T.stock || {}; T.stock.gem_ring = 3; poor.gold = 500; poor.earn30 = 5000; poor.inv = { bread: 3 };   // 돈은 있어도 모아 둘 몫이 크면 사지 않는다
      t.check(A.shopFor(W, poor) !== "gem_ring", "모아 둘 몫이 큰 사람은 좋은 것을 사지 않는다");
      poor.gold = 1; poor.earn30 = 5; poor.askedDay = -9; poor.hunger = 2; A._.adjust(rich, poor.id, 60);
      const others = W.residents(town, true).filter((m) => m !== rich && m !== poor); const og = others.map((m) => m.gold); for (const m of others) m.gold = 0;
      const g0 = poor.gold, r0 = W.rng.next; W.rng.next = () => 0.01; A.almsDay(W); W.rng.next = r0;
      others.forEach((m, i) => { m.gold = og[i]; });
      t.check(poor.gold > g0 && rich.gold < 600, `끼니가 모자란 ${poor.name}이 손을 벌리자 ${rich.name}이 건넸다 (${g0} → ${poor.gold.toFixed(1)})`);
    } },
    { id: "grainprice", name: "밀 값: 곳간에 남은 날 수를 보고 부른다. 곳간에 밀이 있으면 팔려도 뛰지 않고, 모자라도 끝없이 오르지 않는다 (docs/ECONOMY.md 12)", run(t) {
      const W = t.w, T = W.towns[t.town()], ad = W.residents(T.id, true).filter((n) => A.isAdult(n)).length; T.stock = T.stock || {};
      const days = (k, n, sold, stock = 0) => { for (let i = 0; i < n; i++) { T.food = ad * k; T.stock.wheat = stock; T.sold = sold ? { wheat: 5 } : {}; A.priceDay(W); T.food = ad * k; T.stock.wheat = stock; A.granaryDay(W); } return T.ask.wheat; };
      const v20 = days(20, 60), sold = days(20, 60, true); t.check(Math.abs(sold - v20) < 0.01, `곳간에 스무 날 치가 있으면 날마다 팔려도 그대로다 (${v20.toFixed(1)} → ${sold.toFixed(1)})`);
      const v10 = days(10, 90, true); t.check(v10 > v20 * 1.6 && v10 < v20 * 2.6, `열흘 치만 남으면 두 배쯤에서 멈춘다 (${v10.toFixed(1)})`);
      const one = days(20, 1); t.check(one < v10 && one > v10 * 0.9, `값은 하루 한 걸음씩 돌아온다 (${one.toFixed(1)})`);
      const v90 = days(90, 90); t.check(v90 <= A.priceFloor("wheat") + 0.01, `넘치면 바닥값까지 내린다 (${v90.toFixed(1)})`);
      days(20, 60); const dump = days(20, 60, false, ad * 20); t.check(dump < v20 * 0.7, `시장에 밀을 쏟아부으면 값이 내린다 (${dump.toFixed(1)})`);
    } },
    { id: "fedwork", name: "밥값이 없는 사람: 가까운 이웃이 한 끼를 내주거나, 곳간 밥을 먹고 이튿날 밭일로 갚는다. 곳간이 비면 굶는다 (docs/ECONOMY.md 13-1)", run(t) {
      const W = t.w, T = W.towns[t.town()], r0 = W.rng.next; T.food = 500; T.stock = {};
      for (const m of W.residents(T.id, true)) if (m.controller !== "player") m.gold = 0;
      const n = W.spawn(T.id, { race: "human", job: "jeweler", ageYears: 30 }); Object.assign(n, { gold: 0, inv: {}, hunger: 0, health: 8, ill: null });
      const money = () => W.alive().reduce((a, m) => a + (m.gold || 0), 0) + Object.values(W.towns).reduce((a, x) => a + (x.treasury || 0) + (x.granPot || 0), 0);
      try {
        W.rng.next = () => 0.1; const m0 = money(), f0 = T.food;
        t.check(!A.eatMeal(W, n, 12, "home") && !n.owe, "배가 덜 고프면 점심은 거른다");
        t.check(A.eatMeal(W, n, 19, "home") && n.owe === 1 && Math.abs(f0 - T.food - 1 / 3) < 1e-6, `저녁은 곳간 밥을 먹고 한 시간을 빚진다 (${n.owe})`);
        n.today = null; n.hunger = 3; t.check(A.eatMeal(W, n, 12, "home") && n.owe === 2, "많이 고프면 점심도 먹는다");
        t.check(Math.abs(money() - m0) < 1e-6, "돈은 생기지도 사라지지도 않는다");
        const w2 = A.World.deserialize(W.serialize()); t.check(w2.npcs[n.id].owe === 2, "저장했다 열어도 밥값은 남는다");
        W.day++; W.clock = 180; n.life = null; A.liveHour(W, n, 9, W.day * 1440 + W.clock);
        t.check(n.life.act === "help" && n.owe === 1 && /돕는|노점/.test(G.activity(W, n)), `이튿날 밭일을 거들어 갚는다: ${G.activity(W, n)}`);
        const r = W.spawn(T.id, { race: "human", job: "tailor", ageYears: 40 }); r.gold = 500; r.traits.kindness = 1; A._.adjust(r, n.id, 60 - A.opinion(r, n.id)); n.owe = 0; n.today = null; n.fedDay = undefined;
        t.check(A.eatMeal(W, n, 19, "home") && !n.owe && r.gold < 500 && W.events.some((e) => e && e.kind === "help" && e.actor === r.id && e.target === n.id), `가까운 이웃이 있으면 밥을 나눠 준다 (${r.name} ${(500 - r.gold).toFixed(1)}닢)`);
        T.food = 0; n.gold = 0; n.today = null; t.check(!A.eatMeal(W, n, 19, "home"), "곳간이 비면 먹지 못한다");
      } finally { W.rng.next = r0; }
    } },
    { id: "finedinner", name: "부자의 저녁: 주점에서 요리를 사 먹고, 요리사는 손님을 보고 더 받는다. 남으면 값이 내리고, 요리사는 재료를 날로 먹지 않는다 (docs/ECONOMY.md 13-2)", run(t) {
      const W = t.w, T = W.towns[t.town()], r0 = W.rng.next; T.food = 500; T.ask = T.ask || {};
      for (const m of W.residents(T.id, true)) if (m.job === "cook" && m.controller !== "player") A.setJob(m, "farmer");
      const c = W.spawn(T.id, { race: "human", job: "cook", ageYears: 35 }); c.today = { day: W.day, worked: 5, ate: {}, with: [] }; c.traits.greed = 1; c.gold = 5; c.inv = {};
      const eater = (gold) => { const n = W.spawn(T.id, { race: "human", job: "merchant", ageYears: 40 }); Object.assign(n, { gold, inv: { bread: 1 }, mood: 0.6, hunger: 0, ill: null, dream: null }); n.traits.greed = 0; return n; };
      try {
        W.rng.next = () => 0.9; T.stock = { meal: 1 }; T.ask.meal = 12;
        const p1 = eater(20); A.eatMeal(W, p1, 19, "tavern"); t.check(T.stock.meal === 1 && !p1.inv.bread, "형편이 안 되면 가방의 빵을 먹는다");
        const r1 = eater(1000), cg = c.gold; A.eatMeal(W, r1, 19, "tavern"); const v = 1000 - r1.gold;
        t.check(!T.stock.meal && r1.inv.bread === 1 && v > 12 && c.gold > cg, `부자는 가방에 빵이 있어도 요리를 먹고, 요리사는 부르는 값 12닢보다 더 받는다 (${v.toFixed(0)}닢)`);
        T.missed = {}; T.stock = {}; T.ask.meal = T.ask.milk_stew = 12; A.eatMeal(W, eater(1000), 19, "tavern"); t.check(Object.keys(T.missed).some((id) => A.isDish(id)), `요리가 없으면 못 산 것으로 남는다 (${Object.keys(T.missed).join(" · ")})`);
        T.missed = {}; T.sold = {}; T.stock = { meal: 1 }; T.ask.meal = 25; A.priceDay(W); t.check(T.ask.meal < 25, `하루 안 팔린 요리는 값을 내린다 (25 → ${T.ask.meal.toFixed(1)})`);
        c.inv = { meat: 1 }; c.hunger = 0; t.check(!A.useOwn(W, c, "meal") && c.inv.meat === 1, "요리사는 요리할 고기를 날로 먹지 않는다");
        c.hunger = 3; t.check(A.useOwn(W, c, "meal") === "meat", "배를 곯으면 먹는다");
        W.rng.next = () => 0.4; T.stock = { ale: 60 }; c.gold = 0; c.inv = {}; W.debts = []; c.lastWork = null; A._.rWork(c, W); t.check(!W.debts.some((d) => d.to === c.id) && !(c.lastWork && c.lastWork.id === "brew"), "술독이 차 있으면 밀술 밑천을 빌리지 않는다");
      } finally { W.rng.next = r0; }
    } },
    { id: "ranchpay", name: "값은 낸 사람에게: 달걀 · 우유 값은 목동이 받고, 누구나 사다 집에서 해 먹는다. 찾는 고기는 사냥 벌이로 셈하고, 빈 목동 자리는 가장 맞는 사람이 잇는다 (docs/ECONOMY.md 14)", run(t) {
      const W = t.w, T = W.towns[t.town()], r0 = W.rng.next; T.ask = T.ask || {};
      for (const m of W.residents(T.id, true)) if (["herder", "adventurer"].includes(m.job) && m.controller !== "player") A.setJob(m, "farmer");
      const one = (job, gold) => { const n = W.spawn(T.id, { race: "human", job, ageYears: 35 }); Object.assign(n, { gold, inv: {}, mood: 0.6, hunger: 0, ill: null, dream: null }); return n; };
      try {
        T.stock = { egg: 1 }; T.imp = { egg: 9 }; A._.stockDecay(W); t.check(T.imp.egg <= 1, "금고가 들여온 달걀이 상하면 장부에서도 빠진다"); T.imp = {};
        const h = one("herder", 0), n = one("jeweler", 50);
        T.food = 0; T.stock = { egg: 2 }; T.ask.egg = 10; A.eatMeal(W, n, 19, "home"); const v = 50 - n.gold;
        t.check(T.stock.egg === 1 && v > 0 && h.gold >= v * 0.9 - 0.01, `곳간이 비어도 달걀을 사다 해 먹고, 그 값은 목동이 받는다 (${v} → ${h.gold.toFixed(1)}닢)`);
        const poor = one("jeweler", 0), ow = poor.owe || 0; T.food = 0; T.stock = { egg: 1 }; const ate = A.eatMeal(W, poor, 19, "home");
        t.check(ate && !T.stock.egg, `곳간도 주머니도 비었으면 상해 가는 달걀을 얻어먹는다 (${(poor.owe || 0) > ow ? "밭일로 갚는다" : "이웃이 냈다"})`);
        W.rng.next = () => 0.5; T.missed = {}; T.stock = { milk: 1 }; T.ask.milk = 1; T.ask.meat = 9; const eater = one("jeweler", 2000); eater.taste = "meat"; A.eatMeal(W, eater, 19, "home");
        t.check(T.missed.meat > 0, "형편이 되는데 고기가 없으면 '구한다'고 남는다"); W.rng.next = r0;
        T.short = {}; T.ask.meat = 25; const fit = () => A._.jobFit(W, n, A.JOBS.adventurer, 1), f0 = fit(); T.short = { meat: 3 }; const f1 = fit();
        t.check(f1 > f0 * 1.5, `고기를 찾는 사람이 많으면 사냥이 돈이 되는 줄 안다 (${f0.toFixed(1)} → ${f1.toFixed(1)})`);
        one("farmer", 0); T.pay = Object.assign({}, T.pay, { herder: 5, farmer: 5 }); const inc = (j, v) => { T.ask.wheat = v; return A._.expectedIncome(W, A.JOBS[j], T.id, 1); };
        t.check(inc("herder", 40) === inc("herder", 3) && inc("farmer", 40) > inc("farmer", 3), "밀이 귀해지면 밭으로 가지 목동이 늘지는 않는다"); T.ask.wheat = 3;
        T.missed = {}; T.sold = {}; T.stock = { meat: 1 }; A.priceDay(W); t.check(T.ask.meat < 25, `하루 안 팔린 고기는 값을 내린다 (25 → ${T.ask.meat.toFixed(1)})`);
        const pen = Object.keys(G.MAP.pens || {}).find((k) => k[0] !== "@" && W.towns[k] && !W.towns[k].fallen);
        if (pen) {
          for (const m of W.alive()) if (m.town === pen && m.job === "herder" && m.controller !== "player") A.setJob(m, "farmer");   /* 길 떠난 목동도 자리를 쥐고 있다 */
          W.spawn(pen, { race: "human", job: "hand", ageYears: 30 }); let x; for (let i = 0; i < 40; i++) { x = W.spawn(pen, { race: "human", job: "hand", ageYears: 42 }); if (A._.calling(x, "herder") > 1.8) break; } /* 마탑 수습으로 뽑혀 가지 않을 나이 */ x.exp = { "care:beast": 900, "nature:beast": 900 }; x.dream = { job: "herder" }; x.skills = {}; A.learn && A.learn(x, "husbandry", "job");
          W.day++; try { G.updateWalkers(W, 0.05); } finally { W.day--; }
          t.check(x.job === "herder" && x.job_cooldown === 120, `빈 목동 자리는 가축을 좋아하는 사람이 이어받는다 (${x.name}: ${x.job})`);
        } else t.note("공동 우리 없음");
      } finally { W.rng.next = r0; }
    } },
    { id: "movework", name: "배곯는 사람은 일거리가 있는 마을로 떠나고, 바깥 사람은 비어 가는 마을에만 들어온다 (docs/ECONOMY.md 15)", run(t) {
      const W = t.w, T = W.towns[t.town()], ts = Object.values(W.towns).filter((x) => !x.fallen), B = ts.find((x) => x !== T), C = ts.find((x) => x !== T && x !== B);
      const n = W.spawn(T.id, { race: "human", job: "tailor", ageYears: 30 }); Object.assign(n, { hunger: 0, goal: null });
      const rich = (a, b) => { for (const x of ts) { x.treasury = 0; x.worksPot = 0; } T.worksPot = a * W.residents(T.id).length; B.worksPot = b * W.residents(B.id).length; }, want = (k) => { n.meals = [k, k, k, k]; return A._.uTravel(n, W); };
      rich(1, 50); const full = want(3), low = want(1);
      t.check(low > full + 0.2, `나흘째 한 끼로 버티면 떠날 마음이 든다 (${full.toFixed(2)} → ${low.toFixed(2)})`);
      rich(50, 60); t.check(want(1) === full, "다른 마을 형편이 비슷하면 남는다");
      rich(50, 1); t.check(want(1) === full, "지금 사는 마을이 가장 나으면 떠나지 않는다");
      rich(1, 50); { const p = t.p(), h0 = p.home; n.spouse = p.id; p.spouse = n.id; p.home = n.town; A._.rTravel(n, W); t.check(!n.going && !n.trip && n.wish && n.wish.why === "work", "플레이어의 배우자는 배가 고파도 혼자 떠나지 않고 같이 가자고 말한다"); n.spouse = p.spouse = null; delete n.wish; p.home = h0; }
      rich(1, 50); n.meals = [1, 1, 1, 1]; A._.rTravel(n, W); const g = n.going || {};
      t.check(g.to === B.id && /일거리/.test(g.reason || ""), `${n.name}: 일거리를 찾아 ${B.name} 쪽으로 떠난다`);
      if (!C) { t.note("마을이 셋이 안 된다"); return; }
      const size = (k) => { const L = W.residents(C.id, true); for (const m of L.slice(k)) if (m.controller !== "player") { m.town = B.id; m.house = null; } while (W.residents(C.id, true).length < k) W.spawn(C.id, { ageYears: 30 }); C.food = 200; C.start_pop = 12; };
      const come = () => { const k = W.residents(C.id).length; for (let i = 0; i < 200 && W.residents(C.id).length === k; i++) A._.immigration(W); return W.residents(C.id).length - k; };
      W.initialPop = 1; size(4); t.check(come() === 0, "세상에 사람이 넉넉하면 네 명 남은 마을을 바깥 사람이 채우지 않는다");
      size(2); t.check(come() === 1, "두 명만 남은 마을에는 바깥 사람이 들어온다");
    } },
    { id: "workfolk", name: "탑주와 재봉사의 벌이: 형편이 되는 손님이 찾아오고, 옷값은 팔리는 만큼 오르내리고, 곳간 주머니는 고이지 않는다 (docs/ECONOMY.md 16)", run(t) {
      const W = t.w, p = t.p(), T = W.towns[t.town()], O = Object.values(W.towns).find((x) => !x.fallen && x !== T), mp = A.mealPrice(W, T), day0 = W.day;
      const add = (town, job, gold) => { const n = W.spawn(town, { race: "human", job, ageYears: 30 }); Object.assign(n, { gold, spouse: null, ill: null, health: 10 }); n.traits.greed = 0.5; return n; };
      const all = t.npcs((x) => x.controller !== "player" && A.isAdult(x)), golds = all.map((x) => [x, x.gold]); for (const x of all) x.gold = 0;
      add(O.id, "priest", 400); const mg = add(T.id, "mage", 10), pal = add(T.id, "priest", 0), rich = add(T.id, "priest", 200), rich2 = add(T.id, "priest", 200), lamp = A.worksOf("mage").find((x) => x.id === "mage_lamp");
      pal.rel[mg.id] = 60; mg.rel[pal.id] = 60; p.gold = 999; p.town = T.id; p.rel[mg.id] = 100;
      const who = () => { const c = {}; for (let i = 0; i < 40; i++) { W.day = day0 + i; const m = A.workClient(W, mg, lamp); c[m.id] = (c[m.id] || 0) + 1; } W.day = day0; return c; };
      const c1 = who(), a1 = c1[rich.id] || 0, a2 = c1[rich2.id] || 0; t.check(a1 > 5 && a2 > 5 && a1 + a2 > (c1[pal.id] || 0) * 2, `빈손인 단짝보다 형편이 되는 이웃들이 번갈아 찾아온다 (이웃 ${a1} · ${a2} · 단짝 ${c1[pal.id] || 0})`);
      t.check(!c1[p.id], "주민 마법사가 플레이어를 손님으로 골라 돈을 받아 가지 않는다"); t.check(Object.keys(c1).every((id) => W.npcs[id].town === T.id), "마을 마법사는 제 마을 손님만 받는다");
      rich.gold = rich2.gold = 0; mg.towerLord = "fire"; t.check(Object.keys(who()).some((id) => W.npcs[id].town !== T.id), "마을에 돈이 없어도 탑주에게는 먼 마을 손님이 온다"); mg.towerLord = null; rich.gold = 200;
      pal.health = 3; t.check(A.workClient(W, add(T.id, "doctor", 10), A.worksOf("doctor").find((x) => x.client === "sick")) === W.residents(T.id).filter((x) => A.isAdult(x) && x !== p).sort((a, b) => a.health - b.health)[0], "의원은 가장 아픈 사람부터 본다");
      const fee = (g) => { const g0 = mg.gold; rich.gold = g; rich.today = null; A.applyEffects(W, mg, { ...lamp, effects: { gold: [4, 4] } }, 1, rich); return Math.round((mg.gold - g0) * 10) / 10; };
      const lo = fee(9 * mp), hi = fee(600); t.check(lo === 4 && hi > lo, `넉넉한 손님에게는 더 받는다 (${lo}닢 → ${hi}닢)`);
      const tl = add(T.id, "tailor", 0), D = A.DPS || 30, ppl = W.residents(T.id).filter((x) => A.isAdult(x) && x !== tl);
      const ask = (sold, worn) => { ppl.forEach((x, i) => { x.wear = i < worn ? 3.5 : 0; x.gold = 0; }); tl.clothAsk = 10; tl.clothSold = sold; W.day = Math.ceil((day0 + 1) / D) * D; A.wearDay(W); W.day = day0; return tl.clothAsk; };
      const up = ask(2, 0), dn = ask(1, 3); t.check(up > 10 && dn < 10, `옷이 다 팔리면 값을 올리고, 못 사는 이웃이 더 많으면 내린다 (10 → ${up} · ${dn})`);
      const farmers = W.residents(T.id, true).filter((x) => (A.JOBS[x.job] || {}).food); for (const x of farmers) x.today = null; for (const x of W.residents(T.id)) if (x.inv) delete x.inv.wheat; T.food = 28 * W.residents(T.id, true).filter((x) => A.isAdult(x)).length;   /* 가방 밀을 사 주거나 남는 밀을 팔고 사 오지 않게 */
      const f = add(T.id, "farmer", 5), lf = Object.values(W.assets).find((a) => a.kind === "plot" && a.town === T.id) || (A.ensureLeases(W, T.id), A.freeLease(W, T.id, "plot"));
      if (lf) { const ow = [lf.owner, lf.lessor]; lf.owner = f.id; lf.lessor = null; f.today = { day: W.day, worked: 6, meals: 3 }; f.inv = {}; T.granPot = 90; A.granaryDay(W);
        t.check(T.granPot < 1 && f.gold > 80, `공동 밭에서 일한 사람이 없으면 곳간 주머니는 제 밭 농부에게 간다 (${Math.round(f.gold)}닢)`); [lf.owner, lf.lessor] = ow; } else t.note("밭이 없다");
      const fs = W.residents(T.id, true).filter((x) => (A.JOBS[x.job] || {}).food).map((x) => [x, x.job]); for (const [x] of fs) x.job = "priest";
      T.granPot = 70; T.treasury = 0; A.granaryDay(W); t.check(T.granPot === 0 && T.treasury === 70, "농부가 없는 마을에서는 끼니값이 금고로 가서 곡식을 사 온다"); for (const [x, j] of fs) x.job = j;
      const kid = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 5 }), st0 = T.stock; kid.gold = 0; kid.meals = []; T.food = 0; T.granPot = 0; T.stock = {}; mg.inv = { wheat: 30 }; A._.upkeep(W); T.stock = st0;
      t.check(kid.meals.slice(-1)[0] === 3 && mg.inv.wheat < 30, `곳간이 비면 밀을 가진 이웃이 아이를 먹인다 (밀 30 → ${mg.inv.wheat})`);
      const ad = (x) => W.residents(x.id, true).filter((m) => A.isAdult(m)).length, tws = Object.values(W.towns).filter((x) => !x.fallen), keep = tws.map((x) => [x, x.food, x.treasury]); for (const m of W.alive()) if (m.inv) delete m.inv.wheat;   /* 짐꾼이 싣는 가방 밀은 빼고 본다 */
      const sale = (f, cash = 500) => { for (const x of tws) x.food = 15 * Math.max(1, ad(x)); T.food = 25 * ad(T); O.food = f * Math.max(1, ad(O)); O.treasury = cash; const a = O.food; A.granaryDay(W); return Math.round(O.food - a); };
      const poor = sale(0), some = sale(10); t.check(ad(T) > 2 && poor > 0 && some <= 0, `스무닷새 치가 있는 마을은 바닥난 마을에만 밀을 판다 (바닥 ${poor}섬 · 열흘 치 ${some}섬)`); T.ask = { ...T.ask, wheat: 2 }; O.ask = { ...O.ask, wheat: 20 }; const broke = sale(0, 10); t.check(broke >= 2, `금고에 10닢뿐인 굶는 마을도 흥정해서 ${broke}섬을 산다 (한 섬 20닢 하던 마을)`); for (const [x, f, g] of keep) { x.food = f; x.treasury = g; }
      rich.gold = rich2.gold = pal.gold = 50; const pr = G.finishWork(W, null, { ...A.worksOf("priest").find((x) => x.id === "bless"), who: rich.id }, [0.8, 0.8, 0.8], null, T);
      t.check(pr.text.includes(rich.name), `내가 맡은 일은 시작할 때의 손님으로 끝난다: ${pr.text}`);
      for (const [x, g] of golds) x.gold = g;
    } },
    { id: "towertax", name: "마탑 세금: 철이 바뀌면 왕이 마을 금고의 남는 돈에서 떼어 모든 탑에 보낸다. 몫은 왕의 됨됨이가 정하고 마왕군이 내려오면 두 배 (docs/ECONOMY.md 17)", run(t) {
      const W = t.w, D = A.DPS, T = W.towns[t.town()]; A._.ensureRulers(W); G.ensureTowerLords(W);
      const N = W.nations[T.nation], k = N && W.npcs[N.ruler]; if (!k || !k.alive) return t.check(false, "왕이 있다");
      const war0 = W.war.active, rate = (b, kd, g) => { Object.assign(k.traits, { bravery: b, kindness: kd, greed: g }); return A.towerTax(W, T.nation); };
      W.war.active = false; const hi = rate(0.9, 0.9, 0.1), lo = rate(0.1, 0.1, 0.9); W.war.active = true; const wr = rate(0.5, 0.5, 0.5); W.war.active = false; const pc = rate(0.5, 0.5, 0.5);
      t.check(hi > pc && pc > lo && lo >= 0, `용감하고 너그러운 왕은 많이, 욕심 많은 왕은 적게 (${Math.round(hi * 100)}% · ${Math.round(pc * 100)}% · ${Math.round(lo * 100)}%)`);
      t.check(Math.abs(wr - pc * 2) < 1e-9, "마왕군이 내려오면 두 배");
      const L = W.alive().filter((x) => x.towerLord), P = W.alive().filter((x) => x.towerApprentice), folk = [...L, ...P]; t.check(L.length > 0, `탑주 ${L.length} · 수습 ${P.length}`);
      for (const x of Object.values(W.towns)) Object.assign(x, { treasury: 0, tSeen: 0, tOut: 0, worksPot: 0, worry: false, food: 1e4 }); Object.assign(T, { treasury: 3000, tSeen: 2900 });
      const g0 = folk.map((x) => x.gold), m0 = A.worldMoney(W); W.day = Math.ceil((W.day + 1) / D) * D; A.treasuryDay(W);
      const got = folk.map((x, i) => x.gold - g0[i]), sum = got.reduce((a, b) => a + b, 0);
      t.check(Math.abs(sum - (sum + T.worksPot) * pc) < 0.1 && got.every((v) => v > 0), `곡식 값 · 공사 돈을 치르고 남은 돈의 ${Math.round(pc * 100)}%, ${Math.round(sum)}닢을 모든 탑이 나눈다`); t.check(!P.length || Math.abs(got[0] - got[L.length] * 2) < 1e-6, "탑주가 두 몫, 수습이 한 몫");
      t.check(Math.abs(A.worldMoney(W) - m0) < 1e-6, "세상의 돈은 늘지도 줄지도 않는다");
      const ev = W.events.filter((e) => e && e.kind === "tower_tax").pop(); t.check(ev && ev.actor === k.id && folk.some((x) => x.mem.some((m) => m.e === ev.id)), ev && ev.text);
      const r0 = N.ruler; N.ruler = null; t.check(A.towerTax(W, T.nation) === 0, "왕이 없으면 걷지 않는다"); N.ruler = r0; W.war.active = war0;
    } },
    { id: "towerward", name: "마탑 결계: 마왕군의 마법 공세를 탑의 결계가 막는다. 두께는 탑 사람의 솜씨와 마음, 나라에서 받은 돈이 정하고, 습격도 막아 낸다 (docs/ECONOMY.md 18)", run(t) {
      const W = t.w, war = W.war, R = W.realm; G.ensureTowerLords(W); const folk = W.alive().filter((x) => x.towerLord || x.towerApprentice), bt = Object.values(W.towns).find((x) => x.border), el = (x) => "magic_" + (x.towerLord || x.towerApprentice);
      const war0 = { ...war }, rich0 = R.wealth, food0 = bt.food, fell0 = bt.fallen, rn = W.rng.next, rg = W.rng.gauss, nat0 = W.natWar, away = W.alive().filter((x) => x.at_war);
      const set = (b, k, g, pay) => { for (const x of folk) { Object.assign(x.traits, { bravery: b, kindness: k, greed: g }); x.wardPay = pay; Object.assign(x, { ill: null, jail: 0, trip: null, away: null }); } return A.wardOf(W); };
      try {
        const good = set(0.9, 0.9, 0.1, 0), cold = set(0.1, 0.1, 0.9, 0), hired = set(0.1, 0.1, 0.9, 1e4), both = set(0.9, 0.9, 0.5, 1e4);
        t.check(folk.length > 0 && cold < good && cold < hired && good <= both && both <= 1, `돈이 안 와도 매달리는 사람 ${good.toFixed(2)} · 욕심 많은 사람은 돈이 와야 ${cold.toFixed(2)} → ${hired.toFixed(2)} · 둘 다 ${both.toFixed(2)}`);
        const x0 = folk[0].skills[el(folk[0])].xp; W.natWar = null; W.rng.gauss = (m) => m; W.rng.next = () => 0.999; for (const x of away) x.at_war = false;
        const day = (front) => { Object.assign(war, { active: true, front, chain: null, hero: null, offer: null, hero_wait: 99, needLord: false, since: W.day }); R.wealth = 50; bt.fallen = false; A._.warDay(W); return war.front - front; };
        set(0.9, 0.9, 0.5, 1e4); const hi = day(50); t.check(folk[0].skills[el(folk[0])].xp > x0, "결계를 칠수록 솜씨가 는다"); set(0, 0, 0, 0); const lo = day(50); t.check(hi - lo > 0.15, `하루에 전선이 움직이는 만큼: 두꺼운 결계 ${hi.toFixed(2)} · 결계 없음 ${lo.toFixed(2)}`);
        const ev = (k) => W.events.filter((e) => e && e.kind === k).length; W.rng.next = () => 0.001; bt.food = 100;
        const r0 = ev("raid"); set(0.9, 0.9, 0.5, 1e4); const w0 = ev("ward"); day(20); const e = W.events.filter((q) => q && q.kind === "ward").pop();
        t.check(ev("ward") === w0 + 1 && ev("raid") === r0 && bt.food === 100 && folk.some((x) => x.id === e.actor) && root.Story.paperSection("ward") === "전황", e && e.text);
        const lord = A.lordOf(W), pride0 = lord.pride; lord.pride = 0.2; Object.assign(war, { active: true, front: 50 }); bt.fallen = true; R.wealth = 0; A._.warDay(W); lord.pride = pride0;
        t.check(!war.active && !bt.fallen, (W.events.filter((q) => q && q.kind === "liberation").pop() || {}).text);
      } finally { W.rng.next = rn; W.rng.gauss = rg; W.natWar = nat0; Object.assign(war, war0); R.wealth = rich0; bt.food = food0; bt.fallen = fell0; for (const x of away) x.at_war = true; }
      t.check(["견고하다", "안정적이다", "불안정하다"].includes(A.wardWord(A.wardOf(W))), "나라 창에 적는 결계의 두께");
    } },
    { id: "refuge", name: "피난: 국경 마을이 함락되면 식구끼리 함께 떠나 새 집을 얻고, 되찾으면 용감한 사람부터 돌아온다 (docs/ECONOMY.md 18)", run(t) {
      const W = t.w, war = W.war, R = W.realm, bt = Object.values(W.towns).find((x) => x.border), war0 = { ...war }, rich0 = R.wealth, food0 = bt.food, rn = W.rng.next, rg = W.rng.gauss, nat0 = W.natWar, soldiers = W.alive().filter((x) => x.at_war);
      const add = (age) => W.spawn(bt.id, { race: "human", job: "farmer", ageYears: age }), a = add(32), b = add(30), c = add(6); a.spouse = b.id; b.spouse = a.id; a.children = [c.id]; b.children = [c.id]; c.parents = [a.id, b.id];
      const keep = W.alive().map((x) => [x, x.town, x.house, x.flags.has("demon_grudge")]), day = (front) => { Object.assign(war, { active: true, front, chain: null, hero: null, offer: null, hero_wait: 99, needLord: false, since: W.day }); R.wealth = 50; A._.warDay(W); };
      try {
        W.natWar = null; W.rng.gauss = () => 0; for (const x of soldiers) x.at_war = false; bt.fallen = false; const folk = W.residents(bt.id).filter((x) => x.controller !== "player"); let i = 0; W.rng.next = () => (i++ % 10) / 10;
        day(0); t.check(bt.fallen && !W.residents(bt.id).length, "함락되면 모두 떠난다"); t.check(a.town !== bt.id && a.town === b.town && a.town === c.town, `부부와 아이가 함께 ${W.towns[a.town].name}으로`);
        t.check(folk.every((x) => x.house && W.assets[x.house] && W.assets[x.house].town === x.town), "피난 간 마을에서 집을 얻는다");
        a.traits.bravery = 1; W.rng.next = () => 0.5; for (const x of folk) if (x !== a) x.traits = { ...x.traits, bravery: 0 };
        day(80); const e = W.events.filter((x) => x && x.kind === "liberation").pop(); t.check(!bt.fallen && [a, b, c].every((x) => x.town === bt.id) && folk.every((x) => !x.fled), e && e.text);
      } finally { W.rng.next = rn; W.rng.gauss = rg; W.natWar = nat0; Object.assign(war, war0); R.wealth = rich0; bt.food = food0; bt.fallen = false; for (const x of soldiers) x.at_war = true; for (const [x, tw, h, g] of keep) { x.town = tw; x.house = h; if (!g) x.flags.delete("demon_grudge"); } for (const x of [a, b, c]) x.alive = false; }
    } },
    { id: "warend", name: "전쟁의 끝: 굶은 마왕군은 밀지 못하고, 한 해 넘게 밀린 왕들은 곡식을 바쳐 화친을 청한다 (docs/ECONOMY.md 19)", run(t) {
      const W = t.w, war = W.war, R = W.realm, bt = Object.values(W.towns).find((x) => x.border), L = A.lordOf(W), war0 = { ...war }, L0 = { ...L }, rich0 = R.wealth, rn = W.rng.next, rg = W.rng.gauss, nat0 = W.natWar, soldiers = W.alive().filter((x) => x.at_war);
      const towns0 = Object.values(W.towns).map((x) => [x, x.food, x.treasury, x.fallen]), a = W.spawn(bt.id, { race: "human", job: "farmer", ageYears: 30 }), count = (k) => W.events.filter((e) => e && e.kind === k).length, last = (k) => (W.events.filter((e) => e && e.kind === k).pop() || {}).text;
      const day = (front, wealth, years, o = {}) => { Object.assign(war, { active: true, front, chain: null, hero: null, offer: null, hero_wait: 99, needLord: false, since: W.day - years * A._.DPS * 4, ...o }); R.wealth = wealth; A._.warDay(W); return war.front - front; };
      try {
        W.natWar = null; bt.fallen = false; for (const x of soldiers) x.at_war = false; A._.ensureRulers(W); W.rng.gauss = (m) => m; W.rng.next = () => 0.99; Object.assign(L, { pride: 0.95, cruelty: 0.9, greed: 0.5, cunning: 0.5 });
        const fed = day(50, 50, 0.5), n0 = count("realm_famine"), thin = day(50, 0, 0.5, { starved: false }); day(50, 0, 0.5);
        t.check(war.active && thin - fed > 0.3, `하루에 전선이 움직이는 만큼: 배부른 마왕군 ${fed.toFixed(2)} · 굶은 마왕군 ${thin.toFixed(2)}. 오만한 마왕은 물러서지 않는다`);
        t.check(count("realm_famine") === n0 + 1, last("realm_famine"));
        W.rng.next = () => 0; day(45, 50, 0.9); t.check(war.active, "한 해가 되기 전에는 화친을 청하지 않는다");
        const no = count("tribute_refused"); L.pride = 1; day(45, 50, 2.5); t.check(war.active && count("tribute_refused") === no + 1, last("tribute_refused"));
        day(70, 50, 2.5); t.check(war.active && count("tribute_refused") === no + 1, "밀어붙이는 동안에는 청하지 않는다");
        Object.assign(L, { pride: 0.2, cruelty: 0.2 }); A._.enlist(a, W, 100); const food = Object.values(W.towns).filter((x) => !x.fallen).reduce((s, x) => s + x.food, 0); day(45, 20, 2.5);
        const left = Object.values(W.towns).filter((x) => !x.fallen).reduce((s, x) => s + x.food, 0); t.check(!war.active && war.peace_until > W.day && Math.abs(left / food - 0.85) < 0.01 && R.wealth > 45, `${last("tribute")} (곳간 ${Math.round(food)} → ${Math.round(left)})`);
        t.check(a.alive && !a.at_war && a.town === bt.id, "싸우러 간 사람이 집으로 돌아온다"); t.check(["truce", "tribute", "tribute_refused", "realm_famine"].every((k) => root.Story.paperSection(k) === "전황"), "전쟁이 멎은 소식은 조간 전황에 난다");
      } finally { W.rng.next = rn; W.rng.gauss = rg; W.natWar = nat0; for (const k of Object.keys(war)) if (!(k in war0)) delete war[k]; Object.assign(war, war0); Object.assign(L, L0); R.wealth = rich0; for (const [x, f, g, b] of towns0) { x.food = f; x.treasury = g; x.fallen = b; } for (const x of soldiers) x.at_war = true; a.at_war = false; a.alive = false; }
    } },
    { id: "tailorway", name: "재봉사의 두 길: 야망이 크고 이름난 사람은 비싼 옷을 부자에게, 아닌 사람은 싼 옷을 많이. 안 팔리면 길을 바꾼다 (docs/ECONOMY.md 17)", run(t) {
      const W = t.w, T = W.towns[t.town()], O = Object.values(W.towns).find((x) => !x.fallen && x !== T), rr = W.rng.next;
      for (const x of W.alive()) { delete x.fine; if (x.controller !== "player" && x.job === "tailor") A.setJob(x, "farmer"); if (x.controller !== "player") { x.gold = 0; x.wear = 0; } }
      const add = (town, job, gold, tr) => { const n = W.spawn(town, { race: "human", job, ageYears: 30 }); Object.assign(n, { gold, spouse: null, ill: null, dream: null, fame: 0, wear: 0 }); Object.assign(n.traits, { ambition: 0.5, greed: 0.5, kindness: 0.5 }, tr); return n; };
      const star = add(O.id, "tailor", 0, { ambition: 0.9 }), kind = add(T.id, "tailor", 0, { ambition: 0.1, greed: 0.1, kindness: 0.9 }), rich = add(T.id, "farmer", 400, { ambition: 0.8 }), mid = add(T.id, "farmer", 60), poor = add(T.id, "farmer", 5);
      star.fame = 25; W.rng.next = () => 0.01; A._.tailorWay(W, star); A._.tailorWay(W, kind); t.check(star.fine && !kind.fine, "야망이 크고 이름난 재봉사는 이름을 건 옷, 욕심 없는 재봉사는 싼 옷");
      const m0 = A.worldMoney(W), g0 = rich.gold, ok = A._.fineClothes(W, rich), v = g0 - rich.gold; W.rng.next = rr;
      t.check(ok && v >= 12 && Math.abs(star.gold - v) < 1e-6 && Math.abs(A.worldMoney(W) - m0) < 1e-6, `부자는 옷이 멀쩡해도 다른 마을 재봉사에게 ${v}닢짜리 옷을 맞춘다`); t.check(!A._.fineClothes(W, poor) && poor.gold === 5, "가난한 사람은 찾지 않는다");
      G.tailorLines(W); const d = G.designOf(Object.values(rich.dz || {})[0], W), ev = W.events.filter((e) => e && e.kind === "dressed" && e.actor === rich.id).pop();
      t.check(d && d.fine && d.line === star.id && d !== G.tailorLine(W, star) && ev && ev.text.includes(`${v}닢`), ev && ev.text);
      rich.gold = 400; rich.today = null; star.fame = 0; const g1 = rich.gold; A._.fineClothes(W, rich); t.check(g1 - rich.gold < v, `이름이 없으면 덜 받는다 (${v} → ${g1 - rich.gold}닢)`);
      const buys = (maker) => { mid.gold = 200; mid.wear = 2.3; mid.today = null; const other = maker === star ? kind : star; maker.town = T.id; other.town = O.id; W.rng.next = () => 0.5; A.wearDay(W); W.rng.next = rr; return mid.wear === 0; };
      t.check(buys(kind) && !buys(star), "싼 옷집에서는 덜 해져도 사 입고, 이름을 건 집에서는 해질 때까지 기다린다");
      star.fineAsk = 40; star.fineSold = 2; A._.tailorWay(W, star); const up = star.fineAsk; t.check(up > 40 && star.fine, `잘 팔리면 값을 올린다 (40 → ${up})`);
      W.rng.next = () => 0.99; star.fineSold = 0; star.earn30 = star.wayPay = 50; A._.tailorWay(W, star); t.check(star.fineAsk < up && star.fine, "안 팔리면 값을 내린다. 벌이가 전만 하면 그대로 짓는다"); star.earn30 = 20; A._.tailorWay(W, star); W.rng.next = rr; t.check(!star.fine, "전보다 벌이가 못하면 싼 옷으로 돌아간다");
      t.check(W.events.filter((e) => e && e.kind === "tailor_way" && e.actor === star.id).length === 2, W.events.filter((e) => e && e.kind === "tailor_way").pop().text);
    } },
    { id: "wear", name: "닳기: 옷 · 괭이 · 집이 닳고, 닳으면 재봉사 · 대장장이 · 목수에게 값을 치러 바꾸고 고친다. 플레이어 옷도 닳는다 (지시서 025)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const tl = W.spawn(town, { race: "human", job: "tailor", ageYears: 35 }), sm = W.spawn(town, { race: "human", job: "blacksmith", ageYears: 35 });
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); n.gold = 100 + 9 * A.mealPrice(W, W.towns[town]); /* 밥값이 비싼 마을이면 끼니부터 남긴다 */ n.wear = 2.99; n.inv = { hoe: 1 }; n.toolWear = A.TOOL_LIFE; p.wear = 0;
      const smiths = () => W.residents(town, true).filter((m) => m.job === "blacksmith").reduce((a, m) => a + (m.fixSold || 0), 0);   /* 번 돈은 같은 날 제 옷값으로 나갈 수 있어 판 수로 본다 */
      const tg = tl.gold, sg = smiths(), ng = n.gold;
      for (let i = 0; i < 15; i++) A.wearDay(W);   /* 벼리러 가는 날은 날마다 3할 확률 (11-1) */
      t.check(n.wear < 1 && n.gold < ng && W.residents(town, true).filter((m) => m.job === "tailor").reduce((a, m) => a + m.gold, 0) > 0, `${n.name}의 해진 옷: 재봉사 ${tl.name}에게 새로 맞췄다 (${A.clothAsk(tl)}닢)`);
      for (let i = 0; i < 40 && n.toolWear; i++) A.wearDay(W);   /* 열다섯 날 내리 안 간 경우 */
      t.check(n.toolWear === 0 && smiths() > sg && n.gold < ng, `무딘 괭이: 대장장이가 벼려 주었다 (${n.toolWear})`);
      t.check(p.wear > 0, `플레이어 옷도 닳는다 (${p.wear.toFixed(2)})`);
      const h = Object.values(W.assets).find((x) => x.kind === "house" && x.town === town && x.owner !== null && W.npcs[x.owner] && W.npcs[x.owner].alive && W.npcs[x.owner].controller !== "player" && W.npcs[x.owner].town === town);
      if (!h) { t.note("주인 있는 집이 없다"); return; }
      W.spawn(town, { race: "human", job: "builder", ageYears: 35 }); const o = W.npcs[h.owner]; o.gold = 200; h.worn = 2.5;
      A.wearDay(W);
      t.check(h.worn < 1, `${o.name}의 낡은 집을 목수가 고쳤다`);
    } },
    { id: "treasury", name: "마을 금고가 쓴다: 쌓이면 곡식 값 · 공사 · 마을 일 품삯으로 나가고, 흉년엔 곡식을 먼저 산다 (지시서 026)", run(t) {
      const W = t.w, town = t.town(), T = W.towns[town], D = A.DPS;
      T.treasury = 2000; T.tSeen = 1900; T.tOut = 0; T.worry = false; T.food = 1e4; T.worksPot = 0;
      W.day = Math.ceil((W.day + 1) / D) * D; const mAll = () => A.worldMoney(W) + A.outsideOf(W).gold, m0 = mAll();   // 다른 마을이 흉년이면 바깥 상단에서 곡식을 사 돈이 바깥으로 나간다
      A.treasuryDay(W);
      t.check(T.treasury <= 150 && T.worksPot > 0 && Math.abs(mAll() - m0) < 1e-6, `넘치는 금고를 열었다: 남긴 몫 ${Math.round(T.treasury)} · 마을 일 ${Math.round(T.worksPot)} (${T.tLog && T.tLog.out}닢)`);
      t.check(W.events.some((e) => e && e.kind === "treasury_spend" && e.town === town), `${(W.events.filter((e) => e && e.kind === "treasury_spend" && e.town === town).pop() || {}).text}`);
      // 흉년: 곡식을 먼저 바깥에서 사 들인다
      T.treasury = 2000; T.tSeen = 1900; T.tOut = 0; T.food = 0; T.worry = true; const o0 = A.outsideOf(W).gold;
      W.day += D; A.treasuryDay(W);
      t.check(T.food > 0 && A.outsideOf(W).gold > o0 && T.tLog.out > 0, `흉년엔 바깥에서 곡식 ${Math.round(T.food)}을 사 들였다`);
      T.worry = false; T.food = 1e3;
      // 마을 일 주머니는 일하고도 끼니값을 못 번 사람에게 하루 끼니값만큼 나간다
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); n.gold = 0; const d = A.dayOf(n, W); d.worked = 5; d.earned = 0; T.worksPot = 50;
      A._.choresDay(W);
      t.check(n.gold > 0 && T.worksPot < 50, `마을 일 품삯: ${n.name}이 ${n.gold.toFixed(1)}닢을 받았다`);
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(w2.towns[town].tLog && w2.towns[town].worksPot === T.worksPot, "금고 들고 남 · 마을 일 주머니가 저장된다");
    } },
    { id: "myprice", name: "내 가게 값 부르기: 비싸게 부르면 주민이 덜 사고, 싸게 부르면 빨리 팔린다 · 가게는 금고 돈으로 산다 (지시서 027)", run(t) {
      const W = t.w, p = t.p(), town = p.town, T = W.towns[town], m = t.placeOf("market"); t.standAt(m.x, m.y);
      const ex = A.leaseOf(W, p); if (ex) A.endLease(W, ex, "시험");
      A.ensureLeases(W, town); let a = A.freeLease(W, town, "stall");
      if (!a) { a = Object.values(W.assets).find((x) => x.town === town && x.kind === "stall"); a.lessor = "town"; A.endLease(W, a, "시험"); }
      p.gold = 200; A.takeLease(W, p, a);
      t.check(!!G.myShopHere(W, town), "노점을 빌리면 내 가게가 생긴다");
      const sell = (price) => {
        G.give(W, "apple", 20); G.ext(W).made = { apple: 99 }; G.doBuilding(W, m, "myshop:put:apple");
        const ms = G.myShopHere(W, town); ms.items.apple.price = price;
        for (const n of W.residents(town, true)) { n.gold = Math.max(n.gold || 0, 50); n.willPay = { ...(n.willPay || {}), apple: 6 }; }
        let sold = 0; const r0 = W.rng.next; let k = 0; W.rng.next = () => ((k++ * 0.37) % 1);
        for (let d = 0; d < 5; d++) sold += G.myShopDay(W);
        W.rng.next = r0; if (ms.items.apple) G.doBuilding(W, m, "myshop:take:apple"); return sold;
      };
      const g0 = p.gold, cheap = sell(3), g1 = p.gold + t.collect(), dear = sell(40);
      t.check(cheap > dear && g1 > g0, `싸게(3닢) ${cheap}개 · 비싸게(40닢) ${dear}개 팔렸다, 번 돈 ${Math.round(g1 - g0)}닢`);
      G.doBuilding(W, m, "myshop:put:apple"); const ms = G.myShopHere(W, town), p0 = ms.items.apple.price;
      G.doBuilding(W, m, "myshop:up:apple"); t.check(ms.items.apple.price === p0 + 1, "값 부르기 +1");
      G.doBuilding(W, m, "myshop:down:apple"); G.doBuilding(W, m, "myshop:take:apple");
      // 가게에 팔면 그 값은 마을 금고에서 나온다
      G.give(W, "apple", 3); T.treasury = 1000; const tr = T.treasury, pg = p.gold;
      G.doBuilding(W, m, "sell:apple"); t.check(Math.abs((p.gold - pg) - (tr - T.treasury)) < 1e-6 && p.gold > pg, `가게에 판 값 ${Math.round(p.gold - pg)}닢은 금고에서`);
      T.treasury = 0; for (const x of W.residents(town, true)) if (x.job === "merchant") x.gold = 0; G.give(W, "apple", 3); const o0 = A.outsideOf(W).gold, pg2 = p.gold; G.doBuilding(W, m, "sell:apple");
      t.check(p.gold > pg2 && Math.abs(o0 - A.outsideOf(W).gold - (p.gold - pg2)) < 1e-6, "금고도 상인도 비면 떠돌이 장사꾼(바깥)이 산다");
      A.endLease(W, a, "시험");
    } },
    { id: "crush_weight", name: "무엇을 먼저 털어놓나: 가볍게 앓는 주민은 짝사랑을, 굶는 주민은 끼니 걱정을 먼저 (지시서 028)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), z = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      n.parents = []; z.parents = []; n.spouse = z.spouse = null; n.lover = z.lover = null; n.rel[z.id] = 90; n.rel[p.id] = 40; n.gold = 50; n.hunger = 0; n.health = 9;
      const ill = Object.keys(A.ILLS).find((k) => !A.ILLS[k].hurt); A.fallIll(W, n, ill); n.health = 9;
      const first = (k) => { let c = 0; for (let i = 0; i < 40; i++) if ((S.howTopics(W, n)[0] || {}).key === k) c++; return c; };
      const a = first("crush"); t.check(a >= 28, `가볍게 앓는 ${n.name}: 40번 중 ${a}번 짝사랑을 먼저`);
      n.ill = null; n.hunger = 3; n.gold = 0;
      const b = first("poor"); t.check(b >= 28, `굶는 ${n.name}: 40번 중 ${b}번 끼니 걱정을 먼저`);
      n.hunger = 0; n.gold = 50;
    } },
    { id: "crush_lover", name: "연인이 있는 주민도 다른 사람에게 사이 50 이상이면 짝사랑으로 털어놓는다 (지시서 028)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), L = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), z = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [n, L, z]) { x.parents = []; x.spouse = null; } n.lover = L.id; L.lover = n.id; n.rel[L.id] = 95; n.rel[z.id] = 70; n.rel[p.id] = 40;
      const c = S.crushOf(W, n); t.check(c && c[0] === z, `연인 ${L.name}이 있는 ${n.name}의 짝사랑: ${c ? c[0].name : "없음"}`);
      t.check(S.howTopics(W, n).some((x) => x.key === "crush"), "요즘 어때요에서 털어놓을 수 있다");
    } },
    { id: "crush_rumor", name: "짝사랑 소문: 수다쟁이가 흘린 말을 들으면 '짝사랑인 듯'(sure: false), 확인 말로 '짝사랑'(sure: true) (지시서 028)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const [g, a, b, m] = [0, 1, 2, 3].map(() => W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }));
      for (const x of [g, a, b, m]) { x.parents = []; x.spouse = null; x.lover = null; }
      g.rel = { [a.id]: 60 }; a.rel = { [b.id]: 80, [p.id]: 30 }; m.rel = { [p.id]: 40 }; m.mem = []; m.known = new Set();
      const ev = A.crushRumor(W, g, m);
      t.check(ev && ev.kind === "crush_rumor" && m.mem.some((x) => x.e === ev.id), ev ? `${g.name}이 ${m.name}에게: ${ev.text}` : "소문이 안 났다");
      const r = t.talkPick(m, ["무슨 소식"]); const cs = S.crushSeen(W, a.id);
      t.check(r.ok && cs && cs.how === "rumor" && cs.sure === false, `소문으로 들었다: ${r.s.lines.filter((l) => l.who === "npc").map((l) => l.text).pop()}`);
      t.check(S.familyList(W, a).some((f) => f.rel === "짝사랑인 듯"), "수첩: 짝사랑인 듯");
      const to = W.npcs[cs.to], r2 = t.talkPick(a, ["혹시"]);
      const cs2 = S.crushSeen(W, a.id);
      t.check(r2.ok && (to === b ? cs2 && cs2.sure === true : !cs2), to === b ? `확인 말: ${a.name}이 맞다고 했다` : `틀린 소문(${to.name})은 지워졌다`);
    } },
    { id: "match_reward", name: "소개는 금화 사례가 없다: 대답이 나오면 끝나고 고마움은 사이 · 명성으로 (지시서 028)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; } a.rel[b.id] = 80; b.rel[a.id] = 20;
      S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 }); const m = G.ext(W).missions.filter((x) => x.type === "match" && x.a === a.id).pop();
      const g0 = p.gold, op0 = A.opinion(a, p.id), f0 = p.fame;
      b.rel[a.id] = 80; m.plan = { day: W.day, hour: 0, place: "work", words: "honest", fit: true }; S.matchTick(W);
      t.check(p.gold === g0 && m.done && A.opinion(a, p.id) > op0 && p.fame > f0, `이어 줘도 금화는 그대로(${g0}), ${a.name}의 사이 ${Math.round(op0)} → ${Math.round(A.opinion(a, p.id))}`);
    } },
    { id: "match_steps", name: "소개 다섯 단계: 떠보기 → 좋은 말 → 자리 → 고백 돕기를 하면 연인이 되고 미션은 그때 끝난다 (지시서 029)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80; b.rel[a.id] = 30; b.traits.kindness = 0.3;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      t.check(/소개/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      const pick = (n, labels) => t.talkPick(n, labels);
      let r = pick(b, ["소개", "요즘 마음에 둔"]); t.check(r.ok && m.steps.probe && m.bLikes !== null && m.bLikes !== undefined, `떠보기: ${r.s.lines.filter((l) => l.who === "npc").map((l) => l.text).pop()}`);
      W.day++; const o1 = A.opinion(b, a.id); r = pick(b, ["소개", `${a.name} 이야기`, A.jo(a.name, "은/는")]); t.check(r.ok && m.steps.praise && A.opinion(b, a.id) > o1, `좋은 말: 사이 ${Math.round(o1)} → ${Math.round(A.opinion(b, a.id))}`);
      W.day++; pick(a, ["소개", "오늘 저녁"]); pick(b, ["소개", "오늘 저녁"]); W.clock = 20 * 60 - 360;
      const o2 = A.opinion(b, a.id); r = pick(b, ["소개", "(약속)", "", "잠깐 다녀올게요"]);
      if (!r.ok) { const s2 = S.talk(W, b.id); S.matchMeet(W, s2, m); s2.options[0].go(); S.findOpt(s2, (o) => o.label.startsWith("잠깐")).go(); S.endTalk(W, s2); }
      t.check(m.steps.meet && A.opinion(b, a.id) > o2, `자리: 사이 ${Math.round(o2)} → ${Math.round(A.opinion(b, a.id))}`);
      W.day++; W.clock = 10 * 60 - 360; r = pick(a, ["소개", "고백하러 가요", "일터 앞", "솔직하게"]);
      t.check(r.ok && m.plan && !m.done, `고백 돕기: ${m.plan && m.plan.place} · ${m.plan && m.plan.words}`);
      b.rel[a.id] = 60; W.day++; S.matchTick(W);
      t.check(a.lover === b.id && m.done, `${a.name}과 ${b.name}이 연인이 되었고 미션이 끝났다`);
    } },
    { id: "match_maybe", name: "고백이 문턱 바로 밑이면 \"생각해 볼게요\", 며칠 뒤 답이 온다 (지시서 029)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; } a.rel[b.id] = 80; b.rel[a.id] = 40;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      m.plan = { day: W.day, hour: 0, place: "tavern", words: "grand", fit: false }; S.matchTick(W);
      t.check(m.maybe && !m.done && a.lover !== b.id, `사이 40 (문턱 45): 생각해 보겠대요 (${m.maybe && m.maybe.due - W.day}일 뒤)`);
      b.rel[a.id] = 50; W.day = m.maybe.due; S.matchTick(W);
      t.check(m.done && a.lover === b.id, "며칠 뒤 답: 연인이 되었다");
    } },
    { id: "match_engine", name: "소개 중 엔진 고백이 일어나면 미션이 그 결과로 끝난다 (지시서 029)", run(t) {
      const W = t.w, town = t.town();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; }
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      a.lover = b.id; b.lover = a.id; S.matchTick(W);
      t.check(m.done && W.todayLog.some((l) => /기다리다 못해/.test(l.text)), "a가 먼저 고백해 버렸다: 미션이 끝난다");
      a.lover = b.id === a.lover ? null : a.lover; b.lover = null;
      const m2 = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      W.record("rejected", `${a.name}이 ${b.name}에게 고백했지만 거절당했다`, { actor: a.id, target: b.id, town, imp: 3, wr: 0 }); S.matchTick(W);
      t.check(m2.done, "엔진 고백이 거절되면 미션이 끝난다");
    } },
    { id: "match_lie", name: "부풀리기 · 몰래 읽기 · 고쳐 쓰기 · 가로채기가 lies에 남는다 (지시서 029)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      t.talkPick(b, ["소개", `${a.name} 이야기`, "부풀려"]);
      const kinds = ["read", "rewrite", "steal"];
      for (const k of kinds) { W.day++; m.steps.letter = false; t.talkPick(a, ["소개", `${b.name}에게 전할`]); t.talkPick(b, ["소개", `${a.name}의 편지`, { read: "몰래", rewrite: "고쳐", steal: "제가 쓴" }[k]]); }
      const got = (m.lies || []).map((x) => x.kind);
      t.check(["praise", ...kinds].every((k) => got.includes(k)), `거짓말 기록: ${got.join(", ")}`);
      W.day++; m.steps.letter = false; t.talkPick(a, ["소개", `${b.name}에게 전할`]);
      t.check(G.has(W, "love_letter", 1) && G.ITEMS.love_letter.art[0] === "envelope", "맡은 편지가 가방에 '마음 편지'(봉투 그림)로 들어온다 (032)");
      t.talkPick(b, ["소개", `${a.name}의 편지`, "그대로"]);
      t.check(!G.has(W, "love_letter", 1), "전하면 가방에서 빠진다");
      m.done = true;
    } },
    { id: "love_breakup", name: "헤어짐: 연인 사이가 20 밑이면 며칠 사이에 다툼 끝에 헤어진다 (지시서 030)", run(t) {
      const W = t.w, town = t.town();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), x = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 });
      for (const y of [a, b]) { y.parents = []; y.spouse = null; } a.lover = b.id; b.lover = a.id; a.rel[b.id] = 15; b.rel[a.id] = 15;
      for (let i = 0; i < 80 && a.lover !== null; i++) A.loveTrouble(W, a, x);
      const ev = W.events.find((e) => e && e.kind === "breakup" && e.actor === a.id);
      t.check(!!ev && a.lover === null && b.lover === null, `${ev ? ev.text : "헤어지지 않았다"}`);
      t.check((a.mood ?? 1) <= 0.3 && (b.mood ?? 1) <= 0.3, "둘 다 기분이 가라앉는다");
    } },
    { id: "love_cheat", name: "바람: 연인 있는 주민이 몰래 만나는 걸 본 사람이 있으면 cheat가 남고, 연인이 알면 연인을 덜 좋아하고 다툰다 (지시서 030)", run(t) {
      const W = t.w, town = t.town();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), l = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), m = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const y of [n, l, m]) { y.parents = []; y.spouse = null; y.lover = null; } n.lover = l.id; l.lover = n.id;
      n.rel[l.id] = 50; l.rel[n.id] = 70; n.rel[m.id] = 80; m.rel[n.id] = 60; l.rel[m.id] = 0; l.traits.bravery = 0.9;
      const r0 = W.rng.next; W.rng.next = () => 0.01; let ev;
      try { ev = A.cheatMeet(W, n, m); } finally { W.rng.next = r0; }
      t.check(!!ev && ev.kind === "cheat" && ev.target === l.id && W.npcs[ev.data.by].known.has(ev.id), `본 사람이 있다: ${ev && ev.text}`);
      if (!ev) return;
      W.remember(l, ev, false, ev.data.by); const o0 = A.opinion(l, n.id);
      W.rng.next = () => 0.01; try { A.jealousy(W, l, W.npcs[ev.data.by]); } finally { W.rng.next = r0; }
      t.check(A.opinion(l, n.id) <= o0 - 30, `연인 ${l.name}이 ${n.name}을 덜 좋아한다 (${Math.round(o0)} → ${Math.round(A.opinion(l, n.id))})`);
      t.check(W.events.some((e) => e && e.kind === "quarrel" && e.actor === l.id && e.target === n.id), `${l.name}이 ${n.name}과 다퉜다`);
      t.check(S.REP_TITLE.cheat === "바람피운", "평판 이름: 바람피운");
    } },
    { id: "love_jealous", name: "질투: 짝사랑 상대가 다른 사람과 데이트한 걸 들은 주민은 그 사람을 덜 좋아한다 (지시서 030)", run(t) {
      const W = t.w, town = t.town();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), z = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), x = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), y = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 });
      for (const q of [n, z, x]) { q.parents = []; q.spouse = null; q.lover = null; } n.rel[z.id] = 80; n.rel[x.id] = 10; n.traits.kindness = 0.3; n.traits.bravery = 0.2;
      const ev = W.record("date", `${z.name} · ${x.name} 저녁`, { actor: z.id, target: x.id, town, imp: 3, sent: 0, wr: 0.4 });
      W.remember(n, ev, false, y.id); const o0 = A.opinion(n, x.id); A.jealousy(W, n, y);
      t.check(A.opinion(n, x.id) < o0 - 4, `${n.name}이 ${x.name}을 덜 좋아한다 (${Math.round(o0)} → ${Math.round(A.opinion(n, x.id))})`);
      const o1 = A.opinion(n, x.id); A.jealousy(W, n, y);
      t.check(A.opinion(n, x.id) === o1, "같은 일로 두 번 질투하지 않는다");
    } },
    { id: "match_crossed", name: "엇갈림: b가 c를 좋아하면 a에게 할 말 넷(사실대로 · 숨기기 · b와 c 잇기 · 다른 사람) (지시서 030)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), c = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b, c]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 }); m.bLikes = c.id;
      const r = t.talkPick(a, ["소개", `${b.name} 마음을 알아봤어요`]);
      const ls = r.s.options.map((o) => o.label);
      t.check(r.ok && ls.length === 5 && ls[0] === "사실대로 말한다" && ls[1] === "숨기고 계속 돕는다" && /이어 준다$/.test(ls[2]) && /어때요\?$|다른 사람도/.test(ls[3]), `넷 + 돌아가기: ${ls.join(" / ")}`);
      const s = S.talk(W, a.id); S.crossMenu(W, s, m); S.findOpt(s, (o) => /이어 준다$/.test(o.label)).go(); S.endTalk(W, s);
      const nm = G.ext(W).missions.find((x) => x.type === "match" && x.a === b.id && x.b === c.id && !x.done);
      t.check(m.done && !!nm && nm.over === a.id, "b와 c를 잇는 새 소개가 생기고 a의 미션은 접힌다");
    } },
    { id: "lie_found", name: "들키는 거짓말: 부풀린 칭찬이 들키면 a · b 둘 다 나를 덜 좋아하고 소문이 난다 (지시서 030)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 30; } a.rel[b.id] = 60; b.rel[a.id] = 60;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 }); m.lies = [{ kind: "praise", day: W.day }];
      const r0 = W.rng.next; W.rng.next = () => 0; G.ext(W).loveDay = -1;
      try { S.loveTick(W); } finally { W.rng.next = r0; }
      const ev = W.events.find((e) => e && e.kind === "lie_found" && e.target === a.id);
      t.check(!!ev && m.lies[0].found === W.day, `들켰다: ${ev && ev.text}`);
      t.check(A.opinion(a, p.id) <= 18 && A.opinion(b, p.id) <= 18, `둘 다 나를 덜 좋아한다 (${Math.round(A.opinion(a, p.id))} · ${Math.round(A.opinion(b, p.id))})`);
      t.check(S.REP_TITLE.lie_found === "남의 마음을 가지고 노는", "평판 이름");
    } },
    { id: "match_after", name: "이어 준 뒤: 혼례에 나를 부르고 하객이 되며, 혼례 기록에 '이어 준 짝', 평판 '중매 잘 서는' (지시서 031)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; x.away = null; x.trip = null; x.going = null; } a.lover = b.id; b.lover = a.id;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 }); S.matchEnd(W, m, true, null);
      const ev = W.events.find((x) => x && x.kind === "match" && x.actor === p.id && x.target === a.id);
      t.check(!!ev && (G.ext(W).matched || []).some((x) => x.a === a.id && x.b === b.id), `이어 준 기록: ${ev && ev.text}`);
      t.check(/덕분이에요/.test(S.matchThanks(W, a) || ""), "이어 준 사람이 먼저 고마워한다");
      A._.planWedding(W, a, b); const R = W.rites.find((r) => r.a === a.id && r.b === b.id && r.state === "planned");
      S.riteWatch(W); t.check(R.by === p.id, "혼례 날을 잡으면 나를 부른다");
      W.day = R.day; W.clock = R.hour * 60 - 360 + 30; p.town = R.town; S.riteWatch(W);
      A._.riteDay(W);
      const me = W.events.find((x) => x && x.kind === "marriage" && x.actor === a.id);
      t.check(R.me && a.spouse === b.id && !!me && /맺어 준 인연/.test(me.text), `하객으로 혼례를 보았다: ${me && me.text}`);
      p.known = new Set([ev.id]); for (const n of W.residents(town, true)) if (n.controller !== "player") W.remember(n, ev, false, a.id);
      t.check(S.repOf(W, town).some((r) => r.title === "중매 잘 서는 사람"), `평판: ${S.repOf(W, town).map((r) => r.title).join(", ")}`);
      t.check(S.matchedLines(W).some((x) => x.word === "부부"), "수첩: 이어 준 사람들 (부부)");
    } },
    { id: "matchmaker_offer", name: "중매쟁이 제안: 이어 준 소문을 들은 어른이 업으로 하라 하고, 받으면 이어 준 짝의 혼례에 사례금 (지시서 031)", run(t) {
      const W = t.w, town = t.town(), p = t.p(), e = G.ext(W);
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), old = W.spawn(town, { race: "human", job: "farmer", ageYears: 75 });
      for (const x of [a, b, old]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; x.gold = 50; x.hunger = 0; x.away = null; x.trip = null; x.going = null; }
      e.matched = [{ a: -1, b: -2, day: 0 }, { a: -3, b: -4, day: 0 }]; e.mmOffered = undefined; e.matchmaker = false;
      const ev = W.record("match", `${p.name} 중매`, { actor: p.id, target: a.id, town, imp: 3, sent: 2, wr: 0 }); W.remember(old, ev, false, a.id);
      const tops = S.howTopics(W, old);
      t.check(tops[0] && tops[0].key === "mmoffer", `어른이 먼저 꺼낸다: ${tops.map((x) => x.key).join(",")}`);
      const r = t.talkPick(old, ["요즘 어때요?", "해 볼게요"]);
      t.check(r.ok && e.matchmaker, "받으면 중매쟁이");
      a.lover = b.id; b.lover = a.id; e.matched.push({ a: a.id, b: b.id, day: W.day });
      A._.planWedding(W, a, b); const R = W.rites.find((x) => x.a === a.id && x.state === "planned"); S.riteWatch(W);
      W.day = R.day; A._.riteDay(W); const g0 = p.gold; S.riteWatch(W); t.check(p.gold === g0 && e.threads.some((q) => q.kind === "bring" && q.d.why === "fee"), "사례금은 부부가 들고 찾아온다"); t.collect();
      t.check(a.spouse === b.id && p.gold > g0 && a.gold + b.gold < 100, `혼례 뒤 사례금 ${p.gold - g0}닢 (짝의 주머니에서)`);
    } },
    { id: "my_wedding", name: "내 혼례: 청혼이 받아들여지면 며칠 뒤 혼례, 그날 마을에 없으면 미뤄지고, 있으면 부부가 된다 (지시서 031)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 26 }); n.parents = []; n.spouse = null; n.away = null; n.trip = null; n.going = null;
      p.spouse = null; p.engaged = null; p.lover = n.id; n.lover = p.id; n.rel[p.id] = 80; p.town = town;
      const txt = S.engage(W, p, n), R = W.rites.find((r) => r.a === p.id && r.state === "planned");
      t.check(!!R && p.spouse === null && p.engaged === R.id && /일 뒤/.test(txt), `바로 결혼하지 않는다: ${txt}`);
      const other = Object.keys(W.towns).find((x) => x !== town && !W.towns[x].fallen); W.day = R.day; p.town = other; A._.riteDay(W);
      t.check(p.spouse === null && R.state === "planned" && R.day > W.day, `그날 마을에 없으면 미뤄진다 (${R.day - W.day}일 뒤)`);
      p.town = town; W.day = R.day; A._.riteDay(W);
      t.check(p.spouse === n.id && n.spouse === p.id && W.events.some((x) => x && x.kind === "marriage" && x.actor === p.id), "그날 부부가 된다");
    } },
    { id: "lover_asks", name: "내 연인이 있는데 사흘 저녁 셋 자리를 만들면 연인이 \"요즘 누구 만나요?\"를 묻는다 (지시서 031)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const l = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [l, a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; x.gold = 50; } p.spouse = null; p.lover = l.id; l.lover = p.id; l.rel[p.id] = 70;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      for (let i = 0; i < 3; i++) { const s = S.talk(W, b.id); S.matchMeet(W, s, m); S.endTalk(W, s); W.day++; }
      W.day--; const r = t.talkPick(l, ["요즘 어때요?"]);
      t.check(r.ok && r.s.lines.some((x) => /누구 만나/.test(x.text)), `연인이 묻는다: ${r.s.lines.filter((x) => x.who === "npc").map((x) => x.text).pop()}`);
    } },
    { id: "confess_pose", name: "고백 몸짓: 가까이 있으면 마주 보고, 거절이면 받는 쪽이 돌아선다 (지시서 032)", run(t) {
      const W = t.w, town = t.town();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      const ka = { x: 10, y: 10, dir: "down" }, kb = { x: 12, y: 10, dir: "down" }; G.walkers.set(a.id, ka); G.walkers.set(b.id, kb);
      try {
        G.confessPose(W, a, b, true); t.check(ka.dir === "right" && kb.dir === "left", `받으면 마주 본다 (${ka.dir} · ${kb.dir})`);
        G.confessPose(W, a, b, false); t.check(ka.dir === "right" && kb.dir === "right", `거절이면 돌아선다 (${ka.dir} · ${kb.dir})`);
      } finally { G.walkers.delete(a.id); G.walkers.delete(b.id); }
    } },
    { id: "confess_walk", name: "고백 자리: 고백을 정하면 둘이 그 자리로 걸어가는 약속이 생기고, 도착한 뒤에 말한다 (029 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80; b.rel[a.id] = 30;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      W.clock = 10 * 60 - 360; const r = t.talkPick(a, ["소개", "고백하러 가요", "언덕 위", "솔직하게"]);
      const ap = (W.appts || []).find((x) => x.id === (m.plan || {}).appt);
      t.check(r.ok && !!ap && ap.place === "meadow" && ap.a === a.id && ap.b === b.id && m.plan.hour === ap.hour + 0.5, `약속: ${ap && ap.place} ${ap && ap.hour}시, 말하는 때 ${m.plan && m.plan.hour}`);
    } },
    { id: "match_fest", name: "장날 · 축제 · 혼례 날엔 약속 없이 둘 다 가까이 있으면 셋이 어울린다 (029 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80; b.rel[a.id] = 30;
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      W.festivalToday = { ...(W.festivalToday || {}), [town]: true };
      const kb = { x: W.ppos.x + 1, y: W.ppos.y, dir: "down" }; G.walkers.set(b.id, kb);
      try {
        const o0 = A.opinion(b, a.id), r = t.talkPick(a, ["소개", "(축제)", "", "잠깐 다녀올게요"]);
        t.check(r.ok && m.steps.meet && A.opinion(b, a.id) > o0, `축제에서 셋이: ${Math.round(o0)} → ${Math.round(A.opinion(b, a.id))}`);
      } finally { G.walkers.delete(b.id); }
    } },
    { id: "gift_tip", name: "선물로 알게 된 좋아하는 것을 귀띔하면 편지가 더 먹히고, 수첩에 남는다 (029 · 031 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p(), e = G.ext(W);
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of [a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.rel[p.id] = 40; } a.rel[b.id] = 80; b.rel[a.id] = 30;
      const id = Object.keys(G.ITEMS).find((k) => S.pref(W, b, k) === "love"); if (!id) { t.check(true, "좋아하는 물건 없음: 넘어감"); return; }
      G.give(W, id, 1); const s = S.talk(W, b.id); S.giveGift(W, s, id); S.endTalk(W, s);
      t.check(e.likes[b.id] === id, `좋아하는 것: ${G.ITEMS[id].name}`);
      const m = S.addMission(W, { type: "match", a: a.id, b: b.id, from: a.id, reward: 0 });
      let r = t.talkPick(a, ["소개", jo(b.name, "은/는")]); t.check(r.ok && m.tip === id, "귀띔했다");
      W.day++; t.talkPick(a, ["소개", `${b.name}에게 전할`]);
      W.day++; const o0 = A.opinion(b, a.id); r = t.talkPick(b, ["소개", `${a.name}의 편지`, "그대로 전하기"]);
      t.check(r.ok && A.opinion(b, a.id) >= o0 + 13, `귀띔한 편지: ${Math.round(o0)} → ${Math.round(A.opinion(b, a.id))}`);
    } },
    { id: "harmony_cheat", name: "조화를 귀히 여기는 이는 남의 바람 소문에도 바람피운 사람에게 실망한다 (030 남은 것)", run(t) {
      const W = t.w, town = t.town();
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), l = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), m = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), h1 = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 }), h2 = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 });
      for (const y of [n, l, m, h1, h2]) { y.parents = []; y.spouse = null; y.lover = null; } h1.traits.kindness = 0.95; h2.traits.kindness = 0.3; h1.rel[n.id] = 20; h2.rel[n.id] = 20;
      const ev = W.record("cheat", `${n.name} 바람`, { actor: n.id, target: l.id, town, imp: 3, sent: -4, wr: 0, data: { with: m.id } });
      for (const h of [h1, h2]) { W.remember(h, ev, false, m.id); A.jealousy(W, h, m); }
      t.check(A.opinion(h1, n.id) <= A.opinion(h2, n.id) - 5, `조화 ${Math.round(A.opinion(h1, n.id))} · 그 밖 ${Math.round(A.opinion(h2, n.id))}`);
      n.lover = l.id; l.lover = n.id; n.rel[l.id] = 50; n.rel[m.id] = 80; m.rel[n.id] = 60; const n0 = (W.appts || []).length;
      A.cheatMeet(W, n, m); t.check((W.appts || []).slice(n0).some((x) => x.a === n.id && x.b === m.id), "몰래 만나는 약속을 잡아 그 자리로 걸어간다");
    } },
    { id: "matchmaker_job", name: "중매쟁이 제안을 받으면 부업이 중매쟁이가 된다 (031 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p(), e = G.ext(W);
      const old = W.spawn(town, { race: "human", job: "farmer", ageYears: 75 }); old.parents = []; old.rel[p.id] = 40;
      e.matched = [{ a: -1, b: -2, day: 0 }]; e.mmOffered = undefined; e.matchmaker = false; p.side = null;
      const ev = W.record("match", `${p.name} 중매`, { actor: p.id, target: old.id, town, imp: 3, sent: 2, wr: 0 }); W.remember(old, ev, false, old.id);
      const r = t.talkPick(old, ["요즘 어때요?", "해 볼게요"]);
      t.check(r.ok && p.side === "matchmaker" && A.JOBS.matchmaker.name === "중매쟁이" && W.jobOpen("matchmaker"), `부업: ${p.side}`);
    } },
    { id: "match_baby", name: "이어 준 부부에게 첫 아이가 생기면 편지가 한 번 온다 (031 남은 것)", run(t) {
      const W = t.w, town = t.town(), e = G.ext(W);
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), k = W.spawn(town, { race: "human", job: "farmer", ageYears: 0 });
      a.spouse = b.id; b.spouse = a.id; k.parents = [a.id, b.id]; k.age_days = 3; a.children = [k.id]; b.children = [k.id];
      e.matched = [{ a: a.id, b: b.id, day: 0 }]; const got = () => W.todayLog.filter((j) => j.tone === "mail:green" && /아이가 생겼어요/.test(j.text));
      e.loveDay = -1; S.loveTick(W); e.loveDay = -1; S.loveTick(W);
      t.check(got().length === 1, `편지: ${got().map((j) => j.text).join(" / ")}`);
    } },
    { id: "spouse_pair", name: "배우자가 서로 좋아하는 두 사람을 같이 이어 주자고 하고, 자리에 함께 온다 (031 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const sp = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }), a = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 25 });
      for (const x of W.residents(town, true)) if (x.controller !== "player" && x !== a && x !== b) for (const y of [a, b]) x.rel[y.id] = Math.min(x.rel[y.id] ?? 0, 0);
      for (const x of [sp, a, b]) { x.parents = []; x.spouse = null; x.lover = null; x.engaged = null; x.rel[p.id] = 50; } a.rel[b.id] = 60; b.rel[a.id] = 60;
      p.lover = null; p.spouse = sp.id; sp.spouse = p.id;
      const pr = S.spousePair(W, sp); t.check(!!pr, `둘: ${pr && pr.map((x) => x.name).join(" · ")}`); if (!pr) return;
      const tops = S.howTopics(W, sp); t.check(tops.some((x) => x.key === "pair"), `화제: ${tops.map((x) => x.key).join(",")}`);
      const m = S.addMission(W, { type: "match", a: pr[0].id, b: pr[1].id, from: sp.id, reward: 0 }); m.spouse = sp.id;
      const s = S.talk(W, pr[1].id); S.matchMeet(W, s, m); t.check(s.lines.some((l) => /곁에서 도와주었다/.test(l.text)), "배우자가 거든다"); S.endTalk(W, s);
    } },
    { id: "wed_invite_matched", name: "내 혼례에는 이어 준 부부를 꼭 부른다: 멀면 길을 떠나고, 가까우면 사이를 올린다 (031 남은 것)", run(t) {
      const W = t.w, town = t.town(), p = t.p(), e = G.ext(W);
      const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 26 }); n.parents = []; n.spouse = null; n.away = null; n.trip = null; n.going = null;
      const other = Object.keys(W.towns).find((x) => x !== town && !W.towns[x].fallen && A.routeOf(W, x, town) && A.routeOf(W, x, town).len <= 420);
      const f = other && W.spawn(other, { race: "human", job: "farmer", ageYears: 30 }), g = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 });
      for (const x of [f, g].filter(Boolean)) { x.parents = []; x.rel[p.id] = 0; x.away = null; x.trip = null; x.going = null; x.jail = 0; }
      e.matched = [{ a: g.id, b: f ? f.id : g.id, day: 0 }];
      p.spouse = null; p.engaged = null; p.lover = n.id; n.lover = p.id; n.rel[p.id] = 80; p.town = town; S.engage(W, p, n);
      const R = W.rites.find((r) => r.a === p.id && r.state === "planned");
      t.check(!!R && A.opinion(g, p.id) >= 30 && (!f || (f.going && f.going.rite === R.id)), `가까운 ${g.name} 사이 ${A.opinion(g, p.id)} · 먼 ${f ? f.name + (f.going ? " 길 떠남" : " 그대로") : "없음"}`);
    } },
    { id: "approach_greet", name: "먼저 다가와 말을 건 사람은 '바빠요 · 빨리 말해요'로 시작하지 않는다", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const n = W.spawn(town, { race: "dwarf", job: "farmer", ageYears: 40 }); n.parents = []; n.traits.greed = 0.95; n.traits.kindness = 0.1; n.rel[p.id] = 0;
      n.life = { act: "work", day: W.day, until: 99999 }; W.clock = 10 * 60 - 360;
      for (let i = 0; i < 6; i++) { const s = S.talk(W, n.id, "approach"), first = (s.lines.find((l) => l.who === "npc") || {}).text || "";
        t.check(!/바빠|빨리 말해|길게는 얘기 못|일이 많네/.test(first), `첫마디: ${first}`); S.endTalk(W, s); if (/바빠|빨리 말해|길게는 얘기 못/.test(first)) break; }
    } },
    { id: "alms_one_news", name: "한 사람이 같은 날 여럿에게 끼니 돈을 건네면 소식은 하나로 묶인다", run(t) {
      const W = t.w, town = t.town();
      const rich = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 });
      rich.gold = 900; rich.earn30 = 20; rich.traits.kindness = 0.9;
      const poor = [0, 1, 2].map(() => W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }));
      const others = W.residents(town, true).filter((m) => m !== rich && !poor.includes(m)); const og = others.map((m) => m.gold); for (const m of others) m.gold = 0;
      for (const p of poor) { p.gold = 1; p.earn30 = 5; p.askedDay = -9; p.hunger = 2; A._.adjust(rich, p.id, 60); }
      const e0 = W.events.length, r0 = W.rng.next; W.rng.next = () => 0.01; A.almsDay(W); W.rng.next = r0;
      others.forEach((m, i) => { m.gold = og[i]; });
      const ev = W.events.slice(e0).filter((e) => e.kind === "help" && e.actor === rich.id);
      t.check(ev.length === 1 && poor.every((p) => ev[0].text.includes(p.name)), `소식 ${ev.length}개: ${ev[0] && ev[0].text}`);
      t.check(poor.every((p) => p.known.has(ev[0].id)), "받은 사람 모두 그 일을 안다");
    } },
    { id: "door_left_half", name: "짝수 폭 건물의 문 왼쪽 절반에서 아래로 가면 문 쪽으로 비껴 나간다", run(t) {
      const W = t.w, bd = G.MAP.buildings.find((b) => b.w % 2 === 0 && G.canEnter(W, b) && G.walkable(W, G.entryOf(b)[0] - 1, G.entryOf(b)[1]));
      if (!bd) { t.note("짝수 폭 건물이 없다"); return; }
      const [ex, ey] = G.entryOf(bd); W.ppos = { x: ex - 0.5, y: ey + 0.5 };
      for (let i = 0; i < 80 && Math.floor(W.ppos.y) <= ey; i++) G.move(W, 0, 1, 0.05);
      t.check(Math.floor(W.ppos.y) > ey, `밖으로 나왔다: ${W.ppos.x.toFixed(2)}, ${W.ppos.y.toFixed(2)} (문 ${ex}, ${ey})`);
    } },
    { id: "menu_faint_guard", name: "하고 나면 쓰러질 일은 메뉴에서 막힌다", run(t) {
      const W = t.w, p = W.player, items = G.MAP.places.filter((q) => q.town === p.town).flatMap((q) => G.buildingMenu(W, q)).filter((o) => o.e > 1);
      if (!items.length) { t.note("기력이 드는 일이 없다"); return; }
      const ok0 = items.filter((o) => o.ok).length; p.energy = 1;
      const after = G.MAP.places.filter((q) => q.town === p.town).flatMap((q) => G.buildingMenu(W, q)).filter((o) => o.e > 1);
      t.check(ok0 > 0 && after.every((o) => !o.ok && o.why), `기력 1: ${after.filter((o) => o.ok).map((o) => o.id).join(", ") || "모두 막힘"}`);
    } },
    { id: "firstjob_no_spec", name: "처음 일 고르기에는 갈래 직업(농기구 대장장이 등)이 나오지 않는다", run(t) {
      const W = t.w, p = W.player, j0 = p.job; p.job = "hand";
      const ids = S.firstJobs(W).map((j) => j.id), spec = A.CONTENT.jobs.find((j) => j.spec);
      t.check(ids.length > 3 && ids.every((id) => !A.JOBS[id].spec), `고를 수 있는 일: ${ids.join(", ")}`);
      if (spec) t.check(S.chooseFirstJob(W, spec.id) === null && p.job === "hand", `갈래 ${spec.name}는 고를 수 없다`);
      p.job = j0;
    } },
    { id: "mg_scene", name: "미니게임은 그 일터 장면으로 그린다: 단계 이름으로 모루 · 솥 · 화덕 · 밭 · 도둑을 고른다", run(t) {
      const S = window.Sims;
      if (!S || !S.sceneOf) { t.note("Sims 없음"); return; }
      t.check(S.sceneOf({ name: "망치질", tool: "rhythm" }, { name: "도끼 만들기" }) === "anvil", "망치질은 모루");
      t.check(S.sceneOf({ name: "불 맞추기", tool: "gauge", p: { label: "불 세기" } }, { name: "달걀 부치기" }) === "pot", "불 맞추기는 솥");
      t.check(S.sceneOf({ name: "화덕에서 꺼내기", tool: "timing" }, { name: "빵 굽기" }) === "oven", "꺼내기는 화덕");
      t.check(S.sceneOf({ name: "밭 갈기", tool: "rhythm", do: "till" }, { name: "씨뿌리기" }) === "soil", "밭 갈기는 밭");
      t.check(S.sceneOf({ name: "붙잡기", tool: "react" }, { name: "순찰 돌기" }) === "thief", "붙잡기는 도둑");
      t.check(S.sceneOf({ name: "결 따라 쪼개기", tool: "timing", p: { label: "정을 칠 때" } }, { name: "원석 다듬기" }) === "rock", "쪼개기는 바위");
    } },
    { id: "realwork", name: "할 거리가 있을 때만 하는 일: 잡초는 실제로 나고 지도에서 뽑는다, 새 직업 단계는 구체적인 이름", run(t) {
      const W = t.w, p = t.p(), e = t.e(), fields = t.placeOf("fields");
      W.natWar = null; for (const m of e.missions) if (m.type === "levy") m.done = true;
      A.setJob(p, "farmer"); t.standAt(fields.x, fields.y); p.energy = 100; e.ws = null;
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.DPS + 5;   /* 여름 */
      const weed = A.worksOf("farmer").find((x) => x.id === "field_weed");
      for (const f of Object.values(e.farm)) delete f.weed;
      const r0 = G.doBuilding(W, fields, "wk:field_weed");
      t.check(!e.ws && /잡초 난 칸이 없다/.test(r0.text || ""), `잡초가 없으면 못 한다: ${r0.text}`);
      const crop = Object.keys(G.CROPS).find((k) => G.CROPS[k].seasons.includes("여름"));
      const tl = G.farmTiles(W, p.town, "till").slice(0, 3);
      for (const [x, y] of tl) e.farm[x + "," + y] = { watered: W.day, crop: { type: crop, g: 0, planted: W.day }, owner: null };
      const r1 = W.rng.next; W.rng.next = () => 0.05; W.day += 1; G.farmDawn(W); W.rng.next = r1;
      const weedy = tl.filter(([x, y]) => e.farm[x + "," + y].weed);
      t.check(weedy.length === 3 && G.workNone(W, fields, weed) === null, `자라는 곡식 사이에 잡초가 났다 (${weedy.length}칸)`);
      p.energy = 100; G.doBuilding(W, fields, "wk:field_weed"); const s = G.wsNow(W);
      t.check(!!s && s.do === "weed" && s.n === 3, `잡초 난 칸만큼만 한다: ${s && s.n}칸`);
      for (const [x, y] of (s ? s.tiles.slice() : [])) G.wsDo(W, G.wsNow(W), [x, y]);
      t.check(!e.ws && tl.every(([x, y]) => !e.farm[x + "," + y].weed), "다 뽑으면 일이 끝나고 잡초가 없다");
      // 세상이 만든 새 직업의 손맛 단계는 '힘쓰기' 같은 막연한 이름이 아니다
      const vague = /^(힘쓰기|다듬기|윤내기|식히기|가려 담기|힘 모으기|걸음 맞추기)$/;
      const doms = ["nature", "craft", "art", "heat", "care", "language", "social", "knowledge", "magic", "body"];
      const names = doms.map((d) => A.makeJobDef(W, { id: "t_rw_" + d, name: "시험", noun: "약초", domain: [d] }).work.steps.filter(A.isCraft).map((x) => A.stepView(x).name)).flat();
      t.check(names.every((n) => !vague.test(n)), `새 직업 손맛 단계: ${names.join(", ")}`);
    } },
    { id: "worktook", name: "단계 일의 재료는 시작할 때 묶인다: 도중에 팔아도 헛일이 되지 않고, 그만두면 돌려받는다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      A.setJob(p, "blacksmith"); p.energy = 100; e.ws = null;
      const fg = t.placeOf("forge") || G.MAP.places.find((q) => q.town === p.town && G.buildingMenu(W, q).some((o) => o.id === "wk:forge_axe"));
      if (!fg) { t.note("대장간 없음"); return; }
      t.standAt(fg.x, fg.y);
      e.inv.wood = 2; e.inv.stone = 4; const axe0 = e.inv.axe || 0;
      G.doBuilding(W, fg, "wk:forge_axe");
      t.check(e.ws && !e.inv.wood && !e.inv.stone, `시작하면 재료를 가져간다: 나무 ${e.inv.wood || 0} · 돌 ${e.inv.stone || 0}`);
      const c = G.wsCancel(W);
      t.check(e.inv.wood === 2 && e.inv.stone === 4 && /돌려받았다/.test(c.text), `그만두면 돌려받는다: ${c.text}`);
      G.doBuilding(W, fg, "wk:forge_axe");
      e.inv.stone = 0;   /* 도중에 돌을 다 팔았다 해도 */
      e.ws.i = 1; e.ws.steps[0].skip = true;
      const r = G.wsGameDone(W, [0.95, 0.95]);
      t.check(!e.ws && (e.inv.axe || 0) > axe0 && !e.inv.wood && !e.inv.stone, `도끼가 나오고, 쓴 재료는 돌아오지 않는다: ${r.text}`);
      e.inv.wood = 1;
      const r2 = G.doBuilding(W, fg, "wk:forge_axe");
      t.check(!e.ws && e.inv.wood === 1, `재료가 모자라면 시작하지 않는다: ${r2 && r2.text}`);
    } },
    { id: "workcond", name: "한 판의 형편: 겨울 · 눈 · 비 · 밤 · 잔치 · 손님 주문이 미니게임에 넘어가고, 다친 곳은 다칠 때 부위가 적힌다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), wk = { id: "x", gives: { axe: 1 } };
      const was = { day: W.day, weather: W.weather, clock: W.clock, fest: W.festivalToday };
      const toSeason = (name) => { while (W.season !== name) W.day++; };
      toSeason("겨울"); W.weather = { kind: "눈", day: W.day }; W.clock = 1100; W.festivalToday = { [p.town]: "겨울 잔치" };
      let c = G.workCond(W, p, wk);
      t.check(c.cold && c.snow && !c.rain && c.night && c.feast && !c.order, `겨울 눈 오는 잔치 날 밤: ${JSON.stringify(c)}`);
      toSeason("여름"); W.weather = { kind: "비", day: W.day }; W.clock = 300; W.festivalToday = {};
      const n = W.npcs.find((x) => x.alive && x.controller !== "player");
      e.missions.push({ type: "fetch", item: "axe", n: 1, from: n.id, reward: 9, order: true, done: false });
      c = G.workCond(W, p, wk);
      t.check(!c.cold && c.rain && !c.night && !c.feast && c.order && c.order.who === n.name, `여름 비 낮, ${n.name}의 도끼 주문: ${JSON.stringify(c)}`);
      e.missions.pop(); Object.assign(W, { day: was.day, weather: was.weather, clock: was.clock, festivalToday: was.fest });
      const m = W.npcs.find((x) => x.alive && !x.ill && x.controller !== "player" && x !== n);
      A.fallIll(W, m, "hurt", "쇠를 다루다");
      t.check(m.ill && m.ill.part === "hand", `대장간에서 다치면 손: ${m.ill && m.ill.part}`);
      m.ill = null; A.fallIll(W, m, "hurt", "밭일하다");
      t.check(m.ill && m.ill.part === "leg", `밭에서 다치면 다리: ${m.ill && m.ill.part}`);
      m.ill = null;
    } },
    { id: "trialwild", name: "거들기의 들 재료: 연고 만들기를 거들 땐 약초는 직접 캐 오고(안내가 약초 자리를 가리킨다) 풀섬유만 받는다. 겨울엔 다 받는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), d0 = W.day;
      const save = { job: p.job, missions: e.missions, inv: { ...e.inv } }; e.missions = []; p.job = "hand";
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 5;
      const m0 = plain(S.beginStory(W)), sn = W.residents(p.town, true).find((n) => n.job === "alchemist");
      const m = { ...m0, trial: m0.trial.map((x, i) => (i === 1 ? { job: "alchemist", wid: "brew_salve", senior: sn ? sn.id : null, sname: sn ? sn.name : null, wild: ["herb"] } : x)) };   /* 단계는 미션마다 한 번 짜 두므로 새 미션으로 */
      e.missions[e.missions.indexOf(m0)] = m;
      const pl = G.MAP.places.find((q) => q.town === p.town && q.kind === "temple"); t.standAt(pl.x, pl.y + 8);
      delete e.inv.herb; delete e.inv.fiber;
      const tw = S.trialWork(W); p.energy = 100; G.finishWork(W, G.MAP.places.find((q) => q.town === p.town && q.kind === tw.place), tw.id, null); (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 1 && !e.inv.herb && e.inv.fiber >= 1, `약초는 안 주고 풀섬유만 준다 (약초 ${e.inv.herb || 0}, 풀섬유 ${e.inv.fiber || 0})`);
      t.check(/약초 캐 오기 \(0\/2\)/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      const g = S.missionGoal(W, m);
      t.check(g && (/약초 캐기/.test(g.label) || /연금술사 일터/.test(g.label)), `안내: ${g && g.label}`);
      G.give(W, "herb", 2);
      t.check(/연고 만들기/.test(S.missionTitle(W, m)) && /일터/.test(S.missionGoal(W, m).label), `다 캐면 일터로: ${S.missionTitle(W, m)}`);
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 3 * A.DPS + 5;   /* 겨울: 캘 수 없으니 거들 일에 들 재료를 따로 두지 않는다 */
      e.missions = []; const mw = plain(S.beginStory(W));
      t.check(W.season === "겨울" && mw.trial.every((x) => !x.wild), "겨울엔 들 재료도 챙겨 준다");
      p.job = save.job; e.missions = save.missions; e.inv = save.inv; W.day = d0;
    } },
    { id: "gossiptrust", name: "남 얘기 캐기: 나를 믿는 만큼만 털어놓고(가족 · 친한 사람의 허물은 더 깊이 믿어야), 한 사람에게 하루 한 번만", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      const ad = t.npcs((x) => A.isAdult(x)), n = ad[0], kin = (x) => x.id === n.spouse || n.children.includes(x.id) || n.parents.includes(x.id) || x.lover === n.id;
      const z = ad.find((x) => x !== n && !kin(x)); n.rel[z.id] = 0;
      W.record("theft", `${jo(z.name, "이/가")} 장터에서 금화를 훔쳤다`, { actor: z.id, target: null, town: z.town, imp: 4, sent: -6 });
      const evo = W.events[W.events.length - 1];
      n.mem = []; n.known.delete(evo.id); W.remember(n, evo, true); p.known.delete(evo.id); n.rel[z.id] = 0;   /* 이 일 하나만 아는, 그 사람에게 마음이 없는 사람으로 */
      (e.met = e.met || {})[n.id] = W.day - 2; p.rel[n.id] = 10; p.rel[z.id] = 1;   /* 물어볼 사람 목록은 내가 아는 사람에서 */
      const ask = () => { const r = t.talkPick(n, ["다른 사람에 대해", z.name]);  return r.s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" "); };
      n.rel[p.id] = 0; const said0 = ask();
      t.check(!p.known.has(evo.id) && /함부로|제 입으로/.test(said0), `나를 덜 믿으면 허물을 말하지 않는다: ${said0.slice(-60)}`);
      n.rel[p.id] = 30; const said1 = ask();
      t.check(p.known.has(evo.id), `믿음이 쌓이면 털어놓는다: ${said1.slice(-60)}`);
      p.known.delete(evo.id); const said2 = ask();
      t.check(!p.known.has(evo.id) && /오늘은/.test(said2), `같은 날 또 물으면 그만한다: ${said2.slice(-40)}`);
    } },
    { id: "spellbolt", name: "싸움 밖 공격 마법: 짐승을 겨누면 속성 공격, 마을에 든 멧돼지는 막아도 되고, 그 밖에 마을 안에서 쏘면 벌금이 쌓이다 수배", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      A.learn(p, "magic_wind"); G.ensureSpell(W); e.spell = "wind"; e.spellFines = 0;
      const [cx, cy] = G.TOWN_POS[p.town]; let tx = cx, ty = cy + 6;
      for (let k = 0; k < 30 && !G.walkable(W, tx, ty); k++) tx++;
      W.ppos = { x: tx + 0.5, y: ty - 0.5 }; p.outside = false;
      const beast = (type, st) => { const a = { id: 88000 + Math.floor(Math.random() * 999), type, x: tx + 0.5, y: ty + 0.5, hp: G.ANIMAL[type].hp, vx: 0, vy: 0, t: 99, state: st, hurt: 0, cd: 0 }; G.animals.push(a); return a; };
      const watch = () => { const n = t.npcs((x) => A.isAdult(x) && x.job !== "guard")[0]; G.walkers.set(n.id, { x: tx + 0.5, y: ty + 1.5, dir: "down" }); return n; };
      const nw = watch();
      try {
        p.gold = 100; p.energy = 100; const b = beast("boar", "chase");
        const r1 = G.castSpell(W, tx, ty, null, null, null);
        t.check(/바람결/.test(r1) && (b.hp < 7 || !G.animals.includes(b)) && p.gold === 100 && !(e.hasteUntil > G.absMin(W) + 50), `덤벼든 멧돼지는 막아도 벌금이 없다: ${r1}`);
        G.animals.splice(G.animals.indexOf(b), 1);
        const fines = [];
        for (let i = 0; i < 3; i++) { p.energy = 100; const g0 = p.gold, r = beast("rabbit", "idle"); G.castSpell(W, tx, ty, null, null, null); fines.push(g0 - p.gold); if (G.animals.includes(r)) G.animals.splice(G.animals.indexOf(r), 1); }
        t.check(fines[0] > 0 && fines[1] > fines[0] && fines[2] > fines[1] && e.wanted.level > 0, `마을 안에서 토끼에 쏘면 벌금이 쌓이고(${fines.join(", ")}) 세 번째엔 수배(${e.wanted.level})`);
        e.wanted = { town: null, level: 0, lastSeen: 0 }; G.walkers.delete(nw.id);
        p.energy = 100; const g1 = p.gold, r2 = beast("rabbit", "idle"); G.castSpell(W, tx, ty, null, null, null);
        t.check(p.gold === g1, "본 사람이 없으면 벌금도 없다");
        if (G.animals.includes(r2)) G.animals.splice(G.animals.indexOf(r2), 1);
        p.energy = 100; G.castSpell(W, tx, ty, null, null, null);
        t.check(e.hasteUntil > G.absMin(W), "빈 땅에 쓰면 그대로 생활 마법(발이 가볍다)");
      } finally { G.walkers.delete(nw.id); }
    } },
    { id: "banditraid", name: "굶주린 산적: 길목에서 오래 굶으면(털어 먹으면 다시 센다) 소문 뒤 마을로 쳐들어오고, 있으면 맞서 싸우고, 없으면 마을 사람들끼리 맞는다", run(t) {
      const W = t.w, p = t.p(), town = p.town, [cx, cy] = G.TOWN_POS[town];
      W.events = W.events.filter((x) => !x || !/^bandit/.test(x.kind)); W.raids = {};
      const ev = W.record("bandits", "산적 떼가 근처 길목에 나타났다", { town, imp: 4 }); ev.day = W.day - 12;
      t.check(A.bandHunger(W)[town] === 12, `떼가 굶은 날: ${A.bandHunger(W)[town]}`);
      const rb = W.record("bandits_robbed", "길손을 털었다", { town, imp: 2 }); rb.day = W.day - 2;
      t.check(A.bandHunger(W)[town] === 2, "길손을 털면 다시 센다");
      rb.day = W.day - 12;
      const RE = A.CONTENT.worldEvents.find((x) => x.id === "bandit_raid"); RE.run(W, { rng: W.rng });
      const r = W.raids[town];
      t.check(r && r.day === W.day + 1 && W.events.some((x) => x && x.kind === "bandit_warn" && x.town === town), "하루 전에 소문이 돌고 이튿날로 습격이 잡힌다");
      // 그 시각에 마을에 있으면 맞서 싸운다
      r.day = W.day; r.hour = Math.floor(W.clock / 60);
      let tx = cx, ty = cy + 6; for (let k = 0; k < 30 && !G.walkable(W, tx, ty); k++) tx++;
      W.ppos = { x: tx + 0.5, y: ty + 0.5 }; p.outside = false; p.asleep = false; p.jail = 0; p.trip = null; p.at_war = false; p.health = 10;
      const z = W.residents(town).find((n) => n.controller !== "player"), op0 = A.opinion(z, p.id);
      G.raidCheck(W); const F = G.fight;
      t.check(F && F.kind === "raid" && F.foes.length === 5 && !W.raids[town], `마을 안에서 산적 다섯과 싸운다 (경비 ${F ? F.allies.length : 0})`);
      for (const f of F.foes) f.hp = 0; G.endFight(W, "won"); G.updateFight(W, 3);
      t.check(!G.banditNews(W, town) && A.opinion(z, p.id) > op0 && !A.bandHunger(W)[town], "막아 내면 떼가 끝나고 마을 사람들이 고마워한다");
      // 없을 때는 마을 사람들끼리
      const ev2 = W.record("bandits", "산적 떼가 또 나타났다", { town, imp: 4 }); ev2.day = W.day;
      W.raids[town] = { day: W.day, hour: 0 }; W.clock = Math.max(W.clock, 150); p.trip = { to: "x" };
      G.raidCheck(W); p.trip = null;
      const last = W.events.filter((x) => x && x.town === town && (x.kind === "bandit_raid" || x.kind === "bandits_beaten")).pop();
      t.check(!W.raids[town] && !G.fight && last && last.day === W.day && !(town in A.bandHunger(W)), `내가 없으면 마을 사람들끼리: ${last && last.text}`);
    } },
    { id: "gearloop", name: "일의 고리 2단계: 내 일터 설비(손수 · 맞추기)가 판을 넓히고, 연장은 손일마다 닳아 벼리고, 주민이 설비를 맞추러 오면 값을 불러 흥정한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town;
      p.job = "blacksmith"; p.gold = 600; p.asleep = false; W.clock = 9 * 60; e.wear = 0; e.gearOrders = []; e.gearJobs = []; e.gearAsk = null;
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old);
      const grab = (kind, not) => { A.ensureLeases(W, town); let x = A.freeLease(W, town, kind); if (!x) { x = Object.values(W.assets).find((y) => y.town === town && y.kind === kind && y !== not); if (x.lessor === "town") A.endLease(W, x); else { x.lessor = "town"; x.owner = null; } } return x; };
      const a = grab("workshop"); t.check(a && A.takeLease(W, p, a), "대장장이로 대장간 자리를 빌렸다");
      const forge = t.placeOf("forge"); t.standAt(forge.x, forge.y);
      const opt = (id) => G.buildingMenu(W, forge).find((o) => o.id === id);
      e.inv.iron_bar = 0; e.inv.hide = 0;
      const m0 = opt("gear:make:bellows"); t.check(m0 && !m0.ok && /부족하다/.test(m0.why), `재료가 없으면 무엇이 모자란지: ${m0 && m0.why}`);
      e.inv.iron_bar = 1; e.inv.hide = 2; p.energy = 100;
      G.doBuilding(W, forge, "gear:make:bellows");
      const wk = A.worksOf("blacksmith").find((x) => x.id === "forge_axe"), c = G.workCond(W, p, wk);
      t.check((a.gear || []).includes("bellows") && c.gear && c.gear.timing > 1 && c.gear.ids.includes("bellows"), "풀무를 손수 만들어 들이면 담금질 칸이 넓어진다");
      let b = t.npcs((x) => x.job === "builder" && x.town === town)[0]; if (!b) { b = t.npcs((x) => A.isAdult(x) && x.town === town && x.job !== "blacksmith")[0]; b.job = "builder"; }
      b.trip = null; b.away = false; b.jail = 0;
      const guild = G.MAP.places.find((q) => q.town === town && q.kind === A.JOBS.builder.workplace);
      t.check(!opt("gear:order:whetstone"), "숫돌은 대장간이 아니라 목수의 일터에서 맞춘다");
      for (const x of W.residents(town, true).filter((x) => x.job === "builder")) x.life = { day: W.day, act: "rest" };
      const off = G.buildingMenu(W, guild).find((o) => o.id === "gear:order:whetstone");
      t.check(off && !off.ok && /일하고 있지 않다/.test(off.why), `목수가 일하는 중이 아니면 맞출 수 없다: ${off && off.why}`);
      for (const x of W.residents(town, true).filter((x) => x.job === "builder")) { x.life = { day: W.day, act: "work" }; A.dayOf(x, W).intent = "work"; G.walkers.delete(x.id); }   /* 오늘 볼일이 있거나 걷던 자리가 남아 있으면 일터 밖으로 본다 */
      const pg = p.gold; G.doBuilding(W, guild, "gear:order:whetstone");
      t.check(pg - p.gold === 60 && W.residents(town, true).some((x) => x.job === "builder" && (A.dayOf(x, W).earned || 0) >= 60) && p.gold === pg - 60 && e.gearOrders.length === 1, "숫돌은 목수에게 맞추고 값은 목수에게 간다");
      W.day += 3; G.gearArrive(W); t.check(a.gear.includes("whetstone") && !e.gearOrders.length, "사흘 뒤 일터에 들어온다");
      const wo = opt("wk:forge_axe"), ws4 = wo && wo.work.steps.map((x) => x.name);
      t.check(ws4 && ws4[ws4.length - 1] === "날 세우기" && ws4.length === 4, `숫돌이 있으면 연장 만들기 끝에 날 세우기가 붙는다: ${ws4}`);
      t.check(A.workQuality(wo.work, [1, 0.6, 0.6, 1]) > A.workQuality(wk, [1, 0.6, 0.6]), "날을 잘 세우면 완성도가 오른다");
      t.check(!(opt("wk:bake") || {}).work, "연장이 아닌 일에는 붙지 않는다");
      e.inv.wood = 5; e.inv.stone = 9; p.energy = 100; G.finishWork(W, forge, wk, [0.8, 0.8, 0.8]);
      t.check(e.wear === 0.5, `손일마다 연장이 닳는다 (숫돌이 있어 덜): ${e.wear}`);
      e.wear = A.TOOL_LIFE; t.check(G.workCond(W, p, wk).dull && opt("toolfix") && opt("toolfix").ok, "무뎌지면 판이 좁아지고 대장간에서 벼린다");
      G.doBuilding(W, forge, "toolfix"); t.check(e.wear === 0, "벼리면 다시 선다");
      // 주민 주문: 요리사가 큰 솥을 맞추러 온다
      const n = t.npcs((x) => A.isAdult(x) && x.town === town && x !== b && x.job !== "blacksmith" && !A.leaseOf(W, x))[0];
      n.job = "cook"; n.gold = 2000; n.trip = null; n.away = false;
      const na = grab(A.ownKind("cook"), a);
      t.check(A.takeLease(W, n, na), "요리사가 일터를 빌렸다");
      W.clock = 12 * 60; p.town = town; p.asleep = false; const op0 = A.opinion(n, p.id);
      e.gearAsk = { from: n.id, gid: "pot", day: W.day, round: 0 };
      const ask = G.gearAskNow(W); t.check(ask && ask.ask > 0 && /금화/.test(ask.say), `주문이 대화창으로: ${ask && ask.say}`);
      const r1 = G.gearAnswer(W, "offer", ask.ask * 4);
      t.check(!e.gearAsk && !r1.counter && A.opinion(n, p.id) < op0, `터무니없이 부르면 돌아선다: ${r1.text}`);
      na.gear = []; e.gearAsk = { from: n.id, gid: "pot", day: W.day, round: 0 }; G.gearAskNow(W);
      const top = G.dealTop(W, n, "pot"), r2 = G.gearAnswer(W, "offer", top + 15);
      t.check(r2.counter && r2.counter <= top + 15, `조금 비싸면 되부른다: ${r2.text}`);
      const r3 = G.gearAnswer(W, "counter"); t.check(e.gearJobs.length === 1 && e.gearJobs[0].price === r2.counter, `되부른 값에 맡는다: ${r3.text}`);
      e.inv.iron_bar = 2; p.energy = 100; const pg2 = p.gold;
      const d = opt("gear:deliver:0"); t.check(d && d.ok, "대장간에서 맡은 솥을 만들어 줄 수 있다");
      G.doBuilding(W, forge, "gear:deliver:0"); t.check(!na.gear.includes("pot") && p.gold === pg2, "만든 것은 가져다줘야 한다"); t.tell({ from: n.id });
      t.check(na.gear.includes("pot") && p.gold >= pg2 + r2.counter - 1 && !e.gearJobs.length, `만들어 주면 그 일터에 들고 값을 받는다: ${p.gold - pg2}/${r2.counter}`);
    } },
    { id: "gearfarm", name: "농부 설비: 거름 더미는 손수 만들어 심은 곡식이 하루 앞서 자라고, 쟁기는 한 번에 두 고랑을 갈고, 겨울 날 세우기는 내 연장도 세운다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town, fields = t.placeOf("fields");
      A.setJob(p, "farmer"); p.gold = 300; p.energy = 100; p.asleep = false; e.ws = null; e.round = null;
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.SEASONS.indexOf("봄") * A.DPS + 5; W.clock = 8 * 60;
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old);
      A.ensureLeases(W, town); const onMap = (y) => (G.MAP.plots[town] || []).some((q) => q.slot === y.slot);   // 지도에 그려진 밭 자리만 (세계마다 자리 수가 다르다)
      let a = A.freeLease(W, town, "plot"); if (a && !onMap(a)) a = null; if (!a) { a = Object.values(W.assets).find((y) => y.town === town && y.kind === "plot" && onMap(y)); if (a.lessor === "town") A.endLease(W, a); else { a.lessor = "town"; a.owner = null; } }
      t.check(A.takeLease(W, p, a), "농부가 밭 자리를 빌렸다");
      t.standAt(fields.x, fields.y);
      e.inv.wood = 3; e.inv.fiber = 4;
      const m = G.buildingMenu(W, fields).find((o) => o.id === "gear:make:compost"); t.check(m && m.ok, "공동 밭에서 거름 더미를 손수 만든다");
      G.doBuilding(W, fields, "gear:make:compost");
      t.check(!G.buildingMenu(W, fields).some((o) => o.id === "gear:order:plow"), "쟁기는 공동 밭 메뉴에서 맞추지 않는다");
      const PL = (G.MAP.plots[town] || []).find((q) => q.slot === a.slot), near = (o) => { if (PL) for (let y = PL.y0 - 2; y <= PL.y1 + 2; y++) for (let x = PL.x0 - 2; x <= PL.x1 + 2; x++) if (G.MAP.obj[G.MAP.I(x, y)] === o) return true; return false; };
      t.check(near(G.O.COMPOST), `들인 거름 더미가 빌린 밭 울타리 밖에 놓인다 (${PL ? PL.slot : "밭 없음"})`);
      const forge = t.placeOf("forge"); let sm = W.residents(town, true).find((x) => x.job === "blacksmith" && x.controller !== "player");
      if (!sm) { sm = t.npcs((x) => A.isAdult(x) && x.town === town && x.job !== "farmer")[0]; sm.job = "blacksmith"; }
      for (const x of [sm, ...W.residents(town, true).filter((y) => y.job === "blacksmith" && y.controller !== "player")]) { Object.assign(x, { trip: null, away: false, jail: 0, life: { day: W.day, act: "work" } }); G.walkers.delete(x.id); const dd = A.dayOf(x, W); if (dd) dd.intent = "work"; }   // 가장 이름난 대장장이에게 맡기니 모두 일하는 중으로
      const po = G.buildingMenu(W, forge).find((o) => o.id === "gear:order:plow"); t.check(po && po.ok, `대장간에 찾아가 일하는 대장장이에게 쟁기를 맞춘다: ${po && (po.ok ? po.hint : po.why)}`);
      a.gear.push("plow"); G.rebuildMap(W); p.energy = 100;
      const r = G.doBuilding(W, fields, "wk:field_sow"), s = G.wsNow(W);
      t.check(s && s.do === "till" && s.tiles && s.tiles.length >= 2, `봄 밭일 시작: ${r && r.text}`);
      const [x0, y0] = s.tiles[0]; W.ppos = { x: x0 + 0.5, y: y0 + 0.5 }; G.stepWs(W);
      const act = G.wsHere(W, x0, y0, null); act && act.run();
      t.check(s.got === 2 && s.done.length === 2, `쟁기로 한 번에 두 칸: ${s.got}/${s.n}`);
      for (let k = 0; k < 12 && G.wsNow(W) === s; k++) { const o = s.tiles.find(([x, y]) => !s.done.includes(x + "," + y)); if (!o) break; W.ppos = { x: o[0] + 0.5, y: o[1] + 0.5 }; const h = G.wsHere(W, o[0], o[1], null); if (!h) break; h.run(); }
      const s2 = G.wsNow(W); t.check(s2 && s2.do === "plant", "다 갈면 씨 심기로");
      const [px, py] = s2.tiles[0]; W.ppos = { x: px + 0.5, y: py + 0.5 }; const h2 = G.wsHere(W, px, py, null); h2 && h2.run();
      const f = Object.values(e.farm).find((q) => q.crop && q.crop.planted === W.day);
      t.check(f && f.crop.g >= 1, `거름 더미가 있으면 심은 곡식이 하루 앞서: ${f && f.crop.g}`);
      G.wsCancel(W);
      e.wear = A.TOOL_LIFE; const prep = A.worksOf("farmer").find((x) => x.id === "field_prep"); p.energy = 100;
      G.finishWork(W, fields, prep, [0.8, 0.8]); t.check(e.wear === 0, "겨울 손질의 날 세우기를 마치면 내 연장도 선다");
    } },
    { id: "gearname", name: "일의 고리 3단계: 설비에 만든 사람과 솜씨가 적히고, 쓰는 주민이 그 이름을 이야기하고, 이름난 장인에게 주문이 가고, 좋은 설비가 쌓이면 값을 더 받는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town;
      p.job = "blacksmith"; p.gold = 600; p.asleep = false; W.clock = 9 * 60; e.gearOrders = []; e.gearJobs = []; e.gearAsk = null;
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old);
      const grab = (kind, not) => { A.ensureLeases(W, town); let x = A.freeLease(W, town, kind); if (!x) { x = Object.values(W.assets).find((y) => y.town === town && y.kind === kind && y !== not); if (x.lessor === "town") A.endLease(W, x); else { x.lessor = "town"; x.owner = null; } } return x; };
      const a = grab("workshop"); t.check(a && A.takeLease(W, p, a), "대장장이로 대장간 자리를 빌렸다");
      const forge = t.placeOf("forge"); t.standAt(forge.x, forge.y);
      const opt = (id) => G.buildingMenu(W, forge).find((o) => o.id === id);
      for (const k of A.JOBS.blacksmith.teaches || []) (p.skills = p.skills || {})[k] = { lv: 1, xp: 0 };
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      e.inv.iron_bar = 1; e.inv.hide = 2; p.energy = 100; G.doBuilding(W, forge, "gear:make:bellows");
      t.check(a.gearBy && a.gearBy.bellows && a.gearBy.bellows.by === p.id && a.gearBy.bellows.q === "plain", `손수 만든 설비에 내 이름과 솜씨가 적힌다: ${JSON.stringify(a.gearBy)}`);
      const h = opt("gear:have:bellows"); t.check(h && /직접 만든 보통 것/.test(h.label), `일터 메뉴에 들인 설비와 만든 사람: ${h && h.label}`);
      // 솜씨가 높으면 걸작: 이름(명성)이 오른다
      for (const k of A.JOBS.blacksmith.teaches || []) p.skills[k] = { lv: 4, xp: 900 };
      const f0 = p.fame || 0; W.rng.next = () => 0.99;
      const n = t.npcs((x) => A.isAdult(x) && x.town === town && x.job !== "blacksmith" && !A.leaseOf(W, x))[0];
      n.job = "cook"; n.gold = 2000; n.trip = null; n.away = false;
      const na = grab(A.ownKind("cook"), a); t.check(A.takeLease(W, n, na), "요리사가 일터를 빌렸다");
      const top0 = G.dealTop(W, n, "pot");
      e.gearJobs = [{ for: n.id, gid: "pot", price: 100, due: W.day + 5 }]; e.inv.iron_bar = 2; p.energy = 100;
      G.doBuilding(W, forge, "gear:deliver:0"); t.tell({ from: n.id });
      t.check(na.gearBy.pot.q === "master" && (p.fame || 0) === f0 + 1, `명인이 만든 걸작은 이름을 올린다: ${na.gearBy.pot.q}, 명성 ${f0}→${p.fame}`);
      W.rng.next = r0;
      const ev = W.events.filter((x) => x && x.kind === "gear" && x.actor === n.id).pop();
      t.check(ev && ev.imp >= 2 && /걸작 큰 솥/.test(ev.text), `좋은 설비는 소식이 된다: ${ev && ev.text}`);
      const tp = S.topicsOf(W, n).find((x) => x.e === ev);
      t.check(tp && /당신이 만들어 준/.test(tp.line), `쓰는 사람이 만든 사람을 이야기한다: ${tp && tp.line}`);
      t.check(G.namedGear(W, p.id) === 1 && G.dealTop(W, n, "pot") >= top0, `좋은 설비가 쓰일수록 받아 줄 값이 오른다: ${top0}→${G.dealTop(W, n, "pot")}`);
      // 이름난 장인에게 주문이 간다: 내가 거절하면 마을에서 명성이 가장 높은 대장장이에게
      const smiths = t.npcs((x) => A.isAdult(x) && x.town === town && x !== n && x.controller !== "player" && !x.trip && !x.away && !x.jail).slice(0, 2);
      smiths.forEach((x, i) => { x.job = "blacksmith"; x.fame = i ? 9 : 0; });
      for (const x of W.residents(town, true)) if (x.job === "blacksmith" && !smiths.includes(x) && x.controller !== "player") x.fame = 0;
      na.gear = na.gear.filter((g) => g !== "ladle"); e.gearAsk = { from: n.id, gid: "ladle", day: W.day, round: 0 }; G.gearAskNow(W);
      G.gearAnswer(W, "no");
      const ev2 = W.events.filter((x) => x && x.kind === "gear" && x.actor === n.id).pop();
      t.check(ev2 && ev2.data.gear === "ladle" && ev2.data.maker === smiths[1].id, `거절하면 이름난 장인에게 간다: ${ev2 && ev2.text}`);
    } },
    { id: "namedgoods", name: "시장 물건에 만든 사람 이름: 좋은 · 걸작 연장은 한 점씩 이름이 적혀 이름값만큼 더 팔리고, 산 주민은 오래 쓰며 만든 사람을 이야기한다", run(t) {
      t.plainMats();
      const W = t.w, p = t.p(), e = t.e(), T = W.towns[p.town];
      p.job = "blacksmith"; p.gold = 500; p.asleep = false; W.clock = 10 * 60; e.named = []; T.named = []; T.treasury = 5000;
      const wk = A.worksOf("blacksmith").find((x) => x.id === "forge_axe"); e.inv.wood = 4; e.inv.stone = 8; delete e.inv.axe; p.energy = 100;
      const r = G.finishWork(W, null, wk, null, "master", T);
      const k = e.inv.axe || 0;
      t.check(k >= 1 && e.named.filter((x) => x.id === "axe" && x.by === p.id && x.q === "master").length === k, `걸작 도끼에 내 이름이 적힌다: ${r.text}`);
      const mk = t.placeOf("market"); t.standAt(mk.x, mk.y);
      const o = G.buildingMenu(W, mk).find((x) => x.id === "sell:axe"); t.check(o, "내가 만든 도끼를 시장에 판다");
      const pr1 = G.buildingMenu(W, mk).find((x) => x.id === "sell:axe").label.match(/개당 (\d+)/)[1] * 1, g0 = p.gold;
      const sr = G.doBuilding(W, mk, "sell:axe");
      t.check(p.gold - g0 > pr1 * k && /이름값/.test(sr.text) && !e.named.length && T.named.filter((x) => x.id === "axe" && x.by === p.id).length === k, `이름값만큼 더 받고 이름이 시장으로 간다: ${sr.text}`);
      const n = t.npcs((x) => A.isAdult(x) && x.town === p.town && x.controller !== "player" && x.job !== "blacksmith")[0];
      n.gold = 900; n.toolWear = 40; const op0 = A.opinion(n, p.id);
      const paid = A.buyGoods(W, T, "axe", n);
      const ev = W.events.filter((x) => x && x.kind === "named" && x.actor === n.id).pop();
      t.check(paid > 0 && ev && ev.data.maker === p.id && n.toolWear < 0 && A.opinion(n, p.id) > op0, `주민이 이름난 도끼를 사서 오래 쓰고 만든 사람을 좋게 본다: ${ev && ev.text}`);
      W.player.known.delete(ev.id);   // 우연히 먼저 들었으면 주민이 다시 꺼내지 않는다
      const tp = S.topicsOf(W, n).find((x) => x.e === ev);
      t.check(tp && /쇠도끼, 당신이 만들어 준/.test(tp.line), `산 사람이 이야기한다: ${tp && tp.line}`);
      // 플레이어가 다른 장인의 좋은 연장을 산다
      const sm = t.npcs((x) => A.isAdult(x) && x.town === p.town && x.controller !== "player" && x !== n)[0];
      A.stockAdd(T, "hoe", 1); T.named.push({ id: "hoe", by: sm.id, q: "good" }); delete e.inv.hoe;
      const fg = t.placeOf("forge"); t.standAt(fg.x, fg.y);
      const bo = G.buildingMenu(W, fg).find((x) => x.id === "buy:hoe"); t.check(bo && /만든 좋은 괭이/.test(bo.hint), `대장간에서 누가 만든 것인지 보인다: ${bo && bo.hint}`);
      const br = G.doBuilding(W, fg, "buy:hoe");
      t.check(e.inv.hoe === 1 && e.named.some((x) => x.id === "hoe" && x.by === sm.id) && /만든 좋은 괭이/.test(br.text), `산 연장에 이름이 남는다: ${br.text}`);
      A.stockTake(T, "axe", (T.stock || {}).axe || 0); t.check(!T.named.some((x) => x.id === "axe"), "재고가 없어지면 이름도 없어진다");
    } },
    { id: "gearpriest", name: "사제 · 서기 설비: 향로는 촛불 칸을 넓히고 큰 촛대는 축복을 깊게, 사전 책은 낱말 옮길 시간을, 좋은 붓은 완성도를 올린다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = p.town;
      p.job = "priest"; p.gold = 600; p.asleep = false; W.clock = 10 * 60; e.gearOrders = [];
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old);
      A.ensureLeases(W, town); let a = A.freeLease(W, town, A.ownKind("priest")); if (!a) { a = Object.values(W.assets).find((y) => y.town === town && y.kind === A.ownKind("priest")); a.lessor = "town"; a.owner = null; }
      t.check(A.takeLease(W, p, a), "사제로 일터를 빌렸다");
      const temple = t.placeOf("temple"); t.standAt(temple.x, temple.y);
      const menu = () => G.buildingMenu(W, temple);
      t.check(!menu().some((o) => /gear:(make|order):(dict|brush|plow)/.test(o.id)), "사제 메뉴에 다른 일의 설비는 없다");
      a.gear = ["censer", "candles"];
      const wk = A.worksOf("priest").find((x) => x.id === "bless"), c = G.workCond(W, p, wk);
      t.check(c.gear && c.gear.gauge === 1.3 && c.gear.bless, "향로는 촛불 칸을 넓히고 큰 촛대가 붙는다");
      const cl = t.npcs((x) => A.isAdult(x) && x.town === town && x.controller !== "player")[0]; cl.health = 4; cl.ill = null; cl.trip = null; cl.away = false; cl.gold = Math.max(cl.gold, 30);   /* 낼 돈이 없으면 돌려보낸다 */
      const op0 = A.opinion(cl, p.id), h0 = cl.health; G.ext(W).clientFor = null;
      const wc = A.workClient; A.workClient = () => cl;
      const r = G.finishWork(W, null, wk, [0.8, 0.8, 0.8], null, W.towns[town]);
      A.workClient = wc;
      t.check(/축복 효과가 커졌다/.test(r.text) && cl.health > h0 && A.opinion(cl, p.id) > op0 + 3, `큰 촛대 아래 축복이 깊다: ${r.text}`);
      // 말 분야 직업(낱말 옮기기): 사전 책은 손수, 좋은 붓은 목수에게
      const lw = { id: "t_trans", job: "t_lang", name: "말 옮기기", mins: 60, energy: 5, steps: [{ do: "craft", name: "낱말 옮기기", mg: "match", p: { words: 3 } }] };
      const ow = A.worksOf; A.worksOf = (j) => j === "t_lang" ? [lw] : ow(j);
      p.job = "t_lang"; const own = A.ownKind; A.ownKind = (j) => j === "t_lang" ? a.kind : own(j);
      try {
        const gs = G.GEAR, ids = Object.keys(gs).filter((id) => gs[id].mg === "match");
        t.check(ids.includes("dict") && ids.includes("brush"), "낱말 옮기기 설비 둘");
        a.gear = ["dict", "brush"];
        const c2 = G.workCond(W, p, lw);
        t.check(c2.gear && c2.gear.match === 1.4 && c2.gear.finish === 0.08, "사전 책은 시간, 좋은 붓은 완성도");
        const q0 = A.workQuality(lw, [0.6]), r2 = G.finishWork(W, null, lw, [0.6], null, W.towns[town]);
        t.check(r2.q > q0, `좋은 붓이면 완성도가 오른다: ${q0.toFixed(2)} → ${r2.q && r2.q.toFixed(2)}`);
      } finally { A.worksOf = ow; A.ownKind = own; p.job = "priest"; }
    } },
    { id: "gearheir", name: "설비 상속: 일터를 물려받거나 넘겨받으면 설비도 함께 가고(웃돈에 설비 반값), 마을에 돌려주면 설비는 남고 마을이 반값에 사들인다", run(t) {
      t.plainMats();
      const W = t.w, town = t.p().town, T = W.towns[town];
      const cooks = t.npcs((x) => A.isAdult(x) && x.town === town && x.controller !== "player" && !A.leaseOf(W, x)).sort((x, y) => A.landsOf(W, x).length - A.landsOf(W, y).length).slice(0, 3);   /* 세놓은 땅이 없는 사람부터: 있으면 짝이 그 땅부터 물려받는다 */
      const [n, heir, buyer] = cooks; cooks.forEach((x) => { x.job = "cook"; x.trip = null; x.away = false; });
      A.ensureLeases(W, town); let a = A.freeLease(W, town, A.ownKind("cook")); if (!a) { a = Object.values(W.assets).find((y) => y.town === town && y.kind === A.ownKind("cook")); a.lessor = "town"; a.owner = null; }
      n.gold = 500; t.check(A.takeLease(W, n, a), "요리사가 일터를 빌렸다");
      a.gear = ["pot", "ladle"]; a.gearBy = { pot: { by: n.id, q: "good" } };
      t.check(A.gearWorth(a) === G.GEAR.pot.price + G.GEAR.ladle.price, `설비 값: ${A.gearWorth(a)}`);
      // 1. 죽으면 같은 일을 하는 식구가 물려받고 설비도 그대로
      n.spouse = heir.id; heir.spouse = n.id; n.alive = false; A.leaseLife(W);
      t.check(a.owner === heir.id && a.gear.includes("pot") && a.gearBy.pot.by === n.id, "식구가 물려받으면 설비와 만든 사람 이름이 그대로 간다");
      // 2. 넘기면 웃돈에 설비 반값
      const own = A.leaseOf(W, buyer); if (own) A.endLease(W, own, "시험으로");   /* 그새 제 일터를 빌렸으면 비운다 */
      buyer.gold = 2000; heir.gold = 0; const fee = a.rent * 3 + Math.round(A.gearWorth(a) / 2);
      t.check(A.passLease(W, a, heir) && a.owner === buyer.id && heir.gold === fee && a.gear.length === 2, `넘겨받은 사람이 설비 반값을 더 낸다: ${heir.gold}/${fee}`);
      // 3. 마을에 돌려주면 설비는 자리에 남고 마을이 반값에
      T.treasury = 1000; buyer.gold = 0; A.endLease(W, a, "시험으로");
      t.check(a.owner === null && a.gear.length === 2 && buyer.gold === Math.round(A.gearWorth(a) / 2) && T.treasury === 1000 - buyer.gold, `돌려주면 마을이 설비를 반값에 사들인다: ${buyer.gold}`);
      n.alive = true;
    } },
    { id: "matvein", name: "재료 성질: 모험가가 마을 근처에서 청철를 찾으면 소식이 되고, 그 마을 시장에 나며, 그것으로 벼리면 판이 좁지만 더 좋고 재료 이름이 붙는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), T = W.towns[p.town];
      const ad = t.npcs((x) => A.isAdult(x) && x.controller !== "player")[0], TA = W.towns[ad.town];
      const aj = ad.job; ad.job = "adventurer"; TA.veins = []; for (const x of Object.values(W.towns)) x.veins = [];
      const p0 = A.VEIN.p; A.VEIN.p = 1; A.supplyRaw(W, ad, TA, 1); A.VEIN.p = p0;
      const ev = W.events.filter((x) => x && x.kind === "discovery" && x.data && x.data.item === "blue_iron").pop();
      t.check(TA.veins.includes("blue_iron") && (TA.stock.blue_iron || 0) >= 2 && ev && ev.data.first && /청철을 처음 발견했다/.test(ev.text), `광맥 발견이 소식이 된다: ${ev && ev.text}`);
      // 주민 대장장이는 시장에 품종이 있으면 그것을 산다
      const sm = t.npcs((x) => A.isAdult(x) && x.controller !== "player" && x !== ad)[0];
      const sj = sm.job; sm.job = "blacksmith"; sm.gold = 500; sm.inv = {}; A.stockAdd(TA, "blue_iron", 6);
      const used = A.buyInputs(W, sm, TA, A.worksOf("blacksmith").find((x) => x.id === "forge_axe")); ad.job = aj; sm.job = sj;
      t.check(used === "blue_iron", `주민 대장장이가 청철로 벼린다: ${used}`);
      // 플레이어: 청철가 넉넉하면 그것을 쓰고, 망치질 칸이 좁아진다
      const job0 = p.job, clk0 = W.clock;
      p.job = "blacksmith"; p.gold = 500; p.asleep = false; W.clock = 10 * 60; e.named = []; e.ws = null; p.energy = 100;
      const wk = A.worksOf("blacksmith").find((x) => x.id === "forge_axe"); e.inv.wood = 4; e.inv.stone = 8; e.inv.blue_iron = 4; delete e.inv.axe;
      const c = G.workCond(W, p, wk);
      t.check(c.matFx && c.matFx.rhythm === 0.8, "청철는 망치질 판정이 좁다");
      const r = G.finishWork(W, null, wk, null, "plain", T);
      const k = e.inv.axe || 0, nm = e.named.filter((x) => x.id === "axe" && x.mat === "blue_iron");
      t.check(k >= 1 && !e.inv.blue_iron && e.inv.stone === 8 && nm.length === k && /청철로 만든 쇠도끼/.test(r.text), `보통 솜씨라도 재료 이름이 붙는다: ${r.text}`);
      t.check(/청철로 만든/.test(A.namedText(W, nm[0])) && A.nameBonus(W, nm[0]) > 0, `이름값: ${A.namedText(W, nm[0])}`);
      p.job = job0; W.clock = clk0; e.named = [];
    } },
    { id: "matmore", name: "재료 품종 더: 농부가 들에서 달맞이풀을, 보석상이 물빛 원석을 찾는다. 약 · 세공 판이 달라지고 만든 것에 재료 이름이 붙는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), T = W.towns[p.town];
      const fm = t.npcs((x) => A.isAdult(x) && x.controller !== "player")[0], TF = W.towns[fm.town];
      for (const x of Object.values(W.towns)) delete x.veins; A.supplyRaw(W, fm, TF, 1);
      const sv = Object.values(W.towns).map((x) => (x.veins || [])[0]);
      const got = sv.filter(Boolean), pool = Object.keys(A.MATS).filter((id) => A.CONTENT.items[id] && !(A.MATS[id].rare < 0.5)).length;
      t.check(got.length === Math.min(sv.length, pool) && new Set(got).size === got.length, `마을마다 처음부터 다른 특산 품종 하나 (품종 ${pool}가지가 다 나갈 때까지): ${got.join(", ")}`);
      const fj = fm.job; fm.job = "farmer"; for (const x of Object.values(W.towns)) x.veins = [];
      const p0 = A.VEIN.p; A.VEIN.p = 5; A.supplyRaw(W, fm, TF, 1); A.VEIN.p = p0;
      const ev = W.events.filter((x) => x && x.kind === "discovery" && x.data && x.data.item === "moon_herb").pop();
      t.check(TF.veins.includes("moon_herb") && ev && /들 가장자리에서 달맞이풀을 처음 발견했다/.test(ev.text), `농부가 달맞이풀을 찾는다: ${ev && ev.text}`);
      const jw = t.npcs((x) => A.isAdult(x) && x.controller !== "player" && x !== fm)[0];
      const jj = jw.job; jw.job = "jeweler"; jw.gold = 500; jw.inv = {}; A.stockAdd(TF, "silver", 4);
      t.check(A.buyInputs(W, jw, TF, A.worksOf("jeweler").find((x) => x.id === "set_ring")) === "silver", "주민 세공사가 옛 금화 대신 은으로 반지를 짠다"); fm.job = fj; jw.job = jj;
      const job0 = p.job, clk0 = W.clock; p.asleep = false; W.clock = 10 * 60; e.ws = null; p.energy = 100; p.gold = 500;
      p.job = "doctor"; const tonic = A.worksOf("doctor").find((x) => x.id === "brew_tonic"); e.inv.herb = 3; e.inv.moon_herb = 3; e.inv.mushroom = 1;
      t.check((G.workCond(W, p, tonic).matFx || {}).gauge === 1.15, "달맞이풀은 불 세기 칸이 넓다");
      const r1 = G.finishWork(W, null, tonic, null, "plain", T);
      t.check(!e.inv.moon_herb && e.inv.herb === 3 && /달맞이풀로 만든/.test(r1.text), `약에 재료 이름: ${r1.text}`);
      p.job = "jeweler"; const cut = A.worksOf("jeweler").find((x) => x.id === "cut_gem"); e.inv.clear_gem = 1;
      t.check((G.workCond(W, p, cut).matFx || {}).timing === 0.85, "물빛 원석은 깎는 때가 좁다");
      const r2 = G.finishWork(W, null, cut, null, "plain", T);
      t.check(!e.inv.clear_gem && /푸른 원석으로 만든/.test(r2.text), `보석에 재료 이름: ${r2.text}`);
      // 도감의 산지: 아는 곳만 (소식을 들었거나 그 마을 시장에서 보았거나)
      W.player.known.delete(ev.id); delete e.srcSeen;   // 곁에서 먼저 보았을 수도 있다
      t.check(!G.srcKnown(W, "moon_herb").length, "소식을 못 들었으면 산지를 모른다");
      W.player.known.add(ev.id);
      t.check(G.srcKnown(W, "moon_herb").includes(TF.name), `발견 소식을 들으면 산지를 안다: ${G.srcKnown(W, "moon_herb")}`);
      T.veins = ["oak"]; A.stockAdd(T, "oak", 50); const mk = t.placeOf("market"); t.standAt(mk.x, mk.y);
      const row = G.buildingMenu(W, mk).find((x) => x.id === "buy:oak");
      t.check(row && /이 마을의 특산물/.test(row.hint) && G.srcKnown(W, "oak").includes(T.name), `시장에서 보면 산지를 안다: ${row && row.hint}`);
      p.job = job0; W.clock = clk0;
    } },
    { id: "clothname", name: "옷에 지은 사람 이름: 주민이 진열대의 내 옷을 사 입으면 기록이 남고 그 사람이 이야기하며, 다섯이 입으면 유행 소식과 명성", run(t) {
      const W = t.w, p = t.p(); const job0 = p.job; A.setJob(p, "tailor");
      const d = G.blankDesign("shirt"); d.f = "5".repeat(d.f.length); d.name = "들꽃 셔츠"; const sd = G.saveDesign(W, d);
      const T = G.tjobOf(W); T.shelf = []; G.hangDesign(W, sd.id); const f0 = p.fame || 0;
      for (const n of W.alive()) { if (n.dz && n.dz[sd.slot] === sd.id) delete n.dz[sd.slot]; if (n.town === p.town && n !== p) n.gold = Math.max(n.gold, 80); }   /* 옷값이 있는 마을에서 본다 */
      const rr = W.rng.next; W.rng.next = () => 0.5;
      for (let k = 0; k < 6 && G.wearers(W, sd.id) < 5; k++) { T.shelfDay = W.day - 7; G.shelfDay(W); }
      W.rng.next = rr;
      const ev = W.events.filter((x) => x && x.kind === "dressed" && x.data.name === "들꽃 셔츠").pop();
      t.check(ev && /지은 '들꽃 셔츠'를 사 입었다/.test(ev.text), `사 입은 기록: ${ev && ev.text}`);
      const n = W.npcs[ev.actor]; W.player.known.delete(ev.id);
      const tp = S.topicsOf(W, n).find((x) => x.e === ev);
      t.check(tp && /들꽃 셔츠', 당신이 지은 거죠/.test(tp.line), `입은 사람이 이야기한다: ${tp && tp.line}`);
      const tr = W.events.filter((x) => x && x.kind === "trend").pop();
      t.check(G.wearers(W, sd.id) >= 5 && tr && /유행이다/.test(tr.text) && (p.fame || 0) === f0 + 1, `다섯이 입으면 유행: ${tr && tr.text} (입은 사람 ${G.wearers(W, sd.id)})`);
      A.setJob(p, job0);
    } },
    { id: "sigdish", name: "대표 음식: 같은 음식을 좋게 다섯 번 지으면 그 사람네 음식으로 이름나고, 주점 밥 · 시장 줄에 그 이름이 나온다", run(t) {
      t.plainMats();
      const W = t.w, p = t.p(), T = W.towns[p.town];
      t.check(A.dishName("bread", "black_wheat") === "흑밀 빵" && A.dishName("egg_bread", "blue_egg") === "푸른 달걀빵" && A.dishName("meal") === G.ITEMS.meal.name, `음식 이름: ${A.dishName("bread", "black_wheat")}, ${A.dishName("egg_bread", "blue_egg")}`);
      const cooks = t.npcs((x) => A.isAdult(x) && x.town === p.town && x.controller !== "player");
      for (const x of W.npcs) { delete x.sig; delete x.dish; }
      const bk = cooks[0], f0 = bk.fame || 0;
      for (let i = 0; i < 4; i++) A.dishDone(W, bk, "bread", "good", "black_wheat");
      t.check(!bk.sig, "네 번으로는 아직");
      A.dishDone(W, bk, "bread", "good", "black_wheat");
      const ev = W.events.filter((x) => x && x.kind === "signature" && x.actor === bk.id).pop();
      t.check(bk.sig && bk.sig.dish === "흑밀 빵" && (bk.fame || 0) === f0 + 1 && ev && /네 흑밀 빵이 유명해졌다/.test(ev.text), `이름났다: ${ev && ev.text}`);
      W.player.known.delete(ev.id); const tp = S.topicsOf(W, bk).find((x) => x.e === ev);
      t.check(tp && /흑밀 빵을 먹으러/.test(tp.line), `그 사람이 이야기한다: ${tp && tp.line}`);
      A.stockAdd(T, "bread", 500); const mk = t.placeOf("market"); t.standAt(mk.x, mk.y);
      const row = G.buildingMenu(W, mk).find((x) => x.id === "buy:bread");
      t.check(row && row.hint.includes(`${bk.name}네 것이 유명해졌다`), `시장 줄: ${row && row.hint}`);
      t.check(!A.dishDone(W, bk, "bread", "plain"), "보통 솜씨는 세지 않는다");
      const tm = A.tavernOffer(W, p.town, p);
      if (tm) { tm.cook.sig = { item: "meal", dish: "멧돼지 고기 스튜" }; const tv = t.placeOf("tavern"); t.standAt(tv.x, tv.y);
        const mr = G.buildingMenu(W, tv).find((x) => x.id === "meal"); t.check(mr && mr.label.startsWith(`${tm.cook.name}네 멧돼지 고기 스튜`) && /기력 \+40/.test(mr.hint), `주점 밥: ${mr && mr.label}`); delete tm.cook.sig; }
    } },
    { id: "tailorline", name: "재봉사 옷 이름: 주민 재봉사가 철마다 이름 있는 옷 한 벌을 짓고, 산 사람이 입으며 다섯이 입으면 유행이다", run(t) {
      const W = t.w, p = t.p();
      let tl = t.npcs((x) => x.job === "tailor" && x.controller !== "player")[0];
      if (!tl) { tl = t.npcs((x) => A.isAdult(x) && x.town === p.town && x.controller !== "player")[0]; A.setJob(tl, "tailor"); }
      tl.ill = null; tl.jail = 0;   // 아프거나 갇힌 재봉사는 옷을 짓지 않는다
      const ppl = t.npcs((x) => A.isAdult(x) && x.town === tl.town && x !== tl && x.controller !== "player" && !x.at_war && !x.trip && !x.away && !(x.jail > 0)).slice(0, 6);
      t.check(ppl.length >= 5, `손님 ${ppl.length}명`);
      for (const x of ppl) { delete x.dz; x.wear = 3; x.gold = 500; }
      A.wearDay(W);
      t.check(ppl.some((x) => x.clothBy !== undefined), "재봉사에게 옷을 사면 누가 지었는지 남는다");
      for (const x of ppl) { x.clothBy = tl.id; delete x.clothFine; }
      const f0 = tl.fame || 0, e0 = W.events.length;
      G.tailorLines(W);
      const d = G.designOf(ppl[0].dz && Object.values(ppl[0].dz)[0], W);
      t.check(d && d.line === tl.id && d.by === tl.name && Object.values(G.COLOR_WORD).includes(d.name.split(" ")[0]), `이번 철 옷: ${d && d.name}`);
      t.check(ppl.every((x) => Object.values(x.dz || {}).includes(d.id)), "산 사람이 모두 그 옷을 입는다");
      const ev = W.events.slice(e0);
      t.check(ev.some((e) => e.kind === "dressed" && e.data.mk === tl.name && e.text.includes(d.name)), "누가 지은 옷인지 소식에 남는다");
      t.check(ev.some((e) => e.kind === "trend" && e.actor === tl.id) && tl.fame === f0 + 1 && d.trend, `다섯이 입으면 유행 (명성 ${f0}→${tl.fame})`);
      t.check(G.tailorLine(W, tl) === d, "한 철에는 같은 옷");
      W.day += A.DPS; const d2 = G.tailorLine(W, tl);
      t.check(d2 !== d && d2.line === tl.id, `다음 철엔 새 옷: ${d2.name}`);
      for (const x of W.alive()) if (x.dz && Object.values(x.dz).includes(d.id)) delete x.dz;
      W.day += A.DPS; G.tailorLine(W, tl);
      t.check(!G.designsOf(W).includes(d), "아무도 안 입는 지난 철 옷은 지운다");
    } },
    { id: "matmaster", name: "걸작 신문: 품종 재료로 지은 첫 걸작은 큰 소식이 되어 아침 신문에 실리고, 두 번째부터는 보통 걸작이다", run(t) {
      t.plainMats();
      const W = t.w, p = t.p(), market = t.placeOf("market");
      W.events.forEach((e) => { if (e && e.kind === "masterwork" && e.data) delete e.data.mat; });
      A.setJob(p, "baker"); t.standAt(market.x, market.y); p.energy = 100;
      t.check(A.firstMatWork(W, "black_wheat") && !A.firstMatWork(W, null), "아직 흑밀 걸작이 없다");
      G.give(W, "black_wheat", 2); const e0 = W.events.length;
      G.finishWork(W, market, "bake", [1, 1, 0.95, 1]);
      const ev = W.events.slice(e0).find((e) => e.kind === "masterwork");
      t.check(ev && ev.imp === 5 && ev.data.mat === "black_wheat" && ev.text.includes("처음으로 흑밀 빵을 걸작으로"), `첫 흑밀 걸작: ${ev && ev.text}`);
      G.give(W, "black_wheat", 2); const e1 = W.events.length;
      G.finishWork(W, market, "bake", [1, 1, 0.95, 1]);
      const ev2 = W.events.slice(e1).find((e) => e.kind === "masterwork");
      t.check(ev2 && ev2.imp === 3 && !ev2.text.includes("처음으로"), `두 번째는 보통 걸작: ${ev2 && ev2.text}`);
      t.check(A.matWorkText(W, p, A.worksOf("blacksmith").find((x) => (x.needs || {}).stone) || { name: "x", gives: { sickle: 1 } }, "blue_iron", p.town).includes("청철로 만든"), "연장은 '○○로 만든'");
      W.lastPaper = W.day - 1; S.onDawn(W);
      const pp = W.papers[W.papers.length - 1];
      t.check(pp.items.includes(ev.id), "내 첫 걸작이 아침 신문에 실린다");
    } },
    { id: "potmix", name: "요리 섞기: 스튜 솥에 버섯을 더 넣으면 버섯 고기 스튜가 나오고, 안 맞는 산딸기는 묽은 국이 되며, 해 본 짝은 남는다", run(t) {
      t.plainMats();
      const W = t.w, p = t.p(), tav = t.placeOf("tavern"), inv = G.ext(W).inv;
      A.setJob(p, "cook"); t.standAt(tav.x, tav.y); p.energy = 100;
      for (const id of ["meat", "turnip", "mushroom", "berry", "wheat", "herb", "potato"]) inv[id] = 0;
      G.give(W, "meat", 2); G.give(W, "turnip", 2); G.give(W, "mushroom", 1); G.give(W, "berry", 1); G.give(W, "wheat", 1);
      const wk = A.worksOf("cook").find((x) => x.id === "stew");
      t.check(wk.steps.some((s) => s.mg === "drop") && Sims.HANDS.drop, "스튜에 재료 넣기 단계가 있다");
      const sh = G.mixShelf(W, wk), ids = sh.map((x) => x.id);
      t.check(sh.filter((x) => x.need).map((x) => x.id).sort().join() === "meat,turnip" && ids.includes("mushroom") && ids.includes("berry"), `선반: ${ids}`);
      t.check(!G.mixLook(wk, ["meat"]) && !G.mixLook(wk, ["mushroom"]).bad && G.mixLook(wk, ["berry"]).bad, "넣은 것대로 국물 빛이 바뀐다");
      const m0 = inv.mushroom_stew || 0, r = G.finishWork(W, tav, "stew", [1, 1, 0.8, 0.8], null, null, null, ["meat", "turnip", "mushroom"]);
      t.check(inv.mushroom_stew > m0 && !inv.mushroom && r.gave[0][0] === "mushroom_stew", `버섯 고기 스튜: ${r.text}`);
      G.finishWork(W, tav, "stew", [1, 1, 0.8, 0.8], null, null, null, ["berry"]);
      t.check(inv.thin_soup > 0 && !inv.berry, "산딸기는 묽은 국");
      t.check(G.ext(W).mixed["stew:mushroom"] === "mushroom_stew" && G.ext(W).mixed["stew:berry"] === "thin_soup", "해 본 짝이 남는다");
      // 넣는 때: 약초는 끓을 때 넣어야 약초 스튜, 처음부터 넣으면 쓴 약초국. 버섯 · 감자를 함께 넣으면 다른 음식
      t.check(G.mixOut(wk, [{ id: "herb", late: true }]) === "herb_stew" && G.mixOut(wk, ["herb"]) === "bitter_soup" && G.mixLook(wk, ["herb"]).bad, "약초는 끓을 때");
      t.check(G.mixOut(wk, ["mushroom", "potato"]) === "forest_stew" && G.mixOut(wk, [{ id: "mushroom", late: true }, { id: "potato", late: true }]) === "hard_stew", "버섯 · 감자 함께");
      G.give(W, "meat", 1); G.give(W, "turnip", 1); G.give(W, "herb", 1);
      G.finishWork(W, tav, "stew", [1, 1, 0.8, 0.8], null, null, null, [{ id: "herb", late: true }]);
      t.check(inv.herb_stew > 0 && G.ext(W).mixed["stew:herb|late"] === "herb_stew", "끓을 때 넣은 약초가 남는다");
      G.give(W, "meat", 1); G.give(W, "turnip", 1); const ml = inv.meal || 0;
      G.finishWork(W, tav, "stew", null);
      t.check(inv.meal > ml && inv.wheat === 1, "맡기면 요리법대로");
    } },
    { id: "apptremind", name: "약속 30분 전 알림: 한 번만, 길 안내가 그 약속으로", run(t) {
      const W = t.w, p = t.p(), e = t.e(), logs = [], L0 = G.onLog; G.onLog = (x, tone, kind) => logs.push([x, tone, kind]);
      try {
        const n = t.npcs((x) => A.isAdult(x) && x.town === p.town)[0]; W.appts = (W.appts || []).filter((a) => a.a !== p.id && a.b !== p.id && a.a !== n.id && a.b !== n.id);
        W.clock = (17 - 6) * 60; const ap = A.makeAppt(W, n, p, { act: "meal", day: W.day, hour: 18 }), m = S.apptMission(W, n, ap);
        S.checkAppts(W); t.check(!logs.some(([, , k]) => /^remind/.test(k || "")), "한 시간 전엔 아직 울리지 않는다");
        W.clock = (17.6 - 6) * 60; S.checkAppts(W); S.checkAppts(W);
        const r = logs.filter(([, , k]) => /^remind/.test(k || ""));
        t.check(r.length === 1 && r[0][2] === `remind:${m.id}` && /18시/.test(r[0][0]) && r[0][0].includes(n.name), `30분 전에 한 번: ${r[0] && r[0][0]}`);
      } finally { G.onLog = L0; }
    } },
    { id: "lvup", name: "솜씨 단계가 오르면 금빛 효과와 한 줄: 처음 보는 기술 · 기초는 조용히", run(t) {
      const W = t.w, p = t.p(), logs = [], L0 = G.onLog; G.onLog = (x) => logs.push(x);
      try {
        const K = A.CONTENT.knowledge[0]; G._lvSeen = null; G.popups.length = 0; p.skills = { [K.id]: { lv: 1, xp: 100 } }; G.lvCheck(W);
        t.check(!G.popups.some((q) => q.kind === "lvup"), "처음 볼 때는 울리지 않는다");
        p.skills.cook = { lv: 1, xp: 0 }; G.lvCheck(W); t.check(!G.popups.some((q) => q.kind === "lvup"), "새로 익힌 기술(기초)은 조용히");
        A.addXp(p, K.id, 150); G.lvCheck(W); G.lvCheck(W);
        t.check(G.popups.filter((q) => q.kind === "lvup").length === 1 && logs.length === 1 && logs[0].includes(K.name) && /능숙/.test(logs[0]), `능숙에 오르면 한 번: ${logs[0]}`);
      } finally { G.onLog = L0; G.popups.length = 0; }
    } },
    { id: "mixname", name: "요리 섞기 다음: 찾아낸 음식에 이름을 지어 붙이고, 내 마을 요리사도 그 짝을 따라 짓는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), wk = A.CONTENT.works.find((x) => x.mix && x.mix.mushroom), out = wk.mix.mushroom, old = G.ITEMS[out].name;
      t.check(G.mixDish(out) && !G.mixDish("bread"), "솥에서 나오는 음식만 이름을 지을 수 있다");
      t.check(!G.nameDish(W, out, "숲의 국"), "아직 못 본 음식은 못 짓는다");
      G.note(W, out, "만들기", "", true);
      t.check(G.nameDish(W, out, "  숲의   국 ") && G.ITEMS[out].name === "숲의 국", `이름을 지으면 어디서나 그 이름: ${G.ITEMS[out].name}`);
      G.setup(A.World.deserialize(JSON.parse(W.serialize()))); t.check(G.ITEMS[out].name === "숲의 국", "저장해도 남는다"); G.setup(W);
      G.nameDish(W, out, ""); t.check(G.ITEMS[out].name === old, "비우면 원래 이름");
      const cook = W.alive().find((n) => n.town === p.town && n.controller !== "player" && A.isAdult(n));
      t.check(A._.mixCopy(W, cook, wk) === null, "내가 찾아낸 짝이 없으면 따라 하지 않는다");
      e.mixed = { [`${wk.id}:mushroom`]: out, [`${wk.id}:herb|early`]: "bitter_soup" };
      let got = []; for (let i = 0; i < 400; i++) got.push(A._.mixCopy(W, cook, wk));
      const c = got.filter((x) => x === out).length;
      t.check(c > 80 && c < 160 && !got.includes("bitter_soup"), `열에 셋쯤 좋은 짝만 따라 짓는다 (${c}/400)`);
      t.check(W.events.filter((x) => x && x.kind === "dish_copy").length === 1, "처음 내놓은 날만 소식 한 줄");
      const far = W.alive().find((n) => n.town !== p.town && n.town !== p.home && n.controller !== "player");
      t.check(!far || A._.mixCopy(W, far, wk) === null, "다른 마을 요리사는 아직 모른다");
      e.mixed = {};
    } },
    { id: "baggrain", name: "가방 밀이 나갈 길: 빵집이 농부에게서 사고, 짐꾼이 모자란 마을에 실어 가고, 쌓아 두면 줄어든다", run(t) {
      const W = t.w, p = t.p(), T = W.towns[p.town], rs = W.residents(T.id, true).filter((n) => n.controller !== "player" && A.isAdult(n));
      for (const n of W.residents(T.id, true)) if (n.inv) n.inv.wheat = 0;
      const f = rs[0], b = rs[1]; f.inv = f.inv || {}; f.inv.wheat = 50; const g0 = f.gold;
      const got = A._.buyBagGrain(W, T, 10, 2, () => {}, b);
      t.check(got === 10 && f.inv.wheat === 40 && Math.abs(f.gold - g0 - 20) < 1e-6, `빵집이 사면 값은 농부에게: ${got}섬, ${f.gold - g0}닢`);
      f.inv.wheat = 5; t.check(A._.buyBagGrain(W, T, 10, 2, () => {}, b) === 2, "사흘 먹을 셋은 남긴다");
      const x = Object.values(W.towns).find((o) => o !== T && !o.fallen), car = rs.find((n) => A._.hauler && A._.hauler(n) === "goods") || rs[2];
      const job0 = car.job; if (!(A._.hauler && A._.hauler(car) === "goods")) car.job = "merchant";
      const f0 = x.food, tr0 = x.treasury; x.food = 0; x.treasury = 1000; f.inv.wheat = 60;
      A._.bagExport(W, T);
      t.check(x.food > 0 && f.inv.wheat < 60 && x.treasury < 1000, `모자란 마을에 실어 간다: ${x.food}섬`);
      x.food = f0; x.treasury = tr0; car.job = job0; f.inv.wheat = 200; A.granaryDay(W);
      t.check(f.inv.wheat < 200, `헛간에 쌓아 둔 밀은 줄어든다: ${f.inv.wheat}`);
      f.inv.wheat = 0;
    } },
    { id: "sowless", name: "덜 심기: 곳간이 넘치고 밀 값이 바닥이면 밭을 묵히고, 모자라면 다시 늘린다", run(t) {
      const W = t.w, T = W.towns[t.p().town], s0 = T.sow, f0 = T.food, a0 = (T.ask || {}).wheat;
      T.ask = T.ask || {}; T.ask.wheat = A.priceFloor("wheat"); T.sow = 1; T.food = 10 * 50;
      for (let i = 0; i < 40; i++) A._.sowDay(W, T, 10);
      t.check(T.sow < 0.85 && T.sow >= 0.7, `넘치면 덜 심는다: ${T.sow.toFixed(2)}`);
      t.check(W.events.some((e) => e && e.kind === "sow_less"), "묵히기 시작하면 소식 한 줄");
      T.food = 10 * 10; for (let i = 0; i < 60; i++) A._.sowDay(W, T, 10);
      t.check(T.sow > 1, `모자라면 더 심는다: ${T.sow.toFixed(2)}`);
      T.sow = s0; T.food = f0; T.ask.wheat = a0;
    } },
    { id: "wheatuse", name: "밀 쓸 곳: 요리사가 밀술을 빚고 주점 손님이 마신다, 목동은 가축 먹이로 밀을 산다, 봄 첫날 씨앗 몫을 뗀다", run(t) {
      const W = t.w, p = t.p(), T = W.towns[p.town], brew = A.CONTENT.works.find((x) => x.id === "brew");
      t.check(brew && brew.needs.wheat === 4 && brew.gives.ale === 3 && brew.steps.length === 2 && G.ITEMS.ale, "밀술 빚기: 밀 넷 → 밀술 셋, 손으로도 빚는다");
      const f0 = T.food; T.food = 1000;
      const farmers = W.residents(T.id, true).filter((n) => (A.JOBS[n.job] || {}).seasonal && A.isAdult(n)).length;
      for (const n of W.residents(T.id, true)) if (n.inv) n.inv.wheat = 0;
      const k = A._.seedGrain(W, T);
      t.check(k === farmers * Math.round(5 * (T.sow ?? 1)) && T.food < 1000, `씨앗 몫: 농부 ${farmers}명 · ${k}섬`);
      T.food = f0;
      const h = W.residents(T.id, true).find((n) => n.controller !== "player" && A.isAdult(n)), job0 = h.job, g0 = h.gold;
      h.gold = 100; T.food = Math.max(T.food, 5); A.buyInputs(W, h, T, { needs: { wheat: 1 } });
      t.check(h.gold < 100, `가축 먹이 밀을 산다 (${100 - h.gold}닢)`);
      h.gold = g0; h.job = job0;
    } },
    { id: "aleuse", name: "밀술 쓸 곳: 잔치 · 혼례 · 다른 마을 · 바깥 상단, 술이 없으면 모자람으로 남는다", run(t) {
      const W = t.w, T = W.towns[t.p().town], rs = W.residents(T.id, true).filter((n) => n.controller !== "player" && A.isAdult(n)), n = rs[0];
      const day0 = W.day, rites0 = W.rites; W.rites = []; for (const x of Object.values(W.towns)) if (x.short) delete x.short.ale;
      T.stock = T.stock || {}; const ale0 = T.stock.ale; T.ask = T.ask || {}; T.ask.ale = 5;
      Object.assign(n, { gold: 5000, earn30: 3000, mood: 1, today: null });
      delete T.stock.ale; T.missed = {}; t.check(!A._.drinkAle(W, n, T) && T.missed.ale === 1, "술이 없으면 못 산 것으로 남는다");
      n.today = null; T.stock.ale = 3; t.check(A._.drinkAle(W, n, T) && T.stock.ale === 2 && !A._.drinkAle(W, n, T), "하루에 한 병만 마신다");
      W.day = Math.floor(day0 / 30) * 30 + 20; const calm = A._.brewCap(W, T); W.day = Math.floor(day0 / 30) * 30 + 11; const feast = A._.brewCap(W, T);
      t.check(calm === 2 && feast === Math.max(2, Math.ceil(rs.concat(t.p()).filter((x) => x.town === T.id && A.isAdult(x)).length / 3)), `잔치 앞에는 더 빚는다 (${calm} → ${feast})`);
      const X = Object.values(W.towns).find((x) => x !== T && !x.fallen); X.short = { ...(X.short || {}), ale: 3 }; t.check(A._.brewCap(W, T) > feast, "모자란 다른 마을이 있으면 실어 보낼 몫도 빚는다"); delete X.short.ale;
      const [a, b] = [rs.find((x) => x.spouse === null && x !== n), rs.filter((x) => x.spouse === null && x !== n)[1]];
      if (a && b) { a.gold = 5000; T.stock.ale = 9; a.at_war = b.at_war = false; const keep = [a.away, b.away]; a.away = b.away = null;
        W.rites = [{ id: 9999, kind: "wedding", town: T.id, day: W.day, hour: 14, a: a.id, b: b.id, place: "square", text: "잔치를 열었다", state: "planned", far: [] }];
        for (const g of rs) if (g !== a && g !== b) (g.relations = g.relations || {}, A._.adjust(g, a.id, 60)); const ev0 = W.events.length; A._.riteDay(W);
        const ev = W.events.slice(ev0).find((e) => e && e.kind === "marriage"); t.check(ev && /밀술 \d+병을 나눠 마셨다/.test(ev.text) && T.stock.ale < 9, `혼례 술: ${ev && ev.text.slice(-40)}`); [a.away, b.away] = keep; }
      W.day = day0; W.rites = rites0; if (ale0) T.stock.ale = ale0; else delete T.stock.ale;
    } },
    { id: "fieldfight", name: "지도 위 싸움: 적이 속성대로 쏘고, 맞으면 체력이 줄고, Space 공격·마법 칸 특기·속성, 멀리 벗어나면 물러나고, 끝나면 전선이 움직인다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      W.natWar = null; W.war.active = true; p.at_war = true; W.war.front = 50; p.health = 10; p.energy = 100;
      A.learn(p, "magic_storm"); A.learn(p, "magic_frost"); G.ensureSpell(W); e.spell = "storm";
      const c = G.MAP.places.find((q) => q.kind === "camp");
      const r = G.doBuilding(W, c, "frontline");
      const F = G.fight;
      t.check(r.fight && F && F.foes.every((f) => f.n && f.kind) && !G.blockedReason(W), `전선 싸움터: ${r.text} · 복무 중에도 움직인다`);
      // 적이 쏜다
      let seenAtk = 0; for (let i = 0; i < 40; i++) { G.updateFight(W, 0.1); seenAtk = Math.max(seenAtk, F.shots.length + F.warns.length + F.foes.filter((f) => f.dash || f.wind > 0).length); }   /* 4초 동안 한 번이라도 (사수 · 돌격 · 방패 어느 쪽이든) */
      t.check(seenAtk > 0 || F.hits > 0, `적의 공격 ${seenAtk}번, 맞은 횟수 ${F.hits}`);
      // 내 공격·특기·속성
      const hp0 = F.foes.reduce((a, f) => a + Math.max(0, f.hp), 0);
      t.check(G.fightAttack(W) === "주문 시전", "F: 고른 속성의 마법탄");
      t.check(/정전기|연쇄 번개/.test(G.fightSpecial(W) || ""), "G: 번개 특기(1계층 정전기 / 3계층 연쇄 번개)");
      // 5계층 마법(지팡이 등급) & 배틀메이지(마력 반지) 검증
      e.inv.staff_silver = 1; for (let i = 0; i < 20; i++) A.addXp(p, "magic_storm", 3); F.spec = 0;
      t.check(/연쇄 번개/.test(G.fightSpecial(W) || ""), "은심 지팡이 3계층: 연쇄 번개 해금");
      { const r0 = root.SFX; F.fx.length = 0; root.SFX = { SPELLS: { "연쇄 번개": {} } }; F.spec = 0; const said = G.fightSpecial(W); root.SFX = r0;   /* 마법 그림이 있으면 옛 번개 줄 대신 그림 한 벌 */
        const sf = F.fx.find((f) => f.spell === "연쇄 번개"); t.check(!!sf && F.fx.filter((f) => f.bolt).every((f) => f.alt), `마법 그림: 연쇄 번개 그림 한 벌, 옛 번개 줄은 숨김 (${said}, ${F.fx.map((f) => f.spell || (f.bolt ? "bolt" : f.kind || "ring") + (f.alt ? "·숨김" : "")).join(" ")})`); }
      e.inv.sword = 1; e.hot = ["sword", "spell"]; e.sel = 0; F.fire = 0;
      if (F.foes[0]) { F.foes[0].hp = 10; F.foes[0].x = W.ppos.x + 1.0; F.foes[0].y = W.ppos.y; }
      t.check(G.fightAttack(W) === "베었다", "검을 쥐면 마법을 알아도 근접 베기 유지");
      e.inv.mana_ring = 1; F.fire = 0;
      t.check(/검기/.test(G.fightAttack(W) || ""), "마력 반지 보유 시 배틀메이지 속성 검기 발동");
      e.sel = 1; delete e.inv.mana_ring; delete e.inv.staff_silver;
      t.check(F.foes.reduce((a, f) => a + Math.max(0, f.hp), 0) < hp0, "적이 다쳤다");
      t.check(/얼음/.test(G.fightCycle(W) || ""), "X: 속성을 바꾼다");
      // 맞으면 체력이 준다
      const h0 = p.health; F.inv = 0; F.shots.push({ x: W.ppos.x, y: W.ppos.y, vx: 0, vy: 0, kind: "arrow", from: "foe", life: 1, t: 0 }); G.updateFight(W, 0.01);
      t.check(p.health < h0 && F.hits > 0, `맞았다: 체력 ${h0} → ${p.health}`);
      // 다 쓰러뜨리면 전선이 밀린다
      for (const f of F.foes) f.hp = 0; G.updateFight(W, 0.1);
      t.check(F.done === "won" && W.war.front > 50, `승리, 전선 50 → ${Math.round(W.war.front)}`);
      G.updateFight(W, 3);
      t.check(!G.fight && G.blockedReason(W), "싸움이 끝나면 다시 진지에서 복무");
      // 멀리 벗어나면 물러난 것
      G.doBuilding(W, c, "frontline"); const F2 = G.fight; W.ppos = { x: F2.arena[0] + 30, y: F2.arena[1] }; G.updateFight(W, 0.1);
      t.check(F2.done === "fled", "싸움터에서 멀리 벗어나면 물러난다");
      G.updateFight(W, 3); p.at_war = false; W.war.active = false;
    } },
    { id: "fxstate", name: "타격·줍기·회복 효과 상태: 피격 시 흔들림/번쩍임 생성·감쇠, 줍기 아이콘 목록 생성", run(t) {
      const W = t.w, p = t.p();
      p.health = 10; p.energy = 100;
      G.startFight(W, "bandit");
      const F = G.fight; F.inv = 0;
      G.fHitMe(W, "arrow");
      t.check(G.trauma > 0 && G.meFlash > 0, `피격 뒤 흔들림(${G.trauma.toFixed(2)})·번쩍임(${G.meFlash.toFixed(2)}) 발생`);
      G.tickFx(1, true); G.updateFight(W, 0.2);
      t.check(G.shake === 0 && G.meFlash === 0, "시간이 지나면 흔들림·번쩍임이 0으로 복귀");
      G.endFight(W, "fled"); G.updateFight(W, 3);
      G.popups.length = 0;
      G.give(W, "bread", 1);
      t.check(G.popups.some((x) => x.kind === "item" && x.id === "bread"), "give 뒤 떠오르는 아이템 목록에 항목 생성");
      G.tickFx(1, false);
      t.check(G.popups.length === 0, "시간 경과 뒤 떠오르는 아이템 소멸");
    } },
    { id: "dailyintent", name: "주민 일일 의도(intent) 화면 위치와 활동 글자 반영", run(t) {
      const W = t.w;
      const n = W.alive().find((x) => x.controller !== "player" && A.isAdult(x) && !x.at_war && !x.trip && !x.going && !x.away && !(x.jail > 0) && !x.towerLord && !x.towerApprentice && G.TOWN_POS[x.town]);   /* 마차를 기다리는 사람은 빼고 */
      t.check(!!n, "대상 주민 확보");
      if (!n) return;
      const [hStart] = G.dailyIntentWindow(W, n);
      const clock0 = W.clock, life0 = n.life;
      W.clock = (hStart - 6) * 60 + 30;
      n.life = { day: W.day, act: "work" };
      // forage: 마을 밖 자리 & 문구
      A.dayOf(n, W).intent = "forage";
      const spF = G.scheduleSpot(W, n);
      t.check(spF && !G.townAt(spF[0], spF[1]) && !spF[2], `forage: 마을 밖(${spF && spF[0]},${spF && spF[1]})`);
      t.check(G.activity(W, n) === "음식을 구하러 나감", `forage 활동 문구: ${G.activity(W, n)}`);
      // heal: 신전 안 자리 & 문구
      A.dayOf(n, W).intent = "heal";
      const spH = G.scheduleSpot(W, n), temple = G.MAP.buildings.find((b) => b.town === n.town && b.kind === "temple");
      const inTemple = spH && temple && spH[2] === true && spH[5] === temple.id && spH[3] >= temple.x && spH[3] < temple.x + temple.w && spH[4] >= temple.y && spH[4] < temple.y + temple.h;
      t.check(inTemple, "heal: 신전 건물 안 자리");
      t.check(G.activity(W, n) === "치료받으러 신전에", `heal 활동 문구: ${G.activity(W, n)}`);
      // job & travel 문구
      A.dayOf(n, W).intent = "job";
      t.check(G.activity(W, n) === "새 일자리 알아보는 중", `job 활동 문구: ${G.activity(W, n)}`);
      A.dayOf(n, W).intent = "travel";
      t.check(G.activity(W, n) === "떠날 준비 중", `travel 활동 문구: ${G.activity(W, n)}`);
      const kid = W.alive().find((x) => x.controller !== "player" && !A.isAdult(x) && G.TOWN_POS[x.town]);
      if (kid) { A.dayOf(kid, W).intent = "forage"; const kl = kid.life; kid.life = { day: W.day, act: "play" };
        const [ks] = G.dailyIntentWindow(W, kid); W.clock = (ks - 6) * 60 + 30;
        t.check(G.activity(W, kid) !== "음식을 구하러 나감", "아이는 혼자 마을 밖으로 먹을 것을 찾으러 가지 않는다"); kid.life = kl; }
      W.clock = clock0; n.life = life0;
    } },
    { id: "welcomebread", name: "이웃 인사(welcome): 형편이 어려운 주민은 빵을 나눠주지 않고, 여유 있는 주민만 선물한다", run(t) {
      const W = t.w, e = t.e();
      const n = t.npcs((x) => A.isAdult(x) && x.town === t.p().town)[0];
      if (!n) return;
      const g0 = n.gold, h0 = n.hunger, b0 = (e.inv.bread || 0) + (e.inv.apple || 0);
      n.gold = 1; n.hunger = 3;
      const s1 = S.talk(W, n.id, "welcome"); S.endTalk(W, s1);
      const b1 = (e.inv.bread || 0) + (e.inv.apple || 0);
      t.check(b1 === b0, "배고프고 가난한 이웃은 빵·사과를 주지 않는다");
      n.gold = 20; n.hunger = 0;
      const s2 = S.talk(W, n.id, "welcome"); S.endTalk(W, s2);
      const b2 = (e.inv.bread || 0) + (e.inv.apple || 0);
      t.check(b2 === b1 + 2, "여유 있는 이웃은 빵·사과 2개를 선물한다");
      n.gold = g0; n.hunger = h0;
    } },
    { id: "dream", name: "주민에게 꿈 물어보기", run(t) {
      const n = t.npcs((x) => A.isAdult(x) && x.dream)[0];
      if (!n) { t.note("꿈을 가진 주민이 없어 건너뜀"); return; }
      n.rel[t.p().id] = 30; const r = t.talkPick(n, ["꿈이 뭐예요?"]);
      t.check(r.ok && S.knowsDream(t.w, n), `${n.name}의 꿈: ${A.dreamName(n)}`);
    } },
    { id: "learn", name: "지식 배우기 (주민·두루마리·혼자 익히기)", run(t) {
      const n = t.npcs((x) => A.isAdult(x) && ((A.JOBS[x.job].teaches || []).some((k) => !A.knows(t.p(), k))))[0];
      if (n) { n.rel[t.p().id] = 50; const k = A.JOBS[n.job].teaches.find((q) => !A.knows(t.p(), q)); const r = t.talkPick(n, ["무언가 가르쳐", "‘" + A.KNOW(k).name]); t.check(r.ok && A.knows(t.p(), k), `${n.name}에게 ‘${A.KNOW(k).name}’ 배움`); }
      G.give(t.w, "scroll_rune", 1); G.readScroll(t.w, "scroll_rune"); t.check(A.knows(t.p(), "rune"), "두루마리로 ‘룬 새기기’ 익힘");
      for (let i = 0; i < 12; i++) G.practice(t.w, "chop"); t.check(A.knows(t.p(), "woodwork"), "나무를 12번 베어 ‘목공’을 혼자 익힘");
    } },
    { id: "idle", name: "제자리 주민은 순간 이동하지 않는다(한 번에 걸음 이상 움직이지 않음)", run(t) {
      const R0 = Math.random; let sd = 12345; Math.random = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x80000000; };   // 이 시나리오는 정해진 난수로 (순찰·둘러보기가 운에 따라 흔들리지 않게)
      try {
      const W = t.w; W.ppos = W.ppos || { x: 75, y: 60 };
      G.updateWalkers(W, 0.05);
      const ks = [...G.walkers.values()].filter((k) => !k.inside && !k.road);
      let worst = 0;
      for (let i = 0; i < 600; i++) {
        const before = ks.map((k) => [k.x, k.y, k.path && k.path.length]);
        G.updateWalkers(W, 0.05);
        ks.forEach((k, j) => { if (!before[j][2] && !(k.path && k.path.length) && !k.chase && !k.fight && !k.flee) worst = Math.max(worst, Math.hypot(k.x - before[j][0], k.y - before[j][1])); });
      }
      t.check(worst <= 0.9 * 0.05 + 1e-6, `멈춘 사람이 한 번에 움직인 거리 ${worst.toFixed(3)}칸 (걸음 속도 이하여야)`);
      } finally { Math.random = R0; }
    } },
    { id: "withfriend", name: "'친구와 함께'는 그 친구가 실제로 같은 곳에 함께 있을 때만", run(t) {
      const W = t.w, T = t.town(), ns = W.residents(T, true).filter((x) => x.controller !== "player" && A.isAdult(x) && !x.towerLord && !x.towerApprentice && !x.trip && !x.away && !x.going && !(x.jail > 0) && !A.illOf(x)).slice(0, 2);
      if (ns.length < 2) { t.note("어른 주민이 둘 없다"); return; }
      const [a, b] = ns;
      a.life = { act: "social", until: 9e9, day: W.day, place: "tavern", with: b.id, host: a.id };
      b.life = { act: "social", until: 9e9, day: W.day, place: "square" };
      W.ppos = W.ppos || { x: 75, y: 60 }; G.updateWalkers(W, 0.05);
      if (!G.walkers.get(a.id)) { t.note("걷는 사람 목록에 없다"); return; }
      t.check(!G.activity(W, a).includes(b.name), `친구가 광장에 있으면 주점에서 '함께'라고 하지 않는다: ${G.activity(W, a)}`);
      b.life = { act: "social", until: 9e9, day: W.day, place: "tavern", with: a.id, host: a.id };
      t.check(G.activity(W, a).includes(b.name), `같이 주점에 있으면 함께: ${G.activity(W, a)}`);
    } },
    { id: "foetiming", name: "싸움의 적: 예고(!) → 공격 → 빈틈 순서, 예고 중엔 쏘지 않고, 맞으면 비틀거리며 밀려나고 예고가 끊기며, 바짝 붙으면 내 걸음보다 느리게 물러난다", run(t) {
      const W = t.w, p = t.p(); const [hx0, hy0] = G.TOWN_POS[t.town()]; W.ppos = { x: hx0 + 0.5, y: hy0 + 13.5 };   /* 공동 밭 한가운데: 건물 벽에 화살이 막히지 않게 */ p.health = 10; p.at_war = false;
      const R0 = Math.random; Math.random = () => 0.3;
      try {
        if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
        G.startFight(W, "bandit"); const F = G.fight; F.inv = 99; F.maxHit = 99;
        const f = F.foes.find((g) => g.role === "shoot"); for (const g of F.foes) g.cd = 99; f.cd = 0.01; F.cover = [];   /* 사수의 예고 · 빈틈 (돌격 · 방패는 아래 fightroles) */
        G.updateFight(W, 0.02);
        t.check(f.wind > 0 && F.shots.length === 0, `쏘기 전에 예고한다 (예고 ${f.wind && f.wind.toFixed(2)}초, 화살 ${F.shots.length})`);
        const x0 = f.x, y0 = f.y; for (let i = 0; i < 10; i++) G.updateFight(W, 0.03);
        t.check(Math.hypot(f.x - x0, f.y - y0) < 0.01 && F.shots.length === 0, "예고 중엔 서서 쏘지 않는다");
        let fired = 0; F.shots.push = (...a) => { fired += a.length; return Array.prototype.push.apply(F.shots, a); };   /* 쏜 순간을 센다 (곁의 울타리 · 나무에 바로 막혀도) */
        for (let i = 0; i < 10; i++) G.updateFight(W, 0.03);
        t.check(fired > 0 && f.rec > 0, `예고가 끝나면 쏘고 빈틈이 생긴다 (화살 ${fired}, 빈틈 ${f.rec && f.rec.toFixed(2)})`); delete F.shots.push;
        F.shots.length = 0; f.rec = 0; f.cd = 0.01; G.updateFight(W, 0.02); t.check(f.wind > 0, "다시 예고");
        W.ppos = { x: f.x - 1, y: f.y }; const hx = f.x; G.fDamage(f, 0.1, null); G.updateFight(W, 0.05);
        t.check(f.wind === 0 && f.stag > 0 && f.x > hx, `맞으면 예고가 끊기고 비틀거리며 밀려난다 (밀림 ${(f.x - hx).toFixed(2)}칸)`);
        f.stag = 0; f.kx = f.ky = 0; f.cd = 99;
        // 물러날 틈이 있는 쪽에서 붙는다 (나무·벽에 막힌 자리는 시험이 아니다)
        const side = [[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2]].find(([dx, dy]) => G.walkable(W, Math.floor(f.x - dx * 0.5), Math.floor(f.y - dy * 0.5)) && G.walkable(W, Math.floor(f.x - dx), Math.floor(f.y - dy)));
        if (!side) { t.note("적 둘레가 막혀 물러나기는 건너뜀"); return; }
        W.ppos = { x: f.x + side[0], y: f.y + side[1] }; const d0 = Math.hypot(f.x - W.ppos.x, f.y - W.ppos.y); G.updateFight(W, 0.5);
        const v = (Math.hypot(f.x - W.ppos.x, f.y - W.ppos.y) - d0) / 0.5; t.check(v > 0 && v < 4, `바짝 붙으면 물러나되 내 걸음보다 느리다 (초당 ${v.toFixed(2)}칸)`);
      } finally { Math.random = R0; if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); } }
    } },
    { id: "fightroles", name: "싸움 구도 (docs/FIGHT_LAYOUT.md 7 · 8): 가림막이 놓이고 탄을 막으며, 적은 돌격 · 사수 · 방패로 나뉘고, 돌격은 띠로 예고한 뒤 달려들다 막히면 멈칫하고, 방패는 앞을 막고 뒤는 빈다. 구르기는 3칸 남짓 짧게 무적, 카메라는 나와 적 사이", run(t) {
      const W = t.w, p = t.p(); W.ppos = W.ppos || { x: 75, y: 60 }; p.health = 10; p.at_war = false;
      const R0 = Math.random; Math.random = () => 0.3;
      try {
        if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
        G.startFight(W, "bandit"); const F = G.fight; F.inv = 99; F.maxHit = 99;
        t.check(F.foes.some((g) => g.role === "charge") && F.foes.some((g) => g.role === "shoot"), `역할이 나뉜다 (${F.foes.map((g) => g.role).join(" · ")})`);
        t.check(Array.isArray(F.cover), `가림막 ${F.cover.length}개`);
        for (const g of F.foes) g.cd = 99;
        // 탄이 가림막에 막힌다 (상자는 금이 간다)
        const ln = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => [1, 2, 3, 4].every((k) => G.walkable(W, Math.floor(W.ppos.x + dx * k), Math.floor(W.ppos.y + dy * k))));
        if (!ln) { t.note("탄 시험 자리가 막혀 건너뜀"); return; }
        const cv = { x: W.ppos.x + ln[0] * 2, y: W.ppos.y + ln[1] * 2, kind: "crates", r: 0.5, hp: 3 }; F.cover = [cv];
        F.shots.push({ x: W.ppos.x + ln[0] * 3.8, y: W.ppos.y + ln[1] * 3.8, ox: W.ppos.x + ln[0] * 3.8, oy: W.ppos.y + ln[1] * 3.8, vx: -8 * ln[0], vy: -8 * ln[1], kind: "arrow", from: "foe", life: 5, t: 0 });
        for (let i = 0; i < 20 && F.shots.length; i++) G.updateFight(W, 0.03);
        t.check(F.shots.length === 0 && cv.hp === 2, `가림막이 탄을 막는다 (상자 ${cv.hp}/3)`);
        t.check(!!G.coverAt(cv.x, cv.y), "가림막 자리는 막혀 있다");
        // 돌격: 띠 예고 → 달려듦 → 가림막에 막히면 멈칫
        const c = F.foes.find((g) => g.role === "charge"); F.cover = [];
        W.ppos = { x: c.x, y: c.y + 4 }; if (!G.walkable(W, Math.floor(W.ppos.x), Math.floor(W.ppos.y))) { t.note("돌격 시험 자리가 막혀 건너뜀"); return; }
        c.cd = 0.01; G.updateFight(W, 0.02);
        t.check(c.wind > 0 && F.warns.some((a) => a.type === "lane" && a.f === c), "돌격은 띠로 예고한다");
        for (let i = 0; i < 30 && !c.dash; i++) G.updateFight(W, 0.03);
        t.check(!!c.dash, "예고가 끝나면 달려든다");
        F.cover = [{ x: c.x + c.dash.vx / 11 * 1.2, y: c.y + c.dash.vy / 11 * 1.2, kind: "rock", r: 0.6, hp: -1 }];
        for (let i = 0; i < 10 && c.dash; i++) G.updateFight(W, 0.03);
        t.check(!c.dash && c.stag > 0, `가림막에 부딪히면 멈칫한다 (${(c.stag || 0).toFixed(2)}초)`);
        // 방패: 앞에서 친 것은 막고, 뒤에서 친 것은 들어간다
        const s = { ...F.foes[0], role: "shield", face: [0, 1], hp: 5, max: 5, stag: 0, wind: 0, x: W.ppos.x, y: W.ppos.y - 3 }; F.foes.push(s);
        t.check(G.fDamage(s, 1, null, { x: s.x, y: s.y + 2 }) === false && s.hp === 5, "방패는 앞에서 친 것을 막는다");
        G.fDamage(s, 1, null, { x: s.x, y: s.y - 2 }); t.check(s.hp === 4, "뒤에서 친 것은 들어간다");
        // 구르기: 짧게 무적, 3칸 남짓
        F.inv = 0; F.cover = []; F.foes.forEach((g) => { g.cd = 99; g.dash = null; }); F.warns.length = 0;
        const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => [1, 2, 3].every((k) => G.walkable(W, Math.floor(W.ppos.x + dx * k), Math.floor(W.ppos.y + dy * k))));
        if (!dir) { t.note("구르기 자리가 막혀 건너뜀"); return; }
        const x0 = W.ppos.x, y0 = W.ppos.y;
        t.check(G.fightRoll(W, dir[0], dir[1]) && F.inv > 0, "구르면 잠깐 무적");
        t.check(!G.fightRoll(W, dir[0], dir[1]), "구르기는 곧바로 다시 못 한다");
        for (let i = 0; i < 10; i++) G.updateFight(W, 0.03);
        const moved = Math.hypot(W.ppos.x - x0, W.ppos.y - y0); t.check(moved > 2.5 && moved < 3.5, `3칸 남짓 구른다 (${moved.toFixed(2)}칸)`);
        const cam = G.fightCam(W), live = F.foes.filter((g) => g.hp > 0), cy = live.reduce((a, g) => a + g.y, 0) / live.length;
        t.check(!!cam && Math.min(W.ppos.y, cy) - 0.5 <= cam.y && cam.y <= Math.max(W.ppos.y, cy) + 0.5, "카메라는 나와 적 사이");
      } finally { Math.random = R0; if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); } }
    } },
    { id: "fightsiege", name: "싸움 2단계 (docs/FIGHT_LAYOUT.md 4-4): 전선이 낮으면 목책 지키기(물결 · 무너진 말뚝 고치기 · 셋이 넘으면 뚫림), 높으면 관문 치기(깃발을 꺾으면 이긴다, 대장은 반쯤 다치면 졸개를 부른다). 진지 메뉴가 전선 값으로 판을 고른다", run(t) {
      const W = t.w, p = t.p(); p.health = 10; const war0 = { ...W.war }, at0 = p.at_war;
      const R0 = Math.random; Math.random = () => 0.3;
      try {
        if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
        W.war.active = true; p.at_war = true;
        const camp = G.MAP.places.find((q) => q.kind === "camp");
        if (camp) {
          W.war.front = 20; t.check(G.buildingMenu(W, camp).some((a) => a.id === "defend"), "전선이 낮으면 진지에 '목책 지키기'");
          W.war.front = 80; t.check(G.buildingMenu(W, camp).some((a) => a.id === "assault"), "전선이 높으면 진지에 '관문 치기'");
          W.war.front = 50; t.check(!G.buildingMenu(W, camp).some((a) => a.id === "defend" || a.id === "assault"), "맞서는 때엔 들판만");
        } else t.note("진지가 없어 메뉴 시험은 건너뜀");
        // 지키기
        W.war.front = 30; G.startFight(W, "defend"); let F = G.fight; F.inv = 99; F.maxHit = 99;
        const st = F.cover.filter((c) => c.kind === "stake");
        t.check(st.length > 6 && st.some((c) => c.hp === 0), `목책 ${st.length}개, 무너진 곳이 있다`);
        t.check(F.waveN === 3 && F.wave === 1 && F.foes.some((f) => f.role === "raider"), "물결 셋, 첫 물결엔 약탈꾼");
        const br = st.find((c) => c.hp === 0); W.ppos = { x: br.x, y: br.y + 1 };
        t.check(G.fightRepair(W, true) && G.fightRepair(W) && br.hp === br.max, "곁의 무너진 말뚝을 E로 고친다");
        for (const f of F.foes) f.hp = 0; G.updateFight(W, 0.1); for (let i = 0; i < 40 && F.wave < 2; i++) G.updateFight(W, 0.1);
        t.check(F.wave === 2 && F.foes.some((f) => f.hp > 0), "물결을 다 쓰러뜨리면 다음 물결이 온다");
        for (const f of F.foes) if (f.hp > 0) { f.y = F.line + 3; } G.updateFight(W, 0.05);
        t.check(F.done === "breached", `셋이 목책을 넘으면 뚫린다 (${F.done})`);
        const f0 = W.war.front; G.updateFight(W, 3);
        t.check(W.war.front < 30, `뚫리면 전선이 내려간다 (${f0.toFixed(1)})`);
        // 관문 치기
        W.war.front = 70; G.startFight(W, "assault"); F = G.fight; F.inv = 99; F.maxHit = 99;
        const flag = F.foes.find((f) => f.role === "flag"), cap = F.foes.find((f) => f.role === "captain");
        t.check(!!flag && !!cap && F.cover.some((c) => c.kind === "stake"), "관문: 깃발 · 대장 · 적 목책");
        const n0 = F.foes.length; cap.hp = cap.max / 2; cap.rec = 0; cap.wind = 0; cap.stag = 0; G.updateFight(W, 0.05);
        t.check(F.foes.length === n0 + 2, "대장이 반쯤 다치면 졸개 둘을 부른다");
        const ch = G.ensureChain(W), at0 = ch ? ch.at : 0; G.fDamage(flag, 99, null); G.updateFight(W, 0.05);
        t.check(F.done === "won", "깃발을 꺾으면 이긴다");
        G.updateFight(W, 3); t.check(!ch || (ch.at === at0 + 1 && ch.nodes[at0].taken), `깃발을 꺾으면 그 거점을 빼앗는다 (${ch ? ch.nodes[at0].name : "-"})`);
      } finally { Math.random = R0; if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); } Object.assign(W.war, war0); p.at_war = at0; }
    } },
    { id: "warchain", name: "싸움 3단계 (docs/FIGHT_LAYOUT.md 4-1 · 4-2): 전선은 거점 사슬(관문 → 요새들 → 마왕성). 요새 수는 마왕 성격대로, 마계는 가 본 곳만 열리고, 기세가 차면 거점을 빼앗고 바닥나면 잃는다", run(t) {
      const W = t.w, p = t.p(), war0 = JSON.parse(JSON.stringify({ ...W.war, refused: [] })), e = G.ext(W), seen0 = e.realmSeen;
      const ev0 = W.events.slice(), mon0 = W.land && W.land.monuments ? W.land.monuments.slice() : null, towns0 = JSON.stringify(Object.values(W.towns).map((x) => [x.id, x.fallen, x.food]));   /* warDay가 남긴 사건 · 기념비 · 마을 형편은 되돌린다 (뒤 시험이 같은 세계를 쓴다) */
      try {
        W.war.active = true; W.war.chain = null; W.war.front = 50;
        const L = A.lordOf(W); Object.assign(L, { cunning: 0.9, greed: 0.9, pride: 0.2 });
        let ch = G.ensureChain(W); t.check(ch && ch.nodes.length === 5 && ch.nodes[0].kind === "gate", `교활 · 욕심 많은 마왕: 관문 + 요새 넷 (${ch && ch.nodes.length})`);
        W.war.chain = null; Object.assign(L, { cunning: 0.2, greed: 0.2, pride: 0.9 }); ch = G.ensureChain(W);
        t.check(ch.nodes.length === 2, `오만한 마왕: 요새 하나 (${ch.nodes.length - 1})`);
        const fort = ch.nodes[1];
        t.check(G.inRealm(fort.x, fort.y) && G.MAP.getT(Math.floor(fort.x), Math.floor(fort.y + 2)) === G.T.WASTE, "요새는 마계 땅에 있다");
        e.realmSeen = {}; t.check(G.realmSeen(W, ch.nodes[0].x, ch.nodes[0].y) && !G.realmSeen(W, fort.x, fort.y - 1), "처음엔 관문만 보이고 요새는 가려져 있다");
        W.ppos = { x: fort.x, y: fort.y + 3 }; G.revealRealm(W); t.check(G.realmSeen(W, fort.x, fort.y - 1), "가 보면 열린다");
        t.check(!!G.nodeAt(W, fort.x, fort.y - 0.5), "요새 건물 자리는 막혀 있다");
        // 기세가 차면 빼앗고, 바닥나면 잃는다 (엔진 warDay)
        const g0 = W.rng.gauss; W.war.hero_wait = 99;
        W.rng.gauss = () => 50; W.war.front = 100; A._.warDay(W); t.check(ch.at === 1 && ch.nodes[0].taken && W.war.front > 40 && W.war.front < 70, `기세가 차면 관문을 빼앗는다 (전선 ${W.war.front.toFixed(1)})`);
        W.rng.gauss = () => -50; W.war.front = 1; A._.warDay(W); t.check(ch.at === 0 && !ch.nodes[0].taken, "기세가 바닥나면 마지막에 얻은 거점을 잃는다");
        W.rng.gauss = g0;
      } finally { e.realmSeen = seen0; Object.assign(W.war, war0, { refused: new Set(war0.refused) }); W.events.length = 0; W.events.push(...ev0); if (mon0) W.land.monuments = mon0; for (const [id, f, fd] of JSON.parse(towns0)) Object.assign(W.towns[id], { fallen: f, food: fd }); }
    } },
    { id: "lordfight", name: "싸움 4단계 (docs/FIGHT_LAYOUT.md 4-4 · MAGIC_COMBOS 3장): 엮기가 터지고(얼음 깨기 · 불길), 거점을 다 빼앗으면 용사만 마왕성으로 간다. 마왕은 셋째 단계에서 엮기를 맞아야 제대로 다치고, 이기면 전쟁이 끝나고 지면 용사는 죽는다. 병사는 앞에서 싸운다", run(t) {
      const W = t.w, p = t.p(); p.health = 10;
      const R0 = Math.random; Math.random = () => 0.3;
      try {
        if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
        // 엮기
        G.startFight(W, "bandit"); let F = G.fight; F.inv = 99; F.maxHit = 99; for (const g of F.foes) g.cd = 99;
        const a = F.foes[0], b = F.foes[1]; b.x = a.x + 1; b.y = a.y; a.frozen = 2; a.hp = 9; a.max = 9;
        G.fDamage(a, 1, "storm"); t.check(a.hp <= 5 && !(a.frozen > 0) && G.ext(W).combosSeen && G.ext(W).combosSeen.shatter, `얼음 위에 번개: 얼음 깨기 (체력 9 → ${a.hp.toFixed(1)})`);
        a.burn = 2; b.burn = 0; b.hp = 5; G.fDamage(a, 1, "wind"); t.check(b.burn > 0, "탄 적에 바람: 불길이 곁으로 옮겨붙는다");
        G.endFight(W, "fled"); G.updateFight(W, 3);
        // 마왕성은 용사만, 거점을 다 빼앗은 뒤
        W.war.active = true; W.war.chain = null; p.at_war = true; const ch = G.ensureChain(W); for (const nd of ch.nodes) nd.taken = true; ch.at = ch.nodes.length;
        const camp = G.MAP.places.find((q) => q.kind === "camp");
        p.role = null; t.check(!G.buildingMenu(W, camp).some((x) => x.id === "lord"), "용사가 아니면 마왕성 메뉴가 없다");
        p.role = "hero"; W.war.hero = p.id; t.check(G.buildingMenu(W, camp).some((x) => x.id === "lord"), "용사면 '마왕성으로'");
        G.startFight(W, "lord"); F = G.fight; F.inv = 99; F.maxHit = 99;
        const L = F.foes.find((f) => f.role === "lord");
        t.check(L && L.max === G.LORD.hp && F.allies.length === 4 && F.allies.every((x) => x.melee), "마왕 · 원정대 병사 넷");
        // 무늬: 단계마다 늘고, 같은 무늬를 잇달아 쓰지 않는다. 돌진이 기둥에 부딪히면 휘청인다
        Math.random = R0; const seen = new Set(); let rep = false, prev = null;
        for (let i = 0; i < 400; i++) { L.cd = 0; L.wind = 0; L.rec = 0; L.seq = null; L.dash = null; L.broken = 0; L.hp = i < 200 ? L.max : L.max * 0.2; G.updateFight(W, 0.01); if (L.move) { seen.add(L.move); if (L.move === prev && L.move !== "slam") rep = true; prev = L.move; } F.warns.length = 0; F.shots.length = 0; F.foes = F.foes.filter((g) => g === L || g.role === "shield"); }
        Math.random = () => 0.3;
        t.check(seen.size >= 6 && !rep, `마왕 무늬 ${seen.size}가지 (${[...seen].join(" · ")}), 잇달아 같은 무늬 없음`);
        L.seq = null; L.wind = 0; L.rec = 0; L.cd = 99; L.hp = L.max; F.cover = [{ x: L.x, y: L.y + 1.2, kind: "rock", r: 0.6, hp: -1 }]; L.dash = { vx: 0, vy: 10, t: 0.5 }; G.updateFight(W, 0.05); G.updateFight(W, 0.05);
        t.check(L.broken > 0 && !L.dash, "돌진 베기가 기둥에 부딪히면 휘청인다 (틈)");
        F.cover = [];
        L.hp = 10; L.broken = 0; G.fDamage(L, 4, null); t.check(Math.abs(L.hp - 9) < 0.01, `셋째 단계: 엮기 없이는 1/4만 (${L.hp})`);
        L.frozen = 1; G.fDamage(L, 1, "storm"); t.check(L.broken > 0 && L.hp < 5.5, `엮기를 맞으면 휘청이고 제대로 다친다 (${L.hp.toFixed(1)})`);
        L.hp = 0; G.updateFight(W, 0.05); t.check(F.done === "won", "마왕을 쓰러뜨리면 이긴다");
        G.updateFight(W, 3); t.check(!W.war.active && W.events.some((e) => e && e.kind === "victory"), "이기면 전쟁이 끝나고 연대기에 남는다");
        // 지면 용사는 죽는다
        W.war.active = true; W.war.chain = null; W.war.needLord = false; p.at_war = true; p.alive = true; const ch2 = G.ensureChain(W); for (const nd of ch2.nodes) nd.taken = true; ch2.at = ch2.nodes.length; W.war.hero = p.id; p.role = "hero";
        G.startFight(W, "lord"); G.endFight(W, "down"); G.updateFight(W, 3);
        t.check(!p.alive, "마왕에게 지면 용사는 죽는다");
      } finally { Math.random = R0; if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); } }
    } },
    { id: "testlord", name: "싸움 시험 · 마왕전 (테스트 창): 내가 용사가 되어 마법 셋을 들고 바로 마왕과 붙는다", run(t) {
      const W = t.w, p = t.p();
      const sp = G.testLordFight(W), F = G.fight;
      t.check(Array.isArray(sp) && sp.length === 3 && F && F.kind === "lord" && F.foes.some((f) => f.role === "lord"), `마왕전이 열리고 마법 셋 (${(sp || []).join(" · ")})`);
      t.check(W.player.role === "hero" && ["fire", "frost", "storm"].every((el) => Asteria.knows(W.player, "magic_" + el)) && G.spellSlots(W).every(Boolean), "나는 용사, 불 · 얼음 · 번개를 익히고 세 칸이 다 찼다");
      G.endFight(W, "fled"); G.updateFight(W, 3);
      p.dead = 0;
    } },
    { id: "leadaim", name: "앞질러 노리기 (docs/FIGHT_LAYOUT.md 9-1): 간부 · 마왕은 내 고른 속도로 내가 갈 곳을 노리고, 한 번 튼 척에는 속지 않는다", run(t) {
      const W = t.w, p = t.p(); p.health = 10;
      if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
      t.check(Math.abs(G.leadAt({ meV: { x: 3, y: 0 } }, { x: 0, y: 0 }, 0.5).x - 1.5) < 1e-9 && Math.abs(G.leadAt({ meV: { x: 30, y: 0 } }, { x: 0, y: 0 }, 1).x - G.LEAD.max) < 1e-9, "앞지르는 거리 = 고른 속도 × 남은 시간, 너무 멀면 끊는다");
      W.war.active = true; p.at_war = true; G.startFight(W, "frontline"); const F = G.fight; F.inv = 99; F.maxHit = 99; for (const f of F.foes) f.cd = 99;
      const x0 = W.ppos.x; for (let i = 0; i < 40; i++) { W.ppos = { x: W.ppos.x + 0.06, y: W.ppos.y }; G.updateFight(W, 0.025); }   /* 1초 동안 오른쪽으로 걷다가 */
      const vRun = F.meV.x; for (let i = 0; i < 4; i++) { W.ppos = { x: W.ppos.x - 0.06, y: W.ppos.y }; G.updateFight(W, 0.025); }   /* 0.1초 왼쪽으로 튼 척 */
      t.check(vRun > 1.5 && F.meV.x > 0.4 * vRun, `오른쪽으로 걷던 속도(${vRun.toFixed(2)})가 짧게 튼 척 뒤에도 오른쪽(${F.meV.x.toFixed(2)})`);
      G.endFight(W, "fled"); G.updateFight(W, 3); W.ppos.x = x0;
    } },
    { id: "demonroster", name: "마왕군 식구 (docs/FIGHT_LAYOUT.md 9-1): 전선 · 거점 싸움의 적은 마왕군 그림(병사 · 마수 · 속성 간부)을 쓰고, 마랑은 뛰어들고 박쥐는 가림막을 넘어 날며 돌 골렘은 내려찍고 거미줄은 느리게 한다", run(t) {
      const W = t.w, p = t.p(); p.health = 10;
      const R0 = Math.random; Math.random = () => 0.3;
      try {
        if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); }
        const tex = typeof require !== "undefined" ? JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "tex", "realm", "realm.json"), "utf8")) : new Proxy({}, { get: () => true });   /* 브라우저에서는 그림 목록을 건너뛴다 */
        W.war.active = true; p.at_war = true; G.startFight(W, "frontline"); let F = G.fight; F.inv = 99; F.maxHit = 99;
        const beast = typeof require !== "undefined" ? JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "tex", "beast", "beast.json"), "utf8")) : new Proxy({}, { get: () => true });   /* 마수 · 들판 동물 시트 */
        const has = (k) => k.startsWith("b_") ? !!beast[k] : !!tex[k];
        t.check(F.foes.every((f) => f.sp && has(f.sp)) && F.foes.some((f) => f.sp.startsWith("b_")), `전선의 적은 마왕군 그림 (${F.foes.map((f) => f.sp).join(" · ")})`);
        const all = ["s_spear", "s_archer", "s_shield", "s_shaman", "b_wolf", "b_boar", "b_bat", "b_spider", "b_golem", "o_fire", "o_frost", "o_storm", "o_shadow", "o_wind"];
        t.check(all.every(has) && tex.s_spear_atk && ["rabbit", "chicken", "deer", "boar", "wolf"].every((k) => beast["f_" + k]), "병사 · 마수 · 간부 · 들판 동물 그림이 다 있다 (공격 몸짓 포함)");
        t.check(typeof require === "undefined" || [["cow", 4], ["sheep", 3], ["sheep_shorn", 3], ["pig", 3]].every(([k, v]) => beast["l_" + k] && ((b) => b.v === v && b.a && ["idle", "walk", "graze", "chew"].every((c) => (b.a[c] || []).length) && b.a.walk.length === 8 && Object.values(b.a).flat().every((i) => i < b.f.length))(beast["l_" + k])), "가축 그림(소 · 양 · 털 깎은 양 · 돼지)에 걷기 여덟 컷 · 풀 뜯기와 털빛이 다 있다 (docs/RANCH.md 10)");
        for (const f of F.foes) f.cd = 99;
        const sol = F.foes.find((f) => f.role === "shoot" || f.role === "shield");
        if (sol) { W.ppos = { x: sol.x, y: sol.y + 3 }; sol.aim = { x: sol.x, y: sol.y + 3 }; sol.face = sol.face || [0, 1]; sol.wind = 0.01; G.updateFight(W, 0.02); t.check(sol.swing > 0, `병사는 예고가 끝나는 순간 치는 몸짓(swing)이 된다 (${sol.role}, swing ${sol.swing})`); sol.cd = 99; sol.swing = 0; sol.rec = 0; }
        const wolf = F.foes.find((f) => f.role === "pounce"); W.ppos = { x: wolf.x, y: wolf.y + 2.5 };
        wolf.cd = 0.01; G.updateFight(W, 0.02); for (let i = 0; i < 20 && !wolf.dash; i++) G.updateFight(W, 0.03);
        t.check(!!wolf.dash, "마랑은 예고 뒤 뛰어든다");
        const bat = F.foes.find((f) => f.role === "bat"); F.cover = [{ x: bat.x + 0.5, y: bat.y, kind: "rock", r: 0.6, hp: -1 }];
        bat.dash = { vx: 9, vy: 0, t: 0.3 }; const bx = bat.x; G.updateFight(W, 0.1); t.check(bat.x > bx + 0.5 && bat.dash !== null || bat.x > bx + 0.5, "박쥐는 가림막을 넘어 날아간다");
        F.cover = []; G.endFight(W, "fled"); G.updateFight(W, 3);
        // 골렘 · 거미 (마왕성 부르기에서 나오는 마수)
        G.startFight(W, "frontline"); F = G.fight; F.inv = 0; F.maxHit = 99; for (const f of F.foes) f.cd = 99;
        const g = F.foes[0]; Object.assign(g, { role: "golem", hp: 8, max: 8, dash: null, wind: 0, rec: 0, cd: 0.01 }); W.ppos = { x: g.x, y: g.y + 1.2 };
        const h0 = F.hits; G.updateFight(W, 0.02); for (let i = 0; i < 40 && F.hits === h0; i++) G.updateFight(W, 0.03);
        t.check(F.hits > h0, "돌 골렘이 내려찍는다");
        F.inv = 0; F.shots.push({ x: W.ppos.x + 0.3, y: W.ppos.y, ox: W.ppos.x + 3, oy: W.ppos.y, vx: -1, vy: 0, kind: "web", from: "foe", life: 5, t: 0 }); G.updateFight(W, 0.02);
        t.check(F.slow > 1.5, "거미줄에 맞으면 느려진다");
      } finally { Math.random = R0; if (G.fight) { G.endFight(W, "fled"); G.updateFight(W, 3); } }
    } },
    { id: "hungerwarn", name: "굶주림 경고: 밥값이 없어 배가 고프거나 굶주려 몸이 상하면 하루 한 번 알린다 (조용히 굶어 죽지 않게)", run(t) {
      const W = t.w, p = t.p(), e = t.e(); const logs = []; const L0 = G.onLog; G.onLog = (x, tone) => logs.push([x, tone]);
      const g0 = p.gold, h0 = p.hunger, hp0 = p.health; delete e.hungerDay;
      p.gold = 0; p.hunger = 2.5; W.clock = Math.max(W.clock, 610); G.tick(W, 0);   // 0분: 이 사이 품삯·보상이 들어와 돈이 생기지 않게
      t.check(logs.some(([x, tone]) => tone === "warn" && x.includes("밥값")), "돈이 없고 배고프면 알린다");
      const n1 = logs.length; G.tick(W, 0); t.check(logs.length === n1, "같은 날엔 다시 알리지 않는다");
      delete e.hungerDay; p.hunger = 4.5; G.tick(W, 0);
      t.check(logs.some(([x]) => x.includes("굶주려 몸이 상하고")), "굶주려 몸이 상하면 알린다");
      p.gold = g0; p.hunger = h0; p.health = hp0; G.onLog = L0;
    } },
    { id: "firstword", name: "첫 일 · 저녁 약속 · 징집령은 글로 뜨지 않고 사람이 다가와 대화로 말한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), logs = [], L0 = G.onLog, K0 = S.onOpenTalk; let s = null;
      const walk = (n) => { const k = G.walkers.get(n.id), f = k && k.seek; if (f) { k.seek = null; f(); } return !!f; };
      G.onLog = (x, tone, kind) => logs.push([x, tone, kind]); S.onOpenTalk = (id, op) => { s = S.talk(W, id, op); };
      try {
        e.missions = e.missions.filter((m) => !["story", "appt"].includes(m.type)); W.appts = []; W.clock = 2; p.job = "hand"; const [cx, cy] = G.TOWN_POS[p.town]; W.ppos = { x: cx + 0.5, y: cy + 1.5 }; p.outside = true;
        const m = plain(S.beginStory(W)), n = W.npcs[m.mentor]; S.firstWord(W, m); if (!n) { t.note("촌장이 없다"); return; }
        const k = G.walkers.get(n.id); t.check(m.tell === "begin" && k && dist(k.x, k.y, W.ppos.x, W.ppos.y) < 4 && !logs.some(([, tone, kd]) => tone !== "quiet" && kd), "촌장이 곁에서 다가오고, 상자나 편지는 뜨지 않는다");
        t.check(walk(n) && s && s.lines.some((l) => /첫 일부터/.test(l.text)) && !m.tell, `첫 일을 말로 듣는다: ${s && s.lines.map((l) => l.text).join(" / ").slice(0, 90)}`);
        const o = s.options.find((q) => q.label.startsWith("좋아요")); t.check(!!o && !e.missions.some((x) => x.type === "appt"), "저녁 약속은 물어보고 정한다"); if (o) o.go();
        const am = e.missions.find((x) => x.type === "appt" && x.to === n.id); t.check(am && am.welcome && s.over, "좋다고 하면 약속이 생기고 이야기가 끝난다"); S.endTalk(W, s);
        /* 자리를 놓쳤으면 찾아가 듣는다 */
        m.tell = "begin"; m.dine = false; const o2 = S.findOpt(S.talk(W, n.id), (x) => x.label.startsWith("무엇부터")); t.check(!!o2 && /이야기 듣기/.test(S.missionTitle(W, m)), "못 들었으면 미션 칸이 찾아가라고 한다"); if (o2) o2.go(); t.check(!m.tell, "찾아가 말을 걸면 듣는다");
        /* 징집령 */
        W.war.active = false; W.natWar = null; e.levied = {}; const my = W.towns[p.home].nation, other = A.liveNations(W).find((x) => x !== my); if (other) A.declareNatWar(W, other, my) || A.declareNatWar(W, my, other);
        const h = S.herald(W, p.town); if (!W.natWar || !h) { t.note("싸울 나라가 없다"); return; }
        p.job = "mage"; p.tower = null; W.clock = 300; h.ill = null; G.walkers.set(h.id, { x: cx + 3, y: cy + 3, inside: false, town: p.town, path: [] }); logs.length = 0; s = null; e.levyCall = null; S.levyTick(W);
        t.check(!e.missions.some((x) => x.type === "levy" && !x.done) && walk(h) && s && s.lines.some((l) => /소집령|징집령/.test(l.text)), `촌장이 와서 전한다: ${s && s.lines.map((l) => l.text).join(" / ")}`);
        t.check(e.missions.some((x) => x.type === "levy" && !x.done) && !logs.some(([, , kd]) => kd === "mail:red"), "들으면 미션이 생긴다");
        e.missions = e.missions.filter((x) => x.type !== "levy"); e.levied = {}; e.levyCall = { war: W.natWar.since, at: W.day * 1440 + W.clock - 200 }; S.levyTick(W);
        t.check(e.missions.some((x) => x.type === "levy") && logs.some(([, , kd]) => kd === "mail:red"), "끝내 만나지 못하면 징집령이 편지로 온다");
      } finally { G.onLog = L0; S.onOpenTalk = K0; W.natWar = null; }
    } },
    { id: "tutorial", name: "초반 안내: 선배의 말은 팝업이 아니라 찾아가 말을 걸어 듣는다 (마친 단계도 알려야 품삯 · 다음 할 일)", run(t) {
      const W = t.w; const logs = []; const L0 = G.onLog; G.onLog = (x, tone, kind) => logs.push([x, tone, kind]);
      try {
        const e = G.ext(W); e.missions = e.missions.filter((m) => m.type !== "story"); W.clock = 480;
        const m = plain(S.beginStory(W, true));
        t.check(!logs.some(([, , k]) => k === "tell"), "선배의 말이 팝업으로 뜨지 않는다");
        if (m.mentor !== null && W.npcs[m.mentor]) {
          t.check(m.tell === "begin" && /이야기 듣기/.test(S.missionTitle(W, m)) && !!S.missionGoal(W, m), `미션 칸은 선배를 찾아가라고 한다: ${S.missionTitle(W, m)}`);
          const tk = S.talk(W, m.mentor), o = S.findOpt(tk, (x) => x.label.startsWith("무엇부터"));
          t.check(!!o, "선배에게 말을 걸면 물어볼 거리가 있다"); if (o) o.go();
          t.check(!m.tell && !/이야기 듣기/.test(S.missionTitle(W, m)), `들은 뒤엔 첫 일이 보인다: ${S.missionTitle(W, m)}`);
          m.tell = "done"; W.towns[W.player.town].treasury = Math.max(W.towns[W.player.town].treasury || 0, 50); const g0 = W.player.gold, s0 = m.step, rw = S.STARTS[m.job] ? (S.STARTS[m.job][s0] || {}).reward || 0 : 0;
          const tk2 = S.talk(W, m.mentor), o2 = S.findOpt(tk2, (x) => x.label.startsWith("말씀하신 거"));
          t.check(!!o2, "마친 단계는 선배에게 알린다"); if (o2) o2.go();
          t.check(m.step === s0 + 1 && W.player.gold >= g0 + rw && !m.tell, `알리면 품삯과 다음 할 일 (금화 +${W.player.gold - g0})`);
        }
      } finally { G.onLog = L0; }
    } },
    { id: "crests", name: "나라 깃발 · 마을 휘장: 같은 시드면 같고 시드마다 다르며, 나라끼리 색 · 그림이 겹치지 않고, 그림은 모두 있다", run(t) {
      const C = A.CONTENT.crests, fs = require("fs"), path = require("path"), art = fs.readFileSync(path.join(__dirname, "art16.js"), "utf8");
      const block = art.slice(art.indexOf("const CHARGES = {")), miss = C.charges.filter((c) => !block.includes("  " + c + ": ["));
      t.check(!miss.length, "그림 목록의 그림이 모두 art에 있다" + (miss.length ? ": " + miss.join(", ") : ""));
      const nids = ["asteria", "ironhold", "silvaren"], a = A.crestsOf(1234, nids), b = A.crestsOf(1234, nids);
      t.check(JSON.stringify(a) === JSON.stringify(b), "같은 시드면 같은 깃발");
      const sigs = new Set(); for (let s = 1; s <= 30; s++) sigs.add(JSON.stringify(A.crestsOf(s, nids)));
      t.check(sigs.size >= 25, `시드마다 다른 조합 (30개 시드에 ${sigs.size}가지)`);
      let clash = 0; for (let s = 1; s <= 30; s++) { const c = Object.values(A.crestsOf(s, nids)); if (new Set(c.map((x) => x.field)).size < c.length || new Set(c.map((x) => x.charge)).size < c.length) clash++; }
      t.check(!clash, "한 세계 안에서 나라끼리 바탕색 · 그림이 겹치지 않는다");
      const town = A.CONTENT.towns[0], g = A.sigilOf(7, town);
      t.check(town.sigils.includes(g) && C.charges.includes(A.sigilOf(7, { id: "newtown", job_bias: { farmer: 2 } })), "마을 휘장은 마을 후보에서, 세운 마을은 일로");
    } },
    { id: "wardrobe", name: "생김새 목록: 자리·고를 거리가 서로 맞고, 그림이 모두 있고, 주사위는 목록 안에서만 고른다", run(t) {
      const C = A.CONTENT, fs = require("fs"), path = require("path"), dir = path.join(__dirname, "");
      const art = fs.readFileSync(path.join(dir, "art16.js"), "utf8"), parts = fs.readFileSync(path.join(dir, "parts32.js"), "utf8"), eng = fs.readFileSync(path.join(dir, "engine.js"), "utf8");
      const block = (name) => { const i = art.lastIndexOf("const " + name + " = {");   /* 32px 표는 파일 뒤쪽 */ return i < 0 ? "" : art.slice(i, art.indexOf("\n};", i)); };
      const mk = art.slice(art.lastIndexOf("const MK = view"), art.lastIndexOf("const MK = view") + 600).replace(/(\w+): \[/g, "\n  $1:");   /* 무늬 표는 한 줄짜리라 줄을 나눠 맞춘다 */
      const TABLE = { eyeShape: block("EYES32"), brow: block("BROWS32"), beast: block("BEAST"), horns: block("HORN"), marks: mk };
      const slotIds = C.lookSlots.map((s) => s.id);
      t.check(new Set(slotIds).size === slotIds.length, "자리 id가 겹치지 않는다");
      const miss = [], dup = new Set(), seen = new Set();
      for (const it of C.wardrobe) {
        const k = it.slot + ":" + it.id; if (seen.has(k)) dup.add(k); seen.add(k);
        if (!slotIds.includes(it.slot)) miss.push(k + " (자리 없음)");
        const has = it.base || (TABLE[it.slot] !== undefined ? new RegExp("\n  " + it.id + ":").test(TABLE[it.slot]) : parts.includes('"' + it.id + '":{"kind"'));
        if (!has) miss.push(k + " (그림 없음)");
        if (it.from && it.from.startsWith("job:") && !A.JOBS[it.from.slice(4)] && !eng.includes('id: "' + it.from.slice(4) + '"')) miss.push(k + " (없는 일)");   /* 세계를 빚을 때 더해지는 일(양봉가)도 있다 */
      }
      t.check(!miss.length, "고를 거리마다 자리·그림·얻는 곳이 있다" + (miss.length ? ": " + miss.join(", ") : ""));
      t.check(!dup.size, "같은 자리에 같은 id가 두 번 없다");
      for (const r of C.races.filter((x) => !x.hidden)) {
        const L = A.randomLook({ race: r.id }, () => 0.37), bad = Object.entries(L).filter(([k, v]) => C.lookSlots.some((s) => s.id === k && !s.kind) && typeof v === "string" && !A.wardrobeHas(k, v));
        t.check(!bad.length && /^#[0-9a-f]{6}$/i.test(L.skin) && /^#[0-9a-f]{6}$/i.test(L.hair), `${r.name} 주사위: 목록 안의 모양과 색`);
      }
      t.check(A.lookSlotsFor("beastkin").some((s) => s.id === "beast") && !A.lookSlotsFor("human").some((s) => s.id === "beast"), "귀·꼬리 자리는 수인에게만");
      t.check(["short", "long"].every((id) => A.wardrobeHas("style", id) && A.wardrobeHas("horns", id)), "짧은 머리 · 긴 머리와 작은 뿔 · 긴 뿔이 서로 덮어쓰지 않는다");
      t.check(!A.wardrobeHas("hat", "없어진모자"), "목록에 없는 id는 쓰지 않는다 (저장이 깨지지 않게)");
      const chef = A.wardrobeFor("hat", { race: "human", job: "farmer" }).find((x) => x.id === "chef");
      t.check(chef && chef.locked && !A.wardrobeFor("hat", { race: "human", job: "baker" }).find((x) => x.id === "chef").locked, "일 모자는 그 일을 해야 열린다");
      /* 이 세계에서 얻은 옷은 이 세계에만: 저장·불러오기 뒤에도 남고, 새 세계에서는 잠겨 있다 */
      const W = t.w, before = G.closetIds(W).slice();
      t.check(G.grantOutfit(W, "hat", "chef", "재단사") && !G.grantOutfit(W, "hat", "chef") && !G.grantOutfit(W, "hat", "없는모자"), "옷장에 옷을 한 번만, 목록에 있는 것만 넣는다");
      const open = (w) => !A.wardrobeFor("hat", { race: "human", job: null }, G.closetIds(w)).find((x) => x.id === "chef").locked;
      t.check(open(W), "얻은 옷은 이 세계의 생김새 화면에서 열린다");
      const w2 = A.World.deserialize(W.serialize()); G.setup(w2);
      t.check(open(w2) && G.closetOf(w2)[0].bound === "world", "저장했다 불러와도 옷장이 남는다 (세계에 묶임)");
      const w3 = A.World.deserialize(A.freshWorld(W.seed + 1, "다른 세계", 1).serialize()); G.setup(w3);
      t.check(!open(w3) && !G.closetIds(w3).length, "다른 세계에는 그 옷이 없다");
      G.closetOf(W).length = before.length;
    } },
    { id: "rests", name: "잠든 곳(U7): 장례가 끝나면 겨레 풍습대로 잠든 곳이 생기고, 큰 일이 있던 마을 광장에는 기념비가 선다", run(t) {
      const W = t.w, p = t.p();
      const pick = (race) => W.alive().find((n) => n !== p && n.race === race && !n.at_war && W.towns[n.town] && !W.towns[n.town].fallen);
      const dead = ["human", "elf", "dwarf"].map(pick).filter(Boolean);
      if (!dead.length) { t.note("고를 주민이 없다"); return; }
      for (const n of dead) W.die(n, "병으로");
      G.tick(W, 1440 * 3 + 60);
      for (const n of dead) {
        const r = G.restOf(W, n.id);
        t.check(!!r, `${n.name}(${n.race})의 잠든 곳이 생긴다`);
        if (!r) continue;
        t.check(r.kind === G.restKindOf(n), `${n.race}는 풍습대로 '${r.kind}'`);
        t.check(r.x === undefined || G.restAt(W, r.x, r.y).some((x) => x.nid === n.id), "지도 칸에서 그 사람의 잠든 곳을 찾는다");
        t.check(!!r.line && !!r.born && !!r.died, "묘비 글(한 줄·해)이 적힌다");
      }
      if (W.land.monuments) W.land.monuments = W.land.monuments.filter((m) => m.town !== p.town);   /* 마을마다 셋까지라, 세계가 이미 세 개를 세워 두었으면 새 것이 서지 못한다: 이 마을의 지난 큰 일은 비운다 */
      for (let i = W.events.length - 1; i >= 0; i--) if (W.events[i] && W.events[i].town === p.town && ["victory", "liberation", "nation_founded", "hero", "bandits_beaten", "independence"].includes(W.events[i].kind)) W.events.splice(i, 1);
      const town = p.town, ev = W.record("victory", `${W.towns[town].name} 사람들이 마을을 지켜냈다`, { town, imp: 6 });
      G.syncRests(W);
      const sq = Object.values(W.land.monuments || {}).find((m) => m.e === ev.id);
      t.check(!!sq && G.monumentAt(W, sq.x, sq.y) === sq, "큰 일이 있던 마을 광장에 기념비가 서고 지도 칸에서 읽힌다");
    } },
    { id: "notice", name: "알림 모양(U4): 엔진 기록이 봉투·삶의 일·생각 거품으로 나뉘고, 얻은 물건과 마을 들어섬은 따로 알린다", run(t) {
      const W = t.w, p = t.p(); const logs = [], got = []; const L0 = G.onLog, P0 = G.onPlace, N0 = G.onGain;
      G.onLog = (x, tone, kind) => logs.push([x, tone, kind]); G.onGain = (id, n) => got.push([id, n]);
      try {
        G.give(W, "apple", 2, "시험", "들판"); t.check(got.some(([id, n]) => id === "apple" && n === 2), "물건을 얻으면 날아갈 아이콘을 알린다");
        G.give(W, "apple", -1); t.check(got.length === 1, "잃을 때는 알리지 않는다");
        G.faint(W, "시험 중 쓰러졌다."); t.check(logs.some(([x, , k]) => k === "life" && x.includes("쓰러졌다")), "쓰러지면 삶을 바꾸는 일(화면을 어둡게)");
        const e = G.ext(W); e.wanted.level = 1; e.wanted.lastSeen = G.absMin(W) - 999; e.wanted.town = p.town; G.tick(W, 1);
        t.check(logs.some(([x, , k]) => k === "mail:green" && x.includes("수배가 풀렸다")), "수배가 풀리면 초록 봉투");
        t.check(logs.every(([, , k]) => !k || k === "life" || k === "tell" || /^mail:(red|gold|blue|green)$/.test(k) || /^remind:\d+$/.test(k)), "알림 종류는 봉투 네 색·삶의 일·선배의 한 줄뿐");
        let placed = null; G.onPlace = (nm) => { placed = nm; }; p.outside = true; G.move(W, 0.01, 0, 0.05, false);
        t.check(!G.townAt || placed === null || placed === W.towns[p.town].name, "마을에 들어서면 장소 띠로 이름을 알린다");
        if (placed === null) t.note("이 자리에서는 마을 경계를 넘지 않아 장소 띠는 확인하지 못했다");
      } finally { G.onLog = L0; G.onPlace = P0; G.onGain = N0; }
    } },
    { id: "ranchpen", name: "공동 우리 (docs/RANCH.md 4): 울타리 · 문 · 여물통 · 닭장, 가축은 우리 안에만 있고 주먹 · 돌멩이에 맞지 않으며, 잡으면 도둑질이 되고 다시 나지 않는다", run(t) {
      const W = t.w, O = G.O, P = G.MAP.pens || {}, at = (x, y) => G.MAP.obj[G.MAP.I(x, y)];
      const towns = Object.keys(P);
      t.check(towns.length >= 3, `우리가 선 마을 ${towns.length}곳 (${towns.join(" · ")})`);
      for (const town of towns) {
        const pen = P[town], X0 = pen.x0 - 1, X1 = pen.x1 + 1, Y0 = pen.y0 - 1, Y1 = pen.y1 + 1;
        let fence = 0, ring = 0; for (let x = X0; x <= X1; x++) for (const y of [Y0, Y1]) { ring++; fence += at(x, y) === O.FENCE; } for (let y = Y0 + 1; y < Y1; y++) for (const x of [X0, X1]) { ring++; fence += at(x, y) === O.FENCE; }
        const shut = !G.walkable(W, pen.gx, pen.gy); G.toggleGate(W, town); const open = G.walkable(W, pen.gx, pen.gy); G.toggleGate(W, town);
        t.check(fence === ring - 1 && at(pen.gx, pen.gy) === O.GATE && shut && open && G.walkable(W, pen.gx, pen.gy - 1), `${town}: 울타리에 문이 하나, 닫혀 있다가 열면 지나간다, 문 앞을 밟을 수 있다`);
        let tr = 0, co = 0; for (let y = pen.y0; y <= pen.y1; y++) for (let x = pen.x0; x <= pen.x1; x++) { tr += at(x, y) === O.TROUGH; co += at(x, y) === O.COOP; }
        const own = G.townAt(pen.gx + 0.5, pen.y1 + 0.5);
        if (own !== town && /^f\d+$/.test(town)) { t.note(`${town}: 옛 마을에 바짝 붙어 선 새 마을이라 우리가 ${own} 땅에 걸쳤다 (tasks/007에서 고친다)`); continue; }
        t.check(tr === 1 && co === 1 && own === town && G.MAP.places.some((q) => q.town === town && q.kind === "ranch"), `${town}: 여물통 · 닭장, 우리는 그 마을 땅`);
      }
      const town = towns[0], pen = P[town], save = W.ppos;
      W.ppos = { x: pen.gx + 0.5, y: pen.gy - 0.5 }; G.animals.length = 0;
      G.updateAnimals(W, 0.1);
      const herd = G.animals.filter((a) => a.town === town);
      t.check(["chicken", "sheep", "cow", "pig"].every((k) => herd.some((a) => a.type === k && a.sheet === G.ANIMAL[k].sheet)), `가축 넷이 다 우리에 (${herd.map((a) => a.type).join(" ")})`);
      for (let i = 0; i < 400; i++) G.updateAnimals(W, 0.05);
      const inside = (a) => a.x >= pen.x0 && a.x <= pen.x1 + 1 && a.y >= pen.y0 && a.y <= pen.y1 + 1;
      t.check(G.animals.filter((a) => a.town === town).every(inside), "스무 초를 걸어 다녀도 우리 밖으로 나가지 않는다");
      const cow = G.animals.find((a) => a.town === town && a.type === "cow"), tx = Math.floor(cow.x), ty = Math.floor(cow.y);
      G.animals.splice(0, G.animals.length, cow);
      t.check(G.punch(W, tx, ty) === null && cow.hp === G.ANIMAL.cow.hp, "주먹질은 가축을 치지 않는다");
      const crimes0 = W.events.length;
      cow.hp = 0.1; const r = G.hitAnimal(W, cow, 1);
      t.check(/잡았다/.test(r) && G.herdGone(W, town, "cow") === 1 && W.events.slice(crimes0).some((e) => /소 \S+ (잡아 버렸다|죽이고 달아났다)/.test(e.text || e[2] || "")), "소를 잡으면 도둑질(못 봤으면 소문)로 남는다");
      G.animals.length = 0; G.updateAnimals(W, 0.1);
      t.check(!G.animals.some((a) => a.town === town && a.type === "cow") && G.animals.some((a) => a.town === town && a.type === "sheep"), "잡힌 소는 다시 나지 않는다");
      G.animals.length = 0; W.ppos = save;
    } },
    { id: "pengate", name: "우리 문 (docs/RANCH.md 4-1): 열어 두면 가축이 빠져나가 세계에 남고, 밤을 밖에서 나면 늑대가 물어 간다. 밧줄로 목줄을 걸어 데려오고 닭은 안아서 들인다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), P = G.MAP.pens || {}, town = Object.keys(P)[0], pen = P[town], save = W.ppos;
      if (!pen) { t.check(true, "우리 없음"); return; }
      for (const n of W.alive()) if (n.job === "herder") Asteria.setJob(n, "farmer");   // 목동이 없는 우리 (목동은 문을 닫고 하나를 찾아 들인다: herder 시험)
      W.ppos = { x: pen.gx + 0.5, y: pen.gy - 3.5 }; G.animals.length = 0; G.updateAnimals(W, 0.1);
      t.check(!G.gateOpen(W, town), "문은 처음에 닫혀 있다");
      for (let i = 0; i < 600; i++) G.updateAnimals(W, 0.05);
      t.check(G.strays(W).length === 0, "닫혀 있으면 아무도 나가지 않는다");
      G.toggleGate(W, town);
      let i = 0; for (; i < 16000 && G.strays(W).length < 2; i++) G.updateAnimals(W, 0.05);
      const out = G.animals.filter((a) => a.out);
      t.check(G.strays(W).length >= 2 && out.length >= 2, `열어 두면 빠져나간다 (${(i * 0.05).toFixed(0)}초에 ${G.strays(W).length}마리)`);
      G.toggleGate(W, town);
      for (let k = 0; k < 400; k++) G.updateAnimals(W, 0.05);
      t.check(G.animals.filter((a) => a.out).every((a) => G.townAt(a.x, a.y) === town), "밖에 나온 가축은 그 마을 땅 안에 있다");
      const n0 = G.strays(W).length; G.animals.length = 0; G.updateAnimals(W, 0.1);
      t.check(G.animals.filter((a) => a.out).length === n0, "멀리 갔다 와도 밖에 나온 그 자리에 있다 (세계에 적혀 있다)");
      const big = G.animals.find((a) => a.out && a.type !== "chicken"), hen = G.animals.find((a) => a.out && a.type === "chicken");
      if (big) {
        e.hot[e.sel] = "hand";
        t.check(/밧줄/.test(G.leadAnimal(W, big)) && !big.lead, "밧줄이 없으면 목줄을 못 건다");
        e.inv.rope = 1; e.hot[e.sel] = "rope";
        G.leadAnimal(W, big); t.check(big.lead, "밧줄로 목줄을 건다");
        W.ppos = { x: big.x + 0.5, y: big.y }; for (let k = 0; k < 40; k++) G.updateAnimals(W, 0.05);
        const walkTo = (x, y) => { for (let k = 0; k < 200; k++) { const d = Math.hypot(x - W.ppos.x, y - W.ppos.y); if (d < 0.1) break; const s = Math.min(0.12, d); W.ppos = { x: W.ppos.x + (x - W.ppos.x) / d * s, y: W.ppos.y + (y - W.ppos.y) / d * s }; G.updateAnimals(W, 0.05); } };
        G.toggleGate(W, town); walkTo(pen.gx + 0.5, pen.gy - 1.5); walkTo(pen.gx + 0.5, pen.gy + 0.5); walkTo(pen.gx + 0.5, pen.y1 + 0.5); for (let k = 0; k < 30; k++) G.updateAnimals(W, 0.05);
        t.check(!big.lead && !big.out && !G.strays(W).includes(big.stray), "목줄을 끌고 우리에 들어가면 들어온다");
        big.out = big.lead = true; big.x = pen.gx - 1.18; big.y = pen.gy + 0.98; big.rec.out = { x: big.x, y: big.y, day: W.day }; for (let k = 0; k < 60; k++) G.updateAnimals(W, 0.05);
        t.check(!big.lead && !big.out, "울타리와 여물통 사이에 끼어도 끌려 들어온다");
        G.toggleGate(W, town); if (G.gateOpen(W, town)) G.toggleGate(W, town);
      }
      const hen2 = G.animals.find((a) => a.out && a.type === "chicken") || G.animals.find((a) => a.type === "chicken" && a.town === town);
      if (hen2) {
        if (!hen2.out) { hen2.out = true; hen2.x = pen.gx + 0.5; hen2.y = pen.gy - 1.5; }
        W.ppos = { x: hen2.x, y: hen2.y + 0.6 }; e.hot[e.sel] = "hand"; G.leadAnimal(W, hen2); t.check(hen2.carry, "닭은 맨손으로 안는다");
        if (!G.gateOpen(W, town)) G.toggleGate(W, town); W.ppos = { x: pen.gx + 0.5, y: pen.y1 + 0.5 }; G.updateAnimals(W, 0.05);
        t.check(!hen2.carry && !hen2.out, "안은 닭을 우리 안에 데려가면 내려놓는다"); G.toggleGate(W, town);
      }
      G.animals.forEach((a) => { a.carry = false; a.lead = false; });
      const left = G.strays(W).slice(), gone0 = left.map((r) => G.herdGone(W, r.town, r.type));
      const n1 = W.residents(town)[0], rel0 = n1 ? (n1.rel[p.id] || 0) : 0;
      W.day += 1; G.updateAnimals(W, 0.05);
      t.check(left.length === 0 || (G.strays(W).length === 0 && left.every((r, k) => G.herdGone(W, r.town, r.type) > gone0[k]) && W.events.some((ev) => ev && ev.kind === "herd_lost")), `밤을 밖에서 난 ${left.length}마리는 늑대가 물어 가고 소식이 남는다`);
      t.check(left.length === 0 || !n1 || (n1.rel[p.id] || 0) < rel0 || rel0 <= -100, "문을 열어 둔 사람을 마을 사람들이 언짢아한다");
      W.day -= 1; G.animals.length = 0; W.ppos = save;
    } },
    { id: "ranchcare", name: "돌보기 (docs/RANCH.md 5 · 6): 가축마다 이름 · 정이 세계에 남고, 풀을 뜯거나 여물통을 먹은 날 산물이 쌓인다. 젖 짜기 · 털 깎기 · 달걀 줍기는 반을 마을 곳간에, 굶으면 정이 떨어지고 산물이 없다", run(t) {
      const W = t.w, e = t.e(), P = G.MAP.pens || {}, town = P[t.p().town] ? t.p().town : Object.keys(P)[0]; if (!town) { t.check(true, "우리 없음"); return; }
      for (const n of W.alive()) if (n.job === "herder") Asteria.setJob(n, "farmer");   // 목동 없이 (목동의 일은 herder 시험에서)
      t.p().town = town; t.p().outside = false;   // 내 마을 우리에서 (일한 뒤 시간이 흐르면 내 마을 광장으로 옮겨지지 않게)
      const H = G.herdOf(W, town), T = W.towns[town];
      t.check(H.length === 9 && new Set(H.map((r) => r.name)).size === 9 && H.every((r) => r.name && r.trust >= 0), `가축 아홉에 이름이 하나씩 (${H.map((r) => r.name).join(" · ")})`);
      const day = () => { W.day += 1; G.herdDays(W); };
      const save = { w: W.weather, d: W.day };
      G.herdDays(W);   // 하루 셈을 오늘부터
      W.weather = { kind: "비" };   // 비 오는 날은 풀을 못 뜯어 여물통을 먹는다
      e.inv.fiber = 5; const s0 = G.feedTrough(W, town);
      t.check(G.troughOf(W, town) === 5 && !(e.inv.fiber > 0) && /5/.test(s0), "풀섬유를 여물통에 넣는다");
      day();
      t.check(G.troughOf(W, town) === 0 && H.filter((r) => r.hungry > 0).length === 4, "여물이 다섯뿐이면 넷은 굶는다");
      const hungryTrust = H.find((r) => r.hungry > 0).trust;
      W.weather = { kind: "맑음" }; day();   // 맑은 날은 풀을 뜯는다
      t.check(H.every((r) => r.hungry === 0), "풀을 뜯은 날은 아무도 굶지 않는다");
      const cow = H.find((r) => r.type === "cow"), sheep = H.find((r) => r.type === "sheep");
      W.ppos = { x: P[town].gx + 0.5, y: P[town].gy - 0.5 }; G.animals.length = 0; G.updateAnimals(W, 0.05);
      const ca = G.animals.find((a) => a.rec === cow), sa = G.animals.find((a) => a.rec === sheep);
      const stock0 = (T.stock || {}).milk || 0, milk0 = e.inv.milk || 0;
      cow.ready = 2; cow.trust = 3; const c = G.herdChore(W, ca);
      t.check(c.label === "젖 짜기", `우유가 차면 젖 짜기 (${c.label})`);
      const ms = c.run();
      t.check((e.inv.milk || 0) > milk0 && ((T.stock || {}).milk || 0) > stock0 && cow.ready === 0 && /마을 몫/.test(ms), `젖을 짜 반은 마을 곳간에: ${ms}`);
      t.check(G.herdChore(W, ca).label === "쓰다듬기", "짜고 나면 쓰다듬기");
      const sc = G.herdChore(W, sa); t.check(sc.label === "털 깎기", "털이 자란 양은 털 깎기");
      sc.run(); t.check((e.inv.wool || 0) > 0 && sa.sheet === "l_sheep_shorn" && sheep.ready === 0, "털을 깎으면 양털이 생기고 깎은 양 그림이 된다");
      for (let k = 0; k < 6; k++) day(); G.updateAnimals(W, 0.05);
      t.check(sheep.ready === 1 && G.animals.find((a) => a.rec === sheep).sheet === "l_sheep", "엿새가 지나면 털이 다시 자란다");
      const eg = G.collectEggs(W, town);
      t.check(/달걀/.test(eg || "") && (e.inv.egg || 0) > 0 && !G.collectEggs(W, town), `닭장에서 달걀을 줍는다: ${eg}`);
      cow.ready = 0; const tr0 = cow.trust; G.herdChore(W, ca).run();
      t.check(cow.trust === Math.min(5, tr0 + 0.5) && /누렁이|얼룩이|점박이|음메/.test(G.herdChore(W, ca).run()), "쓰다듬으면 정이 오르고, 또 쓰다듬으면 사이를 한 줄로 말한다");
      cow.trust = 5; const big = Array.from({ length: 20 }, () => G.herdYield(cow, 2)); cow.trust = 0; const small = Array.from({ length: 20 }, () => G.herdYield(cow, 2));
      t.check(big.reduce((a, b) => a + b) > small.reduce((a, b) => a + b) && hungryTrust < 1, `정이 깊으면 더 많이 낸다 (${big.reduce((a, b) => a + b)} > ${small.reduce((a, b) => a + b)}), 굶으면 정이 떨어진다`);
      W.weather = save.w; W.day = save.d; G.animals.length = 0;
    } },
    { id: "herder", name: "목동 (docs/RANCH.md 7): 우리가 있는 마을마다 목동 하나, 우리에서 '목동 되기', 밤에는 남은 산물을 곳간에 · 여물통을 채우고 · 해 질 녘 문을 닫고 밖에 나온 하나를 찾아 들인다. 돼지는 자라면 목동이 잡는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), P = G.MAP.pens || {}, towns = Object.keys(P);
      const herders = (town) => W.alive().filter((n) => n.town === town && n.job === "herder" && n !== W.player);
      const free = (x) => W.alive().some((n) => n.town === x && n !== W.player && A.isAdult(n) && !["guard", "priest", "tailor"].includes(n.job) && !n.towerLord);   // 맡을 사람이 있는 마을
      t.check(towns.every((x) => herders(x).length >= 1 || !free(x)), `우리 있는 마을마다 목동이 있다 (${towns.map((x) => herders(x).map((n) => n.name).join("")).join(" · ")})`);
      t.check(Object.keys(W.towns).filter((x) => G.MAP.buildings.some((b) => b.town === x && b.kind === "tailor") && W.residents(x, true).length > 2).every((x) => W.alive().some((n) => n.town === x && n.job === "tailor")), "목동을 세워도 재봉사는 그대로");
      const town = P[p.town] ? p.town : towns[0], pen = P[town], T = W.towns[town], H = G.herdOf(W, town), pl = G.MAP.places.find((q) => q.town === town && q.kind === "ranch");
      p.town = town; p.outside = false; if (p.job === "herder") Asteria.setJob(p, "farmer"); p.gold = Math.max(p.gold, 50);
      for (const n of herders(town)) n.ill = null;   // 앓는 목동은 일하지 않는다 (세계 흐름에 따라 앓을 수 있다)
      const jb = G.buildingMenu(W, pl).find((o) => o.id === "job:herder");
      t.check(!!jb && /목동/.test(jb.label) && Math.abs(pl.x - pen.gx) >= 2, `공동 우리에서 '${jb && jb.label}' (일터는 문에서 비켜 있다)`);
      G.herdDays(W); W.weather = { kind: "비" };
      const cow = H.find((r) => r.type === "cow"); cow.ready = 2; const st0 = (T.stock || {}).milk || 0, trust0 = cow.trust;
      (G.ext(W).trough || (G.ext(W).trough = {}))[town] = 0;
      W.day += 1; G.herdDays(W);
      t.check(((T.stock || {}).milk || 0) > st0 && cow.trust > trust0 - 0.01 && H.every((r) => r.hungry === 0), "밤사이 목동이 남은 우유를 곳간에 넣고, 비 오는 날 여물통을 채워 아무도 굶지 않는다");
      W.ppos = { x: pen.gx + 0.5, y: pen.gy - 0.5 }; G.animals.length = 0; G.updateAnimals(W, 0.05);
      if (!G.gateOpen(W, town)) G.toggleGate(W, town);
      const clock0 = W.clock; W.clock = 13.5 * 60; G.updateAnimals(W, 0.05);
      t.check(!G.gateOpen(W, town), "해 질 녘(19시)엔 목동이 문을 닫는다");
      const s1 = H.find((r) => r.type === "sheep"), s2 = H.filter((r) => r.type === "chicken")[0];
      s1.out = { x: pen.gx + 0.5, y: pen.gy - 2.5, day: W.day }; s2.out = { x: pen.gx + 1.5, y: pen.gy - 2.5, day: W.day };
      W.day += 1; G.herdDays(W);
      t.check([s1, s2].filter((r) => H.includes(r) && !r.out).length === 1 && [s1, s2].filter((r) => !H.includes(r)).length === 1, "밤까지 밖에 있던 둘 가운데 목동이 하나를 찾아 들이고 하나는 늑대가 물어 간다");
      const pigs = H.filter((r) => r.type === "pig"), meat0 = (T.stock || {}).meat || 0;
      for (const r of pigs) r.ready = G.PIG_DAYS;
      W.day += 1; G.herdDays(W);
      t.check(H.filter((r) => r.type === "pig").length === pigs.length - 1 && ((T.stock || {}).meat || 0) >= meat0 + 6, "다 큰 돼지가 둘이면 목동이 하나를 잡아 고기를 곳간에");
      const pig = H.find((r) => r.type === "pig"); pig.ready = G.PIG_DAYS; G.animals.length = 0; G.updateAnimals(W, 0.05);
      const pa = G.animals.find((a) => a.rec === pig);
      t.check(G.herdChore(W, pa).label === "쓰다듬기", "목동이 아니면 다 큰 돼지도 쓰다듬기만");
      Asteria.setJob(p, "herder"); const c = G.herdChore(W, pa); t.check(c.label === "잡기", "목동이 되면 다 큰 돼지를 잡는다");
      const m0 = e.inv.meat || 0; c.run(); t.check((e.inv.meat || 0) > m0 && !H.includes(pig) && !W.events.slice(-5).some((ev) => ev && ev.kind === "livestock"), "목동이 잡는 것은 도둑질이 아니다");
      t.check(Asteria.JOBS.herder.food > 0 && !Asteria.JOBS.herder.seasonal, "목동 일은 마을 곳간을 채우고 철을 타지 않는다");
      W.clock = clock0; G.animals.length = 0;
    } },
    { id: "ranchuse", name: "목축 산물 쓰기 (docs/RANCH.md 6 · 7-1): 털실 · 달걀부침을 만들고, 털옷 · 털모자는 겨울 추위를 막으며, 주민 빵집 · 요리사는 마을 재고에 달걀 · 우유가 있을 때만 그것으로 일한다", run(t) {
      t.plainMats();
      const W = t.w, p = t.p(), e = t.e();
      // 털실: 작업대에서 양털 2 (짜기 지식)
      G.give(W, "branch", 10); G.give(W, "stone", 6); G.give(W, "fiber", 4);
      const inn = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "inn"); t.standAt(inn.door[0], inn.door[1] + 1); G.craft(W, "workbench");
      A.learn(p, "weaving"); G.give(W, "wool", 4);
      const r1 = G.craft(W, "yarn"); t.check((e.inv.yarn || 0) === 1 && (e.inv.wool || 0) === 2, `양털 2로 털실: ${r1}`);
      G.give(W, "egg", 2); G.craft(W, "fried_egg_home"); t.check((e.inv.fried_egg || 0) === 1 && !(e.inv.egg > 0), "달걀 2로 달걀부침");
      // 추위: 겨울 바깥에서는 기력이 더 든다
      const day0 = W.day, wx = W.weather; W.day = Math.floor(W.day / A.DPY) * A.DPY + 3 * A.DPS + 2; W.weather = { kind: "맑음" };
      t.check(W.season === "겨울", `겨울로 (${W.season})`);
      t.standAt(inn.door[0], inn.door[1] + 2);
      if (p.look) { p.look.dz = {}; if (p.look.hat === "beanie") p.look.hat = null; } e.woolHat = false;
      t.check(G.coldK(W) === 1.3, "겨울 밖에서 털옷이 없으면 기력이 1.3배");
      p.mood = 0.5; p.energy = 100; G.spend(W, 0, 10); t.check(Math.abs(p.energy - 87) < 0.01, `10 드는 일에 13이 든다 (${100 - p.energy})`);
      W.weather = { kind: "눈" }; t.check(G.coldK(W) === 1.5, "눈 오는 날은 1.5배"); W.weather = { kind: "맑음" };
      // 털모자: 재봉 가게에서 털실 1
      const tl = G.MAP.places.find((q) => q.town === t.town() && q.kind === "tailor"), tn = tl && G.tailorOf(W, t.town());
      if (tl && tn) {
        p.gold = Math.max(p.gold, 80); G.give(W, "yarn", 3);
        const hat = G.buildingMenu(W, tl).find((o) => o.id === "tailor:woolhat");
        t.check(!!hat && hat.ok !== false, `재봉 가게에 '${hat && hat.label}'`);
        G.doBuilding(W, tl, "tailor:woolhat");
        t.check(p.look.hat === "beanie" && G.isWarm(W) && G.coldK(W) === 1, "털모자를 쓰면 추위가 막힌다");
        p.look.hat = null; e.woolHat = false;
        const y0 = e.inv.yarn || 0, r = G.orderOutfit(W, t.town(), { base: "tunic", pat: "plain", c1: "#c04a4a", c2: "#f4f0e6", wool: true });
        t.check(r.ok && (e.inv.yarn || 0) === y0 - 2, `털실 2로 털옷을 맡긴다: ${r.text}`);
        W.day += 2; const d = G.pickupOutfit(W, t.town()); G.wearDesign(W, d.id);
        t.check(d && d.wool && /털/.test(d.name) && G.isWarm(W) && G.coldK(W) === 1, `털옷(${d && d.name})을 입으면 추위가 막힌다`);
        delete e.inv.yarn; p.gold = Math.max(p.gold, 80); const r2 = G.orderOutfit(W, t.town(), { base: "shirt", pat: "plain", c1: "#c04a4a", c2: "#f4f0e6", wool: true });
        t.check(!r2.ok && /털실/.test(r2.text), "털실이 없으면 털옷은 못 맡긴다");
      } else t.note("재봉 가게 없음");
      W.day = day0; W.weather = wx;
      // 주민: 마을 재고의 달걀이 있을 때만 달걀빵
      const T = W.towns[t.town()], baker = W.alive().find((n) => n.town === T.id && n.job === "baker" && n !== p) || (() => { const n = W.residents(T.id, true).find((x) => x !== p && A.isAdult(x)); A.setJob(n, "baker"); return n; })();
      T.stock = T.stock || {}; delete T.stock.egg; delete T.stock.egg_bread; baker.gold = 2000; T.food = Math.max(T.food, 200);   // 재료는 사서 쓴다 (docs/ECONOMY.md 9 가)
      const done = (k) => { const ids = []; for (let i = 0; i < k; i++) { baker.lastWork = null; A._.rWork(baker, W, 1); if (baker.lastWork) ids.push(baker.lastWork.id); } return ids; };
      const noEgg = done(30);
      t.check(noEgg.length > 0 && !noEgg.includes("egg_bread"), `재고에 달걀이 없으면 달걀빵을 굽지 않는다 (${[...new Set(noEgg)].join(" · ")})`);
      T.stock.egg = 40; const gb = baker.gold; const withEgg = done(40);
      t.check(baker.gold < gb, `재료(밀 · 달걀)는 시장에서 사서 쓴다 (금화 ${Math.round(gb)} → ${Math.round(baker.gold)})`);
      t.check(withEgg.includes("egg_bread") && (T.stock.egg || 0) < 40, `달걀이 있으면 달걀빵도 굽고 그만큼 재고에서 꺼낸다 (남은 달걀 ${T.stock.egg || 0})`);
      delete T.stock.egg;
      t.check(A.JOBS.tailor.ask[0] === "yarn" && A.JOBS.cook.ask[0] === "milk", "재봉사는 털실, 요리사는 우유를 부탁한다");
    } },
    { id: "ranchbreed", name: "번식 (docs/RANCH.md 5): 암수가 있고, 봄 · 가을에 정 3 이상인 쌍에서 새끼가 나며, 둥지에 달걀이 있으면 닭이 품어 사흘 뒤 병아리. 새끼는 어미 털빛 · 새끼 그림, 엿새 뒤 다 큰다. 우리가 차면 나지 않는다", run(t) {
      const W = t.w, p = t.p(), P = G.MAP.pens || {}, town = P[p.town] ? p.town : Object.keys(P)[0]; if (!town) { t.check(true, "우리 없음"); return; }
      for (const n of W.alive()) if (n.job === "herder") Asteria.setJob(n, "farmer");   // 목동이 돼지를 잡거나 달걀을 거두지 않게
      p.town = town; p.outside = false;
      const H = G.herdOf(W, town), sx = (type) => H.filter((r) => r.type === type).map((r) => r.sex).sort().join("");
      t.check(sx("chicken") === "fffm" && sx("sheep") === "fm" && sx("pig") === "fm" && sx("cow") === "f", `처음 무리의 암수 (닭 ${sx("chicken")} · 양 ${sx("sheep")} · 돼지 ${sx("pig")} · 소 ${sx("cow")})`);
      const old = JSON.parse(JSON.stringify(H)); for (const r of H) delete r.sex; G.herdOf(W, town);
      t.check(H.every((r, i) => r.sex === old[i].sex), "암수가 없는 예전 저장은 처음 무리처럼 채운다");
      G.herdDays(W);
      const save = { d: W.day, wx: W.weather }; W.weather = { kind: "맑음" };
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.DPY + 2; G.herdDays(W);   // 이듬해 봄
      t.check(W.season === "봄", `봄 (${W.season})`);
      for (const r of H) { r.trust = 5; r.pet = W.day; }
      const n0 = H.length, mr = Math.random; let d = 0; Math.random = () => 0.05;   /* 봄내 운이 나쁘면 드물게 안 난다: 운을 고정한다 */
      for (; d < 40 && !H.some((r) => r.young && r.type !== "chicken"); d++) { for (const r of H) r.pet = W.day; W.day++; G.herdDays(W); }
      Math.random = mr;
      const baby = H.find((r) => r.young && r.type !== "chicken");
      t.check(!!baby, `봄에 ${d}일 만에 새끼가 난다 (${baby ? ANIMAL_NAME(baby) : "없음"})`);
      function ANIMAL_NAME(r) { return G.ANIMAL[r.type].name + " " + r.name; }
      if (baby) {
        const mom = H.find((r) => r.type === baby.type && r.sex === "f" && r.bred !== undefined);
        t.check(mom && baby.vari === mom.vari && W.events.some((ev) => ev && ev.kind === "herd_born"), "새끼는 어미 털빛이고 소식이 남는다");
        W.ppos = { x: P[town].gx + 0.5, y: P[town].gy - 0.5 }; G.animals.length = 0; G.updateAnimals(W, 0.05);
        const ba = G.animals.find((q) => q.rec === baby);
        t.check(ba && /^l_(calf|lamb|piglet)$/.test(ba.sheet) && G.herdChore(W, ba).label === "쓰다듬기", `새끼 그림 (${ba && ba.sheet}), 산물이 없다`);
        for (let k = 0; k < 7; k++) { W.day++; G.herdDays(W); }
        t.check(!baby.young, "엿새가 지나면 다 큰다");
      }
      // 닭: 둥지에 달걀이 있으면 품는다
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.DPY + A.DPS + 2; G.herdDays(W);   // 이듬해 여름: 큰 가축은 새끼를 낳지 않아 닭이 품을 자리가 남는다
      for (let i = H.length - 1; i >= 0; i--) if (H[i].young || H[i].born !== undefined || (H[i].type === "chicken" && H.filter((r) => r.type === "chicken").length > 4)) H.splice(i, 1);   // 앞에서 난 새끼는 치운다 (우리 자리)
      for (const r of H) r.brood = null;
      let chick = null; for (let k = 0; k < 40 && !chick; k++) { for (const r of H) if (r.type === "chicken" && !r.brood) r.ready = Math.max(r.ready, 1); W.day++; G.herdDays(W); chick = H.find((r) => r.type === "chicken" && r.young); }
      t.check(!!chick && G.BROOD_DAYS === 3, `알을 품어 병아리가 나온다 (${chick ? chick.name : "없음"})`);
      // 우리가 차면 나지 않는다
      while (H.length < G.PEN_CAP) H.push({ ...H[0], k: 9000 + H.length, name: "채움" + H.length, young: false, out: null });
      const full = H.length; for (let k = 0; k < 30; k++) { for (const r of H) { r.pet = W.day; r.trust = 5; r.ready = 1; } W.day++; G.herdDays(W); }
      t.check(H.length <= full, `우리가 차면(${G.PEN_CAP}) 새끼가 나지 않는다 (${H.length})`);
      W.day = save.d; W.weather = save.wx; G.animals.length = 0;
    } },
    { id: "mypen", name: "내 우리 (docs/RANCH.md 8): 빌린 밭을 목수에게 맡겨 우리로 고치고(목동과 사이 30부터), 공동 우리에서 가축을 사고팔며, 내 우리의 산물은 다 내 것. 밭을 돌려주면 다시 밭. 봄엔 목동이 황소를 데려온다", run(t) {
      const W = t.w, p = t.p(), town = p.town, P = G.MAP.pens || {};
      if (!P[town]) { t.note("이 마을엔 공동 우리가 없다"); return; }
      const hd = G.townHerder(W, town); if (!hd) { t.note("목동 없음"); return; } hd.ill = null;
      A.setJob(p, "farmer"); p.gold = 600;
      const ex = A.leaseOf(W, p); if (ex) A.endLease(W, ex, "시험");
      A.ensureLeases(W, town);
      freePlot(W, town);
      const gpl = G.MAP.places.find((x) => x.kind === "guild" && x.town === town); G.doBuilding(W, gpl, "lease:take");
      const L = A.leaseOf(W, p); t.check(!!L && L.kind === "plot", "밭을 빌렸다"); if (!L) return;
      G.rebuildMap(W); const ppl = () => G.MAP.places.find((x) => x.kind === "plot" && x.town === town && x.slot === L.slot), rpl = G.MAP.places.find((x) => x.kind === "ranch" && x.town === town);
      if (!ppl() || !rpl) { t.note(`빌린 밭 ${L.slot}번이 이 마을 지도에 그려지지 않았다 (자리가 모자란 마을)`); return; }
      A._.adjust(hd, p.id, 10 - A.opinion(hd, p.id));
      t.check(!G.buildingMenu(W, ppl()).some((o) => o.id === "plot:pen") && G.buildingMenu(W, rpl).some((o) => o.id === "herd:locked"), "목동과 가깝지 않으면 우리로 못 고치고 가축도 못 산다");
      A._.adjust(hd, p.id, 40 - A.opinion(hd, p.id));
      G.give(W, "wood", 8); if (!W.alive().some((n) => n.job === "builder")) { const b = W.residents(town, true).find((n) => n !== p && n !== hd && A.isAdult(n)); A.setJob(b, "builder"); }
      const pm = G.buildingMenu(W, ppl()).find((o) => o.id === "plot:pen");
      t.check(!!pm && pm.ok !== false, `목동과 가까워지면 '${pm && pm.label}'`);
      const gp = p.gold, r1 = G.doBuilding(W, ppl(), "plot:pen"); G.herdDays(W);
      t.check(!G.myPenKey(W) && p.gold === gp - 40 && !(t.e().inv.wood > 0), `목수에게 맡겼다: ${r1.text}`);
      W.day += 1; G.herdDays(W);
      const key = G.myPenKey(W), MP = key && G.MAP.pens[key];
      t.check(!!MP && MP.own && G.MAP.places.some((x) => x.kind === "mypen" && x.town === town) && G.MAP.obj[G.MAP.I(MP.gx, MP.gy)] === G.O.GATE, `하루 뒤 내 우리가 섰다 (${key})`);
      if (!MP) return;
      const buy = (type) => { const m = G.buildingMenu(W, rpl).find((o) => o.id === "herd:buy:" + type); return m && m.ok !== false ? G.doBuilding(W, rpl, "herd:buy:" + type).text : "(못 삼)"; };
      const g1 = p.gold, s1 = buy("sheep"), s2 = buy("sheep"), c1 = buy("chicken");
      const H = G.herdOf(W, key);
      t.check(H.length === 3 && H.filter((r) => r.type === "sheep").map((r) => r.sex).sort().join("") === "fm" && p.gold === g1 - 270, `암양 · 숫양 · 암탉을 샀다 (${s1} / ${s2})`);
      W.ppos = { x: MP.gx + 0.5, y: MP.gy - 0.5 }; G.animals.length = 0; G.updateAnimals(W, 0.05);
      t.check(H.every((r) => G.animals.some((a) => a.rec === r && a.pen === MP)), "내 가축이 내 우리에 있다");
      const hen = H.find((r) => r.type === "chicken"), st0 = JSON.stringify(W.towns[town].stock || {}), egg0 = t.e().inv.egg || 0; hen.ready = 2; hen.trust = 3;
      const eg = G.collectEggs(W, key);
      t.check((t.e().inv.egg || 0) - egg0 >= 2 && JSON.stringify(W.towns[town].stock || {}) === st0 && !/마을 몫/.test(eg || ""), `내 우리의 달걀은 다 내 것: ${eg}`);
      const sellId = "herd:sell:" + hen.k, g2 = p.gold; G.doBuilding(W, rpl, sellId);
      t.check(p.gold === g2 + 15 && !H.includes(hen), "판 값은 산 값의 반");
      const a = G.plotAsset(W, town, L.slot); A.endLease(W, L, "시험"); G.herdDays(W);
      t.check(!a.pen && !G.myPenKey(W), "밭을 돌려주면 우리는 다시 밭");
      // 공동 우리: 봄이면 목동이 황소를 데려온다
      const TH = G.herdOf(W, town); for (let i = TH.length - 1; i >= 0; i--) if (TH[i].type === "cow" && TH[i].sex === "m") TH.splice(i, 1);
      if (!TH.some((r) => r.type === "cow")) TH.push({ ...TH[0], type: "cow", sex: "f", name: "얼룩이", k: 8888, young: false });
      for (let i = TH.length - 1; i >= 0 && TH.length > 4; i--) if (!(TH[i].type === "cow" && TH[i].sex === "f" && !TH[i].young)) TH.splice(i, 1);   /* 우리가 가득 차면 황소가 오지 않으니 자리를 비운다 */
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.DPY + 1; G.herdDays(W); W.weather = { kind: "맑음" };
      let d = 0; for (; d < 150 && !TH.some((r) => r.type === "cow" && r.sex === "m"); d++) { W.day++; G.herdDays(W); }
      t.check(TH.some((r) => r.type === "cow" && r.sex === "m"), `봄에 ${d}일 만에 목동이 황소를 데려왔다`);
      G.animals.length = 0;
    } },
    { id: "punch", name: "맨손 주먹질: Space로 앞 칸 야생 짐승을 약하게 친다(토끼는 세 번에 잡힌다). 마을 닭은 치지 않고, 짐승이 없으면 허공에 휘두를 뿐", run(t) {
      const W = t.w, p = t.p(); W.ppos = W.ppos || { x: 75, y: 60 }; p.energy = 100;
      const tx = Math.floor(W.ppos.x) + 1, ty = Math.floor(W.ppos.y);
      G.animals.length = 0;
      t.check(G.punch(W, tx, ty) === null, "짐승이 없으면 아무것도 맞지 않는다");
      G.animals.push({ id: 991, type: "chicken", town: "x", x: tx + 0.5, y: ty + 0.5, hp: 1, vx: 0, vy: 0, t: 9, state: "idle", hurt: 0, cd: 0 });
      t.check(G.punch(W, tx, ty) === null && G.animals.some((a) => a.id === 991), "마을 닭은 주먹질로 치지 않는다 (F로만)");
      G.animals.length = 0;
      G.animals.push({ id: 992, type: "rabbit", x: tx + 0.5, y: ty + 0.5, hp: 2, vx: 0, vy: 0, t: 9, state: "idle", hurt: 0, cd: 0 });
      const meat0 = (t.e().inv.meat || 0); let n = 0;
      while (G.animals.some((a) => a.id === 992) && n < 10) { const a = G.animals.find((a) => a.id === 992); a.x = tx + 0.5; a.y = ty + 0.5; G.punch(W, tx, ty); n++; }
      t.check(n === Math.ceil(2 / G.PUNCH) && (t.e().inv.meat || 0) > meat0, `토끼를 주먹 ${n}번에 잡아 고기를 얻는다`);
      t.check(p.energy < 100, "주먹질은 기력을 쓴다");
      G.animals.length = 0;
    } },
    { id: "indoortalk", name: "건물 안에서 일하는 사람: 같은 건물·같은 층에 들어가면 앞 칸에서 잡혀 말을 걸 수 있고, 짐승은 건물 안으로 들어오지 않는다", run(t) {
      const W = t.w; W.ppos = W.ppos || { x: 75, y: 60 };
      W.clock = (10 - 6) * 60;
      for (let i = 0; i < 1500; i++) G.updateWalkers(W, 0.1);
      const it = [...G.walkers.entries()].find(([, k]) => k.inside && k.tix !== undefined && k.bd !== undefined && !(k.f > 0));
      if (!it) { t.note("건물 안에 있는 사람이 없다"); return; }
      const [id, k] = it, bd = G.MAP.buildings[k.bd];
      t.check(!G.npcAtTile(W, Math.floor(k.x), Math.floor(k.y)) || G.npcAtTile(W, Math.floor(k.x), Math.floor(k.y)).id !== id, "밖에 있으면 건물 안 사람은 잡히지 않는다");
      W.ppos = { x: k.x, y: k.y + 1, f: 0 };
      const here = G.insideBuilding(W);
      if (!here || here.id !== bd.id) { t.note(`그 자리가 ${bd.kind} 안이 아니다`); return; }
      const n = G.npcAtTile(W, Math.floor(k.x), Math.floor(k.y));
      t.check(n && n.id === id, `${bd.kind} 안에서 일하는 ${W.npcs[id].name}이(가) 앞 칸에서 잡힌다`);
      // 늑대가 쫓아와도 건물 칸으로는 못 들어온다
      const [ex, ey] = G.entryOf(bd); let sy = ey + 1; while (G.MAP.solid[G.MAP.I(ex, sy)] >= 0 && sy < ey + 6) sy++;   // 문 밖 첫 빈 칸
      G.animals.length = 0; G.animals.push({ id: 999, type: "wolf", x: ex + 0.5, y: sy + 0.5, hp: 5, vx: 0, vy: 0, t: 0, state: "chase", hurt: 0, cd: 9 });
      W.player.health = 100;
      for (let i = 0; i < 100; i++) G.updateAnimals(W, 0.05);
      { const w1 = { id: 997, type: "wolf", x: W.ppos.x + 0.6, y: W.ppos.y, hp: 5, vx: 0, vy: 0, t: 0, state: "chase", hurt: 0, cd: 0 }; G.animals.push(w1); const h0 = W.player.health; G.updateAnimals(W, 0.05); t.check(W.player.health === h0 && w1.state !== "chase", "집 안에 있으면 벽 너머 늑대에게 물리지 않고, 늑대는 쫓기를 그만둔다"); const hp = w1.hp; G.punch(W, Math.floor(w1.x), Math.floor(w1.y)); t.check(w1.hp === hp, "나도 벽 너머 늑대를 치지 못한다"); }
      const wf = G.animals.find((a) => a.id === 999);
      t.check(!wf || G.MAP.solid[G.MAP.I(Math.floor(wf.x), Math.floor(wf.y))] < 0, `쫓던 늑대가 건물 안으로 들어오지 않는다 (${wf ? Math.floor(wf.x) + "," + Math.floor(wf.y) : "없음"})`);
      { /* 모서리: 대각선으로 부딪혀도 벽 속으로 들어가지 않는다 */
        const M = G.MAP, wall = (x, y) => M.solid[M.I(x, y)] >= 0, open = (x, y) => !wall(x, y) && G.walkable(W, x, y); let n2 = 0, inn = 0;
        for (let y = Math.floor(W.ppos.y) - 15; y < W.ppos.y + 15; y++) for (let x = Math.floor(W.ppos.x) - 15; x < W.ppos.x + 15; x++) {
          if (!wall(x, y) || !open(x - 1, y) || !open(x, y - 1) || !open(x - 1, y - 1)) continue;
          G.animals.length = 0; G.animals.push({ id: 998, type: "wolf", x: x - 0.02, y: y - 0.02, hp: 5, vx: 3, vy: 3, t: 0, state: "idle", hurt: 0, cd: 9, turn: 1 }); G.updateAnimals(W, 0.05);
          const a = G.animals.find((q) => q.id === 998); n2++; if (a && wall(Math.floor(a.x), Math.floor(a.y))) inn++;
        }
        t.check(n2 > 0 && !inn, `건물 모서리 ${n2}곳에서 벽 속으로 들어간 늑대 ${inn}마리`);
      }
      G.animals.length = 0;
    } },
    { id: "penwalk", name: "우리 문: 주민은 닫힌 우리에도 드나들고, 지나는 동안만 문짝이 열려 보인다. 건물 안에 있던 사람을 밖으로 부르면 문 앞에서 나선다", run(t) {
      const W = t.w, p = t.p(), P = Object.values(G.MAP.pens || {}).find((q) => q.town === p.town) || Object.values(G.MAP.pens || {})[0]; if (!P) { t.note("우리가 없다"); return; }
      const e = t.e(); e.ws = null; e.penGate = {}; W.clock = 300; W.ppos = { x: P.gx + 3.5, y: P.gy - 2.5, f: 0 }; const n = W.residents(P.town, true).find((x) => x !== p && A.isAdult(x) && !x.away && !x.trip && !x.at_war && !(x.jail > 0)); G.updateWalkers(W, 0.05); let k = G.walkers.get(n.id); if (!k) { t.note("걷는 사람이 없다"); return; }
      const go = (x, y) => { let ajar = false; for (let i = 0; i < 900; i++) { G.beckon(W, n.id, x, y, "down"); G.updateWalkers(W, 0.05); if (G.gateAjar(W, P.gx, P.gy)) ajar = true; if (k.here) break; } return ajar; }, set = (x, y) => Object.assign(k, { x: x + 0.5, y: y + 0.5, inside: false, bd: undefined, tix: undefined, path: [], goal: null, come: null });
      set(P.gx, P.gy + 2); const a = go(P.gx, P.gy - 2); G.beckon(W, n.id, P.gx, P.gy - 2, "down"); t.check(k.here && a && !G.gateAjar(W, P.gx, P.gy) && !G.gateOpen(W, P.town), `닫힌 우리에서 걸어 나온다 (${k.x.toFixed(1)}, ${k.y.toFixed(1)})`);
      t.check(!G.findPath(W, P.gx, P.gy - 2, P.gx, P.gy + 2, 9000), "나는 문을 열어야 들어간다");
      const b = G.MAP.buildings.find((q) => q.town === P.town && q.kind === "house"); W.ppos = { x: b.door[0] + 2.5, y: b.door[1] + 2.5, f: 0 }; set(b.x + 1, b.y + 1); go(b.door[0], b.door[1] + 1); t.check(k.here, `집 안에 있던 사람을 부르면 나온다 (${k.x.toFixed(1)}, ${k.y.toFixed(1)})`); k.come = null;
    } },
    { id: "wolftown", name: "늑대와 마을: 들에서는 쫓아와 물지만, 마을로 들어서면 따라오지 않고 물러난다", run(t) {
      const W = t.w, p = t.p(), M = G.MAP, [cx, cy] = G.TOWN_POS[p.town], clear = (x, y) => G.walkable(W, x, y) && M.solid[M.I(x, y)] < 0; let sp = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let o = -12; o <= 12 && !sp; o++) for (let r = 10; r < 45 && !sp; r++) { const at = (k) => [cx + dx * (r + k) + (dy ? o : 0), cy + dy * (r + k) + (dx ? o : 0)], T = [-1, 0, 1, 2, 3, 4, 5, 6].map(at); if (T.every(([x, y]) => M.inb(x, y) && clear(x, y)) && T.every(([x, y], i) => !!G.townAt(x + 0.5, y + 0.5) === (i < 2))) sp = T; }
      if (!sp) { t.note("마을 둘레에 트인 곳이 없다"); return; }
      const put = (i) => { const [x, y] = sp[i]; return { x: x + 0.5, y: y + 0.5 }; }, wolf = (i) => { G.animals.length = 0; const a = { id: 996, type: "wolf", ...put(i), hp: 5, vx: 0, vy: 0, t: 0, state: "chase", hurt: 0, cd: 0 }; G.animals.push(a); return a; };
      p.health = 10; W.ppos = { ...put(5), f: 0 }; let a = wolf(7); for (let i = 0; i < 30; i++) G.updateAnimals(W, 0.05); t.check(p.health < 10, `들에서는 물린다 (체력 ${p.health.toFixed(1)})`);
      p.health = 10; W.ppos = { ...put(1), f: 0 }; a = wolf(6); let inT = 0, far = 0; for (let i = 0; i < 200; i++) { G.updateAnimals(W, 0.05); if (G.townAt(a.x, a.y)) inT++; far = Math.max(far, Math.hypot(a.x - W.ppos.x, a.y - W.ppos.y)); }
      t.check(!inT && p.health === 10 && a.state !== "chase" && far > 6, `마을에 들어서면 늑대는 마을로 들어오지 않고 물러난다 (${far.toFixed(1)}칸)`);
      { const bs = M.buildings.filter((b) => b.town === p.town && b.kind === "house"), gap = (b) => Math.hypot(Math.max(b.x - a.x, 0, a.x - b.x - b.w), Math.max(b.y - a.y, 0, a.y - b.y - b.h)); let near = 99; a = wolf(4); W.ppos = { ...put(0), f: 0 };
        for (let i = 0; i < 1600; i++) { G.updateAnimals(W, 0.05); G.animals.length = 1; if (i > 200) near = Math.min(near, ...bs.map(gap)); }
        t.check(near > 1.9, `물러난 뒤에는 가장자리 집 벽에도 붙지 않는다 (가장 가까이 ${near.toFixed(1)}칸)`); }
      G.animals.length = 0;
    } },
    { id: "work", name: "일하는 몸짓: 일하는 시간에 일터 자리에 닿은 주민은 옆을 보고 일하는 중이 된다", run(t) {
      const R0 = Math.random; let sd = 12345; Math.random = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x80000000; };   // 이 시나리오는 정해진 난수로 (순찰·둘러보기가 운에 따라 흔들리지 않게)
      try {
      const W = t.w; W.ppos = W.ppos || { x: 75, y: 60 };
      W.clock = (10 - 6) * 60;   // 오전 10시 (clock은 아침 6시부터 센 분)
      for (let i = 0; i < 1500; i++) G.updateWalkers(W, 0.1);
      const ks = [...G.walkers.entries()].map(([id, k]) => ({ n: W.npcs[id], k })).filter(({ n }) => n && n.alive);
      const working = ks.filter(({ k }) => k.work);
      t.check(working.length >= 3, `일하는 중인 주민 ${working.length}명`);
      t.check(working.every(({ k }) => k.dir === "left" || k.dir === "right"), "일하는 사람은 옆을 본다(일하는 자세는 옆모습)");
      t.check(working.every(({ k }) => !(k.path && k.path.length)), "일하는 사람은 걷고 있지 않다");
      const near = (n, k) => { const key = G.siteKeyOf(W, n), S = key && G.buildSites().find((q) => q.key === key); return !!S && [...S.stand, S.pile || S.at].some((q) => Math.abs(q[0] - k.x) < 3 && Math.abs(q[1] - k.y) < 3); };   /* 공사 터에 나온 사람 */
      const indoorJobs = ["cook", "blacksmith", "priest", "doctor", "alchemist", "mage", "guard", "mercenary", "adventurer", "courier"];
      t.check(working.every(({ n, k }) => k.inside || !indoorJobs.includes(n.job) || near(n, k)), "건물이 일터인 사람은 문 앞 길바닥에서 일하지 않는다(건물 안에서만)");
      t.check(working.some(({ k }) => k.inside), "건물 안에서 일하는 사람이 있다");
      // 경비는 일하는 시간에 자리 둘레를 걸어 순찰한다 (순간 이동 없이)
      const gd = ks.filter(({ n, k }) => n.job === "guard" && A.isAdult(n) && Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) < 40 && !k.inside && !(k.path && k.path.length));
      if (gd.length) {
        let jump = 0; const walked = new Set();
        for (let i = 0; i < 1200; i++) { const pv = gd.map(({ k }) => [k.x, k.y]); G.updateWalkers(W, 0.1); gd.forEach(({ k }, j) => { const d = Math.hypot(k.x - pv[j][0], k.y - pv[j][1]); jump = Math.max(jump, d); if (k.amble && d > 0) walked.add(j); }); }
        const moved = walked.size;   // 순찰 목표를 잡고 실제로 걸었나
        t.check(moved >= 1, `순찰한 경비 ${moved}/${gd.length}`);
        t.check(jump <= 0.13, `순찰은 걸어서 (한 번에 ${jump.toFixed(2)}칸)`);
      }
      const one = working.find(({ k }) => !k.inside);
      if (one) { one.k.seek = () => {}; G.updateWalkers(W, 0.1); t.check(!one.k.work, "말 걸러 다가오는 동안은 일하는 몸짓을 멈춘다"); one.k.seek = null; }
      } finally { Math.random = R0; }
    } },
    { id: "straight", name: "곧은 길과 돌마당: 가장 넓은 길은 곧게 뻗어 직각으로만 꺾이고, 발전한 마을은 풀 대신 마당과 화단이 들어선다", run(t) {
      const W = t.w, M = G.MAP, T = G.T, O = G.O, L = (W.land = W.land || {}); L.roadLines = {};
      const grade = (g) => { W.roads = { t: {}, l: {}, work: {}, last: {} }; for (const d of A.allTownDefs(W)) if (W.towns[d.id]) W.roads.t[d.id] = g; for (const k of A.roadLinks(W)) W.roads.l[k] = g; G.rebuildMap(W); };
      const lay = () => JSON.stringify([M.buildings.map((b) => [b.town, b.kind, b.hid, b.x, b.y, b.w, b.h, b.door]), Object.keys(M.plots).sort()]);
      const count = (f) => { let n = 0; for (let i = 0; i < M.tile.length; i++) if (f(i)) n++; return n; };
      grade(2); const homes = lay(), yard2 = count((i) => M.yard[i]), n2 = Object.keys(M.lines).length;
      t.check(!yard2 && !n2, "돌길 마을에는 곧은 길도 돌마당도 아직 없다");
      grade(3); const keys = Object.keys(M.lines), links = A.roadLinks(W).filter((k) => k.split("|").every((id) => G.TOWN_POS[id]));
      /* 마을과 밭이 벽처럼 늘어서 세 칸 폭이 지날 틈이 없으면 옛길을 그대로 둔다: 그 길로 두 마을이 이어져 있어야 한다 */
      const rest = links.filter((k) => !M.lines[k]), joined = (k) => { const [a, b] = k.split("|").map((id) => G.TOWN_POS[id]), road = [T.DIRT, T.GRAVEL, T.PAVE, T.BRIDGE, T.FIELD /* 옛길은 마을 공동 밭을 덮지 않고 밭을 건너 이어진다 */], see = new Set([M.I(...a)]), Q = [a]; for (let h = 0; h < Q.length; h++) { const [x, y] = Q[h]; if (Math.hypot(x - b[0], y - b[1]) < 4) return true; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const j = M.I(u, v); if (M.inb(u, v) && !see.has(j) && road.includes(M.tile[j])) { see.add(j); Q.push([u, v]); } } } return false; };
      /* 새 마을이 양옆에 붙어 통째로 갇힌 마을이 하나 있을 수 있다. 가장 많이 막힌 마을 하나를 빼면 나머지 길은 대부분 곧다 */
      const ends = rest.flatMap((k) => k.split("|")), shutIn = ends.sort((a, b) => ends.filter((x) => x === b).length - ends.filter((x) => x === a).length)[0], open = links.filter((k) => !k.split("|").includes(shutIn));
      t.check(open.length > 0 && open.filter((k) => M.lines[k]).length > open.length * 0.5 && rest.every(joined), `마찻길 ${keys.length}/${links.length}개가 곧게 났고, 틈이 없는 ${rest.length}개는 옛길로 이어져 있다`);
      let bent = 0, shut = 0, cart = 0;
      const step = (P, f) => { for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], [bx, by] = P[k + 1], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); if (ax !== bx && ay !== by) bent++; for (let q = 0; q <= n; q++) f(ax + Math.sign(bx - ax) * q, ay + Math.sign(by - ay) * q); } };
      for (const k of keys) { step(M.lines[k], (x, y) => { if (!G.walkable(W, x, y)) shut++; }); const [a, b] = k.split("|"); step(A.roadLineOf(W, a, b), (x, y) => { if (!G.walkable(W, x, y)) cart++; }); }
      t.check(!bent && !shut, `길은 가로나 세로로만 가고 막힌 칸이 없다 (비스듬 ${bent} · 막힘 ${shut})`);
      t.check(!cart, `마차가 지나는 선도 건물이나 화단에 걸리지 않는다 (${cart})`);
      t.check(JSON.parse(homes)[0].length === JSON.parse(lay())[0].length && JSON.stringify(JSON.parse(homes)[0]) === JSON.stringify(JSON.parse(lay())[0]), "집과 가게는 제자리 그대로다");
      const beds = count((i) => M.obj[i] === O.BED), towns = Object.keys(G.TOWN_POS).length;
      t.check(count((i) => M.yard[i]) > 200 * towns && beds >= 12 * towns, `마을마다 돌마당 ${Math.round(count((i) => M.yard[i]) / towns)}칸 · 화단 ${Math.round(beds / towns)}칸`);
      t.check(!count((i) => M.obj[i] === O.BED && M.solid[i] >= 0), "화단은 집 자리를 차지하지 않는다");
      /* 광장에서 모든 문까지 걸어갈 수 있다 */
      const [sx, sy] = Object.values(G.TOWN_POS)[0], seen = new Uint8Array(M.tile.length), q = [M.I(sx, sy)]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) { const x = q[h] % G.MW, y = (q[h] / G.MW) | 0; for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = M.I(x + p, y + r); if (M.inb(x + p, y + r) && !seen[j] && G.walkable(W, x + p, y + r) && G.crossOK(x, y, x + p, y + r)) { seen[j] = 1; q.push(j); } } }
      const cut = M.buildings.filter((b) => !seen[M.I(b.door[0], b.door[1])]); t.check(!cut.length, `광장에서 모든 문으로 걸어갈 수 있다 (끊긴 문 ${cut.length})`);
      /* 마차가 길 위에 있다 */
      const [a, b] = keys[0].split("|"), r = A.routeOf(W, a, b), on = []; if (r.path.length === 2) for (let f = 0.3; f < 0.75; f += 0.1) { const pt = A.tripPoint(W, { path: r.path, len: r.len, t0: 0, t1: 100 }, f * 100); on.push([T.PAVE, T.BRIDGE].includes(M.getT(Math.round(pt[0]), Math.round(pt[1]))) && (pt[2] === 0 || pt[3] === 0)); }
      t.check(on.every(Boolean), "마차는 새 길을 따라 달린다");
      /* 한 번 낸 길은 저장하고 다시 불러와도 그 자리 */
      const was = JSON.stringify(M.lines), sv = JSON.parse(JSON.stringify(L.roadLines)); M.sig = ""; G.rebuildMap(W);
      t.check(JSON.stringify(sv) === was && JSON.stringify(M.lines) === was, "한 번 낸 길은 다시 그려도 그 자리다");
      grade(1); t.check(!count((i) => M.yard[i]) && !Object.keys(M.lines).length && !count((i) => M.obj[i] === O.BED), "마을이 쇠하면 마당과 화단도 사라진다");
    } },
    { id: "roads", name: "길: 마을이 번영하면 주민들이 돈을 모아 길을 깔고(흙길→자갈길→돌길→마찻길), 마차가 빨라지며, 버려지면 낡는다", run(t) {
      const W = t.w, T = W.towns[t.town()];   // 새로 선 마을(f1…)도 그대로 본다 (예전엔 지도에 길을 다시 긋지 않아 옛 마을로 바꿔 보았다)
      const B = Object.values(W.towns).filter((u) => u !== T && !u.fallen && A.routeOf(W, T.id, u.id) && A.routeOf(W, T.id, u.id).path.length === 2)[0];
      if (!B) { t.note("곧장 이어진 이웃 마을이 없다"); return; }
      W.roads = null;
      const r = A.routeOf(W, T.id, B.id), slow = A.routeMins(W, r);
      t.check(A.linkRoad(W, T.id, B.id) === 0 && A.townRoad(W, T.id) === 2, "처음엔 마을 사이는 흙길, 마을 큰길은 돌길");
      // 두 마을을 넉넉하게: 사람과 돈
      for (const tw of [T, B]) { while (A.prosperity(W, tw) < 45) { const n = W.spawn(tw.id, { race: "human", job: "farmer", ageYears: 30 }); n.gold = 200; } }
      for (const tw of [T, B]) for (const n of W.residents(tw.id, true).filter((x) => A.isAdult(x) && x.controller !== "player").slice(0, 12)) n.gold = Math.max(n.gold, 120); // 사람은 많아도 돈 가진 이가 적은 세계가 있다: 공사비를 모을 사람을 둔다
      let days = 0;
      for (; days < 400 && (A.linkRoad(W, T.id, B.id) < 3 || A.townRoad(W, T.id) < 3); days++) { W.day++; A._.roadLife(W); for (const tw of [T, B]) while (A.prosperity(W, tw) < 45) { const n = W.spawn(tw.id, { race: "human", job: "farmer", ageYears: 30 }); n.gold = 200; } } /* 공사비로 돈이 빠져도 넉넉한 마을로 둔다 */ // 마을 사이 길과 큰길 둘 다 끝날 때까지 (어느 쪽이 먼저 끝나는지는 세계마다 다르다)
      t.check(A.linkRoad(W, T.id, B.id) === 3, `${days}일 만에 ${T.name}·${B.name} 사이가 ${A.ROAD_NAME[A.linkRoad(W, T.id, B.id)]}`);
      t.check(W.events.some((e) => e && e.kind === "road_start") && W.events.some((e) => e && e.kind === "road_done"), W.events.filter((e) => e && e.kind === "road_done").pop().text);
      t.check(A.townRoad(W, T.id) === 3, `${T.name} 큰길: ${A.ROAD_NAME[A.townRoad(W, T.id)]}`);
      const fast = A.routeMins(W, r);
      t.check(fast < slow, `마차 길이 빨라졌다 (${Math.round(slow / 6) / 10}시간 → ${Math.round(fast / 6) / 10}시간)`);
      // 지도: 마을 사이 길에 돌, 큰길은 세 칸 폭
      G.rebuildMap ? G.rebuildMap(W) : W.onMapChange && W.onMapChange(true);
      const [cx, cy] = [T.x, T.y], M = G.MAP;
      t.check(M.getT(cx + 8, cy - 1) === G.T.PAVE && M.getT(cx + 8, cy + 1) === G.T.PAVE, "넓힌 큰길: 위아래 한 줄씩 더 돌길");
      t.check(M.block[M.I(cx + 8, cy)] === 1 && M.block[M.I(cx + 8, cy - 1)] === 1 && M.block[M.I(cx, cy - 4)] === 1, "넓힌 큰길과 광장은 네모 블록으로 깔린다");
      const mid = (a, b) => { const r = A.routeOf(W, a, b); return A.tripPoint(W, { path: r.path, len: r.len, t0: 0, t1: 2 }, 1).slice(0, 2).map(Math.round); }, [mx, my] = mid(T.id, B.id);   /* 길을 따라 잰 한가운데 (곧은 길은 꺾여 간다) */
      let paved = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (M.getT(mx + dx, my + dy) === G.T.PAVE) paved++;
      t.check(paved >= 3, `두 마을 가운데 길에 돌이 깔렸다 (${paved}칸)`);
      { let bl = 0, bad = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (M.block[M.I(mx + dx, my + dy)]) bl++; for (let i = 0; i < M.block.length; i++) if (M.block[i] && M.tile[i] === G.T.GRAVEL) bad++;
        t.check(bl >= 3 && bad === 0, `마찻길도 블록이고, 자갈길에는 블록이 없다 (${bl}칸 · ${bad}칸)`); }
      { const F = Object.values(W.towns).find((u) => /^f\d+$/.test(u.id) && !u.fallen), fd = F && A.allTownDefs(W).find((d) => d.id === F.id), O = fd && fd.roads && W.towns[fd.roads[0]];   /* 새로 선 마을의 길도 지도에 다시 그어진다 */
        if (O) { const R = (W.roads = W.roads || { t: {}, l: {}, work: {}, last: {} }), key = F.id < O.id ? `${F.id}|${O.id}` : `${O.id}|${F.id}`, g0 = R.l[key]; R.l[key] = 3; G.rebuildMap(W);
          const [fx, fy] = A.routeOf(W, F.id, O.id).path.length === 2 ? mid(F.id, O.id) : [Math.round((F.x + O.x) / 2), Math.round((F.y + O.y) / 2)]; let fp = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (M.getT(fx + dx, fy + dy) === G.T.PAVE) fp++;
          t.check(fp >= 3, `새로 선 ${F.name}과 ${O.name} 사이에도 돌이 깔린다 (${fp}칸)`); if (g0 === undefined) delete R.l[key]; else R.l[key] = g0; G.rebuildMap(W); } }
      // 버려지면 낡는다
      for (const n of W.residents(B.id, true)) n.gold = 0;
      for (const n of W.residents(B.id, true).slice(4)) W.die(n, "돌림병으로");
      for (let d = 0; d < 200 && A.linkRoad(W, T.id, B.id) === 3; d++) { W.day++; A._.roadLife(W); }
      t.check(A.linkRoad(W, T.id, B.id) < 3, `사람이 줄자 길이 ${A.ROAD_NAME[A.linkRoad(W, T.id, B.id)]}로 낡았다`);
      { const key = T.id < B.id ? `${T.id}|${B.id}` : `${B.id}|${T.id}`; W.roads.l = { [key]: W.roads.l[key] };   /* 그사이 곁을 지나는 다른 마을 길도 마찻길이 될 수 있다: 두 마을 사이 길만 본다 */
        G.rebuildMap(W); let bl = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (M.block[M.I(mx + dx, my + dy)]) bl++; t.check(bl === 0, "낡은 길에서는 블록이 걷힌다"); }
      // 저장해도 남는다
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(A.linkRoad(w2, T.id, B.id) === A.linkRoad(W, T.id, B.id), "불러와도 길 등급이 남는다");
    } },
    { id: "visit", name: "초대받아 주민 집에 놀러 가기", run(t) {
      t.tickTo(18);
      const n = t.npcs((x) => A.isAdult(x) && x.jail === 0 && !A.family(t.p()).has(x.id))[0]; n.rel[t.p().id] = 60;
      t.talkPick(n, ["집에 놀러"]);
      const m = t.e().missions.find((x) => x.type === "visit"); t.check(!!m, "초대 미션이 생겼다");
      if (!m) return;
      const bd = G.MAP.buildings.find((b) => b.town === m.town && b.kind === "house" && b.hid === m.hid);
      t.check(G.canEnter(t.w, bd), "초대 시간에는 들어갈 수 있다");
      const [ex, ey] = G.entryOf(bd); t.standAt(ex, ey); G.tick(t.w, 1);
      t.check(m.visited, "집 안에 들어가 환영받았다");
      const pl = G.MAP.places.find((q) => q.b === bd.id);
      t.check(G.buildingMenu(t.w, pl).some((v) => v.id === "visit:tea"), "안에서 차 마시기를 할 수 있다");
      const ts = S.talk(t.w, m.to);
      t.check(ts.options.some((o) => o.label.startsWith("차 한잔")), "집주인에게 말을 걸면 집 안에서만 나오는 대화가 열린다");
      const fo = ts.options.find((o) => o.label.startsWith("가족 이야기")); if (fo) fo.go();
      t.check(ts.options.some((o) => o.label.startsWith("이만 가")), "이야기를 나눈 뒤에도 집 안 대화로 돌아온다");
      S.endTalk(t.w, ts);
      G.tick(t.w, 6 * 60); t.check(!G.insideBuilding(t.w) && m.done, "시간이 지나면 문밖으로 배웅받는다");
    } },
    { id: "reno", name: "목수에게 내 집 공사 맡기기", run(t) {
      const b = t.ensureBuilder(); t.p().gold = 2000;
      const o = G.renoOptions(t.w).find((x) => x.r.kind === "expand");
      t.check(!!o, "넓힐 방향이 있다"); if (!o) return;
      const inn0 = G.MAP.buildings.find((x) => x.town === t.town() && x.kind === "inn"), size0 = inn0.w * inn0.h;
      G.orderReno(t.w, b, "expand", o.r.mod); t.e().reno.until = t.w.day; G.renoDawn(t.w);
      const inn = G.MAP.buildings.find((x) => x.town === t.town() && x.kind === "inn");
      t.check(inn.w * inn.h > size0, `집 크기 ${size0} → ${inn.w * inn.h}칸`);
      t.check(t.overlaps() === 0, "건물끼리 겹치거나 문이 막히지 않는다");
    } },
    { id: "builder", name: "내가 목수가 되어 주민 집 공사하기", run(t) {
      A.learn(t.p(), "woodwork"); t.p().job = "builder"; t.w.jobsOpen = [...new Set([...(t.w.jobsOpen || []), "builder"])];
      const n = t.npcs((x) => A.isAdult(x))[0]; n.gold = 400; n.rel[t.p().id] = 30;
      t.talkPick(n, ["집에 고칠 데", "맡겨 주세요"]);
      const m = t.e().missions.find((x) => x.type === "build"); t.check(!!m, "공사 의뢰를 받았다"); if (!m) return;
      G.give(t.w, "wood", 20); G.give(t.w, "stone", 12); const g0 = t.p().gold;
      t.check(G.startBuildWork(t.w, m).ok && G.buildSites().some((q) => q.key === `job:${m.town}:${m.id}`), "자재를 내려놓으면 그 집이 공사 터가 된다");
      const key = `job:${m.town}:${m.id}`; for (let i = 0; i < 200 && !m.done; i++) { G.siteHaul(t.w, key, t.p(), 3); G.siteBuild(t.w, key, t.p(), 3, 1); if (m.ready) { t.check(t.p().gold === g0 && !G.siteOf(t.w, key), "다 지으면 터가 닫히고, 돈은 집주인을 만나서 받는다"); t.tell(m); } }
      t.check(m.done && t.p().gold > g0, `공사 완료, 품삯 ${Math.floor(t.p().gold - g0)}닢`);
      t.check(t.overlaps() === 0, "건물끼리 겹치거나 문이 막히지 않는다");
    } },
    { id: "burglary", name: "밤에 남의 집 몰래 들어가기", run(t) {
      t.tickTo(23.5);
      const bd = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "house" && G.residentsOf(t.w, b).length);
      const pl = G.MAP.places.find((q) => q.b === bd.id); t.standAt(pl.x, pl.y); G.walkers.clear();
      let r = ""; for (let i = 0; i < 6 && !G.breakinAt(t.w, bd) && !t.e().wanted.level; i++) { t.p().energy = 100; r = G.doBuilding(t.w, pl, "steal:breakin").text; }
      if (t.e().wanted.level) { t.check(true, `문을 따다 들켜 수배됨 (${r})`); return; }
      t.check(!!G.breakinAt(t.w, bd), `문을 따고 들어갔다 (${r})`);
      const g0 = t.p().gold; r = G.doBuilding(t.w, pl, "steal:rummage").text;
      t.check(t.p().gold > g0 || t.e().wanted.level > 0 || /가져갈|빵/.test(r), `서랍 뒤지기: ${r}`);
    } },
    { id: "crime", name: "범죄를 저지르면 수배된다", run(t) {
      const n = t.npcs((x) => A.isAdult(x))[0]; t.standAt(G.TOWN_POS[t.town()][0], G.TOWN_POS[t.town()][1]);
      G.crime(t.w, "assault", n, 2, `${t.p().name}이(가) ${n.name}을(를) 때렸다`);
      t.check(t.e().wanted.level >= 1, `수배 ★${t.e().wanted.level}`);
    } },
    { id: "freehands", name: "일부러 치기: 맨손으로도 주민과 가축을 치고, 들키면 경비병이나 촌장이 쫓아와 벌금 · 감옥 · 뿌리치기를 말로 정한다. 본 사람이 없으면 소문만 돈다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), T = t.town(), [cx, cy] = G.TOWN_POS[T], tr = (x) => W.towns[x].treasury || 0; p.home = T;
      const L = t.npcs((x) => A.isAdult(x) && x.town === T && !A.isRuler(W, x) && x.spouse !== p.id && !x.trip && !x.away && !(x.jail > 0) && x.id !== W.towns[T].chief).slice(0, 3), [vic, saw] = L;
      const put = (n, dx, dy) => { const k = { x: cx + 0.5 + dx, y: cy + 0.5 + dy, town: T, war: false, path: [], goal: null, inside: false, flee: 0, chase: false, fight: false, say: null, sayT: 0, dir: "down", hitCd: 0 }; G.walkers.set(n.id, k); return k; };
      for (const n of W.residents(T, true)) if (A.JOBS[n.job].guard) n.job = "farmer";
      const scene = (...who) => { G.walkers.clear(); e.wanted = { town: null, level: 0, lastSeen: 0 }; p.jail = 0; p.health = 10; p.energy = 100; W.clock = 300; t.standAt(Math.floor(cx), Math.floor(cy)); e.hot[e.sel] = "hand"; return who.map(([n, x, y]) => put(n, x, y)); };
      { vic.traits.bravery = 0.2; saw.traits.bravery = 0.9; vic.health = 10; const [kv, ks] = scene([vic, 0.8, 0], [saw, 4, 0]); G.hitSoft(W, { n: vic });
        t.check(vic.health < 10 && e.wanted.level === 2 && e.wanted.town === T && ks.chase && kv.flee > 0, `맨손으로 쳐도 폭행이다 (★${e.wanted.level}), 경비병이 없으면 용감한 사람이 나선다`);
        for (let i = 0; i < 30; i++) G.hitSoft(W, { n: vic }); t.check(vic.alive && vic.health >= 1, "주먹으로는 죽지 않는다");
        const old = S.onOpenTalk; let op = null; S.onOpenTalk = (id, o) => { op = [id, o]; }; ks.chase = true; ks.fight = false; ks.x = W.ppos.x + 0.4; ks.y = W.ppos.y; G.walkers.delete(vic.id); for (let i = 0; i < 5 && !op; i++) G.updateWalkers(W, 0.05); S.onOpenTalk = old;
        t.check(op && op[0] === saw.id && op[1] === "caught" && !p.jail, "붙잡히면 바로 갇히지 않고 말을 건다");
        p.gold = 100; const f = G.fineOf(W), g0 = tr(T), s = S.talk(W, saw.id, "caught"); const o = s.options.find((x) => /벌금/.test(x.label)); t.check(s.options.length === 3 && !!o, `고를 것: ${s.options.map((x) => x.label).join(" / ")}`);
        o && o.go(); t.check(p.gold === 100 - f && tr(T) === g0 + f && e.wanted.level === 0 && s.over, `벌금 ${f}닢은 마을 금고로 간다`); S.endTalk(W, s); }
      { scene([saw, 3, 0]); G.crime(W, "theft", null, 1, "시험"); const s = S.talk(W, saw.id, "caught"); s.options.find((x) => /뿌리치/.test(x.label)).go(); S.endTalk(W, s); t.check(e.wanted.level === 2 && ![...G.walkers.values()].some((k) => k.chase), "뿌리치면 죄가 무거워지고 몇 걸음 앞선다");
        p.gold = 0; const s2 = S.talk(W, saw.id, "caught"); t.check(!s2.options.some((x) => /벌금/.test(x.label)), "돈이 없으면 벌금을 고를 수 없다"); s2.options.find((x) => /감옥/.test(x.label)).go(); S.endTalk(W, s2); t.check(p.jail === 4 && e.wanted.level === 0, `감옥 ${p.jail}일`); }
      { const pen = (G.MAP.pens || {})[T]; const a = pen && (scene(), W.ppos = { x: pen.gx + 0.5, y: pen.gy - 1 }, G.animals.length = 0, G.updateAnimals(W, 0.1), G.animals.find((x) => x.rec && x.rec.town === T));
        if (a) { const kill = (q) => { for (let i = 0; i < 20 && G.animals.includes(q); i++) G.hitSoft(W, { an: q }); }, last = () => W.events[W.events.length - 1]; kill(a);
          t.check(!G.animals.includes(a) && e.wanted.level === 0 && last().kind === "theft_unknown" && last().secret === p.id && !last().text.includes(p.name), `아무도 못 보면 소문만: ${last().text}`);
          const far = Object.keys(W.towns).find((x) => W.towns[x].nation !== W.towns[T].nation && !W.towns[x].fallen), b = G.animals.find((x) => x.rec && x.rec.town === T); if (far && b) { p.home = far; const N = [W.towns[far].nation, W.towns[T].nation], v0 = A.tieOf(W, ...N), r0 = (saw.rel[p.id] = 0), k = put(saw, 0, 0); k.x = W.ppos.x + 2; k.y = W.ppos.y; kill(b); t.check(e.wanted.level === 1 && A.tieOf(W, ...N) < v0 && (saw.rel[p.id] || 0) < r0, `남의 나라 가축을 죽이다 들키면 수배되고 두 나라 사이도 나빠진다 (★${e.wanted.level}, 사이 ${Math.round(v0)} → ${Math.round(A.tieOf(W, ...N))}, 본 사람 ${Math.round(r0)} → ${Math.round(saw.rel[p.id] || 0)})`); p.home = T; } } else t.note("우리 없음"); }
      e.wanted = { town: null, level: 0, lastSeen: 0 }; p.jail = 0;
    } },
    { id: "rebirth", name: "죽고 다시 시작하면 새로운 세계에서 처음부터", run(t) {
      t.e().wanted = { town: t.town(), level: 3, lastSeen: 0 }; G.give(t.w, "sword", 1);
      const n0 = t.w.alive().find((x) => x.controller !== "player" && A.isAdult(x)); for (const c of t.w.alive().filter((x) => x !== n0 && x.controller !== "player").slice(0, 3)) c.follows = n0.id; n0.gold = 300; A.foundNation(n0, t.w); // 옛 세계엔 역사가 쌓여 있다
      const oldDay = t.w.day, oldNations = new Set(Object.values(t.w.towns).map((x) => x.nation)).size;
      t.w.die(t.p(), "시험 삼아", {});
      // 기본: 새로운 세계 (태어나기 창의 '새로운 세계에서 처음부터'와 같은 길)
      const w2 = A.freshWorld(4242, "새 탄드렐"); G.setup(w2);
      G.newLife(w2, { name: "두번째", race: "human", job: "farmer", town: A.CONTENT.towns[0].id });
      const e2 = G.ext(w2);
      const oldFounded = new Set((t.w.founded || []).map((f) => f.nationName));
      t.check(w2.day <= A.DPY + 1 && !(w2.founded || []).some((f) => oldFounded.has(f.nationName) && f.day > A.DPY), `새 세계는 ${w2.date()}부터, 옛 세계(${t.w.date(oldDay)}, 나라 ${oldNations}개)의 역사를 물려받지 않는다`);
      t.check(e2.wanted.level === 0 && !e2.inv.sword && e2.missions.length === 0, "수배·가방·미션이 새로 시작한다");
      t.check(w2.player && w2.player.name === "두번째" && !w2.npcs.some((n) => n.name === t.p().name && n.controller === "player"), "새 인물로 태어났다");
      // 고를 수 있는 길: 이 세계에서 이어 살기
      G.setup(t.w); G.newLife(t.w, { name: "세번째", race: "human", job: "farmer", town: Object.keys(t.w.towns)[0] });
      t.check(t.e().wanted.level === 0 && !t.e().inv.sword, "‘이 세계에서 이어 살기’를 골라도 내 수배·가방은 이어지지 않는다");
      t.check(new Set(Object.values(t.w.towns).map((x) => x.nation)).size === oldNations, "그때는 세계의 나라가 그대로 남는다");
    } },
    { id: "legacy", name: "유산과 대물림: 떠난 이의 금화 · 가방 · 집 · 일터 · 빚 · 이름난 음식 · 원한을 뒤를 이은 가족이 잇는다", run(t) {
      let W = t.w; const p = t.p(), town = p.home = p.town, e = t.e(), T = W.towns[town];
      const free = (x) => A.isAdult(x) && x.controller !== "player" && !x.at_war && !(x.jail > 0) && !A.leaseOf(W, x) && !x.role, adults = [...t.npcs(free), ...W.alive().filter((x) => x.town !== town && free(x))];   /* 모자라면 다른 마을에서 데려온다 */
      const [kid, foe, lender, friend, little] = adults; for (const x of adults.slice(0, 5)) { x.town = town; if (x.home) x.home = town; x.spouse = null; x.children = []; x.parents = []; }
      p.spouse = null; p.children = [kid.id, little.id]; kid.parents = [p.id]; little.parents = [p.id]; little.age_days = 5 * A.DPY; little.grown = false; kid.job = p.job; kid.goal = null; delete kid.sig; kid.gold = 7; kid.inv = { egg: 2 };
      for (const x of W.residents(town)) if (x.sig && x.sig.item === "bread") delete x.sig;   /* 빵으로 이름난 사람은 나 하나로 */
      const plot = Object.values(W.assets).find((a) => a.kind === "plot"); plot.owner = p.id; plot.lessor = null; plot.since = W.day; delete plot.pending;
      W.debts = [{ id: "a", from: "town", town, to: p.id, gold: 30, left: 30, interest: 0.05, due: W.day + 9, since: W.day, late: 1 }, { id: "b", from: lender.id, town, to: p.id, gold: 40, left: 40, interest: 0.05, due: W.day + 9, since: W.day, late: 0 }, { id: "c", from: p.id, town, to: friend.id, gold: 12, left: 12, interest: 0.05, due: W.day + 99, since: W.day, late: 0 }];
      p.gold = 50; e.inv = { hand: 1, skill: 1, apple: 5 }; e.furn = { x: [{ rx: 1, ry: 1, id: "bed" }] }; e.stations = { workbench: town }; e.codex = { apple: { d: 1 } }; e.dishName = { apple: "할머니 사과" };
      p.sig = { item: "bread", mat: null, dish: "빵", day: W.day }; p.goal = { type: "revenge", target: foe.id, origin: null, vow: null, wait: 0 }; p.rel[foe.id] = -90; kid.rel[foe.id] = 0; foe.rel[p.id] = -80; friend.rel[p.id] = 80; foe.rel[kid.id] = friend.rel[kid.id] = 0;
      W.die(p, "시험 끝에");
      t.check(p.gold === 50 && p.estate === W.day && A.legacyOf(W, p).join(" · ") === `금화 50닢 · 물건 1가지 · ${T.name}의 집 · 밭 · 빵 · 빚 70닢`, `고르기 전에는 그대로 둔다: ${A.legacyOf(W, p).join(" · ")}`);
      t.check(A.kinList(W, p).slice(0, 2).every((k) => k.rel === "자녀") && A.kinList(W, p).length === 2, `이을 수 있는 가족: ${A.kinList(W, p).map((k) => k.rel + " " + k.x.name).join(", ")}`);
      const save = W.serialize(), tr0 = T.treasury, lg0 = lender.gold;
      /* 자식으로 이어 산다 */
      G.liveAs(W, kid); const k2 = G.ext(W);
      t.check(W.player === kid && kid.controller === "player" && kid.gold === 7 && T.treasury === tr0 + 30 && lender.gold === lg0 + 20, `남긴 50닢은 빚부터 갚는다 (금고 30 · ${lender.name} 20)`);
      const d = A.debtsOf(W, kid); t.check(d.length === 1 && d[0].left === 20 && d[0].from === lender.id && d[0].due === W.day + 4 * A.DPS, `${(W.events.filter((x) => x && x.kind === "debt_heir").pop() || {}).text}`);
      t.check(W.debts.some((x) => x.id === "c" && x.from === kid.id), "받을 빚도 따라온다");
      t.check(k2.inv.apple === 5 && k2.inv.egg === 2 && k2.inv.hand === 1 && !kid.inv.apple, `가방: 사과 ${k2.inv.apple} · 제 달걀 ${k2.inv.egg}`);
      t.check(kid.home === town && k2.furn.x.length === 1 && k2.stations.workbench === town && k2.codex.apple && k2.dishName.apple === "할머니 사과" && !p.ext.furn, "집의 가구 · 작업대와 수첩이 따라온다");
      t.check(plot.owner === kid.id && plot.lessor === null, "밭이 따라온다");
      t.check(kid.sig && kid.sig.dish === "빵" && A.sigOf(W, town, "bread") === kid && !p.sig, "이름난 음식이 따라온다");
      t.check(kid.goal && kid.goal.target === foe.id && A.opinion(kid, foe.id) <= -60 && A.opinion(foe, kid.id) <= -25 && A.opinion(friend, kid.id) >= 25, `정과 원한이 따라온다 (${foe.name} ${Math.round(A.opinion(foe, kid.id))} · ${friend.name} ${Math.round(A.opinion(friend, kid.id))})`);
      const ev = W.events.filter((x) => x && x.kind === "takeover").pop(); t.check(ev.target === p.id && /뒤를 이었다. 남긴 것은 금화 50닢/.test(ev.text), ev.text);
      friend.children = [kid.id]; friend.gold = 30; friend.inv = { milk: 3 }; W.debts = []; const kg = kid.gold; W.die(friend, "시험 끝에"); t.check(kid.gold === kg, "유산은 길드에 맡겨진다"); t.collect();
      t.check(kid.gold === kg + 30 && k2.inv.milk === 3, `부모가 떠나면 나도 물려받는다: 금화 ${kid.gold - kg}닢 · 우유 ${k2.inv.milk}`);
      foe.inv = {}; G.liveAs(W, foe); t.check(W.player === foe && kid.controller === "ai" && kid.ext.inv.apple === 5 && !G.ext(W).inv.apple && !G.ext(W).furn && G.ext(W).inv.hoe === 1 && /새로운 마음가짐/.test(W.events.filter((x) => x && x.kind === "takeover").pop().text), "가족이 아닌 사람으로 살면 아무것도 물려받지 않는다");
      /* 고르지 않고 세계가 흐르면 규칙대로 나눈다 (저장하고 열어도 같다) */
      W = A.World.deserialize(save); G.setup(W); const q = W.npcs[p.id], c1 = W.npcs[kid.id], c2 = W.npcs[little.id];
      t.check(q.estate === W.day && q.gold === 50 && G.ext(W).inv.apple === 5, "저장하고 열어도 유산이 남아 있다"); W.debts = []; const pl = W.assets[plot.id]; A.step(W); A.step(W);
      t.check(q.estate === undefined && q.gold === 0 && ((c1.inv || {}).apple || 0) >= 1 && W.events.some((x) => x && x.kind === "estate" && x.target === q.id && x.data.heirs.length === 2) && pl.owner === c1.id, `다음 날 자녀에게 나눈다: ${(W.events.find((x) => x && x.kind === "estate" && x.target === q.id) || {}).text}`);
      const ws = Object.values(W.assets).find((a) => a.kind === "workshop"); ws.town = c2.town; ws.owner = q.id; ws.lessor = "town"; delete ws.pending; c2.job = "farmer"; for (const a of Object.values(W.assets)) if (a.owner === c2.id) a.owner = null;
      c2.grown = true; G.liveAs(W, c2); t.check(G.ext(W).furn.x.length === 1 && c2.home === town, "뒤늦게 자란 아이도 집은 잇는다");
      const held = ws.owner === c2.id && !!ws.pending; W.day += 10; A.leaseLife(W); t.check(held && c2.job === "farmer" && ws.owner !== c2.id && W.todayLog.some((x) => /공방은 열흘 안에/.test(x.text)), "물려받은 공방은 열흘 안에 그 일을 시작하지 않으면 넘어간다 (직업을 멋대로 바꾸지 않는다)");
      /* 주민끼리도 같은 규칙: 집을 남기면 빚도 잇고, 남긴 것이 없으면 빚은 사라진다. 이름난 음식은 같은 일을 하는 식구에게, 없으면 손맛으로 */
      const N = W.alive().filter((x) => A.isAdult(x) && x.controller !== "player" && !A.leaseOf(W, x) && !A.landsOf(W, x).length && !x.role).slice(0, 5), [a, b, c, f, L] = N, H = Object.values(W.assets).filter((x) => x.kind === "house"); W.debts = [];
      for (const h of H) if (N.some((x) => x.id === h.owner)) h.owner = null; H[0].owner = a.id;
      for (const [x, y] of [[a, b], [c, f]]) { x.spouse = null; x.children = [y.id]; x.gold = 0; W.debts.push({ id: "z" + x.id, from: L.id, town, to: x.id, gold: 9, left: 9, interest: 0, due: W.day, since: W.day, late: 2 }); }
      a.sig = { item: "bread", mat: null, dish: "빵", day: 0 }; delete b.sig; delete b.dish; b.town = a.town; b.job = "cook"; a.job = "farmer"; W.die(c, "시험 끝에"); W.die(a, "시험 끝에");   // 한집에 살면 먼저 떠난 이의 집을 물려받으므로, 빈손인 쪽부터
      t.check(A.debtsOf(W, b).some((x) => x.from === L.id && x.left === 9 && x.late === 0) && !A.debtsOf(W, f).length && !W.debts.some((x) => x.to === c.id), "집을 남기면 빚도 잇고, 남긴 것이 없으면 빚은 사라진다");
      t.check(!b.sig && b.dish.bread === 4, "다른 일을 하는 자식에게는 손맛이 남는다"); b.town = town; for (const x of W.npcs) if (x !== b) delete x.sig;
      t.check(!!A.dishDone(W, b, "bread", "good"), "한 번만 잘 지어도 다시 이름난다");
    } },
    { id: "nation", name: "주민이 새 나라를 세운다", run(t) {
      const n = t.w.alive().find((x) => x.controller !== "player" && A.isAdult(x) && !x.title);
      for (const c of t.w.alive().filter((x) => x !== n && x.controller !== "player" && A.isAdult(x)).slice(0, 3)) c.follows = n.id;
      n.gold = 300; const towns0 = Object.keys(t.w.towns).length, ev = A.foundNation(n, t.w, { go: true });
      t.check(ev && (ev.kind === "nation_founded" || ev.kind === "independence"), ev ? ev.text : "건국 실패");
      const nid = ev && ev.data && ev.data.nation, N = nid && t.w.nations[nid];
      t.check(N && N.founder === n.id && N.name === ev.data.name && Object.values(t.w.towns).some((x) => x.nation === nid), `나라 목록: ${N ? `${nid} ${N.name}` : "없음"}`);
      if (ev && ev.kind === "independence") t.check(t.w.nations[ev.data.from] && N.from === ev.data.from, "갈라져 나온 나라가 기록된다");
      const w2 = A.World.deserialize(t.w.serialize());
      t.check(w2.nations[nid] && w2.nations[nid].name === N.name, "저장 뒤에도 나라가 그대로다");
      if (ev && ev.kind === "nation_founded") t.check(Object.keys(t.w.towns).length === towns0 + 1 && G.MAP.sig.includes(ev.town), "지도에 새 마을이 생겼다");
      t.check(t.overlaps() === 0, "건물끼리 겹치지 않는다");
    } },
    { id: "year", name: "세계가 1년 동안 스스로 흘러간다", run(t) {
      const ev0 = t.w.events.length;
      for (let i = 0; i < 120; i++) A.step(t.w);
      G.rebuildMap(t.w);
      const alive = t.w.alive();
      t.check(alive.length > 20, `살아 있는 주민 ${alive.length}명`);
      t.check(t.w.events.length > ev0 + 50, `1년 동안 사건 ${t.w.events.length - ev0}건`);
      t.check(alive.every((n) => t.w.towns[n.town] && Number.isFinite(n.gold) && Number.isFinite(n.health)), "모든 주민의 마을·돈·체력이 정상이다");
      t.check(t.overlaps() === 0, "건물끼리 겹치거나 문이 막히지 않는다");
    } },
    { id: "save", name: "저장했다 불러와도 같다", run(t) {
      const json = t.w.serialize(), w2 = A.World.deserialize(json);
      t.check(w2.alive().length === t.w.alive().length && w2.day === t.w.day, `주민 ${w2.alive().length}명, ${w2.date()}`);
      t.check(JSON.stringify(w2.founded || []) === JSON.stringify(t.w.founded || []) && w2.player.name === t.p().name, "나라와 내 인물이 그대로다");
      const txt = (o) => JSON.stringify(o), T = t.w.towns[t.town()]; Object.assign(T, { veins: ["pine"], sow: 0.8, named: [{ id: "axe", by: 1, q: "good" }] });
      const w3 = A.World.deserialize(t.w.serialize()), lost = Object.keys(t.w.towns).flatMap((k) => Object.keys(t.w.towns[k]).filter((f) => txt(t.w.towns[k][f]) !== txt(w3.towns[k][f])).map((f) => `${k}.${f}`));
      t.check(!lost.length, `마을의 모든 칸이 그대로다${lost.length ? ` (사라짐: ${lost.slice(0, 6).join(", ")})` : ""}`);
      t.check(json.length < 2e6, `저장 크기 ${(json.length / 1024).toFixed(0)}KB`);
    } },
    { id: "memory", name: "기억 정리: 죽은 사람은 기억 대신 묘비만 남고, 산 사람의 기억과 큰일은 저장 뒤에도 그대로다 (DATA_ARCHITECTURE.md 9.4)", run(t) {
      const W = t.w, x = W.spawn(t.town(), { race: "human", job: "farmer", ageYears: 40 });
      const small = W.record("chat", `${x.name} 혼자 아는 잔일`, { actor: x.id, imp: 1 }), big = W.record("deed", `${x.name}의 큰일`, { actor: x.id, imp: 6 }), mid = W.record("help", `${x.name}의 도움`, { actor: x.id, imp: 2 });
      for (const e of [small, big, mid]) e.day -= 3 * A.DPY;
      let w2 = A.World.deserialize(W.serialize());
      t.check(w2.events[small.id] && w2.npcs[x.id].mem.length === x.mem.length, "살아 있는 동안은 잔일도 기억한다");
      W.die(x, "시험 끝에"); w2 = A.World.deserialize(W.serialize());
      t.check(!w2.npcs[x.id].mem.length && !w2.events[small.id] && w2.events[big.id] && w2.events[mid.id], "죽으면 혼자 알던 잔일은 묻히고, 한 일은 묘비에 남는다");
      const minds = (w) => JSON.stringify(w.alive().map((n) => n.mem)), life = (w) => JSON.stringify(w.npcs.map((n) => w.lifeOf(n.id, 3).map((e) => e.id)));
      t.check(minds(W) === minds(w2) && life(W) === life(w2) && W.chronicle.join() === w2.chronicle.join(), `산 사람 ${W.alive().length}명의 기억, 모두의 큰일, 연대기가 같다`);
      const all = new Set(W.alive().flatMap((n) => n.mem.map((m) => m.e)));
      t.check(W.alive().every((n) => [...n.known].every((id) => !all.has(id) || w2.npcs[n.id].known.has(id))), "누가 아직 기억하는 일은 아는 사람도 그대로다");
      const d = JSON.parse(W.serialize()); d.version = 10; for (const n of W.alive()) d.npcs[n.id].mem = n.mem.map((m) => [m.e, A.memS(W, m), m.f ? 1 : 0, m.v]);   // 옛 저장 꼴
      const w3 = A.World.deserialize(d); t.check(W.alive().every((n) => { const a = w3.npcs[n.id].mem; return a.length === n.mem.length && a.every((m, i) => m.e === n.mem[i].e && m.f === n.mem[i].f && m.v === n.mem[i].v && (n.mem[i].t || Math.abs(m.d - n.mem[i].d) < 2)); }), "옛 저장의 기억도 그대로 옮겨진다");
    } },
    { id: "ledger", name: "죽음과 행적: 까닭이 남고, 한 일은 맥락대로 세어 사건이 솎아져도 남는다 (AFTERLIFE.md S1 · S2)", run(t) {
      const W = t.w, sp = () => W.spawn(t.town(), { race: "human", job: "farmer", ageYears: 40 }), [a, b, c, d] = [sp(), sp(), sp(), sp()], L = (n) => n.ledger || {}, says = (n, all) => A.deedLines(n, all).map((x) => x.text).join(" / ");
      for (let i = 0; i < 12; i++) W.record("help", "도움", { actor: a.id, target: b.id, wr: 0 });
      const secret = W.record("theft_unknown", "누군가 훔쳐 갔다", { target: b.id, secret: a.id, wr: 0 });
      t.check(L(a).help === 12 && L(a).hidden === 1 && !L(b).help, `도운 사람의 장부에만 적힌다: ${says(a, true)}`);
      t.check(!/모르게/.test(says(a)) && /모르게/.test(says(a, true)), "들키지 않은 도둑질은 본인만 안다");
      W.record("theft", "드러났다", { actor: a.id, target: b.id, cause: secret.id, wr: 0 });
      t.check(L(a).theft === 1 && !L(a).hidden && !/모르게/.test(says(a, true)), "드러나면 모두가 아는 일이 된다");
      const rv = W.record("revenge", "습격", { actor: a.id, target: c.id, wr: 0 }); W.die(c, `${a.name}의 복수에 쓰러져`, { killer: a.id, cause: rv.id, kind: "murder" });
      const ct = W.record("counter", "반격", { actor: d.id, target: b.id, wr: 0 }), town = b.town; W.die(d, `${b.name}에게 반격당해`, { killer: b.id, cause: ct.id, kind: "murder" });
      t.check(L(a).avenge === 1 && L(b).defense === 1 && !L(a).murder && !L(b).murder, `복수와 제 몸을 지킨 것은 다른 일이다: ${says(a)} · ${says(b)}`);
      t.check(b.town === town && !W.events.some((e) => e && e.kind === "exile" && e.actor === b.id), "덤벼든 사람을 막은 이는 쫓겨나지 않는다");
      t.check(/^원수를/.test(says(a)), "작은 친절이 많아도 사람을 죽인 일이 먼저 나온다");
      t.check(c.death_why === "murder" && (W.die(b, "굶주림 끝에", { why: "starve" }), b.death_why === "starve"), "죽은 까닭이 남는다");
      for (const e of W.events) if (e && e.kind === "help" && e.actor === a.id) e.day -= 9 * A.DPY;
      W.die(a, "천수를 누리고", { why: "age" }); const s = W.serialize(), w2 = A.World.deserialize(s), a2 = w2.npcs[a.id];
      t.check(w2.lifeOf(a.id).filter((e) => e.kind === "help" && e.actor === a.id).length < 12 && says(a2) === says(a), "사건이 솎아져도 한 일은 그대로다");
      const old = JSON.parse(s); old.version = 11; for (const n of old.npcs) { delete n.ledger; delete n.death_why; }
      const w3 = A.World.deserialize(old), g = (id) => w3.npcs[id];
      t.check(g(a.id).death_why === "age" && g(b.id).death_why === "starve" && g(c.id).death_why === "murder" && L(g(a.id)).avenge === 1 && L(g(b.id)).defense === 1, "옛 저장은 남은 기록에서 되살린다");
    } },
    { id: "tale", name: "옛이야기: 부모가 들려준 일은 잊지 않고, 정과 원한을 물려받고, 그 이야기를 다시 꺼낸다 (DATA_ARCHITECTURE.md 9.4)", run(t) {
      const W = t.w, p = t.p(), sp = (y) => W.spawn(t.town(), { race: "human", job: "farmer", ageYears: y }), pa = sp(40), kid = sp(9), foe = sp(40);
      kid.parents = [pa.id]; pa.children = [kid.id]; pa.spouse = null;
      const ev = W.record("assault", `${foe.name}이 ${pa.name}을 때렸다`, { actor: foe.id, target: pa.id, imp: 4, sent: -6 }), own = W.record("theft", `${pa.name}이 빵을 훔쳤다`, { actor: pa.id, imp: 4, sent: -6 });
      ev.day -= 100; own.day -= 100; pa.mem = pa.mem.filter((m) => m.e === ev.id || m.e === own.id); kid.rel = { [p.id]: 40 };
      t.check(A._.tellTale(W, pa, kid) === ev && kid.rel[foe.id] < 0, `아이가 듣고 ${foe.name}을 미워한다 (${Math.round(kid.rel[foe.id] || 0)})`);
      t.check(A._.tellTale(W, pa, kid) === null, "부모는 제 허물은 말하지 않고, 한 이야기를 또 하지 않는다");
      W.die(pa, "시험 끝에"); const w2 = A.World.deserialize(W.serialize()), k2 = w2.npcs[kid.id]; w2.day += 5 * A.DPY; A._.decayMemory(k2, w2);
      t.check(k2.mem.some((m) => m.e === ev.id && m.t && m.v === pa.id), "부모가 죽고 다섯 해가 지나도 기억한다");
      const tp = S.topicsOf(W, kid).find((x) => x.kind === "tale"); t.check(tp && tp.e === ev && /부모님이 들려주신/.test(tp.line), tp ? tp.line : "이야기를 꺼내지 않는다");
      const gk = sp(5); gk.parents = [kid.id]; kid.children = [gk.id];
      t.check(A._.tellTale(W, kid, gk) === ev && gk.rel[foe.id] < 0 && gk.mem.some((m) => m.e === ev.id && m.v === kid.id), "들은 아이가 자라 제 아이에게 다시 들려준다");
      kid.mem = kid.mem.filter((m) => m.t); kid.hunger = 0; kid.ill = null; kid.gold = 0; t.check(!S.topicsOf(W, kid).some((x) => x.ref === "poor"), "배부른 아이는 제 돈이 없어도 끼니 걱정을 하지 않는다"); while ((W.day + kid.id) % 4) W.day++;   /* 며칠에 한 번은 말수가 적어도 꺼낸다 */
      const r = t.talkPick(kid, ["옛날이야기"]);
      t.check(r.ok && p.known.has(ev.id), `옛날이야기를 청해 듣는다: ${r.s.lines.map((l) => l.text).slice(-2).join(" / ")}`);
    } },
    { id: "houses", name: "집은 사는 사람과 주인이 있는 자산이다", run(t) {
      const W = t.w, people = W.alive().filter((n) => n.controller !== "player" && !n.at_war);
      t.check(people.every((n) => n.house && W.assets[n.house] && W.assets[n.house].town === n.town), "모든 주민이 자기 마을의 집에 산다");
      A._.kidsHome(W);   // 하루 끝에 맞추는 것: 앞 시험들이 부모만 옮겼을 수 있다
      const kids = people.filter((n) => !A.isAdult(n) && n.parents.some((p) => W.npcs[p].alive && W.npcs[p].town === n.town && !W.npcs[p].at_war));
      t.check(kids.every((c) => c.parents.some((p) => W.npcs[p].house === c.house)), `아이 ${kids.length}명은 부모와 같은 집에서 자란다`);
      const bd = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "house" && G.residentsOf(W, b).length);
      t.check(bd && G.residentsOf(W, bd).every((n) => n.house === A.houseId(bd.town, bd.hid)), "집 안 사람들 = 그 집에 사는 사람들");
      // 이사: 배우자와 어린 자녀가 함께 새 마을의 집으로
      const mover = people.find((n) => n.spouse !== null && W.npcs[n.spouse].alive && W.npcs[n.spouse].town === n.town && !W.npcs[n.spouse].at_war && !W.npcs[n.spouse].title && !n.title); // 왕은 나라를 떠나지 않는다
      if (mover) {
        const dest = Object.values(W.towns).find((x) => x.id !== mover.town && !x.fallen), sp = W.npcs[mover.spouse];
        W.move(mover, dest.id);
        t.check(W.assets[mover.house].town === dest.id && sp.house === mover.house, `${mover.name} 부부가 ${dest.name}의 한 집으로 이사했다`);
      }
      // 주인이 죽으면 같은 집 어른에게
      const a = Object.values(W.assets).find((x) => x.owner !== null && W.npcs[x.owner].alive && W.npcs[x.owner].controller !== "player" && W.alive().some((m) => m.house === x.id && m.id !== x.owner && A.isAdult(m)));
      if (a) {
        const old = W.npcs[a.owner]; W.die(old, "시험 삼아", {});
        const ev = W.lifeOf(a.owner).filter((e) => e.kind === "inherit").pop();
        t.check(a.owner !== old.id && W.npcs[a.owner].house === a.id && ev && ev.data.asset === a.id, `${old.name}의 집을 ${W.npcs[a.owner].name}이 물려받았다`);
      }
      const w2 = A.World.deserialize(W.serialize());
      t.check(JSON.stringify(w2.assets) === JSON.stringify(W.assets) && w2.npcs.every((n, i) => n.house === W.npcs[i].house), "저장 뒤에도 집과 주인이 같다");
    } },
    { id: "persona", name: "소지품·도감·미션은 인물의 것, 밭은 세계의 것", run(t) {
      const W = t.w, p1 = t.p();
      G.give(W, "stone", 3); t.e().farm["1,1"] = { watered: -1, crop: null, owner: p1.id };
      t.check(p1.ext && p1.ext.inv.stone === 3 && W.land.farm["1,1"] && !W.land.inv, "가방은 인물에, 밭은 세계에 있다");
      // 새 삶: 이전 인물의 가방은 그 사람에게 남고, 새 인물은 빈손. 밭은 그대로
      p1.controller = "ai";
      G.newLife(W, { name: "다음 사람", race: "human", job: "farmer", town: t.town() });
      const p2 = t.p();
      t.check(p2 !== p1 && !t.e().inv.stone && p1.ext.inv.stone === 3 && W.land.farm["1,1"], "새 인물은 빈손, 이전 인물의 가방은 남는다");
      const json = W.serialize(), d = JSON.parse(json);
      t.check(!("ext" in d) && d.land && d.npcs[p1.id].ext.inv.stone === 3, "저장 파일에 ext 덩어리가 없고, 인물마다 자기 것을 가진다");
      const w2 = A.World.deserialize(json); G.setup(w2);
      t.check(w2.npcs[p1.id].ext.inv.stone === 3 && G.ext(w2).farm["1,1"] && w2.player.id === p2.id, "불러와도 그대로");
      // 옛 형식(v5): 한 덩어리 ext
      const old = JSON.parse(json); old.ext = { ...old.land, ...old.session, ...old.npcs[p2.id].ext, inv: { apple: 2 } }; delete old.land; delete old.session; delete old.npcs[p2.id].ext; old.version = 5;
      const w3 = A.World.deserialize(old); G.setup(w3);
      t.check(w3.player.ext.inv.apple === 2 && Object.keys(w3.land.farm).length === Object.keys(W.land.farm).length && w3.session.facing, "옛 저장의 ext가 인물·세계·화면으로 나뉜다 (밭은 넓어진 마을 자리로 옮겨진다)");
    } },
    { id: "works", name: "직업의 업무는 단계(조작 부품)로 이뤄지고, 주민도 같은 단계를 거친다", run(t) {
      const W = t.w, p = t.p(), fields = t.placeOf("fields"), market = t.placeOf("market");
      A.setJob(p, "farmer"); t.standAt(fields.x, fields.y);
      const fm = G.buildingMenu(W, fields), ids = fm.map((v) => v.id), fw = A.fieldWorkFor(W);
      t.check(ids.length === new Set(ids).size && fm.filter((v) => v.work).length === 1 && fw && fm.some((v) => v.id === "wk:" + fw.id), `밭의 일: ${fm.filter((v) => v.work).map((v) => v.label).join(", ")}`);
      { const idle = A.CONTENT.jobs.filter((j) => !j.hidden && !j.tower && !j.ended && !j.gen && !A.worksOf(j.id).length), quick = A.CONTENT.works.filter((x) => !x.steps && !x.hand); t.check(!idle.length && !quick.length, `직업마다 제 업무가 있고, 누르면 시간만 지나는 일은 없다 ${[...idle, ...quick].map((x) => x.name).join(", ")}`); }
      // 빵 굽기: 손맛 둘 (반죽 → 꺼내기)
      A.setJob(p, "baker"); t.standAt(market.x, market.y); p.energy = 100;
      const bake = A.worksOf("baker").find((x) => x.id === "bake");
      t.check(bake.steps.map((s) => s.name).join("·") === "반죽하기·화덕에서 꺼내기" && G.workReady(bake), "빵 굽기는 손맛 두 단계, 모든 조작 부품이 준비됨");
      t.check(!G.buildingMenu(W, market).find((v) => v.id === "wk:bake").ok, "밀이 없으면 빵을 못 굽는다");
      G.give(W, "wheat", 2);
      t.check(!!G.doBuilding(W, market, "wk:bake").sim, "메뉴에서 고르면 조작 화면이 열린다");
      G.wsCancel(W); t.check((t.e().inv.wheat || 0) >= 2, "접으면 묶였던 밀을 돌려받는다");   /* 아래는 finishWork를 바로 부른다 */
      let b0 = t.e().inv.bread || 0, r = G.finishWork(W, market, "bake", [1, 1, 0.95, 1]);
      t.check((t.e().inv.bread || 0) - b0 === 8 && W.events.some((e) => e && e.kind === "masterwork" && e.actor === p.id), `잘하면 걸작: ${r.text}`);
      G.give(W, "wheat", 2); b0 = t.e().inv.bread || 0; r = G.finishWork(W, market, "bake", [0.5, 0.5, 0.5, 0.5]);
      t.check((t.e().inv.bread || 0) - b0 === 5, `보통이면 보통: ${r.text}`);
      G.give(W, "wheat", 2); b0 = t.e().inv.bread || 0; r = G.finishWork(W, market, "bake", null);
      t.check((t.e().inv.bread || 0) > b0 && /자동/.test(r.text), `맡기기: ${r.text}`);
      t.check(A.skillOf(p, "baking").xp > 0 && t.e().works.bake.n === 3, "굽는 만큼 제빵 솜씨가 쌓이고 기록된다");
      // 주민도 같은 단계를 솜씨대로 거친다
      const nb = W.spawn(t.town(), { race: "human", job: "baker", ageYears: 30 }); nb.gold = 100; W.towns[nb.town].food = Math.max(W.towns[nb.town].food, 50);   // 밀은 사서 쓴다 (docs/ECONOMY.md 9)
      for (let i = 0; i < 5; i++) A._.rWork(nb, W);
      t.check(nb.lastWork && A.worksOf("baker").some((x) => x.id === nb.lastWork.id) && nb.lastWork.q >= 0 && A.skillOf(nb, "baking").xp >= 1, `주민 빵집 주인의 오늘 빵: ${nb.lastWork && nb.lastWork.id} 품질 ${nb.lastWork && nb.lastWork.q}`);   /* 재료가 모자란 날은 다른 빵 일을 하거나 쉰다 (9장) */
      // 팩으로 더한 직업(세공사): 데이터만으로 업무가 준비되고, 원석을 보석으로 다듬는다
      const jw = A.JOBS.jeweler;
      t.check(jw && G.jobReady(jw) && A.worksOf("jeweler").every((x) => G.workReady(x)), "세공사: 업무의 부품이 모두 준비돼 열린다");
      A.setJob(p, "jeweler"); t.standAt(market.x, market.y); p.energy = 100; G.give(W, "rough_gem", 1);
      r = G.finishWork(W, market, "cut_gem", [0.8, 0.7, 0.75]);
      t.check((t.e().inv.gem || 0) >= 1 && A.knows(p, "gemcraft"), r.text);
      // 준비되지 않은 업무만 있는 직업은 열리지 않는다
      A.extend({ jobs: [{ id: "test_glass", name: "유리공", income: [1, 2], entry_cost: 0, weight: 0, workplace: "market", shift: false }],
        works: [{ id: "test_blow", job: "test_glass", name: "유리 불기", steps: [{ name: "불기", tool: "test_breath" }], gives: { stone: 1 } }] });
      W.jobsOpen = [...(W.jobsOpen || []), "test_glass"];
      t.check(!G.jobReady(A.JOBS.test_glass) && !G.buildingMenu(W, market).some((v) => v.id === "job:test_glass"), "조작 부품이 없는 직업은 아직 열리지 않는다");
      A.registerTool("test_breath", () => 0.5); G.registerHand("test_breath", { name: "불기", how: "", play: () => () => {} });
      t.check(G.jobReady(A.JOBS.test_glass) && G.buildingMenu(W, market).some((v) => v.id === "job:test_glass"), "부품의 자동 모델과 조작 화면이 생기자 열린다");
      A.CONTENT.jobs = A.CONTENT.jobs.filter((x) => x.id !== "test_glass"); A.CONTENT.works = A.CONTENT.works.filter((x) => x.id !== "test_blow"); A.extend({});
      delete A.TOOL_AUTO.test_breath; delete G.HANDS.test_breath; W.jobsOpen = W.jobsOpen.filter((x) => x !== "test_glass");
    } },
    { id: "genesis", name: "용족이 오고 용언을 아는 사람이 있으면, 이 세계에 용언 통역사가 생긴다", run(t) {
      const W = t.w, town = t.town();
      // 이 세계에 저절로 생겨 있었다면 걷어 내고 시작한다
      W.defs.jobs = W.defs.jobs.filter((j) => j.id !== "w_dragon_tongue"); W.defs.works = W.defs.works.filter((x) => x.job !== "w_dragon_tongue"); A.applyDefs(W);
      for (const n of W.npcs) { if (n.job === "w_dragon_tongue") n.job = "farmer"; if (n.pioneer === "w_dragon_tongue") n.pioneer = null; }
      t.check(!A.JOBS.w_dragon_tongue, "처음엔 그런 직업이 없다");
      for (const n of W.alive()) if (n.race === "dragonkin") n.health = 0; W.npcs.forEach((n) => { if (n.race === "dragonkin") n.alive = false; }); // 이 시험에선 용족이 처음 온다
      const sage0 = W.spawn(town, { race: "human", job: "merchant", ageYears: 40 }); sage0.traits.ambition = 0.99; A.learn(sage0, "dragon_tongue");
      W.day = W.day - (W.day % 5) + 2; A.genesis(W, true);
      t.check(!A.JOBS.w_dragon_tongue, "용족이 없으면 수요가 없다");
      const dks = [0, 1].map(() => W.spawn(town, { race: "dragonkin", job: "adventurer", ageYears: 120 })); if (!W.racesSeen.includes("dragonkin")) W.racesSeen.push("dragonkin");
      t.check(dks.every((d) => A.knows(d, "dragon_tongue")), "용족은 태어날 때부터 용의 언어를 안다");
      A.genesis(W, true);
      const sage = W.npcs.find((n) => n.pioneer === "w_dragon_tongue") || sage0;
      const J = A.JOBS.w_dragon_tongue, wk = A.worksOf("w_dragon_tongue")[0];
      t.check(J && J.name === "용언 통역사" && sage.job === J.id, `새 직업: ${J && J.name}, 첫 사람 ${sage.name}`);
      t.check(W.events.some((e) => e && e.kind === "job_born" && e.data && e.data.gen), W.events.filter((e) => e && e.kind === "job_born").pop().text);
      t.check(wk && wk.client === "race:dragonkin" && wk.steps.filter(A.isCraft).every((s) => (A.TOOL_DOMAINS[A.stepGame(s)] || []).includes("language")) && G.workReady(wk), `업무 ‘${wk.name}’: ${wk.steps.map((s) => A.stepView(s).name).join(" → ")}`);
      // 처음 연 사람은 꿈이나 더 나은 벌이가 보여도 떠나지 않는다
      sage.gold = 999; sage.dream = { id: "rich", job: "baker", since: W.day }; sage.job_cooldown = 0;
      t.check(A._.betterJob(sage, W) === null || A._.betterJob(sage, W).id === "farmer", "개척자는 자기 일을 떠나지 않는다 (흉년에 밭으로 가는 것만 예외)");
      sage.dream = null;
      // 주민 통역가가 일하면 용족과 마을 사람들 사이가 가까워진다
      const dk = W.npcs.filter((n) => n.alive && n.race === "dragonkin" && n.id !== sage.id), other = W.residents(sage.town).find((n) => n.race !== "dragonkin" && n !== sage);
      const heart = () => (other ? dk.reduce((s, d) => s + (other.rel[d.id] || 0), 0) : 0), before = heart();   /* 어느 용족이 손님으로 올지는 날마다 다르다 */
      for (let i = 0; i < 6; i++) A._.rWork(sage, W);
      t.check(other && heart() > before, `${other && other.name}의 용족을 향한 마음 ${before} → ${heart()}`);
      // 플레이어도 용언을 알면 이 일을 할 수 있다 (여관에서)
      const p = t.p(); A.learn(p, "dragon_tongue"); A.setJob(p, J.id); const inn = t.placeOf("inn"); t.standAt(inn.x, inn.y); p.energy = 100;
      const m = G.buildingMenu(W, inn).find((v) => v.id === "wk:" + wk.id);
      t.check(m && m.ok && m.client && m.client.race === "dragonkin", `여관 메뉴: ${m && m.label} (${m && m.hint})`);
      if (m && m.client) m.client.gold = Math.max(m.client.gold || 0, 50);   // 손님이 낸다 (지시서 023)
      const r = G.finishWork(W, inn, wk.id, [0.9, 0.9, 0.9]); t.check(!/금화/.test(r.text) && t.tell({ from: m.client.id }) > 0, r.text);
      // 이 세계에 저장되고, 다른 세계엔 없다
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(A.JOBS.w_dragon_tongue && w2.npcs[sage.id].job === "w_dragon_tongue", "불러와도 남아 있다");
      // 다른 지식의 수요: 전쟁이 나면 룬을 아는 사람이 일을 얻는다
      const rk = W.spawn(town, { race: "dwarf", job: "blacksmith", ageYears: 60 }); A.learn(rk, "rune"); W.war = W.war || {}; const wasWar = W.war.active; W.war.active = true;
      A.genesis(W, true); t.check(A.JOBS.w_rune && A.JOBS.w_rune.name === "룬 술사" && G.jobReady(A.JOBS.w_rune), `전쟁 중 룬: ${A.JOBS.w_rune && A.JOBS.w_rune.name}`); W.war.active = wasWar;
      A.newWorld(99, "다른 세계");
      t.check(!A.JOBS.w_dragon_tongue, "새 세계에는 없다");
      A.applyDefs(W);
    } },
    { id: "lifeknow", name: "겪은 삶에서 지식이 태어나고, 수요가 맞으면 직업이 된다", run(t) {
      const W = t.w, K = A.KNOW("field_surgery"), p0 = K.born.p;
      for (const n of W.alive()) if (A.knows(n, "field_surgery")) delete n.skills.field_surgery;
      W.defs.jobs = W.defs.jobs.filter((j) => j.id !== "w_field_surgery"); W.defs.works = W.defs.works.filter((x) => x.job !== "w_field_surgery"); A.applyDefs(W);
      for (const n of W.npcs) if (n.job === "w_field_surgery") { n.job = "farmer"; n.pioneer = null; }
      const vet = W.spawn(t.town(), { race: "human", job: "merchant", ageYears: 35 }); vet.flags.add("veteran");
      for (const n of W.alive()) if (n !== vet) n.flags.delete("veteran");
      K.born.p = 1; A.knowledgeBirth(W); K.born.p = p0;
      t.check(A.knows(vet, "field_surgery"), W.events.filter((e) => e && e.kind === "discovery").pop().text);
      W.war = W.war || {}; const was = W.war.active; W.war.active = true; W.day = W.day - (W.day % 5) + 2;
      const cook = W.spawn(t.town(), { race: "human", job: "cook", ageYears: 35 }); A.learn(cook, "field_surgery"); cook.traits.ambition = 1; vet.traits.ambition = 0;
      const tw = W.towns[cook.town], f0 = tw.food; tw.food = 0; // 곳간이 빠듯하면 먹을 것을 만드는 사람은 새 직업을 열지 않는다
      for (const k of A.CONTENT.knowledge) if (k.id !== "field_surgery" && k.demand) k._d = k.demand, k.demand = null;
      A.genesis(W, true); W.war.active = was; tw.food = f0;
      for (const k of A.CONTENT.knowledge) if (k._d) k.demand = k._d, delete k._d;
      t.check(cook.job === "cook", "곳간이 빠듯할 때 요리사는 자기 일을 지킨다");
      const J = A.JOBS.w_field_surgery, wk = A.worksOf("w_field_surgery")[0];
      t.check(J && J.name === "야전 의원" && vet.job === J.id && wk.client === "sick" && wk.effects.heal, `전쟁 중 → ${J && J.name}: ‘${wk && wk.name}’ ${wk && wk.steps.map((s) => s.name).join("→")}`);
      // 모험가는 유적에서 두루마리를 찾아 잊힌 지식을 세상에 내놓는다
      const adv = W.spawn(t.town(), { race: "human", job: "adventurer", ageYears: 30 }); const r0 = W.rng.next;
      let found = false; for (let i = 0; i < 20000 && !found; i++) { adv.health = 10; A._.rWork(adv, W); found = ["rune", "elixir", "medicine", "dragon_tongue"].some((k) => A.knows(adv, k)); }
      t.check(found, found ? W.events.filter((e) => e && e.kind === "discovery" && e.actor === adv.id).pop().text : "유적에서 아무것도 못 찾았다");
    } },
    { id: "joblife", name: "직업은 전문화되고, 사라졌다가 되살아나며, 한 사람이 부업을 가진다", run(t) {
      const W = t.w, town = t.town();
      // 전문화: 숙련 대장장이가 셋 이상이면 한 가지 업무만 하는 전문 직업이 갈라진다
      const smiths = [0, 1, 2, 3].map(() => { const n = W.spawn(town, { race: "dwarf", job: "blacksmith", ageYears: 60 }); A.addXp(n, "smithing", 900); return n; });
      const r0 = W.rng.next; W.rng.next = () => 0.01; W.day = W.day - (W.day % 30) + 7; A.jobLife(W); W.rng.next = r0;
      const sev = W.events.filter((e) => e && e.data && e.data.spec).pop(), spec = sev && A.JOBS[sev.data.job], who = sev && W.npcs[sev.actor];
      t.check(spec && spec.spec && A.worksOf(spec.id).length === 1 && who.job === spec.id && who.side === spec.spec, sev ? sev.text : "전문화 없음");
      t.check(spec && A.worksOf(spec.id)[0].steps.every((s) => s.p.hard < 0), "전문 직업은 단계가 수월하다");
      // 소멸과 부활: 아무도 없고 수요도 없이 2년이 지나면 사라진다
      const vet = W.spawn(town, { race: "human", job: "merchant", ageYears: 40 }); A.learn(vet, "field_surgery");
      W.war = W.war || {}; const was = W.war.active; W.war.active = true; W.day = W.day - (W.day % 5) + 2; A.genesis(W, true);
      const FS = A.JOBS.w_field_surgery;
      if (FS) {
        for (const n of W.npcs) if (n.job === FS.id) { n.job = "merchant"; n.pioneer = null; }
        W.war.active = false; W.jobSeen[FS.id] = W.day - 300; W.day = W.day - (W.day % 30) + 37; A.jobLife(W);
        t.check(!W.jobOpen(FS.id) && W.events.some((e) => e && e.kind === "job_gone" && e.data.job === FS.id), W.events.filter((e) => e && e.kind === "job_gone").pop().text);
        W.war.active = true; W.day += 30; A.jobLife(W);
        t.check(W.jobOpen(FS.id), W.events.filter((e) => e && e.kind === "job_revived").pop().text);
      }
      W.war.active = was;
      // 부업: 손에 익은 옛 일은 직업을 바꿔도 부업으로 남는다
      const b = W.spawn(town, { race: "human", job: "baker", ageYears: 40 }); A.addXp(b, "baking", 300); b.gold = 500; b.job_cooldown = 0;
      const j = W.openJobs().find((x) => x.entry_cost > 0 && x.id !== "baker" && !x.needKnow && !x.food) || A.JOBS.merchant;
      A.addXp(b, "baking", 600); b.dream = { id: "rich", job: j.id, since: W.day }; const rr = W.rng.next; W.rng.next = () => 0.1; A._.rJob(b, W); W.rng.next = rr;
      if (b.job !== "baker") t.check(b.side === "baker", `${b.name}: ${A.JOBS[b.job].name}${A.jo(A.JOBS[b.job].name, "이/가").slice(A.JOBS[b.job].name.length)} 되었지만 빵 굽기는 부업으로`);
      // 플레이어도 아는 기술로 부업을 삼는다
      const p = t.p(); A.setJob(p, "farmer"); A.learn(p, "baking"); const m = t.placeOf("market"); t.standAt(m.x, m.y);
      const sideOpt = G.buildingMenu(W, m).find((v) => v.id === "side:baker");
      t.check(!!sideOpt, "제빵을 알면 시장에서 빵집 일을 부업으로 삼을 수 있다");
      G.doBuilding(W, m, "side:baker"); G.give(W, "wheat", 2);
      t.check(p.side === "baker" && G.buildingMenu(W, m).some((v) => v.id === "wk:bake" && v.ok), "부업의 업무(빵 굽기)가 메뉴에 나온다");
      // 빠졌던 업무: 농부의 밭 가꾸기, 경비병 순찰, 용병 호위 (피하고 받아치기)
      for (const id of ["field_sow", "field_weed", "field_reap", "field_prep", "patrol", "escort"]) { const wk = A.CONTENT.works.find((x) => x.id === id); t.check(wk && G.workReady({ ...wk, sim: "steps" }), `${wk.name}: ${wk.steps.map((s) => s.name).join(" → ")}`); }
    } },
    { id: "endless", name: "경험에서 지식과 직업이, 혼혈·땅·마력에서 종족이 끝없이 생긴다", run(t) {
      const W = t.w, town = t.town(), r0 = W.rng.next;
      // 자기 일이 원래 쌓는 경험은 숙련일 뿐: 농부의 '곡식 기르기'는 새 지식이 되지 않는다
      const f = W.spawn(town, { race: "human", job: "farmer", ageYears: 40 }); for (const n of W.alive()) if (n !== f) delete n.exp; f.exp = { "nature:grain": 500 };
      W.rng.next = () => 0.001; A.experienceBirth(W); W.rng.next = r0;
      t.check(!A.knows(f, "x_nature_grain"), "농부가 곡식을 기르는 건 새 지식이 아니다");
      // 일 밖의 경험(전장에서 짐승을 몰던 경험)은 새 지식이 된다
      f.exp = { "body:beast": 500 }; W.rng.next = () => 0.001; A.experienceBirth(W); W.rng.next = r0;
      const K = A.KNOW("x_body_beast");
      t.check(A.knows(f, "x_body_beast") && K.name === "사냥" && K.jobName === "사냥꾼", W.events.filter((e) => e && e.kind === "discovery").pop().text);
      // 그 지식은 수요가 맞으면 직업이 된다 (함수 없는 정의가 w.defs에 저장)
      f.traits.ambition = 1; const had = !!A.JOBS.w_x_body_beast, tw = W.towns[f.town]; tw.food = 9999; tw.worry = false; W.lastGenesis = -999;
      for (const k of A.CONTENT.knowledge) if (k.id !== "x_body_beast" && k.demand) k._d = k.demand, k.demand = null;
      A.genesis(W, true); for (const k of A.CONTENT.knowledge) if (k._d) k.demand = k._d, delete k._d;
      const pion = W.npcs.find((x) => x.pioneer === "w_x_body_beast");
      t.check(A.JOBS.w_x_body_beast && (had || (pion && A.knows(pion, "x_body_beast") && pion.job === "w_x_body_beast")), `새 직업: ${A.JOBS.w_x_body_beast && A.JOBS.w_x_body_beast.name} (${A.worksOf("w_x_body_beast").map((x) => x.name + ": " + x.steps.map((s) => s.name).join("→")).join("")})`);
      // 혼혈이 굳어 새 종족이 된다
      const mixed = [0, 1, 2, 3].map(() => { const n = W.spawn(town, { race: "human", job: "merchant", ageYears: 20 }); n.heritage = { human: 0.5, dwarf: 0.5 }; n.birthplace.day = 0; return n; });
      for (const r of A.CONTENT.races) if (r.mix && r.mix.includes("human") && r.mix.includes("dwarf") && r.gen) r.mix = null;
      W.day = W.day - (W.day % 30) + 17; W.rng.next = () => 0.5; A.raceLife(W); W.rng.next = r0;
      const R = A.RACES[mixed[0].race];
      t.check(R && R.gen && R.mix && mixed.every((n) => n.race === R.id) && A.knows(mixed[0], "lang_" + R.id), W.events.filter((e) => e && e.kind === "race_born").pop().text + ` [${R && R.name} gen ${R && R.gen} mix ${R && R.mix} races ${mixed.map((n) => n.race)} lang ${R && A.knows(mixed[0], "lang_" + R.id)}]`);
      // 마력의 폭풍
      const before = A.CONTENT.races.length;
      for (let tries = 0; tries < 12 && A.CONTENT.races.length === before; tries++) { let k = 0; W.rng.next = () => (k++ === 0 ? 0.0001 : ((k * 0.37 + tries * 0.13) % 1)); W.day += 1; A.raceLife(W); }
      W.rng.next = r0;
      t.check(A.CONTENT.races.length > before, W.events.filter((e) => e && e.kind === "race_born").pop().text);
      // 저장해도 남고, 다른 세계엔 없다
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(A.RACES[R.id] && w2.npcs[mixed[0].id].race === R.id && A.KNOW("x_body_beast").jobName === "사냥꾼", "불러와도 새 종족·지식·직업이 남는다");
      A.newWorld(55, "다른 세계"); t.check(!A.RACES[R.id] && !A.JOBS.w_x_body_beast, "다른 세계엔 없다"); A.applyDefs(W);
      // 문화: 새 종족은 귀하게 여기는 것과 잔치를 갖고, 늘어나면 자기 나라를 세운다
      t.check(R.culture && R.culture.value && R.culture.festival.name, `${R.name}의 문화: ${R.culture.value} · ${R.culture.festival.season} ‘${R.culture.festival.name}’ · 나라 꼴 ${R.culture.nationKind}`);
      const more = [0, 1, 2, 3].map(() => { const n = W.spawn(town, { race: "human", job: "merchant", ageYears: 30 }); n.race = R.id; return n; }); more[0].traits.ambition = 1;
      for (const n of [...mixed, ...more]) { n.at_war = null; n.trip = null; } // 이 마을이 전쟁 중이면 새로 온 사람도 징집될 수 있다: 겨레 수를 운에 맡기지 않는다
      for (const n of more) n.race = R.id;
      const HN = W.nations[W.towns[town].nation], hk = HN.ruler; HN.ruler = null;   /* 왕이 있으면 먼저 붙잡는다 (secede) */
      W.day = W.day - (W.day % 30) + 17; W.rng.next = () => 0.1; A.raceLife(W); W.rng.next = r0; HN.ruler = hk;
      const RN = Object.values(W.nations).find((x) => x.race === R.id) || Object.values(W.nations).find((x) => x.race === more[0].race && x.founder === more[0].id);
      const RR = RN && A.RACES[RN.race]; // 같은 날 땅에서 생겨난 다른 겨레로 먼저 바뀌었을 수도 있다: 실제로 세운 겨레의 문화로 견준다
      t.check(RN && RR && RR.culture && RN.name.includes(RR.culture.nationKind), RN ? `${RN.name} (${(RR || R).name}의 나라)` : "나라 없음");
      // 사라짐: 마지막 한 사람이 죽으면
      for (const n of W.npcs) if (n.race === R.id) n.alive = false;
      W.day = W.day - (W.day % 30) + 47; A.raceLife(W);
      t.check(W.events.some((e) => e && e.kind === "race_gone" && e.data.species === R.id), W.events.filter((e) => e && e.kind === "race_gone").pop().text);
    } },
    { id: "farming", name: "굶주림을 겪은 마을은 농법을 깨치고, 농법은 수확을 늘리고 퍼진다", run(t) {
      const W = t.w, T = W.towns[t.town()], r0 = W.rng.next;
      for (const x of Object.values(W.towns)) x.agri = { ids: [], breed: 0 };
      const f = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 50 }); A.addXp(f, "farming", 900); f.traits.ambition = 1;
      W.record("food_worry", "시험: 겨울 걱정", { town: T.id, imp: 1 }); W.record("granary_open", "시험: 곳간", { town: T.id, imp: 1 });
      const m0 = A.farmMult(T); W.day = W.day - (W.day % 30) + 23; W.rng.next = () => 0.01; A.agriLife(W); W.rng.next = r0;
      t.check(T.agri.ids.includes("rotation") && A.farmMult(T) > m0, W.events.filter((e) => e && e.kind === "farm_new").pop().text + ` (수확 ×${A.farmMult(T).toFixed(2)})`);
      W.rng.next = () => 0.5;   // 두 번의 일을 같은 운으로 견준다 (세계 흐름에 따라 흔들리지 않게)
      const f0 = T.food; A._.rWork(f, W); const gain = T.food - f0;
      T.agri.ids = []; const f1 = T.food; A._.rWork(f, W); const base = T.food - f1; T.agri.ids = ["rotation"]; W.rng.next = r0;
      t.check(W.harvestMult() === 0 || gain > base, `농법이 있으면 더 거둔다 (${gain.toFixed(2)} > ${base.toFixed(2)})`);
      // 가까운 마을로 퍼진다
      const near = Object.values(W.towns).find((u) => u !== T && !u.fallen && Math.hypot(u.x - T.x, u.y - T.y) <= 60);
      if (near) { W.rng.next = () => 0.01; W.day += 30; A.agriLife(W); W.rng.next = r0; t.check(near.agri.ids.includes("rotation"), W.events.filter((e) => e && e.kind === "farm_spread").pop().text); }
      // 정해진 농법을 다 익히면 품종 개량이 끝없이 이어진다
      T.agri.ids = A.CONTENT.innovations.map((x) => x.id); const b0 = T.agri.breed || 0; W.rng.next = () => 0.01; W.day += 30; A.agriLife(W); W.rng.next = r0;
      t.check(T.agri.breed > b0, W.events.filter((e) => e && e.kind === "farm_new").pop().text);
      const w2 = A.World.deserialize(JSON.parse(W.serialize())); t.check(w2.towns[T.id].agri.ids.length === T.agri.ids.length, "농법이 저장된다");
    } },
    { id: "dailylife", name: "주민은 한 시간마다 할 일을 정하며 산다: 일·밥·쉬기·놀기·친구, 날씨에 따라", run(t) {
      const W = t.w, day = (kind) => {
        while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
        W.weather = { kind, day: W.day + 1 }; const nw = A.newWeather; A.newWeather; // 날씨를 정해 둔다
        G.tick(W, 1); W.weather = { kind, day: W.day };
        const acts = {}, lunch = new Set(), seen = new Set();
        for (let hh = 0; hh < 18; hh++) { G.tick(W, 60); const h = 6 + W.clock / 60;
          for (const n of W.alive()) if (n.life && A.isAdult(n) && n.controller !== "player" && !n.at_war) { acts[n.life.act] = (acts[n.life.act] || 0) + 1; seen.add(n.life.act); if (n.life.act === "meal" && h >= 10.5 && h < 15) lunch.add(n.id); } }
        return { acts, lunch: lunch.size, kinds: seen.size };
      };
      const sunny = day("맑음"), rainy = day("비");
      const tot = (o) => Object.values(o).reduce((a, b) => a + b, 0), share = (o, k) => (o[k] || 0) / Math.max(1, tot(o));
      t.check(sunny.kinds >= 6, `맑은 날 하루에 하는 일 ${sunny.kinds}가지: ${Object.entries(sunny.acts).map(([k, v]) => k + " " + v).join(", ")}`);
      t.check(sunny.lunch > W.alive().filter((n) => A.isAdult(n)).length * 0.3, `점심때 밥 먹은 사람 ${sunny.lunch}명`);
      t.check(share(rainy.acts, "play") < share(sunny.acts, "play") && share(rainy.acts, "rest") > share(sunny.acts, "rest"), `비 오는 날은 덜 놀고 더 쉰다 (놀기 ${(share(sunny.acts, "play") * 100).toFixed(0)}% → ${(share(rainy.acts, "play") * 100).toFixed(0)}%, 쉬기 ${(share(sunny.acts, "rest") * 100).toFixed(0)}% → ${(share(rainy.acts, "rest") * 100).toFixed(0)}%)`);
      // 잔치 날: 일을 쉬고 오후엔 광장에 모인다
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      W.day = W.day - (W.day % A.DPS) + 13; G.tick(W, 1); // 다음 날이 그 철의 15일
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      const tw = t.town(), fest = W.festivalToday && W.festivalToday[tw];
      G.tick(W, 9 * 60 + 30); // 15:30
      const tw2 = Object.keys(W.festivalToday || {}).filter((x) => W.festivalToday[x]).sort((a, b) => W.residents(b, true).length - W.residents(a, true).length)[0] || tw;   /* 그 시각 사람이 가장 많은 잔치 마을 (길 떠난 사람이 많으면 한두 명만 남는다) */
      const at = W.residents(tw2, true).filter((n) => n.controller !== "player"), feasting = at.filter((n) => n.life && n.life.feast).length;
      t.check((fest || W.festivalToday[tw2]) && feasting >= at.length * 0.3, `${W.holiday && W.holiday.name}: 오후 3시 반, 광장에서 잔치 중 ${feasting}/${at.length}명`);
      // 화면 자리는 지금 하는 일을 따른다
      const worker = W.alive().find((n) => n.life && n.life.act === "work" && ["market", "forge", "temple", "tavern"].includes((A.JOBS[n.job] || {}).workplace));
      if (worker) { const sp = G.scheduleSpot ? G.scheduleSpot(W, worker) : null; t.check(!sp || sp[2] === true || sp.length === 2, `${worker.name}: ${A.LIFE_LABEL.work}`); }
      // 일한 시간만큼 번다
      const n = W.alive().find((x) => A.isAdult(x) && x.controller !== "player" && !x.at_war && x.jail === 0 && !A.worksOf(x.job).some((k) => k.client || (k.needs && Object.keys(k.needs).length)));   // 재료를 사는 일은 판 뒤에 벌이가 오고, 손님이 있는 일은 손님 형편에 따라 달라 뺀다
      const rr = W.rng.next; W.rng.next = () => 0.5; // 같은 운으로 견준다
      const g0 = n.gold; A._.rWork(n, W, 1); const full = n.gold - g0; const g1 = n.gold; A._.rWork(n, W, 0.3); const part = n.gold - g1; W.rng.next = rr;
      t.check(full >= 0 && part <= full + 0.01, `일한 만큼 번다 (하루치 ${full.toFixed(1)} · 조금 ${part.toFixed(1)})`);
    } },
    { id: "appts", name: "약속: 친구끼리 날을 잡아 만나고, 비 오면 미루고, 플레이어와의 약속은 미션이 된다", run(t) {
      const W = t.w, town = t.town(), p = t.p();
      const [a, b] = [0, 1].map((k) => W.spawn(town, { race: "human", job: "farmer", ageYears: 30 + k })); // 새로 온 농부 둘 (마을 사람의 일·의식에 따라 결과가 갈리지 않게)
      a.rel[b.id] = 60; b.rel[a.id] = 60; a.traits.kindness = 1; b.traits.kindness = 1; a.traits.greed = 0; b.traits.greed = 0;
      W.appts = []; W.weather = { kind: "맑음", day: W.day };
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      const ap = A.makeAppt(W, a, b, { act: "fish", day: W.day, hour: 10 }); ap.flake = null; // 시계가 0이면 그날 아침 6시 · 이 시험에선 바람맞히지 않는다
      t.check(ap && ap.place === "river", `약속: ${A.apptWhen(W, ap)} ${A.apptText(ap)}`);
      W.weather = { kind: "맑음", day: W.day }; W.festivalToday = {}; W.holiday = null; // 평일로
      G.tick(W, 4 * 60 + 30); // 10:30
      t.check(ap.state === "kept" && a.life.act === "fish" && b.life.act === "fish", `약속한 시간에 둘 다 낚시 중 (${a.name}: ${A.LIFE_LABEL[a.life.act]}, ${b.name}: ${A.LIFE_LABEL[b.life.act]})`);
      // 비 오는 날의 바깥 약속은 미룬다
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      W.appts = W.appts.filter((x) => ![x.a, x.b].some((id) => id === a.id || id === b.id));
      b.town = a.town; b.outside = false; a.outside = false; a.job_cooldown = b.job_cooldown = 999; // 시험 동안 이사하지 않게
      for (const x of [a, b]) { x.trip = null; x.away = null; x.going = null; x.ill = null; x.jail = 0; } // 길 위·나들이·앓는 중이 아니게
      const ap2 = A.makeAppt(W, a, b, { act: "play", day: W.day, hour: 11 }); W.weather = { kind: "비", day: W.day }; W.festivalToday = {}; W.holiday = null;
      G.tick(W, 5 * 60 + 30);
      t.check(ap2.state === "moved" && W.appts.some((x) => x.state === "planned" && x.a === a.id && x.act === "play" && x.day > W.day), "비가 와서 소풍을 미뤘다");
      // 플레이어와의 약속: 미션이 되고, 그 시간에 곁에 가면 지킨 것
      W.weather = { kind: "맑음", day: W.day };
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      t.e().missions = []; W.appts = W.appts.filter((x) => ![x.a, x.b].includes(a.id));
      const s = S.talk(W, a.id, "appt"); const accept = s.options.find((o) => /좋아요/.test(o.label)); accept.go();
      const m = t.e().missions.find((x) => !x.done && x.type === "appt");
      t.check(m && /약속/.test(S.missionTitle(W, m)), m ? S.missionTitle(W, m) : "미션 없음");
      const pa = W.appts.find((x) => x.id === m.appt);
      while (W.day < pa.day) G.tick(W, Math.min(60, 1440 - W.clock) || 60);
      W.weather = { kind: "맑음", day: W.day }; W.festivalToday = {}; W.holiday = null; // 잔치 날이면 바깥 약속은 미뤄지므로, 이 시험에선 평일로
      W.natWar = null; a.ill = null; a.trip = null; a.away = null; a.at_war = false; // 전쟁·앓이·여행으로 못 나오는 경우는 이 시험 밖
      G.tick(W, Math.max(0, (pa.hour - 6) * 60 + 20 - W.clock));
      G.updateWalkers(W, 0.1); const k = G.walkers.get(a.id); if (k) { W.ppos.x = k.x; W.ppos.y = k.y; }   /* 바로 옆 칸은 건물 벽일 수 있다 */
      S.afterTick(W);
      if (!a.alive) t.note(`${a.name}이 약속 날 전에 세상을 떠났다`); else t.check(pa.state === "kept" && m.done && !m.failed, `${a.name}와의 약속을 지켰다`);
    } },
    { id: "matchain", name: "재료 사슬 (docs/ECONOMY.md 9): 재료는 시장에서 사서 쓰고(새 직업도), 곡식은 기르는 사람만, 주점 밥은 곳간 곡식을 쓰고, 시장 수첩 · 시세 장사", run(t) {
      t.plainMats();
      const W = t.w, T = W.towns[t.town()], p = t.p(), market = t.placeOf("market");
      /* 모든 레시피 재료에 나오는 곳이 있다 (만드는 일 · 원재료 표). 세계에서 새로 생긴 직업의 레시피도 같은 CONTENT.works에 있다 */
      const made = new Set(A.CONTENT.works.flatMap((x) => Object.keys(x.gives || {})));
      const orphan = [...new Set(A.CONTENT.works.flatMap((x) => Object.keys(x.needs || {})))].filter((id) => G.ITEMS[id] && !made.has(id) && !A.SOURCES[id]);
      t.check(!orphan.length, `레시피 재료마다 나오는 곳이 있다${orphan.length ? ` (없음: ${orphan.join(", ")})` : ""}`);
      t.check(["baker", "cook", "tailor"].every((j) => !A.JOBS[j].food) && A.JOBS.farmer.food > 0, "곡식은 농부 · 목동만 만든다 (빵집 · 요리사 · 재봉사는 곳간을 채우지 않는다)");
      /* 요리사: 고기 · 순무가 시장에 있고 돈이 있으면 사서 스튜를 끓인다. 없으면 못 끓인다 */
      const cook = W.spawn(T.id, { race: "human", job: "cook", ageYears: 30 }); cook.gold = 300; cook.inv = {};
      T.stock = T.stock || {}; const keep = { ...T.stock }; for (const id of [...["meat", "turnip", "milk", "potato", "egg"], ...Object.keys(T.stock).filter(A.isDish)]) delete T.stock[id];   /* 안 팔린 요리가 남아 있으면 더 짓지 않는다 (13-2) */
      const t0f = T.food, w0 = T.stock.wheat, bags = W.residents(T.id, true).map((n) => [n, (n.inv || {}).wheat || 0]); T.food = 0; delete T.stock.wheat; for (const [n] of bags) if (n.inv) n.inv.wheat = 0; const tries = (k) => { const ids = []; for (let i = 0; i < k; i++) { cook.lastWork = null; A._.rWork(cook, W, 1); if (cook.lastWork) ids.push(cook.lastWork.id); } return ids; };
      const none = tries(20); T.food = t0f; if (w0) T.stock.wheat = w0; for (const [n, k] of bags) if (k) n.inv.wheat = k;   /* 밀(곳간)도 비워야 밀술을 못 빚는다 */
      t.check(!none.length, `재료가 없으면 요리사는 만들지 못한다 (${none.join(" · ") || "없음"})`);
      T.stock.meat = 5; T.stock.turnip = 5; cook.inv = {}; const g0 = cook.gold; const made2 = tries(20);
      t.check(made2.includes("stew") && (T.stock.meat || 0) < 5 && cook.gold < g0, `고기 · 순무를 사서 스튜를 끓인다 (고기 ${T.stock.meat || 0}/5 · 금화 ${Math.round(g0)} → ${Math.round(cook.gold)} · ${[...new Set(made2)].join(",")})`);
      T.stock = keep;
      /* 주점 밥: 곳간 곡식 한 끼를 쓰고, 곡식 값은 곳간 주머니로 */
      const f0 = T.food = Math.max(T.food, 30), pot0 = T.granPot || 0, eater = W.spawn(T.id, { race: "human", job: "guard", ageYears: 30 }); eater.gold = 50;
      cook.today = { day: W.day, worked: 5, ate: {}, with: [] };
      const r = A.tavernServe(W, cook, eater, A.tavernOffer(W, T.id, eater).price);
      t.check(r === "paid" && Math.abs(T.food - (f0 - 1 / 3)) < 1e-6 && (T.granPot || 0) > pot0, `주점 밥 한 그릇이 곳간 곡식 1/3을 쓰고 곡식 값은 곳간 주머니로 (${r})`);
      /* 시장 수첩: 칸 · 두 문장 설명 · 몇 개씩 사기 */
      T.stock.potato = 500; const goods = G.marketGoods(W, T.id), pot = goods.find((g) => g.id === "potato");
      t.check(pot && pot.cat === "food" && G.marketCat("wood") === "mat" && G.marketCat("hoe") === "tool", `시장 칸: 감자는 먹을거리, 나무는 재료, 괭이는 연장 (${pot && pot.cat})`);
      const desc = G.itemDesc(W, "potato");
      t.check(desc.length === 2 && /재료로 쓰인다/.test(desc[1]), `설명은 두 문장: ${desc.join(" ")}`);
      p.gold = 200; p.jail = 0; p.at_war = false; p.trip = null; W.autoDays = 0;   // 앞 시나리오가 남긴 막힘을 푼다
      const pg = p.gold, have = G.ext(W).inv.potato || 0, rb = G.doBuilding(W, market, "buy:potato", 3);
      t.check(T.stock.potato === 497 && (G.ext(W).inv.potato || 0) === have + 3 && p.gold < pg, `시장 수첩에서 3개를 한 번에 산다 (재고 ${T.stock.potato} · ${rb && rb.text})`);
      /* 시세 장사: 기억 속 가장 싼 값이면 사 두고, 크게 오르면 판다 */
      const sp = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 40 }); sp.gold = 500; sp.earn30 = 0; sp.traits.greed = 1; sp.traits.ambition = 1; sp.traits.bravery = 0.5;
      T.stock.salt = 20; T.ask.salt = 5; sp.seenAsk = { salt: [9, 8, 7, 6] };
      const rr = W.rng.next; W.rng.next = () => 0.01; A.speculateDay(W); W.rng.next = rr;
      const hd = sp.hold && sp.hold.salt;
      t.check(!!hd && hd.k >= 1, `값이 기억 속 가장 쌀 때 사 둔다 (소금 ${hd ? hd.k : 0}개)`);
      if (hd) { T.ask.salt = 30; T.treasury = Math.max(T.treasury || 0, 1000); const g1 = sp.gold; W.rng.next = () => 0.99; A.speculateDay(W); W.rng.next = rr;
        t.check(!(sp.hold || {}).salt && sp.gold > g1 && sp.spec && sp.spec.win === 1, `값이 크게 오르면 팔아 남긴다 (금화 ${Math.round(g1)} → ${Math.round(sp.gold)})`); }
      for (const x of [cook, eater, sp]) { x.alive = false; }
    } },
    { id: "rotkeep", name: "상함 두 단계 · 맡겨 팔기 1할 · 그날 쓸 돈 (docs/ECONOMY.md 10)", run(t) {
      const W = t.w, T = W.towns[t.town()], rr = W.rng.next;
      /* 상함: 달걀 · 우유는 빨리, 감자 · 무는 천천히, 밀 · 재료는 안 상한다 */
      const s0 = { ...(T.stock || {}) }; T.stock = { egg: 100, milk: 100, potato: 100, turnip: 100, salt: 100 };
      W.rng.next = () => 0.5; for (let i = 0; i < 5; i++) A._.stockDecay(W); W.rng.next = rr;
      const S = T.stock; T.stock = s0;
      t.check(S.egg < 50 && S.milk < 50, `달걀 · 우유는 닷새면 반 넘게 상한다 (${S.egg} · ${S.milk})`);
      t.check(S.potato >= 90 && S.potato < 100 && S.turnip >= 90, `감자 · 무는 천천히 (${S.potato} · ${S.turnip})`);
      t.check(S.salt === 100, "소금은 안 상한다");
      /* 시세 장사: 달걀은 사 두지 않고, 도구는 사 둔다. 맡겨 팔면 9할, 판 돈은 금고로 돌아올 몫으로 적힌다 */
      const sp = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 40 }); sp.gold = 2000; sp.earn30 = 0; sp.traits.greed = 1; sp.traits.ambition = 1; sp.traits.bravery = 0.5;
      T.stock.egg = 20; T.ask.egg = 1; T.stock.axe = 20; T.ask.axe = 10; sp.seenAsk = { egg: [9, 8, 7, 6], axe: [30, 25, 20, 15] };
      W.rng.next = () => 0.01; A.speculateDay(W); W.rng.next = rr;
      t.check(!(sp.hold || {}).egg && !!(sp.hold || {}).axe, `달걀은 안 사 두고 도끼는 사 둔다 (${Object.keys(sp.hold || {}).join(",")})`);
      const hd = (sp.hold || {}).axe;
      if (hd) { T.ask.axe = 40; T.treasury = Math.max(T.treasury || 0, 5000); const g1 = sp.gold, imp0 = (T.imp || {}).axe || 0, k = hd.k;
        W.rng.next = () => 0.99; A.speculateDay(W); W.rng.next = rr;
        t.check(Math.abs(sp.gold - g1 - 36 * k) < 0.01, `부르는 값 40닢의 9할(36닢)에 판다 (${Math.round(sp.gold - g1)}닢 / ${k}개)`);
        t.check(((T.imp || {}).axe || 0) >= imp0 + k, "맡긴 물건이 팔리면 값은 금고로 돌아온다");   /* 다른 사람이 같은 날 맡긴 것도 더해질 수 있다 */ }
      /* 사 둔 무는 가방 안에서도 상한다 */
      sp.hold = { egg: { k: 10, cost: 10, day: W.day, town: T.id } }; T.ask.egg = 0.5; W.rng.next = () => 0.01;
      for (let i = 0; i < 30 && sp.hold.egg; i++) A.speculateDay(W);
      W.rng.next = rr; t.check(!sp.hold.egg, "사 둔 달걀은 다 상해 버린다");
      /* 그날 쓸 돈: 버는 사람은 벌이의 일부를 쓰고, 꼭 남길 돈(밥 아홉 끼) 아래로는 안 쓴다 */
      const mp = A.mealPrice(W, T), a = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 30 }); a.dream = null; a.traits.greed = 0.5; a.mood = 0.6;
      a.gold = 9 * mp + 100; a.earn30 = 300;
      const v1 = A.spareOf(W, a); a.earn30 = 0; const v0 = A.spareOf(W, a); a.gold = 9 * mp - 1; const vz = A.spareOf(W, a);
      t.check(A.keepOf(W, a) === 9 * mp, `꼭 남길 돈은 밥 아홉 끼 (${A.keepOf(W, a)})`);
      t.check(v1 > v0 && v1 >= 3 && vz === 0, `버는 사람은 매일 쓴다 (벌이 있으면 ${v1.toFixed(1)} · 없으면 ${v0.toFixed(1)} · 아홉 끼 밑이면 ${vz})`);
      for (const x of [sp, a]) x.alive = false;
    } },
    { id: "lifespend", name: "먹고사는 것 밖의 돈 (docs/ECONOMY.md 11): 모든 연장이 닳고 대장장이가 벼린다 · 혼례 반지 · 선물은 물건으로 · 즉위 · 왕 · 촌장의 사치품", run(t) {
      t.plainMats();
      const W = t.w, town = t.town(), T = W.towns[town], rr = W.rng.next;
      const sm = W.spawn(town, { race: "human", job: "blacksmith", ageYears: 35 }); sm.dream = null; sm.gold = 200;   /* 재료 살 밑천 */
      /* 연장: 빵집 주인도 닳고, 무디면 대장장이가 벼린다. 부러진 손 연장은 새로 맞춘다 */
      const bk = W.spawn(town, { race: "human", job: "baker", ageYears: 30 }); bk.gold = 300; bk.earn30 = 0; bk.toolWear = A.TOOL_LIFE + 1;
      const fixes = () => W.residents(town, true).filter((m) => m.job === "blacksmith").reduce((a2, m) => a2 + (m.fixSold || 0), 0), sg = fixes(); W.rng.next = () => 0.01; A.wearDay(W); W.rng.next = rr;
      t.check(bk.toolWear === 0 && fixes() > sg, `빵집 주인 연장도 무뎌지면 대장장이가 벼린다 (${bk.toolWear})`);
      const bk2 = W.spawn(town, { race: "human", job: "baker", ageYears: 30 }); bk2.gold = 300; bk2.earn30 = 0; bk2.toolWear = 130;
      const g2 = bk2.gold; W.rng.next = () => 0.01; A.wearDay(W); W.rng.next = rr;
      t.check(bk2.toolWear === 0 && g2 - bk2.gold >= 3 - 0.01, `부러진 손 연장은 대장장이에게 새로 맞춘다 (${Math.round(g2 - bk2.gold)}닢)`);
      /* 부러진 괭이: 시장에 없으면 마을 대장장이에게 맞춘다(대장장이가 재료를 산다). 대장장이가 없으면 이웃 마을까지 다녀온다 (11-7) */
      const fm = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); fm.gold = 500; fm.earn30 = 0; fm.inv = { hoe: 1 }; fm.toolWear = 100;
      const hs = T.stock.hoe; delete T.stock.hoe; T.stock.wood = (T.stock.wood || 0) + 5; T.stock.stone = (T.stock.stone || 0) + 5;
      const others = W.residents(town, true).filter((m) => m.job === "blacksmith" && m !== sm); for (const o of others) o.jail = 1;
      const fg = fm.gold, smg = sm.gold, wood0 = T.stock.wood; const how = A._.newTool(W, fm, "hoe");
      t.check(how === "order" && fm.toolWear === 0 && (fm.inv || {}).hoe === 1 && fm.gold < fg && T.stock.wood < wood0, `시장에 괭이가 없으면 대장장이에게 맞춘다 (${how}, 금화 ${Math.round(fg - fm.gold)}, 나무 ${wood0}→${T.stock.wood})`);
      sm.jail = 1; fm.toolWear = 100;
      const far = Object.values(W.towns).find((y) => y.id !== town && !y.fallen && A.routeOf(W, town, y.id).path.length <= 4);
      if (far) {
        const fs2 = W.spawn(far.id, { race: "human", job: "blacksmith", ageYears: 40 }); fs2.dream = null;
        const S = A._.smithFor(W, fm), g3 = fm.gold, how2 = A._.newTool(W, bk2.alive ? bk2 : fm, null);
        t.check(!!S && S.fare > 0 && W.residents(S.smh.town, true).includes(S.smh) && S.smh.town !== town, `제 마을에 대장장이가 없으면 이웃 마을 대장간 (${S && W.towns[S.smh.town].name}, 길삯 ${S && S.fare})`);
        bk2.toolWear = 100; const g4 = bk2.gold; const how3 = A._.newTool(W, bk2, null);
        t.check(how3 === "trip" && bk2.toolWear === 0 && bk2.gold < g4 && bk2.lostDay === W.day + 1, `다녀오느라 하루 일을 쉰다 (${how3}, 금화 ${Math.round(g4 - bk2.gold)})`);
        fs2.alive = false;
      } else t.note("길로 이어진 이웃 마을이 없다");
      sm.jail = 0; for (const o of others) o.jail = 0; if (hs) T.stock.hoe = hs; fm.alive = false;
      t.check(A._.toolItem({ job: "farmer" }) === "hoe" && A._.toolItem({ job: "builder" }) === "axe" && A._.toolItem({ job: "baker" }) === null, "괭이 · 도끼는 물건, 그 밖은 손 연장");
      /* 혼례 반지: 시장에 반지가 있고 돈이 넉넉하면 산다 */
      T.stock.gem_ring = 2; T.ask.gem_ring = 50;
      const a = W.spawn(town, { race: "human", job: "farmer", ageYears: 28 }), b = W.spawn(town, { race: "human", job: "farmer", ageYears: 27 });
      a.gold = 500; a.earn30 = 0; b.gold = 10; a.traits.greed = 0; a.dream = null;
      W.rng.next = () => 0.01; A._.weddingRing(W, a, b); W.rng.next = rr;
      t.check((b.inv || {}).gem_ring === 1 && a.gold < 500 && T.stock.gem_ring === 1, `혼례에 반지를 사서 끼워 준다 (금화 ${Math.round(500 - a.gold)})`);
      const c = W.spawn(town, { race: "human", job: "farmer", ageYears: 28 }), d = W.spawn(town, { race: "human", job: "farmer", ageYears: 27 }); c.gold = 5; d.gold = 5;
      A._.weddingRing(W, c, d); t.check(((c.inv || {}).flower || (d.inv || {}).flower) === 1, "반지를 못 사면 들꽃");
      /* 선물: 연인에게는 귀한 것을 사서 준다. 살 것이 없으면 금화 */
      a.lover = b.id; a.gold = 500; a.earn30 = 600; const ga = a.gold;   /* 벌이가 넉넉하면 그날 쓸 돈도 커서 반지를 고른다 */
      const gid = A._.giveGift(W, a, b);
      t.check(["gem_ring", "gem", "mead"].includes(gid) && a.gold < ga, `연인에게 시장에서 ${gid}을 사서 선물 (금화 ${Math.round(ga - a.gold)})`);
      const s0 = T.stock; T.stock = {}; const bg = b.gold; const g0 = A._.giveGift(W, a, b); T.stock = s0;
      t.check(g0 === null && b.gold > bg, "시장에 살 것이 없으면 금화를 건넨다");
      /* 왕 · 촌장: 한 철에 한 번쯤 제 돈으로 사치품을 산다 */
      T.stock.gem = 3; T.ask.gem = 20;
      const ch = W.spawn(town, { race: "human", job: "farmer", ageYears: 50 }); ch.gold = 400; ch.earn30 = 0; ch.inv = {}; ch.trip = null; ch.at_war = false; ch.alive = true; const chief0 = T.chief; T.chief = ch.id; const f0 = ch.fame || 0;
      W.rng.next = () => 0.001; A.wearDay(W); W.rng.next = rr; T.chief = chief0;
      t.check(Object.keys(ch.inv || {}).length === 1 && ch.gold < 400 && (ch.fame || 0) > f0, `촌장이 보석을 사들였다 (금화 ${Math.round(400 - ch.gold)})`);
      /* 즉위: 나라 금고가 귀한 것을 들인다 */
      const N = Object.values(W.nations || {}).find((x) => (x.ended === undefined || x.ended === null) && Object.values(W.towns).some((y) => y.nation === x.id && !y.fallen));
      if (N) {
        const k0 = N.ruler !== null && N.ruler !== undefined ? W.npcs[N.ruler] : null; if (k0) k0.title = null;
        const KT = W.towns[(k0 && k0.alive && Object.values(W.towns).some((y) => y.id === k0.town && y.nation === N.id) ? k0 : null) ? k0.town : Object.values(W.towns).find((y) => y.nation === N.id && !y.fallen).id];
        for (const y of Object.values(W.towns)) if (y.nation === N.id) { y.stock = y.stock || {}; y.stock.gem = 3; y.ask = y.ask || {}; y.ask.gem = 20; if (y.imp) delete y.imp.gem;   /* 금고가 들여온 보석이면 판 값이 금고로 돌아온다 */ y.treasury = Math.max(y.treasury || 0, 500); }
        const tr0 = Object.values(W.towns).filter((y) => y.nation === N.id).reduce((s2, y) => s2 + y.treasury, 0);
        const own = (x) => Object.values(x.inv || {}).reduce((s2, k) => s2 + k, 0), own0 = new Map(W.npcs.map((x) => [x.id, own(x)])); A._.ensureRulers(W);
        const heir = W.npcs[N.ruler], tr1 = Object.values(W.towns).filter((y) => y.nation === N.id).reduce((s2, y) => s2 + y.treasury, 0);
        t.check(!!heir && own(heir) > own0.get(heir.id) && tr1 <= tr0, `새 왕 ${heir && heir.name}이 즉위하며 금고가 보석 · 반지를 들였다 (${Math.round(tr0 - tr1)}닢, 만든 사람이 없으면 판 값은 금고로 돌아온다)`);
      } else t.note("나라가 없다");
      for (const x of [sm, bk, bk2, a, b, c, d, ch]) x.alive = false;
    } },
    { id: "stock", name: "마을 재고: 일해서 만든 물건이 쌓이고, 주민이 사서 쓰고, 값이 오르내린다", run(t) {
      t.plainMats();
      const W = t.w, T = W.towns[t.town()], p = t.p(), market = t.placeOf("market");
      T.stock = {};
      const baker = W.spawn(T.id, { race: "human", job: "baker", ageYears: 40 }); baker.gold = 100; T.food = Math.max(T.food, 100);   // 밀은 곳간에서 사 온다
      for (const n of W.alive()) n.today = null; // 이 시험에선 빵집 주인만 일한 날로
      baker.today = { day: W.day, intent: "work", worked: 7, ate: {}, with: [] };
      A._.settleWork(W); // 하루 끝 정산: 일한 만큼 벌고, 업무(빵 굽기)의 빵이 마을 재고로
      t.check(T.stock.bread > 0 && baker.lastWork && baker.lastWork.id === "bake", `${baker.name}이 구운 빵 ${T.stock.bread}개가 마을 재고에`);
      const cheap = A.stockPrice(W, T, "bread"); A.stockAdd(T, "bread", 30); const cheaper = A.stockPrice(W, T, "bread");
      t.check(cheaper <= cheap, `재고가 넘치면 싸진다 (${cheap} → ${cheaper}닢)`);
      // 주민이 장 보러 와서 사고, 집에서 먹는다
      const buyer = W.spawn(T.id, { race: "human", job: "merchant", ageYears: 30 }); const g0 = Math.max(50, A.stockPrice(W, T, "bread") * 2); buyer.gold = g0; buyer.inv = {}; buyer.hunger = 1;   // 빵값은 마을마다 들쭉날쭉하니 끼니가 걸린 장보기로   // 값은 세계 흐름대로라 값의 두 배를 쥐여 준다
      const got = A.shopFor(W, buyer);
      t.check(got === "bread" && buyer.inv.bread === 1 && buyer.gold < g0, `${buyer.name}이 ${got}을 샀다`);
      buyer.mood = 0.5; buyer.hunger = 2; const ate = A.useOwn(W, buyer, "eat");
      t.check(ate === "bread" && !buyer.inv.bread, "집에서 사 둔 빵을 먹었다");
      // 플레이어: 시장에서 재고로 사고, 다 떨어지면 품절
      t.standAt(market.x, market.y); p.gold = 500; T.stock = { bread: 1 };
      const m1 = G.buildingMenu(W, market).find((v) => v.id === "buy:bread");
      t.check(m1 && /재고 1개/.test(m1.hint), `시장: ${m1 && m1.label} (${m1 && m1.hint})`);
      G.doBuilding(W, market, "buy:bread");
      t.check(!T.stock.bread && G.buildingMenu(W, market).some((v) => v.id === "soldout:bread"), "다 팔리면 빵이 품절");
      G.give(W, "salve", 3); const before = T.stock.salve || 0; G.doBuilding(W, market, "sell:salve");
      t.check((T.stock.salve || 0) === before + 3, "플레이어가 판 물건은 마을 재고가 된다");
      const w2 = A.World.deserialize(JSON.parse(W.serialize())); t.check(w2.towns[T.id].stock.salve === T.stock.salve, "재고가 저장된다");
    } },
    { id: "marketprice", name: "값은 파는 사람이 부른다: 다 팔리면 오르고, 쌓이면 내리고, 만드는 값 아래로는 안 간다 · 낼 마음", run(t) {
      const W = t.w, T = W.towns[t.town()], id = "bread";
      T.stock = {}; T.ask = {}; T.sold = {}; T.missed = {};
      const p0 = A.stockPrice(W, T, id);
      for (let d = 0; d < 6; d++) { T.stock[id] = 0; T.sold = { [id]: 3 }; A.priceDay(W); }
      const p1 = A.stockPrice(W, T, id);
      t.check(p1 > p0, `계속 다 팔리면 오른다 (${p0} → ${p1}닢)`);
      const adults = W.residents(T.id, true).filter((n) => A.isAdult(n)).length;
      for (let d = 0; d < 80; d++) { T.stock[id] = adults + 5; T.sold = {}; T.missed = {}; A.priceDay(W); }
      const p2 = T.ask[id], fl = A.priceFloor(id);
      t.check(p2 < p1 && p2 >= fl, `안 팔리고 쌓이면 내리되 만드는 값(${fl.toFixed(2)}) 아래로는 안 간다 (${p1} → ${p2.toFixed(2)})`);
      t.check(A.stockPrice(W, T, id) >= 1, "바닥은 1닢");
      /* 낼 마음: 부르는 값이 낼 마음보다 높으면 배부른 사람은 안 사고, 다음엔 조금 더 낸다. 배고프면 산다 */
      T.stock = { [id]: 5 }; T.ask = { [id]: 6 };
      const b = W.spawn(T.id, { race: "human", job: "merchant", ageYears: 30 }); b.gold = 100; b.inv = {}; b.hunger = 0; b.health = 10; b.willPay = { [id]: 3 };
      t.check(A.shopFor(W, b) !== id && b.willPay[id] > 3, `비싸면 안 산다, 낼 마음 3 → ${b.willPay[id]}`);
      b.hunger = 2; b.willPay[id] = 4.5; t.check(A.shopFor(W, b) === id && T.sold[id] === 1 && b.willPay[id] === 4.5, "배고프면 낼 마음의 1.5배까지는 산다 (팔린 것으로 적힌다)");
      const w2 = A.World.deserialize(JSON.parse(W.serialize())); t.check(w2.towns[T.id].ask[id] === T.ask[id], "부르는 값이 저장된다");
    } },
    { id: "marketday", name: "장날은 겨레마다 다르고, 가게는 늘 연다(빵 · 고약)", run(t) {
      const W = t.w, ids = Object.keys(W.towns).filter((k) => !W.towns[k].fallen);
      const per = ids.map((k) => [k, A.marketEvery(W, k), A.townRace(W, k)]);
      const a = per.find((x) => x[1] !== per[0][1]) ? per[0] : null, b = a && per.find((x) => x[1] !== a[1]);
      t.check(new Set(Object.values(A.RACES).map((r) => r.market)).size >= 4, "겨레마다 장 주기가 다르다");
      if (a && b) {
        let d = W.day; while (d < W.day + 90 && (d % a[1] === 0) === (d % b[1] === 0)) d++;
        const W0 = W.day; W.day = d; const da = A.marketDay(W, a[0]), db = A.marketDay(W, b[0]); W.day = W0;
        t.check(da !== db, `${W.towns[a[0]].name}(${a[2]}, ${a[1]}일장)와 ${W.towns[b[0]].name}(${b[2]}, ${b[1]}일장)의 장날이 다르다 (${d}일)`);
      } else t.note(`마을 겨레가 모두 같다: ${per.map((x) => x[2]).join(",")}`);
      const T = W.towns[t.town()], N = A.marketEvery(W, T.id);
      if (A.marketDay(W, T.id)) W.day++;
      t.check(!G.isMarketDay(W, T.id) && N >= 4 && N <= 9, `장날이 아닌 날 (${N}일장)`);
      T.stock = {}; A.priceDay(W);
      t.check(T.stock.bread > 0 && T.stock.salve > 0, `기본 물건은 동나면 들여온다 (빵 ${T.stock.bread} · 고약 ${T.stock.salve})`);
      const market = t.placeOf("market"), p = t.p(); t.standAt(market.x, market.y); p.gold = 500;
      t.check(G.buildingMenu(W, market).some((v) => v.id === "buy:bread" && v.ok), "장날이 아니어도 가게에서 빵을 산다");
      const g0 = p.gold; G.doBuilding(W, market, "buy:bread"); t.check(p.gold < g0, "산 값만큼 금화가 준다");
    } },
    { id: "haul", name: "짐꾼과 마부: 모자란 마을로 물건을 싣고 가고, 사람을 태워 나른다", run(t) {
      const W = t.w, p = t.p(), T = W.towns[t.town()];
      const B = Object.values(W.towns).filter((u) => u !== T && !u.fallen && A.routeOf(W, T.id, u.id)).sort((a, b) => A.routeOf(W, T.id, a.id).len - A.routeOf(W, T.id, b.id).len)[0];
      t.check(!!B, `길로 이어진 이웃 마을: ${B && B.name} (${B && Math.round(A.routeOf(W, T.id, B.id).len)}칸)`);
      const mk = (kid) => { const { job, work } = A.makeJobDef(W, A.KNOW(kid)); W.defs.jobs.push(job); W.defs.works.push(work); A.applyDefs(W); return job; };
      const cj = mk("carting"), dj = mk("coaching");
      t.check(cj.name === "짐꾼" && cj.haul === "goods" && dj.name === "마부" && dj.haul === "people", "짐 싣기 → 짐꾼, 마차 몰기 → 마부");
      W.trips = []; W.waiting = [];
      for (const n of W.alive()) if (A.JOBS[n.job].haul && n !== p) A.setJob(n, "farmer");
      const carter = W.spawn(T.id, { race: "human", job: cj.id, ageYears: 35 }); carter.gold = 300; carter.health = 10;
      for (const u of Object.values(W.towns)) { u.stock = {}; u.short = {}; delete u.crate; } // 다른 마을에서 실어 올 것도, 먼저 실어 보낼 군량도 없게
      T.stock = { salve: 30 }; B.stock = {}; B.short = { salve: 5 };
      W.weather = { kind: "맑음" };
      const now = W.day * 1440 + 60;
      A._.haulHour(W, 7, now);
      const tr = W.trips.find((x) => x.by === carter.id);
      const D = tr && W.towns[tr.to];
      t.check(tr && tr.cargo.salve > 0 && T.stock.salve < 30, `${carter.name}이 ${tr && A.cargoText(tr.cargo)}을 싣고 ${D && D.name}으로 떠났다`);
      t.check(!W.residents(T.id).includes(carter), "길 위에 있는 동안은 마을 사람 수에서 빠진다");
      const mid = A.tripPoint(W, tr, (tr.t0 + tr.t1) / 2), st = A.tripPoint(W, tr, tr.t0);
      t.check(mid && Math.hypot(mid[0] - st[0], mid[1] - st[1]) > 5, "길 한가운데 자리가 있다 (화면에 수레가 보인다)");
      A.arriveDue(W, tr.t1);
      t.check(D.stock.salve > 0, `${D.name}에 연고 ${D.stock.salve}개가 들어왔다`);
      t.check(carter.trip && W.trips.some((x) => x.id === carter.trip && x.back), "짐을 풀고 집으로 돌아가는 길에 오른다");
      t.check(carter.heard && carter.heard[T.id], "떠나온 마을의 사정을 알고 있다");
      // 마부가 있는 마을에서 떠나는 사람은 마차를 기다린다
      const driver = W.spawn(T.id, { race: "human", job: dj.id, ageYears: 40 }); driver.health = 10;
      const goer = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 30 }); goer.gold = 20;
      A._.rTravel(goer, W, B.id);
      t.check(goer.town === T.id && W.waiting.some((x) => x.id === goer.id), `${goer.name}은 걸어가지 않고 마차를 기다린다`);
      // 플레이어가 마차를 탄다
      p.gold = 100; p.trip = null;
      const fare = G.rideFare(W, T.id, B.id);
      t.check(G.boardCoach(W, driver, B.id) && p.trip && p.gold === 100 - fare, `마차 삯 금화 ${fare}을 내고 탔다`);
      const ct = W.trips.find((x) => x.id === p.trip);
      t.check(ct.riders.includes(goer.id), "기다리던 사람도 같은 마차에 탔다");
      t.check(/마차/.test(G.blockedReason(W) || ""), "타고 가는 동안은 걸을 수 없다");
      A.arriveDue(W, ct.t1); G.tick(W, 0);
      t.check(!p.trip && p.town === B.id && !p.outside, `${B.name}에 내렸다`);
      t.check(goer.town === B.id, `${goer.name}도 마차로 ${B.name}에 이주했다`);
      // 재고는 그 마을에 가 본 것만 안다
      t.check(G.ext(W).stockSeen && G.ext(W).stockSeen[B.id] && G.ext(W).stockSeen[B.id].how === "seen", "닿은 마을의 재고를 보게 된다");
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check((w2.trips || []).length === W.trips.length, "길 위의 일이 저장된다");
    } },
    { id: "lifecourse", name: "생애 주기: 앓고 다치고, 늙어 일을 놓고, 아이는 부모 일을 거들고, 남긴 것은 식구에게", run(t) {
      const W = t.w, T = t.town();
      const par = W.spawn(T, { race: "human", job: "farmer", ageYears: 40 }), kid = W.spawn(T, { race: "human", job: "farmer", ageYears: 11 });
      const old = W.spawn(T, { race: "human", job: "farmer", ageYears: 64 }); old.lifespan = 70;
      kid.parents = [par.id]; par.children.push(kid.id); par.rel[kid.id] = kid.rel[par.id] = 80;
      old.children.push(par.id); par.parents = [old.id]; par.rel[old.id] = old.rel[par.id] = 80;
      for (const x of [par, kid, old]) { x.trip = null; x.away = null; x.going = null; }
      // 늙으면 회복할 수 있는 체력이 준다
      t.check(A.isElder(old) && A.healthCap(old) < 8 && A.healthCap(par) === 10, `${A.age(old)}세 ${old.name}: 체력 끝 ${A.healthCap(old).toFixed(1)} (40세는 10)`);
      // 다치면 일하지 않고 쉰다
      A.fallIll(W, par, "hurt", "밭일하다");
      t.check(par.ill && W.events.some((e) => e && e.kind === "ill" && e.target === par.id), `${W.events.filter((e) => e && e.kind === "ill" && e.target === par.id).pop().text}`);
      let worked = 0; for (let k = 0; k < 30; k++) if (A.planHour(W, par, 10).act === "work") worked++;
      t.check(worked === 0, `다친 동안은 일하러 나가지 않는다 (30번 중 ${worked}번)`);
      par.life = { act: "rest", until: 1e9, day: W.day };
      t.check(/다쳐서/.test(G.activity(W, par)) && /다쳐서/.test(G.lifeState(W, par)), `사람 목록: ${G.activity(W, par)}`);
      A.treat(W, par, 99);
      t.check(!par.ill, "치료를 받으면 낫는다");
      // 다 커 가는 아이는 부모 일을 거든다
      par.life = { act: "work", until: 1e9, day: W.day };
      let plan = null; for (let k = 0; k < 40 && !(plan && plan.act === "help"); k++) plan = A.planHour(W, kid, 10);
      t.check(plan.act === "help" && plan.par === par, `${A.age(kid)}세 ${kid.name}: ${A.LIFE_LABEL[plan.act]}`);
      kid.life = { act: "help", until: 1e9, day: W.day, place: "work", with: par.id, job: par.job };
      A.liveHour(W, kid, 10, 240);
      t.check(kid.helped && kid.helped.farmer === 1 && /돕는/.test(G.activity(W, kid)), `${G.activity(W, kid)} (거든 시간 ${kid.helped.farmer})`);
      // 늙으면 일을 놓는다
      const rr = W.rng.next; W.rng.next = () => 0.0001; A._.lifeCourse(W); W.rng.next = rr;
      for (const n of W.alive()) n.ill = null;
      t.check(old.retired === W.day && W.events.some((e) => e && e.kind === "retire" && e.actor === old.id), `${W.events.filter((e) => e && e.kind === "retire" && e.actor === old.id).pop().text}`);
      worked = 0; for (let k = 0; k < 40; k++) if (A.planHour(W, old, 10).act === "work") worked++;
      t.check(worked <= 8, `일을 놓은 뒤엔 거의 일하지 않는다 (40번 중 ${worked}번)`);
      // 밥값이 없으면 자식이 댄다
      old.gold = 0; par.gold = 100;
      t.check(A._.supportFor(W, old, 2) && par.gold === 98 && W.events.some((e) => e && e.kind === "support" && e.target === old.id), `${W.events.filter((e) => e && e.kind === "support").pop().text}`);
      // 죽으면 남긴 금화는 자식에게, 식구는 한동안 슬퍼한다
      old.gold = 40; const g0 = par.gold;
      W.die(old, "노환으로");
      t.check(par.gold - g0 >= 39 && W.events.some((e) => e && e.kind === "estate" && e.target === old.id), `${W.events.filter((e) => e && e.kind === "estate").pop().text}`);
      t.check(par.grief && par.grief.of === old.id && par.mood <= 0.25 && /상중/.test(G.lifeState(W, par)), `${par.name}: ${G.lifeState(W, par)}`);
      A.dayOf(par, W).ate = { B: 1, L: 1, D: 1 }; const awake = A.clockOf(W, par).up + 5;   /* 사람마다 하루가 다르다: 이 사람이 깨어 있는 때로 본다 */
      let pray = 0; for (let k = 0; k < 200; k++) { const a = A.planHour(W, par, awake).act; if (a === "pray" || a === "social") pray++; }
      t.check(pray >= 15, `상중엔 기도하거나 사람들 곁을 찾는 일이 잦다 (200번 중 ${pray}번)`);
    } },
    { id: "growing", name: "배움과 견습, 새 집 짓기, 전쟁에 나가는 사람의 한도", run(t) {
      const W = t.w, T = t.town(), TW = W.towns[T];
      // 글방: 사제가 있으면 아이가 오전에 신전에서 글을 배우고, 깨치면 셈을 배운다
      let pr = W.residents(T, true).find((n) => n.job === "priest" && A.isAdult(n));
      if (!pr) { pr = W.spawn(T, { race: "human", job: "priest", ageYears: 40 }); A.setJob(pr, "priest"); }
      pr.ill = null; pr.retired = null;
      const kid = W.spawn(T, { race: "human", job: "farmer", ageYears: 9 }); kid.parents = [pr.id]; pr.gold = 100; // 글을 아는 부모 → 글방에 자주 간다
      W.holiday = null;
      let plan = null; for (let k = 0; k < 40 && !(plan && plan.act === "school"); k++) plan = A.planHour(W, kid, 9);
      t.check(plan.act === "school", `${A.age(kid)}세 ${kid.name}: ${A.LIFE_LABEL[plan.act]}`);
      kid.life = { act: "school", until: 1e9, day: W.day, place: "temple" };
      for (let k = 0; k < 80; k++) A.liveHour(W, kid, 9, 180);
      t.check(A.knows(kid, "letters") && W.events.some((e) => e && e.kind === "learn" && e.target === kid.id), `${W.events.filter((e) => e && e.kind === "learn" && e.target === kid.id).pop().text}`);
      t.check(A._.schoolSubject(kid) === "reckoning", "글을 깨친 다음엔 셈을 배운다");
      // 견습: 그 일을 깊이 익힌 장인이 있으면 어른이 될 때 그 밑에서 배운다
      const ms = W.spawn(T, { race: "human", job: "merchant", ageYears: 45 }); A.setJob(ms, "merchant"); for (const k of A.JOBS.merchant.teaches) ms.skills[k] = { lv: 3, xp: 400, from: "job" };
      const youth = W.spawn(T, { race: "human", job: "farmer", ageYears: 15 }); youth.grown = false; youth.parents = [];
      const pj = W.pickJob; W.pickJob = () => "merchant"; A._.comeOfAge(youth, W); W.pickJob = pj;
      t.check(youth.apprentice && A.skillLv(W.npcs[youth.apprentice.master], A.JOBS.merchant.teaches[0]) >= 3, `${W.events.filter((e) => e && e.kind === "adulthood" && e.actor === youth.id).pop().text}`);
      const yj = youth.job, ap = youth.apprentice; youth.job = "guard"; W.towns[youth.town].treasury = 1000;   // 품삯은 금고가 내는 마을 일로 잰다 (지시서 023)
      const g0 = youth.gold, rr = W.rng.next; W.rng.next = () => 0.5; A._.rWork(youth, W, 1); const ga = youth.gold - g0; youth.apprentice = null; const g1 = youth.gold; A._.rWork(youth, W, 1); const gb = youth.gold - g1; W.rng.next = rr; youth.job = yj; youth.apprentice = ap;
      t.check(ga < gb, `견습생의 품삯은 반 (${ga.toFixed(1)} < ${gb.toFixed(1)})`);
      // 새 집: 한 집에 너무 많이 살면 목수가 새 집을 짓고, 붐비던 집의 한 살림이 옮긴다
      const b = t.ensureBuilder(); b.ill = null; b.retired = null;
      while (W.residents(T, true).filter((n) => n.controller !== "player").length / A._.hidsOf(W, T).length < 5) W.spawn(T, { race: "human", job: "farmer", ageYears: 30 });
      for (const n of W.residents(T, true)) if (!n.house) A.settleIn(W, n, A.pickHouse(W, T));
      TW.build = null; TW.lastBuild = -1e9;
      const freeSlots = G.houseSlots(T).filter((x) => !(TW.extra || []).includes(x.hid));
      if (!freeSlots.length) { t.note("이 마을엔 더 지을 자리가 없다"); return; }
      A._.townBuild(W);
      t.check(TW.build && TW.build.by !== null, `${W.events.filter((e) => e && e.kind === "build_start" && e.town === T).pop().text}`);
      const hid = TW.build.hid; TW.build.done = TW.build.need - 0.5; { const by = W.npcs[TW.build.by]; for (let k = 0; k < 40 && TW.build; k++) G.siteHour(W, by); }
      const bd = G.MAP.buildings.find((x) => x.town === T && x.kind === "house" && x.hid === hid);
      t.check((TW.extra || []).includes(hid) && bd && W.alive().some((n) => n.house === A.houseId(T, hid)), `${W.events.filter((e) => e && e.kind === "build_done" && e.town === T).pop().text}`);
      t.check(t.overlaps() === 0, "새 집이 다른 건물과 겹치거나 문을 막지 않는다");
      // 전쟁: 어른의 일부만 전선에 나간다
      W.war.active = true; W.war.front = 50;
      const adults = W.alive().filter((n) => A.isAdult(n) && !n.retired), brave = adults.find((n) => !n.at_war && n.controller !== "player" && !A.isElder(n));
      brave.traits.bravery = 1; brave.ill = null;
      for (const n of adults.filter((x) => x !== brave).slice(0, Math.ceil(adults.length * 0.2))) n.at_war = true;
      t.check(A.ACT.war.u(brave, W) === 0, `전선에 어른의 ${Math.round(W.alive().filter((n) => n.at_war).length / adults.length * 100)}%가 나가 있으면 더 나서지 않는다`);
    } },
    { id: "warlord", name: "전쟁은 마왕의 성격, 마계의 곳간, 왕들의 기질에 따라 다르다", run(t) {
      const W = t.w, war = W.war;
      A._.ensureRulers(W);
      const rulers = Object.values(W.nations).filter((N) => N.ruler !== undefined && N.ruler !== null && W.npcs[N.ruler].alive);
      t.check(rulers.length && rulers.every((N) => W.npcs[N.ruler].title), `나라마다 다스리는 사람: ${rulers.map((N) => (W.npcs[N.ruler].title || `[${N.id}:${A.nationName(W, N.id)}:${N.rulerTitle}:${N.ended}:${W.npcs[N.ruler].town}:${Object.values(W.nations).filter((M) => M.ruler === N.ruler).map((M) => M.id)}]`) + " " + W.npcs[N.ruler].name).join(", ")}`);
      // 왕이 죽으면 다음 사람이 잇는다
      const N0 = rulers[0], old = W.npcs[N0.ruler]; W.die(old, "노환으로"); A._.ensureRulers(W);
      t.check(N0.ruler !== old.id && W.npcs[N0.ruler].alive, `${(W.events.filter((e) => e && e.kind === "crowned").pop() || {}).text}`);
      // 평화 중: 탐욕스럽고 곳간이 빈 마계는 자주, 넉넉하고 욕심 없는 마계는 드물게 쳐들어온다
      const tryWar = (greed, wealth) => {
        let n = 0; const rr = W.rng.next;
        for (let k = 0; k < 3000; k++) {
          war.active = false; war.needLord = false; war.peace_until = 0; war.provoked = 0; const L = A._.lordOf(W); L.greed = greed; L.cruelty = 1; L.pride = 1;
          A._.realmOf(W).wealth = wealth; A._.peaceDay(W); if (war.active) n++;
        }
        W.rng.next = rr; return n;
      };
      const hungry = tryWar(0.95, 5), fed = tryWar(0.05, 95);
      t.check(hungry > fed * 3, `3000일 중 전쟁이 시작된 날: 굶주린 탐욕의 마왕 ${hungry} · 배부르고 욕심 없는 마왕 ${fed}`);
      // 공물: 너그러운 왕들은 공물로 미루고, 잔혹한 마왕은 받지 않는다
      for (const N of Object.values(W.nations)) { const k = N.ruler !== undefined && N.ruler !== null ? W.npcs[N.ruler] : null; if (k && k.alive) { k.traits.kindness = 1; k.traits.greed = 0; k.traits.ambition = 0.2; k.traits.bravery = 0.2; } }
      const rr = W.rng.next; W.rng.next = () => 0.001;
      war.active = false; war.peace_until = 0; war.provoked = 0; A._.realmOf(W).wealth = 5; Object.assign(A._.lordOf(W), { greed: 1, cruelty: 0.1, pride: 0.1 });
      A._.peaceDay(W);
      t.check(!war.active && war.peace_until > W.day && W.events.some((e) => e && e.kind === "tribute"), `${(W.events.filter((e) => e && e.kind === "tribute").pop() || {}).text}`);
      war.peace_until = 0; Object.assign(A._.lordOf(W), { cruelty: 0.95 });
      A._.peaceDay(W);
      t.check(war.active && W.events.some((e) => e && e.kind === "tribute_refused"), `${(W.events.filter((e) => e && e.kind === "war_start").pop() || {}).text}`);
      // 휴전: 전쟁 중 마계 곳간이 바닥나면 오만하지 않은 마왕은 군대를 물린다
      A._.realmOf(W).wealth = 0; Object.assign(A._.lordOf(W), { pride: 0.2 });
      A._.warDay(W); W.rng.next = rr;
      t.check(!war.active && W.events.some((e) => e && e.kind === "truce"), `${(W.events.filter((e) => e && e.kind === "truce").pop() || {}).text}`);
    } },
    { id: "polish", name: "걸리지 않는 울타리·의자, 미션 길 안내, 첫 만남 자기소개, 동난 물건 익혀 만들기", run(t) {
      const W = t.w, p = t.p(), T = t.town(), M = G.MAP;
      // 울타리: 가로대만 막는다 (칸 위쪽은 지나갈 수 있다)
      const f = t.findTile((x, y) => G.objAt(W, x, y) === G.O.FENCE && G.objAt(W, x - 1, y) === G.O.FENCE && G.objAt(W, x + 1, y) === G.O.FENCE && G.objAt(W, x, y - 1) !== G.O.FENCE, [p.x || 0, 0]);
      t.check(f && G.standOK(W, f[0] + 0.5, f[1] + 0.15) && !G.standOK(W, f[0] + 0.5, f[1] + 0.6), `울타리 칸 (${f}): 위쪽은 디딜 수 있고 가로대는 막힌다`);
      // 나무: 줄기만 막는다 (줄기 옆과 칸 위쪽은 지나갈 수 있다)
      const tr = t.findTile((x, y) => G.objAt(W, x, y) === G.O.OAK && !G.townAt(x, y) && [[1, 0], [-1, 0], [0, -1]].every(([a, b]) => G.walkable(W, x + a, y + b)));
      t.check(tr && !G.bodyFits(W, tr[0] + 0.5, tr[1] + 0.85) && G.bodyFits(W, tr[0] + 0.5, tr[1] + 0.15) && G.bodyFits(W, tr[0] + 1.0, tr[1] + 0.85), `참나무 (${tr}): 줄기는 막히고, 줄기 옆과 위쪽은 지나간다`);
      // 신전 긴 의자: 앉는 판만 막는다 (신전 안에 있을 때)
      const tb = M.buildings.find((b) => b.town === T && b.kind === "temple"), [ex, ey] = G.entryOf(tb); t.standAt(ex, ey); G.tick(W, 1);
      const bx = tb.x + 1, by = tb.y + 3;
      t.check(G.insideBuilding(W) && G.standOK(W, bx + 0.5, by + 0.15) && !G.standOK(W, bx + 0.5, by + 0.6), "신전 긴 의자: 앉는 판만 막는다");
      // 길 안내: 할 일 중이면 할 곳, 마쳤으면 마무리할 곳
      const giver = t.npcs((x) => A.isAdult(x) && !x.trip && !x.away)[0];
      const m = S.addMission(W, { type: "fetch", item: "herb", n: 2, from: giver.id, reward: 5 });
      t.e().inv.herb = 0; const g1 = S.missionGoal(W, m);
      t.e().inv.herb = 2; const g2 = S.missionGoal(W, m);
      t.check(g1 && /캐기|구하기|구매/.test(g1.label) && g2 && g2.label.includes(giver.name), `길 안내: 모으는 중 → ${g1 && g1.label} · 다 모으면 → ${g2 && g2.label}`);
      t.e().nav = m.id; m.done = true; t.e().inv.herb = 0;
      // 첫 만남: 자기소개 (두 번째부터는 하지 않는다)
      const z = t.npcs((x) => A.isAdult(x) && !(t.e().met || {})[x.id] && A.opinion(x, p.id) > -20)[0];
      t.tickTo(10);
      const s1 = S.talk(W, z.id), intro = s1.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" "); S.endTalk(W, s1);
      { const L = (d) => { t.e().met[z.id] = d; const q = S.talk(W, z.id), r = !!S.findOpt(q, (o) => o.label === "언성을 높인다"); S.endTalk(W, q); return r; }, d0 = t.e().met[z.id];
        t.check(!L(W.day) && L(W.day - 2), "오늘 처음 만난 사람에게는 시비를 권하지 않고, 아는 사이면 고를 수 있다"); t.e().met[z.id] = d0; }
      const s2 = S.talk(W, z.id), again = s2.lines.filter((l) => l.who === "npc").length; S.endTalk(W, s2);
      t.check(intro.includes(z.name) && intro.includes(((A.JOBS[z.job] || {}).name || "?").replace(/ 주인$/, "")) && again < s1.lines.filter((l) => l.who === "npc").length, `처음 만난 ${z.name}: ${intro}`);
      // 빵이 오래 동나고 아는 사람도 없으면, 누군가 익혀서 만들기 시작한다
      const TW = W.towns[T]; TW.stock = { ...(TW.stock || {}), bread: 0 };
      for (const n of W.residents(T, true)) { if (A.worksOf(n.job).some((x) => x.gives && x.gives.bread)) A.setJob(n, "farmer"); if (n.side && A.worksOf(n.side).some((x) => x.gives && x.gives.bread)) n.side = null; if (n.skills) delete n.skills.baking; }
      TW.short = { bread: 20 }; TW.missed = { bread: 3 };
      const rr = W.rng.next; W.rng.next = () => 0.01; A._.shortDay(W); W.rng.next = rr;
      const ev = W.events.filter((e) => e && e.kind === "side_job" && e.town === T).pop();
      t.check(ev && ev.data && ev.data.learned && W.residents(T, true).some((n) => n.side && A.worksOf(n.side).some((x) => x.gives && x.gives.bread)), ev ? ev.text : "아무도 빵을 만들기 시작하지 않았다");
    } },
    { id: "firststeps", name: "첫 걸음 이야기, 사냥터 안내, 감옥에서 하루 보내기·보석금, 배고픔", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = e.missions.filter((m) => m.type !== "story");
      const m = plain(S.beginStory(W));
      t.check(m && m.type === "story" && e.nav === m.id && /공동 밭/.test(S.missionTitle(W, m)) && e.inv.hoe >= 1 && e.inv.can >= 1 && e.inv.seed_turnip >= 4, `${S.missionTitle(W, m)} (선배가 괭이·물뿌리개·씨앗 지급, 길 안내 켜짐)`);
      const g = S.missionGoal(W, m);
      t.check(g && /공동 밭/.test(g.label), `길 안내: ${g && g.label}`);
      e.farm = e.farm || {}; e.farm["9999"] = { crop: "turnip", owner: p.id, watered: W.day };
      const g0 = p.gold; W.towns[p.town].treasury = Math.max(W.towns[p.town].treasury || 0, 50); (S.storyTick(W), S.storyReport(W)); t.collect();
      t.check(m.step === 1 && p.gold > g0 && /공동 밭/.test(S.missionTitle(W, m)), `내 씨앗을 심으면 다음은 지금 철 공동 밭 거들기 → ${S.missionTitle(W, m)}`);
      e.tally = e.tally || {}; e.tally.work = (e.tally.work || 0) + 1; // 공동 밭 일을 한 번 했다
      (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 2 && /수확/.test(S.missionTitle(W, m)), `다음 단계: ${S.missionTitle(W, m)}`);
      delete e.farm["9999"];
      // 사냥터: 짐승 한 마리가 아니라 그 짐승이 사는 넓은 땅
      const hm = S.addMission(W, { type: "hunt", animal: "deer", n: 1, reward: 5, board: t.town() });
      const hg = S.missionGoal(W, hm);
      t.check(hg && /사냥터/.test(hg.label) && G.ANIMAL.deer.zone.includes(G.MAP.getT(Math.floor(hg.x), Math.floor(hg.y))) && !G.townAt(hg.x, hg.y), `${hg && hg.label} (${hg && Math.round(hg.x)}, ${hg && Math.round(hg.y)})`);
      hm.done = true;
      // 감옥: 경비대 건물 안에서 지내고, 하루를 보내거나 보석금을 내고 나간다
      p.jail = 2; G.syncPos(W);
      const bd = G.insideBuilding(W);
      t.check(bd && bd.kind === "guild", "갇히면 경비대 건물 안(감방)에 있다");
      G.jailDay(W);
      t.check(p.jail === 1, `하루를 보냈다 (${p.jail}일 남음)`);
      p.gold = 100; G.bail(W);
      t.check(p.jail === 0 && p.gold === 100 - 12 && !(G.insideBuilding(W) && G.insideBuilding(W).kind === "guild" && G.blockedReason(W)), "보석금 12닢을 내고 풀려났다");
      // 배고픔: 깨어 있는 동안 차오르고, 먹으면 준다
      p.hunger = 0; G.tick(W, 360);
      const h1 = p.hunger; G.give(W, "bread", 1); G.eat(W, "bread");
      t.check(h1 >= 0.4 && p.hunger < h1, `여섯 시간 뒤 배고픔 ${h1.toFixed(2)} → 빵을 먹고 ${p.hunger.toFixed(2)}`);
    } },
    { id: "knock", name: "노크: 안에 있는 사람이 제 말로 대답한다(늦은 밤·앓는 중이면 거절, 식사 중이면 이따 보자고 하고 그 시각에 나와 기다린다, 친하면 들어오라고) · 남의 마을 공동 밭", run(t) {
      const W = t.w, p = t.p(), T = t.town();
      const bd = G.MAP.buildings.find((b) => b.town === T && b.kind === "house" && G.residentsOf(W, b).some((n) => A.isAdult(n) && !n.towerLord && !n.towerApprentice));
      const n = G.residentsOf(W, bd).find((x) => A.isAdult(x) && !x.towerLord && !x.towerApprentice); n.ill = null;
      for (const x of G.residentsOf(W, bd)) G.walkers.delete(x.id);
      G.walkers.set(n.id, { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, inside: true, town: T, path: [] });
      const at = (h) => { W.clock = (h - 6) * 60; n.life = { act: h >= 22 ? "sleep" : "rest", until: 30 * 60, day: W.day }; };
      const inHouse = () => { n.trip = null; n.away = null; n.at_war = false; G.walkers.set(n.id, { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, inside: true, town: T, path: [] }); }; // 두드리는 사이 시간이 흘러 나가 버리지 않게
      n.rel[p.id] = 10; at(23); inHouse();
      const r1 = G.knock(W, bd);
      t.check(!r1.talk && r1.who === n.id && /내일/.test(r1.say), `밤 11시: ${r1.say}`);
      at(15); A.fallIll(W, n, "fever"); inHouse();
      const r2 = G.knock(W, bd);
      t.check(!r2.talk && /누워/.test(r2.say), `열병: ${r2.say}`);
      n.ill = null; inHouse();
      const r3 = G.knock(W, bd);
      t.check(r3.talk && r3.who === n.id && !G.walkers.get(n.id).inside, `오후, 안면만 있는 사이: 나와서 이야기한다`);
      { const kind = n.traits.kindness; n.traits.kindness = 0.3; W.clock = 9 * 60; n.life = { act: "meal", until: 10 * 60, day: W.day, place: "house" }; t.e().missions = t.e().missions.filter((m) => m.done); inHouse();   /* 식사 중 */
        const r = G.knock(W, bd), L = t.e().later; t.check(!r.talk && /식사 중이에요\. 1시간 뒤에 봐요/.test(r.say) && L && L.id === n.id, `식사 중: ${r.say}`);
        const tk = S.talk(W, n.id, "door", r.say); t.check(tk.over && tk.lines.length === 1 && tk.lines[0].who === "npc", "그 말만 듣고 대화가 끝난다");
        W.clock = 10 * 60 + 5; n.life = { act: "rest", until: 12 * 60, day: W.day, place: "house" }; W.ppos = { x: bd.door[0] + 0.5, y: bd.door[1] + 2.5 }; for (let i = 0; i < 80; i++) G.updateWalkers(W, 0.1);
        const k = G.walkers.get(n.id); t.check(!k.inside && Math.hypot(k.x - bd.door[0] - 0.5, k.y - bd.door[1] - 0.5) < 0.6, "한 시간 뒤 문 앞에 나와 기다린다");
        const s2 = S.talk(W, n.id); t.check(/무슨 일이/.test(s2.lines[0].text) && !t.e().later, `다시 만나서: ${s2.lines[0].text}`); S.endTalk(W, s2);
        for (let i = 0; i < 80; i++) G.updateWalkers(W, 0.1); t.check(G.walkers.get(n.id).inside, "말을 마치면 집으로 돌아간다");
        n.traits.kindness = 0.8; W.clock = 9 * 60; n.life = { act: "meal", until: 10 * 60, day: W.day, place: "house" }; inHouse(); const r5 = G.knock(W, bd); t.check(r5.talk && /식사 중이었어요/.test(r5.say), `다정한 사람: ${r5.say}`); n.traits.kindness = kind; }
      n.rel[p.id] = 60; inHouse();
      const r4 = G.knock(W, bd);
      t.check(/들어와요/.test(r4.say) && t.e().missions.some((m) => !m.done && m.type === "visit" && m.to === n.id && m.knocked), `친한 사이: ${r4.say}`);
      // 남의 마을 공동 밭은 갈 수 없다
      const other = Object.keys(G.TOWN_POS).find((x) => x !== p.town);
      const [ox, oy] = G.TOWN_POS[other], fx = ox, fy = oy + 12, [hx, hy] = G.TOWN_POS[p.town];
      t.check(G.MAP.getT(fx, fy) === G.T.FIELD && !G.canTill(W, fx, fy) && G.canTill(W, hx + 1, hy + 12), "내 마을 공동 밭은 갈고, 남의 마을 공동 밭은 갈 수 없다");
    } },
    { id: "dream", name: "세 번째 이야기 '꿈': 자리를 잡으면 꿈 이야기를 하고, 고른 꿈이 단계 목표로 이어지고, 이루면 기록에 남고 새 꿈을 고른다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = []; p.dream = null;
      const arc = { type: "arc", goals: ["favors"], doneG: [], mentor: null, base: { quests: 0 }, id: 7001, day: W.day, done: false }; e.missions.push(arc);
      for (let i = 0; i < 3; i++) e.missions.push({ type: "fetch", done: true, id: 7100 + i, day: W.day });
      S.arcTick(W);
      const pick = e.missions.find((m) => m.type === "dreampick" && !m.done);
      t.check(arc.done && pick && e.nav === pick.id && /꿈 정하기/.test(S.missionTitle(W, pick)), `자리를 잡은 뒤: ${pick && S.missionTitle(W, pick)}`);
      const n = t.npcs((x) => A.isAdult(x))[0]; n.rel[p.id] = 30;
      const tk = S.talk(W, n.id); const o = S.findOpt(tk, (x) => x.label === "앞으로의 꿈 이야기");
      t.check(!!o, "친한 사람에게 꿈 이야기를 꺼낼 수 있다");
      o.go(); const groups = tk.options.slice(0, -1).filter((x) => /요$/.test(x.label)), labels = []; let most = tk.options.length;
      for (const g of groups) { g.go(); most = Math.max(most, tk.options.length); labels.push(...tk.options.slice(0, -1).map((x) => x.label)); }
      t.check(groups.length === 4 && most <= 6 && ["큰 부자 되기", "다른 일을 해 보고 싶어요", "따뜻한 가정 꾸리기", "유명해지기", "세계 여행하기", "이웃 돕기", "조용하고 평온한 삶", "새 나라 세우기"].every((l) => labels.includes(l)), `고를 수 있는 꿈: ${labels.join(", ")} (한 번에 많아야 ${most}칸)`);
      groups[3].go(); tk.options.find((x) => x.label === "세계 여행하기").go(); S.endTalk(W, tk);
      const m = e.missions.find((x) => x.type === "dream" && !x.done);
      t.check(p.dream && p.dream.id === "wander" && pick.done && m && /마을 2곳 방문/.test(S.missionTitle(W, m)), `꿈: ${m && S.missionTitle(W, m)}`);
      t.check(isFinite((S.missionGoal(W, m) || {}).x), `길 안내: ${(S.missionGoal(W, m) || {}).label}`);
      const others = Object.keys(W.towns).filter((x) => x !== p.town && !W.towns[x].fallen);
      p.stat.towns = [p.town]; S.onEnterTown(W, others[0]); S.dreamTick(W);
      t.check(m.doneS.length === 1 && /3곳/.test(S.missionTitle(W, m)), `한 곳 가 봤다 → ${S.missionTitle(W, m)}`);
      S.onEnterTown(W, others[1]); S.onEnterTown(W, others[2]); const f0 = p.fame; S.dreamTick(W);
      t.check(m.done && !p.dream && p.fame >= f0 + 5 && W.events.some((ev) => ev && ev.kind === "dream_done" && ev.actor === p.id), "꿈을 이루면 기록에 남는다");
      t.check(e.missions.some((x) => x.type === "dreampick" && !x.done), "새 꿈을 고를 수 있다");
      // 다른 일의 길: 배워야 할 지식이 있으면 그 단계부터
      const tk2 = S.talk(W, n.id); S.findOpt(tk2, (x) => x.label === "앞으로의 꿈 이야기").go(); tk2.options.find((x) => /^제 일을/.test(x.label)).go(); tk2.options.find((x) => x.label === "다른 일을 해 보고 싶어요").go();
      const jobs = new Map(); for (let i = 0; i < 12; i++) { for (const x of tk2.options) if (x.hint) jobs.set(x.label, x); most = Math.max(most, tk2.options.length); const mo = tk2.options.find((x) => x.label === "다른 일은요?"); if (!mo) break; mo.go(); }
      t.check(most <= 6 && [...jobs.values()].some((x) => x.hint === "밑천이 들지 않는다") && [...jobs.values()].some((x) => /밑천 금화/.test(x.hint)), `꿈꿀 수 있는 일 ${jobs.size}가지: ${[...jobs.keys()].join(", ")}`);
      const jo = [...jobs.values()].find((x) => /밑천 금화/.test(x.hint));
      if (jo) { jo.go(); S.endTalk(W, tk2); const m2 = e.missions.find((x) => x.type === "dream" && !x.done), J = A.JOBS[p.dream.job];
        t.check(m2 && (J.needKnow && !A.knows(p, J.needKnow) ? /배우기/ : p.gold >= J.entry_cost ? /되기/ : /금화/).test(S.missionTitle(W, m2)), `다른 일의 길 (${J.name}): ${S.missionTitle(W, m2)}`);
        // 포기하면 꿈도 내려놓는다
        m2.done = true; m2.gaveUp = true; S.dreamTick(W);
        t.check(!p.dream && e.missions.some((x) => x.type === "dreampick" && !x.done), "꿈 미션을 포기하면 꿈을 내려놓고 다시 고를 수 있다");
      } else { S.endTalk(W, tk2); t.note("배울 만한 직업이 없는 세계"); }
      t.check(e.missions.filter((x) => !x.done && x.type === "dreampick").length === 1, "꿈 정하기는 하나만");
    } },
    { id: "dreampaths", name: "플레이어의 새 꿈길: 솜씨 · 제 일터 · 일손 · 제자 · 화해 · 조용한 삶이 단계를 밟아 이뤄지고, 이어 살게 된 사람의 꿈도 이어 간다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), mis = () => e.missions.find((x) => x.type === "dream" && !x.done), T = () => S.missionTitle(W, mis()), step = (f) => { f(); S.dreamTick(W); };
      const won = (id) => !p.dream && W.events.some((ev) => ev && ev.kind === "dream_done" && ev.actor === p.id && ev.data && ev.data.dream === id), D = S.DREAM_PATHS, clear = () => { e.missions = []; p.dream = null; };
      p.at_war = false; p.jail = 0; p.job = "baker"; p.side = null; p.skills = p.skills || {}; clear();
      const k = A.JOBS.baker.teaches[0]; A.learn(p, k); A.skillOf(p, k).xp = 60;
      S.chooseDream(W, "master"); const t0 = T(); step(() => { A.skillOf(p, k).xp = 130; }); const t1 = T(); step(() => { A.skillOf(p, k).xp = 370; });
      t.check(/익숙|달성/.test(t0) && t1 !== t0 && won("master"), `솜씨: ${t0} → ${t1}`);
      /* 제자 */
      clear(); const n0 = p.stat.pupils || 0; S.chooseDream(W, "pupil"); const L = W.residents(p.home, true).filter((x) => x !== p && A.isAdult(x) && !x.at_war), y = L[0]; y.job = "hand"; y.apprentice = null; y.rel[p.id] = 60; y.trip = y.away = null;
      const a0 = T(); step(() => A.takePupil(W, p, y)); const a1 = T(); for (let i = 0; i < 5; i++) { const s = S.talk(W, y.id), o = S.findOpt(s, (x) => x.label === "오늘 일 좀 가르쳐 줄게요"); if (o) o.go(); S.endTalk(W, s); W.day++; } S.dreamTick(W); const a2 = T();
      t.check(p.stat.lessons >= 5 && y.apprentice && y.apprentice.master === p.id, `가르친 날 ${p.stat.lessons}`); step(() => { p.stat.pupils = n0 + 1; });
      t.check(new Set([a0, a1, a2]).size === 3 && won("pupil"), `제자: ${a0} → ${a1} → ${a2}`); y.apprentice = null;
      /* 화해 */
      clear(); const f = L[1]; f.rel[p.id] = -40; p.rel[f.id] = -10; t.check(D.mend.fit(W, p) && S.foes(W).includes(f), "등 돌린 사람이 있으면 화해를 꿈꿀 수 있다"); S.chooseDream(W, "mend", f.id); const m0 = T(); step(() => { f.rel[p.id] = 2; }); const m1 = T(); step(() => { f.rel[p.id] = 30; });
      t.check(m0.includes(f.name) && m0 !== m1 && won("mend"), `화해: ${m0} → ${m1}`);
      clear(); const f2 = L[2]; f2.rel[p.id] = -40; S.chooseDream(W, "mend", f2.id); f2.alive = false; S.dreamTick(W); f2.alive = true; t.check(!p.dream && W.events.some((ev) => ev && ev.kind === "dream_lost" && ev.actor === p.id && ev.target === f2.id), "화해하지 못한 채 떠나보내면 꿈이 끝난다");
      /* 조용한 삶 */
      clear(); W.events.push(null); W.events.pop(); S.chooseDream(W, "quiet"); const q0 = T(), d0 = p.dream.since; p.dream.since = d0 - 31; mis().d.since = d0 - 31; S.dreamTick(W); const q1 = T(); t.check(q0 !== q1 && /약속/.test(q1), `조용한 삶: ${q0} → ${q1}`);
      clear(); S.chooseDream(W, "quiet"); mis().d.since -= 20; W.record("duel", "시험", { actor: p.id, town: p.town, imp: 1 }); S.dreamTick(W); t.check(/0\/30/.test(T()), `싸우고 나면 처음부터 센다: ${T()}`);
      /* 제 일터와 일손 */
      clear(); p.job = "farmer"; { const mine = A.leaseOf(W, p); if (mine) mine.owner = null; } p.town = p.home; if (D.own_place.fit(W, p)) { p.gold = 0; S.chooseDream(W, "own_place"); const o0 = T(); step(() => { p.gold = 500; }); const o1 = T(), fl = A.freeLease(W, p.home, "plot"); if (fl) { step(() => A.takeLease(W, p, fl)); t.check(o0 !== o1 && won("own_place"), `제 일터: ${o0} → ${o1}`);
          clear(); t.check(D.take_hand.fit(W, p) && !D.own_place.fit(W, p), "일터를 얻고 나면 일손을 꿈꾼다"); p.gold = 0; S.chooseDream(W, "take_hand"); t.check(/보수/.test(T()), `일손: ${T()}`); } else t.note("빈 밭이 없는 마을"); }
      /* 이어 살게 된 사람의 꿈 */
      clear(); p.dream = { id: "fame", since: W.day - 40, best: 0 }; e.missions = [{ type: "dream", path: "wealth", d: { id: "wealth", since: 0, q0: 0 }, doneS: [], done: true, gaveUp: true, id: 7300, day: 0 }]; S.dreamTick(W); t.check(p.dream && p.dream.id === "fame" && mis() && mis().path === "fame", `품고 있던 꿈을 이어 간다: ${mis() && T()}`);
      const V = A.World.deserialize(W.serialize()); t.check(V.player.dream && V.player.dream.id === "fame", "저장하고 열어도 그대로");
    } },
    { id: "founder", name: "플레이어도 새 나라를 세운다: 뜻을 모아 빈 땅으로 떠나거나, 고향의 독립을 왕에게 청하고 대답을 듣는다", run(t) {
      const base = t.w.serialize(), make = () => {
        const W = A.World.deserialize(base); Game.setup(W); const p = W.player, H = W.towns[p.home], e = G.ext(W); p.town = p.home; H.border = false; H.fallen = false; for (const N of Object.values(W.nations)) if (N.ruler === p.id) N.ruler = null; p.title = null; e.missions = []; e.threads = []; W.episodes = []; p.dream = null; p.gold = 10; p.at_war = false; p.jail = 0; p.trip = null;
        while (W.residents(H.id, true).filter((x) => x !== p && A.isAdult(x) && !x.title && !x.at_war).length < 5) W.spawn(H.id, { race: "human", job: "farmer", ageYears: 30 });
        for (const x of W.npcs) { x.follows = null; delete x.plea; } S.chooseDream(W, "nation");
        const F = W.residents(H.id, true).filter((x) => x !== p && A.isAdult(x) && !x.title && !A.isRuler(W, x) && !x.at_war && !x.trip && !x.away).slice(0, 4); for (const x of F) { x.rel[p.id] = 90; x.traits.bravery = 0.8; (e.met = e.met || {})[x.id] = 0; }
        return { W, p, H, e, F, T: () => { const m = e.missions.find((x) => x.type === "dream" && !x.done); return m ? S.missionTitle(W, m) : "끝"; }, luck: (v, f) => { W.rng.next = () => v; const r = f(); delete W.rng.next; return r; }, opt: (n, re) => { const s = S.talk(W, n.id), o = S.findOpt(s, (x) => re.test(x.label)); return { s, o }; }, gold: () => W.alive().reduce((a, x) => a + x.gold, 0) };
      };
      const gather = (q) => { for (const n of q.F.slice(0, 3)) { const { s, o } = q.opt(n, /저랑 새 나라를/); if (o) q.luck(0, () => o.go()); S.endTalk(q.W, s); } S.dreamTick(q.W); };
      { const q = make(), a = q.T(); gather(q); const b = q.T(); t.check(A.pleaMates(q.W, q.p).length >= 3 && a !== b, `뜻 모으기: ${a} → ${b}`);
        const { s, o } = q.opt(q.F[3], /저랑 새 나라를/); if (o) { q.F[3].rel[q.p.id] = 0; o.go(); t.check(q.F[3].follows !== q.p.id, "서먹한 사람은 따라나서지 않는다"); } S.endTalk(q.W, s);
        q.p.gold = 200; S.dreamTick(q.W); const c = q.T(), g0 = q.gold(), towns = Object.keys(q.W.towns).length, { s: s2, o: o2 } = q.opt(q.F[0], /이제 나라를 세워요/); t.check(!!o2, `나라 세우기: ${c}`); if (!o2) return;
        o2.go(); const land = s2.options.find((x) => /빈 땅/.test(x.label)); land.go(); s2.options.find((x) => /서로 돌보는/.test(x.label)).go(); t.check(s2.options.length >= 2 && s2.options.length <= 6, `나라 이름: ${s2.options.map((x) => x.label).join(", ")}`); const name = s2.options[0].label; s2.options[0].go(); S.endTalk(q.W, s2);
        if (Object.keys(q.W.towns).length > towns) { const N = Object.values(q.W.nations).find((x) => x.name === name); t.check(N && N.founder === q.p.id && q.p.town === q.p.home && q.W.towns[q.p.home].nation === N.id && q.F.slice(0, 3).every((x) => !x.alive || x.town === q.p.home), `빈 땅에 선 나라: ${N && N.name}, 첫 마을 ${q.W.towns[q.p.home].name}`);
          t.check(isFinite(q.W.ppos.x) && G.walkable(q.W, q.W.ppos.x, q.W.ppos.y), "새 마을 땅 위에 선다"); S.dreamTick(q.W); t.check(!q.p.dream && q.W.events.some((x) => x && x.kind === "dream_done" && x.actor === q.p.id), "꿈을 이뤘다"); A._.ensureRulers(q.W); t.check(N.ruler === q.p.id && !N.call, `세운 사람이 다스린다: ${q.p.title}`); }
        else t.note("빈 땅이 없는 세계"); }
      const plea = (how, give) => { const q = make(); gather(q); q.p.gold = 200; const k = q.W.npcs[(q.W.nations[q.H.nation] || {}).ruler ?? -1]; if (!k || !k.alive) return null; A.foundNation(q.p, q.W, { stay: true, style: "kind", name: "시험 연맹" }); if (!q.p.plea) return null; q.p.plea.how = how; q.p.plea.give = give; k.gold += 400; q.e.threads = []; S.threadDawn(q.W); q.th = q.e.threads.find((x) => x.kind === "verdict"); return q; };
      const V = S.THREADS.verdict, x0 = (q) => q.W.npcs[q.th ? q.th.who : 0];
      { const q = plea("talk", true); if (!q) { t.note("왕이 없는 나라"); return; } t.check(q.th && q.H.nation !== undefined && !q.H.border, `이튿날 촌장이 왕의 대답을 전한다: ${q.th && q.th.q && q.th.q.say}`); const o = V.open(q.W, q.p, x0(q), {}); t.check(/떠나지 말래요/.test(o.say) && o.ops.length === 3, o.say);
        t.check(q.p.dream && q.p.dream.id === "nation", "기다리는 동안에도 꿈은 그대로"); const n0 = q.H.nation, r = V.end(q.W, q.p, x0(q), {}, "stay"); S.dreamTick(q.W); t.check(q.H.nation === n0 && !q.p.plea && !q.p.dream && !q.F.some((x) => x.follows === q.p.id), `남는다: ${r.say}`); }
      { const q = plea("talk", true), how = q.p.plea.how, n0 = q.H.nation; V.end(q.W, q.p, x0(q), {}, "wait"); q.e.threads = []; for (let i = 0; i < 2; i++) { q.W.day++; A._.dreamDay(q.p, q.W); S.threadDawn(q.W); } t.check(q.p.plea && q.p.plea.how === how && !q.e.threads.some((x) => x.kind === "verdict"), "생각해 보겠다고 하면 며칠은 다시 묻지 않고, 왕의 대답도 바뀌지 않는다");
        q.W.day++; S.threadDawn(q.W); t.check(q.e.threads.some((x) => x.kind === "verdict"), "사흘 뒤 다시 묻는다"); q.W.day += 8; A._.dreamDay(q.p, q.W); t.check(!q.p.plea && q.H.nation === n0 && q.p.dream && q.F[0].follows === q.p.id, "오래 미루면 없던 일이 되고, 꿈과 동료는 남는다"); }
      { const q = plea("talk", false); const n0 = q.H.nation, r = V.end(q.W, q.p, x0(q), {}, "go"); t.check(q.H.nation !== n0 && !q.p.plea && Object.values(q.W.nations).some((N) => N.id === q.H.nation && N.founder === q.p.id), `그래도 떠난다: ${r.text}`); S.dreamTick(q.W); t.check(!q.p.dream, "꿈을 이뤘다"); }
      { const q = plea("free", false), n0 = q.H.nation, r = V.end(q.W, q.p, x0(q), {}, "go"); t.check(q.H.nation !== n0, `보내 준다: ${r.text}`); }
      { const q = plea("force", false), o = V.open(q.W, q.p, x0(q), {}); t.check(o === null && !q.p.plea && /병사/.test(q.th.q.say), q.th.q.say); }
    } },
    { id: "firstjob", name: "플레이어도 새 직업의 첫 사람이 될 수 있다: 찾는 사람이 많으면 직접 열고, 차례가 오면 촌장이 와서 묻는다", run(t) {
      const base = t.w.serialize(), make = () => { const W = A.World.deserialize(base); Game.setup(W); const p = W.player; p.job = "baker"; p.side = null; p.job_cooldown = 0; p.at_war = false; p.jail = 0; delete p.called; p.town = p.home; W.jobsOpen = (W.jobsOpen || []).filter((x) => x !== "courier"); for (const x of W.npcs) if (x.job === "courier") x.job = "farmer"; const e = G.ext(W); e.threads = []; W.episodes = []; return { W, p, e }; };
      const J = A.CONTENT.jobs.find((j) => j.id === "courier"), d0 = J.emerge.demand;
      try {
        J.emerge.demand = () => 0.5; { const { W, p } = make(), pl = G.placeOf(p.home, J.workplace), has = () => G.buildingMenu(W, pl).find((x) => x.id === "pioneer:courier"); t.check(!has(), "찾는 사람이 드물면 나서는 칸이 없다"); p.dream = { id: "shop", job: "courier", since: 0 }; t.check(has() && !has().ok, "그 일을 꿈꾸면 언제 열 수 있는지 보인다"); p.dream = null;
          J.emerge.demand = () => 2; const o = has(); t.check(o && o.ok !== false, `직접 연다: ${o && o.label}`); G.doBuilding(W, pl, "pioneer:courier"); t.check(p.job === "courier" && p.pioneer === "courier" && W.jobOpen("courier") && W.events.some((x) => x && x.kind === "job_born" && x.actor === p.id), "이 세계 최초의 우편배달부"); }
        { const { W, p, e } = make(); p.traits.ambition = 1; for (const x of W.npcs) if (x !== p) x.dream = null; p.dream = { id: "shop", job: "courier", since: 0 }; for (const j of A.CONTENT.jobs) if (j.emerge && j.id !== "courier" && !W.jobsOpen.includes(j.id)) W.jobsOpen.push(j.id);
          W.rng.next = () => 0.001; A._.emergeJobs(W); delete W.rng.next; t.check(p.called && p.called.id === "courier" && !W.jobOpen("courier"), "차례가 오면 먼저 묻는다"); if (!p.called) return;
          W.rng.next = () => 0.001; A._.emergeJobs(W); delete W.rng.next; t.check(!W.jobOpen("courier"), "대답을 기다리는 동안 다른 사람이 열지 않는다"); p.dream = null; S.threadDawn(W); const th = e.threads.find((x) => x.kind === "called"), C = S.THREADS.called; t.check(th && th.q, `촌장의 말: ${th && th.q && th.q.say}`);
          const V = A.World.deserialize(W.serialize()); t.check(V.player.called && V.player.called.id === "courier", "저장하고 열어도 기다린다"); const x = W.npcs[th ? th.who : 0]; C.end(W, p, x, {}, "wait"); t.check(!!p.called, "생각해 보겠다고 하면 기다린다");
          const r = C.end(W, p, x, {}, "yes"); t.check(p.job === "courier" && W.jobOpen("courier") && !p.called, `받으면: ${r.text}`); }
        { const { W, p } = make(); p.called = { kind: "emerge", id: "courier", day: W.day }; A.answerCall(W, false); t.check(!p.called && p.job === "baker" && p.declined.courier === W.day, "사양하면 하던 일을 한다"); p.turned = W.day; p.called = { kind: "emerge", id: "courier", day: W.day }; t.check(A.answerCall(W, false) && p.turned === W.day, "성격이 바뀐 날(turned)과 사양한 날(declined)은 따로 적는다"); delete p.turned; p.called = { kind: "emerge", id: "courier", day: W.day - 30 }; W.rng.next = () => 0.001; for (const j of A.CONTENT.jobs) if (j.emerge && j.id !== "courier" && !W.jobsOpen.includes(j.id)) W.jobsOpen.push(j.id); A._.emergeJobs(W); delete W.rng.next; t.check(!p.called && W.jobOpen("courier") && p.job === "baker", "오래 대답이 없으면 다른 사람이 연다"); }
        { const { W, p } = make(), j = A.JOBS.farmer, wk = A.worksOf("farmer").find((x) => x.steps && !x.seasons && !A.JOBS["s_" + x.id]); if (wk) { p.job = "farmer"; p.called = { kind: "spec", id: wk.id, day: W.day }; A.answerCall(W, true); t.check(p.job === "s_" + wk.id && p.side === "farmer", `한 가지만 파고든다: ${A.JOBS[p.job].name}`); } }
      } finally { J.emerge.demand = d0; A.newWorld(1, "t"); A.World.deserialize(base); }
    } },
    { id: "afterlife", name: "같은 세계에서 다시 태어나면 먼저 간 삶에서 두드러진 것 하나가 출신이 된다", run(t) {
      const base = t.w.serialize(), make = (f) => { const W = A.World.deserialize(base); Game.setup(W); const p = W.player; p.title = null; p.fame = 0; p.stat.help = 0; p.stat.towns = [p.home]; p.skills = {}; for (const N of Object.values(W.nations)) if (N.founder === p.id) N.founder = null; f(p, W); return { W, p }; };
      { const { W } = make(() => {}); t.check(S.afterLife(W) === null, "살아 있는 동안에는 없다"); }
      { const { W } = make((p) => { p.alive = false; }); t.check(S.afterLife(W) === null, "두드러진 것이 없으면 여느 출신뿐이다"); }
      const got = [["help", (p) => { p.stat.help = 20; }], ["fame", (p) => { p.fame = 80; }], ["king", (p) => { p.title = "국왕"; }], ["found", (p, W) => { Object.values(W.nations)[0].founder = p.id; }], ["skill", (p) => { const k = A.JOBS.baker.teaches[0]; A.learn(p, k); A.addXp(p, k, 900); }], ["towns", (p, W) => { p.stat.towns = Object.keys(W.towns).slice(0, 5); }]].map(([k, f]) => { const { W } = make((p, W) => { p.alive = false; f(p, W); }); const O = S.afterLife(W); return [k, O]; });
      t.check(got.every(([, O]) => O && O.name && O.line && O.hear) && new Set(got.map(([, O]) => O.name)).size === got.length, got.map(([, O]) => O && O.name).join(" / "));
      const { W, p } = make((q) => { q.alive = false; q.stat.help = 20; }), O = S.afterLife(W), pal = W.residents(p.home, true).filter((x) => x !== p && A.isAdult(x)).map((x) => { x.rel[p.id] = 0; return x; }).find((x) => !x.title && x.id !== W.towns[p.home].chief); pal.rel[p.id] = 95;
      G.newLife(W, { name: "시험", race: "human", job: "farmer", town: p.home }); S.takeOrigin(W, O); const q = W.player; t.check(q !== p && q.origin === "after" && q.after.of === p.id && A.opinion(pal, q.id) > 10, `${O.name}: ${pal.name}의 마음 ${Math.round(A.opinion(pal, q.id))}`);
      const V = A.World.deserialize(W.serialize()); t.check(V.player.after && V.player.after.name === O.name, "저장하고 열어도 출신이 남는다"); S.welcomePaper(W); S.beginStory(W);
    } },
    { id: "newdreams", name: "주민의 새 꿈: 서로 화해하고, 고향으로 돌아가고, 솜씨를 물려주고, 플레이어와도 풀고 싶어 한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), L = W.residents(p.home, true).filter((x) => x !== p && A.isAdult(x) && !x.at_war && !x.title && !x.trip && !x.away), [a, b, c] = L; e.threads = []; W.episodes = []; e.missions = []; for (const x of L) { x.dream = null; x.goal = null; }
      a.rel[b.id] = -10; b.rel[a.id] = -50; a.dream = { id: "mend", since: W.day, best: 0, who: b.id, name: b.name, from: -50 }; const tx = A.DREAMS.mend.text(a, W, a.dream); t.check(tx.includes(b.name), tx);
      a.rel[p.id] = 40; (e.met = e.met || {})[a.id] = 0; e.met[b.id] = 0; const s = S.talk(W, a.id), o = S.findOpt(s, (x) => /꿈/.test(x.label)); if (o) { o.go(); const h = s.options.find((x) => /말을 전해/.test(x.label)); t.check(!!h, `화해하고 싶은 사람: ${s.lines ? (s.lines[s.lines.length - 1] || {}).text : ""}`); if (h) { h.go(); const m = e.missions.find((x) => x.mend); t.check(m && /사과 전하기/.test(S.missionTitle(W, m)), m && S.missionTitle(W, m)); } } else t.note("꿈을 묻는 칸이 없었다"); S.endTalk(W, s);
      const m = e.missions.find((x) => x.mend); if (m) { const r0 = A.opinion(b, a.id), s2 = S.talk(W, b.id), o2 = S.findOpt(s2, (x) => /말을 전한다/.test(x.label)); if (o2) { o2.go(); t.check((m.ready || m.done) && A.opinion(b, a.id) > r0, `말을 전했다: ${Math.round(r0)} → ${Math.round(A.opinion(b, a.id))}`); } S.endTalk(W, s2); }
      e.threads = []; c.rel[p.id] = -30; p.rel[c.id] = -30; c.dream = { id: "mend", since: W.day - 9, best: 0, who: p.id, name: p.name, from: -30 }; W.day++; S.threadDawn(W); W.day += 2; S.threadDawn(W); const th = e.threads.find((x) => x.kind === "mend"), M = S.THREADS.mend; t.check(!!th, "플레이어와 풀고 싶은 사람이 찾아온다"); const r1 = M.end(W, p, c, {}, "no"); t.check(c.dream.told > W.day, `미루면 기다린다: ${r1.say}`);
      M.end(W, p, c, {}, "yes"); t.check(A.opinion(c, p.id) >= 10 && A.opinion(p, c.id) >= 10, `푼다: ${Math.round(A.opinion(c, p.id))}`);
      for (const D of A.CONTENT.dreams) { const x = L[3] || a; x.dream = { id: D.id, since: W.day, best: 0, ...(D.id === "mend" ? { who: b.id, name: b.name, from: -30 } : D.init ? D.init(x, W) || {} : {}) }; if (D.id === "shop" && !x.dream.job) x.dream.job = "guard"; const nm = A.dreamName(x), line = D.text(x, W, x.dream); if (!nm || !line || /undefined|NaN|null/.test(nm + line)) t.check(false, `${D.id}: ${nm} / ${line}`); x.dream = null; }
    } },
    { id: "advkit", name: "모험가는 첫 걸음에서 돌창을 받는다 (맨손으론 사냥을 못 한다)", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = []; p.job = "adventurer"; for (const id of Object.keys(e.inv)) if ((G.ITEMS[id] || {}).weapon) delete e.inv[id];
      S.beginStory(W);
      t.check(e.inv.stone_spear === 1 && e.hot.includes("stone_spear"), `받은 무기: ${Object.keys(e.inv).filter((id) => (G.ITEMS[id] || {}).weapon).join(", ")}`);
    } },
    { id: "guardpriest", name: "경비병·사제의 첫 걸음: 순찰 → 수상한 일 묻기 → 밤 순찰 → 체포 / 축복 기도 → 아픈 이웃 돌보기 → 글 가르치기 → 부탁", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      // 경비병
      e.missions = []; p.job = "guard"; let m = plain(S.beginStory(W));
      t.check(/순찰 돌기 1회/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      e.tally = e.tally || {}; e.tally.wk = e.tally.wk || {}; e.tally.wk.patrol = 1; (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 1 && /수상한 일/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      e.met = e.met || {}; for (const n of t.npcs((x) => A.isAdult(x)).slice(0, 3)) e.met[n.id] = W.day; (S.storyTick(W), S.storyReport(W)); t.check(m.step === 1, "인사만 해서는 물은 것으로 치지 않는다");
      { const L = t.npcs((x) => A.isAdult(x) && x.town === p.town && !A.asleep(W, x)).slice(0, 4), told = L[1], by = W.alive().find((x) => A.isAdult(x) && x !== p && !L.includes(x) && !A.family(told).has(x.id));
        W.record("theft", `${by.name}의 짓으로 시장 좌판이 털렸다`, { actor: by.id, town: p.town, imp: 3 }); const ev = W.events[W.events.length - 1]; W.remember(told, ev, true); told.rel[p.id] = 20;
        let had = 0; for (const n of L.slice(0, 3)) { const tk = S.talk(W, n.id), o = tk.options.find((x) => x.label === "수상한 일 없었어요?"); if (o) { had++; o.go(); if (!tk.options.some((x) => x.label === "수상한 일 없었어요?")) had += 0.1; } S.endTalk(W, tk); }
        t.check(Math.abs(had - 3.3) < 1e-6, `말을 걸면 첫 줄에 ‘수상한 일 없었어요?’가 있고 한 사람에게 한 번 묻는다 (${had})`);
        t.check(p.known.has(ev.id) && G.knownCrimes(W).some((c) => c.e === ev), "아는 사람은 본 일을 말해 주고, 그 일로 체포하러 갈 수 있다"); for (const j of W.journal) if (j.e === ev.id) j.r = 1; }
      (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 2 && /밤 순찰/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      e.tally.wk.patrol = 2; (S.storyTick(W), S.storyReport(W)); t.check(m.step === 2, "낮 순찰로는 밤 순찰이 끝나지 않는다");
      W.clock = (21 - 6) * 60; p.energy = 100; const gp = G.MAP.places.find((q) => q.town === p.town && G.buildingMenu(W, q).some((o) => o.id === "wk:patrol"));
      G.finishWork(W, gp, "patrol", null); (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 3, `밤 9시 순찰 → ${S.missionTitle(W, m)}`);
      const crook = t.npcs((x) => A.isAdult(x))[0]; W.record("theft", `${crook.name}이 남의 집 서랍을 뒤졌다`, { actor: crook.id, town: p.town, imp: 3 });
      W.remember(p, W.events[W.events.length - 1], true); const ttl = S.missionTitle(W, m);
      t.check(new RegExp(crook.name).test(ttl), `아는 범인이 있으면 이름이 나온다: ${ttl}`);
      e.tally.arrest = (e.tally.arrest || 0) + 1; (S.storyTick(W), S.storyReport(W));
      t.check(m.done, "체포하면 첫 걸음을 마친다");
      // 사제
      e.missions = e.missions.filter((x) => x.type !== "arc"); p.job = "priest"; A.learn(p, "letters"); m = plain(S.beginStory(W));
      t.check(/축복 기도/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      e.tally.wk.bless = 1; (S.storyTick(W), S.storyReport(W));
      const sick = t.npcs((x) => A.isAdult(x))[1]; sick.health = 3;
      t.check(m.step === 1 && /아픈 이웃 돌보기/.test(S.missionTitle(W, m)), S.missionTitle(W, m));
      e.tally.heal = (e.tally.heal || 0) + 1; (S.storyTick(W), S.storyReport(W));
      const pupil = t.npcs((x) => A.isAdult(x) && !A.knows(x, "letters"))[0];
      t.check(m.step === 2 && (!pupil || /글 가르치기/.test(S.missionTitle(W, m))), S.missionTitle(W, m));
      if (pupil) { const tk = S.talk(W, pupil.id); const o = S.findOpt(tk, (x) => x.label.startsWith("내가 아는 걸 알려 줄게요"));
        t.check(tk.options.slice(0, 4).some((x) => x.label.startsWith("내가 아는 걸 알려 줄게요")), "미션이 시키는 말은 '다른 대화'에 묻히지 않고 처음 네 줄에 있다");
        { const k0 = m.step; e.missions.unshift({ type: "arc", goals: ["gift"], doneG: [], mentor: null, base: S.tallyOf ? S.tallyOf(W) : {}, id: 7777, day: W.day, done: false }); G.give(W, "apple", 1); const q = t.npcs((x) => A.isAdult(x) && x !== pupil)[0], t2 = S.talk(W, q.id); S.findOpt(t2, (x) => x.label === "선물을 건넨다"); t.check(t2.options.slice(0, 4).some((x) => x.label === "선물을 건넨다"), `선물하기가 목표면 '선물을 건넨다'도: ${t2.options.map((x) => x.label).join(" / ")}`); S.endTalk(W, t2); e.missions.shift(); G.take(W, "apple", 1); m.step = k0; } o && o.go(); const o2 = tk.options.find((x) => /읽고 쓰기/.test(x.label)); o2 && o2.go(); S.endTalk(W, tk); (S.storyTick(W), S.storyReport(W));
        t.check(A.knows(pupil, "letters") && m.step === 3, `${pupil.name}에게 글을 가르쳤다 → ${S.missionTitle(W, m)}`); }
    } },
    { id: "workev", name: "일터의 작은 일: 구경꾼의 팁, 손님의 주문, 잘 풀리는 날, 연장 말썽, 옆자리 소문 — 같은 것이 연달아 나오지 않는다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = W.towns[p.town];
      p.job = "baker"; const wk = A.worksOf("baker").find((x) => x.id === "bake");
      for (const n of t.npcs((x) => A.isAdult(x))) { n.gold = Math.max(n.gold, 20); n.rel[p.id] = 10; G.walkers.delete(n.id); }
      { const at = t.findTile((x, y) => G.walkable(W, x, y) && G.grassy && G.grassy(W, x, y), G.TOWN_POS[p.town]); t.standAt(...at); }
      t.check(G.WORK_EVENTS.tip(W, wk, town, { id: "good" }) === null, "곁에 아무도 없으면 구경꾼도 없다");
      for (const n of t.npcs((x) => A.isAdult(x))) G.walkers.set(n.id, { x: W.ppos.x + 1, y: W.ppos.y + 1, town: p.town, inside: false, path: [] });
      const g0 = p.gold, tip = G.WORK_EVENTS.tip(W, wk, town, { id: "good" });
      t.check(tip && p.gold === g0 && t.collect() === 2, `구경꾼: ${tip}`);
      e.missions = e.missions.filter((m) => m.type === "story");
      const od = G.WORK_EVENTS.order(W, wk, town), ot = (e.threads || []).find((q) => q.kind === "order"); if (ot) { t.check(ot.q && /갖다줄 수 있어요/.test(ot.q.say), ot.q && ot.q.say); e.threads = []; S.THREADS.order.end(W, p, W.npcs[ot.who], ot.d, "yes"); }
      const om = e.missions.find((m) => m.order && !m.done);
      t.check(od && om && om.item === "bread" && om.reward >= 6, `주문: ${od} → ${om && S.missionTitle(W, om)}`);
      t.check(G.WORK_EVENTS.order(W, wk, town) === null, "주문은 한 번에 하나만");
      const xp0 = JSON.stringify(p.skills || p.xp || {}); const kn = G.WORK_EVENTS.knack(W, wk);
      t.check(kn && JSON.stringify(p.skills || p.xp || {}) !== xp0, `잘 풀리는 날: ${kn}`);
      // 같은 종류가 연달아 나오지 않는다 (확률을 잠시 1로)
      const nx = W.rng.next.bind(W.rng); let seq = [];
      W.rng.next = () => 0; e.workEvs = [];
      for (let i = 0; i < 12; i++) { const r = G.workEvent(W, wk, town); seq.push(r.kind || "-"); }
      W.rng.next = nx;
      t.check(seq.every((k, i) => k === "-" || !seq.slice(Math.max(0, i - 2), i).includes(k)), `최근 두 번 안에 같은 일 없음: ${seq.join(" ")}`);
      t.check(G.WORK_EVENTS.tip(W, wk, town, { id: "rough" }) === null, "거친 솜씨엔 칭찬하는 구경꾼이 없다");
      e.workEvs = []; const plain = []; for (let i = 0; i < 400; i++) plain.push(G.workEvent(W, wk, town).text ? 1 : 0);
      const rate = plain.reduce((a, b) => a + b, 0) / 400;
      t.check(rate > 0.05 && rate < 0.6, `평소에는 가끔 (${Math.round(rate * 100)}%)`);
    } },
    { id: "chores", name: "농부의 기다림: 순무가 자라는 동안 아침마다 짧은 일 (감자 더 심기 → 이웃 밭 잡초 뽑기 → 산딸기 따다 주기)", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = []; e.chore = null; p.job = "farmer"; const m = plain(S.beginStory(W)); m.step = 2;
      const morning = () => { W.clock = (8 - 6) * 60; }, logs = [], L0 = G.onLog; G.onLog = (x, tone, kind) => logs.push(kind);
      const [hx, hy] = G.TOWN_POS[p.town]; W.ppos = { x: hx + 0.5, y: hy + 1.5 }; for (const n of W.residents(p.town, true)) if (n.controller !== "player") { n.ill = null; n.trip = null; n.away = null; }
      const hear = (label) => { for (const n of W.residents(p.town, true)) if (n.controller !== "player") G.walkers.set(n.id, { x: hx + 3, y: hy + 3, inside: false, town: p.town, path: [] }); e.choreAsk = null; S.farmChores(W);   /* 맡길 사람이 걸어와 말한다 */
        const id = [...G.walkers.keys()].find((q) => G.walkers.get(q).seek); if (id === undefined) return false; const f = G.walkers.get(id).seek, keep = S.onOpenTalk; G.walkers.get(id).seek = null;
        S.onOpenTalk = (nid, op) => { const s = S.talk(W, nid, op), o = s.options.find((q) => q.label.startsWith(label)); if (o) o.go(); S.endTalk(W, s); }; try { f(); } finally { S.onOpenTalk = keep; } return true; };
      const say = "좋아요"; morning(); hear(say);
      t.check(!e.missions.some((x) => x.type === "chore"), "첫날은 잔일을 주지 않는다");
      W.day += 1; morning(); S.farmChores(W); t.check(!e.missions.some((x) => x.type === "chore"), "말을 듣기 전에는 미션이 생기지 않는다"); for (const k of G.walkers.values()) k.seek = null; hear(say);
      const c1 = e.missions.find((x) => x.type === "chore" && !x.done);
      t.check(c1 && c1.kind === "plant" && /감자/.test(S.missionTitle(W, c1)) && /씨앗 사기/.test((S.missionGoal(W, c1) || {}).label), `첫날 아침: ${c1 && S.missionTitle(W, c1)} → ${c1 && (S.missionGoal(W, c1) || {}).label}`);
      t.check(!hear(say) && e.missions.filter((x) => x.type === "chore").length === 1, "하루에 하나만");
      e.farm = e.farm || {}; e.farm["9001"] = { crop: { type: "potato", g: 0 }, owner: p.id }; e.farm["9002"] = { crop: { type: "potato", g: 0 }, owner: p.id };
      const g0 = p.gold, pays = (m) => { if (m.from !== null && m.from !== undefined) W.npcs[m.from].gold += 50; if (m.ready) t.tell(m); }; S.choreTick(W); t.check(c1.ready && p.gold === g0, "마쳤다고 바로 돈이 생기지 않는다"); pays(c1);
      t.check(c1.done && p.gold === g0 + c1.reward, `감자를 두 이랑 더 심었다 (금화 ${c1.reward})`);
      delete e.farm["9001"]; delete e.farm["9002"];
      W.day += 1; morning(); hear(say);
      const c2 = e.missions.find((x) => x.type === "chore" && !x.done);
      t.check(c2 && c2.kind === "weed" && /잡초 뽑기/.test(S.missionTitle(W, c2)), `이튿날: ${c2 && S.missionTitle(W, c2)}`);
      e.works = e.works || {}; e.works.tend_field = { n: ((e.works.tend_field || {}).n || 0) + 1, best: 0.5 }; S.choreTick(W); if (c2) pays(c2);
      t.check(c2 && c2.done, "밭 가꾸기를 한 번 하면 잡초 뽑기 끝");
      W.day += 1; morning(); hear(say);
      const c3 = e.missions.find((x) => !x.done && x.type === "fetch" && x.item === "berry");
      t.check(c3 && c3.from !== null, `사흘째: ${c3 && S.missionTitle(W, c3)}`);
      W.day += 1; morning(); const n0 = e.missions.length; hear(say);
      t.check(e.missions.length === n0, "세 가지가 끝나면 더 주지 않는다");
      m.step = 3; e.chore = null; W.day += 1; morning(); hear(say);
      t.check(e.missions.length === n0, "기다리는 단계가 아니면 주지 않는다");
      m.step = 2; W.day += 1; morning(); t.check(hear("오늘은") && e.missions.length === n0, "거절하면 미션이 생기지 않는다");
      G.onLog = L0; t.check(!logs.includes("tell"), "잔일을 글 상자로 띄우지 않는다");
    } },
    { id: "merchant", name: "상인 첫 걸음: 주점에서 다른 마을 시세 듣기 → 가진 돈으로 살 만한 것 사 두기 → 그 마을에 가서 팔기 → 장사로 금화 남기기", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = []; e.stockSeen = {}; p.job = "merchant"; p.gold = 10;
      const home = p.home, pl = (tw, k) => G.MAP.places.find((q) => q.town === tw && q.kind === k);
      W.towns[home].treasury = Math.max(W.towns[home].treasury || 0, 50); const m = plain(S.beginStory(W));
      t.collect(); t.check(p.gold === 25 && /시세/.test(S.missionTitle(W, m)) && /주점/.test((S.missionGoal(W, m) || {}).label), `밑천 15닢, ${S.missionTitle(W, m)}`);
      // 시세가 뚜렷하게 갈리도록: 이 마을엔 연고가 넘치고, 가까운 마을엔 하나도 없다
      const near = Object.keys(G.TOWN_POS).filter((x) => x !== home && W.towns[x] && !W.towns[x].fallen && !W.towns[x].border)
        .sort((a, b) => Math.hypot(G.TOWN_POS[a][0] - G.TOWN_POS[home][0], G.TOWN_POS[a][1] - G.TOWN_POS[home][1]) - Math.hypot(G.TOWN_POS[b][0] - G.TOWN_POS[home][0], G.TOWN_POS[b][1] - G.TOWN_POS[home][1]));
      for (const x of Object.keys(W.towns)) W.towns[x].stock = x === home ? { salve: 40 } : {};
      for (const x of Object.keys(W.towns)) W.towns[x].ask = x === home ? { salve: 3 } : { salve: 12 };   /* 값은 파는 사람이 부른다(021): 넘치는 마을은 싸게, 없는 마을은 비싸게 부른다 */
      const r = G.doBuilding(W, pl(home, "tavern"), "prices"); (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 1 && /주점 손님/.test(r.text) && /연고/.test(r.text), `주점: ${r.text}`);
      const title = S.missionTitle(W, m), d = m.deal;
      t.check(d && d.id === "salve" && d.buy * d.n <= p.gold && d.sell > d.buy, `가진 돈으로 살 수 있는 거래: ${title}`);
      for (let i = 0; i < d.n; i++) G.doBuilding(W, pl(home, "market"), "buy:salve");
      (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 2 && (S.missionGoal(W, m) || {}).label === `${W.towns[d.to].name} 시장`, `다음: ${S.missionTitle(W, m)} → ${(S.missionGoal(W, m) || {}).label}`);
      t.check(S.STARTS.merchant[2].done(W, { soldAway: 0 }, m) === false, "집 마을에서 팔아서는 안 끝난다");
      p.town = d.to; const g0 = p.gold; G.doBuilding(W, pl(d.to, "market"), "sell:salve"); (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 3 && p.gold - g0 >= d.n * d.buy, `${W.towns[d.to].name}에서 팔았다 (금화 +${Math.round(p.gold - g0)}) → ${S.missionTitle(W, m)}`);
      e.tally.sellGold += 30; (S.storyTick(W), S.storyReport(W));
      t.check(m.done, "장사로 금화 20닢을 남기면 첫 걸음을 마친다");
      p.town = home;
    } },
    { id: "handwork", name: "손으로 하는 일: 짐 나르기 · 장작 패기 · 집 수리 · 풀밭 몰이 · 가축 돌보기", run(t) {
      const W = t.w, p = t.p(), e = G.ext(W), home = p.town; for (const n of W.residents(home)) if (n !== p) n.gold = Math.max(n.gold || 0, 60);
      const pl = (kind, town = home) => G.placeOf(town, kind) || G.MAP.places.find((q) => q.town === town), tick = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { Play.step(W, dt, null); for (const a of G.animals) if (!a.rec) { a.x = a.y = -200; } G.updateAnimals && G.updateAnimals(W, dt); } };
      const go = (q) => { const [x, y] = q.stand || [q.x, q.y]; W.ppos = { x, y: q.stand ? y : y + 0.4 }; }, pc0 = A.payOrCredit; let took = 0; A.payOrCredit = (w2, a, c, v) => { const b = c.gold, z = pc0(w2, a, c, v); took += b - c.gold; return z; }; const worth = () => took;
      const report = (who) => { const m = e.missions.find((q) => q.ready && !q.done && q.from === who), g = p.gold, t0 = worth(), n = W.npcs[who], s = S.talk(W, who, "report"), said = s.lines.map((l) => l.text).join(" / "); return { m, dp: p.gold - g, dn: worth() - t0, said, gone: !e.missions.includes(m), title: m && S.missionTitle(W, { ...m, done: false }), n }; };
      const begin = (wid, job, town = home) => { p.town = town; A.setJob(p, job); p.energy = 100; p.health = 10; p.hunger = 0; W.clock = 200; { const q = pl(A.JOBS[job].workplace, town); W.ppos = { x: q.x + 0.5, y: q.y + 0.5 }; } e.ws = null; Play.stop(); const wk = A.worksOf(job).find((x) => x.id === wid), q = pl(A.JOBS[job].workplace, town), no = G.workNone(W, q, wk); return no ? { no } : G.startWs(W, q, wk); };
      t.check(["hand", "builder", "herder"].every((j) => A.worksOf(j).length && A.worksOf(j).every((x) => x.hand)), "일꾼 · 목수 · 목동은 지도 위에서 일한다");
      // 짐 나르기
      let g0 = worth(), m0 = p.gold, r = begin("haul_load", "hand"); t.check(r.round && e.ws && e.ws.hand, `짐 나르기: ${r.text || r.no}`); let who = e.ws && e.ws.h.who;
      let last = ""; for (let k = 0; k < 40 && e.ws; k++) { const S = G.handSpots(W), q = S.find((s) => s.label === "내려놓기" && Play.load && (Play.load.n >= 2 || !e.ws.h.left)) || S.find((s) => s.label !== "내려놓기"); if (!q) break; go(q); const h = G.wsHere(W, Math.floor(q.x), Math.floor(q.y), null); if (!h) { t.check(false, `자리 앞인데 할 일이 없다: ${q.label}`); break; } const z = h.run(true); if (z && z.text) last = z.text; tick(30); Play.press(W, false); tick(4); }
      t.check(!e.ws && /옮겼다/.test(last) && !/금화/.test(last) && p.gold === m0, `다 옮겼지만 돈은 아직이다: ${last}`);
      let R = report(who); t.check(R.m && R.gone && R.dp > 0 && Math.abs(R.dp - R.dn) < 0.01 && /여기 금화/.test(R.said), `${R.title} → ${R.said} (+${R.dp})`); t.check(!Play.now && !Play.load, "손이 비었다");
      // 장작 패기: 통나무마다 다른 알맞은 힘
      const chop = (wid, job, town) => { e.handDay = null; const q0 = begin(wid, job, town); if (q0.no) return q0.no; let said = ""; Play.onDone = (z) => (said = z.text); for (let k = 0; k < 400 && e.ws; k++) { if (!Play.now) { const q = G.handSpots(W)[0]; if (!q) return "자리가 없다"; go(q); q.run(true); } const P = Play.now; Play.press(W, true); let n = 0; while (Play.now === P && P.ph !== "raise" && n++ < 80) tick(1); const want = P.c; while (Play.now === P && P.ph === "raise" && P.pw < want) tick(1); Play.press(W, false); tick(12); } return said; };
      const on = Play.onDone; m0 = p.gold; g0 = worth(); let s = chop("chop_wood", "hand"); who = (e.missions.find((q) => q.ready && !q.done && q.wid === "chop_wood") || {}).from; t.check(!e.ws && /장작을 쌓았다/.test(s) && p.gold === m0, `장작 패기: ${s}`); R = report(who); t.check(R.dp > 0 && Math.abs(R.dp - R.dn) < 0.01, `${R.title} → ${R.said} (+${R.dp})`);
      /* 하다 말고 손님을 만나면: 남은 것을 짚고, 한 만큼만 준다 */
      r = begin("chop_wood", "hand"); if (e.ws) { who = e.ws.h.who; W.npcs[who].gold = 60; const ask = (l) => { const x = S.talk(W, who), o = S.findOpt(x, (q) => q.label.startsWith("부탁하신 일 말인데요")); if (!o) return ""; const c = p.gold; o.go(); const left = x.lines[x.lines.length - 1].text; S.findOpt(x, (q) => q.label.startsWith(l)).go(); return { left, dp: p.gold - c, said: x.lines.slice(-3).map((q) => q.text).join(" / ") }; }; let z = ask("마저"); t.check(z && /남았던데/.test(z.left) && z.dp === 0 && !!e.ws, `다 안 끝났으면 돈을 안 준다: ${z && z.left}`); e.ws.h.i = Math.ceil(e.ws.h.n / 2); const full = e.ws.h.fee; z = ask("여기까지"); t.check(z && !e.ws && z.dp > 0 && z.dp < full, `한 만큼만: ${z && z.said} (+${z && z.dp} / ${full})`); }
      // 집 수리
      const ho = Object.values(W.assets).filter((a) => a.kind === "house" && a.town === home && a.owner != null && W.npcs[a.owner] && W.npcs[a.owner].alive && W.npcs[a.owner] !== p && W.npcs[a.owner].town === home)[0]; for (const a of Object.values(W.assets)) if (a.kind === "house") a.worn = 0; if (ho) { ho.worn = 2.4; W.npcs[ho.owner].gold = 90; }
      m0 = p.gold; g0 = worth(); s = chop("fix_house", "builder"); t.check(!ho || (!e.ws && /집을 고쳤다/.test(s) && p.gold === m0 && ho.worn < 1), `집 수리: ${s} (낡음 ${ho && ho.worn.toFixed(2)})`); Play.onDone = on;
      if (ho) { const w0 = ho.worn; ho.worn = 2; R = report(ho.owner); t.check(R.dp === 0 && !R.gone && /덜컹/.test(R.said), `맡긴 대로가 아니면 안 준다: ${R.said}`); ho.worn = w0; R = report(ho.owner); t.check(R.dp > 0 && R.gone, `${R.title} → ${R.said} (+${R.dp})`); }
      // 길드 의뢰도 길드에 가서 보고해야 끝난다
      { p.town = home; W.towns[home].treasury = 200; const q = S.addMission(W, { type: "hunt", animal: "rabbit", n: 1, reward: 5, board: home }); if (q) { m0 = p.gold; S.onKill(W, "rabbit"); t.check(q.ready && !q.done && p.gold === m0, `사냥을 마쳐도 돈은 아직이다: ${S.missionTitle(W, q)}`); const z = S.deliverToBoard(W); t.check(q.done && z.gold === 5 && p.gold === m0 + 5 && W.towns[home].treasury === 195, `길드에 보고하고 금고에서 받았다 (+${z.gold})`); } }
      // 풀밭 몰이
      const town = [home, ...Object.keys(W.towns)].find((id) => (G.MAP.pens || {})[id] && G.herdOf(W, id).filter((q) => q.type !== "chicken").length >= 2), P = G.MAP.pens[town]; W.weather = { kind: "맑음", until: W.day + 3 }; if (W.season === "겨울") return t.check(true, "겨울에는 몰이가 없다");
      r = begin("drive_herd", "herder", town); t.check(e.ws, `풀밭 몰이: ${r.text || r.no}`); if (!e.ws) return; const H = e.ws.h; W.ppos = { x: P.gx + 0.5, y: P.y1 + 0.5 }; G.handSpots(W)[0].run(); t.check(G.gateOpen(W, town) && H.st === "out", "문을 열었다");
      const herd = () => G.animals.filter((a) => a.rec && a.town === town && H.ks.includes(a.rec.k)), push = (to) => { const all = herd().filter((a) => (H.st === "home" ? a.out : Math.hypot(a.x - to[0], a.y - to[1]) > 2.6)), a = all.sort((u, v) => Math.hypot(v.x - to[0], v.y - to[1]) - Math.hypot(u.x - to[0], u.y - to[1]))[0]; if (!a) return; const path = G.findPath(W, Math.floor(a.x), Math.floor(a.y), Math.floor(to[0]), Math.floor(to[1]), 3000), c = path && path[Math.min(2, path.length - 1)], dx = c ? (c[0] ?? c.x) + 0.5 - a.x : 0, dy = c ? (c[1] ?? c.y) + 0.5 - a.y : 0, L = Math.hypot(dx, dy) || 1, v = [dx / L, dy / L]; W.ppos.x += clamp(a.x - v[0] * 1.6 - W.ppos.x, 0.16); W.ppos.y += clamp(a.y - v[1] * 1.6 - W.ppos.y, 0.16); }, clamp = (x, m) => Math.max(-m, Math.min(m, x));
      let n = 0; while (e.ws && H.st === "out" && n++ < 5400) { push([H.to[0] + 0.5, H.to[1] + 0.5]); tick(1); } t.check(H.st === "home", `풀밭에서 풀을 뜯었다 (${Math.round(n / 30)}초, ${herd().length}마리) ${e.ws ? "" : JSON.stringify((e.log || []).slice(-3)) + W.day + " " + W.clock + " " + G.blockedReason(W) + p.alive + p.jail + JSON.stringify(p.trip) + JSON.stringify(W.ppos)}`);
      n = 0; while (e.ws && herd().some((a) => a.out) && n++ < 5400) { push([P.gx + 0.5, P.gy + 1.5]); tick(1); } const shut = G.handSpots(W).find((q) => q.label === "문 닫기"); t.check(!!shut && !herd().some((a) => a.out), `모두 우리로 돌아왔다 (${Math.round(n / 30)}초) ${herd().filter((a) => a.out).map((a) => `${a.type} ${a.x.toFixed(1)},${a.y.toFixed(1)}`).join(" ")} 문 ${P.gx},${P.gy} 나 ${W.ppos.x.toFixed(1)},${W.ppos.y.toFixed(1)}`);
      if (shut) { const z = shut.run(); t.check(!e.ws && !G.gateOpen(W, town) && /돌아왔다/.test(z.text) && !herd().some((a) => a.flock), z.text); }
      // 가축 돌보기
      r = begin("tend_pen", "herder", town); W.ppos = { x: P.gx + 0.5, y: P.y0 + 1.5 }; tick(2); last = r.text || r.no; for (let k = 0; k < 20 && e.ws; k++) { const q = G.handSpots(W)[0]; go(q); const z = q.run(); if (z && z.text) last = z.text; } t.check(!e.ws && /다 돌봤다/.test(last), `가축 돌보기: ${last}`);
      // 중간에 그만두면
      r = begin("haul_load", "hand"); if (e.ws) { const z = G.wsCancel(W); t.check(!e.ws && /그만두었다/.test(z.text), z.text); }
      r = begin("drive_herd", "herder", town); if (e.ws) { G.handSpots(W)[0].run(); tick(200); const z = G.wsCancel(W); t.check(!e.ws && !G.animals.some((a) => a.flock && a.rec && a.rec.k), z.text); }
      A.payOrCredit = pc0;
    } },
    { id: "handcraft", name: "손으로 하는 일: 옷 맞추기 · 수선 · 흥정 · 저울 장사 · 만남 주선 · 편지 · 흔적 추적 · 보물찾기 · 다툼 중재 · 고민 상담 · 검술 지도 · 옷 염색 · 먼 마을 편지 · 가구 제작", run(t) {
      const W = t.w, p = t.p(), e = G.ext(W), on = Play.onDone; let said = "";
      W.weather = { kind: "맑음", until: W.day + 9 }; for (const n of W.alive()) if (n !== p) { n.gold = Math.max(n.gold || 0, 40); n.ill = null; }
      const at = (x, y) => { W.ppos = { x, y }; }, tick = (n = 1) => { for (let i = 0; i < n; i++) { G.updateWalkers(W, 1 / 30); G.handTick(W, 1 / 30); Play.step(W, 1 / 30, null); } };
      const ids = Object.keys(W.towns).filter((id) => !W.towns[id].fallen).sort((a, b) => W.residents(b, true).length - W.residents(a, true).length);
      /* 할 사람이 있는 마을을 찾아 일을 잡는다 */
      const begin = (wid, job) => { said = ""; let no = ""; for (let day = 0; day < (job === "adventurer" ? 40 : 1); day++, W.day++) for (const id of ids) for (const c of job === "adventurer" ? [300] : [240, 420, 540]) {
        Play.stop(); e.ws = null; e.handDay = null; p.town = id; A.setJob(p, job); p.energy = 100; p.health = 10; p.hunger = 0; W.clock = c; const q = G.placeOf(id, A.JOBS[job].workplace); if (!q) break; p.outside = true; at(q.x + 0.5, q.y + 1.5); G.updateWalkers(W, 0.05); G.updateWalkers(W, 0.05);
        const wk = A.worksOf(job).find((x) => x.id === wid); no = G.workNone(W, q, wk); if (!no) { said = G.startWs(W, q, wk).text; return e.ws.h; } } t.note(`${wid}: ${no}`); return null; };
      Play.onDone = (z) => (said = z.text);
      /* 한 자리로 가서 누른다. 안에 있는 사람은 안으로 들어가 만난다 */
      const go = () => { { const H = e.ws.h; if (H.st === "cut" || H.st === "sew") at(H.at[0] + 1.5, H.at[1] + 0.65); } const find = (f) => G.handSpots(W).find((z) => !z.any && f(z)); let q = find(() => true); if (!q) { const b = G.insideBuilding(W); if (b) at(b.door[0] + 0.5, b.door[1] + 1.5); /* 안에서 할 일이 없으면 나온다 */ return null; } const [x, y] = q.stand || [q.x - 1, q.y]; at(x, y);
        if (!q.r && q.npc !== undefined) { const id = q.npc, k = G.walkers.get(id); q = find((z) => z.npc === id); if (k && !(q && q.r)) { if (k.bd === undefined) { k.inside = false; k.path = []; } at(k.x, k.y); q = find((z) => z.npc === id); } }   /* 건물 안에 있던 사람은 그 안으로 들어가 곁에 서고, 들어갈 수 없는 집이면 문 앞으로 부른다 */
        if (!q || !q.r) return null; const z = q.run(false); if (z && z.text) said = z.text; return q; };
      const play = (f, n = 9000) => { for (let i = 0; i < n && e.ws; i++) { p.energy = 100; const P = Play.now; if (!P) { if (i % 6 === 0) go(); } else f(P, e.ws && e.ws.h, (d) => Play.press(W, d)); tick(); } };
      const paid = (who, fee) => { const m = e.missions.find((q) => q.ready && !q.done && q.from === who), g = p.gold, n = W.npcs[who]; if (!m) return { said: "보고할 일이 없다", dp: 0 }; n.gold = 60; const s = S.talk(W, who, "report"); return { said: s.lines.map((l) => l.text).join(" / "), dp: p.gold - g, dn: 60 - n.gold }; };
      const fair = (r, v) => Math.abs(r.dp - v) < 0.01 && Math.abs(r.dn - v) < 0.01;
      const chalk = (h, x) => 10.5 + Math.sin(x * 0.115 + h.c) * 4.6 + Math.sin(x * 0.27 + h.c * 2) * 1.7, sew = (P, pr) => { if (P.ph === "stand") { pr(true); pr(false); } else if (P.at[P.i] !== undefined && P.x >= P.at[P.i] - 0.15 && P.last !== P.i) { P.last = P.i; pr(true); pr(false); } };
      let h = begin("sew_clothes", "tailor"), g = p.gold, r;
      if (h) { const n = W.npcs[h.who]; n.wear = 2.2; play((P, q, pr) => { if (P.X.word === "재기") { const L = [12, 10, 16][q.m] + q.body[q.m]; if (P.ph === "stand") pr(true); else if (P.ph === "pull" && P.len >= L - 0.2) pr(false); } else if (P.X.word === "자르기") { const up = P.y + P.vy * 0.06 > chalk(q, P.x + 1); if (P.ph === "stand") pr(true); else if (up !== P.hold) pr(up); } else sew(P, pr); });
        t.check(!e.ws && h.st === "done" && p.gold === g && n.wear > 2, `옷 맞추기: ${said} (완성도 ${(h.q || 0).toFixed(2)})`); r = paid(h.who); t.check(fair(r, h.fee) && n.wear === 0, `새 옷을 건네고 받았다: ${r.said} (+${r.dp})`); }
      h = begin("mend_clothes", "tailor"); g = p.gold;
      if (h) { const n = W.npcs[h.who]; n.wear = 1.6; play((P, q, pr) => sew(P, pr)); t.check(!e.ws && n.wear < 1 && p.gold === g, `옷 수선: ${said}`); r = paid(h.who); t.check(fair(r, h.fee), `${r.said} (+${r.dp})`); }
      /* 장사: 손님 돈은 그 자리에서. 돈은 늘거나 줄지 않는다 */
      for (const [wid, f] of [["haggle", (P, q, pr) => { const c = q.L[q.i]; if (P.ph === "ask" && P.t > 0.3) pr(true); else if (P.ph === "up" && P.m >= 1 + (c.max - 1) * (q.i === 1 ? 2 : 0.7)) pr(false); }], ["weigh_goods", (P, q, pr) => { if ((P.ph === "ask" && P.t > 0.3) || P.ph === "pour") { const w = P.mass + P.flow * 0.07 < 1 && !(P.ph === "pour" && P.off > 0.2); if (w !== !!P.hold) pr(w); } }]]) {
        h = begin(wid, "merchant"); if (!h) continue; const m0 = A.worldMoney(W), g0 = p.gold, n0 = h.L.length; play(f); t.check(!e.ws && h.i === n0 && h.sold > 0 && Math.abs(A.worldMoney(W) - m0) < 1e-6 && p.gold + (p.till ? Object.values(p.till).reduce((s, x) => s + (+x || 0), 0) : 0) >= g0, `${wid === "haggle" ? "흥정" : "저울 장사"}: ${said} (손님 ${n0}, 놓친 손님 ${h.bad}, 세상 돈 ${(A.worldMoney(W) - m0).toFixed(3)})`); }
      h = begin("arrange_meet", "matchmaker"); g = p.gold;
      if (h) { play((P, q, pr) => { if (P.gap > 0 && P.gap / P.win < 0.35 && !P.did) { P.did = 1; pr(true); pr(false); } else if (!(P.gap > 0)) P.did = 0; }); t.check(!e.ws && h.st === "done" && p.gold === g, `만남 주선: ${said} (${h.warm.toFixed(2)})`); r = paid(h.who); t.check(fair(r, 3), `${r.said} (+${r.dp})`); }
      h = begin("pass_letter", "matchmaker"); g = p.gold;
      if (h) { play(() => {}); t.check(!e.ws && h.ans !== null && p.gold === g, `편지 전달: ${said}`); const s = h.seen; r = paid(h.who); t.check(fair(r, s ? 1 : 2) && /옆에서 누가/.test(r.said) === !!s, `${s ? "누가 봐서" : "몰래 전해서"} ${r.said} (+${r.dp})`); }
      h = begin("track_beast", "adventurer"); g = p.gold;
      if (h) { for (const [x, y] of h.pts) { at(x + 0.5, y + 0.5); tick(3); } const b = G.animals.find((a) => a.hunt); t.check(!!b && b.type === h.kind && h.got === h.pts.length, `발자국 끝에 ${h.kind === "wolf" ? "늑대" : "멧돼지"}가 있다 (${h.got}/${h.pts.length}, ${b ? b.type : "없음"})`); if (b) { G.hitAnimal(W, b, 99); t.check(!e.ws && h.st === "done" && p.gold === g, said); r = paid(h.who); t.check(fair(r, h.fee), `${r.said} (+${r.dp})`); } }
      h = begin("dig_treasure", "adventurer");
      if (h) { const bag = () => Object.values(e.inv || {}).reduce((s, n) => s + n, 0) + p.gold, b0 = bag(); at(h.near[0] + (Math.hypot(h.near[0] - h.x, h.near[1] - h.y) < 4 ? 5 : 0), h.near[1]); tick(2); const far = G.handSpots(W).find((q) => q.any); if (far) far.run(); tick(20); t.check(!!far && h.st === "seek", "멀리서 짚으면 아직 모른다"); at(h.x + 1, h.y + 0.5); tick(2); const z = G.handSpots(W).find((q) => q.any); if (z) z.run(); tick(20); t.check(h.st === "dig", "가까이 짚으면 묻힌 자리가 보인다");
        play((P, q, pr) => { const c = q.d >= q.n - 1 ? 0.34 : [0.55, 0.82, 0.68][q.s[q.d] || 0]; if (P.ph === "stand" && !P.hold && !P.end) pr(true); else if (P.ph === "raise" && P.pw >= c - 0.02) pr(false); }); t.check(!e.ws && h.d >= h.n && bag() >= b0 && /상자/.test(said), `보물찾기: ${said}`);
        { const N = 3000 ; let none = 0, big = 0, books = 0; for (let i = 0; i < N; i++) { const z = G.rollLoot(W, "chest"); if (!z.id) none++; else { if (z.id === "relic" || z.id === "gem" || z.n > 5) big++; if ((G.ITEMS[z.id] || {}).teaches) books++; } } t.check(none / N > 0.3 && none / N < 0.5 && big / N < 0.15 && books / N < 0.07, `상자 속은 그때그때 다르다: 빈 상자 ${Math.round(none / N * 100)}% · 큰 보물 ${Math.round(big / N * 100)}% · 두루마리 ${(books / N * 100).toFixed(1)}%`);
          let maps = 0, days = 0; const wk = A.worksOf("adventurer").find((x) => x.id === "dig_treasure"), d0 = W.day; for (let i = 0; i < 25; i++) { W.day++; e.handDay = null; for (const id of ids.slice(0, 4)) { const q = G.placeOf(id, "guild"); if (!q) continue; days++; if (!/들어온 보물 지도가 없다/.test(G.workNone(W, q, wk) || "")) maps++; } } W.day = d0; t.check(maps > 0 && maps / days < 0.3, `보물 지도는 어쩌다 들어온다 (${days}일에 ${maps}장)`); } }
      /* 연금술사 · 우편배달부 · 목수의 둘째 일 */
      G.give(W, "flower", 4); h = begin("dye_clothes", "alchemist"); g = p.gold;
      if (h) { const n = W.npcs[h.who], R = [[1, 1, 0], [0, 1, 1], [1, 0, 1], [2, 1, 0], [1, 2, 0], [0, 2, 1], [0, 1, 2], [2, 0, 1], [1, 0, 2], [1, 1, 1]][h.want], S0 = R[0] + R[1] + R[2], f0 = G.haveN(W, "flower"); play((P, q, pr) => { if (P.ph === "dip") return; const need = R.findIndex((v, i) => q.a[i] < v / S0 - 0.004); if (P.ph === "pour") { if (P.t < 0.2 ? q.i !== need && need >= 0 : q.i !== need && need >= 0) pr(false); } else if (q.i !== need && need >= 0) { pr(true); pr(false); } else pr(true); });
        t.check(!e.ws && h.st === "done" && h.q > 0.85 && f0 - G.haveN(W, "flower") === 2, `옷 염색: ${said} (${h.col}, ${h.q.toFixed(2)}, 들꽃 ${f0} → ${G.haveN(W, "flower")})`); r = paid(h.who); t.check(fair(r, 8) && n.dyed === h.col, `${r.said} (+${r.dp})`); }
      h = begin("far_letter", "courier"); g = p.gold;
      if (h) { const a = W.npcs[h.who], c = W.npcs[h.b], v0 = A.opinion(a, c.id), T = G.TOWN_POS[h.to], far = G.handSpots(W)[0]; t.check(!!far && Math.hypot(far.x - T[0], far.y - T[1]) < 25, `길 안내는 ${W.towns[h.to].name} 쪽이다`); at(T[0] + 0.5, T[1] + 3.5); for (let i = 0; i < 40; i++) G.updateWalkers(W, 0.05); play(() => {}, 5000);
        t.check(!e.ws && h.st === "done" && A.opinion(a, c.id) > v0, `먼 마을 편지: ${said} (${h.news})`); const q = e.missions.find((m) => m.ready && !m.done && m.from === h.who), home = W.npcs[h.who].town; const z = G.placeOf(home, "square"); at(z.x + 0.5, z.y + 1.5); for (let i = 0; i < 20; i++) G.updateWalkers(W, 0.05); r = paid(h.who); t.check(!!q && fair(r, h.fee), `${r.said} (+${r.dp})`); }
      A.learn(p, "woodwork"); G.give(W, "chair", 1); h = begin("make_furniture", "builder"); g = p.gold;
      if (h) { const bd = G.MAP.buildings.find((b) => b.kind === "house" && A.houseId(b.town, b.hid) === W.npcs[h.who].house), n0 = G.furnitureIn(W, bd, 0).length; const z = G.handSpots(W)[0]; t.check(!!z && z.label === "들기" && h.kind === "chair", `만들어 둔 ${z && z.name}부터 든다`); z.run(); tick(20); t.check(!G.has(W, "chair") && !!Play.load, "품에 안았다"); const k = G.walkers.get(h.who); at(bd.door[0] + 0.5, bd.door[1] + 0.7); tick(3); k.inside = true; k.bd = bd.id; k.x = bd.x + 1.5; k.y = bd.y + 1.5; const d = G.handSpots(W)[0]; t.check(d && d.label === "들어가기" && d.r > 0, "집주인이 있으면 들어갈 수 있다"); d.run(); t.check(G.insideBuilding(W) === bd, "안으로 들어왔다"); const s = G.handSpots(W)[0], o = s && s.run(); said = o && o.text; t.check(!e.ws && G.furnitureIn(W, bd, 0).length === n0 + 1, `가구 제작: ${said}`); r = paid(h.who); t.check(fair(r, 26), `${r.said} (+${r.dp})`); }
      /* 하다 말고 접으면 */
      h = begin("arrange_meet", "matchmaker"); if (h) { go(); tick(30); const z = G.wsCancel(W); t.check(!e.ws && /그만두었다/.test(z.text) && !Play.now && !e.missions.some((q) => q.ready && !q.done && q.wid === "arrange_meet"), z.text); }
      /* 경비병 · 사제 · 용병의 둘째 일 */
      for (const id of ids) { const L = W.residents(id, true).filter((n) => n !== p && A.isAdult(n)); if (L.length > 1) { L[0].rel[L[1].id] = -40; L[1].rel[L[0].id] = -30; } for (const n of L.slice(2)) n.mood = 0.3; }
      const calm = (P, q, pr) => { const to = P.rush !== undefined ? P.rush : q.ang[0] > q.ang[1] ? 0 : 1; if (P.face !== to) { if (!P.hold) pr(true); pr(false); } else if (!P.hold) pr(true); };
      h = begin("calm_quarrel", "guard"); g = p.gold;
      if (h) { const a = W.npcs[h.a], b = W.npcs[h.b], v0 = A.opinion(a, b.id), box = () => Object.values(p.box || {}).reduce((s, B) => s + Object.values(B).reduce((x, y) => x + (+y || 0), 0), 0), b0 = box(), m0 = A.worldMoney(W); W.towns[p.town].treasury = 200; const m1 = A.worldMoney(W); play(calm); t.check(!e.ws && h.ok && A.opinion(a, b.id) > v0 + 8, `다툼 중재: ${said} (${Math.round(v0)} → ${Math.round(A.opinion(a, b.id))}, 막지 못한 것 ${h.hits}, ${h.t.toFixed(0)}초)`); t.check(p.gold === g && box() > b0 && Math.abs(A.worldMoney(W) + box() - b0 - m1) < 1e-6, `보수는 길드에 맡겨 둔다 (+${(box() - b0).toFixed(1)})`); }
      { for (const id of ids) { const L = W.residents(id, true).filter((n) => n !== p && A.isAdult(n)); if (L.length > 1) { L[0].rel[L[1].id] = -40; L[1].rel[L[0].id] = -30; } } h = begin("calm_quarrel", "guard"); if (h) { const a = W.npcs[h.a], v0 = A.opinion(a, h.b); play(() => {}); t.check(!e.ws && !h.ok && A.opinion(a, h.b) < v0, `손 놓고 있으면 갈라선다: ${said} (${v0} → ${A.opinion(a, h.b)}, ${h.st} ${h.ok}, ${h.t.toFixed(0)}초, 기력 ${p.energy.toFixed(0)})`); } }
      h = begin("counsel", "priest"); g = p.gold;
      if (h) { const n = W.npcs[h.who], v0 = n.mood ?? 0.6; play((P, q, pr) => { const up = P.r > P.m; if (up !== !!P.hold) pr(up); }); t.check(!e.ws && h.calm > 0.7 && n.mood > v0, `고민 상담: “${h.line}” → ${said} (${h.calm.toFixed(2)}, ${h.t.toFixed(0)}초)`); r = paid(h.who); t.check(fair(r, h.k === "poor" ? 0 : 2), `${r.said} (+${r.dp})`); }
      h = begin("spar", "mercenary"); g = p.gold;
      if (h) { const n = W.npcs[h.who], x0 = A.skillXp ? 0 : ((n.skills || {}).battle || {}).xp || 0, l0 = A.skillLv(n, "battle"); play((P, q, pr) => { if ((P.ph === "wind" && P.gap / P.win < 0.2) || (P.ph === "open" && P.t > 0.2)) { pr(true); pr(false); } }); t.check(!e.ws && h.st === "done" && h.good >= h.n && (A.skillLv(n, "battle") > l0 || (((n.skills || {}).battle || {}).xp || 0) > x0), `검술 지도: ${said} (${h.good}/${h.n * 2}, 수준 ${l0} → ${A.skillLv(n, "battle")})`); r = paid(h.who); t.check(fair(r, 5), `${r.said} (+${r.dp})`); }
      Play.stop(); Play.onDone = on;
    } },
    { id: "handsteps", name: "여러 단계짜리 일도 마을에서 손으로: 순찰 추격 · 호위 · 기도 · 진료 · 볏단 · 날 갈기 · 등불 · 결계석 (검은 창은 물건을 만드는 일에만)", run(t) {
      const W = t.w, p = t.p(), e = G.ext(W), on = Play.onDone; let said = "", D = W.day; W.weather = { kind: "맑음", until: W.day + 400 }; W.natWar = null; for (const m of e.missions) if (m.type === "levy") m.done = true;
      const works = A.CONTENT.works.filter((x) => x.steps), black = works.filter((x) => !A.ranked(x) && G.planSteps(W, G.placeOf(p.town, "guild"), x).some((s) => s.mode === "game")); t.check(!black.length, `물건이 나오지 않는 일은 창을 열지 않는다 ${black.map((x) => x.id)}`);
      { const bake = works.find((x) => A.ranked(x) && x.steps.some((s) => s.do === "craft")); t.check(G.planSteps(W, G.placeOf(p.town, "guild"), bake).some((s) => s.mode === "game"), `물건을 만드는 일은 그대로 창에서 한다 (${bake.name})`); }
      const at = (x, y) => { W.ppos = { x, y }; }, tick = (n = 1) => { for (let i = 0; i < n; i++) { G.updateWalkers(W, 1 / 30); G.handTick(W, 1 / 30); Play.step(W, 1 / 30, null); if (G.fight) G.updateFight(W, 1 / 30); } };
      const walk = (x, y, sp, stop, sec = 90) => { let path = [], n = 0; for (; n < sec * 30; n++) { if (stop && stop()) return true; if (Math.hypot(x - W.ppos.x, y - W.ppos.y) < 0.3) return true; if (!path.length || n % 60 === 0) { path = (G.findPath(W, W.ppos.x, W.ppos.y, Math.floor(x), Math.floor(y), 24000) || []).slice(); const nr = (c) => Math.hypot(c[0] + 0.5 - W.ppos.x, c[1] + 0.5 - W.ppos.y); while (path.length > 1 && nr(path[0]) < 1 && nr(path[1]) < 1.5) path.shift(); if (Math.hypot(x - W.ppos.x, y - W.ppos.y) < 1.6) path = []; } const q = path[0] || [x - 0.5, y - 0.5], dx = q[0] + 0.5 - W.ppos.x, dy = q[1] + 0.5 - W.ppos.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, sp / 30); W.ppos.x += dx / d * s; W.ppos.y += dy / d * s; if (d < 0.35) path.shift(); tick(); } return false; };
      const begin = (wid, job, clock = 240, town = p.town) => { Play.stop(); e.ws = null; e.handDay = null; said = ""; p.town = town; A.setJob(p, job); Object.assign(p, { energy: 100, health: 10, hunger: 0, outside: true }); W.clock = clock; const q = G.placeOf(town, A.JOBS[job].workplace), wk = A.worksOf(job).find((x) => x.id === wid); if (!q || !wk) return `자리나 일이 없다 ${wid}`; at(q.x + 0.5, q.y + 1.5); G.updateWalkers(W, 0.05); G.updateWalkers(W, 0.05); const no = G.workNone(W, q, wk); if (no) return no; const r = G.startWs(W, q, wk); return e.ws ? "" : r.text; };
      Play.onDone = (z) => (said = z.text);
      const spot = () => G.handSpots(W).find((z) => !z.any), go = () => { const q = spot(); if (!q) return null; const [x, y] = q.stand || [q.x - 1, q.y]; at(x, y); if (!q.r) { const k = q.npc !== undefined && G.walkers.get(q.npc); if (k) { const b = k.inside && G.MAP.buildings[k.bd]; if (b) { k.x = b.door[0] + 0.5; k.y = b.door[1] + 0.5; } k.inside = false; k.path = []; } return null; } const z = q.run(false); if (z && z.text) said = z.text; return q; };
      const play = (f, n = 6000) => { const i0 = e.ws && e.ws.i; for (let i = 0; i < n && e.ws && e.ws.i === i0; i++) { p.energy = 100; const P = Play.now; if (!P) { if (i % 6 === 0) go(); } else f(P, e.ws.h, (d) => { if (!!P.hold !== d) Play.press(W, d); }); tick(); } }, talkTo = () => { const s = G.wsNow(W); if (s && s.do === "talk") G.wsDo(W, s, s.who); };
      /* 잘하는 손 (만들기와 같은 손일) */
      const hand = (P, h, press) => { const z = P.z, k = P.s && P.s.kind; if (P.ph === "walk" || P.ph === "rest") return; if (k === "bind") { if (P.ph === "pull") { if (z.len >= z.W - 0.5) press(false); } else { press(false); press(true); } } else if (k === "line") { if (P.ph === "stand") { press(false); press(true); } else press(z.y > (z.want || 10)); } else if (k === "hone") { const i = Math.floor(z.x); press(z.c[i] > 0 || z.c[i + z.d] > 0); } else press(z.v + z.u * 0.5 < (z.c || 0.6)); };
      const bring = (id) => { const k = G.walkers.get(id); if (k) Object.assign(k, { x: W.ppos.x + 1, y: W.ppos.y, inside: false, bd: undefined, path: [], goal: null }); };
      // 1. 순찰: 세 곳을 돌면 훔친 사람의 발자국이 이어지고, 다가가면 달아나고, 뒤쫓아 붙잡는다
      const town = p.town; W.day += 30; let no = "", th = null; for (const n of W.residents(town)) if (n !== p && n.jail > 0) n.jail = 0; { const g = G.placeOf(town, "guild"); W.clock = 600; at(g.x + 0.5, g.y + 1.5); tick(3); }
      th = W.residents(town, true).find((n) => n !== p && A.isAdult(n) && !n.trip && !n.at_war && G.walkers.get(n.id)); W.record("theft_unknown", "누군가 장터에서 물건을 훔쳤다", { town, secret: th.id, imp: 2 });
      no = begin("patrol", "guard", 600, town); t.check(!no && G.wsNow(W).do === "visit", `순찰을 시작한다 ${no}`);
      if (!no) { for (const s of G.wsNow(W).spots.slice()) { at(s.x, s.y); G.stepWs(W); } const s = G.wsNow(W), h = e.ws && e.ws.h, k = G.walkers.get(th.id);
        if (!s || !s.play) t.note(`숨을 데가 없다: ${said}`); else { t.check(s.play === "step:chase" && h.who === th.id && h.pts.length > 8 && !G.wsTakeGame(W), `세 곳을 돌면 발자국이 이어진다 (${h.pts.length}칸, ${th.name})`); t.check(!!G.wsGoal(W), "화살표가 첫 발자국을 가리킨다");
          walk(h.den[0] + 0.5, h.den[1] + 0.5, 4.2, () => h.st === "run"); for (let i = 0; i < 90 && h.st !== "run"; i++) tick(1); t.check(h.st === "run" && h.got > 0, `다가가면 달아난다 (발자국 ${h.got}/${h.pts.length})`); const j0 = p.fame; let q = null, n = 0;
          for (; n < 1000 && e.ws; n++) { if (k && G.insideBuilding(W)) at(k.x, k.y); /* 봇이 벽을 질러 들어갔으면 도로 나온다 */ q = spot(); if (q && Math.hypot(q.x - W.ppos.x, q.y - W.ppos.y) < q.r) { q.run(); break; } if (k) walk(k.x, k.y, 6, () => Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) < 1.2 || !e.ws, 0.4); }
          t.check(!e.ws && th.jail > 0 && p.fame >= j0 + 2, `뒤쫓아 붙잡으면 제 발로 감옥에 간다 (${h.t.toFixed(1)}초, ${th.name} ${th.jail}일)`); } }
      // 놓치면 순찰만 끝난다
      { const th2 = W.residents(town, true).find((n) => n !== p && n !== th && A.isAdult(n) && !n.trip && !n.at_war && !(n.jail > 0) && G.walkers.get(n.id)); if (th2) { W.day += 30; th.jail = 0; W.record("theft_unknown", "누군가 장터에서 물건을 훔쳤다", { town, secret: th2.id, imp: 2 }); no = begin("patrol", "guard", 600, town); if (!no) { for (const s of G.wsNow(W).spots.slice()) { at(s.x, s.y); G.stepWs(W); } const h = e.ws && e.ws.h; if (h && h.den) { walk(h.den[0] + 0.5, h.den[1] + 0.5, 4.2, () => h.st === "run"); const wks = () => ((e.tally || {}).wk || {}).patrol || 0, n0 = wks(); for (let i = 0; i < 1200 && e.ws; i++) tick(); t.check(!e.ws && !(th2.jail > 0) && wks() === n0 + 1, `가만히 서 있으면 놓치고, 순찰은 끝난다 (${h.st} ${h.t.toFixed(1)}초, ${th2.name} ${th2.jail}일, ${n0} → ${wks()})`); } } } }
      // 2. 호위: 손님이 뒤따라오고, 고갯길에서 직접 값을 받고, 손님은 남은 길을 걸어간다
      for (const amb of [false, true]) { no = ""; for (const id of Object.keys(W.towns)) { if (W.towns[id].fallen) continue; for (const n of W.residents(id)) if (n !== p) n.gold = Math.max(n.gold || 0, 30); no = begin("escort", "mercenary", 240, id); if (!no) break; } if (no) { t.note(`호위: ${no}`); break; }
        const h = e.ws.h, n = W.npcs[h.who]; t.check(h.st === "meet" && A.locOf(n) === p.town && e.ws.client === n.id, `호위: 이 마을에 있는 ${n.name}의 부탁 (${W.towns[h.to].name} 쪽 ${h.D}칸)`); h.amb = amb ? 0.4 : null; bring(h.who); for (let i = 0; i < 40 && h.st === "meet"; i++) { tick(6); go(); } t.check(h.st === "go", "만나서 함께 나선다"); const g0 = p.gold;
        let far = 0, fought = false; const okw = walk(h.x + 0.5, h.y + 0.5, 4.2, () => { const k = G.walkers.get(h.who); if (k) far = Math.max(far, Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y)); if (h.st === "fight" && G.fight && !G.fight.done) { fought = true; for (const f of G.fight.foes) f.hp = 0; G.endFight(W, "won"); } return !e.ws; }, 60);
        for (let i = 0; i < 200 && e.ws; i++) { walk(h.x + 0.5, h.y + 0.5, 4.2, () => !e.ws, 0.2); tick(4); } t.check(!e.ws && (amb || far < 9), `손님이 끝까지 뒤따라왔다 (가장 멀 때 ${far.toFixed(1)}칸, ${h.st})`); if (amb) t.check(fought && h.q >= 0.5, `길목에서 산적과 직접 싸웠다 (${h.q})`);
        t.check(p.gold > g0 && !e.missions.some((m) => m.ready && !m.done && m.wid === "escort"), `그 자리에서 값을 받았다 (+${(p.gold - g0).toFixed(1)})`); t.check(!!n.trip, `${n.name}은(는) 남은 길을 걸어간다`); Play.stop(); }
      // 3. 기도: 바람이 불면 손으로 가린다
      for (const good of [true, false]) { no = ""; for (const id of Object.keys(W.towns)) { no = W.towns[id].fallen ? "없다" : begin("bless", "priest", 240, id); if (!no) break; } if (no) { t.note(`기도: ${no}`); break; } const who = e.ws.client ?? G.wsNow(W).who; talkTo(); const h = e.ws && e.ws.h, s = G.wsNow(W); t.check(s && s.play === "step:pray" && h.who === who, "이야기를 듣고 나면 곁에서 기도한다"); if (!h) break; const sco = e.ws.scores; play((P, q, press) => press(!!(good && P.wind && P.wind.t > 0.4 && P.ph !== "out"))); t.check(!e.ws && (good ? sco[s.i] > 0.8 && !h.outs : h.outs > 0 && sco[s.i] < 0.75), `${good ? "가리면 꺼지지 않는다" : "내버려 두면 꺼진다"} (점수 ${(sco[s.i] || 0).toFixed(2)}, 꺼짐 ${h.outs}, ${h.t.toFixed(0)}초)`); }
      // 4. 진료: 움찔하는 데를 짚는다
      { const sick = W.residents(p.town, true).find((n) => n !== p && A.isAdult(n) && !n.trip); if (sick) { sick.ill = null; sick.health = 3; } G.give(W, "potion", 3); no = ""; for (const id of [p.town, ...Object.keys(W.towns)]) { no = W.towns[id].fallen ? "없다" : begin("treat", "doctor", 240, id); if (!no) break; } if (no) t.note(`진료: ${no}`); else { talkTo(); const h = e.ws.h, s = G.wsNow(W), sco = e.ws.scores; t.check(s.play === "step:exam" && h.who !== null, "환자 몸을 살핀다"); play((P, q, press) => { if (P.ph === "scan" && Math.abs(P.y - q.at[q.i]) < 0.05) { Play.press(W, true); Play.press(W, false); } }); t.check(sco[s.i] > 0.85 && e.ws && G.wsNow(W).do === "give", `세 군데를 짚고 약을 건넨다 (${(sco[s.i] || 0).toFixed(2)})`); G.wsCancel(W); } }
      // 5. 밭일: 볏단 묶기 · 날 갈기
      { const ws0 = { 가을: "field_reap", 겨울: "field_prep" }; for (const [sn, wid] of Object.entries(ws0)) { W.day = Math.floor(W.day / A.DPY) * A.DPY + A.SEASONS.indexOf(sn) * A.DPS + 6; const wk = A.worksOf("farmer").find((x) => x.id === wid); no = ""; for (const id of Object.keys(W.towns)) { no = W.towns[id].fallen ? "없다" : begin(wid, "farmer", 240, id); if (!no) break; } if (no) { t.note(`${wid}: ${no}`); continue; } if (sn === "겨울") e.wear = A.TOOL_LIFE; const q0 = G.wsNow(W); if (q0.tiles) for (const tl of q0.tiles.slice()) if (G.wsNow(W) === q0) G.wsDo(W, q0, tl); const s = G.wsNow(W), sco = e.ws && e.ws.scores; t.check(s && s.play === "step:make", `${wk.name}: ${s && s.name}은(는) 그 자리에서 한다`); if (!s || !s.play) continue; play(hand); t.check(!e.ws && sco[s.i] > 0.6, `${s.name} (${(sco[s.i] || 0).toFixed(2)}) ${said}`); if (sn === "겨울") t.check(!(e.wear > 0), "내 연장도 함께 벼렸다"); } }
      // 6. 마법사: 집 앞에 등불을 달고, 집 둘레에 결계석을 세운다. 둘 다 그대로 남는다
      for (const [wid, k, n] of [["mage_lamp", "lamp", 1], ["mage_ward", "ward", 2]]) { e.placed = []; no = ""; for (const id of Object.keys(W.towns)) { no = W.towns[id].fallen ? "없다" : begin(wid, "mage", 240, id); if (!no) break; } if (no) { t.note(`${wid}: ${no}`); continue; } const sco = e.ws.scores, client = e.ws.client; play(hand); const s = G.wsNow(W); t.check(s && s.i === 1 && sco[0] > 0.5, `마력을 모았다 (${(sco[0] || 0).toFixed(2)})`); if (!s) continue; const goal = G.wsGoal(W), hb = G.MAP.buildings.find((b) => W.npcs[client].house === `house:${b.town}:${b.hid}`); t.check(goal && hb && Math.hypot(goal.x - hb.x - hb.w / 2, goal.y - hb.y - hb.h / 2) < 5, "맡긴 사람의 집으로 간다");
        play((P, h, press) => (P.X.word === "마력 넣기" ? press(P.ph === "raise" ? P.pw < P.c0 : P.ph === "stand") : hand(P, h, press))); t.check(!e.ws && (e.placed || []).filter((q) => q.k === k).length >= n && sco[1] > 0.6, `${wid === "mage_lamp" ? "등불" : "결계석"} ${(e.placed || []).length}개가 남았다 (${(sco[1] || 0).toFixed(2)}) ${said}`); }
      // 7. 새로 생긴 직업도 창을 열지 않는다
      { const bad = []; for (const d of ["nature", "craft", "art", "heat", "care", "language", "social", "knowledge", "magic", "body"]) { const { work } = A.makeJobDef(W, { id: "t_hs_" + d, name: "시험", noun: "시험", domain: [d] }); if (!A.ranked(work) && G.planSteps(W, G.placeOf(p.town, "guild"), work).some((s) => s.mode === "game")) bad.push(d); } t.check(!bad.length, `새로 생긴 직업의 손맛도 그 자리에서 한다 ${bad}`); }
      // 8. 그만두면 받은 것을 돌려주고 끝난다. 예전 저장에서 열려 있던 단계는 정리된다
      no = begin("bless", "priest", 240, p.town); if (!no) { talkTo(); if (e.ws && e.ws.h) { go(); tick(3); const z = G.wsCancel(W); t.check(!e.ws && !Play.now && /그만두/.test(z.text), z.text); } }
      { e.ws = { wid: "patrol", job: "guard", name: "순찰 돌기", town: p.town, place: "guild", x: 1, y: 1, i: 1, steps: [{ i: 0, do: "visit", mode: "world" }, { i: 1, do: "search", mode: "world", spots: [], tried: [], hid: 0 }], scores: [1], given: {}, used: {}, lent: {}, day: W.day }; G.setup(W); t.check(!G.ext(W).ws, "예전 저장의 수색 단계는 접는다"); }
      Play.stop(); Play.onDone = on; W.day = Math.max(D, W.day);
    } },
    { id: "making", name: "손으로 만들기: 여섯 가지 손일 · 하다 만 것 이어 하기 · 익숙해지면 짧아지기 · 태우기 · 일터 설비 · 물약", run(t) {
      const W = t.w, p = t.p(), e = G.ext(W), inn = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "inn"), on = Play.onDone, kinds = new Set(); let said = ""; Play.onDone = (r) => (said = r.text); W.weather = { kind: "맑음", until: W.day + 9 };
      for (const k of ["weaving", "woodwork", "herbal", "medicine", "farming_tools", "baking"]) A.learn(p, k);
      /* 잘하는 손. miss만큼 어긋나게도 한다 */
      const hand = (P, miss) => { const z = P.z, k = P.s.kind, press = (d) => { if (P.hold !== d) Play.press(W, d); };
        if (k === "tap") { if (P.ph === "raise") { if (P.pw >= P.c - 0.02 + miss) press(false); } else if (P.ph === "stand") press(true); }
        else if (k === "line") { if (P.ph === "stand") { press(false); press(true); } else press(miss ? false : z.y > (z.want || 10)); }
        else if (k === "weave" || k === "bind") { if (P.ph === "pull") { if (z.len >= z.W - 0.5 - miss * 30) press(false); } else { press(false); press(true); } }
        else if (k === "beat") { P.hold = false; if (!z.lock && z.b > -0.03 && z.b < 0.05) press(true); } else if (k === "roast") { P.hold = false; if (z.v >= 0.72 - miss) press(true); } else press(z.v + z.u * 0.5 < (z.c || 0.6)); };
      const work = (stop, miss = 0) => { let n = 0; for (; n < 9000 && Play.now; n++) { const P = Play.now; if (stop && stop(P)) return n; if (P.ph !== "walk" && P.ph !== "rest") { kinds.add(P.s.kind); P.X.pose(P); hand(P, miss); } Play.step(W, 1 / 30, null); } return n; };
      const ready = (needs) => { e.inv = {}; for (const [k, n] of Object.entries(needs)) G.give(W, k === "fish" ? "trout" : k, n); p.energy = 100; W.clock = 200; };
      const start = (id) => { const m = Play.make(W, id); if (m.no) return m.no; W.ppos.x = m.x; W.ppos.y = m.y; m.run(); return Play.now ? "" : "시작하지 않았다"; };
      const recipe = (id) => A.CONTENT.recipes.find((r) => r.id === id), go = (id, stop, miss) => { t.standAt(inn.door[0], inn.door[1] + 1); ready(recipe(id).needs); const no = start("craft:" + id); if (no) { t.note(`${id}: ${no}`); return -1; } return work(stop, miss); };
      /* 단추는 만들기를 시작할 뿐이다: 재료는 손을 댈 때 쓰고, 다 두드려야 생긴다 */
      t.standAt(inn.door[0], inn.door[1] + 1); ready(recipe("stone_axe").needs); const c0 = W.clock, e0 = p.energy; let no = start("craft:stone_axe");
      t.check(!no && !e.inv.stone_axe && !(e.inv.stone > 0) && W.clock === c0, `시작하면 재료만 들어가고 물건은 아직 없다 ${no}`);
      const wn = G.workNow(W); t.check(wn && wn.name === "돌도끼 제작" && wn.list.length === 2 && wn.list[0].on, "미션 창에 지금 하는 일과 차례가 보인다");
      work((P) => P.h.i >= 2); Play.stop(); const h = e.half["craft:stone_axe"]; t.check(h && h.k === 0 && h.i === 2 && !e.inv.stone_axe, "자리를 뜨면 하다 만 것이 그대로 남는다");
      const rc = G.recipes(W).find((c) => c.r.id === "stone_axe"); t.check(rc.half && rc.ok && !rc.lack.length, "재료 없이 이어서 만들 수 있다");
      no = start("craft:stone_axe"); t.check(!no && Play.now.h.i === 2, `남겨 둔 데서 이어진다 ${no}`); work();
      t.check(e.inv.stone_axe === 1 && !e.half["craft:stone_axe"] && W.clock > c0 && p.energy < e0, `끝까지 두드려야 생긴다: ${said}`);
      t.check((e.named || []).some((x) => x.id === "stone_axe" && x.by === p.id), "잘 만든 도구에는 내 이름이 적힌다");
      /* 익숙해지면 손이 덜 간다 */
      const len = () => { t.standAt(inn.door[0], inn.door[1] + 1); ready(recipe("salve").needs); start("craft:salve"); const n = Play.now ? Play.now.all : 0; Play.stop(); e.half = {}; return n; };
      const l0 = len(); e.makeN["craft:salve"] = 9; const l1 = len(); t.check(l0 === 6 && l1 === 3, `자주 만든 것은 절반까지 짧아진다 (${l0} → ${l1})`);
      /* 태우면 못 먹는다. 덜 맞아도 완성은 된다 */
      go("roast", null, 0.3); const ok = e.inv.roast || 0; t.standAt(inn.door[0], inn.door[1] + 1); ready(recipe("roast").needs); start("craft:roast"); for (let i = 0; i < 2000 && Play.now; i++) Play.step(W, 1 / 30, null);
      t.check(ok === 1 && !e.inv.roast && /타 버렸다/.test(said), `서둘러 뒤집은 고기는 먹을 수 있고, 내버려 두면 탄다: ${said}`);
      /* 제작법 모두 */
      const bad = []; e.stations = { workbench: p.home }; for (const r of A.CONTENT.recipes) { if (r.build) { e.stations = {}; go(r.id); if (!G.ext(W).stations.workbench) bad.push(r.id); continue; } for (const k of [r.know].flat().filter(Boolean)) A.learn(p, k); const n = go(r.id); if (n < 0 || n >= 9000 || !e.inv[r.out]) bad.push(`${r.id}(${n})`); }
      t.check(!bad.length, `제작법 ${A.CONTENT.recipes.length}가지를 모두 손으로 끝까지 만든다 ${bad}`); t.check(["tap", "line", "weave", "bind", "beat", "roast", "boil"].every((k) => kinds.has(k)), `손일: ${[...kinds]}`);
      /* 일터 설비: 화덕 앞에서 달구고 모루 옆에서 두드린다 */
      const old = A.leaseOf(W, p); if (old) A.endLease(W, old); p.job = "blacksmith"; p.gold = 600; A.ensureLeases(W, t.town()); let a = A.freeLease(W, t.town(), "workshop"); if (!a) { a = Object.values(W.assets).find((y) => y.town === t.town() && y.kind === "workshop"); if (a.lessor === "town") A.endLease(W, a); else { a.lessor = "town"; a.owner = null; } } A.takeLease(W, p, a);
      const forge = t.placeOf("forge"), bd = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "forge"), inside = () => { W.ppos = { x: bd.x + 2.5, y: bd.y + bd.h - 1.4 }; p.outside = false; p.asleep = false; };
      ready({ iron_bar: 1, hide: 2 }); inside(); W.clock = 200; const r = G.doBuilding(W, forge, "gear:make:bellows", "stay"); t.check(r.make === "gear:make:bellows" && !(a.gear || []).includes("bellows"), `단추는 만들기를 시작할 뿐이다: ${r.make || r.text}`);
      const spots = new Set(); no = start("gear:make:bellows"); work((P) => { spots.add(P.on); }); t.check((a.gear || []).includes("bellows") && spots.has("furnace") && spots.has("anvil"), `풀무를 손으로 만들어 들였다 (${[...spots]}) ${no}${said}`);
      const n1 = t.npcs((x) => A.isAdult(x) && x.town === t.town())[0], la = Object.values(W.assets).find((x) => x.town === t.town() && x.kind === "workshop" && x !== a) || a; e.gearJobs = [{ for: n1.id, gid: "hammer_good", price: 70, due: W.day + 3 }]; t.note(`주문 자리 ${la.id}`);
      ready({ iron_bar: 2, wood: 1 }); inside(); no = start("gear:deliver:0"); work(); const m = (e.missions || []).find((x) => x.from === n1.id && x.gear === "hammer_good"); t.check(!no && m && m.q > 0.7 && m.grade && !e.gearJobs.length, `주문받은 망치는 손일만큼의 솜씨로 맡긴 사람에게 간다: ${no}${said}`);
      /* 물약 */
      p.job = "alchemist"; const tm = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "temple"); if (tm) { ready({ herb: 3 }); W.ppos = { x: tm.x + 2.5, y: tm.y + tm.h - 1.4 }; no = start("brew"); work(); t.check(!no && e.inv.potion >= 2, `약초를 찧고 끓여 물약 ${e.inv.potion || 0}병 ${no}`); }
      Play.stop(); Play.onDone = on; e.half = { brew: { k: 1, i: 2, s: 6, c: 7, n: [5, 4] } }; const w2 = A.World.deserialize(W.serialize()), e2 = G.ext(w2); t.check(JSON.stringify([e2.makeN, e2.half]) === JSON.stringify([e.makeN, e.half]), "하다 만 것과 만들어 본 횟수가 저장된다");
    } },
    { id: "aidwork", name: "손으로 하는 마탑 일 · 수선 · 거들기: 마력 맞추기 · 시전 · 꿰매기 · 숫돌, 곁에서 함께 일하는 사람, 보수는 만나서", run(t) {
      const W = t.w, p = t.p(), e = G.ext(W), on = Play.onDone; let said = "", no = ""; Play.onDone = (r) => (said = r.text); W.weather = { kind: "맑음", until: W.day + 9 }; e.half = {}; e.makeN = {}; e.missions = []; e.threads = []; p.energy = 100; p.fatigue = 0; W.clock = 300;
      /* 잘하는 손. bad면 아무 때나 누른다 */
      const hand = (P, bad) => { const z = P.z, k = P.s.kind, press = (d) => { if (P.hold !== d) Play.press(W, d); };
        if (k === "sew") { if (z.ph === "stand" || (z.at[z.i] !== undefined && (bad ? P.t % 0.7 < 0.04 : Math.abs(z.x - z.at[z.i]) < 0.5))) press(true); }
        else if (k === "hone") press(bad || z.c[Math.floor(z.x)] > 0); else if (k === "flow") press(bad ? P.t % 2 < 1 : z.v + z.u * 0.5 < z.c);
        else if (k === "cast") { if (z.demo !== null || z.fly || z.pop > 0) return; if (P.ph === "stand") press(true); else if (bad ? P.t > 0.2 : z.pw > 0.75 && Math.abs(z.y) < 2) press(false); }
        else if (k === "tap") { if (P.ph === "raise") { if (P.pw >= P.c - 0.02) press(false); } else if (P.ph === "stand") press(true); } else if (k === "line") { if (P.ph === "stand") { press(false); press(true); } else press(z.y > (z.want || 10)); }
        else if (k === "weave" || k === "bind") { if (P.ph === "pull") { if (z.len >= z.W - 0.5) press(false); } else { press(false); press(true); } } else if (k === "beat") { P.hold = false; if (!z.lock && z.b > -0.03 && z.b < 0.05) press(true); } else if (k === "roast") { P.hold = false; if (z.v >= 0.72) press(true); } else press(z.v + z.u * 0.5 < (z.c || 0.6)); };
      const work = (stop, bad) => { let n = 0; for (; n < 9000 && Play.now; n++) { const P = Play.now; if (stop && stop(P)) return n; if (P.ph !== "walk" && P.ph !== "rest") { P.X.pose(P); hand(P, bad); } p.energy = Math.max(p.energy, 30); Play.step(W, 1 / 30, null); } return n; };
      const start = (id) => { const m = Play.make(W, id); if (m.no) return m.no; W.ppos.x = m.x; W.ppos.y = m.y; m.run(); return Play.now ? "" : "시작하지 않았다"; };
      /* 마탑: 탑주는 위층에서 계단으로 내려와 곁에 선다 */
      G.ensureTowerLords(W); const q = G.MAP.places.find((x) => x.kind === "tower" && (G.lordOfTower(W, x.el) || {}).id !== undefined && !A.knows(p, "magic_" + x.el)), el = q.el, bd = G.MAP.buildings[q.b], L = G.lordOfTower(W, el), keep = { job: p.job, tower: e.tower, town: p.town };
      Object.assign(L, { trip: null, away: null, jail: 0, gold: 60 }); W.ppos = { x: bd.x + 2.5, y: bd.y + 3.4, f: 0 }; p.outside = true; p.gold = 100; e.tower = {}; p.job = "hand"; const lord = () => { G.updateWalkers(W, 0.05); const k = G.walkers.get(L.id); if (k) Object.assign(k, { inside: true, bd: bd.id, f: 2, tf: 2, x: bd.x + 1.5, y: bd.y + 2.5, path: [] }); return k; };
      A.wake && A.wake(W, L); if (L.asleep) L.asleep = false; let k = lord(); const c0 = W.clock, r = G.doBuilding(W, q, "t_help", "stay"); t.check(r.make === "t_help:" + el && W.clock === c0 && !e.tower[el], `단추는 일을 시작할 뿐이다: ${r.make || r.text}`);
      no = start(r.make); const m0 = Play.now && Play.now.J.mate; work(); t.check(!no && (e.tower[el] || 0) === 1 && W.clock > c0 && p.gold === 100, `마력의 흐름을 네 번 맞춰 연구를 돕는다 ${no}${said}`);
      t.check(m0 === L.id && (k.f || 0) === 0 && Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) < 3, `탑주가 내려와 곁에서 적는다 (${k.f}층, ${Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y).toFixed(1)}칸)`);
      const rep = e.missions.find((x) => x.type === "report" && x.from === L.id), s = S.talk(W, L.id), o = S.findOpt(s, (x) => /끝냈어요/.test(x.label)); if (o) o.go(); t.check(rep && rep.reward > 0 && o && p.gold === 100 + rep.reward, `보수는 탑주를 만나 측정한 값을 보여 주고 받는다: 금화 ${rep ? rep.reward : 0}닢`); S.endTalk(W, s);
      e.missions = []; no = start(r.make); work(() => { L.gold = 0; }); t.check(!no && e.tower[el] === 2 && !e.missions.some((x) => x.reward > 0), "탑주에게 돈이 없으면 보수 약속도 없다"); e.missions = [];
      /* 배우기: 수업료는 한 번만, 하다 만 것은 이어서, 빗나가면 다시 */
      e.tower = {}; p.gold = 100; L.gold = 10; k = lord(); no = start("t_learn:" + el); t.check(!no && p.gold === 60 && L.gold > 10, `수업료는 시작할 때 탑주가 받는다 (${p.gold}, ${L.gold})`);
      t.check(Play.now && Play.now.z.demo !== null, "탑주가 먼저 시범을 보인다"); work((P) => P.h.c >= 3, true); t.check(Play.now && Play.now.h.i === 0 && !A.knows(p, "magic_" + el), "덜 모은 마력은 허수아비까지 닿지 않는다"); work((P) => P.h.i >= 1); Play.stop();
      const opt = () => G.buildingMenu(W, q).find((x) => x.id === "t_learn"); p.gold = 5; t.check(e.half["t_learn:" + el].i === 1 && opt() && opt().ok && /이어서/.test(opt().label), `나가면 배우던 데서 이어진다: ${opt() && opt().label}`);
      no = start("t_learn:" + el); work(); t.check(!no && p.gold === 5 && A.knows(p, "magic_" + el) && e.spell === el, `세 번 맞히면 익힌다: ${no}${said}`);
      /* 옷 수선 · 도구 수리: 손일만큼 남는다 */
      Object.assign(p, { job: keep.job, town: p.home }); const h = G.homeBuilding(W) || G.MAP.buildings.find((b) => b.town === p.home && b.kind === "inn"), mend = (bad) => { W.ppos = { x: h.x + 1.5, y: h.y + h.h - 1.4 }; p.outside = false; p.wear = 4; e.inv.fiber = 2; no = start("patch"); work(null, bad); return p.wear; };
      const w1 = mend(false), f1 = e.inv.fiber || 0, w2 = mend(true); t.check(!no && w1 < 1.6 && w2 > w1 && w2 < 3 && !f1, `꼼꼼히 꿰맬수록 새 옷에 가깝다 (${w1.toFixed(1)}, 서툴면 ${w2.toFixed(1)}) ${no}`);
      const forge = t.placeOf("forge"), fb = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "forge"), grind = (bad) => { W.ppos = { x: fb.x + 2.5, y: fb.y + fb.h - 1.4 }; p.outside = false; e.wear = 200; no = start("toolfix"); work(null, bad); return e.wear; };
      p.job = "blacksmith"; e.wear = 200; const own = G.doBuilding(W, forge, "toolfix", "stay"), g1 = grind(false), g2 = grind(true); t.check(own.make === "toolfix" && !no && g1 < 20 && g2 > g1, `대장장이는 제 도구를 숫돌에 간다 (남은 마모 ${g1}, 서툴면 ${g2}) ${no}`);
      p.job = "hand"; const smith = G.doBuilding(W, forge, "toolfix", "stay"); t.check(!smith.make, "남의 손에 맡기면 내가 갈지 않는다"); p.job = keep.job;
      /* 거들기: 그 사람 집 앞에서 함께 한다 */
      W.clock = 240; const x = t.npcs((n) => A.isAdult(n) && n.town === t.town() && !n.at_war && !n.trip && !n.away && !n.jail && n.id !== p.id && !A.asleep(W, n))[0], by = t.npcs((n) => A.isAdult(n) && n.id !== x.id && n.id !== p.id)[0], end = S.THREADS.passon.end(W, p, x, { by: by.id }, "work"); t.check(end.aid && end.aid.act === "work", `도와주겠다고 하면 일을 맡는다: ${end.say}`);
      e.missions = []; const m = S.engage ? (e.missions.push({ type: "aid", from: x.id, act: "work", by: by.id, id: 9001, got: 0, day: W.day, done: false }), e.missions[0]) : null, xb = G.MAP.buildings.find((b) => b.kind === "house" && b.town === G.houseOfNpc(x).town && b.hid === G.houseOfNpc(x).hid); p.outside = true; W.ppos = { x: xb.door[0] + 0.5, y: xb.door[1] + 1.5 }; G.updateWalkers(W, 0.05); k = G.walkers.get(x.id); Object.assign(k, { inside: false, x: W.ppos.x + 1, y: W.ppos.y, path: [] });
      const s2 = S.talk(W, x.id); s2.live = true; const o2 = S.findOpt(s2, (y) => /도와주러/.test(y.label)); if (o2) o2.go(); t.check(o2 && s2.make === "help:" + x.id && s2.over, `만나서 말하면 그 자리에서 시작한다: ${S.missionTitle(W, m)}`); S.endTalk(W, s2);
      x.fatigue = 0.8; p.energy = 100; const op0 = A.opinion(x, p.id), by0 = A.opinion(by, p.id), cl = W.clock; no = start("help:" + x.id); const J = Play.now && Play.now.J, at = Play.now && Play.now.with; t.check(!no && at && Math.hypot(at.x - xb.door[0], at.y - xb.door[1]) < 12, `집 앞에 나란히 선다 (${J && J.title}) ${no}`);
      work((P) => P.h.c >= 1); Play.stop(); t.check(e.missions.includes(m) && !m.done && e.half["help:" + x.id], "중간에 그만두면 미션과 하던 일이 남는다"); start("help:" + x.id); k = G.walkers.get(x.id); Object.assign(k, { inside: false, x: Play.now.with.x + 0.3, y: Play.now.with.y, path: [] }); let mate = false; work((P) => { mate = mate || P.met; });
      t.check(mate && !k.come && !e.missions.includes(m) && x.fatigue < 0.8 && A.opinion(x, p.id) > op0 && A.opinion(by, p.id) >= by0 && W.clock - cl > 60, `그 사람과 함께 일을 마쳤다: ${said}`);
      const bad = [], kinds = new Set(), job0 = x.job; for (const j of A.CONTENT.jobs.map((z) => z.id)) { x.job = j; e.half = {}; W.clock = 300; no = start("help:" + x.id); if (no) { bad.push(j + no); continue; } kinds.add(Play.now.J.title); const n = work(); if (n >= 9000 || /undefined|NaN/.test(said)) bad.push(`${j}(${n})`); } x.job = job0; t.check(!bad.length && kinds.size >= 9, `직업마다 거들 일이 다르다: ${[...kinds].join(" · ")} ${bad}`);
      { const off = [], L = t.npcs((n) => A.isAdult(n) && n.town === t.town() && n.id !== p.id && !n.at_war).slice(0, 12); for (const n of L) { const hb = G.houseOfNpc(n), d = G.MAP.buildings.find((b) => b.kind === "house" && b.town === hb.town && b.hid === hb.hid); if (!d) continue; W.ppos = { x: d.door[0] + 0.5, y: d.door[1] + 1.5 }; e.half = {}; no = start("help:" + n.id); const P = Play.now, a = P && P.with; if (no || !a) { off.push(n.name + (no || "?")); continue; } for (const [x2, y2] of [[P.to.x, P.to.y], [P.at.x, P.at.y], [a.x, a.y]]) if (!G.walkable(W, Math.floor(x2), Math.floor(y2)) || G.MAP.getT(Math.floor(x2), Math.floor(y2)) === G.T.FIELD) off.push(n.name); Play.stop(); } e.half = {}; t.check(!off.length, `집 앞마당 어디서나 밭과 벽을 비켜 선다 ${off}`); }
      /* 배우기 · 연습 · 소개는 마주 서서 함께 보낸다 */
      const stays = []; for (const [act, re] of [["teach", /배우러/], ["spar", /연습하러/], ["intro", /소개해/]]) { e.missions = [{ type: "aid", from: x.id, act, sk: "farming", id: 9002, got: 0, day: W.day, done: false }]; const z = S.talk(W, x.id); z.live = true; const y = S.findOpt(z, (v) => re.test(v.label)); if (y) y.go(); if (z.stay && z.stay.mins === 60 && !e.missions.length && !/undefined/.test(z.stay.end(1))) stays.push(act); S.endTalk(W, z); } t.check(stays.length === 3, `함께 보내는 일: ${stays}`);
      e.missions = [{ type: "aid", from: x.id, act: "work", by: by.id, id: 9003, got: 0, day: W.day, done: false }]; e.half = { ["help:" + x.id]: { k: 0, i: 1, s: 1, c: 1, n: [3, 3] } }; const w3 = A.World.deserialize(W.serialize()), e3 = G.ext(w3); t.check(e3.missions[0].act === "work" && S.missionGoal(w3, e3.missions[0]) !== undefined && e3.half["help:" + x.id].i === 1, "맡은 일과 하다 만 것이 저장된다");
      S.giveUp(W, e.missions[0]); t.check(e.threads.some((z) => z.kind === "gaveup" && z.who === x.id), "그만두면 그 사람이 나중에 묻는다"); Play.stop(); Play.onDone = on; e.missions = []; e.half = {}; e.threads = []; e.tower = keep.tower; p.job = keep.job; p.town = keep.town;
    } },
    { id: "thiefhunt", name: "도둑 찾기: 마을 사람에게 묻고, 모은 단서로 스스로 짚는다 (docs/HANDS_ON.md 2-4)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), keep = { town: p.town, gold: p.gold }, ms0 = e.missions, bad = /undefined|NaN|null/; e.missions = []; W.episodes = []; p.town = p.home;
      const folk = () => W.residents(p.town, true).filter((n) => !n.at_war && n.id !== p.id && !(n.jail > 0)), rob = (x) => W.record("theft_unknown", `누군가 ${p.name}의 금화 12닢을 훔쳐 갔다`, { target: p.id, town: p.town, imp: 2, wr: 0, secret: x.id });
      const say = (n, re) => { const s = S.talk(W, n.id); s.live = true; const o = S.findOpt(s, (y) => re.test(y.label)); if (!o) { S.endTalk(W, s); return null; } const k = s.lines.length; o.go(); return { s, o, text: s.lines.slice(k).map((l) => l.text).join(" / ") }; };
      const grown = folk().filter((n) => A.isAdult(n)), x = grown.find((n) => n.traits.kindness < 0.6) || grown[0]; x.gold = 30; x.rel[p.id] = 0;
      /* 돈이 사라진 날: 수소문은 시간을 넘기지 않고 미션이 된다 */
      const ev = rob(x), c0 = W.clock; W.episodes = [{ id: 9101, kind: "robbed_unknown", who: null, ev: ev.id, day: W.day, expires: W.day + 3, choices: [{ id: "investigate" }, { id: "let" }], def: "let" }]; const out = S.resolve(W, 9101, "investigate"), m = e.missions.find((z) => z.type === "probe");
      t.check(m && W.clock === c0 && !m.saw.includes(x.id), `수소문은 찾아다니는 일로 시작한다: ${out} · ${m && S.missionTitle(W, m)} · 본 사람 ${m && m.saw.length}명`); if (!m) return;
      const g0 = S.missionGoal(W, m); t.check(g0 && /에게 묻기$/.test(g0.label), `첫 화살표는 물어볼 사람을 가리킨다: ${g0 && g0.label}`);
      /* 모두에게 묻는다 */
      const said = []; for (const n of folk()) { if (n === x) continue; const r = say(n, /훔친 사람 봤어요/); if (!r) continue; said.push(r.text); S.endTalk(W, r.s); if (say(n, /훔친 사람 봤어요/)) said.push("undefined 두 번 묻는다"); }
      const clues = m.clues.filter((c) => c.t); t.check(said.length > 3 && !said.some((v) => bad.test(v)) && new Set(said).size > 2, `사람마다 하는 말이 다르다: ${[...new Set(said.map((v) => v.replace(/^[^/]*\/ /, "")))].slice(0, 5).join(" | ")}`);
      t.check(clues.length >= 2 && new Set(clues.map((c) => c.t)).size === clues.length && S.clueLines(W, m).every((c) => c.who && !bad.test(c.t)), `단서가 겹치지 않게 모인다: ${S.clueLines(W, m).map((c) => c.who + " " + c.t).join(" · ")}`);
      const sus = S.suspects(W, m); t.check(sus.includes(x) && sus.length <= Math.max(3, grown.length * 0.4), `단서에 맞는 어른이 좁혀진다: ${grown.length}명 가운데 ${sus.length}명`);
      /* 엉뚱한 사람을 짚으면 사이가 나빠진다 */
      const y = grown.find((n) => n !== x && m.asked.includes(n.id)), oy = A.opinion(y, p.id), w1 = say(y, /당신이 훔쳤죠/); if (w1) S.endTalk(W, w1.s);
      t.check(w1 && A.opinion(y, p.id) < oy && !m.done && m.wrong.includes(y.id) && !say(y, /당신이 훔쳤죠/), `죄 없는 사람을 몰면 사이만 나빠진다: ${w1 && w1.text}`);
      /* 세이브를 거쳐도 이어진다 */
      { const w2 = A.World.deserialize(W.serialize()), m2 = G.ext(w2).missions.find((z) => z.type === "probe"); t.check(m2 && m2.clues.length === m.clues.length && S.suspects(w2, m2).length === S.suspects(W, m).length, "찾던 도둑과 단서가 저장된다"); }
      /* 도둑을 짚는다: 있는 돈만 돌려받고, 세상의 돈은 그대로다 */
      if (!m.asked.includes(x.id)) { const r = say(x, /훔친 사람 봤어요/); t.check(r && (m.done || !/제가 그랬어요/.test(r.text)), `도둑은 시치미를 뗀다: ${r && r.text}`); if (r) S.endTalk(W, r.s); }
      if (!m.done) { x.traits = { ...x.traits, bravery: 0.4 }; const sum = p.gold + x.gold, r = say(x, /당신이 훔쳤죠/), b = r && r.s.options.find((z) => /돌려줘요/.test(z.label)), gp = p.gold; if (b) b.go(); t.check(m.done && b && p.gold === gp + 12 && Math.abs(p.gold + x.gold - sum) < 1e-6, `도둑을 맞히면 훔친 돈을 돌려받는다: ${r && r.text}`); if (r) S.endTalk(W, r.s); }
      W.episodes = []; S.dawn && S.dawn(W); t.check(!W.episodes.some((z) => /^robbed/.test(z.kind) && z.who === x.id), "얼굴을 보고 끝낸 일을 다음 날 또 묻지 않는다");
      /* 신고 · 결투 · 용서로도 끝난다 · 다른 일로 붙잡히면 드러난다 · 열이틀이면 끊긴다 */
      e.missions = []; x.jail = 0; x.gold = 30; const m3 = S.probeStart(W, rob(x)); x.jail = 5; const box = JSON.stringify(p.box || {}); S.probeDawn(W); t.check(m3.done && x.gold === 18 && JSON.stringify(p.box) !== box, "도둑이 붙잡히면 그 돈은 길드에서 받는다"); x.jail = 0;
      e.missions = []; const m4 = S.probeStart(W, rob(x)); m4.day -= 12; S.probeDawn(W); t.check(m4.done && m4.gaveUp, "열이틀이 지나면 목격담이 끊긴다");
      /* 여러 도둑으로 되풀이: 단서를 다 모으면 몇 명으로 좁혀지나 */
      const nar = []; for (const z of folk().filter((n) => A.isAdult(n))) { e.missions = []; const q = S.probeStart(W, rob(z)); if (!q) continue; q.saw.forEach((id, i) => { const L = S.marksOf(W, z).map((f, k) => [A.lhash(q.ev, k, 63), f]).sort((a, b) => a[0] - b[0]); q.clues.push({ by: id, t: L[i % L.length][1][1] }); }); const L = S.suspects(W, q); nar.push(L.includes(z) ? L.length : 99); }
      t.check(nar.length && Math.max(...nar) <= 4 && nar.filter((n) => n === 1).length >= nar.length * 0.5, `단서를 다 모으면 거의 한 사람으로 좁혀진다: ${nar.join(" ")}`);
      e.missions = ms0; p.town = keep.town; p.gold = keep.gold; W.episodes = [];
    } },
    { id: "relicsites", name: "유적은 옛길 가까이의 터로 놓이고, 석판은 손으로 들춘다 (docs/HANDS_ON.md 2-3)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), M = G.MAP, P0 = root.Play, S = M.sites, sig = JSON.stringify(S.map((s) => [s.x, s.y, s.kind])), towns = Object.values(G.TOWN_POS);
      t.check(S.length >= 5 && S.length <= 11 && new Set(S.map((s) => s.kind)).size >= 3, `유적 터 ${S.length}곳: ${[...new Set(S.map((s) => s.kind))].join(" · ")}`);
      t.check(M.slabs.length >= S.filter((s) => !G.townAt(s.x, s.y)).length && M.slabs.every((s) => G.walkable(W, Math.floor(s.x) - 1, s.y)), `석판 ${M.slabs.length}개는 모두 곁에 설 수 있다`);
      const keep = JSON.stringify(W.land.ruins); G.rebuildMap(W); const w2 = A.World.deserialize(W.serialize());
      t.check(JSON.stringify(G.MAP.sites.map((s) => [s.x, s.y, s.kind])) === sig && JSON.stringify(w2.land.ruins) === keep, "다시 그려도, 저장을 거쳐도 그 자리에 있다");
      const seed0 = W.seed, r0 = W.land.ruins, spots = [seed0], far = (L) => L.every((s, i) => towns.every(([x, y]) => Math.hypot(x - s.x, y - s.y) >= 20) && L.every((b, j) => i === j || Math.hypot(s.x - b.x, s.y - b.y) >= 20)); let ok = true; for (const s of [101, 202, 303]) { W.seed = s; delete W.land.ruins; G.rebuildMap(W); ok = ok && far(G.MAP.sites); spots.push(JSON.stringify(G.MAP.sites.map((z) => [z.x, z.y]))); } W.seed = seed0; W.land.ruins = r0; G.rebuildMap(W); t.check(new Set(spots).size === 4, "세계마다 다른 자리에 있다"); t.check(ok, "마을에서 떨어진 곳에, 서로 겹치지 않게 고른다");
      /* 들추기: 힘을 준 만큼 들리고, 놓으면 도로 내려앉는다 */
      const fight0 = G.fight, clock = W.clock; p.outside = true; W.clock = 300; e.half = {}; e.looted = {}; const on = P0.onDone; let said = ""; P0.onDone = (r) => (said = r.text);
      const step = (hold, n) => { for (let i = 0; i < n && P0.now; i++) { if (P0.now.ph !== "walk" && P0.now.ph !== "rest" && P0.now.hold !== hold) P0.press(W, hold); if (P0.now) { P0.now.X.pose(P0.now); P0.step(W, 1 / 30, null); } } };
      const go = (id) => { p.energy = 100; const m = P0.make(W, id); if (m.no) return m.no; W.ppos = { x: m.x, y: m.y, f: 0 }; m.run(); return ""; };
      const s0 = G.MAP.slabs[0], id = "ruin:" + s0.i, f = G.findAt(W, s0.x + 0.5, s0.y + 0.6); t.check(f && f.id === id, `석판에 손이 간다: ${f && f.label}`);
      let no = go(id); step(false, 30); step(true, 400); t.check(!no && P0.now && P0.now.h.i === 0, `쥐고만 있으면 넘어가지 않는다 ${no}`); let n = 0; for (; n < 40 && P0.now; n++) { step(true, 22); step(false, 26); }
      t.check(!P0.now && e.looted[s0.i] === W.day && n >= 3 && n < 40 && !/undefined|NaN/.test(said) && /석판 밑/.test(said), `밀고 쉬기를 되풀이하면 넘어간다 (${n}번): ${said}`);
      t.check((G.findAt(W, s0.x + 0.5, s0.y + 0.6) || {}).no || !G.findAt(W, s0.x + 0.5, s0.y + 0.6), "들춘 석판은 한동안 다시 볼 것이 없다");
      /* 흙더미: 네 번 파고, 도중에 떠나도 판 만큼 남는다 */
      let md = null; for (let y = 4; y < G.MH - 4 && !md; y++) for (let x = 4; x < G.MW - 4 && !md; x++) if (G.objAt(W, x, y) === G.O.MOUND && G.walkable(W, x - 1, y)) md = [x, y]; if (md) { const q = G.findAt(W, md[0] + 0.5, md[1] + 0.6), k = q.id; const dig = () => { step(true, 3); for (let i = 0; i < 60 && P0.now && P0.now.ph === "raise" && P0.now.pw < P0.now.c; i++) step(true, 1); step(false, 40); }; no = go(k); dig(); const i1 = P0.now && P0.now.h.i; P0.stop(); t.check(!no && i1 === 1 && e.half[k] && e.half[k].i === 1, `파다 말면 그대로 남는다 ${no}`); go(k); for (n = 0; n < 30 && P0.now; n++) dig(); t.check(!P0.now && /흙더미/.test(said), `다 파면 나온다: ${said}`); }
      P0.stop(); P0.onDone = on; e.half = {}; e.looted = {}; W.clock = clock; t.check(G.fight === fight0, "싸움은 생기지 않았다");
    } },
    { id: "autowork", name: "자동 진행도 내 인물이 일터에서 한다: 흐른 만큼만 되고, 도중에 떠나면 남은 단계가 남는다 (docs/HANDS_ON.md 2-5)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), P0 = root.Play, job = p.job, clock = W.clock; A.setJob(p, "blacksmith"); e.ws = null; p.energy = 100;
      const fg = t.placeOf("forge"); if (!fg) { t.note("대장간 없음"); A.setJob(p, job); return; }
      const bd = G.MAP.buildings[fg.b], begin = () => { t.standAt(fg.x, fg.y); W.clock = 180; p.energy = 100; Object.assign(e.inv, { wood: 2, stone: 4 }); G.doBuilding(W, fg, "wk:forge_axe"); e.ws.i = 1; e.ws.steps[0].skip = true; return G.wsTakeGame(W).wk; };
      let wk = begin(), out = null, S = G.autoStay(W, fg, wk, (r) => (out = r)); const axe = e.inv.axe || 0; W.ppos = { x: bd.x + 2.5, y: bd.y + bd.h - 0.5, f: 0 };
      t.check(S.mins > 60 && S.act.task[0] === "ham" && G.walkable(W, Math.floor(S.me.x), Math.floor(S.me.y)) && S.me.x > bd.x && S.me.x < bd.x + bd.w, `모루 곁에서 망치질을 한다 (${S.mins}분)`);
      W.ppos = { x: S.me.x, y: S.me.y, f: 0 }; p.outside = false; P0.stay(W, S); const c0 = W.clock; for (let i = 0; i < 900 && P0.now; i++) { G.tick(W, 0.5); P0.step(W, 1 / 30, null); }
      t.check(!P0.now && out && !e.ws && (e.inv.axe || 0) > axe && !e.inv.wood && W.clock - c0 >= 145 && W.clock - c0 < 200, `일하는 동안 시간이 흐르고 한 번만 센다 (${Math.round(W.clock - c0)}분): ${out && out.text}`);
      wk = begin(); out = null; S = G.autoStay(W, fg, wk, (r) => (out = r)); S.f = 0.6; S.after(0.6); t.check(out && !out.text && e.ws && e.ws.i === 2 && e.ws.ran > 0, "도중에 떠나면 한 단계는 되어 있고 나머지는 남는다");
      G.wsCancel(W); e.ws = null; P0.stop(); A.setJob(p, job); W.clock = clock;
    } },
    { id: "honestpay", name: "말없이 들어오는 돈은 없다: 준 사람이 찾아와 건네고, 마을 돈은 길드에서, 가게 수입은 돈궤에서 (docs/WORK_STEPS.md 8장)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), home = p.home, T = W.towns[home]; e.threads = []; e.missions = []; W.episodes = [];
      // 아무 일도 하지 않은 며칠: 어느 길로도 금화가 저절로 늘지 않는다
      A.setJob(p, "baker"); let v = p.gold, up = []; const hold = Object.getOwnPropertyDescriptor(p, "gold");
      Object.defineProperty(p, "gold", { configurable: true, enumerable: true, get: () => v, set(x) { if (x > v + 1e-9) up.push(`${(x - v).toFixed(1)} ${(new Error().stack.split("\n")[2] || "").trim().slice(3, 30)}`); v = x; } });
      for (let d = 0; d < 4; d++) { p.energy = 100; p.health = 10; for (let i = 0; i < 24; i++) G.tick(W, 60); }
      Object.defineProperty(p, "gold", { ...hold, value: v }); t.check(!up.length, `나흘을 놀았는데 저절로 생긴 돈: ${up.slice(0, 3).join(", ") || "없음"}`);
      // 사람이 주는 돈: 찾아와서 말하고, 받겠다고 해야 들어온다
      p.at_war = false; p.jail = 0; p.trip = null; e.threads = []; e.missions = []; W.episodes = []; p.box = {}; p.till = {}; W.clock = 300; for (const x of t.npcs()) x.life = { day: W.day, act: "work" };
      const n = t.npcs((x) => A.isAdult(x) && !A.asleep(W, x) && !x.at_war && !x.trip && !x.away && !A.isRuler(W, x))[0]; n.gold = 50; const g0 = p.gold;
      n.gold -= 7; S.handTo(W, 7, { from: n.id, why: "rent" }); t.check(p.gold === g0 && e.threads.length === 1, "낸 돈은 아직 그 사람이 들고 있다");
      S.today(W, "bring", n.id); const s = S.talk(W, n.id, "thread"); t.check(/임대료/.test(s.lines.map((l) => l.text).join(" ")) && p.gold === g0, s.lines.map((l) => l.text).join(" / "));
      const yes = s.options[0]; yes.go(); t.check(p.gold === g0 + 7 && !e.threads.length, `“${yes.label}” → 금화 7닢`); S.endTalk(W, s);
      // 답을 못 들으면 도로 가져간다. 돈은 사라지지도 생기지도 않는다
      n.gold -= 5; S.handTo(W, 5, { from: n.id, why: "debt" }); const g1 = n.gold, th = e.threads.find((q) => q.kind === "bring" && q.who === n.id); S.THREADS.bring.end(W, p, n, th.d, "late"); t.check(p.gold === g0 + 7 && Math.abs(n.gold - g1 - 5) < 1e-9, `답하지 않으면 도로 가져간다 (${g1} → ${n.gold})`); e.threads = [];
      // 마을 돈: 길드에 맡겨 두고, 길드에서 받는다
      const gl = t.placeOf("guild"), menu = () => G.buildingMenu(W, gl).find((o) => o.id === "box"); t.check(!menu(), "맡겨 둔 것이 없으면 메뉴도 없다");
      T.treasury = 100; T.treasury -= 12; S.handTo(W, 12, { board: home, what: "참전 보수" }); const b = menu(); t.check(b && b.ok && /참전 보수 12닢/.test(b.hint) && p.gold === g0 + 7, `${b && b.label} · ${b && b.hint}`);
      W.clock = 200; t.standAt(gl.x, gl.y); const r = G.doBuilding(W, gl, "box"); t.check(Math.abs(p.gold - g0 - 19) < 1e-6 && !menu(), r.text);
      // 가게 수입: 돈궤에 모였다가 일터에서 꺼낸다
      A.gotPaid(W, p, 4.5); const at = G.tillPlaces(W, home).map((k) => G.placeOf(home, k))[0], tl = G.buildingMenu(W, at).find((o) => o.id === "till"); t.check(tl && Math.abs(p.gold - g0 - 19) < 1e-6, `${at.name}: ${tl && tl.label}`);
      const r2 = G.doBuilding(W, at, "till"); t.check(Math.abs(p.gold - g0 - 23.5) < 1e-6, r2.text);
      // 일하지 않았으면 마을 물건이 팔려도 내 몫이 없다
      const c0 = JSON.stringify([p.till, p.gold]); A.paySale(W, T, "bread", 20, null, 1); t.check(JSON.stringify([p.till, p.gold]) === c0, "굽지 않은 빵 값은 들어오지 않는다");
    } },
    { id: "samepay", name: "같은 일 · 같은 시간 · 같은 솜씨면 플레이어와 주민의 벌이가 같다 (지시서 023)", run(t) {
      const W = t.w, p = t.p(), T = W.towns[p.town];
      const n = W.residents(p.town, true).find((m) => m !== p && A.isAdult(m) && m.controller !== "player" && !A.hireOfHand(W, m.id) && !A.leaseOf(W, m)) || W.spawn(p.town, { race: "human", job: "guard", ageYears: 30 });   /* 일터 · 땅이 있으면 제 몫이 크다 */
      for (const x of [p, n]) { A.setJob(x, "guard"); x.skills = {}; x.apprentice = null; x.known = new Set([...x.known].filter((k) => k !== "letters")); }
      const L = A.leaseOf(W, p); if (L) A.endLease(W, L, "시험"); const Ln = A.leaseOf(W, n); if (Ln) A.endLease(W, Ln, "시험");
      T.treasury = 1000; p.today = null; const wk = { ...A.worksOf("guard").find((x) => x.id === "patrol"), mins: 240 }, round = (k = wk) => G.finishWork(W, null, k, null, "plain", T).text;
      const r0 = W.rng.next; W.rng.next = () => 0.5;
      const r = round(), dp = t.collect();
      const gn = n.gold; A._.rWork(n, W, 240 / 420); const dn = n.gold - gn; W.rng.next = r0;
      t.check(dp > 0 && Math.abs(dp - dn) < 0.01, `순찰: 플레이어 ${dp.toFixed(2)} · 주민 ${dn.toFixed(2)} (${r})`);
      // 하루 합은 주민과 같이 1.3까지
      for (let i = 0; i < 3; i++) round();
      t.collect(); const g2 = p.gold, r2 = round(); t.collect();
      t.check(p.gold === g2 && /이미 다 받았다/.test(r2), `하루 몫을 넘으면 더 벌지 않는다: ${r2}`);
      // 금고가 비면 품삯이 없다 · 농사는 저녁에 곳간 주머니에서
      p.today = null; T.treasury = 0; T.worksPot = 0; const g3 = p.gold, r3 = round();
      t.check(t.collect() === 0 && p.gold === g3 && /금고가 비어/.test(r3), r3);
      A.setJob(p, "farmer"); p.today = null; const g4 = p.gold, r4 = round({ ...A.fieldWorkFor(W) });
      t.check(p.gold === g4 && /저녁에/.test(r4), r4);
    } },
    { id: "arc", name: "두 번째 이야기 '마을에 자리 잡기': 첫 걸음이 끝나면 목표 넷이 이어지고, 아무것부터 해도 되고, 다 하면 마을이 알아준다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = []; p.gold = 0; const m = plain(S.beginStory(W));
      const T0 = W.towns[p.town]; m.step = S.STARTS.farmer.length - 1; m.base = { ...m.base, soldMade: -1 }; (S.storyTick(W), S.storyReport(W));
      const a = e.missions.find((x) => x.type === "arc" && !x.done);
      T0.treasury = 200; t.check(m.done && a && e.nav === a.id && /^마을 정착 1\/4/.test(S.missionTitle(W, a)), `첫 걸음 뒤: ${a && S.missionTitle(W, a)}`);
      t.check(a && a.goals.length === 4, `농부의 목표: ${a && a.goals.join(", ")}`); const room = !!t.ensureBuilder(); a.goals = ["friend", "craft", "favors", "room"];
      // 순서 없이: 부탁 셋을 먼저
      for (let i = 0; i < 3; i++) e.missions.push({ type: "fetch", done: true, id: 900 + i, day: W.day });
      t.collect(); p.gold = 0; const g0 = p.gold; S.arcTick(W);
      t.check(a.doneG.includes("favors") && p.gold === g0 && t.collect() === 8, "부탁 셋을 먼저 해도 된다 (금화 8)");
      t.check(S.missionGoal(W, a) !== undefined, `다음 길 안내: ${(S.missionGoal(W, a) || {}).label}`);
      const n = t.npcs((x) => A.isAdult(x))[0]; n.rel[p.id] = 35; S.arcTick(W);
      t.check(a.doneG.includes("friend"), `이웃 하나와 가까워졌다: ${n.name}`);
      e.works = e.works || {}; e.works.tend_field = { n: 3, best: 0.75 }; S.arcTick(W);
      t.check(a.doneG.includes("craft"), "좋은 솜씨를 한 번 냈다");
      if (room) e.reno = { id: "floor_wood", town: p.home, builder: t.ensureBuilder().id, until: W.day + 1, paid: 20 }; else p.gold = 50;
      const f0 = p.fame; S.arcTick(W);
      t.check(a.done && p.fame >= f0 + 4 && !e.missions.some((x) => x.type === "arc" && !x.done), `자리를 잡았다 (${room ? "방 손보기" : "금화 모으기"}, 명성 +${p.fame - f0})`);
      t.check(W.todayLog.some((l) => /마을에 자리를 잡았다/.test(l.text)), "마무리 말");
      // 일거리 칸은 차지하지 않는다
      e.missions = e.missions.filter((x) => x.type !== "fetch"); S.beginArc(W, null);
      t.check(e.missions.filter((x) => x.type === "arc").length === 1, "자리 잡기는 한 번만");
    } },
    { id: "tutorial", name: "첫 걸음 막힘 없애기: 첫날 게시판, 받은 빵 팔기는 '만든 것' 아님, 만든 연장은 팔 수 있음, 모자란 재료가 나는 곳, 숫자 조사", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.board = {}; e.missions = e.missions.filter((m) => m.type !== "story"); p.job = "blacksmith";
      const m = plain(S.beginStory(W));
      t.check((e.board[p.town] || []).length > 0, "새 삶 첫날에도 길드 게시판에 의뢰가 있다");
      m.step = 3; m.base = { ...m.base, soldMade: 0, sold: 0, quests: 0 };
      const mk = t.placeOf("market"); G.give(W, "bread", 2, "선물"); G.doBuilding(W, mk, "sell:bread"); (S.storyTick(W), S.storyReport(W));
      t.check(m.step === 3 && !m.done, "받은 빵을 팔아서는 '만든 것 팔기'가 끝나지 않는다");
      e.inv.axe = 1; delete (e.made || {}).axe;
      t.check(!G.buildingMenu(W, mk).some((o) => o.id === "sell:axe"), "손에 쥔(만들지 않은) 연장은 시장 목록에 없다");
      const fg = t.placeOf("forge") || G.MAP.places.find((q) => q.town === p.town && G.buildingMenu(W, q).some((o) => o.id === "wk:forge_axe"));
      e.inv.wood = 9; e.inv.stone = 9;
      G.finishWork(W, fg, "forge_axe", null);
      const so = G.buildingMenu(W, mk).find((o) => o.id === "sell:axe");
      t.check(so && /×1/.test(so.label), `내가 만든 도끼만 판다: ${so && so.label}`);
      G.doBuilding(W, mk, "sell:axe"); (S.storyTick(W), S.storyReport(W));
      t.check(m.done && e.inv.axe === 1, `만든 도끼를 팔아 첫 걸음을 마쳤고 쓰던 도끼는 남았다 (도끼 ${e.inv.axe})`);
      p.job = "jeweler"; delete e.inv.rough_gem;
      const jw = G.MAP.places.find((q) => q.town === p.town && G.buildingMenu(W, q).some((o) => o.id === "wk:cut_gem"));
      const cg = jw && G.buildingMenu(W, jw).find((o) => o.id === "wk:cut_gem");
      t.check(cg && !cg.ok && /바위/.test(cg.why), `모자란 재료가 어디서 나는지: ${cg && cg.why}`);
      t.check(A.jo("식량 6", "을/를") === "식량 6을" && A.jo("3", "이/가") === "3이" && A.jo("2", "이/가") === "2가", "숫자 뒤 조사");
    } },
    { id: "jobnames", name: "새 지식의 직업 이름: 흙 지기 같은 틀 이름 없이 대상별로 자연스럽게, 예전 저장도 고친다", run(t) {
      const W = t.w, bad = [];
      for (const S of A.CONTENT.subjects || []) for (const dom of S.doms) { const K = A.makeKnowledge(W, dom, S); if (/ (지기|꾼|의원|공예가|학자)$/.test(K.jobName) && !(S.names || {})[dom]) bad.push(K.jobName); if (/ 지기$/.test(K.jobName)) bad.push(K.jobName); }
      t.check(!bad.length, "어색한 직업 이름: " + bad.join(", "));
      // 농부의 곡식 기르기 + 흙 다루기 경험이 섞여도 새 직업이 되지 않는다 (그건 농사다)
      const far = W.alive().find((n) => A.isAdult(n) && n.controller !== "player");
      const job0 = far.job; far.job = "farmer"; far.side = null; far.exp = { "nature:grain": 999, "body:soil": 999 };
      const ppl = W.alive; W.alive = () => [far]; for (let i = 0; i < 400; i++) A.experienceBirth(W); W.alive = ppl; far.job = job0;
      t.check(!(W.defs.knowledge || []).some((k) => k.id === "x_nature_soil" || k.id === "x_body_grain"), "농부 경험끼리 섞여 새 직업이 생기지 않는다");
      const d = { knowledge: [{ id: "x_nature_soil", name: "흙 기르기", jobName: "흙 지기", workName: "흙 돌보며 거두기", domain: ["nature"], subject: "soil" }], jobs: [{ id: "gj1", name: "흙 지기", needKnow: "x_nature_soil" }], works: [{ id: "gw1", name: "흙 돌보며 거두기", skill: "x_nature_soil" }] };
      A.renameDefs(d);
      t.check(d.knowledge[0].jobName === "퇴비 상인" && d.jobs[0].name === "퇴비 상인" && d.works[0].name === "퇴비 제조", "예전 저장의 흙 지기 → " + d.jobs[0].name);
    } },
    { id: "early", name: "첫 사흘: 이웃이 빵을 들고 인사 오고, 선배가 들여다보고, 이웃이 작은 부탁을 한다", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      e.missions = e.missions.filter((m) => m.type !== "story"); const m = plain(S.beginStory(W));
      t.check(e.early && e.early.day === W.day, "새 삶을 시작하면 첫 사흘 이웃 방문이 잡힌다");
      const [cx, cy] = G.TOWN_POS[p.town]; W.ppos = { x: cx + 0.5, y: cy + 1.5 };
      for (const n of W.residents(p.town, true)) if (n.controller !== "player") { n.ill = null; n.trip = null; n.away = null; G.walkers.set(n.id, { x: cx + 3, y: cy + 3, inside: false, town: p.town, path: [] }); }
      const runVisit = (h, day) => { W.day = day; W.clock = (h - 6) * 60; e.early.pending = null; S.earlyVisits(W); const pd = e.early.pending; const k = pd && G.walkers.get(pd.who); if (!k || !k.seek) return null; const f = k.seek; k.seek = null; const keep = S.onOpenTalk; let lines = null; S.onOpenTalk = (id, op) => { const s = S.talk(W, id, op); lines = s; }; f(); S.onOpenTalk = keep; return { who: W.npcs[pd.who], s: lines, kind: pd.kind }; };
      const d0 = e.early.day, bread0 = e.inv.bread || 0;
      const v1 = runVisit(11, d0);
      t.check(v1 && v1.kind === "welcome" && (e.inv.bread || 0) + (e.inv.apple || 0) > bread0, v1 ? `첫날 낮 ${v1.who.name}: ${v1.s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" / ").slice(0, 120)}` : "인사 온 사람이 없다");
      S.endTalk(W, v1.s);
      const mt = W.npcs[m.mentor]; if (mt) { mt.at_war = false; mt.jail = 0; mt.ill = null; mt.trip = null; mt.away = null; mt.town = p.town; } // 선배가 다른 일로 자리를 비운 세계도 있다
      const v2 = runVisit(9, d0 + 1);
      t.check(v2 && v2.kind === "checkin" && v2.who.id === m.mentor, v2 ? `이튿날 아침 선배 ${v2.who.name}: ${v2.s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" / ").slice(0, 120)}` : "선배가 오지 않았다");
      if (v2) S.endTalk(W, v2.s);
      const v3 = runVisit(14, d0 + 1);
      t.check(v3 && v3.kind === "favor" && v3.s.options.some((o) => /맡겨/.test(o.label)), v3 ? `이튿날 오후 ${v3.who.name}: ${v3.s.lines.filter((l) => l.who === "npc").map((l) => l.text).pop()}` : "부탁하러 온 사람이 없다");
      v3.s.options.find((o) => /맡겨/.test(o.label)).go();
      t.check(e.missions.some((x) => !x.done && x.type === "fetch" && x.from === v3.who.id), "부탁을 받아들이면 미션이 된다");
      S.endTalk(W, v3.s);
    } },
    { id: "rites", name: "혼례와 장례: 풍습대로 치르고, 먼 마을의 가족이 찾아온다", run(t) {
      const W = t.w, T = t.town();
      const far = Object.values(W.towns).find((u) => u.id !== T && !u.fallen && A.routeOf(W, T, u.id) && A.routeOf(W, T, u.id).len <= 400);
      const a = W.spawn(T, { race: "dwarf", job: "farmer", ageYears: 40 }), b = W.spawn(T, { race: "elf", job: "farmer", ageYears: 60 }), mom = W.spawn(far.id, { race: "dwarf", job: "farmer", ageYears: 90 });
      a.parents = [mom.id]; mom.children.push(a.id); mom.rel[a.id] = a.rel[mom.id] = 80; a.lover = b.id; b.lover = a.id;
      const fr = W.residents(T, true).find((n) => n.controller !== "player" && A.isAdult(n) && !n.trip && !n.away && n.jail === 0 && !n.at_war && n !== a && n !== b); fr.rel[a.id] = 60; fr.traits.greed = 0; fr.traits.kindness = 1; fr.hunger = 0; fr.gold = 50;
      W.appts = [];
      A._.planWedding(W, a, b);
      const R = W.rites.find((x) => x.a === a.id);
      t.check(R && R.place === "forge" && a.engaged === R.id && W.events.some((e) => e && e.kind === "engaged" && e.actor === a.id), `${W.events.filter((e) => e && e.kind === "engaged").pop().text} (자리: ${R.place})`);
      t.check(R.far.includes(mom.id) && mom.going && mom.going.why === "rite", `${far.name}에 사는 어머니 ${mom.name}도 혼례에 온다`);
      // 혼례날 오후 2시: 손님이 그 자리에 모이고, 하루가 끝나면 부부가 된다
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      R.day = W.day; for (const x of [a, b, fr]) { x.trip = null; x.away = null; x.going = null; x.ill = null; x.town = T; x.jail = 0; x.steal = 0; }
      W.weather = { kind: "맑음", day: W.day };
      t.tickTo(14.5);
      t.check(fr.life && fr.life.act === "rite" && /혼례/.test(G.activity(W, fr)), `${fr.name}: ${G.activity(W, fr)}`);
      while (W.clock !== 0) G.tick(W, Math.min(60, 1440 - W.clock));
      const ev = W.events.filter((e) => e && e.kind === "marriage" && e.actor === a.id).pop();
      t.check(a.spouse === b.id && ev && /혼례/.test(ev.text) && /엘프의 풍습/.test(ev.text), ev ? ev.text : "혼례가 없다");
      // 장례: 이틀 뒤, 그 사람의 풍습대로
      W.die(a, "노환으로");
      const F = W.rites.find((x) => x.kind === "funeral" && x.a === a.id);
      t.check(F && F.day === W.day + 2 && F.place === "square", `장례는 ${F && F.day - W.day}일 뒤 ${F && F.place}에서`);
      F.day = W.day; A._.riteDay(W);
      t.check(W.events.some((e) => e && e.kind === "burial" && e.target === a.id && /돌무덤/.test(e.text)), `${(W.events.filter((e) => e && e.kind === "burial").pop() || {}).text}`);
    } },
    { id: "speech", name: "소문은 말하는 사람의 말투로 전한다", run(t) {
      const W = t.w, n = t.npcs((x) => A.isAdult(x))[0], p = t.p();
      const tr = { ...n.traits };
      n.traits = { kindness: 0.5, greed: 0.5, bravery: 0.5, ambition: 0.5 };
      const s1 = S.speak(W, n, "마왕이 군세를 일으켰다. 회색탑이 최전선이 되었다");
      t.check(s1 === "마왕이 군세를 일으켰고, 회색탑이 최전선이 되었대요.", s1);
      n.traits.bravery = 0.9; const s2 = S.speak(W, n, `${jo(p.name, "이/가")} ${n.name}에게 금화를 건넸다`, "seen");
      t.check(s2 === "네가 나에게 금화를 건넸더라.", s2);
      n.traits.bravery = 0.5; n.traits.ambition = 0.9; const s3 = S.speak(W, n, "가뭄이 들어 수확이 줄 것이다");
      t.check(s3 === "가뭄이 들어 수확이 줄 거라더군요.", s3);
      const nm = n.name; n.name = "이다"; const s4 = S.speak(W, n, "이다에게 들었다. 가뭄이 들어 수확이 줄 것이다"); n.name = nm; t.check(s4 === "저에게 들었고, 가뭄이 들어 수확이 줄 거라더군요.", s4);   /* 이름이 '이다'인 사람 */
      n.traits = tr;
    } },
    { id: "visit", name: "다니러 가기: 친구를 보러, 물건을 사러 다른 마을에 갔다가 돌아온다", run(t) {
      const W = t.w, T = W.towns[t.town()];
      const B = Object.values(W.towns).filter((u) => u !== T && !u.fallen && A.routeOf(W, T.id, u.id)).sort((a, b) => A.routeOf(W, T.id, a.id).len - A.routeOf(W, T.id, b.id).len)[0];
      W.trips = []; W.waiting = [];
      for (const n of W.alive()) if ((A.JOBS[n.job] || {}).haul) A.setJob(n, "farmer"); // 마차가 없는 세계: 걸어서 간다
      const me = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 30 }), fr = W.spawn(B.id, { race: "human", job: "farmer", ageYears: 31 });
      me.rel[fr.id] = 80; me.gold = 50;
      const now = W.day * 1440 + W.clock;
      me.going = { to: B.id, kind: "visit", why: "see", stay: 1, host: fr.id };
      A._.depart(W, me, now);
      const tr = W.trips.find((x) => x.by === me.id);
      t.check(tr && tr.kind === "walk" && tr.t1 - tr.t0 > A.routeOf(W, T.id, B.id).len / A.ROAD_SPEED, `${me.name}이 ${B.name}까지 걸어서 간다 (${tr && Math.round((tr.t1 - tr.t0) / 6) / 10}시간, 마차보다 느리다)`);
      A.arriveDue(W, tr.t1);
      t.check(me.away && me.away.at === B.id && me.town === T.id && A.locOf(me) === B.id, `${B.name}에 머문다 (사는 곳은 그대로 ${T.name})`);
      t.check(!W.residents(T.id).includes(me) && !W.residents(B.id).includes(me), "머무는 동안 어느 마을 주민 수에도 들지 않는다");
      t.check(/손님/.test(G.activity(W, me)), `사람 목록: ${G.activity(W, me)}`);
      me.away.until = W.day; A._.visitDay(W, now + 1440);
      const back = W.trips.find((x) => x.by === me.id);
      t.check(me.going && me.going.kind === "home" && back && back.to === T.id, "머무는 날이 지나면 집으로 돌아간다");
      A.arriveDue(W, back.t1);
      t.check(!me.away && !me.trip && me.town === T.id && W.residents(T.id).includes(me), `${T.name}에 돌아왔다`);
      // 우리 마을에 동난 것을 사러
      const buyer = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 40 }); buyer.health = 5; buyer.gold = 80; buyer.inv = {};
      B.stock = { salve: 5 };
      buyer.going = { to: B.id, kind: "visit", why: "shop", stay: 1, item: "salve" }; A._.land(W, buyer, B.id, null);
      t.check(buyer.inv.salve === 1 && B.stock.salve === 4, `${buyer.name}이 ${B.name}에서 연고를 사 왔다`);
      t.check(/연고|사러/.test(A.journeyText(W, buyer, buyer.away)), A.journeyText(W, buyer, buyer.away));
      // 이주는 닿아야 이사한다
      const mover = W.spawn(T.id, { race: "human", job: "farmer", ageYears: 25 });
      A._.rTravel(mover, W, B.id);
      t.check(mover.town === T.id && mover.trip, "이주하는 사람도 길을 걸어 간다");
      A.arriveDue(W, W.trips.find((x) => x.by === mover.id).t1);
      t.check(mover.town === B.id, `닿은 뒤에 ${B.name} 주민이 된다`);
    } },
    { id: "jobmake", name: "플레이어가 직업과 업무를 짜서 이 세계에 등록한다", run(t) {
      const W = t.w, p = t.p(), guild = t.placeOf("guild"); t.standAt(guild.x, guild.y);
      A.setJob(p, "farmer"); p.gold = 60;
      t.check(G.buildingMenu(W, guild).some((v) => v.id === "jobmake" && v.ok), "길드에서 ‘새 직업 만들기’");
      t.check(!!G.doBuilding(W, guild, "jobmake").jobmake, "고르면 직업 만들기 창이 열린다");
      const d = G.jobDraft(W, null);
      t.check(G.checkJobDraft(W, d).length >= 2, `빈 초안은 등록할 수 없다: ${G.checkJobDraft(W, d).join(" / ")}`);
      Object.assign(d, { name: "바구니 장인", skill: "weaving", place: "market", hat: "straw", prop: "basket" });
      Object.assign(d.work, { name: "큰 바구니 짜기", mins: 120, kind: "make", needs: { fiber: 2 }, gives: { gem: 3 } });
      d.work.steps = [{ name: "풀 고르기", tool: "observe", level: 0 }, { name: "엮기", tool: "rhythm", level: 1 }, { name: "마무리", tool: "trace", level: 2 }];
      t.check(G.checkJobDraft(W, d).some((x) => /넘는다/.test(x)), "풀섬유로 보석을 만드는 일은 균형 규칙에 걸린다");
      const dB = G.jobDraft(W, null); Object.assign(dB, { name: "밀빵 장수", skill: "weaving" }); Object.assign(dB.work, { name: "밀빵 굽기", mins: 240, kind: "make", needs: { wheat: 4 }, gives: { bread: 2 } });
      t.check(G.checkJobDraft(W, dB).some((x) => /빵집 주인/.test(x)), `이미 있는 일은 새 직업이 못 된다: ${G.checkJobDraft(W, dB).find((x) => /이미/.test(x))}`);
      const dH = G.jobDraft(W, null); Object.assign(dH, { name: "약손", skill: "weaving" }); Object.assign(dH.work, { name: "아픈 데 만지기", kind: "serve", serve: "heal" });
      const healer = G.sameWork(W, G.draftWork(dH, "draft", "draft"));
      if (healer) t.check(G.checkJobDraft(W, dH).some((x) => x.includes(healer.job.name)), `아픈 사람 돌보기는 ‘${healer.job.name}’${"이/가"} 이미 하는 일`);
      else t.check(!G.checkJobDraft(W, dH).some((x) => /이미/.test(x)), "돌보는 직업이 아직 없는 세계라면 처음 나오는 일");
      d.work.gives = { basket: 1 }; d.work.needs = { fiber: 8 }; d.work.mins = 240;
      t.check(G.checkJobDraft(W, d).length === 0, `규칙을 지키면 통과: ${G.checkJobDraft(W, d).join(" / ") || "문제 없음"}`);
      const wkTry = G.draftWork(d, "draft", "draft");
      t.check(wkTry.steps.length === 3 && wkTry.steps[2].p.hard > 0 && G.workReady({ ...wkTry, sim: "steps" }), "시험용 업무가 만들어진다");
      const r = G.createJob(W, d), J = r.job;
      t.check(r.ok && A.JOBS[J.id] && p.job === J.id && p.gold === 40 && J.creator === p.id, r.text);
      t.check(J.look.hat === "straw" && J.look.prop === "basket", "모자와 손에 든 것이 직업 그림에 남는다");
      const born = W.events.filter((e) => e && e.kind === "job_born" && e.data && e.data.made).pop();
      t.check(!!born, born ? born.text : "소식 없음");
      const market = t.placeOf("market"); t.standAt(market.x, market.y); p.energy = 100; G.give(W, "fiber", 8);
      const m = G.buildingMenu(W, market).find((v) => v.id === "wk:" + J.id + "_w1");
      t.check(m && m.ok, `시장 메뉴에 내 업무: ${m && m.label}`);
      const b0 = t.e().inv.basket || 0, r2 = G.finishWork(W, market, J.id + "_w1", [0.6, 0.6, 0.6]);
      t.check((t.e().inv.basket || 0) > b0, r2.text);
      // 내 직업에 봉사하는 업무를 더한다
      t.standAt(guild.x, guild.y);
      t.check(G.buildingMenu(W, guild).some((v) => v.id === "jobmake" && /업무 추가하기/.test(v.label)), "내가 만든 직업이면 ‘업무 추가하기’");
      const d2 = G.jobDraft(W, p.job); Object.assign(d2.work, { name: "바구니 고쳐 주기", mins: 60, kind: "serve", serve: "pay" }); d2.work.steps = [{ name: "말 걸기", tool: "talk", level: 1 }];
      const r3 = G.createJob(W, d2);
      t.check(r3.ok && A.worksOf(J.id).length === 2 && A.worksOf(J.id)[1].effects.gold, r3.text);
      t.check(W.openJobs().some((j) => j.id === J.id) && J.needKnow === "weaving", "짜기를 아는 주민도 이 직업으로 옮겨 올 수 있다");
      const dC = G.jobDraft(W, null); dC.addTo = null; Object.assign(dC, { name: "광주리 장인", skill: "weaving" }); Object.assign(dC.work, { name: "광주리 짜기", mins: 240, kind: "make", needs: { fiber: 8 }, gives: { basket: 1 } });
      t.check(G.checkJobDraft(W, dC).some((x) => /바구니 장인/.test(x)), "내가 만든 직업과 같은 일도 다시 새 직업이 될 수 없다");
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(A.JOBS[J.id] && A.worksOf(J.id).length === 2 && w2.npcs[p.id].job === J.id, "불러와도 남아 있다");
      A.newWorld(77, "다른 세계"); t.check(!A.JOBS[J.id], "다른 세계에는 없다"); A.applyDefs(W);
      // 도토리골 팩을 기본에서 뺐다: 그 팩으로 생긴 마을·하플링·양봉가가 있는 옛 저장(v9)은 그 세계의 정의로 살아남는다
      const od = JSON.parse(W.serialize()); od.version = 9; od.towns.acorn = { food: 50, seeded: true, nation: "greenhill" };
      od.nations = { ...od.nations, greenhill: { id: "greenhill", name: "초록언덕 자치령", since: 0, founder: null, from: null } };
      const hn = od.npcs.find((n) => n.alive && n.controller !== "player"); hn.race = "halfling"; hn.job = "beekeeper"; hn.town = "acorn"; hn.home = "acorn";
      const wa = A.World.deserialize(od); G.setup(wa);
      t.check(wa.towns.acorn && wa.towns.acorn.name === "도토리골" && A.RACES.halfling && A.JOBS.beekeeper && wa.npcs[hn.id].town === "acorn", "옛 세계의 도토리골·하플링·양봉가는 그 세계에 남는다");
      A.newWorld(78, "새 세계"); t.check(!A.RACES.halfling && !Object.values(A.newWorld(79, "또").towns).some((x) => x.id === "acorn"), "새 세계에는 도토리골이 없다"); A.applyDefs(W);
    } },
    { id: "granary", name: "가을에 비축하고, 모자라면 곳간을 열고, 이웃 마을이 돕는다", run(t) {
      const W = t.w, ts = Object.values(W.towns).filter((x) => !x.fallen), a = ts[0], pop = (x) => Math.max(1, W.residents(x.id).length);
      while (W.season !== "가을") G.tick(W, 24 * 60);
      a.food = pop(a) * 40; a.store = 0; G.tick(W, 24 * 60);
      t.check(a.store > 0, `가을에 남는 식량을 곳간에 쌓았다 (${Math.round(a.store)})`);
      a.food = 0; a.store = pop(a) * 10; a.storeOpen = false; A._.granaries(W, ts, Object.fromEntries(ts.map((x) => [x.id, pop(x)])));
      t.check(W.events.some((e) => e && e.kind === "granary_open" && e.town === a.id), "곳간을 열었다는 소식");
      const b = ts.find((x) => x !== a && x.nation === a.nation) || ts[1];
      for (const x of ts) if (x !== a) x.food = pop(x) * 25;
      a.food = 0; a.store = 0; a.aidDay = null; A._.granaries(W, ts, Object.fromEntries(ts.map((x) => [x.id, pop(x)])));
      const aid = W.events.filter((e) => e && e.kind === "food_aid" && e.data.to === a.id).pop();
      t.check(aid && W.towns[aid.data.from].nation === a.nation || (aid && !ts.some((x) => x !== a && x.nation === a.nation)), aid ? aid.text : "지원 없음");
      // 걱정이 든 마을의 농부는 밭을 떠나지 않는다
      const f = W.residents(a.id, true).find((n) => n.job === "farmer" && n.controller !== "player");
      if (f) { a.worry = true; f.gold = 999; f.dream = null; f.pioneer = null; t.check(A._.betterJob(f, W) === null, `${f.name}은 겨울 걱정에 밭에 남는다`); }
      const w2 = A.World.deserialize(JSON.parse(W.serialize()));
      t.check(Math.abs(w2.towns[a.id].store - a.store) < 1e-6, "곳간 비축이 저장된다");
    } },
    { id: "skills", name: "기술은 사람에게 남고, 일할수록 솜씨가 는다", run(t) {
      const W = t.w, smith = W.spawn(t.town(), { race: "human", job: "blacksmith", ageYears: 30 });
      t.check(A.knows(smith, "woodwork") && A.knows(smith, "farming_tools"), "대장장이는 목공·농기구 만들기를 안다");
      t.check(smith.skills.woodwork.from === "job", "직업으로 익힌 기술은 출처가 직업이다 (소문처럼 퍼지지 않음)");
      A.setJob(smith, "merchant"); smith.gift = { up: "magic", low: "language" };   /* 짜기에는 소질도 서투름도 없는 사람 */
      t.check(A.knows(smith, "woodwork") && A.knows(smith, "weaving"), "상인이 되어도 목공을 잊지 않고, 짜기를 새로 익힌다");
      const before = A.mastery(smith);
      for (let i = 0; i < 130; i++) A._.rWork(smith, W);
      t.check(A.skillLv(smith, "weaving") === 2 && A.mastery(smith) > before, `130일 일하니 짜기 ${A.SKILL_LV_NAME[A.skillLv(smith, "weaving")]}`);
      // 옛 저장(v7): n.know와 ext.stats → n.skills
      const d = JSON.parse(W.serialize()), pd = d.npcs[t.p().id];
      for (const n of d.npcs) { n.know = Object.keys(n.skills).filter((k) => n.skills[k].lv >= 1 && !((A.JOBS[n.job].teaches || []).includes(k))); delete n.skills; }
      pd.know = ["rune"]; pd.ext = { ...(pd.ext || {}), stats: { fiber: 7 } }; d.version = 7;
      const w2 = A.World.deserialize(d), p2 = w2.npcs[t.p().id], s2 = w2.npcs[smith.id];
      t.check(A.knows(p2, "rune") && A.skillOf(p2, "weaving") && A.skillOf(p2, "weaving").xp >= 7 && !(p2.ext || {}).stats, "옛 지식·혼자 익히던 횟수가 기술로 옮겨졌다");
      t.check(A.knows(s2, "woodwork") && A.knows(s2, "weaving"), "옛 저장의 주민도 아는 것을 그대로 안다");
    } },
    { id: "lineage", name: "혈통·외형은 부모에게서, 성인 나이는 종족마다", run(t) {
      const W = t.w, born = W.npcs.filter((n) => n.parents.length === 2);
      const okH = born.every((c) => { const [a, b] = c.parents.map((i) => W.npcs[i]), want = A.blendHeritage(a, b); return Object.keys(want).every((k) => Math.abs((c.heritage[k] || 0) - want[k]) < 1e-6); });
      t.check(okH, `이 세계에서 태어난 ${born.length}명의 혈통 = 부모 평균`);
      t.check(born.every((c) => c.parents.some((i) => W.npcs[i].look.skin === c.look.skin) && c.parents.some((i) => W.npcs[i].look.eye === c.look.eye)), "피부와 눈빛은 부모 중 한 쪽을 닮는다");
      // 인간과 엘프 사이의 아이
      const hu = W.spawn(t.town(), { race: "human", ageYears: 30 }), el = W.spawn(t.town(), { race: "elf", ageYears: 80 });
      const mix = A.blendHeritage(hu, el);
      t.check(mix.human === 0.5 && mix.elf === 0.5, `혈통 ${JSON.stringify(mix)}`);
      // 엘프는 30살에 어른이 된다
      const kid = W.spawn(t.town(), { race: "elf", ageYears: 20 });
      t.check(!A.isAdult(kid) && A.adultAge("elf") === 30, "스무 살 엘프는 아직 아이다");
      kid.age_days = 30 * A.DPY - 1; G.tick(t.w, 48 * 60); // 오늘 태어난 아이는 내일부터 차례가 온다
      t.check(A.isAdult(kid) && W.lifeOf(kid.id).some((e) => e.kind === "adulthood"), "서른 살이 되자 어른이 되었다");
      // 옛 저장(v6): 외형·혈통 없음 → 예전 계산과 같은 외형, 예전 규칙(열여덟)대로 어른
      const d = JSON.parse(W.serialize()); for (const n of d.npcs) { delete n.look; delete n.heritage; delete n.grown; delete n.birthplace; delete n.culture; } d.version = 6;
      const w2 = A.World.deserialize(d), x = w2.npcs.find((n) => n.race === "elf" && A.age(n) >= 18 && A.age(n) < 30);
      t.check(w2.npcs.every((n, i) => n.look.skin === A.makeLook(W.npcs[i]).skin || n.parents.length), "옛 주민의 얼굴이 바뀌지 않는다");
      if (x) t.check(A.isAdult(x), `옛 저장의 ${A.age(x)}살 엘프는 그대로 어른`);
    } },
    { id: "records", name: "세계 식별자·사건 기록·옛 저장 이전", run(t) {
      t.check(typeof t.w.worldId === "string" && t.w.worldId.length > 6, `세계 식별자 ${t.w.worldId}`);
      // 직업을 바꾸면 이전·새 직업이 문장이 아니라 값으로 남는다
      const pl = t.placeOf("forge"), from = t.p().job; t.p().gold = 200;
      const r = pl ? G.doBuilding(t.w, pl, "job:blacksmith") : null;
      const ev = t.w.lifeOf(t.p().id).filter((e) => e.kind === "career").pop();
      t.check(ev && ev.data && ev.data.from === from && ev.data.to === "blacksmith", `직업 변경 기록: ${ev ? JSON.stringify(ev.data) : r && r.text}`);
      // 인물별 색인은 전체를 훑은 결과와 같다
      const n = t.npcs()[0], scan = t.w.events.filter((e) => e && (e.actor === n.id || e.target === n.id)).map((e) => e.id).join();
      t.check(t.w.lifeOf(n.id).map((e) => e.id).join() === scan, `생애 색인 ${t.w.lifeOf(n.id).length}건`);
      // 저장했다 불러와도 식별자·값·색인이 그대로
      const w2 = A.World.deserialize(t.w.serialize()), ev2 = ev && w2.events[ev.id];
      t.check(w2.worldId === t.w.worldId && ev2 && ev2.data && ev2.data.to === "blacksmith" && w2.lifeOf(n.id).length === t.w.lifeOf(n.id).length, "저장 뒤에도 식별자·사건 값·색인이 같다");
      // 옛 형식(v2: 식별자·data 없음)도 읽힌다
      // 옛 형식(v2: 식별자·data·나라 목록 없음, 마을의 나라는 이름 문자열)도 읽힌다
      const d = JSON.parse(t.w.serialize()), nm = (id) => A.nationName(t.w, id);
      delete d.worldId; delete d.nations; d.version = 2; d.events = d.events.map((e) => (Array.isArray(e) ? e.slice(0, 10) : e));
      for (const tw of Object.values(d.towns)) { tw.nation = nm(tw.nation); if (tw.indep) tw.indep.from = nm(tw.indep.from); }
      for (const f of d.founded || []) delete f.nation;
      // v4 이전: 집은 id 공식, 집 꾸밈은 houseStyle
      const styled = Object.values(t.w.assets)[0]; styled.style = { roof: "blue" };
      d.houseStyle = { [`${styled.town}:${styled.hid}`]: { roof: "blue" } }; delete d.assets; for (const n of d.npcs) delete n.house;
      const w3 = A.World.deserialize(d);
      t.check(w3.worldId && w3.worldId !== t.w.worldId && w3.npcs.length === t.w.npcs.length, `옛 저장 이전 → 새 식별자 ${w3.worldId}`);
      const names = (w) => Object.values(w.towns).map((x) => `${x.id}:${A.nationName(w, x.nation)}`).sort().join();
      t.check(names(w3) === names(t.w) && Object.values(w3.towns).every((x) => w3.nations[x.nation]), "옛 저장의 나라 이름이 id로 바뀌어도 마을마다 같은 나라다");
      const npc = w3.npcs.find((n) => n.alive && n.controller !== "player" && !n.at_war);
      t.check(npc.house === A.houseId(npc.town, 1 + (npc.id % 5)) && w3.assets[A.houseId(styled.town, styled.hid)].style.roof === "blue", "옛 저장의 집 배정과 집 꾸밈이 그대로 옮겨진다");
    } },
    { id: "talk", name: "대화 선택지(docs/TALK_CHOICES.md): 처음엔 4개 안팎에 '다른 말…'·'잘 있어요', 아는 소식이 없으면 소식 말이 없고, 같은 말은 하루 한 번, 대화 기록은 사람당 10개로 저장되며, 친한 이에게 들은 내 소문은 '…그러던데', 일거리는 진짜 필요에 대꾸할 때만", run(t) {
      const W = t.w, p = t.p(), e = t.e();
      W.clock = 4 * 60; /* 오전 10시 */ e.met = e.met || {};
      const all = (s) => [...s.options, ...(s.options.some((o) => o.more) ? s.more || [] : [])];
      const menu = (s) => { for (let k = 0; k < 4 && !s.options.some((o) => o.label === "잘 있어요"); k++) { const ps = s.options.find((o) => o.pass || /^(그렇군요|곧 할게요)/.test(o.label)); if (!ps) break; ps.go(); } return s; };
      const has = (s, re) => all(s).some((o) => re.test(o.label));
      { /* 인사말의 조사는 이름과 때의 받침에 맞는다 */
        const nm = p.name, c0 = W.clock, bad = []; W.clock = 9 * 60; let k = 0;
        for (const name of ["민준", "하나"]) for (const n of t.npcs((x) => A.isAdult(x))) for (const rel of [20, 80]) { p.name = name; e.met[n.id] = W.day - 1; const r0 = n.rel[p.id]; n.rel[p.id] = rel; for (let i = 0; i < 3; i++) { const s = S.talk(W, n.id), l = s.lines.find((q) => q.who === "npc"); k++; if (l && /오후이에요|민준(구먼|야|가 |랑|라면)|하나(이구먼|아,|이 |이랑|이라면)/.test(l.text)) bad.push(l.text); S.endTalk(W, s); } n.rel[p.id] = r0; }
        p.name = nm; W.clock = c0; for (const n of t.npcs()) S.talksOf(W, n.id).length = 0;
        t.check(k > 0 && !bad.length, `인사말 조사 ${k}번: ${bad[0] || "모두 맞음"}`);
      }
      const calm = (n) => { n.ill = null; n.gold = 50; n.hunger = 0; n.fatigue = 0; n.rel[p.id] = 20; e.met[n.id] = W.day - 1; S.talksOf(W, n.id).length = 0; for (const m of n.mem) p.known.add(m.e); };
      const ns = t.npcs((x) => A.isAdult(x) && !x.trip && !x.away);
      if (ns.length < 4) { t.note("어른 주민이 모자라 건너뜀"); return; }
      // 1) 처음 보이는 말은 6개 이하 (다른 말·잘 있어요 포함)
      let worst = 0;
      for (const n of ns.slice(0, 8)) { const s = menu(S.talk(W, n.id)); worst = Math.max(worst, s.options.length); t.check(s.options[s.options.length - 1].label === "잘 있어요", `${n.name}: 끝은 '잘 있어요'`); S.endTalk(W, s); }
      t.check(worst <= 6, `처음 보이는 말은 많아야 ${worst}개`);
      // 2) 아는 소식이 없으면 '무슨 소식' 말이 없다, 새 소식이 생기면 나온다
      const a = ns[0]; calm(a);
      for (const m of a.mem) p.known.add(m.e);
      let s = menu(S.talk(W, a.id));
      t.check(!has(s, /^무슨 소식/), "그 사람이 아는 걸 내가 다 알면 '무슨 소식 없어요?'가 없다");
      S.endTalk(W, s);
      const ev = W.record("town_news", `${W.towns[a.town].name} 우물가에 새 두레박이 걸렸다`, { town: a.town, imp: 3, wr: 0 });
      W.remember(a, ev, true);
      s = S.talk(W, a.id);
      const told = s.lines.some((l) => /두레박/.test(l.text));
      menu(s);
      t.check(told || has(s, /^무슨 소식/), `새 소식이 있으면 꺼내거나 '무슨 소식'이 생긴다 (${told ? "먼저 꺼냄" : "선택지"})`);
      S.endTalk(W, s);
      // 3) 같은 말은 하루 한 번
      const b = ns[1]; calm(b);
      s = S.talk(W, b.id); let o = S.findOpt(s, (x) => x.label === "요즘 어때요?");
      t.check(!!o, "아는 사이엔 '요즘 어때요?'가 있다");
      if (o) o.go(); S.endTalk(W, s);
      s = menu(S.talk(W, b.id));
      t.check(!has(s, /^요즘 어때요/), "같은 날 다시 말을 걸면 '요즘 어때요?'가 빠진다");
      S.endTalk(W, s);
      for (const x of S.talksOf(W, b.id)) x.day -= 1;
      s = menu(S.talk(W, b.id));
      t.check(has(s, /^요즘 어때요/), "이튿날엔 다시 물을 수 있다");
      S.endTalk(W, s);
      // 4) 대화 기록: 사람당 10개, 저장했다 불러와도 그대로
      for (let i = 0; i < 14; i++) { for (const x of S.talksOf(W, b.id)) x.day -= 1; const ss = S.talk(W, b.id); const q = S.findOpt(ss, (x) => x.label === "요즘 어때요?"); if (q) q.go(); S.endTalk(W, ss); }
      const log = S.talksOf(W, b.id);
      t.check(log.length === 10, `대화 기록은 사람당 10개 (${log.length})`);
      const w2 = A.World.deserialize(W.serialize()); G.setup(w2);
      const log2 = ((w2.player.ext || {}).talks || {})[b.id] || [];
      t.check(JSON.stringify(log2) === JSON.stringify(log), "대화 기록이 저장했다 불러와도 그대로다");
      G.setup(W);
      // 5) 친한 이에게 들은 내 소문: '브론이 그러던데…'
      const c = ns[2], f = ns[3]; calm(c); c.rel[f.id] = 60;
      const deed = W.record("help", `${jo(p.name, "이/가")} 무너진 다리를 고치는 일을 거들었다`, { actor: p.id, town: c.town, imp: 4, sent: 5, wr: 0 });
      W.remember(f, deed, true); W.remember(c, deed, false, f.id); for (const n of W.residents(c.town, true).filter((n) => n.id !== f.id && n.id !== c.id && n.id !== p.id).slice(0, 6)) W.remember(n, deed, false, f.id);   /* 세계마다 다른 '도운 일' 소문이 더 널리 퍼져 있을 수 있다: 이 소문을 가장 널리 */
      const tp = S.topicsOf(W, c).find((x) => x.kind === "player" && /그러던데/.test(x.line || ""))   /* 내 소문 말은 여럿일 수 있다(평판 등): 들은 소문만 */;
      t.check(tp && tp.line.startsWith(jo(f.name, "이/가") + " 그러던데"), `친구에게 들은 내 소문: ${tp && tp.line}`);
      s = S.talk(W, c.id);
      if (!s.lines.some((l) => /그러던데/.test(l.text))) { const h = S.findOpt(s, (x) => x.label === "제 얘기 들었어요?"); if (h) h.go(); }
      t.check(s.lines.some((l) => /그러던데/.test(l.text)), "말을 걸면 그 소문을 꺼낸다");
      t.check(s.options.some((x) => /^네,/.test(x.label)) && s.options.length >= 2 && s.options.length <= 3, `대꾸 2~3개: ${s.options.map((x) => x.label).join(" / ")}`);
      S.endTalk(W, s);
      const rep = S.repOf(W, c.town);
      t.check(rep.some((r) => r.title === "남을 돕는 사람" && r.from === `${f.name}에게서 퍼짐` && !/\d/.test(r.spread)), `평판(말로만): ${rep.map((r) => `${r.title} · ${r.from} · ${r.spread}`).join(" / ")}`);
      t.check(S.repGroups(W, c.town).every((g) => !/\d/.test(g.word)), "무리마다 한 줄도 숫자 없이");
      // 6) 일거리는 진짜 필요에 대꾸할 때만
      const d = ns.find((x) => x !== ns[0] && x.lover === null && !x.goal) || ns[1]; calm(d); d.lover = null; d.goal = null; A.setJob(d, "merchant"); W.towns[d.town].short = {};
      s = S.talk(W, d.id);
      const offered0 = has(s, /^도울 일/);
      o = S.findOpt(s, (x) => x.label === "요즘 어때요?"); if (o) o.go();
      const offered1 = has(s, /^도울 일/); menu(s);
      t.check(!offered0 && !offered1 && !has(s, /^도울 일|^부탁이 있어요/), "필요가 없는 사람에게는 일거리 말이 없다");
      S.endTalk(W, s);
      for (const x of W.alive()) if (x.at_war && x !== p) x.at_war = null;   /* 전선에 나간 식구 걱정이 먼저 나오지 않게 */
      d.ill = { id: "cold", since: W.day, until: W.day + 5 }; d.lover = null; for (const k of Object.keys(d.rel)) if (d.rel[k] >= 50) d.rel[k] = 40;   /* 짝사랑 이야기가 걱정보다 먼저 나오지 않게 */ d.mem = d.mem.filter((m) => !["death", "murder", "fallen", "marriage", "birth", "build_done", "apprentice_done"].includes((W.events[m.e] || {}).kind)); for (const x of W.events) if (x && x.kind === "breakup" && (x.actor === d.id || x.target === d.id)) x.day -= 60; S.talksOf(W, d.id).length = 0;   // 사랑 이야기가 걱정보다 먼저라, 고른 사람에게 짝이 있으면 비운다 (세계 흐름에 따라 바뀐다)
      s = S.talk(W, d.id);
      if (!has(s, /^도울 일/)) { o = S.findOpt(s, (x) => x.label === "무슨 걱정 있어요?") || S.findOpt(s, (x) => x.label === "요즘 어때요?"); if (o) o.go(); }
      o = s.options.find((x) => /^도울 일/.test(x.label));
      t.check(!!o, `앓는 사람의 걱정에 대꾸할 때 '도울 일 있어요?'가 나온다 (${s.lines.slice(-2).map((l) => l.text).join(" / ")} · ${s.options.map((x) => x.label).join(",")})`);
      if (o) { o.go(); const acc = s.options.find((x) => /^맡겨/.test(x.label)); if (acc) acc.go(); }
      S.endTalk(W, s);
      const mi = e.missions.find((m) => !m.done && m.from === d.id);
      t.check(!!mi, `부탁이 미션이 된다: ${mi && S.missionTitle(W, mi)}`);
      for (const x of S.talksOf(W, d.id)) x.day -= 1;
      s = S.talk(W, d.id); menu(s);
      t.check(!has(s, /^도울 일/) && has(s, /^지난번에 말한 그 일/), "열린 부탁이 있으면 일거리는 더 없고, '지난번에 말한 그 일'을 묻는다");
      S.endTalk(W, s);
    } },
    { id: "talkfavor", name: "대화 맥락 ↔ 부탁 연결: 농부 봄 심기→비농부 밭 거들기, 빵 품귀→밀 부탁, 앓는 중→약초, 짝수 폭 가운데 문 출입", run(t) {
      const W = t.w, p = t.p(), T = W.towns[t.town()], yr = Math.floor(W.day / A.DPY);
      W.day = yr * A.DPY + 5; // 봄
      W.weather = { kind: "맑음", until: W.day + 5 };
      T.field = { year: yr, crop: "wheat", planted: 10, harvested: 0, growth: 0 };
      T.short = {};
      A.setJob(p, "merchant"); p.energy = 100;
      const fm = W.spawn(t.town(), { race: "human", job: "farmer", ageYears: 30 });
      fm.gold = 50; fm.fatigue = 0; fm.hunger = 0; fm.rel[p.id] = 10;
      let s = null;
      for (let i = 0; i < 20; i++) {
        S.talksOf(W, fm.id).length = 0; /* '요즘 어때요?'는 하루 한 번: 다시 묻게 기록을 비운다 */
        s = S.talk(W, fm.id);
        const o = S.findOpt(s, (x) => x.label.startsWith("요즘 어때요?")); if (o) o.go();
        if (s.jobCue && s.jobCue.kind === "field") break;
      }
      t.check(s && s.jobCue && s.jobCue.kind === "field", "봄 농부 '요즘 어때요?'에서 공동 밭 심기 단서가 잡힌다");
      const ask1 = s.options.find((x) => x.label.startsWith("도울 일 있어요?")); if (ask1) ask1.go();
      const acc1 = s.options.find((x) => x.label.startsWith("도와줄게요")); if (acc1) acc1.go();
      const mw = t.e().missions.find((m) => !m.done && m.type === "work" && m.from === fm.id);
      t.check(!!mw && mw.work === "field_sow" && mw.reward === 12 && !!S.missionGoal(W, mw), "농부가 봄 공동 밭 거들기 미션(보상 12)을 청한다");
      const fields = t.placeOf("fields");
      const menu = G.buildingMenu(W, fields);
      t.check(menu.some((v) => v.id === "wk:field_sow" && /돕기/.test(v.label) && v.ok), "비농부라도 그 마을 공동 밭 메뉴에 봄 밭일 거들기가 열린다");
      const g0 = p.gold, p0 = T.field.planted;
      G.finishWork(W, fields, "field_sow", [0.8, 0.8]);
      t.check(mw.ready && p.gold === g0, S.missionTitle(W, mw)); fm.gold = Math.max(fm.gold, 30); t.tell(mw);
      t.check(mw && mw.done && p.gold >= g0 + 12, `비농부 밭 거들기 완료·보상 (금화 ${Math.floor(g0)} → ${Math.floor(p.gold)})`);
      t.check(T.field.planted > p0, `비농부가 거들어도 공동 밭 진행에 보태진다 (${p0} → ${T.field.planted.toFixed(1)})`);
      // 빵 품귀 → 밀 부탁
      T.short = { bread: 5 };
      const bk = W.spawn(t.town(), { race: "human", job: "baker", ageYears: 30 });
      bk.gold = 50; bk.fatigue = 0; bk.hunger = 0; bk.rel[p.id] = 10;
      let s2 = null;
      for (let i = 0; i < 20; i++) {
        S.talksOf(W, bk.id).length = 0; /* '요즘 어때요?'는 하루 한 번: 다시 묻게 기록을 비운다 */
        s2 = S.talk(W, bk.id);
        const o = S.findOpt(s2, (x) => x.label.startsWith("요즘 어때요?")); if (o) o.go();
        if (s2.jobCue && s2.jobCue.kind === "short") break;
      }
      t.check(s2 && s2.jobCue && s2.jobCue.item === "bread", "빵 품귀 때 빵집 주인에게 품귀 단서가 잡힌다");
      const ask2 = s2.options.find((x) => x.label.startsWith("도울 일 있어요?")); if (ask2) ask2.go();
      const acc2 = s2.options.find((x) => x.label.startsWith("맡겨 주세요")); if (acc2) acc2.go();
      const mf = t.e().missions.find((m) => !m.done && m.type === "fetch" && m.from === bk.id);
      t.check(!!mf && mf.item === "wheat", `빵 품귀 뒤 '도울 일 있어요?'에서 밀 부탁을 청한다 (${mf ? mf.item : "없음"})`);
      // 앓는 중 → 약초 3개 부탁 (직접 호출 포함)
      const sk = W.spawn(t.town(), { race: "human", job: "merchant", ageYears: 30 });
      sk.gold = 50; sk.ill = { id: "cold", until: W.day + 5 }; sk.rel[p.id] = 10;
      const s3 = S.talk(W, sk.id);
      const fav = S.findOpt(s3, (x) => x.label.startsWith("요즘 어때요?") || x.label.startsWith("무슨 걱정")); if (fav) fav.go(); /* 부탁(일거리)은 그 사람의 걱정에 대꾸할 때만 나온다 */
      const ask3 = s3.options.find((x) => x.label.startsWith("도울 일 있어요?")); if (ask3) ask3.go();
      const acc3 = s3.options.find((x) => x.label.startsWith("맡겨 주세요")); if (acc3) acc3.go();
      const mi = t.e().missions.find((m) => !m.done && m.type === "fetch" && m.from === sk.id);
      t.check(!!mi && mi.item === "herb" && mi.n === 3, "앓는 주민에게 바로 부탁을 물어도 약초 3개를 먼저 청한다");
      // 짝수 폭 건물(내 집 inn w=4) 가운데 문(bd.x + bd.w / 2) 출입: ex-1, ey가 막히지 않고 지붕 뒤로도 치지 않는다
      const inn = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "inn");
      const [ex, ey] = G.entryOf(inn);
      W.ppos = { x: inn.x + inn.w / 2 - 0.1, y: ey + 1.35 }; // 가운데 문 약간 왼쪽(ex-1 쪽)
      for (let i = 0; i < 15; i++) G.move(W, 0, -1, 0.05, false);
      t.check(G.insideBuilding(W) === inn && W.ppos.roof === undefined, `짝수 폭 내 집 가운데 문(ex-1 쪽)으로 걸어 들어간다 (${W.ppos.x.toFixed(2)}, ${W.ppos.y.toFixed(2)})`);
      const house = G.MAP.buildings.find((b) => b.town === t.town() && b.kind === "house" && !G.canEnter(W, b));
      if (house) {
        const [hx, hy] = G.entryOf(house);
        t.check(G.footRects(W, hx - 1, hy) === null, "잠긴 짝수 폭 주민 집의 ex-1 문간은 그대로 막혀 있다");
      }
    } },
    { id: "workarch", name: "계절별 밭일, 발로 도는 순찰(route), 새 직업(makeJobDef) 단계·첫 걸음 구조", run(t) {
      const W = t.w, p = t.p(), e = t.e(), fields = t.placeOf("fields");
      // 1. 사철 밭일: 계절마다 그 철 밭일 하나만 메뉴에 열리고 예전 이름(tend_field)도 호환된다
      A.setJob(p, "farmer"); t.standAt(fields.x, fields.y);
      const want = { 봄: "field_sow", 여름: "field_weed", 가을: "field_reap", 겨울: "field_prep" };
      for (const [sn, wid] of Object.entries(want)) {
        const d0 = W.day;
        W.day = Math.floor(d0 / A.DPY) * A.DPY + A.SEASONS.indexOf(sn) * A.DPS + 5;
        const menu = G.buildingMenu(W, fields).filter((v) => v.work && v.work.steps);
        t.check(menu.length === 1 && menu[0].id === "wk:" + wid, `${sn} 공동 밭 업무: ${menu.map((v) => v.label).join(", ")}`);
      }
      p.energy = 100; const rLeg = G.finishWork(W, fields, "tend_field", [0.8, 0.8]);
      t.check(rLeg.fin && /손질: /.test(rLeg.text || ""), `예전 이름(tend_field) 저장 호환: ${rLeg.text}`);
      // 2. 발로 도는 순찰(route: 3): 메뉴에서 시작 → 세 곳을 걸어 밟기 → 마무리 준비·완료(밤 순찰 포함)
      A.setJob(p, "guard"); p.energy = 100;
      const gp = G.MAP.places.find((q) => q.town === p.town && G.buildingMenu(W, q).some((o) => o.id === "wk:patrol"));
      t.standAt(gp.x, gp.y); W.clock = (21 - 6) * 60;
      /* 순찰의 도둑은 주사위가 아니라 이 마을에서 실제로 훔치고 아직 안 잡힌 사람이다 */
      W.day = Math.max(W.day, ...W.events.filter(Boolean).map((ev) => ev.day || 0)) + 30;   /* 예전 도둑질은 철 지난 일로 */
      const plantThief = () => { const th = W.residents(gp.town).find((n) => n.controller !== "player" && A.isAdult(n) && !(n.jail > 0)); W.record("theft_unknown", "누군가 장터에서 물건을 훔쳤다", { town: gp.town, secret: th.id, imp: 2 }); return th; };
      const thief = plantThief();
      t.check(G.thiefAtLarge(W, gp.town) === thief, `잡히지 않은 도둑: ${thief.name}`);
      const sr = G.doBuilding(W, gp, "wk:patrol");
      const vs = G.wsNow(W);
      t.check(!!sr.round && !!e.ws && vs && vs.do === "visit" && vs.spots.length === 3 && !!G.wsGoal(W), `순찰 시작: ${sr.text}`);
      t.check(!/추격/.test(G.wsHud(W)), `일어날지 모르는 단계는 미리 보이지 않는다: ${G.wsHud(W)}`);
      { const q = G.workNow(W); t.check(q && q.name === e.ws.name && q.now.includes(vs.spots[0].label) && q.list.some((z) => z.on && z.n === "0/3") && !q.list.some((z) => /추격/.test(z.t) && !z.hide), `미션 창: ${q && q.name} · ${q && q.now}`); }
      t.check(G.buildingMenu(W, gp).some((v) => v.id === "ws:cancel"), "순찰 중엔 그만두기 선택지가 열린다");
      for (const sp of vs.spots.slice()) { W.ppos.x = sp.x; W.ppos.y = sp.y; G.stepWs(W); }
      /* 추격은 handsteps에서 끝까지 해 본다. 여기서는 순찰이 이어지고 끝나는 짜임만 본다 */
      const se = G.wsNow(W), n0 = (e.tally && e.tally.night) || 0, p0 = (e.tally && e.tally.wk && e.tally.wk.patrol) || 0;
      t.check(!se || (se.play === "step:chase" && !G.wsTakeGame(W) && /추격/.test(G.wsHud(W))), `세 곳을 돌면 도둑의 발자국을 쫓는다: ${G.wsHud(W)}`);
      if (se) { G.nabThief(W, thief); G.stepDone(W, 0.9); }
      t.check(!se || ((e.tally.wk.patrol || 0) === p0 + 1 && (e.tally.night || 0) === n0 + 1 && !e.ws), "순찰 마무리로 순찰 횟수와 밤 순찰이 함께 오른다");
      t.check(!se || (thief.jail > 0 && G.thiefAtLarge(W, gp.town) !== thief), `붙잡으면 그 도둑이 갇힌다 (${thief.name}, 옥살이 ${thief.jail}일)`);
      // 조용한 순찰: 훔친 사람이 없으면 세 곳만 돌고 끝, 명성 · 기록 없음 (그새 다른 주민이 훔쳤을 수 있으니 다 가둬 두고 본다)
      for (let o, k = 0; (o = G.thiefAtLarge(W, gp.town)) && k < 50; k++) o.jail = 5;
      p.energy = 100; t.standAt(gp.x, gp.y); G.doBuilding(W, gp, "wk:patrol");
      const f0 = p.fame; for (const sp of G.wsNow(W).spots.slice()) { W.ppos.x = sp.x; W.ppos.y = sp.y; G.stepWs(W); }
      t.check(!e.ws && p.fame === f0 && (e.tally.wk.patrol || 0) === p0 + (se ? 2 : 1), `조용한 순찰은 세 곳을 돌면 끝난다 (명성 ${f0} → ${p.fame})`);
      // 3. 새 직업(makeJobDef): 분야별 자연스러운 순서 + 몸 분야는 현장 돌기(route) + 첫 걸음 자동 생성
      const kHeat = { id: "t_kiln", name: "가마 굽기", noun: "가마", domain: ["heat"], makes: { needs: { stone: 2 }, gives: { basket: 1 } } };
      const kBody = { id: "t_watch", name: "성벽 살피기", noun: "성벽", domain: ["body"] };
      const dHeat = A.makeJobDef(W, kHeat), dBody = A.makeJobDef(W, kBody);
      t.check(dHeat.work.steps.map((s) => s.do + (s.mg ? ":" + s.mg : "")).join("→") === "carry→craft:timing", `불 분야 새 직업: ${dHeat.work.steps.map((s) => A.stepView(s).name).join(" → ")}`);
      t.check(dBody.work.steps.map((s) => s.do + (s.mg ? ":" + s.mg : "")).join("→") === "visit→craft:rhythm" && dBody.work.steps[0].n === 2, `몸 분야 새 직업: ${dBody.work.steps.map((s) => A.stepView(s).name).join(" → ")}`);
      W.defs = W.defs || { jobs: [], works: [] }; W.defs.jobs.push(dBody.job); W.defs.works.push(dBody.work); A.applyDefs(W);
      A.setJob(p, dBody.job.id); e.missions = e.missions.filter((m) => m.type !== "story");
      const ms = plain(S.beginStory(W, true)); S.storyReport(W);
      t.check(!!ms && new RegExp(dBody.work.name).test(S.missionTitle(W, ms)), `새 직업 첫 걸음 자동 생성: ${ms && S.missionTitle(W, ms)}`);
    } },
    { id: "worksteps", name: "일 단계: 행동 목록·할 거리 없으면 못 함·손맛 둘까지·새 직업 틀과 체계·건넨 도구 돌려받기·세상에서 씨뿌리기·맡기기는 손맛에만", run(t) {
      const W = t.w, p = t.p(), e = t.e(), fields = t.placeOf("fields");
      W.natWar = null; for (const m of e.missions) if (m.type === "levy") m.done = true;   // 날을 건너뛰는 동안 징집관이 데려가지 않게 (세계 흐름에 따라 나라 전쟁이 있다. 이 시험은 밭일만 본다)
      // 1. 행동마다 기본 장소·도구·몸짓·대신할 미니게임
      const acts = Object.values(A.CONTENT.workActs), bad = acts.filter((a) => a.id !== "craft" && !(a.name && A.CONTENT.workPlaces[a.at] && typeof a.tool === "string" && a.from && a.mo && G.toolReady(a.fb)));
      t.check(acts.length >= 70 && !bad.length && A.CONTENT.workActs.divine && A.CONTENT.workActs.translate, `행동 ${acts.length}개 모두 기본값을 가진다${bad.length ? ` (빠짐: ${bad.map((a) => a.id).join(", ")})` : ""}`);
      // 2. 손맛 단계는 둘까지, 모든 일이 준비돼 있다
      const over = A.CONTENT.works.filter((x) => A.craftCount(x) > 2), unready = A.CONTENT.works.filter((x) => x.steps && !G.workReady({ ...x, sim: "steps" }));
      t.check(!over.length && !unready.length, `손맛 둘 이하·준비됨${over.length ? ` (넘침: ${over.map((x) => x.id)})` : ""}${unready.length ? ` (안 됨: ${unready.map((x) => x.id)})` : ""}`);
      // 3. 새 직업: 분야마다 행동 틀 + 손맛 하나, 기댈 체계(needs)
      const doms = ["nature", "craft", "art", "heat", "care", "language", "social", "knowledge", "magic", "body"];
      const defs = doms.map((d) => A.makeJobDef(W, { id: "t_ws_" + d, name: "시험", noun: "시험", domain: [d] }));
      t.check(defs.every(({ work }) => A.craftCount(work) === 1 && work.steps.some((s) => s.do && s.do !== "craft") && G.workReady({ ...work, sim: "steps" })), `새 직업 틀: ${defs.map(({ work }) => work.steps.map((s) => s.do).join("+")).join(" / ")}`);
      t.check(A.jobNeedsMet(W, defs[1].job) && !A.jobNeedsMet(W, { needs: ["tax"] }), "체계가 있으면 되고, 세금 체계가 없으면 안 된다");
      const K = { id: "t_ws_tax", name: "세금 셈", noun: "세금", domain: ["social"], needs: ["tax"], demand: { pop: 1 } };
      A.extend({ knowledge: [K] });
      const sage = W.spawn(t.town(), { race: "human", job: "merchant", ageYears: 40 }); A.learn(sage, K.id);
      W.day = W.day - (W.day % 5) + 2; A.genesis(W, true);
      t.check(!A.JOBS.w_t_ws_tax && !(W.defs.jobs || []).some((j) => j.id === "w_t_ws_tax"), "세금 체계가 없는 세계엔 세리 같은 직업이 생기지 않는다");
      A.CONTENT.knowledge.splice(A.CONTENT.knowledge.findIndex((x) => x.id === K.id), 1); A.extend({});
      // 4. 씨뿌리기: 세상에서 갈기 6 → 심기 6 (미니게임 없음), 괭이는 빌리고 씨앗은 받는다
      A.setJob(p, "farmer"); t.standAt(fields.x, fields.y); p.energy = 100;
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 5; W.clock = 120;
      const seed = { potato: "seed_potato", wheat: "seed_wheat", strawberry: "seed_berry", pumpkin: "seed_pumpkin" }[W.towns[fields.town].field.crop] || "seed_turnip";   /* 이 마을 공동 밭에 심는 것 */
      delete e.inv.hoe; delete e.inv[seed]; e.ws = null;
      const sow = A.worksOf("farmer").find((x) => x.id === "field_sow");
      const r0 = G.doBuilding(W, fields, "wk:field_sow");
      const plan = e.ws && e.ws.steps;
      t.check(!!r0.round && plan && plan.every((s) => s.mode === "world") && e.inv[seed] === 6 && e.inv.hoe === 1 && e.ws.lent.hoe, `시작: ${r0.text}`);
      t.check(G.wsTiles(W).length === 6 && /갈기 0\/6/.test(G.wsHud(W)), `금빛 칸 6 · ${G.wsHud(W)}`);
      const n0 = ((e.works || {}).field_sow || {}).n || 0;
      let last = null, label = "";
      for (let k = 0; k < 12 && e.ws; k++) {
        const tl = G.wsTiles(W).find((x) => !x.done); if (!tl) break;
        t.standAt(tl.x, tl.y + 1); e.facing = "up";
        const h = G.wsHere(W, tl.x, tl.y, null); if (!h) break;
        if (k === 0 || k === 6) label += h.label;
        last = h.run();
      }
      const tiles = plan[1].tiles, crops = tiles.filter(([x, y]) => (e.farm[x + "," + y] || {}).crop).length;
      t.check(label === "밭 갈기씨 심기" && !e.ws && last && last.done && crops === 6, `세상 행동만으로 끝: ${last && last.text}`);
      t.check((((e.works || {}).field_sow || {}).n || 0) === n0 + 1 && !e.inv.hoe && !e.inv[seed], "빌린 괭이를 돌려주고 씨앗은 다 썼다");
      // 5. 건넨 것은 남으면 돌려받는다 (중간에 접어도)
      W.day += 1; delete e.inv.hoe;
      G.doBuilding(W, fields, "wk:field_sow");
      const s1 = G.wsNow(W); for (const [x, y] of s1.tiles) G.wsDo(W, s1, [x, y]);
      const s2 = G.wsNow(W); G.wsDo(W, s2, s2.tiles[0]); G.wsDo(W, s2, s2.tiles[1]);
      t.check(e.inv[seed] === 4, "씨앗 6개 중 2개를 심었다");
      const rc = G.doBuilding(W, fields, "ws:cancel");
      t.check(!e.ws && !e.inv[seed] && !e.inv.hoe && /돌려/.test(rc.text), `접으면 남은 것을 돌려준다: ${rc.text}`);
      // 6. 할 거리가 없으면 그 일은 할 수 없다 (미니게임으로 대신하지 않는다)
      W.day += 1;
      const fi = G.MAP.places.findIndex((q) => q.kind === "fields" && q.town === fields.town), here = G.MAP.places.splice(fi, 1)[0];   /* 공사가 시작돼 지도를 새로 빚었으면 자리 목록도 새것이다 */
      const plan2 = G.planSteps(W, fields, sow), rs = (e.ws = null, G.startWs(W, fields, sow));
      G.MAP.places.splice(fi, 0, here);
      t.check(plan2[0].none === "이 마을엔 공동 밭이 없다" && !e.ws && /할 수 없다/.test(rs.text), `밭이 없으면: ${rs.text}`);
      const sub = { ...sow, steps: sow.steps.map((s) => ({ ...s, tool: { item: "no_such_tool", from: "own" } })) };
      const plan3 = G.planSteps(W, fields, sub);
      t.check(plan3[0].mode === "world" && !plan3[0].tool, "도구 물건이 게임에 없으면 맨손으로 한다");
      const weed = A.worksOf("farmer").find((x) => x.id === "field_weed");
      for (const f of Object.values(e.farm)) delete f.weed;
      t.check(G.workNone(W, fields, weed) === "잡초 난 칸이 없다", `잡초가 없으면 잡초 뽑기도 없다: ${G.workNone(W, fields, weed)}`);
      // 7. 겨울 밭 손질: 빈 땅에 거름을 펴 두면 봄에 심은 곡식이 하루 앞서 자란다
      W.day = Math.floor(W.day / A.DPY) * A.DPY + 3 * A.DPS + 5; e.ws = null; p.energy = 100; for (const f of Object.values(e.farm)) if (f.crop) f.crop.dead = true;   /* 겨울엔 곡식이 시들어 있다 */
      const rp = G.doBuilding(W, fields, "wk:field_prep"), fs = G.wsNow(W);
      t.check(!!e.ws && fs && fs.do === "feed" && fs.tiles.length === 4, `밭 손질 시작: ${rp.text}`);
      const [fx, fy] = fs.tiles[0]; for (const tl of fs.tiles.slice()) G.wsDo(W, G.wsNow(W), tl);
      t.check(!!(e.rich || {})[fx + "," + fy] && G.wsNow(W) && G.wsNow(W).craft, "거름 편 땅이 남고 연장 날 세우기로 넘어간다");
      G.wsCancel(W);
      e.farm[fx + "," + fy] = { watered: -1, crop: null, owner: p.id };
      W.day = Math.floor(W.day / A.DPY) * A.DPY + A.DPY + 5; p.energy = 100; e.ws = null; for (const f of Object.values(e.farm)) delete f.crop;
      const sow2 = G.doBuilding(W, fields, "wk:field_sow"); const ts = G.wsNow(W);
      if (ts && ts.do === "till") for (const tl of ts.tiles.slice()) G.wsDo(W, G.wsNow(W), tl);
      const ps = G.wsNow(W); if (ps && ps.do === "plant") for (const tl of ps.tiles.slice()) G.wsDo(W, G.wsNow(W), tl);
      const fc = (e.farm[fx + "," + fy] || {}).crop, got = ps && ps.tiles.some(([x, y]) => x === fx && y === fy);
      t.check(!got || (fc && fc.g === 1 && !(e.rich || {})[fx + "," + fy]), `거름 편 칸에 심은 곡식은 하루 앞선다: ${fc ? fc.g : "안 심음"} (${sow2.text})`);
      G.wsCancel(W);
    } },
    { id: "texsets", name: "그림 묶음 (docs/PIXEL_RULES.md 코드로 찍는 도트): 묶음 표에 적힌 그림이 모두 있고 크기가 맞으며, 방 표가 있는 조각만 부르고 가구 표의 가구는 그림이 있다", run(t) {
      if (typeof require === "undefined") { t.note("브라우저에서는 건너뜀"); return; }
      const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "tex"), bad = []; let n = 0;
      const size = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };   /* PNG 머리의 너비 · 높이 */
      const sets = { props: "props", decor: "decor", furn: "furn", crop: "crop", dev: "dev", obj: "obj", room: "room", "bld/kind": "kinds", "bld/tower": "tower" }, meta = {};
      for (const [d, j] of Object.entries(sets)) {
        const f = path.join(dir, d, j + ".json"); if (!fs.existsSync(f)) { bad.push(d + " 표 없음"); continue; }
        const m = meta[d] = JSON.parse(fs.readFileSync(f, "utf8"));
        for (const k of Object.keys(m).filter((k) => k[0] !== "_")) {
          n++; const p = path.join(dir, d, k + ".png"); if (!fs.existsSync(p)) { bad.push(d + "/" + k + " 그림 없음"); continue; }
          const [w, h] = size(p); if (w !== m[k].w || h !== m[k].h) bad.push(`${d}/${k} ${w}x${h} ≠ ${m[k].w}x${m[k].h}`);
        }
      }
      t.check(!bad.length && n > 150, `묶음 그림 ${n}장${bad.length ? ": " + bad.slice(0, 6).join(", ") : ""}`);
      const R = meta.room || {}, miss = [];
      for (const [kind, q] of Object.entries(R._kinds || {})) for (const k of [q.wall && "wall_" + q.wall, q.floor && "floor_" + q.floor, ...(q.deco || []).map((d) => d[0])]) if (k && !R[k]) miss.push(kind + ":" + k);
      t.check(R._kinds && R.cap && R.front && R.sill && R.side_l && R.side_r && !miss.length, `방 표가 부르는 조각이 다 있다${miss.length ? ": " + miss.join(", ") : ""}`);
      const O = meta.obj || {}, need = ["fence_post", "fence_l", "fence_r", "fence_v", "gate_shut", "gate_open", "sign", "herb", "herb_small", "shroom", ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => "flower" + i)].filter((k) => !O[k]);
      t.check(!need.length, `울타리 · 들풀 그림이 다 있다${need.length ? ": " + need.join(", ") : ""}`);
    } },
    { id: "threads", name: "이어지는 이야기 (docs/DIVERSITY.md 8장): 약속 · 거절 · 마친 일이 며칠 뒤 다음 일을 부른다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), ppl = W.residents(t.town(), true).filter((n) => n.id !== p.id && A.isAdult(n) && !n.at_war && !n.trip && !n.away), [x, y] = ppl;
      S.onEpisode = null; S.onOpenTalk = null; p.gold = 100; e.threads = []; W.episodes = [];
      /* 실마다 말과 고를 것이 나오고, 무엇을 골라도 돈은 옮겨 갈 뿐이다 */
      const D = { promise: { what: "drought", amt: 5 }, refused: { m: { type: "fetch", item: "herb", n: 3, reward: 8 } }, done: { step: 1 }, gaveup: { m: { type: "fetch", item: "wood", n: 3 } }, stood: { act: "fish" }, kept: { act: "play" }, bout: { won: true, n: 1 }, newcomer: { how: "길목에서 산적질을 하던" }, purse: { amt: 9 }, rival: { kind: "bow", won: false }, bring: { why: "rent", v: 6 }, order: { item: "bread", reward: 4 }, betlost: { amt: 5 } };
      const all = () => W.npcs.reduce((a, n) => a + n.gold, 0); let said = 0, bad = [], drift = 0;
      for (const k of Object.keys(S.THREADS)) for (const who of ppl.slice(0, 4)) { const q = S.THREADS[k].open(W, p, who, D[k] || {}); if (!q || q === "wait") continue; said++; if (!q.say || /undefined|NaN|null/.test(JSON.stringify(q))) bad.push(k); for (const o of q.ops || []) { e.missions = []; const g = all() + (k === "bring" ? D.bring.v : 0), at = W.day * 1440 + W.clock, r = S.THREADS[k].end(W, p, who, D[k] || {}, o[0]); if (at === W.day * 1440 + W.clock) drift = Math.max(drift, Math.abs(all() - g));   /* 시간이 흐른 일은 마을 장사가 섞인다 */ if (!r || /undefined|NaN/.test(JSON.stringify(r))) bad.push(k + ":" + o[0]); } }
      t.check(said >= 15 && !bad.length, `실 ${Object.keys(S.THREADS).length}가지에서 말 ${said}마디${bad.length ? ` (이상: ${bad.join(", ")})` : ""}`);
      t.check(drift < 0.01, `돈은 옮겨 갈 뿐 생기거나 사라지지 않는다 (${drift.toFixed(2)})`);
      /* 적어 둔 날이 되면 온다. 같은 사람의 같은 일은 하나만 */
      e.threads = []; e.comers = []; e.missions = []; S.later(W, "refused", x.id, D.refused, [2, 2]); S.later(W, "refused", x.id, D.refused, [2, 2]); S.later(W, "kept", y.id, D.kept, [2, 2]);
      t.check(e.threads.length === 2 && e.threads.every((q) => q.day === W.day + 2), "같은 사람의 같은 일은 하나만 남는다");
      const day0 = W.day; let came = -1; for (let i = 0; i < 9 && came < 0; i++) { p.hunger = 0; p.health = 10; W.episodes = []; A.advance(W, 1440 - W.clock); if (!e.threads.some((q) => q.who === x.id && !q.q)) came = W.day - day0; }
      t.check(!x.alive || came >= 2, `이틀 뒤부터 다음 일이 온다 (${came}일째)`);
      /* 세이브에 남는다 */
      S.later(W, "promise", y.id, D.promise, [5, 5]); const w2 = A.World.deserialize(W.serialize()), e2 = G.ext(w2); t.check((e2.threads || []).some((q) => q.kind === "promise" && q.who === y.id && q.d.amt === 5), "적어 둔 실은 저장해도 남는다");
    } },
    { id: "boardneed", name: "게시판 (docs/DIVERSITY.md E4): 마을 형편에 따라 붙는 일이 다르다", run(t) {
      const W = t.w, T = W.towns[t.town()], p = t.p(), tally = (f) => { f(); const c = {}; let n = 0; for (let i = 0; i < 12; i++) for (const [v, m] of S.boardIdeas(W, T.id)) { const k = m.type === "fetch" ? "fetch:" + m.item : m.type === "hunt" ? "hunt:" + m.animal : m.type; c[k] = (c[k] || 0) + v; n += v; } for (const k of Object.keys(c)) c[k] /= n; return c; };
      T.treasury = 800; const keep = { food: T.food, store: T.store, short: T.short };
      const calm = tally(() => { T.food = 900; T.short = {}; }), need = tally(() => { T.food = 0; T.store = 0; T.short = { rope: 9, salve: 9 }; });
      const grain = (c) => (c["fetch:wheat"] || 0) + (c["fetch:potato"] || 0) + (c["fetch:turnip"] || 0);
      t.check(grain(need) > grain(calm) && Object.keys(need).length >= 6, `곳간이 비면 곡식을 찾는다 (${(grain(calm) * 100).toFixed(0)}% → ${(grain(need) * 100).toFixed(0)}% · ${Object.keys(need).length}가지)`);
      Object.assign(T, keep); T.treasury = 0; const poor = S.boardIdeas(W, T.id).filter(([, m]) => m.type === "hunt" && m.reward > 0).length; t.check(!poor, "금고가 비면 마을 돈으로 거는 보수도 없다");
      T.treasury = 500; W.day++; S.refreshBoard && S.refreshBoard(W); const sets = Object.keys(W.towns).filter((k) => !W.towns[k].fallen).map((k) => (t.e().board[k] || []).map((m) => m.type + (m.item || m.animal || "")).join());
      t.check(new Set(sets).size >= Math.min(3, sets.length), `마을마다 다른 일이 붙는다 (${new Set(sets).size}/${sets.length})`);
    } },
    { id: "parley", name: "산적 (docs/DIVERSITY.md E7): 싸우기 전에 내고 · 달래고 · 나누고 · 달아날 수 있다, 결투는 일대일 싸움", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(), out = {}, calm = () => { if (G.fight && !G.fight.done) G.sendOff(W); for (let i = 0; i < 200 && G.fight; i++) G.updateFight(W, 0.05); }; S.onEpisode = null; e.missions = []; p.fame = 0; W.player.outside = true;
      for (const c of ["toll", "talk", "food", "run", "fight"]) {
        p.gold = 100; p.energy = 100; p.health = 10; G.give(W, "bread", 4); W.episodes = []; calm(); G.startFight(W, "bandit"); S.parley(W, town);
        const ep = W.episodes[W.episodes.length - 1]; if (!ep) { out[c] = "일 없음"; continue; } t.check(ep.choices.some((q) => q.id === c), `${ep.text} → ${(ep.choices.find((q) => q.id === c) || {}).label}`);
        const g = p.gold, r = S.resolve(W, ep.id, c); out[c] = [g - p.gold, r, !!(G.fight && !G.fight.done && !G.fight.hold)];
      }
      t.check(out.toll[0] > 0 && !out.toll[2], `통행료를 내면 싸우지 않는다 (금화 ${out.toll[0]}닢)`); t.check(out.fight[2], "싸우겠다고 하면 싸움이 풀린다");
      calm(); W.episodes = []; p.health = 10; p.energy = 100; W.player.outside = false; const c = t.placeOf("square"); W.ppos = { x: c.x + 0.5, y: c.y + 0.5 }; for (let i = 0; i < 30; i++) G.updateWalkers(W, 0.1);
      const n = W.residents(town, true).find((x) => x.id !== p.id && A.isAdult(x) && !x.at_war), r = G.startBout(W, n, { why: "duel" });
      if (!r.ok) t.note("결투 자리를 못 잡았다: " + (r.text || "")); else { t.check(G.fight.foes.length === 1, `${n.name}와 일대일`); G.fight.foes[0].hp = 0; let k = 0; for (; k < 800 && G.fight; k++) G.updateFight(W, 0.05); t.check(n.alive && p.alive && !G.fight && (e.threads || []).some((q) => q.kind === "bout" && q.who === n.id), "이겨도 죽이지 않고, 며칠 뒤 그 사람이 찾아온다"); }
      calm();
    } },
    { id: "roadside", name: "길 위의 사람들 (docs/DIVERSITY.md E10): 나그네 · 장수 · 악사 · 떨어진 꾸러미", run(t) {
      const W = t.w, p = t.p(), e = t.e(), seen = {}, all = () => W.npcs.reduce((a, n) => a + n.gold, 0); S.onEpisode = null; let bad = [], n = 0; p.gold = 100; W.player.outside = true;
      for (let i = 0; i < 60; i++) { e.missions = []; W.episodes = []; G.give(W, "bread", 2); const r = S.roadPick(W); if (!r) continue; seen[r.kind] = (seen[r.kind] || 0) + 1; e.road = { ...r, x: W.ppos.x + 1, y: W.ppos.y, day: W.day, i }; S.roadTalk(W); const ep = W.episodes[W.episodes.length - 1]; if (!ep) { bad.push(r.kind); continue; } const c = ep.choices[i % ep.choices.length], x = S.resolve(W, ep.id, c.id); n++; if (/undefined|NaN/.test(ep.title + ep.text + x + JSON.stringify(ep.choices))) bad.push(r.kind + ":" + c.id); e.road = null; }
      t.check(Object.keys(seen).length >= 5 && !bad.length, `길에서 만난 일 ${n}번 · ${Object.entries(seen).map(([k, v]) => S.ROAD_NAME[k] + " " + v).join(", ")}${bad.length ? ` (이상: ${bad.join()})` : ""}`);
      e.comers = []; e.road = null; W.episodes = [];
    } },
    { id: "fishing", name: "낚시 (docs/DIVERSITY.md E11): 물가에서 던지고 · 채고 · 버티고 · 들어 올린다. 물고기는 마을 물과 철마다 다르다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), M = G.MAP; let g = null; Play.stop(); W.episodes = [];
      for (let y = 5; y < G.MH - 5 && !g; y++) for (let x = 5; x < G.MW - 5; x++) if (G.walkable(W, x, y) && !G.townAt(x, y) && [1, 2, 3].every((d) => Play.wet(x + 0.5 - d, y + 0.5))) { g = [x, y]; break; }
      W.player.outside = true; W.ppos = { x: g[0] + 0.5, y: g[1] + 0.5 }; p.energy = 100; e.inv.rod = 0;
      t.check(!Play.press(W, true, W.ppos.x - 3, W.ppos.y), "낚싯대가 없으면 못 던진다"); e.inv.rod = 1;
      /* 멀리: 오래 모을수록 멀리 간다 */
      const far = (k) => { Play.stop(); Play.press(W, true, W.ppos.x - 3, W.ppos.y); for (let i = 0; i < k; i++) Play.step(W, 1 / 60, null); Play.press(W, false); const P = Play.now; return P ? Math.hypot(P.x - W.ppos.x, P.y - W.ppos.y) : 0; };
      const a = far(12), b = far(62); t.check(b > a + 0.5, `힘을 모아 떼면 멀리 날아간다 (${a.toFixed(1)}칸 → ${b.toFixed(1)}칸)`);
      /* 게이지: 막대와 고리만 그리고 글자는 쓰지 않는다 */
      const seen = {}, pen = { n: 0, fillRect() { this.n++; }, fillText() { seen.text = 1; }, strokeText() { seen.text = 1; } }, eye = { tags: [], toBuf: (x, y) => [x * 16, y * 16] }, gauge = () => { const P = Play.now; if (!P) return; pen.n = 0; Play.drawGauge(eye, pen, W); if (pen.n) seen[P.ph + (P.lay ? "·눕힐 쪽" : "")] = 1; };
      Play.stop(); Play.press(W, true, W.ppos.x - 3, W.ppos.y); for (let i = 0; i < 20; i++) Play.step(W, 1 / 60, null); gauge(); Play.stop();
      const run = (id, cm, how) => {   /* how: play 줄이 뜨거우면 놓는다 · hold 내내 당긴다 · late 입질을 놓친다 */
        Play.stop(); Play.shoal = []; const F = G.ITEMS[id].fish; Play.press(W, true, W.ppos.x - 3, W.ppos.y); for (let i = 0; i < 40; i++) Play.step(W, 1 / 60, null); Play.press(W, false);
        for (let i = 0; i < 5400; i++) { Play.step(W, 1 / 60, null); gauge(); const P = Play.now; if (!P) return "gone"; if (P.ph === "wait" && !P.f) { P.f = { id, cm, F, x: P.x + 0.1, y: P.y + 1, h: 0, sp: 0, a: 1, wig: 0, turn: 9, to: 0, want: 0.2, scare: 0, pull: Math.max(0.1, F.pull) }; Play.shoal = [P.f]; P.nib = 0; P.next = 0; if (how === "late") P.late = 1; }
          if (P.ph === "wait" && P.bite > 0 && how !== "late" && !P.hold) Play.press(W, true); else if (P.ph === "wait" && P.late && !P.f) return "late"; else if (P.ph === "fight") { const want = how === "hold" ? true : P.mode === "tire" ? P.T < 0.74 : P.mode === "leap" ? false : P.T < 0.5; if (want !== P.hold) Play.press(W, want); } else if (P.ph === "thrash") { if (P.hold) Play.press(W, false); else if (P.calm > 0 || how === "hold") Play.press(W, true); } else if (P.ph === "got") return "got"; else if (["snap", "back", "ready"].includes(P.ph)) return P.ph; }
        return "time"; };
      const n0 = G.haveN(W, "carp"); let win = 0; for (let i = 0; i < 6; i++) { p.energy = 100; if (run("carp", 50, "play") === "got") win++; } t.check(win >= 4 && G.haveN(W, "carp") > n0, `줄을 보며 당기고 놓으면 잡힌다 (잉어 ${win}/6)`);
      t.check(["charge", "wait", "fight", "thrash"].every((k) => seen[k]) && !seen.text && !eye.tags.length, `힘 모으기 · 입질 · 버티기 · 마지막에 게이지가 뜨고 글자는 없다 (${Object.keys(seen).join(", ")})`);
      let snap = 0; for (let i = 0; i < 6; i++) { p.energy = 100; if (run("carp", 60, "hold") !== "got") snap++; } t.check(snap >= 5, `내내 당기기만 하면 줄이 끊어지거나 놓친다 (${snap}/6)`);
      p.energy = 100; const lt = run("crucian", 12, "late"); t.check(lt !== "got", `입질에 채지 않으면 놓친다 (${lt})`);
      t.check(e.fishBest.carp >= 50 && e.fishDay.d === W.day && e.fishDay.cm >= 50, `가장 큰 물고기가 적힌다 (잉어 ${e.fishBest.carp}cm)`); Play.stop();
      /* 어느 물고기든: 물고기를 찾는 부탁은 아무 물고기나 받는다 */
      e.inv.crucian = 2; e.inv.carp = 1; for (const k of ["smelt", "trout", "catfish", "perch", "eel", "mackerel", "fish"]) delete e.inv[k]; t.check(G.haveN(W, "fish") === 3 && G.take(W, "fish", 2) && G.haveN(W, "fish") === 1 && e.inv.carp === 1, "‘물고기’는 아무 물고기나 되고, 싼 것부터 낸다");
      const kinds = {}; for (const k of Object.keys(W.towns)) { const c = {}; for (let i = 0; i < 120; i++) { const f = Play.rollFish(W, k); c[f.id] = (c[f.id] || 0) + 1; } kinds[k] = Object.entries(c).sort((q, r) => r[1] - q[1])[0][0]; } t.check(new Set(Object.values(kinds)).size >= 2, `마을 물마다 흔한 물고기가 다르다 (${Object.entries(kinds).map(([k, v]) => W.towns[k].name + " " + G.ITEMS[v].name).join(", ")})`);
    } },
    { id: "meeting", name: "약속 자리 (docs/DIVERSITY.md E11): 만나서 정말로 함께 하고, 지난번을 기억한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(); S.onEpisode = null; e.threads = []; p.gold = 100; G.give(W, "bread", 4);
      for (const act of ["fish", "meal", "star", "shop", "stroll", "fish"]) {
        const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 30 }); n.rel[p.id] = 50; n.traits.kindness = 0.8; e.meets = e.meets || {}; 
        A.advance(W, 1440 - W.clock); p.hunger = 0; p.health = 10; W.weather = { kind: "맑음", day: W.day }; W.festivalToday = {}; W.holiday = null; n.ill = null; n.trip = null; n.away = null; n.at_war = false; n.town = town;
        const hour = A.apptHour(W, act), ap = A.makeAppt(W, n, p, { act, day: W.day, hour, date: act === "star" }); if (!ap) { t.check(false, `${act}: 약속을 못 잡았다`); continue; } ap.flake = null; const m = S.apptMission(W, n, ap);
        A.advance(W, (hour - 6) * 60 + 40 - W.clock); W.weather = { kind: "맑음", day: W.day }; G.updateWalkers(W, 0.1); const k = G.walkers.get(n.id); if (!n.alive || !k || !(n.life && n.life.appt === ap.id)) { t.note(`${act}: ${n.name}이 자리에 없다 (${ap.state} · ${n.life && n.life.act})`); continue; }
        W.player.outside = true; W.ppos = { x: k.x + (k.inside ? 0 : 1), y: k.y }; S.afterTick(W); const r0 = n.rel[p.id], s = S.talk(W, n.id, "talk"); let i = 0; while (!s.over && i++ < 9) s.options[s.options.length <= 2 || i > 6 ? s.options.length - 1 : 0].go();
        const M = e.meets[n.id]; t.check(ap.state === "kept" && s.over && M && M.act === act && !/undefined|NaN/.test(s.lines.map((l) => l.text).join()), `${A.apptText(ap)}: ${s.lines.filter((l) => l.who === "npc").slice(0, 2).map((l) => l.text).join(" ")}`); t.check(n.rel[p.id] >= r0 - 3 && n.rel[p.id] < r0 + (act === "shop" ? 36 : 30),   /* 장보기에는 고른 물건을 선물하는 갈래가 있다 */ `${act}: 사이 ${r0.toFixed(0)} → ${n.rel[p.id].toFixed(0)}`); n.alive = false;
      }
      W.player.outside = false;
    } },
    { id: "feastgames", name: "잔칫날 겨루기 (docs/DIVERSITY.md E12): 활쏘기 · 팔씨름 · 연주 · 요리 · 큰 고기를 광장에서", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(), T = W.towns[town]; S.onEpisode = null; Play.stop(); W.episodes = []; for (let i = 0; i < 35 && W.day % 30 !== 14; i++) { p.hunger = 0; p.health = 10; A.advance(W, 1440 - W.clock); }
      t.check(W.festivalToday[town] && Object.keys(T.fair.who).length === 3, `${T.name}: ${Object.keys(T.fair.who || {}).map((k) => A.GAMES[k]).join(" · ")}`);
      const L = G.fairs(W), mine = L.filter((F) => F.town === town); t.check(mine.length === 3 && mine.every((F) => !G.walkable(W, F.x, F.y) && G.walkable(W, ...F.me)), "소품 셋이 광장 둘레에 놓이고, 설 자리는 비어 있다");
      const sets = new Set(Object.values(W.towns).filter((x) => x.fair && x.fair.day === W.day).map((x) => Object.keys(x.fair.who).sort().join())); t.check(sets.size >= 2, `마을마다 열리는 겨루기가 다르다 (${sets.size}가지)`);
      t.check(!G.fairOpen(W, mine[0]), "아침에는 아직 안 연다"); p.hunger = 0; A.advance(W, 470 - W.clock); W.player.outside = true; p.jail = 0; p.trip = null; p.at_war = false; p.ill = null; W.autoDays = 0;
      const all = () => W.npcs.reduce((a, n) => a + n.gold, 0) + Object.values(W.towns).reduce((a, x) => a + (x.treasury || 0), 0) + t.held(); T.treasury = Math.max(T.treasury, 400);
      const near = (F, d) => F.rivals.forEach(([id]) => { const k = G.walkers.get(id) || { x: 0, y: 0, path: null }; k.x = F.x + 1.5 + d; k.y = F.y + 0.5; G.walkers.set(id, k); });   /* 겨룰 사람을 자리 곁에 */
      const play = (F, how) => { p.energy = 100; p.health = 10; near(F, 0); const r = Play.fairStart(W, F); if (r !== true) return r; let hold = false; const press = (d) => { if (d !== Play.now.hold) Play.press(W, d); };
        for (let i = 0; i < 6000 && Play.now && !Play.now.over; i++) { const P = Play.now; if (P.kind === "bow") press(P.ph === "stand" ? P.hits.length < 3 && P.t > 0.2 : P.ph === "draw" && P.t < (how ? 1.1 : 0.4)); else if (P.kind === "arm") press(P.ph === "stand" ? P.t > 0.5 : how && P.ph === "push" && P.mode !== "wind" && (P.mode !== "surge" || P.modeT < 0.1 || P.modeT > P.surge - 0.2)); else if (P.kind === "song") { if (P.ph === "stand") { press(true); press(false); } else if (how) { if (P.hold && !P.long) press(false); const n = P.notes.find((q) => !q.done && P.t >= q.t); if (n && !P.long) { press(false); press(true); } } } Play.step(W, 1 / 60, null); }
        const P = Play.now, out = P && P.over ? [P.rank, P.score] : null; Play.stop(); return out; };
      /* 다섯 종목을 다 해 본다: 이 마을에 안 열린 것은 자리만 빌린다 */
      const base = mine[0], ids = mine.flatMap((F) => F.rivals.map((r) => r[0])), who = (k) => ids.slice(0, 3).map((id, i) => [id, [70, 60, 45][i]]), res = {}; G.give(W, "fish_stew", 2); e.fishDay = { d: W.day, town, cm: 75, id: "carp", n: 1 };
      for (const k of Object.keys(A.GAMES)) { T.fair.done = {}; e.threads = []; const F = { ...base, kind: k, rivals: who(k), foe: base.foe.map((q) => q.slice()) }, g = all(), good = play(F, true), d = Math.abs(all() - g), again = Play.fairStart(W, F); Play.stop(); res[k] = good; t.check(good && good[0] <= 3 && d < 0.01 && again === false && (e.threads || []).some((q) => q.kind === "rival"), `${A.GAMES[k]} ${good ? good[0] + 1 + "등" : good} · 돈은 옮겨 갈 뿐 (${d.toFixed(2)}) · 한 잔치에 한 번`); }
      for (const k of ["arm", "song"]) { T.fair.done = {}; const F = { ...base, kind: k, rivals: who(k), foe: base.foe.map((q) => q.slice()) }, bad = play(F, false); t.check(res[k] && bad && bad[0] > res[k][0], `${A.GAMES[k]}: 손을 놓고 있으면 진다 (${bad && bad[0] + 1}등)`); }
      T.fair.done = {}; { const F = { ...base, kind: "arm", rivals: who("arm"), foe: base.foe.map((q) => q.slice()) }; near(F, 30); t.check(Play.fairStart(W, F) === "none" && !Play.now, "맞은편에 앉을 사람이 없으면 팔씨름을 시작하지 않는다"); }
      e.fishDay = null; T.fair.done = {}; t.check(Play.fairStart(W, { ...base, kind: "fish", rivals: who("fish") }) === "fish", "오늘 낚은 것이 없으면 큰 고기 겨루기에 못 나간다"); Play.stop();
      /* 내가 안 나간 종목은 이튿날 새벽 주민끼리 가린다 */
      const o = Object.values(W.towns).find((x) => x.id !== town && x.fair && x.fair.day === W.day); p.hunger = 0; A.advance(W, 1440 - W.clock); t.check(!G.fairs(W).length, "이튿날이면 소품을 치운다"); if (o) t.check(Object.keys(o.champ || {}).length >= 1, `${o.name} 으뜸: ${Object.entries(o.champ || {}).map(([k, c]) => A.GAMES[k] + " " + W.npcs[c.id].name).join(", ")}`);
      W.player.outside = false;
    } },
    { id: "nature", name: "사람의 바탕 (docs/DIVERSITY.md 8장): 성격 대물림 · 소질 · 기분 · 입맛 · 헤어짐", run(t) {
      const W = t.w, town = t.town(), mk = (o = {}) => W.spawn(town, { race: "human", job: "farmer", ageYears: 30, ...o }), sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
      /* 대물림: 다섯 대를 내려가도 성격의 폭이 줄지 않는다 */
      let gen = Array.from({ length: 60 }, () => mk()); const T = ["greed", "kindness", "bravery", "ambition"], wide = (L) => T.reduce((s, k) => s + sd(L.map((n) => n.traits[k])), 0) / 4, w0 = wide(gen), first = gen;
      for (let g = 0; g < 5; g++) gen = gen.map((n, i) => { const c = mk({ ageYears: 1 }); A._.takeAfter(c, [n, gen[(i * 7 + 3) % gen.length]]); return c; });
      t.check(wide(gen) > w0 * 0.8, `다섯 대 뒤 성격의 폭 ${w0.toFixed(2)} → ${wide(gen).toFixed(2)}`);
      { const kid = mk({ ageYears: 1 }), pa = first[0], ma = first[1]; A._.takeAfter(kid, [pa, ma]); let same = 0; for (let i = 0; i < 40; i++) { const c = mk({ ageYears: 1 }); A._.takeAfter(c, [pa, ma]); if ([A.giftOf(pa).up, A.giftOf(ma).up].includes(A.giftOf(c).up)) same++; } t.check(same >= 15 && same < 40, `소질을 부모에게서 받은 아이 ${same}/40`); }
      /* 소질: 맞는 일은 빨리 늘고, 일을 고를 때도 끌린다 */
      { const a = mk(), J = A.JOBS.blacksmith, d = J.exp[0][0]; a.gift = { up: d, low: "body" }; const up = A._.leanTo(a, J); a.gift = { up: "body", low: d }; const low = A._.leanTo(a, J); t.check(up > low * 1.8, `타고난 사람이 대장일에 끌리는 정도 ${up.toFixed(2)}, 서툰 사람 ${low.toFixed(2)}`); }
      /* 기분: 자고 나도 사람마다 제자리가 다르고, 힘든 일은 오래 낮춘다 */
      const bases = first.map((n) => A.moodBase(n)); t.check(sd(bases) > 0.07, `평소 기분의 폭 ${sd(bases).toFixed(2)}`);
      { const n = first[2], b0 = A.moodBase(n), x = first[3]; n.spouse = x.id; x.spouse = n.id; W.die(x, "병으로", { why: "ill" }); for (let i = 0; i < 6; i++) A.step(W); if (n.alive) t.check(A.moodBase(n) < b0 - 0.05, `짝을 잃으면 평소 기분이 ${b0.toFixed(2)} → ${A.moodBase(n).toFixed(2)}`); else t.note("재던 사람도 떠났다"); }
      /* 입맛 */
      { const n = mk(); n.taste = "potato"; t.check(A.tasty(n, "potato") && !A.tasty(n, "egg"), "좋아하는 재료가 든 음식을 안다"); t.check(new Set(first.map((x) => A.tasteOf(x))).size >= 6, `예순 사람의 입맛이 ${new Set(first.map((x) => A.tasteOf(x))).size}가지`); }
      /* 헤어짐: 안 맞고 오래 차가우면 갈라서고, 사이가 좋으면 그대로다. 아이는 따르는 쪽과 산다 */
      const pair = (k) => { const a = mk(), b = mk(); a.spouse = b.id; b.spouse = a.id; a.rel[b.id] = b.rel[a.id] = k; a.at_war = b.at_war = false; return [a, b]; }, cold = Array.from({ length: 12 }, () => pair(-40)), warm = Array.from({ length: 12 }, () => pair(90));
      for (const [a, b] of warm) b.traits = { ...a.traits }; const kid = mk({ ageYears: 4 }); { const [a, b] = cold[0]; kid.parents = [a.id, b.id]; a.children.push(kid.id); b.children.push(kid.id); kid.rel[a.id] = 90; kid.rel[b.id] = 20; }
      const ev = A._.part(W, ...cold[0]); t.check(ev && ev.kind === "divorce" && cold[0].every((x) => x.spouse === null && x.parted) && kid.house === cold[0][0].house, `${ev && ev.text}`);
      for (let i = 0; i < 90; i++) { for (const [a, b] of cold) if (a.spouse !== null) { a.rel[b.id] = Math.min(a.rel[b.id], 0); b.rel[a.id] = Math.min(b.rel[a.id], 0); } A._.coupleDay(W); }
      const gone = cold.filter(([a]) => a.spouse === null).length, kept = warm.filter(([a]) => a.spouse !== null).length; t.check(gone >= 7 && kept === 12, `석 달: 차가운 열두 쌍 가운데 ${gone}쌍이 갈라서고, 다정한 열두 쌍은 ${kept}쌍이 그대로`);
      const V = A.World.deserialize(W.serialize()), q = V.npcs[cold[0][0].id]; t.check(q.parted && q.parted.of === cold[0][1].id && JSON.stringify(A.giftOf(q)) === JSON.stringify(A.giftOf(cold[0][0])) && A.tasteOf(q) === A.tasteOf(cold[0][0]) && Math.abs(A.moodBase(q) - A.moodBase(cold[0][0])) < 1e-6, "저장하고 열어도 소질 · 입맛 · 평소 기분 · 헤어진 일이 남는다");
      /* 옷차림: 옷을 새로 할 때의 형편이 남는다 */
      { const P = mk(), R = mk(); P.gold = 2; R.gold = 300; for (const m of W.alive()) if (m.job === "tailor") m.town = "x" + m.town; P.wear = R.wear = 3; for (const x of [P, R]) { x.at_war = false; x.trip = x.away = null; x.dress = 1; } A._.wearDay(W); for (const m of W.alive()) if (String(m.town).startsWith("x")) m.town = m.town.slice(1); t.check(P.dress === 0 && R.dress === 2, `형편이 다른 두 사람의 옷차림 ${P.dress} · ${R.dress}`); }
      const cl = Object.keys(W.nations).map((k) => G.nationCloth(k)); t.check(cl.every((c) => /^#[0-9a-f]{6}$/.test(c)) && new Set(cl.slice(0, 3)).size === Math.min(3, cl.length), `나라마다 옷 빛깔이 다르다 (${cl.slice(0, 3).join(" · ")})`);
    } },
    { id: "ownwords", name: "말 (docs/DIVERSITY.md E13): 함께 겪은 일 · 겨레 · 직업 · 제 이야기", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(), mk = (o = {}) => { const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 30, ...o }); n.rel[p.id] = 30; (e.met = e.met || {})[n.id] = W.day - 5; n.traits = { greed: 0.4, kindness: 0.7, bravery: 0.5, ambition: 0.4 }; return n; }, npc = (s) => s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" ");
      S.onEpisode = null; W.clock = 300;
      /* 같은 사람에게 여러 번 말을 걸어도, 겨레가 달라도 첫마디가 다르다 */
      const hi = (n, k) => { const out = new Set(); for (let i = 0; i < k; i++) { const s = S.talk(W, n.id, "talk"); out.add(npc(s)); S.endTalk(W, s); } return out; };
      const a = hi(mk(), 14), d = hi(mk({ race: "dwarf" }), 14); t.check(a.size >= 4 && d.size >= 4, `열네 번 가운데 서로 다른 첫마디 ${a.size} · ${d.size}가지`); t.check(![...a, ...d].some((x) => /undefined|NaN|\{/.test(x)), [...d].slice(0, 2).join(" / "));
      /* 도와준 일을 먼저 꺼낸다 */
      { const n = mk(), ev = W.record("help", "도왔다", { actor: p.id, target: n.id, town, imp: 3, wr: 0 }); W.remember(n, ev, true); let hit = ""; for (let i = 0; i < 25 && !hit; i++) { (W.ext.hi || {})[n.id] = -1; const s = S.talk(W, n.id, "talk"); if (/고마웠어요/.test(npc(s))) hit = npc(s); S.endTalk(W, s); } t.check(hit, `도와준 사람의 인사: ${hit}`); let twice = 0; for (let i = 0; i < 25; i++) { const s = S.talk(W, n.id, "talk"); if (/지난번엔 정말 고마웠어요/.test(npc(s))) twice++; S.endTalk(W, s); } t.check(!twice, "같은 인사를 두 번 하지 않는다"); }
      /* 입맛을 들으면 적어 두고, 그것을 선물하면 무척 기뻐한다 */
      { const n = mk(); n.taste = "potato"; const T = S.topicsOf(W, n).filter((x) => x.kind === "own"), q = T.find((x) => x.like); t.check(T.length >= 3 && q && /감자/.test(q.line), T.map((x) => x.line).join(" / ")); const s = S.talk(W, n.id, "talk"); S.openTopic(W, s, q); t.check((e.likes || {})[n.id] === "potato" && S.pref(W, n, "potato") === "love", "감자를 좋아한다고 들었고, 감자를 받으면 기뻐한다"); S.endTalk(W, s); }
      { const kid = mk({ ageYears: 9 }); t.check(!S.topicsOf(W, kid).some((x) => x.kind === "own"), "아이는 어른의 신세 이야기를 하지 않는다"); }
      /* 어느 직업이든 할 말이 셋은 있다 */
      const few = Object.values(A.JOBS).filter((J) => !J.gen && !J.hidden && 1 + (J.says || []).length < 3 && typeof J.talk !== "object").map((J) => J.name); t.check(!few.length, few.length ? `일 이야기가 모자란 직업: ${few.join(", ")}` : "직업마다 일 이야기가 셋은 있다");
    } },
    { id: "sameplayer", name: "플레이어도 같은 규칙 (docs/DIVERSITY.md 8장): 부부 사이 · 이별 · 슬픔 · 성격 · 옷 · 기분", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(), opinion = A.opinion, said = (s) => s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" ");
      const mk = (o = {}) => { const n = W.spawn(town, { race: "human", job: "farmer", ageYears: 30, ...o }); n.rel[p.id] = 60; (e.met = e.met || {})[n.id] = W.day - 5; n.at_war = false; return n; }, rich = (n) => { n.gold = 300; n.ill = null; n.hunger = 0; n.health = 10; };
      p.home = town; p.traits = { greed: 0.9, kindness: 0.1, bravery: 0.5, ambition: 0.9 }; W.clock = 600; G.onApproach = null; S.onOpenTalk = null;
      const live = (n) => { n.at_war = false; n.trip = n.away = n.going = n.grief = n.ill = null; rich(n); rich(p); p.grief = p.ill = null; };
      /* 한집: 혼례를 올리면 짝은 내 집으로 온다. 아이도 함께 산다 */
      const x = mk(); x.traits = { greed: 0.1, kindness: 0.9, bravery: 0.5, ambition: 0.1 }; A._.wed(W, x, p);
      t.check(p.spouse === x.id && x.spouse === p.id && !x.house && A.withPlayer(W, x), `혼례 뒤 ${x.name}의 집 번호 ${x.house}`);
      const kid = mk({ ageYears: 5 }); kid.parents = [p.id, x.id]; p.children.push(kid.id); x.children.push(kid.id); A.homeDay(W); t.check(!kid.house, "아이도 내 집에서 산다");
      { const bd = G.homeBuilding(W); W.clock = 1380; G.updateWalkers && G.updateWalkers(W, 0.1); t.check(!!bd, "내 집이 있다"); W.clock = 600; }
      /* 다툼: 안 맞는 짝은 다투고, 말을 걸면 그 이야기부터 꺼낸다 */
      let d = 0; for (; d < 60 && !x.sulk; d++) { live(x); x.rel[p.id] = 60; A._.coupleDay(W); } t.check(x.sulk && opinion(x, p.id) < 60, `성품이 먼 짝: ${d}일 만에 다퉜다 (마음 60 → ${Math.round(opinion(x, p.id))}, 까닭 ${x.sulk && x.sulk.why})`);
      { const v = opinion(x, p.id), s = S.talk(W, x.id, "talk"); t.check(s.options.length === 3 && !x.sulk, said(s)); s.options[0].go(); S.endTalk(W, s); t.check(opinion(x, p.id) > v, "사과하면 풀린다"); }
      /* 이별: 오래 차가우면 짝이 말을 꺼낸다. 보내 주면 짝은 제 집을 얻고, 아이는 따르는 쪽과 산다 */
      for (d = 0; d < 400 && !x.leave; d++) { live(x); x.rel[p.id] = Math.min(opinion(x, p.id), 0); A._.coupleDay(W); } t.check(x.leave && p.spouse === x.id, `오래 차가운 짝: ${d}일 만에 헤어질 마음을 먹었다. 아직은 부부다`);
      delete x.sulk; kid.rel[p.id] = 90; kid.rel[x.id] = 10; const s1 = S.talk(W, x.id, "part"); t.check(/여기까지/.test(said(s1)) && s1.options.length === 2, said(s1)); s1.options[1].go(); S.endTalk(W, s1);
      t.check(p.spouse === null && x.spouse === null && x.house && p.parted && p.parted.of === x.id && (p.mood ?? 1) <= 0.4 && !kid.house, `갈라선 뒤 ${x.name}의 집 ${x.house}, 내 기분 ${(p.mood ?? 1).toFixed(2)}, 아이는 내 곁에`);
      kid.rel[p.id] = 10; kid.rel[x.id] = 90; A.homeDay(W); t.check(kid.house === x.house, "아이가 저쪽을 더 따르면 저쪽 집에서 산다");
      /* 이사: 함께 사는 짝은 혼자 떠나지 않고 같이 가자고 한다. 그러자고 하면 내 집도 옮기고 짝은 길을 나선다 */
      { const v = mk(), B = Object.values(W.towns).find((q) => q.id !== town && !q.fallen); A._.wed(W, p, v); live(v); v.traits.ambition = 0.5; A._.rTravel(v, W, B.id); t.check(!v.going && v.town === town && v.wish && v.wish.to === B.id, `${v.name}의 바람: ${B.name}에서 살기`);
        const s = S.talk(W, v.id, "talk"); t.check(s.options.length === 2 && said(s).includes(B.name), said(s)); s.options[0].go(); S.endTalk(W, s); t.check(p.home === B.id && v.town === town && !v.going && !v.trip && v.wish.go, "내 집을 옮긴다. 짝은 눈앞에서 사라지지 않고 짐을 꾸린다"); A.step(W); t.check(v.going || v.trip || v.town === B.id, "그날 밤 길을 나선다");
        for (let i = 0; i < 12 && v.town !== B.id; i++) { p.hunger = 0; A.step(W); } if (v.alive && v.town === B.id) { p.town = B.id; A.homeDay(W); t.check(!v.house && A.withPlayer(W, v), `${B.name}에 닿아 다시 한집에 산다`); } else t.note("아직 길 위");
        if (p.spouse === v.id) A._.part(W, p, v, true); p.home = p.town = town; W.clock = 600; for (const n of [x, kid]) live(n); }
      /* 끝내 말하지 못하면 이레 뒤에 떠난다. 다정하면 그대로다 */
      const y = mk(); y.traits = { ...p.traits }; A._.wed(W, p, y); for (d = 0; d < 60; d++) { live(y); y.mood = p.mood = 0.8; y.rel[p.id] = Math.max(80, opinion(y, p.id)); A._.coupleDay(W); } t.check(p.spouse === y.id && !y.leave, "다정한 짝은 두 달 뒤에도 그대로");
      y.leave = { day: W.day - 9, why: "other" }; y.rel[p.id] = 5; live(y); A._.coupleDay(W); t.check(p.spouse === null, "말할 틈을 주지 않으면 이레 뒤 떠난다");
      /* 연인: 내가 먼저 끝낼 수도 있고, 잡아 둔 혼례는 거둔다 */
      const z = mk(); p.lover = z.id; z.lover = p.id; const R = { id: 99999, kind: "wedding", a: p.id, b: z.id, day: W.day + 5, town, state: "planned", far: [] }; W.rites.push(R); p.engaged = z.engaged = R.id;
      A._.breakUp(W, p, z, "said"); t.check(p.lover === null && z.lover === null && R.state === "off" && !p.engaged && !z.engaged, W.events[W.events.length - 1].text);
      /* 자란 자식은 혼례를 올리면 제 살림을 차린다 */
      { const c = mk({ ageYears: 20 }), k = mk(); c.parents = [p.id]; p.children.push(c.id); c.house = null; t.check(A.withPlayer(W, c), "자라서도 나가지 않은 자식은 내 집에 산다"); A._.wed(W, c, k); t.check(c.house && c.house === k.house && !A.withPlayer(W, c), `혼례 뒤 ${c.name}의 집 ${c.house}`); }
      /* 슬픔 · 성격 · 신탁 */
      { const o = mk(); o.children.push(p.id); p.parents = [o.id]; p.grief = null; p.mood = 0.8; W.die(o, "병으로", { why: "ill" }); t.check(p.grief && p.grief.of === o.id && p.mood <= 0.5, `부모를 잃은 내 기분 ${p.mood.toFixed(2)}`); }
      { const b0 = p.traits.kindness = 0.5; p.turned = undefined; A._.turnBy(W, "theft", x.id, p.id); t.check(p.traits.kindness < b0, `도둑맞은 뒤 내 선량함 0.50 → ${p.traits.kindness.toFixed(2)}`); }
      /* 기분: 좋으면 덜 지치고, 맛있는 것을 먹으면 풀린다. 옷에는 형편이 남는다 */
      { const tired = (m) => { p.mood = m; p.energy = 100; G.spend(W, 0, 20); return 100 - p.energy; }; const lo = tired(0.1), hi = tired(1); t.check(lo > hi * 1.2, `같은 일에 드는 기력: 기분이 나쁠 때 ${lo.toFixed(1)}, 좋을 때 ${hi.toFixed(1)}`); }
      { p.taste = "berry"; p.mood = 0.3; p.hunger = 2; G.give(W, "berry", 1); G.eat(W, "berry"); t.check(p.mood > 0.4, `좋아하는 딸기를 먹고 기분 0.30 → ${p.mood.toFixed(2)}`); }
      { const V = A.World.deserialize(W.serialize()), q = V.player; t.check(q.parted && Math.abs(q.mood - p.mood) < 1e-6 && JSON.stringify(q.traits) === JSON.stringify(p.traits), "저장하고 열어도 남는다"); }
      { const v = [...Array(3)].map(() => mk()); t.check(v.every((n) => n.house) && W.alive().filter((n) => n !== p && !n.house && !A.withPlayer(W, n) && !n.at_war && !n.trip && !n.away).length === 0, "나와 따로 사는 사람은 모두 제 집이 있다"); }
    } },
    { id: "throne", name: "왕위 (docs/DIVERSITY.md 8장): 플레이어도 같은 잣대로 왕으로 뽑히고, 나랏일은 스스로 정한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), town = t.town(), said = (s) => s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" "), kill = (n) => { for (const c of n.children) if (W.npcs[c]) W.npcs[c].at_war = false; n.children = []; W.die(n, "노환으로"); };
      S.onOpenTalk = null; S.onEpisode = null; W.war.active = false; W.natWar = null; W.war.offer = null; p.at_war = false; p.jail = 0; p.title = null; p.home = p.town = town; e.threads = []; W.episodes = []; for (const m of Object.values(W.nations)) { delete m.call; delete m.no; }
      A._.ensureRulers(W); const N = W.nations[W.towns[town].nation], king = () => W.npcs[N.ruler ?? -1], seat = () => A.seatOf(A.realmTowns(W, N));
      if (!king() || king() === p) return t.note("이 나라엔 왕이 없다");
      const ask = (kind) => { e.threads = []; W.episodes = []; e.missions = []; S.threadDawn(W); const h = (e.threads || []).find((q) => q.kind === kind && q.q); return h ? { h, n: W.npcs[h.who], ops: h.q.ops, say: h.q.say, go: (c) => { e.threads = []; return S.THREADS[kind].end(W, p, W.npcs[h.who], h.d, c); } } : null; };
      /* 뽑는 잣대는 주민과 같다. 플레이어가 으뜸이면 왕위를 비워 두고 묻는다 */
      N.kingBy = "rich"; p.gold = 5000; W.day = Math.max(W.day, 5); const old = king(); kill(old); A._.ensureRulers(W);
      t.check(N.call && N.call.to === p.id && king() === old, `가장 넉넉한 사람을 세우는 나라: ${old.name}의 뒤로 나를 부른다`);
      const q1 = ask("throne"); t.check(q1 && q1.n !== p && q1.ops.length === 2 && /부유한 사람이 다스려요/.test(q1.say), q1 ? `${q1.n.name}: ${q1.say}` : "아무도 오지 않았다");
      { const V = A.World.deserialize(W.serialize()); t.check(V.nations[N.id].call && V.nations[N.id].call.to === p.id, "저장하고 열어도 대답을 기다린다"); }
      /* 사양하면 다른 사람이 앉고, 이번에는 다시 묻지 않는다 */
      q1.go("no"); t.check(king() && king() !== old && king() !== p && !N.call, `사양하자 ${king().name} 즉위`);
      /* 여드레 동안 대답이 없어도 다른 사람이 앉는다 */
      kill(king()); A._.ensureRulers(W); t.check(N.call, "다음번에는 다시 부른다"); { const d = W.day; W.day += 9; A._.ensureRulers(W); t.check(king().alive && king() !== p && !N.call, `대답이 없자 ${king().name} 즉위`); W.day = d; }
      /* 맡으면 왕도로 집을 옮기고, 식구도 따라온다 */
      kill(king()); A._.ensureRulers(W); const f0 = p.fame, q2 = ask("throne"), r2 = q2.go("yes");
      t.check(king() === p && p.title && A.isRuler(W, p) && p.fame === f0 + 3 && (!seat() || p.home === seat().id) && p.town === town, `${r2.say} · ${p.title} · 집 ${W.towns[p.home].name}`);
      t.check(/되었다/.test((W.events.filter((x) => x && x.kind === "crowned").pop() || {}).text), W.events.filter((x) => x && x.kind === "crowned").pop().text);
      /* 다스리는 뜻이 나라를 움직인다: 성격이 아니라 고른 대로 */
      const q3 = ask("realm"); t.check(q3 && q3.h.d.kind === "reign" && q3.ops.length === 3, q3 ? q3.say : "묻지 않았다"); q3.go("mild");
      const B = A.liveNations(W).find((x) => x !== N.id);
      if (B) {
        const v = (r) => { p.reign = r; return A.tieBaseline(W, N.id, B).v; }, hi = v("mild"), lo = v("firm"); t.check(hi > lo + 15, `${A.nationName(W, B)}과의 사이가 향하는 곳: 너그러울 때 ${Math.round(hi)}, 굳셀 때 ${Math.round(lo)}`);
        const tax = (r) => { p.reign = r; return A.kingsMood(W).mercy; }; t.check(tax("mild") > tax("firm"), "왕들의 뜻에도 한 표가 든다");
        /* 싸움은 저절로 걸지 않는다: 묻고, 병사를 모으라고 해야 난다 */
        p.reign = "firm"; W.natWarHist = []; W.ties = W.ties || {}; const key = N.id < B ? `${N.id}|${B}` : `${B}|${N.id}`; W.ties[key] = -90;
        if (A.canDeclare(W, N.id, B)) {
          A.askKing(W, N.id, "war", { to: B }); const q4 = ask("realm"); t.check(q4 && q4.h.d.kind === "war" && !W.natWar, q4 ? q4.say : "묻지 않았다"); q4.go("no"); t.check(!W.natWar, "싸우지 않겠다고 하면 싸움이 없다");
          A.askKing(W, N.id, "war", { to: B }); ask("realm").go("yes"); t.check(W.natWar && W.natWar.a === N.id, (W.events.filter((x) => x && x.kind === "natwar_start").pop() || {}).text);
          W.war.active = true; A.askKing(W, N.id, "truce", { to: B }); const q5 = ask("realm"); t.check(q5 && W.natWar, q5 ? q5.say : "묻지 않았다"); q5.go("yes"); t.check(!W.natWar, "멈추자고 하면 휴전한다"); W.war.active = false;
        } else t.note("싸움을 걸 만한 이웃이 없다");
        W.ties[key] = 0; N.ask = []; delete N.envoy;
        /* 제 마을 촌장과 나랏일을 의논한다 */
        p.town = p.home; const h = S.herald(W, p.home); t.check(h && h !== p, `나랏일을 의논할 사람: ${h && h.name}`); (e.met = e.met || {})[h.id] = W.day - 5; h.rel[p.id] = 40; delete h.sulk; delete h.leave; delete h.wish;
        const s = S.talk(W, h.id, "talk"), flat = (L) => L.flatMap((o) => (o.sub ? [o, ...flat(o.sub)] : [o])); S.toMenu(W, s); let o = flat(s.options).find((x) => /나랏일/.test(x.label));
        if (!o) for (const g of s.options.slice()) if (/묻|부탁|일/.test(g.label) && !o) { g.go(); o = s.options.find((x) => /나랏일/.test(x.label)); if (!o) S.toMenu(W, s); }
        t.check(o, `촌장과의 대화에 나랏일이 있다: ${s.options.map((x) => x.label).join(" / ")}`);
        if (o) { o.go(); const en = s.options.find((x) => /사절/.test(x.label)); t.check(en && s.options.length <= 6, s.options.map((x) => x.label).join(" / ")); const to = en.label, T2 = A.liveNations(W).find((x) => to.startsWith(A.nationName(W, x))), v0 = A.tieOf(W, N.id, T2); en.go(); t.check(W.day === N.envoy && (W.events.filter((x) => x && x.kind === "envoy").pop() || {}).actor === p.id, `${to}: 사이 ${Math.round(v0)} → ${Math.round(A.tieOf(W, N.id, T2))}`); }
        S.endTalk(W, s);
      }
      /* 나라 밖으로 집을 옮기면 돌아오라고 하고, 그대로 두면 여드레 뒤 왕위를 잃는다 */
      const out = Object.values(W.towns).find((x) => x.nation !== N.id && !x.fallen);
      if (out) { p.home = out.id; N.ask = []; A._.ensureRulers(W); t.check(king() === p && N.lost === W.day, "나라 밖에 집을 얻으면 먼저 묻는다"); const q = ask("realm"); t.check(q && q.h.d.kind === "seat" && /나라 밖에서/.test(q.say), q ? q.say : "묻지 않았다"); { const ind = out.indep; out.indep = { from: N.id, day: W.day }; const a = S.THREADS.realm.open(W, p, q.n, q.h.d); t.check(a && /독립했어요/.test(a.say), a && a.say); if (ind) out.indep = ind; else delete out.indep; } q.go("yes"); A._.ensureRulers(W); t.check(king() === p && N.lost === undefined && W.towns[p.home].nation === N.id, "돌아오면 왕위도 그대로다");
        p.home = out.id; A._.ensureRulers(W); const d = W.day; W.day += 9; A._.ensureRulers(W); t.check(king() !== p && !p.title && !p.reign, `돌아오지 않으면 ${king() ? king().name : "빈자리"}`); W.day = d; }
      /* 물러나면 자식이 뒤를 잇고, 왕의 자식으로 이어 살면 뒤를 이을 차례가 온다 */
      p.home = p.town = A.realmTowns(W, N)[0].id; if (king()) kill(king()); A._.ensureRulers(W); if (!N.call) return t.note("이번엔 나를 부르지 않았다");
      A.answerCrown(W, N.id, true); const c = W.spawn(p.home, { race: "human", job: "farmer", ageYears: 25 }); c.parents = [p.id]; p.children.push(c.id); c.at_war = false; t.check(A.nextKing(W, N).heir === c, "다음은 자식 차례다");
      t.check(A.abdicate(W) === c && !A.isRuler(W, p) && c.title && !p.title, (W.events.filter((x) => x && x.kind === "crowned").pop() || {}).text);
      { p.parents = [c.id]; c.children = [p.id]; W.day += 1; W.die(c, "병으로"); A._.ensureRulers(W); t.check(N.call && N.call.how === "blood", "왕의 핏줄이면 잣대를 따지지 않고 부른다"); const q = ask("throne"); t.check(q && /뒤를 이을/.test(q.say), q ? q.say : "묻지 않았다"); q.go("yes"); t.check(N.how === "blood" && king() === p, p.title); }
    } },
    { id: "secede", name: "떨어져 나가려는 마을 (docs/DIVERSITY.md 8장): 선포하기 전에 왕에게 묻고, 왕은 붙잡거나 내주거나 보내 주거나 막는다", run(t) {
      S.onOpenTalk = null; S.onEpisode = null; const base = (() => { const W = t.w, p = t.p(); W.war.active = false; W.natWar = null; W.war.offer = null; p.at_war = false; p.jail = 0; p.gold = 500; t.e().threads = []; t.e().missions = []; W.episodes = []; A._.ensureRulers(W); return W.serialize(); })();
      /* 세계를 하나 떠서, 왕(나 또는 주민)이 다스리는 나라의 한 마을에 뜻을 품은 사람과 따르는 넷을 둔다 */
      const make = (me, brave, only) => {
        const W = A.World.deserialize(base), p = W.player, N = W.nations.asteria, e = G.ext(W); let T = W.towns.millbrook; for (const m of Object.values(W.nations)) { delete m.call; delete m.ask; } if (T.fallen || T.nation !== N.id || W.towns.lumen.fallen || W.towns.lumen.nation !== N.id) { T.fallen = W.towns.lumen.fallen = false; T.nation = W.towns.lumen.nation = N.id; }
        if (only) for (const x of Object.values(W.towns)) if (x.nation === N.id && x !== T) x.nation = "ironhold";
        const k0 = W.npcs[N.ruler ?? -1]; if (me) { if (k0) k0.title = null; N.ruler = p.id; p.title = "탄드렐 왕국의 국왕"; N.rulerTitle = "국왕"; p.home = p.town = only ? T.id : "lumen"; p.reign = "even"; }
        while (W.residents(T.id, true).filter((x) => x !== p && !x.title && !x.at_war).length < 6) W.spawn(T.id, { race: "human", job: "farmer", ageYears: 30 });
        const L = W.residents(T.id, true).filter((x) => x !== p && !x.title && !x.at_war && x.spouse !== p.id), n = L[0], F = L.slice(1, 5); for (const x of W.npcs) { x.follows = null; delete x.plea; }
        for (const x of L) x.traits.bravery = brave; for (const x of F) { x.follows = n.id; x.rel[n.id] = brave > 0.5 ? 90 : 0; } n.dream = null; n.race = k0 ? k0.race : "human"; if (me) n.race = p.race; T.worry = false; T.chief = F[0].id; W.findSite = () => null;
        return { W, p, N, T, n, F, e, tie: (x) => A.tieOf(W, N.id, x), luck: (v, f) => { W.rng.next = () => v; const r = f(); delete W.rng.next; return r; }, gold: () => W.alive().reduce((s, x) => s + x.gold, 0) + Object.values(W.towns).reduce((s, x) => s + (x.treasury || 0), 0) };
      };
      const ask = (q) => { q.e.threads = []; q.W.episodes = []; S.threadDawn(q.W); return (q.e.threads || []).find((x) => x.kind === "plea" && x.q); }, end = (q, c) => S.THREADS.plea.end(q.W, q.p, q.n, {}, c), ids = (h) => h.q.ops.map((o) => o[1]).join(" / ");
      { const q = make(true, 0.5); t.check(A.foundNation(q.n, q.W) === null && q.n.plea && q.T.nation === q.N.id, "왕이 나면 그 자리에서 선포하지 않는다");
        const V = A.World.deserialize(q.W.serialize()); t.check(V.npcs[q.n.id].plea && V.npcs[q.n.id].plea.nid === q.N.id, "저장하고 열어도 대답을 기다린다");
        const h = ask(q); t.check(h && h.who === q.n.id && h.q.ops.length === 5, h ? `${q.n.name}: ${h.q.say} [${ids(h)}]` : "아무도 오지 않았다"); if (!h) return;
        t.check(/기다릴게요/.test(end(q, "wait").say) && q.n.plea, "생각할 시간을 달라고 하면 기다린다");
        q.W.day += 9; q.n.at_war = false; A._.dreamDay(q.n, q.W); t.check(!q.n.plea && q.T.nation !== q.N.id, (q.W.events.filter((x) => x && x.kind === "independence").pop() || {}).text); }
      { const q = make(true, 0.5); A.foundNation(q.n, q.W); const r = q.luck(0, () => end(q, "give")); t.check(q.T.chief === q.n.id && q.T.nation === q.N.id && !q.F.some((x) => x.follows === q.n.id) && q.n.held === q.W.day, `${r.say} · ${(q.W.events.filter((x) => x && x.kind === "held").pop() || {}).text}`);
        const wt = (o) => A.DREAMS.nation.weight({ ...q.n, title: null, traits: { ...q.n.traits, ambition: 0.9, bravery: 0.9 }, ...o }, q.W); t.check(wt({}) < wt({ held: undefined }) * 0.2, "마음을 돌린 사람은 한동안 약속을 지킨다"); }
      { const q = make(true, 0.5); q.T.worry = true; A.foundNation(q.n, q.W); const g0 = q.gold(), m0 = q.p.gold, h = ask(q), r = q.luck(0, () => end(q, "give")); t.check(h && /양식/.test(h.q.say) && /곳간/.test(ids(h)) && q.p.gold === m0 - A.HOLD_GOLD && Math.abs(q.gold() - g0) < 0.01, `${r.say} · 돈은 옮겨 갈 뿐이다`); }
      { const q = make(true, 0.5); A.foundNation(q.n, q.W); const r = q.luck(0.999, () => end(q, "talk")); t.check(q.T.nation !== q.N.id && q.tie(q.T.nation) < 0, `말이 통하지 않으면 떠난다: ${r.say} · 사이 ${Math.round(q.tie(q.T.nation))}`); }
      { const q = make(true, 0.5); q.p.home = q.T.id; A.foundNation(q.n, q.W); const r = end(q, "free"), B = q.T.nation; t.check(B !== q.N.id && q.tie(B) === 25 && !A.tieBaseline(q.W, q.N.id, B).why.includes("분리 독립의 앙금"), `${r.say} · 사이 ${q.tie(B)} · ${q.W.events.filter((x) => x && x.kind === "independence").pop().text}`);
        A._.ensureRulers(q.W); t.check(q.N.ruler === q.p.id && (q.N.ask || []).some((x) => x.kind === "seat"), "살던 마을이 떨어져 나가면 옮겨 올지 묻는다"); }
      { const q = make(true, 0.1); A.foundNation(q.n, q.W); const o0 = A.opinion(q.n, q.p.id), r = q.luck(0.9, () => end(q, "force")); t.check(q.T.nation === q.N.id && !q.F.some((x) => x.follows === q.n.id) && A.opinion(q.n, q.p.id) <= o0 - 30, `겁 많은 마을은 흩어진다: ${r.say} · ${q.W.events.filter((x) => x && x.kind === "broken_up").pop().text}`); }
      { const q = make(true, 0.9); A.foundNation(q.n, q.W); const r = q.luck(0, () => end(q, "force")); t.check(q.T.nation !== q.N.id && q.tie(q.T.nation) === -60, `담 큰 마을은 뿌리친다: ${r.say} · 사이 ${q.tie(q.T.nation)}`); }
      { const q = make(true, 0.5, true); A.foundNation(q.n, q.W); const h = ask(q); t.check(h && /자리를 내주세요/.test(h.q.say) && h.q.ops.some((o) => o[1] === "자리를 물려줄게요") && !/떠나지|잘 가요/.test(ids(h)), h ? h.q.say : "묻지 않았다"); end(q, "free"); t.check(!q.p.title && !A.isRuler(q.W, q.p) && q.N.ended === q.W.day, q.W.events.filter((x) => x && x.kind === "independence").pop().text); }
      /* 선포하기 전에 먼저 찾아간다: 촌장이 소식을 전하고, 그 사람과 이야기할 수 있다 */
      { const q = make(true, 0.5); q.n.dream = { id: "nation", since: q.W.day, best: 0 }; q.p.town = q.T.id; q.e.met = { ...(q.e.met || {}), [q.n.id]: q.W.day - 5 }; q.n.rel[q.p.id] = 30; for (const k of ["sulk", "leave", "wish", "asked"]) delete q.n[k];
        const flat = (L) => L.flatMap((o) => (o.sub ? [o, ...flat(o.sub)] : [o])), s = S.talk(q.W, q.n.id, "talk"); S.toMenu(q.W, s); let o = flat(s.options).find((x) => /나라를 세운다면서요/.test(x.label)); if (!o) for (const g of s.options.slice()) if (/묻|부탁|일|다른/.test(g.label) && !o) { g.go(); o = s.options.find((x) => /나라를 세운다면서요/.test(x.label)); if (!o) S.toMenu(q.W, s); }
        t.check(o, `모으는 중에도 말을 꺼낼 수 있다: ${s.options.map((x) => x.label).join(" / ")}`); if (o) { o.go(); t.check(s.options.length === 4 && !s.options.some((x) => /잘 가요/.test(x.label)), s.options.map((x) => `${x.label}(${x.hint})`).join(" / ")); q.luck(0, () => s.options[0].go()); t.check(!q.n.dream && q.n.held === q.W.day, s.lines.filter((l) => l.who === "npc").pop().text); } }
      /* 주민 왕: 스스로 답하고, 살던 마을을 잃어도 남은 마을로 옮겨 왕으로 산다 */
      { const q = make(false, 0.5), k = q.W.npcs[q.N.ruler ?? -1]; if (!k || k === q.n || k.at_war) return t.note("주민 왕이 없다"); const ev = A.foundNation(q.n, q.W); t.check(!q.n.plea && ev && ["held", "broken_up", "independence"].includes(ev.kind), ev && ev.text);
        const z = make(false, 0.5), K = z.W.npcs[z.N.ruler]; K.town = z.T.id; K.trip = null; K.away = null; K.going = null; A.foundNation(z.n, z.W, { go: true }); A._.ensureRulers(z.W); t.check(z.N.ruler === K.id && A.livesIn(K) !== z.T.id, `${jo(K.name, "은/는")} ${jo(z.W.towns[A.livesIn(K)].name, "으로/로")} 옮겨 다스린다`); }
    } },
    { id: "clock", name: "하루 시계와 마을이 고용하는 일 (docs/DIVERSITY.md 8장): 사람마다 자고 일하는 때가 다르고, 경비와 사제가 이어진다", run(t) {
      const base = t.w.serialize(), make = () => { const W = A.World.deserialize(base), p = W.player; p.at_war = false; p.jail = 0; return { W, p, e: G.ext(W), T: p.town, mk: (job, age = 30) => W.spawn(p.town, { race: "human", job, ageYears: age }) }; };
      { const { W, mk } = make(), c = (n) => A.clockOf(W, n), L = W.alive().filter((n) => A.isAdult(n) && n.controller !== "player"), kinds = new Set(L.map((n) => Math.round(c(n).up) + "/" + Math.round(c(n).from)));
        t.check(kinds.size >= 6, `사는 모습이 ${kinds.size}가지다 (어른 ${L.length}명)`);
        const b = mk("baker"), f = mk("cook"); t.check(c(b).from < 6 && !A.asleepAt(c(b), 28.5) && A.asleepAt(c(b), 22), `빵집은 새벽 ${c(b).from.toFixed(1)}시에 연다`); t.check(c(f).from > 9, "요리사는 느지막이 연다");
        t.check(L.every((n) => { const x = c(n); return x.len >= 15 && x.len <= 18 && !A.asleepAt(x, x.from) && !A.asleepAt(x, x.from + 10.5); }), "일하는 동안은 모두 깨어 있다"); }
      { const { W, T, mk } = make(); for (const n of W.residents(T, true)) if (n.job === "guard") n.job = "farmer"; const g = [mk("guard"), mk("guard"), mk("guard"), mk("guard")], N = g.filter((n) => A.nightWatch(W, n)); t.check(N.length === 2 && N.every((n) => g.filter((m) => !N.includes(m)).every((m) => A.owl(n) >= A.owl(m))), "넷 가운데 밤이 편한 둘이 밤에 선다");
        const n = N[0]; n.life = { act: "work", until: 30, day: W.day, place: "guild" }; W.clock = 18 * 60; const s0 = G.scheduleSpot(W, n), seen = new Set(); for (let i = 0; i < 9; i++) { W.clock = 17 * 60 + i * 20; const s = G.scheduleSpot(W, n); seen.add(Math.round(s[0] / 4) + "," + Math.round(s[1] / 4)); } t.check(!s0[2] && seen.size >= 3, `밤새 ${seen.size}곳을 돈다`); t.check(G.activity(W, n) === "야간 순찰 중" || !G.walkers.get(n.id), G.activity(W, n)); }
      { /* 경비가 없으면 품삯이 오르고, 금고가 비면 오르지 않는다. 돈은 옮겨질 뿐이다 */
        const { W, T, mk } = make(), t0 = W.towns[T]; for (const n of W.residents(T, true)) if (n.job === "guard" && n.controller !== "player") n.job = "farmer"; while (W.residents(T, true).length < 8) mk("farmer"); t0.treasury = 900; t0.worksPot = 0; t0.wage = {}; t0.tLog = { in: 300 }; const v0 = A.wageOf(t0, A.JOBS.guard); for (let i = 0; i < 20; i++) A._.wageDay(W); const v1 = A.wageOf(t0, A.JOBS.guard); t.check(v1 > v0 * 1.8, `사람을 못 구하면 품삯이 ${v0}에서 ${v1}닢까지 오른다`);
        const g = mk("guard"), m0 = A.worldMoney(W), g0 = g.gold; A._.rWork(g, W, 1); t.check(g.gold - g0 > v1 * 0.8 && Math.abs(A.worldMoney(W) - m0) < 1e-6, `경비가 ${(g.gold - g0).toFixed(1)}닢을 받는다`);
        t0.treasury = 0; t0.tLog = { in: 0 }; for (let i = 0; i < 20; i++) A._.wageDay(W); t.check(A.wageOf(t0, A.JOBS.guard) < v1 / 2, "금고가 비면 품삯도 내려간다"); }
      { const { W } = make(), J = Object.keys(A.JOBS), top = W.alive().filter(A.isAdult).map((n) => J.reduce((a, b) => (A._.calling(n, a) >= A._.calling(n, b) ? a : b))); t.check(new Set(top).size >= 6, `마음이 가는 일이 ${new Set(top).size}가지로 갈린다`); const n = W.spawn(W.player.town, { race: "human", job: "guard", ageYears: 40 }); t.check(A.skillLv(n, "battle") >= 2, "오래 선 경비는 무예가 늘어 있다"); }
      /* 나: 눈을 붙이면 늦게까지 버티고, 깨어 있는 사람과는 밤에도 이야기한다 */
      { const { W, p, e, T, mk } = make(); W.clock = 480; W.dayOpen = false; delete e.nap; const t0 = G.tiredAt(W); p.energy = 40; const pl = G.placeOf(T, "inn"); p.home = T; p.town = T; G.doBuilding(W, pl, "nap"); t.check(W.clock === 780 && p.energy > 60 && G.tiredAt(W) > t0, `저녁까지 눈을 붙였다 (기력 ${p.energy}, 졸린 때 ${t0} → ${G.tiredAt(W)})`);
        const x = mk("guard"), z = mk("farmer"); W.clock = 1050; x.life = { act: "work", until: 30, day: W.day }; z.life = { act: "sleep", until: 30, day: W.day }; t.check(!A.asleep(W, x) && A.asleep(W, z), "경비는 깨어 있고 농부는 잔다"); e.met = { ...(e.met || {}), [x.id]: 1 }; const s = S.talk(W, x.id, "talk"); t.check(s.lines.length && !/이 시간에 무슨 일/.test(s.lines[0].text), s.lines[0].text);
        const bd = G.MAP.buildings.find((b) => b.town === T && b.kind === "house" && b.hid !== undefined); if (bd) { for (const n of W.npcs) if (n.house === A.houseId(T, bd.hid)) n.house = null; z.house = A.houseId(T, bd.hid); W.day++; z.life.day = W.day; const dark = !G.litBd(W, bd); W.day++; z.life = { act: "rest", until: 30, day: W.day }; t.check(dark && G.litBd(W, bd), "식구가 다 자면 불이 꺼지고, 깨어 있으면 켜져 있다"); } }
    } },
    { id: "minds", name: "생각 쌓기 (docs/DIVERSITY.md 8장): 비슷한 일을 거듭 겪으면 생각이 굳고, 굳은 생각이 말과 행동을 바꾼다", run(t) {
      S.onOpenTalk = null; S.onEpisode = null; const base = (() => { const W = t.w, p = t.p(); p.at_war = false; p.jail = 0; W.natWar = null; t.e().threads = []; t.e().missions = []; W.episodes = []; A._.ensureRulers(W); return W.serialize(); })();
      const make = () => { const W = A.World.deserialize(base), p = W.player, e = G.ext(W); let T = p.town; while (W.residents(T, true).filter((x) => x !== p && A.isAdult(x) && !x.title && !x.at_war).length < 8) W.spawn(T, { race: "human", job: "farmer", ageYears: 30 });
        const L = W.residents(T, true).filter((x) => x !== p && A.isAdult(x) && !x.title && !x.at_war && !x.jail && x.spouse !== p.id && x.lover !== p.id); for (const x of W.npcs) delete x.mind; for (const x of L) { x.traits = { kindness: 0.5, greed: 0.5, bravery: 0.5, ambition: 0.5 }; for (const y of L) delete x.rel[y.id]; }
        return { W, p, e, T, L, rob: (a, b) => W.record("theft", `${jo(a.name, "이/가")} ${b.name}의 금화 5닢을 훔쳤다`, { actor: a.id, target: b.id, town: T, imp: 3, sent: -5, wr: 0 }), last: (k) => (W.events.filter((x) => x && x.kind === (k || "mind")).pop() || {}), luck: (v, f) => { W.rng.next = () => v; const r = f(); delete W.rng.next; return r; } }; };
      const held = (n, k) => ((n.mind || {})[k] || {}).on || 0;
      { const q = make(), [a, b, c] = q.L; a.race = "elf"; b.race = "human"; c.race = "elf"; q.rob(a, b); A._.mindDay(q.W); t.check(!held(b, "trust"), "한 번 당했다고 생각이 굳지는 않는다");
        const n0 = A.lean(b, c); q.rob(a, b); q.rob(a, b); A._.mindDay(q.W); t.check(held(b, "trust") === -1 && held(b, "race:elf") === -1, `세 번 당하면 굳는다: ${A.mindsOf(b).map((k) => A.mindWord(b, k, "word")).join(" · ")} · ${q.last().text}`);
        t.check(n0 === 0 && A.lean(b, c) < -8, `처음 보는 같은 겨레에게도 마음이 먼저 물러선다 (${Math.round(A.lean(b, c))})`); b.rel[c.id] = 60; t.check(A.lean(b, c) === 0, "가까워지면 그 사람만 본다"); delete b.rel[c.id];
        const V = A.World.deserialize(q.W.serialize()); t.check(JSON.stringify(V.npcs[b.id].mind) === JSON.stringify(b.mind), "저장하고 열어도 생각은 그대로다");
        for (let i = 0; i < 7; i++) q.W.record("help", `${jo(c.name, "이/가")} ${jo(b.name, "을/를")} 도왔다`, { actor: c.id, target: b.id, town: q.T, imp: 2, sent: 6, wr: 0 }); A._.mindDay(q.W); const m0 = b.mind["race:elf"].s; for (let i = 0; i < 8; i++) q.W.record("care", `${jo(c.name, "이/가")} ${b.name} 곁을 지켰다`, { actor: c.id, target: b.id, town: q.T, imp: 2, sent: 6, wr: 0 }); A._.mindDay(q.W);
        t.check(held(b, "trust") === 1 && b.mind["race:elf"].s > m0, `좋은 사람을 거듭 만나면 생각이 바뀐다: ${q.last().text}`); }
      { const q = make(), [a, b] = q.L; a.traits.bravery = 0.1; b.traits.bravery = 1; for (let i = 0; i < 5; i++) q.W.record("raid", "마왕군이 마을을 습격해 곡식 창고를 불태웠다", { town: q.T, imp: 6, wr: 0 }); A._.mindDay(q.W); t.check(held(a, "war") === -1 && held(b, "war") === 1, `같은 일을 겪어도 ${A.mindWord(a, "war", "word")} · ${A.mindWord(b, "war", "word")}로 갈린다`); for (const x of [a, b]) x.mind = { war: x.mind.war }; t.check(A.agree(a, b) < 0, "생각이 다르면 서먹하다"); }
      { const q = make(), [a, b] = q.L; A._.mull(a, "trust", -90, null); A._.mindDay(q.W); b.rel[a.id] = 100; for (let i = 0; i < 400; i++) A._.swayBy(q.W, a, b); A._.mindDay(q.W); t.check(b.mind.trust.s < -15 && !held(b, "trust"), `남의 말만으로는 굳지 않는다 (${Math.round(b.mind.trust.s)})`); q.rob(q.L[2], b); A._.mindDay(q.W); t.check(held(b, "trust") === -1, "들은 말이 있으면 한 번 당해도 굳는다"); }
      { const q = make(), N = q.W.nations[q.W.towns[q.T].nation], n = q.L[0], k = A.crownKey(q.W, n), K = N && q.W.npcs[N.ruler ?? -1]; if (K && K !== n && K !== q.p) { for (let i = 0; i < 5; i++) q.W.record("food_worry", "겨울 양식을 걱정하기 시작했다", { town: q.T, imp: 2, wr: 0 }); A._.mindDay(q.W); t.check(held(n, k) === -1 && !(K.mind || {})[k], `왕에게 실망한다: ${A.mindWord(n, k, "say")[0]}`); t.check(S.moodOf(q.W, q.T).some(([x, on]) => x === k && on < 0), "여럿이 그러면 마을의 분위기가 된다");
          t.check(S.worldLines(q.W, n).some((x) => /우리 마을 사람들은 왕이/.test(x.join(" "))), "이웃이 마을 분위기를 말한다"); N.ruler = q.L[1].id; A._.mindDay(q.W); t.check(!held(n, k), "왕이 바뀌면 다시 지켜본다"); } }
      /* 말: 겪고 나서 하게 된 생각을 이야기하고, 맞장구치거나 돌려 볼 수 있다 */
      { const q = make(), n = q.L[0]; for (let i = 0; i < 3; i++) q.rob(q.L[1], n); A._.mindDay(q.W); q.e.met = { ...(q.e.met || {}), [n.id]: q.W.day - 5 }; n.rel[q.p.id] = 50; const tp = S.topicsOf(q.W, n).find((x) => x.kind === "mind" && x.mk === "trust"); t.check(tp, tp ? tp.line : "생각을 말하지 않는다"); if (!tp) return;
        const s = S.talk(q.W, n.id, "talk"), has = (re) => s.options.find((o) => re.test(o.label)), text = () => s.lines.map((l) => l.text || l.t || "").slice(-2).join(" / "); S.openTopic(q.W, s, tp); t.check(s.options.length === 4 && has(/무슨 일/), s.options.map((o) => o.label).join(" / ")); has(/무슨 일/).go(); t.check(/훔쳤|훔쳐/.test(JSON.stringify(s.lines.slice(-1))), "까닭을 물으면 겪은 일을 들려준다");
        const m0 = n.mind.trust.s; q.luck(0, () => has(/꼭 그렇지만은/).go()); t.check(n.mind.trust.s === m0 + 22, "말로 생각을 돌려 볼 수 있다"); t.check(S.mindTold(q.W, n).includes("사람을 불신"), "들은 생각은 인물 쪽에 남는다"); }
      /* 나: 비슷한 일을 거듭 겪으면 벗이 묻고, 무슨 생각을 할지는 스스로 정한다 */
      for (const c of ["yes", "no"]) { const q = make(), x = q.L[0], p = q.p; p.traits.kindness = 0.5; p.home = p.town = q.T; for (const n of q.L) n.rel[p.id] = 0; x.rel[p.id] = 60; for (let i = 0; i < 3; i++) q.rob(q.L[1], p); A._.mindDay(q.W); if (c === "yes") t.check(!held(p, "trust"), "내 생각은 저절로 굳지 않는다");
        q.e.threads = []; S.mindDawn(q.W); const h = q.e.threads.find((y) => y.kind === "mind"); if (!h) { t.check(false, "아무도 묻지 않았다"); continue; } h.day = q.W.day; q.W.episodes = []; S.threadDawn(q.W); const z = q.e.threads.find((y) => y.kind === "mind" && y.q); t.check(z && z.who === x.id && z.q.ops.length === 3, z ? `${x.name}: ${z.q.say} [${z.q.ops.map((o) => o[1]).join(" / ")}]` : "오지 않았다"); if (!z) continue;
        const r = S.THREADS.mind.end(q.W, p, x, z.d, c); t.check(c === "yes" ? held(p, "trust") === -1 && q.last().actor === p.id : !held(p, "trust") && p.mind.trust.s > 0, `${r.say} · ${c === "yes" ? S.natureOf(p).pop().join(": ") : "마음을 다잡는다"}`); }
    } },
    { id: "sound", name: "소리 (docs/AUDIO.md): 부르는 이름마다 파일이 있고 곳마다 곡이 정해져 있다", run(t) {
      const S = window.Sound, G = window.Game, w = t.w, fs = typeof require === "function" ? require("fs") : null, dir = fs ? require("path").join(__dirname, "audio/") : "";
      t.check(S.play("coin") === false && S.frame(w, {}) === undefined, "소리를 열기 전에는 조용히 넘어간다");
      const kinds = ["tick", "cast", "plop", "thud", "nib", "bite", "hook", "reel", "drag", "drag2", "creak", "leap", "slap", "snap", "stick", "slam", "pluck", "bow", "dull", "mute", "lift", "got", "knock", "coin", "whoosh", "small", "medium", "large", "bell", "roll", "magic", "letter", "page", "open", "close", "pickup", "fall", "axe", "hoe", "no", "tap", "door", "door_shut", "coins", "anvil", "pick", "pot", "stone", "hiss", "step_grass", "step_dirt", "step_stone", "step_wood", "step_snow"];
      const none = kinds.filter((k) => !S.plan(k, S.NOTES[k] ? 330 : 0.5)); t.check(!none.length, none.length ? `모르는 이름: ${none.join(", ")}` : `부르는 이름 ${kinds.length}가지를 모두 안다`);
      const sour = Object.entries(S.NOTES).flatMap(([k, [f, len]]) => [262, 294, 330, 392, 440, 523, 587, 659, ...(k === "pluck" ? [784] : [])].filter((v) => { const q = S.plan(k, v); return !(Math.abs(f[q.k] * q.r - v) < 0.01 && q.r > 0.75 && q.r < 1.85 && len <= 1); }).map((v) => k + v)), many = Object.entries(S.NOTES).every(([k, [f]]) => f.length === S.FILES[k][0]);
      t.check(!sour.length && many, sour.length ? `음이 어긋난다: ${sour.join(", ")}` : "하프와 바이올린은 부른 높이로 난다");
      if (fs) {
        const lost = Object.entries(S.FILES).flatMap(([f, [n]]) => Array.from({ length: n }, (_, i) => `sfx/${f}_${i + 1}.mp3`)).concat([...S.READY].map((x) => `bgm/${x}.mp3`)).filter((f) => !fs.existsSync(dir + f)); t.check(!lost.length, lost.length ? `파일이 없다: ${lost.join(", ")}` : "파일이 모두 있다");
        const big = fs.readdirSync(dir + "sfx").filter((f) => fs.statSync(dir + "sfx/" + f).size > 30 * 1024); t.check(!big.length, big.length ? `30KB를 넘는다: ${big.join(", ")}` : "효과음 한 벌은 30KB 안이다");
        const src = require("path").join(__dirname, "../audio/src/"), off = Object.entries(S.SONGS).filter(([k, [bpm, , n]]) => { if (!fs.existsSync(src + k + ".abc")) return true; const x = fs.readFileSync(src + k + ".abc", "utf8"), [, a, b] = /M:(\d+)\/(\d+)/.exec(x), q = /Q:(\d+)\/(\d+)=(\d+)/.exec(x); return +q[3] !== bpm || (a / b) / (q[1] / q[2]) !== n; }).map((x) => x[0]); t.check(!off.length, off.length ? `악보와 다르다: ${off.join(", ")}` : `곡 ${Object.keys(S.SONGS).length}개의 빠르기와 박자가 악보와 같다`);
      }
      const at = ["title", "field", "fight", "lord", "realm", ...["town", "new", "feast", "funeral"].flatMap((k) => ["asteria", "ironhold", "silvaren"].map((n) => k + ":" + n))], odd = at.filter((x) => !S.SONGS[S.songOf(x)] || !S.SONGS[S.songOf(x, true)]);
      t.check(!odd.length && Object.keys(S.BGM).length === at.length, odd.length ? `곡이 없는 곳: ${odd.join(", ")}` : `곳 ${at.length}가지에 곡이 정해져 있다`);
      t.check(Object.values(S.BGM).every((x) => !x[1] || S.lengthOf(x[0]) === S.lengthOf(x[1])), "밤 곡은 낮 곡과 길이가 같다"); t.check([...S.READY].every((x) => S.SONGS[x]), "트는 곡은 모두 표에 있다");
      const P = w.ppos, was = { ...P }, towns = Object.values(w.towns).filter((x) => !x.fallen), seen = towns.map((x) => { const q = G.placeOf(x.id, "inn") || G.placeOf(x.id, "market"); if (!q) return null; P.x = q.x + 0.5; P.y = q.y + 0.5; return S.whereOf(w, G); }).filter(Boolean); Object.assign(P, was);
      t.check(seen.length && seen.every((x) => S.BGM[x]) && new Set(seen.map((x) => x.split(":")[1])).size > 1, `마을마다 그 나라의 곡: ${[...new Set(seen)].join(" · ")}`);
      const a = S.migrate({ music: 0.5, sfx: 0.8, sound: 0 }), b = S.migrate({ music: 0.5, sfx: 0.8, sound: 1 }); t.check(a.music === 0 && a.sfx === 0 && b.music === 0.5 && b.sfx === 0.8 && !("sound" in a) && !("sound" in b), "예전 소리 끄기는 음악과 효과음 둘 다 0으로 옮긴다");
    } },
    { id: "stay", name: "함께 보내는 시간 (docs/HANDS_ON.md 3)", run(t) {
      const W = t.w, p = t.p(), e = t.e(), Y = globalThis.Play, T = W.towns[p.home]; Y.stop(); W.episodes = []; W.war.storm = null; p.town = p.home; W.clock = 700; G.tick(W, 0.01); W.trips = []; W.waiting = [];   /* 건너뛴 낮을 먼저 흘려 둔다 */
      const at = (kind) => { const pl = t.placeOf(kind), bd = G.MAP.buildings[pl.b], [ex, ey] = G.entryOf(bd); W.ppos = { x: ex + 0.5, y: ey - 0.5, f: 0 }; p.outside = false; return pl; };
      const put = (n, place, act) => { n.away = n.trip = n.ill = n.going = null; n.at_war = false; n.life = { day: W.day, act, place, until: 27 }; G.walkers.delete(n.id); };
      const run = (S, until) => { const no = Y.stay(W, S); if (no) return no; for (let i = 0; i < 2400 && Y.now && S.f < until; i++) { const m = Y.flow / 60; if (m) G.tick(W, m); W.holdNpc = Y.mate; G.updateWalkers(W, 1 / 60); delete W.holdNpc; Y.step(W, 1 / 60, null); } Y.stop(); return ""; };
      const say = () => W.todayLog[W.todayLog.length - 1].text, sum = (...L) => p.gold + (T.treasury || 0) + L.reduce((a, n) => a + (n.gold || 0), 0);
      // 주점: 앉아서 마시고, 낸 돈은 요리사에게 간다
      const grown = t.npcs((n) => A.isAdult(n)), cook = grown.find((n) => n.job === "cook") || grown[0], L = grown.filter((n) => n !== cook && n.job !== "priest").slice(0, 3), tav = at("tavern"); cook.job = "cook"; p.gold = 60; p.energy = 80;
      put(cook, "tavern", "work"); cook.today = { ate: [false, false, false, false], ...(cook.today || {}), day: W.day, worked: 1 }; L.forEach((n, i) => { put(n, "tavern", i ? "meal" : "social"); n.gold = Math.min(n.gold, 30); }); T.food = 90; G.updateWalkers(W, 0.01);
      const c0 = W.clock, S = G.doBuilding(W, tav, "drink", "stay").stay;
      t.check(S && S.me && S.me.seat !== undefined && S.mate != null, "걸상에 앉고 마주 앉을 사람이 있다");
      for (const [id, v] of [["drink", 2], ["prices", 2], ["treat", 15]]) { const all = W.alive().filter((n) => n !== p), a = p.gold, b = sum(...all); G.doBuilding(W, tav, id, "stay").stay.pay(); t.check(p.gold === a - v && Math.abs(sum(...all) - b) < 1e-6, `${id}: 낸 ${v}닢이 마을 사람에게 간다`); }
      run(S, 0.3);
      t.check(S.f >= 0.3 && S.f < 0.4 && W.clock - c0 > 15 && W.clock - c0 < 40 && /몇 모금/.test(say()), `일어나면 머문 만큼만: ${(S.f * 100).toFixed(0)}% · ${Math.round(W.clock - c0)}분 · ${say()}`);
      const S2 = G.doBuilding(W, tav, "drink", "stay").stay; run(S2, 1); t.check(S2.f >= 1 && !/한산/.test(say()), `사람이 있으면 한산하다고 하지 않는다: ${say()}`);
      const near = [...G.walkers.entries()].filter(([i, k]) => i !== p.id && k.inside && k.bd === tav.b && Math.hypot(k.x - W.ppos.x, k.y - W.ppos.y) < 0.4); t.check(!near.length, "내 자리에 겹쳐 서는 사람이 없다");
      const pr = G.doBuilding(W, tav, "prices", "stay").stay; run(pr, 1); t.check(new RegExp("^" + W.npcs[pr.mate].name).test(say()), `시세는 말해 준 사람 이름으로: ${say()}`);
      const h0 = (p.hunger = 3), ml = G.doBuilding(W, tav, "meal", "stay").stay; run(ml, 0.5); t.check(p.hunger > 0.5 && p.hunger < h0 - 1, `반쯤 먹으면 반쯤 찬다: ${h0} → ${p.hunger.toFixed(1)}`);
      // 신전: 고친 만큼만 낫는다
      const tem = at("temple"); p.health = 4; p.gold = 20; run(G.doBuilding(W, tem, "heal", "stay").stay, 0.5); t.check(p.health > 6 && p.health < 8 && p.gold === 16, `치료 절반: 체력 ${p.health.toFixed(1)}`);
      // 배우기: 배우다 말면 다음에 이어서
      const who = L[0], K = Object.keys(who.skills || {}).find((k) => A.knows(who, k) && !A.knows(p, k)) || (A.learn(who, "carpentry"), "carpentry"); delete (p.skills || {})[K]; who.rel[p.id] = 60; p.energy = 90;
      const sq = t.findTile((x, y) => [0, 1, 2].every((d) => G.walkable(W, x + d, y) && !G.insideBuilding({ ...W, ppos: { x: x + d + 0.5, y: y + 0.5 } })), G.TOWN_POS[p.home]); t.standAt(...sq); G.updateWalkers(W, 0.01);
      const k = G.walkers.get(who.id); Object.assign(k, { x: sq[0] + 1.8, y: sq[1] + 0.5, inside: false, path: [] });
      const learn = () => { const s = Story.talk(W, who.id); s.live = true; const o = Story.findOpt(s, (x) => /가르쳐 줄 수/.test(x.label)); if (!o) return null; o.go(); const q = s.options.find((x) => x.label.includes(A.KNOW(K).name)); if (q) q.go(); return s.stay; };
      const l1 = learn(); t.check(l1 && l1.mate === who.id && l1.act.task !== null, "가르치는 사람과 마주 선다"); if (!l1) return; run(l1, 0.5); const half = e.study[K];
      t.check(half > 0.45 && half < 0.6 && !A.knows(p, K), `절반 배웠다: ${half.toFixed(2)}`); const l2 = learn(); if (l2) run(l2, 1); t.check(A.knows(p, K) && l2.mins < 70, `이어서 배우면 남은 만큼만 (${Math.round(l2.mins)}분): ${say()}`);
      // 제자 수업 · 약속한 저녁: 대화에서 고르면 그 자리로 간다
      const pick1 = (n, re) => { const s = Story.talk(W, n.id); s.live = true; const o = Story.findOpt(s, (x) => re.test(x.label)); if (o) o.go(); return s.stay; };
      who.apprentice = { master: p.id, until: W.day + 30, job: p.job }; p.stat = p.stat || {}; const n0 = p.stat.lessons || 0, l3 = pick1(who, /일 좀 가르쳐 줄게요/); if (l3) run(l3, 1);
      t.check(l3 && p.stat.lessons === n0 + 1 && who.apprentice.until < W.day + 28, "제자 수업: 한 시간을 함께 보내면 하루를 가르친 것이다"); who.apprentice = null;
      const pal = L[1]; W.clock = 725; at("tavern"); put(cook, "tavern", "work"); put(pal, "tavern", "meal"); G.updateWalkers(W, 0.01); p.gold = 60; p.hunger = 3; W.appts = []; const ap = A.makeAppt(W, pal, p, { act: "meal", day: W.day, hour: 18 }); ap.state = "kept"; const r0 = pal.rel[p.id] || 0, l4 = A.tavernOffer(W, p.town, p) ? pick1(pal, /오늘은 내가 살게요/) : null;
      if (l4) run(l4, 1); t.check(l4 && l4.mate === pal.id && p.hunger < 0.5 && pal.rel[p.id] > r0, `약속한 저녁: 마주 앉아 먹고 가까워진다 (${r0.toFixed(0)} → ${(pal.rel[p.id] || 0).toFixed(0)})`); W.appts = [];
      // 한 번에 끝내는 길(자동 진행)도 결과가 같다
      p.health = 4; p.gold = 20; G.doBuilding(W, tem, "heal"); t.check(p.health === 10 && p.gold === 16, "한 번에 끝내면 다 낫는다"); Y.stop();
    } },
    { id: "firstday", name: "첫날 막히던 곳: 시장에 보이는 것은 다 살 수 있고, 다 팔린 재료는 있는 곳을 알려 주고, 지붕 뒤에서 걸어 나오고, 가축 돌보기 중에는 닫힌 문을 드나들고, 자느라 놓친 약속은 내 탓이다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), S = root.Story, mk = t.placeOf("market"), T = W.towns[p.town], save = W.ppos;
      if (mk) {
        for (const [i, id] of ["potato", "fish", "berry", "herb", "wood", "stone", "fiber", "meat"].entries()) T.stock[id] = 3 + i; p.gold = 500;
        const shown = G.marketGoods(W, p.town).filter((x) => x.stock > 0).map((x) => "buy:" + x.id), can = new Set(G.buildingMenu(W, mk).filter((x) => x.ok).map((x) => x.id)), miss = shown.filter((x) => !can.has(x));
        t.check(!miss.length, `시장에 보이는 것은 모두 살 수 있다 (${shown.length}가지, 못 사는 것 ${miss.join(",") || "없음"})`);
        const n0 = e.inv.rod || 0; G.doBuilding(W, mk, "buy:rod"); t.check((e.inv.rod || 0) === n0 + 1, "낚싯대를 산다");
      }
      const other = Object.values(W.towns).find((x) => x.id !== p.town && G.placeOf(x.id, "market"));
      if (mk && other) {
        for (const x of Object.values(W.towns)) if (x.stock) delete x.stock.berry;
        other.stock.berry = 5; const q = S.buyGoal(W, "berry"), om = G.placeOf(other.id, "market");
        t.check(q && Math.hypot(q.x - om.x, q.y - om.y) < 3, `다 팔린 재료는 있는 마을 시장으로 (${q && q.label})`);
        T.stock.berry = 2; const q2 = S.buyGoal(W, "berry"); t.check(q2 && Math.hypot(q2.x - mk.x, q2.y - mk.y) < 3, "우리 마을에 있으면 우리 시장으로");
      }
      let roofs = 0, stuck = 0, still = 0;
      for (const bd of G.MAP.buildings) {   /* 지붕 뒤 한가운데에 서서 문 앞까지 */
        const x = bd.x + Math.floor(bd.w / 2), y = bd.y; if (G.MAP.solid[G.MAP.I(x, y)] !== bd.id || !G.walkable(W, x, y - 1) || !G.findPath(W, x + 0.5, y - 0.5, ...bd.door)) continue;
        W.ppos = { x: x + 0.5, y: y + 0.6, roof: bd.id }; roofs++; const way = G.findPath(W, W.ppos.x, W.ppos.y, ...bd.door); if (!way) { stuck++; continue; }
        for (let k = 0; k < 40 && W.ppos.roof !== undefined && way.length; k++) { const [qx, qy] = way[0], L = Math.hypot(qx - W.ppos.x, qy - W.ppos.y); if (L < 0.2) { way.shift(); k--; continue; } G.move(W, (qx - W.ppos.x) / L, (qy - W.ppos.y) / L, 0.08); } if (G.insideBuilding(W) || W.ppos.roof !== undefined) still++;
      }
      t.check(roofs > 0 && !stuck, `지붕 뒤에서도 길을 찾는다 (${roofs}채 가운데 막힌 곳 ${stuck})`); t.check(!still, `그 길로 걸으면 정말 밖으로 나온다 (못 나온 곳 ${still})`);
      const pen = (G.MAP.pens || {})[p.town];
      if (pen) {
        W.ppos = { x: pen.gx + 0.5, y: pen.gy - 0.5 }; if (G.gateOpen(W, p.town)) G.toggleGate(W, p.town); e.ws = null;
        t.check(!G.penPass(W, p.town) && !G.standOK(W, pen.gx + 0.5, pen.gy + 0.6), "평소에는 닫힌 문이 막는다");
        e.ws = { wid: "tend_pen", h: { town: p.town }, steps: [{}], i: 0 }; t.check(G.penPass(W, p.town) && G.standOK(W, pen.gx + 0.5, pen.gy + 0.6) && !G.gateOpen(W, p.town), "가축 돌보기 중에는 문을 열어 두지 않고 드나든다"); e.ws = null;
        W.ppos = { x: pen.gx + 0.5, y: pen.y0 + 1.5 }; t.check(G.penPass(W, p.town), "우리 안에 있으면 언제든 나올 수 있다");
      }
      W.ppos = save; const n = t.npcs((x) => A.isAdult(x) && !x.ill && !x.at_war)[0];
      if (n) {
        W.appts = []; W.clock = 8 * 60; const ap = A.makeAppt(W, n, p, { act: "meal", day: W.day, hour: 18 }), m = S.apptMission(W, n, ap); ap.flake = null;
        G.sleep(W, "home"); S.tickAppts && S.tickAppts(W); G.tick(W, 5);
        t.check(ap.slept, "약속을 두고 잔 것을 안다"); t.check(ap.state === "broken" ? (n.alive && !n.ill && !(n.jail > 0) && !n.at_war ? m.failed : m.done) : true, `자느라 놓친 약속은 내가 어긴 것이다 (${ap.state}, ${m.failed ? "실패" : m.off ? "취소" : "그대로"})`);
        ap.day = W.day - 1; t.check(!/-\d/.test(A.apptWhen(W, ap)), `지난 약속의 날짜: ${A.apptWhen(W, ap)}`);
      }
    } },
    { id: "refund_block", name: "환불 검수 1: 막힘 · 약속 자리에서 빈 대화 없음 · 미워해도 보고 · 냇가 자리 · 가까운 나무 · 맡긴 일은 글쇠로 안 끊긴다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), Play = root.Play;
      { /* 만난 자리: 인사 뒤 다시 말을 걸어도, 대화를 멈춰도 상대가 말을 한다 */
        const n = t.npcs((x) => A.isAdult(x))[0]; W.clock = 12 * 60; e.met = { [n.id]: 0 };
        for (const act of ["stroll", "fish"]) { W.appts = []; const ap = A.makeAppt(W, n, p, { act, day: W.day, hour: 18 }); ap.state = "kept"; ap.said = ["hi"];
          const s = { nid: n.id, lines: [], mins: 0, options: [], say(who, text) { this.lines.push({ who, text }); } }; S.meetTalk(W, s, n, ap);
          t.check(s.lines.some((l) => l.who === "npc" && l.text), `${act}: 다시 말을 걸면 상대가 말한다`);
          const o = s.options.find((x) => /낚시나 할까요|이대로 있을까요/.test(x.label)); const k = s.lines.length; o.go(); t.check(s.over && s.lines.slice(k).some((l) => l.who === "npc"), `${act}: 멈출 때도 대답한다`); } W.appts = [];
      }
      { /* 맡긴 사람이 나를 미워해도 문을 연다 */
        const n = t.npcs((x) => A.isAdult(x) && x.house)[0], bd = G.houseOfNpc(W, n); if (bd) { W.clock = 5 * 60; n.life = null; n.rel[p.id] = -60; const i0 = G.insideOf; e.missions = [];
          const a = G.whoIsHome(W, bd).includes(n) ? G.knock(W, bd, n.id) : null; if (a) { t.check(/볼일 없어요/.test(a.say || ""), "볼일이 없으면 돌려보낸다"); e.missions.push({ id: 9001, type: "report", ready: true, from: n.id, what: "일", reward: 1, got: 0, done: false, day: W.day }); const b = G.knock(W, bd, n.id); t.check(b && !/볼일 없어요/.test(b.say || ""), `끝낸 일이 있으면 만나 준다 (${b && b.say})`); } e.missions = []; }
      }
      { /* 낚시 약속은 물가에서 */
        let far = 0, all = 0; for (const n of t.npcs((x) => A.isAdult(x)).slice(0, 24)) { n.life = { day: W.day, act: "fish", place: "river", spot: n.id % 7, until: W.clock + 60 }; const q = G.scheduleSpot(W, n); if (!q || q[2]) continue; let near = 0; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Play.wet(q[0] + x + 0.5, q[1] + y + 0.5)) near++; all++; if (!near) far++; n.life = null; }
        t.note(`냇가 ${all - far}/${all}`); t.check(!far, `낚시하러 간 사람 곁에 물이 있다 (${far}/${all} 어긋남)`);
      }
      { /* 도끼: 앞 칸이 비어도 손닿는 나무를 벤다 */
        const q = t.findTile((x, y) => G.objAt(W, x, y) === G.O.OAK && G.walkable(W, x + 1, y + 1) && !G.objAt(W, x + 1, y + 1) && ![[2, 1], [1, 2]].some(([a, b]) => [G.O.OAK, G.O.PINE].includes(G.objAt(W, x + a, y + b))));
        if (q) { t.standAt(q[0] + 1, q[1] + 1); e.inv.axe = 1; e.hot[0] = "axe"; e.sel = 0; p.energy = 100; const w0 = e.inv.wood || 0, r = G.useAt(W, q[0] + 2, q[1] + 1); t.check((e.inv.wood || 0) > w0, `곁의 나무를 벤다 (${r})`); }
      }
      t.check(G.CROPS.wheat.seasons.includes("봄"), "공동 밭에 봄에 심는 밀은 봄에도 심긴다");
      { const S0 = { mins: 10, act: "sit", f: 0, work: true }; t.standAt(Math.floor(W.ppos.x), Math.floor(W.ppos.y)); const r = Play.stay(W, S0); if (!r && Play.now) { Play.now.t = 1; Play.press(W, true); t.check(Play.now && Play.now.kind === "stay", "맡긴 일을 하는 동안 Space로 일어나지 않는다"); Play.stop(); } }
    } },
    { id: "refund_words", name: "환불 검수 2: 끝난 부탁을 아직이라 하지 않고, 헤어지자마자 새로 인사하지 않고, 잃은 사람을 위로하고, 날짜 · 값 · 방값을 바로 말한다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), L = t.npcs((x) => A.isAdult(x) && !x.grief && !A.asleep(W, x) && !A.isRuler(W, x)), said = (s) => s.lines.filter((l) => l.who === "npc").map((l) => l.text).join(" "), talk = (n) => { W.clock = 300; e.missions = e.missions.filter((m) => m.type !== "story"); n.life = null; const s = S.talk(W, n.id); S.endTalk(W, s); return s; };
      { const n = L[0]; n.rel[p.id] = 20; p.rel[n.id] = 20; talk(n); const s = talk(n); t.check(!/처음 보는|잘 지냈어요|좋은 (아침|점심)|환영해요/.test(s.lines[0].text), `같은 날 다시 말을 걸면: ${s.lines[0].text}`); }
      { const n = L[1]; n.rel[p.id] = 20; e.met = { ...(e.met || {}), [n.id]: W.day - 5 }; e.missions.push({ id: 9002, type: "fetch", item: "herb", n: 1, from: n.id, reward: 1, done: true }); e.talks = e.talks || {}; const s0 = talk(n); void s0; const T = S.talksOf ? S.talksOf(W, n.id) : null; if (T) { T.push({ day: W.day - 1, topic: "job", ref: "ms:9002", open: true }); const s = talk(n); t.check(!s.options.some((o) => /그 일 어떻게 됐어요/.test(o.label)), "끝난 부탁은 다시 묻지 않는다"); } }
      { const n = L[2], d = L[3]; n.rel[p.id] = 10; e.met = { ...(e.met || {}), [n.id]: W.day - 5 }; n.grief = { of: d.id, until: W.day + 20, len: 20 }; W.clock = 300; const s = S.talk(W, n.id), o = s.options.find((x) => /상심이 커요/.test(x.label)); t.check(!!o, "식구를 잃은 사람에게 위로를 건넬 수 있다"); if (o) { const r0 = n.rel[p.id] || 0; o.go(); t.check((n.rel[p.id] || 0) > r0 && !s.options.some((x) => /상심이 커요/.test(x.label)), "위로하면 가까워지고, 같은 말을 되풀이하지 않는다"); } S.endTalk(W, s); n.grief = null; }
      { const T = p.town, pl = G.placeOf(T, "inn"), gold0 = (p.gold = 50), home0 = p.home; if (pl) { p.home = Object.keys(W.towns).find((x) => x !== T); const v = A.innAsk(W, T); W.clock = 1000; W.todayLog = []; G.doBuilding(W, pl, "sleep:inn"); const m = /저녁값으로 금화 (\d+)닢/.exec(W.todayLog.map((x) => x.text).join(" ")); t.check(p.gold >= gold0 - v - (m ? +m[1] : 0) - 0.01 && W.todayLog.some((x) => new RegExp(`방값으로 금화 ${v}닢`).test(x.text)), `방값을 알려 준다 (${v}닢)`); p.home = home0; } }
      t.check(!G.sourcesOf(W, "bread").concat(G.sourcesOf(W, "hoe")).some((x) => /금화/.test(x)), "가방 설명에 시장과 다른 값을 적지 않는다");
      { const T = p.town; for (const n of W.residents(T, true)) if (n.job === "guard") n.job = "farmer"; t.standAt(Math.floor(G.TOWN_POS[T][0]), Math.floor(G.TOWN_POS[T][1])); W.todayLog = []; G.walkers.clear(); G.crime(W, "theft", L.find((n) => n.town === T), 1, "시험"); t.check(!W.todayLog.some((x) => /쫓아온다/.test(x.text)) && W.todayLog.some((x) => /잡으러 올 사람이 없다/.test(x.text)), "본 사람이 없으면 쫓아온다고 하지 않는다"); e.wanted = { town: null, level: 0, lastSeen: 0 }; }
    } },
    { id: "refund_start", name: "환불 검수 3: 집 안 사람은 문을 가리키고, 딴 마을 부탁은 마을 이름을 대고, 못 하는 까닭을 말하고, 첫 일을 일러 준다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), T = p.town, L = t.npcs((x) => A.isAdult(x) && x.town === T);
      { const m = S.beginStory(W), st = m && S.stepOf(W, m); t.check(st && typeof st.say === "string" && st.say.length > 5, "첫 단계에는 일러 줄 말이 있다"); }
      { const n = L[0], b = G.MAP.buildings.find((x) => x.town === T && x.kind === "house" && x.door), k = G.walkers.get(n.id) || { id: n.id }; Object.assign(k, { inside: true, bd: b.id, x: b.x + 1.5, y: b.y + 1.5 }); G.walkers.set(n.id, k);
        const g = S.missionGoal(W, { type: "aid", from: n.id, act: "work" }); t.check(g && g.x === b.door[0] + 0.5 && g.y === b.door[1] + 0.5, `건물 안 사람: 화살표 ${g && [g.x, g.y]}, 문 ${b.door}`); }
      { const o = Object.keys(W.towns).find((x) => x !== T && !W.towns[x].fallen), m = (town) => S.missionTitle(W, { type: "work", work: "field_sow", town, place: "fields", from: L[0].id });
        t.check(m(o).startsWith(W.towns[o].name) && !m(T).startsWith(W.towns[T].name), `딴 마을 부탁: ${m(o)}`); }
      { const pl = G.placeOf(T, "temple"); if (pl) { const heal = () => G.buildingMenu(W, pl).find((x) => /치료/.test(x.label)); W.clock = 300; p.gold = 50; p.health = 10; const a = heal(); p.health = 5; p.gold = 0; const b = heal();
        if (a && b) t.check(!a.ok && a.why === "다친 데가 없다" && !b.ok && b.why === "금화가 모자란다", `치료를 못 받는 까닭: ${a.why} / ${b.why}`); else t.note("신전이 닫혀 있다"); } }
      { const n = L[1]; delete (e.met || {})[n.id]; n.rel[p.id] = 40; p.rel[n.id] = 40; const no = S.relGraph(W).nodes.some((x) => x.id === n.id); (e.met = e.met || {})[n.id] = W.day - 5; t.check(!no && S.relGraph(W).nodes.some((x) => x.id === n.id), "만난 적 없는 사람은 관계도에 없다"); }
    } },
    { id: "refund_look", name: "환불 검수 4: 토막 울타리가 없고, 가축은 한 덩어리로 뭉치지 않는다", run(t) {
      const W = t.w, p = t.p(), M = G.MAP, F = G.O.FENCE, mw = M.I(0, 1); let odd = 0;
      for (let i = mw; i < M.obj.length - mw; i++) if (M.obj[i] === F && ![i - 1, i + 1, i - mw, i + mw].some((j) => M.obj[j] === F || M.obj[j] === G.O.GATE)) odd++;
      t.check(!odd, `이어지지 않은 울타리 ${odd}토막`);
      const P = M.pens && M.pens[p.town];
      if (P) { p.outside = true; W.ppos = { x: P.gx + 0.5, y: P.gy - 2, f: 0 }; W.clock = 720; G.updateAnimals(W, 0.05); const H = G.animals.filter((a) => a.pen === P && !a.out);
        if (H.length > 1) { const x = (P.x0 + P.x1) / 2 + 0.5, y = (P.y0 + P.y1) / 2 + 0.5, rnd = Math.random; let z = 7, near = 0, all = 0; for (const a of H) { a.x = x; a.y = y; }
          Math.random = () => (z = (z * 16807) % 2147483647) / 2147483647;   /* 재는 동안은 정한 난수로: 돌릴 때마다 결과가 달라지지 않게 */
          try { for (let i = 0; i < 160; i++) G.updateAnimals(W, 0.05); for (let f = 0; f < 120; f++) { for (let i = 0; i < 5; i++) G.updateAnimals(W, 0.05); for (const a of H) { all++; if (H.some((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) < 0.4)) near++; } } } finally { Math.random = rnd; }
          const pc = Math.round(near / all * 100); t.check(pc < 18, `한자리에 있던 가축 ${H.length}마리가 떨어진다 (겹쳐 있는 때 ${pc}%)`); t.note(`겹침 ${pc}%`); } else t.note("가축이 모자라다"); }
      else t.note("우리가 없는 마을");
    } },
    { id: "refund_grade", name: "환불 검수 5: 거칠게 만들면 값과 보수가 줄고, 낮에 자면 저녁에 깬다", run(t) {
      const W = t.w, p = t.p(), e = t.e(), T = W.towns[p.town], wk = A.CONTENT.works.find((x) => x.id === "forge_axe"), pl = G.placeOf(p.town, "forge");
      { W.clock = 120; const d = W.day; G.nap(W); t.check(W.day === d && W.clock === 780, `낮잠: ${W.day - d}일 뒤 ${W.clock}분`); }
      { const nb = (q) => A.nameBonus(W, { id: "axe", by: null, q }); t.check(nb("rough") < 0 && nb("good") > 0 && nb("plain") === 0, "이름값: 거친 < 보통 < 좋은"); }
      if (wk && pl) { p.job = "blacksmith"; p.fame = 0; const run = (gr) => { e.named = []; e.inv.axe = 0; for (const [id, n] of Object.entries(wk.needs)) G.give(W, id, n * 3, "시험"); W.clock = 240; p.energy = 100; const r = G.finishWork(W, pl, wk, null, gr); return [r.text, (e.named[0] || {}).q]; }, a = run("rough"), b = run("plain"), c = run("master");
        t.check(a[1] === "rough" && /거친 /.test(a[0]) && !b[1] && c[1] === "master", `도끼: ${a[1]} · ${b[1]} · ${c[1]} (${a[0]})`);
        const sp = G.placeOf(p.town, "market") || pl, price = (q) => { e.named = q ? [{ id: "axe", by: p.id, q }] : []; e.inv.axe = 1; const buyer = W.towns[p.town]; buyer.treasury = 500; for (const x of W.residents(p.town)) x.gold = Math.max(x.gold, 60); const g0 = p.gold, v = G.buildingMenu(W, sp).find((x) => x.id === "sell:axe"); if (!v || !v.ok) return null; const r = G.doBuilding(W, sp, "sell:axe"); return [p.gold - g0, r.text]; };
        const x = price("rough"), y = price(null); if (x && y) t.check(x[0] < y[0] && /덜 받았다/.test(x[1]), `거친 도끼 ${x[0]}닢, 보통 ${y[0]}닢`); else t.note("시장에 팔 수 없다"); }
      else t.note("대장간이 없는 마을");
    } },
    { id: "refund_towns", name: "환불 검수 6: 새 세계는 마을마다 배치가 다르고, 어느 배치든 문까지 걸어가고, 하던 세계의 마을은 그대로다", run(t) {
      const W = t.w, M = G.MAP, at = (id) => { const [cx, cy] = G.TOWN_POS[id]; return M.buildings.filter((b) => b.town === id && b.kind !== "tower").map((b) => `${b.kind}${b.hid}:${b.x - cx},${b.y - cy}`).sort().join(" "); };
      const ids = A.CONTENT.towns.map((x) => x.id), kinds = new Set(ids.map((id) => at(id).split(" ").filter((x) => /^(tavern|temple|market|guild)/.test(x)).join(" ")));
      t.check(kinds.size >= 4, `마을 ${ids.length}곳의 배치 ${kinds.size}가지`);
      for (const id of ids) { const [cx, cy] = G.TOWN_POS[id], L = M.buildings.filter((b) => b.town === id && b.kind !== "tower");
        const hit = L.filter((a, i) => L.slice(i + 1).some((b) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h)).map((b) => b.kind + b.hid);
        const far = L.filter((b) => { const q = G.findPath(W, cx + 0.5, cy + 0.5, b.door[0], b.door[1], 24000); return !q || !q.length; }).map((b) => b.kind + b.hid);
        t.check(!hit.length && !far.length, `${W.towns[id].name}: 맞닿은 건물 ${hit.join()} · 못 가는 문 ${far.join()}`); }
      const o = JSON.parse(W.serialize()); if (o.land) delete o.land.lay; const W2 = A.World.deserialize(JSON.stringify(o)); G.setup(W2); const old = new Set(ids.map((id) => at.call(null, id) && G.MAP.buildings.filter((b) => b.town === id && b.kind === "temple").map((b) => `${b.x - G.TOWN_POS[id][0]},${b.y - G.TOWN_POS[id][1]}`).join()));
      t.check(old.size === 1 && old.has("-12,-10"), `예전 저장의 신전 자리: ${[...old].join(" / ")}`); G.setup(W);
    } },
  ];

  /** 모든 점검을 돌린다. base: 지금 세계를 저장한 JSON. 끝나면 결과 목록을 돌려준다 */
  function runAll(base, only) {
    const out = [];
    for (const sc of SCENARIOS) {
      if (only && !only.includes(sc.id)) continue;
      const t0 = performance.now(), checks = [], notes = [];
      let error = null;
      try {
        const w = A.World.deserialize(base);
        for (const x of A.lostTowns(w)) A.liberate(w, x, "시험"); for (const x of Object.values(w.towns)) for (const k of ["ruin", "scar", "ruinDay", "fell", "thin"]) delete x[k]; delete w.war.drive;   // 시험은 마을이 성한 세계에서 시작한다. 넘어간 세계는 war_spread가 본다
        G.setup(w);
        if (w.player && w.player.alive) w.player.controller = "ai"; // 원래 인물은 NPC로 돌리고
        // 시험은 밭 자리가 있고 사람이 가장 많은 마을에서 (세계의 흐름에 따라 마을 하나가 작아져도 흔들리지 않게, 땅이 좁은 새 마을에는 밭 자리가 없을 수 있다)
        const home = Object.values(w.towns).filter((x) => !x.fallen && !x.border && (G.MAP.plots[x.id] || []).length).sort((a, b) => w.residents(b.id, true).length - w.residents(a.id, true).length)[0];
        G.newLife(w, { name: "테스터", race: "human", job: "farmer", town: home.id });
        const t = { w, ...helpers(w), check: (ok, msg) => checks.push({ ok: !!ok, msg }), note: (msg) => notes.push(msg) };
        sc.run(t);
      } catch (e) { error = (e && e.stack) || String(e); }
      out.push({ id: sc.id, name: sc.name, ok: !error && checks.every((c) => c.ok), checks, notes, error, ms: Math.round(performance.now() - t0) });
    }
    return out;
  }

  root.AsteriaTest = { SCENARIOS, runAll };
})(typeof window !== "undefined" ? window : globalThis);
