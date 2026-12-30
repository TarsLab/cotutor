/** 布局回归从题意推算每一帧，教具引用取自编排。舞台只消费已装订的编排。 */
import type { LessonFrame } from '../src/schema/book-lesson-steps.ts';
import { layoutProblem, type LessonEntry, type LessonLayout } from '../src/schema/book-lesson-layout.ts';

export function renderLayout(plan: LessonLayout, entry: LessonEntry): LessonFrame[] {
  if (layoutProblem(plan, entry)) return [];
  const { title, frames: lines } = entry;
  const { frames } = plan;
  if (frames.length !== lines.length) return [];
  const picture = plan.pictureFor?.(lines) ?? plan.picture;
  return frames.map(({ phase, actionFor, action: gesture, note }, step) => {
    const action = actionFor ? actionFor(lines.at(-1)?.demo ?? []) : gesture;
    const line = lines[step], caption = line.caption!, demo = line.demo?.slice();
    const summary = [title, caption, ...(demo ?? [])].join('，') + (note ?? '');
    return { step, phase, title, picture, ...(entry.stage?.instrument && { instrument: entry.stage.instrument }), caption, speech: line.speech, summary, action, demo,
      ms: line.ms ?? (action ? 0 : demo ? 1500 : 950), ...(line.counts && { counts: line.counts.slice() }) };
  });
}
