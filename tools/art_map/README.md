# 바닥 재질 만들기

game/tex/*.png (풀·흙·돌길·밭·모래·물·황무지)를 만든 스크립트. 작업 폴더(artboard/map)에서 돌렸던 것을 그대로 옮겨 두었다.

1. `python tex_gen.py gen [이름…]`: 단색 기준 그림(128×128칸, 8배)을 주고 Gemini(gemini-3.1-flash-image)가 이음매 없는 재질로 다시 칠한다. 참고 그림은 docs/art-direction/B_scene.png.
2. `python tex_gen.py cut [이름…]`: 실제 칸 크기(4 또는 8px)를 재서 떼어 내고(128 또는 256칸), 가장자리를 반 칸 밀어 둔 그림과 디더로 섞어 이음매를 없앤다.
3. `python recolor.py`: 참고 그림(B 시안) 색으로 차분하게 다시 칠한다. 재질마다 네 색(아주 어두움·그늘·바탕·밝음)만 쓰고, 가운데 밝기를 바탕으로 삼아 크게 다른 색만 그늘·밝음으로 (참고 그림의 풀은 거의 한 색). 돌길은 색 무리를 밝기 순서대로 틈·그늘·바탕·바탕·밝음. 풀은 단계 번호(0~3)로 저장해 게임이 계절 색(render.js GRASS32)으로 칠한다.

경로(../pilot, ../B_scene.png, ../../tandrel/game/tex)는 작업 폴더 기준이라 옮겨 쓰려면 고쳐야 한다.
4. `python stones.py`: 돌길 무늬에서 돌 하나하나를 찾아 칸마다 돌 중심까지의 거리를 적은 pave_ctr.png를 만든다. 게임은 중심이 길 안인 돌만 통째로 그린다(잡음 경계로 오리면 가장자리 돌이 반쪽이 된다).
5. `python props_gen.py gen | cut`: 나무·사과나무·소나무·덤불·바위·그루터기를 종류마다 여섯씩 Gemini로 그리고(마젠타 배경 3×2), 목표 키에 맞춘 칸으로 떼어 game/tex/props/에 둔다. 잎은 명암 번호로 저장해 게임이 계절 색(render.js LEAF4·PINE4)으로 칠한다.
6. 건물 벽·지붕: `python tex_gen.py gen w_plank w_plaster w_stone w_log w_brick r_tile r_slate r_thatch` → `cut` → `BLD=1 python recolor.py`. 명암 번호로 game/tex/bld/에 두고, 게임은 목수 공사로 고른 재질 색(ART.MAT)으로 칠해 건물을 두 배 해상도로 다시 그린다(render.js hiBuilding, 벽·지붕 자리는 art/house16.js building()의 mat).
