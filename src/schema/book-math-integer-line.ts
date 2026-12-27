/** 数线用格号定位。已知的是两三个刻度及其数值，箭头只留格号，由两个已知数反求步长。 */
import { swipe,tap } from './book-lesson-story.ts';
import type { IntegerLine } from './book-math-integer-line-source.ts';
import type { layout } from './book-lesson-layout.ts';

export type { IntegerLine };
export const lineStep=(t:IntegerLine)=>(t.known[1][1]-t.known[0][1])/(t.known[1][0]-t.known[0][0]);
export const numberOnLine=(t:IntegerLine,i:number)=>t.known[0][1]+(i-t.known[0][0])*lineStep(t);
export const arrowIndices=(t:IntegerLine)=>[...t.above,...t.below];
export const lineEnd=(t:IntegerLine)=>Math.max(t.known.at(-1)![0],...arrowIndices(t));
export const lineX=(t:IntegerLine,i:number)=>82+i*636/lineEnd(t);
export const lineBase=(t:IntegerLine,x:number)=>t.known.filter(([i])=>i<=x).at(-1)![0];
export const lineDemo=(t:IntegerLine)=>[t.above,t.below].map(row=>row.map(i=>numberOnLine(t,i)).join('、'));
export function integerLineDrawing(t:IntegerLine,plan:ReturnType<typeof layout>) {
  const x=(i:number)=>lineX(t,i);
  const show=(a:number,b:number)=>Math.abs(x(b)-x(a))<70?tap(x(b),154):swipe([x(a),154],[x(b),154]);
  plan.add('ready',show(0,t.known[1][0]),undefined,'数刻度之间的间隔，先看每格表示多少');
  for(const i of arrowIndices(t)) {
    const start=lineBase(t,i);
    plan.add('move',show(start,i),undefined,'从'+numberOnLine(t,start)+'向右走'+(i-start)+'格');
  }
}
export function integerLineRevealed(_t:IntegerLine,step:number,cells:string[]){
  return cells.slice(0,Math.max(0,step-1));
}
