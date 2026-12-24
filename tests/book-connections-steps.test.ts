/**
 * 整理复习按原书停靠点逐问跟学。核对可触动作、配音、连续回看和乘法表揭晓顺序，
 * 特别防止两组除法示例把孩子尚未独立写的整张附页标作看过答案。
 */
import assert from 'node:assert/strict';
import { connectionPlan } from '../src/schema/book-activity.ts';
import { connectionTasks } from '../src/schema/book-connections.ts';
import { column, places, tick, rowEnds } from '../src/schema/book-connections-steps.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { num, swipe } from '../src/schema/book-lesson-story.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = [96, 97, 98, 99].flatMap(pageZones);
assert.deepEqual(zones.map(z => connectionPlan(z)?.task), connectionTasks);
assert.deepEqual(zones.map(z => pageParts(z).length), [9, 8, 7, 8, 7, 6, 5, 16]);
for (const zone of zones) {
  const plan = connectionPlan(zone)!;
  const parts = pageParts(zone);
  for (const [index, part] of parts.entries()) {
    assert.equal(nextGuideStart(zone, part.start), parts[index + 1]?.start);
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames.length > 1);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    if (zone !== '94-2') assert.deepEqual(part.cells, []);
    for (const [step, f] of frames.entries()) {
      assert.equal(f.step, step);
      assert.ok(f.speech && f.summary.includes(f.caption));
      assert.deepEqual(f.picture, { kind: 'connections', task: plan.task, material: plan.material, index,
        ...(plan.task === 'products' && index === 13 && { corner: [6, 8] }) });
      const shown = revealedAnswers(part, step)!;
      assert.ok(shown.every(id => part.cells.includes(id)));
      if (!step) assert.deepEqual(shown, []);
      if (step === frames.length - 1) {
        assert.ok(!f.action && f.demo?.length && f.phase === 'fill');
        if (index !== 15) assert.deepEqual(shown, part.cells);
        continue;
      }
      const a = f.action!;
      for (const [x, y] of a.gesture === 'tap' ? [a.from] : [a.from, a.to]) {
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, part.key);
      }
    }
  }
}

const frames = (zone: string, index: number) => lessonFrames(zone, pageParts(zone)[index].start);
const demo = (zone: string, index: number) => frames(zone, index).at(-1)!.demo;
assert.deepEqual(demo('91-1', 3), ['67 + 28 = 95', '95 − 28 = 67']);
assert.deepEqual(demo('91-2', 6), ['2 × 3 = 6', '3 × 2 = 6', '6 ÷ 2 = 3', '6 ÷ 3 = 2']);
assert.deepEqual([2, 4, 6].map(i => demo('92-1', i)?.[0]), ['5 × 3 = 15（元）', '15 ÷ 3 = 5（元）', '15 ÷ 5 = 3（个）']);
assert.deepEqual([3, 6, 7].map(i => demo('92-2', i)?.[0]), ['5 × 4 = 20（张）', '20 ÷ 5 = 4（排）', '20 ÷ 4 = 5（张）']);
assert.deepEqual(demo('93-1', 2), ['东 → 南 → 西 → 北 → 东']);
assert.match(frames('93-2', 1)[0].speech, /红三角指北.*走廊.*疏散/);
assert.deepEqual(frames('93-2', 2)[0].action, swipe(places[0], places[1]));
assert.deepEqual(demo('93-2', 2), ['打印室在图书馆的东面']);
assert.deepEqual(frames('93-2', 3)[1].action, swipe([tick(3), 88], [tick(3), 210]));
assert.deepEqual(frames('93-2', 4)[0].action, swipe([tick(0), 88], [tick(1), 88]));
assert.deepEqual(frames('93-2', 4)[1].action, swipe([tick(1), 88], [tick(3), 88]));
assert.deepEqual(frames('93-2', 4)[1].counts, ['已走一段', '两段', '三段']);
assert.deepEqual(demo('93-2', 4), ['1 + 1 + 1 = 3（厘米）']);
assert.deepEqual(demo('94-1', 3), ['9 + 9 = 18（颗）']);
assert.deepEqual(demo('94-1', 4), ['10 + 8 = 18（颗）']);

const tablePlan = connectionPlan('94-2')!;
assert.ok(tablePlan.task === 'products');
const parts = pageParts('94-2');
for (let r = 1; r <= 9; r++) {
  const group = frames('94-2', r);
  for (const [step, end] of rowEnds(tablePlan.material, r).entries()) {
    assert.deepEqual(group[step].action, swipe([column(r), 193], [column(end), 193]));
    const jump: number = end === 1 ? -r : r;
    assert.deepEqual(group[step].counts, Array.from({ length: 1 + Math.abs(r - end) }, (_, j) => num(r * r + j * jump)));
  }
  const first: number = rowEnds(tablePlan.material, r)[0];
  assert.deepEqual(revealedAnswers(parts[r], 1), first === 1 ? parts[r].cells.slice(0, r - 1) : parts[r].cells.slice(r - 1));
}
assert.deepEqual(demo('94-2', 12), ['4 × 5 = 20', '5 × 5 = 25']);
assert.deepEqual(demo('94-2', 13), ['48　54', '56　63']);
assert.deepEqual(revealedAnswers(parts[13], 1), parts[13].cells.slice(2));
assert.deepEqual(revealedAnswers(parts[13], 2), parts[13].cells.slice(1));
assert.deepEqual(demo('94-2', 15), ['24 ÷ 4 = 6', '24 ÷ 6 = 4', '25 ÷ 5 = 5']);
assert.deepEqual(revealedAnswers(parts[15], 1), ['99.94-除32', '99.94-除33']);
assert.deepEqual(revealedAnswers(parts[15], 2), ['99.94-除25', '99.94-除32', '99.94-除33']);
