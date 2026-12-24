/**
 * 乘法单元逐问检查跟学动作、配音和答格。原图换方向时不能移动物品，
 * 已知格不能当新题，任选加数和自己编购物问题的示范也不能代填孩子的答卷。
 */
import assert from 'node:assert/strict';
import { timesLessonPlan } from '../src/schema/book-activity.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { renderLayout } from '../src/schema/book-lesson-layout.ts';
import { multiplicationFact, product } from '../src/schema/book-lesson-story.ts';
import { printedProduct } from '../src/schema/book-times-material.ts';
import { cellAt, rhymeAt } from '../src/schema/book-times-cards.ts';
import { gridOf, groupAt, groups, range, turnGroups } from '../src/schema/book-times-groups.ts';
import { houseAt, landing, stoneAt, triangleAt, tripleAt, tripleEnd } from '../src/schema/book-times-motion.ts';
import { timesTasks } from '../src/schema/book-times-tasks.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const all = range(20).flatMap(i => pageZones(i + 15));
const zones = all.filter(timesLessonPlan);
assert.equal(all.length, 66);
assert.equal(all.flatMap(z => pageParts(z)).length, 332);
assert.deepEqual(new Set(zones.map(z => timesLessonPlan(z)!.task)), new Set(timesTasks));
assert.deepEqual(all.filter(z => !timesLessonPlan(z)), ['19-1.3', '29-1.1']);
const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
const open = new Set(['11-2/3', '15-1.1/2', '26-2/0', '26-2/1', '27-1.1/2', '27-1.5/3']);
const table = new Set<number>(), rhymes = new Set<number>();

for (const zone of all) {
  for (const [i, part] of pageParts(zone).entries()) {
    const steps = frames(zone, i), key = zone + '/' + i;
    assert.ok(steps.length >= 2 && steps.at(-1)?.demo?.length, key);
    const cues = steps.flatMap(f => [f.speech, ...(f.counts ?? [])]);
    assert.ok(cues.every(Boolean), key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(cues)], key);
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      const { picture: p, action } = frame;
      assert.doesNotMatch(frame.summary + frame.speech + (frame.counts ?? []).join(''), /NaN|Infinity|undefined/, key);
      assert.doesNotMatch(frame.summary, /向[左右]滑|向右挪|点一下|点这里|拖过去/, key);
      assert.equal(p.kind, timesLessonPlan(zone) ? 'timesLesson' : 'arithmetic');
      if (p.kind === 'timesLesson') {
        const shown = frame.demo && !open.has(key) ? [...part.cells] : [];
        if (key === '16-3/1' && frame.demo) shown.push('21.16-格17');
        if (key === '29-1.3/1') shown.push(pageParts(zone)[0].cells[1]);
        if (key === '29-1.5/1' && frame.demo) shown.push(pageParts(zone)[0].cells[3]);
        assert.deepEqual(revealedAnswers(part, step), shown, key);
      }
      if (frame.demo) {
        assert.equal(step, steps.length - 1);
        assert.equal(action, undefined);
        continue;
      }
      assert.ok(action && !frame.ms, key);
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to]) {
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, key);
      }
      if (p.kind !== 'timesLesson') continue;
      if (p.display === 'groups') {
        const g = step ? turnGroups(p) : p;
        assert.ok(g.start >= 0 && g.start < g.end && g.end <= g.sizes.length);
        assert.equal(g.labels.length, g.sizes.length);
        assert.deepEqual(action.from, groupAt(g, g.start));
        if (action.gesture === 'tap') assert.equal(g.start + 1, g.end);
        else assert.deepEqual(action.to, groupAt(g, g.end - 1));
        assert.deepEqual(frame.counts, g.labels.slice(g.start, g.end));
        if (step) {
          assert.ok(p.turn);
          const a = gridOf(p)!, b = gridOf(g)!;
          assert.deepEqual([a.cols, a.rows], [b.cols, b.rows]);
          assert.deepEqual(range(a.cols).map(a.x), range(b.cols).map(b.x));
          assert.deepEqual(range(a.rows).map(a.y), range(b.rows).map(b.y));
        }
      } else if (p.display === 'table' && !step && part.cells.length) {
        const { row, col } = p;
        const slot = row * 10 + col;
        assert.ok(row > 0 && col > 0 && row <= 6 && col <= 6);
        if (p.masks) {
          assert.ok(col <= row && (i === 23 || !rhymes.has(slot)));
          assert.deepEqual(action.from, rhymeAt(row, col));
          assert.deepEqual(demo(zone, i), [multiplicationFact(row, col)]);
          rhymes.add(slot);
        } else {
          assert.ok(row * col > 2 && !table.has(slot));
          assert.ok(action.gesture === 'swipe');
          assert.deepEqual(action.to, cellAt(row, col));
          assert.deepEqual(steps[1].action!.from, cellAt(0, col));
          assert.deepEqual(demo(zone, i), [product(row, col)]);
          table.add(slot);
        }
      } else if (p.display === 'jump') {
        assert.deepEqual(action, { gesture: 'swipe', from: landing(p.jumps - 1), to: landing(p.jumps) });
        assert.equal(frame.counts?.length, p.stride);
        assert.equal(steps.at(-1)?.caption, multiplicationFact(p.stride, p.jumps));
      }
    }
  }
}
assert.equal(table.size, 33);
const slots = range(6).flatMap(r => range(6).map(c => [r + 1, c + 1]));
const grid = timesLessonPlan('24-1.1');
assert.ok(grid?.task === 'table');
assert.deepEqual(slots.filter(([r, c]) => printedProduct(grid.material.printed, r, c)), [[1, 1], [1, 2], [2, 1]]);
assert.equal(rhymes.size, 21);

