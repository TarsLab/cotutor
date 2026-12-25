/**
 * 给整册回看测试和手势探针按布局补一份临时稿。每句标出入口和帧号，方便发现错位。
 * 新增题号只有题面与新稿，没有旧包文字可供测试借用。
 */
import type { BookFollow } from '../src/schema/book-explanation.ts';
import { gridDiagram } from '../src/schema/book-illustration.ts';
import { gridCueCounts } from '../src/schema/book-grid-voice.ts';
import { bookPlan, type CompiledActivity } from '../src/schema/book-activity.ts';
import { lessonDrawing, lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { pageLayout, pageTool } from '../src/schema/book-page-steps.ts';

// 这类手势按示范文字找选项。用题面上能点到的字覆盖各个位置，手势探针不推断正确答案。
function touchExample(p: CompiledActivity, i: number) {
  if (p.layout !== 'lengthLesson') return;
  if (p.task === 'board') return [p.material.questions.at(-1)!.options.at(-1)!];
  if (p.task === 'tools') return [p.material.tools[i - 1]];
}

export function drawingFollow(zone: string, hits: string[], examples?: string[][]): BookFollow {
  const activity = bookPlan(zone)!, { starts } = activity;
  if (starts.length !== hits.length) throw Error(zone + ' 测试稿入口数不符');
  const entries = starts.map((start, i): BookFollow['entries'][number] => {
    const hit = hits[i], title = '第' + (i + 1) + '问';
    if (pageTool(zone) === 'grid') return { kind: 'grid', hit,
      cues: Array.from({ length: gridCueCounts(gridDiagram(zone)!)[i] }, (_, n) => title + '数到' + (n + 1)) };
    const page = pageLayout(zone, i);
    if (page) return { kind: 'page', hit, frames: page.frames.flatMap((f, j) =>
      'direction' in f ? [] : [{ phase: f.phase, speech: title + '第' + (j + 1) + '步', ms: 1000 }]) };
    const plan = lessonDrawing(zone, start);
    if (!plan) throw Error(zone + '/' + start + ' 缺少跟学布局');
    const example = examples?.[i] ?? (plan.frames.some(frame => frame.actionFor) ? touchExample(activity, i) : undefined);
    return { kind: 'lesson', hit, title, frames: plan.frames.map(({ phase, action, counts, demo }, j) => ({
      phase, caption: '第' + (j + 1) + '步', speech: title + '第' + (j + 1) + '步', ms: action ? 0 : 1000,
      ...(action && { gesture: action.gesture }),
      ...(counts && { counts: Array.from({ length: counts }, (_, n) => '数到' + (n + 1)) }),
      ...(demo && { demo: example ?? Array.from({ length: demo }, (_, n) => title + '示范' + (n + 1)) }),
    })) };
  });
  return { v: 1, entries };
}

// 会按题面换数的旧包仅靠模型和小问序号回放。不给原题号，以免误读某一道题的固定旧词。
export function legacyVariant(plan: CompiledActivity, i: number) {
  return lessonFrames('', plan.starts[i], plan);
}
