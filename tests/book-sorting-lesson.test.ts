/**
 * 分类课按入口核对原图数量、手势坐标、计数配音与帮助记录。
 * 二次分类不能混入上一层的另一组，观察与自选标准不应替孩子填表。
 */
import assert from 'node:assert/strict';
import { sortingPlan } from '../src/schema/book-activity.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { num } from '../src/schema/book-lesson-story.ts';
import { binSpot, dotAt, itemSpot, pairAt, range, shirtAt } from '../src/schema/book-sorting-scenes.ts';
import { sortingTasks } from '../src/schema/book-sorting-tasks.ts';
import { pageParts, pageZones } from '../src/schema/book-squares.ts';

const zones = range(9).flatMap(i => pageZones(i + 6));
assert.equal(zones.length, 18);
assert.equal(zones.flatMap(pageParts).length, 75);
assert.deepEqual(new Set(zones.map(z => sortingPlan(z)?.task)), new Set(sortingTasks));
const frames = (zone: string, i: number) => lessonFrames(zone, pageParts(zone)[i].start);
const picture = (zone: string, i: number) => {
  const p = frames(zone, i)[0].picture;
  assert.ok(p.kind === 'sorting');
  return p;
};
const groups = (zone: string, i: number) => {
  const p = picture(zone, i);
  assert.ok(p.view === 'sort' || p.view === 'chart');
  return p.set.bins;
};
const shown = (zone: string, i: number, step = frames(zone, i).length - 1) => {
  const ids = sortingPlan(zone)!.groups.flat();
  return revealedAnswers(pageParts(zone)[i], step)!.map(cell => ids.indexOf(cell.replace(/^\d+\./, '')));
};

for (const zone of zones) {
  const plan = sortingPlan(zone)!;
  for (const [i, part] of pageParts(zone).entries()) {
    const steps = frames(zone, i), key = zone + '/' + i;
    const cues = steps.flatMap(f => [f.speech, ...(f.counts ?? [])]);
    assert.ok(cues.every(Boolean), key);
    assert.deepEqual(pageCues(zone, part.start), [...new Set(cues)], key);
    assert.deepEqual(shown(zone, i, 0), [], key);
    const p = picture(zone, i);
    if (p.view === 'sort' || p.view === 'chart' && p.set.ids.length) {
      const { ids, bins, names } = p.set;
      assert.ok(bins.every(row => row.length), key);
      assert.equal(names.length, bins.length);
      assert.equal(bins.flat().length, ids.length);
      assert.deepEqual(new Set(bins.flat()), new Set(ids));
    }
    for (const [step, frame] of steps.entries()) {
      assert.equal(frame.step, step);
      assert.doesNotMatch(frame.summary, /向[左右]滑|向右挪|点一下|点这里|拖过去|NaN|undefined/, key);
      const cells = shown(zone, i, step);
      assert.equal(cells.length, new Set(cells).size);
      assert.ok(cells.every(index => index >= 0), key);
      if (['clothes', 'animals', 'differences', 'shapes'].includes(plan.task) ||
        plan.task === 'people' && i === 3 || plan.task === 'signs' && i === 5) assert.deepEqual(cells, [], key);
      if (step === steps.length - 1) {
        assert.ok(frame.demo?.length && !frame.action, key);
        continue;
      }
      const a = frame.action;
      assert.ok(a && !frame.ms, key);
      for (const [x, y] of a.gesture === 'tap' ? [a.from] : [a.from, a.to]) {
        assert.ok(x >= 18 && x <= 782 && y >= 18 && y <= 322, key);
      }
      if (p.view === 'sort') assert.deepEqual(a, {
        gesture: 'drag', from: itemSpot(p.set, p.set.bins[step][0]), to: binSpot(p.set, step, 0),
      }, key);
      if (p.view === 'chart' && !p.compare) {
        const col = p.columns[step], n = p.set.bins[col].length;
        assert.deepEqual(frame.counts, range(n).map(i => num(i + 1)));
        assert.deepEqual(a, { gesture: 'swipe', from: dotAt(p, col, 0), to: dotAt(p, col, (p.ready ? n : p.capacity) - 1) });
      }
    }
  }
}