assert.deepEqual(frames('12-2.2', 1)[0].counts, [...'一二三四五六七八']);
assert.deepEqual(frames('12-2.2', 2)[0].counts, ['三', '六', '九', '十二', '十五', '十八', '二十一', '二十四']);
assert.deepEqual(demo('13-1', 3), ['4 × 6 = 24', '6 × 4 = 24']);
for (const [i, target] of [0, 1, 1, 2, 2, 3, 3, 3].entries())
  assert.deepEqual(frames('14-1.1', i)[0].action, { gesture: 'drag', from: [400, 65], to: houseAt(target) });
const shift = timesLessonPlan('15-1.2');
assert.ok(shift?.task === 'triangles');
for (const i of [0, 1]) assert.deepEqual(frames('15-1.2', 1)[i].action, { gesture: 'drag', from: triangleAt(shift.material, 3, i), to: triangleAt(shift.material, 0, i) });
assert.deepEqual(demo('16-1', 6), ['二五一十', '5 × 2 = 10', '2 × 5 = 10']);
assert.deepEqual(demo('17-2', 6), ['四四十六', '4 × 4 = 16']);
assert.deepEqual(demo('19-1.2', 2), ['1 × 2 = 2', '2 × 1 = 2']);
for (const [i, route] of [[0, 1, 6], [2, 5, 7], [3, 8, 10], [4, 9, 11]].entries())
  assert.deepEqual(frames('20-1.1', i + 1).slice(0, 3).map(f => f.action?.from), route.map(stoneAt));
for (const i of range(5)) {
  assert.deepEqual(frames('20-1.2', i)[0].action, { gesture: 'swipe', from: tripleAt(17, i, 0), to: tripleAt(17, i, 3 * (i + 1) - 1) });
  for (const r of range(6)) {
    assert.equal(tripleEnd(3, r, i, -1), -1);
    assert.equal(tripleEnd(3, r, i, 1), r === i ? 3 * (i + 1) - 1 : -1);
  }
}
assert.deepEqual(demo('21-2', 1), ['3 × 4 + 1 = 13']);
assert.deepEqual(demo('23-1.2', 3), ['6 × 4 − 1 = 23（个）']);
assert.deepEqual([0, 1].map(i => demo('23-1.4', i)[0]), ['5 × 5 − 2 = 23（个）', '6 × 4 − 2 = 22（个）']);
assert.deepEqual(frames('24-2.1', 3).slice(0, 3).map(f => f.counts?.at(-1)), ['十六条腿', '二十条腿', '二十四条腿']);
assert.deepEqual(demo('26-2', 0), ['买 4 个笔袋要多少钱？']);
assert.deepEqual(demo('26-2', 1), ['6 × 4 = 24（元）']);
assert.deepEqual([0, 1].map(i => demo('27-1.4', i)[0]), ['3 + 4 = 7（束）', '6 × 4 = 24（朵）']);
assert.deepEqual(demo('28-1.2', 23), ['四六二十四']);
assert.deepEqual(frames('28-1.2', 0)[0].counts, ['一三', '二三', '三三']);
for (const i of [0, 22, 24, 25]) {
  const intro = JSON.stringify(frames('28-1.2', i));
  for (const [r, c] of slots) assert.ok(!intro.includes(multiplicationFact(r, c)) && !intro.includes(product(r, c)));
}
for (const [zone, i, result] of [
  ['21-3', 1, /二十四|24/], ['22-3.1', 3, /十八|18/], ['23-1.2', 2, /二十三|23/],
  ['23-1.3', 9, /二十四|24/], ['27-1.2', 0, /二十四|24/], ['29-1.4', 0, /十|10/],
] as const) {
  for (const f of frames(zone, i)) assert.doesNotMatch([f.summary, f.speech, ...f.counts ?? []].join(' '), result, zone);
}
assert.deepEqual(demo('29-1.3', 1), ['25 + 25 = 50（元）']);
assert.deepEqual(demo('29-1.5', 1), ['30 + 6 + 6 = 42（条）']);

// 同一数卡布局可以从中间接着数，改计数配音不影响图上前一组的累计数。
const cards = groups('数卡', [4, 4, 4], { start: 1 });
const [continued, done] = renderLayout(cards, {
  kind: 'lesson', hit: '接着数', title: '再添两张数卡',
  frames: [
    { phase: 'group', gesture: 'swipe', caption: '从四接着数', speech: '每次加四。', counts: ['到八', '到十二'], ms: 0 },
    { phase: 'fill', caption: '三张卡', speech: '三个四是十二。', demo: ['4 + 4 + 4 = 12'], ms: 1200 },
  ],
});
assert.ok(continued.picture.kind === 'timesLesson' && continued.picture.display === 'groups');
assert.deepEqual(continued.picture.labels, ['四', '八', '十二']);
assert.deepEqual(continued.counts, ['到八', '到十二']);
assert.equal(done.summary, '再添两张数卡，三张卡，4 + 4 + 4 = 12');
