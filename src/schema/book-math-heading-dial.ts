/** 同一盘面按八个地理方位或十二个钟点等分。转身题改变的是人的正前方，地图上的北不跟着动。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {HeadingDial} from './book-math-heading-dial-source.ts';
export type {HeadingDial};
export const compassNames=['北','东北','东','东南','南','西南','西','西北'];
export const hourNames=Array.from({length:12},(_,i)=>(i||12)+'点钟');
export const dialNames=(t:HeadingDial)=>t.mode==='读钟点'?hourNames:compassNames;
export function dialKey(t:HeadingDial){
  const {mode,from}=t;
  if(mode==='读钟点')return from;
  if(mode==='转身')return (from+t.hour!*2/3)%8;
  return (from+(mode==='对面'?4:1))%8;
}
export const dialDemo=(t:HeadingDial)=>{
  const a=compassNames[t.from],b=compassNames[(t.from+2)%8],r=dialNames(t)[dialKey(t)];
  switch(t.mode){
    case '读钟点':return ['正前方对准12点钟。','箭头指向'+r+'方向。'];
    case '对面':return [a+'和'+r+'方向相对。'];
    case '之间':return [a+'与'+b+'之间的方向是'+r+'。'];
    case '转身':return ['面朝'+a+'，正前方是12点钟。',t.hour+'点钟方向是'+r+'。'];
  }
};
export function dialPoint(i:number,n:number,r=117):Point {
  const a=i*2*Math.PI/n;
  return [400+r*Math.sin(a),170-r*Math.cos(a)];
}
export function headingDialDrawing(t:HeadingDial,plan:ReturnType<typeof layout>) {
  const n=dialNames(t).length,center:Point=[400,170],end=dialKey(t);
  plan.add('ready',tap(...center),undefined,'先确定站立点');
  plan.add('move',swipe(center,dialPoint(t.mode==='读钟点'?0:t.from,n)),undefined,'对准起始方向');
  if(t.mode==='之间')plan.add('move',swipe(center,dialPoint((t.from+2)%8,n)),undefined,'看相邻的另一个正方向');
  else if(t.mode==='对面')plan.add('move',swipe(dialPoint(t.from,n),dialPoint(end,n)),undefined,'经过中心沿直线向另一端看');
  else plan.add('move',swipe(center,dialPoint(end,n)),undefined,'从正前方开始顺时针数钟点');
  plan.add('result',tap(...dialPoint(end,n)),undefined,'回到题目检查方向');
}
