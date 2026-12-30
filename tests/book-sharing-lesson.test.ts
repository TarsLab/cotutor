/**
 * 沿表内除法的书页入口逐问核对手势、读数与帮助记录。单独点后几轮也要从正确的盘子开始，
 * 反向连线和开放题的示范不能多揭开一格答案。
 */
import { lessonFrames, pageCues } from './_book-current.ts';
import assert from 'node:assert/strict';
import { sharingLessonPlan } from '../src/schema/book-activity.ts';
import { type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { renderLayout } from './_book-frames.ts';
import { revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { operatorCard } from '../src/schema/book-sharing-cards.ts';
import { setCenter, sugarAt } from '../src/schema/book-sharing-lesson.ts';
import { dealLayout } from '../src/schema/book-sharing-steps.ts';
import { sharingTasks } from '../src/schema/book-sharing-tasks.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const demo = (zone: string, i: number) => frames(zone, i).at(-1)!.demo!;
const zones = Array.from({ length: 19 }, (_, i) => pageZones(35 + i)).flat().filter(sharingLessonPlan);
assert.deepEqual(zones.map(z => sharingLessonPlan(z)!.task), sharingTasks);
assert.equal(zones.flatMap(z => pageParts(z)).length, 140);
for (const zone of zones) {
  const { task } = sharingLessonPlan(zone)!;
  for (const part of pageParts(zone)) {
    const steps = lessonFrames(zone, part.start);
    assert.ok(steps.length >= 2 && steps.at(-1)?.demo?.length, part.key);
    const cues = steps.flatMap(f => [f.speech, ...f.counts ?? []]);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(cues)], part.key);
    for (const [step, frame] of steps.entries()) {
      const { picture, action } = frame;
      assert.equal(frame.step, step);
      assert.ok(picture.kind === 'sharingLesson' && frame.speech && frame.caption, part.key);
      assert.doesNotMatch(frame.summary + frame.speech + (frame.counts ?? []).join(' '), /NaN|Infinity|undefined/, part.key);
      const open = task === 'stories' || task === 'divideDots';
      const shown = frame.demo && !open ? [...part.cells] : [];
      if (part.key === '45.40-1/0' && frame.demo) shown.push('45.40-格2');
      if (part.key === '46.41-2/0' && frame.demo) shown.push('46.41-格2');
      assert.deepEqual(revealedAnswers(part, step), shown, part.key);
      if (frame.demo) {
        assert.equal(step, steps.length - 1);
        assert.equal(action, undefined);
        continue;
      }
      assert.ok(action && !frame.ms, part.key);
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to]) {
        assert.ok(x > 20 && x < 780 && y > 20 && y < 320, part.key);
      }
      if (picture.display === 'sets') {
        const { sizes, columns, labels, first, end } = picture;
        assert.ok(sizes.length % columns === 0 && sizes.every(size => size > 0) && labels.length >= end);
        const from = sizes.findIndex((_, i) => setCenter(picture, i).every((v, axis) => v === action.from[axis]));
        const to = Math.min(end, from + columns - from % columns);
        assert.ok(from >= first && from < end, part.key);
        if (to === from + 1) assert.equal(action.gesture, 'tap');
        else {
          assert.ok(action.gesture === 'swipe');
          assert.deepEqual(action.to, setCenter(picture, to - 1));
          assert.deepEqual(frame.counts, labels.slice(from, to));
        }
      } else if (picture.display === 'deal') {
        const { total, parts, begin, end } = picture;
        const { source, slot, each } = dealLayout(total, parts);
        assert.ok(Number.isInteger(each) && end <= each && steps.length === end - begin + 1);
        assert.ok(action.gesture === 'drag');
        const piece = Array.from({ length: total }, (_, i) => i).find(i => source(i)[0] === action.from[0]);
        assert.ok(piece !== undefined && Math.floor(piece / parts) === begin + step, part.key);
        assert.deepEqual(action.to, slot(piece));
      }
    }
  }
}

