/**
 * 用真实格序验乘法单元的原笔与交卷。换乘数、换圈法和自拟问题要按整行判断，
 * 不能用上一种写法的凭据补齐另一种，附卷和测量出的横线也要能给老师看。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { SquareGradeSchema } from '../src/schema/lesson.ts';
import { timesLessonPlan } from '../src/schema/book-activity.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { answerRegion, printedCells } from '../src/schema/book-reasoning.ts';
import { encodeOral, pageParts } from '../src/schema/book-squares.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { guideOnly, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { checkTimes, timesAnswers, timesProblem } from '../src/runtime/journal/book-times-grade.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'times-grade-'));
const copied = (...text: string[]): Look => async () => ({ ok: true, text: text.join('\n'), ms: 1 });

function material(zone: string, text = '') {
  const p = timesLessonPlan(zone)!;
  const original = printedCells(p), values = text ? text.split(' ') : [];
  assert.equal(values.length, original.length, zone);
  const writes = original.map((at, i) => ({ at, text: values[i] }));
  assert.ok(timesAnswers(p, writes), zone);
  if (writes.length) {
    assert.equal(timesAnswers(p, writes.slice(1)), undefined);
    assert.equal(timesAnswers(p, [...writes, { ...writes[0], text: '错位' }]), undefined);
  }
  return mathLesson(zone, p, writes);
}

function paper(zone: string, text = '') {
  const rule = squareRule(material(zone, text), zone);
  assert.ok(rule, zone);
  return mathPaper(root, rule);
}

function locations() {
  assert.equal(guideOnly(material('10-1'), '10-1'), true);
  const page = material('11-2', '4 7 2 4+4+4=12');
  const line = page.zones[0].regions![0];
  delete line.cell;
  line.src = 'measured';
  assert.ok(squareRule(page, '11-2'));
  delete line.src;
  assert.ok(answerRegion(line, true), '孩子端不保留编者来源');
  assert.equal(squareRule(page, '11-2'), undefined);
  const single = material('17-4', '1 一');
  const fact = pageParts('17-4')[1];
  const atFact = { base: '模拟', key: fact.key, revision: '0'.repeat(16), square: { cell: fact.cells[0], phase: 'write' as const } };
  assert.match(squareContext(atFact, [single], {})!.where, /乘法口诀/);
  for (const [zone, ink, label] of [
    ['14-1.1', encodeMatch(1, 4), '「3+3」连到「6×4」'],
    ['20-1.1', encodeMatch(3, 12), '小马踩了3×4'],
    ['20-1.2', encodeMatch(8, 17), '点数是9、空'],
  ] as const) {
    const sheet = material(zone);
    const { key, cells: [cell] } = pageParts(zone).find(p => p.cells.length)!;
    const at = { base: '模拟', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
    assert.ok(squareContext(at, [sheet], { [cell]: ink })?.where.includes(label), zone);
    assert.ok(!squareContext(at, [sheet], {})?.where.includes(label), zone);
  }
}

async function actions() {
  for (const [zone, choices, values] of [
    ['14-1.1', 4, [0, 1, 1, 2, 2, 3, 3, 3]],
    ['20-1.1', 12, [6, 0, 1, 5, 7, 2, 8, 3, 10, 9, 11, 4]],
    ['20-1.2', 17, [2, 5, 8, 11, 14]],
  ] as const) {
    const q = paper(zone);
    assert.equal(submittedGroups(q.rule, q.items, q.paper.fields), undefined);
    q.items.forEach((item, i) => { item.strokes = encodeMatch(values[i], choices); });
    assert.ok(SquareGradeSchema.safeParse({ submissions: q.items }).success);
    if (zone === '20-1.1') {
      assert.equal(SquareGradeSchema.safeParse({ submissions: [...q.items, q.items[0]] }).success, false);
      const pen = { ...q.items[0], strokes: [[[120, 20], [150, 280]]] };
      assert.equal(SquareGradeSchema.safeParse({ submissions: [pen, ...q.items.slice(1)] }).success, false);
    }
    q.items[1].strokes = q.items[0].strokes;
    await q.save();
    const missed = await q.submit(noLook);
    assert.equal(missed.medal, false);
    assert.deepEqual(missed.corrections, [q.ids[1]], zone);
    q.items[1].strokes = encodeMatch(values[1], choices);
    await q.save();
    const retry = zone === '20-1.1' ? q.items.slice(0, 3) : [q.items[1]];
    assert.equal((await q.submit(noLook, retry)).medal, true, zone);
    assert.equal((await q.status()).medal, true);
  }
}

async function rows() {
  const dots = paper('14-1.4', '6 3 3 6');
  await dots.save();
  const same = await dots.submit(copied('3', '6', '3', '6'));
  assert.equal(same.medal, false, '不能把同一方向填两次');
  assert.equal((await dots.submit(copied('3', '6', '6', '3'))).medal, true);
  dots.items[0].strokes = [[[10, 15], [20, 250]]];
  await dots.save();
  assert.deepEqual((await dots.status()).passed, []);
  assert.equal((await dots.submit(noLook, [dots.items[0]])).verdict, 'pending');

  const cake = paper('13-2.1', '3 4 4+4+4=12 4×3=12');
  await cake.save();
  assert.equal((await cake.submit(copied('4', '3', '4+4+4=12', '4×3=12'))).medal, false);
  assert.equal((await cake.submit(copied('4', '3', '3+3+3+3=12', '4×3=12'))).medal, true);
  const peaches = paper('21-2', '3 4 + 1 13');
  await peaches.save();
  assert.equal((await peaches.submit(copied('5', '3', '−', '2', '13'))).medal, true);
  const reverse = paper('19-1.2', '2×3=6 3×2=6 4×5=20 5×4=20 1×2=2 2×1=2');
  await reverse.save();
  const bad = await reverse.submit(copied('3×2=6', '3×2=6', '5×4=20', '4×5=20', '2×1=2', '1×2=2'));
  assert.deepEqual(bad.passed, reverse.ids.slice(2));
  assert.equal((await reverse.submit(copied('3×2=6', '2×3=6'), reverse.items.slice(0, 2))).medal, true);
}

async function writing() {
  const one = paper('17-4', '1 一');
  one.items[1].strokes = [[[100, 330], [800, 330]]];
  await one.save();
  assert.equal((await one.submit(copied('1', '一'))).medal, true);
  const signs = paper('24-1.2', '+ × × × × −');
  signs.items[5].strokes = one.items[1].strokes;
  await signs.save();
  assert.equal((await signs.submit(copied('+', '×', '×', '×', '×', '−'))).medal, true);
  const table = Array.from({ length: 36 }, (_, i) => String((i % 6 + 1) * (Math.floor(i / 6) + 1)))
    .filter((_, i) => ![0, 1, 6].includes(i));
  const grid = paper('24-1.1', table.join(' '));
  await grid.save();
  const error = await grid.submit(copied(...table.slice(0, -1), '35'));
  assert.equal(error.passed.length, 32);
  assert.deepEqual(error.corrections, grid.ids.slice(-1));
  assert.equal((await grid.submit(copied('36'), grid.items.slice(-1))).medal, true);

  const split = paper('15-1.1', '4 5+5+5+5 5 4+4+4+4+4 10+10=20');
  await split.save();
  assert.equal((await split.submit(copied('4', '5+5+5+5', '5', '4+4+4+4+4', '20=5×4'))).medal, false);
  assert.equal((await split.submit(copied('20=10×2=9+10'), split.items.slice(-1))).verdict, 'calculation');
  assert.equal((await split.submit(copied('20=10×2=10+10'), split.items.slice(-1))).medal, true);
  const cars = paper('29-1.3');
  await cars.save();
  assert.equal((await cars.submit(copied('5×5=25', '25', '5×5+5×5=50', '50元'))).medal, true);
  const pencils = paper('19-1.4', '5×2=10 5×3=15');
  await pencils.save();
  assert.equal((await pencils.submit(copied('5×2=10（支）', '5×3=15个'))).verdict, 'unit');
  assert.equal((await pencils.submit(copied('3×5=15支'), pencils.items.slice(-1))).medal, true);
}

function forest() {
  const q = paper('27-1.3'), plan = timesLessonPlan('27-1.3')!;
  const mark = (expr: string, index = 2) => {
    const cells = q.ids.slice(index, index + 2);
    return checkTimes(plan, cells, [expr, index ? '20' : '12'], cells.map(id => q.rule.answers.get(id)!)).verdict;
  };
  assert.equal(mark('8+4=12', 0), 'correct');
  for (const expr of ['12+8', '12+4+4', '4×3+4×2', '2×4+12', '4×(3+2)', '4+4+4+4+4']) {
    assert.equal(mark(expr + '=20（画）'), 'correct', expr);
  }
  for (const expr of ['10+10', '12+7+1', '2×10', '6×2+8', '4×6-4', '4×(7-2)']) {
    assert.equal(mark(expr + '=20'), 'equation', expr);
  }
  assert.equal(mark('4×3+4×2=21'), 'calculation');
  assert.equal(mark('12+8=20根'), 'unit');
}

async function change() {
  // 即使识图把孩子的数字和错误算式一起判为正确，也不能写入通过凭据。
  const food = paper('27-1.5'), cells = food.items.slice(-2);
  const question = '我有20元，买一张鸡蛋饼和一杯小米粥，还剩多少钱？';
  cells[0].strokes = encodeOral(question);
  await food.save(cells);
  const submit = (expression: string, written: string) => food.submit(copied(JSON.stringify({
    rows: [{ index: 2, question, expression, written, unit: '元', verdict: 'correct' }],
  })), cells);
  for (const [expr, written] of [['20-6+4', '18'], ['20-4+6', '22'], ['20-(6-4)', '18'], ['6+4', '10']]) {
    assert.equal((await submit(expr, written)).verdict, 'unavailable', expr);
    assert.deepEqual((await food.status()).passed, []);
  }
  assert.equal((await submit('20−（6＋4）', '18元')).verdict, 'answer');
  assert.equal((await submit('20−（6＋4）', '10元')).verdict, 'correct');
  assert.deepEqual((await food.status()).passed, cells.map(x => x.cell));
}

async function shopping() {
  const paint = paper('27-1.1');
  const question = '买2盒6元一盒的水彩笔要多少钱';
  const pair = paint.items.slice(-2);
  pair[0].strokes = encodeOral(question);
  await paint.save();
  assert.equal(submittedGroups(paint.rule, [pair[0]], paint.paper.fields), undefined);
  const look = (expression: string, written: string): Look => async request => {
    const rows = [{ index: 1, question, expression, written, unit: '元', verdict: 'correct' }];
    return (request.prompt.includes('开放题') ? copied(JSON.stringify({ rows })) : copied('4×5=20', '20'))(request);
  };
  const wrong = await paint.submit(look('6×2', '11'));
  assert.deepEqual(wrong.passed, paint.ids.slice(0, 2));
  assert.equal(wrong.openAnswers?.[pair[1].cell]?.value, undefined);
  assert.equal((await paint.submit(look('6×6', '36'), pair)).medal, false);
  assert.equal((await paint.submit(look('2×6', '12'), pair)).medal, true);
  assert.equal((await paint.status()).openAnswers?.[pair[1].cell]?.value, '12');

  // 先说单价再提问题。识图即使把计价的一盒当成购买数，也不能给勋章。
  const quoted = '一盒水彩笔4元，买3盒多少钱？';
  pair[0].strokes = encodeOral(quoted);
  await paint.save(pair);
  const priced = (expression: string, written: string) => paint.submit(copied(JSON.stringify({
    rows: [{ index: 1, question: quoted, expression, written, unit: '元', verdict: 'correct' }],
  })), pair);
  assert.equal((await priced('4×1', '4')).medal, false);
  assert.deepEqual((await priced('4×3', '4')).corrections, [pair[1].cell]);
  assert.equal((await priced('4×3', '12')).medal, true);

  const cases: ['paint' | 'food' | 'stationery', string, string, boolean][] = [
    ['paint', '买4盒5元一盒的水彩笔，一共多少元？', '5×4', false],
    ['paint', '6元的水彩笔买两盒多少钱？', '6×2', true],
    ['paint', '买6盒每盒4元的水彩笔多少钱？', '6×6', false],
    ['paint', '水彩笔一盒4元，三盒多少钱？', '4×3', true],
    ['paint', '一盒水彩笔5元，买4盒一共多少钱？', '5×4', false],
    ['stationery', '买4本日记本要多少钱？', '5×4', true],
    ['stationery', '一支自动铅笔3元，买4支要多少钱？', '3×4', true],
    ['stationery', '橡皮2元一块，买4块多少钱？', '2×4', true],
    ['stationery', '橡皮2元一块，买4块多少钱？', '2×1', false],
    ['stationery', '买3个笔袋多少钱？', '6×3', false],
    ['stationery', '买四块橡皮多少钱？', '2×4', true],
    ['food', '一张鸡蛋饼比一杯粥贵多少？', '6+6', false],
    ['food', '一张鸡蛋饼比一杯小米粥贵多少？', '6-4', true],
    ['food', '买2张鸡蛋饼和一杯粥共多少元？', '2×6+4', true],
    ['food', '买2根玉米多少元？', '5×2', true],
    ['food', '鸡蛋饼一张6元，买两张要多少钱？', '6×2', true],
    ['food', '买两张鸡蛋饼和一杯粥共多少钱？', '2×4+6', false],
    ['food', '我有十元，买一张鸡蛋饼后还剩多少钱？', '10-6', true],
    ['food', '我有十元，买一张鸡蛋饼后还剩多少钱？', '20-6', false],
    ['food', '付20元，买两张蛋饼和一杯粥，找回多少钱？', '20-6×2-4', true],
    ['food', '付20元，买两张蛋饼和一杯粥，找回多少钱？', '20-(4+2×6)', true],
    ['food', '付20元，买两张蛋饼和一杯粥，找回多少钱？', '20-(4+2×5)', false],
    ['food', '我有5元，买一张鸡蛋饼还差多少钱？', '6-5', true],
    ['food', '买一张蛋饼和一杯粥共多少元？', '20-6-4', false],
    ['food', '买一根玉米和一杯小米粥共多少元？', '5+4', false],
  ];
  const plans = { food: timesLessonPlan('27-1.5')!, stationery: timesLessonPlan('26-2')!, paint: timesLessonPlan('27-1.1')! };
  const breakfast = timesProblem(plans.food, 0)?.matches!;
  assert.ok(breakfast('20元可以买几杯小米粥？', '20÷4', '杯', 0));
  assert.equal(breakfast('20元可以买几杯小米粥？', '20÷4', '张', 0), false);
  for (const [task, text, expr, ok] of cases) assert.equal(timesProblem(plans[task], 0)?.matches?.(text, expr, '元', 0), ok, text);
}

try {
  locations();
  await actions();
  await rows();
  await writing();
  forest();
  await change();
  await shopping();
  console.log('乘法附卷、连线与圈点、交换乘数、转写和自拟问题通过');
} finally {
  await rm(root, { recursive: true, force: true });
}
