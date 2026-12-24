/** 连荷叶和染梅花的课状态。几个触点共用一张图，老师回看时仍须知道每一步从哪一问进来、那时听过什么。 */
import assert from 'node:assert/strict';
import { cutStateKey, lessonInit, lessonPage, lessonStep, practiceKey } from '../src/board/lesson.ts';
import { gridLabels, gridMode, gridStart } from '../src/chalk/kit/book-cut.ts';
import { BookCutActionSchema, LessonSchema, type BookCutAction, type BookPractice, type Box, type Lesson, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page: PageSource = {
  kind: 'book', id: '数学.pdf#79', src: '数学.pdf', title: '表内乘除法', pages: [79, 82], cut: 0, layout: 'math', pick: false,
  notebook: { source: 'a'.repeat(64), tops: [0, 1000] },
};
const pond: BookPractice = { page: 79, zone: '74-1.3', box: [93, 428, 901, 640], start: 0 };
const plum: BookPractice = { page: 82, zone: '77-1', box: [50, 100, 950, 680], start: 0 };
const ready = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
const revision = '0123456789abcdef';
const choose = (l: Lesson, q: BookPractice, start = 0) => lessonStep(l, { t: 'practice', question: { ...q, start } });
const step = (l: Lesson, action: BookCutAction, key = practiceKey(l.practice!), rev = revision) =>
  lessonStep(l, { t: 'cut', key, revision: rev, action });
const kid = (l: Lesson) => lessonPage(l)!.kid;
const state = (l: Lesson) => kid(l).cuts![cutStateKey(kid(l), l.practice!)];
const roundTrip = (l: Lesson) => LessonSchema.parse(JSON.parse(JSON.stringify(l)));
const boxes = (names: string[], y: number) => names.map((name, i) => ({ name, box: [160 + 150 * i, y, 280 + 150 * i, y + 30] as Box }));
const links = {
  mode: 'links' as const, starts: [0, 2, 4, 6, 8],
  leaves: boxes(['七乘六', '七乘三', '七乘四', '七乘二', '七乘五'], 600),
  flowers: boxes(['21的莲花', '42的莲花', '35的莲花', '28的莲花', '14的莲花'], 480),
};
const petals = {
  mode: 'petals' as const, printed: 1, starts: [0, 1, 3, 5, 7, 9, 11, 13, 15],
  flowers: Array.from({ length: 9 }, (_, x) => Array.from({ length: 9 }, (_, y): Box => [80 * x, 30 * y, 80 * x + 20, 30 * y + 20])),
};
const link = (leaf: number, flower: number) => ({ op: 'link', leaf, flower } as const);
const petal = (flower: number, petal: number) => ({ op: 'petal', flower, petal } as const);
const bloom = (flower: number) => ({ op: 'bloom', flower } as const);
const undo = { op: 'undo' } as const, reset = { op: 'reset' } as const;
const first = step(choose(ready, pond, 4), { op: 'open', mode: 'links', tool: links });
const second = step(choose(ready, plum, 15), { op: 'open', mode: 'petals', tool: petals });
assert.equal(gridLabels.links, '连一连');
assert.equal(gridLabels.petals, '染一染');
assert.equal(gridMode(gridStart(links)), 'links');
assert.equal(gridMode(gridStart(petals)), 'petals');
for (const input of [link(9, 9), { ...link(0, 4), reverse: true }, petal(8, 8), bloom(8)])
  assert.deepEqual(BookCutActionSchema.parse(input), input);
for (const input of [link(-1, 0), link(12, 0), link(0, 10), link(0, -1), { op: 'link', leaf: 1 }, { ...link(1, 2), reverse: false },
  petal(0, 9), petal(9, 0), petal(0, .5), bloom(-1), { ...bloom(1), petal: 0 }, { ...petal(1, 1), start: 0 },
  { op: 'open', mode: 'links', tool: links }, { ...link(0, 1), lines: [1, 2] }, { ...bloom(0), paint: [511, 511] }])
  assert.equal(BookCutActionSchema.safeParse(input).success, false);
{
  const twoRows = {
    mode: 'links' as const, starts: Array.from({ length: 12 }, (_, i) => 2 * i),
    leaves: [450, 600].flatMap(y => Array.from({ length: 6 }, (_, i) => ({
      name: y + '行第' + i + '片', box: [100 + i * 120, y, 205 + i * 120, y + 30] as Box,
    }))),
    flowers: boxes(['九', '七', '八'], 520),
  };
  const open = step(choose(ready, pond, 22), { op: 'open', mode: 'links', tool: twoRows });
  const saved = roundTrip(step(step(open, link(1, 0)), link(11, 0)));
  assert.deepEqual(state(saved).pose, { lines: [-1, 0, -1, -1, -1, -1, -1, -1, -1, -1, -1, 0] });
  assert.deepEqual(state(step(saved, undo)).pose, state(step(open, link(1, 0))).pose);
}
check('网络只收单步操作，不接受自报题设、入口、整张图或越界编号', true);

{
  assert.deepEqual(Object.keys(kid(first).cuts!), [practiceKey(pond)]);
  assert.deepEqual(state(first).pose, { lines: [-1, -1, -1, -1, -1] });
  const back = { ...link(2, 1), reverse: true } as const;
  const a = step(first, back), b = step(a, link(0, 1));
  assert.deepEqual(state(b).pose, { lines: [1, -1, 1, -1, -1] });
  assert.deepEqual(state(b).actions[0], { ...back, start: 4, pose: { lines: [-1, -1, 1, -1, -1] } });
  const replaced = step(b, link(2, 3));
  assert.deepEqual(state(replaced).pose, { lines: [1, -1, 3, -1, -1] });
  const removed = step(replaced, { ...link(2, 3), reverse: true });
  assert.deepEqual(state(removed).pose, { lines: [1, -1, -1, -1, -1] });
  assert.deepEqual(state(step(roundTrip(removed), undo)).pose, state(replaced).pose);
  for (const action of [link(5, 0), link(1, 5), link(1, -1), link(.5, 1), petal(2, 1), bloom(2), { op: 'row', row: 1 }] as const)
    assert.equal(step(a, action), a);
  check('可从花反连、多片荷叶连同一朵花、改连或取消，读档撤回恢复原线', true);
}

{
  const key = practiceKey(first.practice!);
  const hint = { t: 'guided', key, method: '连线', help: 'hint' } as const;
  const helped = step(lessonStep(lessonStep(first, hint), { ...hint, done: true }), link(2, 3));
  const next = choose(helped, pond, 8);
  assert.equal(state(next), state(helped));
  assert.equal(step(next, link(4, 2), key), next);
  assert.equal(step(next, link(4, 2), practiceKey(pond)), next);
  assert.equal(step(next, reset, practiceKey(next.practice!), 'f'.repeat(16)), next);
  const joined = step(next, link(4, 2));
  const back = step(choose(joined, pond), undo);
  const cleared = step(choose(back, pond, 2), reset);
  const closed = step(cleared, { op: 'close' });
  assert.equal(step(closed, link(1, 1)), closed);
  const reopened = step(choose(roundTrip(closed), pond, 6), { op: 'open', mode: 'links', tool: links });
  assert.deepEqual(Object.keys(kid(reopened).cuts!), [practiceKey(pond)]);
  assert.deepEqual(state(reopened).actions, [
    { ...link(2, 3), start: 4, pose: state(helped).pose, started: 'hint', done: 'hint', visit: { method: '连线', clip: 'hint', done: true } },
    { ...link(4, 2), start: 8, pose: { lines: [-1, -1, 3, -1, 2] } },
    { ...undo, start: 0, pose: state(helped).pose },
    { ...reset, start: 2, pose: state(first).pose },
  ]);
  assert.deepEqual(state(step(reopened, undo)).pose, state(helped).pose);
  const missing = choose(joined, pond, 3);
  assert.equal(cutStateKey(kid(missing), missing.practice!), practiceKey(missing.practice!));
  assert.equal(step(missing, { op: 'open', tool: links }), missing);
  assert.equal(step(missing, reset), missing);
  const unopened = choose(ready, pond, 4);
  for (const starts of [[0, 4], [1, 2, 4, 6, 8], [0, 4, 4, 6, 8], [0, 2, 4, 6, 160]])
    assert.equal(step(unopened, { op: 'open', tool: { ...links, starts } }), unopened);
  check('从非首问进入只建一张图，横跨五个入口共用撤回和重来，帮助只记在当时的小问', true);
}

{
  const six = { ...petals, flowers: petals.flowers.slice(0, 6).map(f => f.slice(0, 6)), starts: petals.starts.slice(0, 6) };
  const open = step(choose(ready, plum, 3), { op: 'open', mode: 'petals', tool: six });
  assert.deepEqual(state(open).pose, { paint: [63, 0, 0, 0, 0, 0] });
  assert.equal(step(open, petal(2, 6)), open);
  const part = step(open, petal(2, 5));
  const done = roundTrip(step(part, bloom(2)));
  assert.deepEqual(state(done).pose, { paint: [63, 0, 63, 0, 0, 0] });
  assert.deepEqual(state(step(done, undo)).pose, { paint: [63, 0, 32, 0, 0, 0] });
  const invalid = structuredClone(done);
  state(invalid).pose = { paint: [63, 0, 64, 0, 0, 0] };
  assert.ok(!LessonSchema.safeParse(invalid).success);
  check('六瓣图重进仍能撤回到单瓣，超出实际瓣数的操作和存档被拒绝', true);
}

{
  assert.deepEqual(state(second).pose, { paint: [511, 0, 0, 0, 0, 0, 0, 0, 0] });
  for (const action of [bloom(0), petal(0, 1), petal(-1, 1), petal(1, 9), petal(.5, 2), petal(1, -1), bloom(9), link(0, 0)])
    assert.equal(step(second, action), second);
  const partial = step(step(second, petal(8, 0)), petal(8, 8));
  assert.deepEqual(state(partial).pose, { paint: [511, 0, 0, 0, 0, 0, 0, 0, 257] });
  const fewer = step(choose(partial, plum, 1), petal(8, 0));
  assert.deepEqual(state(fewer).actions.at(-1), { ...petal(8, 0), start: 1, pose: { paint: [511, 0, 0, 0, 0, 0, 0, 0, 256] } });
  const full = step(choose(fewer, plum, 3), bloom(8));
  assert.deepEqual(state(full).actions.at(-1), { ...bloom(8), start: 3, pose: { paint: [511, 0, 0, 0, 0, 0, 0, 0, 511] } });
  assert.deepEqual(state(step(full, bloom(8))).pose, state(second).pose);
  assert.deepEqual(state(step(roundTrip(full), undo)).pose, state(fewer).pose);
  assert.deepEqual(state(step(full, reset)).pose, state(second).pose);
  const morePrinted = step(choose(ready, plum), { op: 'open', tool: { ...petals, printed: 2 } });
  assert.equal(step(morePrinted, bloom(1)), morePrinted);
  assert.equal(step(morePrinted, petal(1, 7)), morePrinted);
  check('单瓣切换、整朵补满和清空都可撤回，已印红的花不能改，重来恢复原书', true);
  let all = second;
  for (let i = 1; i < 9; i++) {
    all = choose(all, plum, petals.starts[i]);
    for (let j = 0; j < 9; j++) all = step(all, petal(i, j));
  }
  const saved = roundTrip(all), cut = state(saved);
  assert.deepEqual(Object.keys(kid(saved).cuts!), [practiceKey(plum)]);
  assert.deepEqual(cut.pose, { paint: Array(9).fill(511) });
  assert.equal(cut.moves, 72);
  assert.equal(cut.history.length, 20);
  assert.equal(cut.actions.length, 20);
  check('八朵逐瓣染完共七十二步，保留整幅图和最近二十步', true);
}

{
  const filled = step(first, link(2, 0));
  const both = step(choose(filled, plum, 3), { op: 'open', tool: petals });
  assert.deepEqual(state(choose(both, pond)), state(filled));
  assert.deepEqual(state(both), state(second));
  const other = step(filled, { op: 'open', tool: { mode: 'groups', from: 2, each: 5 } }, practiceKey(filled.practice!), 'e'.repeat(16));
  assert.deepEqual(state(other).pose, { groups: 2 });
  const own = step(choose(other, pond, 6), { op: 'open', tool: { mode: 'groups', from: 3, each: 5 } });
  assert.deepEqual(state(own).pose, { groups: 3 });
  assert.deepEqual(state(choose(own, pond, 4)).pose, { groups: 2 });
  check('跨题不共用图，换版后独立小问不受旧图影响', true);
}

{
  const l = step(first, link(2, 1)), p = step(second, petal(2, 1));
  for (const [base, corrupt] of [
    [l, { pose: { lines: [0, -1] } }], [l, { history: [{ lines: [0, 1, 2, 3, 5] }] }],
    [l, { actions: [{ ...link(2, 1), pose: state(l).pose }] }], [l, { actions: [{ ...link(2, 1), pose: state(l).pose, start: 3 }] }],
    [l, { actions: [{ ...link(2, 0), start: 4, pose: state(l).pose }] }], [l, { actions: [{ ...undo, start: 0, pose: state(l).pose, leaf: 1 }] }],
    [p, { pose: { paint: Array(9).fill(0) } }], [p, { history: [{ paint: Array(9).fill(512) }] }],
    [p, { actions: [{ ...petal(0, 0), pose: state(p).pose, start: 0 }] }], [p, { actions: [{ ...bloom(2), pose: state(p).pose, start: 0 }] }],
  ] as const) {
    const invalid = structuredClone(base);
    Object.assign(state(invalid), corrupt);
    assert.ok(!LessonSchema.safeParse(invalid).success);
  }
  const duplicate = structuredClone(l);
  kid(duplicate).cuts![practiceKey(l.practice!)] = state(duplicate);
  assert.ok(!LessonSchema.safeParse(duplicate).success);
  check('读档拒绝重复图、缺失或越权的小问、越界线头、错误染色和篡改的动作参数', true);
}
done();
