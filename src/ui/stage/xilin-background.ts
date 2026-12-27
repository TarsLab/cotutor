/**
 * 第 34 页下半幅《题西林壁》。原画给远山和两侧近坡，中间山脊只有一份地形。
 * 角度变了，山顶那丛松和坡下的墨点一起转。进山后被挡住的山峰仍在原地。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { layer, ease } from './garden-art.ts';
import { brush, cut, dot, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'xilin'}>['art'];
const { abs, sin, cos, exp, max, min, round } = Math;
const hump = (x:number,w:number) => exp(-x*x/(w*w));

function stone(x:number,z:number) {
  const spine = 9*sin(.036*x)+2*cos(.12*x);
  const shoulder = max(0,1-abs((z-spine)/113));
  const ridge = 88+84*hump(x-8,46)+45*hump(x-133,54)+42*hump(x+146,47)+12*hump(x-227,21);
  const texture = 4*sin(.104*x)+3*cos(.22*x)+6*sin(x*.054)+sin(x*.331);
  return max(1,min(1,(340-abs(x))/86)*shoulder*((ridge+texture)*(1+.048*cos(x*.12-z*.039))+
    7*sin(x*.061+z*.091))+5*hump(z-86,22));
}

// 皴纹和苔点跟着坡面。相机只在第一象限里走，沿两条轴由远到近叠画。
function mountain() {
  const width=77, depth=25;
  const table=Array.from({length:(width+1)*(depth+1)},(_,i)=>{
    const x=(i%(width+1)-width/2)*684/width+(seed(i)-.5)*5;
    const z=(Math.floor(i/(width+1))-depth/2)*242/depth+(seed(i+47)-.5)*6;
    return { x,z,h:stone(x,z),u:0,v:0 };
  });
  type Point=typeof table[number];
  const faces:{a:Point,b:Point,k:Point,l:Point,shade:number,glaze:number,detail:number}[]=[];
  for (let j=0;j<depth;j++) for (let i=0;i<width;i++) {
    const n=j*(width+1)+i,a=table[n],b=table[n+1],k=table[n+width+1],l=table[n+width+2];
    const dh=(b.h-a.h+l.h-k.h)/2, dz=(k.h-a.h+l.h-b.h)/2;
    const shade=.54+.014*dh-.012*dz+.09*cos(.101*a.x-.029*a.z)+.084*(seed(n*4)-.6);
    const glaze=ease(1,49,max(a.h,b.h,k.h,l.h))*ease(0,2,min(i,width-1-i,j,depth-1-j));
    if (glaze>.01) faces.push({a,b,k,l,shade,glaze,detail:seed(n+39)});
  }
  const pines=[[4,5,14],[12,4,25],[20,8,17]].map(([x,z,h])=>({x,z,h,y:stone(x,z)}));
  const palette=Array.from({length:96},(_,i)=>{
    const f=i/95;
    return 'rgb('+round(89+f*128)+','+round(137+f*94)+','+round(142+f*82)+')';
  });
  return (c:Pen,turn:number,high:number,near:number)=>{
    const angle=1.514*turn-.535*high-.57*near, elev=.02+.62*high-.36*near;
    const ax=cos(angle), az=sin(angle), by=cos(elev), bz=sin(elev);
    const scale=1.36+.17*turn-.445*high+.84*near;
    const x0=568+4*turn+38*high-46*near, y0=1328-64*high+189*near;
    for (const p of table) {
      p.u=x0+scale*(p.x*ax-p.z*az);
      p.v=y0+scale*((p.x*az+p.z*ax)*bz-1.17*p.h*by);
    }
    for (const {a,b,k,l,shade,glaze,detail} of faces) {
      const n=round(95*min(1,max(0,shade-(a.x*az+a.z*ax)/1130)));
      c.globalAlpha=glaze;
      c.fillStyle=c.strokeStyle=palette[n];
      c.beginPath(); c.moveTo(a.u,a.v); c.lineTo(b.u,b.v);
      c.lineTo(l.u,l.v); c.lineTo(k.u,k.v); c.closePath();
      c.lineWidth=1; c.fill(); c.stroke();
      if (detail<.3 && a.h>32) {
        c.strokeStyle=detail>.105?'#1a474830':'#fffdc759'; c.lineWidth=scale*.54;
        c.beginPath(); c.moveTo(a.u,a.v); c.lineTo(k.u,k.v); c.stroke();
      }
      if (a.h>31 && detail>.86) dot(c,a.u,a.v,1.37*scale,(1.5+detail*1.6)*scale,'#17394488',-.27+.72*seed(a.x));
    }
    c.globalAlpha=1;
    for (const p of pines) {
      const x=x0+scale*(p.x*ax-p.z*az),y=y0+scale*((p.x*az+p.z*ax)*bz-1.17*p.y*by);
      pine(c,x,y+scale*8,scale*p.h);
    }
    c.fillStyle=wash(c,y0-107,y0+12,'#fbfbf100','#e9f1e4a1','#eef4ec');
    c.fillRect(0,y0-107,1000,170);
  };
}

function pine(c:Pen,x:number,y:number,h:number) {
  c.save(); c.translate(x,y); c.scale(h/30,h/30);
  stroke(c,'M0 0 Q1 -10 -1 -15 T1 -29 M-1 -14 L6 -20 M-1 -17 L-6 -22','#365055',1.8);
  for (let i=0;i<10;i++) {
    const v=i%3;
    dot(c,(v-1)*6+seed(i)*5-3,v===1?-26+seed(i+4)*5:-18-seed(i+2)*5,5,2+seed(i)*2,
      i%4?'#244a4ae3':'#538579',-.3+seed(i)*.6);
  }
  c.restore();
}

// 像原画一样留出浅色的雾带。远近两层横向位移不同。
function mist() {
  const c=layer(725,127);
  for (let i=0;i<48;i++) {
    const x=104+seed(i)*508,y=38+seed(i+23)*50;
    c.save(); c.translate(x,y); c.scale(1,.058+.26*seed(i+31));
    const g=c.createRadialGradient(0,0,0,0,0,104);
    g.addColorStop(0,'#fffdf2ae'); g.addColorStop(1,'#f1f6ec00');
    dot(c,0,0,104,104,g); c.restore();
  }
  return c.canvas;
}

export function createXilinPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,art:Art) {
  const c=brush(canvas), cloud=mist();
  const sky=paperWash(500,'#fff','#e8f3f1','#f6f5e8','#dfefee');
  const nearSlope=liftPaper(cut(ink,0,0,art.width,art.height),196,249);
  const terrain=mountain(), hill=layer(1350,676);
  hill.scale(1.35,1.35); hill.translate(0,-850); hill.lineJoin='round';
  let last=-1;
  return (_time:number,t:number,d:number) => {
    const turn=ease(.024,art.side,d),high=ease(art.side,art.high,d),near=ease(art.enter,1,d);
    c.drawImage(sky,0,851,1000,500);
    c.save(); c.translate(1000-157*turn+76*high,1042-83*high+18*near);
    c.scale(-1,1); c.globalAlpha=.52;
    c.drawImage(nearSlope,-384,-94,1102,434);
    c.drawImage(nearSlope,657,-68,1020,415);
    c.restore();
    c.save(); c.globalAlpha=.67;
    c.drawImage(nearSlope,295-159*turn+60*high,952-56*high-84*near,875,436); c.restore();
    c.drawImage(cloud,-45-134*turn+53*sin(t*.15),1017-31*high,687,81);
    if (abs(d-last)>.0005) {
      last=d;
      hill.clearRect(0,849,1000,503);
      terrain(hill,turn,high,near);
    }
    c.drawImage(hill.canvas,0,850,1000,501);
    c.drawImage(cloud,127+255*turn-214*high+sin(t*.11)*94,1198-25*high+37*near,813,100);
    // 靠近时侧坡挡住峰顶，山谷留下开口。原图右下角的题注仍由文字层绘制。
    c.save(); c.translate(1111+48*turn-89*high-295*near,1148-37*high-388*near);
    c.scale(-1,1);
    c.drawImage(nearSlope,-100,-49,1067+270*near,398+436*near);
    c.restore();
    c.save(); c.translate(-59-61*turn+63*high+78*near,1140-42*high-162*near);
    c.drawImage(nearSlope,0,-40,968+415*near,358+302*near); c.restore();
    // 近处的山脊从坡脚长出，留出原页的题名和注释。
    c.save(); c.globalAlpha=.94*near;
    c.drawImage(nearSlope,942-548*near,1113-350*near,872,652);
    c.save(); c.translate(1237,987); c.scale(-1,1); c.drawImage(nearSlope,0,0,828,511); c.restore();
    shape(c,'M-10 943 C91 942 86 1071 141 1154 Q179 1232 294 1292 L449 1349 H-10Z',
      wash(c,948,1342,'#94c4ba','#538486','#98bbb7'));
    shape(c,'M1010 1011 C931 1055 938 1176 877 1243 Q835 1291 675 1348 H1010Z',
      wash(c,1011,1341,'#b3cec7','#548986','#8cad9e'));
    for (let i=0;i<15;i++) {
      const f=i/15, left=i%2;
      pine(c,left?148*f:1005-105*f,left?969+213*f:1035+189*f,24+seed(i)*45);
    }
    c.restore();
    c.drawImage(cloud,-84+sin(.14*t)*87,1247,1157,148);
    c.drawImage(nearSlope,-17-61*turn+192*near,1236-41*high+109*near,894,313);
    c.save(); c.translate(1156,1178-16*turn+20*high+171*near); c.scale(-1,1);
    c.drawImage(nearSlope,0,0,1181,342); c.restore();
  };
}
