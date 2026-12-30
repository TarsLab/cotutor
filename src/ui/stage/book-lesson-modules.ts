/** 随书答卷、内置插图分别按需加载。跟学和回看按主讲起点选择同一份编排。 */
import { bookPlan, type MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { moduleLoader } from './book-module.ts';

export const useIllustration = moduleLoader(() => import('./book-lesson-picture.tsx'));
const useMathPaper = moduleLoader(() => import('./book-instrument-paper.tsx'));

export function usePaperModule(plan?: MathLessonPlan) {
  return useMathPaper(!!plan);
}

// 整册探针逐帧同步量取答卷，须在开始前备齐入口。
export const preloadMathPaper = useMathPaper.preload;

export function lessonEntry(zone: string, start: number, script?: BookFollow) {
  const entry = script?.entries[bookPlan(zone)?.starts.indexOf(start) ?? -1];
  return entry?.kind === 'lesson' ? entry : undefined;
}
