/** 三角形总数与按跨度合计的算式共用同一组配对，防止只填了最小块数。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {countFan,type CountTriangles} from './book-math-count-triangles.ts';
export const countTrianglesTool=z.strictObject({kind:z.literal('countTriangles'),parts:z.number().int().min(1).max(4)});
export function countTrianglesProblem(t:CountTriangles,blanks:MathBlank[],demo:string[],keys:string[][]){
  const {pairs,line}=countFan(t);
  if(blanks.length!==1||blanks[0].kind!=='digits'||keys[0].join()!==String(pairs.length)||demo.join()!==line)
    return '三角形总数和按跨度统计的个数不符';
}
