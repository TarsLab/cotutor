/**
 * 《静夜思》把床前的亮处、窗格和月亮放在同一条视线上。抬头时地面退出，低头再看见那束光。
 * 原书下半页是识字和书写区，只在诗句旁边绘制，月色的冷暖不改变原字颜色。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, paperWash, seed, shape, stroke, wash, willow, type Pen } from './scene-watercolor.ts';
import { bloom } from './first-nature.ts';

type Art=Extract<LandscapeDesign,{renderer:'moonlight'}>['art'];
const { sin, cos, PI }=Math;

export function lookUp(a:Art,d:number){
  const up=ease(a.frost,a.moon,d)-ease(a.lower-.055,a.home,d);
  return {up,light:ease(a.room,a.light,d),cool:ease(a.light,a.frost,d),home:ease(a.lower,a.home,d)};
}

function room(p:Pen,t:number,tilt:number,silver:number,cool:number){
  // 窗台、地板的消失点和月光的投影在同一个局部坐标里。
  const down=1-tilt;
  p.save();p.translate(0,338*tilt);
  const floor=new Path2D('M-21 334L298 328L368 714H-21Z');
  p.save();p.clip(floor);
  p.fillStyle=wash(p,320,762,'#516887','#7c91ab','#95b7ca');p.fillRect(-12,316,430,427);
  for(let j=-6;j<=5;j++){
    const x=166+37*j;
    stroke(p,'M'+x+' 337L'+(x+54*j)+' 724','#56778c',1.6);
  }
  for(let j=0;j<6;j++)stroke(p,'M0 '+(352+14*j*j)+'l342 -7','#657f99',1.3);
  p.save();p.transform(.59,.031,-.46,.63,181,391);
  p.globalAlpha=silver*down;
  bloom(p,134,83,249,266,'#d3e8f2');
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    p.fillStyle=wash(p,0,202,'#ffffec','#fffae1','#fffdee');
    p.fillRect(i*89,j*109,81,97);
  }
  p.globalAlpha=cool*silver*down;
  for(let j=0;j<91;j++){
    const u=259*seed(j),v=202*seed(j+65);
    dot(p,u,v,2.7+2*sin(1.6*t+j),1.8,'#b5e9ff84');
  }
  p.restore();p.restore();
  shape(p,'M-5 139L29 144L50 641L-8 649Z','#7d513f');
  shape(p,'M-20 321L143 346L61 617L-20 641Z',wash(p,316,639,'#6a849f','#b2c6da','#e7ebe7'),'#756252',3);
  shape(p,'M-6 373Q62 398 112 379L44 547L-17 535Z','#466a83');
  stroke(p,'M0 396Q47 413 107 395M0 410Q51 429 100 409','#cadcd9',4.8);
  stroke(p,'M-16 621L58 613L128 387M56 613L51 681','#744d37',15);
  p.restore();
}

export function createMoonlightPainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,_i:number){
  const p=brush(canvas),paper=paperWash(1414,'#fffefc','#fffefa','#fffefb'),dust=grain(p);
  const moon=cut(ink,0,0,469,586);
  return (_time:number,t:number,d:number)=>{
    const q=lookUp(a,d),up=q.up,k=1.44+.44*up;
    p.drawImage(paper,0,0,1000,1414);
    p.save();p.beginPath();p.rect(0,0,1000,732);p.clip();
    p.save();p.beginPath();p.rect(0,0,364,731);p.clip();
    const top=-102+407*up-117*k;
    if(top>0)p.drawImage(moon,0,0,469,29,179-130*k,0,469*k,top+3);
    p.drawImage(moon,179-130*k,top,469*k,586*k);
    p.save();p.globalAlpha=.26+.59*q.home;
    for(let j=0;j<4;j++){
      const x=39+72*j-22*q.home,y=238+224*up+21*cos(j);
      shape(p,'M'+x+' '+y+'q-27 37 -98 91h207Q'+(x+29)+' '+y+' '+x+' '+y+'Z',wash(p,y,y+86,'#436c83','#99b8c3'));
    }
    p.restore();
    for(let j=0;j<6;j++)bloom(p,21+57*j+31*sin(.29*t+j),49+12*sin(17*j)+198*up,98,13,'#eef6f4');
    if(q.home>0){
      p.save();p.globalAlpha=q.home*.57;p.translate(136,252+226*up);
      for(let j=0;j<3;j++){
        p.save();p.translate(41*j,6*sin(j*2));
        shape(p,'M-20 0H19V35H-20Z','#d9e3df');
        shape(p,'M-26 0Q-10 1 -3 -18L21 -16L29 0Z','#50667c');
        dot(p,3,13,3.8,5.6,'#ffdc89');p.restore();
      }
      p.restore();
    }
    room(p,t,up,q.light,q.cool);
    p.save();p.translate(0,338*up);
    for(const x of [21,298]){
      stroke(p,'M'+x+' -350V343','#604941',14);
      stroke(p,'M'+(x+6)+' -350V342','#c19768',3);
    }
    const sill='M0 305L314 303V325L0 330Z';
    shape(p,sill,wash(p,301,332,'#ba936d','#60473c','#815846'));
    stroke(p,'M0 304H311','#f6dba4',3);
    p.restore();
    p.fillStyle=wash(p,643,732,'#fffefa00','#fffefa');p.fillRect(0,643,366,89);
    p.save();p.translate(364,0);p.rotate(PI/2);
    p.fillStyle=wash(p,0,74,'#fffefa','#fffefa00');p.fillRect(0,0,737,74);p.restore();p.restore();
    p.save();p.translate(1165-59*up,739+81*up);p.rotate(-.14+up*.13);
    for(let j=0;j<6;j++)willow(p,-47*j,-873,320+49*j,-80+21*sin(t*.41+j),1.56,t*.65+j);
    p.restore();
    p.fillStyle=dust;p.globalAlpha=.48;p.fillRect(0,0,1000,728);p.globalAlpha=1;p.restore();
  };
}
