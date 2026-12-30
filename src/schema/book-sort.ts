/**
 * 随书分类盘的原件卡片和可选的记录方式。题包只给实物、列名及布局，去向由每一步动作决定。
 * 图卡从原页裁取，文字同时供无图时、键盘操作和老师辨认同一件实物。
 */
import * as z from 'zod';
import { PermilleBoxSchema } from './regions.ts';

const name = z.string().trim().min(1).max(8);
const card = z.strictObject({
  name: z.string().trim().min(1).max(16),
  box: PermilleBoxSchema.refine(([l, t, r, b]) => l < r && t < b).optional(),
});
const rule = z.strictObject({
  name,
  bins: z.array(name).min(1).max(10).refine(a => new Set(a).size === a.length),
});
export const SortToolSchema = z.strictObject({
  mode: z.literal('sort'),
  instruction: z.string().min(1).max(55),
  tokens: z.array(card).min(2).max(40),
  rules: z.array(rule).min(1).max(4),
  style: z.enum(['trays', 'dots', 'circle', 'chart', 'boxes']),
  /** 原题按行讲解时，保留书上每一行的件数。 */
  lineSizes: z.array(z.number().int().min(1).max(10)).min(1).max(4).optional(),
  rotate: z.literal(true).optional(),
}).refine(({ tokens, rules, style, rotate, lineSizes }) => {
  const boxes = tokens.flatMap(t => t.box ? [t.box.join(',')] : []);
  if (new Set(boxes).size !== boxes.length || new Set(rules.map(r => r.name)).size !== rules.length) return false;
  if (lineSizes && (style !== 'trays' || lineSizes.reduce((a, b) => a + b, 0) !== tokens.length)) return false;
  if (style === 'trays' || style === 'dots') return rules.every(r => r.bins.length <= 7) && tokens.length <= 30;
  if (rules.length !== 1 || rotate) return false;
  const count = rules[0].bins.length;
  if (style === 'boxes') return count === tokens.length;
  if (style === 'chart') return count > 1 && count <= 6 && tokens.length % count === 0 && tokens.length / count <= 10;
  return count === 1 && tokens.length <= 24;
});
export type SortTool = z.infer<typeof SortToolSchema>;
