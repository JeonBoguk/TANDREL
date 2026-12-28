# 건물 통 그림 만들기

game/tex/bld/kind/*.png (집 둘·여관·주점·대장간·신전·길드·시장)를 만든 스크립트. 작업 폴더(artboard/bld)에서 돌렸던 것을 옮겨 두었다.

그림 생성 모델은 모든 스크립트가 `gemini-nano-banana-3`을 쓴다(2026-12-09, 사용자 지정. 전에는 gemini-3.1-flash-image).

1. `python bld_gen.py gen`: 종류마다 Gemini로 한 채씩. 참고 그림(docs/art-direction/B_scene.png)은 색·그림체만, 시점은 정면으로 나온 길드 그림을 두 번째로 준다(참고 그림이 비스듬해서 처음엔 대부분 아이소메트릭으로 나왔다). 지붕 색은 게임의 종류별 지붕 색으로.
2. `python bld_cut.py`: 바닥 폭(타일 수 × 32 + 처마 16)에 맞춰 칸을 나눠 떼고 snap/에 둔다.
3. `python refine.py snap refined`: 격자 다듬기. 줄인 그림을 정확한 격자로 키워 Gemini가 같은 격자 그대로 또렷하게 다시 그리게 한다(처음부터 그리면 칸 크기를 제멋대로 정한다). 한 칸 = 한 픽셀.
4. `FROM_REFINE=1 python bld_cut.py`: 다듬은 그림에서 지붕 칸을 명암 번호로 바꿔 game/tex/bld/kind/에.

게임(render.js kindSprite)은 그림 가운데(문)를 실제 문 칸에 맞춰 놓고, 지붕은 목수가 고른 색으로, 겨울엔 위쪽에 눈, 넓힌 건물은 문 양옆 벽 띠(24칸)를 되풀이해 늘린다. 벽 재질 선택은 통 그림이라 반영되지 않는다.

## 무너진 건물
`ART_WORK=<작업 폴더> python ruin_gen.py gen [이름…]` → `cut` → `pub`. 게임에 쓰는 건물 그림을 격자째 키워 주고 같은 크기로 불탄 모습을 다시 그리게 한다(종류마다 한 장). 남은 기와는 색 번호로 두어 고른 지붕 색과 눈이 그대로 먹는다. 결과는 game/tex/bld/kind/<이름>_ruin.png와 kinds.json

## 건물 둘레 장식
`python decor_gen.py gen` → `cut`(칸마다 떼어 목표 높이로, 4×3 한 장에 모은다) → `python refine.py snap refined decor`(격자 다듬기, 가로 한 줄로 늘어놓으면 빈칸이 커져 실패했다) → `final`. 결과는 game/tex/decor/. 지도(game.js buildMap)가 건물 앞 양 모서리 옆 풀밭에 O.DECOR 칸을 두고(사람이 비켜 간다), 화면은 옆 건물 종류에 어울리는 것을 그림자와 함께 그린다. 겨울엔 꽃을 뺀다. (처음엔 건물 앞면 위에 겹쳐 그렸는데 벽에 붙어 떠 보여 바꿨다)

## 마계 그림
`ART_WORK=<작업 폴더> python realm_gen.py gen` → `ORDER=…(덩어리 차례대로 이름, 남는 것은 skip) python realm_gen.py cut` → `python refine.py <작업>/snap <작업>/refined realm` → `KEEP_SNAP=gate,fort,castle,banner_foe,banner_ours,stake_broken,bones python realm_gen.py final`. 결과는 game/tex/realm/.
격자 다듬기 결과가 아래 · 오른쪽으로 밀려 나와 그 자리에서 떼면 성 가장자리가 잘렸다: 이번엔 모두 다듬기 전 그림(KEEP_SNAP)을 썼다. 보랏빛 깃발이 지워지지 않게 마젠타는 r·b > 190, g < 90만 바탕으로 보고, 가장자리에 남은 마젠타 섞인 테는 먹색(#2a2226)으로 바꿨다.

국경 초소 · 치료 천막 · 군량 더미 · 침상 · 피난 수레는 `war_gen.py`(같은 길, 자를 때 차례는 파일 머리의 ORDER). 나라 깃발은 무늬 없는 `banner_plain`에 화면이 나라 빛깔과 그림을 입힌다. 초소처럼 폭이 좁은 그림은 가장자리에 바탕색이 번져, 마지막에 나무 외곽선 빛으로 바꾼다.

마계 바위 · 장식은 `realm_deco_gen.py`(같은 길, 작업 폴더만 다름). `final`이 game/tex/realm/realm.json에 r_* 이름으로 더한다. 이번에도 KEEP_SNAP으로 다듬기 전 그림을 썼다.

마왕군 식구는 `realm_roster_gen.py gen|cut soldiers|officers`. 마수와 들판 동물은 `beast_gen.py gen|cut <이름>` 뒤 `pub`. 들판은 B 시안 + 마을 사람, 마수는 간부 · 마왕 원본(ART_REF)을 기준으로. 한 장에 네 칸(서기 · 움직임 · 예고 · 덮치기). 눈 · 부리 같은 작은 색은 줄일 때 남기고, 토끼 · 닭은 몸 색만 바꾼 털빛 여러 벌(VARIANTS)을 쓴다.

## 하나씩 굵은 도트로 (ONE=1)
여러 개를 한 장에 그려 목표 높이로 줄이면 도트가 뭉개져 흐릿했다(쟁기 · 거름 더미 첫 판). `ONE=1`이면 한 장에 하나씩, 처음부터 굵은 외곽선의 저해상도 도트로 그리게 하고, `cut`이 그림 자신의 도트 칸 크기(소수도, 색 경계 간격으로 잰다)를 찾아 칸마다 한 색으로 읽는다. 줄이기가 없어 또렷하다. 격자 다듬기(refine)도 거치지 않는다:
`ONE=1 SET=farmgear ART_WORK=<작업> python dev_gen.py gen` → `ONE=1 … cut` → `KEEP_SNAP=plow,compost … final`

## 색 정리 (palette_clean.py)
그림 모델이 그린 도트는 칸(한 칸 = 한 점)은 맞아도 거의 같은 색이 수백 개 섞여 있다(해 아이콘 34칸에 577색). `python3 tools/art_bld/palette_clean.py <폴더나 파일>`이 많이 쓰인 색부터 대표로 세우고 가까운 색만 그 대표로 모은다(작은 그림 16색, 큰 판 32색 안팎). 동떨어진 작은 색(마탑 구슬 · 눈)은 남는다. 새로 뽑은 그림은 `final` 뒤에 이것을 한 번 돌린다(`--dry`는 바꾸지 않고 보기만).
명암 번호를 담은 그림(땅 · 풀 tex/*.png, 나무 tex/props, 벽 · 지붕 · 건물 통 tex/bld/w_*·r_*·kind)은 색 값이 데이터라 돌리지 않는다.
2026-12-16: game/ui · tex/decor · tex/bld/tower · tex/realm/anim · tex/dev/stonewv 78장을 정리했다.
