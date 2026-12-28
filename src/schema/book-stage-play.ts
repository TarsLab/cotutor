/** 已验过的逐问编排按题播放。只与本题讲词合并，不查题号或重新计算教具动作。 */
import type { BookFollow } from './book-explanation.ts';
import type { LessonEntry } from './book-lesson-layout.ts';
import type { LessonFrame } from './book-lesson-steps.ts';

export function stageFrames({ stage, title, frames }: LessonEntry, drawings?: BookFollow['drawings']): LessonFrame[] {
  if (!stage || frames.length !== stage.beats.length) return [];
  const picture = stage.picture as LessonFrame['picture'];
  // 同一题的其他小问仍可能使用同名旧画法。
  const drawing = picture.kind === 'mathLesson' && !picture.instrument && drawings?.[picture.tool.kind];
  return stage.beats.map(({ step, action, note, ms }, index) => {
    const line = frames[index], caption = line.caption!, demo = line.demo?.slice();
    const summary = [title, caption, ...(demo ?? [])].join('，') + (note ?? '');
    return { step, phase: line.phase, title, picture, ...(drawing && { drawing }),
      ...(stage.instrument && { instrument: stage.instrument }), caption, speech: line.speech, summary,
      action, demo, ms: ms ?? line.ms, ...(line.counts && { counts: line.counts.slice() }) };
  });
}
