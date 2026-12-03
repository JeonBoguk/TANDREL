# UI 방향 (2026-12-03 정함)

비슷한 게임 40여 개의 PC·모바일(가로) 화면과, 사람들의 삶·역사를 보여 주는 방식을 비교해 정했다. 규칙의 요약은 `docs/DESIGN.md`의 UI 절, 단계별 할 일은 `ROADMAP.md`.

## 결정

- **시안 A '마을 수첩'으로 간다.** 밝은 종이 판, 짙은 호두나무 테, 잉크색 아이콘·글씨. 강조는 이끼 초록·호박색.
- **체력·기력·허기만 시안 B '밤의 등불'처럼.** 짙은 나무 판에 놋쇠 모서리, 등불빛 테두리, 크림색 아이콘. 몸 상태는 어두운 판이라 밝은 장면 위에서도 바로 읽힌다.
- 싸움·알림에서 떠오르는 글자는 쓰지 않는다(2026-12-03 없앰). 효과는 그림·움직임·소리로.

| 시안 | PC | 모바일 가로 |
|---|---|---|
| A. 마을 수첩 (채택) | ![A PC](ui-mock/A_pc.jpg) | ![A 모바일](ui-mock/A_mobile.jpg) |
| B. 밤의 등불 (상태판만) | ![B PC](ui-mock/B_pc.jpg) | ![B 모바일](ui-mock/B_mobile.jpg) |
| C. 책 속 세계 (채택 안 함) | ![C PC](ui-mock/C_pc.jpg) | ![C 모바일](ui-mock/C_mobile.jpg) |

시안 그림은 실제 게임 화면(실바렌 밭) 위에 UI만 AI로 그린 것이다. 글자는 낙서로 두었고 아이콘 모양·숫자는 정확하지 않다. 재질·색·배치만 본다. 다른 게임 그림을 베끼지 않는다: 레퍼런스는 배치와 원리만.

## 지금 화면이 감성이 덜한 이유

- 재질이 없다. 어두운 반투명 판 + 1px 선은 MMO·개발 도구 느낌. 아늑한 게임들은 나무·종이·가죽 같은 '물건'으로 UI를 만든다.
- 한꺼번에 너무 많이 떠 있다. 시계 상자, 미션, 미니맵, 주변 사람 목록, 단축바, 메뉴줄. 비교한 게임들은 화면의 10% 안팎만 쓰고 필요할 때만 보여 준다.
- 글자로 외친다(떠오르는 글자, 토스트).
- 이 게임의 강점(주민이 나라를 세우고, 세계 최초의 직업이 생기는 기록)이 탭 안 목록에 숨어 있다.

## 원칙

1. **물건 같은 UI.** 날짜·날씨·시계·돈은 한 물건(달력 쪽지·해시계), 메뉴는 수첩 하나, 소식은 봉투, 의뢰는 게시판 쪽지.
2. **절제.** HUD는 화면 10~15% 안. 체력은 다쳤거나 위험할 때 또렷하게, 평소엔 조용히. 대화 중엔 HUD를 숨긴다. 늘 떠 있는 버튼은 2~3개까지.
3. **글자 대신 그림·움직임·소리.** 머리 위 표정 아이콘, 몸짓, 번쩍임, 작은 도장. 싸움은 싸운 뒤 연대기에 한 줄.
4. **리듬.** 사건은 쌓아 두었다가 쉬는 때에 전한다: 아침 신문, 우편, 시대가 끝날 때 돌아보기. 삶을 바꾸는 일만 게임을 멈춘다.
5. **글꼴이 목소리.** UI 글꼴은 하나. 감정이 실린 곳(연대기 제목, 묘비, 엔딩)만 손글씨.
6. **세상에 흔적.** 묘비, 기념비, 불탄 집. 역사가 화면 목록에만 있지 않게.

## PC 배치

- 오른쪽 위: 날짜·날씨·시계·돈을 한 물건으로 (A 재질).
- 왼쪽 위: 체력·기력·허기 판 (B 재질). 다치거나 배고프면 또렷해지고 평소엔 반쯤 흐려진다.
- 오른쪽 가장자리: 소식 봉투가 쌓이고 눌러서 읽는다.
- 아래 가운데: 얇은 도구 칸.
- 오른쪽 아래: 수첩 버튼 하나 = 나·가방·소식·세계·지도·도감. 탭은 책갈피 리본.
- 미니맵·주변 사람 목록·아래 메뉴줄은 뺀다. 지도는 전체 지도에 '지금 누가 어디 있는지'.
- 대화: 짧은 말은 머리 위 말풍선, 긴 대화만 아래 종이 상자에 초상·이름표. 선택지는 세로 목록.

