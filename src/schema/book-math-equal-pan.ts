/** 等式天平。两盘起初都等于等号右边的量，试做同一种运算时分别比较，求未知数只在跟学收尾化简。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap} from './book-lesson-story.ts';
import {exactStep} from './book-math-decimal-expression.ts';
export type EqualPan=Extract<MathTool,{kind:'equalPan'}>;
export const panActions=['+','−','×','÷'] as const;
type Op=typeof panActions[number];
export function equalPanWork(t:EqualPan){
  const {op,n,total,letter}=t;
  const left=letter?(op==='×'?n+letter:letter+op+n):'17+8';
  const inverse=letter?panActions[panActions.indexOf(op)^1]:op;
  const value=exactStep(total,inverse,n);
  const line=modifyPan(left,inverse,n)+'='+modifyPan(total,inverse,n);
  const keys=letter?[inverse,value!]:[value!];
  const demo=[left+'='+total,line,letter?letter+'='+value:value+'='+value];
  return {left,inverse,value,keys,demo};
}
export function modifyPan(base:string,op:Op|undefined,n:string){
  return !op?base:((op==='×'||op==='÷')&&/[+−]/.test(base)?'('+base+')':base)+op+n;
}
export function panState(t:EqualPan,a?:Op,b?:Op){
  const {left}=equalPanWork(t);
  const mass=(op?:Op)=>!op?+t.total:op==='+'?+t.total + +t.n:op==='−'?+t.total- +t.n:op==='×'?+t.total * +t.n:+t.total / +t.n;
  const x=mass(a),y=mass(b);
  return {tilt:Math.abs(x-y)<1e-10?0:Math.sign(y-x)*8,left:modifyPan(left,a,t.n),right:modifyPan(t.total,b,t.n)};
}
export function equalPanDrawing(_t:EqualPan,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,202),undefined,'等号两边表示同样大的量');
  plan.add('move',swipe([209,57],[209,138]),undefined,'看看只动一边会怎样');
  plan.add('move',swipe([591,57],[591,138]),undefined,'另一边也要做同一种运算');
  plan.add('result',tap(400,72),undefined,'两边化简后回到原式核对');
}
