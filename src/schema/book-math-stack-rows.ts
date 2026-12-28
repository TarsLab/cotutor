/** 逐层多一根的堆放模型。倒序的一堆逐行补齐，让孩子看到配对和、层数、两堆总数的区别。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type StackRows=Extract<MathTool,{kind:'stackRows'}>;
export function stackCounts({top,layers}:StackRows){
  const base=top+layers-1,paired=top+base,total=paired*layers/2;
  const rows=Array.from({length:layers},(_,i)=>[top+i,base-i]);
  return {rows,paired,total,keys:[top,base,layers,paired,total].map(String),
    demo:[top+'+'+base+'='+paired+'（根）',paired+'×'+layers+'÷2='+total+'（根）']};
}
export function stackDots(t:StackRows,join:number){
  const {rows,paired}=stackCounts(t);
  const spread=(t.layers-1)/2,scale=Math.min(692/(paired+spread+2),237/(1+(t.layers-1)*Math.sqrt(.75)));
  const gap=2*(1-join),count=paired+spread+gap;
  const x0=400-(count-1)*scale/2;
  const row=(i:number,k:number):Point=>[x0+scale*((t.layers-1-i)/2+k),139+(i-(t.layers-1)/2)*Math.sqrt(.75)*scale];
  return {scale,groups:rows.map(([a,b],i)=>[Array.from({length:a},(_,k)=>row(i,k)),
    Array.from({length:b},(_,k)=>row(i,a+k+gap))])};
}
export function stackRowsDrawing(_t:StackRows,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(244,46),undefined,'从端面一层一层数');
  plan.add('group',swipe([560,239],[560,62]),undefined,'另取一堆，上下倒过来');
  plan.add('move',swipe([562,128],[418,128]),undefined,'逐层合在一起');
  plan.add('result',tap(366,188),undefined,'只求原来一堆');
}
