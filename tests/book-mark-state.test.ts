/** 原图圈选的课状态。老师回看要分清孩子一笔划过了谁、漏了谁，以及数树和数路段的先后。 */
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { gridLabels, gridMode, gridStart } from '../src/chalk/kit/book-cut.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookPractice, type Box, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: PageSource = {
  kind: 'book', id: '数学.pdf#79', src: '数学.pdf', title: '表内乘除法', pages: [79, 84, 85], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0, 1000, 2000] },
};
const fish: BookPractice = { page: 84, zone: '79-1.2', box: [40, 50, 940, 620], start: 0 };
const blocks = { ...fish, start: 2 }, road = { ...fish, page: 85, zone: '80-1.1' };
const ready = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
const revision = '0123456789abcdef';
const choose = (l: Lesson, question: BookPractice) => lessonStep(l, { t: 'practice', question });
const step = (l: Lesson, action: BookCutAction, key = practiceKey(l.practice!), rev = revision) =>
  lessonStep(l, { t: 'cut', key, revision: rev, action });
const state = (l: Lesson, q = l.practice!) => lessonPage(l)!.kid.cuts![practiceKey(q)];
const saved = (l: Lesson) => LessonSchema.parse(JSON.parse(JSON.stringify(l)));
const mark = (...indices: number[]) => ({ op: 'mark', indices } as const);
const base = { mode: 'mark' as const, box: [20, 40, 960, 460] as Box };
const line = (length: number) => Array.from({ length }, (_, i): Box => [80 + i * 60, 220, 140 + i * 60, 250]);
const shoal = { ...base, subject: 'fish' as const, items: line(6) };
const street = (n: number) => ({ ...base, subject: 'road' as const, items: line(n),
  trees: Array.from({ length: n + 1 }, (_, i): Box => [60 + i * 60, 90, 100 + i * 60, 180]) });
const question = choose(ready, fish);
const start = step(question, { op: 'open', tool: shoal });
const onRoad = step(choose(ready, road), { op: 'open', tool: street(9) });
const blank = { marks: [] };
assert.equal(gridLabels.mark, '圈一圈');
assert.equal(gridMode(gridStart(shoal)), 'mark');
assert.deepEqual(state(start).pose, blank);
assert.equal(step(start, { op: 'reset' }), start);
const open = BookCutActionSchema.parse({ op: 'open', mode: 'mark' });
assert.equal(step(question, open), question);
for (const tool of [{ ...shoal, trees: street(6).trees }, { ...shoal, subject: 'road' }, { ...shoal, subject: 'week' }] as const)
  assert.equal(step(question, { op: 'open', tool }), question);
const trees = Array.from({ length: 13 }, (_, i) => i + 12);
assert.deepEqual(BookCutActionSchema.parse(mark(...trees)), mark(...trees));
for (const input of [{ op: 'open', mode: 'mark', tool: shoal }, { ...mark(2), marks: [2] }, { op: 'mark' },
  mark(), mark(0, 0), mark(-1), mark(.5), mark(25), mark(11, ...trees)])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
check('孩子端只能报一笔按先后划过的编号，不能改题设或圈选结果', true);

{
  const stroke = mark(5, 3, 1), first = step(start, stroke);
  stroke.indices.reverse();
  const added = step(first, mark(0, 1, 2, 3));
  const erased = step(added, mark(3, 4, 5));
  const again = step(saved(erased), mark(3));
  assert.deepEqual(state(first).actions, [{ ...mark(5, 3, 1), pose: { marks: [5, 3, 1] } }]);
  assert.deepEqual(state(added).pose, { marks: [5, 3, 1, 0, 2] });
  assert.deepEqual(state(erased).pose, { marks: [1, 0, 2] });
  assert.deepEqual(state(again).pose, { marks: [1, 0, 2, 3] });
  assert.equal(state(again).moves, 4);
  assert.deepEqual(state(step(erased, { op: 'undo' })).pose, state(added).pose);
  const reset = step(erased, { op: 'reset' });
  assert.deepEqual(state(reset).pose, blank);
  assert.deepEqual(state(step(saved(reset), { op: 'undo' })).pose, state(erased).pose);
  check('一笔只记一步，依起点添圈或擦圈，保留原有顺序，重圈排在末尾，撤回恢复整笔', true);
}

