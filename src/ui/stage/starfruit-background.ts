/**
 * 《画杨桃》两页共用一张讲桌。从侧座沿圆弧走到果轴上，看到的是同一个五棱果实的投影。
 * 水彩取色、画纸来自原插图。只在视角变化时计算曲面，静止读对话时不重画网格。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'starfruit' }>['art'];
const { sin, cos, PI, abs, max, min } = Math;
const W = 416, H = 290, R = 119;
type Point = { x:number; y:number; z:number; light:number; ridge:number; axis:number };

// 背面的果棱只在转过来时才可见。按深度落色，防止侧面的棱线穿透五角形的凹口。
function triangle(p:Point, q:Point, r:Point, depth:Float32Array, pixels:Uint8ClampedArray, paint:Uint8ClampedArray) {
  const bx=q.x-p.x, by=q.y-p.y, cx=r.x-p.x, cy=r.y-p.y, area=bx*cy-by*cx;
  if(abs(area)<.0001) return;
  const left=max(0,Math.ceil(min(p.x,q.x,r.x))), right=min(W-1,max(p.x,q.x,r.x));
  const top=max(0,Math.ceil(min(p.y,q.y,r.y))), bottom=min(H-1,max(p.y,q.y,r.y));
  for(let y=top;y<=bottom;y++) {
    for(let x=left;x<=right;x++) {
      const u=((x-p.x)*cy-(y-p.y)*cx)/area, v=((y-p.y)*bx-(x-p.x)*by)/area;
      if(u<-.0001 || v<-.0001 || u+v>1.0001) continue;
      const t=1-u-v, i=y*W+x, z=p.z*t+q.z*u+r.z*v;
      if(z<depth[i]) continue;
      depth[i]=z;
      const ridge=p.ridge*t+q.ridge*u+r.ridge*v;
      const a=p.axis*t+q.axis*u+r.axis*v, k=4*i;
      const texture=(((y*62/H)|0)*84+((x*84/W)|0))*4;
      // 原图果肉的黄绿晕染。薄棱透光，凹槽留暖褐色。
      const l=p.light*t+q.light*u+r.light*v;
      const s=l*55+paint[texture+1]*.44-94-10*cos(a*PI*2);
      const rim=Math.exp(-ridge*ridge*52);
      const line=Math.exp(-ridge*ridge*3200);
      const shine=max(0,sin(17*a)+.42*sin(47*a)+.25*cos(113*a));
      const high=max(.08,l+.36)*rim*(.35+.65*shine)*(1-a*a);
      pixels[k]=204+s*.62+ridge*36+high*121-line*36;
      pixels[k+1]=189+s*.67+rim*18+high*143-line*64;
      pixels[k+2]=54+s*.56+paint[texture+2]*.37+high*221+rim*26-line*26;
      pixels[k+3]=255;
    }
  }
}

function fruit(ink:HTMLImageElement) {
  const c=layer(W,H), buf=c.createImageData(W,H), depth=new Float32Array(W*H);
  const paint=cut(ink,166,116,84,62).getContext('2d')!.getImageData(0,0,84,62).data;
  const na=100, nz=34;
  // 一条弧形果棱和旁边的谷口围成一个扇区，再沿果轴收尖，形成有厚度的两端。
  const rows=Array.from({length:nz+1},(_,j)=>{
    const k=PI*(j/nz-.5), a=sin(k), w=Math.pow(max(0,cos(k)),.65);
    return Array.from({length:na+1},(_,i)=>{
      const phi=2*PI*i/na, b=phi-PI/2;
      const ridge=abs(sin(2.5*phi));
      const radius=(1-.472*Math.pow(ridge,.9))*(1+.023*sin(b*2+.4)+.017*cos(b*3+a))*w;
      return {x:radius*cos(b),y:radius*sin(b),z:a*(1.5+(.13-.39*ridge)*a*a),ridge,axis:a};
    });
  });
  let previous=-1;
  return (angle:number)=>{
    const key=Math.round(angle*120);
    if(previous===key) return c.canvas;
    previous=key;
    const theta=key/120, up=.76*sin(theta);
    depth.fill(-20);buf.data.fill(0);
    const mesh=rows.map(row=>row.map(({x,y,z,ridge,axis})=>{
      const X=x*cos(theta)+z*sin(theta), d=z*cos(theta)-x*sin(theta);
      const Y=y*cos(up)+d*sin(up), Z=d*cos(up)-y*sin(up);
      const m=R*12/(12-Z);
      return {x:W/2+X*m,y:H/2+Y*m,z:Z,light:0,ridge,axis};
    }));
    for(let j=0;j<=nz;j++) for(let i=0;i<=na;i++){
      const p=mesh[j][i], l=mesh[j][(i+na-1)%na], r=mesh[j][(i+1)%na];
      const lo=mesh[max(0,j-1)][i], hi=mesh[min(nz,j+1)][i];
      const ux=(r.x-l.x)/R, uy=(r.y-l.y)/R, uz=r.z-l.z;
      const vx=(hi.x-lo.x)/R, vy=(hi.y-lo.y)/R, vz=hi.z-lo.z;
      const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
      p.light=(-.4*x-.72*y+.55*z)/(Math.hypot(x,y,z)||1);
    }
    for(let j=0;j<nz;j++) for(let i=0;i<na;i++){
      const p=mesh[j],q=mesh[j+1];
      triangle(p[i],p[i+1],q[i],depth,buf.data,paint);
      triangle(q[i],q[i+1],p[i+1],depth,buf.data,paint);
    }
    // 薄薄一圈铅笔边线，五个尖都由投影的轮廓决定。
    for(let i=W;i<depth.length-W;i++) {
      if(depth[i]===-20 || (depth[i-W]>-20 && depth[i+W]>-20 && depth[i-1]>-20 && depth[i+1]>-20)) continue;
      buf.data[4*i]=147;buf.data[4*i+1]=117;buf.data[4*i+2]=55;
    }
    c.putImageData(buf,0,0);
    return c.canvas;
  };
}

function table(c:Pen, angle:number, shift:number, paper:CanvasPattern) {
  c.save();
  const g=c.createLinearGradient(0,80,350,140);
  g.addColorStop(0,'#e4b47100'); g.addColorStop(.32,'#e9c18485');
  g.addColorStop(.77,'#eec99e8c'); g.addColorStop(1,'#dba36500');
  const edge=new Path2D('M-22 116Q155 90 366 101L343 240Q140 264 -20 233Z');
  c.clip(edge);c.fillStyle=g;c.fillRect(-22,0,389,274);
  c.fillStyle=paper;c.fillRect(-22,0,389,274);
  c.translate(175,144);c.rotate(.32*sin(angle*2));
  for(let i=-5;i<=5;i++){
    c.save();c.translate(shift*30,29*i+shift*5);
    stroke(c,'M-207 7Q-65 -19 38 -6T194 0','#b3804f40',1.3);
    stroke(c,'M-184 9Q-67 -14 39 -3T201 2','#fffce995',2);
    c.restore();
  }
  c.restore();
}

// 沿原画的五个尖落笔，再铺开纸上的水彩。改变座位只移动视点，纸上的轮廓始终一样。
const outline = [[92,61],[105,84],[125,94],[113,108],[116,130],[93,123],
  [67,131],[71,106],[56,88],[79,84],[92,61]];

function sketch(c:Pen, note:HTMLCanvasElement, phase:number) {
  if (phase >= 1) { c.drawImage(note,0,0); return; }
  const fill = ease(.6,1,phase);
  if (fill) {
    c.globalAlpha = fill;
    c.drawImage(note,0,0);
  }
  const progress = Math.min(1,phase/.74)*10;
  const n = Math.min(9,Math.floor(progress));
  const x = mix(outline[n][0],outline[n+1][0],progress-n);
  const y = mix(outline[n][1],outline[n+1][1],progress-n);
  c.globalAlpha = 1-fill;
  c.beginPath();
  c.moveTo(outline[0][0],outline[0][1]);
  for(let i=1;i<=n;i++) c.lineTo(outline[i][0],outline[i][1]);
  c.lineTo(x,y);
  c.strokeStyle='#977f4b';
  c.lineWidth=1.3;
  c.stroke();
  // 笔身始终朝页边倾斜，避开右手边的正文。
  c.save();
  c.translate(x,y);
  c.rotate(-.81+.07*sin(phase*19));
  c.globalAlpha *= ease(0,.035,phase)*(1-ease(.74,.84,phase));
  shape(c,'M0 0L-12 -4H-83V4H-12Z','#efd0a0','#9b7650',.6);
  shape(c,'M0 0L-4 -1.5V1.5Z','#413e37');
  shape(c,'M-12 -4H-79V4H-12Z',wash(c,-4,4,'#487661','#7fa98d','#39654c'));
  stroke(c,'M-13 -1.5H-79','#cce2ab',.9);
  shape(c,'M-79 -4H-87Q-91 0 -87 4H-79Z','#d88566');
  c.restore();
}

export function createStarfruitPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, art:Art, index:number) {
  const c=brush(canvas), paper=grain(c), render=fruit(ink);
  const note=cut(ink,391,0,191,209,'M25 24L154 24L154 163L92 187H25Z');
  const blank=layer(191,209);
  shape(blank,'M25 24H154V163L92 187H25Z',wash(blank,25,187,'#fffbf2','#fffefd'),'#d8c2a8');
  shape(blank,'M92 187L143 154L154 163Z','#fffdfa','#d8c2a8');
  let last=-1, drawn=-1;
  return (time:number,_elapsed:number,d:number,manual:boolean)=>{
    const phase=manual?1:ease(...art.drawing,time);
    if(last===d && phase===drawn) return;
    last=d;drawn=phase;
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const theta=(1-d)*art.angle*PI/180;
    c.save();
    // 第二张纸的短对话右边留有空白。坐到“我”的座位时也能同时对照画纸。
    if(index) {c.translate(560,658);c.scale(1.04,1.04);}
    else {c.translate(1,59);c.scale(1.025,1.025);}
    table(c,theta,d,paper);
    const img=render(theta), k=sin(theta);
    const a=103+18*k, b=236+8*k, y=132+16*k;
    const draw=(x:number,y:number,r:number,tilt:number)=>{
      c.save();c.translate(x,y);c.rotate(tilt);
      const scale=r/R;
      c.drawImage(img,-W/2*scale,-H/2*scale,W*scale,H*scale);
      c.restore();
    };
    for(let i=0;i<6;i++) {
      dot(c,a+4,196,68+19*k+i*3,8+i*2,'#9a643517',.035);
      dot(c,b,152-7*k,50+14*k+2*i,7+i*2,'#9a64351b',-.04);
    }
    draw(b,112-17*k,51,-.19*k);
    draw(a,y,mix(71,66,k),-.235*k);
    c.restore();
    c.save();
    if(index){c.translate(865,730);c.scale(.72,.72);}
    else {c.translate(74,226);c.scale(1.39,1.39);}
    c.rotate(-.09);
    c.shadowColor='#6346272c';c.shadowOffsetX=3;c.shadowOffsetY=5;c.shadowBlur=7;
    c.drawImage(blank.canvas,0,0);c.shadowColor='transparent';
    if(phase>0) sketch(c,note,phase);
    c.restore();
  };
}
