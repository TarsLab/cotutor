/**
 * 独立答卷的教师位置表。cells 与答卷合写后各格同序，按本题格名定位。
 * read 和 position 只给转写，note、mark 和 summary 只在老师提问时用。
 * 位置表没有页号、任意笔迹键、判据或脚本，所有下标只允许选本题内的材料。
 */
import { z } from 'zod';
import { isBookCellName } from './regions.ts';
import { mathLine } from './book-lesson-field-source.ts';

const index = z.int().min(0).max(159);
const label = mathLine(160);
const labels = z.array(label).min(1).max(160);
// 选择一项、打勾、连接两个点或圈选刻度。文字由制稿工具随材料生成，家庭只解码原笔。
const mark = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(['choice', 'pair', 'point']), options: labels }),
  z.strictObject({ kind: z.literal('check'), yes: label, no: label.optional() }),
  z.strictObject({ kind: z.literal('span'), ticks: z.array(z.int().min(0).max(12)).min(2).max(13) }),
  z.strictObject({ kind: z.literal('oral'), as: z.enum(['question', 'statement', 'phrase']) }),
]);
const cell = z.strictObject({
  cell: z.string().refine(isBookCellName), read: label,
  position: label.optional(), suffix: label.optional(), note: mathLine(480).optional(), field: label.optional(),
  mark: mark.optional(), from: index.optional(), empty: label.optional(), extras: index.optional(),
  layout: z.strictObject({ total: z.int().min(1).max(1000), parts: z.int().min(1).max(160),
    label, unit: mathLine(16) }).optional(),
});
const summary = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('paths'), names: labels, verb: label, empty: label }),
  z.strictObject({ kind: z.literal('list'), prefix: label.optional(), suffix: label.optional(), empty: label.optional(),
    separator: z.enum(['、', '，']), order: z.array(index).min(1).max(160).optional() }),
  z.strictObject({ kind: z.literal('routes'), places: labels, positions: labels }),
  z.strictObject({ kind: z.literal('cards'), cards: labels }),
  z.strictObject({ kind: z.literal('cuts'), rows: z.int().min(1).max(1000), cols: z.int().min(1).max(1000) }),
]);
export const IndependentHintsSchema = z.strictObject({
  cells: z.array(cell).min(1).max(160), summary: summary.optional(),
  // 写卷与跟学可用不同例子，独立数据和示范各自按自己的先后次序排列。
  skipHistory: z.array(z.int().min(0).max(4096)).max(512).optional(),
  topic: label.optional(), focus: z.array(label).max(512).optional(),
  writing: z.strictObject({ write: label, submitted: label }).optional(),
  // 一轮中同一动作只给老师说一次。课本只能指定本题已有的原笔通道。
  events: z.strictObject({
    note: label.optional(), work: label.optional(), question: label.optional(), answer: label.optional(),
  }).optional(),
  direction: label.optional(), early: z.literal(true).optional(),
}).refine(({ cells, summary }) => new Set(cells.map(c => c.cell)).size === cells.length &&
  cells.every(c => (c.from === undefined || c.from < cells.length && !!c.mark) &&
    (c.extras === undefined ? !c.layout : c.extras < cells.length)) &&
  (summary?.kind !== 'list' || !summary.order || new Set(summary.order).size === summary.order.length &&
    summary.order.every(i => i < cells.length)), '教师定位只能引用本题答格')
  .refine(hints => JSON.stringify(hints).length <= 65536, '教师位置表过大');
export type IndependentHints = z.infer<typeof IndependentHintsSchema>;
