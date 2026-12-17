# 소리 · 음악

2026-12-08. 시안이다. 고르면 짓는다.

배경음악은 직접 쓴 주제 선율을 Flow Music에 올려 Cover로 만든다. 효과음은 ElevenLabs로 만든다. 브라우저에서 소리를 합성하지 않는다. 코드는 파일을 틀 때 음높이와 크기를 조금 흔드는 데만 쓴다.

## 1. 지금

- 소리는 `ui.js`의 `sfx()` 하나다. WebAudio로 합성한 휘두름(`whoosh`)과 맞음(`small`·`medium`·`large`) 두 가지다. 임시 소리이고 품질이 낮다.
- 배경음악은 없다.
- 설정의 소리는 켜고 끄기 하나다(`settings.sound`). 음악과 효과음을 따로 조절하지 못한다.
- MOSS-SoundEffect v2로 효과음을 만들어 봤지만 품질이 모자라 쓰지 않았다(2026-12-04, ROADMAP).

## 2. 도구와 권리

| 쓸 곳 | 도구 | 권리 | 쓰지 않는 까닭 |
|---|---|---|---|
| 배경음악 | Flow Music (Google AI Pro에 든 Flow Music Plus) | 유료 요금제에 상업 이용 권리가 있다. 구글은 만든 곡의 소유권을 주장하지 않는다 | |
| 효과음 | ElevenLabs 효과음 (Starter 이상) | 유료 요금제로 만든 소리는 게임에 넣어 팔아도 된다 | |
| 선율 악보 | 직접 쓴다 (ABC 악보) | 우리 것이다 | |
| | Lyria (Gemini API) | 음악에 대한 상업 허가가 따로 적혀 있지 않다 | Flow Music이 안에서 Lyria 3.5를 쓰니 따로 부를 까닭이 없다 |
| | YuE2 | 가중치가 CC BY-NC 4.0 (상업 금지) | |
| | AudioGen | 가중치가 CC BY-NC 4.0 (상업 금지) | |

지킬 것:

- **구독 중에 만든 것만 쓴다.** 해지한 뒤 만든 것은 권리가 보장되지 않는다.
- 만든 날, 요금제, 넣은 글(프롬프트)과 올린 파일을 `game/audio/CREDITS.md`에 한 줄씩 남긴다. 나중에 권리를 따질 때 근거가 된다.
- AI만 만든 소리는 저작권 보호가 약하다. 남이 같은 소리를 써도 막기 어렵다. 선율을 직접 써서 올리면 사람이 만든 부분이 생긴다.
- 내기 전에 각 서비스 계정에 뜨는 약관을 한 번 더 본다. 이 표는 2026-12-08에 찾아본 해설 글을 보고 정리한 것이다.

## 3. 배경음악

### 만드는 법

1. **주제 선율을 쓴다.** 8마디 ABC 악보 하나. `audio/src/<이름>.abc`.
2. **소리로 뽑는다.** ABC → MIDI → wav. `python3 tools/audio/abc_render.py audio/src/<이름>.abc`(abc2midi + fluidsynth, 무료 GM 사운드폰트). 성부(`V:`)마다 `%%MIDI program 플루트`처럼 악기를 적는다(번호도 된다, 적지 않으면 피아노). 타악기 성부는 `%%MIDI channel 10` 아래에 `K:C`를 둔다. 선율만 올릴지 반주까지 올릴지는 Cover 결과를 들어 보고 고른다.
3. **Flow Music에 올린다.** 반주만 있는 파일 올리기 → Cover. 분위기는 글로 적는다(악기, 빠르기, 마을 느낌). 같은 선율로 두세 번 뽑아 선율이 남은 것을 고른다.
4. **반복되게 자른다.** `python3 tools/audio/loop_cut.py <받은 파일> game/audio/bgm/<이름>.mp3 --bpm 96 --bars 32`. 마디 수로 길이를 정하고, 자른 곳 뒤 2초를 처음과 겹쳐 흐리게 잇고, 크기를 -16 LUFS에 맞춘다. 앞에 군소리가 있으면 `--start`로 건너뛴다.
5. **넣는다.** `game/audio/bgm/<이름>.mp3`, 96kbps, 한 곡 1분 30초~2분 30초.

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

