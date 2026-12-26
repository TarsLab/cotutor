/**
 * 圆规做两件事。沿折线逐段量取，再在同一方向首尾相接。或者从给定点沿直线连续截取。
 * 比长短和动画共用两脚间的距离。答卷保存每次落点，不能只凭首尾间距就认为中间各段一样长。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { along, between } from './book-math-straight.ts';

export type Compass=Extract<MathTool,{kind:'compass'}>;
export type Transfer=Extract<MathTool,{kind:'transfer'}>;
export type Strides=Extract<MathBlank,{kind:'strides'}>;
export type Span=[Point,Point];

export function measurePath(t:Compass) {
  const [c,d]=t.other;
  const cd=between(c,d), marks=[c];
  let length=0;
  for (let i=1;i<t.path.length;i++){
    length+=between(t.path[i-1],t.path[i]);
    marks.push(along(c,d,length/cd));
  }
  const relation=Math.abs(length-cd)<1e-6?'＝':length>cd?'＞':'＜';
  return {marks,length,cd,relation};
}

export function compassDemo(t:Compass) {
  if(t.path.length>2) return '路线①'+measurePath(t).relation+'路线②';
  const names=t.names ?? ['A','B','C','D'];
  return names[0]+names[1]+measurePath(t).relation+names[2]+names[3];
}

/** 把针脚移到下一处时，绕针脚转动另一只脚，开度保持不变。 */
export function swing([a,b]:Span, [c,d]:Span, progress:number):Span {
  const phi=Math.atan2(b[1]-a[1],b[0]-a[0]);
  const delta=Math.atan2(d[1]-c[1],d[0]-c[0])-phi;
  const angle=phi+progress*Math.atan2(Math.sin(delta),Math.cos(delta));
  const [x,y]=along(a,c,progress), r=between(a,b);
  return [[x,y],[x+r*Math.cos(angle),y+r*Math.sin(angle)]];
}

export function compassDrawing(t:Compass, plan:ReturnType<typeof layout>) {
  const {marks}=measurePath(t);
  plan.add('ready',tap(...t.path[0]),undefined,'固定带针尖的脚');
  for(let i=1;i<t.path.length;i++){
    plan.add('group',swipe(t.path[i-1],t.path[i]),undefined,'张开另一脚量取一段');
    plan.add('move',drag(t.path[i-1],marks[i-1]),undefined,'保持两脚间的距离，把针脚移到比较的起点');
  }
  plan.add('ready',tap(...marks.at(-1)!),undefined,'看最后的落点与原来的终点谁远');
}

export const transferLimit = (t:Transfer)=>t.source==='图尺'?80:60;
export const stepPoint=(limit:number,n:number):Point=>[70+n*660/limit,204];
export const transferKey=(t:Transfer)=>Array<string>(t.count).fill(String(t.length)).join(',');
export const transferDemo=(t:Transfer)=>t.source==='图尺' ? 'AB＝BC＝'+t.length+'毫米' : 'CD＝'+Array<string>(t.count).fill('AB').join('＋');
export function transferStart(t:Transfer) {
  const limit=transferLimit(t);
  const offset=t.source==='图尺'?0:Math.floor((limit-t.length*t.count)/2);
  const targets=Array.from({length:t.count+1},(_,i)=>stepPoint(limit,offset+i*t.length));
  const given:Span=t.source==='图尺'?[targets[0],targets[1]]:[[targets[0][0],112],[targets[1][0],112]];
  return {targets,given};
}
export function transferDrawing(t:Transfer,plan:ReturnType<typeof layout>) {
  const {targets,given}=transferStart(t);
  plan.add('ready',tap(...given[0]),undefined,'先找起点');
  plan.add('group',swipe(...given),undefined,t.source==='图尺'?'先用图尺画出已知长度':'两脚分别对准样线两端');
  let from=given[0];
  for(let i=t.source==='图尺'?1:0;i<t.count;i++){
    plan.add('move',drag(from,targets[i]),undefined,'针脚放在起点，开度不变');
    from=targets[i];
  }
  plan.add('ready',tap(...targets.at(-1)!),undefined,'数清截取了几个一样长的段');
}

export function strideInk(points:number[]):Point[][] {
  return points.length?[points.map(n=>[n,34])]:[];
}
export function readStrides(t:Strides, ink:Point[][]) {
  const row=ink[0];
  if (ink.length!==1 || !row.length || row.length>t.count+1 ||
    row.some(([x,y],i)=>y!==34 || !Number.isInteger(x) || x<0 || x>t.limit || (i>0 && row[i-1][0]===x))) return;
  return row.map(([x])=>x);
}
export function strideMark(t:Strides, ink:Point[][]) {
  const points=readStrides(t,ink);
  if (points?.length!==t.count+1) return;
  const direction=Math.sign(points[1]-points[0]);
  return points.slice(1).map((n,i)=>(n-points[i])*direction).join(',');
}
