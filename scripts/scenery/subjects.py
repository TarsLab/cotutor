"""重画孩子端数学、英语首页的纸雕小景。依赖 Pillow、NumPy，在仓库根运行
python3 scripts/scenery/subjects.py [场景名 ...] [--preview 预览目录]
画稿始终按 1560×660 输出，景深和不同屏宽的取景交给 home-scene.ts。
"""
import argparse
from math import cos, radians, sin
from pathlib import Path

from PIL import Image

from papercraft import H, W, Paper, arc, color, shade, star

CREAM, WHITE, GOLD, RED, INK = 'fff3ce', 'fffaf0', 'f7b640', 'ed6550', '304d5d'
JADE, AQUA, BLUE, GREEN = '31978b', '69c7ba', '4c8eb7', '77ae65'
OUT = Path(__file__).resolve().parents[2] / 'assets/scenery'


def cloud(p, x, y, scale):
    with p.at(x, y, scale):
        pts = arc(-55, -4, 32, 26, 90, 270)
        pts += arc(-13, -17, 44, 39, 194, 346)
        pts += arc(48, -3, 38, 25, 242, 450)
        p.cut('fffaf0', pts, 2, 4)


def outdoors(p):
    for x, y, scale in [(115, 170, .7), (426, 105, .87), (731, 163, .63), (1028, 113, .68),
                        (1343, 186, 1.21), (1538, 81, .5)]:
        cloud(p, x, y, scale)
    for x, y, w, c in [(215, 255, 420, 'b1d7b5'), (695, 274, 278, 'c2dca6'),
                        (1160, 235, 430, 'a0d1c1'), (1534, 286, 321, '94c6b3')]:
        p.oval(c, x, y + 271, w, 271)


def tree(p, x, y, s, c):
    with p.at(x, y, s):
        p.oval(c, 0, -110, 58, 86, 4)
        p.line('995933', [(0, 0), (0, -140)], 10, 2)
        p.line('995933', [(-28, -114), (0, -81), (24, -105)], 7, 1)
        for x1, y1 in [(-21, -148), (14, -162), (31, -132), (-36, -96)]:
            p.oval(shade(c, 1.2), x1, y1, 5, 8, 1)


def bench(p, y, c='ebbe87'):
    p.box(c, -25, y, W+50, 370, d=2)
    for yy in [y+46, y+126, y+239]:
        p.line(shade(c, .89), [(0, yy), (W, yy)], 3, 0)
        p.line(shade(c, 1.1), [(0, yy+4), (W, yy+4)], 2, 0)
    for xx, yy, ll in [(116, 70, 93), (425, 35, 125), (785, 106, 38), (1287, 92, 68), (589, 65, 50)]:
        p.line(shade(c, .92), [(xx, y+yy), (xx+ll, y+yy)], 3, 0)


def cube(p, x, y, w, h, c, side=23):
    with p.at(x, y):
        t = -side * .6
        p.cut(shade(c, .79), [(w-3, 0), (w+side, t), (w+side, h+t), (w-3, h+1)], 3)
        p.cut(shade(c, 1.2), [(0, 1), (side, t), (w+side, t), (w, 1)], 2)
        p.box(c, 0, 0, w, h, 3, 2)


