/**
 * 《骑鹅旅行记》贴近墙头的两次起飞。鹅翼依次转动肩、腕和飞羽。
 * 第一次还没有小乘客，第二次男孩先挂在颈下，升到高处以后才爬上背。
 */
import { dot, mix, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const {sin,cos}=Math;
const edge='#879d9f';

function wing(p:Pen,angle:number,spread:number,far:boolean){
  const press=sin(angle),lag=sin(angle-.63),trail=sin(angle-1.18);
  const elbow=-9-36*press*spread,tip=elbow-29*lag*spread;
  const baseY=far?-19:-8;
  p.save();p.translate(2,baseY);
  if(far)p.transform(.82,.08,.41,.97,-6,-10*spread);
  const x=31+23*spread,reach=x+32+13*cos(angle);
  // 翼尖在上行时稍收拢。每片羽毛从腕部向后散开，在翼缘下面保留叠色。
  for(let j=0;j<11;j++){
    const u=j/10;
    const X=x+u*(reach-x),Y=mix(elbow,tip,u)+3;
    const dx=32+u*35+11*lag,dy=13+16*(1-u)-36*trail*spread;
    p.save();p.translate(X,Y);p.rotate(Math.atan2(dy,dx));
    p.scale(Math.hypot(dx,dy)/57,.86+.27*(1-u));
    shape(p,'M-8 -7Q27 -16 57 0Q34 7 1 7Z',
      wash(p,-12,7,far?'#adc2c7':'#fefefa',far?'#dae7e8':'#deebef'),'#78929582',.76);
    stroke(p,'M1 0Q27 -4 52 0','#ffffff9e',.8);p.restore();
  }
  const back='M-29 2Q-19 '+(elbow-26)+' '+x+' '+(elbow-12)+'Q'+reach+' '+(tip-19)+' '+(reach+14)+' '+tip+
    'Q'+x+' '+(elbow+22)+' 3 21Q-21 21 -29 2Z';
  shape(p,back,wash(p,elbow-14,22,far?'#d1e1e6':'#fcfdf9',far?'#c5d6d7':'#ebf3f2'),edge,.95);
  for(let j=0;j<6;j++){
    const X=x*j/6,Y=elbow*j/6;
    stroke(p,'M'+X+' '+Y+'q7 16 20 2','#77959845',1.1);
  }
  p.restore();
}

function passenger(p:Pen,x:number,y:number,climb:number,reach:number){
  p.save();p.translate(x,y);p.scale(reach,reach);
  p.rotate(-.27-climb*.33);
  stroke(p,'M-4 8L-9 23L-1 31M3 9L5 21L15 28','#3e6675',6);
  stroke(p,'M-4 31l7 -1M14 28l5 -2','#623f38',4);
  shape(p,'M-11 -9Q4 -15 9 -3L8 14L-10 12Z','#9d3e2f','#743426',.8);
  dot(p,-5,-17,8,9,'#daa473');dot(p,-8,-17,1,1,'#423129');
  shape(p,'M-16 -22Q-7 -32 4 -24L9 -18L-7 -21L-13 -19Z','#a24535');
  stroke(p,'M1 -23l14 -3','#50765b',2.3);
  stroke(p,'M-4 -5L-17 3L-25 -4','#f1ddad',5.4);
  dot(p,-24,-6,2.6,3,'#ddaa7d');
  p.restore();
}

export function takeOff(p:Pen,t:number,flight:number,spread:number,contact:number,climb:number){
  const phase=t*5.42+flight*1.27;
  const long=flight*.95+.03+.02*sin(.79*t);
  const neckX=-77-76*long,neckY=-86+78*long+1.7*sin(1.17*t);
  p.save();p.lineCap='round';
  const shiver=1.9*spread*cos(phase-.4);p.translate(0,shiver);
  if(spread>.02){
    p.save();p.globalAlpha*=spread;wing(p,phase-.11,spread,true);p.restore();
  }
  for(const side of [-1,1]){
    p.save();p.translate(13*side,19);p.rotate(-flight*1.38+.06*side);
    stroke(p,'M0 0L4 14L0 31','#d98348',5);
    shape(p,'M0 28L-21 31L-15 34L-19 37L7 36Z','#e59a50','#cb6d38',1);p.restore();
  }
  const neck='M-44 1C-85 0 '+(neckX+42)+' '+(neckY+9)+' '+neckX+' '+neckY;
  stroke(p,neck,edge,23);stroke(p,neck,'#e2edee',21);stroke(p,neck,'#fdfdf9',14);
  shape(p,'M-68 -9Q-29 -38 23 -25Q54 -15 86 -29L77 -11L83 -10Q50 28 13 33Q-61 39 -68 -9Z',
    wash(p,-26,37,'#fffffb','#f7fcf9','#c7dbdd'),edge,1.16);
  p.save();p.translate(neckX,neckY);p.rotate(-.06-.09*sin(.81*t));
  dot(p,0,-1,19,15,wash(p,-15,14,'#fffefa','#fdfdf9','#d2e3e7'));
  shape(p,'M-11 -1L-21 -4L-38 5Q-37 11 -22 10L-8 7Z','#ed9359','#bb784b',.81);
  dot(p,-17,-3,6.6,6.5,'#ef985b');dot(p,-21,1,1.6,.7,'#9f5929');
  stroke(p,'M-36 6Q-19 8 -10 3','#a8643e',.9);
  dot(p,-7,-5,2.7,2.7,'#393a36');dot(p,-8,-5.8,.72,.75,'#fff');p.restore();
  if(contact>0){
    const x=mix(-71,-16,climb),y=mix(neckY*.48+15,-36,climb);
    passenger(p,x,y,climb,contact);
  }
  if(spread<1){
    p.save();p.globalAlpha*=1-spread;
    shape(p,'M-35 -15Q-1 -38 69 -12Q57 8 13 14Q-36 20 -35 -15Z',wash(p,-24,18,'#ffffff','#ebf3f4','#c9dce2'),edge,.92);
    for(let j=0;j<5;j++)stroke(p,'M'+(j*7-3)+' -8q9 9 24 8','#a8c3cc',.9);
    p.restore();
  }
  if(spread>.01){
    p.save();p.globalAlpha*=spread;wing(p,phase,spread,false);p.restore();
  }
  if(contact>0&&climb<1){
    p.save();p.globalAlpha*=contact*(1-climb);
    stroke(p,'M-80 '+(neckY*.47+10)+'q-14 -20 -8 -25l13 -2','#efe1bb',4);p.restore();
  }
  p.restore();
}
