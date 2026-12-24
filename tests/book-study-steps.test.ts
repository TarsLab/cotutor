/**
 * 复习课逐问走一遍。检查配音、手势和揭晓时机，尤其是整表展示、单格求助、
 * 留给孩子口头交流的活动不能互相串用帮助记录。
 */
import assert from 'node:assert/strict';
import { studyPlan } from '../src/schema/book-activity.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { divisionPositions } from '../src/schema/book-study.ts';
import { tableAt, triangleAt } from '../src/schema/book-study-steps.ts';

const zones = ['86-1', '86-2', '86-3', '87-1', '87-2', '88-1', '88-2'];
const frames = (zone: string, index: number) => lessonFrames(zone, pageParts(zone)[index].start);
const demo = (zone: string, index: number) => frames(zone, index).at(-1)!.demo!;
const shown = (zone: string, index: number) =>
  revealedAnswers(pageParts(zone)[index], frames(zone, index).at(-1)!.step)!;
assert.equal(zones.flatMap(pageParts).length, 107);
for (const zone of zones) {
  const plan = studyPlan(zone)!;
  const parts = pageParts(zone);
  for (const [index, part] of parts.entries()) {
    const story = frames(zone, index);
    assert.ok(story.length >= 2);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(story.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    for (const [step, frame] of story.entries()) {
      assert.deepEqual(frame.picture, { kind: 'study', task: plan.task, material: plan.material, index });
      assert.equal(frame.step, step);
      assert.ok(frame.summary.includes(frame.caption));
      assert.ok(frame.speech && frame.title && frame.caption);
      if (step === story.length - 1) {
        assert.equal(frame.phase, 'fill');
        assert.ok(frame.demo?.length && !frame.action);
        continue;
      }
      assert.deepEqual(revealedAnswers(part, step), []);
      const gesture = frame.action!;
      for (const [x, y] of gesture.gesture === 'tap' ? [gesture.from] : [gesture.from, gesture.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, part.key);
    }
    if (zone !== '88-1' || index !== 72) assert.deepEqual(shown(zone, index), part.cells);
  }
  const seen = new Set(plan.sequence.flatMap(i => shown(zone, i)));
  assert.deepEqual(seen, new Set(parts.flatMap(part => part.cells)));
}

assert.deepEqual(studyPlan('86-1')!.sequence.map(i => demo('86-1', i)[0]), [
  '2 × 8 = 16', '16 ÷ 8 = 2', '4 × 4 = 16', '16 ÷ 4 = 4', '8 × 2 = 16', '16 ÷ 2 = 8', '16 × 1 = 16', '16 ÷ 1 = 16',
]);
assert.deepEqual(studyPlan('86-2')!.sequence.map(i => demo('86-2', i)[0]), ['8 × 6 = 48', '8 × 7 = 56', '9 + 9 = 18', '9 + 18 = 27']);
assert.deepEqual(demo('86-3', 2), ['九九八十一']);
assert.deepEqual(demo('86-3', 3), ['一一得一']);
assert.deepEqual(demo('87-1', 2), ['42 + 6 = 48']);
assert.deepEqual(demo('87-1', 3), ['54 − 6 = 48']);
assert.deepEqual([1, 2, 3, 4].map(i => demo('87-2', i)[0]), ['四七二十八', '三八二十四', '五八四十', '四九三十六']);
assert.deepEqual(frames('87-2', 7)[0].counts, ['六六三十六', '六七四十二', '六八四十八', '六九五十四']);
assert.deepEqual(frames('87-2', 8)[0].action, { gesture: 'drag', from: triangleAt(3, 2), to: triangleAt(2, 3) });
assert.deepEqual(demo('87-2', 8), ['9 × 9 = 81']);

const divisionPlan = studyPlan('88-1')!;
assert.ok(divisionPlan.task === 'divisionTable');
for (const [i, [r, c]] of divisionPositions(divisionPlan.material).entries()) {
  const [row, col] = frames('88-1', i + 2);
  assert.deepEqual(row.action, { gesture: 'swipe', from: tableAt(r, 0), to: tableAt(r, c) });
  assert.deepEqual(col.action, r === 1 ? { gesture: 'tap', from: tableAt(r, c) }
    : { gesture: 'swipe', from: tableAt(0, c), to: tableAt(r, c) });
  assert.deepEqual(demo('88-1', i + 2), [r * c + ' ÷ ' + c + ' = ' + r]);
}
assert.equal(shown('88-1', 72).length, 66);
const cross = [...shown('88-1', 74), ...shown('88-1', 75)];
assert.ok(cross.every(id => !shown('88-1', 72).includes(id)));
assert.deepEqual([...demo('88-1', 74), ...demo('88-1', 75)], ['24 ÷ 4 = 6', '36 ÷ 6 = 6', '25 ÷ 5 = 5', '35 ÷ 5 = 7']);
assert.deepEqual(demo('88-2', 1), ['12 ÷ 3 = 4']);
console.log('7 个复习条目，107 个跟学入口的配音、手势、揭晓与示范均通过');
