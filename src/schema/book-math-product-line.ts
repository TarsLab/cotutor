/** 先在零到一间选两个不同的整数刻度，再按百分位标积。试数只验证位置，题图没有给定字母的具体数值。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap} from './book-lesson-story.ts';
export type ProductLine=Extract<MathTool,{kind:'productLine'}>;
export function lineValues(a:number,b:number){
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<=0||b>=10||a>=b)return;
  const x=a/10,y=b/10,z=a*b/100;
  return {x,y,z,demo:[x+'×'+y+'＝'+z,'0＜z＜x＜y＜1，选C']};
}
export const atUnit=(v:number)=>74+650*v;
export function productLineDrawing(t:ProductLine,plan:ReturnType<typeof layout>){
  const {x,y,z}=lineValues(t.a,t.b)!;
  plan.add('ready',swipe([74,156],[724,156]),undefined,'只放大零到一这一段，先读两个因数的位置');
  plan.add('group',swipe([atUnit(x),89],[atUnit(y),89]),undefined,'试两种不同的长度，看看各是十分之几');
  plan.add('move',swipe([74,218],[atUnit(z),218]),undefined,'取第一段长度的一部分，把积标在数轴下方');
  plan.add('result',tap(atUnit(x),161),undefined,'回到字母，积在两个因数的哪一侧');
}
