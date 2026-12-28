/**
 * 从原书格和附卷原笔走完整的交题路径。每种尺子都试一次反向或非零起点，
 * 避免把终点数字误当成长度。实测表格只确认笔迹位置，不给一把虚构的标准尺。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { distanceKeys } from './_book-distance.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { lengthLessonPlan } from '../src/schema/book-activity.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { pageCellNames, printedCells } from '../src/schema/book-reasoning.ts';
import { decodeSpan, encodeSpan } from '../src/schema/book-distance-material.ts';
import { distanceLayouts } from '../src/schema/book-distance-tasks.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { checkInk, readCheck } from '../src/schema/book-sharing-tasks.ts';
import { type BookInk, SquareGradeSchema } from '../src/schema/lesson.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { guideOnly, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { distanceAnswers, distanceMark } from '../src/runtime/journal/book-distance-grade.ts';
import type { Look } from '../src/scenes/look.ts';

const root = await mkdtemp(join(tmpdir(), 'length-'));
const originals: Record<string, string> = {
  '56-1': '5', '57-2': '8', '58-3': '√ - - √ √ -', '59-1': '4 4', '59-2': '1', '59-3': '＞ ＝ ＜',
  '59-4': '4 3', '60-1': '- √ √', '62-2': '4 3 4', '63-2': '厘米 米 厘米', '64-3': '厘米 厘米 米 米',
  '64-4': '6', '66-1': '3 6', '66-2': '3 6', '66-3': '3 3 2 2 2 2 2 2', '67-1': '5 6 5', '67-2': '厘米 厘米 米 厘米 米 米',
};
const paperOnly: Record<string, string> = {
  '58-1': '10 100', '60-3': '100 3 70', '64-2': '12 12', '65-1': '100 3', '67-4': '6 12', '71-2': '4 5 6 7 8',
};
const choices: Record<string, number[]> = {
  '55-1': [1, 1, 0], '57-3': [0, 1, 2], '57-4': [5, 10], '57-5': [1, 0, 1], '60-4': [0, 1, 2, 3],
  '61-1': [0, 2, 1], '62-1': [1, 0, 0, 1], '62-5': [3, 5, 10], '63-1': [0, 1],
  '68-1': [1, 0, 1], '69-1': [0, 1], '69-2': [0, 1, 1, 0, 1, 0, 1], '70-2': [2, 1, 0], '72-1': [1, 0, 1],
};
const lines: Record<string, [number, number][]> = {
  '61-2': [[9, 6]], '62-4': [[2, 8]], '67-5': [[1, 0], [6, 4], [1, 4], [4, 0], [6, 1], [0, 6]],
};

function material(zone: string) {
  const plan = lengthLessonPlan(zone)!;
  const key = distanceKeys[plan.task];
  const values = originals[zone]?.split(' ') ?? [];
  const ids = printedCells(plan);
  assert.equal(ids.length, values.length, zone);
  const writes = ids.flatMap((at, i) => values[i] === '-' ? [] : [{ at, text: values[i] }]);
  if (zone === '64-4') writes.push(writes[0]);
  assert.ok(distanceAnswers(plan, writes, key), zone);
  if (writes.length) {
    assert.equal(distanceAnswers(plan, writes.slice(1), key), undefined);
    assert.equal(distanceAnswers(plan, [{ ...writes[0], text: '1米' }, ...writes.slice(1)], key), undefined);
  }
  // 同一格两次示范由两问共用。合成讲稿按格子找首问，再把第二次书写放回第二问。
  const sheet = mathLesson(zone, plan, writes);
  const a = sheet.zones[0].teacher!.activity!;
  if (a.layout === 'lengthLesson' && key) a.distanceKey = key;
  if (zone === '64-4') {
    const steps = sheet.zones[0].explanation!.methods[0].steps;
    steps[plan.starts[1]].write = steps[0].write!.splice(1);
  }
  return sheet;
}

function paper(zone: string) {
  const rule = squareRule(material(zone), zone);
  assert.ok(rule, zone);
  return mathPaper(root, rule);
}

function paperContext(zone: string, part: number, strokes?: BookInk['cells'][string]) {
  const { key, cells: [cell] } = pageParts(zone)[part];
  const pos = { base: '模拟', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
  return squareContext(pos, [material(zone)], strokes && { [cell]: strokes })!.where;
}

async function operation(zone: string) {
  const b = paper(zone);
  const answers = originals[zone]?.split(' ');
  b.items.forEach((v, i) => {
    v.strokes = answers ? checkInk(answers[i] === '√') : lines[zone] ? encodeSpan(...lines[zone][i])
      : zone === '62-3' ? i === 3 ? encodeMatch(2, 4) : checkInk(true) : encodeMatch(choices[zone][i], 13);
  });
  assert.ok(SquareGradeSchema.safeParse({ submissions: b.items }).success);
  assert.equal(submittedGroups(b.rule, b.items, b.paper.fields), undefined);
  const item = b.items.at(-1)!, saved = item.strokes;
  // 用孩子在答卷上确实能做出的另一种选择，验证正常笔迹也必须核对内容。
  const plan = lengthLessonPlan(zone)!;
  const last = b.items.length - 1;
  item.strokes = answers ? checkInk(!readCheck(saved)) : lines[zone] ? encodeSpan(0, 1)
    : zone === '62-3' ? encodeMatch(1, 4) : encodeMatch(choices[zone][last] ? 0 : 1, 13);
  assert.ok(distanceMark(plan, last, item.strokes), zone);
  assert.equal(distanceMark(plan, last, [[[1, 1], [2, 3]]]), undefined, zone);
  await b.save();
  const first = await b.submit(noLook);
  assert.deepEqual(first.corrections, [item.cell], zone);
  assert.equal(first.passed.length, b.ids.length - 1);
  item.strokes = saved;
  await b.save([item]);
  assert.ok((await b.submit(noLook, [item])).medal, zone);
  assert.ok((await b.status()).medal);
}

async function write(zone: string) {
  const b = paper(zone);
  const values = (originals[zone] ?? paperOnly[zone]).split(' ');
  assert.equal(values.length, b.ids.length);
  assert.equal(submittedGroups(b.rule, b.items), undefined);
  assert.equal(submittedGroups(b.rule, b.items, b.paper.fields.slice(1)), undefined);
  const last = b.items.at(-1)!;
  const mode = distanceLayouts[lengthLessonPlan(zone)!.task].mode;
  const copied = (words: string[]): Look => async ({ prompt }) => {
    if (mode === 'sign') assert.match(prompt, /尖角向左/);
    if (mode === 'unit') assert.match(prompt, /手写的长度单位/);
    const text = words.map(v => v === '厘米' ? 'cm' : v === '米' ? 'm' : v).join('\n');
    return { ok: true, text, ms: 1 };
  };
  await b.save();
  const wrong = mode === 'unit' ? (values.at(-1) === '米' ? '厘米' : '米') : mode === 'sign' ? '>' : '99';
  const first = await b.submit(copied([...values.slice(0, -1), wrong]));
  assert.deepEqual(first.corrections, [last.cell], zone);
  assert.equal(first.passed.length, values.length - 1);
  last.strokes = [[[50, 60], [160, 380]]];
  await b.save([last]);
  assert.ok((await b.submit(copied(values.slice(-1)), [last])).medal, zone);
  assert.ok((await b.status()).medal);
}

try {
  for (const [zone, n] of Object.entries({ '57-1': 0, '58-2': 3, '59-5': 0, '60-2': 10, '64-1': 4, '65-2': 0, '66-4': 0, '67-3': 2, '67-6': 0,
    '68-2': 9, '70-1': 8, '71-1': 8 })) {
    const sheet = material(zone), plan = lengthLessonPlan(zone)!;
    assert.equal(pageCellNames(plan).length, n);
    assert.equal(printedCells(plan).length, 0);
    assert.ok(guideOnly(sheet, zone), zone);
    assert.equal(squareRule(sheet, zone), undefined);
    if (!n) continue;
    const q = sheet.zones[0], activity = q.teacher!.activity!;
    assert.ok(activity.layout === 'lengthLesson');
    activity.notes!.pop();
    assert.ok(activityProblems(q).length);
  }
  for (const zone of [...Object.keys(choices), ...Object.keys(lines), '62-3', '58-3', '60-1']) await operation(zone);
  for (const zone of Object.keys({ ...originals, ...paperOnly })) {
    if (!originals[zone]?.includes('√')) await write(zone);
  }
  // 老师看到当前测量的对象和孩子的选择。问一条线不能带出另外两条，读图不透露格数。
  assert.match(paperContext('67-5', 2, encodeSpan(6, 4)), /刻度6和4/);
  const empty = paperContext('70-2', 1);
  assert.match(empty, /弯曲道路/);
  assert.doesNotMatch(empty, /连到了/);
  const where = paperContext('70-2', 1, encodeMatch(0, 3));
  assert.match(where, /弯曲道路.+连到了“拃”/);
  assert.doesNotMatch(where, /树干|福字/);
  for (let i = 1; i <= 5; i++) {
    const row = paperContext('71-2', i + 1);
    assert.ok(row.includes('从左往右第' + i + '个人物有几个头长'), row);
  }
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const line = encodeSpan(i, j);
    assert.deepEqual(decodeSpan(line), i === j ? undefined : [i, j]);
    const real = i !== j && [0, 1, 4, 6].includes(i) && [0, 1, 4, 6].includes(j);
    assert.equal(distanceMark(lengthLessonPlan('67-5')!, 0, line)?.value, real ? String(Math.abs(i - j)) : undefined);
  }
  // 跨度虽对，端点必须落在当前题面实际给出的刻度上。
  assert.equal(distanceMark(lengthLessonPlan('67-5')!, 5, encodeSpan(2, 8)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('61-2')!, 0, encodeSpan(8, 11)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('62-4')!, 0, encodeSpan(6, 12)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('57-4')!, 0, encodeMatch(12, 13)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('62-5')!, 0, encodeMatch(13, 14)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('62-3')!, 1, checkInk(false)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('70-2')!, 0, encodeMatch(3, 4)), undefined);
  assert.equal(distanceMark(lengthLessonPlan('69-2')!, 6, encodeMatch(2, 3)), undefined);
} finally {
  await rm(root, { recursive: true, force: true });
}
