/**
 * 数量关系的换题校验。制作时既要拒绝无解或多解的单选题，也要防止编写者把可交卷的
 * 答句、只听一听的入口和原书留白混在一起。用新参数检验跟学和批改取自同一道题。
 */
import './_book-current.ts';
import { shop, samePrice } from './_book-shop.ts';
import assert from 'node:assert/strict';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { answerKind, attachedCell, hasQuestionPair, relationPlan } from '../src/schema/book-activity.ts';
import { checkRelation, relationAnswers, relationProblem } from '../src/runtime/journal/book-relation-grade.ts';
import { readOpenGroups } from '../src/runtime/journal/book-open-grade.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { pageParts, pageZones, questionUnit } from '../src/schema/book-squares.ts';

function change(zone: string, model: unknown) {
  const { page, kind, method, starts, paper: _paper, ...activity } = relationPlan(zone)!;
  return GuideActivitySchema.safeParse({ ...activity, model });
}
for (const model of [
  { kind: 'compare', item: '袜子', units: ['双'], packs: [[3, 6], [2, 7]], buy: 4 },
  { kind: 'compare', item: '袜子', units: ['双'], packs: [[3, 6], [2, 4]] },
  { kind: 'compare', item: '袜子', units: ['双'], packs: [[3, 6], [3, 9]] },
  { kind: 'compare', item: '袜子', units: ['双'], packs: [[3, 7], [2, 4]] },
  { kind: 'compare', packs: [[3, 18], [4, 20]] },
  { kind: 'shop', items: [['毛巾', 5], ['茶杯', 4], ['帽子', 6]], first: 2, second: 24, example: 12,
    units: { 毛巾: ['条'], 茶杯: ['个'], 帽子: ['顶'] } },
  { kind: 'family', each: 4, groups: 4, item: '花', unit: '朵', groupUnit: '束', picture: ['花', 20, 30, 480, 240] },
  { kind: 'split', total: 17, parts: 5, token: '糖', units: ['颗'], picture: ['糖', 20, 30, 480, 240] },
  { kind: 'ask', total: 20, count: 3, more: 5, item: '面包', unit: '个', buyer: '小明' },
  { kind: 'rules', examples: [4, 5], expressions: ['5÷5', '6÷2', '3÷3', '7÷1', '4÷4', '9÷1'] },
  { kind: 'reflection', answer: 3 },
]) assert.equal(change('99-1', model).success, false, JSON.stringify(model));

const plan = relationPlan('44-2')!;
const model = { kind: 'compare' as const, item: '袜子', units: ['双'], packs: [[3, 18], [4, 20]] as [number, number][] };
assert.ok(change('44-2', model).success);
const variant = { ...plan, model };
assert.deepEqual(relationAnswers(variant, []), ['6', '5', '4']);

// 商品换名、换序时，题面、跟学和批改使用同一组量词。同为「支」的商品可以接受不同别称。
const { items } = shop;
assert.ok(change('45-4', shop).success);
for (const units of [undefined, [], ['支', '支'], ['支|顶']])
  assert.equal(change('45-4', { ...shop, items: [items[0], { ...items[1], units }, items[2]] }).success, false);
assert.equal(checkRelation(shop, 2, ['式'], ['24÷3=8支'], ['24÷3=8']).verdict, 'correct');
assert.equal(checkRelation(shop, 3, ['答'], ['8枝'], ['8']).verdict, 'correct');
assert.equal(checkRelation(shop, 3, ['答'], ['8个'], ['8']).verdict, 'unit');
const swapped = { ...shop, items: [items[0], items[2], items[1]] };
assert.ok(change('45-4', swapped).success);
assert.equal(checkRelation(swapped, 3, ['答'], ['6本'], ['6']).verdict, 'correct');
const household = { ...shop, items: [{ name: '毛巾', price: 5, units: ['条'] },
  { name: '帽子', price: 6, units: ['顶'] }, { name: '茶杯', price: 4, units: ['个', '只'] }] };
assert.ok(change('45-4', household).success);
assert.equal(checkRelation(household, 3, ['答'], ['4顶'], ['4']).verdict, 'correct');
assert.equal(relationProblem(household, 2)!.matches!('用24元买几只茶杯', '24÷4', '只', 2), true);
const sale = relationProblem(shop, 2)!;
assert.equal(sale.matches!('用18元买几支铅笔', '18÷3', '支', 2), true);
assert.equal(sale.matches!('用18元买几支铅笔', '18÷3', '本', 2), false);
const pen = { index: 2, question: '用18元买几支铅笔', cells: ['题', '答'] };
const [result] = await readOpenGroups(sale, [pen], '', async () => ({ ok: true, ms: 1, text: JSON.stringify({
  rows: [{ index: 2, question: pen.question, written: '6枝', expression: '18÷3', unit: '支', verdict: 'correct' }],
}) }), { image: { data: Buffer.from('答卷'), mime: 'image/jpeg' }, fields: pen.cells.map(cell => ({ cell, box: [0, 0, 100, 100] })) });
assert.equal(result.verdict, 'correct');
assert.equal(questionUnit('花18元买几支铅笔'), '支');
assert.equal(questionUnit('花18元买多少盒彩笔', ['盒']), '盒');

assert.ok(change('99-3', samePrice).success);
const incomplete = samePrice.questions.map(q => q.kind === 'cost' && q.equivalent ? { ...q, equivalent: { name: '书包' } } : q);
assert.equal(change('99-3', { ...samePrice, questions: incomplete }).success, false);
assert.match(relationProblem(samePrice, 3)!.stems[3], /2支铅笔的钱正好可以买一只书包/);

const ask = { kind: 'ask' as const, buyer: '小雨', item: '铅笔', unit: '支', total: 24, count: 3, more: 9 };
assert.ok(change('99-2', ask).success);
const pencils = { ...relationPlan('99-2')!, model: ask };
const questions = ['一支铅笔多少钱', '买九支这样的铅笔要多少钱'];
assert.deepEqual(relationAnswers(pencils, printedCells(pencils).map((at, i) => ({ at, text: questions[i] }))), questions);
assert.equal(relationProblem(ask, 1)!.matches!('一支铅笔多少钱', '24÷3', '元', 0), true);
assert.equal(relationProblem(ask, 1)!.matches!('每人能买几支铅笔', '24÷3', '元', 0), false);
const eraser = { ...ask, item: '橡皮', unit: '块' };
assert.equal(relationProblem(eraser, 1)!.matches!('一块橡皮几块钱', '24÷3', '元', 0), true);

for (const zone of [43, 44, 45, 99, 100].flatMap(n => pageZones(n + 5))) {
  const p = relationPlan(zone);
  if (!p) continue;
  assert.ok(change(zone, p.model).success, zone);
  const printed = printedCells(p);
  const cells = new Set(pageParts(zone).flatMap(part => part.cells));
  for (const id of p.groups.flat()) {
    const key: string = p.page + '.' + id;
    assert.equal(attachedCell(zone, key), !printed.includes(id), key);
    assert.ok(cells.has(key), key);
    if (answerKind(zone, key) === 'question') assert.equal(hasQuestionPair(zone, key), p.model.kind === 'shop');
  }
}
assert.deepEqual(printedCells(relationPlan('43-1')!), ['43-格0', '43-格1', '43-格2', '43-格3']);
assert.deepEqual(printedCells(relationPlan('99-3')!), ['99-示范-足球价钱']);
