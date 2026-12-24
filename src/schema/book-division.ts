/**
 * 人教二上第 81、82 页的题面与讲稿绑定。原书入口、答卷排法和讲解共用一份题干，
 * 例题先看图再写多处空，游戏换卡后才独立作答。印刷格的标准写法仍从服务端讲稿取。
 */
import { bookPlan, type CompiledActivity } from './book-activity.ts';

export type DivisionPlan = Extract<CompiledActivity, { layout: 'array' | 'meaning' | 'family' | 'missing' | 'machine' | 'game' }>;
export const DIVISION_INPUTS = [24, 48, 16, 40, 36, 18, 45, 27];
export const DIVISION_MISSING: readonly [number, number, boolean][] = [
  [35, 5, true], [42, 6, true], [49, 7, false],
  [40, 8, false], [24, 8, false], [64, 8, true],
];
export function divisionPlan(zone: string): DivisionPlan | undefined {
  const p = bookPlan(zone);
  if (p && (p.layout === 'array' || p.layout === 'meaning' || p.layout === 'family' ||
      p.layout === 'missing' || p.layout === 'machine' || p.layout === 'game')) return p;
}

// 题面上的例号与数据里的分块编号无关。合并到单元长页后仍以书上的称呼为准。
export function questionName(zone: string) {
  const p = bookPlan(zone);
  const plan = p?.layout === 'custom' ? undefined : p;
  if (plan?.layout === 'relations' && plan.model.kind === 'contrast') return '想一想';
  if (plan?.layout === 'relations' && plan.model.kind === 'reflection')
    return plan.model.subject === 'campus' ? '成长小档案' : '自我评价';
  if ((plan?.layout === 'lengthLesson' || plan?.layout === 'campus') && plan.kind === 'column') return plan.method;
  if (plan?.layout === 'sorting') {
    if (plan.task === 'life') return '说一说';
    if (plan.task === 'pairs') return '例3续';
    if (plan.task === 'cards') return '做一做';
    if (plan.task === 'journal') return '成长小档案';
  }
  if ((plan?.layout === 'timesLesson' || plan?.layout === 'sharingLesson' || plan?.layout === 'study' || plan?.layout === 'review' || plan?.layout === 'connections') && plan.kind === 'column') return plan.method;
  if (plan?.badge === '做' || (plan?.layout === 'multiples' && plan.motif === 'recall')) return '做一做';
  return zone === '74-2' || plan?.kind === 'column' ? '数学游戏'
    : plan?.kind === 'example' ? '例' + plan.badge : '第' + (plan?.badge ?? zone.slice(-1)) + '题';
}
