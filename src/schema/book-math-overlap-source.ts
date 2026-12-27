/** 接长时的重叠必须短于两根竹竿，水上部分必须短于接好的全长。叠角的边长以厘米为单位。 */
import { z } from 'zod';
import { overlapFields,overlapNumbers,rodLabel,type Overlap } from './book-math-overlap.ts';
import type { MathBlank } from './book-math-lesson.ts';

const base={kind:z.literal('overlap'),asks:z.array(z.enum(overlapFields)).max(4)};
const size=z.int().positive().max(99);
const rods={...base,left:size,right:size,overlap:size};
export const overlapTool=z.discriminatedUnion('mode',[
  z.strictObject({...rods,mode:z.literal('接长')}),
  z.strictObject({...rods,mode:z.literal('探深'),above:size}),
  z.strictObject({...base,mode:z.literal('叠角'),length:size,width:size}),
]).refine(t=>{
  if(t.mode==='叠角')return t.width/t.length>=.2&&t.width/t.length<=.6&&!t.asks.includes('水下');
  const total=t.left+t.right-t.overlap;
  return t.overlap<Math.min(t.left,t.right)&&t.overlap*12>=total&&Math.min(t.left,t.right)*4>=total&&
    (t.mode==='探深'?t.above<total:!t.asks.includes('水下'));
},'请核对两段的重叠、露出水面部分或长方形的长宽比例');
export function overlapProblem(t:Overlap,blanks:MathBlank[],keys:string[][]){
  const results=overlapNumbers(t),area=t.mode==='叠角';
  if(blanks.length!==t.asks.length||t.asks.some((role,i)=>{
    const n=results[role];
    if(n===undefined)return true;
    const result=area?String(n):rodLabel(n);
    return blanks[i].kind!==(area?'digits':'expression')||keys[i][0]!==result||
      keys[i].some(v=>v!==result&&(area||!/^\d{1,2}(\.\d{1,2})?$/.test(v)||Number(v)!==n/10));
  }))return '请按合计减去一份重叠核对长度、深度或面积';
}
