# 소리 · 음악

2026-12-08에 설계하고 2026-12-30에 지었다. 효과음은 게임에 들어 있고, 배경음악은 악보와 트는 엔진까지 있다.

배경음악은 직접 쓴 주제 선율을 Flow Music에 올려 Cover로 만든다. 효과음은 CC0 음원을 자르고 겹쳐 만든다. 브라우저에서 소리를 합성하지 않는 것이 원칙이고, 맞는 음원을 아직 넣지 못한 네 가지만 예외다(4장).

## 1. 지금

- 소리는 모두 `game/sound.js`(`Sound`)가 낸다. 다른 파일은 이름만 부른다.
- 효과음 45가지 122벌, 모두 0.5MB. 출처는 `game/audio/CREDITS.md`.
- 악보 20곡(`audio/src/`). 게임에서 트는 곡은 아직 없다. 악보를 컴퓨터로 뽑은 소리는 게임에 넣을 품질이 아니라서, Flow Music에서 받은 파일이 들어오기 전까지는 음악이 나지 않는다.
- 설정에 음악과 효과음 크기가 따로 있다.

## 2. 도구와 권리

| 쓸 곳 | 도구 | 권리 | 쓰지 않는 까닭 |
|---|---|---|---|
| 배경음악 | Flow Music (Google AI Pro에 든 Flow Music Plus) | 유료 요금제에 상업 이용 권리가 있다. 구글은 만든 곡의 소유권을 주장하지 않는다 | |
| 효과음 | CC0 묶음 (Kenney, OpenGameArt, VSCO 2 CE) + `sfx_build.py` | 퍼블릭 도메인. 출처를 밝히지 않아도 되고 팔아도 된다 | |
| 선율 악보 | 직접 쓴다 (ABC 악보) | 우리 것이다 | |
| | Lyria (Gemini API) | 음악에 대한 상업 허가가 따로 적혀 있지 않다 | Flow Music이 안에서 Lyria 3.5를 쓰니 따로 부를 까닭이 없다 |
| | YuE2 | 가중치가 CC BY-NC 4.0 (상업 금지) | |
| | AudioGen | 가중치가 CC BY-NC 4.0 (상업 금지) | |
| | ElevenLabs 효과음 | 유료 요금제에서만 상업 이용 | 유료라 쓰지 않는다 |
| | MOSS-SoundEffect v2 | | 만들어 봤지만 품질이 모자랐다 (2026-12-04) |

지킬 것:

- **Flow Music은 구독 중에 만든 것만 쓴다.** 해지한 뒤 만든 것은 권리가 보장되지 않는다.
- CC0인지 묶음마다 확인하고 받는다. CC BY(출처 표시), CC BY-SA는 섞지 않는다.
- 만든 날, 요금제, 넣은 글(프롬프트)과 올린 파일을 `game/audio/CREDITS.md`에 한 줄씩 남긴다. 나중에 권리를 따질 때 근거가 된다.
- AI만 만든 소리는 저작권 보호가 약하다. 남이 같은 소리를 써도 막기 어렵다. 선율을 직접 써서 올리면 사람이 만든 부분이 생긴다.
- 내기 전에 각 서비스 계정에 뜨는 약관을 한 번 더 본다. 이 표는 2026-12-08에 찾아본 해설 글을 보고 정리한 것이다.

## 3. 배경음악

### 만드는 법

1. **주제 선율을 쓴다.** 8마디 ABC 악보 하나. `audio/src/<이름>.abc`.
2. **소리로 뽑는다.** `python tools/audio/abc_synth.py audio/src/<이름>.abc`. numpy로 악기를 흉내 내므로 따로 깔 것이 없다. `--check`는 마디 수와 마디 길이가 맞는지만 본다. abc2midi와 fluidsynth, 사운드폰트가 있는 컴퓨터에서는 `abc_render.py`로도 뽑는다. 성부(`V:`)마다 `%%MIDI program 플루트`처럼 악기를 적는다(번호는 `abc_render.py`만 된다). 타악기 성부는 `%%MIDI channel 10` 아래에 `K:C`를 둔다. 선율만 올릴지 반주까지 올릴지는 Cover 결과를 들어 보고 고른다.
3. **Flow Music에 올린다.** 반주만 있는 파일 올리기 → Cover. 분위기는 글로 적는다(악기, 빠르기, 마을 느낌). 같은 선율로 두세 번 뽑아 선율이 남은 것을 고른다.
4. **반복되게 자른다.** `python tools/audio/loop_cut.py <받은 파일> game/audio/bgm/<이름>.mp3 --bpm 96 --bars 32`. 마디 수로 길이를 정하고, 자른 곳 뒤 2초를 처음과 겹쳐 흐리게 잇고, 크기를 -16 LUFS에 맞춘다. 앞에 군소리가 있으면 `--start`로 건너뛴다. 앞뒤에는 이어지는 소리를 0.1초씩 덧댄다(트는 법 참고).
5. **넣는다.** `game/audio/bgm/<이름>.mp3`, 96kbps, 한 곡 1분 30초~2분 30초. `sound.js`의 `READY`에 이름을 더하면 게임에서 튼다. 빠르기나 마디 수가 악보와 달라졌으면 `SONGS`의 값을 자를 때 쓴 값으로 고친다. `CREDITS.md`에 한 줄 적는다.

