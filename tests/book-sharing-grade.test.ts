/**
 * 用原题格名和模拟笔迹验平均分、连线、手写符号与自选算式。
 * 尤其核对「未作答」与「留白」的区别，以及订正同一幅图时凭据的失效范围。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { answerKind, attachedCell, sharingLessonPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema, lessonLayout } from '../src/schema/book-activity-source.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { checkInk, readCheck, sharingTasks } from '../src/schema/book-sharing-tasks.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { guideOnly, receiptCells, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { sharingAnswers } from '../src/runtime/journal/book-sharing-grade.ts';
import { collectAnswers } from '../src/ui/stage/book-paper-batch.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'sharing-grade-'));
const copied = (...lines: string[]): Look => async () => ({ ok: true, text: lines.join('\n'), ms: 1 });
const examples: Record<string, string[]> = {
  '31-2': ['4'], '32-1': ['√', '', '', '√'], '32-2': ['16', '4', '4'], '32-3': ['5', '2', '8', '4', '2'],
  '35-1': ['', '√', ''], '35-2': ['7', '9'], '35-3': ['4'], '35-4': ['5', '3'],
  '36-1': ['2', '3'], '36-2': ['24', '4'], '37-2': ['6','2','6','4','12','3','4','2','12','6','2'],
  '38-2': ['3', '3'], '40-1': ['15', '÷', '3', '5'], '40-3': ['10÷5=2', '18÷3=6'],
  '41-1': ['4', '3'], '41-2': ['2'], '47-4': ['÷','÷','÷','−','+','×','÷','×','÷'],
};

function material(zone: string) {
  const plan = sharingLessonPlan(zone)!;
  const original = printedCells(plan);
  const shown = examples[zone] ?? [];
  assert.equal(shown.length, original.length);
  const writes = shown.flatMap((text, i) => text ? [{ at: original[i], text }] : []);
  if (plan.task === 'monkeys') writes.splice(1, 0, writes[0]);
  const answers = sharingAnswers(plan, writes);
  assert.ok(answers, zone);
  assert.equal(answers.length, plan.groups.flat().length);
  if (writes.length) {
    assert.equal(sharingAnswers(plan, writes.slice(1)), undefined);
    assert.equal(sharingAnswers(plan, [{ ...writes[0], text: '错误示范' }, ...writes.slice(1)]), undefined);
  }
  assert.equal(sharingAnswers(plan, [...writes, { at: '无关格', text: '4' }]), undefined);
  return mathLesson(zone, plan, writes);
}

function paper(zone: string) {
  const rule = squareRule(material(zone), zone);
  assert.ok(rule, zone);
  return mathPaper(root, rule);
}

function assignments() {
  const tasks = new Set<string>();
  for (let n = 30; n <= 48; n++) for (const zone of pageZones(n + 5)) {
    const p = sharingLessonPlan(zone);
    if (!p) continue;
    const { page, method, starts, kind, paper: _paper, ...activity } = p;
    tasks.add(p.task);
    assert.ok(GuideActivitySchema.safeParse(activity).success);
    const shape = lessonLayout(activity)!;
    assert.deepEqual(activity.groups.map(row => row.length), shape.groups);
    assert.deepEqual(activity.fields, shape.fields);
    assert.equal(activity.fields.length, starts.length);
    const cells = new Set(pageParts(zone).flatMap(part => part.cells));
    const sheet = material(zone);
    const rule = squareRule(sheet, zone);
    assert.equal(guideOnly(sheet, zone), !cells.size, zone);
    assert.equal(!!rule, !!cells.size, zone);
    if (!rule) continue;
    const expected = rule.answers;
    assert.deepEqual(new Set(expected.keys()), cells);
    for (const [i, cell] of Array.from(expected.keys()).entries()) assert.equal(attachedCell(zone, cell), i >= shape.printed);
  }
  assert.deepEqual(tasks, new Set(sharingTasks));
  assert.equal(answerKind('40-1', '45.40-格3'), 'character');
  assert.equal(answerKind('40-3', '45.40-格4'), 'equation');
  assert.equal(answerKind('47-4', '52.47-格20'), 'character');
}

function teacherView() {
  for (const [zone, ink, description] of [
    ['32-1', checkInk(true), '孩子勾了第1幅图'],
    ['35-1', checkInk(true), '孩子勾了第1幅图'],
    ['47-2', encodeMatch(0, 4), '连到「8÷4」'],
    ['48-3', encodeMatch(2, 3), '连到「还剩几根？」'],
  ] as const) {
    const sheet = material(zone);
    const { key, cells: [cell] } = pageParts(zone)[0];
    const position = { base: '测试', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
    // 故意连错也要照实交给老师，清空以后不能读到上次的选择。
    assert.ok(squareContext(position, [sheet], { [cell]: ink })?.where.includes(description), zone);
    assert.ok(!squareContext(position, [sheet], {})?.where.includes(description), zone);
    sheet.zones[0].teacher!.activity!.fields.reverse();
    assert.equal(squareRule(sheet, zone), undefined, '错位的题稿不能批改');
  }
}

async function choices() {
  assert.equal(readCheck(undefined), undefined);
  assert.equal(readCheck([[[999, 0]]]), undefined);
  assert.equal(readCheck(checkInk(false)), false);
  const q = paper('32-1');
  assert.equal(submittedGroups(q.rule, q.items, q.paper.fields), undefined);
  q.items.forEach((item, i) => { item.strokes = checkInk(i === 0 || i === 2); });
  await q.save();
  const missed = await q.submit(noLook);
  assert.deepEqual(missed.corrections, q.ids.slice(2), '多选和漏选的位置都应指出');
  assert.equal(missed.medal, false);
  q.items[2].strokes = checkInk(false);
  q.items[3].strokes = checkInk(true);
  await q.save();
  assert.equal((await q.submit(noLook, q.items.slice(2))).medal, true);
  assert.equal((await q.status()).medal, true);
  const cucumber = paper('35-1');
  cucumber.items.forEach((item, i) => { item.strokes = checkInk(i === 1 || i === 2); });
  await cucumber.save();
  assert.deepEqual((await cucumber.submit(noLook)).corrections, [cucumber.ids[2]], '平均分成两份不符合四人的条件');
  for (const [zone, links] of [['47-2', [2, 1]], ['48-3', [1, 2, 0]]] as const) {
    const p = paper(zone), count = zone === '47-2' ? 4 : 3;
    p.items.forEach((item, i) => { item.strokes = encodeMatch(links[i], count); });
    p.items[0].strokes = encodeMatch(4, 5);
    await p.save();
    assert.deepEqual((await p.submit(noLook)).corrections, [p.ids[0]]);
    p.items[0].strokes = encodeMatch(links[0], count);
    await p.save();
    assert.equal((await p.submit(noLook, [p.items[0]])).medal, true);
  }
}

async function equations() {
  const stools = paper('40-1');
  await stools.save();
  const unit = await stools.submit(copied('15个', '÷', '3个', '5个'));
  assert.equal(unit.verdict, 'unit');
  assert.deepEqual(unit.corrections, [stools.ids[2]]);
  assert.equal((await stools.submit(copied('3人'), [stools.items[2]])).medal, true);
  const dots = paper('40-3');
  await dots.save();
  assert.equal((await dots.submit(copied('10÷2=5', '18÷4=4'))).verdict, 'calculation');
  assert.equal((await dots.submit(copied('12÷2=6'), dots.items.slice(1))).medal, false);
  assert.equal((await dots.submit(copied('１８÷６＝３'), dots.items.slice(1))).medal, true);
  const row = paper('40-2');
  await row.save();
  assert.deepEqual((await row.submit(copied('6×5=30', '30÷6=5', '30÷6=5'))).corrections, [row.ids[2]]);
  const both = row.items.slice(1);
  assert.equal((await row.submit(copied('30÷6=5捆', '30÷5=6捆'), both)).verdict, 'unit');
  assert.equal((await row.submit(copied('30÷6=5根', '30÷5=6捆'), both)).medal, true);
  assert.deepEqual(receiptCells(45, row.ids[1]), row.ids.slice(1));
  const stories = paper('48-4');
  await stories.save();
  assert.equal((await stories.submit(copied('3×4=12', '12÷2=6'))).medal, false, '积相同，但用的是两句口诀');
  assert.equal((await stories.submit(copied('5×6=30', '30÷5=6'))).medal, true);
  stories.items[1].strokes = [[[106, 105], [102, 460]]];
  await stories.save();
  assert.deepEqual((await stories.status()).passed, []);
  const { items } = collectAnswers('48-4', [stories.ids], [stories.ids[0]], [], id => stories.items.find(i => i.cell === id)!.strokes);
  assert.equal(items.length, 2);
  assert.equal((await stories.submit(noLook, items.slice(1))).verdict, 'pending');
  assert.equal((await stories.submit(copied('6×5=30', '30÷6=5'), items)).medal, true);
}

async function symbols() {
  const signs = paper('47-4');
  signs.items[3].strokes = [[[100, 400], [700, 400]]];
  await signs.save();
  assert.deepEqual((await signs.submit(copied('÷','÷','÷','-','+','×','÷','+','÷'))).corrections, [signs.ids[7]]);
  assert.equal((await signs.submit(copied('×'), [signs.items[7]])).medal, true);
  const flowers = paper('48-2');
  await flowers.save();
  const wrong = await flowers.submit(copied('4×5=20枝', '20', '10÷2=5', '5', '10÷2=5', '4'));
  assert.deepEqual(wrong.corrections, [flowers.ids[4]]);
  assert.equal((await flowers.submit(copied('10−6=4（枝）'), [flowers.items[4]])).medal, true);
  const rabbit = paper('48-1');
  await rabbit.save();
  assert.equal((await rabbit.submit(copied('30÷5=6（只）','6'))).verdict, 'unit');
  assert.equal((await rabbit.submit(copied('30÷5=6个'), [rabbit.items[0]])).medal, true);
}

try {
  assignments();
  teacherView();
  await choices();
  await equations();
  await symbols();
} finally {
  await rm(root, { recursive: true, force: true });
}
