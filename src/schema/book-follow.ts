/**
 * 把题稿的跟学文字配到教具上。制作、审稿和安装都要先核对触点和手势，
 * 避免某一问加减一步后，下一问念出错位的词。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import { stageFrames } from './book-stage-play.ts';
import { bookPlan } from './book-activity.ts';
import { layoutProblem } from './book-lesson-layout.ts';
import { gridCueCounts } from './book-voice-cues.ts';
import { lessonDrawing } from './book-lesson-steps.ts';
import { pageGuide, pageLayout, pageProblem } from './book-page-steps.ts';

// 仅在一次编译内把已核对的画面交给编排检查。随书画面和方格图不需要推演。
export type FollowLayouts = { page?: ReturnType<typeof pageLayout>; drawing?: ReturnType<typeof lessonDrawing> }[];
export function followProblems(zone: string, script: BookExplanation, plan = bookPlan(zone), layouts?: FollowLayouts): string[] {
  const follow = script.follow;
  if (!follow) return [];
  const starts = plan?.starts;
  const steps = script.methods[0].steps;
  const hits = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  if (!plan || !starts || starts.length !== follow.entries.length || hits.length !== starts.length ||
      starts.some((s, i) => s !== hits[i])) return ['跟学入口与主讲触点不符'];
  for (const [i, entry] of follow.entries.entries()) {
    const start = starts[i];
    const mismatch = '跟学触点或画面不符：' + entry.hit;
    if (entry.hit !== steps[start].hit) return [mismatch];
    if (plan.layout === 'mathLesson') {
      // 随题动作不依赖内置推演。示范只在末帧，逐格揭晓另按本问的格序核对。
      if (entry.kind !== 'lesson' || entry.frames.length < 2 || entry.frames.some((line, j) => {
        const last = j === entry.frames.length - 1;
        return !line.caption || line.phase === 'write' || line.phase === 'submitted' ||
          (line.phase === 'fill') !== last || !!line.demo !== last ||
          (last && !!line.gesture) || (!!line.counts && !line.gesture);
      })) return [entry.hit + ' 的随书教具须先引导，再在末帧展示示范'];
      continue;
    }
    if (plan.layout === 'illustration' && plan.task === 'grid') {
      const counts = gridCueCounts(plan.diagram);
      if (entry.kind !== 'grid' || starts.length !== counts.length ||
          entry.cues.length !== counts[i]) return ['方格图的跟学分句数不符'];
      continue;
    }
    const page = pageLayout(zone, i, plan);
    if (page) {
      if (entry.kind !== 'page') return [mismatch];
      const issue = pageProblem(page, entry);
      if (issue) return [issue];
      if (layouts) layouts[i] = { page };
      continue;
    }
    const drawing = lessonDrawing(zone, start, plan);
    if (!drawing || entry.kind !== 'lesson') return [mismatch];
    const issue = entry.stage ? layoutProblem({ ...drawing, frames: entry.stage.beats.map(b => drawing.frames[b.step]) }, entry) : layoutProblem(drawing, entry);
    if (issue) return [issue];
    if (layouts) layouts[i] = { drawing };
  }
  return [];
}

/** 有稿只按这一代的文字和停留时间播放。缺步、错位时不能退回其他版本的讲词。 */
export function followFrames(zone: string, start: number, follow?: BookFollow) {
  if (!follow) return [];
  const plan = bookPlan(zone);
  if (!plan) return [];
  const entry = follow.entries[plan.starts.indexOf(start)];
  return entry?.kind === 'lesson' && entry.stage ? stageFrames(entry) : [];
}

export { pageGuide as followPage };
