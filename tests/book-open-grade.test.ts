/**
 * 用一张模拟合卷核对开放题。模型负责解释孩子实际在问什么，服务端还要防止错位、
 * 自作主张改掉孩子的答案或把同一个积当成同一道题。只使用合成数据和本机认图替身。
 */
import assert from 'node:assert/strict';
import type { AnswerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';
import type { Look } from '../src/scenes/look.ts';

const pose = '80-1.2', cake = '79-1.3';
const questions = [
  { index: 0, cells: ['问一', '答一'], question: '如果每行贴6张，可以贴几行？' },
  { index: 1, cells: ['问二', '答二'], question: '' },
];
const paper: AnswerSheet = {
  image: { data: Buffer.from('整题图'), mime: 'image/jpeg' },
  fields: questions.flatMap(g => g.cells).map((cell, i) => ({ cell, box: [0, 100 * i, 900, 100 * i + 90] })),
};
const first = { index: 0, question: questions[0].question, written: '6', expression: '9×4÷6', unit: '行', verdict: 'correct' };
const second = { index: 1, question: '如果每行贴得一样多，前两行共几张', written: '12', expression: '36÷6×2', unit: '张', verdict: 'correct' };
const fruit = { index: 0, question: '七个蛋糕一共有多少颗草莓', written: '3×7=21（颗）', expression: '7×3', unit: '颗', verdict: 'correct' };
const seen = (...rows: unknown[]) => ({ ok: true as const, text: JSON.stringify({ rows }), ms: 1 });
let calls = 0;
const batch = await readOpenPaper(pose, questions, '模拟', async request => {
  calls++;
  assert.equal(request.model, '模拟');
  assert.equal(request.image, paper.image);
  const tasks = JSON.parse(request.prompt.split('\n').at(-1)!);
  assert.deepEqual(tasks.map((t: { question: string }) => t.question), [first.question, '']);
  assert.match(tasks[0].stem, /9张.*4行/);
  assert.match(tasks[1].stem, /36张.*6行/);
  assert.deepEqual(tasks.flatMap((t: { boxes: number[][] }) => t.boxes), paper.fields.map(f => f.box));
  return seen({ ...second, written: '11' }, first);
}, paper);
assert.equal(calls, 1);
assert.equal(batch[0].verdict, 'correct');
assert.equal(batch[0].unit, '行');
assert.equal(batch[0].value, '6');
assert.match(batch[0].reason!, /36张.*6行/);
assert.equal(batch[1].verdict, 'answer');
assert.equal(batch[1].unit, '张');
assert.deepEqual(batch[1].corrections, ['答二']);
assert.doesNotMatch(batch[1].reason!, /12|[?？]/);
assert.equal(batch[1].value, undefined);

async function check(row: typeof first, zone = pose) {
  const cells = zone === cake ? ['答一'] : questions[row.index].cells;
  const [result] = await readOpenPaper(zone, [{ index: row.index, cells, question: row.question }], '模拟',
    async () => seen(row), paper);
  assert.doesNotMatch(result.reason ?? '', /[?？]/);
  if (result.verdict !== 'correct') assert.equal(result.value, undefined);
  return result;
}

for (const expression of ['36÷6', '(9×4)÷6', '4*9/6']) {
  const out = await check({ ...first, expression, written: '６（行）' });
  assert.equal(out.verdict, 'correct');
  assert.equal(out.handwrittenUnit, true);
}
for (const row of [
  { ...first, question: '前三行的作品合起来有几幅', expression: '9×3', written: '27', unit: '幅' },
  { ...first, question: '贴好一行后还剩几张', expression: '36-9', written: '27', unit: '张' },
  { ...first, question: '每排改贴十二张，需要多少排', expression: '(9×4)÷12', written: '3', unit: '排' },
  { ...second, question: '平均每行有多少张作品', expression: '36÷6', written: '6' }, second,
]) {
  const out = await check(row);
  assert.equal(out.verdict, 'correct', row.question);
  assert.equal(out.unit, row.unit);
}
const wrongUnit = await check({ ...first, written: '6张' });
assert.equal(wrongUnit.verdict, 'unit');
assert.equal(wrongUnit.handwrittenUnit, true);
assert.equal(wrongUnit.unit, '行');
assert.equal((await check({ ...first, written: '?' })).verdict, 'unclear');
assert.equal((await check({ ...first, verdict: 'answer' })).verdict, 'answer');
for (const patch of [
  { expression: '48÷8' }, { expression: '6' }, { expression: '36÷0' }, { expression: '36÷5' },
  { expression: '36÷6;alert()' }, { unit: '张' }, { unit: '开门' }, { written: '6或7' },
]) assert.notEqual((await check({ ...first, ...patch })).verdict, 'correct');
const invalid = await check({ ...second, question: '前两行有几张', verdict: 'retry', expression: '', unit: '' });
assert.equal(invalid.verdict, 'retry');
assert.deepEqual(invalid.corrections, ['问二']);

assert.equal((await check(fruit, cake)).verdict, 'correct');
const pieces = { ...fruit, question: '这七个蛋糕切成多少小块', written: '6×7=42（小块）', expression: '7×6', unit: '块' };
const out = await check(pieces, cake);
assert.equal(out.verdict, 'correct');
assert.equal(out.unit, '小块');
assert.equal(out.value, '42');
assert.equal(out.handwrittenUnit, undefined);
assert.equal((await check({ ...pieces, question: '三个蛋糕一共切成多少个小块', written: '6×3=18', expression: '3×6' }, cake)).verdict, 'correct');
assert.equal((await check({ ...pieces, question: '两个蛋糕里，没放草莓的有几块', written: '3×2=6', expression: '2×3' }, cake)).verdict, 'correct');
const plain = { ...pieces, question: '没放草莓的一共有几块', written: '（6−3）×7=21', expression: '7×3' };
assert.equal((await check(plain, cake)).verdict, 'correct');
assert.equal((await check({ ...plain, written: '7×6−3=21' }, cake)).verdict, 'equation');
assert.equal((await check({ ...pieces, written: '7×3=21' }, cake)).verdict, 'equation');
for (const [written, verdict] of [['21', 'equation'], ['1×21=21', 'equation'], ['7×6=42', 'equation'],
  ['3×7=20', 'calculation'], ['3×7=21（块）', 'unit'], ['?', 'unclear']])
  assert.equal((await check({ ...fruit, written }, cake)).verdict, verdict, written);
assert.notEqual((await check({ ...fruit, expression: '7×6', written: '7×6=42' }, cake)).verdict, 'correct');

// 2026-12-23 千问在一份含错单位和错答数的模拟答卷上先附了解释，再给出完整 JSON。
const wrong = seen({ ...first, written: '6 张', verdict: 'unit' }, { ...second, written: '5', verdict: 'calculation' });
const block = '```json\n' + wrong.text + '\n```';
const retry = await readOpenPaper(pose, questions, '', async () => ({ ...wrong, text: '以下是本次批改\n' + block }), paper);
assert.deepEqual(retry.map(r => r.verdict), ['unit', 'answer']);
assert.deepEqual(retry.map(r => r.corrections), [['答一'], ['答二']]);

const fail: Look = async () => { throw Error('中断'); };
for (const look of [fail, async () => ({ ...wrong, text: block + '\n' + block }),
  async () => ({ ...wrong, text: block + '其他结论' }), async () => seen(first), async () => seen(first, first),
  async () => seen(first, { ...second, index: 9 }), async () => seen(first, { ...second, verdict: '未知' }),
  async () => ({ ok: true as const, text: '不完整', ms: 1 })]) {
  const rows = await readOpenPaper(pose, questions, '', look, paper);
  assert.deepEqual(rows.map(r => r.verdict), ['unavailable', 'unavailable']);
}
const [changed] = await readOpenPaper(pose, questions.slice(0, 1), '', async () => seen({ ...first, question: '另一个问题' }), paper);
assert.equal(changed.verdict, 'unavailable');
const never: Look = async () => { calls++; return seen(first); };
await readOpenPaper(pose, questions, '', never);
await readOpenPaper(pose, questions, '', never, { ...paper, fields: [] });
assert.equal(calls, 1);
