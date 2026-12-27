/**
 * 一滴松脂从树上落下，先裹住两只虫，后来的几滴再盖住前一层。
 * 小虫的相对位置从凝住到埋藏、被人发现都不再改变，最后才能在琥珀里找到同一处痕迹。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { dot, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';
import { fly, spider } from './amber-pair.ts';

type Art = Extract<LandscapeDesign,{renderer:'amber'}>['art'];
const { cos, sin, PI }=Math;
const outline='M-122 3C-130 -64 -58 -111 12 -109C85 -108 122 -58 126 -2C134 36 112 87 50 101Q-39 128 -95 78Q-119 54 -122 3Z';

function bead(c:Pen,x:number,y:number,size:number,fall:number) {
  if(size<=0) return;
  c.save(); c.translate(x,y); c.scale(size*(1-.24*fall),size*(1+fall*.57));
  shape(c,'M-1 -41C-2 -31 -18 -17 -18 1A18 18 0 1 0 18 1C17 -11 2 -32 -1 -41Z',
    wash(c,-34,18,'#bd530f','#ed8b14','#ffdf58'),'#a6541b',1.2);
  dot(c,-8,1,4,7,'#fffac7',.4); dot(c,7,9,5,2,'#fff6b6',-.54); c.restore();
}

// 表面亮点和琥珀后的光分开，包住虫子的瞬间还能看到翅膀和触角。
function layerOfResin(c:Pen,scale:number,squash:number,fill:number,t:number) {
  c.save(); c.scale(scale*(1+squash*.14),scale*(1-.17*squash));
  if(!fill) {
    dot(c,5,20,127,106,'#56200384');
    const g=c.createRadialGradient(-29,-21,9,-1,1,126);
    for(const [v,color] of [[0,'#ffeb83'],[.52,'#ffc335'],[.84,'#e58a16'],[.94,'#ad5110'],[1,'#fdbf3f']] as const) g.addColorStop(v,color);
    shape(c,outline,g,'#85380f',2.2);
    for(let i=0;i<41;i++) {
      const q=6.28*seed(i*51), r=51+56*seed(i);
      dot(c,1.08*r*sin(q),r*cos(q),.83+i%4*.49,.87+i%4*.56,'#fff9b377');
    }
  } else {
    shape(c,outline,wash(c,-116,112,'#fef6af58','#ffb12029','#c456060e','#ffdc5050'),'#fff2a699',3);
    stroke(c,'M-101 -32Q-80 -87 -10 -96Q-72 -91 -101 -32','#fffaccd7',7.7);
    stroke(c,'M117 -12Q120 63 62 85M-110 23Q-99 71 -56 83','#f9b641bf',4.8);
    stroke(c,'M16 98Q71 87 88 70M-71 -80Q-48 -93 -21 -92','#fffdb885',3.5);
    dot(c,-86,-52,16,6,'#fffde0',-.72);
    dot(c,-57,-75,4.7,3.2,'#fffde0');
    light(c,-86,-52,19+3*sin(t*1.61),'#fffde99d','#fff9cc00');
  }
  c.restore();
}

export function resin(c:Pen,a:Art,t:number,d:number) {
  const toward=ease(.082,a.land,d), stalk=ease(a.stalk,a.leap-.015,d), leap=ease(a.leap,a.leap+.022,d);
  const fall=ease(a.leap+.033,a.drop,d), spread=ease(a.drop-.007,a.drop+.035,d);
  const cover=ease(a.still,a.coats,d), flood=ease(a.coats,a.flood+.065,d);
  const buried=ease(a.flood+.052,a.bury,d), stone=ease(a.bury,a.shore-.047,d);
  const free=ease(a.shore-.046,a.shore,d), lifted=ease(a.shore+.014,a.lens,d);
  const lens=ease(a.lens,1,d);
  const x=365+58*buried-40*free-11*lifted;
  const y=193-33*flood+111*buried-21*free-69*lifted;
  const zoom=(1-.5*flood-.22*buried+.044*free+.82*lifted+.245*lens);
  const pulse=sin(ease(a.drop+.025,a.still,d)*4*PI);
  const size=(.87+cover*.15)*spread;
  c.save(); c.translate(x,y); c.scale(zoom,zoom);
  if(d<a.drop+.022) {
    const start=ease(a.leap-.043,a.leap,d);
    if(start>0) light(c,-24,-137,43*start,'#ffca4b84','#ffb32700');
    bead(c,-21+21*fall,-136+117*fall*fall,start*(1-spread)*(1.22+fall*2.49),sin(fall*PI));
  }
  if(d>=a.still && d<a.coats) {
    for(let j=0;j<2;j++) {
      const f=ease(a.still+j*.034,a.still+.044+j*.034,d);
      if(f!==0 && f!==1) bead(c,j?28:-22,-226+164*f*f,(1.42+f)*sin(f*PI)**.52,sin(f*PI));
    }
  }
  if(size>0) layerOfResin(c,size,sin(spread*PI),0,t);
  if(cover>0) {
    c.save(); c.globalAlpha=cover*.54;
    for(let k=0;k<3;k++) {
      c.scale(.963,.931); stroke(c,outline,k%2?'#ad581a':'#ffeb9c',1.37);
    }
    c.restore();
  }
  const mark=stone*(.76+.24*lens);
  if(d>.07) {
    const flyX=mix(-294,-42,toward)+27*sin(8*toward)*(1-toward);
    const flyY=mix(114,23,toward)-sin(2.57*PI*toward)*48*(1-toward);
    fly(c,flyX+2*pulse,flyY,t,1-toward,ease(a.land,a.land+.009,d)*(1-ease(a.land+.015,a.stalk,d)),pulse,mark);
  }
  if(d>=a.stalk) {
    const active=1-ease(a.leap-.04,a.leap,d);
    spider(c,76-17*stalk-26*leap+3*pulse,-269+195*stalk+57*leap,t,active,pulse,mark);
  }
  if(size>0) layerOfResin(c,size,sin(spread*PI),1,t);
  c.restore();
}
