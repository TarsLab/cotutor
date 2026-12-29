/** 转盘记录按先后排列。第一位保证不是零，后面的零包括末尾的零都要保留。 */
import type { Point } from '../book-lesson-story.ts';

export const turnDigit=(first:boolean,r:number)=>Math.floor(r*(first?9:10))+(first?1:0);
export const wheelInk=(digits:string):Point[][]=>Array.from(digits,(v,i)=>[[i+1,Number(v)+20]]);
export function wheelText(ink:Point[][],size:number) {
  if(ink.length>size || !ink.every((stroke,i)=>stroke.length===1 && stroke[0][0]===i+1 &&
    Number.isInteger(stroke[0][1]) && stroke[0][1]>=20+(i?0:1) && stroke[0][1]<=29)) return;
  return ink.map(stroke=>String(stroke[0][1]-20)).join('');
}
export function wheelGroups(digits:string,size:number) {
  const slots=digits.padEnd(size,'□');
  return Array.from(slots,(v,i)=>i && (size-i)%4===0?' │ '+v:v).join('');
}
