"""语文的景：江南水乡。远山和日头、村子和石桥、风筝、岸边的柳树各一层。用法见 paper.py。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paper import *
out=sys.argv[sys.argv.index('--')+1]; res=float(sys.argv[sys.argv.index('--')+2]); only=sys.argv[sys.argv.index('--')+3:]
os.makedirs(out,exist_ok=True); studio(40 if res>1 else 16,res); R=random.Random(7)
def layer(name, fn):
    if only and name not in only: return
    fn(); shoot(f'{out}/{name}.png')

def far():
    # 日头一圈浅一圈
    cut('#fbe3b8',circle(430,142,80),z=-40,th=3); cut('#f6b684',circle(430,142,54),z=-34,th=3)
    cut('#fdfaf2',cloud(196,116,.95),z=-20); cut('#fffdf6',cloud(872,58,.62),z=-14); cut('#fdfaf2',cloud(1190,132,1.05),z=-20)
    cut('#c3dfdc',ridge([(80,300),(210,232),(330,262),(470,196),(600,250),(740,214),(860,262),(1010,186),(1150,240),(1290,206),(1430,262)]),z=0)
    cut('#a3cdc8',ridge([(60,330),(190,286),(330,318),(470,268),(640,316),(800,272),(940,314),(1100,262),(1260,306),(1400,272)]),z=14)
    cut('#84b9ae',ridge([(80,352),(260,322),(420,350),(600,318),(760,350),(960,322),(1140,346),(1330,314),(1480,344)]),z=28)
def house(x,y,w,h,z,roof=26,dark='#4d5a66'):
    # 白墙黛瓦,屋脊两头翘
    cut('#fbf7ec',rect(x,y-h,w,h),z=z,th=8)
    r=smooth([(x-14,y-h+7),(x-20,y-h-3),(x+4,y-h-roof+4),(x+w/2,y-h-roof),(x+w-4,y-h-roof+4),(x+w+20,y-h-3),(x+w+14,y-h+7),(x+w/2,y-h+4)],6)
    cut(dark,r,z=z+10,th=7)
    cut('#37424d',stroke([(x-2,y-h-roof+3),(x+w/2,y-h-roof-3),(x+w+2,y-h-roof+3)],5,5),z=z+15,th=5)
def mid():
    # 水面一片,几道亮纹
    cut('#a9d8d8',ridge([(0,372),(400,368),(800,372),(1200,368),(1560,372)]),z=-6)
    for (x,y,l,c) in [(180,404,130,'#d2ece8'),(520,428,190,'#c6e7e3'),(560,470,210,'#c6e7e3'),(1330,420,140,'#d2ece8'),(330,462,160,'#d2ece8'),(740,476,150,'#d8efea'),(1240,482,120,'#d8efea')]:
        cut(c,smooth([(x-l/2,y),(x-l/4,y-4),(x+l/4,y-5),(x+l/2,y),(x+l/4,y+4),(x-l/4,y+4)],6),z=0,th=2,bev=.4)
    # 左岸:村子
    cut('#9cc67a',ridge([(0,352),(180,346),(350,350),(470,366),(560,392),(600,420)],base=460,x0=-40,x1=612)[:-2]+[(560,424),(420,408),(200,414),(-40,410)],z=6,th=8)
    house(118,352,104,58,14); house(330,356,120,50,14,24); house(214,356,120,76,24,30)
    for (x,y,z) in [(142,322,20),(186,322,20),(246,306,30),(290,306,30),(362,330,20),(412,330,20)]: cut('#6d6257',rect(x,y,16,17),z=z,th=3,bev=.4)
    cut('#7b5a43',rect(262,328,24,28),z=30,th=3,bev=.4)
    # 桃树
    for (x,y,s) in [(470,364,1.0),(84,356,.86)]:
        cut('#7a5946',stroke([(x,y+4),(x-3*s,y-26*s),(x+4*s,y-52*s)],8*s,4*s),z=30,th=4)
        cut('#7a5946',stroke([(x-2*s,y-24*s),(x-22*s,y-48*s)],4*s,2*s),z=30,th=3); cut('#7a5946',stroke([(x,y-30*s),(x+24*s,y-54*s)],4*s,2*s),z=30,th=3)
        for col,n,sd in [('#f1a1b6',52,3),('#f8c3cf',46,4),('#e2809d',22,5)]:
            r=random.Random(sd+int(x)); bits(col,[circle(x+r.gauss(0,21)*s,y-60*s+r.gauss(0,13)*s,r.uniform(4,7)*s,n=8) for _ in range(n)],z=36,jitter=9,seed=sd)
    # 石拱桥:外形连桥洞一笔剪出来,底边齐水面
    top=smooth([(566,392),(640,360),(720,322),(790,308),(860,322),(940,360),(1014,392)],8,False)
    ar=lambda cx,rx,ry,n=30: [(cx+rx*math.cos(math.radians(a)),414-ry*math.sin(math.radians(a))) for a in range(0,181,180//n)]
    cut('#e6d9c0',top+[(1014,414)]+ar(904,26,28)+ar(790,58,74)+ar(676,26,28)+[(566,414)],z=20,th=12)
    cut('#c9b796',[(x,y-9) for x,y in top]+[(x,y+1) for x,y in reversed(top)],z=30,th=8)
    for i in range(4,len(top)-3,5): cut('#efe5d0',rect(top[i][0]-3,top[i][1]-22,6,15),z=34,th=5,bev=.6)
    cut('#efe5d0',[(x,y-24) for x,y in top[3:-3]]+[(x,y-20) for x,y in reversed(top[3:-3])],z=36,th=4,bev=.5)
    for cx,rx,ry,w in [(790,58,74,8),(676,26,28,5),(904,26,28,5)]: cut('#cdbb9a',ar(cx,rx+w,ry+w)+ar(cx,rx,ry)[::-1],z=28,th=5)
    # 桥脚边两道水纹
    for x,y,l in [(606,420,96),(716,422,62),(864,422,62),(974,420,96)]: cut('#d2ece8',smooth([(x-l/2,y),(x-l/4,y-3),(x+l/4,y-3),(x+l/2,y),(x+l/4,y+3),(x-l/4,y+3)],6),z=26,th=2,bev=.4)
    # 乌篷船
    bx,by=1112,424
    cut('#8a5d40',smooth([(bx-92,by-12),(bx-50,by-2),(bx+20,by-2),(bx+78,by-15),(bx+60,by+12),(bx+10,by+18),(bx-50,by+15)],7),z=44,th=7)
    cut('#46515a',[(bx-34,by-1)]+circle(bx-4,by-2,30,30,24,180,360)+[(bx+26,by-1)],z=50,th=7)
    cut('#5d6972',[(bx-18,by-1)]+circle(bx-4,by-2,15,20,20,180,360)+[(bx+11,by-1)],z=56,th=3)
    cut('#6d4a35',stroke([(bx+44,by-6),(bx+82,by-74)],4,3),z=52,th=3)
    cut('#d8efea',smooth([(bx-110,by+20),(bx,by+16),(bx+104,by+20),(bx,by+25)],6),z=52,th=2,bev=.4)
    # 右岸
    cut('#8fbf6b',ridge([(1010,404),(1100,384),(1250,376),(1400,382),(1520,374)],base=430,x0=972)[:-2]+[(1600,436),(1240,430),(972,414)],z=10,th=8)
    house(1262,380,110,50,18); house(1400,384,96,66,22,26)
    for (x,y) in [(1290,352),(1334,352),(1424,340),(1460,340)]: cut('#6d6257',rect(x,y,15,15),z=30,th=3,bev=.4)
def near():
    # 右前岸 + 老柳
    bank=smooth([(850,720),(930,610),(1030,540),(1180,486),(1320,476),(1460,470),(1620,478)],9,False)+[(1620,720),(850,720)]
    cut('#7bb15a',bank,z=0,th=9)
    cut('#68a04d',smooth([(960,720),(1060,610),(1200,540),(1340,522),(1620,530)],9,False)+[(1620,720),(960,720)],z=12,th=9)
    cut('#6f5240',stroke([(1306,506),(1292,430),(1312,340),(1280,250),(1296,170),(1262,96),(1250,-30)],52,30),z=22,th=14,bev=1.6)
    cut('#836452',stroke([(1296,492),(1286,430),(1304,340),(1274,250),(1288,170)],9,5),z=32,th=4)
    for sp,a,b in [([(1290,190),(1210,110),(1110,62),(1000,40)],20,7),([(1284,120),(1370,60),(1470,34)],18,8),([(1262,96),(1180,30),(1100,-10)],16,8),([(1296,250),(1370,190),(1440,170)],14,5)]:
        cut('#6f5240',stroke(sp,a,b),z=24,th=9)
    # 柳条:从高处垂下来,叶子两边错着长
    r=random.Random(21); pal={'#a8cf57':[], '#8abb47':[], '#c9e07f':[], '#6fa53f':[]}; stems=[]; ks=list(pal)
    for i in range(54):
        x=r.uniform(930,1540); top=r.uniform(-30,70 if x>1010 else 30); ln=r.uniform(170,360)*(1 if x>1080 else .74)
        if 1220<x<1330: ln*=.62
        sway=r.uniform(-34,12); pts=[(x+sway*(t/6)**1.6+math.sin(t*.9+i)*3, top+ln*t/6) for t in range(7)]
        sp=smooth(pts,6,False); stems.append(stroke(pts,2.2,1.0,5))
        col=ks[min(3,int(r.random()*4.0))]
        for k in range(3,len(sp)-1):
            px,py=sp[k]; side=1 if k%2 else -1
            for sd in ((side,) if r.random()<.62 else (1,-1)):
                a=math.pi/2-sd*r.uniform(.32,.62); l=r.uniform(15,24)*(1-.35*k/len(sp)); pal[col if r.random()<.75 else r.choice(ks)].append(leaf(px,py,a,l,l*.27))
    bits('#7d8f45',stems,z=30,jitter=16,th=1.4,seed=2)
    for j,(c,ps) in enumerate(pal.items()): bits(c,ps,z=30+j*3,jitter=20,th=1.6,seed=j)
    # 岸边草
    for col,sd,yb in [('#5b9245',1,0),('#8ec565',2,8)]:
        rr=random.Random(sd); ps=[]
        for _ in range(120):
            x=rr.uniform(1090,1600); y=(530-(x-1090)*.22 if x<1240 else 497)+yb+rr.uniform(0,26); ps.append(leaf(x,y,-math.pi/2+rr.uniform(-.4,.4),rr.uniform(16,34),4.4))
        bits(col,ps,z=24+sd*4,jitter=8,th=1.5,seed=sd)
def kite():
    # 沙燕风筝单独一层,飘得最灵;线往村子那头落
    cx,cy=690,128
    q=lambda pts: smooth([(cx+x,cy+y) for x,y in pts],7)
    cut('#8d7b68',stroke([(cx-4,cy+8),(cx-46,cy+70),(cx-120,cy+120),(cx-214,cy+150)],1.5,1.1),z=-8,th=1,bev=.2)
    cut('#c43c74',[(cx-12,cy+10),(cx-46,cy+66),(cx-18,cy+54),(cx,cy+22),(cx+18,cy+54),(cx+46,cy+66),(cx+12,cy+10)],z=0,th=4)
    cut('#c43c74',q([(0,-26),(36,-32),(84,-44),(104,-30),(74,-8),(30,4),(0,2),(-30,4),(-74,-8),(-104,-30),(-84,-44),(-36,-32)]),z=5,th=4)
    cut('#f7d9a3',q([(20,-22),(52,-28),(80,-32),(58,-14),(26,-6)]),z=9,th=3); cut('#f7d9a3',q([(-20,-22),(-52,-28),(-80,-32),(-58,-14),(-26,-6)]),z=9,th=3)
    cut('#fbf3e2',q([(-13,-30),(0,-42),(13,-30),(12,8),(0,26),(-12,8)]),z=12,th=4)
    cut('#c43c74',q([(-6,4),(0,-6),(6,4),(0,16)]),z=17,th=2)
    for s in (-1,1): cut('#2f3a45',circle(cx+s*5.2,cy-27,2.5,n=16),z=17,th=2,bev=.3)
    cut('#f0a24e',[(cx-3.5,cy-20),(cx+3.5,cy-20),(cx,cy-13)],z=17,th=2,bev=.3)
for n,f in [('far',far),('mid',mid),('near',near),('kite',kite)]: layer(n,f)
