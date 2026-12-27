/**
 * 赛场和草原共用的马。以地面接触点定位，近侧和远侧前后腿分别绕关节转。
 * 鞍具只在赛场出现，方便沿用同一匹马的动作而保留各篇的造型。
 */
import { dot, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos } = Math;

// 田忌的朱鞍在近处，齐威王的青鞍在远处。数组下标从上等到下等。
const coats=[
  ['#eee2c3','#ba9773','#686359'],['#a66e42','#693e31','#3b2827'],['#d4b486','#987248','#503a30'],
  ['#d68d42','#954622','#452b23'],['#535558','#373239','#241c23'],['#d59260','#a35b42','#5a342d'],
];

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

export function horse(c:Pen,x:number,y:number,s:number,team:number,grade:number,t:number,run:number,tack=true){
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
  if(tack){
    stroke(c,'M15 28L27 18M23 21L-9 -7','#ad6730',2.7);
    stroke(c,'M16 29Q-28 59 -65 47','#5b3b25',1.6);
  }
  c.restore();
  if(!tack){c.restore();return;}
  stroke(c,'M2 22L5 -4','#603b2c',6);
  shape(c,'M-32 -32Q-9 -26 18 -32L13 2Q-10 12 -31 1Z',saddle,'#ffda89',2.4);
  shape(c,'M-29 -40Q-9 -31 16 -40L21 -27Q-10 -19 -34 -27Z','#3b2721');
  for(let m=grade;m<=2;m++)dot(c,-9+(m-(2+grade)/2)*12,-9,4.6,4.6,'#ffe7a3');
  c.restore();
}
