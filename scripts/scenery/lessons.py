"""
语文课文的首页小景。用 paper.py 的灯、纸和相机分层渲染，供 home-scene.ts 跟手移动。
四层都保留画稿边界，换手或换课时共用一组定位。每课的主角与接触的道具在同一张纸上。
在仓库根目录运行，需要 Blender 与 Pillow。最后可写课名代号，如 crow pond。
    python3 scripts/scenery/lessons.py /tmp/cotutor-lessons
"""
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if __name__ == '__main__' and '--' not in sys.argv:
    import subprocess
    from PIL import Image

    tmp = Path(sys.argv[1]).resolve()
    tmp.mkdir(parents=True, exist_ok=True)
    out = HERE.parents[1] / 'assets' / 'scenery'
    for name in sys.argv[2:] or ['crow', 'pond', 'falls', 'snow']:
        subprocess.run(['blender', '-b', '-t', '4', '--python-exit-code', '1',
                        '-P', str(Path(__file__).resolve()), '--', str(tmp), name], check=True)
        for i in range(4):
            file = f'{name}-{i}'
            with Image.open(tmp / f'{file}.png') as im:
                im.save(out / f'{file}.webp', quality=87, method=6)
    sys.exit()

sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from paper import circle, cloud, cut, leaf, ridge, shoot, smooth, stroke, studio
from math import cos, sin, radians


def shape(color, z, points, thickness=4):
    cut('#' + color, points, z=z, th=thickness, bev=min(.85, thickness * .19))


def blob(color, z, points, thickness=4):
    shape(color, z, smooth(points), thickness)


def oval(color, z, x, y, rx, ry=None, angle=0, thickness=4):
    a = radians(angle)
    shape(color, z, [(x + i*cos(a) - j*sin(a), y + i*sin(a) + j*cos(a))
                     for i, j in circle(0, 0, rx, ry, n=48)], thickness)


def line(color, z, points, width, end=None):
    shape(color, z, stroke(points, width, end or width), min(3, width*.48))


def sky(x, y, r, sun, clouds, mountains):
    oval(sun[0], -32, x, y, r)
    oval(sun[1], -26, x, y, r*.79)
    for i, (cx, cy, size) in enumerate(clouds):
        shape('fffcf2', -21 + 5*i, cloud(cx, cy, size))
    for i, (color, points) in enumerate(mountains):
        shape(color, 12*i + 8, ridge(points), 6)


def eye(x, y, z, r, dx, dy):
    oval('fffbe7', z, x, y, r, r*1.05, thickness=2)
    oval('142334', z+3, x+r*dx, y+r*dy, r*.64, thickness=2)
    oval('ffffff', z+5, x+r*(dx-.24), y+r*(dy-.3), r*.21, thickness=.9)


def grass(x, y, z, size, colors):
    for i, deg in enumerate([-158, -132, -102, -74, -42, -24]):
        shape(colors[i % len(colors)], z + i*2.8,
              leaf(x, y, radians(deg), size*(1-.2*(i % 2)), size*.22), 2)


def flower(x, y, z, size, color):
    for i in range(5):
        a = radians(i*72 + 7)
        oval(color, z, x+cos(a)*size*.61, y+sin(a)*size*.61, size*.43, size*.38, i*72+7, 2)
    oval('ef992d', z+4, x, y, size*.36, thickness=3)


def crow_far():
    sky(698, 142, 69, ('ffeaba', 'ffca74'),
        [(312, 157, .8), (594, 190, .95), (1127, 129, .64), (1347, 182, .75)],
        [('bbd8c7', [(80, 221), (334, 260), (523, 204), (804, 277), (1060, 238), (1350, 292)]),
         ('89bfad', [(30, 310), (245, 260), (518, 313), (727, 261), (1020, 301), (1320, 239)])])


