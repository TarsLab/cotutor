/**
 * 《在天晴了的时候》沿原画的小径读到溪边。低头的小白菊跨页才绽开，
 * 滑杆管花瓣、凤蝶抖落的水珠和山上的云影。停住后只剩叶梢、溪水和触须在动。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, dot, grain, leaf, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light, margin } from './scene-margin.ts';
import { wings } from './spring-insects.ts';

type Art=Extract<LandscapeDesign,{renderer:'afterrain'}>['art'];
const {sin,cos,PI}=Math;

function dew(c:Pen,x:number,y:number,k:number) {
  dot(c,x,y,6*k,7*k,'#348f9a78',.42);
  dot(c,x,y-1.3*k,5.1*k,5.6*k,'#d1ffff94');
  dot(c,x-2*k,y-3*k,2.3*k,1.8*k,'#fff');
  dot(c,x+2*k,y+2*k,1.4*k,1*k,'#f2ffff');
}

function daisy(c:Pen,x:number,y:number,k:number,raised:number,bloom:number,wind:number) {
  c.save();c.translate(x,y);c.scale(k,k);
  const tilt=(1-raised)*1.69+wind, bx=58*sin(tilt),by=-87-63*cos(tilt);
  stroke(c,'M0 0Q-22 -133 '+bx+' '+by,'#46754c',5.3);
  stroke(c,'M2 0Q-17 -132 '+bx+' '+by,'#b3bb63',2.2);
  leaf(c,-4,-46,65,20,-2.23+wind,'#548c59');
  leaf(c,-5,-29,77,22,-.66+wind,'#63954f');
  c.translate(bx,by);c.rotate(tilt+.24);
  dot(c,0,4,17,11,'#668b4d');
  for(let j=0;j<18;j++) {
    const r=(j%2?1:-1)*Math.ceil(j/2)*PI/9;
    const u=ease(.02+.39*j/17,.57+.42*j/17,bloom);
    c.save();c.rotate(r*(.121+.879*u));c.scale(.65+.37*u,.72+.28*u);
    shape(c,'M0 -4C-34 -52 13 -64 6 -24L3 -6Z',j%2?'#fffef1':'#f0f6ed','#749a887d',1.4);
    stroke(c,'M2 -9L-5 -35','#c3cba1',1.2);
    c.restore();
  }
  dot(c,0,-4-10*(1-bloom),8+6*bloom,3+10*bloom,'#d29320');
  for(let j=0;j<24;j++){
    const r=Math.sqrt(j)*2.4;
    dot(c,cos(j*2.4)*r,-6-10*(1-bloom)+sin(j*2.4)*r*bloom,2,2,j%3?'#ffd856':'#f2b73a');
  }
  if(bloom>.79)dew(c,-29,-27,.58*ease(.79,1,bloom));
  c.restore();
}

// 溪水在右页向左下出画。前后两个脚步在入水点推开各自的一圈水。
function ford() {
  const bed=margin(480,472,.48),p=bed.pen;
  p.fillStyle=wash(p,0,465,'#e1edab','#d1df91','#c1e1ba','#eac584');p.fillRect(0,0,480,472);
  shape(p,'M84 -12Q303 91 150 153T115 281L-80 321V-7Z','#b58f6381');
  shape(p,'M-10 153C103 216 389 99 501 294L480 475H0Z',wash(p,137,427,'#85caba','#79d6dc','#5ab0bb','#bde1b8'));
  for(let j=0;j<69;j++){
    const x=480*seed(j),y=157+196*seed(80+j)+51*sin(x/163);
    dot(p,x,y,6+24*seed(j+8),1.6,j%3?'#fffee8a6':'#198fafa0',.04);
  }
  for(const [x,y,k] of [[127,199,17],[86,237,25],[362,277,45],[43,332,34],[315,164,18],[335,169,12],[376,396,48]]){
    dot(p,x+6,y+3,k*1.4,k*.27,'#37777972');
    dot(p,x,y-k*.26,k,k*.56,'#6b8780',-.1);
    dot(p,x-4,y-k*.49,k*.82,k*.39,'#b2ae91',-.11);
    dot(p,x-7,y-k*.63,k*.5,k*.17,'#f8edd2',-.16);
  }
  return bed.finish();
}

function ridge() {
  const hill=margin(810,306,.5),p=hill.pen;
  const rim='M0 175Q43 171 139 83T301 79Q333 102 407 68Q542 2 613 61Q707 132 810 133V330H0Z';
  shape(p,rim,wash(p,48,272,'#6caca0','#a9c891','#e7ecbc'));
  p.clip(new Path2D(rim));
  for(let j=0;j<210;j++){
    const x=810*seed(j),y=218*seed(j+50);
    dot(p,x,y,3+8*seed(j+3),6+15*seed(j+7),j%2?'#1c7e5e30':'#eef3933d',.21);
  }
  shape(p,'M0 145Q226 209 378 114T704 123L851 320H0Z','#609b5666');
  return hill.finish();
}

export function createAfterrainPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),fly=wings(true),paper=grain(c);
  const brook=page?ford():null, hill=page?ridge():null;
  const bed=margin(400,450,.36),p=bed.pen;
  light(p,183,208,210,'#96bb59bf','#b2dc9f00');
  for(let j=0;j<38;j++){
    const x=174+sin(j*19)*97,y=257+76*seed(j);
    leaf(p,x,y,61+119*seed(j+19),8+12*seed(j+8),-1.61+.94*sin(j),['#a8be588c','#31765790','#75a05393','#58985984'][j%4]);
  }
  const blades=bed.finish();
  return (_time:number,t:number,d:number,manual:boolean)=>{
    const e=(l:number,r:number)=>ease(l,r,d);
    const close=e(.02,a.flower)-e(.588,a.ford), bloom=e(.31,a.flower), fordStep=e(.624,a.ford);
    const wind=.035*sin(1.02*t+3*d),cloud=e(a.cloud,1), lift=e(a.mud,a.head);
    c.fillStyle='#fffef8';c.fillRect(0,0,1000,1414);
    c.save();
    c.translate(page?0:1000,0);
    c.scale(1+.051*close,1+.027*close);
    c.drawImage(ink,page?727:0,0,page?729:727,1017,page?0:-1000,-13*close,1000,1414);
    c.restore();

    if(page && brook && hill) {
      c.save();c.globalAlpha=e(a.spread,a.barefoot);
      c.translate(-90+7*fordStep,723-77*fordStep);
      c.drawImage(brook,0,0);
      for(let i=0;i<2;i++){
        const step=e(.689+.036*i,.731+.035*i);
        const x=198+63*i,y=205+74*i;
        for(let j=0;j<2;j++)ring(c,x,y,88,24,t*.44+step*.87+j*.5,'#f2fff5');
        for(let j=0;j<10;j++) {
          const radius=step*(38+49*seed(j)), b=PI*.2*j;
          const h=step*(1-step)*4;
          if(h)dew(c,x+cos(b)*radius,y+sin(b)*radius*.27-h*65*seed(j+7),.9*h);
        }
      }
      c.restore();
      c.save();c.globalAlpha=e(a.ford,a.cloud);
      c.translate(87-68*cloud,1224);c.scale(1.2,.61);c.drawImage(hill,0,0);
      c.save();c.clip(new Path2D('M90 124Q161 23 208 48L290 75Q330 100 403 71Q534 4 628 76L760 153V222H101Z'));
      const x=129+510*cloud+10*sin(t*.3);
      light(c,x,123,154,'#145337ba','#15634b00');
      light(c,x+91,101,103,'#24714d9c','#1c704900');c.restore();
      c.restore();
      c.save();c.globalAlpha=e(a.ford,a.cloud);
      light(c,94+826*cloud,24+20*sin(8*cloud),154,'#1d605a82','#638e6100');
      light(c,745-370*cloud,21,172,'#ffeda5ae','#f6da8100');
      c.restore();
    } else {
      for(let i=0;i<10;i++)ring(c,52+72*i,1077+8*i+10*cos(i),63,9,t*.44+i*.74,'#eefefd');
      c.save();c.globalAlpha=.52+.48*e(.002,a.grass);
      c.drawImage(blades,-115+37*lift,531-53*lift,381,422);
      for(let i=0;i<12;i++){
        const x=17*i,y=783+18*sin(i)-52*lift;
        const len=76+92*seed(i),a=-1.32+.71*sin(i*1.48)+wind*2;
        leaf(c,x,y,len,11+12*seed(i+2),a,i%2?'#43804e':'#6ea752');
        dew(c,x+.92*len*cos(a),y+.92*len*sin(a),.74*e(.03,.154));
      }
      c.restore();
    }
    const x=page?156:191, y=page?544:824;
    const sway=sin(t*.74)*3;
    c.save();
    c.globalAlpha=page?1-.66*fordStep:1;
    c.translate(x+sway,y-12*lift); c.scale(.82+.25*close,.82+.25*close);
    if(page)c.drawImage(blades,-230,-217,393,422);
    light(c,-13,22,119,'#acc372ad','#c2d38f00');
    for(const [x,y,z,j] of [[-123,-16,.57,1],[55,62,.72,2],[-51,50,.76,3],[0,0,1.05,0]]) {
      const raised=e(.181+.007*j,a.head+.005*j);
      daisy(c,x,y,z,raised,e(.306+.006*j,a.flower+.005*j),wind+sin(j*1.7)*.25+.14*sin(31*d)*(1-bloom));
    }
    c.restore();
    // 还没翻页就在空处横滑，可以先在左页的花上试着开合。随读时让凤蝶只在写到它的右页出现。
    if(page||manual) {
      const shake=e(a.flower,a.wing),drift=e(a.wing,a.spread),leave=e(.584,.684);
      const bx=133+80*drift+39*sin(5*drift)+136*leave+2*cos(3*t),by=381-119*drift-404*leave+3*sin(t*2);
      c.save();c.globalAlpha=e(.32,.38)*(1-leave);
      if(!page)c.translate(19,272);
      const beat=.12+.82*Math.abs(cos(12*t+34*d));
      const rest=.975-.9*e(a.spread,.595)+.022*sin(t*1.48);
      const open=(.36+.21*cos(29*shake))*(1-drift)+rest*drift;
      const flutter=4*drift*(1-drift)+leave;
      fly(c,bx,by,.52+.4*drift-.46*leave,-.34+.48*drift+.13*sin(25*shake)+leave,open*(1-flutter)+beat*flutter,.15,t);
      for(let i=0;i<7;i++){
        const k=e(.391+i*.002,.423+i*.001);
        if(k<1)dew(c,bx+(i%2?1:-1)*(26+(30+i*11)*k),by-22+9*i-151*k+250*k*k,.85*(1-k*k));
      }
      c.restore();
    }
    if(!page&&manual&&d>a.barefoot){
      const hit=e(a.barefoot,a.ford);
      for(let i=0;i<3;i++){
        const x=547+144*i,y=1088+32*i;
        ring(c,x,y,139,39,t*.44+i*.53+hit,'#f9fffb');
        ring(c,x+22,y,103,27,t*.44+i*.73+hit+.37,'#239e9480');
      }
      c.save();c.globalAlpha=e(a.ford,a.cloud);
      light(c,133+736*cloud,64,137,'#11564294','#14706100');c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,1414);
  };
}
