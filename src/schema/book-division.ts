/**
 * 用口诀求商的题面与讲稿绑定。原书入口、答卷排法和讲解共用一份题干，
 * 例题先看图再写多处空，游戏换卡后才独立作答。算式按题稿的已知数生成。
 */
import { type CompiledActivity, bookPlan } from './book-activity.ts';

export type DivisionPlan = Extract<CompiledActivity, { layout: 'array' | 'meaning' | 'family' | 'missing' | 'machine' | 'game' }>;

export function isDivision(p: CompiledActivity): p is DivisionPlan {
  return p.layout === 'array' || p.layout === 'meaning' || p.layout === 'family' ||
    p.layout === 'missing' || p.layout === 'machine' || p.layout === 'game';
}

export function divisionPlan(zone: string): DivisionPlan | undefined {
  const p = bookPlan(zone);
  if (p && isDivision(p)) return p;
}

// 题面上的例号与数据里的分块编号无关。合并到单元长页后仍以书上的称呼为准。
export function questionName(zone: string) {
  const plan = bookPlan(zone);
  if (plan?.layout === 'mathLesson' && !/^[0-9]+$/.test(plan.badge)) return plan.badge;
  if (plan?.layout === 'explore' && (plan.kind === 'table' || plan.kind === 'column' || !/^\d+$/.test(plan.badge))) return plan.badge;
  if (plan?.layout === 'relations' && plan.model.kind === 'contrast') return '想一想';
  if (plan?.layout === 'relations' && plan.model.kind === 'reflection')
    return plan.model.title;
  if ((plan?.layout === 'lengthLesson' || plan?.layout === 'campus') && plan.kind === 'column') return plan.method;
  if (plan?.layout === 'sorting' && 'title' in plan.material) return plan.material.title;
  if ((plan?.layout === 'timesLesson' || plan?.layout === 'sharingLesson' || plan?.layout === 'study' || plan?.layout === 'review' || plan?.layout === 'connections') && plan.kind === 'column') return plan.method;
  if (plan?.badge === '做' || (plan?.layout === 'multiples' && plan.motif === 'recall')) return '做一做';
  return plan?.kind === 'column' ? '数学游戏'
    : plan?.kind === 'example' ? '例' + plan.badge : '第' + (plan?.badge ?? zone.slice(-1)) + '题';
}
