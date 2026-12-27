/** 把米尺的一小段放大后仍以一米为整体。读图时十条从左到右，百格从左下开始逐列数。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
export type UnitParts=Extract<MathTool,{kind:'unitParts'}>;
export function partWork(t:UnitParts){
  const {parts,amount,view}=t;
  const metre=view==='米尺',grid=view==='百格',bar=view==='十条';
  const unit=parts===10?'分米':parts===100?'厘米':'毫米';
  const digits=String(parts).length-1;
  const decimal='0.'+String(amount).padStart(digits,'0');
  const fraction=amount+'/'+parts;
  const ticks=amount<=10?10:20;
  const x=(n:number)=>85+630*n/ticks;
  const line=(metre?amount+unit+'＝':'')+fraction+(metre?'米':'')+'＝'+decimal+(metre?'米':'');
  return {metre,grid,bar,unit,digits,decimal,fraction,ticks,x,line};
}
export function unitPartsDrawing(t:UnitParts,plan:ReturnType<typeof layout>){
  const {metre,grid,bar,x}=partWork(t);
  if(metre&&t.parts>10)plan.add('ready',tap(85+315*partWork(t).ticks/t.parts,67),undefined,'从一米左端放大来看');
  if(grid){
    plan.add('ready',swipe([74,46],[314,46]),undefined,'看清每排格数和一共有几排');
    plan.add('group',tap(74+26*Math.floor((t.amount-1)/10),280-26*((t.amount-1)%10)),undefined,'先数整列，再数多出的格');
  }else{
    plan.add('ready',tap(bar?117:85,144),undefined,'从零开始看每小格代表多大');
    plan.add('group',tap(bar?85+63*(t.amount-.5):x(t.amount),144),undefined,'数间隔，不把零刻度当成第一格');
  }
  plan.add('group',tap(grid?570:235,grid?138:263),undefined,'把所取份数写在分子上');
  plan.add('result',tap(grid?490:416,grid?229:263),undefined,'用小数写出，缺位补零');
}
