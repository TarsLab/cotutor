/**
 * 单元练习从题号串讲到示范，原书小问也能单独定位。核对配音、跟做落点、
 * 教学中的中间值，以及孩子看过的示范究竟属于哪几格。
 */
import assert from 'node:assert/strict';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';
import { reviewPlan } from '../src/schema/book-review.ts';
const cardX = (i: number) => 64 + 112 * i;
const cutPoint = (x: number, y: number) => [68 + 110 * x, 60 + 110 * y];

const zones = [...pageZones(94), ...pageZones(95)];
assert.equal(zones.length, 11);
assert.equal(zones.flatMap(pageParts).length, 55);
for (const zone of zones) {
  const plan = reviewPlan(zone);
  if (!plan) {
    assert.equal(zone, '89-1');
    continue;
  }
  const parts = pageParts(zone);
  const shown = new Set<string>();
  for (const [i, part] of parts.entries()) {
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames.length > 1, part.key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    for (const [step, f] of frames.entries()) {
      assert.equal(f.step, step);
      assert.ok(f.speech && f.summary.includes(f.caption));
      assert.deepEqual(f.picture, { kind: 'review', task: plan.task, index: i, ...(plan.material ? { material: plan.material } : { operation: plan.operation }) });
      if (step === frames.length - 1) {
        assert.ok(f.demo?.length && !f.action && f.phase === 'fill');
        const cells = revealedAnswers(part, step)!;
        assert.deepEqual(cells, part.cells);
        if (plan.sequence.includes(i)) cells.forEach(c => shown.add(c));
        continue;
      }
      assert.deepEqual(revealedAnswers(part, step), []);
      const action = f.action!;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to]) {
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, part.key);
      }
    }
  }
  assert.deepEqual(shown, new Set(parts.flatMap(p => p.cells)));
  for (const [j, i] of plan.sequence.entries())
    assert.equal(nextGuideStart(zone, plan.starts[i]), plan.starts[plan.sequence[j + 1]]);
}

const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
assert.deepEqual([0, 1, 2, 3].map(i => demo('89-2', i)[0]), ['6 × 8 = 48', '8 × 6 = 48', '48 ÷ 6 = 8', '48 ÷ 8 = 6']);
assert.equal(frames('89-3', 2)[1].counts?.length, 9);
assert.deepEqual(demo('89-3', 3), ['5 × 9 + 1 = 46（个）', '答：一共有 46 个圆片。']);
assert.deepEqual([0, 1, 2].map(i => frames('89-4', i).filter(f => f.action).length), [1, 3, 4]);
assert.deepEqual(frames('89-4', 0)[0].action, { gesture: 'drag', from: cutPoint(2, 0), to: cutPoint(2, 2) });
assert.deepEqual(frames('89-4', 2)[3].action, { gesture: 'drag', from: cutPoint(0, 1), to: cutPoint(4, 1) });
const source = [0, 5, 3, 2, 1, 4, 6];
for (const [i, j] of source.entries()) {
  assert.deepEqual(frames('89-5', i + 7)[0].action, { gesture: 'drag', from: [cardX(j), 60], to: [cardX(i), 247] });
  assert.deepEqual(demo('89-5', i + 7), demo('89-5', j));
}
assert.deepEqual([0, 1].map(i => demo('90-1', i)[0]), ['24 ÷ 3 = 8（本）', '8 ÷ 4 = 2（本）']);
assert.equal(demo('90-2', 2)[0], '40 ÷ 8 = 5（个）');
assert.deepEqual([1, 2].map(i => demo('90-3', i)[0]), ['9 × 6 = 54（个）', '7 × 2 = 14（元）']);
assert.deepEqual(demo('90-4', 1), ['6 × 4 = 24', '答：被除数是 42。']);
assert.deepEqual(demo('90-4', 2), ['42 ÷ 6 = 7', '答：正确的商是 7。']);
assert.deepEqual([1, 3].map(i => demo('90-5', i)[0]), ['3 × 8 = 24（个）', '24 ÷ 4 = 6（个）']);
assert.ok(pageParts('90-6').every(p => !p.cells.length));
