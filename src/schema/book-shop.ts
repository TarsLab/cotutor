/**
 * 两种购物教具共用的题面。价签和小问决定观察入口、算式与答句的位置，页码不参与。
 * 旧稿只列整题的购买条件，读入时还原成同一组小问，后续不再按题型名猜问法。
 */
import type { AnswerKind, RelationPlan, TimesLessonPlan } from './book-activity.ts';
import type { RelationModel } from './book-relations.ts';
import type { TimesMaterial } from './book-times-source.ts';
import type { FixedPurchase, ShopQuestion, ShopSheet } from './book-shop-source.ts';
import type { Demonstration } from './book-exercise-material.ts';
import { mappedQuestions, questionEntries, questionShape, validQuestionFields } from './book-question-rows.ts';

const moneyUnits = ['元', '块钱', '块'];
type TimesShop = 'stationery' | 'paint' | 'food';
type Shop = Extract<RelationModel, { kind: 'shop' }>;
type Grid = { groups: string[][]; fields: number[][] };
export const isShopTask = (task: string): task is TimesShop =>
  task === 'stationery' || task === 'paint' || task === 'food';

export function timesShop(m: TimesMaterial[TimesShop]): ShopSheet {
  if ('questions' in m) return m;
  const items = m.items.map(([name, price, unit], i) =>
    ({ name, price, units: [unit], aliases: 'aliases' in m ? m.aliases[i] : undefined }));
  const money = 'units' in m ? m.units[0] : moneyUnits;
  const buy = { item: m.buy[0], count: m.buy[1] };
  const example = { item: m.example[0], count: m.example[1] };
  const prompt = '再提一个用乘法解决的问题并解答。';
  if (!('student' in m)) return { items, money, questions: [
    { kind: 'pose', prompt, operation: 'multiply', example, exclude: [buy], separate: true },
  ] };
  if ('mix' in m) return { items, money, intro: true, questions: [
    { kind: 'mix', items: m.mix, form: 'equation' },
    { kind: 'cost', ...buy, family: m.student, form: 'equation' },
    { kind: 'pose', prompt: '再提一个数学问题并解答。', operation: 'any', example },
  ] };
  return { items, money, questions: [
    { kind: 'cost', ...buy, buyer: m.student, observe: true, form: 'equation' },
    { kind: 'pose', prompt, operation: 'multiply', example },
  ] };
}

export function relationShop(m: Shop): ShopSheet {
  if ('questions' in m) return m;
  const items = m.items.map(([name, price]) => ({ name, price, units: m.units[name] }));
  const first = { kind: 'cost', item: 0, count: m.first, form: 'equation' } as const;
  return m.equivalent ? { items, money: moneyUnits, intro: true, questions: [
    { ...first, observe: true },
    { kind: 'cost', item: 1, count: m.second, equivalent: { name: m.equivalent, units: m.units[m.equivalent] }, form: 'equation', observe: true },
    { kind: 'equivalent', form: 'answer', printed: true, observe: true },
    { kind: 'pose', prompt: '再提一个用乘法解决的问题。', operation: 'multiply', example: { item: 2, count: m.example }, observe: true },
  ] } : { items, money: moneyUnits, questions: [
    first, { kind: 'quantity', item: 1, budget: m.second, form: 'equation' },
    { kind: 'pose', prompt: '再提一个用除法解决的问题。', operation: 'divide', example: { item: 2, budget: m.example } },
  ] };
}

export function shopping(plan?: TimesLessonPlan | RelationPlan) {
  if (plan?.layout === 'relations') return plan.model.kind === 'shop' ? relationShop(plan.model) : undefined;
  if (plan && (plan.task === 'stationery' || plan.task === 'paint' || plan.task === 'food')) return timesShop(plan.material);
}

// 等价商品与同价的一组物品属于原题同一问，单独留格，沿用前一问的编号。
export function shopNumber(m: ShopSheet, index: number) {
  return index + 1 - Number(m.questions.slice(0, index + 1).some(q => q.kind === 'equivalent'));
}

export function shopField(plan: TimesLessonPlan | RelationPlan | undefined, slot: number) {
  const m = shopping(plan);
  if (!plan || !m) return;
  for (const { cells, index } of mappedQuestions(plan, m.questions)) {
    const cell = cells.find(c => c.slot === slot);
    if (cell) return { index: shopNumber(m, index) - 1, role: cell.role };
  }
}

export function shopLocation(plan: TimesLessonPlan | RelationPlan | undefined, slot: number) {
  const cell = shopField(plan, slot);
  if (cell) return '第' + (cell.index + 1) + '问的' +
    (cell.role === 'question' ? '问题' : cell.role === 'equation' ? '算式' : '答句中');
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

export function exchangeCost(m: ShopSheet) {
  return m.questions.find((q): q is Extract<ShopQuestion, { kind: 'cost' }> => q.kind === 'cost' && !!q.equivalent);
}

function exampleWork(q: ShopQuestion): FixedPurchase {
  if (q.kind !== 'pose') return q;
  const ex = q.example;
  return 'budget' in ex ? { kind: 'quantity', ...ex, form: 'equation' } : { kind: 'cost', ...ex, form: 'equation' };
}

type Step = { phase: 'intro' } | { phase: 'observe' | 'ask' | 'solve'; question: ShopQuestion };
export function shopEntries(m: ShopSheet) {
  const entries: Step[] = questionEntries(m.questions);
  if (m.intro) entries.unshift({ phase: 'intro' });
  return entries;
}

export function shopGroups(m: ShopSheet, question: ShopQuestion) {
  const q = exampleWork(question);
  const work = q.kind === 'equivalent' ? exchangeCost(m)! : q;
  const selected = (work.kind === 'mix' ? work.items : [work.item]).map(i => m.items[i]);
  const count = work.kind === 'cost' ? work.count : work.kind === 'quantity' ? work.budget / selected[0].price : 1;
  return { work, selected, count };
}

export function shopDemoLines(step: Step, layout: 'timesLesson' | 'relations') {
  if (step.phase !== 'solve') return 1;
  const q = step.question;
  if (q.kind === 'pose') return q.separate ? 1 : 2;
  return layout === 'relations' && (q.kind === 'cost' || q.kind === 'equivalent') ? 2 : 1;
}

export function shopWork(m: ShopSheet, question: ShopQuestion) {
  const { work, selected, count } = shopGroups(m, question);
  const [{ price, units }] = selected;
  const [left, op, right, value] = work.kind === 'mix' ? [price, '+', selected[1].price, price + selected[1].price] as const
    : work.kind === 'quantity' ? [work.budget, '÷', price, count] as const : [price, '×', count, price * count] as const;
  return { selected, count, left, op, right, value, expression: left + op + right + '=' + value,
    units: work.kind === 'quantity' ? units : m.money };
}

/** 跟学只核对示范，开放题的可接受问法另按全部条件判定。 */
export function shopDemos(m: ShopSheet, layout: 'timesLesson' | 'relations'): Demonstration[] {
  return shopEntries(m).map(step => {
    if (step.phase === 'intro') return [null];
    const q = step.question, { selected, count, expression, value, units } = shopWork(m, q);
    if (step.phase === 'observe') return [q.kind === 'equivalent' ? [count] : selected.map(t => t.price)];
    const equation = expression + '（' + units[0] + '）';
    if (q.kind === 'pose') {
      const example = { numbers: ['budget' in q.example ? q.example.budget : count], terms: [selected[0].name] };
      if (step.phase === 'ask') return [example];
      return q.separate ? [equation] : [example, equation];
    }
    return shopDemoLines(step, layout) === 2 ? [equation, [value]] : [equation];
  });
}
