/** 制稿时从两个乘数重算每个格。首行已印、选择错开的位置、横式重填和验算分开核对。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { byDigit, longProductWork, offsets, type LongProduct } from './book-math-long-product.ts';
import { mathText } from './book-math-order.ts';

export const longProductTool = z.strictObject({
  kind: z.literal('longProduct'), a: z.int().min(1).max(9999), b: z.int().min(10).max(99),
  mode: z.enum(['array', 'column', 'short']),
  paper: z.enum(['digits', 'align', 'work', 'answer']).optional(),
  given: z.literal(true).optional(), verify: z.literal(true).optional(),
});

export function longProductProblem(tool: LongProduct, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { a, b, mode, given, verify, paper } = tool;
  const { result, fields, zeros } = longProductWork(tool);
  if (mode === 'array' && (a > 20 || b < 11 || b > 19) || mode === 'column' && (!(b % 10) || a < 10) ||
      mode === 'short' && !zeros) return '点阵、两行部分积或末尾零的条件不符';
  if (verify && mode !== 'column') return '交换验算需要两行竖式';
  if (given && paper !== 'digits' || byDigit(tool) && mode !== 'column')
    return '逐位补写或预印首行需要两行部分积';
  if (demo.length !== 1 + Number(!!verify) || mathText(demo[0]) !== a + '×' + b + '=' + result ||
      verify && mathText(demo[1]) !== b + '×' + a + '=' + result) return '乘法示范或交换验算与原式不符';
  if (!paper) return blanks.length ? '乘法答格须指定卷面' : undefined;
  const first = blanks[0], offset = Number(paper === 'align');
  if (offset && (first?.kind !== 'choice' || first.many || first.choices.join() !== offsets.join() ||
      keys[0]?.length !== 1 || keys[0][0] !== '十位')) return '第二行末位的对齐位置不符';
  const expected = byDigit(tool) ? fields.map(f => f.digit) : [result];
  if (byDigit(tool) && blanks.length === offset + expected.length + 1) expected.push(result);
  if (expected.length + offset !== blanks.length || expected.some((value, j) =>
    blanks[j + offset].kind !== 'digits' || keys[j + offset]?.length !== 1 || keys[j + offset][0] !== String(value)))
    return '部分积、进位后的得数或横式答格不符';
}
