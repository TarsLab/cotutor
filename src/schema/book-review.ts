/**
 * 单元练习的公开题面。题号只作定位，示范、作答和交卷按任务及原书格名对应。
 * 操作题存放孩子选的线或卡，排序卡保留原题顺序，不在题面索引里公布正确排法。
 */
import { type CompiledActivity, bookPlan } from './book-activity.ts';

export const reviewTasks = ['facts', 'discs', 'partition', 'order', 'books', 'frame', 'cube', 'reverse', 'balls', 'reflection'] as const;
export type ReviewQuestion = Extract<CompiledActivity, { layout: 'review' }>;

export function isReview(q?: CompiledActivity): q is ReviewQuestion { return q?.layout === 'review'; }
export function reviewPlan(zone: string) {
  const p = bookPlan(zone);
  if (isReview(p)) return p;
}
