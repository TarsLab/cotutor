/** 换一套单元练习的数，保留各题型格序。核对同一份材料驱动跟学、识图和多解批改。 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkReview, reviewAnswers } from '../src/runtime/journal/book-review-grade.ts';
import { readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';
import { bookActivities } from '../src/schema/book-activity.ts';
import { publicReview } from '../src/schema/book-review-source.ts';
import { reviewLayoutSteps } from '../src/schema/book-review-steps.ts';
import { reviewPaper, type ReviewQuestion } from '../src/schema/book-review.ts';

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
// 保留数量，另换答卷用词。算式可带另一种合法量词，不能借用原题或上一问的单位。
const counter = made.get('discs')!, share = made.get('books')!, model = made.get('frame')!;
const trade = made.get('balls')!, summary = made.get('reflection')!;
assert.ok(counter.task === 'discs' && share.task === 'books' && model.task === 'frame');
assert.ok(trade.task === 'balls' && summary.task === 'reflection');
counter.material.words = { item: '纽扣', units: ['颗', '粒'] };
share.material.words = { item: '铅笔', units: ['支'], team: '小队', teamUnit: '个', group: '队', member: '人', icon: 'dots' };
model.material.words = { joint: '接头', jointUnit: '个', rod: '木条', rodUnit: '根', item: '模型', units: ['座'] };
trade.material.words = summary.material.words = {
  source: { item: '文具盒', units: ['个'] }, common: { item: '橡皮', units: ['块'] },
  target: { item: '铅笔', units: ['支', '枝'] }, icon: 'labels',
};
for (const p of [counter, share, model, trade, summary]) assert.ok(publicReview(p, {}));
assert.equal(reviewPaper(counter)?.answers[0].unit, '颗纽扣');
assert.match(reviewPaper(share)!.stem, /36 支铅笔.*6 个小队.*3 人/);
assert.equal(reviewPaper(share)?.answers[0].label, '每队分得');
assert.match(reviewPaper(model)!.stem, /32 个接头.*根木条.*座.*模型/);
assert.match(reviewPaper(trade)!.stem, /6 个文具盒.*橡皮.*几块.*铅笔/);
assert.deepEqual(reviewPaper(trade)?.answers.map(x => x.unit), ['块橡皮', '支铅笔']);
assert.equal(mark('discs', ['5×6+2=32粒', '32']), 'correct');
assert.equal(mark('discs', ['5×6+2=32片', '32']), 'unit');
assert.equal(mark('books', ['36÷6=6（支）', '6']), 'correct');
assert.equal(mark('books', ['6÷3=2本', '2'], 1), 'unit');
assert.equal(mark('frame', ['32÷8=4座', '4']), 'correct');
assert.equal(mark('frame', ['32÷8=4个', '4']), 'unit');
assert.equal(mark('balls', ['4×6=24块', '24']), 'correct');
assert.equal(mark('balls', ['24÷3=8枝', '8'], 1), 'correct');
assert.equal(mark('balls', ['24÷3=8块', '8'], 1), 'unit');
summary.material.words = { ...summary.material.words, source: trade.material.words.common };
assert.equal(publicReview(summary, {}), undefined);
const cube = made.get('cube')!;
await withBookActivities({ '另编-1': cube }, async () => {
  const cells = cube.groups[0].map(c => cube.page + '.' + c);
  async function open(question: string, expression: string, written: string, unit: string) {
    const [result] = await readOpenPaper('另编-1', [{ index: 0, cells, question }], '模拟', async ({ prompt }) => {
      if (question.includes('方盒')) {
        assert.match(prompt, /6个面.*4张贴纸.*8角/);
        assert.doesNotMatch(prompt, /魔方|小正方形|8元/);
      } else assert.match(prompt, /6个面.*4个小正方形.*8元/);
      return { ok: true, text: JSON.stringify({ rows: [{ index: 0, question, expression, written, unit, verdict: 'correct' }] }), ms: 1 };
    }, { fields: cells.map((cell, i) => ({ cell, box: [0, i * 100, 900, i * 100 + 90] })),
      image: { data: Buffer.from('模拟'), mime: 'image/jpeg' } });
    return result.verdict;
  }
  assert.equal(await open('买三个魔方要多少元', '3×8', '24', '元'), 'correct');
  assert.equal(await open('买三个魔方要多少元', '3×7', '21', '元'), 'unavailable');
  assert.equal(await open('一个魔方一共有多少个小正方形', '6×9', '54', '个'), 'unavailable');
  assert.ok(cube.task === 'cube');
  cube.material.words = { item: '方盒', itemUnit: '个', tile: '贴纸', tileUnit: '张', money: ['角', '毛'] };
  assert.ok(publicReview(cube, {}));
  assert.deepEqual(reviewAnswers(cube, []), ['一个方盒共有多少张贴纸', '24']);
  assert.equal(await open('一个方盒有多少张贴纸', '6×4', '24张', '张'), 'correct');
  assert.equal(await open('一个方盒有多少张贴纸', '6×4', '24个', '张'), 'unit');
  assert.equal(await open('买三个方盒要多少角', '8+8+8', '24毛', '角'), 'correct');
  assert.equal(await open('买三个方盒要多少角', '3×6', '18', '角'), 'unavailable');
  assert.equal(await open('买三个方盒要多少角', '3×8', '24元', '角'), 'unit');
  assert.equal(await open('买三个方盒要多少钱', '2×8', '16', '角'), 'unavailable');
  assert.equal(await open('一个方盒有多少张贴纸', '6×8', '48', '张'), 'unavailable');
  assert.equal(await open('有16角可以买几个方盒', '16÷8', '2', '个'), 'correct');
  cube.material.words.money.push('张');
  assert.equal(publicReview(cube, {}), undefined);
});
