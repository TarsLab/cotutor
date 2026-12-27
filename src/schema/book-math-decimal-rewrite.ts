/** 位置按原数字对齐。截去小数末尾零与整数直接添零是不同操作，不能把四舍五入混入等值改写。 */
import type {MathTool} from './book-math-lesson.ts';
import {decimalCanonical} from './book-math-decimal-keys.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type DecimalRewrite=Extract<MathTool,{kind:'decimalRewrite'}>;
export function rewritten(value:string,mode:'化简'|'三位'|'两位'|'添零'){
  if(mode==='添零')return value+'0';
  const simple=decimalCanonical(value);
  if(mode==='化简')return simple;
  const [a,b='']=simple.split('.'),want=mode==='三位'?3:2;
  if(b.length>want)return;
  return a+'.'+b.padEnd(want,'0');
}
export function rewriteWork(t:DecimalRewrite){
  const {value,mode}=t,after=rewritten(value,mode)!;
  const n=Math.max(value.length,after.length);
  const x=(i:number)=>400+58*(i-(n-1)/2);
  const split=value.includes('.')?value.indexOf('.'):value.length;
  const common=Math.min(value.length,after.length);
  const compare=decimalCanonical(value)===decimalCanonical(after)?'＝':'＜';
  const answer=mode==='添零'?compare==='＝'?'不变':'变大':after;
  return {after,n,x,split,common,compare,answer,line:value+compare+after};
}
export function decimalRewriteDrawing(t:DecimalRewrite,plan:ReturnType<typeof layout>){
  const {x,split,common,n}=rewriteWork(t);
  plan.add('ready',tap(x(split<t.value.length?split:split-1),83),undefined,'先分清原来是整数还是有小数点的写法');
  plan.add('group',tap(x(Math.min(n-1,common)),83),undefined,'留意最后一个非零数字，以及末尾的零有没有在小数点后面');
  plan.add('result',tap(x(n-1),216),undefined,'按题目要求逐位检查改写前后的数位');
}
