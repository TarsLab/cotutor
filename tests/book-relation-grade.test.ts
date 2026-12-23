/**
 * 用题目索引、合成讲稿和临时书页交卷。固定格只抄笔迹，提问另用识图替身。
 * 从保存、漏交、改问和重批一路验到凭据，尤其防止印刷答案或模型误算替孩子作答。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { encodeOral, questionUnit, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission, type Zone } from '../src/schema/index.ts';
import { guideOnly, gradingRows, receiptCells, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { relationAnswers } from '../src/runtime/journal/book-relation-grade.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'book-relations-'));
const seen = (text: string) => ({ ok: true as const, text, ms: 1 });
const lines = (values: string[]): Look => async () => seen(values.join('\n'));
const row = (index: number, question: string, expression: string, written = '', unit = '元') =>
  ({ index, question, expression, written, unit, verdict: 'correct' });
const open = (...rows: ReturnType<typeof row>[]): Look => async ({ prompt }) => {
  assert.match(prompt, /开放题/);
  return seen(JSON.stringify({ rows }));
};
const never: Look = async () => { throw Error('不应请求识图'); };

function material(zone: string, printed: string[]) {
  const plan = bookPlan(zone);
  assert.ok(plan?.layout === 'relations', zone);
  const { page, kind, method, starts, ...activity } = plan;
  const ids = activity.groups.flat(), original = printedCells(activity);
  assert.equal(original.length, printed.length, zone);
  const writes = original.map((at, i) => ({ at, text: printed[i] }));
  assert.equal(relationAnswers(plan, writes)?.length, ids.length, zone);
  if (writes.length) assert.equal(relationAnswers(plan, [{ ...writes[0], text: '错误' }, ...writes.slice(1)]), undefined);
  const parts = starts.map(start => ({
    hit: '入口' + start, focus: '分清总数', facts: ['数量'], needs: '认识单位', difficulty: '列式',
    misconception: '单位混用', evidence: '说清含义',
    approaches: [{ name: '看图', when: '有疑问', check: '指一组', hint: '看单位', stop: '等孩子说' }],
  }));
  const q: Zone = {
    id: zone, kind, label: zone, box: [10, 10, 980, 980],
    teacher: { activity, prep: [{ method, goal: '列式', when: '有疑问', needs: '读题', hint: '看单位', stop: '等孩子说' }],
      teaching: { intent: '分清数量', parts },
      ...(ids.length && { feedback: { complete: '这道题完成了。', retry: '再看题里的条件。' } }) },
    regions: original.map(id => ({ id, kind: 'write', cell: 'blank', label: id, box: [100, 100, 200, 200] })),
    explanation: { methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const j = starts.indexOf(i);
      if (j < 0) return { say: '看一看' };
      const write = writes.filter(w => activity.fields.findIndex(f => f.includes(ids.indexOf(w.at))) === j);
      return { say: '看看题目', hit: parts[j].hit, ...(write.length && { write }) };
    }) }] },
  };
  return { page, zones: [q] };
}

function exercise(zone: string, printed: string[] = []) {
  const sheet = material(zone, printed);
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  const n = sheet.page;
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '模拟.pdf#' + n, src: '模拟.pdf', title: zone, layout: 'math', pages: [n], cut: 0, pick: false,
    notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const ids = gradingRows(zone).flat();
  assert.deepEqual([...rule.answers.keys()], ids);
  const fields: HandInPaper['fields'] = ids.map((cell, i) => ({ cell, box: [20, i * 90, 880, i * 90 + 80] }));
  const paper = { fields, image: 'data:image/jpeg;base64,' + createCanvas(720, 960).toBuffer('image/jpeg').toString('base64') };
  const items: SquareSubmission[] = ids.map((cell, i) => ({ cell, strokes: [[[120 + i, 20], [150, 280]]] }));
  assert.ok(SquareGradeSchema.safeParse({ submissions: items, paper }).success);
  const image = answerSheet(rule, items, paper);
  assert.ok(image);
  const save = (changes = items) => updateSheet(root, SQUARES_SOURCE, n, stored => {
    for (const { cell, strokes } of changes) stored.cells[cell] = strokes;
    return true;
  });
  const submit = (look: Look, rows = items) => gradeSquares(root, page, '模拟', look, rows, rule, undefined, undefined, image);
  const status = () => gradeSquares(root, page, '模拟', never, undefined, rule);
  return { ids, items, save, submit, status, rule, paper };
}

async function prices() {
  const packs = exercise('99-1');
  await packs.save();
  const wrong = await packs.submit(lines(['20', '3', '16', '1']));
  assert.deepEqual(wrong.corrections, [packs.ids[1]], '不能把一双的价钱当成四双的总价');
  assert.equal((await packs.submit(lines(['12']), [packs.items[1]])).medal, true);

  const ask = exercise('99-2', ['一个小蛋糕多少钱', '买九个这样的小蛋糕要多少钱']);
  const first = row(0, '每个蛋糕多少元', '24÷3'), second = row(1, '买9个这样的蛋糕要花多少元', '9×8');
  ask.items[0].strokes = encodeOral(first.question);
  await ask.save();
  assert.equal((await ask.submit(open(first, first))).verdict, 'unavailable', '错位回包不批');
  assert.equal((await ask.submit(open({ ...first, question: '别的问题' }), [ask.items[0]])).verdict, 'unavailable');
  const one = await ask.submit(open({ ...second, verdict: 'retry' }, first));
  assert.deepEqual(one.passed, ask.ids.slice(0, 1));
  assert.deepEqual(one.corrections, ask.ids.slice(1));
  const rest = ask.items.slice(1);
  for (const patch of [{ expression: '72÷9' }, { question: '买八个蛋糕多少钱' }, { question: '72元' }, { unit: '个' }]) {
    assert.equal((await ask.submit(open({ ...second, ...patch }), rest)).medal, false);
  }
  const ok = await ask.submit(async request => {
    const tasks = JSON.parse(request.prompt.split('\n').at(-1)!);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].index, 1);
    assert.equal(tasks[0].question, '', '手写的问题只交框位');
    return open(second)(request);
  }, rest);
  assert.equal(ok.medal, true);
  assert.equal(ok.openAnswers, undefined, '只交问题时不回填印刷得数');
  assert.equal((await ask.status()).medal, true);

  const shop = exercise('99-3', ['45元']);
  const pair = shop.items.slice(-2), question = row(3, '买四个羽毛球多少钱', '4×3', '12元');
  pair[0].strokes = encodeOral(question.question);
  await shop.save();
  assert.equal(answerSheet(shop.rule, [pair[0]], shop.paper), undefined);
  const both = await shop.submit(async request => {
    if (request.prompt.includes('开放题')) return open({ ...question, written: '15' })(request);
    assert.match(request.prompt, /共5行/);
    return seen('5×8=40元\n40\n5×9=45\n45\n45元');
  });
  assert.deepEqual(both.passed, shop.ids.slice(0, 5));
  assert.deepEqual(both.corrections, [pair[1].cell]);
  assert.equal(both.openAnswers?.[pair[1].cell]?.value, undefined);
  assert.equal((await shop.submit(open({ ...question, expression: '6×2' }), pair)).medal, false);
  assert.equal((await shop.submit(open({ ...question, expression: '1+2×4', written: '9' }), pair)).medal, false);
  assert.equal((await shop.submit(open({ ...question, written: '12只' }), pair)).verdict, 'unit');
  assert.equal((await shop.submit(open(question), pair)).medal, true);
  assert.deepEqual((await shop.status()).openAnswers?.[pair[1].cell], { unit: '元', value: '12', handwrittenUnit: true });
  assert.deepEqual(receiptCells(104, pair[0].cell), pair.map(s => s.cell));

  const change = row(3, '买两个足球多少钱', '45×2', '90');
  pair[0].strokes = encodeOral(change.question);
  await shop.save(pair);
  assert.equal((await shop.status()).medal, false);
  assert.equal((await shop.submit(open({ ...change, expression: '3×15×2' }), pair)).medal, false);
  assert.equal((await shop.submit(open(change), pair)).medal, true);
  pair[1].strokes = [[[100, 180], [420, 230]]];
  await shop.save(pair);
  assert.equal((await shop.submit(open({ ...change, expression: '2×(9×5)' }), pair)).medal, true);
}

async function division() {
  const cups = exercise('43-1', ['15', '3', '15', '5']);
  await cups.save();
  const wrong = await cups.submit(lines(['15', '3', '15÷3=5元', '5', '15', '5', '15÷3=5', '3个']));
  assert.deepEqual(wrong.corrections, [cups.ids[6]]);
  assert.equal((await cups.submit(lines(['15÷5=3(个)']), [cups.items[6]])).medal, true);

  const packs = exercise('44-2');
  await packs.save();
  assert.equal((await packs.submit(lines(['4', '5', '5']))).medal, true);
  const rules = exercise('44-5', ['1', '2', '1', '3', '1', '6']);
  await rules.save();
  const examples = await rules.submit(lines(['1', '2', '1', '3', '1', '6', '7÷7=1', '7÷1=7', '8÷4=2', '8÷1=2']));
  assert.deepEqual(examples.corrections, rules.ids.slice(-2));
  assert.equal((await rules.submit(lines(['8/8=1', '8/1=8']), rules.items.slice(-2))).medal, true);

  const facts = exercise('45-1', ['5', '4', '20', '20', '5', '4', '20', '4', '5']);
  const first = [facts.items[0], facts.items[3]];
  await facts.save(first);
  assert.deepEqual((await facts.submit(lines(['4', '20']), first)).passed, first.map(s => s.cell));
  await facts.save();
  assert.equal((await facts.submit(never, first)).verdict, 'pending', '不能挑同一组里的格子交');
  const duplicate = await facts.submit(lines(['4', '5', '20', '20', '5', '4', '20', '5', '4']));
  assert.deepEqual(duplicate.passed, facts.ids.slice(0, 3));
  assert.deepEqual(duplicate.corrections, facts.ids.slice(-2));
  const other = await facts.submit(lines(['20', '4', '5', '20', '4', '5']), facts.items.slice(3));
  assert.deepEqual(other.corrections, facts.ids.slice(-2));
  assert.deepEqual(receiptCells(50, facts.ids[4]), facts.ids.slice(3));
  assert.equal((await facts.submit(lines(['20', '4', '5', '20', '5', '4']), facts.items.slice(3))).medal, true);

  const mops = exercise('45-2');
  await mops.save();
  const mixed = await mops.submit(lines(['15÷3=5个班', '5', '15÷5=3班', '3']));
  assert.equal(mixed.verdict, 'unit');
  assert.deepEqual(mixed.corrections, [mops.ids[2]]);
  assert.equal((await mops.submit(lines(['15÷5=3把']), [mops.items[2]])).medal, true);
  const split = exercise('45-3', ['12', '÷', '3', '4', '元']);
  await split.save();
  assert.deepEqual((await split.submit(lines(['12', '×', '3', '4', '人']))).corrections, [split.ids[1], split.ids[4]]);
  split.items[1].strokes = [[[370, 135]], [[111, 401], [678, 401]], [[360, 620]]];
  await split.save([split.items[1]]);
  assert.equal((await split.submit(lines(['÷', '元']), [split.items[1], split.items[4]])).medal, true);

  const shop = exercise('45-4');
  await shop.save();
  const own = row(2, '十八元能买几顶帽子', '18÷6', '3', '顶');
  assert.equal(questionUnit(own.question), '顶');
  assert.equal(questionUnit('花20元能买多少条毛巾？'), '条');
  const offline = await shop.submit(async request => request.prompt.includes('开放题') ? never(request) : seen('6×5=30\n30\n24÷4=6\n6'));
  assert.deepEqual(offline.passed, shop.ids.slice(0, 4));
  assert.equal(offline.verdict, 'unavailable');
  const pair = shop.items.slice(-2);
  for (const patch of [{ expression: '3×6', written: '18' }, { expression: '20÷5', written: '4' },
    { question: '24元买几个茶杯', expression: '24÷4', written: '6', unit: '个' }]) {
    assert.equal((await shop.submit(open({ ...own, ...patch }), pair)).medal, false);
  }
  assert.equal((await shop.submit(open(own), pair)).medal, true);
}

try {
  for (const zone of ['100-1', '44-1', '44-4', '45-5']) {
    const sheet = material(zone, []);
    assert.ok(guideOnly(sheet, zone));
    assert.equal(squareRule(sheet, zone), undefined);
  }
  await prices();
  await division();
} finally {
  await rm(root, { recursive: true, force: true });
}
