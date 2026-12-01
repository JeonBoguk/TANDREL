"""얼굴 시트: 민머리 마네킹 여섯에 나이·성별이 다른 얼굴을 그린다 (방향마다 한 장). parts.py의 gen과 같은 방식"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parts as Q
from PIL import Image

def gen(views):
    from google import genai
    from google.genai import types
    client = genai.Client()
    style = open(os.path.join(Q.HERE, "..", "B_cast.png"), "rb").read()
    for view in views:
        Q.sheet_base(view).save(os.path.join(Q.HERE, f"base_{view}.png"))
        base = open(os.path.join(Q.HERE, f"base_{view}.png"), "rb").read()
        path = os.path.join(Q.HERE, "raw", f"face_{view}.png")
        if os.path.exists(path):
            print(view, "skip"); continue
        items = Q.SHEETS_FACE[0]
        lst = "; ".join(f"{k + 1}) {Q.ITEMS[x][1]}" for k, x in enumerate(items))
        contents = [types.Part.from_bytes(data=base, mime_type="image/png"), types.Part.from_bytes(data=style, mime_type="image/png")]
        ref = ""
        if view != "down":
            contents.append(types.Part.from_bytes(data=open(os.path.join(Q.HERE, "raw", "face_down.png"), "rb").read(), mime_type="image/png"))
            ref = f" Each face must be the SAME person as in the same grid position of the third image, only seen {Q.VIEW_WORD[view]}." + (Q.STRICT if view == "right" else "")
        prompt = (f"The first image is a sheet of six identical bald pixel-art character mannequins {Q.VIEW_WORD[view]} in a 3x2 grid on a 150x112 pixel grid, enlarged 8x (every 8x8 block is one pixel), on a pure magenta #FF00FF background. "
                  f"Redraw ONLY the head of each mannequin (numbered left to right, top row then bottom row) as a well-drawn bald head with this face: {lst}.{ref} "
                  "Keep every head bald (no hair, no beard), the same head size, outline and position, and the same light skin tone; keep the body, clothes and pose EXACTLY the same. "
                  + ("Draw a natural profile facing right: forehead, a small nose, lips and chin in a smooth line. " if view == "right" else "Every face looks straight at the viewer (front view, both eyes visible, symmetric). ")
                  + "Do not add any numbers, letters or labels. Keep exactly six characters in the same 3x2 grid. "
                  "Keep the same pixel grid: every block stays a solid 8x8 square, no anti-aliasing, no gradients, dark outline. Keep the background pure flat magenta #FF00FF. "
                  "Match the pixel-art rendering style of the second image. Output only the edited sheet.")
        contents.append(prompt)
        t0, ok = time.time(), False
        for attempt in range(3):
            try:
                r = client.models.generate_content(model=Q.MODEL, contents=contents, config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="4:3")))
                for pt in r.candidates[0].content.parts:
                    if pt.inline_data and pt.inline_data.data:
                        open(path, "wb").write(pt.inline_data.data); ok = True; break
                if ok: break
            except Exception as ex:
                print(view, "retry", str(ex)[:160])
        print(view, "ok" if ok else "FAILED", f"{time.time() - t0:.0f}s", flush=True)

if __name__ == "__main__":
    gen(sys.argv[1:] or ["down", "right"])  # 뒤에서는 얼굴이 보이지 않는다: 뒤통수는 마네킹 그대로
