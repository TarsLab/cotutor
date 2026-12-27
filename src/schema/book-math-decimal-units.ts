/** 一条十等份或十行十列的百格图表示一个大单位。用整数份数构造小数点右边的数字，缺位补零。 */
import { tap,swipe,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type DecimalUnits=Extract<MathTool,{kind:'decimalUnits'}>;

export function smallUnit(t:DecimalUnits){
  if(t.unit==='元')return t.parts===10?'角':'分';
  return t.parts===10&&t.unit==='米'?'分米':'厘米';
}
export function unitsNumber({parts,amount,whole}:DecimalUnits,withWhole=true){
  return (withWhole?whole??0:0)+'.'+String(amount).padStart(parts===10?1:2,'0');
}
export function unitCenter(parts:number,i:number):Point{
  return parts===10?[94+i*68,115]:[67+(i%10)*29,39+Math.floor(i/10)*29];
}
export function decimalUnitsDrawing(t:DecimalUnits,plan:LessonLayout){
  const p=unitCenter(t.parts,0),q=unitCenter(t.parts,t.amount-1);
  const right=t.parts===10?400:563;
  plan.frames.push(
    {phase:'ready',action:tap(...p),note:'先看一格是一个什么单位'},
    {phase:'group',action:t.parts===10&&t.amount>=3?swipe(p,q):tap(...q),note:'按同一大小数出所取的份数'},
    {phase:'group',action:tap(right,t.parts===10?250:205),note:'分母由等分的总份数决定，小数部分按位写满'},
  );
  if(t.whole)plan.frames.push({phase:'group',action:tap(right,t.parts===10?309:288),note:'把整单位的数写在小数点左边'});
}
