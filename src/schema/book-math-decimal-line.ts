/** 数尺只记录第几个十分之一格。已知的连续几项用来确定步长，读尺题从左边的整米数起步。 */
import { tap,drag,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type DecimalLine=Extract<MathTool,{kind:'decimalLine'}>;

export const tickNumber=(n:number)=>Math.floor(n/10)+'.'+n%10;
export const tickX=(t:DecimalLine,n:number)=>54+(n-t.start*10)*692/(t.units*10);
export function lineStart(t:DecimalLine,i:number){
  return t.known?(i===0?t.known.at(-1)!:t.ticks[i-1]):Math.floor(t.ticks[i]/10)*10;
}
export function lineJump(t:DecimalLine,i:number){
  const from=lineStart(t,i),to=t.ticks[i];
  return {from,to,size:to-from};
}
export function decimalLineDrawing(t:DecimalLine,plan:LessonLayout){
  plan.frames.push({phase:'ready',action:tap(tickX(t,t.known?.[0]??(t.start*10+5)),171),note:t.known?'比较相邻两项的间隔':'看一个大格等分成多少份'});
  for(let i=0;i<t.ticks.length;i++){
    const {from,to}=lineJump(t,i);
    const a:Point=[tickX(t,from),171],b:Point=[tickX(t,to),171];
    plan.frames.push({phase:'move',action:b[0]-a[0]<68?tap(...b):drag(a,b),note:'数过的小格数等于移动的长度除以每格的长度'});
  }
}
