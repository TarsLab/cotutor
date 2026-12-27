/**
 * 跟学、答卷共用记录单的原始记号。正字按一横、一竖、短横、短竖、底横书写，
 * 行末的 1～4 表示还没写完的一个字，只呈现已经写下的笔画。
 */
import { swipe,tap,type Point } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type Tally=Extract<MathTool,{kind:'tally'}>;
export const tallyStrokes:[Point,Point][]=[
  [[290,56],[510,56]],[[403,56],[403,282]],[[403,160],[498,160]],
  [[319,148],[319,282]],[[269,282],[531,282]],
];
export function tallyLines(t:Tally){
  const pitch=Math.min(90,296/t.rows.length);
  const dx=Math.min(85,555/Math.max(...t.rows.map(r=>r.marks.length)));
  const scale=Math.min(58,pitch*.76,dx*.82);
  return t.rows.map(({name,marks},i)=>{
    const y=170+(i-(t.rows.length-1)/2)*pitch;
    const symbols=Array.from(marks,(mark,j)=>({mark,x:200+(j+.5)*dx}));
    return {name,y,symbols,scale,pitch};
  });
}
export function tallyDrawing(t:Tally,plan:LessonLayout){
  if(t.ask==='笔画'){
    for(const [i,[p,q]] of tallyStrokes.entries())
      plan.frames.push({phase:'move',action:swipe(p,q),note:'每来一人多写一笔，写第'+(i+1)+'笔'});
  }else{
    for(const {name,y,symbols} of tallyLines(t)){
      const x=symbols[0].x,end=symbols.at(-1)!.x;
      plan.frames.push({phase:'group',action:x===end?tap(x,y):swipe([x,y],[end,y]),note:'读'+name+'这一行的记号'});
    }
  }
}