처음 넣을 것은 메인 화면, 탄드렐 마을, 밤, 싸움 넷이다. 나머지는 이 넷이 자리를 잡은 뒤 더한다.

### 탄드렐 주제와 처음 넷 (2026-12-17)

탄드렐 주제는 D장조 8마디다. 첫 마디에 낮은 D에서 높은 d로 한 번에 뛰어오른다(실 한 가닥이 걸리는 모양). 3마디의 내린 7음(=c)이 옛 민요 느낌을 낸다. 네 곡 모두 16마디(주제 두 번)라 `loop_cut.py --bars 16`으로 자른다.

| 파일 | 빠르기 | 악기 | 짜임 | Flow Music에 적을 글 |
|---|---|---|---|---|
| `audio/src/title.abc` | 72 | 첼로 · 현악 · 하프 | 첼로가 주제를 낮게, 두 번째에 현악이 높게 받는다. 하프가 내내 펼친다 | `slow orchestral fantasy overture, warm strings, solo cello, harp arpeggios, storybook, hopeful, 72 BPM, instrumental` |
| `audio/src/tandrel_town.abc` | 112 | 피리 · 류트 · 탬버린 · 북 | 피리가 주제, 류트가 펼침화음 | `medieval fantasy village market, lute, recorder, tambourine, frame drum, cheerful, folk, 112 BPM, instrumental` |
| `audio/src/tandrel_night.abc` | 112 | 플루트 · 류트 | 마을 곡과 빠르기 · 길이 · 화음 자리가 같다. 류트는 반 마디에 한 번, 플루트는 앞 8마디만 | `quiet medieval village at night, soft flute, sparse plucked lute, calm, gentle, 112 BPM, instrumental` |
| `audio/src/battle.abc` | 152 | 현악 · 금관 · 첼로 · 팀파니 · 북 | 같은 주제를 D단조로. 첼로가 8분음으로 몰고 두 번째에 금관이 더해진다 | `fast fantasy battle, driving strings, brass, timpani, war drums, tense, heroic, 152 BPM, instrumental` |

Flow Music에 올리고 나서 빠르기가 바뀌었으면 `loop_cut.py`의 `--bpm`을 바뀐 빠르기로 준다. 밤 판은 마을 곡과 같은 빠르기로 나와야 같은 자리에서 넘어간다.

### 트는 법

- 곳이 바뀌면 1초 동안 겹쳐 바꾼다. 같은 곡이면 끊지 않는다.
- 밤 판은 그 마을 곡과 길이를 맞춰 해가 지면 같은 자리에서 넘어간다.
- 대화 창이 열리면 음악을 조금 줄인다.
- 곡은 그 곳에 들어갈 때 받는다. 처음에 다 받지 않는다.
- mp3는 앞뒤에 빈 소리가 조금 붙는다(약 0.03초). `<audio loop>`로 틀면 이음매에 틈이 난다. WebAudio로 풀어 `loopStart`·`loopEnd`를 곡 길이(마디 수 × 박)에 맞춰 튼다.

## 4. 효과음

### 만드는 법

1. ElevenLabs에 넣을 글은 영어로 짧게 쓴다. 재질, 동작, 길이를 적는다. 예: `short wooden axe chop into log, single hit, dry, close`.
2. 소리 하나에 **두세 벌**을 만든다. 같은 소리가 되풀이되면 금방 거슬린다.
3. 앞뒤 빈 곳을 자르고 크기를 맞춘다. `tools/audio/sfx_trim.py`.
4. `game/audio/sfx/<이름>_<번호>.mp3`, 한 벌 30KB 안.
5. 틀 때 벌을 번갈아 고르고 음높이를 ±5%, 크기를 ±10% 흔든다.

### 소리 목록