def blocks(far, mid, p):
    outdoors(far)
    for x, y, s, c in [(174, 420, 1.05, '7fc0a3'), (250, 415, .76, 'b2cb76'),
                        (628, 403, .85, '86bf84'), (701, 385, .64, 'a0cd87'),
                        (1385, 391, 1.1, '61ad94'), (1440, 391, .66, 'a6ca68')]:
        tree(mid, x, y, s, c)
    # 桁架吊车，滑轮、吊钩和吊起的积木放在同一层，拖动不会拉开。
    with mid.at(1174, 129):
        for i in range(5):
            y = 26 + i*50
            mid.line('de8834', [(-16, y), (16, y+25), (-16, y+50)], 8, 2)
        for x in [-23, 10]:
            mid.box('efac39', x, 14, 14, 271, 3)
        mid.line(INK, [(-167, 6), (-5, -58), (95, 3)], 5)
        mid.line(GOLD, [(-33, 0), (-6, -58), (18, 1)], 11, 2)
        mid.box('dd8f42', -195, 1, 310, 24, 4)
        for i in range(9):
            x = -190 + i*33
            mid.cut('ffcd58', [(x, 4), (x+29, 4), (x+14, 20)], 1)
        mid.box('506274', 59, 21, 59, 46, 5)
        mid.box(GOLD, -36, -7, 88, 81, 11)
        mid.box(INK, -26, 2, 68, 51, 7)
        mid.box('8ed4db', -21, 7, 58, 41, 5, 1)
        mid.line(WHITE, [(-13, 31), (2, 15)], 4, 0)
        mid.line(INK, [(13, 7), (13, 49)], 5)
        for x in (-21, 36):
            mid.oval(RED, x, 63, 4, d=1)
        mid.line(INK, [(-157, 18), (-157, 42)], 4)
        mid.oval(INK, -157, 13, 14)
        mid.oval(RED, -157, 13, 7, d=1)
        mid.line(INK, [(-157, 35)] + arc(-150, 40, 8, 8, 183, 0), 5)
        mid.line('a96b45', [(-191, 66), (-153, 48), (-112, 66)], 4)
        cube(mid, -195, 71, 68, 58, AQUA, 19)
        mid.box('f9d27a', -172, 71, 15, 58, d=1)
    bench(p, 369)
    p.oval('c2915a', 1024, 398, 259, 19, 0)
    # 屋顶、拱门与城垛用不同形状；不放题目中的指定堆法。
    cube(p, 840, 303, 85, 83, BLUE)
    cube(p, 840, 221, 85, 80, GOLD)
    p.oval('c4753d', 882, 261, 24)
    p.oval('526071', 882, 260, 19, d=1)
    p.line('ffdf9a', [(882, 239), (882, 282)], 4)
    p.line('ffdf9a', [(862, 260), (902, 260)], 4)
    p.cut('bb4b44', [(884, 143), (911, 130), (966, 205), (941, 220)], 3)
    p.cut(RED, [(825, 220), (883, 141), (941, 220)], 4)
    p.line('fff4ca', [(882, 145), (882, 91)], 5)
    p.cut('ec6956', [(883, 90), (938, 105), (883, 122)], 3)
    with p.at(928, 300):
        p.cut('ac4c34', [(131, 1), (154, -12), (154, 74), (131, 88)], 3)
        p.cut('ff9973', [(0, 0), (22, -13), (154, -13), (131, 1)], 2)
        p.cut('e86c49', [(0, 88), (0, 0), (132, 0), (132, 88), (112, 88)] +
              arc(66, 72, 46, 46, 0, -180) + [(20, 88)], 3)
    cube(p, 1063, 309, 80, 80, JADE)
    cube(p, 1063, 232, 80, 75, '75b6d7')
    star(p, CREAM, 1103, 269, 24, 5)
    for x in [1063, 1111]:
        cube(p, x, 203, 32, 28, GOLD, 21)
    cube(p, 768, 354, 61, 55, AQUA, 16)
    cube(p, 1175, 338, 71, 72, 'f6b549')
    p.oval(RED, 1178, 391, 36)
    p.oval('ffb99a', 1167, 376, 10, 6, 1)
    star(p, WHITE, 790, 277, 18)
    star(p, GOLD, 812, 241, 9)


def window(p, x, y, w, h):
    with p.at(x, y):
        p.box('c38b67', -10, -10, w+20, h+20, 18, 6)
        p.box('fff8dc', -5, -5, w+10, h+10, 14, 3)
        p.box('a0dbe6', 4, 4, w-8, h-8, 12, 2)
        cloud(p, .32*w, .42*h, min(.8, w/300))
        cloud(p, .74*w, .68*h, min(.64, w/340))
        p.line('fff2cd', [(w/2, 0), (w/2, h)], 13, 2)
        p.line('fff2cd', [(0, h*.54), (w, h*.54)], 13, 2)
        p.box('d89760', -23, h+3, w+46, 17, 6, 5)


def fruit(p, x, y, c, s=1, angle=0):
    with p.at(x, y, s, angle):
        p.oval(c, 0, 1, 24, 23, 3)
        p.line('885335', [(0, -17), (0, -29)], 4)
        with p.at(9, -24, angle=-26):
            p.oval('75ac58', 0, 0, 12, 6, 2)
        with p.at(-12, -8, angle=41):
            p.oval('fff2bc', 0, 0, 3, 6, 0)


def berry(p, x, y, s=1, angle=0):
    with p.at(x, y, s, angle):
        p.cut('ed5048', arc(-6, -5, 13, 13, 170, 306) +
              arc(6, -5, 13, 13, 234, 371) + arc(0, 14, 9, 8, 30, 150), 3)
        p.cut('74a44e', [(-14, -12), (-5, -16), (-7, -22), (0, -19), (7, -23),
                          (6, -16), (15, -10), (4, -12), (0, -6), (-5, -13)], 1)
        for xx, yy in [(-10, -3), (9, -4), (0, 1), (-6, 8), (5, 10)]:
            p.oval('ffe9a8', xx, yy, 1.5, 2, 0)


