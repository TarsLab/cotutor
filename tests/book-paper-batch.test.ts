/**
 * 二上整题交卷。原位漏空与待批格分别计算，能单独核对的算式不必等旁边一格写完。
 * 订正、换问法和重写一格后只复核有依赖的旧笔。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { afterHandIn, collectAnswers } from '../src/ui/stage/book-paper-batch.ts';
import { pageGroups, pageZones } from '../src/schema/book-squares.ts';
import { revealShift } from '../src/ui/stage/book-paper-desk.ts';

const ink: [number, number][][] = [[[20, 24], [30, 75]]];
const groups = [['a', 'b'], ['c', 'd'], ['e', 'f']];
const written = (ids: string) => (id: string) => ids.includes(id) ? ink : [];
const chess = '80-1.5';
const first = collectAnswers(chess, groups, ['b'], [], written('abef'));
assert.deepEqual(first.items.map(s => s.cell), ['a', 'e', 'f']);
assert.deepEqual(first.missing, ['c', 'd']);
const review = afterHandIn(first.items, ['b', 'f'], []);
assert.deepEqual(review, { next: 'a', retry: ['a', 'e'] });
assert.deepEqual(collectAnswers(chess, groups, ['b', 'f'], review.retry, written('abef')).items, []);
const corrected = collectAnswers(chess, groups, ['b', 'f'], ['e'], written('abef'));
assert.deepEqual(corrected.items.map(s => s.cell), ['a']);
assert.deepEqual(afterHandIn(corrected.items, ['a', 'b', 'f'], ['e']), { next: undefined, retry: ['e'] });
const partial = collectAnswers(chess, groups, [], [], written('abc'));
assert.deepEqual(partial.items.map(s => s.cell), ['a', 'b', 'c'], '只写第二幅乘法也要交给老师');
assert.deepEqual(partial.missing, ['d', 'e', 'f']);
const second = collectAnswers(chess, groups, [], [], written('c'));
assert.equal(second.missing[0], 'a', '交卷前补写从卷首开始');
assert.equal(second.nearby, 'd', '老师讲评第二幅时，对应第二幅没写的加法');
assert.equal(afterHandIn(partial.items, [], [], ['c']).next, 'c', '优先定位老师指出的空');
const linked = pageGroups('39-3')[0].slice(0, 2);
assert.deepEqual(collectAnswers('39-3', [linked], [], linked, () => ink).items, []);
assert.deepEqual(collectAnswers('39-3', [linked], [], linked.slice(1), () => ink).items.map(s => s.cell), linked);
const openRows = pageGroups('80-1.2'), [question, answer] = openRows[0];
const open = collectAnswers('80-1.2', openRows, [], [], id => id === answer ? [] : ink);
assert.deepEqual(open.items.map(s => s.cell), openRows[1]);
assert.deepEqual(open.missing, [answer]);
assert.match(open.waiting!, /答数/);
assert.match(collectAnswers('80-1.2', openRows, [], [], id => id === question ? [] : ink).waiting!, /问题/);

// 换一道魔方问题必须连同答数重判。调换算式卡要保留其他位置，等分图之间则相互独立。
const cubeRow = pageGroups('90-3')[0];
const cube = collectAnswers('90-3', [cubeRow], [], [], id => id === cubeRow[0] ? ink : []);
assert.equal(cube.items.length, 0);
assert.match(cube.waiting!, /答数/);
for (const zone of ['89-2', '89-5', '90-3']) {
  const row = pageGroups(zone)[0];
  const changed = collectAnswers(zone, [row], row.slice(1), [], () => ink);
  assert.deepEqual(changed.items.map(s => s.cell), row, zone);
}
const cuts = pageGroups('89-4');
assert.deepEqual(collectAnswers('89-4', cuts, cuts[1], [], () => ink).items.map(s => s.cell), [...cuts[0], ...cuts[2]]);

// 一张卷的依赖关系可以不同。大表和左边小表逐格独立，右边小表和可交换的两道除法各自整组重判。
const products = pageGroups('94-2').map(row => row.map(id => '99.' + id));
assert.equal(products.flat().length, 158);
for (const [index, paired] of [[0, false], [9, false], [10, true], [11, false], [12, true]] as const) {
  const row = products[index];
  const old = products.flat().filter(id => id !== row.at(-1));
  const batch = collectAnswers('94-2', products, old, [], () => ink);
  assert.deepEqual(batch.items.map(s => s.cell), paired ? row : row.slice(-1));
}
const half = collectAnswers('94-2', products, [], [], id => id === products[12][1] ? ink : []);
assert.deepEqual(half.items.map(s => s.cell), [products[12][1]], '单独写一道除法也能交');
assert.equal(half.nearby, products[12][0]);
assert.equal(half.missing.length, 157);

// 生活题必须问题和答数齐全，前面的计算独立交。配对重连一条只重判这一条。
const life = pageGroups('95-1').map(row => row.map(id => '100.' + id));
const lifePartial = collectAnswers('95-1', life, [], [], id => [life[0][0], life[3][0]].includes(id) ? ink : []);
assert.deepEqual(lifePartial.items.map(s => s.cell), [life[0][0]]);
assert.match(lifePartial.waiting!, /答数/);
const lifeChanged = collectAnswers('95-1', life, life.flat().slice(0, -1), [], () => ink);
assert.deepEqual(lifeChanged.items.map(s => s.cell), life[3]);
const pairs = pageGroups('96-2');
const fixed = collectAnswers('96-2', pairs, pairs.flat().filter(id => id !== pairs[3][1]), [], () => ink);
assert.deepEqual(fixed.items.map(s => s.cell), [pairs[3][1]]);
const table = pageGroups('95-2');
const recounted = collectAnswers('95-2', table, table.flat().slice(1), [], () => ink);
assert.deepEqual(recounted.items.map(s => s.cell), table[0]);

let zones = 0;
for (let page = 1; page <= 120; page++) for (const zone of pageZones(page)) {
  const rows = pageGroups(zone);
  const ids = rows.flat();
  const all = collectAnswers(zone, rows, [], [], () => ink);
  assert.deepEqual(all.items.map(s => s.cell), ids, zone);
  assert.deepEqual(all.missing, [], zone);
  assert.deepEqual(collectAnswers(zone, rows, [], [], () => []).missing, ids, zone);
  assert.deepEqual(collectAnswers(zone, rows, ids, [], () => ink).items, [], zone);
  zones++;
}
assert.ok(zones >= 44);

const view = { top: 80, bottom: 410 };
assert.equal(revealShift(view, { top: 120, bottom: 370 }, { top: 211, bottom: 249 }), 0);
assert.equal(revealShift(view, { top: 302, bottom: 502 }, { top: 405, bottom: 455 }), 106);
assert.equal(revealShift(view, { top: 10, bottom: 200 }, { top: 18, bottom: 62 }), -84);
assert.equal(revealShift(view, { top: 10, bottom: 1300 }, { top: 911, bottom: 958 }), 562);
// 铅笔进入附卷要有问句的留白，行很高时仍须看见行末的书写格。
assert.equal(revealShift(view, { top: 901, bottom: 961 }, { top: 902, bottom: 960 }, true), 739);
assert.equal(revealShift(view, { top: 901, bottom: 1201 }, { top: 1151, bottom: 1201 }, true), 805);
assert.equal(revealShift(view, { top: 10, bottom: 1300 }, { top: 911, bottom: 958 }, true), 562);
