/* 확장 팩: 마법 (8속성 × 5계층 · 지팡이 4등급 · 마력 반지)
 * 여덟 속성(불꽃·얼음·번개·대지·바람·덩굴·빛·그림자).
 *   - 맞서는 짝(상극): 불꽃↔얼음, 번개↔대지, 바람↔덩굴, 빛↔그림자. 상극으로 치면 1.5배.
 *   - 5계층 위계 & 촉매(지팡이 등급):
 *     1계층(입문·맨손) → 2계층(나무 지팡이) → 3계층(은심 지팡이) → 4계층(보석 지팡이) → 5계층(고대 지팡이)
 *   - 배틀메이지 특전: 마탑 교류 토너먼트(학회 대련) 우승 상품 '마력 반지' 보유 시
 *     근접 무기(검·도끼·단검) 베기에 선택한 속성의 검기와 속성 효과가 실린다. */
(function (root) {
  "use strict";
  const A = root.Asteria;

  const TIERS = {
    fire: [
      { tier: 1, name: "불씨 탄",   cd: 5.5, mul: 0.9, r: 1.6, desc: "손끝에서 작은 불씨를 터뜨린다" },
      { tier: 2, name: "화염 화살", cd: 5.0, mul: 1.2, r: 2.0, desc: "뜨거운 화염 화살로 적을 태운다" },
      { tier: 3, name: "불기둥",    cd: 4.8, mul: 1.5, r: 2.6, desc: "큰 불덩이가 터져 주변을 태운다" },
      { tier: 4, name: "화염 폭풍", cd: 4.4, mul: 2.0, r: 3.4, desc: "거센 불길 소용돌이가 넓은 범위를 불사른다" },
      { tier: 5, name: "홍련 운석", cd: 4.0, mul: 2.8, r: 4.6, desc: "하늘에서 거대한 불덩이가 떨어져 전장을 초토화한다" },
    ],
    frost: [
      { tier: 1, name: "서리 침",   cd: 5.5, mul: 0.8, r: 1.8, desc: "차가운 서리 바늘로 적을 얼어붙게 한다" },
      { tier: 2, name: "얼음 파편", cd: 5.0, mul: 1.1, r: 2.2, desc: "날카로운 얼음 조각을 흩뿌린다" },
      { tier: 3, name: "빙결",      cd: 4.8, mul: 1.4, r: 3.0, desc: "적 모두를 잠시 얼린다" },
      { tier: 4, name: "서리 고리", cd: 4.4, mul: 1.9, r: 3.8, desc: "혹한의 고리가 퍼지며 적을 얼리고 상처를 입힌다" },
      { tier: 5, name: "절대영도",  cd: 4.0, mul: 2.6, r: 5.0, desc: "전장의 모든 숨결을 얼려 큰 피해를 준다" },
    ],
    storm: [
      { tier: 1, name: "정전기",    cd: 5.5, mul: 0.9, r: 2.0, desc: "가까운 적에게 찌릿한 전류를 흘린다" },
      { tier: 2, name: "번개 창",   cd: 5.0, mul: 1.2, r: 2.4, desc: "빛줄기 같은 번개 창을 내리꽂는다" },
      { tier: 3, name: "연쇄 번개", cd: 4.8, mul: 1.5, r: 3.0, desc: "적 셋을 연달아 관통한다" },
      { tier: 4, name: "뇌우 소환", cd: 4.4, mul: 2.0, r: 4.0, desc: "전장에 연속 벼락을 떨어뜨린다" },
      { tier: 5, name: "천둥 심판", cd: 4.0, mul: 2.9, r: 5.2, desc: "하늘을 가르는 대뇌격으로 모든 적을 심판한다" },
    ],
    earth: [
      { tier: 1, name: "자갈 탄",   cd: 5.5, mul: 0.9, r: 1.6, desc: "단단한 돌조각을 솟구치게 한다" },
      { tier: 2, name: "돌창",      cd: 5.0, mul: 1.2, r: 2.0, desc: "땅에서 날카로운 바위 창을 솟아올린다" },
      { tier: 3, name: "바위 방벽", cd: 4.8, mul: 1.4, r: 2.5, desc: "앞에 방벽을 세워 투사체를 막는다" },
      { tier: 4, name: "대지 분쇄", cd: 4.4, mul: 2.0, r: 3.5, desc: "방벽과 함께 땅을 울려 주변 적을 짓누른다" },
      { tier: 5, name: "태산 붕괴", cd: 4.0, mul: 2.7, r: 4.8, desc: "거대한 암반이 전장을 강타하고 단단한 성벽을 세운다" },
    ],
    wind: [
      { tier: 1, name: "바람결",    cd: 5.5, mul: 0.8, r: 2.4, desc: "가까운 투사체를 밀어내는 바람을 일으킨다" },
      { tier: 2, name: "칼바람",    cd: 5.0, mul: 1.2, r: 3.0, desc: "날카로운 바람 칼날로 적을 베어낸다" },
      { tier: 3, name: "돌개바람",  cd: 4.8, mul: 1.4, r: 4.5, desc: "투사체를 모두 없앤다" },
      { tier: 4, name: "질풍 파동", cd: 4.4, mul: 1.9, r: 5.5, desc: "적 탄막을 지우며 강한 바람 파동으로 밀쳐낸다" },
      { tier: 5, name: "태풍의 눈", cd: 4.0, mul: 2.6, r: 6.5, desc: "전장을 휩쓰는 대폭풍으로 탄막을 지우고 적을 베어낸다" },
    ],
    verdant: [
      { tier: 1, name: "가시 싹",     cd: 5.5, mul: 0.8, r: 1.8, desc: "작은 덩굴이 적의 발목을 붙잡는다" },
      { tier: 2, name: "채찍 덩굴",   cd: 5.0, mul: 1.2, r: 2.4, desc: "가시 덩굴로 적을 후려치고 묶는다" },
      { tier: 3, name: "휘감는 덩굴", cd: 4.8, mul: 1.4, r: 3.2, desc: "적을 묶어 이동과 공격을 막는다" },
      { tier: 4, name: "가시밭 결계", cd: 4.4, mul: 1.9, r: 4.2, desc: "전장에 가시덩굴을 펼쳐 속박과 피해를 동시에 준다" },
      { tier: 5, name: "세계수의 포옹", cd: 4.0, mul: 2.5, r: 5.5, desc: "거목의 뿌리가 모든 적을 속박하고 생명력을 되찾는다" },
    ],
    light: [
      { tier: 1, name: "빛방울",      cd: 5.5, mul: 0.8, r: 1.4, desc: "은은한 빛으로 작은 상처를 치료한다" },
      { tier: 2, name: "섬광탄",      cd: 5.0, mul: 1.1, r: 2.2, desc: "눈부신 빛으로 적을 공격하고 체력을 조금 회복한다" },
      { tier: 3, name: "치유의 빛",   cd: 4.8, mul: 1.4, r: 2.6, desc: "체력을 회복한다" },
      { tier: 4, name: "성광의 축복", cd: 4.4, mul: 1.8, r: 3.4, desc: "몸을 치유하며 주변 적에게 빛의 심판을 내린다" },
      { tier: 5, name: "새벽의 심판", cd: 4.0, mul: 2.6, r: 4.8, desc: "체력을 크게 회복하고 전장에 눈부신 빛기둥을 쏟는다" },
    ],
    shadow: [
      { tier: 1, name: "어둠 침",     cd: 5.5, mul: 0.9, r: 1.8, desc: "그림자 바늘을 쏘고 짧게 몸을 숨긴다" },
      { tier: 2, name: "그림자 화살", cd: 5.0, mul: 1.3, r: 2.4, desc: "보이지 않는 검은 화살로 급소를 찌른다" },
      { tier: 3, name: "그림자 걸음", cd: 4.8, mul: 1.5, r: 3.0, desc: "움직이는 쪽으로 순간 이동, 잠시 무적" },
      { tier: 4, name: "암흑 장막",   cd: 4.4, mul: 2.0, r: 3.8, desc: "그림자 도약과 함께 지나간 자리의 적을 베어낸다" },
      { tier: 5, name: "심연의 낫",   cd: 4.0, mul: 2.9, r: 4.8, desc: "어둠 속을 가르는 일섬으로 전장의 적을 꿰뚫는다" },
    ],
  };

  /* 속성다운 마법 25개 (docs/MAGIC_COMBOS.md 2-1). tier: 촉매가 이 계층이면 고를 수 있다. kind: game.js moreSpell이 하는 일.
   * n: 갑옷은 버티는 횟수, 회복은 이어지는 초. 새 마법은 한 줄 더하고, 새 kind면 moreSpell에 한 갈래 더한다 */
  const MORE = {
    fire: [
      { tier: 1, name: "점화",      kind: "ignite", cd: 5.0, mul: 0.6, r: 0,   desc: "가까운 적에게 화상과 공포를 건다" },
      { tier: 2, name: "불의 장막", kind: "ward",   cd: 7.0, mul: 0.8, r: 1.8, desc: "불 고리가 투사체를 태워 없앤다" },
      { tier: 3, name: "불꽃 질주", kind: "dash",   cd: 5.0, mul: 1.2, r: 3,   desc: "돌진하며 지나간 적을 태운다" },
    ],
    frost: [
      { tier: 2, name: "빙판",        kind: "mire",  cd: 6.0, mul: 0.4, r: 2.4, desc: "적의 발밑을 얼려 느리게 한다" },
      { tier: 3, name: "얼음 갑옷",   kind: "armor", cd: 9.0, mul: 0,   r: 0, n: 2, desc: "공격을 두 번 막는다" },
      { tier: 4, name: "고드름 감옥", kind: "jail",  cd: 6.0, mul: 1.6, r: 0,   desc: "가까운 적 하나를 오래 가둔다" },
    ],
    storm: [
      { tier: 2, name: "번개 걸음", kind: "dash",  cd: 4.5, mul: 1.0, r: 3.5, desc: "돌진하며 지나간 적을 감전시킨다" },
      { tier: 3, name: "마비 사슬", kind: "chain", cd: 6.0, mul: 0.8, r: 3,   desc: "적 셋을 묶어 잠시 마비시킨다" },
    ],
    earth: [
      { tier: 1, name: "늪",          kind: "mire",  cd: 6.0,  mul: 0.3, r: 2.2, desc: "땅을 늪으로 바꿔 적을 느리게 한다" },
      { tier: 2, name: "돌 피부",     kind: "armor", cd: 10.0, mul: 0,   r: 0, n: 3, desc: "공격을 세 번 막는다" },
      { tier: 3, name: "땅 꺼짐",     kind: "pit",   cd: 5.5,  mul: 1.4, r: 0,   desc: "적의 발밑을 무너뜨려 묶는다" },
      { tier: 4, name: "돌기둥 감옥", kind: "cage",  cd: 7.0,  mul: 0.6, r: 2.4, desc: "돌기둥이 주변 적을 가둔다" },
    ],
    wind: [
      { tier: 1, name: "질풍 걸음",   kind: "dash",  cd: 3.5, mul: 0,   r: 4,   desc: "바람을 타고 멀리 이동한다" },
      { tier: 2, name: "순풍",        kind: "haste", cd: 9.0, mul: 0,   r: 0,   desc: "한동안 이동 속도가 빨라진다" },
      { tier: 3, name: "회오리 도약", kind: "leap",  cd: 5.0, mul: 0.8, r: 2.4, desc: "주변 적을 밀어내고 도약해 이탈한다" },
    ],
    verdant: [
      { tier: 1, name: "약초 숨결", kind: "regen", cd: 10.0, mul: 0, r: 0, n: 6, desc: "한동안 체력을 조금씩 회복한다" },
      { tier: 2, name: "나무껍질",  kind: "armor", cd: 9.0,  mul: 0, r: 0, n: 2, desc: "공격을 두 번 막고 가시로 반격한다" },
      { tier: 3, name: "꽃가루",    kind: "sleep", cd: 7.0,  mul: 0, r: 2.6,   desc: "주변 적을 재운다. 공격하면 깨어난다" },
    ],
    light: [
      { tier: 1, name: "정화",      kind: "cleanse", cd: 6.0,  mul: 0,   r: 0,  desc: "속박과 둔화를 풀고 체력을 조금 회복한다" },
      { tier: 2, name: "빛의 방패", kind: "armor",   cd: 9.0,  mul: 0,   r: 0, n: 2, desc: "공격을 두 번 막는다" },
      { tier: 3, name: "빛살",      kind: "dash",    cd: 4.5,  mul: 1.1, r: 4,  desc: "돌진하며 지나간 적을 벤다" },
      { tier: 4, name: "새벽 기도", kind: "regen",   cd: 12.0, mul: 0,   r: 0, n: 10, desc: "오랫동안 체력을 천천히 회복한다" },
    ],
    shadow: [
      { tier: 1, name: "흐린 몸",     kind: "fade",   cd: 7.0, mul: 0,   r: 0, desc: "한동안 공격을 받지 않는다" },
      { tier: 2, name: "공포",        kind: "fear",   cd: 7.0, mul: 0,   r: 3, desc: "주변 적이 겁먹고 도망친다" },
      { tier: 4, name: "그늘 건너기", kind: "behind", cd: 5.0, mul: 1.8, r: 0, desc: "가까운 적의 등 뒤로 이동해 찌른다" },
    ],
  };

  const EL = {
    /* tower: 마탑 이름과 그 탑이 서는 땅 (game.js가 지도를 빚을 때 그 땅이 가장 짙은 곳에 세운다) */
    fire:    { tower: "진홍 마탑", land: "waste", name: "불꽃", color: "#e07040", opp: "frost",   book: "불꽃의 서",     foe: "날아와 터지며 불씨가 흩어지는 불덩이", special: "불기둥",     specialHint: "큰 불덩이가 터져 주변을 태운다",       use: "날고기를 구워 요리로 (고기 1 → 고기 스튜 1)", tiers: TIERS.fire },
    frost:   { tower: "서리 마탑", land: "deep", name: "얼음", color: "#8fd0f0", opp: "fire",    book: "서리의 서",     foe: "부채꼴로 흩어지는 얼음 파편 (맞으면 느려짐)", special: "빙결",    specialHint: "적 모두를 잠시 얼린다",                use: "주변 밭에 물 주기 (3×3)", tiers: TIERS.frost },
    storm:   { name: "번개", color: "#f0d860", opp: "earth",   book: "뇌명의 서",     foe: "경고선 뒤에 세로로 내리치는 번개",       special: "연쇄 번개",  specialHint: "적 셋을 연달아 관통한다",              use: "벼락으로 나무를 쪼개 나무 3" , lost: true, tiers: TIERS.storm },
    earth:   { tower: "반석 마탑", land: "cliff", name: "대지", color: "#a08050", opp: "storm",   book: "반석의 서",     foe: "그림자가 먼저 보이고 떨어지는 바위",     special: "바위 방벽",  specialHint: "앞에 방벽을 세워 투사체를 막는다", use: "바위를 쪼개 돌멩이 3", tiers: TIERS.earth },
    wind:    { tower: "회오리 마탑", land: "sand", name: "바람", color: "#b8e0c0", opp: "verdant", book: "회오리의 서",   foe: "휘어 날아오는 칼바람",                   special: "돌개바람",   specialHint: "투사체를 모두 없앤다",       use: "한 시간 동안 이동 속도 증가", tiers: TIERS.wind },
    verdant: { tower: "초록 마탑", land: "forest", name: "덩굴", color: "#6cbf5a", opp: "wind",    book: "초록의 서",     foe: "발밑에서 솟는 뿌리 (걸리면 묶임)",       special: "휘감는 덩굴", specialHint: "적을 묶어 이동과 공격을 막는다",  use: "작물이 내일 두 배로 자란다", tiers: TIERS.verdant },
    light:   { tower: "새벽 마탑", land: "plain", name: "빛",   color: "#fff0b0", opp: "shadow",  book: "새벽빛의 서",   foe: "경고 뒤 내리꽂히는 넓은 빛줄기",         special: "치유의 빛",  specialHint: "체력을 회복한다",             use: "나나 이웃을 치유 (체력 +3)", tiers: TIERS.light },
    shadow:  { name: "그림자", color: "#7a5a9a", opp: "light", book: "그믐의 서",     foe: "가까이 와야 보이는 검은 화살",           special: "그림자 걸음", specialHint: "움직이는 쪽으로 순간 이동, 잠시 무적", use: "한 시간 동안 들킬 확률 감소", lost: true, tiers: TIERS.shadow },
  };
  for (const k in MORE) if (EL[k]) EL[k].more = MORE[k];
  root.MAGIC_EL = EL;
  root.STAFF_TIERS = [
    { id: "staff_wood",    tier: 2, name: "나무 지팡이", price: 45,  needGem: 0, hint: "2계층 마법 해금 · 견습 마법사의 기본 촉매" },
    { id: "staff_silver",  tier: 3, name: "은심 지팡이", price: 140, needGem: 0, hint: "3계층 마법 해금 · 은심이 박힌 정식 지팡이" },
    { id: "staff_gem",     tier: 4, name: "보석 지팡이", price: 280, needGem: 1, hint: "4계층 마법 해금 · 세공 보석을 박은 상급 지팡이" },
    { id: "staff_ancient", tier: 5, name: "고대 지팡이", price: 0,   needGem: 0, hint: "5계층 비술 해금 · 마탑 학회 대련 우승 상품" },
  ];
  const ids = Object.keys(EL);

  A.extend({
    knowledge: ids.map((id) => ({ id: "magic_" + id, domain: ["magic"], noun: EL[id].name, name: `${EL[id].name} 마법`, desc: `${EL[id].name}의 힘을 다룬다. 1~5계층: ${EL[id].tiers.map((t) => t.name).join(" → ")}. 전투 밖에서는 ${EL[id].use}`, lost: !!EL[id].lost })),
    items: Object.fromEntries([
      ...ids.map((id) => ["book_" + id, { name: EL[id].book, icon: "📕", teaches: "magic_" + id, sell: EL[id].lost ? 60 : 35, art: ["round", EL[id].color], hint: `${EL[id].name} 마법을 배우는 마법서` }]),
      ["spell", { name: "주문", tool: true, act: "spell", art: ["round", "#c8b8f0"], hint: "배운 마법 중 선택한 속성을 시전한다 ('나' 창에서 속성을 고른다)" }],
      ["staff_wood",    { name: "나무 지팡이", tool: true, act: "spell", staffTier: 2, price: 45,  sell: 18,  art: ["spear", "#8a623c"], hint: "2계층 마법 해금 · 지팡이를 들고 시전한다" }],
      ["staff_silver",  { name: "은심 지팡이", tool: true, act: "spell", staffTier: 3, price: 140, sell: 55,  art: ["spear", "#b8c6d8"], hint: "3계층 마법 해금 · 중급 속성 마법을 시전한다" }],
      ["staff_gem",     { name: "보석 지팡이", tool: true, act: "spell", staffTier: 4, price: 280, sell: 110, art: ["spear", "#78c8e8"], hint: "4계층 마법 해금 · 상급 광역 마법을 시전한다" }],
      ["staff_ancient", { name: "고대 지팡이", tool: true, act: "spell", staffTier: 5, sell: 240, art: ["spear", "#d8b058"], hint: "5계층 비술 해금 · 학회 대련 우승자의 성물 지팡이" }],
      ["mana_ring",     { name: "마력 반지",   battlemage: true, sell: 180, art: ["coin", "#9878e8"], hint: "학회 대련 우승 상품 · 보유 시 검·도끼 공격에 선택한 속성의 검기와 효과가 실린다" }],
    ]),
    loot: [
      ...["fire", "frost", "earth", "wind"].map((id) => ({ id: "book_" + id, w: 0.6 })),
      { id: "book_verdant", w: 0.4 }, { id: "book_light", w: 0.4 },
      { id: "book_storm", w: 0.35, where: ["ruin", "waste"] }, { id: "book_shadow", w: 0.35, where: ["waste"] },
    ],
    jobs: [
      { id: "mage", name: "마법사", income: [2.0, 5.5], entry_cost: 30, weight: 0.15, start_text: "마탑의 마법사가 되었다", talk: "주문보다 숨 쉬는 게 먼저예요. 숨이 엉키면 불씨도 엉켜요.", says: ["마법은 쓰는 것보다 참는 게 어려워요.", "비 오는 날엔 손끝이 저려요. 번개가 가까이 있어서요."], workplace: "temple", tower: true, /* 처음 고르는 직업이 아니다: 마탑에서만 된다. 마을에서는 신전 곁방에서 일한다 */
        color: "#8a6ad8", icon: "🔮", teaches: ["letters"], exp: [["magic", "light"], ["knowledge", "star"]], look: { hat: "cap", apron: "#5a4a8a", prop: "staff" },
        skill: { name: "주문", hint: "배운 마법 중 선택한 속성을 시전한다" } },
    ],
    works: [
      { id: "mage_lamp", job: "mage", name: "마법 등불 설치", specName: "등불 마법사", mins: 120, energy: 10, client: "any", hint: "어두운 집에 꺼지지 않는 등불을 설치한다",
        steps: [{ do: "craft", name: "마력 모으기", mg: "gauge", how: "flow:3", p: { zone: [0.62, 0.8], secs: 5 } }, { do: "craft", name: "등불 주문 새기기", mg: "trace", how: "line.rune:1", home: true, p: { shape: "arc" }, w: 1.5 }],
        effects: { gold: [2, 6], rel: 4, record: { kind: "service", text: "{me:이/가} {client}의 집에 꺼지지 않는 마법 등불을 설치해 주었다", imp: 2, p: 0.08 } } },
      { id: "mage_ward", job: "mage", name: "집 결계 설치", specName: "결계 술사", mins: 180, energy: 14, client: "any", hint: "도둑과 마물을 막는 결계를 설치한다",
        steps: [{ do: "craft", name: "마력 모으기", mg: "gauge", how: "flow:3", p: { zone: [0.44, 0.56], secs: 5 } }, { do: "craft", name: "결계석 놓기", mg: "timing", play: "ward", p: { zone: [0.44, 0.56], speed: 1.1 }, w: 1.5 }],
        effects: { gold: [4, 9], rel: 5, fame: 1, record: { kind: "service", text: "{me:이/가} {client}의 집에 결계를 설치해 주었다", imp: 2, p: 0.08 } } },
    ],
    eventKinds: { spell: "사람들" },
  });
})(typeof window !== "undefined" ? window : globalThis);
