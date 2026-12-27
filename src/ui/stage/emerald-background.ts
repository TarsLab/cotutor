/**
 * 《绿》把诗中的六种绿依次点进原画。林梢、水中倒影、岸边的叶子各有支点，
 * “静静地交叉”时连水面也停住，翻页的同一阵风再把它们带起来。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, crown, dot, grain, leaf, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { light } from './scene-margin.ts';
import { softEdge } from './scene-edge.ts';

type Art=Extract<LandscapeDesign,{renderer:'emerald'}>['art'];
const {sin,cos}=Math;
const greens=['#164936','#81b665','#a9c853','#19865a','#b2d993','#92c7ac'];

function sprig(color:string,j:number) {
  const p=layer(299,235);
  p.translate(20,216);
  stroke(p,'M-7 1Q47 -7 82 -78Q151 -169 251 -166','#326741',3.1);
  for(let i=0;i<21;i++){
    const r=i/23,x=17+r*213,y=-20-143*sin(r*1.69);
    const a=(i%2===0?-1.43:.62)+r*.3+.73*(seed(31*i+19*j)-.5);
    p.globalAlpha=.62+.31*seed(i);
    leaf(p,x,y,31+50*seed(i+3),14+22*seed(i+59),a,i%5?color:greens[(j+1)%6]);
  }
  return p.canvas;
}

// 把同一排树映到水下。只有波峰的水平位置会改变，水岸不跟着风走。
function pond() {
  const bed=layer(790,196);
  const canopy=crown(193,['#b5cc72','#77aa5b','#38765a']);
  for(let i=0;i<14;i++) {
    const y=11+54*sin(i*.74);
    bed.drawImage(canopy,71*i-94,y,186,227-y);
  }
  const water=softEdge(790,437,[[0,0],[.43,1],[.6,.98],[1,0]],[[0,1],[.78,1],[1,0]]);
  return (c:Pen,d:number,t:number,angle:number,drift:number)=>{
    const p=water.pen;
    p.clearRect(0,0,790,437);
    p.fillStyle=wash(p,193,433,'#b9dea8','#499d76','#a4c979');
    p.fillRect(0,193,790,243);
    p.save();p.translate(angle*15,0);
    p.drawImage(bed.canvas,0,0);p.restore();
    p.save();p.translate(0,392);p.scale(1,-1);p.globalAlpha=.53;
    for(let j=0;j<195;j+=5) {
      const dx=angle*16+2*sin(.405*j+11*d)+drift*10*sin(t*3+.405*j+11*d)+5*cos(.094*j);
      p.drawImage(bed.canvas,0,j,790,5,dx,j,790,5);
    }
    p.restore();
    for(let i=0;i<47;i++){
      const x=23+718*seed(i)+11*angle+11*drift*sin(t+i),y=201+153*seed(50+i);
      dot(p,x,y,13+24*seed(i+2),.8+.2*cos(i),i%2?'#fbffd489':'#17645358');
      if(i%4===0&&drift>0){p.globalAlpha=drift;ring(p,x,y,64,12,i*.41+t*.48+d,'#ebfedb');p.globalAlpha=1;}
    }
    c.drawImage(water.finish(),0,0);
  };
}

export function createEmeraldPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,page:number) {
  const c=brush(canvas),branches=greens.map(sprig),surface=pond();
  const woods=crown(274,['#b3d782','#72ad68','#39896a']);
  const frame=softEdge(1000,page?357:1414,page?[[0,1],[.73,.91],[1,0]]:[[0,.8],[.18,1],[1,.96]]);
  frame.reserve(516,page?224:640,page?334:366,page?299:799,.095,.61);
  frame.reserve(page?520:484,108,209,128,.035);
  if(!page)frame.reserve(226,1226,256,72,.13,.52);
  const p=frame.pen,texture=grain(p);
  const times=[a.tones,.204,.233,.264,.29,.31];
  return (_time:number,t:number,d:number)=>{
    const e=(l:number,r:number)=>ease(l,r,d);
    const grow=e(.031,a.ink),overlap=e(.585,a.still);
    const hush=1-e(.621,a.still),gust=e(a.gust,a.sway);
    // 收到静处时不拿运行秒数乘渐弱系数，以免停下来以前反向急摆。
    const phase=39*(d-a.gust)+2.37*t;
    const wave=(.65+.56*sin(phase))*gust+.11*sin(t*.91)*hush;
    const rain=e(.392,a.rain)-e(.449,a.water),beam=e(a.water,a.sun);
    const drift=e(.44,a.water)*hush+gust;
    c.fillStyle='#fffef4';c.fillRect(0,0,1000,1414);
    const z=1+.073*grow+.068*overlap;
    if(page)c.drawImage(ink,728,0,728,1019,-2,-1,1013,1416);
    else c.drawImage(ink,0,0,728,1019,0,-32*grow-89*overlap,1000*z,1414*z);
    p.clearRect(0,0,1000,frame.pen.canvas.height);
    if(page){p.save();p.scale(1,.83);}
    const h=page?397:1342;
    p.save();p.globalAlpha=.47*e(.026,.17);
    for(let i=0;i<8;i++){
      const side=i%2?1:-1,x=side<0?-190:772;
      p.drawImage(woods,x+21*wave+32*cos(i*3.41),h*(i/9)-149,402,356);
    }
    p.restore();
    p.save();p.globalAlpha=e(a.rain-.06,a.water)*.9;
    p.translate(-75,page?53:680);p.scale(1,page?.93:1.36);
    surface(p,d,t,wave,drift);p.restore();
    if(beam) {
      p.save();p.globalAlpha=beam;
      light(p,745-71*overlap,132,322,'#fff9addb','#f8ffa000');
      shape(p,'M790 0L929 0L420 1009L222 1001Z',wash(p,0,963,'#ffef976c','#f1ed7800'));
      p.restore();
    }
    for(let i=0;i<6;i++){
      const side=i%2===0?1:-1;
      const arrival=e(times[i]-.021,times[i]+.002);
      const y=page?365-105*(i%3):[741,462,491,837,318,1129][i];
      const x=side===1?0:1000;
      p.save();p.globalAlpha=arrival*(.83+.13*overlap);
      p.translate(x+side*(-156*(1-arrival)+81*overlap),y);
      p.scale(side*.99,.93);p.rotate((.23-.058*i)+side*(.145*wave+.043*hush*cos(1.31*t+i)));
      p.drawImage(branches[i],-40,-228);p.restore();
    }
    if(rain>0) {
      p.save();p.globalAlpha=.87*rain;
      for(let i=0;i<110;i++){
        const u=seed(i)*1050, y=h*((t*1.12+seed(i+7))%1);
        stroke(p,'M'+u+' '+y+'l-8 34',i%3?'#2a84569c':'#fffeb8e4',1.8);
      }
      p.restore();
    }
    const near=e(a.ink,a.water);
    for(const side of [-1,1]) {
      p.save();p.translate(side===1?0:1000,h+49);
      p.globalAlpha=near;
      for(let j=0;j<21;j++){
        const x=side*(j*14+92*overlap),z=page?.69:1;
        const bend=.32*wave+.027*cos(t+j)*hush;
        leaf(p,x,4,(147+148*seed(j))*z,18+31*seed(j+18),-1.65+.51*sin(2.4*j)+bend,greens[(j+3)%6]);
      }
      p.restore();
    }
    if(page)p.restore();
    p.fillStyle=texture;p.fillRect(0,0,1000,h);
    c.drawImage(frame.finish(),0,0);
  };
}
