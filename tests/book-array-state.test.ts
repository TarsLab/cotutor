/** 第 81、82 页的方格分组。核对孩子圈选、取消和换方向的先后，老师要能看回每步当时的图和帮助。 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { gridLabels, gridMode, gridStart } from '../src/chalk/kit/book-cut.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: PageSource = {
  kind: 'book', id: '数学.pdf#86', src: '数学.pdf', title: '表内乘除法', pages: [86, 87], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0, 1000] },
};
const q: BookPractice = { page: 86, zone: '81-2', box: [102, 138, 833, 341], start: 0 };
const next = { ...q, page: 87, zone: '82-1' };
const key = practiceKey(q), revision = '0123456789abcdef';
const ready = lessonStep(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } }), { t: 'practice', question: q });
const step = (l: Lesson, action: BookCutAction, at = key) => lessonStep(l, { t: 'cut', key: at, revision, action });
const state = (l: Lesson, at = key) => lessonPage(l)!.kid.cuts![at];
const roundTrip = (l: Lesson) => LessonSchema.parse(JSON.parse(JSON.stringify(l)));
const tool = { mode: 'array', height: 8, width: 7 } as const;
const band = (axis: 'row' | 'column', index: number) => ({ op: 'band', axis, index } as const);
const open = BookCutActionSchema.parse({ op: 'open', mode: 'array' });
const start = step(ready, { op: 'open', mode: 'array', tool });
const blank = { axis: null, bands: [] };
assert.equal(gridLabels.array, '圈一圈');
assert.equal(gridMode(gridStart(tool)), 'array');
assert.deepEqual(state(start).pose, blank);
assert.equal(step(start, { op: 'reset' }), start);
assert.equal(step(ready, open), ready);
assert.equal(step(ready, { op: 'open', mode: 'rows', tool }), ready);
for (const size of [{ height: 1 }, { width: 11 }, { height: 2.5 }, { each: 5 }])
  assert.equal(step(ready, { op: 'open', tool: { ...tool, ...size } }), ready);
assert.deepEqual(BookCutActionSchema.parse(band('column', 9)), band('column', 9));
for (const input of [{ op: 'open', mode: 'array', tool }, { op: 'band', index: 1 }, { op: 'band', axis: 'row' },
  { op: 'band', axis: null, index: 1 }, { op: 'band', axis: 'line', index: 1 }, { ...band('row', 0), bands: [0] },
  band('row', -1), band('column', .5), band('row', 10)]) assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('孩子端只能报本次所点的方向和编号，不能改题设或直接给出圈法', true);

{
  const one = step(start, band('column', 6));
  const two = step(one, band('column', 0));
  const removed = step(two, band('column', 6));
  const added = step(removed, band('column', 6));
  assert.deepEqual(state(two).pose, { axis: 'column', bands: [6, 0] });
  assert.deepEqual(state(removed).pose, { axis: 'column', bands: [0] });
  assert.deepEqual(state(added).pose, { axis: 'column', bands: [0, 6] });
  const cleared = step(removed, band('column', 0));
  assert.deepEqual(state(roundTrip(cleared)).actions.at(-1), { ...band('column', 0), pose: blank });
  const rows = step(added, band('row', 0));
  assert.deepEqual(state(rows).pose, { axis: 'row', bands: [0] });
  assert.deepEqual(state(step(roundTrip(rows), { op: 'undo' })).pose, state(added).pose);
  const reset = step(rows, { op: 'reset' });
  assert.deepEqual(state(reset).pose, blank);
  assert.deepEqual(state(step(reset, { op: 'undo' })).pose, state(rows).pose);
  check('圈列后取消再圈记新顺序，换行只留新圈，撤回恢复原方向与顺序', true);
}

{
  const hint = { t: 'guided', key, method: '换方向', help: 'hint' } as const;
  const first = step(start, band('column', 0));
  const during = step(lessonStep(first, hint), band('row', 0));
  const after = step(lessonStep(during, { ...hint, done: true }), band('row', 7));
  const closed = step(after, { op: 'close' });
  assert.equal(step(closed, band('column', 1)), closed);
  const reopened = step(roundTrip(closed), open);
  assert.deepEqual(state(reopened).actions, [
    { ...band('column', 0), pose: { axis: 'column', bands: [0] } },
    { ...band('row', 0), pose: { axis: 'row', bands: [0] }, started: 'hint', visit: { method: hint.method, clip: 'hint', done: false } },
    { ...band('row', 7), pose: { axis: 'row', bands: [0, 7] }, started: 'hint', done: 'hint',
      visit: { method: hint.method, clip: 'hint', done: true } },
  ]);
  assert.deepEqual(state(step(reopened, { op: 'undo' })).pose, state(during).pose);
  check('同一编号也能横竖换向，收起重开保留提示前、提示中和听完后各自圈的组', true);
}

{
  for (const action of [band('row', 8), band('column', 7), band('row', -1), band('column', .5), { op: 'row', row: 2 }] as const)
    assert.equal(step(start, action), start);
  const old = step(ready, { op: 'open', mode: 'rows' });
  assert.equal(step(old, band('row', 0)), old);
  assert.equal(lessonStep(start, { t: 'cut', key, revision: 'f'.repeat(16), action: band('row', 2) }), start);
  const last = step(start, band('row', 7));
  const other = lessonStep(last, { t: 'practice', question: next }), otherKey = practiceKey(next);
  assert.equal(step(other, band('column', 1)), other);
  let l = step(other, { op: 'open', tool: { mode: 'array', height: 6, width: 9 } }, otherKey);
  assert.equal(step(l, band('row', 6), otherKey), l);
  assert.equal(step(l, band('column', 9), otherKey), l);
  for (const axis of ['column', 'row', 'column'] as const) {
    const bands = Array.from({ length: axis === 'row' ? 6 : 9 }, (_, i) => i);
    for (const index of bands) l = step(l, band(axis, index), otherKey);
    assert.deepEqual(state(l, otherKey).pose, { axis, bands });
  }
  const saved = roundTrip(l), second = state(saved, otherKey);
  assert.equal(second.moves, 24);
  assert.equal(second.history.length, 20);
  assert.equal(second.actions.length, 20);
  assert.deepEqual(state(saved), state(last));
  check('八行七列和六行九列各自限界，不串题、不套用点排，保留最近二十步', true);
}

{
  for (const corrupt of [
    { pose: { axis: null, bands: [1] } }, { pose: { axis: 'row', bands: [] } }, { pose: { axis: 'row', bands: [2, 2] } },
    { history: [{ axis: 'column', bands: [7] }] }, { history: [{ rows: [0] }] },
    { actions: [{ ...band('column', 7), pose: blank }] }, { actions: [{ op: 'band', index: 0, pose: blank }] },
    { actions: [{ op: 'reset', axis: 'row', pose: blank }] }, { actions: [{ ...band('row', 0), pose: { axis: 'column', bands: [0] } }] },
  ]) {
    const invalid = structuredClone(start);
    Object.assign(state(invalid), corrupt);
    assert.ok(!LessonSchema.safeParse(invalid).success);
  }
  check('存档、撤回记录与动作都不允许混入越界、重复、缺方向或方向相反的圈法', true);
}
done();
