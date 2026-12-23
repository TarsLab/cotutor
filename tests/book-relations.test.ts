/**
 * 数量关系的换题校验。制作时既要拒绝无解或多解的单选题，也要防止编写者把可交卷的
 * 答句、只听一听的入口和原书留白混在一起。用新参数检验跟学和批改取自同一道题。
 */
import assert from 'node:assert/strict';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { answerKind, attachedCell, hasQuestionPair, relationPlan } from '../src/schema/book-activity.ts';
import { relationAnswers } from '../src/runtime/journal/book-relation-grade.ts';
import { relationSteps } from '../src/schema/book-relation-steps.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

function change(zone: string, model: unknown) {
  const { page, kind, method, starts, ...activity } = relationPlan(zone)!;
  return GuideActivitySchema.safeParse({ ...activity, model });
}
for (const model of [
  { kind: 'compare', packs: [[3, 6], [2, 7]], buy: 4 },
  { kind: 'compare', packs: [[3, 6], [2, 4]] },
  { kind: 'compare', packs: [[3, 6], [3, 9]] },
  { kind: 'compare', packs: [[3, 7], [2, 4]] },
  { kind: 'shop', items: [['文具', 3]], first: 2, second: 9 },
  { kind: 'shop', items: [['毛巾', 5], ['茶杯', 4], ['帽子', 6]], first: 2, second: 10 },
  { kind: 'family', each: 4, groups: 4 },
  { kind: 'split', total: 17, parts: 5 },
  { kind: 'ask', total: 20, count: 3, more: 5, item: '面包' },
  { kind: 'rules', expressions: ['5÷5', '6÷2', '3÷3', '7÷1', '4÷4', '9÷1'] },
  { kind: 'reflection', answer: 3 },
]) assert.equal(change('99-1', model).success, false, JSON.stringify(model));

const plan = relationPlan('44-2')!;
const model = { kind: 'compare' as const, packs: [[3, 18], [4, 20]] as [number, number][] };
assert.ok(change('44-2', model).success);
const variant = { ...plan, model };
assert.deepEqual(relationAnswers(variant, []), ['6', '5', '4']);
assert.equal(relationSteps(variant, 2).at(-1)!.demo![0], '4 双装最便宜。');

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
