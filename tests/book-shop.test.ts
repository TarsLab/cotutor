/**
 * 购物题按小问验证两种教具。新题只给题稿、示范和模拟笔迹，不使用原书题号。
 * 重点验证撤掉开放题后的末组、已问与未问条件、等价换算和订正时回到哪一格。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { gradeComment, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { openFormat } from '../src/runtime/journal/book-open-grade.ts';
import { shopProblem } from '../src/runtime/journal/book-shop-grade.ts';
import { answerKind, hasQuestionPair } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { followProblems } from '../src/schema/book-follow.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { lessonDrawing, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { shopModel } from '../src/schema/book-shop-source.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { encodeOral, pageParts } from '../src/schema/book-squares.ts';
import { drawingFollow, stageTestFollow } from './_book-layout.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';
import { alone, cards, exchange, prices, store } from './_book-shop.ts';

const plans = { alone, cards, exchange, prices, store };
const seen = (text: string) => ({ ok: true as const, ms: 1, text });
const open = (index: number, question: string, expression: string, written: string, unit = '元') =>
  seen(JSON.stringify({ rows: [{ index, question, expression, written, unit, verdict: 'correct' }] }));
const root = await mkdtemp(join(tmpdir(), 'book-shop-'));

function prepare(zone: keyof typeof plans, expected: string[], demos: string[][]) {
  const p = plans[zone];
  const lesson = mathLesson(zone, p, printedCells(p).map(at => ({ at, text: expected[p.groups.flat().indexOf(at)] + '元' })));
  const q = lesson.zones[0], a = q.teacher!.activity!, e = q.explanation!;
  e.follow = stageTestFollow(zone, drawingFollow(zone, e.methods[0].steps.map(s => s.hit!), demos));
  for (const [i, entry] of e.follow.entries.entries()) {
    const layout = lessonDrawing(zone, i)!;
    const pic = layout.picture;
    if (entry.kind === 'lesson' && pic.kind === 'timesLesson' && pic.display === 'groups')
      entry.frames[0].counts = pic.labels;
    assert.deepEqual(revealedAnswers(pageParts(zone)[i], layout.frames.length - 1),
      hasQuestionPair(zone, pageParts(zone)[i].cells[0]) ? [] : pageParts(zone)[i].cells);
  }
  assert.deepEqual(GuideActivitySchema.parse(a), a);
  if (a.layout === 'timesLesson') {
    assert.equal(GuideActivitySchema.safeParse({ ...a, material: undefined }).success, false);
    const material = {
      items: [['钢笔', 6, '支'], ['铅笔', 3, '支'], ['练习本', 4, '本'], ['橡皮', 2, '块']],
      pictures: [['文具', 20, 30, 480, 240]], buy: [0, 3], example: [1, 4],
    };
    assert.equal(GuideActivitySchema.safeParse({ ...a, task: 'stationery', material }).success, false);
  }
  assert.deepEqual(activityProblems(q), []);
  assert.deepEqual(followProblems(zone, e), []);
  assert.deepEqual(publicActivity(a, e), a);
  const rule = squareRule(lesson, zone);
  assert.ok(rule?.edition);
  assert.deepEqual([...rule.answers.values()], expected);
  const paper = mathPaper(root, rule);
  assert.deepEqual(pageParts(zone).map(part => part.cells), p.fields.map(row => row.map(i => paper.ids[i])));
  const where = (slot: number) => {
    const cell = paper.ids[slot], part = pageParts(zone).find(part => part.cells.includes(cell))!;
    return squareContext({ base: '课本', key: part.key, revision: '0'.repeat(16), square: { cell, phase: 'write' } },
      [lesson], Object.fromEntries(paper.items.map(item => [item.cell, item.strokes])))!.where;
  };
  return { q, a, e, paper, where };
}

async function fixed(zone: 'prices' | 'cards') {
  const { q, a, e, paper, where } = prepare(zone, ['12', '4×3=12', '6', '18÷3=6', '7'], [
    ['每包3元'], ['18÷3=6（包）'], ['4+3=7（元）'], ['4×3=12（元）', ...zone === 'prices' ? ['共12元'] : []],
  ]);
  assert.equal(hasQuestionPair(zone), false);
  assert.equal(openFormat(zone), undefined);
  assert.match(where(1), /第3问的算式/);
  assert.match(where(4), /第2问的答句/);
  assert.deepEqual(paper.ids.map(id => answerKind(zone, id)), ['digits', 'equation', 'digits', 'equation', 'digits']);
  assert.ok(paper.ids.every(id => !dependsOnRow(zone, id)));
  await paper.save();
  let prompt = '';
  const bad = await paper.submit(async input => {
    prompt = input.prompt;
    return seen('12元\n2×6=12\n6袋\n18÷3=6包\n7');
  });
  assert.match(prompt, /第3问的答句中.*第3问的算式.*第1问的答句中.*第1问的算式.*第2问的答句中/s);
  assert.deepEqual(bad.corrections, [paper.ids[1]]);
  assert.match(gradeComment(paper.rule, bad)!, /第三问的算式/);
  const fix = paper.items[1];
  fix.strokes[0][0][0]++;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('3×4=12包'), [fix])).verdict, 'unit');
  fix.strokes[0][0][0]++;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('3×4=12圆'), [fix])).medal, true);
  const entry = e.follow!.entries[1];
  assert.ok(entry.kind === 'lesson');
  entry.frames.at(-1)!.demo = ['24÷4=6（包）'];
  assert.equal(publicActivity(a, e), undefined);
  [a.fields[1][0], a.fields[3][0]] = [a.fields[3][0], a.fields[1][0]];
  assert.ok(activityProblems(q).length);
}

async function equivalent() {
  const { q, a, paper, where } = prepare('exchange', ['8', '8', '自拟乘法问题', '相应答数'], [
    ['先找价签'], ['4×2=8（元）', '共8元'], ['2包贴纸的钱'], ['4×2=8（元）', '一盒礼盒8元'],
    ['一包3元'], ['买3包彩纸多少钱？'], ['3×3=9（元）'],
  ]);
  assert.deepEqual(printedCells(a), ['礼盒价']);
  assert.equal(openFormat('exchange'), 'number');
  const pair = paper.items.slice(-2), [ask, answer] = pair;
  assert.equal(answerSheet(paper.rule, [answer], paper.paper), undefined);
  const repeated = '两包贴纸多少钱？';
  ask.strokes = encodeOral(repeated);
  assert.match(where(3), /第2问的答句中.*两包贴纸/);
  await paper.save();
  const retry = await paper.submit(async ({ prompt }) => prompt.includes('开放题')
    ? open(2, repeated, '2×4', '8') : seen('8元\n8'));
  assert.deepEqual(retry.passed, paper.ids.slice(0, 2));
  assert.deepEqual(retry.corrections, [ask.cell]);
  const fresh = '买三盒礼盒要多少钱？';
  ask.strokes = encodeOral(fresh);
  await paper.save(pair);
  assert.equal((await paper.submit(async () => open(2, fresh, '3×2×4', '24'), pair)).medal, true);
  assert.equal((await paper.status()).medal, true);
  [a.fields[5], a.fields[6]] = [a.fields[6], a.fields[5]];
  assert.ok(activityProblems(q).length, '提问和回答不应颠倒');
}

async function choices() {
  const { paper } = prepare('alone', ['自拟问题', '相应答数'], [['12元买几包彩纸？', '12÷3=4（包）']]);
  const text = '18元能买几包彩纸？';
  paper.items[0].strokes = encodeOral(text);
  await paper.save();
  let prompt = '';
  assert.equal((await paper.submit(async input => {
    prompt = input.prompt;
    return open(0, text, '18÷3', '6袋', '包');
  })).medal, true);
  assert.doesNotMatch(prompt, /不能重复原题|12元/);
  const other = prepare('store', ['6', '自拟问题', '相应答数'], [['18÷3=6（包）'], ['2包贴纸多少钱？', '4×2=8（元）']]).paper;
  other.items[1].strokes = encodeOral(text);
  await other.save();
  const retry = await other.submit(async ({ prompt }) => prompt.includes('开放题')
    ? open(1, text, '18÷3', '6', '包') : seen('6'));
  assert.deepEqual(retry.corrections, [other.ids[1]], '只排除实际问过的购买');
  const problem = shopProblem(store.model, 1)!;
  assert.equal(problem.matches!('18元能买几包贴纸？', '18÷3', '包', 1), false);
  assert.equal(problem.matches!('两包彩纸和三包贴纸共多少钱？', '2×3+3×4', '元', 1), true);
  assert.equal(problem.matches!('两包彩纸和三包贴纸共多少钱？', '3×3+2×4', '元', 1), false);
  assert.equal(problem.matches!('买一包彩纸和一包贴纸共多少钱？', '3+4', '元', 1), true);
  assert.equal(problem.matches!('买两包彩纸多少钱？', '3×2', '圆', 1), true);
  assert.equal(problem.matches!('买两包彩纸多少钱？', '3×2', '块', 1), false);
  assert.equal(problem.matches!('24圆可以买几包贴纸？', '24÷4', '包', 1), true);
  assert.equal(problem.matches!('24元买每包5元的贴纸够买几包？', '24÷4', '包', 1), false);

  const paints = shopProblem({
    ...store.model, items: [4, 5, 6].map(price => ({ name: '彩笔', price, units: ['盒'] })),
    questions: [{ kind: 'pose', operation: 'any', prompt: '换个条件提问。', example: { item: 0, count: 2 },
      exclude: [{ item: 1, count: 4 }] }],
  }, 0)!;
  assert.equal(paints.matches!('买两盒彩笔多少钱？', '5×2', '元', 0), false);
  assert.equal(paints.matches!('5元一盒的彩笔买两盒要多少钱？', '5×2', '元', 0), true);
  assert.equal(paints.matches!('买1盒4元的彩笔和2盒5元的彩笔共多少钱？', '4+2×5', '元', 0), true);
  assert.equal(paints.matches!('买4盒5元的彩笔要多少钱？', '5×4', '元', 0), false);
  assert.ok(paints.retryQuestion!('5元一盒的彩笔买四盒多少钱？', false));
  assert.equal(paints.matches!('买5盒4元的彩笔要多少钱？', '5×4', '元', 0), true);
}

const [cost, equal, ask] = exchange.model.questions;
for (const questions of [
  [], [ask, cost], [equal, cost], [cost, { ...equal, form: 'equation' }],
  [{ ...cost, item: 2 }], [cost, { ...ask, example: { item: 1, count: 2 } }],
  [{ ...ask, example: { item: 0, budget: 18 } }],
  [{ kind: 'mix', items: [0, 0], form: 'answer' }],
  [{ kind: 'quantity', item: 1, budget: 18, form: 'equation' }],
]) assert.equal(shopModel.safeParse({ ...exchange.model, questions }).success, false);

try {
  await withBookActivities(plans, async () => {
    await fixed('prices');
    await fixed('cards');
    await equivalent();
    await choices();
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
