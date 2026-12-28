/**
 * 从原书题号走完整题。检查跳过的专讲确有整段示范替代，不能因为共用答格
 * 就漏掉课本例子、不同的解法或最后的规律观察。
 */
import { PAGE_STARTS } from './_book-current.ts';
import assert from 'node:assert/strict';
import { bookPlan } from '../src/schema/book-activity.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { lessonDrawing } from '../src/schema/book-lesson-steps.ts';
import { pageLayout, pageTool } from '../src/schema/book-page-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';

function route(zone: string, start = 0) {
  const order: number[] = [];
  for (let s: number | undefined = start; s !== undefined; s = nextGuideStart(zone, s)) {
    assert.ok(!order.includes(s) && PAGE_STARTS[zone].includes(s), zone);
    order.push(s);
  }
  return order;
}

const pages = new Set<number>();
let total = 0, boards = 0, chains = 0;
for (const [zone, starts] of Object.entries(PAGE_STARTS)) {
  const plan = bookPlan(zone)!;
  pages.add(plan.page);
  const order = route(zone);
  total += starts.length;
  boards += order.length;
  if (order.length > 1) chains++;
  const parts = pageParts(zone);
  assert.equal(starts.length, plan.fields.length, zone);
  if ('sequence' in plan) assert.deepEqual(order, plan.sequence.map(i => starts[i]), zone);
  for (const [i, start] of starts.entries()) {
    if (pageTool(zone) === 'grid') continue;
    const page = pageLayout(zone, i);
    if (page) assert.equal(page.frames.at(-1)?.phase, 'fill', zone);
    else assert.ok(lessonDrawing(zone, start)?.frames.at(-1)?.demo, zone);
  }
  if (plan.layout === 'array' || plan.layout === 'dotFacts') {
    // 总讲的三行算式已经覆盖单独从每一空进入的内容。
    assert.deepEqual(order, [0], zone);
    assert.equal(lessonDrawing(zone, 0)?.frames.at(-1)?.demo, 3, zone);
  } else if (plan.layout === 'study' && plan.task === 'divisionTable') {
    assert.deepEqual(order, [0, 1, 2, 72, 73, 74, 75].map(i => starts[i]));
    assert.deepEqual(parts.slice(2, 72).map(p => p.cells), plan.groups.flat().map(id => [plan.page + '.' + id]));
    for (const p of parts.slice(3, 72)) assert.deepEqual(route(zone, p.start), [p.start]);
  } else {
    const shown = parts.filter(p => order.includes(p.start)).flatMap(p => p.cells);
    assert.deepEqual(new Set(shown), new Set(parts.flatMap(p => p.cells)), zone);
  }
}
// 整册每一页都要有跟学入口。课本 PDF 的正文从第六页开始。
for (let printed = 1; printed <= 100; printed++) assert.ok(pages.has(printed + 5), String(printed));
assert.deepEqual(route('34-3'), [0, 4, 6]);
assert.deepEqual(route('34-3', 2), [2, 4, 6]);
assert.deepEqual(route('42-2'), [0]);
assert.deepEqual(route('42-2', 2), [2, 4]);
assert.deepEqual(route('77-1'), [0, 1, 3, 5, 7, 9, 11, 13, 15, 17]);
assert.deepEqual(route('83-1'), [0, 1, 3, 4]);
assert.equal(nextGuideStart('83-1', 2), undefined);
assert.equal(nextGuideStart('__proto__', 0), undefined);
for (const zone of ['84-1', '85-2', '85-3', '85-4']) {
  const plan = bookPlan(zone)!;
  assert.ok(plan.layout === 'word');
  for (const [i, start] of plan.starts.entries()) {
    assert.deepEqual(route(zone, start), plan.fields[i][0] === 1 ? [start] : [start, plan.starts[plan.sequence[1]]]);
  }
}
assert.equal(route('85-1').length, 12);
for (const reverse of PAGE_STARTS['85-1'].slice(12)) assert.deepEqual(route('85-1', reverse), [reverse]);
console.log(pages.size + ' 页 ' + Object.keys(PAGE_STARTS).length + ' 个条目，' + total + ' 个入口，' + chains + ' 题接讲，共 ' + boards + ' 张板书');
