/**
 * 数学新页每个原书触点都能走完跟学。按纸书小问核对动作、台词、示范答卷和图上的落点，
 * 不依赖家庭课本缓存、配音服务或真实孩子的答卷。
 */
import assert from 'node:assert/strict';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { lessonDrawing, lessonFrames, lotusX, petalPoint, weekY } from '../src/schema/book-lesson-steps.ts';
import { PAGE_STARTS, pageParts, pageZones } from '../src/schema/book-squares.ts';
import { demoInk } from '../src/ui/stage/piano-demo.ts';

const pages = [44, 79, 84, 86, 87];
const questions = pages.flatMap(pageZones);
assert.equal(questions.length, 19);
assert.equal(questions.flatMap(pageParts).length, 85);
for (const zone of questions) {
  const all = new Set<string>();
  for (const start of PAGE_STARTS[zone]) {
    const frames = lessonFrames(zone, start);
    assert.ok(frames[0]?.action, zone);
    assert.ok(frames.filter(f => f.action).length >= 2);
    for (const [i, frame] of frames.entries()) {
      assert.equal(frame.step, i);
      assert.ok(frame.summary.includes(frame.title) && frame.summary.includes(frame.caption));
      assert.ok(frame.speech && frame.ms >= 0);
      all.add(frame.speech);
      assert.equal(frame.phase === 'fill', i === frames.length - 1);
      assert.equal(!!frame.demo, frame.phase === 'fill');
      if (frame.action) {
        const { from } = frame.action;
        const to = frame.action.gesture === 'tap' ? from : frame.action.to;
        for (const [x, y] of [from, to]) assert.ok(x > 0 && x < 800 && y > 0 && y < 340);
        if (frame.action.gesture !== 'tap') assert.ok(Math.hypot(from[0] - to[0], from[1] - to[1]) > 45);
      } else {
        assert.ok(frame.ms > 0);
      }
    }
    const answers = frames.at(-1)!.demo!;
    assert.ok(answers.length && answers.some(line => line.includes('=')));
    for (const line of answers) {
      const match = line.match(/^(\d+) (×|÷) (\d+) = (\d+)/);
      if (match) {
        const [, a, op, b, c] = match;
        assert.equal(op === '×' ? +a * +b : +a / +b, +c);
        const mark = demoInk(match[0]);
        assert.ok(mark?.ink.length);
        assert.ok(mark.ink.flat().every(([x, y]) => x > 0 && y > 0 && x < mark.width && y < mark.height));
      }
    }
  }
  assert.deepEqual([...all], pageCues(zone));
  assert.deepEqual(lessonFrames(zone, -1), []);
}
for (const zone of ['constructor', '76-1.1', '74-1.8', '']) assert.deepEqual(lessonFrames(zone, 0), []);
assert.equal(demoInk('答：'), undefined);
assert.deepEqual(lessonFrames('79-1.1', 2), []);

const demo = (zone: string, start: number) => lessonFrames(zone, start).at(-1)!.demo!;
const equations = (zone: string) => PAGE_STARTS[zone].map(start => demo(zone, start).find(s => s.includes('=')));
assert.deepEqual(equations('39-1'), ['6 ÷ 2 = 3', '6 ÷ 2 = 3', '6 ÷ 2 = 3']);
assert.match(demo('39-1', 2)[0], /3 个苹果/);
assert.match(demo('39-1', 4)[0], /3 袋/);
assert.deepEqual(equations('39-2'), ['24 ÷ 4 = 6', '9 ÷ 3 = 3']);
assert.deepEqual(equations('39-3'), ['10 ÷ 2 = 5', '10 ÷ 2 = 5', '10 ÷ 5 = 2']);
for (const zone of ['39-1', '39-2', '39-3']) for (const start of PAGE_STARTS[zone]) {
  const frames = lessonFrames(zone, start), picture = frames[0].picture;
  if (picture.kind !== 'share') continue;
  assert.equal(frames.filter(f => f.action).length, picture.by === 'round' ? picture.each : picture.groups);
  const paths = frames.flatMap(f => f.action?.gesture === 'drag' ? [f.action.to[0]] : []);
  if (picture.item === 'apple' && picture.by === 'round') {
    assert.ok(paths.every(x => Math.abs(x - 400) > 60), '苹果落在盘内，避开两个盘子的接缝');
  } else assert.equal(new Set(paths).size, picture.by === 'round' ? 1 : picture.groups);
}

