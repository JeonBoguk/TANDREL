# 대화 다시 짜기 (U5)

2026-12-04.

## 1. 지금

| 무엇 | 문제 |
|---|---|
| 대화 상자 | 채팅창처럼 지난 말이 14줄까지 쌓인다. 지금 한 말이 묻힌다 |
| 고르기 | 줄마다 설명 글이 붙어 있다. 휴대폰에서는 일곱 개가 넘어 화면을 덮는다 |
| 화면 | 대화 중에도 HUD·조작 카드·선배의 한 줄이 떠 있다. 대화 상자와 겹친다 |
| 짧은 말 | 머리 위 말풍선이 없다. 주민의 한마디도 내 생각 거품으로 뜬다 |

## 2. 본 화면

| 게임 · 화면 | 짜임 |
|---|---|
| [Stardew Valley 대화](https://interfaceingame.com/screenshots/stardew-valley-dialogue/) | 아래 나무 상자. 왼쪽 글, 오른쪽 큰 얼굴 + 이름표 |
| [동물의 숲 대화](https://interfaceingame.com/screenshots/animal-crossing-new-horizons-dialogue/) | 말풍선 꼴 상자, 이름표는 위 왼쪽에 비스듬히. 한 번에 두세 줄, ▼로 넘긴다 |
| [Hades 대화](https://interfaceingame.com/screenshots/hades-dialogue/) | 큰 초상 + 이름 판 + 글 상자. 이름 판 아래 칭호 |
| [Moonlighter 대화](https://interfaceingame.com/screenshots/moonlighter-dialogue/) | 말하는 사람 가까이 작은 상자. 얼굴 + 이름 + 두 줄 |
| [젤다 BotW 대화](https://interfaceingame.com/screenshots/the-legend-of-zelda-breath-of-the-wild-dialogue/) | 글은 아래, 고르기는 오른쪽 세로 줄에 짧게 |
| [Graveyard Keeper 고르기](https://interfaceingame.com/screenshots/graveyard-keeper-give-him-letter/) | 말하는 사람 옆에 짧은 고르기 줄 |

## 3. 원칙

1. **한 번에 한 마디.** 상자에는 지금 하는 말만. 지난 말은 쌓지 않는다.
2. **얼굴은 크게, 이름은 이름표에.** 이름표 옆에 겨레·하는 일 한 줄.
3. **고르기는 짧게.** 설명 글은 없애고 마우스를 올리면 쪽지로.
4. **대화 중엔 화면을 비운다.** HUD·조작 카드·선배의 한 줄·키 표시를 접는다.
5. **짧은 말은 머리 위.** 한 줄로 끝나는 말은 그 사람 머리 위 말풍선. 세상은 멈추지 않는다.
6. **말풍선과 생각 거품은 다르게 생겼다.** 말은 꼬리가 뾰족하고 내 생각은 동그라미 꼬리.

## 4. 배치도

| 그림 | 무엇 |
|---|---|
| ![](ui-wire/u5_01_talk.png) | **긴 대화.** 아래 종이 상자에 이름표, 큰 얼굴, 지금 하는 말, ▼. 고르기는 오른쪽 세로 줄 |
| ![](ui-wire/u5_02_bubble.png) | **짧은 말.** 지나가며 하는 인사, 주민끼리 수다, 집주인 배웅. 2~3초 뒤 사라진다 |
| ![](ui-wire/u5_03_place.png) | **건물.** 위에 간판(이름 · 여는 시간), 아래 같은 고르기 줄. 값·시간은 줄 오른쪽에 작게 |
| ![](ui-wire/u5_04_phone.png) | **휴대폰.** 상자는 아래 30%, 아무 데나 눌러 넘긴다. 고르기는 상자 위 오른쪽 엄지 쪽에 큰 버튼 |

## 5. 말풍선에 뜨는 말

- 엔진 기록 중 `이름: “말”` 꼴(선배의 다음 할 일은 빼고): 그 사람이 가까이 있으면 머리 위, 멀면 지금처럼 봉투·생각 거품
- 집주인 인사·배웅 같은 짧은 말
- 새로: 곁을 지나는 주민의 인사 한마디. 나와의 사이에 따라 몇 가지 중 하나 (규칙으로 고른다, AI 호출 없음)
- 주민끼리 수다는 다음 단계에서. 이번에는 말풍선 틀만 만든다

## 6. 정할 것

- 대화 상자 글이 길면 두 번에 나눠 보여 줄지(지금 안: 세 줄이 넘으면 ▼로 나눈다).

## 7. 만든 것 (2026-12-04)

- `game/ui.js`: talkBox(대화·답을 기다리는 일·건물이 같이 쓴다), talkPages·talkNext(한 쪽에 한 마디), sayNear(짧은 말을 머리 위로), greetTick(지나가는 인사). 말풍선 그림은 render.js의 k.say를 그대로 쓴다.
- 대화 중에는 `#game.talking`으로 HUD·단축바·봉투·조작 막대를 접는다.
- 업무 조작 화면(sim)은 예전 판 그대로 둔다.

