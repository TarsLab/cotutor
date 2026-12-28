/** 数值和写法分开比较。每次按键只记一个字符，小数点和所有零都保留，撤回或换屏后仍能接着输入。 */
import {cycleDot,cycleParts} from './book-math-cycle.ts';
import type {Point} from './book-lesson-story.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {readKeys} from './book-math-place-value.ts';
export type DecimalEntry=Extract<MathBlank,{kind:'decimalKeys'}>;
type Mode=DecimalEntry['mode'];
export const decimalPalette=(mode:Mode)=>mode==='读法'?readKeys+'点':'1234567890.'+(mode==='循环'?cycleDot:'');
export const decimalKeyLimit=24;
export function decimalCanonical(value:string){
  return value.replace(/^0+(?=\d)/,'').replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
}
export function decimalKeyValue(mode:Mode,v:string){
  if(mode==='循环')return v.length<=decimalKeyLimit&&!!cycleParts(v);
  return v.length<=decimalKeyLimit&&(mode==='读法'?/^[零一二三四五六七八九十百千万亿]+点[零一二三四五六七八九]+$/.test(v):
    /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(v));
}
export function decimalInk(mode:Mode,v:string):Point[][]{
  const chars=decimalPalette(mode);
  return [...v].map(c=>[[chars.indexOf(c)+1,mode==='读法'?9:8]]);
}
export function decimalKeysMark(mode:Mode,ink:Point[][]){
  if(!ink.length||ink.length>decimalKeyLimit)return;
  const chars=decimalPalette(mode);
  let s='';
  for(const row of ink){
    if(row.length!==1)return;
    const [n,y]=row[0];
    if(!Number.isInteger(n)||n<1||n>chars.length||y!==(mode==='读法'?9:8))return;
    s+=chars[n-1];
  }
  return s;
}
