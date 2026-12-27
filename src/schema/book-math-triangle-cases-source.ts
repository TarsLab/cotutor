/** 三角形表按“能否举出例子”逐行勾选。选项与原表五列同序，讲稿不能用共同性质替代所有可能的特征。 */
import {z} from 'zod';
import {caseWork,triangleRows,triangleColumns,type TriangleCases} from './book-math-triangle-cases.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const triangleCasesTool=z.strictObject({kind:z.literal('triangleCases'),row:z.enum(triangleRows)});
export function triangleCasesProblem(t:TriangleCases,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [b]=blanks,w=caseWork(t);
  if(blanks.length!==1||b.kind!=='choice'||!b.many||b.onPage||b.choices.join()!==triangleColumns.join()||
      keys[0].join()!==w.possible.join('、')||demo.join('|')!==w.demo.join('|'))return '请按行名和每一列检查是否能找到这样的三角形';
}