def kitchen(far, mid, p):
    window(far, 488, 51, 308, 253)
    window(far, 1270, 52, 236, 259)
    for x in range(0, W+1, 75):
        far.box('faeee0', x, 340, 71, 58, 5, 1)
    mid.box('bf7750', 830, 80, 378, 14, 4, 3)
    for x, c in [(844, 'eb935a'), (912, '77bdb9'), (1115, 'bd805c')]:
        mid.box(c, x, 23, 52, 53, 9)
        mid.box('a2654c', x-2, 17, 56, 9, 4)
        mid.box(CREAM, x+11, 39, 30, 20, 7, 1)
    for i, x in enumerate([883, 938, 1002]):
        mid.oval('a65c38', x, 101, 7)
        with mid.at(x, 116, angle=[9, -4, -12][i]):
            mid.line('ce8048', [(0, -12), (0, 49)], 10, 2)
            if i == 0:
                mid.oval('eda96a', 0, 55, 20, 26)
            elif i == 1:
                mid.box('e39861', -17, 32, 34, 45, 9)
                for dx in [-8, 0, 8]:
                    mid.line('aa5c3c', [(dx, 43), (dx, 65)], 3, 0)
            else:
                for r in [18, 8]:
                    mid.line('81909a', arc(0, 54, r, 27, 0, 360), 4)
                mid.box(AQUA, -7, -7, 14, 42, 4)
    for x in [174, 715, 1341]:
        mid.box('de8c59', x, 257, 76, 114, 15, 4)
        mid.box(CREAM, x-3, 249, 82, 16, 6)
        mid.box('fff1c3', x+13, 286, 50, 43, 13, 1)
        star(mid, RED, x+38, 308, 16, 5)
    bench(p, 350, 'e3ad72')
    with p.at(1004, 408, angle=-3):
        p.box('fff4d8', -307, -51, 618, 131, 15)
        for x in range(-292, 300, 50):
            p.box('f3b19a', x, -51, 22, 131, d=0)
        for y in [-39, 10, 59]:
            p.box('eea18e', -307, y, 618, 19, d=0)
            for x in range(-292, 300, 50):
                p.box('dc7a6c', x, y, 22, 19, d=0)
    with p.at(808, 345, .79, -22):
        p.box('935333', -15, -157, 30, 210, 14)
        p.box('e9ac66', -37, -109, 74, 132, 20, 4)
        p.box('ffd791', -24, -98, 11, 105, 5, 1)
    p.oval('58a8a4', 1015, 376, 185, 55, 7, 12)
    p.oval('95ddd0', 1015, 371, 184, 52, 3)
    p.oval('fff7df', 1015, 370, 165, 43, 2)
    # 整块蛋糕和提起的切片，切面上叠出蛋糕、奶油和果酱。
    def slice_of_cake(x, y, a, b):
        with p.at(x, y):
            for yy, c in [(81, 'c47944'), (68, 'efae61'), (50, 'fff1d1'),
                          (39, 'cf5254'), (31, 'e99c55'), (9, 'fff1d1'), (0, WHITE)]:
                pts = [(0, yy)] + arc(0, yy, 146, 58, a, b, 94)
                for edge in [1, -1]:
                    xx, yp = pts[edge]
                    p.cut(c, [(0, yy), (xx, yp), (xx, yp+17), (0, yy+17)], 1)
                p.cut(c, pts, 2)
    slice_of_cake(1005, 286, 46, 344)
    for a in range(46, 345, 15):
        x, y = 1005 + 135*cos(radians(a)), 286 + 55*sin(radians(a))
        p.oval('fff1ce', x, y+1, 13, 9, 1)
    for a in [213, 248, 285, 319, 154, 115, 76]:
        x, y = 1005 + 104*cos(radians(a)), 284 + 40*sin(radians(a))
        p.oval('ffe9c8', x, y, 26, 15, 2)
        berry(p, x, y-13, .95, a%29-15)
    p.oval('fff1c9', 1002, 284, 32, 16)
    berry(p, 1003, 264, 1.1)
    p.line('7d8c96', [(1060, 236), (1214, 241), (1246, 220)], 12, 2)
    p.line(JADE, [(1246, 221), (1310, 182)], 21, 3)
    slice_of_cake(1068, 151, -16, 46)
    berry(p, 1163, 132, 1.12, 13)
    for x, y, r in [(1082, 123, 13), (1095, 99, 7), (1233, 166, 12)]:
        star(p, WHITE, x, y, r)
    berry(p, 1212, 384, 1.06, 42)
    berry(p, 1247, 402, .84, -22)