{
  const first = step(onRoad, mark(9, 11, 13));
  const hint = { t: 'guided', key: practiceKey(road), method: '数一数', help: 'hint' } as const;
  const during = step(lessonStep(first, hint), mark(2, 0, 8));
  const last = step(lessonStep(during, { ...hint, done: true }), mark(18));
  const closed = step(last, { op: 'close' });
  assert.equal(step(closed, mark(1)), closed);
  const reopened = step(saved(closed), open);
  assert.deepEqual(state(reopened).pose, { marks: [9, 11, 13, 2, 0, 8, 18] });
  assert.deepEqual(state(reopened).actions.map(a => a.visit?.done), [undefined, false, true]);
  for (const action of [mark(0, 9), mark(18, 8), mark(19), mark(), mark(1, 2, 1), mark(-1), mark(.5), { op: 'row', row: 1 }] as const)
    assert.equal(step(reopened, action), reopened);
  assert.equal(step(reopened, mark(0), hint.key, 'f'.repeat(16)), reopened);
  check('能先圈树再圈路段再回去补树，收起重开保留当时的帮助，拒绝同笔跨类或过期操作', true);
}

{
  const first = step(start, mark(5, 2));
  const second = step(choose(first, blocks), { op: 'open', tool: { ...shoal, subject: 'blocks', items: line(7) } });
  assert.equal(step(first, mark(6)), first);
  assert.equal(step(second, mark(3), practiceKey(fish)), second);
  const both = saved(step(second, mark(6)));
  assert.deepEqual(state(both, fish), state(first));
  assert.deepEqual(state(both, blocks).pose, { marks: [6] });
  const calendar = step(choose(both, { ...fish, page: 79, zone: '74-1.2' }), { op: 'open', tool: {
    ...base, subject: 'week', days: [7, 7, 7, 7, 2],
    items: Array.from({ length: 5 }, (_, i): Box => [80, 50 + 60 * i, 620, 100 + 60 * i]),
  } });
  assert.deepEqual(state(saved(step(calendar, mark(4, 1)))).pose, { marks: [4, 1] });
  check('一题多问的鱼和积木各自限界和保存，换页后可以先圈日历末尾不足一周的一排', true);
}

{
  let l = step(choose(ready, road), { op: 'open', tool: street(12) });
  for (let i = 0; i < 25; i++) l = step(l, mark(i));
  const result = state(saved(l));
  assert.deepEqual(result.pose, { marks: Array.from({ length: 25 }, (_, i) => i) });
  assert.equal(result.moves, 25);
  assert.equal(result.history.length, 20);
  assert.equal(result.actions.length, 20);
  assert.deepEqual(state(step(l, mark(...trees))).pose, { marks: Array.from({ length: 12 }, (_, i) => i) });
  check('十二段路和十三棵树都能圈，满二十步后只截历史，仍能一笔擦掉所有树', true);
}

{
  for (const corrupt of [
    { pose: { marks: [19] } }, { pose: { marks: [1, 1] } }, { history: [{ rows: [1] }] }, { history: [{ marks: [19] }] },
    { actions: [{ op: 'mark', pose: blank }] }, { actions: [{ ...mark(19), pose: blank }] },
    { actions: [{ ...mark(0, 9), pose: blank }] }, { actions: [{ ...mark(0, 1), pose: { marks: [1] } }] },
    { actions: [{ ...mark(2, 1, 0), pose: { marks: [2, 0, 1] } }] },
    { actions: [{ op: 'undo', indices: [0], pose: blank }] }, { actions: [{ ...mark(0), pose: { marks: [19] } }] },
  ]) {
    const invalid = structuredClone(onRoad);
    Object.assign(state(invalid), corrupt);
    assert.equal(LessonSchema.safeParse(invalid).success, false);
  }
  check('读档拒绝越界、重复、跨类、部分生效的动作和混入其他教具的撤回记录', true);
}
done();
