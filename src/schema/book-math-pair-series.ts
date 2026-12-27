/** 数列只显示首尾几项，独立作答要从整列的规律推断组数。原木可以直接把相应两排连成一组。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';

export type PairSeries=Extract<MathTool,{kind:'pairSeries'}>;
export function seriesWork({count,step,form}:PairSeries){
  const minus=form==='交替',logs=form==='原木';
  const length=logs?10:8, sample=logs?5:3;
  const at=(i:number)=>(minus?count-i:i+1)*step;
  const visible=Array.from({length},(_,i)=>at(i<length/2?i:count-length+i));
  const group=minus?step:step*(count+1),pairs=count/2,total=pairs*group;
  const indices=(i:number):[number,number]=>minus?[i*2,i*2+1]:[i,length-1-i];
  const starts=Array.from({length:sample},(_,i)=>at(minus?i*2:i));
  const ends=starts.map(v=>minus?v-group:group-v).reverse();
  const demo=[at(0)+(minus?'−':'+')+at(minus?1:count-1)+'＝'+group,
    count+'÷2＝'+pairs+'（组）',group+'×'+pairs+'＝'+total];
  return {minus,logs,visible,indices,group,pairs,total,starts,ends,demo};
}
export function seriesPoint(t:PairSeries,i:number):Point {
  return t.form==='原木'?[210,53+i*26]:[81+i*84+(i>=4?50:0),145];
}
export function pairSeriesDrawing(t:PairSeries,plan:ReturnType<typeof layout>){
  const {indices,minus}=seriesWork(t);
  for(const i of [0,1]){
    const [a,b]=indices(i);
    plan.add('group',swipe(seriesPoint(t,a),seriesPoint(t,b)),undefined,minus?'相邻两个数相减':'前后各取一个数凑成一对');
  }
  plan.add('ready',tap(t.form==='原木'?555:400,t.form==='原木'?166:227),undefined,'比较每一对的计算结果');
  plan.add('result',tap(t.form==='原木'?555:400,277),undefined,'每两个数一组，看看一共有几组');
}
