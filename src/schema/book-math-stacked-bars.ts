/** 上段只代表它自己的长度。画面共用同一个纵轴，把下段加上去才是条顶对应的累计数量。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
export type StackedBars=Extract<MathTool,{kind:'stackedBars'}>;
export function stackWork(t:StackedBars){
  const [year,a,b]=t.rows[t.column],total=a+b;
  const x=(i:number)=>180+128*i;
  const y=(v:number)=>284-v*232/(8*t.step);
  const at=(v:number):Point=>[x(t.column),Math.round(y(v))];
  return {x,y,at,year,total,keys:[a,b,total].map(String),
    demo:[year+'年出口'+a+'亿元，进口'+b+'亿元',a+'＋'+b+'＝'+total+'（亿元）']};
}
export function stackedBarsDrawing(t:StackedBars,plan:ReturnType<typeof layout>){
  const {at,total}=stackWork(t),a=t.rows[t.column][1];
  plan.add('ready',tap(...at(0)),undefined,'沿着年份找到同一根直条');
  plan.add('move',swipe(at(0),at(a)),undefined,'看下段，对照图例读出口额');
  plan.add('move',swipe(at(a),at(total)),undefined,'看上段，读进口额');
  plan.add('result',tap(...at(total)),undefined,'把两段合在一起看总额');
}
