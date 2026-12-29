"""물고기 도트: 가방 그림(20×20, game/tex/item/) 과 낚아 올린 물고기(세 크기, game/tex/fish.png).
한 마리를 몸 길이 L · 기울기만 바꿔 그때그때 찍는다 (줄이거나 늘린 그림은 쓰지 않는다). 머리는 왼쪽, 빛은 왼쪽 위.
쓰는 법: python tools/dot/fish.py [미리보기.png]"""
import json, math, sys
import numpy as np
from PIL import Image
INK = (42, 26, 18)
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
# 색: 등(짙은 것부터) 3 · 옆 3 · 배 2 · 지느러미 2 · 무늬. D 몸 높이/길이, tail 꼬리 벌어짐, spot 무늬 갈래
F = {
  'crucian':  dict(D=.46, back=['#6a5220', '#8a6e2c', '#a88a3c'], side=['#c2a24c', '#dcc068', '#f0dc92'], belly=['#e8d8a4', '#f8f0cc'], fin=['#6e5426', '#9a7c3a'], spot='scale', tail=.34, top=(.28, .78, .30)),
  'smelt':    dict(D=.21, back=['#5c7484', '#7c98a6', '#9cb8c4'], side=['#bcd2da', '#dceaee', '#ffffff'], belly=['#e4eef0', '#ffffff'], fin=['#8aa4b0', '#b4c8d0'], spot='line', tail=.24, top=(.46, .60, .30)),
  'carp':     dict(D=.36, back=['#5e3414', '#84501e', '#a86c28'], side=['#c8862e', '#e0a648', '#f4cc7c'], belly=['#ecca8c', '#fcecc0'], fin=['#8a3c1c', '#b85c2c'], spot='scale', tail=.34, top=(.30, .76, .26), barb=2),
  'trout':    dict(D=.27, back=['#3e4a3c', '#586852', '#74866a'], side=['#a4ac94', '#d49a8c', '#d8dcd0'], belly=['#dcdcd0', '#f6f4ea'], fin=['#5c6452', '#8c927a'], spot='dots', tail=.28, top=(.42, .60, .34)),
  'catfish':  dict(D=.27, back=['#26241f', '#3a362e', '#504a3e'], side=['#5e574a', '#787060', '#989078'], belly=['#a8a088', '#ccc4a8'], fin=['#2e2a24', '#4a4438'], spot='mud', tail=.16, top=(.28, .36, .42), barb=6, head=.17),
  'perch':    dict(D=.35, back=['#5a4416', '#7a6022', '#9a7e30'], side=['#b89a3c', '#d0b654', '#e8d680'], belly=['#e4d49c', '#f8f0cc'], fin=['#6a501c', '#a08436'], spot='leopard', tail=.26, top=(.26, .80, .50)),
  'eel':      dict(D=.105, back=['#23281e', '#343c2a', '#48523a'], side=['#566244', '#6e7a54', '#8c966a'], belly=['#b4ac74', '#d8d09a'], fin=['#2a3022', '#485038'], spot='', tail=0, top=(.35, 1.0, .5), wave=.10),
  'mackerel': dict(D=.24, back=['#123c54', '#1e5a74', '#2e7c94'], side=['#7cb0bc', '#c0d8dc', '#f0f8f8'], belly=['#dce8ea', '#ffffff'], fin=['#24526a', '#5a8c9c'], spot='tiger', tail=.36, top=(.34, .48, .40)),
}
def draw(sp, L, ang=0., pad=6):
    """몸 길이 L픽셀, ang만큼 머리를 든 물고기 → RGBA 배열 (바깥선 포함, 딱 맞게 자름)"""
    f = F[sp]; D = f['D'] * L; R = int(L * .72 + pad); n = 2 * R + 1
    lay = np.zeros((n, n), int); col = np.zeros((n, n, 3), int); c, s = math.cos(ang), math.sin(ang)
    P = {k: [hx(q) for q in f[k]] for k in ('back', 'side', 'belly', 'fin')}
    hd = f.get('head', .30)                                     # 가장 두꺼운 곳
    wave = lambda u: f.get('wave', 0) * L * math.sin(u * 6.6 + .5) * (.35 + .65 * u)
    def half(u):                                                # 몸 반높이 (u: 0 주둥이 ~ 1 꼬리자루)
        if u < 0 or u > 1: return -1
        if sp == 'eel': return D / 2 * (min(1, (u / .08) ** .6) if u < .08 else 1 if u < .6 else max(.12, 1 - (u - .6) / .42))
        a = (u / hd) ** .58 if u < hd else 1 - (1 - (.20 if sp != 'catfish' else .26)) * ((u - hd) / (1 - hd)) ** 1.35
        return D / 2 * a
    for y in range(n):
        for x in range(n):
            px, py = x - R, y - R; a = px * c - py * s; b = px * s + py * c      # 몸 축으로 돌림
            u = a / L + .5; bend = wave(min(1, max(0, u))) if f.get('wave') else 0; v = b - bend; h = half(u)
            if h > 0 and abs(v) <= h + .15:
                q = v / max(h, .8); g = q - (.22 if u < .45 else .10) + (u - .4) * .25   # 앞쪽 위가 밝다
                t = P['back'][0] if g < -.92 else P['back'][1] if g < -.62 else P['back'][2] if g < -.42 else P['side'][1] if g < -.16 else P['side'][0] if g < .18 else P['belly'][0] if g < .55 else P['belly'][1] if q < .9 else P['belly'][0]
                if -.40 < g < -.24 and .22 < u < .72 and h > 2: t = P['side'][2]       # 등에 비친 빛
                k = f['spot']; i, j = int(round(a)), int(round(v))
                if h > 1.4 and .26 < u < .94:
                    if k == 'scale' and L >= 20 and abs(q) < .8 and (i + (j % 2) * 2) % 4 == 0 and j % 2 == 0: t = tuple(int(z * .84) for z in t)
                    if k == 'dots' and q < .25 and (i * 7 + j * 5) % (11 if L > 30 else 9) == 0: t = P['back'][0]
                    if k == 'tiger' and q < -.12 and (i + (1 if j % 3 == 0 else 0)) % 4 == 0: t = P['back'][0]
                    if k == 'leopard' and q < .5 and (((i // 2) * 3 + (j // 2) * 5) % 7 in (0, 1)): t = P['back'][0]
                    if k == 'line' and j == 0: t = (250, 255, 255)
                    if k == 'mud' and q < .3 and (i * 5 + j * 9) % 13 == 0: t = P['back'][0]
                if sp != 'eel' and h > 1.7 and abs(u - .235 - .03 * (1 - q * q)) < .5 / L + .006 and abs(q) < .72: t = P['back'][1]      # 아가미
                lay[y, x] = 3; col[y, x] = t; continue
            t0, t1, ht = f['top']                                # 등지느러미
            if t0 <= u <= t1 and h > 0 and v < 0:
                k = (u - t0) / (t1 - t0); H = D * ht * ((1 - k) ** .5 if sp in ('crucian', 'carp') else math.sin(math.pi * min(1, k * .8 + .2)) if sp != 'perch' else (.75 + .25 * (int(a) % 2)) * math.sin(math.pi * (k * .85 + .1))) + (.6 if L > 16 else .3)
                if -v - h <= H: lay[y, x] = 2; col[y, x] = P['fin'][1 if (int(round(a)) % 3) else 0]; continue
            if v > 0 and h > 0 and sp != 'eel':                    # 배 · 뒷지느러미
                for (z, w, H) in (((.34, .12, .22), (.68, .13, .20)) if sp != 'catfish' else ((.24, .1, .26), (.62, .34, .30))):
                    k = (u - z) / w
                    if 0 <= k <= 1 and v - h <= D * H * (1 - k * .75) + .3: lay[y, x] = 2; col[y, x] = P['fin'][1 if k < .6 else 0]
            if sp == 'eel' and h > 0 and u > .55 and abs(v) - h < 1.1: lay[y, x] = 2; col[y, x] = P['fin'][1]
            if f['tail'] and .93 < u <= 1 + f['tail'] * .62:        # 꼬리
                k = (u - .93) / (f['tail'] * .62 + .07); W = D * .10 + k * f['tail'] * L * .55; notch = (k - .45) * 1.25 * W * (1.0 if sp in ('mackerel', 'carp', 'smelt', 'crucian', 'trout') else .2) if k > .45 else 0
                if notch <= abs(v) <= W: lay[y, x] = 2; col[y, x] = P['fin'][0 if abs(v) > W - 1.1 or k < .25 else 1]
    at = lambda u, v: (int(round(R + (u - .5) * L * c + v * s)), int(round(R - (u - .5) * L * s + v * c)))
    if f.get('barb'):                                           # 수염
        for k in range(f['barb'] // 2):
            for z in range(int(L * (.16 if sp == 'catfish' else .07)) + 1):
                x, y = at(-.01 - z / L * (.75 if k else .3), D * (.12 + .10 * k) + z * (.75 if k == 0 else .35 if k == 1 else -.4)); lay[y, x] = max(lay[y, x], 1); col[y, x] = P['back'][1] if lay[y, x] == 1 else col[y, x]
    ex, ey = at(.125 if sp != 'eel' else .055, -D * (.10 if sp != 'catfish' else .16) + (wave(.05) if f.get('wave') else 0))   # 눈
    col[ey, ex] = (20, 16, 20)
    if L >= 22 and sp != 'eel':
        for q in ((ex + 1, ey), (ex, ey + 1), (ex + 1, ey + 1)): col[q[1], q[0]] = (20, 16, 20)
        col[ey, ex] = (250, 250, 240)
        for q in ((ex - 1, ey), (ex - 1, ey + 1)): col[q[1], q[0]] = (232, 200, 90) if sp != 'catfish' else (180, 170, 140)
    elif sp not in ('eel',): col[ey - 1, ex] = P['side'][2] if lay[ey - 1, ex] == 3 else col[ey - 1, ex]
    mx, my = at(.03, D * .10)
    if L >= 22 and sp != 'eel': col[my, mx] = P['back'][0]
    A = np.zeros((n, n, 4), np.uint8); on = lay > 0
    A[on, :3] = col[on]; A[on, 3] = 255
    m = lay > 1; e = np.zeros_like(on); e[1:] |= m[:-1]; e[:-1] |= m[1:]; e[:, 1:] |= m[:, :-1]; e[:, :-1] |= m[:, 1:]; e &= ~on   # 수염엔 바깥선을 두르지 않는다
    A[e] = (*INK, 255)
    ys, xs = np.where(A[..., 3] > 0); return A[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def fit(a, w, h):
    o = np.zeros((h, w, 4), np.uint8); y, x = (h - a.shape[0]) // 2, (w - a.shape[1]) // 2
    assert y >= 0 and x >= 0, (a.shape, w, h); o[y:y + a.shape[0], x:x + a.shape[1]] = a; return o
def icon(sp):
    """20×20: 머리를 왼쪽 위로 살짝 든 채, 칸에 꽉 차는 가장 큰 크기"""
    for L in range(27, 10, -1):
        a = draw(sp, L, {'eel': -.45, 'crucian': -.3, 'perch': -.45}.get(sp, -.62))
        if a.shape[0] <= 20 and a.shape[1] <= 20: return fit(a, 20, 20)
def stamp(o, rows, pal, x0, y0):
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal: o[y0 + y, x0 + x] = (*hx(pal[ch]), 255)
def rod():
    """낚싯대: 다른 자루 연장처럼 왼쪽 아래에서 오른쪽 위로, 끝에 줄과 찌"""
    o = np.zeros((20, 20, 4), np.uint8)
    for i in range(16):                                         # 대: 손잡이는 굵고 짙게, 끝으로 갈수록 가늘게
        x, y = 2 + i, 17 - i
        for dx, dy, q in ((0, 0, '#8a5228' if i < 5 else '#c08a4a'), (1, 0, '#5a3218' if i < 5 else '#7a4c26')): o[y, x + dx] = (*hx(q if not (i in (5, 9, 13) and dx == 0) else '#e8d09a'), 255)
    on = o[..., 3] > 0; e = np.zeros_like(on); e[1:] |= on[:-1]; e[:-1] |= on[1:]; e[:, 1:] |= on[:, :-1]; e[:, :-1] |= on[:, 1:]; o[e & ~on] = (*INK, 255)
    for y in range(4, 11): o[y, 18] = (*hx('#f4f0e4'), 255)
    stamp(o, ['.kk.', 'krRk', 'krrk', 'kwwk', '.kk.'], dict(k='#2a1a12', r='#d8402f', R='#ff8a70', w='#f6f0e2'), 16, 11); return o
def grilled():
    """생선구이: 꼬치에 꿴 구운 물고기"""
    F['_g'] = dict(D=.36, back=['#5a2a10', '#7a3e18', '#9a5420'], side=['#b46a28', '#d08a3c', '#f0bc6c'], belly=['#e0a858', '#f4d090'], fin=['#4a220e', '#7a4018'], spot='tiger', tail=.30, top=(.34, .55, .22))
    a = draw('_g', 17, -.70); o = np.zeros((20, 20, 4), np.uint8)
    for i in range(20):
        for dx, q in ((0, '#d8b078'), (1, '#8a5a30')):
            if 0 <= i + dx < 20: o[i, i + dx] = (*hx(q), 255)
    b = fit(a, 20, 20); o[b[..., 3] > 0] = b[b[..., 3] > 0]; return o
def stew():
    """생선 스튜: 고기 스튜 그릇에 붉은 국물, 생선 토막과 풀잎"""
    o = np.array(Image.open('game/tex/item/meal.png').convert('RGBA'))
    for y in range(5, 9):
        for x in range(4, 16):
            q = o[y, x].astype(int); 
            if q[3]: g = (q[0] * 3 + q[1] * 4 + q[2]) / 8; o[y, x, :3] = [min(255, int(g * 1.9 + 40)), min(255, int(g * .95 + 14)), min(255, int(g * .38 + 8))]
    stamp(o, ['..dcc...h.', '.dwwwc.hH.', 'dwpwwd..h.', '.dddd.....'], dict(d='#a8704a', w='#fbeedd', c='#f0d4b4', p='#e89a78', h='#4e8a3a', H='#8ac060'), 5, 5); return o
SIZES = (18, 30, 46); CW, CH = 62, 36
if __name__ == '__main__':
    J = 'game/tex/item/item.json'; d = json.load(open(J, encoding='utf8')); ids = list(F)
    for sp in ids: Image.fromarray(icon(sp)).save(f'game/tex/item/{sp}.png'); d['files'][sp] = f'{sp}.png'
    for k, f in (('rod', rod), ('grilled_fish', grilled), ('fish_stew', stew)): Image.fromarray(f()).save(f'game/tex/item/{k}.png'); d['files'][k] = f'{k}.png'
    d['files']['fish'] = 'crucian.png'                             # '아무 물고기'
    json.dump(d, open(J, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=2)
    sheet = Image.new('RGBA', (CW * 3, CH * len(ids)))
    for r, sp in enumerate(ids):
        for k, L in enumerate(SIZES): sheet.paste(Image.fromarray(fit(draw(sp, L), CW, CH)), (k * CW, r * CH))
    sheet.save('game/tex/fish.png')
    if len(sys.argv) > 1:
        S = 6; o = Image.new('RGB', (20 * S * 8 + 90, 20 * S + CH * len(ids) * 3 + 30), '#c9b48a')
        for i, sp in enumerate(ids + ['rod', 'grilled_fish', 'fish_stew']): im = Image.open(f'game/tex/item/{sp}.png').resize((20 * S, 20 * S), 0); o.paste(im, ((i if i < 8 else i - 3) * (20 * S + 10) + 5, 5 if i < 8 else 20 * S + 30), im)
        im = sheet.resize((sheet.width * 3, sheet.height * 3), 0); o.paste(im, (5, 20 * S + 20), im); o.save(sys.argv[1])
