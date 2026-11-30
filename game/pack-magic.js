/* 확장 팩: 마법
 * 여덟 속성(불꽃·얼음·번개·대지·바람·덩굴·빛·그림자). 속성마다 지식(magic_<속성>), 마법서(비급) 한 권, 싸움에서의 모습, 싸움 밖의 쓰임이 있다.
 *   - 맞서는 짝(상극): 불꽃↔얼음, 번개↔대지, 바람↔덩굴, 빛↔그림자. 상극으로 치면 1.5배.
 *   - 배우는 길: 마탑(game.js TOWERS)에서 배우거나, 마법서를 읽거나(유적·흙더미, 번개·그림자는 마탑도 없는 잊힌 비술이라 깊은 유적·황무지에서만).
 *     마탑은 그 힘이 짙은 땅 곁에서 마력을 연구한다: 진홍(불꽃·황무지), 서리(얼음·깊은 물가), 반석(대지·바위 절벽), 회오리(바람·모래톱), 초록(덩굴·숲), 새벽(빛·탁 트인 들판).
 *     마법사는 처음에 고르는 직업이 아니다. 마탑에서 그 탑의 마법을 익힌 뒤 탑의 마법사가 된다. 쓸수록 솜씨(lv)가 늘어 특기가 빨리 돌아오고 위력이 세진다.
 *   - 싸움(game.js 지도 위 싸움): 적마다 속성이 있어 공격 모양이 다르고, 내 주문의 기본 공격·특기도 속성마다 다르다.
 *   - 싸움 밖(game.js castSpell): 주문(가방의 '주문') 하나로 고른 속성의 쓰임을 쓴다.
 * 그림과 이름은 탄드렐 것으로 새로 지었다. */
