/**
 * 随书稿提供数量关系与两问应用题的完整条件，供画面和批改共用。
 * 单位表第一项用于印刷，其余只表示同一物品的其他合法量词。
 */
import { shopModel } from './book-shop-source.ts';
import { z } from 'zod';
import { parseArithmetic } from './book-arithmetic.ts';
import { picture } from './book-exercise-material.ts';
import { comparePacks } from './book-relations.ts';

const name = z.string().trim().min(1).max(8).regex(/^[^\r\n]+$/);
const unit = z.string().max(4).regex(/^\p{Script=Han}+$/u);
const units = z.array(unit).min(1).max(4).refine(words => new Set(words).size === words.length);
const count = z.int().min(1).max(9);
const quantity = z.int().min(1).max(99);
const divide = { total: quantity, parts: count };
const grouped = { each: count, groups: count };
const article = { item: name, unit, groupUnit: unit };
const thought = z.string().trim().min(1).max(13).regex(/^[^\r\n]+$/);
const row = z.strictObject({ label: z.string().trim().min(1).max(36).regex(/^[^\r\n]+$/), y: z.number().gt(0).lt(1000), thought });
const price = { kind: z.literal('divide'), item: name, ...divide, units };

const current = z.union([
  z.strictObject({ kind: z.literal('compare'), packs: z.array(z.tuple([count, quantity])).min(2).max(3),
    buy: count.optional(), item: name, units }),
  z.strictObject({ kind: z.literal('ask'), item: name, unit, total: quantity, count, more: count, buyer: name }),
  shopModel,
  z.strictObject({ ...price, mode: z.literal('price') }),
  z.strictObject({ ...price, mode: z.literal('share'), group: unit, groupUnits: units }),
  z.strictObject({ kind: z.literal('rules'), expressions: z.array(z.string().max(5)).length(6),
    examples: z.tuple([count.min(2), count.min(2)]) }),
  z.strictObject({ kind: z.literal('family'), ...grouped, ...article, picture }),
  z.strictObject({ kind: z.literal('split'), ...divide, token: name, units, picture }),
  z.strictObject({ kind: z.literal('reflection'), subject: z.enum(['campus', 'body']).optional(),
    title: name, opening: thought, rows: z.array(row).min(1).max(11)
      .refine(rows => rows.every(({ y }, i) => !i || y - rows[i - 1].y >= 25)) }),
  z.strictObject({ kind: z.literal('contrast'), item: name, unit, ...divide }),
  z.strictObject({ kind: z.literal('brushes'), ...article, ...grouped }),
  z.strictObject({ kind: z.literal('draw'), rows: count.min(2), cols: count.min(2) }),
]);
export type RelationModel = z.infer<typeof current>;

function valid(m: RelationModel) {
  const divisible = (n: number, d: number) => n % d === 0 && n / d <= 9;
  switch (m.kind) {
    case 'compare': {
      const { totals, best } = comparePacks(m.packs, m.buy);
      return new Set(m.packs.map(([n]) => n)).size === totals.length &&
        m.packs.every(([n, price]) => m.buy ? m.buy % n === 0 && price * m.buy / n <= 99 : divisible(price, n)) &&
        totals.lastIndexOf(totals[best]) === best;
    }
    case 'contrast': case 'divide': case 'split': return divisible(m.total, m.parts);
    case 'family': return m.each !== m.groups;
    case 'ask': return divisible(m.total, m.count) && m.more > 1;
    case 'rules': return m.examples[0] !== m.examples[1] && m.expressions.every((s, i) => {
      const expr = parseArithmetic(s);
      return expr?.op === '÷' && expr.b === (i % 2 ? 1 : expr.a);
    });
    default: return true;
  }
}

export const relationModel = current.refine(valid, '数量关系与所求不符，或超出表内乘除范围');

export const wordMaterial = z.strictObject({
  item: name, units, target: name, targetUnit: unit, container: unit.optional(),
  icon: z.enum(['pencil', 'flower', 'caterpillar', 'dot']), labels: z.tuple([thought, thought]),
});
