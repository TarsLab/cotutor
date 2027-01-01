/**
 * 课本跟学与答卷的题干、跟学缺音时的字幕。部分原书题分两行提问，翻回旧行时顶端只留两行共用的题意。
 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { bookPlan } from '../../schema/book-activity.ts';

export function lessonHeading(zone: string) {
  const plan = bookPlan(zone);
  return plan && 'heading' in plan ? plan.heading : undefined;
}

/** 板书上已经有完整的一句时不用再挤一行字幕。旁注和示范可能替换题下短句，仍要保留讲词。 */
export function lessonSubtitle({ caption, speech, views, demo }: Pick<LessonFrame, 'caption' | 'speech' | 'views' | 'demo'>) {
  return !demo && !views?.notes && caption.trim() === speech.trim() ? undefined : speech;
}