(function (root) {
  "use strict";
  const A = root.Asteria;

  const EL = {
    /* tower: 마탑 이름과 그 탑이 서는 땅 (game.js가 지도를 빚을 때 그 땅이 가장 짙은 곳에 세운다) */
    fire:    { tower: "진홍 마탑", land: "waste", name: "불꽃", color: "#e07040", opp: "frost",   book: "불꽃의 서",     foe: "날아와 터지며 불씨가 흩어지는 불덩이", special: "불기둥",     specialHint: "큰 불덩이가 터져 둘레를 태운다",       use: "날고기를 구워 끼니로 (고기 1 → 고기 스튜 1)" },
    frost:   { tower: "서리 마탑", land: "deep", name: "얼음", color: "#8fd0f0", opp: "fire",    book: "서리의 서",     foe: "부채꼴로 흩어지는 얼음 파편 (맞으면 느려짐)", special: "빙결",    specialHint: "적 모두를 잠시 얼린다",                use: "둘레 밭에 서리를 녹여 물 주기 (3×3)" },
    storm:   { name: "번개", color: "#f0d860", opp: "earth",   book: "뇌명의 서",     foe: "경고선 뒤에 세로로 내리치는 번개",       special: "연쇄 번개",  specialHint: "적 셋을 단번에 꿰뚫는다",              use: "벼락으로 나무를 쪼개 나무 3" , lost: true },
    earth:   { tower: "반석 마탑", land: "cliff", name: "대지", color: "#a08050", opp: "storm",   book: "반석의 서",     foe: "그림자가 먼저 보이고 떨어지는 바위",     special: "바위 방벽",  specialHint: "앞에 방벽을 세워 날아오는 것을 막는다", use: "바위를 쪼개 돌멩이 3" },
    wind:    { tower: "회오리 마탑", land: "sand", name: "바람", color: "#b8e0c0", opp: "verdant", book: "회오리의 서",   foe: "휘어 날아오는 칼바람",                   special: "돌개바람",   specialHint: "날아오는 것을 모두 흩어 버린다",       use: "한 시간 동안 발이 가볍다" },
    verdant: { tower: "초록 마탑", land: "forest", name: "덩굴", color: "#6cbf5a", opp: "wind",    book: "초록의 서",     foe: "발밑에서 솟는 뿌리 (걸리면 묶임)",       special: "휘감는 덩굴", specialHint: "적을 묶어 움직이지도 쏘지도 못하게",  use: "작물을 돌봐 내일 두 배로 자라게" },
    light:   { tower: "새벽 마탑", land: "plain", name: "빛",   color: "#fff0b0", opp: "shadow",  book: "새벽빛의 서",   foe: "경고 뒤 내리꽂히는 넓은 빛줄기",         special: "치유의 빛",  specialHint: "다친 몸을 한 번 되돌린다",             use: "나나 이웃을 치유 (체력 +3)" },
    shadow:  { name: "그림자", color: "#7a5a9a", opp: "light", book: "그믐의 서",     foe: "가까이 와야 보이는 검은 화살",           special: "그림자 걸음", specialHint: "움직이는 쪽으로 순간 이동, 잠시 무적", use: "한 시간 동안 눈에 덜 띈다", lost: true },
  };
  root.MAGIC_EL = EL;
  const ids = Object.keys(EL);

  A.extend({
    knowledge: ids.map((id) => ({ id: "magic_" + id, domain: ["magic"], noun: EL[id].name, name: `${EL[id].name} 마법`, desc: `${EL[id].name}의 힘을 부린다. 싸움에서는 ${EL[id].special}(${EL[id].specialHint}), 싸움 밖에서는 ${EL[id].use}`, lost: !!EL[id].lost })),
    items: Object.fromEntries([
      ...ids.map((id) => ["book_" + id, { name: EL[id].book, icon: "📕", teaches: "magic_" + id, sell: EL[id].lost ? 60 : 35, art: ["round", EL[id].color], hint: `${EL[id].name} 마법을 익히는 비급` }]),
      ["spell", { name: "주문", tool: true, act: "spell", art: ["round", "#c8b8f0"], hint: "익힌 마법 가운데 고른 속성을 부린다 ('나' 창에서 속성을 고른다)" }],
    ]),
    loot: [
      ...["fire", "frost", "earth", "wind"].map((id) => ({ id: "book_" + id, w: 0.6 })),
      { id: "book_verdant", w: 0.4 }, { id: "book_light", w: 0.4 },
      { id: "book_storm", w: 0.35, where: ["ruin", "waste"] }, { id: "book_shadow", w: 0.35, where: ["waste"] },
    ],
    jobs: [
      { id: "mage", name: "마법사", income: [2.0, 5.5], entry_cost: 30, weight: 0.15, start_text: "마탑의 마법사가 되었다", workplace: "temple", tower: true, /* 처음 고르는 직업이 아니다: 마탑에서만 된다. 마을에서는 신전 곁방에서 일한다 */
        color: "#8a6ad8", icon: "🔮", teaches: ["letters"], exp: [["magic", "light"], ["knowledge", "star"]], look: { hat: "cap", apron: "#5a4a8a", prop: "staff" },
        skill: { name: "주문", hint: "익힌 마법 가운데 고른 속성을 부린다" } },
    ],
    works: [
      { id: "mage_lamp", job: "mage", name: "마법 등불 밝히기", specName: "등불 마법사", mins: 120, energy: 10, client: "any", hint: "어두운 집에 꺼지지 않는 등불을 걸어 준다",
        steps: [{ name: "불씨 모으기", tool: "gauge", p: { zone: [0.62, 0.8], secs: 5, label: "마력" } }, { name: "등불 새기기", tool: "trace", p: { shape: "arc" }, w: 1.5 }],
        effects: { gold: [2, 6], rel: 4, record: { kind: "service", text: "{me:이/가} {client}의 집에 꺼지지 않는 마법 등불을 걸어 주었다", imp: 2, p: 0.08 } } },
      { id: "mage_ward", job: "mage", name: "집에 결계 치기", specName: "결계 술사", mins: 180, energy: 14, client: "any", hint: "도둑과 마물을 막는 결계를 친다",
        steps: [{ name: "결계 그리기", tool: "trace", p: { shape: "zigzag" } }, { name: "주문 맞추기", tool: "timing", p: { zone: [0.44, 0.56], speed: 1.1, label: "마력을 넣을 때" }, w: 1.5 }],
        effects: { gold: [4, 9], rel: 5, fame: 1, record: { kind: "service", text: "{me:이/가} {client}의 집에 결계를 쳐 주었다", imp: 2, p: 0.08 } } },
    ],
    eventKinds: { spell: "사람들" },
  });
})(typeof window !== "undefined" ? window : globalThis);
