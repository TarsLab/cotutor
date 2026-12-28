/**
 * 同一组新价签用乘法和数量关系两种教具讲。固定格与材料换序，再拆开自拟问题的示范。
 * 原图换价题特意把原书格排在第一组，检验印刷位置和讲解位置能否独立变化。
 */
import type { RelationPlan, TimesLessonPlan } from '../src/schema/book-activity.ts';
import type { ShopSheet } from '../src/schema/book-shop-source.ts';

const money = ['元', '圆'];
const items = [
  { name: '彩纸', price: 3, units: ['包', '袋'] }, { name: '贴纸', price: 4, units: ['包'] },
];
function sheet(page: number, groups: string[][], fields: number[][]) {
  const starts = fields.map((_, i) => i);
  return { page, groups, fields, starts, sequence: starts, heading: '美术角购物', badge: '一',
    method: '看图', kind: 'problem' as const, pencil: 400 };
}
const combo: ShopSheet = {
  items, money, questions: [
    { kind: 'quantity', item: 0, budget: 18, form: 'equation', observe: true },
    { kind: 'mix', items: [1, 0], form: 'answer' },
    { kind: 'cost', item: 1, count: 3, form: 'equation' },
  ],
};
const swapped = sheet(155, [['总价答', '总价式'], ['包数答', '包数式'], ['两种合计']], [[], [3, 2], [4], [1, 0]]);
export const prices = {
  ...swapped, layout: 'relations', model: { kind: 'shop', ...combo }, extra: true,
} satisfies RelationPlan;
export const cards = {
  ...swapped, page: 156, layout: 'timesLesson', task: 'stationery', material: combo, extra: true,
} satisfies TimesLessonPlan;

export const exchange = {
  ...sheet(157, [['礼盒价'], ['贴纸价'], ['提问', '答数']], [[], [1], [], [0], [], [2], [3]]),
  layout: 'relations',
  model: {
    kind: 'shop', items, money, intro: true,
    questions: [
      { kind: 'cost', item: 1, count: 2, equivalent: { name: '礼盒', units: ['盒'] }, form: 'answer' },
      { kind: 'equivalent', printed: true, form: 'answer', observe: true },
      { kind: 'pose', operation: 'multiply', prompt: '再提一道乘法题。', example: { item: 0, count: 3 }, observe: true, separate: true },
    ],
  },
} satisfies RelationPlan;
export const alone = {
  ...sheet(158, [['问', '答']], [[0, 1]]), layout: 'timesLesson', task: 'food', extra: true,
  material: { items, money, questions: [
    { kind: 'pose', operation: 'divide', prompt: '你能提出一个除法问题吗？', example: { item: 0, budget: 12 } },
  ] },
} satisfies TimesLessonPlan;

export const store = {
  ...sheet(159, [['包数'], ['问', '答']], [[0], [1, 2]]), layout: 'relations', extra: true,
  model: {
    kind: 'shop', items, money,
    questions: [
      { kind: 'quantity', item: 0, budget: 18, form: 'answer' },
      { kind: 'pose', operation: 'any', prompt: '还能怎样买？', example: { item: 1, count: 2 } },
    ],
  },
} satisfies RelationPlan;

// 铅笔和钢笔同用「支」，只有铅笔接受「枝」。两套文具题共用价签，分别核对数量和换价。
type Shop = ShopSheet & { kind: 'shop' };
export const shop: Shop = {
  kind: 'shop', money: ['元', '块钱', '块'],
  items: [{ name: '钢笔', price: 6, units: ['支'] }, { name: '铅笔', price: 3, units: ['支', '枝'] },
    { name: '练习本', price: 4, units: ['本'] }],
  questions: [
    { kind: 'cost', item: 0, count: 3, form: 'equation' },
    { kind: 'quantity', item: 1, budget: 24, form: 'equation' },
    { kind: 'pose', prompt: '再提一个用除法解决的问题。', operation: 'divide', example: { item: 2, budget: 24 } },
  ],
};
export const samePrice: Shop = {
  ...shop, intro: true, questions: [
    { kind: 'cost', item: 0, count: 3, form: 'equation', observe: true },
    { kind: 'cost', item: 1, count: 2, form: 'equation', observe: true, equivalent: { name: '书包', units: ['只'] } },
    { kind: 'equivalent', form: 'answer', printed: true, observe: true },
    { kind: 'pose', prompt: '再提一个用乘法解决的问题。', operation: 'multiply', example: { item: 2, count: 6 }, observe: true },
  ],
};
