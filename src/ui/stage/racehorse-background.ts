/**
 * 《田忌赛马》。两队用不同鞍色，马的毛色和鞍边花钉在三轮里不换。
 * 同一起点看马头，先后腿着地错半拍。换场时先退场再入场，拖回去能重看同一场。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, figure } from './garden-art.ts';
import { softEdge } from './scene-edge.ts';
import { brush, dot, grain, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign,{renderer:'racehorse'}>['art'];
const { sin, cos } = Math;

// 田忌的朱鞍在近处，齐威王的青鞍在远处。数组下标从上等到下等。
const coats=[
  ['#eee2c3','#ba9773','#686359'],['#a66e42','#693e31','#3b2827'],['#d4b486','#987248','#503a30'],
  ['#d68d42','#954622','#452b23'],['#535558','#373239','#241c23'],['#d59260','#a35b42','#5a342d'],
];
const teams=[[0,2],[1,0],[2,1]];

function limb(c:Pen,front:boolean,away:boolean,j:number,t:number,run:number){
  const [base,shade,edge]=coats[j],leg=away?shade:base;
  const u=t+(front?2.71:0)+(away?1.16:0);
  c.save();
  c.translate(front?38:-39,5);
  c.rotate(run*((front?-.32:.19)+.96*sin(u))+(away?-.11:.06));
  if(front){
    shape(c,'M-10 -10Q4 -20 11 -6L4 34Q-5 41 -7 33Z',leg,edge,1.8);
    c.translate(-1,33);c.rotate(run*(.86+.79*sin(u+.94)));
  }else{
    shape(c,'M-16 -8Q6 -25 20 2L15 13Q2 27 -9 35Q-17 40 -15 31L-7 16Z',leg,edge,2);
    c.translate(-12,35);c.rotate(-run*(.63+.63*cos(u)));
  }
  shape(c,'M-5 -4Q0 -9 5 -3L3 24Q9 32 5 34L0 34L-4 25Z',away?edge:shade,edge,1.5);
  stroke(c,'M-2 13l2 11',j%2?'#ffedc4':'#ebcf9a',3.1);
  shape(c,'M-1 29L6 28L13 36L0 36Z','#332529');c.restore();
}

function horse(c:Pen,x:number,y:number,s:number,team:number,grade:number,t:number,run:number){
  const j=team*3+grade,[fur,shade,edge]=coats[j],saddle=team?'#b12e23':'#1a6479';
  const leg=t*14.8+j*2.2;
  c.save();c.translate(x,y);c.scale(s,s);
  dot(c,0,0,85,7,'#75422033');
  c.translate(0,-76+run*(2.9*sin(leg*2+.45)-4));
  for(const front of [true,false])limb(c,front,true,j,leg,run);
  c.save();c.translate(-51,-9);c.rotate(.15*sin(4*t)+.72*run);
  shape(c,'M6 -6C-34 -14 -19 57 -61 52L-45 56L-51 61Q-13 57 -12 20Q-9 18 -12 32Q-3 25 6 -6Z',edge);
  stroke(c,'M2 -3C-27 10 -8 43 -43 51','#fff4c244',2);c.restore();
  const body=wash(c,-30,29,fur,fur,shade);
  shape(c,'M-57 5Q-70 -36 -38 -34Q0 -23 21 -34L42 -31Q61 -26 52 7Q48 24 6 24Q-8 26 -28 14Q-56 19 -57 5',body,edge,2);
  stroke(c,'M-53 -19Q-44 -37 -23 -26M11 -19L33 -28','#fff4c360',4);
  for(const front of [false,true])limb(c,front,false,j,leg,run);
  c.save();c.translate(28,-19);c.rotate(run*(.24+.061*sin(leg))+.05*cos(t*2));
  shape(c,'M-7 -5Q3 -53 40 -57L50 -49L26 6Q20 19 3 22L11 -7Z',body,edge,2.3);
  shape(c,'M-19 -3L-2 -18L-21 -13L1 -31L-7 -31L12 -44L1 -47Q26 -59 40 -56Q11 -48 -4 -8Z',edge);
  c.translate(43,-49);
  c.rotate(.053*sin(leg)*run);
  shape(c,'M-7 -3L-13 -23L1 -14L7 -23L8 -11Q21 -11 21 4L32 26Q36 36 23 37L10 24C-9 25 -22 14 -7 -3Z',fur,edge,2.3);
  shape(c,'M-2 -12Q10 -18 26 -9L17 -7L23 0L4 -5Z',edge);
  dot(c,13,2,3.7,3.4,'#241b1d');dot(c,14,1,1.35,1.35,'white');
  dot(c,28,26,2.2,2.8,edge);
  stroke(c,'M15 28L27 18M23 21L-9 -7','#ad6730',2.7);
  stroke(c,'M16 29Q-28 59 -65 47','#5b3b25',1.6);c.restore();
  stroke(c,'M2 22L5 -4','#603b2c',6);
  shape(c,'M-32 -32Q-9 -26 18 -32L13 2Q-10 12 -31 1Z',saddle,'#ffda89',2.4);
  shape(c,'M-29 -40Q-9 -31 16 -40L21 -27Q-10 -19 -34 -27Z','#3b2721');
  for(let m=grade;m<=2;m++)dot(c,-9+(m-(2+grade)/2)*12,-9,4.6,4.6,'#ffe7a3');
  c.restore();
}

function race(c:Pen,a:Art,t:number,d:number,aspect:number){
  const r=d<a.reset?0:d<a.swap?1:2;
  const ready=[a.pair,a.reset+.021,a.swap+.015][r], finish=[a.first,a.second,a.third][r];
  const lap=ease(ready,finish,d),run=ease(.02,.14,lap)*(1-ease(.89,1,lap));
  const exit=[a.reset,a.swap,a.after+.041][r];
  // 相邻两场的换马在场外完成。最后停在终点，不拼出练习题的配对图。
  const enter=r?1-ease(r===1?a.reset:a.swap,ready,d):0;
  const fade=r<2?ease(exit-.043,exit,d):0;
  for(let k=0;k<2;k++){
    const grade=teams[r][k],loss=k===(r===0?1:0)?(r?94:170):0;
    const x=123+lap*(340-loss)+612*fade-260*enter,y=k?334:177;
    if(run>0){
      for(let n=0;n<16;n++){
        const u=(seed(n+3)+t*2.7)%1;
        dot(c,x-40-u*110,y-3-u*seed(17+n)*47,(5+9*u)*run,(2+4*u)*run,'#c19c693e');
      }
    }
    c.save();c.translate(x,y);c.scale(aspect,1);
    horse(c,0,0,.92,k,grade,t,run);c.restore();
  }
}

function stadium(c:Pen,a:Art,t:number,d:number,aspect:number,lineup:boolean){
  c.fillStyle=wash(c,0,370,'#c0d9df','#ede6c9','#ebe2bf','#ffdfa6','#f7d79a');c.fillRect(0,0,585,378);
  shape(c,'M0 86Q38 41 127 64Q181 16 215 35T364 17Q424 43 485 20L591 56V108H0Z','#b7bca8aa');
  for(let j=0;j<3;j++){
    const x=66+j*231;
    stroke(c,'M'+x+' 14v77','#764536',4);
    c.save();c.translate(x,14);c.rotate(.075*sin(2*t+j));
    shape(c,'M1 0Q36 -13 83 3L70 10L83 16Q38 5 1 28Z','#b24536');
    stroke(c,'M5 19Q35 6 72 13','#ffd878',3.6);c.restore();
  }
  for(let j=0;j<14;j++)stroke(c,'M'+(14+j*43)+' 65v47','#a07752',6);
  stroke(c,'M0 72H588M0 89H588','#fbf3d6',6);
  stroke(c,'M4 203H580M4 356L580 356','#a16d4159',2);
  if(lineup){
    for(let k=0;k<2;k++)for(let g=0;g<3;g++){
      c.save();c.translate(103+g*185,168+k*152);c.scale(aspect,1);horse(c,0,0,.77,k,g,t,0);c.restore();
    };
  }else{
    stroke(c,'M512 93v253','#fff7d3',6);
    race(c,a,t,d,aspect);
  }
}

export function createRacehorsePainter(canvas:HTMLCanvasElement,ink:HTMLImageElement,a:Art,i:number){
  const c=brush(canvas),paper=grain(c),pair=figure(ink,0,0,ink.naturalWidth);
  const course=softEdge(585,378,[[0,0],[.058,1],[.91,1],[1,0]],[[0,0],[.1,1],[.95,1],[1,.46]]);
  const p=course.pen;
  const runup=softEdge(371,494,[[0,.65],[.16,1],[.9,1],[1,0]],[[0,0],[.13,1],[1,1]]);
  return (_time:number,t:number,d:number,_manual:boolean,presence=1,foot=0)=>{
    c.fillStyle='#fff';c.fillRect(0,0,1000,1414);
    const inspect=ease(a.line-.026,a.ready-.032,d);
    const gather=1-ease(a.ready-.019,a.pair-.011,d);
    c.fillStyle=wash(c,0,i?432:1320,'#f5f9f5','#fff','#fff9ed');c.fillRect(0,0,1000,i?513:1366);
    p.clearRect(0,0,585,378);
    p.save();
    const aspect=i?.493:mix(1,.57,foot);
    stadium(p,a,t,d,aspect,false);
    if(gather>0){p.globalAlpha=gather;stadium(p,a,t,d,aspect,true)}
    p.restore();
    const track=course.finish();
    if(!i){
      const pen=runup.pen;
      pen.clearRect(0,0,371,494);
      pen.save();
      pen.translate(0,27);
      pen.drawImage(track,4,77,365,270);
      pen.globalAlpha=1-inspect;
      if(inspect<1){
        pen.fillStyle='#f9faf7';pen.fillRect(0,66,371,311);
        const z=1+.122*ease(0,a.line,d);
        pen.drawImage(pair,388-344*z,4,344*z,445*z);
      }
      pen.restore();
      c.save();c.globalAlpha=1-foot;
      c.drawImage(runup.finish(),629,17);c.restore();
      if(foot>0){
        c.save();c.globalAlpha=foot*presence;
        c.drawImage(track,652,1177,334,121);c.restore();
      }
    }else{
      c.save();c.globalAlpha=presence;
      c.translate(657,2);
      c.drawImage(track,0,0,328,103);c.restore();
    }
    c.fillStyle=paper;c.fillRect(0,0,1000,i?513:1363);
  };
}
