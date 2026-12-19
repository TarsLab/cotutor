/** 用原件的右图校验切拼几何，并按孩子端上报的次序验课状态。播放讲解和孩子动手要分得清。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { cutGrid, cutStart, cutTiles } from '../src/chalk/kit/book-cut.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const sheet = content.pages.find(p => p.page === 81 && p.printed === 76)!;
const zone = sheet.zones[0].children![2], script = zone.explanation!;
const steps = script.methods[0].steps, start = steps.findIndex(s => s.hit === '右图');
const grid = cutGrid(script, start)!;
assert.equal(grid, script.grids!.右图);
assert.deepEqual(steps.flatMap((_, i) => cutGrid(script, i) ? [i] : []), [start]);
assert.equal(cutGrid(undefined, start), undefined);
const renamed = structuredClone(script);
renamed.methods[0].steps[start].grid!.id = '楼梯';
renamed.grids = { 楼梯: grid };
assert.equal(cutGrid(renamed, start), grid);
delete renamed.methods[0].steps[start].hit;
assert.equal(cutGrid(renamed, start), undefined);
for (const field of ['cells', 'rows', 'line', 'to'] as const) {
  const changed = structuredClone(script), other = changed.grids!.右图;
  if (field === 'cells') other.cut!.cells[0] = 0;
  else if (field === 'rows') other.rows[0][0]++;
  else if (field === 'line') other.cut!.line[0][0]++;
  else other.cut!.to[0]++;
  assert.equal(cutGrid(changed, start), undefined);
}
check('只在主讲法这幅图的切线起点开放，图名可变，格子、切法或落位不符都不开', true);

const cells = grid.rows.flatMap(([x, n], y) => Array.from({ length: n }, (_, i) => [x + i, y]));
const initial = cutTiles(cutStart);
assert.deepEqual(initial.moving, grid.cut!.cells.map(i => cells[i]));
assert.deepEqual(initial.fixed, cells.filter((_, i) => !grid.cut!.cells.includes(i)));
const solutions = [];
for (let x = -1; x <= 6; x++) for (let y = -1; y <= 2; y++) for (let turns = 0; turns < 4; turns++) {
  const tiles = cutTiles({ x, y, turns });
  assert.deepEqual(tiles.fixed, initial.fixed);
  assert.equal(new Set(tiles.moving.map(t => t.join())).size, 10);
  const all = new Set([...tiles.fixed, ...tiles.moving].map(t => t.join()));
  assert.equal(all.size + tiles.overlap.length, 25);
  assert.equal(tiles.gaps, Array.from({ length: 25 }, (_, i) => [4 + i % 5, Math.floor(i / 5)])
    .filter(t => !all.has(t.join())).length);
  if (tiles.square) solutions.push({ x, y, turns });
}
assert.deepEqual(solutions, [{ x: 5, y: 0, turns: 1 }]);
check('所有落位保留整块，重叠格只数一次，转四分之一圈放进右上缺口铺满正方形', true);

for (const input of [{ op: 'move', x: 7, y: 0 }, { op: 'move', x: 5, y: .5 }, { op: 'move', x: 5, y: -2 },
  { op: 'move', x: 5, y: 0, turns: 1 }, { op: 'open', history: [] }, { op: 'turn', done: 'hint' }, { op: 'solve' }])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('只收格内操作，不收孩子端自报的结果、历史或帮助', true);

const page: Extract<PageSource, { kind: 'book' }> = {
  kind: 'book', id: '数学.pdf#81', src: '数学.pdf', title: '第76页', pages: [81], cut: 0, layout: 'math', pick: false,
  notebook: { source: content.source.sha256, tops: [0] },
};
const q: BookPractice = { page: 81, zone: zone.id, box: zone.box, start };
const key = practiceKey(q), revision = '0123456789abcdef';
const step = (l: Lesson, action: BookCutAction, rev = revision) =>
  lessonStep(l, { t: 'cut', key, revision: rev, action: BookCutActionSchema.parse(action) });
const state = (l: Lesson) => lessonPage(l)!.kid.cuts![key];
const blank = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
assert.equal(step(blank, { op: 'open' }), blank);
const ready = lessonStep(blank, { t: 'practice', question: q });
assert.equal(step(ready, { op: 'turn' }), ready);
const opened = step(ready, { op: 'open' });
assert.deepEqual(state(opened), { revision, open: true, pose: cutStart, moves: 0, actions: [], history: [] });
for (const op of ['undo', 'reset', 'open'] as const) assert.equal(step(opened, { op }), opened);
assert.equal(step(opened, { op: 'move', x: 0, y: 1 }), opened);
const turned = step(opened, { op: 'turn' });
const peek = { t: 'guided', key, method: '切拼', help: 'hint', peek: true } as const;
const observed = lessonStep(lessonStep(turned, peek), { ...peek, done: true });
const joined = step(observed, { op: 'move', x: 5, y: 0 });
assert.equal(cutTiles(state(joined).pose).square, true);
const example = { t: 'guided', key, method: '切拼', help: 'example' } as const;
const shown = lessonStep(joined, example);
assert.equal(state(shown), state(joined));
const undone = step(shown, { op: 'undo' });
assert.deepEqual(state(undone).pose, state(turned).pose);
const reset = step(lessonStep(undone, { ...example, done: true }), { op: 'reset' });
assert.deepEqual(state(reset).actions, [
  { op: 'turn', pose: { ...cutStart, turns: 1 } },
  { op: 'move', pose: solutions[0], visit: { method: '切拼', clip: 'peek', done: true } },
  { op: 'undo', pose: state(turned).pose, visit: { method: '切拼', clip: 'example', done: false }, started: 'example' },
  { op: 'reset', pose: cutStart, visit: { method: '切拼', clip: 'example', done: true }, started: 'example', done: 'example' },
]);
assert.deepEqual(state(step(reset, { op: 'undo' })).pose, state(turned).pose);
assert.deepEqual(state(LessonSchema.parse(JSON.parse(JSON.stringify(reset)))), state(reset));
check('先自己转，看切线后移动，听示范时撤回，听完再重来，各步只记当时看过的帮助', true);

const closed = step(joined, { op: 'close' });
assert.equal(state(closed).open, false);
assert.equal(step(closed, { op: 'turn' }), closed);
assert.deepEqual(state(step(closed, { op: 'open' })), state(joined));
const other = lessonStep(joined, { t: 'practice', question: { ...q, start: 0 } });
assert.equal(step(other, { op: 'reset' }), other);
const next = step(joined, { op: 'open' }, 'f'.repeat(16));
assert.deepEqual(state(next), { ...state(opened), revision: 'f'.repeat(16) });
assert.equal(step(next, { op: 'turn' }), next);
let long = opened;
for (let i = 0; i < 24; i++) long = step(long, { op: 'turn' });
assert.deepEqual(state(long).pose, cutStart);
assert.equal(state(long).history.length, 20);
assert.equal(state(long).actions.length, 20);
assert.equal(state(long).moves, 24);
assert.ok(LessonSchema.safeParse(long).success);
check('收起再开保留拼法，换小问和换版隔离，撤回和过程记录各留最近二十步', true);
done();
