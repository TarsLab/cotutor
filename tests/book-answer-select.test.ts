/**
 * 从合成的风车题贯穿制包、查新、公开答卷和家庭判题。
 * 方向与角度按同一列序取值，单格的多组线段和多选集合不能套用此规则。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, SELECT_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { mathLessonKeys, mathPart } from '../src/schema/book-lesson-material.ts';
import { selectLayout, selectLayouts, selectTool } from '../src/schema/legacy-math/select.ts';
import { dialWork, type SpinDial } from '../src/schema/legacy-math/spin-dial.ts';
import { edgeAnswers, edgeDemo } from '../src/schema/legacy-math/edge-sort.ts';
import { edgeSortProblem, edgeSortTool } from '../src/schema/legacy-math/edge-sort-source.ts';
import { turnProblem } from '../src/schema/legacy-math/turn-series-source.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const tool: SpinDial = { kind: 'spinDial', task: { item: '风车', from: 0, to: 3 } };
const { demo, keys } = dialWork(tool);
const instrument = { id: 'choose', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
const blanks = [{ kind: 'choice', label: '方向', choices: ['顺', '逆'] }, { kind: 'digits', label: '转角' }];
function declaration(layout: string, fields: {kind: string; label: string}[], values: string[][]) {
  const slots = fields.map(({ kind, label }, i) => ({ name: 's' + (i + 1), codec: 'select@1', label, entry: kind }));
  const bind = slots.map(s => s.name);
  return { answer: { version: 1, slots, views: [{ kind: 'select', layout, bind }] },
    check: { version: 1, rules: [{ op: 'selectValues', bind, values }] } };
}
const { answer, check } = declaration(tool.kind, blanks, keys);
const row = { tool, blanks, instrument, answer, prompt: '同一片叶子是怎么转的？', lines: 2, coupled: true };
assert.equal(selectLayouts.length, 8);
assert.equal(selectTool({ kind: 'campusMap' }, [blanks[1]]), undefined);
assert.equal(selectLayout(tool, [...blanks].reverse()), undefined);
assert.equal(selectLayout({ kind: 'edgeSort' }, blanks), undefined);
assert.ok(mathPart.safeParse(row).success);
for (const patch of [
  { instrument: undefined }, { instrument: { ...instrument, api: 1 } }, { instrument: { ...instrument, modes: ['guide', 'paper'] } },
  { form: ['例'] }, { coupled: undefined }, { calculator: '验算' }, { blanks: [...blanks].reverse() },
]) assert.ok(!mathPart.safeParse({ ...row, ...patch }).success);
for (const patch of [
  { slots: [] }, { slots: [...answer.slots].reverse() }, { slots: answer.slots.map(s => ({ ...s, key: '顺' })) },
  { views: [{ ...answer.views[0], bind: ['s1', 's1'] }] }, { views: [{ ...answer.views[0], layout: 'basket' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...patch }).success);
assert.ok(!AnswerSchema.safeParse(declaration(tool.kind, [...blanks, ...blanks], []).answer).success);
for (const values of [[], [keys[0]], [[], []], [keys[0], Array(33).fill('90')], [['顺'], [' ? ']]])
  assert.ok(!AnswerCheckSchema.safeParse(declaration(tool.kind, blanks, values).check).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const part = structuredClone(row), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo });
  Object.assign(s.questions[0].entries[1].picture, { tool: part.tool, instrument: part.instrument });
  return { q, s, part, teacher };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), SELECT_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.27'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), SELECT_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ part }) => { part.answer.views[0].layout = 'campusMap'; });
reject(({ part }) => { part.answer.slots[0].entry = 'digits'; });
reject(({ part }) => { part.answer.slots[0].label = '改'; });
reject(({ part }) => { Object.assign(part.blanks[0], { many: true }); });
reject(({ teacher }) => { teacher.rules[0].op = 'actionValues'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[1].reverse(); });
reject(({ teacher }) => { teacher.rules[0].values[1].pop(); });
reject(({ q }) => { q.activity.keys = keys; });
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"selectValues"/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
  const ids = [...grading.answers.keys()];
  const grade = (line: string[]) => gradeMathRow(plan, ids, line, grading.answers);
  for (const line of [['逆', '90'], ['顺', '270']]) assert.equal(grade(line).verdict, 'correct');
  assert.deepEqual(grade(['顺', '90']), { verdict: 'retry', corrections: ids });
  assert.deepEqual(grade(['逆', '?']), { verdict: 'unclear', corrections: [ids[1]] });
});
const half: SpinDial = { kind: 'spinDial', task: { item: '花瓣', number: 2 } };
const repeated = dialWork(half).keys;
const part = mathPart.parse({ ...row, tool: half });
assert.deepEqual(mathLessonKeys({ parts: [part], groups: [['甲','乙']], printed: [],
  answerChecks: [AnswerCheckSchema.parse(declaration(half.kind, blanks, repeated).check)] }), [['顺','逆'], ['180','180']]);

const edges = [[[160,70],[640,70]], [[640,70],[640,270]], [[640,270],[160,270]], [[160,270],[160,70]]];
const edgeTool = edgeSortTool.parse({ kind: 'edgeSort', mode: '找垂直', want: 2, edges });
const fields = [{ kind: 'edgeGroups' as const, label: '选两组', paint: false, size: 4 }];
const groups = edgeAnswers(edgeTool);
assert.equal(groups.length, 6);
const single = declaration('edgeSort', fields, [groups]);
const edge = mathPart.parse({ ...row, coupled: undefined, tool: edgeTool, blanks: fields, answer: single.answer });
assert.deepEqual(mathLessonKeys({ parts: [edge], groups: [['线段']], printed: [],
  answerChecks: [AnswerCheckSchema.parse(single.check)] }), [groups]);
assert.ok(edgeSortProblem(edgeTool, fields, edgeDemo(edgeTool), [[groups.join('|')]]));
assert.ok(turnProblem({ kind: 'turnSeries', item: 'quarter', given: [0,90,180], options: [270,0,90] },
  [{ kind: 'choice', label: '下一幅', choices: ['左边','中间,右边'] }], [['左边']]));
