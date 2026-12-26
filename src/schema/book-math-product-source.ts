/** 制稿端核对口算分解、每一个竖式位和已印的部分。末尾零的简写仍要回到原量。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { mathText } from './book-math-order.ts';
import { alignment, blankPlaces, byPlace, productExpr, trailing, type ProductTool } from './book-math-product.ts';

export const productTool = z.strictObject({
  kind: z.literal('product'), a: z.int().min(0).max(9999), b: z.int().min(0).max(9),
  mode: z.enum(['mental', 'blocks', 'column', 'shift']), reverse: z.literal(true).optional(),
  paper: z.enum(['line', 'digits', 'setup']).optional(),
  prefill: z.int().min(1).max(3).optional(),
});

export function productProblem(tool: ProductTool, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { a, b, mode, paper, prefill = 0 } = tool;
  const result = a * b;
  const vertical = mode === 'column' || mode === 'shift';
  if (mode === 'blocks' && (a < 10 || a > 49 || a % 10 === 0 || b < 1 || b > 5)) return '小棒须用一至四捆和若干个一，最多放五行';
  if (vertical && (a < 10 || !b) || mode === 'shift' && (!trailing(a) || paper === 'digits'))
    return '竖式数位或末尾零简写不符';
  if (paper && !vertical || prefill && (paper !== 'digits' || prefill >= String(a).length))
    return '原题竖式的预印位置不符';
  if (demo.length !== 1 || mathText(demo[0]) !== productExpr(tool) + '=' + result) return '乘法示范与因数或积不符';
  if (!blanks.length && !paper) return;
  let offset = 0;
  if (paper === 'setup') {
    const first = blanks[0], names = alignment(a);
    const at = mode === 'shift' ? trailing(a) : 0;
    if (first?.kind !== 'choice' || first.choices.join() !== names.join() ||
        keys[0].length !== 1 || keys[0][0] !== names[at]) return '竖式乘数的对齐位置不符';
    offset = 1;
  }
  const expected = paper === 'digits' ? blankPlaces(tool).map(i => byPlace(result, i)) : [];
  if (paper !== 'digits' || expected.length + 1 === blanks.length) expected.push(result);
  if (expected.length + offset !== blanks.length || expected.some((n, j) =>
    blanks[j + offset].kind !== 'digits' || keys[j + offset].length !== 1 || keys[j + offset][0] !== String(n)))
    return '竖式数位、得数或作答格不符';
}
