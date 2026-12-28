/**
 * 用口诀求商的题面与讲稿绑定。原书入口、答卷排法和讲解共用一份题干，
 * 例题先看图再写多处空，游戏换卡后才独立作答。算式按题稿的已知数生成。
 */
import { product, quotient } from './book-lesson-story.ts';
import { bookPlan, type CompiledActivity } from './book-activity.ts';

export type DivisionPlan = Extract<CompiledActivity, { layout: 'array' | 'meaning' | 'family' | 'missing' | 'machine' | 'game' }>;
export function missingTerm(equation: string) {
  const gap = equation.includes('×');
  const [a, b] = equation.match(/\d+/g)!.map(Number);
  return gap ? { total: b, each: a, gap } : { total: a, each: b, gap };
}

// 一份答卷按机器逐列写入。每列的起点取决于前面已出现的输入数。
type MachinePlan = Extract<DivisionPlan, { layout: 'machine' }>;
export function machineColumns({ machines }: MachinePlan) {
  let index = 0;
  return machines.map(({ divisor, inputs }, i) => ({
    divisor, terms: inputs.map(total => ({ total, each: divisor, first: i === 0, index: index++ })),
  }));
}

export function machineTerms(plan: MachinePlan) {
  return machineColumns(plan).flatMap(column => column.terms);
}

export function cardLines(a: number, b: number) {
  return [product(a, b), product(b, a), quotient(a * b, a), quotient(a * b, b)];
}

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
  const p = bookPlan(zone);
  const plan = p?.layout === 'custom' ? undefined : p;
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
