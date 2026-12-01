# 바닥 재질 만들기

game/tex/*.png (풀·흙·돌길·밭·모래·물·황무지)를 만든 스크립트. 작업 폴더(artboard/map)에서 돌렸던 것을 그대로 옮겨 두었다.

1. `python tex_gen.py gen [이름…]`: 단색 기준 그림(128×128칸, 8배)을 주고 Gemini(gemini-3.1-flash-image)가 이음매 없는 재질로 다시 칠한다. 참고 그림은 docs/art-direction/B_scene.png.
2. `python tex_gen.py cut [이름…]`: 실제 칸 크기(4 또는 8px)를 재서 떼어 내고(128 또는 256칸), 가장자리를 반 칸 밀어 둔 그림과 디더로 섞어 이음매를 없앤다.
3. `python recolor.py`: 참고 그림 색으로 다시 칠한다. 원본 색을 몇 무리로 묶어 무리마다 한 단계. 명암 차가 큰 재질(돌길·밭·모래·황무지)은 밝기 순서대로, 거의 단색인 재질(흙·물·풀)은 가운데 밝기에서 떨어진 만큼. 풀은 명암 번호로 저장해 게임이 계절 단계(render.js GRASS32)로 칠한다.

경로(../pilot, ../B_scene.png, ../../tandrel/game/tex)는 작업 폴더 기준이라 옮겨 쓰려면 고쳐야 한다.