def geometry(far, mid, p):
    window(far, 154, 62, 299, 246)
    window(far, 1253, 66, 257, 242)
    # 桌上立着方格纸画板，圆规的针和铅笔恰好落在圆心和圆周上。
    with mid.at(995, 218, angle=-3):
        mid.box('ba7843', -244, -163, 488, 334, 20, 7, 12)
        mid.box('edb675', -235, -154, 470, 315, 14)
        mid.box('fffbeb', -223, -142, 446, 290, 9)
        for x in range(-210, 217, 28):
            mid.line('bcdedc', [(x, -141), (x, 145)], 1.3, 0)
        for y in range(-120, 137, 28):
            mid.line('bcdedc', [(-221, y), (221, y)], 1.3, 0)
        for x in [-184, 184]:
            with mid.at(x, -134, angle=(-15 if x < 0 else 15)):
                mid.box('fdce71', -29, -13, 58, 29, 3, 1)
        mid.line('489bab', arc(-23, 33, 91, 91, 18, 360), 4, 0)
        mid.oval('d45543', -23, 33, 6, d=1)
        mid.line('516976', [(-16, 0), (60, 0)], 7, 2)
        mid.box('a45d42', 14, -8, 15, 16, 4)
        for k, c in [(-1, '436f8c'), (1, JADE)]:
            with mid.at(22.5, -104, angle=-k*18.38):
                mid.cut('495c64', [(-9, 111), (9, 111), (0, 144.5)], 2)
                mid.box(c, -12, 4, 24, 116, 5, 4)
                mid.line(shade(c, 1.36), [(-6, 25), (-6, 107)], 4, 1)
                mid.oval('ffd384', 0, 108, 7, d=1)
        mid.box(INK, 13, -137, 19, 39, 5)
        mid.oval(RED, 22.5, -104, 27, d=5)
        mid.oval('ffce6c', 22.5, -104, 14)
        mid.oval(INK, 22.5, -104, 6, d=1)
        for x, y, s in [(-159, -47, 18), (-129, -74, 9), (155, -38, 11)]:
            star(mid, GOLD, x, y, s)
    bench(p, 365, 'deae76')
    with p.at(768, 362, angle=-9):
        p.line('df8b37', [(0, 0), (0, -151), (160, 0), (0, 0)], 29, 4)
        p.line('ffd065', [(0, -4), (0, -155), (160, -4), (0, -4)], 24, 2)
        for x in range(0, 131, 10):
            p.line('af6430', [(x, -12), (x, -3 if x%50 else 2)], 2, 0)
        p.box('fef7da', -6, -24, 15, 15, d=1)
    with p.at(1058, 381, angle=-5):
        p.box('5cafa7', 0, -40, 244, 54, 6, 4)
        p.box('abdbbf', 6, -36, 232, 14, 4, 1)
        for i in range(22):
            p.line(INK, [(16+i*10, -34), (16+i*10, -24 if i%5 else -14)], 2, 0)
    with p.at(904, 410, angle=-4):
        p.cut('f4d6a5', [(0, -10), (-29, 0), (0, 10)], 2)
        p.cut(INK, [(-18, -4), (-30, 0), (-18, 4)], 1)
        p.box(RED, 0, -10, 179, 20, 3, 2)
        p.box('ff9c76', 0, -10, 179, 7, 3, 1)
        p.box('b6ced6', 143, -11, 16, 22, 2, 1)


def shop(far, mid, p):
    outdoors(far)
    for x, y, s, c in [(284, 390, 1.3, '88b99b'), (668, 408, .84, '92bc87'),
                        (1370, 410, 1.05, '87b988')]:
        tree(far, x, y, s, c)
    for x in [777, 1237]:
        mid.box('ae6743', x, 84, 28, 350, 6)
        mid.box('dd9a58', x, 84, 17, 350, 6, 2)
    mid.box('925139', 755, 95, 530, 48, 8)
    # 条纹雨棚与吊牌都随摊架走。吊牌画水果，不出现价格、合计或商品数量。
    for i in range(11):
        x = 718 + 55*i
        dx = (5-i)*5
        c = RED if i%2 == 0 else CREAM
        mid.cut(c, [(x+dx, 47), (x+dx+51, 47), (x+56, 116), (x, 116)], 2)
        mid.cut(shade(c, .94), [(x, 116), (x+55, 116)] +
                arc(x+27.5, 122, 27.5, 26, 0, 180), 3, 6)
    mid.box('a65d38', 740, 41, 559, 12, 5, 2)
    mid.line('84553b', [(851, 142), (832, 177), (877, 176), (851, 142)], 4)
    with mid.at(854, 208, angle=-9):
        mid.box('ba7947', -51, -35, 102, 70, 10, 5)
        mid.box('fff0bc', -45, -30, 90, 60, 8, 2)
        fruit(mid, 0, 4, RED, .91)
    bench(p, 358, 'dda05c')
    # 老式台秤，托盘内的水果与表盘、秤座一起移动。
    p.oval('a77442', 1014, 399, 116, 14, 0)
    p.box('217974', 971, 218, 86, 168, 19)
    p.box(JADE, 936, 363, 157, 35, 9, 6)
    p.box(AQUA, 925, 382, 178, 16, 7)
    p.oval('278c82', 1014, 317, 76, d=6)
    p.oval(GOLD, 1014, 317, 65, d=2)
    p.oval(CREAM, 1014, 317, 58, d=2)
    for a in range(-217, 42, 13):
        rr = 42 if (a+217)%65 == 0 else 47
        theta = radians(a)
        p.line(INK, [(1014+r*cos(theta), 317+r*sin(theta)) for r in (rr, 52)], 3, 0)
    p.cut(RED, [(1008, 314), (1041, 281), (1020, 322)], 2)
    p.oval(INK, 1014, 317, 9)
    p.box('e9b96b', 986, 342, 56, 12, 5, 1)
    for x, y, s in [(970, 209, 1.08), (1050, 204, 1.25), (1013, 184, 1.04), (1007, 216, 1)]:
        fruit(p, x, y, 'f8a73b', s, x%43-22)
    p.cut('89a7aa', arc(1014, 222, 100, 27, 0, 180), 3)
    p.box('dbebde', 908, 214, 212, 12, 6)
    for x0, y0, c in [(819, 361, RED), (1205, 353, '91bb58')]:
        with p.at(x0, y0):
            p.box('a76942', -87, -26, 174, 64, 6)
            for j in range(3):
                fruit(p, -51+j*50, -55-j%2*11, c, 1.07, (1-j)*18)
            for j in range(4):
                fruit(p, -66+j*44, -25, c, 1, (j-2)*16)
            for y in [-17, 16]:
                p.box('e6a662', -90, y, 180, 29, 4)
                for dx in [-76, 76]:
                    p.oval('985730', dx, y+14, 3, d=1)
            for dx in [-45, 45]:
                p.box('f7ca76', dx-7, -20, 14, 67, 3)
    fruit(p, 907, 399, 'eca435', .92, 28)
    with p.at(1115, 410, angle=-9):
        p.box('719d77', -51, -23, 103, 49, 4)
        p.box('bee3b3', -47, -19, 95, 41, 3, 1)
        p.oval('70b293', -3, 2, 17, 16, 1)
        star(p, CREAM, -3, 2, 11, 5)
        for x in [-40, 36]:
            p.box('84b697', x, -14, 5, 32, 2, 1)
    for x, y in [(1164, 413), (1164, 406), (1191, 424)]:
        p.oval('d98a36', x, y, 21, 11, 4, 3)
        p.oval('ffdc78', x, y-2, 20, 10, 2)
        p.oval('ffb64d', x, y-2, 14, 6, 1)


