"""数学老师首页的四张纸雕课景。各层独立移动，算珠与算档、车轮与连杆永远留在同一层。
不写具体算式、比分、里程或地名，供同类课文共用。依赖 Pillow 和 NumPy。
在仓库根运行 python3 scripts/scenery/math_topics.py [场景名 ...] [--preview 预览目录]
"""
import argparse
from math import cos, radians, sin
from pathlib import Path

from papercraft import H, W, arc, shade, star
from subjects import (AQUA, BLUE, CREAM, GOLD, GREEN, INK, JADE, RED, WHITE,
                      bench, cloud, cube, outdoors, pencil, render, tree, window)

WOOD, BRASS, NAVY = 'a85a37', 'ffcc62', '28536b'


def abacus(p):
    with p.at(993, 245, angle=-4):
        p.box('793e2e', -199, -128, 398, 260, 15, 7, 12)
        p.box('d58046', -194, -126, 388, 252, 12, 3)
        p.box('8e452f', -177, -108, 354, 216, 7, 1)
        p.box('285465', -173, -106, 346, 212, 4, 1)
        for i, c in enumerate([RED, GOLD, AQUA, RED, GOLD, AQUA, RED]):
            x = (i-3)*49
            p.line('e5c597', [(x, -106), (x, 105)], 7, 2)
            p.line('ffebc1', [(x-2, -106), (x-2, 105)], 2, 0)
            # 一档一颗上珠、四颗下珠，算珠都离开横梁。
            for y in [-92, 8, 32, 56, 80]:
                p.oval(shade(c, .86), x, y+3, 21, 10, 2)
                p.oval(c, x, y, 21, 10, 2)
                p.oval(shade(c, 1.27), x-5, y-3, 10, 2.5, 0)
        p.box(WOOD, -182, -47, 364, 19, 4, 3)
        p.box('efac63', -182, -47, 364, 11, 3, 1)
        for x in [-147, 0, 147]:
            p.oval(CREAM, x, -39, 4, d=1)
        for j in [-1, 1]:
            for k in [-1, 1]:
                p.line(BRASS, [(j*186, k*91), (j*186, k*118), (j*158, k*118)], 13, 2)
                p.oval(WOOD, j*186, k*118, 3, d=1)


def digits(far, mid, p):
    window(far, 290, 52, 315, 228)
    window(far, 1238, 69, 223, 216)
    far.box('cd854c', 726, 68, 464, 15, 6, 3)
    for x, c, r, y in [(758, RED, 18, 133), (869, JADE, 11, 109), (1062, RED, 13, 106), (1148, GOLD, 11, 115)]:
        far.line('b38859', [(x, 79), (x, y)], 2, 0)
        star(far, c, x, y, r, 5, 12, 2)
    # 桌上的彩铅和靠旁的积木在后面，前景两块积木随桌面移得更多。
    for angle, c in [(-18, JADE), (-6, RED), (9, '5380ac'), (17, GOLD)]:
        pencil(mid, 1252, 275, c, angle)
    mid.box('29827c', 1194, 214, 115, 145, 18, 4)
    mid.box('79cdbc', 1188, 204, 127, 24, 9)
    mid.box(AQUA, 1204, 228, 13, 104, 6, 1)
    star(mid, 'ffd278', 1259, 279, 29, 5, 12, 2)
    abacus(mid)
    bench(p, 365, 'e7ae71')
    for x, y, c, sign in [(753, 247, RED, '+'), (733, 333, BLUE, '−'),
                          (828, 337, JADE, '×'), (1138, 318, 'ea9739', '÷')]:
        cube(p, x, y, 81, 81, c, 19)
        with p.at(x+40, y+40, angle=45 if sign == '×' else 0):
            p.line(CREAM, [(-22, 0), (22, 0)], 11, 2)
            if sign in ('+', '×'):
                p.line(CREAM, [(0, -22), (0, 22)], 11, 2)
            if sign == '÷':
                for dy in [-19, 19]:
                    p.oval(CREAM, 0, dy, 6, d=2)
    for x, y, c in [(1093, 401, RED), (1226, 406, JADE), (1262, 387, GOLD)]:
        p.oval(c, x, y, 18, 17, 3, 6)
        p.oval(shade(c, 1.34), x-6, y-6, 5, 3, 0)