## 모바일 가로 배치

- 왼쪽 35%: 엄지가 닿는 곳에 생기는 조이스틱 + 눌러서 걷기.
- 오른쪽 아래 호: 큰 버튼 하나(약 80px, 대상에 따라 그림이 바뀐다: 말풍선·손·도구·문) + 작은 버튼 둘(공격 약 56px, 도구 약 52px). 사이 8px 이상. 공격은 무기를 들었거나 적이 가까울 때만 밝게.
- 도구 버튼을 길게 누르면 엄지 옆에 부채꼴로 단축칸이 펼쳐진다. 늘 떠 있는 단축바는 없다.
- 왼쪽 위: 체력·기력·허기 판 (B). 오른쪽 위: 둥근 지도, 그 아래 수첩 버튼 (A).
- 아래 메뉴줄은 없다. 대화는 아래 30% 종이 상자, 아무 곳이나 눌러 넘기고, 선택지는 오른쪽 엄지 쪽 큰 세로 버튼(48px 이상). 대화 중엔 조이스틱·버튼을 숨긴다.
- 브라우저: `viewport-fit=cover`, 좌우 `env(safe-area-inset-*)`, 캔버스에 `touch-action: none`. 아이폰 사파리는 가로 고정이 안 되니 "휴대폰을 눕혀 주세요" 안내.

## 이야기 화면

- **세계 연대기:** 시대별 책. 기록마다 작은 도트 그림, '세계 최초'·나라 세움은 머리글자 장식. 소문으로만 들은 일은 '확실치 않음'. 시대가 끝나면 돌아보기.
- **인물 수첩:** 초상·가족, 날짜 붙은 기억 목록, 꿈은 차오르는 원, 나와의 사이는 막대 대신 한 문장. 죽으면 묘비명 한 줄과 마을에 묘비.
- **아침 신문:** 나라마다 다른 제호, 큰 소식 하나 + 짧은 소식 둘셋 + 목판화 같은 도트 그림. 낮 알림을 대신한다.
- **알림:** 작은 일은 머리 위 표정·도장, 소식은 봉투, 삶을 바꾸는 일만 화면을 어둡게 하고 두세 칸 그림.
- **싸움:** 번쩍임·짧은 멈춤·소리·먼지. 상처는 그림에, 전쟁은 줄어드는 행렬과 기념비로.

## 피할 것

- 떠오르는 글자와 숫자, 화면 가운데를 막는 알림, 같은 토스트 반복.
- 미니맵 + 미션 추적 + 알림 더미를 한꺼번에. 위쪽 아이콘 줄(MMO). 늘 떠 있는 버튼 넷 이상.
- 관계·감정을 막대로.
- 종이 질감이 너무 강해 글자가 안 읽히는 것. 한글은 대비와 크기를 먼저(6인치 폰에서 시험).

## 레퍼런스

(?)는 리뷰·기억에 기댄 세부라 직접 확인이 필요한 것.

