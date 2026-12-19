/** 第 83 页换乘题的课状态。两种讲法人数相同，老师回看时还要分清孩子何时集中、各舱的人去了哪辆车。 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { gridLabels, gridMode, gridStart, rideLeft } from '../src/chalk/kit/book-cut.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: PageSource = {
  kind: 'book', id: '数学.pdf#88', src: '数学.pdf', title: '表内乘除法', pages: [88], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0] },
};
const q: BookPractice = { page: 88, zone: '换乘题', box: [20, 200, 880, 370], start: 0 };
const key = practiceKey(q), revision = '0123456789abcdef';
const ready = lessonStep(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } }), { t: 'practice', question: q });
const step = (l: Lesson, action: BookCutAction) => lessonStep(l, { t: 'cut', key, revision, action });
const state = (l: Lesson) => lessonPage(l)!.kid.cuts![key];
const roundTrip = (l: Lesson) => LessonSchema.parse(JSON.parse(JSON.stringify(l)));
const pose = (l: Lesson) => {
  const { pose } = state(l);
  assert.ok('cars' in pose);
  return pose;
};
const tool = { mode: 'ride', cabins: 3, each: 4, seats: 2 } as const;
const open = BookCutActionSchema.parse({ op: 'open', mode: 'ride' });
const gather = BookCutActionSchema.parse({ op: 'gather' }), car = BookCutActionSchema.parse({ op: 'car' });
const ride = (l: Lesson, cabin: number, car: number) => step(l, { op: 'ride', cabin, car });
const start = step(ready, { op: 'open', mode: 'ride', tool });
assert.equal(gridLabels.ride, '换一换');
assert.equal(gridMode(gridStart(tool)), 'ride');
assert.deepEqual(pose(start), { gathered: false, cars: [[]] });
assert.equal(step(ready, open), ready);
assert.equal(step(ready, { op: 'open', mode: 'share', tool }), ready);
assert.ok(BookCutActionSchema.safeParse({ op: 'ride', cabin: 4, car: 9 }).success);
for (const input of [{ op: 'open', mode: 'ride', tool }, { op: 'gather', cars: [] }, { op: 'car', car: 0 },
  { op: 'ride', car: 0 }, { op: 'ride', cabin: 0 }, { op: 'ride', cabin: 5, car: 0 }, { op: 'ride', cabin: 0, car: 10 },
  { op: 'ride', cabin: -1, car: 0 }, { op: 'ride', cabin: 0, car: .5 }, { op: 'ride', cabin: 0, car: 0, gathered: true }])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('只接收本次换乘，题设和整车座次不能由孩子端提交', true);

for (const gathered of [false, true]) {
  let l = gathered ? step(start, gather) : start;
  for (let i = 0; i < 12; i++) {
    if (i && i % 2 === 0) l = step(l, car);
    l = ride(l, gathered ? i % 3 : Math.floor(i / 4), Math.floor(i / 2));
  }
  const cars = gathered ? [[0, 1], [2, 0], [1, 2], [0, 1], [2, 0], [1, 2]] : [[0, 0], [0, 0], [1, 1], [1, 1], [2, 2], [2, 2]];
  assert.deepEqual(pose(roundTrip(l)), { gathered, cars });
  assert.equal(state(l).moves, gathered ? 18 : 17);
  assert.deepEqual(rideLeft(tool, pose(l)), [0, 0, 0]);
  assert.equal(step(l, gather), l);
  const extra = step(l, car);
  assert.deepEqual(pose(extra).cars, [...cars, []]);
  assert.equal(ride(extra, 0, 6), extra);
  check(gathered ? '先一起下车再混舱坐满六辆车' : '一舱换两辆，坐完三舱后不能重复集中或多坐一人', true);
}

{
  const first = ride(start, 2, 0);
  const example = { t: 'guided', key, method: '先总数再分组', help: 'example' } as const;
  const together = step(lessonStep(first, example), gather);
  assert.equal(step(together, gather), together);
  assert.deepEqual(rideLeft(tool, pose(together)), [4, 4, 3]);
  const mixed = ride(lessonStep(together, { ...example, done: true }), 0, 0);
  assert.deepEqual(pose(start), { gathered: false, cars: [[]] });
  assert.deepEqual(state(roundTrip(mixed)).actions, [
    { op: 'ride', cabin: 2, car: 0, pose: { gathered: false, cars: [[2]] } },
    { op: 'gather', pose: { gathered: true, cars: [[2]] }, started: 'example', visit: { method: example.method, clip: 'example', done: false } },
    { op: 'ride', cabin: 0, car: 0, pose: { gathered: true, cars: [[2, 0]] }, started: 'example', done: 'example',
      visit: { method: example.method, clip: 'example', done: true } },
  ]);
  const closed = step(step(mixed, car), { op: 'close' });
  assert.equal(ride(closed, 0, 1), closed);
  let back = step(roundTrip(closed), open);
  for (const prior of [mixed, together, first, start]) {
    back = step(back, { op: 'undo' });
    assert.deepEqual(pose(back), pose(prior));
  }
  assert.equal(step(back, { op: 'undo' }), back);
  const reset = step(mixed, { op: 'reset' });
  assert.deepEqual(pose(reset), pose(start));
  assert.deepEqual(pose(step(roundTrip(reset), { op: 'undo' })), pose(mixed));
  check('中途集中保留已坐好的人，区分示范前、播放中、听完后，读档可逐步撤回或重来', true);
}

{
  for (const [cabin, car] of [[3, 0], [-1, 0], [.5, 0], [0, -1], [0, .5], [0, 1]]) assert.equal(ride(start, cabin, car), start);
  const full = ride(ride(start, 1, 0), 1, 0);
  assert.equal(ride(full, 2, 0), full);
  const empty = step(ride(ride(step(full, car), 1, 1), 1, 1), car);
  assert.equal(ride(empty, 1, 2), empty);
  const waiting = step(empty, gather);
  assert.equal(ride(waiting, 1, 2), waiting);
  assert.deepEqual(rideLeft(tool, pose(ride(waiting, 2, 2))), [4, 0, 3]);
  assert.equal(step(start, { op: 'plate' }), start);
  assert.equal(step(start, { op: 'deal', pile: 0, delta: 1 }), start);
  const other = lessonStep(start, { t: 'practice', question: { ...q, start: 1 } });
  assert.equal(step(other, gather), other);
  assert.equal(lessonStep(start, { t: 'cut', key, revision: 'f'.repeat(16), action: car }), start);
  check('本题不能超座、重复用人、指定不存在的车舱或串到另一小问和版本', true);

  for (const corrupt of [
    { pose: { gathered: false, cars: [[0, 0, 1]] } }, { history: [{ gathered: true, cars: [[2, 2], [2, 2], [2]] }] },
    { history: [{ gathered: false, cars: [[3]] }] }, { history: [{ piles: [2] }] },
    { actions: [{ op: 'ride', pose: pose(full), cabin: 0, car: 0 }] }, { actions: [{ op: 'ride', pose: pose(full), car: 0 }] },
    { actions: [{ op: 'gather', pose: pose(full) }] }, { actions: [{ op: 'car', pose: pose(empty), cabin: 1 }] },
  ]) {
    const bad = structuredClone(empty);
    Object.assign(state(bad), corrupt);
    assert.ok(!LessonSchema.safeParse(bad).success);
  }
  check('读档核对当下座次、可撤回的座次和操作记录中的舱号、车号', true);
}

{
  const larger = { ...tool, cabins: 5 };
  let l = step(ready, { op: 'open', mode: 'ride', tool: larger });
  for (let i = 1; i < 10; i++) l = step(l, car);
  assert.equal(step(l, car), l);
  for (let i = 0; i < 20; i++) l = ride(l, i % 5, 9 - i % 10);
  const saved = roundTrip(l);
  assert.deepEqual(rideLeft(larger, pose(saved)), [0, 0, 0, 0, 0]);
  assert.equal(state(saved).moves, 29);
  assert.equal(state(saved).history.length, 20);
  assert.equal(state(saved).actions.length, 20);
  check('允许先添十辆空车再从右往左坐，超过二十步仍保留整幅座次和最近二十步', true);
}
done();
