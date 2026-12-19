/** 核对课内方格操作和界限。不同尺寸、旋转后的活动块以及旧课的摆法都要留在纸上。 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { cutLimits, cutTiles, gridChallenge, gridFrame, gridMode, gridStart, slideLimits } from '../src/chalk/kit/book-cut.ts';
import { legacyGrid } from '../src/schema/book-grid-legacy.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookGridTool, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

for (const mode of ['rows', 'slide', 'stair'] as const) assert.equal(gridMode(gridStart(legacyGrid(mode))), mode);
const grid = legacyGrid('stair');
assert.ok(grid.mode === 'stair');
const cutStart = gridStart(grid);
assert.ok('turns' in cutStart);
assert.deepEqual(cutStart, { x: 0, y: 1, turns: 0 });
const cells = grid.rows.flatMap(([x, n], y) => Array.from({ length: n }, (_, i) => [x + i, y]));
const initial = cutTiles(cutStart, grid);
assert.deepEqual(initial.moving, grid.cells.map(i => cells[i]));
assert.deepEqual(initial.fixed, cells.filter((_, i) => !grid.cells.includes(i)));
const solutions = [];
for (let x = -1; x <= 6; x++) for (let y = -1; y <= 2; y++) for (let turns = 0; turns < 4; turns++) {
  const tiles = cutTiles({ x, y, turns }, grid);
  assert.deepEqual(tiles.fixed, initial.fixed);
  assert.equal(new Set(tiles.moving.map(t => t.join())).size, 10);
  const all = new Set([...tiles.fixed, ...tiles.moving].map(t => t.join()));
  assert.equal(all.size + tiles.overlap.length, 25);
  if (all.size === 25 && tiles.moving.every(([a, b]) => a >= 4 && a < 9 && b >= 0 && b < 5)) solutions.push({ x, y, turns });
}
assert.deepEqual(solutions, [{ x: 5, y: 0, turns: 1 }]);
check('所有落位保留整块，重叠格只数一次，转四分之一圈放进右上缺口铺满正方形', true);

for (const input of [{ op: 'move', x: 33, y: 0 }, { op: 'move', x: 5, y: .5 }, { op: 'move', x: 5, y: -2 },
  { op: 'row', row: -1 }, { op: 'row', row: 32 }, { op: 'slide', shift: -33 }, { op: 'slide', shift: 33 },
  { op: 'slide', shift: .5 }, { op: 'open', mode: 'other' }, { op: 'reset', mode: 'slide' },
  { op: 'move', x: 5, y: 0, turns: 1 }, { op: 'open', tool: grid }, { op: 'open', history: [] }, { op: 'turn', done: 'hint' }, { op: 'solve' }])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('只收格内操作，不收孩子端自报的工具、结果、历史或帮助', true);

const page: Extract<PageSource, { kind: 'book' }> = {
  kind: 'book', id: '数学.pdf#81', src: '数学.pdf', title: '第76页', pages: [81], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0] },
};
const q: BookPractice = { page: 81, zone: '方格', box: [20, 440, 880, 560], start: 5 };
const key = practiceKey(q), revision = '0123456789abcdef';
const forKey = (key: string) => (l: Lesson, action: BookCutAction, rev = revision) =>
  lessonStep(l, { t: 'cut', key, revision: rev, action });
const step = forKey(key);
const state = (l: Lesson, at = key) => lessonPage(l)!.kid.cuts![at];
const blank = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
assert.equal(step(blank, { op: 'open' }), blank);
const ready = lessonStep(blank, { t: 'practice', question: q });
assert.equal(step(ready, { op: 'turn' }), ready);
const opened = step(ready, { op: 'open', tool: grid });
assert.deepEqual(state(opened), { revision, open: true, tool: grid, pose: cutStart, moves: 0, actions: [], history: [] });
for (const op of ['undo', 'reset', 'open'] as const) assert.equal(step(opened, { op }), opened);
assert.equal(step(opened, { op: 'move', x: 0, y: 1 }), opened);
assert.equal(step(opened, { op: 'move', x: 7, y: 0 }), opened);
const turned = step(opened, { op: 'turn' });
const peek = { t: 'guided', key, method: '切拼', help: 'hint', peek: true } as const;
const observed = lessonStep(lessonStep(turned, peek), { ...peek, done: true });
const joined = step(observed, { op: 'move', x: 5, y: 0 });
const pose = state(joined).pose;
assert.deepEqual(pose, solutions[0]);
assert.equal(step(joined, { op: 'row', row: 0 }), joined);
assert.equal(step(joined, { op: 'slide', shift: 1 }), joined);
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

const leftQ = { ...q, start: 0 }, leftKey = practiceKey(leftQ), count = forKey(leftKey);
const rows = count(lessonStep(joined, { t: 'practice', question: leftQ }), { op: 'open', mode: 'rows' });
assert.equal(count(rows, { op: 'reset' }), rows);
assert.equal(count(rows, { op: 'turn' }), rows);
assert.equal(count(rows, { op: 'row', row: 4 }), rows);
assert.equal(count(rows, { op: 'slide', shift: 1 }), rows);
const lit = count(count(rows, { op: 'row', row: 2 }), { op: 'row', row: 0 });
const dim = count(lit, { op: 'row', row: 2 });
assert.deepEqual(state(dim, leftKey).actions, [
  { op: 'row', row: 2, pose: { rows: [2] } },
  { op: 'row', row: 0, pose: { rows: [2, 0] } },
  { op: 'row', row: 2, pose: { rows: [0] } },
]);
assert.deepEqual(state(count(dim, { op: 'undo' }), leftKey).pose, { rows: [2, 0] });
assert.deepEqual(state(count(dim, { op: 'reset' }), leftKey).pose, { rows: [] });
const folded = count(dim, { op: 'close' });
assert.equal(count(folded, { op: 'open' }), folded);
assert.deepEqual(state(count(folded, { op: 'open', mode: 'rows' }), leftKey), state(dim, leftKey));
check('左图按孩子点亮的先后记排号，点灭后可退回，不能混入平移和转动', true);

const midQ = { ...q, start: 2 }, midKey = practiceKey(midQ), slide = forKey(midKey);
const pair = slide(lessonStep(dim, { t: 'practice', question: midQ }), { op: 'open', mode: 'slide' });
assert.equal(slide(pair, { op: 'slide', shift: 0 }), pair);
assert.equal(slide(pair, { op: 'slide', shift: 3 }), pair);
assert.equal(slide(pair, { op: 'row', row: 2 }), pair);
assert.equal(slide(pair, { op: 'move', x: 0, y: 1 }), pair);
const offset = slide(slide(pair, { op: 'slide', shift: -1 }), { op: 'slide', shift: 2 });
const aligned = slide(lessonStep(offset, { ...example, key: midKey }), { op: 'slide', shift: 1 });
assert.deepEqual(state(aligned, midKey).actions.map(a => a.pose), [{ shift: -1 }, { shift: 2 }, { shift: 1 }]);
assert.equal(state(aligned, midKey).actions.at(-1)?.started, 'example');
assert.deepEqual(state(slide(aligned, { op: 'undo' }), midKey).pose, { shift: 2 });
assert.deepEqual(state(slide(aligned, { op: 'reset' }), midKey).pose, { shift: 0 });
const loaded = LessonSchema.parse(JSON.parse(JSON.stringify(aligned)));
assert.deepEqual(state(loaded, leftKey), state(dim, leftKey));
assert.deepEqual(state(loaded, midKey), state(aligned, midKey));
assert.deepEqual(state(loaded), state(joined));
for (const field of ['history', 'actions', 'rows', 'row'] as const) {
  const broken = structuredClone(loaded);
  if (field === 'history') state(broken, midKey).history.push(cutStart);
  else if (field === 'actions') state(broken, midKey).actions[0].op = 'turn';
  else if (field === 'rows') state(broken, leftKey).pose = { rows: [1, 1] };
  else delete state(broken, leftKey).actions[0].row;
  assert.equal(LessonSchema.safeParse(broken).success, false);
}
check('中图按原位记偏移，允许错位，三图各自保留进度与帮助，撤回不会串图', true);

const old = structuredClone(loaded);
for (const s of Object.values(lessonPage(old)!.kid.cuts!)) delete s.tool;
assert.ok(LessonSchema.safeParse(old).success);
assert.deepEqual(state(slide(old, { op: 'undo' }), midKey).pose, { shift: 2 });
const back = lessonStep(old, { t: 'practice', question: q });
assert.deepEqual(state(step(back, { op: 'reset' })).pose, cutStart);
assert.equal(step(back, { op: 'move', x: 7, y: 0 }), back);
check('未存工具的课仍按原来三幅图的范围继续操作', true);

{
  const tall: BookGridTool = { mode: 'rows', rows: Array.from({ length: 32 }, () => [0, 3]) };
  assert.equal(step(ready, { op: 'open', mode: 'slide', tool: tall }), ready);
  let lesson = step(ready, { op: 'open', mode: 'rows', tool: tall });
  for (let row = 0; row < 32; row++) lesson = step(lesson, BookCutActionSchema.parse({ op: 'row', row }));
  assert.deepEqual(state(lesson).pose, { rows: Array.from({ length: 32 }, (_, i) => i) });
  assert.equal(state(lesson).actions.length, 20);
  assert.deepEqual(state(LessonSchema.parse(lesson)).tool, tall);
  assert.deepEqual(state(step(lesson, { op: 'reset' })).pose, { rows: [] });
  check('按实际排数点亮，最多 32 排，留存最近二十步不丢更早选中的排', true);
}

{
  const tool: BookGridTool = { mode: 'slide', rows: [[0, 3], [3, 3], [0, 3]], moving: [1] };
  assert.deepEqual(slideLimits(tool), { min: -4, max: 1 });
  const paper = step(ready, { op: 'open', mode: 'slide', tool });
  for (const shift of [-5, 2, .5]) assert.equal(step(paper, { op: 'slide', shift }), paper);
  const shifted = step(paper, BookCutActionSchema.parse({ op: 'slide', shift: -4 }));
  assert.deepEqual(state(shifted).pose, { shift: -4 });
  assert.deepEqual(state(step(shifted, { op: 'undo' })).pose, { shift: 0 });
  assert.deepEqual(state(LessonSchema.parse(shifted)), state(shifted));
  check('只移一排时，按该排起点和纸宽核对向左向右各能移几格', true);
}

{
  const tool: BookGridTool = {
    mode: 'stair', rows: [[0, 5], [0, 1], [0, 1], [0, 1]], cells: [1, 2, 3, 4],
    line: [[1, 0], [1, 1]], shape: 'rectangle',
  };
  const start = { x: 1, y: 0, turns: 0 };
  assert.deepEqual(gridStart(tool), start);
  assert.deepEqual(gridFrame(tool), { cols: 7, rows: 6 });
  assert.deepEqual(cutLimits(start, tool), { minX: -1, maxX: 2, minY: -1, maxY: 4 });
  const paper = step(ready, { op: 'open', mode: 'stair', tool });
  assert.equal(step(paper, { op: 'move', x: 3, y: 0 }), paper);
  const bottom = step(paper, { op: 'move', x: 2, y: 4 });
  const vertical = step(bottom, { op: 'turn' });
  const p = state(vertical).pose;
  assert.deepEqual(p, { x: 2, y: 1, turns: 1 });
  assert.ok('turns' in p);
  const tiles = cutTiles(p, tool);
  assert.equal(tiles.width, 1);
  assert.equal(tiles.height, 4);
  assert.deepEqual(tiles.moving, [[2, 4], [2, 3], [2, 2], [2, 1]]);
  const right = step(vertical, { op: 'move', x: 5, y: 1 });
  const horizontal = step(LessonSchema.parse(right), { op: 'turn' });
  assert.deepEqual(state(horizontal).pose, { x: 2, y: 1, turns: 2 });
  assert.deepEqual(state(step(horizontal, { op: 'undo' })).pose, { x: 5, y: 1, turns: 1 });
  assert.deepEqual(state(step(horizontal, { op: 'reset' })).pose, start);
  const broken = structuredClone(horizontal);
  state(broken).history.push({ x: 3, y: 1, turns: 0 });
  assert.equal(step(broken, { op: 'undo' }), broken);
  check('长条在下沿和右沿转动后贴边放回，读档、退一步与重来仍照本图尺寸', true);
}
{
  const tool = legacyGrid('slide');
  const start = step(ready, { op: 'open', mode: 'slide', tool });
  const point = { op: 'point', row: 2 } as const, compare = { op: 'compare' } as const, pick = { op: 'pick', row: 1 } as const;
  assert.equal(step(start, point), start);
  assert.equal(step(opened, point), opened);
  const straight = step(start, { op: 'slide', shift: 1 });
  assert.equal(step(straight, compare), straight);
  assert.equal(step(straight, { op: 'point', row: 4 }), straight);
  const pointed = step(straight, point);
  assert.equal(step(pointed, pick), pointed);
  assert.deepEqual(state(step(pointed, { op: 'slide', shift: 2 })).pose, { shift: 2 });
  const changed = step(pointed, compare);
  assert.equal(step(changed, { op: 'slide', shift: 0 }), changed);
  assert.equal(step(changed, { op: 'point', row: 1 }), changed);
  assert.equal(step(changed, { op: 'pick', row: 4 }), changed);
  const picked = LessonSchema.parse(step(changed, pick));
  assert.deepEqual(state(picked).pose, { shift: 1, point: 2, compare: true, pick: 1 });
  assert.deepEqual(gridChallenge(tool, state(picked).pose)?.rows, [[1,8],[0,8],[0,7],[1,8]]);
  const again = step(step(picked, { op: 'close' }), { op: 'open', mode: 'slide', tool });
  assert.deepEqual(state(again).pose, state(picked).pose);
  assert.deepEqual(state(step(step(again, { op: 'undo' }), { op: 'undo' })).pose, state(pointed).pose);
  assert.deepEqual(state(step(again, { op: 'reset' })).pose, { shift: 0 });
  check('排齐才能指一排，再换图。新图点错也保留，撤回、重进、重来互不串图', true);
}
done();
