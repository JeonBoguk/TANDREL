"""작은 도트 아이콘(16×16): 주사위·공유·지우기·받기. python tools/ui_icons.py → game/ui/ic_*.png"""
from PIL import Image
import os
PAL = {"O": (58, 36, 22, 255), "L": (246, 236, 214, 255), "S": (201, 180, 142, 255), "P": (122, 58, 42, 255), "R": (168, 64, 48, 255), "G": (79, 122, 46, 255)}
ICONS = {
    "dice": [
        "................", "...OOOOOOOOOO...", "..OLLLLLLLLLLO..", ".OLLLLLLLLLLLSO.", ".OLPPLLLLLPPLSO.", ".OLPPLLLLLPPLSO.", ".OLLLLLLLLLLLSO.", ".OLLLLLPPLLLLSO.",
        ".OLLLLLPPLLLLSO.", ".OLLLLLLLLLLLSO.", ".OLPPLLLLLPPLSO.", ".OLPPLLLLLPPLSO.", ".OLLLLLLLLLLLSO.", ".OSSSSSSSSSSSSO.", "..OOOOOOOOOOOO..", "................"],
    "share": [   # 세 점을 잇는 선
        "................", "..........OOO...", ".........OPPPO..", ".........OPPPO..", "........OOPPPO..", "......OO..OOO...", "..OOOO..........", ".OPPPO..........",
        ".OPPPO..........", "..OOOO..........", "......OO..OOO...", "........OOPPPO..", ".........OPPPO..", ".........OPPPO..", "..........OOO...", "................"],
    "del": [     # X
        "................", "................", "..OO........OO..", ".ORRO......ORRO.", "..ORRO....ORRO..", "...ORRO..ORRO...", "....ORROORRO....", ".....ORRRRO.....",
        ".....ORRRRO.....", "....ORROORRO....", "...ORRO..ORRO...", "..ORRO....ORRO..", ".ORRO......ORRO.", "..OO........OO..", "................", "................"],
    "get": [     # 아래 화살표와 받침
        "................", "......OOOO......", "......OGGO......", "......OGGO......", "......OGGO......", "......OGGO......", "...OOOOGGOOOO...", "....OGGGGGGO....",
        ".....OGGGGO.....", "......OGGO......", ".O.....OO.....O.", ".OO..........OO.", ".OOOOOOOOOOOOOO.", "..OOOOOOOOOOOO..", "................", "................"],
}
here = os.path.dirname(__file__)
for name, rows in ICONS.items():
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in PAL: im.putpixel((x, y), PAL[c])
    im.save(os.path.join(here, "..", "game", "ui", f"ic_{name}.png"))
print("ok", ", ".join(ICONS))
