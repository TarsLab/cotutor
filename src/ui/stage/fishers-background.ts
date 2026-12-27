/**
 * 《江上渔者》原页动景。岸上木埠、原画小船和前后两列江浪各在一层。
 * 浪头升过船舷时仍露出竹篙，浪过后又能看见原来的两位渔人。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { cut, dot, leaf, liftPaper, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { distantBird, ripples } from './upper-river.ts';
import { verseWindow } from './verse-window.ts';

type Art = Extract<LandscapeDesign,{renderer:'fishers'}>['art'];
const { sin, cos, PI } = Math;

// 埠头上行人往返。脚落在同一排木板上，视点移向江心时岸比船先退去。
function pier(p:Pen,t:number,near:number) {
  for (let j=0;j<6;j++) {
    const x=j*74;
    shape(p,'M'+x+' -28l12 -1 4 125 -14 5Z','#735750');
    stroke(p,'M'+(x+3)+' -25l1 115','#dfc4a388',2);
  }
  shape(p,'M-300 -15L420 -15 426 6H-300Z','#705349');
  for(let j=0;j<17;j++) {
    const x=26*j;
    shape(p,'M'+x+' -41h23l-22 33h-23Z',j%3?'#a2866a':'#ae947d');
  }
  for(let j=0;j<6;j++){
    const dir=j%2?-1:1,step=t*3.3+j;
    const x=41+j*39+dir*34*sin(t*.48+j);
    const h=1.21+seed(15+j)*.29;
    p.save();p.translate(x,-22+4*sin(j));p.scale(dir*h,h);
    const leg=7*sin(step);
    stroke(p,'M'+leg+' 0L-2 -25L'+(-leg)+' 0','#38353b',4);
    p.translate(0,-Math.abs(sin(step))*1.8);
    shape(p,'M-5 -49Q4 -54 9 -40L13 -16L-11 -17Z',['#694544','#467081','#435260','#af775e','#847751','#714a42'][j]);
    dot(p,1,-53,5,7,'#c09576');dot(p,-1,-58,6,4,'#242e36');
    dot(p,j%2?1:-4,-61,2.8,2.6,'#36303a');
    stroke(p,'M1 -44Q2 -35 '+(9+leg/2)+' -33','#e2cfb98a',3);
    p.restore();
  }
  for(let j=0;j<6;j++) {
    const x=j*74;
    for(let i=0;i<4;i++)dot(p,x+6*sin(t*1.46+i),88+i*5,21+8*seed(j+i),1.55,'#f6faf5a6');
  }
  // 三尾鲈鱼落在竹筐里。先看到鱼鳞的亮边，再回头找江上的船。
  p.save();p.translate(344,4);p.scale(.76+near*.15,.76+near*.15);
  dot(p,0,-23,73,31,'#65443b');dot(p,0,-32,73,32,'#c29863');dot(p,0,-32,65,27,'#695547');
  for(let i=0;i<3;i++){
    p.save();p.translate(-4+i*5,-51+i*16);p.rotate((i-1)*.125);p.scale(i===1?-1:1,1);
    shape(p,'M-44 0Q-31 -19 31 -5L50 -14 46 -1 52 7 31 0Q-18 16 -44 0Z',
      wash(p,-10,9,'#384e55','#93a9a4','#fbf6de'),'#474d4e',.7);
    for(let k=0;k<16;k++)dot(p,seed(k+5)*46-20,-7+seed(k)*7,.67,.84,'#2c3b49');
    stroke(p,'M-23 -7Q-18 -2 -23 6','#454340');
    dot(p,-33,-3,2.7,2.2,'#edede1');dot(p,-33,-3,1.6,1.8,'#242e39');p.restore();
  }
  stroke(p,'M-71 -30C-62 8 65 12 72 -31','#e2c58f',5);
  for(let x=-63;x<=63;x+=9)stroke(p,'M'+x+' '+(-x*x*.004)+'l2 6','#dcc399',1.7);
  p.restore();
}

// 大浪有一段比水面快的白沫。用同一条曲线算着色、浪尖和水珠位置。
function swell(p:Pen,t:number,at:number,height:number,x:number,depth:number,washColor:string) {
  const water=new Path2D();
  function top(u:number) {
    const x0=(u-x)/190;
    return at-height*Math.exp(-x0*x0*.68)+8*sin(.021*u+t*1.9)+4*cos(.052*u-t*2.3);
  }
  for(let u=-30;u<1050;u+=9) {
    if(u< -29)water.moveTo(u,top(u));else water.lineTo(u,top(u));
  }
  water.lineTo(1060,968);water.lineTo(-30,968);water.closePath();
  shape(p,water,wash(p,at-height,at+depth,washColor,'#a9c1c9','#e1e9eb'));
  for(let j=0;j<117;j++){
    const u=j*9+9*sin(t*1.48+j*.65),s=seed(j+10),v=top(u);
    dot(p,u,v+4+s*15,4+s*15,4+s*6,'#49727847',-.21);
    dot(p,u,v,7+s*10,2+s*8,j%3?'#f9faf4c9':'#fbfffa89',-.19);
    if(s>.7)dot(p,u-7,v-6-8*cos(t*2+j),s*2.4,s*1.8,'#fff');
    if(j%3===0)stroke(p,'M'+u+' '+(v+17)+'q-5 -13 5 -12q9 1 5 8','#52637673',1.24);
  }
}

export function createFishersPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number) {
  const frame=verseWindow(canvas),p=frame.p;
  const boat=cut(ink,246,243,282,161,
    'M7 132L37 89 24 79 43 75 46 63 42 60 48 42 58 35 50 28 56 22 64 18 74 24 86 1 90 1 79 33 83 52 73 46 67 60 74 83Q105 68 134 104L138 116 168 120 167 112 155 99 159 85 153 82 164 70 181 72 179 81 195 108 216 116 255 128 259 138 249 144 281 159 254 157 235 147 187 150 153 146 88 130 54 115 39 94 10 135Z');
  const reeds=liftPaper(cut(ink,0,396,514,207,'M0 0H214L285 78 456 79 510 207H0Z'),119,210);
  const sky=liftPaper(cut(ink,6,3,590,237),184,247);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,foot=0)=>{
    const h=frame.start(foot),near=ease(a.shore,a.catch,d)*(1-ease(a.catch,a.farther,d));
    const out=ease(a.crowd,a.boat,d),open=ease(a.out,a.roll,d);
    const shove=ease(a.boat,a.hidden,d)*(1-ease(a.hidden,a.clear,d));
    const relax=ease(a.clear,a.last,d),wind=.36+.64*ease(a.farther,a.tip,d)-.32*relax;
    const small=1-foot*.29;
    const horizon=h*.325;
    p.fillStyle=wash(p,0,horizon+119,'#fff','#f4f5f5','#bacfda');p.fillRect(0,0,1000,944);
    p.globalAlpha=.84;
    p.drawImage(sky,-53-out*71,-30,1230,horizon+103);
    p.globalAlpha=1;
    p.fillStyle=wash(p,horizon-56,horizon+65,'#ccdce000','#d2dee49a','#c3d6dd');
    p.fillRect(0,horizon-56,1000,960);
    for(let j=0;j<3;j++)distantBird(p,567+j*56-out*101+23*sin(t*.4+j*.4),horizon*.78-26*sin(j),.67,t+j,'#607681');
    ripples(p,t,1000,horizon,303,76,'#fff9','#697b9569',wind);
    const x=mix(772,559,out)+34*sin(d*14)+9*sin(t*.84),s=(.61+.92*open-.13*relax)*small;
    const y=h*.584+29+wind*(16*sin(t*1.84+d*10)-24*shove);
    swell(p,t+.77,y-31*s,wind*44,320+279*sin(t*.43),92,'#69909e');
    p.save();p.translate(x,y);
    p.rotate(wind*.084*sin(t*1.83+d*10+PI*.42)-.078);p.scale(s,s);
    p.drawImage(boat,-143,-148);p.restore();
    swell(p,t,y+18*s,(23+shove*113)*s,x-54*s+205*(d-a.hidden)+31*sin(t*.86),128,'#507c89');
    swell(p,t*.93+1.14,y+69*s,(18+23*wind)*s,x+262*cos(t*.55+1.9),99,'#6e9ca9');
    ripples(p,t*1.3,1000,y+93*s,199,64,'#ffffffe0','#546e885e',2.2);
    const z=(1.03+near*.58)*small;
    p.save();p.translate(mix(-15,-745,out)-60*near,h*.732+14);p.scale(z,z);pier(p,t,near);p.restore();
    p.save();p.translate(-59+near*26-out*179,h+26);p.scale(1.51-.17*open,.94+.28*near-.37*foot);
    p.rotate(.017*sin(1.6*t)-.024);p.drawImage(reeds,0,-204);p.restore();
    for(let j=0;j<7;j++) {
      const x0=838+j*35+out*146,dx=49+21*sin(.96*t+j)*wind,dy=120*small-26*cos(j);
      stroke(p,'M'+x0+' '+(h+24)+'q10 -65 '+dx+' '+(-dy),'#4c62687e',2);
      leaf(p,x0+dx,h+24-dy,54,5,-.8,'#31586396');
    }
    frame.finish();
  };
}