def pupil(p, x, y, s, girl):
    skin, hair = ('ffcb98', '563934') if girl else ('f6bd89', '344755')
    coat, bag = (RED, GOLD) if girl else (BLUE, JADE)
    with p.at(x, y, s):
        k = 1 if girl else -1
        p.oval('80a86a', 0, -1, 69, 10, 0)
        p.box(bag, -56 if girl else -3, -122, 59, 92, 17, 4)
        for j in [-1, 1]:
            p.line(skin, [(j*17, -58), (j*22, -13)], 17, 2)
            p.line('fff4d5', [(j*21, -23), (j*22, -13)], 18, 1)
            p.oval(INK, j*25, -9, 18, 10)
            p.line(WHITE, [(j*39, -5), (j*10, -5)], 4)
        p.box('455b72', -34, -67, 68, 26, 6)
        p.line(coat, [(k*28, -105), (k*57, -89), (k*75, -122)], 19, 3)
        p.oval(skin, k*77, -131, 11, 14, 2)
        p.oval(skin, k*68, -128, 5, 6, 1)
        p.line(coat, [(-k*27, -103), (-k*47, -60)], 19, 3)
        p.oval(skin, -k*47, -56, 11, d=2)
        p.cut(coat, [(-25, -123), (25, -123), (40, -57), (-40, -57)], 3)
        p.cut(CREAM, [(-17, -120), (0, -96), (17, -120)], 2)
        for j in [-1, 1]:
            p.line(bag, [(j*21, -119), (j*28, -76)], 8, 2)
        if girl:
            for j in [-1, 1]:
                p.oval(hair, j*53, -147, 21, 29, 3)
                p.oval(GOLD, j*50, -161, 10)
        p.oval(hair, 0, -166, 56, 58, 4)
        for j in [-1, 1]:
            p.oval(skin, j*47, -151, 10, 11, 1)
        p.oval(skin, 0, -160, 50, 49)
        with p.at(0, -197, angle=10*k):
            p.oval(hair, 0, 0, 51, 22, 2)
        with p.at(-k*31, -183, angle=-40*k):
            p.oval(hair, 0, 0, 27, 13, 2)
        for j in [-1, 1]:
            p.oval('ed947b', j*31, -141, 9, 5, 0)
            p.oval('3b3133', j*19+k*3, -157, 4, 6, 1)
            p.oval(WHITE, j*19+k*3+1, -159, 1.5, d=0)
        p.line('a44643', arc(3*k, -144, 10, 9, 22, 158), 3, 0)
        if girl:
            star(p, GOLD, -34, -187, 11, 5)
        else:
            with p.at(0, -201, angle=9):
                p.cut('ed9c35', arc(0, 0, 53, 34, 180, 360), 3)
                p.box('ffcb52', -69, -6, 123, 13, 6)
                p.oval('ee7246', -4, -34, 7)