| 묶음 | 소리 |
|---|---|
| 걷기 | 풀 · 흙길 · 돌길 · 나무 다리 · 물 얕은 곳 발소리 |
| 일 | 괭이질 · 씨 뿌리기 · 물 주기 · 거두기 · 도끼질 · 곡괭이질 · 낚싯줄 던지기 · 물고기 낚음 · 망치질 · 냄비 끓음 · 베틀 |
| 살림 | 문 열기 · 닫기 · 줍기 · 동전 · 사고팔기 · 물 긷기 |
| 싸움 | 휘두름 · 맞음(약 · 중 · 강) · 굴러 피하기 · 막기 · 쓰러짐 · 마법 여섯 원소(불 · 물 · 바람 · 땅 · 빛 · 어둠) 시전과 맞음 |
| 가축 | 닭 · 소 · 양 · 돼지 울음, 젖 짜기, 털 깎기 |
| 창 | 창 열기 · 닫기 · 책장 넘김 · 봉투 · 단추 · 안 됨 |
| 깔리는 소리 | 낮 마을 · 밤 풀벌레 · 숲 · 냇물 · 비 · 장날 사람 소리 |

깔리는 소리는 효과음과 같은 도구로 10~20초씩 만들고 반복되게 자른다.

처음 넣을 것은 지금 합성으로 내는 휘두름 · 맞음 셋, 그리고 발소리(풀 · 돌), 도끼질, 동전, 창 열기 · 닫기다. 들어 보고 품질이 되면 나머지를 만든다.

### 예상 비용

ElevenLabs는 길이에 따라 크레딧을 쓴다. 소리 70개 × 세 벌 × 1.5초에 다시 뽑기를 더하면 Starter 한 달 크레딧 안팎이다. 실제 단가는 계정 화면에서 보고 이 줄을 고친다.

## 5. 코드

- `sfx()`의 합성을 지우고 파일을 받아 두었다가 트는 `play(이름)`으로 바꾼다.
- 음악은 `music(곳)` 하나로 곳 이름만 넘긴다. 어떤 곡을 틀지는 표 하나(`BGM`)가 정한다.
- 휴대폰은 첫 터치 전에는 소리가 나지 않는다. 첫 터치에서 소리를 연다.
- 설정에 음악 크기, 효과음 크기를 따로 둔다. 기본은 음악 0.5, 효과음 0.8. 예전 `settings.sound` 0은 둘 다 0으로 옮긴다.
- 시험(`game/test.js`)은 소리 파일이 있는지, 곳마다 곡이 정해졌는지만 본다.

## 6. 정할 것

1. ~~ElevenLabs Starter를 쓸지~~ → 정함(2026-12-08): 처음에는 무료로 품질만 들어 본다. 무료로 만든 소리는 상업 이용 권리가 없어서 게임에 넣지 않는다. 유료로 바꾼 뒤에 다시 만든 것만 넣는다(유료 기간에 만든 소리만 권리가 있다).
2. ~~주제 선율을 누가 쓸지~~ → 정함(2026-12-17): AI가 ABC로 쓰고 사용자가 들어 보고 고친다.
3. 처음 넷(메인 화면 · 탄드렐 마을 · 밤 · 싸움)으로 시작해도 될지.
4. 계절마다 곡을 바꿀지. 바꾸면 곡이 네 배가 된다. 이 시안은 바꾸지 않는다.

## 출처

- [Flow Music 권리와 크레딧 (Mubert)](https://mubert.com/blog/google-flow-music-explained)
- [Flow Music 상업 이용 정리](https://jackrighteous.com/blogs/music-creation-process-guide/google-flow-music-rights-commercial-use-2026)
- [Flow Music 소리 파일 올리기](https://pasqualepillitteri.it/en/news/8251/google-flow-music-upload-your-beats-remix)
- [Lyria 3.5 공식 문서](https://ai.google.dev/gemini-api/docs/music-generation)
- [Lyria API 상업 이용 질문 (구글 개발자 포럼)](https://discuss.ai.google.dev/t/clarification-required-commercial-saas-application-using-lyria-api-generated-music-distribution-rights/197753)
- [ElevenLabs 게임 개발용 라이선스](https://respawnstack.com/tools/elevenlabs)
- [YuE2 (GitHub)](https://github.com/multimodal-art-projection/YuE)
- [AudioGen 모델 카드](https://huggingface.co/spaces/Nymbo/MusicGen/raw/main/model_cards/AUDIOGEN_MODEL_CARD.md)
- [AI 음악과 저작권](https://once.app/blog/ai-music-copyright-what-you-can-release)
