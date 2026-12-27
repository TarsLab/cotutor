/** 小数读法从原串逐字展开，保留小数部分的首尾零。算筹示例按原图高低两行布置。 */
import { parseLarge,readLarge,readKeys } from './book-math-place-value.ts';
import { num,tap } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type DecimalName=Extract<MathTool,{kind:'decimalName'}>;
export function decimalVoices(value:string){
  const [a,b]=value.split('.');
  return [readLarge(+a),'点',...[...b].map(c=>num(+c))];
}
// 写数时公开题面只有中文读法。从读法还原示范用的数字，保留小数部分的位数。
export function nameValue(t:{value:string;write?:boolean}){
  if(!t.write)return t.value;
  const [whole,part,other]=t.value.split('点');
  if(other!==undefined||!part||part.length>4)return;
  const n=parseLarge(whole),digits=[...part].map(c=>readKeys.indexOf(c));
  if(n===undefined||n>99999||digits.some(v=>v<0||v>9))return;
  return n+'.'+digits.join('');
}
export function nameColumns(value:string){
  const [a,b]=value.split('.');
  const cells=[a,'.',...b],spoken=decimalVoices(value);
  const raw=[Math.max(138,Math.min(380,spoken[0].length*64+45)),83,...[...b].map(()=>135)];
  const scale=Math.min(1,720/raw.reduce((s,w)=>s+w,0));
  const widths=raw.map(v=>v*scale);
  let left=400-widths.reduce((s,w)=>s+w,0)/2;
  return cells.map((digit,i)=>{
    const width=widths[i],x=left+width/2;left+=width;
    return {digit,spoken:spoken[i],x,width};
  });
}
export function decimalNameDrawing(t:DecimalName,drawing:LessonLayout){
  for(const [i,c] of nameColumns(nameValue(t)!).entries()){
    const y=t.rods?(i===0?92:i===1?150:187):i===1?147:113;
    drawing.frames.push({phase:'group',action:tap(c.x,y),note:i===1?'从整数部分转到小数部分':t.write?'写出'+c.digit:'读作'+c.spoken});
  }
}