def campus(far, mid, p):
    outdoors(far)
    for x, y, s, c in [(261, 389, 1.21, '7bae80'), (556, 391, .88, '97c586'),
                        (679, 387, 1.37, '75b196'), (1362, 363, 1.22, '67b090')]:
        tree(far, x, y, s, c)
    with mid.at(1011, 342):
        mid.box('edb466', -231, -157, 462, 167, 8)
        mid.box('fff2c6', -231, -88, 462, 13, 2)
        mid.box('c05443', -241, -166, 482, 17, 6)
        mid.cut('ec6e4e', [(-243, -166), (-203, -201), (203, -201), (243, -166)], 3)
        for x in [-202, -137, 94, 159]:
            for y in [-135, -61]:
                mid.box('fff4c5', x, y, 45, 40, 4)
                mid.box('528fa4', x+5, y+4, 35, 31, 2)
                mid.line(CREAM, [(x+22, y+4), (x+22, y+35)], 3)
        mid.box('fbd696', -75, -225, 150, 231, 4)
        mid.cut('f9c980', [(-76, -218), (0, -277), (76, -218)], 2)
        mid.line(RED, [(-86, -219), (0, -282), (86, -219)], 16, 5)
        mid.oval('a75e41', 0, -189, 44)
        mid.oval('fff4cb', 0, -189, 38)
        mid.line(INK, [(0, -215), (0, -189), (17, -180)], 5)
        mid.oval(RED, 0, -189, 5)
        mid.box('985941', -49, -111, 98, 116, 11)
        mid.box('525865', -40, -102, 80, 105, 7)
        mid.line('cd8a55', [(0, -101), (0, -1)], 6)
        mid.box('da6747', -60, -118, 120, 16, 6)
    mid.box('98c579', -5, 332, W+10, H-330)
    mid.cut('fadd9c', [(958, 338), (1055, 338), (1412, 672), (602, 672)], 2)
    for x0 in [746, 1264]:
        for x, y, r, c in [(-46, 318, 39, GREEN), (0, 302, 55, JADE), (39, 325, 37, 'aed364')]:
            mid.oval(c, x0+x, y, r)
    pupil(p, 900, 418, 1.03, True)
    pupil(p, 1122, 415, 1.05, False)
    for x in [749, 776, 1238, 1291]:
        y = 364 + x%35
        p.line('458952', [(x, y), (x-2, y-30)], 5, 1)
        for a in range(0, 360, 72):
            p.oval(CREAM, x-2+9*sin(radians(a)), y-30+9*cos(radians(a)), 7, d=1)
        p.oval(GOLD, x-2, y-30, 6, d=1)
    with p.at(779, 118, angle=-14):
        for i in range(7):
            p.line(WHITE, [(-182+24*i, 2*i), (-171+24*i, 2*i+1)], 4, 0)
        p.cut(WHITE, [(0, -36), (123, 2), (13, 36), (30, 4)], 3)
        p.cut('82bdd2', [(17, 38), (30, 4), (123, 2)], 1)
        p.cut('deeff0', [(17, 38), (59, 28), (123, 2)], 1)


def classroom(far, mid, p):
    window(far, 247, 57, 327, 247)
    window(far, 1294, 57, 208, 247)
    mid.box('aa6946', 705, 54, 549, 306, 18, 6)
    mid.box('edb76e', 712, 60, 535, 293, 13)
    mid.box('377b71', 726, 73, 507, 266, 8)
    mid.box('d58c4f', 693, 333, 573, 21, 4, 3)
    mid.line(WHITE, [(752, 320), (784, 320)], 8)
    mid.line('ffba9e', [(806, 320), (847, 320)], 8)
    for x, c, a, symbol in [(823, 'f5aa4c', -8, 0), (939, RED, 4, 1), (1051, '76b9d6', -4, 2)]:
        with mid.at(x, 151, angle=a):
            mid.box(c, -45, -49, 90, 98, 10, 4)
            mid.oval(CREAM, 0, -43, 5, d=1)
            if symbol == 0:
                mid.line(WHITE, [(-23, 29), (0, -26), (23, 29)], 10, 2)
                mid.line(WHITE, [(-14, 11), (14, 11)], 8, 2)
            elif symbol == 1:
                mid.line(WHITE, [(-16, -24), (-16, 28)], 10, 2)
                for y in [-11, 15]:
                    mid.line(WHITE, [(-16, y-13)] + arc(1, y, 17, 13, -90, 90) + [(-16, y+13)], 9, 2)
            else:
                mid.line(WHITE, arc(0, 2, 22, 27, 40, 320), 10, 2)
    for x, y, r in [(751, 167, 11), (1091, 222, 15), (915, 249, 16), (879, 274, 8), (978, 230, 8)]:
        star(mid, 'f5d37d', x, y, r, 5)
    bench(p, 352, 'dca66d')
    for x, y, w, c in [(866, 368, 218, RED), (889, 331, 212, GOLD), (875, 295, 186, BLUE)]:
        p.box(c, x, y, w, 36, 7)
        p.box('fff1c3', x+18, y+6, w-21, 23, 4, 1)
        p.line('d9bc84', [(x+45, y+18), (x+w-7, y+18)], 2, 0)
        p.box(shade(c, .84), x+4, y+2, 28, 30, 4)
    fruit(p, 995, 256, 'f15e4e', 1.55, 8)
    # 球面和倾斜底座用同一坐标；大陆只作示意。
    p.box('9d6439', 1136, 325, 26, 63, 6)
    p.oval('a56544', 1149, 382, 65, 15)
    p.oval('ebb452', 1149, 378, 55, 11, 2)
    with p.at(1149, 248, angle=22):
        p.line('e9b254', arc(0, 0, 103, 103, -90, 101), 11, 3)
        p.line(INK, [(0, -110), (0, 111)], 8, 3)
        p.oval('58a8ca', 0, 0, 91, d=6)
        for r in [34, 66]:
            p.line('9cd8da', arc(0, 0, r, 90, 0, 360), 2, 0)
        for y, r in [(0, 89), (-42, 79), (42, 79)]:
            p.line('9cd8da', [(r, y), (-r, y)], 2, 0)
        p.cut('9dc966', [(-79, -25), (-65, -52), (-43, -57), (-24, -69), (11, -61),
                         (44, -65), (68, -38), (46, -25), (41, -7), (21, -10), (20, 11),
                         (3, -3), (-8, -17), (-34, -9), (-38, -28), (-51, -24), (-63, -16)], 2)
        p.cut('bdd36b', [(-66, -7), (-35, -7), (-12, 12), (-24, 42),
                         (-31, 55), (-48, 48), (-55, 16), (-72, 12)], 2)
        p.cut('b2d363', [(36, 27), (71, 15), (69, 40), (54, 55), (37, 49)], 2)
    with p.at(813, 370):
        for i, c in enumerate([RED, GOLD, BLUE, GREEN, 'ed8a51']):
            with p.at(11*(i-2), -48, angle=(i-2)*11):
                p.box(c, -10, -81, 20, 118, 2)
                p.cut('ffdfab', [(-10, -81), (10, -81), (0, -110)], 2)
                p.cut(c, [(-4, -97), (4, -97), (0, -110)], 1)
        p.box(JADE, -52, -83, 104, 116, 10, 4)
        p.box(AQUA, -57, -86, 114, 18, 7)
        star(p, GOLD, 0, -20, 30, 5)


