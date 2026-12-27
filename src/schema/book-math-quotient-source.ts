/** 编稿时独立核对整除的计数单位和估算区间。估数允许选较近的一端或分别从两侧估计。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { mathText } from './book-math-order.ts';
import { estimateBounds, unitGroups, type Estimate, type ShareUnits } from './book-math-quotient.ts';

const numbers = { a: z.int().min(1).max(9999), b: z.int().min(1).max(9) };
export const shareUnitsTool = z.strictObject({ kind:z.literal('shareUnits'), ...numbers });
export const estimateTool = z.strictObject({ kind:z.literal('estimateDivision'), ...numbers,
  step: z.union([z.literal(1),z.literal(10),z.literal(100)]) });

export function quotientProblem(tool: ShareUnits | Estimate, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { a, b } = tool;
  if (blanks.length > 1 || blanks.some(v => v.kind !== 'digits')) return '口算和估算每次只填一个商';
  if (tool.kind === 'shareUnits') {
    const groups = unitGroups(tool);
    if (!groups.length || groups.length > 2 || groups.length === 2 && groups.some(g => g.amount > 9))
      return '平均分需要整除，分两次时每个数位都要能直接分';
    if (demo.length !== 1 || mathText(demo[0]) !== a + '÷' + b + '=' + a / b ||
        blanks.length && (keys[0].length !== 1 || keys[0][0] !== String(a / b))) return '平均分的示范或商与原数不符';
  } else {
    const { from, to, low, high, portion } = estimateBounds(tool);
    if (!portion || !low || to > 9999) return '估算须在两个可以口算的正整数倍之间';
    const lines = [from + '÷' + b + '=' + low, to + '÷' + b + '=' + high, low + '<' + a + '÷' + b + '<' + high];
    if (demo.length !== lines.length || demo.some((v,i) => mathText(v) !== lines[i])) return '估算示范与上下界不符';
    if (!blanks.length) return;
    const ends = [String(low), String(high)];
    if (keys[0].some(k => !ends.includes(k)) || !keys[0].includes(ends[Number(portion >= .5)]) &&
        !(portion === .5 && keys[0].includes(ends[0]))) return '估算应允许较接近的一端';
  }
}
