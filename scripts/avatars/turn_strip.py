"""把 peg.py --turn 渲出的九格拼成一条，包根 avatars/<学科>-turn.webp。用法见 peg.py 头上。

每格 320 见方，和头像整格一样大，页面上往上挪 5%。白圆的半径是头像的 38%(teacher-stand.ts)：圆心以上全留，头能探出去，以下裁成半圆。
"""
import sys
from PIL import Image, ImageChops, ImageDraw

SIZE, FRAMES, UP = 320, 9, 0.05
src, who, out = sys.argv[1:]

big = SIZE * 4
mask = Image.new("L", (big, big), 0)
draw = ImageDraw.Draw(mask)
cy, r = big * (0.5 + UP), big * 0.38
draw.rectangle((0, 0, big, cy), fill=255)
draw.ellipse((big / 2 - r, cy - r, big / 2 + r, cy + r), fill=255)
mask = mask.resize((SIZE, SIZE), Image.LANCZOS)

strip = Image.new("RGBA", (SIZE * FRAMES, SIZE))
for i in range(FRAMES):
    im = Image.open(f"{src}/{who}-{i}.png").convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS)
    im.putalpha(ImageChops.multiply(im.getchannel("A"), mask))
    strip.paste(im, (i * SIZE, 0))
strip.save(out, quality=86, method=6)
