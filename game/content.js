/* 콘텐츠 팩: 세계에 새 직업·꿈·사건·아이템을 더하는 곳.
 * engine.js 다음, game.js 앞에서 불린다. 엔진 코드를 고치지 않고 이 파일(또는 이런 파일을 하나 더)만으로 세계를 넓힌다.
 *
 *   Asteria.extend({ jobs: [...], dreams: [...], worldEvents: [...], items: {...}, eventKinds: {...} })
 *
 * 직업:  id, name, income[최소,최대], entry_cost, weight(주민이 고를 확률), workplace(일터 건물 종류),
 *        color(옷 색), icon, skill{name, hint, use(api)}, likes(좋아하는 선물), ask[아이템, 개수, 대사], talk(일 이야기)
 * 꿈:    id, name, weight(n,w), init(n,w), progress(n,w,d) 0~1, bias{행동id: 배수}, text(n,w,d), done(n,w,d)
 * 사건:  id, when(w, ctx) → true면 오늘 일어남, run(w, ctx)
 */
(function (root) {
  "use strict";
  const A = root.Asteria;
  const { jo, isAdult, opinion } = A;
  const pick = (w, arr) => arr[Math.floor(w.rng.next() * arr.length)];

  /* 굶주린 산적 (docs 없음, ROADMAP): 길목에 눌러앉은 떼도 먹고살아야 한다. 마지막으로 털어 먹은 날(곳간 · 길손)부터 굶은 날을 세고,
   * 오래 굶으면(겨울엔 더 빨리) 마을로 쳐들어온다. 하루 전에 소문이 돌고, 정한 시각에 들이친다(w.raids[마을] = { day, hour }) */
  const STARVE = (w) => (w.season === "겨울" ? 6 : 10);
  /** 아직 길목에 있는 떼가 굶은 날수 {마을: 날}. 소식(bandits) 뒤 몰아내지도(bandits_beaten) 쳐들어오지도(bandit_raid) 않은 떼 */
  A.bandHunger = function (w) {
    const meal = {};
    for (const e of w.events) {
      if (!e || e.town === null || e.town === undefined || w.day - e.day > 60) continue;
      if (e.kind === "bandits") meal[e.town] = e.day;
      else if (meal[e.town] === undefined) continue;
      else if (e.kind === "bandits_beaten" || e.kind === "bandit_raid") delete meal[e.town];
      else if (e.kind === "bandits_won" || e.kind === "bandits_robbed" || e.kind === "bandits_fed") meal[e.town] = e.day;
    }
    const out = {}; for (const [t, d] of Object.entries(meal)) out[t] = w.day - d; return out;
  };
  const starving = (w) => Object.entries(A.bandHunger(w)).filter(([t, d]) => d >= STARVE(w) && w.towns[t] && !w.towns[t].fallen && !(w.raids || {})[t]).map(([t]) => w.towns[t]);
  /** 쳐들어온 산적을 마을 사람들끼리 맞는다 (내가 없을 때): 경비 · 싸움꾼 · 용감한 사람 셋이 함께 막는다 */
  A.raidResolve = function (w, tid) {
    const { maxBy, adjust, power } = A._, t = w.towns[tid];
    if (w.raids) delete w.raids[tid];
    if (!t || t.fallen) return null;
    const def = w.residents(tid, true).filter((n) => n.controller !== "player" && (A.JOBS[n.job].fighter || A.JOBS[n.job].guard || n.traits.bravery > 0.75) && n.health > 5).sort((a, b) => power(w, b) - power(w, a)).slice(0, 3);
    const hero = maxBy(def, (n) => power(w, n)), might = def.reduce((a, n) => a + power(w, n), 0) * 0.45 + w.rng.uniform(0, 6);
    if (hero && might > 16) {
      hero.fame += 3; for (const n of w.residents(tid)) adjust(n, hero.id, 5);
      return w.record("bandits_beaten", `굶주린 산적 떼가 ${t.name}에 쳐들어왔지만 ${jo(hero.name, "이/가")} 마을 사람들과 막아 냈다`, { actor: hero.id, town: tid, imp: 6, wr: 0.9 });
    }
    t.food *= 0.7; const g = Math.round((t.treasury || 0) * 0.2); t.treasury -= g; A.outsideOf(w).gold += g;   /* 돈은 사라지지 않고 바깥으로 */
    if (hero) hero.health = Math.max(1, hero.health - 4);
    return w.record("bandit_raid", `굶주린 산적 떼가 ${t.name}에 쳐들어와 곳간을 털어 갔다`, { town: tid, target: hero ? hero.id : null, imp: 6, wr: 0.8 });
  };

  /** 주민이 목수에게 맡길 공사 하나를 정한다: 돈이 넉넉하면 집을 넓히고, 아니면 지붕이나 벽을 바꾼다 */
  A.buildJob = function (w, n) {
    const G = root.Game, { town, hid } = G.houseOfNpc(n), S = A.CONTENT.styles;
    if (!hid) return null;
    if (n.gold > 160 && G) {
      const opts = G.houseExpandOptions(w, town, hid);
      if (opts.length) { const mod = w.rng.choice(opts), fee = Math.round(w.rng.uniform(90, 140)); return { kind: "expand", mod, town, hid, fee, needs: { wood: 12, stone: 6 }, work: 8, desc: `집을 ${mod.name} 넓히기` }; }
    }
    const kind = w.rng.choice(["roof", "wall"]), cur = (G.houseAsset(w, town, hid) || {}).style || {};
    const style = w.rng.choice(Object.keys(S[kind]).filter((k) => k !== cur[kind])); // 지금과 다른 것으로
    if (!style) return null;
    return { kind, style, town, hid, fee: Math.round(w.rng.uniform(30, 60)), needs: kind === "roof" ? { wood: 4 } : { stone: 4 }, work: 4, desc: `${kind === "roof" ? "지붕을" : "벽을"} ${jo(S[kind][style].name, "으로/로")}` };
  };

  /* 나라 깃발 · 마을 휘장 (docs/UI_TOWN_PICK.md). 세계 시드로 조합을 뽑아 세계마다 다르고, 같은 시드면 같다.
   * 나라끼리는 바탕색과 그림이 겹치지 않는다. 그림은 art/crests16.js, 여기에는 이름만 */
  A.CONTENT.crests = {
    fields: ["#34487f", "#7a2c28", "#2e643e", "#5a3a78", "#8a5a1e", "#1f5a6a", "#6a2a4a", "#3a3a42", "#a8642a", "#4a6a2a", "#2a3a5a", "#8a3a2a"],
    trims: ["#d6b45a", "#c8ccd2", "#e8dcc0", "#26180f"],
    shapes: ["swallow", "point", "fringe"],
    patterns: ["plain", "chief", "pale", "bend"],
    charges: ["crown", "hammer", "leaf", "castle", "wheat", "tower", "anvil", "tree", "star", "sun", "moon", "key", "sword", "fish", "mountain", "flower"],
    jobSigil: { farmer: "wheat", baker: "wheat", cook: "wheat", blacksmith: "anvil", builder: "hammer", guard: "sword", mercenary: "sword", adventurer: "star", alchemist: "moon", priest: "sun", doctor: "leaf", merchant: "key", jeweler: "crown", courier: "key" },
  };
  A.CONTENT.nationLines = { asteria: "길과 왕도의 나라", ironhold: "드워프의 쇠와 불", silvaren: "엘프의 오래된 숲" };
  const seedRand = (seed, key) => { let x = 2166136261 ^ (seed | 0); for (const ch of String(key)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };
  /** 나라 문장들 { 나라id: { field, trim, shape, pattern, charge } }. nids 차례대로 겹치지 않게 뽑는다 */
  A.crestsOf = function (seed, nids) {
    const C = A.CONTENT.crests, out = {}, usedF = new Set(), usedC = new Set();
    const pick = (arr, used, key) => { const free = used ? arr.filter((x) => !used.has(x)) : arr, pool = free.length ? free : arr, v = pool[Math.floor(seedRand(seed, key) * pool.length)]; if (used) used.add(v); return v; };
    for (const id of [...nids].sort()) {
      const field = pick(C.fields, usedF, id + ":f"), n = parseInt(field.slice(1), 16); C.fields.forEach((f) => { if (A.nearHue(f, field)) usedF.add(f); });   /* 깃발은 멀리서 빛깔로 알아본다: 비슷한 색은 함께 쓰지 않는다 */
      const lum = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
      out[id] = { field, trim: pick(lum > 0.36 ? C.trims : C.trims.slice(0, 3), null, id + ":t"),   /* 검은 그림은 밝은 바탕에만 */ shape: pick(C.shapes, null, id + ":s"), pattern: pick(C.patterns, null, id + ":p"), charge: pick(C.charges, usedC, id + ":c") };
    }
    return out;
  };
  A.nearHue = (a, b) => { const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = v(a), y = v(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 60; };
  /** 이 세계 어느 나라의 문장. 처음부터 있던 나라들은 시작 화면의 깃발 그대로, 뒤에 세운 나라는 그들과 겹치지 않는 빛깔로 */
  A.crestIn = function (w, nid) {
    const old = Object.values(w.nations).filter((n) => !n.since).map((n) => n.id), base = A.crestsOf(w.seed, old); if (base[nid]) return base[nid];
    const c = A.crestsOf(w.seed, [nid])[nid], clash = (f) => Object.values(base).some((x) => A.nearHue(x.field, f)); return clash(c.field) ? { ...c, field: A.CONTENT.crests.fields.find((f) => !clash(f)) || c.field } : c;
  };
  /** 마을 휘장 그림: 마을 정의의 sigils 가운데 시드로 하나, 없으면(세계에서 세운 마을) 가장 많은 일로 */
  A.sigilOf = function (seed, town) {
    const C = A.CONTENT.crests, def = A.CONTENT.towns.find((x) => x.id === town.id) || {}, pool = def.sigils || town.sigils;
    if (pool && pool.length) return pool[Math.floor(seedRand(seed, town.id + ":g") * pool.length)];
    const j = Object.entries(town.job_bias || {}).sort((a, b) => b[1] - a[1])[0];
    return (j && C.jobSigil[j[0]]) || C.charges[Math.floor(seedRand(seed, town.id + ":g") * C.charges.length)];
  };
  /* 이름 주사위: 꾸밈말 + 이름말 + 두 자리 수 (예: 달빛여우27). 말을 더하면 그대로 늘어난다 */
  A.CONTENT.nick = {
    a: ["달빛", "햇살", "바람", "새벽", "노을", "이슬", "별빛", "숲속", "들꽃", "푸른", "작은", "조용한", "느린", "빠른", "졸린", "용감한", "수줍은", "반짝", "포근", "하얀", "검은", "붉은", "은빛", "금빛", "봄날", "여름", "가을", "겨울", "꿈꾸는", "떠도는"],
    b: ["여우", "토끼", "고양이", "늑대", "참새", "부엉이", "다람쥐", "곰", "사슴", "고래", "나비", "개구리", "두더지", "수달", "까치", "제비", "나무", "버섯", "도토리", "조약돌", "구름", "빗방울", "등불", "연필", "빵", "사과", "호박", "모자", "방울", "열쇠"],
  };
  A.extend({
    // ------------------------------------------------------------ 새 직업: 요리사
    jobs: [
      // 일손: 새로 온 사람이 아직 제 일을 정하기 전. 여러 일을 거들어 보고 고른다 (주민은 갖지 않는다, 직업 목록에도 나오지 않는다)
      { id: "hand", name: "일꾼", opens: 6.5, hidden: true, income: [0.8, 2.2], entry_cost: 0, weight: 0, start_text: "마을에서 일을 시작했다", color: "#9a8a70", icon: "🧺", workplace: "guild", teaches: [],
        talk: "남의 일터에서 배우는 게 제일 빨라요.", says: ["언젠가는 제 가게를 열 거예요.", "시키는 일만 해도 하루가 다 가요."] },
      /* 재봉사 (docs/TAILOR.md): 마을마다 재봉 가게에 하나. 도안 그리기는 재봉사만 한다. 아니면 돈을 내고 제작을 맡긴다 */
      /* 목동 (docs/RANCH.md 7): 공동 우리가 있는 마을마다 하나. 가축을 먹이고 거두며, 농부처럼 마을 곳간을 채우되 철을 타지 않는다 */
      { id: "herder", name: "목동", opens: 5, income: [1.2, 3], food: 2, entry_cost: 10, weight: 0, start_text: "목동이 되었다", color: "#7a8a4a", icon: "🐑", workplace: "ranch", own: "plot",   /* 빌리는 일터는 밭: 우리로 고쳐 제 가축을 기른다 (docs/RANCH.md 8) */
        look: { hat: "felt" }, skill: { name: "가축 부르기", hint: "공동 우리의 가축을 돌본다" }, exp: [["care", "beast"], ["nature", "beast"]],
        likes: "fiber", ask: ["fiber", 6, "여물로 쓸 풀섬유가 모자라요."], says: ["소는 서두르는 사람을 싫어해요. 천천히 걸어 보세요.", "젖 짜는 손은 따뜻해야 해요. 겨울엔 입김부터 불죠."], talk: "누렁이는 아침마다 제 발소리를 먼저 알아요. 문만 잘 닫아 주세요.", teaches: ["husbandry"] },
      { id: "tailor", name: "재봉사", income: [1.8, 4], entry_cost: 40, weight: 0, start_text: "재봉 가게를 열었다", color: "#9a7ac0", icon: "🧵", workplace: "tailor",
        look: { apron: "#8a6aa8" }, skill: { name: "도안 그리기", hint: "재봉 가게 베틀 앞에서 기본 옷에 무늬를 그린다" },
        likes: "yarn", ask: ["yarn", 2, "털실이 모자라요. 겨울 옷을 지어야 해요."], says: ["옷을 보면 무슨 일을 하는 사람인지 다 보여요.", "소매는 늘 일하는 팔에 맞춰요."], talk: "바늘 끝만 보다 보니 눈이 침침해요. 그래도 새 무늬가 떠오르면 잠이 안 와요.", teaches: ["weaving"] },
      { id: "cook", name: "요리사", opens: 10, income: [1.8, 4.5], entry_cost: 30, weight: 0.8, start_text: "작은 식당을 차렸다",
        color: "#d9534f", icon: "🍳", workplace: "tavern",
        skill: { name: "특선 요리", hint: "음식 재료 2개로 특선 요리를 만든다. 사람에게 쓰면 대접한다",
          use(api) {
            const { w, p, npc, inv, ITEMS, take, give, out } = api;
            if (npc) {
              if (!take("dish", 1)) return "대접할 특선 요리가 없다. 먼저 요리를 만들어야 한다.";
              api.adjust(npc, p.id, 12); npc.hunger = 0;
              w.record("feast", `${jo(p.name, "이/가")} ${npc.name}에게 손수 만든 요리를 대접했다`, { actor: p.id, target: npc.id, town: p.town, imp: 2, sent: 4, wr: 0.3 });
              return out(`${jo(npc.name, "이/가")} 한 입 먹더니 눈을 동그랗게 떴다. "이거 정말 맛있어요!"`, 15, 3);
            }
            const raw = Object.keys(inv).filter((id) => ITEMS[id] && ITEMS[id].food && !ITEMS[id].tool && id !== "dish" && id !== "meal")
              .sort((a, b) => (a === "bread") - (b === "bread") || (ITEMS[a].sell || 0) - (ITEMS[b].sell || 0));
            const total = raw.reduce((s, id) => s + inv[id], 0);
            if (total < 2) return "음식 재료 2개가 필요하다.";
            let need = 2; const used = [];
            for (const id of raw) { while (need > 0 && inv[id] > 0) { take(id, 1); used.push(ITEMS[id].name); need--; } }
            give("dish", 1);
            return out(`${jo([...new Set(used)].join("·"), "으로/로")} 김이 모락모락 나는 특선 요리를 만들었다.`, 40, 6);
          } },
        likes: "dish", ask: ["milk", 2, "우유가 떨어졌어요. 스튜에 넣어야 하는데."],   /* 목축 (docs/RANCH.md 6): 예전엔 버섯 4 */
        says: ["간은 마지막에 봐요. 서두르면 짜지거든요.", "빈 그릇이 돌아오면 그날 일은 잘된 거예요."], talk: { 봄: "봄나물이 올라오면 국물이 달라져요. 손님들이 금방 알아채요.", 여름: "더울 땐 시원한 걸 찾죠. 딸기를 얹은 디저트가 잘 나가요.", 가을: "가을은 요리사의 계절이에요. 호박 수프 냄새 맡아 봤어요?", 겨울: "추운 날엔 다들 스튜를 찾아요. 고기가 늘 모자라요." } },
      // 옛 직업이 가르칠 수 있는 지식 (같은 id면 기존 정의에 덧붙는다)
      { id: "farmer", teaches: ["farming", "farming_tools", "weaving"] }, { id: "blacksmith", teaches: ["farming_tools", "woodwork", "smithing"] },
      // 일에서 쌓이는 경험 [분야, 대상] — 깊어지면 그 분야 × 대상의 새 지식이 이 세계에 생긴다 (engine experienceBirth)
      { id: "farmer", exp: [["nature", "grain"], ["body", "soil"]] }, { id: "blacksmith", exp: [["heat", "iron"], ["craft", "iron"]] }, { id: "baker", exp: [["heat", "grain"], ["art", "bread"]] },
      { id: "merchant", exp: [["social", "trade"], ["knowledge", "road"]] }, { id: "guard", exp: [["body", "battle"], ["social", "law"]] }, { id: "adventurer", exp: [["body", "beast"], ["knowledge", "ruin"], ["magic", "relic"]] },
      { id: "alchemist", exp: [["nature", "herb"], ["magic", "potion"], ["knowledge", "herb"]] }, { id: "priest", exp: [["magic", "light"], ["care", "heart"], ["knowledge", "star"]] },
      { id: "cook", exp: [["heat", "meat"], ["care", "food"], ["art", "food"]] }, { id: "builder", exp: [["craft", "wood"], ["art", "house"]] }, { id: "courier", exp: [["knowledge", "road"], ["social", "news"]] },
      { id: "doctor", exp: [["care", "body"], ["knowledge", "body"]] }, { id: "mercenary", exp: [["body", "battle"], ["body", "beast"]] },
      { id: "guard", teaches: ["battle"] }, { id: "adventurer", teaches: ["battle", "wayfind"] }, { id: "matchmaker", teaches: ["speech"] },
      { id: "merchant", teaches: ["speech", "weaving", "letters"] }, { id: "alchemist", teaches: ["herbal", "letters"] }, { id: "priest", teaches: ["herbal", "letters"] }, { id: "baker", teaches: ["baking"] }, { id: "cook", teaches: ["cooking"] },
      // ---------------------------------------------------------- 수요가 생기면 나타나는 직업 (emerge). 누가 언제 처음 시작하느냐는 세계마다 다르다
      { id: "builder", teaches: ["woodwork"], needKnow: "woodwork", name: "목수", opens: 7, income: [2.0, 5.0], entry_cost: 30, weight: 0.7, color: "#a0703a", icon: "🔨", workplace: "guild", look: { hat: "cap", apron: "#7a5230" },
        emerge: { demand: (w) => ((w.founded || []).length >= 1 ? 1 : 0) + A.recent(w, ["marriage"], 120) / 6 + w.alive().filter((n) => n.gold > 150).length / 12, know: "woodwork",
          text: (n, w, old) => (w.founded || []).length ? `새 나라에 지을 집이 모자라자, ${old} 일을 하던 ${jo(n.name, "이/가")} 망치를 들었다. 사람들은 처음으로 ${jo(n.name, "을/를")} ‘목수’라 불렀다` : `결혼하는 사람이 늘어 집이 모자라자, ${old} 일을 하던 ${jo(n.name, "이/가")} 처음으로 집 짓는 일을 시작했다. 사람들은 ${jo(n.name, "을/를")} ‘목수’라 불렀다` },
        skill: { name: "손보기", hint: "집주인에게 쓰면 낡은 집을 고치기 시작한다",
          use(api) { const { w, npc, out } = api; return npc ? out(root.Game.startFor(w, npc, "fix_house"), 0, 0) : "고칠 집의 주인에게 써야 한다."; } },
        likes: "wood", ask: ["wood", 6, "지붕을 고쳐야 하는데 나무가 모자라요."],
        says: ["집은 지붕보다 바닥이에요. 바닥이 기울면 다 기울어요.", "제가 지은 집 앞을 지날 땐 꼭 한 번 쳐다봐요."], talk: "요즘은 짓겠다는 집이 끝도 없어요. 좋은 나무만 있으면 뭐든 지어 드리죠." },
      { id: "courier", teaches: ["wayfind"], name: "우편배달부", opens: 6, income: [1.5, 3.5], entry_cost: 10, weight: 0.5, color: "#3a7a5a", icon: "✉️", workplace: "inn", look: { hat: "cap" },
        emerge: { demand: (w) => A.recent(w, ["travel"], 60) / 16 + (Object.keys(w.towns).length >= 8 ? 1 : 0),
          text: (n, w, old) => `마을을 떠나 흩어져 사는 사람이 늘자, ${jo(n.name, "이/가")} 편지를 모아 마을 사이를 오가기 시작했다. 이 세계 최초의 우편배달부다` },
        likes: "bread", ask: ["bread", 2, "먼 길을 가는데 먹을 게 없네요."],
        says: ["편지 속은 몰라도 받는 얼굴만 보면 알아요.", "신발이 한 계절을 못 버텨요."], talk: "어느 마을에 누가 이사 갔는지는 제가 제일 잘 알아요." },
      { id: "mercenary", teaches: ["battle"], name: "용병", income: [0.5, 8.0], entry_cost: 0, weight: 0.5, fighter: true, risk: 0.01, color: "#5a4a6a", icon: "⚔️", workplace: "tavern", look: { hat: "bandana" },
        emerge: { demand: (w) => A.recent(w, ["bandits", "raid"], 240) / 3, fit: (n) => n.traits.bravery > 0.5,
          text: (n, w, old) => `${w.war.active ? "산적과 마왕군이" : "산적이"} 잦아지자, ${jo(n.name, "이/가")} 돈을 받고 마을을 지켜 주겠다며 칼을 팔기 시작했다. 사람들은 ${jo(n.name, "을/를")} ‘용병’이라 불렀다` },
        likes: "meat", ask: ["hide", 2, "갑옷을 덧댈 가죽이 필요해."], says: ["칼을 안 뽑고 끝나는 날이 제일 남는 장사예요.", "싸움 얘기는 술값을 내면 해 줄게요."], talk: "돈만 주면 지켜 주지. 산적이든 늑대든." },
      { id: "doctor", name: "의사", opens: 8, income: [3.0, 6.0], entry_cost: 60, weight: 0.4, healer: true, color: "#e8f0f0", icon: "🩺", workplace: "temple", look: { hat: "cap", trim: "#c04040" },
        needKnow: "medicine", emerge: { demand: (w) => A.recent(w, ["plague"], 360) + (w.alive().some((n) => A.knows(n, "medicine")) ? 1 : 0), know: "medicine", fit: (n) => n.traits.kindness > 0.4,
          text: (n, w, old) => `‘의술’을 익힌 ${jo(n.name, "이/가")} 기도만으로는 사람을 살릴 수 없다며, 병을 고치는 ‘의사’의 길을 처음 열었다` }, teaches: ["medicine", "herbal"],
        likes: "herb", ask: ["herb", 5, "약을 지을 약초가 모자라요."], says: ["아프기 전에 오는 사람은 없어요. 그게 제일 답답하죠.", "손부터 씻어요. 그것만 해도 반은 살아요."], talk: "병은 신의 벌이 아니에요. 원인이 있어요." },
    ],
    items: {
      dish: { name: "특선 요리", icon: "🥘", food: 6, energy: 35, sell: 18 },
      // 솥에 재료를 더 넣어 나온 음식 (요리 섞기, docs/WORK_LOOP.md 7-4). 이름은 넣은 재료에서
      mushroom_stew: { name: "버섯 고기 스튜", food: 5, energy: 34, sell: 13, art: ["bowl", "#7a5a3a"] },
      potato_stew: { name: "감자 고기 스튜", food: 7, energy: 32, sell: 13, art: ["bowl", "#c08a40"] },
      herb_stew: { name: "약초 고기 스튜", food: 5, energy: 30, heal: 2, sell: 14, art: ["bowl", "#6a7a3a"] },
      spice_stew: { name: "향신료 고기 스튜", food: 5, energy: 40, sell: 20, art: ["bowl", "#b04a2a"] },
      cheese_soup: { name: "치즈 감자 수프", food: 5, energy: 32, sell: 16, art: ["bowl", "#e0c060"] },
      mushroom_soup: { name: "버섯 우유 수프", food: 4, energy: 30, sell: 14, art: ["bowl", "#c8b090"] },
      ale: { name: "밀술", sell: 6, food: 0, energy: 4, art: ["bottle", "#c89838"], hint: "주점에서 즐겨 마시는 술" },
      // 물고기 (docs/DIVERSITY.md 8장). fish: w 흔한 정도 · s 철(없으면 1, 빠진 철은 0.25) · env 땅의 기운 · night/rain 배수 · cm 크기 · pull 힘 · nib 건드리는 횟수 · win 챌 수 있는 시간(초) · moves 버티는 버릇(run 내달리기 · leap 뛰기 · dig 바닥에 박히기)
      crucian: { name: "붕어", food: 1, energy: 5, sell: 4, art: ["fish", "#b89a50"], fish: { w: 3, cm: [10, 32], pull: 0.15, nib: 2, win: 0.75, moves: { run: 3, dig: 1 } }, hint: "어느 물에서나 잡힌다" },
      smelt: { name: "빙어", food: 1, energy: 4, sell: 2, art: ["fish", "#a8c0cc"], fish: { w: 4, s: { 겨울: 1.6, 봄: 0.1, 여름: 0, 가을: 0.1 }, cm: [7, 16], pull: 0.08, nib: 1, win: 0.6, moves: { run: 1 }, thin: true }, hint: "겨울에만 무리 지어 다닌다" },
      carp: { name: "잉어", food: 3, energy: 8, sell: 12, art: ["fish", "#c08030"], fish: { w: 1.6, cm: [28, 95], pull: 0.55, nib: 3, win: 0.7, moves: { run: 4, dig: 2, leap: 1 } }, hint: "의심이 많고 힘이 세다" },
      trout: { name: "송어", food: 2, energy: 8, sell: 9, art: ["fish", "#8a98a0"], fish: { w: 2.2, s: { 봄: 1.5, 여름: 0.5, 가을: 1.5, 겨울: 0.6 }, env: { frost: 2, wood: 1.5 }, cm: [22, 62], pull: 0.45, nib: 1, win: 0.5, moves: { run: 3, leap: 4 } }, hint: "찬물을 좋아하고 점프를 잘한다" },
      catfish: { name: "메기", food: 3, energy: 9, sell: 10, art: ["fish", "#5a5248"], fish: { w: 1.5, s: { 봄: 0.8, 여름: 1.5, 가을: 0.8, 겨울: 0.1 }, env: { sun: 1.6 }, night: 3, cm: [35, 110], pull: 0.7, nib: 2, win: 0.85, moves: { run: 2, dig: 5 } }, hint: "밤에 활동하며 바닥으로 파고든다" },
      perch: { name: "쏘가리", food: 2, energy: 9, sell: 15, art: ["fish", "#a88a3a"], fish: { w: 0.7, s: { 봄: 1, 여름: 1.3, 가을: 1, 겨울: 0.2 }, env: { wood: 1.6 }, cm: [18, 52], pull: 0.5, nib: 1, win: 0.42, moves: { run: 4, leap: 1, dig: 2 } }, hint: "빠르게 물고 금방 뱉는다" },
      eel: { name: "뱀장어", food: 3, energy: 12, sell: 14, art: ["fish", "#3e4438"], fish: { w: 0.6, s: { 봄: 0.8, 여름: 1.4, 가을: 1, 겨울: 0.1 }, env: { shore: 2 }, night: 2, rain: 3, cm: [40, 100], pull: 0.6, nib: 2, win: 0.6, moves: { run: 2, dig: 4 }, thin: true }, hint: "비 오는 밤에 잘 잡힌다" },
      mackerel: { name: "고등어", food: 2, energy: 9, sell: 8, art: ["fish", "#3a7090"], fish: { w: 0.15, s: { 봄: 0.7, 여름: 1.2, 가을: 1.4, 겨울: 0.6 }, env: { shore: 24 }, cm: [20, 46], pull: 0.35, nib: 1, win: 0.55, moves: { run: 5 } }, hint: "바닷가 마을에서 잡힌다" },
      fish: { name: "물고기", any: "fish", sell: 5, art: ["fish", "#8aa0a8"] },
      grilled_fish: { name: "생선구이", food: 3, energy: 16, sell: 7, art: ["fish", "#b87038"] },
      fish_stew: { name: "생선 스튜", food: 5, energy: 28, sell: 14, art: ["bowl", "#c86a3a"] },
      thin_soup: { name: "묽은 국", food: 1, energy: 6, sell: 1, flop: true, art: ["bowl", "#b8b0a0"] },
      forest_stew: { name: "버섯 감자 고기 스튜", food: 7, energy: 38, sell: 18, art: ["bowl", "#8a6034"] },
      cheese_mushroom_soup: { name: "치즈 버섯 수프", food: 5, energy: 36, sell: 19, art: ["bowl", "#d8b868"] },
      // 넣는 때를 그르친 것: 끓을 때 넣은 감자는 설고, 처음부터 넣은 약초는 쓰고, 처음부터 넣은 치즈는 눌어붙는다
      hard_stew: { name: "설익은 감자 스튜", food: 3, energy: 14, sell: 4, flop: true, art: ["bowl", "#a88850"] },
      bitter_soup: { name: "쓴 약초국", food: 2, energy: 10, heal: 1, sell: 3, flop: true, art: ["bowl", "#56603a"] },
      scorched_soup: { name: "탄 수프", food: 2, energy: 10, sell: 2, flop: true, art: ["bowl", "#8a7a5a"] },
      // 바깥 상단이 들여오는 것 (지시서 023)
      iron_bar: { name: "철괴", sell: 8, art: ["blade", "#8a8f98"], hint: "외부 상단이 들여온다" },
      blue_iron: { name: "청철", sell: 2, art: ["rock", "#5a7a9a"], hint: "대장간에서 쓰는 돌 대체 재료. 단단해 다루기 어렵지만 날이 오래 간다 (발견한 마을의 특산물)" },
      oak: { name: "참나무", sell: 2, art: ["log", "#8a5a34"], hint: "나무 대체 재료. 결이 곧아 잘 다듬어진다 (발견한 마을의 특산물)" },
      moon_herb: { name: "달맞이풀", sell: 3, art: ["leaf", "#c8b850"], hint: "약초 대체 재료. 약효가 진하고 순하게 우러난다 (발견한 마을의 특산물)" },
      clear_gem: { name: "푸른 원석", sell: 9, art: ["rock", "#8ad0e0"], hint: "원석 대체 재료. 맑고 비싸지만 깨지기 쉽다 (발견한 마을의 특산물)" },
      silver: { name: "은괴", sell: 8, art: ["coin", "#c8ccd4"], hint: "반지를 만들 때 옛 금화 대체 재료. 무르고 색이 맑아 다루기 쉽다 (발견한 마을의 특산물)" },
      pine: { name: "소나무", sell: 1, art: ["log", "#c89a5a"], hint: "나무 대체 재료. 무르고 가벼워 다듬기 쉽지만 덜 단단하다 (발견한 마을의 특산물)" },
      red_iron: { name: "적철", sell: 2, art: ["rock", "#a8584a"], hint: "대장간에서 쓰는 돌 대체 재료. 녹이 잘 슬지 않는다 (발견한 마을의 특산물)" },
      dew_herb: { name: "이슬풀", sell: 3, art: ["leaf", "#6ab8a8"], hint: "약초 대체 재료. 서늘해 열을 잘 내리지만 달이기 까다롭다 (발견한 마을의 특산물)" },
      red_cap: { name: "붉은 갓버섯", sell: 2, art: ["shroom", "#e0604a"], hint: "버섯 대체 재료. 향이 짙고 순하다 (발견한 마을의 특산물)" },
      silk_grass: { name: "비단풀", sell: 2, art: ["fiber", "#b8c890"], hint: "풀섬유 대체 재료. 실이 가늘고 질기다 (발견한 마을의 특산물)" },
      fire_gem: { name: "불꽃 원석", sell: 12, art: ["rock", "#d8603a"], hint: "원석 대체 재료. 붉게 빛나 걸작이 나오기 쉽지만 결이 엇갈린다 (발견한 마을의 특산물)" },
      black_wheat: { name: "흑밀", sell: 2, art: ["wheat", "#6a5040"], hint: "밀 대체 재료. 고소하고 반죽이 잘 붙는다 (발견한 마을의 특산물)" },
      blue_egg: { name: "푸른 달걀", sell: 2, art: ["egg", "#a8d0d8"], hint: "달걀 대체 재료. 노른자가 짙고 잘 안 깨진다 (발견한 마을의 특산물)" },
      goat_milk: { name: "산양 젖", sell: 3, art: ["bottle", "#f0e8d0"], hint: "우유 대체 재료. 진하고 고소하다 (발견한 마을의 특산물)" },
      boar_meat: { name: "멧돼지 고기", sell: 4, art: ["meat", "#9a4a3a"], hint: "고기 대체 재료. 질기지만 맛이 깊다 (발견한 마을의 특산물)" },
      red_turnip: { name: "붉은 순무", sell: 2, art: ["root", "#c8506a"], hint: "순무 대체 재료. 달고 단단하다 (발견한 마을의 특산물)" },
      purple_potato: { name: "자주 감자", sell: 2, art: ["round", "#8a5a9a"], hint: "감자 대체 재료. 포슬포슬하고 색이 곱다 (발견한 마을의 특산물)" },
      salt: { name: "소금", sell: 4, art: ["bag", "#ecebe4"], hint: "외부 상단이 들여온다" },
      spice: { name: "향신료", sell: 10, art: ["bag", "#c0602a"], hint: "외부 상단이 들여온다" },
      // 맨손으로 모으는 것
      branch: { name: "나뭇가지", icon: "🥢", sell: 1, hint: "나무 밑에서 줍는다" },
      stone: { name: "돌멩이", icon: "🪨", act: "throw", dmg: 2, sell: 1, hint: "던져서 작은 짐승을 사냥한다" },
      fiber: { name: "풀섬유", icon: "🧵", sell: 1, hint: "풀밭이나 덤불에서 채집한다" },
      // 만든 것
      stone_axe: { name: "돌도끼", icon: "🪓", tool: true, act: "chop", yield: 2, sell: 4, hint: "나무를 벤다 (나무 2)" },
      stone_spear: { name: "돌창", icon: "🔱", tool: true, weapon: 2, sell: 4, hint: "돌로 만든 근접 무기" },
      roast: { name: "구운 고기", icon: "🍖", food: 4, energy: 18, sell: 9 },
      salve: { name: "약초 연고", icon: "🩹", heal: 3, sell: 7 },
      basket: { name: "풀 바구니", icon: "🧺", sell: 14, furniture: "basket", hint: "집 안에 놓거나 판다" },
      chair: { name: "나무 의자", icon: "🪑", sell: 26, furniture: "chair", hint: "집 안에 놓거나 판다" },
      table: { name: "나무 탁자", icon: "🟫", sell: 34, furniture: "table", hint: "집 안에 놓거나 판다" },
      rug: { name: "풀 깔개", icon: "🟩", sell: 16, furniture: "rug", walk: true, hint: "집 안 바닥에 깐다" },
      flowerpot: { name: "화분", icon: "🪴", sell: 10, furniture: "pot", hint: "집 안에 놓는다" },
      fever_tonic: { name: "해열 탕약", icon: "🍵", heal: 6, sell: 20 },
      rune_spear: { name: "룬 돌창", icon: "🔱", tool: true, weapon: 4, sell: 40, hint: "룬이 빛나는 창" },
      sickle: { name: "낫", tool: true, act: "reap", price: 18, sell: 8, art: ["hoe", "#b8bec6"], hint: "다 자란 곡식을 수확한다" },
      letter: { name: "편지", sell: 0, art: ["scroll", "#f0e6cc"], hint: "받을 사람에게 전달한다" },
      love_letter: { name: "연애편지", sell: 0, art: ["envelope", "#dcdcd6"], hint: "소개 편지: 받을 사람에게 전달한다" },
      elixir: { name: "비약", icon: "⚗️", heal: 10, energy: 100, sell: 60 },
      old_coin: { name: "옛 금화", icon: "🪙", sell: 15 }, relic: { name: "낡은 유물", icon: "🏺", sell: 40, hint: "누가 만들었는지 알 수 없다" },
      scroll_medicine: { name: "의술 두루마리", icon: "📜", teaches: "medicine", sell: 30 },
      scroll_rune: { name: "룬 두루마리", icon: "📜", teaches: "rune", sell: 30 },
      scroll_elixir: { name: "비약 두루마리", icon: "📜", teaches: "elixir", sell: 30 },
      scroll_dragon: { name: "알 수 없는 문자의 두루마리", icon: "📜", teaches: "dragon_tongue", sell: 50 },
    },
    /* 만들기. station 없음 = 맨손으로 어디서나, "home" = 내 집 앞, "workbench" = 내 집 작업대 */
    /* 직업의 업무 (일터 건물 메뉴에 나온다). 단계는 두 가지다 (docs/WORK_STEPS.md):
     *   세상 행동: { do, at, tool: { item, from: "given"|"own"|"none", n }, n, when, wait, law, name }
     *     do는 A.CONTENT.workActs의 id. at·tool을 비우면 행동의 기본값. 플레이어는 세상에서 직접 하고(장소·도구가 없으면 대신 미니게임), 주민은 자동 점수.
     *     when: "night"|"day"|계절|"market" 이때만 · wait: 앞 단계 뒤 며칠 기다림 · law: "shady"(들키면 수배, 아직 데이터만)
     *   손맛: { do: "craft", name, mg: 조작 부품, p, w } 결과의 품질을 정한다. 한 일에 둘까지.
     *   예전 꼴 { name, tool: 조작 부품, p, w }도 손맛처럼 돈다.
     * 조작 부품: gauge 온도 지키기(p: zone, secs) · rhythm 박자(beats, bpm) · timing 때(zone, speed) · measure 계량(target, speed) · trace 선 따라가기(shape)
     *   grind 연마(n, secs) · observe 살피기 · talk 말 고르기 · memory 순서 외우기 · match 낱말 옮기기 · react 피하고 받아치기
     * 일어날 수도 있는 단계: chance(일이 날 확률, 밤엔 +0.2) · need(앞 단계 점수가 이만큼 돼야 이어짐, 못 미치면 miss를 적고 건너뜀) · here(일터가 아니라 그 자리에서) · say(차례가 오면 적는 말).
 *   건너뛴 단계가 있으면 그 일의 기록 · 명성은 남지 않는다 (조용한 순찰).
 * w는 손맛 단계의 무게. 모든 업무는 단계(steps)가 있거나 지도 위에서 이어진다(hand: true). 누르면 시간만 지나는 일은 두지 않는다 (docs/HANDS_ON.md) */
    works: [
      { id: "field_sow", job: "farmer", name: "씨뿌리기", specName: "파종 전문가", seasons: ["봄"], mins: 240, energy: 16, client: null, skill: "farming", hint: "표시된 밭 칸을 갈고 씨앗을 심는다",
        steps: [{ do: "till", name: "밭 갈기", n: 6 }, { do: "plant", name: "씨 심기", n: 6, tool: { item: "seed_turnip", from: "given", n: 6 } }],
        effects: { food: 1, gold: [0.5, 2], record: { kind: "harvest", text: "{me:이/가} 봄에 심은 {town}의 작물이 고르게 싹텄다", imp: 2, p: 0.05 } } },
      { id: "field_weed", job: "farmer", name: "잡초 뽑기", specName: "제초 전문가", seasons: ["여름"], mins: 240, energy: 16, client: null, skill: "farming", hint: "자라는 곡식 사이 잡초를 뽑는다",
        steps: [{ do: "weed", n: 6, p: { rounds: 2 } }],
        effects: { food: 1, gold: [0.5, 2], record: { kind: "harvest", text: "{me:이/가} 정성껏 돌본 {town}의 밭이 유난히 잘 자랐다", imp: 2, p: 0.05 } } },
      { id: "field_reap", job: "farmer", name: "가을 수확", specName: "수확 전문가", seasons: ["가을"], mins: 240, energy: 18, client: null, skill: "farming", hint: "다 자란 곡식을 베어 단으로 묶는다",
        steps: [{ do: "reap", n: 6, p: { zone: [0.55, 0.74], speed: 0.9, label: "베는 순간" } }, { do: "craft", name: "볏단 묶기", mg: "rhythm", p: { beats: 6, bpm: 92 }, w: 1.5 }],
        effects: { food: 1.2, gold: [0.8, 2.2], record: { kind: "harvest", text: "{me:이/가} 수확한 {town}의 가을 곡식이 곳간을 가득 채웠다", imp: 2, p: 0.05 } } },
      { id: "field_prep", job: "farmer", name: "밭 손질", specName: "밭갈이 전문가", seasons: ["겨울"], mins: 240, energy: 14, client: null, skill: "farming", hint: "거름을 주고 농기구를 손질한다",
        steps: [{ do: "feed", n: 4, p: { target: 0.55, speed: 0.45, label: "거름" } }, { do: "craft", name: "농기구 날 갈기", mg: "grind", p: { n: 12, secs: 5 }, w: 1.5 }],
        effects: { food: 0.6, gold: [0.5, 1.8] } },
      { id: "patrol", job: "guard", name: "순찰 돌기", specName: "순찰대원", mins: 180, energy: 16, client: null, hint: "마을 세 곳을 순찰한다. 숨어 있는 도둑을 만날 수 있다",
        steps: [{ do: "visit", n: 3 },
          { do: "search", name: "은신처 수색", n: 4, thief: true, say: "골목 끝에서 수상한 기척이 났다. 숨을 만한 곳을 수색한다." },
          { do: "craft", name: "붙잡기", mg: "react", p: { rounds: 4 }, w: 1.5, here: true, need: 0.5, catch: true, say: "숨어 있던 좀도둑이 덤빈다!", miss: "그림자가 골목으로 사라졌다. 놓쳤다." }],
        effects: { gold: [1, 3], fame: 1, record: { kind: "patrol", text: "{me:이/가} 순찰을 돌다 {town}에 숨어든 좀도둑을 붙잡았다", imp: 3, p: 0.05 } } },
      { id: "escort", job: "mercenary", name: "여행자 호위", specName: "호위 무사", mins: 240, energy: 20, client: "foreign", hint: "먼 길을 가는 여행자를 지킨다",
        steps: [{ do: "escort", p: { rounds: 3 } }, { do: "craft", name: "산적 막기", mg: "react", p: { rounds: 5 }, w: 2 }],
        effects: { gold: [3, 8], rel: 6, record: { kind: "escort", text: "{me:이/가} {client:을/를} 노리던 산적을 물리치고 목적지까지 무사히 호위했다", imp: 3, p: 0.08 } } },
      { id: "forge_hoe", job: "blacksmith", name: "괭이 제작", specName: "농기구 장인", mins: 120, energy: 14, needs: { wood: 2, stone: 3 }, gives: { hoe: 1 }, skill: "smithing", hint: "대장간에서 괭이를 만든다",
        steps: [{ do: "carry", name: "재료 나르기", at: "anvil" },
          { do: "craft", name: "망치질", mg: "rhythm", p: { beats: 8, bpm: 92 }, w: 1.5 },
          { do: "craft", name: "담금질", mg: "timing", p: { zone: [0.7, 0.82], speed: 1.1, label: "물에 담글 때" } }] },
      { id: "forge_axe", job: "blacksmith", name: "도끼 제작", specName: "도끼 장인", mins: 150, energy: 16, needs: { wood: 2, stone: 4 }, gives: { axe: 1 }, skill: "smithing", hint: "날카로운 도끼를 만든다",
        steps: [{ do: "carry", name: "재료 나르기", at: "anvil" },
          { do: "craft", name: "망치질", mg: "rhythm", p: { beats: 10, bpm: 100 }, w: 1.5 },
          { do: "craft", name: "담금질", mg: "timing", p: { zone: [0.72, 0.82], speed: 1.2, label: "물에 담글 때" } }] },
      { id: "bake", job: "baker", name: "빵 굽기", specName: "제빵 장인", mins: 120, energy: 8, needs: { wheat: 2 }, gives: { bread: 5 }, skill: "baking", hint: "밀로 빵을 굽는다",
        steps: [{ do: "craft", name: "반죽하기", mg: "rhythm", p: { beats: 8, bpm: 80 } },
          { do: "craft", name: "화덕에서 꺼내기", mg: "timing", p: { zone: [0.6, 0.74], speed: 0.8, label: "꺼낼 때" }, w: 1.5 }] },
      { id: "stew", job: "cook", name: "스튜 끓이기", specName: "스튜 장인", mins: 90, energy: 6, needs: { meat: 1, turnip: 1 }, gives: { meal: 2 }, skill: "cooking", hint: "고기와 순무로 스튜를 끓인다",
        mix: { mushroom: "mushroom_stew", potato: { early: "potato_stew", late: "hard_stew" }, herb: { early: "bitter_soup", late: "herb_stew" }, spice: "spice_stew",
          "mushroom+potato": { early: "forest_stew", late: "hard_stew" } },   /* 더 넣은 것 → 나오는 음식 ({ early: 끓기 전에, late: 끓을 때 }). 없는 짝은 멀건 국 */
        steps: [{ do: "carry", name: "재료 나르기", at: "pot" },
          { do: "craft", name: "재료 넣기", mg: "drop", w: 0.5 },
          { do: "craft", name: "불 맞추기", mg: "gauge", p: { zone: [0.45, 0.65], secs: 6, label: "불 세기" }, w: 1.5 },
          { do: "craft", name: "간 맞추기", mg: "measure", p: { target: 0.45, speed: 0.4, label: "소금" } }] },
      /* 목축 산물로 하는 일 (docs/RANCH.md 6) */
      { id: "milk_stew", job: "cook", name: "우유 스튜 끓이기", specName: "우유 스튜 장인", mins: 80, energy: 6, needs: { milk: 1, potato: 2 }, gives: { milk_stew: 2 }, skill: "cooking", hint: "우유와 감자로 뭉근하게 끓인다",
        mix: { cheese: { early: "scorched_soup", late: "cheese_soup" }, mushroom: "mushroom_soup", "cheese+mushroom": { early: "scorched_soup", late: "cheese_mushroom_soup" } },
        steps: [{ do: "carry", name: "재료 나르기", at: "pot" },
          { do: "craft", name: "재료 넣기", mg: "drop", w: 0.5 },
          { do: "craft", name: "불 맞추기", mg: "gauge", p: { zone: [0.4, 0.6], secs: 6, label: "불 세기" }, w: 1.5 },
          { do: "craft", name: "간 맞추기", mg: "measure", p: { target: 0.5, speed: 0.4, label: "소금" } }] },
      { id: "cheese", job: "cook", name: "치즈 만들기", specName: "치즈 장인", mins: 100, energy: 6, needs: { milk: 3 }, gives: { cheese: 1 }, skill: "cooking", hint: "우유를 데워 굳힌 뒤 물기를 짠다",
        steps: [{ do: "craft", name: "우유 데우기", mg: "gauge", p: { zone: [0.3, 0.48], secs: 6, label: "불 세기" }, w: 1.5 },
          { do: "craft", name: "물기 짜기", mg: "timing", p: { zone: [0.55, 0.7], speed: 0.9, label: "누를 때" } }] },
      { id: "brew", job: "cook", name: "밀술 빚기", specName: "밀술 장인", mins: 120, energy: 6, needs: { wheat: 4 }, gives: { ale: 3 }, skill: "cooking", hint: "밀을 발효시켜 술을 빚는다",
        steps: [{ do: "craft", name: "엿기름 말리기", mg: "gauge", p: { zone: [0.4, 0.58], secs: 6, label: "불 세기" }, w: 1.5 },
          { do: "craft", name: "술독 덮기", mg: "timing", p: { zone: [0.5, 0.66], speed: 0.8, label: "덮을 때" } }] },
      { id: "fried_egg", job: "cook", name: "달걀 부치기", specName: "달걀 요리 전문가", mins: 30, energy: 2, needs: { egg: 2 }, gives: { fried_egg: 2 }, skill: "cooking", hint: "달걀을 노릇하게 부친다",
        steps: [{ do: "craft", name: "뒤집기", mg: "timing", p: { zone: [0.6, 0.76], speed: 1, label: "뒤집을 때" } }] },
      { id: "egg_bread", job: "baker", name: "달걀빵 굽기", specName: "달걀빵 장인", mins: 120, energy: 8, needs: { wheat: 2, egg: 1 }, gives: { egg_bread: 4 }, skill: "baking", hint: "밀 반죽에 달걀을 넣어 굽는다",
        steps: [{ do: "craft", name: "반죽하기", mg: "rhythm", p: { beats: 8, bpm: 84 } },
          { do: "craft", name: "화덕에서 꺼내기", mg: "timing", p: { zone: [0.6, 0.74], speed: 0.8, label: "꺼낼 때" }, w: 1.5 }] },
      /* 봉사하는 일: 손님(client)에게 하고, 결과(effects)는 물건이 아니라 체력·마음·금화·소식 */
      { id: "treat", job: "doctor", name: "진료하기", specName: "진료 의원", mins: 90, energy: 8, client: "sick", skill: "medicine", hint: "아픈 사람을 살피고 약을 건넨다",
        steps: [{ do: "talk", at: "client" }, { do: "craft", name: "증상 살피기", mg: "observe", p: { rounds: 3 }, w: 1.5 }, { do: "give", name: "약 건네기", at: "client", tool: { item: "potion", from: "given", n: 1 } }],
        effects: { heal: 4, gold: [2, 6], rel: 8, fame: 1, record: { kind: "cure", text: "{me:이/가} 앓아누운 {client:을/를} 정성껏 치료했다", imp: 3, p: 0.3 } } },
      { id: "brew_tonic", job: "doctor", name: "탕약 조제", specName: "약제사", mins: 120, energy: 8, needs: { herb: 3, mushroom: 1 }, gives: { fever_tonic: 1 }, skill: "medicine", hint: "환자가 없을 때 약을 만들어 둔다",
        steps: [{ do: "carry", name: "약재 나르기", at: "pot" }, { do: "craft", name: "달이기", mg: "gauge", p: { zone: [0.5, 0.68], secs: 6, label: "불 세기" }, w: 1.5 }, { do: "craft", name: "덜어 담기", mg: "measure", p: { target: 0.6, speed: 0.45, label: "탕약" } }] },
      { id: "bless", job: "priest", name: "축복 기도", specName: "축복 사제", mins: 60, energy: 5, client: "any", hint: "찾아온 사람을 위해 기도한다",
        steps: [{ do: "talk", at: "client" }, { do: "pray", p: { len: 4 } }, { do: "craft", name: "촛불 지키기", mg: "gauge", p: { zone: [0.35, 0.55], secs: 5, label: "촛불" } }],
        effects: { rel: 6, heal: 1, gold: [0.5, 2] } },
      { id: "deliver", job: "courier", name: "편지 배달", specName: "편지 배달부", mins: 120, energy: 12, client: "any", hint: "맡은 편지를 받을 사람에게 전달한다",
        steps: [{ do: "deliver", tool: { item: "letter", from: "given", n: 1 }, p: { len: 5 } }],
        effects: { gold: [1.5, 4], rel: 4 } },
      { id: "brew_salve", job: "alchemist", name: "연고 만들기", specName: "연고 조제사", mins: 90, energy: 6, needs: { herb: 2, fiber: 1 }, gives: { salve: 2 }, skill: "herbal", hint: "약초를 졸여 연고를 만든다",
        steps: [{ do: "carry", name: "약초 나르기", at: "pot" },
          { do: "craft", name: "약초 빻기", mg: "grind", p: { n: 14, secs: 5 } },
          { do: "craft", name: "졸이기", mg: "gauge", p: { zone: [0.5, 0.66], secs: 6, label: "불 세기" }, w: 1.5 }] },
      /* 지도 위에서 이어지는 일 (hand: true): 규칙 · 그림은 handwork.js, 설명은 docs/WORK_STEPS.md 8장 */
      { id: "haul_load", job: "hand", hand: true, name: "짐 나르기", mins: 60, energy: 7, hint: "짐을 안고 걸어서 옮긴다" },
      { id: "calm_quarrel", job: "guard", hand: true, name: "다툼 중재", mins: 40, energy: 6, skill: "speech", hint: "다투는 두 사람 사이에서 번갈아 달랜다" },
      { id: "counsel", job: "priest", hand: true, name: "고민 상담", mins: 45, energy: 4, skill: "speech", hint: "고민이 있는 사람과 숨을 맞춘다" },
      { id: "dye_clothes", job: "alchemist", hand: true, name: "옷 염색", mins: 60, energy: 6, skill: "herbal", hint: "들꽃 물감을 섞어 견본 천과 같은 빛깔을 낸다" },
      { id: "far_letter", job: "courier", hand: true, name: "먼 마을 편지", mins: 150, energy: 12, skill: "letters", hint: "다른 마을에 편지를 전하고 답장을 받아 온다" },
      { id: "make_furniture", job: "builder", hand: true, name: "가구 제작", mins: 120, energy: 14, skill: "woodwork", hint: "주문받은 가구를 만들어 집 안에 놓아 준다" },
      { id: "spar", job: "mercenary", hand: true, name: "검술 지도", mins: 50, energy: 10, skill: "battle", hint: "막고 빈틈을 치는 법을 가르친다" },
      { id: "chop_wood", job: "hand", hand: true, name: "장작 패기", mins: 60, energy: 9, skill: "woodwork", hint: "통나무마다 알맞은 힘이 다르다" },
      { id: "fix_house", job: "builder", hand: true, name: "집 수리", mins: 90, energy: 14, skill: "woodwork", hint: "낡은 집의 들뜬 널에 못을 박는다" },
      { id: "sew_clothes", job: "tailor", hand: true, name: "옷 제작", mins: 60, energy: 8, skill: "weaving", hint: "치수를 재고 옷감을 잘라 꿰맨다" },
      { id: "mend_clothes", job: "tailor", hand: true, name: "옷 수선", mins: 30, energy: 4, skill: "weaving", hint: "해진 곳을 그 자리에서 꿰맨다" },
      { id: "haggle", job: "merchant", hand: true, name: "흥정", mins: 60, energy: 6, skill: "speech", hint: "손님이 낼 만한 값까지 부른다" },
      { id: "weigh_goods", job: "merchant", hand: true, name: "저울 장사", mins: 60, energy: 6, hint: "저울에 달아 음식과 재료를 판다" },
      { id: "arrange_meet", job: "matchmaker", hand: true, name: "만남 주선", mins: 60, energy: 5, skill: "speech", hint: "마음에 둔 사람을 데려와 만나게 한다" },
      { id: "pass_letter", job: "matchmaker", hand: true, name: "편지 전달", mins: 40, energy: 4, hint: "보는 사람이 없을 때 건넨다" },
      { id: "track_beast", job: "adventurer", hand: true, name: "흔적 추적", mins: 90, energy: 10, skill: "wayfind", hint: "발자국을 따라가 짐승을 잡는다" },
      { id: "dig_treasure", job: "adventurer", hand: true, name: "보물찾기", mins: 90, energy: 12, skill: "wayfind", hint: "땅을 짚어 묻힌 곳을 찾는다" },
      { id: "drive_herd", job: "herder", hand: true, name: "풀밭 몰이", mins: 90, energy: 6, skill: "husbandry", hint: "가축을 풀밭까지 몰고 갔다가 데려온다" },
      { id: "tend_pen", job: "herder", hand: true, name: "우리 돌보기", mins: 40, energy: 6, skill: "husbandry", hint: "여물 · 달걀 · 젖 · 털 가운데 오늘 할 것" },
    ],
    recipes: [
      { id: "stone_axe", out: "stone_axe", needs: { branch: 3, stone: 2, fiber: 3 }, how: "tap.stone:3 bind:3", mins: 30, energy: 4, hint: "나무를 벨 수 있다" },
      { id: "stone_spear", out: "stone_spear", needs: { branch: 3, stone: 1, fiber: 2 }, how: "tap.stone:3 bind:2", mins: 25, energy: 3, hint: "짐승을 사냥한다" },
      { id: "roast", out: "roast", needs: { meat: 1, branch: 2 }, how: "roast:2", mins: 20, energy: 1, hint: "모닥불에 굽는다" },
      { id: "rod", out: "rod", needs: { branch: 2, fiber: 3 }, how: "line:3 bind:2", mins: 20, energy: 1, hint: "물가에서 던진다" },
      { id: "grilled_fish", out: "grilled_fish", needs: { fish: 1, branch: 2 }, how: "roast:2", mins: 20, energy: 1, hint: "모닥불에 굽는다" },
      { id: "fish_stew", out: "fish_stew", needs: { fish: 2, turnip: 1, herb: 1 }, how: "beat.chop:4 boil:4", mins: 40, energy: 2, hint: "순무와 약초를 넣고 끓인다" },
      { id: "salve", out: "salve", know: "herbal", needs: { herb: 2, fiber: 1 }, how: "beat:6", mins: 15, energy: 1, hint: "다쳤을 때 바른다" },
      { id: "workbench", name: "작업대", build: "workbench", station: "home", needs: { branch: 10, stone: 6, fiber: 4 }, how: "line:4 tap:5", mins: 60, energy: 10, hint: "집 앞에 설치한다. 제작할 수 있는 물건이 늘어난다" },
      { id: "hoe", out: "hoe", station: "workbench", know: "farming_tools", needs: { wood: 3, stone: 3, fiber: 2 }, how: "tap.stone:3 line:3 bind:2", mins: 40, energy: 5, hint: "밭을 갈 수 있다" },
      { id: "can", out: "can", station: "workbench", know: "farming_tools", needs: { wood: 4, fiber: 3 }, how: "line:3 tap:4", mins: 40, energy: 4, hint: "작물에 물을 준다" },
      { id: "basket", out: "basket", station: "workbench", know: "weaving", needs: { fiber: 8 }, how: "weave:6", mins: 30, energy: 3, hint: "금화 14닢에 팔린다" },
      { id: "chair", out: "chair", station: "workbench", know: "woodwork", needs: { wood: 5, branch: 2 }, how: "line:4 tap:4", mins: 60, energy: 6, hint: "집에 놓거나 판다" },
      { id: "table", out: "table", station: "workbench", know: "woodwork", needs: { wood: 7 }, how: "line:4 tap:5", mins: 80, energy: 8, hint: "집에 놓거나 판다" },
      { id: "yarn", out: "yarn", station: "workbench", know: "weaving", needs: { wool: 2 }, how: "weave.wool:5", mins: 30, energy: 3, hint: "양털로 만든 실. 재봉사가 털옷을 만들 때 쓴다" },
      { id: "fried_egg_home", out: "fried_egg", needs: { egg: 2 }, how: "roast.pan:1", mins: 10, energy: 1, hint: "달걀을 부친다" },
      { id: "rug", out: "rug", station: "workbench", know: "weaving", needs: { fiber: 10, flower: 1 }, how: "weave.dye:8", mins: 50, energy: 4, hint: "집 바닥에 깐다" },
      { id: "rope", out: "rope", needs: { fiber: 4 }, how: "weave:4", mins: 15, energy: 1, hint: "달아난 가축에게 목줄을 건다" },
      { id: "flowerpot", out: "flowerpot", needs: { stone: 3, flower: 2 }, how: "tap.stone:4", mins: 20, energy: 2, hint: "집 안에 놓는다" },
      { id: "fever_tonic", out: "fever_tonic", know: "medicine", needs: { herb: 3, mushroom: 1 }, how: "beat:5 boil:4", mins: 40, energy: 3, hint: "병과 상처를 치료한다" },
      { id: "rune_spear", out: "rune_spear", station: "workbench", know: "rune", needs: { stone_spear: 1, stone: 3 }, how: "line.rune:4 line.rune:4", mins: 90, energy: 10, hint: "돌창에 룬을 새긴다" },
      { id: "elixir", out: "elixir", know: "elixir", needs: { herb: 2, berry: 3, mushroom: 2 }, how: "beat:6 boil:5", mins: 60, energy: 4, hint: "기력과 체력을 모두 회복한다" },
    ],

    // ------------------------------------------------------------ 꿈
    dreams: [
      { id: "wealth", name: "큰 부자 되기",
        weight: (n) => Math.max(0, n.traits.greed * 1.3 + n.traits.ambition * 0.2 - 0.25),
        init: (n) => ({ goal: Math.round(Math.max(150, n.gold * 3) / 10) * 10 }),
        progress: (n, w, d) => n.gold / d.goal,
        bias: { work: 1.4, help: 0.5, social: 0.8, steal: 1.2 },
        text: (n, w, d) => `금화 ${d.goal}닢을 모으고 싶어 한다`,
        done: (n, w, d) => `${jo(n.name, "이/가")} 마침내 금화 ${d.goal}닢을 모아 ${w.towns[n.town].name}의 손꼽히는 부자가 되었다` },
      /* 마음이 가는 일. 지금 하는 일보다 더 끌리는 일이 있는 사람이 품는다. 밑천이 안 드는 일(경비병 · 사제 · 모험가 …)은 틈틈이 익혀 들어서고, 아직 아무도 하지 않는 일을 꿈꾸기도 한다 */
      { id: "shop", name: (n, d) => `${A.JOBS[d.job] ? A.JOBS[d.job].name : "내 가게"}의 길`,
        weight: (n, w) => { const L = A.pulls(w, n); return L.length ? Math.min(1.5, L[0][1] - 1) * (0.5 + n.traits.ambition) : 0; },
        init: (n, w) => { const L = A.pulls(w, n); return { job: w.rng.choices(L.map(([j]) => j.id), L.map(([, x]) => (x - 1) ** 2)) }; },
        daily: (n, w, d) => { for (const k of A.JOBS[d.job].teaches || []) A.addXp(n, k, 0.25 * A.knack(n, k)); },
        progress: (n, w, d) => { const J = A.JOBS[d.job]; return n.job === d.job ? 1 : !w.jobOpen(d.job) ? 0.1 : Math.min(0.95, J.entry_cost ? n.gold / J.entry_cost : (w.day - d.since) / A.PREP); },
        bias: { work: 1.3, job: 2 },
        text: (n, w, d) => { const J = A.JOBS[d.job]; return !w.jobOpen(d.job) ? `아직 아무도 하지 않는 ${J.name} 일을 처음으로 해 보고 싶어 한다` : `언젠가 ${jo(J.name, "이/가")} 되고 싶어 한다${J.entry_cost ? ` (필요한 돈: 금화 ${J.entry_cost})` : ". 틈틈이 그 일을 배우고 있다"}`; },
        done: (n, w, d) => `${jo(n.name, "이/가")} 오랫동안 꿈꾸던 ${A.JOBS[d.job].name}의 꿈을 이뤘다` },
      { id: "own_place", name: "내 가게 갖기",
        weight: (n, w) => (!A.ownKind(n.job) || A.leaseOf(w, n) ? 0 : Math.max(0.05, n.traits.ambition + 0.35)),
        init: (n) => ({ kind: A.ownKind(n.job) || "plot" }),
        progress: (n, w, d) => (A.leaseOf(w, n) ? 1 : Math.min(0.95, (n.gold || 0) / ((A.rentAsk ? A.rentAsk(w, n.town, d.kind) : A.LEASE_RENT[d.kind] || 6) * 3))),
        bias: { work: 1.4, job: 0.7 },
        text: (n, w, d) => `자기 ${A.LEASE_NAME[d.kind] || "일터"}을 마련하고 싶어 한다`,
        done: (n, w, d) => `${jo(n.name, "이/가")} 제 ${jo(A.LEASE_NAME[d.kind] || "일터", "을/를")} 얻었다` },
      { id: "take_hand", name: "일꾼 고용하기",
        weight: (n, w) => (!A.leaseOf(w, n) || A.hiresOf(w, n.id).length > 0 ? 0 : Math.max(0.1, n.traits.ambition + 0.4)),
        init: (n) => ({ wage: Math.max(1, Math.round(((A.JOBS[n.job] && A.JOBS[n.job].income) || [1])[0])) }),
        progress: (n, w, d) => (A.hiresOf(w, n.id).length >= 1 ? 1 : Math.min(0.95, (n.gold || 0) / ((d.wage || 1) * 30))),
        bias: { work: 1.3, job: 0.4 },
        text: () => "일꾼을 고용하고 싶어 한다",
        done: (n) => `${jo(n.name, "이/가")} 첫 일꾼을 고용했다` },
      { id: "family", name: "따뜻한 가정 꾸리기",
        weight: (n) => (n.children.length ? 0 : n.traits.kindness * 0.9 + (n.spouse === null ? 0.3 : 0.6)),
        progress: (n) => (n.children.length ? 1 : n.spouse !== null ? 0.7 : n.lover !== null ? 0.4 : 0.1),
        bias: { social: 1.7, war: 0.4, travel: 0.6 },
        text: (n) => (n.spouse !== null ? "아이를 기다리고 있다" : "사랑하는 사람과 가정을 꾸리고 싶어 한다"),
        done: (n) => `${jo(n.name, "은/는")} 아이를 얻어 꿈꾸던 가정을 이뤘다` },
      { id: "fame", name: "유명해지기",
        weight: (n) => n.traits.bravery * 0.8 + n.traits.ambition * 0.8 - 0.4,
        init: (n) => ({ goal: n.fame + 10 }),
        progress: (n, w, d) => n.fame / d.goal,
        bias: { war: 2.2, work: 1.1, travel: 1.2, rest: 0.5 },
        text: (n, w, d) => "누구나 아는 유명인이 되고 싶어 한다",
        done: (n) => `${jo(n.name, "은/는")} 이제 탄드렐 어디서나 이름이 알려진 사람이 되었다` },
      { id: "wander", name: "세계 여행하기",
        weight: (n) => n.traits.ambition * 0.6 + n.traits.bravery * 0.3 - (n.spouse !== null ? 0.4 : 0),
        progress: (n) => (n.stat.towns.length - 1) / 3,
        bias: { travel: 4, work: 0.9 },
        text: (n) => `여러 마을을 떠돌며 살고 싶어 한다 (지금까지 ${n.stat.towns.length}곳)`,
        done: (n) => `${jo(n.name, "은/는")} 마을 네 곳을 거치며 세상을 두루 여행했다` },
      { id: "kindness", name: "이웃 돕기",
        weight: (n) => n.traits.kindness * 1.3 - n.traits.greed * 0.5,
        init: (n) => ({ start: n.stat.help }),
        progress: (n, w, d) => (n.stat.help - d.start) / 8,
        bias: { help: 2.5, social: 1.2, steal: 0.2 },
        text: (n, w, d) => `어려운 이웃을 돕고 싶어 한다 (${n.stat.help - d.start}/8번)`,
        done: (n, w) => `${jo(n.name, "은/는")} ${w.towns[n.town].name}에서 ‘어려울 때 찾아가는 사람’으로 불리게 되었다` },
      /* 한 가지 솜씨를 깊이 익힌다. 소질이 있는 일을 하는 사람이 자주 품는다 */
      { id: "master", name: (n, d) => `${jo(A.KNOW(d.k).name, "으로/로")} 최고가 되기`,
        weight: (n) => { const k = (A.JOBS[n.job].teaches || [])[0], lv = k ? A.skillLv(n, k) : 4; return lv >= 4 || n.towerLord ? 0 : Math.max(0, (A.knack(n, k) - 0.6) * 0.8 + lv * 0.1 - n.traits.greed * 0.3); },
        init: (n) => { const k = A.JOBS[n.job].teaches[0]; return { k, goal: Math.max(3, A.skillLv(n, k) + 1), from: (A.skillOf(n, k) || { xp: 0 }).xp }; },
        daily: (n, w, d) => { A.addXp(n, d.k, 0.6 * A.knack(n, d.k)); },
        progress: (n, w, d) => (A.skillLv(n, d.k) >= d.goal ? 1 : Math.min(0.95, ((A.skillOf(n, d.k) || { xp: 0 }).xp - d.from) / (A.SKILL_LV[d.goal - 1] - d.from))),
        bias: { work: 1.6, job: 0.3, rest: 0.7 },
        text: (n, w, d) => `일을 마친 뒤에도 ${jo(A.KNOW(d.k).name, "을/를")} 갈고닦는다`,
        done: (n, w, d) => `${jo(n.name, "은/는")} ${jo(A.KNOW(d.k).name, "으로/로")} ${w.towns[n.town].name}에서 손꼽히는 실력자가 되었다` },
      /* 익힌 일을 물려줄 사람을 찾아 가르친다. 나이가 들수록 품는다 */
      { id: "pupil", name: "제자 키우기",
        weight: (n) => { const k = (A.JOBS[n.job].teaches || [])[0]; return !k || n.towerLord || n.job === "tailor" || A.skillLv(n, k) < 3 ? 0 : n.traits.kindness * 0.6 + Math.max(0, A.lifeFrac(n) - 0.4) * 1.5; },
        init: (n) => ({ n0: n.stat.pupils || 0 }),
        daily(n, w) {
          if (A.pupilOf(w, n) || w.rng.next() > 0.06) return;
          const x = A._.maxBy(A.pupilsFor(w, n), (m) => A._.leanTo(m, A.JOBS[n.job]) / A._.leanTo(m, A.JOBS[m.job]) + opinion(m, n.id) / 100);
          if (x) A.takePupil(w, n, x);
        },
        progress: (n, w, d) => { const x = A.pupilOf(w, n); return (n.stat.pupils || 0) > d.n0 ? 1 : x ? 0.3 + 0.6 * Math.min(1, (w.day - x.apprentice.since) / (x.apprentice.until - x.apprentice.since)) : 0.1; },
        bias: { work: 1.2, social: 1.5, travel: 0.3, job: 0.2 },
        text: (n, w) => { const x = A.pupilOf(w, n); return x ? `${jo(x.name, "을/를")} 제자로 들여 가르치고 있다` : "기술을 물려줄 제자를 찾고 있다"; },
        done: (n) => `${jo(n.name, "이/가")} 가르친 제자가 어엿한 ${jo(A.JOBS[n.job].name, "이/가")} 되었다` },
      /* 등진 사람과 다시 지낸다. 제 마음이 먼저 풀리고, 찾아가 말을 걸고, 상대가 받아 주기까지 */
      { id: "mend", name: (n, d) => `${jo(d.name, "과/와")} 화해하기`,
        weight: (n, w) => { const x = A.riftOf(w, n); return x ? 0.35 + n.traits.kindness * 0.7 + (A.family(n).has(x.id) ? 0.7 : 0) + Math.max(0, A.lifeFrac(n) - 0.5) : 0; },
        init: (n, w) => { const x = A.riftOf(w, n); return { who: x.id, name: x.name, from: Math.min(-1, (opinion(n, x.id) + opinion(x, n.id)) / 2) }; },
        daily(n, w, d) {
          const x = w.npcs[d.who];
          if (!x.alive) { n.dream = null; return w.record("dream_lost", `${jo(n.name, "은/는")} 끝내 화해하지 못한 채 ${jo(x.name, "을/를")} 떠나보냈다`, { actor: n.id, target: x.id, town: n.town, imp: 3, sent: -2, wr: 0.2 }); }
          if (opinion(n, x.id) < 0) A._.adjust(n, x.id, 0.7);
          if (x.controller === "player" || x.at_war || w.rng.next() > (x.town === n.town ? 0.08 : 0.03)) return;   /* 플레이어에게는 직접 찾아와 말한다 (story.js THREADS.mend) */
          if (w.rng.next() < 0.3 + x.traits.kindness * 0.5 + opinion(x, n.id) / 250) { A._.adjust(x, n.id, 14); A._.adjust(n, x.id, 8); if (x.goal && x.goal.target === n.id && opinion(x, n.id) > -25) x.goal = null; }
          else A._.adjust(n, x.id, -4);
        },
        progress: (n, w, d) => { const x = w.npcs[d.who], v = (opinion(n, x.id) + opinion(x, n.id)) / 2; return v >= 10 && opinion(x, n.id) >= 0 ? 1 : Math.min(0.95, (v - d.from) / (10 - d.from)); },
        bias: { social: 1.6, revenge: 0.2, steal: 0.6 },
        text: (n, w, d) => `사이가 나빠진 ${jo(d.name, "과/와")} 화해하고 싶어 한다`,
        done: (n, w, d) => `${jo(n.name, "이/가")} 오래 사이가 나빠진 ${jo(d.name, "과/와")} 화해했다` },
      /* 태어난 마을로 돌아간다. 빼앗긴 마을이면 되찾을 날을 기다린다 */
      { id: "home", name: (n, d) => "고향으로 돌아가기",
        weight: (n, w) => { const t = n.stat.towns[0], T = w.towns[t]; if (!T || t === A.livesIn(n) || A.isRuler(w, n)) return 0; const kin = [...A.family(n)].filter((i) => w.npcs[i] && w.npcs[i].alive && w.npcs[i].town === t).length; return Math.max(0, 0.45 + n.traits.kindness * 0.4 - n.traits.ambition * 0.4 + Math.min(0.8, kin * 0.3) + Math.max(0, A.lifeFrac(n) - 0.4) + (T.fallen ? 0.4 : 0)); },
        init: (n) => ({ to: n.stat.towns[0] }),
        progress: (n, w, d) => (A.livesIn(n) === d.to && n.town === d.to ? 1 : w.towns[d.to].fallen ? 0.1 : Math.min(0.9, 0.2 + n.gold / 50)),
        bias: { travel: 2.5, work: 1.1, war: (n, w) => (w.towns[n.dream.to].fallen ? 1.8 : 0.5) },
        text: (n, w, d) => (w.towns[d.to].fallen ? `빼앗긴 고향 ${jo(w.towns[d.to].name, "으로/로")} 돌아갈 날을 기다린다` : `고향 ${jo(w.towns[d.to].name, "으로/로")} 돌아가 살고 싶어 한다`),
        done: (n, w, d) => `${jo(n.name, "이/가")} 고향 ${jo(w.towns[d.to].name, "으로/로")} 돌아왔다` },
      { id: "nation", name: "새 나라 세우기", startImp: 5,
        // 여러 사람이 동시에 꿈꿀 수 있다. 다만 야심과 용기가 있어야 이런 꿈을 품는다
        weight: (n, w) => (n.title || n.controller === "player" || n.traits.ambition < 0.72 || n.traits.bravery < 0.45) ? 0 : (n.traits.ambition * 1.5 + n.fame * 0.06) * (n.held !== undefined && w.day - n.held < 240 ? 0.1 : 1) * Math.max(0.3, 1 - A.mindOf(n, A.crownKey(w, n)) / 90),   /* 왕의 말에 마음을 돌린 사람은 한동안 그 약속을 지킨다 */
        init: () => ({}),
        startText: (n, w) => `${jo(n.name, "이/가")} "${w.towns[n.town].name}의 하늘은 너무 좁다. 아무도 살지 않는 땅에 우리만의 나라를 세우겠다"고 선언했다`,
        // 매일: 뜻을 함께할 동료를 모으고, 동료들은 돈을 보탠다
        daily(n, w) {
          const fol = w.alive().filter((x) => x.follows === n.id);
          for (const f of fol) if (f.gold > 12 && f.controller !== "player") { f.gold -= 0.6; n.gold += 0.6; }
          if (w.rng.next() > 0.08) return;
          const cands = w.residents(n.town, true).filter((c) => c.id !== n.id && c.controller !== "player" && !c.follows && !c.title && !c.at_war
            && opinion(c, n.id) >= 20 && (c.traits.ambition + c.traits.bravery > 0.95 || opinion(c, n.id) >= 50 || A.mindOf(c, A.crownKey(w, c)) < 0));   /* 왕에게 실망한 사람은 쉽게 따라나선다 */
          if (!cands.length) return;
          const c = cands.sort((a, b) => opinion(b, n.id) - opinion(a, n.id))[0], k = A.mindOf(c, A.crownKey(w, c));
          if (k > 0 && w.rng.next() < k / 120) return;   /* 왕을 믿는 사람은 망설인다 */
          c.follows = n.id; A._.adjust(c, n.id, 10);
          w.record("follow_founder", `${jo(c.name, "이/가")} 새 나라를 세우겠다는 ${n.name}의 뜻에 함께하기로 했다`, { actor: c.id, target: n.id, town: n.town, imp: 4, sent: 2, wr: 0.5 });
        },
        progress: (n, w) => { const f = w.alive().filter((x) => x.follows === n.id).length; return Math.min(f, 3) / 3 * 0.6 + Math.min(1, n.gold / 120) * 0.4; },
        bias: { work: 1.4, social: 1.5, travel: 0.1, war: 0.5 },
        text: (n, w) => { const f = w.alive().filter((x) => x.follows === n.id); return `아무도 살지 않는 땅에 새 나라를 세우려 한다. 함께하는 사람 ${f.length}명${f.length ? ` (${f.map((x) => x.name).join(", ")})` : ""}, 모은 돈 금화 ${Math.floor(n.gold)}/120`; },
        complete: (n, w) => A.foundNation(n, w) },
      { id: "quiet", name: "조용하고 평온한 삶",
        weight: (n) => (1 - n.traits.ambition) * 0.7 + (n.traits.bravery < 0.4 ? 0.3 : 0),
        progress: (n, w, d) => (w.day - d.since) / 120,
        bias: { rest: 1.6, social: 1.2, war: 0.2, travel: 0.4, steal: 0.5 },
        text: () => "큰일 없이 하루하루를 소중히 보내고 싶어 한다", imp: 1, // 아무 일 없던 것은 소식이 아니다
        done: (n, w) => `${jo(n.name, "은/는")} ${w.towns[n.town].name}에서 큰일 없이 평온한 한 해를 보냈다` },
    ],

    // ------------------------------------------------------------ 세계의 사건
    // ------------------------------------------------------------ 집 공사 (목수에게 맡긴다)
    /* kind: expand(집 넓히기: dx·dw·dh 칸) | roof | wall | floor (style: CONTENT.styles의 키)
     * gold: 목수 품삯, needs: 재료 (없으면 목수가 대신 구해 오고 값을 더 받는다), days: 공사 기간, requires: 먼저 끝나야 하는 공사 */
    renovations: [
      // 넓히기: 어느 쪽으로 넓힐지는 집 둘레에 빈 땅이 있는 방향 중에서 고른다. 넓힐수록 비싸진다 (max번까지)
      { id: "expand", kind: "expand", name: "집 넓히기", gold: 90, needs: { wood: 12, stone: 6 }, days: 3, max: 3 },
      ...Object.keys({ red: 1, blue: 1, green: 1, slate: 1, gold: 1, purple: 1 }).map((k) => ({ id: "roof_" + k, kind: "roof", style: k, gold: 25, needs: { wood: 3 }, days: 1 })),
      ...["plaster", "log", "brick", "stone"].map((k) => ({ id: "wall_" + k, kind: "wall", style: k, gold: 35, needs: { stone: 3 }, days: 2 })),
      ...["wood", "stone", "carpet"].map((k) => ({ id: "floor_" + k, kind: "floor", style: k, gold: 20, needs: { wood: 2 }, days: 1 })),
    ],
    styles: {
      roof: { red: { name: "붉은 기와", c: ["#b8463a", "#93362c"] }, blue: { name: "푸른 기와", c: ["#3f6bb0", "#2f5290"] }, green: { name: "초록 기와", c: ["#4f8a41", "#3c6a31"] },
        slate: { name: "짙은 회색 돌판", c: ["#5a5a66", "#44444e"] }, gold: { name: "황금빛 짚", c: ["#d9b04a", "#b08a2f"] }, purple: { name: "보랏빛 기와", c: ["#8a4fa8", "#6a3a88"] } },
      wall: { plaster: { name: "흰 회벽", c: "#ece4d2" }, log: { name: "통나무 벽", c: "#a8743f" }, brick: { name: "붉은 벽돌", c: "#b85a44" }, stone: { name: "돌벽", c: "#a8a8a0" } },
      floor: { wood: { name: "나무 마루", c: ["#b98a58", "#ad7f50"] }, stone: { name: "돌바닥", c: ["#a8a49a", "#9c988e"] }, carpet: { name: "붉은 카펫", c: ["#a84a4a", "#9a4242"] } },
    },

    worldEvents: [
      { id: "npc_renovation", // 돈이 모인 주민은 목수에게 집을 고쳐 달라고 한다. 목수의 일감이 된다
        when: (w, c) => c.rng.next() < 0.08 && w.alive().some((n) => n.job === "builder"),
        run(w, c) {
          const G = root.Game, S = root.Story, p = w.player;
          // 플레이어가 목수라면 플레이어도 일감을 받는 목수 중 하나다
          const builders = w.alive().filter((n) => n.job === "builder" && !n.at_war && n.jail === 0 && (n.controller !== "player" || (G && n.alive && !n.outside)));
          const b = c.rng.choice(builders); if (!b) return;
          // 집을 고치는 건 그 집 주인이다
          const clients = w.residents(b.town, true).filter((n) => n.id !== b.id && n.gold > 60 && n.controller !== "player" && n.house && (w.assets[n.house] || {}).owner === n.id);
          if (!clients.length) return;
          const n = c.rng.choice(clients);
          const job = A.buildJob(w, n); if (!job) return;
          if (b.controller === "player") { if (S && S.offerBuild && c.rng.next() < 0.35 && !(G.ext(w).missions || []).some((m) => !m.done && m.type === "build")) S.offerBuild(w, n, job); return; }
          if (G) G.startFix(w, n, b, job);   /* 며칠 그 집 앞에서 일한 뒤에 모습이 바뀐다 (game.js finishFix) */
        } },
      { id: "dragon_contact", // 누군가 용의 언어를 알거나, 아주 드물게, 용족이 처음으로 나타난다
        when: (w, c) => !A.seenRace(w, "dragonkin") && (w.alive().some((n) => A.knows(n, "dragon_tongue")) ? c.rng.next() < 0.02 : w.day > 360 && c.rng.next() < 0.0005),
        run(w, c) {
          const speaker = w.alive().find((n) => A.knows(n, "dragon_tongue"));
          const town = speaker && !speaker.at_war ? speaker.town : c.rng.choice(c.openTowns()).id;
          const leader = w.spawn(town, { race: "dragonkin", job: "adventurer", ageYears: 140 });
          Object.assign(leader.traits, { ambition: 0.92, bravery: 0.85 });
          const group = [leader, ...[0, 1, 2].map(() => w.spawn(town, { race: "dragonkin", job: c.rng.choice(["adventurer", "blacksmith", "farmer"]), ageYears: c.rng.randint(40, 200) }))];
          for (const g of group) { g.gold = 60; if (g !== leader) { g.follows = leader.id; c.adjust(g, leader.id, 60); } }
          w.racesSeen.push("dragonkin");
          w.record("contact", speaker
            ? `${jo(speaker.name, "이/가")} 두루마리에서 익힌 용의 언어로 하늘을 향해 외쳤다. 며칠 뒤, 뿔과 비늘을 가진 이방인들, 용족이 ${w.towns[town].name}에 내려왔다`
            : `북쪽 산맥 너머에서 뿔과 비늘을 가진 이방인들이 ${w.towns[town].name}에 나타났다. 사람들은 그들을 ‘용족’이라 불렀다`, { actor: speaker ? speaker.id : leader.id, town, imp: 10, wr: 1, data: { species: "dragonkin" } });
          if (speaker) { speaker.fame += 8; c.adjust(leader, speaker.id, 50); }
          A.foundNation(leader, w); // 그들만의 나라를 세운다 (빈 땅이 없으면 그 마을에 섞여 산다)
        } },
      { id: "festival", // 가을 첫날, 곳간이 넉넉한 마을은 수확 축제를 연다
        when: (w) => w.day % 120 === 60,
        run(w, c) {
          for (const t of c.openTowns()) {
            const people = w.residents(t.id, true);
            if (t.food / Math.max(1, people.length) < 4 || people.length < 3) continue;
            for (let i = 0; i < people.length * 2; i++) { const [a, b] = c.rng.sample2(people); c.adjust(a, b.id, 3); c.adjust(b, a.id, 3); }
            t.food *= 0.92;
            w.record("festival", `${t.name}에서 수확 축제가 열려 밤늦도록 노래가 이어졌다`, { town: t.id, imp: 5, wr: 0.9 });
          }
        } },
      { id: "caravan", // 떠돌이 상단이 가장 굶주린 마을에 곡식을 풀고 간다
        when: (w, c) => w.day - c.last("caravan") > 40 && c.rng.next() < 0.02,
        run(w, c) {
          const t = c.maxBy(c.openTowns(), (x) => -x.food / Math.max(1, w.residents(x.id).length));
          t.food += 40;
          w.record("caravan", `동쪽에서 온 떠돌이 상단이 ${t.name}에 들러 곡식 수레를 풀었다`, { town: t.id, imp: 4, wr: 0.8 });
        } },
      { id: "plague", // 드물게 역병이 돈다. 치유사가 있는 마을은 덜 다친다
        when: (w, c) => w.day - c.last("plague") > 360 && c.rng.next() < 0.004,
        run(w, c) {
          const t = c.rng.choice(c.openTowns());
          const healers = w.residents(t.id, true).filter((h) => c.JOBS[h.job].healer);
          const ev = w.record("plague", `${t.name}에 역병이 돌기 시작했다`, { town: t.id, imp: 7, wr: 1 });
          for (const n of w.residents(t.id)) {
            n.health -= c.rng.uniform(1, healers.length ? 4 : 7);
            if (n.health <= 0) w.die(n, "역병으로", { why: "plague", imp: 5, cause: ev.id });
          }
          for (const h of healers) {
            h.fame += 2;
            if (h.traits.kindness > 0.55 && !A.knows(h, "medicine") && c.rng.next() < 0.35) { // 위기 속에서 지식이 태어난다
              A.learn(h, "medicine");
              w.record("discovery", `${jo(h.name, "이/가")} 역병 환자들을 돌보다 병이 옮는 길을 깨달았다. 이 세계에 ‘의술’이 처음 생겨났다`, { actor: h.id, town: t.id, imp: 7, cause: ev.id, wr: 0.8, data: { skill: "medicine", how: "crisis" } });
            }
            w.record("plague_heal", `${jo(h.name, "이/가")} 밤낮없이 역병에 걸린 ${t.name} 사람들을 돌봤다`, { actor: h.id, town: t.id, imp: 5, cause: ev.id, wr: 0.7 });
          }
        } },
      { id: "bandit_raid", // 굶주린 산적 떼가 마을로: 하루 전 소문, 이튿날 정한 시각에 들이친다. 지난 습격이 처리되지 않았으면(게임 밖) 마을 사람들끼리 맞는다
        when: (w, c) => Object.values(w.raids || {}).some((r) => r.day < w.day) || (c.rng.next() < 0.35 && starving(w).length > 0),
        run(w, c) {
          for (const [tid, r] of Object.entries(w.raids || {})) if (r.day < w.day) A.raidResolve(w, tid);
          const t = starving(w)[0]; if (!t) return;
          (w.raids = w.raids || {})[t.id] = { day: w.day + 1, hour: c.rng.randint(9, 20) };
          w.record("bandit_warn", `길목의 산적 떼가 굶다 못해 ${t.name}으로 내려올 거라는 말이 돈다`, { town: t.id, imp: 4, wr: 0.7 });
        } },
      { id: "bandits", // 산적이 마을 곳간을 노린다. 용감한 싸움꾼이 막아설 수 있다
        when: (w, c) => w.day - c.last("bandits") > 25 && c.rng.next() < 0.012,
        run(w, c) {
          const t = c.rng.choice(c.openTowns().filter((x) => !x.border));
          if (!t) return;
          const ev = w.record("bandits", `산적 떼가 ${t.name} 근처 길목에 나타났다`, { town: t.id, imp: 4, wr: 0.7 });
          const hero = c.maxBy(w.residents(t.id, true).filter((n) => n.controller !== "player" && (c.JOBS[n.job].fighter || n.traits.bravery > 0.75) && n.health > 5), (n) => c.power(w, n) + c.rng.next() * 3);
          if (hero && c.power(w, hero) + c.rng.uniform(0, 6) > 9) {
            hero.fame += 3;
            for (const n of w.residents(t.id)) c.adjust(n, hero.id, 6);
            w.record("bandits_beaten", `${jo(hero.name, "이/가")} 앞장서 산적 떼를 몰아냈다. ${t.name} 사람들이 환호했다`, { actor: hero.id, town: t.id, imp: 6, cause: ev.id, wr: 0.9 });
          } else {
            t.food *= 0.75;
            if (hero) { hero.health = Math.max(1, hero.health - 4); w.record("bandits_won", `${jo(hero.name, "이/가")} 산적에 맞섰지만 크게 다쳤고, 곳간을 털렸다`, { target: hero.id, town: t.id, imp: 5, cause: ev.id, wr: 0.7 }); }
            else w.record("bandits_won", `막아서는 사람이 없어 산적 떼가 ${t.name}의 곳간을 털어 갔다`, { town: t.id, imp: 5, cause: ev.id, wr: 0.7 });
          }
        } },
    ],

    // ------------------------------------------------------------ 처음엔 없는 종족
    /* mix: 두 종족 사이에서 처음 태어나는 순간 이 세계에 생긴다.  hidden: 어떤 계기(접촉 사건)가 있어야 나타난다. */
    races: [
      { id: "halfelf", name: "하프엘프", mix: ["human", "elf"], lifespan: [120, 180], adultAge: 22, gifts: ["language", "art"], tastes: ["berry", "wheat"], haunts: ["hill"], court: 4, market: 8, magic: 0.55, traits: { kindness: 0.05, ambition: 0.05 },
        look: { skin: ["#f6dcc4", "#eecaa8"], ears: "long", hair: ["#d9b25a", "#7a4a26", "#e8e0c8", "#3b2a1e"] },
        bornText: "엘프의 귀와 인간의 눈빛을 가진 아이였다",
        names: ["엘리안", "카엘", "세린", "아르딘", "미렌", "티엘", "로엔", "아셀", "다린", "에스텔", "하린", "이안", "카밀", "루엔", "노아", "페린느", "시리안", "타미르", "유리엘", "제이든"] },
      { id: "dragonkin", name: "용족", hidden: true, knows: ["dragon_tongue"], lifespan: [300, 500], adultAge: 40, gifts: ["magic", "body"], tastes: ["meat"], haunts: ["hill"], court: 10, market: 9, magic: 0.7, traits: { bravery: 0.25, ambition: 0.15, kindness: -0.05 },
        look: { skin: ["#8cc0a0", "#d0906a", "#9aa8e0", "#c8b06a"], horns: "#efe4c8", tail: true, hair: ["#2a3a4a", "#5a2a2a", "#e8e0d0", "#2a4a3a"] },
        names: ["바르크", "이그니아", "쇼르", "타라크", "벨루즈", "카이락", "오르샤", "드라엔", "아즈로", "크세나", "파르나", "그라울", "이르민", "나자르", "라무스", "실카르", "우르사", "베르칸", "야그나", "조하르"] },
    ],
    // ------------------------------------------------------------ 지식과 비술
    /* 지식은 사람이 지닌다. 직업이 가르쳐 주는 지식(teaches)은 그 직업 사람에게 배울 수 있고,
     * lost(비술)는 아무도 모른다: 유적·흙더미의 두루마리, 적의 땅, 또는 위기 속의 깨달음으로만 세상에 나온다. 아는 사람은 친구에게 퍼뜨린다. */
    /* 경험의 대상: 물건(item: 그 물건을 재료로 새 물건을 빚을 수 있다)·자연·현상·원소. demand는 그 대상에서 생긴 직업의 수요.
     * 이 밖에 이 세계의 종족(race:<id>)과 땅(env:<id>)도 대상이 된다. 새 종족이 생기면 대상도 늘어난다 */
    // 농법: 굶주림을 겪은 마을의 솜씨 좋은 농부가 차례로 깨친다 (engine agriLife). 다 익히면 품종 개량이 끝없이 이어진다
    innovations: [
      { id: "rotation", name: "윤작", yield: 0.15, lv: 2, stress: 1, text: "{me:이/가} 같은 밭에 해마다 다른 곡식을 심는 ‘{k}’{k~을/를} 고안했다. {town}의 땅이 비옥해졌다" },
      { id: "manure", name: "퇴비", yield: 0.15, lv: 2, stress: 2, after: ["rotation"], text: "{me:이/가} 가축 분뇨와 풀을 발효시킨 ‘{k}’{k~을/를} 쓰기 시작했다. {town}의 곡식이 굵어졌다" },
      { id: "irrigation", name: "관개", yield: 0.2, lv: 3, stress: 2, after: ["manure"], text: "{me:이/가} 수로를 파 밭에 물을 대는 ‘{k}’{k~을/를} 시작했다. {town}의 밭이 가뭄에 강해졌다" },
      { id: "iron_plow", name: "철제 쟁기", yield: 0.25, lv: 3, stress: 2, with: "blacksmith", after: ["irrigation"], text: "{me:이/가} 대장장이와 함께 땅을 깊이 가는 ‘{k}’{k~을/를} 만들었다. {town}의 밭이 넓어졌다" },
      { id: "terrace", name: "계단식 밭", yield: 0.15, lv: 4, stress: 2, after: ["iron_plow"], text: "{me:이/가} 비탈을 깎아 ‘{k}’{k~을/를} 일궜다. {town}에 밭이 늘었다" },
    ],
    subjects: [
      { id: "grain", name: "곡식", doms: ["nature","heat","art","knowledge"], item: "wheat", color: "#d8b860", names: { heat: ["곡물 구이", "구이 장인", "곡물 굽기", "곡물 구이"], art: ["짚공예", "짚공예가", "짚공예품 제작", "짚공예품"], nature: ["밀 농사", "밀 농부", "밀 재배"], knowledge: ["농학", "농학자", "농사법 강의"] } }, { id: "iron", name: "철", doms: ["heat","craft","art"], item: "stone", color: "#8a8f9a", names: { art: ["금속 장식", "금속 장식가", "금속 장식 제작", "금속 장식품"], heat: ["주조", "주물공", "주물 제작", "주물"], craft: ["철물 제작", "철물공", "철물 제작", "철물"] } }, { id: "wood", name: "나무", doms: ["craft","art","heat","nature"], item: "wood", color: "#8a6238", names: { art: ["나무 조각", "목조각가", "목조각 제작", "목조각"], heat: ["숯 굽기", "숯 장인", "숯 굽기", "숯"], craft: ["가구 제작", "가구 장인", "가구 제작", "원목 가구"], nature: ["원예", "정원사", "정원 관리"] } },
      { id: "herb", name: "약초", doms: ["nature","care","knowledge","magic","craft"], item: "herb", color: "#6a9a4a", names: { care: ["약초 찜질", "약초 의원", "약초 찜질"], knowledge: ["본초학", "본초학자", "약초 감별"], magic: ["약초 주술", "약초 주술사", "약초 주술"], nature: ["약초 재배", "약초 농부", "약초 재배"], craft: ["약재 가공", "약재 장인", "약재 가공", "건조 약재"] } }, { id: "meat", name: "고기", doms: ["heat","art","care"], item: "meat", color: "#b85a4a", names: { heat: ["고기 훈연", "훈연사", "고기 훈연", "훈제 고기"], art: ["정육", "정육점 주인", "고기 손질", "손질한 고기"], care: ["고기 염장", "염장 장인", "고기 염장"] } }, { id: "bread", name: "빵", doms: ["heat","art"], item: "bread", color: "#d8a860", names: { art: ["제과", "과자 장인", "과자 굽기", "과자"], heat: ["화덕 제빵", "화덕 장인", "화덕 빵 굽기", "화덕 빵"] } },
      { id: "food", name: "음식", doms: ["care","art","social","heat"], color: "#c88a4a", names: { care: ["식단 관리", "영양사", "식단 상담"], art: ["상차림", "잔치 요리사", "잔칫상 차리기"], social: ["식당 운영", "식당 주인", "손님 접대"], heat: ["숯불 요리", "숯불 요리사", "숯불구이"] } }, { id: "soil", name: "흙", doms: ["body","knowledge","magic"], color: "#8a6a4a", names: { body: ["토목", "토목공", "땅 다지기"], knowledge: ["지질 조사", "지질학자", "지질 조사"], magic: ["대지 주술", "대지 주술사", "대지 정화"], nature: ["퇴비 제조", "퇴비 상인", "퇴비 제조"] } }, { id: "beast", name: "짐승", doms: ["body","care","nature","knowledge"], item: "hide", color: "#8a6a4a", demand: { pop: 40 }, names: { body: ["사냥", "사냥꾼", "짐승 몰이"], care: ["수의술", "수의사", "가축 진료"], nature: ["방목", "목동", "가축 방목"], knowledge: ["동물학", "동물학자", "동물 습성 강의"] } },
      { id: "coin", name: "돈", doms: ["social","knowledge"], color: "#c8b060", needs: ["debt"], demand: { events: ["loan"], within: 240, n: 5 }, names: { social: ["대부업", "대부업자", "돈 빌려주기"], knowledge: ["회계", "회계사", "장부 정리"] } }, { id: "trade", name: "장사", doms: ["social","knowledge"], color: "#d8b84a", demand: { events: ["caravan"], within: 240, n: 1 }, names: { social: ["거래 중개", "중개인", "거래 중개"], knowledge: ["시세 분석", "시세 분석가", "시세 상담"] } }, { id: "road", name: "길", doms: ["knowledge","body","social"], color: "#a89070", names: { knowledge: ["지리", "길잡이", "길 안내"], body: ["짐 운반", "짐꾼", "짐 운반"], social: ["화물 운송", "운송업자", "화물 운송"] } }, { id: "news", name: "소식", doms: ["social","art"], color: "#c8c0b0", names: { social: ["정보 수집", "정보상", "정보 거래"], art: ["이야기 창작", "이야기꾼", "이야기 공연"] } },
      { id: "battle", name: "전투", doms: ["body","knowledge","care","art"], color: "#a84a4a", demand: { war: true }, names: { body: ["검술", "검술 사범", "검술 지도"], knowledge: ["병법", "전략가", "전술 상담"], care: ["전상 치료", "종군 의원", "부상 치료"], art: ["군가", "종군 시인", "군가 공연"] } }, { id: "law", name: "법", doms: ["social","knowledge"], color: "#8a7ad8", demand: { crime: 5 }, names: { social: ["변론", "변호사", "법률 변호"], knowledge: ["법학", "법학자", "법률 상담"] } }, { id: "ruin", name: "유적", doms: ["knowledge","body"], color: "#9a9070", names: { knowledge: ["고고학", "고고학자", "유적 조사"], body: ["유적 발굴", "발굴가", "유적 발굴"] } },
      { id: "relic", name: "유물", doms: ["magic","social","art","knowledge"], item: "relic", color: "#c8a050", names: { magic: ["유물 각성", "유물 술사", "유물 각성"], social: ["골동품 거래", "골동품상", "골동품 거래"], art: ["유물 복원", "유물 복원가", "유물 복원", "복원한 유물"], knowledge: ["유물 감정", "감정사", "유물 감정"] } }, { id: "potion", name: "물약", doms: ["care","social","magic"], color: "#7ac8b8", names: { care: ["물약 처방", "약사", "물약 처방"], social: ["물약 판매", "약장수", "물약 판매"], magic: ["물약 마법", "마법 약사", "물약 강화"] } }, { id: "light", name: "빛", doms: ["magic","art"], color: "#f0e090", names: { magic: ["빛 마법", "빛 술사", "빛의 축복"], art: ["빛 그림", "빛 화가", "빛 그림 제작"] } },
      { id: "heart", name: "마음", doms: ["care","art","social"], color: "#e8a0a8", names: { care: ["상담", "상담가", "고민 상담"], art: ["작곡", "음유시인", "노래 공연"], social: ["중매", "중매인", "중매"] } }, { id: "star", name: "별", doms: ["knowledge","magic"], color: "#c8c8f0", names: { knowledge: ["점성술", "점성가", "별점 보기"], magic: ["별 마법", "별 술사", "별의 축복"] } }, { id: "house", name: "집", doms: ["art","knowledge","craft"], color: "#a87a4a", names: { art: ["실내 장식", "실내 장식가", "실내 장식"], knowledge: ["풍수", "풍수가", "집터 감정"], craft: ["건축", "대목수", "집 보수"] } }, { id: "body", name: "몸", doms: ["knowledge","body","care"], color: "#e0b090", names: { knowledge: ["해부학", "해부학자", "신체 검진"], body: ["무술", "무술 사범", "무술 지도"], care: ["안마", "안마사", "안마"] } },
      { id: "forest", name: "숲", doms: ["nature","knowledge","magic"], color: "#4a7a3a", names: { nature: ["산림 관리", "숲지기", "산림 관리"], knowledge: ["약초 채집", "약초꾼", "약초 채집"], magic: ["숲 주술", "숲 주술사", "숲의 축복"] } }, { id: "gem", name: "보석", doms: ["magic","social","craft","art"], item: "rough_gem", color: "#6ec6e0", names: { magic: ["보석 마법", "보석 술사", "보석 마력 주입"], social: ["보석 거래", "보석상", "보석 거래"], craft: ["보석 세공", "보석 세공사", "보석 세공", "세공 보석"], art: ["장신구 세공", "장신구 장인", "장신구 제작", "장신구"] } },
    ],
    knowledge: [
      { id: "farming", domain: ["nature", "body"], name: "농사", desc: "땅을 일구고 씨를 뿌려 곡식을 수확한다" },
      { id: "battle", domain: ["body"], name: "무예", desc: "무기를 다루고 몸을 지키는 기술" },
      { id: "wayfind", domain: ["body", "knowledge"], name: "길 찾기", desc: "길을 잘 찾고 오래 걸어도 덜 지친다" },
      { id: "speech", domain: ["social"], name: "화술", desc: "상대의 호감을 얻는 대화 기술" },
      { id: "farming_tools", domain: ["craft"], name: "농기구 제작", desc: "괭이와 물뿌리개를 만든다" },
      // 직업의 손기술: 그 직업으로 일하며 익히고, 업무의 품질을 정한다
      { id: "smithing", domain: ["craft", "heat"], name: "대장 기술", desc: "쇠를 달구고 두드려 도구를 만든다" },
      { id: "baking", domain: ["craft", "heat"], name: "제빵", desc: "반죽을 만들어 알맞게 굽는다" },
      { id: "cooking", domain: ["craft", "heat", "care"], name: "요리", desc: "재료를 손질하고 불을 조절해 음식을 만든다" },
      // practice: 같은 일을 n번 거듭하면 혼자서도 깨우친다
      { id: "woodwork", domain: ["craft", "art"], name: "목공", desc: "나무 가구를 만든다. 목수가 될 수 있다", practice: { stat: "chop", n: 12, text: "나무를 베고 다듬기를 거듭하다 보니 나뭇결을 보는 눈이 생겼다." } },
      { id: "husbandry", domain: ["nature", "care"], name: "축산", desc: "가축을 먹이고 젖을 짜고 털을 깎는다" },
      { id: "weaving", domain: ["craft", "art"], name: "직조", desc: "풀섬유로 바구니와 깔개를 만든다", practice: { stat: "fiber", n: 30, text: "풀을 꼬고 엮는 일이 손에 익었다." } },
      { id: "herbal", domain: ["nature", "knowledge"], name: "약초학", desc: "약초로 연고를 만든다", practice: { stat: "herb", n: 12, text: "약초와 버섯을 많이 다루다 보니 약효를 구별할 수 있게 됐다." } },
      { id: "medicine", domain: ["care", "knowledge"], name: "의술", desc: "병을 치료하는 탕약을 만든다. 의사가 되려면 필요하다", lost: true },
      { id: "rune", domain: ["magic", "craft"], noun: "룬", demand: { war: true }, name: "룬 새기기", desc: "돌에 룬을 새겨 무기를 강하게 한다", lost: true },
      { id: "elixir", domain: ["care", "magic"], noun: "비약", demand: { sick: 4 }, name: "비약 조합", desc: "기력과 체력을 모두 회복하는 비약을 만든다", lost: true },
      { id: "dragon_tongue", name: "용의 언어", desc: "멀리 있는 누군가와 대화할 수 있게 된다", lost: true,
        domain: ["language"], noun: "용언", lang: "dragonkin", vocab: ["불", "하늘", "약속", "길", "물", "산", "벗", "값", "비늘", "알"],
        demand: { race: "dragonkin" } }, // 용족이 이 세계에 나타나면, 이 말을 아는 사람에게 일이 생긴다 (genesis)
      /* 삶에서 태어나는 지식 (born): 오래 한 일, 겪은 일, 사는 곳에서 깨친다. demand가 채워지면 세계 안에서 직업이 된다.
       * jobName·workName: 생길 직업·업무 이름. makes: 물건을 만드는 일. client·effects: 봉사하는 일의 손님과 결과 (없으면 분야대로) */
      { id: "carting", name: "운송", desc: "수레에 짐을 싣고 먼 길을 옮기는 기술", domain: ["body", "knowledge"], noun: "짐", jobName: "짐꾼", workName: "수레 정비", haul: "goods",
        born: { life: ["travel", "road_trouble", "journey"], n: 3, p: 0.004, text: "먼 길을 여러 번 오가며 짐 꾸리는 요령이 생겼다. ‘{k}’{k:을/를} 익혔다" },
        demand: { gap: 2 }, client: null, effects: { gold: [1, 2] } },
      { id: "coaching", name: "마차 운전", desc: "여행자를 태우고 마을 사이를 오가는 기술", domain: ["body", "social"], noun: "마차", jobName: "마부", workName: "말 돌보기", haul: "people",
        born: { life: ["travel", "road_trouble", "journey"], n: 3, p: 0.003, text: "먼 길을 오가며 말 다루는 법과 길을 익혔다. ‘{k}’{k:을/를} 할 줄 알게 되었다" },
        demand: { events: ["travel", "road_trouble", "journey"], within: 120, n: 8 }, client: null, effects: { gold: [1, 2] } },
      { id: "field_surgery", name: "봉합술", desc: "전장에서 배운, 깊은 상처를 꿰매 치료하는 기술", domain: ["care", "body"], noun: "상처", jobName: "야전 의원", workName: "상처 봉합",
        born: { flag: "veteran", p: 0.0015, text: "전선에서 동료의 상처를 꿰매며 ‘{k}’{k:을/를} 익혔다" },
        demand: { war: true }, client: "sick", effects: { heal: 5, gold: [1, 4], rel: 8, record: { kind: "cure", text: "{me:이/가} 깊은 상처를 입은 {client:을/를} 치료해 살렸다", imp: 3, p: 0.2 } } },
      { id: "bilingual", name: "외국어", desc: "다른 종족과 다른 나라의 말을 한다", domain: ["language", "social"], noun: "말", jobName: "통역사", workName: "통역",
        born: { mixed: 4, p: 0.0008, text: "다른 종족 이웃들과 어울려 살다 보니 두 나라 말을 모두 하게 됐다" },
        demand: { nations: 4, events: ["caravan", "contact", "independence", "nation_founded"], within: 240, n: 2 }, client: "foreign", effects: { gold: [2, 5], bond: 3, rel: 5, record: { kind: "interpret", text: "{me:이/가} 다른 나라에서 온 {client}의 말을 통역해 오해를 풀었다", imp: 3, p: 0.1 } } },
      { id: "statecraft", name: "외교", desc: "나라 사이의 문제를 다루는 기술", domain: ["social", "knowledge"], noun: "외교", jobName: "외교관", workName: "사신 접대",
        born: { fame: 25, p: 0.0012, text: "이름이 알려지며 여러 나라 사람을 만나다 보니 ‘{k}’{k:을/를} 알게 되었다" },
        demand: { nations: 4, events: ["war_start", "independence", "nation_founded", "liberation"], within: 360, n: 1 }, client: "foreign", effects: { gold: [3, 7], bond: 4, fame: 2, record: { kind: "diplomacy", text: "{me:이/가} 다른 나라에서 온 {client:과/와} 마주 앉아 두 나라 사이의 오해를 풀었다", imp: 4, p: 0.12 } } },
      { id: "law", name: "법", desc: "다툼과 범죄를 판결하는 규칙", domain: ["social", "knowledge"], noun: "법", jobName: "재판관", workName: "재판",
        born: { life: ["report", "arrest", "theft", "revenge"], n: 2, p: 0.0015, text: "죄와 다툼을 여러 번 겪으며 옳고 그름을 가리는 ‘{k}’{k:을/를} 만들기 시작했다" },
        demand: { crime: 7, within: 120 }, client: "any", effects: { rel: 5, gold: [2, 5], fame: 1, record: { kind: "judgment", text: "{me:이/가} {town}의 다툼을 법에 따라 판결했다", imp: 3, p: 0.12 } } },
      { id: "letters", name: "읽고 쓰기", desc: "글을 읽고 쓰는 능력. 아이들은 글방에서 사제나 어른에게 배운다", domain: ["knowledge", "language"], noun: "글" },
      { id: "reckoning", name: "회계", desc: "곳간과 장부를 관리하는 기술", domain: ["knowledge", "social"], noun: "회계", jobName: "장부 관리인", workName: "곳간 장부 정리",
        born: { job: "merchant", lv: 3, p: 0.0012, text: "오래 장사하며 회계를 익혀 마을 곳간까지 관리할 수 있게 되었다" },
        demand: { pop: 80, events: ["food_worry", "granary_open", "food_aid"], within: 240, n: 2 }, client: null, effects: { food: 6, gold: [2, 5], record: { kind: "ledger", text: "{me:이/가} {town} 곳간 장부를 바로잡아 새는 곡식을 막았다", imp: 3, p: 0.1 } } },
    ],
    loot: [ // 유적(ruin)·흙더미(mound)·황무지 유적(waste)에서 나오는 것. w: 비중
      { id: null, w: 5, text: "흙과 돌 부스러기뿐이었다" },
      { id: "stone", n: [2, 4], w: 4 }, { id: "old_coin", n: [1, 3], w: 5 }, { id: "relic", n: [1, 2], w: 2 },
      { id: "scroll_medicine", w: 1 }, { id: "scroll_rune", w: 1 }, { id: "scroll_elixir", w: 1 },
      { id: "scroll_dragon", w: 0.7, where: ["ruin", "waste"] },
    ],
    /* 혼례와 장례의 풍습: 종족마다(없으면 그 종족 문화가 귀하게 여기는 것마다) 자리와 모습이 다르다.
     *  place: temple·forge·square·meadow·hill·river (마을 안 건물이나 마을 밖 자리), text: 사건 문장에 들어가는 모습 */
    rites: {
      human: { wedding: { place: "temple", text: "신전에서 사제의 축복을 받고 광장에서 잔치를 벌였다" }, funeral: { place: "temple", text: "신전 뒤뜰에 묻고 사흘 밤 촛불을 밝혔다" } },
      elf: { wedding: { place: "meadow", text: "오래된 나무 아래에서 별빛을 두고 백 년의 맹세를 나눴다" }, funeral: { place: "meadow", text: "숲가에 묻고 그 위에 어린 나무를 심었다" } },
      dwarf: { wedding: { place: "forge", text: "대장간 불 앞에서 서로에게 만들어 준 쇠반지를 끼워 주었다" }, funeral: { place: "square", text: "돌무덤을 쌓고 비석에 이름과 업적을 새겼다" } },
      beastkin: { wedding: { place: "square", text: "온 마을이 둘러앉아 밤늦도록 노래하며 둘을 맞았다" }, funeral: { place: "hill", text: "언덕에서 불에 태워 재를 바람에 날려 보냈다" } },
      halfling: { wedding: { place: "square", text: "광장에 긴 식탁을 펴고 하루 종일 먹고 마셨다" }, funeral: { place: "meadow", text: "들꽃 언덕에 묻고 저마다 그 사람과의 우스운 일을 하나씩 이야기했다" } },
      byValue: {
        honor: { wedding: { place: "square", text: "광장에서 서로의 칼에 맹세를 걸었다" }, funeral: { place: "square", text: "칼과 방패를 함께 묻고 이름을 크게 세 번 불렀다" } },
        wealth: { wedding: { place: "market", text: "시장에서 두 집안의 금화를 한 상자에 합쳐 보였다" }, funeral: { place: "temple", text: "가진 것을 마을 사람들에게 하나씩 나눠 주며 보냈다" } },
        harmony: { wedding: { place: "square", text: "온 마을이 음식을 한 가지씩 들고 와 나눠 먹었다" }, funeral: { place: "meadow", text: "모두 손을 잡고 둥글게 서서 말없이 배웅했다" } },
        lore: { wedding: { place: "temple", text: "두 사람의 이름을 마을 책에 나란히 적었다" }, funeral: { place: "temple", text: "그 사람의 이야기를 책에 적어 신전에 두었다" } },
        wild: { wedding: { place: "river", text: "냇물에 함께 발을 담그고 첫 열매를 나눠 먹었다" }, funeral: { place: "meadow", text: "흙으로 돌려보내고 씨앗을 뿌렸다" } },
        craft: { wedding: { place: "forge", text: "서로를 위해 손수 만든 물건을 주고받았다" }, funeral: { place: "square", text: "그 사람이 만든 물건들을 광장에 늘어놓고 하나씩 기렸다" } },
      },
    },
    /* 생김새: 거울의 자리와 고를 거리 (docs/UI_CHARACTER.md 6장). 새 옷은 art/에 그림을 그리고 wardrobe에 한 줄.
     * 자리: id(look 칸), tab, name, kind(pick·toggle·color), thumb(face·eyes·body·item: 칸 그림, item은 그 옷만), color(색을 담을 look 칸), swatch(추천 칸 묶음), none(안 고를 수 있다), need(겨레 특징)
     * 고를 거리: id(그림 이름), slot, name, from(start · job:일 · hero · shop …), tint(색을 고를 수 있나), art16(16px 그림), race, rare(주사위에서 빼기), base(몸에 그려져 따로 조각이 없다) */
    lookSlots: [
      { id: "style", tab: "머리", name: "머리", color: "hair", swatch: "hair" },
      { id: "skin", tab: "얼굴", name: "피부", kind: "color", color: "skin", swatch: "skin" },
      { id: "eyeShape", tab: "얼굴", name: "눈", thumb: "eyes", color: "eye", swatch: "eye" },
      { id: "brow", tab: "얼굴", name: "눈썹", thumb: "eyes" },
      { id: "lash", tab: "얼굴", name: "속눈썹", kind: "toggle", p: 0.45, thumb: "eyes" },
      { id: "blush", tab: "얼굴", name: "볼 홍조", kind: "toggle", p: 0.5 },
      { id: "beast", tab: "얼굴", name: "귀·꼬리", need: "ears:animal" },
      { id: "beard", tab: "얼굴", name: "수염", need: "beard", none: true, noneP: 0.15 },
      { id: "horns", tab: "얼굴", name: "뿔", need: "horns", color: "hornC", swatch: "horn" },
      { id: "marks", tab: "얼굴", name: "무늬", need: "marks", none: true, color: "markC", swatch: "mark" },
      { id: "top", tab: "옷", name: "윗옷", thumb: "item", color: "topC", swatch: "cloth" },
      { id: "bottom", tab: "옷", name: "아래", thumb: "item", color: "bottomC", swatch: "cloth" },
      { id: "over", tab: "옷", name: "덧옷", thumb: "item", none: true, noneP: 0.6, color: "overC", swatch: "cloth" },
      { id: "hat", tab: "옷", name: "모자", thumb: "item", none: true, noneP: 0.55, color: "hatC", swatch: "cloth" },
    ],
    wardrobe: [
      ...[["short", "짧은"], ["bob", "단발"], ["long", "긴"], ["spiky", "뻗친"], ["curly", "곱슬"], ["bun", "올린"], ["pony", "묶은"], ["braid", "땋은", "long"]].map(([id, name, art16]) => ({ id, slot: "style", name, from: "start", art16 })),
      ...[["round", "둥근"], ["doll", "인형"], ["calm", "차분"], ["sharp", "날카"], ["gentle", "순한"], ["dot", "점"], ["wide", "큰"], ["smile", "웃는"], ["squint", "가는"], ["slit", "세로"]].map(([id, name]) => ({ id, slot: "eyeShape", name, from: "start" })),
      ...[["none", "없음"], ["flat", "곧은"], ["thin", "가는"], ["stern", "엄한"], ["worry", "근심"], ["thick", "굵은"]].map(([id, name]) => ({ id, slot: "brow", name, from: "start" })),
      ...[["cat", "고양이"], ["fox", "여우"], ["wolf", "늑대"], ["dog", "개"], ["rabbit", "토끼"], ["bear", "곰"]].map(([id, name]) => ({ id, slot: "beast", name, from: "start" })),
      { id: "beard", slot: "beard", name: "긴", from: "start" }, { id: "beard_short", slot: "beard", name: "짧은", from: "start" },
      ...[["long", "긴"], ["short", "작은"], ["curl", "말린"], ["crown", "왕관"]].map(([id, name]) => ({ id, slot: "horns", name, from: "start" })),
      ...[["spots", "점"], ["stripes", "줄"], ["scales", "비늘"]].map(([id, name]) => ({ id, slot: "marks", name, from: "start" })),
      { id: "shirt", slot: "top", name: "셔츠", from: "start", tint: true }, { id: "tunic", slot: "top", name: "튜닉", from: "start", tint: true }, { id: "robe", slot: "top", name: "로브", from: "start", tint: true, rare: true },
      { id: "pants", slot: "bottom", name: "바지", from: "start", tint: true, base: true }, { id: "skirt", slot: "bottom", name: "치마", from: "start", tint: true },
      { id: "apron", slot: "over", name: "앞치마", from: "start", tint: true }, { id: "vest", slot: "over", name: "조끼", from: "start", tint: true }, { id: "overalls", slot: "over", name: "멜빵", from: "start", tint: true },
      ...[["straw", "밀짚", 0, "straw"], ["cap", "모자", 1, "cap"], ["beanie", "털모자", 1, "cap"], ["bandana", "두건", 1, "bandana"], ["felt", "펠트", 1, "cap"], ["kerchief", "머릿수건", 1, "bandana"],
        ["feather", "깃털", 1, "cap"], ["flower", "꽃", 0, null], ["ribbon", "리본", 0, null], ["hood", "후드", 1, "hood"]].map(([id, name, tint, art16]) => ({ id, slot: "hat", name, from: "start", tint: !!tint, art16 })),
      { id: "wizard", slot: "hat", name: "마법사", from: "job:alchemist", tint: true, art16: "wizard" },
      { id: "chef", slot: "hat", name: "요리사", from: "job:baker", art16: "chef" },
      { id: "helmet", slot: "hat", name: "투구", from: "job:guard", art16: "helmet" },
      { id: "veil", slot: "hat", name: "베일", from: "job:beekeeper", art16: "crown" },
      { id: "circlet", slot: "hat", name: "작은 관", from: "hero", art16: "crown" },
    ],
    lookSwatches: [
      { id: "all", hair: ["#2a2a2a", "#3b2a1e", "#5a3a22", "#7a4a26", "#a86a3a", "#c8823a", "#d9b25a", "#f0e2a8", "#e8e8e0", "#a33a2a", "#c85a6a", "#5a3d7a", "#3a5a8a", "#4a7a5a"],
        skin: ["#f8e2cf", "#f6d3b3", "#eec09a", "#e9c49a", "#d9a47c", "#c98e64", "#b97f57", "#8e5a3a", "#6a4028"],
        eye: ["#2a1e16", "#5a3a22", "#6a3a1a", "#2b4a7a", "#4a7ac0", "#3d6a3a", "#6aa05a", "#7a6a3a", "#5a5a6a", "#8a3a6a", "#c08a2a", "#c04030"],
        cloth: ["#f0ead8", "#c8c0a8", "#8a8f9a", "#3a3a42", "#7a3a3a", "#c04a4a", "#d0803a", "#e0c060", "#6f8f33", "#3a7a5a", "#3a6a8a", "#3d4a8a", "#6a4a8a", "#a05a8a", "#7a5230", "#5a3d28"],
        horn: ["#efe4c8", "#c8b89a", "#8a7a6a", "#3a3a42", "#a0c0d0", "#c08a6a"], mark: ["#5a3a22", "#3a3a42", "#8a5a3a", "#c8a070", "#6a8a6a", "#7a6aa0"] },
      { id: "human", skin: ["#f8e2cf", "#e9c49a", "#c98e64", "#8e5a3a", "#6a4028"] },
      { id: "elf", hair: ["#bfe0a0", "#a8d8e8", "#f4c8d8", "#e0d0a0", "#c8d8f0", "#8aa8c8", "#6a8a5a", "#3b2a1e", "#7a4a26", "#2a2a3a"], skin: ["#e8d0c0", "#f0e8e0", "#e0c8b0", "#d8e4d0"] },
      { id: "dwarf", hair: ["#c8603a", "#5a2a1a", "#2a2020", "#8a8a80", "#e8e0d0", "#b87a4a", "#7a4a26"], skin: ["#f0c8a0", "#c98e64", "#a86a48"] },
      { id: "beastkin", hair: ["#e0a050", "#f0f0e8", "#8a8a8a", "#d0b090", "#5a3a2a", "#2a2020", "#b05a2a", "#c8a070"], skin: ["#f0d0a8", "#c8946a", "#a87850"] },
      { id: "halfling", hair: ["#d9b25a", "#a33a2a", "#3b2a1e", "#e0a050", "#5a3a22"], skin: ["#f8dcc0", "#d9a47c", "#b97f57"] },
      { id: "dragonkin", hair: ["#1a1a2a", "#8a2a3a", "#2a5a7a", "#6a5a9a", "#c8c0b0", "#3a6a4a"], skin: ["#a0c8c0", "#c08ab0", "#8a9a7a", "#e0a080", "#6a7ab0", "#b0a080"] },
    ],
    /* 생각 (docs/DIVERSITY.md 8장): 비슷한 일을 거듭 겪으면 그 일들이 모여 생각 하나가 된다. 겨레를 보는 눈은 사건의 정(sent)에서 저절로 나온다(engine.js ponder)
     * from: 사건 → { to 당한 사람 · by 한 사람 · both 둘 다 · kin 떠난 이의 식구와 벗 · here 그 마을 사람 · realm 싸우는 두 나라 사람 · all 모두 } 만큼 쌓인다
     * lens: 같은 일도 성격에 따라 달리 새긴다 (v < 0 나쁜 일)
     * up · down: { word 한 낱말, text 소식, say 하는 말, mood 마을의 말 } */
    minds: {
      trust: { name: "사람", lens: (t, v) => (v < 0 ? 1.4 - t.kindness * 0.8 : 0.6 + t.kindness * 0.8),
        from: { theft: { to: -22 }, caught: { to: -14 }, theft_unknown: { to: -14 }, cheat: { to: -22 }, stood_up: { to: -9 }, gossip: { to: -8 }, insult: { to: -12 }, promise_broken: { to: -20 }, debt_default: { lent: -22 }, debt_late: { lent: -9 }, murder: { kin: -22 },
          help: { to: 8 }, care: { to: 14 }, gift: { to: 4 }, forgive: { to: 14 }, reconcile: { both: 12 }, friendship: { both: 7 } },
        up: { word: "사람을 신뢰", text: "사람을 신뢰하게 되었다", say: ["살아 보니 사람은 서로 돕더라고요.", "세상에 좋은 사람이 더 많아요. 제가 겪어 봤어요."], ask: "요즘 사람들한테 참 잘하던데요. 원래 그렇게 사람을 잘 믿어요?", yes: "사람은 믿을 만해요", no: "그냥 운이 좋았어요" },
        down: { word: "사람을 불신", text: "사람을 쉽게 믿지 않게 되었다", say: ["사람 말은 반만 믿기로 했어요.", "몇 번 데고 나니까 누굴 믿기가 어려워요."], ask: "그렇게 여러 번 당하고도 사람을 믿어요?", yes: "이제 쉽게 안 믿으려고요", no: "그래도 믿어 볼래요" } },
      love: { name: "사랑", lens: (t, v) => (v < 0 ? 1.3 - t.bravery * 0.6 : 0.7 + t.kindness * 0.6),
        from: { rejected: { by: -24 }, breakup: { both: -26 }, divorce: { both: -45 }, cheat: { to: -40 }, stood_up: { to: -4 }, lovers: { both: 16 }, engaged: { both: 8 }, marriage: { both: 20 } },
        up: { word: "낭만주의", text: "사랑의 힘을 믿게 되었다", say: ["좋은 사람 하나 만나면 세상이 달라져요.", "좋아하는 사람 있으면 망설이지 말고 말하세요. 저도 그랬어요."], ask: "요즘 얼굴이 폈네요. 사랑이 그렇게 좋아요?", yes: "좋은 짝 하나면 충분해요", no: "아직은 모르겠어요" },
        down: { word: "연애에 회의적", text: "당분간 연애를 하지 않기로 했다", say: ["당분간 누굴 좋아하진 않으려고요.", "혼자가 편해요. 정말이에요."], ask: "이제 누굴 만나는 건 싫어졌어요?", yes: "당분간은 혼자가 좋아요", no: "언젠가 또 만나겠죠" } },
      war: { name: "전쟁", lens: (t, v) => (v < 0 ? Math.max(-0.9, Math.min(1.3, (0.65 - t.bravery) * 2.6)) : 1),   /* 같은 상처에서 겁 많은 사람은 질리고, 담 큰 사람은 각오를 다진다 */
        from: { war_death: { kin: -30 }, raid: { here: -14 }, fall: { here: -45 }, conquest: { here: -26, realm: -5 }, natwar_start: { here: -14, realm: -6 }, old_days: { here: -16, realm: -8 }, border_clash: { here: -7 }, storm_warn: { here: -6 }, refuge: { by: -16 }, return: { by: -18 }, storm_held: { here: 14 }, liberation: { here: 16 }, victory: { all: 9 } },
        up: { word: "항전 의지", text: "다시 쳐들어오면 맞서 싸우기로 결심했다", say: ["앉아서 당하느니 나가서 막을래요.", "또 오라고 해요. 이번엔 안 물러나요."], ask: "그 일을 겪고도 또 나설 거예요?", yes: "앉아서 당하진 않을래요", no: "이제 싸움은 싫어요", mood: "우리 마을 사람들은 또 쳐들어오면 다 같이 나서겠대요." },
        down: { word: "전쟁 반대", text: "전쟁이라면 무조건 반대하게 되었다", say: ["싸움이라면 이제 지긋지긋해요.", "누가 이기든 그만했으면 좋겠어요. 남는 게 없잖아요."], ask: "싸움이라면 이제 진저리가 나죠?", yes: "이제 그만 싸웠으면 해요", no: "그래도 막을 건 막아야죠", mood: "우리 마을 사람들은 싸움 얘기만 나와도 고개를 저어요." } },
      crown: { name: "왕", lens: (t, v) => (v < 0 ? 0.6 + t.ambition * 0.8 : 1.4 - t.ambition * 0.8),   /* 다스리는 왕마다 따로 쌓인다 */
        from: { food_worry: { here: -9 }, starve_death: { here: -9 }, raid: { here: -8 }, fall: { here: -30 }, natwar_start: { realm: -10 }, tribute: { all: -7 }, broken_up: { here: -24 }, truce_refused: { all: -10 },
          granary_open: { here: 13 }, food_aid: { here: 22 }, held: { here: 18 }, natwar_peace: { realm: 12 }, natwar_truce: { realm: 12 }, natwar_repelled: { here: 16, realm: 4 }, storm_held: { here: 8 }, liberation: { here: 30 } },
        up: { word: "국왕 지지", text: "국왕을 지지하게 되었다", say: ["우리 왕은 어려울 때 모른 척하지 않아요.", "왕이 바뀌지 않았으면 좋겠어요."], ask: "이 나라 왕, 믿을 만하다고 생각해요?", yes: "좋은 왕이에요", no: "아직은 더 두고 봐야죠", mood: "우리 마을 사람들은 왕 얘기가 나오면 얼굴이 펴요." },
        down: { word: "국왕 불신", text: "국왕에게 실망했다", say: ["왕은 우리가 어떻게 사는지 몰라요.", "왕이 우리를 잊은 것 같아요."], ask: "왕한테 실망한 사람이 많아요. 당신도 그래요?", yes: "저도 실망했어요", no: "왕도 사정이 있겠죠", mood: "우리 마을 사람들은 왕이 우리를 잊었대요." } },
      race: { name: "종족", lens: (t, v) => (v < 0 ? 1.5 - t.kindness : 0.5 + t.kindness), from: {},
        up: { word: "{r} 우호", text: "{r}에게 호감을 갖게 되었다", say: ["{는} 정이 많아요. 겪어 보면 알아요.", "{r} 이웃이 있으면 든든해요."], ask: "{이랑} 잘 어울리네요. {r} 사람들이 좋아요?", yes: "정이 많은 사람들이에요", no: "사람마다 다르죠", mood: "우리 마을은 {이랑} 한 식구처럼 지내요." },
        down: { word: "{r} 경계", text: "{를} 경계하게 되었다", say: ["{r} 사람들하고는 잘 안 맞더라고요.", "{이랑}은 말을 아끼게 돼요. 몇 번 데었거든요."], ask: "{이랑}은 좀 서먹해 보이던데, 무슨 일 있었어요?", yes: "저랑은 잘 안 맞아요", no: "사람마다 다르죠", mood: "우리 마을은 {이랑} 좀 서먹해요." } },
    },
    // 새 사건 종류가 신문의 어느 지면에 실리는지
    eventKinds: {
      mind: "사람들",
      festival: "마을 소식", caravan: "경제", plague: "사건·사고", plague_heal: "사람들", bandits: "사건·사고", bandits_beaten: "사건·사고", bandits_won: "사건·사고", bandit_warn: "사건·사고", bandit_raid: "사건·사고", bandits_robbed: "사건·사고",
      renovate: "경제", renovate_done: "사람들", discovery: "사람들", learn: "사람들", independence: "전황", held: "전황", broken_up: "전황", race_born: "사람들", contact: "전황",
      dream_done: "사람들", divorce: "사람들", dream_lost: "사람들", dream_start: "사람들", feast: "사람들",
      engaged: "사람들", burial: "사람들", rite_off: "사람들", build_start: "마을 소식", build_done: "마을 소식", town_dev: "마을 소식", herd_lost: "사건·사고", herd_born: "마을 소식", apprentice_done: "사람들",
      ill: "사람들", care: "사람들", retire: "사람들", support: "사람들", estate: "경제",
      ties: "전황", border_clash: "전황", envoy: "전황", natwar_start: "전황", conquest: "전황", natwar_repelled: "전황", natwar_peace: "전황", natwar_truce: "전황", old_days: "전황", post_taken: "전황", refuge: "전황", supply: "전황", truce_refused: "전황", lord_watch: "전황", mediate: "전황", skirmish: "전황", served: "사람들", dodge: "사람들", desert: "사람들", chief: "마을 소식",
      nation_founded: "전황", follow_founder: "사람들", granary_open: "마을 소식", food_aid: "경제", food_worry: "마을 소식", job_born: "경제", founding: "전황",
    },
  });

  /* 일의 행동 (docs/WORK_STEPS.md 3장). 행동마다 [이름, 기본 장소, 기본 도구(아이템 id, ""는 맨손), 도구 출처, 몸짓, 대신할 조작 부품].
   * 몸짓은 render.js WORK_SEQ의 이름 (walk 걷기 · stand 서기 · none 없음은 따로 그리지 않는다).
   * 도구 아이템이 아직 게임에 없거나(곡괭이·빗자루…) 그 마을에 장소가 없으면, 그 단계는 대신할 조작 부품(미니게임)으로 한다.
   * 목록 밖의 일이 필요하면 여기에 한 줄을 더한다. craft(손맛)는 단계의 mg가 곧 미니게임이다 */
  const ACT_ROWS = {
    /* 3-1 밭 · 짐승 */
    till: ["갈기", "farm", "hoe", "own", "till", "rhythm"], plant: ["심기", "tilled", "seed_turnip", "given", "crouch", "measure"],
    water: ["물 주기", "planted", "can", "own", "crouch", "gauge"], weed: ["잡초 뽑기", "weedy", "", "none", "crouch", "observe"],
    feed: ["거름 주기", "farm", "manure", "given", "crouch", "measure"], reap: ["수확", "ripe", "sickle", "own", "till", "timing"],
    pick: ["따기", "bush", "basket", "own", "raise", "timing"], collect: ["모으기", "coop", "pail", "own", "crouch", "observe"],
    herd: ["몰기", "meadow", "crook", "own", "wave", "rhythm"], groom: ["손질", "beast", "shears", "own", "crouch", "grind"],
    /* 3-2 숲 · 들 · 물 */
    chop: ["베기", "tree", "axe", "own", "ham", "rhythm"], mine: ["캐기", "rock", "pickaxe", "own", "ham", "rhythm"],
    dig: ["파기", "ground", "hoe", "own", "till", "rhythm"], gather: ["줍기", "forage", "", "none", "crouch", "observe"],
    fish: ["낚기", "shore", "rod", "own", "raise", "timing"], hunt: ["사냥", "wild", "stone_spear", "own", "raise", "react"],
    draw: ["물 긷기", "well", "pail", "own", "crouch", "gauge"], scout: ["둘러보기", "spots", "", "none", "wave", "observe"],
    /* 3-3 나르기 · 길 · 지키기 */
    carry: ["나르기", "bench", "", "given", "walk", "memory"], deliver: ["전하기", "client", "letter", "given", "wave", "memory"],
    fetch: ["받아 오기", "away", "", "none", "walk", "memory"], visit: ["순찰", "spots", "", "none", "wave", "observe"], search: ["수색", "spots", "", "none", "wave", "observe"],
    stand: ["지키기", "gate", "stone_spear", "own", "stand", "react"], escort: ["호위", "away", "sword", "own", "walk", "react"],
    fight: ["싸우기", "here", "sword", "own", "none", "react"],
    /* 3-4 집 · 가게 · 마을 */
    clean: ["쓸기", "work", "broom", "own", "sweep", "rhythm"], light: ["불 켜기", "lamp", "lantern", "own", "raise", "timing"],
    repair: ["고치기", "broken", "hammer", "own", "ham", "rhythm"], build: ["건설", "site", "hammer", "own", "ham", "rhythm"],
    paint: ["칠하기", "wall", "brush", "own", "sweep", "trace"], stock: ["진열", "shelf", "", "given", "crouch", "memory"],
    sell: ["판매", "counter", "", "own", "wave", "talk"], buy: ["구매", "market", "", "given", "wave", "talk"],
    cook: ["상차림", "client", "meal", "own", "stir", "measure"],
    /* 3-5 사람 · 말 · 앎 · 믿음 · 마법 */
    talk: ["말 걸기", "client", "", "none", "wave", "talk"], give: ["건네기", "client", "", "given", "wave", "talk"],
    ask: ["물어보기", "folk", "", "none", "wave", "observe"], announce: ["알리기", "square", "paper", "given", "wave", "memory"],
    tend: ["간호", "patient", "potion", "given", "crouch", "gauge"], teach: ["가르치기", "pupil", "book", "own", "read", "talk"],
    read: ["읽기", "desk", "book", "own", "read", "match"], write: ["기록", "desk", "brush", "own", "read", "match"],
    pray: ["기도", "altar", "", "none", "pray", "memory"], bless: ["축복", "client", "holy", "own", "pray", "talk"],
    perform: ["공연", "stage", "lute", "own", "wave", "rhythm"], sense: ["감지", "spots", "staff_wood", "own", "raise", "observe"],
    cast: ["걸기", "client", "staff_wood", "own", "raise", "gauge"], inscribe: ["새기기", "stone", "chisel", "own", "ham", "trace"],
    /* 3-5b 사회 · 다스림 · 소식 */
    witness: ["관찰", "event", "", "none", "wave", "observe"], interview: ["취재", "involved", "notebook", "own", "read", "talk"],
    persuade: ["설득", "folk", "", "none", "wave", "talk"], negotiate: ["협상", "envoy", "", "none", "wave", "talk"],
    mediate: ["중재", "feud", "", "none", "wave", "observe"], speak: ["연설", "square", "", "none", "raise", "rhythm"],
    convene: ["소집", "hall", "", "none", "wave", "memory"], translate: ["통역", "foreigner", "", "none", "wave", "match"],
    publish: ["출판", "press", "", "own", "read", "match"],
    /* 3-5c 더 넓힌 행동 */
    track: ["추적", "trail", "", "none", "crouch", "observe"], trap: ["덫 놓기", "shore", "trap", "own", "crouch", "timing"],
    tame: ["길들이기", "beast", "meat", "given", "wave", "rhythm"], wash: ["빨기", "well", "pail", "own", "crouch", "rhythm"],
    serve: ["접대", "client", "tray", "own", "wave", "memory"], bury: ["매장", "grave", "shovel", "own", "till", "memory"],
    appraise: ["감정", "goods", "loupe", "own", "read", "observe"], levy: ["징수", "house", "ledger", "own", "wave", "talk"],
    arrest: ["체포", "wanted", "sword", "own", "none", "react"], sneak: ["정찰", "house", "", "none", "crouch", "react"],
    chart: ["지도 그리기", "spots", "paper", "own", "read", "trace"], douse: ["불 끄기", "fire", "pail", "own", "raise", "rhythm"],
    drive: ["몰기", "away", "cart", "own", "none", "memory"], divine: ["점 보기", "client", "cards", "own", "read", "observe"],
    /* 3-6 손맛 */
    craft: ["손질", "bench", "", "own", "job", ""],
  };
  A.CONTENT.workActs = Object.fromEntries(Object.entries(ACT_ROWS).map(([id, [name, at, tool, from, mo, fb]]) => [id, { id, name, at, tool, from, mo, fb }]));
  /* 장소 낱말 (3-7). 행동의 기본 장소가 이 가운데 하나다 */
  A.CONTENT.workPlaces = {
    farm: "일터 밭", tilled: "갈린 칸", planted: "심은 칸", ripe: "다 자란 칸", weedy: "잡초 칸", meadow: "풀밭", shore: "물가", tree: "나무", rock: "바위", forage: "채집 자리", ground: "아무 땅",
    bush: "덤불", coop: "닭장", wild: "숲 · 들", trail: "흔적",
    anvil: "모루", oven: "화덕", pot: "솥", bench: "작업대", loom: "베틀", desk: "책상", altar: "제단", counter: "계산대", well: "우물", shelf: "선반", granary: "곳간", stage: "무대", board: "알림판", press: "인쇄소", hall: "회관",
    work: "일터", inn: "여관", temple: "신전", forge: "대장간", market: "시장", guild: "길드", tavern: "주점", house: "집", gate: "성문", away: "다른 마을", square: "광장", lamp: "등", broken: "망가진 것", site: "공사 터", wall: "벽", stone: "돌 · 문", grave: "묘지", fire: "불난 건물", goods: "물건",
    client: "손님", folk: "마을 사람", patient: "환자", child: "아이", pupil: "견습", chief: "촌장", beast: "짐승", wanted: "수배자",
    event: "최근 사건 현장", involved: "사건 속 인물", worried: "걱정하는 주민", foreigner: "다른 종족 손님", envoy: "사절", feud: "사이 나쁜 두 사람",
    spots: "표시한 곳", here: "그 자리",
  };
})(typeof window !== "undefined" ? window : globalThis);