def balloon(p, x, y, size, c, letter, tilt):
    """字母是与气球一起裁的纸带，边缘、厚度和投影与下面的提篮一致。"""
    with p.at(x, y, size, tilt):
        for k in (-1, 1):
            p.line('805335', [(34*k, 57), (15*k, 117)], 3)
        p.box('bd6946', -18, 109, 36, 25, 6, 3)
        p.box('f6b959', -22, 105, 44, 10, 3, 2)
        p.cut(shade(c, .81), arc(0, -7, 84, 75, 150, 390) + [(21, 78), (-21, 78)], 5)
        for width, fill in [(67, 'fff2cb'), (55, c)]:
            p.cut(fill, arc(0, -6, width, 76, 154, 386) + [(width*.24, 78), (-width*.24, 78)], 2)
        p.box(GOLD, -22, 73, 44, 10, 4, 2)
        p.line('fff3d1', arc(0, -7, 75, 66, 196, 222), 5, 0)
        if letter == 'A':
            p.line(WHITE, [(-25, 25), (-2, -33), (2, -33), (25, 25)], 12, 2)
            p.line(WHITE, [(-17, 6), (17, 6)], 10, 2)
        elif letter == 'B':
            p.line(WHITE, [(-19, 25), (-19, -34), (4, -34)] +
                   arc(4, -20, 16, 14, -90, 90) + [(-17, -6), (6, -6)] +
                   arc(6, 9.5, 19, 15.5, -90, 90) + [(-19, 25)], 11, 2)
        else:
            p.line(WHITE, arc(2, -4, 27, 30, 44, 316), 12, 2)


def letters(far, mid, p):
    for x, y, s in [(61, 267, 1.36), (422, 205, .9), (711, 125, .77),
                    (1020, 240, .9), (1291, 145, .74), (1516, 269, 1.4)]:
        cloud(far, x, y, s)
    far.oval('ffe7a3', 275, 138, 60)
    for x, y, r in [(360, 110, 14), (745, 203, 18), (1100, 126, 14), (1231, 234, 19), (600, 253, 12)]:
        star(far, 'fffbca', x, y, r)
    for x, y, r in [(110, 308, 330), (537, 374, 342), (938, 353, 292), (1368, 314, 317)]:
        far.oval('9acdb3', x, y+213, r, 213)
    balloon(mid, 847, 246, .86, RED, 'A', -11)
    balloon(mid, 1132, 261, .81, JADE, 'C', 10)
    balloon(p, 995, 188, 1.01, '6465ab', 'B', 4)
    for x, y, s in [(301, 393, 1.7), (589, 349, 1), (790, 406, 1.38), (1064, 431, 1.66),
                    (1294, 380, 1.28), (1530, 405, 2.1)]:
        cloud(p, x, y, s)
    # 纸飞机后面断开的飞行轨迹
    for i in range(14):
        x = 118 + i*31
        p.line(WHITE, [(t, 305+19*sin(t/69)) for t in (x, x+12)], 4, 0)
    with p.at(599, 283, .91, -16):
        p.cut('ef9c40', [(-60, -35), (89, 0), (-39, 0)], 3)
        p.cut('bb603c', [(-39, 0), (89, 0), (-37, 37)], 2)
        p.cut('ffd362', [(-37, 37), (-12, 9), (89, 0)], 2)
        p.cut('ffbb40', [(-19, 6), (89, 0), (-68, 22)], 3)