| 게임 | 본 곳 | 눈여겨볼 것 | 가져올 점 | 자료 |
|---|---|---|---|---|
| 스타듀 밸리 | PC | 오른쪽 위 나무 다이얼(날짜·날씨·해 시계·돈), 미니맵 없음 | 시간·돈을 한 물건으로 | [Steam](https://store.steampowered.com/app/413150) · [wiki](https://stardewvalleywiki.com/Energy_Bar) |
| 스타듀 밸리 | 모바일 | 눌러 걷기 + 떠 있는 조이스틱, 무기 들 때만 전투 버튼 | 두 가지 이동, 상황별 버튼 | [wiki](https://stardewvalleywiki.com/Mobile_Controls) · [TouchArcade](https://toucharcade.com/2018/11/01/stardew-valley-mobile-controls-update/) |
| 스타듀 밸리 | 이야기 | 우편함 깃발, 주민이 쓴 편지 | 편지로 오는 소식 | [wiki](https://stardewvalleywiki.com/Mail) |
| 필즈 오브 미스트리아 | PC | 체력은 다친 뒤에만, 지도에 주민 위치 | 필요할 때만 상태, 주민 지도 | [Steam](https://store.steampowered.com/app/2142790) · [wiki](https://fieldsofmistria.wiki.gg/wiki/Stamina) |
| 킨시드 | PC·이야기 | 민들레 시계, 세대를 잇는 삶과 묘비 | 숫자 없는 시계, 묘비 | [Steam](https://store.steampowered.com/app/758870) · [PC Gamer](https://www.pcgamer.com/kynseed-review/) |
| 그레이브야드 키퍼 | PC·모바일 | 요일 문양 바퀴 / 모바일은 버튼이 많아 어수선하다는 평 | 문양 달력 / 버튼 2~3개까지 | [Steam](https://store.steampowered.com/app/599140) · [Gamezebo](https://www.gamezebo.com/reviews/graveyard-keeper-mobile-review-how-does-stardew-valley-gone-bad-play-on-ios-and-android/) |
| 문라이터 | PC·모바일 | 손님 표정 아이콘, 스스로 적는 수첩, 쓸어 구르기 | 표정 아이콘, 자동 수첩 | [Steam](https://store.steampowered.com/app/606150) · [TouchArcade](https://toucharcade.com/2020/12/01/moonlighter-review-iphone-ipad-android/) |
| 스피릿페어러 | PC·이야기 | 캐릭터 위 말풍선, 포옹이 피드백, 작별은 천천히 | 몸짓 피드백, 큰 순간엔 UI를 덜기 | [Steam](https://store.steampowered.com/app/972660) |
| 바다의 별 | PC·모바일 | 외치는 글자 대신 자물쇠 아이콘, 모바일은 터치용으로 다시 짬 | 아이콘으로 싸움 상태 | [Steam](https://store.steampowered.com/app/1244090) · [RPG Site](https://www.rpgsite.net/news/20032-sea-of-stars-mobile-gameplay-video-touchscreen-controls-ui) |
| 이스트워드 | PC | 배경이 분위기를 끌고 UI는 조용히(?) | 장식을 줄이고 그림에 맡기기 | [Steam](https://store.steampowered.com/app/977800) |
| 체인드 에코즈 | PC | 팝업 대신 긴장 게이지 하나 | 게이지 하나로 상태 | [Steam](https://store.steampowered.com/app/1229240) |
| 가든 스토리 | PC | 마을 게시판 부탁 | 의뢰를 게시판 쪽지로 | [Steam](https://store.steampowered.com/app/1062140) |
| 문스톤 아일랜드 | PC | 싸움이 카드라 숫자가 적음(?) | 갈등을 카드·아이콘으로 | [Steam](https://store.steampowered.com/app/1658150) |
| 포션 퍼밋 | PC | 중요한 대화에만 큰 초상 | 큰 초상은 중요한 순간에만 | [Steam](https://store.steampowered.com/app/1337760) |
| 미네코의 야시장 | PC | 종이·도장 무늬(?) | 쪽지·도장 알림 | [Steam](https://store.steampowered.com/app/762940) |
| 우블렛 | PC | 싸움 대신 춤 대결 | 갈등을 공연처럼 | [Steam](https://store.steampowered.com/app/593150) |
| 코럴 아일랜드 | PC | 기력이 낮으면 가장자리 효과(끌 수 있음) | 배고픔·피곤을 가장자리로 | [Steam](https://store.steampowered.com/app/1158160) |
| 와일드 플라워즈 | PC | 이야기를 장으로(?) | 연대기를 장으로 | [Steam](https://store.steampowered.com/app/1896700) |
| 마이 타임 앳 포샤 | 모바일 | PC 글자 크기 그대로라 읽기 어렵다는 평 | 6인치 폰 글자 시험, 문 자동 열기 | [TouchArcade](https://toucharcade.com/2021/08/05/my-time-at-portia-mobile-review-iphone-ipad-pro-android-controller-support-load-times-graphics/) |
| 돈 스타브 포켓 | 모바일 | 공격·줍기·되풀이 세 버튼, 길게 눌러 살펴보기 | '방금 한 일 다시' | [wiki](https://dontstarve.wiki.gg/wiki/Pocket_Edition) |
| 테라리아 | 모바일 | 자동 조준, 버튼이 너무 많다는 평 | 자동 대상, 버튼 수는 반면교사 | [wiki](https://terraria.wiki.gg/wiki/Game_controls) |
| 스카이: 빛의 아이들 | 모바일 | 고정 버튼 거의 없음, 대상 위 빛나는 아이콘 | 대상 위 상호작용 아이콘 | [Gamezebo](https://www.gamezebo.com/reviews/sky-children-of-the-light-review-an-auditory-and-visual-masterpiece-that-were-blessed-to-have-on-mobile/) |
| 원신 | 모바일 | 큰 공격 + 호 모양 기술, 상호작용 목록은 오른쪽 엄지 옆 | 엄지 옆 상호작용 | [Game8](https://game8.co/games/Genshin-Impact/archives/297508) |
| 니노쿠니 크로스월즈 | 모바일 | 미션 띠를 누르면 저절로 걸어감 | 자동 길찾기 | [GameSpot](https://www.gamespot.com/articles/ni-no-kuni-cross-worlds-is-a-robust-mobile-mmo-that-mostly-runs-itself/1100-6503785/) |
| 포켓몬 유나이트 | 모바일 | 구석 큰 버튼 + 호 모양 작은 버튼 | 호 배치 | [Game8](https://game8.co/games/Pokemon-UNITE/archives/335599) |
| 라그나로크 M·오리진 | 모바일 | 떠 있는 조이스틱, 위쪽 아이콘 줄 | 아이콘 줄은 반면교사 | [가이드](https://originworld.gitbook.io/origin-world-guidebook/guide/beginners-guide/basic-operation-and-ui) |
| 크로노 트리거 | 모바일 | 고정되지 않은 방향 패드 | 터치용으로 다시 짜기 | [TouchArcade](https://toucharcade.com/2018/02/27/chrono-trigger-iphone-android-update/) |
| 와일더미스 | 이야기 | 사건을 만화 칸으로, 상처가 그림에 남음 | 큰 사건은 두세 칸 그림 | [Steam](https://store.steampowered.com/app/763890/Wildermyth/) |
| 크루세이더 킹즈 3 | 이야기 | 인물창 '기억' 목록 | 수첩의 기억 목록 | [개발 일지](https://forum.paradoxplaza.com/forum/threads/development-diary-105-1-7-bastion-update.1540182/) |
| 림월드 | 이야기 | 가장자리 봉투 알림, 싸움은 문장, 사건을 새긴 조각상 | 봉투 알림, 기념물 | [GDC](https://gdcvault.com/play/1024686/-RimWorld-Contrarian-Ridiculous-and) |
| 드워프 포트리스 | 이야기 | 전설 모드, 사건을 새긴 조각 | 둘러보는 연대기 | [wiki](https://dwarffortresswiki.org/index.php/Legend) · [PC Gamer](https://www.pcgamer.com/the-new-dwarf-fortress-ui-looks-so-much-better) |
| 케이브스 오브 쿼드 | 이야기 | 역사를 벽화·무덤에서 찾아냄 | 역사를 발견하게 | [GDC](https://gdcvault.com/play/1025379/Procedurally-Generating-History-in-Caves) |
| 켄시 | 이야기 | 세상 상태가 곧 이야기 | 사건 뒤 세상을 바꾸기 | [Steam](https://store.steampowered.com/app/233860/Kenshi/) |
| 시티즌 슬리퍼 | 이야기 | 차오르는 조각 원 | 꿈·관계를 원으로 | [Game Developer](https://www.gamedeveloper.com/business/how-citizen-sleeper-was-inspired-by-tabletop-rpgs-and-gig-work) |
| 디스코 엘리시움 | 이야기 | 오른쪽에 쌓이는 대화 기둥 | 연대기·신문을 세로 기둥으로 | [80.lv](https://80.lv/articles/disco-elysium-working-on-ui-design) |
| 펜티먼트 | 이야기 | 신분마다 다른 손글씨, 쓰이는 글자 | 겨레별 글씨 | [PC Gamer](https://www.pcgamer.com/how-pentiments-hand-crafted-fonts-give-pen-and-ink-a-voice) |
| 헤븐스 볼트 · 80일 | 이야기 | 확실치 않은 날짜를 둔 시간선 | 소문은 '확실치 않음' | [inkle](https://www.inklestudios.com/heavensvault/) |
| 프로스트펑크 | 이야기 | 가죽 법전, 끝에 돌아보기 | 시대가 끝날 때 돌아보기 | [Steam](https://store.steampowered.com/app/323190/Frostpunk/) |
| 선리스 시 | 이야기 | 짧은 글 카드, 다음 선장에게 남길 것(?) | 묘비명과 물려주기 | [Steam](https://store.steampowered.com/app/304650/SUNLESS_SEA/) |
| 배너 사가 | 이야기 | 줄어드는 행렬, 깃발 UI | 전쟁을 행렬로 | [Game Developer](https://www.gamedeveloper.com/design/learning-from-and-improving-banner-saga-trilogy-a-ux-ui-analysis) |
| 타운스케이퍼 · 아일랜더스 | 이야기 | UI가 거의 없고 소리로 확인 | 작은 확인은 소리로 | [Steam](https://store.steampowered.com/app/1291340/Townscaper/) |
