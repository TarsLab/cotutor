/**
 * 算式卡、数表和点图的起手题面。只收书上已有的卡片和预印格，不下发配对、排序或空格答案。
 * 乘法表缺角和整表共用格号，卡片的放置、改数、遮盖和揭开分别保留。
 */
import * as z from 'zod';
import { PermilleBoxSchema } from './regions.ts';

const label = z.string().trim().min(1).max(16);
const cards = z.array(label).min(2).max(10);
const cell = z.int().min(0).max(80);
const layout = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('connect'), left: z.array(label).min(1).max(20), right: z.array(label).min(1).max(10), fill: z.literal(true).optional(),
    pictures: z.array(PermilleBoxSchema).optional(),
  }),
  z.strictObject({ kind: z.literal('dots'), h: z.int().min(1).max(6), w: z.int().min(2).max(17) }),
  z.strictObject({ kind: z.literal('layer'), side: z.int().min(1).max(8) }),
  z.strictObject({ kind: z.literal('order'), cards }),
  z.strictObject({ kind: z.literal('factors'), deck: z.array(z.int().min(1).max(81)).min(2).max(18) }),
  z.strictObject({
    kind: z.literal('table'), form: z.enum(['word', 'times', 'divide']),
    fixed: z.array(z.tuple([cell, z.int().min(1).max(9999)])).max(81),
    size: z.literal(2).optional(), carry: z.literal(true).optional(),
  }),
]);

export const CardsToolSchema = z.strictObject({
  mode: z.literal('cards'), instruction: z.string().trim().min(1).max(55), layout,
}).refine(({ layout: t }) => {
  if (t.kind === 'connect') return !t.pictures || (t.pictures.length === t.left.length && t.pictures.every(([l,y,r,b]) => l < r && y < b));
  if (t.kind !== 'table') return true;
  return (!t.carry || t.form === 'divide') && new Set(t.fixed.map(([i]) => i)).size === t.fixed.length &&
    t.fixed.every(([i, n]) => i < (t.size ?? 9) ** 2 && (t.form === 'times' ? n < 100 :
      t.form === 'divide' ? n >= 11 && n % 10 > 0 && n < 1000 : n >= 1101 && Math.floor(n / 100) % 10 > 0 && n % 100 > 0));
});
export type CardsTool = z.infer<typeof CardsToolSchema>;
