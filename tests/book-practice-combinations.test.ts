/**
 * 只换题稿组合小问，跟学与答卷按同一问找回原笔。模拟识图不替孩子纠错，
 * 重点检查同得数的异式、反向比较、只留自拟题和撤掉自拟题时的边界。
 */
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { blankSizes, gradeComment, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { openFormat } from '../src/runtime/journal/book-open-grade.ts';
import { answerKind, hasQuestionPair } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { followProblems } from '../src/schema/book-follow.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { questionRows, type QuestionPlan } from '../src/schema/book-practice-combinations.ts';
import { practiceMaterial } from '../src/schema/book-practice-source.ts';
import { practiceLayoutSteps, sachetLayout } from '../src/schema/book-practice-steps.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { encodeOral, pageParts } from '../src/schema/book-squares.ts';
import { drawingFollow, stageTestFollow } from './_book-layout.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';
import { closed, gifts, open, pond, strips } from './_book-practice-combinations.ts';

const root = await mkdtemp(join(tmpdir(), 'book-questions-'));
const seen = (text: string) => ({ ok: true as const, ms: 1, text });
const plans = { gifts, strips, pond, closed, open };

function prepare(zone: keyof typeof plans, expected: string[], demos: string[][]) {
  const p: QuestionPlan = plans[zone], ids = p.groups.flat();
  const lesson = mathLesson(zone, p, printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] })));
  const q = lesson.zones[0], a = q.teacher!.activity!, e = q.explanation!;
  assert.ok(a.layout === 'practice');
  e.follow = stageTestFollow(zone, drawingFollow(zone, e.methods[0].steps.map(s => s.hit!), demos));
  assert.deepEqual(followProblems(zone, e), []);
  assert.deepEqual(GuideActivitySchema.parse(a), a);
  assert.deepEqual(activityProblems(q), []);
  assert.deepEqual(publicActivity(a, e), a);
  const rule = squareRule(lesson, zone);
  assert.ok(rule?.edition);
  assert.deepEqual([...rule.answers.values()], expected);
  const paper = mathPaper(root, rule);
  assert.deepEqual(pageParts(zone).map(part => part.cells), p.fields.map(row => row.map(i => paper.ids[i])));
  assert.deepEqual(questionRows(p).map(row => row.cells.map(c => p.groups[c.group][c.column])),
    p.fields.filter(row => row.length).map(row => row.map(i => ids[i])));
  const where = (slot: number) => {
    const cell = paper.ids[slot], part = pageParts(zone).find(part => part.cells.includes(cell))!;
    return squareContext({ base: '课本', key: part.key, revision: '0'.repeat(16), square: { cell, phase: 'write' } },
      [lesson], Object.fromEntries(paper.items.map(item => [item.cell, item.strokes])))!.where;
  };
  return { q, a, e, paper, where };
}

async function packages() {
  const { a, q, paper, where } = prepare('gifts', ['24', '4', '24', '6', '×', '4', '24÷6=4', '3', '6'], [
    ['24÷6=4（袋）', '能装4袋。'], ['24÷8=3（件）', '每袋3件。'],
    ['6×4=24（件）', '一共24件。'], ['24÷4=6（件）', '每袋6件。'],
  ]);
  assert.deepEqual(gifts.starts.map(i => {
    const { strings, rows, cols, across } = sachetLayout(gifts.material, i);
    return [strings, rows, cols, across];
  }), [[true, 6, 4, false], [true, 3, 8, true], [false, 4, 6, true], [true, 6, 4, true]]);
  assert.deepEqual(blankSizes(paper.rule), ['wide', 'long', 'wide', 'wide']);
  assert.match(where(4), /第3问的算式圆圈内/);
  assert.match(where(6), /第1问的算式/);
  assert.equal(answerKind('gifts', paper.ids[4]), 'character');
  assert.equal(answerKind('gifts', paper.ids[6]), 'equation');
  assert.equal(dependsOnRow('gifts', paper.ids[4]), true);
  assert.equal(dependsOnRow('gifts', paper.ids[6]), false);
  await paper.save();
  let prompt = '';
  const result = await paper.submit(async input => {
    prompt = input.prompt;
    return seen('24\n6\n24\n4\n×\n4\n8÷2=4袋\n3\n6');
  });
  assert.match(prompt, /第3问的等号后.*第3问的算式圆圈内.*第1问的答句括号.*第1问的算式.*第2问.*第4问/s);
  assert.equal(result.verdict, 'equation');
  assert.deepEqual(result.corrections, [paper.ids[6]]);
  assert.match(gradeComment(paper.rule, result)!, /第一问的算式/);
  const fix = paper.items[6];
  fix.strokes[0][0][0]++;
  await paper.save([fix]);
  const unit = await paper.submit(async () => seen('24÷6=4件'), [fix]);
  assert.equal(unit.verdict, 'unit');
  fix.strokes[0][0][0]++;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('24÷6=4（袋）'), [fix])).medal, true);
  [a.fields[0][0], a.fields[1][0]] = [a.fields[1][0], a.fields[0][0]];
  assert.ok(activityProblems(q).length, '算式不能指向另一问');
}

