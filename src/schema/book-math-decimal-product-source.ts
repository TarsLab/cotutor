/** 制作小数乘法题时校验每一步的倍数、部分积、点位、精度和回填。答卷不提供中间结果。 */
import { sameMathValues } from './book-math-values.ts';
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { decimalWork, multiplyDecimals, type DecimalProduct } from './book-math-decimal-product.ts';

const operand = z.string().regex(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,4})?$/);
const form = z.strictObject({
  kind: z.literal('decimalProduct'), a: operand, b: operand,
  mode: z.enum(['算积','讲解','点位','变倍','辨析','验算']),
  printed: z.string().regex(/^(0|[1-9]\d{0,9})\.\d{1,8}$/).optional(),
  precision: z.union([z.literal(0),z.literal(1),z.literal(2)]).optional(),
  work: z.literal(true).optional(), count: z.literal(true).optional(), repeat: z.literal(true).optional(),
});
export const decimalProductTool = form.refine(t => {
  const { a, b, mode, printed, work, repeat, precision, count } = t;
  if (!operand.safeParse(a).success || !operand.safeParse(b).success) return false;
  const m = multiplyDecimals(a, b);
  if (m.fixed.length > 12 || String(m.y.n).replace(/0/g, '').length > 4 || a.length > 8 || b.length > 8) return false;
  if (mode === '验算' && String(m.x.n).replace(/0/g, '').length > 4) return false;
  if ((mode === '辨析') !== !!printed || printed && (!/^\d+\.\d+$/.test(printed) || BigInt(printed.replace('.', '')) !== BigInt(m.integer))) return false;
  if (mode !== '算积' && (work || count || precision !== undefined) || repeat && mode !== '算积' && mode !== '变倍') return false;
  if (work && (!m.x.n || !m.y.n) || count && !m.places) return false;
  return mode !== '点位' || m.places > 0 && m.integer.length > m.places && m.integer.length >= 3 && m.integer.length <= 7;
}, '请核对乘数、积的位数和题目要求');

export function decimalProductProblem(t: DecimalProduct, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const w = decimalWork(t);
  if (w.demo.join('|') !== demo.join('|')) return '乘法示范须保留指定的精度，并核对验算';
  if (blanks.length !== w.fields.length || keys.length !== w.fields.length) return '请逐格核对小数乘法列式和作答要求';
  for (const [i, f] of w.fields.entries()) {
    const b = blanks[i];
    if (keys[i].length !== 1 || keys[i][0] !== f.value) return '请核对' + f.label;
    const valid = f.type === '选择' ? b.kind === 'choice' && !b.many && !!f.choices && sameMathValues(b.choices, f.choices)
      : f.type === '数字' ? b.kind === 'digits' : b.kind === 'decimalKeys' && b.mode === (f.type === '写法' ? '原样' : '等值');
    if (!valid) return '答格应与小数乘法的步骤相符';
  }
}
