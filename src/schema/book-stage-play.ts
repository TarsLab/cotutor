/** 已验过的逐问编排按题播放。只与本题讲词合并，不查题号或重新计算教具动作。 */
import type { BookFollow } from './book-explanation.ts';
import type { LessonFrame } from './book-lesson-steps.ts';

export type LessonEntry = Extract<BookFollow['entries'][number], { kind: 'lesson' }>;

export function stageFrames({ stage, title, frames }: LessonEntry): LessonFrame[] {
  if (!stage || frames.length !== stage.beats.length) return [];
  const picture = stage.picture as LessonFrame['picture'];
  return stage.beats.map(({ step, action, note, ms }, index) => {
    const line = frames[index], caption = line.caption!, demo = line.demo?.slice();
    const summary = [title, caption, ...(demo ?? [])].join('，') + (note ?? '');
    return { step, phase: line.phase, title, picture,
      ...(stage.views && { views: stage.views }), ...(stage.presentation && { presentation: stage.presentation }),
      ...(stage.instrument && { instrument: stage.instrument }), caption, speech: line.speech, summary,
      action, demo, ms: ms ?? line.ms, ...(line.counts && { counts: line.counts.slice() }) };
  });
}