def meadow():
    shape('c9db83', 0, ridge([(80, 328), (428, 297), (894, 344), (1296, 290)]))
    for x, y, s in [(92, 300, 1.2), (290, 325, .76), (567, 326, .55), (1245, 326, .67),
                    (1344, 318, 1.14), (1470, 314, .73)]:
        oval('78af6b', 7, x, y-103*s, 56*s, 80*s)
        oval('95c46b', 14, x-12*s, y-118*s, 50*s, 73*s)
        line('885838', 20, [(x, y+5), (x, y-75*s), (x-5*s, y-135*s)], 11*s, 3*s)
        for dy, sign in [(70, -1), (95, 1)]:
            line('885838', 24, [(x, y-dy*s), (x+sign*18*s, y-(dy+16)*s),
                                 (x+sign*28*s, y-(dy+33)*s)], 6*s, 2*s)
        for dx, dy in [(-26, -147), (-36, -86), (17, -97), (24, -142)]:
            oval('eb6840', 20, x+dx*s, y+dy*s, 7*s)
    shape('a1c859', 30, ridge([(144, 317), (420, 368), (700, 327), (950, 352), (1360, 300)]))
    shape('dbe68e', 41, ridge([(115, 409), (477, 384), (879, 365), (1123, 351), (1498, 386)]))
    rng = random.Random(17)
    for i in range(32):
        x = rng.randrange(40, 1520)
        if 808 < x < 1170:
            continue
        y = rng.randint(351, 438)
        oval('fff5bc' if i%2 else 'fdd769', 48+i*.25, x, y, rng.randint(4, 12), 3, thickness=1)


def pebble(x, y, z, r, color):
    blob(color, z, [(x-r, y), (x-r*.5, y-r*.64), (x+r*.4, y-r*.57),
                    (x+r, y+r*.17), (x+r*.4, y+r*.49), (x-r*.6, y+r*.45)], 3)


def crow_drinks():
    oval('a6b660', 0, 995, 393, 186, 14)
    # 瓶肩、细口和水面。水底也能看见先放进去的几颗石子。
    bottle = [(1048, 266), (1046, 298), (1023, 322), (1025, 383), (1034, 393),
              (1099, 393), (1110, 383), (1111, 322), (1088, 298), (1086, 266)]
    blob('389baf', 7, bottle, 6)
    blob('c6f7ed', 14, [(1067+(x-1067)*.87, 328+(y-328)*.92) for x, y in bottle])
    blob('54c5de', 20, [(1029, 330), (1067, 333), (1106, 330), (1104, 381), (1094, 387),
                        (1041, 387), (1030, 381)])
    oval('91e8f0', 25, 1067, 331, 38, 5, thickness=2)
    for i, (x, y, r, c) in enumerate([(1051, 379, 13, '969397'), (1084, 378, 16, '887977'),
                                     (1065, 369, 10, '717789')]):
        pebble(x, y, 26+i*4, r, c)
    oval('3fa4b8', 19, 1067, 272, 29, 10)
    oval('b7f7ee', 25, 1067, 268, 28, 7, thickness=2)
    oval('368d9e', 29, 1067, 267, 20, 4, thickness=2)
    line('fffef5', 39, [(1054, 299), (1036, 321), (1036, 351)], 4, 6)
    oval('ffffff', 39, 1037, 361, 3, 4, thickness=2)
    # 乌鸦的头向瓶口低下，鸟喙刚放开石子。
    for x in [914, 953]:
        line('4e3940', 7, [(x, 335), (x-5, 361), (x-4, 384)], 8, 6)
        line('4e3940', 11, [(x-13, 389), (x-3, 383), (x+16, 385)], 5, 3)
        line('4e3940', 15, [(x-3, 383), (x+11, 390)], 5, 3)
    for i in range(3):
        oval('24314a', 11+i*6, 867, 319-i*12, 73, 12, -26+i*7)
    blob('202736', 26, [(865, 304), (898, 267), (943, 228), (981, 231), (986, 294),
                        (965, 340), (930, 355), (895, 343)], 6)
    blob('344568', 34, [(950, 264), (929, 300), (899, 316), (849, 314), (874, 281),
                        (894, 262), (919, 255)])
    for i, color in enumerate(['435a85', '536888', '405271']):
        oval(color, 41+i*4, 896+i*11, 279+i*7, 24, 5, -28-i*6, 2)
    for i in range(3):
        shape('1b263b', 24+i*4, leaf(965, 184, radians(-131-i*14), 57, 17))
    oval('222d43', 34, 967, 202, 65, 62, 16, 6)
    blob('172334', 42, [(972, 210), (1038, 214), (1058, 229), (1026, 225), (991, 239)])
    shape('374865', 47, smooth([(993, 201), (1028, 204), (1056, 219), (1045, 218), (1000, 216)]))
    eye(982, 184, 51, 16, .26, .23)
    oval('475979', 43, 955, 214, 11, 4, 21, 2)
    pebble(1066, 242, 37, 10, '8b7267')
    for i, (x, y, size, color) in enumerate([(990, 399, 14, '928383'), (1009, 389, 9, 'a39683'),
                                             (1126, 396, 17, '906f5f'), (1158, 388, 13, 'bd926b'),
                                             (1139, 404, 13, 'ba996d'), (1183, 398, 9, '807779')]):
        pebble(x, y, 14+i*5, size, color)


