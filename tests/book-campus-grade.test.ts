/**
 * 校园方向、路线和记录单通过存笔、交卷与重开来验。图上的位置取自课本，
 * 不从批改答案生成测试数据。孩子自己的观察和回顾不能进入批改。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { campusPlan, relationPlan } from '../src/schema/book-activity.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { SquareGradeSchema } from '../src/schema/lesson.ts';
import { reflectionEntries } from '../src/schema/book-relation-steps.ts';
import { legacyVariant } from './_book-layout.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { guideOnly, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { campusAnswers, checkCampusRecord } from '../src/runtime/journal/book-campus-grade.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'campus-'));
const choices = {
  '49-1': [0, 1, 0],
  '50-1': [1, 3, 0, 2, 0],
  '50-3': [1, 2, 3, 0],
  '51-1': [1, 0, 3, 2, 2, 3, 1],
  '51-2': [2, 3, 1],
  '52-1': [7, 4, 1, 2, 5, 4, 1, 2, 4, 5],
  '53-2': [0, 1, 1, 0],
  '54-1': [1, 0, 1, 1, 0, 1],
};

async function choose(zone: string, values: number[]) {
  const plan = campusPlan(zone)!;
  const sheet = mathLesson(zone, plan, []);
  const a = sheet.zones[0].teacher!.activity!;
  if (a.layout === 'campus' && a.task === 'clues') a.clueAnswers = ['北', '还得核对', '还要看别的时候', '再用指南针核对'];
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  const b = mathPaper(root, rule);
  assert.equal(values.length, b.items.length);
  b.items.forEach((v, i) => { v.strokes = encodeMatch(values[i], 9); });
  assert.ok(SquareGradeSchema.safeParse({ submissions: b.items }).success, zone);
  assert.equal(submittedGroups(rule, b.items, b.paper.fields), undefined);
  if (zone === '52-1') {
    const { key, cells: [cell] } = pageParts(zone).at(-1)!;
    const position = { base: '模拟', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
    const ink = Object.fromEntries(b.items.map(item => [item.cell, item.strokes]));
    ink[b.ids[1]] = encodeMatch(3, 9);
    const where = squareContext(position, [sheet], ink)!.where;
    assert.match(where, /操场在中排左格/);
    assert.match(where, /路线2从大门依次点了中排中格（空格）、中排右格（图书馆）/);
  }
  const last = b.items.at(-1)!, correct = last.strokes;
  last.strokes = encodeMatch(values.at(-1) ? 0 : 1);
  await b.save();
  const wrong = await b.submit(noLook);
  assert.deepEqual(wrong.corrections, [last.cell], zone);
  assert.equal(wrong.passed.length, values.length - 1, zone);
  last.strokes = encodeMatch(9, 10);
  await b.save([last]);
  assert.equal((await b.submit(noLook, [last])).verdict, 'retry');
  last.strokes = correct;
  await b.save([last]);
  assert.ok((await b.submit(noLook, [last])).medal, zone);
  assert.ok((await b.status()).medal);
}

async function record() {
  const zone = '50-2', plan = campusPlan(zone)!;
  const writes = plan.groups.flat().map((at, i) => ({ at, text: '南西东东西南北'[i] }));
  assert.equal(campusAnswers(plan, writes.slice(1)), undefined);
  assert.equal(campusAnswers(plan, writes.slice().reverse()), undefined);
  const sheet = mathLesson(zone, plan, writes);
  const rule = squareRule(sheet, zone)!;
  assert.ok(rule);
  const b = mathPaper(root, rule);
  const q = sheet.zones[0];
  assert.equal(q.regions?.length, 11);
  assert.equal(b.paper.fields.length, 7);
  assert.equal(submittedGroups(rule, b.items), undefined);
  const note = { ...b.items[0], cell: plan.page + '.' + plan.notes![0] };
  assert.equal(submittedGroups(rule, [note], b.paper.fields), undefined);
  const activity = q.teacher!.activity!;
  assert.ok(activity.layout === 'campus');
  activity.notes![1] = activity.notes![0];
  assert.ok(activityProblems(q).length);
  const pairs = b.ids.slice(3);
  // 四个方向加上空白，逐格试遍 5⁴ 种状态。只交一部分时仍须能补成一种完整写法。
  const legal = ['东西南北', '东西北南', '西东南北', '西东北南', '南北东西', '南北西东', '北南东西', '北南西东'];
  const choices = [undefined, ...'东西南北'];
  let rows: (string | undefined)[][] = [[]];
  for (let i = 0; i < pairs.length; i++) rows = rows.flatMap(row => choices.map(v => [...row, v]));
  for (const row of rows) {
    const possible = legal.some(s => row.every((v, i) => v === undefined || v === s[i]));
    assert.equal(checkCampusRecord(pairs, row, [...'东西南北']).verdict, possible ? 'correct' : 'retry', JSON.stringify(row));
  }
  const copied = (text: string): Look => async ({ prompt }) => {
    assert.match(prompt, /手写的方向字/);
    assert.doesNotMatch(prompt, /口诀|手写运算符|景物/);
    return { ok: true, text: [...text].join('\n'), ms: 1 };
  };
  await b.save();
  const repeat = await b.submit(copied('南西东东西西东'));
  assert.deepEqual(repeat.passed, b.ids.slice(0, 3));
  assert.deepEqual(repeat.corrections, pairs);
  assert.equal((await b.submit(noLook, b.items.slice(4))).verdict, 'pending');
  assert.equal((await b.submit(copied('北?西东'), b.items.slice(3))).verdict, 'unclear');
  assert.ok((await b.submit(copied('北南西东'), b.items.slice(3))).medal);
  await b.save([note]);
  assert.ok((await b.status()).medal);
  b.items[4].strokes = [];
  await b.save([b.items[4]]);
  assert.deepEqual((await b.status()).passed, b.ids.slice(0, 3));
}

try {
  for (const [zone, values] of Object.entries(choices)) await choose(zone, values);
  await record();
  for (const zone of ['52-2', '53-1', '54-2']) {
    const plan = campusPlan(zone) ?? relationPlan(zone)!;
    const sheet = mathLesson(zone, plan, []);
    assert.ok(guideOnly(sheet, zone), zone);
    assert.equal(squareRule(sheet, zone), undefined);
    if (plan.layout !== 'relations') continue;
    assert.ok(plan.model.kind === 'reflection');
    const entries = reflectionEntries(plan.model);
    assert.equal(entries.length, 6);
    assert.equal(pageParts(zone).length, entries.length + 1);
    entries.forEach(({ label }, i) => assert.equal(legacyVariant(plan, i + 1)[0].title, label));
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
