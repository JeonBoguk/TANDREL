"""잔치 소품 도트: 과녁(target) · 류트(lute) → game/tex/decor/, 길에 떨어진 돈주머니(lost_bag) → game/tex/item/. 빛은 왼쪽 위, 바깥선은 다른 소품과 같은 짙은 밤색.
과녁의 고리 반지름은 play.js의 점수 고리와 같다 (그림 2칸 = 세상 1칸). 쓰는 법: python tools/dot/feast.py [미리보기.png]"""
import json, math, sys
import numpy as np
from PIL import Image
INK = (43, 24, 16)
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
WOOD = [hx(c) for c in ('#4a2a18', '#6b3f22', '#8f5a30', '#b07a44', '#cf9c60')]
def outline(a):
    on = a[..., 3] > 0; e = np.zeros_like(on); e[1:] |= on[:-1]; e[:-1] |= on[1:]; e[:, 1:] |= on[:, :-1]; e[:, :-1] |= on[:, 1:]; a[e & ~on] = (*INK, 255); return a
def target():
    W, H, cx, cy = 38, 46, 18.5, 18.5; a = np.zeros((H, W, 4), np.uint8); put = lambda x, y, c: a.__setitem__((y, x), (*c, 255))
    for y in range(20, 45):                                     # 다리 둘: 아래로 벌어진다
        for s in (-1, 1):
            x = int(round(cx + s * (8 + (y - 20) * .22)));
            for k in range(3): put(x + k - 1, y, WOOD[[3, 2, 1][k]])
    for x in range(9, 29):
        for k in range(2): put(x, 38 + k, WOOD[3 - k * 2])      # 가로대
    rings = [(4, ['#c8902a', '#e6b840', '#f8dc78']), (7.5, ['#8e2a22', '#b83c30', '#d86050']), (10.5, ['#2c4a68', '#3f688c', '#6490b0']), (13.5, ['#b8a888', '#dccfae', '#f2ead0']), (16.6, ['#8a6428', '#b48a3c', '#d8b25c'])]
    rng = np.random.RandomState(4)
    for y in range(H):
        for x in range(W):
            d = math.hypot(x - cx, y - cy)
            for i, (r, C) in enumerate(rings):
                if d <= r:
                    lit = (-(x - cx) - (y - cy)) / 16.6; t = 2 if lit > .62 else 0 if lit < -.72 else 1
                    if i < 4 and r - d < .9 and lit < -.2: t = 0     # 고리 안쪽 그늘
                    if i == 4 and int(math.atan2(y - cy, x - cx) * 9) % 3 == 0: t = max(0, t - 1)   # 짚 묶음
                    elif rng.rand() < .05: t = max(0, t - 1)
                    put(x, y, hx(C[t])); break
    return outline(a)
def lute():
    W, H = 22, 24; a = np.zeros((H, W, 4), np.uint8); put = lambda x, y, c: a.__setitem__((y, x), (*c, 255))
    c, s = math.cos(-.95), math.sin(-.95)
    for y in range(H):
        for x in range(W):
            px, py = x - 7.5, y - 16; u, v = px * c + py * s, -px * s + py * c                # u: 목 쪽
            if u <= 5.5 and u >= -5.6 and abs(v) <= 5 * math.sqrt(max(0, 1 - (u / 5.8) ** 2)) * (1 if u < 0 else 1 - u * .07):
                t = 4 if v * -1 + -u * .2 > 2.4 else 3 if v < 1.6 else 2; put(x, y, WOOD[t]); 
                if math.hypot(u - .6, v) < 1.5: put(x, y, WOOD[0])                            # 울림구멍
                elif abs(v) < .55 and u > -3.5: put(x, y, hx('#f0e2b8'))                      # 줄
            elif 5.5 < u < 15 and abs(v) < 1.05: put(x, y, hx('#f0e2b8') if abs(v) < .5 and u < 13 else WOOD[1])
            elif 14.4 <= u < 17 and abs(v + 1) < 1.7: put(x, y, WOOD[1])                       # 줄감개
    return outline(a)
PAL = dict(k='#2b1810', a='#5e3420', b='#87502e', c='#a96d40', d='#cb925a', r='#7c2a24', R='#c04a38', y='#f8dc78', Y='#e0aa38', o='#9a6420')
PURSE = ['....................', '......kkk..kkk......', '.....kddckkccbk.....', '.....kcddccdcbak....', '......kcddccbak.....', '......kaccbbak......', '.....kRRrRrrrk......', '......krrRrrkRk.....', '.....kcddcbbakRk....', '....kcdddccbbakk....', '...kcddddccbbbak....', '..kccdddcccbbbbak...', '..kccddcccbbbbbakkk.', '..kcccccccbbbbakyyyk', '..kbccccccbbbbakyYok', '..kabccccbbbbaakkook', '...kabbbbbbbaakyyykk', '...kkaabbbaaakyyYYok', '.....kkkkkkkkkkYookk', '...............kkk..']
def stamp(rows):
    a = np.zeros((len(rows), max(map(len, rows)), 4), np.uint8)
    for y, r in enumerate(rows):
        for x, q in enumerate(r):
            if q in PAL: a[y, x] = (*hx(PAL[q]), 255)
    return a
if __name__ == '__main__':
    J = 'game/tex/decor/decor.json'; raw = open(J, encoding='utf8').read(); d = json.loads(raw)
    for k, f in (('target', target), ('lute', lute)): im = Image.fromarray(f()); im.save(f'game/tex/decor/{k}.png'); d[k] = {'w': im.width, 'h': im.height}
    open(J, 'w', encoding='utf8', newline='').write(json.dumps(d, indent=1))
    Image.fromarray(stamp(PURSE)).save('game/tex/item/lost_bag.png')
    J = 'game/tex/item/item.json'; d = json.load(open(J, encoding='utf8')); d['files']['lost_bag'] = 'lost_bag.png'; json.dump(d, open(J, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=2)
    if len(sys.argv) > 1:
        o = Image.new('RGB', (900, 300), '#8a9a4a'); x = 10
        for k in ('target', 'lute', 'table', 'barrel', 'dummy', 'bench'): im = Image.open(f'game/tex/decor/{k}.png').convert('RGBA'); im = im.resize((im.width * 5, im.height * 5), 0); o.paste(im, (x, 280 - im.height), im); x += im.width + 14
        o.save(sys.argv[1])
