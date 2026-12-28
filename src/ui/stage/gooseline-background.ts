/**
 * 《秋天》原画的芦苇、松鼠和云分处不同距离。九只雁保留各自的位置次序，
 * 先聚到领雁两侧，再把两翼排平。短窗随读时把雁阵接到文字下方的天空。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, leaf, liftPaper, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art=Extract<LandscapeDesign,{renderer:'gooseline'}>['art'];
const { sin, PI }=Math;

export function flockShape(a:Art,d:number,index:number){
  const k=index-4,away=ease(a.row,a.far,d),line=ease(a.wedge+.025,a.row-.011,d);
  const join=ease(a.sky,a.wedge-.034,d),spread=.59+.41*join-.21*away;
  return {
    x:(k*68+(1-join)*(18*sin(index*3.7)-k*7))*spread,
    y:(Math.abs(k)*21*(1-line)+(1-join)*sin(1.7*index)*31)*spread,
    size:spread*(1-.085*Math.abs(k)/4),
  };
}

function goose(p:Pen,phase:number){
  const move=sin(phase);
  p.save();p.rotate(-.08);
  for(const wing of [-1,1]){
    p.save();p.scale(wing,1);
    p.rotate(-.17-.59*move);
    const col=wing===-1?'#35495d':'#415769';
    shape(p,'M0 -1Q11 -13 16 -5Q22 -3 31 0L24 2L29 4Q22 5 15 1L11 2L3 6L0 4Z',col);
    stroke(p,'M5 -3Q15 -8 21 -2','#b7cdcd',1);
    p.restore();
  }
  dot(p,0,3,4.4,8,'#253b4d');stroke(p,'M0 0L-1 -9Q-2 -14 -6 -13','#283644',3.2);
  dot(p,-6,-13,2.9,2.2,'#313f46');dot(p,-9,-13,2.45,1.04,'#985230');
  p.restore();
}

function maple(p:Pen,x:number,y:number,s:number,r:number,gold:number,thin=1) {
  p.save();p.translate(x,y);p.rotate(r);p.scale(s,s*thin);
  const fresh=gold<.38;
  shape(p,'M0 0Q13 -21 28 -9Q37 -4 46 -6C35 -2 26 12 11 7Z',
   wash(p,-9,9,...(fresh?['#a3af52','#758d31','#64802f']:gold<.74?['#eed779','#e9a533','#bc8127']:['#ffbd57','#dc7834','#b44921'])));
  stroke(p,'M-8 3Q12 -3 38 -4M9 -1L15 -9M15 -2L27 5M24 -3L30 -8','#76402496',1);p.restore();
}

export function createGooselinePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),sky=cut(ink,0,0,629,472);
  const grasses=liftPaper(cut(ink,0,472,746,370),187);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    p.fillStyle='#fff';p.fillRect(0,0,1000,1414);
    const up=ease(a.fall,a.sky,d),out=ease(a.row,1,d);
    const wind=.025*sin(t*.78);
    p.drawImage(sky,-72-66*d, -129+76*up,1214,546);
    p.fillStyle=wash(p,218,414,'#ffffff00','#fff');p.fillRect(0,218,1000,205);
    const tilt=fold*ease(a.look,a.sky,d);
    if(tilt){
      p.save();p.globalAlpha=.77*tilt;
      p.drawImage(sky,0,123,629,305,0,883,1000,305);
      p.fillStyle=wash(p,882,1190,'#fff','#ffffff00','#ffffff00','#fff');p.fillRect(0,882,1000,312);p.restore();
    }
    p.save();p.translate(482-112*d,1180+62*up+tilt*74);
    p.rotate(-.011+wind*.3);p.scale(1.5+.11*d,1.5+.11*d);
    p.drawImage(grasses,-335,-153,746,370);p.restore();
    p.save();p.translate(916+67*up,1324+44*up);p.rotate(.09+wind);
    for(let j=0;j<12;j++){
      const x=152*seed(j)-113,y=-44-148*seed(j+1);
      stroke(p,'M0 106Q'+x*.3+' 0 '+x+' '+y,'#ba8f46',2);
      leaf(p,x,y,67,18,-1.38+j*.046,'#c499519f');
    }
    p.restore();
    // 两条有分枝的细梢。每片叶子只有一个起点，松开后沿抛物线落下。
    const shift=ease(a.fall,a.sky,d);
    p.save();p.translate(1005+232*shift,52-53*shift);
    p.rotate(wind);stroke(p,'M18 0Q-50 67 -158 77Q-234 98 -291 154M-130 73Q-163 122 -166 194M-84 56Q-155 17 -223 24','#8d683f',5);
    for(let j=0;j<26;j++){
      const i=j%3,f=seed(j+42),x=i===1?-134-34*f:i===2?-102-128*f:-30-f*247;
      const y=i===1?78+111*f:i===2?44-19*f:38+99*f-18*sin(PI*f);
      const fall=j%3===2?ease(a.yellow+.004*j,a.look+.003*j,d):0;
      const hue=ease(a.chill-.05+.002*j,a.yellow+.001*j,d);
      const q=1+3*seed(37+j);
      const dx=Math.max(-203,Math.min(126,(-x-89)*fall+39*sin(fall*PI*q)));
      const dy=(j%2?569:859)*fall*fall;
      p.save();p.globalAlpha*=1-ease(194,321,y+dy)*(1-ease(-76,-15,x+dx));
      maple(p,x+dx,y+dy,.65+.58*seed(j),j*1.27+.15*sin(t+j)+q*fall*3,hue*(.53+.45*seed(j+18)),1-.77*Math.abs(sin(fall*PI*4)));
      p.restore();
    }
    p.restore();
    for(let j=0;j<8;j++){
      const f=ease(.16+j*.013,.366+j*.012,d),side=j%2;
      if(f===0||f===1)continue;
      const x=side?923+38*sin(f*12+j):33+22*sin(f*16+j);
      maple(p,x,101+996*f,1.02+.3*sin(j),2*j+f*7,.83,.64+.35*sin(j+f*21));
    }
    const appear=ease(a.look-.03,a.south,d);
    if(!appear)return;
    // 横竖屏交接只在纸面两处留白显隐，不让雁阵平移经过拼音。
    for(const low of [0,1]){
      const amount=low?tilt:1-tilt;
      if(amount<=0)continue;
      p.save();p.globalAlpha*=appear*amount;
      p.translate(607-74*ease(a.wedge,a.row,d)-120*out-76*low,54+922*low+29*(1-low)*out);
      for(let i=0;i<9;i++){
        const q=flockShape(a,d,i);
        p.save();p.translate(q.x,q.y+2*sin(t*1.4+i));p.scale(q.size,q.size);
        goose(p,4.5*t+i*1.11);p.restore();
      }
      p.restore();
    }
  };
}
