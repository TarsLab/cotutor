/**
 * 《夜色》让近窗、坡道和月下的树枝依次从孩子眼前经过。窗内保留原画的小床，窗外两个人一同走。
 * 最后不再推近，只有树枝轻晃和小鸟的呼吸。横屏让花和小鸟留在最后两行下沿。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bloom, softEdges } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'fireflywalk'}>['art'];
const { sin, cos, PI }=Math;

export function nightWalk(a:Art,d:number){
  return {peek:ease(a.hush,a.window,d),out:ease(a.window,a.path,d),step:ease(a.path-.04,a.field,d),
    flowers:ease(a.path,a.smile,d),turn:ease(a.smile,a.nest,d),rest:ease(a.nest-.041,a.sleep,d)};
}

function blossom(p:Pen,x:number,y:number,k:number,t:number,red:boolean){
  p.save();p.translate(x,y);p.scale(k,k);p.rotate(.078*sin(t*1.83+x));
  stroke(p,'M0 0Q-19 -54 4 -110','#41846a',4.3);
  leaf(p,-5,-26,56,28,-2.18,'#589566');
  leaf(p,-5,-56,45,19,-.8,'#5a9c57');
  p.translate(4,-110);
  for(let j=0;j<6;j++)dot(p,16*cos(PI*j/3),16*sin(PI*j/3),19,10,red?'#f8a09c':'#ffffdc',PI*j/3);
  dot(p,0,0,12,13,'#ffcb5e');
  stroke(p,'M-6 1Q-1 8 6 1','#98543d',1.7);p.restore();
}

function steps(p:Pen,t:number,h:number,child:boolean){
  const sway=sin(5*t);
  p.save();p.scale(h,h);p.translate(0,2*sway*sway);
  dot(p,0,1,27,5,'#39756f67');
  for(const side of [1,-1]){
    stroke(p,'M0 -49Q'+(side*13*sway+8)+' -23 '+(side*17*sway)+' -6h7','#324163',11);
  }
  shape(p,'M-22 -40L-14 -85Q1 -99 14 -85L23 -40Z',child?'#d88451':'#3f6e7f');
  dot(p,1,-102,16,20,'#edab75');
  dot(p,3,-109,17,16,'#262f46');
  const vx=child?-29:29,vy=child?-82:-56;
  stroke(p,'M0 -80L'+vx+' '+vy,'#cf925b',8);
  p.restore();
}

function sleeping(p:Pen,t:number,eye:number){
  p.save();p.scale(1,1+.023*sin(2.2*t));
  shape(p,'M5 4L82 9L49 -13L15 -15Z','#3b5269');
  dot(p,0,-7,46,30,wash(p,-37,22,'#607d88','#d5a366','#ffe0a1'),-.16);
  dot(p,12,-15,33,22,'#355971',-.18);
  stroke(p,'M-4 -12Q12 -3 36 -16M2 -6Q11 -2 27 -6','#87aaad',1.6);
  p.translate(-26,-26);p.rotate(-.38*eye);
  dot(p,0,0,25,25,'#425a66');dot(p,-7,7,17,15,'#fce7ba');
  shape(p,'M-22 1L-39 9L-18 13Z','#dc8a41');
  if(eye<.93)dot(p,-13,0,4,4*(1-eye),'#201d29');
  stroke(p,'M-18 1Q-12 6 -7 0','#493437',2.4);p.restore();
}

export function createFireflywalkPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefc','#fffefb','#edf6ec'),dust=grain(p);
  const room=liftPaper(cut(ink,717,0,243,276),210,247);
  const hill=softEdges(cut(ink,0,0,717,738),103);
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=nightWalk(a,d),walk=q.step,lean=q.turn,go=q.out;
    const ledge=1247-67*fold-28*lean;
    p.drawImage(paper,0,0,1000,1414);
    p.drawImage(hill,-109-63*go,ledge-927,1267,1178);
    bloom(p,868,646,234,781,'#d4e9ef');
    bloom(p,732,1249,973,219,'#5682ae');
    bloom(p,863,283,243,234,'#5792b7');
    p.save();p.globalAlpha=go;
    const mx=885-77*walk,my=337+122*go;
    bloom(p,mx,my,149,150,'#fffbd3');dot(p,mx,my,56,56,'#fffdda');
    for(let j=0;j<47;j++){
      const x=798+185*seed(j),y=101+831*seed(j+21),r=1.7+.91*sin(t+j);
      dot(p,x,y,r,r,'#fffcdc');
    }
    p.restore();
    if(go<1){
      p.save();p.globalAlpha=1-go;
      const z=1.35+.15*q.peek+.21*go;
      p.drawImage(room,594+27*q.peek+234*go,81+11*q.peek,243*z,276*z);p.restore();
    }
    // 窗洞的两侧越靠近，越早移出视野。
    if(go<1){
      p.save();p.globalAlpha=.51+.23*q.peek-.55*go;
      for(let j=0;j<2;j++){
        p.save();p.translate(j?991+155*go:13-152*go,0);p.scale(j?-1:1,1);
        shape(p,'M-22 0H41Q78 424 4 795L114 1413H-39Z',wash(p,0,1312,'#e6ba97','#f0d5ad','#a16c61'));
        stroke(p,'M5 0Q49 427 3 710L35 1027','#916359',4);p.restore();
      }
      p.restore();
    }
    const y=ledge+17;
    p.save();p.translate(0,y);
    shape(p,'M-7 43Q359 -85 1021 -11L1049 491H-30Z',wash(p,-75,154,'#9cc867','#55966e','#316c5c'));
    shape(p,'M547 -17Q370 29 452 86Q547 139 365 358H85Q300 172 337 136Q363 81 337 46Q340 -8 547 -17Z',
      wash(p,-19,273,'#d4db99a0','#ffeeaf9d','#aeb48375'));
    if(go>0){
      p.save();p.globalAlpha=go*(1-lean);
      const h=.74+.43*(1-walk),x=355+51*walk;
      p.translate(x,67-68*walk);
      steps(p,t,h,false);p.translate(48*h,0);steps(p,t+.29,h*.68,true);p.restore();
    }
    for(let j=0;j<11;j++){
      const right=j%2;
      const x=(right?569+j*42:32+j*26)+(right?1:-1)*93*walk;
      const s=.33+.49*seed(j)+.77*q.flowers;
      blossom(p,x,147*seed(j+21)+8,s,t,!right);
    }
    p.restore();
    for(let j=0;j<21;j++){
      const x=80+859*seed(j+83)+21*sin(t+j),y=ledge-91+202*seed(j)-47*sin(.49*t+2*j);
      p.save();p.globalAlpha=.3+.22*go+.26*sin(2*t+j);
      bloom(p,x,y,18,18,'#dbff8d');dot(p,x,y,3.3,3.3,'#fffbd1');p.restore();
    }
    if(lean>0){
      p.save();p.translate(1057-427*lean,ledge-47+4*sin(t*1.1));p.scale(.58+.85*lean,.58+.85*lean);
      shape(p,'M-197 -13Q-47 32 183 -12L307 -62L304 -24Q155 13 107 25Q-73 51 -197 -13Z',
        wash(p,-17,44,'#574539','#775545','#433132'));
      for(const j of [-1,1]){
        stroke(p,'M'+(86*j)+' 12q'+50*j+' -4 '+60*j+' -57','#6a493d',7);
        leaf(p,j*137,-33,j*67,32,-.45,'#257661');
        leaf(p,j*144,-48,j*57,27,.16,'#65a151');
      }
      sleeping(p,t,q.rest);p.restore();
    }
    p.globalAlpha=.55;p.fillStyle=dust;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
