"""자연물(나무·덤불) 격자 다듬기: 생성 때 도트가 굵게(2×2) 나와 캐릭터보다 거칠던 것을 1칸 = 1픽셀로 다시 그린다.
1) 잎 명암 번호를 봄 잎 색으로 칠한 컬러 그림 → 2) refine.py로 같은 격자 그대로 또렷하게 → 3) 잎 색을 다시 명암 번호로(계절 색이 먹게)
  python props_refine.py [이름…]   (기본: 참나무·사과나무·소나무·덤불 24장)
결과는 game/tex/props/ 의 같은 이름(크기·기준점 그대로), 원본은 tools/art_map/props_v1/ 에 둔다.
refine.py는 artboard/bld/refine.py (Gemini 이미지 모델, GEMINI_API_KEY 필요)
"""
import os
import shutil
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "..", "..", "game", "tex", "props")
KEEP = os.path.join(HERE, "props_v1")
WORK = os.path.join(HERE, "props_refine_work")
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "artboard", "bld"))
LEAF = ["#34482a", "#4e6630", "#6a8238", "#8a9e4a"]   # render.js LEAF4.봄
PINE = ["#1e3428", "#2a4a34", "#3a6040", "#4e7a4c"]   # render.js PINE4.봄
WHAT = {"oak": "a broadleaf tree with a round leafy canopy, seen in top-down 3/4 view", "apple": "an apple tree with a round leafy canopy and small red apples",
        "pine": "a tall conifer pine tree with layered branches", "bush": "a round leafy bush"}
rgb = lambda h: np.array([int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)])


def to_color(a, ramp):
    out = a.copy()
    leaf = a[..., 3] == 255
    R = np.stack([rgb(h) for h in ramp])
    out[leaf, :3] = R[np.clip(a[leaf, 0], 0, 3)]
    out[..., 3] = np.where(a[..., 3] > 0, 255, 0)
    return out, leaf


def back(c, ramp, leaf0):
    """다듬은 컬러 → 잎은 명암 번호(가장 가까운 잎 색, A 255), 그 밖은 원래 색(A 254)"""
    R = np.stack([rgb(h) for h in ramp]).astype(int)
    m = c[..., 3] > 0
    d = np.abs(c[..., None, :3].astype(int) - R[None, None]).sum(-1)
    near = d.min(-1)
    r, g, b = c[..., 0].astype(int), c[..., 1].astype(int), c[..., 2].astype(int)
    greenish = (g > r) & (g >= b) & (g - b > 8)
    leaf = m & ((near < 46) | greenish)
    out = c.copy(); out[..., 3] = np.where(m, 254, 0)
    out[leaf, 0] = d.argmin(-1)[leaf]; out[leaf, 1] = 0; out[leaf, 2] = 0; out[leaf, 3] = 255
    return out


if __name__ == "__main__":
    import refine as RF
    names = sys.argv[1:] or [f"{k}{i}" for k in ("oak", "apple", "pine", "bush") for i in range(6)]
    os.makedirs(KEEP, exist_ok=True); os.makedirs(WORK, exist_ok=True)
    for n in names:
        src = os.path.join(TEX, n + ".png")
        if not os.path.exists(os.path.join(KEEP, n + ".png")): shutil.copy(src, os.path.join(KEEP, n + ".png"))
        a = np.array(Image.open(os.path.join(KEEP, n + ".png")).convert("RGBA"))
        ramp = PINE if n.startswith("pine") else LEAF
        col, leaf0 = to_color(a, ramp)
        cp = os.path.join(WORK, n + ".png"); Image.fromarray(col, "RGBA").save(cp)
        dst = os.path.join(WORK, n + ".refined.png")
        if not os.path.exists(dst):
            RF.refine(cp, dst, WHAT[n.rstrip("0123456789")])
        if not os.path.exists(dst):
            print(n, "다듬기 실패: 원본 그대로"); continue
        c = np.array(Image.open(dst).convert("RGBA"))
        if c.shape != a.shape:
            print(n, "크기가 달라 버림", c.shape, a.shape); continue
        out = back(c, ramp, leaf0)
        Image.fromarray(out, "RGBA").save(os.path.join(WORK, n + ".final.png"))
        print(n, "잎 칸", int(leaf0.sum()), "→", int((out[..., 3] == 255).sum()), flush=True)


