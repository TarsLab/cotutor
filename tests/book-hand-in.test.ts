/**
 * 交整题图时模拟视觉转录，防止题面或其他格替孩子作答。用 42 页同一列上下两个“二”
 * 检查定位顺序和改一空的边界，不需要教科书 PDF、家庭笔迹或模型密钥。
 */
import { activities, gradings } from './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createCanvas } from '@napi-rs/canvas';
import { gradeSquares } from './_book-judge.ts';
import { gradeComment, gradingRows, type SquareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';
import { transcript } from '../src/runtime/journal/book-paper-judge.ts';
import { paperLocation } from '../src/runtime/journal/book-paper-location.ts';
import { IndependentHintsSchema } from '../src/schema/book-paper-hints.ts';
import { independentGradingProblem } from '../src/schema/book-independent.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { pageNumber, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { PIANO_ZONE } from './_book-page76.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission } from '../src/schema/index.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';

function sample(id: string): SquareRule['sheetZone'] {
  return { id, kind: 'problem', label: id, box: [1, 1, 999, 999], teacher: { paper: activities[id].paper, grading: gradings[id] } };
}
const zone = '42-1', ids = gradingRows(zone)[0];
const values = ['2', '二', '5', '五', '2', '二'];
const rule: SquareRule = { zone, sheetZone: sample(zone), answers: new Map(ids.map((id, i) => [id, values[i]])),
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
assert.doesNotMatch(transcriptPrompt(zone, paper.fields, ids, gradings[zone].hints), /二六十二|二五一十|二四得八|12÷6/);
{
  // 同一批格换了稿，教师备注只用于提问。局部重交也不能抄到未指定格的定位文字。
  const hints = structuredClone(gradings[zone].hints);
  const [head, next] = hints.cells;
  head.position = '新稿上排';
  head.note = '教师专用备注';
  next.position = '新稿下排';
  const prompt = transcriptPrompt(zone, paper.fields, [ids[0]], hints);
  assert.match(prompt, /新稿上排/);
  assert.doesNotMatch(prompt, /教师专用备注|新稿下排/);
  assert.equal(paperLocation(zone, ids[0], hints, {}), head.note);
  assert.equal(paperLocation(zone, '其他页.' + head.cell, hints, {}), '');
  assert.throws(() => transcriptPrompt(zone, paper.fields, [ids[0]]), /找不到本题转写位置/);
  for (const bad of [{ read: '第一行\n下一行' }, { cell: next.cell }, { url: '任意地址' }, { extras: ids.length },
    { from: ids.length, mark: { kind: 'oral', as: 'question' } }]) {
    assert.ok(!IndependentHintsSchema.safeParse({ ...hints, cells: [{ ...head, ...bad }, ...hints.cells.slice(1)] }).success);
  }
  hints.cells.reverse();
  assert.match(independentGradingProblem(activities[zone].paper, { ...gradings[zone], hints })!, /教师定位/);
  assert.equal(paperLocation(zone, ids[0], hints, {}), '');
}
const root = await mkdtemp(join(tmpdir(), 'test-paper-'));
try {
  let calls = 0;
  const submit = (items: SquareSubmission[], text: string, cells: string[]) =>
    gradeSquares(root, page, '模拟', async o => {
      calls++;
      assert.equal(o.image.mime, 'image/jpeg');
      assert.deepEqual(o.image.data, jpeg);
      assert.equal(o.prompt, transcriptPrompt(zone, sheet.fields, cells, gradings[zone].hints));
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
  assert.equal(gradeComment(rule, part, submissions.slice(0, 2)), '再看一看这里。');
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

  // 装牙刷的两个小问各自有多种答案。一次交两行只认一张图，不能把两行的因数拼起来算对。
  const boxes = '39-3', [top, bottom] = gradingRows(boxes), cells = [...top, ...bottom];
  const answers = '2 5 10 2 5 5 2 10 5 2'.split(' ');
  const task: SquareRule = { zone: boxes, sheetZone: sample(boxes), answers: new Map(cells.map((id, i) => [id, answers[i]])) };
  const items = cells.map(cell => ({ cell, strokes: submissions[0].strokes }));
  const fields: HandInPaper['fields'] = cells.map((cell, i) => {
    const x = (i % 5) * 180, y = i < 5 ? 100 : 600;
    return { cell, box: [x, y, x + 130, y + 180] };
  });
  const joined = { image: paper.image, fields };
  const both = answerSheet(task, items, joined)!;
  assert.equal(answerSheet(task, items.slice(5), { ...joined, fields: fields.slice(5) }), undefined);
  const single = answerSheet(task, items.slice(5), joined)!;
  assert.ok(both && single);
  for (const part of [items.slice(1), items.slice(0, 9), [items[2], items[8]]])
    assert.ok(answerSheet(task, part, joined));
  assert.equal(answerSheet(task, items.slice(6), { ...joined, fields: fields.slice(5) }), undefined);
  for (const invalid of [items.slice().reverse(), [items[3], items[2]],
    [items[1], ...items.slice(1)], [submissions[0], ...items.slice(1)]])
    assert.equal(answerSheet(task, invalid, joined), undefined);
  for (const wrong of [fields.slice(1), fields.slice().reverse(), fields.slice(5).concat(fields.slice(0, 5)),
    [...fields.slice(0, 9), { ...fields[9], box: fields[8].box }]])
    assert.equal(answerSheet(task, items, { image: paper.image, fields: wrong }), undefined);
  const book = { ...page, id: '数学.pdf#44', pages: [44] };
  const fill = (values: SquareSubmission[]) => updateSheet(root, SQUARES_SOURCE, 44, s => {
    for (const item of values) s.cells[item.cell] = item.strokes;
    return true;
  });
  const partial = (selected: SquareSubmission[], text: string) => gradeSquares(root, book, '模拟', async request => {
    assert.equal(request.prompt, transcriptPrompt(boxes, fields, selected.map(s => s.cell), gradings[boxes].hints));
    return { ok: true, text, ms: 1 };
  }, selected, task, undefined, undefined, both);
  const oneBox = [items[0]];
  await fill(oneBox);
  assert.equal((await partial(oneBox, '3')).verdict, 'retry', '十支牙刷不能每盒三支正好装完');
  assert.deepEqual(await partial(oneBox, '5'), { passed: [top[0]], medal: false, verdict: 'correct', reason: '还差四处。' });
  await fill([items[3]]);
  assert.deepEqual(await partial(oneBox, '5'), { passed: [], medal: false, verdict: 'pending' }, '不得隐瞒依赖组同行原笔');
  assert.equal((await partial([...oneBox, items[3]], '5\n2')).verdict, 'retry');
  const bothFactors = await partial([...oneBox, items[3]], '5\n5');
  assert.deepEqual(bothFactors.passed, [top[0], top[3]]);
  assert.equal(bothFactors.medal, false);
  await fill(items);
  let looks = 0;
  const response = (digits: string[], after?: () => Promise<void>) => gradeSquares(root, book, '模拟', async () => {
    looks++;
    await after?.();
    return { ok: true, text: digits.join('\n'), ms: 1 };
  }, items, task, undefined, undefined, both);
  const first = await response('1 10 10 1 10 5 2 10 2 5'.split(' '));
  assert.equal(looks, 1);
  assert.equal(first.verdict, 'retry');
  assert.deepEqual(first.passed, top);
  assert.equal(gradeComment(task, first, items), '再看一看第二组。');
  assert.equal((await response(answers.slice(5))).medal, true);
  assert.equal(looks, 2);

  // 两行都重写。合卷在途又交第二行，复用同一份认图。等待中第一行被擦，第二行仍可独立通过。
  items[0].strokes = items[5].strokes = submissions[1].strokes;
  await fill(items);
  let release!: () => void, started!: () => void;
  const reading = new Promise<void>(resolve => { started = resolve; });
  const hold = new Promise<void>(resolve => { release = resolve; });
  const waiting = response(answers, () => { started(); return hold; });
  await reading;
  const overlap = gradeSquares(root, book, '模拟', async () => {
    looks++;
    throw new Error('不应重复认图');
  }, items.slice(5), task, undefined, undefined, single);
  await updateSheet(root, SQUARES_SOURCE, 44, s => { delete s.cells[top[0]]; return true; });
  release();
  assert.equal((await waiting).verdict, 'pending');
  assert.deepEqual((await overlap).passed, bottom);
  assert.equal(looks, 3);

  // 不重复的四式可以任选一格开始。只给写过的格发凭据，后来补一格要按同行现有笔迹复核。
  const game = '82-3', n = pageNumber(game), [order] = gradingRows(game);
  const lines = ['4×7=28', '7×4=28', '28÷4=7', '28÷7=4'];
  const card: SquareRule = { zone: game, sheetZone: sample(game), answers: new Map(order.map((cell, i) => [cell, lines[i]])) };
  const grid = { ...page, id: '数学.pdf#' + n, pages: [n] };
  const written = order.map(cell => ({ cell, strokes: submissions[0].strokes }));
  const area = { image: paper.image, fields: order.map((cell, i) => ({ cell, box: paper.fields[i].box })) };
  const attempt = async (selection: SquareSubmission[], values: string[]) => {
    const submission = answerSheet(card, selection, area)!;
    assert.ok(submission);
    await updateSheet(root, SQUARES_SOURCE, n, s => {
      for (const item of selection) s.cells[item.cell] = item.strokes;
      return true;
    });
    return gradeSquares(root, grid, '模拟', async request => {
      assert.equal(request.prompt, transcriptPrompt(game, area.fields, selection.map(s => s.cell), gradings[game].hints));
      return { ok: true, text: values.join('\n'), ms: 0 };
    }, selection, card, undefined, undefined, submission);
  };
  assert.deepEqual(await attempt([written[2]], [lines[3]]), { passed: [order[2]], medal: false, verdict: 'correct', reason: '还差三处。' });
  assert.deepEqual(await attempt(written.slice(2), [lines[3], lines[3]]), { passed: [], medal: false, verdict: 'retry', reason: '再看一看第一组。' });
  assert.equal((await attempt(written, [lines[2], lines[0], lines[3], lines[1]])).medal, true);

  const [piano] = gradingRows(PIANO_ZONE);
  const keys: SquareRule = { zone: PIANO_ZONE, sheetZone: sample(PIANO_ZONE), answers: new Map(piano.map((cell, i) => [cell, i ? '35' : '49'])) };
  assert.equal(answerSheet(keys, [{ cell: piano[0], strokes: submissions[0].strokes }], {
    image: paper.image, fields: piano.map((cell, i) => ({ cell, box: paper.fields[i].box })),
  }), undefined, '琴键答卷必须同时写出两项答数');
} finally { await rm(root, { recursive: true, force: true }); }


// 一份卷分块后编号要重启，行列仍从整卷数。局部重交不得带出其他格的备注或定位。
for (const zone of ['88-1', '94-2']) {
  const cells = gradingRows(zone).flat();
  const hints = structuredClone(gradings[zone].hints);
  hints.direction = '按原题整行计数';
  const fields = cells.map((cell, i) => {
    const x = i % 10 * 90, y = Math.floor(i / 10) * 58;
    const h = hints.cells.find(h => h.cell === cell.replace(/^\d+\./, ''))!;
    h.position = '位置' + i + '号';
    h.note = '教师专用备注';
    return { cell, box: [x, y, x + 86, y + 53] as [number, number, number, number] };
  });
  const image = { data: createCanvas(1024, 1024).toBuffer('image/jpeg', 90), mime: 'image/jpeg' as const };
  const selected = cells.slice(1, 50);
  const lines = await transcript(zone, { fields, image }, selected, 'test', async ({ prompt }) => {
    assert.match(prompt, /按原题整行计数/);
    assert.doesNotMatch(prompt, /教师专用备注|位置0号|位置50号/);
    const ids = [...prompt.matchAll(/^(\d+)\. 位置(\d+)号/gm)];
    assert.ok(ids.length === 24 || ids.length === 25);
    return { ok: true, ms: 0, text: ids.map(([, n, id]) => n + ':' + id).join('\n') };
  }, hints);
  assert.deepEqual(lines, selected.map((_, i) => String(i + 1)));
}
