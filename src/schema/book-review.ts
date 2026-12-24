/**
 * 单元练习的公开题面。题号只作定位，示范、作答和交卷按任务及原书格名对应。
 * 操作题存放孩子选的线或卡，排序卡保留原题顺序，不在题面索引里公布正确排法。
 */
import { bookPlan, type CompiledActivity } from './book-activity.ts';

export const reviewTasks = ['facts', 'discs', 'partition', 'order', 'books', 'frame', 'cube', 'reverse', 'balls', 'reflection'] as const;
export type ReviewTask = typeof reviewTasks[number];
export type ReviewQuestion = Extract<CompiledActivity, { layout: 'review' }>;
export const reviewParts = [2, 4, 8] as const;
export const reviewCards = ['54÷9', '8×3', '24−6', '36÷4', '7×7', '63÷9', '9×8'] as const;
export const reviewGroups: Record<ReviewTask, number[]> = {
  facts: [4], discs: [2], partition: reviewParts.map(() => 1), order: [reviewCards.length],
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
