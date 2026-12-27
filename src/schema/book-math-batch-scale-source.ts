/** 纸的厚度和米的质量都要带单位。书上的换算允许等价的写法，不拿实际测得的数和书比较。 */
import { z } from 'zod';
import { batchDemo,batchKeys,type BatchScale } from './book-math-batch-scale.ts';
import type { MathBlank } from './book-math-lesson.ts';
export const batchScaleTool=z.strictObject({kind:z.literal('batchScale'),material:z.enum(['纸','米'])});
export function batchScaleProblem(t:BatchScale,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const expected=batchKeys(t);
  if(demo.length!==2 || batchDemo(t).some((v,i)=>v!==demo[i])) return '核对放大倍数和换算单位';
  if(blanks.length!==expected.length || expected.some((row,i)=>blanks[i].kind!=='text' ||
    row.length!==keys[i]?.length || row.some(k=>!keys[i].includes(k)))) return '按同一个样本估计，保留等价的单位写法';
}
