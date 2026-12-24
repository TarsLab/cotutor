/**
 * 换数测试和舞台换题探针的三份合成题图。只改临时稿，坐标和示范手填，
 * 避免直接拿播放端算出的图和得数反过来验证播放端。
 */
import assert from 'node:assert/strict';
import type { GuideActivity } from '../src/schema/book-activity-source.ts';
import type { BookExplanation } from '../src/schema/book-explanation.ts';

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
