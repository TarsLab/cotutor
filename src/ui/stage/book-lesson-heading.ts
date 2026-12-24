/**
 * 课本跟学和答卷共用的题干。部分原书题分两行提问，翻回旧行时顶端只留两行共用的题意。
 */
import { bookPlan } from '../../schema/book-activity.ts';

export function lessonHeading(zone: string) {
  const plan = bookPlan(zone);
  return plan && 'heading' in plan ? plan.heading : undefined;
}