def wildflowers():
    shape('78b454', 0, ridge([(135, 382), (393, 429), (722, 398), (1040, 455), (1390, 370)]))
    shape('478754', 10, ridge([(184, 451), (492, 470), (766, 443), (1102, 521), (1461, 404)]))
    for i, (x, y, r) in enumerate([(135, 400, 56), (226, 422, 88), (443, 477, 66),
                                   (734, 434, 57), (796, 441, 40), (842, 458, 43), (1198, 459, 38),
                                   (1263, 442, 67), (1324, 453, 53), (1412, 410, 85), (1525, 446, 75)]):
        grass(x, y, 22+(i%2)*20, r, ['368568', '68ac49', '99c954'])
        flower(x-9, y-r*.86, 64, r*.29, 'fffbe8' if i%2 else 'ffbc35')


def pond_far():
    sky(522, 158, 53, ('ffeda9', 'ffca70'),
        [(223, 91, .8), (633, 141, .98), (873, 114, .65), (1285, 119, 1.1)],
        [('b8dcdc', [(80, 140), (334, 196), (623, 162), (804, 189), (1060, 153), (1250, 192)]),
         ('77bcae', [(30, 212), (245, 168), (508, 223), (691, 185), (1040, 237), (1320, 182)])])


def pad(x, y, z, r):
    shape('559e4d', z, [(x-3, y)] + circle(x, y, r, r*.27, 76, 149, 486))
    shape('91c74f', z+6, [(x-3, y-6)] + circle(x, y-6, r, r*.27, 76, 149, 486))
    for i in range(6):
        a = radians(186 + i*53)
        line('c1dc69', z+10, [(x, y-6), (x+r*.88*cos(a), y-6+r*.23*sin(a))], 1.8, .6)


