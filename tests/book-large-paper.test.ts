/**
 * 复习课的示范、原书与交卷须落在同一格。用舞台索引、合成讲稿与本机合成图检查整题分区、漏格、
 * 乱序、断网、补写和检查中的改笔。识图只用替身，不读取家庭资料。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { blankSizes, correctRow, gradeComment, gradingRows, guideOnly, receiptCells, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet, transcriptPrompt } from '../src/runtime/journal/book-hand-in.ts';
import { checkHomes, checkQuestionGroup } from '../src/runtime/journal/book-practice-grade.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import type { Look } from '../src/scenes/look.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { printedProductCount, productCells, productPairs } from '../src/schema/book-connections.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { decodeMatch, encodeMatch } from '../src/schema/book-practice.ts';
import { connectionPlan, practicePlan, studyPlan } from '../src/schema/book-activity.ts';
import { encodeOral, pageNumber, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { divisionPositions } from '../src/schema/book-study.ts';
import { SquareGradeSchema, type HandInPaper, type SquareSubmission, type Zone } from '../src/schema/index.ts';

function original(zone: string, expected: string[] = []) {
  const { page, kind, method, starts, ...activity } = structuredClone(connectionPlan(zone) ?? practicePlan(zone) ?? studyPlan(zone)!);
  const ids = activity.groups.flat(), printed = printedCells(activity);
  const parts = starts.map(start => ({
    hit: '第' + start + '步', focus: '按行观察', facts: ['看表头'], needs: '读表',
    difficulty: '找列', misconception: '串格', evidence: '能指定行列',
    approaches: [{ name: '看图', when: '有疑问', check: '指一格', hint: '先看这里', stop: '等孩子说' }],
  }));
  const q: Zone = {
    id: zone, label: zone, kind, box: [0, 0, 1000, 1000],
    teacher: { activity: activity.layout === 'practice' && activity.task === 'lengthUnits'
      ? { ...activity, measureUnits: expected as ('米' | '厘米')[] } : activity, prep: [{ method, goal: '整理', when: '有疑问', needs: '数数', hint: '指一指', stop: '看一组' }],
      teaching: { intent: '看表格', parts },
      ...(ids.length && { feedback: { complete: '表格完成了。', retry: '检查这一格。' } }) },
    regions: printed.map(id => ({ id, kind: 'write', label: id, box: [110, 120, 150, 170], cell: 'table' })),
    explanation: { methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 }, (_, i) => {
      const index = starts.indexOf(i);
      if (index < 0) return { say: '观察。' };
      const write = activity.fields[index].filter(n => printed.includes(ids[n])).map(n => ({ at: ids[n], text: expected[n] }));
      return { say: '看一看。', hit: parts[index].hit, ...(write.length && { write }) };
    }) }] },
  };
  return { page, zones: [q] };
}
for (const zone of ['86-3', '87-1', '88-2', '91-1', '91-2', '92-1', '92-2', '93-1', '93-2', '94-1']) {
  const sheet = original(zone);
  assert.ok(guideOnly(sheet, zone), zone);
  assert.equal(squareRule(sheet, zone), undefined);
  sheet.zones.find(z => z.id === zone)!.teacher!.teaching!.parts.pop();
  assert.equal(guideOnly(sheet, zone), false);
}

const divisionPlan = studyPlan('88-1')!;
assert.ok(divisionPlan.task === 'divisionTable');
const positions = divisionPositions(divisionPlan.material);
assert.equal(positions.length, 70);
assert.ok(!positions.some(([r, c]) => r + c <= 5 || r === 6 && c === 5));
const values = positions.map(([r, c]) => r * c + '÷' + c);
assert.equal(values[0], '5÷5');
assert.equal(values.at(-1), '81÷9');
const wrongOrder = original('88-1', values).zones[0];
const binding = wrongOrder.teacher!.activity!;
assert.equal(binding.layout, 'study');
binding.sequence.splice(1, 1);
assert.ok(activityProblems(wrongOrder).some(s => s.includes('接讲顺序')));
binding.fields.at(-1)!.reverse();
assert.ok(activityProblems(wrongOrder).some(s => s.includes('作答位置')));
const wrongDemo = original('88-1', values);
assert.equal(squareRule(wrongDemo, '88-1')?.answers.size, 70);
const writes = wrongDemo.zones.find(z => z.id === '88-1')!.explanation!.methods[0].steps.flatMap(s => s.write ?? []);
assert.ok(writes.length > 70);
writes.at(-1)!.text = '35÷7';
assert.equal(squareRule(wrongDemo, '88-1'), undefined, '反查入口与同一格示范矛盾');

const root = await mkdtemp(join(tmpdir(), 'book-large-paper-'));
const seen = (text: string) => ({ ok: true as const, ms: 1, text });
const numbered = (row: string[]) => row.map((s, i) => (i + 1) + ':' + s).join('\n');

async function exercise(zone: string, expected: string[]) {
  const n = pageNumber(zone);
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#' + n, src: '数学.pdf', title: zone, layout: 'math', pages: [n],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const originalPage = original(zone, expected);
  const rule = squareRule(originalPage, zone);
  assert.ok(rule, zone);
  assert.ok(!guideOnly(originalPage, zone));
  const ids = gradingRows(zone).flat();
  assert.deepEqual([...rule.answers.keys()], ids);
  assert.deepEqual([...rule.answers.values()], expected);
  const items = ids.map((cell, i): SquareSubmission => ({ cell, strokes: [[[200 + i, 20], [310, 240]]] }));
  const canvas = createCanvas(1600, 1000), ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 1600, 1000);
  ctx.fillStyle = '#903000'; ctx.fillRect(0, 0, 1600, 40);
  const fields: HandInPaper['fields'] = ids.filter((_, i) => zone !== '96-2' || i % 2 === 0).map((cell, i) => {
    const [r, c] = zone === '88-1' ? positions[i] : zone === '94-2' ? [Math.floor(i / 8) + 1, i % 8 + 1] : [Math.floor(i / 4) + 1, i % 4 + 1];
    const x = c * 100, y = r * (zone === '94-2' ? 45 : 100);
    ctx.fillStyle = i === 0 ? '#005500' : '#333333';
    ctx.fillRect(x * 1.6 + 45, y + 20, 40, 40);
    return { cell, box: [x, y, x + 90, y + (zone === '94-2' ? 42 : 80)] };
  });
  const paper = { image: 'data:image/jpeg;base64,' + canvas.toBuffer('image/jpeg', 88).toString('base64'), fields };
  assert.ok(SquareGradeSchema.safeParse({ submissions: items, paper }).success);
  const whole = answerSheet(rule, items, paper);
  assert.ok(whole);
  const save = (rows: SquareSubmission[]) => updateSheet(root, SQUARES_SOURCE, n, sheet => {
    for (const { cell, strokes } of rows) sheet.cells[cell] = strokes;
    return true;
  });
  const submit = (rows: SquareSubmission[], look: Look) =>
    gradeSquares(root, page, '模拟', look, rows, rule, undefined, undefined, whole);
  return { rule, ids, items, paper, save, submit };
}

async function reviewPractice() {
  const life = await exercise('95-1', [...'27 28 42 64 3 4 6 53 25 15'.split(' '), '自拟乘除问题', '相应答数']);
  const question = '把24支铅笔平均分给6人，每人几支？';
  const pair = life.items.slice(-2);
  pair[0].strokes = encodeOral(question);
  const lifeReply = (written: string, expression = '24÷6') => seen(JSON.stringify({ rows: [
    { index: 3, written, question, expression, unit: '支', verdict: 'correct' },
  ] }));
  await life.save(life.items);
  assert.equal(answerSheet(life.rule, [pair[0]], life.paper), undefined, '不拆开生活题和答数');
  // 同一张卷并行核对，开放题先返回也要把错误定位到最后一道口算。
  let posed = false, overlapped = false;
  const mixed = await life.submit(life.items, async ({ prompt }) => {
    if (prompt.includes('开放题')) {
      posed = true;
      return lifeReply('4');
    }
    await new Promise<void>(resolve => setImmediate(resolve));
    overlapped = posed;
    return seen('27\n28\n42\n64\n3\n4\n6\n53\n25\n13');
  });
  assert.ok(overlapped);
  assert.deepEqual(mixed.corrections, [life.ids[9]]);
  assert.deepEqual(mixed.openAnswers?.[pair[1].cell], { unit: '支', value: '4' });
  assert.equal(mixed.passed.length, 11);
  assert.doesNotMatch(gradeComment(life.rule, mixed, life.items)!, /undefined|[?？]/);
  assert.equal((await life.submit([life.items[9]], async () => seen('15'))).medal, true);
  pair[1].strokes = [[[100, 11], [112, 230]]];
  await life.save(pair);
  assert.equal((await life.submit(pair, async () => lifeReply('4人'))).verdict, 'unit');
  assert.equal((await life.submit(pair, async () => lifeReply('4', '8÷2'))).verdict, 'unavailable', '不得编造题中没有的数');
  assert.equal((await life.submit(pair, async () => lifeReply('3'))).verdict, 'answer');
  assert.equal((await life.submit(pair, async () => lifeReply('4支'))).medal, true);
  assert.deepEqual(receiptCells(100, pair[0].cell), pair.map(s => s.cell));
  assert.deepEqual(receiptCells(100, life.ids[2]), [life.ids[2]]);

  // 2026-12-24 模拟卷实测，模型抄出 8 并列出 24÷4，却同时给出 correct。
  const cards = '24张卡片平均分给4个同学，每人分到几张';
  pair[0].strokes = encodeOral(cards);
  pair[1].strokes = [[[200, 15], [70, 180], [250, 375]]];
  await life.save(pair);
  const wrong = await life.submit(pair, async () => seen(JSON.stringify({ rows: [{
    index: 3, question: cards, written: '8', expression: '24÷4', unit: '张', verdict: 'correct',
  }] })));
  assert.equal(wrong.medal, false);
  assert.equal(wrong.verdict, 'answer');
  assert.deepEqual(wrong.corrections, [pair[1].cell]);
  assert.deepEqual(wrong.openAnswers?.[pair[1].cell], { unit: '张' });
  assert.match(wrong.reason!, /除法.*再算一遍答数/);

  const sort = await exercise('95-2', '类别 一位数 两位数 张数 9 11'.split(' '));
  const even = Array.from({ length: 10 }, (_, i) => 2 * (i + 1)), odd = even.map(n => n - 1);
  const table = (count: string, left = even, right = odd) => seen(JSON.stringify({
    written: ['分类', '双数', '单数', '张数', count, '10'], left, right, valid: true,
  }));
  await sort.save(sort.items.slice(0, 2));
  const partial = await sort.submit(sort.items.slice(0, 2), async () => { throw Error('表头不全不调用识图'); });
  assert.equal(partial.verdict, 'answer');
  assert.equal(partial.medal, false);
  assert.equal(partial.passed.length, 0);
  await sort.save(sort.items);
  assert.equal((await sort.submit(sort.items, async () => table('10', odd, even))).medal, false);
  assert.equal((await sort.submit(sort.items, async () => table('10', even, even))).medal, false);
  assert.deepEqual((await sort.submit(sort.items, async () => table('8'))).corrections, [sort.ids[4]]);
  assert.equal((await sort.submit(sort.items, async () => table('10'))).medal, true, '接受和示范不同的分类');
  assert.deepEqual(receiptCells(100, sort.ids[1]), sort.ids);
  sort.items[2].strokes = [[[50, 50], [52, 200]]];
  await sort.save(sort.items);
  const triangles = [1, 7, 9, 13, 16, 18];
  assert.equal((await sort.submit(sort.items, async () => seen(JSON.stringify({
    written: ['形状', '三角形', '非三角形', '数量', '6', '14'], valid: true, left: triangles,
    right: [...odd, ...even].filter(n => !triangles.includes(n)),
  })))).medal, true);

  const sachets = await exercise('96-1', '24 8 × 3 24 4 24 ÷ 6 4 6 24 ÷ 4 6'.split(' '));
  await sachets.save(sachets.items);
  const reversed = await sachets.submit(sachets.items, async () => seen('24 3 × 8 24 4 24 ÷ 4 6 6 24 ÷ 4 6'.replaceAll(' ', '\n')));
  assert.deepEqual(reversed.corrections, [sachets.ids[8], sachets.ids[9]]);
  assert.equal(reversed.passed.length, 10, '乘数可换，除法仍要对应所问');
  assert.equal((await sachets.submit(sachets.items.slice(5, 10), async () => seen('4\n24\n÷\n6\n4'))).medal, true);

  const links = await exercise('96-2', '3 3 4 0 6 2 32 0 35 1 16 4 9 3 8 0 5 1 8 4'.split(' '));
  const targets = [3, 0, 2, 0, 1, 4, 3, 0, 1, 4];
  for (const [i, target] of targets.entries()) links.items[i * 2 + 1].strokes = encodeMatch(i ? target : 1, 5);
  await links.save(links.items);
  const checked = await links.submit(links.items, async ({ prompt }) => {
    assert.ok(prompt.includes('共10行') && !prompt.includes('第6行'));
    return seen('3\n4\n6\n32\n35\n16\n9\n8\n5\n8');
  });
  assert.deepEqual(checked.corrections, [links.ids[1]]);
  assert.equal(checked.passed.length, 19);
  links.items[1].strokes = encodeMatch(3, 5);
  await links.save([links.items[1]]);
  assert.equal((await links.submit([links.items[1]], async () => { throw Error('改线无需识图'); })).medal, true);
  assert.equal(decodeMatch([[[998, 8]]], 5), -1);
  assert.equal(decodeMatch([[[998, 3], [998, 3]]], 5), -1);

}

async function measuredPractice() {
  const signs = [...'×＝＞＜÷＞＜＝'];
  const circles = await exercise('97-2', signs);
  const left: SquareSubmission['strokes'] = [[[740, 100], [180, 430], [730, 740]]];
  const right: SquareSubmission['strokes'] = [[[145, 70], [700, 380]], [[700, 385], [142, 710]]];
  const equal: SquareSubmission['strokes'] = [[[130, 230], [680, 230]], [[160, 415], [690, 415]]];
  const times: SquareSubmission['strokes'] = [[[125, 110], [650, 630]], [[623, 120], [118, 639]]];
  const divide: SquareSubmission['strokes'] = [[[370, 135]], [[111, 401], [678, 401]], [[360, 620]]];
  const ink = [times, equal, left, left, divide, right, left, equal];
  circles.items.forEach((s, i) => { s.strokes = ink[i]; });
  await circles.save(circles.items);
  let query = '';
  const conflict = await circles.submit(circles.items, async ({ prompt }) => {
    query = prompt;
    return seen('×\n=\n>\n<\n÷\n＞\n＜\n＝');
  });
  assert.match(query, /圆圈内.*符号/);
  assert.match(query, /共8行/);
  assert.equal(conflict.verdict, 'unclear', '写的是小于号，模型照算式改成大于号，不能凭猜出的答案发章');
  assert.deepEqual(conflict.corrections, [circles.ids[2]]);
  assert.equal(conflict.passed.length, 7, '等号两条水平线是有效笔迹');
  assert.equal(conflict.medal, false);
  const changed = circles.items[2];
  const wrong = await circles.submit([changed], async () => seen('＜'));
  assert.equal(wrong.verdict, 'retry');
  assert.match(gradeComment(circles.rule, wrong, [changed])!, /第一行第三个圈/);
  changed.strokes = right;
  await circles.save([changed]);
  assert.equal((await circles.submit([changed], async () => seen('>'))).medal, true);
  assert.equal(squareRule(original('97-2', signs.slice().reverse()), '97-2'), undefined);

  const units = await exercise('97-6', ['米', '厘米', '厘米', '厘米', '米']);
  await units.save(units.items);
  const swap = await units.submit(units.items, async () => seen('m\ncm\n米\n厘米\n厘米'));
  assert.deepEqual(swap.corrections, [units.ids[2], units.ids[4]]);
  assert.match(gradeComment(units.rule, swap)!, /手掌宽的单位/);
  assert.equal(swap.medal, false);
  const fix = [units.items[2], units.items[4]];
  const accepted = await units.submit(fix, async ({ prompt }) => {
    query = prompt;
    return seen('厘米\n米');
  });
  assert.match(query, /手掌宽 7.*单位[\s\S]*旗杆高 13/);
  assert.doesNotMatch(query, /身高/);
  assert.equal(accepted.medal, true);
  const sums = await exercise('97-3', ['55', '80', '78', '54', '8', '16']);
  await sums.save(sums.items);
  const carry = await sums.submit(sums.items, async () => seen('５５\n80\n78\n54\n１８\n16'));
  assert.equal(carry.verdict, 'retry', '全角数字可逐格核对，错数仍须订正');
  assert.deepEqual(carry.corrections, [sums.ids[4]]);
  assert.match(gradeComment(sums.rule, carry)!, /第五道算式/);
  const compare = await exercise('97-4', ['2', '2']);
  await compare.save(compare.items);
  assert.equal((await compare.submit(compare.items, async () => seen('2\n2'))).medal, true);
  const measurement = await exercise('97-5', ['4', '9']);
  await measurement.save([measurement.items[1]]);
  const lower = await measurement.submit([measurement.items[1]], async () => seen('９'));
  assert.deepEqual(lower.passed, [measurement.ids[1]]);
  assert.equal(lower.medal, false);
  await measurement.save([measurement.items[0]]);
  assert.equal((await measurement.submit([measurement.items[0]], async () => seen('4'))).medal, true);
}

async function situatedPractice() {
  const names = ['小兔', '小羊', '小猫', '小狗'], directions = ['北', '南', '西', '东'];
  const homes = await exercise('98-1', [...names, ...directions]);
  const slots = homes.ids.slice(0, 4);
  let permutations = 0;
  function place(used: string[], rest: string[]) {
    if (rest.length) {
      for (const name of rest) place([...used, name], rest.filter(n => n !== name));
      return;
    }
    assert.equal(checkHomes(slots, used, names).verdict, 'correct');
    permutations++;
  }
  place([], names);
  assert.equal(permutations, 24);
  await homes.save(homes.items);
  const misplaced = await homes.submit(homes.items, async ({ prompt }) => {
    assert.match(prompt, /动物名/);
    assert.doesNotMatch(prompt, /口诀|小兔/);
    return seen('羊\n小兔\n小羊\n狗\n北\n南\n东\n东');
  });
  assert.equal(misplaced.medal, false);
  assert.deepEqual(misplaced.corrections, [homes.ids[2], homes.ids[6]]);
  assert.deepEqual(misplaced.passed, [homes.ids[4], homes.ids[5], homes.ids[7]]);
  assert.match(gradeComment(homes.rule, misplaced)!, /左边房子的小动物/);
  assert.deepEqual(receiptCells(103, slots[0]), slots);
  assert.deepEqual(receiptCells(103, homes.ids[6]), [homes.ids[6]]);
  const misplacedName = homes.items[2];
  assert.equal((await homes.submit([misplacedName], async () => assert.fail())).verdict, 'pending');
  const replacement = [...homes.items.slice(0, 4), homes.items[6]];
  await homes.save(replacement);
  assert.equal((await homes.submit(replacement, async () => seen('羊\n兔\n猫\n狗\n西面'))).medal, true);
  assert.equal(checkHomes(slots, ['兔', undefined, '狗', '小兔'], names).verdict, 'retry');

  const counts = ['1', '4', '7', '3', '6'];
  const cars = await exercise('98-2', [...counts, '车顶', '有小牌子', '没有小牌子', '7', '14']);
  const left = [2, 3, 5, 10, 13, 15, 16];
  const right = Array.from({ length: 21 }, (_, i) => i + 1).filter(i => !left.includes(i));
  const swapped = ['车顶', '无牌', '有牌', '14', '7'];
  const read = (written: string[], a = right, b = left) =>
    seen(JSON.stringify({ written, left: a, right: b, valid: true }));
  const second = cars.items.slice(5);
  await cars.save(cars.items);
  const joined = await cars.submit(cars.items, async ({ prompt }) => {
    assert.match(prompt, /长度为10的字符串数组/);
    return seen(JSON.stringify({ written: '14736车顶有牌无牌714', left, right, valid: true }));
  });
  assert.equal(joined.verdict, 'unavailable', '多格连成一个字符串不能猜测分界');
  assert.equal(joined.medal, false);
  assert.deepEqual(receiptCells(103, cars.ids[0]), [cars.ids[0]]);
  assert.deepEqual(receiptCells(103, cars.ids[7]), cars.ids.slice(5));
  const swappedReply = JSON.stringify({ written: ['1', '5', '7', '3', '6', ...swapped.slice(0, 4), '8'], left: right, right: left, valid: true });
  const fenced = '说明文字。\n```json\n' + swappedReply + '\n```';
  assert.equal((await cars.submit(cars.items, async () => seen(fenced + fenced))).verdict, 'unavailable');
  const wrong = await cars.submit(cars.items, async () => seen(fenced));
  assert.deepEqual(wrong.corrections, [cars.ids[1], cars.ids[9]]);
  assert.equal(wrong.passed.length, 4);
  assert.match(gradeComment(cars.rule, wrong)!, /第一张表第二种车/);
  const corrected = ['', '4', '', '', '', ...swapped];
  assert.equal((await cars.submit(second, async () => read(corrected, right, right.slice(0, 7)))).verdict, 'unavailable');
  assert.equal((await cars.submit(second, async () => read(corrected, left, right))).verdict, 'unavailable');
  assert.equal((await cars.submit([cars.items[1], ...second], async () => read(corrected))).medal, true);
  second[0].strokes = [[[130, 140], [200, 290]]];
  await cars.save(second);
  const alternate = await cars.submit(second, async () => read(
    ['', '', '', '', '', '颜色', '红色', '非红色', '1', '20'], [1], Array.from({ length: 20 }, (_, i) => 2 + i)));
  assert.equal(alternate.medal, true, '不用照抄车顶示范');

  const farm = await exercise('98-3', ['3+6=9', '9', '3×6=18', '18', '自拟问题', '相应答数']);
  const pair = farm.items.slice(-2);
  let question = '鸡和鸭一共有多少只';
  pair[0].strokes = encodeOral(question);
  await farm.save(farm.items);
  const reply = (written: string, expression: string, unit = '只') => seen(JSON.stringify({ rows: [
    { index: 2, written, question, expression, unit, verdict: 'correct' },
  ] }));
  const first = await farm.submit(farm.items, async ({ prompt }) =>
    prompt.includes('开放题') ? reply('27', '9+18') : seen('6+3=9只\n9\n3+6=9\n18'));
  assert.equal(first.medal, false);
  assert.deepEqual(first.corrections, [farm.ids[2]]);
  assert.match(gradeComment(farm.rule, first)!, /鸭的算式/);
  assert.deepEqual(first.openAnswers?.[farm.ids[5]], { unit: '只', value: '27' });
  assert.equal((await farm.submit([farm.items[2]], async () => seen('6+6+6=18'))).medal, true);
  const plan = practicePlan('98-3');
  assert.ok(plan?.task === 'poultry');
  assert.equal(checkQuestionGroup(plan, [farm.ids[2]], ['6×3=18(只)']).verdict, 'correct');
  assert.equal(checkQuestionGroup(plan, [farm.ids[2]], ['3×6=16']).verdict, 'calculation');
  assert.equal(checkQuestionGroup(plan, [farm.ids[0]], ['3×3=9']).verdict, 'equation');
  question = '鸭比鸡多几只';
  pair[0].strokes = encodeOral(question);
  await farm.save(pair);
  assert.equal((await farm.submit(pair, async () => reply('27', '9+18'))).medal, false);
  assert.equal((await farm.submit(pair, async () => reply('27', '18-9'))).verdict, 'answer');
  assert.equal((await farm.submit(pair, async () => reply('9', '18-9'))).medal, true);
  for (const duplicate of ['有多少只鸡', '鸡有几只']) {
    question = duplicate;
    pair[0].strokes = encodeOral(question);
    await farm.save(pair);
    assert.equal((await farm.submit(pair, async () => reply('9', '3+6'))).verdict, 'retry');
  }
  for (const [ask, expr, unit, value] of [['鸡和鸭一共有几种', '2+3', '种', '5'], ['鸭的只数是鸡的几倍', '18÷9', '倍', '2']]) {
    question = ask;
    pair[0].strokes = encodeOral(question);
    await farm.save(pair);
    const marked = await farm.submit(pair, async () => reply(value, expr, unit));
    assert.equal(marked.medal, true);
    assert.deepEqual(marked.openAnswers?.[farm.ids[5]], { unit, value });
  }
}

try {
  await situatedPractice();
  await measuredPractice();
  await reviewPractice();
  const band = await exercise('86-1', '2 8 8 4 4 4 8 2 2 16 1 1'.split(' '));
  const first = ['2', '8', '8'];
  assert.equal(correctRow('86-1', ['4', '4', '8'], first), false, '积相同但分段不符');
  assert.equal(correctRow('86-1', ['8', '2', '2'], first), false, '除数要与份数相同');
  assert.deepEqual(receiptCells(91, band.ids[1]), band.ids.slice(0, 3));
  await band.save(band.items.slice(0, 1));
  assert.deepEqual((await band.submit(band.items.slice(0, 1), async () => seen('8'))).passed, [band.ids[0]]);
  await band.save(band.items);
  const bands = await band.submit(band.items, async () => seen('8 2 8 4 4 4 2 8 2 1 16 1'.replaceAll(' ', '\n')));
  assert.equal(bands.medal, true, '交换乘数后整行核对');

  const symbols = await exercise('86-2', ['8', '7', '9', '18']);
  await symbols.save(symbols.items);
  const mistake = await symbols.submit(symbols.items, async () => seen('8\n7\n8\n18'));
  assert.equal(mistake.verdict, 'retry');
  assert.deepEqual(mistake.corrections, [symbols.ids[2]]);
  assert.equal((await symbols.submit(symbols.items, async () => seen('9'))).medal, true);
  const facts = await exercise('87-2', ['四', '二十八', '三八二十四', '四十', '四九三十六']);
  const prompt = transcriptPrompt('87-2', facts.paper.fields, facts.ids);
  assert.match(prompt, /第7行第4格七前.*\n.*第7行第4格七后/);
  assert.doesNotMatch(prompt, /二十八|三八二十四|四十|四九三十六/);
  await facts.save(facts.items);
  const short = await facts.submit(facts.items, async () => seen('四\n28\n24\n40\n四九三十六'));
  assert.deepEqual(short.corrections, [facts.ids[2]], '完整口诀不能只写积');
  assert.ok((await facts.submit(facts.items, async () => seen('三八二十四'))).medal);

  const { ids, items, rule, paper, save, submit } = await exercise('88-1', values);
  assert.equal(answerSheet(rule, items.slice(0, 5), { ...paper, fields: paper.fields.slice(0, 5) }), undefined);
  assert.equal(answerSheet(rule, items, { ...paper, fields: paper.fields.slice().reverse() }), undefined);
  assert.equal(SquareGradeSchema.safeParse({ submissions: items }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: items, paper: { ...paper, fields: [...paper.fields, ...paper.fields, ...paper.fields] } }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: [...items, ...items, ...items], paper }).success, false);
  await save(items);
  const calls: Parameters<Look>[0][] = [];
  const broken = await submit(items, async options => {
    calls.push(options);
    if (calls.length === 1) return seen(numbered(['1', '6×6', '7÷7=9', '8/8', ...values.slice(4, 35)]));
    return { ok: false, error: 'offline', ms: 1 };
  });
  assert.equal(calls.length, 2, '两次并发识读，汇总为一份结论');
  assert.equal(broken.verdict, 'unavailable');
  assert.deepEqual(broken.passed, ids.slice(3, 35), '单个商、错号、错商不通过，成功的一块保存');
  for (const { prompt } of calls) {
    assert.match(prompt, /共35行/);
    assert.doesNotMatch(prompt, /5÷5|81÷9/);
  }
  assert.deepEqual(calls.flatMap(o => [...o.prompt.matchAll(/\[(?:\d+,){3}\d+\]/g)].map(m => JSON.parse(m[0]))),
    paper.fields.map(f => f.box), '各区合并后与原始格位一一对应');
  const picture = await loadImage(calls[0].image.data);
  const ctx = createCanvas(picture.width, picture.height).getContext('2d');
  ctx.drawImage(picture, 0, 0);
  const pixel = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
  assert.ok(pixel(picture.width / 2, 10)[0] > 115 && pixel(picture.width / 2, 10)[1] < 85, '顶部完整保留题面');
  assert.ok(pixel(200, 706)[0] < 35 && pixel(200, 706)[1] > 50, '第一格来自原图对应位置');

  const remaining = [...values.slice(0, 3), ...values.slice(35)];
  let callsAfter = 0;
  const shifted = await submit(items, async () => {
    callsAfter++;
    return seen(numbered(remaining).replace('2:', '3:'));
  });
  assert.equal(callsAfter, 1);
  assert.equal(shifted.verdict, 'unclear');
  assert.deepEqual(shifted.passed, broken.passed, '重复编号不串格');
  const partial = await submit(items.slice(0, -1), async () => seen(numbered(['5÷5=1', '1', ...remaining.slice(2, -1)])));
  assert.equal(partial.verdict, 'retry');
  assert.deepEqual(partial.corrections, [ids[1]]);
  assert.match(gradeComment(rule, partial, items)!, /第一行第六列/);
  assert.equal(partial.passed.length, 68, '缺交的格不能靠整图补齐');
  const stale = await submit(items, async () => {
    items[1].strokes = [[[80, 30], [100, 190]]];
    await save([items[1]]);
    return seen(numbered([values[1], values.at(-1)!]));
  });
  assert.equal(stale.verdict, 'pending');
  assert.equal(stale.medal, false);
  const last = await submit(items, async () => seen(numbered([values[1]])));
  assert.equal(last.verdict, 'correct');
  assert.equal(last.medal, true, '改笔只复核改过的一格');
  let repeats = 0;
  assert.equal((await submit(items, async () => { repeats++; return seen('?'); })).medal, true);
  assert.equal(repeats, 0, '已通过的整题不重复识读');

  // 大表、缺角表、附卷一起交。两张小表只给印刷条件，附卷按乘数配对写完整算式。
  const tablePlan = connectionPlan('94-2')!;
  assert.ok(tablePlan.task === 'products');
  const table = productCells(tablePlan.material).map(([a, b]) => String(a * b));
  const lines = productPairs().flatMap(([a, b]) => a === b ? [a * b + '÷' + a + '=' + b]
    : [a * b + '÷' + a + '=' + b, a * b + '÷' + b + '=' + a]);
  assert.equal(new Set(lines).size, 81);
  const normal = [...table, '20', '25', '48', '54', '56', ...lines];
  const other = [...table, '20', '25', '48', '56', '54', ...lines];
  assert.ok(squareRule(original('94-2', other), '94-2'));
  const mixed = [...normal];
  mixed[76] = mixed[75];
  assert.equal(squareRule(original('94-2', mixed), '94-2'), undefined, '不能把两种填法拼成示范');
  const product = await exercise('94-2', normal);
  const { items: all, ids: allIds } = product;
  assert.equal(all.length, 158);
  assert.equal(blankSizes(product.rule).length, 56);
  assert.equal(blankSizes(product.rule).filter(size => size === 'long').length, 45);
  assert.equal(answerSheet(product.rule, all.slice(0, 1), { ...product.paper, fields: product.paper.fields.slice(0, 1) }), undefined);
  assert.deepEqual(receiptCells(99, allIds[0]), [allIds[0]]);
  assert.deepEqual(receiptCells(99, allIds[75]), allIds.slice(74, 77));
  assert.deepEqual(receiptCells(99, allIds[78]), allIds.slice(78, 80));
  assert.equal(SquareGradeSchema.safeParse({ submissions: [...all, all[0]], paper: product.paper }).success, false);
  assert.equal(SquareGradeSchema.safeParse({ submissions: all, paper: { ...product.paper,
    fields: [...product.paper.fields, product.paper.fields[0]] } }).success, false);
  const transcribe = (input: string[], sizes: number[] = []): Look => async ({ prompt }) => {
    const n = Number(prompt.match(/共(\d+)行/)![1]);
    sizes.push(n);
    return seen(numbered(input.splice(0, n)));
  };
  const left = all.slice(72, 74);
  await product.save(left);
  const reversed = await product.submit(left, transcribe(['25', '20']));
  assert.deepEqual(reversed.corrections, allIds.slice(72, 74), '左表印有两个已知数，不能换序');
  const half = [all[75], all[78]];
  await product.save(half);
  const beginning = await product.submit(half, transcribe([other[75], other[79]]));
  assert.deepEqual(beginning.passed, half.map(row => row.cell));
  assert.equal(beginning.medal, false);
  assert.match(gradeComment(product.rule, beginning, half)!, /大表第1行第2列/);
  await product.save(all);
  assert.equal((await product.submit(half, transcribe([]))).verdict, 'pending', '有同组原笔时不许挑一格交');
  const incorrect = [...mixed];
  incorrect[0] = '9';
  incorrect[78] = incorrect[79];
  incorrect[80] = '2';
  const counts: number[] = [];
  const checked = await product.submit(all, transcribe(incorrect, counts));
  assert.deepEqual(counts, [40, 40, 40, 38]);
  assert.equal(checked.verdict, 'retry');
  assert.deepEqual(checked.corrections, [0, 76, 79, 80].map(i => allIds[i]), '大表、混填、重复和只写商分开定位');
  assert.equal(checked.passed.length, 151, '错格所在的两道除法和小表一起复核，其余通过');
  const revised = [other[0], ...other.slice(74, printedProductCount), other[79], other[78], other[80]];
  all[79].strokes = [[[400, 100], [520, 270]]];
  await product.save([all[79]]);
  const fixed = await product.submit(all, transcribe(revised));
  assert.equal(fixed.medal, true, '两式交换、另一种小表和补写的完整除法都通过');
  assert.equal(revised.length, 0);
  all[76].strokes = [[[300, 100], [520, 270]]];
  await product.save([all[76]]);
  const afterChange = await product.submit(all, transcribe(['48', '?', '54']));
  assert.equal(afterChange.medal, false);
  assert.equal(afterChange.passed.length, 155);
  assert.deepEqual(afterChange.corrections, [allIds[75]]);
  assert.match(gradeComment(product.rule, afterChange, all)!, /右边小表的右上格/);
  assert.ok((await product.submit(all, transcribe(normal.slice(74, 77)))).medal);
} finally {
  await rm(root, { recursive: true, force: true });
}
