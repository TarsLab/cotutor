/**
 * 《浪花》以脚尖到潮线的距离表现两次来回。第二道浪里先有贝壳，再有小虾，水退下它们才停在沙上。
 * 横屏看不到页底的人物全身时，低头看自己的脚。末页只在写字格上方延续天空和细浪。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, leaf, liftPaper, paperWash, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { pearl, softEdges } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'sandfoam'}>['art'];
const { sin, PI }=Math;

export function seaTrips(a:Art,d:number){
  const first=ease(a.shore,a.tickle,d)-ease(a.tickle+.035,a.retreat,d);
  const second=ease(a.retreat+.023,a.again,d)-ease(a.shell,a.basket,d);
  const play=ease(a.basket,a.out,d)-.8*ease(a.out,a.back,d);
  return {first,second,play,tide:first+second+.82*play,
    shell:ease(a.again,a.shell,d),shrimp:ease(a.shell,a.shrimp,d),wet:ease(a.tickle,a.laugh,d)};
}

function shrimp(p:Pen,t:number){
  p.save();p.rotate(.057*sin(t*5));
  for(const side of [-1,1]){
    stroke(p,'M-18 -4Q-50 '+(20*side)+' -77 '+(-11*side+7*sin(3.4*t)),'#4b8180',1.45);
  }
  for(let j=0;j<7;j++){
    const x=9*j-12,y=-sin(j*.59)*9+j;
    dot(p,x,y,16-j*1.35,12-j*.98,wash(p,y-14,y+9,'#37847f','#93cdc1','#f4f6df'),.07*(j-1));
    stroke(p,'M'+x+' '+(y+2)+'l-8 13l-10 4','#456653b3',1.27);
  }
  dot(p,-21,-4,4,4,'#233f43');
  for(let j=0;j<3;j++)leaf(p,42,9,23,9,.3+j*.55+.16*sin(8*t),'#56a7a1');
  p.restore();
}

function feet(p:Pen,x:number,y:number,k:number){
  p.save();p.translate(x,y);p.scale(k,k);
  for(const flip of [-1,1]){
    p.save();p.translate(flip*57,0);p.rotate(.036*flip);p.scale(flip,1);
    shape(p,'M-54 548L-21 113Q-24 42 -33 14Q-15 -1 32 21Q36 45 25 64L62 548Z',
      wash(p,2,239,'#ffc9a2','#f4b18f','#ffe2b9'),'#cb8761',1.4);
    for(let j=4;j>=0;j--){
      const tx=j*13-26,ty=5+j*4;
      dot(p,tx,ty,10-j*1.5,17-j*1.72,'#ffcda8');
      dot(p,tx-1,ty-6,7-j,6-j*.83,'#ffede2');
    }
    p.restore();
  }
  p.restore();
}

export function createSandfoamPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const p=brush(canvas),paper=paperWash(1414,'#f5fcff','#fffefa','#fff2db'),dust=grain(p);
  const sky=cut(ink,0,0,717,551);
  const surf=softEdges(cut(ink,717,552,717,222),39);
  const shell=cut(ink,717+490,951,60,32,'M5 18Q11 -8 44 6L53 23L39 29L9 23Z');
  const family=softEdges(liftPaper(cut(ink,0,690,717,327,
    'M47 14Q70 -9 107 4L134 28L113 55L126 84L126 143L167 142Q197 65 221 69Q272 46 290 109L272 113L277 142L320 154L374 133L387 151L422 161L450 189L495 227L477 185L392 157L377 134L445 134L448 101L477 89L539 123L556 162L656 239L625 301L509 297L493 318H0V228L74 210Q44 165 47 113Z'),226,253),31);
  const kid=cut(ink,335,565,199,242,'M29 49L42 59L67 59L91 56Q76 42 95 20Q122 0 141 41Q143 57 126 68L140 78L144 91L167 112L178 116L177 145L173 167L154 172L155 137L162 126L139 103L124 118L132 161L111 176L114 233L94 237L99 227L97 179L60 164L36 205L14 191L14 170L31 186L47 149L76 107L77 90L60 79L30 64Z');
  return (_time:number,t:number,d:number,_manual:boolean,_presence=1,fold=0)=>{
    const q=seaTrips(a,d),zoom=ease(a.tiptoe,a.tickle,d),basket=ease(a.again,a.basket,d);
    p.drawImage(paper,0,0,1000,1414);
    p.drawImage(sky,-51+18*sin(.24*t)-31*d,-36,1118,862);
    if(i){
      p.save();p.globalAlpha=.36;p.drawImage(surf,-33-40*q.play,127,1130,153);p.restore();
      return;
    }
    const near=ease(.32,.65,fold),k=1.35+.13*zoom-.31*fold,fx=684+42*zoom,fy=1159-294*fold;
    const horizon=850-61*fold;
    p.fillStyle=wash(p,horizon-39,fy+131,'#fcf9e600','#fff3d3','#ffeed9','#ffeed900');p.fillRect(0,horizon-39,1000,fy+179-horizon);
    p.drawImage(surf,-115*d-47,horizon-72,1190,237-87*fold);
    const tide=(x:number)=>fy-(164-109*fold)+q.tide*(181-109*fold)+9*sin(.017*x+1.57*t)+4*sin(.046*x-.97*t)-.071*(fx-x)*(1-fold);
    const edge=Array.from({length:111},(_,j)=>({x:j*10-42,y:tide(10*j-42)}));
    p.save();
    p.beginPath();p.moveTo(-64,horizon);
    for(const {x,y} of edge)p.lineTo(x,y);
    p.lineTo(1050,horizon);p.closePath();
    p.fillStyle=wash(p,horizon,fy+22,'#a4dfdf00','#69cbc4a4','#c2e2c4b5','#fff3d49c');p.fill();
    p.restore();

    p.save();p.globalAlpha=near;feet(p,fx+64,fy+14*q.wet,.94);p.restore();
    for(let j=0;j<edge.length;j++){
      const {x,y}=edge[j];
      const l=9+5*seed(j);
      dot(p,x,y,l+7,l*.61,'#fffef4e8',.18*sin(j));
      for(let n=0;n<5;n++){
        const u=5*j+n,v=(seed(u)+t*.66)%1;
        const r=(1-v)*(2+4*seed(311+u));
        dot(p,x+13*sin(u),y-29*v+6*sin(j+v),1.5*r,r,'#fffeefd4');
      }
    }
    p.save();p.globalAlpha=1-near;
    p.translate(fx,fy+6*q.wet);p.scale(k,k);
    dot(p,83,41,72,9,'#437d764b',-.15);
    p.rotate(-.033*q.first+.014*sin(1.3*t));
    p.drawImage(kid,-28,-189);p.restore();
    p.save();p.globalAlpha=.81*q.first;
    for(let j=0;j<12;j++){
      const u=(t*.73+seed(j+9))%1;
      pearl(p,fx+89*sin(j)*u,fy-61*sin(PI*u),5*(1-u));
    }
    p.restore();
    p.save();p.translate(639+126*(1-q.shell)+31*basket,fy-95*(1-q.shell)+28);
    p.globalAlpha=q.shell;dot(p,3,13,50,13,'#a070493e');
    p.drawImage(shell,-52,-25,102,55);p.restore();
    p.save();p.translate(876+78*(1-q.shrimp),fy-98*(1-q.shrimp)+30);
    p.globalAlpha=q.shrimp;shrimp(p,t);p.restore();
    p.save();p.globalAlpha=1-near;p.drawImage(family,19-18*zoom-13*basket,965-61*fold,625,303);p.restore();
    p.fillStyle=dust;p.globalAlpha=.51;p.fillRect(0,0,1000,1414);p.globalAlpha=1;
  };
}
