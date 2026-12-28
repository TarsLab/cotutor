/**
 * 把同一道连线题的备选项换序，跟学的正反向手势、示范和交卷必须仍指向同一内容。
 * 讲稿按题意组织每个入口，孩子的笔迹按当前版面保存端点序号。
 */
import { lessonDrawing } from '../src/schema/book-lesson-steps.ts';
import { renderLayout } from '../src/schema/book-lesson-layout.ts';
import { guides } from './_book-current.ts';
import assert from 'node:assert/strict';
import { distanceAnswers, distanceMark } from '../src/runtime/journal/book-distance-grade.ts';
import { sharingAnswers, checkSharingChoice } from '../src/runtime/journal/book-sharing-grade.ts';
import { lengthLessonPlan, sharingLessonPlan } from '../src/schema/book-activity.ts';
import { encodeMatch, matchBoard } from '../src/schema/book-practice.ts';
import { sharingBoard } from '../src/schema/book-sharing-material.ts';
import { pageParts } from '../src/schema/book-squares.ts';

// 重排选项后用制稿布局重新排出该小问的动作，原稿保留自己的位置。
const frames = (zone: string, i: number) => {
  const entry = guides[zone].entries[i];
  assert.ok(entry.kind === 'lesson');
  return renderLayout(lessonDrawing(zone, pageParts(zone)[i].start)!, entry);
};
const measures: [string, string][] = [['铅笔长', '厘米'], ['黑板宽', '米'], ['操场长', '米']];
const board = matchBoard(measures, [1, '千米', 0]);
assert.deepEqual(board.targets, ['米', '千米', '厘米']);
assert.deepEqual(board.sources.map((_, i) => board.column(i)), [2, 0, 0]);
for (const order of [[0], [0, 1, 2], [0, 1, 4]]) assert.throws(() => matchBoard(measures, order), /备选项/);

// 只改备选区的排列，条件、格序和题号都不动。每次用完还原，以便在同一进程继续测原题。
function reorder(options: string[], order: number[], check: () => void) {
  const original = [...options];
  options.splice(0, options.length, ...order.map(i => original[i]));
  try { check(); } finally { options.splice(0, options.length, ...original); }
}

for (const [zone, order, expected, reverse] of [
  ['47-2', [2, 3, 0, 1], [0, 3], [2, 3]],
  ['48-3', [1, 2, 0], [0, 1, 2], [4, 5, 3]],
] as const) {
  const plan = sharingLessonPlan(zone)!;
  assert.ok(plan.task === 'fruit' || plan.task === 'bones');
  const options = plan.task === 'fruit' ? plan.material.expressions : plan.material.questions;
  reorder(options, [...order], () => {
    const { targets } = sharingBoard(plan.material);
    assert.deepEqual(sharingAnswers(plan, []), expected.map(String));
    for (const [row, column] of expected.entries()) {
      const lesson = frames(zone, row);
      const { action, picture } = lesson[0];
      assert.ok(picture.kind === 'sharingLesson' && picture.display === 'match' && action?.gesture === 'drag');
      assert.equal(picture.column, column);
      assert.ok(lesson.at(-1)!.demo!.includes(targets[column]));
      assert.deepEqual(frames(zone, reverse[row])[0].action, { gesture: 'drag', from: action.to, to: action.from });
      const ink = encodeMatch(column, targets.length);
      assert.equal(checkSharingChoice(plan, plan.groups[row][0], ink, String(column)).verdict, 'correct');
    }
    if (zone === '47-2') {
      assert.deepEqual(frames(zone, 4)[0].action, { gesture: 'tap', from: [494, 249] });
      assert.deepEqual(frames(zone, 5)[0].action, { gesture: 'tap', from: [306, 249] });
    }
  });
}

const fit = lengthLessonPlan('70-2')!;
assert.ok(fit.task === 'fit');
const fitTargets = fit.material.targets;
reorder(fitTargets, [2, 0, 1], () => {
  const expected = ['步', '庹', '拃'];
  assert.deepEqual(distanceAnswers(fit, [], expected), expected);
  for (const [i, name] of ['弯路', '树干', '福字'].entries()) {
    assert.deepEqual(frames('70-2', i + 1).at(-1)!.demo, [name + ' → ' + expected[i]]);
    const ink = encodeMatch(fitTargets.indexOf(expected[i]), fitTargets.length);
    assert.equal(distanceMark(fit, i, ink)?.value, expected[i]);
  }
  const { picture } = frames('70-2', 0)[0];
  assert.ok(picture.kind === 'distance' && picture.items.some(item => item.type === 'path' && item.d === 'M134 201L134 265'));
});
