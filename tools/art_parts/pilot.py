"""조각 파일럿: 마네킹에 Gemini로 조각 하나씩 입히고 → 배경 떼기 → 42×56 격자 맞추기 → 마네킹과 맞추기 → 조각만 떼기 → 합치기.
PerfectPixel의 기법(색 성분으로 배경 떼기, 칸마다 최빈색, 공통 팔레트, 위치 맞추기)을 이 용도에 맞게 다시 구현했다.

  python pilot.py prep            마네킹 확대 그림(base_up.png)
  python pilot.py gen robe hat …  조각 생성 (raw/<조각>.png, 이미 있으면 건너뜀)
  python pilot.py build           조각 떼기 + 합치기 + 비교 그림
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GW, GH, UP = 42, 56, 16          # 격자 42×56 (3:4), 생성용으로 16배
MAG = np.array([255, 0, 255])


def load_rgba(name, w=40, h=56):
    a = np.frombuffer(open(os.path.join(HERE, name), "rb").read(), dtype=np.uint8).reshape(h, w, 4)
    out = np.zeros((GH, GW, 4), np.uint8)
    out[:, 1:41] = a                                 # 40 → 42 (양옆 한 칸)
    return out


def base_rgba():
    return load_rgba("base.rgba")


def to_magenta(rgba):
    rgb = np.where(rgba[..., 3:4] > 0, rgba[..., :3], MAG).astype(np.uint8)
    return Image.fromarray(rgb, "RGB")


def prep():
    im = to_magenta(base_rgba()).resize((GW * UP, GH * UP), Image.NEAREST)
    im.save(os.path.join(HERE, "base_up.png"))
    print("base_up.png", im.size)


PARTS = {
    "robe": "a long crimson wizard robe with ornate gold trim along the hem, the front opening and the cuffs, wide sleeves, a dark sash at the waist. The robe covers the torso, arms down to the wrists and the legs down to just above the boots",
    "hat": "a tall crimson pointed wizard hat with a wide floppy brim and a gold band, sitting on the head; the tip bends slightly to the right",
    "beard": "a long flowing white beard and moustache that falls from the chin down to the middle of the chest, with soft grey shading",
    "staff": "a gnarled wooden staff held upright in the character's right hand (the hand on the left side of the image); the staff is taller than the character and has a glowing pale-blue crystal at the top",
}


def gen(names):
    from google import genai
    from google.genai import types
    client = genai.Client()
    base = open(os.path.join(HERE, "base_up.png"), "rb").read()
    style = open(os.path.join(HERE, "..", "B_cast.png"), "rb").read()
    os.makedirs(os.path.join(HERE, "raw"), exist_ok=True)
    for name in names:
        path = os.path.join(HERE, "raw", name + ".png")
        if os.path.exists(path):
            print(name, "skip"); continue
        prompt = (
            "The first image is a pixel-art character mannequin on a 42x56 pixel grid, enlarged 16x (every 16x16 block is one pixel), on a pure magenta #FF00FF background. "
            f"Edit it: dress the character in {PARTS[name]}. "
            "Keep EXACTLY the same pose, size, position, head, face and feet. Keep the same pixel grid: every block stays a solid 16x16 square, no anti-aliasing, no gradients, dark outline around new shapes. "
            "Do not add anything else (no other clothes, hats, hair, items, shadows or ground). Keep the background pure flat magenta #FF00FF. "
            "Match the pixel-art rendering style of the second image (light from the upper left, three tones per material). Output only the edited character image."
        )
        ok = False
        for attempt in range(3):
            try:
                r = client.models.generate_content(
                    model="gemini-nano-banana-3",
                    contents=[types.Part.from_bytes(data=base, mime_type="image/png"), types.Part.from_bytes(data=style, mime_type="image/png"), prompt],
                    config=types.GenerateContentConfig(response_modalities=["IMAGE"], image_config=types.ImageConfig(aspect_ratio="3:4")),
                )
                for part in r.candidates[0].content.parts:
                    if part.inline_data and part.inline_data.data:
                        open(path, "wb").write(part.inline_data.data); ok = True; break
                if ok:
                    break
            except Exception as ex:  # noqa: BLE001
                print(name, "retry", str(ex)[:120])
        print(name, "ok" if ok else "FAILED", flush=True)


# ------------------------------------------------------------ 떼기·맞추기
def cbcr(rgb):
    r, g, b = rgb[..., 0].astype(float), rgb[..., 1].astype(float), rgb[..., 2].astype(float)
    return np.stack([-0.1687 * r - 0.3313 * g + 0.5 * b, 0.5 * r - 0.4187 * g - 0.0813 * b], -1)


def grid_centers(im, axis, n, nominal):
    """한 방향의 격자: 색이 바뀌는 경계가 가장 잘 겹치는 간격(가정값 ±6%)과 시작점을 찾아, n개 칸의 가운데 좌표를 돌려준다"""
    g = im.astype(np.int32).sum(-1)
    edge = (np.abs(np.diff(g, axis=axis)).sum(axis=1 - axis)).astype(float)   # 경계 세기 (길이 L-1)
    L = len(edge)
    best = (-1, nominal, 0.0)
    for p in np.arange(nominal * 0.94, nominal * 1.06, 0.01):
        for ph in np.arange(0, p, 0.25):
            pos = np.round(ph + np.arange(0, (L - ph) / p) * p).astype(int) - 1
            pos = pos[(pos >= 0) & (pos < L)]
            if len(pos) < n // 2:
                continue
            sc = edge[pos].mean()
            if sc > best[0]:
                best = (sc, p, ph)
    _, p, ph = best
    first = ph - p if ph > p / 2 else ph                    # 0 근처에서 시작하는 첫 칸의 왼쪽 경계
    total = n * p
    off = first + max(0.0, (len(edge) + 1 - total - first) / 2) if first < 0 else first
    return [off + (i + 0.5) * p for i in range(n)]


def snap(path):
    """생성 그림 → 42×56 RGBA.
    1) 칸마다 가운데 부분의 최빈색 (가짜 도트 → 진짜 도트)
    2) 배경색은 네 귀퉁이 칸의 최빈색으로 정한다 (마젠타를 지키지 않을 때가 있다)
    3) 배경은 가장자리에서 이어진 '배경색에 가까운 칸'만 지운다 (외곽선 안쪽의 같은 색은 남는다)"""
    im = np.array(Image.open(path).convert("RGB"))
    H, W = im.shape[:2]
    # 생성 그림의 실제 격자를 잰다 (간격·시작점이 가정과 조금씩 다르다: 작은 눈·입이 칸 경계에 걸려 뭉개지지 않게)
    xs = grid_centers(im, 1, GW, W / GW)
    ys = grid_centers(im, 0, GH, H / GH)
    cells = np.zeros((GH, GW, 3), np.int32)
    for j in range(GH):
        for i in range(GW):
            cx, cy, r = xs[i], ys[j], max(1, int(W / GW * 0.25))
            px = im[max(0, int(cy) - r):int(cy) + r + 1, max(0, int(cx) - r):int(cx) + r + 1].reshape(-1, 3) // 8 * 8 + 4   # 칸 가운데의 최빈색
            cols, cnt = np.unique(px, axis=0, return_counts=True)
            c = cols[cnt.argmax()]
            # 가는 선 살리기: 칸 안에 훨씬 어두운 색(눈·눈썹·입·주름·외곽선)이 넉넉히(22% 이상) 있으면 그 색을 쓴다
            lum = cols @ np.array([0.3, 0.59, 0.11])
            dark = lum < lum[cnt.argmax()] - 55
            if dark.any() and cnt[dark].sum() >= 0.22 * cnt.sum():
                c = cols[dark][cnt[dark].argmax()]
            cells[j, i] = c
    corners = np.concatenate([cells[:3, :3].reshape(-1, 3), cells[:3, -3:].reshape(-1, 3), cells[-3:, :3].reshape(-1, 3), cells[-3:, -3:].reshape(-1, 3)])
    cols, cnt = np.unique(corners, axis=0, return_counts=True)
    key = cols[cnt.argmax()]
    near = np.abs(cells - key).sum(-1) < 60
    bg = np.zeros((GH, GW), bool)
    stack = [(j, i) for j in range(GH) for i in (0, GW - 1)] + [(j, i) for i in range(GW) for j in (0, GH - 1)]
    while stack:
        j, i = stack.pop()
        if j < 0 or i < 0 or j >= GH or i >= GW or bg[j, i] or not near[j, i]:
            continue
        bg[j, i] = True
        stack += [(j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)]
    bg |= np.abs(cells - MAG).sum(-1) < 170  # 갇힌 배경 주머니(지팡이와 머리 사이 등): 마젠타는 조각에 쓰이지 않는 색이다
    # 가장자리 번짐: 배경에 닿은 칸 가운데 마젠타 빛이 도는 칸(빨강·파랑이 높고 초록이 낮다)도 배경으로. 두 번 벗긴다
    r, g, b = cells[..., 0], cells[..., 1], cells[..., 2]
    tint = (r > 110) & (b > 80) & (g < np.minimum(r, b) * 0.62)
    for _ in range(2):
        edge = np.zeros_like(bg)
        edge[1:] |= bg[:-1]; edge[:-1] |= bg[1:]; edge[:, 1:] |= bg[:, :-1]; edge[:, :-1] |= bg[:, 1:]
        bg |= edge & tint
    dark_tint = (g < np.minimum(r, b) * 0.62) & (np.maximum(r, b) <= 110) & (np.maximum(r, b) > 45) & ~bg   # 마젠타가 섞인 짙은 외곽선 → 잉크
    cells[dark_tint] = (42, 34, 38)
    out = np.zeros((GH, GW, 4), np.uint8)
    out[..., :3] = cells.clip(0, 255); out[..., 3] = np.where(bg, 0, 255)
    return out


def shift(a, dx, dy):
    o = np.zeros_like(a)
    ys, yd = (slice(max(0, -dy), GH - max(0, dy)), slice(max(0, dy), GH - max(0, -dy)))
    xs, xd = (slice(max(0, -dx), GW - max(0, dx)), slice(max(0, dx), GW - max(0, -dx)))
    o[yd, xd] = a[ys, xs]
    return o


def align(g, base, rows):
    """조각이 건드리지 않는 줄(rows)에서 마네킹과 가장 잘 겹치도록 옮긴다"""
    bm = base[..., 3] > 0
    best = (-1, 0, 0)
    for dy in range(-4, 5):
        for dx in range(-8, 9):  # 긴 것을 들면 Gemini가 인물을 옆으로 밀어 두기도 한다
            s = shift(g, dx, dy)
            sm = s[..., 3] > 0
            sel = np.zeros_like(bm); sel[rows[0]:rows[1]] = True
            inter = (bm & sm & sel).sum(); uni = ((bm | sm) & sel).sum() or 1
            # 색도 비슷해야 한다
            col = np.abs(s[..., :3].astype(int) - base[..., :3].astype(int)).sum(-1)
            score = inter / uni - 0.002 * (col[bm & sm & sel] > 60).sum()
            if score > best[0]:
                best = (score, dx, dy)
    return shift(g, best[1], best[2]), best


def extract(g, base, keep_rows=None):
    """마네킹과 달라진 칸만 남긴다 (마네킹에 없던 칸, 또는 색이 크게 바뀐 칸). 외톨이 칸은 지운다"""
    gm, bm = g[..., 3] > 0, base[..., 3] > 0
    diff = np.abs(g[..., :3].astype(int) - base[..., :3].astype(int)).sum(-1)
    lay = gm & (~bm | (diff > 70))
    if keep_rows:
        r = np.zeros_like(lay); r[keep_rows[0]:keep_rows[1]] = True; lay &= r
    n = sum(np.roll(np.roll(lay, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) - lay
    lay &= n >= 2
    # 덩어리 걸러내기: 작고 인물에 붙지 않은 덩어리(그림 가장자리의 선 같은 찌꺼기)는 버린다
    near = bm.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        near |= np.roll(np.roll(bm, dy, 0), dx, 1)
    seen = np.zeros_like(lay)
    for y0, x0 in zip(*np.nonzero(lay)):
        if seen[y0, x0]:
            continue
        comp, stack = [], [(y0, x0)]
        while stack:
            y, x = stack.pop()
            if y < 0 or x < 0 or y >= GH or x >= GW or seen[y, x] or not lay[y, x]:
                continue
            seen[y, x] = True; comp.append((y, x))
            stack += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
        if len(comp) < 3 or not any(near[y, x] for y, x in comp):  # 인물에 닿지 않는 덩어리는 크기와 상관없이 찌꺼기
            for y, x in comp:
                lay[y, x] = False
    out = np.zeros_like(g); out[lay] = g[lay]
    # 지울 칸: 마네킹엔 있는데 생성 그림에선 배경인 칸 (로브 밖으로 삐져나온 셔츠 어깨, 자리를 옮긴 팔)
    erase = bm & ~gm
    if keep_rows:
        r = np.zeros_like(erase); r[keep_rows[0]:keep_rows[1]] = True; erase &= r
    return out, erase


def quantize(layer, k):
    m = layer[..., 3] > 0
    if not m.any():
        return layer
    px = Image.fromarray(layer[..., :3][m].reshape(-1, 1, 3).astype(np.uint8), "RGB").quantize(colors=k, method=Image.Quantize.MEDIANCUT).convert("RGB")
    out = layer.copy(); out[..., :3][m] = np.array(px).reshape(-1, 3)
    return out


def over(a, b):
    o = a.copy(); m = b[..., 3] > 0; o[m] = b[m]; return o


def outline(a, ink=(42, 34, 38)):
    m = np.pad(a[..., 3] > 0, 1)  # 가장자리를 감싸 돌지 않게 (np.roll은 반대편으로 넘어간다)
    n = m[:-2, 1:-1] | m[2:, 1:-1] | m[1:-1, :-2] | m[1:-1, 2:]
    m = m[1:-1, 1:-1]
    o = a.copy(); e = n & ~m; o[e, :3] = ink; o[e, 3] = 255
    return o


def hue_shift(layer, from_rgb, to_rgb):
    """조각 색 바꾸기: 붉은 계열 칸의 색을 목표 색 쪽으로 (밝기는 유지)"""
    import colorsys
    m = layer[..., 3] > 0
    out = layer.copy()
    fh = colorsys.rgb_to_hsv(*(np.array(from_rgb) / 255))[0]
    th, ts, _ = colorsys.rgb_to_hsv(*(np.array(to_rgb) / 255))
    for y, x in zip(*np.nonzero(m)):
        r, g, b = layer[y, x, :3] / 255
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        if s > 0.15 and min(abs(h - fh), 1 - abs(h - fh)) < 0.12:
            out[y, x, :3] = np.array(colorsys.hsv_to_rgb(th, min(1, s * (ts / 0.6 + 0.2)), v)) * 255
    return out


def build():
    base = base_rgba()
    rows = {"robe": (0, 15), "hat": (20, 56), "beard": (24, 56), "staff": (0, 56)}
    keep = {"robe": (15, 56), "hat": (0, 17), "beard": (14, 40), "staff": None}
    ks = {"robe": 10, "hat": 8, "beard": 6, "staff": 8}
    layers, erases, report = {}, {}, []
    covers = {"robe", "staff"}  # 덮는 조각: 마네킹의 일부를 지울 수 있다
    for name in ["robe", "beard", "staff", "hat"]:
        p = os.path.join(HERE, "raw", name + ".png")
        if not os.path.exists(p):
            continue
        g = snap(p)
        Image.fromarray(g, "RGBA").resize((GW * 8, GH * 8), Image.NEAREST).save(os.path.join(HERE, f"snap_{name}.png"))
        g, (score, dx, dy) = align(g, base, rows[name])
        lay, er = extract(g, base, keep[name])
        lay = quantize(lay, ks[name])
        layers[name] = lay
        if name in covers:
            erases[name] = er
        Image.fromarray(lay, "RGBA").save(os.path.join(HERE, f"part_{name}.png"))
        report.append(f"{name}: 옮김 ({dx},{dy}) 겹침 {score:.2f}, 칸 {(lay[..., 3] > 0).sum()}")
    base0 = base.copy()
    for er in erases.values():
        base0[er] = 0
    comp = base0.copy()
    for name in ["robe", "beard", "staff", "hat"]:
        if name in layers:
            comp = over(comp, layers[name])
    comp = outline(comp)
    green = base0.copy()
    for name in ["robe", "beard", "staff", "hat"]:
        if name in layers:
            lay = hue_shift(layers[name], (148, 64, 58), (60, 120, 70)) if name in ("robe", "hat") else layers[name]
            green = over(green, lay)
    green = outline(green)
    Image.fromarray(comp, "RGBA").save(os.path.join(HERE, "pilot_wizard.png"))
    code = load_rgba("codewiz.rgba")
    # 비교: 지금 코드 그림 | 파일럿 | 색만 바꾼 파일럿 | 마네킹  (8배, 그리고 게임 크기 2배)
    tiles = [code, comp, green, base]
    bg = (226, 220, 204, 255)
    sheet = Image.new("RGBA", (GW * 8 * 4 + 60, GH * 8 + 30), bg)
    for i, t in enumerate(tiles):
        sheet.alpha_composite(Image.fromarray(t, "RGBA").resize((GW * 8, GH * 8), Image.NEAREST), (10 + i * (GW * 8 + 13), 20))
    sheet.save(os.path.join(HERE, "compare_8x.png"))
    small = Image.new("RGBA", (GW * 2 * 4 + 40, GH * 2 + 16), (120, 150, 90, 255))
    for i, t in enumerate(tiles):
        small.alpha_composite(Image.fromarray(t, "RGBA").resize((GW * 2, GH * 2), Image.NEAREST), (8 + i * (GW * 2 + 8), 8))
    small.save(os.path.join(HERE, "compare_game.png"))
    print("\n".join(report))


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "prep":
        prep()
    elif cmd == "gen":
        gen(sys.argv[2:] or list(PARTS))
    elif cmd == "build":
        build()
