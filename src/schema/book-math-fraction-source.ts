/** 分数教具的编稿约束。折纸、整组物品和一组同单位分数使用同一个整体，按题面重算示范与每个答格。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { fractionDemo, fractionValue, type FractionTool, type Shade } from './book-math-fraction.ts';

const count = z.int().min(1).max(100);
const partition = z.enum(['strip', 'grid', 'circle', 'semi', 'wave', 'cross', 'trapezoid', 'square', 'wedge', 'triangle', 'polygon', 'cup', 'clock']);
const row = z.int().min(1).max(12);
const position = z.int().min(0).max(119);
const role = z.enum(['top', 'bottom', 'value', 'other', 'divisor', 'per', 'total', 'count', 'rest', 'remain', 'left', 'right',
  'result', 'resultTop', 'sign', 'shade', 'second', 'pair', 'free']);

export const fractionTool = z.strictObject({
  kind: z.literal('fraction'), mode: z.enum(['read', 'add', 'subtract', 'compare', 'of']),
  view: partition, top: count, bottom: count, other: count.optional(), divisor: count.optional(),
  rows: row.optional(), total: z.int().min(2).max(1000).optional(), unit: z.string().trim().min(1).max(4).optional(),
  // 从纸上已有的第几份开始读，例如一分米尺上从三到十的那一段。
  offset: z.int().min(1).max(99).optional(),
  positions: z.array(position).min(1).max(100).optional(),
  asks: z.array(role).min(1).max(9).optional(),
});
export const shadeShape = {
  kind: z.literal('shade'), shape: z.enum([...partition.options, 'dots', 'apples', 'smiles', 'sticks', 'triangles', 'tiles', 'mirror']),
  count: z.int().min(2).max(120), rows: row.optional(),
  fixed: z.array(position).min(1).max(48).optional(), colors: z.literal(2).optional(),
};

function fits(shape: Shade['shape'], n: number, rows = 1) {
  if (n < 2 || n % rows) return false;
  switch (shape) {
    case 'semi': return n === 2;
    case 'wave': return n === 9;
    case 'cross': case 'trapezoid': return n === 5;
    case 'wedge': return [2, 4, 8].includes(n);
    case 'triangle': return n <= 8;
    case 'polygon': return n >= 3 && n <= 12;
    case 'circle': return n <= 20;
    case 'clock': return n === 12;
    case 'tiles': case 'mirror': return n % (2 * rows) === 0;
    default: return true;
  }
}

export function shadeProblem(b: Shade, keys: string[]) {
  const { fixed = [], count, colors = 1 } = b;
  if (!fits(b.shape, count, b.rows) || new Set(fixed).size !== fixed.length || fixed.some(p => p >= count))
    return '图形的等份、行数或已给部分不符';
  if (keys.length !== 1) return '涂色按份数核对，位置可以不同';
  const parts = keys[0].split(',');
  if (parts.length !== colors || parts.some(v => !/^[1-9]\d*$/.test(v)) ||
      parts.reduce((n, v) => n + Number(v), 0) + fixed.length > count)
    return '涂色的份数或颜色不符';
}

export function fractionProblem(t: FractionTool, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { mode, view, top, bottom, other, divisor, total, offset = 0, asks } = t;
  if (!fits(view, bottom, t.rows) || top + offset > bottom || offset && mode !== 'read') return '等份与所取的份数不符';
  if (t.positions && (mode !== 'read' || offset || t.positions.length !== top ||
    new Set(t.positions).size !== top || t.positions.some(p => p >= bottom))) return '原图的涂色位置与份数不符';
  if (mode === 'compare' ? !divisor || !other || other > divisor || !fits(view, divisor, t.rows)
    : divisor || (mode === 'add' ? !other || top + other > bottom : mode === 'subtract' ? !other || other > top : other))
    return '第二个分数或运算不符';
  if (mode === 'of' ? !total || total % bottom : total || t.unit) return '总数、每份数或单位不符';
  if (demo[0] !== fractionDemo(t)) return '分数示范与题面不符';
  if ((asks?.length ?? 0) !== blanks.length) return '分数题需说明每格求什么';
  for (const [i, what] of (asks ?? []).entries()) {
    if (what === 'free') continue;
    const v = fractionValue(t, what);
    if (v === undefined || keys[i]?.[0] !== v) return '第' + (i + 1) + '格与分数图或计算结果不符';
    if (blanks[i].kind === 'fraction') {
      const [a, n = 1] = v.split('/').map(Number);
      if (keys[i].some(k => {
        const [b, d = 1] = k.split('/').map(Number);
        return !Number.isSafeInteger(b) || !Number.isSafeInteger(d) || b * n !== a * d;
      })) return '同一分数格的可选写法数值不同';
    }
    if (what === 'shade' || what === 'second' || what === 'pair') {
      const b = blanks[i];
      if (b.kind !== 'shade' || b.count !== (what === 'second' ? divisor : total ?? bottom) ||
          (what === 'pair') !== (b.colors === 2)) return '涂色的整体大小或用色不符';
    }
  }
}