처음에는 3번이 되는지부터 본다. 짧은 선율 하나를 올려 Cover를 한 번 돌리고 선율이 남는지 듣는다. 남지 않으면 선율 대신 분위기만 맞추는 쪽으로 바꾼다.

### 곡 목록

나라마다 주제 선율이 하나 있다. 그 나라 마을들은 같은 선율을 악기와 빠르기만 바꿔 쓴다. 곡 수를 줄이면서도 어느 나라에 왔는지 귀로 알 수 있다.

| 곡 | 선율 | 느낌 |
|---|---|---|
| 메인 화면 | 탄드렐 주제 | 느린 현악, 이야기가 시작되는 느낌 |
| 탄드렐 왕국 마을 (루멘 · 밀브룩 · 회색탑) | 탄드렐 주제 | 류트 · 피리, 밝은 장터 |
| 철산 연맹 마을 (그라녹) | 철산 주제 | 낮은 북 · 금관, 망치 박자 |
| 실바렌 숲의 나라 마을 (실바렌) | 실바렌 주제 | 하프 · 플루트, 물소리 같은 결 |
| 새로 생긴 마을 | 그 마을 나라의 주제 | 악기를 줄인 소박한 판 |
| 들판 · 길 | 없음 | 피아노 하나, 조용히 |
| 밤 | 마을 곡의 밤 판 | 악기를 빼고 느리게 |
| 싸움 | 탄드렐 주제 변주 | 빠른 북 |
| 마왕전 | 마왕 주제 | 무겁고 어두운 합창 없는 판 |
| 마계 | 마왕 주제 | 낮게 울리는 소리 위주 |
| 장날 · 잔치 | 그 나라 주제 | 손뼉 · 탬버린 |
| 장례 | 그 나라 주제 | 느린 독주 |

### 악보

`audio/src/<이름>.abc`. 모두 16마디다. 4분의 4박자는 `loop_cut.py --bars 16`, 8분의 6박자(실바렌)는 `--bars 16 --beats 2`로 자른다. 밤 곡은 그 마을 낮 곡과 빠르기, 길이, 화음 자리가 같다.

주제는 셋이고 나라마다 색이 다르다.

