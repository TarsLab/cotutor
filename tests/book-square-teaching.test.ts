/** 用已编译的整页在开口瞬间核对操作证据和教师备课。只读教材，不能把演示当作一次交题。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { BookPracticePositionSchema, type BookPracticePosition } from '../src/schema/index.ts';
import { lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { pageParts, SQUARES_CELLS } from '../src/schema/book-squares.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext } from '../src/runtime/context/book-explanation.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const source = parseZonePack(readFileSync(file, 'utf8')).content.pages;
const sheet = source.find(p => p.page === 81)!;
const question = sheet.zones[0].children![2];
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
for (const invalid of [{ phase: 'unknown' }, { row: 5 }, { spoken: 9 }, { answer: '32' },
  { reviewStart: -1 }, { reviewStart: 0.5 }, { reviewStart: 160 }]) {
  assert.equal(BookPracticePositionSchema.safeParse({ ...left, square: { ...left.square, ...invalid } }).success, false);
}
check('不接受错位的填空、自报得数、非法进度或另一图的动作', true);

const back = squareContext(position(2, { phase: 'move', reviewStart: 2 }), pages)!;
assert.equal(back.cell, '81.76-格1');
assert.match(back.where, /回看「中图」.*三十二.*停在「右图」.*等待移入/);
assert.match(back.teacher.join(''), /理解数量守恒/);
assert.doesNotMatch(back.teacher.join(''), /掌握转化思想/);
assert.match(squareContext(position(1, { phase: 'slide', reviewStart: 0, closed: true }), pages)!.where, /收起前.*回看「左图」.*中图/);
for (const phase of ['write', 'submitted', 'slide'] as const)
  assert.equal(squareContext(position(2, { phase, reviewStart: 0 }), pages), undefined);
assert.equal(squareContext(position(2, { phase: 'move', reviewStart: 5 }), pages), undefined);
check('回看前一幅方格图时用该图的备课和批改记录，同时保留当前切拼进度', true);

function review(zone: string, index: number, reviewStart?: number) {
  const part = pageParts(zone)[index], frame = lessonFrames(zone, part.start)[0];
  const page = source.find(p => p.zones.some(q => q.id === zone || q.children?.some(c => c.id === zone)))!;
  const { id, kind, box, explanation, regions, teacher } = page.zones.flatMap(q => [q, ...q.children ?? []]).find(q => q.id === zone)!;
  const square = { cell: part.cells[0], phase: frame.phase, step: frame.step, reviewStart };
  const pos = BookPracticePositionSchema.parse({ base: '数学', revision: 'a'.repeat(16), key: part.key, square });
  return squareContext(pos, [{ page: page.page, zones: [{ id, kind, label: id, box, explanation, regions, teacher }] }]);
}
const chess = review('80-1.5', 4, 4)!;
assert.equal(chess.cell, '85.80-棋乘3');
assert.match(chess.where, /回看「棋图三」.*9 \+ 7 = 16.*停在「棋图五」/);
assert.match(chess.teacher.join(''), /竖着4颗.*3颗.*7颗/);
assert.doesNotMatch(chess.teacher.join(''), /棋图五/);
assert.match(review('80-1.5', 4)!.teacher.join(''), /棋图五/);
for (const badStart of [1, 8, 10, 14]) assert.equal(review('80-1.5', 4, badStart), undefined);
assert.equal(review('80-1.2', 1, 0), undefined);
assert.match(review('75-2', 2, 0)!.where, /五八.*四十/);
check('看棋图三时老师知道7颗的来源，回到棋图五才恢复该问。拒绝非起点、当前、未来或未接排的题目', true);

const sample = review('75-1', 1, 0)!;
assert.equal(sample.cell, undefined);
assert.equal(review('75-1', 0)!.cell, undefined);
assert.equal(review('75-1', 1)!.cell, '80.75-格0');
assert.match(sample.where, /回看「花朵一」.*一八得八.*停在「二个八」/);
assert.equal(review('75-1', 2, 2)!.cell, '80.75-格0');
assert.match(review('75-1', 5, 4)!.where, /三个八.*三八二十四.*六个八/);
check('第一朵花只是示例，不能把第二组的答题记录挂在示例上', true);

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

const classroom = { page: sheet.page, zones: sheet.zones[0].children!.map(({ id, kind, box, explanation, regions, teacher }) =>
  ({ id, kind, label: id, box, explanation, regions, teacher })) };
const parts = [1, 2, 4, 5].flatMap(n => pageParts('76-1.' + n));
const current = (part: typeof parts[number], square: Omit<NonNullable<BookPracticePosition['square']>, 'cell'>, cell = part.cells[0]) =>
  squareContext(BookPracticePositionSchema.parse({ base: '数学', revision, key: part.key, square: { cell, ...square } }), [classroom]);
assert.equal(parts.length, 27);
assert.equal(parts.flatMap(p => p.cells).length, 30);
for (const p of parts) {
  const hit = sheet.zones[0].children!.find(q => q.id === p.zone)!.explanation!.methods[0].steps[p.start].hit!;
  for (const { phase, step } of pageGuide(p.zone, p.start)!.frames) {
    const frame = current(p, { phase, step })!;
    assert.ok(frame.teacher.some(t => t.includes('本问「' + hit + '」')));
    assert.match(frame.where, /跟做演示/);
  }
  for (const id of p.cells) assert.match(current(p, { phase: 'write' }, id)!.where, /无提示/);
  assert.equal(current(p, { phase: 'write' }, '81.76-格0'), undefined);
  assert.equal(current(p, { phase: 'write', step: 2 }), undefined);
  assert.equal(current(p, { phase: 'result', step: 0 }), undefined);
  assert.equal(current(p, { phase: 'turn' }), undefined);
}
check('第 76 页另四题的 27 个起点逐步核对备课，30 个手写空不接收错配动作', true);
assert.match(current(parts[12], { phase: 'result', step: 3 })!.where, /黑键总数尚未显示/);
assert.match(current(parts[12], { phase: 'fill', step: 3 })!.where, /写单位和答句.*尚未独立交题/);
assert.match(current(parts[12], { phase: 'write' }, '81.76-黑键')!.where, /黑键.*在无提示的答卷.*汉字和单位已印好/);
assert.match(current(parts[12], { phase: 'submitted' })!.where, /提交整张手写答卷/);
assert.match(current(parts[15], { phase: 'group', step: 1 })!.where, /先减后添/);
assert.match(current(parts[15], { phase: 'submitted', closed: true }, '81.76-格7')!.where, /最下方算式.*收起前.*本组已交/);
assert.match(current(parts.at(-1)!, { phase: 'jump', step: 5 })!.where, /每次减8.*已跳5步.*当前位置24/);
check('琴键区分两种键，添减整组区分上下空，反向跳只给老师实际走到的一步', true);
done();
