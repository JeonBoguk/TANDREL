/* 탄드렐 세계 시뮬레이션 엔진 (Python 프로토타입의 JavaScript 이식판)
 * - 모든 일은 Event로 기록되고 cause로 이어진다 (이야기의 축적)
 * - 플레이어도 controller === "player"인 NPC 하나다 (플레이어의 자유)
 * - 세계 상태 전체를 JSON으로 저장/불러오기 할 수 있다
 */
(function (root) {
  "use strict";

  // ------------------------------------------------------------ 콘텐츠 (데이터로 확장)
  const CONTENT = {
    races: [
      { id: "human", name: "인간", lifespan: [60, 80], adultAge: 18, gifts: ["social", "knowledge"], tastes: ["wheat", "egg"], haunts: ["square"], market: 5, magic: 0.3, traits: { ambition: 0.1 }, look: { skin: ["#f6d3b3", "#eec09a", "#d9a47c", "#b97f57"] },
        names: ["아론","베아","카일","델리아","에반","그레타","한스","이리스","요한","카린","레오","마리","노엘","오스카","피아","루카스","세라","토마","유나","벤","클라라","다니엘","엠마","펠릭스","한나","올가","리나","마틴","소피","빌헬름","아델","바스티안","코넬리아","디트리히","에밀리아","프리다","가브리엘","하인츠","일제","야콥","카타리나","로렌츠","마르타","니콜라스","오딜","파울","로자","지몬","테오","우르술라","발터","빅토리아","레나","클레멘스","안톤","이다","게오르크","루이제","막스","도로테아","콘라트","리제","펠리시아","아우구스트","미아","테레제","요제프","비앙카","롤란트","실비아"] },
      { id: "elf", name: "엘프", late: -0.6, lifespan: [250, 350], adultAge: 30, gifts: ["magic", "nature", "art"], tastes: ["mushroom", "berry"], haunts: ["hill", "meadow"], court: 12, market: 9, magic: 0.8, traits: { kindness: 0.1, bravery: -0.05, ambition: -0.1 }, look: { skin: ["#f8e2cf", "#f1d6c0"], ears: "long", hair: ["#f0e2a8", "#e8e8e0", "#c9b27a", "#9fc7a8", "#d7b9e8"] },
        names: ["엘라린","실바","테리안","아엘","리아나","파엘","나엘","이실","로웬","셀린","엘로스","미리엘","타랄","니무엘","시안","아르웬디","아라스","벨리안","카리엔","다엘린","에리온","피리엘","갈라노","이드릴","케레스","라에린","멜리온","네리사","오를렌","라미엘","사엘","티리온","우리엘","바엘린","이레네","젤리아"] },
      { id: "dwarf", name: "드워프", lifespan: [130, 170], adultAge: 24, gifts: ["craft", "heat"], tastes: ["potato", "meat"], haunts: ["tavern"], court: 4, market: 6, magic: 0.2, traits: { bravery: 0.15, greed: 0.1 }, look: { skin: ["#e8b48e", "#d99f7a"], beard: true, short: true, hair: ["#a8452c", "#6b3a20", "#3a2a20", "#c9c3b8", "#d99a3a"] },
        names: ["브롬","돌가","투린","하르가","김리크","보라","둔","케일다","모르겐","그렘","발린","도르","헬가","트로그","부르딘","아스크","발더","크라그","두르사","에이트리","프로가","고른","힐다","이바르","카르그","로니르","망누스","노르드","오그림","라그나","스트룸","토르가","울다","바그니","비드라","즈렌"] },
      { id: "beastkin", name: "수인", late: 0.8, lifespan: [50, 70], adultAge: 18, gifts: ["body", "nature"], tastes: ["meat", "fish"], haunts: ["river", "meadow"], court: -10, market: 4, magic: 0.3, traits: { bravery: 0.2, kindness: -0.05 }, look: { skin: ["#e9c49a", "#d8ab80"], ears: "animal", tail: true, hair: ["#c8823a", "#6b4a32", "#e8e0d0", "#3a3a3a", "#a86a3a"] },
        names: ["라칸","미르","카야","토가","루루","바쿠","시엔","오르카","제나","파오","코르","냐린","울프란","티카","가로","세바","아쿤","브리샤","치카","다르가","에무","푸카","하란","이누카","조로","키이라","라쿤","마오","네이로","오토카","리비","사루","타샤","우라","와칸","유카"] },
    ],
    /* 직업 하나는 이 한 줄에 모든 것을 담는다: 경제(income·food·entry_cost), 화면(color·icon), 일터(workplace),
     * 직업 기술(skill), 좋아하는 선물(likes), 부탁(ask), 일 이야기(talk). 새 직업은 content.js처럼 Asteria.extend로 더한다. */
    jobs: [
      { id: "farmer", name: "농부", opens: 6.5, ranks: { hand: "밭 일꾼", lease: "소작농", boss: "농장주", own: "자작농", landlord: "지주" }, income: [0.5, 2.0], food: 4.5, seasonal: true, entry_cost: 0, weight: 6, color: "#6f8f33", icon: "🌾", look: { hat: "straw" }, workplace: "fields",
        skill: { name: "풍년의 손길", hint: "작물에 쓰면 하루 더 자란다" }, likes: "pumpkin", ask: ["wood", 5, "울타리를 고쳐야 하는데 나무가 모자라요."],
        says: ["허리 펼 때 보는 하늘이 제일 좋아요.", "흙은 거짓말을 안 해요. 게으르면 바로 티가 나죠."], talk: { 봄: "올봄엔 싹이 잘 올라오네요. 순무가 벌써 고개를 내밀었어요.", 여름: "덥네요. 밀이 누렇게 익어 가요.", 가을: "가을 수확하느라 허리가 휘겠어요. 그래도 곳간이 차니 좋네요.", 겨울: "겨울엔 밭이 쉬니까 저도 좀 쉬어요." } },
      { id: "baker", name: "빵집 주인", opens: 4, income: [2.0, 4.0], entry_cost: 40, weight: 1, start_text: "빵집을 열었다", color: "#efe2c4", icon: "🍞", look: { hat: "chef", apron: "#f4efe4" }, workplace: "market",
        skill: { name: "빵 굽기", hint: "밀 2개로 빵 3개를 굽는다" }, likes: "wheat", ask: ["wheat", 4, "밀이 떨어졌어요. 빵을 못 굽겠어요."],
        says: ["반죽은 날씨를 타요. 비 오는 날엔 물을 덜 넣죠.", "첫 빵은 늘 제가 먹어 봐요. 그래야 팔 수 있으니까요."], talk: "새벽부터 반죽했더니 팔이 떨어질 것 같아요. 밀만 넉넉하면 빵을 더 구울 텐데." },
      { id: "blacksmith", name: "대장장이", opens: 7, income: [2.5, 5.0], entry_cost: 60, weight: 1, war_bonus: 0.3, start_text: "대장간을 열었다", color: "#55555f", icon: "⚒️", look: { apron: "#5a3d28" }, workplace: "forge",
        skill: { name: "연마", hint: "사람에게 쓰면 무기를 손봐 준다" }, likes: "wood", ask: ["wood", 6, "용광로에 넣을 나무가 필요해요."],
        says: ["쇠는 붉을 때 말을 들어요. 식으면 고집을 부리죠.", "망치 소리만 들어도 누구 대장간인지 알아요."], talk: "괭이 날이며 솥이며 고칠 게 끝이 없어요. 좋은 나무가 늘 모자라요." },
      { id: "merchant", name: "상인", opens: 8, income: [0.0, 9.0], entry_cost: 80, weight: 1, trader: true, start_text: "상단을 꾸렸다", color: "#3d6aa8", icon: "💰", look: { hat: "cap", trim: "#e2b84a" }, workplace: "market",
        skill: { name: "흥정", hint: "사람에게 쓰면 가방의 물건을 비싸게 판다" }, likes: "hide", ask: ["hide", 2, "가죽을 사 가겠다는 손님이 있는데 물건이 없어요."],
        says: ["저쪽 마을에서 남는 게 이쪽에선 모자라요. 그 사이에 제가 있죠.", "사람들은 어제 시세만 기억해요. 저는 작년 시세도 기억하죠."], talk: "요즘 곡식 한 말이 {price}닢이에요. 싸게 사서 비싸게 파는 게 장사죠." },
      { id: "guard", name: "경비병", opens: 7, income: [1.5, 3.0], entry_cost: 0, weight: 1, guard: true, fighter: true, color: "#8a2f2f", icon: "🛡️", look: { hat: "helmet", trim: "#c9ccd2" }, workplace: "guild",
        skill: { name: "체포", hint: "죄를 지은 사람에게 쓰면 붙잡는다" }, likes: "meal", ask: ["mushroom", 3, "야간 순찰 때 먹을 걸 좀 구해 줄래요?"],
        says: ["밤에 혼자 서 있으면 별 이름을 다 외우게 돼요.", "아무 일도 없으면 잘한 거예요. 아무도 몰라주지만요."], talk: "요즘 마을에 좀도둑이 늘었어요. 뭘 보면 길드에 알려 줘요." },
      { id: "adventurer", name: "모험가", income: [0.0, 7.0], entry_cost: 0, weight: 1, risk: 0.015, fighter: true, color: "#94652c", icon: "🧭", look: { hat: "bandana", trim: "#5a3d20" }, workplace: "guild",
        skill: { name: "추적", hint: "한동안 지도에 짐승이 보인다" }, likes: "meat", ask: ["meat", 3, "원정 갈 때 먹을 고기가 필요해요."],
        says: ["돌아올 길을 먼저 봐 둬요. 들어가는 건 누구나 하거든요.", "유적에선 발소리가 하나 더 들릴 때가 있어요."], talk: "숲 깊은 곳에 멧돼지 떼가 산다더군요. 길드 의뢰가 쏠쏠해요." },
      { id: "alchemist", name: "연금술사", income: [3.0, 7.0], entry_cost: 120, weight: 0.5, healer: true, start_text: "연금술 공방을 차렸다", color: "#7b4fa8", icon: "⚗️", look: { hat: "witch", trim: "#e2c25a" }, workplace: "temple",
        skill: { name: "약초 감별", hint: "약초·버섯 채집량이 두 배가 된다" }, likes: "herb", ask: ["herb", 4, "약초가 모자라서 약을 못 만들고 있어요."],
        says: ["색이 맑아야 약이에요. 흐리면 그냥 쓴 물이죠.", "눈썹은 작년에 한 번 태웠어요. 다시 난 거예요."], talk: "약초가 늘 모자라요. 숲에서 보이면 좀 따다 줄래요?" },
      { id: "priest", name: "사제", opens: 6, income: [0.5, 2.0], entry_cost: 0, weight: 0.5, healer: true, color: "#e8e8e8", icon: "🕯️", look: { hat: "hood", trim: "#d9c26a" }, workplace: "temple",
        skill: { name: "치유의 기도", hint: "사람에게 쓰면 상처를 낫게 한다" }, likes: "flower", ask: ["flower", 3, "제단에 올릴 들꽃이 필요해요."],
        says: ["말없이 앉아만 있다 가는 사람도 많아요. 그걸로 되는 거죠.", "촛불 끄는 시간이 하루 중 제일 조용해요."], talk: "기도하러 오는 사람이 늘었어요. 다들 마음이 불안한가 봐요." },
      { id: "matchmaker", name: "중매쟁이", opens: 10, income: [0.5, 2.0], entry_cost: 0, weight: 0, emerge: true, color: "#d98a9a", icon: "✉️", look: { trim: "#d98a9a" }, workplace: "tavern",
        says: ["말수가 맞아야 좋은 짝이에요. 얼굴은 금방 익숙해지죠.", "혼례날 우는 사람은 늘 저예요."], talk: "저 둘, 잘 어울리지 않아요? 말 한마디면 이어질 것 같은데." },
    ],
    nations: { asteria: "탄드렐 왕국", ironhold: "철산 연맹", silvaren: "실바렌 숲의 나라" },
    housesPerTown: 5,
    /* 외형 기본값 (종족 look에 없을 때). 외형은 태어날 때 정해 n.look에 저장하고, 아이는 부모를 닮는다 */
    subjects: [],     // 경험의 대상 (content.js)
    innovations: [],  // 농법 (content.js)
    wardrobe: [],     // 생김새 고를 거리 (content.js, docs/UI_CHARACTER.md 6장)
    lookSlots: [],    // 거울의 자리 (content.js)
    minds: {},        // 생각의 갈래 (content.js)
    lookSwatches: [], // 겨레마다 추천 색 칸 (content.js)
    lookDefaults: { skin: ["#f1c9a5"], hair: ["#3b2a1e", "#7a4a26", "#d9b25a", "#a33a2a", "#2a2a2a", "#cfcfcf", "#5a3d7a"],
      styles: ["short", "long", "pony", "bun", "spiky", "bob"], eyes: ["#2a1e16", "#2b4a7a", "#3d6a3a", "#6a3a1a"] }, // 마을마다 주민 집 수 (game.js BUILD_DEF의 hid 1~5와 맞춘다)
    /* 마을: pos는 지도 타일 좌표(마을 중심), roads는 길로 이어진 마을. 지도는 마을 위치에 맞춰 넓어진다. */
    towns: [
      { id: "lumen", name: "루멘", tag: "왕도", line: "길이 사방으로 난 큰 마을", sigils: ["castle", "crown", "key", "sun"], nation: "asteria", population: 14, races: { human: 0.8, elf: 0.1, beastkin: 0.1 }, pos: [76, 62], roads: ["millbrook", "granok", "greytower", "silvaren"] },
      { id: "millbrook", name: "밀브룩", tag: "들판", line: "밀밭과 목장이 넓은 곳", sigils: ["wheat", "flower", "sun", "fish"], nation: "asteria", population: 11, races: { human: 0.7, beastkin: 0.3 }, job_bias: { farmer: 2 }, pos: [50, 92], roads: ["silvaren"] },
      { id: "granok", name: "그라녹", tag: "대장간", line: "드워프 장인들의 마을", sigils: ["anvil", "hammer", "mountain", "crown"], nation: "ironhold", population: 10, races: { dwarf: 0.9, human: 0.1 }, job_bias: { blacksmith: 3 }, pos: [118, 86], roads: ["greytower"] },
      { id: "silvaren", name: "실바렌", tag: "숲", line: "엘프가 약초를 기르는 곳", sigils: ["tree", "leaf", "moon", "star"], nation: "silvaren", population: 8, races: { elf: 1.0 }, job_bias: { alchemist: 3, priest: 2 }, pos: [30, 54], roads: ["greytower"] },
      { id: "greytower", name: "회색탑", tag: "국경", line: "경비병과 모험가의 탑", sigils: ["tower", "sword", "star", "key"], nation: "asteria", population: 8, border: true, races: { human: 0.5, beastkin: 0.3, dwarf: 0.2 }, job_bias: { guard: 3, adventurer: 2 }, pos: [94, 32] },
    ],
    demonLords: ["마왕 그라즈무스", "마왕 벨리아스", "마왕 노크투르", "마왕 이자벨라", "마왕 모르드레크", "마왕 아즈라켈", "마왕 발트하르", "마왕 세라피온", "마왕 우르굴", "마왕 네크리아"],
    items: {},        // game.js의 아이템 표에 더해진다
    recipes: [],      // 만들기 (content.js)
    /* 직업의 일: {id, job, name, place(기본: 직업 일터), mins, energy, needs, gives, skill, hint} + steps(단계, docs/WORK_STEPS.md) 또는 hand: true(지도 위에서 이어지는 일, handwork.js).
     * 업무가 하나도 없는 직업에는 일터에서 할 일이 없다 */
    works: [],
    renovations: [],  // 목수에게 맡기는 집 공사 (content.js)
    styles: { roof: {}, wall: {}, floor: {} }, // 공사로 고를 수 있는 지붕·벽·바닥
    /* 아직 아무 나라도 없는 땅. 야심 있는 주민이 이 중 한 곳에 새 나라를 세운다 (지도 타일 좌표) */
    frontier: [[186, 72], [100, 128], [192, 30], [154, 126], [56, 130], [202, 116]],
    nationNames: { pre: ["새벽", "은빛", "푸른", "붉은", "별빛", "바람", "들꽃", "황금", "서리", "해오름", "검은숲", "흰돌"], kind: { proud: ["왕국", "공국", "제국"], kind: ["자치령", "연맹", "자유도시"], plain: ["부족 연합", "공화국", "자유령"] },
      town: ["새벽골", "은빛나루", "바람언덕", "별무리", "들꽃마을", "해오름터", "서리목", "푸른여울", "흰돌성", "검은숲터", "황금들", "붉은재"] },
    npcs: [],         // 이름과 사연이 정해진 주민 {id, name, race, job, town, age, traits, dream, bio}
    dreams: [],       // NPC가 품는 삶의 꿈 (content.js)
    knowledge: [],    // 지식과 비술 {id, name, desc, lost}. 직업의 teaches로 배우거나, 두루마리·유적에서 얻거나, 스스로 깨닫는다
    loot: [],         // 유적·흙더미에서 나오는 것
    worldEvents: [],  // 플레이어와 상관없이 세계에 일어나는 일 (content.js)
    eventKinds: {},   // 사건 종류별 신문 지면 {kind: "사람들"|"전황"|...}
  };
  /* 마을 사이를 넓게: 콘텐츠의 마을 위치(pos)와 새 나라 후보지(frontier)에 곱한다. 팩의 마을도 extend에서 같게.
   * 바꾸면 저장 이전이 필요하다 (MIGRATIONS[8] 참고) */
  const SPREAD = 1.7;
  const spreadPos = (t) => { if (t.pos && !t._spread) { t.pos = t.pos.map((v) => Math.round(v * SPREAD)); t._spread = true; } return t; };
  CONTENT.towns.forEach(spreadPos);
  CONTENT.frontier = CONTENT.frontier.map((p) => p.map((v) => Math.round(v * SPREAD)));
  const RACES = {}, JOBS = {}, DREAMS = {};
  function reindex() {
    for (const [map, list] of [[RACES, CONTENT.races], [JOBS, CONTENT.jobs], [DREAMS, CONTENT.dreams]]) {
      for (const k of Object.keys(map)) delete map[k];
      for (const x of list) map[x.id] = x;
    }
  }
  /** 콘텐츠 팩을 더한다. 같은 id가 있으면 덮어쓰고(필드 병합), 없으면 새로 붙인다.
   *  pack: { races, jobs, dreams, worldEvents, items, eventKinds, demonLords } */
  function extend(pack) {
    for (const t of pack.towns || []) spreadPos(t);
    for (const key of ["races", "jobs", "dreams", "worldEvents", "towns", "recipes", "works", "npcs", "knowledge", "loot", "renovations", "subjects", "innovations", "wardrobe", "lookSlots", "lookSwatches"]) {
      for (const x of pack[key] || []) {
        const i = CONTENT[key].findIndex((y) => y.id === x.id && y.slot === x.slot);   // 생김새는 자리마다 같은 이름이 있다: 짧은 머리와 작은 뿔
        if (i >= 0) CONTENT[key][i] = { ...CONTENT[key][i], ...x }; else CONTENT[key].push(x);
      }
    }
    Object.assign(CONTENT.items, pack.items || {});
    Object.assign(CONTENT.nations, pack.nations || {});
    for (const k of ["roof", "wall", "floor"]) Object.assign(CONTENT.styles[k], (pack.styles || {})[k] || {});
    Object.assign(CONTENT.eventKinds, pack.eventKinds || {});
    Object.assign(CONTENT.minds, pack.minds || {});
    if (pack.rites) { CONTENT.rites = CONTENT.rites || {}; for (const [k, v] of Object.entries(pack.rites)) CONTENT.rites[k] = k === "byValue" ? { ...(CONTENT.rites.byValue || {}), ...v } : { ...(CONTENT.rites[k] || {}), ...v }; } // 혼례·장례 풍습 (종족별)
    if (pack.demonLords) CONTENT.demonLords.push(...pack.demonLords);
    reindex();
  }
  reindex();

  const DPS = 30, DPY = 120, ADULT = 18;
  const SEASONS = ["봄", "여름", "가을", "겨울"];
  const HARVEST = { 봄: 1.0, 여름: 1.2, 가을: 2.0, 겨울: 0.2 };

  // ------------------------------------------------------------ 한국어 조사
  function batchim(w) {
    if (typeof w !== "string") { if (!globalThis.__badName) globalThis.__badName = new Error("이름 빔: " + w); w = String(w == null ? "" : w); }   /* 이름이 빈 것 하나로 게임 전체가 멈췄다(2026-12-08, 옛 저장): 멈추지 말고 어디서 왔는지 남긴다 */
    if (!w) return 0;
    const c = w.charCodeAt(w.length - 1);
    if (c >= 48 && c <= 57) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][c - 48]; // 숫자는 읽는 소리로 (영·일·이·삼…: 6을, 3이)
    return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0;
  }
  function jo(w, pair) {
    const [a, b] = pair.split("/");
    const bt = batchim(w);
    if (pair === "으로/로" && bt === 8) return w + b;
    return w + (bt ? a : b);
  }

  // ------------------------------------------------------------ 저장 가능한 난수
  class RNG {
    constructor(s) { this.s = s >>> 0 || 1; }
    next() {
      let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    uniform(a, b) { return a + (b - a) * this.next(); }
    randint(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
    choice(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    choices(arr, weights) {
      const total = weights.reduce((s, x) => s + x, 0);
      let r = this.next() * total;
      for (let i = 0; i < arr.length; i++) { r -= weights[i]; if (r <= 0) return arr[i]; }
      return arr[arr.length - 1];
    }
    gauss(mu, sd) {
      const u = 1 - this.next(), v = this.next();
      return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      return arr;
    }
    sample2(arr) { const i = Math.floor(this.next() * arr.length); if (arr.length < 2) return [arr[i], arr[i]]; let j = Math.floor(this.next() * (arr.length - 1)); if (j >= i) j++; return [arr[i], arr[j]]; }
  }

  const maxBy = (arr, f) => arr.reduce((best, x) => (best === null || f(x) > f(best) ? x : best), null);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ------------------------------------------------------------ NPC 도우미
  const age = (n) => Math.floor(n.age_days / DPY);
  /* 종족마다 성인이 되는 나이가 다르다 (race.adultAge, 없으면 18. 어느 겨레든 열여덟보다 일찍 어른이 되지는 않는다). 성인이 된 사람은 n.grown = true로 남는다
   * (규칙이 바뀌어도 이미 어른인 사람이 아이로 돌아가지 않게) */
  const adultAge = (race) => Math.max(ADULT, (RACES[race] && RACES[race].adultAge) || ADULT);
  const isAdult = (n) => (n.grown !== undefined ? n.grown : age(n) >= adultAge(n.race));
  /* 한평생 가운데 어디쯤인가 (0 = 갓난아이, 1 = 타고난 수명). 0.75를 넘으면 늙은이로 본다 */
  const lifeFrac = (n) => n.age_days / DPY / Math.max(1, n.lifespan);
  const isElder = (n) => isAdult(n) && lifeFrac(n) >= 0.75;
  /** 늙으면 몸이 예전 같지 않다: 회복할 수 있는 체력의 끝 */
  const healthCap = (n) => (isAdult(n) ? clamp(10 - Math.max(0, lifeFrac(n) - 0.7) * 16, 4, 10) : 10);
  function family(n) {
    const f = new Set([...n.parents, ...n.children]);
    if (n.spouse !== null) f.add(n.spouse);
    return f;
  }
  const opinion = (n, id) => n.rel[id] || 0;
  /* 기술: n.skills{지식 id: {lv, xp}}. lv 0은 익히는 중(혼자 거듭하는 중), 1부터 안다.
   * 직업을 가지면 그 직업이 가르치는 기술을 익히고, 직업을 바꿔도 남는다. 일할수록 xp가 쌓여 솜씨(lv)가 오른다. */
  const SKILL_LV = [0, 120, 360, 840];                 // lv 1·2·3·4가 되는 xp (일한 날 수쯤)
  const SKILL_LV_NAME = ["", "기초", "능숙", "숙련", "명인"];
  const skillOf = (n, k) => (n.skills && n.skills[k]) || null;
  const skillLv = (n, k) => { const s = skillOf(n, k); return s ? s.lv : 0; };
  function knows(n, k) { return skillLv(n, k) >= 1; }
  function learn(n, k, from) { if (knows(n, k)) return false; n.skills = n.skills || {}; n.skills[k] = { lv: 1, xp: (n.skills[k] || {}).xp || 0 }; if (from) n.skills[k].from = from; return true; }
  /* ---------------------------------------------------------------- 사람의 바탕 (docs/DIVERSITY.md 8장)
   * 소질 n.gift {up, low}: 타고난 갈래 하나와 서툰 갈래 하나. 솜씨가 느는 빠르기와 일 고르기에 든다. 입맛 n.taste: 좋아하는 재료 하나.
   * 둘 다 처음 물을 때 생김새 번호로 정해져 남고(옛 저장도 같다), 아이는 반쯤 부모 한 사람에게서 받는다.
   * 마음의 제자리 moodBase: 타고난 밝기에서 요즘 형편(n.low: 가난 · 전쟁 · 사별 · 헤어짐)만큼 낮다. 좋은 일은 그 위 0.3까지 끌어올린다 */
  const GIFTS = ["craft", "heat", "art", "nature", "care", "knowledge", "magic", "social", "language", "body"];
  const TASTES = ["wheat", "potato", "meat", "egg", "milk", "mushroom", "fish", "turnip", "berry", "apple", "pumpkin"];
  const faceNo = (n) => (n.look && n.look.no) ?? n.id;
  /** 겨레 정의의 값. 이 세계에서 갈라져 나온 겨레는 바탕 겨레의 것을 잇는다 */
  const raceHas = (id, k) => { const R = RACES[id] || {}; return R[k] ?? (RACES[R.base] || {})[k] ?? (R.mix ? (RACES[R.mix[0]] || {})[k] : undefined); };
  function giftOf(n) {
    if (n.gift) return n.gift;
    const own = raceHas(n.race, "gifts") || [], up = pickBy([...GIFTS, ...own, ...own, ...own], lhash(faceNo(n), 11, 5));
    return (n.gift = { up, low: pickBy(GIFTS.filter((g) => g !== up && !own.includes(g)), lhash(faceNo(n), 12, 5)) });
  }
  const tasteOf = (n) => n.taste || (n.taste = pickBy([...TASTES, ...(raceHas(n.race, "tastes") || []).flatMap((x) => [x, x, x])], lhash(faceNo(n), 13, 5)));
  /** 이 분야들에 타고났나 */
  const flair = (n, doms) => { const g = giftOf(n); return doms.includes(g.up) ? 1.5 : doms.includes(g.low) ? 0.7 : 1; };
  const knack = (n, k) => flair(n, KNOW(k).domain || []);
  const jobDoms = (j) => [...(j.exp || []).map(([d]) => d), ...[...(j.teaches || []), ...(j.needKnow ? [j.needKnow] : [])].flatMap((k) => KNOW(k).domain || [])];
  /** 먹을거리에 든 재료 (요리법에서 읽는다): 좋아하는 것이 들었는지 */
  let INSIDE = null, insideN = -1;
  function madeOf(id) {
    if (insideN !== CONTENT.works.length) {
      INSIDE = { strawberry: ["berry"], cheese: ["milk"], bread: ["wheat"] }; insideN = CONTENT.works.length;
      const put = (out, xs) => { INSIDE[out] = [...new Set([...(INSIDE[out] || []), ...xs])]; };
      for (const x of [...(CONTENT.recipes || []).map((r) => ({ needs: r.needs, gives: r.out ? { [r.out]: 1 } : {} })), ...CONTENT.works]) {
        const base = Object.keys(x.needs || {}); for (const o of Object.keys(x.gives || {})) if ((CONTENT.items[o] || {}).food) put(o, base);
        for (const [m, o] of Object.entries(x.mix || {})) for (const y of typeof o === "string" ? [o] : Object.values(o)) put(y, [...base, ...m.split("+")]);
      }
    }
    return [id, ...((CONTENT.items[id] || {}).fish ? ["fish"] : []), ...(INSIDE[id] || []).flatMap((x) => (x === id ? [] : [x, ...(x === "cheese" ? ["milk"] : [])]))];
  }
  const tasty = (n, id) => madeOf(id).includes(tasteOf(n));
  const moodBase = (n) => clamp(0.44 + lhash(faceNo(n), 14, 5) * 0.4 - (n.low || 0), 0.15, 0.9);
  /** 좋은 일이 있었다: 제자리보다 0.3 위까지, 가까울수록 천천히 오른다 */
  function lift(n, x) { const m = n.mood ?? moodBase(n), top = Math.min(1, moodBase(n) + 0.3); n.mood = Math.max(m, m + (top - m) * Math.min(1, x * 4)); }
  /** 기분이 몸을 얼마나 움직이나 (0.85~1.15): 주민은 하루 일한 만큼에, 플레이어는 드는 기력에 걸린다 */
  const vigor = (n) => 0.85 + 0.3 * (n.mood ?? moodBase(n));
  /** 겪은 일이 사람을 조금 바꾼다: [누구, 성격, 가는 쪽]. 한 해에 한 번, 남은 거리의 6푼 */
  const TURNS = { cheat: ["target", "kindness", 0], theft: ["target", "kindness", 0], insult: ["target", "kindness", 0], promise_broken: ["target", "kindness", 0], help: ["target", "kindness", 1], care: ["target", "kindness", 1], cure: ["target", "kindness", 1], debt_forgiven: ["target", "kindness", 1],
    bandits_beaten: ["actor", "bravery", 1], bandits_won: ["target", "bravery", 0], duel: ["target", "bravery", 0], rejected: ["actor", "bravery", 0], debt_default: ["target", "greed", 1], bandits_robbed: ["target", "greed", 1], dream_done: ["actor", "ambition", 0], masterwork: ["actor", "ambition", 1] };
  function turnBy(w, kind, actor, target) {
    const T = TURNS[kind], n = T && w.npcs[T[0] === "actor" ? actor : target];
    if (!n || !n.alive || w.day - (n.turned ?? -1e9) < DPY) return;
    n.turned = w.day; n.traits[T[1]] += (T[2] - n.traits[T[1]]) * 0.06;
  }
  /** 기술에 경험을 더한다. 익히는 중(lv 0)이면 need에 이르렀을 때 안다(true를 돌려줌) */
  function addXp(n, k, x, need) {
    n.skills = n.skills || {};
    const s = n.skills[k] || (n.skills[k] = { lv: 0, xp: 0 });
    s.xp += x;
    if (s.lv === 0) { if (need !== undefined && s.xp >= need) { s.lv = 1; return true; } return false; }
    while (s.lv < SKILL_LV.length && s.xp >= SKILL_LV[s.lv]) s.lv++;
    return false;
  }
  const knownSkills = (n) => Object.keys(n.skills || {}).filter((k) => n.skills[k].lv >= 1);
  /** 남에게 퍼뜨리는 기술: 직업으로 익힌 것(from: "job")은 일로 배우는 것이라 소문처럼 퍼지지 않는다 */
  const sharedSkills = (n) => knownSkills(n).filter((k) => n.skills[k].from !== "job");
  /** 직업을 바꾼다. 새 직업이 가르치는 기술을 익힌다(이전 직업에서 익힌 것은 그대로 남는다) */
  function setJob(n, id) { n.job = id; for (const k of (JOBS[id] && JOBS[id].teaches) || []) learn(n, k, "job"); }
  /* ---------------------------------------------------------------- 업무와 조작 부품
   * 업무(work)는 단계(steps)의 나열이고, 단계는 조작 부품(tool) 하나와 그 값(p)이다. 함수가 없어 저장할 수 있다.
   *   { id, job, name, place, mins, energy, needs, gives, skill, steps: [{ name, tool, p, w }] }
   * 조작 부품은 두 얼굴을 가진다.
   *   - 자동(TOOL_AUTO, 여기): 주민이 일할 때, 플레이어가 '맡기기'를 고를 때 점수를 계산한다
   *   - 조작 화면(sims.js의 Sims.register): 플레이어가 직접 한다
   * 둘 다 있는 부품만 쓰는 업무가 '준비된' 업무다. 플레이어에게는 준비된 업무가 있는 직업만 열린다. */
  const TOOL_AUTO = {}, TOOL_DOMAINS = {};
  /** 조작 부품의 자동 점수 모델을 더한다: (p, lv, rng, n) → 0~1. domains: 이 부품이 어울리는 분야 */
  function registerTool(id, auto, domains) { TOOL_AUTO[id] = auto; if (domains) TOOL_DOMAINS[id] = domains; }
  /* 분야(domain): craft 손기술 · heat 불 · art 꾸밈 · body 몸 · language 언어 · social 사람 대하기 · knowledge 앎 · care 돌봄 · nature 자연 · magic 마법
   * 지식(knowledge)도 domain을 가진다. 세계에서 새 직업이 생길 때 지식의 분야에 맞는 부품으로 업무를 조립한다 (genesis) */
  // 단계 점수 = 솜씨 + 성격 - 어려움 + 작은 흔들림. 그날의 컨디션은 autoScores가 모든 단계에 함께 더한다
  const baseAuto = (hard, trait) => (p, lv, rng, n) => clamp(0.4 + 0.11 * lv - (p && p.hard !== undefined ? p.hard : hard) + (rng.next() + rng.next() - 1) * 0.12 + (n ? (n.traits[trait || "ambition"] - 0.5) * 0.1 : 0), 0, 1);
  for (const [id, hard, doms, trait] of [
    ["gauge", 0.05, ["craft", "heat", "care", "nature", "magic"]], ["rhythm", 0.08, ["craft", "body", "art", "nature"]], ["timing", 0.06, ["craft", "heat", "body", "nature"]],
    ["measure", 0.04, ["craft", "knowledge", "care", "heat"]], ["trace", 0.1, ["craft", "art", "magic"]], ["grind", 0.05, ["craft", "body", "art"]],
    ["talk", 0.04, ["social", "language", "care"], "kindness"], ["observe", 0.06, ["knowledge", "care", "nature", "art"]],
    ["memory", 0.08, ["knowledge", "language", "magic", "social"]], ["match", 0.07, ["language", "knowledge", "magic"]],
    ["react", 0.08, ["body", "war"], "bravery"],
  ]) registerTool(id, baseAuto(hard, trait), doms);
  registerTool("drop", () => 1);   /* 재료 넣기: 맡기면 요리법대로만 넣는다. 분야가 없어 새 직업에는 붙지 않는다 */
  /** 품질 단계: 점수(0~1) → 이름·결과 배수 */
  const GRADES = [{ id: "rough", name: "거친", at: 0, mult: 0.5 }, { id: "plain", name: "보통", at: 0.4, mult: 1 }, { id: "good", name: "좋은", at: 0.7, mult: 1.25 }, { id: "master", name: "걸작", at: 0.9, mult: 1.5 }];
  const gradeOf = (q) => GRADES.filter((g) => q >= g.at).pop();
  /* 일을 마치면 매기는 랭크. S는 걸작, A · B는 좋은, C는 보통 솜씨와 같은 자리에서 갈린다 (docs/HANDS_ON.md) */
  const RANKS = [["S+", 0.97], ["S", 0.935], ["S-", 0.9], ["A+", 0.87], ["A", 0.835], ["A-", 0.8], ["B+", 0.77], ["B", 0.735], ["B-", 0.7], ["C+", 0.62], ["C", 0.55], ["C-", 0.48], ["D+", 0.4], ["D", 0.32], ["D-", 0.25], ["F", -1]];
  const rankOf = (q) => RANKS.find((r) => q >= r[1])[0];
  /** 랭크를 매기는 일인가: 품질이 갈리는 물건이 나오는 일만. 밭일 · 기도 · 순찰 · 배달 · 진료에는 없다 */
  const ranked = (wk) => Object.keys(wk.gives || {}).length > 0;
  const stepsOf = (wk) => wk.steps || [];
  /* 일 단계의 꼴 (docs/WORK_STEPS.md 2장): 세상 행동 { do, at, tool: { item, from, n }, n, when, wait, law } · 손맛 { do: "craft", mg, p, w } · 예전 꼴 { tool: 조작 부품 }(손맛처럼) */
  const workAct = (id) => (CONTENT.workActs || {})[id] || null;
  const isCraft = (s) => typeof s.tool === "string" || s.do === "craft";
  /** 이 단계를 미니게임으로 할 때(손맛, 대신하기, 주민의 자동 점수) 쓰는 조작 부품. 목록 밖의 행동은 살피기로 */
  const stepGame = (s) => (typeof s.tool === "string" ? s.tool : s.do === "craft" ? s.mg || "observe" : (workAct(s.do) || {}).fb || "observe");
  /** 행동의 기본값(이름·장소·도구·몸짓)을 채운 단계 */
  function stepView(s) {
    if (typeof s.tool === "string") return { ...s, craft: true, game: s.tool, n: 1, p: s.p || {} };
    const a = workAct(s.do) || {}, n = s.n || 1;
    let tool = s.tool !== undefined ? s.tool : a.tool ? { item: a.tool, from: a.from } : null;
    if (tool && (!tool.item || tool.from === "none")) tool = null;
    if (tool) tool = { ...tool, n: tool.n || (tool.from === "given" ? n : 1) };
    return { ...s, name: s.name || a.name || s.do, at: s.at || a.at || "here", tool, n, mo: a.mo || "none", craft: s.do === "craft", game: stepGame(s), p: s.p || {} };
  }
  const craftCount = (wk) => stepsOf(wk).filter((s) => isCraft(s) && stepGame(s) !== "drop").length;   /* 재료 넣기는 손맛으로 세지 않는다 (솜씨가 아니라 고르기) */
  const toolsOf = (wk) => [...new Set(stepsOf(wk).map(stepGame))];
  /** 이 업무에 쓰는 솜씨 단계: 업무의 기술, 없으면 직업 기술 중 가장 높은 것 */
  function workLv(n, wk) {
    if (wk.skill) return Math.max(1, skillLv(n, wk.skill));
    const t = (JOBS[wk.job] && JOBS[wk.job].teaches) || [];
    return t.length ? Math.max(1, ...t.map((k) => skillLv(n, k))) : 1;
  }
  /** 단계별 점수 → 전체 품질 (단계의 무게 w, 기본 1) */
  function workQuality(wk, scores) {
    const st = stepsOf(wk), anyCraft = st.some(isCraft); let sum = 0, tw = 0;
    st.forEach((s, i) => { const wt = !anyCraft || isCraft(s) ? s.w || 1 : 0; sum += (scores[i] || 0) * wt; tw += wt; }); /* 손맛이 있으면 품질은 손맛이 정한다 (세상 행동은 다 하면 끝) */
    return tw ? sum / tw : 0.5;
  }
  /** 자동으로 한 단계씩 점수를 낸다 (주민, 맡기기). 부품이 없으면 null */
  function autoScores(n, wk, rng, penalty = 0) {
    const lv = workLv(n, wk), form = (rng.next() + rng.next() - 1) * 0.16; // 그날의 컨디션
    return stepsOf(wk).map((s) => { const t = stepGame(s); return TOOL_AUTO[t] ? clamp(TOOL_AUTO[t](s.p || {}, lv, rng, n) + form - penalty, 0, 1) : null; });
  }
  const workAutoReady = (wk) => toolsOf(wk).every((t) => TOOL_AUTO[t]);

  /* 업무의 손님과 결과 (봉사하는 일). 함수 없이 데이터로 적는다.
   *  client: "any" | "sick"(다친·아픈 사람) | "race:<종족>" | "foreign"(다른 나라 사람) | "poor"
   *  effects: { gold: [최소, 최대] (손님이 내고, 품질을 곱함), heal: 체력, rel: 손님 마음, bond: 손님 종족 ↔ 이 마을 사람들의 마음,
   *             fame: 걸작일 때 명성, food: 마을 곳간, record: { kind, text, imp, p } }
   *  record.text 자리: {me} {client} {town} {work} {race} — 좋은 솜씨 이상일 때 p의 확률로 소식이 된다 */
  function clientOk(w, n, m, cond) {
    if (!m.alive || m.id === n.id || m.at_war || !isAdult(m)) return false;
    if (!cond || cond === "any") return true;
    if (cond === "sick") return m.health < 9 || age(m) >= m.lifespan * 0.75; // 몸이 좀 안 좋거나 나이가 많은 사람
    if (cond === "poor") return m.gold < 10;
    if (cond === "foreign") return (w.towns[m.home] || {}).nation !== (w.towns[n.town] || {}).nation;
    if (cond.startsWith("race:")) return m.race === cond.slice(5);
    return false;
  }
  /** 이 업무의 손님 (docs/ECONOMY.md 16, 없으면 null). 같은 마을 사람부터, 아픈 사람을 보는 일은 가장 아픈 사람부터. 그 밖에는 사이가 좋고 형편이 되는 사람이 날마다 바뀌어 찾아온다. 탑에 사는 마법사에게는 먼 마을 손님도 온다 */
  function workClient(w, n, wk) {
    if (!wk.client) return null;
    if (wk.who !== undefined) return w.npcs[wk.who];   /* 이미 정해진 손님 (전쟁에 다친 이) */
    // 아픈 사람·가난한 사람은 같은 마을에서, 다른 종족·다른 나라 사람은 세계 어디서든 (말을 옮기고 잇는 일은 멀리서도 맡는다)
    const tower = towered(n) && n.controller !== "player", far = tower || wk.client === "foreign" || wk.client.startsWith("race:");
    const c = w.npcs.filter((m) => (far || m.town === n.town) && !m.outside && m.controller !== "player" && clientOk(w, n, m, wk.client));
    return maxBy(c, (m) => (m.town === n.town ? (tower ? 0.5 : 1000) : 0) - (wk.client === "sick" ? m.health * 10 : 0) + opinion(m, n.id) / 100 + clamp(needCash(w, m) / 20, -1, 1) + lhash(w.day, m.id, n.id)) || null;
  }
  /** 자리 채우기: {me}, 조사가 붙으면 {me:이/가}, 조사만 {me~이/가} */
  const fill = (t, o) => t.replace(/\{(\w+)(?:([:~])([^}]+))?\}/g, (_, k, sep, pair) => { const v = o[k] !== undefined ? String(o[k]) : ""; if (!pair || !v) return v; const j = jo(v, pair); return sep === "~" ? j.slice(v.length) : j; });
  /** 업무의 결과를 세계에 남긴다. 반환: 결과를 적은 짧은 말들 */
  function applyEffects(w, n, wk, q, client, hold) {   /* hold: 값을 여기서 받지 않고 적어만 둔다 (플레이어는 손님을 만나서 받는다) */
    const fx = wk.effects || {}, out = [], g = gradeOf(q);
    if (fx.gold) { const more = client ? haggle(w, n, client) : 0, v0 = fx.gold[0] + (fx.gold[1] - fx.gold[0]) * q, v = Math.round((v0 + more) * 10) / 10, r = hold ? "hold" : client ? payOrCredit(w, n, client, v) : "refuse";   // 손님이 낸다 (023). 못 내면 외상 · 그냥 · 거절 (024)
      if (more && r === "paid") spent(w, client, more);
      if (r === "paid") out.push(`금화 ${v}닢`); else if (r === "credit") out.push(`금화 ${v}닢 외상`); else if (r === "free") out.push(`${client.name}에게는 그냥 해 주었다`);
      else if (hold) hold.fee = v;
      else if (client) { out.push(`${jo(client.name, "이/가")} 낼 돈이 없어 돌아갔다`); return out; } }
    if (fx.nurse && client && client.ill) out.push(`금화 ${nurse(w, n, client, q)}닢`);   /* 다친 병사 돌보기: 삯은 그 병사의 고향 금고가 */
    if (fx.heal && client) { const h0 = client.health; client.health = Math.min(healthCap(client), client.health + fx.heal * (0.4 + q)); treat(w, client, 2 + Math.round(q * 2)); const dh = Math.round((client.health - h0) * 10) / 10; if (dh > 0) out.push(`${client.name}의 체력 +${dh}`); } // 이미 성한 사람이면 체력 줄은 뺀다
    if (fx.rel && client) { adjust(client, n.id, Math.round(fx.rel * (0.3 + q))); out.push(`${client.name}의 호감이 올랐다`); }
    if (fx.bond && client) {
      const k = Math.round(fx.bond * q);
      for (const a of w.residents(n.town)) if (a.race !== client.race) { adjust(a, client.id, k); adjust(client, a.id, k); }
      out.push(`${jo((RACES[client.race] || {}).name || "손님", "과/와")} 마을 사람들 사이가 가까워졌다`);
    }
    if (fx.food) { const t = w.towns[n.town]; if (!keepGrain(w, n, fx.food * q) && t) t.food += fx.food * q; }   // 제 밭 업무의 곡식은 그 농부(일손이면 주인) 가방으로 (지시서 022 · 023)
    if (fx.fame && g.id === "master") n.fame += fx.fame;
    if (fx.record && q >= 0.7 && w.rng.next() < (fx.record.p ?? 0.25)) {
      const o = { me: n.name, client: client ? client.name : "", town: (w.towns[n.town] || {}).name, work: wk.name, race: client ? (RACES[client.race] || {}).name : "" };
      w.record(fx.record.kind || "service", fill(fx.record.text, o), { actor: n.id, target: client ? client.id : null, town: n.town, imp: fx.record.imp || 3, wr: 0.3, data: { work: wk.id, q: Math.round(q * 100) / 100 } });
    }
    return out;
  }

  /** 이 직업이 하는 일 목록. 일터(place)는 따로 적지 않으면 직업의 일터 */
  function worksOf(jobId) {
    const j = JOBS[jobId];
    if (!j) return [];
    const place = j.workplace || "square";
    return CONTENT.works.filter((x) => x.job === jobId).map((x) => ({ place, mins: 240, energy: 20, ...x }));
  }
  const FIELD_WORK_IDS = ["field_sow", "field_weed", "field_reap", "field_prep"];
  /** 지금 철에 열려 있는 업무인가 (seasons가 없으면 사철 내내) */
  const workOpen = (w, wk) => !!(wk && (!wk.seasons || !w || wk.seasons.includes(w.season)));
  /** 지금 철의 공동 밭 업무 (예전 tend_field 호환에도 쓴다) */
  const fieldWorkFor = (w) => worksOf("farmer").find((x) => x.steps && workOpen(w, x)) || worksOf("farmer").find((x) => x.steps) || null;
  /** 직업 솜씨: 직업이 가르치는 기술 중 가장 높은 단계. 수입에 곱한다 */
  function mastery(n) { const t = (JOBS[n.job] && JOBS[n.job].teaches) || []; const lv = t.length ? Math.max(...t.map((k) => skillLv(n, k))) : 1; return 1 + 0.06 * Math.max(0, lv - 1); }
  const A_adjust = (n, id, d) => adjust(n, id, d);
  const KNOW = (id) => CONTENT.knowledge.find((k) => k.id === id) || { id, name: id };
  function adjust(n, id, d) { if (id === n.id) return; n.rel[id] = clamp(opinion(n, id) + d, -100, 100); }

  // ================================================================ 저장 형식의 버전과 이전
  /* 저장 형식을 바꿀 때: SAVE_VERSION을 올리고, 옛 버전 → 새 버전으로 바꾸는 함수를 MIGRATIONS에 더한다.
   * deserialize는 저장된 버전부터 차례로 적용한다. 저장 키(asteria.*)와 format 문자열은 바꾸지 않는다. */
  const SAVE_VERSION = 12;
  /* 플레이어로 살며 생기는 상태가 어디에 사는가 (game.js의 ext()가 이 표대로 나눠 담는다)
   *  land: 세계에 남는 흔적 · session: 화면·조작 · 나머지: 그 인물의 것(n.ext). 인물이 바뀌어도 인물의 것은 그 인물에게 남는다 */
  const EXT_STORE = { closet: "land", designs: "land", racks: "land", townDev: "land", /* 옷장은 세계에 묶인다 (사람이 바뀌어도 이 세계에 남고, 다른 세계로는 가지 않는다) */ farm: "land", picked: "land", removed: "land", looted: "land", mw: "land", respread: "land", board: "land", chickenGone: "land", penGate: "land", strays: "land", strayDay: "land", herdGone: "land", v: "land",
    facing: "session", trail: "session", round: "session",
    talks: "char", rep: "char" /* 대화 기록·마을별 평판은 그 인물의 것 (docs/TALK_CHOICES.md 11) */ };
  const extStore = (k) => EXT_STORE[k] || "char";
  const newWorldId = (seed) => `w${(seed >>> 0).toString(36)}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1679616).toString(36).padStart(4, "0")}`;
  const MIGRATIONS = {
    // v2 → v3: 세계 식별자. 사건의 data는 없던 칸이라 그대로 비어 있다
    2: (d) => ({ ...d, worldId: d.worldId || newWorldId(d.seed), version: 3 }),
    // v3 → v4: 마을의 나라가 이름 문자열이던 것을 id로. 이 세계에서 생긴 나라는 n1, n2…
    3: (d) => {
      const byName = { "아스테리아 왕국": "asteria" }, nations = {}; // 옛 이름(이름을 바꾸기 전)
      for (const [id, name] of Object.entries(CONTENT.nations)) byName[name] = id;
      let k = 0;
      const idOf = (name) => { if (!name) return null; if (!byName[name]) { do k++; while (CONTENT.nations["n" + k]); byName[name] = "n" + k; } return byName[name]; };
      const add = (id, o) => { if (id && !nations[id]) nations[id] = { id, since: 0, founder: null, from: null, ...o }; };
      for (const f of d.founded || []) { f.nation = idOf(f.nationName); add(f.nation, { name: f.nationName, since: f.day, founder: f.founder }); }
      const towns = {};
      for (const [tid, t] of Object.entries(d.towns)) {
        const id = idOf(t.nation), indep = t.indep ? { ...t.indep, from: idOf(t.indep.from) } : null;
        add(id, { name: CONTENT.nations[id] || t.nation, since: indep ? indep.day : 0, founder: indep ? indep.founder : null, from: indep ? indep.from : null });
        towns[tid] = { ...t, nation: id, indep };
      }
      // 마을이 하나도 남지 않은 나라는 사라진 나라다 (이어받은 나라가 독립한 날에 끝난 것으로)
      for (const N of Object.values(nations)) if (!Object.values(towns).some((t) => t.nation === N.id) && !CONTENT.nations[N.id]) {
        const heir = Object.values(towns).find((t) => t.indep && t.indep.from === N.id);
        N.ended = heir ? heir.indep.day : d.day;
      }
      return { ...d, towns, nations, version: 4 };
    },
    // v4 → v5: 주민 집. 사는 집이 id 공식(1 + id % 5)이던 것을 인물 필드(house)로, 집 꾸밈(houseStyle)을 자산으로
    4: (d) => {
      const assets = {}, H = CONTENT.housesPerTown;
      for (const town of Object.keys(d.towns)) for (let h = 1; h <= H; h++) { const id = houseId(town, h); assets[id] = { id, kind: "house", town, hid: h, owner: null, style: {}, mods: {} }; }
      for (const [key, st] of Object.entries(d.houseStyle || {})) {
        const [town, hid] = key.split(":"), a = assets[houseId(town, hid)];
        if (!a) continue;
        const { dx, dw, dh, grown, ...style } = st;
        a.style = style; a.mods = Object.fromEntries(Object.entries({ dx, dw, dh, grown }).filter(([, v]) => v !== undefined));
      }
      const npcs = d.npcs.map((n) => ({ ...n, house: n.house !== undefined ? n.house : n.controller === "player" ? null : houseId(n.at_war ? n.home || n.town : n.town, 1 + (n.id % 5)) }));
      for (const a of Object.values(assets)) { // 주인: 그 집에 사는 가장 나이 많은 어른
        const res = npcs.filter((n) => n.alive && n.house === a.id && n.age_days >= ADULT * DPY).sort((x, y) => y.age_days - x.age_days);
        a.owner = res.length ? res[0].id : null;
      }
      const { houseStyle, ...rest } = d;
      return { ...rest, npcs, assets, version: 5 };
    },
    // v5 → v6: 플레이어 전용 덩어리(ext)를 세계(land)·화면(session)·인물(그 인물의 n.ext)로 나눈다
    5: (d) => {
      const land = {}, session = {}, char = {};
      for (const [k, v] of Object.entries(d.ext || {})) ({ land, session, char })[extStore(k)][k] = v;
      const pid = d.playerId ?? null;
      const npcs = d.npcs.map((n) => (n.id === pid && Object.keys(char).length ? { ...n, ext: { ...(n.ext || {}), ...char } } : n));
      const { ext, ...rest } = d;
      return { ...rest, npcs, land, session, version: 6 };
    },
    // v6 → v7: 혈통·외형·성인 표시·태어난 곳. 외형은 예전 그림 계산과 같아서 얼굴이 바뀌지 않는다
    6: (d) => {
      const npcs = d.npcs.map((n) => ({ ...n,
        grown: n.grown ?? n.age_days >= ADULT * DPY,
        heritage: n.heritage || heritageOf(n.race),
        look: n.look || makeLook(n),
        birthplace: n.birthplace || { town: n.home || n.town, nation: (d.towns[n.home || n.town] || {}).nation || null, day: null },
        culture: n.culture ?? ((d.towns[n.home || n.town] || {}).nation || null) }));
      return { ...d, npcs, version: 7 };
    },
    // v7 → v8: 지식(n.know + 지금 직업의 teaches)과 혼자 익히던 횟수(ext.stats)를 n.skills로 합친다
    7: (d) => {
      const npcs = d.npcs.map((n) => {
        const skills = { ...(n.skills || {}) };
        for (const k of n.know || []) skills[k] = skills[k] || { lv: 1, xp: 0 };
        for (const k of (JOBS[n.job] && JOBS[n.job].teaches) || []) skills[k] = skills[k] || { lv: 1, xp: 0, from: "job" };
        const st = (n.ext && n.ext.stats) || {};
        for (const K of CONTENT.knowledge) if (K.practice && st[K.practice.stat]) { const s = skills[K.id] || (skills[K.id] = { lv: 0, xp: 0 }); s.xp = Math.max(s.xp, st[K.practice.stat]); }
        const { know, ...rest } = n;
        let ext = n.ext;
        if (ext && ext.stats) { const { stats, ...e } = ext; ext = e; }
        return ext ? { ...rest, ext, skills } : { ...rest, skills };
      });
      return { ...d, npcs, version: 8 };
    },
    // v8 → v9: 마을 사이가 넓어졌다(SPREAD). 이 세계에서 세운 마을 자리도 같은 배수로 옮기고,
    // 땅에 남긴 기록(밭·벌목·채집·유적)과 플레이어 위치는 game.js가 가까운 마을 기준으로 옮긴다 (land.respread)
    8: (d) => {
      const founded = (d.founded || []).map((f) => ({ ...f, pos: f.pos ? f.pos.map((v) => Math.round(v * SPREAD)) : f.pos }));
      return { ...d, founded, land: { ...(d.land || {}), respread: SPREAD }, version: 9 };
    },
    // v9 → v10: 도토리골 팩(pack-greenhill)을 기본에서 뺐다. 그 팩으로 생긴 마을·종족·직업이 있는 세계는 그 세계만의 정의(defs)로 옮겨 살린다
    9: (d) => {
      const uses = (d.towns && d.towns.acorn) || (d.npcs || []).some((n) => n.race === "halfling" || n.job === "beekeeper");
      if (!uses || CONTENT.towns.some((t) => t.id === "acorn")) return { ...d, version: 10 };
      const defs = { jobs: [], works: [], knowledge: [], items: {}, races: [], ...(d.defs || {}) };
      const add = (key, x) => { if (!defs[key].some((y) => y.id === x.id)) defs[key].push(x); };
      add("races", { id: "halfling", name: "하플링", lifespan: [90, 120], adultAge: 20, market: 7, magic: 0.25, traits: { kindness: 0.15, ambition: -0.1, bravery: -0.05 },
        look: { skin: ["#f6d1ad", "#eab98f"], short: true, curly: true, hair: ["#7a4a26", "#b8742e", "#d9a85a", "#4a3020"] },
        names: ["포피", "밀로", "로지", "빌보", "데이지", "토비", "페린", "머틀", "올리", "클로버", "호브", "피핀", "메리골드", "탐"], born: 0 });
      add("knowledge", { id: "beekeeping", name: "양봉", domain: ["nature", "craft"], desc: "벌통을 돌보고 꿀을 채취한다" });
      add("jobs", { id: "beekeeper", name: "양봉가", teaches: ["beekeeping"], income: [1.5, 3.5], food: 0.8, entry_cost: 20, weight: 0, color: "#e0b02a", workplace: "fields", look: { hat: "veil" }, born: 0 });
      defs.items = { honey: { name: "꿀", food: 1, energy: 14, sell: 12, art: ["jar", "#e0a830"] }, honey_cake: { name: "꿀 케이크", food: 4, energy: 30, sell: 28, art: ["cake", "#e8c070"] }, ...defs.items };
      const founded = [...(d.founded || [])];
      if (d.towns && d.towns.acorn && !founded.some((f) => f.id === "acorn"))
        founded.unshift({ id: "acorn", name: "도토리골", nation: "greenhill", nationName: "초록언덕 자치령", pos: [Math.round(140 * SPREAD), Math.round(62 * SPREAD)], roads: ["granok", "lumen"],
          races: { halfling: 0.8, human: 0.2 }, job_bias: { cook: 3, farmer: 2, beekeeper: 3 }, founder: null, day: 0 });
      return { ...d, defs, founded, version: 10 };
    },
    // v10 → v11: 기억을 [사건, 세기, 직접, 들려준 이]에서 packMem 꼴로. 세기는 안 날로 되돌린다
    10: (d) => ({ ...d, version: 11, npcs: d.npcs.map((n) => ({ ...n, mem: n.mem.filter((m) => !Array.isArray(m) || d.events[m[0]]).map((m) => {
      if (!Array.isArray(m) || m.length !== 4 || m[1] > 1) return m;   // 이미 새 꼴
      const [e, s, f, v] = m, lag = Math.max(0, d.day - d.events[e][0] - Math.round(Math.log(s) / Math.log(f ? 0.995 : 0.985)));
      return f ? (lag < 2 ? e : [e, lag]) : [e, lag, v];
    }) })) }),
    // v11 → v12: 죽음의 까닭(death_why)과 행적 장부(ledger). 남아 있는 사건과 문장에서 되살린다 (이미 정리된 사건은 셀 수 없다)
    11: (d) => {
      const npcs = d.npcs.map((n) => ({ ...n, ledger: {}, ...(n.alive ? {} : { death_why: (OLD_WHY.find(([re]) => re.test(n.death_cause || "")) || [0, "unknown"])[1] }) }));
      for (const e of d.events) if (e) tally(npcs, e[1], e[3] ?? null, e[4] ?? null, e[9] ?? null, d.events[e[8]] ? d.events[e[8]][1] : null);
      return { ...d, npcs, version: 12 };
    },
  };
  const OLD_WHY = [[/굶주림/, "starve"], [/천수/, "age"], [/역병/, "plague"], [/고뿔|열병|덧나|노환/, "ill"], [/국경 싸움/, "border"], [/습격 때/, "raid"], [/괴물/, "monster"], [/복수에|반격당해|칼에|마법에/, "murder"], [/마왕|군대/, "war"]];
  /* 행적 (docs/AFTERLIFE.md S2): 사건은 저장할 때 솎아지지만, 남을 돕거나 해친 일은 그 사람에게 수로 남는다(n.ledger). [무게(해친 일은 음수), 문장]. 무게는 어느 것을 먼저 말할지만 정한다. 점수가 아니다.
   * 맥락이 다르면 다른 일이다: 사람을 죽여도 살인 · 복수 · 제 몸을 지킨 것은 따로 센다. 들키지 않은 도둑질(hidden)은 본인만 안다 */
  const DEEDS = {
    murder: [-40, (k) => `사람을 ${k}명 죽였다`], avenge: [-30, (k) => `원수를 ${k}명 죽였다`], defense: [-10, (k) => `덤벼든 사람을 ${k}명 죽였다`],
    revenge: [-8, (k) => `원한을 갚으려 ${k}번 습격했다`], assault: [-5, (k) => `사람을 ${k}번 때렸다`], theft: [-4, (k) => `남의 재물을 ${k}번 훔쳤다`], hidden: [-4, (k) => `아무도 모르게 ${k}번 훔쳤다`],
    cheat: [-4, (k) => `사랑하는 사람을 ${k}번 속였다`], debt: [-1, (k) => `빚을 ${k}번 못 갚았다`],
    heal: [10, (k) => `역병이 도는 마을을 ${k}번 돌봤다`], ward: [6, (k) => `마왕군의 습격을 ${k}번 막았다`], deed: [4, (k) => `전장에서 ${k}번 공을 세웠다`], bandits: [4, (k) => `산적을 ${k}번 몰아냈다`], forgive: [3, (k) => `잘못한 사람을 ${k}번 용서했다`],
    care: [2, (k) => `아픈 사람을 ${k}번 간호했다`], learn: [1, (k) => `지식을 ${k}번 가르쳐 주었다`], quest: [1, (k) => `남의 부탁을 ${k}번 들어주었다`], help: [1, (k) => `어려운 이웃을 ${k}번 도왔다`],
  };
  const TIMES = ["", "한 ", "두 ", "세 ", "네 ", "다섯 ", "여섯 ", "일곱 ", "여덟 ", "아홉 ", "열 "];
  const DEED_KEY = { counter: "revenge", caught: "theft", pickpocket: "theft", burglary: "theft", extort: "theft", livestock: "theft", theft_unknown: "hidden", debt_default: "debt", plague_heal: "heal", bandits_beaten: "bandits", reconcile: "forgive" };
  /** 사건 하나를 그 일을 한 사람의 장부에 적는다. why는 그 일을 부른 사건의 종류 */
  function tally(npcs, kind, actor, target, secret, why) {
    const key = kind === "murder" ? (why === "revenge" ? "avenge" : why === "counter" ? "defense" : "murder") : DEED_KEY[kind] || kind;
    const n = npcs[key === "hidden" ? secret : actor]; if (!n || !DEEDS[key] || (kind === "learn" && target === null)) return;
    const L = (n.ledger = n.ledger || {}); L[key] = (L[key] || 0) + 1;
    if (kind === "theft" && why === "theft_unknown" && L.hidden) L.hidden--;   /* 숨긴 도둑질이 드러났다 */
  }
  /** 행적을 문장으로, 무거운 것부터. all이면 본인만 아는 일도 */
  const deedLines = (n, all) => Object.entries(n.ledger || {}).filter(([k, v]) => v > 0 && DEEDS[k] && (all || k !== "hidden")).map(([k, v]) => ({ good: DEEDS[k][0] > 0, w: Math.abs(DEEDS[k][0]) * Math.sqrt(v), text: DEEDS[k][1](TIMES[v] || v) })).sort((a, b) => b.w - a.w);   // 제곱근: 작은 친절을 많이 했다고 살인이 뒤로 숨지 않는다
  /* 기억 { e 사건, d 안 날, f 직접, v 들려준 이 }. 저장할 때는 겪은 날 안 일은 사건 번호만, 뒤에 안 일은 [사건, 며칠 뒤], 들은 일은 [사건, 며칠 뒤, 들려준 이], 물려받은 옛이야기(t)는 그 끝에 1 */
  const packMem = (w, m) => { const lag = m.d - w.events[m.e].day; return m.t ? [m.e, lag, m.v, 1] : !m.f ? [m.e, lag, m.v] : lag ? [m.e, lag] : m.e; };
  const readMem = (w, m) => { const [e, lag, v, t] = Array.isArray(m) ? m : [m, 0], ev = w.events[e]; return ev ? { e, d: ev.day + lag, f: v === undefined, v: v ?? null, ...(t ? { t } : {}) } : null; };
  /** 기억의 세기: 직접 본 일과 옛이야기는 하루 0.5%, 들은 일은 1.5%씩 흐려진다 */
  const memS = (w, m) => (m.f || m.t ? 0.995 : 0.985) ** (w.day - m.d);
  function migrate(d) {
    let v = d.version || 2;
    while (v < SAVE_VERSION) {
      if (!MIGRATIONS[v]) throw new Error(`저장 형식 ${v}을 읽을 수 없습니다`);
      d = MIGRATIONS[v](d); v = d.version;
    }
    return d;
  }

  // ================================================================ World
  class World {
    constructor(seed) {
      this.seed = seed;
      this.defs = { jobs: [], works: [] }; applyDefs(this); // 세계에서 생긴 정의 (새 세계는 비어 있다)
      this.rng = new RNG(seed);
      this.name = "탄드렐";
      this.land = { lay: 1 };   /* 마을마다 다른 배치 (townLay). 예전 저장에는 없어 옛 배치 그대로다 */
      this.day = 0;
      this.towns = {};
      for (const t of CONTENT.towns) {
        this.towns[t.id] = { id: t.id, name: t.name, nation: t.nation, border: !!t.border,
          races: t.races, job_bias: t.job_bias || {}, start_pop: t.population, food: t.population * 15, fallen: false, seeded: false, x: t.pos[0], y: t.pos[1] };
      }
      /* 나라: 마을은 나라의 이름이 아니라 id를 가진다(town.nation). 이름·세운 때·세운 사람·갈라져 나온 나라는 여기에 */
      this.nations = {};
      for (const t of Object.values(this.towns)) ensureNation(this, t.nation);
      this.assets = {};         // 집 같은 자산 { "house:lumen:3": {kind, town, hid, owner, style, mods} }
      this.worldId = null;      // 세계 식별자 (newWorld에서 정한다. 창작물·기록이 어느 세계 것인지 가리킨다)
      this.npcs = [];
      this.events = [];
      this.byChar = new Map();  // 인물 id → 그 사람이 행위자·대상인 사건 id들 (저장하지 않고 다시 만든다)
      this.chronicle = [];
      this.pendingVows = [];
      this.usedNames = new Set();
      this.droughtUntil = -1;
      this.initialPop = 0;
      this.war = {};
      this.playerId = null;
      this.playerAction = null;
      this.autoDays = 0;
      this.onEvent = null;
      // 플레이어의 하루와 앎 (life.js가 사용)
      this.clock = 0;           // 06:00부터 흐른 분 (0~1440)
      this.dayOpen = false;
      this.queue = []; this.qi = 0;
      this.onDawn = null;
      this.ppos = null;         // 지도 위 플레이어 위치 {x, y}
      this.trail = 0;           // 마을 밖에서 걸은 걸음 수
      this.journal = [];        // 플레이어가 알게 된 이야기와 그 출처
      this.episodes = [];       // 플레이어의 선택을 기다리는 일들
      this.epSeq = 0;
      this.papers = [];         // 아침 신문
      this.lastPaper = 0;
      this.todayLog = [];       // 오늘 내가 한 일의 결과
      this.onLearn = null;      // (n, ev, src, via) 플레이어가 무언가를 알게 됐을 때
      this.onApproach = null;   // (npc, player) NPC가 플레이어에게 다가올 때
    }

    // ---- 시간
    get year() { return Math.floor(this.day / DPY) + 1; }
    get season() { return SEASONS[Math.floor((this.day % DPY) / DPS)]; }
    date(d = this.day) { return `${Math.floor(d / DPY) + 1}년 ${SEASONS[Math.floor((d % DPY) / DPS)]} ${(d % DPS) + 1}일`; }
    ago(d) {
      const diff = this.day - d;
      if (diff >= DPY) return `${Math.floor(diff / DPY)}년 전`;
      if (diff >= DPS) return `${Math.floor(diff / DPS)}계절 전`;
      return diff === 1 ? "하루 전" : diff === 2 ? "이틀 전" : diff === 3 ? "사흘 전" : diff > 0 ? `${diff}일 전` : "같은 날";
    }
    harvestMult() { const m = HARVEST[this.season]; return this.day < this.droughtUntil ? m * 0.5 : m; }

    // ---- 조회
    job(n) { return JOBS[n.job]; }
    alive() { return this.npcs.filter((n) => n.alive); }
    residents(tid, adultsOnly = false) {
      return this.npcs.filter((n) => n.alive && n.town === tid && !n.at_war && !n.outside && !n.trip && !n.away && (!adultsOnly || isAdult(n)));
    }
    foodPrice(t) {
      const r = t.food / Math.max(1, this.residents(t.id).length);
      return r > 8 ? 1 : r > 3 ? 2 : 4;
    }
    jobName(n) { if (n.role === "hero") return "용사"; if (!isAdult(n)) return "아이"; return (n.towerApprentice && n.job === "mage" ? "수습 " : "") + JOBS[n.job].name; }
    label(n) { return `${n.name}(${RACES[n.race].name} ${this.jobName(n)})`; }
    ev(id) { return id === null || id === undefined ? null : this.events[id] || null; }
    /** 이 사람의 생애 사건 (행위자이거나 대상). 정리된 사건은 빠진다 */
    lifeOf(id, minImp = 0) { return (this.byChar.get(id) || []).map((i) => this.events[i]).filter((e) => e && e.imp >= minImp); }
    indexEvent(ev) {
      for (const id of new Set([ev.actor, ev.target])) if (id !== null && id !== undefined) { let l = this.byChar.get(id); if (!l) this.byChar.set(id, (l = [])); l.push(ev.id); }
    }
    reindexEvents() { this.byChar = new Map(); for (const e of this.events) if (e) this.indexEvent(e); }
    get player() { return this.playerId === null ? null : this.npcs[this.playerId]; }

    // ---- 생성
    newName(race) {
      const pool = RACES[race].names, unused = pool.filter((x) => !this.usedNames.has(x));
      const here = unused.filter((x) => lhash([...x].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), this.seed, 21) < 0.6), free = here.length ? here : unused;   /* 세계마다 흔한 이름이 다르다 */
      let name;
      if (free.length) name = this.rng.choice(free);
      else {
        for (let i = 0; i < 200; i++) {
          const [a, b] = this.rng.sample2(pool);
          name = a.slice(0, Math.max(1, a.length - 1)) + b.slice(-1);
          if (!this.usedNames.has(name)) break;
        }
      }
      this.usedNames.add(name);
      return name;
    }
    randomTraits(race) {
      const bias = RACES[race].traits || {};
      const t = {};
      for (const k of ["greed", "kindness", "bravery", "ambition"]) t[k] = clamp(this.rng.next() + (bias[k] || 0), 0, 1);
      return t;
    }
    /** 이 세계에 있는 직업인가 (emerge가 붙은 직업은 누군가 처음 시작해야 생긴다) */
    jobOpen(id) { const j = JOBS[id]; return !!j && !j.ended && (!j.emerge || (this.jobsOpen || []).includes(id)); }
    openJobs() { return CONTENT.jobs.filter((j) => this.jobOpen(j.id)); }
    pickJob(town, n = null) {
      const ids = Object.keys(JOBS).filter((id) => this.jobOpen(id));
      return this.rng.choices(ids, ids.map((j) => JOBS[j].weight * (town.job_bias[j] || 1) * (n ? leanTo(n, JOBS[j]) : 1)));
    }
    spawn(tid, { race = null, job = null, ageYears = null, name = null, span = [0, 0.7] } = {}) {
      const town = this.towns[tid];
      race = race || this.rng.choices(Object.keys(town.races), Object.values(town.races));
      const r = RACES[race];
      if (ageYears === null) { const lo = Math.max(adultAge(race), Math.floor(r.lifespan[0] * span[0])); ageYears = this.rng.randint(lo, Math.max(lo + 1, Math.floor(r.lifespan[0] * span[1]))); }
      const n = {
        id: this.npcs.length, name: name || this.newName(race), race, job,
        town: tid, home: tid, traits: this.randomTraits(race),
        age_days: ageYears * DPY + this.rng.randint(0, DPY - 1), lifespan: this.rng.randint(r.lifespan[0], r.lifespan[1]),
        gold: this.rng.uniform(5, 40), hunger: 0, health: 10, alive: true, death_day: null, death_cause: null,
        rel: {}, mem: [], known: new Set(), spouse: null, parents: [], children: [], goal: null, fame: 0,
        at_war: false, service_left: 0, role: null, jail: 0, job_cooldown: 0, flags: new Set(),
        controller: "ai", vowed: {}, lover: null, outside: false,
        dream: null, stat: { help: 0, towns: [tid] }, house: null,
        grown: ageYears >= adultAge(race),
        heritage: heritageOf(race),                                  // 혈통 {종족: 비율}
        birthplace: { town: tid, nation: town.nation, day: this.day }, // 태어난 곳 (이 세계에 처음 나타난 곳)
        culture: town.nation,                                        // 자란 문화권 (지금은 자란 곳의 나라)
        skills: {},                                                  // 기술 {id: {lv, xp}}
      };
      n.look = makeLook(n, Math.floor(lhash(n.id, this.seed, 9) * 1e6));   /* 생김새 번호(no): 세계마다 다르다. 옷과 모자도 이 번호로 정한다(render.js) */
      if (!job) n.job = this.pickJob(town, n);   /* 타고난 것과 성격에 끌려 고른다 */
      n.dress = dressBy(n);
      for (const k of r.knows || []) learn(n, k, "race"); // 종족이 태어날 때부터 아는 것 (예: 용족의 말)
      if (n.grown) {
        setJob(n, n.job);
        // 처음부터 있던 어른은 일해 온 햇수만큼 솜씨가 있다 (해마다 일한 날의 절반쯤)
        const yrs = Math.max(0, ageYears - adultAge(race)) * this.rng.uniform(0.2, 0.7);
        for (const k of (JOBS[n.job] && JOBS[n.job].teaches) || []) addXp(n, k, Math.round(Math.min(yrs, 12) * DPY * 0.5));
      }
      this.npcs.push(n);
      settleIn(this, n, pickHouse(this, tid));
      return n;
    }
    populate() {
      /* 세계마다 · 마을마다 다르다: 가진 돈(rich · purse), 늙은 마을과 젊은 마을(grey), 혼인한 몫(wed), 왕을 세우는 잣대(kingBy) */
      const R = this.rng, out = outsideOf(this), rich = R.uniform(0.6, 1.5), wed = R.uniform(0.2, 0.55), greys = {};
      for (const N of Object.values(this.nations)) N.kingBy = R.choice(Object.keys(KING_BY));
      for (const t of Object.values(this.towns)) {
        const purse = rich * R.uniform(0.7, 1.35), grey = (greys[t.id] = R.next());
        for (let i = 0; i < t.start_pop; i++) {
          const n = this.spawn(t.id, { span: R.next() < grey * 0.35 ? [0.78, 0.98] : [0, 0.45 + grey * 0.3] }), base = n.gold * 3;   // 처음 사람들의 모은 돈: 돈이 새로 생기지 않으니 세계 돈은 이만큼에서 시작한다 (지시서 023)
          n.gold = base * purse; n.dress = dressBy(n, n.gold / 3); out.gold -= n.gold - base;   // 넉넉하거나 모자란 만큼은 바깥 돈에서 옮긴다
        }
        t.treasury = Math.round(150 * purse); out.gold -= t.treasury;   // 처음 금고 (가게가 플레이어 물건을 살 돈)
        const people = this.residents(t.id);
        for (const a of people) for (const b of people) {
          if (a.id < b.id && this.rng.next() < 0.35) {
            const v = this.rng.gauss(10, 30);
            adjust(a, b.id, v + this.rng.gauss(0, 10));
            adjust(b, a.id, v + this.rng.gauss(0, 10));
          }
        }
        const singles = this.rng.shuffle(people.slice());
        while (singles.length > 1) {   // 나이가 비슷한 사람끼리
          const a = singles.shift(), k = singles.findIndex((b) => Math.abs(lifeFrac(a) - lifeFrac(b)) < 0.2); if (k < 0) continue;
          const b = singles.splice(k, 1)[0];
          if (R.next() < wed) { a.spouse = b.id; b.spouse = a.id; a.rel[b.id] = 70; b.rel[a.id] = 70; settleIn(this, b, a.house); }
        }
        t.seeded = true;
      }
      /* 처음부터 있던 핏줄: 나이 든 사람의 다 자란 자식(넷에 하나는 다른 마을에 산다)과, 부부가 기르는 아이 */
      const first = this.npcs.slice(), spouseOf = (n) => (n.spouse === null ? null : this.npcs[n.spouse]);
      for (const p of first.slice().sort((a, b) => age(b) - age(a))) {   /* 나이 든 사람부터: 제 부모를 닮은 다음에 자식에게 물려준다 */
        if (lifeFrac(p) < 0.5 || p.children.length) continue;
        const q = spouseOf(p), ps = q && q.race === p.race && !q.children.length ? [p, q] : [p], young = Math.min(...ps.map(age)), a0 = adultAge(p.race);
        const fit = (c) => c.race === p.race && !c.parents.length && !ps.includes(c) && young - age(c) >= a0 && !p.children.some((id) => id === c.spouse);   // 남매끼리 부부가 되지 않게
        for (let k = R.randint(0, 2); k > 0; k--) {
          const far = R.next() < 0.25, pool = first.filter((c) => fit(c) && (c.town === p.town) !== far); if (!pool.length) continue;
          takeAfter(R.choice(pool), ps);
        }
      }
      for (const n of first) {
        const m = spouseOf(n); if (!m || m.id < n.id || n.children.length || m.children.length) continue;
        for (let k = R.next() < 0.7 - greys[n.town] * 0.5 ? R.randint(1, 2) : 0; k > 0; k--) {
          const race = R.choice([n.race, m.race]), top = Math.min(adultAge(race), ...[n, m].map((x) => age(x) - adultAge(x.race))) - 1; if (top < 0) continue;
          const c = this.spawn(n.town, { race, job: R.choice([n.job, m.job]), ageYears: R.randint(0, Math.floor(top)) });
          c.gold = 0; settleIn(this, c, n.house); takeAfter(c, [n, m]);
        }
      }
      syncContent(this, true);
      for (const n of this.npcs) if (isAdult(n) && !n.dream) pickDream(n, this, true);
      this.initialPop = this.npcs.filter(isAdult).length;
    }

    // ---- 기억
    remember(n, ev, firsthand, via = null, src = null) {
      if (!n.alive || n.known.has(ev.id)) return false;
      n.known.add(ev.id);
      n.mem.push({ e: ev.id, d: this.day, f: firsthand, v: via });
      ponder(this, n, ev, firsthand);
      if (ev.actor !== null && ev.actor !== n.id && ev.sent !== 0) {
        const w = firsthand ? 1 : 0.6;
        let d;
        if (ev.target === n.id) d = ev.sent * 3;
        else if (ev.target !== null && family(n).has(ev.target)) d = ev.sent * 3 * w;
        else if (ev.target !== null && opinion(n, ev.target) >= 40) d = ev.sent * 2 * w;
        else d = ev.sent * w * (0.3 + n.traits.kindness);
        adjust(n, ev.actor, d);
        if (ev.sent < 0 && !n.goal && n.controller !== "player" && opinion(n, ev.actor) <= -65 && this.npcs[ev.actor].alive
            && this.day - (n.vowed[ev.actor] ?? -1e9) > 240
            && n.traits.bravery + (1 - n.traits.kindness) > 1.0) {
          n.goal = { type: "revenge", target: ev.actor, origin: ev.id, vow: null, wait: 0 };
          n.vowed[ev.actor] = this.day;
          this.pendingVows.push([n.id, ev.id]);
        }
      }
      if (n.controller === "player" && n.id === this.playerId && this.onLearn) {
        const kind = src || (ev.actor === n.id || ev.target === n.id ? "self" : firsthand ? "seen" : "told");
        this.onLearn(n, ev, kind, via);
      }
      return true;
    }

    // ---- 사건
    record(kind, text, o = {}) {
      const { actor = null, target = null, town = null, imp = 1, sent = 0, cause = null, wr = 0.25, notify = [], secret = null, data = null } = o;
      // data: 문장(text)과 별개로 남기는 구조화 값. 예: career {from, to}, learn {skill}. 연대기·생애·심판이 문장 대신 이것을 읽는다
      const ev = { id: this.events.length, day: this.day, kind, text, actor, target, town, imp, sent, cause, secret, data };
      this.events.push(ev);
      this.indexEvent(ev);
      tally(this.npcs, kind, actor, target, secret, cause !== null && this.events[cause] ? this.events[cause].kind : null);
      if (imp >= 7) this.chronicle.push(ev.id);
      turnBy(this, kind, actor, target);
      if (actor !== null && imp >= 2 && this.npcs[actor]) { const a = this.npcs[actor]; a.deed = a.deed || {}; a.deed[town || a.town] = this.day; } // 영향력: 요즘 한 일
      const inv = new Set([actor, target].filter((x) => x !== null));
      for (const i of inv) this.remember(this.npcs[i], ev, true);
      for (const i of notify) if (!inv.has(i)) this.remember(this.npcs[i], ev, true);
      if (town && wr > 0) for (const n of this.residents(town)) if (!inv.has(n.id) && this.rng.next() < wr && !n.asleep) this.remember(n, ev, true);
      ponderAll(this, ev);
      if (this.onEvent) this.onEvent(ev);
      this.flushVows();
      return ev;
    }
    flushVows() {
      while (this.pendingVows.length) {
        const [nid, oid] = this.pendingVows.shift();
        const n = this.npcs[nid], origin = this.events[oid];
        if (!n.alive || !n.goal || n.goal.vow !== null) continue;
        const enemy = this.npcs[n.goal.target];
        const vow = this.record("vow", `${jo(n.name, "이/가")} ${enemy.name}에게 복수를 다짐했다 (원인: ${origin.text})`,
          { actor: n.id, town: n.town, imp: 4, cause: origin.id, wr: 0.1 });
        n.goal.vow = vow.id;
      }
    }
    /** why: 까닭 starve 굶주림 · age 천수 · ill 병 · plague 역병 · war 마왕군과 싸움 · raid 마왕군 습격 · border 나라끼리 싸움 · monster 괴물 · murder 사람 손 */
    die(n, how, { why = null, killer = null, imp = 4, cause = null, kind = "death" } = {}) {
      if (!n.alive) return null;
      n.alive = false; n.death_day = this.day; n.death_cause = how; n.death_why = why || (killer !== null ? "murder" : "unknown");
      const fam = family(n);
      const mourners = this.alive().filter((m) => opinion(m, n.id) >= 50 || fam.has(m.id)).map((m) => m.id);
      mourn(this, n); // 가족의 슬픔 (배우자 기록이 지워지기 전에)
      if (n.spouse !== null && this.npcs[n.spouse].alive) { const s = this.npcs[n.spouse]; s.spouse = null; s.flags.add("widowed"); s.lateSpouse = n.id; }
      if (n.fame >= 10) imp = Math.max(imp, 7);
      const ev = this.record(kind, `${jo(n.name, "이/가")} ${how} 세상을 떠났다`,
        { actor: killer, target: n.id, town: n.town, imp, sent: killer !== null ? -20 : 0, cause, wr: 0.5, notify: mourners });
      if (n.engaged) { const R = (this.rites || []).find((x) => x.id === n.engaged); if (R) { R.state = "off"; for (const id of [R.a, R.b]) if (this.npcs[id]) this.npcs[id].engaged = null; } }
      planFuneral(this, n); // 이틀 뒤 장례
      if (n.controller === "player") n.estate = this.day; else estate(this, n, ev);   // 유산. 플레이어의 것은 누가 뒤를 이을지 고를 때까지 하루 그대로 둔다
      passHouses(this, n, ev); // 그 사람이 주인이던 집은 같은 집 식구에게 넘어간다 (배우자 → 자녀 → 다른 식구)
      if (why === "war" || why === "raid") for (const mid of mourners) { const m = this.npcs[mid]; m.flags.add("demon_grudge"); m.traits.bravery = Math.min(1, m.traits.bravery + 0.1); }
      if (killer !== null && !(cause !== null && this.events[cause] && this.events[cause].kind === "counter")) {   // 덤벼든 사람을 막다가 죽인 것은 살인죄가 아니다
        const k = this.npcs[killer];
        const guards = this.residents(k.town, true).filter((g) => JOBS[g.job].guard);
        if (k.alive && guards.length && this.rng.next() < 0.6) {
          const dests = Object.values(this.towns).filter((t) => t.id !== k.town && !t.fallen);
          if (dests.length) {
            const dest = this.rng.choice(dests), old = this.towns[k.town].name;
            this.move(k, dest.id, false);
            this.record("exile", `${jo(k.name, "이/가")} 살인죄로 ${old}에서 추방되어 ${jo(dest.name, "으로/로")} 떠났다`,
              { actor: k.id, town: dest.id, imp: 6, cause: ev.id, wr: 0.3 });
          }
        }
      }
      return ev;
    }
    move(n, tid, withFamily = true) {
      if (n.town === tid && n.house) return; // 이미 그 마을에 산다
      const old = n.town, house = n.controller === "player" ? null : pickHouse(this, tid);
      n.town = tid; if (n.away && n.away.at === tid) n.away = null;   /* 다니러 와 있던 마을로 이사하면 이제 손님이 아니다 */
      if (house) settleIn(this, n, house);
      if (withFamily) for (const fid of family(n)) {
        const f = this.npcs[fid];
        if (f.alive && f.town === old && !f.at_war && f.controller !== "player" && !isRuler(this, f) && (fid === n.spouse || !isAdult(f))) { f.town = tid; if (f.away && f.away.at === tid) f.away = null; if (house) settleIn(this, f, house); }
      }
    }

    // ================================================================ 저장 / 불러오기
    /** 저장용 JSON 문자열. 아무도 기억하지 않는 사소한 옛 사건은 정리해 크기를 줄인다. */
    serialize() {
      const keep = new Set(this.chronicle);
      for (const j of this.journal) keep.add(j.e);
      for (const p of this.papers) for (const id of p.items) keep.add(id);
      for (const ep of this.episodes) if (ep.ev !== null && ep.ev !== undefined) keep.add(ep.ev);
      /* 죽은 사람은 기억 대신 묘비를 남긴다: 한 일 가운데 큰 것 열둘. 그 사람만 알던 잔일은 함께 묻힌다 (플레이어로 살다 간 사람의 기억은 남긴다) */
      const minds = new Set(this.npcs.filter((n) => n.alive || n.controller === "player"));
      for (const n of this.npcs) {
        if (minds.has(n)) for (const m of n.mem) keep.add(m.e);
        else for (const e of this.lifeOf(n.id, 2).sort((a, b) => b.imp - a.imp || b.day - a.day).slice(0, 12)) keep.add(e.id);
        if (n.goal) { keep.add(n.goal.origin); if (n.goal.vow !== null) keep.add(n.goal.vow); }
      }
      const recent = this.day - 2 * DPY;
      for (const e of this.events) if (e && (e.imp >= 3 || e.day >= recent)) keep.add(e.id);
      // 남긴 사건이 가리키는 원인 사건도 남긴다 (사슬 보존)
      const stack = [...keep];
      while (stack.length) {
        const e = this.events[stack.pop()];
        if (e && e.cause !== null && !keep.has(e.cause)) { keep.add(e.cause); stack.push(e.cause); }
      }
      const events = this.events.map((e) => {
        if (!e || !keep.has(e.id)) return 0;
        const a = [e.day, e.kind, e.text, e.actor, e.target, e.town, e.imp, e.sent, e.cause, e.secret ?? null, e.data || null];
        while (a[a.length - 1] === null) a.pop();   // 끝의 빈칸은 적지 않는다
        return a;
      });
      /* 아는 일: 누가 아직 기억하는 일과 플레이어가 겪은 일만 (잊은 일을 다시 새 소식으로 듣지 않게). 제 기억에 있는 것은 두 번 적지 않는다 */
      const p = this.player, live = new Set(), mine = (e) => e && (e.actor === p.id || e.target === p.id);
      for (const n of minds) for (const m of n.mem) live.add(m.e);
      if (p) for (const id of p.known) if (mine(this.events[id])) live.add(id);
      // 숫자는 반올림하지 않는다: 불러온 세계가 저장하지 않은 세계와 똑같이 이어지도록
      const npcs = this.npcs.map((n) => {
        if (!minds.has(n)) return { ...n, mem: [], known: [], flags: [...n.flags] };
        const own = new Set(n.mem.map((m) => m.e)), of = n === p ? keep : live;
        return { ...n, mem: n.mem.map((m) => packMem(this, m)), known: [...n.known].filter((id) => of.has(id) && !own.has(id)), flags: [...n.flags] };
      });
      /* 마을: 정의에서 오는 칸만 빼고 모두 적는다. 적을 칸을 하나씩 고르던 때 품종 산지 · 이름난 연장 · 셋값 · 여관 값이 빠져 불러올 때마다 사라졌다 (2026-12-22) */
      const towns = Object.fromEntries(Object.entries(this.towns).map(([k, { id, name, border, races, job_bias, start_pop, x, y, founded, founder, ...t }]) => [k, { ...t, seeded: true }]));
      return JSON.stringify({
        format: "asteria-world", version: SAVE_VERSION, worldId: this.worldId,
        clock: this.clock, dayOpen: this.dayOpen, queue: this.queue, qi: this.qi, ppos: this.ppos, trail: this.trail, journal: this.journal, episodes: this.episodes, epSeq: this.epSeq,
        papers: this.papers, lastPaper: this.lastPaper, infInit: !!this.infInit, todayLog: this.todayLog, land: this.land || {}, session: this.session || {}, name: this.name, seed: this.seed, rng: this.rng.s, day: this.day,
        towns, nations: this.nations, npcs, events, chronicle: this.chronicle, war: { ...this.war, refused: [...(this.war.refused || [])] },
        tieBands: this.tieBands || {}, ties: this.ties || {}, natWar: this.natWar || null, natWarHist: this.natWarHist || [], droughtUntil: this.droughtUntil, usedNames: [...this.usedNames], initialPop: this.initialPop, worldLog: this.worldLog || {}, founded: this.founded || [], jobsOpen: this.jobsOpen || [], defs: this.defs, appts: this.appts || [], apptSeq: this.apptSeq || 0, trips: this.trips || [], tripSeq: this.tripSeq || 0, rites: this.rites || [], riteSeq: this.riteSeq || 0, realm: this.realm || null, waiting: this.waiting || [], weather: this.weather || null, holiday: this.holiday || null, festivalToday: this.festivalToday || {}, lifeDone: this.lifeDone || 0, jobSeen: this.jobSeen || {}, lastGenesis: this.lastGenesis ?? null, raceGone: this.raceGone || [], racesSeen: this.racesSeen || null, assets: this.assets, debts: this.debts || [], hires: this.hires || [], unions: this.unions || [], innMods: this.innMods || {}, raids: this.raids || {}, roads: this.roads || null,
        playerId: this.playerId, autoDays: this.autoDays, outside: this.outside || null,
      });
    }
    static deserialize(json) {
      let d = typeof json === "string" ? JSON.parse(json) : json;
      if (d.format !== "asteria-world") throw new Error("탄드렐 세계 저장 파일이 아닙니다");
      d = migrate(d);
      const w = new World(d.seed);
      w.defs = d.defs || { jobs: [], works: [] }; renameDefs(w.defs); applyDefs(w); w.jobSeen = d.jobSeen || {}; w.weather = d.weather || null; w.appts = d.appts || []; w.apptSeq = d.apptSeq || 0; w.trips = d.trips || []; w.tripSeq = d.tripSeq || 0; w.rites = d.rites || []; w.riteSeq = d.riteSeq || 0; w.ties = d.ties || {}; w.tieBands = d.tieBands || {}; w.natWar = d.natWar || null; w.natWarHist = d.natWarHist || []; w.realm = d.realm || null; w.waiting = d.waiting || []; w.holiday = d.holiday || null; w.festivalToday = d.festivalToday || {}; w.lifeDone = d.lifeDone || 0; w.lastGenesis = d.lastGenesis ?? null; w.raceGone = d.raceGone || []; w.roads = d.roads || null;
      w.worldId = d.worldId;
      w.name = d.name || "탄드렐";
      for (const def of d.founded || []) addTown(w, def); // 저장된 마을 상태를 덮어쓰기 전에 세운 나라의 마을을 만든다
      w.rng.s = d.rng >>> 0;
      w.day = d.day;
      for (const [k, t] of Object.entries(d.towns)) if (w.towns[k]) Object.assign(w.towns[k], t, { seeded: true });
      w.nations = { ...w.nations, ...(d.nations || {}) };
      for (const t of Object.values(w.towns)) ensureNation(w, t.nation); // 콘텐츠 팩이 새로 더한 나라
      w.events = d.events.map((e, id) => (e === 0 || e === null ? null : {
        id, day: e[0], kind: e[1], text: e[2], actor: e[3], target: e[4], town: e[5], imp: e[6], sent: e[7], cause: e[8] ?? null, secret: e[9] ?? null, data: e[10] ?? null }));
      w.reindexEvents();
      w.npcs = d.npcs.map((n) => ({ lover: null, outside: false, dream: null, stat: { help: 0, towns: [n.town] }, ...n, flags: new Set(n.flags), mem: n.mem.map((m) => readMem(w, m)).filter(Boolean) }));
      for (const n of w.npcs) n.known = new Set([...n.known, ...n.mem.map((m) => m.e)]);
      for (const n of w.npcs) if (n.goal && !w.events[n.goal.origin]) n.goal = null;
      w.chronicle = d.chronicle.filter((id) => w.events[id]);
      w.war = { ...d.war, refused: new Set(d.war.refused || []) };
      w.droughtUntil = d.droughtUntil; w.worldLog = d.worldLog || {}; w.jobsOpen = d.jobsOpen || []; w.racesSeen = d.racesSeen || null; w.assets = d.assets || {}; w.debts = d.debts || []; w.hires = d.hires || []; w.unions = d.unions || []; w.innMods = d.innMods || {}; w.raids = d.raids || {};

      w.usedNames = new Set(d.usedNames);
      w.initialPop = d.initialPop;
      w.playerId = d.playerId ?? null;
      { const p = w.npcs[w.playerId]; if (p && !p.grown && !p.parents.length) { p.grown = true; p.age_days = Math.max(p.age_days, (adultAge(p.race) + 3) * DPY); } }   // 옛 저장: 엘프 · 드워프로 시작한 사람이 어른이 아니던 것 (이 세계에서 태어난 아이는 부모가 있다)
      w.autoDays = d.autoDays || 0; w.outside = d.outside || null;
      w.clock = d.clock || 0; w.dayOpen = !!d.dayOpen; w.queue = d.queue || []; w.qi = d.qi || 0; w.ppos = d.ppos || null; w.trail = d.trail || 0;
      w.journal = (d.journal || []).filter((j) => w.events[j.e]);
      w.episodes = (d.episodes || []).filter((ep) => ep.ev === null || ep.ev === undefined || w.events[ep.ev]);
      w.epSeq = d.epSeq || 0; w.papers = (d.papers || []).map((p) => ({ ...p, items: p.items.filter((id) => w.events[id]) }));
      w.lastPaper = d.lastPaper ?? w.day; w.infInit = d.infInit ?? true; w.todayLog = d.todayLog || []; w.land = d.land || {}; w.session = d.session || {}; w.ext = null;
      return w;
    }
  }

  // ================================================================ 행동 (NPC와 플레이어 공용)
  const power = (w, n) => n.traits.bravery * 8 + n.health * 0.6 + Math.min(n.fame, 15) * 0.3 + (JOBS[n.job].fighter ? 4 : 0) + Math.max(0, skillLv(n, "battle") - 1);
  const related = (a, b) => family(a).has(b.id) || a.parents.some((p) => b.parents.includes(p));

  // ---- 수요와 공급: 같은 일을 하는 사람이 많을수록 벌이가 줄고, 먹을 것이 모자라면 먹을 것을 만드는 일이 귀해진다
  function jobDemand(w, job, tid, extra = 0) {
    const town = w.towns[tid], adults = w.residents(tid, true);
    const open = w.openJobs(), total = open.reduce((s, j) => s + j.weight, 0);
    // 이 마을에 알맞은 일꾼 수. 농사처럼 많이 먹을 것을 만드는 일은 마을 어른의 4할쯤이 해야 모두가 먹고산다
    // 세계에서 생긴 직업(weight 0)은 드문 일이라 마을에 한 사람도 다 필요하지 않다
    const want = job.weight ? Math.max(1, adults.length * (job.weight / total)) : 0.4;
    const have = adults.filter((x) => x.job === job.id).length + extra;
    let f = clamp((want + 1) / (have + 1), 0.35, 2.2);
    if (job.food) { // 곡식값이 오르거나 곳간이 비어 가면 먹을 것을 만드는 일이 귀해진다
      const days = town.food / Math.max(1, w.residents(tid).length);
      f *= [1, 1, 1.6, 1.6, 2.4][Math.min(4, w.foodPrice(town))] * (days < 10 ? 1.8 : days < 30 ? 1.3 : 1);
    }
    return f;
  }
  /** 이 일을 하면 하루에 얼마쯤 벌까 (지시서 023): 그 마을에서 그 일로 실제 번 것(t.pay, 하루 끝에 모은다). 한 사람 더 들면 나눠 먹는다.
   *  아직 아무도 안 해 봤으면 만드는 것의 부르는 값 × 하루 만드는 양, 그것도 없으면 처음 짐작(income) */
  /* 마을이 고용하는 일 (docs/DIVERSITY.md 8장): 경비 · 우편의 품삯은 마을이 부른다. 있어야 할 사람이 없으면 날마다 조금씩 올려 부르고, 넘치면 내린다. 금고에 들어오는 돈으로 낼 수 있는 데까지만 */
  const CREW = ["guard", "courier"], wageOf = (t, J) => (t && t.wage && t.wage[J.id]) || (J.income[0] + J.income[1]) / 2;
  function crewWant(w, t, id) {
    const k = w.residents(t.id, true).length; if (k < 6) return 0;
    if (id === "courier") return k >= 9 ? 1 : 0;
    return 1 + (k >= 14 ? 1 : 0) + (w.events.slice(-400).filter((e) => e && e.town === t.id && e.kind === "theft" && w.day - e.day <= 60).length >= 3 ? 1 : 0);
  }
  function wageDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const inc = (t.tLog ? t.tLog.in : (t.treasury || 0) / 2) / DPS + Math.max(0, t.treasury || 0) / 90 + (t.worksPot || 0) / 30; t.wage = t.wage || {};
      for (const id of CREW) {
        const J = JOBS[id]; if (!J || !w.jobOpen(id)) continue;
        const want = crewWant(w, t, id), have = w.residents(t.id, true).filter((n) => n.job === id && !n.retired).length, low = (J.income[0] + J.income[1]) / 3;
        t.wage[id] = Math.round(clamp(wageOf(t, J) * (have < want ? 1.05 : have > want ? 0.97 : 1), low, Math.max(low * 1.5, inc * (id === "guard" ? 1 : 0.5) / Math.max(1, want))) * 100) / 100;
      }
    }
  }
  /** 무딘 채 밀려 있는 연장 (하루에 맡겨질 만큼: 3할) */
  const fixBacklog = (w, tid) => w.residents(tid, true).filter((m) => isAdult(m) && m.controller !== "player" && (m.toolWear || 0) >= TOOL_LIFE).length * 0.3;
  function expectedIncome(w, job, tid, extra = 0) {
    const t = w.towns[tid], have = w.residents(tid, true).filter((x) => x.job === job.id).length, seen = t && ((job.seasonal && t.payY) || t.pay || {})[job.id];   /* 농사는 가을걷이 때만 보지 않고 한 해 벌이로 견준다 */
    if (CREW.includes(job.id)) return wageOf(t, job) * Math.min(1, Math.max(0.3, crewWant(w, t, job.id)) / Math.max(1, have + extra));   /* 마을이 부르는 품삯 그대로 */
    if (job.id === "priest" && !have && t && t.alms) return t.alms / Math.max(1, extra) + 1;   /* 사제가 없는 마을에서 하루에 모이는 헌금 */
    if (seen != null && have > 0) return seen * have / (have + extra) * (job.food && job.seasonal && t ? Math.max(1, askOf(w, t, GRAIN) / (t.grainY || itemVal(GRAIN))) : 1) + (job.id === "blacksmith" ? fixBacklog(w, tid) * 8 / (have + extra) : 0);   // 곡식 값이 여느 때(t.grainY)보다 뛰면 밭에서 기르는 일의 벌이도 그만큼 오를 것으로 본다 (목동은 아니다: 사람이 늘어도 우리의 가축은 그대로다, 14-1). 무딘 연장이 밀려 있으면 대장장이 일감이 남았다고 본다
    let v = marketGuess(w, job, t) * jobDemand(w, job, tid, extra);
    if (job.id === "blacksmith") v += (w.residents(tid, true).filter((m) => isAdult(m) && m.controller !== "player").length / TOOL_LIFE + fixBacklog(w, tid)) * 8 / Math.max(1, have + extra);   /* 벼리는 일감 (11-1): 연장은 30일에 한 번 무뎌지고, 밀린 무딘 연장이 있으면 그만큼 더 */
    if (job.food) {
      const res = w.residents(tid), makers = w.residents(tid, true).filter((m) => JOBS[m.job].food);
      const tw = makers.reduce((s, m) => s + JOBS[m.job].food, 0) + job.food * extra;
      v += res.length * w.foodPrice(w.towns[tid]) * 0.8 * job.food / Math.max(job.food, tw) * 0.5; // 일하는 날이 절반쯤
    }
    return v;
  }
  /** 만드는 것의 값으로 본 하루 벌이: 가장 나은 업무의 (내놓는 것 − 드는 것) 부르는 값 × 하루 몇 번(최대 둘) × 반쯤 팔린다 */
  function marketGuess(w, job, t) {
    let best = null;
    for (const x of worksOf(job.id)) {
      if (!x.gives) continue;
      const val = (o) => Object.entries(o || {}).filter(([id]) => itemOf(id)).reduce((s, [id, k]) => s + askOf(w, t, id) * k, 0);
      const v = (val(x.gives) - val(x.needs)) * Math.min(2, 420 / (x.mins || 240)) * 0.5;
      if (best === null || v > best) best = v;
    }
    /* 캐고 잡아 오는 것은 찾는 사람이 있는 것만 그날 시세로 셈한다: 고기가 귀해지면 사냥 나설 사람이 생긴다 (14-2) */
    const raw = Object.entries(SOURCES).reduce((s, [id, S]) => s + ((S.by || []).includes(job.id) && ((t && t.short) || {})[id] > 0 ? askOf(w, t, id) * (S.p || 0.3) * (S.k || 1) * 0.5 : 0), 0);
    return (best > 0 ? best : raw && !TOWN_PAID(job) ? 0 : (job.income[0] + job.income[1]) / 2) + raw;
  }
  /** 하루 끝: 마을 일 '길 쓸기' (지시서 023). 그날 번 것이 없고 사흘 끼니 값도 없는 어른에게 금고가 하루 끼니 값을 품삯으로 준다 */
  function choresDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen || !((t.treasury || 0) + (t.worksPot || 0) > 0)) continue;
      const wage = Math.round(mealPrice(w, t) * 3 * 100) / 100;
      for (const n of w.residents(t.id, true)) {
        if (!isAdult(n) || n.controller === "player" || n.retired || n.ill || n.jail > 0 || (n.gold || 0) >= wage * 3) continue;
        const d = n.today && n.today.day === w.day ? n.today : null; if (!d || !(d.worked > 0)) continue;
        // 026: 금고가 마을 일(길 쓸기 · 도랑 치기)에 떼어 둔 돈(worksPot)이 있으면 벌이가 끼니값에 못 미친 사람 몫을 채워 준다. 없으면 금고가 하루 끼니값만(번 것이 없을 때)
        const v = (t.worksPot || 0) >= 0.01 ? Math.min(t.worksPot, Math.max(0, wage - (d.earned || 0))) : (d.earned || 0) > 0 ? 0 : wage;
        if (!(v > 0)) continue;
        if ((t.worksPot || 0) >= v) t.worksPot -= v; else { if (t.treasury < v) continue; t.treasury -= v; t.tOut = (t.tOut || 0) + v; }
        gotPaid(w, n, v); d.chores = true;
      }
    }
  }
  /** 하루 끝: 그날 일로 번 돈(today.earned)을 그 마을 그 일의 벌이(t.pay)로 모은다 (열흘쯤 이어 본 값) */
  function payDay(w) {
    const sum = {};
    for (const n of w.alive()) {
      if (!isAdult(n) || n.retired || n.at_war || n.controller === "player" || !w.towns[n.town]) continue;
      const k = n.town + "|" + n.job, d = n.today && n.today.day === w.day ? n.today.earned || 0 : 0;
      n.earn30 = Math.round(((n.earn30 ?? d * DPS) * (1 - 1 / DPS) + d) * 100) / 100;   // 025: 최근 한 철 벌이
      (sum[k] = sum[k] || [0, 0]); sum[k][0] += d; sum[k][1]++;
    }
    for (const t of Object.values(w.towns)) if (!t.fallen) t.grainY = Math.round(((t.grainY ?? askOf(w, t, GRAIN)) * 0.985 + askOf(w, t, GRAIN) * 0.015) * 1000) / 1000;
    for (const [k, [g, c]] of Object.entries(sum)) {
      const [tid, job] = k.split("|"), t = w.towns[tid]; t.pay = t.pay || {};
      const v = g / c; t.pay[job] = t.pay[job] == null ? v : Math.round((t.pay[job] * 0.9 + v * 0.1) * 100) / 100;
      if ((JOBS[job] || {}).seasonal) { t.payY = t.payY || {}; t.payY[job] = Math.round((t.payY[job] == null ? t.pay[job] : t.payY[job] * 0.985 + v * 0.015) * 1000) / 1000; }
    }
  }
  /* ---------------------------------------------------------------- 025 살림 예산 · 닳기 (docs/ECONOMY.md 4-5)
   * 모아 둘 몫 = 한 철 벌이 × (0.5 + 욕심 × 1.5) + 꿈에 드는 돈(own_place면 일터 세 세 철 몫) + 저녁 아홉 끼 값.
   * 그날 더 쓸 돈 = (가진 돈 − 모아 둘 몫) × 쓰는 빠르기(기분 · 친절할수록 조금 크게). 끼니 · 닳은 것은 이 예산 밖(꼭 드는 것) */
  const keepOf = (w, n) => {
    const t = w.towns[n.town], dr = n.dream && n.dream.id === "own_place" ? rentAsk(w, n.town, ownKind(n.job) || "stall") * 3 : n.dream && n.dream.id === "take_hand" ? (n.dream.wage || 1) * 30 : 0;
    return dr + 9 * mealPrice(w, t);   // 꼭 남길 돈: 밥 아홉 끼, 제 가게가 꿈이면 그 밑천 (10-3)
  };
  /* 그날 쓸 돈 (10-3): 버는 사람은 하루 벌이의 2~6할을 그때그때 쓴다(욕심이 많으면 덜, 기분 좋고 너그러우면 더). 모아 둔 돈은 하루 1푼씩만.
   *  꼭 남길 돈 아래로는 쓰지 않는다 */
  const spareOf = (w, n) => {
    const tr = n.traits || {}, room = (n.gold || 0) - keepOf(w, n); if (room <= 0) return 0;
    const share = (0.2 + 0.4 * (1 - (tr.greed ?? 0.5))) * (0.7 + 0.6 * (n.mood ?? 0.6)) * (0.85 + 0.3 * (tr.kindness ?? 0.5));
    const v = Math.max(0, n.earn30 || 0) / DPS * share + room * 0.01;
    return Math.max(0, Math.min(room, v) - (dayOf(n, w).spent || 0));
  };
  const spent = (w, n, v) => { const d = dayOf(n, w); d.spent = (d.spent || 0) + v; };
  const needCash = (w, n) => (n.gold || 0) - 9 * mealPrice(w, w.towns[n.town]);   // 끼니 아홉 끼를 남기고 쓸 수 있는 돈 (닳은 것을 바꿀 때)
  /** 옷차림 (docs/DIVERSITY.md 8장): 0 물 안 들인 천 · 1 보통 · 2 물이 짙게 든 천. 옷을 새로 할 때의 형편이 그대로 남아, 다음 옷을 할 때까지 바뀌지 않는다 */
  const dressBy = (n, g = n.gold || 0) => (g < 12 ? 0 : g >= 60 ? 2 : 1);
  const WEAR_MAX = 4, TOOL_LIFE = 30, TOOL_BREAK = 90;   // 연장: 30일 치 넘게 쓰면 무디고, 90일 치면 부러진다 (11-1)
  /** 그 사람의 연장이 물건인가: 밭일은 괭이, 목수는 도끼. 그 밖은 손 연장(물건 칸 없이 닳기만 센다) */
  const toolItem = (n) => ((JOBS[n.job] || {}).seasonal ? "hoe" : n.job === "builder" ? "axe" : null);
  const clothAsk = (m) => Math.max(1, Math.round(m.clothAsk ?? 8));
  const fineAsk = (m) => Math.max(1, Math.round(m.fineAsk ?? clothAsk(m) * 2.5));   // 이름을 건 옷 값 첫 부름: 막 입는 옷의 두 배 반 (17장)
  const fixAsk = (m) => Math.max(1, Math.round(m.fixAsk ?? 8));   // 벼리는 값 첫 부름: 하루 벌이쯤 (11-1)
  const tradeIn = (w, tid, job, not) => w.residents(tid, true).filter((m) => m.job === job && m !== not && isAdult(m) && !m.ill && m.jail === 0 && m.controller !== "player");
  /** 대장장이를 찾는다 (11-7): 제 마을에 있으면 그 사람, 없으면 길로 이어진 가까운 마을(세 고개 안)의 대장장이와 길삯 */
  function smithFor(w, n) {
    const here = tradeIn(w, n.town, "blacksmith", n); if (here.length) return { smh: w.rng.choice(here), fare: 0 };
    let best = null;
    for (const t of Object.values(w.towns)) {
      if (t.fallen || t.id === n.town) continue;
      const sm = tradeIn(w, t.id, "blacksmith", n); if (!sm.length) continue;
      const r = routeOf(w, n.town, t.id); if (!r || r.path.length > 4) continue;
      if (!best || r.len < best.len) best = { smh: w.rng.choice(sm), len: r.len };
    }
    return best ? { smh: best.smh, fare: 2 + Math.round(best.len / 25) } : null;
  }
  /** 부러진 연장을 새로 (11-7): 괭이 · 도끼는 시장에서 사고, 없으면 대장장이에게 맞춘다(대장장이가 재료를 사서 벼린다). 손 연장은 대장장이에게 새로 맞춘다.
   *  제 마을에 대장장이가 없으면 이웃 마을까지 다녀온다(길삯, 그날 일을 쉰다). 다 안 되면 반만 일하며 버틴다 */
  function newTool(w, n, kit) {
    const T = w.towns[n.town];
    if (kit) { if (n.inv && n.inv[kit]) invTake(n, kit); if (buyGoods(w, T, kit, n)) { invAdd(n, kit); n.toolWear = 0; return "market"; } }
    const S = smithFor(w, n); if (!S) return null;
    const { smh, fare } = S, ST = w.towns[smh.town], wk = kit && CONTENT.works.find((x) => x.job === "blacksmith" && x.gives && x.gives[kit]);
    let price = kit ? Math.max(stockPrice(w, ST, kit), Math.round(priceFloor(kit) * 1.5)) : fixAsk(smh) * 3;
    if (needCash(w, n) < price + fare) return null;
    n.gold -= price + fare; smh.gold = (smh.gold || 0) + price;   /* 맞춤: 손님이 먼저 값을 치르고, 대장장이가 그 돈으로 재료를 사서 벼린다 (9장). 재료가 없으면 돌려준다 */
    if (wk) { if (!inputsFor(w, smh, ST, wk).ok) { smh.gold -= price; n.gold += price + fare; return null; } buyInputs(w, smh, ST, wk); }
    smh.gold -= price; gotPaid(w, smh, price); smh.fixSold = (smh.fixSold || 0) + 1;
    if (fare) { const car = w.residents(n.town, true).filter((m) => isAdult(m) && m !== n && m.controller !== "player" && (hauler(m) === "people" || hauler(m) === "goods")); if (car.length) gotPaid(w, w.rng.choice(car), fare); else n.gold += fare; n.lostDay = w.day + 1; }
    if (kit) invAdd(n, kit); n.toolWear = 0;
    if (fare && w.rng.next() < 0.2) w.record("tool_trip", `${jo(n.name, "이/가")} 부러진 도구를 들고 ${w.towns[smh.town].name}의 대장장이 ${smh.name}에게 다녀왔다`, { actor: n.id, target: smh.id, town: n.town, imp: 1, wr: 0.05 });
    return fare ? "trip" : "order";
  }
  /** 이름을 건 옷 (17장): 여윳돈이 있는 사람은 옷이 멀쩡해도 철에 한 번쯤 이름난 재봉사를 찾는다(다른 마을이라도). 낼 마음은 여윳돈 · 야망 · 욕심 · 재봉사의 이름이 정한다 */
  function fineClothes(w, n) {
    const room = (n.gold || 0) - keepOf(w, n), tr = n.traits || {}; if (room <= 0) return false;
    const can = (m) => room * (0.2 + 0.4 * (tr.ambition ?? 0.5)) * (1.3 - 0.6 * (tr.greed ?? 0.5)) * (0.5 + Math.min(1, (m.fame || 0) / 30));
    const m = maxBy(w.alive().filter((x) => x.fine && x !== n && x.job === "tailor" && !x.ill && x.jail === 0 && x.controller !== "player" && can(x) >= fineAsk(x)), (x) => can(x) - fineAsk(x) + (x.town === n.town ? 5 : 0) + opinion(n, x.id) / 10);
    if (!m) return false;
    const a = fineAsk(m), v = a + Math.round((can(m) - a) * (m.traits.greed ?? 0.5) * 0.7);
    n.gold -= v; spent(w, n, v); gotPaid(w, m, v); m.fineSold = (m.fineSold || 0) + 1; m.fame = (m.fame || 0) + 0.3;
    n.wear = 0; lift(n, 0.1); n.fame = (n.fame || 0) + 0.3; n.clothBy = m.id; n.clothFine = v; n.dress = 2;   // 옷과 소식은 game.js tailorLines가 입히고 알린다
    return true;
  }
  /** 철 끝에 재봉사가 제 길을 고른다 (17장): 야망이 크고 이름이 난 사람은 이름을 건 비싼 옷, 아닌 사람은 싼 옷을 많이. 안 팔리면 값을 내리고, 전보다 벌이가 못하면 접는다(야망이 클수록 오래 버틴다) */
  function tailorWay(w, m) {
    const tr = m.traits || {}, am = tr.ambition ?? 0.5, k = m.fineSold || 0; m.fineSold = 0;
    if (m.fine) {
      m.fineAsk = Math.round(fineAsk(m) * (k > 1 ? 1.2 : k ? 1.05 : 0.85) * 100) / 100;
      if (fineAsk(m) >= clothAsk(m) * 1.5 && ((m.earn30 || 0) >= (m.wayPay || 0) || w.rng.next() < 0.3 + 0.6 * am)) return;
      m.fine = false; w.record("tailor_way", `${jo(m.name, "이/가")} 다시 저렴한 옷을 많이 만들기로 했다`, { actor: m.id, town: m.town, imp: 2, wr: 0.2, data: { fine: false } });
    } else if (w.rng.next() < 0.6 * (0.6 * am + 0.3 * (tr.greed ?? 0.5) - 0.3 * (tr.kindness ?? 0.5) + Math.min(0.4, (m.fame || 0) / 50) - 0.5)) {
      m.fine = true; m.wayPay = m.earn30 || 0; w.record("tailor_way", `${jo(m.name, "이/가")} 자기 이름을 건 고급 옷을 만들기로 했다`, { actor: m.id, town: m.town, imp: 2, wr: 0.2, data: { fine: true } });
    }
  }
  /** 하루 끝: 입은 옷이 닳고(한 철에 한 단계쯤, 밭일 · 경비 · 싸움은 더 빨리), 집이 낡는다. 많이 닳으면 재봉사 · 대장장이 · 목수에게 값을 치러 바꾸거나 고친다 */
  function wearDay(w) {
    for (const n of w.alive()) {
      if (!isAdult(n)) continue;
      const J = JOBS[n.job] || {};
      n.wear = Math.min(WEAR_MAX, Math.round(((n.wear || 0) + ((J.seasonal || J.guard || n.at_war) ? 1.5 : 1) / DPS) * 1000) / 1000);
      if (n.wear >= WEAR_MAX) n.mood = Math.max(0, (n.mood ?? 0.6) - 0.005);   // 해진 옷
      if (n.controller === "player" || n.at_war || n.trip || n.away || n.jail > 0) continue;
      if (w.rng.next() < 1 / DPS && fineClothes(w, n)) { /* 이름을 건 옷을 맞췄다 */ }
      else if (n.wear >= 2) {   // 옷을 새로: 재봉사가 부르는 값. 싼 옷을 쌓아 두고 파는 집이면 값이 부담 없는 사람은 해지기 전에도 산다 (17장). 재봉사가 없으면 집에서 기워 입는다(조금만 나아진다)
        const tl = tradeIn(w, n.town, "tailor", n), tlr = tl.length ? w.rng.choice(tl) : null;
        if (tlr && needCash(w, n) >= clothAsk(tlr) * (n.wear >= 3 ? 1 : tlr.fine ? Infinity : 4)) { const a = clothAsk(tlr), v = a + (tlr.controller === "player" ? 0 : Math.round((needCash(w, n) - a) * 0.3 * (tlr.traits.greed ?? 0.5))); n.gold -= v;   /* 넉넉한 손님은 더 좋은 옷감으로 맞춘다 (16장) */ gotPaid(w, tlr, v); tlr.clothSold = (tlr.clothSold || 0) + 1; n.wear = 0; n.dress = dressBy(n); if (tlr.controller !== "player") n.clothBy = tlr.id; }   // 누가 지은 옷인지 (game.js tailorLines가 그 재봉사의 이번 철 옷을 입힌다)
        else if (!tlr && n.wear >= 3) { n.wear = 2; n.dress = dressBy(n); }
      }
      if ((n.toolWear || 0) >= TOOL_LIFE && w.rng.next() < 0.3) {   // 무딘 연장: 대장장이가 벼려 준다. 부러졌으면 새로 산다 (11-1)
        const sm = tradeIn(w, n.town, "blacksmith", n), smh = sm.length ? w.rng.choice(sm) : null, kit = toolItem(n);
        if (n.toolWear >= TOOL_BREAK) newTool(w, n, kit);
        else if (smh && needCash(w, n) >= fixAsk(smh)) { const v = fixAsk(smh); n.gold -= v; gotPaid(w, smh, v); smh.fixSold = (smh.fixSold || 0) + 1; n.toolWear = 0; }
      }
    }
    for (const h of Object.values(w.assets || {})) {
      if (h.kind !== "house") continue;
      h.worn = Math.min(WEAR_MAX, Math.round(((h.worn || 0) + 0.5 / DPS) * 1000) / 1000);   // 한 철에 반 단계
      const ppl = houseResidents(w, h.id);
      if (h.worn >= 3) for (const m of ppl) m.mood = Math.max(0, (m.mood ?? 0.6) - 0.003);   // 비 새는 집
      const o = h.owner !== null && h.owner !== undefined ? w.npcs[h.owner] : null;
      if (h.worn < 2 || !o || !o.alive || o.controller === "player" || o.town !== h.town) continue;
      const bs = tradeIn(w, h.town, "builder", o), b = bs.length ? w.rng.choice(bs) : null;
      if (b && needCash(w, o) >= fixAsk(b) * 2) {
        const v = fixAsk(b) * 2; o.gold -= v; gotPaid(w, b, v); b.fixSold = (b.fixSold || 0) + 1; h.worn = 0;
        w.record("house_fix", `${jo(o.name, "이/가")} 목수 ${b.name}에게 금화 ${v}닢을 주고 낡은 집을 고쳤다`, { actor: o.id, target: b.id, town: h.town, imp: 1, wr: 0.05 });
      }
    }
    /* 다스리는 사람의 위엄 (11-4): 왕 · 촌장은 한 철에 한 번쯤 제 돈으로 사치품을 산다. 욕심 · 야망이 클수록 자주 */
    const high = new Set([...Object.values(w.nations || {}).filter((N) => N.ended === undefined || N.ended === null).map((N) => N.ruler), ...Object.values(w.towns).filter((t) => !t.fallen).map((t) => t.chief)].filter((x) => x !== null && x !== undefined));
    for (const id of high) {
      const k = w.npcs[id]; if (!k || !k.alive || k.controller === "player" || k.trip || k.at_war) continue;
      const tr = k.traits || {}; if (w.rng.next() >= (0.4 + (tr.greed ?? 0.5) + (tr.ambition ?? 0.5)) / (1.4 * DPS)) continue;
      const T = w.towns[k.town], it = luxIn(w, T).find((x) => !(k.inv || {})[x] && stockPrice(w, T, x) <= (k.gold || 0) - keepOf(w, k)); if (!it) continue;
      const v = buyGoods(w, T, it, k); if (!v) continue;
      invAdd(k, it); k.fame = (k.fame || 0) + 0.5; spent(w, k, v);
      const nm = itemOf(it).name; w.record("splendor", `${jo(k.title || k.name, "이/가")} ${nm}${jo(nm, "을/를").slice(nm.length)} 사들였다`, { actor: k.id, town: k.town, imp: 1, wr: 0.1, data: { id: it, v } });
    }
    if (w.day % DPS === 0) for (const m of w.alive()) if (m.job === "tailor" && m.controller !== "player") tailorWay(w, m);
    if (w.day % DPS === 0) for (const m of w.alive()) {   // 옷값: 판 옷이 아직 해진 옷을 입은 이웃보다 많으면 올리고 적으면 내린다 (16장). 고치는 값: 한 철에 셋 넘게 맡으면 올리고 하나도 없으면 내린다
      if (m.clothSold !== undefined || m.job === "tailor") { const k = m.clothSold || 0, left = w.residents(m.town, true).filter((x) => x !== m && isAdult(x) && (x.wear || 0) >= 3).length; m.clothAsk = Math.max(1, Math.round((m.clothAsk ?? 8) * (k > left ? 1.1 : k < left ? 0.9 : 1) * 100) / 100); m.clothSold = 0; }
      if (m.fixSold !== undefined || m.job === "blacksmith" || m.job === "builder") { const k = m.fixSold || 0; m.fixAsk = Math.round(fixAsk(m) * (k > 3 ? 1.1 : k === 0 ? 0.9 : 1) * 100) / 100; m.fixSold = 0; }
    }
  }
  /** 하루 끝: 끼니가 모자란 가난한 이웃이 형편이 넉넉한 사람에게 손을 벌린다. 식구 · 친한 사람에게 먼저. 거절하면 사이 · 이름이 깎인다 */
  function almsDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const ppl = w.residents(t.id, true).filter((m) => isAdult(m) && m.controller !== "player" && m.jail === 0);
      const rich = ppl.filter((m) => (m.gold || 0) - keepOf(w, m) > 10);
      if (!rich.length) continue;
      const mp = mealPrice(w, t), gave = new Map();
      for (const p of ppl) {
        const d = p.today && p.today.day === w.day ? p.today : null;
        if ((p.gold || 0) >= mp * 3 || !((d && (d.meals || 0) <= 1) || p.hunger >= 2) || (p.askedDay ?? -9) > w.day - 3) continue;
        const rs = rich.filter((r) => r !== p && (r.gold || 0) - keepOf(w, r) > 10); if (!rs.length) break;
        const fam = family(p), r = maxBy(rs, (x) => (fam.has(x.id) ? 100 : 0) + opinion(x, p.id) + (x.traits.kindness || 0) * 30);
        p.askedDay = w.day;
        const yes = fam.has(r.id) || w.rng.next() < 0.25 + (r.traits.kindness || 0) * 0.5 + (opinion(r, p.id) + lean(r, p)) / 200;
        if (yes) {
          const v = Math.round(Math.min(mp * 6, ((r.gold || 0) - keepOf(w, r)) * 0.2) * 100) / 100;
          r.gold -= v; p.gold = (p.gold || 0) + v; spent(w, r, v); r.stat.help = (r.stat.help || 0) + 1; adjust(p, r.id, 6);
          if (!gave.has(r)) gave.set(r, []); gave.get(r).push([p, Math.round(v)]);
        } else { adjust(p, r.id, -5); r.fame = Math.max(0, (r.fame || 0) - 0.2); }
      }
      for (const [r, gs] of gave) {   // 한 사람이 같은 날 여럿에게 건넸으면 소식 하나로 (같은 줄이 신문에 셋씩 실렸다)
        const same = gs.every(([, v]) => v === gs[0][1]), amt = same ? `금화 ${gs[0][1]}닢${gs.length > 1 ? "씩" : ""}` : `모두 금화 ${gs.reduce((a, [, v]) => a + v, 0)}닢`;
        w.record("help", `${jo(r.name, "이/가")} 끼니를 거르는 ${gs.map(([p]) => p.name).join(" · ")}에게 ${amt}을 건넸다`, { actor: r.id, target: gs[0][0].id, notify: gs.slice(1).map(([p]) => p.id), town: t.id, imp: 1, sent: 4, wr: 0.05 });
      }
      // 헌금 · 마을 모금: 그날 쓸 돈이 남은 사람은 성품대로 신전(사제)이나 마을 일 주머니에 보탠다
      const pr = ppl.filter((m) => m.job === "priest" && m.controller !== "player"); let alms = 0;
      for (const r of rich) {
        const v = Math.round(spareOf(w, r) * 0.5 * 100) / 100;
        if (v < 1 || w.rng.next() > 0.3 + (r.traits.kindness || 0) * 0.4) continue;
        r.gold -= v; spent(w, r, v); r.fame = (r.fame || 0) + 0.02; alms += v;
        const to = pr.filter((m) => m !== r); if (to.length) gotPaid(w, w.rng.choice(to), v); else t.worksPot = (t.worksPot || 0) + v;
      }
      t.alms = Math.round(((t.alms ?? alms) * 0.95 + alms * 0.05) * 100) / 100;
    }
  }
  /* ---------------------------------------------------------------- 026 마을 금고가 쓴다 (docs/ECONOMY.md 4-6)
   * 철이 바뀌는 날 촌장이 금고를 연다. 남겨 둘 몫 = 지난 한 철 들어온 것. 넘는 것을 그 철에: 흉년이면 바깥에서 곡식 →
   * 공동 밭 곡식 값(곳간 주머니로, 일한 농부에게) → 짓고 있는 집 · 길 공사 주머니 → 마탑에 갈 나라 세금 → 마을 일 품삯(worksPot, choresDay가 날마다 나눈다) */
  /** 마탑 세금 (17장): 곡식 값과 공사 돈을 치르고 남은 금고 돈에서 왕이 떼는 몫. 용감하고 너그러운 왕은 많이, 욕심 많은 왕은 적게. 마왕군이 내려온 때는 두 배. 왕이 없으면 걷지 않는다 */
  const towerTax = (w, nid) => { const k = rulerOf(w, nid); if (!k) return 0; const tr = kingTr(k) || {}; return clamp((0.1 + 0.25 * (tr.bravery ?? 0.5) + 0.25 * (tr.kindness ?? 0.5) - 0.2 * (tr.greed ?? 0.5)) * (w.war && w.war.active ? 2 : 1), 0, 0.8); };
  function treasuryDay(w) {
    if (w.day % DPS !== 0) return;
    const R = w.roads || {}, folk = w.alive().filter(towered), tax = {};
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const tr = t.treasury || 0, inc = t.tSeen === null || t.tSeen === undefined ? tr / 2 : Math.max(0, tr - t.tSeen + (t.tOut || 0));
      const keep = Math.max(20, inc), adults = Math.max(1, w.residents(t.id, true).filter(isAdult).length);
      let x = Math.max(0, tr - keep); const out = [];
      const take = (v, what) => { v = Math.min(x, Math.max(0, Math.round(v * 100) / 100)); if (v <= 0) return 0; x -= v; t.treasury -= v; out.push([what, v]); return v; };
      if (x > 0 && (t.worry || t.food < adults * 6)) {   // 흉년: 바깥 상단에서 곡식을 사 들인다
        const p = itemVal(GRAIN) * 1.2, k = Math.floor(Math.min(adults * 10, x / p));
        if (k > 0) { const v = take(k * p, "곡식"); outsideOf(w).gold += v; t.food += k; }
      }
      if (x > 0) { const v = take(Math.min(x * 0.3, adults * 3), "곡식 대금"); t.granPot = (t.granPot || 0) + v; }   // 공동 밭 곡식 값: 일한 농부 · 목동에게 (granaryDay)
      if (x > 0 && t.build) t.build.pot = (t.build.pot || 0) + take(Math.min(x * 0.4, 45), "새 집");
      { const d = w.land && w.land.townDev && w.land.townDev[t.id], pj = d && d.proj; if (x > 0 && pj && !pj.started) pj.fund += take(Math.min(x * 0.4, pj.need - pj.fund), "마을 공사"); }
      for (const [key, wk] of Object.entries(R.work || {})) if (x > 0 && wk && (wk.town === t.id || key.includes(t.id))) wk.pot = (wk.pot || 0) + take(Math.min(x * 0.3, 30), "길");
      if (x > 0 && folk.length) { const v = take(x * towerTax(w, t.nation), "마탑 세금"); if (v > 0) tax[t.nation] = (tax[t.nation] || 0) + v; }
      if (x > 0) t.worksPot = (t.worksPot || 0) + take(x, "마을 일");
      t.tLog = { day: w.day, in: Math.round(inc), out: Math.round(out.reduce((s, [, v]) => s + v, 0)), left: Math.round(t.treasury) };
      if (out.length) {
        const ch = t.chief !== null && t.chief !== undefined && w.npcs[t.chief] && w.npcs[t.chief].alive ? w.npcs[t.chief] : null;
        const what = out.filter(([, v]) => v >= 1).map(([k]) => k);
        if (what.length) w.record("treasury_spend", `${ch ? `${ch.name} 촌장이` : `${t.name} 사람들이`} 금고를 열어 ${what.join(" · ")}에 금화 ${t.tLog.out}닢을 썼다`, { actor: ch ? ch.id : null, town: t.id, imp: 1, wr: 0.1, data: { spend: Object.fromEntries(out) } });
      }
      t.tSeen = t.treasury; t.tOut = 0;
    }
    const part = (n) => (n.towerLord ? 2 : 1), all = folk.reduce((s, n) => s + part(n), 0); for (const n of folk) n.wardPay = 0;
    for (const [nid, v] of Object.entries(tax)) {   // 탑은 어느 나라 것도 아니고 온 세계를 지킨다: 어느 나라 세금이든 모든 탑이 고루 나눈다. 탑주가 두 몫, 수습이 한 몫
      const k = rulerOf(w, nid); for (const n of folk) { const g = v * part(n) / all; n.gold = (n.gold || 0) + g; n.wardPay += g; }
      if (v >= 1) w.record("tower_tax", `${jo(k.title || k.name, "이/가")} 세금에서 금화 ${Math.round(v)}닢을 마탑에 보냈다`, { actor: k.id, notify: folk.map((n) => n.id), town: k.town, imp: 2, sent: 2, wr: 0.1, data: { nation: nid, v } });
    }
  }
  /** 빌린 밭 · 제 밭(plot)에서 거둔 곡식은 그 농부 가방으로, 남의 밭 일손이면 그 주인 가방으로. 공동 밭이면 false (곳간으로) */
  function keepGrain(w, n, got) {
    const L = leaseOf(w, n), hh = hireOfHand(w, n.id), ha = hh && w.assets[hh.asset];
    const keeper = L && L.kind === "plot" && L.owner === n.id ? n : ha && ha.kind === "plot" && w.npcs[hh.boss] && w.npcs[hh.boss].alive ? w.npcs[hh.boss] : null;
    if (!keeper) return false;
    keeper.grainBit = (keeper.grainBit || 0) + got; const k = Math.floor(keeper.grainBit); if (k > 0) { if (keeper !== n && keeper.controller === "player") { const b = (keeper.barn = keeper.barn || {}); b[keeper.town] = (b[keeper.town] || 0) + k; } else invAdd(keeper, GRAIN, k); keeper.grainBit -= k; }
    if (keeper !== n) { hh.grain = (hh.grainDay === w.day ? hh.grain || 0 : 0) + got; hh.grainDay = w.day; }
    return true;
  }
  /** 하루치 일의 결과. scale: 그날 실제로 일한 만큼 (삶의 층이 정산할 때 일한 시간 / 7) */
  /** 일한 만큼(scale: 하루가 1)의 벌이: 직업 · 수요 · 솜씨 · 처지 */
  function dayEarn(w, n, scale, hired = hireOfHand(w, n.id)) {
    const job = JOBS[n.job], town = w.towns[n.town];
    let earn = (CREW.includes(job.id) ? wageOf(town, job) : w.rng.uniform(job.income[0], job.income[1]) * jobDemand(w, job, n.town)) * mastery(n) * scale;
    if (n.apprentice) earn *= 0.5;   // 견습생의 품삯은 반
    if (hired) earn *= 0.3;   // 일손은 품삯을 따로 받으므로 제 벌이는 작다
    if (knows(n, "letters")) earn *= 1.05; // 글을 아는 사람은 일을 조금 더 잘 꾸린다
    { const L = leaseOf(w, n); if (L && L.kind === ownKind(n.job)) earn *= 1.25 + 0.05 * (L.gear || []).length; }   // 제 일터에서 일하면 제 몫이 크다 · 설비 하나에 조금 더 (일의 고리 2단계)
    if (job.war_bonus && w.war.active) earn *= 1 + job.war_bonus;
    return earn;
  }
  /** 마을 일(경비 · 우편 · 목수)의 보수: 고용한 사람은 마을 일 주머니에서 먼저, 모자라면 금고에서. 비면 못 받는다. 준 돈을 돌려준다 */
  function townPays(w, n, earn, hold) {
    const town = w.towns[n.town]; if (!town || !TOWN_PAID(JOBS[n.job])) return 0;
    const a = CREW.includes(n.job) ? Math.min(earn, town.worksPot || 0) : 0, v = Math.min(earn - a, Math.max(0, town.treasury || 0));
    if (a > 0) town.worksPot -= a; if (v > 0) { town.treasury -= v; town.tOut = (town.tOut || 0) + v; } if (!hold) gotPaid(w, n, a + v); return a + v;
  }
  function rWork(n, w, scale = 1) {
    const job = JOBS[n.job], town = w.towns[n.town];
    const hired = hireOfHand(w, n.id), earn = dayEarn(w, n, scale, hired);
    for (const [d, s] of job.exp || []) gainExp(n, d, s); // 일에서 쌓이는 경험 (새 지식의 씨앗)
    for (const k of job.teaches || []) addXp(n, k, (n.apprentice || hired ? 2 : 1) * knack(n, k)); // 일할수록 솜씨가 는다 (견습생·일손은 곁에서 배워 더 빨리)
    if (n.apprentice) { const ms = w.npcs[n.apprentice.master]; if (ms && ms.alive) { adjust(n, ms.id, 0.5); adjust(ms, n.id, 0.3); } }
    // 단계가 있는 업무를 하는 직업은 플레이어와 같은 단계를 거친다 (점수는 솜씨·성격으로 계산). 품질이 벌이와 이름을 정한다
    // 부업이 있으면 네 번에 한 번쯤은 부업의 일을 한다
    const doing = n.side && JOBS[n.side] && w.rng.next() < 0.25 ? n.side : n.job;
    const can = n.controller === "player" ? [] : worksOf(doing).filter((x) => x.steps && workOpen(w, x) && workAutoReady(x) && (!x.client || workClient(w, n, x)));
    const left = (id) => ((town && town.stock) || {})[id] || 0, sells = can.filter((x) => !(x.gives || {}).ale || left("ale") < brewCap(w, town)).filter((x) => !Object.keys(x.gives || {}).some((id) => isDish(id) && left(id) >= 3));   // 밀술은 술독이 비어 갈 때만 · 안 팔린 요리가 셋 남았으면 더 짓지 않는다 (13-2)
    const crafts = sells.filter((x) => inputsFor(w, n, town, x).ok);   // 재료를 살 수 있는 일만 (docs/ECONOMY.md 9 가)
    if (town) for (const x of sells) if (!crafts.includes(x) && Object.keys(x.gives || {}).some((id) => ((town.short || {})[id] || 0) >= 2)) for (const id of inputsFor(w, n, town, x).miss) { town.missed = town.missed || {}; town.missed[id] = (town.missed[id] || 0) + 1; }   // 모자란 물건을 못 짓게 하는 재료도 '구한다'고 알린다 (14-2)
    if (can.length && !crafts.length) {   // 재료가 있는데 살 돈만 모자라면 밑천을 빌릴지 고른다(성격 · 사이 · 확률, 018). 재료가 없으면 그날은 제 재료를 캐러 간다
      const near = sells.map((x) => ({ x, r: inputsFor(w, n, town, x) })).filter((o) => !o.r.miss.length).sort((a, b) => a.r.cost - b.r.cost)[0];
      if (near && w.rng.next() < 0.5 && needLoan(w, n, Math.ceil(near.r.cost * 3 - (n.gold || 0)), "재료를 사려고")) crafts.push(near.x);
      else gatherInputs(w, n, town, can);
    }
    if (crafts.length) {
      const served = crafts.filter((x) => x.client); // 기다리는 손님이 있으면 손님부터
      const pool = served.length ? served : crafts, sh = (town && town.short) || {};
      const wk = w.rng.choices(pool, pool.map((x) => 1 + (Object.keys(x.gives || {}).some((id) => sh[id] >= 2) ? 3 : 0))), q = workQuality(wk, autoScores(n, wk, w.rng)), g = gradeOf(q);
      if (wk.effects) applyEffects(w, n, wk, q, workClient(w, n, wk));
      if (wk.skill) addXp(n, wk.skill, knack(n, wk.skill));
      n.lastWork = { id: wk.id, q: Math.round(q * 100) / 100, day: w.day };
      { const mat = buyInputs(w, n, town, wk); if (mat) { n.lastWork.mat = mat; n.lastWork.q = Math.min(1, n.lastWork.q + MATS[mat].q); } }   // 재료는 가방에 있으면 쓰고, 없으면 시장에서 산다 (9 가) · 품종이면 완성도가 오른다
      const lm = n.lastWork.mat;
      if ((lm ? gradeOf(n.lastWork.q) : g).id === "master" && (w.rng.next() < 0.15 || firstMatWork(w, lm))) {   // 품종 재료로 오른 완성도까지 본다   // 품종 재료로 지은 첫 걸작은 꼭 소식이 되고 신문에 실린다
        const fm = firstMatWork(w, lm); n.fame += 1;
        w.record("masterwork", fm ? matWorkText(w, n, wk, lm, n.town) : `${jo(n.name, "이/가")} ${wk.name}에서 걸작을 만들어 실력이 널리 알려졌다`, { actor: n.id, town: n.town, imp: fm ? 5 : 3, wr: fm ? 0.4 : 0.2, data: { work: wk.id, q: Math.round(q * 100) / 100, ...(lm ? { mat: lm } : {}) } });
      }
    }
    if (job.food) {   // 농사는 그 마을의 농법만큼 더 거둔다. 공동 밭은 곳간으로, 빌린 밭 · 제 밭(plot)은 그 농부 가방 곡식으로 (지시서 022)
      const L = leaseOf(w, n), got = job.food * scale * (job.seasonal ? w.harvestMult() * farmMult(town) * weatherWork(w, job) : 1) * (L && L.kind === ownKind(n.job) ? 1.25 : 1);
      const own = ((n.inv || {})[GRAIN] || 0) > BAG_FULL ? 0.5 : 1;   // 제 헛간이 가득하면 제 밭은 반만 심는다
      if (!keepGrain(w, n, got * (job.seasonal ? (town.sow ?? 1) * own : 1))) town.food += got * (job.seasonal ? town.sow ?? 1 : 1);
    }
    if (job.trader) {
      const open = Object.values(w.towns).filter((t) => !t.fallen);
      const richest = maxBy(open, (t) => t.food / Math.max(1, w.residents(t.id).length));
      const moved = Math.min(6, richest.food * 0.05);
      richest.food -= moved; town.food += moved;
    }
    /* 돈은 새로 생기지 않는다 (지시서 023): 만든 것은 팔린 값으로(paySale) · 곡식은 곳간 주머니로(granaryDay) · 손님 일은 손님이(applyEffects),
     * 마을 일(경비 · 우편 · 목수)만 금고가 그날 몫(earn)을 낸다. 금고가 비면 못 받는다 */
    if (!hired) { const me = n.controller === "player", v = townPays(w, n, earn, me); if (me) handTo(w, n, v, { board: n.town, what: `${job.name} 보수`, quiet: true }); }
    if (job.risk && w.rng.next() < job.risk) {   /* 무예가 는 사람은 덜 다친다 */
      if (w.rng.next() < 0.6 - 0.1 * skillLv(n, "battle")) {
        n.health -= w.rng.uniform(3, 7);
        if (n.health <= 0) w.die(n, "던전 탐험 중 괴물에게 당해", { why: "monster", imp: 5 });
        else w.record("injury", `${jo(n.name, "이/가")} 모험 중 크게 다쳤다`, { target: n.id, town: n.town, imp: 2 });
      } else {
        // 유적에서 두루마리를 찾기도 한다: 잊힌 지식이 세상에 다시 나온다 (플레이어와 같은 유적 보물표)
        const scrolls = CONTENT.loot.filter((l) => l.id && CONTENT.items[l.id] && CONTENT.items[l.id].teaches && !knows(n, CONTENT.items[l.id].teaches));
        if (scrolls.length && w.rng.next() < 0.3) {
          const it = CONTENT.items[w.rng.choices(scrolls, scrolls.map((l) => l.w)).id], K = KNOW(it.teaches);
          learn(n, K.id); n.fame += 2;
          w.record("discovery", `${jo(n.name, "이/가")} 유적 깊은 곳에서 ${it.name}${jo(it.name, "을/를").slice(it.name.length)} 찾아내 ‘${K.name}’${jo(K.name, "을/를").slice(K.name.length)} 익혔다`, { actor: n.id, town: n.town, imp: 5, wr: 0.5, data: { skill: K.id, how: "ruin" } });
          return;
        }
        const O = outsideOf(w), loot = Math.min(O.gold, w.rng.randint(40, 120));   // 유적 보물은 바깥 돈 (지시서 023)
        O.gold -= loot; n.gold += loot; n.fame += 2;
        w.record("treasure", `${jo(n.name, "이/가")} 고대 유적에서 금화 ${loot}닢어치 보물을 찾아냈다`, { actor: n.id, town: n.town, imp: 5, wr: 0.5 });
      }
    }
  }

  function rHeal(n, w) {
    const healers = w.residents(n.town, true).filter((h) => h.id !== n.id && JOBS[h.job].healer);
    const h = healers.length ? maxBy(healers, (h) => opinion(n, h.id)) : null, r = h ? payOrCredit(w, h, n, 3) : "refuse";   // 024: 의원비를 못 내면 외상 · 그냥 · 거절
    if (r !== "refuse") {
      n.health = Math.min(healthCap(n), n.health + 4); treat(w, n, 3);
      adjust(n, h.id, 4); adjust(h, n.id, 2);
    } else n.health = Math.min(healthCap(n), n.health + 1.5);
  }

  /** 028 짝사랑 소문: n이 친한 a(사이 40 이상)의 짝사랑을 둘과 상관없는 m에게 흘린다 (그 자리 둘만 안다) */
  function crushRumor(w, n, m) {
    const fr = Object.entries(n.rel).filter(([k, v]) => v >= 40 && +k !== m.id && w.npcs[+k] && w.npcs[+k].alive && w.npcs[+k].controller !== "player").map(([k]) => w.npcs[+k]);
    const a = fr.length ? w.rng.choice(fr) : null;
    const cz = a && a.spouse === null ? maxBy(Object.entries(a.rel).filter(([k, v]) => { const z = w.npcs[+k]; return v >= 50 && z && z.alive && z.id !== n.id && z.id !== m.id && z.id !== a.lover && isAdult(z) && z.spouse === null && z.controller !== "player" && !related(a, z); }), ([, v]) => v) : null;
    if (!cz) return null;
    const b = w.npcs[+cz[0]];
    return w.record("crush_rumor", `${jo(a.name, "이/가")} 요즘 ${b.name}만 보면 말을 더듬는다`, { actor: n.id, town: n.town, imp: 1, wr: 0, notify: [m.id], data: { a: a.id, b: b.id } });
  }
  /** 선물은 시장에서 물건을 사서 (11-3). 연인이면 귀한 것, 친구면 먹을 것 · 꿀술. 살 것이 없으면 금화 */
  function giveGift(w, n, m) {
    const T = w.towns[locOf(n)] || w.towns[n.town], love = n.lover === m.id || n.spouse === m.id || n.engaged === m.id;
    const budget = Math.max(12, spareOf(w, n) * (love ? 6 : 3)), room = (n.gold || 0) - keepOf(w, n);
    const pool = (love ? [...luxIn(w, T), "flower", "bread"] : ["mead", "bread", "apple", "strawberry", "egg_bread", "flower"]).filter((id) => itemOf(id) && T && T.stock && T.stock[id] > 0 && stockPrice(w, T, id) <= Math.min(budget, room));
    const id = pool.length ? pool[0] : null, v = id ? buyGoods(w, T, id, n) : 0;
    if (v && m.controller === "player") { spent(w, n, v); handTo(w, m, 0, { from: n.id, why: "gift", item: id }); return id; }
    if (v) { invAdd(m, id); spent(w, n, v); const nm = itemOf(id).name; w.record("gift", `${jo(n.name, "이/가")} ${m.name}에게 ${nm}${jo(nm, "을/를").slice(nm.length)} 사서 선물했다`, { actor: n.id, target: m.id, town: n.town, imp: 2, sent: 4, wr: 0.2, data: { id, v } }); return id; }
    const g = Math.round(w.rng.uniform(5, 12)); n.gold -= g; if (m.controller === "player") { handTo(w, m, g, { from: n.id, why: "gift" }); return null; } m.gold += g;
    w.record("gift", `${jo(n.name, "이/가")} ${m.name}에게 금화 ${g}닢어치 선물을 건넸다`, { actor: n.id, target: m.id, town: n.town, imp: 2, sent: 4, wr: 0.2 }); return null;
  }
  function rSocial(n, w) {
    const others = w.residents(n.town, true).filter((m) => m.id !== n.id);
    if (!others.length) return;
    const m = w.rng.next() < 0.6 ? w.rng.choices(others, others.map((o) => Math.max(1, opinion(n, o.id) + lean(n, o) + 30))) : w.rng.choice(others);
    if (m.race !== n.race) gainExp(n, "language", "race:" + m.race); // 다른 종족과 어울리면 그 말이 는다
    if (m.controller === "player" && w.onApproach && w.autoDays <= 0) { adjust(n, m.id, 1 + agree(n, m) * 0.5); w.onApproach(n, m); return; }
    if (w.rng.next() < 0.1 + (opinion(n, m.id) < -20 ? 0.2 : 0)) {
      adjust(n, m.id, -6); adjust(m, n.id, -6);
      // 서로 미워하고 용감하면 결투로 번진다
      if (opinion(n, m.id) < -50 && opinion(m, n.id) < -40 && n.traits.bravery > 0.5 && m.traits.bravery > 0.4 && w.rng.next() < 0.3) {
        const win = power(w, n) + w.rng.uniform(0, 8) >= power(w, m) + w.rng.uniform(0, 8);
        const [a, b] = win ? [n, m] : [m, n];
        b.health = Math.max(1, b.health - w.rng.uniform(2, 6));
        w.record("duel", `${jo(n.name, "과/와")} ${jo(m.name, "이/가")} ${w.towns[n.town].name} 광장에서 결투를 벌였다. ${jo(a.name, "이/가")} 이겼다`,
          { actor: a.id, target: b.id, town: n.town, imp: 5, sent: -10, wr: 0.6 });
        return;
      }
      if (opinion(n, m.id) < -30 || w.rng.next() < 0.15)
        w.record("quarrel", `${jo(n.name, "과/와")} ${jo(m.name, "이/가")} 크게 다퉜다`, { actor: n.id, target: m.id, town: n.town, imp: 2, sent: -4, wr: 0.2 });
      return;
    }
    // 화해: 착한 사람이 먼저 손을 내민다
    if (opinion(n, m.id) < -20 && n.traits.kindness > 0.6 && w.rng.next() < 0.15) {
      n.rel[m.id] = Math.max(opinion(n, m.id), 0) + 10; m.rel[n.id] = Math.max(opinion(m, n.id) + 30, opinion(m, n.id));
      for (const [x, y] of [[n, m], [m, n]]) if (x.goal && x.goal.target === y.id && x.controller !== "player") x.goal = null;
      w.record("reconcile", `${jo(n.name, "이/가")} 먼저 손을 내밀어 ${jo(m.name, "과/와")} 화해했다`, { actor: n.id, target: m.id, town: n.town, imp: 4, sent: 6, wr: 0.3 });
      return;
    }
    const compat = Math.max(0.1, 1 - Math.abs(n.traits.kindness - m.traits.kindness) * 0.7 + agree(n, m) * 0.2);   /* 생각이 같으면 금세 친해진다 */
    swayBy(w, n, m); swayBy(w, m, n);
    const d = w.rng.uniform(2, 6) * compat, before = opinion(n, m.id);
    adjust(n, m.id, d); adjust(m, n.id, d * 0.8);
    { const ck = cookOf(w, n.town, n); if (ck && n.gold >= 0.5) { n.gold -= 0.5; gotPaid(w, ck, 0.5); } }   // 어울리며 쓴 돈은 주점 요리사에게 (없으면 안 쓴다)
    const news = n.mem.filter((x) => !m.known.has(x.e) && w.events[x.e] && w.events[x.e].imp >= 3);
    if (news.length) {
      const mem = maxBy(news, (x) => w.events[x.e].imp * memS(w, x) * w.rng.next());
      w.remember(m, w.events[mem.e], false, n.id);
    }
    // 배운 지식은 친한 사람에게 조금씩 퍼진다
    const mine = sharedSkills(n).filter((k) => !knows(m, k));
    if (mine.length && opinion(n, m.id) >= 30 && w.rng.next() < 0.04) {
      const k = w.rng.choice(mine);
      if (learn(m, k)) w.record("learn", `${jo(n.name, "이/가")} ${m.name}에게 ‘${KNOW(k).name}’${jo(KNOW(k).name, "을/를").slice((KNOW(k).name).length)} 가르쳐 주었다`, { actor: n.id, target: m.id, town: n.town, imp: KNOW(k).lost ? 5 : 2, sent: 3, wr: 0.2, data: { skill: k } });
    }
    // 험담: 내가 미워하는 사람에 대해 나쁜 말을 퍼뜨린다
    const hated = Object.entries(n.rel).filter(([k, v]) => v < -40 && +k !== m.id && w.npcs[+k].alive).map(([k]) => +k);
    if (hated.length && n.traits.kindness < 0.5 && w.rng.next() < 0.07) {
      const z = w.npcs[w.rng.choice(hated)];
      adjust(m, z.id, -8);
      w.record("gossip", `${jo(n.name, "이/가")} ${m.name}에게 ${z.name}에 대한 험담을 늘어놓았다`, { actor: n.id, target: z.id, town: n.town, imp: 2, sent: -3, wr: 0.15 });
    }
    // 선물
    if (n.gold > 40 && opinion(n, m.id) >= 40 && w.rng.next() < 0.1) giveGift(w, n, m);
    if (before < 50 && opinion(n, m.id) >= 50 && opinion(m, n.id) >= 40)
      w.record("friendship", `${jo(n.name, "과/와")} ${jo(m.name, "은/는")} 둘도 없는 친구가 되었다`, { actor: n.id, target: m.id, town: n.town, imp: 2, sent: 2, wr: 0.1 });
    if (w.rng.next() < 0.04) crushRumor(w, n, m);   // 028 짝사랑 소문
    loveTrouble(w, n, m);   // 030 질투 · 헤어짐 · 바람
    // 사랑: 고백 → 연인 → 청혼 → 결혼
    const single = (x) => x.spouse === null;
    if (single(n) && single(m) && !related(n, m) && (n.race === m.race || w.rng.next() < 0.4 + mindOf(n, "race:" + m.race) / 200)) {
      const heart = Math.max(0.15, 1 + mindOf(n, "love") / 100), turned = w.events.some((x) => x && x.kind === "rejected" && x.actor === n.id && x.target === m.id && w.day - x.day < 60);   // 030: 거절당한 기억이 있으면 덜 다시 묻는다(막지는 않는다)
      if (n.lover === null && m.lover === null && opinion(n, m.id) >= 55 + shyOf(n) && w.rng.next() < (turned ? 0.06 : 0.25) * heart) {
        if (opinion(m, n.id) >= 45 + shyOf(m) / 2) {
          n.lover = m.id; m.lover = n.id; adjust(n, m.id, 10); adjust(m, n.id, 10);
          w.record("lovers", `${jo(n.name, "이/가")} ${m.name}에게 마음을 고백했고, 두 사람은 연인이 되었다`, { actor: n.id, target: m.id, town: n.town, imp: 3, sent: 3, wr: 0.3 });
        } else {
          adjust(n, m.id, -10); n.mood = Math.min(n.mood ?? 0.6, 0.35);
          w.record("rejected", `${jo(n.name, "이/가")} ${m.name}에게 고백했지만 거절당했다`, { actor: n.id, target: m.id, town: n.town, imp: 3, wr: 0.3 });
        }
      } else if (n.lover === m.id && !n.engaged && opinion(n, m.id) >= 60 + shyOf(n) / 2 && opinion(m, n.id) >= 55 + shyOf(m) / 2 && w.rng.next() < 0.3 * heart) {
        planWedding(w, n, m); // 청혼 → 며칠 뒤 혼례 (그날 결혼한다)
      }
    }
  }
  /* ---------------------------------------------------------------- 030 질투 · 헤어짐 · 바람 */
  /** 마음을 꺼내기까지: 겁이 많을수록, 천천히 사귀는 겨레일수록(race.court) 더 가까워야 한다 */
  const shyOf = (n) => (0.5 - n.traits.bravery) * 30 + (raceHas(n.race, "court") || 0);
  /** 두 사람의 성품이 얼마나 어긋나나 (0~1) */
  const clash = (a, b) => ["kindness", "greed", "ambition"].reduce((s, k) => s + Math.abs(a.traits[k] - b.traits[k]), 0) / 3;
  /** 부부 사이: 성품이 어긋날수록, 살림이 쪼들릴수록, 마음이 가라앉을수록 자주 다툰다. 오래 식으면 드물게 갈라선다 */
  function coupleDay(w) {
    for (const n of w.alive()) {
      const m = n.spouse !== null && n.id < n.spouse ? w.npcs[n.spouse] : null;
      if (!m || !m.alive || m.town !== n.town || [n, m].some((x) => x.at_war || x.grief || x.trip || x.away)) continue;
      const you = [n, m].find((x) => x.controller === "player"), x = you === n ? m : n;   /* 플레이어 부부도 같은 규칙. 다만 다툼과 이별은 짝(x)이 찾아와 말로 한다 (story.js sulkTalk · partTalk) */
      if (you && withPlayer(w, x)) { adjust(x, you.id, 1); adjust(you, x.id, 1); }   /* 한집에서 보낸 하루: 주민 부부가 쉬는 시간을 함께 보내 드는 정만큼 */
      const R = { clash: clash(n, m) ** 2 * 0.3, poor: strapped(w, n) || strapped(w, m) ? 0.02 : 0, low: Math.max(0, 1 - (n.mood ?? 0.6) - (m.mood ?? 0.6)) * 0.05 };
      if (w.rng.next() < R.clash + R.poor + R.low) {
        const d = w.rng.uniform(6, 18) * (1.4 - (n.traits.kindness + m.traits.kindness) / 2); adjust(n, m.id, -d); adjust(m, n.id, -d);
        if (you) x.sulk = { day: w.day, why: w.rng.choices(Object.keys(R), Object.values(R)) };
        else if (w.rng.next() < 0.1) w.record("quarrel", `${n.name}${jo(n.name, "과/와").slice(n.name.length)} ${m.name} 부부가 크게 다퉜다`, { actor: n.id, target: m.id, town: n.town, imp: 2, sent: -2, wr: 0.15, data: { why: "home" } });
      }
      const warm = you ? opinion(x, you.id) : Math.min(opinion(n, m.id), opinion(m, n.id));   /* 플레이어의 마음은 플레이어가 정한다 */
      if (warm >= 20) { if (n.cold) n.cold = 0; } else if ((n.cold = (n.cold || 0) + 1) > 15 && w.rng.next() < 0.03) { if (you) x.leave = x.leave || { day: w.day, why: "cold" }; else part(w, n, m); }
    }
    leaveDay(w);
  }
  /** 플레이어와 헤어지기로 마음먹은 짝(leave)은 이레 안에 찾아와 말한다. 끝내 못 만나면 그대로 떠나고, 그사이 정이 돌아오면 마음을 접는다 */
  function leaveDay(w) {
    const p = w.player; if (!p || !p.alive) return;
    for (const x of [p.spouse, p.lover].map((i) => w.npcs[i ?? -1]).filter((x) => x && x.leave)) {
      if (x.leave.why === "cold" && opinion(x, p.id) >= 30) delete x.leave;
      else if (w.day - x.leave.day > 7 && !x.at_war) x.spouse === p.id ? part(w, x, p) : breakUp(w, x, p, x.leave.why);
    }
  }
  /** 갈라선다: 집 주인이 남고 다른 쪽이 나온다. 어린아이는 더 따르는 쪽과 산다. said: 다툼 없이 말로 끝냈다 */
  function part(w, n, m, said) {
    const you = [n, m].find((x) => x.controller === "player"), a = w.assets[n.house], go = you ? (you === n ? m : n) : a && a.owner === n.id ? m : n, stay = go === n ? m : n, old = go.house, roomed = you && withPlayer(w, go);
    n.spouse = m.spouse = null; n.cold = m.cold = 0; for (const x of [n, m]) { delete x.sulk; delete x.leave; delete x.held; delete x.wish; }
    for (const [x, y] of [[n, m], [m, n]]) { x.parted = { of: y.id, day: w.day }; x.mood = Math.min(x.mood ?? 0.6, 0.3); if (x.traits.kindness >= 0.5) x.rel[y.id] = clamp(opinion(x, y.id), 5, 30); else adjust(x, y.id, -20); }
    const to = you ? roomed : go.house === stay.house ? pickHouse(w, go.town, old) : null; if (you) homeDay(w); else if (to) settleIn(w, go, to);
    for (const c of n.children.map((id) => w.npcs[id])) if (c && c.alive && !isAdult(c) && m.children.includes(c.id)) { c.mood = 0.3; if (!you && go.house && opinion(c, go.id) > opinion(c, stay.id)) settleIn(w, c, go.house); }
    return w.record("divorce", `${jo(n.name, "과/와")} ${m.name} 부부가 ${said ? "" : "오랜 다툼 끝에 "}갈라섰다${to ? `. ${jo(go.name, "이/가")} 집을 나왔다` : ""}`, { actor: go.id, target: stay.id, town: n.town, imp: 4, sent: -1, wr: 0.4, data: { went: go.id } });
  }
  const LOVE_SEEN = new Set(["lovers", "date", "gift", "cheat", "match_meet"]);
  /** 질투: n의 연인 · 마음에 둔 사람 z가 다른 x와 가까워진 일을 알면 x를 덜 좋아한다(친절이 낮을수록 크게). 많이 미워지면 다투거나 험담 */
  function jealousy(w, n, m) {
    const zs = new Set(); for (const id of [n.lover, n.spouse]) if (id !== null && id !== undefined) zs.add(id);
    const cz = n.spouse === null ? maxBy(Object.entries(n.rel).filter(([k, v]) => v >= 55 && w.npcs[+k] && w.npcs[+k].alive && !related(n, w.npcs[+k])), ([, v]) => v) : null;
    if (cz) zs.add(+cz[0]);
    const from = n.jealAt ?? -1, calm = (n.traits.kindness ?? 0.5) > 0.78 || ((RACES[n.race] || {}).culture || {}).value === "harmony";   /* 처음엔 기억 전부(열흘 안 것만 본다) */
    for (const r of n.mem) {
      if (r.e <= from) continue;
      const ev = w.events[r.e]; if (!ev || !LOVE_SEEN.has(ev.kind) || w.day - ev.day > 10) continue;
      if (calm && ev.kind === "cheat" && ![ev.actor, ev.target, (ev.data || {}).with].includes(n.id)) adjust(n, ev.actor, -6);   // 조화를 귀히 여기면 남의 바람에도 실망한다
      const z = zs.has(ev.actor) ? ev.actor : zs.has(ev.target) ? ev.target : null; if (z === null) continue;
      const x = w.npcs[ev.kind === "cheat" ? (ev.data || {}).with : z === ev.actor ? ev.target : ev.actor]; if (!x || x.id === n.id || related(n, x)) continue;
      if (ev.kind === "gift" && opinion(w.npcs[z], x.id) < 50) continue;   // 그냥 친구 사이 선물은 넘긴다
      const k = n.traits.kindness ?? 0.5;
      adjust(n, x.id, -(4 + (1 - k) * 10));
      if (ev.kind === "cheat" && z === ev.actor && (z === n.lover || z === n.spouse)) {   // 내 연인이 바람을 피웠다: 연인과 다툰다
        const zz = w.npcs[z]; adjust(n, z, -30); adjust(n, x.id, -8);
        if (zz && zz.alive && n.traits.bravery > 0.4 && w.rng.next() < 0.6) { adjust(zz, n.id, -6); w.record("quarrel", `${jo(n.name, "이/가")} ${x.name} 일로 ${jo(zz.name, "과/와")} 크게 다퉜다`, { actor: n.id, target: z, town: n.town, imp: 2, sent: -4, wr: 0.2, data: { why: "cheat", over: x.id } }); continue; }
      }
      if (opinion(n, x.id) < -20 && n.traits.bravery > 0.6 && x.town === n.town && w.rng.next() < 0.5) { adjust(n, x.id, -6); adjust(x, n.id, -6); w.record("quarrel", `${jo(n.name, "이/가")} ${w.npcs[z].name} 일로 ${jo(x.name, "과/와")} 크게 다퉜다`, { actor: n.id, target: x.id, town: n.town, imp: 2, sent: -4, wr: 0.2, data: { why: "jealous", over: z } }); }
      else if (opinion(n, x.id) < -10 && k < 0.4 && x.id !== m.id && w.rng.next() < 0.5) { adjust(m, x.id, -8); w.record("gossip", `${jo(n.name, "이/가")} ${m.name}에게 ${x.name}에 대한 험담을 늘어놓았다`, { actor: n.id, target: x.id, town: n.town, imp: 2, sent: -3, wr: 0.15, data: { why: "jealous" } }); }
    }
    n.jealAt = w.events.length - 1;
  }
  /** 헤어짐: 연인 사이가 20 밑이거나 연인보다 더 좋은 사람이 생기면 확률로 다툼 끝에 헤어진다. 그 뒤엔 성격대로 친구 · 원수 */
  function breakUp(w, n, l, why) {
    n.lover = null; l.lover = null;
    const R = n.engaged && (w.rites || []).find((r) => r.id === n.engaged); if (R) { R.state = "off"; n.engaged = l.engaged = null; }   /* 잡아 둔 혼례도 거둔다 */
    for (const [x, y] of [[n, l], [l, n]]) {
      delete x.leave; delete x.held;
      x.mood = Math.min(x.mood ?? 0.6, 0.3);
      if ((x.traits.kindness ?? 0.5) >= 0.5) x.rel[y.id] = clamp(opinion(x, y.id), 10, 35); else adjust(x, y.id, -25);
    }
    return w.record("breakup", why === "said" ? `${jo(n.name, "이/가")} ${l.name}에게 헤어지자고 했다` : `${jo(n.name, "과/와")} ${jo(l.name, "이/가")} 다툰 끝에 헤어졌다`, { actor: n.id, target: l.id, town: n.town, imp: 3, sent: -2, wr: 0.3, data: { why } });
  }
  /** 바람: 연인 · 짝이 있는 n이 다른 m에게 마음이 크면 몰래 만난다. 본 사람이 있으면 소문이 난다 */
  function cheatMeet(w, n, m) {
    const tied = n.lover !== null && n.lover !== undefined ? n.lover : n.spouse;
    if (tied === null || tied === undefined || tied === m.id || m.controller === "player" || related(n, m) || !isAdult(m) || opinion(n, m.id) < 55 || opinion(m, n.id) < 45 || opinion(n, m.id) < opinion(n, tied)) return null;   // 제 짝보다 덜 좋으면 마음이 안 간다
    adjust(n, m.id, 4); adjust(m, n.id, 4);
    if (m.town === n.town && !n.trip && !m.trip) { const mk = marketDay(w, n.town); makeAppt(w, n, m, { act: mk ? "shop" : "meal", day: w.day, hour: mk ? 10 : 19 }); }   // 몰래 만나는 자리로 걸어간다
    const eyes = w.residents(n.town, true).filter((x) => x.id !== n.id && x.id !== m.id && x.alive && isAdult(x));
    if (!eyes.length || w.rng.next() > 0.35) return null;
    const by = w.rng.choice(eyes);
    return w.record("cheat", `${jo(n.name, "이/가")} ${w.npcs[tied].name} 몰래 ${jo(m.name, "과/와")} 만나는 것을 ${jo(by.name, "이/가")} 보았다`, { actor: n.id, target: tied, town: n.town, imp: 3, sent: -4, wr: 0.45, notify: [by.id], data: { with: m.id, by: by.id } });
  }
  function loveTrouble(w, n, m) {
    if (!isAdult(n)) return;
    jealousy(w, n, m);
    const l = n.lover !== null && n.lover !== undefined ? w.npcs[n.lover] : null;
    if (l && l.alive) {
      const ol = opinion(n, l.id), more = Object.entries(n.rel).some(([k, v]) => +k !== l.id && v >= 55 && v > ol + 10 && w.npcs[+k] && w.npcs[+k].alive && !related(n, w.npcs[+k]));
      if ((ol < 20 || more) && w.rng.next() < (ol < 20 ? 0.12 : 0.04)) { const why = ol < 20 ? "cold" : "other"; if (l.controller === "player") n.leave = n.leave || { day: w.day, why }; else breakUp(w, n, l, why); return; }
    }
    if (((l && l.alive) || n.spouse !== null) && w.rng.next() < 0.015) cheatMeet(w, n, m);
  }
  /** 혼례를 올린다: 부부가 되고 한 집에 산다 */
  /** 혼례 반지 (11-2): 형편이 나은 쪽이 시장에서 반지(없으면 다듬은 보석)를 산다. 욕심이 적을수록 잘 산다. 못 사면 들꽃 */
  function weddingRing(w, n, m) {
    const [a, b] = n.controller === "player" || (n.gold || 0) < (m.gold || 0) ? [m, n] : [n, m], T = w.towns[a.town];   /* 플레이어의 돈은 플레이어만 쓴다 */
    const will = w.rng.next() < 0.35 + 0.5 * (1 - ((a.traits || {}).greed ?? 0.5)), gid = will ? ["gem_ring", "gem"].find((x) => T && T.stock && T.stock[x] > 0) : null, ring = gid ? buyGoods(w, T, gid, a) : 0;   /* 반지가 없으면 다듬은 보석 */
    const id = ring ? gid : "flower"; if (b.controller === "player" && root.Game) root.Game.give(w, id, 1, "혼례에서 받기"); else invAdd(b, id);
    if (ring) w.record("ring", `${jo(a.name, "이/가")} 혼례에 ${gid === "gem_ring" ? "보석 반지를 끼워" : "다듬은 보석을 건네"} 주었다`, { actor: a.id, target: b.id, town: a.town, imp: 2, sent: 4, wr: 0.3, data: { id: gid, v: ring } });
  }
  function wed(w, n, m) {
    const you = [n, m].find((x) => x.controller === "player");
    if (you === m || (!you && m.town !== n.town && n.town !== locOf(n) && m.town === locOf(m))) [n, m] = [m, n]; // 혼례를 올리는 마을에 사는 쪽의 집으로. 플레이어의 짝은 플레이어의 집으로
    const T = you ? (you.home = you.home || you.town) : n.town;
    if (m.town !== T && !(you && (towered(m) || isRuler(w, m)))) { m.away = null; m.going = null; w.move(m, T, true); } // 다른 마을에 살던 짝은 이사 온다
    n.spouse = m.id; m.spouse = n.id; n.lover = m.lover = null; n.engaged = m.engaged = null; adjust(n, m.id, 15); adjust(m, n.id, 15);
    weddingRing(w, n, m);
    if (you) return homeDay(w);
    const empty = hidsOf(w, n.town).map((h) => houseId(n.town, h)).find((id) => !houseResidents(w, id).length);
    if (empty && w.rng.next() < 0.7) { settleIn(w, n, empty); for (const c of n.children.map((x) => w.npcs[x])) if (c && c.alive && !isAdult(c)) settleIn(w, c, empty); }
    if (!n.house) settleIn(w, n, m.house && w.assets[m.house].town === n.town ? m.house : pickHouse(w, n.town)); // 플레이어의 집에서 자란 자식은 짝의 집으로 나간다
    joinHousehold(w, m, n.house); // 한 집에 산다 (아이들도 함께). 빈집이 있으면 새 살림을 차린다
  }

  /* ---------------------------------------------------------------- 혼례와 장례 (w.rites)
   *  { id, kind: wedding|funeral, town, day, hour, a, b(혼례의 짝) , place, text, state: planned|done|off, far: [먼 마을에서 오는 사람] }
   *  풍습(CONTENT.rites)은 종족마다, 없으면 그 종족 문화가 귀하게 여기는 것(value)마다 다르다. 그 시간이 되면 손님들이 그 자리에 모인다.
   *  먼 마을에 사는 가족·친한 사람은 다니러 와서(why: rite) 묵고 간다 */
  function riteOf(race, kind) {
    const R = CONTENT.rites || {}, r = RACES[race] || {};
    return (R[race] && R[race][kind]) || (R[r.base] && R[r.base][kind]) || (r.culture && R.byValue && R.byValue[r.culture.value] && R.byValue[r.culture.value][kind]) || (R.human || {})[kind] || { place: "square", text: "조촐하게 치렀다" };
  }
  function riteGuests(w, R) {
    const keys = [R.a, R.b].filter((x) => x !== undefined && x !== null).map((id) => w.npcs[id]);
    return w.npcs.filter((x) => x.alive && x.controller !== "player" && !x.at_war && !x.trip && !(x.jail > 0) && (R.kind === "funeral" || !keys.includes(x)) && locOf(x) === R.town
      && keys.some((k) => family(k).has(x.id) || family(x).has(k.id) || opinion(x, k.id) >= 30));
  }
  /** 먼 데 사는 f를 R(혼례 · 장례)에 부른다. 길이 너무 멀면 못 온다 */
  function inviteOne(w, R, f) {
    if (!f || !f.alive || f.controller === "player" || !isAdult(f) || f.at_war || f.trip || f.away || f.going || f.jail > 0 || f.town === R.town || R.far.includes(f.id)) return false;
    const r = routeOf(w, f.town, R.town); if (!r || r.len > 420) return false;
    f.going = { to: R.town, kind: "visit", why: "rite", rite: R.id, until: R.day + 1, host: R.a };
    depart(w, f, absMinOf(w)); R.far.push(f.id); return true;
  }
  function inviteFar(w, R) {
    const keys = [R.a, R.b].filter((x) => x !== undefined && x !== null).map((id) => w.npcs[id]);
    const far = w.alive().filter((f) => f.controller !== "player" && isAdult(f) && !f.at_war && !f.trip && !f.away && !f.going && f.jail === 0 && f.town !== R.town && !keys.includes(f)
      && keys.some((k) => family(k).has(f.id) || opinion(f, k.id) >= 55));
    for (const f of far) {
      const r = routeOf(w, f.town, R.town); if (!r || r.len > 420) continue;
      f.going = { to: R.town, kind: "visit", why: "rite", rite: R.id, until: R.day + 1, host: R.kind === "wedding" ? R.a : (keys[0].spouse ?? undefined) };
      depart(w, f, absMinOf(w)); R.far.push(f.id);
    }
  }
  function planWedding(w, n, m) {
    w.rites = w.rites || []; w.riteSeq = (w.riteSeq || 0) + 1;
    const r1 = riteOf(n.race, "wedding"), r2 = n.race !== m.race ? riteOf(m.race, "wedding") : null;
    const R = { id: w.riteSeq, kind: "wedding", town: n.town, day: w.day + w.rng.randint(3, 6), hour: 14, a: n.id, b: m.id, place: r1.place, text: r1.text, text2: r2 && r2.text !== r1.text ? r2.text : null, race2: r2 ? m.race : null, state: "planned", far: [] };
    w.rites.push(R); n.engaged = m.engaged = R.id;
    w.record("engaged", `${jo(n.name, "이/가")} ${m.name}에게 청혼했고, ${jo(m.name, "이/가")} 받아들였다. 혼례는 ${w.date(R.day).replace(/^\d+년 /, "")}에 ${w.towns[n.town].name}에서 올린다`, { actor: n.id, target: m.id, town: n.town, imp: 3, sent: 4, wr: 0.3, data: { rite: R.id } });
    inviteFar(w, R);
  }
  function planFuneral(w, n) {
    const town = w.towns[n.home] && !w.towns[n.home].fallen && n.at_war ? n.home : n.town;
    if (!w.towns[town] || w.towns[town].fallen) return;
    w.rites = w.rites || []; w.riteSeq = (w.riteSeq || 0) + 1;
    const r = riteOf(n.race, "funeral");
    const R = { id: w.riteSeq, kind: "funeral", town, day: w.day + 2, hour: 10, a: n.id, place: r.place, text: r.text, state: "planned", far: [], war: !!n.at_war };
    w.rites.push(R); inviteFar(w, R);
  }
  /** 그날의 혼례·장례를 치른다 (하루가 끝날 때: 그 시간에 모였던 사람들이 손님) */
  function riteDay(w) {
    for (const R of w.rites || []) {
      if (R.state !== "planned" || R.day !== w.day) continue;
      const T = w.towns[R.town];
      if (R.kind === "wedding") {
        const a = w.npcs[R.a], b = w.npcs[R.b];
        if (!a.alive || !b.alive || a.spouse !== null || b.spouse !== null || a.at_war || b.at_war || locOf(a) !== R.town || locOf(b) !== R.town) {
          R.state = "off"; if (a.engaged === R.id) a.engaged = null; if (b.engaged === R.id) b.engaged = null;
          if (a.alive && b.alive) { R.day = w.day + w.rng.randint(5, 10); R.state = "planned"; a.engaged = b.engaged = R.id; } // 미룬다
          continue;
        }
        const guests = riteGuests(w, R);
        wed(w, a, b);
        for (const g of guests) { adjust(g, a.id, 3); adjust(g, b.id, 3); lift(g, 0.2); }
        if (T) T.food = Math.max(0, T.food - guests.length * 0.3);
        let ale = 0; while (T && ale < Math.ceil(guests.length / 3) && buyGoods(w, T, "ale", (a.gold || 0) >= (b.gold || 0) ? a : b)) ale++;   // 잔치 술: 두 사람 가운데 넉넉한 쪽이 산다
        const vow = (t) => (!w.npcs.some((n) => n.alive && n.job === "priest" && locOf(n) === R.town) ? t.replace("사제의 축복을 받고", "서로에게 서약하고") : t);   /* 사제가 없는 마을에서는 둘이서 서약한다 */
        const way = R.text2 ? `${RACES[a.race].name}의 풍습대로 ${vow(R.text).replace(/다$/, "고")}, ${RACES[R.race2].name}의 풍습대로 ${vow(R.text2)}` : vow(R.text);
        const by = R.by !== undefined && R.by !== null && w.npcs[R.by] ? ` ${w.npcs[R.by].name}${jo(w.npcs[R.by].name, "이/가").slice(w.npcs[R.by].name.length)} 맺어 준 인연이다` : "";   // 031
        w.record("marriage", `${jo(a.name, "과/와")} ${jo(b.name, "이/가")} ${T.name}에서 혼례를 올렸다. ${way}. 하객 ${guests.length}명이 함께했다${ale ? `. 밀술 ${ale}병을 나눠 마셨다` : ""}${by && "." + by}`, { actor: a.id, target: b.id, town: R.town, imp: 5, sent: 5, wr: 0.6, notify: guests.map((g) => g.id), data: { rite: R.id, guests: guests.length, ...(by ? { by: R.by } : {}) } });
      } else {
        const d = w.npcs[R.a], guests = riteGuests(w, R);
        for (const g of guests) { if (g.grief && g.grief.of === d.id) g.grief.until = Math.max(w.day + 3, g.grief.until - 8); for (const k of family(d)) if (w.npcs[k] && w.npcs[k].alive && k !== g.id) adjust(w.npcs[k], g.id, 2); }
        w.record("burial", `${T.name}에서 ${d.name}의 장례가 치러졌다. ${R.war ? "유해 대신 쓰던 물건을 두고 " : ""}${R.text}. ${guests.length ? `${guests.length}명이 마지막 길을 배웅했다` : "조문객은 아무도 없었다"}`,
          { target: d.id, town: R.town, imp: guests.length >= 8 || d.fame >= 10 ? 3 : 2, sent: -1, wr: 0.2, notify: guests.map((g) => g.id), data: { rite: R.id, guests: guests.length } });
      }
      R.state = "done"; R.guests = riteGuests(w, R).length;
    }
    w.rites = (w.rites || []).filter((R) => R.state === "planned" || R.day >= w.day - 3);
  }
  /** 지금 이 사람이 가야 할 혼례·장례 (그 시간부터 세 시간) */
  function riteNow(w, n, h) {
    for (const R of w.rites || []) {
      if (R.state !== "planned" || R.day !== w.day || h < R.hour || h >= R.hour + 3 || locOf(n) !== R.town) continue;
      if (n.id === R.a || n.id === R.b || riteGuests(w, R).includes(n)) return R;
    }
    return null;
  }

  function uSteal(n, w) {
    const price = w.foodPrice(w.towns[n.town]);
    const need = n.hunger * 0.35 + (n.gold < price * 2 ? 0.5 : 0);
    const temptation = need + (n.traits.greed > 0.7 && n.gold < 50 ? 0.15 : 0);
    if (temptation <= 0) return 0;
    return temptation * (n.traits.greed + 0.3) * Math.max(0, 1.1 - n.traits.kindness) * 1.4;
  }
  function rSteal(n, w) {
    const fam = family(n);
    const victims = w.residents(n.town, true).filter((m) => m.id !== n.id && m.gold > 5 && opinion(n, m.id) < 40 && !fam.has(m.id));
    if (!victims.length) return rWork(n, w);
    const v = maxBy(victims, (m) => m.gold - opinion(n, m.id) * 0.5);
    const guards = w.residents(n.town, true).filter((g) => JOBS[g.job].guard), watch = guards.find((g) => nightWatch(w, g) && g !== n && g !== v);   /* 밤을 지키는 사람이 있으면 더 자주 붙잡힌다 */
    if (w.rng.next() < Math.min(0.75, 0.17 + 0.12 * guards.length + (watch ? 0.06 + 0.02 * skillLv(watch, "battle") : 0))) {
      const by = watch && w.rng.next() < 0.6 ? watch : null; if (by) adjust(v, by.id, 6);
      const fine = Math.min(n.gold, 10);
      n.gold -= fine; handTo(w, v, fine, { board: v.town, what: "도둑이 낸 벌금" }); n.jail = w.rng.randint(3, 8);
      w.record("caught", `${jo(n.name, "이/가")} ${v.name}의 금화를 훔치려다 ${by ? `밤을 지키던 ${by.name}에게 ` : ""}붙잡혀 감옥에 갇혔다`, { actor: n.id, target: v.id, town: n.town, imp: 4, sent: -12, wr: 0.5 });
    } else {
      const amt = Math.round(Math.min(v.gold * 0.3, 25));
      v.gold -= amt; n.gold += amt;
      if (w.rng.next() < 0.4)
        w.record("theft", `${jo(n.name, "이/가")} ${v.name}의 금화 ${amt}닢을 훔쳤다`, { actor: n.id, target: v.id, town: n.town, imp: amt >= 10 ? 4 : 3, sent: -Math.round(Math.min(12, 3 + amt / 3)), wr: 0.15 });
      else
        w.record("theft_unknown", `누군가 ${v.name}의 금화 ${amt}닢을 훔쳐 갔다`, { target: v.id, town: n.town, imp: 2, wr: 0.1, secret: n.id });
    }
  }

  const needy = (n, w) => w.residents(n.town).filter((m) => m.id !== n.id && (m.hunger >= 2 || m.gold < 3) && opinion(n, m.id) + lean(n, m) >= -10);
  function rHelp(n, w) {
    const list = needy(n, w);
    if (!list.length) return;
    const m = maxBy(list, (x) => opinion(n, x.id) + lean(n, x) + x.hunger * 10);
    const amt = Math.round(Math.min(12, n.gold * 0.25));
    n.gold -= amt; n.stat.help += 1; if (m.controller === "player") { handTo(w, m, amt, { from: n.id, why: "alms" }); return; } m.gold += amt;
    w.record("help", `${jo(n.name, "이/가")} 형편이 어려운 ${m.name}에게 금화 ${amt}닢을 건넸다`, { actor: n.id, target: m.id, town: n.town, imp: m.hunger >= 3 ? 3 : 2, sent: 6, wr: 0.2 });
  }

  function revengeTarget(n, w) {
    const g = n.goal;
    if (!g || g.type !== "revenge") return null;
    const t = w.npcs[g.target];
    return t.alive && !t.at_war ? t : null;
  }
  function uRevenge(n, w) {
    const t = revengeTarget(n, w);
    if (!t || t.town !== n.town || n.health < 6 || (n.goal.wait || 0) > w.day) return 0;
    return 0.2 + n.traits.bravery * 0.6 - opinion(n, t.id) / 200;
  }
  function rRevenge(n, w) {
    const t = revengeTarget(n, w);
    if (!t) return;
    const origin = w.events[n.goal.origin];
    const cause = n.goal.vow ?? origin.id;
    const when = w.ago(origin.day);
    if (power(w, n) + w.rng.uniform(0, 8) >= power(w, t) + w.rng.uniform(0, 8)) {
      const lethal = opinion(n, t.id) <= -85;
      t.health -= w.rng.uniform(3, 8);
      if (!lethal) t.health = Math.max(t.health, 1);
      const ev = w.record("revenge", `${jo(n.name, "이/가")} ${when}의 원한을 갚으려 ${jo(t.name, "을/를")} 습격했다`, { actor: n.id, target: t.id, town: n.town, imp: 6, sent: -15, cause, wr: 0.4 });
      if (t.health <= 0) w.die(t, `${n.name}의 복수에 쓰러져`, { killer: n.id, imp: 8, cause: ev.id, kind: "murder" });
      adjust(n, t.id, 45);
      if (!t.alive || w.rng.next() < 0.8) {
        n.goal = null;
        w.record("revenge_done", `${jo(n.name, "은/는")} 마침내 ${t.name}에 대한 복수를 이뤘다`, { actor: n.id, imp: 3, cause: ev.id, wr: 0 });
      }
    } else {
      n.health -= w.rng.uniform(3, 7);
      if (opinion(t, n.id) > -85) n.health = Math.max(n.health, 1);
      adjust(n, t.id, -10);
      const ev = w.record("counter", `${jo(n.name, "이/가")} ${when}의 원한으로 ${jo(t.name, "을/를")} 습격했지만 오히려 반격당했다`, { actor: n.id, target: t.id, town: n.town, imp: 5, sent: -8, cause, wr: 0.4 });
      if (n.health <= 0) w.die(n, `${t.name}에게 반격당해`, { killer: t.id, imp: 7, cause: ev.id, kind: "murder" });
      else if (w.rng.next() > n.traits.bravery * 0.8) {
        n.goal = null;
        w.record("give_up", `${jo(n.name, "은/는")} ${t.name}에게 당한 뒤 복수를 단념했다`, { actor: n.id, imp: 3, cause: ev.id, wr: 0 });
      } else n.goal.wait = w.day + 30;
    }
  }

  // ================================================================ 영향력 (내 말이 얼마나 먹히나)
  /* 명성은 '얼마나 알려졌나'(쌓이기만 한다), 영향력은 '내 말이 얼마나 먹히나'. 마을과 나라마다 따로 있고(n.inf = { t: {마을: 값}, n: {나라: 값} }),
   * 날마다 목표치로 천천히 다가간다. 목표치 = 그 마을 어른들의 호감(이름난 사람·자리 있는 사람의 호감은 더 무겁게) + 맡은 자리 + 따르는 사람.
   * 그 마을에 살면서 2주 안에 공적인 일(기록에 남는 일)을 했어야 목표치까지 오르고, 별일이 없으면 반쯤으로, 자리를 비우면 0으로 줄어든다 */
  const INF_ACTIVE = 14, INF_UP = 0.06, INF_DOWN = 0.04;
  const infJudge = (n) => { const J = JOBS[n.job] || {}; return J.needKnow === "law" || J.needKnow === "statecraft"; };
  const infWeight = (x, w) => 1 + Math.min(x.fame, 30) / 15 + (x.title ? 2 : 0) + (isRuler(w, x) || infJudge(x) ? 1 : 0);
  /** 이 마을에서의 영향력 목표치와 그 내역 */
  function infTarget(w, n, tid) {
    const t = w.towns[tid]; if (!t || !isAdult(n)) return { v: 0, rel: 0, office: 0, follow: 0, why: [] };
    let rel = 0, norm = 0;
    for (const x of w.residents(tid, true)) { if (x === n || !isAdult(x)) continue; const k = infWeight(x, w); norm += k * 60; rel += k * Math.min(60, Math.max(0, opinion(x, n.id))); }
    const relP = norm ? 70 * rel / norm : 0, why = [];
    let office = 0;
    const N = (w.nations || {})[t.nation];
    if (N && N.ruler === n.id && n.town === tid) { office += 25; why.push(N.rulerTitle || "국왕"); } // 왕이 머무는 마을
    else if (t.chief === n.id) { office += 15; why.push("촌장"); }
    if ((w.unions || []).some((u) => u.head === n.id && u.town === tid)) { office += 5; why.push("조합장"); }   // 019
    if (infJudge(n)) { office += 8; why.push(JOBS[n.job].name); }
    if (n.role === "hero") { office += 10; why.push("용사"); }
    const fol = w.alive().filter((x) => x.follows === n.id && x.town === tid).length, follow = Math.min(10, fol * 2);
    return { v: clamp(relP + office + follow, 0, 100), rel: relP, office, follow, why };
  }
  /** 이 나라에서의 영향력 목표치: 나라 안 마을들의 내 영향력(사람 수로 가중) + 칭호·나랏일 + 이름 */
  function infNationTarget(w, n, nid) {
    const towns = Object.values(w.towns).filter((t) => t.nation === nid && !t.fallen); if (!towns.length || !isAdult(n)) return { v: 0, office: 0 };
    let sum = 0, pop = 0;
    for (const t of towns) { const k = Math.max(1, w.residents(t.id, true).length); pop += k; sum += k * (((n.inf || {}).t || {})[t.id] || 0); }
    const N = w.nations[nid], office = (N && N.ruler === n.id ? 40 : n.title ? 20 : 0) + ((JOBS[n.job] || {}).needKnow === "statecraft" ? 12 : 0) + (n.role === "hero" ? 10 : 0);
    return { v: clamp((pop ? sum / pop : 0) * 0.8 + office + Math.min(15, n.fame / 3), 0, 100), office };
  }
  const infActive = (w, n, towns) => towns.some((tid) => ((n.deed || {})[tid] ?? -1e9) >= w.day - INF_ACTIVE);
  /** 날마다: 모든 어른의 마을·나라 영향력을 목표치로 한 걸음, 그리고 촌장 */
  function influenceDay(w) {
    const first = !w.infInit; w.infInit = true;
    const step = (v, goal) => (first ? goal : v + (goal - v) * (goal > v ? INF_UP : INF_DOWN));
    for (const n of w.alive()) {
      if (!isAdult(n)) continue;
      const inf = (n.inf = n.inf || { t: {}, n: {} });
      const here = !n.away && !n.at_war ? n.town : null;
      for (const tid of new Set([...Object.keys(inf.t), here].filter(Boolean))) {
        const goal = tid !== here ? 0 : infActive(w, n, [tid]) ? infTarget(w, n, tid).v : infTarget(w, n, tid).v * 0.5;
        const v = Math.round(step(inf.t[tid] || 0, goal) * 10) / 10; if (v < 0.5 && tid !== here) delete inf.t[tid]; else inf.t[tid] = v;
      }
      const myN = here && w.towns[here] ? w.towns[here].nation : null;
      for (const nid of new Set([...Object.keys(inf.n), myN].filter(Boolean))) {
        const ts = Object.values(w.towns).filter((t) => t.nation === nid).map((t) => t.id);
        const g = nid !== myN ? 0 : infNationTarget(w, n, nid).v * (infActive(w, n, ts) ? 1 : 0.5);
        const v = Math.round(step(inf.n[nid] || 0, g) * 10) / 10; if (v < 0.5 && nid !== myN) delete inf.n[nid]; else inf.n[nid] = v;
      }
    }
    chiefDay(w);
  }
  const influence = (n, tid) => ((n && n.inf && n.inf.t) || {})[tid] || 0;
  const nationInfluence = (n, nid) => ((n && n.inf && n.inf.n) || {})[nid] || 0;
  /* 촌장: 왕이 아닌 어른 가운데 영향력이 가장 큰 사람(20 이상)이 촌장으로 추대된다 — 플레이어도. 왕이 사는 마을에도 촌장은 따로 있다.
   * 지금 촌장은 도전자가 5 넘게 앞서야 바뀐다 (하루하루 흔들리지 않게) */
  function chiefDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const ok = (x) => x && x.alive && isAdult(x) && x.town === t.id && !x.at_war && !x.away && !isRuler(w, x); // 왕은 나라를 다스릴 뿐 촌장을 겸하지 않는다
      const cur = t.chief !== null && t.chief !== undefined ? w.npcs[t.chief] : null;
      const best = maxBy(w.residents(t.id, true).filter(ok), (x) => influence(x, t.id));
      if (!best) continue;
      const curV = ok(cur) ? influence(cur, t.id) : -1;
      if (best === cur || influence(best, t.id) < 20 || (curV >= 0 && influence(best, t.id) < curV + 5)) { if (!ok(cur) && influence(best, t.id) >= 0) t.chief = best.id; continue; }
      const was = ok(cur) ? cur : null; t.chief = best.id;
      if (best.controller === "player" || (was && was.controller === "player"))
        w.record("chief", `${jo(best.name, "이/가")} ${t.name}의 촌장으로 추대되었다${was ? ` (${was.name}의 뒤를 이어)` : ""}`, { actor: best.id, target: was ? was.id : null, town: t.id, imp: 4, sent: 2, wr: 0.6 });
    }
  }
  const isRuler = (w, n) => Object.values(w.nations || {}).some((N) => N.ruler === n.id && (N.ended === undefined || N.ended === null));
  /** 나흘째 하루 한 끼 이하인 사람 */
  const underfed = (n) => (n.meals || []).length >= 4 && n.meals.slice(-4).every((k) => k <= 1);
  /** 마을에 도는 일거리: 한 사람 앞에 돌아갈 금고와 마을 일 돈 */
  const jobMoney = (w, t) => ((t.treasury || 0) + (t.worksPot || 0)) / Math.max(1, w.residents(t.id).length);
  /** 배곯는 사람이 찾아갈 마을: 일거리가 지금 사는 곳의 두 배가 넘는 곳 가운데 가장 많은 곳 (docs/ECONOMY.md 15) */
  function workTown(w, n) { if (!underfed(n)) return null; const b = maxBy(Object.values(w.towns).filter((t) => !t.fallen), (t) => jobMoney(w, t)); return b && jobMoney(w, b) > jobMoney(w, w.towns[n.town]) * 2 ? b : null; }
  function uTravel(n, w) {
    if (isRuler(w, n) && !w.towns[n.town].fallen) return 0; // 왕은 나라를 두고 떠나지 않는다
    if (n.wish && w.day - n.wish.day < DPS) return 0; // 짝에게 이미 꺼낸 말
    let u = n.traits.ambition * 0.08;
    if (w.towns[n.town].fallen) u += 2;
    const t = revengeTarget(n, w);
    if (t && t.town !== n.town && !w.towns[t.town].fallen) u += 0.3 + n.traits.bravery * 0.6;
    if (n.hunger >= 3 || workTown(w, n)) u += 0.3;
    if (dreamTown(w, n)) u += 0.03 * Math.min(1, n.gold / 40);
    return u;
  }
  /** 돌아가고 싶은 고향 (꿈) */
  const dreamTown = (w, n) => { const t = n.dream && n.dream.id === "home" && w.towns[n.dream.to]; return t && !t.fallen && t.id !== n.town ? t : null; };
  function rTravel(n, w, destId = null, walk = false) {
    const open = Object.values(w.towns).filter((t) => t.id !== n.town && !t.fallen);
    if (!open.length) return;
    const t = revengeTarget(n, w);
    let dest, reason = "";
    if (destId && w.towns[destId] && !w.towns[destId].fallen && destId !== n.town) dest = w.towns[destId];
    else if (t && t.town !== n.town && !w.towns[t.town].fallen) { dest = w.towns[t.town]; reason = ` 원수 ${jo(t.name, "을/를")} 쫓아`; }
    else if (n.hunger >= 3) { dest = maxBy(open, (x) => x.food / Math.max(1, w.residents(x.id).length)); reason = " 굶주림을 피해"; }
    else if (workTown(w, n)) { dest = workTown(w, n); reason = " 일거리를 찾아"; }
    else if (dreamTown(w, n)) { dest = dreamTown(w, n); reason = " 고향이 그리워"; }
    else dest = w.rng.choice(open);
    const old = w.towns[n.town].name;
    if (w.player && n.spouse === w.player.id && withPlayer(w, n)) { n.wish = { to: dest.id, why: n.hunger >= 3 ? "hunger" : /일거리/.test(reason) ? "work" : "new", day: w.day }; return; }   /* 부부는 함께 옮긴다. 플레이어의 짝은 같이 가자고 말을 꺼낸다 (story.js moveTalk) */
    // 주민은 길을 나선다 (마차를 기다리거나 걸어서). 닿으면 land()가 이주시킨다
    if (n.controller !== "player") { n.away = null; n.going = { to: dest.id, kind: "move", reason }; depart(w, n, w.day * 1440 + w.clock, walk); return; }
    w.move(n, dest.id);
    if (!n.stat.towns.includes(dest.id)) n.stat.towns.push(dest.id);
    w.record("travel", `${jo(n.name, "이/가")}${reason} ${jo(old, "을/를")} 떠나 ${jo(dest.name, "으로/로")} 이주했다`, { actor: n.id, town: dest.id, imp: reason ? 3 : 2, wr: 0 });
  }

  function betterJob(n, w) {
    // 이 세계에 처음 그 일을 연 사람은 큰 흉년이 아니면 떠나지 않는다 (그 일이 곧 그 사람의 꿈이다)
    // 흉년에 밭으로 갔던 개척자는 흉년이 끝나면 자기 일로 돌아간다
    if (n.pioneer && n.pioneer !== n.job && JOBS[n.pioneer] && w.jobOpen(n.pioneer) && w.foodPrice(w.towns[n.town]) < 4 && n.gold >= JOBS[n.pioneer].entry_cost) return JOBS[n.pioneer];
    if (n.pioneer && n.pioneer === n.job) return w.foodPrice(w.towns[n.town]) >= 4 && n.traits.ambition < 0.8 && !JOBS[n.job].food ? JOBS.farmer : null; // 흉년엔 살려고 밭으로만
    // 꿈이 가리키는 직업이 있고 돈이 모였다면 그 길로 간다
    const want = n.dream && n.dream.job && JOBS[n.dream.job];
    if (want && want.id !== n.job && w.jobOpen(want.id) && want.entry_cost <= n.gold && (want.entry_cost > 0 || w.day - n.dream.since >= PREP) && jobDemand(w, want, n.town, 1) > 0.6) return want;
    const home = w.towns[n.town];
    if (home.worry && JOBS[n.job].food) return null; // 겨울 양식이 걱정이면 밭을 떠나지 않는다
    if (!JOBS[n.job].food && ((w.foodPrice(home) >= 4 && n.traits.ambition < 0.8) || (home.worry && n.traits.ambition < 0.5 && expectedIncome(w, JOBS[n.job], n.town) < 3))) return JOBS.farmer;
    /* 누구든 그만두고 무엇이든 할 수 있다 (2026-12-10 사용자: 재능과 관심에 따라, 막지 않는다). 점수 = 벌이 × 재능 × 관심 × 성격.
     *  차리는 돈은 막지 않는다(rJob에서 빌리거나 그 일의 일손으로 들어가 배운다). 그 일에 꼭 드는 앎(needKnow)만은 알아야 한다 */
    const cur = jobFit(w, n, JOBS[n.job], 0);
    const stay = (strapped(w, n) ? 0.9 : 1.15) + (leaseOf(w, n) || landsOf(w, n).length ? 0.6 : 0) + (hiresOf(w, n.id).length ? 1 : 0) + (unionOf(w, n) ? 0.3 : 0) + Math.max(0, ...((JOBS[n.job] || {}).teaches || []).map((k) => skillLv(n, k))) * 0.1;
    const opts = w.openJobs().filter((j) => j.id !== n.job && j.id !== "hand" && (!j.needKnow || knows(n, j.needKnow)));
    const good = opts.map((j) => [j, jobFit(w, n, j, 1)]).filter(([, f]) => f > cur * stay); if (!good.length) return null;
    let r = lhash(faceNo(n), Math.floor(w.day / 5), 43) * good.reduce((s, [, f]) => s + f, 0);   /* 더 맞는 일이 여럿이면 늘 으뜸만 고르지 않는다: 맞는 만큼 자주 고른다 */
    for (const [j, f] of good) if ((r -= f) < 0) return j;
    return good[0][0];
  }
  /** 이 사람에게 이 일이 얼마나 맞나: 벌이 × 재능(타고난 소질 · 그 일 솜씨) × 관심(겪어 본 것 · 꿈) × 성격 */
  /** 마음이 가는 일: 사람마다 유난히 끌리는 일이 있다(1~2.4). 평생 바뀌지 않는다. 벌이가 조금 적어도 이 일을 고르는 사람이 있어 드문 일이 이어진다 (docs/DIVERSITY.md 8장) */
  const calling = (n, id) => 1 + 3.5 * Math.max(0, lhash(faceNo(n), [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), 41) - 0.6);
  /** 지금 하는 일보다 마음이 더 가는 일들 [[직업, 몇 배]] (끌리는 차례). 아직 아무도 하지 않는 일도 든다 */
  function pulls(w, n) {
    if (n.pioneer || n.role || n.title || n.retired || towered(n) || !JOBS[n.job]) return [];
    const cur = leanTo(n, JOBS[n.job]);
    return CONTENT.jobs.filter((j) => j.id !== n.job && !["hand", "tailor"].includes(j.id) && !j.hidden && !j.tower && !j.ended && (w.jobOpen(j.id) || j.emerge) && (!j.needKnow || knows(n, j.needKnow))).map((j) => [j, leanTo(n, j) / cur * (w.jobOpen(j.id) ? 1 : 0.8)]).filter(([, x]) => x > 1.3).sort((a, b) => b[1] - a[1]);
  }
  const PREP = 40;   /* 밑천이 안 드는 일을 꿈꾸는 사람이 몸을 만들고 배우는 날 */
  const jobFit = (w, n, j, extra) => (j ? Math.max(0.1, expectedIncome(w, j, n.town, extra)) * leanTo(n, j) : 0);
  function leanTo(n, j) {
    const talent = (1 + Math.max(0, ...(j.teaches || []).map((k) => skillLv(n, k))) * 0.25) * flair(n, jobDoms(j));
    const seen = (j.exp || []).reduce((s, [d, sub]) => s + ((n.exp || {})[d + ":" + sub] || 0), 0);
    const interest = 1 + Math.min(1, seen / 200) + (n.dream && n.dream.job === j.id ? 0.8 : 0);
    const tr = n.traits || {}, aff = 1 + (j.fighter ? (tr.bravery - 0.5) * 0.6 : 0) + (["priest", "doctor"].includes(j.id) ? (tr.kindness - 0.5) * 0.6 : 0) + (["merchant", "jeweler"].includes(j.id) ? (tr.greed - 0.5) * 0.6 : 0) + (j.entry_cost > 0 ? (tr.ambition - 0.5) * 0.4 : 0);
    return talent * interest * Math.max(0.3, aff) * calling(n, j.id);
  }
  /** 벌이로 먹고살기 힘든가: 최근 한 철 벌이가 하루 세 끼 값에 못 미친다 (직업을 바꿀 마음이 커진다, 9) */
  const strapped = (w, n) => n.earn30 != null && n.earn30 / DPS < 3 * mealPrice(w, w.towns[n.town]) && (n.gold || 0) < 9 * mealPrice(w, w.towns[n.town]);
  function uJob(n, w) {
    const poor = strapped(w, n);
    if ((n.job_cooldown > 0 && !poor) || n.role || n.retired) return 0;
    const j = betterJob(n, w);
    if (!j) return 0;
    if (n.dream && n.dream.job === j.id) return 1.6;
    if (j.id === "farmer") return 0.9;
    let sc = n.traits.ambition * 0.9 + n.traits.greed * 0.3 + (poor ? 0.6 : 0);
    if (hiresOf(w, n.id).length > 0) sc *= 0.1;
    else if (leaseOf(w, n)) sc *= 0.25;
    if (hireOfHand(w, n.id)) sc *= 0.5;
    return sc;
  }
  function rJob(n, w) {
    const j = betterJob(n, w);
    if (!j) return;
    const old = JOBS[n.job].name, from = n.job;
    const oldLv = Math.max(0, ...((JOBS[n.job] || {}).teaches || []).map((k) => skillLv(n, k)));
    if (oldLv >= 3 && worksOf(n.job).some((x) => x.steps) && w.rng.next() < 0.4) n.side = n.job; // 깊이 익힌 옛 일은 부업으로 남기도 한다
    if (j.id === "farmer") {
      setJob(n, "farmer"); n.job_cooldown = 120;
      const famine = w.foodPrice(w.towns[n.town]) >= 4;
      w.record("career", famine ? `흉년이 닥치자 ${jo(old, "이었던/였던")} ${jo(n.name, "이/가")} 생계를 위해 밭을 갈기 시작했다` : `겨울 양식이 걱정된 ${old} ${jo(n.name, "이/가")} 밭을 갈기 시작했다`,
        { actor: n.id, town: n.town, imp: 3, wr: 0.3, data: { from, to: "farmer", why: famine ? "famine" : "worry" } });
      return;
    }
    if ((n.gold || 0) < j.entry_cost) {   // 차리는 돈이 모자라면: 빌리거나, 그 일의 일손으로 들어가 배우며 모은다
      const short = Math.ceil(j.entry_cost - (n.gold || 0));
      if (!needLoan(w, n, short, `${j.name} 일을 시작하려고`)) {
        const boss = w.residents(n.town, true).find((b) => b.job === j.id && seeksHand(w, b));
        if (boss && hire(w, boss, n)) { n.job_cooldown = 120; w.record("career", `${jo(old, "이었던/였던")} ${jo(n.name, "이/가")} ${boss.name}의 일꾼으로 들어가 ${j.name} 일을 배우기 시작했다`, { actor: n.id, target: boss.id, town: n.town, imp: 3, wr: 0.3, data: { from, to: j.id, via: "hand" } }); }
        return;
      }
    }
    n.gold -= j.entry_cost; { const T = w.towns[n.town]; if (T) T.treasury = (T.treasury || 0) + j.entry_cost; } setJob(n, j.id); n.job_cooldown = 240; n.fame += 1;
    if (n.side === n.job) n.side = null;
    const what = j.start_text || `${jo(j.name, "이/가")} 되었다`;
    w.record("career", `${jo(old, "이었던/였던")} ${jo(n.name, "이/가")} ${j.entry_cost > 0 ? `모은 금화 ${j.entry_cost}닢으로 ` : ""}${what}`, { actor: n.id, town: n.town, imp: 5, wr: 0.4, data: { from, to: j.id, cost: j.entry_cost } });
  }

  /** 세계가 열리기 전에 저마다 맞는 일을 찾아 두었다: 첫날 온 마을이 한꺼번에 직업을 바꾸지 않게 (차린 돈은 그 마을 금고에 냈다) */
  function settleJobs(w) {
    for (const n of w.rng.shuffle(w.npcs.filter(isAdult))) {
      const j = uJob(n, w) > 0.5 ? betterJob(n, w) : null;
      if (j && n.gold >= j.entry_cost) { n.gold -= j.entry_cost; w.towns[n.town].treasury += j.entry_cost; setJob(n, j.id); if (n.dream && n.dream.job === j.id) n.dream = null; }
      n.job_cooldown = w.rng.randint(0, 240);
    }
  }

  function uWar(n, w) {
    if (!w.war.active || n.at_war || n.retired || n.ill || isElder(n) || isRuler(w, n)) return 0;
    // 마을마다 내보낼 수 있는 사람은 어른의 일부뿐이다 (전선이 밀리면 더 많이)
    const adults = w.alive().filter((m) => isAdult(m) && !m.retired).length, serving = w.alive().filter((m) => m.at_war).length;
    if (serving >= Math.ceil(adults * (w.war.front < 35 ? 0.15 : 0.08) * (0.6 + kingsMood(w).resolve * 0.9))) return 0; // 왕들이 용감하면 더 많이 불러 모은다
    let u = n.traits.bravery ** 2 * 0.25 * (w.war.front < 35 ? 1.6 : 1) * Math.max(0.15, 1 + mindOf(n, "war") / 70);
    if (n.flags.has("demon_grudge")) u += 0.4;
    if (n.spouse !== null) u *= 0.4;
    if (n.children.some((c) => !isAdult(w.npcs[c]) && w.npcs[c].alive)) u *= 0.3;
    if (JOBS[n.job].fighter) u *= 1.5;
    if (age(n) > 55) u *= 0.2;
    return u;
  }

  function uForage(n, w) {
    const kids = n.children.map((c) => w.npcs[c]).filter((k) => k.alive && !isAdult(k)).map((k) => k.hunger);
    const h = Math.max(n.hunger, ...kids, 0);
    return h < 2 ? 0 : 0.4 + h * 0.25;
  }
  function rForage(n, w) {
    gainExp(n, "nature", "forest");
    if (w.rng.next() < (w.season === "겨울" ? 0.4 : 0.75)) {
      n.hunger = Math.max(0, n.hunger - 3);
      for (const c of n.children) {
        const k = w.npcs[c];
        if (k.alive && !isAdult(k) && k.town === n.town) k.hunger = Math.max(0, k.hunger - 2);
      }
      if (w.rng.next() < 0.3) w.towns[n.town].food += 2;
    }
  }

  const ACTIONS = [
    { id: "work", label: "일하기", hint: "금화를 벌고, 농부라면 식량을 생산한다",
      u: (n, w) => 1 + n.traits.greed * 0.3 + (JOBS[n.job].food && w.foodPrice(w.towns[n.town]) >= 2 ? 0.5 : 0), run: rWork },
    { id: "heal", label: "치료받기", hint: "치유사에게 금화 3닢을 내고 체력을 회복한다",
      u: (n) => (n.ill && n.ill.id !== "cold" ? 1.2 : 0) + (n.health >= Math.min(7, healthCap(n) - 0.5) ? 0 : (healthCap(n) - n.health) * 0.3), run: rHeal },
    { id: "social", label: "사람들과 어울리기", hint: "우정과 사랑이 깊어지고, 소문을 주고받는다",
      u: (n, w) => (w.residents(n.town, true).length < 2 ? 0 : 0.5 + (1 - n.traits.greed) * 0.2 + (n.spouse === null && age(n) < 45 ? 0.2 : 0)), run: rSocial },
    { id: "help", label: "어려운 이웃 돕기", hint: "가난하거나 굶주린 이웃에게 금화를 건넨다",
      u: (n, w) => (n.gold < 15 || !needy(n, w).length ? 0 : Math.max(0, n.traits.kindness * 1.3 - n.traits.greed * 0.5 + 0.1 + mindOf(n, "trust") / 400)), run: rHelp },
    { id: "steal", label: "도둑질", hint: "들키면 감옥에 가고, 원한을 산다", u: uSteal, run: rSteal },
    { id: "revenge", label: "복수하기", hint: "원수를 습격한다. 반격당할 수도 있다", u: uRevenge, run: rRevenge },
    { id: "travel", label: "다른 마을로 이주", hint: "가족과 함께 다른 마을로 떠난다", u: uTravel, run: rTravel },
    { id: "job", label: "더 나은 직업 갖기", hint: "모은 금화로 새 일을 시작한다", u: uJob, run: rJob },
    { id: "war", label: "마왕군과의 전쟁에 참전", hint: "전선으로 떠나 몇 계절 동안 싸운다", u: uWar, run: (n, w) => enlist(n, w) },
    { id: "forage", label: "숲에서 음식 구하기", hint: "굶주림을 달랜다. 겨울엔 어렵다", u: uForage, run: rForage },
    { id: "rest", label: "쉬기", hint: "하루를 쉬며 체력을 조금 회복한다", u: () => 0.1, run: (n) => { n.health = Math.min(10, n.health + 0.5); } },
  ];
  const ACT = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
  /** 마탑에 사는 사람(탑주·수습 마법사, game.js가 정한다)은 다른 마을로 떠나거나 일을 바꾸지 않는다 */
  const towered = (n) => !!(n.towerLord || n.towerApprentice);
  /** 나라끼리 싸울 때 먼저 불려 가는 전투 마법사: 마을의 마법사 (탑주·수습은 탑을 지킨다) */
  const battleMage = (n) => n.job === "mage" && !n.towerLord && !n.towerApprentice;
  function available(n, w) { return ACTIONS.map((a) => ({ a, u: towered(n) && (a.id === "travel" || a.id === "job") ? 0 : a.u(n, w) })).filter((x) => x.u > 0); }
  /** 꿈은 하루하루의 선택을 기울인다: 부자가 되고 싶은 사람은 더 일하고, 이름을 떨치고 싶은 사람은 전쟁에 끌린다 */
  function dreamBias(n, a, w) { const d = n.dream && DREAMS[n.dream.id], b = d && d.bias ? d.bias[a.id] : undefined; return b === undefined ? 1 : typeof b === "function" ? b(n, w) : b; }
  function choose(n, w) { const opts = available(n, w); return w.rng.choices(opts.map((x) => x.a), opts.map((x) => (x.u * dreamBias(n, x.a, w)) ** 2)); }
  /** 플레이어는 이 이주 행동만 목적지를 고를 수 있다 */
  function playerTravel(n, w, destId) { rTravel(n, w, destId); }

  // ================================================================ 하루의 흐름
  function playerNeedsChoice(w) {
    const p = w.player;
    return !!(p && p.alive && isAdult(p) && !p.at_war && p.jail === 0 && w.autoDays <= 0 && !w.playerAction);
  }

  /* 하루는 06:00에 시작한다 (clock = 06:00부터 흐른 분).
   * beginDay: 날짜를 넘기고, 모든 주민에게 07:00~23:00 사이 행동 시각을 정해 준다.
   * actUntil: 시계가 그 시각을 지난 주민부터 차례로 행동한다 (그래서 플레이어가 그 자리에서 목격할 수 있다).
   * finishDay: 남은 주민이 행동하고, 먹고 늙고 태어나는 하루치 정리를 한다. */
  function beginDay(w) {
    w.day += 1;
    seasonal(w);
    warDay(w);
    worldEvents(w);
    emergeJobs(w);
    knowledgeBirth(w);
    experienceBirth(w);
    genesis(w);
    jobLife(w);
    raceLife(w);
    agriLife(w);
    townBuild(w);
    if (root.Game && root.Game.devDawn) root.Game.devDawn(w);   /* 마을 공사: 모금 · 일꾼 (docs/TOWN_GROWTH.md). 지켜보기만 하는 세계에서도 마을은 자란다 */
    roadLife(w);
    for (const n of w.npcs) if (n.estate !== undefined && w.day > n.estate) estate(w, n);   // 뒤를 이을 사람을 고르지 않은 플레이어의 유산
    leaseLife(w);
    debtLife(w);
    hireLife(w);
    unionLife(w);
    newWeather(w);
    calendarDay(w);
    w.appts = (w.appts || []).filter((p) => p.day >= w.day - 3); // 지난 약속은 사흘 뒤 지운다
    w.lifeDone = 0;
    const people = w.rng.shuffle(w.alive());
    w.queue = people.map((n) => [n.id, w.rng.randint(60, 1020)]).sort((a, b) => a[1] - b[1]);
    w.qi = 0;
    w.dayOpen = true;
  }
  function actOne(w, n) {
    if (!n.alive) return;
    n.age_days += 1;
    if (!n.grown && n.age_days >= adultAge(n.race) * DPY) comeOfAge(n, w);
    if (!isAdult(n)) return;
    if (n.at_war) { n.lastAct = "soldier"; soldierDay(n, w); return; }
    if (n.jail > 0) { n.lastAct = "jail"; if (n.jailServed !== w.day) n.jail -= 1; return; } // 플레이어가 '하루 보내기'로 이미 센 날은 다시 세지 않는다
    if (n.trip || n.away) { n.lastAct = n.trip ? "trip" : "visit"; return; } // 길 위에 있거나 다른 마을에 다니러 간 사람은 그날 다른 일을 하지 않는다
    if (n.controller === "player") {
      // 플레이어는 직접 움직인다. '성격대로 맡기기' 중일 때만 성격에 따라 행동한다.
      if (w.autoDays > 0) { w.autoDays -= 1; choose(n, w).run(n, w); }
      return;
    }
    const act = choose(n, w);
    n.lastAct = act.id; // 신문의 '관심 인물' 일기에 쓰인다
    dayOf(n, w).intent = act.id;
    if (act.id === "work") return; // 일은 삶의 층에서 시간마다 하고, 하루 끝에 일한 만큼 정산한다
    act.run(n, w);
  }
  function actUntil(w, minute) {
    while (w.qi < w.queue.length && w.queue[w.qi][1] <= minute) actOne(w, w.npcs[w.queue[w.qi++][0]]);
  }
  function finishDay(w) {
    actUntil(w, Infinity);
    lifeUntil(w, 1440);
    settleWork(w);
    fieldDay(w);
    outsideDay(w);
    rentDay(w); roomDay(w); innDay(w);
    priceDay(w);
    speculateDay(w);
    stockDecay(w);
    shortDay(w);
    riteDay(w);
    taleDay(w);
    mindDay(w);
    upkeep(w);
    lifeCourse(w);
    coupleDay(w);
    influenceDay(w);
    w.dayOpen = false;
    w.clock = 0;
  }
  /** 하루를 통째로 진행 (관찰자 모드, 자동 진행) */
  function step(w) {
    if (!w.dayOpen) beginDay(w);
    finishDay(w);
  }
  /** 실시간 진행: mins분만큼 시계를 돌린다. 06:00을 지나면 새 날이 시작된다. 넘어간 날 수를 돌려준다. */
  function advance(w, mins) {
    let rolled = 0;
    while (mins > 0) {
      if (!w.dayOpen) beginDay(w);
      const d = Math.min(mins, 1440 - w.clock);
      w.clock += d; mins -= d;
      actUntil(w, w.clock);
      lifeUntil(w, w.clock);
      if (w.clock >= 1440) {
        finishDay(w);
        rolled++;
        beginDay(w);
        if (w.onDawn) w.onDawn();
      }
    }
    return rolled;
  }

  function seasonal(w) {
    if (w.day % DPY === 30 && w.rng.next() < 0.25) {
      w.droughtUntil = w.day + 60;
      w.record("drought", "큰 가뭄이 들어 여름과 가을의 수확이 크게 줄 것이다", { imp: 7 });
    }
    const towns = Object.values(w.towns).filter((t) => !t.fallen);
    const pops = Object.fromEntries(towns.map((t) => [t.id, Math.max(1, w.residents(t.id).length)]));
    const avg = towns.reduce((s, t) => s + t.food, 0) / Object.values(pops).reduce((s, x) => s + x, 0);
    for (const t of towns) t.food += (avg * pops[t.id] - t.food) * 0.02;
    granaries(w, towns, pops);
  }

  /* 흉년 대비. 겨울(수확 0.2)과 봄을 넘기지 못하고 곳간이 비는 일이 잦아서 세 가지 규칙을 둔다.
   *  비축: 가을에 남는 식량을 곳간(t.store)에 쌓는다. 곳간 것은 잘 상하지 않고, 마을 식량이 바닥나면 푼다.
   *  대비: 여름·가을에 겨울을 날 양이 모자라 보이면(t.worry) 농사로 옮기는 사람이 는다 (betterJob).
   *  지원: 굶는 마을이 생기면 여유 있는 마을이 식량을 보낸다. 같은 나라가 먼저 나선다. */
  const FOOD = { keep: 15, winter: 40, low: 4, refill: 8, hungry: 3, spare: 15 }; // 한 사람당 식량(일)
  function granaries(w, towns, pops) {
    const T = (t) => w.towns[t.id].name;
    for (const t of towns) {
      const pop = pops[t.id];
      t.store = (t.store || 0) * 0.9995;
      if (w.season === "가을" && t.food > pop * FOOD.keep) { const k = (t.food - pop * FOOD.keep) * 0.05; t.food -= k; t.store += k; }
      if (t.food < pop * FOOD.low && t.store >= 1) {
        const k = Math.min(t.store, pop * FOOD.refill - t.food);
        t.store -= k; t.food += k;
        if (!t.storeOpen) { t.storeOpen = true; w.record("granary_open", `${T(t)}에서 곳간을 열어 가을에 비축해 둔 식량을 풀었다`, { town: t.id, imp: 4, wr: 0.2, data: { food: Math.round(k) } }); }
      } else if (t.food > pop * FOOD.refill * 1.5) t.storeOpen = false;
      const worry = (w.season === "여름" || w.season === "가을") && t.food + t.store < pop * FOOD.winter;
      if (worry && !t.worry) w.record("food_worry", `${T(t)} 사람들이 겨울 양식을 걱정하기 시작했다. 밭으로 나가는 사람이 늘 것이다`, { town: t.id, imp: 2, wr: 0.1 });
      t.worry = worry;
    }
    for (const t of towns) {
      if (t.food + t.store >= pops[t.id] * FOOD.hungry || w.day - (t.aidDay ?? -99) < 10) continue;
      const donors = towns.filter((d) => d !== t && d.food > pops[d.id] * FOOD.spare)
        .sort((a, b) => (b.nation === t.nation) - (a.nation === t.nation) || (b.food / pops[b.id]) - (a.food / pops[a.id]));
      const d = donors[0];
      if (!d) continue;
      const k = Math.min((d.food - pops[d.id] * FOOD.spare) * 0.25, pops[t.id] * FOOD.refill - t.food);
      if (k < 1) continue;
      d.food -= k; t.food += k; t.aidDay = w.day;
      const same = d.nation === t.nation;
      w.record("food_aid", `굶주리는 ${T(t)}에 ${T(d)}에서 식량 ${Math.round(k)}을 실어 보냈다${same ? "" : `. ${nameOfNation(w, d.nation)}의 호의다`}`, { town: t.id, imp: same ? 4 : 5, wr: same ? 0.2 : 0.4, data: { from: d.id, to: t.id, food: Math.round(k) } });
    }
  }

  /* 끼니와 곳간 (docs/ECONOMY.md 4-3, 지시서 022).
   *  곳간(town.food)의 한 단위 = 곡식(밀) 한 몫, 끼니 하나 = 1/3. 집밥 값 = 곡식 부르는 값(t.ask.wheat) / 3.
   *  끼니마다 가방 먹을거리 → 집밥 → 가게 빵 → 주점 밥(그날 일한 요리사가 있을 때) 가운데 값과 쓸 돈으로 고른다.
   *  쓸 돈 = 가진 돈 − 사흘 끼니 값(025 전까지). 모자라면 아침 → 점심 차례로 거르고, 저녁은 돈이 있으면 먹는다.
   *  집밥 값은 곳간 주머니(t.granPot)에 모였다가 하루 끝에 그날 공동 밭 · 우리에서 일한 농부 · 목동에게 일한 만큼 나뉜다. */
  const GRAIN = "wheat", BAG_FULL = 60, FEED = { needs: { wheat: 1 } }, MEAL_SLOT = (h) => (h < 10 ? "B" : h < 15 ? "L" : "D");
  const mealPrice = (w, t) => Math.max(0.25, Math.round(askOf(w, t, GRAIN) / 3 * 100) / 100);
  const granPay = (t, g) => { t.granPot = (t.granPot || 0) + g; };
  const cookOf = (w, town, not) => w.residents(town, true).find((m) => m.job === "cook" && m !== not && m.today && m.today.day === w.day && m.today.worked > 0) || null;
  /** 주점 밥 한 그릇 내기: 손님이 내든(외상 · 그냥 주기 포함) 곳간 곡식 한 끼를 쓰고, 그 곡식 값은 요리사가 곳간 주머니에 낸다. 반환은 payOrCredit과 같다 */
  function tavernServe(w, cook, client, price) {
    const t = w.towns[cook.town]; if (!t || t.food < 1 / 3) return "refuse";
    const r = payOrCredit(w, cook, client, price, true); if (r === "refuse") return r;
    const c = Math.min(Math.max(0, cook.gold || 0), mealPrice(w, t)); t.food -= 1 / 3; if (cook.controller === "player") cook.till[cook.town] = Math.max(0, ((cook.till || (cook.till = {}))[cook.town] || 0) - c); else cook.gold -= c; granPay(t, c);
    return r;
  }
  function tavernOffer(w, town, n) { const t = w.towns[town], cook = t && t.food >= 1 / 3 && cookOf(w, town, n); return cook ? { cook, price: tavernMealPrice(w, t, cook) } : null; }
  /* 주점 밥 (docs/ECONOMY.md 9 다): 곳간 곡식 한 끼(1/3)를 쓰고, 값은 그 재료비에 요리사 몫(욕심에 따라 1.3~1.8배, 적어도 1닢 더)을 얹는다. 밀이 오르면 밥값도 오른다 */
  const tavernMealPrice = (w, t, cook) => { const c = mealPrice(w, t), g = ((cook && cook.traits) || {}).greed ?? 0.5; return Math.max(1, Math.round(Math.max(c + 1, c * (1.3 + g * 0.5)))); };
  const mealSpend = (w, n) => Math.max(0, (n.gold || 0) - 4 * mealPrice(w, w.towns[n.town]));   // 아침 · 점심은 저녁 네 끼 값을 남기고 (025)
  const hungerAfter = (h, k) => (k >= 3 ? Math.max(0, h - 2) : k === 2 ? Math.max(0, h - 1) : k === 1 ? h : h + 1);
  /** 플레이어가 손으로 먹은 끼니를 센다 (game.js 먹기 · 주점 · 초대 밥) */
  function ateMeal(w, n, h) { const d = dayOf(n, w), k = MEAL_SLOT(h); if (d.ate[k]) return false; d.ate[k] = true; d.meals = (d.meals || 0) + 1; return true; }
  /** 밀술 한 잔: 여윳돈이 있을 때 하루 한 번. 마을에 술이 없으면 '못 산 것'으로 남아 값이 오르고 짐꾼이 실어 온다 */
  function drinkAle(w, n, t) {
    const d = dayOf(n, w); if (!t || d.ale || n.controller === "player" || !isAdult(n) || spareOf(w, n) < stockPrice(w, t, "ale")) return false;
    d.ale = true;
    if (!((t.stock || {}).ale > 0)) { t.missed = t.missed || {}; t.missed.ale = (t.missed.ale || 0) + 1; return false; }
    const v = buyGoods(w, t, "ale", n); if (v) spent(w, n, v);
    return !!v;
  }
  /** 술독에 채워 둘 병 수: 평소 두 병, 닷새 안에 잔치나 혼례가 있으면 어른 셋에 한 병, 술이 모자란 다른 마을이 있으면 실어 보낼 여섯 병을 더 */
  function brewCap(w, t) {
    if (!t) return 2;
    const feast = 15 - dayInSeason(w), soon = (feast >= 0 && feast <= 5) || (w.rites || []).some((R) => R.kind === "wedding" && R.state === "planned" && R.town === t.id && R.day - w.day <= 5);
    return (soon ? Math.max(2, Math.ceil(w.residents(t.id, true).filter(isAdult).length / 3)) : 2) + (Object.values(w.towns).some((x) => x !== t && !x.fallen && (x.short || {}).ale > 0) ? Math.ceil(stockWant(w, t)) + 4 : 0);
  }
  /* 부자의 저녁 (docs/ECONOMY.md 13-2): 요리 = 사람이 지은 먹을거리(업무가 내놓거나 솥에 더 넣어 나온 것). 빵은 끼니 칸이 따로 있다 */
  const isDish = (id) => { const it = itemOf(id) || {}; return id !== "bread" && !!it.food && !it.flop && CONTENT.works.some((x) => (x.gives || {})[id] || Object.values(x.mix || {}).some((v) => v === id || v.early === id || v.late === id)); };
  /** 사다가 집에서 해 먹는 날것: 빨리 상하는 먹을거리 가운데 요리가 아닌 것 (달걀 · 우유 · 고기 · 물고기) */
  const isFresh = (id) => id !== "bread" && rotRate(id) > 0.1 && !isDish(id);
  /** 저녁 한 상에 낼 마음: 그날 쓸 돈에, 모아 둔 돈의 2~8푼(욕심이 많으면 덜, 기분이 좋으면 더) */
  const treatOf = (w, n) => spareOf(w, n) + Math.max(0, (n.gold || 0) - keepOf(w, n)) * (0.02 + 0.06 * (1 - (n.traits.greed ?? 0.5))) * (0.5 + (n.mood ?? 0.6));
  /** 흥정: 손님이 있는 일에서 형편이 넉넉한 손님에게 욕심만큼 더 받는 몫 (docs/ECONOMY.md 16) */
  const haggle = (w, by, who) => (by.controller === "player" ? 0 : Math.round(treatOf(w, who) * (by.traits.greed ?? 0.5) * 0.7));
  /** 주점에서 요리로 저녁을 먹는다: 낼 마음 안에서 가장 좋은 것. 낼 마음은 있는데 없으면 '못 산 것'으로 남아 요리사에게 들린다 */
  function fineDinner(w, n, t) {
    const can = Math.min(n.gold || 0, mealPrice(w, t) + treatOf(w, n)), buy = (id) => isDish(id) && stockPrice(w, t, id) <= can, st = Object.keys(t.stock || {}).filter(buy);
    if (!st.length) {
      const wish = worksOf("cook").flatMap((x) => Object.keys(x.gives || {})).filter((id) => !((t.stock || {})[id] > 0) && buy(id));
      if (wish.length) { const id = wish.find((x) => tasty(n, x)) || w.rng.choice(wish); t.missed = t.missed || {}; t.missed[id] = (t.missed[id] || 0) + 1; }   /* 좋아하는 것부터 찾는다 */
      return false;
    }
    /* 요리사는 손님을 보고 상을 차린다: 낼 마음이 부르는 값보다 크면 욕심만큼 더 받는다 (그 몫은 그날 일한 요리사에게) */
    const id = maxBy(st, (x) => itemVal(x) * (tasty(n, x) ? 1.6 : 1)), ask = stockPrice(w, t, id), cook = cookOf(w, n.town, n), more = cook ? Math.round((can - ask) * (cook.traits.greed ?? 0.5) * 0.7) : 0, v = ask + more;
    n.gold -= v; spent(w, n, Math.max(0, v - mealPrice(w, t))); stockTake(t, id); stockSold(t, id); paySale(w, t, id, ask, n); gotPaid(w, cook, more); lift(n, tasty(n, id) ? 0.18 : 0.1);
    if (w.rng.next() < 0.5) drinkAle(w, n, t);
    return true;
  }
  /** 밥값이 없는 사람에게 한 끼를 내주는 이웃 (13-1): 제 아홉 끼 값이 있는 사람 가운데 가장 가까운 사람에게 청하고, 들어줄지는 성품과 사이에 달렸다 */
  function neighborMeal(w, n, c) {
    const rs = w.residents(n.town, true).filter((m) => m !== n && isAdult(m) && m.controller !== "player" && !(m.jail > 0) && (m.gold || 0) >= c * 9); if (!rs.length) return false;
    const r = maxBy(rs, (m) => opinion(m, n.id) + lean(m, n) + (m.traits.kindness || 0) * 30);
    if (w.rng.next() >= (r.traits.kindness || 0) * 0.6 + (opinion(r, n.id) + lean(r, n)) / 200) return false;
    r.gold -= c; n.gold += c; adjust(n, r.id, 2);
    if (w.day - (n.fedDay ?? -99) > 30) { n.fedDay = w.day; w.record("help", `${jo(r.name, "이/가")} 배를 곯던 ${n.name}에게 밥을 나눠 주었다`, { actor: r.id, target: n.id, town: n.town, imp: 1, sent: 4, wr: 0.05 }); }
    return true;
  }
  /** 시장에서 가장 싼 날것 (k개 넘게 있는 것): 집에서 해 먹는 달걀 · 우유 · 고기 */
  const cheapFresh = (w, t, k) => Object.keys(t.stock || {}).filter((id) => isFresh(id) && t.stock[id] >= k).map((id) => ({ id, price: stockPrice(w, t, id) })).sort((a, b) => a.price - b.price)[0];
  function eatMeal(w, n, h, place, k = MEAL_SLOT(h)) {   /* k: 어느 끼니인가. 사람마다 아침이 다르다 */
    const d = dayOf(n, w); if (d.ate[k]) return false;
    d.ate[k] = true;
    const ok = () => { d.meals = (d.meals || 0) + 1; return true; };
    const t = w.towns[n.town], npc = n.controller !== "player";
    if (t && npc && k === "D" && place === "tavern" && fineDinner(w, n, t)) return ok();
    if (useOwn(w, n, "meal")) return ok();
    if (!t) return false;
    const opts = [];
    if (t.food >= 1 / 3) opts.push({ kind: "home", price: mealPrice(w, t) });
    for (const id of Object.keys(t.stock || {})) if (id === "bread" || isFresh(id)) opts.push({ kind: "buy", id, price: stockPrice(w, t, id) });   // 빵이나, 시장에서 사다 집에서 해 먹는 달걀 · 우유 · 고기 (14-3)
    const cook = place === "tavern" && t.food >= 1 / 3 && cookOf(w, n.town, n); if (cook) opts.push({ kind: "tavern", price: tavernMealPrice(w, t, cook), cook });
    if (!opts.length) return false;
    let budget = k === "D" ? n.gold || 0 : mealSpend(w, n);
    let fit = opts.filter((o) => o.price <= budget);
    if (!fit.length && k === "D" && isAdult(n) && n.controller !== "player") { const c = Math.min(...opts.map((o) => o.price)); if (supportFor(w, n, c)) { budget = n.gold; fit = opts.filter((o) => o.price <= budget); } }   // 일을 놓은 노인 · 가난한 식구는 식구가 저녁값을 댄다
    if (!fit.length) {   // 024: 저녁을 살 돈이 없으면 주점 요리사가 외상 · 그냥 주기도 한다
      const tv = k === "D" && opts.find((o) => o.kind === "tavern");
      if (tv && n.controller !== "player" && ["free", "credit"].includes(tavernServe(w, tv.cook, n, tv.price))) return ok();
      const raw = t.food < 1 / 3 && cheapFresh(w, t, 1), c = raw ? raw.price : mealPrice(w, t);   // 곳간이 비었으면 시장에서 상해 가는 달걀 · 우유로 (14-3)
      if (!npc || !isAdult(n) || (t.food < 1 / 3 && !raw) || (n.gold || 0) >= c || (k !== "D" && n.hunger < 2)) return false;
      if (raw) stockTake(t, raw.id); else t.food -= 1 / 3;   // 먹을 것은 있는데 돈이 없다 (13-1): 이웃이 값을 내주거나, 먹고 이튿날 밭일 한 시간으로 갚는다
      if (neighborMeal(w, n, c)) { n.gold -= c; if (raw) { stockSold(t, raw.id); paySale(w, t, raw.id, c, n); } else granPay(t, c); } else n.owe = Math.min(12, (n.owe || 0) + 1);
      return ok();
    }
    /* 가장 싼 끼니가 기본. 쓸 돈(025 예산)이 남으면 그 안에서 더 나은 끼니(빵 · 주점 밥)를 고른다: 돈 있는 사람은 사 먹는다 (9, 돈이 돈다) */
    const cheap = fit.reduce((a, b) => (b.price < a.price ? b : a)), extra = npc ? spareOf(w, n) : 0;
    const rank = (o) => (o.kind === "tavern" ? 99 : o.id ? itemVal(o.id) + (tasty(n, o.id) ? 100 : 0) : 0);   /* 형편이 닿으면 좋아하는 것 */
    const o = fit.filter((x) => x.price - cheap.price <= extra).reduce((a, b) => (rank(b) > rank(a) ? b : a), cheap);
    if (npc) { const wish = Object.keys(SOURCES).filter((id) => isFresh(id) && !((t.stock || {})[id] > 0) && itemVal(id) > rank(o) && stockPrice(w, t, id) - cheap.price <= extra); if (wish.length) { const id = w.rng.choice(wish); t.missed = t.missed || {}; t.missed[id] = (t.missed[id] || 0) + 1; } }   // 살 마음은 있는데 없는 것 (14-2)
    if (o !== cheap) spent(w, n, o.price - cheap.price);
    if (!npc) { o.price = Math.min(Math.max(1, Math.round(o.price)), n.gold); n.supper = o.price; }   /* 자는 사이 치른 저녁값: 일어나서 알려 준다 (game.js sleep) */
    n.gold -= o.price;
    if (o.kind === "home") { t.food -= 1 / 3; granPay(t, o.price); }
    else if (o.id) { stockTake(t, o.id); stockSold(t, o.id); paySale(w, t, o.id, o.price, n); if (tasty(n, o.id)) lift(n, 0.08); }
    else { n.gold += o.price; tavernServe(w, o.cook, n, o.price); }   // 주점 밥: 곡식 값은 곳간 주머니(농부)로, 나머지가 요리사 몫
    if (o.kind === "tavern" && w.rng.next() < 0.5) drinkAle(w, n, t);   // 저녁 끝에 밀술 한 잔
    return ok();
  }
  /** 하루 끝: 곳간 주머니를 공동 밭 · 우리에서 일한 농부 · 목동에게(그런 사람이 없으면 제 밭에서 일한 사람에게, 16장), 곳간이 줄면 곡식 값이 오르고 넘치면 내린다. 제 밭 곡식은 농부가 가게에 넘긴다 */
  function granaryDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const farm = w.residents(t.id, true).filter((m) => JOBS[m.job] && JOBS[m.job].food && m.jail === 0 && m.today && m.today.day === w.day && m.today.worked > 0), common = farm.filter((m) => (leaseOf(w, m) || {}).kind !== "plot"), work = common.length ? common : farm;
      const hrs = work.reduce((s, m) => s + m.today.worked, 0);
      for (const n of w.residents(t.id, true)) {   // 제 밭 · 빌린 밭 곡식: 사흘 먹을 것만 남기고 곳간에 넘긴다. 값은 곳간 주머니에서, 있는 만큼만
        const g = (n.inv && n.inv[GRAIN]) || 0, p = stockSellPrice(w, t, GRAIN); if (g <= 3 || n.controller === "player") continue;
        const k = Math.min(Math.floor(g - 3), Math.floor((t.granPot || 0) / p)); if (k <= 0) continue;
        invTake(n, GRAIN, k); t.food += k; t.granPot -= k * p; gotPaid(w, n, k * p); stockSold(t, GRAIN, k);
      }
      for (const n of w.residents(t.id, true)) { const g = (n.inv && n.inv[GRAIN]) || 0; if (g > 30 && n.controller !== "player") invTake(n, GRAIN, Math.ceil((g - 30) * 0.02)); }   // 헛간에 쌓아 둔 곡식은 쥐 · 곰팡이로 줄어든다: 서른 섬 넘는 몫이 날마다 2푼
      if (t.granPot > 0 && hrs > 0) { for (const m of work) { const v = t.granPot * m.today.worked / hrs; if (m.controller === "player") handTo(w, m, v, { board: t.id, what: "곡식 판 돈" }); else gotPaid(w, m, v); } t.granPot = 0; }
      else if (t.granPot > 0 && !w.residents(t.id, true).some((m) => (JOBS[m.job] || {}).food && isAdult(m))) { t.treasury = (t.treasury || 0) + t.granPot; t.granPot = 0; }   // 농부가 없는 마을: 끼니값을 금고에 넣어 다른 마을 곡식을 사 온다 (16장)
      const adults = Math.max(1, w.residents(t.id, true).filter((m) => isAdult(m)).length);
      /* 밀 값은 남은 날 수로 부른다: 어른당 스무 날 치면 평소 값(처음 값과 같은 1.5배), 열흘 치면 그 두 배, 마흔 날 치면 절반. 하루 한 걸음(8%)씩 따라간다 (docs/ECONOMY.md 12) */
      const want = itemVal(GRAIN) * 1.5 * 20 * adults / Math.max(1, t.food + ((t.stock || {})[GRAIN] || 0)), ask = askOf(w, t, GRAIN);
      if (ask < want / (1 + PRICE_STEP)) movePrice(w, t, GRAIN, 1); else if (ask > want * (1 + PRICE_STEP)) movePrice(w, t, GRAIN, -1);
      if (t.food > adults * 60) t.food -= (t.food - adults * 60) * 0.01;   // 넘치는 곡식은 썩는다 (8 나)
      sowDay(w, t, adults);
      if (w.day % DPY === 0) seedGrain(w, t);
      if (t.food > adults * FOOD.spare) grainExport(w, t, adults);
      bagExport(w, t);
    }
  }
  /** 씨앗 몫: 봄 첫날 농부마다 다섯 섬(심는 만큼)을 떼어 밭에 뿌린다. 제 밭 농부는 제 가방에서, 공동 밭은 곳간에서 */
  function seedGrain(w, t) {
    let k = 0;
    for (const n of w.residents(t.id, true)) {
      if (!(JOBS[n.job] || {}).seasonal || !isAdult(n)) continue;
      const want = Math.round(5 * (t.sow ?? 1)), L = leaseOf(w, n), bag = L && L.kind === "plot" && L.owner === n.id ? Math.min(want, (n.inv || {})[GRAIN] || 0) : 0;
      if (bag) invTake(n, GRAIN, bag);
      const g = Math.min(want - bag, Math.max(0, t.food)); t.food -= g; k += bag + g;
    }
    return k;
  }
  /** 덜 심기 · 더 심기: 곳간이 40일 치를 넘고 밀 값이 바닥이면 농부들이 밭을 조금씩 묵히고(일곱 할까지), 20일 치 아래면 다시 늘린다(1.2배까지). 날마다 1푼씩 */
  function sowDay(w, t, adults) {
    const s0 = t.sow ?? 1, low = askOf(w, t, GRAIN) <= priceFloor(GRAIN) * 1.05;
    let s = s0;
    if (t.food > adults * 40 && low) s -= 0.01; else if (t.food < adults * 20) s += 0.01; else s += (1 - s) * 0.01;
    t.sow = clamp(s, 0.7, 1.2);
    if (s0 >= 0.85 && t.sow < 0.85) w.record("sow_less", `${t.name} 곳간이 넘치고 밀 가격이 떨어져 농부들이 밭 일부를 묵히기 시작했다`, { town: t.id, imp: 2, wr: 0.2 });
    if (s0 < 0.85 && t.sow >= 0.85) w.record("sow_more", `${t.name} 농부들이 묵혀 두던 밭을 다시 갈기 시작했다`, { town: t.id, imp: 2, wr: 0.2 });
  }
  /** 곳간이 넘치면(30일 치 위, 사흘 치도 없는 마을에는 15일 치 위) 모자란 마을(어른당 15일 치 아래)에 실어 가 그 마을 금고가 산다. 돈은 짐꾼 · 상인 1할, 나머지는 곳간 주머니(농부에게) */
  function grainExport(w, t, adults) {
    let left = adults * 2;
    const short = Object.values(w.towns).filter((x) => x !== t && !x.fallen).map((x) => ({ x, ad: Math.max(1, w.residents(x.id, true).filter(isAdult).length) })).filter((o) => o.x.food < o.ad * 15).sort((a, b) => a.x.food / a.ad - b.x.food / b.ad);
    for (const { x, ad } of short) {
      const hungry = x.food < ad * FOOD.hungry, room = Math.min(t.food - adults * (hungry ? FOOD.spare : 30), left); if (room < 1) continue;
      /* 값은 사는 마을 값. 굶는 마을이 돈이 모자라면 파는 마을 값(짐삯 2할)까지 깎아 준다 (17장) */
      const ask = stockPrice(w, x, GRAIN), want = Math.min(room, ad * 15 - x.food), cash = Math.max(0, x.treasury || 0), p = hungry ? clamp(cash / want, Math.min(ask, stockPrice(w, t, GRAIN) * 1.2), ask) : ask, k = Math.floor(Math.min(want, cash / p) + 1e-9); if (k < 1) continue;
      const v = k * p; x.treasury -= v; x.food += k; t.food -= k; left -= k;
      const car = w.residents(t.id, true).filter((m) => isAdult(m) && m.controller !== "player" && (hauler(m) === "goods" || m.job === "merchant")), cut = car.length ? v * 0.1 : 0;
      if (cut) gotPaid(w, w.rng.choice(car), cut); granPay(t, v - cut);
      if (w.rng.next() < 0.1) w.record("grain_trade", `${t.name}의 남는 곡식 ${k}섬이 ${x.name}에 팔려 갔다`, { town: t.id, imp: 1, wr: 0.1, data: { to: x.id, k, v: Math.round(v) } });
    }
  }
  /** 제 밭 곡식 실어 내기: 가방에 남는 곡식은 짐꾼 · 상인이 곳간이 25일 치 아래인 다른 마을에 실어 가 판다. 그 마을 금고가 사고, 값은 농부에게(짐삯 1할) */
  function bagExport(w, t) {
    const car = w.residents(t.id, true).filter((m) => isAdult(m) && m.controller !== "player" && (hauler(m) === "goods" || m.job === "merchant")); if (!car.length || !grainBags(w, t).length) return;
    let room = Math.max(4, w.residents(t.id, true).filter(isAdult).length * 2);
    for (const x of Object.values(w.towns)) {
      if (x === t || x.fallen || room < 1) continue;
      const ad = Math.max(1, w.residents(x.id, true).filter(isAdult).length), p = stockPrice(w, x, GRAIN), want = Math.floor(Math.min(room, ad * 25 - x.food, Math.max(0, x.treasury || 0) / p));
      if (want < 1) continue;
      const c = w.rng.choice(car), got = buyBagGrain(w, t, want, p * 0.9, (v) => { x.treasury -= v / 0.9; gotPaid(w, c, v / 9); });
      x.food += got; room -= got;
      if (got && w.rng.next() < 0.1) w.record("grain_trade", `${t.name} 농부들이 수확한 곡식 ${got}섬을 ${jo(c.name, "이/가")} ${x.name}에 실어 가 팔았다`, { actor: c.id, town: t.id, imp: 1, wr: 0.1, data: { to: x.id, k: got } });
    }
  }
  function upkeep(w) {
    for (const t of Object.values(w.towns)) t.food *= 0.998;
    for (const n of w.alive()) {
      if (n.at_war) n.hunger = 0;
      else if (n.outside) n.hunger += 1;
      else {   // 배고픔은 그날 먹은 끼니 수로 (지시서 022): 셋 −2 · 둘 −1 · 하나 그대로 · 없음 +1
        const town = w.towns[locOf(n)], d = dayOf(n, w);
        if (n.away && n.away.why === "refuge" && isAdult(n)) { const eat = Math.min(2, Math.floor(town.food * 3)); town.food -= eat / 3; d.meals = Math.max(d.meals || 0, eat); }   // 피난 온 사람은 그 마을 곳간이 두 끼를 먹인다
        else if (!isAdult(n)) {   // 아이: 곳간 밥이나 시장의 달걀 · 우유 가운데 그날 싼 것을 먹고, 부모 · 식구가 값을 낸다(못 내도 아이는 먹인다, 14-3)
          const g = mealPrice(w, town) * 3, r = cheapFresh(w, town, 3), raw = r && (town.food < 1 || r.price * 3 < g) ? r : null, c = raw ? raw.price * 3 : g;
          const giver = raw || town.food >= 1 ? null : maxBy(w.residents(n.town, true).filter((m) => m.controller !== "player" && ((m.inv || {})[GRAIN] || 0) >= 1), (m) => m.inv[GRAIN]);   // 곳간이 비었으면 밀이 가장 많은 이웃이 나눠 준다 (16장)
          if (raw || giver || town.food >= 1) {
            if (raw) stockTake(town, raw.id, 3); else if (giver) invTake(giver, GRAIN, 1); else town.food -= 1;
            if (supportFor(w, n, c) || n.gold >= c) { n.gold -= c; if (raw) { stockSold(town, raw.id, 3); paySale(w, town, raw.id, c, n); } else if (giver) gotPaid(w, giver, c); else granPay(town, c); }
            d.meals = 3; }
        } else if (n.controller === "player") {
          if (!d.ate.D) eatMeal(w, n, 19, "home");   // 저녁은 돈이 있으면 집에서 먹는다(주민과 같은 규칙). 아침 · 점심은 손으로
        } else if (n.trip || n.away || n.jail > 0) d.meals = Math.max(d.meals || 0, 2);   // 길 위 · 옥: 두 끼쯤은 얻어먹는다
        const k = d.meals || 0;
        n.hunger = hungerAfter(n.hunger, k);
        n.meals = [...(n.meals || []), k].slice(-7);   // 지난 이레 끼니 수 (tools/econ.js)
      }
      if (n.hunger >= 4) n.health -= 1;
      else if (n.health < healthCap(n) && n.hunger < 2 && !n.ill) n.health = Math.min(healthCap(n), n.health + 0.15);
      if (n.health <= 0) { w.die(n, "굶주림 끝에", { why: "starve", imp: n.controller === "player" ? 6 : 4 }); continue; }
      // 천수: 수명 가까이 가면 언제든 떠날 수 있다 (수명을 넘기면 하루하루가 덤)
      const lf = lifeFrac(n);
      if (lf >= 0.88 && w.rng.next() < (lf >= 1 ? 0.02 : 0.0012 * Math.exp((lf - 0.88) * 24) * (n.ill ? 2 : 1))) { w.die(n, "천수를 누리고", { why: "age", imp: 3 }); continue; }
      n.job_cooldown = Math.max(0, n.job_cooldown - 1);
      decayMemory(n, w);
      checkGoal(n, w);
      dreamDay(n, w);
    }
    treasuryDay(w);
    granaryDay(w);
    choresDay(w);
    setOut(w); homeDay(w);
    payDay(w); wageDay(w);
    wearDay(w);
    almsDay(w);
    births(w);
    immigration(w);
  }

  /** 옛이야기: 부모와 집안 어른은 아이에게, 스승은 견습생에게 제가 겪은 일을 들려준다(다정할수록 자주).
   *  들은 이야기(m.t)는 잊지 않고, 들으면 그 일을 한 사람을 보는 눈도 달라진다(remember). 정과 원한이 세대를 넘는 길 (DATA_ARCHITECTURE.md 9.4) */
  function taleDay(w) {
    for (const n of w.alive()) {
      const kid = !isAdult(n);
      if (kid ? n.age_days < 4 * DPY : !n.apprentice) continue;
      const olds = (kid ? n.parents.flatMap((q) => [q, ...w.npcs[q].parents]) : [n.apprentice.master]).map((q) => w.npcs[q]).filter((x) => x && x.alive && x.town === n.town && !x.at_war && !x.trip && !x.away);
      if (!olds.length) continue;
      const o = w.rng.choice(olds);
      if (w.rng.next() < 0.02 * o.traits.kindness) tellTale(w, o, n);
    }
  }
  function tellTale(w, o, n) {
    const kin = family(o).add(o.id);
    const m = maxBy(o.mem.filter((x) => { const e = w.events[x.e]; return e && !n.known.has(e.id) && w.day - e.day > 30 && e.imp >= 3 && (e.imp >= 5 || kin.has(e.actor) || kin.has(e.target)) && !e.secret && !(e.actor === o.id && e.sent < 0); }), (x) => w.events[x.e].imp * w.rng.next());   // 제 허물은 말하지 않는다
    if (!m || !w.remember(n, w.events[m.e], false, o.id)) return null;
    n.mem[n.mem.length - 1].t = 1;
    return w.events[m.e];
  }
  function decayMemory(n, w) {
    const keep = n.goal ? new Set([n.goal.origin, n.goal.vow]) : new Set();
    n.mem = n.mem.filter((m) => m.t || memS(w, m) > 0.1 || (w.events[m.e] && w.events[m.e].imp >= 7) || keep.has(m.e));
    if (w.day % 10 === 0) {
      const fam = family(n);
      for (const k of Object.keys(n.rel)) {
        const v = n.rel[k];
        if (fam.has(+k)) { const to = 100 - clash(n, w.npcs[+k]) * 100; if (v > to) n.rel[k] = v + (to - v) * 0.05; continue; }   /* 식구는 잊지 않지만, 성품이 다르면 천천히 서먹해진다 */
        n.rel[k] = v * (v > 0 ? 0.97 : 1 - 0.06 * n.traits.kindness);
      }
    }
  }

  /* ---------------------------------------------------------------- 생각 (docs/DIVERSITY.md 8장, 표는 content.js minds)
   * n.mind[갈래] = { s 쌓인 만큼(-100~100), on 굳은 쪽(-1 · 0 · 1), e 그 까닭이 된 사건 둘 }. 갈래: trust · love · war · crown:나라 · race:겨레
   * 겪은 일이 성격대로 쌓이고(ponder), 쌓이면 굳고(mindDay), 굳은 생각은 가까운 사람에게 옮는다(swayBy). 두 해면 절반이 잊힌다 */
  const MIND_ON = 40, MIND_OFF = 18;
  const mindDef = (k) => CONTENT.minds[k.split(":")[0]];
  const crownKey = (w, n) => "crown:" + ((w.towns[n.town] || {}).nation || "");
  /** 굳은 생각의 세기 (-100~100). 아직 굳지 않았으면 0 */
  const mindOf = (n, k) => { const m = n.mind && n.mind[k]; return m && m.on ? m.s : 0; };
  function mull(n, k, v, ev) {
    const D = mindDef(k); v *= D.lens(n.traits, v); if (Math.abs(v) < 0.2) return;
    const m = (n.mind = n.mind || {})[k] || (n.mind[k] = { s: 0, on: 0, e: [] });
    m.s = clamp(m.s + v, -100, 100);
    if (ev && Math.abs(v) >= 3 && v * m.s > 0) { m.e = [ev.id, ...(m.v === Math.sign(v) ? m.e : [])].slice(0, 2); m.v = Math.sign(v); }
  }
  /** 아는 일 하나가 생각에 쌓인다: 직접 겪으면 다, 식구가 겪으면 절반, 보거나 들은 일은 조금 */
  function ponder(w, n, ev, firsthand) {
    const { kind, actor, target, sent } = ev, me = target === n.id, did = actor === n.id;
    const near = me ? 1 : did || target === null ? 0 : family(n).has(target) ? 0.5 : firsthand ? 0.15 : 0.08;
    const why = kind === "death" && target !== null ? (w.npcs[target].death_why === "war" || w.npcs[target].death_why === "raid" ? "war_death" : null) : kind;
    if (why) for (const k of ["trust", "love", "war"]) {
      const f = CONTENT.minds[k].from[why]; if (!f || (k === "love" && !isAdult(n))) continue;
      const v = f.kin ? (did || me ? 0 : f.kin * (family(n).has(target) || n.lateSpouse === target ? 1 : opinion(n, target) >= 50 ? 0.5 : 0)) : f.both ? (me || did ? f.both : 0) : f.by ? (did ? f.by : 0) : (f.to || 0) * (k === "love" ? +me : near);
      if (v) mull(n, k, v, ev);
    }
    if (actor !== null && !did && sent && near && w.npcs[actor].race !== n.race) mull(n, "race:" + w.npcs[actor].race, clamp(sent * (sent < 0 ? 5 : 2), -20, 12) * near, ev);
  }
  const lentOut = (w, ev) => { const d = ev.data && (w.debts || []).find((x) => x.id === ev.data.debt); return d ? d.from : null; };
  /** 마을 · 나라가 함께 겪는 일, 그리고 떼인 돈 */
  function ponderAll(w, ev) {
    const lost = CONTENT.minds.trust.from[ev.kind], L = lost && lost.lent ? w.npcs[lentOut(w, ev)] : null; if (L && L.alive) mull(L, "trust", lost.lent, ev);
    const why = ev.kind === "death" && ev.target !== null && w.npcs[ev.target].death_why === "starve" ? "starve_death" : ev.kind;
    for (const k of ["war", "crown"]) {
      const f = CONTENT.minds[k].from[why]; if (!f || !(f.here || f.realm || f.all)) continue;
      const D = ev.data || {};
      for (const n of w.alive()) {
        const t = w.towns[n.town] || {}, v = f.here && n.town === ev.town ? f.here : f.all ? f.all : f.realm && (t.nation === D.a || t.nation === D.b) ? f.realm : 0;
        if (v && !(k === "crown" && ((w.nations || {})[t.nation] || {}).ruler === n.id)) mull(n, k === "crown" ? "crown:" + t.nation : k, v, ev);
      }
    }
  }
  const raceWord = (k, s) => { const r = (RACES[k.split(":")[1]] || {}).name || ""; return s.replace(/\{r\}/g, r).replace(/\{를\}/g, jo(r, "을/를")).replace(/\{는\}/g, jo(r, "은/는")).replace(/\{이랑\}/g, jo(r, "이랑/랑")); };
  /** 굳은 생각의 말들: { word, text, say, ask … } 가운데 하나 */
  const mindWord = (n, k, what, side) => { const D = mindDef(k)[(side || (n.mind[k] || {}).on) > 0 ? "up" : "down"], x = D[what]; return x === undefined ? null : Array.isArray(x) ? x.map((s) => raceWord(k, s)) : raceWord(k, x); };
  const mindsOf = (n) => Object.keys(n.mind || {}).filter((k) => n.mind[k].on).sort((a, b) => Math.abs(n.mind[b].s) - Math.abs(n.mind[a].s));
  /** 마음먹는다: 그 사람의 생애에 남는다 */
  function settleMind(w, n, k, side) {
    const m = n.mind[k], turned = m.was === -side; m.on = m.was = side; m.since = w.day;
    return w.record("mind", `${jo(n.name, "은/는")} ${turned ? "생각이 바뀌어 " : ""}${mindWord(n, k, "text", side)}`, { actor: n.id, town: n.town, imp: turned ? 3 : 2, wr: 0.03, data: { k, side, e: m.e } });
  }
  /** 이만큼 쌓였으면 어느 쪽으로 굳을까 */
  const mindSide = (m) => (Math.abs(m.s) >= MIND_ON ? Math.sign(m.s) : m.on && m.s * m.on >= MIND_OFF ? m.on : 0);
  function mindDay(w) {
    for (const n of w.alive()) {
      if (!n.mind) continue;
      for (const [k, m] of Object.entries(n.mind)) {
        if (w.day % 10 === 0) { m.s = Math.round(m.s * 0.9715 * 100) / 100; if (Math.abs(m.s) < 1.5) { delete n.mind[k]; continue; } }
        if (k.startsWith("crown:")) { const r = ((w.nations || {})[k.slice(6)] || {}).ruler; if (m.r !== undefined && m.r !== r) { m.s *= 0.4; m.on = 0; m.e = []; } m.r = r; }   /* 왕이 바뀌면 다시 지켜본다 */
        const side = mindSide(m); if (side === m.on) continue;
        if (!side) m.on = 0;
        else if (n.controller !== "player" && isAdult(n)) settleMind(w, n, k, side);   /* 플레이어는 벗이 물어 올 때 스스로 정한다 (story.js THREADS.mind) */
      }
    }
  }
  /** 첫날의 어른은 이미 살아온 세월이 있다: 오래 살았을수록 겪은 일이 많고, 무엇을 새겼는지는 성격이 가른다 */
  function pastMinds(w) {
    const R = w.rng, all = w.alive().filter(isAdult), races = [...new Set(all.map((n) => n.race))];
    for (const n of all) {
      const hurt = n.flags.has("veteran") || n.flags.has("widowed"), other = races.filter((r) => r !== n.race);
      for (let i = 0; i < 2; i++) {
        if (R.next() > 0.15 + lifeFrac(n) * 0.6 + (hurt && !i ? 0.5 : 0)) continue;
        const k = hurt && !i ? "war" : R.choices(["trust", "race", "love", "war"], [1, other.length ? 1 : 0, 0.5, 0.3]);
        mull(n, k === "race" ? "race:" + R.choice(other) : k, (k === "war" || R.next() < (k === "love" && n.spouse !== null ? 0.1 : 0.42) ? -1 : 1) * R.uniform(40, 80), null);
      }
      for (const m of Object.values(n.mind || {})) m.on = m.was = mindSide(m);
    }
  }
  /** 두 사람의 생각이 얼마나 같은가 (-2~2) */
  function agree(n, m) { let v = 0; for (const k of mindsOf(n)) { const o = m.mind && m.mind[k]; if (o && o.on) v += o.on === n.mind[k].on ? 1 : -1; } return clamp(v, -2, 2); }
  /** 이야기를 나누다 옮는다: 믿는 사람의 말일수록. 남의 말만으로는 굳지 않고, 제가 겪은 일이 보태져야 굳는다 */
  function swayBy(w, n, m) {
    const k = mindsOf(n).find((x) => x !== "race:" + m.race && (!x.startsWith("crown:") || x === crownKey(w, m))); if (!k || opinion(m, n.id) < 15) return;
    const to = n.mind[k].on * 25, x = (m.mind = m.mind || {})[k] || (m.mind[k] = { s: 0, on: 0, e: [] }); if ((to - x.s) * to > 0) x.s += (to - x.s) * 0.04 * (opinion(m, n.id) / 50);
  }
  /** 잘 모르는 사람에게는 겪어 온 생각이 먼저 나선다. 가까워질수록 그 사람만 본다 */
  function lean(n, m) {
    const k = 1 - Math.min(1, Math.abs(opinion(n, m.id)) / 40); return k ? k * ((n.race !== m.race ? mindOf(n, "race:" + m.race) * 0.3 : 0) + mindOf(n, "trust") * 0.12) : 0;
  }

  function checkGoal(n, w) {
    const g = n.goal;
    if (!g || g.type !== "revenge") return;
    const t = w.npcs[g.target];
    if (!t.alive) {
      n.goal = null;
      if (t.death_cause && !t.death_cause.includes(n.name))
        w.record("enemy_dead", `${n.name}의 원수 ${jo(t.name, "이/가")} 죽어, 복수는 영영 이룰 수 없게 되었다`, { actor: n.id, imp: 3, cause: g.vow, wr: 0 });
    } else if (opinion(n, t.id) > -25 || (opinion(n, t.id) > -80 && w.rng.next() < n.traits.kindness ** 2 * 0.01)) {
      n.goal = null;
      w.record("forgive", `${jo(n.name, "은/는")} 오랜 시간 끝에 ${jo(t.name, "을/를")} 용서했다`, { actor: n.id, target: t.id, town: n.town, imp: 5, sent: 3, cause: g.vow, wr: 0.2 });
    }
  }

  // ================================================================ 생애 주기: 병·다침·늙음·부양·유산·슬픔
  /* 사람은 가끔 앓고(겨울·굶주림·아이·늙은이일수록 잦다), 일하다 다치고, 늙으면 기력이 줄고 일을 놓는다.
   *  n.ill = { id, since, until, care }   앓는 동안 날마다 체력이 깎이고 쉬어야 한다. 의원·사제의 치료와 식구의 돌봄이 낫게 한다
   *  n.retired = 일을 놓은 날             늙은이는 일을 줄이다가 놓고, 형편이 어려우면 같은 마을의 식구가 밥값을 댄다
   *  n.grief = { of, until }               가족을 잃으면 한동안 기분이 가라앉고 일이 손에 안 잡힌다
   *  죽은 사람의 금화와 소지품은 배우자, 없으면 자녀에게 간다 (estate) */
  const ILLS = {
    cold: { name: "감기", sev: 0.25, days: [3, 6], death: "감기가 심해져" },
    fever: { name: "열병", sev: 0.8, days: [4, 9], death: "열병을 앓다가" },
    hurt: { name: "부상", sev: 0.45, days: [5, 12], death: "상처가 덧나", hurt: true },
    frail: { name: "노환", sev: 0.55, days: [6, 14], death: "노환으로" },
  };
  const illOf = (n) => (n.ill && ILLS[n.ill.id]) || null;
  const kinIn = (w, n) => [...family(n)].map((i) => w.npcs[i]).filter((m) => m && m.alive && m.town === n.town && !m.at_war && !m.trip && !m.away);
  function fallIll(w, n, id, why = "") {
    if (n.ill || !n.alive) return;
    const I = ILLS[id];
    n.ill = { id, since: w.day, until: w.day + w.rng.randint(I.days[0], I.days[1]), care: 0 };
    if (I.hurt) n.ill.part = /쇠|불|대장/.test(why) ? "hand" : /밭|걷|넘어/.test(why) ? "leg" : "arm";   // 다친 곳 (진료 화면에 그 부위가 나온다)
    if (id === "cold" && n.controller !== "player") return; // 고뿔은 소식거리가 아니다
    const text = I.hurt ? `${jo(n.name, "이/가")} ${why || "일하다"} 다쳐 한동안 쉬게 되었다` : `${jo(n.name, "이/가")} ${I.name}${jo(I.name, "으로/로").slice(I.name.length)} 앓아누웠다`;
    w.record("ill", text, { target: n.id, town: n.town, imp: 2, wr: 0.05, notify: kinIn(w, n).map((m) => m.id), data: { ill: id } });
  }
  /** 치료: 앓는 날이 줄어든다 (노환은 조금만) */
  function treat(w, n, days = 3) {
    if (!n.ill) return;
    n.ill.until = Math.max(w.day, n.ill.until - (n.ill.id === "frail" ? 1 : days));
    if (n.ill.until <= w.day && n.ill.id !== "frail") n.ill = null;
  }
  function lifeCourse(w) {
    const winter = w.season === "겨울";
    for (const n of w.alive()) {
      if (n.at_war) continue;
      const f = lifeFrac(n), kid = !isAdult(n), old = isElder(n);
      if (n.ill) {
        const I = illOf(n) || ILLS.cold;
        // 같은 마을의 식구가 곁을 지킨다
        const kin = kinIn(w, n).filter((m) => isAdult(m) && !m.ill);
        if (kin.length && w.rng.next() < 0.7) {
          const c = w.rng.choice(kin); n.ill.care = 1; adjust(n, c.id, 1);
          if (!n.ill.cared && I !== ILLS.cold && c.controller !== "player") { n.ill.cared = c.id; if (w.rng.next() < 0.5) w.record("care", `${jo(c.name, "이/가")} 앓아누운 ${jo(n.name, "을/를")} 간호했다`, { actor: c.id, target: n.id, town: n.town, imp: 1, sent: 2, wr: 0 }); }
        }
        n.health -= I.sev * (old ? 1 + (f - 0.75) * 4 : kid ? 1.1 : 0.8) * (n.ill.care ? 0.6 : 1) * (n.hunger >= 2 ? 1.5 : 1);
        n.ill.care = 0;
        if (n.health <= 0) { w.die(n, I.death, { why: "ill", imp: 3 }); continue; }
        if (w.day >= n.ill.until) n.ill = null;
      } else {
        const p = 0.0016 * (winter ? 2.5 : 1) * (kid ? 1.4 : 1) * (old ? 1 + (f - 0.75) * 14 : 1) * (n.hunger >= 2 ? 2 : 1);
        if (w.rng.next() < p) fallIll(w, n, old && w.rng.next() < 0.5 ? "frail" : w.rng.next() < 0.16 ? "fever" : "cold");
      }
      n.health = Math.min(n.health, healthCap(n));
      if (n.grief && w.day >= n.grief.until) n.grief = null;
      if (n.apprentice) { // 견습을 마친다 (스승이 떠나거나 죽어도 끝난다)
        const ms = w.npcs[n.apprentice.master], done = w.day >= n.apprentice.until, gone = !ms || !ms.alive || livesIn(ms) !== n.town;
        if (done || gone || n.job !== (ms && ms.job)) {
          if (done && !gone) { ms.stat.pupils = (ms.stat.pupils || 0) + 1; w.record("apprentice_done", `${jo(n.name, "이/가")} ${ms.name} 밑에서 견습을 마치고 어엿한 ${jo(JOBS[n.job].name, "이/가")} 되었다`, { actor: n.id, target: ms.id, town: n.town, imp: 2, sent: 2, wr: 0.1 }); }
          n.apprentice = null;
        }
      }
      if (n.controller === "player") n.mood = (n.mood ?? moodBase(n)) + (moodBase(n) - (n.mood ?? moodBase(n))) * 0.34;   /* 하룻밤 잔 만큼 제자리로 (주민은 liveHour에서 시간마다) */
      if (n.grief) n.mood = Math.min(n.mood ?? 0.6, 0.25 + 0.35 * (1 - (n.grief.until - w.day) / n.grief.len));
      if (!kid) {   /* 오래가는 그늘: 가난과 전쟁은 있는 동안, 사별은 두 해, 헤어짐은 한 해에 걸쳐 옅어진다. 한 철쯤에 걸쳐 스민다 */
        const late = n.spouse === null && n.lateSpouse != null && w.npcs[n.lateSpouse], ago = (d, len) => Math.max(0, 1 - (w.day - (d ?? -1e9)) / len);
        const dark = (strapped(w, n) ? 0.12 : 0) + (n.hunger >= 2 ? 0.1 : 0) + (w.war.active ? 0.1 * (1.1 - n.traits.bravery) : 0) + (late ? 0.18 * ago(late.death_day, DPY * 2) : 0) + (n.parted && n.spouse === null ? 0.15 * ago(n.parted.day, DPY) : 0);
        n.low = Math.round(((n.low || 0) + (dark - (n.low || 0)) * 0.06) * 1000) / 1000;
      }
      // 일을 놓는다: 늙어서 기력이 다하면 (모아 둔 것이 있거나 기댈 식구가 있으면 더 일찍)
      if (old && !n.retired && n.controller !== "player" && !n.role && f >= 0.8) {
        const kids = n.children.map((c) => w.npcs[c]).filter((c) => c.alive && isAdult(c) && c.town === n.town);
        const p = 0.004 + (f - 0.8) * 0.05 + (kids.length ? 0.004 : 0) + (n.gold > 80 ? 0.003 : 0) + (n.health < 6 ? 0.01 : 0);
        if (w.rng.next() < p) {
          n.retired = w.day;
          const heir = kids.find((c) => c.job === n.job), J = JOBS[n.job] || { name: "일" };
          w.record("retire", heir ? `${jo(n.name, "이/가")} 나이가 들어 ${J.name} 일을 ${heir.name}에게 맡기고 은퇴했다` : `${jo(n.name, "이/가")} 나이가 들어 ${J.name} 일에서 은퇴했다`,
            { actor: n.id, target: heir ? heir.id : null, town: n.town, imp: 2, wr: 0.1, data: { job: n.job, heir: heir ? heir.id : null } });
        }
      }
    }
  }
  /** 밥값을 못 내는 사람의 밥값을 같은 마을 식구가 댄다 (자녀 → 배우자 → 부모). 처음 늙은 부모를 모시게 되면 소식으로 */
  function supportFor(w, n, price) {
    const kin = kinIn(w, n).filter((m) => isAdult(m) && m.controller !== "player" && m.gold >= price * 4);
    if (!kin.length) return false;
    const p = kin.find((m) => n.children.includes(m.id)) || kin.find((m) => m.id === n.spouse) || kin[0];
    p.gold -= price; n.gold += price;
    if (n.retired && n.children.includes(p.id) && !n.flags.has("cared")) {
      n.flags.add("cared"); adjust(n, p.id, 5);
      w.record("support", `${jo(p.name, "이/가")} 은퇴한 ${n.name}의 생활비를 대며 모시기 시작했다`, { actor: p.id, target: n.id, town: n.town, imp: 2, sent: 3, wr: 0.1 });
    }
    return true;
  }
  /** 남긴 것: 빚부터 갚고, 금화와 소지품은 배우자에게, 없으면 자녀들이 나눠 갖는다. 이름난 음식도 잇는다. chosen은 플레이어가 뒤를 잇기로 고른 가족: 모두 그 사람에게 간다 */
  function estate(w, n, ev = null, chosen = null) {
    delete n.estate;
    const kids = n.children.map((c) => w.npcs[c]).filter((c) => c && c.alive), sp = w.npcs[n.spouse] && w.npcs[n.spouse].alive ? [w.npcs[n.spouse]] : [];
    const heirs = chosen ? [chosen] : sp.length ? sp : kids, grown = heirs.find(isAdult) || null;
    for (const d of lentBy(w, n)) passCredit(w, d, grown);
    settleDebts(w, n, grown); passDish(w, n, chosen, [...sp, ...kids]); packBag(n);
    const gold = Math.floor(n.gold || 0);
    if (!heirs.length) { const T = w.towns[n.town] || w.towns[n.home]; if (T && n.gold > 0) { T.treasury = (T.treasury || 0) + n.gold; n.gold = 0; } return; }   // 물려받을 사람이 없으면 금고로
    for (const h of heirs) { if (chosen) h.gold += n.gold; else handTo(w, h, n.gold / heirs.length, { board: h.town, what: "유산" }); }
    if (n.inv) { const h = heirs[0], bag = h.controller === "player" && h.ext ? h.ext.inv : (h.inv = h.inv || {}); for (const [id, k] of Object.entries(n.inv)) bag[id] = (bag[id] || 0) + k; n.inv = {}; }
    n.gold = 0;
    if (gold >= 5) w.record("estate", `${heirs.map((h) => h.name).join("·")}${jo(heirs[heirs.length - 1].name, "이/가").slice(heirs[heirs.length - 1].name.length)} ${jo(n.name, "이/가")} 남긴 금화 ${gold}닢을 물려받았다`,
      { actor: heirs[0].id, target: n.id, town: heirs[0].town, imp: 1, wr: 0, cause: ev ? ev.id : null, data: { gold, heirs: heirs.map((h) => h.id) } });
  }
  /** 플레이어로 살던 사람의 가방과 가게에 내놓은 물건을 유품으로 모은다 */
  function packBag(n) {
    const e = n.ext; if (!e) return;
    const inv = n.inv = n.inv || {}, put = (id, k) => { if (k > 0 && id !== "hand" && id !== "skill") inv[id] = (inv[id] || 0) + k; };
    for (const v of [...Object.values(n.till || {}), ...Object.values(n.box || {}).flatMap((b) => Object.values(b))]) n.gold += v;   /* 돈궤와 길드에 맡겨 둔 것도 남긴 것이다 */
    for (const k of Object.values(n.barn || {})) put(GRAIN, k); delete n.till; delete n.box; delete n.barn;
    for (const [id, k] of Object.entries(e.inv || {})) put(id, k);
    for (const s of Object.values(e.myShop || {})) { for (const [id, g] of Object.entries(s.items || {})) put(id, g.n); s.items = {}; }
    e.inv = {}; e.hot = [];
  }
  /** 이름난 음식: 뒤를 잇기로 한 사람, 아니면 같은 마을에서 같은 일을 하는 식구가 그 이름을 잇는다. 없으면 식구에게 손맛이 남아, 한 번만 잘 지어도 다시 이름난다 */
  function passDish(w, n, chosen, kin) {
    const g = n.sig; if (!g) return;
    const to = [chosen, ...kin].find((m) => m && !m.sig && (m === chosen || (m.job === n.job && m.town === n.town && isAdult(m))));
    if (to) { to.sig = { ...g, day: w.day }; delete n.sig; w.record("signature", `${jo(to.name, "이/가")} ${n.name}네 ${g.dish} 맛을 물려받았다`, { actor: to.id, target: n.id, town: to.town, imp: 3, wr: 0.3, data: { item: g.item, dish: g.dish } }); return; }
    const key = g.mat ? `${g.item}|${g.mat}` : g.item; for (const m of kin) if (!m.sig) { const d = (m.dish = m.dish || {}); d[key] = Math.max(d[key] || 0, SIG_N - 1); }
  }
  /** 뒤를 이을 수 있는 가족 (가까운 순, 살아 있는 사람) */
  function kinList(w, n) {
    const L = [], seen = new Set([n.id]), of = (ids, k) => ids.flatMap((i) => (w.npcs[i] ? w.npcs[i][k] : []));
    const add = (rel, ids) => { for (const i of ids) { const x = w.npcs[i]; if (x && x.alive && !seen.has(i)) { seen.add(i); L.push({ rel, x }); } } };
    add("자녀", n.children); add("배우자", [n.spouse]); add("손주", of(n.children, "children")); add("형제", of(n.parents, "children")); add("부모", n.parents);
    return L;
  }
  /** 떠난 플레이어가 남긴 것 (화면 · 기록에 쓴다) */
  function legacyOf(w, n) {
    const e = n.ext || {}, bag = new Set([...Object.keys(n.inv || {}), ...Object.keys(e.inv || {}).filter((id) => e.inv[id] > 0 && id !== "hand" && id !== "skill"), ...Object.values(e.myShop || {}).flatMap((s) => Object.keys(s.items || {}))]);
    const debt = debtsOf(w, n).reduce((s, d) => s + d.left, 0), works = Object.values(w.assets || {}).filter((a) => isWork(a) && (a.owner === n.id || a.lessor === n.id));
    return [n.gold >= 1 ? `금화 ${Math.floor(n.gold)}닢` : null, bag.size ? `물건 ${bag.size}가지` : null, n.home && w.towns[n.home] ? `${w.towns[n.home].name}의 집` : null, ...works.map((a) => LEASE_NAME[a.kind]), n.sig ? n.sig.dish : null, debt ? `빚 ${debt}닢` : null].filter(Boolean);
  }
  /** 플레이어가 떠난 이의 가족으로 이어 살 때: 남긴 것을 모두 잇고, 집안에 얽힌 정과 원한도 따라온다 */
  function inheritAs(w, dead, heir) {
    estate(w, dead, null, heir);
    for (const a of Object.values(w.assets || {})) {
      if (!isWork(a) || (a.owner !== dead.id && a.lessor !== dead.id)) continue;
      if (a.lessor === dead.id) { a.lessor = heir.id; continue; }   // 세를 놓은 땅은 세 받을 사람만 바뀐다
      const had = leaseOf(w, heir); a.owner = heir.id; if (a.pen) a.penOwner = heir.id; for (const x of (w.hires || []).filter((q) => q.asset === a.id)) x.boss = heir.id;
      w.record("lease_heir", `${jo(heir.name, "이/가")} ${dead.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 물려받았다`, { actor: heir.id, target: dead.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id } });
      if (a.lessor === null) continue;
      if (had || heir.town !== a.town) { if (!passLease(w, a, heir)) endLease(w, a, "맡을 수 없어"); }   // 빌린 일터는 제 마을에 하나뿐이다. 넘기면 웃돈은 상속자가 받는다
      else if (ownKind(heir.job) !== a.kind) a.pending = { from: dead.id, job: dead.job, by: w.day + 10 };
    }
    for (let i = 0; i < 3; i++) tellTale(w, dead, heir);   // 살아서 들려준 이야기 (이야기와 함께 정과 원한도 전해진다)
    const g = dead.goal; if (g && g.type === "revenge" && !heir.goal && w.npcs[g.target].alive && g.target !== heir.id) { heir.goal = { ...g }; heir.rel[g.target] = Math.min(heir.rel[g.target] || 0, dead.rel[g.target] || 0, -60); }
    const fam = family(heir); for (const x of w.alive()) { const op = x === heir || fam.has(x.id) ? 0 : opinion(x, dead.id); if (Math.abs(op) >= 40) adjust(x, heir.id, op * 0.4); }   // 떠난 이를 아끼거나 미워하던 사람은 그 집 사람도 그렇게 본다
  }
  /** 가족을 잃은 사람들: 배우자·자식을 잃은 슬픔이 가장 오래간다 */
  function mourn(w, n) {
    const mk = (m, len) => { if (!m || !m.alive) return; if (!m.grief || m.grief.until - w.day < len) m.grief = { of: n.id, until: w.day + len, len }; m.mood = Math.min(m.mood ?? 0.6, 0.25); };
    if (n.spouse !== null) mk(w.npcs[n.spouse], 45);
    for (const p of n.parents) mk(w.npcs[p], 40);
    for (const c of n.children) mk(w.npcs[c], 25);
  }

  /** 부모와 자식으로 잇는다: 혈통 · 외형 · 성격이 부모를 닮는다 */
  function takeAfter(c, ps) {
    const n = ps[0], m = ps[1] || n, g = (RACES[c.race] && RACES[c.race].traitsGenetic) ?? 0.6;
    c.parents = ps.map((p) => p.id);
    c.heritage = blendHeritage(n, m);      // 혈통은 부모의 평균
    c.look = inheritLook(c, n, m);         // 외형은 부모를 닮는다
    /* 성격은 하나하나 부모 한 사람에게서 오거나(조금 흔들려) 제 것이다. 평균을 내면 대를 이을수록 비슷해진다 */
    const R = new RNG(faceNo(c) * 31 + 7), one = () => (R.next() < 0.5 ? n : m), G = giftOf(c);
    for (const k of Object.keys(c.traits)) if (R.next() < g) c.traits[k] = clamp((one().traits[k] ?? c.traits[k]) + R.uniform(-0.15, 0.15), 0, 1);
    if (R.next() < 0.5) { const up = giftOf(one()).up; c.gift = { up, low: G.low === up ? G.up : G.low }; }
    c.taste = R.next() < 0.5 ? tasteOf(one()) : tasteOf(c);
    for (const p of ps) { p.children.push(c.id); p.rel[c.id] = 80; c.rel[p.id] = 80; }
  }

  function births(w) {
    const seen = new Set();
    for (const n of w.alive()) {
      if (n.spouse === null || seen.has(n.id) || !isAdult(n)) continue;
      const m = w.npcs[n.spouse];
      seen.add(n.id); seen.add(m.id);
      if (!m.alive || m.town !== n.town || n.at_war || m.at_war || age(n) > n.lifespan * 0.6 || age(m) > m.lifespan * 0.6
          || n.children.length >= 3 || w.rng.next() > 0.003) continue;
      // 서로 다른 종족 사이의 아이: 그 둘을 잇는 혼혈 종족이 정의돼 있으면 반쯤은 그 종족으로 태어난다
      const mix = n.race !== m.race ? CONTENT.races.find((r) => r.mix && r.mix.includes(n.race) && r.mix.includes(m.race)) : null;
      const race = mix && w.rng.next() < 0.5 ? mix.id : w.rng.choice([n.race, m.race]);
      const c = w.spawn(n.town, { race, job: w.rng.choice([n.job, m.job]), ageYears: 0 });
      c.age_days = 0; c.gold = 0;
      if (n.house) settleIn(w, c, n.house); // 부모 집에서 자란다
      takeAfter(c, [n, m]);
      if (mix && race === mix.id && !seenRace(w, mix.id)) { w.racesSeen.push(mix.id); w.record("race_born", `${jo(n.name, "과/와")} ${m.name} 사이에서 이 세계 최초의 ${jo(mix.name, "이/가")} 태어났다. ${mix.bornText || "사람들은 두 종족의 피를 이은 아이를 신기하게 바라보았다"}`, { actor: n.id, target: c.id, town: n.town, imp: 8, wr: 1, data: { species: mix.id, parents: [n.race, m.race] } }); }
      w.record("birth", `${jo(n.name, "과/와")} ${m.name} 부부 사이에 ${jo(c.name, "이/가")} 태어났다`, { actor: n.id, target: c.id, town: n.town, imp: n.controller === "player" || m.controller === "player" ? 5 : 3, wr: 0.4, notify: [m.id], data: { parents: [n.id, m.id], species: race } });
    }
  }

  /* ---------- 제자 들이기 · 등진 사람 (꿈 '제자 키우기' · '화해하기', docs/DIVERSITY.md 8장) */
  const PUPIL_DAYS = Math.round(DPY / 2);
  const pupilOf = (w, m) => w.npcs.find((x) => x.alive && x.apprentice && x.apprentice.master === m.id) || null;
  /** 이 사람 밑에서 배울 만한 사람: 아직 제 일터도 스승도 없는 젊은이 가운데, 그 일에 서툴거나 마음이 가는 사람 */
  const pupilsFor = (w, m) => w.residents(m.town, true).filter((x) => x !== m && isAdult(x) && x.controller !== "player" && lifeFrac(x) < 0.5 && !x.apprentice && !x.pioneer && !x.role && !x.title && !x.at_war && !x.trip && !x.away && !(x.jail > 0) && !x.towerLord && !x.towerApprentice && !leaseOf(w, x) && !hireOfHand(w, x.id) && opinion(x, m.id) >= -5
    && (x.job === m.job ? skillLv(x, (JOBS[m.job].teaches || [])[0]) < 3 : x.job !== "tailor" && leanTo(x, JOBS[m.job]) >= leanTo(x, JOBS[x.job]) * 0.8));
  function takePupil(w, m, x) {
    const from = x.job; if (from !== m.job) { setJob(x, m.job); x.job_cooldown = 240; }
    x.apprentice = { master: m.id, since: w.day, until: w.day + PUPIL_DAYS }; adjust(x, m.id, 10); adjust(m, x.id, 8); if (x.dream && x.dream.id === "shop") x.dream = null;
    return w.record("career", `${jo(x.name, "이/가")} ${m.name}의 제자로 들어가 ${JOBS[m.job].name} 일을 배우기 시작했다`, { actor: x.id, target: m.id, town: m.town, imp: 3, sent: 2, wr: 0.2, data: { from, to: m.job, via: "pupil" } });
  }
  /** 다시 지내고 싶은 등진 사람: 식구, 같은 마을, 덜 미워하는 쪽부터. 원수로 삼은 사람은 아니다 */
  function riftOf(w, n) {
    const kin = family(n), L = Object.keys(n.rel).map((k) => w.npcs[+k]).filter((x) => x && x.alive && isAdult(x) && n.rel[x.id] < -20 && !(n.goal && n.goal.target === x.id));
    return maxBy(L, (x) => (kin.has(x.id) ? 100 : 0) + (x.town === n.town ? 40 : 0) + opinion(n, x.id) + opinion(x, n.id) / 2) || null;
  }
  function comeOfAge(n, w) {
    n.grown = true; n.culture = w.towns[n.town] ? w.towns[n.town].nation : n.culture; // 자란 곳의 문화권
    /* 부모의 일을 이을까: 그 부모와 가까울수록, 그 일에 소질이 있을수록, 어려서 많이 거들었을수록. 야망이 크면 제 길을 찾는다 */
    const helped = (p) => (n.helped || {})[p.job] || 0, near = (p) => 0.15 + opinion(n, p.id) / 250 + (flair(n, jobDoms(JOBS[p.job])) - 1) * 0.5 + Math.min(0.3, helped(p) / 400) - (n.traits.ambition - 0.5) * 0.4;
    const pa = maxBy(n.parents.map((p) => w.npcs[p]).filter((p) => JOBS[p.job]), near);
    let how;
    if (pa && w.rng.next() < near(pa)) { setJob(n, pa.job); how = "부모의 일을 이어받아"; for (const k of JOBS[pa.job].teaches || []) addXp(n, k, helped(pa) * 0.25); }
    else {
      setJob(n, w.pickJob(w.towns[n.town], n)); how = "스스로 길을 정해";
      // 그 일을 깊이 익힌 장인이 마을에 있으면 그 밑에서 견습부터 (반년)
      const T0 = (JOBS[n.job].teaches || [])[0], master = T0 && w.residents(n.town, true).filter((m) => m !== n && m.job === n.job && isAdult(m) && !m.retired && m.controller !== "player" && skillLv(m, T0) >= 3).sort((a, b) => skillLv(b, T0) - skillLv(a, T0))[0];
      if (master) { n.apprentice = { master: master.id, since: w.day, until: w.day + PUPIL_DAYS }; adjust(n, master.id, 10); adjust(master, n.id, 8); how = `${master.name}의 밑에서 견습하며`; }
    }
    n.gold = w.rng.uniform(5, 15);
    let text = `${jo(n.name, "이/가")} 성인이 되어 ${how} ${jo(JOBS[n.job].name, "이/가")} 되었다`, imp = 3;
    if (n.goal && n.goal.type === "revenge" && w.npcs[n.goal.target].alive) {
      text += `. 어린 시절의 원수 ${jo(w.npcs[n.goal.target].name, "을/를")} 결코 잊지 않았다`;
      imp = 6;
    }
    if (n.house) settleIn(w, n, n.house); // 주인 없는 집이면 주인이 된다
    if (n.apprentice) text = `${jo(n.name, "이/가")} 성인이 되어 ${how} ${JOBS[n.job].name} 일을 배우기 시작했다`;
    w.record("adulthood", text, { actor: n.id, town: n.town, imp, cause: n.goal ? n.goal.vow : null, wr: 0.2, data: { job: n.job, inherited: how === "부모의 일을 이어받아", master: n.apprentice ? n.apprentice.master : null } });
  }

  function immigration(w) {
    const adults = w.alive().filter(isAdult).length;
    if (adults < w.initialPop * 0.85 && w.rng.next() < 0.06) {
      const town = w.rng.choice(Object.values(w.towns).filter((t) => !t.fallen));
      const n = w.spawn(town.id); outsideOf(w).gold -= n.gold;   // 바깥에서 가져온 돈
      w.record("arrival", `${RACES[n.race].name} ${JOBS[n.job].name} ${jo(n.name, "이/가")} ${town.name}에 정착했다`, { actor: n.id, town: town.id, imp: 2, wr: 0 });
    }
    // 비어 가는 마을: 빈집과 곳간을 보고 바깥에서 사람이 들어온다 (마을 하나가 통째로 비지 않게). 세상 어른이 처음만큼 있으면 세 명도 안 남은 마을에만 (15)
    for (const t of Object.values(w.towns)) {
      if (t.fallen || !t.start_pop) continue;
      const here = w.residents(t.id, true).length;
      if (here >= Math.max(3, adults < w.initialPop ? t.start_pop * 0.4 : 0) || (t.food + (t.store || 0)) < 20 || w.rng.next() > 0.05) continue;
      const n = w.spawn(t.id); outsideOf(w).gold -= n.gold;
      w.record("arrival", `빈집이 늘어 가던 ${t.name}에 ${RACES[n.race].name} ${JOBS[n.job].name} ${jo(n.name, "이/가")} 새로 자리를 잡았다`, { actor: n.id, town: t.id, imp: 2, wr: 0 });
    }
  }

  // ================================================================ 콘텐츠 맞추기
  /** 새로 더해진 마을에 사람을 채우고, 이름이 정해진 주민(CONTENT.npcs)을 세계에 들인다. 저장된 세계를 불러올 때도 불린다. */
  function syncContent(w, silent = false) {
    // 직업에 새 기술이 더해졌으면(콘텐츠 갱신) 그 직업 사람들도 익힌다
    for (const n of w.npcs) if (n.alive && isAdult(n)) for (const k of (JOBS[n.job] && JOBS[n.job].teaches) || []) if (!knows(n, k)) learn(n, k, "job");
    for (const t of Object.values(w.towns)) {
      if (t.seeded) continue;
      t.seeded = true;
      for (let i = 0; i < t.start_pop; i++) { const n = w.spawn(t.id); n.gold *= 3; if (isAdult(n)) pickDream(n, w, true); }   // 새로 생긴 마을의 처음 사람들도 (위와 같이)
      if (!silent) w.record("founding", `${nameOfNation(w, t.nation)}의 ${jo(t.name, "이/가")} 지도에 새로 나타났다. 먼 곳에서 사람들이 오가기 시작했다`, { town: t.id, imp: 7, wr: 0 });
    }
    const have = new Set(w.npcs.map((n) => n.preset).filter(Boolean));
    for (const d of CONTENT.npcs) {
      if (have.has(d.id) || !w.towns[d.town]) continue;
      const n = w.spawn(d.town, { race: d.race, job: d.job, ageYears: d.age || 30, name: d.name });
      n.preset = d.id; w.usedNames.add(d.name);
      if (d.traits) Object.assign(n.traits, d.traits);
      if (d.bio) n.bio = d.bio;
      if (d.gold !== undefined) n.gold = d.gold;
      if (d.dream && DREAMS[d.dream]) { const dd = DREAMS[d.dream]; n.dream = { id: d.dream, since: w.day, best: 0, ...(dd.init ? dd.init(n, w) : {}), ...(d.dreamData || {}) }; }
      else if (isAdult(n)) pickDream(n, w, true);
      if (!silent) w.record("arrival", `${RACES[n.race].name} ${JOBS[n.job].name} ${jo(n.name, "이/가")} ${w.towns[d.town].name}에 정착했다`, { actor: n.id, town: d.town, imp: 3, wr: 0.3 });
    }
  }

  // ================================================================ 혈통과 외형
  const lhash = (a, b, c = 0) => { let x = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return x / 4294967296; };
  const pickBy = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  /** 한 종족의 혈통. 혼혈 종족(mix)이면 두 종족 반씩 */
  function heritageOf(race) {
    const r = RACES[race];
    return r && r.mix ? Object.fromEntries(r.mix.map((x) => [x, 1 / r.mix.length])) : { [race]: 1 };
  }
  function blendHeritage(a, b) {
    const out = {};
    for (const p of [a, b]) for (const [k, v] of Object.entries(p.heritage || heritageOf(p.race))) out[k] = (out[k] || 0) + v / 2;
    for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 1024) / 1024;
    return out;
  }
  /** 종족 look에서 고른 외형. 생김새 번호(no)로 정하므로 같은 사람은 늘 같은 얼굴이다 (번호가 없던 옛 저장은 인물 번호로) */
  function makeLook(n, no) {
    const rl = (RACES[n.race] && RACES[n.race].look) || {}, D = CONTENT.lookDefaults, h = (k) => lhash((no ?? n.id) + 7, k, 3);
    return { ...(no === undefined ? {} : { no }), skin: pickBy(rl.skin || D.skin, h(1)), hair: pickBy(rl.hair || D.hair, h(2)), style: rl.curly ? "curly" : pickBy(D.styles, h(3)), eye: pickBy(rl.eyes || D.eyes, h(4)) };
  }
  /* 옷장 목록 (docs/UI_CHARACTER.md 6장): 자리(lookSlots)와 고를 거리(wardrobe). 새 옷은 content.js에 한 줄 */
  const raceLook = (race) => (RACES[race] && RACES[race].look) || {};
  /** 이 겨레가 쓸 수 있는 자리. need: 겨레 look에 그 특징이 있어야 ("ears:animal"처럼 값까지) */
  function lookSlotsFor(race) {
    const rl = raceLook(race);
    return CONTENT.lookSlots.filter((s) => { if (!s.need) return true; const [k, v] = s.need.split(":"); return v ? rl[k] === v : !!rl[k]; });
  }
  /** 한 자리의 고를 거리. 얻지 못한 것은 locked (from: start면 처음부터, job:x면 그 일을 하면, 그 밖은 이 세계 옷장 owned에 있으면).
   * owned는 세계에 묶인 옷장(Game.closetIds)이다. 사람이 아니라 세계가 들고 있어 다른 세계로 새지 않는다 */
  function wardrobeFor(slot, n, owned) {
    const has = (it) => !it.from || it.from === "start" || (owned || []).includes(it.id) || (n && it.from === "job:" + n.job);
    return CONTENT.wardrobe.filter((it) => it.slot === slot && (!it.race || it.race.includes(n && n.race))).map((it) => ({ ...it, locked: !has(it) }));
  }
  /** 저장에 든 id가 목록에 있는가 (목록에서 빠진 옷은 그 자리 기본값으로) */
  const wardrobeHas = (slot, id) => CONTENT.wardrobe.some((it) => it.slot === slot && it.id === id);
  const wardrobeItem = (slot, id) => CONTENT.wardrobe.find((it) => it.slot === slot && it.id === id) || null;
  /** 추천 색 칸: 겨레 칸(lookSwatches) + 겨레 look 색, 없으면 모두 함께 쓰는 칸(id: "all") */
  function swatchesFor(race, key) {
    const own = (CONTENT.lookSwatches.find((x) => x.id === race) || {})[key] || [], all = (CONTENT.lookSwatches.find((x) => x.id === "all") || {})[key] || [];
    const base = key === "hair" || key === "skin" ? raceLook(race)[key] || [] : [];
    return [...new Set([...base, ...own, ...(own.length || base.length ? [] : all)])];
  }
  /** 거울의 주사위: 자리마다 얻은 것 가운데 하나, 색은 추천 칸에서 */
  function randomLook(n, r) {
    const R = r || Math.random, one = (a) => a[Math.floor(R() * a.length) % a.length], L = { v: 1 };
    for (const s of lookSlotsFor(n.race)) {
      if (s.kind === "toggle") { L[s.id] = R() < (s.p ?? 0.5); continue; }
      if (s.kind !== "color") { const its = wardrobeFor(s.id, n).filter((it) => !it.locked && !it.rare); const pool = s.none ? [null, ...its.map((it) => it.id)] : its.map((it) => it.id); if (pool.length) L[s.id] = s.none && R() < (s.noneP ?? 0.5) ? null : one(pool.filter(Boolean)) || null; }
      if (s.color) { const sw = swatchesFor(n.race, s.swatch || s.color); if (sw.length) L[s.color] = one(sw); }
    }
    return L;
  }
  /** 아이의 외형: 피부·눈은 부모 중 한 쪽, 머리색은 대개 부모 중 한 쪽(가끔 그 종족의 다른 빛깔), 머리 모양은 제각각 */
  function inheritLook(c, a, b) {
    const no = c.look && c.look.no, own = makeLook(c, no), h = (k) => lhash((no ?? c.id) + 11, k, 5), la = a.look || makeLook(a), lb = b.look || makeLook(b), P = (k) => (h(k) < 0.5 ? la : lb);
    return { ...own, skin: P(1).skin, hair: h(5) < 0.8 ? P(2).hair : own.hair, eye: P(3).eye };
  }

  // ================================================================ 집 (자산)
  /* 마을마다 주민 집이 housesPerTown채 있다. 집은 자산(w.assets)이고 주인(owner)이 있다. 인물은 사는 집(n.house)을 가진다.
   * 태어나면 부모 집, 결혼하면 한 집, 이사하면 새 마을의 가장 한산한 집. 주인이 죽거나 떠나면 같은 집 식구에게 넘어간다. */
  const houseId = (town, hid) => `house:${town}:${hid}`;
  /** 이 마을의 집 번호들: 처음부터 있던 housesPerTown채 + 새로 지은 집(t.extra) */
  const hidsOf = (w, town) => { const out = []; for (let h = 1; h <= CONTENT.housesPerTown; h++) out.push(h); return out.concat((w.towns[town] && w.towns[town].extra) || []); };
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
  /* 017 일터 소유: lessor "town" = 마을에서 빌린 것, 사람 id = 그 사람이 가진 것을 owner가 빌린 것, null = owner가 가진 것 */
  const isWork = (a) => !!a && !!LEASE_SLOTS[a.kind];
  const leaseOf = (w, n) => Object.values(w.assets || {}).find((a) => isWork(a) && a.owner === n.id) || null;   // 내 일터: 빌린 것 · 가진 것 모두 (세를 놓았으면 세 든 사람의 일터)
  /** n이 가진 일터들 (세를 놓은 것 포함) */
  const landsOf = (w, n) => { const id = typeof n === "number" ? n : n && n.id; return Object.values(w.assets || {}).filter((a) => isWork(a) && ((a.lessor === null && a.owner === id) || a.lessor === id)); };
  const holderOf = (a) => (a.lessor === null ? a.owner : typeof a.lessor === "number" ? a.lessor : null);   // 땅 임자 (마을 것이면 null)
  const freeLease = (w, town, kind) => { ensureLeases(w, town); const ps = kind === "plot" && (w.land || {}).plotSites, sites = ps && (ps[town] || []);   /* 지도에 자리가 있는 밭만 빌려준다: 땅이 좁은 마을은 넷이 안 된다 */
    const a = Object.values(w.assets).find((a) => isWork(a) && a.lessor === "town" && a.kind === kind && a.town === town && (a.owner === null || a.owner === undefined) && !(sites && a.slot > sites.length)) || null; if (a) a.rent = rentAsk(w, town, kind); return a; };   // 빈 자리엔 지금 부르는 세 (024)
  /* 024 일터 세: 마을(촌장)이 부른다. 처음 부름은 LEASE_RENT. 한 철 동안 빌리려다 빈 자리가 없던 사람이 둘 넘으면 다음 철에 오르고,
   * 한 철 넘게 빈 자리가 있으면 내린다. 세 든 사람은 다음 철부터 새 세를 낸다 */
  const rentAsk = (w, town, kind) => { const t = w.towns[town], v = t && t.rentAsk && t.rentAsk[kind]; return Math.max(1, Math.round(v || LEASE_RENT[kind] || 6)); };
  function rentDay(w) {
    if (w.day % DPS !== 0) return;
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      t.rentAsk = t.rentAsk || {};
      for (const kind of Object.keys(LEASE_SLOTS)) {
        const cur = t.rentAsk[kind] || LEASE_RENT[kind], want = (t.leaseWant || {})[kind] || 0;
        const slots = Object.values(w.assets || {}).filter((a) => isWork(a) && a.town === t.id && a.kind === kind && a.lessor === "town");
        const idle = slots.some((a) => (a.owner === null || a.owner === undefined) && w.day - (a.freeSince ?? 0) >= DPS);
        const v = want > 2 ? cur * 1.1 : idle ? Math.max(1, cur * 0.9) : cur;
        t.rentAsk[kind] = Math.round(v * 100) / 100;
        for (const a of slots) if (a.owner === null || a.owner === undefined) a.rent = rentAsk(w, t.id, kind);   // 빈 자리에 내건 세
      }
      t.leaseWant = {};
    }
  }
  /** 세를 낸다: 마을 것은 금고로, 사람 것은 그 임자에게 */
  function payRent(w, a, n) {
    n.gold -= a.rent;
    if (a.lessor === "town") { const t = w.towns[a.town]; if (t) t.treasury = (t.treasury || 0) + a.rent; }
    else { const L = w.npcs[a.lessor]; if (L) { handTo(w, L, a.rent, { from: n.id, why: "rent" }); a.paidDay = w.day; } }
  }
  /** n이 일터 a를 빌린다: 첫 철 세를 먼저 금고에 낸다 */
  function takeLease(w, n, a) {
    if (isWork(a) && a.lessor === "town") a.rent = rentAsk(w, a.town, a.kind);   // 024: 지금 부르는 세로
    if (!isWork(a) || a.lessor !== "town" || (a.owner !== null && a.owner !== undefined) || (n.gold || 0) < a.rent || leaseOf(w, n)) return false;
    const t = w.towns[a.town]; payRent(w, a, n);
    a.owner = n.id; a.since = w.day; a.due = w.day + DPS; a.behind = 0;
    const nm = LEASE_NAME[a.kind];
    w.record("lease", `${jo(n.name, "이/가")} ${t.name}에서 ${jo(nm, "을/를")} 빌려 자기 일을 시작했다`, { actor: n.id, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, kind: a.kind, rent: a.rent } });
    return true;
  }
  /** 일터에 들인 설비의 값 (game.js GEAR). 설비는 자리에 붙어 상속 · 양도 · 땅 팔기 때 함께 간다 (WORK_LOOP 5장) */
  const gearWorth = (a) => (a.gear || []).reduce((s, id) => s + ((((root.Game && root.Game.GEAR) || {})[id] || {}).price || 0), 0);
  function endLease(w, a, why) {
    const n = w.npcs[a.owner], t = w.towns[a.town];
    if (n && a.lessor === "town" && t && gearWorth(a) > 0) {   // 마을에 돌려주면 설비는 자리에 남고, 마을이 금고 형편만큼 반값에 사들인다
      const v = Math.min(Math.round(gearWorth(a) / 2), Math.floor(t.treasury || 0));
      if (v > 0) { t.treasury -= v; n.gold = (n.gold || 0) + v; }
      w.record("gear_left", `${jo(n.name, "이/가")} 일터에 설치한 설비를 두고 나왔다${v > 0 ? `. ${jo(t.name, "이/가")} 금화 ${v}닢에 사들였다` : ""}`, { actor: n.id, town: a.town, imp: 1, wr: 0.1, data: { asset: a.id, gold: v } });
    }
    if (n) w.record("lease_end", `${why} ${n.name}${jo(n.name, "이/가").slice(n.name.length)} 빌린 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} ${t ? t.name : "마을"}에 돌려주었다`, { actor: n.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, why } });
    if (typeof a.lessor === "number") { a.owner = a.lessor; a.lessor = null; a.since = w.day; a.due = null; a.behind = 0; delete a.pending; return; }   // 사람 것은 그 임자에게 돌아간다
    a.owner = null; a.since = null; a.due = null; a.behind = 0; a.freeSince = w.day; delete a.pending;
  }
  /* ---------------------------------------------------------------- 017 땅 사고팔기 · 세 놓기 · 상속 · 묵힘 */
  /** 땅값: 세 × 20(다섯 해) × 마을 번영(0.8~1.3) × 묵힘(120일 넘으면 0.7, 240일 넘으면 0.5) */
  function landPrice(w, a) {
    const ts = Object.values(w.towns).filter((t) => !t.fallen), avg = ts.reduce((s, t) => s + prosperity(w, t), 0) / Math.max(1, ts.length) || 1;
    const pr = clamp(1 + (prosperity(w, w.towns[a.town]) / avg - 1) * 0.5, 0.8, 1.3), f = a.fallow || 0;
    return Math.round((a.rent || LEASE_RENT[a.kind]) * 20 * pr * (f > 240 ? 0.5 : f > 120 ? 0.7 : 1));
  }
  /** 마을이 빌려주는 일터를 마을에서 산다 (빈자리이거나 n이 빌린 자리). 모자라면 값의 절반까지 빚으로 */
  function buyFromTown(w, n, a) {
    if (!isWork(a) || a.lessor !== "town" || !(a.owner === null || a.owner === undefined || a.owner === n.id)) return false;
    if (a.owner === null || a.owner === undefined) { const L = leaseOf(w, n); if (L) return false; }
    const price = landPrice(w, a), t = w.towns[a.town];
    if ((n.gold || 0) < price) { const short = Math.ceil(price - (n.gold || 0)); if (short > price / 2 || (n.controller === "player" ? debtOf(w, n) || !borrow(w, n, short, "땅 구매") : !needLoan(w, n, short, "땅을 사려고"))) return false; }
    n.gold -= price; t.treasury = (t.treasury || 0) + price;
    for (const x of (w.hires || []).filter((q) => q.asset === a.id && q.boss !== n.id)) unhire(w, x, "일터 주인이 바뀌어");
    a.lessor = null; a.owner = n.id; a.due = null; a.behind = 0; a.since = w.day; a.price = price; a.fallow = 0; delete a.pending;
    w.record("land_buy", `${jo(n.name, "이/가")} ${t.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 금화 ${price}닢에 사들였다`, { actor: n.id, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, price } });
    return true;
  }
  /** 땅을 살 이웃: 같은 마을 어른, 같은 종류 일, 일터 없음, 값만큼 금화 */
  const landBuyer = (w, a, not) => { const U = not !== undefined && not !== null && w.npcs[not] ? unionOf(w, w.npcs[not]) : null, mem = (m) => (U && U.members.includes(m.id) ? 1 : 0);   // 019: 조합원 먼저
    return w.residents(a.town, true).filter((m) => m.alive && m.controller !== "player" && isAdult(m) && m.id !== not && ownKind(m.job) === a.kind && !leaseOf(w, m) && !landsOf(w, m).length && (m.gold || 0) >= landPrice(w, a)).sort((x, y) => mem(y) - mem(x) || y.gold - x.gold)[0] || null; };
  /** 가진 땅을 판다. 사는 사람이 없으면 마을이 값의 0.7배로 (금고가 모자라면 못 판다). 세 든 사람은 그대로 남는다 */
  function sellLand(w, a, buyer) {
    const sid = holderOf(a), seller = sid !== null && sid !== undefined ? w.npcs[sid] : null; if (!isWork(a) || !seller) return false;
    const price = landPrice(w, a), t = w.towns[a.town], rented = typeof a.lessor === "number";
    buyer = buyer === undefined ? landBuyer(w, a, seller.id) : buyer;
    if (buyer && (buyer.gold || 0) >= price) {
      buyer.gold -= price; seller.gold = (seller.gold || 0) + price;
      if (rented) a.lessor = buyer.id; else { for (const x of (w.hires || []).filter((q) => q.asset === a.id)) unhire(w, x, "일터 주인이 바뀌어"); a.owner = buyer.id; a.since = w.day; }
      a.price = price; a.fallow = 0; delete a.pending; delete a.fallowing;
      w.record("land_sell", `${jo(seller.name, "이/가")} ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} ${buyer.name}에게 금화 ${price}닢에 팔았다`, { actor: seller.id, target: buyer.id, town: a.town, imp: 3, wr: 0.3, cause: a.heirEv ?? null, data: { asset: a.id, price } });
      delete a.heirEv; return true;
    }
    const cut = Math.round(price * 0.7); if (!t || (t.treasury || 0) < cut) return false;
    t.treasury -= cut; seller.gold = (seller.gold || 0) + cut;
    for (const x of (w.hires || []).filter((q) => q.asset === a.id && q.boss === seller.id)) unhire(w, x, "일터를 마을에 팔아");
    a.lessor = "town"; if (!rented) { a.owner = null; a.since = null; } a.due = rented ? a.due : null; a.price = cut; a.fallow = 0; delete a.pending; delete a.fallowing;
    w.record("land_sell", `${jo(seller.name, "이/가")} ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} ${t.name}에 금화 ${cut}닢에 팔았다`, { actor: seller.id, town: a.town, imp: 3, wr: 0.3, cause: a.heirEv ?? null, data: { asset: a.id, price: cut, town: true } });
    delete a.heirEv; return true;
  }
  /** 세 들 사람: 같은 마을 어른, 같은 종류 일, 일터 없음, 세 한 철 몫 */
  const landTenant = (w, a, not) => w.residents(a.town, true).filter((m) => m.alive && m.controller !== "player" && isAdult(m) && m.id !== not && ownKind(m.job) === a.kind && !leaseOf(w, m) && !landsOf(w, m).length && (m.gold || 0) >= (a.rent || LEASE_RENT[a.kind])).sort((x, y) => y.gold - x.gold)[0] || null;
  /** 가진 땅을 세 놓는다: 세는 마을 세와 같고, 첫 철 세를 먼저 낸다 */
  function rentOut(w, a, tenant) {
    if (!isWork(a) || a.lessor !== null) return false;
    const L = w.npcs[a.owner]; tenant = tenant === undefined ? landTenant(w, a, L && L.id) : tenant;
    if (!L || !tenant || tenant.id === L.id || leaseOf(w, tenant) || (tenant.gold || 0) < rentAsk(w, a.town, a.kind)) return false;
    for (const x of (w.hires || []).filter((q) => q.asset === a.id)) unhire(w, x, "일터를 임대해");
    a.rent = rentAsk(w, a.town, a.kind); a.lessor = L.id; a.owner = tenant.id; a.since = w.day; a.due = w.day + DPS; a.behind = 0; a.fallow = 0; delete a.pending; delete a.fallowing;
    payRent(w, a, tenant);
    w.record("land_rent", `${jo(L.name, "이/가")} 소유한 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} ${tenant.name}에게 임대했다`, { actor: L.id, target: tenant.id, town: a.town, imp: 2, wr: 0.2, cause: a.heirEv ?? null, data: { asset: a.id, rent: a.rent } });
    delete a.heirEv; return true;
  }
  /** 땅 임자가 죽으면 반드시 물려준다: 배우자 → 맏자녀 → 그 밖의 식구(다른 마을이어도). 맏이가 받고 동생들에게 값의 절반을 나눠 준다. 아무도 없으면 마을로 */
  function inheritLand(w, a, dead) {
    const fam = [];
    if (dead.spouse !== null && dead.spouse !== undefined) fam.push(w.npcs[dead.spouse]);
    const kids = (dead.children || []).map((i) => w.npcs[i]).filter((m) => m && m.alive && isAdult(m)).sort((x, y) => age(y) - age(x));
    const sibs = [...new Set((dead.parents || []).flatMap((i) => (w.npcs[i] && w.npcs[i].children) || []))].filter((i) => i !== dead.id).map((i) => w.npcs[i]);
    fam.push(...kids, ...(dead.parents || []).map((i) => w.npcs[i]), ...sibs);
    const heir = fam.find((m) => m && m.alive && isAdult(m));
    const rented = typeof a.lessor === "number";
    if (!heir) {
      for (const x of (w.hires || []).filter((q) => q.asset === a.id)) unhire(w, x, "주인이 세상을 떠나");
      a.lessor = "town"; if (!rented) { a.owner = null; a.since = null; } a.fallow = 0; delete a.pending; delete a.fallowing;
      w.record("land_heir", `${dead.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 물려받을 사람이 없어 ${(w.towns[a.town] || {}).name || "마을"} 소유가 되었다`, { target: dead.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, town: true } });
      return;
    }
    const rest = kids.filter((k) => k !== heir), share = rest.length ? Math.round(landPrice(w, a) / 2 / rest.length) : 0; let given = 0;
    for (const k of rest) { const g = Math.min(share, Math.max(0, Math.floor(heir.gold || 0))); heir.gold -= g; k.gold = (k.gold || 0) + g; given += g; }
    if (rented) a.lessor = heir.id; else { a.owner = heir.id; a.since = w.day; }
    const ev = w.record("land_heir", `${jo(heir.name, "이/가")} ${dead.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 물려받았다${rest.length ? (given >= share * rest.length ? ` (동생들에게 금화 ${given}닢을 나눠 주었다)` : ` (동생들 몫 ${share * rest.length}닢 가운데 ${given}닢만 나눠 주었다)`) : ""}`, { actor: heir.id, target: dead.id, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, share: given } });
    a.heirEv = ev ? ev.id : null;
    if (!rented) {
      for (const x of (w.hires || []).filter((q) => q.asset === a.id)) x.boss = heir.id;
      if ((ownKind(heir.job) !== a.kind || heir.town !== a.town) && heir.controller !== "player") a.pending = { from: dead.id, job: dead.job, by: w.day + 10, land: true };   // 플레이어는 길드 메뉴로 스스로 고른다
    }
  }
  /** 물려받은 땅(그 일을 안 하는 임자): 배운다 · 일손에게 맡긴다 · 세 놓는다 · 판다 · 묵힌다 */
  function decideLand(w, a) {
    const h = w.npcs[a.owner], P = a.pending, J = JOBS[P.job]; delete a.pending;
    if (!h || !h.alive) return;
    const main = (JOBS[h.job] && JOBS[h.job].teaches || [])[0], green = !main || skillLv(h, main) <= 1, here = h.town === a.town;
    const Ui = (w.unions || []).find((u) => u.town === a.town && u.job === P.job);   // 019: 조합원이 가르쳐 준다
    if (here && J && !h.retired && h.controller !== "player" && w.rng.next() < (green ? 0.5 : 0.15) + h.traits.kindness * 0.3 + (Ui ? 0.15 : 0)) {
      setJob(h, P.job); h.job_cooldown = 120; if (Ui && w.npcs[Ui.head]) adjust(h, Ui.head, 10);
      w.record("lease_learn", `${jo(h.name, "이/가")} ${w.npcs[P.from].name}의 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} 지키려고 ${J.name} 일을 배우기 시작했다`, { actor: h.id, target: P.from, town: a.town, imp: 3, wr: 0.3, cause: a.heirEv ?? null, data: { asset: a.id, job: P.job } });
      delete a.heirEv; return;
    }
    if ((w.hires || []).some((x) => x.asset === a.id)) return;   // 일손에게 맡긴다 (주인만 바뀐 채)
    const poor = debtsOf(w, h).length > 0 || (h.gold || 0) < 20, rich = (h.gold || 0) >= landPrice(w, a) * 0.5;
    if ((rich || !here) && rentOut(w, a)) return;
    if (poor && sellLand(w, a)) return;
    if (!here && sellLand(w, a)) return;
    a.fallowing = true;
    w.record("land_fallow", `${jo(h.name, "이/가")} 물려받은 ${jo(LEASE_NAME[a.kind], "을/를")} 비워 두었다`, { actor: h.id, target: P.from, town: a.town, imp: 1, wr: 0.1, cause: a.heirEv ?? null, data: { asset: a.id } });
    delete a.heirEv;
  }
  /** 일터를 다른 주민에게 넘긴다(양도): 같은 종류 일을 하고 일터가 없는 사람 가운데 돈 많은 사람이 웃돈(세 세 철 몫)을 내고 받는다. 받을 사람이 없으면 false */
  function passLease(w, a, seller) {
    const fee = a.rent * 3 + Math.round(gearWorth(a) / 2);   // 들인 설비가 있으면 그 반값을 웃돈에 얹는다
    const U = seller && unionOf(w, seller), mem = (m) => (U && U.members.includes(m.id) ? 1 : 0);   // 019: 같은 조합원이 먼저 받는다
    const buyer = w.residents(a.town, true).filter((m) => m.alive && m.controller !== "player" && isAdult(m) && m.id !== (seller && seller.id) && ownKind(m.job) === a.kind && !leaseOf(w, m) && (m.gold || 0) >= fee + a.rent).sort((x, y) => mem(y) - mem(x) || y.gold - x.gold)[0];
    if (!buyer) return false;
    buyer.gold -= fee; if (seller && seller.alive) seller.gold = (seller.gold || 0) + fee; else { const T = w.towns[a.town]; if (T) T.treasury = (T.treasury || 0) + fee; }   // 넘길 사람이 없으면 금고로 (지시서 023)
    a.owner = buyer.id; a.since = w.day; a.behind = 0; delete a.pending;
    w.record("lease_pass", `${jo(buyer.name, "이/가")} ${seller ? seller.name + "에게서 " : ""}${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} 금화 ${fee}닢에 넘겨받았다`, { actor: buyer.id, target: seller ? seller.id : null, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, fee } });
    return true;
  }
  /** 물려받은 사람이 그 일을 하지 않을 때: 열흘 안에 정한다. 그 일을 배우거나(정 · 마음이 깊을수록, 제 일에 아직 서툴수록), 넘기거나(웃돈을 받는다), 돌려준다.
   *  (일손을 두어 맡기는 길은 고용 지시서에서 더한다) */
  function decideInherited(w, a) {
    const h = w.npcs[a.owner], P = a.pending, J = JOBS[P.job]; delete a.pending;
    if (ownKind(h.job) === a.kind) return;   // 그사이 맞는 일을 하게 되었다
    const main = (JOBS[h.job] && JOBS[h.job].teaches || [])[0], green = !main || skillLv(h, main) <= 1;
    const Ui = (w.unions || []).find((u) => u.town === a.town && u.job === P.job);   // 019: 조합원이 가르쳐 준다
    if (J && !h.retired && h.controller !== "player" && w.rng.next() < (green ? 0.5 : 0.15) + h.traits.kindness * 0.3 + (Ui ? 0.15 : 0)) {
      setJob(h, P.job); h.job_cooldown = 120; if (Ui && w.npcs[Ui.head]) adjust(h, Ui.head, 10);
      w.record("lease_learn", `${jo(h.name, "이/가")} ${w.npcs[P.from].name}의 ${LEASE_NAME[a.kind]}${jo(LEASE_NAME[a.kind], "을/를").slice(LEASE_NAME[a.kind].length)} 지키려고 ${J.name} 일을 배우기 시작했다`, { actor: h.id, target: P.from, town: a.town, imp: 3, wr: 0.3, data: { asset: a.id, job: P.job } });
      return;
    }
    // 013: 이미 일손이 있는 일터면 새 주인에게 고용을 옮겨 맡긴다
    const curHires = (w.hires || []).filter((x) => x.asset === a.id);
    if (curHires.length) {
      for (const x of curHires) x.boss = h.id;
      w.record("lease_heir", `${jo(h.name, "이/가")} 물려받은 ${LEASE_NAME[a.kind]} 일을 기존 일꾼에게 맡겨 이어 가기로 했다`, { actor: h.id, target: P.from, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, keptHands: curHires.length } });
      return;
    }
    if (!passLease(w, a, h)) endLease(w, a, "물려받았지만 맡을 사람이 없어");
  }
  /** 날마다: 철마다 세 받기 · 밀리면 돌려주기 · 주인이 죽거나 떠나면 잇기(같은 일을 하는 식구 → 그 밖의 식구는 열흘 안에 배우기 · 일손에게 맡기기 · 넘기기 · 돌려주기) · 일을 바꾸면 넘기거나 돌려주기 · 주민이 빌릴지 고르기 */
  function leaseLife(w) {
    for (const a of Object.values(w.assets || {})) {
      if (!isWork(a)) continue;
      { const hid = holderOf(a), H = hid !== null && hid !== undefined ? w.npcs[hid] : null;   // 017: 땅 임자가 세상을 떠나면 반드시 물려준다
        if (H && !H.alive) { inheritLand(w, a, H); if (a.lessor === null && a.pending) continue; } }
      if (a.lessor === null && a.owner !== null && a.owner !== undefined) {   // 017: 가진 땅 (세 없음)
        const o = w.npcs[a.owner];
        if (a.pending) { if (w.day >= a.pending.by) decideLand(w, a); continue; }
        const worked = o && o.alive && o.town === a.town && (ownKind(o.job) === a.kind || (w.hires || []).some((x) => x.asset === a.id));
        if (worked) { a.fallow = 0; delete a.fallowing; continue; }
        if (!a.fallowing && o && o.alive && o.controller !== "player") { a.pending = { from: o.id, job: o.job, by: w.day + 10, land: true }; continue; }   // 일을 바꾸거나 떠난 임자도 열흘 안에 고른다
        a.fallow = (a.fallow || 0) + 1;
        if (a.fallow > 360) { const t = w.towns[a.town], cut = Math.round(landPrice(w, a) * 0.5);
          if (t && (t.treasury || 0) >= cut) { t.treasury -= cut; if (o) o.gold = (o.gold || 0) + cut; w.record("land_fallow", `오래 비어 있던 ${o ? o.name + "의 " : ""}${jo(LEASE_NAME[a.kind], "을/를")} ${jo(t.name, "이/가")} 금화 ${cut}닢에 사들였다`, { actor: o ? o.id : null, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, price: cut, bought: true } }); a.lessor = "town"; a.owner = null; a.since = null; a.fallow = 0; delete a.fallowing; } }
        continue;
      }
      if (a.owner === null || a.owner === undefined) continue;
      const n = w.npcs[a.owner], t = w.towns[a.town];
      if (t && t.fallen && n && n.alive && n.controller === "player") { a.due = Math.max(a.due, w.day + 10); continue; }   /* 빼앗긴 마을의 내 일터: 세도 멎고 임자도 그대로다 */
      if (!n || !n.alive || n.town !== a.town) {
        const fam = n ? [n.spouse, ...(n.children || [])].map((i) => (i !== null && i !== undefined ? w.npcs[i] : null)).filter((m) => m && m.alive && m.town === a.town && isAdult(m) && !leaseOf(w, m)) : [];
        const same = fam.find((m) => ownKind(m.job) === a.kind), heir = same || fam[0];
        if (heir) {
          a.owner = heir.id;
          if (!same) a.pending = { from: n.id, job: n.job, by: w.day + 10 };
          else for (const x of (w.hires || []).filter((q) => q.asset === a.id)) x.boss = heir.id;
          w.record("lease_heir", `${jo(heir.name, "이/가")} ${n.name}의 ${jo(LEASE_NAME[a.kind], "을/를")} 물려받았다`, { actor: heir.id, target: n.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, same: !!same } });
        } else if (!passLease(w, a, null)) endLease(w, a, n && !n.alive ? "주인이 세상을 떠나" : "주인이 마을을 떠나");
        continue;
      }
      if (a.pending) { if (w.day >= a.pending.by) decideInherited(w, a); }
      else if (ownKind(n.job) !== a.kind && !hiresOf(w, n.id).some((x) => x.asset === a.id)) { if (!passLease(w, a, n)) endLease(w, a, "다른 일을 하게 되어"); continue; }
      if (w.day < a.due) continue;
      if (a.lessor === "town") a.rent = rentAsk(w, a.town, a.kind);   // 024: 새 철엔 새 세
      // 세를 빌려서 내지 않는다 (2026-12-09 사용자: 세를 못 낼 형편이면 일터를 돌려주고 공동 밭 일로 돌아가 나눠 받는다. 빚은 내 일터 마련처럼 앞으로 벌기 위해 낸다)   // 011: 빚이 없으면 세 한 철 몫을 빌려 낸다
      if ((n.gold || 0) >= a.rent) { payRent(w, a, n); a.behind = 0; }
      else {
        a.behind += 1;
        if (a.behind === 1) { const U = unionOf(w, n); if (U && U.chest >= a.rent && (U.saved || {})[n.id] !== Math.floor(w.day / DPY)) {   // 019: 조합 금고가 한 철 세를 대신 낸다 (한 사람 한 해에 한 번)
          U.chest -= a.rent; const tmp = n.gold; n.gold = a.rent; payRent(w, a, n); n.gold = tmp; a.behind = 0; U.saved = U.saved || {}; U.saved[n.id] = Math.floor(w.day / DPY); U.helped = (U.helped || 0) + 1;
          w.record("union_help", `${U.name} 금고가 ${n.name}의 ${LEASE_NAME[a.kind]} 임대료를 대신 냈다`, { actor: U.head, target: n.id, town: a.town, imp: 2, wr: 0.2, data: { union: U.id, gold: a.rent } }); a.due += DPS; continue; } }
        if (a.behind >= 2) { endLease(w, a, "임대료가 두 계절 밀려"); continue; }
        w.record("rent_behind", `${jo(n.name, "이/가")} ${LEASE_NAME[a.kind]} 임대료를 내지 못했다`, { actor: n.id, town: a.town, imp: n.controller === "player" ? 3 : 1, wr: 0.1, data: { asset: a.id } });
      }
      a.due += DPS;
    }
    if (w.day % 10 !== 3) return;   // 주민이 빌릴지: 열흘에 한 번
    for (const n of w.alive()) {   // 017: 빌린 일터를 살지 (금화가 값 이상, 절반 이상이면 빚으로)
      if (n.controller === "player" || !isAdult(n) || n.at_war || n.trip || n.away || n.retired) continue;
      const a = leaseOf(w, n); if (!a || a.lessor !== "town" || ownKind(n.job) !== a.kind) continue;
      const price = landPrice(w, a), g = n.gold || 0; if (g < price * (debtOf(w, n) ? 1 : 0.5)) continue;
      const held = Math.min(1, (w.day - (a.since || 0)) / (DPS * 4));   // 빌려 써 본 지 오래될수록 살 마음이 커진다 (막지는 않는다)
      const want = (0.03 + n.traits.ambition * 0.15 + (n.dream && ["wealth", "own_place"].includes(n.dream.id) ? 0.1 : 0)) * (0.2 + 0.8 * held);
      if (w.rng.next() < want) buyFromTown(w, n, a);
    }
    for (const n of w.alive()) {
      if (n.controller === "player" || !isAdult(n) || n.at_war || n.trip || n.away || n.retired || n.job_cooldown > 0 || leaseOf(w, n)) continue;
      const kind = ownKind(n.job); if (!kind) continue;
      const a = freeLease(w, n.town, kind);
      if (!a) { if ((n.gold || 0) >= rentAsk(w, n.town, kind) * 3) { const T = w.towns[n.town]; if (T) { T.leaseWant = T.leaseWant || {}; T.leaseWant[kind] = (T.leaseWant[kind] || 0) + 1; } } continue; }   // 024: 빌리려는데 자리가 없다 (줄)
      const need = a.rent * 3, want = 0.05 + n.traits.ambition * 0.25 + (n.dream && n.dream.id === "wealth" ? 0.1 : 0) + (n.dream && n.dream.id === "own_place" ? 0.2 : 0);
      if ((n.gold || 0) >= need) {
        if (w.rng.next() < want) takeLease(w, n, a);
      } else if ((n.gold || 0) >= a.rent && want >= 0.2 && !debtOf(w, n)) {
        // 011: 야망이 크고 세 한 철 몫 이상 모았으면 모자란 만큼 빌려서 일터 시작
        if (w.rng.next() < want) {
          const short = Math.ceil(need - (n.gold || 0));
          if (short > 0 && needLoan(w, n, short, "일터를 마련하려고")) takeLease(w, n, a);
        }
      }
    }
  }
  /* ---------------------------------------------------------------- 011 빚 (마을 금고)
   * w.debts[] = { id, from: "town", town, to: npcId, gold, left, interest, due, since, late } */
  const idOf = (n) => (typeof n === "number" ? n : n && n.id);
  const debtOf = (w, n) => (w.debts || []).find((d) => d.to === idOf(n) && (d.from === "town" || d.from === undefined)) || null;   // 금고 빚 (011)
  const debtsOf = (w, n) => (w.debts || []).filter((d) => d.to === idOf(n));   // 018: 진 빚 모두 (금고 하나 + 사람마다 하나, 합쳐 셋까지)
  const debtTo = (w, n, lender) => (w.debts || []).find((d) => d.to === idOf(n) && d.from === idOf(lender)) || null;
  const lentBy = (w, lender) => (w.debts || []).filter((d) => d.from === idOf(lender));
  const fromName = (w, d) => (d.from === "town" || d.from === undefined ? `${(w.towns[d.town] || {}).name || "마을"} 금고` : (w.npcs[d.from] || {}).name || "누군가");
  function borrow(w, n, gold, why) {
    gold = Math.round(gold);
    if (!n || !n.alive || gold <= 0 || debtOf(w, n)) return null;
    const t = w.towns[n.town]; if (!t || (t.treasury || 0) < gold) return null;
    w.debts = w.debts || [];
    t.treasury -= gold; n.gold = (n.gold || 0) + gold;
    const d = { id: `debt:${w.day}:${n.id}:${w.debts.length}`, from: "town", town: n.town, to: n.id, gold, left: gold, interest: 0.05, due: w.day + DPS * 4, since: w.day, late: 0, nextInt: w.day + DPS, nextLate: w.day + DPS * 4 };
    w.debts.push(d);
    w.record("debt", `${jo(n.name, "이/가")} ${t.name} 금고에서 금화 ${gold}닢을 빌렸다${why ? ` (${why})` : ""}`, { actor: n.id, town: n.town, imp: 2, wr: 0.2, data: { debt: d.id, gold, why: why || null } });
    return d;
  }
  /** 018 사람끼리 빌리기: L이 n에게 빌려준다. 이자는 철마다 rate. 같은 임자 빚은 하나, 진 빚은 합쳐 셋까지 */
  function lendFrom(w, L, n, gold, why, rate) {
    gold = Math.round(gold);
    if (!L || !n || !L.alive || !n.alive || L.id === n.id || gold <= 0 || (L.gold || 0) < gold || debtTo(w, n, L)) return null;   // 같은 사람에게 진 빚은 하나 (더 빌리려면 먼저 갚는다)
    w.debts = w.debts || [];
    L.gold -= gold; n.gold = (n.gold || 0) + gold;
    const d = { id: `debt:${w.day}:${n.id}:${w.debts.length}:${L.id}`, from: L.id, town: n.town, to: n.id, gold, left: gold, interest: rate, due: w.day + DPS * 4, since: w.day, late: 0, nextInt: w.day + DPS, nextLate: w.day + DPS * 4 };
    w.debts.push(d);
    gainExp(L, "social", "coin", 20); gainExp(L, "knowledge", "coin", 8);   // 빌려주는 일이 쌓이면 '돈' 앎이 생긴다 (고리대금업자)
    w.record("loan", `${jo(n.name, "이/가")} ${why ? why + " " : ""}${L.name}에게 금화 ${gold}닢을 빌렸다`, { actor: L.id, target: n.id, town: n.town, imp: 2, wr: 0.2, data: { debt: d.id, gold, rate, why: why || null } });
    return d;
  }
  /** 고리대금업자인가: '돈' 앎에서 생긴 직업 */
  const isUsurer = (n) => { const J = n && JOBS[n.job], K = J && J.needKnow && KNOW(J.needKnow); return !!(K && K.subject === "coin"); };
  /** 빌려줄 사람: 같은 마을, 금화가 세 배 이상, 사이 30 이상 가운데 사이가 가장 좋은 사람 (플레이어도 될 수 있다) → 고리대금업자 → 없으면 null */
  function lenderFor(w, n, gold) {
    const pool = w.residents(n.town, true).filter((m) => m.alive && m.id !== n.id && isAdult(m) && (m.gold || 0) >= gold * 3 && !debtTo(w, n, m));
    const U = unionOf(w, n), mate = U && pool.filter((m) => U.members.includes(m.id) && opinion(m, n.id) >= 0).sort((a, b) => opinion(b, n.id) - opinion(a, n.id))[0];   // 019: 조합원끼리 먼저 (사이 0부터, 이자 절반)
    if (mate) return { L: mate, usurer: false, mate: true };
    const friend = pool.filter((m) => opinion(m, n.id) >= 30).sort((a, b) => opinion(b, n.id) - opinion(a, n.id))[0];
    if (friend) return { L: friend, usurer: false };
    const u = pool.find((m) => isUsurer(m)); return u ? { L: u, usurer: true } : null;
  }
  /** 주민이 돈이 급할 때: 사이 좋은 사람 → 고리대금업자 → 금고. 플레이어가 고른 사람이면 청만 남긴다(대화로 정한다) */
  function needLoan(w, n, gold, why, townOk = true) {
    if (!n || n.controller === "player") return null;
    const Ds = debtsOf(w, n), late = Ds.some((d) => d.late > 0);   // 빚이 있어도 또 빌릴 수 있다: 빚이 많을수록 · 밀렸으면 마음이 준다, 야망이 크면 덜 준다 (2026-12-09 사용자: 막는 조건 말고 성격으로)
    if (Ds.length && w.rng.next() >= (1 / (1 + Ds.length * (1.3 - (n.traits.ambition || 0)))) * (late ? 0.2 : 1)) return null;
    const c = lenderFor(w, n, gold);
    if (c && !c.usurer && c.L.controller === "player") { w.loanAsks = (w.loanAsks || []).filter((q) => q.from !== n.id); w.loanAsks.push({ from: n.id, gold: Math.round(gold), why, day: w.day }); c.L = null; }
    if (c && c.L) {
      const L = c.L, bad = debtsOf(w, n).some((d) => d.late > 0), yes = c.usurer || w.rng.next() < (0.3 + L.traits.kindness * 0.4 + opinion(L, n.id) / 200 + mindOf(L, "trust") / 300) * (bad ? 0.3 : 1);   // 빚이 밀린 사람에게는 잘 안 빌려준다
      if (yes) { const d = lendFrom(w, L, n, gold, why, c.usurer ? 0.15 : (0.03 + L.traits.greed * 0.07) * (c.mate ? 0.5 : 1)); if (d) return d; }
    }
    return townOk && !debtOf(w, n) ? borrow(w, n, gold, why) : null;
  }
  function repay(w, d, gold) {
    if (!d || !w.debts) return 0;
    const n = w.npcs[d.to], t = w.towns[d.town];
    const avail = n ? Math.floor(n.gold || 0) : Math.floor(gold);
    const pay = Math.min(d.left, Math.floor(gold), avail);
    if (pay <= 0) return 0;
    if (n) n.gold -= pay;
    d.paidAt = w.day;
    const L = typeof d.from === "number" ? w.npcs[d.from] : null;
    if (L) handTo(w, L, pay, { from: d.to, why: "debt", what: "빌려준 돈", left: d.left - pay }); else if (t) t.treasury = (t.treasury || 0) + pay;
    d.left -= pay;
    if (d.left <= 0) {
      const idx = w.debts.indexOf(d); if (idx >= 0) w.debts.splice(idx, 1);
      if (L && n) adjust(L, n.id, 3);
      if (n) w.record("debt_paid", `${jo(n.name, "이/가") + (n.alive ? "" : " 남긴 금화로")} ${fromName(w, d)}${L ? "에게 진" : ""} 빚을 다 갚았다`, { actor: n.id, town: d.town, imp: 2, wr: 0.2, data: { debt: d.id, gold: d.gold } });
    }
    return pay;
  }
  /** 빌려준 사람이 죽으면 받을 권리는 상속자에게 간다. 상속자가 없거나 바로 그 빚을 진 사람이면 빚이 없어진다 */
  function passCredit(w, d, h) {
    const L = w.npcs[d.from], n = w.npcs[d.to];
    if (h && h.id !== d.to) { d.from = h.id; return; }
    w.debts.splice(w.debts.indexOf(d), 1);
    if (n) w.record("debt_forgiven", `${jo(L.name, "이/가")} 세상을 떠나 ${n.name}의 빚이 없어졌다`, { actor: n.id, target: L.id, town: d.town, imp: 1, wr: 0.1, data: { debt: d.id } });
  }
  /** 죽은 사람의 빚: 남긴 금화로 먼저 갚는다. 모자라면 집이나 일터를 남긴 사람의 빚은 상속자가 네 철 기한으로 떠안고, 아무것도 남기지 못한 사람의 빚은 사라진다 */
  function settleDebts(w, n, heir) {
    const kept = n.controller === "player" || Object.values(w.assets || {}).some((a) => a.owner === n.id || a.lessor === n.id);
    for (const d of debtsOf(w, n)) {
      repay(w, d, d.left); if (d.left <= 0) continue;
      const from = `${fromName(w, d)}${typeof d.from === "number" ? "에게 진" : ""} 빚 ${d.left}닢`;
      if (kept && heir && heir.id !== d.from) {
        Object.assign(d, { to: heir.id, late: 0, due: w.day + DPS * 4, nextLate: w.day + DPS * 4, nextInt: w.day + DPS });
        w.record("debt_heir", `${jo(heir.name, "이/가")} ${jo(n.name, "이/가")} 남긴 ${from}을 떠안았다`, { actor: heir.id, target: n.id, town: d.town, imp: 2, wr: 0.2, data: { debt: d.id, left: d.left } });
      } else {
        w.debts.splice(w.debts.indexOf(d), 1);
        w.record("debt_forgiven", `${jo(n.name, "이/가")} 세상을 떠나 ${from}은 갚지 못한 채 사라졌다`, { actor: n.id, target: typeof d.from === "number" ? d.from : null, town: d.town, imp: 1, wr: 0.1, data: { debt: d.id, left: d.left } });
      }
    }
  }
  function debtLife(w) {
    if (w.day < (w.droughtUntil || -1)) for (const n of w.alive()) {   // 018 흉년: 오늘 끼니를 살 돈이 없을 때만, 밥값 닷새 치가 될 만큼만 빌린다 (한 달에 한 번)
      if (n.controller === "player" || !isAdult(n) || n.at_war || n.trip || n.away) continue;
      const price = w.foodPrice(w.towns[n.town] || {}); if ((n.gold || 0) >= price) continue;   // 2026-12-09: 닷새 치 아래면 다 빌렸더니 배고픈 사람 없이 빌리고 그날 갚았다
      if (n.loanAsk !== undefined && w.day - n.loanAsk < 30) continue;
      n.loanAsk = w.day; needLoan(w, n, Math.ceil(price * 5 - (n.gold || 0)), "흉년을 넘기려고");
    }
    if (!w.debts || !w.debts.length) return;
    for (const d of [...w.debts]) {
      const n = w.npcs[d.to], t = w.towns[d.town];
      if (!w.debts.includes(d)) continue;   // 앞에서 함께 정리된 빚
      const L = typeof d.from === "number" ? w.npcs[d.from] : null;
      if (L && !L.alive && !L.estate) { passCredit(w, d, [L.spouse, ...(L.children || [])].map((i) => w.npcs[i]).find((m) => m && m.alive && isAdult(m) && m.id !== d.to)); if (!w.debts.includes(d)) continue; }
      if (!n) { w.debts.splice(w.debts.indexOf(d), 1); continue; }
      if (!n.alive) { if (!n.estate) settleDebts(w, n, null); continue; }
      // 철마다 이자 (못 갚은 빚 late >= 2 이면 이자 중단)
      if (d.late < 2 && !d.credit) {
        if (d.nextInt === undefined) d.nextInt = d.since + DPS;
        while (w.day >= d.nextInt) {
          d.left += Math.max(1, Math.round(d.left * (d.interest || 0.05)));
          d.nextInt += DPS;
        }
      }
      // 주민 자동 상환 (플레이어는 메뉴 · 대화로만 갚는다). 2026-12-10 사용자: 빌린 사람이 얼마 벌고, 살림에 얼마 들고, 남는 것 중 얼마를 갚을 여력이 되는지로.
      //  · 갚을 여력: 끼니 아홉 끼 값(025 needCash)을 남긴 돈
      //  · 철 몫: 기한까지 남은 철 수로 나눈 몫. 이번 철에 그만큼을 채운다(벌이가 좋으면 빨리 채운다)
      //  · 이자가 비쌀수록 남는 돈을 더 일찍 넣는다 (이자 5%면 여력의 15%, 15%면 45%를 몫 위에 더)
      if (n.controller !== "player") {
        const spare = Math.floor((n.gold || 0) - 9 * mealPrice(w, t || w.towns[n.town]));
        if (spare >= 1) {
          const season = Math.floor((w.day - d.since) / DPS), left = Math.max(1, Math.ceil((d.due - w.day) / DPS));
          if (d.season !== season) { d.season = season; d.seasonPaid = 0; d.seasonGoal = Math.ceil(d.left / left); }
          const goal = Math.max(0, (d.seasonGoal || 0) - (d.seasonPaid || 0)), extra = Math.floor(spare * Math.min(0.9, (d.interest || 0.05) * 3));
          const amt = Math.min(spare, goal + extra);
          if (amt >= 1) { const paid = repay(w, d, amt); d.seasonPaid = (d.seasonPaid || 0) + paid; }
          if (d.left <= 0) continue;
        }
      }
      // 기한 초과 (철마다 late +1, 촌장 관계 -10, 2철 밀리면 debt_default + 일터 반납)
      if (d.late < 2) {
        if (d.nextLate === undefined) d.nextLate = d.due;
        while (d.late < 2 && w.day >= d.nextLate) {
          if (d.paidAt !== undefined && w.day - d.paidAt < DPS) { d.nextLate += DPS; continue; }   // 한 철 안에 조금이라도 갚고 있으면 밀린 것이 아니다 (나눠 갚기, 2026-12-10)
          d.late += 1; d.nextLate += DPS;
          const Lp = typeof d.from === "number" ? w.npcs[d.from] : null;
          const ch = Lp || (t && t.chief !== null && t.chief !== undefined ? w.npcs[t.chief] : null);   // 018: 사람 빚은 그 임자와 사이가 틀어진다
          if (ch && ch.alive && ch.id !== n.id) adjust(ch, n.id, Lp && d.late >= 2 ? -30 : -10);
          if (d.credit || d.late >= 2) n.badDebt = w.day;   // 024: 외상을 제때 안 갚으면 평판이 깎인다
          w.record("debt_late", `${jo(n.name, "이/가")} ${fromName(w, d)}${Lp ? "에게 진" : ""} 빚을 제때 갚지 못했다`, { actor: n.id, town: d.town, imp: 2, sent: -3, wr: 0.2, data: { debt: d.id, late: d.late } });
          if (d.late >= 2) {
            const a = typeof d.from === "number" ? null : leaseOf(w, n); if (a && a.lessor === "town") endLease(w, a, "빚을 못 갚아");   // 금고 빚만 일터를 거둔다
            w.record("debt_default", `${jo(n.name, "이/가")} 끝내 ${fromName(w, d)}${typeof d.from === "number" ? "에게 진" : ""} 빚을 갚지 못해 신용을 잃었다`, { actor: n.id, town: d.town, imp: 3, sent: -5, wr: 0.3, data: { debt: d.id, left: d.left } });
          }
        }
      }
    }
  }
  /* ---------------------------------------------------------------- 013 고용 (일손 두기 · 품삯 · 독립)
   * w.hires[] = { id, boss, hand, wage, since, asset, behind, ev } */
  const HIRE_MAX = { plot: 2, stall: 1, workshop: 2 };
  const hiresOf = (w, bossId) => (w.hires || []).filter((h) => h.boss === bossId);
  const hireOfHand = (w, handId) => (w.hires || []).find((h) => h.hand === handId) || null;
  /* 024 품삯: 일손을 두려는 주인이 부른다(boss.wageAsk). 첫 부름은 직업 수입 최솟값. 구하는데 아무도 안 오면 올리고, 올 사람이 여럿이면 내린다 */
  const firstWage = (boss) => Math.max(1, Math.round(((JOBS[boss.job] && JOBS[boss.job].income) || [1, 2])[0]));
  const wageAsk = (boss) => Math.max(1, Math.round(boss.wageAsk ?? firstWage(boss)));   // 부르는 마음(wageAsk)은 조금씩 움직이고, 주는 품삯은 온 닢
  /** 이 품삯이면 일손이 될까: 혼자 할 때 벌이(023 시장 판단)와 견준다 (같은 일이면 배우는 몫이 있어 조금 덜 받아도 온다) */
  const takesWage = (w, m, boss, wage) => wage >= expectedIncome(w, JOBS[m.job] || JOBS.farmer, m.town) * (m.job === boss.job ? 0.8 : 1);
  function hire(w, boss, hand, ask) {   /* ask: 플레이어가 스스로 청할 때만 플레이어도 일손이 된다 (지시서 016) */
    if (!boss || !hand || !boss.alive || !hand.alive || boss.id === hand.id || (hand.controller === "player" && !ask)) return null;
    const a = leaseOf(w, boss); if (!a || a.town !== hand.town) return null;
    if (hireOfHand(w, hand.id) || leaseOf(w, hand) || hand.apprentice || towered(hand)) return null;
    if (hiresOf(w, boss.id).length >= (HIRE_MAX[a.kind] || 1)) return null;
    w.hires = w.hires || [];
    const wage = wageAsk(boss);
    if (hand.job !== boss.job) { setJob(hand, boss.job); hand.job_cooldown = 120; }
    const ev = w.record("hire", `${jo(boss.name, "이/가")} ${jo(hand.name, "을/를")} ${LEASE_NAME[a.kind]} 일꾼으로 고용했다`, { actor: boss.id, target: hand.id, town: a.town, imp: 2, wr: 0.2, data: { asset: a.id, wage } });
    const h = { id: `hire:${w.day}:${boss.id}:${hand.id}`, boss: boss.id, hand: hand.id, wage, since: w.day, asset: a.id, behind: 0, ev: ev ? ev.id : null };
    w.hires.push(h);
    return h;
  }
  /** 일손을 구하는 중인가 (지시서 016 · 사용자 2026-12-09): 제 일터(직업과 같은 종류)에 자리가 남고 품삯 서른 날 몫이 있으며,
   *  열흘마다 바뀌는 마음(야망이 클수록 자주)이 일손을 원할 때. 이런 주민만 '요즘 어때요?'에 일손 얘기를 꺼낸다 */
  function seeksHand(w, boss) {
    if (!boss || !boss.alive || boss.controller === "player" || !isAdult(boss) || boss.at_war || boss.trip || boss.away || boss.retired) return false;
    const a = leaseOf(w, boss); if (!a || a.pending || ownKind(boss.job) !== a.kind || hiresOf(w, boss.id).length >= (HIRE_MAX[a.kind] || 1)) return false;
    if ((boss.gold || 0) < wageAsk(boss) * 30) return false;
    const k = Math.floor(w.day / 10), r = (((boss.id * 2654435761) ^ (k * 40503)) >>> 0) % 1000 / 1000;
    return r < 0.2 + (boss.traits.ambition || 0) * 0.6 + (boss.dream && boss.dream.id === "take_hand" ? 0.3 : 0);
  }
  function unhire(w, h, why) {
    if (!h || !w.hires) return false;
    const idx = w.hires.indexOf(h); if (idx < 0) return false;
    w.hires.splice(idx, 1);
    const boss = w.npcs[h.boss], hand = w.npcs[h.hand], a = w.assets && w.assets[h.asset];
    if (boss && hand && why) w.record("hire_end", `${why} ${jo(hand.name, "이/가")} ${boss.name}의 ${a ? LEASE_NAME[a.kind] : "일터"} 일을 그만두었다`, { actor: hand.id, target: boss.id, town: a ? a.town : hand.town, imp: 1, wr: 0.1, data: { asset: h.asset, why } });
    return true;
  }
  function hireLife(w) {
    for (const h of [...(w.hires || [])]) {
      const boss = w.npcs[h.boss], hand = w.npcs[h.hand], a = w.assets && w.assets[h.asset];
      if (a && a.pending && a.pending.from === h.boss && hand && hand.alive && hand.town === a.town) continue;   // 상속 결정(10일) 동안 기존 일손 유지
      if (!boss || !boss.alive || !hand || !hand.alive || !a || a.owner !== boss.id || boss.town !== a.town || hand.town !== a.town) {
        unhire(w, h, !a || a.owner !== (boss && boss.id) ? "일터가 없어져" : "사정이 생겨"); continue;
      }
      if (ownKind(hand.job) !== a.kind) { unhire(w, h, "다른 일을 하게 되어"); continue; }
      if (hand.controller === "player") continue;   // 플레이어 일손: 품삯은 일한 날 첫 일을 마칠 때(game.js handPay), 독립은 아침 알림만
      // 품삯 지급 (사흘 연속 못 주면 종료)
      if ((boss.gold || 0) >= h.wage) { boss.gold -= h.wage; gotPaid(w, hand, h.wage); h.behind = 0; }
      else {
        h.behind = (h.behind || 0) + 1;
        if (h.behind >= 3) { unhire(w, h, "보수가 밀려"); continue; }
      }
      // 독립: 120일 넘게 일했고 세 세 철 몫 이상 모였으며 빈 일터가 있으면 독립
      if (w.day - h.since > 120 && (hand.gold || 0) >= a.rent * 3) {
        const fa = freeLease(w, hand.town, a.kind);
        const want = 0.05 + hand.traits.ambition * 0.25 + (hand.dream && hand.dream.id === "own_place" ? 0.2 : 0);
        if (fa && w.rng.next() < want) {
          unhire(w, h, null);
          if (takeLease(w, hand, fa)) {
            w.record("hand_out", `${boss.name}의 ${LEASE_NAME[a.kind]}에서 일하던 ${jo(hand.name, "이/가")} 자기 ${jo(LEASE_NAME[a.kind], "을/를")} 얻었다`, { actor: hand.id, target: boss.id, town: hand.town, imp: 3, wr: 0.3, cause: h.ev ?? null, data: { asset: fa.id, from: a.id } });
          }
        }
      }
    }
    const turn = w.day % 10 === 3; if (!turn && w.day % 3) return;   // 새 일손 두기: 열흘에 한 번 (일손 두는 것이 꿈인 사람은 사흘에 한 번 알아본다)
    for (const boss of w.alive()) {
      if (!turn && !(boss.dream && boss.dream.id === "take_hand")) continue;
      if (boss.controller === "player" || !isAdult(boss) || boss.at_war || boss.trip || boss.away || boss.retired) continue;
      const a = leaseOf(w, boss); if (!a || a.pending || hiresOf(w, boss.id).length >= (HIRE_MAX[a.kind] || 1)) continue;
      const bJob = JOBS[boss.job]; if (!bJob || ownKind(boss.job) !== a.kind) continue;
      const wage = wageAsk(boss);
      if ((boss.gold || 0) < wage * 30) continue;
      const want = 0.05 + boss.traits.ambition * 0.25 + (boss.dream && boss.dream.id === "take_hand" ? 0.2 : 0);
      if (w.rng.next() >= want) continue;
      const tailors = w.residents(a.town, true).filter((q) => q.alive && q.job === "tailor").length;
      const pool = w.residents(a.town, true).filter((m) => m.alive && m.controller !== "player" && isAdult(m) && m.id !== boss.id && !m.at_war && !m.trip && !m.away && !m.retired && !m.apprentice && !towered(m) && !(m.job === "tailor" && tailors <= 1) && !leaseOf(w, m) && !hireOfHand(w, m.id));
      const ok = pool.filter((m) => takesWage(w, m, boss, wage));   // 024: 이 품삯이면 오겠다는 사람
      if (!ok.length) { if (boss.seekSince === undefined) boss.seekSince = w.day; else if (w.day - boss.seekSince >= 3) boss.wageAsk = wage * 1.1; continue; }   // 아무도 안 오면 올린다
      if (ok.length >= 2) boss.wageAsk = Math.max(0.5, wage * 0.95);   // 여럿이면 다음엔 덜 부른다
      delete boss.seekSince; hire(w, boss, ok[0]);
    }
  }
  /* ---------------------------------------------------------------- 019 조합 (docs/CAREER.md 9장)
   * w.unions[] = { id, town, kind, job, name, head, members: [id], chest, dues, since, behind: {id: 철}, saved: {id: 해}, helped } */
  const unionsIn = (w, town) => (w.unions || []).filter((u) => u.town === town);
  const unionOf = (w, n) => (w.unions || []).find((u) => u.members.includes(idOf(n))) || null;
  /** 조합에 들 수 있는 사람: 그 마을 · 그 직업 · 제 일터(빌림 · 가짐, 일손은 아님) */
  const unionFit = (w, u, m) => !!m && m.alive && m.town === u.town && m.job === u.job && (() => { const a = leaseOf(w, m); return !!a && a.kind === u.kind; })();
  function foundUnion(w, town, job, head, members) {
    const kind = ownKind(job), t = w.towns[town];
    const u = { id: `union:${town}:${job}:${w.day}`, town, kind, job, name: `${t ? t.name : ""} ${(JOBS[job] || {}).name || job} 조합`, head: head.id, members: [...new Set([head.id, ...members.map(idOf)])], chest: 0, dues: Math.round(LEASE_RENT[kind] / 2), since: w.day, behind: {}, saved: {}, helped: 0 };
    w.unions = w.unions || []; w.unions.push(u);
    w.record("union_found", `${jo(head.name, "이/가")} ${jo(u.name, "을/를")} 설립했다`, { actor: head.id, town, imp: 3, wr: 0.3, data: { union: u.id, job } });
    return u;
  }
  function leaveUnion(w, u, id) { u.members = u.members.filter((x) => x !== id); delete u.behind[id]; }
  function unionLife(w) {
    w.unions = w.unions || [];
    const season = w.day % DPS === 0, year = w.day % DPY === 0;
    for (const u of [...w.unions]) {
      for (const id of [...u.members]) { const m = w.npcs[id]; if (!unionFit(w, u, m)) leaveUnion(w, u, id); }   // 일터를 잃거나 · 직업을 바꾸거나 · 떠나거나 · 죽으면
      if (u.members.length < 2) {   // 흩어진다: 금고는 남은 사람이 나눈다
        const left = u.members.map((id) => w.npcs[id]).filter(Boolean); for (const m of left) m.gold = (m.gold || 0) + u.chest / left.length;
        w.unions.splice(w.unions.indexOf(u), 1);
        w.record("union_end", `${jo(u.name, "이/가")} 해산했다`, { town: u.town, imp: 2, wr: 0.2, data: { union: u.id, chest: Math.round(u.chest) } }); continue;
      }
      if (!u.members.includes(u.head)) u.head = maxBy(u.members.map((id) => w.npcs[id]), (m) => mastery(m)).id;
      if (season) for (const id of [...u.members]) {   // 회비: 철마다 금고로, 두 철 밀리면 나간다
        const m = w.npcs[id]; if (m.controller === "player") continue;   // 플레이어 회비는 game.js가 철이 바뀌는 아침에
        if ((m.gold || 0) >= u.dues) { m.gold -= u.dues; u.chest += u.dues; u.behind[id] = 0; }
        else if ((u.behind[id] = (u.behind[id] || 0) + 1) >= 2) leaveUnion(w, u, id);
      }
      if (year) {   // 조합장 뽑기: 각자 조합원 가운데 사이가 가장 좋은 사람에게 한 표 (같으면 숙련)
        const votes = {};
        for (const id of u.members) { const m = w.npcs[id]; if (!m || m.controller === "player") continue; const pick = maxBy(u.members.filter((x) => x !== id).map((x) => w.npcs[x]), (c) => opinion(m, c.id) + mastery(c) * 0.01); if (pick) votes[pick.id] = (votes[pick.id] || 0) + 1; }
        const top = Object.entries(votes).sort((a, b) => b[1] - a[1] || mastery(w.npcs[b[0]]) - mastery(w.npcs[a[0]]))[0];
        if (top) { const nh = +top[0], was = u.head; u.head = nh; w.record("union_head", `${jo(w.npcs[nh].name, "이/가")} ${u.name} 조합장${nh === was ? "을 다시 맡았다" : "으로 뽑혔다"}`, { actor: nh, town: u.town, imp: 2, wr: 0.2, data: { union: u.id, votes: top[1] } }); }
        for (const m of w.residents(u.town, true)) if (m.job === u.job && !u.members.includes(m.id) && leaseOf(w, m) && w.npcs[u.head]) adjust(w.npcs[u.head], m.id, -5);   // 일감 다툼 (작게)
      }
    }
    if (!season) return;
    for (const town of Object.keys(w.towns)) {   // 생기기 · 들기
      const owners = w.residents(town, true).filter((m) => m.controller !== "player" && isAdult(m) && (() => { const a = leaseOf(w, m); return a && a.kind === ownKind(m.job); })());
      const byJob = {}; for (const m of owners) (byJob[m.job] = byJob[m.job] || []).push(m);
      for (const [job, ms] of Object.entries(byJob)) {
        const u = w.unions.find((x) => x.town === town && x.job === job);
        if (!u) { if (ms.length >= 3 && w.rng.next() < 0.5) { const head = maxBy(ms, (m) => m.traits.ambition); foundUnion(w, town, job, head, ms.filter((m) => w.rng.next() < 0.4 + m.traits.kindness * 0.3 + opinion(m, head.id) / 200)); } continue; }
        for (const m of ms) if (!u.members.includes(m.id) && w.rng.next() < 0.4 + m.traits.kindness * 0.3 + opinion(m, u.head) / 200) u.members.push(m.id);
      }
    }
  }
  /* ---------------------------------------------------------------- 014 세 축(일터 · 규모 · 직책)과 이름 */
  function careerOf(w, n) {
    const a = leaseOf(w, n);
    const place = a ? (a.lessor === null ? "own" : "lease") : "hand", landlord = landsOf(w, n).some((x) => typeof x.lessor === "number");
    const cnt = hiresOf(w, n.id).length;
    const size = cnt >= 2 ? 2 : cnt;
    const t = w.towns && w.towns[n.town];
    const office = isRuler(w, n) ? "king" : n.towerLord ? "tower" : (t && t.chief === n.id) ? "chief" : (w.unions || []).some((u) => u.head === n.id) ? "union" : null;
    return { place, size, office, landlord };
  }
  function careerName(w, n) {
    const J = JOBS[n.job]; if (!J || !isAdult(n)) return w.jobName(n);
    const c = careerOf(w, n);
    if (J.ranks) {
      if (c.size >= 1 && J.ranks.boss) return J.ranks.boss;
      if (c.place === "own" && J.ranks.own) return J.ranks.own;
      if (c.landlord && c.place === "hand" && J.ranks.landlord) return J.ranks.landlord;
      if (c.place !== "hand" && J.ranks.lease) return J.ranks.lease;
      if (hireOfHand(w, n.id) && J.ranks.hand) return J.ranks.hand;
      return J.name;
    }
    if (c.size >= 1) return `${J.name} 주인`;
    if (c.landlord && c.place === "hand") return `${LEASE_NAME[ownKind(n.job)] || "일터"} 소유주`;
    if (hireOfHand(w, n.id)) return `${J.name} 일꾼`;
    return J.name;
  }
  function ensureHouses(w, town) {
    w.assets = w.assets || {};
    for (const h of hidsOf(w, town)) { const id = houseId(town, h); if (!w.assets[id]) w.assets[id] = { id, kind: "house", town, hid: h, owner: null, style: {}, mods: {} }; }
  }
  const houseResidents = (w, id) => w.npcs.filter((x) => x.alive && x.house === id);
  /** 이 마을에서 가장 한산한 집 */
  function pickHouse(w, town, not) {
    ensureHouses(w, town);
    let best = null, bc = Infinity;
    for (const h of hidsOf(w, town)) { const id = houseId(town, h), c = houseResidents(w, id).length; if (id !== not && c < bc) { bc = c; best = id; } }
    return best;
  }
  const liveOwner = (w, a) => a.owner !== null && a.owner !== undefined && w.npcs[a.owner] && w.npcs[a.owner].alive;
  /* 024 방세: 남의 집에 얹혀 사는 어른(집 주인 · 그 배우자 · 부모 · 자식이 아닌)은 철마다 집 주인이 부르는 방값(owner.roomAsk)을 낸다.
   * 집이 차 있는데 세 든 사람이 있으면 올리고, 방이 남는데 세 든 사람이 없으면 내린다. 못 내면 사이가 좋으면 봐 주고, 아니면 다른 집으로 옮긴다 */
  const HOUSE_ROOMS = 5;
  const roomAsk = (o) => Math.max(1, Math.round((o.roomAsk ?? 4) * 10) / 10);
  const kinOf = (a, b) => a.id === b.id || a.spouse === b.id || (a.parents || []).includes(b.id) || (b.parents || []).includes(a.id) || (b.spouse !== null && b.spouse !== undefined && (a.parents || []).includes(b.spouse));
  const lodgersOf = (w, h, o) => houseResidents(w, h.id).filter((m) => isAdult(m) && m.controller !== "player" && !kinOf(m, o));
  function roomDay(w) {
    if (w.day % DPS !== 0) return;
    const done = new Set();   // 오늘 이미 낸(옮긴) 사람은 새 집에서 또 따지지 않는다
    for (const h of Object.values(w.assets || {})) {
      if (h.kind !== "house" || h.owner === null || h.owner === undefined) continue;
      const o = w.npcs[h.owner]; if (!o || !o.alive) continue;
      const lod = lodgersOf(w, h, o).filter((m) => !done.has(m.id)), ask = roomAsk(o), full = houseResidents(w, h.id).length >= HOUSE_ROOMS;
      for (const m of lod) {
        done.add(m.id);
        if ((m.gold || 0) >= ask) { m.gold -= ask; o.gold = (o.gold || 0) + ask; continue; }
        if (opinion(o, m.id) >= 40) { adjust(m, o.id, 2); continue; }   // 봐 준다
        const alt = pickHouse(w, m.town, h.id); if (alt && alt !== h.id) { settleIn(w, m, alt); for (const c of houseResidents(w, h.id)) if (!isAdult(c) && (c.parents || []).includes(m.id)) settleIn(w, c, alt); /* 어린 자식도 데리고 */ w.record("room_out", `${jo(m.name, "이/가")} 방값을 못 내 ${o.name}의 집에서 나왔다`, { actor: m.id, target: o.id, town: m.town, imp: 1, wr: 0.1 }); }
      }
      if (o.controller !== "player") o.roomAsk = Math.round((full && lod.length ? ask * 1.1 : !full && !lod.length ? Math.max(1, ask * 0.9) : ask) * 100) / 100;
    }
  }
  /* 024 여관 방값: 마을마다 여관이 부른다(t.innAsk, 처음 3닢). 값은 그 마을 요리사(여관 · 주점 주인)에게, 없으면 금고로. 한 철에 둘 넘게 묵으면 오르고 아무도 안 묵으면 내린다 */
  const innAsk = (w, town) => { const t = w.towns[town]; return Math.max(1, Math.round((t && t.innAsk) || 3)); };
  function innStay(w, town, n) {
    const t = w.towns[town], v = innAsk(w, town); if (!t || (n.gold || 0) < v) return false;
    n.gold -= v; const ck = cookOf(w, town, n); if (ck) gotPaid(w, ck, v); else t.treasury = (t.treasury || 0) + v;
    t.innNights = (t.innNights || 0) + 1; return v;
  }
  function innDay(w) {
    if (w.day % DPS !== 0) return;
    for (const t of Object.values(w.towns)) { const v = t.innAsk || 3, k = t.innNights || 0; t.innAsk = Math.round((k > 2 ? v * 1.1 : k === 0 ? Math.max(1, v * 0.9) : v) * 100) / 100; t.innNights = 0; }
  }
  /** 주인이 떠나거나 죽으면: 같은 집에 남은 어른에게 (배우자 → 나이 많은 자녀 → 나이 많은 식구) */
  function heirOf(w, n, a) {
    const mates = houseResidents(w, a.id).filter((x) => x.id !== n.id && isAdult(x) && x.controller !== "player");
    if (!mates.length) return null;
    return mates.find((x) => x.id === n.spouse) || mates.filter((x) => n.children.includes(x.id)).sort((x, y) => y.age_days - x.age_days)[0] || mates.sort((x, y) => y.age_days - x.age_days)[0];
  }
  function leaveHouse(w, n) {
    const a = n.house && w.assets[n.house];
    if (!a || a.owner !== n.id) return;
    const heir = heirOf(w, n, a);
    if (heir) a.owner = heir.id; // 아무도 없으면 빈집이지만 주인은 그대로 (떠나도 집은 그 사람 것)
  }
  /** n이 집 id에 들어가 산다. 주인 없는 집이면 어른인 n이 주인이 된다 */
  function settleIn(w, n, id) {
    if (!id) return;
    if (n.house !== id) leaveHouse(w, n);
    n.house = id;
    const a = w.assets[id];
    if (a && isAdult(n) && n.controller !== "player" && !liveOwner(w, a)) a.owner = n.id;
  }
  /** 플레이어와 한집(여관 방)에 사는 식구: 같은 마을의 짝, 어린 자식, 자라서도 아직 나가지 않은 자식. 플레이어처럼 집 번호(house)가 비어 있다 */
  function withPlayer(w, n) {
    const p = w.player; if (!p || !p.alive || !p.home || n === p || n.town !== p.home) return false;
    if (n.spouse === p.id) return !towered(n) && !isRuler(w, n);
    if (n.spouse !== null || !(n.parents || []).includes(p.id)) return false;
    const o = w.npcs[n.parents.find((x) => x !== p.id) ?? -1];
    return isAdult(n) ? !n.house : !(o && o.alive && o.spouse !== p.id && o.town === n.town && opinion(n, o.id) > opinion(n, p.id));
  }
  /** 플레이어가 집을 옮긴다: 함께 살던 식구도 짐을 꾸려 그날 밤 길을 나선다 (눈앞에서 사라지지 않게. 어린아이는 어른을 따라, 어른이 없으면 플레이어와 함께). 따라나선 사람들을 돌려준다 */
  function moveHome(w, to) {
    const p = w.player, kin = w.alive().filter((x) => withPlayer(w, x) && !x.at_war && !x.trip && !x.away), big = kin.filter(isAdult);
    p.home = to; for (const x of kin) delete x.wish;
    for (const x of big) x.wish = { to, day: w.day, no: true, go: true };
    if (!big.some((x) => x.id === p.spouse)) for (const x of kin) if (!isAdult(x)) w.move(x, to, false);
    return kin;
  }
  /** 짐을 다 꾸린 식구가 길을 나선다 (하루 끝) */
  function setOut(w) {
    for (const x of w.alive()) if (x.wish && x.wish.go && !x.at_war && !x.trip && !x.away) { const to = x.wish.to; delete x.wish; if (w.towns[to] && !w.towns[to].fallen) { x.going = { to, kind: "move", reason: "" }; depart(w, x, w.day * 1440 + w.clock); } }
  }
  /** 하루 끝 · 혼례 · 이별 · 이사 뒤: 플레이어와 살게 된 식구는 그 방으로, 따로 살게 된 식구는 제 집(없으면 한산한 집)으로 */
  function homeDay(w) {
    for (const n of w.alive()) {
      if (n.controller === "player" || n.at_war || n.trip || n.away || n.going || (n.wish && n.wish.go)) continue;
      if (withPlayer(w, n)) { if (n.house) { leaveHouse(w, n); n.house = null; } }
      else if (!n.house) settleIn(w, n, (Object.values(w.assets).find((a) => a.kind === "house" && a.owner === n.id && a.town === n.town) || {}).id || pickHouse(w, n.town));
    }
    kidsHome(w);
  }
  /** 어린아이는 같은 마을에 사는 부모 집에서 산다 (부모가 다시 혼인하거나 이사해 떨어진 경우) */
  function kidsHome(w) {
    for (const c of w.alive()) {
      if (isAdult(c) || c.controller === "player" || c.at_war || c.trip || c.away || withPlayer(w, c)) continue;
      const ps = c.parents.map((p) => w.npcs[p]).filter((p) => p && p.alive && p.town === c.town && !p.at_war && p.house && p.controller !== "player");
      if (ps.length && !ps.some((p) => p.house === c.house)) settleIn(w, c, ps[0].house);
    }
  }
  /** 결혼: 배우자와 그 어린 자녀가 이 집으로 옮겨 온다 */
  function joinHousehold(w, m, id) {
    if (!id || m.controller === "player") return;
    const old = m.house;
    settleIn(w, m, id);
    for (const c of m.children.map((x) => w.npcs[x])) if (c && c.alive && !isAdult(c) && c.house === old) settleIn(w, c, id);
  }
  /* 새 집 짓기: 한 집에 너무 많이 살면 마을이 새 집을 짓는다. 목수가 있으면 목수가, 없으면 그날 손이 비는 마을 사람이 터에 나와 짓는다(혼자면 스무 날쯤, game.js siteHour).
   *  t.build = { hid, by(목수 id 또는 null), since, done, need, pot(모은 금화), wide }   다 지으면 t.extra에 집 번호가 더해지고 지도가 바뀐다.
   *  울타리 밖 자리(wide)에 처음 지을 때는 '마을이 넓어졌다'. 자리는 game.js houseSlots가 지형을 보고 정한다 */
  const builderIn = (w, tid) => w.residents(tid, true).filter((m) => m.controller !== "player" && isAdult(m) && !m.ill && !m.retired && (m.job === "builder" || knows(m, "woodwork")))
    .sort((a, b) => (b.job === "builder") - (a.job === "builder") || skillLv(b, "woodwork") - skillLv(a, "woodwork"))[0] || null;
  function townBuild(w) {
    const slotsOf = root.Game && root.Game.houseSlots;
    if (!slotsOf) return;
    for (const t of Object.values(w.towns)) {
      if (t.fallen) { t.build = null; continue; }
      const b = t.build;
      if (b) {
        let by = b.by !== null ? w.npcs[b.by] : null;
        if (!by || !by.alive || by.town !== t.id || by.at_war) { by = builderIn(w, t.id); b.by = by ? by.id : null; }
        { const lack = (b.need - b.done) * 7 - (b.pot || 0); if (lack > 0) b.pot = (b.pot || 0) + chipIn(w, t, lack); }   /* 품삯이 모자라면 짓는 동안에도 모은다 */
        if (b.done >= b.need) finishHouse(w, t);
        continue;
      }
      const H = hidsOf(w, t.id).length, pop = w.residents(t.id, true).filter((m) => m.controller !== "player").length;
      // 붐빈다: 한 집에 여섯 이상 살거나, 빈집이 없는데 제 집 없이 남의 집에 얹혀 사는 부부가 있을 때
      const ids = hidsOf(w, t.id).map((h) => houseId(t.id, h)), occ = ids.map((id) => houseResidents(w, id).length);
      const lodgers = w.residents(t.id, true).some((m) => m.spouse !== null && isAdult(m) && m.house && (w.assets[m.house] || {}).owner !== m.id && (w.assets[m.house] || {}).owner !== m.spouse && houseResidents(w, m.house).length >= 4);
      if (occ.some((k) => k === 0) || !(Math.max(...occ) >= 6 || pop / H >= 4 || lodgers) || w.day - (t.lastBuild ?? -1e9) < 30) continue;
      const slot = slotsOf(t.id).find((x) => !(t.extra || []).includes(x.hid)); // 지도가 아직 안 바뀌었어도 지은 자리는 빼고
      if (!slot) continue;
      const by = builderIn(w, t.id);
      let pot = 0; // 집 지을 돈: 형편이 되는 어른들이 조금씩
      for (const m of w.residents(t.id, true)) if (isAdult(m) && m.controller !== "player" && m.gold > 30 && pot < 45) { m.gold -= 3; pot += 3; }
      t.build = { hid: slot.hid, by: by ? by.id : null, since: w.day, done: 0, need: 20, pot, wide: slot.wide };
      const first = slot.wide && !(t.extra || []).some((h) => h >= 9);
      w.record("build_start", `${t.name}에 집이 모자라 ${by ? `${JOBS[by.job] && by.job === "builder" ? "목수 " : ""}${jo(by.name, "이/가")}` : "마을 사람들이 힘을 모아"} ${first ? "울타리 밖에 터를 닦고 " : ""}새 집을 짓기 시작했다${first ? ". 마을이 넓어진다" : ""}`,
        { actor: by ? by.id : null, town: t.id, imp: first ? 4 : 2, wr: 0.2, data: { hid: slot.hid, wide: slot.wide } });
    }
  }
  /* ---------------------------------------------------------------- 길 등급
   * 길은 마을이 번영하면 좋아지고 쇠락하면 낡는다. w.roads = { t: {마을: 등급}, l: {"a|b": 등급}, work: {열쇠: 공사}, last: {열쇠: 마지막으로 바뀐 날} }
   *  마을 사이 길(l): 0 흙길 · 1 자갈길 · 2 돌길 · 3 마찻길(세 칸 폭). 처음엔 흙길.
   *  마을 안 큰길(t): 1 자갈길(낡음) · 2 돌길(처음) · 3 마찻길(넓힌 큰길).
   *  번영도 = 주민 수 + 어른들 금화 40닢당 1. 마을 사이 길은 두 마을 가운데 낮은 쪽을 따른다.
   *  목표가 지금보다 높으면 주민들이 돈을 모아 공사를 하고(며칠 걸린다), 두 단계 넘게 낮아진 채 오래가면 길이 낡아 한 단계 내려간다.
   *  등급은 지도(game.js buildMap의 "#roads")와 길 위 이동 시간(roadMult)에 쓰인다. */
  const ROAD_NAME = ["흙길", "자갈길", "돌길", "마찻길"], ROAD_MULT = [1, 1.12, 1.25, 1.45];
  const roadKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const roadsOf = (w) => (w.roads = w.roads || { t: {}, l: {}, work: {}, last: {} });
  const townRoad = (w, id) => { const g = roadsOf(w).t[id]; return g === undefined ? 2 : g; };
  const linkRoad = (w, a, b) => roadsOf(w).l[roadKey(a, b)] || 0;
  /** 마을 번영도: 주민 수 + 어른들 금화 40닢당 1 */
  function prosperity(w, t) {
    if (!t || t.fallen) return 0;
    const ppl = w.residents(t.id, true);
    return ppl.length + ppl.reduce((s, m) => s + (isAdult(m) ? Math.max(0, m.gold || 0) : 0), 0) / 40;
  }
  const linkTarget = (p) => (p >= 40 ? 3 : p >= 22 ? 2 : p >= 12 ? 1 : 0);
  const townTarget = (p, t) => (t.fallen || p < 6 ? 1 : p >= 40 ? 3 : 2);
  /** 길로 이어진 마을 짝 (routeOf와 같은 규칙) */
  function roadLinks(w) {
    const defs = allTownDefs(w).filter((t) => w.towns[t.id] && t.pos), out = new Set();
    for (const t of defs) for (const r of t.roads || []) if (defs.some((d) => d.id === r)) out.add(roadKey(t.id, r));
    for (const t of defs) if (![...out].some((k) => k.split("|").includes(t.id))) { const near = defs.filter((d) => d.id !== t.id).sort((p, q) => Math.hypot(p.pos[0] - t.pos[0], p.pos[1] - t.pos[1]) - Math.hypot(q.pos[0] - t.pos[0], q.pos[1] - t.pos[1]))[0]; if (near) out.add(roadKey(t.id, near.id)); }
    return [...out];
  }
  /** 길 위 이동 배율: 등급이 높을수록 빠르다 (마을 사이 구간마다) */
  const roadMult = (w, a, b) => ROAD_MULT[linkRoad(w, a, b)] || 1;
  /** 하루 한 번: 길 공사가 나아가고, 새 공사를 시작하고, 버려진 길은 낡는다 */
  function roadLife(w) {
    const R = roadsOf(w), P = {};
    const pOf = (id) => (P[id] ??= prosperity(w, w.towns[id]));
    const changed = [];
    // 진행 중인 공사
    for (const [key, job] of Object.entries(R.work)) {
      job.done += 1;
      if (job.done < job.need) continue;
      delete R.work[key];
      const [kind, id] = key.split(":"), name = kind === "t" ? w.towns[id] && w.towns[id].name : id.split("|").map((x) => (w.towns[x] || {}).name).map((x, i) => (i === 0 ? jo(x, "과/와") : x)).join(" ");
      if (kind === "t") R.t[id] = job.to; else R.l[id] = job.to;
      R.last[key] = w.day; changed.push(key);
      const first = id.split("|")[0], town = kind === "t" ? id : first;
      if (job.pot && w.towns[town]) w.towns[town].treasury = (w.towns[town].treasury || 0) + job.pot;   // 모은 돈은 공사한 마을 금고로 (품삯은 금고가 목수에게)
      w.record("road_done", kind === "t" ? `${name}의 큰길을 ${ROAD_NAME[job.to]}로 넓혔다. 수레와 마차가 엇갈려 다닐 수 있다` : `${name} 사이 길이 ${ROAD_NAME[job.to]}${jo(ROAD_NAME[job.to], "이/가").slice(ROAD_NAME[job.to].length)} 되었다${job.to >= 2 ? ". 마차가 한결 빨라졌다" : ""}`, { town, imp: job.to >= 3 ? 4 : 3, wr: 0.4, data: { road: id, grade: job.to } });
    }
    const start = (key, to, need, text, town) => {
      const busy = Object.keys(R.work).some((k) => k === key);
      if (busy || w.day - (R.last[key] ?? -1e9) < 30) return;
      const towns = key.slice(2).split("|"), paid = []; let pot = 0;
      for (const id of towns) for (const m of w.residents(id, true)) if (isAdult(m) && m.controller !== "player" && m.gold > 25 && pot < 40) { m.gold -= 2; pot += 2; paid.push(m); }
      if (pot < 10) { for (const m of paid) m.gold += 2; return; }   // 돈이 모이지 않으면 아직 (낸 돈은 돌려준다)
      R.work[key] = { to, done: 0, need, since: w.day, pot };
      w.record("road_start", text, { town, imp: 2, wr: 0.2, data: { road: key, grade: to } });
    };
    for (const lk of roadLinks(w)) {
      const [a, b] = lk.split("|"), ta = w.towns[a], tb = w.towns[b];
      if (!ta || !tb) continue;
      const cur = linkRoad(w, a, b), tgt = Math.min(linkTarget(pOf(a)), linkTarget(pOf(b))), key = "l:" + lk;
      if (tgt > cur) start(key, cur + 1, 10 + cur * 8, `${jo(ta.name, "과/와")} ${tb.name} 사람들이 돈을 모아 두 마을 사이 ${ROAD_NAME[cur]}에 ${cur === 0 ? "자갈을 깔기" : cur === 1 ? "돌을 깔기" : "길을 넓히기"} 시작했다`, a);
      else if (tgt < cur - 1 && w.day - (R.last[key] ?? -1e9) > 120 && !R.work[key]) { R.l[lk] = cur - 1; R.last[key] = w.day; changed.push(key); w.record("road_worn", `${jo(ta.name, "과/와")} ${tb.name} 사이 길을 관리하는 사람이 없어 ${ROAD_NAME[cur - 1]}로 되돌아갔다`, { town: a, imp: 2, wr: 0.2, data: { road: lk, grade: cur - 1 } }); }
    }
    for (const t of Object.values(w.towns)) {
      const cur = townRoad(w, t.id), tgt = townTarget(pOf(t.id), t), key = "t:" + t.id;
      if (tgt > cur && !t.fallen) start(key, cur + 1, cur === 1 ? 10 : 24, cur === 1 ? `${t.name} 사람들이 낡은 큰길에 다시 돌을 깔기 시작했다` : `${t.name}${jo(t.name, "이/가").slice(t.name.length)} 붐벼 큰길을 마차가 엇갈려 다닐 만큼 넓히기 시작했다`, t.id);
      else if (tgt < cur && w.day - (R.last[key] ?? -1e9) > 120 && !R.work[key]) { R.t[t.id] = tgt; R.last[key] = w.day; changed.push(key); w.record("road_worn", `${t.name}의 큰길이 관리하는 사람이 없어 ${ROAD_NAME[tgt]}로 되돌아갔다`, { town: t.id, imp: 2, wr: 0.2, data: { road: t.id, grade: tgt } }); }
    }
    if (changed.length && w.onMapChange) w.onMapChange(true);
    return changed;
  }
  /** 마을 사람들이 조금씩 보탠다: 꼭 남길 돈을 빼고도 남는 사람이, 너그러울수록 자주, 가진 만큼. by에는 누가 얼마나 냈는지 */
  function chipIn(w, t, want, by) {
    let got = 0;
    for (const m of w.residents(t.id, true)) {
      if (got >= want) break; if (!isAdult(m) || m.controller === "player" || m.at_war) continue;
      const free = (m.gold || 0) - keepOf(w, m), tr = m.traits || {}; if (free < 4 || w.rng.next() > 0.2 + 0.5 * (tr.kindness ?? 0.5) - 0.2 * (tr.greed ?? 0.5)) continue;
      const v = Math.min(want - got, Math.max(1, Math.round(free * 0.06))); m.gold -= v; got += v; if (by) by[m.id] = (by[m.id] || 0) + v;
    }
    return got;
  }
  function finishHouse(w, t) {
    const b = t.build; t.build = null; t.lastBuild = w.day;
    t.extra = [...new Set([...(t.extra || []), b.hid])]; ensureHouses(w, t.id);
    const by = b.by !== null ? w.npcs[b.by] : null;
    if (by) { by.gold += b.pot; by.fame += 1; } else { const ppl = w.residents(t.id, true).filter((m) => isAdult(m) && m.controller !== "player"); for (const m of ppl) m.gold += b.pot / ppl.length; }
    // 가장 붐비는 집에서 한 살림이 새 집으로 옮긴다: 주인이 아닌 부부(와 어린 자식), 없으면 주인이 아닌 나이 많은 어른
    const id = houseId(t.id, b.hid);
    const crowded = hidsOf(w, t.id).map((h) => houseId(t.id, h)).filter((x) => x !== id).sort((x, y) => houseResidents(w, y).length - houseResidents(w, x).length)[0];
    const mates = houseResidents(w, crowded).filter((m) => m.controller !== "player" && isAdult(m) && !m.at_war && (w.assets[crowded] || {}).owner !== m.id);
    const head = mates.find((m) => m.spouse !== null && mates.some((x) => x.id === m.spouse)) || mates.find((m) => m.spouse !== null) || mates.sort((x, y) => y.age_days - x.age_days)[0];
    const movers = [];
    if (head) {
      for (const m of [head, head.spouse !== null ? w.npcs[head.spouse] : null]) if (m && m.alive && m.house === crowded) { settleIn(w, m, id); movers.push(m); }
      for (const c of head.children.map((x) => w.npcs[x])) if (c && c.alive && !isAdult(c) && c.house === crowded) settleIn(w, c, id);
    }
    w.record("build_done", `${t.name}에 ${by ? `${by.job === "builder" ? "목수 " : ""}${by.name}${jo(by.name, "이/가").slice(by.name.length)} 지은 ` : ""}새 집이 완공되었다${movers.length ? `. ${movers.map((m) => m.name).join("·")}${jo(movers[movers.length - 1].name, "이/가").slice(movers[movers.length - 1].name.length)} 새 집으로 이사했다` : ""}`,
      { actor: by ? by.id : null, target: head ? head.id : null, town: t.id, imp: 3, sent: 2, wr: 0.3, data: { hid: b.hid, wide: b.wide } });
    if (w.onMapChange) w.onMapChange(true);
  }
  /** 죽은 사람이 주인이던 집을 넘긴다 */
  function passHouses(w, n, ev = null) {
    for (const a of Object.values(w.assets || {})) {
      if (a.owner !== n.id || isWork(a)) continue;   // 일터는 leaseLife가 잇는다
      const heir = heirOf(w, n, a);
      a.owner = heir ? heir.id : null;
      if (heir) w.record("inherit", `${jo(heir.name, "이/가")} ${n.name}의 집을 물려받았다`, { actor: heir.id, target: n.id, town: a.town, imp: 2, wr: 0, cause: ev ? ev.id : null, data: { asset: a.id } });
    }
  }

  // ================================================================ 나라
  const nameOfNation = (w, id) => (w.nations[id] && w.nations[id].name) || CONTENT.nations[id] || id || "";
  /** 콘텐츠에 정의된 나라를 이 세계의 나라 목록에 올린다 (없을 때만) */
  function ensureNation(w, id) {
    if (id && !w.nations[id]) w.nations[id] = { id, name: CONTENT.nations[id] || id, since: 0, founder: null, from: null };
    return id;
  }
  /** 이 세계에서 새로 생긴 나라. id는 n1, n2… */
  function newNation(w, name, o = {}) {
    let k = Object.keys(w.nations).length;
    while (w.nations["n" + k] || CONTENT.nations["n" + k]) k++;
    const id = "n" + k;
    w.nations[id] = { id, name, since: w.day, founder: null, from: null, kingBy: w.rng.choice(Object.keys(KING_BY)), ...o };
    return id;
  }

  // ================================================================ 새 나라와 새 직업 (세계가 스스로 넓어진다)
  function addTown(w, def) {
    w.founded = w.founded || [];
    if (!w.founded.some((x) => x.id === def.id)) w.founded.push(def);
    const nation = def.nation || newNation(w, def.nationName, { since: def.day, founder: def.founder });
    def.nation = nation;
    w.towns[def.id] = { id: def.id, name: def.name, nation, border: false, races: def.races, job_bias: def.job_bias || {}, start_pop: 0,
      food: 80, fallen: false, seeded: true, founded: def.day, founder: def.founder, x: def.pos[0], y: def.pos[1] };
    return w.towns[def.id];
  }
  const allTownDefs = (w) => [...CONTENT.towns, ...(w.founded || [])];
  /** 꿈을 이룬 개척자가 무리를 이끌고 빈 땅에 새 나라를 세운다 */
  /** opts: land 빈 땅으로만 · stay 고향을 나라로 (플레이어는 스스로 고른다) · go 왕의 대답을 들은 뒤 · name · style · race */
  function foundNation(n, w, opts = {}) {
    if (isRuler(w, n)) return null; // 이미 한 나라를 다스리는 사람은 새 나라를 세우러 떠나지 않는다
    const NN = CONTENT.nationNames, used = new Set(Object.values(w.towns).map((t) => t.name)), usedN = new Set(Object.values(w.nations).map((x) => x.name));
    const style = opts.style || (n.traits.ambition > 0.85 && n.traits.bravery > 0.6 ? "proud" : n.traits.kindness > 0.6 ? "kind" : "plain");
    let nationName = opts.name && !usedN.has(opts.name) ? opts.name : null;
    if (!nationName) for (let i = 0; i < 20; i++) { nationName = `${w.rng.choice(NN.pre)} ${w.rng.choice(NN.kind[style])}`; if (!usedN.has(nationName)) break; }
    const followers0 = w.alive().filter((x) => x.follows === n.id && x.controller !== "player" && !x.at_war);
    const at = baseOf(n), left = w.residents(at, true).filter((x) => x !== n && x.controller !== "player" && !followers0.includes(x) && x.id !== n.spouse && !followers0.some((f) => f.spouse === x.id)).length;   /* 떠나고 나면 남는 어른 */
    // 빈 땅을 찾는다 (지도가 있으면 지도에서, 없으면 기본 후보지에서). 빈 땅이 없거나, 고향 사람 다수가 따르면 고향을 독립시킨다
    const home = w.towns[at];
    const finder = w.findSite || (root.Game && root.Game.findSite);
    const site = finder ? finder(w, [home.x, home.y]) : (() => { const taken = allTownDefs(w).map((t) => t.pos); const ok = CONTENT.frontier.filter((s) => taken.every((p) => Math.hypot(p[0] - s[0], p[1] - s[1]) > 30 * SPREAD)); return ok.length ? w.rng.choice(ok) : null; })();
    const localShare = followers0.filter((x) => x.town === at).length / Math.max(1, w.residents(at, true).length);
    if (opts.go || opts.stay || !site || (!opts.land && !home.border && (left < 4 || (localShare > 0.3 && w.rng.next() < 0.5)))) {   /* 마을 사람 거의 모두의 뜻이면 마을을 비우고 떠날 까닭이 없다 */
      const oldId = home.nation, K = rulerOf(w, oldId);
      if (!opts.go && K && K !== n && !K.at_war) return plead(w, n, K, { nid: oldId, name: nationName, style, race: opts.race });   /* 선포하기 전에 왕에게 보내 달라고 한다 */
      const oldNation = nameOfNation(w, oldId), newId = newNation(w, nationName, { since: w.day, founder: n.id, from: oldId });
      home.nation = newId; home.indep = { from: oldId, day: w.day, founder: n.id };
      const title = style === "proud" ? "국왕" : style === "kind" ? "촌장" : "족장";
      n.title = `${nationName}의 ${title}`; n.fame += 10; if (opts.race) w.nations[newId].race = opts.race;
      for (const x of w.alive()) if (x.follows === n.id) x.follows = null;
      if (opts.bless || opts.burst) { w.ties = w.ties || {}; w.ties[tieKey(oldId, newId)] = opts.bless ? 25 : -60; if (opts.bless) w.nations[newId].bless = true; }   /* 어떻게 헤어졌는지가 두 나라 사이로 남는다 */
      const rest = Object.values(w.towns).filter((t) => t.id !== home.id && t.nation === oldId && !t.fallen), others = Object.values(w.towns).filter((t) => t.id !== home.id && t.nation === oldId).length;
      if (!others) { // 나라의 마을이 여기 하나뿐이면 독립이 아니라 혁명이다
        const ruler = w.alive().find((x) => x.title && x.title.startsWith(oldNation));
        if (ruler) { ruler.title = null; if (!opts.bless) A_adjust(ruler, n.id, -60); }
        w.nations[oldId].ended = w.day; w.nations[newId].revolution = true; // 옛 나라는 사라진다
        return w.record("independence", `${jo(n.name, "이/가")} ${home.name} 사람들의 뜻을 모아 ${ruler ? (opts.bless ? `${ruler.name}에게서 자리를 물려받고 ` : jo(ruler.name, "을/를") + " 몰아내고 ") : ""}${oldNation}의 이름을 버리고 ‘${nationName}’${jo(nationName, "을/를").slice(nationName.length)} 새로 선포했다`,
          { actor: n.id, target: ruler ? ruler.id : null, town: home.id, imp: 9, sent: ruler ? -10 : 0, wr: 1, data: { nation: newId, name: nationName, from: oldId, revolution: true } });
      }
      if (K && K.controller !== "player" && K.town === home.id && rest.length) rTravel(K, w, (seatOf(rest) || maxBy(rest, (t) => w.residents(t.id).length)).id);   /* 살던 마을을 잃은 왕은 남은 마을로 옮겨 다스린다 (플레이어 왕에게는 ensureRulers가 묻는다) */
      return w.record("independence", `${jo(n.name, "이/가")} ${home.name} 사람들과 함께 ${opts.bless && K ? `${K.name}의 배웅을 받으며 ` : opts.burst ? "막아선 병사들을 뿌리치고 " : ""}${oldNation}에서 독립해 ‘${nationName}’${jo(nationName, "을/를").slice(nationName.length)} 선포했다`,
        { actor: n.id, town: home.id, imp: 9, wr: 1, data: { nation: newId, name: nationName, from: oldId } });
    }
    const tname = w.rng.choice(NN.town.filter((x) => !used.has(x))) || `${n.name}의 터`;
    const near = maxBy(allTownDefs(w), (t) => -Math.hypot(t.pos[0] - site[0], t.pos[1] - site[1]));
    const keep = home.border ? followers0.filter((x) => x.town === at).sort((a, b) => opinion(a, n.id) - opinion(b, n.id)).slice(0, Math.max(0, 4 - left)) : [];   /* 국경 마을은 비우지 못한다: 정이 덜 깊은 몇은 남아 지킨다 */
    for (const x of keep) x.follows = null;
    const followers = followers0.filter((x) => !keep.includes(x));
    const races = { [n.race]: 0.6 }; for (const f of followers) races[f.race] = (races[f.race] || 0) + 0.4 / Math.max(1, followers.length);
    const job_bias = {}; for (const f of [n, ...followers]) job_bias[f.job] = (job_bias[f.job] || 1) + 1;
    const def = { id: "f" + ((w.founded || []).length + 1), name: tname, nationName, pos: site, roads: [near.id], races, job_bias, founder: n.id, day: w.day };
    const t = addTown(w, def); if (opts.race) w.nations[t.nation].race = opts.race;
    const title = style === "proud" ? "국왕" : style === "kind" ? "촌장" : "족장";
    n.title = `${nationName}의 ${title}`; n.fame += 10;
    const old = home.name, from0 = at;
    if (n.controller === "player") moveHome(w, t.id);   /* 식구는 짐을 꾸려 뒤따른다 */
    for (const x of [n, ...followers]) { w.move(x, t.id, x.controller !== "player"); x.home = t.id; if (!x.stat.towns.includes(t.id)) x.stat.towns.push(t.id); }
    t.food += followers.length * 10 + n.gold * 0.3; { const half = n.gold * 0.5; n.gold -= half; t.treasury = (t.treasury || 0) + half; }   // 세운 사람 돈의 반은 새 마을 금고로 (그냥 사라지던 것, 2026-12-10)
    const ev = w.record("nation_founded", `${jo(n.name, "이/가")} ${followers.length}명의 동료와 함께 ${jo(old, "을/를")} 떠나, 빈 땅에 ‘${nationName}’${jo(nationName, "을/를").slice(nationName.length)} 세웠다. 첫 마을의 이름은 ${tname}이다`,
      { actor: n.id, town: t.id, imp: 9, wr: 0, notify: w.alive().filter((x) => x.follows === n.id).map((x) => x.id), data: { nation: t.nation, name: nationName, town: t.id, from: from0, followers: followers.length } });
    for (const x of w.alive()) if (x.follows === n.id && x.controller !== "player") x.follows = null;
    if (w.onMapChange) w.onMapChange();
    return ev;
  }
  /** 수요가 쌓이면 누군가 처음으로 새 일을 시작한다. 그 뒤로 그 직업은 이 세계의 직업이 된다 */
  // ================================================================ 주민의 하루 (시간마다 사는 삶)
  /* 하루의 큰 결정(ACTIONS: 일·어울리기·이주·직업·복수…)은 하루에 한 번이지만, 사람은 한 시간마다 다음에 할 일을 정한다.
   *  할 일: sleep 잠 · work 일 · meal 식사 · rest 쉬기 · play 놀러 가기 · social 친구 만나기 · shop 장보기 · pray 기도 · chores 집안일 · kid 아이 놀이
   *  기준: 배고픔(점심·저녁)·피로(fatigue)·기분(mood)·성격·날씨·그날의 마음(intent)·친구. 친구를 부르면 그 사람도 함께 간다.
   *  일은 시간마다 쌓이고(today.worked) 하루 끝에 일한 만큼 정산한다(settleWork → rWork의 scale).
   *  화면(game.js scheduleSpot)은 n.life를 보고 그 사람이 지금 있는 곳을 그린다. 그래서 보이는 모습과 실제 삶이 같다. */
  const WEATHER = {
    봄:   [["맑음", 0.5], ["흐림", 0.3], ["비", 0.2]],
    여름: [["맑음", 0.45], ["흐림", 0.2], ["비", 0.25], ["폭풍", 0.1]],
    가을: [["맑음", 0.5], ["흐림", 0.3], ["비", 0.2]],
    겨울: [["맑음", 0.3], ["흐림", 0.3], ["눈", 0.4]],
  };
  /* 달력: 철마다 15일은 마을 잔치(모두 일을 쉬고 오후부터 광장에 모인다), 이레마다 하루는 쉬는 날 */
  const FESTIVALS = { 봄: "봄맞이 잔치", 여름: "한여름 밤 잔치", 가을: "추수 잔치", 겨울: "겨울 등불 잔치" };
  const dayInSeason = (w) => (w.day % DPS) + 1;
  function holidayOf(w) { if (dayInSeason(w) === 15) return { kind: "festival", name: FESTIVALS[w.season] }; if (w.day % 7 === 6) return { kind: "rest", name: "휴일" }; return null; }
  /* ---- 잔칫날 겨루기 (docs/DIVERSITY.md 8장): 마을마다 철과 사는 사람들에 따라 다섯 가운데 셋이 열린다. 저마다 가장 잘하는 셋이 나서고,
   *  상금은 마을 금고에서 나온다. 플레이어가 끼면 광장에서 바로(play.js), 아니면 이튿날 새벽에 주민끼리 겨룬 것으로 정해진다. town.fair = { day, who: { 종목: [[id, 솜씨]…] }, done: { 종목: [이긴 차례 id…] } }, town.champ[종목] = { id, day, n(잇달아), s } */
  const GAMES = { bow: "활쏘기", arm: "팔씨름", song: "연주", cook: "요리", fish: "낚시" };
  const GAME_JOB = { bow: { adventurer: 20, guard: 16, mercenary: 20, herder: 10 }, arm: { blacksmith: 20, builder: 16, farmer: 12, mercenary: 14, guard: 12, herder: 8 }, song: { priest: 12, matchmaker: 14, merchant: 8, tailor: 6, jeweler: 6 }, cook: { cook: 34, baker: 28, alchemist: 10 }, fish: { farmer: 8, herder: 10, adventurer: 8, courier: 6 } };
  const GAME_RACE = { bow: { elf: 12, halfelf: 6 }, arm: { dwarf: 12, beastkin: 12, dragonkin: 16, elf: -8 }, song: { elf: 10, halfelf: 8, human: 4 }, cook: { human: 4, dwarf: 4 }, fish: { beastkin: 6 } };
  /** 그날 그 사람의 솜씨 (0~100): 타고난 재주 · 하는 일 · 겨레 · 성격 · 나이에 그날의 운 */
  function gameScore(w, n, kind, day = w.day) {
    const base = (race) => (RACES[race] || {}).base || race, tr = n.traits, lf = lifeFrac(n), bent = { bow: tr.bravery, arm: tr.bravery, song: tr.talk ?? tr.kindness, cook: tr.ambition ?? 0.5, fish: 1 - (tr.talk ?? 0.5) }[kind];
    return clamp(Math.round(14 + lhash(n.id, kind.length * 7 + kind.charCodeAt(0), 3) * 34 + lhash(n.id, day, kind.charCodeAt(0)) * 14 + ((GAME_JOB[kind] || {})[n.job] || 0) + ((GAME_RACE[kind] || {})[n.race] ?? (GAME_RACE[kind] || {})[base(n.race)] ?? 0) + bent * 14 - (kind === "arm" && lf > 0.65 ? (lf - 0.65) * 70 : 0)), 5, 98);
  }
  const fishCm = (s) => Math.round(16 + s * 0.62);   /* 큰 고기 겨루기: 솜씨를 물고기 크기로 */
  function feastGames(w, t, day = w.day) {
    const env = envOf(t), who = w.residents(t.id, true), has = (f) => who.filter(f).length / Math.max(1, who.length), wt = { bow: 1 + has((n) => GAME_JOB.bow[n.job]) * 3 + (env === "wood" ? 0.6 : 0), arm: 1 + has((n) => ["dwarf", "beastkin", "dragonkin"].includes(n.race)) * 1.5 + has((n) => n.job === "blacksmith" || n.job === "builder") * 2, song: 1.1 + has((n) => ["elf", "halfelf"].includes(n.race)) * 1.5, cook: 1 + has((n) => GAME_JOB.cook[n.job]) * 2 + (w.season === "가을" ? 0.8 : 0), fish: w.season === "겨울" ? 0.25 : 0.9 + (env === "shore" ? 1.6 : 0) + (w.season === "여름" ? 0.5 : 0) };
    return Object.keys(GAMES).map((k) => [Math.pow(lhash(day, k.charCodeAt(0) + k.length * 31, t.id.length * 13 + t.id.charCodeAt(0) + (w.seed % 997)) + 1e-6, 1 / wt[k]), k]).sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]);
  }
  /** 종목마다 나서는 셋 (한 사람은 하나만). [[id, 솜씨]…] 잘하는 차례 */
  function feastRivals(w, t, day = w.day) {
    if (t.fair && t.fair.day === day && t.fair.who) return t.fair.who;   /* 잔칫날 아침에 정해 둔 그 사람들 */
    const games = feastGames(w, t, day), used = new Set(), out = {}, pool = w.residents(t.id, true).filter((n) => n.controller !== "player" && isAdult(n) && !n.at_war && !(n.jail > 0) && !n.ill && !n.trip && !n.away);
    const all = games.flatMap((k) => pool.map((n) => [k, n.id, gameScore(w, n, k, day)])).sort((a, b) => b[2] - a[2]);
    for (const k of games) out[k] = [];
    for (const [k, id, s] of all) if (!used.has(id) && out[k].length < 3) { out[k].push([id, s]); used.add(id); }
    return out;
  }
  /** 한 종목의 끝: 차례대로 상금 · 이름 · 기분. list: [[id, 솜씨]…] 이긴 차례. 상금 [[id, 닢]…]을 돌려준다 */
  function settleGame(w, t, kind, list, day = w.day) {
    const F = (t.fair = t.fair && t.fair.day === day ? t.fair : { day, done: {} }); if (F.done[kind] || !list.length) return null;
    F.done[kind] = list.map((x) => x[0]);
    const pot = Math.min(24, Math.floor((t.treasury || 0) * 0.04)), pay = [0.57, 0.29, 0.14].map((r) => Math.floor(pot * r)), got = [];
    list.slice(0, 3).forEach(([id], i) => { const n = w.npcs[id]; if (!n || !n.alive) return; t.treasury -= pay[i]; handTo(w, n, pay[i], { ...(t.chief !== null && w.npcs[t.chief] && w.npcs[t.chief].alive && w.npcs[t.chief] !== n ? { from: t.chief, why: "prize" } : { board: t.id }), what: "겨루기 상금" }); n.mood = Math.min(1, n.mood + [0.25, 0.1, 0.05][i]); if (!i) n.fame += 2; got.push([id, pay[i]]); });
    const C = (t.champ = t.champ || {}), old = C[kind], top = list[0]; C[kind] = { id: top[0], day, n: old && old.id === top[0] ? old.n + 1 : 1, s: top[1] };
    if (old && old.id !== top[0] && w.npcs[old.id] && w.npcs[old.id].alive && w.npcs[old.id].town === t.id) adjust(w.npcs[old.id], top[0], w.npcs[old.id].traits.bravery > 0.65 ? -4 : 2);   /* 으뜸 자리를 내준 사람 */
    return got;
  }
  /** 어제 잔치에서 아직 가리지 못한 종목을 주민끼리 정한다 */
  function fairDawn(w) {
    for (const t of Object.values(w.towns)) {
      if (!(w.festivalToday || {})[t.id] || t.fallen) continue;
      const day = w.day - 1, R = feastRivals(w, t, day), won = [], F = t.fair && t.fair.day === day ? t.fair.done : {};
      for (const k of Object.keys(R)) { const L = R[k].filter(([id]) => w.npcs[id].alive && w.npcs[id].town === t.id); if (F[k] || L.length < 2) continue; settleGame(w, t, k, L, day); const c = t.champ[k]; won.push([k, w.npcs[c.id], c.n]); }
      if (!won.length) continue;
      const best = won.slice().sort((a, b) => b[2] - a[2])[0];
      w.record("contest", `${t.name} 잔치에서 ${won.map(([k, n]) => `${GAMES[k]}${jo(GAMES[k], "은/는").slice(GAMES[k].length)} ${n.name}`).join(", ")}${jo(won[won.length - 1][1].name, "이/가").slice(won[won.length - 1][1].name.length)} 이겼다${best[2] >= 3 ? `. ${best[1].name}${jo(best[1].name, "은/는").slice(best[1].name.length)} ${best[2]}회 연속 우승이다` : ""}`, { actor: best[1].id, town: t.id, imp: best[2] >= 3 ? 3 : 2, sent: 2, wr: 0.4 });
    }
  }
  function calendarDay(w) {
    fairDawn(w);
    const hd = holidayOf(w); w.holiday = hd; w.festivalToday = {};
    if (hd && hd.kind === "festival") for (const t of Object.values(w.towns)) {
      if (t.fallen || w.residents(t.id, true).length < 3) continue;
      w.festivalToday[t.id] = hd.name; t.fair = { day: w.day, done: {}, who: feastRivals(w, t) };
      w.record("town_festival", `${t.name}에 ${hd.name}${jo(hd.name, "이/가").slice(hd.name.length)} 열려 온 마을 사람들이 광장에 모였다`, { town: t.id, imp: 3, wr: 0.8 });
    }
  }
  function newWeather(w) {
    const prev = w.weather && w.weather.kind, opts = WEATHER[w.season] || WEATHER.봄;
    const keep = prev && opts.some(([k]) => k === prev) && w.rng.next() < 0.4;
    const kind = keep ? prev : w.rng.choices(opts.map(([k]) => k), opts.map(([, p]) => p));
    w.weather = { kind, day: w.day };
  }
  const fine = (w) => !w.weather || w.weather.kind === "맑음";
  const wet = (w) => w.weather && ["비", "폭풍", "눈"].includes(w.weather.kind);
  /** 날씨가 바깥일에 주는 영향: 비·눈은 밭일을 줄이고 폭풍은 크게 줄인다 */
  const weatherWork = (w, job) => (job && (job.workplace === "fields" || job.seasonal) ? ({ 비: 0.75, 눈: 0.7, 폭풍: 0.4 }[(w.weather || {}).kind] || 1) : 1);
  function dayOf(n, w) { if (!n.today || n.today.day !== w.day) n.today = { day: w.day, intent: null, worked: 0, ate: {}, with: [] }; return n.today; }
  const OUTINGS = { 맑음: ["meadow", "river", "square", "hill"], 흐림: ["square", "tavern"], 비: ["tavern"], 눈: ["tavern", "square"], 폭풍: [] };
  /* 자주 간 곳에서 알게 되는 것 (관심은 일뿐 아니라 노는 데서도 자란다) */
  const HOBBY = { meadow: ["nature", "herb"], river: ["nature", "beast"], hill: ["knowledge", "star"], square: ["social", "news"], tavern: ["art", "food"] };
  const DREAM_AT = { mend: "tavern", home: "hill", pupil: "square", wander: "hill", quiet: "river", family: "meadow", fame: "square", wealth: "square", kindness: "square" };
  const hobby = (n, at) => { if (HOBBY[at]) gainExp(n, ...HOBBY[at], 0.3); };
  /** 이 사람이 쉬는 날 그곳에 끌리는 만큼: 사람마다 제 취향이 가장 크고, 성격 · 겨레 · 꿈 · 소질이 거든다 */
  function drawTo(n, at) {
    const t = n.traits, h = lhash(faceNo(n), Object.keys(HOBBY).indexOf(at), 17), own = { meadow: 0.6 + t.kindness * 0.8, river: 1.4 - t.ambition * 0.8, hill: 0.6 + t.ambition * 0.8, square: 0.6 + t.greed * 0.8, tavern: 0.6 + t.bravery * 0.8 }[at];
    return (0.15 + h * h * 2) * own * ((raceHas(n.race, "haunts") || []).includes(at) ? 1.7 : 1) * (n.dream && DREAM_AT[n.dream.id] === at ? 1.7 : 1) * flair(n, [HOBBY[at][0]]);
  }
  const hauntOf = (n) => maxBy(Object.keys(HOBBY), (at) => drawTo(n, at));
  function friendFor(w, n) {
    const c = w.residents(n.town, true).filter((m) => m !== n && m.controller !== "player" && opinion(n, m.id) >= 15 && (!m.life || ["rest", "chores", "play", "social"].includes(m.life.act)));
    if (n.spouse !== null && c.some((m) => m.id === n.spouse) && w.rng.next() < 0.4) return w.npcs[n.spouse];
    if (n.lover !== null && n.lover !== undefined && c.some((m) => m.id === n.lover) && w.rng.next() < 0.6) return w.npcs[n.lover];
    return c.length ? w.rng.choices(c, c.map((m) => opinion(n, m.id) + 10)) : null;
  }
  /* 하루 시계 (docs/DIVERSITY.md 8장): 사람마다 일어나고 일하고 자는 때가 다르다. 여는 때가 있는 일(JOBS.opens)은 그 일에 맞춰 일어나고, 없으면 제 잠대로 산다.
   * 시각 h는 하루가 시작하는 6시부터 30시(이튿날 6시)까지로 센다 */
  const clockH = (h) => ((h - 6) % 24 + 24) % 24 + 6, within = (h, a, len) => ((h - a) % 24 + 24) % 24 < len, WORK_LEN = 11;
  /** 타고난 잠: 일찍 깨는 사람(-)부터 밤이 편한 사람(+)까지. 겨레와 나이가 거든다 */
  const owl = (n) => { const lf = lifeFrac(n); return clamp((lhash(faceNo(n), 19, 3) + lhash(faceNo(n), 23, 11) - 1) * 2.4 + (raceHas(n.race, "late") || 0) + (lf > 0.7 ? -1 : lf < 0.4 ? 0.4 : 0), -2.5, 3); };
  /** 밤을 지키는 경비인가: 둘 이상이면 절반이 밤에 서고(밤이 편한 사람부터), 혼자면 그 사람의 잠에 달렸다 */
  function nightWatch(w, n) {
    const on = (m) => (JOBS[m.job] || {}).guard && m.alive && m.controller !== "player" && !m.at_war && !(m.jail > 0);
    if (!on(n)) return false;
    const g = w.residents(n.town, true).filter(on).sort((a, b) => owl(b) - owl(a) || a.id - b.id);
    return g.length > 1 ? g.indexOf(n) < g.length >> 1 : owl(n) > 0.4;
  }
  /** 이 사람의 하루: up 일어나는 때, len 깨어 있는 시간, from 일을 여는 때 */
  function clockOf(w, n) {
    if (!isAdult(n)) return { up: 6.5, len: 14.5, from: 8 };
    const J = JOBS[n.job] || {}, o = owl(n), len = 16.5 + (lhash(faceNo(n), 29, 7) - 0.5) * 1.6;
    const from = nightWatch(w, n) ? 19.5 : J.opens !== undefined && !n.retired ? J.opens + (J.seasonal ? { 여름: -1, 겨울: 1 }[w.season] || 0 : 0) + o * 0.3 : 8 + o;
    const lo = from + WORK_LEN - len + 0.5, hi = from - 1, nat = 6.3 + o;   /* 일을 마칠 때까지는 깨어 있고, 여는 때보다는 먼저 일어난다 */
    return { up: clamp(nat + 24 * Math.round(((lo + hi) / 2 - nat) / 24), lo, hi), len, from };
  }
  const asleepAt = (c, h) => !within(h, c.up, c.len);
  /** 지금 자고 있나 */
  function asleep(w, n) { const L = n.life; return L && L.day === w.day && !(L.until <= 6 + w.clock / 60) && !n.trip && !n.away && !n.at_war && n.controller !== "player" ? L.act === "sleep" : asleepAt(clockOf(w, n), 6 + w.clock / 60); }
  /** 이 시각이 이 사람의 어느 끼니때인가: 일어나서, 한나절 뒤, 저녁 무렵 */
  function mealAt(c, h) { for (const [k, at, len] of [["B", 0, 2.5], ["L", 5.5, 2], ["D", 12, 2.5]]) { let s = clockH(c.up + at); if (s > 27.5) s = 6;   /* 하루가 바뀌는 때에 걸리면 새 하루의 첫 끼니로 */ if (h >= s && h < s + len) return k; } return null; }
  /** 주점에 불이 켜져 있나 (요리사가 있는 마을은 요리사가 깨어 있을 때) */
  const tavernUp = (w, tid) => { const c = w.residents(tid, true).filter((m) => m.job === "cook" && m.controller !== "player"); return !c.length || c.some((m) => !asleep(w, m)); };
  /** 다음에 할 일 고르기 (한 시간 단위) */
  function planHour(w, n, h) {
    const t = dayOf(n, w), J = JOBS[n.job] || {}, tr = n.traits, C = clockOf(w, n);
    n.fatigue = n.fatigue ?? 0.2; n.mood = n.mood ?? moodBase(n);
    const dull = Math.max(0, Math.min(1, moodBase(n) + 0.3) - n.mood);   /* 기분을 끌어올릴 구석: 처진 사람이 놀러 나가고 사람을 찾는다 */
    if (asleepAt(C, h)) return { act: "sleep", hours: 1 };
    if (!isAdult(n)) {
      if (n.ill || n.age_days < adultAge(n.race) * DPY * 0.15) return { act: "rest", hours: 2 };   /* 아기는 집에 있다 */
      // 다 커 가는 아이는 낮에 부모의 일을 거든다 (그 일을 조금씩 익힌다)
      const par = h >= 8 && h < 16 && n.age_days >= adultAge(n.race) * DPY * 0.55 ? helpParent(w, n) : null;
      // 글방: 신전에 사제가 있으면 오전에 글을 배우고, 글을 깨친 뒤엔 셈을 배운다
      if (h >= 8 && h < 12 && !(w.holiday && w.holiday.kind === "rest") && n.age_days >= adultAge(n.race) * DPY * 0.35 && schoolSubject(n) && teacherIn(w, n.town) && w.rng.next() < schoolP(w, n)) return { act: "school", hours: 2 };
      if (par && w.rng.next() < 0.45) return { act: "help", hours: w.rng.randint(2, 3), par };
      return { act: h < 19 ? "kid" : "rest", hours: 2 };
    }
    const sick = n.health < 6 || !!n.ill, rainy = wet(w), outdoorJob = J.workplace === "fields";
    const slot = mealAt(C, h), eat = slot && !t.ate[slot];
    const intent = t.intent, holiday = w.festivalToday && w.festivalToday[n.town], restDay = w.holiday && w.holiday.kind === "rest";
    if (n.ill && n.ill.id !== "cold") return eat ? { act: "meal", hours: 1 } : { act: "rest", hours: 2 }; // 앓아누운 사람은 집에서 쉰다
    if (n.owe > 0 && h >= 8 && h < 17 && !(eat && slot === "L") && n.health >= 4) return { act: "help", hours: Math.min(3, n.owe), par: { job: "farmer" } };   // 얻어먹은 밥값: 밭일을 거든다 (13-1)
    const S = {};
    if (eat) S.meal = 3;
    const workHours = within(h, C.from, WORK_LEN);
    const lf = lifeFrac(n), aged = n.retired ? 0.12 : 1 - clamp((lf - 0.7) * 2.5, 0, 0.6); // 늙을수록 일이 준다. 일을 놓은 사람은 가끔 손을 보탤 뿐
    if (workHours) S.work = Math.max(0, (intent === "work" ? 1.7 : intent ? 0.7 : 1.0) * (0.75 + tr.ambition * 0.35 + tr.greed * 0.25) * (1 - n.fatigue) * (rainy && outdoorJob ? 0.55 : 1) * (t.worked >= 8 ? 0.15 : 1) * (sick ? 0.3 : 1) * (n.ill && ILLS[n.ill.id].hurt ? 0 : 1) * (n.grief ? 0.75 : 1) * aged * (holiday ? 0.15 : restDay ? 0.5 : 1));
    S.rest = n.fatigue * 1.4 + (rainy && !holiday ? 0.5 : 0) + (sick ? 1.2 : 0) + (n.ill ? 1.2 : 0) + (intent === "rest" ? 1 : 0) + (lf >= 0.8 ? 0.3 : 0) + 0.05;
    if (h >= 9 && h < 20) S.play = (fine(w) ? 0.9 : rainy ? 0.15 : 0.45) * (0.4 + dull * 1.4 + tr.bravery * 0.3) * (holiday && h >= 13 ? 4 : holiday ? 2 : restDay ? 1.5 : 1) * (intent === "social" ? 1.4 : 1);
    if (holiday && h >= 13) S.play = Math.max(S.play || 0, 3); // 잔치는 날씨와 상관없이 열린다
    if (S.play && (n.ill || n.grief)) S.play *= n.ill ? 0.15 : 0.35;
    S.social = (0.15 + tr.kindness * 0.3 + dull * 0.45) * (intent === "social" || intent === "help" ? 2 : 1) * (workHours ? 0.5 : h >= 15 ? 2 : 1);   /* 일을 마친 저녁에 사람을 찾는다 */
    if (h >= 9 && h < 18 && n.gold > 8) { const need = wantList(w, n).some((id) => (w.towns[n.town].stock || {})[id] > 0); S.shop = (need ? 0.8 : 0.1) + tr.greed * 0.2; }
    if (J.healer || tr.kindness > 0.75 || n.grief || lf >= 0.8) S.pray = 0.2 + (rainy ? 0.15 : 0) + (n.grief ? 0.35 : 0);
    if (n.grief) S.social *= 1.3; // 슬픔은 사람들 곁에서 달랜다
    S.chores = 0.25;
    const acts = Object.keys(S).filter((k) => S[k] > 0);
    const act = w.rng.choices(acts, acts.map((k) => S[k] ** 2));
    const hours = { work: w.rng.randint(2, 4), meal: 1, rest: w.rng.randint(1, 2), play: w.rng.randint(2, 3), social: w.rng.randint(1, 2), shop: 1, pray: 1, chores: 1 }[act];
    return { act, hours };
  }
  /** 글방 선생: 같은 마을의 사제, 없으면 글을 아는 어른 (일을 놓은 노인이 먼저) */
  function teacherIn(w, tid) {
    const c = w.residents(tid, true).filter((m) => isAdult(m) && !m.ill && m.controller !== "player" && knows(m, "letters") && !asleep(w, m));
    return c.find((m) => m.job === "priest" && !m.retired) || c.find((m) => m.retired) || c[0] || null;
  }
  /** 글방에 보내는 집: 부모가 글을 알거나 형편이 넉넉하면 자주, 밭일 손이 아쉬운 가난한 집은 가끔 */
  const schoolP = (w, n) => { const ps = n.parents.map((p) => w.npcs[p]).filter((p) => p && p.alive); return 0.08 + (ps.some((p) => knows(p, "letters")) ? 0.35 : 0) + (ps.reduce((s, p) => s + p.gold, 0) > 80 ? 0.15 : 0); };
  const schoolSubject = (n) => (!knows(n, "letters") ? "letters" : !knows(n, "reckoning") ? "reckoning" : null);
  /** 거들 부모: 같은 마을에서 지금 일하는 중인 부모 (일을 놓았거나 앓는 부모는 빼고) */
  function helpParent(w, n) {
    const ps = n.parents.map((p) => w.npcs[p]).filter((p) => p && p.alive && p.town === n.town && !p.trip && !p.away && !p.at_war && !p.retired && !p.ill && p.life && p.life.act === "work" && JOBS[p.job] && !JOBS[p.job].haul);
    return ps.length ? ps[n.id % ps.length] : null;
  }
  /** 할 일의 자리와 함께할 사람 정하기 */
  function placeFor(w, n, act) {
    if (act === "meal" && n.ill && n.ill.id !== "cold") return { place: "home" };
    if (act === "meal") return { place: (n.gold >= 3 && (n.traits.kindness > 0.4 || w.rng.next() < 0.5) && !wet(w) || n.gold >= 6) && tavernUp(w, n.town) ? "tavern" : "home" };
    if (act === "play") {
      if (w.festivalToday && w.festivalToday[n.town]) return { place: "square", feast: true }; // 잔치 날은 광장으로
      const o = OUTINGS[(w.weather || {}).kind] || OUTINGS.맑음; return { place: o.length ? w.rng.choices(o, o.map((at) => drawTo(n, at))) : "home", spot: w.rng.randint(0, 999) };
    }
    if (act === "social") { const f = friendFor(w, n); return f ? { place: w.rng.next() < 0.5 && tavernUp(w, n.town) ? "tavern" : "house", with: f.id, host: w.rng.next() < 0.5 ? n.id : f.id } : { place: "square" }; }
    if (act === "shop") return { place: "market" };
    if (act === "pray") return { place: "temple" };
    if (act === "work") return { place: "work" };
    if (act === "kid") return { place: w.rng.next() < 0.5 ? "square" : "home" };
    if (act === "help") return { place: "work" };
    if (act === "school") return { place: "temple" };
    return { place: "home" };
  }
  /** 한 시간을 산다: 할 일이 끝났으면 다음을 고르고, 지금 하는 일의 효과를 받는다 */
  function liveHour(w, n, h, m0) {
    const t = dayOf(n, w);
    if (!(n.fatigue >= 0)) n.fatigue = 0.2; if (!(n.mood >= 0)) n.mood = moodBase(n); // 처음이거나 친구에게 불려 와 아직 고른 적이 없는 사람
    // 점심·저녁 때가 되면 하던 일을 잠깐 멈추고 밥을 먹으러 간다 (자는 중이거나 이미 먹었으면 그대로)
    const slot = mealAt(clockOf(w, n), h), mealTime = !!slot && !t.ate[slot];
    const kept = n.life && n.life.appt && n.life.day === w.day && m0 < n.life.until;   /* 약속 자리에 있는 동안은 밥때도 잔치도 그 자리에서 */
    const hungryBreak = mealTime && !kept && isAdult(n) && n.life && !["meal", "sleep"].includes(n.life.act) && w.rng.next() < 0.8;
    // 잔치 날 오후: 하던 일을 놓고 광장으로
    const festBreak = !kept && isAdult(n) && w.festivalToday && w.festivalToday[n.town] && h >= 13 && h < 22 && n.life && !n.life.feast && !["sleep", "meal"].includes(n.life.act) && (w.rng.next() < 0.75 || Object.values((w.towns[n.town].fair || {}).who || {}).some((R) => R.some((r) => r[0] === n.id)));
    const rite = !n.ill && (!n.life || !n.life.rite) ? riteNow(w, n, h) : null;
    const ap = !rite && !kept && isAdult(n) && h >= 7 && h < 22 ? apptNow(w, n, h) : null;
    if (rite) {
      n.life = { act: "rite", until: m0 + 180, day: w.day, place: rite.place, rite: rite.id, spot: rite.id * 53 };
    } else if (ap) {
      const other = ap.a === n.id ? ap.b : ap.a;
      n.life = { act: APPT_KIND[ap.act].life || ap.act, until: m0 + 120, day: w.day, place: ap.place, with: other, appt: ap.id, spot: ap.id * 37 };
      if (ap.state === "planned" && w.npcs[other].controller !== "player") {
        ap.state = "kept"; adjust(n, other, 4); adjust(w.npcs[other], n.id, 4);
        if (w.rng.next() < 0.35) w.record("chat", `${jo(n.name, "과/와")} ${jo(w.npcs[other].name, "이/가")} 약속대로 ${apptDid(ap)}`, { actor: n.id, target: other, town: n.town, imp: 1, sent: 2, wr: 0 });
      }
    } else if (!n.life || m0 >= n.life.until || n.life.day !== w.day || hungryBreak || festBreak) {
      const { act, hours, par } = planHour(w, n, h);
      const pl = placeFor(w, n, act);
      n.life = { act, until: m0 + hours * 60, day: w.day, ...pl };
      if (par) { n.life.with = par.id; n.life.job = par.job; }
      // 친구를 불렀다: 그 사람도 같은 자리로 (자거나 일하는 중이 아니면)
      if (pl.with !== undefined) { const f = w.npcs[pl.with]; if (f && f.alive && f.controller !== "player" && !(f.life && f.life.appt && f.life.day === w.day) && !f.ill && w.rng.next() < 0.5) { f.life = { act: "social", until: n.life.until, day: w.day, place: pl.place, with: n.id, host: pl.host }; } else { delete n.life.with; delete n.life.host; } }   // 친구가 오지 않으면 혼자다
      // 놀러 가는 친구를 꼬드긴다 (맑은 날 무리 지어)
      if (act === "play" && fine(w)) { const f = friendFor(w, n); if (f && !(f.life && f.life.appt && f.life.day === w.day) && !f.ill && w.rng.next() < 0.6) { f.life = { act: "play", until: n.life.until, day: w.day, place: n.life.place, spot: n.life.spot, with: n.id }; n.life.with = f.id; } }
    }
    const L = n.life, ours = L.appt && w.player && L.with === w.player.id;
    if (L.appt && mealTime && L.act !== "meal") eatMeal(w, n, h, "home", slot);   /* 싸 온 것을 먹는다 */
    switch (L.act) {
      case "sleep": n.fatigue = Math.max(0, n.fatigue - 0.12); n.mood += (moodBase(n) - n.mood) * 0.05; break;
      case "work": t.worked += 1; if (root.Game && root.Game.siteHour && root.Game.siteHour(w, n)) t.site = (t.site || 0) + 1; n.fatigue = Math.min(1, n.fatigue + 0.09 * (1 + Math.max(0, lifeFrac(n) - 0.7) * 3)); n.mood = Math.max(0, n.mood - 0.025); break;
      case "school": { // 글방에서 배운다: 글은 80시간, 셈은 그 뒤 120시간쯤이면 깨친다
        const k = schoolSubject(n); if (!k) break;
        n.fatigue = Math.min(1, n.fatigue + 0.04);
        if (addXp(n, k, 1, k === "letters" ? 80 : 120)) w.record("learn", `${jo(n.name, "이/가")} ${w.towns[n.town].name} 신전 글방에서 ${k === "letters" ? "글을" : "회계를"} 익혔다`, { target: n.id, town: n.town, imp: 1, wr: 0, data: { skill: k, how: "school" } });
        break;
      }
      case "help": { // 부모 곁에서 일을 거든다: 그 직업의 기술이 조금씩 는다
        if (n.owe > 0) n.owe--;
        n.helped = n.helped || {}; n.helped[L.job] = (n.helped[L.job] || 0) + 1;
        for (const k of (JOBS[L.job] && JOBS[L.job].teaches) || []) addXp(n, k, 0.25 * knack(n, k));
        n.fatigue = Math.min(1, n.fatigue + 0.05); if (L.with !== undefined && w.npcs[L.with]) { adjust(n, L.with, 0.5); adjust(w.npcs[L.with], n.id, 0.5); } break;
      }
      case "meal": {   // 끼니 하나: 가방 먹을거리 → 집밥(곳간 곡식) → 가게 빵 → 주점 밥 (지시서 022)
        if (ours && m0 < L.until - 60) break;   /* 나와 먹기로 했으면 기다린다 */
        if (eatMeal(w, n, h, L.place, slot || undefined)) { lift(n, 0.08); n.fatigue = Math.max(0, n.fatigue - 0.05); }
        break;
      }
      case "rest": if (n.health < 6) useOwn(w, n, "heal"); n.fatigue = Math.max(0, n.fatigue - 0.15); n.health = Math.min(10, n.health + 0.04); n.mood += (moodBase(n) - n.mood) * 0.05; break;
      case "play":
        if (L.feast) { // 잔치: 광장에 모인 사람들끼리 가까워지고, 곳간에서 음식을 낸다
          const others = w.residents(n.town, true).filter((m) => m !== n && m.life && m.life.feast);
          if (others.length) { const o = w.rng.choice(others); adjust(n, o.id, 2); adjust(o, n.id, 1); }
          const tw = w.towns[n.town]; if (tw) tw.food = Math.max(0, tw.food - 0.15);
          drinkAle(w, n, tw);   // 잔치 술 한 잔
          lift(n, 0.2); break;
        }
        lift(n, 0.14); hobby(n, L.place); n.fatigue = Math.min(1, n.fatigue + 0.03); if (L.with !== undefined) { adjust(n, L.with, 1); maybePromise(w, n, L); } if (L.with !== undefined && w.rng.next() < 0.015) smallMoment(w, n, L); break;
      case "social": lift(n, 0.1); if (L.with !== undefined) { adjust(n, L.with, 2); const f = w.npcs[L.with], its = (JOBS[f && f.job] || {}).exp; if (its && its.length) gainExp(n, ...w.rng.choice(its), 0.3);   /* 친구의 일이 궁금해진다 */ if (w.rng.next() < 0.01) smallMoment(w, n, L); maybePromise(w, n, L); maybeGift(w, n, L); } break;
      case "rite": { const R = (w.rites || []).find((x) => x.id === L.rite); if (R && R.kind === "wedding") lift(n, 0.1); else n.mood = Math.max(0, n.mood - 0.02); break; }
      case "fish": lift(n, 0.12); hobby(n, "river"); { const tw = w.towns[n.town]; if (tw) { if (w.rng.next() < 0.12) stockAdd(tw, pickFish(w, tw, w.rng.next()), 1); else tw.food += 0.25; } } if (L.with !== undefined) adjust(n, L.with, 1); break;
      case "shop": { if (shopFor(w, n)) lift(n, 0.06); break; }
      case "pray": lift(n, 0.08); { const pr = w.residents(n.town, true).find((m) => m.job === "priest" && m !== n && m.controller !== "player"); if (pr && n.gold > 1) { n.gold -= 0.3; pr.gold += 0.3; } } break;
      case "chores": n.mood += (moodBase(n) - n.mood) * 0.03; break;
      default: break;
    }
  }
  /* 약속: 친구끼리 '며칠 뒤 몇 시에 어디서 무엇을 하자'를 정한다. 두 사람이 같은 약속을 보도록 세계에 하나의 목록(w.appts).
   *  { id, a, b, day, hour, act: fish|play|meal|shop|star|stroll, place: river|meadow|hill|tavern|market|square, date: 데이트인가, to: 미룬 약속의 새 번호, town, state: planned|kept|moved|broken, by }
   *  그날 그 시간이 되면 둘 다 그 자리로 간다. 바깥 약속은 비·눈·폭풍이면 미룬다. 드물게 한쪽이 바람맞히면 사이가 틀어진다.
   *  플레이어와의 약속은 story.js가 미션으로 보여 주고, 만났는지(그 시간에 곁에 갔는지)를 본다. */
  const APPT_KIND = { fish: { place: "river", word: "낚시하기로" }, play: { place: "meadow", word: "소풍 가기로" }, meal: { place: "tavern", word: "저녁을 먹기로" }, shop: { place: "market", word: "장 구경하기로" }, star: { place: "hill", word: "별을 보기로", life: "play" }, stroll: { place: "square", word: "광장을 산책하기로", life: "play" } };
  /** 둘이 무엇을 할까: 낚시 · 소풍 · 저녁은 누구나, 연인은 별을 보고, 셈 빠른 사람은 장을 보고, 말 많은 사람은 광장을 거닌다 */
  const apptAct = (w, a, b) => w.rng.choice(["fish", "play", "meal", ...(a.lover === b.id || a.spouse === b.id || a.traits.kindness > 0.75 ? ["star"] : []), ...(a.traits.greed > 0.6 ? ["shop"] : []), ...((a.traits.talk ?? 0.5) > 0.6 || lifeFrac(a) > 0.7 ? ["stroll"] : [])]);
  /** 몇 시에 만날까: 둘 다 깨어 있는 때 (없으면 늦더라도 여느 때에 나온다) */
  function apptHour(w, act, a, b) {
    const L = act === "meal" ? [18, 19, 17] : act === "star" ? [20, 21] : [10, 11, 12, 13, 14, 15, 16], ok = L.filter((h) => [a, b].every((x) => !x || x.controller === "player" || !asleepAt(clockOf(w, x), h))), c = ok.length ? ok : L;
    return act === "meal" || act === "star" ? c[0] : w.rng.choice(c);
  }
  function makeAppt(w, a, b, opt = {}) {
    w.appts = w.appts || [];
    const pending = (x) => w.appts.filter((p) => p.state === "planned" && (p.a === x.id || p.b === x.id)).length;
    if (pending(a) >= 2 || pending(b) >= 2) return null;
    const act = opt.act || apptAct(w, a, b), day = opt.day ?? w.day + w.rng.randint(1, 3), hour = opt.hour ?? apptHour(w, act, a, b);
    const ap = { id: (w.apptSeq = (w.apptSeq || 0) + 1), a: a.id, b: b.id, day, hour, act, place: opt.place || APPT_KIND[act].place, town: a.town, state: "planned", by: a.id, ...(opt.date ? { date: true } : {}) };
    w.appts.push(ap);
    return ap;
  }
  const apptWhen = (w, ap) => `${ap.day < w.day ? (ap.day === w.day - 1 ? "어제" : `${w.day - ap.day}일 전`) : ap.day === w.day ? "오늘" : ap.day === w.day + 1 ? "내일" : ap.day === w.day + 2 ? "모레" : `${ap.day - w.day}일 뒤`} ${ap.hour}시`;
  const apptText = (ap) => ({ fish: "냇가 낚시", play: "들판 소풍", meal: "주점 저녁 식사", shop: "장터 구경", star: "언덕 별 구경", stroll: "광장 산책" })[ap.act];
  const apptDid = (ap) => ({ fish: "냇가에서 낚시를 했다", play: "들판으로 소풍을 다녀왔다", meal: "주점에서 저녁을 먹었다", shop: "장터를 구경했다", star: "언덕에서 별을 보았다", stroll: "광장을 산책했다" })[ap.act];
  /** 이 사람의 지금 시간 약속 (지킬지 여기서 정해진다) */
  function apptNow(w, n, h) {
    const ap = (w.appts || []).find((p) => (p.state === "planned" || p.state === "kept") && p.day === w.day && h >= p.hour && h < p.hour + 1 && (p.a === n.id || p.b === n.id));
    if (!ap) return null;
    if (ap.state === "kept") return ap; // 먼저 온 사람이 이미 자리에 있다: 함께한다
    const other = w.npcs[ap.a === n.id ? ap.b : ap.a];
    if (!other || !other.alive || other.at_war || other.town !== n.town && other.controller !== "player") { ap.state = "broken"; return null; }
    if ((ap.place !== "tavern" && wet(w)) || (w.festivalToday && w.festivalToday[n.town])) { // 날씨가 궂거나 잔치 날이면 미룬다
      ap.state = "moved"; const nx = { ...ap, id: ++w.apptSeq, day: w.day + w.rng.randint(1, 2), state: "planned" }; delete nx.rung; ap.to = nx.id; w.appts.push(nx);
      if (w.rng.next() < 0.3) w.record("chat", `${jo(n.name, "과/와")} ${jo(other.name, "이/가")} ${w.weather.kind} 때문에 ${apptText(ap)}${jo(apptText(ap), "을/를").slice(apptText(ap).length)} 다음으로 미뤘다`, { actor: n.id, target: other.id, town: n.town, imp: 1, wr: 0 });
      return null;
    }
    if (other.controller === "player") return ap; // 플레이어 쪽 결과는 story.js가 정한다
    if (ap.flake === undefined) { // 바람맞히기: 무심하거나 욕심 많은 사람이 가끔
      const who = [n, other].find((x) => w.rng.next() < 0.04 + (1 - x.traits.kindness) * 0.06 + x.traits.greed * 0.03);
      ap.flake = who ? who.id : null;
    }
    if (ap.flake !== null) {
      ap.state = "broken"; const f = w.npcs[ap.flake], v = f.id === n.id ? other : n;
      adjust(v, f.id, -8);
      w.record("stood_up", `${jo(v.name, "이/가")} ${jo(f.name, "과/와")}의 약속(${apptText(ap)})에 나갔지만 ${jo(f.name, "은/는")} 끝내 오지 않았다`, { actor: f.id, target: v.id, town: n.town, imp: 2, sent: -3, wr: 0.1 });
      return null;
    }
    return ap;
  }

  /** 함께 있는 동안 가끔 가진 것을 선물한다 */
  function maybeGift(w, n, L) {
    const f = w.npcs[L.with]; if (!f || !n.inv || w.rng.next() > 0.01 || opinion(n, f.id) < 30) return;
    const id = Object.keys(n.inv).find((x) => !["hoe", "axe"].includes(x)); if (!id) return;
    invTake(n, id); invAdd(f, id); adjust(f, n.id, 6);
    const nm = (itemOf(id) || {}).name || id;
    w.record("gift", `${jo(n.name, "이/가")} ${f.name}에게 ${nm}${jo(nm, "을/를").slice(nm.length)} 선물했다`, { actor: n.id, target: f.id, town: n.town, imp: 1, sent: 3, wr: 0 });
  }
  /** 함께 있는 동안 가끔 다음 약속을 잡는다 */
  function maybePromise(w, n, L) {
    const f = w.npcs[L.with];
    if (!f || f.controller === "player" || w.rng.next() > 0.05 || opinion(n, f.id) < 20) return;
    const ap = makeAppt(w, n, f);
    if (ap && w.rng.next() < 0.4) w.record("chat", `${jo(n.name, "과/와")} ${jo(f.name, "이/가")} ${apptWhen(w, ap)}에 ${APPT_KIND[ap.act].word} 했다`, { actor: n.id, target: f.id, town: n.town, imp: 1, wr: 0 });
  }
  /** 작은 추억: 맑은 날의 소풍, 친구와의 저녁 (신문에 오르지 않는 생애의 작은 사건) */
  function smallMoment(w, n, L) {
    const f = w.npcs[L.with]; if (!f) return;
    const where = { meadow: "들판으로", river: "냇가로", hill: "언덕으로", square: "광장으로", tavern: "주점으로", house: "집으로" }[L.place] || "";
    const text = L.act === "play" ? `${jo(n.name, "과/와")} ${jo(f.name, "이/가")} ${where} 놀러 가 하루를 보냈다` : `${jo(n.name, "과/와")} ${jo(f.name, "이/가")} 저녁 내내 이야기꽃을 피웠다`;
    w.record(L.act === "play" ? "outing" : "chat", text, { actor: n.id, target: f.id, town: n.town, imp: 1, sent: 2, wr: 0 });
  }
  /** 시계가 지난 시간들을 산다 (clock은 06:00부터 흐른 분) */
  function lifeUntil(w, clock) {
    const upto = Math.min(24, Math.floor(clock / 60) + 1); // 그 시간이 시작될 때 할 일을 정한다
    while ((w.lifeDone || 0) < upto) {
      const b = w.lifeDone || 0, h = 6 + b, m0 = b * 60;
      haulHour(w, h, w.day * 1440 + m0);
      for (const n of w.npcs) if (n.alive && !n.at_war && n.jail === 0 && !n.outside && !n.trip && !n.away && n.controller !== "player") liveHour(w, n, h, m0);
      w.lifeDone = b + 1;
    }
  }
  // ---------------------------------------------------------------- 마을 재고 (실제 물건)
  /* 마을마다 t.stock{물건: 개수}. 일한 날 업무가 만드는 물건이 품질만큼 쌓이고(settleWork), 사람들이 장 보러 와서 산다(shop).
   * 값은 재고에 따라 오르내린다(stockPrice). 상하는 것(빵·고기·스튜)은 날마다 조금씩 준다. 주민도 가방 n.inv를 갖고 산 것을 쓴다.
   * 물건의 값·쓰임은 화면 쪽 아이템 표(Game.ITEMS)를 본다(없으면 팩·세계의 CONTENT.items). */
  const itemOf = (id) => (root.Game && root.Game.ITEMS && root.Game.ITEMS[id]) || CONTENT.items[id] || null;
  const itemVal = (id) => { const it = itemOf(id) || {}; return it.sell || (it.price ? it.price / 2 : 4); };
  const PERISH = new Set(["bread", "meat", "meal", "dish"]);
  /* 상하는 빠르기 (docs/ECONOMY.md 10-1): 먹을 것은 하루 1.5할씩 준다. 움에 두면 오래가는 뿌리 · 단단한 것은 하루 1.5푼. 밀(곳간)과 먹지 않는 것은 안 상한다.
   *  새로 생기는 먹을거리도 저절로 '빨리 상함'에 든다 */
  const KEEPS = new Set(["potato", "turnip", "pumpkin", "apple", "mushroom", "cheese", "mead"]);
  const rotRate = (id) => (id === GRAIN ? 0 : KEEPS.has(id) ? 0.015 : PERISH.has(id) || (itemOf(id) || {}).food ? 0.15 : 0);
  /** k개 가운데 하루에 상하는 개수: 기대값의 정수 부분 + 나머지는 확률로 (적게 쌓여도 천천히 상하는 것이 늘 하나씩 줄지 않게) */
  const rotCount = (w, id, k) => { const e = k * rotRate(id); return Math.min(k, Math.floor(e) + (w.rng.next() < e - Math.floor(e) ? 1 : 0)); };
  function stockAdd(t, id, k) { if (!t || !k || !itemOf(id)) return; t.stock = t.stock || {}; t.stock[id] = (t.stock[id] || 0) + k; }
  /** 만든 물건을 재고로: 어른 수만큼이 한도, 넘치면 버려진다 (짐꾼이 다른 마을로 실어 가야 한다) */
  /** 먹을 것을 만드는 일인가: 곡식을 기르거나(food) 레시피가 먹을거리를 내놓는다 */
  const feeds = (j) => !!j && (!!j.food || worksOf(j.id).some((x) => Object.keys(x.gives || {}).some((id) => (itemOf(id) || {}).food)));
  /* 원재료가 나오는 곳 (docs/ECONOMY.md 9 마 · 바). 만드는 일로 나오지 않는 레시피 재료는 모두 여기 있어야 한다(시험 'sources').
   *  by: 일하며 마을 시장에 내놓는 직업과 하루 확률(일한 만큼), wild: 들에서 캘 수 있다(재료가 없는 날 만드는 사람이 직접), out: 바깥 상단이 들여온다, ranch: 목장 */
  const SOURCES = {
    wheat: { by: ["@seasonal"] }, potato: { by: ["@seasonal"], p: 0.35 }, turnip: { by: ["@seasonal"], p: 0.35 }, fiber: { by: ["@seasonal"], p: 0.2, wild: true },
    meat: { by: ["adventurer"], p: 0.8, k: 3, wild: true, ranch: true }, hide: { by: ["adventurer"], p: 0.3, ranch: true }, herb: { by: ["adventurer"], p: 0.25, wild: true, out: true }, mushroom: { by: ["adventurer"], p: 0.2, wild: true },
    rough_gem: { by: ["adventurer"], p: 0.08 }, old_coin: { by: ["adventurer"], p: 0.08 },
    wood: { by: ["builder"], p: 0.4, wild: true }, stone: { by: ["builder"], p: 0.3, wild: true }, branch: { by: ["builder"], p: 0.2, wild: true },
    egg: { ranch: true }, milk: { ranch: true }, wool: { ranch: true }, yarn: { ranch: true },   // 목장 것 (고기 · 가죽도 돼지에서 난다): 팔린 값은 목동에게, 고기 · 가죽은 사냥꾼이 있으면 사냥꾼에게 (14-1)
    iron_bar: { out: true }, salt: { out: true }, spice: { out: true },
  };
  const OUT_RAW = Object.keys(SOURCES).filter((id) => SOURCES[id].out);
  /** 일한 날 원재료를 시장에 내놓는다 (SOURCES.by). 돈은 팔릴 때 내놓은 직업 사람에게 (makesItem) */
  /* 일의 고리 4단계: 재료의 성질과 산지 (docs/WORK_LOOP.md 4장). 같은 종류(base)의 다른 품종. 그 품종을 캐는 직업(finder)이 마을 근처에서 드물게 찾아내고(t.veins),
   *  처음엔 그 마을 시장에만 난다. 짐꾼이 실어 날라 퍼진다(cargoFor). 만들 때 쓰면 판(fx)과 완성도(q)가 바뀌고 물건에 재료 이름이 붙는다 */
  const MATS = {
    blue_iron: { base: "stone", job: "blacksmith", finder: ["adventurer", "builder"], fx: { rhythm: 0.8, timing: 0.8 }, q: 0.1, word: "청철", how: "단단해 다루기 어렵지만 날이 오래 간다", place: "바위 틈", say: "날이 쉽게 안 무뎌져요." },
    oak: { base: "wood", finder: ["builder"], fx: { rhythm: 1.15 }, q: 0.05, word: "참나무", how: "결이 곧아 잘 다듬어진다", place: "숲", say: "자루가 가볍고 손에 잘 붙어요." },
    moon_herb: { base: "herb", finder: ["farmer", "adventurer"], rare: 0.2, fx: { gauge: 1.15 }, q: 0.1, word: "달맞이풀", how: "약효가 진하고 순하게 우러난다", place: "들 가장자리" },   // 농부는 많아 드물게
    clear_gem: { base: "rough_gem", finder: ["adventurer", "jeweler"], rare: 0.5, fx: { timing: 0.85 }, q: 0.15, word: "푸른 원석", how: "맑아 값지지만 깨지기 쉽다", place: "강가 자갈" },
    silver: { base: "old_coin", finder: ["adventurer", "builder"], fx: { timing: 1.2 }, q: 0, word: "은", how: "무르고 빛이 맑아 다루기 쉽다", place: "바위 틈" },
    pine: { base: "wood", finder: ["builder"], fx: { rhythm: 1.25 }, q: -0.05, word: "소나무", how: "무르고 가벼워 다듬기 쉽지만 덜 단단하다", place: "솔숲", say: "가벼워서 하루 종일 들어도 덜 힘들어요." },
    red_iron: { base: "stone", job: "blacksmith", finder: ["builder", "adventurer"], fx: { timing: 1.1 }, q: 0.05, word: "적철", how: "녹이 잘 슬지 않는다", place: "붉은 흙 언덕", say: "비 맞혀도 녹이 안 슬어요." },
    dew_herb: { base: "herb", finder: ["adventurer", "farmer"], rare: 0.2, fx: { gauge: 0.9 }, q: 0.15, word: "이슬풀", how: "서늘해 열을 잘 내리지만 달이기 까다롭다", place: "골짜기 그늘" },
    red_cap: { base: "mushroom", finder: ["adventurer", "farmer"], rare: 0.2, fx: { gauge: 1.1 }, q: 0.05, word: "붉은 갓버섯", how: "향이 짙고 순하다", place: "참나무 그늘" },
    silk_grass: { base: "fiber", finder: ["farmer"], rare: 0.2, fx: { gauge: 1.1 }, q: 0.05, word: "비단풀", how: "실이 가늘고 질기다", place: "물가" },
    fire_gem: { base: "rough_gem", finder: ["adventurer", "jeweler"], rare: 0.3, fx: { timing: 0.75 }, q: 0.25, word: "불꽃 원석", how: "붉게 빛나 걸작이 나오기 쉽지만 결이 엇갈린다", place: "마른 개울 바닥" },
    black_wheat: { base: "wheat", finder: ["farmer"], rare: 0.2, fx: { rhythm: 1.1 }, q: 0.05, word: "흑밀", how: "고소하고 반죽이 잘 붙는다", place: "언덕 밭" },
    blue_egg: { base: "egg", finder: ["herder", "farmer"], rare: 0.3, fx: { timing: 1.1 }, q: 0.1, word: "푸른 달걀", how: "노른자가 짙고 잘 안 깨진다", place: "닭장" },
    goat_milk: { base: "milk", finder: ["herder"], fx: { gauge: 1.1 }, q: 0.1, word: "산양 젖", how: "진하고 고소하다", place: "산비탈 목장" },
    boar_meat: { base: "meat", finder: ["adventurer", "herder"], fx: { gauge: 0.9 }, q: 0.15, word: "멧돼지 고기", how: "질기지만 맛이 깊다", place: "덤불 숲" },
    red_turnip: { base: "turnip", finder: ["farmer"], rare: 0.2, fx: { gauge: 1.1 }, q: 0.05, word: "붉은 순무", how: "달고 단단하다", place: "개울가 밭" },
    purple_potato: { base: "potato", finder: ["farmer"], rare: 0.2, fx: { gauge: 1.1 }, q: 0.05, word: "자주 감자", how: "포슬포슬하고 색이 곱다", place: "모래 섞인 밭" },
  };
  const matsOf = (base, job) => Object.keys(MATS).filter((id) => MATS[id].base === base && (!MATS[id].job || MATS[id].job === job));   // 푸른 쇠는 대장간에서만
  const matIn = (bag) => Object.keys(bag || {}).find((id) => MATS[id]) || null;
  const VEIN = { p: 0.0003 };   // 찾는 직업 한 사람이 일한 날 하나에 (마을마다 품종 하나씩 한 번)
  /** 마을마다 처음부터 알려진 특산 품종 하나 (나머지는 찾아야 나온다). 옛 저장도 처음 일할 때 받는다 */
  function startVeins(w) {
    const r = new RNG(((w.seed || 1) * 131 + 17) >>> 0), taken = new Set(Object.values(w.towns).flatMap((t) => t.veins || []));
    for (const t of Object.values(w.towns)) {
      if (t.veins) continue;
      const free = Object.keys(MATS).filter((id) => !taken.has(id) && itemOf(id) && !(MATS[id].rare < 0.5));
      t.veins = free.length ? [free[Math.floor(r.next() * free.length)]] : []; t.veins.forEach((id) => taken.add(id));
    }
  }
  function supplyRaw(w, n, t, scale) {
    const J = JOBS[n.job] || {};
    if (t && !t.veins) startVeins(w);
    const vr = new RNG(((w.seed || 1) * 977 + (w.day || 0) * 7919 + [...String(n.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0)) >>> 0);   // 세상 난수 흐름은 건드리지 않는다
    if (t) for (const [id, M] of Object.entries(MATS)) {
      if (!M.finder.includes(n.job) || !itemOf(id)) continue;
      if ((t.veins || []).includes(id)) { if (vr.next() < 0.5 * Math.min(1, scale)) stockSupply(w, t, id, 1 + (vr.next() < 0.5 ? 1 : 0)); continue; }   // 산지: 찾는 직업이 일할 때 시장에 낸다
      if (vr.next() >= VEIN.p * (M.rare || 1)) continue;
      const first = !Object.values(w.towns).some((x) => (x.veins || []).includes(id));
      (t.veins = t.veins || []).push(id); stockSupply(w, t, id, 2);
      w.record("discovery", `${jo(n.name, "이/가")} ${t.name} 근처 ${M.place}에서 ${jo(M.word, "을/를")} ${first ? "처음 " : ""}발견했다. ${M.how}`, { actor: n.id, town: t.id, imp: first ? 5 : 3, wr: first ? 0.4 : 0.15, data: { item: id, how: "vein", first } });
    }
    for (const [id, S] of Object.entries(SOURCES)) {
      if (!S.by || id === GRAIN || !itemOf(id)) continue;
      if (!S.by.some((b) => b === n.job || (b === "@seasonal" && J.seasonal))) continue;
      if (J.seasonal && w.harvestMult() <= 0.3 && id !== "fiber") continue;   // 겨울 밭엔 거둘 것이 없다
      if (w.rng.next() < (S.p || 0.3) * Math.min(1, scale)) stockSupply(w, t, id, S.k || 1);   // 사냥은 열에 여덟 날 사슴 한 마리와 토끼 한 마리쯤 (고기 셋)
    }
  }
  /* 재료 사슬 (docs/ECONOMY.md 9 가): 만드는 일은 레시피 재료를 가방에서 쓰고, 모자란 만큼 시장(마을 재고)에서 그날 값에 산다.
   *  밀은 시장에 없으면 곳간에서 산다(값은 곳간 주머니 → 농부). 다른 재료 값은 그것을 내놓은 사람에게(paySale).
   *  재료가 없거나 살 돈이 없으면 그 일은 못 한다. 모든 레시피(새로 생긴 직업 것도)가 이 길을 지난다 */
  /** 제 밭 곡식을 가방에 쌓아 둔 이 마을 사람들 (사흘 먹을 것은 빼고 많은 순) */
  const grainBags = (w, t, not) => !t ? [] : w.residents(t.id, true).filter((m) => m !== not && m.controller !== "player" && ((m.inv || {})[GRAIN] || 0) > 3).sort((a, b) => b.inv[GRAIN] - a.inv[GRAIN]);
  /** 가방 곡식을 k섬까지 사 온다: 값 p는 판 사람에게. 산 섬 수 */
  function buyBagGrain(w, t, k, p, pay, not) {
    let got = 0;
    for (const m of grainBags(w, t, not)) { if (got >= k) break; const x = Math.min(k - got, Math.floor(m.inv[GRAIN] - 3)); invTake(m, GRAIN, x); gotPaid(w, m, x * p); pay(x * p); got += x; }
    if (got) stockSold(t, GRAIN, got);
    return got;
  }
  function inputsFor(w, n, t, wk) {
    let cost = 0; const miss = [];
    for (const [id, k] of Object.entries(wk.needs || {})) {
      if (!itemOf(id)) continue;
      const rest = Math.max(0, k - ((n.inv || {})[id] || 0)); if (!rest) continue;
      const have = ((t && t.stock) || {})[id] || 0, gran = id === GRAIN && t ? Math.floor(t.food || 0) + grainBags(w, t, n).reduce((s2, m) => s2 + Math.floor(m.inv[GRAIN] - 3), 0) : 0;
      if (have + gran < rest) { miss.push(id); continue; }
      cost += rest * stockPrice(w, t, id);
    }
    return { ok: !miss.length && cost <= Math.max(0, (n.gold || 0) - 3 * mealPrice(w, t)), cost, miss };   // 사흘 끼니 값은 남기고
  }
  /** 재료 품종: 시장에 그 품종이 넉넉하고 살 형편이면 그것을 (만든 것에 재료 이름이 붙는다) */
  /* 대표 음식: 같은 음식을 좋게 다섯 번(걸작은 두 번으로 센다) 지으면 그 사람네 음식으로 이름이 난다. 한 사람에 하나 */
  const SIG_N = 5;
  function dishName(id, mat) { const nm = itemOf(id).name, M = mat && MATS[mat], b = M && itemOf(M.base) && itemOf(M.base).name; return !M ? nm : b && nm.includes(b) ? nm.replace(b, M.word) : `${M.word} ${nm}`; }
  function dishDone(w, n, id, gid, mat) {
    const it = itemOf(id); if (!n || !it || !it.food || n.sig || (gid !== "good" && gid !== "master")) return null;
    const key = mat ? `${id}|${mat}` : id, d = (n.dish = n.dish || {}); d[key] = (d[key] || 0) + (gid === "master" ? 2 : 1);
    if (d[key] < SIG_N || sigOf(w, n.town, id)) return null;   // 한 마을에서 같은 음식은 먼저 이름난 한 사람만
    const t = w.towns[n.town], nm = dishName(id, mat); n.sig = { item: id, mat: mat || null, dish: nm, day: w.day }; n.fame = (n.fame || 0) + 1;
    w.record("signature", `${t ? t.name + "의 " : ""}${n.name}네 ${jo(nm, "이/가")} 유명해졌다`, { actor: n.id, town: n.town, imp: 4, wr: 0.5, data: { item: id, dish: nm } });
    return n.sig;
  }
  /** 이 마을에서 그 음식으로 이름난 사람 */
  /** 이 품종으로 지은 첫 걸작인가 (지난 걸작 기록을 본다) · 그 소식 글 */
  const firstMatWork = (w, mat) => !!(mat && MATS[mat]) && !w.events.some((e) => e && e.kind === "masterwork" && e.data && e.data.mat === mat);
  function matWorkText(w, n, wk, mat, tid) {
    const M = MATS[mat], id = Object.keys(wk.gives || {})[0], it = id && itemOf(id), t = w.towns[tid];
    const thing = !it ? wk.name : it.food ? dishName(id, mat) : `${jo(M.word, "으로/로")} 만든 ${it.name}`;
    return `${t ? t.name + "의 " : ""}${jo(n.name, "이/가")} 처음으로 ${jo(thing, "을/를")} 걸작으로 만들어 냈다`;
  }
  const sigOf = (w, town, id) => w.residents(town, true).find((x) => x.sig && x.sig.item === id) || null;
  const matPick = (w, n, t, id, k) => matsOf(id, n.job).find((m) => ((t && t.stock) || {})[m] >= k && (n.gold || 0) - 3 * mealPrice(w, t) >= stockPrice(w, t, m) * k) || null;
  function buyInputs(w, n, t, wk) {
    let used = null;
    for (const [id0, k] of Object.entries(wk.needs || {})) {
      const v = matPick(w, n, t, id0, k), id = v || id0; if (v) used = v;
      if (!itemOf(id)) continue;
      const own = Math.min(k, (n.inv || {})[id] || 0); if (own) invTake(n, id, own);
      let rest = k - own; if (!rest || !t) continue;
      const p = stockPrice(w, t, id), fromStock = Math.min(rest, (t.stock || {})[id] || 0);
      if (fromStock) { stockTake(t, id, fromStock); stockSold(t, id, fromStock); n.gold -= p * fromStock; paySale(w, t, id, p * fromStock, n, fromStock); rest -= fromStock; }
      if (rest && id === GRAIN) rest -= buyBagGrain(w, t, rest, p, (v) => { n.gold -= v; }, n);   // 밀은 제 밭 농부에게서 먼저 산다
      if (rest && id === GRAIN) { const k2 = Math.min(rest, Math.floor(t.food || 0)); t.food -= k2; n.gold -= p * k2; granPay(t, p * k2); stockSold(t, id, k2); }
    }
    return used;
  }
  /** 재료가 없어 일을 못 한 날: 모자란 재료를 마을에 '사러 왔다 못 산 것'으로 남기고(값이 오른다), 들에서 날 것이면 조금 캐 온다 */
  function gatherInputs(w, n, t, works) {
    const miss = new Set(works.flatMap((x) => inputsFor(w, n, t, x).miss));
    if (t) { t.missed = t.missed || {}; for (const id of miss) t.missed[id] = (t.missed[id] || 0) + 1; }
    const wild = [...miss].filter((id) => SOURCES[id] && SOURCES[id].wild);
    if (wild.length && w.rng.next() < 0.5) { const id = w.rng.choice(wild); invAdd(n, id, 1 + (w.rng.next() < 0.5 ? 1 : 0)); }
  }
  function stockSupply(w, t, id, k) {
    if (!t || !k) return;
    const cap = Math.max(4, w.residents(t.id, true).length);
    const room = Math.max(0, cap - ((t.stock || {})[id] || 0)), here = Math.min(k, room);
    stockAdd(t, id, here);
    const rest = k - here; if (rest <= 0) return;
    t.glut = t.glut || {}; t.glut[id] = (t.glut[id] || 0) + rest; // 넘친 것은 팔리지 않아 버려진다 (실어 갈 사람이 있으면 다른 마을로 간다)
  }
  function stockTake(t, id, k = 1) { if (!t || !t.stock || (t.stock[id] || 0) < k) return false; t.stock[id] -= k; if (!t.stock[id]) delete t.stock[id]; trimNamed(t.named, id, t.stock[id] || 0); return true; }
  /* 일의 고리 3단계: 만든 사람의 이름 (docs/WORK_LOOP.md 6장). 좋은 · 걸작 연장은 한 점씩 { id, by, q }로 따로 적는다.
   *  시장(t.named) · 플레이어 가방(ext.named)에 있고, 개수(stock · inv)를 넘지 않는다. 이름값만큼 더 비싸다 */
  const isNamed = (id) => !!(itemOf(id) || {}).tool;
  function trimNamed(list, id, have) { if (!list) return; let k = list.filter((x) => x.id === id).length; for (let i = list.length - 1; i >= 0 && k > have; i--) if (list[i].id === id) { list.splice(i, 1); k--; } }
  /** 이름값: 솜씨(좋은 +25% · 걸작 +50% · 거친 -40%)에 만든 사람의 명성(+2%씩, 25%까지) */
  const nameBonus = (w, x) => (x.q === "master" ? 0.5 : x.q === "good" ? 0.25 : x.q === "rough" ? -0.4 : 0) + (x.mat ? 0.2 : 0) + Math.min(0.25, (((w.npcs[x.by] || {}).fame) || 0) * 0.02);   // 품종 재료면 +20%
  const namedText = (w, x) => `${jo((w.npcs[x.by] || {}).name || "누군가", "이/가")} ${x.mat && MATS[x.mat] ? jo(MATS[x.mat].word, "으로/로") + " " : ""}만든 ${x.q === "master" ? "걸작 " : x.q === "good" ? "좋은 " : x.q === "rough" ? "거친 " : ""}${(itemOf(x.id) || {}).name || x.id}`;
  /* 값은 파는 사람이 부른다 (docs/ECONOMY.md 4-2, 지시서 021). 마을마다 물건마다 부르는 값 t.ask[물건].
   * 처음 값은 재고로 셈한 값(firstAsk). 하루 끝(priceDay)에 다 팔렸거나 사러 왔다 못 산 사람이 있으면 오르고, 어른 수만큼 쌓여 안 팔렸으면 내린다.
   * 만드는 데 드는 값(priceFloor) 아래로는 내리지 않는다. 사는 사람은 저마다 낼 마음(n.willPay)이 있어 그 이하일 때만 산다. 플레이어도 같은 값. */
  const PRICE_STEP = 0.08;
  function firstAsk(w, t, id) {
    const s = (t && t.stock && t.stock[id]) || 0, want = Math.max(3, (t ? w.residents(t.id, true).length : 8) / 3);
    return itemVal(id) * 1.5 * clamp(1.6 - (s / want) * 0.6, 0.6, 1.8);
  }
  /** 만드는 데 드는 값: 재료값 합(만든 개수로 나눔), 재료 없이 만드는 것은 itemVal의 절반. 바닥은 1닢 */
  function priceFloor(id) {
    let best = null;
    for (const x of CONTENT.works) {
      if (!x.gives || !(x.gives[id] > 0)) continue;
      const needs = Object.entries(x.needs || {}).filter(([nid]) => itemOf(nid));
      const c = needs.length ? needs.reduce((s, [nid, k]) => s + itemVal(nid) * k, 0) / x.gives[id] : itemVal(id) / 2;
      if (best === null || c < best) best = c;
    }
    return Math.max(1, best === null ? itemVal(id) / 2 : best);
  }
  function askOf(w, t, id) { if (!t) return firstAsk(w, t, id); t.ask = t.ask || {}; if (t.ask[id] == null) t.ask[id] = Math.max(priceFloor(id), firstAsk(w, t, id)); return t.ask[id]; }
  /** 이 마을에서 이 물건 한 개의 값 (사는 값) = 부르는 값 */
  function stockPrice(w, t, id) { return Math.max(1, Math.round(askOf(w, t, id))); }
  function otherPay(w, t) { const v = Object.entries((t && t.pay) || {}).filter(([j]) => JOBS[j] && !JOBS[j].food).map(([, x]) => x).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; }
  /* 바닥값은 그 마을 재료의 지금 값으로 (9 라): 밀이 오르면 빵 바닥도 오른다. 재료 값은 t.ask를 그대로 읽어 돌고 돌지 않게 한다 */
  function floorAt(w, t, id) {
    let best = null; const dish = isDish(id);
    for (const x of CONTENT.works) {
      if (!x.gives || !(x.gives[id] > 0)) continue;
      const needs = Object.entries(x.needs || {}).filter(([nid]) => itemOf(nid)); if (!needs.length) continue;
      const c = needs.reduce((s, [nid, k]) => s + (dish && !(((t && t.stock) || {})[nid] > 0) ? itemVal(nid) : ((t && t.ask) || {})[nid] ?? itemVal(nid)) * k, 0) / x.gives[id];   // 요리에 든 재료가 시장에 없으면 요리사가 제 손으로 구한 것이다 (13-2)
      if (best === null || c < best) best = c;
    }
    return best === null ? priceFloor(id) : Math.max(1, best);
  }
  const floorOf = (w, t, id) => (id === GRAIN ? priceFloor(id) : floorAt(w, t, id));
  function movePrice(w, t, id, dir) { const a = askOf(w, t, id) * (1 + dir * PRICE_STEP); t.ask[id] = Math.max(floorOf(w, t, id), a); }
  /** 팔린 것을 적는다 (주민·플레이어 모두): 하루 끝에 값을 고칠 때 본다 */
  function stockSold(t, id, k = 1) { if (!t) return; t.sold = t.sold || {}; t.sold[id] = (t.sold[id] || 0) + k; }
  /* 장날은 겨레마다 (RACES의 market: 날 수). 마을의 겨레는 그 마을을 세운 겨레(정의의 races 중 가장 큰 몫), 없으면 사람 */
  function townRace(w, town) {
    const d = allTownDefs(w).find((x) => String(x.id) === String(town)), r = d && (d.races || (d.race ? { [d.race]: 1 } : null));
    const top = r ? Object.entries(r).sort((a, b) => b[1] - a[1])[0] : null;
    return top && RACES[top[0]] ? top[0] : "human";
  }
  const marketEvery = (w, town) => (RACES[townRace(w, town)] || {}).market || 5;
  const marketDay = (w, town) => w.day % marketEvery(w, town) === 0;
  /* 가게는 늘: 기본 물건은 동나면 다음 날 짐꾼·상인이 한두 개 들여온다 */
  /* 시세 장사 (docs/ECONOMY.md 9-5): 주민도 싸게 사 두었다 비쌀 때 판다. 막는 조건 없이 성격 · 가진 돈 · 확률로.
   *  본 값은 물건마다 다섯 번까지 기억한다(n.seenAsk). 신중하면 기억 속 가장 싼 값 근처에서, 욕심 많고 겁 없으면 살짝 오르기만 해도 산다.
   *  쓸 수 있는 돈(지킬 돈을 뺀 나머지)의 2할까지만 산다. 팔 때는 시장에 맡겨 수수료 1할을 뗀다(resellPrice). 사 둔 것도 상한다. 크게 잃으면 한동안 덜 산다 */
  function remember(n, id, v) { const m = (n.seenAsk = n.seenAsk || {}); const a = (m[id] = m[id] || []); a.push(Math.round(v * 10) / 10); if (a.length > 5) a.shift(); const ks = Object.keys(m); if (ks.length > 4) delete m[ks[0]]; }
  function speculateDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen || !t.ask) continue;
      const ids = Object.keys(t.ask).filter((id) => itemOf(id) && rotRate(id) < 0.1 && id !== GRAIN && !itemOf(id).gen);   // 빨리 상하는 것은 사 두지 않는다. 도구 · 장비도 사 둔다 (10-2)
      if (!ids.length) continue;
      for (const n of w.residents(t.id, true)) {
        if (!isAdult(n) || n.controller === "player" || n.retired || n.jail > 0) continue;
        const tr = n.traits || {}, nerve = ((tr.greed ?? 0.5) + (tr.bravery ?? 0.5)) / 2;
        if (w.rng.next() < 0.5) {   // 시장에 들러 값을 본다: 눈여겨보던 물건을 주로 (가끔 새 물건)
          const mine = Object.keys(n.seenAsk || {}).filter((id) => ids.includes(id)), id = mine.length && w.rng.next() < 0.8 ? w.rng.choice(mine) : w.rng.choice(ids);
          for (const x of new Set([id, ...mine])) remember(n, x, t.ask[x]);
        }
        for (const [id, hd] of Object.entries(n.hold || {})) {   // 팔기
          if (hd.town !== t.id) continue;
          hd.k -= rotCount(w, id, hd.k);   // 사 둔 것도 상한다 (감자 · 무는 천천히)
          if (hd.k <= 0) { const R = (n.spec = n.spec || { win: 0, loss: 0, net: 0 }); R.loss++; R.net -= hd.cost; n.specShy = w.day; delete n.hold[id]; continue; }
          const sp = resellPrice(w, t, id), unit = hd.cost / hd.k, held = w.day - hd.day;
          const goal = sp >= unit * (1.05 + (tr.greed ?? 0.5) * 0.4), panic = sp < unit * 0.6 && w.rng.next() < (1 - (tr.bravery ?? 0.5)) * 0.15, tired = held > DPS * 2 && w.rng.next() < 0.05;
          if (!(goal || panic || tired) || (t.treasury || 0) < sp * hd.k) continue;
          const v = sp * hd.k, gain = v - hd.cost; t.treasury -= v; n.gold = (n.gold || 0) + v; stockAdd(t, id, hd.k); t.imp = t.imp || {}; t.imp[id] = (t.imp[id] || 0) + hd.k; delete n.hold[id];   // 맡긴 물건이 팔리면 값은 금고로 (수수료 1할이 남는다)
          const R = (n.spec = n.spec || { win: 0, loss: 0, net: 0 }); if (gain >= 0) R.win++; else { R.loss++; if (gain < -10) n.specShy = w.day; } R.net += gain;
          if (Math.abs(gain) >= 30) w.record("speculate", gain > 0 ? `${jo(n.name, "이/가")} 싸게 사 둔 ${jo(itemOf(id).name, "을/를")} 팔아 금화 ${Math.round(gain)}닢을 남겼다` : `${jo(n.name, "이/가")} ${jo(itemOf(id).name, "을/를")} 사 두었다가 금화 ${Math.round(-gain)}닢을 잃었다`, { actor: n.id, town: t.id, imp: 2, wr: 0.2, data: { id, gain: Math.round(gain) } });
        }
        if (Object.keys(n.hold || {}).length >= 2) continue;   // 사기
        const shy = n.specShy !== undefined && w.day - n.specShy < DPS * 2 ? 0.3 : 1;
        if (w.rng.next() >= 0.15 * ((tr.greed ?? 0.5) + (tr.ambition ?? 0.5)) * shy) continue;
        const cand = Object.entries(n.seenAsk || {}).filter(([id, a]) => a.length >= 3 && !(n.hold || {})[id] && ((t.stock || {})[id] || 0) > 0 && ids.includes(id));
        for (const [id, a] of cand) {
          const p = stockPrice(w, t, id), low = Math.min(...a), avg = a.reduce((x, y) => x + y, 0) / a.length, last = a[a.length - 1], prev = a[a.length - 2];
          const cheap = p <= low * (1 + 0.1 * nerve) && p < avg * (1 - 0.06 * (1 - nerve)), bounce = nerve > 0.6 && last < prev && p > last;   // 내리다 잠깐 오르면 따라 사는 사람
          if (!cheap && !bounce) continue;
          const free = (n.gold || 0) - keepOf(w, n) - Math.max(0, n.earn30 || 0) * 0.5;   // 꼭 남길 돈과 한 철 벌이의 반은 남긴다
          const k = Math.min(5, t.stock[id], Math.floor(Math.max(0, free) * (0.15 + 0.25 * nerve) / p)); if (k < 1) continue;
          stockTake(t, id, k); stockSold(t, id, k); n.gold -= p * k; paySale(w, t, id, p * k, n, k);
          n.hold = n.hold || {}; n.hold[id] = { k, cost: p * k, day: w.day, town: t.id };
          break;
        }
      }
    }
  }
  const BASIC_STOCK = ["grain", "bread", "salve", "hoe", "axe"];
  /** 하루 끝: 부르는 값 고치기 (장날엔 사고파는 사람이 많아 한 번 더), 기본 물건 들여오기 */
  function priceDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      t.askPrev = { ...(t.ask || {}) };   // 어제 값 (시장 수첩의 ▲▼ %, 9-5)
      const st = t.stock || {}, sold = t.sold || {}, missed = t.missed || {};
      const adults = w.residents(t.id, true).filter((n) => isAdult(n)).length;
      const reps = marketDay(w, t.id) ? 2 : 1;
      for (const id of new Set([...Object.keys(st), ...Object.keys(sold), ...Object.keys(missed)])) {
        if (!itemOf(id) || id === GRAIN) continue;   // 밀은 곳간을 보고 부른다 (granaryDay)
        const s = st[id] || 0;
        /* 못 산 사람만 있고 판 것이 없으면(아무도 안 판다) 처음 값의 두 배까지만 오른다: 들여올 사람에게 알리는 값 */
        const up = (sold[id] > 0 && s <= 0) || (missed[id] > 0 && askOf(w, t, id) < itemVal(id) * 3);
        const down = !up && !(sold[id] > 0) && s >= (rotRate(id) > 0.1 ? 1 : Math.max(1, adults));   // 빨리 상하는 것(요리 · 고기 · 우유 · 달걀)은 하루만 안 팔려도 내린다 (13-2 · 14-2)
        for (let r = 0; r < reps; r++) if (up) movePrice(w, t, id, 1); else if (down) movePrice(w, t, id, -1);
      }
      /* 비싸게 부를수록 더 들여온다 (평소 값의 몇 배인지만큼 더) */
      for (const id of BASIC_STOCK) if (itemOf(id) && !(st[id] > 0)) stockAdd(t, id, 1 + ((w.day + id.length + String(t.id).length) % 2) + Math.max(0, Math.floor(askOf(w, t, id) / (itemVal(id) * 1.5)) - 1));
      t.sold = {};
    }
  }
  /* 낼 마음: 사람마다 물건별 n.willPay[물건] (없으면 들은 값 = 그 마을 부르는 값). 최근 다섯 물건만 남긴다 */
  function setWill(n, id, v) { n.willPay = n.willPay || {}; delete n.willPay[id]; n.willPay[id] = Math.round(v * 100) / 100; const ks = Object.keys(n.willPay); if (ks.length > 5) delete n.willPay[ks[0]]; }
  /** 파는 값: 그 물건이 이미 넘치면 덜 쳐준다 */
  /** 사 둔 물건을 시장에 맡겨 팔 때: 부르는 값에서 시장 수수료 1할을 뗀다 (10-2) */
  function resellPrice(w, t, id) { return Math.max(1, Math.round(stockPrice(w, t, id) * 0.9 * 10) / 10); }
  function stockSellPrice(w, t, id) { return Math.max(1, Math.round(stockPrice(w, t, id) * 0.6)); }
  function stockDecay(w) { for (const t of Object.values(w.towns)) for (const id of Object.keys(t.stock || {})) if (rotRate(id)) { t.stock[id] -= rotCount(w, id, t.stock[id]); if (t.imp && t.imp[id] > t.stock[id]) t.imp[id] = t.stock[id];   /* 금고가 들여온 것도 상하면 없다: 이웃이 낸 것의 값을 금고가 받지 않게 (14-1) */ if (!(t.stock[id] > 0)) delete t.stock[id]; } }
  const invAdd = (n, id, k = 1) => { n.inv = n.inv || {}; n.inv[id] = (n.inv[id] || 0) + k; };
  const invTake = (n, id, k = 1) => { if (!n.inv || (n.inv[id] || 0) < k) return false; n.inv[id] -= k; if (!n.inv[id]) delete n.inv[id]; return true; };
  /** 그 물에 사는 것 [[물고기, 흔한 정도]]: 철 · 밤 · 비 · 땅의 기운에 더해, 마을마다 흔한 물고기가 다르다 (docs/DIVERSITY.md 8장) */
  function fishOdds(w, t) {
    const env = envOf(t), k = (w.weather || {}).kind, rain = k === "비" || k === "폭풍", night = w.clock >= 1020, h = [...String(t.id)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
    return Object.keys(CONTENT.items).filter((id) => CONTENT.items[id].fish).map((id, i) => { const F = CONTENT.items[id].fish; return [id, F.w * (F.s ? F.s[w.season] ?? 0.25 : 1) * ((F.env || {})[env] || 1) * (night ? F.night || 1 : 1) * (rain ? F.rain || 1 : 1) * Math.exp((lhash(w.seed, h, i) - 0.5) * 3)]; });   /* 마을 물마다 흔한 것이 갈린다 */
  }
  function pickFish(w, t, r) { const L = fishOdds(w, t); r *= L.reduce((a, [, v]) => a + v, 0); return (L.find(([, v]) => (r -= v) <= 0) || L[0])[0]; }
  /** 주민이 지금 사고 싶은 것: 먹을 것 → 약 → 일 도구 → (넉넉하면) 좋은 것 */
  function wantList(w, n) {
    const J = JOBS[n.job] || {}, inv = n.inv || {}, out = [];
    const foods = Object.keys(inv).filter((id) => (itemOf(id) || {}).food).reduce((s, id) => s + inv[id], 0);
    if (foods < 2) out.push("bread", ...Object.keys((w.towns[n.town] || {}).stock || {}).filter((id) => (itemOf(id) || {}).fish && w.towns[n.town].stock[id] > 0));   // 요리는 주점에서 저녁으로 먹는다 (13-2)
    if (n.health < 7) out.push("salve", "fever_tonic", "potion");
    if (J.seasonal && !inv.hoe) out.push("hoe");
    if ((J.workplace === "forge" || n.job === "builder") && !inv.axe) out.push("axe");
    const LUX = [...Object.keys(CONTENT.items).filter((id) => CONTENT.items[id].gen), "gem_ring", "gem", "mead"];
    const owned = LUX.filter((id) => inv[id]).length; // 좋은 것은 이미 가진 것은 또 사지 않고, 둘까지만
    if (spareOf(w, n) >= 3 && owned < 2) out.push(...LUX.filter((id) => !inv[id]));   // 025: 좋은 것은 쓸 돈(예산)이 남을 때
    return out;
  }
  /* ---------------------------------------------------------------- 돈은 오갈 뿐 (지시서 023, docs/ECONOMY.md 4-1 · 4-4 · 4-5 · 4-6)
   * 일로 받은 돈은 gotPaid로: 그날 번 것(today.earned)에 적어 하루 끝에 그 마을 그 일의 벌이(t.pay[직업])로 모은다 */
  /* 플레이어에게 갈 돈은 말없이 들어가지 않는다 (docs/WORK_STEPS.md 8장): 마주 앉아 받는 돈(hand)만 바로 받고, 가게 · 일꾼이 번 돈은 그 마을 돈궤(n.till)에 모인다 */
  function gotPaid(w, n, v, hand) { if (!n || !(v > 0)) return; if (n.controller === "player" && !hand) { const t = (n.till = n.till || {}); t[n.town] = (t[n.town] || 0) + v; } else n.gold = (n.gold || 0) + v; const d = dayOf(n, w); d.earned = (d.earned || 0) + v; }
  /** 이미 준 쪽을 떠난 돈 v(또는 물건 d.item)를 건넨다. 받는 사람이 플레이어면 사람이 주는 것(d.from)은 그 사람이 들고 찾아오고, 마을 · 나라가 주는 것(d.what)은 길드에 맡겨 둔다: Story가 Asteria.handTo를 채운다 */
  function handTo(w, n, v, d) { if (n.controller === "player" && root.Asteria.handTo) { root.Asteria.handTo(w, v, d); return; } if (v > 0) n.gold = (n.gold || 0) + v; if (d.item) invAdd(n, d.item); }
  /** 금고가 품삯을 내는 마을 일 */
  const TOWN_PAID = (J) => !!J && (J.guard || J.id === "courier" || J.id === "builder");
  const makesItem = (job, id) => worksOf(job).some((x) => x.gives && x.gives[id]) || (id === GRAIN && !!(JOBS[job] || {}).seasonal) || ((SOURCES[id] || {}).by || []).some((b) => b === job || (b === "@seasonal" && (JOBS[job] || {}).seasonal));
  /** 가게에서 팔린 값: 그 마을에서 그 물건을 만드는 사람에게 9할, 실어 나르는 짐꾼 · 상인에게 1할(없으면 만든 사람에게 다).
   *  만드는 사람이 없으면(실어 온 것 · 들여온 것) 짐꾼 · 상인에게 다, 그들도 없으면 금고(가게)로. 일손이 만든 것은 그 주인 몫 */
  function paySale(w, t, id, v, not, k = 1, by = null) {   /* by: 가판에서 손님에게 제 손으로 판 상인 (handwork.js). 1할은 그 사람이 바로 받는다 */
    if (!t || !(v > 0)) return;
    if (t.imp && t.imp[id] > 0) {   // 금고가 들여온 것이 팔리면 그 값은 금고로 돌아온다 (9 마)
      const u = Math.min(k, t.imp[id]), back = v * u / k; t.imp[id] -= u; if (!t.imp[id]) delete t.imp[id]; t.treasury = (t.treasury || 0) + back; v -= back; if (!(v > 0)) return;
    }
    const rs = w.residents(t.id, true).filter((m) => m !== not && isAdult(m) && m.controller !== "player");   /* 플레이어는 만든 것을 제 손으로 팔 때 값을 받는다 */
    const own = rs.filter((m) => makesItem(m.job, id)), makers = own.length || !(SOURCES[id] || {}).ranch ? own : rs.filter((m) => m.job === "herder"), carriers = rs.filter((m) => hauler(m) === "goods" || m.job === "merchant");
    const to = (m, x) => { const h = hireOfHand(w, m.id), b = h && w.npcs[h.boss]; if (b && b.alive && b.town === m.town) { gotPaid(w, b, x); h.share = (h.shareDay === w.day ? h.share || 0 : 0) + x; h.shareDay = w.day; } else gotPaid(w, m, x); };
    if (by) { const h = hireOfHand(w, by.id); if (h && w.npcs[h.boss].town === t.id) gotPaid(w, w.npcs[h.boss], v * 0.1); else gotPaid(w, by, v * 0.1, true); v *= 0.9; carriers.length = 0; }
    if (!makers.length) { if (carriers.length) to(w.rng.choice(carriers), v); else t.treasury = (t.treasury || 0) + v; return; }
    const cut = carriers.length ? v * 0.1 : 0;
    if (cut) to(w.rng.choice(carriers), cut);
    to(w.rng.choice(makers), v - cut);
  }
  /* 024 외상 · 그냥 해 주기 · 거절: 손님이 낼 돈이 없을 때 일하는 사람이 고른다.
   * 평판이 나쁘면(갇혔거나 · 수배됐거나 · 한 해 안에 빚을 떼먹었으면) 거절, 사이 ≥ 40이면 그냥(사이 +), 10~40이면 외상(작은 빚, 열흘 뒤 갚을 날, 이자 없음), 그 밖엔 거절.
   * 반환: "paid" · "free" · "credit" · "refuse" */
  const badName = (w, n) => n.jail > 0 || (n.flags && n.flags.has("wanted")) || (n.badDebt !== undefined && w.day - n.badDebt < DPY);
  function payOrCredit(w, worker, client, v, till) {   /* till: 가게 돈궤로 (마주 앉아 받는 돈이 아니다) */
    if (!client || !worker || client === worker || !(v > 0)) return "refuse";
    if ((client.gold || 0) >= v) { client.gold -= v; gotPaid(w, worker, v, !till); return "paid"; }
    if (badName(w, client)) return "refuse";
    const op = opinion(worker, client.id);
    if (op >= 40) { adjust(client, worker.id, 4); return "free"; }
    if (op < 10) return "refuse";
    w.debts = w.debts || [];
    const d0 = debtTo(w, client, worker);
    if (d0) { d0.left += v; d0.gold += v; return "credit"; }
    w.debts.push({ id: `credit:${w.day}:${client.id}:${worker.id}:${w.debts.length}`, from: worker.id, town: client.town, to: client.id, gold: v, left: v, interest: 0, due: w.day + 10, since: w.day, late: 0, nextLate: w.day + 10, credit: true });
    return "credit";
  }
  /** 세계 돈 (소지 + 금고 + 곳간 주머니 + 공사 · 조합 주머니). 바깥(w.outside)은 따로 */
  function worldMoney(w) {
    let s = 0;
    for (const n of w.npcs) if (n.alive) s += n.gold || 0;
    for (const t of Object.values(w.towns)) s += (t.treasury || 0) + (t.granPot || 0) + (t.worksPot || 0) + ((t.build && t.build.pot) || 0);
    for (const u of w.unions || []) s += u.chest || 0;
    for (const j of Object.values((w.roads && w.roads.work) || {})) s += j.pot || 0;
    for (const d of Object.values((w.land && w.land.townDev) || {})) s += (d.proj && d.proj.fund) || 0;
    for (const t of Object.values(w.towns)) for (const f of t.fixes || []) s += f.pay || 0;
    return s;
  }
  /* 바깥 문: 지도 길 끝(가장자리 마을)에 바깥 상단이 이레에 한 번쯤 들른다. 그림 없이 소식과 재고로.
   * 바깥 물건을 들여와 그 마을 가게(금고)에 팔고, 넘쳐 버려지던 것(t.glut)을 사 간다. 바깥 값은 날마다 ±1%씩 0.5~2배 사이에서 흔들린다 */
  const OUT_GOODS = ["iron_bar", "salt", "herb", "spice"];
  function outsideOf(w) { return (w.outside = w.outside || { gold: 30000, mult: {}, last: -99, open: true }); }
  function gateTowns(w) {
    const ts = Object.values(w.towns).filter((t) => !t.fallen), defs = allTownDefs(w).filter((d) => ts.some((t) => String(t.id) === String(d.id)) && d.pos);
    if (!defs.length) return [];
    const cx = defs.reduce((s, d) => s + d.pos[0], 0) / defs.length, cy = defs.reduce((s, d) => s + d.pos[1], 0) / defs.length;
    return defs.sort((a, b) => Math.hypot(b.pos[0] - cx, b.pos[1] - cy) - Math.hypot(a.pos[0] - cx, a.pos[1] - cy)).slice(0, 2).map((d) => ({ id: d.id, pos: d.pos, out: [d.pos[0] - cx, d.pos[1] - cy] }));
  }
  function outsideDay(w) {
    const O = outsideOf(w); if (!O.open) return null;
    for (const id of new Set([...OUT_GOODS, ...Object.keys(O.mult)])) O.mult[id] = clamp((O.mult[id] || 1) * (1 + w.rng.uniform(-0.01, 0.01)), 0.5, 2);
    if (w.day - O.last < 7 || w.rng.next() > 0.5) return null;
    const gs = gateTowns(w); if (!gs.length) return null;
    const t = w.towns[gs[(Math.floor(w.day / 7) + (w.seed | 0)) % gs.length].id]; if (!t) return null;
    O.last = w.day;
    const adults = Math.max(3, w.residents(t.id, true).filter(isAdult).length), sold = [], bought = [];
    const short = Object.keys(t.short || {}).filter((id) => SOURCES[id] && t.short[id] >= 2 && !OUT_GOODS.includes(id));   // 모자란 원재료도 들여온다 (9 마)
    for (const id of [...OUT_GOODS, ...short]) {   // 들여오기: 가게가 도매값에 산다 (금고에 있는 만큼)
      if (!itemOf(id)) continue;
      const p = Math.max(1, Math.round(itemVal(id) * (O.mult[id] = O.mult[id] || 1))), k = Math.min(Math.ceil(adults / 3) - ((t.stock || {})[id] || 0), Math.floor(Math.max(0, t.treasury || 0) / p));
      if (k <= 0) continue;
      t.treasury -= k * p; O.gold += k * p; stockAdd(t, id, k); t.imp = t.imp || {}; t.imp[id] = (t.imp[id] || 0) + k; sold.push(id);
    }
    for (const [id, k0] of Object.entries(t.glut || {})) {   // 사 가기: 넘쳐 버려지던 것을 만든 사람에게 값을 치른다
      if (!itemOf(id) || k0 < 1) continue;
      const p = Math.max(1, Math.round(itemVal(id) * (O.mult[id] = O.mult[id] || 1) * 0.5)), k = Math.min(Math.floor(k0), Math.ceil(adults / 2), Math.floor(O.gold / p));
      if (k <= 0) continue;
      O.gold -= k * p; paySale(w, t, id, k * p); bought.push(id);
    }
    { const g = t.food - adults * 30, p = Math.max(1, Math.round(stockSellPrice(w, t, GRAIN))), k = Math.floor(Math.min(g, adults, O.gold / p));   // 남는 곡식도 조금 사 간다 (8 나, 도매값)
      if (k >= 1) { O.gold -= k * p; t.food -= k; granPay(t, k * p); bought.push(GRAIN); } }
    { const p = Math.max(1, Math.round(itemVal("ale") * (O.mult.ale = O.mult.ale || 1) * 0.5)), k = Math.floor(Math.min(((t.stock || {}).ale || 0) - 2, O.gold / p));   // 남는 밀술도 사 간다
      if (k >= 1 && stockTake(t, "ale", k)) { stockSold(t, "ale", k); O.gold -= k * p; paySale(w, t, "ale", k * p, null, k); bought.push("ale"); } }
    t.glut = {};
    const nm = (ids) => ids.map((id) => (itemOf(id) || {}).name || id).join(" · ");
    w.record("outside_trade", `외부 상단이 ${t.name}에 들러${sold.length ? ` ${jo(nm(sold), "을/를")} 팔고` : ""}${bought.length ? ` 남아도는 ${jo(nm(bought), "을/를")} 사 갔다` : " 쉬어 갔다"}`, { town: t.id, imp: 2, wr: 0.3, data: { sold, bought } });
    return t.id;
  }
  /** 장보기: 마을 재고에서 하나 사 가방에 넣는다. 돈은 그 물건을 만드는 사람(없으면 상인)에게 */
  function shopFor(w, n, t = w.towns[n.town]) {
    if (!t || !t.stock) return null;
    let ask = 0;
    for (const id of wantList(w, n)) {
      if (!(t.stock[id] > 0)) { if (ask++ < 3 && itemOf(id) && !itemOf(id).gen) { t.missed = t.missed || {}; t.missed[id] = (t.missed[id] || 0) + 1; } continue; } // 사러 왔는데 없었다
      const price = stockPrice(w, t, id); if (n.gold < price) continue;
      { const it = itemOf(id) || {}, must = (it.food && (n.hunger >= 1 || price <= needCash(w, n))) || ["salve", "fever_tonic", "potion"].includes(id) || ((id === "hoe" || id === "axe") && price <= needCash(w, n));
        if (!must && price > spareOf(w, n)) continue; if (!must) spent(w, n, price); }   // 025: 꼭 드는 것이 아니면 그날 쓸 돈 안에서
      /* 배고프거나 많이 아프면 낼 마음의 1.5배까지는 낸다 (그렇게 산 날은 낼 마음을 바꾸지 않는다) */
      const need = ((itemOf(id) || {}).food && n.hunger >= 2) || (n.health < 4 && ["salve", "fever_tonic", "potion"].includes(id));
      const will = (n.willPay && n.willPay[id]) ?? price;
      if (price > will * (need ? 1.5 : 1)) { setWill(n, id, Math.min(n.gold, will * (1 + PRICE_STEP))); continue; }   // 비싸서 안 샀다: 다음엔 조금 더 낼 마음
      stockTake(t, id); invAdd(n, id); n.gold -= price; stockSold(t, id);
      if (price <= will) setWill(n, id, Math.max(1, will * (1 - PRICE_STEP / 2)));
      paySale(w, t, id, price, n);
      return id;
    }
    return null;
  }
  /** 시장에서 물건 하나를 산다 (11장). who가 사람이면 그 돈으로, null이면 마을 금고로. 꼭 남길 돈 위로만. 산 값을 돌려준다(못 사면 0) */
  function buyGoods(w, t, id, who) {
    if (!t || !(t.stock && t.stock[id] > 0)) return 0;
    let price = stockPrice(w, t, id);
    if (who ? (who.gold || 0) - keepOf(w, who) < price : (t.treasury || 0) < price) return 0;
    const ni = who && who.controller !== "player" ? (t.named || []).findIndex((x) => x.id === id && x.by !== who.id) : -1, nx = ni >= 0 ? t.named[ni] : null;
    if (nx && (who.gold || 0) - keepOf(w, who) >= price * (1 + nameBonus(w, nx))) {   // 이름난 연장: 살 형편이면 그것을 (값은 이름값만큼 더, 오래 간다)
      price = Math.round(price * (1 + nameBonus(w, nx))); t.named.splice(ni, 1);
      const mk = w.npcs[nx.by], nm = (itemOf(id) || {}).name || id;
      who.toolWear = nx.q === "master" ? -12 : -6;
      if (mk) adjust(who, mk.id, nx.q === "master" ? 6 : 3);
      w.record("named", `${jo(who.name, "이/가")} ${jo(namedText(w, nx), "을/를")} 샀다`, { actor: who.id, town: t.id, imp: 2, wr: 0.2, data: { item: id, name: nm, maker: nx.by, mk: mk ? mk.name : "누군가", q: nx.q, mine: !!mk && mk.controller === "player", ...(nx.mat ? { mat: MATS[nx.mat].word, say: MATS[nx.mat].say } : {}) } });
    }
    stockTake(t, id); stockSold(t, id);
    if (who) who.gold -= price; else t.treasury -= price;
    paySale(w, t, id, price, who || undefined); return price;
  }
  /** 사치품: 보석 · 반지 · 꿀술 · 세계에서 생긴 귀한 물건 가운데 시장에 있는 것 (비싼 것부터) */
  const luxIn = (w, t) => [...new Set(["gem_ring", "gem", "mead", ...Object.keys(CONTENT.items).filter((id) => CONTENT.items[id].gen)])].filter((id) => itemOf(id) && t && t.stock && t.stock[id] > 0).sort((a, b) => stockPrice(w, t, b) - stockPrice(w, t, a));
  /** 가진 것을 쓴다: 집에서 밥 먹을 때 먹을 것, 아플 때 약 */
  function useOwn(w, n, why) {
    const inv = n.inv || {};
    if (why === "eat" || why === "meal") { const f = Object.keys(inv).find((id) => (itemOf(id) || {}).food && !(n.hunger < 2 && worksOf(n.job).some((x) => (x.needs || {})[id])));   /* 제 일에 쓸 재료는 배를 곯을 때만 먹는다 */ if (f) { invTake(n, f); n.mood = Math.min(1, n.mood + 0.05); if (why === "eat") n.hunger = Math.max(0, n.hunger - 1); return f; } }   // meal: 끼니 하나로 센다(배고픔은 하루 끝에 끼니 수로)
    if (why === "heal") { const m = ["fever_tonic", "potion", "salve"].find((id) => inv[id]); if (m) { invTake(n, m); n.health = Math.min(10, n.health + ((itemOf(m) || {}).heal || 3)); return m; } }
    return null;
  }

  // ---------------------------------------------------------------- 모자람과 넘침, 그리고 길 위의 사람들
  /* 장 보러 왔다가 못 산 것(t.missed)이 이어지면 모자람(t.short{물건: 날수}). 모자라면
   *  - 그 물건을 만드는 사람은 그 일을 더 자주 하고(rWork),
   *  - 마을에 만드는 사람이 없으면 그 기술을 아는 주민이 부업으로 거든다(shortDay),
   *  - 짐꾼이 넘치는 마을에서 실어 온다(haulHour).
   * 길(w.trips): { id, by, kind: goods|people, from, to, path[마을], len(칸), t0, t1(절대 분), cargo{}, riders[], back }
   *  사람은 길 위에 있는 동안 n.trip을 갖고 마을 주민 수에서 빠진다. 화면은 tripPoint로 길 위 자리를 그린다.
   *  마차가 있는 마을에서 떠나는 사람은 기다렸다(w.waiting) 마차를 탄다. 마차가 없으면 혼자 걷다 길에서 고생하기도 한다. */
  const absMinOf = (w) => w.day * 1440 + w.clock;
  const townPosOf = (w, id) => { const d = allTownDefs(w).find((t) => t.id === id); return d && d.pos; };
  /** 길로 이어진 마을들 사이의 가장 짧은 길 (마을 id 목록과 길이) */
  function routeOf(w, a, b) {
    if (a === b) return { path: [a], len: 0 };
    const defs = allTownDefs(w).filter((t) => w.towns[t.id] && t.pos), adj = {};
    const link = (x, y) => { if (!x || !y || x === y) return; (adj[x] = adj[x] || new Set()).add(y); (adj[y] = adj[y] || new Set()).add(x); };
    for (const t of defs) for (const r of t.roads || []) if (defs.some((d) => d.id === r)) link(t.id, r);
    for (const t of defs) if (!adj[t.id]) { const near = defs.filter((d) => d.id !== t.id).sort((p, q) => Math.hypot(p.pos[0] - t.pos[0], p.pos[1] - t.pos[1]) - Math.hypot(q.pos[0] - t.pos[0], q.pos[1] - t.pos[1]))[0]; if (near) link(t.id, near.id); }
    const pos = {}; for (const t of defs) pos[t.id] = t.pos;
    const D = { [a]: 0 }, prev = {}, done = new Set();
    for (;;) {
      let u = null; for (const k of Object.keys(D)) if (!done.has(k) && (u === null || D[k] < D[u])) u = k;
      if (u === null) return pos[a] && pos[b] && Object.values(w.towns).some((t) => t.fallen) ? { path: [a, b], len: Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]) * 1.3 } : null;   /* 하나뿐인 길이 막혔으면 들판을 질러 간다 */
      if (u === b) break;
      done.add(u); if (u !== a && w.towns[u].fallen) continue;   /* 마왕군이 눌러앉은 마을은 지나가지 않는다 */
      for (const v of adj[u] || []) { const d = D[u] + Math.hypot(pos[u][0] - pos[v][0], pos[u][1] - pos[v][1]); if (D[v] === undefined || d < D[v]) { D[v] = d; prev[v] = u; } }
    }
    const path = [b]; while (path[0] !== a) path.unshift(prev[path[0]]);
    return { path, len: D[b] };
  }
  const ROAD_SPEED = 0.7; // 한 분에 0.7칸 (수레·마차)
  /** 마을의 배치 번호 0~3 (game.js LAY). 새로 만든 세계에만 있고, 예전 저장은 모두 0 */
  const townLay = (w, id) => { if (!(w.land || {}).lay) return 0; const i = CONTENT.towns.findIndex((t) => t.id === id); return ((w.seed >>> 0) + (i >= 0 ? i : parseInt(String(id).replace(/\D/g, ""), 10) || 0)) % 4; };
  /** 두 마을 사이에 마차가 지나는 선 (칸 좌표들): 곧게 낸 길(w.land.roadLines, docs/TOWN_GROWTH.md 14)이 있으면 그 꺾임을 따라가고, 없으면 곧장 간다 */
  function roadLineOf(w, a, b) {
    const pa = townPosOf(w, a), pb = townPosOf(w, b); if (!pa || !pb) return null;
    const L = ((w.land || {}).roadLines || {})[a < b ? `${a}|${b}` : `${b}|${a}`];
    if (!L || L.length < 2) return [pa, pb];
    const P = a < b ? L : [...L].reverse(), north = ([cx, cy], g, id) => { const e = cx + (townLay(w, id) & 1 ? 2 : 3); return g[0] === cx && g[1] < cy ? [[cx, cy - 4], [e, cy - 4], [e, g[1]]] : []; };   /* 북쪽 어귀는 대장간 뒤라 그 옆 틈으로 돌아 나간다 (뒤집힌 마을은 틈이 한 칸 왼쪽) */
    return [pa, ...north(pa, P[0], a), ...P, ...north(pb, P[P.length - 1], b).reverse(), pb];
  }
  /** 길 위의 자리 [x, y, 가는 쪽 dx, dy] (아직 떠나지 않았으면 떠날 마을). 걸리는 시간은 길 모양과 상관없이 같다 */
  function tripPoint(w, tr, now = absMinOf(w)) {
    const ids = tr.path.filter((id) => townPosOf(w, id));
    if (!ids.length) return null;
    const f = clamp((now - tr.t0) / Math.max(1, tr.t1 - tr.t0), 0, 1), size = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    let d = f * (tr.len || 0);
    for (let i = 0; i + 1 < ids.length; i++) {
      const s = size(townPosOf(w, ids[i]), townPosOf(w, ids[i + 1]));
      if (d > s && i + 2 < ids.length) { d -= s; continue; }
      const L = roadLineOf(w, ids[i], ids[i + 1]); let sum = 0; for (let k = 0; k + 1 < L.length; k++) sum += size(L[k], L[k + 1]);
      let e = (s ? Math.min(1, d / s) : 1) * sum, k = 0; while (k + 2 < L.length && e > size(L[k], L[k + 1])) e -= size(L[k], L[k + 1]), k++;
      const p = L[k], q = L[k + 1], n = size(p, q), r = n ? Math.min(1, e / n) : 1;
      return [p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r, q[0] - p[0], q[1] - p[1]];
    }
    const P = townPosOf(w, ids[0]); return [P[0], P[1], 0, 0];
  }
  const stockWant = (w, t) => Math.max(3, w.residents(t.id, true).length / 3);
  const stockCap = (w, t) => Math.max(4, w.residents(t.id, true).length);
  /** 하루 한 번: 못 산 것 → 모자람, 넘친 것 정리, 모자란 물건을 거들 사람 */
  function shortDay(w) {
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const missed = t.missed || {}, sh = (t.short = t.short || {});
      for (const id of Object.keys(sh)) if (!missed[id] || (t.stock || {})[id] > 0) { sh[id] -= 2; if (sh[id] <= 0) delete sh[id]; }
      for (const id of Object.keys(missed)) if (!((t.stock || {})[id] > 0)) sh[id] = (sh[id] || 0) + 1;
      t.missed = {}; t.glut = {};
      // 이레 넘게 모자란데 마을에 만드는 사람이 없으면, 그 일을 아는 사람이 부업으로 거든다
      for (const [id, d] of Object.entries(sh)) {
        if (d < 7 || w.rng.next() > 0.2) continue;
        const makes = (jid) => worksOf(jid).some((x) => x.gives && x.gives[id]);
        const people = w.residents(t.id, true).filter((n) => n.controller !== "player");
        if (people.some((n) => makes(n.job) || (n.side && makes(n.side)))) continue;
        const jobs = CONTENT.jobs.filter((j) => w.jobOpen(j.id) && makes(j.id) && (j.teaches || []).length);
        const who = people.filter((n) => !n.side && !n.pioneer && jobs.some((j) => knows(n, j.teaches[0])));
        if (!who.length) {
          // 아는 사람도 없으면: 두 이레 넘게 동난 물건은 누군가 어깨너머로 익혀 만들기 시작한다 (요리사·먹을 것 만드는 사람이 먼저)
          const all = CONTENT.jobs.filter((j) => makes(j.id) && (j.teaches || []).length && !j.ended);
          const cand = people.filter((n) => isAdult(n) && !n.side && !n.pioneer && !n.retired && !n.ill);
          if (d < 14 || !all.length || !cand.length) continue;
          const j = all[0], n = maxBy(cand, (x) => (JOBS[x.job] && JOBS[x.job].food ? 1 : 0) + (x.job === "cook" ? 1 : 0) + x.traits.ambition + x.traits.kindness * 0.5);
          learn(n, j.teaches[0]); n.side = j.id;
          if (!w.jobOpen(j.id)) w.jobsOpen = [...new Set([...(w.jobsOpen || []), j.id])];
          const nm = (itemOf(id) || {}).name || id;
          w.record("side_job", `${t.name}에 ${nm}${jo(nm, "이/가").slice(nm.length)} 동난 지 오래되자, ${jo(n.name, "이/가")} 어깨너머로 ${(KNOW(j.teaches[0]) || {}).name || j.name}${jo((KNOW(j.teaches[0]) || {}).name || j.name, "을/를").slice(((KNOW(j.teaches[0]) || {}).name || j.name).length)} 익혀 ${jo(nm, "을/를")} 만들기 시작했다`, { actor: n.id, town: t.id, imp: 3, wr: 0.2, data: { job: j.id, item: id, learned: true } });
          continue;
        }
        const n = maxBy(who, (x) => x.traits.kindness + x.traits.ambition * 0.5), j = jobs.find((x) => knows(n, x.teaches[0]));
        n.side = j.id;
        const nm = (itemOf(id) || {}).name || id;
        w.record("side_job", `${t.name}에 ${nm}${jo(nm, "이/가").slice(nm.length)} 동나자 ${jo(n.name, "이/가")} ${j.name} 일을 부업으로 시작했다`, { actor: n.id, town: t.id, imp: 2, wr: 0.1, data: { job: j.id, item: id } });
      }
    }
  }
  /** 실어 갈 것: from에서 남는 것 → to에 모자란 것 (넘치는 것도) */
  function cargoFor(w, from, to, cap) {
    const out = {}, s = from.stock || {}, d = to.stock || {}, sh = to.short || {};
    const want = stockWant(w, to), keep = stockWant(w, from), room = stockCap(w, to);
    const ids = Object.keys(s).filter((id) => itemOf(id)).sort((a, b) => (sh[b] || 0) - (sh[a] || 0) || (s[b] - s[a]));
    let left = cap;
    for (const id of ids) {
      if (left <= 0) break;
      const spare = Math.floor(s[id] - keep), need = Math.ceil((sh[id] ? want * 1.5 : want) - (d[id] || 0));
      const k = Math.min(spare, need, left, room - (d[id] || 0));
      if (k > 0) { out[id] = k; left -= k; }
    }
    return out;
  }
  const cargoScore = (w, from, to, c) => Object.entries(c).reduce((s, [id, k]) => s + k * ((to.short || {})[id] ? 3 : 1), 0);
  /** 두 마을 사이 모자라고 넘치는 짝의 수 (짐꾼 직업의 수요) */
  function tradeGaps(w) {
    const open = Object.values(w.towns).filter((t) => !t.fallen && w.residents(t.id, true).length >= 3);
    let n = 0;
    for (const to of open) for (const id of Object.keys(to.short || {})) if (to.short[id] >= 3 && open.some((f) => f !== to && ((f.stock || {})[id] || 0) > stockWant(w, f) + 1)) n++;
    return n;
  }
  /** 길 위에서 걸리는 분: 구간마다 길 등급만큼 빠르다 */
  function routeMins(w, r, speed = ROAD_SPEED) {
    let m = 0; const P = r.path.map((id) => townPosOf(w, id));
    for (let i = 0; i + 1 < r.path.length; i++) { const a = P[i], b = P[i + 1]; if (!a || !b) continue; m += Math.hypot(b[0] - a[0], b[1] - a[1]) / (speed * roadMult(w, r.path[i], r.path[i + 1])); }
    return Math.round(m || r.len / speed);
  }
  const hauler = (n) => { const J = JOBS[n.job]; return J && J.haul; };
  const tripOf = (w, n) => (w.trips || []).find((t) => t.id === n.trip);
  function startTrip(w, n, kind, from, to, t0, opt = {}) {
    const r = routeOf(w, from, to); if (!r || r.len <= 0) return null;
    const tr = { id: (w.tripSeq = (w.tripSeq || 0) + 1), by: n.id, kind, from, to, path: r.path, len: Math.round(r.len), t0, t1: t0 + routeMins(w, r, opt.speed || ROAD_SPEED), cargo: opt.cargo || {}, riders: opt.riders || [], back: !!opt.back };
    (w.trips = w.trips || []).push(tr);
    n.trip = tr.id; for (const id of tr.riders) if (w.npcs[id]) w.npcs[id].trip = tr.id;
    return tr;
  }
  const cargoText = (c) => Object.entries(c).map(([id, k]) => `${(itemOf(id) || {}).name || id} ${k}개`).join(", ");
  /** 도착: 짐을 풀어 팔고(짐꾼), 손님을 내려 주고(마부), 돌아갈 길을 잡는다 */
  function arrive(w, tr, now) {
    w.trips = w.trips.filter((x) => x !== tr);
    const n = w.npcs[tr.by], to = w.towns[tr.to], from = w.towns[tr.from];
    const riders = tr.riders.map((id) => w.npcs[id]).filter(Boolean);
    if (n) n.trip = null;
    for (const r of riders) r.trip = null;
    if (tr.kind === "walk") { // 혼자 걸어온 길
      if (n && n.alive && tr.trouble) roadTrouble(w, n, to || from, tr.trouble);
      if (n && n.alive) land(w, n, tr.to, null);
      return;
    }
    if (!n || !n.alive || !to || to.fallen) return;
    n.heard = n.heard || {}; if (from) n.heard[from.id] = { day: w.day, stock: { ...(from.stock || {}) }, ask: { ...(from.ask || {}) } }; // 떠나온 마을 소식을 갖고 온다
    if (tr.sup) { dropCrate(w, n, tr.sup); tr.cargo = {}; }   // 군대로 가는 상자
    if (tr.kind === "goods" && Object.keys(tr.cargo).length) {
      let got = 0;   // 실어 온 짐은 그 마을 가게(금고)가 도매값에 산다. 금고에 있는 만큼만 (지시서 023)
      for (const [id, k] of Object.entries(tr.cargo)) { got += stockSellPrice(w, to, id) * k; stockAdd(to, id, k); if (to.short && to.short[id]) to.short[id] = Math.max(0, to.short[id] - k); }
      got = Math.min(got, Math.max(0, to.treasury || 0)); to.treasury = (to.treasury || 0) - got; gotPaid(w, n, got); addXp(n, (JOBS[n.job].teaches || [])[0], 2);
      if (w.rng.next() < 0.35) w.record("haul", `${JOBS[n.job].name} ${jo(n.name, "이/가")} ${from ? from.name + "에서 " : ""}${cargoText(tr.cargo)}${jo(cargoText(tr.cargo), "을/를").slice(cargoText(tr.cargo).length)} 싣고 ${to.name}에 왔다`, { actor: n.id, town: to.id, imp: 1, wr: 0, data: { cargo: tr.cargo, from: tr.from } });
    }
    for (const r of riders) if (r.alive && r.controller !== "player") land(w, r, to.id, n);
    if (tr.back) return; // 집에 돌아왔다
    // 돌아갈 길: 늦었으면 하룻밤 묵고 이튿날 아침에
    const h = Math.floor((now % 1440) / 60) + 6, t0 = h < 17 ? now + 30 : (Math.floor(now / 1440) + 1) * 1440 + 60;
    const home = w.towns[tr.from];
    if (!home || home.fallen) { w.move(n, to.id); return; }
    const cap = 6 + 2 * skillLv(n, (JOBS[n.job].teaches || [])[0] || ""), cargo = tr.kind === "goods" ? cargoFor(w, to, home, cap) : {};
    const back = tr.kind === "people" ? (w.waiting || []).filter((x) => x.to === home.id && w.npcs[x.id] && locOf(w.npcs[x.id]) === to.id && !w.npcs[x.id].trip).slice(0, 4).map((x) => x.id) : [];
    buyCargo(w, n, to, cargo);
    for (const id of back) { const r = w.npcs[id]; const fare = Math.min(r.gold, 6 + Math.round(tr.len / 25)); r.gold -= fare; n.gold += fare; }
    startTrip(w, n, tr.kind, to.id, home.id, t0, { cargo, riders: back, back: true });
  }
  function buyCargo(w, n, t, cargo) {
    for (const [id, k] of Object.entries(cargo)) {
      const price = stockSellPrice(w, t, id); let got = 0;
      while (got < k && n.gold >= price && stockTake(t, id)) { n.gold -= price; paySale(w, t, id, price, n); got++; }
      if (got) cargo[id] = got; else delete cargo[id];
    }
  }
  /** 시간마다: 도착을 보고, 아침 7시엔 짐꾼·마부가 길을 나선다 */
  function arriveDue(w, now = absMinOf(w)) { for (const tr of [...(w.trips || [])]) if (tr.t1 <= now) arrive(w, tr, now); }
  function haulHour(w, h, now) {
    arriveDue(w, now);
    // 혼자 기다리다 지친 사람은 걸어서 떠난다
    w.waiting = (w.waiting || []).filter((x) => { const r = w.npcs[x.id]; return r && r.alive && r.going && (x.from === undefined || locOf(r) === x.from) && locOf(r) !== x.to; }); // 그새 다른 일로 떠난 사람은 뺀다
    if (h !== 7 || (w.weather || {}).kind === "폭풍") return;
    // 마차를 오래 기다린 사람은 걸어서 간다 (나들이는 하루, 이주는 사흘)
    for (const x of [...w.waiting]) { const r = w.npcs[x.id]; if (w.day - x.day > (r.going.kind === "move" ? 3 : 1)) { w.waiting = w.waiting.filter((y) => y !== x); depart(w, r, now, true); } }
    crateHour(w, now); visitDay(w, now);
    for (const n of w.alive()) {
      const kind = hauler(n);
      if (!kind || n.trip || n.controller === "player" || !isAdult(n) || n.at_war || n.jail > 0 || n.health < 5 || n.ill || n.retired) continue;
      if ((w.appts || []).some((p) => p.state === "planned" && (p.a === n.id || p.b === n.id) && p.day <= w.day + 1)) continue; // 약속이 있는 날엔 먼 길을 나서지 않는다
      const home = w.towns[n.town]; if (!home || home.fallen) continue;
      const cap = 6 + 2 * skillLv(n, (JOBS[n.job].teaches || [])[0] || "");
      if (kind === "goods") {
        // 가고 오는 길 모두 실어 나를 것이 많은 마을로 (너무 멀면 가지 않는다)
        let best = null;
        for (const to of Object.values(w.towns)) {
          if (to === home || to.fallen) continue;
          const r = routeOf(w, home.id, to.id); if (!r || r.len > 420) continue;
          const go = cargoFor(w, home, to, cap), back = cargoFor(w, to, home, cap);
          const sc = (cargoScore(w, home, to, go) + cargoScore(w, to, home, back)) / (1 + r.len / 200);
          if (sc >= 3 && (!best || sc > best.sc)) best = { to, go, sc };
        }
        if (!best) continue;
        buyCargo(w, n, home, best.go);
        const tr = startTrip(w, n, "goods", home.id, best.to.id, now, { cargo: best.go });
        if (tr) n.today = { day: w.day, worked: 7, ate: n.today && n.today.ate };
      } else {
        // 마차: 기다리는 손님이 있는 곳으로 (없으면 사흘에 한 번 가장 가까운 큰 마을까지 다녀온다)
        const wait = (w.waiting || []).filter((x) => { const r = w.npcs[x.id]; return r && r.alive && locOf(r) === home.id && !r.trip; });
        let to = wait.length ? w.towns[wait[0].to] : null;
        if (!to && (w.day + n.id) % 3 === 0) to = maxBy(Object.values(w.towns).filter((t) => t !== home && !t.fallen && routeOf(w, home.id, t.id)), (t) => w.residents(t.id).length - (routeOf(w, home.id, t.id).len / 40));
        if (!to || to.fallen) continue;
        const riders = wait.filter((x) => x.to === to.id).slice(0, 4).map((x) => x.id);
        for (const id of riders) { const r = w.npcs[id]; const fare = Math.min(r.gold, 6 + Math.round((routeOf(w, home.id, to.id) || { len: 0 }).len / 25)); r.gold -= fare; n.gold += fare; }
        const tr = startTrip(w, n, "people", home.id, to.id, now, { riders });
        if (tr) n.today = { day: w.day, worked: 7, ate: n.today && n.today.ate };
      }
    }
  }

  // ---------------------------------------------------------------- 다니러 가기: 이주가 아닌 다녀오는 길
  /* 사람들은 이사 말고도 다른 마을에 다녀온다. n.going{to, kind: move|visit|home, why, stay, host, item}은 '떠나려는 길',
   * n.away{at, until, why, host, since}는 '다른 마을에 머무는 중'(그동안 사는 마을 n.town은 그대로, 주민 수에선 빠진다).
   *  왜 가나(visitDay, 아침 7시): 가족·친한 사람 보러(see), 우리 마을에 동난 물건 사러(shop), 의원·사제가 없어 몸 고치러(heal), 구경(tour).
   *  쉬는 날엔 더 많이 다닌다. 머무는 날이 지나면 집으로 돌아온다(kind home).
   *  마부가 있는 마을이면 마차를 기다렸다 타고, 없으면 걷는다(걷는 길도 길 위에 보이고, 멀면 고생한다). */
  const locOf = (n) => (n.away ? n.away.at : n.town);
  const WALK_SPEED = 0.35; // 걸어서는 한 분에 0.35칸
  const coachAt = (w, tid) => w.alive().some((m) => m.town === tid && !m.away && !m.trip && hauler(m) === "people" && m.controller !== "player");
  function depart(w, n, now, walk = false) {
    const g = n.going, from = locOf(n);
    if (!g || g.to === from || !w.towns[g.to]) { n.going = null; return; }
    gainExp(n, "body", "road", g.kind === "move" ? 20 : 6);
    if (!walk && coachAt(w, from)) { w.waiting = (w.waiting || []).filter((x) => x.id !== n.id); w.waiting.push({ id: n.id, to: g.to, from, day: w.day }); return; }
    w.waiting = (w.waiting || []).filter((x) => x.id !== n.id);
    const tr = startTrip(w, n, "walk", from, g.to, now, { speed: WALK_SPEED });
    if (!tr) { land(w, n, g.to, null); return; }
    if (isAdult(n) && w.rng.next() < Math.min(n.going.kind === "move" ? 0.15 : 0.05, tr.len / (n.going.kind === "move" ? 2000 : 5000)) * Math.min(3, 1 + (n.gold || 0) / 200)) tr.trouble = w.rng.next() < Math.min(0.85, 0.5 + (n.gold || 0) / 400) && n.gold > 10 ? "rob" : "lost";   // 025: 가진 게 많으면 도적이 더 꼬인다
  }
  function roadTrouble(w, n, T, kind) {
    const where = T ? `${T.name} 가는 ` : "";
    if (kind === "rob") { const lost = Math.round(n.gold * 0.2); n.gold -= lost; outsideOf(w).gold += lost; w.record("road_trouble", `${jo(n.name, "이/가")} ${where}먼 길에서 도적을 만나 금화 ${lost}닢을 빼앗겼다`, { target: n.id, town: n.town, imp: 2, wr: 0.2 }); }
    else { n.health = Math.max(1, n.health - 2); w.record("road_trouble", `${jo(n.name, "이/가")} ${where}먼 길에서 길을 잃고 한참을 헤맸다`, { target: n.id, town: n.town, imp: 2, wr: 0.2 }); }
  }
  const healerIn = (w, tid) => w.residents(tid, true).filter((m) => m.controller !== "player" && worksOf(m.job).some((x) => x.effects && x.effects.heal));
  /** 닿았다: 이주·다니러 옴·집으로 */
  function land(w, n, to, driver) {
    const g = n.going || { kind: "move", to }; n.going = null;
    w.waiting = (w.waiting || []).filter((x) => x.id !== n.id);
    const T = w.towns[to]; if (!T || !n.alive || (T.fallen && to !== n.town)) return;   /* 가던 마을이 넘어갔으면 발길을 돌린다 */
    const by = driver ? ` ${JOBS[driver.job].name} ${driver.name}의 마차를 타고` : "";
    if (g.kind === "home" || to === n.town) {
      const a = n.away; n.away = null;
      if (a && w.rng.next() < 0.5) w.record("journey", journeyText(w, n, a), { actor: n.id, target: a.host ?? null, town: n.town, imp: 1, sent: 1, wr: 0, data: { to: a.at, why: a.why } });
      return;
    }
    if (g.kind === "visit") {
      n.away = { at: to, until: g.until ?? w.day + (g.stay || 1), why: g.why, host: g.host, item: g.item, since: w.day, rite: g.rite };
      if (g.why === "shop") { const got = shopFor(w, n, T); if (got) n.away.got = got; }
      if (g.why === "heal") { const hs = healerIn(w, to); if (hs.length) { const d = w.rng.choice(hs), fee = Math.min(n.gold, 6); n.gold -= fee; d.gold += fee; n.health = Math.min(healthCap(n), n.health + 4); treat(w, n, 4); n.away.healer = d.id; adjust(n, d.id, 6); } }
      if (g.host !== undefined && w.npcs[g.host]) { adjust(n, g.host, 6); adjust(w.npcs[g.host], n.id, 6); }
      return;
    }
    const old = w.towns[n.town] ? w.towns[n.town].name : "";
    n.away = null; w.move(n, to); if (!n.stat.towns.includes(to)) n.stat.towns.push(to);
    w.record("travel", `${jo(n.name, "이/가")}${g.reason || ""}${by} ${jo(old, "을/를")} 떠나 ${jo(T.name, "으로/로")} 이주했다`, { actor: n.id, target: driver ? driver.id : null, town: to, imp: g.reason ? 3 : 2, wr: 0 });
  }
  function journeyText(w, n, a) {
    const T = w.towns[a.at], tn = T ? T.name : "먼 마을", h = a.host !== undefined ? w.npcs[a.host] : null;
    const it = a.got || a.item, iname = it ? (itemOf(it) || {}).name || it : "";
    switch (a.why) {
      case "see": return h ? `${jo(n.name, "이/가")} ${jo(h.name, "을/를")} 보러 ${tn}에 다녀왔다` : `${jo(n.name, "이/가")} ${tn}에 다녀왔다`;
      case "shop": return a.got ? `${jo(n.name, "이/가")} 마을에 동난 ${jo(iname, "을/를")} 사러 ${tn}까지 다녀왔다` : `${jo(n.name, "이/가")} ${jo(iname, "을/를")} 사러 ${tn}까지 갔지만 빈손으로 돌아왔다`;
      case "heal": return a.healer !== undefined ? `${jo(n.name, "이/가")} 치료를 받으러 ${tn}의 ${w.npcs[a.healer].name}에게 다녀왔다` : `${jo(n.name, "이/가")} 치료를 받으러 ${tn}에 다녀왔다`;
      case "rite": { const R = (w.rites || []).find((x) => x.id === a.rite), d = R && w.npcs[R.a]; return R && R.kind === "funeral" ? `${jo(n.name, "이/가")} ${d.name}의 장례에 가려고 ${tn}에 다녀왔다` : R ? `${jo(n.name, "이/가")} ${jo(d.name, "과/와")} ${w.npcs[R.b].name}의 혼례를 보러 ${tn}에 다녀왔다` : `${jo(n.name, "이/가")} ${tn}에 다녀왔다`; }
      case "refuge": return `${jo(n.name, "이/가")} 피난 갔던 ${tn}에서 돌아왔다`;
      case "care": return `${jo(n.name, "이/가")} 전선 진지에서 다친 병사들을 돌보고 돌아왔다`;
      default: return `${jo(n.name, "이/가")} ${tn} 구경을 다녀왔다`;
    }
  }
  /** 아침마다: 돌아올 날이 된 사람은 집으로, 그리고 오늘 다른 마을에 다니러 갈 사람 */
  function visitDay(w, now) {
    const rest = w.holiday && w.holiday.kind === "rest", busy = w.weather && (w.weather.kind === "눈" || w.weather.kind === "비");
    const risk = Object.fromEntries(Object.keys(w.towns).map((id) => [id, dangerOf(w, id)])), bt = campTown(w), hurt = w.war.active ? lying(w).length : 0;
    let hands = hurt ? w.alive().filter((n) => (n.away ? n.away.at : n.going ? n.going.to : n.town) === bt.id && healsJob(n) && !n.at_war).length : 0;
    for (const n of w.alive()) {
      if (n.controller === "player" || (!isAdult(n) && !n.away) || n.at_war || n.jail > 0 || n.trip) continue;
      if (n.away && n.away.at === n.town) n.away = null;   /* 와 있던 마을이 제 마을이 되었다 (피난 간 사이에 식구가 옮겨 왔다) */
      if (n.away) { if (n.away.why === "refuge" && risk[n.town]) n.away.until = Math.max(n.away.until, w.day + 3); if (w.day >= n.away.until && !n.going) { n.going = { to: n.town, kind: "home" }; depart(w, n, now); } continue; }
      if (n.going || hauler(n) || n.health < 2) continue;
      if ((w.appts || []).some((p) => p.state === "planned" && (p.a === n.id || p.b === n.id) && p.day <= w.day + 4)) continue; // 잡아 둔 약속이 있으면 길을 나서지 않는다
      if ((w.rites || []).some((R) => R.state === "planned" && R.town === n.town && R.day <= w.day + 4 && [R.a, R.b].some((id) => id !== undefined && id !== null && (id === n.id || family(w.npcs[id]).has(n.id) || opinion(n, id) >= 30)))) continue; // 혼례·장례를 앞두고는 마을에 있는다
      const home = w.towns[n.town]; if (!home || home.fallen) continue;
      const near = (tid) => { if (tid === n.town || !w.towns[tid] || w.towns[tid].fallen) return null; const r = routeOf(w, n.town, tid); return r && r.len <= 380 ? r : null; };
      const k = (rest ? 3 : 1) * (busy ? 0.4 : 1);
      let plan = null;
      if (risk[n.town] && !n.ill && !(JOBS[n.job] || {}).guard && !(JOBS[n.job] || {}).fighter && !isRuler(w, n) && w.rng.next() < risk[n.town] * 0.2 * (1.3 - n.traits.bravery) * (n.children.some((c) => w.npcs[c].alive && !isAdult(w.npcs[c])) ? 1.5 : 1) && flee(w, n, now)) continue;
      if (hurt > hands * 3 && n.town !== bt.id && healsJob(n) && !n.ill && w.rng.next() < 0.3 * (n.traits.kindness + n.traits.bravery) / 2) { plan = { to: bt.id, why: "care", stay: w.rng.randint(4, 8) }; hands++; }   // 진지에 다친 사람이 밀리면 의원 · 사제가 나선다
      // 아픈데 우리 마을에 고쳐 줄 사람이 없으면
      const ailing = n.health < 6 || (n.ill && n.ill.id !== "cold");
      if (ailing && !healerIn(w, n.town).length && w.rng.next() < 0.25) {
        const t = Object.values(w.towns).filter((x) => near(x.id) && healerIn(w, x.id).length).sort((a, b) => near(a.id).len - near(b.id).len)[0];
        if (t) plan = { to: t.id, why: "heal", stay: 2 };
      }
      if (!plan && (n.ill || lifeFrac(n) >= 0.9)) continue; // 앓는 사람·아주 늙은 사람은 나들이를 하지 않는다
      // 우리 마을에 동난 것을 사러
      if (!plan && n.gold >= 25 && w.rng.next() < 0.06 * k) {
        const want = wantList(w, n).filter((id) => (home.short || {})[id] >= 3);
        for (const id of want) { const t = Object.values(w.towns).filter((x) => near(x.id) && ((x.stock || {})[id] || 0) >= 2).sort((a, b) => near(a.id).len - near(b.id).len)[0]; if (t) { plan = { to: t.id, why: "shop", stay: 1, item: id }; break; } }
      }
      // 가족·친한 사람 보러
      if (!plan && w.rng.next() < 0.02 * k * (0.5 + n.traits.kindness)) {
        const fam = new Set(family(n)), homeOf = (f) => (f === w.player ? f.home || f.town : f.town);   /* 플레이어도 집이 있는 마을로 보러 온다 */
        const who = Object.keys(n.rel || {}).map(Number).map((id) => w.npcs[id]).filter((f) => f && f.alive && !f.away && !f.trip && !f.at_war && near(homeOf(f)) && (fam.has(f.id) || opinion(n, f.id) >= 40));
        if (who.length) { const f = maxBy(who, (x) => opinion(n, x.id) + (fam.has(x.id) ? 40 : 0) + w.rng.next() * 20); plan = { to: homeOf(f), why: "see", stay: w.rng.randint(1, 3), host: f.id }; }
      }
      // 구경 (잔치 날이면 이웃 마을 잔치 구경)
      if (!plan && w.rng.next() < 0.002 * k * (0.5 + n.traits.ambition)) {
        const opts = Object.values(w.towns).filter((x) => near(x.id));
        if (opts.length) plan = { to: w.rng.choice(opts).id, why: "tour", stay: w.rng.randint(1, 2) };
      }
      if (plan) { n.going = { ...plan, kind: "visit" }; depart(w, n, now); }
    }
  }

  /** 하루 끝: 일한 만큼 정산한다 (7시간이 하루치) */
  /* 공동 밭의 모습 (t.field = { year, crop, planted, harvested, growth }): 그 마을 농부들이 실제로 일한 만큼 바뀐다.
   *  봄: 일한 만큼 이랑이 하나씩 심긴다 · 여름: 초록으로 자란다 · 가을: 익었다가(10일쯤) 일한 만큼 거둬져 그루터기만 남는다 · 겨울: 빈 밭.
   *  화면(render.js)은 밭 칸에 순서대로 그린다: 앞에서부터 planted칸까지 작물(growth 0~3), 거둔 칸은 그루터기 */
  const FIELD_TILES = 45, FIELD_CROPS = ["wheat", "potato", "turnip"];
  function fieldDay(w) {
    const S = w.season, d = dayInSeason(w), yr = Math.floor(w.day / DPY);
    for (const t of Object.values(w.towns)) {
      if (t.fallen) continue;
      const f = (t.field = t.field || { year: -1, crop: "wheat", planted: 0, harvested: 0, growth: 0 });
      const hours = w.residents(t.id, true).reduce((s, n) => s + ((JOBS[n.job] || {}).seasonal && n.today && n.today.day === w.day ? n.today.worked || 0 : 0), 0);
      if (S === "봄") {
        if (f.year !== yr) { f.year = yr; f.crop = FIELD_CROPS[(yr + t.id.length) % FIELD_CROPS.length]; f.planted = 0; f.harvested = 0; f.growth = 0; }
        f.planted = Math.min(FIELD_TILES, f.planted + hours / 3);
        f.growth = d > 18 ? 1 : 0;
      } else if (S === "여름") { f.planted = Math.max(f.planted, Math.min(FIELD_TILES, f.planted + hours / 3)); f.growth = d > 12 ? 2 : 1; }
      else if (S === "가을") { f.growth = d > 6 ? 3 : 2; if (d > 10) f.harvested = Math.min(f.planted, f.harvested + hours / 2.5); }
      else { f.planted = 0; f.harvested = 0; f.growth = 0; }
    }
  }
  /** 주민 요리사도 내가 솥에서 찾아낸 좋은 짝을 따라 짓는다: 내가 사는 마을의 요리사가, 열에 셋쯤. 처음 내놓은 날은 소식 한 줄 */
  function mixCopy(w, n, wk) {
    const e = w.ext, p = w.player; if (!wk.mix || !e || !e.mixed || !p || ![p.town, p.home].includes(n.town)) return null;
    const good = Object.entries(e.mixed).filter(([k, o]) => k.startsWith(wk.id + ":") && itemOf(o) && !itemOf(o).flop).map(([, o]) => o);
    if (!good.length || w.rng.next() > 0.3) return null;
    const out = w.rng.choice(good), seen = (e.mixSpread = e.mixSpread || {}), key = n.town + ":" + out;
    if (!seen[key]) { seen[key] = w.day; w.record("dish_copy", `${jo(n.name, "이/가")} ${jo(itemOf(out).name, "을/를")} 만들기 시작했다. ${jo(p.name, "이/가")} 알아낸 조리법이라고 한다`, { actor: n.id, town: n.town, imp: 3, wr: 0.2, data: { item: out } }); }
    return out;
  }
  function settleWork(w) {
    for (const n of w.alive()) {
      const t = n.today;
      if (!t || t.day !== w.day || !t.worked || n.controller === "player" || !isAdult(n) || n.at_war) continue;
      const J = JOBS[n.job] || {}; n.toolWear = (n.toolWear || 0) + (J.fighter || J.guard ? 1.5 : 1);   // 연장은 쓸수록 무뎌진다 (025 괭이 → 11-1 모든 일)
      if (n.lostDay === w.day) continue;   // 이웃 마을 대장간에 다녀온 날 (11-7)
      const dull = n.toolWear > TOOL_LIFE, broken = n.toolWear >= TOOL_BREAK, hoe = J.seasonal && n.inv && n.inv.hoe;
      const tool = (hoe && !dull ? 1.1 : 1) * (broken ? 0.5 : dull ? 0.9 : 1); // 괭이가 있는(무디지 않은) 농부는 더 거두고, 무디면 1할, 부러졌으면 반만 한다
      const scale = Math.min(1.3, (t.worked - (t.site || 0)) / 7) * vigor(n) * tool;
      if (!(scale > 0)) continue;   // 온종일 공사 터에 있던 사람: 품삯은 그 자리에서 모금함이 치렀다 (game.js siteHour)
      rWork(n, w, scale);
      if (n.job === "herder" && inputsFor(w, n, w.towns[n.town], FEED).ok) buyInputs(w, n, w.towns[n.town], FEED);   // 가축 먹이: 일한 날 밀 한 섬 (가방 → 시장 → 제 밭 농부 → 곳간 순으로 산다)
      // 만든 물건은 마을 재고로 (업무의 결과물 × 품질 × 일한 만큼)
      const tw = w.towns[n.town], lw = n.lastWork, wk = lw && lw.day === w.day && CONTENT.works.find((x) => x.id === lw.id);
      if (wk && wk.gives) for (const [id0, k] of Object.entries(wk.gives)) {
        const id = mixCopy(w, n, wk) || id0, s0 = (tw && tw.stock && tw.stock[id]) || 0, g = gradeOf(lw.q);
        stockSupply(w, tw, id, Math.max(1, Math.round(k * g.mult * Math.min(1, scale))));
        dishDone(w, n, id, g.id, lw.mat);
        if (tw && (g.at >= 0.7 || lw.mat) && isNamed(id)) for (let i = s0; i < ((tw.stock || {})[id] || 0); i++) (tw.named = tw.named || []).push({ id, by: n.id, q: g.id, ...(lw.mat ? { mat: lw.mat } : {}) });   // 좋은 · 걸작 · 품종 재료 연장에는 만든 사람이 적힌다
      }
      if ((JOBS[n.job] || {}).seasonal && w.harvestMult() > 0.3 && w.rng.next() < 0.5 * scale) stockSupply(w, tw, "wheat", 1);
      supplyRaw(w, n, tw, scale);   // 원재료 (9 마)
      if (tool > 1 && w.rng.next() < 0.01) invTake(n, "hoe"); // 연장은 닳는다
      // 몸 쓰는 일은 가끔 다친다 (늙을수록 잦다)
      if (["fields", "forge"].includes(J.workplace) && w.rng.next() < 0.0025 * Math.min(1, scale) * (isElder(n) ? 2 : 1)) fallIll(w, n, "hurt", J.workplace === "forge" ? "쇠를 다루다" : "밭일하다");
    }
  }
  /** 지금 무얼 하는지 (말 걸 때·사람 목록에 쓰인다) */
  const LIFE_LABEL_FEAST = "잔치 중";
  const LIFE_LABEL = { fish: "낚시하는 중", sleep: "자는 중", work: "일하는 중", meal: "식사 중", rest: "쉬는 중", play: "나들이 중", social: "친구와 함께", shop: "장 보는 중", pray: "기도하는 중", chores: "집안일 하는 중", kid: "노는 중", help: "일 거드는 중", school: "글방에서 배우는 중", rite: "의식 참석 중" };

  // ================================================================ 농업의 발전
  /* 사람이 늘면 굶주림이 온다. 굶주림을 겪은 마을에서 솜씨 좋은 농부가 새 농법을 깨치고, 농법은 그 마을의 수확을 늘린다.
   * 농법(CONTENT.innovations)은 순서대로: { id, name, yield(수확 +), lv(농부 솜씨), stress(최근 1년 굶주림 신호 수), with(함께 있어야 할 직업), after, text }
   * 정해진 농법을 다 익힌 마을은 품종 개량을 이어 간다(끝이 없다, 한 번에 조금씩). 농법은 가까운 마을로 퍼진다. 마을의 것: t.agri {ids, breed} */
  const farmMult = (t) => { if (!t || !t.agri) return 1; const I = CONTENT.innovations || []; return 1 + t.agri.ids.reduce((s, id) => s + ((I.find((x) => x.id === id) || {}).yield || 0), 0) + (t.agri.breed || 0) * 0.05; };
  function agriLife(w) {
    if (w.day % 30 !== 23) return;
    const I = CONTENT.innovations || [], towns = Object.values(w.towns).filter((t) => !t.fallen);
    for (const t of towns) {
      t.agri = t.agri || { ids: [], breed: 0 };
      const stress = w.events.filter((e) => e && e.town === t.id && w.day - e.day <= DPY && ["food_worry", "granary_open", "food_aid", "drought"].includes(e.kind)).length
        + w.npcs.filter((n) => !n.alive && n.town === t.id && n.death_day !== null && w.day - n.death_day <= DPY && n.death_why === "starve").length * 2;
      const farmers = w.residents(t.id, true).filter((n) => JOBS[n.job] && JOBS[n.job].seasonal && n.controller !== "player");
      if (!farmers.length) continue;
      const best = maxBy(farmers, (n) => skillLv(n, "farming") + n.traits.ambition), lv = skillLv(best, "farming");
      const next = I.find((x) => !t.agri.ids.includes(x.id) && (x.after || []).every((a) => t.agri.ids.includes(a)));
      if (next) {
        if (lv < (next.lv || 2) || stress < (next.stress || 1) || (next.with && !w.residents(t.id, true).some((n) => n.job === next.with)) || w.rng.next() > 0.25) continue;
        t.agri.ids.push(next.id);
        w.record("farm_new", fill(next.text || "{me:이/가} ‘{k}’{k~을/를} 생각해 냈다. {town}의 수확량이 늘 것이다", { me: best.name, k: next.name, town: t.name }), { actor: best.id, town: t.id, imp: 5, wr: 0.4, data: { innov: next.id, mult: Math.round(farmMult(t) * 100) / 100 } });
      } else if (lv >= 3 && stress >= 1 && w.rng.next() < 0.12) {
        t.agri.breed = (t.agri.breed || 0) + 1;
        w.record("farm_new", `${jo(best.name, "이/가")} 흉년을 겪으며 씨앗을 골라 심어, ${t.name}에서 더 잘 자라는 곡식을 얻었다 (${t.agri.breed}대 개량)`, { actor: best.id, town: t.id, imp: 4, wr: 0.3, data: { breed: t.agri.breed, mult: Math.round(farmMult(t) * 100) / 100 } });
      }
    }
    // 퍼지기: 가까운 마을(거리 60 안)의 농법을 배워 온다
    for (const t of towns) for (const u of towns) {
      if (t === u || !u.agri || !t.agri || Math.hypot(t.x - u.x, t.y - u.y) > 60 * SPREAD) continue;
      const learnable = u.agri.ids.find((id) => !t.agri.ids.includes(id) && ((I.find((x) => x.id === id) || {}).after || []).every((a) => t.agri.ids.includes(a)));
      if (learnable && w.rng.next() < 0.08) { t.agri.ids.push(learnable); const N = I.find((x) => x.id === learnable); w.record("farm_spread", `${u.name}의 ‘${N.name}’${jo(N.name, "이/가").slice(N.name.length)} ${t.name}에도 전해졌다`, { town: t.id, imp: 3, wr: 0.2, data: { innov: learnable, from: u.id } }); }
      if ((u.agri.breed || 0) > (t.agri.breed || 0) + 1 && w.rng.next() < 0.05) t.agri.breed++;
    }
  }

  // ================================================================ 경험 → 새 지식 (끝없이 생겨나는 앎)
  /* 사람은 하는 일마다 '분야:대상' 경험을 쌓는다 (n.exp). 경험이 깊어지면 그 분야 × 대상의 지식이 이 세계에 처음 생긴다.
   * 대상(SUBJECTS, content)은 물건·자연·현상·원소이고, 이 세계의 종족·환경도 대상이 된다(race:<id>, env:<이름>).
   * 생긴 지식은 이름·직업 이름·업무·결과물·수요를 규칙으로 갖춰 w.defs에 저장되고, 수요가 맞으면 genesis가 직업으로 만든다.
   * 새 종족이 생기면 그 종족도 대상이 되므로 지식과 직업은 끝이 없다. */
  const DOM = {
    craft:     { k: "{s} 공예", job: "{s} 공예가", work: "{s} 공예품 제작", prod: "공예품", shape: "urn" },
    heat:      { k: "{s} 가공", job: "{s} 장인", work: "{s} 가공", prod: "가공품", shape: "bowl" },
    art:       { k: "{s} 장식", job: "{s} 장식가", work: "{s} 장식품 제작", prod: "장식품", shape: "flower" },
    nature:    { k: "{s} 재배", job: "{s} 재배사", work: "{s} 재배" },
    care:      { k: "{s} 치료", job: "{s} 치료사", work: "{s} 치료" },
    knowledge: { k: "{s} 연구", job: "{s} 학자", work: "{s} 강의" },
    magic:     { k: "{s} 마법", job: "{s} 술사", work: "{s} 마법" },
    social:    { k: "{s} 거래", job: "{s} 중개인", work: "{s} 거래 중개" },
    language:  { k: "{s}", job: "{s} 통역사", work: "{s} 통역" },
    body:      { k: "{s} 작업", job: "{s} 일꾼", work: "{s} 작업" },
  };
  const subjectOf = (id) => {
    if (id.startsWith("race:")) { const r = RACES[id.slice(5)]; return r ? { id, name: r.name + "어", race: r.id, kind: "race", doms: ["language"], color: (r.look && r.look.skin || ["#c8a080"])[0] } : null; }
    if (id.startsWith("env:")) { const e = ENVS[id.slice(4)]; return e ? { id, name: e.land, kind: "env", doms: ["nature", "knowledge", "body"], names: e.names, color: e.color } : null; }
    return (CONTENT.subjects || []).find((s) => s.id === id) || null;
  };
  /** 대상 S를 분야 dom으로 다뤄 생긴 지식의 이름들. 대상별 이름표(S.names[dom]: [지식, 직업, 업무, 물건])가 있으면 그것, 없으면 분야의 틀(DOM) */
  function madeNames(dom, S) {
    const D = DOM[dom] || DOM.craft, nm = (S.names || {})[dom] || [], by = (t) => fill(t, { s: S.name });
    return { name: nm[0] || by(D.k), jobName: nm[1] || by(D.job), workName: nm[2] || by(D.work), desc: `${jo(S.name, "을/를")} 오래 다루며 얻은 지식` };
  }
  const madeItem = (dom, S, K) => ({ name: ((S.names || {})[dom] || [])[3] || `${S.name} ${DOM[dom].prod}`, hint: `${jo(K.jobName, "이/가")} 만든다` });
  /** 저장된 세계의 이름을 지금 낱말로 맞춘다: 세계가 만든 지식 · 직업 · 업무 · 물건의 이름은 모두 표에서 나오므로 다시 지으면 된다 */
  function renameDefs(d) {
    if (!d) return;
    const know = (id) => (d.knowledge || []).find((k) => k.id === id) || (CONTENT.knowledge || []).find((k) => k.id === id);
    for (const K of d.knowledge || []) {
      const S = K.subject && subjectOf(K.subject), dom = (K.domain || [])[0], R = K.lang && (d.races || []).find((r) => r.id === K.lang);
      if (S && DOM[dom]) { Object.assign(K, madeNames(dom, S)); const it = (d.items || {})[`gi_${S.id}_${dom}`]; if (it) Object.assign(it, madeItem(dom, S, K)); }
      else if (R && K.id === "lang_" + R.id) Object.assign(K, langNames(R));
    }
    for (const j of d.jobs || []) { const K = know(j.needKnow), wk = j.spec && CONTENT.works.find((x) => "s_" + x.id === j.id); if (K && K.jobName) j.name = K.jobName; else if (wk) { j.name = specName(wk); const own = (d.works || []).find((x) => x.job === j.id); if (own) own.name = wk.name; } }
    for (const x of d.works || []) {
      const K = know(x.skill), dom = K && (K.domain || [])[0]; if (!K || !dom) continue;
      if (K.workName) x.name = K.workName;
      for (const st of x.steps || []) if (st.do === "craft") st.name = craftStepName({ ...K, haul: (d.jobs || []).some((j) => j.id === x.job && j.haul) }, dom, GEN.frame[dom] || GEN.frame.craft);
    }
  }
  function gainExp(n, dom, subj, k = 1) { n.exp = n.exp || {}; const t = dom + ":" + subj; n.exp[t] = (n.exp[t] || 0) + k; }
  /** 경험에서 지식 정의를 만든다 (데이터만) */
  function makeKnowledge(w, dom, S) {
    const D = DOM[dom] || DOM.craft, id = `x_${dom}_${S.id.replace(/[^a-z0-9]/gi, "_")}`;
    const K = { id, ...madeNames(dom, S), domain: [dom], noun: S.name, born: null, subject: S.id, made: w.day };
    // 수요: 대상이 종족이면 그 종족이 있고 나라가 여럿일 때, 현상이면 그 현상이 잦을 때, 그 밖엔 사람이 넉넉할 때
    K.demand = S.race ? { race: S.race, nations: 2 } : S.demand ? { ...S.demand } : { pop: 50 };
    if (S.needs) K.needs = [...S.needs];   // 018: 바탕의 기댈 체계(예: 돈 → 빚)가 생긴 직업까지 이어진다
    if (S.race) { K.lang = S.race; K.client = "race:" + S.race; }
    if (D.prod && S.item) { // 물건을 만드는 지식: 대상 물건으로 새 물건을 빚는다
      const iid = `gi_${S.id}_${dom}`;
      w.defs.items = w.defs.items || {};
      w.defs.items[iid] = { ...madeItem(dom, S, K), sell: Math.round(((CONTENT.items[S.item] || {}).sell || 4) * 2 + 6), art: [D.shape, S.color || "#a89070"] };
      K.makes = { needs: { [S.item]: 2 }, gives: { [iid]: 1 } };
    }
    return K;
  }
  /** 날마다 몇 사람의 경험을 본다. 깊은 경험은 아무도 모르던 지식이 되거나(처음), 남이 먼저 깨친 지식을 혼자 깨치게 한다 */
  function experienceBirth(w) {
    w.defs = w.defs || { jobs: [], works: [] }; w.defs.knowledge = w.defs.knowledge || [];
    const people = w.alive().filter((n) => isAdult(n) && n.exp);
    for (let i = 0; i < 4 && people.length; i++) {
      const n = w.rng.choice(people);
      // 지금 하는 일(주 직업·부업)이 원래 쌓는 경험은 그 일의 숙련일 뿐이다. 새 앎은 일 밖의 경험, 또는 두 경험이 만나서 생긴다
      const own = new Set([...((JOBS[n.job] || {}).exp || []), ...((JOBS[n.side] || {}).exp || [])].map(([d, s]) => d + ":" + s));
      const deep = Object.entries(n.exp).filter(([, v]) => v >= 80);
      if (!deep.length) continue;
      let [tag, v] = w.rng.choice(deep);
      if (own.has(tag)) {
        const other = deep.filter(([t2]) => t2 !== tag && !own.has(t2)); // 두 경험이 다 제 일에서 온 것이면 그건 제 일일 뿐이다 (농부의 곡식+흙 = 농사)
        if (!other.length) continue;
        const [t2, v2] = w.rng.choice(other); // 분야는 한 경험에서, 대상은 다른 경험에서
        tag = tag.slice(0, tag.indexOf(":")) + ":" + t2.slice(t2.indexOf(":") + 1); v = Math.min(v, v2);
        if (own.has(tag)) continue;
      }
      const cut = tag.indexOf(":"), dom = tag.slice(0, cut), S = subjectOf(tag.slice(cut + 1));
      if (!S || !DOM[dom] || (S.doms && !S.doms.includes(dom))) continue; // 대상에 어울리는 분야만 (길 장식가 같은 것은 없다)
      const id = `x_${dom}_${S.id.replace(/[^a-z0-9]/gi, "_")}`, K0 = KNOW(id), exists = CONTENT.knowledge.some((k) => k.id === id);
      if (exists) {
        if (!knows(n, id) && w.rng.next() < 0.03 * (v / 80)) { learn(n, id); if (n === w.player) w.record("discovery", `${jo(n.name, "이/가")} 오랜 경험 끝에 ‘${KNOW(id).name}’${jo(KNOW(id).name, "을/를").slice(KNOW(id).name.length)} 터득했다`, { actor: n.id, town: n.town, imp: 3, wr: 0.3, data: { skill: id, how: "life" } }); }
        continue;
      }
      if (w.rng.next() > 0.004 * Math.min(3, v / 80)) continue; // 처음 생기는 앎은 드물다
      const K = makeKnowledge(w, dom, S);
      w.defs.knowledge.push(K); applyDefs(w); learn(n, K.id);
      w.record("discovery", `${S.name}${jo(S.name, "을/를").slice(S.name.length)} 오래 다뤄 온 ${jo(n.name, "이/가")} ‘${K.name}’${jo(K.name, "을/를").slice(K.name.length)} 터득했다. 이 세계에서 처음 생겨난 지식이다`, { actor: n.id, town: n.town, imp: 5, wr: 0.4, data: { skill: K.id, how: "experience", subject: S.id } });
    }
  }

  // ================================================================ 종족이 생겨나고 사라진다
  /* 한 달에 한 번 본다. 새 종족은 w.defs.races에 저장되어 그 세계에만 있다. 생김새는 기존 그림 조각(귀·뿔·꼬리·수염·색)의 조합.
   *  혼혈이 굳어짐: 두 종족의 피가 각각 1/4 이상 섞인 사람이 넷 이상이면 그 둘을 잇는 종족이 된다 (이후 그 둘 사이의 아이도 그 종족으로 태어나기도)
   *  환경 적응: 한 종족이 서리·숲·물가·볕의 땅에서 넷 이상 대를 이으면 그 땅의 종족으로 갈라진다
   *  마법 사건: 아주 드물게 마력의 폭풍이 몇 사람을 바꿔 새 종족을 낳는다
   *  사라짐: 살아 있는 사람이 한 명도 없으면 그 종족은 사라진다 (기록에 남는다) */
  const ENVS = {
    frost: { name: "서리", land: "설원", names: { nature: ["설원 생존술", "설원지기", "설원 순찰"], knowledge: ["설원 지리", "설원 안내인", "설원 안내"], body: ["채빙", "채빙꾼", "얼음 채취"] }, color: "#c8dcf0", traits: { bravery: 0.08, kindness: -0.03 }, life: 1.1, tint: "#dce8f4" },
    wood:  { name: "숲", land: "숲", names: { nature: ["숲 생태", "산림 감시원", "산림 순찰"], knowledge: ["숲길 지리", "숲 안내인", "숲길 안내"], body: ["벌목", "나무꾼", "벌목"] }, color: "#5a8a4a", traits: { kindness: 0.06, ambition: -0.05 }, life: 1.15, tint: "#b8d0a0" },
    shore: { name: "해안", land: "해안", names: { nature: ["어업", "어부", "고기잡이"], knowledge: ["수로 지리", "뱃길 안내인", "뱃길 안내"], body: ["잠수", "잠수부", "잠수 채집"] }, color: "#6aa0c8", traits: { greed: 0.05, kindness: 0.03 }, life: 1.0, tint: "#a8c8e0" },
    sun:   { name: "사막", land: "사막", names: { nature: ["건조지 생존술", "우물 관리인", "우물 관리"], knowledge: ["사막 지리", "사막 안내인", "사막 안내"], body: ["더위 적응", "물장수", "물 배달"] }, color: "#e0a050", traits: { ambition: 0.07, bravery: 0.03 }, life: 0.9, tint: "#e8b878" },
  };
  const ELEMENTS = [["불", "불꽃", "#e86a3a"], ["물", "물결", "#4a90d8"], ["바람", "바람", "#a8d8c8"], ["땅", "바위", "#a08058"], ["빛", "빛", "#f0e090"], ["어둠", "그늘", "#6a5a8a"]];
  /** 마을의 땅 (지도 위치로 정한다) */
  function envOf(t) { if (!t || t.x === undefined) return null; const S = SPREAD; return t.y < 40 * S ? "frost" : t.x < 40 * S ? "wood" : t.x > 160 * S ? "shore" : t.y > 105 * S ? "sun" : null; }
  const mixHex = (a, b, k = 0.5) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return "#" + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, "0")).join(""); };
  /** 두 이름 무리의 음절을 섞어 새 이름들 */
  function blendNames(w, poolA, poolB, n = 14) {
    const syl = (s) => [...s], out = new Set();
    for (let i = 0; i < 60 && out.size < n; i++) { const a = syl(w.rng.choice(poolA)), b = syl(w.rng.choice(poolB)); const nm = a.slice(0, Math.max(1, Math.ceil(a.length / 2))).join("") + b.slice(Math.floor(b.length / 2)).join(""); if (nm.length >= 2 && nm.length <= 4) out.add(nm); }
    return [...out];
  }
  /* 새 종족의 생김새: 그림 조각(귀·뿔·꼬리·무늬·눈빛)을 땅·원소에 어울리게 고르고, 가끔 뜻밖의 변이를 섞는다 */
  const LOOK_HINT = {
    frost: { tail: "fluffy", ears: "animal" }, wood: { ears: "long", marks: "spots" }, shore: { ears: "fin", marks: "scales", tail: "scale" }, sun: { marks: "stripes", ears: "small" },
    불: { horns: "curl", marks: "stripes", hornColor: "#d87a3a" }, 물: { ears: "fin", marks: "scales" }, 바람: { ears: "long", tail: "thin" }, 땅: { horns: "short", marks: "spots", hornColor: "#9a8060" },
    빛: { horns: "crown", hornColor: "#f0e090" }, 어둠: { horns: "long", hornColor: "#4a3a5a", marks: "stripes" },
  };
  const LOOK_POOL = { ears: ["long", "animal", "fin", "small"], horns: ["long", "short", "curl", "crown"], tail: ["thin", "fluffy", "scale"], marks: ["stripes", "spots", "scales"] };
  function shapeLook(w, look, hint, tint) {
    const L = { ...look };
    for (const [k, v] of Object.entries(LOOK_HINT[hint] || {})) if (w.rng.next() < 0.65) L[k] = v;
    if (w.rng.next() < 0.45) { const k = w.rng.choice(Object.keys(LOOK_POOL)); L[k] = w.rng.choice(LOOK_POOL[k]); } // 뜻밖의 변이
    if (L.horns && L.horns.startsWith && L.horns.startsWith("#")) { L.hornColor = L.hornColor || L.horns; L.horns = "long"; }
    if (L.marks && !L.markColor) L.markColor = mixHex((L.skin || ["#c8a080"])[0], tint || "#3a2a20", 0.55);
    if (tint && w.rng.next() < 0.6) L.eyes = [tint, mixHex(tint, "#000000", 0.4), mixHex(tint, "#ffffff", 0.2)]; // 눈빛
    return L;
  }
  /* 문화: 새 종족은 귀하게 여기는 것(value)과 철마다의 잔치(festival), 나라를 세울 때의 이름 꼴을 갖는다.
   * value는 그 종족 사람의 성격을 기울게 하고, 잔치는 그 종족이 셋 이상 사는 마을에서 철마다 열려 서로를 가깝게 한다 */
  const VALUES = {
    honor:   { name: "명예", trait: "bravery", feast: ["무예 대회", "맹세의 날"], nation: ["기사단", "왕국"], style: "proud" },
    wealth:  { name: "재물", trait: "greed", feast: ["장터 축제", "금화 축제"], nation: ["상회 연맹", "자유도시"], style: "plain" },
    harmony: { name: "조화", trait: "kindness", feast: ["나눔 축제", "화해의 밤"], nation: ["연맹", "자치령"], style: "kind" },
    lore:    { name: "지식", trait: "ambition", feast: ["이야기의 밤", "별맞이 축제"], nation: ["학당 공국", "현자회"], style: "plain" },
    wild:    { name: "자연", trait: "kindness", feast: ["숲의 날", "첫 수확 축제"], nation: ["부족 연합", "숲 자치령"], style: "kind" },
    craft:   { name: "기술", trait: "ambition", feast: ["장인 경연", "불꽃 축제"], nation: ["장인 연맹", "공국"], style: "proud" },
  };
  const VALUE_HINT = { frost: "honor", wood: "wild", shore: "wealth", sun: "craft", 불: "honor", 물: "harmony", 바람: "lore", 땅: "craft", 빛: "lore", 어둠: "wealth" };
  const SEASONS_K = ["봄", "여름", "가을", "겨울"];
  function makeCulture(w, hint, parents = []) {
    const pv = parents.map((r) => r && r.culture && r.culture.value).filter(Boolean);
    const value = VALUE_HINT[hint] && w.rng.next() < 0.7 ? VALUE_HINT[hint] : pv.length && w.rng.next() < 0.6 ? w.rng.choice(pv) : w.rng.choice(Object.keys(VALUES));
    const V = VALUES[value];
    return { value, festival: { name: w.rng.choice(V.feast), season: w.rng.choice(SEASONS_K) }, nationKind: w.rng.choice(V.nation), style: V.style };
  }
  const langNames = (R) => ({ name: `${R.name}어`, desc: `${jo(R.name, "이/가")} 쓰는 언어`, noun: `${R.name}어`, jobName: `${R.name}어 통역사` });
  function newRace(w, def, people, text, data) {
    w.defs.races = w.defs.races || [];
    const id = "r" + (w.defs.races.length + 1) + "_" + w.day;
    const R = { id, adultAge: 18, magic: 0.3, traitsGenetic: 0.6, ...def, born: w.day };
    if (!R.culture) R.culture = makeCulture(w, (data && (data.env || data.element)) || null, (data && data.parents ? data.parents.map((p) => RACES[p]) : [RACES[R.base]]));
    const V = VALUES[R.culture.value]; R.traits = { ...(R.traits || {}), [V.trait]: ((R.traits || {})[V.trait] || 0) + 0.12 }; // 귀하게 여기는 것이 성격을 기울인다
    // 이 종족의 말: 새 지식이 되고, 수요가 맞으면 통역하는 직업이 생긴다
    const lang = { id: "lang_" + id, ...langNames(R), domain: ["language"], lang: id, demand: { race: id, nations: 2 }, client: "race:" + id, made: w.day };
    R.knows = [...new Set([...(R.knows || []), lang.id])];
    w.defs.races.push(R); w.defs.knowledge = w.defs.knowledge || []; w.defs.knowledge.push(lang); applyDefs(w);
    for (const n of people) { n.race = id; learn(n, lang.id, "race"); }
    seenRace(w, id); if (!w.racesSeen.includes(id)) w.racesSeen.push(id);
    w.record("race_born", fill(text, { r: R.name }), { actor: people[0] ? people[0].id : null, town: people[0] ? people[0].town : null, imp: 9, wr: 1, data: { species: id, ...data } });
    return R;
  }
  function raceLife(w) {
    w.defs = w.defs || { jobs: [], works: [] };
    // 마법 사건 (날마다 아주 드물게)
    if (w.rng.next() < 0.0006) {
      const towns = Object.values(w.towns).filter((t) => !t.fallen && w.residents(t.id, true).length >= 4);
      if (towns.length) {
        const t = w.rng.choice(towns), base = RACES[w.rng.choice(w.residents(t.id, true)).race], [el, adj, col] = w.rng.choice(ELEMENTS);
        const people = w.rng.shuffle(w.residents(t.id, true).filter((n) => n.race === base.id)).slice(0, w.rng.randint(2, 4));
        // 이미 마력으로 생긴 종족은 다시 바뀌지 않는다 ('바위 바위 인간' 같은 이름이 생기지 않게)
        if (people.length >= 2 && !base.element && !CONTENT.races.some((r) => r.base === base.id && r.element === el)) {
          const bl = base.look || {};
          newRace(w, { name: `${adj} ${base.name}`, base: base.id, element: el, lifespan: base.lifespan.map((x) => Math.round(x * 1.2)), adultAge: adultAge(base.id), magic: Math.min(1, (base.magic || 0.3) + 0.5),
            traits: { ...(base.traits || {}), ambition: ((base.traits || {}).ambition || 0) + 0.05 }, look: shapeLook(w, { ...bl, skin: (bl.skin || ["#e0c0a0"]).map((c) => mixHex(c, col, 0.3)), hair: [col, mixHex(col, "#ffffff", 0.3), mixHex(col, "#000000", 0.3)] }, el, col),
            names: blendNames(w, base.names, base.names), domainSubject: el },
            people, `${t.name}에 ${el}의 마력이 휘몰아쳤다. 그 빛을 맞은 사람들의 몸이 바뀌었고, 사람들은 그들을 ‘{r}’{r~이라/라} 불렀다`, { how: "magic", element: el, from: base.id });
        }
      }
    }
    if (w.day % 30 !== 17) return;
    const alive = w.alive();
    // 사는 땅도 경험이 된다 (서리·숲·물가·볕)
    for (const n of alive) { const e = envOf(w.towns[n.town]); if (e && isAdult(n) && !n.at_war) gainExp(n, w.rng.choice(["nature", "knowledge", "body"]), "env:" + e, 4); }
    // 혼혈이 굳어짐
    const base = CONTENT.races.filter((r) => !r.hidden || seenRace(w, r.id)).map((r) => r.id);
    for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) {
      const a = base[i], b = base[j];
      if (CONTENT.races.some((r) => r.mix && r.mix.includes(a) && r.mix.includes(b))) continue;
      const mixed = alive.filter((n) => (n.heritage || {})[a] >= 0.25 && (n.heritage || {})[b] >= 0.25);
      if (mixed.length < 4) continue;
      const A_ = RACES[a], B_ = RACES[b], la = A_.look || {}, lb = B_.look || {};
      const BAD = ["가", "귀", "민", "친", "수", "유가", "만", "부", "왕", "혈", "종", "씨", "해", "외", "동"]; // '가족·귀족·민족…'처럼 이미 뜻이 있는 낱말은 피한다
      const rname = blendNames(w, A_.names, B_.names, 8).find((x) => !BAD.includes(x) && !BAD.some((b) => x === b)) || blendNames(w, A_.names, B_.names, 1)[0];
      newRace(w, { name: rname + "족", mix: [a, b], lifespan: [0, 1].map((k) => Math.round((A_.lifespan[k] + B_.lifespan[k]) / 2)), adultAge: Math.round((adultAge(a) + adultAge(b)) / 2),
        magic: ((A_.magic || 0.3) + (B_.magic || 0.3)) / 2 + 0.05, traits: Object.fromEntries(["kindness", "bravery", "ambition", "greed"].map((k) => [k, (((A_.traits || {})[k] || 0) + ((B_.traits || {})[k] || 0)) / 2])),
        look: shapeLook(w, { skin: [...(la.skin || []).slice(0, 1), ...(lb.skin || []).slice(0, 1), mixHex((la.skin || ["#e0c0a0"])[0], (lb.skin || ["#e0c0a0"])[0])], hair: [...(la.hair || ["#5a3a20"]).slice(0, 2), ...(lb.hair || ["#5a3a20"]).slice(0, 2)],
          ears: w.rng.choice([la.ears, lb.ears].filter(Boolean).concat([null])), horns: la.horns || lb.horns, hornColor: la.hornColor || lb.hornColor, tail: la.tail || lb.tail, marks: la.marks || lb.marks, markColor: la.markColor || lb.markColor, beard: la.beard && lb.beard, short: la.short && lb.short, eyes: la.eyes || lb.eyes }, null, null),
        names: blendNames(w, A_.names, B_.names), knows: [...new Set([...(A_.knows || []), ...(B_.knows || [])])] },
        mixed, `${jo(A_.name, "과/와")} ${B_.name}의 피가 대를 이어 섞인 사람들이 하나의 종족이 되었다. 사람들은 그들을 ‘{r}’{r~이라/라} 불렀다`, { how: "mix", parents: [a, b] });
    }
    // 환경 적응
    for (const t of Object.values(w.towns)) {
      const env = envOf(t); if (!env || t.fallen) continue;
      const here = alive.filter((n) => n.town === t.id && n.birthplace && n.birthplace.town === t.id && n.birthplace.day > 0);
      const byRace = {}; for (const n of here) (byRace[n.race] = byRace[n.race] || []).push(n);
      for (const [rid, ps] of Object.entries(byRace)) {
        const R = RACES[rid]; if (!R || ps.length < 4 || R.env === env || CONTENT.races.some((r) => r.base === rid && r.env === env)) continue;
        const E = ENVS[env], rl = R.look || {};
        newRace(w, { name: `${E.name} ${R.name}`, base: rid, env, lifespan: R.lifespan.map((x) => Math.round(x * E.life)), adultAge: adultAge(rid), magic: R.magic || 0.3,
          traits: Object.fromEntries(Object.keys({ ...(R.traits || {}), ...E.traits }).map((k) => [k, ((R.traits || {})[k] || 0) + (E.traits[k] || 0)])),
          look: shapeLook(w, { ...rl, skin: (rl.skin || ["#e0c0a0"]).map((c) => mixHex(c, E.tint, 0.25)), hair: (rl.hair || ["#5a3a20"]).map((c) => mixHex(c, E.tint, 0.2)) }, env, E.color), names: blendNames(w, R.names, R.names), knows: R.knows || [] },
          ps, `${t.name}에서 대를 이어 온 ${R.name}들이 ${E.land} 환경에 적응해 새로운 종족이 되었다. 사람들은 그들을 ‘{r}’{r~이라/라} 불렀다`, { how: "env", env, from: rid });
      }
    }
    // 문화: 철이 바뀌는 날, 그 종족의 잔치가 열린다
    for (const R of CONTENT.races.filter((r) => r.culture && r.culture.festival && r.culture.festival.season === w.season)) {
      for (const t of Object.values(w.towns)) {
        const ms = w.residents(t.id).filter((n) => n.race === R.id);
        if (ms.length < 3) continue;
        for (const a of ms) for (const b of ms) if (a !== b) adjust(a, b.id, 3);
        for (const o of w.residents(t.id, true).filter((n) => n.race !== R.id).slice(0, 4)) adjust(o, ms[0].id, 1);
        w.record("culture_feast", `${t.name}의 ${R.name}들이 ‘${R.culture.festival.name}’${jo(R.culture.festival.name, "을/를").slice(R.culture.festival.name.length)} 열었다. ${VALUES[R.culture.value].name}${jo(VALUES[R.culture.value].name, "을/를").slice(VALUES[R.culture.value].name.length)} 귀하게 여기는 그들의 풍습이다`, { town: t.id, imp: 3, wr: 0.3, data: { species: R.id } });
      }
    }
    // 나라: 늘어난 겨레에 뜻 있는 사람이 나오면 같은 겨레를 이끌고 나라를 세운다 (문화에 맞는 이름)
    for (const R of CONTENT.races.filter((r) => r.gen && r.culture)) {
      if (Object.values(w.nations).some((x) => x.race === R.id && !x.ended)) continue;
      const ms = alive.filter((n) => n.race === R.id && isAdult(n) && !n.at_war && n.controller !== "player");
      if (ms.length < 4 || w.rng.next() > 0.25 || ms.some((m) => m.plea || w.day - (m.held ?? -1e9) < DPY)) continue;
      const lead = maxBy(ms.filter((n) => !n.title), (n) => n.traits.ambition + n.fame / 30);
      if (!lead || lead.traits.ambition < 0.4) continue;
      for (const m of ms) if (m !== lead && !m.title) m.follows = lead.id;
      const stem = R.name.replace(/족$/, "").split(" ").join("");
      foundNation(lead, w, { name: `${stem} ${R.culture.nationKind}`, style: R.culture.style, race: R.id });
    }
    // 사라짐
    w.raceGone = w.raceGone || [];
    for (const r of CONTENT.races) {
      if (!seenRace(w, r.id) || w.raceGone.includes(r.id) || alive.some((n) => n.race === r.id)) continue;
      w.raceGone.push(r.id);
      w.record("race_gone", `마지막 ${jo(r.name, "이/가")} 세상을 떠났다. 이 세계에 ${jo(r.name, "은/는")} 더 이상 남아 있지 않다`, { imp: 8, wr: 0.8, data: { species: r.id } });
    }
  }

  // ================================================================ 세계 안에서 새 직업이 생긴다 (genesis)
  /* 미리 정의된 직업이 없어도, 세계에 수요가 생기고 그 수요를 채울 지식을 아는 사람이 있으면 직업이 새로 생긴다.
   *  수요: 지식의 demand (데이터) — { race: 종족 } 그 종족이 이 세계에 있다 · { events: [종류], within: 일, n } 최근 사건 · { sick: n } 아픈 사람 수 · { war: true } 전쟁 중
   *  이름·일터·업무 단계·결과는 지식의 분야(domain)로 정한다. 업무 단계는 그 분야에 어울리는 조작 부품(TOOL_DOMAINS)으로 조립한다.
   *  만든 정의는 함수가 없는 데이터라 w.defs에 저장되고, 이 세계에만 있다 (다른 세계를 불러오면 사라진다). */
  const GEN = {
    name: { language: "{noun} 통역사", care: "{noun} 치료사", magic: "{noun} 술사", knowledge: "{noun} 학자", craft: "{noun} 장인", art: "{noun} 장인", heat: "{noun} 장인", nature: "{noun} 채집꾼", social: "{noun} 중개인", body: "{noun} 일꾼" },
    place: { language: "inn", care: "temple", magic: "temple", knowledge: "guild", craft: "forge", art: "market", heat: "forge", nature: "fields", social: "market", body: "guild" },
    hat: { language: "cap", care: "hood", magic: "witch", knowledge: "hood", craft: "bandana", art: "bandana", heat: "bandana", nature: "straw", social: "cap", body: "helmet" },
    color: { language: "#7a9ad8", care: "#d8e8e0", magic: "#9a7ad8", knowledge: "#b8a878", craft: "#a8784a", art: "#d89ab8", heat: "#c8603a", nature: "#6a9a4a", social: "#d8b84a", body: "#8a6a5a" },
    work: { language: "{noun} 통역", care: "{noun} 치료", magic: "{noun} 마법", knowledge: "{noun} 강의", craft: "{noun} 제작", art: "{noun} 장식 제작", heat: "{noun} 가공", nature: "{noun} 채집", social: "{noun} 거래 중개", body: "{noun} 작업" },
    step: { "language:talk": "통역", "language:match": "단어 번역", "language:memory": "문장 암기", "care:observe": "진찰", "care:talk": "환자 상담", "care:measure": "약 계량",
      "magic:memory": "주문 암송", "magic:match": "문양 해독", "magic:gauge": "마력 집중", "knowledge:observe": "관찰", "knowledge:memory": "자료 정리", "knowledge:match": "해독", "social:talk": "흥정" },
    /* 분야마다 행동 틀 하나 + 손맛 하나 (6장). acts: 세상 행동, mg: 손맛 조작 부품(cn: 이름), after: 손맛 뒤 행동 */
    frame: {
      nature: { acts: [{ do: "gather", n: 3 }], mg: "observe", cn: "선별" },
      craft: { acts: [{ do: "carry", name: "재료 나르기" }], mg: "rhythm", cn: "다듬기" },
      art: { acts: [{ do: "carry", name: "재료 나르기" }], mg: "grind", cn: "광택 내기" },
      heat: { acts: [{ do: "carry", name: "재료 나르기" }], mg: "timing", cn: "식히기" },
      care: { acts: [{ do: "talk", at: "client" }], mg: "observe", cn: "증상 진찰", after: [{ do: "give", name: "전달", at: "client", tool: null }] },
      language: { acts: [{ do: "talk", at: "client" }], mg: "match", cn: "단어 번역" },
      social: { acts: [{ do: "talk", at: "client" }], mg: "talk", cn: "흥정" },
      knowledge: { acts: [{ do: "visit", n: 2 }], mg: "observe", cn: "관찰" },
      magic: { acts: [{ do: "visit", n: 2 }], mg: "gauge", cn: "마력 집중" },
      body: { acts: [{ do: "visit", n: 2 }], mg: "rhythm", cn: "작업" },
      haul: { acts: [{ do: "drive" }], mg: "rhythm", cn: "짐 싣기" },
    },
    /* 분야가 기대는 세상의 체계 (3-5f). 지식에 needs를 적으면 그것을 쓴다 */
    needs: { nature: ["field"], craft: ["goods"], art: ["goods"], heat: ["goods"], social: ["goods"], care: [], language: [], knowledge: ["school"], magic: ["faith"], body: [] },
    client: { language: (K) => (K.lang ? "race:" + K.lang : "foreign"), care: () => "sick" },
    effects: {
      language: { gold: [2, 6], bond: 4, rel: 6, fame: 1, record: { kind: "interpret", text: "{me:이/가} {race:과/와} {town} 사람들 사이에서 통역을 맡아 대화를 이어 주었다", imp: 4, p: 0.12 } },
      care: { heal: 4, gold: [2, 5], rel: 8, record: { kind: "cure", text: "{me:이/가} {client:을/를} 정성껏 치료했다", imp: 3, p: 0.3 } },
      magic: { gold: [3, 7], rel: 3, fame: 2, record: { kind: "service", text: "{me:이/가} {client}의 의뢰로 {work:을/를} 해 주었다", imp: 3, p: 0.25 } },
      _: { gold: [2, 6], rel: 4, fame: 1, record: { kind: "service", text: "{me:이/가} {work}에서 실력을 인정받았다", imp: 3, p: 0.2 } },
    },
  };
  /* 지식이 태어나는 삶 (born, 데이터). 조건을 채운 어른이 날마다 p의 확률로 깨친다. 이미 아는 사람이 있으면 훨씬 드물다.
   *  { job, lv } 그 직업으로 솜씨 lv 이상 · { flag } 겪은 일(veteran 전선, widowed…) · { life: [사건 종류], n } 내 생애 사건
   *  { fame } 이름 · { title: true } 칭호(나라를 세운 사람 등) · { mixed: n } 내 마을에 다른 종족이 n명 이상 · text: 깨친 이야기
   *  p: 세계 하나에 하루 한 번 오는 기회 (기본 0.001, 몇 년에 한 번꼴) */
  function bornOk(w, n, b) {
    if (b.job && n.job !== b.job) return false;
    if (b.lv && Math.max(0, ...((JOBS[n.job] || {}).teaches || []).map((k) => skillLv(n, k))) < b.lv) return false;
    if (b.flag && !n.flags.has(b.flag)) return false;
    if (b.life && w.lifeOf(n.id).filter((e) => b.life.includes(e.kind)).length < (b.n || 1)) return false;
    if (b.fame && n.fame < b.fame) return false;
    if (b.title && !n.title) return false;
    if (b.mixed && w.residents(n.town).filter((m) => m.race !== n.race).length < b.mixed) return false;
    return true;
  }
  function knowledgeBirth(w) {
    const people = w.alive().filter((n) => isAdult(n) && !n.at_war);
    for (const K of CONTENT.knowledge) {
      if (!K.born) continue;
      // p는 세계 하나에 하루 한 번 오는 기회 (조건에 맞는 사람이 많아도 같다 → 어떤 세계엔 끝내 안 생긴다)
      const known = w.alive().some((n) => knows(n, K.id)), p = (K.born.p || 0.001) * (known ? 0.3 : 1);
      if (w.rng.next() > p) continue;
      const ok = people.filter((n) => !knows(n, K.id) && bornOk(w, n, K.born));
      if (!ok.length) continue;
      {
        const n = w.rng.choice(ok);
        learn(n, K.id);
        w.record("discovery", `${jo(n.name, "이/가")} ${fill(K.born.text || "오랜 경험 끝에 ‘{k}’{k:을/를} 터득했다", { k: K.name })}${known ? "" : ". 이 세계에서 처음 생겨난 지식이다"}`, { actor: n.id, town: n.town, imp: known ? 3 : 5, wr: 0.3, data: { skill: K.id, how: "life" } });
      }
    }
  }
  /** 수요: 적힌 조건을 모두 채워야 한다 */
  function demandMet(w, d) {
    if (!d || !Object.keys(d).length) return false;
    if (d.nations && Object.values(w.nations || {}).filter((x) => !x.ended).length < d.nations) return false;
    if (d.pop && w.alive().length < d.pop) return false;
    if (d.crime && recent(w, ["theft", "theft_unknown", "raid", "revenge", "duel"], d.within || 120) < d.crime) return false;
    if (d.race && !(seenRace(w, d.race) && w.alive().some((n) => n.race === d.race))) return false;
    if (d.events && recent(w, d.events, d.within || 120) < (d.n || 1)) return false;
    if (d.sick && w.alive().filter((n) => n.health < 6).length < d.sick) return false;
    if (d.war && !(w.war && w.war.active)) return false;
    if (d.gap && tradeGaps(w) < d.gap) return false;
    return true;
  }
  /** 저장된 세계 정의(w.defs)를 콘텐츠에 올린다. 이전 세계의 정의는 지운다 */
  function applyDefs(w) {
    for (const key of ["jobs", "works", "knowledge", "races"]) { const a = CONTENT[key]; for (let i = a.length - 1; i >= 0; i--) if (a[i].gen) a.splice(i, 1); } // 제자리에서 (다른 파일이 배열을 쥐고 있어도 맞게)
    for (const k of Object.keys(CONTENT.items)) if (CONTENT.items[k].gen) delete CONTENT.items[k];
    const d = w.defs || { jobs: [], works: [] };
    for (const j of d.jobs || []) CONTENT.jobs.push({ ...j, gen: true });
    for (const x of d.works || []) CONTENT.works.push({ ...x, gen: true });
    for (const x of d.knowledge || []) CONTENT.knowledge.push({ ...x, gen: true });
    for (const x of d.races || []) CONTENT.races.push({ ...x, gen: true });
    for (const [k, v] of Object.entries(d.items || {})) CONTENT.items[k] = { ...v, gen: true };
    reindex();
    if (root.Game && root.Game.syncGenItems) root.Game.syncGenItems(); // 화면 쪽 아이템 표에도
  }
  /* 직업이 서는 세상의 체계 (docs/WORK_STEPS.md 3-5f). 직업 정의의 needs: ["goods", "law"]에 적고, 체계가 없는 세계에서는 그 직업이 생기지 않는다.
   * 사람에게 걷는 세금과 여관 방값은 아직 체계가 없다(먼저 체계를 설계한다). 마탑 세금은 마을 금고에서만 뗀다 (docs/ECONOMY.md 17) */
  const SYSTEMS = {
    field: () => true, goods: () => true, news: () => true, law: () => true, burial: () => true, school: () => true, relations: () => true, wedding: () => true, faith: () => true,
    war: (w) => Object.keys(w.nations || {}).length > 1,
    tax: () => false, debt: () => true, lease: () => true, rooms: () => false,
  };
  const hasSystem = (w, id) => !!(SYSTEMS[id] && SYSTEMS[id](w));
  const jobNeedsMet = (w, j) => !j || (j.needs || []).every((id) => hasSystem(w, id));
  /** 지식 K로 새 직업 정의를 만든다 (데이터만). 단계는 분야의 행동 틀 하나 + 손맛 하나 (docs/WORK_STEPS.md 6장) */
  /** 세계가 만든 일의 손맛 단계 이름: 그 대상에 붙은 행동 이름(흙 다지기 · 유적 파기)이 있으면 그것, 없으면 대상 + 분야의 손놀림.
   *  예전엔 분야마다 한 낱말(힘쓰기 · 다듬기 · 식히기)이라 무엇을 하는지 보이지 않았다 */
  const CRAFT_STEP = { craft: "{noun} 다듬기", art: "{noun} 광택 내기", heat: "{noun} 굽기", nature: "{noun} 선별", body: "{noun} 작업", haul: "짐 싣기" };
  function craftStepName(K, dom, t) {
    const S = K.subject && subjectOf(K.subject), nm = S && (S.names || {})[dom];
    if (nm) return nm[2] || nm[0];
    if (GEN.step[dom + ":" + t.mg]) return GEN.step[dom + ":" + t.mg];
    const noun = K.noun || String(K.name).split(" ")[0];
    return CRAFT_STEP[K.haul ? "haul" : dom] ? fill(CRAFT_STEP[K.haul ? "haul" : dom], { noun }) : t.cn;
  }
  function makeJobDef(w, K) {
    const dom = (K.domain || ["craft"])[0], noun = K.noun || K.name, id = "w_" + K.id;
    const t = K.haul ? GEN.frame.haul : GEN.frame[dom] || GEN.frame.craft;
    const craft = { do: "craft", name: craftStepName(K, dom, t), mg: TOOL_AUTO[t.mg] ? t.mg : "observe", p: {}, w: 1.5 };
    const steps = [...t.acts.map((x) => ({ ...x, ...(K.route && x.do === "visit" ? { n: K.route } : {}) })), craft, ...(t.after || []).map((x) => ({ ...x }))];
    const job = { id, name: K.jobName || fill(GEN.name[dom] || "{noun} 일꾼", { noun }), income: [2.0, 5.0], entry_cost: 20, weight: 0, teaches: [K.id], needKnow: K.id,
      color: GEN.color[dom] || "#9a9a9a", workplace: GEN.place[dom] || "market", look: { hat: GEN.hat[dom] || "cap" }, born: w.day, from: K.id, needs: [...(K.needs || GEN.needs[dom] || [])] };
    const work = { id: id + "_work", job: id, name: K.workName || fill(GEN.work[dom] || "{noun} 일", { noun }), mins: 120, energy: 10, skill: K.id, steps,
      hint: `${K.name}${jo(K.name, "을/를").slice(K.name.length)} 아는 사람만 할 수 있는 일` };
    if (K.seasons) work.seasons = [...K.seasons];
    if (K.haul) Object.assign(job, { haul: K.haul, workplace: "inn", income: K.haul === "people" ? [2.0, 4.0] : [1.0, 2.5], look: { hat: K.haul === "people" ? "hat" : "cap" } }); // 길 위의 일 (haulHour)
    if (K.makes) Object.assign(work, { needs: { ...K.makes.needs }, gives: { ...K.makes.gives } }); // 물건을 만드는 지식
    else Object.assign(work, { client: K.client || (GEN.client[dom] ? GEN.client[dom](K) : "any"), effects: K.effects || GEN.effects[dom] || GEN.effects._ });
    if (K.client === null) delete work.client;
    return { job, work };
  }
  function genesis(w, force = false) {
    if (w.day % 5 !== 2 && !force) return;
    w.defs = w.defs || { jobs: [], works: [] };
    // 세계가 만든 직업은 사람 수에 맞게 (8명에 하나꼴까지), 새로 생기는 것도 한 달에 하나까지
    const live = CONTENT.jobs.filter((j) => j.gen && !j.spec && !j.ended).length;
    if (!force && (live >= Math.floor(w.alive().length / 8) || w.day - (w.lastGenesis ?? -999) < 30)) return;
    for (const K of CONTENT.knowledge) {
      if (!K.demand || CONTENT.jobs.some((j) => (j.teaches || []).includes(K.id)) || !demandMet(w, K.demand) || waiting(w, K.id)) continue;
      const who = w.alive().filter((n) => isAdult(n) && knows(n, K.id) && (n.controller !== "player" || canCall(w, K.id)) && !n.at_war && n.jail === 0 && !n.role && !towered(n)
        && (!feeds(JOBS[n.job]) || (w.foodPrice(w.towns[n.town]) === 1 && !w.towns[n.town].worry))); // 먹을 것을 만드는 사람(기르는 이 · 굽는 이 · 끓이는 이)은 곳간이 넉넉할 때만
      if (!who.length) continue;
      const n = maxBy(who, (x) => x.traits.ambition + x.traits.kindness * 0.5 + w.rng.next() * 0.3);
      if (!jobNeedsMet(w, makeJobDef(w, K).job)) continue; /* 기댈 체계가 없는 세계엔 생기지 않는다 */
      if (n.controller === "player") { n.called = { kind: "gen", id: K.id, day: w.day }; return; }
      startGen(w, K, n);
      return; // 한 번에 하나
    }
  }
  function startGen(w, K, n) {
    const { job, work } = makeJobDef(w, K);
    w.defs.jobs.push(job); w.defs.works.push(work); applyDefs(w); w.lastGenesis = w.day;
    const old = JOBS[n.job] ? JOBS[n.job].name : "", from = n.job;
    setJob(n, job.id); n.job_cooldown = 200; n.fame += 4; n.pioneer = job.id;
    w.record("job_born", `${K.name}${jo(K.name, "을/를").slice(K.name.length)} 아는 ${jo(n.name, "이/가")} ${old ? old + " 일을 그만두고 " : ""}이 세계 최초의 ‘${job.name}’${jo(job.name, "이/가").slice(job.name.length)} 되었다. 아무도 하지 않던 일이 생겨났다`, { actor: n.id, town: n.town, imp: 7, wr: 0.8, data: { job: job.id, from, skill: K.id, gen: true } });
  }

  const specName = (wk) => wk.specName || `${wk.name} 전문가`;
  /** 한 가지 업무만 파고드는 전문 직업을 연다 */
  function startSpec(w, j, wk, n) {
    const id = "s_" + wk.id, name = specName(wk);
    const job = { ...j, id, name, spec: j.id, weight: 0, emerge: undefined, born: w.day, look: { ...(j.look || {}) }, gen: undefined };
    delete job.emerge; delete job.gen; delete job.skill;
    const work = { ...wk, id: id + "_work", job: id, steps: wk.steps.map((s) => ({ ...s, p: { ...(s.p || {}), hard: -0.06 } })) };
    delete work.gen;
    w.defs.jobs.push(job); w.defs.works.push(work); applyDefs(w);
    n.side = j.id; setJob(n, id); n.pioneer = id; n.fame += 3;
    w.record("job_born", `${JOBS[j.id].name} 중에서도 ‘${wk.name}’만 파고든 ${jo(n.name, "이/가")} 이 세계 최초의 ‘${name}’${jo(name, "이/가").slice(name.length)} 되었다. 한 가지 일을 깊이 하는 사람이 나타났다`, { actor: n.id, town: n.town, imp: 5, wr: 0.5, data: { job: id, from: j.id, spec: true } });
  }

  // ================================================================ 직업의 생애: 전문화와 소멸
  /* 한 달에 한 번 본다.
   *  전문화: 업무가 둘 이상인 직업에 솜씨가 '숙련' 이상인 사람이 셋 이상이면, 그중 한 사람이 한 가지 업무만 파고드는 전문 직업을 연다.
   *          전문 직업은 그 업무 하나만 하고, 단계가 조금 수월하다(더 잘한다). 이름은 업무의 specName (없으면 "업무 이름 + 전문가").
   *  소멸: 세계에서 생긴 직업·드러난 직업에 1년(120일 × 2) 넘게 아무도 없고 수요도 없으면 사라진다. 수요가 다시 생기면 되살아난다. */
  function jobLife(w) {
    if (w.day % 30 !== 7) return;
    w.jobSeen = w.jobSeen || {}; w.defs = w.defs || { jobs: [], works: [] };
    const holders = {};
    for (const n of w.alive()) if (isAdult(n)) (holders[n.job] = holders[n.job] || []).push(n);
    for (const j of CONTENT.jobs) if (holders[j.id]) w.jobSeen[j.id] = w.day;
    // 전문화
    for (const j of CONTENT.jobs.filter((x) => w.jobOpen(x.id) && !x.spec)) {
      const crafts = worksOf(j.id).filter((x) => x.steps && !x.seasons);
      if (crafts.length < 2) continue;
      const main = (j.teaches || [])[0], skilled = (holders[j.id] || []).filter((n) => !towered(n) && main && skillLv(n, main) >= 3);
      if (skilled.length < 4 || w.rng.next() > 0.12) continue;
      const wk = crafts.find((x) => !JOBS["s_" + x.id]);
      if (!wk || waiting(w, wk.id)) continue;
      const n = maxBy(skilled.filter((x) => x.controller !== "player" || canCall(w, wk.id)), (x) => skillLv(x, main) + x.traits.ambition); if (!n) continue;
      if (n.controller === "player") n.called = { kind: "spec", id: wk.id, day: w.day }; else startSpec(w, j, wk, n);
    }
    // 소멸과 부활
    for (const j of CONTENT.jobs) {
      if (!j.gen && !j.emerge) continue;
      const K = j.from ? KNOW(j.from) : null;
      let need = K && K.demand ? demandMet(w, K.demand) : null;
      if (j.emerge) { try { need = j.emerge.demand(w) >= 1; } catch (e) { need = null; } }
      // 미리 정의된 직업(emerge)은 모든 세계가 함께 쓰는 정의라, 이 세계의 열린 목록에서만 뺀다 (다시 수요가 생기면 emergeJobs가 연다)
      const open = j.emerge ? (w.jobsOpen || []).includes(j.id) : !j.ended;
      if (open && !holders[j.id] && w.day - (w.jobSeen[j.id] ?? j.born ?? 0) > DPY * 2 && need !== true) {
        if (j.emerge) w.jobsOpen = w.jobsOpen.filter((x) => x !== j.id);
        else { j.ended = w.day; const d = (w.defs.jobs || []).find((x) => x.id === j.id); if (d) d.ended = w.day; }
        w.record("job_gone", `이 세계에 ‘${j.name}’ 일을 하는 사람이 더는 남지 않았다. 그 일의 명맥이 끊겼다`, { imp: 4, wr: 0.3, data: { job: j.id } });
      } else if (j.gen && j.ended && need === true && w.alive().some((n) => isAdult(n) && knows(n, j.from))) {
        j.ended = null; const d = (w.defs.jobs || []).find((x) => x.id === j.id); if (d) d.ended = null; w.jobSeen[j.id] = w.day;
        w.record("job_revived", `잊혔던 ‘${j.name}’ 일이 다시 필요해졌다. ${K.name}${jo(K.name, "을/를").slice(K.name.length)} 아는 사람이 그 일을 되살릴 것이다`, { imp: 4, wr: 0.3, data: { job: j.id } });
      }
    }
  }

  /* ---------- 처음으로 그 일을 여는 사람 (docs/DIVERSITY.md 8장). 주민은 바로 시작하고, 플레이어 차례가 오면 촌장이 찾아와 묻는다 (p.called → story.js THREADS.called) */
  /** 그 일을 찾는 사람이 얼마나 되나 (1이면 설 만하다) */
  const jobNeed = (w, j) => { try { return j.emerge.demand(w); } catch (e) { return 0; } };
  /** 플레이어에게도 차례가 오나: 지금 물어보는 중이거나, 지난 한 해 안에 사양한 일은 빼고 */
  const canCall = (w, id) => { const p = w.player; if (p && p.called && w.day - p.called.day > ANSWER) answerCall(w, false); return !!p && p.alive && p.job !== "hand" && !p.called && !(w.day - ((p.declined || {})[id] ?? -1e9) < DPY); };
  /** 플레이어의 대답을 기다리는 일인가 (여드레가 지나면 사양한 것으로 친다) */
  function waiting(w, id) {
    const p = w.player, c = p && p.called; if (!c || c.id !== id) return false;
    if (p.alive && w.day - c.day <= ANSWER) return true;
    answerCall(w, false); return false;
  }
  function openJob(w, n, id, text) {
    const from = n.job; w.jobsOpen = [...new Set([...(w.jobsOpen || []), id])]; setJob(n, id); n.job_cooldown = 200; n.fame += 3; n.pioneer = id;
    return w.record("job_born", text, { actor: n.id, town: n.town, imp: 7, wr: 0.8, data: { job: id, from } });
  }
  /** 처음으로 해 보자는 말에 플레이어가 답한다. 그사이 다른 사람이 열었으면 false */
  function answerCall(w, yes) {
    const p = w.player, c = p.called; if (!c) return false; delete p.called;
    if (!yes) { (p.declined = p.declined || {})[c.id] = w.day; return true; }
    if (c.kind === "gen") { const K = KNOW(c.id); if (CONTENT.jobs.some((j) => (j.teaches || []).includes(K.id))) return false; startGen(w, K, p); return true; }
    if (c.kind === "spec") { const wk = CONTENT.works.find((x) => x.id === c.id); if (!wk || JOBS["s_" + wk.id] || p.job !== wk.job) return false; startSpec(w, JOBS[wk.job], wk, p); return true; }
    if (w.jobOpen(c.id)) return false;
    openJob(w, p, c.id, `${JOBS[p.job].name} 일을 하던 ${jo(p.name, "이/가")} 이 세계에서 처음으로 ‘${JOBS[c.id].name}’ 일을 시작했다`); return true;
  }
  function emergeJobs(w) {
    w.jobsOpen = w.jobsOpen || [];
    for (const j of CONTENT.jobs) {
      if (!j.emerge || w.jobsOpen.includes(j.id) || waiting(w, j.id)) continue;
      if (jobNeed(w, j) < 1 || w.rng.next() > 0.025) continue;
      // 지식이 필요한 직업은 그 지식을 아는 사람만 시작할 수 있다
      const cands = w.alive().filter((n) => isAdult(n) && (n.controller !== "player" || canCall(w, j.id)) && !n.at_war && n.jail === 0 && !n.role && !n.title && !n.pioneer && !towered(n) && (!j.emerge.fit || j.emerge.fit(n, w)) && (!j.emerge.know || knows(n, j.emerge.know)));
      const n = maxBy(cands, (x) => x.traits.ambition + w.rng.next() * 0.5 + (x.dream && x.dream.job === j.id ? 1 : 0));   /* 그 일을 꿈꾸던 사람이 먼저 */
      if (!n) continue;
      if (n.controller === "player") { n.called = { kind: "emerge", id: j.id, day: w.day }; continue; }
      openJob(w, n, j.id, j.emerge.text(n, w, JOBS[n.job].name));
    }
  }
  /** 이 세계에 나타난 종족들 (숨은 종족·혼혈 종족은 처음 나타나야 목록에 든다) */
  function seenRace(w, id) {
    if (!w.racesSeen) w.racesSeen = [...new Set(w.npcs.map((n) => n.race))];
    return w.racesSeen.includes(id);
  }
  function racesInWorld(w) { seenRace(w, "_"); for (const n of w.npcs) if (!w.racesSeen.includes(n.race)) w.racesSeen.push(n.race); return CONTENT.races.filter((r) => w.racesSeen.includes(r.id)); }
  const recent = (w, kinds, days) => w.events.filter((e) => e && kinds.includes(e.kind) && w.day - e.day <= days).length;

  // ================================================================ 꿈 (NPC 스스로 정하는 삶의 방향)
  /* n.dream = { id, since, job?, ... }. 꿈의 정의(content.js)는
   *   weight(n,w): 이 사람이 이 꿈을 품을 만한 정도   init(n,w): 꿈에 딸린 값(예: 목표 직업)
   *   progress(n,w): 0~1   bias: {행동id: 배수}   name, text(n,w,d): 설명   done(n,w,d): 이룬 뒤 남길 문장 */
  function pickDream(n, w, silent = false) {
    const opts = CONTENT.dreams.filter((d) => !n.dream || d.id !== n.dream.id).map((d) => [d, Math.max(0, d.weight(n, w))]).filter(([, x]) => x > 0);
    if (!opts.length) { n.dream = null; return null; }
    const d = w.rng.choices(opts.map((o) => o[0]), opts.map((o) => o[1]));
    n.dream = { id: d.id, since: w.day, best: 0, ...(d.init ? d.init(n, w) : {}) };
    if (!silent) w.record("dream_start", d.startText ? d.startText(n, w) : `${jo(n.name, "이/가")} ‘${dreamName(n)}’${jo(dreamName(n), "이라는/라는").slice(dreamName(n).length)} 꿈을 품었다`, { actor: n.id, town: n.town, imp: d.startImp || 2, wr: d.startImp ? 0.6 : 0.15 });
    return n.dream;
  }
  const dreamName = (n) => { const d = n.dream && DREAMS[n.dream.id]; return d ? (typeof d.name === "function" ? d.name(n, n.dream) : d.name) : ""; };
  function dreamProgress(n, w) { const d = n.dream && DREAMS[n.dream.id]; return d ? clamp(d.progress(n, w, n.dream), 0, 1) : 0; }
  function dreamDay(n, w) {
    if (n.follows !== null && n.follows !== undefined) { const z = w.npcs[n.follows]; if (!z || !z.alive || !(z.plea || (z.dream && z.dream.id === "nation"))) n.follows = null; }   /* 앞장선 사람이 뜻을 접었거나 세상을 떠났다 */
    if (n.plea && n.controller === "player") return pleaDay(n, w);
    if (!isAdult(n) || n.controller === "player" || n.at_war) return;
    if (n.plea) return pleaDay(n, w);
    if (!n.dream || !DREAMS[n.dream.id]) { if (w.rng.next() < 0.04) pickDream(n, w); return; }
    const d = DREAMS[n.dream.id];
    if (d.daily) d.daily(n, w, n.dream);
    if (!n.dream) return;
    const pr = dreamProgress(n, w);
    if (pr > n.dream.best + 0.05) { n.dream.best = pr; n.dream.moved = w.day; }
    if (pr >= 1) {
      const name = dreamName(n);
      n.fame += 1; n.traits.ambition = clamp(n.traits.ambition - 0.05, 0, 1);
      if (d.complete) { const dream = n.dream; n.dream = null; d.complete(n, w, dream); return; }
      w.record("dream_done", d.done ? d.done(n, w, n.dream) : `${jo(n.name, "이/가")} 오랜 꿈이었던 ‘${name}’${jo(name, "을/를").slice(name.length)} 이뤘다`, { actor: n.id, town: n.town, imp: d.imp || 5, sent: 2, wr: 0.5 });
      n.dream = null;
      return;
    }
    // 2년 동안 한 걸음도 못 나아가면 꿈을 접는다
    if (w.day - (n.dream.moved ?? n.dream.since) > 2 * DPY && w.rng.next() < 0.02) {
      w.record("dream_lost", `${jo(n.name, "은/는")} 끝내 ‘${dreamName(n)}’의 꿈을 접었다`, { actor: n.id, town: n.town, imp: 3, wr: 0.2 });
      n.dream = null;
    }
  }

  // ================================================================ 세계의 사건 (플레이어와 무관하게 흘러간다)
  /* CONTENT.worldEvents의 각 항목: { id, when(w): 오늘 일어나는가, run(w, ctx) }. 새 사건은 content.js에 데이터로 더한다. */
  function worldEvents(w) {
    w.worldLog = w.worldLog || {};
    const ctx = { rng: w.rng, jo, power, adjust, clamp, maxBy, isAdult, JOBS, RACES, openTowns: () => Object.values(w.towns).filter((t) => !t.fallen),
      last: (id) => w.worldLog[id] ?? -1e9 };
    for (const ev of CONTENT.worldEvents) {
      try { if (ev.when(w, ctx)) { w.worldLog[ev.id] = w.day; ev.run(w, ctx); } } catch (e) { if (typeof console !== "undefined") console.warn("world event", ev.id, e); }
    }
  }

  // ================================================================ 용사와 마왕
  const borderTown = (w) => Object.values(w.towns).find((t) => t.border);
  const lordName = (w) => CONTENT.demonLords[w.war.lord_index % CONTENT.demonLords.length];
  /* ---------------------------------------------------------------- 마왕·마계·왕들: 전쟁이 언제, 얼마나 거세게 일어나는가
   *  마왕마다 성격이 있다 (w.war.lord: greed 욕망·cruelty 잔혹·cunning 교활·pride 오만, 0~1). 세계마다, 마왕마다 다르다.
   *  마계의 곳간 w.realm.wealth (0~100): 평화로우면 조금씩 차고 가끔 마계에 흉년이 든다. 전쟁 중엔 군대를 먹이느라 줄고 약탈로 찬다.
   *   - 곳간이 비고 욕망이 큰 마왕일수록 빨리 쳐들어온다. 전쟁 중 곳간이 바닥나면 (오만하지 않은 마왕은) 군대를 물린다(휴전).
   *  왕들: 나라마다 다스리는 사람(w.nations[id].ruler). 왕들이 용감하면 더 많이 싸우러 나가고 전선이 버틴다,
   *   너그럽고 신중하면 공물을 바쳐 전쟁을 미루기도 하고(잔혹한 마왕은 받지 않는다), 오만하고 용감하면 평화 중에 마계를 도발한다 */
  const LORD_WORD = { greed: ["욕심 없음", "욕심 많음", "탐욕스러움"], cruelty: ["자비로움", "잔혹함", "매우 잔혹함"], cunning: ["우직함", "교활함", "책략가"], pride: ["신중함", "오만함", "매우 오만함"] };
  const lordWords = (L) => Object.keys(LORD_WORD).map((k) => [k, L[k]]).sort((a, b) => Math.abs(b[1] - 0.5) - Math.abs(a[1] - 0.5)).slice(0, 2).map(([k, v]) => LORD_WORD[k][v < 0.35 ? 0 : v < 0.75 ? 1 : 2]);
  function makeLord(w) {
    const r = () => clamp(w.rng.gauss(0.5, 0.22), 0, 1);
    w.war.lord = { name: lordName(w), greed: r(), cruelty: r(), cunning: r(), pride: r(), since: w.day };
    return w.war.lord;
  }
  const lordOf = (w) => (w.war.lord && w.war.lord.name === lordName(w) ? w.war.lord : makeLord(w));
  const realmOf = (w) => (w.realm = w.realm || { wealth: 50 });
  const realmWord = (v) => (v < 15 ? "바닥났다" : v < 40 ? "부족하다" : v < 75 ? "충분하다" : "풍부하다");
  /* 왕의 핏줄이 없을 때 누구를 세우는가. 나라마다 다르고(N.kingBy) 세계마다 다르다. 없으면(옛 저장) 이름난 사람.
   * [즉위할 때 붙는 말, 고르는 잣대, 이웃 나라를 대하는 기풍(사이의 기준값에 더한다), 기풍의 이름] */
  const KING_BY = {
    fame: ["가장 이름난", (x) => x.fame + x.traits.ambition * 5 + (isElder(x) ? -3 : 0), -6, "명성을 다투는 기풍"], old: ["가장 나이 든", (x) => lifeFrac(x), 0], brave: ["가장 용감한", (x) => x.traits.bravery * 10 + x.fame * 0.2, -16, "용맹을 중시하는 기풍"],
    kind: ["가장 너그러운", (x) => x.traits.kindness * 10 + x.fame * 0.2, 14, "너그러운 기풍"], rich: ["가장 부유한", (x) => x.gold, -8, "재물을 다투는 기풍"],
  };
  /* 왕이 된 플레이어: 나라는 타고난 성격이 아니라 스스로 고른 뜻(p.reign)대로 움직인다. 싸움 · 사절 · 휴전은 저절로 정하지 않고 묻는다 (N.ask → story.js THREADS.realm) */
  const REIGN = { firm: { ambition: 0.8, bravery: 0.9, kindness: 0.3, greed: 0.4 }, even: { ambition: 0.5, bravery: 0.5, kindness: 0.55, greed: 0.5 }, mild: { ambition: 0.2, bravery: 0.5, kindness: 0.9, greed: 0.2 } };
  const kingTr = (k) => (k.controller === "player" && REIGN[k.reign]) || k.traits;
  const livesIn = (x) => (x.controller === "player" && x.home) || (x.going && x.going.kind === "move" && x.going.to) || x.town;   /* 플레이어는 나들이 중이어도 집이 있는 마을 사람이다 */
  const askKing = (w, nid, kind, d) => { const N = w.nations[nid]; N.ask = (N.ask || []).filter((q) => q.kind !== kind || q.who !== d.who); N.ask.push({ kind, day: w.day, ...d }); };
  const realmTowns = (w, N) => Object.values(w.towns).filter((t) => t.nation === N.id && !t.fallen);
  const seatOf = (towns) => towns.find((t) => CONTENT.towns.some((c) => c.id === t.id && c.tag === "왕도"));   /* 왕도가 있는 나라의 왕은 왕도에서 다스린다 */
  const ANSWER = 8;   /* 플레이어의 대답을 기다리는 날 */
  /** 왕위를 이을 사람: 세운 사람 → 왕의 자녀 → 그 나라의 잣대로 고른 어른. 플레이어도 그 나라에 집이 있으면 같은 잣대로 견준다. 한 번 사양한 사람(N.no)은 이번에는 건너뛴다 */
  function nextKing(w, N) {
    const towns = realmTowns(w, N), cur = N.ruler !== undefined && N.ruler !== null ? w.npcs[N.ruler] : null, founder = N.founder !== null && N.founder !== undefined ? w.npcs[N.founder] : null;
    const ok = (x) => x && x.alive && isAdult(x) && !x.at_war && x.id !== N.no && towns.some((t) => t.id === livesIn(x)) && !(x.title && cur && x === cur) && !Object.values(w.nations).some((M) => M !== N && M.ruler === x.id); // 한 사람이 두 나라를 다스리지는 않는다
    const blood = (ok(founder) && !cur ? founder : null) || (cur ? cur.children.map((c) => w.npcs[c]).filter(ok).sort((a, b) => b.age_days - a.age_days)[0] : null) || null;
    return { ok, blood, heir: blood || maxBy(w.alive().filter(ok), KING_BY[N.kingBy || "fame"][1]) || null };
  }
  /** 왕위에 오른다 */
  function crown(w, N, heir, blood) {
    const you = heir.controller === "player", cur = N.ruler !== undefined && N.ruler !== null ? w.npcs[N.ruler] : null, founder = N.founder !== null && N.founder !== undefined ? w.npcs[N.founder] : null, by = KING_BY[N.kingBy || "fame"];
    const word = (N.rulerTitle = N.rulerTitle || (founder && founder.title ? founder.title.split("의 ").pop() : "국왕"));
    if (cur && cur.title === `${nameOfNation(w, N.id)}의 ${word}`) cur.title = null;
    if (cur) delete cur.reign; for (const k of ["no", "call", "ask", "lost"]) delete N[k];
    heir.follows = null; if (heir.dream && heir.dream.id === "nation") heir.dream = null; // 왕이 되면 새 나라의 꿈과 따르던 사람을 내려놓는다
    N.how = blood ? "blood" : N.kingBy || "fame";   /* 어떻게 왕이 되었나 (제 소개와 이웃의 말에 나온다) */
    const seat = seatOf(realmTowns(w, N)), went = seat && livesIn(heir) !== seat.id && (you || (!heir.trip && !heir.away && !heir.jail));
    if (went && you) moveHome(w, seat.id); else if (went) { w.move(heir, seat.id); heir.home = seat.id; }
    N.ruler = heir.id; heir.title = `${nameOfNation(w, N.id)}의 ${word}`; heir.fame += 3;
    if (w.day > 1) { const T = w.towns[livesIn(heir)], got = []; for (const id of luxIn(w, T).slice(0, 2)) if (buyGoods(w, T, id, null)) { if (you && root.Game) root.Game.give(w, id, 1, "즉위하며 받기"); else invAdd(heir, id); got.push(itemOf(id).name); }   // 즉위: 나라 금고가 보석 · 반지를 들인다 (11-4)
      if (got.length) w.record("regalia", `${jo(heir.name, "이/가")} 즉위하며 ${got.join(" · ")}${jo(got[got.length - 1], "을/를").slice(got[got.length - 1].length)} 국고에 넣었다`, { actor: heir.id, town: T.id, imp: 2, wr: 0.3 }); }
    if (w.day > 1) w.record("crowned", cur ? `${jo(cur.name, "이/가")} ${cur.alive ? "물러나고" : "세상을 떠나"} ${blood ? "" : by[0] + " "}${jo(heir.name, "이/가")} ${nameOfNation(w, N.id)}의 새 ${jo(word, "이/가")} 되었다${went ? `. 왕도 ${jo(seat.name, "으로/로")} 거처를 옮겼다` : ""}` : `${jo(heir.name, "이/가")} ${nameOfNation(w, N.id)}의 ${jo(word, "이/가")} 되었다`,
      { actor: heir.id, target: cur ? cur.id : null, town: livesIn(heir), imp: 5, wr: 0.6, data: { nation: N.id } });
  }
  /** 왕위를 맡아 달라는 말에 플레이어가 답한다. 그사이 다른 사람이 앉았으면 false */
  function answerCrown(w, nid, yes) {
    const N = w.nations[nid], p = w.player; if (!N || !N.call || N.call.to !== p.id) return false;
    const blood = N.call.how === "blood", ok = yes && nextKing(w, N).ok(p); delete N.call;
    if (ok) crown(w, N, p, blood); else { N.no = p.id; ensureRulers(w); }
    return ok || !yes;
  }
  /** 플레이어가 왕위를 내려놓는다. 뒤를 이은 사람을 돌려준다 */
  function abdicate(w) {
    const p = w.player, N = Object.values(w.nations).find((M) => M.ruler === p.id); if (!N) return null;
    p.title = null; delete p.reign; for (const k of ["ask", "lost"]) delete N[k]; N.no = p.id; ensureRulers(w); if (N.ruler === p.id) N.ruler = null;
    return N.ruler === null ? null : w.npcs[N.ruler];
  }
  /** 나라마다 다스리는 사람이 비면 세운다 (왕위 계승). 플레이어 차례면 왕위를 비워 두고 여드레 동안 대답을 기다린다 (N.call → story.js THREADS.throne) */
  function ensureRulers(w) {
    for (const N of Object.values(w.nations || {})) {
      const towns = Object.values(w.towns).filter((t) => t.nation === N.id && !t.fallen), exile = N.ruler !== undefined && N.ruler !== null ? w.npcs[N.ruler] : null;
      if (!towns.length && (N.ended === undefined || N.ended === null) && exile && exile.alive && Object.values(w.towns).some((t) => t.nation === N.id)) continue;   /* 온 나라가 마왕군 손에 넘어갔다: 왕은 쫓겨나서도 왕이다 */
      if ((N.ended !== undefined && N.ended !== null) || !towns.length) { if (N.ruler !== undefined && N.ruler !== null) { const k = w.npcs[N.ruler]; if (k && k.title === `${nameOfNation(w, N.id)}의 ${N.rulerTitle || "국왕"}`) k.title = null; N.ruler = null; } continue; } // 사라진 나라엔 왕이 없다
      const cur = N.ruler !== undefined && N.ruler !== null ? w.npcs[N.ruler] : null;
      if (cur && cur.alive && !cur.at_war && cur.title === `${nameOfNation(w, N.id)}의 ${N.rulerTitle || "국왕"}`) { // 쫓겨나 칭호를 잃었으면 새로 세운다
        if (towns.some((t) => t.id === livesIn(cur))) { delete N.lost; continue; }
        if (cur.controller === "player") { if (N.lost === undefined) { N.lost = w.day; askKing(w, N.id, "seat", { to: (seatOf(towns) || maxBy(towns, (t) => w.residents(t.id).length)).id }); } if (w.day - N.lost <= ANSWER) continue; }   /* 집이 나라 밖이 되었다: 돌아올지 물려줄지 묻는다 */
      }
      if (N.call) { const c = w.npcs[N.call.to]; if (c.controller === "player" && w.day - N.call.day <= ANSWER && nextKing(w, N).ok(c)) continue; N.no = c.id; delete N.call; }
      const { heir, blood } = nextKing(w, N); if (!heir) continue;
      if (heir.controller === "player" && w.day > 1 && (N.founder !== heir.id || N.how)) { N.call = { to: heir.id, day: w.day, how: blood ? "blood" : N.kingBy || "fame" }; continue; }
      crown(w, N, heir, blood);
    }
  }
  /** 왕들의 기질 (살아 있는 왕들의 평균): resolve 싸울 뜻, mercy 너그러움 */
  function kingsMood(w) {
    const ks = Object.values(w.nations || {}).filter((N) => N.ended === undefined || N.ended === null).map((N) => (N.ruler !== undefined && N.ruler !== null ? w.npcs[N.ruler] : null)).filter((k) => k && k.alive);
    if (!ks.length) return { resolve: 0.5, mercy: 0.5, pride: 0.5, kings: [] };
    const avg = (f) => ks.reduce((s, k) => s + f(kingTr(k)), 0) / ks.length;
    return { resolve: avg((t) => t.bravery * 0.6 + t.ambition * 0.4), mercy: avg((t) => t.kindness * 0.7 + (1 - t.greed) * 0.3), pride: avg((t) => t.ambition * 0.5 + t.bravery * 0.5), kings: ks };
  }

  // ================================================================ 나라 사이 (사이 · 왕국 전쟁 · 인간 세계의 형편)
  /* w.ties["a|b"] = -100~100. 날마다 '기준값'으로 조금씩 다가가고, 국경 마찰·사절 같은 일이 끼어든다.
   *   기준값: 왕의 기질(야망·용맹·욕심은 나쁘게, 너그러움은 좋게) · 갈라져 나온 나라의 원한 · 두 나라 사람 사이의 혼인 · 외교관 · 지난 전쟁의 앙금 · 마왕이라는 공동의 적 · 굶주린 쪽의 욕심
   *   단계: 우호(40~) · 무난(5~) · 긴장(-35~) · 적대. 적대가 깊고 호전적인 왕이 있으면 선전포고 → 왕국 전쟁(w.natWar).
   * 인간 세계의 형편(humanWoe): 나라끼리의 전쟁·전사자·겨울 양식 걱정. 나쁠수록 마왕이 쳐들어오기 쉽고, 교활한 마왕일수록 그 틈을 노린다 */
  const tieKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const nationAlive = (w, id) => { const N = (w.nations || {})[id]; return !!N && (N.ended === undefined || N.ended === null) && Object.values(w.towns).some((t) => t.nation === id && !t.fallen); };
  const liveNations = (w) => Object.keys(w.nations || {}).filter((id) => nationAlive(w, id));
  const rulerOf = (w, id) => { const N = (w.nations || {})[id]; const k = N && N.ruler !== null && N.ruler !== undefined ? w.npcs[N.ruler] : null; return k && k.alive ? k : null; };
  const TIE_BANDS = [[40, "우호"], [5, "무난"], [-35, "긴장"], [-101, "적대"]];
  const tieBand = (v) => TIE_BANDS.find(([min]) => v >= min)[1];
  function tieOf(w, a, b) {
    if (a === b) return 100;
    w.ties = w.ties || {}; const k = tieKey(a, b);
    if (w.ties[k] === undefined) { const A1 = w.nations[a] || {}, B1 = w.nations[b] || {}; w.ties[k] = A1.from === b || B1.from === a ? -35 : Math.round(w.rng.uniform(0, 30)); }
    return w.ties[k];
  }
  function adjustTie(w, a, b, d) { tieOf(w, a, b); const k = tieKey(a, b); w.ties[k] = clamp(w.ties[k] + d, -100, 100); return w.ties[k]; }
  const kingWar = (k) => { if (!k) return 0.5; const tr = kingTr(k); return tr.ambition * 0.5 + tr.bravery * 0.3 + tr.greed * 0.2 + (k.controller === "player" ? 0 : mindOf(k, "war") / 500); }; // 호전성 0~1. 주민 왕은 겪어 온 싸움도 얹는다
  const hungryNation = (w, id) => Object.values(w.towns).some((t) => t.nation === id && !t.fallen && t.worry);
  /** 두 나라 사이가 향해 가는 기준값과 그 까닭 */
  function tieCtx(w) {
    const nat = (n) => (w.towns[n.town] ? w.towns[n.town].nation : null), couples = {}, dips = {};
    for (const n of w.alive()) {
      const x = nat(n); if (!x) continue;
      if ((JOBS[n.job] || {}).needKnow === "statecraft") dips[x] = (dips[x] || 0) + 1;
      const sp = n.spouse !== null && n.spouse !== undefined ? w.npcs[n.spouse] : null, y = sp && sp.alive ? nat(sp) : null;
      if (y && y !== x) { const k = tieKey(x, y); couples[k] = (couples[k] || 0) + 0.5; }
    }
    return { couples, dips };
  }
  /** 두 나라 마을 사이의 가장 가까운 거리 (이웃한 나라끼리만 국경 마찰·전쟁이 난다) */
  function natDist(w, a, b) {
    const ta = Object.values(w.towns).filter((t) => t.nation === a && !t.fallen), tb = Object.values(w.towns).filter((t) => t.nation === b && !t.fallen);
    let d = Infinity; for (const x of ta) for (const y of tb) d = Math.min(d, Math.hypot((x.x || 0) - (y.x || 0), (x.y || 0) - (y.y || 0))); return d;
  }
  const NEIGHBOR = 110;
  function tieBaseline(w, a, b, ctx) {
    ctx = ctx || tieCtx(w);
    let v = 10; const why = [];
    for (const id of [a, b]) { const k = rulerOf(w, id); if (!k) continue; const d = -(kingWar(k) - 0.5) * 70 + (kingTr(k).kindness - 0.5) * 20; v += d; if (d < -8) why.push(`${k.name}의 야심`); else if (d > 8) why.push(`${k.name}의 너그러움`); }
    for (const id of [a, b]) { const by = KING_BY[w.nations[id].kingBy]; if (by) { v += by[2]; if (by[3]) why.push(by[3]); } }
    const A1 = w.nations[a], B1 = w.nations[b];
    if ((A1.from === b && !A1.bless) || (B1.from === a && !B1.bless)) { const since = (A1.from === b ? A1.since : B1.since) ?? w.day, g = 30 * Math.exp(-(w.day - since) / (3 * DPY)); if (g > 3) { v -= g; why.push("분리 독립의 앙금"); } }
    const couples = Math.round(ctx.couples[tieKey(a, b)] || 0);
    if (couples) { v += Math.min(15, couples * 3); why.push("두 나라 사이의 혼인"); }
    const dips = (ctx.dips[a] || 0) + (ctx.dips[b] || 0);
    if (dips) { v += Math.min(15, dips * 5); why.push("외교관"); }
    for (const hst of w.natWarHist || []) if ([hst.a, hst.b].includes(a) && [hst.a, hst.b].includes(b)) { const g = 30 * Math.exp(-(w.day - hst.end) / (2 * DPY)); if (g > 3) { v -= g; why.push("지난 전쟁의 앙금"); } }
    if (w.war && w.war.active) { v += 20; why.push("마왕이라는 공동의 적"); }
    if (hungryNation(w, a) !== hungryNation(w, b)) { v -= 10; why.push("한쪽의 식량난"); }
    return { v: clamp(v, -100, 100), why: [...new Set(why)] };
  }
  const CLASH = [["사냥터", "사냥꾼들 사이에 시비가 붙어 피를 봤다"], ["목초지", "양 떼를 두고 다툼이 벌어졌다"], ["국경 다리", "통행세를 두고 병사들이 칼을 뽑았다"], ["샘", "물길을 두고 마을 사람들이 몸싸움을 벌였다"]];
  function bandWithMargin(prev, v) { // 이미 정한 단계는 경계를 3 넘게 넘어야 바뀐다 (경계에서 오락가락하지 않게)
    if (!prev) return tieBand(v);
    const i = TIE_BANDS.findIndex((x) => x[1] === prev), hi = i > 0 ? TIE_BANDS[i - 1][0] : Infinity, lo = TIE_BANDS[i][0];
    return v >= hi + 3 || v < lo - 3 ? tieBand(v) : prev;
  }
  /** 사절을 보낸다: 금고가 보석을 사 예물로 딸려 보낸다 (11-4). 바뀐 사이를 돌려준다 */
  function sendEnvoy(w, nid, to) {
    const k = rulerOf(w, nid), KT = w.towns[livesIn(k)], gem = luxIn(w, KT).find((id) => id !== "mead"), paid = gem ? buyGoods(w, KT, gem, null) : 0, v = adjustTie(w, nid, to, w.rng.randint(5, 9) + (paid ? 2 : 0));
    w.nations[nid].envoy = w.day; w.record("envoy", `${jo(k.title || k.name, "이/가")} ${nameOfNation(w, to)}에 사절단을 보내 선물을 건넸다. 두 나라 사이가 조금 누그러졌다`, { actor: k.id, town: KT.id, imp: 4, wr: 0.5 });
    return v;
  }
  /** 선전포고할 만한 형편인가: 칠 마을(국경 마을은 아니다)이 있는 이웃이고, 적대가 깊고, 마왕과 싸우는 중이 아니다. 전쟁 뒤엔 쉰다(세계 반년, 같은 두 나라 2년) */
  function canDeclare(w, a, b) {
    if (w.natWar || (w.war && w.war.active) || tieOf(w, a, b) >= -45 || !Object.values(w.towns).some((t) => t.nation === b && !t.fallen && !t.border)) return false;
    const last = (f) => Math.max(-1e9, ...(w.natWarHist || []).filter(f).map((x) => x.end));
    return w.day - last(() => true) > DPY / 2 && w.day - last((x) => [x.a, x.b].includes(a) && [x.a, x.b].includes(b)) > 2 * DPY && natDist(w, a, b) < NEIGHBOR;
  }
  /** 플레이어 왕이 강화를 청한다: 상대 왕이 너그러울수록, 우리가 이기고 있을수록, 쳐들어간 쪽이 물러설 때 잘 받아 준다 */
  function suePeace(w, nid) {
    const N = w.natWar, k = rulerOf(w, N.a === nid ? N.b : N.a), lead = (N.a === nid ? N.front - 50 : 50 - N.front) / 100; w.nations[nid].sued = w.day;
    if (w.rng.next() >= clamp(0.2 + (k ? kingTr(k).kindness * 0.4 : 0.3) + lead + (N.a === nid ? 0.2 : 0), 0.05, 0.95)) return false;
    const me = w.player; endNatWar(w, "peace", `${jo(me.title || me.name, "이/가")} 강화를 청해 ${jo(nameOfNation(w, N.a), "과/와")} ${jo(nameOfNation(w, N.b), "이/가")} 전쟁을 멈췄다`, { imp: 8, tie: -10 }); return true;
  }
  function tiesDay(w) {
    const ns = liveNations(w), ctx = tieCtx(w); w.tieBands = w.tieBands || {};
    for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
      const a = ns[i], b = ns[j], v0 = tieOf(w, a, b), base = tieBaseline(w, a, b, ctx).v, nA = nameOfNation(w, a), nB = nameOfNation(w, b), key = tieKey(a, b);
      let v = adjustTie(w, a, b, (base - v0) * 0.01 + w.rng.gauss(0, 0.3));
      const war = w.natWar && [w.natWar.a, w.natWar.b].includes(a) && [w.natWar.a, w.natWar.b].includes(b);
      const near = natDist(w, a, b) < NEIGHBOR;
      if (!war && near && v < 10 && w.rng.next() < 0.0012 * (1 + Math.max(kingWar(rulerOf(w, a)), kingWar(rulerOf(w, b))))) {
        const [where, what] = w.rng.choice(CLASH), t = w.rng.choice(Object.values(w.towns).filter((x) => [a, b].includes(x.nation) && !x.fallen));
        v = adjustTie(w, a, b, -w.rng.randint(6, 12) * (v < -15 ? 1.5 : 1)); // 이미 서먹한 사이면 더 크게 번진다
        w.record("border_clash", `${nA}${jo(nA, "과/와").slice(nA.length)} ${nB}의 국경 ${where}에서 ${what}. 두 나라 사이가 험악해졌다`, { town: t ? t.id : null, imp: 5, wr: 0.6, sent: -2 });
      } else if (!war && near && v > -30 && w.rng.next() < 0.001) {
        const k = [rulerOf(w, a), rulerOf(w, b)].filter(Boolean).sort((x, y) => kingTr(y).kindness - kingTr(x).kindness)[0];
        if (k && kingTr(k).kindness > 0.5) { const from = k === rulerOf(w, a) ? a : b, to = from === a ? b : a; if (k.controller === "player") askKing(w, from, "envoy", { to }); else v = sendEnvoy(w, from, to); }
      }
      const b0 = w.tieBands[key] || tieBand(v0), b1 = bandWithMargin(b0, v); w.tieBands[key] = b1;
      if (b0 !== b1 && near) w.record("ties", { 우호: `${nA}${jo(nA, "과/와").slice(nA.length)} ${jo(nB, "이/가")} 가까워졌다. 오가는 사람이 늘었다`, 무난: `${nA}${jo(nA, "과/와").slice(nA.length)} ${nB} 사이가 ${TIE_BANDS.findIndex((x) => x[1] === b1) < TIE_BANDS.findIndex((x) => x[1] === b0) ? "풀렸다" : "예전만 못하다"}`, 긴장: `${nA}${jo(nA, "과/와").slice(nA.length)} ${nB} 사이가 냉랭해졌다`, 적대: `${nA}${jo(nA, "과/와").slice(nA.length)} ${jo(nB, "이/가")} 서로를 원수처럼 여기게 되었다` }[b1], { imp: b1 === "적대" ? 7 : 5, wr: 0.6, data: { a, b, band: b1 } });
      if (canDeclare(w, a, b)) { // 선전포고: 호전적인 왕이 있으면
        const kA = rulerOf(w, a), kB = rulerOf(w, b), atk = kingWar(kA) >= kingWar(kB) ? a : b, to = atk === a ? b : a, k = rulerOf(w, atk);
        if (k && kingWar(k) > 0.55 && w.rng.next() < 0.01 * (kingWar(k) - 0.4) * 5) { if (k.controller === "player") askKing(w, atk, "war", { to }); else declareNatWar(w, atk, to); }
      }
    }
  }
  /** 왕국 전쟁을 연다: 공격하는 나라의 마을과 가장 가까운 상대 마을을 두고 싸운다 */
  function declareNatWar(w, a, b) {
    const ta = Object.values(w.towns).filter((t) => t.nation === a && !t.fallen), tb = Object.values(w.towns).filter((t) => t.nation === b && !t.fallen && !t.border);
    if (!ta.length || !tb.length) return null;
    const k = rulerOf(w, b), d = (t) => Math.min(...ta.map((x) => Math.hypot((x.x || 0) - (t.x || 0), (x.y || 0) - (t.y || 0))));
    const target = tb.filter((t) => !(k && k.town === t.id && tb.length > 1)).sort((x, y) => d(x) - d(y))[0] || tb[0];
    w.natWar = { a, b, since: w.day, front: 50, dead: { [a]: 0, [b]: 0 }, town: target.id, from: nearTo(target, ta).id, at: 1 };
    const ka = rulerOf(w, a), nA = nameOfNation(w, a), nB = nameOfNation(w, b);
    return w.record("natwar_start", `${ka ? `${ka.title || ka.name}${jo(ka.title || ka.name, "이/가").slice((ka.title || ka.name).length)}` : jo(nA, "이/가")} ${nB}에 선전포고했다. ${target.name}${jo(target.name, "을/를").slice(target.name.length)} 두고 두 나라가 싸움을 시작했다`, { actor: ka ? ka.id : null, town: target.id, imp: 9, wr: 1, sent: -4, data: { a, b, town: target.id } });
  }
  const natStrength = (w, id) => {
    const ad = w.alive().filter((n) => isAdult(n) && !n.at_war && w.towns[n.town] && w.towns[n.town].nation === id && !isElder(n));
    const fight = ad.reduce((s, n) => s + 1 + ((JOBS[n.job] || {}).fighter || (JOBS[n.job] || {}).guard ? 1.5 : 0) + (battleMage(n) ? 2 : 0), 0), k = rulerOf(w, id); // 전투 마법사는 병사보다 무겁다
    const fed = Object.values(w.towns).filter((t) => t.nation === id && !t.fallen).some((t) => t.worry) ? 0.8 : 1;
    return fight * (0.8 + (k ? kingTr(k).bravery * 0.4 : 0.2)) * fed * (0.85 + 0.15 * fedOf(w, id));
  };
  function endNatWar(w, how, text, o = {}) {
    const W2 = w.natWar; w.natWar = null;
    (w.natWarHist = w.natWarHist || []).push({ a: W2.a, b: W2.b, since: W2.since, end: w.day, how, dead: W2.dead, from: W2.from, town: W2.town, at: W2.at });
    w.ties[tieKey(W2.a, W2.b)] = clamp(o.tie ?? -25, -100, 100);
    return w.record(how === "truce" ? "natwar_truce" : how === "conquest" ? "conquest" : how === "repelled" ? "natwar_repelled" : "natwar_peace", text, { town: W2.town, imp: o.imp || 8, wr: 1, sent: o.sent || 0, data: { a: W2.a, b: W2.b, how } });
  }
  /** 왕국 전쟁의 하루: 국경이 밀고 밀리고, 전사자가 나고, 곳간이 준다. 한쪽이 밀리면 마을이 넘어가거나 물러나고, 지치면 강화한다 */
  function natWarDay(w) {
    const N = w.natWar; if (!N) return;
    if (!nationAlive(w, N.a) || !nationAlive(w, N.b) || !w.towns[N.town] || w.towns[N.town].nation !== N.b || w.towns[N.town].fallen) return endNatWar(w, "peace", `${w.towns[N.town] ? (w.towns[N.town].fallen ? jo(w.towns[N.town].name, "이/가") + " 마왕군에게 넘어가자 " : w.towns[N.town].name + "의 주인이 바뀌자 ") : ""}${jo(nameOfNation(w, N.a), "과/와")} ${jo(nameOfNation(w, N.b), "은/는")} 싸울 이유가 사라져 군대를 물렸다`, { imp: 6 });   /* 싸우던 나라가 사라지거나 마을이 떨어져 나갔다 */
    if (N.at === undefined) { N.from = nearTo(w.towns[N.town], Object.values(w.towns).filter((t) => t.nation === N.a && !t.fallen)).id; N.at = POST_AT.filter((v) => N.front > v).length; }   // 초소가 없던 저장
    const sa = natStrength(w, N.a), sb = natStrength(w, N.b) * 1.15; // 지키는 쪽이 조금 유리
    N.front = clamp(N.front + (sa / Math.max(1, sa + sb) - 0.5) * 3 + w.rng.gauss(0, 1.5), 0, 100);
    postsDay(w, N);
    const wrath = (id) => { const k = rulerOf(w, id); return k ? 0.3 + 0.7 * (kingTr(k).ambition + 1 - kingTr(k).kindness) : 1; };   // 왕마다 싸우는 법이 다르다: 야망이 크고 모진 왕의 군대일수록 상대가 많이 다치고 죽는다
    for (const side of [N.a, N.b]) for (const hurt of [false, true]) if (w.rng.next() < (hurt ? 0.12 : 0.06) * wrath(side === N.a ? N.b : N.a)) {
      const pool = w.alive().filter((n) => isAdult(n) && !isElder(n) && !n.at_war && n.controller !== "player" && !isRuler(w, n) && w.towns[n.town] && w.towns[n.town].nation === side);
      const long = w.day - N.since >= 60; // 싸움이 길어지면 탑의 수습도 불려 간다
      const fighters = pool.filter((n) => (JOBS[n.job] || {}).fighter || (JOBS[n.job] || {}).guard || battleMage(n) || (long && n.towerApprentice)), x = w.rng.choice(fighters.length && w.rng.next() < 0.7 ? fighters : pool);
      if (hurt) { if (x && !x.ill) { fallIll(w, x, "hurt", "국경 싸움에서"); x.health = Math.min(x.health, 5); } continue; }   // 다친 사람은 제 마을 의원 · 사제가 돌본다
      if (x) { N.dead[side] = (N.dead[side] || 0) + 1; w.die(x, `${jo(nameOfNation(w, side === N.a ? N.b : N.a), "과/와")}의 국경 싸움에서`, { why: "border", imp: 5 }); }
    }
    for (const t of Object.values(w.towns)) if ([N.a, N.b].includes(t.nation) && !t.fallen) t.food *= 0.995;
    const T = w.towns[N.town], nA = nameOfNation(w, N.a), nB = nameOfNation(w, N.b), days = w.day - N.since;
    if (days < 30) return; // 싸움은 적어도 한 달은 간다
    if (N.front >= 85) { // 마을이 넘어간다
      const kb = rulerOf(w, N.b), left = Object.values(w.towns).filter((t) => t.nation === N.b && !t.fallen && t.id !== T.id);
      T.nation = N.a; T.conquered = { from: N.b, day: w.day };
      if (kb && kb.controller !== "player" && kb.town === T.id && left.length) w.move(kb, left[0].id);   /* 플레이어 왕에게는 어디로 옮길지 묻는다 (ensureRulers) */
      if (!left.length) { w.nations[N.b].ended = w.day; if (kb) kb.title = null; return endNatWar(w, "conquest", `${jo(nA, "이/가")} ${nB}의 마지막 마을 ${T.name}마저 차지했다. ${jo(nB, "은/는")} 역사 속으로 사라졌다`, { imp: 10, sent: -6, tie: 0 }); }
      return endNatWar(w, "conquest", `${jo(nA, "이/가")} ${nB}의 ${T.name}${jo(T.name, "을/를").slice(T.name.length)} 차지했다. ${T.name} 사람들은 이제 ${nA}의 백성이다`, { imp: 9, sent: -4, tie: -45 });
    }
    if (N.front <= 15) { // 막아 냈다: 쳐들어온 나라가 물러나며 배상한다
      for (const t of Object.values(w.towns)) if (t.nation === N.b && !t.fallen) t.food += 20;
      return endNatWar(w, "repelled", `${jo(nB, "이/가")} ${T.name}${jo(T.name, "을/를").slice(T.name.length)} 지켜 냈다. ${jo(nA, "은/는")} 군대를 물리고 곡식으로 배상했다`, { imp: 8, tie: -35 });
    }
    const dead = (N.dead[N.a] || 0) + (N.dead[N.b] || 0);
    if (days > 40 && w.rng.next() < 0.01 + dead * 0.003 + (days > 120 ? 0.03 : 0)) return endNatWar(w, "peace", `${days}일의 싸움 끝에 ${nA}${jo(nA, "과/와").slice(nA.length)} ${jo(nB, "이/가")} 강화를 맺었다. ${dead}명이 전사했다`, { imp: 8, tie: -15 });
  }
  /** 인간 세계의 형편 0~1: 나라끼리의 전쟁, 최근의 전사자, 겨울 양식 걱정 */
  function humanWoe(w) {
    const ts = Object.values(w.towns).filter((t) => !t.fallen && !t.border);
    const dead = (w.natWarHist || []).filter((x) => w.day - x.end < 90).reduce((s, x) => s + (x.dead ? Object.values(x.dead).reduce((a, b) => a + b, 0) : 0), 0) + (w.natWar ? Object.values(w.natWar.dead).reduce((a, b) => a + b, 0) : 0);
    return clamp((w.natWar ? 0.4 : 0) + Math.min(0.3, dead * 0.04) + (ts.length ? ts.filter((t) => t.worry).length / ts.length * 0.3 : 0), 0, 1);
  }
  /** 마왕이 쳐들어오면: 싸우던 왕국들은 공동의 적 앞에서 휴전한다. 오만한 왕은 거부할 수도 있다 */
  function natTruce(w) {
    const N = w.natWar; if (!N) return;
    const ks = [rulerOf(w, N.a), rulerOf(w, N.b)].filter(Boolean), you = ks.find((k) => k.controller === "player"), proud = ks.find((k) => k !== you && k.traits.ambition * 0.5 + k.traits.bravery * 0.5 > 0.8 && w.rng.next() < 0.5);
    if (proud) return refuseTruce(w, proud);
    if (you) { const mine = you === rulerOf(w, N.a) ? N.a : N.b; return askKing(w, mine, "truce", { to: mine === N.a ? N.b : N.a }); }   /* 플레이어가 왕이면 답할 때까지 싸움이 이어진다 */
    joinHands(w);
  }
  /* ---------- 떨어져 나가겠다는 마을 (docs/DIVERSITY.md 8장): 뜻을 품은 사람은 선포하기 전에 왕에게 보내 달라고 한다 (n.plea). 주민 왕은 성격대로 답하고, 플레이어 왕에게는 찾아가 묻고 여드레를 기다린다 */
  const HOLD_GOLD = 40;
  const pleaMates = (w, n) => w.alive().filter((x) => x.follows === n.id && x.controller !== "player" && !x.at_war);
  /** 무엇이 아쉬워 떠나려 하고(why), 왕이 무엇을 내주면 마음이 기우나(give) */
  function pleaWant(w, n) {
    const T = w.towns[baseOf(n)], k = rulerOf(w, T.nation), why = T.worry ? "hunger" : k && n.race !== k.race && pleaMates(w, n).some((x) => x.race === n.race) ? "kin" : "sky";
    return { why, give: why === "hunger" || T.chief === n.id ? "gold" : "office" };
  }
  /** 붙잡으면 남을 가능성: 왕과의 정, 왕의 너그러움과 이름, 떠나려는 사람의 야심, 따르는 사람 수, 내주는 것 */
  function holdOdds(w, n, k, gift) {
    return clamp(0.35 + mindOf(n, crownKey(w, n)) / 250 + opinion(n, k.id) / 150 + (kingTr(k).kindness - 0.5) * 0.3 + Math.min(0.15, k.fame / 400) - (n.traits.ambition - 0.72) * 0.6 - Math.max(0, pleaMates(w, n).length - 2) * 0.04 + (gift ? 0.3 : 0), 0.05, 0.95);
  }
  const breakAway = (w, n, P, o) => foundNation(n, w, { name: P.name, style: P.style, race: P.race, go: true, ...o });
  /** 사는 마을. 플레이어는 나들이 중이어도 집이 있는 마을 */
  const baseOf = (n) => (n.controller === "player" && n.home) || n.town;
  function plead(w, n, k, P) {
    n.plea = { ...P, day: w.day };
    if (k.controller === "player") { askKing(w, P.nid, "plea", { who: n.id }); return null; }
    const t = kingTr(k), one = realmTowns(w, w.nations[P.nid]).length < 2;
    const how = w.rng.choices(["talk", "free", "force"], [0.25 + t.kindness * 0.6, (0.1 + t.kindness * 0.4) * (1 - t.ambition * 0.6) * (one ? 0.3 : 1), 0.1 + Math.max(0, t.ambition * 0.5 + t.bravery * 0.4 - t.kindness * 0.5)]);
    const give = w.rng.next() < 0.3 + t.kindness * 0.5 - t.greed * 0.2;
    if (n.controller === "player") { n.plea.how = how; n.plea.give = give; return n.plea; }   /* 왕의 대답은 이튿날 촌장이 전한다 (story.js THREADS.verdict) */
    return answerPlea(w, n, how, give);
  }
  /** 대답을 기다리는 사람의 하루. 그사이 왕이 바뀌었으면 새 왕이 답하고, 여드레가 지나면 그냥 선포한다 */
  function pleaDay(n, w) {
    const P = n.plea, k = rulerOf(w, P.nid); if (w.towns[baseOf(n)].nation !== P.nid) { delete n.plea; return; }
    if (n.controller === "player") { if (w.day - P.day > ANSWER) delete n.plea; return; }   /* 왕의 대답을 듣고도 오래 미루면 없던 일이 된다. 다시 청할 수 있다 */
    if (k && k.controller === "player" && w.day - P.day <= ANSWER) return;
    delete n.plea; if (k && k !== n && k.controller !== "player" && !k.at_war) plead(w, n, k, P); else breakAway(w, n, P);
  }
  /** 붙잡는 왕이 내주는 것: gold · office · 없으면 null */
  const pleaGift = (w, n, k, give) => { const want = pleaWant(w, n).give; return give && (want !== "gold" || k.gold >= HOLD_GOLD) ? want : null; };
  /** 왕의 대답: talk 붙잡는다(give면 바라는 것을 내준다) · free 보내 준다 · force 막는다. 아직 선포할 만큼 모이기 전(n.plea 없음)에도 말릴 수 있다. stay: 플레이어가 붙잡는 말에 스스로 한 대답 */
  function answerPlea(w, n, how, give, stay) {
    const P = n.plea, T = w.towns[baseOf(n)], k = rulerOf(w, T.nation), mates = pleaMates(w, n); if (!k || k === n) return null; delete n.plea;
    const who = k.title || k.name, one = realmTowns(w, w.nations[T.nation]).length < 2, rec = (kind, text, sent) => w.record(kind, text, { actor: k.id, target: n.id, town: T.id, imp: 6, sent, wr: 0.6 });
    if (how === "free") { adjust(n, k.id, 20); for (const x of mates) adjust(x, k.id, 10); return breakAway(w, n, P || {}, { bless: true }); }
    if (how === "talk") {
      const gift = pleaGift(w, n, k, give);
      if (stay === undefined ? w.rng.next() >= holdOdds(w, n, k, gift) : !stay) { if (P) return breakAway(w, n, P); adjust(n, k.id, -2); return null; }
      for (const x of mates) { x.follows = null; adjust(x, k.id, 4); }
      n.dream = null; n.held = w.day; adjust(n, k.id, 12);
      if (gift === "gold") { k.gold -= HOLD_GOLD; T.treasury = (T.treasury || 0) + HOLD_GOLD; }
      if (gift === "office") { const was = w.npcs[T.chief ?? -1]; T.chief = n.id; if (was && was.alive && was !== n) { adjust(was, k.id, -8); if (was.controller === "player") w.record("chief", `${jo(n.name, "이/가")} ${T.name}의 촌장이 되었다 (${was.name}의 뒤를 이어)`, { actor: n.id, target: was.id, town: T.id, imp: 4, wr: 0.6 }); } }
      return rec("held", `${one ? "나라를 새로" : "따로 나라를"} 세우려던 ${jo(n.name, "이/가")} ${who}의 말에 마음을 돌렸다. ${gift === "gold" ? `${jo(who, "은/는")} ${T.name} 곳간에 금화 ${HOLD_GOLD}닢을 보탰다` : gift === "office" ? `이제 ${T.name} 촌장을 맡는다` : one ? `${jo(nameOfNation(w, T.nation), "은/는")} 그대로 이어진다` : `${jo(T.name, "은/는")} 나라에 남는다`}`, 3);
    }
    for (const x of mates) { adjust(x, k.id, -12); if (x.traits.bravery + opinion(x, n.id) / 200 < 0.35 + w.rng.next() * 0.6) x.follows = null; }   /* 겁이 많고 정이 얕은 사람부터 돌아선다 */
    adjust(n, k.id, -40); const rest = pleaMates(w, n).length;
    if (P && rest >= Math.max(3, mates.length * 0.6)) return breakAway(w, n, P, { burst: true });
    const on = rest > 0 || n.traits.bravery > 0.6 || n.controller === "player"; if (on) n.dream = { id: "nation", since: w.day, best: 0 }; else { n.dream = null; n.held = w.day; }
    return rec("broken_up", `${jo(who, "이/가")} 사람을 보내 ${n.name}의 모임을 해산시켰다${on ? `. ${jo(n.name, "은/는")} 아직 뜻을 접지 않았다` : ""}`, -4);
  }
  function refuseTruce(w, k) { w.war.front = Math.max(0, w.war.front - 10); return w.record("truce_refused", `마왕군이 내려오는데도 ${jo(k.title || k.name, "은/는")} 휴전을 거부했다. 갈라진 인간들의 전선이 흔들린다`, { actor: k.id, imp: 8, wr: 1, sent: -4 }); }
  function joinHands(w) { const N = w.natWar; return endNatWar(w, "truce", `마왕군이 내려오자 ${jo(nameOfNation(w, N.a), "과/와")} ${jo(nameOfNation(w, N.b), "이/가")} 휴전하고 손을 잡았다. 공동의 적에 함께 맞서기로 했다`, { imp: 8, tie: 10 }); }
  /* ================================================================ 전쟁이 생활에 닿는 일 (docs/FIGHT_LAYOUT.md 11장 5단계)
   * 초소: 싸우는 두 나라 길 위에 셋(natWar.at = 쳐들어간 쪽이 쥔 수). 전선이 문턱을 3 넘게 지나면 주인이 바뀐다.
   * 보급: 군대는 날마다 먹는다(war.sup). 금고가 시장에서 사 상자(t.crate)에 담고, 짐꾼이든 누구든 먼저 집는 사람이 나른다.
   * 돌봄: 다친 병사는 진지에 눕는다. 돌보는 사람이 있으면 일어나 다시 싸우고, 없으면 집으로 가거나 숨진다.
   * 피난: 위태로운 마을 식구가 친척 마을에 가서 지낸다(n.away, why "refuge"). 잠잠해지면 돌아온다 */
  const POST_AT = [32, 57, 72], CAMP = "camp";
  /** 그 나라 군대가 모이는 마을: 쳐들어간 쪽은 상대와 가장 가까운 제 마을, 지키는 쪽은 싸움터가 된 마을 */
  const frontTown = (N, side) => (side === N.a ? N.from : N.town);
  const nearTo = (T, ts) => maxBy(ts, (x) => -Math.hypot((x.x || 0) - (T.x || 0), (x.y || 0) - (T.y || 0)));
  const postName = (w, N, i) => (i === 1 ? "가운데 초소" : `${w.towns[i ? N.town : N.from].name} 쪽 초소`);
  /** 초소 자리 셋 [x, y, 길 방향 dx, dy]: 쳐들어간 쪽 마을에서 싸움터 마을로 가는 길을 따라, 되도록 마을에서 떨어진 곳에 */
  function postPoints(w, N) {
    const R = N.from && w.towns[N.from] && routeOf(w, N.from, N.town); if (!R) return [];
    const L = R.path.slice(1).flatMap((t, i) => roadLineOf(w, R.path[i], t)), far = Object.keys(w.towns).map((id) => townPosOf(w, id)).filter(Boolean), all = [];
    for (let i = 1; i < L.length; i++) { const dx = L[i][0] - L[i - 1][0], dy = L[i][1] - L[i - 1][1], d = Math.hypot(dx, dy); for (let k = 0; k < d; k += 2) all.push([L[i - 1][0] + dx * k / d, L[i - 1][1] + dy * k / d, dx / d, dy / d]); }
    const P = [22, 18, 14, 0].map((r) => all.filter(([x, y]) => far.every(([a, b]) => Math.hypot(a - x, b - y) >= r))).find((o, i) => o.length > 13 || i === 3);   /* 가까운 두 마을이면 마을 쪽으로 조금씩 다가선다 */
    return P.length ? [0.15, 0.5, 0.85].map((f) => P[Math.round(f * (P.length - 1))]) : [];
  }
  function postsDay(w, N) {
    const up = N.at < 3 && N.front > POST_AT[N.at] + 3; if (!up && !(N.at > 0 && N.front < POST_AT[N.at - 1] - 3)) return;
    const i = up ? N.at++ : --N.at, side = up ? N.a : N.b, nm = postName(w, N, i);
    w.record("post_taken", `${jo(nameOfNation(w, side), "이/가")} ${jo(nm, "을/를")} 빼앗았다`, { town: N.town, imp: 5, wr: 0.6, data: { i, side } });
  }
  /** 먹여야 할 군대들: 마왕과 싸우는 연합군(전선 진지)과, 나라끼리 싸우는 두 나라 군대. need = 하루에 먹는 몫, from = 짐을 대는 마을들 */
  function armies(w) {
    const live = Object.values(w.towns).filter((t) => !t.fallen), N = w.natWar, out = [];
    if (w.war.active) out.push({ id: CAMP, at: campTown(w).id, need: w.alive().filter((n) => n.at_war).length, from: live });
    if (N) for (const s of [N.a, N.b]) { const ts = live.filter((t) => t.nation === s); out.push({ id: s, at: frontTown(N, s), need: Math.ceil(ts.reduce((k, t) => k + w.residents(t.id, true).length, 0) * 0.12), from: ts }); }
    return out;
  }
  const rations = (goods) => Object.entries(goods).reduce((s, [id, k]) => s + k * (id === GRAIN ? 3 : 1), 0);   /* 밀 한 섬은 세 끼 */
  /** 군대가 얼마나 먹고 있나 0~1 (사흘 치가 있으면 1) */
  const fedOf = (w, id) => { const a = armies(w).find((x) => x.id === id); return a && a.need ? clamp(((w.war.sup || {})[id] ?? a.need * 4) / (a.need * 3), 0, 1) : 1; };
  /** 금고에서 있는 만큼 꺼낸다 */
  const dig = (t, v) => { const g = Math.min(Math.max(0, t.treasury || 0), v); t.treasury = (t.treasury || 0) - g; t.tOut = (t.tOut || 0) + g; return g; };
  function supplyDay(w) {
    const S = (w.war.sup = w.war.sup || {}), as = armies(w);
    for (const id of Object.keys(S)) if (!as.some((a) => a.id === id)) delete S[id];
    for (const a of as) {
      S[a.id] = Math.max(0, (S[a.id] ?? a.need * 4) - a.need);
      const way = [...(w.trips || []).map((t) => t.sup), ...Object.values(w.towns).map((t) => t.crate)].reduce((s, c) => s + (c && c.to === a.id ? rations(c.goods) : 0), 0);
      if (S[a.id] + way >= a.need * 6) continue;
      const food = (t) => Object.keys(t.stock || {}).filter((id) => (itemOf(id) || {}).food && t.stock[id] > 2);
      const t = maxBy(a.from.filter((x) => !x.crate && !x.worry && (x.treasury || 0) > 20), (x) => food(x).reduce((s, id) => s + x.stock[id], 0) + x.food / 10); if (!t) continue;
      const goods = {}, want = clamp(a.need * 3, 4, 12); let k = 0;
      while (k < want) {   /* 시장에서 싼 것부터. 두 개는 마을 사람 몫으로 남긴다 */
        const id = food(t).sort((x, y) => stockPrice(w, t, x) - stockPrice(w, t, y))[0], v = id && buyGoods(w, t, id, null); if (!v) break;
        t.tOut = (t.tOut || 0) + v; goods[id] = (goods[id] || 0) + 1; k++;
      }
      const ad = w.residents(t.id, true).length, g = Math.min(Math.ceil((want - k) / 3), Math.floor((t.food - ad * 10) / 2));   /* 모자라면 곳간 곡식으로 */
      if (g > 0) { const p = mealPrice(w, t) * 3, b = Math.min(g, Math.floor((t.treasury || 0) / p)); if (b > 0) { t.food -= b; granPay(t, dig(t, b * p)); goods[GRAIN] = (goods[GRAIN] || 0) + b; } }
      if (!Object.keys(goods).length) continue;
      const r = routeOf(w, t.id, a.at);
      t.crate = { to: a.id, from: t.id, at: a.at, goods, day: w.day, fee: 3 + Math.round((r ? r.len : 0) / 25) };
    }
  }
  /** 상자를 부린다: 군대에 넘기고 품삯은 보낸 마을 금고가. 그새 싸움이 끝났으면 그 마을 곳간 · 시장에 푼다 */
  function dropCrate(w, n, c, hold) {   /* hold: 삯은 짐을 보낸 마을 길드에서 받는다 (플레이어) */
    const S = w.war.sup || {}, T = w.towns[c.at], on = armies(w).some((a) => a.id === c.to), g = dig(w.towns[c.from], c.fee);
    if (on) S[c.to] = (S[c.to] || 0) + rations(c.goods); else for (const [id, k] of Object.entries(c.goods)) if (id === GRAIN) T.food += k; else stockAdd(T, id, k);
    if (!hold) gotPaid(w, n, g); n.fame += 0.5;
    const what = cargoText(c.goods);
    if (on) w.record("supply", `${jo(n.name, "이/가")} ${jo(what, "을/를")} ${c.to === CAMP ? "전선 진지" : `${nameOfNation(w, c.to)} 군대`}에 전달했다`, { actor: n.id, town: T.id, imp: n.controller === "player" ? 3 : 1, wr: 0.1, sent: 2, data: { goods: c.goods, to: c.to } });
    return g;
  }
  /** 나르지 못한 상자는 떠난 마을 시장 · 곳간으로 돌아간다 */
  function crateBack(w, c) { const t = w.towns[c.from]; for (const [id, k] of Object.entries(c.goods)) if (id === GRAIN) t.food += k; else stockAdd(t, id, k); }
  /** 아침 7시: 하루 묵은 상자는 누군가 지고 나선다. 짐꾼 · 상인 · 전령이 먼저, 없으면 마음이 가거나 품삯이 아쉬운 사람 */
  function crateHour(w, now) {
    for (const t of Object.values(w.towns)) {
      const c = t.crate; if (!c || w.day <= c.day || t.fallen) continue;
      const n = maxBy(w.residents(t.id, true).filter((m) => m.controller !== "player" && !m.ill && !m.retired && m.health >= 5 && !(m.jail > 0) && !m.going && !isRuler(w, m) && !(w.appts || []).some((p) => p.state === "planned" && (p.a === m.id || p.b === m.id) && p.day <= w.day + 1)),
        (m) => (hauler(m) === "goods" || m.job === "merchant" || m.job === "courier" ? 2 : 0) + m.traits.kindness + m.traits.bravery - Math.min(1, (m.gold || 0) / 60) + w.rng.next());
      if (!n) continue;
      delete t.crate;
      if (c.at === t.id || !armies(w).some((a) => a.id === c.to)) { dropCrate(w, n, { ...c, at: armies(w).some((a) => a.id === c.to) ? c.at : t.id }); continue; }
      const tr = startTrip(w, n, "goods", t.id, c.at, now, { cargo: { ...c.goods } }); if (tr) tr.sup = c; else dropCrate(w, n, c);
    }
  }
  /** 군대가 먹을 것을 산다: 짐을 대는 마을 가운데 금고가 가장 넉넉한 곳이 낸다. 판 값을 돌려준다 (ask: 값만 묻는다) */
  function armyBuy(w, id, item, k, ask) {
    const a = armies(w).find((x) => x.id === id), t = a && maxBy(a.from, (x) => x.treasury || 0), p = t && stockSellPrice(w, w.towns[a.at], item), n = t ? Math.min(k, Math.floor((t.treasury || 0) / p)) : 0;
    if (n > 0 && !ask) { dig(t, n * p); (w.war.sup = w.war.sup || {})[id] = (w.war.sup[id] || 0) + rations({ [item]: n }); }
    return { n, gold: n * (p || 0), price: p || 0 };
  }
  const healsJob = (n) => worksOf(n.job).some((x) => x.effects && x.effects.heal);
  const lying = (w) => w.alive().filter((n) => n.at_war && n.ill);
  /** 누구나 거들 수 있는 일: 싸우다 다친 사람 돌보기 (전선 진지 · 싸우는 나라의 신전) */
  const NURSE = { id: "nurse", name: "부상자 치료", mins: 45, energy: 5, client: "hurt", skill: "medicine", effects: { nurse: 1 },
    steps: [{ name: "상처 살피기", tool: "observe", p: { rounds: 2 } }, { name: "붕대 감기", tool: "rhythm", p: { beats: 6, bpm: 76 } }] };
  /** 다친 병사를 돌본다 (솜씨 q 0~1): 자리에서 일찍 일어나고, 그날은 상처가 덧나지 않는다. 삯은 그 병사의 고향 금고가 */
  function nurse(w, by, n, q) {
    n.ill.nursed = w.day; n.health = Math.min(healthCap(n), n.health + 1 + 2 * q); treat(w, n, 2 + Math.round(q * 2)); adjust(n, by.id, 4 + Math.round(q * 6)); adjust(by, n.id, 2);
    const g = dig(w.towns[n.home] || borderTown(w), 2 + Math.round(q * 2)); if (by.controller === "player") handTo(w, by, g, { board: by.home, what: "부상자 치료" }); else gotPaid(w, by, g);
    if (by.controller === "player" || w.rng.next() < 0.15) w.record("care", `${jo(by.name, "이/가")} ${n.at_war ? "진지에서 " : ""}다친 ${jo(n.name, "을/를")} 돌봤다`, { actor: by.id, target: n.id, imp: by.controller === "player" ? 3 : 1, wr: 0.1 });
    return g;
  }
  /** 진지에 와 있는 의원 · 사제가 하루 셋씩 돌본다 */
  function careDay(w) {
    const at = campTown(w).id, L = lying(w); if (!L.length) return;
    for (const h of w.alive().filter((n) => n.controller !== "player" && !n.at_war && isAdult(n) && !n.trip && !n.ill && !(n.jail > 0) && locOf(n) === at && healsJob(n)))
      for (const n of L.filter((x) => x.ill && x.ill.nursed !== w.day).sort((a, b) => a.health - b.health).slice(0, 3)) nurse(w, h, n, clamp(0.4 + 0.12 * skillLv(h, "medicine") + w.rng.gauss(0, 0.1), 0, 1));
  }
  /** 그 마을이 싸움에 얼마나 위태로운가 0~1: 전선이 국경에 바짝 내려온 때, 쳐들어온 군대가 마을 쪽 초소까지 온 때 */
  function dangerOf(w, tid) {
    const N = w.natWar, ch = w.war.chain, aim = w.war.active && w.war.front < 35 && !(ch && ch.at > 0) ? aimOf(w) : null, demon = aim && aim.id === tid ? (35 - w.war.front) / 35 : 0;
    return clamp(Math.max(demon, N && N.town === tid ? (N.front - 60) / 25 : 0), 0, 1);
  }
  /** 식구가 함께 피난을 떠난다: 식구가 사는 마을로, 없으면 가까운 제 나라 마을로 */
  function flee(w, n, now) {
    const kin = [...family(n)].map((i) => w.npcs[i]).filter((m) => m && m.alive);
    const p = w.player, mine = (m) => m === p || (withPlayer(w, m) && p.town === n.town);   /* 플레이어와 한집에 사는 식구는 플레이어가 마을에 있으면 곁에 남는다 */
    if (mine(n)) return false;
    const at = (m) => (m === p ? m.home : m.town), go = [n, ...kin.filter((m) => !mine(m) && m.town === n.town && !m.at_war && !m.trip && !m.away && !m.going && !(m.jail > 0) && !isRuler(w, m) && (!isAdult(m) || m.id === n.spouse) && !(JOBS[m.job] || {}).guard)];
    const safe = Object.values(w.towns).filter((t) => t.id !== n.town && !t.fallen && !dangerOf(w, t.id) && routeOf(w, n.town, t.id));
    const host = maxBy(kin.filter((m) => safe.some((t) => t.id === at(m))), (m) => opinion(n, m.id)), own = safe.filter((t) => t.nation === w.towns[n.town].nation);
    const T = host ? w.towns[at(host)] : maxBy(own.length ? own : safe, (t) => -routeOf(w, n.town, t.id).len); if (!T) return false;
    const stay = w.rng.randint(6, 10);
    for (const m of go) { m.going = { to: T.id, kind: "visit", why: "refuge", stay, host: host ? host.id : undefined }; depart(w, m, now); }
    w.record("refuge", go.length > 1 ? `${n.name}네 식구 ${go.length}명이 ${jo(T.name, "으로/로")} 피난을 떠났다` : `${jo(n.name, "이/가")} ${jo(T.name, "으로/로")} 피난을 떠났다`, { actor: n.id, target: host ? host.id : null, town: n.town, imp: 4, wr: 0.4, sent: -1, data: { to: T.id, k: go.length } });
    return true;
  }
  /** 첫날의 세계: 싸우는 중이거나, 마왕이 있어도 조용하거나, 마왕의 자리가 비었다. 나라끼리 싸운 옛일도 있다 */
  function initWar(w) {
    const R = w.rng, r = R.next(), on = r < 0.35, empty = r >= 0.78;
    w.war = { active: on, front: on ? R.randint(42, 62) : 50, lord_index: R.randint(0, CONTENT.demonLords.length - 1), hero: null, hero_wait: R.randint(3, 40), peace_until: null, refused: new Set(), offer: null, since: w.day, ...(empty ? { needLord: true } : {}) };
    const L = makeLord(w); realmOf(w).wealth = R.randint(10, on ? 60 : 90);
    oldWars(w);
    if (on) w.record("war_start", `${jo(L.name, "이/가")} 북쪽 황무지에서 군세를 일으켰다. 회색탑이 최전선이 되었다`, { imp: 9, data: { lord: { ...L } } });
    else if (empty) for (const n of w.npcs.filter((x) => lifeFrac(x) > 0.6 && x.traits.bravery > 0.6)) if (R.next() < 0.5) n.flags.add("veteran");   /* 옛 마왕과 싸웠던 어르신 */
    if (!on) w.record("old_days", empty ? `${jo(L.name, "이/가")} 쓰러진 지 오래다. 북쪽 마계의 왕좌는 비어 있다` : `북쪽 마계에는 ${jo(L.name, "이/가")} 있다 (${lordWords(L).join(" · ")}). 아직은 조용하다`, { imp: 6 });
  }
  /** 이 세계가 열리기 전 나라끼리 싸운 옛일: 이웃한 두 나라 사이가 나쁘게 시작한다 */
  function oldWars(w) {
    const R = w.rng, ns = liveNations(w), pairs = [], ago = ["지난해", "두 해 전", "세 해 전"];
    for (const a of ns) for (const b of ns) if (a !== b && natDist(w, a, b) < NEIGHBOR && Object.values(w.towns).some((t) => t.nation === b && !t.border)) pairs.push([a, b]);
    if (pairs.length) for (const y of R.shuffle([2, 1, 0]).slice(0, R.choices([0, 1, 2], [0.45, 0.4, 0.15])).sort((x, z) => z - x)) {
      const [a, b] = R.choice(pairs), T = R.choice(Object.values(w.towns).filter((t) => t.nation === b && !t.border)), end = w.day - DPY * y - R.randint(10, 110), won = R.next() < 0.5, dead = { [a]: R.randint(1, 6), [b]: R.randint(1, 6) }, nA = nameOfNation(w, a), nB = nameOfNation(w, b);
      (w.natWarHist = w.natWarHist || []).push({ a, b, since: end - R.randint(40, 150), end, how: won ? "repelled" : "peace", dead, from: nearTo(T, Object.values(w.towns).filter((t) => t.nation === a)).id, town: T.id, at: 1 });
      adjustTie(w, a, b, -R.randint(30, 60));
      const folk = (id, f) => R.shuffle(w.npcs.filter((n) => w.towns[n.town].nation === id && age(n) - y - 1 >= adultAge(n.race) && f(n))), vets = [a, b].flatMap((id) => folk(id, (n) => lifeFrac(n) < 0.7).sort((m, n) => n.traits.bravery - m.traits.bravery).slice(0, 1 + Math.ceil(dead[id] / 3)));
      for (const n of vets) n.flags.add("veteran");   /* 그 싸움에서 돌아온 사람, 짝을 잃은 사람, 그 마을 사람은 아직 기억한다 */
      for (const id of [a, b]) for (const n of folk(id, (x) => x.spouse === null && !x.flags.has("veteran")).slice(0, Math.floor(dead[id] / 3))) { n.flags.add("widowed"); vets.push(n); }
      w.record("old_days", `${ago[y]}, ${jo(nA, "과/와")} ${jo(nB, "이/가")} ${jo(T.name, "을/를")} 두고 싸웠다. ${dead[a] + dead[b]}명이 전사했다`, { town: T.id, imp: 6, wr: 0.8, notify: vets.map((n) => n.id), data: { a, b } });
    }
  }
  function provoke(w, k) { w.war.provoked = (w.war.provoked || 0) + 1; w.record("provoke", `${k.title || k.name} ${jo(k.name, "이/가")} 기사들을 이끌고 마계 국경을 넘어 마물의 둥지를 불태웠다. ${jo(lordOf(w).name, "이/가")} 이를 갈고 있다고 한다`, { actor: k.id, town: livesIn(k), imp: 6, wr: 0.7 }); }
  /** 평화로운 날: 마계의 곳간이 변하고, 왕들이 도발하거나 공물을 바치고, 마왕이 쳐들어올지 정한다 */
  function peaceDay(w) {
    const war = w.war, R = realmOf(w), K = kingsMood(w);
    R.wealth = clamp(R.wealth + 0.06 + w.rng.gauss(0, 0.25), 0, 100);
    if (w.day % DPY === 70 && w.rng.next() < 0.2) { R.wealth = Math.max(0, R.wealth - 25); w.record("realm_famine", "북쪽 마계에 흉년이 들었다는 소문이 돈다. 굶주린 마물들이 국경을 기웃거린다", { imp: 6, wr: 0.5 }); }
    if (w.day < (war.peace_until ?? 0)) return;
    // 새 마왕: 앞의 마왕이 쓰러진 뒤엔 새 마왕이 일어나야 전쟁이 난다
    if (war.needLord) { if (w.rng.next() < 0.004) { war.needLord = false; war.lord_index += 1; const L = makeLord(w); w.record("lord_rise", `북쪽 마계에서 ${jo(L.name, "이/가")} 새 마왕이 되었다 (${lordWords(L).join(" · ")})`, { imp: 7, wr: 0.8, data: { lord: { ...L } } }); } return; }
    const L = lordOf(w);
    // 오만하고 용감한 왕들은 평화 중에 마계를 건드린다
    if (K.kings.length && K.pride > 0.65 && w.rng.next() < 0.002 * (K.pride - 0.5) * 4) {
      const k = maxBy(K.kings, (x) => kingTr(x).bravery + kingTr(x).ambition);
      if (k.controller === "player") askKing(w, Object.values(w.nations).find((N) => N.ruler === k.id).id, "provoke", {}); else provoke(w, k);
    }
    const woe = humanWoe(w), cun = L.cunning ?? 0.5;
    const watchKey = w.natWar ? w.natWar.since : -1;
    if (woe > 0.35 && cun > 0.6 && war.watched !== watchKey && w.rng.next() < 0.05) { war.watched = watchKey; /* 소문은 전쟁 하나에 한 번 */ w.record("lord_watch", `인간들끼리 싸우는 틈을 노려 ${jo(L.name, "이/가")} 군세를 모으고 있다는 소문이 돈다`, { imp: 6, wr: 0.8, sent: -2 }); }
    const p = 0.002 * (0.3 + L.greed) * (R.wealth < 20 ? 3 : R.wealth < 40 ? 1.6 : R.wealth > 75 ? 0.5 : 1) * (1 + (war.provoked || 0) * 0.6) * (1 + woe * (1 + cun * 3)); // 교활한 마왕일수록 인간 세계가 흔들릴 때 쳐들어온다
    if (w.rng.next() >= p) return;
    // 공물: 너그럽고 신중한 왕들은 공물로 전쟁을 미루려 한다. 욕심 많은 마왕은 받고, 잔혹하거나 오만한 마왕은 받지 않는다
    if (K.kings.length && K.mercy > 0.55 && !war.provoked && w.rng.next() < 0.6) {
      if (L.cruelty < 0.6 && L.pride < 0.7 && w.rng.next() < 0.4 + L.greed * 0.5) {
        payTribute(w); war.peace_until = w.day + w.rng.randint(1, 2) * DPY;
        w.record("tribute", `${K.kings.map((k) => k.name).join("·")} 왕들이 ${L.name}에게 곡식과 금을 공물로 바쳐 전쟁을 미뤘다. 마을마다 곳간이 줄었다`, { imp: 7, wr: 0.8, sent: -2 });
        return;
      }
      w.record("tribute_refused", `왕들이 공물을 보냈지만 ${jo(L.name, "은/는")} 사신을 돌려보냈다`, { imp: 6, wr: 0.6 });
    }
    war.active = true; war.front = 50; war.refused = new Set(); war.hero_wait = w.rng.randint(5, 40); war.since = w.day; war.starved = false; war.chain = null;   /* 거점 사슬은 화면 쪽(game.js ensureChain)이 마왕 성격대로 새로 짠다 */
    const why = woe > 0.35 && cun > 0.6 ? `인간들이 갈라진 틈을 노린 ${L.name}` : war.provoked ? `왕들의 도발에 분노한 ${L.name}` : R.wealth < 20 ? `마계에 굶주림이 돌자 곡식을 빼앗으려는 ${L.name}` : L.greed > 0.7 ? `땅 욕심에 눈이 먼 ${L.name}` : L.name;
    war.provoked = 0;
    w.record("war_start", `평화는 오래가지 않았다. ${jo(why, "이/가")} 군세를 일으켜 다시 전쟁이 시작되었다`, { imp: 9, data: { lord: { ...L }, realm: Math.round(R.wealth) } });
    natTruce(w);
  }

  function enlist(n, w, days = null) {
    n.at_war = true;
    n.service_left = days || w.rng.randint(60, 150);
    n.home = n.town;
    n.town = borderTown(w).id;
    w.record("enlist", `${jo(n.name, "이/가")} ${lordName(w)}의 군대와 싸우기 위해 전선으로 떠났다`, { actor: n.id, town: n.home, imp: n.controller === "player" ? 5 : 4, wr: 0.4 });
  }

  function returnHome(n, w, text = null, imp = 4) {
    n.flags.add("veteran"); // 전선을 겪고 돌아온 사람
    n.at_war = false;
    if (n.role === "hero") n.role = null;
    let home = w.towns[n.home];
    if (home.fallen) home = w.rng.choice(Object.values(w.towns).filter((t) => !t.fallen));
    n.town = home.id;
    if (n.controller !== "player" && (!n.house || w.assets[n.house].town !== home.id)) settleIn(w, n, pickHouse(w, home.id));
    n.fame += 2;
    { const g = Math.min(Math.max(0, home.treasury || 0), w.rng.randint(20, 50)); home.treasury = (home.treasury || 0) - g; handTo(w, n, g, { board: home.id, what: "참전 보수" }); }   // 참전 삯은 금고에서
    w.record("return", text || `${jo(n.name, "이/가")} 참전 용사가 되어 ${jo(home.name, "으로/로")} 돌아왔다`, { actor: n.id, town: home.id, imp, wr: 0.4 });
  }

  function soldierDay(n, w) {
    const hero = n.role === "hero";
    gainExp(n, "body", "battle");
    { const T = w.towns[n.home]; if (T && (T.treasury || 0) >= 1) { T.treasury -= 1; handTo(w, n, 1, { board: n.home, what: "참전 보수" }); } }
    // 전장은 위험하지만, 싸우러 간 사람 대부분은 살아 돌아온다. 크게 다치면 먼저 집으로 보내진다
    const fierce = 0.3 + 1.4 * lordOf(w).cruelty;   // 전쟁은 세계마다 다르다: 자비를 아는 마왕의 군대는 달아나는 사람을 보내 주고, 잔혹한 마왕의 군대는 칼에 독을 바른다
    if (n.ill) {   // 다쳐 진지에 누웠다: 아무도 돌보지 않으면 상처가 덧나기도 하고, 이레가 넘으면 집으로 보내진다
      if (n.ill.until <= w.day) n.ill = null;
      else if (!hero && !(n.ill.nursed >= w.day - 1) && w.rng.next() < 0.008 * fierce) return w.die(n, "전장에서 다친 상처가 덧나", { why: "war", imp: n.controller === "player" ? 7 : 5, kind: "fallen" });
      else if (!hero && w.day - n.ill.since > 7) { returnHome(n, w, `${jo(n.name, "이/가")} 전장에서 크게 다쳐 ${jo(w.towns[n.home] && !w.towns[n.home].fallen ? w.towns[n.home].name : "후방", "으로/로")} 돌아왔다`, 4); n.health = Math.min(n.health, 5); return; }
      else return;
    }
    const deathP = (hero ? 0.0006 : (0.0008 + (w.war.front < 30 ? 0.0012 : 0)) * (1.3 - 0.3 * fedOf(w, CAMP))) * fierce; // 굶주린 진지는 더 많은 목숨을 앗는다
    if (w.rng.next() < deathP) {
      if (hero) { w.war.hero = null; w.war.hero_wait = 30; w.die(n, `용사로서 ${lordName(w)}의 군대와 싸우다`, { why: "war", imp: 9, kind: "fallen" }); }
      else w.die(n, `${lordName(w)}의 군대와 싸우다 전장에서`, { why: "war", imp: n.controller === "player" ? 7 : 5, kind: "fallen" });
      return;
    }
    if (w.rng.next() < (hero ? 0.03 : 0.008)) {
      n.fame += hero ? 3 : 1;
      const what = w.rng.choice(["마왕군의 장수를 베었다", "포위된 동료들을 구해냈다", "적의 보급로를 끊었다", "괴물 무리를 막아냈다"]);
      w.record("deed", `${jo(n.name, "이/가")} 전장에서 ${what}`, { actor: n.id, imp: hero ? 6 : 4, wr: 0 });
    }
    if (!hero && w.rng.next() < 0.02) { fallIll(w, n, "hurt", "전선에서 싸우다"); n.ill.until = w.day + w.rng.randint(4, 10); n.health = Math.min(n.health, 6); return; }
    if (!hero) { n.service_left -= 1; if (n.service_left <= 0) returnHome(n, w); }
  }

  function makeHero(n, w) {
    n.role = "hero"; n.flags.add("former_hero"); n.fame += 5;
    if (n.at_war) n.town = borderTown(w).id; else enlist(n, w, 1e6);
    w.war.hero = n.id;
    w.record("hero", `${jo(n.name, "이/가")} 용사의 검을 들고 ${lordName(w)} 토벌에 나섰다`, { actor: n.id, imp: 9, wr: 0 });
  }
  function refuseHero(n, w) {
    w.war.refused.add(n.id);
    w.record("refuse", `${jo(n.name, "은/는")} 용사의 운명을 거부하고 평범한 삶을 택했다`, { actor: n.id, town: n.town, imp: 7, wr: 0.6 });
    w.war.hero_wait = 10;
  }
  /** 플레이어가 신탁에 답한다 */
  function answerOracle(w, accept) {
    const n = w.war.offer === null ? null : w.npcs[w.war.offer];
    w.war.offer = null;
    if (!n || !n.alive) return;
    if (accept) makeHero(n, w); else refuseHero(n, w);
  }

  function chooseHero(w) {
    const cands = w.alive().filter((n) => isAdult(n) && age(n) < 40 && n.jail === 0 && n.role === null
      && !w.war.refused.has(n.id) && !n.flags.has("former_hero"));
    if (!cands.length) return;
    const n = maxBy(cands, (c) => c.traits.bravery * 2 + c.fame * 0.1 + (c.flags.has("demon_grudge") ? 0.5 : 0)
      + w.rng.next() * 0.6);
    w.record("oracle", `여신의 신탁이 내려왔다. ${w.towns[n.town].name}의 ${RACES[n.race].name} ${w.jobName(n)} ${jo(n.name, "이/가")} 다음 용사로 지목되었다`, { actor: n.id, town: n.town, imp: 8, wr: 0.8 });
    if (n.controller === "player") { w.war.offer = n.id; return; }
    if (n.traits.bravery >= 0.45 || w.rng.next() < 0.4) makeHero(n, w); else refuseHero(n, w);
  }

  /* 마탑 결계 (docs/ECONOMY.md 18장): 마왕군은 마법으로도 전선을 때리고, 탑의 결계가 그것을 막는다.
   * 얼마나 매달리는지는 사람마다 다르다. 용감하고 너그러운 사람은 돈이 안 와도 밤을 새우고, 욕심 많은 사람은 나라에서 받은 돈(n.wardPay, 지난 철)만큼 움직인다. 사흘 치 밥값이면 넉넉하다. 전선이 밀리면 다들 더 매달린다 */
  const wardWill = (w, n) => { const tr = n.traits || {}, pay = Math.min(1, (n.wardPay || 0) / (mealPrice(w, w.towns[n.town]) * 9)); return clamp((0.3 * ((tr.bravery ?? 0.5) + (tr.kindness ?? 0.5)) + pay * (0.2 + 0.4 * (tr.greed ?? 0.5))) * (w.war.front < 35 ? 1.4 : 1), 0, 1); };
  const wardFolk = (w) => w.alive().filter((n) => towered(n) && !n.ill && !n.jail && !n.trip && !n.away);
  /** 결계의 두께 0~1. 솜씨가 좋을수록 두껍고, 수습은 탑주의 절반. 여섯 탑이 온 힘을 다하면 1에 가깝다 */
  const wardOf = (w, folk = wardFolk(w)) => Math.min(1, folk.reduce((s, n) => s + (n.towerLord ? 1 : 0.5) * (0.8 + 0.2 * skillLv(n, "magic_" + (n.towerLord || n.towerApprentice))) * wardWill(w, n), 0) / 8);
  const wardWord = (v) => (v > 0.6 ? "견고하다" : v > 0.4 ? "안정적이다" : "불안정하다");
  function warDay(w) {
    tiesDay(w); natWarDay(w); supplyDay(w); careDay(w);
    const war = w.war;
    ensureRulers(w); mendDay(w);
    if (!war.active) { peaceDay(w); return; }
    const L = lordOf(w), R = realmOf(w), K = kingsMood(w), mages = wardFolk(w), ward = wardOf(w, mages);   /* 지도를 세우기 전(탑이 없을 때)에는 마법 공세도 없다 */
    // 전쟁 중의 마계 곳간: 군대를 먹이느라 줄고, 전선을 밀어붙이면 약탈로 찬다. 바닥나면 오만하지 않은 마왕은 군대를 물리고, 오만한 마왕은 굶는 군대로 버틴다
    R.wealth = clamp(R.wealth - (0.04 + 0.1 * (1 - L.cunning)) + (war.front < 35 ? 0.04 + 0.08 * L.greed : 0), 0, 100); // 교활한 마왕은 군량을 아껴 오래 버틴다
    const fed = R.wealth > 0;
    if (!fed && L.pride < 0.75 && w.rng.next() < 0.05) return endWar(w, 1, "truce", `마계의 곳간이 바닥나자 ${jo(L.name, "이/가")} 군대를 물렸다. 싸움은 멎었지만 마왕은 아직 살아 있다`);
    if (!fed && !war.starved) { war.starved = true; w.record("realm_famine", `마계의 곳간이 바닥났다. 굶주린 마물들이 밤마다 ${L.name}의 진영을 빠져나간다`, { imp: 6, wr: 0.5 }); }
    // 화친: 한 해 넘게 끌고도 밀리는 왕들은 곡식을 바치고 싸움을 멈추려 한다. 너그러운 왕일수록 먼저 청하고, 오만하거나 잔혹한 마왕일수록 받지 않는다
    war.since = war.since ?? w.day; const years = (w.day - war.since) / DPY;
    if (years > 1 && war.front < 50 && K.kings.length && w.rng.next() < 0.004 * Math.min(3, years) * (0.5 + K.mercy)) {
      if (w.rng.next() < (1 - L.pride) * 1.2 + (L.greed - L.cruelty) * 0.3) { payTribute(w); return endWar(w, w.rng.randint(1, 2), "tribute", `${K.kings.map((k) => k.name).join("·")} 왕들이 ${L.name}에게 곡식을 바치고 화친을 맺었다. ${Math.floor(years)}년 넘게 끌던 싸움이 멎었다`); }
      w.record("tribute_refused", `지친 왕들이 화친을 청했지만 ${jo(L.name, "은/는")} 사신을 돌려보냈다`, { imp: 6, wr: 0.6 });
    }
    let hero = war.hero !== null ? w.npcs[war.hero] : null;
    if ((!hero || !hero.alive) && war.offer === null) {
      war.hero_wait -= 1;
      if (war.hero_wait <= 0) { chooseHero(w); hero = war.hero !== null ? w.npcs[war.hero] : null; }
    }
    const soldiers = w.alive().filter((n) => n.at_war && !n.ill).length * (0.7 + 0.3 * fedOf(w, CAMP));   /* 누운 사람은 싸우지 못하고, 굶으면 힘이 빠진다 */
    for (const n of mages) addXp(n, "magic_" + (n.towerLord || n.towerApprentice), wardWill(w, n));   /* 결계를 칠수록 솜씨가 는다 */
    // 전선: 교활한 마왕일수록 밀어붙이고, 마계 곳간이 넉넉하면 군세가 세다. 굶은 마왕군은 밀지 못한다. 왕들이 용감하면 버틴다
    const ch = war.chain && war.chain.nodes ? war.chain : null, atBorder = !ch || ch.at === 0, lost = lostTowns(w), aim = atBorder ? aimOf(w) : null;   /* 마을이 맞는 것은 전선이 국경이나 그 아래에 있을 때뿐 */
    /* 마을을 지키느라 군대가 갈라질수록 덜 밀고, 더 노릴 마을이 없으면 밀지 않는다 */
    const push = fed && (aim || !atBorder) ? (0.2 + L.cunning * 0.25 + (R.wealth > 60 ? 0.1 : 0) + (mages.length ? 0.6 * (1 - ward) : 0)) * Math.max(0.4, 1 - 0.2 * lost.length) + driveOf(w, aim) : 0; if (!fed) delete war.drive;
    war.front = clamp(war.front + w.rng.gauss(-push, 1.3) + 0.05 * soldiers + (K.resolve - 0.5) * 0.3 + (hero && hero.alive ? 0.3 : 0), 0, 100);
    /* 거점 사슬 (docs/FIGHT_LAYOUT.md 4-1): 전선 값은 맞닿은 거점의 기세. 다 차면 그 거점을 빼앗고, 바닥나면 마지막에 얻은 거점을 잃는다 */
    if (ch && war.front >= 100 && ch.at < ch.nodes.length) { const nd = ch.nodes[ch.at++]; nd.taken = true; war.front = 55; w.record("node_taken", `탄드렐 연합군이 ${jo(nd.name, "을/를")} 빼앗았다`, { imp: 7, wr: 0.5 }); }
    if (ch && ch.at > 0 && war.front <= 3) { const nd = ch.nodes[--ch.at]; nd.taken = false; war.front = 45; w.record("node_lost", `마왕군이 ${jo(nd.name, "을/를")} 되찾았다`, { imp: 7, wr: 0.5 }); }
    for (const t of lost) {
      if (t.fell === w.day - 1 && w.onMapChange) w.onMapChange(true);   /* 함락된 다음 날 진지가 물러난다 */
      if (t.thin && !t.thin.splice(0, 2).length) delete t.thin;   /* 쓰러뜨린 보초 자리는 며칠이면 다시 찬다 */
    }
    if (war.storm && war.storm.day < w.day) { const T = w.towns[war.storm.town], S = war.storm; war.storm = null; if (!T.fallen) (S.small ? raid : fall)(w, T); }   /* 들이친 날을 넘기도록 막은 사람이 없다 */
    else if (aim && !war.storm && war.front <= 3) strike(w, aim);
    else if (aim && !war.storm && war.front < 35 && w.rng.next() < (0.01 + L.greed * 0.02) * (war.drive ? 3 : 1)) {   /* 욕심 많은 마왕일수록 자주 약탈한다. 교활한 마왕의 약탈대는 앞마을을 돌아 그 너머를 친다. 결계가 두꺼울수록 문 앞에서 막힌다 */
      const far = w.rng.next() < L.cunning * 0.35 ? roadNear(w, [aim]) : [], bt = far.length ? w.rng.choice(far) : aim;
      const m = mages.length && w.rng.next() < ward ? maxBy(mages, (n) => wardWill(w, n) * w.rng.next()) : null;
      if (m) { m.fame += 1; w.record("ward", `${jo(bt.name, "을/를")} 덮친 ${lordName(w)}의 군대가 ${m.name}의 결계에 막혀 물러났다`, { actor: m.id, town: bt.id, imp: 6, wr: 0.5 }); } else strike(w, bt, true);
    }
    if (lost.length && war.front >= 60) liberate(w, lost[0], `탄드렐 연합군이 ${jo(lost[0].name, "을/를")} 되찾았다`);   /* 마지막에 넘어간 마을부터 */
    if (war.front >= 100) { if (hero && hero.alive && hero.controller !== "player") finalBattle(w, hero); else war.front = 95; }   /* 플레이어 용사는 직접 마왕성으로 간다 */
  }

  /** 공물: 마을마다 곳간에서 덜어 마계로 보낸다 */
  function payTribute(w) { for (const t of Object.values(w.towns)) if (!t.fallen) t.food *= 0.85; const R = realmOf(w); R.wealth = Math.min(100, R.wealth + 30); }
  /** 싸움이 멎는다(마왕은 살아 있다): 빼앗긴 마을이 돌아오고, 싸우러 간 사람들도 집으로 온다 */
  function endWar(w, years, kind, text) {
    const war = w.war;
    war.active = false; delete war.drive; war.storm = null; war.peace_until = w.day + years * DPY; war.front = 50; war.hero = null; war.offer = null; war.chain = null;
    w.record(kind, text, { imp: 8, wr: 0.8 });
    for (const t of lostTowns(w)) liberate(w, t, `마왕군이 물러나자 사람들이 ${jo(t.name, "을/를")} 되찾았다`);
    for (const n of w.alive().filter((x) => x.at_war)) returnHome(n, w);
  }
  /** 부서진 마을 고쳐 짓기 (docs/DIVERSITY.md 9장): t.ruin은 무너진 건물의 몫(0~1), t.scar는 그때 탄 땅의 몫(풀이 다시 돋을 때까지 남는다). 사는 사람이 많을수록, 목수가 있을수록 빠르다. 돈이 아니라 품으로 고친다 */
  const SCAR_DAYS = 70;
  function mendDay(w) {
    for (const t of Object.values(w.towns)) if (t.scar > 0 && !(t.ruin > 0) && w.day - t.ruinDay > SCAR_DAYS) { delete t.scar; delete t.ruinDay; }
    for (const t of Object.values(w.towns)) if (t.ruin > 0 && !t.fallen) {
      t.ruin -= 0.004 + w.residents(t.id, true).reduce((a, n) => a + (n.job === "builder" ? 0.01 : 0.002), 0); if (t.ruin > 0) continue;
      if (t.fell !== undefined) w.record("rebuilt", `${t.name} 사람들이 마을 복구를 마쳤다. 함락된 지 ${Math.max(1, w.day - t.fell)}일 만이다`, { town: t.id, imp: 6, wr: 0.7 });
      delete t.ruin; delete t.fell;
    }
  }
  /** 들이친 마왕군과의 싸움이 끝났다: 막아 냈으면 전선이 숨을 돌리고, 못 막았으면 함락 */
  function stormEnd(w, held) {
    const S = w.war.storm, t = S && w.towns[S.town]; w.war.storm = null; if (!t || t.fallen) return; if (!held) return (S.small ? raid : fall)(w, t);
    w.war.front = S.small ? Math.min(100, w.war.front + 5) : 20; w.record("storm_held", `${jo(w.player.name, "이/가")} ${t.name} 사람들과 함께 ${lordName(w)}의 ${S.small ? "약탈대를" : "군대를"} 문 앞에서 막아 냈다`, { actor: w.player.id, town: t.id, imp: S.small ? 6 : 8, wr: 0.9 });
    for (const n of w.residents(t.id)) adjust(n, w.player.id, 8);
  }
  /** 되찾은 마을: 피난 갔던 사람 가운데 용감한 사람부터 식구를 데리고 돌아온다. 새 마을에 눌러앉는 사람도 있다 */
  function liberate(w, t, text) {
    t.fallen = false; t.food = 60; delete t.thin; delete w.war.aim; if (w.war.active && lostTowns(w).length) w.war.front = Math.min(w.war.front, 50);   /* 다음 마을을 두고 다시 겨룬다 */
    const away = w.alive().filter((n) => n.fled === t.id); for (const n of away) delete n.fled;
    for (const n of away) if (isAdult(n) && n.controller !== "player" && n.town !== t.id && !n.at_war && !n.jail && !n.trip && (towered(n) || isRuler(w, n) || w.rng.next() < 0.3 + 0.6 * (n.traits.bravery ?? 0.5))) w.move(n, t.id);   /* 탑 사람은 제 탑으로, 왕은 제 나라로 꼭 돌아온다 */
    const k = away.filter((n) => n.town === t.id).length;
    w.record("liberation", text + (k ? `. 피난 갔던 ${k}명이 고향으로 돌아왔다` : ""), { town: t.id, imp: 8 });
    if (w.onMapChange) w.onMapChange(true);   /* 진지가 제자리로 */
  }
  /* ---- 전쟁이 번지는 길 (docs/DIVERSITY.md 9장): 국경이 무너지면 마왕군은 그 마을과 길로 이어진 다음 마을을 노린다 */
  const lostTowns = (w) => Object.values(w.towns).filter((t) => t.fallen).sort((a, b) => (b.fell ?? 0) - (a.fell ?? 0));   /* 마지막에 넘어간 마을부터 */
  const roadNear = (w, from) => Object.values(w.towns).filter((t) => !t.fallen && from.some((l) => { const r = l !== t && routeOf(w, l.id, t.id); return r && r.path.length === 2; }));
  /* 마왕의 성격이 고르는 마을: [잣대, 까닭] */
  const AIM = {
    greed: [(w, t) => t.food + (t.treasury || 0), "물자가 가장 많은 곳이다"], cruelty: [(w, t) => w.residents(t.id).length, "사람이 가장 많은 곳이다"],
    cunning: [(w, t) => -w.residents(t.id, true).filter((n) => (JOBS[n.job] || {}).guard || (JOBS[n.job] || {}).fighter || n.traits.bravery > 0.7).length, "지킬 사람이 가장 적은 곳이다"], pride: [(w, t) => (w.residents(t.id, true).some((n) => isRuler(w, n)) ? 1 : 0), "왕이 사는 곳이다"],
  };
  /** 마왕군이 지금 노리는 마을. 성한 마을이 셋만 남으면 더 뻗을 힘이 없다 (null) */
  function aimOf(w) {
    const war = w.war, bt = borderTown(w); if (!bt.fallen) return bt;
    if (Object.values(w.towns).filter((t) => !t.fallen).length <= 3) return null;
    const T = w.towns[war.aim]; if (T && !T.fallen) return T;
    const L = lordOf(w), near = roadNear(w, lostTowns(w)); if (!near.length) return null;
    const by = (k, t) => L[k] ** 2 * near.filter((x) => AIM[k][0](w, x) < AIM[k][0](w, t)).length, all = Object.keys(AIM), to = maxBy(near, (t) => all.reduce((s, k) => s + by(k, t), 0));
    war.aim = to.id; war.aimWhy = near.length > 1 ? maxBy(all.filter((k) => L[k] > 0.4 && by(k, to) > 0 && near.every((x) => AIM[k][0](w, x) <= AIM[k][0](w, to))), (k) => L[k]) : null; return to;
  }
  /** 전선 진지가 등지고 선 마을: 다친 병사를 돌볼 사람과 군량이 모인다 */
  function campTown(w) { const lost = lostTowns(w)[0]; return lost ? aimOf(w) || nearTo(lost, Object.values(w.towns).filter((t) => !t.fallen)) : borderTown(w); }
  /** 총공세: 모질고 탐욕스러운 마왕일수록 자주, 세게 몰아친다. 마을을 빼앗으면 기세를 몰고, 교활한 마왕은 왕들이 서로 싸우거나 진지가 굶는 틈을 고른다. 군량이 그만큼 들고, 한 번 몰아친 뒤에는 열흘쯤 숨을 고른다. 그날 더 미는 힘을 돌려준다 */
  function driveOf(w, aim) {
    const war = w.war, L = lordOf(w), R = realmOf(w), wild = L.cruelty * 0.4 + L.greed * 0.35 + L.cunning * 0.25;
    if (war.drive) { if (w.day < war.drive.until) { R.wealth = Math.max(0, R.wealth - 0.3); return war.drive.by; } delete war.drive; war.lull = w.day + 10; return 0; }
    if (R.wealth < 20 || w.day < war.lull || w.rng.next() >= 0.055 * wild * wild * (lostTowns(w).length ? 1.8 : 1) * (w.natWar || fedOf(w, CAMP) < 0.5 ? 1 + 2 * L.cunning : 1)) return 0;
    war.drive = { until: w.day + w.rng.randint(12, 24), by: (0.4 + 3.2 * wild) * w.rng.uniform(0.6, 1.2) };
    w.record("drive", `${jo(L.name, "이/가")} 총공세를 명했다. ${aim ? `${aim.name} 쪽` : "마계"} 전선이 크게 흔들린다`, { town: aim ? aim.id : null, imp: 7, wr: 0.7 });
    return war.drive.by;
  }
  /** 마을에 들이친다 (small: 약탈대). 플레이어가 그 마을이나 진지에 있으면 그날 낮에 눈앞에서 벌어진다 (game.js raidCheck) */
  function strike(w, t, small) {
    const p = w.player, here = p && p.alive && p.controller === "player" && !p.trip && !(w.autoDays > 0) && (p.town === t.id || (p.at_war && !small)); if (!here) return (small ? raid : fall)(w, t);
    w.war.storm = { town: t.id, day: w.day, hour: w.rng.randint(4, 7), ...(small ? { small } : {}) };
    w.record("storm_warn", small ? `${lordName(w)}의 약탈대가 ${t.name} 쪽으로 내려온다` : `${lordName(w)}의 군대가 ${t.name} 북쪽 들판을 까맣게 덮었다`, { town: t.id, imp: 6, wr: 0.7 });
  }
  function raid(w, t) {
    t.food *= 0.6; realmOf(w).wealth = Math.min(100, realmOf(w).wealth + 8);
    const cruel = lordOf(w).cruelty;
    t.ruin = Math.min(0.5, (t.ruin || 0) + 0.06 + cruel * 0.1); t.scar = Math.max(t.scar || 0, t.ruin); t.ruinDay = w.day;
    w.record("raid", `${lordName(w)}의 군대가 ${jo(t.name, "을/를")} 습격해 곡식 창고를 불태웠다`, { town: t.id, imp: 6, wr: 0 });
    for (const n of w.residents(t.id)) {
      const r = w.rng.next();
      if (r < 0.02 + cruel * 0.05) w.die(n, `${t.name} 습격 때`, { why: "raid", imp: 5 }); // 잔혹한 마왕의 군대는 사람을 더 해친다
      else if (r < 0.2) { n.health -= 4; n.flags.add("demon_grudge"); }
    }
  }

  function fall(w, t) {
    t.fallen = true; w.war.storm = null; t.fell = t.ruinDay = w.day; delete t.field;
    t.ruin = Math.max(t.ruin || 0, 0.45 + 0.5 * lordOf(w).cruelty);   /* 잔혹한 마왕은 거의 다 태우고, 그렇지 않은 마왕은 쓸 집을 남긴다 */ t.scar = Math.max(t.scar || 0, t.ruin);
    w.record("fall", `${jo(t.name, "이/가")} 마왕군에게 함락되었다. 살아남은 사람들은 피난길에 올랐다`, { town: t.id, imp: 10, wr: 0 });
    const others = Object.values(w.towns).filter((x) => !x.fallen), P = w.player && w.player.controller === "player" ? w.player : null, to = nearTo(t, others), kin = P ? family(P) : new Set(), folk = w.residents(t.id).filter((n) => n !== P), realm = (n) => isRuler(w, n) && others.find((x) => x.nation === t.nation);   /* 왕은 제 나라의 남은 마을로 간다 */
    for (const n of folk) { n.flags.add("demon_grudge"); n.fled = t.id; }
    for (const n of folk) if (n.town === t.id) w.move(n, (kin.has(n.id) ? to : realm(n) || w.rng.choice(others)).id);   /* 식구끼리 함께 피난 가서 그 마을에 집을 얻는다 */
    for (const n of w.alive()) if (n.away && n.away.at === t.id) n.away = null; else if (n.town === t.id && (n.away || n.trip) && n.controller !== "player") { const at = n.away ? n.away.at : to.id, own = realm(n); n.fled = t.id; if (!own) n.away = null; w.move(n, own ? own.id : at); }   /* 다니러 왔던 사람은 제집으로 달아나고, 먼저 피난 가 있던 사람은 그 마을에 눌러앉는다 */
    if (P) {   /* 플레이어는 저절로 옮겨지지 않는다: 제 발로 빠져나온다. 자고 있었거나 갇혀 있었으면 사람들이 끌고 나온다. 살던 집은 잃고 가까운 마을에 방을 얻는다 */
      if (P.home === t.id) { P.home = to.id; P.flags.add("demon_grudge"); }
      if (P.town === t.id && P.alive) { if (P.jail > 0 || P.asleep) { P.jail = 0; P.town = to.id; } }
    }
    realmOf(w).wealth = Math.min(100, realmOf(w).wealth + 15); w.war.front = 45; delete w.war.aim; delete w.war.drive; w.war.lull = w.day + 10;   /* 마계 거점을 잃었을 때와 같다: 마을을 차지하느라 마왕군의 기세도 꺾인다 */
    const next = aimOf(w); if (next) w.record("aim", `${lordName(w)}의 군대가 이제 ${next.name} 쪽으로 향한다${w.war.aimWhy ? ". " + AIM[w.war.aimWhy][1] : ""}`, { town: next.id, imp: 7, wr: 0.7 });
  }

  function finalBattle(w, hero) {
    const chance = Math.min(0.85, 0.45 + hero.fame * 0.01 + hero.traits.bravery * 0.2);
    resolveFinal(w, hero, w.rng.next() < chance);
  }
  /** 마왕성 결전의 끝: NPC 용사는 주사위(finalBattle), 플레이어 용사는 지도 위 싸움(game.js 'lord')이 부른다. 지면 용사는 죽는다 */
  function resolveFinal(w, hero, win) {
    const lord = lordName(w);
    if (win) {
      hero.fame += 20;
      w.record("victory", `용사 ${jo(hero.name, "이/가")} 마왕성에서 ${jo(lord, "을/를")} 쓰러뜨렸다. 세계에 평화가 찾아왔다`, { actor: hero.id, imp: 10, wr: 0 });
      w.war.active = false; w.war.hero = null; w.war.needLord = true; w.war.chain = null; // 새 마왕이 일어나야 다시 전쟁이 난다
      w.war.peace_until = w.day + w.rng.randint(2, 4) * DPY; delete w.war.drive; w.war.storm = null;
      for (const t of lostTowns(w)) liberate(w, t, `마왕이 쓰러지자 사람들이 ${jo(t.name, "을/를")} 되찾았다`);
      for (const n of w.alive().filter((x) => x.at_war)) {
        if (n === hero) returnHome(n, w, `용사 ${jo(n.name, "이/가")} 영웅이 되어 고향 ${jo(w.towns[n.home].name, "으로/로")} 돌아왔다`, 8);
        else returnHome(n, w);
      }
    } else {
      w.war.hero = null; w.war.hero_wait = 40; w.war.front = 45;
      w.die(hero, `마왕성에서 ${lord}에게 패하여`, { why: "war", imp: 10, kind: "fallen" });
    }
  }

  // ================================================================ 이야기 읽기
  function chain(w, ev) {
    const out = [], seen = new Set();
    let cur = ev;
    while (cur && !seen.has(cur.id)) { seen.add(cur.id); out.push(cur); cur = w.ev(cur.cause); }
    return out.reverse();
  }
  function feuds(w, top = 6) {
    const chains = [];
    for (const e of w.events) {
      if (e && ["revenge", "counter", "murder", "forgive", "adulthood", "enemy_dead", "exile", "give_up"].includes(e.kind) && e.cause !== null) {
        const ch = chain(w, e);
        if (ch.filter((x) => x.kind !== "vow").length >= 3) chains.push(ch);
      }
    }
    chains.sort((a, b) => b.length - a.length || b[b.length - 1].day - a[a.length - 1].day);
    const picked = [], used = new Set();
    for (const ch of chains) {
      const ids = ch.map((e) => e.id);
      if (ids.filter((i) => used.has(i)).length > ids.length / 2) continue;
      picked.push(ch); ids.forEach((i) => used.add(i));
      if (picked.length >= top) break;
    }
    return picked;
  }
  function storyScore(w) {
    const s = new Map();
    for (const e of w.events) {
      if (!e) continue;
      for (const id of new Set([e.actor, e.target])) if (id !== null) s.set(id, (s.get(id) || 0) + e.imp * e.imp);
    }
    return s;
  }

  function newWorld(seed, name) {
    const w = new World(seed);
    applyDefs(w);   // 앞 세계에서 저절로 생긴 직업·종족·지식·물건(.gen)을 비우고 깨끗이 시작
    w.worldId = newWorldId(seed);
    if (name) w.name = name;
    w.populate();
    initWar(w); pastMinds(w); settleJobs(w);
    if (root.Game && root.Game.rebuildMap) root.Game.rebuildMap(w);   // 앞 세계의 지도(추가 집·새 마을)가 남지 않게 새 세계 지도로 맞춤
    return w;
  }
  /** 새 세계: 만든 뒤 한 해를 미리 흘려, 플레이어가 올 때 이미 사람들이 저마다의 삶을 살고 있게 한다 */
  function freshWorld(seed, name, days = DPY, tick) { const w = newWorld(seed, name); for (let i = 0; i < days; i++) { step(w); if (tick) tick((i + 1) / days); } return w; }

  /** 플레이어 캐릭터를 세계에 태어나게 한다 (어른으로) */
  function addPlayer(w, { name, race, job, town, from }) {
    if (w.usedNames.has(name)) name = name + "²";
    const n = w.spawn(town, { race, job, ageYears: Math.max(20, adultAge(race) + 3), name });   // 어른 나이는 겨레마다 다르다 (엘프 서른)
    w.usedNames.add(name);
    n.controller = "player";
    leaveHouse(w, n); n.house = null; // 플레이어는 여관 방(내 집)에 산다
    n.gold = 8; // 빈손으로 시작한다
    w.playerId = n.id;
    w.record("arrival", `${from || `${RACES[race].name} ${JOBS[job].name}`} ${jo(name, "이/가")} ${w.towns[town].name}에서 새 삶을 시작했다`, { actor: n.id, town, imp: 5, wr: 0.5 });
    return n;
  }

  const _ = { emergeJobs, calling, wageDay, wageOf, crewWant, ponder, mindDay, mull, swayBy, dreamDay, takeAfter, wearDay, coupleDay, part, breakUp, homeDay, clash, shyOf, leanTo, drawTo, turnBy, lift, madeOf, fineClothes, tailorWay, decayMemory, taleDay, tellTale, inviteOne, choresDay, kidsHome, RNG, maxBy, clamp, adjust, power, related, rWork, upkeep, rJob, uJob, betterJob, jobFit, stockDecay, granaries, settleWork, mixCopy, bagExport, sowDay, seedGrain, drinkAle, brewCap, buyBagGrain, shortDay, haulHour, uTravel, rTravel, immigration, startTrip, visitDay, depart, land, rHeal, rForage, enlist, returnHome, borderTown, DPS, fieldDay, makeLord, lordOf, realmOf, ensureRulers, kingsMood, peaceDay, warDay, planWedding, planFuneral, riteDay, riteNow, riteGuests, riteOf, wed, teacherIn, schoolSubject, comeOfAge, townBuild, roadLife, finishHouse, hidsOf, lifeCourse, supportFor, estate, mourn, helpParent, expectedIncome, jobFit, stockDecay, rotRate, resellPrice, giveGift, weddingRing, buyGoods, luxIn, toolItem, wed, newTool, smithFor };
  root.Asteria = { townLay, rankOf, ranked, RANKS, granPay, dayEarn, townPays, needCash, chipIn, finishHouse, specName, jobNeed, answerCall, openJob, pleaGift, pulls, PREP, pupilOf, pupilsFor, takePupil, riftOf, wageOf, asleep, asleepAt, clockOf, nightWatch, owl, tavernUp, mindOf, mindsOf, mindWord, mindSide, settleMind, crownKey, agree, lean, giftOf, tasteOf, tasty, hauntOf, moodBase, lift, gainExp, hobby, vigor, knack, dressBy, clothAsk, withPlayer, homeDay, moveHome, nextKing, answerCrown, abdicate, sendEnvoy, canDeclare, suePeace, refuseTruce, joinHands, provoke, pleaMates, pleaWant, holdOdds, answerPlea, HOLD_GOLD, ANSWER, livesIn, realmTowns, seatOf, askKing, GAMES, gameScore, fishCm, feastGames, feastRivals, settleGame, invAdd, dayOf, apptDid, apptAct, apptHour, fishOdds, pickFish, campTown, aimOf, lostTowns, strike, driveOf, stormEnd, fall, liberate, mendDay, supplyDay, healsJob, armies, fedOf, rations, dropCrate, crateBack, armyBuy, nurse, NURSE, lying, dangerOf, frontTown, postPoints, postName, POST_AT, kinList, legacyOf, inheritAs, adultAge, deedLines, fineAsk, towerTax, wardOf, wardWill, wardWord, memS, crushRumor, firstMatWork, matWorkText, dishDone, dishName, sigOf, MATS, VEIN, matsOf, matIn, supplyRaw, buyInputs, gearWorth, buyGoods, isNamed, trimNamed, nameBonus, namedText, loveTrouble, jealousy, breakUp, cheatMeet, keepOf, spareOf, wearDay, almsDay, treasuryDay, clothAsk, fixAsk, WEAR_MAX, TOOL_LIFE, hungerAfter, dayOf, tavernOffer, eatMeal, isDish, ateMeal, mealPrice, tavernMealPrice, granaryDay, paySale, gotPaid, rentAsk, rentDay, wageAsk, takesWage, roomAsk, roomDay, lodgersOf, HOUSE_ROOMS, innAsk, innStay, innDay, payOrCredit, badName, worldMoney, outsideOf, outsideDay, gateTowns, OUT_GOODS, TOWN_PAID, neighbors: (w, a, b) => natDist(w, a, b) < NEIGHBOR, bandWithMargin, natEnd: (w, text) => endNatWar(w, "peace", text, { imp: 9, tie: -5, sent: 4 }), tieOf, adjustTie, tieBand, tieBaseline, TIE_BANDS, liveNations, declareNatWar, natWarDay, humanWoe, natTruce, tiesDay, isRuler, influence, nationInfluence, infTarget, infNationTarget, influenceDay, chiefDay, INF_ACTIVE, SAVE_VERSION, SPREAD, lordOf, lordWords, realmOf, realmWord, kingsMood, ILLS, illOf, lifeFrac, isElder, healthCap, fallIll, treat, locOf, journeyText, arriveDue, startTrip, routeOf, tripPoint, roadLineOf, roadLinks, tradeGaps, ROAD_SPEED, routeMins, roadMult, townRoad, linkRoad, roadKey, prosperity, ROAD_NAME, leaseLife, takeLease, endLease, passLease, leaseOf, HIRE_MAX, seeksHand, unionLife, unionOf, unionsIn, foundUnion, leaveUnion, unionFit, isWork, landsOf, holderOf, landPrice, landBuyer, landTenant, buyFromTown, sellLand, rentOut, inheritLand, decideLand, freeLease, ensureLeases, ownKind, LEASE_SLOTS, LEASE_RENT, LEASE_NAME, borrow, repay, debtLife, debtOf, grainExport, otherPay, tavernServe, speculateDay, feeds, inputsFor, buyInputs, SOURCES, supplyRaw, debtsOf, debtTo, lentBy, fromName, lendFrom, lenderFor, needLoan, isUsurer, hire, unhire, hireLife, hiresOf, hireOfHand, careerOf, careerName, cargoText, stockPrice, stockSellPrice, stockSold, priceFloor, priceDay, marketDay, marketEvery, townRace, PRICE_STEP, BASIC_STOCK, stockAdd, stockTake, shopFor, wantList, useOwn, makeAppt, apptWhen, apptText, APPT_KIND, LIFE_LABEL, LIFE_LABEL_FEAST, holidayOf, calendarDay, liveHour, lifeUntil, planHour, newWeather, weatherWork, dayOf, agriLife, farmMult, experienceBirth, raceLife, makeKnowledge, renameDefs, gainExp, envOf, ENVS, jobLife, genesis, knowledgeBirth, bornOk, applyDefs, makeJobDef, demandMet, worksOf, workOpen, fieldWorkFor, FIELD_WORK_IDS, registerTool, TOOL_AUTO, TOOL_DOMAINS, workAct, isCraft, stepGame, stepView, craftCount, SYSTEMS, hasSystem, jobNeedsMet, workClient, clientOk, applyEffects, fill, GRADES, gradeOf, workLv, workQuality, autoScores, workAutoReady, toolsOf, setJob, addXp, skillLv, skillOf, knownSkills, mastery, SKILL_LV, SKILL_LV_NAME, migrate, extStore, adultAge, heritageOf, blendHeritage, makeLook, inheritLook, lookSlotsFor, wardrobeFor, wardrobeHas, wardrobeItem, swatchesFor, randomLook, nationName: nameOfNation, houseId, pickHouse, settleIn, freshWorld, jobDemand, _, CONTENT, RACES, JOBS, DREAMS, extend, syncContent, foundNation, allTownDefs, recent, knows, learn, KNOW, seenRace, racesInWorld, pickDream, dreamName, dreamProgress, DPY, DPS, SEASONS, World, ACTIONS, ACT, available, choose, step, advance, beginDay, finishDay, newWorld, addPlayer,
    answerOracle, resolveFinal, playerNeedsChoice, feuds, chain, storyScore, lhash, age, isAdult, opinion, family, jo, lordName };
})(typeof window !== "undefined" ? window : globalThis);
