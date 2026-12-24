/**
 * 厘米和米的逐问跟学。按原图核对尺子、物体、动作和配音的端点，
 * 实物观察不预设读数，复习和分步示范只登记已经给出的帮助。
 */
import assert from 'node:assert/strict';
import { lengthLessonPlan } from '../src/schema/book-activity.ts';
import { crossingMap, range, rectangle, swipe, tick, type Point } from '../src/schema/book-distance-board.ts';
import { bodyLayouts, distanceLayouts, distanceTasks } from '../src/schema/book-distance-tasks.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = range(13).flatMap(i => pageZones(i + 60));
assert.equal(zones.length, 44);
assert.equal(zones.flatMap(pageParts).length, 207);
assert.deepEqual(new Set(zones.map(z => lengthLessonPlan(z)?.task)), new Set(distanceTasks.filter(task => !Object.hasOwn(bodyLayouts, task))));
const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const items = (zone: string, i: number) => {
  const p = frames(zone, i)[0].picture;
  assert.ok(p.kind === 'distance');
  return p.items;
};
const rulers = (zone: string, i: number) => items(zone, i).filter(o => o.type === 'ruler');
const shown = (zone: string, i: number, step = frames(zone, i).length - 1) => {
  const p = lengthLessonPlan(zone)!, ids = p.groups.flat().map(id => p.page + '.' + id);
  return revealedAnswers(pageParts(zone)[i], step)!.map(id => ids.indexOf(id));
};
const length = ([x, y]: Point, [u, v]: Point) => Math.hypot(x - u, y - v);

for (const zone of zones) {
  const plan = lengthLessonPlan(zone)!;
  for (const [i, part] of pageParts(zone).entries()) {
    const steps = frames(zone, i), key = zone + '/' + i;
    assert.ok(steps.length >= 2, key);
    const cues = steps.flatMap(f => [f.speech, ...f.counts ?? []]);
    assert.ok(cues.every(c => c && !/undefined|NaN/.test(c)), key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(cues)], key);
    assert.deepEqual(shown(zone, i, 0), [], key);
    assert.ok(items(zone, i).length > 0, key);
    const seen = new Set<number>();
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      assert.doesNotMatch(frame.summary, /向[左右]滑|向右挪|点一下|点这里|拖过去|NaN|undefined/, key);
      const p = frame.picture;
      assert.ok(p.kind === 'distance');
      const cells = shown(zone, i, step);
      assert.ok(cells.every(c => c >= 0) && cells.length === new Set(cells).size, key);
      for (const c of seen) assert.ok(cells.includes(c), key);
      for (const c of cells) seen.add(c);
      if (distanceLayouts[plan.task].mode === 'observe') assert.deepEqual(cells, [], key);
      if (step === steps.length - 1) {
        assert.ok(frame.demo?.length && !frame.action && frame.speech, key);
        assert.ok(plan.fields[i].every(c => cells.includes(c)), key);
        if (distanceLayouts[plan.task].notes > 0) assert.doesNotMatch(frame.demo.join(''), /\d/, key);
        continue;
      }
      const a = frame.action;
      assert.ok(a && !frame.ms && !frame.demo, key);
      if (p.traces[step]) assert.deepEqual(p.traces[step], a, key);
      for (const [x, y] of a.gesture === 'tap' ? [a.from] : [a.from, a.to]) {
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, key);
      }
      if (a.gesture !== 'tap') assert.ok(length(a.from, a.to) >= 40, key);
    }
  }
}