async function compare() {
  const { a, e, paper } = prepare('strips', ['5', '5', '8-3=5'], [
    ['8−3=5（厘米）', '红纸条比绿纸条长5厘米。'], ['8−3=5（厘米）', '绿纸条比红纸条短5厘米。'],
  ]);
  assert.deepEqual(strips.starts.map(i => practiceLayoutSteps(strips, i).frames.length), [2, 4]);
  const bad = structuredClone(e), entry = bad.follow!.entries[1];
  assert.ok(entry.kind === 'lesson');
  entry.frames.at(-1)!.demo![1] = '红纸条比绿纸条长5厘米。';
  assert.equal(publicActivity(a, bad), undefined, '相差数一样，方向仍须一致');
  await paper.save();
  const result = await paper.submit(async () => seen('5\n5\n2+3=5'));
  assert.deepEqual(result.corrections, [paper.ids[2]]);
  assert.match(gradeComment(paper.rule, result)!, /红纸条比绿纸条长多少的算式/);
  const fix = paper.items[2];
  fix.strokes[0][0][0]++;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('8−3=5厘米'), [fix])).medal, true);
}

async function animals() {
  const product = ['3×4=12（条）', '养了12条鲤鱼。'];
  const { a, e, q, paper, where } = prepare('pond', ['12', '3×4=12', '自拟问题', '相应答数'],
    [product, ['鲤鱼比金鱼多几条？', '12−8=4（条）', '多4条。']]);
  assert.equal(hasQuestionPair('pond'), true);
  assert.equal(openFormat('pond'), 'number');
  const [ask, answer] = paper.items.slice(-2), pair = [ask, answer];
  assert.equal(answerSheet(paper.rule, [answer], paper.paper), undefined);
  const respond = (index: number, question: string, expression: string, written: string) =>
    seen(JSON.stringify({ rows: [{ index, question, expression, written, unit: '条', verdict: 'correct' }] }));
  const repeated = '金伯伯家一共养了多少条鲤鱼？';
  ask.strokes = encodeOral(repeated);
  assert.match(where(0), /第1问鲤鱼的答句中/);
  assert.match(where(3), /第2问的答句中.*多少条鲤鱼/);
  await paper.save();
  let prompt = '', fixed = '';
  const first = await paper.submit(async input => {
    if (!input.prompt.includes('开放题')) {
      fixed = input.prompt;
      return seen('12\n4+4+4=12条');
    }
    prompt = input.prompt;
    return respond(1, repeated, '3×4', '12');
  });
  assert.match(prompt, /只批第2问.*已问过“金伯伯家养了多少条鲤鱼？”.*你还想知道什么/s);
  assert.doesNotMatch(prompt, /第3问|前两问|多少条金鱼/);
  assert.match(fixed, /第1问鲤鱼的答句中.*第1问鲤鱼的算式/s);
  assert.deepEqual(first.corrections, [ask.cell]);
  const alternate = '金鱼一共有几条？';
  ask.strokes = encodeOral(alternate);
  await paper.save(pair);
  assert.equal((await paper.submit(async () => respond(1, alternate, '4+4', '8'), pair)).medal, false);
  answer.strokes[0][0][0]++;
  await paper.save(pair);
  assert.equal((await paper.submit(async () => respond(1, alternate, '3+5', '8'), pair)).medal, true);
  assert.equal((await paper.status()).medal, true);
  const bad = structuredClone(e), last = bad.follow!.entries.at(-1)!;
  assert.ok(last.kind === 'lesson');
  last.frames.at(-1)!.demo = ['两种鱼一共多少条？', '8+12=20（条）', '一共20条。'];
  assert.equal(publicActivity(a, bad), undefined, '示范约定了求差');
  a.fields.at(-1)!.reverse();
  assert.ok(activityProblems(q).length, '不能交换问题与答数');

  const closedSheet = prepare('closed', ['8', '3×4=12', '12'], [product,
    ['一种5条，另一种3条。'], ['5+3=8（条）', '养了8条金鱼。']]).paper;
  assert.equal(hasQuestionPair('closed'), false);
  assert.equal(openFormat('closed'), undefined);
  await closedSheet.save();
  assert.equal((await closedSheet.submit(async ({ prompt }) => {
    assert.doesNotMatch(prompt, /开放题/);
    return seen('8\n4×3=12\n12');
  })).medal, true);
  const single = prepare('open', ['自拟问题', '相应答数'],
    [['金鱼和鲤鱼共有几条？', '8+12=20（条）', '共有20条。']]).paper;
  single.items[0].strokes = encodeOral(repeated);
  await single.save();
  assert.equal((await single.submit(async ({ prompt }) => {
    assert.match(prompt, /只批第1问/);
    assert.doesNotMatch(prompt, /已问过|前两问/);
    return respond(0, repeated, '4×3', '12');
  })).medal, true, '只留开放题时两类动物都允许问');
}

for (const m of [
  { ...gifts.material, questions: [{ kind: 'each', parts: 7, form: 'split' }] },
  { ...gifts.material, questions: [{ kind: 'each', each: 6, form: 'equation' }] },
  { ...gifts.material, questions: [gifts.material.questions[0], gifts.material.questions[0]] },
  { ...strips.material, questions: [] },
  { ...strips.material, questions: [{ kind: 'longer', measure: true, form: 'split' }] },
  { ...pond.material, questions: pond.material.questions!.slice().reverse() },
]) assert.equal(practiceMaterial.safeParse(m).success, false);

try {
  await withBookActivities(plans, async () => {
    await packages();
    await compare();
    await animals();
  });
} finally {
  await rm(root, { recursive: true, force: true });
}
