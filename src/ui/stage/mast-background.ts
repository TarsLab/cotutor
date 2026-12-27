/**
 * 《跳水》。从船上看桅杆和横木，用帽子说明高度，不让孩子代演危险动作。
 * 桅杆、绳梯和帆共用一个仰角投影。视点向上转时海平面退出，最后让海水和余波接手。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, cut, dot, grain, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { ripples } from './upper-river.ts';

type Art = Extract<LandscapeDesign,{renderer:'mast'}>['art'];
const { sin, cos } = Math;

type V = [number,number,number];

function look(c:Pen,t:number,angle:number,cap:HTMLCanvasElement,brim:number,reach:number){
  const u=sin(angle),v=cos(angle);
  const project=([x,y,z]:V)=>{
    const depth=Math.max(.85,z*v+y*u);
    return [249+257*x/depth,259-257*(y*v-z*u)/depth];
  };
  const path=(...pts:V[])=>'M'+pts.map(p=>project(p).join(' ')).join('L');
  c.save();c.translate(250,257);c.rotate(.016*sin(.82*t));c.translate(-250,-257);
  c.fillStyle=wash(c,0,488,'#4fadd2','#a5d8e8','#f2f4ed');c.fillRect(-19,-16,540,527);
  for(let j=0;j<54;j++){
    const y=seed(j+19)*426+196*angle-80;
    dot(c,seed(j)*496+17*cos(j+t*.24),y,19+37*seed(j+3),11,'#fffef665');
  }
  const horizon=259+257*u/v;
  if(horizon<486){
    c.fillStyle=wash(c,horizon,514,'#72b5ca','#366877');c.fillRect(-10,horizon,528,530-horizon);
    ripples(c,t,509,horizon,546-horizon,68);
  }
  shape(c,path([-7,-1,18],[7,-1,18],[6,-1,1],[-6,-1,1]),'#bc814c','#624330',6);
  for(let k=-6;k<=6;k++)stroke(c,path([k,-1,18],[k,-1,1]),'#845b3d',2.6);
  for(const x of [-1,1]){
    stroke(c,path([6*x,-1,6],[6*x,1,6],[6*x,1,14],[6*x,-1,14]),'#684131',7);
    for(const z of [4.2,8.4,14.4])stroke(c,path([6*x,-1,z],[0,19,9]),'#756557',2);
  }
  const wood=wash(c,0,491,'#7e472a','#be844c','#492b25');
  shape(c,path([-.48,-1,9],[.48,-1,9],[.14,19.9,9],[-.14,19.9,9]),wood,'#5f3c29',2);
  stroke(c,path([.22,-1,9],[.05,19.8,9]),'#f7d291',2.4);
  for(let j=0;j<3;j++){
    const y=4+7*j,w=5.9-1.1*j;
    const a:V=[-w,y,9.3],b:V=[w,y,8.7];
    stroke(c,path(a,b),'#574337',10-j*1.6);stroke(c,path(a,b),'#daaf76',4);
    if(j<2){
      const drop=1+.25*sin(1.8*t+2*j);
      const p=new Path2D(path(a,b));
      const [x0,y0]=project(a),[x1,y1]=project(b);
      p.quadraticCurveTo((x1+x0)/2,(y1+y0)/2+23*drop,x0,y0);
      shape(c,p,'#f8f1dd','#a2977b',1.4);
      for(let k=1;k<8;k++)stroke(c,path([w*(k/4-1),y,9-((k-4)*.075)],[w*(k/4-1),y-.18,9.02]),'#70604e',1.5);
    }
  }
  for(const x of [1.1,2.7])stroke(c,path([x,-1,5],[x*.22,15,9]),'#6f5a43',2.6);
  for(let j=0;j<39;j++){
    const u=j/39;
    stroke(c,path([1.1*(1-.78*u),16*u-1,5+4*u],[2.7*(1-.78*u),16*u-1,5+4*u]),'#856748',1.4);
  }
  if(brim>0){
    const [x,y]=project([-3.55*reach,2+brim*16.18,9.3]);
    c.save();c.translate(x,y);c.rotate(.16+.08*sin(t));
    c.globalAlpha*=ease(0,.14,brim);c.drawImage(cap,-18,-22,32,59);c.restore();
  }
  c.restore();
}

function swell(c:Pen,t:number,burst:number,drift:number){
  c.fillStyle=wash(c,0,165,'#edf7f7','#80c5d6','#30899f','#2a6773');c.fillRect(0,0,1000,165);
  ripples(c,t,998,22,141);
  const x=846-36*drift,y=116;
  c.save();c.globalAlpha=drift;
  for(let j=0;j<4;j++)ring(c,x,y,109+47*j,6+10*j,t*.31+.23*j,'#efffff');
  c.restore();
  if(burst>0&&burst<1)for(let j=0;j<97;j++){
    const h=69*seed(33+j)+16;
    dot(c,x+burst*(seed(19+j)-.5)*349,y-h*burst*(1-burst)*4,2+4*(1-burst),4+6*(1-burst),'#ecfbfec7');
  }
}


export function createMastPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c);
  const cap=cut(ink,492,77,32,60,'M15 8Q23 -6 24 14L21 35L28 53L24 57L17 48L15 40Q6 38 5 23Q4 12 15 8');
  const edge=softEdge(500,490,[[0,.8],[.08,1],[.73,1],[1,0]],[[0,0],[.173,1],[1,1]]);
  const p=edge.pen;
  const detail=softEdge(245,157,[[0,0],[.12,1],[.84,1],[1,0]],[[0,0],[.16,1],[.97,1],[1,0]]);
  detail.reserve(150,125,66,47,.06);
  const waves=softEdge(1000,165,[[0,0],[.74,1],[.91,1],[1,0]]);
  if(i)waves.reserve(343,66,626,156,.122,.706);
  else waves.reserve(370,143,590,164,.073,.62);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const height=i?645:1366;
    c.fillStyle=wash(c,0,height,'#f1faff','#fff','#f5faf8');c.fillRect(0,0,1000,height);
    const up=.24*ease(a.deck,a.pole,d)+.48*ease(a.pole,a.rope,d)+.28*ease(a.rope,a.high,d);
    const still=ease(a.end+.02,a.gap,d), sea=ease(a.wait+.025,a.water,d);
    const angle=.045+1.145*up-1.38*sea;
    p.clearRect(0,0,500,490);
    look(p,t,angle,cap,ease(a.brim,a.high,d),ease(a.high,a.end,d));
    if(still>0){
      p.save();p.globalAlpha=still*(1-sea);
      const s=1.32+ease(a.gap,a.still,d)*.13;
      p.translate(310+2*sin(t),173);p.rotate(.015*cos(.86*t));p.scale(s,s);
      p.drawImage(ink,-569,-104);p.restore();
    }
    const pic=edge.finish();
    const burst=ease(a.water,a.rings,d),drift=ease(a.water+.012,a.rings,d)*(1-.74*ease(a.rings,a.safe,d));
    swell(waves.pen,t,burst,drift);
    const ocean=waves.finish();
    if(!i){
      c.drawImage(pic,565,0,435,473);
      c.save();c.globalAlpha=foot*(1-sea);
      detail.pen.clearRect(0,0,245,157);
      detail.pen.drawImage(pic,0,34,476,364,0,0,245,157);
      c.drawImage(detail.finish(),751,1182);c.restore();
      c.save();c.globalAlpha=.12+sea*.8;c.drawImage(ocean,0,1204,1000,156);c.restore();
    }else{
      c.save();c.globalAlpha=presence*(1-sea)*.15;
      c.drawImage(pic,518,0,482,493);c.restore();
      c.save();c.globalAlpha=presence*(1-sea);
      c.drawImage(pic,0,39,441,319,798,-3,202,102);c.restore();
      c.save();c.globalAlpha=.42+.58*sea;
      c.drawImage(ocean,0,493,1000,151);
      if(foot>0&&sea>0){c.globalAlpha*=foot*sea;c.drawImage(ocean,621,0,373,165,784,0,211,83);}
      c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,height);
  };
}
