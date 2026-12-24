/**
 * 小导游的逐问跟学。按书上校园图核对转身、转牌、两条路线和读图手势。
 * 除了首次写出的字，也要记下复习图中重新展示的答格。
 */
import assert from 'node:assert/strict';
import { campusPlan } from '../src/schema/book-activity.ts';
import { floorLayout } from '../src/schema/book-campus-enquiry.ts';
import { directionAt } from '../src/schema/book-campus-material.ts';
import { campusAt, cardAt, crossAt } from '../src/schema/book-campus-points.ts';
import { campusTasks } from '../src/schema/book-campus-tasks.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { drag, swipe, tap } from '../src/schema/book-lesson-story.ts';
import { routeTurnDelta } from '../src/schema/book-route-moves.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = [54, 55, 56, 57, 58, 59].flatMap(pageZones).filter(z => campusPlan(z));
assert.equal(zones.length, 11);
assert.deepEqual(new Set(zones.map(z => campusPlan(z)!.task)), new Set(campusTasks));
assert.equal(zones.flatMap(pageParts).length, 59);
const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const picture = (zone: string, i: number) => {
  const p = frames(zone, i)[0].picture;
  assert.ok(p.kind === 'campus');
  return p;
};
const shown = (zone: string, i: number, step = frames(zone, i).length - 1) => {
  const p = campusPlan(zone)!, ids = p.groups.flat().map(cell => p.page + '.' + cell);
  return revealedAnswers(pageParts(zone)[i], step)!.map(cell => ids.indexOf(cell));
};
const speech = (zone: string, i: number) => frames(zone, i).at(-1)!.speech;

for (const zone of zones) {
  const plan = campusPlan(zone)!;
  for (const [i, part] of pageParts(zone).entries()) {
    const steps = frames(zone, i), key = zone + '/' + i;
    assert.ok(steps.length >= 2, key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(steps.map(f => f.speech))], key);
    const previous = new Set<number>();
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      assert.equal(frame.picture.kind, 'campus');
      assert.ok(frame.speech, key);
      assert.doesNotMatch(frame.summary, /向[左右]滑|向右挪|点一下|点这里|拖过去|NaN|undefined/, key);
      const cells = shown(zone, i, step);
      assert.ok(cells.every(c => c >= 0) && cells.length === new Set(cells).size, key);
      for (const c of previous) assert.ok(cells.includes(c), key);
      for (const c of cells) previous.add(c);
      if (plan.task === 'host' || plan.task === 'research' || plan.task === 'record' && i === 6) {
        assert.deepEqual(cells, [], key);
      }
      if (step === steps.length - 1) {
        assert.ok(frame.demo?.length && !frame.action, key);
        assert.ok(plan.fields[i].every(c => cells.includes(c)), key);
        continue;
      }
      const a = frame.action;
      assert.ok(a && !frame.ms && !frame.demo, key);
      for (const [x, y] of a.gesture === 'tap' ? [a.from] : [a.from, a.to]) {
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, key);
      }
      if (a.gesture !== 'tap') assert.ok(Math.hypot(a.from[0] - a.to[0], a.from[1] - a.to[1]) > 36, key);
    }
  }
}

// 图书馆在东、体育馆在西，两次靠教学楼的手都在画面上方。
for (const [i, turn, hand] of [[2, 1, 0], [3, -1, 1]]) {
  const p = picture('49-1', i);
  assert.ok(p.view === 'turn' && p.hand === hand);
  const delta = routeTurnDelta({ mode: 'route', instruction: '转身', map: {
    kind: 'face', places: ['教学楼', '图书馆', '大门', '体育馆'],
  } }, turn);
  assert.deepEqual(p.turns, [0, delta]);
  assert.equal(directionAt((delta + 4) % 4, hand ? 1 : 3), '北');
  assert.deepEqual(frames('49-1', i)[1].action, tap(...crossAt(0, 65)));
  assert.deepEqual(shown('49-1', i, 1), []);
}
assert.deepEqual(shown('49-1', 4), [0, 1]);
assert.deepEqual(shown('49-1', 5), [2]);
assert.match(speech('50-1', 1), /大约.*东/);
assert.match(speech('50-1', 3), /红色针尖指北/);
assert.deepEqual(shown('50-1', 2, 0), [0]);
assert.deepEqual(shown('50-1', 2, 2), [0, 1, 2]);
assert.deepEqual(shown('50-2', 4, 1), [3]);
assert.deepEqual(shown('50-2', 5), [5, 6]);