- **탄드렐** (D장조): 첫 마디에 낮은 D에서 높은 d로 한 번에 뛰어오른다. 실 한 가닥이 걸리는 모양이다. 3마디의 내린 7음(=c)이 옛 민요 느낌을 낸다.
- **철산** (E 도리안): 같은 음을 세 번 두드리고 5도를 뛰어오른다. 두드리는 음이 망치 박자다. 북은 큰 박에, 모루는 그 사이에 친다.
- **실바렌** (G 리디안, 8분의 6박자): 하프가 물결처럼 오르내리고 선율은 그 위에서 흔들린다. 올린 4음(c#)이 숲의 빛깔이다.
- **마왕** (C단조): 반음 위(_D)와 감5도(^F)를 넘나든다. 마계는 같은 가락을 두 배로 늘여 낮게 깐다.
- **들판**에는 주제가 없다. 피아노 하나로 음 사이를 비운다.

| 파일 | 곡 | 빠르기 | 악기 | Flow Music에 적을 글 |
|---|---|---|---|---|
| `title` | 메인 화면 | 72 | 첼로 · 현악 · 하프 | `slow orchestral fantasy overture, warm strings, solo cello, harp arpeggios, storybook, hopeful, 72 BPM, instrumental` |
| `field` | 들판 · 길 | 66 | 피아노 | `quiet solo piano, walking through open countryside, sparse, gentle, lots of space, reflective, 66 BPM, instrumental` |
| `battle` | 싸움 | 152 | 현악 · 금관 · 첼로 · 팀파니 · 북 | `fast fantasy battle, driving strings, brass, timpani, war drums, tense, heroic, 152 BPM, instrumental` |
| `tandrel_town` | 탄드렐 마을 | 112 | 피리 · 류트 · 탬버린 · 북 | `medieval fantasy village market, lute, recorder, tambourine, frame drum, cheerful, folk, 112 BPM, instrumental` |
| `tandrel_night` | 탄드렐 마을 밤 | 112 | 플루트 · 류트 | `quiet medieval village at night, soft flute, sparse plucked lute, calm, gentle, 112 BPM, instrumental` |
| `tandrel_new` | 탄드렐 새 마을 | 96 | 피리 · 류트 | `small new settlement, solo recorder, sparse plucked lute, humble, warm, medieval folk, 96 BPM, instrumental` |
| `tandrel_feast` | 탄드렐 장날 · 잔치 | 132 | 피들 · 피리 · 류트 · 손뼉 · 탬버린 | `medieval fantasy festival dance, fiddle, recorder, strummed lute, hand claps, tambourine, joyful, lively, 132 BPM, instrumental` |
| `tandrel_funeral` | 탄드렐 장례 | 60 | 첼로 · 현악 | `solo cello lament, D minor, soft strings in the second half, slow, mournful, intimate, 60 BPM, instrumental` |
| `iron_town` | 철산 마을 | 92 | 트롬본 · 호른 · 첼로 · 북 · 모루 | `dwarven mining town, low brass melody, french horn, deep drum, anvil hits on the off beat, sturdy, proud, 92 BPM, instrumental` |
| `iron_night` | 철산 마을 밤 | 92 | 호른 · 첼로 · 북 | `dwarven mining town at night, soft solo french horn, low cello drone, slow distant drum, calm, glowing embers, 92 BPM, instrumental` |
| `iron_new` | 철산 새 마을 | 80 | 바순 · 기타 · 북 | `small mountain mining outpost, solo bassoon, plucked acoustic guitar, soft low drum, humble, steady, 80 BPM, instrumental` |
| `iron_feast` | 철산 장날 · 잔치 | 120 | 금관 · 피리 · 첼로 · 북 · 모루 · 손뼉 | `dwarven feast, brass melody, bright whistle, stomping drum, hand claps, anvil, rowdy, cheerful, 120 BPM, instrumental` |
| `iron_funeral` | 철산 장례 | 54 | 호른 · 북 | `solo french horn lament, slow muffled drum, solemn, stone hall reverb, 54 BPM, instrumental` |
| `silva_town` | 실바렌 마을 | 60 | 플루트 · 바이올린 · 하프 · 현악 | `elven forest village, flute melody, flowing harp arpeggios, solo violin, soft strings, 6/8, serene, shimmering like water, 60 BPM, instrumental` |
| `silva_night` | 실바렌 마을 밤 | 60 | 플루트 · 하프 | `elven forest village at night, soft flute, sparse harp, 6/8, moonlit, still, 60 BPM, instrumental` |
| `silva_new` | 실바렌 새 마을 | 52 | 하프 | `solo harp, small forest clearing, 6/8, simple, tender, 52 BPM, instrumental` |
| `silva_feast` | 실바렌 장날 · 잔치 | 84 | 피리 · 바이올린 · 하프 · 손뼉 · 탬버린 | `elven woodland dance, 6/8 jig, whistle, violin, harp, light hand claps, tambourine, graceful, joyful, 84 BPM, instrumental` |
| `silva_funeral` | 실바렌 장례 | 40 | 플루트 · 하프 | `solo flute lament, single low harp notes, 6/8, very slow, grieving, forest stillness, 40 BPM, instrumental` |
| `lord` | 마왕전 | 138 | 트롬본 · 현악 · 첼로 · 팀파니 · 북 | `final boss battle, heavy low brass, driving low strings, timpani, war drums, C minor, menacing, no choir, 138 BPM, instrumental` |
| `realm` | 마계 | 56 | 첼로 · 현악 · 종 · 북 | `dark underworld ambience, low string drone, solo cello, distant bell, deep slow drum, ominous, no choir, 56 BPM, instrumental` |

Flow Music에 올리고 나서 빠르기가 바뀌었으면 `loop_cut.py`의 `--bpm`을 바뀐 빠르기로 준다. 밤 판은 마을 곡과 같은 빠르기로 나와야 같은 자리에서 넘어간다.

### 트는 법

- 곳은 `Sound.whereOf`가 정한다. 싸움(마왕전은 따로) → 마계 → 장례(식이 열리는 동안 그 곁) → 장날 · 잔치 → 마을 → 들판 차례로 본다. 처음부터 있던 마을은 마을 곡, 그 뒤에 생긴 마을은 새 마을 곡이다. 갈라져 나온 나라는 떠나온 나라의 주제를 쓴다.
- 밤은 저녁 7시부터 아침 6시까지다. 밤 곡이 없으면 낮 곡을 그대로 튼다.
- 곳이 바뀌면 1초 동안 겹쳐 바꾼다. 같은 곡이면 끊지 않는다.
- 밤 판은 그 마을 곡과 길이를 맞춰 해가 지면 같은 자리에서 넘어간다.
- 대화 창이 열리면 음악을 조금 줄인다.
- 곡은 그 곳에 들어갈 때 받고, 떠나면 버린다. 푼 곡은 2분에 40MB라 여러 곡을 들고 있지 않는다.
- mp3는 풀면 앞에 빈 소리가 붙고 그 길이가 브라우저마다 다르다. 그래서 파일 앞에는 곡의 끝 0.1초를, 뒤에는 곡의 처음 0.1초를 덧대고, WebAudio `loopStart`를 0.1초, `loopEnd`를 0.1초 + 곡 길이로 둔다. 자리가 조금 밀려도 늘 이어지는 소리 안에서 돈다.
- 비나 냇물처럼 깔리는 소리는 아직 없다. 가진 묶음에 음원이 없다.

## 4. 효과음

### 만드는 법

1. CC0 묶음을 한 폴더에 둔다(`kenney-impact`, `kenney-rpg`, `kenney-ui`, `oga-rpg`, `vsco`). 저장소에는 넣지 않는다.
2. `tools/audio/sfx_build.py`의 `SOUNDS`에 한 줄 적는다. 어느 음원을 어디서 잘라 어떤 빠르기로 겹칠지다. 되풀이되는 소리는 **두세 벌**, 발소리는 다섯 벌을 둔다.
3. `python tools/audio/sfx_build.py <묶음 폴더> [이름]`. 앞의 빈 소리를 자르고, 가장 큰 0.1초를 -20 LKFS에, 꼭대기를 -2dB 아래에 맞춘다. 낮은 울림뿐인 소리는 휴대폰 스피커에서 사라지므로 낮은 쪽을 덜어 낸다. `--check`는 만든 파일을 다시 잰다.
4. `game/audio/sfx/<이름>_<번호>.mp3`, 한 벌 30KB 안. `sound.js`의 `FILES`에 벌 수와 크기를 적는다. 파일은 모두 같은 크기이고 게임 안의 크기는 이 표에서만 정한다.
5. 틀 때 벌을 번갈아 고르고 음높이를 ±5%, 크기를 ±10% 흔든다. 같은 소리는 0.045초 안에 겹치지 않는다.
6. 하프와 바이올린처럼 음이 있는 소리는 다르게 튼다. 벌마다 높이를 재어 `sound.js`의 `NOTES`에 적고, 부른 높이에 가장 가까운 벌을 골라 빠르기로 맞춘다. 높이는 흔들지 않고, 1초 안에 사라지게 한다.

### 소리 목록

| 묶음 | 있는 것 | 아직 없는 것 |
|---|---|---|
| 걷기 | 풀 · 흙 · 돌 · 나무 · 눈 | 물 얕은 곳 |
| 일 | 도끼 · 곡괭이 · 모루 · 못 박기 · 괭이 · 절구 · 냄비 · 내려놓기 · 돌 놓기 | 씨 뿌리기 · 물 주기 · 거두기 · 베틀 |
| 살림 | 문 열기 · 닫기 · 줍기 · 동전 한 닢 · 여러 닢 | 물 긷기 |
| 싸움 | 휘두름 · 맞음(약 · 중 · 강) · 구르기 · 쓰러짐 · 마법 하나 | 막기, 마법 여섯 원소 따로 |
| 물가 · 놀이 | 찌 · 입질 · 물었다 · 물 위를 침 · 줄 감기 · 휨 · 끊어짐 · 박힘 · 하프 뜯기 · 바이올린 켜기 | 물 튀김(아래) |
| 가축 | | 닭 · 소 · 양 · 돼지 울음, 젖 짜기, 털 깎기 |
| 창 | 창 열기 · 닫기 · 책장 · 봉투 · 단추 · 안 됨 · 약속 종 · 잘됨 · 아주 잘됨 | |
| 깔리는 소리 | | 낮 마을 · 밤 풀벌레 · 숲 · 냇물 · 비 · 장날 사람 소리 |

발소리는 그림의 발이 땅에 닿는 너비(걷기 1.29칸, 뛰기 1.46칸)마다 난다. 건물 안은 마루, 신전 · 마탑 · 대장간은 돌, 겨울 풀밭은 눈 소리다.

### 합성으로 남은 것

맞는 CC0 음원을 구하면 파일로 바꾼다. `sound.js`의 `SYNTH`에 모여 있다.

| 이름 | 무엇 | 까닭 |
|---|---|---|
| `leap` · `drag` · `lift` | 물고기가 뛰고 끌리고 건져 올려질 때의 물소리 | 묶음에 물 튀는 소리가 없다. 거품 소리로 만들어 보니 물보라가 되지 않는다 |
| `hiss` | 담금질, 끓는 솥 | 김 새는 소리가 없다 |

## 5. 코드

| 부르는 법 | 하는 일 |
|---|---|
| `Sound.play(이름, { v, x, r })` | 효과음 하나. `v`는 세기 0~1(하프와 바이올린은 음높이 Hz), `x`는 나에게서 떨어진 칸(멀면 작고 좌우로 치우친다), `r`은 빠르기 |
| `Sound.music(곳, 밤)` | 그 곳의 곡으로 바꾼다. 어떤 곡인지는 `BGM` 표 하나가 정한다 |
| `Sound.frame(세계, 상태)` | `ui.js`가 장면마다 한 번 부른다. 발소리, 문, 동전, 음악 자리를 여기서 본다 |
| `Sound.set(음악, 효과음)` | 크기. 설정이 바뀔 때 부른다 |

- 휴대폰은 첫 터치 전에는 소리가 나지 않는다. 첫 입력에서 소리를 열고 효과음을 차례로 받아 둔다. 탭이 가려지면 멈춘다.
- 파일을 못 받으면 그 소리만 나지 않고 게임은 그대로 간다. 1분 뒤에 다시 받아 본다.
- 음악 기본 0.5, 효과음 기본 0.8. 예전 설정에서 소리를 꺼 둔 사람은 둘 다 0으로 옮긴다.
- `ui.js`의 `sfx()`는 휴대폰 떨림(`BUZZ`)만 더해 `Sound.play`로 넘긴다. 소리를 꺼도 떨림은 난다.
- 시험(`game/test.js`의 `sound`)은 부르는 이름마다 파일이 있는지, 하프와 바이올린이 부른 높이로 나는지, 곳마다 곡이 정해졌는지, 악보와 곡 표가 맞는지, 옛 설정이 옮겨지는지 본다.

## 6. 정할 것

1. ~~ElevenLabs Starter를 쓸지~~ → 정함: 쓰지 않는다. CC0 음원으로 만든다.
2. ~~주제 선율을 누가 쓸지~~ → 정함(2026-12-17): AI가 ABC로 쓰고 사용자가 들어 보고 고친다.
3. 20곡 가운데 무엇부터 Flow Music에 올릴지. 메인 화면, 탄드렐 마을, 밤, 싸움 넷이 먼저다.
4. 계절마다 곡을 바꿀지. 바꾸면 곡이 네 배가 된다. 지금은 바꾸지 않는다.
5. 없는 소리(물, 가축, 깔리는 소리)의 CC0 음원을 더 받을지. 하프와 바이올린은 2026-12-30에 받았다. 물소리는 OpenGameArt의 "6 short water splashes"와 "40 CC0 water / splash / slime SFX"를 골라 두었는데, 사이트가 자동 접속을 막아 사람이 받아야 한다.

## 출처

- [Flow Music 권리와 크레딧 (Mubert)](https://mubert.com/blog/google-flow-music-explained)
- [Flow Music 상업 이용 정리](https://jackrighteous.com/blogs/music-creation-process-guide/google-flow-music-rights-commercial-use-2026)
- [Flow Music 소리 파일 올리기](https://pasqualepillitteri.it/en/news/8251/google-flow-music-upload-your-beats-remix)
- [Lyria 3.5 공식 문서](https://ai.google.dev/gemini-api/docs/music-generation)
- [Lyria API 상업 이용 질문 (구글 개발자 포럼)](https://discuss.ai.google.dev/t/clarification-required-commercial-saas-application-using-lyria-api-generated-music-distribution-rights/197753)
- 효과음 묶음의 주소는 `game/audio/CREDITS.md`
- [YuE2 (GitHub)](https://github.com/multimodal-art-projection/YuE)
- [AudioGen 모델 카드](https://huggingface.co/spaces/Nymbo/MusicGen/raw/main/model_cards/AUDIOGEN_MODEL_CARD.md)
- [AI 음악과 저작권](https://once.app/blog/ai-music-copyright-what-you-can-release)
