/**
 * 竖式横排时先选对齐位置再写得数。制包和安装须逐列重算，不能相信槽序或教具脚本。
 * 合成一题检验讲解与作答分离、混排旧格、原笔、向下兼容及最高版本选取。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { AnswerCheckSchema, AnswerSchema, COLUMNS_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { columnLayout } from '../src/schema/book-math-columns.ts';
import { mathLessonKeys, mathPart } from '../src/schema/book-math-lesson-source.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const bind = ['setup', 'result'];
const slots = [
  { name: bind[0], codec: 'columns@1', entry: 'choice', label: '末位对齐' },
  { name: bind[1], codec: 'columns@1', entry: 'digits', label: '积' },
];
const view = { kind: 'columns', layout: 'product', bind };
const answer = { version: 1, slots, views: [view] };
const rule = { op: 'columnValues', bind, values: ['个位', '36'] };
const check = { version: 1, rules: [rule] };
const tool = { kind: 'product', a: 12, b: 3, mode: 'column', paper: 'setup' };
const instrument = { id: 'any-board', api: 2, slot: 'main', modes: ['guide'], stateVersion: 1, params: {} };
const blanks = [{ label: '末位对齐', kind: 'choice', choices: ['个位', '十位'] }, { label: '积', kind: 'digits' }];
const row = { tool, instrument, answer, blanks, lines: 1, prompt: '列竖式' };
for (const patch of [
  { slots: [] }, { slots: [...slots].reverse() }, { slots: [{ ...slots[0], value: '个位' }, slots[1]] },
  { slots: [slots[0], { ...slots[1], entry: '写数' }] }, { views: [{ ...view, layout: 'other' }] },
  { views: [{ ...view, bind: ['setup', 'setup'] }] }, { views: [{ ...view, solution: 36 }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
for (const length of [18, 19]) {
  const names = Array.from({ length }, (_, i) => 'c' + (i + 1));
  assert.equal(AnswerSchema.safeParse({ version: 1, slots: names.map(name => ({ ...slots[1], name })),
    views: [{ ...view, layout: 'longProduct', bind: names }] }).success, length === 18);
}
for (const patch of [{ values: ['36'] }, { values: ['个位', ''] }, { bind: ['a', 'a'] }, { calc: 'multiply' }])
  assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...rule, ...patch }] }).success);
for (const patch of [
  { tool: { ...tool, paper: undefined } }, { tool: { kind: 'instrument', ref: instrument }, instrument: undefined },
  { calculator: '验算' }, { form: ['□'] }, { coupled: true }, { instrument: { ...instrument, modes: ['guide', 'paper'] } },
  { instrument: undefined }, { blanks: [{ ...blanks[0], many: true }, blanks[1]] },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);
const entry = mathPart.parse(row);
const mixed = {
  parts: [mathPart.parse({ ...row, answer: undefined }), entry], keys: [['个位'], ['36']],
  groups: [['甲', '乙'], ['丙', '丁']], printed: [], answerChecks: [null, AnswerCheckSchema.parse(check)],
};
assert.deepEqual(mathLessonKeys(mixed), [['个位'], ['36'], ['个位'], ['36']]);
assert.equal(mathLessonKeys({ ...mixed, keys: [['个位']] }), undefined);
assert.equal(columnLayout({ kind: 'longDivision', a: 68, b: 2, paper: 'answer' }), undefined);
assert.equal(columnLayout({ kind: 'longDivision', a: 68, b: 2, paper: 'answer', verify: true }), 'longDivision');

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  for (const beat of s.questions[0].entries[1].beats.slice(0, 2)) beat.revealed = ['7.选项'];
  q.explanation.follow.entries[1].frames[2].demo = ['12×3=36'];
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), COLUMNS_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.21'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), COLUMNS_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'longProduct'; });
reject(({ part }) => { part.answer.slots[1].label = '十位'; });
reject(({ part }) => { part.answer.slots[1].entry = 'expression'; });
reject(({ part }) => { part.blanks[0].choices!.reverse(); });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].op = 'placeValue'; });
reject(({ teacher }) => { teacher.rules[0].values[0] = '十位'; });
reject(({ teacher }) => { teacher.rules[0].values[1] = '35'; });
reject(({ q }) => { q.activity.keys = [['个位'], ['36']]; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"values"|"teacher"|"columnValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!;
  assert.deepEqual([...grading.answers.values()], ['["个位"]', '["36"]']);
  assert.equal(answerScopes(sha256, 7).size, 0);
});
