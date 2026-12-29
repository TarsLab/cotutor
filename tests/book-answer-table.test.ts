/**
 * 用合成表格验证从制稿、安装到家庭核对的边界。读图的试做与正式选择分开，
 * 猜拳可交换整列，植树可交换整行，示范值不能限制孩子自己选的顺序。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, TABLE_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { chartDemo, type BarChart } from '../src/schema/legacy-math/bar-chart.ts';
import { chanceExample } from '../src/schema/legacy-math/chance-table.ts';
import { mathPart, mathLessonKeys } from '../src/schema/book-lesson-material.ts';
import { plantingWork, relations, sites } from '../src/schema/legacy-math/planting.ts';
import { tableLayout, tableTrial } from '../src/schema/legacy-math/table.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'my-chart', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
function table(layout: string, blanks: {kind: string; label: string}[], values: string[][]) {
  const slots = blanks.map(({ kind, label }, i) => ({ name: 's' + (i + 1), codec: 'table@1', label, entry: kind }));
  const bind = slots.map(s => s.name);
  const answer = { version: 1, slots, views: [{ kind: 'table', layout, bind }] };
  const check = { version: 1, rules: [{ op: 'tableValues', bind, values }] };
  return { answer, check, bind };
}
const chart: BarChart = { kind: 'barChart', items: ['甲', '乙', '丙'], ticks: 5, step: 2, unit: '本',
  series: [{ name: '本数', color: '蓝', values: [8, 4, 8] }], ask: '最多和最少' };
const blanks = [{ label: '最多', kind: 'choice', choices: chart.items, many: true },
  { label: '最少', kind: 'choice', choices: chart.items }];
const { answer, check } = table(chart.kind, blanks, [['甲、丙'], ['乙']]);
const row = { tool: chart, prompt: '哪组最多，哪组最少？', lines: 1, blanks, answer,
  instrument: { ...instrument, modes: ['guide', 'paper'] } };
assert.equal(tableLayout(chart, []), undefined);
assert.equal(tableLayout({ kind: 'sampleLog' }, blanks), undefined);
assert.equal(tableTrial(chart, [{ kind: 'barHeights' }]), false);
assert.ok(mathPart.safeParse(row).success);
assert.ok(mathPart.safeParse({ ...row, instrument }).success);
for (const patch of [
  { coupled: true }, { calculator: '验算' }, { instrument: undefined }, { blanks: [...blanks].reverse() },
  { instrument: { ...instrument, api: 1 } }, { instrument: { ...instrument, modes: ['paper'] } },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);
for (const patch of [
  { slots: [] }, { slots: [...answer.slots].reverse() }, { slots: answer.slots.map(s => ({ ...s, key: '甲' })) },
  { views: [{ ...answer.views[0], bind: ['s1', 's1'] }] }, { views: [{ ...answer.views[0], layout: 'unknown' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
for (const values of [[['甲']], [['甲'], []], [['甲', '乙'], ['乙']], [['甲'], ['']], ['甲', '乙']])
  assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...check.rules[0], values }] }).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo: [chartDemo(chart)] });
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), TABLE_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.24'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), TABLE_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'cashBook'; });
reject(({ part }) => { part.answer.slots[0].entry = 'digits'; });
reject(({ teacher }) => { teacher.rules[0].op = 'drawingValues'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[0] = ['丙、甲']; });
reject(({ teacher }) => { teacher.rules[0].values = [['甲、丙', '乙'], ['乙', '甲']]; });
reject(({ q }) => { q.activity.keys = [['乙']]; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"tableValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  assert.equal(answerScopes(sha256, 7).size, 0);
  const [first] = grading.answers.keys();
  assert.equal(gradeMathRow(plan, [first], ['甲、丙'], grading.answers).verdict, 'correct');
  assert.equal(gradeMathRow(plan, [first], ['甲'], grading.answers).verdict, 'retry');

  function group<T extends {kind: string}>(tool: T, fields: {kind: string; label: string}[], values: string[][], coupled = false) {
    const { answer, bind, check } = table(tool.kind, fields, values);
    const data = { tool, instrument, blanks: fields, answer, prompt: '补全表格', lines: 2, coupled: coupled || undefined };
    const part = mathPart.parse(data);
    assert.ok(!mathPart.safeParse({ ...data, instrument: row.instrument }).success);
    const keys = mathLessonKeys({ parts: [part], printed: bind, groups: [bind], answerChecks: [AnswerCheckSchema.parse(check)] })!;
    assert.deepEqual(keys, values);
    const answers = new Map(bind.map((id, i) => [id, JSON.stringify(keys[i])]));
    const activity = { ...plan, parts: [part], groups: [bind], fields: [bind.map((_, i) => i)] };
    return (input: string[]) => gradeMathRow(activity, bind, input, answers).verdict;
  }
  const example = chanceExample('猜拳').keys;
  const cells = example.map((_, i) => ({ kind: 'choice', choices: ['○', '△', '□'], label: String(i), onPage: true }));
  const chance = group({ kind: 'chanceTable', mode: '猜拳' }, cells, example.map(v => [v]));
  const nineteen = [...cells, cells[0]];
  assert.ok(!AnswerSchema.safeParse(table('chanceTable', nineteen, []).answer).success);
  assert.equal(chance([...example].reverse()), 'correct');
  assert.equal(chance(example.map((v, i) => i === 10 ? example[9] : v)), 'retry');
  assert.equal(chance(example.map((v, i) => i === 9 ? '?' : v)), 'unclear');

  const planting = { kind: 'planting', task: '补表' } as const;
  const columns = plantingWork(planting).keys;
  const plant = group(planting, [1, 2].flatMap(i => [
    { kind: 'choice', label: '种法' + i, choices: sites, onPage: true },
    { kind: 'treeRow', label: '图' + i, places: 5 },
    { kind: 'choice', label: '关系' + i, choices: relations, onPage: true },
    { kind: 'digits', label: '棵数' + i },
  ]), columns, true);
  for (const k of [0, 1, 2, 3]) assert.equal(plant(columns.map(c => c[k])), 'correct');
  assert.equal(plant(columns.map((c, i) => c[i === 2 ? 1 : 0])), 'retry');
});
