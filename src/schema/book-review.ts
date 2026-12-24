/**
 * 单元练习的公开题面。题号只作定位，示范、作答和交卷按任务及原书格名对应。
 * 操作题存放孩子选的线或卡，排序卡保留原题顺序，不在题面索引里公布正确排法。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import { bookPlan, type CompiledActivity } from './book-activity.ts';

export const reviewTasks = ['facts', 'discs', 'partition', 'order', 'books', 'frame', 'cube', 'reverse', 'balls', 'reflection'] as const;
export type ReviewTask = typeof reviewTasks[number];
export type ReviewQuestion = Extract<CompiledActivity, { layout: 'review' }>;
export const reviewGroups: Record<Exclude<ReviewTask, 'partition' | 'order'>, number[]> = {
  facts: [4], discs: [2],
  books: [2, 2], frame: [2], cube: [2], reverse: [2, 2], balls: [2, 2], reflection: [],
};

export function isReview(q?: CompiledActivity): q is ReviewQuestion { return q?.layout === 'review'; }
export function reviewPlan(zone: string) {
  const p = bookPlan(zone);
  if (isReview(p)) return p;
}

// 两步题的中间量也用于对应图示。倒看数字时，乘回的是看错的数，答句要写原数。
export function reversedDividend({ divisor, misread }: { divisor: number; misread: number }) {
  const seen = divisor * misread, original = seen % 10 * 10 + Math.floor(seen / 10);
  return { seen, original, quotient: original / divisor };
}
export function discCount({ layers, sets, extra }: { layers: number[]; sets: number; extra: number }) {
  const each = layers.reduce((a, b) => a + b, 0);
  return { each, total: each * sets + extra };
}
export function cubeStem({ faces, side, price }: { faces: number; side: number; price: number }) {
  return '一个魔方有 ' + faces + ' 个面，每个面上有 ' + side * side + ' 个小正方形，每个魔方售价为 ' + price + ' 元。';
}

// 先尝试竖分，再用横线补足份数。另一种规则分法只供对照，交卷仍按实际连通块判定。
export function rectangles({ rows, cols }: { rows: number; cols: number }, parts: number) {
  const shapes: { across: number; down: number }[] = [];
  for (let across = cols; across >= 1; across--) {
    const down = parts / across;
    if (!(cols % across) && Number.isInteger(down) && !(rows % down)) shapes.push({ across, down });
  }
  return shapes;
}

export function cardRanking(cards: readonly string[], direction: 'ascending' | 'descending') {
  const values: number[] = [];
  for (const card of cards) {
    const expression = parseArithmetic(card);
    if (!expression || values.includes(expression.result)) return;
    values.push(expression.result);
  }
  const order = cards.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  if (direction === 'descending') order.reverse();
  return { order, values };
}
