/** 核对乘法谜每一个方框，未确定唯一解或者一格重复揭示都不能发行。 */
import { z } from 'zod';
import { puzzleSlots } from './book-math-division-puzzle.ts';
import { solveProduct, type ProductPuzzle } from './book-math-product-puzzle.ts';
import { mathText } from './book-math-order.ts';
import type { MathBlank } from './book-math-lesson.ts';

export const productPuzzleTool = z.strictObject({
  kind:z.literal('productPuzzle'),
  rows:z.array(z.string().regex(/^[0-9·□]{4,5}$/)).length(5),
  order:z.array(z.array(z.int().min(0).max(17)).min(1).max(5)).min(1).max(18),
});
export function productPuzzleProblem(tool: ProductPuzzle, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const slots = puzzleSlots(tool), order = tool.order.flat().sort((a,b) => a-b);
  if (!slots.length || slots.length !== blanks.length || slots.length !== order.length || order.some((v,i) => v !== i))
    return '每个乘法方框须逐格保留且只揭示一次';
  const a = solveProduct(tool);
  if (!a) return '乘法竖式不能确定唯一解';
  if (demo.length !== 1 || mathText(demo[0]) !== a.result) return '乘法谜示范与竖式不符';
  if (slots.some(({row,col},i) => blanks[i].kind !== 'digits' || keys[i].length !== 1 || keys[i][0] !== a.grid[row][col]))
    return '乘法竖式的填数与原来位置不符';
}
