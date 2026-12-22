/**
 * 交整题图时模拟视觉转录，防止题面或其他格替孩子作答。用 42 页同一列上下两个“二”
 * 检查定位顺序和改一空的边界，不需要教科书 PDF、家庭笔迹或模型密钥。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createCanvas } from '@napi-rs/canvas';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { gradeComment, gradingRows, type SquareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission } from '../src/schema/index.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';

const zone = '42-1', ids = gradingRows(zone)[0];
const values = ['2', '二', '5', '五', '2', '二'];
const rule: SquareRule = { zone, answers: new Map(ids.map((id, i) => [id, values[i]])),
  feedback: { complete: '口诀里的数就是商。', retry: '你再看看？' } };
const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
  kind: 'book', id: '数学.pdf#47', src: '数学.pdf', title: zone, layout: 'math', pages: [47],
  cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
} } }));
assert.ok(page?.kind === 'book');
const canvas = createCanvas(1200, 400), ctx = canvas.getContext('2d');
ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1200, 400);
ctx.fillStyle = 'black'; ctx.font = '52px sans-serif';
ctx.fillText('12 ÷ 6 = 3', 20, 110);
ctx.fillRect(245, 197, 55, 5); ctx.fillRect(235, 221, 86, 5);
const jpeg = canvas.toBuffer('image/jpeg', 90);
const paper: HandInPaper = {
  image: 'data:image/jpeg;base64,' + jpeg.toString('base64'),
  fields: ids.map((cell, i) => {
    const x = 180 + Math.floor(i / 2) * 300, y = 100 + i % 2 * 300;
    return { cell, box: [x, y, x + 100, y + 240] };
  }),
};
const submissions = ids.map((cell, i): SquareSubmission => ({ cell, strokes: i === 1
  ? [[[200, 210], [400, 200]], [[120, 340], [480, 340]]] : [[[130, 120], [220, 230], [190, 320]]] }));
const sheet = answerSheet(rule, submissions, paper)!;
assert.ok(sheet);
assert.equal(SquareGradeSchema.safeParse({ submissions, paper }).success, true);
for (const box of [[0, 0, 1001, 10], [3, 1, 3, 4], [10, 2, 5, 1]]) {
  assert.equal(SquareGradeSchema.safeParse({ submissions, paper: { ...paper, fields: [{ cell: ids[0], box }] } }).success, false);
}
assert.equal(answerSheet(rule, submissions, { ...paper, image: 'data:image/jpeg;base64,AAAA' }), undefined);
for (const fields of [paper.fields.slice(1), paper.fields.slice().reverse(), [...paper.fields.slice(0, 5), paper.fields[0]]])
  assert.equal(answerSheet(rule, submissions, { ...paper, fields }), undefined);
assert.doesNotMatch(transcriptPrompt(zone, paper.fields, ids), /二六十二|二五一十|二四得八|12÷6/);
const root = await mkdtemp(join(tmpdir(), 'test-paper-'));
try {
  let calls = 0;
  const submit = (items: SquareSubmission[], text: string, cells: string[]) =>
    gradeSquares(root, page, '模拟', async o => {
      calls++;
      assert.equal(o.image.mime, 'image/jpeg');
      assert.deepEqual(o.image.data, jpeg);
      assert.equal(o.prompt, transcriptPrompt(zone, sheet.fields, cells));
      for (const f of paper.fields) assert.equal(o.prompt.includes(JSON.stringify(f.box)), cells.includes(f.cell));
      return { ok: true, text, ms: 0 };
    }, items, rule, undefined, undefined, sheet);
  const save = (items: SquareSubmission[]) => updateSheet(root, SQUARES_SOURCE, 47, s => {
    for (const item of items) s.cells[item.cell] = item.strokes;
    return true;
  });
  await save(submissions.slice(0, 2));
  assert.equal((await submit(submissions, '', [])).verdict, 'pending');
  assert.equal(calls, 0);
  const part = await submit(submissions.slice(0, 2), '3\n二', ids.slice(0, 2));
  assert.equal(part.verdict, 'retry');
  assert.deepEqual(part.passed, [ids[1]]);
  assert.equal(gradeComment(rule, part, submissions.slice(0, 2)), '这次交的2处，1处对了，1处需要订正。');
  await save(submissions.slice(2));
  const todo = ids.filter(id => id !== ids[1]);
  assert.equal((await submit(submissions, '2\n5\n五\n2\n二\n3', todo)).verdict, 'unclear');
  const almost = await submit(submissions, '?\n5\n五\n2\n二', todo);
  assert.equal(almost.medal, false);
  assert.equal(almost.passed.length, 5);
  assert.equal(almost.verdict, 'unclear');
  assert.doesNotMatch(gradeComment(rule, almost, submissions)!, /[?？]|订正/);
  assert.equal((await submit([submissions[0]], '2', [ids[0]])).medal, true);
  assert.equal(calls, 4);
  assert.equal((await submit(submissions, '', [])).medal, true);
  assert.equal(calls, 4);
} finally { await rm(root, { recursive: true, force: true }); }
