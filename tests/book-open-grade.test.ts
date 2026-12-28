/**
 * 用一张模拟合卷核对开放题。模型负责解释孩子实际在问什么，服务端还要防止错位、
 * 自作主张改掉孩子的答案或把同一个积当成同一道题。只使用合成数据和本机认图替身。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { illustrationPlan } from '../src/schema/book-illustration.ts';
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
  // 混合卷里只交最后的自拟问题，沿用第一组模拟框，但保留原题的小问序号。
  const cells = zone === cake ? ['答一'] : questions[zone === pose ? row.index : 0].cells;
  const [result] = await readOpenPaper(zone, [{ index: row.index, cells, question: row.question }], '模拟',
    async () => seen(row), paper);
  assert.doesNotMatch(result.reason ?? '', /[?？]|订正|没看清|对了|错了|没法批/);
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
const original = illustrationPlan(cake);
assert.ok(original?.task === 'cake');
await withBookActivities({ [cake]: {
  ...original, diagram: { groups: 4, slices: 5, berries: 2 },
  material: { icon: 'dot', food: '馅饼', fruit: '葡萄干', fruitUnits: ['粒'], pieceUnits: ['片'] },
} }, async () => {
  const row = { ...fruit, question: '三个馅饼中没有葡萄干的有几片', unit: '片', expression: '3×3', written: '3×3=9片' };
  assert.equal((await check(row, cake)).verdict, 'correct');
  assert.notEqual((await check({ ...row, written: '2×3=6片', expression: '2×3' }, cake)).verdict, 'correct');
  const all = { ...row, question: '四个馅饼一共有几粒葡萄干', unit: '粒', expression: '4×2', written: '2×4=8粒' };
  assert.equal((await check(all, cake)).verdict, 'correct');
  assert.notEqual((await check({ ...all, written: '2×4=8颗' }, cake)).verdict, 'correct');
});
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

const life = { ...first, index: 3, question: '一个苹果3元，买4个苹果要花几块钱？', expression: '3×4', written: '12元', unit: '元' };
const money = await check(life, '95-1');
assert.equal(money.verdict, 'correct');
assert.equal(money.unit, '块钱');
assert.equal((await check({ ...life, written: '12块钱' }, '95-1')).verdict, 'correct');
assert.equal((await check({ ...life, written: '12块', unit: '块' }, '95-1')).verdict, 'correct');
assert.equal((await check({ ...life, written: '12角' }, '95-1')).verdict, 'unit');
assert.equal((await check({ ...life, question: '每盒有3块糖，4盒一共有多少块？', written: '12块', unit: '块' }, '95-1')).verdict, 'correct');
assert.equal((await check({ ...life, question: '每盒有6支笔，买了三盒，一共有多少支？', expression: '1×6', written: '6', unit: '支' }, '95-1')).verdict,
  'unavailable', '“一共”不能提供乘数一');

// 模型可能把错误的列式、答数和判定一起返回。换问法也要按原题复核，不能只验算等式。
for (const [question, unit, expression, written, wrong, answer] of [
  ['鸡和鸭共有多少只？', '只', '9+18', '27', '18-9', '9'],
  ['鸡和鸭共有多少只？', '只', '6+3+6×3', '27', '9+9+9', '27'],
  ['鸡和鸭共有多少只？', '只', '6+6+3+6+6', '27', '3×3+18', '27'],
  ['鸭比鸡多几只？', '只', '6+6+6-3-6', '9', '9+9-9', '9'],
  ['鸭是鸡的几倍？', '倍', '(6+6+6)÷9', '2', '(9+9)÷9', '2'],
  ['鸡和鸭有多少只？', '只', '3+6+3×6', '27', '18-9', '9'],
  ['刘奶奶一共养了多少只鸡和鸭？', '只', '18+9', '27', '18-9', '9'],
  ['鸡和鸭合起来有几种？', '种', '2+3', '5', '18+9', '27'],
  ['鸡比鸭少几只？', '只', '18-9', '9', '3+6', '9'],
  ['鸭比鸡多了多少只？', '只', '3×6-(3+6)', '9', '18+9', '27'],
  ['鸡和鸭相差几种？', '种', '3-2', '1', '18-9', '9'],
  ['鸭的只数是鸡的几倍？', '倍', '18÷9', '2', '18-9', '9'],
  ['鸭是鸡的多少倍？', '倍', '(3×6)÷(3+6)', '2', '3-1', '2'],
]) {
  const row = { index: 2, question, unit, expression, written, verdict: 'correct' };
  assert.equal((await check(row, '98-3')).verdict, 'correct', question);
  assert.equal((await check({ ...row, expression: wrong, written: answer }, '98-3')).verdict, 'unavailable', question);
  assert.equal((await check({ ...row, unit: '组' }, '98-3')).verdict, 'unavailable', question);
  assert.equal((await check({ ...row, written: written + '组' }, '98-3')).verdict, 'unit', question);
}
const farm = { ...first, index: 2, question: '鸡和鸭一共卖掉3只，还剩多少只？', expression: '9+18-3', written: '24', unit: '只' };
assert.equal((await check(farm, '98-3')).verdict, 'correct', '新条件改变了所求，不能按原题合计批改');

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
