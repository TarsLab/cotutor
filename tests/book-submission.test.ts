/**
 * 以随书卷面为基准核对交卷、联判和教师定位的边界。图里的所有位置按原卷排列，
 * 本次交的原笔可以只占其中一部分。教师答案变化不能改变孩子看见的格宽。
 */
import assert from 'node:assert/strict';
import { activities, gradings } from './_book-current.ts';
import { pageGroups } from '../src/schema/book-squares.ts';
import { paperFieldIds } from '../src/schema/book-operations.ts';
import { checkIndependentPaper, IndependentPaperSchema, IndependentGradingSchema,
  independentGradingProblem, type IndependentPaper } from '../src/schema/book-independent.ts';
import type { HandInPaper, SquareSubmission } from '../src/schema/index.ts';
import { blankSizes, gradingRows, receiptCells, squareInputs, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';

for (const [zone, { paper }] of Object.entries(activities)) {
  if (!paper) continue;
  checkIndependentPaper(zone, IndependentPaperSchema.parse(paper), pageGroups(zone));
  assert.equal(independentGradingProblem(paper, IndependentGradingSchema.parse(gradings[zone])), undefined, zone);
}

const mixed = '2-2.1', cuts = '89-4', links = '74-1.3', pose = '80-1.2';
const paper = activities[mixed].paper!;
for (const bad of [{ keys: ['答案'] }, { roles: ['unknown'] }, { locate: [-1] }, { locate: [0, 0] },
  { locate: [1, 0] }, { pairs: [0, 0] }, { widths: ['tiny'] }]) {
  assert.ok(!IndependentPaperSchema.safeParse({ ...paper, submit: { ...paper.submit, ...bad } }).success);
}
function invalid(zone: string, change: Partial<IndependentPaper['submit']>, pattern: RegExp) {
  const p = activities[zone].paper!;
  const altered = { ...p, submit: { ...p.submit, ...change } };
  assert.throws(() => checkIndependentPaper(zone, altered, pageGroups(zone)), pattern);
}
for (const image of ['none', 'unmarked'] as const) invalid(mixed, { image, locate: undefined, widths: [] }, /识图/);
for (const locate of [undefined, [0, 2], [0, 2, 4, 7], [0, 2, 4, 6, 8]]) invalid(mixed, { locate }, /识图/);
for (const zone of [cuts, links]) {
  invalid(zone, { image: 'full' }, /识图/);
  invalid(zone, { locate: [0] }, /识图/);
  invalid(zone, { widths: pageGroups(zone).map(() => 'wide') }, /格宽/);
}
invalid(mixed, { widths: ['wide'] }, /格宽/);
invalid(mixed, { roles: ['digits'] }, /用途/);
invalid(mixed, { pairs: [0] }, /合交/);
invalid(pose, { pairs: [0] }, /合交/);
invalid(pose, { pairs: [0, 1, 2] }, /合交/);
assert.throws(() => checkIndependentPaper(pose, { ...activities[pose].paper!, jointGroups: [false, true] },
  pageGroups(pose)), /合看/);
invalid('74-2', { extra: undefined }, /口述/);
invalid('76-1.2', { extra: 'question' }, /列式/);

const grading = gradings[mixed], { cells } = grading.hints;
for (const bad of [
  { ...cells[0], cell: cells[1].cell }, { ...cells[0], key: '其他页的笔迹' },
  { ...cells[0], read: '两行\n文字' }, { ...cells[0], from: cells.length, mark: { kind: 'check', yes: '是' } },
]) assert.ok(!IndependentGradingSchema.safeParse({ ...grading, hints: { cells: [bad, ...cells.slice(1)] } }).success);
for (const altered of [cells.slice(1), cells.slice().reverse(), [{ ...cells[0], extras: cells.length }, ...cells.slice(1)]])
  assert.match(independentGradingProblem(paper, { ...grading, hints: { cells: altered } })!, /教师定位/);

const pen: SquareSubmission['strokes'] = [[[0, 0], [220, 160]]];
function trial(zone: string) {
  const groups = gradingRows(zone), names = groups.flat();
  const answers = new Map(names.map((id, i) => [id, gradings[zone].keys[i]]));
  const rule = { zone, answers };
  const ids = paperFieldIds(zone, groups);
  const fields = ids?.map((cell, i): HandInPaper['fields'][number] =>
    ({ cell, box: [i * 20, 0, i * 20 + 10, 10] }));
  const items = names.map(cell => ({ cell, strokes: pen }));
  return { rule, names, items, fields };
}

const m = trial(mixed), boxes = m.fields!;
assert.deepEqual(boxes.map(f => f.cell), m.names.filter((_, i) => !(i % 2)));
assert.ok(submittedGroups(m.rule, m.items.slice(0, 2), boxes));
for (const bad of [undefined, boxes.slice(1), boxes.slice().reverse(), boxes.map(f => ({ ...f, box: boxes[0].box }))])
  assert.equal(submittedGroups(m.rule, m.items, bad), undefined);
assert.equal(submittedGroups(m.rule, m.items.slice().reverse(), boxes), undefined);
const c = trial(cuts), l = trial(links);
assert.equal(c.fields, undefined);
assert.ok(submittedGroups(c.rule, c.items));
assert.equal(submittedGroups(c.rule, c.items, []), undefined);
assert.deepEqual(l.fields, []);
assert.ok(submittedGroups(l.rule, l.items, []));
assert.equal(submittedGroups(l.rule, l.items), undefined);
assert.equal(submittedGroups(l.rule, l.items, boxes), undefined);
const p = trial(pose);
assert.ok(submittedGroups(p.rule, p.items.slice(0, 2)));
assert.equal(submittedGroups(p.rule, p.items.slice(0, 1), p.fields), undefined);
assert.deepEqual(receiptCells(activities[pose].page, p.names[1]), p.names.slice(0, 2));
assert.ok(squareInputs(trial('76-1.2').rule, pen));
assert.ok(!squareInputs(trial('76-1.2').rule, undefined, '口述'));
assert.ok(squareInputs(trial('79-1.3').rule, undefined, '提问'));
assert.ok(!squareInputs(trial('79-1.3').rule));

for (const { rule } of [m, c, p, trial('74-1.2'), trial('95-1')]) {
  const expected = activities[rule.zone].paper!.submit.widths.slice();
  for (const key of ['1', '1234567890', '改成完整的文字答案']) {
    for (const cell of rule.answers.keys()) rule.answers.set(cell, key);
    assert.deepEqual(blankSizes(rule), expected);
  }
}
