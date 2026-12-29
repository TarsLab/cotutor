/**
 * 联动预览只消费原格。用虚构的水果单价验证示范值、实填重算与孩子端隔离；
 * 折纸完整保留每条路线，不能把两种折法任意拼接。测试不使用真书或私有讲稿。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, PREVIEW_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { creaseWork, foldWays } from '../src/schema/book-math-crease.ts';
import { mathPart, mathLessonKeys } from '../src/schema/book-math-lesson-source.ts';
import { previewLayout, previewLayouts } from '../src/schema/book-math-preview.ts';
import { surveySample, type SurveyProduct } from '../src/schema/book-math-survey-product.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'my-preview', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
function preview(layout: string, blanks: {kind: string; label: string}[], values: string[][]) {
  const slots = blanks.map(({ kind, label }, i) => ({ name: 's' + (i + 1), codec: 'preview@1', label, entry: kind }));
  const bind = slots.map(s => s.name);
  const answer = { version: 1, slots, views: [{ kind: 'preview', layout, bind }] };
  const check = { version: 1, rules: [{ op: 'previewValues', bind, values }] };
  return { answer, check, bind };
}
const survey: SurveyProduct = { kind: 'surveyProduct', mode: '果价', item: '苹果', weight: '2.5' };
const samplePrice = surveySample(survey);
const blanks = ['元/千克', '元'].map((suffix, i) =>
  ({ label: i ? '总价' : '单价', kind: 'decimalKeys', suffix, mode: '等值' }));
const { answer, check } = preview(survey.kind, blanks, samplePrice.values.map(value => [value]));
const row = { tool: survey, prompt: '按单价算总价', lines: 2, blanks, answer, instrument };
assert.equal(previewLayouts.length, 12);
for (const [tool, entry] of [
  [{ kind: 'decimalColumn', verify: true }, 'decimalKeys'],
  [{ kind: 'decimalColumn', arrange: true }, 'columnSeat'],
  [{ kind: 'decimalProduct', mode: '验算' }, 'decimalKeys'],
  [{ kind: 'decimalProduct', work: true }, 'decimalKeys'],
  [{ kind: 'decimalProduct', mode: '变倍' }, 'digits'],
  [{ kind: 'operationLaw', decimal: true }, 'decimalKeys'],
  [{ kind: 'integerRings', other: {} }, 'digits'],
] as const) {
  assert.equal(previewLayout(tool, [{ kind: entry }]), tool.kind);
  assert.equal(previewLayout({ kind: tool.kind }, [{ kind: entry }]), undefined);
}
assert.equal(previewLayout({ kind: 'operationLaw', decimal: true, numbers: [] }, blanks), undefined);
assert.equal(previewLayout(survey, []), undefined);
assert.equal(previewLayout({ kind: 'fold' }, blanks), undefined);
assert.ok(mathPart.safeParse(row).success);
assert.ok(!AnswerSchema.safeParse(preview(survey.kind, Array(10).fill(blanks[0]), []).answer).success);
for (const patch of [
  { instrument: { ...instrument, modes: ['guide', 'paper'] } }, { form: ['例'] },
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
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo: samplePrice.demo });
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), PREVIEW_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.25'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), PREVIEW_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'exchangeSheet'; });
reject(({ part }) => { part.answer.slots[0].entry = 'digits'; });
reject(({ teacher }) => { teacher.rules[0].op = 'drawingValues'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[0] = ['7']; });
reject(({ teacher }) => { teacher.rules[0].values = [['6.5', '7'], ['16.25', '17.5']]; });
reject(({ q }) => { q.activity.keys = [['7']]; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"previewValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  assert.equal(answerScopes(sha256, 7).size, 0);
  const ids = [...grading.answers.keys()];
  const price = (row: string[]) => gradeMathRow(plan, ids, row, grading.answers).verdict;
  assert.equal(price(['7', '17.50']), 'correct');
  assert.equal(price(['7', samplePrice.values[1]]), 'retry');
  assert.equal(price(['?', '17.5']), 'unclear');

  const tool = { kind: 'crease', paper: '正方形' } as const;
  const fields = foldWays.map((choices, i) => ({ kind: 'choice', label: '折法' + i, choices }));
  const { keys } = creaseWork(tool);
  const fold = preview(tool.kind, fields, keys);
  const data = { tool, instrument, blanks: fields, answer: fold.answer, prompt: '折出两条垂直的折痕', lines: 2 };
  assert.ok(!mathPart.safeParse(data).success);
  const part = mathPart.parse({ ...data, coupled: true });
  const { bind } = fold;
  const answers = mathLessonKeys({ parts: [part], printed: [], groups: [bind], answerChecks: [AnswerCheckSchema.parse(fold.check)] });
  assert.deepEqual(answers, keys);
  const rules = new Map(bind.map((name, i) => [name, JSON.stringify(answers[i])]));
  const activity = { ...plan, parts: [part], groups: [bind], fields: [[0, 1, 2]] };
  const grade = (values: string[]) => gradeMathRow(activity, bind, values, rules).verdict;
  for (let k = 0; k < 4; k++) assert.equal(grade(keys.map(column => column[k])), 'correct');
  assert.equal(grade([keys[0][0], keys[1][0], keys[2][3]]), 'retry');
});
