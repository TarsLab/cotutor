/**
 * 用合成卷检查标记和版式共用的版本门槛、公开题面与交卷。
 * 配对首步从全体解法中任选，等式可以另举一例，统计试做不能接管正式格。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, MARK_LAYOUT_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { mathPart } from '../src/schema/book-lesson-material.ts';
import { groupWork, regroupDemo } from '../src/schema/legacy-math/regroup.ts';
import { lawWork, type OperationLaw } from '../src/schema/legacy-math/operation-law.ts';
import { fieldLayout, layoutTrial } from '../src/schema/legacy-math/layout.ts';
import { markLayout } from '../src/schema/legacy-math/marks.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'arrange', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
const trial = { ...instrument, modes: ['guide', 'paper'] };
const digits = (n: number) => Array.from({length: n}, (_, i) => ({kind: 'digits', label: '填数' + (i+1)}));
const tool = { kind: 'regroup', expression: '13+25+87' };
const { choices, pairs, best, total } = groupWork(tool.expression)!;
const order = [best.line, ...choices.filter(x => x !== best.line)];
const keys = [order, order.map(s => pairs.find(p => p.line === s)!.value), order.map(() => total)];
const blanks = [{ kind: 'choice', label: '首步', choices }, ...digits(2)];
const law: OperationLaw = { kind: 'operationLaw', law: '加法交换律' };
const example = lawWork(law);

function sample(kind: 'mark' | 'layout' = 'mark') {
  const mark = kind === 'mark', data = mark ? tool : law;
  const values = mark ? keys : example.values.map(x => [String(x)]);
  const demo = mark ? regroupDemo(tool.expression) : [example.first + '＝' + example.last];
  const fields = mark ? blanks : digits(4);
  const slots = fields.map(({kind: entry, label}, i) => ({name: 's' + i, codec: kind + '@1', label, entry}));
  const bind = slots.map(s => s.name);
  const answer = {version: 1, slots, views: [{kind, layout: data.kind, bind}]};
  const part = structuredClone({tool: data, blanks: fields, instrument, answer, prompt: '算一算', lines: demo.length,
    coupled: mark ? true : undefined});
  const check = structuredClone({version: 1, rules: [{op: kind + 'Values', bind, values}]});
  const q = structuredClone(source), s = structuredClone(stage);
  const cells = fields.map((_, i) => '格' + (i+1));
  Object.assign(q.activity.parts[1], part);
  Object.assign(q.activity, {answerChecks: [null, check, null], groups: [cells], fields: [[], fields.map((_, i) => i), []]});
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], { demo });
  const entry = s.questions[0].entries[1];
  Object.assign(entry.picture, {tool: part.tool, instrument: part.instrument});
  entry.beats[2].revealed = cells.map(c => '7.' + c);
  return { q, s, part, check };
}
const pack = ({q,s}: ReturnType<typeof sample>) => compile(q,s);
for (const kind of ['mark', 'layout'] as const) {
  const {part, check} = sample(kind);
  assert.ok(mathPart.safeParse(part).success);
  assert.ok(!mathPart.safeParse({...part, instrument: trial}).success);
  assert.ok(!mathPart.safeParse({...part, coupled: !part.coupled || undefined}).success);
  assert.ok(!mathPart.safeParse({...part, calculator: '验算'}).success);
  assert.ok(!AnswerSchema.safeParse({...part.answer, slots: [...part.answer.slots].reverse()}).success);
  for (const first of [[], ['?'], Array(11).fill('1'), ['1','2']]) {
    const rule = check.rules[0];
    assert.ok(!AnswerCheckSchema.safeParse({version: 1, rules: [{...rule, values: [first,...rule.values.slice(1)]}]}).success);
  }
  const compiled = pack(sample(kind)), old = compile();
  assert.equal(checkGuideRelease(compiled), MARK_LAYOUT_MIN_VERSION);
  assert.throws(() => checkGuideRelease(compiled, '0.6.28'), /低估/);
  for (const both of [[old,compiled],[compiled,old]]) assert.equal(packAnswerMinimum(both), '0.6.29');
  const pages = compiled.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
  assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"teacher"|"markValues"|"layoutValues"/);
  await withBookActivities(summary.activities, async () => {
    const grading = squareRule(pages[0], zone)!, plan = mathLessonPlan(zone)!;
    const ids = [...grading.answers.keys()];
    const grade = (line: string[]) => gradeMathRow(plan, ids, line, grading.answers);
    if (kind === 'mark') {
      for (const i of order.keys()) assert.equal(grade(keys.map(k => k[i])).verdict, 'correct');
      assert.deepEqual(grade([order[1], keys[1][0], total]), {verdict: 'retry', corrections: ids});
      assert.deepEqual(grade([order[1], '?', total]), {verdict: 'unclear', corrections: [ids[1]]});
    } else {
      assert.equal(grade(['11','6','6','11']).verdict, 'correct');
      assert.deepEqual(grade(['11','6','6','12']), {verdict: 'retry', corrections: [ids[0],ids[3]]});
    }
  });
  function reject(change: (x: ReturnType<typeof sample>) => void) {
    const x = sample(kind);
    change(x);
    assert.throws(() => pack(x));
  }
  reject(x => { x.check.rules[0].op = kind === 'mark' ? 'layoutValues' : 'markValues'; });
  reject(x => { x.check.rules[0].bind.reverse(); });
  reject(x => { x.part.answer.slots[0].label = '其他'; });
  reject(x => { x.check.rules[0].values[1][0] = '17'; });
  if (kind === 'mark') {
    reject(x => { x.check.rules[0].values.forEach(column => column.pop()); });
    reject(x => { Object.assign(x.part.blanks[0], {choices: [best.line, order.slice(1).join(',')]}); });
  }
}
const freq = {kind: 'frequency', ask: '分组', groups: [{name: '身高', data: [1,2], limits: [1]}]};
const stats = sample('layout').part;
const fields = digits(2), slots = stats.answer.slots.slice(0,2);
const views = [{kind: 'layout', layout: 'frequency', bind: slots.map(s => s.name)}];
assert.ok(mathPart.safeParse({...stats, tool: freq, blanks: fields, instrument: trial, answer: {version: 1, slots, views}}).success);
assert.ok(layoutTrial(freq, fields));
assert.ok(!AnswerSchema.safeParse({version: 1, slots: slots.slice(0,1),
  views: [{...views[0], bind: [slots[0].name]}]}).success);
assert.equal(fieldLayout({...freq, ask: '查等级'}, fields), undefined);
assert.equal(fieldLayout({...law, decimal: true}, digits(4)), undefined);
assert.equal(fieldLayout({...law, numbers: [1,2]}, digits(4)), undefined);
assert.equal(markLayout({kind:'decimalProduct',mode:'辨析'}, blanks.slice(0,1)), undefined);
assert.equal(markLayout(tool, blanks.slice(0,2)), undefined);
assert.equal(markLayout({kind:'runningScores',scores:[[1,2]]}, [{kind:'rankCards'}]), undefined);
