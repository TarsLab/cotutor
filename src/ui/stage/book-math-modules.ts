/** 逐问数学的两组画法有共用组件。跟学和答卷各取自己的入口，其他布局无需加载这两组。 */
import { bookPlan } from '../../schema/book-activity.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import type { DrawingProgram } from '../../schema/math-drawing-program.ts';
import type { MathDrawings } from '../../schema/math-drawing.ts';
import { moduleLoader } from './book-module.ts';

// 第一版画法只补程序，更早的旧课还需补图元。两份快照均不参与新版课本的加载。
export const useLegacyPrograms = moduleLoader(async () =>
  (await import('../../../assets/math-program-v2.json', { with: { type: 'json' } })).default as Record<string, DrawingProgram>);
export const useLegacyDrawings = moduleLoader(async () =>
  (await import('../../../assets/math-v1.json', { with: { type: 'json' } })).default as unknown as MathDrawings);
export const useMathPicture = moduleLoader(() => import('./book-math-lesson-picture.tsx'));
export const useMathPaper = moduleLoader(() => import('./book-math-lesson-paper.tsx'));

// 旧课回看保留原来的推演规则。前面一问可能留在板书上，也要按本次题稿决定是否需要兼容代码。
export const useLegacyLesson = moduleLoader(() => import('./book-lesson-legacy.ts'));

export function lessonEntry(zone: string, start: number, script?: BookFollow) {
  const entry = script?.entries[bookPlan(zone)?.starts.indexOf(start) ?? -1];
  return entry?.kind === 'lesson' ? entry : undefined;
}

export function needsLegacyLesson({ zone, start, script, past }: {
  zone: string; start: number; script?: BookFollow; past?: number[];
}) {
  return !lessonEntry(zone, start, script)?.stage || !!past?.some(at => !lessonEntry(zone, at, script)?.stage);
}
