/**
 * 从正式样包抽取用口诀求商的六种任务，改题号和已知数。开课、跟学和批改
 * 必须跟着这份新稿走，旧示范写的是另一个合法数字时同样要拦截。
 */
import { addStage } from './_book-layout.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { correctRow, practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { machineColumns } from '../src/schema/book-division.ts';
import { shortenExercises } from './_book-short-exercises.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { type PackedZone, type Zone } from '../src/schema/index.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const pack = parseZonePack(readFileSync(file, 'utf8'));
const { pages } = pack.content;
const originals = pages.flatMap(p => p.zones.flatMap(q => [q, ...q.children ?? []]));
const page = 145;
function clone(id: string) {
  const q = structuredClone(originals.find(q => q.id === id)!);
  for (const entry of q.explanation!.follow!.entries) delete entry.stage;
  const a = q.teacher!.activity!;
  const names = new Map(a.groups.flat().map((key, i) => [key, '作答' + i]));
  q.id = '补充题.' + a.layout;
  return JSON.parse(JSON.stringify(q), (_, value) => names.get(value) ?? value) as PackedZone;
}
function demo(q: PackedZone, i: number, ...values: string[]) {
  const entry = q.explanation!.follow!.entries[i];
  assert.ok(entry.kind === 'lesson');
  entry.frames.at(-1)!.demo = values;
}
const writes = (q: PackedZone) => q.explanation!.methods[0].steps.flatMap(s => s.write ?? []);
function verify(q: PackedZone, answers: string[]) {
  addStage({ ...pack.content, pages: [{ ...pages[0], page, zones: [q] }] });
  const { children, label, say, ...props } = q;
  const zone: Zone = { ...props, label: q.id };
  const sheet = { page, zones: [zone] };
  const { activities, practiceZones } = practiceSummary([sheet]);
  assert.deepEqual(practiceZones, [q.id]);
  const plan = activities[q.id];
  assert.deepEqual(plan, compileActivity(page, q));
  assert.doesNotMatch(JSON.stringify(plan), /"answers"|"write"|"speech"|"demo"|"teaching"/);
  return withBookActivities(activities, () => {
    const rule = squareRule(sheet, q.id)!;
    assert.ok(rule.edition);
    assert.deepEqual([...rule.answers.values()], answers);
    if (plan.layout === 'game') {
      assert.ok(correctRow(q.id, [...answers].reverse(), answers));
      assert.ok(!correctRow(q.id, Array(4).fill(answers[0]), answers));
    }
    return plan.starts.map(start => followFrames(q.id, start, q.explanation!.follow)[0].picture);
  });
}
function reject(q: PackedZone) {
  assert.throws(() => compileActivity(page, q), /口诀题条件|缺参数|原图范围/);
}

