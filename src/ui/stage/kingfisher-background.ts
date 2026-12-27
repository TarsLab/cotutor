/**
 * 《搭船的鸟》从船上看。原画中小鸟不到四十像素，把木桩留在船上，另画能收翅、抓桩和吞鱼的翠鸟。
 * 两页共用动作进度。下一页从船沿看水，原文写“不见了”时水面上只剩下涟漪。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'kingfisher'}>['art'];
const { sin, PI }=Math;

// 从肩关节展开。内侧飞羽先抬，外侧长羽在转向和落脚时散开。
function wing(c:Pen, amount:number, beat:number, back:boolean) {
  c.save(); c.translate(4,1);
  c.rotate(-.46+amount*(1.3+beat*.64));
  c.scale(1+.41*amount,.86+.12*amount);
  const fan=new Path2D();
  fan.moveTo(3,0);
  fan.bezierCurveTo(-8,-18,-30,-19-amount*12,-48,-9-amount*7);
  for(let i=0;i<7;i++){
    const x=-51+i*4.6,y=-5+i*2.6+(i-2)*3.7*amount;
    fan.quadraticCurveTo(x-3,y+1,x+6,y+.4);
  }
  fan.quadraticCurveTo(-1,15,3,0);
  c.fillStyle=back?'#174762':wash(c,-17,19,'#4fd5cc','#0585a4','#165485','#1b3e5e');
  c.fill(fan); c.clip(fan);
  for(let i=0;i<9;i++) {
    const y=-12+i*3.3+(i-4)*3.4*amount;
    stroke(c,'M-7 -4Q-27 '+y+' -57 '+(y+3+i*amount),i%2?'#92e1e98c':'#153c6599',1.05);
  }
  if(!back)for(let i=0;i<23;i++)
    dot(c,-3-25*seed(4*i),-9+16*seed(3*i+1),1.5,.72,i%2?'#8de3d3':'#51b4d6',-.32);
  c.restore();
}

function minnow(c:Pen, phase:number, swallowed:number) {
  c.save();
  // 喙合上之前，小鱼从横衔转到顺着喙尖的方向。
  c.translate(65-37*swallowed,-14);
  c.rotate(-.28+.14*sin(phase)-1.26*swallowed);
  c.scale(1,1-.68*swallowed);
  c.rotate(.1*sin(phase*2));
  shape(c,'M-1 -12Q-11 -6 -1 16L-8 25L0 22L6 26L1 16Q10 -4 3 -11Z',
    wash(c,-11,24,'#386b6b','#b5e3db','#578c82','#507877'),'#346065',1.1);
  stroke(c,'M3 -7Q5 2 0 14','#fffcdf',2.7);
  dot(c,0,-7,1.6,1.6,'#22393e');
  c.restore();
}

function bird(c:Pen, flap:number, flight:number, feet:number, turn:number, look:number,
              fish:number, gulp:number, blink:boolean) {
  const jaw=ease(0,.4,gulp)*ease(1,.55,gulp);
  wing(c,flight,-flap,true);
  shape(c,'M-10 6L-50 22L-48 27L-23 21L-39 27L-35 29L-8 18Z','#145b79');
  stroke(c,'M-44 24L-3 9','#49b7be',2);
  c.save(); c.translate(0,17); c.rotate(1.5*(1-feet));
  for(const x of [-7,6]){
    stroke(c,'M'+x+' 0l-2 14l6 4m-6 -4l10 2m-9 -2l-7 4','#924028',3.1);
    stroke(c,'M'+(x+.4)+' 0l-2 14l7 2','#e06731',1.82);
  }
  c.restore();
  shape(c,'M-37 22C-28 -17 -7 -16 14 -19Q44 6 4 24Q-13 29 -37 22Z',
    wash(c,-21,24,'#006972','#0fa8b2','#0d77a5','#2d6790'),'#2b5d61',1.24);
  shape(c,'M16 -16C39 -2 21 23 -6 24L-28 22C-15 14 -16 -6 16 -16Z',
    wash(c,-17,22,'#fff5da','#fea617','#d9691d','#ea882b'));
  for(let j=0;j<24;j++)
    dot(c,16-23*seed(j),3+16*seed(33+j),2.6,1.1,'#ffdd8c66',-.55);
  c.save();
  c.translate(16,-11); c.rotate(look-.63*jaw);
  // 转向水面时先经过正面。喙会因透视变短，头骨和眼睛不能被压扁。
  c.translate(9*(turn-1),0);
  c.scale(turn<0?-1:1,1);
  const side=Math.abs(turn);
  shape(c,'M-27 4Q-13 -31 15 -28C32 -25 36 -11 31 -2Q17 16 4 12L-7 4L-23 8L-18 3Z',
    wash(c,-28,9,'#40c0bc','#018878','#054c5d'),'#2b6570',1);
  for(let i=0;i<13;i++){
    const x=i*3-14;
    dot(c,x,-19+((x-9)**2)/49+(i%3)*2,2,1,i%2?'#1e6166':'#8cdbbb',-.26);
  }
  c.save();
  c.translate(9*(1-side),0); c.scale(side,1);
  shape(c,'M-10 2Q1 0 6 5L1 11L-12 8Z','#fff3cd');
  shape(c,'M2 -4Q13 0 30 -7Q20 9 10 6Z','#ec811b');
  shape(c,'M11 7L30 -2Q28 10 20 15L8 12Z','#fff6dc');
  c.restore();
  if(side<1) {
    dot(c,6,7,18*(1-side),7,'#fff6dc');
    dot(c,-8,-10,5*(1-side),blink?.81:4.8*(1-side),'#0b222e');
    if(!blink) dot(c,-9,-12,1.6*(1-side),1.6*(1-side),'#fffcdf');
  }
  dot(c,20,-10,5.3,blink?.81:5.1,'#0b222e');
  if(!blink) dot(c,21,-11.7,1.76,1.76,'#fffcdf');
  if(side<1) {
    c.save(); c.globalAlpha*=1-side;
    shape(c,'M0 -7Q6 -11 13 -7L'+(6+53*side)+' 9Z','#ca512e','#873324',1);
    c.restore();
    c.globalAlpha*=side;
    c.translate(7*(1-side),0); c.scale(side,1);
  }
  c.save(); c.translate(27,-6); c.rotate(.19*jaw);
  shape(c,'M0 -1L47 4Q18 7 0 6Z','#b23d27','#793938',.73); c.restore();
  if(fish>0){
    c.save(); c.translate(-16,11); c.globalAlpha*=fish;
    minnow(c,flap,gulp); c.restore();
  }
  shape(c,'M27 -9Q51 -7 74 -2L27 -3Z','#882e27','#5f3232',.8);
  stroke(c,'M29 -7L64 -3','#f36a38',1.35);
  c.restore();
  wing(c,flight,flap,false);
}

// 船头在原图内的缆桩位置为 (346,700)。横移、升沉和透视都由同一根桩定位。
function hull(ink:HTMLImageElement) {
  const p=layer(420,246);
  const edge=new Path2D('M0 6L67 10Q85 11 83 40L71 38L71 85Q211 90 338 103L338 89Q343 83 354 88L356 104L405 108L407 123L394 130L395 145L416 138L416 154Q304 219 245 225Q167 237 0 229Z');
  p.clip(edge); p.drawImage(ink,0,-613);
  return p.canvas;
}

function rain(c:Pen,time:number,t:number,r:Art['rain'],bottom:number) {
  const wet=ease(r[0],r[0]+.53,time)*ease(r[1],r[1]-1,time);
  if(!wet)return;
  c.save(); c.globalAlpha=wet;
  for(let j=0;j<116;j++){
    const x=seed(4*j)*1065, y=((seed(4*j+1)+t*(.8+.28*seed(j)))%1)*bottom;
    stroke(c,'M'+x+' '+y+'l-4 17','#5593aa52',.8+1.2*seed(j*4+2));
  }
  for(let i=0;i<19;i++) ring(c,seed(i)*1000,bottom-136*seed(i+39),22,4,t*1.68+seed(i*4),'#538791b3');
  c.restore();
}

export function createKingfisherPainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, a:Art,page:number) {
  const c=brush(canvas), paper=grain(c), boat=hull(ink);
  const water=cut(ink,746,0,746,1057);
  const sky=cut(ink,0,0,746,318);
  return (time:number,t:number,d:number,manual:boolean,presence=1)=>{
    const close=page===1;
    const see=presence*(manual?1:ease(a.rain[1]-.29,a.rain[1]+.73,time));
    const approach=manual ? ease(0,.18,d) : ease(8.2,14.8,time);
    const dy=2.15*sin(t*1.53), dx=3.6*sin(.96*t);
    const x=(close?274:476+37*approach)+dx;
    const y=(close?84:979+22*approach)+dy;
    const h=close?127:1149;
    const scale=close?.72:1.04+.32*approach;
    const hit=close?680:801;
    c.fillStyle='#fff'; c.fillRect(0,0,1000,1414);
    c.drawImage(water,0,0,1000,1414);
    if(!close) {
      const far=-32+21*sin(.083*t)-36*approach;
      c.drawImage(sky,far,-8+dy*.35,1096,389);
      for(let i=0;i<3;i++) ring(c,far+810,156+dy*.35+4*i,88,5,t*.23+.3*i,'#fffefa9e');
    }
    c.save();
    const base=close?0:788, end=close?155:1414;
    c.fillStyle=wash(c,base,end,close?'#a7c4c8':'#e8f6f200','#a6d3d56b',close?'#f1f8f800':'#8eb8be6b');
    c.fillRect(0,base,1000,end-base);
    for(let i=0;i<107;i++){
      const y0=base+seed(i*5+2)*(end-base),x0=(seed(5*i)*1210+1220-t*(3+seed(i+3)*6)%1210)%1210-80;
      const width=16+seed(i*5+1)*83;
      dot(c,x0,y0+1.7*sin(t+i),width,.56+1.05*seed(i),i%3?'#ffffff77':'#538d9e30',sin(t*.7+i)*.02);
    }
    c.restore();
    const zoom=close?1.3:1.4+.28*approach;
    c.save(); c.translate(x,y); c.scale(zoom,zoom);
    if(close) {
      // 续页只见船头近处一段，下方留给捕鱼的五个动词。
      c.beginPath(); c.rect(-350,-76,524,117); c.clip();
    } else {
      dot(c,-95,131,151,17,'#4e696a46',-.102);
      for(let i=0;i<5;i++) ring(c,11,113+i*5,103+i*12,9,t*.28+.24*i,'#fffef5c9');
    }
    c.drawImage(boat,-346,-87); c.restore();
    if(!close) rain(c,time,t,a.rain,h+53);
    else {
      c.fillStyle=wash(c,102,154,'#ffffff00','#fff'); c.fillRect(0,102,1000,53);
    }
    if(see>0) {
      const plunge=ease(a.takeoff,a.dive,d), up=ease(a.rise,a.land,d);
      const coming=d>=a.rise;
      const swim=d>=a.dive&&!coming;
      const phase=coming?up:plunge, arch=sin(PI*phase);
      const flying=coming?1-ease(.82,1,up):ease(0,.16,plunge);
      const fold=ease(.42,.89,plunge);
      const flight=coming?flying*(.7+.3*arch):flying*(1-fold*.93);
      const px=coming?mix(hit-24,x,up):mix(x,hit,1-(1-plunge)**1.72);
      const py=coming?mix(h+45*scale,y-35*scale,up)-arch*(close?34:161):
        mix(y-35*scale,h+68*scale,plunge)-arch*(close?28:72);
      const pitch=coming?(-1.19*(1-up)+.34*arch):1.57*plunge;
      const at=coming?up:plunge;
      const flap=sin((coming?23:15)*at);
      const facing=coming?-1:1;
      const look=coming?.04:.19+.105*sin(t*1.4)-.53*fold;
      const turn=coming?1:mix(-1,1,ease(a.takeoff-.056,a.takeoff-.006,d));
      const gulp=ease(a.swallow,.99,d);
      const fish=coming?ease(.79,.59,gulp):0;
      if(!swim) {
        c.save(); c.globalAlpha=see;
        c.beginPath(); c.rect(0,0,1000,h); c.clip();
        c.translate(px,py); c.scale(scale*facing,scale); c.rotate(pitch);
        bird(c,flap,flight,1-flying,turn,look,fish,gulp,t%4.1<.093&&flight<.05);
        c.restore();
      }
      for(const [start,end,center] of [[a.dive-.051,a.land,hit],[a.rise+.005,a.swallow,hit-23]]) {
        if(d<start||d>=end)continue;
        const u=(d-start)/(end-start), spray=ease(.3,.06,u);
        c.save(); c.globalAlpha=see*ease(0,.087,u)*ease(1,.58,u);
        for(let i=0;i<4;i++){
          const radius=11+u*138+i*13+sin(t*2-i);
          c.beginPath(); c.ellipse(center,h,radius,radius*(close?.074:.134),0,.09,2*PI-.28);
          c.strokeStyle=i%2?'#fff':'#568d9e'; c.lineWidth=2.5-i*.42;c.stroke();
        }
        for(let i=0;i<24 && spray>.01;i++){
          const r=seed(i*7+1)-.5;
          const z=2*Math.sqrt(spray*(1-spray));
          dot(c,center+r*(57+131*(1-spray)),h-z*(.28+seed(i))*(close?23:65),1+2*seed(i),3+seed(i+2)*4,i%3?'#fff':'#61a4b9',r*1.65);
        }
        c.restore();
      }
    }
    c.fillStyle=paper; c.fillRect(0,0,1000,close?503:1414);
  };
}
