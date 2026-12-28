"""삶에 닿는 전쟁 그림 (docs/FIGHT_LAYOUT.md 5단계): 국경 초소 · 불탄 초소 · 무늬 없는 깃발(나라 색을 입힌다) · 치료 천막 · 보급 짐 · 가시 울타리 · 들것 침상 · 피난 수레.
realm_gen.py와 같은 길. 결과도 같은 곳(game/tex/realm)에 더한다:
  ART_WORK=<작업 폴더> ORDER=post,banner_plain,medtent,post_burnt,supply,spikes,cot,bundle python war_gen.py gen | cut | final   (ORDER: 자를 때 조각이 놓인 차례)
"""
import sys

import numpy as np

import realm_gen as R

R.ITEMS = [("post", "a small wooden border watchtower: four sturdy log legs, a railed plank platform with a small steep plank roof, a ladder in front, a few sandbags at its base, no flag", 104),
           ("post_burnt", "the burnt remains of a small wooden watchtower: two charred broken log posts, collapsed blackened planks and a little grey ash, no fire, no smoke", 50),
           ("banner_plain", "a tall wooden pole with a clean plain light grey war banner without any emblem", 72),
           ("medtent", "a wide cream canvas field hospital tent, open at the front, a small green leaf emblem on the canvas above the opening, a straw bed visible in the shade inside", 74),
           ("supply", "a neat pile of army supplies: two wooden crates, a basket of round bread loaves and two full grain sacks", 38),
           ("spikes", "a portable wooden barricade of crossed sharpened stakes on a horizontal log", 28),
           ("cot", "an empty low wooden camp bed seen from the front and slightly above, straw mattress, small pillow and a folded blue-grey blanket", 52),
           ("bundle", "a small two-wheeled wooden hand cart loaded with household belongings tied with rope: rolled bedding, a cooking pot and a wooden stool", 40)]

_tidy = R.tidy


def tidy(a, k=24):
    """천막의 풀잎 무늬처럼 작은 색도 남게 40색으로. 바탕(자홍)이 번진 가장자리는 나무 외곽선 빛으로 바꾼다"""
    b = _tidy(a, 40).astype(int)
    rim = (b[..., 0] > b[..., 1] + 8) & (b[..., 2] > b[..., 1] + 3)
    r = b[..., 0].astype(float)
    for c, k in ((1, 0.62), (2, 0.45), (0, 0.85)):
        b[..., c] = np.where(rim, (r * k).astype(int), b[..., c])
    return b.astype(np.uint8)


R.tidy = tidy

if __name__ == "__main__":
    {"gen": R.gen, "cut": R.cut, "final": R.final}[sys.argv[1]]()