def clock(p, x, y):
    with p.at(x, y, .8):
        p.oval('274761', 0, 0, 78, d=6)
        p.oval(BRASS, 0, 0, 69)
        p.oval('fff6d9', 0, 0, 61, d=2)
        for a in range(0, 360, 30):
            with p.at(0, 0, angle=a):
                p.line(NAVY, [(0, -54), (0, -43 if a%90 == 0 else -49)], 5 if a%90 == 0 else 4, 1)
        p.line(INK, [(0, 0), (-24, -17)], 9, 2)
        p.line('c44a3c', [(0, 0), (33, -20)], 6, 2)
        p.oval(RED, 0, 0, 8)
        p.oval(CREAM, 0, 0, 3, d=1)


def train(p):
    # 小火车的窗、车灯和轮子都是独立小纸片。
    with p.at(975, 308):
        p.box(NAVY, -318, 5, 567, 29, 9)
        p.box('21998f', -332, -76, 252, 98, 10, 4)
        p.box('d64939', -332, -12, 252, 19, 6)
        p.box(BRASS, -341, -85, 270, 16, 7)
        p.box('37798b', -343, -96, 274, 16, 7)
        for x in [-302, -237, -172]:
            p.box(CREAM, x, -62, 51, 42, 7, 2)
            p.box('76bed0', x+5, -57, 41, 32, 6, 1)
            p.line(WHITE, [(x+12, -38), (x+23, -50)], 4, 0)
        p.box('be443e', -48, -131, 137, 141, 9, 5)
        p.box(RED, -46, -124, 132, 132, 8, 3)
        p.box(BRASS, -59, -144, 155, 19, 7)
        p.box(NAVY, -66, -153, 169, 15, 8)
        p.box('893f34', -27, -108, 76, 69, 12)
        p.box('ffdf8e', -25, -110, 73, 66, 10)
        p.box('71b7c3', -18, -103, 59, 52, 8)
        p.line('c5f3ed', [(-6, -77), (8, -92)], 6)
        p.line('fae5ae', [(12, -101), (12, -51)], 4)
        p.box('4c6576', 171, -111, 39, 61, 8)
        p.cut(NAVY, [(155, -140), (226, -140), (210, -101), (171, -101)], 3)
        p.box(RED, 151, -147, 80, 15, 6)
        p.box('278f8c', 65, -76, 181, 88, 23, 5)
        p.box('6fc7ba', 78, -69, 146, 16, 7, 1)
        for x in [86, 196]:
            p.box(GOLD, x, -78, 18, 89, 6, 2)
            p.box('ffe19c', x+2, -72, 6, 62, 3, 1)
        p.box(NAVY, 226, -76, 26, 89, 8)
        p.box('af572d', 240, -62, 30, 37, 11)
        p.box(BRASS, 255, -66, 19, 44, 8)
        p.box(CREAM, 263, -61, 11, 32, 5, 1)
        p.box('d45242', -59, 4, 328, 23, 7, 4)
        p.cut('cb5845', [(234, 27), (255, 27), (296, 79), (235, 79)], 3)
        for x in [245, 266]:
            p.line(BRASS, [(x-4, 48), (x+12, 74)], 5)
        for x, r in [(-286, 28), (-131, 28), (1, 44), (102, 39), (200, 30)]:
            y = 81-r
            p.oval('243d55', x, y, r, d=5)
            p.oval(BRASS, x, y, r*.78, d=2)
            p.oval('c94f41', x, y, r*.66, d=2)
            for a in range(0, 180, 45):
                t = radians(a)
                p.line('fb9e5f', [(x+k*r*.6*cos(t), y+k*r*.6*sin(t)) for k in [-1, 1]], 4)
            p.oval(NAVY, x, y, r*.31, d=2)
            p.oval(WHITE, x, y, 5, d=1)
        p.line('bdd1d7', [(1, 51), (102, 56)], 11, 2)
        for x, y in [(1, 51), (102, 56)]:
            p.oval(INK, x, y, 6, d=1)
        for x, y, s in [(194, -166, 9), (176, -185, 14), (146, -204, 20)]:
            p.oval('fffdf1', x, y, s, d=2)
        cloud(p, 106, -230, .51)


