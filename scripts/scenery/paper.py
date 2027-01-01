"""
首页纸雕景的画笔：一块块剪纸按远近叠起来，斜着打一盏软光。water.py、scenes.py 用它画，pack.py 装成页面用的图。
画稿 1560×660，y 向下；z 越大越靠近看的人。每一层单独渲成透明底的图。纹理和影子是渲出来的，页面里只挪图。

    blender -b -P scripts/scenery/water.py  -- <目录>/water 1.5
    blender -b -P scripts/scenery/scenes.py -- <目录>/math 1.5 math      # 另有 sea、well
    python3 scripts/scenery/pack.py <目录>

1.5 是出图倍数，试画用 0.5。后面还可以写只画哪几层，如 `… 1.5 kite`。2027-01-01 用 Blender 5 渲，一层十几秒。
pack.py 打印的每层位置抄进 src/ui/kid/home-scene.ts。
"""
import bpy, math, random, os, sys
W, H, S = 1560, 660, 0.01
def lin(h, a=1.0):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c)+(a,)
_m={}
def mat(h, grain=.05, rough=.9):
    k=(h,grain,rough)
    if k in _m: return _m[k]
    m=bpy.data.materials.new(h); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.12
    tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=9; n.inputs['Detail'].default_value=9
    n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.1; n2.inputs['Detail'].default_value=3
    r=nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7; r.inputs['To Min'].default_value=1-grain*1.6; r.inputs['To Max'].default_value=1+grain
    r2=nt.nodes.new('ShaderNodeMapRange'); r2.inputs['From Min'].default_value=.3; r2.inputs['From Max'].default_value=.7; r2.inputs['To Min'].default_value=1-grain*1.6; r2.inputs['To Max'].default_value=1+grain*1.2
    mul=nt.nodes.new('ShaderNodeMath'); mul.operation='MULTIPLY'
    sc=nt.nodes.new('ShaderNodeVectorMath'); sc.operation='SCALE'; sc.inputs[0].default_value=lin(h)[:3]
    bump=nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.16; bump.inputs['Distance'].default_value=.03
    L=nt.links.new
    for q in (n,n2): L(tc.outputs['Object'],q.inputs['Vector'])
    L(n.outputs['Fac'],r.inputs['Value']); L(n2.outputs['Fac'],r2.inputs['Value'])
    L(r.outputs[0],mul.inputs[0]); L(r2.outputs[0],mul.inputs[1]); L(mul.outputs[0],sc.inputs['Scale']); L(sc.outputs[0],b.inputs['Base Color'])
    L(n.outputs['Fac'],bump.inputs['Height']); L(bump.outputs[0],b.inputs['Normal'])
    _m[k]=m; return m
