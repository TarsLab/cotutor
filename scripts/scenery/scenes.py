"""别的景：math 数学（钟楼、尺子和积木，积木另渲九个角度），sea 英语（海边灯塔），well《坐井观天》（从井底往上看）。用法见 paper.py。"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paper import *
A=sys.argv[sys.argv.index('--')+1:]; out,res,which=A[0],float(A[1]),A[2]; only=A[3:]
os.makedirs(out,exist_ok=True); studio(40 if res>1 else 16,res)
def go(name,fn):
    if only and name not in only: return
    fn(); shoot(f'{out}/{name}.png')
# ---------- 坐井观天:从井底往上看,一圈圈井壁 ----------
CX,CY=850,196
def ringhole(r,seed,k=.03):
    rr=random.Random(seed); return smooth([(CX+(r*(1+rr.uniform(-k,k)))*math.cos(a),CY+(r*(1+rr.uniform(-k,k)))*math.sin(a)) for a in [2*math.pi*i/18 for i in range(18)]],6)
def stones(r0,r1,n,cols,seed,z,off=0):
    rr=random.Random(seed); g={c:[] for c in cols}
    for i in range(n):
        a0=2*math.pi*(i+off)/n+.012; a1=2*math.pi*(i+1+off)/n-.012; j=lambda: rr.uniform(-3,3); k=5
        inn=[(CX+(r0+j()*.4)*math.cos(a0+(a1-a0)*t/k),CY+(r0+j()*.4)*math.sin(a0+(a1-a0)*t/k)) for t in range(k+1)]
        ou=[(CX+(r1+j())*math.cos(a0+(a1-a0)*t/k),CY+(r1+j())*math.sin(a0+(a1-a0)*t/k)) for t in range(k+1)]
        c=rr.choice(cols); cut(c,smooth(inn+ou[::-1],3),z=z+rr.uniform(0,5),th=8,bev=2.2,grain=.09)
def sheet(col,r,seed,z=0): cut(col,rect(-60,-60,W+120,H+120),ringhole(r,seed)[::-1],z=z,th=8,grain=.08)
def w0():
    cut('#bfe3ef',rect(-60,-60,W+120,H+120),z=-30,th=3)
    cut('#fbe3b8',circle(CX-70,CY-60,50),z=-22,th=3); cut('#f6b684',circle(CX-70,CY-60,33),z=-17,th=3)
    cut('#fdfaf2',cloud(CX+66,CY+34,.95),z=-8); cut('#fffdf6',cloud(CX-120,CY+66,.6),z=-4)
def w1():
    sheet('#8d9a86',134,1); stones(136,176,17,['#c9cdb9','#b7bea9','#d6d6c4'],2,8); stones(180,232,20,['#a4ae9a','#97a38f','#b3baa5'],3,4,.4)
    # 小鸟停在井沿上
    x,y=CX+58,CY+96
    cut('#4f7fae',smooth([(x-30,y+4),(x-20,y-14),(x+2,y-20),(x+22,y-8),(x+20,y+10),(x-2,y+18)],7),z=26,th=5); cut('#4f7fae',circle(x-20,y-20,14),z=30,th=5)
    cut('#335d88',[(x+14,y-4),(x+56,y+2),(x+50,y+12),(x+14,y+10)],z=24,th=4); cut('#335d88',smooth([(x-6,y-8),(x+16,y-6),(x+26,y+6),(x+4,y+8)],6),z=33,th=3)
    cut('#fbf3e2',smooth([(x-26,y-2),(x-14,y-6),(x-4,y+10),(x-18,y+12)],6),z=33,th=3); cut('#f0a24e',[(x-32,y-24),(x-48,y-17),(x-32,y-13)],z=30,th=3,bev=.4); cut('#1f2a33',circle(x-24,y-23,2.6,n=16),z=36,th=2,bev=.3)
    for d in (-6,4): cut('#c77f38',stroke([(x+d,y+16),(x+d,y+30)],2.4,2.4),z=22,th=2,bev=.3)
def w2(): sheet('#66766b',214,5); stones(216,272,19,['#87958a','#7a897e','#949f92'],6,6,.2); stones(276,338,22,['#6f7f75','#64746a','#7a897e'],7,2,.6)
def w3(): sheet('#43544f',312,8); stones(314,386,20,['#5b6c65','#51625c','#66766d'],9,6,.1); stones(390,470,24,['#475852','#3f504b','#506159'],10,2,.5)
def w4():
    sheet('#2a3a39',440,11); stones(442,540,20,['#384a48','#314341','#40524f'],12,6,.3); stones(546,660,24,['#2f403f','#334544','#2b3b3a'],13,2,.7); stones(666,800,28,['#293837','#2d3d3c'],14,0,.2)
    # 青苔和蕨
    r=random.Random(4)
    for col,sd in [('#6f9a4c',1),('#8fb85c',2),('#557f3f',3)]:
        ps=[]; rr=random.Random(sd)
        for bx,by,n in [(1300,446,36),(1406,428,30),(1010,470,22)]:
            for _ in range(n): ps.append(leaf(bx+rr.uniform(-60,60),by+rr.uniform(-6,14),-math.pi/2+rr.uniform(-1,1),rr.uniform(22,52),6))
        bits(col,ps,z=20+sd*5,jitter=10,th=1.6,seed=sd)
    # 青蛙坐在石头上,仰头看那一小片天
    x,y=1130,392
    cut('#5e6f68',smooth([(x-110,y+44),(x-70,y+22),(x+20,y+16),(x+96,y+26),(x+126,y+60),(x+110,y+130),(x-100,y+130)],8),z=24,th=12,bev=2)
    G,D,Lw='#79b84a','#5a9a37','#dcecb0'
    cut(D,smooth([(x+22,y+22),(x+66,y-10),(x+80,y+14),(x+66,y+34),(x+18,y+34)],7),z=38,th=7)
    cut(G,smooth([(x-44,y+26),(x-46,y-10),(x-24,y-40),(x+16,y-38),(x+48,y-4),(x+50,y+30),(x+4,y+38)],8),z=46,th=8)
    cut(Lw,smooth([(x-38,y+22),(x-36,y-4),(x-18,y-18),(x+2,y-4),(x+4,y+24),(x-16,y+32)],8),z=54,th=5)
    cut(G,smooth([(x-62,y-34),(x-46,y-64),(x-8,y-72),(x+24,y-52),(x+20,y-26),(x-16,y-14),(x-50,y-18)],8),z=62,th=8)
    cut(D,stroke([(x-58,y-36),(x-34,y-26),(x+2,y-30),(x+18,y-42)],3,2.4),z=70,th=2,bev=.4)
    for ex,ey in [(x-42,y-68),(x-2,y-76)]:
        cut(G,circle(ex,ey,14),z=66,th=6); cut('#fdfaf0',circle(ex-1,ey-2,9.5),z=73,th=3); cut('#1f2a26',circle(ex-4,ey-5,5),z=77,th=2,bev=.4); cut('#ffffff',circle(ex-6,ey-7,1.6,n=12),z=80,th=1,bev=.2)
    cut(G,stroke([(x-22,y+4),(x-40,y+20),(x-34,y+40)],13,10),z=58,th=6); cut(G,stroke([(x+18,y+10),(x+8,y+28),(x+14,y+42)],13,10),z=58,th=6)
    for fx in (x-36,x+14): cut(D,smooth([(fx-18,y+44),(fx-8,y+34),(fx+8,y+34),(fx+16,y+44),(fx,y+48)],5),z=60,th=4)
# ---------- 数学:积木台真的会转 ----------
def m_far():
    cut('#fbe3b8',circle(720,150,70),z=-40,th=3); cut('#f8c98a',circle(720,150,46),z=-34,th=3)
    cut('#fdfaf2',cloud(470,104,.95),z=-20); cut('#fffdf6',cloud(830,92,.7),z=-14); cut('#fdfaf2',cloud(1300,150,.9),z=-20)
    cut('#c6dcef',ridge([(80,310),(230,240),(380,280),(540,214),(700,268),(880,220),(1040,276),(1210,226),(1380,276)]),z=0)
    cut('#a6c7e4',ridge([(60,346),(220,300),(400,336),(600,288),(800,336),(980,296),(1180,336),(1360,292)]),z=14)
    cut('#86b0d6',ridge([(80,372),(280,342),(480,368),(700,340),(920,368),(1160,344),(1400,368)]),z=28)
def m_mid():
    cut('#b9d79a',ridge([(0,392),(260,374),(560,388),(840,376),(1160,390),(1420,376)]),z=-4,th=8)
    # 钟楼
    x=470; cut('#f4e4c4',rect(x-46,176,92,226),z=10,th=10); cut('#e3cda2',rect(x-54,388,108,18),z=16,th=10); cut('#e3cda2',rect(x-54,168,108,14),z=16,th=10)
    cut('#d9694f',[(x-60,170),(x,96),(x+60,170)],z=14,th=10); cut('#f2b544',circle(x,92,8),z=20,th=5)
    cut('#4f86c4',circle(x,232,38),z=20,th=6); cut('#fffdf6',circle(x,232,31),z=26,th=4)
    for k in range(12):
        a=math.radians(k*30); r0,r1=(23,29) if k%3 else (20,29); cut('#33557d',stroke([(x+r0*math.sin(a),232-r0*math.cos(a)),(x+(r0+r1)/2*math.sin(a),232-(r0+r1)/2*math.cos(a)),(x+r1*math.sin(a),232-r1*math.cos(a))],2.4 if k%3 else 3.4,2.4 if k%3 else 3.4),z=30,th=1.5,bev=.2)
    cut('#33557d',stroke([(x,234),(x,222),(x,208)],4,3),z=33,th=2,bev=.3); cut('#d9694f',stroke([(x-2,232),(x+8,232),(x+18,232)],4.4,3.6),z=36,th=2,bev=.3); cut('#33557d',circle(x,232,4),z=39,th=2,bev=.3)
    cut('#8a5d40',[(x-13,388),(x-13,356)]+circle(x,356,13,13,16,180,360)+[(x+13,388)],z=20,th=4)
    # 直尺当篱笆
    cut('#f3cf73',[(560,372),(1560,372),(1560,408),(560,408)],z=8,th=7)
    for i in range(0,51):
        X=576+i*19; h=18 if i%5==0 else 10; cut('#8a6a2c',rect(X,372,2.2,h),z=14,th=1.2,bev=.15)
    for (X,s) in [(170,1.15),(262,.85),(1480,1.0)]:
        cut('#7a5946',rect(X-5*s,352,10*s,40),z=6,th=5); 
        for k,(dy,w) in enumerate([(0,44),(-30,36),(-58,26)]): cut(['#6fa87a','#7fb887','#93c795'][k],[(X-w*s,356+dy*s),(X,356+(dy-46)*s),(X+w*s,356+dy*s)],z=12+k*7,th=5)
def m_near():
    cut('#9cc67a',smooth([(560,720),(660,520),(800,456),(1010,430),(1300,432),(1620,444)],9,False)+[(1620,720),(560,720)],z=0,th=9)
    cut('#86b663',smooth([(820,720),(900,560),(1060,510),(1300,500),(1620,508)],9,False)+[(1620,720),(820,720)],z=12,th=9)
def wood(h):
    m=mat(h,.05,.42); m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.25; return m
def blocks(yaw,name):
    U=68*S; piv=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(piv); OBJ.append(piv)
    def add(ob,col,bev=3.2):
        ob.data.materials.clear(); ob.data.materials.append(wood(col)); ob.parent=piv
        b=ob.modifiers.new('b','BEVEL'); b.width=bev*S; b.segments=4; b.limit_method='ANGLE'
        for p in ob.data.polygons: p.use_smooth=True
        OBJ.append(ob)
    def cube(i,j,k,col,s=(1,1,1)):
        bpy.ops.mesh.primitive_cube_add(size=U*.985,location=((i-1.5)*U,(j-1)*U,(k+.5)*U)); o=bpy.context.object; o.scale=s; add(o,col)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.09)); t=bpy.context.object; t.scale=(U*4.9,U*3.9,.18); bpy.ops.object.transform_apply(location=False,scale=True); add(t,'#e9d3a6',5)
    for i in range(5):
        bpy.ops.mesh.primitive_cube_add(size=1,location=((i-2)*U,0,.004)); o=bpy.context.object; o.scale=(.025,U*3,.008); bpy.ops.object.transform_apply(location=False,scale=True); add(o,'#c9a86a',.1)
    for j in range(4):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,(j-1.5)*U,.004)); o=bpy.context.object; o.scale=(U*4,.025,.008); bpy.ops.object.transform_apply(location=False,scale=True); add(o,'#c9a86a',.1)
    R_,B_,Y_,G_='#e0694f','#4f8fd0','#f2bf4c','#6bb37a'
    hs={(0,2):[B_,B_,B_],(1,2):[Y_,Y_],(2,2):[R_],(0,1):[G_],(3,1):[Y_],(1,1):[R_]}
    for (i,j),cs in hs.items():
        for k,c in enumerate(cs): cube(i,j,k,c)
    # 三棱柱屋顶、圆柱、球
    bpy.ops.mesh.primitive_cylinder_add(vertices=3,radius=U*.62,depth=U*.98,location=((0-1.5)*U,(2-1)*U,3*U+U*.31),rotation=(math.radians(90),0,0)); o=bpy.context.object; o.rotation_euler=(math.radians(90),math.radians(0),0); add(o,R_)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=U*.46,depth=U*1.3,location=((3-1.5)*U,(2-1)*U,U*.65)); add(bpy.context.object,G_)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=U*.4,location=((2-1.5)*U,(0-1)*U,U*.4)); add(bpy.context.object,B_)
    piv.rotation_mode='XYZ'
    from mathutils import Matrix
    piv.matrix_world=Matrix.Translation(((1030-W/2)*S,-4,(H/2-396)*S))@Matrix.Rotation(math.radians(20),4,'X')@Matrix.Rotation(math.radians(yaw),4,'Z')
    shoot(f'{out}/{name}.png')
# ---------- 英语:海边 ----------
def wave(y,amp,per,ph): return [( -40+i*per/2, y+(amp if i%2 else -amp)) for i in range(int(2*(W+80)/per)+2)]
def e_far():
    cut('#fbe3b8',circle(420,170,80),z=-40,th=3); cut('#f6b684',circle(420,170,54),z=-34,th=3)
    cut('#fdfaf2',cloud(640,84,.8),z=-20); cut('#fffdf6',cloud(1010,130,1.0),z=-14); cut('#fdfaf2',cloud(240,90,.7),z=-20)
    cut('#bfe0d2',ridge([(60,330),(220,280),(400,320),(560,332),(800,334),(1100,300),(1300,262),(1480,300)]),z=0)
    cut('#8fcbd6',ridge([(0,336),(500,334),(1000,337),(1560,334)]),z=14)
def e_mid():
    w=smooth(wave(372,7,110,0),6,False); cut('#6fb6c9',w+[(W+60,720),(-60,720)],z=0,th=6)
    # 灯塔和礁石
    x=1180; cut('#7d8f88',smooth([(x-130,392),(x-90,346),(x-30,330),(x+50,334),(x+110,356),(x+150,392),(x,410)],8),z=8,th=10)
    cut('#fbf7ec',[(x-34,338),(x-22,150),(x+22,150),(x+34,338)],z=20,th=10)
    f=lambda y: 22+12*(y-150)/188
    for y0,y1 in [(186,222),(258,294)]: cut('#1f8a4c',[(x-f(y0),y0),(x+f(y0),y0),(x+f(y1),y1),(x-f(y1),y1)],z=27,th=5,bev=.5)
    cut('#46515a',rect(x-32,142,64,10),z=30,th=8); cut('#f8d77f',rect(x-17,106,34,36),z=22,th=6); cut('#d9694f',[(x-26,108),(x,74),(x+26,108)],z=28,th=8); cut('#6d6257',[(x-8,338),(x-8,318)]+circle(x,318,8,8,12,180,360)+[(x+8,338)],z=30,th=3,bev=.4)
    # 帆船
    x,y=720,372; cut('#8a5d40',smooth([(x-70,y-14),(x,y-8),(x+74,y-18),(x+48,y+18),(x-44,y+18)],7),z=16,th=8); cut('#6d4a35',rect(x-2,y-150,5,142),z=14,th=5,bev=.6)
    cut('#fffaf0',smooth([(x+7,y-146),(x+40,y-90),(x+66,y-26),(x+7,y-22)],1),z=20,th=4); cut('#1f8a4c',[(x-7,y-130),(x-7,y-24),(x-56,y-28)],z=20,th=4); cut('#d9694f',[(x,y-152),(x+30,y-142),(x,y-134)],z=24,th=3)
def e_near():
    for y,c,z,p in [(414,'#4f9fb8',0,130),(452,'#3c8aa6',12,150),(500,'#2f7894',24,170)]:
        w=smooth(wave(y,9,p,0),6,False); cut(c,w+[(W+60,720),(-60,720)],z=z,th=7)
        cut('#d8efea',[(a,b-1) for a,b in w]+[(a,b+4) for a,b in reversed(w)],z=z+6,th=2,bev=.4)
def e_gull():
    for x,y,s in [(560,150,1.0),(900,196,.7)]:
        q=lambda P: smooth([(x+a*s,y+b*s) for a,b in P],7)
        cut('#fffdf6',q([(-70,-26),(-36,-34),(-6,-8),(6,-8),(38,-36),(74,-22),(34,-18),(12,12),(-10,12),(-32,-16)]),z=4,th=4); cut('#7d8b94',q([(-70,-26),(-50,-32),(-46,-24)]),z=8,th=2); cut('#7d8b94',q([(74,-22),(54,-32),(50,-24)]),z=8,th=2)
        cut('#fffdf6',circle(x+12*s,y+2*s,10*s),z=9,th=4); cut('#f0a24e',[(x+20*s,y),(x+34*s,y+5*s),(x+20*s,y+8*s)],z=9,th=3,bev=.3); cut('#1f2a33',circle(x+15*s,y,1.8*s,n=12),z=13,th=1.5,bev=.2)
if which=='well':
    for n,f in [('w0',w0),('w1',w1),('w2',w2),('w3',w3),('w4',w4)]: go(n,f)
if which=='math':
    for n,f in [('far',m_far),('mid',m_mid),('near',m_near)]: go(n,f)
    for i,y in enumerate(range(-40,41,10)):
        if not only or f'b{i}' in only: blocks(y,f'b{i}')
if which=='sea':
    for n,f in [('far',e_far),('mid',e_mid),('gull',e_gull),('near',e_near)]: go(n,f)