def station(far, mid, p):
    outdoors(far)
    for x, y, s, c in [(345, 395, 1.11, '73b895'), (479, 395, .87, 'a9c96d'),
                       (1259, 393, .91, '76bc93'), (1463, 389, 1.3, '5ba489')]:
        tree(far, x, y, s, c)
    for x in [588, 696]:
        mid.box(WOOD, x, 119, 18, 264, 3)
        mid.line('af6937', [(x+8, 175), (x+52, 128)], 10, 2)
    mid.cut('c6523d', [(491, 128), (536, 73), (699, 73), (759, 128)], 4)
    mid.box('f5975d', 485, 118, 280, 21, 5, 3)
    mid.box('426882', 818, 154, 24, 227, 6, 5)
    clock(mid, 830, 154)
    mid.box('deaa66', 0, 359, W, H-359)
    p.box('adc69e', -1, 413, W+2, H-410)
    for x in range(-1, W, 72):
        p.cut('91633f', [(x, 392), (x+29, 392), (x+53, 436), (x+14, 436)], 3)
    p.box('465963', 0, 389, W, 20, d=3)
    p.box('abc9cf', 0, 389, W, 6, d=1)
    train(p)


def pine(p, x, y, s, c):
    with p.at(x, y, s):
        p.box('894b32', -6, -60, 12, 62, 3)
        for i, r in enumerate([45, 37, 28]):
            h = -25-29*i
            p.cut(shade(c, 1+i*.09), [(0, h-69), (r, h), (-r, h)], 3)
            p.cut(shade(c, .84+i*.09), [(0, h-66), (r-1, h), (0, h)], 1)


def compass(p, x, y):
    with p.at(x, y, angle=18):
        p.line('a86133', arc(0, -97, 19, 19, 0, 360), 11, 4)
        p.line(BRASS, arc(0, -98, 18, 18, 0, 360), 6, 2)
        p.box(GOLD, -17, -91, 34, 21, 5)
        p.oval('bd6a32', 0, 0, 86, d=7, lift=10)
        p.oval('ffd05e', 0, -3, 84, d=3)
        p.oval('ffe395', 0, -3, 77, d=2)
        p.oval(NAVY, 0, -3, 72, d=2)
        p.oval('fff4cf', 0, -3, 65, d=1)
        for a in range(0, 360, 15):
            with p.at(0, -3, angle=a):
                p.line(NAVY, [(0, -58), (0, -48 if a%45 == 0 else -54)], 3, 0)
        star(p, 'e7cea1', 0, -3, 43, 4, 45)
        star(p, 'c7a26a', 0, -3, 46, 4)
        for k, c in [(1, BLUE), (-1, RED)]:
            p.cut(c, [(-15, -3), (0, k*57-3), (15, -3)], 3)
            p.cut(shade(c, .76), [(0, -3), (0, k*57-3), (15, -3)], 1)
        p.oval('ffd270', 0, -3, 12, d=2)
        p.oval('733c29', 0, -3, 6, d=1)


def folded_map(p):
    # 地图的折页沿中缝相连。格线、河和小路共用折页坐标，在折处也能对齐。
    w, h, rise = 146, 250, 30

    def point(a, b):
        return a, b + rise * abs((a/w) % 2 - 1)

    def path(pairs):
        return [point(a, b) for a, b in pairs]

    for i, c in enumerate(['fff2c3', 'eadca6', 'fff2c2']):
        x = i*w
        p.cut(WHITE, path([(x, 0), (x+w, 0), (x+w, h), (x, h)]), 6, 8)
        p.cut(c, path([(x, 10), (x+w, 10), (x+w, h-10), (x, h-10)]), 2)
        for j in range(5):
            y = 29+j*47
            p.line(shade(c, .85), path([(x, y), (x+w, y)]), 1.5, 0)
        for j in range(3):
            xx = x + w*(j+.5)/3
            p.line(shade(c, .85), path([(xx, 10), (xx, h-10)]), 1.5, 0)
    river = path([(23, 18), (75, 60), (77, 95), (121, 123), (146, 124), (181, 115),
                  (225, 143), (235, 178), (280, 198), (292, 198), (370, 220)])
    p.line('6eb7c2', river, 27, 1)
    p.line('99d8db', river, 20, 0)
    for x, y, s in [(38, 114, .27), (58, 121, .33), (116, 67, .35),
                    (141, 63, .27), (169, 72, .38), (241, 218, .32),
                    (137, 209, .23), (390, 92, .36), (411, 91, .27)]:
        pine(p, *point(x, y), s, '499671')
    # 虚线走到木桥两端，上桥后继续向地标延伸。
    route = path([(81, 164), (136, 162), (174, 190), (196, 179), (190, 146),
                  (175, 97), (215, 74), (253, 90), (276, 79)])
    for (x, y), (xx, yy) in zip(route, route[1:]):
        n = max(1, round(abs(complex(xx-x, yy-y))/15))
        for j in range(n):
            p.line('bd5d3c', [(x+(xx-x)*a/n, y+(yy-y)*a/n) for a in (j, j+.39)], 5, 0)
    with p.at(*point(181, 117), angle=-17):
        for x in [-12, 12]:
            p.line(WOOD, [(x, -24), (x, 24)], 6, 1)
        for yy in range(-20, 23, 10):
            p.box('e7a458', -17, yy-4, 34, 8, 2, 1)
    with p.at(*point(70, 180)):
        p.oval('d2c385', 0, 0, 40, 11, 1)
        p.cut('d4723e', [(-29, -1), (0, -54), (45, -5), (10, 5)], 2)
        p.cut('ffa538', [(-33, 3), (0, -54), (16, 3)], 3)
        p.cut('7a4a42', [(-20, 4), (-5, -28), (7, 4)], 1)
        p.line('885338', [(0, -49), (0, -79)], 3)
        p.cut(RED, [(1, -79), (29, -72), (1, -63)], 2)
    with p.at(*point(277, 79)):
        p.oval('db8040', 0, 2, 14, 6, 1)
        p.cut('e45447', arc(0, -57, 36, 36, 151, 389) + [(0, 0)], 4, 7)
        p.oval('bc3c3d', 0, -58, 20, d=2)
        p.oval('fff6d9', 0, -58, 16, d=1)


