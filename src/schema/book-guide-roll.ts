/**
 * 数学跟学的接讲顺序。舞台翻页和老师核对回看位置共用，不根据格数猜有几种讲法。
 * starts 是主讲稿里的触点，既有逐问入口，也有从题图和答格进入同一演示的两种入口。
 */
import { repeatsFirst } from './book-illustration.ts';
import { bookPlan } from './book-activity.ts';

/** 同题内的下一张板书。任一答格仍可直接进入它自己的讲法。 */
export function nextGuideStart(zone: string, start: number): number | undefined {
  const plan = bookPlan(zone);
  if (!plan) return;
  const i = plan.starts.indexOf(start);
  if (i < 0) return;
  if ('sequence' in plan) {
    // 整表另有逐格讲解。主线外的单格求助讲完即停，避免突然跳去总结规律。
    if (plan.layout === 'study' && !plan.sequence.includes(i)) return;
    // 反查可来自条件、插图或答案处。两问共用同一页时，按所讲的问接续。
    const current = plan.layout === 'word' ? plan.sequence.find(n => plan.fields[n][0] === plan.fields[i][0]) : i;
    if (current === undefined) return;
    const next = plan.sequence.find(n => n > current);
    return next === undefined ? undefined : plan.starts[next];
  }
  // 方格转向、点图都在一段里完整列式。包子图总讲已讲了两问，单问入口则可接着讲。
  if (plan.layout === 'array' || plan.layout === 'dotFacts' || (plan.layout === 'baskets' && !i)) return;
  // 实物分配、第一种装法、两个星期、第一片花瓣都有单独的第一空入口。
  // 第 73、75、77 页的首图是课本已印的例子，虽借用第二组的格子，仍要把两问依次讲完。
  if (!i && (plan.layout === 'share' || plan.layout === 'illustration' && repeatsFirst(plan.task))) return plan.starts[2];
  return plan.starts[i + 1];
}

/** 同题里先出现的触点未必能走到当前板书，例如从总讲不会接着回放同一空。 */
export function canReviewGuide(zone: string, current: number, prior: number): boolean {
  for (let at = nextGuideStart(zone, prior); at !== undefined && at <= current; at = nextGuideStart(zone, at)) {
    if (at === current) return true;
  }
  return false;
}
