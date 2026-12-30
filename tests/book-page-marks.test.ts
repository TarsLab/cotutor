/** 书页标记只能引用本题的笔迹和主讲起点。候选线头是原书坐标，不接收脚本或正确配对。 */
import assert from 'node:assert/strict';
import { PageMarksSchema, marksProblem, type PageMarks } from '../src/schema/book-page-marks.ts';
import { check, done } from './_check.ts';

const link = { index: 0, source: 0, from: [123, 410], to: [[450, 80], [640, 80]], width: 2.6 };
const marks = PageMarksSchema.parse({
  title: '第一题', cells: [0, 1], links: [link], rows: [{ label: '下一问', y: 370, start: 3 }],
});
const invalid = (patch: Partial<PageMarks>) => marksProblem({ ...marks, ...patch }, [['a'], ['b']], [0, 3], [10, 20, 80, 60]);
assert.equal(invalid({}), undefined);
assert.equal(invalid({ next: [1, null] }), undefined);
for (const next of [[0, null], [1, 0], [2, null], [null]]) assert.match(invalid({ next })!, /续讲/);
assert.match(invalid({ crop: { groups: [[10, 20, 30, 40]] } })!, /裁图/);
assert.equal(invalid({ crop: { groups: [[10, 20, 50, 30], [10, 40, 80, 63]] } }), undefined);
assert.match(invalid({ crop: { groups: [[10, 20, 30, 40], [90, 40, 110, 60]] } })!, /裁图/);
for (const bottom of [20, 61]) assert.match(invalid({ crop: { bottom } })!, /裁图/);
assert.match(invalid({ help: { onlyRevealed: 2 } })!, /帮助/);
assert.match(invalid({ help: { omitResult: 2 } })!, /帮助/);
assert.match(invalid({ cells: [0, 2] })!, /越界/);
assert.match(invalid({ merge: [[1, 0], [0, 1]] })!, /重复/);
assert.match(invalid({ links: [{ ...marks.links![0], index: 2 }] })!, /越界/);
assert.match(invalid({ cells: [0], resized: [1] })!, /原页/);
assert.match(invalid({ grid: { cols: 2, rows: 2, boxes: [[10, 10, 60, 60]] } })!, /格数/);
assert.match(invalid({ targets: [{ label: '另一个入口', box: [10, 10, 60, 60], start: 1 }] })!, /主讲起点/);
check('原页格序、框数与主讲入口均须匹配本题', true);

for (const patch of [
  { crop: { bottom: 1001 } }, { help: { onlyRevealed: 0, answer: 1 } }, { next: [-1] },
  { source: 'script' }, { cells: ['3.别题'] }, { targets: [{ start: 0, label: '入口', box: [30, 0, 20, 10] }] },
  ...[{ correct: 1 }, { from: [1001, 0] }, { to: [] }, { width: 100 }].map(extra => ({ links: [{ ...link, ...extra }] })),
]) assert.equal(PageMarksSchema.safeParse({ ...marks, ...patch }).success, false);
check('拒绝跨题格名、答案、脚本、反向框和越界线头', true);
done();
