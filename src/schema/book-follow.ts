/** 舞台与老师上下文共用跟学播放入口。只把这一代的编排与本题讲词合并。 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import { stageFrames } from './book-stage-play.ts';
import { bookPlan } from './book-activity.ts';
import { pageGuide } from './book-page-steps.ts';

export function followProblems(zone: string, script: BookExplanation, plan = bookPlan(zone)): string[] {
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
    if (entry.kind === 'lesson' && entry.frames.some(f => !f.caption || f.phase === 'write' ||
        f.phase === 'submitted' || (f.counts && !f.gesture))) return [mismatch];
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
