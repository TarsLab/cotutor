/** 题号供课页、提问和勋章共用。原图按钮的朗读标签和题号可能不同。 */
import { type CompiledActivity, bookPlan } from './book-activity.ts';

export type DivisionPlan = Extract<CompiledActivity, { layout: 'array' | 'meaning' | 'family' | 'missing' | 'machine' | 'game' }>;

// 题面上的例号与数据里的分块编号无关。合并到单元长页后仍以书上的称呼为准。
export function questionName(zone: string) {
  const plan = bookPlan(zone);
  if (plan?.marks && plan.layout !== 'illustration') return plan.marks.title;
  if (plan?.layout === 'mathLesson' && !/^[0-9]+$/.test(plan.badge)) return plan.badge;
  return plan?.kind === 'column' ? '数学游戏'
    : plan?.kind === 'example' ? '例' + plan.badge : '第' + (plan?.badge ?? zone.slice(-1)) + '题';
}