def pencil(p, x, y, c, angle):
    with p.at(x, y, angle=angle):
        p.box(c, -11, -121, 22, 135, 2)
        p.box(shade(c, .81), 3, -121, 8, 135, 1, 1)
        p.cut('f8d096', [(-11, -121), (0, -155), (11, -121)], 1)
        p.cut(c, [(-4, -142), (0, -155), (4, -142)], 1)


def satchel(far, mid, p):
    window(far, 281, 49, 308, 234)
    for x in [716, 1254]:
        far.box('c2814c', x, 243, 245, 15, 6, 4)
        for i, c in enumerate(['c76449', 'e9ac4b', 'f3d891', '609c99', '779dcc']):
            h = [94, 84, 75, 99, 104][i]
            with far.at(x+32+30*i, 242, angle=12 if i == 4 else 0):
                far.box(c, -14, -h, 28, h, 4)
                far.box(CREAM, -11, -h+12, 22, 7, 2, 1)
    bench(mid, 330, 'e3b571')
    for x, c, a in [(443, '5da49a', -4), (1298, 'ce674d', 2), (1305, 'e6a343', -2)]:
        y = 322 if c != 'e6a343' else 275
        with mid.at(x, y, angle=a):
            mid.box(c, -103, -23, 206, 49, 8, 4)
            mid.box(CREAM, -84, -18, 188, 36, 4, 1)
            mid.box(shade(CREAM, .85), -80, -4, 180, 2, 0, 0)
    fruit(mid, 1284, 204, RED, 1.95, 9)
    for angle, c in [(-21, 'dd5742'), (-6, GOLD), (7, BLUE), (19, JADE)]:
        pencil(mid, 769, 313, c, angle)
    mid.box('ef8b54', 720, 265, 99, 113, 19)
    mid.box('ffaf6c', 714, 261, 111, 24, 9)
    star(mid, CREAM, 769, 328, 24, 5)
    with p.at(993, 247, 1, -4):
        p.box('bc5537', -135, -60, 270, 199, 54, 6)
        p.box('f3a52d', -144, -76, 288, 196, 52, 5)
        p.line('924f32', arc(0, -99, 41, 41, 176, 364), 24, 6)
        p.line('e58342', arc(0, -102, 41, 41, 176, 364), 12, 2)
        p.box('196970', -118, -106, 236, 252, 54, 6)
        p.box('2e9591', -111, -101, 222, 236, 52, 4)
        p.box('54baac', -105, -92, 210, 214, 45, 3)
        p.line('1c7674', [(-86, 51), (-86, -23)] + arc(0, -23, 86, 51, 180, 360) + [(86, 51)], 6)
        p.box('f9ca4e', 76, -26, 18, 34, 6, 3)
        p.oval('fcedcd', 0, -17, 43, d=4)
        p.oval('ee724c', 0, -17, 35, d=2)
        star(p, 'ffde61', 0, -17, 30, 5, 8, 2)
        p.box('d18032', -95, 39, 190, 84, 25, 4)
        p.box('ffc647', -95, 35, 190, 79, 23, 3)
        p.box('ffe081', -92, 36, 184, 35, 15, 3)
        for dx in [-52, 52]:
            p.box('ad5633', dx-10, 49, 20, 42, 7)
            p.oval('ffe2a0', dx, 72, 5, d=1)
    with p.at(836, 392, angle=-8):
        p.box('f2b9be', -102, -19, 204, 38, 5)
        for i in range(19):
            x = -90+i*10
            p.line('914968', [(x, -15), (x, 3 if i % 3 == 0 else -6)], 2, 0)
    with p.at(1149, 363, angle=8):
        p.box(CREAM, -41, -20, 82, 40, 7, 5)
        p.box(BLUE, -11, -21, 52, 42, 6, 2)


SCENES = {
    'letters': (letters, '9ad6ef', 'fff3cd'),
    'satchel': (satchel, 'f9d9ae', 'fff2d4'),
    'shop': (shop, 'ffebc6', 'fff4da'),
    'campus': (campus, 'b3e0ec', 'fff5ce'),
    'classroom': (classroom, 'f9e0b4', 'fff1d9'),
    'blocks': (blocks, 'bfe2e9', 'fff3d0'),
    'kitchen': (kitchen, 'f7dcc3', 'fff2de'),
    'geometry': (geometry, 'cce5df', 'f7f1d4'),
}


def render(name, preview, scenes=SCENES):
    draw, sky, horizon = scenes[name]
    layers = [Paper() for _ in range(3)]
    draw(*layers)
    if preview:
        ramp = Image.new('RGB', (1, H))
        ramp.putdata([tuple(round(a + (b-a) * min(1, y / (.72*H)))
                            for a, b in zip(color(sky), color(horizon))) for y in range(H)])
        bg = ramp.resize((W, H)).convert('RGBA')
    for i, layer in enumerate(layers):
        path = OUT / f'{name}-{i}.webp'
        layer.finish(i).save(path, quality=85, method=5)
        if preview:
            with Image.open(path) as part:
                bg.alpha_composite(part.convert('RGBA'))
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        bg.convert('RGB').save(preview / f'{name}.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('names', nargs='*')
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    for scene in args.names or SCENES:
        render(scene, args.preview)