assert.deepEqual(equations('74-1.1'), ['7 × 4 = 28', '4 × 7 = 28', '5 × 7 = 35', '7 × 5 = 35', '7 × 6 = 42', '6 × 7 = 42']);
assert.deepEqual(equations('74-1.2'), ['7 × 2 = 14（天）', '7 × 2 = 14（天）', '7 × 3 = 21（天）']);
assert.deepEqual(lessonFrames('74-1.2', 3).flatMap(f => f.action ? [f.action.from[1]] : []), [0, 1, 2].map(weekY));
assert.deepEqual(equations('74-1.3'), ['7 × 6 = 42', '7 × 3 = 21', '7 × 4 = 28', '7 × 2 = 14', '7 × 5 = 35']);
for (const [i, target] of [1, 0, 3, 4, 2].entries()) {
  const link = lessonFrames('74-1.3', i * 2)[1].action;
  assert.ok(link?.gesture === 'drag');
  assert.equal(link.from[0], lotusX(i));
  assert.equal(link.to[0], lotusX(target));
}
assert.deepEqual(demo('74-2', 0), ['5 × 7 = 35', '7 × 5 = 35']);
for (let i = 1; i <= 9; i++) {
  const frames = lessonFrames('79-1.1', 2 * i - 1);
  const cue = frames[1].action;
  assert.ok(cue?.gesture === 'swipe');
  assert.deepEqual(cue.to, petalPoint(i, 133, 9));
  assert.equal(frames.at(-1)!.demo![0], '9 × ' + i + ' = ' + 9 * i);
}
assert.deepEqual(equations('79-1.2'), ['7 × 6 = 42', '9 × 7 = 63']);
const cake = lessonFrames('79-1.3', 0).at(-1)!;
assert.match(cake.caption, /多少颗草莓/);
assert.deepEqual(cake.demo, ['3 × 7 = 21（颗）', '答：一共有 21 颗草莓。']);
assert.match(cake.speech, /提.*问题/);
assert.deepEqual(equations('79-1.4'), ['9 × 7 = 63', '3 × 7 = 21', '8 × 7 = 56', '6 × 6 = 36', '5 × 8 = 40', '9 × 8 = 72']);
assert.deepEqual(PAGE_STARTS['79-1.4'].map(s => lessonFrames('79-1.4', s)[0].title), [
  '9 × □ = 63', '3 × □ = 21', '□ × 7 = 56', '□ × 6 = 36', '5 × □ = 40', '□ × 8 = 72',
]);


for (const [zone, vertical, equations] of [
  ['81-2', true, ['7 × 8 = 56', '56 ÷ 8 = 7', '56 ÷ 7 = 8']],
  ['82-1', false, ['6 × 9 = 54', '54 ÷ 9 = 6', '54 ÷ 6 = 9']],
] as const) {
  const directions = lessonFrames(zone, 0).flatMap(({ action: a }) =>
    !a || a.gesture === 'tap' ? [] : [a.from[0] === a.to[0]]);
  assert.deepEqual(directions, [vertical, !vertical, !vertical, vertical]);
  assert.deepEqual(demo(zone, 0), equations);
}
assert.deepEqual(equations('81-3.2'), [
  '7 × 3 = 21', '21 ÷ 7 = 3', '21 ÷ 3 = 7', '8 × 6 = 48', '48 ÷ 8 = 6', '48 ÷ 6 = 8',
  '4 × 7 = 28', '28 ÷ 7 = 4', '28 ÷ 4 = 7',
]);
assert.deepEqual(equations('82-2.1').slice(-3), ['9 × 3 = 27', '27 ÷ 3 = 9', '27 ÷ 9 = 3']);
assert.deepEqual(equations('82-2.2'), [
  '24 ÷ 8 = 3', '48 ÷ 8 = 6', '16 ÷ 8 = 2', '40 ÷ 8 = 5',
  '36 ÷ 9 = 4', '18 ÷ 9 = 2', '45 ÷ 9 = 5', '27 ÷ 9 = 3',
]);
assert.deepEqual(demo('82-3', 3), ['3 × 9 = 27', '9 × 3 = 27', '27 ÷ 3 = 9', '27 ÷ 9 = 3']);

// 还没有编入公开索引的同构点图，重算每个格子的揭晓时机，不向原题借讲词。
const dots = bookPlan('42-3');
assert.ok(dots?.layout === 'dotFacts');
const drawing = lessonDrawing('新点图', 0, { ...dots, rows: 3, cols: 8 });
assert.ok(drawing?.picture.kind === 'array');
assert.deepEqual(drawing.picture.lines.map(l => [l.answer, l.reveal]),
  [['三八二十四', 2], ['3 × 8 = 24', 3], ['24 ÷ 3 = 8', 4]]);
assert.equal(drawing.frames.at(-1)?.demo, 3);
assert.ok(drawing.frames.every(f => !('speech' in f) && !('caption' in f)));
