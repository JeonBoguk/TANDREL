"""주사위 아이콘(16×16): 생김새·이름을 무작위로 뽑는 단추. python tools/ui_dice.py → game/ui/ic_dice.png"""
from PIL import Image
import os
ROWS = [
    "................",
    "...OOOOOOOOOO...",
    "..OLLLLLLLLLLO..",
    ".OLLLLLLLLLLLSO.",
    ".OLPPLLLLLPPLSO.",
    ".OLPPLLLLLPPLSO.",
    ".OLLLLLLLLLLLSO.",
    ".OLLLLLPPLLLLSO.",
    ".OLLLLLPPLLLLSO.",
    ".OLLLLLLLLLLLSO.",
    ".OLPPLLLLLPPLSO.",
    ".OLPPLLLLLPPLSO.",
    ".OLLLLLLLLLLLSO.",
    ".OSSSSSSSSSSSSO.",
    "..OOOOOOOOOOOO..",
    "................",
]
PAL = {"O": (58, 36, 22, 255), "L": (246, 236, 214, 255), "S": (201, 180, 142, 255), "P": (122, 58, 42, 255)}
im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
for y, r in enumerate(ROWS):
    for x, c in enumerate(r):
        if c in PAL: im.putpixel((x, y), PAL[c])
out = os.path.join(os.path.dirname(__file__), "..", "game", "ui", "ic_dice.png")
im.save(out); print("ok", out)
