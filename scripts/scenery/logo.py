"""
cotutor 标志的纸雕图：一块陶土色的纸上放两个厚纸剪的 C。首页左上角的纸标和主屏幕图标都从这里出，存进 assets/logo/。
形状同 src/ui/shared/logo.ts 大号那一档，坐标是它那 100 见方、圆心移到 (0,0)、y 向上。24 点以下的标志仍用平线，不用这里的图。

    blender -b -P scripts/scenery/logo.py

mark.webp 是圆角纸标，四周透明，首页最大显示 54 点，按三倍出。icon-<边长>.png 铺满不透明，圆角由系统切。
2027-01-01 用 Blender 5 和 Metal 渲，几秒一张，要装 ImageMagick。
"""
import bpy, subprocess, tempfile
from math import cos, pi, radians, sin
from mathutils import Matrix
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'logo'
S = .046  # 一个标志单位在场景里多长
GROUND, BIG, SMALL = '#b9562a', '#fdf6e6', '#f3c9a4'
FACE = Matrix.Rotation(radians(90), 4, 'X') @ Matrix.Scale(S, 4)  # 标志竖着放，正面朝 -y


def linear(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


def paper_mat(color, grain=.05):
    """大小两层噪声调深浅，细的那层再压一点凹凸，看着是纸"""
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    nt = m.node_tree
    new, link, b = nt.nodes.new, nt.links.new, nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .9
    b.inputs['Specular IOR Level'].default_value = .12
    at, tint, mul = new('ShaderNodeTexCoord'), new('ShaderNodeVectorMath'), new('ShaderNodeMath')
    tint.operation, mul.operation = 'SCALE', 'MULTIPLY'
    tint.inputs[0].default_value = linear(color)
    for i, (scale, detail) in enumerate(((7 * S, 9), (.9 * S, 3))):
        noise, ramp = new('ShaderNodeTexNoise'), new('ShaderNodeMapRange')
        noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = scale, detail
        for k, v in (('From Min', .3), ('From Max', .7), ('To Min', 1 - grain * 1.6), ('To Max', 1 + grain)):
            ramp.inputs[k].default_value = v
        link(at.outputs['Object'], noise.inputs['Vector'])
        link(noise.outputs['Fac'], ramp.inputs['Value'])
        link(ramp.outputs[0], mul.inputs[i])
        if not i:
            bump = new('ShaderNodeBump')
            bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .16, .03
            link(noise.outputs['Fac'], bump.inputs['Height'])
            link(bump.outputs[0], b.inputs['Normal'])
    link(mul.outputs[0], tint.inputs['Scale'])
    link(tint.outputs[0], b.inputs['Base Color'])
    return m


def sheet(color, outline, at=Matrix.Identity(4), thick=10, bevel=.9):
    """一块厚纸，底面贴着 z=0"""
    cu = bpy.data.curves.new('sheet', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution = '2D', 'BOTH', thick / 2, bevel, 3
    sp = cu.splines.new('POLY')
    sp.points.add(len(outline) - 1)
    for p, (x, y) in zip(sp.points, outline):
        p.co = (x, y, 0, 1)
    sp.use_cyclic_u = True
    cu.materials.append(paper_mat(color))
    ob = bpy.data.objects.new('sheet', cu)
    bpy.context.collection.objects.link(ob)
    ob.matrix_world = FACE @ at @ Matrix.Translation((0, 0, thick / 2 + bevel))


def ring(r, width, gap=72, n=72, cap=10):
    """开口朝右、两头圆的 C"""
    a0, a1, h = radians(gap / 2), radians(360 - gap / 2), width / 2
    at = lambda a, d: (d * cos(a), d * sin(a))
    arc = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    cap_at = lambda a, turn: [(r * cos(a) + h * cos(turn + pi * k / cap), r * sin(a) + h * sin(turn + pi * k / cap)) for k in range(1, cap)]
    return [at(a, r + h) for a in arc] + cap_at(a1, a1) + [at(a, r - h) for a in reversed(arc)] + cap_at(a0, a0 + pi)


def render(path, size, full):
    sc = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    wide = 128 if full else 138  # 画面横着看得到多少标志单位
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens, cam.data.sensor_width, cam.data.clip_end = 90, 36, 900
    cam.rotation_euler, cam.location = (radians(90), 0, 0), (0, -wide * 90 / 36 * S, 0)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.data.color = 2.5, radians(7), (1, .965, .9)
    sun.rotation_euler = (radians(52), 0, radians(-34))
    for o in (cam, sun):
        sc.collection.objects.link(o)
    sc.camera = cam
    sc.world = bpy.data.worlds.new('sky')
    sc.world.use_nodes = True
    sky = sc.world.node_tree.nodes['Background'].inputs
    sky[0].default_value, sky[1].default_value = (.9, .94, 1, 1), .5

    base = [(-200, -200), (200, -200), (200, 200), (-200, 200)] if full else \
        [(x * 34 + 30 * cos(radians(a + 90 * i / 14)), y * 34 + 30 * sin(radians(a + 90 * i / 14)))
         for x, y, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for i in range(15)]
    sheet(GROUND, base, Matrix.Translation((0, 0, -14)), bevel=2.5)
    mark = Matrix.Scale(.9, 4)
    sheet(BIG, ring(40, 10.5), mark)
    sheet(SMALL, ring(19, 9.5), mark @ Matrix.Rotation(radians(-28), 4, 'Z'))

    sc.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'METAL'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'METAL'
    sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 'GPU', 256, True, 5
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.image_settings.color_mode = 'RGB' if full else 'RGBA'
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        mark, icon = Path(tmp, 'mark.png'), Path(tmp, 'icon.png')
        render(mark, 648, False)
        render(icon, 1024, True)
        subprocess.run(['magick', mark, '-trim', '+repage', '-resize', '162x162', '-quality', '90', OUT / 'mark.webp'], check=True)
        for n in (180, 192, 512):
            subprocess.run(['magick', icon, '-resize', f'{n}x{n}', '-strip', '-define', 'png:color-type=2', OUT / f'icon-{n}.png'], check=True)
