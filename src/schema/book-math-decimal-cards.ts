/** 三张不同的非零数字卡各用一次，点卡只可放在两张数字卡之间。两种点位用同一套有序排列。 */
import { tap,drag } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type DecimalCards=Extract<MathTool,{kind:'decimalCards'}>;
export function cardRows(digits:string){
  const orders=[...digits].flatMap(start=>{
    const [a,b]=[...digits].filter(v=>v!==start);
    return [start+a+b,start+b+a];
  });
  return [1,2].map(i=>orders.map(s=>s.slice(0,i)+'.'+s.slice(i)));
}
export function canAppendCard(digits:string,prefix:string,card:string){
  return card.length===1&&!prefix.includes(card)&&
    (card==='.'?prefix.length===1||prefix.length===2:digits.includes(card)&&(prefix.length<2||prefix.includes('.')));
}
export function decimalCardsDrawing(_t:DecimalCards,plan:LessonLayout){
  plan.frames.push(
    {phase:'ready',action:tap(639,71),note:'小数点的两边各有数字'},
    {phase:'group',action:tap(165,71),note:'固定首位和小数点的位置'},
    {phase:'move',action:drag([396,133],[534,133]),note:'后两位交换'},
    {phase:'group',action:tap(429,71),note:'换首位列完同一类'},
    {phase:'move',action:drag([336,135],[469,135]),note:'小数点往右移到下一处空隙'},
    {phase:'group',action:tap(411,266),note:'把两类排法合在一起'},
  );
}
