/* 이야기 층: 내가 아는 것과 그 출처, 아침 신문, 에피소드, 여러 단계로 이어지는 대화, 미션, 관계도. */
(function (root) {
  "use strict";
  const A = root.Asteria, G = root.Game;
  const { maxBy, clamp, adjust, power, related, enlist } = A._;
  const { JOBS, RACES, jo, opinion, family, isAdult, age } = A;
  const pick = (w, arr) => arr[Math.floor(w.rng.next() * arr.length)];
  const fill = (s, o) => s.replace(/\{(\w+)(?::([^}]+))?\}/g, (_, k, pair) => (o[k] === undefined ? "" : pair ? jo(o[k], pair) : o[k]));   // {me:이/가}는 받침에 맞춘 조사까지

  // ================================================================ 준비
  function setup(w) {
    w.onLearn = (p, ev, src, via) => onLearn(w, p, ev, src, via);
    w.onApproach = (n, p) => onApproach(w, n, p);
    w.onDawn = () => onDawn(w);
  }
  const EX = (w) => G.ext(w);

  // ================================================================ 아는 것과 그 출처
  const SRC_LABEL = { self: "내가 겪은 일", seen: "직접 봄", told: "들음", paper: "조간 신문" };
  function onLearn(w, p, ev, src, via) {
    w.journal.push({ e: ev.id, d: w.day, t: w.dayOpen ? w.clock : 0, s: src, v: via });
    if (w.journal.length > 4000) w.journal.splice(0, w.journal.length - 4000);
    if (src !== "paper") maybeEpisode(w, p, ev, src);
  }
  function sourceText(w, j) {
    if (j.s === "told") return j.v !== null && w.npcs[j.v] ? `${w.npcs[j.v].name}에게 들음` : "소문으로 들음";
    if (j.s === "seen") { const e = w.events[j.e]; return e && e.town ? `${w.towns[e.town].name}에서 직접 봄` : "직접 봄"; }
    return SRC_LABEL[j.s] || "";
  }

  // ================================================================ 아침
  const PUBLIC = new Set(["war_start", "victory", "fall", "raid", "ward", "storm_warn", "drive", "aim", "storm_held", "liberation", "rebuilt", "node_taken", "node_lost", "truce", "tribute", "tribute_refused", "realm_famine", "lord_rise", "oracle", "hero", "refuse", "deed", "fallen", "death", "murder", "exile",
    "caught", "marriage", "career", "treasure", "drought", "duel", "revenge", "return", "adulthood", "arrival", "reconcile", "lovers", "arrest", "assault", "report",
    "border_clash", "envoy", "ties", "natwar_start", "conquest", "natwar_repelled", "natwar_peace", "natwar_truce", "post_taken", "refuge", "truce_refused", "independence", "held", "broken_up", "lord_watch", "mediate", "desert", "chief", "festival", "caravan", "plague", "plague_heal", "bandits_beaten", "bandits_won", "dream_done", "nation_founded", "job_born", "founding", "follow_founder", "masterwork"]);
  function onDawn(w) {
    G.farmDawn(w);
    G.renoDawn(w);
    if (G.hireDawn) G.hireDawn(w);   /* 일손 · 주인 알림 (지시서 016) */
    for (const ep of w.episodes.slice()) if (ep.expires < w.day && !ep.block) resolve(w, ep.id, ep.def, true);
    refreshBoard(w);
    for (const m of EX(w).missions) if ((m.ready || m.type === "aid") && !m.done && giverOf(w, m) && !giverOf(w, m).alive) { m.done = true; guideBack(w, m); G.log(w, `${jo(w.npcs[m.from].name, "이/가")} 세상을 떠나 ${m.ready ? "보고할 곳이" : "약속한 일이"} 없어졌다.`, "warn"); }
    probeDawn(w);
    threadDawn(w);
    const p = w.player;
    if (!p || !p.alive || p.controller !== "player") return;
    const items = [];
    for (let i = w.events.length - 1; i >= 0; i--) {
      const e = w.events[i];
      if (!e) continue;
      if (e.day < w.lastPaper) break; // 지난 신문 이후의 일 (이미 실린 일은 p.known으로 걸러진다)
      if (!PUBLIC.has(e.kind) || e.imp < 4 || (p.known.has(e.id) && !(e.kind === "masterwork" && e.actor === p.id)) || (e.kind === "deed" && e.imp < 6)) continue;
      items.push(e);
    }
    items.sort((a, b) => b.imp - a.imp || b.id - a.id);
    const pk = items.slice(0, 6);
    const follow = followNews(w, w.lastPaper, new Set(pk.map((e) => e.id)));
    const local = localNews(w, w.lastPaper, new Set([...pk, ...follow].map((e) => e.id)));
    for (const e of [...pk, ...follow, ...local]) w.remember(p, e, false, null, "paper");
    w.papers.push({ day: w.day, items: pk.map((e) => e.id), follow: follow.map((e) => e.id), local: local.map((e) => e.id), diary: diary(w, [...pk, ...follow, ...local]), front: Math.round(w.war.front), active: w.war.active, lord: A.lordName(w), season: w.season, unread: true });
    if (w.papers.length > 20) w.papers.shift();
    w.lastPaper = w.day;
    const e = EX(w);
    // 아침 초대장: 나를 아끼는 이웃이 오늘 저녁 집으로 부른다
    if (w.rng.next() < 0.2 && !e.missions.some((m) => !m.done && m.type === "visit")) {
      const fr = w.residents(p.town, true).filter((n) => n.id !== p.id && opinion(n, p.id) >= 45 && !related(n, p) && n.house && w.day - ((e.asked6 || {})[n.id] ?? -99) >= 10);
      if (fr.length) { const n = pick(w, fr); (e.asked6 = e.asked6 || {})[n.id] = w.day;
        addEp(w, { kind: "invite_letter", who: n.id, title: "초대장이 왔다", text: `${jo(n.name, "이/가")} 쪽지를 남겼다. "${pick(w, ["오늘 저녁 6시쯤 우리 집에 놀러 와요. 맛있는 거 해 둘게요.", "저녁에 시간 있어요? 6시쯤 우리 집에서 밥 먹어요.", "오늘은 국을 넉넉히 끓였어요. 6시에 들러요."])}"`, def: "no", expires: w.day,
          choices: [C("yes", "가겠다고 답한다", "저녁 6시~10시"), C("no", "오늘은 어렵다고 답한다", "")] }); }
    }
  }
  /** 관심 인물(★)의 지난밤 소식: 작은 일까지 싣는다 */
  function followNews(w, since, skip) {
    const fl = new Set(EX(w).follow || []), out = [], p = w.player;
    if (!fl.size) return out;
    for (let i = w.events.length - 1; i >= 0 && out.length < 8; i--) {
      const e = w.events[i];
      if (!e) continue;
      if (e.day < since) break;
      if (skip.has(e.id) || p.known.has(e.id) || e.imp < 2 || e.secret !== null || e.kind === "vow") continue;
      if (fl.has(e.actor) || fl.has(e.target)) out.push(e);
    }
    return out.reverse();
  }
  /** 관심 인물 일기: 큰일이 없던 사람도 어제 무엇을 하며 보냈는지 한 줄 */
  const DIARY = {
    work: (n, w) => pick(w, [`${A.JOBS[n.job].name} 일로 하루를 보냈다`, "묵묵히 맡은 일을 했다", "땀 흘려 일했다"]),
    social: () => "이웃들과 어울려 이야기를 나눴다", help: () => "어려운 이웃을 도왔다", heal: () => "몸이 좋지 않아 치료를 받았다",
    steal: () => "어딘가 바쁘게 돌아다녔다", revenge: () => "누군가를 찾아 헤맸다", travel: () => "짐을 싸서 길을 떠났다", job: () => "새 일을 시작했다",
    war: () => "전선으로 향했다", soldier: () => "전선에서 싸웠다", forage: () => "숲에서 음식을 구했다", rest: () => "조용히 쉬었다", jail: () => "감옥에서 하루를 보냈다",
  };
  function diary(w, follow) {
    const had = new Set(follow.flatMap((e) => [e.actor, e.target]));
    return (EX(w).follow || []).map((id) => w.npcs[id]).filter((n) => n && n.alive && !had.has(n.id) && n.lastAct && DIARY[n.lastAct])
      .slice(0, 6).map((n) => {
        let t = `${jo(n.name, "은/는")} ${DIARY[n.lastAct](n, w)}`;
        if (knowsDream(w, n)) { const pr = A.dreamProgress(n, w); if (pr >= 0.6) t += `. ‘${A.dreamName(n)}’의 꿈에 한 발짝 더 다가갔다`; }
        return { id: n.id, text: t };
      });
  }
  /** 우리 동네 단신: 내가 사는 마을과 지금 있는 마을의 작은 삶의 소식 */
  const LOCAL = new Set(["mind", "lovers", "rejected", "friendship", "birth", "travel", "help", "gift", "quarrel", "reconcile", "dream_start", "dream_done", "dream_lost", "career", "tailor_way", "tower_tax",
    "arrival", "festival", "feast", "adulthood", "marriage", "treasure", "caught", "enlist", "return", "injury", "plague_heal", "bandits_beaten", "contest", "fish_lord", "promise_kept", "promise_broken", "bandits_fed", "purse_kept"]);
  function localNews(w, since, skip) {
    const p = w.player, towns = new Set([p.home, p.town]), out = [], seen = new Set();   // 같은 문장은 한 번만
    for (let i = w.events.length - 1; i >= 0 && out.length < 5; i--) {
      const e = w.events[i];
      if (!e) continue;
      if (e.day < since) break;
      if (!LOCAL.has(e.kind) || e.imp < 2 || !towns.has(e.town) || skip.has(e.id) || p.known.has(e.id) || e.secret !== null || e.actor === p.id || e.target === p.id || seen.has(e.text)) continue;
      seen.add(e.text); out.push(e);
    }
    return out.reverse();
  }
  /** 막 태어난 플레이어에게 오는 첫 신문: 최근 한 계절의 큰일을 모은 특별호 */
  function welcomePaper(w) {
    const p = w.player;
    if (!p) return null;
    const items = w.events.filter((e) => e && PUBLIC.has(e.kind) && e.imp >= 5 && w.day - e.day <= 40 && !p.known.has(e.id)).sort((a, b) => b.imp - a.imp || b.id - a.id).slice(0, 7);
    for (const e of items) w.remember(p, e, false, null, "paper");
    const pp = { day: w.day, items: items.map((e) => e.id), follow: [], front: Math.round(w.war.front), active: w.war.active, lord: A.lordName(w), season: w.season, unread: true, special: "새로 온 이웃을 위한 특별호" };
    w.papers.push(pp); w.lastPaper = w.day;
    return pp;
  }
  function paperSection(kind) {
    if (A.CONTENT.eventKinds[kind]) return A.CONTENT.eventKinds[kind];
    if (["war_start", "victory", "fall", "raid", "ward", "storm_warn", "drive", "aim", "storm_held", "liberation", "rebuilt", "node_taken", "node_lost", "truce", "tribute", "tribute_refused", "realm_famine", "lord_rise", "oracle", "hero", "refuse", "deed", "fallen", "return"].includes(kind)) return "전황";
    if (["murder", "exile", "caught", "duel", "revenge", "arrest", "assault", "report"].includes(kind)) return "사건·사고";
    if (["career", "treasure", "drought", "lease", "lease_end", "lease_heir", "lease_pass", "lease_learn", "rent_behind", "land_buy", "land_sell", "land_rent", "land_heir", "land_fallow", "union_found", "union_end", "union_head", "union_help", "debt", "debt_paid", "debt_late", "debt_default", "debt_heir", "hire", "hire_end", "hand_out", "tailor_way", "tower_tax"].includes(kind)) return "경제";
    return "사람들";
  }
  function afterTick(w) { matchTick(w); loveTick(w); checkOracle(w); checkAppts(w); seeStock(w); storyTick(w); arcTick(w); dreamTick(w); levyTick(w); supplyTick(w); farmChores(w); choreTick(w); earlyVisits(w); threadTick(w); leaveTick(w); }
  /* ---------------------------------------------------------------- 첫 사흘: 사람이 먼저 찾아온다
   *  첫날 낮: 마음씨 좋은 이웃이 먹을 것을 들고 인사하러 온다 · 이튿날 아침: 선배(없으면 촌장)가 어떻게 지내는지 들여다본다 ·
   *  이튿날~사흘째 오후: 이웃이 작은 부탁을 한다. ext.early = { day, done: {welcome, checkin, favor} }. 다가올 사람은 걸어와서 말을 건다(walker.seek) */
  /* 나의 출신 (docs/DIVERSITY.md T4): 이 마을에 오기 전의 나. 가진 물건과 돈 · 익힌 것(skill) · 구면인 사람(job, friends명) · 떼인 돈이 있는 사람(foe) · 가 본 마을(towns)이 다르다.
   * 처음 거들 일(pickTrials)과 자리 잡기 목표(ARC의 fit)도 출신을 따른다. line은 촌장에게 하는 대답, hear는 이웃이 건네는 말 */
  const ORIGINS = [
    { id: "farm", name: "농부의 자식", line: "흙을 만지며 자랐어요", ack: "흙을 만져 봤으면 여기서도 금방 자리 잡을 거예요.", knew: ["부모님 밭일하실 때 옆에서 거들던 거 봤어요. 여기서 만나네요."], job: "farmer", skill: "farming", bag: { sickle: 1, seed_potato: 2 }, gold: 5, hear: "농가에서 자랐다면서요? 밭일은 걱정 없겠네요." },
    { id: "craft", name: "장인의 제자", line: "스승 밑에서 망치를 들었어요", ack: "손재주가 있겠네요. 마을에 일감이 많아요.", knew: ["스승님 대장간에서 봤죠? 망치질하던 모습이 기억나요."], job: "blacksmith", skill: "smithing", bag: { iron_bar: 2, wood: 2 }, gold: 4, hear: "대장간에서 배웠다면서요? 우리 집 솥도 한번 봐 줘요." },
    { id: "soldier", name: "병사의 자식", line: "아버지는 전쟁터에서 돌아오지 않았어요", ack: "…마음고생이 많았겠어요. 여기서는 편히 지내요.", knew: ["아버님을 알아요. 좋은 분이셨어요. 눈매가 똑 닮았네요."], job: "guard", bag: { dagger: 1 }, gold: 5, hear: "아버지가 병사셨다면서요. 마음고생이 많았겠어요." },
    { id: "book", name: "필경사의 제자", line: "책을 베끼며 먹고살았어요", ack: "글을 아는 사람은 귀해요. 다들 반길 거예요.", knew: ["예전에 제 편지를 대신 써 준 적 있죠? 그 편지, 아직 갖고 있어요."], job: "priest", skill: "letters", bag: { herb: 2 }, gold: 6, hear: "글을 안다면서요? 편지 읽을 일이 생기면 부탁할게요." },
    { id: "road", name: "떠돌이", line: "길 위에서 살았어요", ack: "여기저기 다녀 봤으면 낯선 마을도 금방 익숙해질 거예요.", knew: ["길에서 한 번 만났죠? 그때 불을 나눠 쬐었잖아요."], job: "merchant", towns: 2, bag: { rope: 1 }, gold: 8, hear: "여기저기 다녀 봤다면서요? 나중에 바깥 얘기 좀 들려줘요." },
    { id: "fallen", name: "몰락한 가문", line: "한때는 하인도 두고 살았어요", ack: "힘든 시간을 보냈군요. 여기서 새로 시작하면 돼요.", knew: ["예전에 그 댁 일을 거든 적이 있어요. 여기서 만날 줄은 몰랐네요."], foe: true, bag: { gem: 1 }, gold: 1, hear: "좋은 집안이었다면서요. 손이 참 곱네요." },
    { id: "street", name: "거리의 아이", line: "부모 얼굴도 몰라요", ack: "고생 많았어요. 여기서는 굶을 일 없을 거예요.", knew: ["시장 골목에서 지내던 꼬마 맞죠? 이렇게 컸네요.", "예전에 우리 집에서 밥 얻어먹고 간 적 있죠? 얼굴 보니 알겠어요.", "처마 밑에서 같이 비 피하던 거 기억나요?"], friends: 3, bag: { apple: 1 }, gold: 2, hear: "어릴 때 고생이 많았다면서요. 배고프면 들러요." },
  ];
  const originOf = (id, p) => (id && typeof id === "object" ? id : id === "after" ? (p && p.after) || null : ORIGINS.find((o) => o.id === id)) || null;
  /** 같은 세계에서 새 사람으로 시작할 때: 먼저 간 삶에서 가장 두드러진 것 하나가 출신이 된다. 두드러진 것이 없으면 null (docs/DIVERSITY.md 8장) */
  function afterLife(w) {
    const q = w.player; if (!q || q.alive) return null;
    const N = Object.values(w.nations || {}).find((x) => x.founder === q.id), k = A.knownSkills(q).sort((a, b) => A.skillOf(q, b).xp - A.skillOf(q, a).xp)[0], lv = k ? A.skillLv(q, k) : 0, nm = q.name, base = { id: "after", of: q.id, bag: {}, gold: 5 };
    return [
      [N ? 9 : 0, () => ({ ...base, name: `${nm}의 나라를 보고 자란 아이`, line: `${jo(nm, "이/가")} 나라를 세우던 날을 기억해요`, gold: 10, friends: 3, hear: `${nm} 얘기를 듣고 자랐다면서요? 어쩐지 눈빛이 닮았네요.` })],
      [q.title ? 7 : 0, () => ({ ...base, name: `${nm}의 백성`, line: `${jo(nm, "이/가")} 다스리던 때에 자랐어요`, gold: 10, friends: 3, hear: `${jo(nm, "이/가")} 다스리던 때가 그립죠. 저도 그래요.` })],
      [Math.min(6, q.stat.help / 4), () => ({ ...base, name: `${nm}에게 신세 진 집의 자식`, line: `어려울 때 ${jo(nm, "이/가")} 우리 집을 도왔어요`, friends: 3, bag: { bread: 2 }, hear: `${jo(nm, "이/가")} 도와준 집 아이라면서요? 저도 그분한테 신세를 졌어요.` })],
      [lv >= 3 ? lv + 1 : 0, () => ({ ...base, name: `${nm}의 제자`, line: `${nm}에게 ${jo(A.KNOW(k).name, "을/를")} 배웠어요`, job: q.job, skill: k, hear: `${nm}에게 배웠다면서요? 손놀림을 보면 알아요.` })],
      [q.fame / 15, () => ({ ...base, name: `${nm}의 이름을 듣고 자란 아이`, line: `저도 ${nm}처럼 되고 싶었어요`, bag: { dagger: 1 }, friends: 2, hear: `${nm}처럼 되고 싶다면서요? 그 이름을 모르는 사람이 없죠.` })],
      [q.stat.towns.length >= 4 ? q.stat.towns.length * 0.8 : 0, () => ({ ...base, name: `${nm}의 길을 따라온 사람`, line: `${jo(nm, "이/가")} 다닌 길을 따라 걸었어요`, job: "merchant", towns: 3, bag: { rope: 1 }, gold: 7, hear: `${jo(nm, "이/가")} 다닌 길을 걸었다면서요? 나중에 바깥 얘기 좀 들려줘요.` })],
    ].filter(([s]) => s >= 2).sort((a, b) => b[0] - a[0]).map(([, f]) => f())[0] || null;
  }
  /** 이 마을에서 나를 아는 사람: 같은 일을 하는 사람부터, 너그러운 차례 (촌장과 왕은 빼고) */
  function originFriends(w, town, id) {
    const O = originOf(id), ch = chiefOf(w, town); if (!O) return [];
    const fit = (n) => (n.job === O.job ? 1 : 0) + (id === "soldier" && n.flags.has("veteran") ? 2 : 0) + (O.of !== undefined ? opinion(n, O.of) / 10 : 0);   /* 병사의 자식은 아버지와 함께 싸운 사람이 먼저 알아본다 */
    return w.residents(town, true).filter((n) => n.controller !== "player" && !A.isRuler(w, n) && !(ch && ch.n === n)).sort((a, b) => fit(b) - fit(a) || b.traits.kindness - a.traits.kindness).slice(0, O.friends || 1);
  }
  /** 새 삶에 출신을 입힌다 (newLife 뒤, beginStory 앞) */
  function takeOrigin(w, id) {
    const O = originOf(id), p = w.player, e = EX(w); if (!O || !p) return;
    const pals = originFriends(w, p.town, id), know = (n, a, b) => { adjust(n, p.id, a); adjust(p, n.id, b); (e.met = e.met || {})[n.id] = w.day - 1; };
    p.origin = O.id; p.gold = O.gold; if (O.of !== undefined) p.after = O;   /* 이 세계에만 있는 출신은 그 사람에게 적어 둔다 */
    for (const [it, k] of Object.entries(O.bag)) G.give(w, it, k, "시작 소지품");
    if (O.skill) { A.learn(p, O.skill, "home"); A.addXp(p, O.skill, 60); }
    for (const n of pals) know(n, O.friends ? 12 : 25, 15); e.pals = pals.map((n) => n.id);
    if (O.foe) { const n = w.residents(p.town, true).filter((x) => x.controller !== "player" && !pals.includes(x) && !A.isRuler(w, x)).sort((a, b) => b.traits.greed - a.traits.greed)[0]; if (n) { know(n, -20, -5); G.log(w, `${jo(n.name, "은/는")} 우리 집안에 떼인 돈이 있다`, "bad"); } }
    const seen = Object.values(w.towns).filter((t) => t.id !== p.town && !t.fallen && G.TOWN_POS[t.id]).sort((a, b) => Math.hypot(a.x - w.towns[p.town].x, a.y - w.towns[p.town].y) - Math.hypot(b.x - w.towns[p.town].x, b.y - w.towns[p.town].y)).slice(0, O.towns || 0);
    for (const t of seen) { onEnterTown(w, t.id); (e.stockSeen = e.stockSeen || {})[t.id] = { day: w.day, stock: { ...(t.stock || {}) }, ask: { ...(t.ask || {}) }, short: [], how: "seen" }; }
  }
  function earlyVisits(w) {
    const p = w.player, e = EX(w), ea = e.early; if (!p || !p.alive || !ea || !w.ppos) return;
    if (p.asleep || p.trip || p.jail > 0 || p.at_war || G.townAt(w.ppos.x, w.ppos.y) !== p.town || e.wanted.level > 0 || G.absMin(w) - (e.sinAt ?? -1e9) < 1440) return;   /* 죄를 들킨 사람에게 하루는 마중 오지 않는다 */
    const d = w.day - ea.day, h = G.hour(w);
    if (d > 3) { e.early = null; return; }
    const due = !ea.done.welcome && d <= 1 && h >= 9.5 && h < 18 ? "welcome" : !ea.done.checkin && d >= 1 && h >= 7.5 && h < 12 ? "checkin" : !ea.done.favor && d >= 1 && h >= 13 && h < 18 ? "favor" : null;
    if (!due || (ea.pending && ea.pending.day === w.day)) return;
    const busy = (x) => !x.alive || x.trip || x.away || x.at_war || x.jail > 0 || x.ill || !A.isAdult(x) || x.controller === "player" || A.isRuler(w, x); // 왕은 이웃 마중을 나오지 않는다
    const town = w.residents(p.town, true).filter((x) => !busy(x) && G.walkers.get(x.id) && !G.walkers.get(x.id).inside);
    const mentorId = (e.missions.find((m) => m.type === "story") || {}).mentor;
    let n = null;
    if (due === "checkin") n = mentorId !== undefined && mentorId !== null && town.find((x) => x.id === mentorId) || null;
    else {
      const used = new Set([mentorId, ea.welcomer]);
      const base = town.filter((x) => !used.has(x.id) && opinion(x, p.id) > -10);
      const pool = due === "welcome" && base.some((x) => x.gold >= 5 && x.hunger < 2) ? base.filter((x) => x.gold >= 5 && x.hunger < 2) : base;
      n = pool.sort((a, b) => b.traits.kindness - a.traits.kindness + (due === "favor" ? (w.rng.next() - 0.5) : 0))[0] || null;
    }
    if (!n) { if (due === "checkin" && d >= 2) ea.done.checkin = true; return; }
    const k = G.walkers.get(n.id); if (k.seek) return;
    ea.pending = { day: w.day, kind: due, who: n.id };
    k.seek = () => { ea.done[due] = true; if (due === "welcome") ea.welcomer = n.id; if (Story.onOpenTalk) Story.onOpenTalk(n.id, due); else { const s = talk(w, n.id, due); endTalk(w, s); } };
    k.say = due === "checkin" ? `${w.player.name}!` : "저기요!"; k.sayT = 2.5;
  }
  function earlyTalk(w, s, n, kind) {
    const p = w.player, e = EX(w), say = s.say, tn = tone(n);
    const met = (e.met = e.met || {})[n.id];
    if (kind === "welcome") {
      const gift = (EX(w).inv.bread || 0) < 3 ? "bread" : "apple";
      say("npc", { warm: "새로 이사 오셨다면서요? 이웃끼리 인사는 해야죠!", bold: "어이, 새로 왔다는 게 너구나.", greedy: "새로 온 사람이라고요? 소문 듣고 와 봤어요.", proud: "새로 오신 분이 계시다기에 인사드리러 왔습니다.", shy: "저, 저기… 새로 오셨다고 해서요…", plain: "새로 이사 오셨다면서요? 반가워요." }[tn]);
      if (!met) { say("npc", introduce(w, n)); logTalk(w, n.id, "hello"); }
      if (originOf(p.origin, p)) say("npc", originOf(p.origin, p).hear);
      adjust(n, p.id, 6); adjust(p, n.id, 4);
      if (n.gold >= 5 && n.hunger < 2) {
        G.give(w, gift, 2, `${n.name}에게 받기`, w.towns[n.town].name);
        say("npc", (gift === "bread" ? ["아침에 빵을 넉넉히 샀어요. 두 개 먹어요.", "빈손으로 오기 뭐해서 빵을 좀 가져왔어요.", "짐 푸느라 밥도 못 먹었죠? 빵 좀 먹어요."] : ["사과 두 알이에요. 맛있어요.", "사과 좀 가져왔어요. 오늘 딴 건 아니지만 달아요."])[n.id % (gift === "bread" ? 3 : 2)]);
        say("sys", `${jo(n.name, "이/가")} ${gift === "bread" ? "빵" : "사과"} 두 개를 줬다.`);
      } else {
        say("npc", "빈손이라 미안해요. 궁금한 게 있으면 언제든 물어보세요.");
      }
    } else if (kind === "checkin") {
      const m = e.missions.find((x) => x.type === "story"), st = m && !m.done ? startsOf(m.job, m, w)[m.step] : null;
      if (p.job === "farmer" && m && m.step >= 2) {
        const mine = Object.values(e.farm || {}).filter((f) => f.crop && f.owner === p.id), dry = mine.filter((f) => f.watered !== w.day && f.watered !== w.day - 1);
        say("npc", mine.length ? (dry.length ? "밭 좀 봤는데, 어제 물을 안 줬더라고요. 비 오는 날 말고는 날마다 줘야 자라요." : "밭 봤어요. 물도 잘 줬더라고요. 그렇게만 하면 돼요.") : "씨앗은 심었어요? 공동 밭 빈 이랑에 심으면 돼요.");
      } else if (st && m.tell === "begin") { say("npc", "어제 잘 지냈어요?"); storyReport(w, say);   /* 아직 첫 일을 못 들었다 */
      } else if (st) { const g = st.goal && st.goal(w, m); say("npc", stepDone(w, m, st) ? "어제 잘 지냈어요? 벌써 일 하나 해냈다면서요. 잘했어요!" : m.step === 0 ? "어제 잘 지냈어요? 첫 일은 천천히 해 봐요. 처음엔 다 서툴러요." : `어제 잘 지냈어요? 다음은 ‘${stText(w, st, m).replace(/ \(.*\)$/, "")}’ 차례예요. 막히면 언제든 물어봐요.`); }
      else say("npc", "어제 잘 지냈어요? 낯선 마을이라 고생이 많죠. 필요한 거 있으면 말해요.");
      { const k = p.gold < 6 ? payTo(n, p, Math.min(5, n.gold / 2)) : 0; if (k > 0) { say("npc", "주머니가 비었죠? 이거 받아요. 갚는 건 나중에 해도 돼요."); say("sys", `금화 ${k}닢을 받았다.`); coins(); } }
      adjust(n, p.id, 4);
    } else { // favor
      const asks = [["herb", 3, "약초가 좀 필요해요. 몸살 기운이 있어서요."], ["branch", 6, "아궁이에 넣을 나뭇가지가 떨어졌어요."], ["berry", 4, "산딸기잼을 만들고 싶은데 손이 모자라요."], ["stone", 5, "담장 틈을 메울 돌멩이가 필요해요."], ["fiber", 5, "바구니를 짤 풀섬유가 모자라요."]].filter(([id]) => obtainable(w, n.town, id));
      const [item, cnt, why] = pick(w, asks), reward = Math.round(G.ITEMS[item].sell * cnt * 1.6) + 6;
      if (!met) { say("npc", "안녕하세요, 새로 오신 분 맞죠?"); say("npc", introduce(w, n)); logTalk(w, n.id, "hello"); }
      say("npc", `마침 잘 만났어요. ${why} ${G.ITEMS[item].name} ${cnt}개만 구해다 줄래요? 금화 ${reward}닢 줄게요.`);
      e.met[n.id] = e.met[n.id] || w.day;
      s.options = [O("맡겨 주세요", "미션 (길 안내로 어디서 나는지 알려 준다)", () => { const m = addMission(w, { type: "fetch", item, n: cnt, from: n.id, reward }); if (m && !EX(w).nav) EX(w).nav = m.id; say("npc", "정말 고마워요! 천천히 해도 돼요."); toMenu(w, s); }, "quest"), O("지금은 바빠서요", "", () => { say("npc", "아, 괜찮아요. 다음에 부탁할게요."); toMenu(w, s); })];
      return;
    }
    e.met[n.id] = e.met[n.id] || w.day;
    toMenu(w, s);
  }
  /* ---------------------------------------------------------------- 첫 걸음: 직업마다 처음 며칠의 이야기
   * 새 삶을 시작하면 그 직업의 선배(같은 마을의 같은 일 하는 사람, 없으면 길드)가 처음 할 일을 일러 준다. 단계는 차례로 열리고,
   * 미션 칸 맨 위에 '첫 걸음'으로 보이며 길 안내가 켜져 있다. 셈은 ext.tally(일·수확·판매·사냥)와 이미 있는 기록(만난 사람·밭·유적·의뢰)
   * 단계: { text, done(w, m, d) d = 시작 때와의 차이, goal(w, m), reward, say(선배의 한마디) } */
  const tallyOf = (w) => { const e = EX(w), t = e.tally || {}; return { work: t.work || 0, harvest: t.harvest || 0, sold: t.sold || 0, soldMade: t.soldMade || 0, bought: t.bought || 0, soldAway: t.soldAway || 0, heal: t.heal || 0, arrest: t.arrest || 0, taught: t.taught || 0, night: t.night || 0, buyGold: t.buyGold || 0, sellGold: t.sellGold || 0, kill: t.kill || 0, big: t.big || 0, gifted: Object.keys(e.gifted || {}).length - Object.keys(e.badGift || {}).length, codex: Object.keys(e.codex || {}).length, towns: w.player.stat.towns.length, met: Object.keys(e.met || {}).length, looted: Object.keys(e.looted || {}).length, quests: e.missions.filter((m) => m.done && !m.gaveUp && m.type !== "story" && m.type !== "arc" && m.type !== "appt").length, planted: Object.values(e.farm || {}).filter((f) => f.crop).length }; };
  const place = (w, town, kind, label) => { const pl = town && G.placeOf(town, kind); return pl ? { x: pl.x + 0.5, y: pl.y + 0.5, label } : null; };
  /** 재료를 구할 곳: 이 마을 시장, 다 팔렸으면 우리에서 직접 얻거나 재고가 있는 가장 가까운 마을 시장 */
  function buyGoal(w, id) {
    const here = w.player.town, has = (t) => ((w.towns[t] || {}).stock || {})[id] > 0, beast = { milk: "cow", egg: "chicken" }[id], at = (t) => G.TOWN_POS[t] || [0, 0], [hx, hy] = at(here);
    if (!has(here) && beast && G.herdOf(w, here).some((r) => r.type === beast && !r.out && r.ready > 0)) { const q = place(w, here, "ranch", `${iname(id)} 얻기 (공동 우리)`); if (q) return q; }
    const far = has(here) ? null : Object.keys(w.towns).filter((t) => has(t) && G.placeOf(t, "market")).sort((a, b) => Math.hypot(at(a)[0] - hx, at(a)[1] - hy) - Math.hypot(at(b)[0] - hx, at(b)[1] - hy))[0];
    return far ? place(w, far, "market", `${iname(id)} 사기 (${w.towns[far].name} 시장)`) : place(w, here, "market", `${iname(id)} 사기 (시장)`);
  }
  function openGround(w) { // 마을 밖 가까운 풀밭 (밭을 일굴 자리)
    const t = w.player.home, [cx, cy] = G.TOWN_POS[t] || [w.ppos.x, w.ppos.y];
    for (let r = 20; r < 40; r += 2) for (let a = 0; a < 16; a++) { const x = Math.round(cx + Math.cos(a / 16 * Math.PI * 2) * r), y = Math.round(cy + Math.sin(a / 16 * Math.PI * 2) * r * 0.8); if (G.grassy && G.grassy(w, x, y) && G.walkable(w, x, y)) return { x: x + 0.5, y: y + 0.5, label: "마을 밖 풀밭" }; }
    return null;
  }
  const unmet = (w, word) => nearFolk(w, (n) => (word ? EX(w).gifted || {} : EX(w).met || {})[n.id], word || "에게 인사"), unasked = (w, m) => nearFolk(w, (n) => (m.asked || []).includes(n.id), "에게 묻기");
  function nearFolk(w, skip, word) { const k = G.walkers; const c = w.residents(w.player.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && !skip(n) && k.get(n.id) && !k.get(n.id).inside); if (!c.length) return place(w, w.player.town, "square", "광장에서 사람 만나기"); const n = c.sort((a, b) => Math.hypot(k.get(a.id).x - w.ppos.x, k.get(a.id).y - w.ppos.y) - Math.hypot(k.get(b.id).x - w.ppos.x, k.get(b.id).y - w.ppos.y))[0]; return { x: k.get(n.id).x, y: k.get(n.id).y, label: n.name + word }; }
  function nearRuin(w) { const M = G.MAP, lt = EX(w).looted || {}; let best = null, bd = 1e9; const look = (x, y) => { const d = Math.hypot(x - w.ppos.x, y - w.ppos.y); if (lt[M.I(x, y)] === undefined && d < bd) { bd = d; best = [x, y]; } }; for (const s of M.slabs) look(s.x, s.y); for (let y = 2; y < G.MH - 2; y++) for (let x = 2; x < G.MW - 2; x++) if (M.obj[M.I(x, y)] === G.O.MOUND) look(x, y); return best ? { x: best[0] + 0.5, y: best[1] + 0.5, label: "유적이나 흙더미" } : null; }
  const myFarm = (w) => { const e = EX(w); const k = Object.keys(e.farm || {}).find((key) => e.farm[key].crop && e.farm[key].owner === w.player.id); if (!k) return null; const [x, y] = k.split(",").map(Number); return Number.isFinite(x) ? { x: x + 0.5, y: y + 0.5, label: "내 밭" } : null; };
  const workPlace = (w) => { const J = A.JOBS[w.player.job] || {}; return place(w, w.player.town, J.workplace || "guild", `${J.name || ""} 일터`); };
  const STARTS = {
    farmer: [
      { text: "공동 밭 빈 이랑을 갈고 내 씨앗 심기", kit: { hoe: 1, can: 1, seed_turnip: 4 }, done: (w, d) => d.planted > 0, goal: (w) => place(w, w.player.town, "fields", "공동 밭") || openGround(w), reward: 5, say: "농사는 자기 이랑부터예요. 제가 쓰던 괭이랑 씨앗을 줄게요." },
      { text: (w) => { const wk = A.fieldWorkFor(w); return `공동 밭에서 ${wk ? wk.name : "마을 밭일"} 1회 돕기`; }, done: (w, d) => d.work > 0, goal: (w) => place(w, w.player.town, "fields", "공동 밭"), reward: 6, say: "잘 심었어요. 자라는 동안 마을 밭일을 도와 봐요. 보수도 나와요." },
      { text: "매일 물을 주고 첫 수확하기", done: (w, d) => d.harvest > 0, goal: myFarm, reward: 10, say: "비 오는 날은 물을 안 줘도 돼요." },
      { text: "수확한 작물을 시장에 팔기", done: (w, d) => d.soldMade > 0, goal: (w) => place(w, w.player.town, "market", "시장"), reward: 8, say: "첫 수확은 시장에 내 봐요. 마을에 모자란 건 값을 더 쳐 줘요." },
    ],
    merchant: [
      { text: "다른 마을 시세 알아보기 (주점 손님이나 짐꾼·마부에게)", done: (w, d, m) => !!dealOf(w, m) || Object.keys(EX(w).stockSeen || {}).filter((t) => t !== w.player.home).length >= 4, /* 남는 거래를 찾거나, 여러 마을을 알아봤으면 */ goal: (w) => place(w, w.player.town, "tavern", "주점 (여행자에게 시세 묻기)"), reward: 4,
        say: "장사는 정보가 먼저예요. 다른 마을 시세부터 알아봐요." },
      { text: (w, m) => { const d = dealOf(w, m); return d ? `싸게 사 두기: ${G.ITEMS[d.id].name} ${d.n}개 (여기 ${d.buy}닢 → ${w.towns[d.to].name}에서 ${d.sell}닢쯤)` : "시장에서 물건 3개 사 두기"; },
        done: (w, d, m) => d.bought >= ((m.deal && m.deal.n) || 3), goal: (w) => place(w, w.player.home, "market", "시장"), reward: 4,
        say: "들은 얘기대로 여기서 싸게 사 둬요. 많아야 세 개쯤이에요." },
      { text: (w, m) => { const d = dealOf(w, m); return d ? `${w.towns[d.to].name}에 가서 팔기` : "다른 마을 시장에 가서 팔기"; },
        done: (w, d) => d.soldAway > 0, goal: (w, m) => { const d = dealOf(w, m); return d ? place(w, d.to, "market", `${w.towns[d.to].name} 시장`) : null; }, reward: 8,
        say: "이제 길을 떠나요. 마부가 있으면 마차를 타도 돼요." },
      { text: (w, m) => `장사로 금화 20닢 벌기 (${Math.max(0, Math.min(20, Math.round(tradeGain(w, m))))}/20)`, done: (w, d, m) => tradeGain(w, m) >= 20,
        goal: (w, m) => { const d = dealOf(w, m, true); return d ? place(w, w.player.town, "market", `${G.ITEMS[d.id].name} 사기 → ${w.towns[d.to].name}에 팔기`) : place(w, w.player.town, "tavern", "주점 (시세 묻기)"); }, reward: 10,
        say: "봤죠? 돌아올 때도 빈 수레로 오지 마요." },
    ],
    guard: [
      { text: "순찰 돌기 1회", wk: "patrol", done: (w) => wkCount(w, "patrol") >= 1, goal: workPlace, reward: 5, say: "경비는 발로 하는 거예요. 거리마다 누가 사는지 눈에 익혀요." },
      { text: (w, m) => `주민 3명에게 수상한 일 없는지 묻기 (${Math.min(3, (m.asked || []).length)}/3)`, ask: true, done: (w, d, m) => (m.asked || []).length >= 3, goal: unasked, reward: 5, say: "얼굴을 익혀 둬야 낯선 사람이 눈에 띄죠." },
      { text: "밤 순찰 1회 (저녁 8시 이후 ‘순찰 돌기’)", done: (w, d) => d.night > 0 && wkCount(w, "patrol") >= 2, goal: workPlace, reward: 8, say: "도둑은 밤에 다녀요. 잠은 그다음에 자요." },
      { text: (w) => { const c = G.knownCrimes(w)[0]; return c ? `범인 체포: ${w.npcs[c.e.actor].name} (직업 기술 사용)` : "범인 하나 체포하거나 현상금·의뢰 하나 해결하기"; },
        done: (w, d) => d.arrest > 0 || d.quests > 0,
        goal: (w) => { const c = G.knownCrimes(w)[0], k = c && G.walkers.get(c.e.actor); if (k) return { x: k.x, y: k.y, label: `${w.npcs[c.e.actor].name} (체포)` }; const m = EX(w).missions.find((x) => !x.done && isSide(x) && x.type !== "appt"); return m ? missionGoal(w, m) : place(w, w.player.town, "guild", "길드 게시판 (현상금)"); }, reward: 12,
        say: "‘체포’를 선택하고 다가가요. 죄 없는 사람을 잡으면 원망만 사요." },
    ],
    priest: [
      { text: "축복 기도 1회", wk: "bless", done: (w) => wkCount(w, "bless") >= 1, goal: workPlace, reward: 5, say: "마음이 편해지면 몸도 따라 나아요." },
      { text: (w) => { const n = sickest(w); return n ? `아픈 이웃 돌보기: ${n.name} (치유의 기도)` : "아픈 이웃 돌보기 (치유의 기도)"; }, done: (w, d) => d.heal > 0,
        goal: (w) => { const n = sickest(w), k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (치유의 기도)` } : unmet(w); }, reward: 6,
        say: "신전에 못 오는 사람도 있어요. 찾아가서 기도해 줘요." },
      { text: (w) => { const n = unlettered(w); return n ? `글 모르는 이웃에게 글 가르치기: ${n.name}` : "이웃에게 지식 하나 가르치기"; }, lift: "teach", done: (w, d) => d.taught > 0,
        goal: (w) => { const n = unlettered(w), k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (글 가르치기)` } : unmet(w); }, reward: 8,
        say: "글을 가르치는 것도 사제가 할 일이에요. 한 시간이면 돼요." },
      { text: "주민의 부탁이나 길드 의뢰 하나 들어주기", favor: true, done: (w, d) => d.quests > 0, goal: (w) => { const m = EX(w).missions.find((x) => !x.done && isSide(x) && x.type !== "appt"); return m ? missionGoal(w, m) : place(w, w.player.town, "guild", "길드 게시판"); }, reward: 10, say: "사제는 마을 사람들 곁에 있어야 해요." },
    ],
    adventurer: [
      { text: "길드 게시판에서 의뢰 하나 받기", done: (w) => EX(w).missions.some((m) => m.board), goal: (w) => place(w, w.player.town, "guild", "길드 게시판"), reward: 5, say: "맨손으론 토끼도 못 잡아요. 제가 쓰던 돌창을 줄게요." },
      { text: "사냥감 하나 잡기", done: (w, d) => d.kill > 0, goal: (w) => huntGround(w, "rabbit"), reward: 8, say: "마을 밖 들판엔 토끼가 많아요. 몸부터 풀어 봐요." },
      { text: "옛 유적이나 수상한 흙더미 살펴보기", done: (w, d) => d.looted > 0, goal: nearRuin, reward: 10, say: "옛길 가까이에 유적이 몇 군데 남아 있어요. 운이 좋으면 두루마리도 나오죠." },
      { text: "의뢰 하나 해결하기", done: (w, d) => d.quests > 0, goal: (w) => { const m = EX(w).missions.find((x) => !x.done && isSide(x)); return m ? missionGoal(w, m) : place(w, w.player.town, "guild", "길드 게시판"); }, reward: 15, say: "받은 의뢰는 끝까지 해내야 이름이 알려져요." },
    ],
    _: [
      { text: "일터에 가서 처음으로 일해 보기", done: (w, d) => d.work > 0, goal: workPlace, reward: 6, say: "일감은 일터에 있어요. 가서 하나 골라 봐요." },
      { text: "마을 사람 3명과 인사하기", done: (w, d) => d.met >= 3, goal: unmet, reward: 6, say: "손님이 될 사람들이에요. 얼굴을 익혀 둬요." },
      { text: "일터에서 세 번 더 일하기", done: (w, d) => d.work >= 4, goal: workPlace, reward: 10, say: "실력은 해 본 만큼 늘어요. 몇 번 더 해 봐요." },
      { text: "주민의 부탁이나 길드 의뢰 하나 들어주기", favor: true, done: (w, d) => d.quests > 0, goal: (w) => { const m = EX(w).missions.find((x) => !x.done && isSide(x) && x.type !== "appt"); return m ? missionGoal(w, m) : place(w, w.player.town, "guild", "길드 게시판"); }, reward: 12, say: "이웃 부탁을 들어주다 보면 일거리도 저절로 생겨요." },
    ],
  };
  /* 손으로 만드는 직업의 첫 걸음: 선배가 준 재료로 그 직업다운 일 → 재료를 스스로 모으기 → 그 재료로 다시(또는 다음 일) → 만든 것 팔기·부탁.
   *  대장장이는 도끼부터(그 도끼로 나무를 벤다), 세공사는 다듬은 보석으로 반지까지. 손님을 받는 일·현장을 도는 일(축복 기도·순찰·새로 생긴 직업)도 계절·동선까지 맞춰 자동 생성 */
  const FIRST_WORK = { blacksmith: "forge_axe" };
  const wkCount = (w, id) => ((EX(w).tally || {}).wk || {})[id] || 0;
  const iname = (id) => (G.ITEMS[id] || {}).name || id;
  const startCache = {};
  function craftStarts(job, w) {
    const J = A.JOBS[job], all = A.worksOf(job).filter((x) => x.steps);
    if (!all.length) return null;
    const dyn = !!(J && J.gen) || all.some((x) => x.seasons);
    if (!dyn && startCache[job] !== undefined) return startCache[job];
    const open = w ? all.filter((x) => A.workOpen(w, x)) : all;
    const ws = open.length ? open : all;
    const w1 = ws.find((x) => x.id === FIRST_WORK[job]) || ws.find((x) => x.needs) || ws[0];
    const w2 = ws.find((x) => x !== w1 && x.needs) || w1;
    const wp = (ww) => workPlace(ww);
    const doneN = (ww, target) => (all.some((x) => x.seasons) ? all.reduce((s, x) => s + wkCount(ww, x.id), 0) : wkCount(ww, target.id));
    let out;
    if (!w1.needs) out = [ // 손님을 받거나 현장을 도는 일
      { text: `${w1.name} 1회`, wk: w1.id, done: (ww) => doneN(ww, w1) >= 1, goal: wp, reward: 6, say: w1.route ? `일터에서 ‘${w1.name}’${jo(w1.name, "을/를").slice(w1.name.length)} 맡아 직접 돌아 봐요. 처음엔 서툴러도 괜찮아요.` : `일터에서 ‘${w1.name}’부터 해 봐요. 처음엔 서툴러도 괜찮아요.` },
      { text: "마을 사람 3명과 인사하기", done: (ww, d) => d.met >= 3, goal: unmet, reward: 6, say: "손님이 될 사람들이에요. 얼굴을 익혀 둬요." },
      { text: `${w1.name} 3회 더`, done: (ww) => doneN(ww, w1) >= 4, goal: wp, reward: 10, say: "실력은 해 본 만큼 늘어요." },
      { text: "주민의 부탁이나 길드 의뢰 하나 들어주기", favor: true, done: (ww, d) => d.quests > 0, goal: (ww) => { const m = EX(ww).missions.find((x) => !x.done && isSide(x) && x.type !== "appt"); return m ? missionGoal(ww, m) : place(ww, ww.player.town, "guild", "길드 게시판"); }, reward: 12, say: "이웃 부탁을 들어주다 보면 일거리도 저절로 생겨요." },
    ];
    else {
      const needs2 = Object.entries(w2.needs || {}).filter(([id]) => !(w1.gives && w1.gives[id])); // 앞 일이 만들어 주는 것은 빼고
      const has = (ww, id, k) => (EX(ww).inv[id] || 0) >= k;
      out = [
        { text: `${w1.name} 1회 (받은 재료로)`, wk: w1.id, kit: w1.needs, done: (ww) => doneN(ww, w1) >= 1, goal: wp, reward: 6, say: `제가 쓰던 재료를 좀 줄게요. ${Object.entries(w1.needs).map(([id, k]) => `${iname(id)} ${k}`).join(", ")}. 일터에서 ‘${w1.name}’${jo(w1.name, "을/를").slice(w1.name.length)} 해 봐요.` },
        { text: (ww) => `재료 모으기: ${needs2.map(([id, k]) => `${iname(id)} ${Math.min(k, EX(ww).inv[id] || 0)}/${k}`).join(", ") || "없음"}`, done: (ww) => needs2.every(([id, k]) => has(ww, id, k)) || doneN(ww, w2) >= (w1 === w2 ? 2 : 1), goal: (ww) => { const miss = needs2.find(([id, k]) => !has(ww, id, k)); return miss ? gatherGoal(ww, miss[0]) || buyGoal(ww, miss[0]) : wp(ww); }, reward: 8, say: `이제 재료는 직접 구해 와요. ${needs2.map(([id]) => iname(id)).join("·")}${jo(needs2.map(([id]) => iname(id)).join("·") || "재료", "이/가").slice((needs2.map(([id]) => iname(id)).join("·") || "재료").length)} 어디서 나는지 알아 두면 평생 써먹어요.` },
        { text: `${w2.name} 1회 (직접 모은 재료로)`, done: (ww) => doneN(ww, w2) >= (w1 === w2 ? 2 : 1), goal: wp, reward: 10, say: `좋아요. 그 재료로 ‘${w2.name}’까지 해 봐요.` },
        { text: "만든 물건을 팔거나 주민 부탁 하나 들어주기", favor: true, done: (ww, d) => d.soldMade > 0 || d.quests > 0, goal: (ww) => place(ww, ww.player.town, "market", "시장"), reward: 12, say: "만든 건 시장에 내도 되고, 이웃에게 갖다줘도 돼요." },
      ];
    }
    if (!dyn) startCache[job] = out;
    return out;
  }
  /** 첫 걸음 단계가 시키는 일 (wkCount로 세는 일) */
  const wkOf = (st) => st && st.wk;
  /* 첫 걸음의 갈래 (docs/DIVERSITY.md E5): 몇 단계는 같은 자리에 다른 과제가 올 수 있다. 어느 갈래인지는 시작할 때 정한다(m.alt). 없으면(옛 저장) 본래 과제 */
  /** 지금 단계의 일을 다 했나 */
  const stepDone = (w, m, st) => { const now = tallyOf(w); return m.tell !== "begin" && !!(m.tell || st.done(w, Object.fromEntries(Object.keys(now).map((k) => [k, now[k] - (m.base[k] || 0)])), m)); };
  const giveOne = { lift: "gift", text: "이웃 한 사람에게 선물하기", done: (w, d) => d.gifted > 0, goal: (w) => unmet(w, "에게 선물"), reward: 10, say: "아는 얼굴이 하나쯤 있어야 마을 생활이 편해요. 작은 거라도 하나 건네 봐요." };
  const bigGame = { text: "멧돼지나 늑대 한 마리 잡기", done: (w, d) => d.big > 0, goal: (w) => huntGround(w, "boar") || huntGround(w, "wolf"), reward: 12, say: "이제 큰 놈을 상대해 봐요. 무기는 꼭 챙기고요." };
  const ALT = {
    farmer: { 3: [{ ...giveOne, say: "첫 수확은 파는 것보다 나눠 먹는 게 남는 장사예요. 누구한테든 하나 건네 봐요." }] },
    merchant: { 3: [{ text: "다른 마을 시장에서 두 번 더 팔기", done: (w, d) => d.soldAway >= 2, goal: (w, m) => { const d = dealOf(w, m, true); return d ? place(w, d.to, "market", `${w.towns[d.to].name} 시장`) : place(w, w.player.town, "tavern", "주점 (시세 묻기)"); }, reward: 10, say: "단골은 두 번째 갔을 때 생겨요. 한 번 더 다녀와요." }] },
    guard: { 1: [{ text: "길드 게시판에서 의뢰 하나 받기", done: (w) => EX(w).missions.some((m) => m.board), goal: (w) => place(w, w.player.town, "guild", "길드 게시판"), reward: 5, say: "마을에 무슨 일이 있는지는 게시판이 제일 먼저 알아요." }], 3: [bigGame] },
    priest: { 2: [{ ...giveOne, reward: 8, say: "빈손으로 가도 되지만, 꽃 한 송이라도 들고 가면 더 반겨 줘요." }], 3: [{ text: "이웃 5명과 인사하기", done: (w, d) => d.met >= 5, goal: (w) => unmet(w), reward: 10, say: "기도하러 오지 않는 사람 이름까지 알아 둬요." }] },
    adventurer: { 2: [bigGame], 3: [{ text: "사냥한 것을 시장에 팔기", done: (w, d) => d.sold > 0, goal: (w) => place(w, w.player.town, "market", "시장"), reward: 12, say: "모험도 먹고살자고 하는 거예요. 가죽 시세부터 알아 둬요." }] },
    _: { 1: [giveOne], 3: [{ text: "만든 물건 두 번 팔기", done: (w, d) => d.soldMade >= 2, goal: (w) => place(w, w.player.town, "market", "시장"), reward: 12, say: "이제 돈을 받고 팔아 봐요. 두 번은 팔아야 감이 와요." }, giveOne] },
  };
  const startsOf = (job, m, w) => {
    if (job === "hand") return trialSteps(m);
    const base = STARTS[job] || craftStarts(job, w) || STARTS._, alt = ALT[job] || (base.some((s) => s.kit) ? { 3: ALT._[3] } : { 1: ALT._[1] });   /* 만드는 일은 마지막 과제만, 손님 받는 일은 인사 과제만 갈린다 */
    return m && m.alt ? base.map((s, i) => { const L = [s, ...(alt[i] || [])]; return L[(m.alt >> (2 * i)) % L.length]; }) : base;
  };
  /* 일손의 첫 걸음 '마을 일 거들기': 아직 제 일이 없는 새 사람이 마을의 여러 일을 하나씩 거들어 본다 (밭일 하나, 손으로 만드는 일 하나, 사람을 상대하는 일 하나).
   *  다 해 보면 마음 가는 일을 고른다(직업 고르는 창, 또는 그 일터의 ‘~ 되기’). 일을 정하면 그 직업의 첫 걸음이 이어진다. 마법사는 여기서 고르지 않는다(마탑에서만) */
  const TRIAL_POOL = [[["farmer", "field_sow"], ["farmer", "field_weed"], ["farmer", "field_reap"], ["farmer", "field_prep"]], [["baker", "bake"], ["blacksmith", "forge_axe"], ["cook", "stew"], ["alchemist", "brew_salve"], ["jeweler", "cut_gem"]], [["guard", "patrol"], ["priest", "bless"], ["courier", "deliver"], ["herder", "tend_pen"]]];
  function pickTrials(w) {
    const p = w.player, out = [], can = ([j, wid]) => w.jobOpen(j) && A.worksOf(j).some((x) => x.id === wid && (x.steps || x.hand) && A.workOpen(w, x) && !G.workNone(w, { town: p.town }, x)) && G.jobReady(A.JOBS[j]);
    const seniorOf = (j) => w.residents(p.town, true).find((n) => n.controller !== "player" && A.isAdult(n) && n.job === j && !A.isRuler(w, n)), all = TRIAL_POOL.slice(1).flat().filter(can);
    for (const pool of TRIAL_POOL) {
      const ok = pool.filter(can);
      const O = originOf(p.origin, p), at = pool === TRIAL_POOL[0], has = ok.filter(([j]) => seniorOf(j) && !out.some((t) => t.job === j)), own = has.filter(([j]) => O && j === O.job), from = own.length ? own : has.length ? has : at ? ok : all.filter(([j]) => seniorOf(j) && !out.some((t) => t.job === j));   /* 해 본 일이 있으면 그 일부터. 이 마을에 하는 사람이 없는 일은 시키지 않는다 (공동 밭은 누구나) */
      if (!from.length) continue;
      const [j, wid] = from[Math.floor(w.rng.next() * from.length)], sn = seniorOf(j);
      const needs = (A.worksOf(j).find((x) => x.id === wid) || {}).needs || {}, wild = w.season === "겨울" ? [] : Object.keys(needs).filter((id) => WILD_OBJ[id]);   /* 들에서 캘 수 있는 재료는 직접 캐 온다 (겨울엔 못 캐니 챙겨 준다) */
      out.push({ job: j, wid, senior: sn ? sn.id : null, sname: sn ? sn.name : null, ...(wild.length ? { wild } : {}) });
    }
    const O = originOf(p.origin, p); if (O) out.sort((a, b) => (b.job === O.job) - (a.job === O.job));   /* 장인의 제자가 씨뿌리기부터 하지 않게: 해 본 일이 먼저 */
    return out;
  }
  const trialCache = new WeakMap();
  const WILD_OBJ = { herb: "HERB", mushroom: "SHROOM" };
  /** 가까운 들에서 지금 캘 수 있는 그 재료 자리 */
  function wildNear(w, id) {
    const o = G.O[WILD_OBJ[id]], P = w.ppos; if (!P) return null;
    let best = null, bd = 1e9;
    for (let y = Math.floor(P.y) - 40; y <= P.y + 40; y++) for (let x = Math.floor(P.x) - 40; x <= P.x + 40; x++) {
      if (G.objAt(w, x, y) !== o || !G.forageReady(w, x, y)) continue;
      const d = Math.hypot(x - P.x, y - P.y); if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5, label: `${iname(id)} 캐기` }; }
    }
    return best;
  }
  function trialSteps(m) {
    if (!m) return STARTS._;
    if (trialCache.has(m)) return trialCache.get(m);
    const steps = (m.trial || []).map((t) => {
      const J = A.JOBS[t.job] || {}, wk = A.worksOf(t.job).find((x) => x.id === t.wid) || {};
      const wild = t.wild || [], kit = wk.needs ? Object.fromEntries(Object.entries(wk.needs).filter(([id]) => !wild.includes(id))) : null, hasKit = kit && Object.keys(kit).length;
      const lack = (w) => wild.find((id) => !G.has(w, id, wk.needs[id]));
      const wildWord = wild.map((id) => `${iname(id)} ${wk.needs[id]}줌`).join(", ");
      return { text: wild.length ? (w) => { const id = lack(w); return id ? `${iname(id)} 캐 오기 (${Math.min(EX(w).inv[id] || 0, wk.needs[id])}/${wk.needs[id]})` : wk.name; } : wk.name,
        kit: hasKit ? kit : null, trial: t, done: (w) => wkCount(w, t.wid) >= 1, reward: 4,
        goal: (w) => { const id = lack(w); return (id && wildNear(w, id)) || place(w, w.player.town, wk.place, `${wk.name} (${J.name} 일터)`); },
        say: `${t.senior !== null && t.senior === m.mentor ? `${J.name} 일은 마침 제가 해요.` : t.sname ? `${J.name} ${t.sname}한테 얘기해 뒀으니` : `${J.name} 일터에 가서`} ‘${wk.name}’${jo(wk.name, "을/를").slice(wk.name.length)} 도와 봐요.${wild.length ? ` 먼저 들에 나가 ${wildWord}을 캐 와요.${hasKit ? " 나머지 재료는 여기 있어요." : ""}` : wk.needs ? " 재료는 여기 있어요." : ""} 서툴러도 괜찮아요.` };
    });
    steps.push({ text: "해 본 일 중에서 직업 고르기", done: (w) => w.player.job !== "hand", goal: (w) => { const n = w.npcs[m.mentor], k = n && n.alive && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name}에게 말하기` } : null; }, reward: 0, pick: true,
      say: "해 보니 어때요? 마음 가는 일을 골라 봐요." });
    trialCache.set(m, steps);
    return steps;
  }
  /** 지금 거들어 볼 차례인 남의 일 (일손일 때만) */
  function trialWork(w) {
    const p = w.player; if (!p || p.job !== "hand") return null;
    const m = EX(w).missions.find((x) => x.type === "story" && !x.done && x.job === "hand"); if (!m || m.tell === "done") return null;   /* 해 봤으면 알리고 나서 다음 일 */
    const st = trialSteps(m)[m.step]; if (!st || !st.trial) return null;
    return A.worksOf(st.trial.job).find((x) => x.id === st.trial.wid) || null;
  }
  /** 이웃 부탁(type: "work")으로 그 일터에서 거들어 줄 수 있는 업무 */
  function favorWorks(w, pl) {
    const out = [], seen = new Set();
    for (const m of EX(w).missions || []) {
      if (m.done || m.ready || m.type !== "work") continue;
      if (pl && m.town && pl.town !== m.town) continue;
      const isField = m.work === "tend_field" || A.FIELD_WORK_IDS.includes(m.work);
      let raw = A.CONTENT.works.find((x) => x.id === m.work);
      let wk = raw && A.worksOf(raw.job).find((x) => x.id === m.work);
      if (isField && (!wk || !A.workOpen(w, wk))) wk = A.fieldWorkFor(w); // 철이 바뀌었거나 예전 저장(tend_field)이어도 지금 철 밭일로 연다
      if (!wk || (pl && wk.place !== pl.kind) || seen.has(wk.id)) continue;
      seen.add(wk.id);
      out.push({ wk, m });
    }
    if (pl) {   /* 싸우다 다친 사람: 전선 진지와, 싸우는 나라의 신전. 누구나 돌볼 수 있다 (가장 위태로운 사람부터) */
      const N = w.natWar, hurt = (pl.kind === "camp" ? A.lying(w) : pl.kind === "temple" && N && [N.a, N.b].includes(w.towns[pl.town].nation) ? w.residents(pl.town).filter((n) => n.ill && n.ill.id === "hurt") : [])
        .filter((n) => n.controller !== "player" && n.ill.nursed !== w.day).sort((a, b) => a.health - b.health)[0];
      if (hurt) out.push({ wk: { ...A.NURSE, place: pl.kind, who: hurt.id }, m: { from: null } });
    }
    return out;
  }
  /** 일손이 처음으로 제 일을 정한다 (직업 고르는 창) */
  function chooseFirstJob(w, id) {
    const p = w.player, J = A.JOBS[id]; if (!p || p.job !== "hand" || !J || J.hidden || J.tower || J.spec) return null;
    A.setJob(p, id);
    w.record("career", `${w.towns[p.town].name}에서 여러 일을 돕던 ${jo(p.name, "이/가")} ${J.start_text || jo(J.name, "이/가") + " 되었다"}`, { actor: p.id, town: p.town, imp: 3, wr: 0.3, data: { from: "hand", to: id, cost: 0 } });
    storyTick(w);
    return `이제 나는 ${jo(J.name, "이다/다")}.`;
  }
  /** 고를 수 있는 일 (해 본 일 먼저) */
  function firstJobs(w) {
    const m = EX(w).missions.find((x) => x.type === "story" && x.job === "hand"), tried = new Set(((m && m.trial) || []).map((t) => t.job));
    return A.CONTENT.jobs.filter((j) => !j.hidden && !j.tower && !j.spec /* 갈래(농기구 대장장이 등)는 그 일을 하다 나중에 */ && w.jobOpen(j.id) && G.jobReady(j) && G.SKILL[j.id]).sort((a, b) => tried.has(b.id) - tried.has(a.id)).map((j) => ({ id: j.id, name: j.name, tried: tried.has(j.id) }));
  }
  /** 사제가 돌볼 사람: 앓는 사람, 없으면 가장 몸이 성치 않은 어른 */
  function sickest(w) { const p = w.player; const ns = w.residents(p.town, true).filter((n) => n.controller !== "player" && n.alive && !n.trip && !n.away); return ns.find((n) => n.ill) || ns.filter((n) => n.health < A.healthCap(n)).sort((a, b) => a.health - b.health)[0] || null; }
  /** 글 모르는 어른 (나와 사이가 나쁘지 않은) */
  function unlettered(w) { const p = w.player; if (!A.knows(p, "letters")) return null; return w.residents(p.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && !A.knows(n, "letters") && opinion(n, p.id) > -10 && !n.trip && !n.away).sort((a, b) => opinion(b, p.id) - opinion(a, p.id))[0] || null; }
  const stText = (w, st, m) => (typeof st.text === "function" ? st.text(w, m) : st.text);
  /** 상인의 첫 거래: 아는 마을 가운데 가장 남는 물건 (정하면 미션에 적어 둔다). again이면 지금 있는 곳 기준으로 다시 */
  function dealOf(w, m, again) {
    if (m.deal && !again) return m.deal;
    const p = w.player, here = again ? p.town : p.home, seen = Object.keys(EX(w).stockSeen || {}).filter((t) => t !== here && w.towns[t]);
    let best = null; for (const t of seen) { const d = G.bestDeal(w, here, t, Math.max(p.gold, 1)); if (d && (!best || d.gain * d.n > best.gain * best.n)) best = d; }
    if (!again && best) m.deal = best;
    return best;
  }
  const tradeGain = (w, m) => { const t = EX(w).tally || {}; return ((t.sellGold || 0) - (m.base.sellGold || 0)) - ((t.buyGold || 0) - (m.base.buyGold || 0)); };
  /** 마을의 촌장: 그 마을에 사는 왕(나라를 다스리는 사람), 없으면 그 마을에서 가장 이름나고 나이 든 어른. { n, title } */
  function chiefOf(w, town) {
    const t = w.towns[town]; if (!t) return null;
    const c0 = t.chief !== null && t.chief !== undefined ? w.npcs[t.chief] : null; // 영향력으로 추대된 촌장 (플레이어면 선배 역할은 다른 어른이 맡는다)
    if (c0 && c0.alive && c0.town === town && c0.controller !== "player" && A.isAdult(c0) && !c0.at_war && !A.isRuler(w, c0)) return { n: c0, title: "촌장" };
    const c = w.residents(town, true).filter((x) => x.controller !== "player" && A.isAdult(x) && !x.at_war && !A.isRuler(w, x)) /* 왕은 새로 온 사람을 맞는 촌장 일을 하지 않는다 */.sort((a, b) => (b.fame + A.age(b) / 8) - (a.fame + A.age(a) / 8))[0];
    return c ? { n: c, title: "촌장" } : null;
  }
  /** 새 삶의 첫 걸음을 연다 (newLife 뒤에 부른다) */
  function beginStory(w, again, triedWk) {
    const p = w.player, e = EX(w); if (!p) return null;
    if (!e.board || !(e.board[p.town] || []).length) refreshBoard(w); // 새 세계 첫날에도 길드 게시판에 의뢰가 붙어 있다
    if (e.missions.some((m) => m.type === "story" && !m.done)) return null;
    const senior = p.job === "hand" ? null : w.residents(p.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && n.job === p.job && !A.isRuler(w, n)).sort((a, b) => b.fame - a.fame)[0];
    const chief = chiefOf(w, p.town), mentor = senior || (chief && chief.n); // 같은 일 하는 선배가 없으면 촌장이 일러 준다. 일손은 맞아 준 촌장이 돌본다
    if (!again && chief) (e.met = e.met || {})[chief.n.id] = w.day - 1;   /* 이름 · 종족을 물어본 그 촌장이다: 다시 처음 보는 사이가 되지 않는다 */
    const m = { type: "story", job: p.job, step: 0, mentor: mentor ? mentor.id : null, base: tallyOf(w), alt: w.rng.randint(0, 255), reward: 0, id: ++e.msSeq, got: 0, day: w.day, done: false };
    if (p.job === "hand") { m.trial = pickTrials(w); m.mentor = chief ? chief.n.id : null; } // 일손: 촌장이 이 일 저 일 이어 준다
    e.missions.unshift(m); e.nav = m.id;
    if (!again) e.early = { day: w.day, done: {} }; // 첫 사흘: 이웃이 먼저 찾아온다
    if (p.job === "merchant") { const T = w.towns[p.town], q = m.mentor !== null ? w.npcs[m.mentor] : null, a = clamp(15, 0, Math.floor(T.treasury || 0)), b = q ? clamp(15 - a, 0, Math.floor(A.needCash(w, q))) : 0, g = a + b; T.treasury -= a; if (b) q.gold -= b; if (g > 0) handTo(w, g, { from: m.mentor, board: p.town, why: "seed", what: "장사 밑천", now: true }); } // 마을 금고에서 내주는 밑천을 선배가 들고 온다. 금고가 모자라면 선배가 보탠다
    if (p.job === "adventurer" && !Object.keys(EX(w).inv).some((id) => (G.ITEMS[id] || {}).weapon)) G.give(w, "stone_spear", 1, "선배에게 받기", mentor ? mentor.name : "길드"); // 맨손으론 사냥을 못 한다
    /* 거들기에서 이 직업의 일을 이미 해 봤으면(같은 일) 첫 단계는 건너뛴다: 같은 일을 두 번 시키지 않는다 */
    const steps0 = startsOf(p.job, m, w), st0 = steps0[0], skip = !!(triedWk && st0 && steps0.length > 1 && wkOf(st0) === triedWk);
    if (skip) m.step = 1;
    const cur = steps0[m.step] || {};
    const kit = cur.kit; if (kit) for (const [id, k] of Object.entries(kit)) G.give(w, id, k, "선배에게 받기", mentor ? mentor.name : "촌장"); // 지금 단계 일의 재료
    // 첫날 저녁: 선배가 주점에서 밥을 사며 마을 사람들 얘기를 해 준다 (약속 → 미션)
    /* 선배의 말은 팝업이 아니라 찾아가서 듣는다 (첫날은 촌장과 막 얘기를 마쳤으니 미션 칸으로 충분하다) */
    if (again && mentor) { m.tell = "begin"; m.first = skip ? "일 도울 때 한 번 해 봤다면서요? 그럼 그건 넘어가요. " + cur.say : cur.say; }
    return m;
  }
  /** 미션은 글로 띄우지 않는다: 맡길 사람이 걸어와 직접 말한다 (opener의 대화가 열린다). 지금 올 수 없으면 false */
  function comeTell(w, n, opener, shout) {
    const k = n && G.walkers.get(n.id); if (!k || k.inside || k.seek || k.town !== w.player.town || A.asleep(w, n)) return false;
    k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(n.id, opener); }; k.say = shout; k.sayT = 2.5; return true;
  }
  /** 새 삶의 첫 장면: 맞아 준 촌장이 곁에 서 있다가 다가와 첫 일과 저녁 약속을 말한다. 못 들었으면 미션 칸이 찾아가라고 한다 */
  function firstWord(w, m) {
    const p = w.player, n = m && w.npcs[m.mentor], cur = m && stepOf(w, m); if (!n || !cur || !cur.say) return;
    m.tell = "begin"; m.first = `첫 일부터 알려 줄게요. ${cur.say}`; m.dine = true;
    if (!G.walkers.get(n.id)) G.updateWalkers(w, 0);
    const k = G.walkers.get(n.id), at = [[2, 1], [-2, 1], [2, 0], [-2, 0], [0, 2], [1, 2], [-1, 2]].map(([x, y]) => [w.ppos.x + x, w.ppos.y + y]).find(([x, y]) => G.walkable(w, Math.floor(x), Math.floor(y))); if (!k) return;
    if (at) Object.assign(k, { x: at[0], y: at[1], inside: false, path: [], goal: null, tix: undefined });
    k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(n.id, "begin"); }; k.say = `${p.name}!`; k.sayT = 2.5;
  }
  /** 첫 일을 듣는다. 첫날이면 저녁 약속까지 (menu: 내가 말을 걸어 들은 자리면 이야기를 이어 간다) */
  function beginTalk(w, s, n, m, menu) {
    const p = w.player, end = () => { if (menu) toMenu(w, s); else { s.options = []; s.over = true; } }, dine = m.dine && G.hour(w) < 16; m.dine = false;
    storyReport(w, s.say); if (!dine) { end(); return; }
    s.say("npc", "오늘 저녁 6시에는 주점으로 와요. 밥은 제가 살게요.");
    s.options = [O("좋아요, 갈게요", "약속이 미션에 추가된다", () => { const ap = A.makeAppt(w, n, p, { act: "meal", day: w.day, hour: 18 }), am = ap && apptMission(w, n, ap); if (am) am.welcome = true; s.say("me", "좋아요, 갈게요."); s.say("npc", "그럼 저녁에 봐요."); end(); }, "quest"),
      O("오늘은 쉬고 싶어요", "", () => { s.say("me", "오늘은 쉬고 싶어요."); s.say("npc", "먼 길 왔으니 그럴 만해요. 푹 쉬어요."); end(); })];
  }
  function storyTick(w) {
    const p = w.player; if (!p || !p.alive) return;
    const m = EX(w).missions.find((x) => x.type === "story" && !x.done); if (!m) return;
    if (m.job === "hand" && p.job !== "hand") { // 일을 정했다: 거들기를 마치고 그 일의 첫 걸음으로
      m.done = true;
      const tw = (m.trial || []).find((t) => t.job === p.job); beginStory(w, true, tw ? tw.wid : null); return;
    }
    const steps = startsOf(m.job, m, w), st = steps[m.step]; if (!st) { m.done = true; return; }
    const now = tallyOf(w), d = Object.fromEntries(Object.keys(now).map((k) => [k, now[k] - (m.base[k] || 0)]));
    if (m.tell || !st.done(w, d, m)) return;
    const nm = m.job === "hand" ? "마을 일 돕기" : "첫걸음", mt = m.mentor !== null && w.npcs[m.mentor];
    m.tell = "done";
    { const t = st.trial, sn = t && t.senior !== null && t.senior !== m.mentor ? w.npcs[t.senior] : null; if (sn && sn.alive && sn.town === p.town) { m.thx = { id: sn.id, q: lastQ(w, t.wid) }; const k = G.walkers.get(sn.id); if (k && w.ppos && Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) < 8) G.say(sn.id, voice(sn, m.thx.q >= 0.7 ? "솜씨가 좋네요!" : "수고했어요. 고마워요."), 4); } }   /* 일터의 선배가 그 자리에서 한마디 한다 */
    if (mt && mt.alive) { G.log(w, `${nm}: ‘${stText(w, st, m)}’ 완료`, "quiet"); if (Story.onMission) Story.onMission(m); return; }
    storyReport(w);
  }
  const lastQ = (w, wid) => (((EX(w).works || {})[wid] || {}).last ?? 0.5);
  /** 마친 단계를 선배에게 알린다: 품삯 · 다음 할 일 · 연장은 찾아가 말할 때 받는다 (선배가 없으면 바로) */
  const next0 = (steps, m) => !!steps[m.step];
  function storyReport(w, say) {
    const p = w.player, m = EX(w).missions.find((x) => x.type === "story" && !x.done && x.tell); if (!m) return false;
    const steps = startsOf(m.job, m, w), st = steps[m.step], who = m.mentor !== null && w.npcs[m.mentor] ? w.npcs[m.mentor].name : "길드 직원", met = !!say;
    say = say || ((k, t) => { if (k !== "me") G.log(w, k === "npc" ? `${who}: “${t}”` : t, "good"); });
    if (m.tell === "begin") { m.tell = null; m.base = tallyOf(w); say("npc", m.first); return true; }
    m.tell = null; if (!st) return false;
    const T = w.towns[p.town], g = clamp(st.reward, 0, Math.floor(T.treasury || 0)), own = met && !g && m.mentor !== null && w.npcs[m.mentor] ? payTo(w.npcs[m.mentor], p, Math.min(st.reward, 3)) : 0, paid = g > 0 ? `금화 ${g}닢` : ""; T.treasury -= g;   /* 금고가 비었으면 선배가 제 주머니에서 조금이라도 낸다 */ m.step += 1; m.base = tallyOf(w);   /* 새로 온 사람을 돕는 마을 돈이다. 선배가 그 자리에서 건넨다 */
    if (met) { p.gold += g; if (g + own > 0) coins(); } else handTo(w, g, { board: p.town, what: "첫걸음 보수" });
    const wid = st.trial ? st.trial.wid : wkOf(st); if (met && wid) { const q = lastQ(w, wid); say("npc", pick(w, q >= 0.7 ? ["아주 잘했다면서요? 솜씨가 있네요.", "다들 칭찬하던데요? 손이 야무지네요.", "이 정도면 바로 일해도 되겠어요.", "벌써 소문이 났어요. 일 잘한다고요."] : q >= 0.35 ? ["처음치고는 잘했어요.", "처음 하는 일인데 끝까지 해냈네요.", "몇 번 더 하면 금방 늘겠어요.", "이만하면 됐어요. 손에 익으면 더 쉬워져요."] : ["생각처럼 잘 안됐죠? 처음엔 다 그래요.", "어려웠죠? 저도 처음엔 그랬어요."])); }
    if (met && next0(steps, m)) say("npc", paid ? pick(w, [`수고했어요. 여기 ${paid}이에요.`, `오늘 보수예요. ${paid}, 받아요.`, `${paid}이에요. 덕분에 한숨 돌렸네요.`]) : own > 0 ? `수고했어요. 마을 금고가 비어서, 이건 제가 드리는 거예요. 금화 ${own}닢이에요.` : "마을 금고가 비어서 보수는 못 줘요. 미안해요.");
    const next = steps[m.step];
    if (next && next.kit) for (const [id, k] of Object.entries(next.kit)) G.give(w, id, k, "받기", who);
    if (next && next.pick && !met) EX(w).jobPick = true; // 알릴 사람이 없으면 직업 고르는 창을 바로 띄운다 (ui). 만나서 말하면 pickMenu
    if (next) say("npc", next.say);   /* 다음 할 일이 마지막 말로 남는다 */
    else {
      m.done = true; p.fame += 2;
      w.record("quest", `${jo(p.name, "이/가")} ${w.towns[p.town].name}에서 ${(A.JOBS[m.job] || {}).name || ""}로서 첫걸음을 뗐다`, { actor: p.id, target: m.mentor, town: p.town, imp: 3, sent: 3, wr: 0.2 });
      if (m.mentor !== null && w.npcs[m.mentor]) adjust(w.npcs[m.mentor], p.id, 10);
      say("npc", "이제 제 몫을 하네요. 한 주쯤 지나면 마을 사람들이 어떻게 볼지 정해질 거예요."); say("sys", `첫걸음을 완료했다 (${met && paid ? paid + ", " : ""}명성 +2)`);
      beginArc(w, m.mentor);
    }
    return true;
  }
  /* 두 번째 이야기 '마을에 자리 잡기': 첫 걸음 뒤 한 주쯤 붙잡을 목표 넷. 순서 없이 아무것부터 해도 되고, 미션 칸에는 아직 안 한 것 하나가 보인다. 다 하면 마을이 제 사람으로 쳐 준다.
   *  아래 목표 가운데 넷을 뽑는다. fit: 직업 · 출신 · 겨레 · 마을마다 더 어울리는 몫 (_는 누구에게나, 없으면 1) */
  const isSide = (m) => !["story", "arc", "dream", "dreampick", "pupil", "report"].includes(m.type);
  const stepWorks = (p) => A.worksOf(p.job).filter((x) => x.steps);
  const ARC = [
    { id: "friend", fit: { _: 1.5, street: 2, human: 1 }, text: (w) => { const b = bestFriend(w); return `이웃 한 명과 친해지기 (${b ? `${b.name} ${Math.max(0, Math.round(opinion(b, w.player.id)))}/30` : "0/30"})`; },
      done: (w) => !!bestFriend(w, 30), goal: (w) => { const b = bestFriend(w); const k = b && G.walkers.get(b.id); return k ? { x: k.x, y: k.y, label: `${b.name} (이야기·선물)` } : unmet(w); },
      say: "마음 맞는 사람이 있으면 자주 찾아가 봐요." },
    { id: "craft", fit: { _: 2, craft: 2, dwarf: 2, granok: 1 }, when: (w) => stepWorks(w.player).length > 0, text: () => "작업에서 ‘좋은’ 등급 이상 받기 (직접 작업)",
      done: (w) => Object.entries(EX(w).works || {}).some(([id, r]) => r.best >= 0.7 && (stepWorks(w.player).some((x) => x.id === id) || (w.player.job === "farmer" && id === "tend_field"))), goal: workPlace,
      say: "손에 익은 대로만 하면 늘 보통이에요. 한 단계씩 직접 해 봐요." },
    { id: "beast", fit: { _: 0.5, adventurer: 5, guard: 3, soldier: 2, beastkin: 1, greytower: 1 }, text: () => "멧돼지나 늑대 한 마리 잡기",
      done: (w, m) => tallyOf(w).big > (m.base.big || 0), goal: (w) => huntGround(w, "boar") || huntGround(w, "wolf"),
      say: "토끼만 잡아서는 이름이 안 알려져요. 멧돼지나 늑대를 잡아 와 봐요. 무기는 꼭 챙기고요." },
    { id: "favors", fit: { priest: 2, guard: 1, street: 1 }, text: (w, m) => `마을 부탁 3건 들어주기 (${Math.min(3, tallyOf(w).quests - (m.base.quests || 0))}/3)`,
      done: (w, m) => tallyOf(w).quests - (m.base.quests || 0) >= 3,
      goal: (w) => { const x = EX(w).missions.find((y) => !y.done && isSide(y) && y.type !== "appt"); return x ? missionGoal(w, x) : place(w, w.player.town, "guild", "길드 게시판"); },
      say: "세 번쯤 들어주면 다들 이름을 기억해요." },
    { id: "room", fit: { fallen: 2, dwarf: 1 }, when: (w) => w.alive().some((n) => n.job === "builder" && n.controller !== "player" && A.isAdult(n)), text: () => "내 방 수리하기 (목수에게 바닥·지붕 맡기기)",
      done: (w) => { const e = EX(w), h = (e.home || {})[w.player.home] || {}; return !!(e.reno || (h.done || []).length); },
      goal: (w) => { const b = w.residents(w.player.town, true).find((n) => n.job === "builder"); const k = b && G.walkers.get(b.id); return k ? { x: k.x, y: k.y, label: `목수 ${b.name}` } : null; },
      say: "여관방이라도 손을 좀 봐야 내 집 같죠. 목수한테 말해 봐요." },
    { id: "save", fit: { merchant: 3, fallen: 2, street: 1 }, text: (w) => `저축하기 (금화 ${Math.min(40, Math.floor(w.player.gold))}/40)`,
      done: (w) => w.player.gold >= 40, goal: (w) => place(w, w.player.town, "market", "시장"),
      say: "번 돈은 조금씩 모아 둬요. 금화 마흔 닢이면 앓아누워도 버틸 수 있어요." },
    { id: "trip", fit: { merchant: 3, adventurer: 2, road: 2 }, when: (w) => !!nearestUnseen(w), text: (w) => { const t = nearestUnseen(w); return `안 가 본 마을에 다녀오기${t ? ` (${w.towns[t].name})` : ""}`; },
      done: (w, m) => tallyOf(w).towns > (m.base.towns || 0), goal: (w) => { const t = nearestUnseen(w); return t ? place(w, t, "square", `${w.towns[t].name} 광장`) : null; },
      say: "세상이 이 마을뿐인 건 아니에요. 옆 마을에도 한번 다녀와요." },
    { id: "crop", fit: { _: 0.7, farm: 3, millbrook: 2 }, when: (w) => w.player.job !== "farmer", text: () => "작물 하나 직접 수확하기",
      done: (w, m) => tallyOf(w).harvest > (m.base.harvest || 0), goal: (w) => myFarm(w) || place(w, w.player.town, "fields", "공동 밭 빈 이랑"),
      say: "빈 이랑에 씨앗 하나만 심어 봐요. 직접 키운 건 맛이 달라요." },
    { id: "codex", fit: { alchemist: 3, elf: 2, road: 1, silvaren: 1 }, text: (w, m) => `도감에 새 물건 4개 등록하기 (${Math.min(4, tallyOf(w).codex - (m.base.codex || 0))}/4)`,
      done: (w, m) => tallyOf(w).codex - (m.base.codex || 0) >= 4, goal: (w) => gatherGoal(w, "mushroom") || gatherGoal(w, "herb"),
      say: "숲이든 시장이든 처음 보는 게 있으면 하나씩 구해 봐요." },
    { id: "elder", fit: { priest: 2, doctor: 2, street: 2 }, when: (w) => !!elderOf(w), text: (w) => { const n = elderOf(w); return `어르신과 친해지기 (${n ? `${n.name} ${Math.max(0, Math.round(opinion(n, w.player.id)))}` : "0"}/20)`; },
      done: (w) => { const n = elderOf(w); return !!n && opinion(n, w.player.id) >= 20; }, goal: (w) => { const n = elderOf(w), k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (이야기·선물)` } : null; },
      say: "이 마을 옛일은 어르신들이 다 알아요. 말벗이 되어 드려요." },
    { id: "king", fit: { guard: 2, fallen: 3, book: 1, lumen: 1 }, when: (w) => { const k = kingHere(w); return !!k && !(EX(w).met || {})[k.id]; }, text: (w) => { const k = kingHere(w); return `왕 만나 보기${k ? ` (${w.towns[k.town].name}의 ${k.name})` : ""}`; },
      done: (w) => { const k = kingHere(w); return !!k && !!(EX(w).met || {})[k.id]; }, goal: (w) => { const k = kingHere(w), g = k && G.walkers.get(k.id); return g ? { x: g.x, y: g.y, label: k.name } : k ? place(w, k.town, "square", `${w.towns[k.town].name} 광장`) : null; },
      say: "이 나라 왕 얼굴은 알아 둬야죠. 말 한마디 걸어 봐요." },
    { id: "ruin", fit: { _: 0.8, adventurer: 4, book: 2, dwarf: 1 }, when: (w) => !!nearRuin(w), text: () => "옛 유적이나 흙더미 하나 조사하기",
      done: (w, m) => tallyOf(w).looted > (m.base.looted || 0), goal: nearRuin,
      say: "들판에 옛사람들이 두고 간 게 있어요. 낮에 다녀와요." },
    { id: "sell", fit: { merchant: 2, craft: 1, granok: 1 }, when: (w) => stepWorks(w.player).length > 0 || w.player.job === "farmer", text: (w, m) => `내가 만든 물건 세 번 팔기 (${Math.min(3, tallyOf(w).soldMade - (m.base.soldMade || 0))}/3)`,
      done: (w, m) => tallyOf(w).soldMade - (m.base.soldMade || 0) >= 3, goal: (w) => place(w, w.player.town, "market", "시장"),
      say: "자기 물건을 찾는 사람이 생겨야 진짜 장사죠." },
    { id: "gift", fit: { human: 1, halfelf: 1, elf: 1, priest: 1 }, text: (w, m) => `이웃 3명에게 선물하기 (${Math.min(3, tallyOf(w).gifted - (m.base.gifted || 0))}/3)`,
      done: (w, m) => tallyOf(w).gifted - (m.base.gifted || 0) >= 3, goal: (w) => unmet(w, "에게 선물"),
      say: "빈손보다 사과 한 알이 나아요. 서넛한테만 돌려 봐요." },
    { id: "teach", fit: { _: 0.8, priest: 3, book: 3 }, when: (w) => !!unlettered(w), text: () => "이웃에게 지식 하나 가르치기",
      done: (w, m) => tallyOf(w).taught > (m.base.taught || 0), goal: (w) => { const n = unlettered(w), k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (가르치기)` } : unmet(w); },
      say: "아는 걸 나누면 두 배가 돼요. 배우고 싶어 하는 사람이 있을 거예요." },
  ];
  /** 이 마을에서 나와 가장 가까운 어르신 */
  const elderOf = (w) => w.residents(w.player.town, true).filter((n) => n.controller !== "player" && A.isElder(n)).sort((a, b) => opinion(b, w.player.id) - opinion(a, w.player.id))[0] || null;
  /** 내가 사는 나라의 임금 */
  const kingHere = (w) => { const N = w.nations[(w.towns[w.player.home] || {}).nation], k = N && N.ruler !== null && N.ruler !== undefined ? w.npcs[N.ruler] : null; return k && k.alive && k.controller !== "player" && w.towns[k.town] ? k : null; };
  /** 나에게 어울리는 목표 넷 */
  function pickGoals(w) {
    const p = w.player, pool = ARC.filter((g) => !g.when || g.when(w)), out = [], weigh = (g) => { const f = g.fit || {}; return (f._ ?? 1) + [p.job, p.origin, p.race, p.home].reduce((a, k) => a + (f[k] || 0), 0); };
    while (out.length < 4 && pool.length) { const g = w.rng.choices(pool, pool.map(weigh)); pool.splice(pool.indexOf(g), 1); out.push(g.id); }
    return out;
  }
  /* 농부의 기다림: 순무가 자라는 나흘 동안 아침마다 선배·이웃이 짧은 일을 하나씩 준다 (미션 type chore).
   *  감자 씨앗 사서 두 이랑 더 심기 → 이웃 밭 일손 돕기(손으로 계절 밭일) → 산딸기 따다 주기. 받고 안 해도 그만 */
  const myCrops = (w) => Object.values(EX(w).farm || {}).filter((f) => f.crop && f.owner === w.player.id).length;
  const fieldWorkN = (w) => [...A.FIELD_WORK_IDS, "tend_field"].reduce((s, id) => s + (((EX(w).works || {})[id] || {}).n || 0), 0);
  const CHORES = [
    { kind: "plant", title: () => "감자 씨앗 사서 두 이랑 더 심기", need: 2, now: (w) => myCrops(w), goal: (w) => (G.has(w, "seed_potato", 1) ? place(w, w.player.home, "fields", "공동 밭 빈 이랑") : place(w, w.player.home, "market", "감자 씨앗 사기 (시장)")),
      say: (n) => `순무만 보고 있으면 심심하죠? 감자도 심어 봐요. 시장에서 씨앗 두 개면 돼요. 순무보다 오래 걸리지만 값이 더 나가요.`, reward: 6 },
    { kind: "weed", title: (w, m) => { const wk = A.fieldWorkFor(w); return `${w.npcs[m.from] ? w.npcs[m.from].name : "이웃"}의 밭 잡초 뽑기 (공동 밭에서 ‘${wk ? wk.name : "밭일"}’ 한 번)`; }, need: 1, now: fieldWorkN, goal: (w) => place(w, w.player.home, "fields", "공동 밭"),
      say: () => `우리 밭에 일손이 모자라요. 같이 좀 거들어 줄래요? 공동 밭에서 이번 계절 밭일을 직접 해 보면 돼요. 실력이 늘면 보수도 더 받아요.`, reward: 8 },
    { kind: "fetch", say: () => `산딸기잼을 담그려는데 손이 모자라요. 숲가 덤불에서 산딸기 네 개만 따다 줄래요?` },
  ];
  function farmChores(w) {
    const p = w.player, e = EX(w); if (!p || !p.alive || p.job !== "farmer" || p.asleep || p.trip || p.jail > 0) return;
    const st = e.missions.find((m) => m.type === "story" && !m.done && m.job === "farmer"); if (!st || st.step !== 2) return;
    const h = G.hour(w); if (w.day <= st.day || h < 7 || h >= 11 || (e.chore && e.chore.day === w.day)) return; // 첫날은 이미 바쁘니 이튿날 아침부터
    const k = (e.chore && e.chore.n) || 0; if (k >= CHORES.length) return;
    const c = CHORES[k], who = w.residents(p.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && !n.trip && !n.away && n.id !== st.mentor && (n.job === "farmer" || k === 2) && !n.ill && !(n.jail > 0) && !A.asleep(w, n) && !(G.walkers.get(n.id) || { inside: true }).inside /* 지금 올 수 있는 사람 */).sort((a, b) => b.traits.kindness - a.traits.kindness)[0];
    if (c.kind === "fetch" && !obtainable(w, p.town, "berry")) return;
    if (e.choreAsk && e.choreAsk.day === w.day && h - e.choreAsk.h < 0.5) return;   /* 길이 막혔거나 내가 바빴으면 30분 뒤에 다시 온다 */
    if (comeTell(w, k === 0 || !who ? w.npcs[st.mentor] : who, "chore", `${p.name}!`)) e.choreAsk = { day: w.day, h };
  }
  /** 이웃이 찾아와 그날의 짧은 일을 부탁한다 */
  function choreTalk(w, s, n) {
    const e = EX(w), k = (e.chore && e.chore.n) || 0, c = CHORES[k]; if (!c || (e.chore && e.chore.day === w.day)) return false;
    e.chore = { day: w.day, n: k + 1 }; e.met = e.met || {}; if (e.met[n.id] === undefined) { s.say("npc", introduce(w, n)); e.met[n.id] = w.day; }
    s.say("npc", c.say()); const bye = (me, npc) => { s.say("me", me); s.say("npc", npc); s.options = []; s.over = true; };
    s.options = [O("좋아요, 해 볼게요", "미션", () => bye("좋아요, 해 볼게요.", addMission(w, c.kind === "fetch" ? { type: "fetch", item: "berry", n: 4, from: n.id, reward: 10 } : { type: "chore", kind: c.kind, from: n.id, base: c.now(w), reward: c.reward }) ? "고마워요. 천천히 해도 돼요." : "할 일이 많아 보이네요. 다음에 부탁할게요."), "quest"),
      O("오늘은 어려워요", "", () => bye("오늘은 어려워요.", "괜찮아요. 다음에 해요."))];
    return true;
  }
  function choreTick(w) {
    const e = EX(w);
    for (const m of e.missions) if (!m.done && m.type === "chore") { const c = CHORES.find((x) => x.kind === m.kind); if (c && c.now(w) - m.base >= c.need) completeMission(w, m, `${c.title(w, m)}: 완료했다.`); }
  }
  /* 세 번째 이야기 '꿈': 자리를 잡은 뒤 믿을 만한 사람과 이야기하며 꿈을 하나 고른다(미션 dreampick). 고른 꿈은 p.dream에 담기고(주민의 꿈과 같은 정의),
   *  꿈마다 3~4단계의 긴 목표가 미션 dream으로 이어진다. 다 이루면 세계 기록에 남고 새 꿈을 고를 수 있다 */
  const step3 = (v) => Math.max(10, Math.round(v / 10) * 10);
  const DREAM_PATHS = {
    wealth: { hint: "금화를 모아 손꼽히는 부자가 되기", stages: [
      { text: (w, p, d) => `금화 ${step3(d.goal / 3)}닢 모으기`, need: (w, p, d) => step3(d.goal / 3), now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "모으는 것부터예요. 버는 걸 늘리고 쓰는 걸 줄여요." },
      { text: (w, p, d) => `금화 ${step3(d.goal * 2 / 3)}닢 모으기`, need: (w, p, d) => step3(d.goal * 2 / 3), now: (w, p) => Math.floor(p.gold), goal: (w) => place(w, w.player.town, "tavern", "주점 (다른 마을 시세)"), say: "보수만으론 오래 걸리죠. 싸게 사서 비싸게 파는 것도 방법이에요." },
      { text: (w, p, d) => `금화 ${d.goal}닢 모으기`, need: (w, p, d) => d.goal, now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "거의 다 왔어요. 여기서 흔들리지 마요." } ] },
    shop: { hint: "다른 일을 배워 직업 바꾸기", pickJob: true, stages: [
      { when: (w, p, d) => !!A.JOBS[d.job].needKnow && !A.knows(p, A.JOBS[d.job].needKnow), text: (w, p, d) => `‘${A.KNOW(A.JOBS[d.job].needKnow).name}’ 배우기 (아는 사람에게 ‘무언가 가르쳐 줄 수 있어요?’)`, need: () => 1, now: (w, p, d) => (A.knows(p, A.JOBS[d.job].needKnow) ? 1 : 0),
        goal: (w, p, d) => { const k = A.JOBS[d.job].needKnow, t = w.residents(p.town, true).find((n) => n.controller !== "player" && A.isAdult(n) && A.knows(n, k)), kk = t && G.walkers.get(t.id); return kk ? { x: kk.x, y: kk.y, label: `${t.name} (배우기)` } : unmet(w); }, say: "그 일은 지식이 있어야 해요. 아는 사람을 찾아가 가르쳐 달라고 해요." },
      { text: (w, p, d) => `금화 ${A.JOBS[d.job].entry_cost}닢 모으기 (${A.JOBS[d.job].name} 전직 비용)`, need: (w, p, d) => A.JOBS[d.job].entry_cost, now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "직업을 바꾸려면 돈이 들어요. 지금 하는 일로 모아 봐요." },
      { text: (w, p, d) => `${A.JOBS[d.job].name} 되기 (그 일터에서)`, need: () => 1, now: (w, p, d) => (p.job === d.job ? 1 : 0), goal: (w, p, d) => place(w, p.town, A.JOBS[d.job].workplace || "square", `${A.JOBS[d.job].name} 일터`), say: "이제 그 일터로 가 봐요. 거기서 ‘되기’를 고르면 돼요." } ] },
    family: { hint: "사랑하는 사람과 가정을 꾸리기", stages: [
      { text: () => "마음 맞는 사람 만들기 (친밀도 50)", need: () => 50, now: (w, p) => { const b = bestFriend(w); return b ? Math.round(opinion(b, p.id)) : 0; }, goal: (w) => { const b = bestFriend(w), k = b && G.walkers.get(b.id); return k ? { x: k.x, y: k.y, label: `${b.name} (함께 시간 보내기)` } : unmet(w); }, say: "자주 보고, 약속 잡고, 작은 선물도 해요. 정은 그렇게 쌓여요." },
      { text: () => "연인 되기", need: () => 1, now: (w, p) => (p.lover !== null && p.lover !== undefined) || (p.spouse !== null && p.spouse !== undefined) ? 1 : 0, goal: (w) => { const b = bestFriend(w), k = b && G.walkers.get(b.id); return k ? { x: k.x, y: k.y, label: `${b.name} (고백하기)` } : null; }, say: "좋아하면 좋아한다고 말해요. 기다리기만 하면 놓쳐요." },
      { text: () => "혼례 올리기", need: () => 1, now: (w, p) => (p.spouse !== null && p.spouse !== undefined ? 1 : 0), goal: (w, p) => { const n = w.npcs[p.lover], k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (청혼)` } : null; }, say: "함께 살 사람이면 청혼해요. 마을 사람들이 혼례를 차려 줄 거예요." },
      { text: () => "아이 갖기", need: () => 1, now: (w, p) => (p.children.length ? 1 : 0), goal: () => null, say: "이제 서두를 것 없어요. 함께 지내다 보면 찾아올 거예요." } ] },
    fame: { hint: "누구나 아는 유명인 되기", stages: [
      { text: (w, p, d) => `명성 ${d.start + 5} 쌓기`, need: (w, p, d) => d.start + 5, now: (w, p) => p.fame, goal: (w) => place(w, w.player.town, "guild", "길드 게시판"), say: "명성은 가만히 있으면 안 쌓여요. 의뢰를 해내고, 맡은 일도 잘해 봐요." },
      { text: (w, p, d) => `명성 ${d.start + 12} 쌓기`, need: (w, p, d) => d.start + 12, now: (w, p) => p.fame, goal: (w) => place(w, w.player.town, "guild", "길드 게시판 (현상금)"), say: "현상금 같은 큰일을 해내면 소문이 빨리 퍼져요." },
      { text: (w, p, d) => `명성 ${d.goal} 쌓기`, need: (w, p, d) => d.goal, now: (w, p) => p.fame, goal: workPlace, say: "걸작 하나면 다른 마을까지 이름이 알려져요. 실력을 갈고닦아요." } ] },
    wander: { hint: "여러 마을을 여행하기", stages: [2, 3, 4].map((k, i) => ({ text: () => `마을 ${k}곳 방문하기 (지금 사는 마을 포함)`, need: () => k, now: (w, p) => p.stat.towns.length,
      goal: (w, p) => { const t = nearestUnseen(w); return t ? place(w, t, "square", `${w.towns[t].name}`) : null; }, say: ["길을 나서 봐. 마부가 있으면 마차를 타도 돼.", "한 곳 더. 마을마다 사는 법이 달라.", "마지막 한 곳. 다녀오면 세상이 다르게 보일 거야."][i] })) },
    kindness: { hint: "힘들 때 믿고 찾는 이웃 되기", stages: [3, 6, 10].map((k, i) => ({ text: (w, p, d) => `이웃 부탁 ${k}번 들어주기`, need: () => k, now: (w, p, d) => tallyOf(w).quests - d.q0,
      goal: (w) => { const x = EX(w).missions.find((y) => !y.done && isSide(y) && y.type !== "appt"); return x ? missionGoal(w, x) : place(w, w.player.town, "guild", "길드 게시판"); }, say: ["부탁은 작은 것부터. 길드 게시판도 보고, 이웃 얘기도 들어 봐.", "벌써 다들 너를 찾기 시작했어.", "이제 ‘어려울 때 찾아가는 사람’이라고 불릴 거야."][i] })) },
    /* 솜씨 단계마다 한 걸음. 어디까지 갈지는 고를 때 정해진다 (주민의 같은 꿈처럼 지금보다 한 단계 위, 적어도 숙련) */
    master: { hint: "지금 하는 일의 숙련도 높이기", fit: (w, p) => { const k = mainSkill(p); return !!k && A.skillLv(p, k) < 4; }, stages: [2, 3, 4].map((L, i) => ({ when: (w, p, d) => d.lv0 < L && L <= d.goal, text: (w, p, d) => `${A.KNOW(d.k).name} ‘${A.SKILL_LV_NAME[L]}’ 달성하기`, need: () => A.SKILL_LV[L - 1], now: (w, p, d) => Math.floor((A.skillOf(p, d.k) || { xp: 0 }).xp), goal: workPlace,
      say: ["손에 익을 때까지는 자주 하는 게 제일이야.", "이제부터는 하루하루가 다 실력이 돼. 서두르지 마.", "명인은 남보다 오래 매달린 사람이야."][i] })) },
    own_place: { hint: "내 밭이나 가게를 갖기", fit: (w, p) => !!A.ownKind(p.job) && !A.leaseOf(w, p), stages: [
      { text: (w, p) => `금화 ${rent3(w, p)}닢 모으기 (세 계절 치 임대료)`, need: (w, p) => rent3(w, p), now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "임대료부터 모아요. 세 계절 치는 있어야 마음이 편해요." },
      { text: (w, p) => `${A.LEASE_NAME[A.ownKind(p.job)] || "일터"} 임대하기 (길드에서)`, need: () => 1, now: (w, p) => (A.leaseOf(w, p) ? 1 : 0), goal: (w, p) => place(w, p.home, "guild", "길드"), say: "이제 길드에 가 봐요. 빈자리가 있을 거예요." } ] },
    take_hand: { hint: "일꾼을 고용해 함께 일하기", fit: (w, p) => !!A.leaseOf(w, p) && !A.hiresOf(w, p.id).length, stages: [
      { text: (w, p) => `금화 ${handWage(p) * 30}닢 모으기 (한 계절 치 보수)`, need: (w, p) => handWage(p) * 30, now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "사람을 쓰려면 보수부터 넉넉해야죠." },
      { text: () => "일꾼 고용하기 (이웃에게 제안하기)", need: () => 1, now: (w, p) => (A.hiresOf(w, p.id).length ? 1 : 0), goal: (w) => friendGoal(w, "일꾼 고용"), say: "수입이 적은 이웃한테 물어봐요. 반가워할걸요." },
      { text: () => "일꾼과 한 계절 함께 일하기", need: () => 30, now: (w, p) => Math.max(0, ...A.hiresOf(w, p.id).map((h) => w.day - h.since)), goal: workPlace, say: "사람을 구하는 것보다 오래 함께하는 게 더 어려워요." } ] },
    pupil: { hint: "제자에게 내 기술 전수하기", fit: (w, p) => A.skillLv(p, mainSkill(p)) >= 3 && p.job !== "tailor", stages: [
      { text: () => "제자 들이기 (배울 만한 이웃에게 권하기)", need: () => 1, now: (w, p, d) => (A.pupilOf(w, p) || (p.stat.pupils || 0) > d.n0 ? 1 : 0), goal: (w, p) => { const x = A.pupilsFor(w, p)[0], k = x && G.walkers.get(x.id); return k ? { x: k.x, y: k.y, label: `${x.name} (제자로 권하기)` } : unmet(w); }, say: "아직 직업을 못 정한 젊은이를 찾아봐요." },
      { text: () => "제자 가르치기 다섯 번", need: () => 5, now: (w, p, d) => ((p.stat.pupils || 0) > d.n0 ? 5 : (p.stat.lessons || 0) - (d.l0 || 0)), goal: (w, p) => { const x = A.pupilOf(w, p), k = x && G.walkers.get(x.id); return k ? { x: k.x, y: k.y, label: `${x.name} (가르치기)` } : null; }, say: "말로만 하지 말고 옆에서 직접 보여 줘요." },
      { text: () => "제자가 수련을 마칠 때까지 가르치기", need: () => 1, now: (w, p, d) => ((p.stat.pupils || 0) > d.n0 ? 1 : 0), goal: (w, p) => { const x = A.pupilOf(w, p), k = x && G.walkers.get(x.id); return k ? { x: k.x, y: k.y, label: x.name } : null; }, say: "이제 스스로 해 보게 둬요. 그게 제일 어려워요." } ] },
    mend: { hint: "사이가 틀어진 사람과 화해하기", pickWho: true, fit: (w) => foes(w).length > 0, stages: [
      { text: (w, p, d) => `${d.name}의 마음 풀기`, need: (w, p, d) => -d.from, now: (w, p, d) => Math.round(clamp(opinion(w.npcs[d.who], p.id) - d.from, 0, -d.from)), goal: (w, p, d) => whoGoal(w, d.who, "마음 풀기"), say: "먼저 다가가요. 얼굴을 자꾸 보여야 풀려요. 그 사람 부탁을 들어주는 것도 좋고요." },
      { text: (w, p, d) => `${jo(d.name, "과/와")} 다시 친해지기 (친밀도 25)`, need: () => 25, now: (w, p, d) => Math.max(0, Math.round(opinion(w.npcs[d.who], p.id))), goal: (w, p, d) => whoGoal(w, d.who, "친해지기"), say: "이제 옛날처럼 지내면 돼요." } ] },
    nation: { hint: "뜻이 맞는 사람들과 새 나라 세우기", fit: (w, p) => !isRulerP(w, p), stages: [
      { text: () => "뜻을 함께할 사람 3명 모으기", need: () => 3, now: (w, p) => A.pleaMates(w, p).length, goal: (w) => friendGoal(w, "함께하자고 하기"), say: "친한 사람부터 찾아가 봐요. 혼자서는 못 세우는 게 나라예요." },
      { text: () => "금화 120닢 모으기", need: () => 120, now: (w, p) => Math.floor(p.gold), goal: workPlace, say: "사람들을 먹이고 재울 돈이 있어야죠." },
      { text: () => "나라 세우기 (함께할 사람과 의논하기)", need: () => 1, now: (w, p, d) => (Object.values(w.nations).some((N) => N.founder === p.id && N.since >= d.since) ? 1 : 0), goal: (w, p) => { const x = A.pleaMates(w, p)[0], k = x && G.walkers.get(x.id); return k ? { x: k.x, y: k.y, label: `${x.name} (나라 세우기)` } : null; }, say: "다 모였어요. 이제 어디에 세울지 정해요." } ] },
    quiet: { hint: "평온하게 하루하루 보내기", stages: [
      { text: () => "사고 없이 한 계절 보내기", need: () => 30, now: calmDays, goal: () => null, say: "싸움에도 큰돈에도 욕심내지 마요. 그거면 돼요." },
      { text: () => "이웃과 한 약속 3번 지키기", need: () => 3, now: (w, p, d) => EX(w).missions.filter((x) => x.done && !x.gaveUp && x.type === "appt" && x.day >= d.since).length, goal: (w) => friendGoal(w, "같이 놀러 가자고 하기"), say: "조용한 날도 곁에 사람이 있어야 좋죠." },
      { text: () => "사고 없이 한 해 보내기", need: () => 120, now: calmDays, goal: () => null, say: "벌써 이만큼 왔네요. 그냥 이대로 지내요." } ] },
  };
  const mainSkill = (p) => ((A.JOBS[p.job] || {}).teaches || [])[0] || null;
  const rent3 = (w, p) => Math.ceil(A.rentAsk(w, p.home, A.ownKind(p.job) || "stall") * 3);
  const whoGoal = (w, id, what) => { const x = w.npcs[id], k = x && G.walkers.get(id); return k ? { x: k.x, y: k.y, label: `${x.name} (${what})` } : x && x.alive && x.town !== w.player.town ? place(w, x.town, "square", w.towns[x.town].name) : null; };
  const friendGoal = (w, what) => { const b = bestFriend(w); return (b && whoGoal(w, b.id, what)) || unmet(w); };
  /** 나를 미워하는 사람들 (덜 미워하는 쪽부터) */
  const foes = (w) => w.alive().filter((x) => x !== w.player && isAdult(x) && opinion(x, w.player.id) < -20).sort((a, b) => (b.town === w.player.home) - (a.town === w.player.home) || opinion(b, w.player.id) - opinion(a, w.player.id));
  const TROUBLE = new Set(["duel", "assault", "theft", "pickpocket", "burglary", "extort", "murder", "enlist", "desert", "arrest", "revenge", "crowned"]);
  /** 탈 없이 지낸 날 */
  function calmDays(w, p, d) { let last = d.since; for (const e of w.events) if (e && e.actor === p.id && e.day > last && TROUBLE.has(e.kind)) last = e.day; return w.day - last; }
  function nearestUnseen(w) {
    const p = w.player, [hx, hy] = G.TOWN_POS[p.town] || [0, 0];
    return Object.keys(G.TOWN_POS).filter((t) => w.towns[t] && !w.towns[t].fallen && !w.towns[t].border && !p.stat.towns.includes(t)).sort((a, b) => Math.hypot(G.TOWN_POS[a][0] - hx, G.TOWN_POS[a][1] - hy) - Math.hypot(G.TOWN_POS[b][0] - hx, G.TOWN_POS[b][1] - hy))[0] || null;
  }
  const dreamStages = (w, m) => DREAM_PATHS[m.path].stages.filter((g) => !g.when || g.when(w, w.player, m.d) || m.doneS.includes(DREAM_PATHS[m.path].stages.indexOf(g)));
  function askDreamLater(w, mentor) {
    const e = EX(w); if (e.missions.some((m) => !m.done && (m.type === "dreampick" || m.type === "dream"))) return null;
    const m = { type: "dreampick", mentor: mentor ?? null, reward: 0, id: ++e.msSeq, got: 0, day: w.day, done: false };
    e.missions.unshift(m); e.nav = m.id; return m;
  }
  /** 꿈을 고른다 (대화에서). arg는 '다른 일의 길'이면 고른 직업, '화해하기'면 그 사람 */
  function chooseDream(w, id, arg) {
    const p = w.player, D = A.DREAMS[id]; if (!D || !DREAM_PATHS[id]) return null;
    const x = id === "mend" ? w.npcs[arg] : null, job = id === "shop" ? arg : null;
    for (const m of EX(w).missions) if (!m.done && (m.type === "dream" || m.type === "dreampick")) { m.done = true; if (m.type === "dream") m.gaveUp = true; }
    p.dream = { id, since: w.day, best: 0, ...(job ? { job } : x ? { who: x.id, name: x.name, from: Math.min(-1, Math.round(opinion(x, p.id))) } : D.init ? D.init(p, w) : {}) };
    return dreamPath(w);
  }
  /** 품은 꿈에 단계 미션을 붙인다. 이어 살게 된 사람의 꿈도 여기서 이어 간다 */
  function dreamPath(w) {
    const p = w.player, e = EX(w), id = p.dream.id;
    if (id === "fame") { p.dream.start = p.fame; p.dream.goal = p.fame + 20; }
    if (id === "kindness") p.dream.start = p.stat.help;
    if (id === "master") p.dream.lv0 = A.skillLv(p, p.dream.k);
    if (id === "pupil") p.dream.l0 = p.stat.lessons || 0;
    const m = { type: "dream", path: id, d: { ...p.dream, q0: tallyOf(w).quests }, doneS: [], reward: 0, id: ++e.msSeq, got: 0, day: w.day, done: false };
    e.missions.unshift(m); e.nav = m.id;
    if (p.dream.since === w.day) w.record("dream_start", `${jo(p.name, "이/가")} ‘${A.dreamName(p)}’라는 꿈을 품었다`, { actor: p.id, town: p.town, imp: 2, wr: 0.15 });
    return m;
  }
  function dreamNext(w, m) { const st = dreamStages(w, m); return st.find((g) => !m.doneS.includes(DREAM_PATHS[m.path].stages.indexOf(g))) || null; }
  function dreamTick(w) {
    const p = w.player, e = EX(w); if (!p || !p.alive) return;
    const m = e.missions.find((x) => x.type === "dream" && !x.done);
    if (!m) { if (p.dream && e.missions.some((x) => x.type === "dream" && x.gaveUp && x.path === p.dream.id)) { p.dream = null; askDreamLater(w, null); }
      else if (p.dream) { if (DREAM_PATHS[p.dream.id] && !(p.dream.id === "mend" && opinion(w.npcs[p.dream.who], p.id) >= 0)) dreamPath(w); else p.dream = null; }   /* 이어 살게 된 사람이 품고 있던 꿈 */
      return; } // 꿈 미션을 포기하면 꿈도 내려놓는다
    if (m.path === "mend" && !w.npcs[m.d.who].alive) {
      m.done = m.gaveUp = true; p.dream = null; w.record("dream_lost", `${jo(p.name, "은/는")} 끝내 화해하지 못한 채 ${jo(m.d.name, "을/를")} 떠나보냈다`, { actor: p.id, target: m.d.who, town: p.town, imp: 3, sent: -2, wr: 0.2 });
      askDreamLater(w, null); return;
    }
    if (!p.dream) { m.done = m.gaveUp = true; askDreamLater(w, null); return; }   /* 왕의 말에 마음을 돌렸다 */
    for (let g = dreamNext(w, m); g; g = dreamNext(w, m)) {
      if (g.now(w, p, m.d) < g.need(w, p, m.d)) return;
      m.doneS.push(DREAM_PATHS[m.path].stages.indexOf(g)); p.fame += 1;
      const next = dreamNext(w, m);
      if (next) { G.log(w, `꿈 단계 완료: ‘${g.text(w, p, m.d)}’ (명성 +1)`, "quiet"); if (Story.onMission) Story.onMission(m); continue; }
      m.done = true; p.fame += 3;
      const D = A.DREAMS[m.path], dd = p.dream || m.d;
      w.record("dream_done", D.done ? D.done(p, w, dd) : `${jo(p.name, "이/가")} 오랜 꿈을 이뤘다`, { actor: p.id, town: p.town, imp: 5, sent: 2, wr: 0.5, data: { dream: m.path } });
      G.log(w, `꿈을 이뤘다: ‘${A.dreamName(p)}’ (명성 +3). 이제 새로운 꿈을 고를 수 있다.`, "good", "life");
      p.dream = null; askDreamLater(w, null); return;
    }
  }
  /* 왕국 전쟁의 징집령: 내 나라가 싸우면 미션 levy. 이틀 뒤 아침이 집결일이고, 그때까지 싸우는 마을에 가 있지 않으면 징집관이 데려간다.
   *  그 마을 길드에서 세 번 출전하면 복무를 마친다. 집결일 뒤 복무를 마치기 전에 그 마을을 떠나 사흘이 지나면 탈영병으로 수배된다 */
  function levyTick(w) {
    const p = w.player, e = EX(w); if (!p || !p.alive) return;
    const N = w.natWar, side = G.natSide(w), h = G.hour(w);
    for (const m of e.missions) if (!m.done && !m.ready && m.type === "levy") {
      const T = w.towns[m.town];
      if (!N || N.since !== m.war) { m.done = true; if (m.got > 0) { const v = clamp(10 * m.got, 0, Math.floor(T.treasury || 0)); T.treasury -= v; p.fame += m.got; G.log(w, "전쟁이 끝나 집으로 돌아간다.", "good"); handTo(w, v, { board: T.id, what: "참전 보수" }); } else G.log(w, "전쟁이 끝나 징집이 해제되었다.", "quiet"); continue; }
      const due = w.day > m.due || (w.day === m.due && h >= 8);
      if (due && !m.taken && p.town !== m.town && !p.trip && p.jail === 0 && !p.at_war && !p.asleep) { // 징집관이 데려간다
        m.taken = true; p.outside = false; w.move(p, m.town); if (G.placeIn) G.placeIn(w, m.town, "guild");
        G.log(w, `징집관이 찾아와 ${jo(T.name, "으로/로")} 데려갔다. 길드에서 출전하라.`, "warn", "life");
        if (Story.onForced) Story.onForced(m);
      } else if (due && p.town === m.town) { m.taken = true; m.away = null; }
      if (due && m.taken && p.town !== m.town && m.got < m.n) {
        m.away = m.away ?? w.day;
        if (w.day - m.away >= 3) { // 탈영
          m.done = true; m.gaveUp = true; p.flags.add("deserter");
          const ex = G.ext(w), home = p.home; ex.wanted = { town: home, level: Math.min(3, (ex.wanted.town === home ? ex.wanted.level : 0) + 2), lastSeen: G.absMin ? G.absMin(w) : 0 };
          for (const n of w.residents(home, true)) if (n.controller !== "player" && A.isAdult(n)) adjust(n, p.id, -5);
          w.record("desert", `${jo(p.name, "이/가")} ${A.nationName(w, m.side)}의 국경 싸움에서 달아나 탈영병이 되었다`, { actor: p.id, town: home, imp: 4, wr: 0.8, sent: -4 });
          G.log(w, "복무지를 이탈했다. 탈영병으로 수배되었다.", "warn", "life");
        }
      } else if (p.town === m.town) m.away = null;
    }
    if (!N || !side || p.at_war || (e.levied || {})[N.since] || isRulerP(w, p)) return;
    // 마법사가 먼저 간다: 마법사(탑의 마법사·마을 마법사)는 전투 마법사로 불려 가고, 탑의 수습은 싸움이 길어질 때만(60일),
    // 그 밖의 사람은 나라에 전투 마법사가 모자랄 때(셋 미만)나 싸움이 길어질 때만 불려 간다
    const days = w.day - N.since, mage = p.job === "mage" && !p.towerApprentice, pupil = !!p.towerApprentice;
    if (pupil && days < 60) return;
    if (!mage && !pupil && days < 60) {
      const bm = G.battleMages(w, side).length;
      if (bm >= MAGE_QUOTA) { if (!(e.levyNote || {})[N.since]) { (e.levyNote = e.levyNote || {})[N.since] = true; G.log(w, `${jo(A.nationName(w, side), "이/가")} 전쟁에 나섰다. 이번에는 마법사 ${bm}명이 전투 마법사로 소집되어 징집령은 내려지지 않았다.`, "", "mail:blue"); } return; }
    }
    /* 촌장이 찾아와 전한다. 세 시간 안에 만나지 못하면 징집령이 편지로 온다 */
    if (Story.onOpenTalk) { const at = w.day * 1440 + w.clock; if (!e.levyCall || e.levyCall.war !== N.since) e.levyCall = { war: N.since, at }; if (at - e.levyCall.at < 180) { comeTell(w, herald(w, p.town), "levy", `${p.name}!`); return; } }
    const t = levyGive(w); if (t) G.log(w, t.text, "warn", "mail:red");
  }
  /** 징집령을 받는다: 미션이 생긴다 */
  function levyGive(w) {
    const p = w.player, e = EX(w), N = w.natWar, side = G.natSide(w); if (!N || !side || (e.levied || {})[N.since]) return null;
    const bmage = (p.job === "mage" && !p.towerApprentice) || !!p.towerApprentice;
    (e.levied = e.levied || {})[N.since] = true;
    const T = w.towns[A.frontTown(N, side)], k = (w.nations[side] && w.nations[side].ruler !== null && w.npcs[w.nations[side].ruler]) || null;
    const m = addMission(w, { type: "levy", war: N.since, side, town: T.id, board: T.id, n: 3, reward: bmage ? 40 : 30, fame: bmage ? 4 : 3, due: w.day + 2, mage: bmage }); if (!m) return null;
    return { T, bmage, text: bmage ? `${k ? `${k.title || k.name}의 ` : ""}소집령: 전투 마법사로 모레 아침까지 ${T.name} 길드로 모여라. 오지 않으면 징집관이 데리러 온다.` : `${k ? `${k.title || k.name}의 ` : ""}징집령: 모레 아침까지 ${T.name} 길드로 모여라. 오지 않으면 징집관이 데리러 온다.` };
  }
  function levyTalk(w, s) {
    const t = levyGive(w); if (!t) return false;
    s.say("npc", `전쟁이 났어요. ${w.player.name}에게 ${t.bmage ? "전투 마법사 소집령이" : "징집령이"} 내려왔어요.`); s.say("npc", `모레 아침까지 ${t.T.name} 길드로 가야 해요. 안 가면 징집관이 데리러 올 거예요.`);
    s.options = [O("알겠어요", "", () => { s.say("me", "알겠어요."); s.say("npc", "부디 몸조심해요."); s.options = []; s.over = true; })];
    return true;
  }
  const isRulerP = (w, p) => A.isRuler(w, p);
  /* 군량 나르기 (docs/FIGHT_LAYOUT.md 11장 5단계): 길드에서 상자를 지고 진지 · 초소에 부린다. 그만두거나 늦거나 싸움이 끝나면 짐은 떠난 마을로 돌아간다 */
  function supplyTick(w) {
    for (const m of EX(w).missions) if (m.type === "supply" && m.crate) {
      const over = !G.armySpot(w, m.crate.to); if (!m.gaveUp && !over && w.day <= m.due) continue;
      A.crateBack(w, m.crate); m.crate = null; G.log(w, over ? "전투가 끝나 군량을 돌려보냈다." : m.gaveUp ? "맡은 군량을 돌려보냈다." : "기한을 넘겨 군량을 돌려보냈다.", "quiet"); m.done = m.gaveUp = true;
    }
  }
  function dropSupply(w) {
    const m = EX(w).missions.find((x) => !x.done && x.type === "supply"); if (!m) return "전달할 군량이 없다.";
    const F = m.crate.from, g = A.dropCrate(w, w.player, m.crate, true); handTo(w, g, { board: F, what: "군량 운반 보수", quiet: true }); m.crate = null; m.done = true; if (Story.onMission) Story.onMission(m);
    return `군량을 전달했다. ${g > 0 ? `보수 ${g}닢은 ${w.towns[F].name} 길드에서 받는다.` : "보낸 마을 금고가 비어 보수는 없다."}`;
  }
  const MAGE_QUOTA = 3; // 나라에 전투 마법사가 이만큼 있으면 일반 주민은 처음엔 부르지 않는다
  function onSkirmish(w, win) {
    const m = EX(w).missions.find((x) => !x.done && !x.ready && x.type === "levy"); if (!m) return;
    m.got = (m.got || 0) + 1;
    if (m.got >= m.n) { completeMission(w, m, `${w.towns[m.town] ? w.towns[m.town].name : "국경"}에서 맡은 복무를 마쳤다.`); w.record("served", `${jo(w.player.name, "이/가")} ${A.nationName(w, m.side)}의 국경 싸움에서 복무를 마치고 돌아왔다`, { actor: w.player.id, town: w.player.home, imp: 4, wr: 0.5, sent: 2 }); }
  }
  function bestFriend(w, min = -1e9) {
    const p = w.player;
    return w.residents(p.town, true).filter((n) => n.controller !== "player" && A.isAdult(n) && opinion(n, p.id) >= min).sort((a, b) => opinion(b, p.id) - opinion(a, p.id))[0] || null;
  }
  const arcGoals = (w, m) => ARC.filter((g) => m.goals.includes(g.id));
  function beginArc(w, mentor) {
    const e = EX(w), p = w.player;
    if (e.missions.some((m) => m.type === "arc")) return null;
    const m = { type: "arc", goals: pickGoals(w), doneG: [], mentor: mentor ?? null, base: tallyOf(w), reward: 0, id: ++e.msSeq, got: 0, day: w.day, done: false };
    e.missions.unshift(m); e.nav = m.id;
    return m;
  }
  function arcNext(w, m) { return arcGoals(w, m).find((g) => !m.doneG.includes(g.id)) || null; }
  function arcTick(w) {
    const p = w.player; if (!p || !p.alive) return;
    const m = EX(w).missions.find((x) => x.type === "arc" && !x.done); if (!m) return;
    for (const g of arcGoals(w, m)) if (!m.doneG.includes(g.id) && g.done(w, m)) {
      m.doneG.push(g.id); p.fame += 1; { const T = w.towns[p.town], v = clamp(8, 0, Math.floor(T.treasury || 0)); T.treasury -= v; handTo(w, v, { board: p.town, what: "정착 지원금" }); }
      const next = arcNext(w, m), who = m.mentor !== null && w.npcs[m.mentor] ? w.npcs[m.mentor].name : "촌장";
      if (next) G.log(w, `마을 정착: ‘${g.text(w, m).replace(/ \(.*\)$/, "")}’ 완료 (명성 +1)`, "quiet"), Story.onMission && Story.onMission(m);
      else {
        m.done = true; p.fame += 3;
        if (m.mentor !== null && w.npcs[m.mentor]) adjust(w.npcs[m.mentor], p.id, 10);
        for (const n of w.residents(p.town, true)) if (n.controller !== "player" && A.isAdult(n)) adjust(n, p.id, 3);
        w.record("quest", `${jo(p.name, "이/가")} ${w.towns[p.town].name}에 자리를 잡았다`, { actor: p.id, town: p.town, imp: 4, sent: 4, wr: 0.3 });
        G.log(w, `마을에 자리를 잡았다! (명성 +3)`, "good", "life");
        askDreamLater(w, m.mentor);
      }
    }
  }
  // ---- 다른 마을의 재고는 가 보거나(그 마을에 있을 때 본 것), 짐꾼·마부에게 들어야 안다
  function seeStock(w) {
    const p = w.player; if (!p || !p.alive || p.outside || p.trip || !w.towns[p.town]) return;
    const e = EX(w); e.stockSeen = e.stockSeen || {};
    const t = w.towns[p.town], old = e.stockSeen[t.id];
    if (!old || old.day !== w.day || w.rng.next() < 0.05) e.stockSeen[t.id] = { day: w.day, stock: { ...(t.stock || {}) }, ask: { ...(t.ask || {}) }, short: Object.keys(t.short || {}).filter((id) => t.short[id] >= 2), how: "seen" };
  }
  /** 짐꾼·마부가 들려주는 다른 마을 사정 */
  function hearTrade(w, s) {
    const n = w.npcs[s.nid], e = EX(w); e.stockSeen = e.stockSeen || {};
    tick5(s);
    s.say("me", "다른 마을 사정은 좀 어때요?");
    const got = Object.entries(n.heard || {}).filter(([tid]) => tid !== w.player.town && w.towns[tid]).sort((a, b) => b[1].day - a[1].day);
    if (!got.length) { s.say("npc", "아직 멀리 다녀온 적이 없어서요. 다녀오면 알려 줄게요."); toMenu(w, s); return; }
    const lines = [];
    for (const [tid, h] of got.slice(0, 2)) {
      const mine = e.stockSeen[tid];
      if (!mine || mine.day < h.day) e.stockSeen[tid] = { day: h.day, stock: { ...h.stock }, ask: { ...(h.ask || {}) }, short: [], how: n.name };
      const items = Object.entries(h.stock).filter(([id]) => G.ITEMS[id]).sort((a, b) => b[1] - a[1]);
      const lots = items.slice(0, 2).map(([id]) => G.ITEMS[id].name), want = ["bread", "hoe", "salve", "wheat", "meat", "axe"].filter((id) => G.ITEMS[id] && !h.stock[id]).slice(0, 2).map((id) => G.ITEMS[id].name);
      const ago = w.day - h.day === 0 ? "오늘" : `${w.day - h.day}일 전`;
      lines.push(`${ago} 들른 ${w.towns[tid].name}엔 ${lots.length ? lots.join("·") + jo(lots[lots.length - 1], "이/가").slice(lots[lots.length - 1].length) + " 넉넉하고" : "물건이 별로 없고"}${want.length ? `, ${want.join("·")}${jo(want[want.length - 1], "은/는").slice(want[want.length - 1].length)} 없더라고요` : ""}.`);
    }
    s.say("npc", lines.join(" "));
    toMenu(w, s);
  }
  /** 마차 타기: 갈 마을 고르기 */
  function coachMenu(w, s) {
    const n = w.npcs[s.nid], p = w.player;
    s.say("me", "마차 좀 탈 수 있을까요?");
    const towns = Object.values(w.towns).filter((t) => t.id !== n.town && !t.fallen && G.rideFare(w, n.town, t.id) !== null).sort((a, b) => G.rideFare(w, n.town, a.id) - G.rideFare(w, n.town, b.id)).slice(0, 6);
    s.say("npc", "어디까지 가요? 멀리 갈수록 요금이 더 들어요.");
    s.options = [...towns.map((t) => { const fare = G.rideFare(w, n.town, t.id), r = A.routeOf(w, n.town, t.id); return O(`${t.name} (금화 ${fare})`, `${Math.round(A.routeMins(w, r) / 6) / 10}시간 · ${r.path.length - 2 > 0 ? r.path.slice(1, -1).map((x) => w.towns[x].name).join("·") + " 경유" : "직행"}`, () => {
      if (p.gold < fare) { s.say("npc", "요금이 부족하네요. 다음에 타요."); toMenu(w, s); return; }
      if (!G.boardCoach(w, n, t.id)) { s.say("npc", "지금은 떠날 수가 없네요."); toMenu(w, s); return; }
      s.say("me", `${t.name}까지 부탁해요.`); s.say("npc", "꽉 잡아요, 출발합니다!"); s.over = true;
    }); }), O("다음에 탈게요", "", () => toMenu(w, s))];
  }
  // ---- 약속 (플레이어와 주민)
  const APPT_WORD = { fish: "낚시", play: "소풍", meal: "저녁 식사", star: "별 보기", shop: "시장 구경", stroll: "광장 산책" };
  const pendingAppt = (w, n) => (w.appts || []).some((a) => a.state === "planned" && ((a.a === n.id && a.b === w.player.id) || (a.b === n.id && a.a === w.player.id)));
  function apptMission(w, n, ap) { return addMission(w, { type: "appt", to: n.id, appt: ap.id, reward: 0, fame: 0 }); }
  const ACTS = ["fish", "play", "meal", "star", "shop", "stroll"];
  /** 무엇을 하자고 할지는 내가 고른다. 그 사람이 좋아할 만한 일이면 더 잘 받아 준다 */
  const likes = (n, act) => ({ fish: talky(n) < 0.45 || valueOf(n) === "wild", play: n.traits.kindness > 0.55, meal: true, star: valueOf(n) === "lore" || talky(n) < 0.4, shop: valueOf(n) === "wealth" || n.traits.greed > 0.55, stroll: talky(n) > 0.55 })[act];
  function askAppt(w, s) {
    s.options = [...ACTS.map((act) => O(APPT_WORD[act], A.apptText({ act }), () => askedAppt(w, s, act))), O("다음에 얘기해요", "", () => toMenu(w, s))];
  }
  function askedAppt(w, s, act) {
    const n = w.npcs[s.nid], p = w.player; tick5(s);
    s.say("me", `언제 같이 ${jo(APPT_WORD[act], "을/를")} 해요.`.replace("보기를 해요", "보러 가요").replace(/낚시를 해요|소풍을 해요|저녁 식사를 해요|장 구경을 해요/, (x) => ({ 낚: "낚시 가요", 소: "소풍 가요", 저: "저녁 먹어요", 장: "장 구경 가요" })[x[0]]));
    if (opinion(n, p.id) < 10 || w.rng.next() > (likes(n, act) ? 0.6 : 0.35) + opinion(n, p.id) / 100) { s.say("npc", pick(w, ["음… 요즘은 좀 바빠서요.", "다음에요, 다음에."])); toMenu(w, s); return; }
    const ap = A.makeAppt(w, n, p, { act });
    if (!ap) { s.say("npc", "요즘 약속이 많아서요. 다음에 해요."); toMenu(w, s); return; }
    apptMission(w, n, ap);
    s.say("npc", `${likes(n, act) ? "그거 좋죠!" : "좋아요."} ${A.apptWhen(w, ap)}에 ${A.apptText(ap)}, 잊지 마요.`);
    toMenu(w, s);
  }
  /** 플레이어와의 약속: 그 시간(2시간 안)에 그 사람 곁에 가면 지킨 것, 시간이 지나면 바람맞힌 것 */
  /** 첫날 저녁 선배의 밥상: 알아 두면 좋은 마을 사람 셋을 소개한다 (먹을 것·아플 때·법, 그리고 도움이 필요한 사람). 소개받은 사람과는 조금 가까워진다 */
  function folkLines(w, mentor) {
    const p = w.player, town = w.residents(p.town, true).filter((x) => x.controller !== "player" && A.isAdult(x) && x !== mentor);
    const pickJob = (f) => town.find(f);
    const lines = [], who = [];
    const food = pickJob((x) => ["baker", "cook"].includes(x.job)); if (food) { lines.push(`${(JOBS[food.job] || {}).name} ${jo(food.name, "은/는")} ${food.job === "baker" ? "새벽에 빵을 구워요. 아침 일찍 가야 있어요" : "주점 밥을 맡고 있어요. 배고프면 그리로 가요"}.`); who.push(food); }
    const heal = pickJob((x) => (JOBS[x.job] || {}).healer); if (heal) { lines.push(`아프면 ${(JOBS[heal.job] || {}).name} ${jo(heal.name, "을/를")} 찾아가요. 금화 몇 닢이면 고쳐 줘요.`); who.push(heal); }
    const guard = pickJob((x) => (JOBS[x.job] || {}).guard); if (guard) { lines.push(`경비병 ${jo(guard.name, "은/는")} 깐깐해요. 남의 물건엔 손대지 마요.`); who.push(guard); }
    const needy = town.filter((x) => !who.includes(x) && (x.gold < 8 || x.ill || x.grief)).sort((a, b) => a.gold - b.gold)[0];
    if (needy) { lines.push(`${jo(needy.name, "이/가")} 요즘 ${needy.ill ? "앓아누웠어요" : needy.grief ? "식구를 잃고 힘들어해요" : "형편이 어려워요"}. 한번 들여다봐 줘요.`); who.push(needy); }
    for (const x of who) { adjust(x, p.id, 5); adjust(p, x.id, 3); }
    return lines.slice(0, 3);
  }
  function checkAppts(w) {
    const p = w.player; if (!p || !p.alive || !w.ppos) return;
    const h = G.hour(w), e = EX(w);
    for (const m of e.missions) {   /* 날씨나 잔치로 미룬 약속: 미션도 새 날을 따라간다 */
      const old = !m.done && m.type === "appt" ? (w.appts || []).find((a) => a.id === m.appt && a.state === "moved") : null, nx = old && w.appts.find((a) => a.id === old.to);
      if (nx) { m.appt = nx.id; G.log(w, `${A.apptText(nx)} 약속은 ${A.apptWhen(w, nx).replace(/ \d+시$/, "")}로 미뤘다 · ${w.npcs[m.to].name}`, "info", "mail:green"); }
    }
    for (const ap of (w.appts || []).filter((a) => a.state === "kept" && !a.over && (a.a === p.id || a.b === p.id))) { const n = w.npcs[ap.a === p.id ? ap.b : ap.a]; if (!metAp(w, n)) meetEnd(w, n, ap); }   /* 인사 없이 헤어졌어도 함께한 일은 남는다 */
    for (const ap of (w.appts || []).filter((a) => a.state === "planned" && (a.a === p.id || a.b === p.id))) {
      const n = w.npcs[ap.a === p.id ? ap.b : ap.a], m = e.missions.find((x) => !x.done && x.type === "appt" && x.appt === ap.id);
      const late = w.day > ap.day || (w.day === ap.day && h >= ap.hour + 2);
      if (m && w.day === ap.day && !ap.rung && h >= ap.hour - 0.5 && !late) { const left = Math.round((ap.hour - h) * 12) * 5; ap.rung = true; G.log(w, `${left > 0 ? "곧 " : ""}${ap.hour}시, ${A.apptText(ap)} 약속 · ${n.name}`, "good", `remind:${m.id}`); }   /* 약속 30분 전 알림 (설정에서 끌 수 있다) */
      const there = w.day === ap.day && h >= ap.hour && n.life && n.life.appt === ap.id; if (there) ap.came = true;
      const k = G.walkers.get(n.id), near = k && there && G.arrived(w, n) && Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) < 5;   /* 가는 길에 스친 것은 만난 것이 아니다: 자리에 닿아서 만난다 */
      if (near) {
        ap.state = "kept"; ap.late = h >= ap.hour + 0.6; adjust(n, p.id, ap.late ? 2 : 5);
        if (m) { m.done = true; guideBack(w, m); }
        if (m && m.welcome) { ap.welcome = true; G.say(n.id, voice(n, "여기예요! 와 줘서 고마워요."), 4); if (Story.onOpenTalk) Story.onOpenTalk(n.id, "talk"); }   /* 첫날 저녁은 부른 사람이 산다 */
        else G.say(n.id, meetHello(w, n, ap), 4);
      } else if (late || !n.alive) {
        ap.state = "broken";
        if (n.alive && !ap.came && (!ap.slept || n.ill || n.jail > 0 || n.at_war)) { if (m) { m.done = true; m.off = true; guideBack(w, m); } G.log(w, `${n.name}: “미안해요. 그날은 도저히 못 나갔어요. 다음에 꼭 봐요.”`, "info", "mail:blue"); continue; }   /* 앓아눕거나 잡혀가서 못 나온 것은 그 사람이 어긴 약속이다 */
        if (n.alive) { adjust(n, p.id, -10); later(w, "stood", n.id, { act: ap.act }, [1, 3]); w.record("stood_up", `${jo(n.name, "이/가")} ${jo(p.name, "과/와")}의 약속(${A.apptText(ap)})에 나갔지만 ${jo(p.name, "은/는")} 끝내 오지 않았다`, { actor: p.id, target: n.id, town: n.town, imp: 2, sent: -3, wr: 0.1 }); }
        if (m) { m.done = true; m.failed = true; guideBack(w, m); G.log(w, `${jo(n.name, "과/와")}의 약속을 지키지 못했다…`, "bad", "mail:red"); }
      }
    }
  }

  // ================================================================ 만난 자리 (docs/DIVERSITY.md 8장)
  /* 만나면 끝이 아니라 그 자리에서 함께한다: 말을 걸면 이야깃거리가 나오고(하는 일 · 철 · 그 사람 · 지난번 이야기에 따라 다르다), 물가에선 나란히 낚고,
   * 주점에선 밥을 시키고, 들에선 싸 온 것을 나눠 먹고, 장에선 눈여겨본 것을 사 준다. ext.meets[상대] = { n 번수, day, act, t 이야깃거리, big } 가 남아 다음에 다시 꺼낸다 */
  const metAp = (w, n) => (w.appts || []).find((a) => a.state === "kept" && !a.over && a.day === w.day && (a.a === n.id ? a.b : a.b === n.id ? a.a : null) === w.player.id && G.hour(w) < a.hour + 3) || null;
  const meetsOf = (w, n) => (EX(w).meets || {})[n.id] || null;
  function meetHello(w, n, ap) {
    const M = meetsOf(w, n), fishy = ap.act === "fish" && !G.has(w, "rod");
    if (fishy) return pick(w, ["왔네요! 낚싯대를 하나 더 챙겨 왔어요.", "낚싯대 없죠? 제 걸 빌려줄게요."]);
    if (ap.late) return pick(w, ["늦었네요. 안 오는 줄 알았어요.", "한참 기다렸어요. 무슨 일 있었어요?"]);
    if (M && M.act === ap.act && w.rng.next() < 0.6) return ({ fish: M.big ? "오늘은 제가 더 큰 걸 낚을 거예요." : "오늘은 물이 좋네요.", play: "지난번 그 자리예요.", meal: "또 같은 자리로 잡아 뒀어요.", star: "오늘이 더 맑네요.", shop: "저번에 못 본 데부터 가요.", stroll: "오늘은 반대로 돌아 볼까요?" })[ap.act];
    return ap.date ? pick(w, ["…왔네요. 조금 떨려요.", "기다리는 시간이 길게 느껴졌어요."]) : pick(w, ["왔네요! 기다렸어요.", "딱 맞춰 왔네요!"]);
  }
  /** 만난 자리에서 다시 말을 걸면 */
  const meetAgain = (w, n, ap) => pick(w, ap.act === "fish" ? (ap.cm ? ["한 마리 더 잡아 볼까요?", "오늘은 물때가 좋네요."] : ["아직 입질이 없네요.", "물이 맑아서 다 보이네요."])
    : ap.act === "meal" ? ((ap.said || []).includes("eat") ? ["아, 배부르네요.", "오늘 저녁 괜찮았죠?"] : ["이제 먹을까요?", "슬슬 배고프네요."]) : ap.act === "star" ? ["저기 또 하나 떴어요.", "조용하니 좋네요."] : ap.act === "shop" ? ["더 볼 거 있어요?", "저쪽도 가 볼까요?"] : ["바람이 좋네요.", "조금 더 걸을까요?"]);
  const SEASON_WALK = { 봄: ["꽃 이름을 서로 맞혀 본다", "그건 냉이꽃이에요. 하나 배웠죠?"], 여름: ["그늘에 누워 구름을 본다", "저 구름은 꼭 양 같아요."], 가을: ["낙엽을 밟으며 걷는다", "이 소리 때문에 가을이 좋아요."], 겨울: ["언 손을 녹이며 걷는다", "춥긴 해도 하늘은 맑네요."] };
  /* [이름, 고를 말, 귀히 여기는 것, 얼마나 반길지(0~1), 반길 때, 덤덤할 때, 나올 때] */
  const TOPICS = [
    ["last", (w, n, M) => (M.big ? `지난번 ${M.big}cm짜리 이야기를 꺼낸다` : `지난번 ${APPT_WORD[M.act]} 이야기를 꺼낸다`), "harmony", () => 0.8, "기억하고 있었네요. 저도 가끔 생각나요.", "그랬었죠.", (w, n, ap, M) => !!M],
    ["child", () => "어릴 때 이야기를 들려준다", "harmony", (n) => n.traits.kindness, "어릴 때도 그랬어요? 눈에 선하네요.", "어릴 땐 다 그렇죠."],
    ["work", (w, n) => `${(JOBS[n.job] || { name: "하는" }).name} 일에 대해 묻는다`, "craft", (n) => n.traits.ambition ?? 0.5, "그걸 물어봐 준 사람은 처음이에요.", "그냥 하는 거죠, 뭐."],
    ["brave", () => "위험했던 경험을 들려준다", "honor", (n) => n.traits.bravery, "그래서요? 그다음은요?", "…그러다 다쳐요."],
    ["money", () => "돈 버는 이야기를 한다", "wealth", (n) => n.traits.greed, "그 이야기라면 밤도 새우죠.", "돈 이야기는 머리 아파요."],
    ["tale", () => "옛이야기를 들려준다", "lore", (n) => (valueOf(n) === "lore" ? 0.9 : 0.45), "그 뒷이야기를 저도 들은 적 있어요.", "그런 이야기도 있군요."],
    ["quiet", () => "말없이 곁에 앉는다", "wild", (n) => 1 - talky(n), "…이렇게 있는 것도 좋네요.", "왜 말이 없어요? 무슨 일 있어요?"],
    ["kin", () => "식구들 안부를 묻는다", "harmony", (n) => n.traits.kindness, "다들 잘 있어요. 물어봐 줘서 고마워요.", "뭐, 늘 그렇죠.", (w, n) => A.family(n).size > 0],
    ["walk", (w) => SEASON_WALK[w.season][0], "wild", () => 0.6, (w) => SEASON_WALK[w.season][1], "발이 좀 아프네요.", (w, n, ap) => ["play", "stroll"].includes(ap.act)],
    ["shade", () => "물고기 그림자를 함께 센다", "wild", () => 0.6, "저기 큰 놈! 봤어요?", "눈이 침침해서 잘 안 보여요.", (w, n, ap) => ap.act === "fish"],
    ["dish", () => "음식 맛을 두고 이야기한다", "craft", () => 0.55, "그렇죠? 간이 딱 맞네요.", "배만 부르면 됐죠.", (w, n, ap) => ap.act === "meal" && (ap.said || []).includes("eat")],
    ["name", () => "별자리에 이름을 지어 준다", "lore", () => 0.7, (w, n) => `그럼 저 별은 ${jo(w.player.name, "이라고/라고")} 할래요.`, "별은 다 똑같아 보여요.", (w, n, ap) => ap.act === "star"],
    ["wish", () => "별에 빈 소원을 묻는다", "harmony", (n) => n.traits.kindness, "말하면 안 이루어진대요. …비밀이에요.", "전 그런 거 안 믿어요.", (w, n, ap) => ap.act === "star"],
    ["price", () => "물건값을 함께 따져 본다", "wealth", (n) => n.traits.greed, "저 집은 저녁에 가면 깎아 줘요.", "비싸면 안 사면 되죠.", (w, n, ap) => ap.act === "shop"],
    ["folk", () => "지나가는 사람들 이야기를 한다", "harmony", (n) => talky(n), "저 사람 말이에요, 실은요…", "남 이야기는 별로예요.", (w, n, ap) => ["stroll", "shop", "meal"].includes(ap.act)],
  ];
  /** 만난 자리에서 말을 걸었을 때 */
  function meetTalk(w, s, n, ap) {
    const p = w.player, e = EX(w), M = meetsOf(w, n), said = (ap.said = ap.said || []), opts = [], back = () => meetTalk(w, s, n, ap), warm = (d) => { adjust(n, p.id, d); adjust(p, n.id, d / 2); };
    const T = w.towns[ap.town], once = (k, f) => () => { said.push(k); f(); back(); };
    if (!said.length) { if (ap.welcome && !ap.told) { ap.told = true; s.say("npc", A.tavernOffer(w, ap.town, p) ? "잘 왔어요. 오늘 저녁은 제가 살게요." : "잘 왔어요. 저녁을 사려고 했는데, 주점에 요리하는 사람이 없네요. 대신 빵을 싸 왔어요."); const L = folkLines(w, n); if (L.length) { s.say("npc", "먹기 전에, 알아 두면 좋은 사람들을 알려 줄게요."); for (const x of L) s.say("npc", x); } } else s.say("npc", ap.welcome ? "앉아요. 식기 전에 먹어요." : meetHello(w, n, ap)); }
    else if (!s.lines.length) s.say("npc", meetAgain(w, n, ap));   /* 이야기하다 멈춘 뒤 다시 말을 걸었다: 빈 대화창이 뜨지 않게 */
    if (ap.act === "fish" && ap.cm && !said.includes("size")) opts.push(O("누가 더 큰 걸 낚았는지 재 본다", `나 ${ap.cm}cm`, once("size", () => {
      const hers = 14 + (G.hashN(w.seed, ap.id, n.id) % 48), win = ap.cm > hers; s.mins += 5; warm(win ? 4 : 5); ap.big = Math.max(ap.cm, hers);
      s.say("me", "어디, 나란히 놓아 봐요."); s.say("npc", win ? (n.traits.bravery > 0.6 ? `${hers}cm… 다음엔 안 져요.` : `저는 ${hers}cm예요. 와, 졌네요!`) : `${hers}cm! 제가 이겼네요!`);
    })));
    if (ap.act === "meal" && !said.includes("eat")) {
      const tm = A.tavernOffer(w, ap.town, p), eat = (treat) => () => {   /* 마주 앉아 먹는다 */
        said.push("eat"); if (ap.welcome) payTo(n, p, tm.price); else if (treat) payTo(p, n, tm.price); A.tavernServe(w, tm.cook, n, tm.price); A.dayOf(n, w).ate.D = true;
        const pl = G.MAP.places.find((q) => q.kind === "tavern" && q.town === ap.town), r = G.doBuilding(w, pl, "meal", s.live ? { mate: n } : undefined), line = treat ? pick(w, ["다음엔 제가 살게요!", "잘 먹을게요. 고마워요."]) : pick(w, ["역시 같이 먹으니 맛있네요.", "이 집은 이게 제일이에요."]);
        if (r.stay) { r.stay.after = (f) => { warm((treat ? 6 : 2) * f); if (f >= 0.5) G.say(n.id, line, 4); }; s.stay = r.stay; s.over = true; return; }
        if (r.text) s.say("sys", r.text); warm(treat ? 6 : 2); s.say("npc", line); back();
      };
      if (tm && ap.welcome) opts.push(O("잘 먹겠습니다", "", eat(false), "heart"));
      else if (tm) { if (p.gold >= tm.price * 2) opts.push(O("오늘은 내가 살게요", `금화 ${tm.price * 2}`, eat(true), "heart")); if (p.gold >= tm.price) opts.push(O("같이 저녁을 먹는다", `금화 ${tm.price}`, eat(false))); }
    }
    if (ap.welcome && !said.includes("eat") && !A.tavernOffer(w, ap.town, p)) opts.push(O("잘 먹겠습니다", "", once("eat", () => { s.mins += 20; p.hunger = Math.max(0, (p.hunger || 0) - 2); p.energy = Math.min(100, p.energy + 10); warm(4); s.say("npc", "많이 먹어요. 내일부터 바쁠 거예요."); }), "heart"));
    else if ((["play", "star"].includes(ap.act) || (ap.act === "meal" && !said.includes("eat") && !A.tavernOffer(w, ap.town, p))) && !said.includes("share")) {
      const f = Object.keys(e.inv).filter((id) => G.ITEMS[id] && G.ITEMS[id].food && !G.ITEMS[id].raw && e.inv[id] >= 1).sort((a, b) => (G.ITEMS[b].price || 0) - (G.ITEMS[a].price || 0))[0];
      if (f) opts.push(O(`${jo(G.ITEMS[f].name, "을/를")} 나눠 먹는다`, "가방에서 꺼낸다", once("share", () => { G.take(w, f, 1); s.mins += 15; p.hunger = Math.max(0, (p.hunger || 0) - 1); p.energy = Math.min(100, p.energy + 8); warm(4); s.say("me", "이거 나눠 먹어요."); s.say("npc", pick(w, ["직접 싸 왔어요? 맛있어요.", ap.act === "meal" ? "요리사가 없어도 끄떡없네요." : "밖에서 먹으니 더 맛있네요."])); }), "heart"));
    }
    if (ap.act === "shop" && !said.includes("buy") && T) {
      const pool = Object.keys(T.stock || {}).filter((id) => T.stock[id] > 0 && G.ITEMS[id] && (G.ITEMS[id].food || ["flower", "mead", "gem", "gem_ring"].includes(id)) && ["love", "like"].includes(pref(w, n, id))), id = pool.length ? pool[G.hashN(w.seed, ap.id) % pool.length] : null, pr = id ? A.stockPrice(w, T, id) : 0;
      if (id && p.gold >= pr) opts.push(O(`눈여겨보던 ${jo(G.ITEMS[id].name, "을/를")} 사 준다`, `금화 ${pr}`, once("buy", () => {
        const g0 = p.gold, had = e.inv[id] || 0; G.doBuilding(w, { kind: "market", town: ap.town }, "buy:" + id); if ((e.inv[id] || 0) <= had) { s.say("sys", "그새 팔리고 없다."); return; }
        G.take(w, id, 1); A.invAdd(n, id); warm((pref(w, n, id) === "love" ? 7 : 4) + Math.min(6, (g0 - p.gold) * 0.4)); s.say("me", "아까부터 보고 있었죠? 받아요."); s.say("npc", n.traits.greed > 0.7 ? "정말요? 사양 안 할게요!" : "…보고 있었어요? 소중히 할게요.");
      }), "heart"));
    }
    const talked = said.filter((k) => TOPICS.some((t) => t[0] === k)).length;
    if (talked < 3) {
      const pool = TOPICS.filter((t) => !said.includes(t[0]) && (!t[6] || t[6](w, n, ap, M))), key = (t) => (t[0] === "last" && !talked ? -1 : (t[6] ? 0.55 : 1) + (M && (M.said || []).includes(t[0]) ? 1 : 0)) * (G.hashN(w.seed, ap.id, talked, t[0]) % 1000);
      for (const t of pool.sort((a, b) => key(a) - key(b)).slice(0, 3)) opts.push(O(t[1](w, n, M), "", once(t[0], () => {
        const fit = valueOf(n) === t[2], v = t[3](n) + (fit ? 0.25 : 0), ln = v >= 0.55 ? t[4] : t[5]; if (fit) (e.knowVal = e.knowVal || {})[n.id] = t[2];   /* 031 그 사람이 귀히 여기는 것에 맞춘 화제 */
        s.mins += 20; warm((v < 0.3 ? 0 : 0.5 + v * 3) * (ap.date ? 1.4 : 1)); s.say("sys", t[1](w, n, M).replace(/다$/, "다.")); s.say("npc", typeof ln === "function" ? ln(w, n) : ln);
      })));
    }
    opts.push(O(ap.act === "fish" && !ap.cm ? "낚시나 할까요" : "잠깐 이대로 있을까요", "대화를 멈춘다", () => { const fish = ap.act === "fish" && !ap.cm; s.say("me", fish ? "낚시나 할까요?" : "잠깐 이대로 있을까요?"); s.say("npc", fish ? "좋아요. 저기 그림자 보이죠?" : pick(w, ["좋아요. 조금만 더 있다 가요.", "그래요. 급할 거 없죠."])); s.over = true; }));
    if (said.length) opts.push(O("오늘 즐거웠어요", "헤어진다", () => { meetEnd(w, n, ap); s.say("me", "오늘 즐거웠어요."); s.say("npc", ap.date ? pick(w, ["저도요. …또 만나요.", "벌써 헤어질 시간이네요."]) : pick(w, ["저도요. 또 봐요!", "다음엔 제가 부를게요."])); s.over = true; }));
    s.options = opts;
  }
  /** 헤어지며: 함께한 일이 두 사람의 기억에 남고 며칠 뒤 다음 이야기로 이어진다 */
  function meetEnd(w, n, ap) {
    const p = w.player, e = EX(w), M = (e.meets = e.meets || {}); if (ap.over) return; ap.over = true;
    M[n.id] = { n: ((M[n.id] || {}).n || 0) + 1, day: w.day, act: ap.act, said: ap.said || [], ...(ap.big || ap.cm ? { big: ap.big || ap.cm } : {}) };
    w.record(ap.date ? "date" : "chat", `${jo(p.name, "과/와")} ${jo(n.name, "이/가")} ${ap.date ? "둘이서" : "약속대로"} ${A.apptDid(ap)}`, { actor: p.id, target: n.id, town: ap.town, imp: ap.date ? 3 : 2, sent: ap.date ? 2 : 3, wr: ap.date ? 0.4 : 0 });
    if (ap.date) playerCheat(w, n);
    later(w, "kept", n.id, { act: ap.act }, [3, 8]);
  }
  /** 낚시 약속에 나온 사람이 대를 하나 더 챙겨 왔다 (Play.rodIn) */
  const fishMate = (w) => { const ap = (w.appts || []).find((a) => a.state === "kept" && a.act === "fish" && !a.over && a.day === w.day && (a.a === w.player.id || a.b === w.player.id)); if (!ap) return null; const n = w.npcs[ap.a === w.player.id ? ap.b : ap.a], k = G.walkers.get(n.id); return metAp(w, n) && k && w.ppos && Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) < 10 ? { ap, n } : null; };
  /** 한 마리 낚았다 (play.js) */
  function onCatch(w, f) {
    const m = fishMate(w); if (!m) return; const { ap, n } = m, first = !ap.cm; ap.caught = (ap.caught || 0) + 1;
    if (ap.caught <= 4) adjust(n, w.player.id, 2);
    if (first || f.cm > ap.cm) { ap.cm = f.cm; G.say(n.id, f.cm > 50 ? "우와, 엄청 크네요!" : first ? pick(w, ["한 마리 잡았네요!", "손맛이 어때요?"]) : "아까 것보다 크네요!", 3); }
  }

  /** 잔칫날 겨루기 한 종목이 끝났다 (play.js finishFair) */
  function onFair(w, r) {
    const p = w.player, e = EX(w), T = w.towns[r.town], g = A.GAMES[r.kind], C = (T.champ || {})[r.kind] || { n: 1 }, i = r.rank, other = w.npcs[(r.list[i ? i - 1 : 1] || [])[0]], top = w.npcs[r.list[0][0]];
    G.log(w, `${g} ${i < 3 ? `${i + 1}등` : "순위권 밖"}`, i < 3 ? "good" : "info");
    w.record("contest", `${jo(top.name, "이/가")} ${T.name} 잔치 ${g}에서 ${C.n > 1 ? `${C.n}회 연속 ` : ""}우승했다`, { actor: top.id, town: T.id, imp: i ? 2 : 3, sent: 2, wr: 0.5 });
    if (!other || !other.alive) return;
    adjust(other, p.id, i ? 2 : other.traits.bravery > 0.65 ? -1 : 4); later(w, "rival", other.id, { kind: r.kind, won: !i }, [1, 4]);
    const their = r.list.find((q) => q[0] === other.id)[1];
    G.say(other.id, r.kind === "fish" ? (i ? `저는 ${A.fishCm(their)}cm예요.` : `${r.cm}cm라니… 졌어요!`) : r.kind === "cook" && !i ? `${jo(G.ITEMS[r.dish].name, "이/가")} 이렇게 맛있을 줄이야!` : i ? pick(w, ["좋은 승부였어요!", "오늘은 제가 조금 나았네요."]) : other.traits.bravery > 0.6 ? "…다음 잔치 땐 안 져요." : "졌어요! 정말 잘하네요.", 4);
    const B = e.fairBet; if (B && w.day - B.day > 120) e.fairBet = null;
    else if (B && B.kind === r.kind && r.list.some((q) => q[0] === B.who)) { const x = w.npcs[B.who], win = r.list.findIndex((q) => q[0] === B.who) > i; e.fairBet = null; if (win) { const k = clamp(B.amt, 0, Math.floor(x.gold)); x.gold -= k; if (k > 0) handTo(w, k, { from: x.id, why: "bet", now: true }); } else today(w, "betlost", x.id, { amt: B.amt }); }
  }
  /** 잔치에 나온 사람의 말: 오늘 나서는 사람, 지난번 으뜸, 구경꾼 */
  function feastWord(w, n) {
    const F = G.fairs(w).find((q) => q.town === n.town && q.rivals.some((r) => r[0] === n.id)), C = Object.entries((w.towns[n.town] || {}).champ || {}).find(([, c]) => c.id === n.id);
    if (F && !G.fairOpen(w, F) && w.clock > 420) return (((w.towns[n.town].champ || {})[F.kind] || {}).id === n.id) ? `${A.GAMES[F.kind]} 우승자가 바로 저예요!` : `${A.GAMES[F.kind]}, 다음엔 꼭 이길 거예요.`;
    if (F) return C && C[0] === F.kind ? `${A.GAMES[F.kind]} 우승은 안 내줘요. 한판 겨뤄 볼래요?` : `오늘 ${A.GAMES[F.kind]}에 나왔어요. 같이 겨뤄 볼래요?`;
    return pick(w, ["잔치잖아요! 오늘은 일 생각 안 해요.", "음식이 끝도 없이 나오네요. 하나 드셔 봐요.", ...(C ? [`지난번 ${A.GAMES[C[0]]} 우승자가 저예요.`] : []), ...G.fairs(w).filter((q) => q.town === n.town).slice(0, 1).map((q) => `${A.GAMES[q.kind]} 봤어요? 나도 한번 나가 볼까 봐요.`)]);
  }

  // ================================================================ 에피소드
  const C = (id, label, hint) => ({ id, label, hint });
  function addEp(w, ep) {
    if (w.episodes.some((x) => x.kind === ep.kind && x.who === ep.who && x.day === w.day)) return;
    if (w.episodes.length >= 8) return;
    w.episodes.push({ id: ++w.epSeq, day: w.day, t: G.clockText(w), expires: w.day + 3, ev: null, who: null, data: {}, ...ep });
    if (Story.onEpisode) Story.onEpisode();
  }
  function maybeEpisode(w, p, ev, src) {
    const who = ev.actor !== null ? w.npcs[ev.actor] : null;
    const ok = (x) => x && x.alive;
    if (ev.target === p.id && ev.actor !== p.id) {
      if (ev.kind === "theft" && ok(who) && !(ev.data && ev.data.face)) {
        const amt = +((ev.text.match(/(\d+)닢/) || [])[1] || 0);
        addEp(w, { kind: "robbed", who: who.id, ev: ev.id, data: { amt }, title: "도둑맞았다", text: `${jo(who.name, "이/가")} 내 금화 ${amt}닢을 훔쳤다.`, def: "let",
          choices: [C("report", "경비대에 신고한다", "범인이 감옥에 가고 돈을 일부 돌려받는다"), C("vow", "복수를 다짐한다", "직접 찾아가 갚아 준다"), C("forgive", "용서한다", "관계가 조금 나아진다"), C("let", "그냥 넘어간다", "")] });
      } else if (ev.kind === "theft_unknown") {
        addEp(w, { kind: "robbed_unknown", ev: ev.id, title: "돈이 사라졌다", text: `${ev.text}. 범인을 찾아볼까?`, def: "let", choices: [C("investigate", "수소문한다", "마을 사람들에게 묻고 다닌다"), C("let", "잊어버린다", "")] });
      } else if (ev.kind === "help" && ok(who) && !(ev.data && ev.data.face)) {
        addEp(w, { kind: "helped", who: who.id, ev: ev.id, title: "도움을 받았다", text: ev.text, def: "thank", choices: [C("thank", "고마움을 전한다", ""), C("promise", "꼭 갚겠다고 약속한다", ""), C("refuse", "자존심 때문에 돌려준다", "")] });
      } else if (["quarrel", "insult", "gossip"].includes(ev.kind) && ok(who)) {
        addEp(w, { kind: "slight", who: who.id, ev: ev.id, title: ev.kind === "gossip" ? "나에 대한 험담" : "기분 나쁜 일", text: ev.text, def: "ignore", choices: [C("vow", "두고 보자고 다짐한다", ""), C("ignore", "신경 쓰지 않는다", ""), C("forgive", "털어 버린다", "")] });
      } else if (["revenge", "counter", "duel", "fight"].includes(ev.kind) && ok(who)) {
        addEp(w, { kind: "attacked", who: who.id, ev: ev.id, title: "습격당했다", text: ev.text, def: "let", choices: [C("vow", "복수를 다짐한다", ""), C("report", "경비대에 신고한다", "상대가 감옥에 간다"), C("forgive", "용서한다", "복수의 악순환을 끊는다"), C("let", "그냥 넘어간다", "")] });
      }
    }
    if (["death", "murder", "fallen"].includes(ev.kind) && ev.target !== p.id) {
      const dead = w.npcs[ev.target];
      if (dead && (family(p).has(dead.id) || opinion(p, dead.id) >= 50)) {
        const killer = ev.actor !== null && ev.actor !== p.id ? w.npcs[ev.actor] : null;
        addEp(w, { kind: "mourning", who: dead.id, ev: ev.id, data: { killer: killer ? killer.id : null }, title: "부고", text: ev.text, def: "grieve",
          choices: [C("funeral", "장례를 치른다 (금화 5)", "가족과 친구들이 고마워한다"), ...(killer && killer.alive ? [C("vow", `${killer.name}에게 복수를 다짐한다`, "")] : []), C("grieve", "조용히 애도한다", "")] });
      }
    }
    if (ev.kind === "enlist" && who && who.id !== p.id && (family(p).has(who.id) || opinion(p, who.id) >= 50) && src !== "paper" && w.war.active)
      addEp(w, { kind: "farewell", who: who.id, ev: ev.id, title: "전선으로 떠나는 사람", text: `${jo(who.name, "이/가")} 마왕군과 싸우러 전선으로 떠난다고 한다.`, def: "farewell", choices: [C("together", "나도 함께 간다", "같이 참전한다"), C("farewell", "무사히 돌아오라고 배웅한다", "")] });
    if (ev.kind === "nation_founded" && who && p.follows === who.id) {
      const t = w.towns[ev.town];
      addEp(w, { kind: "migrate", who: who.id, ev: ev.id, data: { town: t.id }, title: "새 나라가 세워졌다", text: `${ev.text}. 함께하기로 했던 나도 그곳으로 갈 수 있다.`, def: "stay",
        choices: [C("go", `${jo(t.name, "으로/로")} 이주한다`, "새 나라의 첫 주민이 된다. 집도 그곳으로 옮긴다"), C("stay", "지금 사는 곳에 남는다", "마음만은 함께한다")] });
    }
    if (ev.kind === "vow" && who && who.goal && who.goal.target === p.id)
      addEp(w, { kind: "threat", who: who.id, ev: ev.id, title: "나를 노리는 사람", text: `${jo(who.name, "이/가")} 나에게 복수를 다짐했다는 이야기를 들었다.`, def: "ignore", choices: [C("guard", "몸조심한다", "한동안 습격에 강해진다"), C("ignore", "신경 쓰지 않는다", "찾아가서 직접 이야기해 볼 수도 있다")] });
    if (ev.kind === "birth" && ev.target !== null && p.children.includes(ev.target)) {
      const c = w.npcs[ev.target];
      const pool = RACES[c.race].names.filter((x) => !w.usedNames.has(x));
      const names = [c.name, ...w.rng.shuffle(pool.slice()).slice(0, 2)];
      addEp(w, { kind: "naming", who: c.id, ev: ev.id, title: "아이가 태어났다", text: "아이의 이름을 지어 주자.", def: "n0", data: { names }, block: true, choices: names.map((nm, i) => C("n" + i, nm, "")) });
    }
    if (src === "seen" && ev.day === w.day && ev.actor !== p.id && ev.target !== p.id && ev.target !== null && who
        && ["theft", "revenge", "counter", "murder", "duel", "quarrel"].includes(ev.kind) && w.rng.next() < 0.7) {
      const victim = w.npcs[ev.target], crime = ev.kind !== "quarrel";
      addEp(w, { kind: "witness", who: who.id, ev: ev.id, data: { victim: victim.id, crime }, title: "눈앞에서 벌어진 일", text: `${ev.text}. 나는 그 자리에 있었다.`, def: "ignore",
        choices: [...(crime && who.alive ? [C("report", "경비대에 증언한다", `${jo(who.name, "이/가")} 벌을 받는다`)] : []), ...(victim.alive ? [C("comfort", `${jo(victim.name, "을/를")} 위로한다`, "")] : []), C("ignore", "모른 척한다", "")] });
    }
  }
  function onApproach(w, n, p) {
    if (!p.alive || p.asleep || p.outside || p.town !== n.town || p.at_war || p.jail > 0) return;
    const k = G.walkers.get(n.id);
    if (!k || k.inside || k.seek || G.ext(w).wanted.level > 0) return;
    const d = Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y);
    if (d > 16) return;
    let opener = "approach";
    if (!isAdult(n) || !isAdult(p)) opener = "approach";   // 아이와는 사랑 이야기를 하지 않는다
    else if (n.spouse === null && p.spouse === null && !related(n, p) && opinion(n, p.id) >= 55 && n.lover === null && p.lover === null && w.rng.next() < 0.35) opener = "confess";
    else if (n.lover === p.id && opinion(n, p.id) >= 65 && w.rng.next() < 0.3) opener = "propose";
    else if (n.goal && n.goal.target === p.id && n.traits.bravery > 0.5) opener = "confront";
    else if (opinion(n, p.id) >= 40 && !A.withPlayer(w, n) && G.hour(w) < 17.5 && w.rng.next() < 0.25 && !EX(w).missions.some((m) => !m.done && m.type === "visit")) opener = "invite";
    else if (opinion(n, p.id) >= 30 && w.rng.next() < 0.15 && !pendingAppt(w, n)) opener = "appt";
    k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(n.id, opener); };
    k.say = opener === "confront" ? "이봐!" : "저기요!"; k.sayT = 2.5;
  }

  function resolve(w, id, choice, silent) {
    const i = w.episodes.findIndex((e) => e.id === id);
    if (i < 0) return null;
    const ep = w.episodes[i];
    w.episodes.splice(i, 1);
    const p = w.player;
    if (!p || !p.alive) return null;
    const x = ep.who !== null ? w.npcs[ep.who] : null;
    const H = EP[ep.kind];
    const text = H ? H(w, p, x, ep, choice) : null;
    const out = silent ? (text ? `(답하지 않은 채 지나갔다) ${text}` : null) : text;
    if (out) G.log(w, out);
    return out;
  }
  const guardsIn = (w, town) => w.residents(town, true).filter((g) => JOBS[g.job].guard && g.controller !== "player").length;
  function jailFor(w, who, days, text, actorId) { who.jail = Math.max(who.jail, days); return w.record("report", text, { actor: actorId, target: who.id, town: who.town, imp: 4, sent: -8, wr: 0.4 }); }
  function playerVow(w, p, x, ev) {
    p.goal = { type: "revenge", target: x.id, origin: ev ? ev.id : null, vow: null, wait: 0 };
    const v = w.record("vow", `${jo(p.name, "이/가")} ${x.name}에게 복수를 다짐했다${ev ? ` (원인: ${ev.text})` : ""}`, { actor: p.id, town: p.town, imp: 4, cause: ev ? ev.id : null, wr: 0.1 });
    p.goal.vow = v.id; if (p.goal.origin === null) p.goal.origin = v.id;
    return `${x.name}에게 복수하기로 결심했다. 직접 찾아가 갚아 줄 수 있다.`;
  }
  const EP = {
    thread(w, p, x, ep, c) { const r = threadEnd(w, x && x.alive ? x : null, ep.data.k, ep.data.d, c); return r.aid ? (addMission(w, { type: "aid", from: x.id, ...r.aid }) ? `${jo(x.name, "과/와")} 만나서 하기로 했다.` : "이미 맡은 일이 너무 많다.") : r.text || null; },
    invite_letter(w, p, x, ep, c) {
      if (!x || !x.alive) return null;
      if (c !== "yes") { adjust(x, p.id, -2); return `${x.name}에게 오늘은 어렵다고 답했다.`; }
      invite(w, x, 18, 22); adjust(x, p.id, 3); return `${x.name}에게 저녁에 가겠다고 답했다. 저녁 6시에 그 집 문으로 들어가면 된다.`;
    },
    build_offer(w, p, x, ep, c) {
      if (c !== "yes" || !x || !x.alive) { if (x) adjust(x, p.id, -2); return x ? `${x.name}의 부탁을 사양했다.` : null; }
      buildMission(w, x, ep.data.job); adjust(x, p.id, 4);
      return `${x.name}의 집 공사를 맡았다. 재료를 챙겨 그 집 앞에서 일하자.`;
    },
    migrate(w, p, x, ep, c) {
      p.follows = null;
      if (c !== "go") { if (x) adjust(x, p.id, -5); return `${x ? x.name + "에게 " : ""}마음만은 함께하겠다고 편지를 보냈다.`; }
      const t = w.towns[ep.data.town];
      if (!t || t.fallen) return "그곳에는 이제 갈 수 없다.";
      w.move(p, t.id, false); p.home = t.id; G.placeIn(w, t.id, "inn"); if (x) adjust(x, p.id, 15);
      w.record("travel", `${jo(p.name, "이/가")} 새 나라의 첫 주민이 되려 ${jo(t.name, "으로/로")} 이주했다`, { actor: p.id, town: t.id, imp: 4, wr: 0.5 });
      return `먼 길을 걸어 ${t.name}에 도착했다. 이제 이곳이 내 집이다.`;
    },
    robbed(w, p, x, ep, c) {
      if (c === "report") {
        if (!guardsIn(w, p.town)) return "이 마을엔 경비병이 없어 신고할 곳이 없었다.";
        const back = Math.min(ep.data.amt, Math.floor(x.gold)); x.gold -= back; p.gold += back;
        jailFor(w, x, w.rng.randint(4, 8), `${jo(p.name, "이/가")} ${x.name}의 도둑질을 신고해 ${jo(x.name, "이/가")} 감옥에 갇혔다`, p.id); later(w, "freed", x.id, {}, [9, 14]);
        return `${jo(x.name, "이/가")} 붙잡혀 갔다. 금화 ${back}닢을 돌려받았다.`;
      }
      if (c === "vow") return playerVow(w, p, x, w.events[ep.ev]);
      if (c === "forgive") { adjust(p, x.id, 15); later(w, "forgiven", x.id, { amt: ep.data.amt }, [5, 14]); w.record("forgive", `${jo(p.name, "은/는")} 자신의 돈을 훔친 ${jo(x.name, "을/를")} 용서했다`, { actor: p.id, target: x.id, town: p.town, imp: 3, sent: 6, wr: 0.3 }); return `${jo(x.name, "을/를")} 용서했다.`; }
      return "그냥 넘어가기로 했다.";
    },
    robbed_unknown(w, p, x, ep, c) {
      if (c !== "investigate") return null;
      const ev = w.events[ep.ev]; if (!ev || !w.npcs[ev.secret]) return null;
      return probeStart(w, ev) ? "도둑을 찾기로 했다." : "이미 맡은 일이 너무 많다.";
    },
    helped(w, p, x, ep, c) {
      if (c === "thank") { w.record("thanks", `${jo(p.name, "이/가")} ${x.name}에게 고마움을 전했다`, { actor: p.id, target: x.id, town: p.town, imp: 2, sent: 4, wr: 0.2 }); return `${x.name}에게 고맙다고 말했다.`; }
      if (c === "promise") { adjust(x, p.id, 6); later(w, "promise", x.id, { amt: clamp(+((w.events[ep.ev].text.match(/(\d+)닢/) || [])[1] || 4), 2, 40) }, [6, 14]); return `언젠가 ${x.name}에게 꼭 갚겠다고 약속했다.`; }
      if (c === "refuse") { const a = Math.min(+((w.events[ep.ev].text.match(/(\d+)닢/) || [])[1] || 0), Math.floor(p.gold)); p.gold -= a; x.gold += a; adjust(x, p.id, -6); return "돈을 돌려주었다. 상대가 머쓱해했다."; }
      return null;
    },
    slight(w, p, x, ep, c) {
      if (c === "vow") return playerVow(w, p, x, w.events[ep.ev]);
      if (c === "forgive") { adjust(p, x.id, 10); return "마음에 담아 두지 않기로 했다."; }
      return null;
    },
    attacked(w, p, x, ep, c) {
      if (c === "vow") return playerVow(w, p, x, w.events[ep.ev]);
      if (c === "report") {
        if (!guardsIn(w, p.town)) return "이 마을엔 경비병이 없다.";
        jailFor(w, x, w.rng.randint(5, 10), `${jo(p.name, "이/가")} 자신을 습격한 ${jo(x.name, "을/를")} 신고해 ${jo(x.name, "이/가")} 감옥에 갇혔다`, p.id); later(w, "freed", x.id, {}, [11, 16]);
        return `${jo(x.name, "이/가")} 감옥에 갇혔다.`;
      }
      if (c === "forgive") { adjust(p, x.id, 25); later(w, "forgiven", x.id, {}, [5, 14]); w.record("forgive", `${jo(p.name, "은/는")} 자신을 습격한 ${jo(x.name, "을/를")} 용서했다`, { actor: p.id, target: x.id, town: p.town, imp: 5, sent: 8, cause: ep.ev, wr: 0.4 }); return "복수의 악순환을 끊기로 했다."; }
      return null;
    },
    mourning(w, p, x, ep, c) {
      if (c === "funeral") {
        if (p.gold < 5) return "장례를 치를 돈이 없어 조용히 묵념했다.";
        p.gold -= 5; p.fame += 1;
        for (const id of family(x)) if (w.npcs[id].alive && id !== p.id) adjust(w.npcs[id], p.id, 10);
        w.record("funeral", `${jo(p.name, "이/가")} ${x.name}의 장례를 치러 주었다`, { actor: p.id, town: p.town, imp: 4, wr: 0.5 });
        return `${x.name}의 장례를 치렀다. 많은 이들이 함께 슬퍼했다.`;
      }
      if (c === "vow" && ep.data.killer !== null) return playerVow(w, p, w.npcs[ep.data.killer], w.events[ep.ev]);
      return `조용히 ${jo(x.name, "을/를")} 애도했다.`;
    },
    farewell(w, p, x, ep, c) {
      if (c === "together" && w.war.active && !p.at_war) { enlist(p, w); G.syncPos(w); return `${jo(x.name, "과/와")} 함께 전선으로 떠났다.`; }
      adjust(x, p.id, 6); return `${x.name}에게 꼭 살아 돌아오라고 말했다.`;
    },
    threat(w, p, x, ep, c) { if (c === "guard") { p.flags.add("guarded"); return "한동안 몸조심하기로 했다."; } return null; },
    naming(w, p, x, ep, c) {
      const nm = ep.data.names[+c.slice(1)] || x.name;
      if (nm !== x.name) { w.usedNames.delete(x.name); w.usedNames.add(nm); x.name = nm; }
      w.record("naming", `${jo(p.name, "이/가")} 아이에게 ${jo(nm, "이라는/라는")} 이름을 지어 주었다`, { actor: p.id, target: x.id, town: p.town, imp: 4, wr: 0.4 });
      return `아이의 이름을 ${jo(nm, "으로/로")} 지었다.`;
    },
    witness(w, p, x, ep, c) {
      const v = w.npcs[ep.data.victim];
      if (c === "report") {
        if (!guardsIn(w, p.town)) return "증언할 경비병이 이 마을엔 없었다.";
        jailFor(w, x, w.rng.randint(5, 10), `${jo(p.name, "이/가")} 증언해 ${jo(x.name, "이/가")} 감옥에 갇혔다`, p.id);
        adjust(v, p.id, 12); onArrest(w, x); later(w, "freed", x.id, {}, [11, 16]); if (v.alive) later(w, "done", v.id, { step: 1 }, [2, 5]);
        return `증언했다. ${jo(x.name, "이/가")} 끌려갔다.`;
      }
      if (c === "comfort") { G.spend(w, 20, 2); adjust(v, p.id, 12); return `${jo(v.name, "을/를")} 위로했다.`; }
      return "못 본 척 지나갔다.";
    },
    oracle(w, p, x, ep, c) { A.answerOracle(w, c === "accept"); G.syncPos(w); return c === "accept" ? "용사의 검을 받아 들었다. 전선으로 향한다." : "평범한 삶을 택했다."; },
  };
  function checkOracle(w) {
    const p = w.player;
    if (p && w.war.offer === p.id && !w.episodes.some((e) => e.kind === "oracle"))
      addEp(w, { kind: "oracle", title: "여신의 신탁", text: "여신이 당신을 다음 용사로 지목했다. 받아들이면 마왕을 쓰러뜨릴 때까지 전선에서 싸운다.", def: "refuse", block: true, expires: 1e9,
        choices: [C("accept", "운명을 받아들인다", ""), C("refuse", "거부하고 평범하게 산다", "")] });
  }

  // ================================================================ 이어지는 이야기 (docs/DIVERSITY.md 8장)
  /* 고른 것을 적어 두었다가 며칠 뒤 그 사람에게서 다음 일이 온다. ext.threads = [{ kind, who, day(올 날), d(적어 둔 것), q(그날 정해진 말) }]
   * THREADS[kind].open(w, p, x, d)이 그날의 성격 · 사이 · 형편을 보고 { say, ops: [[id, 대답, 덧말, 만나서만]], def }를 낸다. ops가 없으면 지나가며 하는 말,
   * null이면 아무 일 없이 잊힌다, "wait"면 며칠 미룬다. 고르면 THREADS[kind].end(w, p, x, d, 고른 것)이 { say, text, bout }를 돌려준다.
   * 같은 마을이면 걸어와서 말하고, 해 질 녘까지 못 만났거나 멀리 살면 편지로 온다 */
  function later(w, kind, who, d = {}, span = [3, 7]) {
    const e = EX(w), L = (e.threads = e.threads || []);
    if (who === null || who === undefined || !w.player || who === w.player.id) return;
    const i = L.findIndex((t) => t.kind === kind && t.who === who); if (i >= 0) L.splice(i, 1);   /* 같은 사람의 같은 일은 새것으로 */
    L.push({ kind, who, day: w.day + w.rng.randint(...span), d });
    if (L.length > 24) { const i = L.findIndex((t) => t.kind !== "bring"); if (i >= 0) L.splice(i, 1); }
  }
  /** 말없이 들어오는 돈은 없다 (docs/WORK_STEPS.md 8장). 이미 준 쪽을 떠난 돈 v(또는 물건 d.item)를 플레이어에게 잇는다.
   *  사람이 주는 것(d.from, d.why)은 그 사람이 들고 찾아온다(THREADS.bring. now면 오늘). 마을 · 나라가 주는 것(d.board, d.what)은 그 마을 길드에 맡겨 둔다(p.box) */
  function handTo(w, v, d) {
    const p = w.player, e = EX(w), x = d.from === undefined || d.from === null ? null : w.npcs[d.from];
    if (!x || !x.alive || x === p) {
      const T = w.towns[d.board] ? d.board : p.home, B = (p.box = p.box || {}), b = (B[T] = B[T] || {}), what = d.what || "맡아 둔 돈"; if (!(v > 0)) return;
      if (!b[what] && !d.quiet) G.log(w, `${jo(what, "을/를")} ${w.towns[T].name} 길드에서 받을 수 있다.`, "good", "mail:gold");
      b[what] = (b[what] || 0) + v; return;
    }
    const L = (e.threads = e.threads || []).filter((t) => t.kind === "bring");
    if (d.why === "alms" && L.some((t) => t.d.why === "alms")) { x.gold += v; return; }   /* 벌써 누가 보태 주러 오는 길이다 */
    const t = L.find((q) => q.who === x.id && q.d.why === d.why && !q.q && !q.d.item);
    if (t && !d.item) { t.d.v += v; t.d.left = d.left; return; }
    for (const q of L) if (q.who === x.id) lapse(w, q);   /* 한 사람이 두 가지를 들고 오면 앞의 것은 길드에 맡겨 둔다 */
    later(w, "bring", x.id, { why: d.why, v, item: d.item, what: d.what, left: d.left }, d.why === "debt" ? [1, 3] : [0, 0]);
    if (d.now) today(w, "bring", x.id);
  }
  /** 정해 둔 일을 오늘 바로: 가까이 있으면 곧 걸어온다 */
  function today(w, kind, who, d) { if (d) later(w, kind, who, d, [0, 0]); const t = (EX(w).threads || []).find((q) => q.kind === kind && q.who === who), x = w.npcs[who], q = t && THREADS[kind].open(w, w.player, x, t.d); if (q && q !== "wait") { t.q = q; t.on = w.day; } }
  /** 전하지 못한 돈: 주인이 살아 있으면 도로 넣고, 없으면 길드에 맡겨진다 */
  function lapse(w, t) { dropThread(w, t); const x = w.npcs[t.who], d = t.d; if (t.kind !== "bring") return; if (d.why === "prize" || !x || !x.alive) handTo(w, d.v, { board: w.player.home, what: d.what }); else x.gold += d.v; }
  const coin1 = (v) => Math.round((v || 0) * 10) / 10;
  const threadOf = (w, nid) => (EX(w).threads || []).find((t) => t.who === nid && t.q) || null;
  const dropThread = (w, t) => { const e = EX(w); e.threads = (e.threads || []).filter((q) => q !== t); };
  /** 금화를 건넨다 (가진 만큼만). 건넨 만큼 */
  const payTo = (a, b, n) => { const k = clamp(Math.round(n), 0, Math.max(0, Math.floor(a.gold))); a.gold -= k; b.gold += k; return k; };
  /** 줄 수 있는 보수: 부르는 값과 가진 돈의 4할 가운데 적은 쪽 */
  const canPay = (x, base) => clamp(Math.round(base), 0, Math.floor(x.gold * 0.4));
  const payWord = (r) => (r > 2 ? `금화 ${r}닢 줄게요.` : "드릴 게 마땅치 않지만 부탁할게요.");
  /** 이 사람이 지금 아쉬운 것: 아프면 약초, 제 물건이 동났으면 그 재료, 아니면 하는 일에 드는 것 */
  function lackOf(w, x) {
    const ill = A.illOf(x); if (ill) return { item: "herb", n: 3, why: ill.hurt ? "다친 데 바를 약초가 모자라요." : "달여 마실 약초가 떨어졌어요." };
    const sh = shortOf(w, x), wk = sh && A.worksOf(x.job).find((k) => k.gives && k.gives[sh] && k.needs), nd = wk && Object.entries(wk.needs).find(([id]) => G.ITEMS[id] && obtainable(w, x.town, id));
    if (nd) return { item: nd[0], n: clamp(nd[1] * 2, 2, 6), why: `${jo(G.ITEMS[sh].name, "이/가")} 동나서 얼른 만들어야 해요.` };
    const [item, n, why] = JOB_ASK[x.job];
    return obtainable(w, x.town, item) ? { item, n, why } : { item: "wood", n: 3, why: "땔감이 좀 모자라요." };
  }
  /** 고마워서 줄 만한 것: 제가 만드는 것 가운데 마을에 있는 것, 없으면 마을에 흔한 먹을 것 */
  function thanksGift(w, x) {
    const t = w.towns[x.town]; if (!t) return null;
    const st = t.stock || {}, mine = A.worksOf(x.job).flatMap((k) => Object.keys(k.gives || {})).filter((id) => G.ITEMS[id] && st[id] > 0);
    return mine[0] || Object.keys(st).filter((id) => st[id] > 1 && G.ITEMS[id] && G.ITEMS[id].food).sort((a, b) => st[b] - st[a])[0] || null;
  }
  const fetchFor = (w, x, L, reward, step) => addMission(w, { type: "fetch", item: L.item, n: L.n, from: x.id, reward, step });
  /** 갚기로 한 약속을 지켰다 (직접 갚았거나, 그 사람 부탁을 들어주었거나, 선물로 갚았거나) */
  function promiseKept(w, x) {
    const p = w.player;
    adjust(x, p.id, 10); p.fame += 1;
    w.record("promise_kept", `${jo(p.name, "은/는")} ${x.name}에게 신세를 갚겠다던 약속을 지켰다`, { actor: p.id, target: x.id, town: x.town, imp: 3, sent: 5, wr: 0.3 });
  }
  function settle(w, x) { const t = (EX(w).threads || []).find((q) => q.kind === "promise" && q.who === x.id); if (t) { dropThread(w, t); promiseKept(w, x); } return !!t; }
  /* ---------------------------------------------------------------- 왕위 (docs/DIVERSITY.md 8장)
   * 엔진(ensureRulers)이 플레이어 차례라고 하면(N.call), 또 왕이 된 플레이어가 정할 일이 생기면(N.ask) 집이 있는 마을의 촌장이 찾아와 묻는다 */
  const rulerWord = (N) => N.rulerTitle || "국왕";
  /** 나랏일을 전하는 사람: 그 마을 촌장. 플레이어가 촌장이거나 자리를 비웠으면 말이 가장 먹히는 어른 */
  function herald(w, tid) {
    const p = w.player, t = w.towns[tid], free = (x) => x && x.alive && x !== p && x.town === tid && isAdult(x) && !x.at_war && !x.trip && !x.away && !(x.jail > 0) && !A.isRuler(w, x); if (!t) return null;
    const c = w.npcs[t.chief ?? -1]; return free(c) ? c : A._.maxBy(w.residents(tid, true).filter((x) => free(x) && x.spouse !== p.id), (x) => A.influence(x, tid)) || null;
  }
  function royalDawn(w) {
    const p = w.player, e = EX(w), my = realmRuledBy(w, p), x = p.home && !p.at_war && herald(w, p.home); if (!x) return;
    const first = (kind, d, who = x.id) => { later(w, kind, who, d, [0, 0]); e.threads.unshift(e.threads.pop()); }, open = (kind) => (e.threads || []).some((t) => t.kind === kind) || w.episodes.some((q) => q.data && q.data.k === kind);
    for (const N of Object.values(w.nations || {})) if (N.call && N.call.to === p.id && !open("throne")) first("throne", { nid: N.id });
    if (!my || open("realm") || open("plea")) return;
    const q = (my.ask || []).shift() || (p.reign ? null : { kind: "reign" }); if (q && q.kind === "plea") first("plea", {}, q.who); else if (q) first("realm", { nid: my.id, ...q });
  }
  const REIGNS = [["firm", "얕보이지 않는 나라로 만들 거예요", "군사력이 오른다 · 이웃 나라가 경계한다"], ["even", "지금처럼 지내면 돼요", ""], ["mild", "이웃과 잘 지내고 싶어요", "이웃 나라와 친해진다 · 마탑 지원금이 는다"]];
  const setReign = (p, c) => { p.reign = c; return { firm: "알겠어요. 병사들부터 챙길게요.", even: "다들 마음을 놓겠네요.", mild: "좋아요. 이웃 나라에도 그렇게 전할게요." }[c]; };
  /* 왕이 정할 일: [묻는 말, 고를 것, 대답이 없을 때, 고른 뒤]. 형편이 바뀌었으면 묻지 않는다(null) */
  const REALM = {
    reign: (w, p, N) => ({ say: `이제 ${jo(A.nationName(w, N.id), "은/는")} ${p.name}님 뜻대로 움직여요. 어떻게 다스리실래요?`, ops: REIGNS, def: "even", end: (c) => ({ say: setReign(p, c) }) }),
    envoy: (w, p, N, B, d) => ({ say: `${B}에 사절을 보내면 어때요? 선물도 같이요.`, ops: [["yes", "보내요", "두 나라 관계가 좋아진다"], ["no", "아직은 됐어요", ""]], def: "no", end: (c) => (c === "yes" ? (A.sendEnvoy(w, N.id, d.to), { say: "바로 떠나보낼게요." }) : { say: "알겠어요." }) }),
    war: (w, p, N, B, d) => (A.canDeclare(w, N.id, d.to) ? { say: `${B} 일로 다들 벼르고 있어요. 전쟁을 선포할까요?`, ops: [["no", "싸우지 않겠어요", ""], ["yes", "병사를 모아요", "전쟁이 시작된다"]], def: "no", end: (c) => (c === "yes" && A.canDeclare(w, N.id, d.to) ? (A.declareNatWar(w, N.id, d.to), { say: "…알겠어요. 바로 선전포고할게요." }) : { say: "그렇게 전할게요." }) } : null),
    truce: (w, p, N, B) => (w.natWar && w.war.active ? { say: `마왕군이 내려와요. ${jo(B, "과/와")} 벌이던 전쟁은 멈출까요?`, ops: [["yes", "멈춰요", "함께 마왕군을 막는다"], ["no", "끝까지 싸워요", "전선이 불리해진다"]], def: "yes", end: (c) => { if (!w.natWar) return { say: "벌써 전쟁이 끝났대요." }; if (c === "yes") A.joinHands(w); else A.refuseTruce(w, p); return { say: c === "yes" ? "잘 생각하셨어요." : "…다들 걱정할 거예요." }; } } : null),
    provoke: (w, p) => (w.war.active ? null : { say: "기사들이 마계로 가서 마물 둥지를 태우겠대요. 보낼까요?", ops: [["no", "건드리지 마요", ""], ["yes", "보내요", "마왕을 자극한다"]], def: "no", end: (c) => { if (c === "yes") A.provoke(w, p); return { say: c === "yes" ? "바로 출정 준비할게요." : "다행이에요." }; } }),
    seat: (w, p, N, B, d) => { const T = w.towns[d.to], H = w.towns[p.home], just = (q) => q && q.from === N.id && w.day - q.day <= 10, gone = H && (just(H.indep) ? `${jo(H.name, "이/가")} 독립했어요.` : H.fallen || just(H.conquered) ? `${jo(H.name, "을/를")} 빼앗겼어요.` : ""); return !T || T.fallen || T.nation !== N.id ? null : { say: gone ? `${gone} 이제 ${T.name}에서 다스리셔야 해요. 오실래요?` : `${jo(rulerWord(N), "이/가")} 나라 밖에서 살 수는 없대요. ${jo(T.name, "으로/로")} 오실래요?`, ops: [["yes", "그리로 갈게요", `집을 ${jo(T.name, "으로/로")} 옮긴다`], ["no", "자리에서 물러날게요", "다른 사람이 왕위를 잇는다"]], def: "no", end: (c) => { if (c === "yes") { A.moveHome(w, T.id); return { say: "다들 기뻐할 거예요." }; } A.abdicate(w); return { say: "…그동안 애쓰셨어요." }; } }; },
  };
  const realmAsk = (w, d) => { const N = (w.nations || {})[d.nid], p = w.player; return N && N.ruler === p.id && REALM[d.kind] ? REALM[d.kind](w, p, N, d.to ? A.nationName(w, d.to) : "", d) : null; };
  /* 떨어져 나가려는 마을 (engine.js answerPlea): 뜻을 품은 사람이 왕을 찾아와 보내 달라고 한다. 사람을 모으는 동안 먼저 찾아가 말려도 된다 */
  const stirrer = (w, n) => !!n && n.alive && n.controller !== "player" && isAdult(n) && !!(n.plea || (n.dream && n.dream.id === "nation" && A.pleaMates(w, n).length));
  const pleaTo = (w, n) => { const my = realmRuledBy(w, w.player); return my && stirrer(w, n) && w.towns[n.town] && w.towns[n.town].nation === my.id ? my : null; };
  const lastTown = (w, n) => A.realmTowns(w, w.nations[w.towns[n.town].nation]).length < 2;
  function pleaSay(w, n) {
    const T = w.towns[n.town], k = A.pleaMates(w, n).length, why = { hunger: `${jo(T.name, "은/는")} 겨울 양식도 모자라요. 아무도 안 챙겨 줬잖아요.`, kin: `${A.RACES[n.race].name}끼리 마음 놓고 살 곳이 필요해요.`, sky: n.traits.kindness > 0.6 ? "저희 일은 저희가 직접 정하고 싶어요." : "언제까지 남의 뜻대로 살 순 없어요." }[A.pleaWant(w, n).why];
    return n.plea ? `${why} 벌써 ${k}명이 함께해요. ${lastTown(w, n) ? "이제 자리를 내주세요." : "저희를 보내 주세요."}` : `맞아요. ${k}명이 함께하기로 했어요. ${why}`;
  }
  function pleaOps(w, n) {
    const p = w.player, T = w.towns[n.town], one = lastTown(w, n), want = A.pleaWant(w, n), look = (gift) => { const v = A.holdOdds(w, n, p, gift); return v > 0.65 ? "거의 설득된 눈치다" : v > 0.35 ? "망설이는 눈치다" : "쉽지 않아 보인다"; };
    return [["talk", one ? "조금만 더 저를 믿어 주세요" : "떠나지 말아 주세요", look(null)],
      ...(want.give === "office" ? [["give", `${T.name} 일을 맡아 줄래요?`, `촌장 자리를 준다 · ${look("office")}`]] : p.gold >= A.HOLD_GOLD ? [["give", want.why === "hunger" ? "곳간을 채워 줄게요" : "마을에 지원금을 줄게요", `금화 ${A.HOLD_GOLD}`]] : []),
      ...(n.plea ? [one ? ["free", "자리를 물려줄게요", "왕위에서 물러난다"] : ["free", "잘 가요. 좋은 나라 세워요", `${jo(T.name, "이/가")} 이웃 나라가 된다`]] : []),
      ["force", "모임을 그만두세요", "따르는 사람을 해산시킨다 · 원망을 산다"]];
  }
  function pleaAnswer(w, n, c) {
    if (!pleaTo(w, n)) return { say: "그 일은 이미 끝났어요." };
    if (c === "wait") return { say: "그럼 기다릴게요. 오래는 못 기다려요." };
    const T = w.towns[n.town], one = lastTown(w, n), give = c === "give" && A.pleaWant(w, n).give, ev = A.answerPlea(w, n, give ? "talk" : c, !!give); n.asked = w.day; EX(w).threads = (EX(w).threads || []).filter((t) => t.kind !== "plea" || t.who !== n.id);
    if (!ev) return { say: "말씀은 고마워요. 그래도 해 볼래요." };
    if (ev.kind === "held") return { say: give === "office" ? "…저한테 맡기신다고요? 그럼 한번 해 볼게요." : give ? "…그 말, 믿어 볼게요." : one ? "…그렇게까지 말씀하시면, 더 지켜볼게요." : "…그렇게까지 말씀하시면, 남을게요.", text: one ? "왕위를 지켰다." : `${jo(T.name, "은/는")} 나라에 남기로 했다.` };
    if (ev.kind === "broken_up") return { say: "…이러실 줄은 몰랐어요.", text: "모임이 해산되었다." };
    return { say: c === "free" ? "고마워요. 이 은혜는 안 잊을게요." : c === "force" ? "막아도 소용없어요. 저희는 벌써 정했어요." : "죄송해요. 마음은 벌써 정했어요.", text: `${T.name}에 새 나라가 세워졌다.` };
  }
  /** 사람을 모으는 이를 먼저 찾아가 이야기한다 */
  function pleaTalk(w, s) {
    const n = w.npcs[s.nid]; s.mins += 10; s.say("me", "따로 나라를 세운다면서요?"); s.say("npc", pleaSay(w, n));
    s.options = [...pleaOps(w, n).map(([c, l, h]) => O(l, h, () => { s.say("me", /[?]$/.test(l) ? l : `${l}.`); const r = pleaAnswer(w, n, c); s.say("npc", r.say); if (r.text) s.say("sys", r.text); toMenu(w, s); }, c === "force" ? "harm" : c === "give" ? "quest" : "")), back(w, s)];
  }
  /** 나랏일을 꺼내면 촌장이 먼저 전하는 말: 사람을 모으는 이가 있으면 그 소식부터 */
  function realmNews(w, my, n) {
    const x = w.alive().filter((q) => q !== n && pleaTo(w, q)).sort((a, b) => A.pleaMates(w, b).length - A.pleaMates(w, a).length)[0];
    return x ? `${w.towns[x.town].name}의 ${jo(x.name, "이/가")} 따로 나라를 세우겠대요. 벌써 ${A.pleaMates(w, x).length}명이 따라요. 한번 만나 보세요.` : (() => { const t = A.realmTowns(w, my).find((q) => moodOf(w, q.id).some(([k, on]) => k === "crown:" + my.id && on < 0)); return t ? `${t.name} 사람들이 마음 상한 눈치예요. 나라가 자기들을 잊었대요.` : "네, 말씀하세요."; })();
  }
  /** 나랏일: 왕이 된 플레이어가 제 마을 촌장과 의논한다 */
  function realmMenu(w, s, N) {
    const p = w.player, n = w.npcs[s.nid], word = rulerWord(N), NW = w.natWar && [w.natWar.a, w.natWar.b].includes(N.id) ? w.natWar : null; s.mins += 5;
    const done = (me, npc) => { s.say("me", me); s.say("npc", npc); toMenu(w, s); }, near = A.liveNations(w).filter((x) => x !== N.id && !(NW && [NW.a, NW.b].includes(x))).map((x) => [x, A.tieOf(w, N.id, x)]).sort((a, b) => a[1] - b[1]);
    s.options = [];
    if (NW && w.day - (N.sued ?? -1e9) >= 10) s.options.push(O("평화 협상을 제안해요", "전쟁을 끝내자고 한다", () => done("평화 협상을 제안해요.", A.suePeace(w, N.id) ? "저쪽도 받아들였어요. 전쟁이 끝났어요." : "…사신을 돌려보냈어요. 아직은 싫대요."), "quest"));
    if (w.day - (N.envoy ?? -1e9) >= A.DPS) for (const [x, v] of near.slice(0, 2)) s.options.push(O(`${A.nationName(w, x)}에 사절을 보내요`, `지금 ${A.tieBand(v)}`, () => { A.sendEnvoy(w, N.id, x); done(`${A.nationName(w, x)}에 사절을 보내요.`, "바로 떠나보낼게요."); }));
    for (const [x] of near.filter(([y]) => A.canDeclare(w, N.id, y)).slice(0, 1)) s.options.push(O(`${A.nationName(w, x)}에 전쟁을 선포해요`, "전쟁이 시작된다", () => { A.declareNatWar(w, N.id, x); done(`${A.nationName(w, x)}에 전쟁을 선포해요.`, "…알겠어요. 바로 선전포고할게요."); }, "harm"));
    s.options.push(O("통치 방침을 바꿀래요", { firm: "지금은 강경책", mild: "지금은 온건책" }[p.reign] || "지금은 현상 유지", () => { s.say("me", "통치 방침을 바꿀래요."); s.say("npc", "어떻게 바꾸실래요?"); s.options = [...REIGNS.filter(([id]) => id !== (p.reign || "even")).map(([id, l, h]) => O(l, h, () => done(`${l}.`, setReign(p, id)))), back(w, s)]; }));
    s.options.push(O("이제 물러날래요", `${word} 자리에서 물러난다`, () => { s.say("sys", "물러나면 돌이킬 수 없다."); s.options = [O(`이제 ${word} 자리에서 물러날게요`, "다른 사람이 왕위를 잇는다", () => { const k = A.abdicate(w); done(`이제 ${word} 자리에서 물러날게요.`, k === n ? "…제가요? 잘할 수 있을까요." : k ? `…그동안 애쓰셨어요. ${jo(k.name, "이/가")} 뒤를 이을 거예요.` : "…그동안 애쓰셨어요."); }, "harm"), back(w, s)]; }, "harm"));
    s.options.push(back(w, s));
  }
  const NO_FACE = (x) => (x.traits.bravery < 0.3 ? "네… 알겠어요." : "…알겠어요.");
  /** 마을 사람 열에 넷이 넘게 같은 생각이면 그 마을의 분위기다: [[갈래, 쪽, 몫]] */
  function moodOf(w, town) {
    const R = w.residents(town).filter((n) => A.isAdult(n) && n !== w.player), C = {};
    for (const n of R) for (const k of A.mindsOf(n)) { const q = k + "|" + n.mind[k].on; C[q] = (C[q] || 0) + 1; }
    return Object.entries(C).filter(([, v]) => v >= 4 && v >= R.length * 0.4).map(([q, v]) => [q.split("|")[0], +q.split("|")[1], v / R.length]).sort((a, b) => b[2] - a[2]);
  }
  /** 비슷한 일을 여러 번 겪은 플레이어에게 벗이 물으러 온다. 무슨 생각을 하게 됐는지는 스스로 정한다 */
  function mindDawn(w) {
    const p = w.player, M = p.mind || {}; if ((EX(w).threads || []).some((t) => t.kind === "mind")) return;
    const k = Object.keys(M).find((q) => { const v = A.mindSide(M[q]); return v && v !== M[q].on && w.day - (M[q].asked ?? -1e9) > 60 && (q !== "love" || A.isAdult(p)) && (!q.startsWith("crown:") || (q === A.crownKey(w, p) && !realmRuledBy(w, p))); }); if (!k) return;
    const x = maxBy(w.residents(p.home, true).filter((n) => n !== p && A.isAdult(n) && k !== "race:" + n.race && opinion(n, p.id) >= 20), (n) => opinion(n, p.id));
    if (x) later(w, "mind", x.id, { k }, [0, 2]);
  }
  /** 화해했다: 둘 다 마음을 연다 */
  function makeUp(w, x) {
    const p = w.player; for (const [a, b] of [[x, p], [p, x]]) if (opinion(a, b.id) < 12) adjust(a, b.id, 12 - opinion(a, b.id));
    if (x.goal && x.goal.target === p.id) x.goal = null;
  }
  /** 등진 사람의 사과를 전한다. 받아 주느냐는 듣는 사람의 마음씨에 달렸다 */
  function mendWord(w, s, m) {
    const n = w.npcs[s.nid], x = w.npcs[m.from]; tick5(s); s.say("me", `${jo(x.name, "이/가")} 미안했다고 전해 달래요.`);
    const ok = w.rng.next() < 0.35 + n.traits.kindness * 0.5 + opinion(n, w.player.id) / 200;
    adjust(n, x.id, ok ? 22 : 6); adjust(x, n.id, 6); s.say("npc", ok ? pick(w, ["…그 말을 이제야 하네요. 알겠어요. 저도 잘한 건 없으니까.", "그 고집쟁이가요? …한번 들르라고 전해 줘요."]) : pick(w, ["말로 될 일이 아니에요. 그래도 들어 둘게요.", "…직접 와서 하라고 해요."]));
    completeMission(w, m, "사과를 전했다."); toMenu(w, s);
  }
  /** 아침: 화해하고 싶은 사람 · 처음으로 해 보자는 일 · 왕의 대답을 전하러 온다 */
  function dreamDawn(w) {
    const p = w.player, e = EX(w), open = (k) => (e.threads || []).some((t) => t.kind === k) || w.episodes.some((q) => q.data && q.data.k === k), first = (k, who) => { later(w, k, who, {}, [0, 0]); e.threads.unshift(e.threads.pop()); };
    if (p.dream && p.dream.id === "nation") A.DREAMS.nation.daily(p, w);   /* 소문을 듣고 스스로 찾아오는 사람, 조금씩 보태는 사람 */
    const x = p.home && !p.at_war && herald(w, p.home);
    if (x && p.plea && !(w.day < p.plea.wait) && !open("verdict")) first("verdict", x.id);
    if (x && p.called && !(w.day < p.called.wait) && !open("called")) first("called", x.id);
    const m = !open("mend") && w.residents(p.home, true).find((n) => n.dream && n.dream.id === "mend" && n.dream.who === p.id && w.day - (n.dream.told ?? n.dream.since) >= 5); if (m) later(w, "mend", m.id, {}, [0, 1]);
  }
  const CALL_SAY = { courier: "편지 맡길 사람이 없어서 다들 애를 먹어요. 마을 사이를 오가며 전해 주는 일, 해 볼래요?", mercenary: "산적 때문에 다들 불안해해요. 보수를 받고 마을을 지켜 주는 일, 해 볼래요?", builder: "지을 집은 많은데 지을 사람이 없어요. 나무 다룰 줄 알죠? 목수 일, 해 볼래요?", doctor: "기도만으로 안 낫는 사람이 많아요. 의술을 안다면서요. 사람 고치는 일, 해 볼래요?" };
  const THREADS = {
    /* 줄 돈 · 물건을 들고 찾아온 사람 (handTo) */
    bring: {
      open(w, p, x, d) {
        const v = coin1(d.v), it = d.item ? G.ITEMS[d.item].name : "", kind = x.traits.kindness > 0.6; if (!(v > 0) && !it) return null;
        const [say, yes, no] = {
          alms: [kind ? "요즘 힘들어 보여서요. 이거 보태 써요." : "밥은 먹고 다녀요? 이거라도 써요.", "고마워요, 잘 쓸게요", "마음만 받을게요"],
          rent: ["이번 계절 임대료예요.", "잘 받았어요", "이번에는 괜찮아요"],
          debt: [d.left > 0 ? "빌린 돈, 우선 이만큼 갚을게요." : "빌린 돈 마저 갚을게요. 그동안 고마웠어요.", "잘 받았어요", "그냥 넣어 두세요"],
          fee: ["덕분에 식을 잘 올렸어요. 많지는 않지만 받아 줘요.", "행복하게 사세요", "마음만 받을게요"],
          bet: ["내기는 제가 졌네요. 약속한 돈이에요.", "잘 받을게요", "그냥 넣어 두세요"],
          prize: ["축하해요! 약속한 상금이에요.", "고맙습니다", "마을에 써 주세요"],
          seed: ["장사에는 밑천이 있어야죠. 마을에서 모은 돈이니 보태 써요.", "잘 쓸게요", "마음만 받을게요"],
          wage: ["거들어 줘서 고마워요. 오늘 품삯이에요.", "수고하셨어요", "그냥 넣어 두세요"],
          tip: ["한참 구경했어요. 솜씨가 좋네요. 이거 받아요.", "고마워요", "마음만 받을게요"],
          gift: [it ? `${jo(it, "이에요/예요")}. 마음에 들면 좋겠네요.` : "선물로 뭐가 좋을지 몰라서요. 필요한 데 써요.", "고마워요", "마음만 받을게요"],
        }[d.why];
        return { say, ops: [["yes", yes, v > 0 ? `금화 ${v}닢` : it], ...(d.why === "alms" ? [["promise", "꼭 갚을게요", `금화 ${v}닢`]] : []), ["no", no, "돌려준다"]], def: "late" };
      },
      end(w, p, x, d, c) {
        const T = w.towns[x.town] || w.towns[p.home], town = d.why === "prize" || d.why === "seed";
        if (c === "late") { if (town) handTo(w, d.v, { board: p.home, what: d.what }); else { x.gold += d.v; if (d.item) A.invAdd(x, d.item); } return {}; }   /* 답을 못 들으면 도로 가져가고, 마을 돈은 길드에 맡긴다 */
        if (c === "no") {
          if (town) { T.treasury = (T.treasury || 0) + d.v; p.fame += 1; return { say: "마을 살림에 보탤게요. 고마워요." }; }
          x.gold += d.v; if (d.item) A.invAdd(x, d.item); adjust(x, p.id, d.why === "alms" || d.why === "gift" ? -2 : 6); return { say: d.why === "alms" ? "그래요? 힘들면 꼭 말해요." : d.why === "gift" ? "…그래요. 알겠어요." : "정말요? 고마워요!" };
        }
        if (d.v > 0) { p.gold += d.v; coins(); } if (d.item) G.give(w, d.item, 1, `${x.name}의 선물`);
        if (d.why === "alms") {
          adjust(p, x.id, 6); w.record("help", `${jo(x.name, "이/가")} 형편이 어려운 ${p.name}에게 금화 ${coin1(d.v)}닢을 건넸다`, { actor: x.id, target: p.id, town: p.town, imp: 2, sent: 6, wr: 0.2, data: { face: true } });
          if (c === "promise") { adjust(x, p.id, 6); later(w, "promise", x.id, { amt: clamp(Math.round(d.v), 2, 40) }, [6, 14]); }
        }
        return { say: d.why === "alms" ? "힘내요." : d.why === "seed" ? "잘 해 봐요." : null, text: d.v > 0 ? `금화 ${coin1(d.v)}닢을 받았다.` : `${jo(G.ITEMS[d.item].name, "을/를")} 받았다.` };
      },
    },
    /* 일하는 것을 구경하던 사람이 하나 부탁한다 (game.js WORK_EVENTS.order) */
    order: {
      open(w, p, x, d) { return { say: `다음에 ${G.ITEMS[d.item].name} 하나 갖다줄 수 있어요? 금화 ${d.reward}닢 줄게요.`, ops: [["yes", "그럴게요", ""], ["no", "지금은 어려워요", ""]], def: "no" }; },
      end(w, p, x, d, c) { if (c !== "yes") return { say: "그렇군요. 다음에 부탁할게요." }; return addMission(w, { type: "fetch", item: d.item, n: 1, from: x.id, reward: d.reward, order: true }) ? { say: "고마워요. 기다릴게요." } : { text: "맡은 일이 너무 많다." }; },
    },
    /* 잔치 내기에 진 돈을 받으러 온다 */
    betlost: {
      open(w, p, x, d) { return { say: `내기는 제가 이겼네요! 금화 ${d.amt}닢이에요.`, ops: [["yes", "여기 있어요", `금화 ${d.amt}닢`], ["no", "지금은 없어요", ""]], def: "no" }; },
      end(w, p, x, d, c) { const k = c === "yes" ? payTo(p, x, d.amt) : 0; if (k >= d.amt) { coins(); adjust(x, p.id, 3); return { say: "다음 잔치 때도 한판 해요." }; } adjust(x, p.id, -8); return { say: "…내기는 내기인데요. 알겠어요." }; },
    },
    /* 나와 다시 지내고 싶어 하는 사람이 먼저 말을 건다 (주민의 꿈 '화해하기') */
    mend: {
      open(w, p, x) { return !x.dream || x.dream.id !== "mend" || x.dream.who !== p.id ? null : { say: x.traits.kindness > 0.6 ? "그때 일, 계속 마음에 걸렸어요. 우리 이제 그만 풀어요." : "…저기요. 언제까지 이렇게 지낼 거예요? 이제 그만 풀죠.", ops: [["yes", "그래요, 풀어요", ""], ["no", "아직은 어려워요", ""]], def: "no" }; },
      end(w, p, x, d, c) {
        if (c === "yes") { makeUp(w, x); return { say: "…다행이다. 다음에 밥 한번 먹어요.", text: `${jo(x.name, "과/와")} 화해했다.` }; }
        if (x.dream && x.dream.id === "mend") x.dream.told = w.day + 15; adjust(x, p.id, -3); return { say: "…알겠어요. 기다릴게요.", text: "아직 마음이 풀리지 않았다." };
      },
    },
    /* 아무도 하지 않던 일을 처음으로 해 보라고 한다 (engine.js emergeJobs · genesis · jobLife가 플레이어를 고른 날) */
    called: {
      open(w, p, x) {
        const c = p.called; if (!c) return null;
        const K = c.kind === "gen" ? A.KNOW(c.id) : null, wk = c.kind === "spec" ? A.CONTENT.works.find((q) => q.id === c.id) : null, J = K ? A.makeJobDef(w, K).job.name : wk ? A.specName(wk) : A.JOBS[c.id].name;
        return { say: K ? `${jo(K.name, "을/를")} 안다면서요? 찾는 사람이 많은데 할 사람이 없어요. 아예 그 일을 해 볼래요?` : wk ? `‘${wk.name}’ 실력이 소문났어요. 이제 그 일만 전문으로 해 볼래요?` : CALL_SAY[c.id] || `${J} 일을 할 사람이 없어요. 해 볼래요?`, ops: [["yes", "해 볼게요", `이 세계 최초의 ${jo(J, "이/가")} 된다`], ["no", "지금 하는 일이 좋아요", ""], ["wait", "생각해 볼게요", ""]], def: "wait" };
      },
      end(w, p, x, d, c) {
        if (c === "wait") { if (p.called) p.called.wait = w.day + 3; return { say: "그래요. 며칠 생각해 봐요." }; }
        const J0 = p.job, ok = A.answerCall(w, c === "yes"); if (c !== "yes") return { say: "그럼 다른 사람을 찾아볼게요." };
        if (!ok) return { say: "…벌써 하겠다는 사람이 나왔대요." };
        adjust(x, p.id, 5); storyTick(w); return { say: "잘 생각했어요! 사람들한테 말해 둘게요.", text: p.job !== J0 ? `이 세계 최초의 ${jo(JOBS[p.job].name, "이/가")} 되었다.` : "" };
      },
    },
    /* 나라를 세우겠다는 뜻에 왕이 보낸 대답 (주민이 뜻을 품었을 때와 같다: 보내 주거나, 붙잡거나, 흩는다) */
    verdict: {
      open(w, p, x) {
        const P = p.plea, H = w.towns[p.home]; if (!P) return null;
        const k = Object.values(w.nations).filter((N) => N.id === P.nid).map((N) => w.npcs[N.ruler ?? -1])[0];
        if (H.nation !== P.nid || !k || !k.alive || A.pleaMates(w, p).length < 1) { delete p.plea; return { say: "왕에게 보낸 말은 없던 일이 됐어요." }; }
        const who = k.title || k.name, G0 = A.pleaGift(w, p, k, P.give);
        if (P.how === "force") { const ev = A.answerPlea(w, p, "force"); return { say: ev && ev.kind === "broken_up" ? `${jo(who, "이/가")} 병사를 보내서 사람들을 흩어 놨어요. 몇은 겁을 먹고 돌아섰어요.` : `${jo(who, "이/가")} 병사를 보냈는데 우리가 막아 냈어요! 이제 우리 나라예요.` }; }
        if (P.how === "free") return { say: `${jo(who, "이/가")} 보내 주겠대요. 좋은 나라를 세우라고요.`, ops: [["go", "이제 시작이에요", "새 나라가 세워진다"], ["stay", "그냥 여기 남을래요", "꿈을 접는다"]], def: "go" };
        return { say: `${jo(who, "이/가")} 떠나지 말래요. ${G0 === "gold" ? `남아 주면 ${H.name} 곳간에 금화 ${A.HOLD_GOLD}닢을 보태겠대요.` : G0 === "office" ? `남아 주면 ${H.name} 촌장을 맡기겠대요.` : "조금만 더 믿어 달래요."}`, ops: [["go", "그래도 떠날래요", "새 나라가 세워진다"], ["stay", "그럼 남을게요", "꿈을 접는다"], ["wait", "생각해 볼게요", ""]], def: "wait" };
      },
      end(w, p, x, d, c) {
        const P = p.plea; if (P && c === "wait") P.wait = w.day + 3; if (!P || c === "wait") return { say: "그래요. 며칠 생각해 봐요." };
        const nm = P.name, ev = P.how === "free" && c === "go" ? A.answerPlea(w, p, "free") : A.answerPlea(w, p, "talk", P.give, c === "stay");
        if (c === "stay") return { say: "…잘 생각했어요. 다들 마음을 놓겠네요.", text: "새 나라의 꿈을 접었다." };
        return ev ? { say: "그럼 오늘부터 우리 나라예요!", text: `${w.towns[p.home].name}에 ‘${nm}’${jo(nm, "이/가").slice(nm.length)} 세워졌다.` } : { say: "그 일은 이미 끝났어요." };
      },
    },
    mind: {
      open(w, p, x, d) {
        const m = (p.mind || {})[d.k], side = m ? A.mindSide(m) : 0; if (!side || side === m.on) return null;
        const q = (f) => A.mindWord(p, d.k, f, side); return { say: q("ask"), ops: [["yes", q("yes"), ""], ["no", q("no"), ""], ["wait", "아직 잘 모르겠어요", ""]], def: "wait" };
      },
      end(w, p, x, d, c) {
        const m = (p.mind || {})[d.k], side = m ? A.mindSide(m) : 0; if (!side) return {}; m.asked = w.day;
        if (c === "wait") return { say: "그래요. 천천히 생각해 봐요." };
        if (c === "no") { m.s = m.on ? m.on * 40 : -side * 10; adjust(x, p.id, 2); return { say: "…그렇게 볼 수도 있겠네요." }; }
        A.settleMind(w, p, d.k, side); const o = ((x.mind || {})[d.k] || {}).on || 0; adjust(x, p.id, o === side ? 5 : o ? -1 : 2);
        return { say: o === side ? "저도 그래요. 우리 생각이 같네요." : o ? "저랑은 생각이 다르네요. 그래도 알겠어요." : "그럴 만하죠. 저라도 그랬을 거예요." };
      },
    },
    /* 왕위를 이어 달라고 한다 */
    throne: {
      open(w, p, x, d) {
        const N = (w.nations || {})[d.nid]; if (!N || !N.call || N.call.to !== p.id) return null;
        const cur = w.npcs[N.ruler ?? -1], word = rulerWord(N), T = A.seatOf(A.realmTowns(w, N)), why = { blood: `이제 ${p.name}님이 뒤를 이을 차례예요.`, fame: `다들 ${p.name}님을 추천해요.`, old: "이 나라는 가장 나이 많은 사람이 다스려요.", brave: "이 나라는 가장 용감한 사람이 다스려요.", kind: "이 나라는 가장 너그러운 사람이 다스려요.", rich: "이 나라는 가장 부유한 사람이 다스려요." }[N.call.how];
        return { say: `${cur ? `${jo(cur.name, "이/가")} ${cur.alive ? "자리에서 물러났어요" : "세상을 떠났어요"}. ` : ""}${why} ${jo(word, "이/가")} 되어 주실래요?${T && T.id !== p.home ? ` 집은 ${jo(T.name, "으로/로")} 옮기셔야 해요.` : ""}`, ops: [["yes", "제가 맡을게요", T && T.id !== p.home ? `집을 ${jo(T.name, "으로/로")} 옮긴다` : ""], ["no", "저는 못 하겠어요", ""]], def: "no" };
      },
      end(w, p, x, d, c) {
        const N = w.nations[d.nid]; if (!N) return {};
        if (!A.answerCrown(w, d.nid, c === "yes")) return { say: "…벌써 다른 사람이 자리를 이었대요." };
        if (c !== "yes") return { say: "…그래요. 다른 사람을 찾아볼게요." };
        adjust(x, p.id, 5); const h = herald(w, p.home); return { say: `다들 기다리고 있어요. 나랏일은 ${!h || h === x ? "저랑" : `${w.towns[p.home].name}의 ${jo(h.name, "과/와")}`} 의논하면 돼요.`, text: `${A.nationName(w, N.id)}의 ${jo(rulerWord(N), "이/가")} 되었다.` };
      },
    },
    /* 왕이 정할 일을 묻는다 */
    realm: { open: (w, p, x, d) => realmAsk(w, d), end: (w, p, x, d, c) => { const q = realmAsk(w, d); return q ? q.end(c) : { say: "그 일은 이미 끝났어요." }; } },
    /* 나라를 떠나게 해 달라고 한다 */
    plea: {
      open(w, p, x) { return !x.plea || !pleaTo(w, x) ? null : { say: pleaSay(w, x), ops: [...pleaOps(w, x), ["wait", "생각할 시간을 줘요", `${Math.max(1, A.ANSWER - (w.day - x.plea.day))}일 안에 답한다`]], def: "wait" }; },
      end(w, p, x, d, c) { return pleaAnswer(w, x, c); },
    },
    /* 갚겠다고 한 약속: 무엇을 돌려 달라고 하는지는 그 사람의 형편과 마음씨가 가른다 */
    promise: {
      open(w, p, x, d) {
        const pay = ["pay", "여기요, 갚을게요", `금화 ${d.amt}`], late = ["late", "조금만 더 기다려 줘요", ""], no = ["no", "그런 약속 한 적 없는데요", ""];
        if (d.L) return { say: `${jo(G.ITEMS[d.L.item].name, "을/를")} 구해 주기로 했잖아요. 이제 못 기다려요. 오늘은 빚을 갚아 주세요.`, ops: [pay, no], def: "no" };
        if (d.n >= 2) return { say: "기다려 달란 말만 벌써 몇 번째예요. 오늘은 답을 들어야겠어요.", ops: [pay, no], def: "no" };
        if (x.gold < 8 || x.hunger >= 2) return { say: "전에 신세 갚겠다고 했잖아요. 요즘 형편이 어려워서 그러는데, 지금 받을 수 있을까요?", ops: [pay, late, no], def: "late" };
        if (x.traits.kindness > 0.65) return { say: "그때 갚겠다던 거, 마음 쓰지 마요. 대신 어려운 사람을 보면 도와줘요.", ops: [["pass", "그럴게요", ""], ["pay", "그래도 갚을게요", `금화 ${d.amt}`]], def: "pass" };
        if (x.traits.greed > 0.6) { d.more = Math.ceil(d.amt * 1.5); return { say: `갚겠다던 약속, 안 잊었죠? 그새 이자가 붙어서 금화 ${d.more}닢이에요.`, ops: [["more", "달라는 대로 줄게요", `금화 ${d.more}`], ["pay", "받은 만큼만 갚을게요", `금화 ${d.amt}`], late, no], def: "late" }; }
        d.L = lackOf(w, x);
        return { say: `그때 신세 갚는다고 했죠? ${d.L.why} ${G.ITEMS[d.L.item].name} ${d.L.n}개만 구해 주면 그걸로 빚은 끝이에요.`, ops: [["work", "구해 올게요", "미션"], pay, no], def: "late" };
      },
      end(w, p, x, d, c) {
        if (c === "pass") {
          const y = w.residents(x.town, true).filter((z) => z.id !== x.id && z.id !== p.id && isAdult(z) && z.gold < 8).sort((a, b) => a.gold - b.gold)[0];
          adjust(x, p.id, 4); if (y) later(w, "passon", y.id, { by: x.id }, [2, 6]);
          return { say: "그거면 됐어요.", text: `${x.name} 대신 다른 이웃을 돕기로 했다.` };
        }
        if (c === "work" && fetchFor(w, x, d.L, 0)) { later(w, "promise", x.id, d, [8, 12]); return { say: "좋아요. 기다릴게요.", text: "신세를 일로 갚기로 했다." }; }   /* 그 부탁을 마치면 settle이 이 약속을 지운다 */
        if ((c === "pay" || c === "more") && p.gold >= 1) {
          const want = c === "more" ? d.more : d.amt, k = payTo(p, x, want);
          if (k < want) { d.amt = want - k; later(w, "promise", x.id, d, [4, 8]); return { say: "나머지는 다음에 줘요.", text: `가진 돈이 부족해 금화 ${k}닢만 갚았다.` }; }
          promiseKept(w, x); if (c === "pay" && d.more) adjust(x, p.id, -6);
          return { say: c === "pay" && d.more ? "…뭐, 그걸로 됐어요." : "잊지 않았네요. 고마워요.", text: `금화 ${k}닢을 갚았다.` };
        }
        if (c === "no") { adjust(x, p.id, -18); w.record("promise_broken", `${jo(p.name, "은/는")} ${x.name}에게 신세를 갚겠다던 약속을 저버렸다`, { actor: p.id, target: x.id, town: x.town, imp: 3, sent: -6, wr: 0.4 }); return { say: "…그런 사람인 줄 몰랐네요.", text: "약속을 저버렸다." }; }
        later(w, "promise", x.id, { ...d, n: (d.n || 0) + 1 }, [4, 8]); adjust(x, p.id, -3);
        return { say: "그래요. 조금만 더 기다릴게요.", text: "갚을 날을 미뤘다." };
      },
    },
    passon: {
      open(w, p, x, d) { const by = w.npcs[d.by]; if (x.gold >= 15) return null; return { say: `${jo(by ? by.name : "이웃", "이/가")} 당신을 찾아가 보라고 했어요. 요즘 형편이 빠듯해서요. 조금만 도와줄 수 있어요?`, ops: [["give", "이거라도 받아요", "금화 5"], ["work", "대신 일을 도와줄게요", "두 시간"], ["no", "나도 여유가 없어요", ""]], def: "no" }; },
      end(w, p, x, d, c) {
        const by = w.npcs[d.by];
        if (c === "no" || (c === "give" && p.gold < 1)) { adjust(x, p.id, -3); return { say: NO_FACE(x), text: "돕지 못했다." }; }
        if (c === "work") return { say: "정말요? 그럼 우리 집 앞에서 같이 해요.", aid: { act: "work", by: d.by } }; payTo(p, x, 5);
        adjust(x, p.id, 16); if (by) adjust(by, p.id, 8);
        w.record("help", `${jo(p.name, "이/가")} 형편이 어려운 ${jo(x.name, "을/를")} 도왔다`, { actor: p.id, target: x.id, town: x.town, imp: 2, sent: 5, wr: 0.2 });
        return { say: "정말 고마워요. 이 은혜는 꼭 갚을게요.", text: "금화 5닢을 나눠 주었다." };
      },
    },
    /* 거절한 부탁: 누가 대신 해 주었거나, 아직 못 구했거나, 서운해한다 */
    refused: {
      open(w, p, x, d) {
        const y = w.residents(x.town, true).find((z) => z.id !== x.id && z.id !== p.id && isAdult(z) && z.traits.kindness > 0.55 && opinion(z, x.id) >= 10), m = d.m;
        if (y && w.rng.next() < 0.45) { adjust(x, y.id, 6); return { say: `지난번 부탁한 일은 ${jo(y.name, "이/가")} 해 줬어요. 이제 괜찮아요.` }; }
        if (["greedy", "proud"].includes(tone(x)) || opinion(x, p.id) < 5) { adjust(x, p.id, -3); return { say: "그날은 많이 바빴나 봐요." }; }
        if (!m || w.rng.next() < 0.3) return null;
        if (m.to !== undefined && !(w.npcs[m.to] || {}).alive) return null;
        m.reward = canPay(x, (m.reward || 5) * 1.4);
        return { say: `지난번 그 일이요, 아직 해 줄 사람을 못 찾았어요. ${m.item ? `${G.ITEMS[m.item].name} ${m.n}개예요. ` : ""}${payWord(m.reward)}`, ops: [["yes", "이번엔 해 볼게요", "미션"], ["no", "미안해요, 이번에도 어려워요", ""]], def: "no" };
      },
      end(w, p, x, d, c) { if (c === "yes" && addMission(w, { ...d.m, from: x.id })) { adjust(x, p.id, 4); return { say: "고마워요. 정말 급했어요.", text: "부탁을 맡았다." }; } adjust(x, p.id, -5); return { say: NO_FACE(x), text: "이번에도 거절했다." }; },
    },
    /* 해 준 일: 더 큰 부탁 · 아는 사람 소개 · 만든 것 · 저녁 초대 · 일 가르쳐 주기 · 먼 데 심부름. 무엇이 올지는 그 사람의 처지가 가른다 */
    done: {
      open(w, p, x, d) {
        const same = x.town === p.town, wt = [], add = (v, f) => wt.push([f, v]), v = valueOf(x), step = d.step || 0, folk = w.residents(x.town, true).filter((z) => z.id !== x.id && z.id !== p.id && isAdult(z)), has = "지난번엔 고마웠어요. ";
        add(0.9, () => null);
        if (step < 3) add(1 + (A.illOf(x) || shortOf(w, x) ? 1 : 0), () => { d.sub = "big"; d.L = lackOf(w, x); d.L.n = Math.min(8, d.L.n + step + 1); d.r = canPay(x, G.ITEMS[d.L.item].sell * d.L.n * (1.7 + step * 0.2) + 6);
          return { say: `${has}하나 더 부탁해도 될까요? ${d.L.why} 이번엔 ${G.ITEMS[d.L.item].name} ${d.L.n}개예요. ${payWord(d.r)}`, ops: [["yes", "맡겨 줘요", "미션"], ["no", "이번엔 어려워요", ""]], def: "no" }; });
        const y = folk.filter((z) => opinion(x, z.id) >= 15 && opinion(z, p.id) > -10 && (A.illOf(z) || shortOf(w, z) || z.hunger >= 2))[0];
        if (y) add(1.2, () => { d.sub = "intro"; d.y = y.id; d.L = lackOf(w, y); d.r = canPay(y, G.ITEMS[d.L.item].sell * d.L.n * 1.6 + 5); return { say: `${has}제 친구 ${y.name}도 도움이 필요하대요. ${G.ITEMS[d.L.item].name} ${d.L.n}개면 된다는데, 한번 들러 줄래요?`, ops: [["yes", "가 볼게요", "미션"], ["no", "지금은 바빠요", ""]], def: "no" }; });
        const g = thanksGift(w, x);
        if (g) add(0.5 + x.traits.kindness * 0.8, () => { d.sub = "gift"; d.g = g; return { say: `${has}${A.worksOf(x.job).some((k) => k.gives && k.gives[g]) ? "제가 만든 거예요. " : ""}이 ${G.ITEMS[g].name} 받아 줘요.`, ops: [["yes", "잘 쓸게요", G.ITEMS[g].name], ["no", "마음만 받을게요", ""]], def: "yes" }; });
        if (same && isAdult(p) && opinion(x, p.id) >= 20 && G.houseOfNpc(x).hid && G.hour(w) < 18) add(0.4 + (v === "harmony" ? 0.7 : 0.1), () => { d.sub = "dinner"; return { say: `${has}오늘 저녁 우리 집에서 같이 먹어요. 6시쯤이면 돼요.`, ops: [["yes", "꼭 갈게요", "저녁 6시~10시"], ["no", "오늘은 어려워요", ""]], def: "no" }; });
        const sk = (A.worksOf(x.job).find((k) => k.skill) || {}).skill;
        if (same && sk && step >= 1) add(0.4 + (["craft", "lore"].includes(v) ? 0.8 : 0), () => { d.sub = "teach"; d.sk = sk; return { say: `${has}보답으로 제 일을 좀 가르쳐 줄까요? 한 시간이면 돼요.`, ops: [["yes", "배우고 싶어요", `${(A.KNOW(sk) || {}).name || "기술"} · 한 시간`], ["no", "괜찮아요", ""]], def: "no" }; });
        const z = Object.entries(x.rel).map(([k, r]) => [w.npcs[+k], r]).filter(([q, r]) => q && q.alive && !q.at_war && r >= 40 && q.town !== x.town && q.id !== p.id && w.towns[q.town] && !w.towns[q.town].fallen).sort((a, b) => b[1] - a[1])[0];
        if (z) add(0.9, () => { d.sub = "send"; d.y = z[0].id; d.r = canPay(x, 14); return { say: `${has}${w.towns[z[0].town].name}에 사는 ${z[0].name}에게 보낼 꾸러미가 있어요. 그쪽에 갈 일이 있으면 맡아 줄래요? ${payWord(d.r)}`, ops: [["yes", "맡을게요", "미션"], ["no", "그쪽엔 갈 일이 없어요", ""]], def: "no" }; });
        const f = w.rng.choices(wt.map(([q]) => q), wt.map(([, q]) => q));
        return f();
      },
      end(w, p, x, d, c) {
        const step = (d.step || 0) + 1;
        if (c !== "yes") { if (d.sub === "gift") adjust(x, p.id, 4); else if (d.sub === "big") adjust(x, p.id, -2); return { say: d.sub === "gift" ? "그럼 다음에 밥이라도 살게요." : "그래요. 다음에 봐요.", text: d.sub === "gift" ? "마음만 받았다." : "다음으로 미뤘다." }; }
        if (d.sub === "big") return fetchFor(w, x, d.L, d.r, step) ? { say: "역시 믿을 만해요.", text: "새 부탁을 맡았다." } : { say: "할 일이 많아 보이네요. 다음에 부탁할게요.", text: "이미 맡은 일이 너무 많다." };
        if (d.sub === "intro") { const y = w.npcs[d.y]; if (!y || !y.alive || !fetchFor(w, y, d.L, d.r, step)) return { say: "지금은 어렵겠네요.", text: "맡지 못했다." }; adjust(y, p.id, 5); return { say: "고마워요. 전해 둘게요.", text: `${y.name}의 부탁을 맡았다.` }; }
        if (d.sub === "gift") { const st = (w.towns[x.town] || {}).stock || {}; if (st[d.g] > 0) st[d.g]--; G.give(w, d.g, 1, `${x.name}의 선물`); return { say: "마음에 들면 좋겠네요.", text: `${jo(G.ITEMS[d.g].name, "을/를")} 받았다.` }; }
        if (d.sub === "dinner") { invite(w, x, 18, 22); adjust(x, p.id, 3); return { say: "기다릴게요!", text: "저녁 초대를 받았다." }; }
        if (d.sub === "teach") return { say: "그럼 잘 봐요.", aid: { act: "teach", sk: d.sk } };
        return addMission(w, { type: "parcel", to: d.y, from: x.id, what: "꾸러미", reward: d.r, step }) ? { say: "조심히 다녀와요.", text: "꾸러미를 맡았다." } : { say: "할 일이 많아 보이네요. 다음에요.", text: "이미 맡은 일이 너무 많다." };
      },
    },
    /* 전해 준 안부: 받은 사람이 그 사람을 어떻게 여기느냐에 따라 답장 · 찾아감 · 절연 */
    reply: {
      open(w, p, x, d) {
        const o = w.npcs[d.from]; if (!o) return null;
        if (!o.alive) return { say: `${o.name} 소식 들었어요. 그때 안부라도 전해 들어서 다행이에요.` };
        if (opinion(x, o.id) < 0) return { say: `${o.name}에게 이 말 좀 전해 줘요. 이제 연락하지 말라고요.`, ops: [["tell", "그대로 전할게요", ""], ["soft", "좋게 말해 둘게요", ""], ["no", "그 말은 못 전하겠어요", ""]], def: "no" };
        if (w.rng.next() < 0.35) return null;
        d.r = canPay(x, 10); return { say: `${o.name}에게 답장을 썼어요. 돌아가는 길에 전해 줄래요? ${payWord(d.r)}`, ops: [["yes", "전해 줄게요", "미션"], ["no", "당분간 갈 일이 없어요", ""]], def: "no" };
      },
      end(w, p, x, d, c) {
        const o = w.npcs[d.from];
        if (c === "yes" && addMission(w, { type: "parcel", to: d.from, from: x.id, what: "답장", reward: d.r })) return { say: "고마워요. 많이 기다릴 거예요.", text: "답장을 맡았다." };
        if (c === "tell") { adjust(o, x.id, -15); return { say: "그거면 돼요.", text: `${o.name}에게 그 말을 그대로 전했다.` }; }
        if (c === "soft") { adjust(o, x.id, 4); adjust(o, p.id, 2); return { say: "…마음대로 해요.", text: `${o.name}에게는 잘 지내더라고만 했다.` }; }
        return { say: "그럼 할 수 없죠.", text: "사양했다." };
      },
    },
    /* 내가 때려눕힌 사람: 용감하면 다시 붙자 하고, 무던하면 제 잘못을 돌아보고, 나머지는 피한다 */
    grudge: {
      open(w, p, x, d) {
        if (x.jail > 0) return "wait";
        if (x.traits.kindness > 0.6) { adjust(x, p.id, 10); return { say: "맞고 나서 생각해 봤어요. 그 일은 제가 잘못했어요." }; }
        if (x.traits.bravery < 0.5) { adjust(x, p.id, -3); return { say: "가까이 오지 마요…" }; }
        return { say: "지난번엔 잘도 때렸겠다. 오늘은 끝을 보자.", ops: [["fight", "좋아, 붙자", "일대일", 1], ["sorry", "그땐 내가 심했어요", "금화 5"], ["no", "상대하지 않는다", ""]], def: "no" };
      },
      end(w, p, x, d, c) {
        if (c === "fight") return { say: "그래, 그래야지. 이리 나와.", bout: { why: "grudge" } };
        if (c === "sorry") { const k = payTo(p, x, 5); adjust(x, p.id, 14); return { say: "…약값은 받아 두지.", text: k ? `약값으로 금화 ${k}닢을 건네며 사과했다.` : "고개 숙여 사과했다." }; }
        adjust(x, p.id, -6); return { say: "겁이 났나 보지?", text: "대꾸하지 않았다." };
      },
    },
    /* 내 신고 · 체포로 갇혔던 사람이 풀려난 뒤 */
    freed: {
      open(w, p, x, d) {
        if (x.jail > 0) return "wait";
        if (x.traits.kindness + (1 - x.traits.greed) * 0.4 > 0.75) return { say: "갇혀 있는 동안 많이 생각했어요. 다시 시작하고 싶은데, 사람들이 말도 안 섞어 줘요. 제 편을 좀 들어 줄래요?", ops: [["yes", "그럴게요", ""], ["no", "아직은 못 믿겠어요", ""]], def: "no" };
        if (x.traits.bravery < 0.45) return { say: "…저 이제 착실하게 살아요. 진짜예요." };
        return { say: "당신 때문에 며칠을 갇혀 있었는지 알아?", ops: [["fight", "불만 있으면 덤벼", "일대일", 1], ["stand", "죗값을 치른 거예요", ""], ["sorry", "이걸로 다시 시작해요", "금화 5"]], def: "stand" };
      },
      end(w, p, x, d, c) {
        if (c === "yes") { for (const z of w.residents(x.town, true)) if (z.id !== x.id && z.id !== p.id && opinion(z, x.id) < 10) adjust(z, x.id, 3 + Math.max(0, opinion(z, p.id)) / 10); adjust(x, p.id, 18); later(w, "vouched", x.id, { since: w.day }, [10, 20]); return { say: "실망시키지 않을게요.", text: `사람들에게 ${jo(x.name, "을/를")} 좋게 말해 주었다.` }; }
        if (c === "fight") return { say: "말 잘했다. 나와.", bout: { why: "grudge" } };
        if (c === "sorry") { const k = payTo(p, x, 5); adjust(x, p.id, 12); return { say: "…고맙단 말은 안 해.", text: k ? `금화 ${k}닢을 쥐여 주었다.` : "손을 내밀었다." }; }
        adjust(x, p.id, -4); return { say: c === "no" ? "그렇겠죠…" : "두고 보자고.", text: c === "no" ? "거리를 두기로 했다." : "물러서지 않았다." };
      },
    },
    vouched: {
      open(w, p, x, d) {
        const again = w.events.some((e) => e && e.actor === x.id && e.day > d.since && ["theft", "caught", "assault", "murder", "revenge"].includes(e.kind));
        if (again) { p.fame = Math.max(0, p.fame - 1); for (const z of w.residents(x.town, true)) if (z.id !== p.id && z.id !== x.id) adjust(z, p.id, -2); return { say: "미안해요. 편들어 준 보람도 없이 또 그랬어요…" }; }
        return { say: "덕분에 이제 인사해 주는 사람도 생겼어요. 얼마 안 되지만 받아 줘요.", ops: [["yes", "고마워요", ""], ["no", "당신이 해낸 거예요", ""]], def: "no" };
      },
      end(w, p, x, d, c) { p.fame += 1; if (c === "yes") { const k = payTo(x, p, canPay(x, 8)); return { say: "이제 빚은 없는 거예요.", text: k ? `금화 ${k}닢을 받았다.` : "악수를 나눴다." }; } adjust(x, p.id, 8); return { say: "…그 말, 오래 기억할게요.", text: "어깨를 두드려 주었다." }; },
    },
    /* 맡고서 하지 않은 일 */
    gaveup: {
      open(w, p, x, d) {
        if (x.traits.kindness > 0.65) return { say: "그 일은 신경 쓰지 마요. 어떻게든 됐어요." };
        return { say: `맡아 준다던 일은 어떻게 됐어요? 기다리고 있었는데요.`, ops: [["again", "다시 해 볼게요", "미션"], ["pay", "이걸로 사람을 써요", "금화 5"], ["sorry", "미안해요, 못 하겠어요", ""]], def: "sorry" };
      },
      end(w, p, x, d, c) {
        if (c === "again" && addMission(w, { ...d.m, from: x.id })) { adjust(x, p.id, 4); return { say: "이번엔 부탁해요.", text: "그 일을 다시 맡았다." }; }
        if (c === "pay" && p.gold >= 1) { const k = payTo(p, x, 5); adjust(x, p.id, 5); return { say: "뭘 이렇게까지… 알겠어요.", text: `금화 ${k}닢을 건넸다.` }; }
        adjust(x, p.id, -4); return { say: "못 할 것 같으면 처음부터 말해 주지 그랬어요.", text: "사과했다." };
      },
    },
    /* 바람맞힌 약속 · 지킨 약속 */
    stood: {
      open(w, p, x, d) {
        const t = tone(x); if (t === "shy") return { say: "그날… 오래 기다렸어요." };
        return { say: t === "warm" ? `${APPT_WORD[d.act] || "약속"} 하기로 한 날 안 와서 걱정했어요. 무슨 일 있었어요?` : "그날 한참 기다리다 돌아갔어요. 너무한 거 아니에요?", ops: [["again", "미안해요, 다시 약속해요", "약속"], ["sorry", "미안해요, 깜빡했어요", ""], ["no", "그럴 수도 있죠", ""]], def: "no" };
      },
      end(w, p, x, d, c) {
        const ap = c === "again" ? A.makeAppt(w, x, p, { act: d.act, day: w.day + w.rng.randint(1, 2) }) : null;
        if (ap) { apptMission(w, x, ap); adjust(x, p.id, 7); return { say: `${A.apptWhen(w, ap)}예요. 이번엔 꼭 와요.`, text: "다시 약속을 잡았다." }; }
        if (c === "no") { adjust(x, p.id, -8); return { say: "…다음부턴 약속하지 말죠.", text: "사과하지 않았다." }; }
        adjust(x, p.id, 4); return { say: "다음엔 미리 말해 줘요.", text: "사과했다." };
      },
    },
    kept: {
      open(w, p, x, d) {
        if (w.rng.next() < 0.45 || pendingAppt(w, x) || x.town !== p.town) return null;
        d.next = pick(w, ACTS.filter((a) => a !== d.act)); d.day = w.day + w.rng.randint(1, 2);
        return { say: `지난번 ${jo(APPT_WORD[d.act] || "약속", "이/가")} 즐거웠어요. 이번엔 ${APPT_WORD[d.next]} 어때요? ${d.day === w.day + 1 ? "내일" : "모레"}요.`, ops: [["yes", "좋아요, 갈게요", "약속"], ["no", "그날은 어려워요", ""]], def: "no" };
      },
      end(w, p, x, d, c) { const ap = c === "yes" ? A.makeAppt(w, x, p, { act: d.next, day: Math.max(w.day + 1, d.day) }) : null; if (ap) { apptMission(w, x, ap); return { say: `${A.apptWhen(w, ap)}예요. 잊지 마요!`, text: "새 약속을 잡았다." }; } return { say: "아쉽네요. 다음에 해요.", text: "다음으로 미뤘다." }; },
    },
    /* 잔칫날 겨룬 사람: 분해하거나 비결을 묻는다. 내기를 걸면 다음 잔치 그 종목에서 갈린다 */
    rival: {
      open(w, p, x, d) {
        const g = A.GAMES[d.kind], hot = x.traits.bravery > 0.55 || x.traits.greed > 0.7, bet = ["bet", "다음 잔치 때 내기해요", "금화 5"], no = ["no", "그날은 즐거웠어요", ""];
        if (d.won) return hot ? { say: `잔칫날 ${g} 말이에요, 분해서 잠이 안 와요. 다음엔 제가 이겨요.`, ops: [bet, ["teach", "요령을 알려 줄게요", ""], no], def: "no" } : { say: `잔칫날 ${g}, 정말 잘하던데요. 누구한테 배웠어요?`, ops: [["teach", "요령을 알려 줄게요", ""], no], def: "no" };
        return hot ? { say: `잔칫날 ${g}, 아까웠죠? 한 번 더 붙어도 제가 이길걸요.`, ops: [bet, ["ask", "비결이 뭐예요?", ""], no], def: "no" } : { say: `잔칫날 ${g}, 조금만 더 하면 저를 이기겠던데요.`, ops: [["ask", "비결이 뭐예요?", ""], no], def: "no" };
      },
      end(w, p, x, d, c) {
        const e = EX(w);
        if (c === "bet") { e.fairBet = { who: x.id, kind: d.kind, amt: 5, day: w.day }; adjust(x, p.id, 4); return { say: "좋아요. 도망가기 없기예요!", text: `다음 잔치 ${A.GAMES[d.kind]}에 금화 5닢을 걸었다.` }; }
        if (c === "teach") { adjust(x, p.id, 9); return { say: "그렇게 하는 거였군요. 고마워요!", text: "요령을 알려 주었다." }; }
        if (c === "ask") { (e.fairTip = e.fairTip || {})[d.kind] = w.day; adjust(x, p.id, 5); return { say: { bow: "시위를 다 당기면 바로 놔요. 오래 끌면 팔이 떨려요.", arm: "상대가 숨을 내쉴 때 확 밀어요. 무작정 힘만 쓰면 오히려 밀려요.", song: "손보다 발로 박자를 세요.", cook: "맛보는 사람이 뭘 좋아하는지부터 알아봐요.", fish: "큰 놈은 먼 데 있어요. 힘껏 던져요." }[d.kind], text: "비결을 들었다." }; }
        adjust(x, p.id, 2); return { say: "저도요. 다음 잔치 때 또 봐요.", text: "웃으며 헤어졌다." };
      },
    },
    /* 용서한 도둑 · 습격자 */
    forgiven: {
      open(w, p, x, d) {
        if (d.amt && x.gold >= d.amt + 5 && x.traits.kindness > 0.35) return { say: "그때 훔친 돈이에요. 늦었지만 받아 줘요.", ops: [["take", "잘 돌려줬어요", `금화 ${d.amt}`], ["keep", "그냥 써요", ""]], def: "take" };
        if (x.gold < 8) return { say: "그땐 굶고 있었어요. 할 수 있는 일이 있으면 뭐라도 시켜 줘요.", ops: [["give", "이걸로 뭐라도 먹어요", "금화 5"], ["word", "사람들에게 말해 볼게요", ""], ["no", "이만 가 봐요", ""]], def: "no" };
        return x.traits.kindness > 0.45 ? { say: "그날 용서해 준 거, 안 잊었어요." } : null;
      },
      end(w, p, x, d, c) {
        if (c === "take") { const k = payTo(x, p, d.amt); adjust(x, p.id, 6); return { say: "이제야 발 뻗고 자겠네요.", text: `금화 ${k}닢을 돌려받았다.` }; }
        if (c === "keep") { adjust(x, p.id, 16); p.fame += 1; return { say: "…평생 못 잊을 거예요.", text: "돈을 받지 않았다." }; }
        if (c === "give") { payTo(p, x, 5); adjust(x, p.id, 14); return { say: "이 신세는 꼭 갚을게요.", text: "금화 5닢을 쥐여 주었다." }; }
        if (c === "word") { for (const z of w.residents(x.town, true)) if (z.id !== p.id && z.id !== x.id && opinion(z, p.id) >= 10) adjust(z, x.id, 6); adjust(x, p.id, 9); return { say: "그래 주면 정말 고맙죠.", text: `이웃들에게 ${jo(x.name, "을/를")} 부탁했다.` }; }
        adjust(x, p.id, -4); return { say: NO_FACE(x), text: "돌려보냈다." };
      },
    },
    /* 결투가 끝난 뒤: 진 사람은 다시 붙자거나 비결을 묻고, 이긴 사람은 다친 데를 묻거나 뽐낸다 */
    bout: {
      open(w, p, x, d) {
        if (!d.won) return { say: x.traits.kindness > 0.5 ? "다친 데는 좀 어때요? 다음엔 살살 할게요." : "요즘도 연습해요? 그 정도로는 멀었어요." };
        if (x.traits.bravery > 0.5 && d.n < 4) return { say: d.n < 2 ? "그동안 연습 좀 했어요. 다시 한번 붙죠." : "이번에야말로 이길 거예요. 나와요.", ops: [["fight", "좋아요, 나와요", "일대일", 1], ["teach", "허점을 알려 준다", "한 시간"], ["no", "오늘은 됐어요", ""]], def: "no" };
        return { say: x.traits.kindness > 0.5 ? "지고 나니 속이 다 시원하네요. 이제 앙금 없는 거예요." : "…길 좀 비켜 줘요." };
      },
      end(w, p, x, d, c) {
        if (c === "fight") return { say: "이번엔 다를 거예요.", bout: { why: "rematch" } };
        if (c === "teach") return { say: "…한번 들어나 보죠.", aid: { act: "spar" } };
        adjust(x, p.id, -2); return { say: "도망가지 마요. 언젠간 꼭 이길 거예요.", text: "다음으로 미뤘다." };
      },
    },
    newcomer: {
      open(w, p, x, d) { return { say: `나 기억해요? ${/산적/.test(d.how) ? "그 길목에서 봤죠. 이제 그 짓은 그만뒀어요." : "길에서 도와줬잖아요."} 이 마을에서 살아 보려고요.`, ops: [["intro", "이웃들에게 소개해 줄게요", "한 시간"], ["hi", "잘 왔어요", ""], ["watch", "지켜볼 거예요", ""]], def: "hi" }; },
      end(w, p, x, d, c) {
        if (c === "intro") return { say: "그래 주면 고맙죠.", aid: { act: "intro" } };
        adjust(x, p.id, c === "hi" ? 8 : -5); return { say: c === "hi" ? "잘 부탁해요." : "…그럴 만하죠.", text: c === "hi" ? "반갑게 맞았다." : "거리를 두기로 했다." };
      },
    },
    /* 주운 돈주머니를 챙겼다: 주인이 찾아다닌다 */
    purse: {
      open(w, p, x, d) { return { say: `혹시 길에서 돈주머니 못 봤어요? 금화 ${d.amt}닢이 들었는데, 며칠째 찾고 있어요.`, ops: [["back", "사실 내가 주웠어요", `금화 ${d.amt}`], ["lie", "못 봤어요", ""]], def: "lie" }; },
      end(w, p, x, d, c) {
        if (c === "back") { const k = payTo(p, x, d.amt); adjust(x, p.id, k >= d.amt ? 6 : -4); return { say: k >= d.amt ? "…늦게라도 말해 줘서 고마워요." : "나머지는요?", text: `금화 ${k}닢을 돌려주었다.` }; }
        if (w.rng.next() < 0.35) { adjust(x, p.id, -20); p.fame = Math.max(0, p.fame - 1); w.record("purse_kept", `${jo(p.name, "이/가")} ${x.name}의 돈주머니를 주워 챙기고 모른 척했다`, { actor: p.id, target: x.id, town: x.town, imp: 3, sent: -7, wr: 0.5 }); return { say: "이상하네요. 당신이 줍는 걸 봤다는 사람이 있던데.", text: "거짓말이 들통났다." }; }
        return { say: "그래요… 보면 꼭 알려 줘요.", text: "모른 척했다." };
      },
    },
  };

  // ---------------------------------------------------------------- 길 위의 일 (docs/DIVERSITY.md E7 · E10)
  const foodsOf = (w) => Object.keys(EX(w).inv).filter((id) => EX(w).inv[id] > 0 && G.ITEMS[id] && G.ITEMS[id].food).sort((a, b) => G.ITEMS[a].sell - G.ITEMS[b].sell);
  const foodCount = (w) => foodsOf(w).reduce((s, id) => s + EX(w).inv[id], 0);
  function giveFood(w, n) { const out = {}; for (const id of foodsOf(w)) { const k = Math.min(n, EX(w).inv[id]); if (!k) break; G.take(w, id, k); out[id] = k; n -= k; } return Object.entries(out).map(([id, k]) => `${G.ITEMS[id].name} ${k}개`).join(", "); }
  const toOut = (w, n) => { const p = w.player, k = clamp(Math.round(n), 0, Math.max(0, Math.floor(p.gold))); p.gold -= k; A.outsideOf(w).gold += k; return k; };
  const warOn = (w) => !!(w.war.active || w.natWar);
  /** 그 떼의 사정: 굶주림(먹은 지 오래거나 겨울) · 탈영병(전쟁 중) · 욕심. 같은 떼는 늘 같은 말을 한다 */
  function bandMood(w, town) {
    const ev = w.events.filter((e) => e && e.kind === "bandits" && e.town === town).pop(), h = ev ? ev.id % 10 : 0;
    if (warOn(w) && h < 5) return "deserter";
    return (A.bandHunger(w)[town] ?? 0) >= 4 || w.season === "겨울" ? "hungry" : "greedy";
  }
  const BAND_SAY = { hungry: "“며칠을 굶었다. 가진 걸 내놔.”", greedy: "“이 길은 우리 길이다. 지나가려면 통행료를 내.”", deserter: "“우리도 한때 병사였다. 돌아갈 데가 없을 뿐이야. 가진 걸 두고 가.”" };
  /** 산적이 길을 막았다: 칼을 뽑기 전에 고른다. where: road(걷다가) · coach(마차) */
  function parley(w, town, where = "road") {
    const p = w.player, mood = bandMood(w, town), toll = clamp(Math.round(p.gold * (mood === "greedy" ? 0.3 : 0.2)), 3, 60), coach = where === "coach";
    if (!coach) G.holdFight(w, true);
    if (p.fame >= 15 && w.rng.next() < Math.min(0.6, (p.fame - 10) / 80)) {   /* 이름난 사람은 알아본다 */
      if (!coach) G.sendOff(w);
      w.record("bandits_beaten", `산적 떼가 ${jo(p.name, "을/를")} 알아보고 길목을 떠났다`, { actor: p.id, town, imp: 3, wr: 0.4 }); onBandits(w, town);
      G.log(w, `“${p.name}…? 가자. 저 사람은 건드리지 마.” 산적들이 물러갔다.`, "good"); return;
    }
    const ch = [];
    if (p.gold >= toll) ch.push(C("toll", "통행료를 낸다", `금화 ${toll}`));
    ch.push(C("talk", "말로 설득한다", mood === "deserter" ? "돌아갈 곳을 이야기한다" : "무기를 내려놓게 한다"));
    if (foodCount(w) >= 3) ch.push(C("food", "음식 3개를 나눠 준다", ""));
    ch.push(coach ? C("dash", "마부에게 달리라고 한다", "") : C("run", "도망친다", ""));
    ch.push(coach ? C("give", "가진 것을 내준다", "") : C("fight", "싸운다", ""));
    addEp(w, { kind: "bandits", block: true, title: coach ? "산적이 마차를 세웠다" : "산적이 길을 막았다", text: BAND_SAY[mood], choices: ch, def: coach ? "give" : "fight", data: { town, mood, toll, coach } });
  }
  /** 바깥에서 온 사람이 마을에 눌러산다. kind: 그 뒤에 할 말(THREADS) */
  function moveIn(w, c) {
    const T = w.towns[c.town]; if (!T || T.fallen) return;
    const n = w.spawn(c.town, c.job ? { job: c.job } : {}); A.outsideOf(w).gold -= n.gold;
    w.record("arrival", `${c.how} ${jo(n.name, "이/가")} ${T.name}에 정착했다`, { actor: n.id, target: w.player.id, town: c.town, imp: 3, wr: 0.2 });
    adjust(n, w.player.id, 25); later(w, "newcomer", n.id, { how: c.how }, [1, 3]);
  }
  /** 며칠 뒤에 드러나는 길 위의 일 */
  function comersDawn(w) {
    const e = EX(w), L = e.comers || []; if (!L.length) return;
    for (const c of L.filter((q) => q.day <= w.day)) {
      if (c.note) { if (c.fame) w.player.fame = Math.max(0, w.player.fame + c.fame); if (w.towns[c.town] && !w.towns[c.town].fallen) w.record("road_news", c.note, { town: c.town, target: w.player.id, imp: 2, wr: 0.2 }); } else moveIn(w, c);
    }
    e.comers = L.filter((q) => q.day > w.day);
  }
  const soon = (w, c, a, b) => { const e = EX(w); (e.comers = e.comers || []).push({ day: w.day + w.rng.randint(a, b), ...c }); };
  const nearestTown = (w) => Object.keys(G.TOWN_POS).filter((t) => w.towns[t] && !w.towns[t].fallen).sort((a, b) => Math.hypot(G.TOWN_POS[a][0] - w.ppos.x, G.TOWN_POS[a][1] - w.ppos.y) - Math.hypot(G.TOWN_POS[b][0] - w.ppos.x, G.TOWN_POS[b][1] - w.ppos.y))[0];
  EP.bandits = function (w, p, x, ep, c) {
    const { town, mood, toll, coach } = ep.data, T = w.towns[town], away = () => { if (!coach) G.sendOff(w); };
    const begin = () => { if (coach) { const k = toOut(w, p.gold * 0.25); w.record("bandits_robbed", `${T.name} 가는 길에서 산적이 마차를 털었다`, { target: p.id, town, imp: 3, wr: 0.4 }); return `산적에게 금화 ${k}닢을 빼앗겼다.`; } if (G.fight) G.holdFight(w, false); else G.startFight(w, "bandit"); return null; };
    if (c === "toll") { const k = toOut(w, toll); away(); w.record("bandits_robbed", `${T.name} 근처 길목에서 산적이 여행자에게 통행료를 뜯어냈다`, { target: p.id, town, imp: 2, wr: 0.3 }); return `금화 ${k}닢을 내고 지나갔다.`; }
    if (c === "food") {
      const what = giveFood(w, 3); if (mood === "greedy" && w.rng.next() < 0.5) return `${jo(what, "을/를")} 내밀었지만 산적은 코웃음을 쳤다. ${begin() || ""}`;
      away(); w.record("bandits_fed", `${jo(p.name, "이/가")} ${T.name} 길목에서 굶주린 산적에게 먹을 것을 나눠 주었다`, { actor: p.id, town, imp: 3, wr: 0.4 });
      if (mood !== "greedy" && w.rng.next() < 0.5) soon(w, { town, job: pick(w, ["farmer", "builder", "guard"]), how: "길목에서 산적질을 하던" }, 3, 9);
      return `${jo(what, "을/를")} 나눠 주자 산적들이 말없이 물러갔다.`;
    }
    if (c === "talk") {
      const good = w.rng.next() < clamp(0.28 + p.fame * 0.012 + (p.traits ? p.traits.kindness * 0.15 : 0) + { deserter: 0.22, hungry: 0.02, greedy: -0.08 }[mood], 0.1, 0.85);
      if (!good) return `말이 통하지 않았다. ${begin() || ""}`;
      away(); w.record("bandits_beaten", `${jo(p.name, "이/가")} ${T.name} 길목의 산적을 말로 돌려보냈다`, { actor: p.id, town, imp: 4, wr: 0.6 }); p.fame += 2; onBandits(w, town);
      if (w.rng.next() < (mood === "deserter" ? 0.75 : 0.3)) soon(w, { town, job: mood === "deserter" ? "guard" : null, how: mood === "deserter" ? "전쟁터에서 도망쳐 산적이 되었던" : "길목에서 산적질을 하던" }, 3, 9);
      return "한참을 이야기하자 산적들이 칼을 거두고 길을 떠났다.";
    }
    if (c === "dash") { if (w.rng.next() < 0.5) return "마차가 흙먼지를 날리며 산적 사이를 빠져나갔다."; return `바퀴가 돌부리에 걸렸다. ${begin()}`; }
    if (c === "run") { begin(); if (G.fight) for (const f of G.fight.foes) { f.frozen = 1.6; f.cd = 3; } return "뒤돌아 도망쳤다."; }   /* 한 걸음 먼저 뛴다. 멀어지면 따돌린다 (game.js "fled") */
    return begin();
  };
  /** 결투가 끝났다: how won · down · time · fled */
  function boutEnd(w, x, how, why) {
    const p = w.player, won = how === "won";
    if (how === "fled") { adjust(x, p.id, -4); return `${x.name}에게서 도망쳤다.`; }
    if (how === "time") { adjust(x, p.id, 4); return `${jo(x.name, "과/와")} 승부를 내지 못하고 둘 다 주저앉았다.`; }
    const [a, b] = won ? [p, x] : [x, p]; b.health = Math.max(1, b.health - w.rng.uniform(1, 3));
    w.record("duel", `${jo(p.name, "과/와")} ${jo(x.name, "이/가")} 결투를 벌였다. ${jo(a.name, "이/가")} 이겼다`, { actor: a.id, target: b.id, town: x.town, imp: 5, sent: -6, wr: 0.6 });
    let text = won ? `${jo(x.name, "이/가")} 먼저 무릎을 꿇었다.` : `${x.name}에게 졌다.`;
    if (won) { p.fame += 1; adjust(x, p.id, x.traits.bravery > 0.6 ? 10 : -5); onHitNPC(w, x); if (p.goal && p.goal.target === x.id) { p.goal = null; text += " 마침내 복수를 이뤘다."; } }
    else if (x.goal && x.goal.target === p.id) { x.goal = null; text += ` ${jo(x.name, "은/는")} 이제 분이 풀린 얼굴이다.`; }
    const e = EX(w); e.threads = (e.threads || []).filter((t) => !(t.kind === "grudge" && t.who === x.id));
    later(w, "bout", x.id, { won, n: ((e.bouts = e.bouts || {})[x.id] = (e.bouts[x.id] || 0) + 1) }, [2, 7]);
    G.say(x.id, voice(x, won ? "…졌다. 인정할게요." : "다음엔 상대를 보고 덤벼요."), 4);
    return text;
  }
  /** 싸움판을 못 벌이는 때(화면 없이 도는 때 · 자리가 없는 때)는 한 번에 가린다 */
  function boutDice(w, x, b) { const p = w.player, pw = power(w, p) + G.weaponDmg(w) + w.rng.uniform(0, 8), nw = power(w, x) + w.rng.uniform(0, 8); G.spend(w, 20, 10); G.log(w, boutEnd(w, x, pw >= nw ? "won" : "down", b.why)); }

  /* 길에서 만나는 사람 (game.js roadStep이 앞길에 세운다): 무엇을 만나는지는 그 세계의 형편이 가른다 */
  function roadPick(w) {
    const p = w.player, wt = [["hurt", 1], ["lost", 1], ["peddler", 1.1], ["bard", 0.6]], T = nearestTown(w), folk = w.residents(T, true).filter((n) => n.id !== p.id && isAdult(n) && n.gold >= 20);
    if (folk.length) wt.push(["bag", 0.9]);
    if (Object.values(w.towns).some((t) => t.fallen) || (w.war.active && w.war.front < 45)) wt.push(["refugee", 1.6]);
    const last = EX(w).roadLast, kind = w.rng.choices(wt.map(([k]) => k), wt.map(([k, v]) => (k === last ? v * 0.2 : v))), d = {}; EX(w).roadLast = kind;
    if (kind === "lost") { const L = Object.keys(G.TOWN_POS).filter((t) => w.towns[t] && !w.towns[t].fallen && t !== T); if (!L.length) return null; d.to = pick(w, L); }
    if (kind === "bag") { const o = pick(w, folk); d.owner = o.id; d.gold = clamp(Math.floor(o.gold * 0.25), 5, 40); o.gold -= d.gold; }   /* 정말로 잃어버린 돈이다 */
    if (kind === "peddler") {
      const st = w.towns[T].stock || {}, L = Object.entries(G.ITEMS).filter(([id, it]) => it.sell >= 5 && !it.tool && !it.rec && !id.startsWith("seed_") && !/^scroll|^book/.test(id)).map(([id, it]) => [id, (st[id] > 0 ? 0.4 : 1.4) * (it.sell > 60 ? 0.25 : 1)]);
      d.goods = []; for (let i = 0; i < 3 && L.length; i++) { const id = w.rng.choices(L.map(([q]) => q), L.map(([, v]) => v)); L.splice(L.findIndex(([q]) => q === id), 1); d.goods.push([id, Math.max(2, Math.round(G.ITEMS[id].sell * w.rng.uniform(1.1, 1.9)))]); }
    }
    return { kind, d, job: { peddler: "merchant", bard: "matchmaker", hurt: "adventurer" }[kind] || pick(w, ["farmer", "tailor", "hand"]) };
  }
  const ROAD_NAME = { hurt: "다친 나그네", lost: "길 잃은 나그네", peddler: "떠돌이 상인", bard: "떠돌이 악사", refugee: "피난민", bag: "떨어진 돈주머니" };
  const DIRS = ["동쪽", "남쪽", "서쪽", "북쪽"];
  const dirTo = (w, t) => { const [x, y] = G.TOWN_POS[t], a = Math.atan2(y - w.ppos.y, x - w.ppos.x); return ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4; };
  function roadTalk(w) {
    const e = EX(w), R = e.road; if (!R || w.episodes.some((q) => q.kind === "road")) return null;
    const d = R.d || {}, T = nearestTown(w), tn = w.towns[T].name, ch = []; let text = "";
    if (R.done) { return `${ROAD_NAME[R.kind]}: “덕분에 살았어요.”`; }
    if (R.kind === "hurt") { text = "“발을 접질렸어요. 해 지기 전에 마을까지 갈 수 있을지…”"; for (const id of ["salve", "herb"]) if (G.has(w, id)) { ch.push(C("heal", `${jo(G.ITEMS[id].name, "을/를")} 발라 준다`, "")); d.med = id; break; } ch.push(C("carry", `${tn}까지 부축한다`, "한 시간")); if (foodCount(w)) ch.push(C("food", "음식을 건넨다", "")); ch.push(C("no", "지나간다", "")); }
    if (R.kind === "lost") { const k = dirTo(w, d.to), o = [k, (k + 2) % 4, (k + (w.rng.next() < 0.5 ? 1 : 3)) % 4].sort((a, b) => a - b); text = `“${w.towns[d.to].name}에 가려는데, 어느 쪽인가요?”`; for (const i of o) ch.push(C("d" + i, DIRS[i], "")); ch.push(C("no", "나도 모른다", "")); }
    if (R.kind === "peddler") { text = d.goods.length ? "“먼 데서 온 물건이에요. 보고 가요.”" : "“오늘 장사는 끝났네요. 고마워요.”"; for (const [id, g] of d.goods) if (w.player.gold >= g) ch.push(C("b:" + id, G.ITEMS[id].name, `금화 ${g}`)); ch.push(C("news", "바깥소식을 묻는다", "")); ch.push(C("no", "지나간다", "")); }
    if (R.kind === "bard") { text = "“노래 한 곡 들을래요? 멀리서 배운 거예요.”"; if (w.player.gold >= 2) ch.push(C("song", "한 곡 청한다", "금화 2")); if (foodCount(w)) ch.push(C("food", "음식을 나눠 준다", "")); ch.push(C("no", "지나간다", "")); }
    if (R.kind === "refugee") { text = "“살던 마을을 떠나왔어요. 며칠째 걷기만 했어요.”"; if (foodCount(w) >= 2) ch.push(C("food", "음식 2개를 나눠 준다", "")); ch.push(C("carry", `${tn}까지 데려간다`, "한 시간")); ch.push(C("no", "지나간다", "")); }
    if (R.kind === "bag") { const o = w.npcs[d.owner]; text = `길가에 돈주머니가 떨어져 있다. ${o && o.alive ? `‘${o.name}’${jo(o.name, "이라고/라고").slice(o.name.length)} 수놓여 있다.` : "이름은 지워졌다."}`; if (o && o.alive) ch.push(C("back", "주인을 찾아 준다", "미션")); ch.push(C("keep", "챙긴다", `금화 ${d.gold}`)); ch.push(C("no", "그대로 둔다", "")); }
    addEp(w, { kind: "road", block: true, title: ROAD_NAME[R.kind], text, choices: ch, def: "no", data: { town: T } });
    return "";
  }
  EP.road = function (w, p, x, ep, c) {
    const e = EX(w), R = e.road; if (!R) return null; const d = R.d, town = ep.data.town, tn = w.towns[town].name;
    const helped = (stay, how) => { R.done = true; p.fame += 1; if (w.rng.next() < stay) soon(w, { town, job: null, how }, 2, 6); };
    if (R.kind === "peddler" && c.startsWith("b:")) { const id = c.slice(2), i = d.goods.findIndex(([q]) => q === id); if (i < 0) return null; toOut(w, d.goods[i][1]); d.goods.splice(i, 1); G.give(w, id, 1, "떠돌이 상인에게서"); return `${jo(G.ITEMS[id].name, "을/를")} 샀다.`; }
    if (c === "news" || c === "song") {
      const ev = w.events.filter((q) => q && w.day - q.day <= 60 && q.imp >= 4 && q.town !== p.town && !p.known.has(q.id) && !/mourning|dream/.test(q.kind)).sort((a, b) => b.imp - a.imp).slice(0, 5);
      const q = ev.length ? pick(w, ev) : null; if (q) w.remember(p, q, false);
      if (c === "song") { toOut(w, 2); p.energy = Math.min(100, p.energy + 12); R.done = true; G.spend(w, 10, 0); return q ? `노래에 먼 마을 소식이 담겨 있었다. ${q.text}.` : "처음 듣는 노래였지만 듣기 좋았다."; }
      return q ? `“이런 얘기 들었어요?” ${q.text}.` : "“요즘은 어딜 가나 조용하네요.”";
    }
    if (c === "heal") { G.take(w, d.med); helped(0.45, "길에서 다친 발을 치료받은"); return "발목을 묶어 주자 나그네가 일어섰다."; }
    if (c === "food") { const what = giveFood(w, R.kind === "refugee" ? 2 : 1); helped(R.kind === "refugee" ? 0.6 : 0.2, R.kind === "refugee" ? "살던 마을을 떠나온" : R.kind === "bard" ? "떠돌며 노래하던" : "길에서 도움을 받은"); if (R.kind === "refugee" || R.kind === "hurt") w.record("help", `${jo(p.name, "이/가")} 길에서 만난 ${jo(ROAD_NAME[R.kind], "을/를")} 도왔다`, { actor: p.id, town, imp: 2, wr: 0.2 }); return `${jo(what, "을/를")} 건넸다.`; }
    if (c === "carry") { helped(R.kind === "refugee" ? 0.8 : 0.55, R.kind === "refugee" ? "살던 마을을 떠나온" : "길에서 다쳐 업혀 온"); w.record("help", `${jo(p.name, "이/가")} 길에서 만난 ${jo(ROAD_NAME[R.kind], "을/를")} ${tn}까지 데려왔다`, { actor: p.id, town, imp: 3, wr: 0.3 }); e.road = null; G.spend(w, 60, 18); G.placeIn(w, town, "square"); onEnterTown(w, town); return `${tn}까지 데려다주었다.`; }
    if (c[0] === "d" && c.length === 2) {
      R.done = true;
      if (+c[1] === dirTo(w, d.to)) { const k = Math.min(3, Math.max(0, Math.floor(A.outsideOf(w).gold))); A.outsideOf(w).gold -= k; p.gold += k; return `나그네가 고마워하며 금화 ${k}닢을 쥐여 주고 떠났다.`; }
      soon(w, { town, note: `길 잃은 나그네가 ${tn}까지 업혀 왔다. ${jo(p.name, "이/가")} 엉뚱한 방향을 알려 주었다고 한다`, fame: -1 }, 1, 3); return "나그네가 고개를 끄덕이고 걸음을 옮겼다.";
    }
    if (c === "back") { const o = w.npcs[d.owner], m = addMission(w, { type: "parcel", to: d.owner, from: null, what: "돈주머니", reward: 0, bag: d.gold }); if (!m) return "맡은 일이 너무 많아 챙길 수 없다."; e.road = null; return `${o.name}에게 돌려주기로 했다.`; }
    if (c === "keep") { p.gold += d.gold; e.road = null; const o = w.npcs[d.owner]; if (o && o.alive) later(w, "purse", o.id, { amt: d.gold }, [2, 6]); return `금화 ${d.gold}닢을 챙겼다.`; }
    R.passed = true; return null;
  };
  /** 길에서 주운 돈주머니를 주인에게: 사례는 그 사람의 마음씨만큼 */
  function returnPurse(w, s, n, m) {
    const p = w.player; n.gold += m.bag; m.done = true;
    const k = payTo(n, p, m.bag * (0.05 + n.traits.kindness * 0.35 - n.traits.greed * 0.1)); adjust(n, p.id, 22); p.fame += 2;
    s.say("me", "이 돈주머니, 당신 거죠?"); s.say("npc", k > 0 ? "잃어버린 줄 알았는데! 얼마 안 되지만 받아 줘요." : "한 닢도 안 비네요… 고마워요, 정말로."); s.say("sys", k > 0 ? `사례로 금화 ${k}닢을 받았다.` : `금화 ${m.bag}닢을 돌려주었다.`);
    w.record("help", `${jo(p.name, "이/가")} 길에서 주운 돈주머니를 ${n.name}에게 돌려주었다`, { actor: p.id, target: n.id, town: n.town, imp: 3, sent: 6, wr: 0.4 });
    later(w, "done", n.id, { step: 1 }, [4, 9]); toMenu(w, s);
  }
  /** 지나친 사람: 본 채 두고 갔으면 뒷이야기가 남는다. 주인 못 찾은 돈은 바깥으로 */
  function roadGone(w, R) {
    if (R.kind === "bag") { A.outsideOf(w).gold += R.d.gold; return; }
    if (R.seen && !R.done && (R.kind === "hurt" || R.kind === "refugee")) { const T = nearestTown(w); if (T) soon(w, { town: T, note: R.kind === "hurt" ? `길가에 쓰러져 있던 나그네를 ${w.towns[T].name} 사람들이 업어 왔다` : `피난민들이 지친 몸으로 ${w.towns[T].name}에 도착했다` }, 1, 2); }
  }
  /** 마차 길에 겪는 일 하나: 산적 · 부러진 바퀴 · 곁에 탄 사람의 이야기 · 아무 일 없음 */
  function rideMeet(w, tr) {
    const p = w.player, driver = w.npcs[tr.by], mate = tr.riders.map((i) => w.npcs[i]).find((n) => n && n.id !== p.id && isAdult(n)), who = mate || driver, bt = [tr.to, p.town].find((t) => w.towns[t] && A.bandHunger(w)[t] !== undefined);
    const wt = [["none", 0.8], ["wheel", 0.7]]; if (who) wt.push(["chat", mate ? 1.6 : 1]); if (bt) wt.push(["bandits", 1.2]);
    const k = w.rng.choices(wt.map(([q]) => q), wt.map(([, v]) => v));
    if (k === "bandits") parley(w, bt, "coach");
    if (k === "wheel") addEp(w, { kind: "ride", who: driver ? driver.id : null, block: true, title: "바퀴가 부러졌다", text: `${driver ? driver.name + ": " : ""}“바퀴살이 나갔네요. 고치는 데 한참 걸리겠어요.”`, choices: [C("fix", "같이 고친다", "기력"), C("wait", "그늘에서 기다린다", "한 시간")], def: "wait", data: { k, trip: tr.id } });
    if (k === "chat") addEp(w, { kind: "ride", who: who.id, block: true, title: mate ? "옆자리 승객" : "마부의 이야기", text: `${who.name}: “갈 길이 머네요. 심심한데 이야기나 할까요?”`, choices: [C("news", "소식을 묻는다", ""), C("me", "내 이야기를 한다", ""), C("nap", "잠깐 눈을 붙인다", "")], def: "nap", data: { k, trip: tr.id } });
  }
  EP.ride = function (w, p, x, ep, c) {
    const tr = (w.trips || []).find((t) => t.id === ep.data.trip), hold = (m) => { if (tr) { tr.t0 += m; tr.t1 += m; } G.spend(w, m, 0); };   /* 멈춰 선 만큼 늦게 닿는다 */
    if (c === "fix") { hold(20); p.energy = Math.max(0, p.energy - 15); if (x) { adjust(x, p.id, 12); later(w, "done", x.id, { step: 1 }, [2, 6]); } return "바퀴살을 갈아 끼웠다. 마차가 다시 움직였다."; }
    if (c === "wait") { hold(60); return "한 시간을 기다린 끝에 마차가 다시 움직였다."; }
    if (!x) return null;
    if (c === "news") { const ev = x.mem.map((m) => w.events[m.e]).filter((q) => q && q.imp >= 3 && !p.known.has(q.id) && q.actor !== p.id).slice(-6), q = ev.length ? pick(w, ev) : null; adjust(x, p.id, 3); if (!q) return "이야기를 나누다 보니 시간이 금방 갔다."; w.remember(p, q, false, x.id); return `${x.name}에게서 들었다. ${q.text}.`; }
    if (c === "me") { adjust(x, p.id, 9); return `${jo(x.name, "은/는")} 맞장구를 치며 끝까지 들어 주었다.`; }
    p.energy = Math.min(100, p.energy + 12); return "덜컹거리는 소리를 들으며 깜빡 잠들었다.";
  };
  /** 아침: 때가 된 일을 정한다. 묻는 일은 하루 하나, 지나가며 하는 말은 둘까지 */
  function threadDawn(w) {
    if (w.player && w.player.alive) { comersDawn(w); royalDawn(w); mindDawn(w); dreamDawn(w); }
    const e = EX(w), p = w.player, L = e.threads || []; if (!L.length || !p || !p.alive || p.at_war || p.jail > 0) return;
    let ask = L.some((t) => t.q && t.q.ops) ? 0 : 1, word = 2;
    for (const t of L.slice()) {
      if (t.day > w.day || t.q) continue;
      const x = w.npcs[t.who];
      if (!x || !x.alive || w.day - t.day > 20) { lapse(w, t); continue; }
      if (!(ask || word) || x.at_war || x.trip || x.away || w.episodes.some((q) => q.who === x.id)) continue;
      const q = THREADS[t.kind] ? THREADS[t.kind].open(w, p, x, t.d) : null;
      if (q === "wait") { t.day = w.day + 2; continue; }
      if (!q) { dropThread(w, t); continue; }
      if (q.ops ? !ask : !word) { t.day = w.day + 1; continue; }
      if (q.ops) ask--; else word--;
      t.q = q; t.on = w.day;
    }
  }
  /** 낮: 가까이 있으면 걸어와 말하고, 해 질 녘까지 못 만났거나 멀리 살면 편지로 */
  function threadTick(w) {
    const e = EX(w), p = w.player, L = (e.threads || []).filter((t) => t.q); if (!L.length || !p || !p.alive || p.at_war || !w.ppos) return;
    for (const t of L) {
      const x = w.npcs[t.who], k = G.walkers.get(t.who); if (!x || !x.alive) { lapse(w, t); continue; }
      const d = k && !k.inside && !k.road && !p.outside && p.town === x.town ? Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) : 1e9;
      if (!t.q.ops) { if (d < 5 && !k.seek) { G.say(x.id, voice(x, t.q.say), 5); dropThread(w, t); } else if (w.day > t.on) dropThread(w, t); continue; }
      if (w.clock >= 690 || w.day > t.on || x.town !== p.town) { threadLetter(w, t, x); continue; }
      if (d < 14 && !k.seek && !p.asleep && !A.asleep(w, x) && !(e.wanted && e.wanted.level > 0)) { k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(x.id, "thread"); }; k.say = pick(w, ["저기요!", `${p.name}!`, "잠깐만요!"]); k.sayT = 2.5; }
    }
  }
  function threadLetter(w, t, x) {
    const n = w.episodes.length, ops = t.q.ops.filter((o) => !o[3]);
    addEp(w, { kind: "thread", who: x.id, data: { k: t.kind, d: t.d }, title: x.town === w.player.town ? `${x.name}의 쪽지` : `${x.name}의 편지`, text: `“${voice(x, t.q.say)}”`, def: t.q.def || ops[ops.length - 1][0], choices: ops.map(([id, l, h]) => C(id, l, h)) });
    if (w.episodes.length > n) dropThread(w, t);
  }
  const threadEnd = (w, x, kind, d, c) => (THREADS[kind] && x ? THREADS[kind].end(w, w.player, x, d, c) || {} : {});
  /** 마주 보고 하는 말. 고르지 않고 자리를 뜨면 정해 둔 답(def)으로 친다 (endTalk) */
  function threadTalk(w, s, n, t) {
    dropThread(w, t); s.say("npc", t.q.say);
    if (!t.q.ops) return toMenu(w, s);
    s.mins += 5; s.pend = () => threadEnd(w, n, t.kind, t.d, t.q.def || "no");
    s.options = t.q.ops.map(([id, label, hint], i) => O(label, hint, () => {
      s.pend = null; s.say("me", label);
      const r = threadEnd(w, n, t.kind, t.d, id);
      const aid = r.aid && (r.aid.act !== "work" ? r.aid : addMission(w, { type: "aid", from: n.id, ...r.aid })); if (r.aid && !aid) { s.say("npc", "할 일이 많아 보이네요. 다음에 부탁할게요."); toMenu(w, s); return; }
      if (r.say) s.say("npc", r.say); if (r.text) s.say("sys", r.text); if (aid) return aidGo(w, s, n, aid);
      if (r.bout) { s.bout = r.bout; s.over = true; } else toMenu(w, s);
    }, i === 0 ? "quest" : null));
  }

  /* 함께 하기로 한 일(미션 aid): 만나서 그 자리에서 시작한다. work는 그 사람 집 앞에서 손으로 거들고(making.js help), 나머지는 마주 서서 함께 보낸다(together) */
  const AIDS = {
    teach: (w, p, x, m) => ({ mins: 60, act: skillAct(m.sk), mateAct: skillAct(m.sk), end(f) { A.addXp(p, m.sk, Math.round(6 * f)); adjust(x, p.id, 3 * f); return f < 0.3 ? "배우다 말았다." : `${x.name}에게 ${(A.KNOW(m.sk) || {}).name || "일"} 요령을 배웠다.`; }, after: (f) => { if (f > 0.7) G.say(x.id, "손이 빠르네요. 금방 늘겠어요.", 4); } }),
    spar: (w, p, x) => ({ mins: 60, act: { task: ["ham", "sword"] }, mateAct: { task: ["ham", "sword"] }, end(f) { adjust(x, p.id, 18 * f); x.traits.bravery = Math.min(1, x.traits.bravery + 0.02 * f); return f < 0.3 ? "연습을 하다 말았다." : `${jo(x.name, "과/와")} 함께 연습했다.`; }, after: (f) => { if (f > 0.7) G.say(x.id, "…그런 거였군요. 고마워요.", 4); } }),
    intro: (w, p, x) => { const L = w.residents(x.town, true).filter((z) => z.id !== x.id && z.id !== p.id && opinion(z, p.id) >= 0); return { mins: 60, act: "talk", mateAct: "stand", on(a, b) { for (const z of L.slice(Math.floor(a * L.length), Math.floor(b * L.length))) { adjust(z, x.id, 8); adjust(x, z.id, 8); } adjust(x, p.id, 16 * (b - a)); }, end: (f) => (f < 0.3 ? "마을 사람들 이야기를 하다 말았다." : `${x.name}에게 이웃들 이야기를 들려주고 인사할 사람을 알려 주었다.`), after: (f) => { if (f > 0.7) G.say(x.id, "이제 아는 얼굴이 좀 생기겠네요.", 4); } }; },
  };
  function aidGo(w, s, n, m) {
    { const l = s.lines[s.lines.length - 1]; if (s.live && l && l.who === "npc") G.say(n.id, l.text, 4); }   /* 대화 판은 바로 닫히므로 대답은 머리 위로 */
    if (m.act !== "work") { m.done = true; const e = EX(w); e.missions = e.missions.filter((q) => q !== m); return together(w, s, AIDS[m.act](w, w.player, n, m)); }
    if (s.live) { s.make = "help:" + n.id; s.over = true; return; } s.say("sys", G.makeNow(w, "help:" + n.id).text); toMenu(w, s);
  }
  /** 일을 거들었다 (game.js makeEnd). q 손일의 완성도 */
  function aided(w, id, name, q) {
    const p = w.player, x = w.npcs[id], e = EX(w), m = e.missions.find((z) => z.type === "aid" && z.act === "work" && !z.done && z.from === id), by = m && w.npcs[m.by], v = q === null ? 0.7 : q; if (m) { m.done = true; guideBack(w, m); e.missions = e.missions.filter((z) => z !== m); if (Story.onMission) Story.onMission(); }
    x.fatigue = Math.max(0, x.fatigue - 0.3); adjust(x, p.id, Math.round(9 + 10 * v)); if (by) adjust(by, p.id, 8);
    w.record("help", `${jo(p.name, "이/가")} 형편이 어려운 ${jo(x.name, "을/를")} 도왔다`, { actor: p.id, target: x.id, town: x.town, imp: 2, sent: 5, wr: 0.2 });
    G.say(id, v > 0.85 ? "덕분에 금방 끝났어요. 이 은혜는 꼭 갚을게요." : v < 0.4 ? "서툴러도 괜찮아요. 와 준 것만으로 고마워요." : "정말 고마워요. 이 은혜는 꼭 갚을게요.", 5); return { text: `${x.name}의 ${jo(name, "을/를")} 도왔다.` };
  }

  // ================================================================ 미션
  const MAX_MS = 6;
  function addMission(w, m) {
    const e = EX(w);
    if (e.missions.filter((x) => !x.done && !x.ready && isSide(x)).length >= MAX_MS) return null; // 첫 걸음·자리 잡기 이야기는 칸을 차지하지 않는다
    m.id = ++e.msSeq; m.got = m.got || 0; m.day = w.day; m.done = false;
    e.missions.push(m);
    G.log(w, `새 미션: ${missionTitle(w, m)}`, "quiet"); // 미션 칸에 바로 보이므로 알림은 띄우지 않는다
    return m;
  }
  const giverOf = (w, m) => (m.from !== null && m.from !== undefined ? w.npcs[m.from] || null : null), taskName = (w, m) => missionTitle(w, { ...m, ready: false }).replace(/ \([^()]*\)$/, "");
  function missionTitle(w, m) {
    const N = (id) => (w.npcs[id] ? w.npcs[id].name : "누군가");
    if (m.ready && !m.done) return `${giverOf(w, m) ? N(m.from) + "에게" : "길드에"} 보고하기 (${taskName(w, m)})`;
    switch (m.type) {
      case "report": return m.what;
      case "story": { const steps = startsOf(m.job, m, w), st = steps[m.step], nm = m.job === "hand" ? "마을 일 돕기" : "첫걸음"; if (m.tell) return `${nm}: ${N(m.mentor)}에게 ${m.tell === "begin" ? "이야기 듣기" : "보고하기"}`; return st ? `${nm} ${m.step + 1}/${steps.length}: ${stText(w, st, m)}` : nm; }
      case "levy": { const tn = w.towns[m.town] ? w.towns[m.town].name : "국경", lv = m.mage ? "전투 마법사 소집" : "징집"; return !m.taken && !m.got && w.day <= m.due ? `${lv}: ${m.due === w.day ? "오늘" : m.due === w.day + 1 ? "내일" : "모레"} 아침 ${tn} 길드 집결` : `${lv}: ${tn} 국경 싸움 출전 (${Math.min(m.got || 0, m.n)}/${m.n})`; }
      case "supply": return `군량 운반: ${m.what}${m.done ? "" : m.due > w.day ? ` (${m.due - w.day}일 남음)` : " (오늘까지)"}`;
      case "dreampick": return "꿈 정하기 (믿을 만한 사람과 대화)";
      case "cup": { // 마탑 학회
        const C = G.MT(w).cup, host = ((root.MAGIC_EL || {})[m.el] || {}).tower || "마탑", mine = ((root.MAGIC_EL || {})[m.mine] || {}).tower || "내 탑";
        if (!C || C.year !== m.year) return `마탑 학회 (${host})`;
        if (C.pend && w.day === C.day) { const o = G.cupOpp(w, C); return `학회 대련 ${G.cupRound(C)}: ${o.name} (${host})`; }
        if (!C.reg) return `마탑 학회 가을 22일: ${mine}에서 대표로 나가기`;
        return C.day > w.day ? `마탑 학회: 가을 22일 ${host} (${C.day - w.day}일 남음)` : `마탑 학회: ${host}`;
      }
      case "pupil": { // 마탑 수습: 표본·연구를 채우면 탑에서 마친다
        const E = (root.MAGIC_EL || {})[m.el] || {}, pu = G.ext(w).pupil;
        if (!pu) return `${E.tower || "마탑"} 수습`;
        if (G.pupilReady(pu)) return `${E.tower} 수습 마치기 (탑에서)`;
        return `${E.tower} 수습: 표본 ${Math.min(pu.samples, G.PUPIL.samples)}/${G.PUPIL.samples} · 연구 ${Math.min(pu.research, G.PUPIL.research)}/${G.PUPIL.research}${pu.carry ? ` · 주머니 ${pu.carry}` : ""}`;
      }
      case "dream": { const g = dreamNext(w, m), all = dreamStages(w, m), p = w.player; return g ? `꿈 ‘${A.dreamName(p) || A.DREAMS[m.path].name}’ ${all.indexOf(g) + 1}/${all.length}: ${g.text(w, p, m.d)} (${Math.min(g.need(w, p, m.d), Math.max(0, g.now(w, p, m.d)))}/${g.need(w, p, m.d)})` : "꿈"; }
      case "chore": { const c = CHORES.find((x) => x.kind === m.kind); return c ? `${c.title(w, m)} (${Math.min(c.need, Math.max(0, c.now(w) - m.base))}/${c.need})` : "잔일"; }
      case "arc": { const g = arcNext(w, m); return g ? `마을 정착 ${m.doneG.length + 1}/${m.goals.length}: ${g.text(w, m)}` : "마을 정착"; }
      case "hunt": return `${G.ANIMAL[m.animal].name} ${m.n}마리 사냥하기 (${Math.min(m.got || 0, m.n)}/${m.n})`;
      case "fetch": return `${G.ITEMS[m.item].name} ${m.n}${m.item === "fish" ? "마리" : "개"} ${m.from !== null && m.from !== undefined ? N(m.from) + "에게" : "길드에"} 가져다주기 (${Math.min(G.haveN(w, m.item), m.n)}/${m.n})`;
      case "message": return `${N(m.to)}에게 ${N(m.from)}의 ${m.mend ? "사과" : "안부"} 전하기`;
      case "visit": { const f = (h) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${h % 1 ? "30" : "00"}`; return `${N(m.to)}의 집에 초대받음 (${m.day === w.day ? "오늘" : w.date(m.day)} ${f(m.start)}~${f(m.until)})`; }
      case "build": return `${N(m.from)}의 집 공사: ${m.desc} (${m.got || 0}/${m.work}시간)`;
      case "aid": return `${N(m.from)}${{ work: "의 일 돕기", teach: "에게 일 배우기", spar: "의 연습 상대 되기", intro: "에게 이웃 소개하기" }[m.act]}`;
      case "parcel": return m.bag ? `${N(m.to)}에게 돈주머니 돌려주기` : `${N(m.to)}에게 ${m.what || "꾸러미"} 배달 (${N(m.from)}의 심부름)`;
      case "beat": return `${N(m.target)} 혼내 주기 (${N(m.from)}의 부탁)`;
      case "match": return `소개 · ${N(m.a)} → ${N(m.b)}`;
      case "probe": return `도둑 찾기${seenN(m) ? ` (단서 ${seenN(m)}개)` : ""}`;
      case "bounty": return `현상금: ${N(m.target)} 붙잡기`;
      case "bandits": return `${w.towns[m.town].name} 길목의 산적 토벌`;
      case "work": { const wn = m.title || `${(A.CONTENT.works.find((x) => x.id === m.work) || {}).name || "일"} 돕기`; return `${m.town && m.town !== w.player.town && w.towns[m.town] ? w.towns[m.town].name + " " : ""}${wn} (${N(m.from)}의 부탁)`; }
      case "appt": { const ap = (w.appts || []).find((a) => a.id === m.appt); return ap ? `${N(m.to)}${jo(N(m.to), "과/와").slice(N(m.to).length)} 약속: ${A.apptWhen(w, ap)} ${A.apptText(ap)}` : `${jo(N(m.to), "과/와")}의 약속`; }
    }
    return "미션";
  }
  /** 화면 왼쪽 한 줄: 몇 번째인지는 미션 창에서 보고, 여기엔 지금 할 일만 */
  const missionLine = (w, m) => (m.type === "story" && m.tell && w.npcs[m.mentor] ? `${m.tell === "begin" ? "대화" : "보고"}: ${w.npcs[m.mentor].name}` : missionTitle(w, m)).replace(/^(?:[^:(]{2,12} \d+\/\d+|마을 일 돕기|첫걸음): /, "");
  function missionWhere(w, m) {
    if (m.ready) { const x = giverOf(w, m); return x ? (x.at_war ? "전선" : w.towns[x.town].name) : `${w.towns[m.board].name} 길드`; }
    if (m.type === "supply") { const q = m.crate && G.armySpot(w, m.crate.to); return q ? G.spotName(w, q) : ""; }
    if (["levy", "work", "bandits", "probe"].includes(m.type)) return w.towns[m.town] ? w.towns[m.town].name : "";
    if (m.type === "pupil" || m.type === "cup") return ((root.MAGIC_EL || {})[m.el] || {}).tower || "";
    if (m.type === "story" && !m.tell && (stepOf(w, m).trial || wkOf(stepOf(w, m)))) { const t = stepOf(w, m).trial || { job: m.job, wid: wkOf(stepOf(w, m)) }, q = G.placeOf(w.player.town, (A.worksOf(t.job).find((x) => x.id === t.wid) || {}).place); if (q) return q.name || w.towns[w.player.town].name; }
    if (["story", "arc", "chore", "dream", "dreampick"].includes(m.type)) return w.player && w.towns[w.player.town] ? w.towns[w.player.town].name : "";
    const id = m.type === "build" ? m.from : m.type === "visit" || m.type === "appt" ? m.to : m.type === "message" || m.type === "parcel" ? m.to : m.type === "match" ? m.b : m.type === "beat" || m.type === "bounty" ? m.target : m.type === "aid" || (m.type === "fetch" && m.from !== null && m.from !== undefined) ? m.from : null;
    if (id === null || id === undefined) return m.type === "hunt" ? "들판과 숲" : m.board ? `${w.towns[m.board].name} 길드` : "";
    const n = w.npcs[id];
    return n && n.alive ? (n.at_war ? "전선" : w.towns[n.town].name) : "";
  }
  /** 모을 물건이 나는 곳: 약초·버섯은 숲의 풀숲, 사과는 사과나무, 나뭇가지·나무는 나무 밑, 돌은 바위, 산딸기·풀섬유는 덤불, 고기·가죽은 사냥터.
   *  가까운 것 가운데 지금 딸 수 있는 것(다시 자랐는지)을 먼저 */
  const GATHER_AT = { herb: [["HERB"], "약초 캐기"], mushroom: [["SHROOM"], "버섯 따기"], apple: [["APPLE"], "사과 따기"], flower: [["FLOWER"], "꽃 꺾기"], branch: [["OAK", "PINE"], "나뭇가지 줍기"], wood: [["OAK", "PINE"], "나무 베기 (도끼)"], stone: [["ROCK"], "돌 줍기"], berry: [["BUSH"], "산딸기 따기"], fiber: [["BUSH"], "풀섬유 모으기"], rough_gem: [["ROCK"], "바위에서 원석 찾기"], old_coin: [["RUIN", "MOUND"], "옛 유적·흙더미에서 옛 금화 찾기"] };
  const gatherCache = {};
  /** 가장 가까운 물가 (설 수 있는 칸) */
  function waterSide(w) {
    const M = G.MAP, px = Math.round(w.ppos.x), py = Math.round(w.ppos.y), wet = (x, y) => M.inb(x, y) && [G.T.WATER, G.T.DEEP].includes(M.getT(x, y));
    for (let r = 1; r < 70; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && wet(px + dx, py + dy)) for (const [ax, ay] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (G.walkable(w, px + dx + ax, py + dy + ay)) return { x: px + dx + ax + 0.5, y: py + dy + ay + 0.5, label: "물가에서 낚시하기" };
    return null;
  }
  function gatherGoal(w, item) {
    if (item === "meat" || item === "hide") return huntGround(w, "deer");
    if ((G.ITEMS[item] || {}).fish || item === "fish") return waterSide(w);
    const g = GATHER_AT[item]; if (!g) return null;
    const objs = new Set(g[0].map((k) => G.O[k])), M = G.MAP, px = Math.round(w.ppos.x), py = Math.round(w.ppos.y);
    const key = `${w.worldId}|${G.MAP.sig}|${item}|${Math.round(px / 6)}|${Math.round(py / 6)}|${w.day}`;
    if (gatherCache[key] !== undefined) return gatherCache[key];
    let best = null, bd = 1e9;
    for (let r = 1; r < 70 && !best; r += 1) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx, y = py + dy; if (!M.inb(x, y)) continue;
      const o = G.objAt(w, x, y); if (!objs.has(o)) continue;
      if (["herb", "mushroom", "apple", "flower"].includes(item) && G.forageReady && !G.forageReady(w, x, y)) continue; // 아직 다시 자라지 않은 것
      if (item === "berry" && G.berryReady && !G.berryReady(w, x, y)) continue;
      const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = [x, y]; }
    }
    let unripe = false;
    if (!best) for (let r = 1; r < 70 && !best; r += 1) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { // 딸 수 있는 게 없으면 가장 가까운 곳 (아직 안 열림)
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx, y = py + dy; if (M.inb(x, y) && objs.has(G.objAt(w, x, y))) { best = [x, y]; unripe = true; }
    }
    const where = best ? (G.MAP.getT(best[0], best[1]) === G.T.FLOOR ? "숲" : "들판") : "";
    return (gatherCache[key] = best ? { x: best[0] + 0.5, y: best[1] + 0.5, label: `${g[1]} (${where}${unripe ? ", 아직 덜 자람" : ""})` } : null);
  }
  /** 사냥터: 그 짐승이 사는 땅(숲·들판·황무지)이 넓게 펼쳐진, 마을에서 떨어진 가까운 곳 (짐승 한 마리가 아니라 터를 가리킨다) */
  const huntCache = {};
  function huntGround(w, animal) {
    const def = G.ANIMAL[animal]; if (!def) return null;
    const px = Math.round(w.ppos.x / 12), py = Math.round(w.ppos.y / 12), key = `${w.worldId}|${G.MAP.sig}|${animal}|${px}|${py}|${G.MAP.ver || 0}`; // 세계·지도가 바뀌면 다시 찾는다
    if (huntCache[key] !== undefined) return huntCache[key];
    const M = G.MAP, zone = new Set(def.zone), towns = Object.values(G.TOWN_POS);
    let best = null, bd = 1e9;
    for (let y = 4; y < G.MH - 4; y += 3) for (let x = 4; x < G.MW - 4; x += 3) {
      if (!zone.has(M.getT(x, y)) || towns.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 24) || G.townAt(x + 0.5, y + 0.5)) continue;
      let k = 0; for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) if (zone.has(M.getT(x + dx, y + dy))) k++;
      if (k < 20) continue; // 넓게 펼쳐진 곳만
      const d = Math.hypot(x - w.ppos.x, y - w.ppos.y); if (d < bd) { bd = d; best = [x, y]; }
    }
    const word = def.zone.includes(G.T.WASTE) && !def.zone.includes(G.T.GRASS) ? "황무지" : def.zone.includes(G.T.FLOOR) && !def.zone.includes(G.T.GRASS) ? "숲" : def.zone.includes(G.T.FLOOR) ? "들판과 숲 가장자리" : "들판";
    return (huntCache[key] = best ? { x: best[0] + 0.5, y: best[1] + 0.5, label: `사냥터: ${word} (${def.name})` } : null);
  }
  /** 길 안내: 이 미션을 지금 하려면 어디로 가야 하는가 {x, y, label}. 할 일을 마쳤으면 마무리할 곳(맡긴 사람·길드)으로 */
  function missionGoal(w, m) { const g = goalOf(w, m), t = g && w.towns[G.townAt(g.x, g.y)]; return t && t.fallen ? null : g; }   /* 빼앗긴 마을의 일터로는 이끌지 않는다 */
  function goalOf(w, m) {
    if (!m || m.done) return null;
    const e = G.ext(w), N = (id) => (w.npcs[id] ? w.npcs[id].name : "누군가");
    const npcAt = (id, label) => {
      const n = w.npcs[id]; if (!n || !n.alive || n.at_war) return null;
      const k = G.walkers.get(id), bd = k && k.inside && G.MAP.buildings[k.bd], my = G.insideBuilding(w);
      if (bd && bd.door && !(my && my.id === bd.id)) return { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, label: label || n.name };   /* 건물 안에 있으면 지붕이 아니라 문을 가리킨다 */
      const pos = k ? [k.x, k.y] : G.TOWN_POS[A.locOf(n)];
      return pos ? { x: pos[0], y: pos[1], label: label || n.name, who: k ? id : undefined } : null;
    };
    const place = (town, kind, label) => { const pl = town && G.placeOf(town, kind); return pl ? { x: pl.x + 0.5, y: pl.y + 0.5, label } : null; };
    const house = (town, hid, label) => { const b = G.MAP.buildings.find((x) => x.town === town && x.kind === "house" && x.hid === hid); return b ? { x: b.door[0] + 0.5, y: b.door[1] + 0.5, label } : null; };
    const here = G.townAt(w.ppos.x, w.ppos.y) || w.player.town;
    if (m.ready) return giverOf(w, m) ? npcAt(m.from, `${N(m.from)}에게 보고`) : place(m.board, "guild", "길드에 보고");
    switch (m.type) {
      case "story": { if (m.tell) return npcAt(m.mentor); const st = startsOf(m.job, m, w)[m.step]; return st && st.goal ? st.goal(w, m) : null; }
      case "cup": { const C = G.MT(w).cup, bd = G.towerOf(C && !C.reg ? m.mine : m.el), E = (root.MAGIC_EL || {})[C && !C.reg ? m.mine : m.el] || {}; return bd ? { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, label: E.tower } : null; }
      case "pupil": { // 주머니가 찼거나 표본을 다 모았거나 마칠 때면 탑으로, 아니면 오늘 아직 안 뜬 가장 가까운 표본 자리로
        const pu = e.pupil, bd = G.towerOf(m.el), E = (root.MAGIC_EL || {})[m.el] || {};
        if (!pu || !bd) return null;
        const tower = { x: bd.door[0] + 0.5, y: bd.door[1] + 0.5, label: E.tower };
        if (G.pupilReady(pu) || pu.carry >= G.PUPIL.carry || pu.samples + (pu.carry || 0) >= G.PUPIL.samples) return tower;
        const LL = G.lordLandOf(m.el), ft = G.fieldTiles(w, bd).filter(([x, y]) => (pu.got || {})[x + "," + y] !== w.day);
        let best = null, bdist = 1e9;
        for (const [x, y] of ft) { const d = Math.hypot(x - w.ppos.x, y - w.ppos.y); if (d < bdist) { bdist = d; best = [x, y]; } }
        return best ? { x: best[0] + 0.5, y: best[1] + 0.5, label: `${LL.name}의 표본 채집지` } : tower;
      }
      case "arc": { const g = arcNext(w, m); return g && g.goal ? g.goal(w, m) : null; }
      case "chore": { const c = CHORES.find((x) => x.kind === m.kind); return c ? c.goal(w, m) : null; }
      case "levy": return place(m.town, "guild", `${w.towns[m.town] ? w.towns[m.town].name : ""} 길드 (국경 싸움)`);
      case "supply": { const q = m.crate && G.armySpot(w, m.crate.to); return q ? { x: q.x + 0.5, y: q.y + 0.5, label: G.spotName(w, q) } : null; }
      case "dreampick": { const n = (m.mentor !== null && w.npcs[m.mentor] && w.npcs[m.mentor].alive ? w.npcs[m.mentor] : null) || bestFriend(w, 10), k = n && G.walkers.get(n.id); return k ? { x: k.x, y: k.y, label: `${n.name} (꿈 이야기)` } : null; }
      case "dream": { const g = dreamNext(w, m); return g && g.goal ? g.goal(w, w.player, m.d) : null; }
      case "fetch": {
        if (G.has(w, m.item, m.n)) return m.from !== null && m.from !== undefined ? npcAt(m.from, `${N(m.from)}에게 전달`) : place(m.board, "guild", "길드에 납품");
        return gatherGoal(w, m.item) || place(here, "market", `${G.ITEMS[m.item].name} 구매 (시장)`);
      }
      case "hunt": {
        if ((m.got || 0) >= m.n) return place(m.board, "guild", "길드에 보고");
        return huntGround(w, m.animal);
      }
      case "bandits": { if (w.player.outside) return null; const [x, y] = G.TOWN_POS[m.town]; for (const [dx, dy] of [[30, 0], [-30, 0], [0, 26], [0, -26], [24, 20], [-24, 20]]) if (G.walkable(w, x + dx, y + dy) && !G.townAt(x + dx, y + dy)) return { x: x + dx + 0.5, y: y + dy + 0.5, label: "산적 출몰 지점" }; return null; }
      case "build": return !m.started && Object.entries(m.needs || {}).some(([id, k]) => (e.inv[id] || 0) < k) ? place(m.town, "market", "공사 재료 구매") : house(m.town, m.hid, `${N(m.from)}의 집 공사`);
      case "work": { const pl = G.placeOf(m.town, m.place || "fields"); return place(m.town, m.place || "fields", `${pl ? pl.name : "일터"} (${m.title || "돕기"})`); }
      case "appt": { const ap = (w.appts || []).find((a) => a.id === m.appt), at = ap && ["tavern", "market", "square"].includes(ap.place) ? place(ap.town, ap.place, A.apptText(ap)) : null; return at || npcAt(m.to); }
      case "visit": return house(m.town, m.hid, `${N(m.to)}의 집`);
      case "aid": return npcAt(m.from);
      case "match": return npcAt(m.b, `${N(m.a)}의 마음을 ${N(m.b)}에게 전하기`);
      case "beat": case "bounty": return npcAt(m.target);
      case "probe": { const n = probeNext(w, m); return n ? npcAt(n.id, `${n.name}에게 묻기`) : null; }
      default: return npcAt(m.to ?? m.b ?? m.target, null);
    }
  }
  /** 맡은 일을 해냈다. 보수가 있으면 맡긴 사람(길드 일은 길드) 앞에서만 끝난다(face): 그 전에는 보고할 일로 남는다 (docs/WORK_STEPS.md 8장) */
  function completeMission(w, m, text, face) {
    const p = w.player;
    const x = giverOf(w, m), T = m.board && w.towns[m.board], ask = m.reward;
    if (!face && (m.ready || (ask > 0 && (x ? x.alive : T && !T.fallen)))) { if (!m.ready) { m.ready = true; G.log(w, text || `${taskName(w, m)}: 완료했다.`, "quiet"); guideTo(w, m); } if (Story.onMission) Story.onMission(m); return; }
    m.done = true;
    /* 보수는 맡긴 사람의 돈, 길드 일은 그 마을 금고에서 나온다 (있는 만큼만) */
    if (!x && !T) m.reward = 0;
    else if (x) m.reward = payTo(x, p, m.reward);
    else { m.reward = clamp(m.reward, 0, Math.floor(T.treasury || 0)); T.treasury -= m.reward; p.gold += m.reward; }
    p.fame += m.fame || 1;
    if (x) adjust(x, p.id, 15);
    if (x && m.item === "herb" && x.ill) x.health = Math.min(A.healthCap(x), x.health + 2);   /* 구해 준 약초는 제 몫을 한다 */
    if (T && m.item) T.stock[m.item] = (T.stock[m.item] || 0) + m.n;   /* 길드에 낸 물건은 마을 시장으로 */
    if (x && x.alive) { settle(w, x); if (m.type !== "match" && m.type !== "chore") later(w, "done", x.id, { step: m.step || 0 }, [4, 10]); }
    if (m.by !== undefined && w.npcs[m.by] && w.npcs[m.by].alive) later(w, "done", m.by, { step: 1 }, [3, 8]);   /* 게시판에 그 일을 붙인 사람 */
    if (m.type === "message" && !m.mend) later(w, "reply", m.to, { from: m.from }, [2, 6]);
    if (m.type === "beat") later(w, "grudge", m.target, {}, [3, 8]);
    if (m.type === "bounty") later(w, "freed", m.target, {}, [8, 14]);
    w.record("quest", `${jo(p.name, "이/가")} 의뢰를 완료했다: ${taskName(w, m)}`, { actor: p.id, target: m.from ?? null, town: p.town, imp: 3, sent: 4, wr: 0.3 });
    guideBack(w, m);
    if (face) { if (Story.onMission) Story.onMission(m); return; }   /* 돈 이야기는 마주 앉은 사람이 한다 */
    G.log(w, m.reward > 0 ? `${text || "미션 완료!"} 보상으로 금화 ${m.reward}닢을 받았다.${m.reward < ask ? (x ? ` ${jo(x.name, "이/가")} 가진 돈은 그게 다였다.` : " 마을 금고가 빠듯했다.") : ""}` : `${text || "미션 완료!"} ${(m.from !== null && m.from !== undefined && w.npcs[m.from]) ? `${jo(w.npcs[m.from].name, "이/가")} 고마워했다.` : ""}`.trim(), "good", m.reward > 0 ? "mail:gold" : undefined);
    if (Story.onMission) Story.onMission(m);
  }
  /** 보고하러 갈 사람에게 길을 안내한다. 끝나면 보던 안내로 돌아간다 */
  function guideTo(w, m) { const e = EX(w); if (e.nav !== m.id) { m.nav0 = e.nav || null; e.nav = m.id; } }
  function guideBack(w, m) { const e = EX(w); if (e.nav === m.id) e.nav = m.nav0 && e.missions.some((q) => q.id === m.nav0 && !q.done) ? m.nav0 : null; }
  /** 손님의 일(짐 나르기 · 진료 …)을 마쳤다: 값은 그 사람을 만나 끝났다고 말하고 받는다. q 솜씨, h 손으로 한 일의 자취(G.handCheck가 본다). 바로 곁에 있으면 손님이 다가온다 */
  function owe(w, d) {
    const e = EX(w), n = w.npcs[d.from], k = G.walkers.get(d.from), m = { type: "report", ready: true, got: 0, done: false, day: w.day, id: ++e.msSeq, ...d }; e.missions.push(m); guideTo(w, m);
    if (k && !k.seek && w.ppos && Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) < 4 && !A.asleep(w, n)) k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(n.id, "report"); };
    if (Story.onMission) Story.onMission(m); return m;
  }
  const coins = () => { const P = root.Play; if (P && P.onSound) P.onSound("coins"); };
  const owed = (w, n) => EX(w).missions.filter((m) => m.ready && !m.done && m.from === n.id);
  /** 끝났다고 말한다. 맡긴 사람은 제 눈으로 보고, 맡긴 대로 되어 있으면 그 자리에서 값을 치른다 */
  function reportTalk(w, s, n) {
    const p = w.player, L = owed(w, n); let sum = 0, tail = "";
    for (const m of L) {
      const c = m.h ? G.handCheck(w, m) : null; s.say("me", c ? c.me : m.me ? m.me : m.type === "report" ? `${m.what} 끝났어요.` : "부탁하신 일 끝냈어요.");
      if (c && c.wrong) { s.say("npc", c.wrong); continue; }   /* 와서 보니 맡긴 대로가 아니다: 아직 값을 받을 수 없다 */
      s.say("npc", c ? c.see : m.see ? m.see : m.q >= 0.85 ? pick(w, ["세상에, 이렇게까지 잘해 줄 줄은 몰랐어요.", "솜씨가 정말 좋네요!", "와, 흠잡을 데가 없어요.", "맡기길 잘했어요. 정말이에요."]) : m.q < 0.4 ? pick(w, ["음… 그래도 애썼어요.", "조금 아쉽지만, 수고했어요.", "어려운 일이었죠? 고생했어요."]) : pick(w, ["정말 고마워요.", "덕분에 한시름 놓았어요.", "기다리고 있었어요. 고마워요.", "벌써요? 손이 빠르네요.", "바쁠 텐데 챙겨 줘서 고마워요."]));
      if (m.type !== "report") { const ask = m.reward; completeMission(w, m, "", true); sum += m.reward; if (m.reward < ask) tail = "가진 게 이것뿐이라 미안해요."; continue; }
      m.done = true;
      if (m.wage) { const r = G.wagePaid(w, n, m); sum += r.v; tail = r.tail || tail; guideBack(w, m); continue; }
      if (m.gear) { const k = Math.min(m.reward, Math.max(0, Math.floor(n.gold))), g = G.gearBought(w, n, m.gear, p, k, m.grade); guideBack(w, m); if (!g) tail = "그런데 일터를 정리해서 이제 쓸 데가 없어요. 미안해요."; else { adjust(n, p.id, 5); sum += k; if (k < m.reward) tail = "가진 게 이것뿐이라 미안해요."; } continue; }
      const v = c ? c.pay : m.reward, r = v > 0 ? A.payOrCredit(w, p, n, v) : ""; if (c && r !== "refuse") G.handGiven(w, m); if (m.did !== undefined && r !== "refuse") G.wearOrder(w, m, r === "paid" ? v : 0); adjust(n, p.id, c && c.short ? 1 : 3); guideBack(w, m);
      if (r === "paid") sum += v; else if (r === "credit") tail = `금화 ${v}닢은 외상으로 해 주세요. 꼭 갚을게요.`; else if (r === "free") tail = "낼 돈이 없는데… 그냥 해 주신다고요? 잊지 않을게요."; else if (r) tail = "미안해요. 지금은 낼 돈이 없어요.";
    }
    if (sum > 0) { s.say("npc", `${sum >= 1 ? `여기 금화 ${Math.floor(sum)}닢이에요.` : "얼마 안 되지만 받아 줘요."}${tail ? " " + tail : ""}`); coins(); } else if (tail) s.say("npc", tail);
    const e = EX(w); e.missions = e.missions.filter((m) => !(m.type === "report" && m.done)); if (Story.onMission) Story.onMission(); toMenu(w, s);
  }
  /** 일하는 중에 맡긴 사람을 만났다: 아직 남은 것을 짚고, 여기서 그만두면 한 만큼만 받는다 */
  function halfwayTalk(w, s, n) {
    const c = G.handCheck(w, EX(w).ws); s.say("me", "부탁하신 일 말인데요."); s.say("npc", c.left);
    s.options = [O("마저 하고 올게요", "", () => { s.say("me", "마저 하고 올게요."); s.say("npc", "네, 부탁해요."); toMenu(w, s); }, "quest"),
      O("여기까지만 할게요", "", () => { G.handStop(w); if (owed(w, n).length) { reportTalk(w, s, n); return; } s.say("me", "못 하겠어요. 미안해요."); s.say("npc", "그래요? 다른 사람을 찾아봐야겠네요."); toMenu(w, s); }), back(w, s)];
  }
  /** 맡은 일을 놓는다: 맡긴 사람은 기다리고 있었다 */
  function giveUp(w, m) {
    m.done = true; m.gaveUp = true;
    const x = m.from !== null && m.from !== undefined ? w.npcs[m.from] : null; if (!x || !x.alive || ["match", "chore", "visit"].includes(m.type) || (m.type === "aid" && m.act !== "work")) return;
    const { id, day, got, done, gaveUp, started, ...c } = m; adjust(x, w.player.id, -5);
    if (m.type !== "build") later(w, "gaveup", x.id, { m: c }, [2, 5]);
  }
  function onKill(w, type) {
    { const e = EX(w); e.tally = e.tally || {}; e.tally.kill = (e.tally.kill || 0) + 1; if (type === "boar" || type === "wolf") e.tally.big = (e.tally.big || 0) + 1; }
    for (const m of EX(w).missions) if (!m.done && !m.ready && m.type === "hunt" && m.animal === type) { m.got++; if (m.got >= m.n) completeMission(w, m, `${G.ANIMAL[type].name} 사냥 의뢰를 마쳤다!`); }
  }
  function onItem() {}
  function onWork(w, wid, townId) {
    const isField = (id) => id === "tend_field" || A.FIELD_WORK_IDS.includes(id);
    for (const m of EX(w).missions || []) {
      if (m.done || m.ready || m.type !== "work") continue;
      if (m.town && townId && m.town !== townId) continue;
      if (m.work === wid || (isField(m.work) && isField(wid))) {
        const who = w.npcs[m.from] ? w.npcs[m.from].name : "이웃";
        completeMission(w, m, `${who}의 부탁(${m.title || "일 돕기"})을 마쳤다!`);
      }
    }
  }
  function onHitNPC(w, x) {
    for (const m of EX(w).missions) if (!m.done && m.type === "beat" && m.target === x.id && (x.health <= 4 || !x.alive)) completeMission(w, m, `${jo(x.name, "을/를")} 혼내 주었다.`);
  }
  function onArrest(w, x) {
    for (const m of EX(w).missions) if (!m.done && m.type === "bounty" && m.target === x.id) completeMission(w, m, `현상범 ${jo(x.name, "이/가")} 붙잡혔다!`);
  }
  function onEnterTown(w, t) { const p = w && w.player; if (p && p.stat && t && !p.stat.towns.includes(t)) p.stat.towns.push(t); } // 가 본 마을 (세상 구경의 꿈)
  /* 게시판 (docs/DIVERSITY.md E4): 그 마을이 지금 아쉬운 일이 붙는다. 며칠 붙어 있다가 누가 가져가거나 까닭이 사라지면 떨어진다.
   * 보수는 마을 금고(from: null)나 붙인 사람의 주머니에서 나온다 */
  const HUNT = { rabbit: [3, 5, 12], deer: [1, 3, 25], boar: [1, 3, 40], wolf: [1, 3, 45] };
  function boardIdeas(w, t, only) {
    const T = w.towns[t], p = w.player, out = [], r = (a, b) => w.rng.randint(a, b), S = w.season, folk = w.residents(t, true).filter((n) => n.id !== (p && p.id) && isAdult(n) && !n.at_war), adults = folk.length;
    const purse = Math.floor(T.treasury || 0), pay = (g) => clamp(Math.round(g), 0, Math.floor(purse * 0.25)), mine = new Set(p ? A.worksOf(p.job).flatMap((k) => Object.keys(k.gives || {})) : []);
    const goods = (v, id, n, why, from) => { if (!G.ITEMS[id] || !obtainable(w, t, id)) return; const g = G.ITEMS[id].sell * n * 1.6 + 5, x = from !== undefined ? w.npcs[from] : null; out.push([v * (mine.has(id) ? 2 : 1), { type: "fetch", item: id, n, reward: x ? canPay(x, g) : pay(g), from: x ? x.id : null, why }]); };
    /* 사냥: 철과 형편이 짐승을 가른다 */
    const herd = G.MAP.pens && G.MAP.pens[t] ? 1 : 0;
    for (const [an, v, why] of [["wolf", S === "겨울" ? 1.3 + herd : 0.3 + herd * 0.5, herd ? "가축을 노린다" : "밤마다 울음소리가 들린다"], ["boar", S === "가을" ? 1.8 : 0.5, "밭을 파헤친다"], ["rabbit", S === "봄" ? 1.6 : S === "여름" ? 1 : 0.3, "싹을 갉아 먹는다"], ["deer", (T.food || 0) < adults * 6 ? 1.4 : 0.4, "고기가 부족하다"]]) { const [a, b, g] = HUNT[an]; out.push([v, { type: "hunt", animal: an, n: r(a, b), reward: pay(g), why }]); }
    /* 시장에 떨어진 것 · 일감이 막힌 장인 */
    for (const [id, d] of Object.entries(T.short || {}).sort((a, b) => b[1] - a[1]).slice(0, 6)) if (!["egg", "milk"].includes(id) || w.rng.next() < 0.2) goods(Math.min(1.6, 0.4 + Math.sqrt(d) * 0.15), id, r(2, 5), "시장에 재고가 없다");
    for (const x of folk.filter((n) => shortOf(w, n) && n.gold > 12).slice(0, 3)) { const L = lackOf(w, x); goods(1, L.item, L.n, "작업 재료가 떨어졌다", x.id); }
    const ill = folk.filter((n) => A.illOf(n)).length; if (ill) goods(Math.min(2.2, 0.6 + ill * 0.25), "herb", r(3, 5), ill > 2 ? "환자가 여럿이다" : "환자가 있다");
    if ((T.food || 0) + (T.store || 0) < adults * 4) for (const id of ["wheat", "potato", "turnip"]) goods(0.8, id, r(4, 6), "곳간이 비어 간다");
    if (w.war.active && A.lying(w).length) for (const id of ["salve", "herb", "bread"]) goods(0.6, id, r(3, 5), "전선에 부상자가 많다");
    const fd = 14 - (w.day % 30); if (fd > 0 && fd <= 4) for (const id of { 봄: ["flower", "egg"], 여름: ["strawberry", "berry", "fish"], 가을: ["pumpkin", "apple", "mushroom"], 겨울: ["meat", "bread"] }[S] || []) goods(1, id, r(3, 6), "잔치에 쓴다");
    if (S === "가을" || S === "겨울") { goods(0.5, "wood", r(4, 7), "겨울 땔감을 비축한다"); goods(0.25, "hide", r(2, 3), "겨울옷을 만든다"); }
    /* 다른 마을로 가는 심부름 */
    for (let i = 0; i < 4 && folk.length; i++) {
      const x = pick(w, folk), z = Object.entries(x.rel).map(([k, v]) => [w.npcs[+k], v]).find(([q, v]) => q && q.alive && isAdult(q) && !q.at_war && v >= 35 && q.town !== t && w.towns[q.town] && !w.towns[q.town].fallen && q.id !== (p && p.id)); if (!z) continue;
      const letter = w.rng.next() < 0.5; out.push([0.6, { type: letter ? "message" : "parcel", to: z[0].id, from: x.id, what: letter ? undefined : pick(w, ["꾸러미", "편지 묶음", "옷 보따리", "씨앗 자루"]), reward: canPay(x, letter ? 12 : 16), why: `${jo(w.towns[z[0].town].name, "으로/로")} 가야 한다` }]); break;
    }
    /* 밭일 · 집 공사 */
    const f = folk.find((n) => fieldNeed(w, n)), q = f && fieldNeed(w, f).cue; if (q) out.push([1.1, { type: "work", work: q.work, town: t, place: "fields", title: q.title, from: f.id, reward: canPay(f, 12), why: "밭에 일손이 부족하다" }]);
    if (p && p.job === "builder") for (const x of folk.slice(0, 30)) { const j = x.gold > 60 && A.buildJob(w, x); if (j && j.fee) { out.push([1.6, { type: "build", from: x.id, town: j.town, hid: j.hid, kind: j.kind, style: j.style, mod: j.mod, desc: j.desc, fee: j.fee, reward: j.fee, needs: j.needs, work: j.work, got: 0, why: "목수를 찾는다" }]); break; } }
    /* 범인 · 산적 */
    const crooks = w.events.slice(-800).filter((ev) => ev && ["theft", "revenge", "murder", "assault"].includes(ev.kind) && ev.town === t && w.day - ev.day < 30 && wantedMan(w, ev.actor)).map((ev) => ev.actor);
    if (crooks.length) out.push([2, { type: "bounty", target: pick(w, crooks), reward: pay(50), fame: 3, why: "아직 잡히지 않았다" }]);
    if (G.banditNews(w, t)) out.push([2.5, { type: "bandits", town: t, reward: pay(60), fame: 3, why: "길목이 막혔다" }]);
    return out.filter(([, m]) => m.reward > 0 || only);
  }
  const wantedMan = (w, id) => { const x = id !== null && id !== undefined ? w.npcs[id] : null; return !!x && x.alive && !(x.jail > 0) && x.controller !== "player" && !x.at_war; };
  const samePost = (a, b) => a.type === b.type && a.item === b.item && a.animal === b.animal && (a.target ?? null) === (b.target ?? null) && (a.to ?? null) === (b.to ?? null);
  function postOk(w, t, m) {
    const x = m.from !== null && m.from !== undefined ? w.npcs[m.from] : null, y = m.to !== undefined ? w.npcs[m.to] : null;
    if (m.till === undefined || w.day > m.till || (x && (!x.alive || x.at_war || x.town !== t || x.gold < m.reward)) || (y && (!y.alive || y.at_war))) return false;
    return !(m.type === "bounty" && !wantedMan(w, m.target)) && !(m.type === "bandits" && !G.banditNews(w, t));
  }
  function refreshBoard(w) {
    const e = EX(w), old = e.board || {}; e.board = {};
    for (const t of Object.keys(w.towns)) {
      if (w.towns[t].fallen) { e.board[t] = []; continue; }
      const L = (old[t] || []).filter((m) => postOk(w, t, m) && w.rng.next() > 0.12), n = clamp(1 + Math.floor(w.residents(t, true).length / 9) + (w.rng.next() < 0.4 ? 1 : 0), 1, 5), mine = e.missions || [];   /* 남이 가져가기도 한다 */
      if (L.length < n) {
        let P = boardIdeas(w, t).filter(([, m]) => !L.some((q) => samePost(q, m)) && !mine.some((q) => !q.done && samePost(q, m)));
        if (!P.length && !L.length) P = boardIdeas(w, t, true).slice(0, 4);   /* 금고가 빈 마을도 부탁은 붙는다 */
        while (L.length < n && P.length) { const i = P.indexOf(w.rng.choices(P, P.map(([v]) => v))), m = P.splice(i, 1)[0][1]; P = P.filter(([, q]) => q.type !== m.type || (m.type === "fetch" && q.item !== m.item)); L.push({ ...m, board: t, day: w.day, till: w.day + w.rng.randint(2, 6) }); }
      }
      e.board[t] = L;
    }
  }
  /** 길목의 산적이 사라졌다 (쫓았거나 달랬거나 보냈거나): 그 일을 맡았으면 마친다 */
  function onBandits(w, town) { for (const m of EX(w).missions.filter((q) => !q.done && q.type === "bandits" && q.town === town)) completeMission(w, m, `${w.towns[town].name} 길목이 다시 열렸다.`); }
  function takeBoard(w, town, i) {
    const e = EX(w), m = (e.board && e.board[town] || [])[i];
    if (!m) return "이미 누가 가져간 의뢰다.";
    if (!addMission(w, { ...m })) return "미션을 더 맡을 수 없다 (최대 6개).";
    e.board[town].splice(i, 1);
    return `의뢰를 맡았다: ${missionTitle(w, m)}`;
  }
  function deliverToBoard(w) {
    const e = EX(w), out = [];
    for (const m of e.missions) if (!m.done && !giverOf(w, m) && m.board === w.player.town && (m.ready || (m.type === "fetch" && G.has(w, m.item, m.n)))) { if (!m.ready) G.take(w, m.item, m.n); completeMission(w, m, "", true); out.push(m); }
    return { n: out.length, gold: out.reduce((a, m) => a + m.reward, 0) };
  }

  // ================================================================ 대화
  function tone(n) {
    const t = n.traits;
    if (t.kindness > 0.68) return "warm";
    if (t.greed > 0.68) return "greedy";
    if (t.bravery > 0.72) return "bold";
    if (t.ambition > 0.72) return "proud";
    if (t.bravery < 0.3) return "shy";
    return "plain";
  }
  /* 사건 문장(신문 문체 '…했다')을 그 사람의 입말로. how: heard(들은 것) · seen(직접 본 것) · remind(따질 때 '…했지')
   *  말투(tone)에 따라 끝맺음이 다르다: 들은 것 → 했대요 / 했대(bold) / 했다더군요(proud) / 했다지 뭐예요(greedy),
   *  본 것 → 했더라고요 / 했더라 / 했더군요. 듣는 사람(플레이어)과 말하는 사람 자신의 이름은 '당신'·'저'로 바꾼다 */
  const JONG = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : -1; };
  const dropJong = (ch) => String.fromCharCode(ch.charCodeAt(0) - JONG(ch));
  const ENDS = {
    heard: { warm: "대요", plain: "대요", shy: "대요", bold: "대", proud: "다더군요", greedy: "다지 뭐예요" },
    seen: { warm: "더라고요", plain: "더라고요", shy: "더라고요", bold: "더라", proud: "더군요", greedy: "더라고요" },
    remind: { _: "지" }, join: { _: "고" },
  };
  function endClause(c, tn, how) {
    const m = /^(.*?)(것이다|이다|는다|다)(\s*(?:\(.*\))?)$/.exec(c);
    if (!m) return c;
    let [, head, end, tail] = m;
    const E = ENDS[how][tn] || ENDS[how]._ || ENDS[how].plain;
    if (end === "것이다") return head + (how === "heard" ? { bold: "거래", proud: "거라더군요", greedy: "거라지 뭐예요" }[tn] || "거래요" : "거" + (how === "remind" ? "였지" : "더라고요")) + tail;
    if (end === "이다" && JONG(head.slice(-1)) === 0) { head += ""; end = "다"; return head + (how === "heard" ? { bold: "래", proud: "라더군요", greedy: "라지 뭐예요" }[tn] || "래요" : E) + tail; } // 붉은재이다 → 붉은재래요
    if (how === "join") { // 앞 문장은 '…했고,'로 잇는다
      if (end === "것이다") return head + "것이고" + tail;
      if (end === "이다") return head + "이고" + tail;
      if (end === "는다") return head + "고" + tail;
      const l = head.slice(-1);
      return (JONG(l) === 4 && !/[었았였했]$/.test(l) ? head.slice(0, -1) + dropJong(l) : head) + "고" + tail;
    }
    if (end === "이다") return head + (how === "heard" ? { bold: "이래", proud: "이라더군요", greedy: "이라지 뭐예요" }[tn] || "이래요" : "이" + E) + tail;
    if (end === "는다") return head + (how === "heard" ? "는" + E : E) + tail; // 먹는다 → 먹는대요 / 먹더라고요
    const last = head.slice(-1);
    if (how !== "heard" && JONG(last) === 4 && !/[었았였했]$/.test(last)) return head.slice(0, -1) + dropJong(last) + E + tail; // 모신다 → 모시더라고요
    return head + E + tail;
  }
  /** 반말하는 사람(bold)은 이어지는 말도 반말로: '…해요.' → '…해.', '…이에요.' → '…이야.' */
  function voice(n, text) {
    if (tone(n) !== "bold") return text;
    return text.replace(/안녕하세요/g, "안녕").replace(/(그래|좋아|글쎄|맞아|잡아|고마워|미안해)요,/g, "$1,").replace(/(하|드|주|오|가|보|마|되|이)세요([.!?…,])/g, (_, a, b) => ({ 하: "해", 드: "먹어", 주: "줘", 오: "와", 가: "가", 보: "봐", 마: "마", 되: "돼", 이: "이에" })[a] + "요" + b).replace(/그쵸\?/g, "그치?").replace(/아니에요/g, "아니야").replace(/^네, /, "응, ").replace(/이에요([.!?…,])/g, "이야$1").replace(/예요,/g, "야,").replace(/더라고요/g, "더라").replace(/예요([.!?…])/g, "야$1").replace(/죠([.!?…])/g, "지$1").replace(/요([.!?…])/g, "$1").replace(/요$/, "").replace(/(^|[\s,.!?…"“])저는/g, "$1나는").replace(/(^|[\s,.!?…"“])제가/g, "$1내가").replace(/(^|[\s,.!?…"“])저도/g, "$1나도").replace(/(^|[\s,.!?…"“])저랑/g, "$1나랑").replace(/(^|[\s,.!?…"“])제 /g, "$1내 "); // 낱말 앞에서만 ('어제'의 '제'는 그대로)
  }
  function speak(w, n, text, how = "heard") {
    const p = w.player, tn = tone(n), banmal = tn === "bold";
    const sub = (name, forms) => { if (!name) return; text = text.replace(new RegExp("(?<![가-힣])" + name + "(에게|한테|이|가|을|를|은|는|과|와|의)?(?=[\\s,.·]|$)", "g"), (_, j) => forms[j || ""] ?? forms[""]); };
    if (p && p.name !== n.name) sub(p.name, banmal ? { 이: "네가", 가: "네가", 을: "너를", 를: "너를", 은: "너는", 는: "너는", 과: "너와", 와: "너와", 의: "네", 에게: "너에게", 한테: "너한테", "": "너" } : { 이: "당신이", 가: "당신이", 을: "당신을", 를: "당신을", 은: "당신은", 는: "당신은", 과: "당신과", 와: "당신과", 의: "당신의", 에게: "당신에게", 한테: "당신한테", "": "당신" });
    sub(n.name, banmal ? { 이: "내가", 가: "내가", 을: "나를", 를: "나를", 은: "나는", 는: "나는", 과: "나와", 와: "나와", 의: "내", 에게: "나에게", 한테: "나한테", "": "나" } : { 이: "제가", 가: "제가", 을: "저를", 를: "저를", 은: "저는", 는: "저는", 과: "저와", 와: "저와", 의: "제", 에게: "저에게", 한테: "저한테", "": "저" });
    const cs = text.replace(/ \(원인: [^)]*\)/g, "").replace(/\.\s*$/, "").split(/(?<=다)\. /);
    return cs.map((c, i) => endClause(c, tn, i < cs.length - 1 ? "join" : how)).join(", ") + (how === "remind" ? "" : ".");
  }
  const m_seen = (m) => (m && m.f ? "seen" : "heard");
  function tier(w, n) {
    const p = w.player;
    if (p.spouse === n.id) return "spouse";
    if (p.lover === n.id) return "lover";
    if (family(p).has(n.id)) return "family";
    const op = opinion(n, p.id);
    return op <= -25 ? "hostile" : op < 8 ? (n.known.size && [...n.known].some((id) => { const e = w.events[id]; return e && (e.actor === p.id || e.target === p.id); }) ? "acq" : "stranger") : op < 40 ? "acq" : op < 70 ? "friend" : "close";
  }
  const TIMEW = (w) => { const h = G.hour(w); return h >= 28 ? "새벽" : h >= 22 ? "밤" : h < 11 ? "아침" : h < 14 ? "점심" : h < 19 ? "오후" : "저녁"; };
  const GREET = {
    stranger: { warm: ["처음 보는 얼굴이네요. 어서 와요, {town}에 온 걸 환영해요.", "안녕하세요! 이 마을은 처음이세요?"], greedy: ["볼일 있으면 빨리 말해요. 시간이 돈이라서요.", "흠, 처음 보는데… 뭘 팔러 왔어요, 사러 왔어요?"], bold: ["넌 누구지? 처음 보는 얼굴인데.", "어이, 새로 온 녀석이군."], proud: ["저를 모르세요? 이 마을에서는 다들 아는데.", "처음 뵙겠습니다. 저는 {self:이라고/라고} 합니다. 기억해 두세요."], shy: ["아, 아… 안녕하세요…", "저, 저한테 무슨 볼일이라도…?"], plain: ["안녕하세요. 처음 뵙네요.", "어서 오세요. 무슨 일이세요?"] },
    acq: { warm: ["{me}! 좋은 {time:이에요/예요}.", "{me}, 잘 지냈어요?"], greedy: ["아, {me}. 오늘은 뭐 좋은 일 있어요?", "{me} 왔어요? 돈 될 얘기라면 언제든 환영이에요."], bold: ["{me}, 무슨 일이야?", "오, {me}. 심심하던 참이었는데."], proud: ["{me} 씨군요. 오늘도 바쁘시죠?", "아, {me}. 마침 잘 왔어요."], shy: ["아, {me}… 안녕하세요.", "{me}… 오늘 날씨 좋네요."], plain: ["{me}, 좋은 {time:이에요/예요}.", "{me}. 오늘 어때요?"] },
    friend: { warm: ["{me}! 안 그래도 보고 싶었어요.", "어머, {me}! 오늘은 뭐 하고 지냈어요?"], greedy: ["{me}! 오늘은 제가 한 잔 살… 생각은 없지만, 반가워요.", "{me}, 마침 좋은 정보가 있는데 들어 볼래요?"], bold: ["{me}! 오늘 한판 붙어 볼까? 농담이야.", "어이, {me}! 반갑다."], proud: ["{me}. 당신을 만나면 기분이 좋아요.", "{me}, 오늘 일은 잘 풀렸어요?"], shy: ["{me}! 와 줘서… 기뻐요.", "아, {me}… 헤헤."], plain: ["{me}! 반가워요.", "{me}, 오늘도 왔네요."] },
    close: { warm: ["{me}~! 내 소중한 친구!", "{me:이/가} 오니까 하루가 밝아지네요."], greedy: ["{me:이라면/라면} 이건 공짜로 알려 줄 수 있죠.", "{me}, 당신은 특별하니까."], bold: ["{me}! 내 등을 맡길 수 있는 건 너뿐이야.", "오, 내 친구 {me}!"], proud: ["{me}, 당신만큼 믿는 사람은 없어요.", "{me}, 기다리고 있었어요."], shy: ["{me}… 사실 기다리고 있었어요.", "{me:이랑/랑} 있으면 마음이 편해요."], plain: ["{me}! 늘 반가워요.", "{me}, 왔어요?"] },
    hostile: { warm: ["…{me}. 무슨 일이죠.", "솔직히 지금은 얼굴 보기가 힘드네요."], greedy: ["뭐야, 또 너야? 돈 갚으러 왔으면 모를까.", "할 말 없으면 가."], bold: ["또 너냐. 한 대 맞고 싶어서 왔어?", "꺼져. 기분 나쁘니까."], proud: ["당신과 말 섞을 시간 없습니다.", "흥. 무슨 볼일이죠?"], shy: ["…왜, 왜 왔어요.", "…"], plain: ["…무슨 일이에요.", "용건만 말해요."] },
    spouse: { _: ["여보! {meal}은 먹었어요?", "{me}, 오늘 일찍 들어와요.", "당신 왔어요?"] },
    lover: { _: ["{me}! 보고 싶었어.", "{me}… 오늘도 만나서 좋다.", "어, {me}! 마침 네 생각 하고 있었어."] },
    family: { _: ["{me:아/야}, 밥은 먹고 다니니?", "오, {me}! 가족끼리 이렇게 마주치니 좋구나.", "{me}, 별일 없지?"] },
  };
  const realmRuledBy = (w, n) => Object.values(w.nations || {}).find((N) => N.ruler === n.id && (N.ended === undefined || N.ended === null)) || null;
  /** 아이의 나이: 0 아직 말 못 하는 아기 · 1 꼬마 · 2 다 커 가는 아이 (겨레마다 어른 나이가 다르다) */
  const kidStage = (n) => { const f = A.age(n) / A.adultAge(n.race); return f < 0.15 ? 0 : f < 0.45 ? 1 : 2; };
  const KID_HI = [[], ["안녕하세요!", "누구예요?", "이거 봐요! 돌멩이예요."], ["안녕하세요!", "어, 안녕하세요. 엄마 아빠 찾아요?", "저 지금 심심했어요!"]];
  /** 아이가 하는 이야기: 제 부모 · 글방 · 놀이, 그리고 어른들 얼굴로 아는 세상 */
  function kidTalk(w, n) {
    const par = n.parents.map((id) => w.npcs[id]).filter((q) => q && q.alive && q.town === n.town && q.controller !== "player"), c = [], big = kidStage(n) === 2;
    if (par.length) { const q = par[n.id % par.length], J = (A.JOBS[q.job] || {}).name; c.push(realmRuledBy(w, q) ? `우리 ${jo(q.name, "이/가")} 이 나라에서 제일 높아요. 그런데 집에선 코 골아요.` : big ? `${jo(q.name, "은/는")} ${J} 일을 해요. 저는 다른 걸 해 보고 싶기도 해요.` : `${jo(q.name, "은/는")} ${jo(J, "이에요/예요")}. 저도 크면 할 거예요!`); }
    else if (n.parents.length) c.push("저는 다른 어른들이랑 살아요. 괜찮아요, 이제.");
    if (big && w.residents(n.town, true).some((x) => x.job === "priest")) c.push(A.knows(n, "letters") ? "글방에서 이제 계산을 배워요. 글이 더 재밌었는데." : "글방에서 글을 배워요. 제 이름은 쓸 줄 알아요!");
    if (w.war.active) c.push(big ? "어른들이 밤마다 전선 얘기만 해요. 제가 들으면 뚝 그쳐요." : "밤에 어른들이 작게 얘기해요. 무서운 얘기예요.");
    c.push(...(big ? ["얼른 어른이 되고 싶어요. 그러면 다른 마을도 가 볼 거예요."] : ["아까 개구리 봤어요! 이만해요!", "저 이제 혼자 신발 신어요."]));
    return pick(w, c);
  }
  /* 세상 형편 (docs/DIVERSITY.md 9장): 이 세계에 정말 있는 일만, 그 사람이 겪은 자리에서 말한다.
   * [열쇠, 말, 무게]. 겪은 사람(다녀온 사람 · 잃은 사람 · 떠나온 사람 · 왕의 식구)의 말이 무겁다 */
  function worldLines(w, n) {
    const W = w.war, t = w.towns[n.town], N = (w.nations || {})[t.nation], out = [], tn = tone(n), vet = n.flags.has("veteran"), add = (k, v, ...L) => out.push([k, L[(n.id + w.day) % L.length], v]);
    const F = A.lostTowns(w)[0], aim = F && W.active ? A.aimOf(w) : null, ago = (d) => { const y = Math.round((w.day - d) / A.DPY); return y < 1 ? "얼마 전" : y === 1 ? "지난해" : ["", "", "2년 전", "3년 전", "4년 전"][y] || `${y}년 전`; };
    if (n.fled && w.towns[n.fled]) add("fled", 3, `저는 ${w.towns[n.fled].name}에서 왔어요. 문도 못 잠그고 나왔죠.`, `${w.towns[n.fled].name} 집이 아직 서 있을까요. 자꾸 그 생각만 해요.`);
    else if (F) add("fallen", 2, `${jo(F.name, "이/가")} 마왕군 손에 넘어갔잖아요. ${!aim ? "언제쯤 되찾을까요." : aim === t ? "다음은 우리 마을이래요." : `다음은 ${jo(aim.name, "이래요/래요")}.`}`, `${F.name}에서 온 사람들 얼굴을 못 보겠어요.`);
    if (t.ruin > 0) add("ruin", 2.5, ...(t.fell !== undefined ? ["지붕부터 얹었어요. 벽에 밴 탄내는 아직 안 빠지네요.", "우리 집은 벽만 남았더라고요. 그래도 돌아오니 좋아요."] : ["지난번에 불탄 집을 다 같이 고치는 중이에요.", "밤에 북쪽에서 소리만 나도 다들 깨요."]));
    if (W.active) {
      if (aim === t) add("aim", 3, ...(n.traits.bravery > 0.6 ? ["마왕군이 우리 마을을 노린대요. 오라고 해요. 저도 나설 거예요.", "북쪽 문간에 나무를 쌓아 뒀어요. 그냥 내줄 순 없죠."] : ["마왕군이 우리 마을을 노린대요. 짐은 벌써 싸 뒀어요.", "밤마다 북쪽 길부터 봐요. 이제 우리 차례라잖아요."]));
      if (W.drive) add("drive", 2, "마왕이 총공세를 명했대요. 요 며칠 북쪽 하늘이 밤에도 붉어요.", "총공세가 한창이래요. 이번 고비만 넘기면 좋겠는데.");
      if (n.job === "blacksmith") add("war", 2, "요즘 칼 주문이 많아요. 괭이는 뒷전이에요.");
      else if (vet) add("war", 2, "싸움 얘기만 나오면 옛 상처가 욱신거려요.");
      else if (JOBS[n.job] && JOBS[n.job].food) add("war", 1.2, "수확한 것 절반은 북쪽으로 가는 것 같아요. 싸우는 사람도 먹어야죠.", "북쪽에 보낼 몫을 따로 떼어 놔요. 아깝다는 말은 못 하겠어요.");
      const [bad, good, still] = { bold: ["전선이 자꾸 밀린대요. 여기까지 오면 저도 나설 거예요.", "전선이 북쪽으로 올라갔대요. 이번엔 끝을 봐야죠.", "북쪽 전선은 제자리걸음이래요. 나라도 가 봐야 하나 싶어요."], shy: ["전선이 자꾸 밀린대요. 짐은 벌써 싸 뒀어요.", "이기고 있다는데… 그래도 밤엔 문을 꼭 잠가요.", "북쪽에서 연기가 보였대요. 헛소문이겠죠?"], greedy: ["전선이 밀릴 때마다 물가가 출렁여요. 잠이 안 와요.", "이기고 있대요. 끝나면 시세가 어떻게 될지 미리 계산해 둬야죠.", "싸움이 길어지니까 다들 지갑을 닫아요."], warm: ["전선이 자꾸 밀린대요. 피난 오는 사람이 있으면 방 하나 내줄 거예요.", "전선이 북쪽으로 올라갔대요. 다들 무사히 돌아왔으면 좋겠어요.", "북쪽 전선은 제자리걸음이래요. 나간 사람들 밥은 먹는지."], proud: ["전선이 밀린다더군요. 윗사람들이 하는 일이 그렇죠.", "이번엔 끝날 겁니다. 제 말이 맞을 거예요.", "북쪽은 제자리걸음이라더군요. 저라면 다르게 했을 텐데."] }[tn] || ["전선이 자꾸 밀린대요. 짐을 싸 둔 집도 있어요.", "전선이 북쪽으로 올라갔대요. 이번엔 끝날지도 몰라요.", "북쪽 전선은 제자리걸음이래요. 겨울 전엔 끝나야 할 텐데."];
      add("front", 1.5, W.front < 35 ? bad : W.front > 65 ? good : still);
    } else if (W.needLord) {
      const v = w.chronicle.map((id) => w.events[id]).filter((e) => e && e.kind === "victory").pop(), h = v && v.actor !== null ? w.npcs[v.actor] : null;
      if (h) add("peace", 2, h.id === n.id ? "마왕성 얘기는 별로 하고 싶지 않아요. 꿈에 나와서요." : `${jo(h.name, "이/가")} 마왕을 쓰러뜨렸잖아요. ` + ({ bold: "저도 따라갔어야 했는데.", greedy: "길이 열리니까 장사가 다시 돌아요.", warm: "돌아오지 못한 사람들 몫까지 잘 살아야죠.", shy: "…그래도 가끔 북쪽을 봐요.", proud: "저도 한몫했다고 생각해요." }[tn] || "그날 밤엔 아무도 안 잤어요."));
      else add("peace", vet && !(w.natWarHist || []).length ? 2.5 : 1.2, vet && !(w.natWarHist || []).length ? "앞의 마왕이 쓰러질 때 저도 거기 있었어요. 이제 좀 쉬어야죠." : n.traits.bravery < 0.4 ? "북쪽 마왕 자리가 비었대요. 조용하니까 더 불안해요." : "북쪽 마왕 자리가 비었대요. 이런 때 실컷 놀아 둬야죠.");
    } else add("quiet", 0.6, n.traits.bravery < 0.4 ? `북쪽 마계에 ${jo(A.lordName(w), "이/가")} 산대요. 내려오지만 않으면 좋겠어요.` : "북쪽은 조용해요. 싸움 얘기 없는 게 제일 좋은 거죠.");
    const NW = w.natWar, mine = NW && [NW.a, NW.b].includes(t.nation);
    if (NW) add("natwar", mine ? 2.5 : 1, mine ? `${jo(A.nationName(w, NW.a === t.nation ? NW.b : NW.a), "과/와")} 싸우는 중이에요. 거기 사는 사람들도 우리랑 똑같을 텐데.` : `${jo(A.nationName(w, NW.a), "과/와")} ${jo(A.nationName(w, NW.b), "이/가")} 싸운대요. 우리 마을엔 안 왔으면 좋겠어요.`);
    const H = !mine && (w.natWarHist || []).filter((x) => [x.a, x.b].includes(t.nation) && w.day - x.end < 5 * A.DPY).pop();
    if (H) {
      const foe = A.nationName(w, H.a === t.nation ? H.b : H.a), at = (w.towns[H.town] || {}).name;
      if (vet) add("oldwar", 3, `${ago(H.end)} ${at} 싸움에 나갔어요. 같이 간 사람이 다 돌아오진 못했죠.`);
      else if (n.flags.has("widowed") && (n.lateSpouse === null || n.lateSpouse === undefined)) add("oldwar", 3, `${ago(H.end)} ${at} 싸움에서 짝을 잃었어요. 이름은… 다음에 얘기할게요.`);
      else add("oldwar", n.town === H.town ? 2 : 1, n.traits.kindness > 0.6 ? `${foe} 사람들하고도 이젠 그만 미워할 때가 됐죠.` : `${foe} 사람은 아직 좀 껄끄러워요. ${ago(H.end)} 일이 있으니까요.`);
    }
    { const m = moodOf(w, t.id).find(([k]) => A.mindWord(n, k, "mood", 1) !== null); if (m && m[0] !== "race:" + n.race && !(m[0].startsWith("crown:") && N && N.ruler === w.player.id)) { const L = A.mindWord(n, m[0], "mood", m[1]); if (L) add("mood" + m[0] + m[1], 2, L); } }
    const Z = w.residents(t.id, true).find((x) => x !== n && stirrer(w, x));   /* 마을에 나라를 따로 세우려는 사람이 있다 */
    if (Z) add("stir", 2.5, n.follows === Z.id ? `저도 ${jo(Z.name, "이랑/랑")} 같이하기로 했어요. 우리 나라를 세울 거예요.` : opinion(n, Z.id) < 0 ? `${jo(Z.name, "이/가")} 새 나라를 세우겠대요. 말은 참 쉽죠.` : n.traits.bravery > 0.6 ? `${jo(Z.name, "이/가")} 사람을 모아요. 저도 솔깃하긴 해요.` : `${jo(Z.name, "이/가")} 따로 나라를 세우겠대요. 괜히 싸움이나 안 나면 좋겠어요.`);
    const K = N && N.ruler !== null && N.ruler !== undefined ? w.npcs[N.ruler] : null;
    if (K && K.alive && K !== n && K.controller !== "player") {
      const kin = family(n).has(K.id), word = N.rulerTitle || "국왕", our = `우리 ${jo(word, "은/는")}`;
      if (kin) add("king", 3, `${jo(K.name, "이/가")} ${jo(word, "이/가")} 되고 나서 집이 조용할 날이 없어요.`);
      else add("king", 1, N.founder === K.id ? `이 나라는 ${jo(K.name, "이/가")} 세웠어요. 저도 처음엔 안 믿었죠.` : {
        blood: tn === "proud" ? `${our} 부모를 잘 만났죠. 그뿐이에요.` : `${our} 부모 뒤를 이었어요. 잘할지는 두고 봐야죠.`,
        rich: tn === "greedy" ? `${our} 나라에서 금화가 제일 많아요. 배울 점이 있어요.` : tn === "warm" ? `${our} 부자예요. 그 돈으로 길이라도 고쳐 주면 좋을 텐데.` : `${our} 부자예요. 우리 사정을 알기나 할지.`,
        kind: tn === "greedy" ? `${our} 너무 물러요. 금고가 남아날지 모르겠어요.` : tn === "bold" ? `${our} 사람은 좋아요. 싸움이 나면 걱정이지만.` : `${our} 마음이 너그러워요. 그래서 다들 따르죠.`,
        brave: tn === "bold" ? `${our} 맨 앞에서 싸우는 사람이에요. 저도 그런 사람은 따르죠.` : tn === "shy" ? `${our} 싸움을 겁내지 않아요. 저는 그게 제일 겁나요.` : `${our} 싸움을 겁내지 않아요. 든든한데 좀 불안하기도 해요.`,
        old: tn === "warm" ? `${our} 나이가 많아요. 요즘 기침을 하신다던데.` : tn === "proud" ? `${our} 나이가 많아서 된 거예요. 저도 오래 살면 되겠네요.` : `${our} 나이가 많아요. 다음은 누가 될지 다들 속으로 따져 봐요.`,
      }[N.how] || (tn === "greedy" ? `${jo(K.name, "은/는")} 이름으로 먹고사는 사람이죠. 부럽네요.` : tn === "warm" ? `${jo(K.name, "은/는")} 길에서 만나면 먼저 인사해요. 왕인데도요.` : `${jo(K.name, "을/를")} 모르는 사람은 없죠. 이름값을 하는지는 모르겠지만.`));
    }
    if (K && K === w.player && K.alive) add("king", 2, ...({ firm: tn === "bold" || tn === "proud" ? ["이제 아무도 우리를 얕보지 못해요."] : ["싸움이 날까 봐 조금 무서워요. 그래도 믿을게요."], mild: tn === "greedy" ? ["마탑에 보내는 돈이 좀 많지 않아요?"] : ["요즘은 이웃 나라 사람들도 웃으면서 지나가요."] }[K.reign] || [`${jo(N.rulerTitle || "국왕", "이/가")} 바뀌어도 밭일은 그대로네요. 저는 그게 좋아요.`]));
    else if (K && K.alive && K !== n && (A.isElder(K) || K.ill)) {   /* 왕이 늙거나 앓으면 다음 사람 이야기가 돈다 */
      const h = A.nextKing(w, N).heir; if (h && h !== n) add("heir", 2, h === w.player ? `다음 ${jo(N.rulerTitle || "국왕", "은/는")} ${h.name}님이라고들 해요. 들었어요?` : `다음 ${jo(N.rulerTitle || "국왕", "은/는")} ${jo(h.name, "이라고/라고")}들 해요.`);
    }
    const mineN = realmRuledBy(w, n), soft = n.traits.kindness > 0.5;   /* 다스리는 사람은 제 나라 · 제 마을 살림을 말한다 */
    if (mineN) {
      const at = Object.values(w.towns).filter((x) => x.nation === mineN.id && !x.fallen), k = w.alive().filter((x) => x.at_war && at.some((q) => q.id === x.town)).length;
      if (W.active && k) add("rule", 4, soft ? `북쪽에 나간 사람이 ${k}명이에요. 이름은 다 외웠어요.` : `북쪽에 ${k}명을 보냈어요. 더 보내야 할지도 몰라요.`);
      const ties = Object.keys(w.nations).filter((id) => id !== mineN.id && Object.values(w.towns).some((x) => x.nation === id && !x.fallen)).map((id) => [id, A.tieOf(w, mineN.id, id)]).sort((a, b) => a[1] - b[1]), lo = ties[0], hi = ties[ties.length - 1];
      if (!mine && lo && lo[1] < -35) add("tie", 3.5, soft ? `${A.nationName(w, lo[0])}에서 온 편지를 아직 못 뜯었어요. 좋은 말일 리가 없죠.` : `${jo(A.nationName(w, lo[0]), "이/가")} 자꾸 신경을 건드려요. 참는 데도 끝이 있어요.`);
      else if (hi && hi[1] > 40) add("tie", 3, `${A.nationName(w, hi[0])}하고는 말이 잘 통해요. 서로 어려울 때 돕기로 했어요.`);
      else if (hi) add("tie", 2.5, `${A.nationName(w, hi[0])}하고는 그럭저럭 지내요. 가까운 것도 먼 것도 아니에요.`);
    }
    if ((mineN || t.chief === n.id) && !t.worry) add("purse", 2.4, (t.treasury || 0) < 60 ? `${t.name} 금고가 ${(t.treasury || 0) < 10 ? "텅 비었어요" : "얼마 안 남았어요"}. 길 하나 고치는 데도 계산을 세 번 해요.` : (t.treasury || 0) > 300 ? `${t.name} 금고는 넉넉해요. 어디에 쓸지로 다들 말이 많죠.` : `${t.name} 살림은 그럭저럭 돌아가요.`);
    else if (t.chief === n.id) add("purse", 3, "겨울 양식을 세어 봤어요. 빠듯해요.");
    const gone = w.chronicle.map((id) => w.events[id]).filter((e) => e && e.kind === "nation_founded" && e.data && e.data.from === n.town && w.day - e.day < A.DPY).pop();
    if (gone && w.npcs[gone.actor]) add("gone", 2, `${jo(w.npcs[gone.actor].name, "이/가")} 사람들을 데리고 떠난 뒤로 마을이 휑해요.`);
    return out;
  }
  /** 첫 만남의 자기소개: 이름·하는 일·사는 곳, 그리고 그 사람다운 한마디(가족·꿈·성격·종족) — 말투(tone)대로 */
  function introduce(w, n) {
    const tn = tone(n), J = (A.JOBS[n.job] || {}).name || "일꾼", Jw = J.replace(/ 주인$/, ""), T = w.towns[n.town].name, R = (A.RACES[n.race] || {}).name || "";
    const nm = n.title ? `${n.title} ${n.name}` : n.name;
    const N = realmRuledBy(w, n), chief = !N && w.towns[n.town].chief === n.id;   /* 다스리는 사람은 하는 일이 아니라 맡은 자리로 저를 알린다 */
    const seat = N ? `${A.nationName(w, N.id)}의 ${N.rulerTitle || "국왕"}` : `${T}의 촌장`, me = jo(n.name, "이에요/예요");
    const head = N || chief ? {
      warm: `저는 ${jo(n.name, "이라고/라고")} 해요. ${jo(N ? A.nationName(w, N.id) : T, "을/를")} 돌보고 있어요.`, greedy: `${jo(n.name, "이에요/예요")}. ${jo(seat, "이죠/죠")}.`, bold: `난 ${n.name}. ${jo(seat, "이다/다")}.`,
      proud: `${seat} ${n.name}입니다.`, shy: `저, 저는 ${me}… 어쩌다 보니 ${jo(seat, "이에요/예요")}.`, plain: `${me}. ${jo(seat, "이에요/예요")}.`,
    }[tn] : {
      warm: `저는 ${jo(n.name, "이라고/라고")} 해요. ${T}에서 ${Jw} 일을 하고 있어요.`,
      greedy: `${jo(n.name, "이에요/예요")}. ${Jw} 일로 먹고살아요. ${J === "상인" ? "조건 좋은 거래라면 언제든 환영이에요." : "일한 만큼은 꼭 받는 편이에요."}`,
      bold: `난 ${n.name}. ${jo(J, "이다/다")}. ${T}에서 내 이름 모르면 간첩이지.`,
      proud: `${nm}입니다. ${T}의 ${jo(J, "이지요/지요")}. 아마 들어 보셨을 거예요.`,
      shy: `저, 저는 ${jo(n.name, "이에요/예요")}… ${Jw} 일을 해요.`,
      plain: `${jo(n.name, "이에요/예요")}. ${T}에서 ${Jw} 일을 해요.`,
    }[tn];
    const bits = [];
    if (N) bits.push(N.founder === n.id ? "빈 땅에서 시작한 나라예요." : { blood: "부모님 뒤를 이었어요.", fame: "이름이 좀 알려지니 이 자리까지 왔네요.", old: "나이가 많다고 다들 떠맡기더라고요.", brave: "전쟁터에서 앞장섰더니 이 자리까지 왔네요.", kind: "다들 등을 떠밀어서 맡았어요.", rich: "금화가 좀 있다고 앉혀 놓은 자리죠." }[N.how] || "");
    if ((N || chief) && !n.retired) bits.push(`${Jw} 일도 아직 하고 있어요.`);
    const sp = n.spouse !== null && w.npcs[n.spouse] && w.npcs[n.spouse].alive ? w.npcs[n.spouse] : null;
    const kids = n.children.map((c) => w.npcs[c]).filter((c) => c && c.alive && !A.isAdult(c));
    if (sp) bits.push(kids.length ? `${jo(sp.name, "이랑/랑")} 아이 ${kids.length === 1 ? jo(kids[0].name, "이랑/랑") : (["", "", "둘", "셋", "넷", "다섯"][kids.length] || kids.length + "명") + "이랑"} 같이 살아요.` : `${jo(sp.name, "이랑/랑")} 같이 살아요.`);
    else if (n.flags.has("widowed")) bits.push("먼저 간 사람 생각을 아직도 해요.");
    if (n.race !== "human" && n.race !== w.player.race && R && !sp) bits.push(`보시다시피 ${jo(R, "이에요/예요")}.`);
    if (n.retired) bits.push("이젠 은퇴하고 쉬엄쉬엄 지내요.");
    else if (n.apprentice && w.npcs[n.apprentice.master]) bits.push(`${w.npcs[n.apprentice.master].name} 밑에서 배우는 중이에요.`);
    if (n.flags.has("veteran")) bits.push("전쟁터에도 다녀왔죠.");
    const t = n.traits, like = t.kindness > 0.7 ? "사람 돕는 걸 좋아해요" : t.bravery > 0.75 ? "겁나는 게 별로 없어요" : t.ambition > 0.75 ? "언젠가 큰일을 해 보고 싶어요" : t.greed > 0.7 ? "금화 세는 게 제일 즐거워요" : null;
    if (like && bits.length < 3 && !(n.title && /큰일/.test(like))) bits.push(tn === "bold" ? like.replace(/요$/, "") + "." : like + ".");
    const tail = bits.filter(Boolean).slice(0, 2).map((b) => (tn === "bold" ? b.replace(/이에요\.$/, "이야.").replace(/예요\.$/, "야.").replace(/요\.$/, ".").replace(/죠\.$/, "지.") : b)); // 반말하는 사람은 끝까지 반말
    return [head, ...tail].join(" ") + (tn === "warm" ? " 잘 부탁해요!" : tn === "shy" ? " …잘 부탁드려요." : "");
  }
  /** 그 사람이 먼저 다가와 말을 걸 때의 첫마디: 바쁘다 · 볼일 있으면 빨리 같은 말은 하지 않는다 */
  const CALL = { stranger: ["저기요, 잠깐만요.", "저기, 실례지만 잠깐 괜찮아요?"], acq: ["{me}! 마침 잘 만났어요.", "아, {me}. 잠깐 얘기 좀 해요."], close: ["{me}! 찾고 있었어요.", "{me}, 잠깐 와 봐요!"] };
  function greeting(w, n, byThem) {
    const p = w.player, tn = tone(n);
    if (byThem) { const tr = tier(w, n), first = !(EX(w).met || {})[n.id]; return fill(pick(w, CALL[first || ["stranger", "hostile"].includes(tr) ? "stranger" : ["friend", "close", "lover", "spouse", "family"].includes(tr) ? "close" : "acq"]), { me: p.name }); }
    let tr = tier(w, n); if (tr === "stranger" && (EX(w).met || {})[n.id] !== undefined) tr = "acq";   /* 한 번 본 사람은 처음 보는 얼굴이 아니다 */
    if (!(EX(w).met || {})[n.id] && ["acq", "friend", "close"].includes(tr)) tr = "stranger"; // 처음 만났으면 아직 이름을 모른다
    const firstMeet = !(EX(w).met || {})[n.id];
    const pool0 = GREET[tr][tn] || GREET[tr]._ || GREET.acq.plain;
    const pool = firstMeet ? (pool0 || []).filter((x) => !x.includes("{self")) : pool0; // 곧 자기소개를 하니 인사에서 이름을 미리 말하지 않는다
    const kidHi = !A.isAdult(n) && tr !== "hostile" ? (n.parents.includes(p.id) ? ["어디 갔다 왔어요? 기다렸어요!", "왔다! 같이 놀아요!"] : KID_HI[kidStage(n)]) : null;
    const other = !kidHi && !firstMeet && tr !== "hostile" ? helloMore(w, n, tr) : null;   /* 함께 겪은 일 · 겨레 · 그날 기분 */
    const H = (EX(w).hi = EX(w).hi || {}), again = H[n.id] === w.day && !kidHi && tr !== "hostile" ? pick(w, ["네, {me}. 더 할 말 있어요?", "왜요, 뭐 잊은 거 있어요?", "네, 말해요."]) : null; H[n.id] = w.day;   /* 오늘 이미 이야기한 사이 */
    let s = fill(again || other || pick(w, kidHi && kidHi.length ? kidHi : pool && pool.length ? pool : pool0), { me: p.name, time: TIMEW(w), meal: G.hour(w) < 11 ? "아침" : G.hour(w) < 17 ? "점심" : "저녁", town: w.towns[n.town].name, self: n.name });
    if (n.hunger >= 3) s += " …배가 너무 고프네요.";
    else if (n.health < 5) s += " 몸이 좀 안 좋아서요.";
    if (A.asleep(w, n)) s = "이 시간에 무슨 일이에요…? " + s;
    const now = nowLine(w, n);
    if (now && !A.asleep(w, n)) s = now + " " + s;
    return s;
  }
  /* 함께 겪은 일을 떠올리는 인사: [내가 해 준 일, 나에게 해 준 일] */
  const SHARED = {
    help: ["{me}! 지난번엔 정말 고마웠어요.", "{me}, 그때 도와준 일은 잘 풀렸어요?"], gift: ["{me}! 지난번에 준 거, 아껴 두고 있어요.", "{me}, 제가 준 건 마음에 들었어요?"], promise_kept: ["{me:은/는} 약속을 지키는 사람이죠. 어서 와요.", null],
    learn: ["{me}! 가르쳐 준 대로 해 봤더니 되더라고요.", "{me}, 배운 건 손에 좀 익었어요?"], quest: ["{me}! 그때 맡아 준 일, 덕을 톡톡히 봤어요.", null], care: ["아팠을 때 곁에 있어 준 거, 안 잊었어요.", "{me}, 이제 몸은 괜찮아요?"], cure: ["{me}! 덕분에 이렇게 걸어 다녀요.", "{me}, 이제 몸은 괜찮아요?"],
    duel: ["{me}. 지난번 승부, 아직 안 잊었어요.", "{me}. 지난번 승부, 아직 안 잊었어요."], quarrel: ["{me}… 지난번엔 서로 말이 심했죠.", "{me}… 지난번엔 제가 말이 심했어요."], forgive: ["{me}, 그때 용서해 준 거 고마워요.", "{me}, 지난 일은 이제 됐어요."],
  };
  const OUT_WITH = { fish: "냇가에 나간 날, 물소리가 아직도 들리는 것 같아요.", play: "들판에 나간 날 재밌었어요. 또 가요.", meal: "그날 저녁 맛있었죠? 또 먹으러 가요.", star: "그날 본 별이 자꾸 생각나요.", shop: "같이 장 본 날, 돈을 너무 썼어요.", stroll: "같이 걸으니까 광장 한 바퀴가 금방이더라고요." };
  /** 겨레마다 다른 인사와 제 이야기. 이 세계에서 갈라져 나온 겨레는 바탕 겨레의 말을 한다 */
  const FOLK = {
    human: { hi: ["{me}! 오늘 하루도 금방 가네요.", "{me}, 또 보네요!", "{me}, 밥은 먹었어요?"], own: ["우리는 예순까지 살아도 잘 산 거예요. 그래서 마음이 급해요.", "할머니가 그러셨어요. 미루면 다음 대에서나 한다고요."] },
    elf: { hi: ["{me}. 바람이 좋은 날에 왔네요.", "{me}, 지난번 본 게 엊그제 같은데 벌써 한참 됐죠?", "{me}. 서두르지 말고 숨부터 골라요."], own: ["인간 친구는 금세 늙어요. 그래서 자주 보러 가요.", "우리는 서른이 돼야 어른이에요. 급할 게 없죠."] },
    dwarf: { hi: ["{me}! 서 있지 말고 앉아요. 다리 아프게.", "{me}, 손은 안 다쳤어요? 손이 제일이에요.", "{me}, 신발 밑창 좀 봐요. 다 닳았네.", "{me}! 목소리 낮추지 마요. 난 큰 소리가 편해요."], own: ["우리 집안은 망치 소리에 잠들고 망치 소리에 깨요.", "수염은 함부로 만지는 거 아니에요. 친해도요."] },
    beastkin: { hi: ["{me}! 냄새로 먼저 알았어요.", "{me}, 발소리만 듣고도 알았어요.", "{me}! 어디서 맛있는 냄새 묻혀 왔어요?"], own: ["비가 오기 전엔 꼬리가 먼저 알아요.", "우리는 마음에 들면 바로 말해요. 재는 건 답답해서요."] },
    halfling: { hi: ["{me}! 뭐 좀 먹고 가요. 금방 돼요.", "{me}, 빈속으로 다니면 안 돼요."], own: ["하루 세 끼로는 모자라죠. 다섯 끼는 먹어야 하루예요.", "키가 작으면 천장에 머리 박을 일이 없어요."] },
    halfelf: { hi: ["{me}! 오늘은 어느 쪽 말로 인사할까요.", "{me}, 마침 심심하던 참이에요."], own: ["엘프 마을에선 인간이라 하고, 인간 마을에선 엘프라 해요.", "귀는 엘프인데 성미는 인간이래요."] },
    dragonkin: { hi: ["{me}. 비늘이 따뜻한 날이네요.", "{me}, 놀라지 마요. 하품한 거예요."], own: ["비늘은 여름에 뜨거워요. 만지지 마요.", "제 고향 말은 여기 아무도 못 알아들어요."] },
  };
  const folkOf = (n) => { const R = A.RACES[n.race] || {}; return FOLK[n.race] || FOLK[R.base] || FOLK[(R.mix || [])[0]] || FOLK.human; };
  const PLAY_SAY = { river: ["물이 차네요. 발만 담가 봤어요.", "저기 물고기 지나간 거 봤어요?"], meadow: ["여기 바람이 제일 좋아요.", "풀밭에 누워 있었어요. 등에 풀 붙었죠?"], hill: ["여기선 우리 집 지붕도 보여요.", "숨 좀 돌리고 있었어요. 올라오느라 힘들었죠?"], square: ["그냥 사람들 구경해요.", "여기 있으면 아는 얼굴이 꼭 지나가요."], tavern: ["한 잔만 하고 들어갈 거예요. 정말로요.", "오늘은 자리가 있네요."] };
  function helloMore(w, n, tr) {
    const p = w.player, c = [], near = NEAR.includes(tr);
    const ev = n.mem.map((m) => w.events[m.e]).filter((e) => e && SHARED[e.kind] && w.day - e.day < 90 && ((e.actor === p.id && e.target === n.id) || (e.actor === n.id && e.target === p.id)) && !toldRef(w, n.id, "hi" + e.id)).pop();
    if (ev && SHARED[ev.kind][ev.actor === p.id ? 0 : 1]) c.push([SHARED[ev.kind][ev.actor === p.id ? 0 : 1], 5, "hi" + ev.id]);
    const ap = (w.appts || []).find((a) => a.state === "kept" && a.day < w.day && [a.a, a.b].includes(n.id) && [a.a, a.b].includes(p.id) && !toldRef(w, n.id, "ap" + a.id));
    if (ap && OUT_WITH[ap.act]) c.push([OUT_WITH[ap.act], 5, "ap" + ap.id]);
    const m = n.mood ?? 0.6;
    if (m < 0.42) c.push([near ? "{me}… 미안해요, 오늘은 말수가 적을 거예요." : "…아, 네. 안녕하세요.", 2]);
    else if (m > 0.93) c.push(["{me}! 오늘은 괜히 신나네요.", 1.5]);
    if (!["spouse", "lover", "family"].includes(tr) && (EX(w).met || {})[n.id] !== w.day) for (const x of folkOf(n).hi) c.push([x, 0.6]);
    c.push([null, near ? 2.5 : 2]);   /* 나머지는 말투대로 하는 인사 */
    const g = w.rng.choices(c, c.map((x) => x[1])); if (g[2]) logTalk(w, n.id, "hello2", g[2]);
    return g[0];
  }
  /* 제 이야기: 입맛 · 자주 가는 곳 · 타고난 것 · 겨레 · 요즘 마음 · 집안. 정말 그 사람에게 있는 것만 말한다 */
  const TASTE_ITEM = { wheat: "bread", fish: "grilled_fish" }, TASTE_NAME = { wheat: "빵", fish: "생선", berry: "딸기" };
  const HAUNT_SAY = { meadow: ["쉬는 날엔 들판에 나가요. 풀 냄새가 좋아서요.", "들판에 누워서 구름 보는 게 낙이에요."], river: ["틈만 나면 냇가에 가요. 물소리를 들으면 잡생각이 사라져요.", "냇가에 제 자리가 하나 있어요. 평평한 돌이요."], hill: ["언덕에 올라가면 마을이 한눈에 보여요. 거기 자주 가요.", "해 질 녘엔 언덕에 있어요. 아무도 안 부르거든요."],
    square: ["쉬는 날엔 광장에 나와 있어요. 사람 구경이 제일 재밌어요.", "광장에 앉아 있으면 소식이 저절로 들려요."], tavern: ["일 끝나면 주점이죠. 거기 가면 누구라도 있어요.", "주점 구석 자리는 거의 제 자리예요."] };
  const GIFT_SAY = { craft: ["손으로 만드는 건 어려서부터 잘했어요.", "손재주는 없어요. 못 하나 박다가도 손을 찧죠."], heat: ["불 다루는 건 안 배워도 알겠더라고요.", "불 앞에만 서면 꼭 뭘 태워 먹어요."], art: ["예쁜 걸 보면 똑같이 만들어 보고 싶어요.", "꾸미는 덴 영 소질이 없어요."], nature: ["제가 심으면 뭐든 잘 자라요.", "제가 키우면 풀도 말라 죽어요."],
    care: ["아픈 사람을 보면 뭘 해야 할지 그냥 알아요.", "우는 사람 앞에선 아무 말도 못 하겠어요."], knowledge: ["한번 들은 건 잘 안 잊어요.", "길을 자주 잃어요. 어제 간 길도요."], magic: ["어릴 때부터 촛불이 저만 따라 흔들렸어요.", "마법은 옆에만 있어도 재채기가 나요."], social: ["처음 보는 사람하고도 금방 친해져요.", "사람 많은 데 가면 말이 안 나와요."],
    language: ["다른 고장 말도 며칠 들으면 따라 해요.", "말을 하다 보면 자꾸 꼬여요."], body: ["하루 종일 걸어도 안 지쳐요.", "짐 하나만 들어도 다음 날 못 일어나요."] };
  const GIFT_NAME = { craft: "제작", heat: "불 조절", art: "예술", nature: "재배", care: "치료", knowledge: "학문", magic: "마법", social: "사교", language: "언어", body: "체력" };
  /* 타고난 잠 (docs/DIVERSITY.md 8장 하루 시계) */
  const sleepKind = (n) => (A.owl(n) <= -0.8 ? 0 : A.owl(n) >= 1.1 ? 2 : 1), SLEEP_NAME = ["아침형", "규칙적", "저녁형"];
  const SLEEP_SAY = [["해 뜨기 전에 눈이 떠져요. 닭보다 제가 먼저 일어나요.", "저녁만 먹으면 졸려요. 대신 새벽엔 누구보다 멀쩡하죠."], ["누우면 바로 자요. 그게 제 자랑이에요.", "잘 자고 잘 일어나요. 재미없는 대답이죠?"], ["밤이 되면 오히려 머리가 맑아져요. 아침이 문제죠.", "아침 해는 거의 본 적이 없어요."]];
  /* 남들 잘 때 깨어 있는 사람의 한마디: 하는 일마다, 없으면 타고난 잠마다 */
  const NIGHT_SAY = { guard: ["이 시간에 어딜 가요? 밤길 조심해요.", "다들 자는 동안 깨어 있는 게 제 일이에요.", "밤엔 발소리만 들어도 누군지 알아요."], baker: ["첫 반죽이 부푸는 중이에요. 조금 있으면 빵 냄새가 날 거예요.", "새벽엔 화덕하고 저뿐이에요."], herder: ["젖은 해 뜨기 전에 짜야 해요.", "소들이 저보다 먼저 일어나요."], cook: ["솥만 닦으면 오늘은 끝이에요.", "마지막 손님이 이제 막 갔어요."] };
  const NIGHT_OWN = [["원래 일찍 깨요. 새벽 공기가 제일 맑잖아요.", "조용할 때 하루를 시작하는 게 좋아요."], ["잠이 안 와서 나왔어요.", "바람 좀 쐬고 들어가려고요."], ["저는 이 시간이 제일 편해요.", "밤엔 아무도 말을 안 걸어서 좋아요. 아, 당신은 괜찮아요."]];
  /** 수첩 나: 타고난 것 · 서툰 것 · 좋아하는 음식 */
  const natureOf = (n) => { const g = A.giftOf(n), t = A.tasteOf(n), M = A.mindsOf(n).slice(0, 3).map((k) => A.mindWord(n, k, "word")); return [["특기", GIFT_NAME[g.up]], ["약점", GIFT_NAME[g.low]], ["좋아하는 음식", TASTE_NAME[t] || (G.ITEMS[t] || {}).name], ["생활 습관", SLEEP_NAME[sleepKind(n)]], ...(M.length ? [["가치관", M.join(" · ")]] : [])]; };
  /** 그 사람에게 직접 들은 생각 (인물 쪽에 한 낱말로) */
  const mindTold = (w, n) => A.mindsOf(n).filter((k) => toldRef(w, n.id, "m" + k + n.mind[k].on)).map((k) => A.mindWord(n, k, "word"));
  function ownLines(w, n, near) {
    const out = [], add = (k, v, hook, L, o) => out.push({ ref: "o" + k, v, hook, line: L[(n.id + Math.floor(w.day / 60)) % L.length], ...o });
    const taste = A.tasteOf(n), item = TASTE_ITEM[taste] || taste, food = TASTE_NAME[taste] || (G.ITEMS[taste] || {}).name, par = n.parents.map((id) => w.npcs[id]).find((x) => x && x !== w.player && A.tasteOf(x) === taste);
    add("taste", 1.7, "좋아하는 음식 있어요?", par ? [`우리 집은 다들 ${jo(food, "을/를")} 좋아해요. ${par.name}부터 그랬거든요.`] : [`${food} 들어간 건 뭐든 좋아해요.`, `${food} 없으면 밥 먹은 것 같지가 않아요.`], { like: item });
    add("haunt", 1.6, "쉬는 날엔 뭐 해요?", HAUNT_SAY[A.hauntOf(n)]);
    const g = A.giftOf(n), up = (w.day + n.id) % 120 < 80; add(up ? "gift" : "dull", 1.4, up ? "뭘 잘해요?" : "못하는 것도 있어요?", [!up && ((JOBS[n.job] || {}).exp || []).some(([d]) => d === g.low) ? "솔직히 지금 하는 일이요. 남들보다 배로 걸려요." : GIFT_SAY[up ? g.up : g.low][up ? 0 : 1]]);
    add("sleep", sleepKind(n) === 1 ? 0.9 : 1.4, "잠은 잘 자요?", SLEEP_SAY[sleepKind(n)]);
    add("folk", 1.3, "고향 얘기 좀 해 줘요.", folkOf(n).own);
    const own = new Set(((JOBS[n.job] || {}).exp || []).map(([d, x]) => d + ":" + x)), deep = Object.entries(n.exp || {}).filter(([k, v]) => v >= 60 && !own.has(k)).sort((a, b) => b[1] - a[1])[0], S = deep && (A.CONTENT.subjects || []).find((x) => x.id === deep[0].split(":")[1]);
    const what = S && ((S.names || {})[deep[0].split(":")[0]] || [])[0]; if (what) add("into", 1.5, "요즘 뭐에 빠져 있어요?", [`${jo(what, "이요/요")}. 하다 보면 밥때도 잊어요.`, `요즘 ${what}에 빠져 있어요. 혼자 알아 가는 재미가 있거든요.`]);
    const sp = n.spouse !== null ? w.npcs[n.spouse] : null, warm = sp && sp.alive && sp.id !== w.player.id ? opinion(n, sp.id) : null;
    if (near && warm !== null && warm < 30) add("home", 2.2, "집엔 별일 없어요?", [`${jo(sp.name, "이랑/랑")} 얼굴만 보면 다퉈요. 집에 들어가기가 싫어요.`, `${jo(sp.name, "은/는")} 요즘 저랑 말을 안 해요.`]);
    else if (near && warm !== null && warm > 85) add("home", 1.2, "집엔 별일 없어요?", [`${sp.name} 덕에 살아요. 본인한텐 말 안 했어요.`, `${jo(sp.name, "이/가")} 저녁마다 문 앞에 나와 있어요.`]);
    const kid = near && n.children.map((id) => w.npcs[id]).find((x) => x && x.alive && x !== w.player && isAdult(x) && opinion(n, x.id) < 45);
    if (kid) add("kid", 1.8, "자식들은 잘 지내요?", [`${jo(kid.name, "이랑/랑")}은 말이 잘 안 통해요. 누굴 닮았는지.`]);
    if (n.parted && n.spouse === null && w.day - n.parted.day < 120) add("alone", 2, "요즘 어떻게 지내요?", ["혼자 먹는 밥이 아직 어색해요.", "집이 넓어졌어요. 좋은 건지는 모르겠어요."]);
    else if ((n.low || 0) >= 0.1) add("low", 1.8, "요즘 기운이 없어 보여요.", [w.war.active && n.traits.bravery < 0.6 ? "전쟁이 길어지니 웃을 일이 줄었어요." : "요즘은 뭘 해도 신이 안 나요. 주머니가 가벼워서 그런가 봐요."]);
    else if (A.moodBase(n) > 0.78) add("bright", 1.1, "늘 기분이 좋아 보여요.", ["걱정은 내일 해도 늦지 않아요.", "웃는 데는 돈이 안 들잖아요."]);
    else if (A.moodBase(n) < 0.5) add("grim", 1.1, "화났어요?", ["화난 거 아니에요. 얼굴이 원래 이래요.", "저는 잘 안 웃어요. 싫어서 그러는 건 아니고요."]);
    return out;
  }
  /** 지금 하고 있는 일 한마디 (삶의 층 n.life) */
  function nowLine(w, n) {
    if (n.at_war && n.ill) return n.ill.nursed >= w.day - 1 ? "누가 붕대를 갈아 줘서 한결 나아요." : "상처가 욱신거려요. 봐 줄 사람이 모자라요.";
    if (n.away && w.towns[n.away.at]) { // 다른 마을에서 다니러 온 손님
      const a = n.away, home = w.towns[n.town].name, h = a.host !== undefined && w.npcs[a.host] ? w.npcs[a.host] : null, left = a.until - w.day;
      const R = a.why === "rite" && (w.rites || []).find((x) => x.id === a.rite);
      if (R) return R.kind === "wedding" ? `${jo(w.npcs[R.a].name, "과/와")} ${w.npcs[R.b].name} 혼례 보러 ${home}에서 왔어요.` : `${w.npcs[R.a].name}… 마지막 길은 배웅해야죠. ${home}에서 왔어요.`;
      if (a.why === "refuge") return pick(w, [`${jo(home, "이/가")} 위태로워서 피해 왔어요.`, `${home} 집 문을 잠그고 오기는 했는데, 남아 있을지 모르겠어요.`, h ? `${h === w.player ? "당분간" : h.name + "네"} 신세를 지고 있어요. 잠잠해지면 돌아가야죠.` : "잠잠해지면 돌아가야죠."]);
      if (a.why === "care") return pick(w, ["다친 사람들 돌보러 왔어요.", `${home}에서 왔어요. 여기는 붕대가 늘 모자라요.`]);
      const why = { see: h === w.player ? "얼굴 보러" : h ? `${jo(h.name, "을/를")} 보러` : "사람 보러", shop: `${a.got || a.item ? jo((G.ITEMS[a.got || a.item] || {}).name || "물건", "을/를") : "물건을"} 사러`, heal: "치료받으러", tour: "구경 삼아" }[a.why] || "볼일이 있어서";
      return `${home}에서 ${why} 왔어요. ${left <= 0 ? "내일 아침이면 돌아가요." : `${left}일 더 묵고 가요.`}`;
    }
    if (n.towerApprentice && !n.trip && !n.at_war) { // 수습 마법사: 표본 모으기와 스승 이야기
      const E = (root.MAGIC_EL || {})[n.towerApprentice] || {}, LL = G.lordLandOf(n.towerApprentice), ms = n.apprentice && w.npcs[n.apprentice.master];
      if (G.fieldOut(w, n)) return pick(w, [`${jo(LL.sample, "을/를")} 모으는 중이에요. ${E.name}의 기운이 얼마나 배었는지 탑에 가져가서 재 봐야 해요.`, `${jo(LL.name, "은/는")} ${E.name}의 힘이 짙어서, 날마다 표본을 모아 두면 흐름이 보인대요.`, `표본 모으기는 수습들 몫이에요. ${ms ? jo(ms.name, "이/가") + " 하나하나 다 들여다봐요." : ""}`]);
      return pick(w, [`${ms ? ms.name + " 밑에서" : "탑에서"} ${E.name} 마법을 배우는 중이에요. 아직 불씨 하나 제대로 못 다뤄요.`, "서고 책을 베껴 쓰는 게 오늘 일이에요. 팔이 빠질 것 같아요.", `수습이 끝나면 ${jo(w.towns[n.town] ? w.towns[n.town].name : "마을", "으로/로")} 내려가 어엿한 마법사로 일할 거예요.`]);
    }
    if (n.towerLord && !n.trip && !n.at_war) { // 탑주: 탑 이야기와, 아직 그 마법을 모르는 손님에게는 거들어 보라는 말
      const E = (root.MAGIC_EL || {})[n.towerLord] || {}, k = "magic_" + n.towerLord, LL = G.lordLandOf(n.towerLord), pupils = G.apprenticesOf(w, n.towerLord);
      if (w.war.active && w.rng.next() < 0.5) {   /* 결계 이야기 (docs/ECONOMY.md 18장): 돈을 받았는지, 스스로 매달리는지에 따라 */
        const paid = (n.wardPay || 0) >= A.mealPrice(w, w.towns[n.town]) * 4, will = A.wardWill(w, n) >= 0.5;
        return pick(w, will ? paid ? ["나라에서 돈이 와서, 요즘은 손님도 덜 받고 결계만 보고 있어요.", "결계는 밤에 가장 얇아져요. 그래서 요즘은 낮에 자요."] : ["나라에서 오는 돈은 밥값도 안 돼요. 그래도 결계는 지켜야죠.", "전선 사람들이 이 결계 하나를 믿고 서 있어요. 쉴 수가 없네요."]
          : paid ? ["결계를 치고는 있어요. 받은 만큼은 해야죠.", "하루에 한 번은 결계를 살펴요. 그 이상은 저도 힘들어요."] : ["돈은 밥값도 안 보내면서 결계가 얇다고들 하네요.", "손님 받고 남는 시간에만 결계를 봐요. 저도 먹고살아야죠."]);
      }
      if (!A.knows(w.player, k) && w.rng.next() < 0.6) return pick(w, [`${E.tower}에 온 손님은 오랜만이네요. ${E.name}의 흐름을 재는 일을 거들어 보겠어요? 두어 번이면 기초는 가르쳐 드릴게요.`, `${E.name}의 힘은 이 땅에서 가장 짙어요. 배우고 싶으면 연구부터 거들어 봐요.`]);
      const fr = G.towerFriends(w, n.towerLord), TN = (el) => ((root.MAGIC_EL || {})[el] || {}).tower;
      if (fr.rival && w.rng.next() < 0.3) return pick(w, [`${TN(fr.rival)} 사람들하고는 말이 안 통해요. 계산을 제대로 할 줄 모르거든요.`, `올해 학회에선 ${TN(fr.rival)}을 꼭 이겨야 해요.`]);
      if (fr.friend && w.rng.next() < 0.3) return pick(w, [`${TN(fr.friend)}에서 필사본이 왔어요. 거긴 늘 손이 크죠.`, `${TN(fr.friend)} 탑주하고는 오래 편지를 주고받았어요.`]);
      return pick(w, [pupils.length ? `${pupils.length > 1 ? jo(pupils[0].name, "과/와") + " " + jo(pupils[1].name, "이/가") : jo(pupils[0].name, "이/가")} ${LL.name}에서 모아 온 ${jo(LL.sample, "을/를")} 정리하는 중이에요.` : `수습을 들여야 하는데, 요즘 젊은 사람들은 탑까지 오려고 하질 않네요.`, `요즘은 ${E.name}의 흐름이 들떠 있어요. 기록할 게 많네요.`, "서고 책은 함부로 빼 가면 안 돼요. 계단 조심하고요.", `${E.tower}를 맡은 지도 꽤 됐네요. 마을보다 여기가 조용해서 좋아요.`]);
    }
    const I = A.illOf(n);
    if (I) return I.hurt ? pick(w, ["일하다 좀 다쳐서요. 며칠은 쉬어야 한대요.", "다친 데가 아직 욱신거려요."]) : I === A.ILLS.frail ? pick(w, ["요즘은 몸이 예전 같지 않아요.", "기운이 없어서 누워 있었어요."]) : pick(w, [w.day - n.ill.since >= 2 ? `${I.name} 때문에 며칠째 누워 있어요.` : `${jo(I.name, "이/가")} 들었나 봐요. 오늘은 누워 있으려고요.`, `${jo(I.name, "이/가")} 들어서 몸이 무거워요. 옮을지 모르니 가까이 오지 마요.`]);
    if (n.grief && w.npcs[n.grief.of] && w.rng.next() < 0.6) { const d = w.npcs[n.grief.of], who = d.id === n.lateSpouse ? "그이" : n.children.includes(d.id) ? "우리 애" : n.parents.includes(d.id) ? "부모님" : d.name; return pick(w, [`요즘은 ${who} 생각이 자꾸 나요.`, `${jo(who, "이/가")} 떠난 뒤로 집이 너무 조용해요.`, "괜찮아요… 시간이 지나면 나아지겠죠."]); }
    const L = n.life && n.life.day === w.day ? n.life : null;
    if (L && L.act === "rite") { const R = (w.rites || []).find((x) => x.id === L.rite); if (R) { const a = w.npcs[R.a]; return R.kind === "wedding" ? ([R.a, R.b].includes(n.id) ? pick(w, ["오늘 제 혼례날이에요! 와 줘서 고마워요.", "떨려서 아무 말도 안 나와요."]) : pick(w, [`${jo(a.name, "과/와")} ${w.npcs[R.b].name} 혼례예요. 둘이 참 잘 어울리죠?`, "오늘은 다 같이 축하해 주는 날이에요."])) : pick(w, [`${a.name}… 좋은 사람이었어요.`, `${jo(a.name, "을/를")} 보내러 왔어요. 아직 믿기지가 않네요.`]); } }
    if (L && L.act === "school") return pick(w, [`글방에서 ${A.knows(n, "letters") ? "계산" : "글"} 배우는 중이에요!`, "사제님이 오늘은 받아쓰기를 시킨대요.", "이거 다 외워야 집에 갈 수 있어요…"]);
    if (n.apprentice && w.npcs[n.apprentice.master] && w.rng.next() < 0.5) { const ms = w.npcs[n.apprentice.master]; return pick(w, [`${ms.name} 밑에서 ${(A.JOBS[n.job] || {}).name || "일"} 일을 배우는 중이에요. 아직 혼나는 날이 더 많아요.`, `${jo(ms.name, "은/는")} 엄하지만 실력은 정말 좋아요.`]); }
    if (L && L.act === "help" && A.isAdult(n)) return pick(w, ["밥을 얻어먹었으니 밭일로 갚아야죠.", "돈이 떨어져서요. 밭일을 거들고 밥을 먹어요."]);
    if (L && L.act === "help") { const par = w.npcs[L.with]; return pick(w, [`${par ? jo(par.name, "을/를") : "엄마 아빠를"} 돕고 있어요. 저도 커서 ${(A.JOBS[L.job] || {}).name || "이 일"} 할 거예요.`, "일 배우는 중이에요. 어렵지만 재밌어요."]); }
    if (n.retired && (!L || L.act !== "work") && w.rng.next() < 0.5) return pick(w, ["일은 이제 젊은 사람들 몫이죠. 저는 쉬엄쉬엄 지내요.", "평생 일했으니 이젠 좀 쉬어도 되겠지요.", n.children.length ? "애들이 잘 챙겨 줘서 걱정 없어요." : "모아 둔 걸로 그럭저럭 지내요."]);
    if (G.hour(w) >= 22 && !A.asleep(w, n)) return pick(w, (L && L.act === "work" && NIGHT_SAY[n.job]) || NIGHT_OWN[G.hour(w) >= 27 && sleepKind(n) < 2 ? 0 : sleepKind(n) === 0 ? 1 : sleepKind(n)]);
    if (!L || w.rng.next() > 0.75) return "";
    const f = L.with !== undefined && w.npcs[L.with] ? w.npcs[L.with] : null, wk = (w.weather || {}).kind;
    const withF = f ? `${jo(f.name, "이랑/랑")} ` : "";
    switch (L.act) {
      case "work": if ((A.JOBS[n.job] || {}).haul) return pick(w, ["내일 아침 일찍 또 길을 나서요.", "수레 바퀴 좀 손보던 참이에요.", "먼 길 다녀왔더니 다리가 뻐근하네요."]);
        return pick(w, ["일하던 참이라 길게는 얘기 못 해요.", "손이 좀 바빠서요, 금방 얘기해요.", "오늘은 할 일이 많네요."]);
      case "meal": return pick(w, ["밥 먹던 참이었어요.", "한 숟갈만 더 뜨고요.", ...(L.place === "tavern" ? ["여기 스튜가 오늘 괜찮아요.", "오늘은 좀 짜네요. 그래도 다 먹었어요.", "이 자리가 제일 따뜻해요."] : ["집밥이 제일이죠.", "국이 식기 전에 먹던 참이에요."])]);
      case "play": if (L.feast) return feastWord(w, n);
        if (PLAY_SAY[L.place] && w.rng.next() < 0.6) return pick(w, PLAY_SAY[L.place]);
        return wk === "맑음" ? pick(w, [`날씨가 좋아서 ${withF}놀러 나왔어요.`, `이런 날엔 일이 손에 안 잡히죠. ${withF}바람 쐬러 나왔어요.`]) : `${withF}잠깐 나와 있었어요.`;
      case "social": return f ? pick(w, [`${withF}얘기하던 중이에요.`, `${jo(f.name, "이/가")} 불러서 나왔어요.`]) : "그냥 사람 구경 나왔어요.";
      case "rest": return wk === "비" || wk === "폭풍" ? "비가 와서 오늘은 쉬어요." : wk === "눈" ? "눈이 와서 집에 있었어요." : n.fatigue > 0.6 ? "좀 지쳐서 쉬는 중이에요." : "잠깐 쉬고 있었어요.";
      case "shop": return "장 보러 나왔어요.";
      case "pray": return "기도하러 왔어요.";
      case "chores": return "집안일 좀 하던 중이었어요.";
      default: return "";
    }
  }
  /** 일 이야기: 그 직업의 한마디에, 오늘 그 사람의 일·날씨·마을 사정을 섞는다 (농부들이 똑같은 말만 하지 않게). { text, cue }를 돌려줘 이어지는 '도울 일 있어요?'에 잇는다 */
  function jobTalk(w, n) {
    const jt = JOBTALK[n.job], base = fill(typeof jt === "string" ? jt : jt[w.season] || Object.values(jt)[0], { price: A.stockPrice(w, w.towns[n.town], "wheat") });
    const J = JOBS[n.job] || {}, t = w.towns[n.town], wk = (w.weather || {}).kind, c = [];
    if (n.lastWork && n.lastWork.day === w.day && n.lastWork.q >= 0.8) c.push({ text: `오늘은 손이 잘 풀려서 ${jo((A.worksOf(n.job).find((x) => x.id === n.lastWork.id) || {}).name || "일", "이/가")} 아주 잘됐어요.`, cue: null });
    if (J.seasonal && t.field) {
      const f = t.field, cropNm = G.ITEMS[f.crop] ? G.ITEMS[f.crop].name : "곡식";
      const fieldCue = {
        봄: f.planted < 40 ? { text: `공동 밭에 ${jo(cropNm, "을/를")} 심는 중이에요. ${f.planted < 20 ? "아직 반도 못 심었어요." : "거의 다 심었어요."}`, cue: { kind: "field", work: "field_sow", town: n.town, title: "공동 밭 파종 돕기", why: `공동 밭에 ${jo(cropNm, "을/를")} 심는 데 일손이 부족해요.` } } : { text: "올해 밭은 다 심었어요. 이제 하늘이 도와줘야죠.", cue: null },
        여름: { text: "여름엔 잡초 뽑는 게 일이에요. 하루만 걸러도 풀이 무릎까지 와요.", cue: { kind: "field", work: "field_weed", town: n.town, title: "공동 밭 잡초 제거 돕기", why: "공동 밭 잡초 뽑을 일손이 부족해요." } },
        가을: f.harvested < f.planted ? { text: "수확할 게 산더미예요. 일손이 아쉬워요.", cue: { kind: "field", work: "field_reap", town: n.town, title: "공동 밭 수확 돕기", why: "수확할 게 산더미라 일손이 아쉬워요." } } : { text: "올해 수확은 다 끝냈어요. 곳간이 든든하네요.", cue: null },
        겨울: { text: "겨울엔 밭이 쉬어요. 연장이나 손보며 봄을 기다려요.", cue: null },
      }[w.season];
      if (fieldCue) c.push(fieldCue);
    }
    if ((wk === "비" || wk === "폭풍") && J.workplace === "fields") c.push({ text: "비가 와서 밭일이 영 안 돼요. 그래도 물 줄 걱정은 없네요.", cue: null });
    const short = Object.keys(t.short || {}).filter((id) => t.short[id] >= 3 && A.worksOf(n.job).some((x) => x.gives && x.gives[id]));
    if (short.length) c.push({ text: `요즘 ${jo(G.ITEMS[short[0]] ? G.ITEMS[short[0]].name : "물건", "이/가")} 동나서 다들 찾아요. 만들 사람이 부족하네요.`, cue: { kind: "short", item: short[0] } });
    if (n.job === "tailor") c.push({ text: n.fine ? "제 이름을 걸고 짓는 옷이에요. 다른 마을에서도 맞추러 와요." : "싸게 많이 지어 팔아요. 옷은 누구나 입어야 하니까요.", cue: null });   /* 재봉사마다 고른 길 (docs/ECONOMY.md 17) */
    if (n.fatigue > 0.7) c.push({ text: "오늘은 좀 지쳤어요. 일찍 들어가 쉬려고요.", cue: { kind: "parcel" } });
    const baseCue = n.job === "cook" && w.season === "여름" ? { kind: "fetch", item: "berry", n: 4, why: "시원한 디저트에 올릴 산딸기가 모자라요." }
      : n.job === "cook" && w.season === "봄" ? { kind: "fetch", item: "fish", n: 2, why: "강이 풀렸는데 물고기를 잡아다 줄 사람이 없어요." }
      : n.job === "cook" && w.season === "겨울" ? { kind: "fetch", item: "meat", n: 3, why: "추운 날 스튜에 넣을 고기가 늘 모자라요." }
      : { kind: "job" };
    const says = J.says || (jt === JOB_NEW ? newJobSays(n) : []);
    return c.length && w.rng.next() < 0.6 ? w.rng.choice(c) : { text: says.length && w.rng.next() < 0.65 ? w.rng.choice(says) : base, cue: baseCue };
  }
  const JOB_NEW = "하루하루 열심히 사는 거죠.";
  const JOBTALK = new Proxy({}, { get: (_, id) => (A.JOBS[id] && A.JOBS[id].talk) || JOB_NEW });
  /** 이 세계에서 새로 생긴 일을 하는 사람의 말 */
  function newJobSays(n) { const J = JOBS[n.job] || {}, K = J.needKnow ? A.KNOW(J.needKnow).name : J.name; return ["처음엔 다들 그게 일이 되냐고 물었어요.", `${K}, 이거 하나로 먹고살 줄은 저도 몰랐어요.`, "이 일을 하는 사람은 이 근방에 몇 없어요."]; }
  /** 마주 앉으면 그 사람이 먼저 꺼낼 말: 어디서 나를 아는지(출신), 촌장이 말해 둔 일, 거들어 준 뒤의 인사 */
  const FURN_AT = { forge: "모루", temple: "제단", market: "계산대", tavern: "계산대", guild: "책상", fields: "팻말" };
  function knownLines(w, n) {
    const e = EX(w), p = w.player, out = [], m = e.missions.find((x) => x.type === "story" && !x.done), st = m && !m.tell ? stepOf(w, m) : {}, t = st.trial;
    if ((e.pals || []).includes(n.id)) { const O = originOf(p.origin, p), i = e.pals.indexOf(n.id); e.pals = e.pals.map((x) => (x === n.id ? null : x)); const L = O && (O.knew || [O.hear]); if (L && L[i % L.length]) out.push(L[i % L.length]); }
    if (m && m.thx && m.thx.id === n.id) { out.push(m.thx.q >= 0.7 ? "저번에 정말 잘해 줬어요. 또 와요." : "저번엔 도와줘서 고마웠어요."); m.thx = null; }
    if (t && t.senior === n.id && t.senior !== m.mentor && m.told !== m.step) { m.told = m.step; const wk = A.worksOf(t.job).find((x) => x.id === t.wid), pl = wk && G.placeOf(n.town, wk.place), who = m.mentor !== null && w.npcs[m.mentor]; if (pl) out.push(`${who ? `${who.name}한테 얘기 들었어요. ` : ""}‘${wk.name}’ 도와주러 왔죠? ${pl.name}${FURN_AT[wk.place] ? ` ${FURN_AT[wk.place]}` : ""}에서 하면 돼요.`); }
    return out;
  }
  /** 수배 중에 붙잡혔다: 벌금 · 감옥 · 뿌리치기 */
  function caughtTalk(w, s, n) {
    const p = w.player, q = EX(w).wanted, f = G.fineOf(w), days = q.level * (q.kill ? 5 : 2), t = w.towns[q.town], end = () => { s.options = []; s.over = true; };
    s.say("npc", q.kill ? "사람을 죽이고 어딜 가요! 죗값은 감옥에서 치러야 해요." : JOBS[n.job].guard ? "거기까지예요. 순순히 따라와요." : `다 봤어요! ${t ? t.name : "우리 마을"}에서 그러고 그냥 갈 줄 알았어요?`);
    s.options = [
      !q.kill && p.gold >= f ? O(`벌금을 낼게요 (금화 ${f}닢)`, "수배가 풀린다", () => { s.say("me", "벌금을 낼게요."); G.payFine(w); s.say("npc", "이번만이에요. 다시는 그러지 마요."); end(); }) : null,
      O(`감옥에 갈게요 (${days}일)`, "", () => { s.say("me", "…따라갈게요."); s.say("npc", "가요."); end(); G.arrest(w, n); }),
      O("뿌리치고 달아난다", "죄가 무거워진다", () => { s.say("me", "이거 놔요!"); G.breakLoose(w, n); end(); }),
    ].filter(Boolean);
  }
  /** 대화 세션을 연다. opener: talk | approach | confess | propose | confront */
  function talk(w, nid, opener = "talk", line) {
    const n = w.npcs[nid];
    { const L = EX(w).later; if (L && L.id === nid && opener !== "door") { if (w.day * 1440 + w.clock >= L.at) line = pick(w, ["기다렸어요. 무슨 일이에요?", "아까는 미안했어요. 무슨 일이에요?"]); const k = G.walkers.get(nid); if (k) k.come = null; EX(w).later = null; } }   /* 이따 보자던 사람 */
    const s = { nid, lines: [], options: [], over: false, mins: 0, rumors: 0, stack: [] };
    const say = (who, text) => s.lines.push({ who, text: who === "npc" ? voice(n, text) : text }); // 반말하는 사람은 모든 말이 반말
    s.say = say;
    if (opener === "caught") { if (EX(w).wanted.level > 0) caughtTalk(w, s, n); else s.over = true; return s; }
    if (isAdult(n) && [n.spouse, n.lover].includes(w.player.id) && !A.asleep(w, n)) { if (n.leave) { partTalk(w, s, n); return s; } if (wishing(w, n)) { moveTalk(w, s, n); return s; } if (n.sulk && w.day - n.sulk.day < 6) { sulkTalk(w, s, n); return s; } }   /* 짝의 다툼과 이별 */
    { const t = isAdult(n) ? threadOf(w, nid) : null; if (t && ["thread", "talk", "approach"].includes(opener) && !A.asleep(w, n)) { threadTalk(w, s, n, t); return s; } }   /* 이어지는 일이 먼저다 */
    { const ap = isAdult(n) ? metAp(w, n) : null; if (ap && ["talk", "approach", "thread"].includes(opener)) { meetTalk(w, s, n, ap); return s; } }   /* 만나기로 한 자리 */
    if (opener === "door") { say("npc", line); s.over = true; return s; }   /* 문간에서 한마디만 (game.js knock) */
    if (opener === "report" && owed(w, n).length) { reportTalk(w, s, n); return s; }
    if (opener === "confess") { say("npc", `저… ${w.player.name}. 할 말이 있어요. 사실… 당신이 좋아요.`); s.options = [O("마음을 받아준다", "연인이 된다", () => romance(w, s, "accept")), O("정중히 거절한다", "", () => romance(w, s, "gentle")), O("차갑게 거절한다", "상대가 크게 상처받는다", () => romance(w, s, "cold"))]; return s; }
    if (opener === "propose") { say("npc", `${w.player.name}. 이거… 받아 줄래? 나와 결혼해 줘.`); s.options = [O("청혼을 받아들인다", "며칠 뒤 혼례", () => { say("me", "응, 좋아!"); say("sys", engage(w, w.player, n)); toMenu(w, s); }), O("아직은 때가 아니라고 말한다", "", () => { adjust(n, w.player.id, -10); say("me", "조금만 더 기다려 줄래?"); say("npc", "…알았어. 기다릴게."); toMenu(w, s); })]; return s; }
    if (opener === "confront") { confrontByNPC(w, s, n); return s; }
    if (opener === "begin") { const m = EX(w).missions.find((x) => x.type === "story" && !x.done && x.tell === "begin" && x.mentor === nid); if (m) { beginTalk(w, s, n, m); return s; } }
    if (opener === "chore" && choreTalk(w, s, n)) return s;
    if (opener === "levy" && levyTalk(w, s)) return s;
    if (opener === "welcome" || opener === "checkin" || opener === "favor") { earlyTalk(w, s, n, opener); return s; }
    if (opener === "appt") { // 약속을 청한다
      const draft = { act: A.apptAct(w, n, w.player), day: w.day + w.rng.randint(1, 2) };
      draft.hour = A.apptHour(w, draft.act);
      const when = draft.day === w.day + 1 ? "내일" : "모레", what = { fish: "냇가에서 낚시할래요", play: "들판으로 소풍 갈래요", meal: "주점에서 저녁 먹을래요", star: "언덕에서 별 볼래요", shop: "장 구경할래요", stroll: "광장 한 바퀴 돌래요" }[draft.act];
      say("npc", `${w.player.name}! ${when} ${draft.hour}시에 같이 ${what}?`);
      s.options = [O("좋아요, 갈게요", "약속이 미션에 추가된다", () => { say("me", "좋아요, 꼭 갈게요."); const ap = A.makeAppt(w, n, w.player, draft); if (ap) apptMission(w, n, ap); say("npc", "약속했어요!"); toMenu(w, s); }),
        O("그날은 어려워요", "", () => { say("me", "미안해요, 그날은 좀…"); adjust(n, w.player.id, -1); say("npc", "아쉽네요. 다음에 해요."); toMenu(w, s); })];
      return s;
    }
    if (opener === "invite") { say("npc", pick(w, [`${w.player.name}! 오늘 저녁에 우리 집에 올래요? 6시쯤부터 있을게요.`, `저기… 오늘 저녁에 시간 돼요? 우리 집에서 밥 한번 같이 먹어요.`])); s.options = inviteChoices(w, n, s); return s; }
    const vc = visitCtx(w, n);
    if (vc) { // 초대받은 집 안: 집에서만 나오는 대화
      const kid = !isAdult(n);
      say("npc", vc.isHost ? (vc.inv.greeted || vc.inv.ate ? pick(w, ["더 필요한 거 있어요? 편하게 있어요.", "천천히 쉬다 가요.", "심심하진 않죠?"]) : pick(w, [`${w.player.name}, 와 줬네요! 편하게 앉아요.`, "어서 와요. 누추하지만 편하게 있어요.", "기다렸어요! 들어와요, 들어와."]))
        : kid ? pick(w, ["안녕하세요! 손님이다!", `${vc.host.name} 손님이에요? 안녕하세요.`]) : pick(w, [`아, ${vc.host.name}의 손님이군요. 어서 와요.`, `${vc.host.name}한테 얘기 들었어요. 편하게 있어요.`]));
      if (vc.isHost) vc.inv.greeted = true;
      visitMenu(w, s, vc);
      return s;
    }
    const ex = EX(w), first = (ex.met || {})[n.id] === undefined;
    if (!A.isAdult(n) && kidStage(n) === 0) {   /* 아기: 아직 말을 못 한다 */
      (ex.met = ex.met || {})[n.id] = ex.met[n.id] || w.day;
      say("sys", pick(w, [`${jo(n.name, "이/가")} 말똥말똥 쳐다본다.`, `${jo(n.name, "이/가")} 옹알거린다.`, `${jo(n.name, "이/가")} 손가락을 빤다.`]));
      s.options = [O("까꿍!", "", () => { say("me", "까꿍!"); if (!saidToday(w, n.id, "peek")) { logTalk(w, n.id, "peek"); adjust(n, w.player.id, 2); } say("sys", pick(w, [`${jo(n.name, "이/가")} 까르르 웃는다.`, `${jo(n.name, "이/가")} 울음을 터뜨린다.`])); }), O("잘 자라렴", "대화를 마친다", () => { say("me", "잘 자라렴."); s.over = true; })];
      return s;
    }
    const heard = first && tier(w, n) === "stranger" && !A.asleep(w, n) ? heardOfMe(w, n) : null; /* 소문으로 먼저 나를 아는 사람 (§10) */
    const bad = heard && (heard.sent || 0) < 0;
    const due = !A.asleep(w, n) && ex.missions.find((m) => !m.done && m.type === "story" && m.mentor === n.id && (m.tell || (stepOf(w, m) || {}).pick));   /* 알릴 일이 있는 사람은 그 이야기부터 한다 */
    say("npc", line || (due && due.tell === "done" ? pick(w, ["왔어요? 해 보니 어땠어요?", "벌써 다 했어요? 어땠어요?"]) : heard ? (bad ? pick(w, ["…당신 얘기는 들었어요.", "아, 그 사람이군요. …무슨 일이에요?"]) : `아, ${titleFor(heard, n)} 분이죠? 얘기 많이 들었어요.`) : greeting(w, n, opener !== "talk")));
    { ex.met = ex.met || {}; /* 처음 만난 사람은 자기소개를 한다 (나쁜 소문을 들었으면 말을 아낀다) */
      if (first && !bad && A.isAdult(n) && !A.asleep(w, n) && tier(w, n) !== "hostile" && !["spouse", "lover", "family"].includes(tier(w, n))) {
        say("npc", introduce(w, n)); adjust(w.player, n.id, 1);
        const v = n.race !== w.player.race ? A.mindOf(n, "race:" + w.player.race) : 0, R = A.RACES[w.player.race].name;   /* 겪어 온 겨레를 처음 만난 자리: 그동안의 생각이 먼저 나선다 */
        if (v) { adjust(n, w.player.id, v / 10); say("npc", v < 0 ? `…${jo(R, "이시네요/시네요")}. 아니에요, 전에 좀 데인 적이 있어서요.` : `${R} 이웃은 언제나 반가워요.`); }
      }
      ex.met[n.id] = ex.met[n.id] ?? w.day; }
    if (!A.asleep(w, n)) for (const x of knownLines(w, n)) say("npc", x);
    if (!A.asleep(w, n)) { /* 지난번 걱정이 풀렸으면 먼저 말하고, 말 많은 사람은 먼저 이야기를 꺼낸다 (§6, §7) */
      const thanks = closeResolved(w, n) || matchThanks(w, n);
      if (thanks) say("npc", thanks);
      else {
        const tp = topTopic(w, s, n);
        const asked = ex.missions.some((m) => !m.done && m.type === "story" && !m.tell && (stepOf(w, m) || {}).ask && !(m.asked || []).includes(n.id));   /* 물어볼 것이 있으면 상대가 제 이야기로 가로막지 않는다 */
        if (tp && !due && !asked && !n.grief /* 식구를 잃은 사람이 신나서 소식을 전하지 않는다 */ && ex.met[n.id] !== w.day && (opensFirst(w, n, tp) || /* 처음 만난 날엔 먼저 꺼내지 않는다 */ (opener === "approach" && tp.score >= 2 && tier(w, n) !== "hostile"))) { openTopic(w, s, tp, true); return s; }
      }
    }
    toMenu(w, s);
    return s;
  }
  // ================================================================ 대화 선택지 (docs/TALK_CHOICES.md)
  /* 처음엔 4개 안팎: 그 사람이 꺼낼 말 → 미션·약속 → 직업 말 하나 → 사이에 맞는 말 하나. 나머지는 '다른 말…' 안에 무리로.
   * 쓸 수 없는 말은 아예 없고, 같은 말은 하루 한 번. 지난 대화는 EX(w).talks[nid]에 남는다(사람당 10개) */
  const MORE = "다른 대화…", TALK_MAX = 10;
  const GRP = { ask: "질문", give: "부탁·거래", heart: "관계", rough: "시비" };
  const NEAR = ["friend", "close", "spouse", "lover", "family"];
  /** 말수: 저장된 값(traits.talk)이 없으면 id와 말투로 정한다 (예전 저장도 그대로) */
  function talky(n) {
    if (n.traits && typeof n.traits.talk === "number") return n.traits.talk;
    const h = ((Math.imul(n.id + 11, 2654435761) >>> 0) % 1000) / 1000;
    return clamp(0.2 + h * 0.6 + ({ warm: 0.2, bold: 0.1, greedy: 0.05, proud: -0.05, shy: -0.25 }[tone(n)] || 0), 0, 1);
  }
  /** 그 사람이 귀히 여기는 것: 겨레 문화가 있으면 그것, 아니면 겨레마다 기본값. 성향이 아주 뚜렷하면 그쪽 */
  const RACE_VALUE = { human: "wealth", elf: "lore", dwarf: "craft", beastkin: "honor", halfling: "harmony" };
  function valueOf(n) {
    const t = n.traits, R = RACES[n.race] || {};
    if (t.kindness > 0.78) return "harmony";
    if (t.greed > 0.78) return "wealth";
    if (t.bravery > 0.82) return "honor";
    return (R.culture && R.culture.value) || RACE_VALUE[n.race] || RACE_VALUE[R.base] || "harmony";
  }
  const REACT = {
    harmony: { deed: "그런 사람이 이 마을에 있어 다행이에요.", thanks: "마음 써 줘서 고마워요.", bad: "…다들 사이좋게 지내면 좋겠어요." },
    wealth: { deed: "보수는 받았어요?", thanks: "말이라도 고맙네요.", bad: "그래서 남는 게 있었어요?" },
    honor: { deed: "이름 좀 날리겠네요.", thanks: "고마워요. 잊지 않을게요.", bad: "떳떳하지 못한 일은 하지 말아요." },
    lore: { deed: "어떻게 했는지 궁금하네요.", thanks: "들어 줘서 고마워요.", bad: "왜 그랬는지 궁금하네요." },
    wild: { deed: "좋은 일 했네요.", thanks: "고마워요. 한결 낫네요.", bad: "그러다 탈 나요." },
    craft: { deed: "손이 야무지네요.", thanks: "고마워요. 다시 일할 힘이 나요.", bad: "실력을 그런 데 쓰면 아깝죠." },
  };
  const react = (n, k) => REACT[valueOf(n)][k];

  // ---- 대화 기록
  function talksOf(w, nid) { const e = EX(w); if (!e.talks) e.talks = {}; const T = e.talks; return T[nid] || (T[nid] = []); }
  function logTalk(w, nid, topic, ref = null, open = false) {
    const L = talksOf(w, nid);
    L.push({ day: w.day, topic, ref, open: !!open });
    while (L.length > TALK_MAX) L.shift();
  }
  const saidToday = (w, nid, topic) => talksOf(w, nid).some((t) => t.day === w.day && t.topic === topic);
  const toldRef = (w, nid, ref, days = 1e9) => talksOf(w, nid).some((t) => t.ref === ref && w.day - t.day < days);
  /** 일거리는 그 사람에게 진짜 필요가 있을 때 한 번: 열린 부탁이 있거나 사흘 안에 받은 일이 있으면 없다 */
  const canHelp = (w, n) => !EX(w).missions.some((m) => !m.done && m.from === n.id) && !talksOf(w, n.id).some((t) => t.topic === "job" && w.day - t.day < 3);

  // ---- 그 사람 사정 (걱정 · 필요)
  function fieldNeed(w, n) {
    const t = w.towns[n.town], f = t && t.field;
    if (!(JOBS[n.job] || {}).seasonal || !f) return null;
    const crop = G.ITEMS[f.crop] ? G.ITEMS[f.crop].name : "곡식";
    if (w.season === "봄" && f.planted < 40) return { line: `공동 밭에 ${jo(crop, "을/를")} 심는 데 일손이 부족해요.`, cue: { kind: "field", work: "field_sow", town: n.town, title: "공동 밭 파종 돕기", why: `공동 밭에 ${jo(crop, "을/를")} 심는 데 일손이 부족해요.` } };
    if (w.season === "가을" && f.harvested < f.planted) return { line: "수확할 게 산더미예요. 일손이 아쉬워요.", cue: { kind: "field", work: "field_reap", town: n.town, title: "공동 밭 수확 돕기", why: "수확할 게 산더미라 일손이 아쉬워요." } };
    return null;
  }
  const lonely = (w, n) => isAdult(n) && n.spouse === null && n.lover === null && !Object.entries(n.rel).some(([k, v]) => v >= 40 && +k !== w.player.id && w.npcs[+k] && w.npcs[+k].alive);
  /* 028 짝사랑: 사이 50 이상인 어른(가족 · 내 연인 · 플레이어 아님, 상대도 미혼). 연인이 있어도 다른 사람을 좋아할 수 있다 */
  const crushOf = (w, n) => { const p = w.player; if (n.grief) return null; return Object.entries(n.rel).map(([k, v]) => [w.npcs[+k], v]).filter(([z, v]) => z && z.alive && v >= 50 && z.id !== p.id && z.id !== n.lover && z.spouse === null && n.spouse === null && !related(n, z) && isAdult(z)).sort((a, b) => b[1] - a[1])[0] || null; };
  /** 알게 된 짝사랑 ext.crushSeen[a] = { to, day, how: told · rumor · saw, sure }. 상대가 죽거나 둘이 연인 · 부부가 되면 지운다 */
  function crushSeen(w, a) {
    const e = EX(w), C = (e.crushSeen = e.crushSeen || {}), c = C[a]; if (!c) return null;
    const x = w.npcs[a], z = w.npcs[c.to];
    if (!x || !z || !x.alive || !z.alive || x.lover === z.id || x.spouse === z.id) { delete C[a]; return null; }
    return c;
  }
  function noteCrush(w, a, to, how, sure) {
    const e = EX(w), C = (e.crushSeen = e.crushSeen || {}), c = C[a];
    if (c && c.sure && !sure) return c;   // 직접 들은 것은 소문 · 눈치로 덮지 않는다
    C[a] = { to, day: w.day, how, sure: !!sure }; return C[a];
  }
  /** 짝사랑을 털어놓았을 때 세 갈래 (요즘 어때요 · 속 깊은 이야기 · 확인 말이 같이 쓴다) */
  function crushOptions(w, s, n, z, done = () => toMenu(w, s), again = false) {
    const p = w.player;
    noteCrush(w, n.id, z.id, "told", true);
    return [
      O("응원할게요", "", () => { adjust(n, p.id, 4); s.say("npc", "고마워요… 용기 내 볼게요."); done(); }),
      O("내가 둘을 이어 줄게요", "미션이 추가된다", () => { s.say("me", `내가 ${z.name}에게 슬쩍 말해 볼게요.`); s.say("npc", "정말요?! 부탁해요!"); addMission(w, { type: "match", a: n.id, b: z.id, from: n.id, reward: 0, ...(again ? { again: true } : {}) }); done(); }, "quest"),
      O("그 사람은 별로인데요", "", () => {
        s.say("me", `${jo(z.name, "은/는")} 좀 별로인데요.`); s.say("npc", "…그래요? 왜요?");
        const bad = [...p.known].map((id) => w.events[id]).filter((e) => e && e.actor === z.id && WRONG.has(e.kind)).sort((a, b) => b.day - a.day)[0];
        s.options = [
          ...(bad ? [O("그 사람이 한 일을 말해 준다", "", () => { s.say("me", speak(w, p, bad.text, "heard").replace(/대요\.$/, "대요. 알고 있었어요?")); w.remember(n, bad, false, p.id); adjust(n, z.id, -20); s.say("npc", pick(w, ["…몰랐어요. 다시 생각해 봐야겠네요.", "정말요? …알려 줘서 고마워요."])); done(); })] : []),
          O("그냥 느낌이 그래요", "", () => { s.say("me", "그냥… 느낌이 그래요."); adjust(n, p.id, n.traits.kindness > 0.5 ? -4 : -1); s.say("npc", "느낌만으로 그러는 건 좀 그렇네요."); done(); }),
          back(w, s)];
      }),
      back(w, s)];
  }
  /** 걱정과 짝사랑, 무엇을 먼저 꺼내나 (028): 사정마다 무게, 성격 기울기, 조금의 우연. 그날 꺼낸 것은 다시 꺼내지 않는다 */
  /** 배우자가 눈여겨본 두 사람: 같은 마을 · 혼자인 어른 둘이 서로 45 넘게 좋아한다 */
  function spousePair(w, n) {
    const p = w.player, one = w.residents(n.town, true).filter((x) => x.alive && x.controller !== "player" && x.id !== n.id && isAdult(x) && x.spouse === null && x.lover === null && !x.engaged);
    for (const a of one) for (const b of one) if (a.id < b.id && opinion(a, b.id) >= 45 && opinion(b, a.id) >= 45 && !related(a, b) && !(EX(w).missions || []).some((m) => !m.done && m.type === "match" && (m.b === b.id || m.b === a.id))) return [a, b];
    return null;
  }
  function howTopics(w, n) {
    const p = w.player, out = [], tr = n.traits || {}, worry = 0.85 + (tr.ambition || 0) * 0.3, told = new Set(talksOf(w, n.id).filter((t) => t.day === w.day && t.topic === "told").map((t) => t.ref));
    const trust = opinion(n, p.id) >= 20 || family(p).has(n.id);
    if (trust && n.lover !== null && w.npcs[n.lover] && w.npcs[n.lover].alive && n.lover !== p.id) out.push({ key: "lover", score: 0.8 });
    const c = crushOf(w, n);
    if (c && opinion(n, p.id) >= 20) {
      const [z, v] = c, rival = z.lover !== null || Object.entries(z.rel).some(([k, x]) => +k !== n.id && x >= 50 && w.npcs[+k] && w.npcs[+k].alive && !related(z, w.npcs[+k]));
      const seen = crushSeen(w, n.id), long = seen && seen.to === z.id ? Math.min(0.2, (w.day - seen.day) / 100) : 0;
      out.push({ key: "crush", z, score: (0.5 + (v - 50) / 100 + (rival ? 0.2 : 0) + long) * ((tr.kindness || 0) > 0.6 && lonely(w, n) ? 1.25 : 1) });
    }
    const I = A.illOf(n); if (I) out.push({ key: "ill", score: (0.6 + (I.hurt ? 0.1 : 0) + Math.max(0, 6 - n.health) * 0.1) * worry });
    const good = n.mem.map((m) => w.events[m.e]).filter((e) => e && w.day - e.day < 20 && ((["marriage", "birth"].includes(e.kind) && (e.actor === n.id || e.target === n.id)) || (["build_done", "apprentice_done"].includes(e.kind) && (e.actor === n.id || e.target === n.id)))).sort((a, b) => b.day - a.day)[0];
    if (good) out.push({ key: "good", good, score: 0.9 });
    const recent = (k) => w.events.filter((x) => x && x.kind === k && (x.actor === n.id || x.target === n.id) && w.day - x.day < 30).sort((a, b) => b.day - a.day)[0];
    const br = recent("breakup"), exId = br && (br.actor === n.id ? br.target : br.actor), ex = exId !== undefined && exId !== null ? w.npcs[exId] : null;
    if (ex && ex.alive && ex.id !== p.id && n.lover === null && ex.lover === null && opinion(n, ex.id) >= 40 && opinion(n, p.id) >= 20) out.push({ key: "ex", z: ex, score: 0.75 });   // 030 화해시키기
    { const e = EX(w), heardMatch = [...n.known].some((id) => { const x = w.events[id]; return x && x.kind === "match" && x.actor === p.id; });   // 031
      if (heardMatch && n.spouse === null && n.lover === null && c && opinion(n, p.id) >= 10 && !(e.missions || []).some((m) => !m.done && m.type === "match" && m.a === n.id)) out.push({ key: "askmatch", z: c[0], score: 0.85 });
      const kids = (n.children || []).map((id) => w.npcs[id]).filter((k) => k && k.alive && isAdult(k) && k.spouse === null);
      if (heardMatch && !e.mmOffered && (e.matched || []).length && (A.isElder(n) || kids.length) && opinion(n, p.id) >= 10) out.push({ key: "mmoffer", score: 0.1 + 0.2 * e.matched.length });
      if (n.id === p.spouse && opinion(n, p.id) >= 20 && !(e.missions || []).some((m) => !m.done && m.type === "match" && m.spouse === n.id)) { const pr = spousePair(w, n); if (pr) out.push({ key: "pair", z: pr, score: 0.55 }); }
      if (n.id === p.lover && (e.meetNights || []).filter((d) => w.day - d < 7).length >= 3) out.push({ key: "whomeet", score: 1.5 }); }
    const rj = recent("rejected");
    if (rj && rj.actor === n.id && rj.target !== p.id && w.day - rj.day < 7 && (n.mood ?? 0.6) < 0.5 && w.npcs[rj.target] && opinion(n, p.id) >= 10) out.push({ key: "turned", z: w.npcs[rj.target], score: 0.7 });
    if (n.retired) out.push({ key: "retired", score: 0.3 });
    if (n.apprentice && w.npcs[n.apprentice.master]) out.push({ key: "apprentice", score: 0.35 });
    if ((isAdult(n) && n.gold < 5) || n.hunger >= 2) out.push({ key: "poor", score: (0.4 + n.hunger * 0.25 + (n.gold < 2 ? 0.2 : 0)) * worry });
    const away = [...family(n)].map((id) => w.npcs[id]).find((x) => x && x.alive && x.at_war);
    if (away) out.push({ key: "war", away, score: 0.85 * worry });
    return out.filter((t) => !told.has(t.key)).map((t) => ({ ...t, score: t.score + w.rng.next() * 0.25 })).sort((a, b) => b.score - a.score);
  }
  function shortOf(w, n) { const t = w.towns[n.town]; return Object.keys(t.short || {}).find((id) => t.short[id] >= 3 && G.ITEMS[id] && A.worksOf(n.job).some((x) => x.gives && x.gives[id])) || null; }
  /** 지금 그 사람에게 있는 걱정들: { ref, imp, line, cue(일로 이을 단서) } */
  function needsOf(w, n) {
    const out = [], I = A.illOf(n);
    if (I) out.push({ ref: "ill", imp: 4, line: I.hurt ? "일하다 다쳐서 며칠째 쉬고 있어요." : `${jo(I.name, "이/가")} 들어서 좀 앓고 있어요.`, cue: { kind: "fetch", item: "herb", n: 3, why: I.hurt ? "다친 데 바를 약초가 좀 있었으면 좋겠어요." : "몸이 안 좋아서 달여 마실 약초가 필요해요." } });
    if ((n.gold < 5 && A.isAdult(n)) || n.hunger >= 2) out.push({ ref: "poor", imp: 4, line: "요즘 끼니 잇기도 힘들어요…", cue: null, poor: true });
    const sh = shortOf(w, n);
    if (sh) out.push({ ref: "short:" + sh, imp: 3, line: `요즘 ${jo(G.ITEMS[sh].name, "이/가")} 동나서 다들 찾아요. 만들 사람이 부족해요.`, cue: { kind: "short", item: sh } });
    const fn = fieldNeed(w, n);
    if (fn) out.push({ ref: "field", imp: 3, line: fn.line, cue: fn.cue });
    if (n.fatigue > 0.7) out.push({ ref: "tired", imp: 2, line: "오늘은 좀 지쳤어요. 일이 많았거든요.", cue: { kind: "parcel" } });
    if (lonely(w, n) && !out.length) out.push({ ref: "lonely", imp: 2, line: "요즘 좀 적적해요. 다들 바빠서요.", cue: null });
    return out;
  }
  function resolved(w, n, ref) {
    if (typeof ref !== "string") return false;
    if (ref.startsWith("ms:")) { const m = EX(w).missions.find((x) => x.id === +ref.slice(3)); return !m || m.done; }
    if (ref.startsWith("e")) return false;
    return !needsOf(w, n).some((x) => x.ref === ref);
  }
  const THANKS = { ill: "지난번에 걱정해 줘서 고마워요. 이제 다 나았어요.", poor: "덕분에 요즘은 좀 살 만해요.", tired: "이젠 기운이 좀 나요.", lonely: "요즘은 덜 적적해요. 고마워요.", field: "밭일은 잘 끝났어요. 덕분이에요." };
  const STILL = { ill: "아직 좀 앓아요.", poor: "여전히 빠듯해요.", tired: "아직 좀 지쳐 있어요.", lonely: "여전히 그래요.", field: "아직 일손이 부족해요." };
  function thanksLine(w, n, t) {
    if (t.ref.startsWith("ms:")) { const m = EX(w).missions.find((x) => x.id === +t.ref.slice(3)); return m && m.done && !m.gaveUp ? "덕분에 지난번 그 일 잘 풀렸어요. 고마워요." : null; }
    if (t.ref.startsWith("short:")) { const it = G.ITEMS[t.ref.slice(6)]; return `${jo(it ? it.name : "물건", "이/가")} 동났던 거, 이젠 괜찮아요.`; }
    return THANKS[t.ref] || null;
  }
  /** 지난번에 들은 걱정이 그 사이 풀렸으면 그 사람이 먼저 말한다 */
  function closeResolved(w, n) {
    const L = talksOf(w, n.id); let line = null;
    for (let i = L.length - 1; i >= 0; i--) {
      const t = L[i];
      if (!t.open || t.day >= w.day || !resolved(w, n, t.ref)) continue;
      t.open = false;
      if (!line) line = thanksLine(w, n, t);
    }
    if (line) { logTalk(w, n.id, "thanks", null); adjust(n, w.player.id, 2); }
    return line;
  }
  const openItem = (w, n) => [...talksOf(w, n.id)].reverse().find((t) => t.open && t.day < w.day && !(typeof t.ref === "string" && t.ref.startsWith("ms:") && resolved(w, n, t.ref))) || null;

  // ---- 말의 재료 (§9): 기억 · 사정 · 다른 사람에 대한 마음에서 고르고 점수를 매긴다
  const SHAME = new Set(["rejected", "caught", "arrest", "exile", "jail", "give_up", "dream_lost", "divorce"]);
  const SELF_LINE = {
    marriage: (o) => `얼마 전에 ${o ? jo(o, "과/와") + " " : ""}혼례를 올렸어요. 아직도 꿈만 같아요.`,
    engaged: (o) => `${o ? jo(o, "이랑/랑") + " " : ""}혼례를 올리기로 했어요.`,
    birth: () => "우리 집에 아이가 생겼어요!",
    career: () => "일을 바꿨어요. 아직은 배우는 중이에요.",
    build_done: () => "새 집으로 옮겼어요. 얼마나 좋은지 몰라요.",
    apprentice_done: () => "드디어 견습을 마쳤어요.",
    named: (o, me, e) => SELF_LINE.gear(o, me, e),
    signature: (o, me, e) => { const d = (e && e.data) || {}; return d.dish ? `요즘 제 ${jo(d.dish, "을/를")} 먹으러 이웃 마을에서도 와요.` : null; },
    dressed: (o, me, e) => { const d = (e && e.data) || {}; if (!d.name) return null; return d.mine ? `이 '${d.name}', 당신이 지은 거죠. 다들 어디서 샀냐고 물어요.` : `이 '${d.name}', ${jo(d.mk, "이/가")} 지은 옷이에요.`; },
    gear: (o, me, e) => { const d = (e && e.data) || {}; if (!d.name || (d.q !== "good" && d.q !== "master" && !d.mat)) return null; const ok = d.q === "master" ? "이만한 건 처음 봐요." : d.mat && d.q !== "good" ? d.say || "오래 쓸 것 같아요." : "손에 착 붙어요.", by = d.mat ? `${jo(d.mat, "으로/로")} ` : ""; return d.mine ? `이 ${d.name}, 당신이 ${by}만들어 준 거죠. ${ok}` : `이 ${d.name}, ${jo(d.mk, "이/가")} ${by}만든 거예요. ${ok}`; },
    masterwork: () => "얼마 전에 제 평생 최고작을 만들었어요.",
    dream_done: () => "꿈을 이뤘어요! 아직도 믿기지 않아요.",
    quarrel: (o) => `${o ? jo(o, "이랑/랑") + " " : ""}크게 다퉜어요.`,
    divorce: (o) => `${o ? jo(o, "이랑/랑") + " " : ""}갈라섰어요. 서로 할 만큼 했어요.`,
    rejected: () => "고백했다가 차였어요. 웃지 마요.",
    theft: (o, mine) => (mine ? null : `${o ? o + "한테 " : ""}돈을 도둑맞았어요.`),
    injury: () => "일하다 좀 다쳤어요.",
  };
  const PLAYER_KINDS = new Set(["signature", "trend", "help", "gift", "quest", "learn", "deed", "hero", "masterwork", "duel", "insult", "theft", "pickpocket", "extort", "assault", "murder", "burglary", "marriage", "lovers", "bandits_beaten", "follow_founder", "forgive", "date", "build_done", "contest", "fish_lord", "promise_kept", "promise_broken", "purse_kept", "bandits_fed"]);
  /** '…했대요' → '…했다면서요?' (나에 대한 소문을 물을 때) */
  const asQuestion = (t) => t.replace(/(대|래)(요)?\.$/, (_, a, y) => (a === "대" ? "다" : "라") + "면서" + (y ? "요" : "") + "?").replace(/다더군요\.$|다지 뭐예요\.$/, "다면서요?");
  const JOYFUL = ["좋은 소식이 있어요! ", "반가운 얘기 하나 해 줄게요. ", "이 얘기 들으면 좋아할 거예요. "], SEEN_LEAD = { greedy: "제 눈으로 봤는데, ", bold: "내가 봤는데, ", proud: "제가 직접 봤는데요, ", shy: "저, 저 봤어요… ", plain: "제가 봤는데요, " };
  const LEAD = (n, mood, e, seen) => (seen && SEEN_LEAD[tone(n)]) || ({ warm: mood === "woe" || mood === "wrong" ? "음, 좀 안타까운 얘긴데요… " : mood === "joy" ? JOYFUL[(e.id + n.id) % 3] : "그러고 보니요, ", greedy: "이건 아무한테나 안 해 주는 얘긴데… ", bold: "들었어? ", proud: "제가 듣기로는요, ", shy: "저, 저도 들은 얘긴데요… ", plain: "그러고 보니, " }[tone(n)]);
  /** 남의 허물을 털어놓는 데 드는 믿음(그 사람이 나를 여기는 마음): 가족 · 친한 사람의 허물은 깊이 믿어야, 미운 사람 허물은 쉽게. 허물이 아니면 0 */
  function spillNeed(n, e) {
    if (newsKind(e) !== "wrong" || e.actor === null || e.actor === undefined) return 0;
    const op = opinion(n, e.actor);
    return family(n).has(e.actor) || op >= 30 ? 45 : op <= -15 ? 0 : 20;
  }
  /** 남의 허물을 지금 털어놓을까: 나를 믿는 만큼, 한 사람에게 하루 한 번 */
  function canSpill(w, n, e) { const g = EX(w).gossip || {}; return g[n.id] !== w.day && opinion(n, w.player.id) >= spillNeed(n, e); }
  function spilled(w, n, e) { if (e && newsKind(e) === "wrong" && e.actor !== w.player.id) (EX(w).gossip || (EX(w).gossip = {}))[n.id] = w.day; }
  function topicsOf(w, n) {
    const p = w.player, out = [], tr = tier(w, n), near = NEAR.includes(tr), tk = talky(n), fam = family(n);
    const friend = (id) => id !== null && id !== undefined && id !== p.id && (fam.has(id) || opinion(n, id) >= 30);
    const warmth = tr === "stranger" ? 0.6 : tr === "hostile" ? 0.3 : near ? 1.3 : 1;
    { /* 물려받은 옛이야기 하나 (9.4): 아직 안 들려준 것 가운데 가장 큰 일 */
      const m = maxBy(n.mem.filter((x) => x.t && w.day - w.events[x.e].day > 60 && !p.known.has(x.e)), (x) => w.events[x.e].imp), e = m && w.events[m.e];
      if (e) out.push({ e, m, mood: newsKind(e), ref: "e" + e.id, key: "e" + e.id, kind: "tale", score: ((w.day + n.id) % 4 ? 2 : 7) * warmth * (0.6 + tk * 0.6) /* 며칠에 한 번은 먼저 꺼낸다 */, hook: "옛날이야기 하나 해 주세요.",
        line: `${n.parents.includes(m.v) ? "부모님이 들려주신" : n.parents.some((q) => w.npcs[q].parents.includes(m.v)) ? "집안 어른께 들은" : "스승님이 들려주신"} 얘긴데, ${speak(w, n, e.text, "heard")}` });
    }
    for (const m of n.mem) {
      const e = w.events[m.e];
      if (!e || (e.imp < 2 && e.kind !== "crush_rumor") || w.day - e.day > 60 || e.kind === "theft_unknown" || e.secret === n.id) continue;
      const rec = A.memS(w, m) * Math.max(0.3, 1 - (w.day - e.day) / 60), mood = newsKind(e);
      const base = { e, m, mood, ref: "e" + e.id, key: "e" + e.id };
      if (e.actor === p.id && e.target !== n.id) { /* 나에 대한 소문 */
        if (!PLAYER_KINDS.has(e.kind) || toldRef(w, n.id, base.ref)) continue;
        const via = !m.f && m.v !== null && m.v !== undefined && m.v !== p.id && w.npcs[m.v] ? w.npcs[m.v] : null;
        const line = m.f ? `${speak(w, n, e.text, "seen")} 제가 봤어요.` : (via ? `${jo(via.name, "이/가")} 그러던데, ` : "") + asQuestion(speak(w, n, e.text, "heard")).replace(/^(당신이|네가) /, "");
        out.push({ ...base, kind: "player", via, line, score: e.imp * 2 * rec * (0.6 + tk * 0.6) * warmth, hook: "제 얘기 들었어요?" });
        continue;
      }
      if (e.target === p.id || p.known.has(e.id) || toldRef(w, n.id, base.ref)) continue;
      if (aboutSelf(e, n)) { /* 그 사람 자기 일 */
        const o = e.actor === n.id ? e.target : e.actor, on = o !== null && o !== undefined && w.npcs[o] ? w.npcs[o].name : null;
        const L = SELF_LINE[e.kind] && SELF_LINE[e.kind](on, e.actor === n.id, e);
        if (!L) continue;
        if ((SHAME.has(e.kind) || (mood === "wrong" && e.actor === n.id) || e.kind === "quarrel") && !near) continue; /* 부끄러운 일은 친한 사이에만 */
        out.push({ ...base, kind: "self", line: L, score: e.imp * 1.6 * rec * warmth, hook: mood === "joy" ? "요즘 좋은 일 있어요?" : "무슨 일 있었어요?" });
        continue;
      }
      if (!isAdult(n) && (mood === "wrong" || ["lovers", "rejected", "crush_rumor", "engaged", "divorce"].includes(e.kind))) continue;   /* 아이는 어른들의 사랑과 다툼을 옮기지 않는다 */
      if (stale(w, e, p, n) || (newsKind(e) === "wrong" && !canSpill(w, n, e))) continue;
      const via = !m.f && m.v !== null && m.v !== undefined && w.npcs[m.v] && w.npcs[m.v].id !== p.id ? w.npcs[m.v] : null;
      const heard = via && friend(via.id);
      const line = heard ? `${jo(via.name, "이/가")} 그러던데, ${speak(w, n, e.text, "heard")}` : `${LEAD(n, mood, e, m.f)}${speak(w, n, e.text, m.f ? "seen" : "heard")}`;
      const closeness = friend(e.actor) || friend(e.target) ? 1.4 : heard ? 1.2 : 1;
      out.push({ ...base, kind: heard ? "heard" : "news", via, line, score: e.imp * closeness * rec * (0.4 + tk) * warmth, hook: "무슨 소식 없어요?" });
    }
    const L = talksOf(w, n.id);
    if (isAdult(n)) for (const [k, line, v] of worldLines(w, n)) if (!toldRef(w, n.id, "w" + k, 30)) out.push({ kind: "world", key: "w" + k, ref: "w" + k, mood: "news", line, score: v * (0.75 + (G.hashN(w.seed, n.id, k) % 100) / 200) * (0.6 + tk * 0.8) * warmth, hook: "나라에 무슨 일 있어요?" });   /* 사람마다 마음에 두는 소식이 다르다 */
    if (isAdult(n) && tr !== "hostile") for (const k of A.mindsOf(n)) {   /* 겪고 나서 하게 된 생각 */
      const on = n.mind[k].on, ref = "m" + k + on; if (toldRef(w, n.id, ref, 60) || (k.startsWith("crown:") && k !== A.crownKey(w, n)) || (k === "race:" + p.race && on < 0 && !near)) continue;
      const mine = k.startsWith("crown:") && w.nations[k.slice(6)].ruler === p.id, L = mine ? [on > 0 ? "어려울 때 모른 척하지 않아 주셔서 고마워요." : "솔직히 말할게요. 요즘 우리 마을은 잊힌 것 같아요."] : k === "race:" + p.race && on < 0 ? [`${A.RACES[p.race].name} 사람들하고는 잘 안 맞는 줄 알았어요. 당신은 다르네요.`] : A.mindWord(n, k, "say");
      out.push({ kind: "mind", mk: k, key: ref, ref, mood: "news", line: L[(n.id + Math.floor(w.day / 60)) % L.length], score: 2.2 * (0.6 + tk * 0.8) * warmth, hook: "요즘 무슨 생각 해요?" });
    }
    if (isAdult(n) && tr !== "hostile") for (const o of ownLines(w, n, near)) if (!toldRef(w, n.id, o.ref, 60)) out.push({ ...o, kind: "own", key: o.ref, mood: "news", score: o.v * (0.6 + tk * 0.8) * warmth });
    for (const d of needsOf(w, n)) {
      if (L.some((t) => t.ref === d.ref && (t.open || w.day - t.day < 3))) continue; /* 이미 들은 걱정은 '지난번 그 일'로 */
      out.push({ ...d, kind: "need", key: "n" + d.ref, mood: "woe", score: d.imp * 1.5 * (tr === "stranger" ? 0.5 : 1) * (0.7 + tk * 0.5), hook: "무슨 걱정 있어요?" });
    }
    // 다른 사람 이야기: 내가 아는 사람을 그 사람이 어떻게 여기나
    const z = maxBy(Object.keys(p.rel).map(Number).filter((id) => id !== n.id && w.npcs[id] && w.npcs[id].alive && !fam.has(id) && Math.abs(opinion(n, id)) >= 50 && !toldRef(w, n.id, "op" + id)), (id) => Math.abs(opinion(n, id)));
    if (z !== null && z !== undefined && near) { const Z = w.npcs[z], good = opinion(n, z) > 0; out.push({ kind: "other", ref: "op" + z, key: "op" + z, z: Z, mood: "news", line: good ? `${jo(Z.name, "은/는")} 믿을 만한 사람이에요.` : `${jo(Z.name, "은/는")} 조심해요. 그 사람 얘긴 하고 싶지도 않아요.`, score: 1.5 * tk, hook: null }); }
    return out.sort((a, b) => b.score - a.score);
  }
  const NEWSY = new Set(["heard", "news"]);
  const topTopic = (w, s, n, f) => topicsOf(w, n).find((t) => !(s.seen || []).includes(t.key) && (!f || f(t))) || null;
  /** 말 많은 사람은 먼저 말을 꺼낸다. 과묵한 사람은 아주 친해야 */
  function opensFirst(w, n, tp) {
    const tr = tier(w, n), tk = talky(n);
    if (!tp || tr === "stranger" || tr === "hostile" || tp.score < 3) return false;
    return tk >= 0.6 || (tk >= 0.4 && NEAR.includes(tr));
  }
  /** 그 사람이 꺼낸 말 한 토막: 그 사람 말 → 내 대꾸 2~3개 (§9-3) */
  function openTopic(w, s, tp, unasked) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    (s.seen = s.seen || []).push(tp.key);
    if (tp.e && tp.e.kind === "crush_rumor" && tp.e.data) {   // 028 짝사랑 소문: 건너온 말이면 상대가 같은 일터 · 같은 집 사람으로 바뀌어 있기도 하다
      const a = w.npcs[tp.e.data.a], b = w.npcs[tp.e.data.b];
      if (a && b) {
        let to = b;
        if (tp.m && !tp.m.f && w.rng.next() < 0.3) { const alt = w.alive().filter((x) => x !== a && x !== b && isAdult(x) && x.town === b.town && (x.house === b.house || x.job === b.job)); if (alt.length) { to = w.rng.choice(alt); tp = { ...tp, line: tp.line.split(b.name).join(to.name) }; } }
        noteCrush(w, a.id, to.id, "rumor", false);
      }
    }
    if (!unasked && tp.hook) s.say("me", tp.hook);
    s.say("npc", tp.line);
    if (tp.e) { w.remember(p, tp.e, false, n.id); s.lastRumor = tp.e.id; spilled(w, n, tp.e); }
    if (tp.z) s.topic = tp.z.id;
    if (tp.like) (EX(w).likes = EX(w).likes || {})[n.id] = tp.like;   /* 입맛을 들었다: 인물 쪽의 '좋아하는 것'에 적힌다 */
    logTalk(w, n.id, tp.kind, tp.ref, tp.kind === "need");
    if (NEWSY.has(tp.kind)) logTalk(w, n.id, "news", null);
    s.options = replies(w, s, tp);
  }
  /** '정말요? 그래서요?'에 대한 다음 줄. 과묵한 사람은 짧게 */
  function moreLine(w, n, tp) {
    const p = w.player;
    if (talky(n) < 0.35 && !NEAR.includes(tier(w, n))) return "…그게 다예요.";
    if (tp.kind === "need") return { ill: "약초라도 있으면 좋을 텐데요.", poor: "일이 잘 안 풀려서요.", tired: "일손이 부족해서 혼자 다 했어요.", lonely: "말동무라도 있으면 좋겠어요.", field: "올해는 일손이 영 모자라요." }[tp.ref] || "일손이 부족해서요.";
    if (tp.kind === "other") { const m = n.mem.map((x) => w.events[x.e]).filter((e) => e && (e.actor === tp.z.id || e.target === tp.z.id)).sort((a, b) => b.imp - a.imp)[0]; if (m && (newsKind(m) !== "wrong" || canSpill(w, n, m))) { w.remember(p, m, false, n.id); spilled(w, n, m); return speak(w, n, m.text); } return "그냥 그래요."; }
    if (tp.kind === "player") return tp.via ? `${jo(tp.via.name, "이/가")} 그렇게 말하던걸요.` : "다들 그렇게 말하던데요.";
    if (tp.kind === "mind") { const q = ((n.mind[tp.mk] || {}).e || []).map((id) => w.events[id]).find((x) => x && n.known.has(x.id)); if (!q) return "딱 하나를 꼽긴 어려워요. 살다 보니 그렇게 됐어요."; w.remember(p, q, false, n.id); return speak(w, n, q.text, "seen"); }
    const e = tp.e, cause = e && e.cause !== null ? w.events[e.cause] : null;
    if (cause && n.known.has(cause.id)) { w.remember(p, cause, false, n.id); return `그게 다… ${speak(w, n, cause.text)}`; }
    const actor = e && e.actor !== null && e.actor !== p.id && e.actor !== n.id ? w.npcs[e.actor] : null, target = e && e.target !== null && e.target !== p.id && e.target !== n.id ? w.npcs[e.target] : null;
    if (tp.kind === "tale") return "오래전 일이라 저도 거기까지만 들었어요.";
    if (tp.kind === "world") { const o = topTopic(w, { seen: [tp.key] }, n, (t) => t.kind === "world"); if (!o) return "저도 그 이상은 몰라요."; logTalk(w, n.id, "world", o.ref); return `저도 거기까지만 알아요. 아, 이런 얘기도 있어요. ${o.line}`; }
    if (tp.kind === "own") { const o = topTopic(w, { seen: [tp.key] }, n, (t) => t.kind === "own"); if (!o) return "그게 다예요. 재미없죠?"; logTalk(w, n.id, "own", o.ref); if (o.like) (EX(w).likes = EX(w).likes || {})[n.id] = o.like; return `그게 다예요. 아, 그리고요. ${o.line}`; }
    if (tp.kind === "self") return tp.mood === "joy" ? "다 덕분이죠. 고마운 사람이 많아요." : "그냥… 그렇게 됐어요.";
    const more = detailLine(w, n, tp.mood, actor, target, e ? e.kind : "");
    return e && n.mem.some((m) => m.e === e.id && m.s === "seen") ? more.replace("자세한 건 저도 몰라요.", "제가 본 건 그게 다예요.") : more;
  }
  function replies(w, s, tp) {
    const p = w.player, n = w.npcs[s.nid], R = [];
    const done = (me, line, d) => () => { tick5(s); s.say("me", me); if (d) adjust(n, p.id, d); if (line) s.say("npc", line); toMenu(w, s); };
    const pass = O("그렇군요", "", () => { s.say("me", "그렇군요."); toMenu(w, s); }); pass.pass = true;
    const ask = tp.kind === "mind" ? "무슨 일 있었어요?" : "정말요? 그래서요?", more = O(ask, "", () => { tick5(s); s.say("me", ask); s.say("npc", moreLine(w, n, tp)); s.options = s.options.filter((o) => o !== more); });
    if (tp.kind === "player") {
      const good = (tp.e.sent || 0) >= 0, m = tp.m, relay = m && !m.f && m.v !== null && m.v !== undefined && w.npcs[m.v] && (w.npcs[m.v].mem.find((x) => x.e === tp.e.id) || {}).f === false;
      R.push(O(good ? "네, 했어요" : "네, 그랬어요", "", done(good ? "네, 제가 했어요." : "…네, 그랬어요.", good ? react(n, "deed") : react(n, "bad"), good ? 2 : -1)));
      R.push(O(good ? "별거 아니었어요" : "사정이 있었어요", "", done(good ? "별거 아니었어요." : "사정이 있었어요.", good ? "겸손하시네요." : "…그랬군요.", good ? 2 : 0)));
      if (relay) R.push(O(`${jo(tp.via ? tp.via.name : "소문", "이/가")} 부풀렸네요`, "바로잡는다", () => { tick5(s); s.say("me", "그건 잘못 전해진 거예요."); m.v = p.id; adjust(n, p.id, 1); s.say("npc", "아, 그래요? 제가 바로잡아 둘게요."); toMenu(w, s); }));
      else R.push(pass);
      return R;
    }
    if (tp.kind === "need") {
      if (tp.poor) {
        const food = Object.keys(EX(w).inv).find((id) => G.ITEMS[id] && G.ITEMS[id].food && !G.ITEMS[id].tool && EX(w).inv[id] > 0);
        if (p.gold >= 10) R.push(O("금화 10닢을 건넨다", "", () => { tick5(s); p.gold -= 10; n.gold += 10; w.record("help", `${jo(p.name, "이/가")} 형편이 어려운 ${n.name}에게 금화 10닢을 건넸다`, { actor: p.id, target: n.id, town: n.town, imp: 3, sent: 6, wr: 0.2 }); s.say("npc", react(n, "thanks")); toMenu(w, s); }, "quest"));
        else if (food) R.push(O(`${jo(G.ITEMS[food].name, "을/를")} 나눠 준다`, "", () => { tick5(s); G.take(w, food); n.hunger = Math.max(0, n.hunger - 2); adjust(n, p.id, 10); s.say("npc", react(n, "thanks")); toMenu(w, s); }, "quest"));
      } else if (tp.cue && canHelp(w, n)) R.push(O("도울 일 있어요?", "부탁을 들어준다", () => { s.jobCue = tp.cue; offerJob(w, s); }, "quest"));
      R.push(O(tp.ref === "lonely" ? "제가 말동무 할게요" : "힘내요", "", done(tp.ref === "lonely" ? "제가 말동무 할게요." : "힘내요. 금방 나아질 거예요.", react(n, "thanks"), 3)));
      return R.length >= 2 ? [...R, pass] : [...R, more, pass];
    }
    if (tp.kind === "mind") {
      const m = n.mind[tp.mk], own = tp.mk === "race:" + p.race, king = tp.mk.startsWith("crown:") && w.nations[tp.mk.slice(6)].ruler === p.id, on = m.on;
      const talk = (me, f) => () => { tick5(s); s.say("me", me); s.say("npc", f()); toMenu(w, s); }, mine = (v) => A._.mull(p, tp.mk, v, null);
      const turn = () => {   /* 믿는 사람의 말일수록, 아직 덜 굳었을수록 마음이 움직인다 */
        if (w.rng.next() < clamp(0.3 + opinion(n, p.id) / 150 - (Math.abs(m.s) - 40) / 150, 0.05, 0.9)) { m.s -= on * 22; adjust(n, p.id, 2); return "…듣고 보니 그런 것도 같네요."; }
        adjust(n, p.id, -1); return "겪어 보면 알아요.";
      };
      if (king) return [more, O(on > 0 ? "당연한 일이에요" : "잊지 않았어요", on > 0 ? "" : "마음을 달랜다", talk(on > 0 ? "당연한 일이에요." : "잊지 않았어요. 살펴볼게요.", on > 0 ? () => { adjust(n, p.id, 2); return react(n, "thanks"); } : turn)), pass];
      if (own) return [more, O("앞으로도 잘 지내요", "", talk("앞으로도 잘 지내요.", () => { adjust(n, p.id, 3); m.s -= on * (on < 0 ? 22 : -6); return react(n, "thanks"); })), pass];
      return [O("저도 그렇게 생각해요", "", talk("저도 그렇게 생각해요.", () => { adjust(n, p.id, 3); m.s = clamp(m.s + on * 5, -100, 100); mine(on * 6); return "역시. 말이 통하네요."; })),
        O("꼭 그렇지만은 않아요", "설득해 본다", talk("꼭 그렇지만은 않아요.", () => { mine(-on * 6); return turn(); })), more, pass];
    }
    if (tp.kind === "other") return [more, pass];
    const sym = tp.mood === "joy" ? ["잘됐네요!", tp.kind === "self" || tp.kind === "tale" ? react(n, "thanks") : "그렇죠? 저도 기뻤어요.", 2] : tp.mood === "woe" ? ["안됐네요…", tp.kind === "self" || tp.kind === "tale" ? react(n, "thanks") : "그러게요. 다들 마음이 안 좋아요.", 2] : tp.mood === "wrong" ? ["정말요? 믿기 어려운데요", tone(n) === "bold" || tone(n) === "proud" ? "내 말을 못 믿겠다는 거예요?" : "저도 처음엔 그랬어요.", 0] : null;
    if (sym) R.push(O(sym[0], "", done(sym[0], sym[1], sym[2])));
    else if (tp.kind === "tale") R.push(O("재밌는 이야기네요", "", done("재밌는 이야기네요.", react(n, "thanks"), 2)));
    R.push(more, pass);
    return R.slice(0, 3);
  }
  /** '지난번에 말한 그 일 어떻게 됐어요?' (§7) */
  function followUp(w, s, it) {
    tick5(s);
    const n = w.npcs[s.nid];
    logTalk(w, n.id, "follow", it.ref);
    s.say("me", "지난번에 말한 그 일 어떻게 됐어요?");
    if (it.ref.startsWith("ms:")) { s.say("npc", "아직이에요. 기다리고 있을게요."); s.options = [O("곧 할게요", "", () => { s.say("me", "곧 할게요."); toMenu(w, s); })]; return; }
    const d = needsOf(w, n).find((x) => x.ref === it.ref);
    s.say("npc", STILL[it.ref] || "아직 그대로예요.");
    s.options = d ? replies(w, s, { ...d, kind: "need", key: "n" + d.ref, mood: "woe" }).filter((o) => !/^(정말요|힘내요)/.test(o.label) || o.pass) : [O("그렇군요", "", () => toMenu(w, s))];
    if (!s.options.some((o) => o.pass)) { const ps = O("그렇군요", "", () => toMenu(w, s)); ps.pass = true; s.options.push(ps); }
  }

  // ---- 평판 (§10): 내가 한 일이 소문을 타고 퍼진 것. 마을마다, 말로만
  const REP_TITLE = { help: "남을 돕는", gift: "인심 좋은", quest: "부탁을 잘 들어주는", learn: "가르쳐 주는", deed: "큰일을 해낸", hero: "큰일을 해낸", masterwork: "실력 좋은", duel: "주먹이 센", insult: "말이 거친", theft: "손버릇 나쁜", pickpocket: "손버릇 나쁜", burglary: "손버릇 나쁜", extort: "남을 겁주는", assault: "주먹을 휘두르는", murder: "무서운", marriage: "혼례를 올린", bandits_beaten: "산적을 물리친", follow_founder: "새 나라를 꿈꾸는", forgive: "너그러운", match: "중매 잘 서는", cheat: "바람피운", lie_found: "남의 마음을 가지고 노는" };
  const STEAL = new Set(["theft", "pickpocket", "burglary", "extort"]);
  function titleFor(e, viewer) {
    if (viewer && STEAL.has(e.kind)) { const v = valueOf(viewer); if (v === "wealth") return "약삭빠른"; if (v === "harmony") return "못 믿을"; }
    return REP_TITLE[e.kind] || ((e.sent || 0) >= 0 ? "좋은 일을 한" : "소문이 도는");
  }
  const myDeeds = (w) => { const p = w.player; return [...p.known].map((id) => w.events[id]).filter((e) => e && e.actor === p.id && e.imp >= 2 && !e.secret && (REP_TITLE[e.kind] || e.sent)); };
  /** 이 마을에서 나를 부르는 말 (많이 퍼진 것부터 셋) */
  function repOf(w, town) {
    const p = w.player, res = w.residents(town, true).filter((n) => n.controller !== "player" && n.id !== p.id);
    const by = {};
    for (const e of myDeeds(w)) {
      const kn = res.filter((n) => n.known.has(e.id));
      if (!kn.length) continue;
      const vias = {};
      for (const n of kn) { const m = n.mem.find((x) => x.e === e.id); if (m && !m.f && m.v !== null && m.v !== undefined && m.v !== p.id && w.npcs[m.v]) vias[m.v] = (vias[m.v] || 0) + 1; }
      const top = Object.entries(vias).sort((a, b) => b[1] - a[1])[0], t = titleFor(e);
      if (!by[t] || by[t].k < kn.length) by[t] = { e, k: kn.length, title: t, via: top ? w.npcs[+top[0]] : null };
    }
    const out = Object.values(by).sort((a, b) => b.k * b.e.imp - a.k * a.e.imp).slice(0, 3);
    const ex = EX(w); ex.rep = ex.rep || {}; ex.rep[town] = Object.fromEntries(out.map((r) => [r.e.id, r.k]));
    return out.map((r) => ({ title: `${r.title} 사람`, from: r.via ? `${r.via.name}에게서 퍼짐` : "목격자들에게서 퍼짐", spread: r.k >= 7 ? "마을 전체에 알려짐" : r.k >= 3 ? "꽤 알려짐" : "일부만 알고 있음" }));
  }
  /** 무리마다 한 줄: 상인들 · 경비들 · 다른 겨레 사람들 */
  function repGroups(w, town) {
    const p = w.player, res = w.residents(town, true).filter((n) => n.controller !== "player" && n.id !== p.id && isAdult(n));
    return [["상인들", (n) => n.job === "merchant"], ["경비들", (n) => JOBS[n.job] && JOBS[n.job].guard], ["다른 종족 사람들", (n) => n.race !== p.race]].map(([name, f]) => {
      const g = res.filter(f); if (!g.length) return null;
      const kn = g.filter((n) => tier(w, n) !== "stranger"), v = kn.length ? kn.reduce((a, n) => a + opinion(n, p.id), 0) / kn.length : 0;
      return { name, word: !kn.length ? "아직 잘 모른다" : v >= 25 ? "믿을 만하다" : v >= 8 ? "좋게 본다" : v <= -25 ? "꺼린다" : v <= -8 ? "조심스럽게 본다" : "조용히 지켜본다" };
    }).filter(Boolean);
  }
  /** 처음 보는 사람이 나에 대해 들은 일 (가장 무거운 것) */
  const heardOfMe = (w, n) => maxBy(myDeeds(w).filter((e) => n.known.has(e.id) && e.target !== n.id), (e) => e.imp) || null;

  // ---- 선택지 그릇
  const O = (label, hint, go, cls) => ({ label, hint, go, cls });
  /* 지금 목표가 시키는 말. '다른 대화' 안에 묻히지 않게 처음 네 줄로 올린다 (첫걸음은 step.lift, 마을 정착은 ARC id, 꿈은 dream id) */
  const LIFT = { gift: /^선물을 건넨다/, teach: /^내가 아는 걸/, room: /^집을 고치고/, shop: /^무언가 가르쳐/, take_hand: /에서 일해 볼래요/, pupil: /^제 밑에서|^오늘 일 좀/, nation: /^저랑 새 나라|^이제 나라/ };
  function goalWords(w, step) {
    const m = EX(w).missions, arc = m.find((x) => !x.done && x.type === "arc"), dr = m.some((x) => !x.done && x.type === "dream") && w.player.dream;
    return [step.lift, arc && (arcNext(w, arc) || {}).id, dr && dr.id].map((k) => LIFT[k]).filter(Boolean);
  }
  function toMenu(w, s) {
    const p = w.player, n = w.npcs[s.nid], e = EX(w), tr = tier(w, n), adult = isAdult(n), op = opinion(n, p.id);
    const metDay = (e.met || {})[n.id], acq = tr !== "hostile" && (tr !== "stranger" || (metDay !== undefined && metDay < w.day));
    const near = NEAR.includes(tr) || op >= 25;
    const lead = [], quest = [], jobL = [], tierL = [], g = { ask: [], give: [], heart: [], rough: [] };
    // 1) 그 사람이 꺼낼 말: 지난번 그 일 · 걱정 · 소식
    const fu = openItem(w, n);
    { const ask = (w.loanAsks || []).find((q) => q.from === n.id && w.day - q.day < 10);   /* 018: 주민이 나에게 돈을 빌리려 한다 */
      if (ask) lead.push(O(`(${jo(n.name, "이/가")} 금화 ${ask.gold}닢을 빌려 달라고 한다)`, ask.why || "", () => lendAsk(w, s, ask), "quest")); }
    { const dead = n.grief && adult && tr !== "hostile" ? w.npcs[n.grief.of] : null, C = (e.consoled = e.consoled || {});
      if (dead && C[n.id] !== dead.id) lead.push(O("얼마나 상심이 커요", "", () => { C[n.id] = dead.id; tick5(s); s.say("me", `${dead.name} 일은 정말 안됐어요.`); adjust(n, p.id, 6 + n.traits.kindness * 4); s.say("npc", pick(w, ["…고마워요. 그 말이 큰 힘이 되네요.", "와 줘서 고마워요. 혼자 있으면 자꾸 생각나요."])); toMenu(w, s); }, "heart")); }
    if (fu && !saidToday(w, n.id, "follow") && tr !== "hostile") lead.push(O("지난번에 말한 그 일 어떻게 됐어요?", "", () => followUp(w, s, fu), "quest"));
    else if (tr !== "hostile") { const tp = topTopic(w, s, n, (t) => t.hook && t.score >= 2); if (tp) lead.push(O(tp.hook, "", () => openTopic(w, s, tp), "quest")); }
    // 2) 미션 · 약속
    if (owed(w, n).length) quest.push(O("부탁하신 일 끝냈어요", "", () => reportTalk(w, s, n), "quest"));
    else if (e.ws && e.ws.hand && e.ws.h.who === n.id) quest.push(O("부탁하신 일 말인데요", "", () => halfwayTalk(w, s, n), "quest"));
    for (const m of e.missions) {
      if (m.done || m.ready) continue;
      if (m.type === "aid" && m.from === n.id) quest.push(O({ work: "일 도와주러 왔어요", teach: "일 배우러 왔어요", spar: "연습하러 왔어요", intro: "이웃들을 소개해 줄게요" }[m.act], m.act === "work" ? "두 시간" : "한 시간", () => { s.say("npc", pick(w, ["와 줬네요! 그럼 시작해요.", "기다렸어요. 어서 해요."])); aidGo(w, s, n, m); }, "quest"));
      if (m.type === "probe" && m.town === n.town && A.age(n) >= 6) { if (!m.asked.includes(n.id)) quest.push(O("제 돈을 훔친 사람 봤어요?", "", () => probeAsk(w, s, n, m), "quest")); else if ((seenN(m) >= 2 || !probeNext(w, m)) && adult && !m.wrong.includes(n.id)) quest.push(O("당신이 훔쳤죠?", "도둑으로 지목한다", () => probeAccuse(w, s, n, m), "harm")); }
      if (m.type === "message" && m.to === n.id) quest.push(m.mend ? O(`${w.npcs[m.from].name}의 말을 전한다`, "미션", () => mendWord(w, s, m), "quest") : O(`${w.npcs[m.from].name}의 안부를 전한다`, "미션", () => { s.say("me", `${jo(w.npcs[m.from].name, "이/가")} 안부 전해 달래요.`); s.say("npc", pick(w, ["어머, 정말요? 고마워요. 나도 보고 싶다고 전해 줘요.", "그 사람이? 잊지 않았구나…", "하하, 그 녀석 아직 살아 있었군!"])); adjust(n, m.from, 10); completeMission(w, m, "안부를 전했다."); toMenu(w, s); }, "quest"));
      if (m.type === "parcel" && m.to === n.id) quest.push(O(`${jo(m.what || "꾸러미", "을/를")} 건넨다`, "심부름", () => { if (m.bag) { returnPurse(w, s, n, m); return; } s.say("me", `${jo(w.npcs[m.from].name, "이/가")} 보낸 ${jo(m.what || "꾸러미", "이에요/예요")}.`); s.say("npc", pick(w, ["어머, 벌써 왔네요? 수고했어요.", "기다리던 거예요! 고마워요.", "이 먼 데까지… 고생했어요."])); adjust(n, p.id, 4); completeMission(w, m, "심부름을 마쳤다!"); toMenu(w, s); }, "quest"));
      if (m.type === "match" && (m.b === n.id || m.a === n.id) && w.npcs[m.a] && w.npcs[m.b]) quest.push(O(`소개 · ${w.npcs[m.a].name} → ${w.npcs[m.b].name}`, "단계를 고른다", () => matchMenu(w, s, m), "quest"));
      if (m.type === "fetch" && m.from === n.id && G.has(w, m.item, m.n)) quest.push(O(`${G.ITEMS[m.item].name} ${m.n}개를 건넨다`, "미션", () => { G.take(w, m.item, m.n); s.say("me", "부탁한 거 가져왔어요."); s.say("npc", pick(w, ["정말 고마워요!", "와, 이렇게 빨리?", "덕분에 살았어요."])); completeMission(w, m, "", true); if (m.reward > 0) { s.say("npc", `여기 금화 ${m.reward}닢이에요.`); coins(); } toMenu(w, s); }, "quest"));
    }
    const sm = e.missions.find((m) => !m.done && m.type === "story" && m.tell && m.mentor === n.id);
    if (sm) quest.push(O(sm.tell === "begin" ? "무엇부터 하면 될까요?" : "말씀하신 거 해 봤어요", "", () => { s.say("me", sm.tell === "begin" ? "무엇부터 하면 될까요?" : "말씀하신 거 해 봤어요."); if (sm.tell === "begin") { beginTalk(w, s, n, sm, true); return; } storyReport(w, s.say); if (stepOf(w, sm).pick) pickMenu(w, s); else toMenu(w, s); }, "quest"));
    const st0 = e.missions.find((m) => !m.done && m.type === "story" && !m.tell), step = st0 ? stepOf(w, st0) : {};   /* 첫걸음이 시키는 말은 늘 고를 수 있어야 한다 */
    if (step.pick && st0.mentor === n.id) quest.push(O("직업을 정할게요", "", () => { s.win = "jobpick"; }, "quest"));
    if (step.ask && adult && !(st0.asked || []).includes(n.id)) quest.push(O("수상한 일 없었어요?", "", () => watchAsk(w, s, st0), "quest"));
    if (step.favor && adult && canHelp(w, n)) quest.push(O("도울 일 있어요?", "부탁을 들어준다", () => offerJob(w, s), "quest"));
    const vc0 = visitCtx(w, n);
    if (vc0) quest.push(O("집에서 함께 시간 보내기", vc0.isHost ? "차·저녁·집 구경·속 깊은 이야기" : "가족 이야기", () => visitMenu(w, s, vc0), "heart"));
    if (adult && (op >= 10 || e.missions.some((m) => !m.done && m.type === "dreampick" && m.mentor === n.id)) && e.missions.some((m) => (!m.done && m.type === "dreampick") || (m.type === "arc" && m.done)) && !p.dream)
      quest.push(O("앞으로의 꿈 이야기", "어떻게 살고 싶은지 털어놓는다", () => dreamMenu(w, s), "quest"));
    else if (adult && p.dream && op >= 10) g.ask.push(O("꿈을 바꾸고 싶어요", `지금 꿈: ${A.dreamName(p)}`, () => dreamMenu(w, s)));
    // 3) 직업 말: 처음에는 하나만, 나머지는 무리 안에
    const haul = (A.JOBS[n.job] || {}).haul;
    const canLearn = knowList(n).filter((k) => !A.knows(p, k)), canTeach = knowList(p).filter((k) => !A.knows(n, k));
    const storyStep = e.missions.some((m) => !m.done && (m.type === "story" || m.type === "dream"));
    if (haul && !n.trip && !saidToday(w, n.id, "trade")) jobL.push(["ask", O("다른 마을 사정은 어때요?", "다녀온 마을의 재고를 듣는다", () => { logTalk(w, n.id, "trade"); hearTrade(w, s); })]);
    if (haul === "people" && !n.trip && !A.asleep(w, n) && !G.isNight(w)) jobL.push(["give", O("마차 타고 갈래요", "요금을 내고 다른 마을로 이동", () => coachMenu(w, s), "quest")]);
    { const my = realmRuledBy(w, p); if (my && herald(w, p.home) === n) jobL.unshift(["ask", O("나랏일을 의논하고 싶어요", "", () => { s.say("me", "나랏일을 의논하고 싶어요."); s.say("npc", realmNews(w, my, n)); realmMenu(w, s, my); }, "quest")]); }
    if (pleaTo(w, n) && (n.plea || w.day - (n.asked ?? -99) >= 5)) jobL.push(["ask", O("따로 나라를 세운다면서요?", n.plea ? "답변 대기 중" : "", () => pleaTalk(w, s), "quest")]);
    { const med = mediateTarget(w, n); if (med) jobL.push(["ask", O(realmRuledBy(w, p) ? "우리 두 나라 관계를 개선하고 싶어요" : `${jo(A.nationName(w, med.other), "과/와")}의 사이를 중재하고 싶습니다`, med.war ? "휴전을 제안한다 · 두 나라에서의 영향력" : `지금 ${A.tieBand(med.v)} · 두 나라에서의 영향력`, () => mediate(w, s, med), "quest")]); }
    { /* 016 일손: 남의 일손 되기 · 그만두기 · 내 일손 두기 · 내보내기 */
      const myH = A.hireOfHand(w, p.id), myL = A.leaseOf(w, p), nL = A.leaseOf(w, n), npc = n.controller !== "player" && n.id !== p.id;
      if (npc && canAskHand(w, n) && (e.handHeard || {})[n.id] === w.day) jobL.push(["give", O("제가 일꾼으로 일해 볼게요", `${(JOBS[n.job] || {}).name || "그"} 일을 하게 된다`, () => askHand(w, s), "quest")]);   /* 일손을 구한다는 말을 오늘 들었을 때만 */
      if (npc && myH && myH.boss === n.id) jobL.push(["give", O("일을 그만두겠어요", "일을 그만둔다", () => quitHand(w, s))]);
      const mineN = A.hiresOf(w, p.id).find((h) => h.hand === n.id);
      if (npc && mineN) jobL.push(["give", O("이제 그만 나와도 돼요", "일꾼을 해고한다", () => dismissHand(w, s, mineN), "harm")]);
      else if (npc && adult && myL && n.town === myL.town && !nL && !A.hireOfHand(w, n.id) && A.hiresOf(w, p.id).length < (A.HIRE_MAX[myL.kind] || 1)) jobL.push(["give", O(`제 ${A.LEASE_NAME[myL.kind]}에서 일해 볼래요?`, `하루 ${handWage(p)}닢`, () => offerHand(w, s), "quest")]);
    }
    /* 꿈: 제자 · 새 나라 */
    if (n.apprentice && n.apprentice.master === p.id && !saidToday(w, n.id, "lesson")) jobL.unshift(["give", O("오늘 일 좀 가르쳐 줄게요", "한 시간", () => lesson(w, s), "quest")]);
    if (adult && acq && !saidToday(w, n.id, "pupil") && A.skillLv(p, mainSkill(p)) >= 3 && p.job !== "tailor" && !A.pupilOf(w, p) && A.pupilsFor(w, p).includes(n)) jobL.push(["give", O("제 밑에서 배워 볼래요?", `${JOBS[p.job].name} 일을 물려준다`, () => pupilAsk(w, s), "quest")]);
    if (p.dream && p.dream.id === "nation" && !p.plea && adult) {
      if (n.follows === p.id && A.pleaMates(w, p).length >= 3 && p.gold >= 120) jobL.unshift(["ask", O("이제 나라를 세워요", "", () => foundMenu(w, s), "quest")]);
      else if ((n.follows === null || n.follows === undefined) && n.town === p.home && !n.title && !A.isRuler(w, n) && w.day - ((e.asked || {})[n.id] ?? -99) >= 10) jobL.unshift(["ask", O("저랑 새 나라를 세워요", "뜻을 함께할 사람을 모은다", () => nationAsk(w, s), "quest")]);
    }
    if (n.job === "builder" && adult && p.home) jobL.push(["give", O("집을 고치고 싶어요", e.reno ? (e.reno.builder === n.id ? `공사 중 · ${Math.max(0, e.reno.until - w.day)}일 남음` : "다른 목수가 공사 중") : "확장·지붕·벽·바닥", () => renoMenu(w, s), "quest")]);
    if (p.job === "builder" && adult && n.id !== p.id && n.gold >= 40 && canHelp(w, n) && op >= -10 && A.buildJob(w, n)) jobL.push(["give", O("집에 고칠 데 없어요?", "목수로서 일감을 얻는다", () => askBuild(w, s), "quest")]);
    if (adult && canLearn.length && (acq || storyStep)) jobL.push(["give", O("무언가 가르쳐 줄 수 있어요?", `${canLearn.map((k) => A.KNOW(k).name).join(", ")}`, () => learnMenu(w, s, canLearn), "quest")]);
    if (adult && canTeach.length && (acq || storyStep)) g.give.push(O("내가 아는 걸 알려 줄게요", `${canTeach.map((k) => A.KNOW(k).name).join(", ")}`, () => teachMenu(w, s, canTeach)));
    // 4) 사이에 맞는 말
    const how = !saidToday(w, n.id, "how") && tr !== "hostile" ? O("요즘 어때요?", "그 사람의 사정을 듣는다", () => { logTalk(w, n.id, "how"); howAreYou(w, s); }) : null;
    const appt = adult && n.controller !== "player" && acq && !pendingAppt(w, n) && !saidToday(w, n.id, "appt") ? O("같이 놀러 갈래요?", "약속을 잡는다", () => { logTalk(w, n.id, "appt"); askAppt(w, s); }) : null;
    const praise = acq && !saidToday(w, n.id, "praise") ? O("칭찬한다", "", () => { logTalk(w, n.id, "praise"); praiseTalk(w, s); }, "heart") : null;
    if (tr === "stranger" && metDay === w.day && !s.lines.some((l) => l.who === "me") && !saidToday(w, n.id, "hello")) tierL.push(O("처음 뵙겠습니다", "인사", () => { tick5(s); logTalk(w, n.id, "hello"); s.say("me", `처음 뵙겠습니다. ${jo(p.name, "이에요/예요")}.`); adjust(n, p.id, 1); s.say("npc", talky(n) < 0.35 ? "…네." : pick(w, ["네, 반가워요.", "잘 부탁해요."])); toMenu(w, s); }));
    else if (tr === "acq" && how) tierL.push(how);
    else if (["friend", "close"].includes(tr) && appt) tierL.push(appt);
    else if (["spouse", "lover"].includes(tr) && praise) tierL.push(praise);
    // 묻기
    if (how && !tierL.includes(how)) g.ask.push(how);
    const news = tr !== "hostile" && topTopic(w, s, n, (t) => NEWSY.has(t.kind));
    if (news && !lead.some((o) => o.label === news.hook)) g.ask.push(O("무슨 소식 없어요?", "소문을 듣는다", () => openTopic(w, s, news)));
    const wt = tr !== "hostile" && topTopic(w, s, n, (t) => t.kind === "world");
    if (wt && !lead.some((o) => o.label === wt.hook)) g.ask.push(O(wt.hook, "나라 · 전쟁 · 왕", () => openTopic(w, s, wt)));
    const mine = acq && topTopic(w, s, n, (t) => t.kind === "own");
    if (mine && !lead.some((o) => o.label === mine.hook)) g.ask.push(O(mine.hook, "그 사람에 대해 듣는다", () => openTopic(w, s, mine)));
    if (adult && n.dream && !knowsDream(w, n) && !saidToday(w, n.id, "dream")) g.ask.push(O("꿈이 뭐예요?", "그 사람이 바라는 삶을 듣는다", () => { logTalk(w, n.id, "dream"); askDream(w, s); }));
    if (acq) g.ask.push(O("다른 사람에 대해 물어볼게요", "누군가에 대해 묻는다", () => askMenu(w, s)));
    // 주고받기
    const items = Object.keys(e.inv).filter((id) => G.ITEMS[id] && !G.ITEMS[id].tool && e.inv[id] > 0);
    if (items.length && (e.gifted || {})[n.id] !== w.day) g.give.push(O("선물을 건넨다", "가방에서 고른다", () => giftMenu(w, s)));
    { const U = A.unionOf(w, n), myU = A.unionOf(w, p), pl = A.leaseOf(w, p);   /* 019 조합 */
      if (adult && n.controller !== "player" && U && U.town === p.town && !myU && A.unionFit(w, U, p)) g.give.push(O("조합에 가입하고 싶어요", `${U.name} · 계절마다 회비 ${U.dues}닢`, () => joinUnion(w, s, U), "quest"));
      if (myU && U === myU) { g.give.push(O("조합을 탈퇴할게요", myU.name, () => { tick5(s); s.say("me", "조합을 탈퇴할게요."); A.leaveUnion(w, myU, p.id); s.say("npc", "그래요. 아쉽네요."); toMenu(w, s); }));
        if (myU.head === p.id) g.ask.push(O("조합 금고 현황", "", () => { tick5(s); const late = myU.members.filter((id) => (myU.behind[id] || 0) > 0).map((id) => w.npcs[id].name); s.say("sys", `금고 ${Math.floor(myU.chest)}닢 · 조합원 ${myU.members.length}명${late.length ? ` · 회비 미납 ${late.join(", ")}` : ""}`); toMenu(w, s); })); }
      if (adult && n.controller !== "player" && !U && !myU && pl && pl.kind === A.ownKind(p.job) && n.job === p.job && A.leaseOf(w, n) && A.leaseOf(w, n).kind === pl.kind && !A.unionsIn(w, p.town).some((x) => x.job === p.job)) {
        const owners = w.residents(p.town, true).filter((m) => m.job === p.job && A.leaseOf(w, m) && A.leaseOf(w, m).kind === pl.kind).length;
        if (owners >= 3) g.give.push(O("조합을 만들면 어떨까요?", "내가 조합장이 된다", () => { tick5(s); s.say("me", `우리 ${JOBS[p.job].name}끼리 조합을 만들면 어떨까요?`); if (opinion(n, p.id) >= 0) { A.foundUnion(w, p.town, p.job, p, [n.id]); s.say("npc", "좋아요. 나도 가입할게요."); } else s.say("npc", "글쎄요, 난 빠질게요."); toMenu(w, s); }, "quest"));
      } }
    { const mine = A.debtTo(w, p, n);   /* 018 빚: 빌리기 · 고리대금업자 · 갚기 */
      if (mine) g.give.unshift(O(`빌린 돈 갚을게요 (남은 ${mine.left}닢)`, `상환일 ${w.date(mine.due)}`, () => payBack(w, s, mine), "quest"));
      else if (adult && n.controller !== "player" && A.isUsurer(n) && !saidToday(w, n.id, "borrow")) g.give.push(O("돈을 빌리고 싶어요", "20닢 · 계절마다 이자 15%", () => { logTalk(w, n.id, "borrow"); borrow(w, s, true); }));
      else if (adult && near && op >= 30 && !saidToday(w, n.id, "borrow")) g.give.push(O("금화 좀 빌려줄 수 있어요?", "20닢 · 1년 뒤 상환", () => { logTalk(w, n.id, "borrow"); borrow(w, s); })); }
    // 마음
    if (praise && !tierL.includes(praise)) g.heart.push(praise);
    if (appt && !tierL.includes(appt)) g.heart.push(appt);
    { const cs = crushSeen(w, n.id), cz = cs && w.npcs[cs.to];   /* 028 확인 말: 소문 · 눈치로만 안 짝사랑 */
      for (const o of cheatOpts(w, s, n)) g.heart.push(o);
      if (cs && !cs.sure && cz && op >= 10 && !saidToday(w, n.id, "crushask")) g.heart.push(O(`혹시 ${jo(cz.name, "을/를")} 좋아해요?`, "소문을 확인한다", () => { logTalk(w, n.id, "crushask"); crushAsk(w, s, n, cz); }, "heart")); }
    if (adult && !related(p, n) && op >= 25 && !e.missions.some((m) => !m.done && m.type === "visit" && m.to === n.id) && !saidToday(w, n.id, "visit")) g.heart.push(O("집에 놀러 가도 돼요?", "친한 사이라면 초대해 준다", () => { logTalk(w, n.id, "visit"); askVisit(w, s); }, "heart"));
    if (adult && !related(p, n) && near) g.heart.push(...heartOpts(w, s));
    if (adult && [n.spouse, n.lover].includes(p.id)) g.heart.push(O("헤어지자고 한다", "", () => leaveMenu(w, s), "harm"));
    // 거친 말
    const wrong = wrongsBy(w, n);
    if (wrong) g.rough.push(O(`${wrong.text.length > 18 ? "그 일" : wrong.text}에 대해 따진다`, "나에게 한 짓을 따진다", () => conflictMenu(w, s, wrong), "harm"));
    const known = wrong || tr === "hostile" || (metDay === undefined ? acq : metDay < w.day);   /* 오늘 처음 만난 사람에게는 시비를 권하지 않는다 */
    if (known) g.rough.push(O("언성을 높인다", "위협하거나 모욕한다", () => conflictMenu(w, s, null), "harm"));
    if (known && adult && !s.picked) g.rough.push(O("(몰래) 소매치기한다", "들키면 수배된다", () => pickpocket(w, s), "harm"));
    // 처음 보이는 말: 미션·약속 → 그 사람 말 → 직업 말 하나 → 사이 말 하나, 남는 칸은 묻기·주고받기·마음에서
    for (const [k, o] of jobL.slice(1)) g[k].push(o);
    const lift = goalWords(w, step), up = ["ask", "give"].flatMap((k) => { const hit = g[k].filter((o) => lift.some((r) => r.test(o.label))); g[k] = g[k].filter((o) => !hit.includes(o)); return hit; });
    const all = [...quest, ...up, ...lead, ...jobL.slice(0, 1).map(([, o]) => o), ...tierL], first = all.slice(0, 4);
    g.ask.unshift(...all.slice(4));   /* 넘친 말도 사라지지 않고 '다른 대화' 안에 남는다 */
    const cap = acq ? 4 : 2;
    for (const k of ["ask", "give", "heart"]) while (first.length < cap && g[k].length) first.push(g[k].shift());
    const bye = O("잘 있어요", "대화를 마친다", () => { s.say("me", pick(w, ["그럼 이만.", "또 봐요.", "잘 있어요!"])); s.say("npc", farewell(w, n)); s.over = true; });
    s.more = Object.entries(g).flatMap(([k, L]) => L.filter((o) => !first.includes(o)).map((o) => ((o.grp = GRP[k]), o)));
    const opts = [...first];
    if (s.more.length) { const mo = O(MORE, "질문 · 부탁·거래 · 관계 · 시비", () => { s.options = [...s.more, O("처음으로", "", () => toMenu(w, s)), bye]; }); mo.more = true; opts.push(mo); }
    opts.push(bye);
    s.options = opts;
  }
  /** 보이는 말에 없으면 '다른 말…' 안까지, 그 사람이 먼저 꺼낸 말이면 넘기고 찾는다 (시험·자동 인생용) */
  function findOpt(s, f) {
    let o = s.options.find(f);
    if (o) return o;
    const ps = s.options.find((x) => x.pass);
    if (ps) { ps.go(); o = s.options.find(f); if (o) return o; }
    return s.options.some((x) => x.more) ? (s.more || []).find(f) || null : null;
  }
  /** 직업 고르기까지 왔다: 고르면 대화가 끝나고 바로 직업 창이 열린다 (ui.js endSession) */
  function pickMenu(w, s) {
    s.options = [O("직업을 정할게요", "", () => { s.win = "jobpick"; }, "quest"), O("조금 더 생각해 볼게요", "", () => { s.say("me", "조금 더 생각해 볼게요."); s.say("npc", "그래요. 정하면 다시 와요."); s.over = true; })];
  }
  const stepOf = (w, m) => startsOf(m.job, m, w)[m.step] || {};
  const CRIME = new Set(["theft", "revenge", "murder", "assault", "duel", "pickpocket", "burglary", "extort"]);
  /** 경비병의 첫걸음: 수상한 일을 묻는다. 그 사람이 정말 아는 것만 말한다 (아는 범죄 → 마을에 온 외지인 → 없다) */
  function watchAsk(w, s, m) {
    const p = w.player, n = w.npcs[s.nid]; tick5(s); (m.asked = m.asked || []).push(n.id);
    s.say("me", "요즘 수상한 일 없었어요?");
    const L = n.mem.map((x) => ({ x, e: w.events[x.e] })).filter(({ e }) => e && CRIME.has(e.kind) && w.day - e.day < 30 && e.actor !== p.id).sort((a, b) => b.e.day - a.e.day);
    const own = L.find(({ e }) => e.actor === n.id || (e.actor !== null && family(n).has(e.actor) && n.traits.kindness < 0.8)), hit = L.find(({ e }) => e.actor !== n.id && !(own && own.e === e));
    const guest = w.alive().find((x) => x !== p && x.town !== n.town && A.locOf(x) === n.town && w.towns[x.town]);
    if (tier(w, n) === "hostile") s.say("npc", "내가 왜 알려 줘야 하죠?");
    else if (hit) { s.say("npc", speak(w, n, hit.e.text, hit.x.f ? "seen" : "heard")); w.remember(p, hit.e, false, n.id); }
    else if (own) { s.say("npc", "글쎄요. 저는 모르겠는데요."); if (n.traits.bravery < 0.55) s.say("sys", `${jo(n.name, "이/가")} 눈을 피한다.`); }
    else if (guest) s.say("npc", `수상한 건 아니고, 못 보던 사람이 왔던데요. ${w.towns[guest.town].name}에서 온 ${jo(guest.name, "이래요/래요")}.`);
    else s.say("npc", { warm: "아뇨, 요즘은 조용해요. 늘 고마워요.", bold: "없어. 있으면 내가 먼저 알려 주지.", greedy: "딱히요. 제 물건은 다 그대로예요.", proud: "제가 아는 한 없습니다.", shy: "어… 없었던 것 같아요.", plain: "아뇨, 별일 없었어요." }[tone(n)]);
    toMenu(w, s);
  }
  function praiseTalk(w, s) {
    const p = w.player, n = w.npcs[s.nid];
    tick5(s);
    s.say("me", pick(w, ["오늘따라 멋져 보이네요.", "당신은 정말 일을 잘하는 것 같아요.", "당신이랑 얘기하면 기분이 좋아져요.", `${JOBS[n.job].name}로서 정말 대단해요.`]));
    if (opinion(n, p.id) < -30) { adjust(n, p.id, -2); s.say("npc", "…비꼬는 거죠?"); }
    else { adjust(n, p.id, 2 + n.traits.kindness * 4 + (tone(n) === "proud" ? 3 : 0)); s.say("npc", { warm: "어머, 고마워요!", greedy: "칭찬은 공짜니까 많이 해 줘요.", bold: "하하, 당연하지!", proud: "후후, 역시 알아보는군요.", shy: "아, 아니에요… 헤헤.", plain: "그래요? 고마워요." }[tone(n)]); }
    toMenu(w, s);
  }
  function farewell(w, n) {
    const tr = tier(w, n);
    return tr === "hostile" ? pick(w, ["흥.", "다신 오지 마요.", "…"]) : tr === "spouse" || tr === "lover" ? pick(w, ["이따 봐!", "조심해서 다녀와.", "보고 싶을 거야."]) : pick(w, ["또 봐요!", "조심히 가요.", "다음에 또 얘기해요.", "좋은 하루 보내요."]);
  }
  const back = (w, s) => O("다른 얘기 해요", "", () => toMenu(w, s));
  function tick5(s) { s.mins += 5; }

  // ---- 도둑 찾기 (docs/HANDS_ON.md 2-4)
  /* 본 사람은 사건마다 정해져 있고 저마다 다른 것을 봤다. 말해 줄지는 그 사람과 도둑, 그 사람과 나의 사이에 달렸다 */
  const HAIR_SHAPE = { short: "짧은 머리", long: "긴 머리", pony: "뒤로 묶은 머리", bun: "올려 묶은 머리", spiky: "뻗친 머리", bob: "단발머리", braid: "땋은 머리", curly: "곱슬머리" };
  function hairWord(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
    if (hi < 70) return "검은 머리"; if (d / hi < 0.15) return "흰머리";
    const h = (60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360;
    return h < 16 || h > 340 ? "붉은 머리" : h < 33 ? "갈색 머리" : h < 70 ? "금발" : h < 170 ? "초록 머리" : h < 255 ? "푸른 머리" : "보라색 머리";
  }
  /** 그 사람의 눈에 띄는 점 [본 사람이 하는 말, 수첩에 적는 말] */
  function marksOf(w, x) {
    const R = A.RACES[x.race] || {}, rl = R.look || {}, lk = x.look || {}, old = A.age(x) > (R.lifespan ? R.lifespan[0] * 0.75 : 60), L = [];
    const hair = old ? "흰머리" : lk.hair && hairWord(lk.hair), shape = HAIR_SHAPE[lk.style];
    if (hair) L.push([jo(hair, "이었어요/였어요"), hair]);
    if (shape) L.push([`${jo(shape, "을/를")} 하고 있었어요`, shape]);
    L.push(rl.horns ? ["머리에 뿔이 있었어요", "머리의 뿔"] : rl.tail ? ["꼬리가 있었어요", "꼬리"] : rl.ears === "long" ? ["귀가 길었어요", "긴 귀"] : rl.short ? ["키가 작았어요", "작은 키"] : ["귀가 둥글었어요", "둥근 귀"]);
    if ((JOBS[x.job] || {}).name) L.push([`차림새가 ${JOBS[x.job].name} 같았어요`, `${JOBS[x.job].name} 차림`]);
    L.push(old ? ["나이가 지긋해 보였어요", "나이 든 사람"] : A.age(x) < (R.lifespan ? R.lifespan[0] * 0.4 : 30) ? ["젊어 보였어요", "젊은 사람"] : ["중년쯤으로 보였어요", "중년"]);
    const hb = G.houseOfNpc(x), bd = G.MAP.buildings.find((b) => b.kind === "house" && b.town === hb.town && b.hid === hb.hid), c = G.TOWN_POS[hb.town];
    if (bd && c) { const dx = bd.x + bd.w / 2 - c[0], dy = bd.y + bd.h / 2 - c[1]; if (Math.hypot(dx, dy) > 5) { const to = `마을 ${Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "동" : "서") : dy > 0 ? "남" : "북"}쪽`; L.push([`${to}으로 달아났어요`, `${to}으로 달아남`]); } }
    return L;
  }
  const thiefOf = (w, m) => w.npcs[(w.events[m.ev] || {}).secret] || null, stolen = (w, m) => +((((w.events[m.ev] || {}).text || "").match(/(\d+)닢/) || [])[1] || 0);
  const covers = (n, x, p) => n === x || (A.family(n).has(x.id) ? n.traits.kindness < 0.8 : opinion(n, x.id) - opinion(n, p.id) >= 60 && n.traits.kindness < 0.5);   /* 식구는 감싸고, 가까운 벗도 정이 앞서면 감싼다 */
  const probeFolk = (w, m) => w.residents(m.town, true).filter((n) => n.controller !== "player" && !n.at_war && A.age(n) >= 6);
  function probeStart(w, ev) {
    const p = w.player, x = w.npcs[ev.secret], key = (n) => A.lhash(ev.id, n.id, 61) + (covers(n, x, p) ? 0.5 : 0) - ((JOBS[n.job] || {}).guard ? 0.3 : 0), m = { type: "probe", ev: ev.id, town: ev.town, asked: [], clues: [], wrong: [] };
    const folk = probeFolk(w, m).filter((n) => n !== x).sort((a, b) => key(a) - key(b)); m.saw = folk.slice(0, clamp(Math.round(folk.length * 0.45), 3, 5)).map((n) => n.id);
    if (addMission(w, m)) guideTo(w, m); else return null;
    return m;
  }
  /** 다음에 물어볼 사람: 누가 짚어 준 사람, 아니면 경비와 가까운 사람부터. 단서가 셋이면 이제 스스로 찾는다 */
  function probeNext(w, m) {
    const p = w.player, left = probeFolk(w, m).filter((n) => !m.asked.includes(n.id) && !(n.jail > 0)); if (seenN(m) >= 3) return null;
    return left.find((n) => n.id === m.next) || maxBy(left.filter((n) => !A.asleep(w, n)), (n) => ((JOBS[n.job] || {}).guard ? 100 : 0) + opinion(n, p.id)) || null;
  }
  const suspects = (w, m) => probeFolk(w, m).filter((n) => !m.wrong.includes(n.id) && isAdult(n) && m.clues.filter((c) => c.t).every((c) => marksOf(w, n).some((f) => f[1] === c.t)));
  const clueLines = (w, m) => m.clues.map((c) => ({ who: w.npcs[c.by].name, t: c.t || `${jo(w.npcs[c.on].name, "이/가")} 수상하다고 한다` }));
  const seenN = (m) => m.clues.filter((c) => c.t).length;
  function probeAsk(w, s, n, m) {
    const p = w.player, x = thiefOf(w, m), h = A.lhash(m.ev, n.id, 62), i = m.saw.indexOf(n.id);
    tick5(s); m.asked.push(n.id); if (m.next === n.id) m.next = null;
    s.say("me", "제 돈을 훔친 사람, 혹시 봤어요?");
    if (n === x && n.traits.kindness > 0.65 && opinion(n, p.id) >= 20) { s.say("npc", "…미안해요. 제가 그랬어요."); probeFound(w, s, m); return; }
    if (tier(w, n) === "hostile") s.say("npc", "내가 왜 알려 줘야 하죠?");
    else if (covers(n, x, p) && !(i >= 0 && i < 2 && !A.family(n).has(x.id))) {   /* 온 마을이 감싸도 본 사람 둘은 입을 연다 (단서가 하나뿐이면 찾을 길이 없다). 식구는 빼고 */
      s.say("npc", h < 0.5 ? "글쎄요. 못 봤는데요." : "왜 저한테 그런 걸 물어요?"); if (n.traits.bravery < 0.55) s.say("sys", `${jo(n.name, "이/가")} 눈을 피한다.`); }
    else if (i >= 0) {
      const L = marksOf(w, x).map((f, k) => [A.lhash(m.ev, k, 63), f]).sort((a, b) => a[0] - b[0]), f = L[i % L.length][1];
      s.say("npc", `그날 급히 뛰어가는 사람을 봤어요. ${f[0]}.`); m.clues.push({ by: n.id, t: f[1] });
    } else {
      const left = m.saw.map((id) => w.npcs[id]).filter((q) => q.alive && q.town === m.town && !m.asked.includes(q.id)), foe = w.residents(m.town, true).filter((q) => q.controller !== "player" && isAdult(q) && opinion(n, q.id) <= -15).sort((a, b) => opinion(n, a.id) - opinion(n, b.id))[0];
      if (h < 0.55 && left.length) { const q = left[Math.floor((h / 0.55) * left.length)]; m.next = q.id; s.say("npc", `저는 못 봤어요. ${q.name}에게 물어보세요. 뭔가 본 눈치던데요.`); }
      else if (foe) { s.say("npc", `저는 못 봤어요. 그런데 ${jo(foe.name, "은/는")} 어때요? 저는 그 사람 못 믿겠어요.`); m.clues.push({ by: n.id, on: foe.id }); }
      else s.say("npc", "저는 못 봤어요. 꼭 찾길 바라요.");
    }
    if (Story.onMission) Story.onMission(m); toMenu(w, s);
  }
  function probeAccuse(w, s, n, m) {
    const p = w.player, tn = tone(n); tick5(s); s.say("me", "제 돈, 당신이 훔쳤죠?");
    if (n === thiefOf(w, m)) { s.say("npc", { warm: "…미안해요. 너무 급했어요.", shy: "…미, 미안해요. 돌려줄게요.", greedy: "…얼마면 모른 척해 줄래요?", bold: "그래, 내가 그랬다. 어쩔 건데?", proud: "그래서요? 그깟 돈 가지고." }[tn] || "…어떻게 알았어요?"); probeFound(w, s, m); return; }
    m.wrong.push(n.id); adjust(n, p.id, -8);
    w.record("insult", `${jo(p.name, "이/가")} 죄 없는 ${jo(n.name, "을/를")} 도둑으로 몰았다`, { actor: p.id, target: n.id, town: n.town, imp: 2, sent: -6, wr: 0.3 });
    s.say("npc", { warm: "제가요? 정말 너무하네요.", shy: "아, 아니에요! 저 아니에요…", greedy: "생사람 잡지 마요. 물어낼 거예요?", bold: "뭐? 다시 말해 봐!", proud: "감히 누굴 도둑으로 몰아요?" }[tn] || "사람 잘못 봤어요."); toMenu(w, s);
  }
  /** 도둑이 드러났다: 돌려받기 · 신고 · 결투 · 용서 */
  function probeFound(w, s, m) {
    const p = w.player, x = thiefOf(w, m), amt = stolen(w, m), tough = ["bold", "proud"].includes(tone(x));
    const ev = probeEnd(w, m), ep = { ev: ev.id, data: { amt } }, end = (c) => { s.say("sys", EP.robbed(w, p, x, ep, c)); if (x.jail > 0) s.over = true; else toMenu(w, s); };
    const rest = [O("경비대에 신고하겠어요", "감옥에 간다", () => end("report"), "quest"), tough && isAdult(x) ? O("한판 붙자", "정정당당한 결투 (범죄가 아니다)", () => duel(w, s), "harm") : null, O("이번만 용서할게요", "", () => { end("forgive"); s.say("npc", "고마워요… 정말로."); }), O("물러선다", "", () => toMenu(w, s))].filter(Boolean);
    s.options = [O("훔친 돈 돌려줘요", `금화 ${amt}닢`, () => {
      s.say("me", "훔친 돈 돌려줘요.");
      if (tough && x.traits.bravery > 0.5) { s.say("npc", "싫은데? 뺏어 보든가."); s.options = rest; return; }
      const g = Math.min(amt, Math.floor(x.gold)); x.gold -= g; p.gold += g; if (g) coins();
      s.say("npc", g >= amt ? "여기요. 다시는 안 그럴게요." : g ? `지금은 ${g}닢밖에 없어요…` : "다 쓰고 없어요…"); toMenu(w, s);
    }, "quest"), ...rest];
  }
  function probeEnd(w, m) {
    const p = w.player, x = thiefOf(w, m), ev = w.record("theft", `${jo(x.name, "이/가")} ${p.name}의 금화를 훔친 일이 드러났다`, { actor: x.id, target: p.id, town: m.town, imp: 4, sent: -8, cause: m.ev, wr: 0.2, data: { face: true } });
    m.done = true; EX(w).confronted[ev.id] = 1; guideBack(w, m); if (Story.onMission) Story.onMission(m); return ev;
  }
  /** 새벽: 도둑이 다른 일로 붙잡혔으면 그 일도 드러나고, 열이틀이 지나면 본 사람도 없다 */
  function probeDawn(w) {
    for (const m of EX(w).missions) {
      if (m.type !== "probe" || m.done) continue;
      const x = thiefOf(w, m);
      if (x && x.alive && x.jail > 0) { const g = Math.min(stolen(w, m), Math.floor(x.gold)); probeEnd(w, m); G.log(w, `감옥에 갇힌 ${jo(x.name, "이/가")} 내 돈을 훔친 일도 털어놓았다.`, "good"); x.gold -= g; handTo(w, g, { board: m.town, what: "도둑맞은 돈" }); }
      else if (!x || w.day - m.day >= 12) { m.done = m.gaveUp = true; guideBack(w, m); G.log(w, "도둑을 찾지 못한 채 목격담이 끊겼다.", "warn"); }
    }
  }

  // ---- 소매치기
  function pickpocket(w, s) {
    const p = w.player, n = w.npcs[s.nid];
    s.picked = true; s.mins += 2;
    const chance = 0.5 + (p.job === "merchant" ? 0.1 : 0) - (JOBS[n.job].guard ? 0.3 : 0) - n.traits.bravery * 0.15 + (G.isNight(w) ? 0.1 : 0);
    if (w.rng.next() < chance) {
      const amt = Math.max(0, Math.floor(Math.min(n.gold * 0.3, 25)));
      if (!amt) { s.say("sys", "슬쩍 손을 넣어 봤지만, 주머니가 텅 비어 있었다."); toMenu(w, s); return; }
      n.gold -= amt; p.gold += amt;
      w.record("theft_unknown", `누군가 ${n.name}의 주머니에서 금화 ${amt}닢을 훔쳤다`, { target: n.id, town: n.town, imp: 2, wr: 0.2, secret: p.id });
      s.say("sys", `아무도 모르게 금화 ${amt}닢을 빼냈다.`); toMenu(w, s); return;
    }
    adjust(n, p.id, -35); for (const a of w.appts || []) if (a.state === "planned" && [a.a, a.b].includes(p.id) && [a.a, a.b].includes(n.id)) { a.state = "broken"; const m = EX(w).missions.find((x) => !x.done && x.type === "appt" && x.appt === a.id); if (m) { m.done = m.gaveUp = true; guideBack(w, m); } }   /* 털려던 사람과 저녁을 먹지는 않는다 */
    G.crime(w, "pickpocket", n, 1, `${jo(p.name, "이/가")} ${n.name}의 주머니를 털려다 들켰다`);
    s.say("npc", pick(w, ["지금 뭐 하는 거야?! 도둑이야!", "손 치워! 경비병! 경비병!"])); s.over = true;
  }

  // ---- 초대받은 집 안
  /** 지금 이 사람의 집에 초대받아 들어와 있는가 */
  function visitCtx(w, n) {
    const bd = G.insideBuilding(w);
    if (!bd || bd.kind !== "house") return null;
    const inv = G.inviteAt(w, bd);
    if (!inv) return null;
    const hh = G.houseOfNpc(n);
    if (hh.town !== bd.town || hh.hid !== bd.hid) return null;
    return { bd, inv, host: w.npcs[inv.to], isHost: inv.to === n.id, pl: G.MAP.places.find((q) => q.b === bd.id) };
  }
  function visitMenu(w, s, vc) {
    const { inv, host, isHost, pl } = vc, n = w.npcs[s.nid], p = w.player, h = G.hour(w), deep = (inv.deep = inv.deep || {}), fam = (inv.fam = inv.fam || {});
    const act = (id, me, reply) => () => {
      s.say("me", me);
      const r = G.doBuilding(w, pl, id, s.live ? "stay" : undefined);
      if (r.stay) { if (reply) r.stay.after = (f) => { if (f >= 0.5) G.say(n.id, reply, 4); }; s.stay = r.stay; s.over = true; return; }
      if (r.slept) { s.slept = true; s.over = true; return; }
      if (r.text) s.say("sys", r.text);
      if (reply) s.say("npc", reply);
      visitMenu(w, s, vc);
    };
    const opts = [];
    if (isHost) {
      opts.push(O("차 한잔 해요", "1시간 · 더 가까워진다", act("visit:tea", "차 한잔 마셔도 돼요?", null), "heart"));
      if (h >= 17 && !inv.ate) opts.push(O("같이 저녁 먹어요", "1시간 · 배를 채운다", act("visit:meal", "배고프다… 같이 저녁 먹을래요?", pick(w, ["많이 먹어요. 또 해 줄게요.", "입에 맞아요? 다행이다."]))));
      if (!inv.looked) opts.push(O("집 구경시켜 줄래요?", "10분", act("visit:look", "집 구경 좀 해도 돼요?", null)));
    }
    if (!fam[n.id]) opts.push(O("가족 이야기 들려줄래요?", "이 집에 사는 사람들", () => familyTalk(w, s, vc)));
    if (isAdult(n) && !deep[n.id] && (opinion(n, p.id) >= 45 || p.spouse === n.id || p.lover === n.id)) opts.push(O("요즘 고민 있어요?", "속 깊은 이야기", () => deepTalk(w, s, vc), "heart"));
    if (isHost && h >= 20.5 && (host.lover === p.id || host.spouse === p.id || opinion(host, p.id) >= 70)) opts.push(O("오늘 여기서 자고 가도 될까요?", "하룻밤 묵는다", act("visit:stay", "오늘… 여기서 자고 가도 될까요?", null), "heart"));
    opts.push(O("다른 이야기도 해요", "", () => toMenu(w, s)));
    if (isHost) opts.push(O("이만 가 볼게요", "집을 나선다", () => leaveVisit(w, s, vc)));
    else opts.push(O("잘 있어요", "대화를 마친다", () => { s.say("me", "편히 쉬어요."); s.say("npc", farewell(w, n)); s.over = true; }));
    s.options = opts;
  }
  function familyTalk(w, s, vc) {
    const n = w.npcs[s.nid], fl = familyList(w, n).filter((f) => f.x.alive && !f.rel.startsWith("짝사랑"));
    vc.inv.fam[n.id] = true; tick5(s); adjust(n, w.player.id, 2);
    s.say("me", "가족 이야기 좀 들려줄래요?");
    const home = fl.filter((f) => !f.x.at_war && f.x.town === n.town), away = fl.filter((f) => !home.includes(f));
    if (!fl.length) s.say("npc", pick(w, ["혼자 살아요. 가끔은 적적하죠.", "식구는 없어요. 그래서 이렇게 손님이 오면 좋아요."]));
    else {
      if (home.length) s.say("npc", `${home.slice(0, 4).map((f) => jo(`${KIN[f.rel] || f.rel} ${f.x.name}`, "이랑/랑")).join(" ")} ${home.length > 4 ? "북적북적하게" : ["", "둘이", "셋이", "넷이", "다섯이"][home.length]} 살아요. ${pick(w, ["시끌벅적하죠?", "다들 착해요.", "가끔 싸우기도 해요, 하하."])}`);
      const war = away.find((f) => f.x.at_war);
      if (war) s.say("npc", `${f2(war)} 지금 전선에 나가 있어요. …무사히 돌아와야 할 텐데.`);
      else if (away.length) s.say("npc", `${f2(away[0])} ${w.towns[away[0].x.town] ? w.towns[away[0].x.town].name : "먼 곳"}에 살아요. 자주는 못 봐요.`);
      const kid = home.find((f) => !isAdult(f.x));
      if (kid) s.say("npc", `${jo(kid.x.name, "은/는")} 요즘 ${KID_LINE[(n.id + kid.x.id + (A.age(kid.x) < 6 ? 0 : 1)) % 2 + (A.age(kid.x) < 6 ? 0 : 2)]}`);
    }
    visitMenu(w, s, vc);
  }
  const KIN = { 부모: "부모님", 배우자: "제 짝", 자녀: "우리 애" }, KID_LINE = ["말이 부쩍 늘었어요. 귀엽죠.", "뭐든 입에 넣어서 눈을 못 떼요.", "뭘 해도 제멋대로예요. 그래도 귀엽죠.", "키가 쑥쑥 커서 옷이 금방 작아져요."];
  const f2 = (f) => `${KIN[f.rel] || f.rel} ${jo(f.x.name, "은/는")}`;
  /** 속 깊은 이야기: 이 사람이 마음에 품은 것 하나를 털어놓는다 */
  function deepTalk(w, s, vc) {
    const p = w.player, n = w.npcs[s.nid], fam = A.family(n);
    vc.inv.deep[n.id] = true; s.mins += 20; adjust(n, p.id, 4); adjust(p, n.id, 2);
    s.say("me", "요즘 고민 있어요? 들어 줄게요.");
    const ids = Object.keys(n.rel).map(Number).filter((id) => id !== p.id && w.npcs[id] && w.npcs[id].alive && !fam.has(id));
    const fav = maxBy(ids.filter((id) => isAdult(w.npcs[id]) && n.rel[id] >= 50), (id) => n.rel[id]);
    const foe = maxBy(ids.filter((id) => n.rel[id] <= -30), (id) => -n.rel[id]);
    const cand = [];
    if (p.spouse === n.id || p.lover === n.id) cand.push(() => pick(w, ["고민은… 당신이 요즘 너무 바쁜 거? 농담이에요. 이렇게 와 줘서 좋아요.", "가끔 무서워요. 이 행복이 깨질까 봐."]));
    const cr = crushOf(w, n);   // 028: 연인이 있어도 다른 사람을 좋아할 수 있다. 털어놓으면 '요즘 어때요'와 같은 세 갈래
    if (cr) cand.push(() => { s.crushZ = cr[0]; return `사실… ${jo(cr[0].name, "을/를")} 좋아해요. 아무한테도 말하면 안 돼요.`; });
    if (foe !== undefined && foe !== null) cand.push(() => `${w.npcs[foe].name}만 생각하면 아직도 속이 끓어요. ${pick(w, ["용서가 잘 안 돼요.", "언젠가 따져야 할까요?"])}`);
    if (n.gold < 10) cand.push(() => "요즘 살림이 빠듯해요. 이번 겨울을 어떻게 날지…");
    if (n.health < 6) cand.push(() => "몸이 예전 같지 않아요. 괜찮은 척하는 거예요.");
    if (n.dream) cand.push(() => { const e = EX(w); e.dreams = e.dreams || {}; e.dreams[n.id] = n.dream.id + "@" + n.dream.since; return `언젠가는 꼭 ‘${A.dreamName(n)}’. ${A.dreamProgress(n, w) > 0.5 ? "이제 거의 다 왔어요." : "아직 한참 멀었지만요."}`; });
    if (!cand.length) cand.push(() => pick(w, ["고민이요? 글쎄요… 이렇게 같이 있으니 딱히 없네요.", "별일 없이 사는 게 제일이죠."]));
    s.crushZ = null; s.say("npc", pick(w, cand)());
    s.say("sys", `${jo(n.name, "과/와")} 한층 가까워졌다.`);
    if (s.crushZ) { logTalk(w, n.id, "told", "crush"); s.options = crushOptions(w, s, n, s.crushZ, () => visitMenu(w, s, vc)); s.crushZ = null; return; }
    visitMenu(w, s, vc);
  }
  function leaveVisit(w, s, vc) {
    const n = w.npcs[s.nid];
    s.say("me", pick(w, ["오늘 정말 즐거웠어요. 이만 가 볼게요.", "초대해 줘서 고마워요. 이만 가 볼게요."]));
    s.say("npc", pick(w, ["와 줘서 고마워요. 또 놀러 와요!", "벌써 가요? 조심히 가요.", "다음엔 내가 놀러 갈게요."]));
    adjust(n, w.player.id, 2);
    vc.inv.done = true;
    w.ppos = { x: vc.bd.door[0] + 0.5, y: vc.bd.door[1] + 0.6 };
    s.over = true;
  }

  // ---- 초대
  /** 초대 미션을 만든다. from~until은 시(6~24) */
  function invite(w, n, from, until) {
    const e = EX(w);
    if (e.missions.some((m) => !m.done && m.type === "visit" && m.to === n.id)) return null;
    const hh = G.houseOfNpc(n);
    if (!hh.hid) return null;
    return addMission(w, { type: "visit", to: n.id, town: hh.town, hid: hh.hid, day: w.day, reward: 0, start: Math.max(from, Math.floor(G.hour(w) * 2) / 2), until });
  }
  function askVisit(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], op = opinion(n, p.id), h = G.hour(w);
    s.say("me", pick(w, ["다음에 집에 한번 놀러 가도 돼요?", "집 구경 시켜 줄래요?"]));
    if (op < 30) { s.say("npc", pick(w, ["음… 아직은 좀 그래요. 우리 사이가 그 정도는 아니잖아요.", "집은 좀… 다음에요."])); adjust(n, p.id, -1); toMenu(w, s); return; }
    if (n.at_war || n.jail > 0) { s.say("npc", "지금은 집에 갈 수가 없어요."); toMenu(w, s); return; }
    if (h >= 21) { s.say("npc", "오늘은 너무 늦었어요. 내일 다시 물어봐요."); toMenu(w, s); return; }
    const work = h >= 8 && h < 17 && op < 60;
    const from = work ? 18 : h, until = Math.min(22, (work ? 18 : h) + 3);
    if (!invite(w, n, from, until)) { s.say("npc", "이미 초대했잖아요!"); toMenu(w, s); return; }
    s.say("npc", work ? "좋아요! 지금은 일하는 중이라… 저녁 6시쯤 와요. 맛있는 거 해 놓을게요." : pick(w, ["좋아요, 지금 같이 가요! 좀 어질러져 있지만요.", "물론이죠. 우리 집은 저기예요, 따라와요."]));
    toMenu(w, s);
  }
  /** 주민이 먼저 초대한다 (말을 걸러 오거나, 아침에 초대장을 보낸다) */
  function inviteChoices(w, n, s) {
    return [O("좋아요, 갈게요!", "저녁 6시~10시", () => { invite(w, n, 18, 22); adjust(n, w.player.id, 3); s.say("npc", "와, 기다릴게요!"); toMenu(w, s); }, "heart"),
      O("오늘은 어려워요", "", () => { adjust(n, w.player.id, -2); s.say("npc", "…그래요. 다음에 꼭 와요."); toMenu(w, s); })];
  }

  // ---- 내가 목수일 때: 주민의 집 공사 받기
  function buildMission(w, n, job) {
    return addMission(w, { type: "build", from: n.id, town: job.town, hid: job.hid, kind: job.kind, style: job.style, mod: job.mod, desc: job.desc, fee: job.fee, reward: job.fee, needs: job.needs, work: job.work, got: 0 });
  }
  function askBuild(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", "목수 일을 하고 있어요. 혹시 집에 고칠 데 없어요?");
    if (opinion(n, p.id) < -10) { s.say("npc", "당신한테 우리 집을 맡길 순 없어요."); toMenu(w, s); return; }
    if (n.gold < 40) { s.say("npc", "고치고 싶은 데야 많지만… 지금은 돈이 없어요."); toMenu(w, s); return; }
    const job = A.buildJob(w, n);
    if (!job || n.gold < job.fee * 0.6) { s.say("npc", "지금은 괜찮아요. 나중에 부탁할게요."); toMenu(w, s); return; }
    s.say("npc", `마침 잘 왔어요! ${job.desc}… 해 줄 수 있어요? 금화 ${job.fee}닢 드릴게요. 재료는 ${Object.entries(job.needs).map(([id, k]) => `${G.ITEMS[id].name} ${k}개`).join(", ")}쯤 필요할 거예요.`);
    s.options = [O("맡겨 주세요", `${job.work}시간 일해야 한다 · 집 앞에서 E`, () => { buildMission(w, n, job); s.say("npc", "좋아요, 기대할게요!"); toMenu(w, s); }, "quest"), O("다음에 할게요", "", () => toMenu(w, s))];
  }
  /** 주민이 먼저 목수인 나를 찾아와 공사를 부탁한다 */
  function offerBuild(w, n, job) {
    if (EX(w).missions.some((m) => !m.done && m.type === "build" && m.from === n.id)) return;
    addEp(w, { kind: "build_offer", who: n.id, data: { job }, title: "공사 의뢰가 들어왔다", text: `${jo(n.name, "이/가")} 목수인 나를 찾아왔다. "${job.desc}… 금화 ${job.fee}닢 드릴게요."`, def: "no",
      choices: [C("yes", "맡겠다", `재료 ${Object.entries(job.needs).map(([id, k]) => `${G.ITEMS[id].name} ${k}`).join(", ")} · ${job.work}시간`), C("no", "이번엔 사양한다", "")] });
  }

  // ---- 집 공사
  function renoMenu(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], e = EX(w);
    s.say("me", "제 집을 좀 고치고 싶은데요.");
    if (e.reno) { s.say("npc", e.reno.builder === n.id ? `지금 하고 있잖아요! ${Math.max(0, e.reno.until - w.day)}일만 기다려요.` : "다른 목수한테 맡긴 공사가 있잖아요. 그게 끝나면 와요."); toMenu(w, s); return; }
    if (opinion(n, p.id) < -20) { s.say("npc", "당신 일은 안 받아요."); toMenu(w, s); return; }
    if (n.town !== p.home) s.say("npc", `${w.towns[p.home].name}까지 가야 하는군요. 그래도 해 드리죠.`);
    s.say("npc", pick(w, ["어떻게 고쳐 드릴까요? 재료가 모자라면 제가 구해 오는 대신 돈을 더 받아요.", "뭐든 말만 해요. 나무랑 돌을 가져오면 싸게 해 드리죠."]));
    const list = G.renoOptions(w);
    s.options = [...list.slice(0, 12).map((o) => O(`${o.name} — 금화 ${o.cost}`, `${o.r.days}일${Object.keys(o.r.needs || {}).length ? ` · 재료 ${Object.entries(o.r.needs).map(([id, k]) => `${G.ITEMS[id].name} ${k}`).join(", ")}` : ""}${o.extra ? ` (부족한 재료비 ${o.extra} 포함)` : " (보유한 재료 사용)"}`, () => {
      const r = G.orderReno(w, n, o.r.id, o.r.mod); s.say("me", "이걸로 부탁해요.");
      if (e.reno && e.reno.builder === n.id) { s.say("npc", `좋아요, 내일 아침부터 시작할게요. ${o.r.days}일이면 끝나요.`); s.say("sys", `금화 ${o.cost}닢을 냈다.`); }
      else s.say("npc", r.includes("부족") ? "돈이 모자라잖아요. 더 모아서 와요." : r);
      toMenu(w, s);
    }, o.r.kind === "expand" ? "quest" : null)), back(w, s)];
    if (!list.length) { s.say("npc", "더 고칠 데가 없을 만큼 좋은 집이네요!"); toMenu(w, s); }
  }

  // ---- 지식 주고받기
  const knowList = (n) => A.knownSkills(n);
  // ---- 대화 끝에 함께 보내는 시간 (규칙은 game.js stayFor, 화면은 play.js stay)
  /** 화면에서는 대화를 마치고 그 자리에서 마주 서서 보내고, 시험 · 자동 진행은 한 번에 지난다. T = { mins, act, mateAct, on(a, b), end(f), after(f) } */
  function together(w, s, T) {
    const n = s.nid, S = { e: Math.round(T.mins / 15), f: 0, ...T, ...(s.live ? G.faceSpot(w, n, (T.act || {}).task ? 1.5 : 1.1) : {}), mate: n, on(a, b) { if (opinion(w.player, n) > -20) A.lift(w.player, 0.1 * T.mins / 60 * (b - a)); if (T.on) T.on(a, b); } };
    if (w.ppos && G.MAP.getT(Math.floor(w.ppos.x), Math.floor(w.ppos.y)) === G.T.PAVE) for (const q of ["act", "mateAct"]) if (S[q] && S[q].task && S[q].task[0] === "till") S[q] = "talk";   /* 돌바닥에서 괭이질하지 않는다 */
    if (s.live) { s.stay = S; s.over = true; return; }
    if (T.pay) T.pay(); if (T.on) T.on(0, 1); s.mins += T.mins; const t = T.end && T.end(1); if (t) s.say("sys", t); if (T.after) T.after(1); toMenu(w, s);
  }
  /** 함께 있는 동안 상대가 하는 말: 화면에서는 머리 위, 대화 중이면 대화 줄에 */
  const chat = (s, text) => { if (s.live) G.say(s.nid, text, 4); else s.say("npc", text); };
  /** 기술마다 손에 드는 것과 몸짓 */
  const SKILL_ACT = { nature: ["till", "hoe"], craft: ["ham", "hammer"], heat: ["stir", "ladle"], knowledge: ["read", "book"], language: ["read", "book"] };
  const skillAct = (k) => { if (k === "baking" || k === "cooking") return { task: SKILL_ACT.heat };   /* 반죽과 냄비지 망치가 아니다 */ const m = (A.KNOW(k).domain || []).map((d) => SKILL_ACT[d]).find(Boolean); return m ? { task: m } : "talk"; };
  /** 배우다 만 몫(0~1): 다음에 이어서 배운다 */
  const studied = (w) => { const e = EX(w); return (e.study = e.study || {}); };
  function learnMenu(w, s, list) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], op = opinion(n, p.id);
    s.say("me", "혹시 저한테 가르쳐 줄 수 있는 게 있어요?");
    if (op < 5) { s.say("npc", pick(w, ["내가 왜 당신한테 그걸 가르쳐 줘야 하죠?", "아직 그럴 사이는 아닌 것 같네요."])); toMenu(w, s); return; }
    const fee = op >= 40 ? 0 : 8;
    s.say("npc", fee ? `음… 금화 ${fee}닢이면 가르쳐 줄게요.` : "당신이라면 공짜로 알려 줄게요. 잘 봐요.");
    const st = studied(w), left = (k) => 1 - (st[k] || 0), cost = (k) => Math.ceil(fee * left(k)), long = (k) => (left(k) > 0.76 ? "2시간" : left(k) > 0.51 ? "1시간 반" : left(k) > 0.26 ? "1시간" : "30분");
    s.options = [...list.map((k) => O(`‘${A.KNOW(k).name}’ 배우기`, `${A.KNOW(k).desc || ""} · ${long(k)}${fee ? ` · 금화 ${cost(k)}` : ""}`, () => {
      if (p.gold < cost(k)) { s.say("npc", "돈이 모자라잖아요."); toMenu(w, s); return; }
      const d0 = st[k] || 0, v = cost(k), nm = `‘${A.KNOW(k).name}’${jo(A.KNOW(k).name, "을/를").slice(A.KNOW(k).name.length)}`;
      together(w, s, { mins: 120 * (1 - d0), act: skillAct(k), mateAct: skillAct(k), pay() { p.gold -= v; n.gold += v; },
        on(a, b) { st[k] = d0 + (1 - d0) * b; adjust(n, p.id, 4 * (1 - d0) * (b - a)); },
        end(f) {
          if (f < 1) return `${nm} 배우다 말았다. 다음에 이어서 배울 수 있다.`; delete st[k]; A.learn(p, k);
          w.record("learn", `${jo(p.name, "이/가")} ${n.name}에게 ${nm} 배웠다`, { actor: n.id, target: p.id, town: n.town, imp: 2, sent: 3, wr: 0.2, data: { skill: k } });
          return `${nm} 익혔다.${A.CONTENT.recipes.some((r) => r.know === k) ? " 만들 수 있는 것이 늘었다." : ""}`;
        } });
    }, "quest")), back(w, s)];
  }
  function teachMenu(w, s, list) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", "제가 아는 걸 하나 알려 줄게요.");
    if (opinion(n, p.id) < -10) { s.say("npc", "당신한테 배울 건 없어요."); toMenu(w, s); return; }
    s.options = [...list.map((k) => O(`‘${A.KNOW(k).name}’ 가르치기`, A.KNOW(k).lost ? "잊힌 비술이다. 세상에 퍼지면 무슨 일이 생길지 모른다" : "1시간", () => {
      const lost = !!A.KNOW(k).lost, nm = `‘${A.KNOW(k).name}’${jo(A.KNOW(k).name, "을/를").slice(A.KNOW(k).name.length)}`;
      together(w, s, { mins: 60, act: skillAct(k), mateAct: skillAct(k), on: (a, b) => adjust(n, p.id, (lost ? 16 : 8) * (b - a)),
        end(f) {
          if (f < 1) return `${nm} 가르치다 말았다.`; A.learn(n, k); const e = EX(w); e.tally = e.tally || {}; e.tally.taught = (e.tally.taught || 0) + 1; p.fame += lost ? 2 : 0;
          w.record("learn", `${jo(p.name, "이/가")} ${n.name}에게 ${nm} 가르쳐 주었다`, { actor: p.id, target: n.id, town: n.town, imp: lost ? 6 : 2, sent: 4, wr: 0.3, data: { skill: k } });
          chat(s, lost ? pick(w, ["이, 이런 게 세상에 있었다니…!", "평생 잊지 않을게요. 이건 정말 대단한 거예요."]) : pick(w, ["오, 그렇게 하는 거군요!", "고마워요. 써먹을게요."])); return "";
        } });
    })), back(w, s)];
  }

  // ---- 왕 앞에서 두 나라 사이를 중재하기 (영향력)
  /** 이 사람이 왕이면, 그 나라와 가장 사이가 나쁜(또는 싸우는) 나라. 플레이어가 그 나라에서 영향력 20 이상이어야 말을 꺼낼 수 있다 */
  function mediateTarget(w, n) {
    const p = w.player, my = realmRuledBy(w, p), nid = Object.keys(w.nations || {}).find((id) => w.nations[id].ruler === n.id && (w.nations[id].ended === undefined || w.nations[id].ended === null));
    if (!nid || (!my && A.nationInfluence(p, nid) < 20)) return null;
    const NW = w.natWar, others = my ? [my.id] : A.liveNations(w).filter((x) => x !== nid);   /* 왕끼리는 제 나라와의 사이를 마주 앉아 푼다 */
    if (NW && [NW.a, NW.b].includes(nid) && (!my || [NW.a, NW.b].includes(my.id))) return { nid, other: NW.a === nid ? NW.b : NW.a, war: true, v: A.tieOf(w, NW.a, NW.b) };
    const worst = others.map((o) => ({ o, v: A.tieOf(w, nid, o) })).sort((a, b) => a.v - b.v)[0];
    return worst && worst.v < 5 ? { nid, other: worst.o, war: false, v: worst.v } : null;
  }
  function mediate(w, s, med) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], e = EX(w), nA = A.nationName(w, med.nid), nB = A.nationName(w, med.other), my = realmRuledBy(w, p);
    s.say("me", my ? (med.war ? "이 싸움, 여기서 끝냅시다." : "우리 두 나라, 이제 잘 지내 봅시다.") : med.war ? `${jo(nB, "과/와")}의 싸움을 멈춰 주십시오. 국경 마을 사람들이 죽어 가고 있습니다.` : `${jo(nB, "과/와")} 이대로 등을 돌리면 언젠가 피를 보게 됩니다. 사절을 보내 주십시오.`);
    if (e.mediated && w.day - e.mediated < 14) { s.say("npc", "그 얘기는 얼마 전에도 들었소. 조금 더 지켜봅시다."); toMenu(w, s); return; }
    e.mediated = w.day;
    const iA = A.nationInfluence(p, med.nid), iB = A.nationInfluence(p, med.other), dip = (A.JOBS[p.job] || {}).needKnow === "statecraft";
    const chance = Math.min(0.9, (iA + iB) / 160 + (dip ? 0.2 : 0) + (n.traits.kindness - 0.5) * 0.3 - (med.war ? 0.15 : 0));
    together(w, s, { mins: 120, act: "talk", mateAct: "stand", end(f) {
      if (f < 1) return "이야기를 끝맺지 못했다.";
      if (w.rng.next() < chance) {
        if (med.war) { A.natEnd(w, `${my ? `${p.name}의 담판으로` : `${p.name}의 중재로`} ${nA}${jo(nA, "과/와").slice(nA.length)} ${jo(nB, "이/가")} 전쟁을 끝내고 강화를 맺었다`); chat(s, "…알겠소. 당신 말이라면 믿어 보겠소. 사신을 보내 강화를 청하리다."); }
        else { A.adjustTie(w, med.nid, med.other, 15 + Math.round(iB / 10)); chat(s, `당신이 그렇게까지 말하니… 좋소. ${nB}에 사절을 보내겠소.`); }
        p.fame += 2; adjust(n, p.id, 5);
        w.record("mediate", `${jo(p.name, "이/가")} ${n.title || n.name} 앞에서 ${nA}${jo(nA, "과/와").slice(nA.length)} ${nB}의 관계를 ${my ? "회복했다" : "중재했다"}`, { actor: p.id, target: n.id, town: n.town, imp: med.war ? 8 : 6, wr: 0.8, sent: 3 });
        return (med.war ? "전쟁이 끝났다. 명성 +2" : `두 나라의 관계가 좋아졌다. 명성 +2`);
      } else {
        adjust(n, p.id, -4);
        chat(s, iB < 15 ? `${nB} 사람들은 당신을 모르오. 누가 당신 말을 듣겠소?` : "아직은 때가 아니오. 저쪽이 먼저 고개를 숙여야지.");
        return (`중재가 받아들여지지 않았다. (${nA}에서 영향력 ${Math.round(iA)}, ${nB}에서 ${Math.round(iB)})`);
      }
    } });
  }

  // ---- 내 꿈 고르기
  function dreamMenu(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", p.dream ? "요즘 다른 길을 생각하고 있어요." : "앞으로 어떻게 살아야 할지 생각해 봤어요.");
    s.say("npc", p.dream ? "그래? 무슨 길인데?" : "오, 그래? 듣고 싶어. 어떻게 살고 싶은데?");
    const fresh = (j) => j.emerge && j.emerge.demand && !w.jobOpen(j.id);   /* 아직 아무도 하지 않는 일 */
    const jobsFor = () => A.CONTENT.jobs.filter((j) => j.id !== p.job && j.id !== "hand" && !j.hidden && !j.tower && !j.spec && (w.jobOpen(j.id) || fresh(j)) && G.jobReady(j)).sort((a, b) => A._.leanTo(p, b) - A._.leanTo(p, a));   /* 내게 어울리는 일부터 */
    const pickIt = (id, arg) => {
      const job = id === "shop" ? arg : null; chooseDream(w, id, arg);
      s.say("me", `‘${A.dreamName(p)}’… 그게 제 꿈이에요.`);
      s.say("npc", { wealth: "좋지. 돈은 거짓말을 안 해. 꾸준히 모아.", shop: `${A.JOBS[job] ? A.JOBS[job].name : "그 일"}이라… 어울리겠다. 하나씩 해 봐.`, family: "따뜻한 꿈이다. 사람은 결국 사람 곁에서 살지.", fame: "꿈이 크네! 해낸 일만큼 이름도 알려질 거야.", wander: "발이 근질근질했구나. 돌아올 곳은 여기라는 것만 잊지 마.", kindness: "그런 사람이 마을에 하나 있으면 다들 든든해.",
        master: "한 가지를 오래 붙잡는 사람이 결국 이기더라.", own_place: "자기 가게나 밭이 있으면 마음가짐부터 달라져.", take_hand: "혼자 다 하려니 힘들었지? 사람을 두면 훨씬 나아.", pupil: "네 기술을 물려받을 사람이라니, 부럽다.", mend: "쉽지 않은 일인데. 잘 생각했어.", nation: "나라를…? 너라면 정말 할 것 같아서 무섭다.", quiet: "그것도 좋은 꿈이야. 의외로 어렵거든." }[id]);
      s.say("sys", "꿈이 미션 목록에 추가됐다. 단계마다 길 안내가 표시된다.");
      adjust(n, p.id, 4); toMenu(w, s);
    };
    const open = (id) => { const P = DREAM_PATHS[id]; return (!p.dream || p.dream.id !== id || P.pickJob || P.pickWho) && (!P.fit || P.fit(w, p)); };
    const dreamO = (id) => O({ shop: "다른 일을 해 보고 싶어요", mend: "사이가 틀어진 사람과 화해하고 싶어요", master: "지금 하는 일을 제대로 익힐래요" }[id] || A.DREAMS[id].name, DREAM_PATHS[id].hint, () => {
      if (id === "mend") { s.say("npc", "누구랑?"); s.options = [...foes(w).slice(0, 5).map((x) => O(x.name, `${(w.towns[x.town] || {}).name} · ${(JOBS[x.job] || {}).name}`, () => pickIt(id, x.id))), back(w, s)]; return; }
      if (id !== "shop") { pickIt(id); return; }
      const js = jobsFor(); if (!js.length) { s.say("npc", "지금은 새로 배울 만한 일이 마땅치 않네."); toMenu(w, s); return; }
      s.say("npc", "어떤 일을 하고 싶은데?");
      turnPages(w, s, js.map((j) => O(j.name, fresh(j) ? "아직 아무도 하지 않는 일" : j.needKnow && !A.knows(p, j.needKnow) ? `‘${A.KNOW(j.needKnow).name}’${jo(A.KNOW(j.needKnow).name, "을/를").slice(A.KNOW(j.needKnow).name.length)} 배워야 한다` : j.entry_cost ? `밑천 금화 ${j.entry_cost}` : "밑천이 들지 않는다", () => pickIt("shop", j.id))), "다른 일은요?");
    });
    s.options = [...DREAM_GROUPS.map(([say, ask, ids]) => [say, ask, ids.filter(open)]).filter(([, , ids]) => ids.length).map(([say, ask, ids]) => O(say, "", () => { s.say("me", `${say}.`); s.say("npc", ask); s.options = [...ids.map(dreamO), back(w, s)]; })), back(w, s)];
  }
  const DREAM_GROUPS = [["제 일을 제대로 해 보고 싶어요", "일이라. 어떤 식으로?", ["shop", "master", "own_place", "take_hand", "pupil"]], ["사람들 곁에 있고 싶어요", "누구 곁에?", ["family", "kindness", "mend"]], ["크게 성공하고 싶어요", "크게? 어떻게?", ["wealth", "fame", "nation"]], ["마음 편히 살고 싶어요", "편하게 산다는 게 사람마다 다르지.", ["wander", "quiet"]]];
  /** 고를 것이 많으면 넷씩 나눠 보인다 (전화 화면에 여섯 칸) */
  function turnPages(w, s, L, more, at = 0) {
    const rest = L.length > 5;
    s.options = [...(rest ? L.slice(at, at + 4) : L), ...(rest ? [O(more, "", () => turnPages(w, s, L, more, at + 4 >= L.length ? 0 : at + 4))] : []), back(w, s)];
  }

  // ---- 꿈을 이루는 말: 제자 들이기 · 가르치기 · 새 나라
  function pupilAsk(w, s) {
    tick5(s); const p = w.player, n = w.npcs[s.nid], J = JOBS[p.job]; logTalk(w, n.id, "pupil");
    s.say("me", `제 밑에서 ${J.name} 일을 배워 볼래요?`);
    const ok = A.pupilsFor(w, p).includes(n) && w.rng.next() < 0.35 + opinion(n, p.id) / 100 + Math.min(0.3, p.fame / 200);
    if (ok) { A.takePupil(w, p, n); s.say("npc", pick(w, ["정말요? 열심히 배울게요!", "저 같은 사람도 괜찮아요? 잘 부탁드려요."])); } else s.say("npc", opinion(n, p.id) < 10 ? "아직 잘 모르는 사이잖아요." : "생각해 볼게요. 지금은 좀 그래요.");
    toMenu(w, s);
  }
  function lesson(w, s) {
    const p = w.player, n = w.npcs[s.nid], k = mainSkill(p); logTalk(w, n.id, "lesson");
    s.say("me", "오늘은 이걸 해 봐요. 제가 옆에서 볼게요.");
    together(w, s, { mins: 60, act: "talk", mateAct: skillAct(k), on(a, b) {
      A.addXp(n, k, 6 * A.knack(n, k) * (b - a)); if (n.apprentice) n.apprentice.until -= 3 * (b - a); adjust(n, p.id, 3 * (b - a)); adjust(p, n.id, 2 * (b - a)); if (a >= 0.5 || b < 0.5) return;
      p.stat.lessons = (p.stat.lessons || 0) + 1; chat(s, A.knack(n, k) > 1.2 ? pick(w, ["아, 이렇게 하는 거군요!", "해 보니까 되네요!"]) : pick(w, ["어렵네요… 한 번만 더 보여 줘요.", "손이 말을 안 들어요. 그래도 해 볼게요."]));
    } });
  }
  /** 새 나라에 함께하자고 한다. 주민이 뜻을 품었을 때와 같은 잣대: 정, 야심과 용기, 지금 왕을 어떻게 여기나 */
  function nationAsk(w, s) {
    tick5(s); const p = w.player, n = w.npcs[s.nid], op = opinion(n, p.id), k = A.mindOf(n, A.crownKey(w, n)), e = EX(w); (e.asked = e.asked || {})[n.id] = w.day;
    s.say("me", "저랑 새 나라를 세워요.");
    if (op < 10) s.say("npc", "…우리가 그런 얘기를 할 사이는 아니잖아요.");
    else if (w.rng.next() < clamp(0.05 + op / 110 + (n.traits.ambition + n.traits.bravery - 0.95) * 0.5 - k / 150 + Math.min(0.2, p.fame / 200) + (n.id === p.spouse ? 0.4 : 0), 0.02, 0.95)) {
      n.follows = p.id; adjust(n, p.id, 10); w.record("follow_founder", `${jo(n.name, "이/가")} 새 나라를 세우겠다는 ${p.name}의 뜻에 함께하기로 했다`, { actor: n.id, target: p.id, town: n.town, imp: 4, sent: 2, wr: 0.5 });
      s.say("npc", k < 0 ? "이 나라엔 정이 떨어진 지 오래예요. 같이 가요." : n.traits.ambition > 0.6 ? "그 말, 기다렸어요. 저도 갈래요." : "…당신이 가는 데라면 갈게요.");
    } else s.say("npc", k > 20 ? "저는 이 나라가 좋아요. 왕도 믿을 만하고요." : n.traits.bravery < 0.45 ? "무서워요. 그냥 여기서 살면 안 돼요?" : "마음은 알겠는데, 저는 여기 남을래요.");
    toMenu(w, s);
  }
  function foundMenu(w, s) {
    tick5(s); const p = w.player, n = w.npcs[s.nid], H = w.towns[p.home], K = Object.values(w.nations).find((N) => N.id === H.nation), king = K && K.ruler !== null && K.ruler !== undefined ? w.npcs[K.ruler] : null, k = A.pleaMates(w, p).length, NN = A.CONTENT.nationNames;
    const name = (o) => {
      s.say("npc", "어떤 나라면 좋겠어요?");
      s.options = [["proud", "아무도 얕보지 못할 나라요"], ["kind", "서로 돌보는 나라요"], ["plain", "아무에게도 매이지 않는 나라요"]].map(([style, l]) => O(l, "", () => {
        const used = new Set(Object.values(w.nations).map((x) => x.name)), names = []; for (let i = 0; i < 40 && names.length < 4; i++) { const x = `${pick(w, NN.pre)} ${pick(w, NN.kind[style])}`; if (!used.has(x) && !names.includes(x)) names.push(x); }
        s.say("me", `${l}.`); s.say("npc", "이름은요?"); s.options = names.map((x) => O(x, "", () => { s.say("me", `‘${x}’${jo(x, "이요/요").slice(x.length)}.`); found(w, s, { ...o, style, name: x }); }));
      })).concat(back(w, s));
    };
    s.say("me", "이제 나라를 세워요."); s.say("npc", "드디어요! 어디에 세울까요?");
    s.options = [O("빈 땅으로 떠나요", `${k}명과 함께 길을 나선다`, () => { s.say("me", "빈 땅으로 떠나요."); name({ land: true }); }, "quest"),
      ...(H.border ? [] : [O(`${jo(H.name, "을/를")} 우리 나라로 만들어요`, king ? `${king.title || king.name}에게 독립을 요청한다` : "", () => { s.say("me", `${jo(H.name, "을/를")} 우리 나라로 만들어요.`); name({ stay: true }); })]), back(w, s)];
  }
  function found(w, s, o) {
    const p = w.player; dreamTick(w);   /* 사람과 돈을 모은 걸음부터 적는다 (같은 대화에서 곧바로 세울 때) */
    if (o.land) { s.say("npc", "짐 챙겨서 바로 모일게요!"); s.options = []; s.over = true; s.mins += 360;   /* 말을 마치면 길을 떠난다 */
      s.pend = () => { const ev = A.foundNation(p, w, o); if (ev && ev.kind === "nation_founded") { G.placeIn(w, p.town, "square"); G.log(w, `한나절을 꼬박 걸어 빈 땅에 도착했다. ‘${o.name}’의 첫 마을은 ${w.towns[p.town].name}이다.`, "good", "life"); } else if (p.plea) G.log(w, "근처에 빈 땅이 없었다. 대신 왕에게 독립을 요청했다.", "quiet"); }; return; }
    A.foundNation(p, w, o);
    if (p.plea) { s.say("npc", "왕에게 사람을 보낼게요. 내일이면 대답이 올 거예요."); s.say("sys", "왕의 대답을 기다린다."); } else s.say("sys", `${w.towns[p.home].name}에 ‘${o.name}’${jo(o.name, "이/가").slice(o.name.length)} 세워졌다.`);
    toMenu(w, s);
  }

  // ---- 꿈
  /** 내가 이 사람의 지금 꿈을 아는가 (꿈이 바뀌면 다시 물어야 안다) */
  function knowsDream(w, n) { const k = (EX(w).dreams || {})[n.id]; return !!(n.dream && k && k === n.dream.id + "@" + n.dream.since); }
  function askDream(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], e = EX(w);
    s.say("me", pick(w, ["당신은 꿈이 뭐예요?", "앞으로 어떻게 살고 싶어요?", "이루고 싶은 게 있어요?"]));
    if (opinion(n, p.id) < -10) { s.say("npc", pick(w, ["그걸 왜 당신한테 말해요?", "…별로 말하고 싶지 않네요."])); toMenu(w, s); return; }
    if (!n.dream) { s.say("npc", pick(w, ["글쎄요… 요즘은 뭘 바라야 할지 모르겠어요.", "꿈이요? 그런 걸 생각해 본 지 오래됐네요.", "아직은 그냥 하루하루 사는 거죠."])); toMenu(w, s); return; }
    const d = A.DREAMS[n.dream.id], pr = A.dreamProgress(n, w), known = knowsDream(w, n);
    const line = { wealth: "언젠가 큰돈을 모아서 아무 걱정 없이 살고 싶어요.", shop: n.dream.job && A.JOBS[n.dream.job] ? `사실… ${jo(A.JOBS[n.dream.job].name, "이/가")} 되는 게 꿈이에요. 그래서 돈을 모으고 있어요.` : null, family: "사랑하는 사람이랑 작은 집에서 아이 키우며 사는 거요.",
      fame: "모두가 내 이름을 아는 날이 올 거예요. 두고 봐요.", nation: "이 땅은 너무 좁아요. 아무도 살지 않는 땅에 누구도 굶지 않는 나라를 세울 거예요. 함께할 사람을 찾고 있어요.", wander: "이 마을 밖 세상이 궁금해요. 여기저기 떠돌며 살아 보고 싶어요.", kindness: "누군가 힘들 때 제일 먼저 떠오르는 사람이 되고 싶어요.", quiet: "큰 거 안 바라요. 오늘 같은 날이 계속되면 좋겠어요.",
      own_place: "제 가게나 밭을 갖고 싶어요. 작아도 괜찮아요.", take_hand: "일이 늘어서요. 같이 일할 사람을 두는 게 꿈이에요.", master: n.dream.k ? `${A.KNOW(n.dream.k).name}만큼은 누구한테도 안 지고 싶어요.` : null, pupil: "제가 익힌 걸 물려줄 사람이 있으면 좋겠어요.",
      mend: n.dream.who === p.id ? "사실… 당신이랑 다시 잘 지내고 싶어요." : `${jo(n.dream.name, "이랑/랑")} 말을 안 한 지 오래됐어요. 다시 잘 지내고 싶은데, 먼저 말을 못 꺼내겠어요.`, home: w.towns[n.dream.to] ? (w.towns[n.dream.to].fallen ? `고향이 ${w.towns[n.dream.to].name}인데, 아직 마왕군이 있잖아요. 돌아갈 날만 기다려요.` : `${jo(w.towns[n.dream.to].name, "이/가")} 고향이에요. 언젠가 돌아가서 살고 싶어요.`) : null }[n.dream.id]
      || `‘${A.dreamName(n)}’… 그게 제 꿈이에요.`;
    s.say("npc", known ? pick(w, [`아직 그 꿈 그대로예요. ${pr >= 0.6 ? "이제 거의 다 왔어요!" : pr >= 0.3 ? "조금씩 가까워지고 있어요." : "갈 길이 멀지만요."}`, `${pr >= 0.6 ? "곧 이룰 수 있을 것 같아요!" : "여전히 노력 중이에요."}`]) : line);
    e.dreams = e.dreams || {}; e.dreams[n.id] = n.dream.id + "@" + n.dream.since;
    if (!known) adjust(n, p.id, 3);
    s.options = [
      O("응원할게요", "", () => { s.say("me", "꼭 이룰 거예요. 응원할게요."); adjust(n, p.id, 4 + n.traits.kindness * 3); s.say("npc", pick(w, ["고마워요. 힘이 나네요.", "헤헤, 누가 응원해 주니까 좋다."])); toMenu(w, s); }),
      ...(n.dream.id === "nation" && p.follows !== n.id ? [O("나도 그 나라에 함께할게요", "나라가 세워지면 이주할 수 있다", () => { p.follows = n.id; adjust(n, p.id, 15); w.record("follow_founder", `${jo(p.name, "이/가")} 새 나라를 세우겠다는 ${n.name}의 뜻에 함께하기로 했다`, { actor: p.id, target: n.id, town: n.town, imp: 4, sent: 2, wr: 0.5 }); s.say("npc", "정말이야?! 좋아, 우리 함께 새 세상을 만들자."); toMenu(w, s); }, "quest")] : []),
      ...(n.dream.id === "nation" && p.gold >= 20 ? [O("나라 세우는 데 금화 20닢을 보탠다", "개척 자금", () => { p.gold -= 20; n.gold += 20; adjust(n, p.id, 10); s.say("npc", "이 돈은 새 나라의 첫 벽돌이 될 거야. 잊지 않을게."); toMenu(w, s); })] : []),
      ...(n.dream.id === "shop" && p.gold >= 20 && n.job !== n.dream.job ? [O("금화 20닢을 보탠다", "꿈에 한 걸음 다가간다", () => { p.gold -= 20; n.gold += 20; adjust(n, p.id, 15); w.record("help", `${jo(p.name, "이/가")} ${A.JOBS[n.dream.job].name}의 꿈을 꾸는 ${n.name}에게 금화 20닢을 보탰다`, { actor: p.id, target: n.id, town: n.town, imp: 3, sent: 6, wr: 0.3 }); s.say("npc", "이, 이걸요…? 꼭 갚을게요. 정말 고마워요!"); toMenu(w, s); })] : []),
      ...(n.dream.id === "mend" && n.dream.who !== p.id && w.npcs[n.dream.who].alive && !(EX(w).missions || []).some((m) => !m.done && m.type === "message" && m.from === n.id) ? [O("제가 말을 전해 줄까요?", "미션", () => { const m = addMission(w, { type: "message", mend: true, to: n.dream.who, from: n.id, reward: 6 }); s.say("npc", m ? `정말요? 그럼… 미안했다고만 전해 줘요.` : "바빠 보이네요. 다음에 부탁할게요."); if (m) adjust(n, p.id, 5); toMenu(w, s); }, "quest")] : []),
      ...(n.dream.id === "mend" && n.dream.who === p.id ? [O("저도요. 우리 이제 풀어요", "", () => { makeUp(w, n); s.say("npc", "…고마워요. 진작 말할걸 그랬어요."); toMenu(w, s); }, "quest")] : []),
      O("현실적으로 생각해요", "꿈을 깎아내린다", () => { adjust(n, p.id, -6); s.say("npc", pick(w, ["…그렇게 말할 줄은 몰랐네요.", "흥, 두고 봐요."])); toMenu(w, s); }, "harm"),
      back(w, s)];
  }

  // ---- 요즘 어때요
  function crushAsk(w, s, n, z) {
    tick5(s); s.say("me", `혹시… ${jo(z.name, "을/를")} 좋아해요?`);
    const c = crushOf(w, n);
    if (c && c[0].id === z.id && opinion(n, w.player.id) >= 10) { s.say("npc", pick(w, ["어, 어떻게 알았어요?! …네, 맞아요.", "…티 났어요? 아무한테도 말하지 마요."])); s.options = crushOptions(w, s, n, z); return; }
    delete (EX(w).crushSeen || {})[n.id];
    s.say("npc", c && c[0].id === z.id ? "그런 얘기는 아직 하고 싶지 않아요." : "누가 그래요?! 아니에요."); toMenu(w, s);
  }
  function howAreYou(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", pick(w, ["요즘 어때요?", "별일 없어요?", "요즘 지내기는 어때요?"]));
    if (opinion(n, p.id) < -25) { s.say("npc", pick(w, ["당신이 알아서 뭐 하게요.", "그걸 왜 당신한테 말해야 하죠?"])); toMenu(w, s); return; }
    s.jobCue = null;
    // 1) 슬픔
    const fam = family(n);
    const grief = n.mem.map((m) => w.events[m.e]).filter((e) => e && ["death", "murder", "fallen"].includes(e.kind) && (fam.has(e.target) || opinion(n, e.target) >= 60 || (n.grief && n.grief.of === e.target)) && w.day - e.day < 60).sort((a, b) => b.day - a.day)[0];
    if (grief) {
      const dead = w.npcs[grief.target], killer = grief.actor !== null ? w.npcs[grief.actor] : null;
      s.say("npc", pick(w, [`${dead.name} 생각만 하면… 아직도 믿기지 않아요.`, `${jo(dead.name, "이/가")} 떠난 뒤로 집이 텅 빈 것 같아요.`, `요즘은… ${dead.name}의 빈자리가 너무 커요.`]));
      s.options = [
        O("힘내요. 내가 곁에 있을게요", "", () => { s.say("me", "힘내요. 필요하면 언제든 불러요."); adjust(n, p.id, 6 + n.traits.kindness * 6); s.say("npc", pick(w, ["…고마워요. 그 말이 큰 힘이 되네요.", "당신은 좋은 사람이에요."])); toMenu(w, s); }),
        ...(killer && killer.alive ? [O("누가 그랬는지 알아요?", "", () => {
          s.say("me", "누가 그런 짓을 했는지 알아요?");
          w.remember(p, grief, false, n.id);
          s.say("npc", `${killer.name}… 그 사람이에요. ${n.goal && n.goal.target === killer.id ? "언젠가 반드시 갚아 줄 거예요." : "생각하고 싶지도 않아요."}`);
          revengeOptions(w, s, n, killer); })] : []),
        back(w, s)];
      return;
    }
    const trust = opinion(n, p.id) >= 20 || family(p).has(n.id); // 속 얘기(연애·원한)는 어느 정도 가까워진 뒤에
    // 2) 복수심
    if (trust && n.goal && n.goal.type === "revenge" && w.npcs[n.goal.target].alive) {
      const t = w.npcs[n.goal.target], og = w.events[n.goal.origin];
      s.say("npc", pick(w, [`${t.name}… 그 녀석만 생각하면 피가 끓어요.`, `${t.name}에게 당한 걸 잊을 수가 없어요.`, `언젠가 ${t.name}에게 갚아 줄 날이 올 거예요.`]) + (og ? ` ${speak(w, n, og.text, "seen")}` : ""));
      if (og) w.remember(p, og, false, n.id);
      revengeOptions(w, s, n, t);
      return;
    }
    // 3) 그 밖의 사정: 연인 · 짝사랑 · 앓음 · 좋은 일 · 일을 놓음 · 견습 · 가난 · 전쟁에 간 가족 중 무게가 큰 것 하나 (028)
    const top = howTopics(w, n)[0];
    if (top) logTalk(w, n.id, "told", top.key);
    if (top && top.key === "lover") { s.say("npc", pick(w, [`요즘 ${jo(w.npcs[n.lover].name, "이랑/랑")} 잘 지내요. 헤헤.`, `사실 ${jo(w.npcs[n.lover].name, "이랑/랑")} 사귀고 있어요. 비밀이에요!`])); s.options = [O("잘 어울려요!", "", () => { adjust(n, p.id, 4); s.say("npc", "정말요? 고마워요!"); toMenu(w, s); }), O("오래가길 바라요", "", () => { s.say("npc", "그러게요."); toMenu(w, s); }), back(w, s)]; return; }
    if (top && top.key === "ex") {
      s.say("npc", pick(w, [`${jo(top.z.name, "이랑/랑")} 헤어졌는데… 아직 자꾸 생각나요.`, `${top.z.name} 말이에요… 그때 제가 너무했나 봐요.`]));
      s.options = crushOptions(w, s, n, top.z, undefined, true); return;
    }
    if (top && top.key === "askmatch") {
      s.say("npc", pick(w, [`둘을 이어 줬다면서요? …저도 좀 도와줄래요? ${jo(top.z.name, "이/가")} 자꾸 생각나요.`, `소문 들었어요. 사실 저도 ${jo(top.z.name, "을/를")} 좋아하거든요.`]));
      s.options = crushOptions(w, s, n, top.z); return;
    }
    if (top && top.key === "mmoffer") {
      const e = EX(w); s.say("npc", pick(w, ["여기저기 짝을 이어 준다면서요. 이 일, 아예 업으로 해 보는 건 어때요?", "우리 애도 혼기가 찼는데… 아예 중매를 서 보는 건 어때요?"]));
      s.options = [O("해 볼게요", "중매쟁이: 이어 준 짝이 혼례를 올리면 사례금", () => { e.mmOffered = w.day; e.matchmaker = true; adjust(n, p.id, 4); w.jobsOpen = w.jobsOpen || []; if (!w.jobsOpen.includes("matchmaker")) w.jobsOpen.push("matchmaker"); if (!p.side && p.job !== "matchmaker") p.side = "matchmaker"; s.say("npc", "잘 생각했어요. 사람들한테 말해 둘게요."); G.log(w, "중매쟁이가 되었다. 이어 준 짝이 혼례를 올리면 사례금을 받는다.", "good"); toMenu(w, s); }),
        O("그냥 좋아서 하는 거예요", "거절", () => { e.mmOffered = w.day; s.say("npc", "그래요, 그것도 좋죠."); toMenu(w, s); })]; return;
    }
    if (top && top.key === "pair") {
      const [a, b] = top.z; s.say("npc", `${jo(a.name, "과/와")} ${b.name} 말이에요. 서로 좋아하는 것 같던데… 저 둘, 우리가 이어 줘 볼까요?`);
      s.options = [O("같이 해 봐요", "소개 · 배우자가 도와준다", () => { tick5(s); const m = addMission(w, { type: "match", a: a.id, b: b.id, from: n.id, reward: 0 }); if (m) { m.spouse = n.id; adjust(n, p.id, 4); s.say("npc", "좋아요! 자리 만들 때 저도 갈게요."); } else s.say("npc", "지금은 일이 너무 많네요. 다음에 해요."); toMenu(w, s); }, "heart"),
        O("남의 일이잖아요", "거절", () => { s.say("npc", "…그렇긴 하죠."); toMenu(w, s); })]; return;
    }
    if (top && top.key === "whomeet") {
      const e = EX(w); e.meetNights = [];
      s.say("npc", "요즘 저녁마다 어디 가요? …누구 만나요?");
      s.options = [O("사람들을 소개해 주고 있어요", "사실대로", () => { tick5(s); s.say("me", "사람들 짝을 이어 주느라 그래요."); if ((n.traits.kindness ?? 0.5) > 0.6) { adjust(n, p.id, 4); s.say("npc", "그랬구나! 나도 거들게요."); } else s.say("npc", "…그래요. 그래도 나랑도 시간 좀 보내요."); toMenu(w, s); }),
        O("별일 아니에요", "둘러댄다", () => { tick5(s); if (w.rng.next() < 0.5) { adjust(n, p.id, -10); w.record("quarrel", `${jo(n.name, "과/와")} ${jo(p.name, "이/가")} 크게 다퉜다`, { actor: n.id, target: p.id, town: n.town, imp: 2, sent: -4, wr: 0.2, data: { why: "evenings" } }); s.say("npc", "다 들었어요. 왜 숨겨요?"); } else s.say("npc", "…그래요."); toMenu(w, s); })]; return;
    }
    if (top && top.key === "turned") {
      s.say("npc", pick(w, [`${top.z.name}에게 마음을 전했는데… 잘 안 됐어요.`, "고백했다가 차였어요. 바보 같죠."]));
      const cheer = (line) => () => { n.mood = Math.min(1, (n.mood ?? 0.6) + 0.25); adjust(n, p.id, 3); s.say("npc", line); toMenu(w, s); };
      s.options = [O("괜찮아질 거예요", "위로한다", cheer("…고마워요. 조금 나아졌어요.")), O("용기 낸 게 대단해요", "", cheer("그렇게 말해 주니 덜 부끄럽네요.")), back(w, s)]; return;
    }
    if (top && top.key === "crush") {
      const z = top.z;
      s.say("npc", pick(w, [`사실… ${jo(z.name, "을/를")} 좋아하는 것 같아요. 아무한테도 말하지 마요!`, `${z.name} 있잖아요… 요즘 자꾸 생각나요.`]));
      s.options = crushOptions(w, s, n, z);
      return;
    }
    const I = A.illOf(n);
    if (top && top.key === "ill") {
      if (!talksOf(w, n.id).some((t) => t.ref === "ill" && t.open)) logTalk(w, n.id, "need", "ill", true);
      s.jobCue = { kind: "fetch", item: "herb", n: 3, why: I.hurt ? "다친 데 바를 약초가 좀 있었으면 좋겠어요." : "몸이 안 좋아서 달여 마실 약초가 필요해요." };
      s.say("npc", I.hurt ? "일하다 다쳐서 며칠째 쉬고 있어요. 답답해 죽겠어요." : pick(w, [`${jo(I.name, "이/가")} 들어서 좀 앓고 있어요.`, "몸이 안 좋아서 일을 못 하고 있어요."]));
      const med = ["salve", "herb", "potion"].find((id) => (EX(w).inv[id] || 0) > 0);
      s.options = [
        ...(med ? [O(`${jo(G.ITEMS[med].name, "을/를")} 건넨다`, "", () => { G.take(w, med); A.treat(w, n, 3); n.health = Math.min(A.healthCap(n), n.health + 2); adjust(n, p.id, 10); s.jobCue = null; s.say("npc", "아… 이거 정말 도움이 되겠어요. 고마워요."); toMenu(w, s); })] : []),
        ...(canHelp(w, n) ? [O("도울 일 있어요?", "부탁을 들어준다", () => offerJob(w, s), "quest")] : []),
        O("푹 쉬어요. 금방 나을 거예요", "", () => { adjust(n, p.id, 3); s.say("npc", "…고마워요. 그렇게 말해 주니 좀 낫네요."); toMenu(w, s); }), back(w, s)];
      return;
    }
    if (top && top.key === "good") {
      const good = top.good, other = good.actor === n.id ? w.npcs[good.target] : w.npcs[good.actor];
      s.say("npc", good.kind === "marriage" ? `얼마 전에 ${jo(other ? other.name : "그이", "과/와")} 혼례를 올렸어요. 아직도 꿈만 같아요.` : good.kind === "birth" ? `우리 집에 아이가 생겼어요! ${(w.npcs[good.target] || {}).name || ""} 얼굴만 보면 피곤한 게 싹 가셔요.` : good.kind === "build_done" ? "새 집으로 옮겼어요. 우리 식구만 사니까 얼마나 좋은지 몰라요." : "드디어 견습을 마쳤어요! 이제 제 이름으로 일해요.");
      s.options = [O("축하해요!", "", () => { s.say("me", "정말 축하해요!"); adjust(n, p.id, 5); s.say("npc", "고마워요! 다음에 한번 놀러 와요."); toMenu(w, s); }), back(w, s)];
      return;
    }
    if (top && top.key === "retired") { s.say("npc", pick(w, ["일을 그만두고 나니 하루가 길어요. 그래도 몸은 편하네요.", n.children.length ? "애들이 잘 챙겨 줘서 걱정 없어요. 가끔 손주들 보는 게 낙이에요." : "모아 둔 걸로 그럭저럭 지내요."])); s.options = [O("건강하세요", "", () => { adjust(n, p.id, 3); s.say("npc", "고마워요. 젊은 사람이 말도 예쁘게 하네."); toMenu(w, s); }), back(w, s)]; return; }
    if (top && top.key === "apprentice") { const ms = w.npcs[n.apprentice.master]; s.say("npc", `${ms.name} 밑에서 ${(JOBS[n.job] || {}).name || "일"} 일을 배우고 있어요. ${opinion(n, ms.id) >= 30 ? "엄하지만 배울 게 많아요." : "솔직히 좀 힘들어요."}`); s.options = [O("열심히 해요", "", () => { adjust(n, p.id, 3); s.say("npc", "네! 언젠가 저도 제 가게를 낼 거예요."); toMenu(w, s); }), back(w, s)]; return; }
    if (top && top.key === "poor") {
      const kid = !isAdult(n);
      s.say("npc", kid ? pick(w, ["배고파요…", "아까부터 배에서 소리가 나요."]) : pick(w, ["요즘 끼니 잇기도 힘들어요…", "솔직히 주머니가 텅 비었어요.", "일이 잘 안 풀려서요. 먹을 것도 떨어졌고…"]));
      const food = Object.keys(EX(w).inv).find((id) => G.ITEMS[id].food && !G.ITEMS[id].tool);
      s.options = [
        ...(!kid && p.gold >= 10 ? [O("금화 10닢을 건넨다", "", () => { p.gold -= 10; n.gold += 10; w.record("help", `${jo(p.name, "이/가")} 형편이 어려운 ${n.name}에게 금화 10닢을 건넸다`, { actor: p.id, target: n.id, town: n.town, imp: 3, sent: 6, wr: 0.2 }); s.say("npc", pick(w, ["이, 이걸 정말 저한테…? 이 은혜는 잊지 않을게요.", "고마워요… 정말로."])); toMenu(w, s); })] : []),
        ...(food ? [O(`${jo(G.ITEMS[food].name, "을/를")} 나눠 준다`, "", () => { G.take(w, food); n.hunger = Math.max(0, n.hunger - 2); adjust(n, p.id, 10); s.say("npc", "와… 오랜만에 배를 채우네요. 고마워요!"); toMenu(w, s); })] : []),
        ...(kid ? [] : [O("길드 의뢰라도 해 봐요", "", () => { s.say("npc", "…그래야겠네요."); toMenu(w, s); })]), back(w, s)];
      return;
    }
    if (top && top.key === "war") { const away = top.away; s.say("npc", `${jo(away.name, "이/가")} 전선에 나가 있어요. 매일 밤 무사하길 빌어요.`); s.options = [O("무사히 돌아올 거예요", "", () => { adjust(n, p.id, 5); s.say("npc", "…그렇겠죠. 고마워요."); toMenu(w, s); }), back(w, s)]; return; }
    if (!isAdult(n)) { s.say("npc", kidTalk(w, n)); s.options = [O("그렇구나", "", () => { adjust(n, p.id, 1); toMenu(w, s); }), back(w, s)]; return; }
    // 6) 일 이야기
    const jt = jobTalk(w, n);
    const real = jt.cue && jt.cue.kind !== "job" && canHelp(w, n); /* 일거리는 진짜 필요(밭·품귀·지침·제철 부탁)가 있을 때만 */
    // 일손을 구한다 (지시서 016): 정말 구하는 사람만, 급한 부탁이 없을 때 말을 꺼낸다
    if (!real && A.seeksHand(w, n)) {
      const L = A.leaseOf(w, n), wage = handWage(n), e = EX(w);
      s.say("npc", pick(w, [`요즘 ${A.LEASE_NAME[L.kind]} 일이 많아서 일꾼을 구하고 있어요. 하루 ${wage}닢 줄 수 있는데.`, `일꾼이 한 명 있으면 좋겠어요. 하루 ${wage}닢이면 될까 싶은데, 마땅한 사람이 없네요.`]));
      if (canAskHand(w, n)) {
        e.handHeard = e.handHeard || {}; e.handHeard[n.id] = w.day;
        s.options = [O("제가 해 볼게요", `${(JOBS[n.job] || {}).name || "그"} 일을 하게 된다`, () => askHand(w, s), "quest"), O("좋은 사람 있으면 알려 줄게요", "", () => { s.say("npc", "고마워요."); toMenu(w, s); }), back(w, s)];
        return;
      }
      toMenu(w, s); return;
    }
    s.jobCue = jt.cue || null;
    s.say("npc", jt.text);
    if (real && canAskHand(w, n)) {   // 급한 일손이 아쉬운 사람이 마침 일손도 구하면 한 흐름으로: 한 번 거들기 · 아예 일손이 되기 (끊기지 않게)
      const e = EX(w); e.handHeard = e.handHeard || {}; e.handHeard[n.id] = w.day;
      s.say("npc", pick(w, [`아예 한철 일꾼을 둘까 해요. 하루 ${handWage(n)}닢이요.`, `이참에 일꾼을 한 명 들일까 싶어요. 하루 ${handWage(n)}닢 줄게요.`]));
      s.options = [O("도울 일 있어요?", "오늘 한 번 도와준다", () => offerJob(w, s), "quest"), O("제가 해 볼게요", `${(JOBS[n.job] || {}).name || "그"} 일을 하게 된다`, () => askHand(w, s), "quest"), O("그렇군요", "", () => toMenu(w, s))];
      return;
    }
    s.options = [...(real ? [O("도울 일 있어요?", "부탁을 들어준다", () => offerJob(w, s), "quest")] : [O("수고 많아요", "", () => { s.say("me", "수고 많아요."); adjust(n, p.id, 1); s.say("npc", react(n, "thanks")); toMenu(w, s); })]), O("그렇군요", "", () => toMenu(w, s))];
  }
  function revengeOptions(w, s, n, t) {
    const p = w.player;
    s.options = [
      ...(t.id !== p.id ? [O("내가 대신 혼내 줄게요", "미션: 그 사람을 때려눕힌다 (범죄가 될 수 있다)", () => { s.say("me", `${jo(t.name, "은/는")} 내가 손봐 줄게요.`); s.say("npc", pick(w, ["…정말요? 해 준다면 잊지 않을게요.", "당신이라면 믿을 수 있어요. 부탁해요."])); addMission(w, { type: "beat", target: t.id, from: n.id, reward: 30 }); toMenu(w, s); }, "quest")] : []),
      O("용서하는 게 어때요?", "설득해 본다", () => {
        s.say("me", "원한은 원한을 낳아요. 이제 그만 용서하는 게 어때요?");
        const chance = 0.15 + n.traits.kindness * 0.5 + Math.max(0, opinion(n, p.id)) / 200;
        if (w.rng.next() < chance) {
          adjust(n, t.id, 40);
          if (n.goal && n.goal.target === t.id) { n.goal = null; w.record("forgive", `${jo(n.name, "은/는")} ${p.name}의 말을 듣고 ${jo(t.name, "을/를")} 용서하기로 했다`, { actor: n.id, target: t.id, town: n.town, imp: 5, sent: 3, wr: 0.2 }); }
          s.say("npc", pick(w, ["…당신 말이 맞을지도 몰라요. 이제 그만 잊을게요.", "후… 그래요. 미워하는 것도 지쳤어요."]));
        } else { adjust(n, p.id, -3); s.say("npc", pick(w, ["당신이 뭘 알아요!", "쉽게 말하지 마요.", "…그럴 수 없어요."])); }
        toMenu(w, s);
      }),
      O("그 마음 이해해요", "", () => { adjust(n, p.id, 4); adjust(n, t.id, -5); s.say("npc", "알아주는 사람이 있어서 다행이에요."); toMenu(w, s); }),
      back(w, s)];
  }
  // ---- 소문
  /* 지난 소식 거르기: 그 사람에게 뒤이은 일이 있고, 듣는 사람이나 말하는 사람이 이미 그 뒤 일을 알면 옛 소식은 꺼내지 않는다
   * (말하는 사람만 안다면 그 뒤 일이 소문 후보에 따로 있다). 말하는 사람 자신의 일은 소문으로 전하지 않는다 */
  const NEXT = { enlist: ["return"], travel: ["travel", "return"], lovers: ["marriage", "quarrel"], engaged: ["marriage"], vow: ["revenge_done", "forgive", "give_up"], dream_start: ["dream_done", "dream_lost", "give_up"], career: ["career", "job_born"], job_born: ["career"] };
  const aboutSelf = (e, n) => e.actor === n.id || e.target === n.id;
  function stale(w, e, p, n) {
    if (e.actor === null || e.actor === undefined) return false;
    const a = w.npcs[e.actor];
    if (a && !a.alive && a.death_day > e.day && NEXT[e.kind]) return true; // 그 뒤로 세상을 떠났다
    const later = (NEXT[e.kind] || []);
    if (!later.length) return false;
    return w.lifeOf(e.actor).some((x) => x.actor === e.actor && x.id > e.id && later.includes(x.kind) && (p.known.has(x.id) || n.known.has(x.id)));
  }
  /* 소식의 성격: wrong 누가 잘못한 일 · woe 누가 겪은 불행 · joy 기쁜 일 · news 그냥 소식 */
  const WRONG = new Set(["theft", "murder", "assault", "quarrel", "duel", "revenge", "counter", "gossip", "caught", "arrest", "exile", "stood_up", "bandits_won", "tribute_refused", "provoke", "spell_misuse", "promise_broken", "purse_kept"]);
  const WOE = new Set(["death", "fallen", "burial", "plague", "raid", "storm_warn", "drive", "aim", "fall", "ill", "injury", "rejected", "drought", "road_trouble", "theft_unknown", "realm_famine", "bandit_raid", "bandit_warn", "bandits_robbed", "dream_lost", "food_worry", "war_start", "enemy_dead", "give_up", "divorce"]);
  const JOY = new Set(["marriage", "engaged", "birth", "lovers", "victory", "friendship", "gift", "help", "masterwork", "career", "dream_done", "build_done", "apprentice_done", "reconcile", "forgive", "treasure", "discovery", "harvest", "return", "crowned", "truce", "learn", "bandits_beaten", "deed", "support", "care", "festival", "town_festival", "liberation", "quest", "contest", "fish_lord", "promise_kept", "date"]);
  function newsKind(e) { if (WRONG.has(e.kind)) return "wrong"; if (WOE.has(e.kind)) return "woe"; if (JOY.has(e.kind)) return "joy"; return (e.sent || 0) <= -3 ? "woe" : (e.sent || 0) >= 3 ? "joy" : "news"; }
  /** '자세히'에 원인 사건이 없을 때: 소식의 성격과 그 사람에 대한 마음에 맞게 */
  function detailLine(w, n, kind, actor, target, ek) {
    const op = actor ? opinion(n, actor.id) : 0, fam = (z) => z && family(n).has(z.id);
    if (kind === "wrong" && actor) return op <= -30 ? `${jo(actor.name, "이/가")} 원래 그런 사람이에요. 언젠가 일 낼 줄 알았다니까요.` : op >= 30 || fam(actor) ? `${jo(actor.name, "이/가")} 그럴 사람이 아닌데… 무슨 사정이 있었겠죠.` : "글쎄요, 무슨 일이 있었는지는 저도 잘 몰라요.";
    if (kind === "joy" && actor) {
      if (["marriage", "engaged", "lovers"].includes(ek)) return op <= -30 ? "글쎄요, 얼마나 가려나 몰라요." : "둘이 오래전부터 서로 좋아했대요. 보기 좋더라고요.";
      if (ek === "birth") return "아이가 그렇게 예쁘대요. 동네가 다 들썩였어요.";
      if (["gift", "help", "support", "care", "reconcile", "forgive", "friendship"].includes(ek)) return op <= -30 ? "웬일로 그랬대요? 별일이네요." : `${jo(actor.name, "이/가")} 원래 마음이 따뜻해요.`;
      return op <= -30 ? "흥, 운이 좋았던 거죠." : op >= 30 || fam(actor) ? `${jo(actor.name, "이/가")} 원래 성실하잖아요. 그럴 만했어요.` : "잘된 일이죠. 자세한 건 저도 몰라요.";
    }
    if (kind === "woe" && ["death", "fallen", "burial"].includes(ek)) return "아직도 실감이 안 나요. 남은 사람들이 걱정이에요.";
    if (kind === "woe") { const z = target || actor; return z && (fam(z) || opinion(n, z.id) >= 30) ? `${z.name}… 요즘 많이 힘들었을 거예요. 들여다봐 줘야겠어요.` : "운이 나빴던 거죠. 누구한테나 생길 수 있는 일이에요."; }
    return "자세한 건 저도 몰라요.";
  }
  // ---- 사람에 대해
  function askMenu(w, s) {
    const p = w.player, n = w.npcs[s.nid];
    const ids = new Set(Object.keys(p.rel).map(Number));
    for (let i = w.journal.length - 1; i >= 0 && ids.size < 40; i--) { const e = w.events[w.journal[i].e]; if (e) { if (e.actor !== null) ids.add(e.actor); if (e.target !== null) ids.add(e.target); } }
    if (s.topic !== undefined) ids.add(s.topic); // 방금 이야기한 사람
    if (s.lastRumor !== undefined && w.events[s.lastRumor]) for (const k of ["actor", "target"]) if (w.events[s.lastRumor][k] !== null) ids.add(w.events[s.lastRumor][k]);
    ids.delete(p.id); ids.delete(n.id);
    const recent = (z) => (z.id === s.topic ? 1000 : 0) + (s.lastRumor !== undefined && w.events[s.lastRumor] && [w.events[s.lastRumor].actor, w.events[s.lastRumor].target].includes(z.id) ? 500 : 0);
    const people = [...ids].map((id) => w.npcs[id]).filter((z) => z && z.alive).sort((a, b) => recent(b) - recent(a) || Math.abs(opinion(p, b.id)) - Math.abs(opinion(p, a.id))).slice(0, 8);
    const last = s.lines[s.lines.length - 1];
    if (!(last && last.who === "sys" && last.text === "누구에 대해 물어볼까?")) s.say("sys", "누구에 대해 물어볼까?");
    s.options = [...people.map((z) => O(`${z.name} (${JOBS[z.job] ? JOBS[z.job].name : ""})`, "", () => about(w, s, z))), back(w, s)];
  }
  function about(w, s, z) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", `${jo(z.name, "은/는")} 어떤 사람이에요?`);
    const op = opinion(n, z.id);
    const facts = [];
    if (z.spouse === n.id) facts.push("저랑 부부예요");
    else if (n.children.includes(z.id)) facts.push("제 아이예요");
    else if (n.parents.includes(z.id)) facts.push("제 부모님이에요");
    else if (z.spouse !== null) facts.push(`${jo(w.npcs[z.spouse].name, "과/와")} 부부예요`);
    else if (z.lover !== null && (opinion(n, p.id) >= 15 || z.lover === n.id)) facts.push(`${jo(w.npcs[z.lover].name, "과/와")} 사귄다던데요`);   /* 사귀는 사이는 아직 남들 입에 오르내리는 일: 어느 정도 친해야 귀띔한다 */
    facts.push(`${w.towns[z.town].name}에서 ${JOBS[z.job].name} 일을 해요`);
    const feel = family(n).has(z.id) ? "제 가족인걸요." : op >= 50 ? "정말 좋은 사람이에요." : op >= 15 ? "괜찮은 사람이에요." : op <= -50 ? "그 사람 얘기는 하고 싶지도 않아요." : op <= -15 ? "솔직히 좀 별로예요." : "잘은 몰라요.";
    s.say("npc", voice(n, `${tone(n) === "bold" ? z.name : jo(z.name, "이요/요")}? ${feel} ${facts.join(", ")}.`));
    const mem = n.mem.filter((m) => { const e = w.events[m.e]; return e && (e.actor === z.id || e.target === z.id) && !p.known.has(e.id); }).sort((a, b) => w.events[b.e].imp - w.events[a.e].imp)[0];
    /* 남의 일을 털어놓는 데는 믿음이 든다: 나를 얼마나 믿나(trust), 그 사람과 얼마나 가깝나에 따라. 하루에 한 사람에게 한 번만 털어놓는다 */
    const trust = opinion(n, p.id), ev = mem && w.events[mem.e], badOf = ev && newsKind(ev) === "wrong" && ev.actor === z.id;
    const need = !ev ? 0 : badOf ? spillNeed(n, ev) : 5, gos = EX(w).gossip || (EX(w).gossip = {}), fresh = gos[n.id] !== w.day;   /* 대화 기록(talks)은 열 줄만 남아 밀려나니 따로 둔다 */
    if (mem && (!fresh || trust < need)) {
      s.say("npc", voice(n, !fresh ? "오늘은 남 얘기를 너무 많이 했네요. 이만 할게요." : family(n).has(z.id) || op >= 30 ? "그 사람 일은 제 입으로 말하기 좀 그래요." : "글쎄요, 남의 일을 함부로 말하긴 좀…"));
    } else if (mem) { // 마음과 사건이 어긋나면 이어 주는 말이 달라진다 (좋게 말해 놓고 나쁜 일을 꺼낼 때 등)
      gos[n.id] = w.day;
      const e = w.events[mem.e], k = newsKind(e), bad = k === "wrong" && e.actor === z.id, liked = op >= 15 || family(n).has(z.id), disliked = op <= -15;
      const lead = bad && liked ? "그런데 얼마 전에… " : bad && disliked ? "그러니까요. " : k === "joy" && disliked ? "뭐, 그래도 " : k === "woe" && liked ? "요즘 좀 안됐어요. " : "그러고 보니… ";
      const tail = bad && liked ? " …그 사람답지 않아서 놀랐어요." : "";
      s.say("npc", voice(n, lead) + speak(w, n, e.text, m_seen(mem)) + voice(n, tail)); w.remember(p, e, false, n.id);
      adjust(n, p.id, 1);
    }
    s.options = [O("다른 사람에 대해서도 물어볼게요", "", () => askMenu(w, s)), back(w, s)];
  }
  // ---- 선물
  const PREF_JOB = new Proxy({}, { get: (_, id) => A.JOBS[id] && A.JOBS[id].likes });
  function pref(w, n, item) {
    if (PREF_JOB[n.job] === item || ((G.ITEMS[item] || {}).food && A.tasty(n, item))) return "love";
    const r = (Math.imul(n.id + 7, 2654435761) ^ [...item].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) >>> 0;
    const v = (r % 100) / 100;
    if (["strawberry", "meal", "potion"].includes(item) && v < 0.5) return "love";
    return v < 0.12 ? "love" : v < 0.45 ? "like" : v < 0.82 ? "neutral" : "dislike";
  }
  function giftMenu(w, s) {
    const e = EX(w), n = w.npcs[s.nid];
    const items = Object.keys(e.inv).filter((id) => !G.ITEMS[id].tool && e.inv[id] > 0);
    if ((e.gifted || {})[n.id] === w.day) { s.say("npc", "오늘은 벌써 선물 받았어요. 마음만 받을게요!"); toMenu(w, s); return; }
    if (!items.length) { s.say("sys", "줄 만한 물건이 없다."); toMenu(w, s); return; }
    s.say("sys", "무엇을 줄까?");
    s.options = [...items.slice(0, 10).map((id) => O(`${G.ITEMS[id].name} (${e.inv[id]})`, "", () => giveGift(w, s, id))), back(w, s)];
  }
  function giveGift(w, s, id) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], e = EX(w);
    G.take(w, id); e.gifted = e.gifted || {}; e.gifted[n.id] = w.day;
    const pr = pref(w, n, id), nm = G.ITEMS[id].name;
    s.say("me", `이거, ${nm}인데 받아요.`);
    const lines = {
      love: [`어머나, ${nm}! 제가 제일 좋아하는 거예요! 어떻게 알았어요?`, `${nm}?! 이건… 정말 최고의 선물이에요!`],
      like: [`${nm}이네요. 고마워요, 잘 쓸게요.`, `오, ${nm}! 좋아요.`],
      neutral: [`아… ${nm}이요. 고마워요.`, "음, 마음만은 고마워요."],
      dislike: [`…${nm}? 이건 좀… 별로예요.`, `왜 하필 ${jo(nm, "이에요/예요")}? 으.`],
    };
    s.say("npc", pick(w, lines[pr])); e.badGift = e.badGift || {}; if (pr === "dislike") e.badGift[n.id] = 1; else delete e.badGift[n.id];   /* 싫어하는 선물은 건넨 것으로 치지 않는다 */
    adjust(n, p.id, { love: 18, like: 10, neutral: 4, dislike: -6 }[pr]);
    if (pr !== "dislike" && settle(w, n)) s.say("npc", "이걸로 지난번 신세는 갚은 거예요.");
    if (pr === "love") (e.likes = e.likes || {})[n.id] = id;   // 좋아하는 것을 알았다: 다리 놓을 때 귀띔한다
    if (pr === "love") w.record("gift", `${jo(p.name, "이/가")} ${n.name}에게 ${jo(nm, "을/를")} 선물했고, ${jo(n.name, "이/가")} 무척 기뻐했다`, { actor: p.id, target: n.id, town: n.town, imp: 2, sent: 4, wr: 0.2 });
    toMenu(w, s);
  }
  // ---- 부탁
  /* ---- 016 일손 (engine 013의 hire · unhire를 쓴다) */
  /** 플레이어가 이 사람의 일손이 될 수 있는가: 그 사람이 일손을 구하는 중이고, 나는 같은 마을에 일터 · 고용이 없다 */
  const canAskHand = (w, n) => { const p = w.player, L = A.leaseOf(w, n); return !!L && L.town === p.town && A.seeksHand(w, n) && !A.hireOfHand(w, p.id) && !A.leaseOf(w, p); };
  const handWage = (boss) => A.wageAsk(boss);   // 024: 주인이 부르는 품삯
  function askHand(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], wage = handWage(n), J = JOBS[n.job] || {};
    s.say("me", "제가 일꾼으로 일해 볼게요.");
    if ((n.gold || 0) < wage * 30) s.say("npc", "지금은 보수를 줄 형편이 안 돼요.");
    else if (opinion(n, p.id) < 0) s.say("npc", "아직 당신을 잘 몰라서요.");
    else {
      const h = A.hire(w, n, p, true);
      if (h) { s.say("npc", `좋아요. 하루 ${h.wage}닢 드릴게요. 내일부터 나와요.`); s.say("sys", `${J.name || "그"} 일을 하게 되었다. 이 마을에서 일하면 보수를 받는다.`); }
      else s.say("npc", "지금은 일꾼을 더 둘 수 없어요.");
    }
    toMenu(w, s);
  }
  function quitHand(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], h = A.hireOfHand(w, p.id);
    s.say("me", "일을 그만두겠어요.");
    if (h && h.boss === n.id) { A.unhire(w, h, "스스로 원해서"); s.say("npc", "그래요. 그동안 고마웠어요."); }
    toMenu(w, s);
  }
  function offerHand(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], L = A.leaseOf(w, p), wage = handWage(p);
    s.say("me", `제 ${A.LEASE_NAME[L.kind]}에서 일해 볼래요? 하루 ${wage}닢 드릴게요.`);
    const inc = (j) => { const I = JOBS[j] && JOBS[j].income; return I ? (I[0] + I[1]) / 2 : 0; };
    const fits = n.job === p.job || inc(n.job) < inc(p.job);
    if (opinion(n, p.id) < 0) s.say("npc", "당신 밑에서는 좀…");
    else if (!fits || n.apprentice || n.towerLord || n.towerApprentice) s.say("npc", "지금 하는 일이 있어서요.");
    else { const h = A.hire(w, p, n); if (h) s.say("npc", "좋아요. 내일부터 나갈게요."); else s.say("npc", "지금은 어렵겠어요."); }
    toMenu(w, s);
  }
  function dismissHand(w, s, h) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", "이제 그만 나와도 돼요.");
    A.unhire(w, h, "주인에게 해고되어"); adjust(n, p.id, -5);
    s.say("npc", "…알겠어요.");
    toMenu(w, s);
  }
  function joinUnion(w, s, U) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("me", "조합에 가입하고 싶어요.");
    if (opinion(n, p.id) < -10) { s.say("npc", "글쎄요, 조합장한테 먼저 얘기해 봐요."); toMenu(w, s); return; }
    U.members.push(p.id); s.say("npc", `환영해요. 회비는 계절마다 ${U.dues}닢이에요.`);
    toMenu(w, s);
  }
  /* ---- 018 사람끼리 빌리기 (빚은 engine w.debts, 임자가 사람) */
  function borrow(w, s, usurer) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], amt = 20;
    s.say("me", usurer ? "돈을 좀 빌리고 싶어요." : "저기… 금화 좀 빌려줄 수 있어요?");
    if ((n.gold || 0) < amt * 3) { s.say("npc", "저도 형편이 어려워서요…"); toMenu(w, s); return; }
    const Ds = A.debtsOf(w, p), bad = Ds.some((d) => d.late > 0);   /* 빚이 많거나 밀렸으면 잘 안 빌려준다 (막지는 않는다) */
    const yes = usurer || w.rng.next() < (0.3 + n.traits.kindness * 0.4 + opinion(n, p.id) / 200) * (bad ? 0.3 : 1) / (1 + Ds.length * 0.3);
    if (!yes && Ds.length) { s.say("npc", bad ? "밀린 빚부터 갚고 와요." : "빚이 벌써 여러 군데라면서요. 그건 좀…"); toMenu(w, s); return; }
    const rate = usurer ? 0.15 : 0.03 + n.traits.greed * 0.07;
    const d = yes ? A.lendFrom(w, n, p, amt, "", rate) : null;
    if (d) s.say("npc", usurer ? `${amt}닢이에요. 계절마다 이자가 붙으니 늦지 마요.` : rate >= 0.07 ? `…${amt}닢. 이자는 조금 받을게요. 꼭 갚아요.` : `여기 ${amt}닢이요. 급할 땐 서로 돕는 거죠.`);
    else s.say("npc", tone(n) === "greedy" ? "돈 얘기는 친한 사이끼리도 하는 거 아니에요." : "미안하지만 그건 좀 곤란해요.");
    toMenu(w, s);
  }
  function payBack(w, s, d) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], pay = Math.min(d.left, Math.floor(p.gold || 0));
    s.say("me", "빌린 돈 갚을게요.");
    if (pay <= 0) { s.say("npc", "…가진 게 없잖아요. 다음에 줘요."); toMenu(w, s); return; }
    A.repay(w, d, pay);
    s.say("npc", d.left <= 0 ? "다 갚았네요. 고마워요." : `${pay}닢 받았어요. 남은 건 ${d.left}닢이에요.`);
    toMenu(w, s);
  }
  function lendAsk(w, s, ask) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid];
    s.say("npc", `${ask.why ? ask.why.replace(/려$/, "려고") + " 그러는데, " : ""}금화 ${ask.gold}닢만 빌려줄 수 있어요?`);
    s.options = [
      O("빌려준다", `${ask.gold}닢 · 1년 뒤 상환`, () => { w.loanAsks = (w.loanAsks || []).filter((q) => q !== ask); const d = A.lendFrom(w, p, n, ask.gold, ask.why, 0.03); if (d) { adjust(n, p.id, 8); s.say("npc", "정말 고마워요. 꼭 갚을게요."); } else s.say("sys", "빌려줄 수 없다."); toMenu(w, s); }, "quest"),
      O("거절한다", "", () => { w.loanAsks = (w.loanAsks || []).filter((q) => q !== ask); adjust(n, p.id, -5); s.say("npc", "…그래요. 알겠어요."); toMenu(w, s); })];
  }
  /** 이 마을에서 이 물건을 구할 길이 있는가: 들에서 주울 수 있거나, 마을 창고에 있거나, 만드는 사람이 있거나, 내가 만들 줄 알거나 */
  const GATHER = new Set(["fish", "herb", "mushroom", "hide", "wood", "apple", "berry", "branch", "stone", "fiber", "flower", "meat", "wheat"]);
  function obtainable(w, town, item) {
    if (GATHER.has(item)) return true;
    const t = w.towns[town]; if (t && (t.stock || {})[item] > 0) return true;
    const makes = (jid) => jid && A.worksOf(jid).some((x) => x.gives && x.gives[item]);
    if (w.residents(town, true).some((m) => m.controller !== "player" && (makes(m.job) || makes(m.side)))) return true;
    const p = w.player; if (p && (makes(p.job) || A.CONTENT.recipes.some((r) => r.out === item && (!r.know || A.knows(p, r.know)) && Object.keys(r.needs || {}).every((id) => GATHER.has(id))))) return true;
    return false;
  }
  const JOB_ASK = new Proxy({}, { get: (_, id) => (A.JOBS[id] && A.JOBS[id].ask) || ["wood", 3, "땔감이 좀 모자라요."] });
  function offerJob(w, s) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], e = EX(w);
    s.say("me", "제가 도울 일 있어요?");
    if (e.missions.some((m) => !m.done && m.from === n.id)) { s.say("npc", "지난번에 부탁한 것부터 해 줘요!"); toMenu(w, s); return; }
    if (opinion(n, p.id) < -10) { s.say("npc", "당신한테 부탁할 일은 없어요."); toMenu(w, s); return; }
    const ill = A.illOf(n);
    const cue = s.jobCue !== undefined ? s.jobCue : (ill ? { kind: "fetch", item: "herb", n: 3, why: ill.hurt ? "다친 데 바를 약초가 좀 있었으면 좋겠어요." : "몸이 안 좋아서 달여 마실 약초가 필요해요." } : null);
    delete s.jobCue;
    const neighbor = w.residents(n.town, true).filter((z) => z.id !== n.id && z.id !== p.id && z.controller !== "player");
    const took = (m) => { if (m) guideTo(w, m); if (m) logTalk(w, n.id, "job", "ms:" + m.id, true); }; /* 받은 일은 대화 기록에 열어 둔다 (다 하면 '덕분에…') */
    const no = (label, m) => O(label, "", () => { later(w, "refused", n.id, { m }, [3, 7]); toMenu(w, s); });   /* 거절도 기억한다 */
    const askParcel = (why) => {
      if (!neighbor.length) return false;
      const z = pick(w, neighbor), what = pick(w, ["빵 바구니", "약초 꾸러미", "편지", "빌린 냄비", "수선한 옷", "말린 생선 꾸러미"]);
      s.say("npc", `${why ? why + " " : ""}이 ${what} 좀 ${z.name}에게 갖다줄래요? 금화 ${5}닢 줄게요.`);
      s.options = [O("다녀올게요", "심부름", () => { took(addMission(w, { type: "parcel", to: z.id, from: n.id, what, reward: 5 })); s.say("npc", "고마워요! 조심히 다녀와요."); toMenu(w, s); }, "quest"), no("다음에요", { type: "parcel", to: z.id, what, reward: 5 })];
      return true;
    };
    const askFetch = (item, cnt, why) => {
      if (!G.ITEMS[item] || !obtainable(w, n.town, item)) return false;
      const reward = Math.round(G.ITEMS[item].sell * cnt * 1.6) + 5;
      s.say("npc", `${why} ${G.ITEMS[item].name} ${cnt}개만 구해다 줄래요? 금화 ${reward}닢 줄게요.`);
      s.options = [O("맡겨 주세요", "미션", () => { took(addMission(w, { type: "fetch", item, n: cnt, from: n.id, reward })); s.say("npc", "정말 고마워요!"); toMenu(w, s); }, "quest"), no("다음에요", { type: "fetch", item, n: cnt, reward })];
      return true;
    };
    // 방금 나눈 사정(s.jobCue)에 맞는 부탁을 먼저 청한다
    if (cue) {
      if (cue.kind === "field") {
        const ft = cue.town || n.town, far = w.ppos && G.townAt(w.ppos.x, w.ppos.y) !== ft && w.towns[ft];   /* 딴 마을 밭이면 그렇다고 말한다 */
        const reward = 12, fw = A.fieldWorkFor(w), wid = cue.work || (fw && fw.id) || "field_sow", wnm = (A.worksOf("farmer").find((x) => x.id === wid) || fw || {}).name || "밭일";
        s.say("npc", `${cue.why} ${far ? w.towns[ft].name + " " : ""}공동 밭에서 ‘${wnm}’ 한 번만 도와줄래요? 금화 ${reward}닢 줄게요.`);
        s.options = [O("도와줄게요", "미션", () => { took(addMission(w, { type: "work", work: wid, town: cue.town || n.town, place: "fields", title: cue.title || "공동 밭 돕기", from: n.id, reward })); { const fp = G.placeOf(n.town, "fields"); s.say("npc", fp && w.ppos && Math.hypot(fp.x - w.ppos.x, fp.y - w.ppos.y) < 14 ? "정말 고마워요! 그럼 부탁할게요." : "정말 고마워요! 밭에서 봐요."); } toMenu(w, s); }, "quest"), no("다음에요")];
        return;
      }
      if (cue.kind === "short") {
        const wk = A.worksOf(n.job).find((x) => x.gives && x.gives[cue.item] && x.needs);
        const ent = wk && Object.entries(wk.needs).find(([id]) => G.ITEMS[id] && obtainable(w, n.town, id));
        if (ent) {
          const [item, baseN] = ent, cnt = Math.max(2, Math.min(6, baseN * 2));
          const prod = G.ITEMS[cue.item] ? G.ITEMS[cue.item].name : "물건";
          if (askFetch(item, cnt, `요즘 ${jo(prod, "이/가")} 동나서 얼른 만들어야 해요.`)) return;
        }
      }
      if (cue.kind === "parcel" && askParcel("오늘은 너무 지쳐서 움직이기가 힘드네요.")) return;
      if (cue.kind === "fetch" && askFetch(cue.item, cue.n, cue.why)) return;
      if (cue.kind === "job") {
        const [item, cnt, why] = JOB_ASK[n.job];
        if (askFetch(item, cnt, why)) return;
      }
    }
    // 멀리 사는 친구에게 안부
    const far = Object.entries(n.rel).map(([k, v]) => [w.npcs[+k], v]).find(([z, v]) => z && z.alive && !z.at_war && v >= 50 && z.town !== n.town && z.id !== p.id);
    if (far && w.rng.next() < 0.4) {
      const z = far[0];
      s.say("npc", `${w.towns[z.town].name}에 사는 ${z.name}에게 안부 좀 전해 줄래요? 못 본 지 오래됐어요.`);
      s.options = [O("전해 줄게요", "미션", () => { took(addMission(w, { type: "message", to: z.id, from: n.id, reward: 12 })); s.say("npc", "고마워요!"); toMenu(w, s); }, "quest"), no("지금은 바빠요", { type: "message", to: z.id, reward: 12 })];
      return;
    }
    // 같은 마을 사람에게 물건 배달: 빈손으로 시작한 사람도 바로 할 수 있는 심부름
    if (neighbor.length && w.rng.next() < 0.35 && askParcel()) return;
    const EARLY = [["branch", 6, "아궁이에 넣을 나뭇가지가 모자라요."], ["stone", 5, "담장 틈을 메울 돌멩이가 필요해요."], ["fiber", 6, "바구니를 짤 풀섬유가 모자라요."], ["berry", 4, "산딸기 잼을 만들고 싶어요."], ["flower", 3, "식탁에 꽃을 좀 놓고 싶네요."]];
    let [item, cnt, why] = w.rng.next() < 0.5 ? pick(w, EARLY) : JOB_ASK[n.job];
    if (!obtainable(w, n.town, item)) [item, cnt, why] = pick(w, EARLY); // 이 마을에서 구할 길이 없는 물건은 부탁하지 않는다
    askFetch(item, cnt, why);
  }
  // ---- 마음
  /** '마음' 무리의 데이트 · 고백 · 청혼 (칭찬은 praiseTalk) */
  /** 고백이 거절당했다: 누가 누구에게 했든 같다 */
  function turned(w, a, b) { a.mood = Math.min(a.mood ?? 0.6, 0.35); w.record("rejected", `${jo(a.name, "이/가")} ${b.name}에게 고백했지만 거절당했다`, { actor: a.id, target: b.id, town: a.town, imp: 3, wr: 0.3 }); }
  function heartOpts(w, s) {
    const p = w.player, n = w.npcs[s.nid];
    const single = (x) => x.spouse === null;
    const opts = [];
    if (single(p) && single(n) && isAdult(n) && isAdult(p)) {
      if (!pendingAppt(w, n) && !metAp(w, n)) opts.push(O("둘이 만날래요?", "데이트 신청", () => {
        const h = G.hour(w), day = (hr) => w.day + (h < hr - 1 ? 0 : 1), at = { meal: 19, star: 20, stroll: 17, fish: 10, play: 11, shop: 10 };
        s.options = [...ACTS.filter((a) => a !== "shop" || w.towns[n.town]).map((act) => O(APPT_WORD[act], `${day(at[act]) === w.day ? "오늘" : "내일"} ${at[act]}시`, () => {
          tick5(s); s.say("me", `${day(at[act]) === w.day ? "오늘" : "내일"} 둘이 만날래요? ${A.apptText({ act })} 어때요?`);
          const ap = opinion(n, p.id) >= (likes(n, act) ? 26 : 32) ? A.makeAppt(w, n, p, { act, day: day(at[act]), hour: at[act], date: true }) : null;
          if (ap) { apptMission(w, n, ap); s.say("npc", pick(w, ["좋아요! 그때 봐요.", "…네. 기다릴게요.", "둘이서요? 좋아요!"])); } else { adjust(n, p.id, -2); s.say("npc", pick(w, ["음… 그날은 좀 바빠서요.", "아직은 좀…", "됐어요."])); }
          toMenu(w, s);
        }, "heart")), O("아니에요", "", () => toMenu(w, s))];
      }, "heart"));
      if (p.lover === null && n.lover === null) opts.push(O("마음을 고백한다", "상대도 나를 좋아해야 받아준다", () => {
        tick5(s); s.say("me", "사실… 당신을 좋아해요.");
        if (opinion(n, p.id) >= 48) { p.lover = n.id; n.lover = p.id; adjust(n, p.id, 10); adjust(p, n.id, 10); w.record("lovers", `${jo(p.name, "이/가")} ${n.name}에게 마음을 고백했고, 두 사람은 연인이 되었다`, { actor: p.id, target: n.id, town: n.town, imp: 4, sent: 3, wr: 0.3 }); s.say("npc", pick(w, ["…저도요. 오래전부터요.", "정말요? 저도 좋아해요!", "얼굴이 화끈거리네요… 네, 좋아요."])); }
        else { turned(w, p, n); s.say("npc", opinion(n, p.id) >= 20 ? "좋은 사람이지만… 아직은 아니에요. 미안해요." : "에? 갑자기 왜 그래요…"); }
        toMenu(w, s);
      }, "heart"));
      if (p.lover === n.id && !p.engaged) opts.push(O("청혼한다", "상대가 나를 깊이 사랑해야 받아준다", () => { tick5(s); s.say("me", "나와 결혼해 줄래?"); if (opinion(n, p.id) >= 60) { s.say("npc", "…응! 당연하지!"); s.say("sys", engage(w, p, n)); } else { adjust(n, p.id, -4); s.say("npc", "조금만 더 시간을 줘."); } toMenu(w, s); }, "heart"));
    }
    return opts;
  }
  /** 031 청혼을 받아들이면 바로 결혼하지 않고 며칠 뒤 혼례 (주민 혼례와 같은 길) */
  function engage(w, p, x) {
    if (p.engaged || x.engaged) return "이미 혼례 날을 잡았다.";
    A._.planWedding(w, p, x);
    const R = (w.rites || []).find((r) => r.id === p.engaged);
    if (R) for (const mt of EX(w).matched || []) for (const id of [mt.a, mt.b]) {   // 이어 준 부부는 꼭 부른다
      const f = w.npcs[id]; if (!f || !f.alive) continue;
      if (f.town !== R.town) A._.inviteOne(w, R, f); else if (opinion(f, p.id) < 30) f.rel[p.id] = 30;
    }
    return R ? `혼례는 ${R.day - w.day}일 뒤 ${w.towns[R.town].name}에서 올린다. 그날 이 마을에 있어야 한다.` : `${jo(x.name, "과/와")} 혼례를 약속했다.`;
  }
  /** 이어 준 둘이 나를 보면 먼저 한 번 고마워하고, 혼례 뒤 첫 만남엔 제 일의 물건 하나 */
  function matchThanks(w, n) {
    const e = EX(w), mt = (e.matched || []).find((x) => x.a === n.id || x.b === n.id); if (!mt) return null;
    const o = w.npcs[mt.a === n.id ? mt.b : mt.a]; if (!o) return null;
    mt.thanked = mt.thanked || {}; mt.gift = mt.gift || {};
    if (!mt.thanked[n.id]) { mt.thanked[n.id] = w.day; return pick(w, [`덕분이에요. ${o.name}랑 잘 지내요.`, `${o.name} 일, 정말 고마워요. 덕분이에요.`]); }
    if (n.spouse === o.id && !mt.gift[n.id]) {
      mt.gift[n.id] = w.day;
      const id = Object.keys((A.worksOf(n.job).find((x) => x.gives && Object.keys(x.gives).some((k) => G.ITEMS[k])) || {}).gives || {}).find((k) => G.ITEMS[k]);
      if (id) { G.give(w, id, 1); return `혼례 잘 치렀어요. 이거, 제가 만든 거예요. (${G.ITEMS[id].name})`; }
      return "혼례 잘 치렀어요. 다 덕분이에요.";
    }
    return null;
  }
  /** 수첩 '나': 이어 준 사람들 (이름 둘 · 날 · 지금 사이를 말로) */
  function matchedLines(w) {
    return (EX(w).matched || []).slice(-8).reverse().map((x) => { const a = w.npcs[x.a], b = w.npcs[x.b]; if (!a || !b) return null;
      const word = !a.alive || !b.alive ? "한 사람이 사망했다" : a.spouse === b.id ? "부부" : a.lover === b.id ? (a.engaged ? "약혼" : "연인") : Math.min(opinion(a, b.id), opinion(b, a.id)) >= 20 ? "헤어졌지만 사이는 괜찮다" : "헤어졌다";
      return { text: `${a.name} · ${b.name}`, day: x.day, word }; }).filter(Boolean);
  }
  /* ---------------------------------------------------------------- 짝과의 다툼과 이별 (docs/ROMANCE.md 5-1장)
   * 엔진(coupleDay · loveTrouble)이 짝에게 sulk(다퉜다) · leave(헤어지려 한다)를 남기면 여기서 말이 된다. 성품 때문이면 [내가 더 클 때, 짝이 더 클 때] */
  const SULK = {
    poor: ["…이번 계절은 어떻게 버티려고요. 걱정은 나만 하는 것 같아요."],
    low: ["…오늘은 말 걸지 마요. 요즘은 다 힘들어요."],
    kindness: ["남 일엔 발 벗고 나서면서, 나는 언제 챙겨요?", "어제 그 말, 조금 심했어요."],
    greed: ["돈 얘기 말고는 할 말이 없어요?", "돈을 그렇게 쉽게 쓰면 어떡해요."],
    ambition: ["요즘 일 생각뿐이죠. 나는 안 보여요?", "언제까지 이렇게 지낼 거예요?"],
  };
  function sulkTalk(w, s, n) {
    const p = w.player, far = (k) => Math.abs(p.traits[k] - n.traits[k]), k = n.sulk.why === "clash" ? ["kindness", "greed", "ambition"].sort((a, b) => far(b) - far(a))[0] : n.sulk.why, L = SULK[k];
    delete n.sulk; s.mins += 5; s.say("npc", L[L.length > 1 && p.traits[k] < n.traits[k] ? 1 : 0]);
    s.pend = () => adjust(n, p.id, -3);   /* 대꾸 없이 자리를 떴다 */
    const say = (me, npc, f) => () => { s.pend = null; s.say("me", me); f(); s.say("npc", npc); toMenu(w, s); };
    s.options = [
      O("미안해요", "사과한다", say("미안해요. 내가 잘못했어요.", "…알았어요. 나도 말이 심했어요.", () => adjust(n, p.id, 6 + n.traits.kindness * 8)), "heart"),
      O("이 얘긴 그만해요", "넘긴다", say("이 얘긴 그만해요.", "…늘 그런 식이에요.", () => adjust(n, p.id, -3))),
      O("그건 당신도 마찬가지예요", "맞선다", say("그건 당신도 마찬가지예요.", "…그래요. 그렇게 생각하는군요.", () => { adjust(n, p.id, -8); adjust(p, n.id, -4); w.record("quarrel", `${jo(p.name, "과/와")} ${n.name} 부부가 크게 다퉜다`, { actor: p.id, target: n.id, town: n.town, imp: 2, sent: -2, wr: 0.15, data: { why: "home" } }); }), "harm"),
    ];
  }
  const splitUp = (w, a, b) => (a.spouse === b.id ? A._.part(w, a, b, true) : A._.breakUp(w, a, b, "said"));
  /** 짝이 헤어지자고 한다. 붙잡을수록 마음은 덜 돌아온다. 대답 없이 자리를 뜨면 이튿날 다시 온다 */
  function partTalk(w, s, n) {
    const p = w.player; s.mins += 10;
    s.say("npc", n.leave.why === "other" ? "…할 말이 있어요. 다른 사람을 좋아하게 됐어요. 숨기고 싶지 않았어요." : n.spouse === p.id ? "…할 말이 있어요. 우리, 여기까지 하는 게 좋겠어요." : "…할 말이 있어요. 우리 그만 만나요.");
    s.options = [
      O("한 번만 더 해 봐요", "붙잡는다", () => {
        s.say("me", "한 번만 더 해 봐요. 내가 잘할게요."); n.held = (n.held || 0) + 1;
        if (w.rng.next() < clamp(0.3 + n.traits.kindness * 0.4 + opinion(n, p.id) / 100, 0.05, 0.9) / n.held) { delete n.leave; n.cold = p.cold = 0; n.rel[p.id] = Math.max(opinion(n, p.id), 25); s.say("npc", "…그래요. 조금만 더 지내 봐요."); toMenu(w, s); }
        else { s.say("npc", "…아니요. 마음은 이미 정했어요."); splitUp(w, n, p); s.over = true; }
      }, "heart"),
      O("…알겠어요", "보내 준다", () => { s.say("me", "…알겠어요. 잘 지내요."); splitUp(w, n, p); adjust(n, p.id, 5); s.say("npc", "…당신도요. 고마웠어요."); s.over = true; }),
    ];
  }
  /** 짝이 다른 마을에서 살고 싶어 한다. 부부는 함께 옮기니 플레이어가 정한다 */
  const wishing = (w, n) => !!(n.wish && !n.wish.no && A.withPlayer(w, n) && w.towns[n.wish.to] && !w.towns[n.wish.to].fallen);
  function moveTalk(w, s, n) {
    const p = w.player, W0 = n.wish, to = w.towns[W0.to].name; s.mins += 5;
    s.say("npc", { hunger: `여기선 배를 곯아요. ${jo(to, "으로/로")} 옮겨 살면 어때요?`, work: `${to}에는 일이 많대요. 거기 가서 살면 어때요?` }[W0.why] || `${to}에서 한번 살아 보고 싶어요. 같이 갈래요?`);
    s.options = [
      O("그래요, 같이 가요", `집을 ${jo(to, "으로/로")} 옮긴다`, () => { s.say("me", "그래요, 같이 가요."); A.moveHome(w, W0.to); adjust(n, p.id, 6); s.say("npc", `정말요? 짐부터 쌀게요. ${to}에서 만나요.`); s.over = true; }, "heart"),
      O("난 여기가 좋아요", "", () => { s.say("me", "난 여기가 좋아요."); W0.no = true; adjust(n, p.id, -4); s.say("npc", "…알겠어요. 조금 더 지내 봐요."); toMenu(w, s); }),
    ];
  }
  /** 내가 먼저 헤어지자고 한다 */
  function leaveMenu(w, s) {
    const p = w.player, n = w.npcs[s.nid], wed = n.spouse === p.id;
    s.say("sys", "말을 꺼내면 돌이킬 수 없다.");
    s.options = [O(wed ? "우리, 갈라서요" : "우리, 그만 만나요", wed ? "이혼한다" : "헤어진다", () => {
      const dear = opinion(n, p.id) >= 40; s.mins += 10;
      s.say("me", wed ? "우리, 갈라서요." : "우리, 그만 만나요."); splitUp(w, p, n); if (dear) { adjust(n, p.id, -10); n.mood = 0.15; }
      s.say("npc", dear ? "…왜요? 내가 뭘 잘못했어요?" : "…그래요. 나도 그 생각 했어요."); s.over = true;
    }, "harm"), back(w, s)];
  }
  /** 헤어지기로 마음먹었거나 이사하고 싶은 짝이 하루에 한 번 찾아온다 */
  function leaveTick(w) {
    const p = w.player, e = EX(w); if (!p || !p.alive || !w.ppos || p.asleep || p.outside || p.at_war || e.leaveDay === w.day || G.isNight(w)) return;
    for (const x of [p.spouse, p.lover].map((i) => w.npcs[i ?? -1])) {
      const k = x && (x.leave || wishing(w, x)) && x.town === p.town && G.walkers.get(x.id); if (!k || k.inside || k.road || k.seek || Math.hypot(k.x - w.ppos.x, k.y - w.ppos.y) > 14) continue;
      e.leaveDay = w.day; k.seek = () => { if (Story.onOpenTalk) Story.onOpenTalk(x.id, "part"); }; k.say = "…저기요."; k.sayT = 2.5;
    }
  }
  function romance(w, s, c) {
    const p = w.player, n = w.npcs[s.nid];
    if (c === "accept") { s.say("me", "…나도 좋아해."); p.lover = n.id; n.lover = p.id; adjust(n, p.id, 12); adjust(p, n.id, 12); w.record("lovers", `${jo(n.name, "과/와")} ${jo(p.name, "이/가")} 연인이 되었다`, { actor: n.id, target: p.id, town: n.town, imp: 4, sent: 3, wr: 0.3 }); s.say("npc", "정말?! …고마워."); }
    else if (c === "cold") { s.say("me", "미안하지만 관심 없어."); turned(w, n, p); adjust(n, p.id, -25); s.say("npc", "…알았어요."); }
    else { s.say("me", "마음은 고맙지만… 미안해요."); turned(w, n, p); adjust(n, p.id, -6); s.say("npc", "…괜찮아요. 말해 줘서 고마워요."); }
    toMenu(w, s);
  }
  /* ---------------------------------------------------------------- 029 다리 놓기 다섯 단계 (docs/ROMANCE.md 4장)
   * m = { type: "match", a, b, steps: { probe, praise, meet, letter }, bLikes, plan, maybe, lies: [], meet: { day, a, b }, letter, pushy, stepDay: { 사람: 날 } }
   * 하루에 한 사람에게 한 단계. 순서는 자유, 마지막은 고백(plan). 엔진이 먼저 고백 · 다른 연인을 만들면 막지 않고 그 결과로 끝난다 */
  const stepOk = (w, m, nid) => ((m.stepDay || {})[nid] ?? -1) !== w.day;
  const stepUse = (w, m, nid, k) => { (m.stepDay = m.stepDay || {})[nid] = w.day; if (k) (m.steps = m.steps || {})[k] = true; };
  const PLACES = { tavern: "주점, 저녁", hill: "언덕 위, 해 질 녘", work: "일터 앞" };
  const WORDS = { plain: "담백하게", honest: "솔직하게", grand: "거창하게" };
  const WORD_LINE = { plain: "같이 있으면 편해요.", honest: "좋아해요.", grand: "평생 지켜 줄게요." };
  const placeFit = (b, k) => k === "work" || (k === "hill" ? (b.traits.kindness || 0) > 0.5 : (b.traits.kindness || 0) <= 0.5);
  const wordFit = (b, k) => ({ shy: "plain", plain: "plain", warm: "honest", bold: "honest", proud: "grand", greedy: "grand" }[tone(b)] || "honest") === k;
  function matchMenu(w, s, m) {
    tick5(s);
    const p = w.player, n = w.npcs[s.nid], a = w.npcs[m.a], b = w.npcs[m.b], st = m.steps || {}, ok = stepOk(w, m, n.id), h = G.hour(w);
    const opts = [];
    const tired = () => { s.say("npc", "오늘은 그 얘긴 그만해요. 다음에 또 해요."); toMenu(w, s); };
    if (m.meet && m.meet.day === w.day && m.meet.a && m.meet.b && !st.meet && h >= 19 && h < 22.5 && n.town === a.town && a.town === b.town) opts.push(O(`(약속) ${a.name} · ${jo(b.name, "과/와")} 셋이 저녁을 먹는다`, "주점 구석 자리", () => matchMeet(w, s, m), "heart"));
    const fest = A.marketDay(w, n.town) ? "장날" : (w.festivalToday || {})[n.town] ? "축제" : (w.rites || []).some((R) => R.kind === "wedding" && R.day === w.day && R.town === n.town) ? "혼례 날" : null;
    const o = n === a ? b : a, ok2 = G.walkers.get(o.id);
    if (fest && !st.meet && o.town === n.town && ok2 && !ok2.inside && Math.hypot(ok2.x - w.ppos.x, ok2.y - w.ppos.y) < 6) opts.push(O(`(${fest}) ${o.name}도 불러 셋이 어울린다`, "약속 없이 · 바로", () => matchMeet(w, s, m, fest), "heart"));
    if (n === b) {
      if (!st.probe) opts.push(O("요즘 마음에 둔 사람 있어요?", "돌려 묻기", () => ok ? matchProbe(w, s, m, false) : tired()), O(`혹시 ${a.name} 어때요?`, "직접 묻기 · 눈치챈다", () => ok ? matchProbe(w, s, m, true) : tired()));
      if (!st.praise) opts.push(O(`${a.name} 이야기를 해 준다`, "칭찬해 주기", () => ok ? matchPraise(w, s, m) : tired()));
      if (m.letter && !st.letter) opts.push(O(`${a.name}의 편지를 건넨다`, "선물 · 편지 전하기", () => ok ? matchLetter(w, s, m) : tired()));
    }
    if (n === a) {
      if (m.bLikes !== null && m.bLikes !== undefined && m.bLikes >= 0 && m.bLikes !== a.id && !m.crossed && w.npcs[m.bLikes]) opts.push(O(`${b.name} 마음을 알아봤어요`, "좋아하는 사람이 따로 있다", () => crossMenu(w, s, m)));
      if (!m.letter && !st.letter) opts.push(O(`${b.name}에게 전할 것 있어요?`, "편지를 맡는다", () => { tick5(s); G.give(w, "love_letter", 1); m.letter = { line: { shy: "…요즘 자꾸 생각나요. 시간 되면 차 한잔 해요.", bold: "너 좋아해. 이번 장날 같이 가자.", proud: "그대 웃음이 내 하루를 밝혀 줘요.", greedy: "그대 웃음이 내 하루를 밝혀 줘요." }[tone(a)] || "같이 있으면 마음이 편해요. 또 봐요.", day: w.day }; s.say("npc", `이거… ${b.name}한테 좀 전해 줄래요?`); s.say("sys", `${a.name}의 편지를 맡았다.`); toMenu(w, s); }));
      const tip = (EX(w).likes || {})[b.id];
      if (tip && G.ITEMS[tip] && !m.tip && !st.letter) opts.push(O(`${jo(b.name, "은/는")} ${G.ITEMS[tip].name}${jo(G.ITEMS[tip].name, "을/를").slice(G.ITEMS[tip].name.length)} 좋아해요`, "선물 취향 귀띔", () => { tick5(s); m.tip = tip; s.say("me", `${jo(b.name, "은/는")} ${G.ITEMS[tip].name}${jo(G.ITEMS[tip].name, "을/를").slice(G.ITEMS[tip].name.length)} 좋아해요.`); s.say("npc", "정말요? 편지에 같이 넣어야겠다."); toMenu(w, s); }));
      if (!m.plan && !m.maybe) opts.push(O("고백하러 가요", "고백 돕기: 장소와 말 고르기", () => ok ? matchPlan(w, s, m) : tired(), "heart"));
    }
    if (!st.meet && !(m.meet && m.meet.day === w.day && m.meet[n === a ? "a" : "b"])) opts.push(O(`오늘 저녁 ${n === a ? b.name : a.name}랑 셋이 밥 먹어요`, "만남 주선 · 19~22시 주점", () => {
      tick5(s); if (!m.meet || m.meet.day !== w.day) m.meet = { day: w.day }; m.meet[n === a ? "a" : "b"] = true;
      s.say("npc", n === a ? "…정말요? 떨리지만 갈게요." : opinion(n, p.id) >= 10 ? "좋아요, 저녁에 봐요." : "…그래요, 잠깐이라면.");
      if (opinion(n, p.id) < 10 && n === b) m.meet.b = w.rng.next() < 0.5;
      toMenu(w, s); }));
    if (!opts.length) { s.say("npc", "지금은 딱히 할 게 없네요."); toMenu(w, s); return; }
    s.say("sys", `소개 · ${a.name} → ${b.name}`);
    s.options = [...opts.slice(0, 5), back(w, s)];
  }
  function favOf(w, n) {
    const p = w.player, fam = family(n);
    const best = Object.entries(n.rel).map(([k, v]) => [w.npcs[+k], v]).filter(([z, v]) => z && z.alive && z.id !== p.id && v >= 30 && isAdult(z) && !fam.has(z.id)).sort((x, y) => y[1] - x[1])[0];
    return best ? best[0] : null;
  }
  function matchProbe(w, s, m, direct) {
    const p = w.player, b = w.npcs[m.b], a = w.npcs[m.a]; stepUse(w, m, b.id, "probe");
    if (direct) {
      s.say("me", `혹시 ${jo(a.name, "은/는")} 어때요?`); m.pushy = true;
      const op = opinion(b, a.id); adjust(b, a.id, op >= 45 ? 5 : -5);
      s.say("npc", op >= 45 ? `${a.name}요? …왜요, ${jo(a.name, "이/가")} 뭐래요? 헤헤.` : `${a.name}요? 글쎄요… 왜 그런 걸 물어요?`);
      m.bLikes = op >= 45 ? a.id : (favOf(w, b) || {}).id ?? -1; toMenu(w, s); return;
    }
    s.say("me", "요즘 마음에 둔 사람 있어요?");
    if (opinion(b, p.id) < 30) { s.say("npc", "그런 얘긴 좀… 아직 잘 모르는 사이잖아요."); toMenu(w, s); return; }
    if (p.spouse === null && opinion(b, p.id) >= 50 && opinion(b, p.id) > opinion(b, a.id) && b.lover === null) {   // 031 다리 놓다가 b가 나를 좋아하게 됐다
      m.bLikes = p.id; s.say("npc", "사실 저는… 당신이요.");
      s.options = [
        ...(p.lover === null ? [O("받아들인다", `${jo(a.name, "은/는")} 크게 실망한다`, () => { tick5(s); p.lover = b.id; b.lover = p.id; adjust(b, p.id, 10); adjust(a, p.id, -25); w.record("lovers", `${jo(b.name, "과/와")} ${jo(p.name, "이/가")} 연인이 되었다`, { actor: b.id, target: p.id, town: b.town, imp: 3, sent: 3, wr: 0.3 }); matchEnd(w, m, false, null); s.say("npc", "…정말요? 꿈 같아요."); toMenu(w, s); }, "heart")] : []),
        O(`${jo(a.name, "을/를")} 생각해 줘요`, "거절하고 밀어준다", () => { tick5(s); adjust(b, p.id, -5); adjust(b, a.id, 5); s.say("npc", "…그래요. 한번 생각해 볼게요."); toMenu(w, s); }),
        O("나중에 얘기해요", "미룬다", () => { s.say("npc", "…네."); toMenu(w, s); })];
      return;
    }
    const f = favOf(w, b); m.bLikes = f ? f.id : -1;
    s.say("npc", !f ? "아직은 없어요. 다들 그냥 이웃이죠." : f.id === a.id ? `글쎄요… ${(JOBS[a.job] || {}).name || "그"} 일 하는 사람이 좀 신경 쓰이긴 해요.` : `사실… ${jo(f.name, "이/가")} 좀 좋아요.`);
    toMenu(w, s);
  }
  function matchPraise(w, s, m) {
    const p = w.player, b = w.npcs[m.b], a = w.npcs[m.a], val = valueOf(b);
    const FIT = { harmony: ["help", "gift", "forgive", "follow_founder"], wealth: ["masterwork", "career", "build_done"], honor: ["hero", "bandits_beaten", "duel", "quest", "deed"] };
    const ev = [...p.known].map((id) => w.events[id]).filter((e) => e && e.actor === a.id && (e.sent || 0) > 0).sort((x, y) => y.day - x.day)[0];
    const say = (line, d, lie) => { tick5(s); stepUse(w, m, b.id, "praise"); s.say("me", line); adjust(b, a.id, d); if (lie) { (m.lies = m.lies || []).push({ kind: "praise", day: w.day, ev: null }); m.pushy = true; }
      s.say("npc", d >= 8 ? pick(w, ["정말요? 그런 사람인 줄 몰랐네요.", "…다시 보이네요."]) : pick(w, ["그렇군요.", "음, 그래요?"])); toMenu(w, s); };
    s.options = [
      ...(ev ? [O(speak(w, p, ev.text, "heard").slice(0, 40), "내가 아는 일", () => say(speak(w, p, ev.text, "heard"), (FIT[val] || []).includes(ev.kind) ? 8 + Math.round(w.rng.next() * 4) : 3))] : []),
      O(`${jo(a.name, "은/는")} ${(JOBS[a.job] || {}).name || "제 일"} 실력이 좋아요`, "직업 · 실력", () => say(`${jo(a.name, "은/는")} ${(JOBS[a.job] || {}).name || "제 일"} 실력이 좋아요.`, val === "wealth" || val === "craft" ? 8 + Math.round(w.rng.next() * 4) : 3)),
      O("부풀려 말한다", "호감이 크게 오르지만 거짓말이다", () => say(`${jo(a.name, "이/가")} 지난번에 혼자서 도적을 쫓아냈대요.`, 15, true)),
      back(w, s)];
  }
  function matchMeet(w, s, m, fest) {
    const p = w.player, a = w.npcs[m.a], b = w.npcs[m.b]; s.mins += 60; stepUse(w, m, a.id, "meet"); stepUse(w, m, b.id);
    s.say("sys", fest ? `${fest} 사람들 틈에서 셋이 함께 걸었다.` : "주점 구석에 셋이 앉았다.");
    const sp = m.spouse !== undefined && w.npcs[m.spouse];
    if (sp && sp.alive && sp.town === a.town && p.spouse === sp.id) { adjust(a, b.id, 3); adjust(b, a.id, 3); s.say("sys", `${jo(sp.name, "이/가")} 곁에서 도와주었다.`); }
    { const e = EX(w); e.meetNights = [...(e.meetNights || []).filter((d) => w.day - d < 7 && d !== w.day), w.day]; }
    w.record("match_meet", fest ? `${jo(a.name, "과/와")} ${jo(b.name, "이/가")} ${fest}에 ${jo(p.name, "과/와")} 함께 어울렸다` : `${jo(a.name, "과/와")} ${jo(b.name, "이/가")} ${p.name}의 소개로 함께 저녁을 먹었다`, { actor: a.id, target: b.id, town: a.town, imp: 2, sent: 1, wr: 0.3 });
    const both = Object.keys(a.rel).map(Number).filter((id) => id !== p.id && b.rel[id] !== undefined && w.npcs[id] && w.npcs[id].alive)[0];
    const topic = (d, line) => { adjust(a, b.id, d); adjust(b, a.id, d); s.say("npc", line);
      s.options = [O("잠깐 다녀올게요", "둘만 남긴다", () => { adjust(a, b.id, 10); adjust(b, a.id, 10); s.say("sys", `자리를 비웠다 돌아오니 ${jo(a.name, "과/와")} ${jo(b.name, "이/가")} 웃고 있다.`); toMenu(w, s); }),
        O("끝까지 같이 있는다", "", () => { adjust(a, b.id, 3); adjust(b, a.id, 3); s.say("sys", "셋이 무난하게 저녁을 마쳤다."); toMenu(w, s); })]; };
    s.options = [
      ...(both !== undefined ? [O(`둘 다 아는 ${w.npcs[both].name} 얘기`, "", () => topic(4, `${w.npcs[both].name}요? 아, 그 사람 정말 웃겨요.`))] : []),
      O(`${b.name} 일 묻기`, "", () => topic(tone(b) === "shy" ? 2 : 5, `요즘 ${(JOBS[b.job] || {}).name || "일"} 일이요? 바빠요. ${a.name}도 알아요?`)),
      O(`${a.name}의 무용담`, "", () => topic(valueOf(b) === "honor" ? 6 : 2, `에이, 그건 좀 과장됐어요.`))];
  }
  function matchLetter(w, s, m) {
    const p = w.player, a = w.npcs[m.a], b = w.npcs[m.b], L = m.letter;
    const give = (d, line, lie) => { tick5(s); if (G.has(w, "love_letter", 1)) G.take(w, "love_letter", 1); stepUse(w, m, b.id, "letter"); if (lie) (m.lies = m.lies || []).push({ kind: lie, day: w.day }); if (d && m.tip && G.ITEMS[m.tip]) { d += 5; s.say("sys", `편지에 ${G.ITEMS[m.tip].name} 이야기가 적혀 있다.`); } if (d) adjust(b, a.id, d); s.say("npc", line); m.letter = null; toMenu(w, s); };
    s.options = [
      O("그대로 전하기", "", () => { s.say("me", `${jo(a.name, "이/가")} 전해 달래요.`); give(8, "…편지요? 나중에 혼자 읽어 볼게요."); }),
      O("몰래 읽기", "내용을 확인한다", () => { s.say("sys", `편지: “${L.line}”`); s.say("me", `${jo(a.name, "이/가")} 전해 달래요.`); give(8, "…편지요? 나중에 혼자 읽어 볼게요.", "read"); }),
      O("고쳐 쓰기", `${jo(b.name, "이/가")} 좋아할 말로`, () => { s.say("me", `${jo(a.name, "이/가")} 전해 달래요.`); give(12, "…이런 말을 할 줄 아는 사람이었네요.", "rewrite"); }),
      O("제가 쓴 거예요", "가로채기", () => { s.say("me", "이거… 제가 쓴 거예요."); adjust(b, p.id, 10); give(0, "…정말요? 고마워요.", "steal"); }),
      back(w, s)];
  }
  function matchPlan(w, s, m) {
    const p = w.player, a = w.npcs[m.a], b = w.npcs[m.b];
    s.say("me", `${b.name}한테 직접 말해 봐요. 어디서 할까요?`);
    s.options = Object.entries(PLACES).map(([pk, pl]) => O(pl, "", () => {
      s.options = Object.entries(WORDS).map(([wk, wl]) => O(wl, `“${WORD_LINE[wk]}”`, () => {
        tick5(s); stepUse(w, m, a.id);
        const fit = placeFit(b, pk) && wordFit(b, wk); if (!placeFit(b, pk)) m.pushy = true;
        m.plan = { day: w.day, hour: G.hour(w) < 20 ? 20 : Math.min(23.5, G.hour(w) + 1), place: pk, words: wk, fit };
        const ap = A.makeAppt(w, a, b, { act: pk === "tavern" ? "meal" : pk === "hill" ? "play" : "shop", day: w.day, hour: Math.floor(m.plan.hour), place: { tavern: "tavern", hill: "meadow", work: "square" }[pk] });
        if (ap) { m.plan.hour = ap.hour + 0.5; m.plan.appt = ap.id; }   // 둘이 그 자리로 걸어간 뒤에 말한다
        s.say("npc", pick(w, ["…해 볼게요. 떨려 죽겠어요.", "알았어요. 오늘 꼭 말할게요."])); toMenu(w, s); }));
    }));
  }
  /** 고백 판정: b→a 사이, 문턱 45(자리 · 말이 맞으면 38). 문턱 −15 안쪽은 "생각해 볼게요"(3~5일 뒤 답) */
  function matchResolve(w, m, second) {
    const a = w.npcs[m.a], b = w.npcs[m.b], th = m.plan && m.plan.fit ? 38 : 45, op = opinion(b, a.id);
    if (G.confessPose) G.confessPose(w, a, b, op >= th);   // 032 마주 보기 · 돌아서기
    if (op >= th) {
      a.lover = b.id; b.lover = a.id; adjust(a, b.id, 10); adjust(b, a.id, 10);
      w.record("lovers", `${jo(w.player.name, "이/가")} 도와준 덕분에 ${jo(a.name, "과/와")} ${jo(b.name, "이/가")} 연인이 되었다`, { actor: a.id, target: b.id, town: a.town, imp: 3, sent: 3, wr: 0.3, notify: [w.player.id], data: { by: w.player.id } });
      return matchEnd(w, m, true, `${b.name}: …저도요. 오래 기다렸어요.`);
    }
    if (!second && op >= th - 15) { m.maybe = { due: w.day + 3 + Math.floor(w.rng.next() * 3) }; m.plan = { ...m.plan, done: true }; G.log(w, `${a.name}: ${b.name}가… 생각해 보겠대요.`, "quiet"); return "maybe"; }
    adjust(a, b.id, -10);
    w.record("rejected", `${jo(a.name, "이/가")} ${b.name}에게 고백했지만 거절당했다`, { actor: a.id, target: b.id, town: a.town, imp: 3, wr: 0.3 });
    return matchEnd(w, m, false, `${a.name}: 안 됐어요. 그래도 고마워요.`);
  }
  function matchEnd(w, m, won, line) {
    const p = w.player, a = w.npcs[m.a];
    if (line) G.log(w, line, won ? "good" : "quiet");
    if (m.letter && G.has(w, "love_letter", 1)) G.take(w, "love_letter", 1);   // 못 전한 편지는 돌려준다
    completeMission(w, m, won ? "소개에 성공했다." : "소개에 실패했다.");
    const b = w.npcs[m.b];
    if (won && a && b) {   // 031 이어 준 기록 · 소문
      const e = EX(w); (e.matched = e.matched || []).push({ a: a.id, b: b.id, day: w.day });
      w.record("match", `${jo(p.name, "이/가")} ${jo(a.name, "과/와")} ${b.name}${jo(b.name, "을/를").slice(b.name.length)} 이어 주었다`, { actor: p.id, target: a.id, town: a.town, imp: 3, sent: 2, wr: 0.4, notify: [a.id, b.id], data: { b: b.id } });
    }
    if (a && !won) adjust(a, p.id, -13);   // 고마움은 사이 +15에서 조금만 (completeMission이 +15)
    if (a && m.pushy) adjust(a, p.id, -3);   // 무리하게 밀었다
    return won ? "lovers" : "no";
  }
  /** 매 틱: 고백 시간이 되었나, "생각해 볼게요"의 답이 왔나, 엔진이 먼저 움직였나 */
  /** 030 엇갈림: b가 다른 c를 좋아한다는 걸 알았을 때 a에게 할 말 넷 */
  function crossMenu(w, s, m) {
    const p = w.player, a = w.npcs[m.a], b = w.npcs[m.b], c = w.npcs[m.bLikes];
    const d = Object.entries(a.rel).map(([k]) => w.npcs[+k]).filter((x) => x && x.alive && x.id !== b.id && x.id !== p.id && x.controller !== "player" && isAdult(x) && x.spouse === null && x.lover === null && opinion(x, a.id) >= 45 && !related(a, x)).sort((x, y) => opinion(y, a.id) - opinion(x, a.id))[0];
    s.say("npc", `${b.name}요? 뭐래요?`);
    s.options = [
      O("사실대로 말한다", `${jo(b.name, "은/는")} ${jo(c.name, "을/를")} 좋아한대요`, () => { tick5(s); m.crossed = "truth"; s.say("me", `${jo(b.name, "은/는")} ${jo(c.name, "을/를")} 좋아한대요.`); a.mood = Math.min(a.mood ?? 0.6, 0.35); adjust(a, p.id, 6); matchEnd(w, m, false, null); s.say("npc", "…그렇구나. 말해 줘서 고마워요."); toMenu(w, s); }),
      O("숨기고 계속 돕는다", "", () => { tick5(s); m.crossed = "hid"; (m.lies = m.lies || []).push({ kind: "hide", day: w.day }); s.say("me", "아직 잘 모르겠어요. 조금 더 알아볼게요."); s.say("npc", "그래요, 부탁해요."); toMenu(w, s); }),
      O(`${jo(b.name, "과/와")} ${jo(c.name, "을/를")} 이어 준다`, "새로운 소개", () => { tick5(s); m.crossed = "swap"; s.say("me", "…생각해 볼게요."); s.say("npc", "네? 무슨 말이에요?"); m.done = true; const nm = addMission(w, { type: "match", a: b.id, b: c.id, from: b.id, reward: 0, over: a.id }); if (nm) nm.over = a.id; toMenu(w, s); }),
      O(d ? `${jo(d.name, "은/는")} 어때요?` : "다른 사람도 있잖아요", "다른 사람 찾아 주기", () => { tick5(s); m.crossed = "other";
        if (d) { s.say("me", `${jo(d.name, "이/가")} 당신 얘기를 자주 해요.`); adjust(a, d.id, 8); s.say("npc", `${d.name}요? …생각도 못 했네요.`); Object.assign(m, { b: d.id, steps: {}, bLikes: d.id, crossed: null, plan: null, maybe: null, meet: null, letter: null }); }
        else { s.say("me", "세상에 사람이 한 명뿐인 건 아니잖아요."); a.mood = Math.min(a.mood ?? 0.6, 0.4); matchEnd(w, m, false, null); s.say("npc", "…그래요, 천천히 생각해 볼게요."); }
        toMenu(w, s); }),
      back(w, s)];
  }
  /** 남의 바람을 알 때: 당한 사람에게 알려 주기 · 바람피운 사람을 덮어 주거나 따지기 */
  function cheatOpts(w, s, n) {
    const p = w.player, e = EX(w), seen = (e.cheatSeen = e.cheatSeen || {}), out = [];
    const ev = [...p.known].map((id) => w.events[id]).filter((x) => x && x.kind === "cheat" && x.actor !== p.id && !seen[x.id] && w.day - x.day < 30 && (x.target === n.id || x.actor === n.id)).sort((a, b) => b.day - a.day)[0];
    if (!ev) return out;
    const cheater = w.npcs[ev.actor], other = w.npcs[(ev.data || {}).with], hurt = w.npcs[ev.target];
    if (!cheater || !hurt) return out;
    if (n === hurt) out.push(O(`${cheater.name} 일로 할 말이 있어요`, "연인에게 알려 주기", () => { tick5(s); seen[ev.id] = "told";
      s.say("me", `${jo(cheater.name, "이/가")} ${other ? other.name + "랑 " : ""}몰래 만나는 걸 봤대요.`);
      if (!n.known.has(ev.id)) w.remember(n, ev, false, p.id);
      adjust(n, p.id, 6); adjust(n, cheater.id, -30); s.say("npc", pick(w, ["…설마 했는데. 알려 줘서 고마워요.", "뭐라고요? …직접 물어볼게요."])); toMenu(w, s); }, "heart"));
    if (n === cheater) out.push(
      O(`${hurt.name}에게는 말 안 할게요`, "덮어 주기", () => { tick5(s); seen[ev.id] = "cover"; (e.covered = e.covered || {})[ev.id] = { day: w.day, hurt: hurt.id }; adjust(n, p.id, 8); s.say("npc", "…고마워요. 정리할게요."); toMenu(w, s); }, "heart"),
      O(`${hurt.name} 몰래 그러면 안 돼요`, "따진다", () => { tick5(s); seen[ev.id] = "blame"; adjust(n, p.id, -6);
        if (other) adjust(n, other.id, -10);
        s.say("npc", tone(n) === "warm" || tone(n) === "shy" ? "…알아요. 저도 제가 싫어요." : "당신이 무슨 상관이에요?"); toMenu(w, s); }, "heart"));
    return out;
  }
  /** 몰래 한 데이트: 나에게든 상대에게든 연인 · 짝이 따로 있으면 본 사람이 있을 수 있다 */
  function playerCheat(w, n) {
    const p = w.player, mate = (x) => w.npcs[x.lover ?? x.spouse ?? -1], [a, b] = mate(p) && mate(p) !== n ? [p, n] : [n, p], tied = mate(a);
    if (!tied || tied === b) return null;
    const eyes = w.residents(n.town, true).filter((x) => x.id !== n.id && x.id !== p.id && x.alive && isAdult(x) && x.controller !== "player");
    if (!eyes.length || w.rng.next() > 0.35) return null;
    const by = w.rng.choice(eyes);
    return w.record("cheat", `${jo(a.name, "이/가")} ${tied.name} 몰래 ${jo(b.name, "과/와")} 만나는 것을 ${jo(by.name, "이/가")} 보았다`, { actor: a.id, target: tied.id, town: n.town, imp: 3, sent: -4, wr: 0.45, notify: [by.id], data: { with: b.id, by: by.id } });
  }
  /** 날마다: 거짓말이 들키나, 삼각관계가 드러나나, 덮어 준 바람이 드러나나 (막지 않고 확률로만) */
  function loveTick(w) {
    const e = EX(w), p = w.player; if (!p) return;
    riteWatch(w);
    if (e.loveDay === w.day) return; e.loveDay = w.day;
    const ms = (e.missions || []).filter((m) => m.type === "match");
    for (const m of ms) {
      const a = w.npcs[m.a], b = w.npcs[m.b]; if (!a || !b || !a.alive || !b.alive) continue;
      for (const l of m.lies || []) {
        if (l.found || w.day - l.day > 90) continue;
        const talk = Math.max(0, Math.min(opinion(a, b.id), opinion(b, a.id))) / 100, big = { praise: 0.02, read: 0.01, rewrite: 0.03, steal: 0.03, hide: 0.02 }[l.kind] || 0.02;
        if (w.rng.next() < 0.01 + big + talk * 0.05) lieFound(w, m, l);
      }
      if (m.over !== undefined && !m.overSeen && m.done && w.npcs[m.over] && a.lover === b.id) { m.overSeen = true; adjust(w.npcs[m.over], p.id, -25); }   // 내 짝사랑 상대를 남과 이어 줬다
    }
    const open = ms.filter((m) => !m.done);
    for (const m of open) for (const k of open) {
      if (m === k || m.b !== k.b || m.a === k.a || m.tri || k.tri) continue;
      const a1 = w.npcs[m.a], a2 = w.npcs[k.a]; if (!a1 || !a2) continue;
      if (w.rng.next() < 0.05 + (opinion(a1, a2.id) >= 20 ? 0.1 : 0)) { m.tri = k.tri = true; adjust(a1, p.id, -15); adjust(a2, p.id, -15); G.log(w, `${a1.name}: “저도 ${a2.name}도 돕고 계셨네요. 서운해요.”`, "bad", "mail:red"); }
    }
    for (const mt of e.matched || []) {   // 031 이어 준 부부의 첫 아이 소식
      const a = w.npcs[mt.a], b = w.npcs[mt.b]; if (mt.babyNote || !a || !b || a.spouse !== b.id) continue;
      const kid = (a.children || []).map((id) => w.npcs[id]).find((k) => k && k.parents.includes(b.id) && (k.age_days ?? 0) < 30);
      if (kid) { mt.babyNote = w.day; G.log(w, `편지가 왔다: ${jo(a.name, "과/와")} ${b.name}에게 아이가 생겼어요. 이름은 ${kid.name}. 다 당신 덕이에요.`, "mail:green"); }
    }
    for (const [id, c] of Object.entries(e.covered || {})) {
      const hurt = w.npcs[c.hurt]; if (!hurt || c.found) continue;
      if (hurt.known.has(+id)) { c.found = w.day; adjust(hurt, p.id, -10); }
    }
  }
  /** 031 이어 준 짝의 혼례: 날을 잡으면 알리고(멀면 편지), 그 시간 그 마을에 있으면 하객, 끝나면 중매 사례금 */
  function riteWatch(w) {
    const e = EX(w), p = w.player, mt = e.matched || [], h = G.hour(w);
    for (const R of w.rites || []) {
      if (R.kind !== "wedding") continue;
      const pair = mt.find((x) => (x.a === R.a && x.b === R.b) || (x.a === R.b && x.b === R.a));
      if (!pair) continue;
      const a = w.npcs[R.a], b = w.npcs[R.b];
      if (R.by === undefined && R.state === "planned") { R.by = p.id; G.log(w, `${p.town === R.town ? "" : "편지가 왔다: "}${jo(a.name, "과/와")} ${b.name}의 혼례 · ${R.day - w.day}일 뒤 ${R.hour}시 ${w.towns[R.town].name}. 꼭 와 달래요.`, "good"); }
      if (R.state === "planned" && R.day === w.day && h >= R.hour && h < R.hour + 3 && p.town === R.town && !p.trip) R.me = true;
      if (R.state === "done" && e.matchmaker && !R.paid && R.by === p.id) {
        R.paid = true; let fee = 0;
        for (const x of [a, b]) { const v = Math.min(Math.floor(x.gold || 0), 6); x.gold -= v; fee += v; }
        if (fee) handTo(w, fee, { from: a.id, why: "fee" });
      }
    }
  }
  function lieFound(w, m, l) {
    const p = w.player, a = w.npcs[m.a], b = w.npcs[m.b]; l.found = w.day;
    adjust(a, p.id, -12); adjust(b, p.id, -12);
    const what = { praise: "부풀려 말한", read: "편지를 몰래 읽은", rewrite: "편지를 고쳐 쓴", steal: "편지를 가로챈", hide: "사실을 숨긴" }[l.kind] || "거짓말을 한";
    return w.record("lie_found", `${jo(p.name, "이/가")} ${jo(a.name, "과/와")} ${b.name} 사이에서 ${what} 것이 들통났다`, { actor: p.id, target: a.id, town: a.town, imp: 3, sent: -3, wr: 0.4, notify: [a.id, b.id], data: { b: b.id, kind: l.kind } });
  }
  function matchTick(w) {
    const e = EX(w); if (!e.missions) return;
    for (const m of e.missions) {
      if (m.done || m.type !== "match") continue;
      const a = w.npcs[m.a], b = w.npcs[m.b];
      if (!a || !b || !a.alive || !b.alive) { matchEnd(w, m, false, null); continue; }
      if (a.lover === b.id) { matchEnd(w, m, true, `${a.name}: 기다리다 못해 그냥 말해 버렸어요! 잘 됐어요.`); continue; }
      if (b.lover !== null && b.lover !== undefined && b.lover !== a.id) { matchEnd(w, m, false, `${a.name}: ${jo(b.name, "이/가")} 다른 사람이랑 사귄대요…`); continue; }
      if (w.events.some((x) => x && x.kind === "rejected" && x.actor === a.id && x.target === b.id && x.day >= m.day && !(m.plan && m.plan.done))) { matchEnd(w, m, false, `${a.name}: 기다리다 못해 그냥 말해 버렸어요. …안 됐어요.`); continue; }
      if (m.maybe && w.day >= m.maybe.due) { m.maybe = null; matchResolve(w, m, true); continue; }
      if (m.plan && !m.plan.done && (w.day > m.plan.day || G.hour(w) >= m.plan.hour)) { m.plan.done = true; matchResolve(w, m, false); }
    }
  }
  // ---- 갈등
  function wrongsBy(w, n) {
    const p = w.player, e = EX(w);
    e.confronted = e.confronted || {};
    for (let i = w.journal.length - 1; i >= 0; i--) {
      const j = w.journal[i], ev = w.events[j.e];
      if (!ev || ev.actor !== n.id || ev.target !== p.id || ev.sent >= 0 || e.confronted[ev.id] || w.day - ev.day > 90) continue;
      return ev;
    }
    return null;
  }
  function conflictMenu(w, s, wrong) {
    const p = w.player, n = w.npcs[s.nid], tn = tone(n), e = EX(w);
    const opts = [];
    if (wrong) opts.push(O(`"${wrong.text}" 왜 그랬어요?`, "따진다", () => {
      tick5(s); e.confronted[wrong.id] = 1;
      s.say("me", "그때 일, 왜 그랬어요?");
      if (tn === "warm" || tn === "shy") {
        s.say("npc", pick(w, ["…정말 미안해요. 그땐 제정신이 아니었어요.", "할 말이 없어요… 미안해요."]));
        s.options = [O("용서할게요", "", () => { adjust(n, p.id, 15); adjust(p, n.id, 15); w.record("forgive", `${jo(p.name, "은/는")} 사과한 ${jo(n.name, "을/를")} 용서했다`, { actor: p.id, target: n.id, town: n.town, imp: 4, sent: 6, cause: wrong.id, wr: 0.3 }); s.say("npc", "고마워요… 정말로."); toMenu(w, s); }),
          O("말로만 사과하면 다예요?", "보상을 요구한다", () => { const g = Math.min(Math.floor(n.gold), 15); n.gold -= g; p.gold += g; adjust(n, p.id, -3); s.say("npc", g ? `…여기 ${g}닢이요. 이걸로 봐줘요.` : "드릴 게 없어요… 정말 미안해요."); toMenu(w, s); }),
          back(w, s)];
      } else if (tn === "greedy") {
        s.say("npc", "에이, 지난 일 가지고. 금화 10닢이면 되겠죠? 깔끔하게 끝냅시다.");
        s.options = [O("받고 끝낸다", "", () => { const g = Math.min(10, Math.floor(n.gold)); n.gold -= g; p.gold += g; s.say("npc", "거래 성립."); toMenu(w, s); }), O("돈으로 될 일이 아니에요!", "", () => { adjust(n, p.id, -6); s.say("npc", "그럼 뭘 원하는데요?"); toMenu(w, s); }), back(w, s)];
      } else {
        s.say("npc", pick(w, ["그래서 뭐? 할 말 있어?", "그걸 아직도 담아 두고 있었어?", "내가 왜 그랬을 것 같은데?"]));
        s.options = [
          O("사과해!", "강하게 밀어붙인다", () => { if (w.rng.next() < 0.25 + p.fame * 0.02) { adjust(n, p.id, 8); s.say("npc", "…알았어, 미안하다. 됐지?"); } else { adjust(n, p.id, -6); s.say("npc", "웃기지 마."); } toMenu(w, s); }),
          O("한판 붙자", "정정당당한 결투 (범죄가 아니다)", () => duel(w, s)),
          O("물러선다", "", () => { s.say("npc", "흥."); toMenu(w, s); })];
      }
    }));
    opts.push(O("돈 내놔", "위협한다 (범죄)", () => {
      tick5(s); s.say("me", "가진 돈 다 내놔. 험한 꼴 보기 싫으면.");
      if (n.traits.bravery < 0.4) { const g = Math.min(Math.floor(n.gold), 20); n.gold -= g; p.gold += g; s.say("npc", "히익… 여, 여기요!"); G.crime(w, "extort", n, 1, `${jo(p.name, "이/가")} ${jo(n.name, "을/를")} 협박해 금화 ${g}닢을 빼앗았다`); s.over = true; }
      else { s.say("npc", "뭐? 이게 미쳤나!"); const k = G.walkers.get(n.id); if (k) k.fight = true; adjust(n, p.id, -20); s.over = true; }
    }, "harm"));
    opts.push(O("모욕한다", "", () => {
      tick5(s); s.say("me", pick(w, ["넌 정말 쓸모없는 인간이야.", "얼굴 보기도 싫어.", `${JOBS[n.job].name} 주제에.`]));
      w.record("insult", `${jo(p.name, "이/가")} ${jo(n.name, "을/를")} 모욕했다`, { actor: p.id, target: n.id, town: n.town, imp: 3, sent: -8, wr: 0.3 });
      if (n.traits.bravery > 0.6 && w.rng.next() < 0.5) { s.say("npc", "말 다 했어? 이리 와!"); const k = G.walkers.get(n.id); if (k) k.fight = true; s.over = true; }
      else { s.say("npc", pick(w, ["…너무하네요.", "두고 봐요.", "…"])); toMenu(w, s); }
    }, "harm"));
    opts.push(back(w, s));
    s.options = opts;
  }
  function duel(w, s) {
    s.say("npc", pick(w, ["좋아, 나와.", "말은 필요 없지. 밖으로 나와."]));
    s.bout = { why: "duel" }; s.options = []; s.over = true;   /* 대화가 끝나면 문밖에서 일대일 (endTalk → game.js startBout) */
  }
  function confrontByNPC(w, s, n) {
    const p = w.player, og = n.goal ? w.events[n.goal.origin] : null;
    s.say("npc", pick(w, ["드디어 만났군.", "너, 거기 서.", "기다리고 있었다."]) + (og ? ` ${speak(w, n, og.text, "remind")}… 잊었다고 생각했어?` : ""));
    if (og) w.remember(p, og, false, n.id);
    s.options = [
      O("미안해요. 정말 잘못했어요", "진심으로 사과한다", () => {
        s.say("me", "그 일은… 정말 미안해요.");
        adjust(n, p.id, 10 + n.traits.kindness * 25);
        if (opinion(n, p.id) > -25) { n.goal = null; w.record("forgive", `${jo(n.name, "은/는")} 사과를 받아들이고 ${jo(p.name, "을/를")} 용서했다`, { actor: n.id, target: p.id, town: n.town, imp: 5, sent: 3, wr: 0.3 }); s.say("npc", "…그 말을 기다렸어. 이번만이야."); toMenu(w, s); }
        else { s.say("npc", "사과로 될 일이 아니야!"); s.options = [O("싸울 수밖에 없나", "결투", () => duel(w, s)), O("도망친다", "", () => { s.over = true; })]; }
      }),
      O("덤벼", "결투", () => duel(w, s)),
      O("도망친다", "", () => { s.say("npc", "도망쳐 봐야 소용없어!"); s.over = true; })];
  }
  function endTalk(w, s) { if (s.pend) { const f = s.pend; s.pend = null; f(); } if (s.bout) { const b = s.bout; s.bout = null; if (!G.startBout(w, w.npcs[s.nid], b).ok) boutDice(w, w.npcs[s.nid], b); } if (s.mins) { if (opinion(w.player, s.nid) > -20) A.lift(w.player, 0.1 * s.mins / 60); G.spend(w, s.mins, Math.round(s.mins / 15)); } }

  // ================================================================ 관계
  function attitudeWord(op) { return op >= 60 ? "깊이 아낀다" : op >= 25 ? "호감이 있다" : op > -25 ? "무덤덤하다" : op > -60 ? "껄끄럽다" : "적대한다"; }
  function relTag(p, x) {
    if (p.spouse === x.id) return "배우자";
    if (p.lover === x.id) return "연인";
    if (p.parents.includes(x.id)) return "부모";
    if (p.children.includes(x.id)) return "자녀";
    if (p.parents.some((q) => x.parents.includes(q))) return "형제";
    if (p.goal && p.goal.target === x.id) return "원수";
    if (x.goal && x.goal.target === p.id && p.known.has(x.goal.vow)) return "나를 노림";
    const op = opinion(p, x.id);
    return op >= 50 ? "친구" : op <= -50 ? "앙숙" : "";
  }
  function familyList(w, n) {
    const L = [];
    const add = (rel, id) => { const x = w.npcs[id]; if (x) L.push({ rel, x }); };
    for (const id of n.parents) add("부모", id);
    if (n.spouse !== null) add("배우자", n.spouse);
    if (n.lover !== null) add("연인", n.lover);
    { const c = w.player && n.id !== w.player.id ? crushSeen(w, n.id) : null; if (c) add(c.sure ? "짝사랑" : "짝사랑인 듯", c.to); }   // 028: 알게 된 짝사랑
    for (const id of n.children) add("자녀", id);
    for (const x of w.npcs) if (x.id !== n.id && n.parents.length && n.parents.some((q) => x.parents.includes(q))) L.push({ rel: "형제", x });
    return L;
  }
  function relGraph(w, limit = 14) {
    const p = w.player;
    const ids = new Set(familyList(w, p).filter((f) => f.x.alive).map((f) => f.x.id));
    const scored = w.npcs.filter((x) => x.id !== p.id && x.alive && (EX(w).met || {})[x.id] !== undefined && (Math.abs(opinion(p, x.id)) >= 8 || Math.abs(opinion(x, p.id)) >= 15))
      .sort((a, b) => Math.max(Math.abs(opinion(p, b.id)), Math.abs(opinion(b, p.id))) - Math.max(Math.abs(opinion(p, a.id)), Math.abs(opinion(a, p.id))));
    for (const x of scored) { if (ids.size >= limit) break; ids.add(x.id); }
    const nodes = [...ids].map((id) => w.npcs[id]).map((x) => ({ id: x.id, name: x.name, mine: opinion(p, x.id), theirs: opinion(x, p.id), tag: relTag(p, x) }));
    const edges = [];
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = w.npcs[nodes[i].id], b = w.npcs[nodes[j].id], v = (opinion(a, b.id) + opinion(b, a.id)) / 2;
      const link = a.spouse === b.id || a.lover === b.id || family(a).has(b.id);
      if (Math.abs(v) >= 45 || link) edges.push({ a: a.id, b: b.id, v, tag: a.spouse === b.id ? "부부" : a.lover === b.id ? "연인" : family(a).has(b.id) ? "가족" : "" });
    }
    return { nodes, edges };
  }
  function reasons(w, xid, n = 8) {
    const seen = new Set(), out = [];
    for (let i = w.journal.length - 1; i >= 0; i--) {
      const j = w.journal[i], e = w.events[j.e];
      if (!e || seen.has(e.id) || (e.actor !== xid && e.target !== xid)) continue;
      seen.add(e.id); out.push({ e, j });
    }
    return out.sort((a, b) => b.e.imp - a.e.imp || b.e.day - a.e.day).slice(0, n);
  }

  A.handTo = handTo;
  const Story = { firstWord, guideBack, buyGoal, speak, probeStart, probeNext, suspects, clueLines, marksOf, probeDawn, handTo, today, owe, owed, aided, afterLife, dreamDawn, DREAM_PATHS, foes, herald, natureOf, mindTold, moodOf, mindDawn, openTopic, onFair, feastWord, metAp, meetTalk, meetEnd, fishMate, onCatch, onBandits, boardIdeas, parley, boutEnd, roadPick, roadTalk, roadGone, rideMeet, comersDawn, ROAD_NAME, later, THREADS, threadDawn, threadTick, giveUp, settle, worldLines, dropSupply, supplyTick, engage, giveGift, spousePair, pref, matchThanks, matchedLines, riteWatch, REP_TITLE, crossMenu, cheatOpts, playerCheat, loveTick, lieFound, crushOptions, crushOf, crushSeen, noteCrush, howTopics, crushAsk, matchMenu, matchProbe, matchPraise, matchMeet, matchLetter, matchPlan, matchResolve, matchTick, matchEnd, trialWork, favorWorks, chooseFirstJob, firstJobs, setup, onDawn, welcomePaper, knowsDream, offerBuild, gatherGoal, completeMission, afterTick, sourceText, SRC_LABEL, paperSection, resolve, checkOracle, addMission, missionTitle, missionLine, missionWhere, missionGoal, beginStory, chiefOf, ORIGINS, originFriends, takeOrigin, startsOf, earlyVisits, storyTick, storyReport, checkAppts, apptMission, arcTick, beginArc, ARC, farmChores, choreTick, CHORES, levyTick, onSkirmish, DREAM_PATHS, chooseDream, dreamTick, askDreamLater, dreamMenu, STARTS, takeBoard, deliverToBoard, refreshBoard,
    stepOf, onKill, onItem, onWork, onHitNPC, onArrest, onEnterTown, talk, toMenu, findOpt, talksOf, topicsOf, talky, valueOf, repOf, repGroups, endTalk, tone, voice, needsOf, speak, tier, attitudeWord, relTag, familyList, relGraph, reasons,
    onEpisode: null, onOpenTalk: null, onMission: null };
  root.Story = Story;
})(typeof window !== "undefined" ? window : globalThis);
