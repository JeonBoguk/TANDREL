"""건물 통 그림: 종류마다 Gemini로 (참고 그림 B 시안의 반목조 마을 집 그림체), 마젠타 배경.
  python bld_gen.py gen [이름…] | cut
지붕 색은 게임의 종류별 지붕 색에 맞춰 그리게 한다(지붕 칸을 색으로 골라 명암 번호로 바꿔, 목수가 고른 지붕 색으로 칠하려고).
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
COMMON = ("for a cozy top-down fantasy village life-sim game, drawn exactly in the same straight-on front view as the SECOND image (a guild hall): "
          "the front wall is perfectly horizontal and parallel to the bottom of the image, NOT isometric, NOT rotated, NOT diagonal, no side walls visible, "
          "the roof is seen from slightly above with a front-facing gable in the middle and roof slopes to the left and right, "
          "timber-framed walls, a low stone foundation, one wooden front door in the MIDDLE of the front wall at ground level, small windows with wooden frames. "
          "Pixel art with RICH, DEEP, SATURATED colors and strong shading exactly like the trees in the THIRD image (deep greens, warm browns, dark shadows, not pale, not washed out), soft dark brown outline, light from the upper left, crisp square pixels. "
          "One single building only, centered, filling most of the image width, standing on nothing. Pure flat magenta #FF00FF background everywhere, no ground, no shadow, no grass, no people, no text.")
BLD = {
    "house_a": ("a small cottage with cream plaster walls between dark timber beams and a RED clay tile roof, a small chimney, flower boxes under the windows", "4:3"),
    "house_b": ("a small cottage with wooden plank walls and a RED clay tile roof, a small chimney, shutters on the windows", "4:3"),
    "inn": ("a two-storey village inn with cream plaster walls and dark timber frame, a RED clay tile roof with a small round gable window, a chimney", "4:3"),
    "tavern": ("a wide village tavern with cream plaster walls, dark timber frame with diagonal braces, a TEAL-GREEN tile roof, a round gable window, a chimney, a hanging sign with a beer mug", "16:9"),
    "forge": ("a blacksmith's forge with grey stone walls and a DARK BLUE-GREY slate roof, a big stone chimney with smoke, a hanging sign with an anvil", "4:3"),
    "temple": ("a small village temple with pale plaster walls, tall arched windows, a BLUE tile roof with a small bell turret on top and a golden symbol", "4:3"),
    "guild": ("a guard and adventurers' guild hall with log walls and a GREEN tile roof, a round gable window, a banner", "4:3"),
    "market": ("a market hall with wooden plank walls, a wide open front with a striped awning over a stall counter, a GOLDEN-YELLOW tile roof, crates and baskets of bread", "16:9"),
}


def gen(names):
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(HERE, "..", "B_scene.png"), "rb").read()
    view = open(os.path.join(HERE, "raw_v1", "guild.png"), "rb").read()    # 시점 기준: 정면으로 나온 길드
    trees = open(os.path.join(HERE, "..", "props", "raw", "oak.png"), "rb").read()   # 색 기준: 나무 (건물이 옅어 따로 놀았다)
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    for name in names:
        path = os.path.join(HERE, "raw", f"{name}.png")
        if os.path.exists(path):
            print(name, "skip"); continue
        desc, ar = BLD[name]
        prompt = f"The first image is a pixel-style reference only (ignore its diagonal angle). The second image shows the required straight-on front view. The third image shows the required color richness and contrast. Draw {desc}, {COMMON} Output only the image."
        t0, ok = time.time(), False
        for attempt in range(3):
            try:
                r = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=style, mime_type="image/png"), types.Part.from_bytes(data=view, mime_type="image/png"), types.Part.from_bytes(data=trees, mime_type="image/png"), prompt],
                                                   config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
                for pt in r.candidates[0].content.parts:
                    if pt.inline_data and pt.inline_data.data:
                        open(path, "wb").write(pt.inline_data.data); ok = True; break
                if ok:
                    break
            except Exception as ex:  # noqa: BLE001
                print(name, "retry", str(ex)[:160])
        print(name, "ok" if ok else "FAILED", f"{time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    gen(sys.argv[2:] or list(BLD))
