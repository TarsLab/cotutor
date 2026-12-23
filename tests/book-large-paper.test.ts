/**
 * 复习课的示范、原书与交卷须落在同一格。用舞台索引、合成讲稿与本机合成图检查整题分区、漏格、
 * 乱序、断网、补写和检查中的改笔。识图只用替身，不读取家庭资料。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { correctRow, gradeComment, gradingRows, guideOnly, receiptCells, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import type { Look } from '../src/scenes/look.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { studyPlan } from '../src/schema/book-activity.ts';
import { pageNumber, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { divisionPositions } from '../src/schema/book-study.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission, type Zone } from '../src/schema/index.ts';

function original(zone: string, expected: string[] = []) {
  const { page, kind, method, starts, ...activity } = structuredClone(studyPlan(zone)!);
  const ids = activity.groups.flat();
  const parts = starts.map(start => ({
    hit: '第' + start + '步', focus: '按行观察', facts: ['看表头'], needs: '读表',
    difficulty: '找列', misconception: '串格', evidence: '能指定行列',
    approaches: [{ name: '看图', when: '有疑问', check: '指一格', hint: '先看这里', stop: '等孩子说' }],
  }));
  const q: Zone = {
    id: zone, label: zone, kind, box: [0, 0, 1000, 1000],
    teacher: { activity, prep: [{ method, goal: '整理', when: '有疑问', needs: '数数', hint: '指一指', stop: '看一组' }],
      teaching: { intent: '看表格', parts },
      ...(ids.length && { feedback: { complete: '表格完成了。', retry: '检查这一格。' } }) },
    regions: ids.map(id => ({ id, kind: 'write', label: id, box: [110, 120, 150, 170], cell: 'table' })),
    explanation: { methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const index = starts.indexOf(i);
      if (index < 0) return { say: '观察。' };
      const write = activity.fields[index].map(n => ({ at: ids[n], text: expected[n] }));
      return { say: '看一看。', hit: parts[index].hit, ...(write.length && { write }) };
    }) }] },
  };
  return { page, zones: [q] };
}
for (const zone of ['86-3', '87-1', '88-2']) {
  const sheet = original(zone);
  assert.ok(guideOnly(sheet, zone), zone);
  assert.equal(squareRule(sheet, zone), undefined);
  sheet.zones.find(z => z.id === zone)!.teacher!.teaching!.parts.pop();
  assert.equal(guideOnly(sheet, zone), false);
}

const positions = divisionPositions();
assert.equal(positions.length, 70);
assert.ok(!positions.some(([r, c]) => r + c <= 5 || r === 6 && c === 5));
const values = positions.map(([r, c]) => r * c + '÷' + c);
assert.equal(values[0], '5÷5');
assert.equal(values.at(-1), '81÷9');
const wrongOrder = original('88-1', values).zones[0];
const binding = wrongOrder.teacher!.activity!;
assert.equal(binding.layout, 'study');
binding.sequence.splice(1, 1);
assert.ok(activityProblems(wrongOrder).some(s => s.includes('接讲顺序')));
binding.fields.at(-1)!.reverse();
assert.ok(activityProblems(wrongOrder).some(s => s.includes('作答位置')));
const wrongDemo = original('88-1', values);
assert.equal(squareRule(wrongDemo, '88-1')?.answers.size, 70);
const writes = wrongDemo.zones.find(z => z.id === '88-1')!.explanation!.methods[0].steps.flatMap(s => s.write ?? []);
assert.ok(writes.length > 70);
writes.at(-1)!.text = '35÷7';
assert.equal(squareRule(wrongDemo, '88-1'), undefined, '反查入口与同一格示范矛盾');

const root = await mkdtemp(join(tmpdir(), 'book-large-paper-'));
const seen = (text: string) => ({ ok: true as const, ms: 1, text });
const numbered = (row: string[]) => row.map((s, i) => (i + 1) + ':' + s).join('\n');

async function exercise(zone: string, expected: string[]) {
  const n = pageNumber(zone);
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#' + n, src: '数学.pdf', title: zone, layout: 'math', pages: [n],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const originalPage = original(zone, expected);
  const rule = squareRule(originalPage, zone);
  assert.ok(rule, zone);
  assert.ok(!guideOnly(originalPage, zone));
  const ids = gradingRows(zone).flat();
  assert.deepEqual([...rule.answers.keys()], ids);
  assert.deepEqual([...rule.answers.values()], expected);
  const items = ids.map((cell, i): SquareSubmission => ({ cell, strokes: [[[200 + i, 20], [310, 240]]] }));
  const canvas = createCanvas(1600, 1000), ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1600, 1000);
  ctx.fillStyle = '#903000'; ctx.fillRect(0, 0, 1600, 40);
  const fields: HandInPaper['fields'] = ids.map((cell, i) => {
    const [r, c] = zone === '88-1' ? positions[i] : [Math.floor(i / 4) + 1, i % 4 + 1];
    const x = c * 100, y = r * 100;
    ctx.fillStyle = i === 0 ? '#005500' : '#333333';
    ctx.fillRect(x * 1.6 + 45, y + 20, 40, 40);
    return { cell, box: [x, y, x + 90, y + 80] };
  });
  const paper = { image: 'data:image/jpeg;base64,' + canvas.toBuffer('image/jpeg', 88).toString('base64'), fields };
  assert.ok(SquareGradeSchema.safeParse({ submissions: items, paper }).success);
  const whole = answerSheet(rule, items, paper);
  assert.ok(whole);
  const save = (rows: SquareSubmission[]) => updateSheet(root, SQUARES_SOURCE, n, sheet => {
    for (const { cell, strokes } of rows) sheet.cells[cell] = strokes;
    return true;
  });
  const submit = (rows: SquareSubmission[], look: Look) =>
    gradeSquares(root, page, '模拟', look, rows, rule, undefined, undefined, whole);
  return { rule, ids, items, paper, save, submit };
}

try {
  const band = await exercise('86-1', '2 8 8 4 4 4 8 2 2 16 1 1'.split(' '));
  const first = ['2', '8', '8'];
  assert.equal(correctRow('86-1', ['4', '4', '8'], first), false, '积相同但分段不符');
  assert.equal(correctRow('86-1', ['8', '2', '2'], first), false, '除数要与份数相同');
  assert.deepEqual(receiptCells(91, band.ids[1]), band.ids.slice(0, 3));
  await band.save(band.items.slice(0, 1));
  assert.deepEqual((await band.submit(band.items.slice(0, 1), async () => seen('8'))).passed, [band.ids[0]]);
  await band.save(band.items);
  const bands = await band.submit(band.items, async () => seen('8 2 8 4 4 4 2 8 2 1 16 1'.replaceAll(' ', '\n')));
  assert.equal(bands.medal, true, '交换乘数后整行核对');

  const symbols = await exercise('86-2', ['8', '7', '9', '18']);
  await symbols.save(symbols.items);
  const mistake = await symbols.submit(symbols.items, async () => seen('8\n7\n8\n18'));
  assert.equal(mistake.verdict, 'retry');
  assert.deepEqual(mistake.corrections, [symbols.ids[2]]);
  assert.equal((await symbols.submit(symbols.items, async () => seen('9'))).medal, true);
  const facts = await exercise('87-2', ['四', '二十八', '三八二十四', '四十', '四九三十六']);
  const prompt = transcriptPrompt('87-2', facts.paper.fields, facts.ids);
  assert.match(prompt, /第7行第4格七前.*\n.*第7行第4格七后/);
  assert.doesNotMatch(prompt, /二十八|三八二十四|四十|四九三十六/);
  await facts.save(facts.items);
  const short = await facts.submit(facts.items, async () => seen('四\n28\n24\n40\n四九三十六'));
  assert.deepEqual(short.corrections, [facts.ids[2]], '完整口诀不能只写积');
  assert.ok((await facts.submit(facts.items, async () => seen('三八二十四'))).medal);

  const { ids, items, rule, paper, save, submit } = await exercise('88-1', values);
  assert.equal(answerSheet(rule, items.slice(0, 5), { ...paper, fields: paper.fields.slice(0, 5) }), undefined);
  assert.equal(answerSheet(rule, items, { ...paper, fields: paper.fields.slice().reverse() }), undefined);
  assert.equal(SquareGradeSchema.safeParse({ submissions: items }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: items, paper: { ...paper, fields: [...paper.fields, ...paper.fields] } }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: [...items, ...items], paper }).success, false);
  await save(items);
  const calls: Parameters<Look>[0][] = [];
  const broken = await submit(items, async options => {
    calls.push(options);
    if (calls.length === 1) return seen(numbered(['1', '6×6', '7÷7=9', '8/8', ...values.slice(4, 35)]));
    return { ok: false, error: 'offline', ms: 1 };
  });
  assert.equal(calls.length, 2, '两次并发识读，汇总为一份结论');
  assert.equal(broken.verdict, 'unavailable');
  assert.deepEqual(broken.passed, ids.slice(3, 35), '单个商、错号、错商不通过，成功的一块保存');
  for (const { prompt } of calls) {
    assert.match(prompt, /共35行/);
    assert.doesNotMatch(prompt, /5÷5|81÷9/);
  }
  assert.deepEqual(calls.flatMap(o => [...o.prompt.matchAll(/\[(?:\d+,){3}\d+\]/g)].map(m => JSON.parse(m[0]))),
    paper.fields.map(f => f.box), '各区合并后与原始格位一一对应');
  const picture = await loadImage(calls[0].image.data);
  const ctx = createCanvas(picture.width, picture.height).getContext('2d');
  ctx.drawImage(picture, 0, 0);
  const pixel = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
  assert.ok(pixel(picture.width / 2, 10)[0] > 115 && pixel(picture.width / 2, 10)[1] < 85, '顶部完整保留题面');
  assert.ok(pixel(200, 706)[0] < 35 && pixel(200, 706)[1] > 50, '第一格来自原图对应位置');

  const remaining = [...values.slice(0, 3), ...values.slice(35)];
  let callsAfter = 0;
  const shifted = await submit(items, async () => {
    callsAfter++;
    return seen(numbered(remaining).replace('2:', '3:'));
  });
  assert.equal(callsAfter, 1);
  assert.equal(shifted.verdict, 'unclear');
  assert.deepEqual(shifted.passed, broken.passed, '重复编号不串格');
  const partial = await submit(items.slice(0, -1), async () => seen(numbered(['5÷5=1', '1', ...remaining.slice(2, -1)])));
  assert.equal(partial.verdict, 'retry');
  assert.deepEqual(partial.corrections, [ids[1]]);
  assert.match(gradeComment(rule, partial, items)!, /第一行第六列/);
  assert.equal(partial.passed.length, 68, '缺交的格不能靠整图补齐');
  const stale = await submit(items, async () => {
    items[1].strokes = [[[80, 30], [100, 190]]];
    await save([items[1]]);
    return seen(numbered([values[1], values.at(-1)!]));
  });
  assert.equal(stale.verdict, 'pending');
  assert.equal(stale.medal, false);
  const last = await submit(items, async () => seen(numbered([values[1]])));
  assert.equal(last.verdict, 'correct');
  assert.equal(last.medal, true, '改笔只复核改过的一格');
  let repeats = 0;
  assert.equal((await submit(items, async () => { repeats++; return seen('?'); })).medal, true);
  assert.equal(repeats, 0, '已通过的整题不重复识读');
} finally {
  await rm(root, { recursive: true, force: true });
}
