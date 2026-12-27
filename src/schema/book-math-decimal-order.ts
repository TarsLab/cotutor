/** 用百分之一为单位比较题中的小数、分数和分米。名次演示保持每张成绩卡和人名绑定。 */
import { tap,drag,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type DecimalOrder=Extract<MathTool,{kind:'decimalOrder'}>;
type Item={value:string;unit?:string;name?:string};
export function hundredths({value,unit}:Item){
  if(value.includes('/')){
    const [n,d]=value.split('/').map(Number);
    return n*(100/d);
  }
  const [a,b='']=value.split('.');
  return unit==='分米'?Number(a)*10:Number(a)*100+Number(b.padEnd(2,'0'));
}
export function amountPlaces(v:Item){
  return String(hundredths(v)).padStart(4,'0').split('');
}
export const orderRow=(i:number,n:number)=>34+(i+.5)*(288/n);
export function orderAfter(t:DecimalOrder,count:number){
  const raw=t.items.map((_,i)=>i);
  if(t.mode==='compare')return raw;
  const size=(i:number)=>hundredths(t.items[i]);
  const done=raw.slice().sort((a,b)=>(size(a)-size(b))*(t.mode==='ascending'?1:-1)).slice(0,count);
  return [...done,...raw.filter(i=>!done.includes(i))];
}
export function firstDifference(t:DecimalOrder){
  const [l,r]=t.items.map(amountPlaces);
  return l.findIndex((s,i)=>s!==r[i]);
}
export function orderSign(t:DecimalOrder){
  const [a,b]=t.items.map(hundredths);
  return a===b?'＝':a<b?'＜':'＞';
}
export const positionX=(i:number)=>345+i*90+(i>=2?36:0);
export function decimalOrderDrawing(t:DecimalOrder,plan:LessonLayout){
  if(t.mode==='compare'){
    const diff=firstDifference(t);
    plan.frames.push(
      {phase:'ready',action:tap(t.strips?125:176,t.strips?100:106),note:'先看整份，把两边化成同一单位'},
      {phase:'group',action:tap(t.strips?252:diff<0?134:positionX(diff),t.strips?242:179),note:'从左到右找到第一个不同的数位，数位都一样就相等'},
    );
    return;
  }
  const n=t.items.length;
  for(let i=0;i<n;i++){
    const old=orderAfter(t,i),next=orderAfter(t,i+1);
    const row=old.indexOf(next[i]);
    const at=(k:number):Point=>[418,orderRow(k,n)];
    plan.frames.push({phase:'move',action:row===i?tap(...at(i)):drag(at(row),at(i)),note:'在还没有排好的卡片中选出下一张'});
  }
}
