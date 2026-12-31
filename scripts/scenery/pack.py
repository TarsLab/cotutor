"""
渲好的各层裁掉四周空白，存成 assets/scenery/*.webp，并打印每层在画稿里的位置(抄进 src/ui/kid/home-scene.ts)。用法见 paper.py。
要 Pillow。积木的九个角度按同一个框裁，左右拼成一条。
"""
import json
import sys
from pathlib import Path

from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parents[2] / 'assets' / 'scenery'
LAYERS = {'water': ['far', 'mid', 'kite', 'near'], 'math': ['far', 'mid', 'near'], 'sea': ['far', 'mid', 'gull', 'near'], 'well': ['w0', 'w1', 'w2', 'w3', 'w4']}


def box(im):
    # 影子最外圈淡得看不见的那点不算
    return im.getchannel('A').point(lambda a: 255 if a > 3 else 0).getbbox()


def place(name, bb, k):
    x0, y0, x1, y1 = (round(v / k, 1) for v in bb)
    print(json.dumps({'id': name, 'x': x0, 'y': y0, 'w': round(x1 - x0, 1), 'h': round(y1 - y0, 1)}))


for scene, names in LAYERS.items():
    for layer in names:
        path = SRC / scene / f'{layer}.png'
        if not path.exists():
            continue
        im = Image.open(path).convert('RGBA')
        bb, name = box(im), f'{scene}-{layer.removeprefix("w")}'
        im.crop(bb).save(OUT / f'{name}.webp', quality=84, method=6)
        place(name, bb, im.width / 1560)
turns = [SRC / 'math' / f'b{i}.png' for i in range(9)]
if all(p.exists() for p in turns):
    ims = [Image.open(p).convert('RGBA') for p in turns]
    all_ = [box(im) for im in ims]
    bb = (min(b[0] for b in all_), min(b[1] for b in all_), max(b[2] for b in all_), max(b[3] for b in all_))
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    strip = Image.new('RGBA', (w * 9, h))
    for i, im in enumerate(ims):
        strip.paste(im.crop(bb), (i * w, 0))
    strip.save(OUT / 'math-blocks.webp', quality=86, method=6)
    place('math-blocks', bb, ims[0].width / 1560)