const counts = (zone: string, i: number) => groups(zone, i).map(row => row.length);
assert.deepEqual(counts('1-2', 1), [3, 4, 5]);
assert.deepEqual(counts('1-2', 4), [4, 5, 3]);
assert.deepEqual(counts('2-2.1', 1), [6, 4, 3, 3]);
assert.deepEqual(counts('2-2.2', 6), [5, 4, 2, 2, 1]);
assert.deepEqual([1, 2, 3].map(i => counts('3-1', i)), [[8, 6], [7, 7], [1, 13]]);
assert.deepEqual(counts('4-1.1', 2), [5, 4]);
assert.deepEqual(counts('4-1.2', 1), [5, 4]);
assert.deepEqual(counts('5-1', 1), [10, 8]);
assert.deepEqual(counts('5-1', 3), [4, 6, 5, 3]);
const box = sortingPlan('5-1')!, chart = sortingPlan('6-1')!;
assert.ok(box.task === 'buttons' && chart.task === 'pairs');
const { items: buttons, boxes: buttonBoxes } = box.material;
const pairRows = chart.material.items.map(kind => buttons.flatMap((b, i) =>
  b.shape === kind.shape && b.color === kind.color && b.holes === kind.holes ? [i] : []));
assert.deepEqual(pairRows.map(row => row.length), chart.material.items.map(b => b.count));
assert.deepEqual(pairRows.map(r => r.length), [2, 2, 2, 3, 4, 1, 2, 2]);
assert.deepEqual(pairRows[5], [17]);
assert.deepEqual(new Set(pairRows.flat()), new Set(range(18)));
for (const [k, row] of groups('5-1', 3).entries()) {
  assert.ok(row.every(i => buttons[i].color + buttons[i].shape === buttonBoxes[k]));
}
assert.deepEqual(frames('6-1', 2)[0].action, { gesture: 'drag', from: pairAt(5), to: shirtAt });
assert.deepEqual(counts('6-2.1', 1), [4, 5, 6]);
assert.deepEqual(counts('6-2.1', 2), [2, 1, 1]);
assert.deepEqual(counts('7-1.3', 1), [3, 6, 6, 7, 8]);
assert.deepEqual(counts('8-1.1', 4), [4, 2, 3]);
assert.deepEqual(counts('8-1.1', 5), [5, 2, 2]);
assert.deepEqual(counts('8-1.2', 2), [7, 4]);
assert.deepEqual(counts('8-1.2', 3), [3, 4]);
assert.deepEqual(counts('9-1.2', 1), [15, 13]);
assert.deepEqual(counts('9-1.2', 2), [3, 6, 4]);
assert.deepEqual(counts('9-1.2', 3), [3, 5, 3, 4]);

for (const [zone, first, bin, second] of [
  ['5-1', 1, 0, 2], ['6-2.1', 1, 0, 2], ['8-1.2', 2, 0, 3], ['9-1.2', 1, 1, 2], ['9-1.2', 1, 0, 3],
] as const) assert.deepEqual(new Set(groups(zone, first)[bin]), new Set(groups(zone, second).flat()), zone);

for (const i of range(4)) assert.deepEqual(shown('2-2.1', i + 1), [2 * i, 2 * i + 1]);
for (const i of range(5)) assert.deepEqual(shown('7-1.3', i + 1), [i]);
assert.deepEqual(shown('1-2', 4, 2), [0, 1]);
assert.deepEqual(shown('2-2.2', 6, 3), [0, 1, 2]);
assert.deepEqual(shown('3-1', 2), [0, 1]);
assert.deepEqual(shown('5-1', 3, 2), groups('5-1', 3).slice(0, 2).flat());
assert.deepEqual(shown('6-1', 2), [5]);
assert.deepEqual(shown('6-1', 3, 1), [4]);
assert.deepEqual(shown('6-1', 3), range(8));
assert.deepEqual(shown('7-1.1', 0), [1, 2, 3, 4]);
assert.deepEqual(new Set(shown('7-1.1', 1)), new Set(range(9)));
assert.deepEqual(shown('8-1.1', 4, 2), [0, 1]);
