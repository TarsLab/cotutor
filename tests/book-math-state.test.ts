/** 随书教具的课状态。按孩子动手的次序核对每一步、帮助和撤回，换小问不能串用另一件教具。 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { gridMode, gridStart } from '../src/chalk/kit/book-cut.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookMathTool, type BookPractice, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: PageSource = {
  kind: 'book', id: '数学.pdf#80', src: '数学.pdf', title: '表内乘除法', pages: [80], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0] },
};
const q: BookPractice = { page: 80, zone: '例题', box: [20, 440, 880, 560], start: 0 };
const key = practiceKey(q), revision = '0123456789abcdef';
const ready = lessonStep(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } }), { t: 'practice', question: q });
const step = (l: Lesson, action: BookCutAction) => lessonStep(l, { t: 'cut', key, revision, action });
const state = (l: Lesson) => lessonPage(l)!.kid.cuts![key];
const roundTrip = (l: Lesson) => LessonSchema.parse(JSON.parse(JSON.stringify(l)));
const open = (tool: BookMathTool) => {
  const mode = tool.mode;
  assert.equal(gridMode(gridStart(tool)), mode);
  assert.equal(step(ready, { op: 'open', mode }), ready);
  const opened = step(ready, { op: 'open', mode, tool });
  assert.deepEqual(state(opened).pose, gridStart(tool));
  assert.equal(step(opened, { op: 'reset' }), opened);
  assert.equal(step(opened, { op: 'row', row: 0 }), opened);
  return opened;
};

for (const input of [{ op: 'group', delta: 2 }, { op: 'group', delta: 1, groups: 7 },
  { op: 'jump', delta: 0 }, { op: 'jump', delta: 1, stride: 4 }, { op: 'deal', delta: 1 },
  { op: 'deal', pile: -1, delta: 1 }, { op: 'deal', pile: 10, delta: -1 }, { op: 'plate', pile: 1 },
  { op: 'open', mode: 'groups', tool: { mode: 'groups', each: 4, from: 1 } }])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('工具由本题讲稿确定，孩子端只能报单步操作，不能改组数、步长和整盘结果', true);

{
  const first = open({ mode: 'groups', each: 7, from: 2 });
  const add = BookCutActionSchema.parse({ op: 'group', delta: 1 });
  const remove = BookCutActionSchema.parse({ op: 'group', delta: -1 });
  const empty = step(step(first, remove), remove);
  assert.deepEqual(state(empty).pose, { groups: 0 });
  assert.equal(step(empty, remove), empty);
  assert.equal(step(first, { op: 'jump', delta: 1 }), first);
  let full = first;
  for (let i = 0; i < 10; i++) full = step(full, add);
  assert.deepEqual(state(full).pose, { groups: 12 });
  assert.equal(step(full, add), full);
  assert.deepEqual(state(step(roundTrip(full), { op: 'reset' })).pose, { groups: 2 });
  const hint = { t: 'guided', key, method: '摆组', help: 'hint' } as const;
  const shown = lessonStep(lessonStep(step(first, add), hint), { ...hint, done: true });
  const after = step(shown, remove);
  assert.deepEqual(state(after).actions, [
    { op: 'group', delta: 1, pose: { groups: 3 } },
    { op: 'group', delta: -1, pose: { groups: 2 }, started: 'hint', done: 'hint', visit: { method: '摆组', clip: 'hint', done: true } },
  ]);
  assert.deepEqual(state(step(roundTrip(after), { op: 'undo' })).pose, { groups: 3 });
  check('每次添拿一组，重来恢复讲稿的起始组数，提示前后分开记', true);
}

{
  const line = open({ mode: 'jump', start: 14, stride: 7 });
  const forward = BookCutActionSchema.parse({ op: 'jump', delta: 1 });
  const backward = BookCutActionSchema.parse({ op: 'jump', delta: -1 });
  const zero = step(step(line, backward), backward);
  assert.deepEqual(state(zero).pose, { jumps: [7, 0] });
  assert.equal(step(zero, backward), zero);
  const back = step(roundTrip(zero), forward);
  assert.deepEqual(state(back).pose, { jumps: [7, 0, 7] });
  assert.deepEqual(state(step(back, { op: 'undo' })).pose, { jumps: [7, 0] });
  assert.deepEqual(state(step(back, { op: 'reset' })).pose, { jumps: [] });
  let high = line;
  for (let i = 0; i < 12; i++) high = step(high, forward);
  assert.equal(step(high, forward), high);
  let repeated = line;
  for (let i = 0; i < 10; i++) repeated = step(step(repeated, forward), backward);
  assert.equal(step(repeated, backward), repeated);
  assert.equal(state(roundTrip(repeated)).moves, 20);
  const bad = structuredClone(back);
  state(bad).actions[0].pose = { jumps: [8] };
  assert.ok(!LessonSchema.safeParse(bad).success);
  check('从给定起点按步长前后跳，保留往返落点，拒绝跳出 0 到 100 或越过二十跳上限', true);
}

const deal = (l: Lesson, pile: number, delta: 1 | -1 = 1) => step(l, BookCutActionSchema.parse({ op: 'deal', pile, delta }));
const plate = BookCutActionSchema.parse({ op: 'plate' });
{
  const start = open({ mode: 'share', total: 6, item: 'cup', parts: 3 });
  assert.deepEqual(state(start).pose, { piles: [0, 0, 0] });
  assert.equal(step(start, plate), start);
  assert.equal(deal(start, 3), start);
  assert.equal(deal(start, 0, -1), start);
  let uneven = start;
  for (const pile of [1, 1, 2, 2, 2, 2]) uneven = deal(uneven, pile);
  assert.deepEqual(state(uneven).pose, { piles: [0, 2, 4] });
  assert.equal(deal(uneven, 0), uneven);
  const returned = deal(roundTrip(uneven), 2, -1);
  assert.deepEqual(state(returned).actions.at(-1), { op: 'deal', pile: 2, delta: -1, pose: { piles: [0, 2, 3] } });
  const moved = deal(returned, 0);
  assert.deepEqual(state(moved).pose, { piles: [1, 2, 3] });
  const bad = structuredClone(moved);
  state(bad).history.push({ piles: [6, 0, 1] });
  assert.ok(!LessonSchema.safeParse(bad).success);
  check('固定份数时可先分得不一样，再拿回重分，不能超出实物总数或从空盘拿走', true);

  let many = open({ mode: 'share', total: 36, item: 'counter', parts: 6 });
  for (let i = 0; i < 36; i++) many = deal(many, i % 6);
  const filled = state(roundTrip(many));
  assert.deepEqual(filled.pose, { piles: [6, 6, 6, 6, 6, 6] });
  assert.equal(filled.moves, 36);
  assert.equal(filled.history.length, 20);
  assert.equal(filled.actions.length, 20);
  assert.equal(deal(many, 0), many);
  check('分物超过二十步后仍可分完，读档保留整幅盘面和最近二十步', true);
}

{
  const start = open({ mode: 'share', total: 12, item: 'counter', each: 2 });
  assert.deepEqual(state(start).pose, { piles: [0] });
  const three = deal(deal(deal(start, 0), 0), 0);
  assert.deepEqual(state(three).pose, { piles: [3] });
  const second = step(three, plate);
  assert.deepEqual(state(second).pose, { piles: [3, 0] });
  assert.deepEqual(state(step(roundTrip(second), { op: 'undo' })).pose, { piles: [3] });
  let ten = second;
  for (let i = 0; i < 8; i++) ten = step(ten, plate);
  assert.equal(step(ten, plate), ten);
  const last = deal(ten, 9);
  assert.deepEqual(state(last).pose, { piles: [3, 0, 0, 0, 0, 0, 0, 0, 0, 1] });
  const closed = step(last, { op: 'close' });
  assert.equal(deal(closed, 0), closed);
  const reopened = step(roundTrip(closed), { op: 'open', mode: 'share' });
  assert.deepEqual(state(reopened), state(last));
  assert.deepEqual(state(step(reopened, { op: 'reset' })).pose, { piles: [0] });
  const other = lessonStep(last, { t: 'practice', question: { ...q, start: 2 } });
  assert.equal(deal(other, 0), other);
  assert.equal(lessonStep(last, { t: 'cut', key, revision: 'f'.repeat(16), action: plate }), last);
  check('每份几个由孩子自己添盘，允许暂时摆多，添盘可撤回，收起、换问和换版互不干扰', true);
}
done();
