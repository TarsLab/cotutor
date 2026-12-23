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
import { blankSizes, correctRow, gradeComment, gradingRows, guideOnly, receiptCells, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import type { Look } from '../src/scenes/look.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { printedProductCount, productCells, productPairs } from '../src/schema/book-connections.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { connectionPlan, studyPlan } from '../src/schema/book-activity.ts';
import { pageNumber, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { divisionPositions } from '../src/schema/book-study.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission, type Zone } from '../src/schema/index.ts';

function original(zone: string, expected: string[] = []) {
  const { page, kind, method, starts, ...activity } = structuredClone(connectionPlan(zone) ?? studyPlan(zone)!);
  const ids = activity.groups.flat(), printed = printedCells(activity);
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
    regions: printed.map(id => ({ id, kind: 'write', label: id, box: [110, 120, 150, 170], cell: 'table' })),
    explanation: { methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const index = starts.indexOf(i);
      if (index < 0) return { say: '观察。' };
      const write = activity.fields[index].filter(n => printed.includes(ids[n])).map(n => ({ at: ids[n], text: expected[n] }));
      return { say: '看一看。', hit: parts[index].hit, ...(write.length && { write }) };
    }) }] },
  };
  return { page, zones: [q] };
}
for (const zone of ['86-3', '87-1', '88-2', '91-1', '91-2', '92-1', '92-2', '93-1', '93-2', '94-1']) {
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
    const [r, c] = zone === '88-1' ? positions[i] : zone === '94-2' ? [Math.floor(i / 8) + 1, i % 8 + 1] : [Math.floor(i / 4) + 1, i % 4 + 1];
    const x = c * 100, y = r * (zone === '94-2' ? 45 : 100);
    ctx.fillStyle = i === 0 ? '#005500' : '#333333';
    ctx.fillRect(x * 1.6 + 45, y + 20, 40, 40);
    return { cell, box: [x, y, x + 90, y + (zone === '94-2' ? 42 : 80)] };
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
  assert.equal(SquareGradeSchema.safeParse({ submissions: items, paper: { ...paper, fields: [...paper.fields, ...paper.fields, ...paper.fields] } }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: [...items, ...items, ...items], paper }).success, false);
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

  // 大表、缺角表、附卷一起交。两张小表只给印刷条件，附卷按乘数配对写完整算式。
  const table = productCells().map(([a, b]) => String(a * b));
  const lines = productPairs().flatMap(([a, b]) => a === b ? [a * b + '÷' + a + '=' + b]
    : [a * b + '÷' + a + '=' + b, a * b + '÷' + b + '=' + a]);
  assert.equal(new Set(lines).size, 81);
  const normal = [...table, '20', '25', '48', '54', '56', ...lines];
  const other = [...table, '20', '25', '48', '56', '54', ...lines];
  assert.ok(squareRule(original('94-2', other), '94-2'));
  const mixed = [...normal];
  mixed[76] = mixed[75];
  assert.equal(squareRule(original('94-2', mixed), '94-2'), undefined, '不能把两种填法拼成示范');
  const product = await exercise('94-2', normal);
  const { items: all, ids: allIds } = product;
  assert.equal(all.length, 158);
  assert.equal(blankSizes(product.rule).length, 56);
  assert.equal(blankSizes(product.rule).filter(size => size === 'long').length, 45);
  assert.equal(answerSheet(product.rule, all.slice(0, 1), { ...product.paper, fields: product.paper.fields.slice(0, 1) }), undefined);
  assert.deepEqual(receiptCells(99, allIds[0]), [allIds[0]]);
  assert.deepEqual(receiptCells(99, allIds[75]), allIds.slice(74, 77));
  assert.deepEqual(receiptCells(99, allIds[78]), allIds.slice(78, 80));
  assert.equal(SquareGradeSchema.safeParse({ submissions: [...all, all[0]], paper: product.paper }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: all, paper: { ...product.paper,
    fields: [...product.paper.fields, product.paper.fields[0]] } }).success, false);
  const transcribe = (input: string[], sizes: number[] = []): Look => async ({ prompt }) => {
    const n = Number(prompt.match(/共(\d+)行/)![1]);
    sizes.push(n);
    return seen(numbered(input.splice(0, n)));
  };
  const left = all.slice(72, 74);
  await product.save(left);
  const reversed = await product.submit(left, transcribe(['25', '20']));
  assert.deepEqual(reversed.corrections, allIds.slice(72, 74), '左表印有两个已知数，不能换序');
  const half = [all[75], all[78]];
  await product.save(half);
  const beginning = await product.submit(half, transcribe([other[75], other[79]]));
  assert.deepEqual(beginning.passed, half.map(row => row.cell));
  assert.equal(beginning.medal, false);
  assert.match(gradeComment(product.rule, beginning, half)!, /大表第1行第2列/);
  await product.save(all);
  assert.equal((await product.submit(half, transcribe([]))).verdict, 'pending', '有同组原笔时不许挑一格交');
  const incorrect = [...mixed];
  incorrect[0] = '9';
  incorrect[78] = incorrect[79];
  incorrect[80] = '2';
  const counts: number[] = [];
  const checked = await product.submit(all, transcribe(incorrect, counts));
  assert.deepEqual(counts, [40, 40, 40, 38]);
  assert.equal(checked.verdict, 'retry');
  assert.deepEqual(checked.corrections, [0, 76, 79, 80].map(i => allIds[i]), '大表、混填、重复和只写商分开定位');
  assert.equal(checked.passed.length, 151, '错格所在的两道除法和小表一起复核，其余通过');
  const revised = [other[0], ...other.slice(74, printedProductCount), other[79], other[78], other[80]];
  all[79].strokes = [[[400, 100], [520, 270]]];
  await product.save([all[79]]);
  const fixed = await product.submit(all, transcribe(revised));
  assert.equal(fixed.medal, true, '两式交换、另一种小表和补写的完整除法都通过');
  assert.equal(revised.length, 0);
  all[76].strokes = [[[300, 100], [520, 270]]];
  await product.save([all[76]]);
  const afterChange = await product.submit(all, transcribe(['48', '?', '54']));
  assert.equal(afterChange.medal, false);
  assert.equal(afterChange.passed.length, 155);
  assert.deepEqual(afterChange.corrections, [allIds[75]]);
  assert.match(gradeComment(product.rule, afterChange, all)!, /右边小表的右上格/);
  assert.ok((await product.submit(all, transcribe(normal.slice(74, 77)))).medal);
} finally {
  await rm(root, { recursive: true, force: true });
}
