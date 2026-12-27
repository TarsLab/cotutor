/** 竖式给原印数字，不带补好的数。按阅读顺序核对方框，按数位顺序演示，二者不能混用。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {decimalPuzzleWork} from './book-math-decimal-puzzle.ts';
const line=z.string().length(5).regex(/^·{0,2}[0-9□]+$/).refine(s=>!/^·?0/.test(s));
const spec=z.strictObject({kind:z.literal('decimalPuzzle'),rows:z.array(line).length(3),sign:z.enum(['＋','−'])});
export type DecimalPuzzleSpec=z.infer<typeof spec>;
export const decimalPuzzleTool=spec.refine(t=>!!decimalPuzzleWork(t),'请按小数点对齐三行，逐列只有一种补法');
export function decimalPuzzleProblem(t:DecimalPuzzleSpec,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=decimalPuzzleWork(t);
  if(!w||blanks.length!==w.digits.length||demo.join()!==w.line||blanks.some((b,i)=>
    b.kind!=='decimalKeys'||b.mode!=='原样'||keys[i].join()!==w.digits[i]))return '按从上到下、从左到右的顺序核对竖式方框';
}
