/** 小数读法从原串逐字展开，保留小数部分的首尾零。算筹示例按原图高低两行布置。 */
import { num,tap } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type DecimalName=Extract<MathTool,{kind:'decimalName'}>;
export function decimalVoices(value:string){
  const [a,b]=value.split('.');
  return [num(+a),'点',...[...b].map(c=>num(+c))];
}
export function nameColumns(value:string){
  const [a,b]=value.split('.');
  const cells=[a,'.',...b],spoken=decimalVoices(value);
  const widths=[a.length===2?235:138,83,...[...b].map(()=>135)];
  let left=400-widths.reduce((s,w)=>s+w,0)/2;
  return cells.map((digit,i)=>{
    const width=widths[i],x=left+width/2;left+=width;
    return {digit,spoken:spoken[i],x,width};
  });
}
export function decimalNameDrawing(t:DecimalName,drawing:LessonLayout){
  for(const [i,c] of nameColumns(t.value).entries()){
    const y=t.rods?(i===0?92:i===1?150:187):i===1?147:113;
    drawing.frames.push({phase:'group',action:tap(c.x,y),note:i===1?'从整数部分转到小数部分':'读作'+c.spoken});
  }
}