def forest(far, mid, p):
    far.oval('ffe7a2', 1224, 124, 62)
    for x, y, s in [(189, 108, .74), (674, 139, .84), (1357, 88, .7)]:
        cloud(far, x, y, s)
    for x, y, s, c in [(168, 141, .98, '90c4ae'), (534, 83, 1.14, '85b9af'),
                       (901, 132, 1.06, 'add3ad'), (1353, 142, 1.25, '72b0ac')]:
        with far.at(x, y, s):
            far.cut(c, [(-386, 362), (0, 0), (374, 362)], 3)
            far.cut('fcf6d6', [(-87, 82), (0, 0), (83, 81), (40, 69),
                                (25, 85), (-6, 52), (-38, 78), (-41, 64)], 1)
    for x, y, s, c in [(302, 418, 1.5, '4e977c'), (568, 415, 1.1, '89b85e'),
                       (684, 411, 1.7, '579d76'), (753, 387, 1.3, '8cb663'),
                       (1283, 395, 1.89, '438c71'), (1367, 430, 1.24, '73a75c')]:
        pine(far, x, y, s, c)
    far.box('91be79', -8, 373, W+16, H-366)
    with mid.at(771, 111, angle=-1):
        folded_map(mid)
    p.cut('72a461', [(0, 430), (412, 404), (765, 427), (1186, 416), (W, 386), (W, H), (0, H)], 3)
    pine(p, 737, 424, .79, '297965')
    pine(p, 776, 434, .47, GREEN)
    compass(p, 1147, 324)


def stadium(far, mid):
    for x, y, s in [(129, 142, .9), (619, 163, .6), (895, 113, .83), (1339, 146, 1.06)]:
        cloud(far, x, y, s)
    far.box('8fbcb3', 0, 258, W, 98, d=2)
    far.box('ffeab8', 0, 249, W, 14, d=2)
    for i, c in enumerate([AQUA, '80aacc', '59a799']):
        for x in range(10, W, 69):
            far.box(c, x, 270+i*24, 56, 21, 5, 1)
    for x in [543, 1390]:
        far.line('70919b', [(x, 258), (x, 143)], 13, 2)
        with far.at(x, 139, angle=-8 if x < 800 else 8):
            far.box('7198a1', -48, -34, 96, 68, 8)
            for i in [-1, 0, 1]:
                for j in [-13, 13]:
                    far.oval(CREAM, i*27, j, 10, d=1)
    # 一条彩旗顺着看台悬挂。前后两根竖杆固定到中景的草地。
    for x in [650, 1304]:
        mid.box(WOOD, x-5, 79, 10, 283, 4)
        mid.oval(GOLD, x, 74, 12)
    line = [(650+x*54.5, 83+35*sin(radians(x*15))) for x in range(13)]
    mid.line(CREAM, line, 4)
    for i, ((x, y), (xx, yy)) in enumerate(zip(line, line[1:])):
        mid.cut([JADE, GOLD, RED, BLUE][i%4], [(x+4, y+2), (xx-4, yy+2), (x+20, y+42)], 2)
    mid.box('9bc871', 0, 332, W, H-332)
    mid.box('df7954', 0, 372, W, H-372, d=2)
    for y in [379, 433, 510, 608]:
        mid.line('fff3d9', [(0, y), (W, y)], 5, 0)
    for x in [340, 650, 1250, 1520]:
        mid.line('fff3d9', [(x, 375), (x+(x-800)*.37, H)], 5, 0)


