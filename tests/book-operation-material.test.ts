/**
 * 等分改用三行六列，排卡换成四张并从大到小排。按新题号保存、订正和重开，
 * 核对主讲拼块、跟学手势、原笔还原和本地判题。交卷全程不允许调用识图。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { activityProblems, GuideActivitySchema, PaperOperationSchema } from '../src/schema/book-activity-source.ts';
import { cardInk, cutInk, readCard, readCuts, type Cut } from '../src/schema/book-operations.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { reviewPlan } from '../src/schema/book-review.ts';
import { reviewLayoutSteps, orderLayout, partitionLayout } from '../src/schema/book-review-steps.ts';
import { routeMove, routePiece, routeStart, routeValid, routeWords } from '../src/schema/book-route-moves.ts';
import { RouteToolSchema } from '../src/schema/book-route.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';

const partition = structuredClone(reviewPlan('89-4')!), order = structuredClone(reviewPlan('89-5')!);
assert.ok(partition.task === 'partition' && order.task === 'order');
const grid = partition.operation = {
  kind: 'partition', cols: 6, rows: 3, parts: [3, 6, 9],
  boxes: [[100, 200, 280, 270], [340, 200, 520, 270], [590, 200, 770, 270]],
};
partition.page = 401;
partition.groups = [['左图'], ['中图'], ['右图']];
const sorted = ['7×6', '21+7', '36÷6', '13−9'];
const cards = ['36÷6', '13−9', '7×6', '21+7'];
order.operation = { kind: 'order', cards, direction: 'descending' };
order.page = 402;
order.groups = [['甲', '乙', '丙', '丁']];
order.fields = [[], [], [], [], [0], [1], [2], [3]];
order.sequence = order.starts = order.fields.map((_, i) => i);
for (const invalid of [
  { ...grid, parts: [2, 4, 8] }, { ...grid, boxes: grid.boxes.slice(1) }, { ...grid, boxes: grid.boxes.map(() => grid.boxes[0]) },
  { ...order.operation, cards: ['2×6', '36÷3'] }, { ...order.operation, cards: ['2×6', '36÷5'] },
]) assert.equal(PaperOperationSchema.safeParse(invalid).success, false);

const cuts: Cut[][] = [
  [[0, 1, 6, 1], [0, 2, 6, 2]],
  [[3, 0, 3, 3], [0, 1, 6, 1], [0, 2, 6, 2]],
  [[2, 0, 2, 3], [4, 0, 4, 3], [0, 1, 6, 1], [0, 2, 6, 2]],
];
const split = RouteToolSchema.parse({ mode: 'route', instruction: '试一试', map: { kind: 'split', grid: { rows: 3, cols: 6 }, parts: 9 } });
let state = routeStart(split);
for (const i of [1, 3, 5, 6]) state = routeMove(split, state, [i])!;
assert.deepEqual(routePiece(state.slice(3), 17, grid), { x: 4, y: 2, w: 2, h: 1 });
assert.match(routeWords(split, state), /上起第2条横线/);
assert.ok(routeValid(split, routeMove(split, state, [17, 0, 1])!));
assert.equal(routeMove(split, state, [17, 5, 2]), undefined);
assert.equal(routeMove(split, state, [7]), undefined);

const root = await mkdtemp(join(tmpdir(), 'book-operation-'));
try {
  for (const [id, p] of Object.entries({ 分纸: partition, 排队: order })) {
    const writes = p.task === 'order' ? p.groups[0].map((at, i) => ({ at, text: sorted[i] })) : [];
    const sheet = mathLesson(id, p, writes), q = sheet.zones[0], a = q.teacher!.activity!, script = q.explanation!;
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), []);
    assert.deepEqual(publicActivity(a, script), a);
    const strokes = p.task === 'partition' ? cuts.map(lines => cutInk(lines, grid)) : [2, 3, 0, 1].map(i => cardInk(i, cards));
    if (p.task === 'partition') {
      const { lines, point } = partitionLayout(p.operation, 2);
      assert.deepEqual(lines[3], [point(0, 2), point(6, 2)]);
      assert.deepEqual(readCuts(strokes[2], grid), cuts[2]);
      const last = script.methods[0].steps.at(-1)!;
      last.tool = { kind: 'work', board: split };
      last.workMoves = [[1], [3], [5], [6]];
      assert.ok(publicActivity(a, script));
      last.workMoves.pop();
      assert.equal(publicActivity(a, script), undefined);
      last.workMoves.push([6]);
    } else {
      const last = script.methods[0].steps.at(-1)!;
      last.paper = '13−9＝5';
      assert.equal(publicActivity(a, script), undefined);
      last.paper = '13−9＝4';
      assert.ok(publicActivity(a, script));
      const { x, order } = orderLayout(p.operation);
      assert.deepEqual(order, [2, 3, 0, 1]);
      for (const [i, k] of order.entries()) {
        const { frames } = reviewLayoutSteps(p, cards.length + i);
        assert.equal(readCard(strokes[i], cards), k);
        assert.deepEqual(frames[0].action, { gesture: 'drag', from: [x(k), 60], to: [x(i), 247] });
      }
    }
    await withBookActivities({ [id]: p }, async () => {
      const rule = squareRule(sheet, id);
      assert.ok(rule?.edition, id);
      const paper = mathPaper(root, rule);
      paper.items.forEach((s, i) => { s.strokes = strokes[i]; });
      const bad = structuredClone(paper.items);
      bad[0].strokes = p.task === 'partition' ? cutInk([[1, 0, 1, 3]], grid) : cardInk(1, cards);
      await paper.save(bad);
      assert.deepEqual((await paper.submit(noLook, bad)).corrections, [paper.ids[0]]);
      await paper.save();
      assert.equal((await paper.submit(noLook)).medal, true);
      assert.equal((await paper.status()).medal, true);
    });
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
