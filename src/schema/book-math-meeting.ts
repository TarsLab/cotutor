/**
 * 在等分路段上表示两人相向而行。题图给的是第一个时段结束时的位置，
 * 再过多久从这里算起。每个时段按左边的人、右边的人的顺序各记一个落点。
 */
import type { MathTool, MathBlank } from './book-math-lesson.ts';
import { tap, swipe, type Point } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export type Meeting=Extract<MathTool,{kind:'meeting'}>;
export type Trip=Extract<MathBlank,{kind:'trip'}>;
export const roadX=(n:number,tick:number)=>76+648*tick/n;
export const roadY=(row:number)=>80+row*111;
export const atTime=(t:Meeting,k:number):Point=>[k*t.left,t.parts-k*t.right];

export function travel(t:Meeting) {
  const sum=t.left+t.right;
  const count=t.parts/sum;
  const per=t.km/t.parts;
  const rows=Array.from({length:count},(_,i)=>atTime(t,i+1));
  const time=t.minutes*(count-1);
  const fractions:string[]=[];
  for(let d=1;d<=sum;d++)if(sum%d===0 && t.parts%d===0) fractions.push(sum/d+'/'+t.parts/d);
  return {count,rows,per,distance:per*sum,time,fractions};
}
export function meetDemo(t:Meeting) {
  const v=travel(t);
  if(t.mode==='再走') return '还要'+(v.count-1)+'个'+t.minutes+'分钟';
  return t.left+'/'+t.parts+'＋'+t.right+'/'+t.parts+'＝'+v.fractions[0];
}

export function meetingDrawing(t:Meeting,plan:ReturnType<typeof layout>) {
  const first=t.mode==='已走';
  const {count}=travel(t);
  if(first) plan.add('ready',tap(400,90),undefined,'一小段算一份，先数有几份');
  for(let k=first?0:1;k<(first?1:count);k++){
    const a=atTime(t,k),b=atTime(t,k+1),y=first?178:roadY(k);
    for(const i of [0,1]){
      const p=roadX(t.parts,a[i]),q=roadX(t.parts,b[i]);
      plan.add('move',swipe([p,y],[q,y]),undefined,i?'从右边往左走':'从左边往右走');
    }
  }
}
export const tripInk=(ticks:number[]):Point[][]=>ticks.map((tick,i)=>[[tick+1,80+i%2]]);
export function tripTicks(field:Trip,ink:Point[][]) {
  if(ink.length>field.parts*2 || ink.some((row,i)=>row.length!==1 || row[0][1]!==80+i%2 ||
    !Number.isInteger(row[0][0]) || row[0][0]<1 || row[0][0]>field.parts+1)) return;
  return ink.map(row=>row[0][0]-1);
}
export function tripMark(field:Trip,ink:Point[][]) {
  const ticks=tripTicks(field,ink);
  if(ticks?.length && ticks.length%2===0) return ticks.join(',');
}