def trophy(p):
    for k in [-1, 1]:
        p.line('c97d2e', [(k*51, -85), (k*89, -85)] +
               [(k*x, y) for x, y in arc(32, -78, 57, 57, 0, 80)], 13, 4)
        p.line(BRASS, [(k*51, -89), (k*89, -89)] +
               [(k*x, y) for x, y in arc(32, -82, 57, 57, 0, 80)], 9, 2)
    p.box('a75535', -66, 68, 132, 34, 6)
    p.box('794433', -74, 94, 148, 13, 6)
    p.box('fdd182', -36, 75, 72, 17, 3, 1)
    p.box('ed9a2d', -13, -7, 26, 63, 5, 3)
    p.oval(BRASS, 0, 4, 26, 11, 2)
    p.cut('e9912c', [(-44, 67), (-19, 39), (19, 39), (44, 67)], 3)
    p.box('ffd65e', -54, 58, 108, 11, 5)
    p.cut('efaa2e', [(-63, -95), (63, -95)] + arc(0, -62, 63, 69, 0, 180), 4)
    p.cut('ffca41', [(-62, -95), (52, -95)] + arc(-5, -62, 57, 65, 0, 180), 3)
    p.line('fff0a9', [(-50, -82), (-50, -56), (-46, -41)], 9, 1)
    p.box('ffdf67', -72, -104, 144, 17, 8, 3)
    star(p, 'df7726', 0, -48, 37, 5, 0, 2)
    star(p, 'ffea8a', 0, -49, 28, 5, 0, 2)


def sports(far, mid, p):
    stadium(far, mid)
    # 数据板只保留示意图案，没有数字、刻度或队名。
    for x in [869, 1051]:
        mid.box(WOOD, x, 296, 20, 81, 4)
    with mid.at(965, 248):
        mid.box(WOOD, -158, -98, 316, 196, 15, 6)
        mid.box('efb05a', -151, -91, 302, 182, 12)
        mid.box('296767', -141, -81, 282, 162, 8)
        for y in [-35, 4, 42]:
            mid.line('477f79', [(-100, y), (107, y)], 2, 0)
        for i, (h, c) in enumerate([(55, 'f48963'), (103, 'ffd05b'), (72, '82d0bb'), (83, '70b9e2')]):
            x = -80 + i*49
            mid.box(c, x, 51-h, 32, h, 4, 3)
            mid.box(shade(c, 1.18), x+4, 56-h, 5, h-13, 2, 1)
        mid.line(CREAM, [(-102, -58), (-102, 53), (115, 53)], 5, 1)
    with p.at(1166, 275):
        trophy(p)
    for x, y, r in [(1068, 151, 16), (1138, 131, 9), (1286, 253, 17), (1258, 286, 9)]:
        star(p, WHITE, x, y, r)
    p.oval('af593d', 811, 412, 88, 12, 0)
    with p.at(824, 345, angle=24):
        p.oval('ec803e', 0, 0, 69, d=5)
        p.line('7e3f31', [(-67, 0), (67, 0)], 5)
        p.line('7e3f31', [(0, -67), (0, 67)], 5)
        for k in [-1, 1]:
            p.line('7e3f31', [(k*x, y) for x, y in arc(91, 0, 61, 68, 137, 223)], 5)
        p.line('ffa668', arc(0, 0, 57, 57, 204, 229), 6, 1)
    with p.at(916, 377, angle=-14):
        p.oval('fffae6', 0, 0, 42, d=3)
        for k in [-1, 1]:
            seam = [(k*x, y) for x, y in arc(59, 0, 45, 52, 139, 221)]
            p.line('d85341', seam, 2, 0)
            for x, y in seam[4::7]:
                p.line('d85341', [(x-4, y-2), (x+4, y+2)], 2, 0)


SCENES = {
    'map': (forest, 'b7e1d8', 'fff4d1'),
    'sports': (sports, 'bddff4', 'fff4cc'),
    'digits': (digits, 'f5d8b5', 'fff3dc'),
    'station': (station, 'bcdfee', 'fff1c9'),
}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    for name in args.names or SCENES:
        render(name, args.preview, SCENES)
