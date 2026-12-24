/** 换一套单元练习的数，保留各题型格序。核对同一份材料驱动跟学、识图和多解批改。 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkReview, reviewAnswers } from '../src/runtime/journal/book-review-grade.ts';
import { readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';
import { bookActivities } from '../src/schema/book-activity.ts';
import { publicReview } from '../src/schema/book-review-source.ts';
import { reviewLayoutSteps } from '../src/schema/book-review-steps.ts';
import type { ReviewQuestion } from '../src/schema/book-review.ts';

const variants = {
  facts: { rows: 5, cols: 7 }, discs: { sets: 6, extra: 2 },
  books: { total: 36, teams: 6, people: 3 }, frame: { connectors: 32 },
  cube: { side: 2, price: 8 }, reverse: { divisor: 6, misread: 7 },
  balls: { footballs: 6, football: 4, basket: 3 }, reflection: { footballs: 4, football: 3, basket: 2 },
};
const made = new Map<string, ReviewQuestion>();
for (const plan of Object.values(bookActivities())) {
  if (plan.layout !== 'review' || plan.task === 'order' || plan.task === 'partition') continue;
  const a = structuredClone(plan);
  assert.ok(a.material);
  Object.assign(a.material, variants[plan.task]);
  const p = publicReview(a, {});
  assert.ok(p);
  const { picture } = reviewLayoutSteps(a, 0);
  assert.ok(picture.kind === 'review' && 'material' in picture);
  assert.deepEqual(picture.material, a.material);
  const answers = reviewAnswers(a, [])!;
  assert.equal(answers.length, a.groups.flat().length);
  if (a.task !== 'cube') for (const [i, row] of a.groups.entries())
    assert.equal(checkReview(a, i, row, answers.splice(0, row.length)).verdict, 'correct', a.task);
  made.set(a.task, a);
}
assert.equal(made.size, 8);
const mark = (task: string, row: string[], i = 0) => {
  const p = made.get(task)!;
  return checkReview(p, i, p.groups[i], row).verdict;
};
assert.equal(mark('facts', ['5×7=35', '7×5=35', '35÷7=5', '35÷5=7']), 'correct');
assert.equal(mark('discs', ['7×6-10=32', '32']), 'correct');
assert.equal(mark('discs', ['54-22=32', '32']), 'equation');
assert.equal(mark('books', ['36÷(3×6)=2', '2'], 1), 'correct');
assert.equal(mark('books', ['8÷4=2', '2'], 1), 'equation');
assert.equal(mark('frame', ['32÷(4+4)=4', '4']), 'correct');
assert.equal(mark('reverse', ['6×7=42', '24']), 'correct');
assert.equal(mark('balls', ['24÷3=8', '8'], 1), 'correct');
const cube = made.get('cube')!;
await withBookActivities({ '另编-1': cube }, async () => {
  const cells = cube.groups[0].map(c => cube.page + '.' + c);
  async function open(question: string, expression: string, written: string, unit: string) {
    const [result] = await readOpenPaper('另编-1', [{ index: 0, cells, question }], '模拟', async ({ prompt }) => {
      assert.match(prompt, /6个面.*4个小正方形.*8元/);
      return { ok: true, text: JSON.stringify({ rows: [{ index: 0, question, expression, written, unit, verdict: 'correct' }] }), ms: 1 };
    }, { fields: cells.map((cell, i) => ({ cell, box: [0, i * 100, 900, i * 100 + 90] })),
      image: { data: Buffer.from('模拟'), mime: 'image/jpeg' } });
    return result.verdict;
  }
  assert.equal(await open('买三个魔方要多少元', '3×8', '24', '元'), 'correct');
  assert.equal(await open('买三个魔方要多少元', '3×7', '21', '元'), 'unavailable');
  assert.equal(await open('一个魔方一共有多少个小正方形', '6×9', '54', '个'), 'unavailable');
});
