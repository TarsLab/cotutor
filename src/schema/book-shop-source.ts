/**
 * 两个单元共用的价签和小问契约。题稿只给条件，单价、购买数和预算各有自己的位置。
 * 等价商品挂在已知购买条件上。前文做过的购买另列，避免自拟题重复出题。
 */
import { z } from 'zod';
import { picture } from './book-exercise-material.ts';
import { exerciseLimit } from './book-exercise-slots.ts';

const name = z.string().regex(/^\p{Script=Han}{1,8}$/u);
const unique = (xs: string[]) => new Set(xs).size === xs.length;
const goods = { name, units: z.array(name.max(4)).min(1).max(4).refine(unique) };
const tag = z.strictObject({ ...goods, price: z.int().min(1).max(9), aliases: z.array(name).max(5).optional() });
const item = z.int().nonnegative();
const count = z.int().min(1).max(9);
const purchase = z.strictObject({ item, count });
const budget = z.strictObject({ item, budget: z.int().min(1).max(81) });
const observe = z.boolean().optional();
const work = { observe, form: z.enum(['answer', 'equation']) };
const question = z.discriminatedUnion('kind', [
  purchase.extend({ ...work, kind: z.literal('cost'), buyer: name.optional(), family: name.optional(),
    equivalent: z.strictObject(goods).optional() }),
  budget.extend({ ...work, kind: z.literal('quantity') }),
  z.strictObject({ ...work, kind: z.literal('mix'), items: z.tuple([item, item]) }),
  z.strictObject({ ...work, kind: z.literal('equivalent'), printed: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('pose'), observe, separate: z.boolean().optional(),
    prompt: z.string().trim().min(1).max(80), operation: z.enum(['multiply', 'divide', 'any']),
    example: z.union([purchase, budget]), exclude: z.array(purchase).max(exerciseLimit).optional() }),
]);
const sheet = z.strictObject({
  money: z.array(name.max(4)).min(1).max(5).refine(unique),
  items: z.array(tag).min(1).max(4), intro: z.boolean().optional(),
  questions: z.array(question).min(1).max(exerciseLimit),
});
export type ShopSheet = z.infer<typeof sheet>;
export type ShopQuestion = ShopSheet['questions'][number];
export type FixedPurchase = Exclude<ShopQuestion, { kind: 'pose' }>;

function valid({ items, questions }: ShopSheet) {
  const names = items.map(t => t.name);
  if (!unique(items.map(t => t.name + t.price))) return false;
  const aliases = items.flatMap(t => t.aliases ?? []);
  if (!unique(aliases) || aliases.some(a => names.includes(a))) return false;
  const divides = (i: number, n: number) => !!items[i] && n % items[i].price === 0 && n / items[i].price <= 9;
  let exchange = -1;
  return questions.every((q, index) => {
    switch (q.kind) {
      case 'cost':
        if (q.equivalent) {
          if (q.buyer || q.family) return false;
          if (exchange >= 0 || [...names, ...aliases].includes(q.equivalent.name)) return false;
          exchange = index;
        }
        return !!items[q.item] && !(q.buyer && q.family);
      case 'mix': return q.items[0] !== q.items[1] && q.items.every(i => !!items[i]);
      case 'quantity': return divides(q.item, q.budget);
      case 'equivalent':
        return exchange >= 0 && exchange + 1 === index && (!q.printed || q.form === 'answer');
      case 'pose': {
        const ex = q.example;
        if (index !== questions.length - 1 || !items[ex.item] || q.exclude?.some(p => !items[p.item])) return false;
        return 'budget' in ex
          ? q.operation !== 'multiply' && divides(ex.item, ex.budget) &&
            !questions.some(r => r.kind === 'quantity' && r.item === ex.item && r.budget === ex.budget)
          : q.operation !== 'divide' && !q.exclude?.some(p => p.item === ex.item && p.count === ex.count) &&
            !questions.some(r => r.kind === 'cost' && r.item === ex.item && r.count === ex.count);
      }
    }
  });
}

export const shopModel = sheet.extend({ kind: z.literal('shop') }).refine(valid);
export const shopMaterial = sheet.extend({ pictures: z.array(picture).length(1).optional() })
  .refine(m => valid(m) && !m.questions.some(q => q.kind === 'equivalent' && q.printed));
