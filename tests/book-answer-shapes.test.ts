/**
 * 用合成题检查填绘的原格、候选写法和混排。直线可从任一端读，另一格的端点数仍只有一个值。
 * 分数题也能只写数。分割图可能在手写格之后，两种情况都不能凭题目类型推定控件。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/book-math-lesson-grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, SHAPES_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { mathPart } from '../src/schema/book-math-lesson-source.ts';
import { shapeLayout } from '../src/schema/book-math-shapes.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

assert.equal(shapeLayout({ kind: 'partition' }, [{ kind: 'digits' }, { kind: 'dividers' }]), 'partition');
assert.equal(shapeLayout({ kind: 'fraction' }, [{ kind: 'shade' }, { kind: 'shade' }, { kind: 'text' }]), 'fraction');
assert.equal(shapeLayout({ kind: 'fraction' }, [{ kind: 'fraction' }]), undefined);
assert.equal(shapeLayout({ kind: 'wall' }, [{ kind: 'digits' }]), undefined);
assert.equal(shapeLayout({ kind: 'corners' }, [{ kind: 'angles' }, { kind: 'tags' }]), undefined);
assert.equal(shapeLayout({ kind: 'polygon' }, []), undefined);

const tool = { kind: 'straight', mode: '直线', letters: 'ABC', points: [[215, 150], [580, 150], [380, 240]], through: 'AB' };
const blanks = [{ kind: 'trace', letters: 'ABC', label: '描出直线' }, { kind: 'choice', label: '端点数', choices: ['0', '1', '2'] }];
const bind = ['line', 'count'];
const slots = blanks.map(({ kind, label }, i) => ({ name: bind[i], label, entry: kind, codec: 'shapes@1' }));
const view = { kind: 'shapes', layout: tool.kind, bind };
const answer = { version: 1, slots, views: [view] };
const values = [['直线AB', '直线BA'], ['0']];
const rule = { op: 'shapeValues', bind, values };
const check = { version: 1, rules: [rule] };
const instrument = { id: 'any-shape', api: 2, slot: 'main', modes: ['guide'], stateVersion: 1, params: {} };
const row = { tool, blanks, instrument, answer, prompt: '过两点画直线，数端点。', lines: 1 };
assert.ok(mathPart.safeParse(row).success);
for (const patch of [
  { slots: [] }, { slots: slots.slice().reverse() }, { slots: slots.map(s => ({ ...s, key: '0' })) },
  { views: [{ ...view, bind: ['line', 'line'] }] }, { views: [{ ...view, layout: 'other' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
for (const invalid of [values.flat(), values.slice(1), [[], ['0']], [[' '], ['0']], [Array(33).fill('A'), ['0']]])
  assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...rule, values: invalid }] }).success);
const seven = Array.from({ length: 7 }, (_, i) => 's' + i);
assert.ok(!AnswerSchema.safeParse({ ...answer, slots: seven.map(name => ({ ...slots[0], name })),
  views: [{ ...view, bind: seven }] }).success);
for (const patch of [
  { coupled: true }, { calculator: '计算' }, { instrument: undefined }, { form: ['□'] },
  { instrument: { ...instrument, modes: ['guide', 'paper'] } }, { blanks: blanks.slice().reverse() },
  { blanks: blanks.slice(1), answer: { ...answer, slots: slots.slice(1), views: [{ ...view, bind: bind.slice(1) }] } },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo: ['直线AB有0个端点'] });
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), SHAPES_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.23'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), SHAPES_MIN_VERSION);
function reject(change: (d: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'angle'; });
reject(({ part }) => { part.answer.slots[1].entry = 'digits'; });
reject(({ part }) => { part.answer.slots[0].label = '换线'; });
reject(({ teacher }) => { teacher.rules[0].op = 'drawingValues'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[0].pop(); });
reject(({ teacher }) => { teacher.rules[0].values[0][1] = '直线AC'; });
reject(({ teacher }) => { teacher.rules[0].values[1][0] = '3'; });
reject(({ q }) => { q.activity.keys = values; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"values"|"teacher"|"shapeValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  assert.equal(answerScopes(sha256, 7).size, 0);
  const ids = [...grading.answers.keys()];
  const grade = (i: number, input: string) => gradeMathRow(plan, [ids[i]], [input], grading.answers);
  for (const line of values[0]) assert.equal(grade(0, line).verdict, 'correct');
  assert.equal(grade(1, '0').verdict, 'correct');
  assert.deepEqual(grade(0, '直线AC'), { verdict: 'retry', corrections: [ids[0]] });
  assert.deepEqual(grade(1, '2'), { verdict: 'retry', corrections: [ids[1]] });
  assert.equal(grade(0, '?').verdict, 'unclear');
  assert.equal(gradeMathRow(plan, ids, ['直线BA', '0'], grading.answers).verdict, 'unclear');
});
