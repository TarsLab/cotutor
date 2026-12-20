/** 用已编译的三图在开口瞬间核对操作证据和教师备课。只读教材，不能把演示当作一次交题。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { BookPracticePositionSchema, type BookPracticePosition } from '../src/schema/index.ts';
import { SQUARES_CELLS } from '../src/schema/book-squares.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext } from '../src/runtime/context/book-explanation.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const question = parseZonePack(readFileSync(file, 'utf8')).content.pages.find(p => p.page === 81)!.zones[0].children![2];
const { id, kind, box, explanation, regions, teacher } = question;
const pages = [{ page: 81, zones: [{ id, kind, label: '第3题', box, explanation, regions, teacher }] }];
const position = (i: number, progress: Omit<NonNullable<BookPracticePosition['square']>, 'cell'>) =>
  BookPracticePositionSchema.parse({ base: '数学', revision: 'a'.repeat(16), key: '81.76-1.3/' + [0, 2, 5][i],
    square: { cell: '81.' + SQUARES_CELLS[i], ...progress } });
const left = position(0, { phase: 'swipe', row: 1, lit: 5, spoken: 3 });
const a = squareContext(left, pages)!;
assert.match(a.where, /左图.*第1排.*已亮5格.*数数进度到3/);
assert.doesNotMatch(a.where, /32|25|已经理解/);
assert.match(a.teacher.join(''), /建立乘法意义.*4×8也正确/);
assert.doesNotMatch(a.teacher.join(''), /配十|25|阶梯/);
for (let row = 1; row <= 4; row++) {
  const count = squareContext(position(0, { phase: 'count', row }), pages)!;
  assert.ok(count.where.includes('共' + row * 8 + '格'));
}
check('滑过的格子和数数的进度分别定格，累计数只报当前排', true);

const middle = squareContext(position(1, { phase: 'write' }), pages)!;
assert.match(middle.where, /中图.*第2个空.*草稿尚未提交/);
assert.match(middle.teacher.join(''), /理解数量守恒.*平移/);
assert.doesNotMatch(middle.teacher.join(''), /左图|右图|配十|25/);
const stair = squareContext(position(2, { phase: 'move' }), pages)!;
assert.match(stair.where, /已转动.*等待移入/);
assert.match(stair.teacher.join(''), /掌握转化思想.*5格和7格.*5＋7＝12.*切拼.*逐排相加.*配十/);
assert.doesNotMatch(stair.teacher.join(''), /8×4|32/);
assert.match(squareContext(position(2, { phase: 'fill' }), pages)!.where, /演示.*还没有交/);
assert.match(squareContext(position(2, { phase: 'submitted', closed: true }), pages)!.where, /收起前.*已提交/);
check('写字、点图与交题后追问都只给当前图的数学事实、误区及理解依据', true);

for (const bad of [position(2, { phase: 'slide' }), position(1, { phase: 'count', row: 1 }),
  position(0, { phase: 'count' }), position(0, { phase: 'swipe', row: 1, lit: 3, spoken: 6 }),
  { ...left, key: '81.76-1.3/2' }, { ...left, square: { ...left.square!, cell: '81.76-格2' } }]) {
  assert.equal(squareContext(bad, pages), undefined);
}
for (const invalid of [{ phase: 'unknown' }, { row: 5 }, { spoken: 9 }, { answer: '32' }]) {
  assert.equal(BookPracticePositionSchema.safeParse({ ...left, square: { ...left.square, ...invalid } }).success, false);
}
check('不接受错位的填空、自报得数、非法进度或另一图的动作', true);

const sheets = [{ n: 81, printed: 76, w: 1000, h: 1400, lines: [] }];
const sha = 'a'.repeat(64), revision = kidBookLines(sha, sheets, pages).revision;
function guide(step: number) {
  return bookGuideContext({ base: '数学', revision, page: 81, id, method: '切拼', from: 0,
    step, fraction: .5, done: false, audio: true }, '数学', sha, sheets, pages)!.note;
}
assert.notEqual(guide(0).id, guide(2).id);
assert.equal(guide(0).id, guide(1).id);
assert.match(guide(2).text.join(''), /理解数量守恒.*第 3 步/);
assert.doesNotMatch(guide(2).text.join(''), /建立乘法意义|第 1 步|第 6 步|配十/);
assert.match(guide(6).text.join(''), /掌握转化思想.*第 6 步/);
check('从头连播跨到下一幅图时更换对应的备课讲稿，保留整题步号', true);
done();