OBJ=[]
def smooth(pts, n=8, closed=True):
    out=[]; N=len(pts); rng=range(N if closed else N-1)
    for i in rng:
        p0=pts[(i-1)%N] if closed or i>0 else pts[0]; p1=pts[i]; p2=pts[(i+1)%N]; p3=pts[(i+2)%N] if closed or i+2<N else pts[-1]
        for k in range(n):
            t=k/n; t2=t*t; t3=t2*t
            out.append(tuple(.5*(2*p1[j]+(p2[j]-p0[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(3*p1[j]-p0[j]-3*p2[j]+p3[j])*t3) for j in (0,1)))
    if not closed: out.append(pts[-1])
    return out
def cut(color, *rings, z=0, th=5, bev=.9, grain=.05, rot=None):
    """一块剪纸。第一圈是外形,后面的圈是洞"""
    cu=bpy.data.curves.new('cut','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=th*S/2; cu.bevel_depth=bev*S; cu.bevel_resolution=2
    for pts in rings:
        sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
        for p,(x,y) in zip(sp.points,pts): p.co=((x-W/2)*S,(H/2-y)*S,0,1)
        sp.use_cyclic_u=True
    ob=bpy.data.objects.new('cut',cu); bpy.context.collection.objects.link(ob)
    ob.rotation_euler=(math.radians(90),0,0); ob.location=(0,-z*S,0)
    cu.materials.append(mat(color,grain)); OBJ.append(ob); return ob
def bits(color, polys, z=0, th=2.2, jitter=0, seed=1, grain=.05):
    """许多互相压着的小片(叶、瓦、花),一次成一个网格"""
    rnd=random.Random(seed); v=[]; f=[]
    for pts in polys:
        dz=rnd.uniform(0,jitter); b=len(v)
        v+=[((x-W/2)*S,-(z+dz)*S,(H/2-y)*S) for x,y in pts]; f.append(list(range(b,b+len(pts))))
    me=bpy.data.meshes.new('bits'); me.from_pydata(v,[],f); me.update()
    ob=bpy.data.objects.new('bits',me); bpy.context.collection.objects.link(ob)
    sd=ob.modifiers.new('s','SOLIDIFY'); sd.thickness=th*S; sd.offset=0
    me.materials.append(mat(color,grain)); OBJ.append(ob); return ob
def circle(cx,cy,r,ry=None,n=64,a0=0,a1=360):
    ry=ry or r
    return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cy+ry*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n if a1-a0==360 else n+1)]
def ridge(pts, base=H+40, x0=-40, x1=W+40):
    top=smooth([(x0,pts[0][1])]+pts+[(x1,pts[-1][1])],10,False)
    return top+[(x1,base),(x0,base)]
def leaf(x,y,ang,l,w,n=7):
    c,s=math.cos(ang),math.sin(ang); up=[];dn=[]
    for i in range(n+1):
        t=i/n; h=w*math.sin(math.pi*t**.8)/2; px=l*t
        up.append((x+c*px-s*h,y+s*px+c*h)); dn.append((x+c*px+s*h,y+s*px-c*h))
    return up+dn[-2:0:-1]
def stroke(spine, w0, w1, n=8):
    p=smooth(spine,n,False); N=len(p); a=[];b=[]
    for i,(x,y) in enumerate(p):
        q=p[min(i+1,N-1)]; o=p[max(i-1,0)]; dx,dy=q[0]-o[0],q[1]-o[1]; d=math.hypot(dx,dy) or 1
        w=(w0+(w1-w0)*i/(N-1))/2; a.append((x-dy/d*w,y+dx/d*w)); b.append((x+dy/d*w,y-dx/d*w))
    return a+b[::-1]
def cloud(x,y,s):
    return smooth([(x-90*s,y+16*s),(x-78*s,y-6*s),(x-48*s,y-12*s),(x-30*s,y-36*s),(x+6*s,y-40*s),(x+28*s,y-20*s),(x+58*s,y-22*s),(x+76*s,y-2*s),(x+98*s,y+6*s),(x+92*s,y+18*s),(x+0*s,y+20*s)],8)
def rect(x,y,w,h): return [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
def studio(samples=48, res=1.5):
    sc=bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=W*S; cam.location=(0,-30,0); cam.rotation_euler=(math.radians(90),0,0); cam.data.clip_end=100
    su=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); sc.collection.objects.link(su)
    su.data.energy=2.35; su.data.angle=math.radians(9); su.data.color=(1,.965,.9); su.rotation_euler=(math.radians(52),0,math.radians(-34))
    w=bpy.data.worlds.new('w'); w.use_nodes=True; sc.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.86,.93,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.52
    sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.render.film_transparent=True
    try:
        pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',True) for d in pr.devices]; sc.cycles.device='GPU'
    except Exception as e: print('cpu',e)
    sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'
    sc.render.resolution_x=int(W*res); sc.render.resolution_y=int(H*res); sc.render.image_settings.color_mode='RGBA'
def shoot(path, up=0):
    """up 是在画稿上沿以外多拍的高度，画稿里的东西大小和位置都不变"""
    sc=bpy.context.scene; sc.render.resolution_y=round((H+up)*sc.render.resolution_x/W); sc.camera.location.z=up/2*S
    sc.render.filepath=os.path.abspath(path); bpy.ops.render.render(write_still=True); print('RENDERED',path,flush=True)
    while OBJ:
        o=OBJ.pop(); bpy.data.objects.remove(o)
