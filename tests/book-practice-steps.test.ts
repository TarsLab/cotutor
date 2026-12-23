/**
 * 复习练习的逐问跟学。核对孩子按原题格子求助时能看到对应演示，
 * 一张卡、一串香包和一条口诀连线的示范都能回看到原来的位置。
 */
import assert from 'node:assert/strict';
import { practicePlan } from '../src/schema/book-activity.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { cardAt, factAt, matchRoute, sachetAt } from '../src/schema/book-practice-steps.ts';
import { matchExpressions, matchRhymes, practiceExpressions } from '../src/schema/book-practice.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = [...pageZones(100), ...pageZones(101)];
assert.deepEqual(zones, ['95-1', '95-2', '96-1', '96-2']);
assert.deepEqual(zones.map(zone => pageParts(zone).length), [11, 4, 3, 10]);
for (const zone of zones) {
  const plan = practicePlan(zone)!;
  const all = new Set<string>();
  for (const [index, part] of pageParts(zone).entries()) {
    assert.equal(nextGuideStart(zone, part.start), plan.starts[index + 1]);
    const frames = lessonFrames(zone, part.start);
    assert.ok(frames.length >= 2);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
    for (const [step, frame] of frames.entries()) {
      assert.deepEqual(frame.picture, { kind: 'practice', task: plan.task, index });
      assert.equal(frame.step, step);
      assert.ok(frame.speech && frame.caption && frame.summary.includes(frame.caption));
      if (step === frames.length - 1) {
        assert.ok(frame.demo?.length && !frame.action && frame.phase === 'fill');
        const shown = revealedAnswers(part, step)!;
        assert.deepEqual(shown, part.cells);
        shown.forEach(c => all.add(c));
      } else {
        assert.deepEqual(revealedAnswers(part, step), []);
        const action = frame.action!;
        for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
          assert.ok(x > 0 && x < 800 && y > 0 && y < 340, part.key);
      }
    }
  }
  assert.equal(all.size, plan.groups.flat().length);
}

const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
assert.deepEqual(practiceExpressions.map(expr => factAt(expr).value), [27, 28, 42, 64, 3, 4, 6, 53, 25, 15]);
assert.deepEqual(frames('95-1', 0).map(f => f.counts?.length), [9, 3, undefined]);
assert.deepEqual(frames('95-1', 4)[1].counts, ['一个', '两个', '三个']);
assert.deepEqual([7, 8, 9].map(i => frames('95-1', i)[1].caption), ['五九四十五', '二四得八', '三七二十一']);
assert.deepEqual(demo('95-1', 10), ['每盘放 3 个苹果，9 盘一共有几个苹果？', '3 × 9 = 27（个）', '答：一共有 27 个苹果。']);

assert.deepEqual(frames('95-2', 0).slice(0, 2).map(f => f.action!.from), [cardAt(0), cardAt(9)]);
assert.deepEqual(frames('95-2', 2)[1].action, { gesture: 'tap', from: cardAt(9) });
assert.deepEqual(demo('95-2', 1), ['类别　一位数　两位数']);
assert.deepEqual(demo('95-2', 2), ['张数　9　11']);
assert.deepEqual(demo('95-2', 3), ['三角形 3 张，圆形 2 张，四边形 4 张。']);

const across = { gesture: 'swipe', from: sachetAt(0, 0, false), to: sachetAt(0, 5, false) };
const down = { gesture: 'swipe', from: sachetAt(0, 0, false), to: sachetAt(3, 0, false) };
assert.deepEqual(frames('96-1', 1).slice(0, 2).map(f => f.action), [across, down]);
assert.deepEqual(frames('96-1', 2).slice(0, 2).map(f => f.action), [down, across]);
assert.deepEqual([0, 1, 2].map(i => demo('96-1', i)[0]), ['8 × 3 = 24（个）', '24 ÷ 6 = 4（个）', '24 ÷ 4 = 6（串）']);

const results = [3, 4, 6, 32, 35, 16, 9, 8, 5, 8];
for (const [i, row] of [3, 0, 2, 0, 1, 4, 3, 0, 1, 4].entries()) {
  const { from, to } = matchRoute(i);
  assert.equal(to[1], 44 + row * 63);
  assert.equal(from[0] < to[0], i < 5);
  assert.deepEqual(frames('96-2', i)[0].action, { gesture: 'drag', from, to });
  assert.equal(frames('96-2', i)[1].caption, matchRhymes[row]);
  assert.equal(demo('96-2', i)[0].replaceAll(' ', ''), matchExpressions[i] + '=' + results[i]);
}
