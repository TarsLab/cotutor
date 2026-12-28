/**
 * 单元练习的操作和多解题。把全部边线组合、不同手写转录和改笔后的交卷凭据逐一核对。
 * 全部使用临时书页和模拟答卷，操作题一旦请求识图就失败。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { cardInk as card, cutInk as cut, readCard as read, readCuts, type Cut, type OperationInk } from '../src/schema/book-operations.ts';
import { bookActivities } from '../src/schema/book-activity.ts';
import { reviewPlan, type ReviewTask } from '../src/schema/book-review.ts';
import { PaperOperationSchema } from '../src/schema/book-activity-source.ts';
import { pageNumber, questionUnit, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { gradeSquares, type SquareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { gradeComment, gradingRows, receiptCells } from '../src/runtime/journal/book-grade-rules.ts';
import { checkReview, reviewAnswers } from '../src/runtime/journal/book-review-grade.ts';
import { congruentRectangles, orderedCards } from '../src/runtime/journal/book-operation-grade.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';

const splitGrid = { cols: 4, rows: 2 };
const reviewCards = ['54÷9', '8×3', '24−6', '36÷4', '7×7', '63÷9', '9×8'];
const cardInk = (i: number) => card(i, reviewCards);
const readCard = (ink: OperationInk) => read(ink, reviewCards);
const cutInk = (lines: Cut[]) => cut(lines, splitGrid);
assert.ok(!PaperOperationSchema.safeParse({ kind: 'order', cards: ['2×3', '3+3'] }).success);
assert.ok(!PaperOperationSchema.safeParse({ kind: 'partition', ...splitGrid, parts: [3] }).success);
assert.deepEqual(orderedCards(['3×7', '3+4', '48÷8']), ['48÷8', '3+4', '3×7']);
for (const i of reviewCards.keys()) assert.equal(readCard(cardInk(i)), i);
assert.equal(readCard(cardInk(3).slice(1)), -1);
assert.equal(readCard([[[0, 0]]]), -1);
const edges: Cut[] = [];
for (let x = 1; x < 4; x++) for (let y = 0; y < 2; y++) edges.push([x, y, x, y + 1]);
for (let x = 0; x < 4; x++) edges.push([x, 1, x + 1, 1]);
const totals = [0, 0, 0];
for (let mask = 0; mask < 1 << edges.length; mask++) {
  const ink = cutInk(edges.filter((_, i) => mask & (1 << i)));
  for (const [i, n] of [2, 4, 8].entries()) if (congruentRectangles(splitGrid, ink, n)) totals[i]++;
}
// 4×2 棋盘有五种多米诺铺法，横竖混排的三种也要通过。
assert.deepEqual(totals, [2, 5, 1]);
assert.ok(congruentRectangles(splitGrid, cutInk([[4, 1, 2, 1], [2, 1, 0, 1], [2, 2, 2, 0]]), 4));
assert.ok(!congruentRectangles(splitGrid, cutInk([[2, 0, 2, 2], [0, 1, 1, 1]]), 2));
for (const invalid of [[[0, 0], [1000, 1000]], [[0, 0], [1000, 0]], [[5, 500], [1000, 500]]]) {
  assert.deepEqual(readCuts([invalid as [number, number][]], splitGrid), []);
}

const mark = (task: ReviewTask, raw: string[], index = 0) => {
  const p = Object.values(bookActivities()).find(p => p.layout === 'review' && p.task === task);
  assert.ok(p?.layout === 'review');
  return checkReview(p, index, raw.map((_, i) => String(i)), raw).verdict;
};
assert.equal(mark('facts', ['48÷8=6', '8×6=48', '48÷6=8', '6×8=48']), 'correct');
assert.equal(mark('facts', ['48÷8=6', '8×6=48', '48÷6=8', '8x6=48']), 'equation');
for (const line of ['9×5+1', '1+5×9', '8×5+6', '9+18+19', '5×6+4×4', '9×6-8', '5+5+5+5+5+5+5+5+6']) {
  assert.equal(mark('discs', [line + '=46（个）', '46']), 'correct', line);
}
assert.equal(mark('discs', ['46=46', '46']), 'equation');
assert.equal(mark('discs', ['9×5=46', '46']), 'calculation');
assert.equal(mark('books', ['24÷(3×4)=2', '2'], 1), 'correct');
assert.equal(mark('books', ['24÷3=8（组）', '8']), 'unit');
assert.equal(mark('frame', ['40÷(4+4)=5', '5']), 'correct');
assert.equal(mark('frame', ['40÷12=5', '5']), 'equation');
assert.equal(mark('reverse', ['4×6=24', '42']), 'correct');
assert.equal(mark('reverse', ['6×4=24', '24']), 'answer');
assert.equal(mark('reverse', ['42÷6=8', '7'], 1), 'calculation');
assert.equal(mark('balls', ['3×8÷4=6', '6'], 1), 'correct');
assert.equal(mark('balls', ['24÷4=6元', '6'], 1), 'unit');

const root = await mkdtemp(join(tmpdir(), 'review-operations-'));
try {
  for (const zone of ['89-4', '89-5']) {
    const plan = reviewPlan(zone)!, ids = gradingRows(zone).flat(), order = plan.task === 'order';
    const writes = order ? orderedCards(reviewCards)!.map((text, i) => ({ at: plan.groups[0][i], text })) : [];
    const values = reviewAnswers(plan, writes)!;
    const rule: SquareRule = { zone, answers: new Map(ids.map((id, i) => [id, values[i]])) };
    const n = pageNumber(zone);
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '模拟.pdf#' + n, src: '模拟.pdf', title: zone, layout: 'math', pages: [n],
      cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    const lines: Cut[][] = [[[0, 1, 4, 1]], [[2, 2, 2, 0], [0, 1, 4, 1]], edges];
    const correct = ids.map((cell, i) => ({ cell, strokes: order ? cardInk([0, 5, 3, 2, 1, 4, 6][i]) : cutInk(lines[i]) }));
    type Item = { cell: string; strokes: OperationInk };
    const grade = (items?: Item[]) => gradeSquares(root, page, '模拟', async () => assert.fail('操作答卷不发识图'), items, rule);
    const save = (items: Item[]) => updateSheet(root, SQUARES_SOURCE, n, sheet => {
      for (const { cell, strokes } of items) sheet.cells[cell] = strokes;
      return true;
    });
    assert.equal((await grade(correct)).verdict, 'pending');
    await save(correct.slice(0, 1));
    const partial = await grade(correct.slice(0, 1));
    assert.equal(partial.medal, false);
    assert.deepEqual(partial.passed, [ids[0]]);
    const wrong = structuredClone(correct);
    wrong[0].strokes = order ? cardInk(5) : cutInk([[1, 0, 1, 2]]);
    await save(wrong);
    const result = await grade(wrong);
    assert.equal(result.medal, false);
    assert.deepEqual(result.corrections, [ids[0]]);
    const comment = gradeComment(rule, result, wrong);
    assert.ok(comment);
    assert.doesNotMatch(comment, /[?？]/);
    await save(correct);
    if (order) assert.equal((await grade(correct.slice(1))).verdict, 'pending');
    assert.ok((await grade(correct)).medal);
    assert.ok((await grade()).medal);
    await save(wrong);
    assert.equal((await grade()).medal, false);
    assert.deepEqual(receiptCells(n, ids[0]), order ? ids : ids.slice(0, 1));
  }
} finally {
  await rm(root, { recursive: true, force: true });
}

const zone = '90-3', cells = gradingRows(zone)[0];
async function open(question: string, expression: string, written: string, unit: string, verdict = 'correct') {
  const [result] = await readOpenPaper(zone, [{ index: 0, cells, question }], '模拟', async ({ prompt }) => {
    assert.match(prompt, /6个面.*9个小正方形.*7元/);
    return { ok: true, text: JSON.stringify({ rows: [{ index: 0, question, expression, written, unit, verdict }] }), ms: 1 };
  }, { fields: cells.map((cell, i) => ({ cell, box: [0, i * 100, 900, i * 100 + 90] })),
    image: { data: Buffer.from('模拟魔方'), mime: 'image/jpeg' } });
  return result;
}
assert.equal(questionUnit('买三个魔方需要多少元？'), '元');
assert.equal((await open('一个魔方一共有几个小正方形', '9×6', '54', '个')).verdict, 'correct');
assert.equal((await open('三个魔方有多少面', '3×6', '18', '面')).verdict, 'correct');
assert.equal((await open('买三个魔方要多少元', '3×7', '21', '元')).verdict, 'correct');
assert.equal((await open('买三个魔方要多少元', '3×7', '28', '元')).verdict, 'answer');
assert.equal((await open('买三个魔方要多少元', '3×7', '21个', '元')).verdict, 'unit');
assert.equal((await open('买几个魔方', '', '3', '个', 'retry')).verdict, 'retry');
assert.equal((await open('三个魔方有多少面', '4×6', '24', '面')).verdict, 'unavailable');
assert.equal((await open('买三个魔方要多少元', '3×6', '18', '元')).verdict, 'unavailable');
assert.equal((await open('买三个魔方要多少元', '6+7+7+1', '21', '元')).verdict, 'unavailable');
assert.equal((await open('三个魔方有多少面', '3×7', '21', '面')).verdict, 'unavailable');
assert.equal((await open('一个魔方一共有几个小正方形', '7×6', '42', '个')).verdict, 'unavailable');
assert.equal((await open('两个魔方一共有几个小正方形', '9×6×2', '108', '个')).verdict, 'correct');
console.log('等分穷举、排卡、改笔撤章、算式多解和魔方自拟问题通过');
