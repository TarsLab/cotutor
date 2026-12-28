/**
 * 用真实讲稿核对印刷格、整式和批改凭据。模拟识图照抄孩子的错误，不能从数轴或另一式替他改正。
 * 测试的笔迹只存临时目录。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { answerKind, multiplesPlan } from '../src/schema/book-activity.ts';
import { pageParts, pageGroups, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { SquareGradeSchema, type HandInPaper, type Zone, type ZonePage } from '../src/schema/index.ts';
import { gradeSquares, sameSquareGroup, squareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { gradeComment, gradingRows } from '../src/runtime/journal/book-grade-rules.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';

const path = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(await readFile(path, 'utf8'));
function original(id: string): ZonePage {
  const page = content.pages.find(p => p.page === multiplesPlan(id)!.page)!;
  const { kind, box, regions, explanation, teacher } = page.zones.find(q => q.id === id)!;
  const zone: Zone = { id, kind, label: id, box, regions, explanation, teacher };
  return { page: page.page, zones: [structuredClone(zone)] };
}
const names = ['73-4', '75-1', '75-2', '77-1'];
assert.equal(names.flatMap(pageParts).length, 31);
assert.equal(names.flatMap(pageGroups).length, 22);
assert.equal(names.flatMap(pageGroups).flat().length, 104);
for (const id of names) {
  const sheet = original(id);
  const rule = squareRule(sheet, id)!;
  assert.deepEqual([...rule.answers.keys()], gradingRows(id).flat());
  for (const part of pageParts(id)) for (const cell of part.cells) {
    const context = squareContext({ base: '课本', key: part.key, revision: '0'.repeat(16), square: { cell, phase: 'write' } }, [sheet], {});
    assert.match(context!.where, /正在填/);
  }
  const bad = original(id);
  bad.zones[0].explanation!.methods[0].steps.find(s => s.write?.length)!.write![0].text = '0';
  assert.equal(squareRule(bad, id), undefined);
}
// 用最后交的一处定位当前行。别行通过与否不影响本行，数轴、表格、算式和口诀各有自己的留空。
function comment(zone: string, index: number, ...remaining: number[]) {
  const rule = squareRule(original(zone), zone)!;
  const rows = gradingRows(zone), row = rows[index];
  const passed = row.filter((_, i) => !remaining.includes(i));
  const submitted = [{ cell: passed.at(-1)!, strokes: [[[20, 10], [120, 104]]] as [number, number][][] }];
  return gradeComment(rule, { medal: false, verdict: 'correct', passed: [...passed, ...(rows[index + 1] ?? [])] }, submitted);
}
assert.equal(comment('73-4', 0, 0), '表格还差一格。');
assert.equal(comment('75-1', 0, 0), '算式还差一处。');
assert.equal(comment('75-1', 1, 0), '数轴还差一格。');
assert.equal(comment('75-1', 1, 1, 2), '算式还差两处。');
assert.equal(comment('75-1', 1, 3), '口诀还差一处。');
assert.equal(comment('75-1', 1, 0, 3), '还差两处。');
assert.equal(comment('75-1', 1), '接着做下一组吧。');
assert.equal(comment('75-2', 0, 0, 4), '口诀还差两处。');
assert.equal(comment('77-1', 0, 0), '算式还差一处。');
assert.equal(comment('77-1', 7, 0), '数轴还差一格。');
const partial = (zone: string, missing: number[]) => {
  const rows = gradingRows(zone);
  const passed = [...rows[0], ...rows[2].filter((_, i) => !missing.includes(i))];
  return gradeComment(squareRule(original(zone), zone)!, { passed, medal: false, verdict: 'correct' },
    passed.map(cell => ({ cell, strokes: [[[10, 10], [100, 90]]] })));
};
assert.equal(partial('75-1', []), '接着做下一组吧。');
assert.equal(partial('75-1', [0]), '四朵花这一行，数轴还差一格。');
assert.equal(partial('75-1', [3]), '四朵花这一行，口诀还差一处。');
assert.equal(partial('73-4', [0]), '四个拼图这一行，表格还差一格。');
const id = '75-1', sheet = original(id), rule = squareRule(sheet, id)!;
const ids = gradingRows(id)[1];
assert.deepEqual(ids, ['80.75-数轴三', '80.75-格37', '80.75-格39', '80.75-格7']);
assert.deepEqual(ids.map(cell => answerKind(id, cell)), ['digits', 'product', 'product', 'fact']);
assert.deepEqual(ids.map(cell => rule.answers.get(cell)), ['24', '8×3=24', '3×8=24', '三八二十四']);
const broken = original(id).zones[0];
const plan = broken.teacher!.activity!;
assert.ok(plan.layout === 'multiples');
plan.lines![0][3] = plan.groups[2][0];
assert.ok(activityProblems(broken).length);
const prompt = transcriptPrompt(id, ids.map((cell, i) => ({ cell, box: [i * 200, 200, i * 200 + 150, 300] })), ids);
assert.match(prompt, /整道乘法算式/);
assert.doesNotMatch(prompt, /8×3|三八二十四/);
const root = await mkdtemp(join(tmpdir(), 'cotutor-multiples-'));
try {
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#80', src: '数学.pdf', title: id, layout: 'math', pages: [sheet.page],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const items = ids.map(cell => ({ cell, strokes: [[[20, 10], [120, 104]]] as [number, number][][] }));
  assert.ok(sameSquareGroup(rule, items));
  assert.ok(!sameSquareGroup(rule, [{ ...items[0], cell: '80.75-格38' }]));
  await updateSheet(root, SQUARES_SOURCE, sheet.page, s => {
    for (const r of items) s.cells[r.cell] = r.strokes;
    return true;
  });
  const submit = (text: string) => gradeSquares(root, page, '模拟', async () => ({ ok: true, text, ms: 1 }), items, rule, undefined, undefined, testSheet(rule, items));
  const first = await submit('24\n8×3=25\n3×8=24\n三八二十四');
  assert.deepEqual(first.passed, [ids[0], ids[2], ids[3]]);
  assert.equal(first.verdict, 'retry');
  assert.doesNotMatch(gradeComment(rule, first, items)!, /[?？]/);
  assert.equal((await submit('24')).verdict, 'retry');
  assert.equal((await submit('3×8=24')).verdict, 'retry');
  const second = await submit('8x3=24');
  assert.deepEqual(second.passed, ids);
  assert.equal(second.medal, false);
  assert.equal(gradeComment(rule, second, items), '接着做下一组吧。');

  // 口诀填空只补原书缺的部分，写成阿拉伯数字也要认得整十和十几。
  const gap = '75-2', recall = squareRule(original(gap), gap)!;
  const blanks = [...recall.answers.keys()].map(cell => ({ cell, strokes: items[0].strokes }));
  await updateSheet(root, SQUARES_SOURCE, sheet.page, s => {
    for (const item of blanks) s.cells[item.cell] = item.strokes;
    return true;
  });
  const filled = await gradeSquares(root, page, '模拟', async () => ({
    ok: true, text: '40\n16\n64\n三\n六\n七', ms: 1,
  }), blanks, recall, undefined, undefined, testSheet(recall, blanks));
  assert.equal(filled.medal, true);

  // 最长的八组梅花共用一条数轴。保留表格中的顺序，漏一行转写不能让后续答案串格。
  const plum = '77-1', large = squareRule(original(plum), plum)!;
  const groups = gradingRows(plum);
  const all = groups.flat().map(cell => ({ cell, strokes: items[0].strokes }));
  const fields: HandInPaper['fields'] = groups.flatMap((row, r) => row.map((cell, c) => {
    const axis = r > 0 && c === 0;
    const x = axis ? r * 100 : 100 + c * 140, y = axis ? 10 : 100 + r * 100;
    return { cell, box: [x, y, x + 80, y + 70] as [number, number, number, number] };
  }));
  const paper = { fields, image: createCanvas(1300, 900).toDataURL('image/jpeg') };
  assert.equal(all.length, 45);
  assert.ok(SquareGradeSchema.safeParse({ submissions: all, paper }).success);
  assert.equal(SquareGradeSchema.safeParse({ submissions: all }).success, false);
  const image = answerSheet(large, all, paper)!;
  assert.ok(image);
  const sparse = [all[0], all[44]];
  const ends = fields.filter(f => groups[0].includes(f.cell) || groups.at(-1)!.includes(f.cell));
  assert.ok(answerSheet(large, sparse, paper), '只写首尾两处也能保留整题的八行和全部数轴空格');
  assert.ok(answerSheet(large, [all[44]], paper), '单独补写最后一格也保留整题图');
  const tail = transcriptPrompt(plum, fields, [all[44].cell]);
  assert.match(tail, /不计印刷示例行/);
  assert.match(tail, /下方算式区第8行口诀/);
  assert.match(tail, /共1行/);
  assert.equal(answerSheet(large, sparse, { ...paper, fields: ends }), undefined, '分批交卷也要给完整题面');
  assert.equal(answerSheet(large, sparse, { ...paper, fields: ends.slice(1) }), undefined);
  assert.equal(answerSheet(large, sparse, { ...paper, fields: fields.filter((_, i) => i !== 6) }), undefined, '整题图不得漏掉中间一格');
  const extra = fields.filter(f => groups[1].includes(f.cell) || ends.includes(f));
  assert.equal(answerSheet(large, sparse, { ...paper, fields: extra }), undefined, '局部交卷不能任意添加其他行');
  assert.equal(answerSheet(large, sparse.slice().reverse(), { ...paper, fields: ends }), undefined);
  assert.equal(answerSheet(large, [...sparse, sparse[1]], { ...paper, fields: ends }), undefined);
  const merged = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#82', src: '数学.pdf', title: plum, layout: 'math', pages: [82],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(merged?.kind === 'book');
  await updateSheet(root, SQUARES_SOURCE, 82, s => {
    for (const r of all) s.cells[r.cell] = r.strokes;
    return true;
  });
  const reads: string[] = [];
  const combined = (text: string) => gradeSquares(root, merged, '模拟', async o => {
    reads.push(o.prompt);
    return { ok: true, text, ms: 1 };
  }, all, large, undefined, undefined, image);
  const values = [...large.answers.values()];
  assert.deepEqual((await combined(values.slice(1).join('\n'))).passed, []);
  const wrong = values.slice();
  wrong[6] = '8';
  wrong[44] = '?';
  const some = await combined(wrong.join('\n'));
  assert.equal(some.verdict, 'unclear');
  assert.deepEqual(some.passed, groups.flat().filter((_, i) => i !== 6 && i !== 44));
  assert.match(reads[1], /共45行/);
  assert.match(reads[1], /上方数轴/);
  assert.match(reads[1], /下方算式区第8行口诀/);
  assert.doesNotMatch(reads[1], /九九八十一/);
  const complete = await combined([values[6], values[44]].join('\n'));
  assert.equal(complete.medal, true);
  assert.equal(reads.length, 3);
  assert.match(reads[2], /共2行/);
  assert.equal((await combined('')).medal, true);
  assert.equal(reads.length, 3, '已通过的 45 格不重复认图');
} finally {
  await rm(root, { recursive: true, force: true });
}
