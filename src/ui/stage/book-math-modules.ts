/** 逐问数学的两组画法有共用组件。跟学和答卷各取自己的入口，其他布局无需加载这两组。 */
import { bookPlan } from '../../schema/book-activity.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { moduleLoader } from './book-module.ts';

export const useMathPicture = moduleLoader(() => import('./book-math-lesson-picture.tsx'));
export const useMathPaper = moduleLoader(() => import('./book-math-lesson-paper.tsx'));

export function lessonEntry(zone: string, start: number, script?: BookFollow) {
  const entry = script?.entries[bookPlan(zone)?.starts.indexOf(start) ?? -1];
  return entry?.kind === 'lesson' ? entry : undefined;
}