// 非零起点：读数到四的蜡笔只有三厘米，从二到八的纸条有六厘米。
for (const [zone, i, a, b] of [
  ['56-1', 7, 0, 5], ['57-2', 2, 0, 8], ['59-4', 1, 0, 4], ['59-4', 3, 1, 4], ['60-1', 2, 1, 5],
  ['66-1', 1, 0, 3], ['66-1', 3, 2, 8],
] as const) {
  const scale = rulers(zone, i)[0], o = items(zone, i).find(v => v.type === 'piece')!;
  assert.deepEqual([o.x, o.y + o.h], tick(scale, a));
  assert.deepEqual([o.x + o.w, o.y + o.h], tick(scale, b));
  assert.deepEqual(frames(zone, i).at(-2)!.action, swipe(tick(scale, a), tick(scale, b)));
  assert.deepEqual(frames(zone, i).at(-2)!.counts, [...'一二三四五六七八'].slice(0, b - a));
}
const left = rulers('57-3', 1)[0], tilted = rulers('57-3', 3)[0];
assert.ok(left.move!.from[0] > left.start[0] && left.move!.angle === 0);
assert.ok(tilted.move!.angle < 0 && tilted.angle === 0);
assert.deepEqual(tilted.start, tilted.move!.from);
assert.deepEqual([4, 5, 6].map(i => Math.sign(rulers('61-1', i)[0].angle)), [0, 1, -1]);
assert.equal(rulers('61-1', 4)[0].style, 'blank');
for (const [zone, i] of [['58-1', 4], ['59-3', 1], ['60-3', 0]] as const) {
  const scale = rulers(zone, i)[0];
  assert.equal(scale.end, 100);
  assert.equal(scale.style, 'metre');
  assert.equal(frames(zone, i)[0].counts?.at(-1), '一百');
}
const first = frames('59-3', 0);
assert.deepEqual(first[0].action, swipe([90, 155], [152, 155]));
assert.deepEqual(first[1].action, swipe([90, 155], [710, 155]));
const copyRuler = rulers('62-4', 1)[0], boat = lengthLessonPlan('62-3')!, crossing = lengthLessonPlan('64-4')!;
const shape = lengthLessonPlan('66-3')!, sparse = lengthLessonPlan('67-5')!;
assert.ok(boat.task === 'boat' && crossing.task === 'crossing' && shape.task === 'rectangle' && sparse.task === 'golomb');
const sail = boat.material.points, ant = crossing.material.turns, turtle = crossingMap(crossing.material).parts[0];
const golombTicks = sparse.material.ticks;
assert.deepEqual(frames('62-4', 1)[2].action, swipe(copyRuler.start, tick(copyRuler, 6)));
for (const [i, n] of [3, 5, 10].entries()) {
  const rule = rulers('62-5', i + 1)[0];
  assert.deepEqual(frames('62-5', i + 1)[1].action, swipe(rule.start, tick(rule, n)));
}
for (const [i, pair] of [[0, 2], [0, 1], [1, 2]].entries()) {
  assert.deepEqual(frames('62-3', 0)[i].action, swipe(sail[pair[0]], sail[pair[1]]));
}
assert.deepEqual([1, 2, 3].map(i => frames('62-2', i).length - 1), [4, 3, 4]);
assert.deepEqual([1, 2, 3].map(i => frames('67-1', i).length - 1), [5, 6, 5]);
assert.deepEqual([0, 1, 2].map(i => frames('59-2', i)[0].counts!.length), [9, 8, 8]);
// 旗杆旁的十份身高要和旗杆等高，不能把另一幅放大图的人物拿来当标尺。
const poleScene = items('63-1', 3).filter(o => o.type === 'piece');
const flagpole = poleScene.find(o => o.name === '旗杆')!;
const children = poleScene.filter(o => o.name === '小朋友').sort((a, b) => a.y - b.y);
assert.equal(children.length, 10);
assert.deepEqual(frames('63-1', 3)[0].counts, [...'一二三四五六七八九十']);
for (const [i, child] of children.entries()) {
  assert.ok(Math.abs(child.y - (flagpole.y + i * flagpole.h / 10)) < 1e-6);
  assert.equal(child.h, flagpole.h / 10);
}
assert.equal(length(turtle[0], turtle[1]) / 80, 6);
assert.deepEqual(ant.slice(1).map((b, i) => Math.round(length(ant[i], b) / 80)), [2, 3, 2]);
for (const [i, pair] of [[0, 1], [3, 2], [0, 3], [1, 2]].entries()) {
  const scale = rulers('66-3', 3)[i], corners = rectangle(shape.material, true).points;
  assert.ok(length(scale.start, corners[pair[0]]) < 1e-6);
  assert.ok(length(tick(scale, 2), corners[pair[1]]) < 1e-6);
}
for (const [i, [a, b]] of [[0, 1], [4, 6], [1, 4], [0, 4], [1, 6], [0, 6]].entries()) {
  const scale = rulers('67-5', i + 1)[0];
  assert.equal(scale.style, 'sparse');
  assert.ok(golombTicks.includes(a) && golombTicks.includes(b));
  assert.deepEqual(frames('67-5', i + 1)[1].action, swipe(tick(scale, a), tick(scale, b)));
}
for (const [z, units] of [
  ['63-2', ['厘米', '米', '厘米']],
  ['64-3', ['厘米', '厘米', '米', '米']],
  ['67-2', ['厘米', '厘米', '米', '厘米', '米', '米']],
] as const) {
  units.forEach((unit, i) => assert.deepEqual(frames(z, i + 1).at(-1)!.demo, ['填“' + unit + '”。']));
}
assert.deepEqual(shown('56-1', 6), [0]);
assert.deepEqual(shown('59-4', 2), [1]);
assert.deepEqual(shown('60-3', 2, 1), [1]);
assert.deepEqual(shown('62-3', 0, 2), [0, 1]);
assert.deepEqual(shown('62-3', 0), [0, 1, 2, 3]);
assert.deepEqual(shown('62-5', 4, 1), []);
assert.deepEqual(shown('62-5', 4, 3), [0, 1]);
assert.deepEqual(shown('62-5', 4), [0, 1, 2]);
assert.deepEqual(shown('66-3', 3, 2), [4, 5]);
assert.deepEqual(shown('67-4', 2, 1), [0]);
assert.deepEqual(shown('67-4', 2), [0, 1]);
