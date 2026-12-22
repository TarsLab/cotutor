/**
 * 按人教二上第 34、42 页核对从题号和各个空进入的跟学。第 34 页只分实物，
 * 第 42 页点阵、口诀的缺口和最后写的商必须对得上。只用随库索引和模拟动作。
 */
import assert from 'node:assert/strict';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { arraySlot, lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { basketSlot, dealLayout, stickPlace } from '../src/schema/book-sharing-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const parts = [39, 47].flatMap(pageZones).flatMap(pageParts);
assert.equal(parts.length, 20);
for (const { zone, start, key } of parts) {
  const frames = lessonFrames(zone, start);
  assert.ok(frames.length <= 8 && frames[0].action && frames.filter(f => f.action).length >= 2, key);
  assert.deepEqual(pageCues(zone, start), [...new Set(frames.map(f => f.speech))]);
  for (const [step, f] of frames.entries()) {
    assert.equal(f.step, step);
    assert.ok(f.speech && f.summary.includes(f.caption));
    assert.equal(!!f.demo?.length, step === frames.length - 1);
    assert.equal(f.phase === 'fill', !!f.demo);
    if (zone.startsWith('34-')) assert.doesNotMatch(f.summary + f.speech, /÷|除法|除以/);
    if (!f.action) { assert.ok(f.ms > 0); continue; }
    const { from } = f.action;
    const to = f.action.gesture === 'tap' ? from : f.action.to;
    for (const [x, y] of [from, to]) assert.ok(x > 0 && x < 800 && y > 0 && y < 340, key);
    if (f.action.gesture !== 'tap') assert.ok(Math.hypot(from[0] - to[0], from[1] - to[1]) > 45, key);
    else if (f.picture.kind === 'array') {
      const target = f.picture.lines.findIndex(l => l.pick && l.reveal === step + 1);
      assert.ok(target >= 0);
      assert.deepEqual(from, arraySlot(target));
    }
  }
}

for (const [zone, total, n, answer] of [['34-1', 10, 2, '每份 5 盒。'], ['34-2', 16, 4, '每只小熊能分到 4 罐蜂蜜。']] as const) {
  const { each, source, slot } = dealLayout(total, n);
  for (const { start } of pageParts(zone)) {
    const frames = lessonFrames(zone, start);
    assert.equal(frames[0].phase, start ? 'move' : 'count');
    const rounds = frames.filter(f => f.phase === 'move');
    assert.equal(rounds.length, each);
    for (const [i, { action }] of rounds.entries()) {
      assert.ok(action?.gesture === 'drag');
      const piece = Array.from({ length: n }, (_, j) => i * n + j).find(p => source(p)[0] === action.from[0]);
      assert.ok(piece !== undefined);
      assert.deepEqual(action.to, slot(piece));
    }
    assert.deepEqual(frames.at(-1)?.demo, [answer]);
  }
}

const demo = (zone: string, start: number) => lessonFrames(zone, start).at(-1)!.demo!;
assert.deepEqual(lessonFrames('34-3', 0).map(f => f.phase), ['count', 'count', 'group', 'group', 'fill']);
for (const [start, amount] of [[0, 12], [2, 12], [4, 8], [6, 4]]) {
  const rows = lessonFrames('34-3', start).filter(f => f.phase === 'group');
  assert.deepEqual(rows.map(f => f.action), [0, 1].map(i => ({
    gesture: 'swipe', from: stickPlace(0, i, 12), to: stickPlace(11, i, 12),
  })));
  assert.deepEqual(demo('34-3', start), ['每只小猴分到 ' + amount + ' 根。']);
}

assert.deepEqual([0, 2, 4].map(s => demo('42-1', s)), [
  ['12 ÷ 6 = 2', '（二）六十二'], ['10 ÷ 2 = 5', '二（五）一十'], ['8 ÷ 4 = 2', '（二）四得八'],
]);
const a = '24 ÷ 4 = 6（屉）', b = '24 ÷ 6 = 4（个）';
assert.deepEqual([0, 2, 4].map(s => demo('42-2', s)), [['4 × 6 = 24', a, b], [a], [b]]);
assert.deepEqual(lessonFrames('42-2', 0).slice(2, 4).map(f => f.action?.from), [basketSlot(false), basketSlot(true)]);
for (const start of [0, 2, 4]) {
  assert.deepEqual(demo('42-3', start), ['四六二十四', '4 × 6 = 24', '24 ÷ 4 = 6']);
  assert.match(lessonFrames('42-3', start).at(-1)!.caption, /24 ÷ 6 = 4/);
}
assert.deepEqual([0, 2, 4].map(s => demo('42-4', s)), [
  ['16 ÷ 4 = 4', '想：四（四）十六，商是（4）。'],
  ['30 ÷ 5 = 6', '想：五（六）三十，商是（6）。'],
  ['30 ÷ 6 = 5', '想：（五）六三十，商是（5）。'],
]);

// 点除法横线求助，刚看到口诀就收起，不把乘除法也记成展示过。
const last = pageParts('42-3')[2];
const revealed = (part: typeof last, step: number) => revealedAnswers(part, step);
assert.deepEqual(revealed(last, 1), []);
assert.deepEqual(revealed(last, 2), ['47.42-格10']);
assert.deepEqual(revealed(last, 3), ['47.42-格10', '47.42-格11']);
assert.deepEqual(revealed(last, 4), ['47.42-格10', '47.42-格11', '47.42-格12']);
assert.deepEqual(revealed(pageParts('42-2')[0], 2), []);
assert.deepEqual(revealed(pageParts('42-2')[0], 3), ['47.42-格2']);
assert.deepEqual(revealed(pageParts('42-2')[2], 2), ['47.42-格3']);
assert.deepEqual(revealed(pageParts('42-4')[2], 2), ['47.42-口诀3']);
assert.deepEqual(revealed(pageParts('42-4')[2], 3), ['47.42-格6', '47.42-口诀3', '47.42-商3']);
