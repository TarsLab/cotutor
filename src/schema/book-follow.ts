/**
 * 把题稿的跟学文字配到教具上。制作、审稿和安装都要先核对触点和手势，
 * 避免某一问加减一步后，下一问念出错位的词。家庭服务在旧包缺稿时按课补齐。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import { stageFrames } from './book-stage-play.ts';
import { bookPlan } from './book-activity.ts';
import { layoutProblem, renderLayout } from './book-lesson-layout.ts';
import { gridCues, gridCueCounts } from './book-grid-voice.ts';
import { lessonDrawing, lessonFrames } from './book-lesson-steps.ts';
import { pageGuide, pageLayout, pageProblem, pageTool } from './book-page-steps.ts';
import { SQUARES_ZONE } from './book-squares.ts';

type Entry = BookFollow['entries'][number];

// 旧包开课和导出兼容稿共用同一个转换。新题的讲词始终以题稿为准。
export function initialFollow(zone: string, script: BookExplanation): BookFollow {
  const entries = bookPlan(zone)!.starts.map((start, i): Entry => {
    const hit = script.methods[0].steps[start].hit!;
    if (zone === SQUARES_ZONE && pageTool(zone) === 'grid') return { kind: 'grid', hit, cues: [...gridCues[i]] };
    const page = pageGuide(zone, start);
    if (page) return { kind: 'page', hit, frames: page.frames.flatMap(f =>
      'speech' in f ? [{ phase: f.phase, speech: f.speech, ms: f.ms }] : []) };
    const frames = lessonFrames(zone, start);
    if (!frames.length) throw new Error(zone + ' 没有旧版讲词，请直接编写跟学稿');
    return { kind: 'lesson', hit, title: frames[0].title,
      frames: frames.map(({ phase, action, caption, speech, counts, demo, ms }) => ({
        phase, ...(action && { gesture: action.gesture }), caption, speech,
        ...(counts && { counts }), ...(demo && { demo }), ms,
      })) };
  });
  return { v: 1, entries };
}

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
      continue;
    }
    const drawing = lessonDrawing(zone, start, plan);
    if (!drawing || entry.kind !== 'lesson') return [mismatch];
    const issue = entry.stage ? layoutProblem({ ...drawing, frames: entry.stage.beats.map(b => drawing.frames[b.step]) }, entry) : layoutProblem(drawing, entry);
    if (issue) return [issue];
  }
  return [];
}

/** 有稿只按这一代的文字和停留时间播放。缺步、错位时不能退回其他版本的讲词。 */
export function followFrames(zone: string, start: number, follow?: BookFollow) {
  if (!follow) return lessonFrames(zone, start);
  const plan = bookPlan(zone);
  if (!plan) return [];
  const entry = follow.entries[plan.starts.indexOf(start)];
  if (entry?.kind !== 'lesson') return [];
  if (entry.stage) return stageFrames(entry, follow.drawings);
  const drawing = lessonDrawing(zone, start, plan);
  return drawing ? renderLayout(drawing, entry) : [];
}

export { pageGuide as followPage };
