/**
 * 用合成的积木作图检查旧笔、跨格配套和教师表。孩子先摆积木再自选方向画图，
 * 每一列都有独立合法的取值，三列跨方案拼在一起仍然不能通过。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, DRAWING_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { cubePuzzles } from '../src/schema/book-math-cube-views.ts';
import { drawingLayout } from '../src/schema/book-math-drawing.ts';
import { mathPart } from '../src/schema/book-math-lesson-source.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const bind = ['model', 'side', 'face'];
const tool = { kind: 'cubeViews', mode: '出题', goal: { count: 4 }, side: '左', look: '11' };
const { choices, keys } = cubePuzzles(4, '左', '11');
const instrument = { id: 'any-board', api: 2, slot: 'main', modes: ['guide'], stateVersion: 1, params: {} };
const blanks = [
  { label: '摆法', kind: 'cubeMarks', cols: 4, rows: 4, limit: 2 },
  { label: '方向', kind: 'choice', choices },
  { label: '视图', kind: 'cubeMarks', cols: 4, rows: 4, limit: 1 },
];
const slots = blanks.map(({ label, kind }, i) => ({ name: bind[i], codec: 'drawing@1', label, entry: kind }));
const view = { kind: 'drawing', layout: tool.kind, bind };
const answer = { version: 1, slots, views: [view] };
const rule = { op: 'drawingValues', bind, values: keys };
const check = { version: 1, rules: [rule] };
const row = { tool, instrument, answer, blanks, lines: 1, prompt: '选一个方向画图', coupled: true };
assert.equal(drawingLayout({ kind: 'cubeViews', mode: '连线' }), undefined);
assert.equal(drawingLayout({ kind: 'product', mode: 'column', a: 3, b: 2 }), undefined);
for (const patch of [
  { slots: [] }, { slots: [...slots].reverse() }, { slots: slots.map(s => ({ ...s, key: '1' })) },
  { views: [{ ...view, bind: ['model', 'side', 'side'] }] }, { views: [{ ...view, layout: 'unknown' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
for (const patch of [
  { values: keys.slice(1) }, { values: [keys[0], keys[1], keys[2].slice(1)] },
  { values: keys.map(() => Array(33).fill('1')) }, { values: keys.map(() => ['']) }, { values: keys.flat() },
]) assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...rule, ...patch }] }).success);
assert.ok(mathPart.safeParse(row).success);
for (const patch of [
  { coupled: undefined }, { calculator: '计算' }, { instrument: undefined },
  { instrument: { ...instrument, modes: ['guide', 'paper'] } },
  { form: ['□'] }, { blanks: [...blanks].reverse() }, { tool: { ...tool, mode: '转体' } },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { fields: [[], [0, 1, 2], []], groups: [bind], answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  const entry = s.questions[0].entries[1];
  Object.assign(entry.picture, { tool: part.tool, instrument: part.instrument });
  for (const beat of entry.beats) beat.revealed = beat.step === 2 ? bind.map(id => '7.' + id) : [];
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), DRAWING_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.22'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), DRAWING_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'gridMotion'; });
reject(({ part }) => { part.answer.slots[0].entry = 'digits'; });
reject(({ part }) => { part.answer.slots[2].label = '另一个方向'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[1].reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[0][0] = '11'; });
reject(({ teacher }) => { teacher.rules[0].values = keys.map(k => [k[0]]); });
reject(({ q }) => { q.activity.keys = keys; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"values"|"teacher"|"drawingValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  assert.deepEqual([...grading.answers.values()], keys.map(k => JSON.stringify(k)));
  assert.equal(answerScopes(sha256, 7).size, 0);
  const ids = [...grading.answers.keys()];
  const grade = (input: string[]) => gradeMathRow(plan, ids, input, grading.answers);
  assert.equal(keys[0].length, 18);
  for (const [i] of keys[0].entries()) assert.equal(grade(keys.map(k => k[i])).verdict, 'correct');
  assert.deepEqual(grade([keys[0][0], keys[1][0], keys[2][1]]), { verdict: 'retry', corrections: ids });
});
