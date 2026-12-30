/**
 * 换数测试和舞台换题探针的三份合成题图。只改临时稿，坐标和示范手填，
 * 避免直接拿播放端算出的图和得数反过来验证播放端。
 */
import assert from 'node:assert/strict';
import type { GuideActivity } from '../src/schema/book-activity-source.ts';
import type { BookExplanation, BookFollow } from '../src/schema/book-explanation.ts';
import { seriesTool } from '../src/schema/book-grid-series.ts';
import type { Action } from '../src/schema/book-lesson-story.ts';

export const diagramSamples = ['76-1.2', '76-1.3', '79-1.3'];

export function changeDiagram(activity: GuideActivity, script: BookExplanation) {
  assert.ok(activity.layout === 'illustration');
  const steps = script.methods[0].steps, tool = steps[0].tool;
  if (activity.task === 'keys') {
    assert.ok(tool?.kind === 'mark');
    tool.items.length = 4;
    for (const step of steps) if (step.light && step.light.length > 4) step.light.length = 4;
    const paper = ['白键　7 × 4 = 28（个）', '黑键　5 × 4 = 20（个）'];
    for (const step of steps) if (step.paper) step.paper = paper.shift();
    return ['28', '20'];
  }
  if (activity.task === 'cake') {
    assert.ok(tool?.kind === 'mark');
    tool.items.length = 5;
    const targets = script.targets!;
    targets['新图第一盘'] = targets[steps[1].light![0]].slice(0, 2);
    steps[1].light = ['新图第一盘'];
    steps[2].light = [...tool.items];
    activity.slices = 8;
    return ['5块蛋糕，每块2颗草莓'];
  }
  assert.equal(activity.task, 'grid');
  const grids = script.grids!;
  const [left, middle, right] = steps.filter(s => s.hit).map(s => grids[s.grid!.id]);
  left.rows = [[0, 6], [0, 6], [0, 6]];
  middle.rows = [[1, 6], [0, 6], [1, 6]];
  right.rows = [[3, 1], [2, 3], [1, 5], [0, 7]];
  right.cut = { line: [[3, 1], [3, 4]], cells: [1, 4, 5, 9, 10, 11], pivot: [0, 1], to: [4, 3], quarters: -1 };
  const strip = [6, 7, 8, 9, 10, 11];
  for (const { grid } of steps) {
    if (!grid) continue;
    const figure = grids[grid.id];
    if (grid.lit) grid.lit = figure === left ? Array.from({ length: grid.tool ? 6 : 18 }, (_, i) => i)
      : figure === middle ? strip : right.cut.cells;
    if (grid.moves) grid.moves = strip.map(i => [i, 1, 0]);
  }
  return ['18', '18', '16'];
}

type GridEntry = Extract<BookFollow['entries'][number], { kind: 'grid' }>;
type GridStage = NonNullable<GridEntry['stage']>;

// 合成三图与换数题使用相同的 3 行 6 列和 4 阶阶梯，保留原稿各步的时长。
export function gridSample(entry: GridEntry, mode: GridStage['tool']['mode']): GridStage {
  const tool = seriesTool(mode, { rows: 3, cols: 6, side: 4 });
  const move = (step: GridStage['motions'][number]['step'], row: number, lit: number, action: Action,
    left: number, right: number, top: number, bottom: number) =>
    ({ step, row, lit, action, areas: [{ left, right, top, bottom }] });
  const motions = mode === 'rows' ? tool.rows.flatMap(([, cols], n) =>
    Array.from({ length: cols }, (_, i) => move('swipe', n + 1, i,
      { gesture: 'swipe', from: [i * 100 + 20, n * 100 + 50], to: [580, n * 100 + 50] }, 0, cols, n, n + 1))) : mode === 'slide'
    ? [move('slide', 1, 0, { gesture: 'drag', from: [550, 150], to: [650, 150] }, 0, 7, 1, 2)]
    : [move('turn', 1, 0, { gesture: 'tap', from: [150, 350] }, 0, 3, 3, 4),
      move('move', 1, 0, { gesture: 'drag', from: [150, 250], to: [550, 150] }, 0, 3, 2, 3)];
  const review = entry.stage!.review.filter(r => r.progress.row !== 4).map(({ progress, ms }, i) => ({
    progress, ms, speech: entry.cues[i], expression: progress.row ? Array(progress.row).fill(6).join(' + ') :
      mode === 'stair' ? '4 × 4 =' : '6 × 3 =',
    ...(['result', 'fill'].includes(progress.phase) && { result: mode === 'stair' ? 16 : 18 }),
  }));
  return { tool, motions, review, views: entry.stage!.views, panels: entry.stage!.panels };
}
