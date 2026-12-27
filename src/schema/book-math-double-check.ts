/** 第一次的得数在验算题面上写成方框，避免展示老师答案。两种验算次序可换，结果仍要与所选算式配套。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {columnWork} from './book-math-decimal-column.ts';

export type DoubleCheck=Extract<MathTool,{kind:'doubleCheck'}>;
export function checkWork(t:DoubleCheck){
  const {a,b,sign}=t;
  const result=sign==='×'?String(+a * +b):sign==='÷'?String(+a / +b):columnWork({values:[a,b],sign}).result;
  const attempts=sign==='+'?[[b+'＋'+a,result],['□−'+a,b],['□−'+b,a]]:
    sign==='−'?[['□＋'+b,a],[a+'−□',b]]:
    sign==='×'?[[b+'×'+a,result],['□÷'+a,b],['□÷'+b,a]]:
    [['□×'+b,a],[a+'÷□',b]];
  const ways=attempts.flatMap((s,i)=>attempts.flatMap((r,j)=>i===j?[]:[[result,...s,...r]]));
  const line=a+sign+b;
  const demo=[line+'＝'+result,...attempts.slice(0,2).map(([s,n])=>s.replace('□',result)+'＝'+n)];
  return {attempts,ways,line,demo,result};
}
export function doubleCheckDrawing(_t:DoubleCheck,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(395,65),undefined,'先计算原式');
  plan.add('move',swipe([275,63],[545,63]),undefined,'把第一次的得数记在方框的位置');
  plan.add('group',tap(404,164),undefined,'选第一种方法，计算并对照原式');
  plan.add('group',tap(404,269),undefined,'换一种方法，想想应当得到哪个数');
  plan.add('result',swipe([621,264],[621,69]),undefined,'把两个验算结果分别与最初的数对照');
}
