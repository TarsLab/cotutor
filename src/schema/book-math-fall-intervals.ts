/** 题中每一秒的路程成等差数列。用分米做整数累加，图上在相邻整秒之间按匀加速的位移关系插值。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap} from './book-lesson-story.ts';
export type FallIntervals=Extract<MathTool,{kind:'fallIntervals'}>;
export function fallData(t:FallIntervals){
  const {firstDM:first,deltaDM:delta,seconds}=t;
  const distances=Array.from({length:seconds},(_,i)=>first+i*delta);
  const total=distances.reduce((a,b)=>a+b);
  const meters=distances.map(x=>String(x/10)),height=String(total/10);
  const y=(s:number)=>32+259*(first*s+delta*s*(s-1)/2)/total;
  const keys=[...meters.slice(1),height];
  const demo=['每秒路程　'+meters.join('，')+'米','总高度　'+height+'米'];
  return {distances,meters,height,keys,demo,y};
}
export function fallIntervalsDrawing(t:FallIntervals,plan:ReturnType<typeof layout>){
  for(let i=0;i<t.seconds;i++)plan.add('move',tap(334,54+i*60),undefined,'只看这一秒，比前一秒多下落了多长');
  plan.add('result',tap(481,295),undefined,'把每一秒下落的路程相加');
}
