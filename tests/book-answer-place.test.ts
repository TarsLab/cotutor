/**
 * 同问的数位键盘和手写格按各自的原笔工作。用合成题验证规则、格序、组合门槛和残缺原笔。
 * 手写格继续使用原页队列，不能因相邻的键盘格而要求额外的编辑版本。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { AnswerCheckSchema, AnswerSchema, PLACE_MIN_VERSION, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { placeInk } from '../src/schema/legacy-math/place-value.ts';
import type { StoredBookInk, ZonePage } from '../src/schema/index.ts';
import { answerBases, answerInkState, answerScopes, editAnswer } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const labels = ['写作', '约是'];
const slots = labels.map((label, i) => ({ label, name: 'p' + (i + 1), codec: 'place@1', entry: i ? 'digits' : '写数' }));
const bind = slots.map(s => s.name);
const view = { kind: 'place', bind };
const answer = { version: 1, slots, views: [view] };
const rule = { op: 'placeValue', bind, values: ['15001', '2'] };
const check = { version: 1, rules: [rule] };
for (const bad of [
  { slots: [] }, { slots: [slots[0], slots[0]] }, { slots: [{ ...slots[0], target: '15001' }, slots[1]] },
  { views: [{ ...view, bind: ['p1'] }] }, { views: [{ ...view, bind: ['p2', 'p1'] }] },
  { views: [{ ...view, bind: ['p1', 'p1'] }] }, { views: [{ ...view, kind: 'links' }] },
]) assert.ok(!AnswerSchema.safeParse({ ...answer, ...bad }).success);
for (const bad of [{ values: ['2'] }, { values: ['', '2'] }, { bind: ['a', 'a'] }, { key: '2' }])
  assert.ok(!AnswerCheckSchema.safeParse({ ...check, rules: [{ ...rule, ...bad }] }).success);

function sample() {
  const q = structuredClone(source), s = structuredClone(stage);
  const tool = { kind: 'placeValue', mode: '写数', reading: '一万五千零一', round: 4 };
  const instrument = { id: 'demo-chart', api: 2, slot: 'main', modes: ['guide'], stateVersion: 1, params: {} };
  const blanks = [{ kind: 'placeKeys', label: labels[0], entry: '写数' }, { kind: 'digits', label: labels[1], suffix: '万' }];
  const declaration = structuredClone(answer), teacher = structuredClone(check);
  Object.assign(q.activity.parts[1], { tool, instrument, blanks, answer: declaration });
  Object.assign(q.activity, { answerChecks: [null, teacher, null] });
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(s.questions[0].entries[1].picture, { tool, instrument });
  q.explanation.follow.entries[1].frames[2].demo = ['15001≈2万'];
  return { q, s, teacher, declaration, blanks, instrument };
}
function packed({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const pack = packed(sample()), old = compile();
assert.equal(checkGuideRelease(pack), PLACE_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.20'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), PLACE_MIN_VERSION);
function reject(change: (data: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packed(data));
}
reject(({ teacher }) => { teacher.rules[0].values[1] = '1'; });
reject(({ teacher }) => { teacher.rules[0].bind.reverse(); });
reject(({ declaration }) => { declaration.slots[0].entry = '数数'; });
reject(({ declaration }) => { declaration.slots[1].label = '差'; });
reject(({ blanks }) => { blanks.reverse(); });
reject(({ q }) => { q.activity.keys = [['15001'], ['2']]; });
reject(({ instrument }) => { instrument.modes.push('paper'); });
reject(({ q }) => { Reflect.deleteProperty(q.activity.parts[1], 'instrument'); });

const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"values"|"teacher"|15001/);
await withBookActivities(summary.activities, async () => {
  const grading = squareRule(pages[0], zone)!;
  assert.deepEqual([...grading.answers.values()], ['["15001"]', '["2"]']);
  const scopes = answerScopes(sha256, 7, 'one'), id = '7.选项';
  assert.deepEqual([...scopes.keys()], [id]);
  const scope = scopes.get(id)!;
  const partial = placeInk('1□001', '写数'), full = placeInk('15001', '写数');
  assert.equal(answerInkState(scope, []), 'empty');
  assert.equal(answerInkState(scope, partial), 'partial');
  assert.equal(answerInkState(scope, full), 'complete');
  assert.equal(answerInkState(scope, placeInk('一万', '读数')), undefined);
  assert.equal(answerInkState(scope, placeInk('1'.repeat(13), '写数')), undefined);
  assert.equal(answerInkState(scope, [[[2, 80]]]), undefined);
  const sheet: StoredBookInk = { ink: [], cells: { [id]: partial } };
  const edit = { ...answerBases(scopes, sheet)[id], version: 1 as const, nonce: '1'.repeat(32) };
  assert.equal(edit.revision, 0);
  assert.throws(() => editAnswer(sheet, id, answerScopes(sha256, 7, 'two').get(id)!, full, edit));
  assert.throws(() => editAnswer(sheet, id, scope, [[[1, 80.5]]], edit));
  assert.equal(editAnswer(sheet, id, scope, full, edit).revision, 1);
  sheet.cells[id] = full;
  assert.equal(editAnswer(sheet, id, scope, full, edit).revision, 1);
  assert.throws(() => editAnswer(sheet, id, scope, partial, { ...edit, nonce: '2'.repeat(32) }));
});