// 纸牌向左转，右边的字移到上面；朝向东的人没有跟着转。
for (const [zone, i, expected] of [['50-3', 2, '东'], ['51-1', 6, '南'], ['51-2', 2, '北']] as const) {
  const p = picture(zone, i);
  assert.ok(p.view === 'card' && p.spin === -1);
  const delta = routeTurnDelta({ mode: 'route', instruction: '转牌', map: { kind: 'compass', top: p.tops[0] } }, p.spin);
  assert.equal(directionAt(p.tops[0], delta), expected);
  assert.deepEqual(frames(zone, i).at(-2)!.action, drag(cardAt(1), cardAt(0)));
}
for (const [i, side] of [1, 0, 3, 2].entries()) {
  const p = picture('51-1', i + 1);
  assert.ok(p.view === 'card');
  assert.deepEqual(p.targets, [side]);
  assert.equal(directionAt(p.tops[0], side), '南');
  assert.equal(directionAt(p.tops[0], p.known[0]), '东');
  assert.deepEqual(shown('51-1', i + 1, 0), []);
}
assert.deepEqual(shown('50-3', 1, 1), [0, 2]);
assert.deepEqual(shown('50-3', 1, 2), [0, 2, 1]);
assert.deepEqual(shown('51-1', 5, 0), [0, 1]);
assert.deepEqual(shown('51-1', 6, 0), [0]);
assert.deepEqual(shown('51-1', 6), [0, 1]);
assert.deepEqual(shown('51-1', 7, 0), []);
assert.deepEqual(shown('51-1', 7, 2), [2, 4, 6]);
assert.deepEqual(shown('51-2', 1, 1), [0, 1]);

const walk = (i: number) => {
  const p = picture('52-1', i);
  assert.ok(p.view === 'walk');
  assert.equal(p.placement, i < 2);
  if (!p.placement) p.path.slice(1).forEach((to, j) =>
    assert.deepEqual(frames('52-1', i)[j].action, swipe(campusAt(p.path[j]), campusAt(to))));
  return p.path.map(id => p.sites[id].name);
};
assert.deepEqual([...walk(0), ...walk(1)], ['大门', '操场', '教学楼', '多功能厅', '图书馆']);
assert.deepEqual([...walk(2), ...walk(3).slice(1)], ['大门', '操场', '教学楼', '多功能厅']);
assert.deepEqual(walk(4), ['大门', '操场', '图书馆']);
assert.deepEqual(shown('52-1', 1, 2), [1, 2]);
assert.deepEqual(shown('52-1', 2, 1), [5]);
assert.deepEqual(shown('52-1', 4, 1), [8]);

const nature = campusPlan('53-2')!, diagram = campusPlan('54-1')!;
assert.ok(nature.task === 'clues' && diagram.task === 'floor');
const clues = nature.material.items, floor = diagram.material.items, { point: floorPoint } = floorLayout(diagram.material);
clues.forEach(({ ask }, i) => assert.equal(frames('53-2', i + 1)[0].title, ask));
assert.match(speech('53-2', 1), /北半球.*北极星.*大约是北/);
assert.match(speech('53-2', 2), /遮挡.*核对/);
assert.match(speech('53-2', 3), /不同时间/);
assert.match(speech('53-2', 4), /指南针核对/);
floor.forEach(({ ask }, i) => {
  assert.equal(frames('54-1', i)[0].title, ask);
  assert.deepEqual(shown('54-1', i), [i]);
});
assert.deepEqual(frames('54-1', 1)[0].action, tap(...floorPoint.north));
assert.deepEqual(frames('54-1', 3)[0].action, swipe(floorPoint.corridor, floorPoint.exit));
assert.match(speech('54-1', 5), /南门.*三角标北/);