def refine_fine(src, dst, what, ref_rgba):
    """캐릭터 그림(1칸 도트)을 같은 배율로 함께 주고, 1칸짜리 잎 결로 다시 그리게 한다 (격자는 그대로)"""
    from google import genai
    from google.genai import types
    import refine as RF
    client = genai.Client()
    a = np.array(Image.open(src).convert("RGBA")); h, w = a.shape[:2]
    P, ar, ox, oy = RF.pad_to_aspect(a); GH, GW = P.shape[:2]; up = max(4, min(8, 1400 // GW))
    rgbi = np.where(P[..., 3:4] > 0, P[..., :3], RF.MAG).astype(np.uint8)
    bp = dst + ".base.png"; Image.fromarray(rgbi, "RGB").resize((GW * up, GH * up), Image.NEAREST).save(bp)
    r = ref_rgba; rr = np.where(r[..., 3:4] > 0, r[..., :3], RF.MAG).astype(np.uint8)
    rp = dst + ".ref.png"; Image.fromarray(rr, "RGB").resize((r.shape[1] * up, r.shape[0] * up), Image.NEAREST).save(rp)
    prompt = (f"The first image is pixel art of {what} on a {GW}x{GH} pixel grid, enlarged {up}x (every {up}x{up} block is one pixel), on a pure magenta #FF00FF background. "
              f"It is drawn with CHUNKY 2x2-pixel clumps, which looks coarse next to the game's characters. The second image is a game character at the SAME enlargement ({up}x): "
              "it uses SINGLE-pixel detail. Redraw the first image at EXACTLY the same grid, size, silhouette, layout and colors, but with SINGLE-pixel detail like the character: "
              "small leaf clusters with 1-pixel highlights and 1-pixel dark gaps, crisp 1-pixel outline, bark with 1-pixel grain. Do not add any objects, windows, doors, text or symbols. "
              "Light from the upper left, no anti-aliasing, no gradients, no blur. Keep the background pure flat magenta #FF00FF. Output only the redrawn first image.")
    for attempt in range(3):
        try:
            resp = client.models.generate_content(model="gemini-3.1-flash-image", contents=[types.Part.from_bytes(data=open(bp, "rb").read(), mime_type="image/png"),
                                                  types.Part.from_bytes(data=open(rp, "rb").read(), mime_type="image/png"), prompt],
                                                  config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio=ar)))
            for pt in resp.candidates[0].content.parts:
                if pt.inline_data and pt.inline_data.data:
                    open(dst + ".raw.png", "wb").write(pt.inline_data.data)
                    im = np.array(Image.open(dst + ".raw.png").convert("RGB"))
                    out = RF.snap(im, GW, GH)[oy:oy + h, ox:ox + w]
                    Image.fromarray(out, "RGBA").save(dst); return True
        except Exception as ex:  # noqa: BLE001
            print("retry", str(ex)[:160])
    return False


def coarse(a):
    a = a.astype(int); best = 0
    for ox in (0, 1):
        for oy in (0, 1):
            b = a[oy:, ox:]; hh, ww = (b.shape[0] // 2) * 2, (b.shape[1] // 2) * 2; b = b[:hh, :ww]
            upb = b[::2, ::2].repeat(2, 0).repeat(2, 1); m = b[..., 3] > 0
            best = max(best, (np.abs(upb - b).sum(-1) < 12)[m].mean())
    return best


def back_rank(c, a0):
    """다듬은 컬러 → 잎 명암 번호: 원래 그림의 명암 비율(0~3 칸 수)을 지켜 밝기 순서대로 나눈다. 잎은 초록빛 칸, 그 밖은 원래 색(A 254)"""
    m = c[..., 3] > 0
    r, g, b = c[..., 0].astype(int), c[..., 1].astype(int), c[..., 2].astype(int)
    leaf = m & (g > r) & (g >= b - 4) & (g > 40)
    out = c.copy(); out[..., 3] = np.where(m, 254, 0)
    if leaf.any():
        L = (c[..., :3].astype(float) @ np.array([0.3, 0.59, 0.11]))[leaf]
        lv0 = a0[a0[..., 3] == 255, 0]
        frac = np.cumsum([np.mean(lv0 == k) for k in range(4)])[:3] if len(lv0) else np.array([0.15, 0.45, 0.8])
        cuts = np.quantile(L, frac)
        lv = np.searchsorted(cuts, L, side="right")
        out[leaf, 0] = lv; out[leaf, 1] = 0; out[leaf, 2] = 0; out[leaf, 3] = 255
    return out


def run_fine(names, ref):
    for n in names:
        a = np.array(Image.open(os.path.join(KEEP, n + ".png")).convert("RGBA"))
        ramp = PINE if n.startswith("pine") else LEAF
        col, _ = to_color(a, ramp)
        cp = os.path.join(WORK, n + ".png"); Image.fromarray(col, "RGBA").save(cp)
        dst = os.path.join(WORK, n + ".fine.png")
        if not os.path.exists(dst) and not refine_fine(cp, dst, WHAT[n.rstrip("0123456789")], ref):
            print(n, "실패"); continue
        c = np.array(Image.open(dst).convert("RGBA"))
        if c.shape != a.shape: print(n, "크기 다름"); continue
        out = back_rank(c, a)
        Image.fromarray(out, "RGBA").save(os.path.join(WORK, n + ".fine_final.png"))
        print(n, "2x2 %.2f → %.2f" % (coarse(col), coarse(c)), flush=True)