for (const id of ['81-2', '82-1']) {
  const q = clone(id), a = q.teacher!.activity!, grid = q.explanation!.array!;
  assert.ok(a.layout === 'array');
  a.rows = 5; a.cols = 6;
  a.picture = ['小方格', 100, 200, 300, 450];
  grid.rows.length = 5; grid.columns.length = 6;
  for (const { tool } of q.explanation!.methods[0].steps) {
    if (tool?.kind === 'array' && tool.each) tool.each = tool.each >= 8 ? 6 : 5;
  }
  const values = id === '81-2' ? ['五六三十', '五', '6', '六'] : ['6', '五六三十'];
  writes(q).forEach((w, i) => { w.text = values[i]; });
  for (let i = 0; i < 3; i++) demo(q, i, '5×6=30', '30÷6=5', '30÷5=6');
  const [first] = verify(q, values);
  assert.ok(first.kind === 'array' && first.rows === 5 && first.cols === 6);
  writes(q).at(-1)!.text = '七';
  reject(q);
  delete a.picture;
  reject(q);
}
{
  const q = clone('81-3.1'), a = q.teacher!.activity!;
  assert.ok(a.layout === 'meaning');
  a.rows = 3; a.cols = 5;
  for (const step of q.explanation!.methods[0].steps) {
    if (step.tool?.kind === 'share' && 'each' in step.tool) step.tool.each = step.tool.each === 8 ? 5 : 3;
    if (step.share) {
      const n = step.share.piles[0] === 8 ? 5 : 3;
      step.share = { item: 'counter', total: 15, piles: Array(step.share.piles.length === 1 ? 1 : 15 / n).fill(n) };
    }
  }
  demo(q, 0, '每组3个，共5组', '3×5=15');
  demo(q, 1, '每组5个，共3组', '15÷5=3');
  demo(q, 2, '每组3个，共5组', '15÷3=5');
  const [, second] = verify(q, ['3', '5', '5', '3', '3', '5']);
  assert.ok(second.kind === 'array' && second.lines[0].answer === '每组 5 个');
  demo(q, 1, '每组3个，共5组', '15÷5=3');
  reject(q);
}
{
  const q = clone('81-3.2'), a = q.teacher!.activity!;
  assert.ok(a.layout === 'family');
  a.facts[0] = [3, 5, 5];
  const answers = ['15', '3', '5', '48', '6', '8', '28', '4', '7'];
  writes(q).forEach((w, i) => { w.text = answers[i]; });
  ['3×5=15', '15÷5=3', '15÷3=5'].forEach((line, i) => demo(q, i, line));
  verify(q, answers);
  a.facts[0][2] = 4;
  reject(q);
}
{
  const q = clone('81-3.3'), a = q.teacher!.activity!;
  assert.ok(a.layout === 'missing');
  a.equations![0] = '3×_=18';
  writes(q)[0].text = '6';
  reject(q);
  demo(q, 0, '3×6=18');
  verify(q, ['6', '7', '7', '5', '3', '8']);
  a.equations![0] = '19÷3=_';
  reject(q);
}
{
  const q = clone('82-2.2'), a = q.teacher!.activity!;
  assert.ok(a.layout === 'machine');
  a.machines![0] = { divisor: 3, inputs: [27, 18, 6, 15] };
  ['27÷3=9', '18÷3=6', '6÷3=2', '15÷3=5'].forEach((line, i) => demo(q, i, line));
  writes(q)[0].text = '9';
  const [first] = verify(q, ['9', '6', '2', '5', '4', '2', '5', '3']);
  assert.ok(first.kind === 'machine' && first.each === 3 && first.total === 27);
  a.machines![0].inputs[0] = 30;
  reject(q);
}
// 原题有九格、六格和两列各四格。缩短后从第二列首格求助，不能接到旧第一列的末尾。
for (const [id, lengths, expected] of [
  ['81-3.2', [3], ['21', '3', '7']],
  ['82-2.1', [6], ['63', '9', '7', '72', '9', '8']],
  ['81-3.3', [1], ['7']],
  ['81-3.3', [4], ['7', '7', '7', '5']],
  ['82-2.2', [1], ['3']],
  ['82-2.2', [2, 4], ['3', '6', '4', '2', '5', '3']],
  ['82-2.2', [4, 1], ['3', '6', '2', '5', '4']],
] satisfies [string, number[], string[]][]) {
  const q = clone(id);
  shortenExercises(q, lengths);
  const a = GuideActivitySchema.parse(q.teacher!.activity);
  const pictures = verify(q, expected);
  assert.equal(pictures.length, expected.length);
  const p = compileActivity(page, q);
  if (p.layout === 'machine') {
    const columns = machineColumns(p);
    assert.deepEqual(columns.map(c => c.terms.length), lengths);
    const terms = columns.flatMap(c => c.terms);
    assert.deepEqual(terms.map(t => t.index), expected.map((_, i) => i));
    for (const [i, frame] of pictures.entries()) {
      assert.ok(frame.kind === 'machine');
      assert.equal(frame.first, i < lengths[0]);
      assert.equal(frame.each, i < lengths[0] ? 8 : 9);
      assert.equal(frame.total / frame.each, Number(expected[i]));
    }
    const extra = { divisor: 7, inputs: [14] };
    for (const machines of [[], [extra, extra, extra], [{ ...extra, inputs: [] }],
      [extra, { ...extra, inputs: Array(9).fill(14) }]]) assert.ok(!GuideActivitySchema.safeParse({ ...a, machines }).success);
  }
  demo(q, expected.length - 1, '9÷3=3');
  reject(q);
}
{
  const q = clone('82-3'), a = q.teacher!.activity!;
  assert.ok(a.layout === 'game');
  a.card = [5, 6]; a.examples![0] = [2, 8];
  demo(q, 0, '2×8=16', '8×2=16', '16÷2=8', '16÷8=2');
  const [first] = verify(q, ['5×6=30', '6×5=30', '30÷5=6', '30÷6=5']);
  assert.ok(first.kind === 'formula' && first.fact === '二八十六');
  a.card = [8, 2];
  reject(q);
}
for (const id of ['81-2', '82-1', '81-3.2', '82-2.1', '81-3.3', '82-2.2']) {
  const q = clone(id);
  writes(q).at(-1)!.text = '1';
  reject(q);
}
