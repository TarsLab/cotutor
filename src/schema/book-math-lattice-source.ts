/** 格内八位与格外四位分别校验，示范积需要与斜线进位一致。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { latticeWork, type Lattice } from './book-math-lattice.ts';
import { mathText } from './book-math-order.ts';

export const latticeTool = z.strictObject({kind:z.literal('lattice'),a:z.int().min(10).max(99),b:z.int().min(10).max(99)});
export function latticeProblem(t:Lattice, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const {entries}=latticeWork(t);
  if (t.a*t.b<1000 || demo.length!==1 || mathText(demo[0])!==t.a+'×'+t.b+'='+t.a*t.b) return '格子乘法需要四位积并按原式示范';
  if (blanks.length!==entries.length || entries.some(({value},i)=>
    blanks[i].kind!=='digits' || keys[i].length!==1 || keys[i][0]!==String(value)))
    return '请按每格左上、右下，再从个位到千位核对格子乘法';
}
