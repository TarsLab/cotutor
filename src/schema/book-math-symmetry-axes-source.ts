/** 对称轴编稿校验。点数由等分方法决定，不能用折痕总数决定点数，避免在题面提示答案。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {axisWork,type SymmetryAxes} from './book-math-symmetry-axes.ts';
export const axisMarksShape={kind:z.literal('axisMarks'),directions:z.literal([4,6])};
export const symmetryAxesTool=z.strictObject({kind:z.literal('symmetryAxes'),
  shape:z.enum(['长方形','正方形','正六边形','格上六边形','等腰三角形','等边三角形','风筝形','四角星','直行标志','警告标志','双喜剪纸','对开门']),
  count:z.literal(true).optional()});
export function symmetryAxesProblem(t:SymmetryAxes,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=axisWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||
    blanks.some((b,i)=>keys[i].join()!==w.keys[i]||(i===0?b.kind!=='axisMarks'||b.directions!==w.n:b.kind!=='digits')))
    return '请核对图形能重合的折痕与条数';
}
