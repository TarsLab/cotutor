/**
 * 《蟋蟀的住宅》修建段。六条足分远近两侧，前足扒土，大颚夹取，粗长的后足蹬地再推土。
 * 滑杆可停在其中一步看，泥块随相应的足移动，洞口的触须另从蟋蟀自己的视点看。
 */
import { dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos, PI } = Math;
const umber = '#49301e', ink = '#2f201a';

function lump(c: Pen, x: number, y: number, r: number, a: number) {
  c.save(); c.translate(x,y); c.rotate(a); c.scale(r,r);
  shape(c,'M-1 .1L-.7 -.64 .27 -.78 .85 -.3 1 .21 .28 .8 -.76 .54Z','#885735','#653621',.1);
  shape(c,'M-1 .1L-.7 -.64 .27 -.78 .85 -.3 .15 -.52 -.51 -.25Z','#efbe79');
  c.restore();
}

export function antennae(c: Pen, t: number) {
  for (const sign of [-1,1]) {
    c.save(); c.translate(321+sign*40,428); c.scale(sign,1);
    const x = 124+35*sin(1.7*t+sign), y = -191+12*sin(2.4*t+sign);
    const arc = `M0 0 Q22 -86 46 -122 Q${x-40} ${y-36} ${x} ${y}`;
    stroke(c,arc,'#f7e8bf99',4); stroke(c,arc,ink,2.3);
    stroke(c,'M0 0 Q18 -68 31 -94',umber,5);
    for (let i=1;i<9;i++) dot(c,31*i/9,-94*i/9,2.8,1.1,'#a07946',.36);
    c.restore();
  }
}

// 在身体坐标下画腿。后胫节弯折时，锯齿和脚掌一起转动。
function leg(c: Pen, x: number, y: number, kneeX: number, kneeY: number,
  toeX: number, toeY: number, hind: boolean, far: boolean) {
  const shade = far ? '#473427' : '#874d26';
  const limb = (x1:number,y1:number,x2:number,y2:number,thigh:boolean) => {
    c.save(); c.translate(x1,y1);
    c.rotate(Math.atan2(y2-y1,x2-x1));
    const l = Math.hypot(x2-x1,y2-y1), r = hind && thigh ? 10 : thigh ? 4.4 : 2.7;
    shape(c,`M-2 1 Q1 ${-r*1.64} ${l} -1.6 L${l} 2 Q${r} ${r*1.6} -2 1Z`,
      wash(c,-r,r,far ? shade : '#c28a46',shade,ink),ink,1.3);
    stroke(c,`M3 ${-r*.31}L${l*.8} -1`,'#f4c67471',1);
    if (hind && !thigh) for (let j=1;j<9;j++) {
      const u = (j+.4)*l/10;
      shape(c,`M${u} -1l6 -5 -3 5Z`,ink); stroke(c,`M${u-1} 1l5 4`,ink,1.2);
    }
    c.restore();
  };
  limb(x,y,kneeX,kneeY,true);
  limb(kneeX,kneeY,toeX,toeY,false);
  dot(c,kneeX,kneeY,3,3,ink);
  const foot = hind ? 17 : -13;
  stroke(c,`M${toeX} ${toeY}l${foot} 2 4 -1m-4 1l2 2`,ink,2);
}

export function cricket(c: Pen, t: number, front: number, jaw: number, rear: number, song: number) {
  const f = t*1.19%1, beat = 2*PI*f, paw = front*cos(beat), kick = rear*sin(beat);
  const head = jaw*cos(beat), trench = 47;
  dot(c,5,51,106,9,'#38211449');
  for (let i=0;i<30;i++) {
    const h = (f+seed(i)*.43)%1, right = i%2;
    const x = right ? 80+58*rear*h : -82+36*front*h;
    const y = 50+seed(i+13)*10- (right ? rear : front)*4*h*(1-h)*seed(i+7)*16;
    dot(c,x+seed(i+3)*32-16,y,seed(i+2)*3+.46,1.73,i%4?'#875634':'#f6c579',h*3);
  }
  if (rear > 0) lump(c,106+kick*21,43-5*rear,8*rear,-.34+kick*.65);
  leg(c,-29,0,-50,10,-64+paw*14,trench-4,false,true);
  leg(c,-8,1,-9,12,-24,42,false,true);
  leg(c,5,0,52,-39,76+kick*17,trench-5,true,true);
  c.save(); c.translate(0,-2+.9*sin(t*3)+paw);
  shape(c,'M-32 -9Q21 -31 78 -5C57 16 21 21 -30 10Z',wash(c,-17,18,'#693515','#a45e2a','#452216'),ink,2);
  for (let i=0;i<8;i++) stroke(c,`M${i*8} -10q7 11 3 ${27-i*.9}`,ink,1.3);
  stroke(c,'M61 -3Q84 -13 102 -10 M61 -2L99 6',ink,1.6);
  // 翅脉只在平台鸣唱时微振。
  c.save(); c.translate(-13,-10); c.rotate(song*(-.21+.06*sin(t*37)));
  shape(c,'M0 1C1 -17 70 -15 98 2Q64 3 26 15Q3 13 0 1Z',wash(c,-13,15,'#b88851','#6d4422','#4a2c17'),ink,1.6);
  for (let i=0;i<6;i++) stroke(c,`M${2+i*3} ${i-4}Q57 ${-12+i*3.7} ${96-i*8} ${1+i}`,'#f7cf8777',.92);
  for (let i=0;i<8;i++) stroke(c,`M${11+i*7} -7l13 14`,'#361e1088',.9);
  c.restore();
  shape(c,'M-41 -12Q-35 -25 -12 -17L-9 11Q-29 17 -42 9Z',wash(c,-23,16,'#c4945f','#633719','#371d10'),ink,2);
  c.save(); c.translate(-48,2+head*4); c.rotate(-.2-.12*head);
  dot(c,0,1,17,19,wash(c,-19,18,'#975c30','#281711','#532713'));
  dot(c,-5,-5,8,8.7,'#130e0d'); dot(c,-7,-8,2.3,2.6,'#fdf6d4');
  stroke(c,'M-3 -15Q10 -14 14 -4 M-13 5l3 4','#f6c68498',1.66);
  const pebble = 27-8*jaw+head*6;
  if (jaw > .01) lump(c,-23,pebble,9*jaw,head*.36);
  for (const s of [-1,1]) {
    stroke(c,`M-13 12q${-9+s*3} 2 ${-9+s*5} ${pebble-11}`,ink,3.2);
    const a = .5*sin(t*3+s), end = s===1?-74:-43;
    stroke(c,`M-15 -8Q-65 ${end+11} -127 ${end+a*42}`,ink,1.32);
    stroke(c,`M-14 11l-6 -4 -11 ${4+s*6+3*a}`,'#9e713f',1.5);
  }
  c.restore(); c.restore();
  leg(c,-27,4,-53,17+front*5*sin(beat),-61+18*paw,48-front*Math.max(0,sin(beat))*15,false,false);
  leg(c,-10,5,2,22,-10,50,false,false);
  leg(c,12,6,55+kick*10,-34+kick*9,89+kick*21,49-rear*Math.max(0,cos(beat))*13,true,false);
}
