/**
 * 分类表和点选答卷从原笔到家庭服务。开放表换标准、换列或只改一处，都不能借旧凭据凑齐。
 * 按原图独立给出示范与孩子的分法，检查整卷顺序、局部订正和混合题的识图范围。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { sortingPlan } from '../src/schema/book-activity.ts';
import { questionName } from '../src/schema/book-division.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { checkInk } from '../src/schema/book-sharing-tasks.ts';
import { SquareGradeSchema } from '../src/schema/lesson.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { guideOnly, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { sortingAnswers } from '../src/runtime/journal/book-sorting-grade.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'sorting-'));
const copied = (text: string): Look => async () => ({ ok: true, text, ms: 1 });
const table = (text: string, columns?: number[][], valid = true) =>
  copied(JSON.stringify({ written: text.split(' '), ...(columns && { columns, valid }) }));

function material(zone: string, text = '') {
  const plan = sortingPlan(zone)!;
  const values = text ? text.split(' ') : [];
  const cells = printedCells(plan);
  assert.equal(cells.length, values.length, zone);
  const writes = cells.map((at, i) => ({ at, text: values[i] }));
  if (plan.task === 'signs') writes.push(...writes.slice(0, 3));
  assert.ok(sortingAnswers(plan, writes), zone);
  if (writes.length) {
    assert.equal(sortingAnswers(plan, writes.slice(1)), undefined);
    assert.equal(sortingAnswers(plan, [{ ...writes[0], text: '其他' }, ...writes.slice(1)]), undefined);
  }
  return mathLesson(zone, plan, writes);
}

function paper(zone: string, text = '') {
  const rule = squareRule(material(zone, text), zone);
  assert.ok(rule, zone);
  return mathPaper(root, rule);
}

async function marks() {
  const b = paper('5-1');
  const boxes = [1, 2, 2, 3, 2, 0, 0, 1, 0, 1, 2, 3, 1, 1, 0, 2, 1, 3];
  b.items.forEach((item, i) => { item.strokes = encodeMatch(boxes[i], 4); });
  assert.ok(SquareGradeSchema.safeParse({ submissions: b.items }).success);
  assert.ok(!SquareGradeSchema.safeParse({ submissions: [...b.items, b.items[0]] }).success);
  assert.ok(!SquareGradeSchema.safeParse({ submissions: [...b.items.slice(1), { ...b.items[0], strokes: encodeMatch(4, 5) }] }).success);
  assert.equal(submittedGroups(b.rule, b.items, []), undefined);
  b.items[1].strokes = encodeMatch(3, 4);
  await b.save();
  const first = await b.submit(noLook);
  assert.deepEqual(first.corrections, [b.ids[1]]);
  assert.equal(first.passed.length, 17);
  b.items[1].strokes = encodeMatch(2, 4);
  await b.save([b.items[1]]);
  assert.ok((await b.submit(noLook, [b.items[1]])).medal);
  assert.ok((await b.status()).medal);

  const pairs = paper('6-1');
  pairs.items.forEach((item, i) => { item.strokes = checkInk(i !== 5); });
  await pairs.save();
  assert.ok((await pairs.submit(noLook)).medal);
  const { key, cells: [cell] } = pageParts('5-1').at(-1)!;
  const position = { base: '模拟', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
  assert.match(squareContext(position, [material('5-1')], { [cell]: encodeMatch(1, 4) })!.where, /1号放在蓝方/);
}

async function mixed() {
  const leaves = paper('2-2.1', '6 4 3 3');
  leaves.items.forEach((item, i) => {
    if (i % 2) item.strokes = encodeMatch([5, 3, 2, 1][Math.floor(i / 2)], 6);
  });
  assert.equal(leaves.paper.fields.length, 4);
  assert.equal(submittedGroups(leaves.rule, leaves.items, leaves.paper.fields.slice(1)), undefined);
  await leaves.save();
  const result = await leaves.submit(copied('6\n4\n3\n3'));
  assert.deepEqual(result.corrections, [leaves.ids[7]]);
  assert.equal(result.passed.length, 7);
  leaves.items[7].strokes = encodeMatch(2, 6);
  await leaves.save();
  assert.ok((await leaves.submit(noLook, [leaves.items[7]])).medal);

  const cars = paper('7-1.1', '4');
  cars.items.slice(1).forEach((item, i) => { item.strokes = checkInk([0, 1, 3, 6].includes(i)); });
  assert.deepEqual(cars.paper.fields.map(f => f.cell), [cars.ids[0]]);
  await cars.save();
  const checked = await cars.submit(noLook);
  assert.deepEqual(checked.passed, cars.ids.slice(1));
  assert.ok((await cars.submit(copied('4'), [cars.items[0]])).medal);
  for (const [zone, text, printed] of [['1-2', '4 5 3', ''], ['2-2.2', '5 4 2 2 1', ''], ['7-1.3', '3 6 6 7 8', '3 6 6 7 8']]) {
    const p = paper(zone, printed);
    await p.save();
    assert.ok((await p.submit(copied(text.replaceAll(' ', '\n')))).medal, zone);
  }
}

async function tables() {
  const p = paper('3-1', '7 7 抱球 没抱球 1 13');
  const football = [[11], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14]];
  await p.save();
  const wrong = await p.submit(table('7 7 没抱球 抱球 1 13', football.slice().reverse()));
  assert.deepEqual(wrong.passed, p.ids.slice(0, 2));
  assert.deepEqual(wrong.corrections, p.ids.slice(-2));
  const second = p.items.slice(2);
  assert.equal((await p.submit(table('  抱球 没抱球 1 13', [[1], [11, ...football[1].slice(1)]]), second)).verdict, 'unavailable');
  assert.equal((await p.submit(table('  抱球 没抱球 1 13', football), second.slice(1))).verdict, 'pending');
  assert.ok((await p.submit(table('  没抱球 抱球 13 1', football.slice().reverse()), second)).medal);
  p.items[2].strokes = [[[0, 0], [100, 300]]];
  await p.save([p.items[2]]);
  assert.deepEqual((await p.status()).passed, p.ids.slice(0, 2));

  const shirt = paper('4-1.1', '上衣 裤子 5 4');
  const columns = [[2, 5, 7, 9], [1, 3, 4, 6, 8]];
  await shirt.save([shirt.items[2]]);
  assert.equal((await shirt.submit(noLook, [shirt.items[2]])).verdict, 'answer');
  await shirt.save();
  assert.equal((await shirt.submit(table('裤子 裤子 4 5', columns))).verdict, 'retry');
  assert.equal((await shirt.submit(table('裤子 上衣 4 5', columns, false))).verdict, 'retry');
  assert.equal((await shirt.submit(table('裤子 上衣 4 5', [[2, 5, 7, 9], [1, 2, 3, 4, 6]]))).verdict, 'unavailable');
  assert.equal((await shirt.submit(table('裤子 上衣 4 5', [[2, 5], [1, 3]]))).verdict, 'unavailable');
  assert.equal((await shirt.submit(table('裤子 上衣 4件 5条', columns))).verdict, 'retry');
  assert.ok((await shirt.submit(table('裤子 上衣 4条 5件', columns))).medal);

  const animal = paper('4-1.2', '有翅膀 没翅膀 5 4');
  await animal.save();
  assert.ok((await animal.submit(table('鸟类 非鸟类 4 5', [[2, 3, 6, 7], [1, 4, 5, 8, 9]]))).medal);
  const cards = paper('6-2.1', '三角形 正方形 圆形 4 5 6');
  await cards.save();
  assert.equal((await cards.submit(table('苹果 梨 桃 4 5 6'))).verdict, 'retry');
  assert.equal((await cards.submit(table('圆形 正方形 三角形 ? 5 4'))).verdict, 'unclear');
  assert.equal((await cards.submit(table('圆 正方形 三角形 6人 5人 4人'))).verdict, 'retry');
  assert.ok((await cards.submit(table('○ □ △ 6张 5（张） 4'))).medal);

  const signs = paper('8-1.1', '4 2 3 颜色 蓝底 黄底 红圈 个数 5 2 2');
  await signs.save();
  assert.deepEqual((await signs.submit(copied('4个\n2块\n3'), signs.items.slice(0, 3))).passed, signs.ids.slice(0, 3));
  const rest = signs.items.slice(3);
  const colors = [[2, 7], [4, 5], [1, 3, 6, 8, 9]];
  assert.equal((await signs.submit(table('   颜色 红圈 黄底 蓝底 个数 2 2 5', [colors[1], colors[0], colors[2]]), rest)).verdict, 'unavailable');
  assert.ok((await signs.submit(table('   颜色 红圈 黄底 蓝底 个数 2 2 5', colors), rest)).medal);

  const sub = paper('8-1.2', '减数 一位数 两位数 道数 7 4');
  await sub.save();
  assert.ok((await sub.submit(table('减法 退位 不退位 道数 5 6', [[2, 3, 6, 9, 11], [1, 4, 5, 7, 8, 10]]))).medal);
  const shape = paper('9-1.2', '类别 平面 立体 个数 15 13');
  await shape.save();
  const solid = [1, 6, 7, 11, 15, 16, 17, 19, 20, 22, 25, 26, 27];
  const flat = Array.from({ length: 28 }, (_, i) => i + 1).filter(i => !solid.includes(i));
  assert.ok((await shape.submit(table('类别 立体 平面 个数 13 15', [solid, flat]))).medal);
}

try {
  for (const zone of ['2-1', '7-1.2', '9-1.1', '9-2.1']) {
    const page = material(zone);
    assert.ok(guideOnly(page, zone));
    assert.equal(squareRule(page, zone), undefined);
  }
  assert.deepEqual(['2-1', '6-1', '6-2.1', '9-2.1'].map(questionName), ['说一说', '例3续', '做一做', '成长小档案']);
  await marks();
  await mixed();
  await tables();
  console.log('分类表、换列、改标准与分批交卷，涂圈、选车和纽扣原笔通过');
} finally {
  await rm(root, { force: true, recursive: true });
}
