/**
 * 《开满鲜花的小路》两张原页。用同一条曲线定位袋口、滚落的小颗粒和开花的位置，
 * 往回拖也能顺着花找回那条路。正文揭晓前画面不给颗粒贴名字。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'trail' }>['art'];
const { sin, cos, PI } = Math;

function parcel(c: Pen,x: number,y: number,open: number,grains: number,inspect: number) {
  c.save(); c.translate(x,y);
  dot(c,-21,21,42+14*inspect,6,'#77473238');
  // 以漏口为原点。到了路的另一端掀起盒底，孩子能看见里面已经空了。
  c.rotate(.08+.14*open-.25*inspect); c.scale(1+.26*inspect,1+.19*inspect);
  c.translate(-25,-11);
  const lip=-15+14*inspect, rear=-31-10*inspect;
  shape(c,'M-31 '+(lip-5)+'L18 '+lip+'L38 '+(rear+8)+'L32 13L18 24L-30 15Z','#916041','#835438',1.4);
  shape(c,'M-31 '+(lip-5)+'L18 '+lip+'V24L-33 14Z',wash(c,-20,21,'#f7d48f','#d39654'),'#9a683d',1.6);
  shape(c,'M-31 '+(lip-5)+'L-14 '+rear+'L38 '+(rear+8)+'L18 '+lip+'Z',
    wash(c,rear,lip,'#634022','#b48147','#e1b678'),'#8f6138',1.3);
  stroke(c,'M-14 '+rear+'L-13 '+(lip-8)+'L18 '+(lip-4)+'M-13 '+(lip-8)+'L-27 '+(lip-5),'#885738',1.3);
  for(let i=0;i<17*grains;i++) {
    const x=-15+35*seed(i), y=-24+5*seed(i+12)+x*.12;
    dot(c,x,y,3.5,3.1,'#884521',i); dot(c,x-1,y-1,1.9,1.4,'#ffd370',i);
  }
  c.save(); c.translate(-31,lip-5); c.rotate(-(.77+.42*inspect)*open);
  shape(c,'M0 0L17 '+(rear-lip+5)+'L69 '+(rear-lip+13)+'L49 5Z','#ffe3a5','#af753e',1.2);
  stroke(c,'M4 0L49 5','#edc179',2);
  c.restore();
  stroke(c,'M-10 '+(lip-2)+'L-12 18M19 5L34 -3M-30 0L17 6','#ffdfad',2.5);
  shape(c,'M19 11L22 5L27 10L33 4L30 15L24 18Z','#644027');
  c.restore();
}

function bloom(c: Pen, x: number, y: number, k: number, n: number, wind: number) {
  c.save(); c.translate(x,y); c.scale(k,k); c.rotate(.14*wind);
  const h=12+seed(n)*17;
  stroke(c,'M0 0Q-4 -8 0 -'+h,'#517b38',1.7);
  leaf(c,-1,-3,12,5,-2.6,'#6e9b3a'); leaf(c,-1,-5,13,6,-.58,'#93b52f');
  c.translate(0,-h); c.rotate(n);
  const hue=['#f28a76','#e85858','#9165af','#fff6e7','#edac26','#ef7495'][n%6];
  for(let i=0;i<5;i++) {
    c.rotate(2*PI/5);
    dot(c,0,-4.7,3.7,5.6,hue);
    dot(c,0,-2.4,1.3,3.6,'#ffefc688');
  }
  dot(c,0,0,2.6,2.8,'#f8ce45');
  c.restore();
}

// 第二张有三个蹦跳的孩子，先在它们脚下补回草地，才不会留下重影。
function slope(ink: HTMLImageElement, next: boolean) {
  const p=layer(717,272);
  const line = (x: number) => next ? 150+x*.10-5*sin(x*.017)
    : 113+54*ease(181,519,x)+9*sin(x*.015);
  const top=next?733:735;
  p.drawImage(ink,next?717:0,top,717,272,0,0,717,272);
  const actors=next?[
    'M95 128Q101 106 122 110L134 120L126 130L135 136L116 143L133 149L128 164L106 162L96 159Z',
    'M153 109Q175 112 175 142L192 134L189 116L209 123L214 139L201 143L215 147L204 167L178 167Q161 164 153 109Z',
    'M222 141L255 149L267 128L260 126L268 101L280 107L290 104L292 126L281 137L296 141L284 152L300 161L270 174L249 171L246 159Z'
  ].map(path=>cut(ink,717,733,311,176,path)):[];
  if(next) {
    const shrubs=p.createLinearGradient(0,83,0,183);
    shrubs.addColorStop(0,'#72c091'); shrubs.addColorStop(1,'#469c67');
    shape(p,'M61 150L77 115Q124 90 157 107Q189 101 213 109Q248 102 289 94L318 107L311 167L66 176Z',shrubs);
    for(let i=0;i<590;i++) dot(p,86+216*seed(i),98+71*seed(i+903),2+6*seed(i+23),3+3*seed(i+13),i%2?'#aad28265':'#357f6229',i);
  }
  const summer=layer(717,272);
  summer.drawImage(p.canvas,0,0);
  const hill=next?'M0 125Q92 96 221 128L339 165L339 230L411 236L400 185L553 195L560 232L619 230L633 215L717 214V272H0Z'
    :'M0 84L158 84Q223 75 271 101L454 124L502 161L618 143L717 125V272H0Z';
  p.save(); p.clip(new Path2D(hill));
  p.fillStyle=wash(p,72,267,'#d6d986','#b6cb69','#c6d572','#e6df9c'); p.fillRect(0,0,717,272);
  const path=new Path2D();
  path.moveTo(0,line(0));
  for(let x=0;x<734;x+=4) path.lineTo(x,line(x));
  stroke(p,path,'#b6ad63b3',41); stroke(p,path,'#ecce8f',37);
  for(let i=0;i<4700;i++){
    const x=seed(i)*717,y=seed(i+7343)*205+58,road=Math.abs(y-line(x))<17;
    dot(p,x,y,1+seed(i+34)*3,1+seed(i+3)*2,road?'#fff8cf50':i%3?'#8faa3b55':'#f7e5947a',i);
  }
  p.restore();
  // 课本的鼹鼠、松鼠和房子在原处。小动物移开后，补花与身后那一片花坡连起来。
  if(next) {
    summer.save();
    summer.clip(new Path2D('M0 133Q153 109 249 146L326 164L340 253L0 251Z'));
    summer.drawImage(ink,717,934,340,76,0,128,340,125);
    summer.restore();
  }
  return { winter:p.canvas, summer:summer.canvas, actors, line };
}

export function createTrailPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, index: number) {
  const c=brush(canvas), paper=grain(c), next=index===1;
  const { winter,summer,actors,line }=slope(ink,next);
  const sky=cut(ink,index*717,0,717,next?733:735);
  const pasture=wash(c,1180,1415,'#e5eaaf','#d1e286','#eff1ce');
  return (time: number,t: number,d: number,manual: boolean) => {
    const summerTime=ease(art.spring,art.bloom,d);
    const shift=next?d:Math.min(1,d*1.65);
    const breeze=sin(t*1.96)+.3*cos(t*2.28);
    c.fillStyle=pasture; c.fillRect(0,0,1000,1414);
    const left=next?-3-shift*15:-8-shift*40;
    const base=next?996:1011;
    c.drawImage(sky,left,0,1056,base+1);
    c.save(); c.translate(left,base); c.scale(1056/717,next?1.08:1.18);
    c.drawImage(winter,0,0);
    // 从路的一头一簇簇开放。在同一位置露出教材原笔触，花丛的边界有参差。
    const growth=next?ease(.03,1,summerTime):ease(0,.52,summerTime);
    if(growth>0) {
      c.save(); const front=new Path2D();
      front.moveTo(0,0);
      for(let y=0;y<=280;y+=5) front.lineTo(-25+773*growth+16*sin(y*.25)+8*cos(y*.39),y);
      front.lineTo(0,280); c.clip(front); c.drawImage(summer,0,0); c.restore();
    }
    const leaked=ease(art.spill,art.spring-.08,d);
    const pos=mix(195,646,leaked);
    for(let j=0;j<21;j++) {
      const q=j/21, x=next?21+683*q:mix(195,646,q);
      if(next && ((x>329 && x<423) || (x>542 && x<670))) continue;
      const y=line(x)+12*seed(j+42)+5;
      const k=ease(.04+.72*q,.24+.76*q,growth);
      if(leaked>q && k<.9) {
        // 颗粒从漏口落到地面，轻弹一下。停稳的位置也是来年花茎的根部。
        const u=Math.min(1,(leaked-q)*22);
        const fall=u<.7?(1-(u/.7)**2)*(y-line(x)+12):4*sin(PI*(u-.7)/.3);
        dot(c,x,y,5,1.8,'#87563259');
        dot(c,x,y-fall,4.4,3.5,'#864d2b',j+3*u);
        dot(c,x-1,y-1-fall,2,1.2,'#edb65d',j);
      }
      if(k>0) bloom(c,x,y,k*(.75+.55*seed(j+80)),j,breeze);
    }
    if(next) {
      const jump=manual?ease(.6,.97,d):ease(49,50,time)*(1-ease(52,53.5,time));
      for(let i=0;i<actors.length;i++) {
        const h=Math.max(0,sin(t*4.4+i*1.7));
        const mid=113+i*80;
        dot(c,mid,163+i*6,19,3,'#6352274d');
        c.save(); c.translate(mid,159+i*6-jump*h*27); c.rotate(jump*h*.12*(i?1:-1)); c.scale(.85,1);
        c.drawImage(actors[i],-mid,-159-i*6);
        c.restore();
      }
    } else if(d<art.spring) {
      c.save(); c.globalAlpha=1-ease(art.spring-.016,art.spring,d);
      parcel(c,pos,line(pos)-12-3*sin(PI*leaked)*sin(26*leaked),ease(.086,.14,d),1-leaked,ease(.351,.386,d));
      c.restore();
    }
    c.restore();
    // 近坡随镜头多走一段，页下注释始终留在浅草色上。
    shape(c,'M0 1242Q180 1221 410 1246Q702 1265 1004 1231V1416H0Z',pasture);
    if(growth>0) for(let i=0;i<17;i++) {
      const x=1210*seed(i+1)-152*d;
      bloom(c,x,1341+24*seed(i+33),growth*(1.12+seed(i+43)),i,breeze);
    }
    c.fillStyle=paper; c.fillRect(0,0,1000,1414);
  };
}