assert.deepEqual(frames('31-1', 4).slice(0, 2).map(f => f.action), [0, 1].map(i =>
  ({ gesture: 'drag', from: sugarAt(2, 3 - i), to: sugarAt(i, 1) })));
assert.deepEqual(frames('32-3', 3).flatMap(f => f.counts ?? []), ['一盒', '两盒', '三盒', '四盒']);
assert.deepEqual([0, 1, 2].map(i => frames('33-1', i + 1)[0].action), frames('33-1', 0).slice(0, 3).map(f => f.action));
assert.deepEqual(demo('33-1', 4), ['3 × 6 = 18（个）']);
assert.deepEqual([0, 1, 2].map(i => demo('35-1', i)[0]), ['左图留空。', '中图画钩。', '右图留空。']);
assert.deepEqual(frames('36-2', 1)[0].counts, ['十六', '二十', '二十四']);
assert.deepEqual(frames('37-3', 1)[0].counts, ['十五', '除以', '五', '等于', '三']);
assert.deepEqual([0, 1, 2].map(i => demo('40-2', i)[0]), ['5 × 6 = 30（根）', '30 ÷ 5 = 6（捆）', '30 ÷ 6 = 5（根）']);
assert.deepEqual(frames('40-5', 0).slice(0, 3).map(f => f.action?.gesture), ['swipe', 'tap', 'tap']);
assert.deepEqual([0, 1].map(i => demo('46-1', i)[0]), ['6 ÷ 2 = 3（组）', '6 ÷ 2 = 3（个）']);
for (const [zone, reverse] of [['47-2', [2, 3]], ['48-3', [4, 5, 3]]] as const) {
  reverse.forEach((index, i) => {
    const first = frames(zone, i)[0].action;
    assert.ok(first?.gesture === 'drag');
    assert.deepEqual(frames(zone, index)[0].action, { gesture: 'drag', from: first.to, to: first.from });
  });
}
for (const i of [4, 5]) assert.equal(frames('47-2', i)[0].action?.gesture, 'tap');
assert.deepEqual([0, 1, 2].map(i => demo('47-3', i)[0]), ['12 ÷ 2 = 6（份）', '30 ÷ 5 = 6', '25 ÷ 5 = 5（个）']);
assert.deepEqual(demo('48-1', 1), ['30 ÷ 5 = 6（个）']);
for (const [zone, answers] of [['47-4', '÷÷÷−+×÷×÷'.split('')], ['47-5', ['4', '18', '4', '4', '6', '5']]] as const) {
  answers.forEach((answer, i) => {
    const p = frames(zone, i)[0].picture;
    assert.ok(p.kind === 'sharingLesson' && p.display === 'blank');
    assert.equal(p.answer, answer);
    assert.equal(p.line[p.at], answer);
    assert.equal(demo(zone, i)[0], p.line.join(' '));
  });
}
assert.deepEqual(demo('48-4', 0), ['3 × 4 = 12']);
assert.deepEqual(demo('48-4', 1), ['12 ÷ 3 = 4', '12 ÷ 4 = 3']);

// 同一张运算符卡可以换讲法。图上的提示来自正在播放的首帧，换稿不能改动先前的定格。
const card = operatorCard([12, 4, 3]);
const entry: LessonEntry = {
  kind: 'lesson', hit: '选运算符', title: '怎样得到三？',
  frames: [
    { phase: 'ready', gesture: 'tap', caption: '看得数', speech: '右边是三。', ms: 0 },
    { phase: 'move', gesture: 'drag', caption: '试一试', speech: '试试除法。', ms: 0 },
    { phase: 'fill', caption: '核对', speech: '十二除以四等于三。', demo: ['12 ÷ 4 = 3'], ms: 1500 },
  ],
};
const before = renderLayout(card, entry)[0];
entry.frames[0].speech = '十二里面有几个四？';
const after = renderLayout(card, entry)[0];
assert.ok(before.picture.kind === 'sharingLesson' && before.picture.display === 'blank');
assert.equal(before.picture.clue, '右边是三。');
assert.deepEqual(after.picture, { ...before.picture, clue: '十二里面有几个四？' });
assert.deepEqual(after.action, before.action);
