/**
 * 数学跟学的接讲顺序。舞台翻页和老师核对回看位置共用，不根据格数猜有几种讲法。
 * starts 是主讲稿里的触点，既有逐问入口，也有从题图和答格进入同一演示的两种入口。
 */
import { bookPlan } from './book-activity.ts';

/** 同题内的下一张板书。任一答格仍可直接进入它自己的讲法。 */
export function nextGuideStart(zone: string, start: number): number | undefined {
  const plan = bookPlan(zone);
  if (!plan) return;
  const i = plan.starts.indexOf(start);
  if (i < 0) return;
  if (plan.marks?.next) {
    const next = plan.marks.next[i];
    return next == null || next <= i ? undefined : plan.starts[next];
  }
  if (plan.layout === 'mathLesson') {
    const next = plan.sequence.find(n => n > i);
    return next === undefined ? undefined : plan.starts[next];
  }
  return plan.starts[i + 1];
}

/** 同题里先出现的触点未必能走到当前板书，例如从总讲不会接着回放同一空。 */
export function canReviewGuide(zone: string, current: number, prior: number): boolean {
  for (let at = nextGuideStart(zone, prior); at !== undefined && at <= current; at = nextGuideStart(zone, at)) {
    if (at === current) return true;
  }
  return false;
}

/** 示范和末句都结束，才给孩子换问入口或提示讲完。答格单独求助时只看当前一组。 */
export function manualGuideTurn(zone: string, start: number, ready: boolean, continuous: boolean) {
  const next = ready && continuous ? nextGuideStart(zone, start) : undefined;
  return { next, finished: ready && next === undefined };
}
