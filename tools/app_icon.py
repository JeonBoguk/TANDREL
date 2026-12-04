"""홈 화면 아이콘: python tools/app_icon.py → game/icon-180.png, icon-192.png, icon-512.png
수첩 도트(game/ui/book.png)를 밤색 바탕 가운데에 정수배로 키운다 (도트가 뭉개지지 않게)"""
from PIL import Image
book = Image.open("game/ui/book.png").convert("RGBA")
for n in (180, 192, 512):
    im = Image.new("RGBA", (n, n), (30, 21, 16, 255))
    k = max(1, int(n * 0.72) // max(book.size)); b = book.resize((book.width * k, book.height * k), Image.NEAREST)
    im.paste(b, ((n - b.width) // 2, (n - b.height) // 2), b); im.convert("RGB").save(f"game/icon-{n}.png")
print("ok")
