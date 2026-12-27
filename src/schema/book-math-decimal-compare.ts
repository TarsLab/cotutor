/** 原数、换单位后的写法和补齐的列分开存。用第一处不同的数位作比较依据，没有不同才相等。 */
import type {MathTool} from './book-math-lesson.ts';
import {alignedDecimals,convertedAmount} from './book-math-metric.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type DecimalCompare=Extract<MathTool,{kind:'decimalCompare'}>;
export function compareColumns(t:DecimalCompare){
  const values=t.items.map(item=>convertedAmount(item,t.to)!);
  const {rows,left,right}=alignedDecimals(values),n=left+right;
  const raw=t.items.map(v=>v.value+v.unit);
  const diff=[...rows[0]].findIndex((d,i)=>d!==rows[1][i]);
  const sign=diff<0?'＝':rows[0][diff]>rows[1][diff]?'＞':'＜';
  const converted=t.items.some(v=>v.unit!==t.to);
  const x=(i:number)=>487+Math.min(93,410/n)*(i-(n-1)/2)+(i<left?-14:14);
  return {diff,sign,values,raw,left,right,rows,n,x,converted,line:raw.join(sign)};
}
export function decimalCompareDrawing(t:DecimalCompare,plan:ReturnType<typeof layout>){
  const {diff,x,converted}=compareColumns(t);
  if(converted)plan.add('ready',tap(132,109),undefined,'先把两边换成相同的单位');
  plan.add('ready',tap(133,228),undefined,'对齐小数点，整数部分也要看完整');
  plan.add('group',tap(x(diff<0?0:diff),165),undefined,'从左往右找到第一处不同，末尾缺的零可以补齐');
  plan.add('result',tap(135,162),undefined,'按原题顺序，把开口朝向较大的一边');
}
