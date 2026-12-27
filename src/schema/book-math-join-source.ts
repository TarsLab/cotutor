/** 只从题目给出的周长、路宽或面积验算。图像用来辨认公共边，不能用像素估算纸片边长。 */
import { z } from 'zod';
import type { JoinTool } from './book-math-join.ts';
import type { MathBlank } from './book-math-lesson.ts';

const n=z.int().min(1).max(10000);
export const joinShapesTool=z.strictObject({
  kind:z.literal('joinShapes'),mode:z.enum(['曲线分纸','贴边拼合','围外框','方形小路']),
  square:n.optional(),rect:n.optional(),width:n.optional(),area:n.optional(),
}).refine(t=>{
  if(t.mode==='方形小路')return !!t.area&&!!t.width&&!t.rect&&!t.square&&
    t.area%(4*t.width)===0&&t.area/(4*t.width)>t.width;
  if(t.area||t.width)return false;
  if(t.mode==='曲线分纸')return !t.square&&!t.rect;
  if(!t.square||t.square%4)return false;
  return t.mode==='围外框'?!t.rect:!!t.rect&&t.rect>t.square/2&&t.rect%2===0;
},'给出正确的周长或方框面积，确保各边长为正整数');
export function joinKeys(t:JoinTool) {
  if(t.mode==='曲线分纸')return ['一样长'];
  if(t.mode==='方形小路'){
    const piece=t.area!/4,len=piece/t.width!,side=len-t.width!;
    return [piece,len,side,side*side].map(String);
  }
  const side=t.square!/4;
  return (t.mode==='围外框'?[side,side*2]:[side,t.square!+t.rect!-side*2]).map(String);
}
export function joinShapesProblem(t:JoinTool,blanks:MathBlank[],keys:string[][]){
  const values=joinKeys(t);
  if(blanks.length!==values.length||values.some((v,i)=>keys[i].length!==1||v!==keys[i][0]||
    blanks[i].kind!==(t.mode==='曲线分纸'?'choice':'digits')))return '拼合、分开或内外框的结果与题图不符';
}
