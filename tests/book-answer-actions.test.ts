/**
 * 用合成的数量关系、路线和分配律检查操作题协议。数量名与横式各有等价写法，
 * 两段路和路程必须成组，手动换切点时不能按跟学示例逐格判。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, ACTIONS_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { actionLayout, actionLayouts } from '../src/schema/legacy-math/actions.ts';
import { mathPart, mathLessonKeys } from '../src/schema/book-lesson-material.ts';
import { quantityWork, type Quantity } from '../src/schema/legacy-math/quantity.ts';
import { quantityProblem } from '../src/schema/legacy-math/quantity-source.ts';
import { routeWork, type RideRoutes } from '../src/schema/legacy-math/ride-routes.ts';
import { rideRoutesProblem } from '../src/schema/legacy-math/ride-routes-source.ts';
import { splitWork } from '../src/schema/legacy-math/split-product.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'my-actions', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
function actions(layout: string, blanks: {kind: string; label: string}[], values: string[][]) {
  const slots = blanks.map(({ kind, label }, i) => ({ name: 's' + (i + 1), codec: 'actions@1', label, entry: kind }));
  const bind = slots.map(s => s.name);
  const answer = { version: 1, slots, views: [{ kind: 'actions', layout, bind }] };
  const check = { version: 1, rules: [{ op: 'actionValues', bind, values }] };
  return { answer, check, bind };
}
const quantity: Quantity = { kind: 'quantity', family: '购物', known: [5, 7, null], units: ['元', '支', '元'] };
const { formulas, expressions, demo } = quantityWork(quantity);
const blanks = [{ kind: 'terms', label: '总价', family: '购物' }, { kind: 'digits', label: '答数', suffix: '元' }];
const { answer, check } = actions(quantity.kind, blanks, [formulas, ['35']]);
const row = { tool: quantity, prompt: '买七支笔要花多少钱？', lines: 2, blanks, answer, instrument };
assert.equal(actionLayouts.length, 13);
const move = [{ kind: 'pourMoves' }, { kind: 'digits' }];
assert.equal(actionLayout({ kind: 'meanPile', mode: '分一分' }, move), 'meanPile');
assert.equal(actionLayout({ kind: 'meanPile', mode: '填表' }, move), undefined);
assert.equal(actionLayout(quantity, []), undefined);
assert.equal(actionLayout(quantity, [...blanks].reverse()), undefined);
assert.equal(actionLayout({ kind: 'sumGrid' }, blanks), undefined);
assert.ok(mathPart.safeParse(row).success);
assert.ok(!AnswerSchema.safeParse(actions(quantity.kind, Array(5).fill(blanks[0]), []).answer).success);
for (const patch of [
  { instrument: { ...instrument, modes: ['guide', 'paper'] } }, { form: ['例'] },
  { coupled: true }, { calculator: '验算' }, { instrument: undefined }, { blanks: [...blanks].reverse() },
  { instrument: { ...instrument, api: 1 } }, { instrument: { ...instrument, modes: ['paper'] } },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);
for (const patch of [
  { slots: [] }, { slots: [...answer.slots].reverse() }, { slots: answer.slots.map(s => ({ ...s, key: '甲' })) },
  { views: [{ ...answer.views[0], bind: ['s1', 's1'] }] }, { views: [{ ...answer.views[0], layout: 'unknown' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
for (const values of [[['甲']], [['甲'], []], [Array(7).fill('甲'), ['乙']], [['甲'], ['']], ['甲', '乙']])
  assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...check.rules[0], values }] }).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo: demo });
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), ACTIONS_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.26'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), ACTIONS_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'basket'; });
reject(({ part }) => { part.answer.slots[0].entry = 'digits'; });
reject(({ teacher }) => { teacher.rules[0].op = 'drawingValues'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[0] = [formulas[0]]; });
reject(({ teacher }) => { teacher.rules[0].values[0] = [formulas.join('|')]; });
const fullBlanks = mathPart.parse({ ...row, answer: undefined,
  blanks: [blanks[0], { kind: 'expression', label: '列式' }, blanks[1]] }).blanks;
assert.equal(quantityProblem(quantity, fullBlanks, demo, [formulas, expressions, ['35']]), undefined);
assert.ok(quantityProblem(quantity, fullBlanks, demo, [formulas, [expressions.join('|')], ['35']]));
reject(({ teacher }) => { teacher.rules[0].values[1] = ['36']; });
reject(({ teacher }) => { teacher.rules[0].values[1].push('36'); });
reject(({ q }) => { q.activity.keys = [['35']]; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"actionValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  assert.equal(answerScopes(sha256, 7).size, 0);
  const [first, last] = grading.answers.keys();
  for (const formula of formulas) assert.equal(gradeMathRow(plan, [first], [formula], grading.answers).verdict, 'correct');
  assert.equal(gradeMathRow(plan, [first], ['单价÷数量'], grading.answers).verdict, 'retry');
  assert.equal(gradeMathRow(plan, [last], ['35'], grading.answers).verdict, 'correct');

  function group<T extends { kind: string }, B extends { kind: string; label: string }>(
    tool: T, fields: B[], values: string[][], coupled = false,
  ) {
    const { answer, bind, check } = actions(tool.kind, fields, values);
    const data = { tool, instrument, blanks: fields, answer, prompt: '试一试', lines: 2 };
    const part = mathPart.parse({ ...data, coupled: coupled || undefined });
    assert.ok(!mathPart.safeParse({ ...data, coupled: coupled ? undefined : true }).success);
    const keys = mathLessonKeys({ parts: [part], printed: [], groups: [bind], answerChecks: [AnswerCheckSchema.parse(check)] });
    assert.deepEqual(keys, values);
    const answers = new Map(bind.map((id, i) => [id, JSON.stringify(keys[i])]));
    const activity = { ...plan, parts: [part], groups: [bind], fields: [bind.map((_, i) => i)] };
    return (input: string[], ids = bind) => gradeMathRow(activity, ids, input, answers);
  }

  const all = group(quantity, [blanks[0], { kind: 'expression', label: '列式' }, blanks[1]], [formulas, expressions, ['35']]);
  for (const line of expressions) assert.equal(all([line], ['s2']).verdict, 'correct');

  const road: RideRoutes = { kind: 'rideRoutes', first: ['1.1', '2.2'], second: ['1.3', '2.4', '3.6'] };
  const routes = routeWork(road).rows.map(r => r.keys);
  const parts = [
    { kind: 'choice', label: '第一段', choices: road.first }, { kind: 'choice', label: '第二段', choices: road.second },
    { kind: 'decimalKeys', label: '路程', mode: '等值', suffix: '千米' },
  ];
  const ride = group(road, parts, parts.map((_, i) => routes.map(r => r[i])), true);
  for (const r of routes) assert.equal(ride(r).verdict, 'correct');
  assert.deepEqual(ride([routes[0][0], routes[0][1], routes[5][2]]), { verdict: 'retry', corrections: ['s1', 's2', 's3'] });
  assert.deepEqual(ride([routes[1][0], '?', routes[1][2]]), { verdict: 'unclear', corrections: ['s2'] });
  assert.throws(() => group(road, parts, parts.map((_, i) => routes.map(r => r[i]).slice(1)), true));
  group({ ...road, shortest: true }, parts, routes[0].map(v => [v]));
  const shortest = { ...road, shortest: true } as const;
  const { demo: routeDemo } = routeWork(shortest);
  const routeBlanks = mathPart.parse({ tool: shortest, instrument, blanks: parts, prompt: '试一试', lines: 2 }).blanks;
  const routeKeys = routes[0].map(v => [v]);
  assert.equal(rideRoutesProblem(shortest, routeBlanks, routeDemo, routeKeys, false), undefined);
  routeBlanks[1] = { kind: 'choice', label: '第二段', choices: ['1.3', '2.4,3.6'] };
  assert.ok(rideRoutesProblem(shortest, routeBlanks, routeDemo, routeKeys, false));

  const split = { kind: 'splitProduct', whole: 24, times: 7 } as const;
  const cut = group(split, [{ kind: 'factorCut', whole: 24, label: '分成两段' },
    ...['左边', '右边', '总数'].map(label => ({ kind: 'digits', label }))], splitWork(split).keys.map(v => [v]));
  assert.equal(cut(['6', '42', '126', '168']).verdict, 'correct');
  assert.deepEqual(cut(['6', '41', '126', '168']), { verdict: 'retry', corrections: ['s2'] });
  assert.deepEqual(cut(['0', '0', '168', '168']), { verdict: 'retry', corrections: ['s1'] });
});