def lotus(x, y, z, s):
    for i, angle in enumerate([-117, -89, -64, -140, -41, -110, -63, -156, -24]):
        color = ['fb95ad', 'ff6e92', 'fec0cf'][i//3]
        shape(color, z+i*4, leaf(x, y, radians(angle), s*(1-i*.056), s*.4), 3)
    oval('ffce4e', z+38, x, y, 13*s/70, 5*s/70, thickness=2)


def rushes(x, y, z, s):
    for j, a in enumerate([-106, -96, -79]):
        top = y-s*(.64+j*.12)
        tx = x+s*cos(radians(a))
        line('458d5d', z+j*4, [(x, y), (tx, top)], 4)
        oval('a7643c', z+j*4+5, tx, top, s*.048, s*.19, a+90)
    grass(x, y, z+18, s*.68, ['2a8768', '53a74b', '91c157'])


def pond():
    shape('98dddd', 0, ridge([(130, 223), (560, 238), (960, 219), (1390, 218)]))
    shape('70cdd7', 8, ridge([(70, 312), (450, 270), (857, 294), (1455, 260)]))
    shape('47b7c3', 17, ridge([(230, 412), (615, 370), (1038, 415), (1350, 373)]))
    rng = random.Random(44)
    for i in range(45):
        x, y = rng.randrange(1560), rng.randint(240, 440)
        oval('d2f7ee' if i%4 else 'ade4dc', 22+i*.11, x, y, rng.randint(12, 62), 2, thickness=1)
    for x, y, r in [(206, 271, 110), (390, 312, 72), (688, 239, 63), (795, 284, 97),
                    (1267, 245, 101), (1404, 299, 97)]:
        pad(x, y, 30, r)
    lotus(216, 264, 46, 96)
    lotus(789, 280, 46, 77)
    lotus(1267, 242, 46, 62)
    rushes(350, 314, 39, 129)
    rushes(1445, 308, 39, 147)


def tadpole(x, y, size, up):
    line('224257', 7, [(x, y), (x-size*1.6, y+up*size*.35), (x-size*3, y-up*size*.2),
                       (x-size*4, y+up*size*.53)], size*.88, 1)
    oval('202f40', 12, x, y, size, size*.87, -14)
    eye(x+size*.39, y-size*.24, 17, size*.32, .16, -.24)
    oval('406078', 17, x-size*.38, y-size*.36, size*.3, size*.13, -23, 1)


def frog():
    for x, y, r in [(1070, 325, 152), (1086, 336, 88), (926, 360, 41), (805, 399, 55)]:
        oval('d7fff4', -5, x, y, r, 3, thickness=2)
    pad(1075, 308, 0, 131)
    green, dark = '7acc49', '489747'
    for x, a in [(1009, 37), (1138, -37)]:
        oval(dark, 15, x, 266, 29, 36, a)
        oval(green, 21, x-4, 262, 26, 33, a)
        oval(dark, 25, x, 298, 24, 9)
    oval(green, 26, 1074, 254, 64, 51)
    oval('fff6c1', 33, 1069, 260, 48, 43)
    for x, dx in [(1034, -9), (1104, 10)]:
        line(dark, 37, [(x, 245), (x+dx, 277), (x, 307)], 19, 13)
        line(green, 41, [(x-3, 245), (x+dx-3, 277), (x-3, 307)], 14, 10)
        for j in range(-1, 2):
            oval(green, 45, x+j*10, 308-2*abs(j), 6, 10, -j*24)
    oval('84ce46', 48, 1060, 203, 94, 49)
    for x in [1012, 1101]:
        oval(green, 47, x, 166, 30)
        eye(x, 165, 54, 21, -.19, .34)
    for x in [991, 1125]:
        oval('ffa57e', 55, x, 212, 13, 7, thickness=2)
    for x in [1043, 1058]:
        oval('498f41', 56, x, 196, 3)
    line('245344', 54, [(1009, 211), (1029, 221), (1050, 224), (1078, 219), (1096, 208)], 4, 3)
    tadpole(948, 336, 22, 1)
    tadpole(887, 376, 18, -1)
    tadpole(790, 344, 15, 1)


def pond_near():
    for i, (x, y, r) in enumerate([(101, 464, 210), (452, 506, 212), (690, 466, 135),
                                   (912, 534, 172), (1091, 460, 96), (1309, 434, 155), (1513, 501, 195)]):
        pad(x, y, 14*(i%2), r)
    lotus(651, 444, 29, 93)
    lotus(1381, 451, 29, 106)
    rushes(1288, 457, 72, 145)
    rushes(448, 487, 72, 194)
    rushes(155, 478, 72, 218)


def falls_far():
    sky(764, 167, 68, ('ffe3ad', 'ffac6a'),
        [(184, 133, .73), (572, 98, .8), (699, 202, .77), (1178, 125, .86)],
        [('c9b6d1', [(65, 113), (247, 187), (380, 148), (549, 211), (635, 165), (886, 249),
                     (1222, 168), (1380, 221), (1505, 177)]),
         ('a395bf', [(60, 258), (266, 172), (474, 253), (570, 219), (820, 308), (970, 181),
                     (1162, 294), (1364, 159), (1477, 216)])])
    for x, y, s in [(612, 134, .84), (658, 102, 1.08), (702, 126, .56)]:
        for d in [-1, 1]:
            line('755575', 33, [(x, y), (x+10*d*s, y-9*s), (x+22*d*s, y-12*s)], 3, .8)


def pine(x, y, z, s, color):
    line('4a3f50', z, [(x, y), (x-3*s, y-40*s), (x-8*s, y-86*s)], 8*s, 4*s)
    for j, (dx, dy, w) in enumerate([(-9, 89, 39), (-38, 65, 33), (22, 58, 33), (-44, 39, 24)]):
        line('4a3f50', z+j+3, [(x-4*s, y-(dy-15)*s), (x+dx*s, y-dy*s)], s*5, 2)
        oval(color, z+10+j, x+dx*s, y-dy*s, w*s, 11*s, -4)
        oval(color, z+17+j, x+(dx-5)*s, y-(dy+7)*s, w*s*.67, 9*s, 5)


def cliffs():
    for i, (color, points) in enumerate([
            ('7778a2', [(65, 161), (126, 225), (285, 286), (425, 251), (577, 367),
                        (765, 335), (1049, 366), (1236, 267), (1350, 267), (1481, 129)]),
            ('8f99b4', [(10, 318), (130, 290), (264, 371), (481, 329), (826, 389),
                        (1188, 361), (1326, 311), (1478, 274)])]):
        shape(color, i*13, ridge(points))
    for i, (x, y, s) in enumerate([(121, 331, 1.5), (654, 364, .94), (1335, 308, 1.15)]):
        shape('ecdde6', 27, cloud(x, y, s))
        oval('ecdde6', 33, x-69, y+19, s*135, 9)
    shape('5d7595', 39, ridge([(102, 365), (337, 270), (459, 408), (696, 358), (846, 408),
                               (1250, 435), (1455, 282)]))
    shape('8ec4d8', 50, ridge([(80, 440), (620, 411), (1196, 398), (1450, 396)]))


def cascade():
    shape('647999', 0, ridge([(679, 710), (833, 364), (877, 231), (931, 193),
                             (970, 114), (1042, 140), (1121, 134), (1160, 209),
                             (1228, 259), (1314, 435), (1470, 700)], x0=470, base=840))
    blob('455d7e', 7, [(1014, 144), (965, 167), (916, 334), (942, 396), (1045, 406),
                       (1216, 403), (1174, 350), (1137, 201), (1090, 149)])
    blob('426477', 13, [(1075, 338), (1194, 216), (1220, 275), (1301, 349), (1320, 438),
                        (1192, 394), (1132, 369)])
    blob('416477', 19, [(831, 374), (907, 231), (972, 218), (935, 276), (894, 370)])
    for x, y, s in [(932, 215, .62), (969, 124, .42), (1171, 233, .68), (1218, 297, .4)]:
        pine(x, y, 23, s, '385c63')
    # 山间层层水帘，水自悬崖垂入潭中。
    for i, (x, w, bottom, color) in enumerate([(1040, 78, 154, '99ddee'), (1065, 42, 86, 'cfeff5'),
                                             (1025, 40, 51, 'fdfdf3'), (1055, 9, 18, 'fffef1')]):
        line(color, 24+i*5, [(x, 144), (x-2, 199), (x-19, 283), (x-12, 331), (x-26, 410)], w, bottom)
    line('edfafa', 46, [(1118, 167), (1112, 213), (1091, 258), (1097, 356)], 8, 2)
    for i, (x, y, s) in enumerate([(1000, 367, .81), (1098, 384, .73), (938, 397, .66)]):
        shape(['d3f9fc', 'eefcfa', 'f9fff3'][i], 49+i*5, cloud(x, y, s))
    for x, y, r in [(991, 321, 5), (958, 346, 9), (948, 332, 3), (1079, 320, 7), (1094, 329, 4),
                    (1114, 351, 6), (1137, 333, 3), (1124, 321, 6)]:
        oval('ffffff', 64, x, y, r)
    shape('7fb9d3', 60, ridge([(820, 443), (1032, 416), (1220, 414)]))
    for i, (x, y, w) in enumerate([(1001, 408, 196), (1060, 424, 151), (972, 440, 207)]):
        oval(['b2eef6', 'a1dceb', '84cbda'][i], 64+i*7, x, y, w, 19)
        oval('f9fffd', 69+i*7, x-40, y-3, w*.52, 4)
    for x, y, w in [(1014, 478, 116), (1092, 511, 79)]:
        oval('b2eef6', 71, x, y, w, 4)


def poet():
    shape('324d65', 0, ridge([(55, 317), (493, 411), (762, 395), (890, 405), (1022, 530),
                             (1132, 518), (1278, 360), (1404, 371), (1503, 260)]))
    shape('437379', 12, ridge([(44, 407), (536, 428), (703, 381), (782, 395), (909, 430),
                              (989, 538), (1133, 504), (1238, 408), (1399, 404)]))
    for x, y, s in [(190, 371, 1.34), (642, 398, 1.25), (1314, 390, 1.45), (1399, 389, .94),
                    (1489, 312, 1.75)]:
        pine(x, y, 20, s, '234954')
    # 岩头远望的诗人。后襟与发带随风向左。
    oval('26364a', 23, 820, 396, 24, 5)
    blob('ddd8cd', 30, [(812, 314), (832, 309), (838, 321), (841, 366), (840, 391), (792, 388),
                       (764, 370), (794, 359)])
    blob('fff7e0', 36, [(811, 311), (828, 311), (820, 347), (824, 383), (784, 373), (775, 371),
                       (794, 355)])
    blob('f7ecd1', 42, [(819, 315), (839, 313), (859, 324), (849, 359), (834, 349)])
    line('aa5d49', 47, [(798, 337), (819, 342), (831, 341)], 7)
    line('aa5d49', 51, [(812, 340), (781, 347), (745, 339), (722, 345)], 6, 2)
    oval('f4c190', 28, 825, 298, 15, 18)
    oval('273546', 34, 818, 293, 17, 18)
    oval('273546', 38, 808, 277, 9, 9)
    line('293548', 27, [(836, 302), (844, 312), (846, 324)], 8, 1)
    line('d59160', 44, [(794, 292), (823, 282)], 3)


def snow_far():
    sky(678, 169, 67, ('ffecd9', 'ffc692'),
        [(392, 96, .95), (636, 225, .86), (1047, 86, .65), (1274, 144, .87)],
        [('e4edf7', [(100, 132), (444, 274), (557, 159), (772, 243), (978, 183), (1225, 287), (1540, 181)]),
         ('b4c8df', [(140, 239), (321, 163), (472, 292), (743, 190), (905, 270), (1197, 191), (1389, 218)])])
    rng = random.Random(22)
    for i in range(76):
        oval('ffffff', 30, rng.randint(0, 1560), rng.randint(15, 285), rng.uniform(2, 5))


def fir(x, y, z, h, color):
    line('644d50', z, [(x, y), (x, y-h*.56)], h*.075)
    for i in range(3):
        w = h*(.29-i*.055)
        top = y-h*(.60+i*.195)
        bottom = top+w*1.62
        shape(color, z+6+i*12, [(x, top), (x+w, bottom), (x, bottom-w*.09), (x-w, bottom)])
        shape('f5ffff', z+12+i*12, [(x, top-5), (x+w*.88, bottom-w*.24),
                                    (x+w*.35, bottom-w*.43), (x+w*.14, bottom-w*.31),
                                    (x-w*.23, bottom-w*.48), (x-w*.87, bottom-w*.22)])


def forest():
    shape('effaff', 0, ridge([(50, 285), (372, 225), (800, 315), (1321, 255)]))
    for x, y, h in [(50, 330, 116), (245, 322, 221), (362, 330, 140), (492, 328, 183),
                    (738, 309, 193), (810, 328, 134), (1240, 322, 172), (1327, 317, 238), (1480, 317, 128)]:
        fir(x, y, 6, h, '538592' if h < 180 else '416579')
    shape('c7e0f5', 49, ridge([(212, 285), (558, 320), (900, 298), (1052, 315), (1443, 279)]))
    shape('fafafa', 59, ridge([(100, 339), (629, 303), (979, 349), (1450, 296)]))


def painters():
    # 小狗的梅花印和小鸡的竹叶印各从一边过来。
    for x, y, a in [(1252, 349, 33), (1220, 367, 58), (1205, 338, 46), (1180, 361, 45)]:
        oval('97b8d6', 0, x, y, 8, 7)
        for j in range(4):
            t = radians(a+91+j*50)
            oval('97b8d6', 0, x+13*cos(t), y+12*sin(t), 3.2)
    for x, y in [(782, 361), (808, 390), (842, 363), (863, 394)]:
        for a in [-66, -17, 42]:
            shape('87b1ce', 0, leaf(x, y, radians(a), 24, 5), 2)
    oval('c4d8e9', 2, 1087, 377, 97, 12)
    # 小狗低头看小鸡，耳朵与红围巾分开剪。
    line('ae5f38', 6, [(1131, 304), (1174, 294), (1192, 265), (1186, 254)], 24, 13)
    oval('fae6bb', 10, 1189, 254, 10, 13, -18)
    for i, x in enumerate([1056, 1126, 1031, 1104]):
        c, z = ('995436', 8) if i < 2 else ('cc773c', 19)
        oval(c, z, x, 342, 13, 35, 7)
        oval('fff3d6', z+6, x-7, 371, 17, 10)
    oval('e08c46', 16, 1091, 303, 66, 47, -4)
    blob('ed5e53', 25, [(1063, 261), (1112, 268), (1158, 245), (1151, 279), (1107, 289)])
    line('ffbf5a', 31, [(1131, 264), (1138, 281)], 8)
    oval('c63e37', 32, 1054, 276, 47, 16, -5)
    oval('f6a551', 37, 1046, 212, 68, 64)
    for x, a in [(990, 30), (1108, -30)]:
        oval('95502f', 44 if x > 1030 else 27, x, 205, 23, 50, a)
    oval('ffedc7', 46, 1024, 241, 42, 28)
    oval('442c2b', 52, 1019, 230, 14, 10)
    for d in [-1, 1]:
        line('633636', 55+d, [(1019, 235), (1019+d*4, 246), (1019+d*15, 246)], 3)
    for x in [1001, 1051]:
        eye(x, 202, 49, 11, -.28, .23)
    oval('ffd59b', 45, 1042, 169, 13, 7, -22)
    oval('ee8853', 49, 1073, 231, 9, 5)
    oval('c4d8e9', 4, 914, 382, 48, 8)
    for x in [898, 929]:
        line('d27535', 9, [(x, 347), (x, 378), (x+11, 379)], 6)
    oval('f69f36', 10, 872, 322, 10, 26, -49)
    oval('ffcd4e', 16, 907, 324, 46, 37)
    oval('fff19b', 20, 898, 331, 20, 13, -18)
    shape('ffc13b', 23, leaf(927, 257, radians(-137), 38, 12))
    oval('ffdc55', 27, 918, 275, 46, 44)
    eye(934, 268, 34, 9, .27, -.25)
    oval('ff9c52', 36, 921, 285, 9, 5)
    shape('f3862c', 34, [(957, 266), (980, 279), (956, 286)])


def snow_near():
    shape('a7cae2', 2, ridge([(175, 355), (610, 423), (926, 475), (1255, 435), (1490, 346)]))
    shape('e2f4fb', 16, ridge([(90, 455), (503, 485), (892, 429), (1093, 423), (1449, 455)]))
    for x, y, h in [(110, 410, 304), (237, 428, 223), (1383, 454, 207), (1513, 427, 314)]:
        fir(x, y, 20, h, '416779')
    for x, y in [(120, 424), (493, 482), (670, 455), (1376, 424), (1480, 412)]:
        for i, (dx, dy) in enumerate([(-41, 78), (14, 40), (46, 49)]):
            line('604854', 65+i*2, [(x, y), (x+dx, y-dy)], 6, 2)
            for j, (a, b) in enumerate([(-9, -5), (6, -13), (8, 3)]):
                oval('d74847', 72+j*4, x+dx+a, y-dy+b, 8)
            oval('fffefa', 86, x+dx+5, y-dy-19, 9, 4)


SCENES = {'crow': [crow_far, meadow, crow_drinks, wildflowers],
          'pond': [pond_far, pond, frog, pond_near],
          'falls': [falls_far, cliffs, cascade, poet],
          'snow': [snow_far, forest, painters, snow_near]}
folder, name, *layers = sys.argv[sys.argv.index('--')+1:]
studio(26, 1.5)
for i, paint in enumerate(SCENES[name]):
    if not layers or str(i) in layers:
        paint()
        shoot(f'{folder}/{name}-{i}.png')
