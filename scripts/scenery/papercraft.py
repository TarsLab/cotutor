"""给 subjects.py 做首页的透明纸雕层。每块纸各自倒角、投影，翻页错动时不把上一层的底色带走。"""
from contextlib import contextmanager
from math import ceil, cos, floor, pi, radians, sin

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter

S = 2
W, H = 1560, 660


def color(c):
    return ImageColor.getrgb('#' + c) if isinstance(c, str) else c


def shade(c, scale):
    return tuple(max(0, min(255, round(a * scale))) for a in color(c))


class Paper:
    def __init__(self):
        self.canvas = Image.new('RGBA', (W * S, H * S))
        self.origin, self.heading = 0j, S + 0j

    @contextmanager
    def at(self, x, y, scale=1, angle=0):
        """用局部坐标摆放一组纸片，比如吊车上的滑轮或地球仪的经线。"""
        o, h = self.origin, self.heading
        self.origin += complex(x, y) * h
        a = radians(angle)
        self.heading *= scale * complex(cos(a), sin(a))
        try:
            yield
        finally:
            self.origin, self.heading = o, h

    def cut(self, c, points, d=3, lift=None, pen=0):
        """d 是纸边厚度，lift 是投影高度。pen 非零时把折线裁成一条圆头纸带。"""
        xy = [self.origin + complex(x, y) * self.heading for x, y in points]
        pen = round(abs(self.heading) * pen)
        d = round(d * abs(self.heading))
        lift = d * 1.3 if lift is None else abs(self.heading) * lift
        pad = ceil(pen / 2 + d + 2 * lift + 3)
        x0 = max(-pad, floor(min(z.real for z in xy)) - pad)
        y0 = max(-pad, floor(min(z.imag for z in xy)) - pad)
        x1 = min(W * S + pad, ceil(max(z.real for z in xy)) + pad)
        y1 = min(H * S + pad, ceil(max(z.imag for z in xy)) + pad)
        if x0 >= x1 or y0 >= y1:
            return
        size = x1 - x0, y1 - y0
        mask = Image.new('L', size)
        draw = ImageDraw.Draw(mask)
        path = [(round(z.real - x0), round(z.imag - y0)) for z in xy]
        if pen:
            draw.line(path, 255, pen, 'curve')
            r = pen / 2
            for x, y in (path[0], path[-1]):
                draw.ellipse((x - r, y - r, x + r, y + r), 255)
        else:
            draw.polygon(path, 255)

        def paste(paint, m, dx=0, dy=0):
            part = Image.new('RGBA', size, paint) if isinstance(paint, tuple) else paint
            part.putalpha(m)
            self.canvas.alpha_composite(part, (x0 + dx, y0 + dy))

        if lift > 0:
            diffused = mask.filter(ImageFilter.GaussianBlur(max(1, lift * .58)))
            paste((64, 42, 39), diffused.point(lambda a: round(a * .32)),
                  round(.43 * lift), round(.76 * lift + d))
        if d > 0:
            for t in range(d, 0, -2):
                paste(shade(c, .76), mask, round(.26 * t), t)
            paste(shade(c, 1.15), mask, -1, -1)
        if d > 1:
            face = Image.new('RGB', (2, 2))
            face.putdata([shade(c, b) for b in (1.072, 1.012, 1, .918)])
            paste(face.resize(size, Image.Resampling.BILINEAR), mask)
        else:
            paste(color(c), mask)

    def oval(self, c, x, y, rx, ry=None, d=3, lift=None, n=64):
        self.cut(c, arc(x, y, rx, ry or rx, 0, 360, n), d, lift)

    def box(self, c, x, y, w, h, r=0, d=3, lift=None):
        pts = []
        r = min(r, w / 2, h / 2)
        for a, (cx, cy) in enumerate([(x+w-r, y+h-r), (x+r, y+h-r), (x+r, y+r), (x+w-r, y+r)]):
            pts.extend(arc(cx, cy, r, r, 90*a, 90*a+90, 10) if r else [(cx, cy)])
        self.cut(c, pts, d, lift)

    def line(self, c, xy, width, d=1, lift=None):
        self.cut(c, xy, d, lift, width)

    def finish(self, seed):
        # 每层独立的一点细纤维；透明部分不着色，方便浏览器缩放。
        pixels = np.array(self.canvas.resize((W, H), Image.Resampling.LANCZOS))
        rng = np.random.default_rng(seed)
        noise = rng.normal(0, 3.2, (H, W, 1)).astype(np.int16)
        pixels[:, :, :3] = np.clip(pixels[:, :, :3] + noise, 0, 255)
        return Image.fromarray(pixels)


def arc(x, y, rx, ry, a, b, n=48):
    angles = (radians(a + (b-a) * i / n) for i in range(n+1))
    return [(x + rx * cos(t), y + ry * sin(t)) for t in angles]


def star(p, c, x, y, r, points=4, angle=0, d=1):
    with p.at(x, y, angle=angle):
        p.cut(c, [(sin(i*pi/points) * rr, -cos(i*pi/points) * rr)
                  for i in range(2*points) for rr in (r if i%2 == 0 else r*.39,)], d)
