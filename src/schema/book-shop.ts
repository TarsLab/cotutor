/**
 * 两种购物教具共用的题面。价签和小问决定观察入口、算式与答句的位置，页码不参与。
 */
import type { TimesLessonPlan, RelationPlan, AnswerKind } from './book-activity.ts';
import type { ShopSheet } from './book-shop-source.ts';
import { questionShape, validQuestionFields, mappedQuestions } from './book-question-rows.ts';

type TimesShop = 'stationery' | 'paint' | 'food';
type Grid = { groups: string[][]; fields: number[][] };
export const isShopTask = (task: string): task is TimesShop =>
  task === 'stationery' || task === 'paint' || task === 'food';

export function shopping(plan?: TimesLessonPlan | RelationPlan) {
  if (plan?.layout === 'relations') return plan.model.kind === 'shop' ? plan.model : undefined;
  if (plan && (plan.task === 'stationery' || plan.task === 'paint' || plan.task === 'food')) return plan.material;
}

export function shopLayout(m: ShopSheet, raw?: Grid) {
  const shape = questionShape(m.questions, m.intro);
  const p = raw && validQuestionFields(raw, shape) ? raw :
    { fields: shape.fields, groups: shape.sizes.map(n => Array<string>(n).fill('')) };
  const rows = p.groups.map(row => row.map((): AnswerKind => 'digits'));
  const printed: number[] = [];
  for (const { cells, question } of mappedQuestions(p, m.questions)) {
    for (const { group, column, slot, role } of cells) {
      if (role === 'equation' || role === 'question') rows[group][column] = role;
      if (question.kind === 'equivalent' && question.printed) printed.push(slot);
    }
  }
  return { rows, fields: p.fields, printed };
}
