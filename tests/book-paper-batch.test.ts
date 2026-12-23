/**
 * 「自己写」同题交卷的选择规则。组与组可以跳写，整行算式和单空的订正粒度不同。
 */
import assert from 'node:assert/strict';
import { afterHandIn, collectAnswers } from '../src/ui/stage/book-paper-batch.ts';
import { pageGroups, pageZones, wholeGroup } from '../src/schema/book-squares.ts';

const ink: [number, number][][] = [[[20, 24], [30, 75]]];
const groups = [['a', 'b'], ['c', 'd'], ['e', 'f']];
const written = (ids: string) => (id: string) => ids.includes(id) ? ink : [];
const first = collectAnswers(groups, false, ['b'], [], written('abef'));
assert.deepEqual(first.map(g => g.index), [0, 2]);
assert.deepEqual(first.flatMap(g => g.items.map(s => s.cell)), ['a', 'e', 'f']);
assert.deepEqual(first.flatMap(g => g.cells), ['a', 'b', 'e', 'f']);
const review = afterHandIn(first, ['b', 'f'], []);
assert.deepEqual(review, { next: 'a', retry: ['a', 'e'] });
assert.deepEqual(collectAnswers(groups, false, ['b', 'f'], review.retry, written('abef')), []);
const corrected = collectAnswers(groups, false, ['b', 'f'], ['e'], written('abef'));
assert.deepEqual(corrected.flatMap(g => g.items.map(s => s.cell)), ['a']);
assert.deepEqual(afterHandIn(corrected, ['a', 'b', 'f'], ['e']), { next: undefined, retry: ['e'] });
const partial = collectAnswers(groups, false, [], [], written('ac'));
assert.equal(afterHandIn(partial, ['a'], []).next, 'c', '错式优先于漏填');
assert.equal(afterHandIn(partial, ['a', 'c'], []).next, 'b', '定位本次交卷的第一处遗漏');
assert.deepEqual(collectAnswers(groups, true, [], [], written('acef')).map(g => g.index), [2]);
assert.deepEqual(collectAnswers(groups, true, [], ['a', 'b'], written('ab')), []);
assert.deepEqual(collectAnswers(groups, true, [], ['b'], written('ab')).flatMap(g => g.items.map(s => s.cell)), ['a', 'b']);
for (let page = 1; page <= 120; page++) for (const zone of pageZones(page)) {
  const rows = pageGroups(zone);
  if (rows.length < 2) continue;
  const all = collectAnswers(rows, wholeGroup(zone), [], [], () => ink);
  assert.deepEqual(all.flatMap(g => g.items.map(s => s.cell)), rows.flat(), zone);
  assert.deepEqual(collectAnswers(rows, wholeGroup(zone), rows.flat(), [], () => ink), [], zone);
}
