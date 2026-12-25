/**
 * 分段练习改小问数和顺序。自拟问题必须独立交卷，连续单位只在最后一步合读。
 * 模拟识图分别检查抄写顺序、开放题原题和改笔后的订正格。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { gradeComment, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { answerKind } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { followProblems } from '../src/schema/book-follow.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { unitIllustration } from '../src/schema/book-length-steps.ts';
import { practiceMaterial } from '../src/schema/book-practice-source.ts';
import { practiceLayoutSteps } from '../src/schema/book-practice-steps.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { encodeOral, pageParts } from '../src/schema/book-squares.ts';
import { drawingFollow } from './_book-layout.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';
import { life, story } from './_book-practice-sections.ts';

const units = ['厘米', '米', '厘米', '米', '厘米', '厘米'] as const;
const root = await mkdtemp(join(tmpdir(), 'book-sections-'));
const seen = (text: string) => ({ ok: true as const, ms: 1, text });

function practice(p: typeof life | typeof story, expected: string[], demos: string[][]) {
  const zone = p.task, ids = p.groups.flat();
  const lesson = mathLesson(zone, p, printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] })));
  const q = lesson.zones[0], a = q.teacher!.activity!, e = q.explanation!;
  const visible = structuredClone(a);
  assert.ok(a.layout === 'practice');
  if (a.task === 'lengthUnits') a.measureUnits = [...units];
  e.follow = drawingFollow(zone, e.methods[0].steps.map(s => s.hit!), demos);
  assert.deepEqual(followProblems(zone, e), []);
  assert.deepEqual(GuideActivitySchema.parse(a), a);
  assert.deepEqual(activityProblems(q), []);
  assert.deepEqual(publicActivity(a, e), visible);
  const rule = squareRule(lesson, zone);
  assert.ok(rule?.edition);
  assert.deepEqual([...rule.answers.values()], expected);
  const paper = mathPaper(root, rule);
  assert.deepEqual(pageParts(zone).map(part => part.cells), p.fields.map(row => row.map(i => paper.ids[i])));
  return { q, a, e, paper };
}

async function problems() {
  const { q, a, paper } = practice(life, ['19', '6', '4', '30', '14', '自拟乘除问题', '相应答数'],
    [['18÷3=6'], ['20÷5=4'], ['3×5+4=19'], ['2×7=14'], ['5×6=30'],
      ['每束有4朵花，一共3束。', '4×3=12（朵）', '一共有12朵花。']]);
  const frames = (i: number) => practiceLayoutSteps(life, i).frames.map(f => f.counts);
  assert.deepEqual(frames(0), [6, undefined]);
  assert.deepEqual(frames(1), [undefined, 4, undefined]);
  assert.deepEqual(frames(3), [7, undefined]);
  assert.deepEqual(frames(4), [5, 6, undefined]);
  const pair = paper.items.slice(-2);
  assert.equal(answerKind(life.task, pair[0].cell), 'question');
  assert.equal(answerKind(life.task, pair[1].cell), 'digits');
  const question = '每盒有3支笔，买了5盒，一共有多少支笔？';
  pair[0].strokes = encodeOral(question);
  assert.equal(answerSheet(paper.rule, [pair[0]], paper.paper), undefined);
  await paper.save();
  let asked = false;
  const result = await paper.submit(async ({ prompt }) => {
    if (!prompt.includes('开放题')) {
      assert.match(prompt, /3×5\+4.*18÷3.*20÷5.*5×6.*2×7/s);
      assert.doesNotMatch(prompt, /undefined/);
      return seen('19\n6\n4\n30\n12');
    }
    asked = true;
    assert.ok(prompt.includes(life.material.instructions.at(-1)!));
    assert.doesNotMatch(prompt, /第4问|第[四4]组|计算乘法/);
    return seen(JSON.stringify({ rows: [{ index: 2, question, expression: '3×5', written: '15', unit: '支', verdict: 'correct' }] }));
  });
  assert.ok(asked);
  assert.deepEqual(result.corrections, [paper.ids[4]]);
  assert.deepEqual(result.openAnswers?.[pair[1].cell], { unit: '支', value: '15' });
  const fix = paper.items[4];
  fix.strokes[0][0][0] += 20;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('14'), [fix])).medal, true);
  assert.equal((await paper.status()).medal, true);
  a.fields.at(-1)!.reverse();
  assert.ok(activityProblems(q).length, '问题和答案不能交换');
  a.fields.at(-1)!.reverse();
  [a.fields[0], a.fields[4]] = [a.fields[4], a.fields[0]];
  assert.ok(activityProblems(q).length, '算式不能跨段换位');
}

async function blanks() {
  const { q, a, e, paper } = practice(story, ['厘米', '厘米', '米', '厘米', '米', '厘米'],
    [['一步长40厘米'], ['小宁身高1米'], ['小宁身高1米28厘米'], ['小树高2米'], ['手掌宽8厘米'], ['花盆高25厘米']]);
  assert.equal(unitIllustration(story.material, 0).icon, 'step');
  assert.equal(unitIllustration(story.material, 2).action.gesture, 'tap');
  assert.equal(unitIllustration(story.material, 3).icon, 'pole');
  assert.equal(publicActivity({ ...a, measureUnits: units.slice(1) }, e), undefined);
  const old = structuredClone(e), height = old.follow!.entries[2];
  assert.ok(height.kind === 'lesson');
  height.frames.at(-1)!.demo = ['小宁身高28厘米'];
  assert.equal(publicActivity(a, old), undefined);
  await paper.save();
  const result = await paper.submit(async ({ prompt }) => {
    assert.match(prompt, /花盆高 25.*身高还多 28.*身高 1.*一步长 40.*小树高 2.*手掌宽 8/s);
    return seen('厘米\n米\n米\n厘米\n米\n厘米');
  });
  assert.deepEqual(result.corrections, [paper.ids[1]]);
  assert.match(gradeComment(paper.rule, result, paper.items)!, /身高还多/);
  const fix = paper.items[1];
  fix.strokes[0][0][0] += 20;
  await paper.save([fix]);
  assert.equal((await paper.submit(async () => seen('厘米'), [fix])).medal, true);
  a.groups = [a.groups.flat()];
  assert.ok(activityProblems(q).length);
}

for (const bad of [
  { ...life.material, instructions: ['只做计算。'] },
  { ...life.material, models: ['each', 'parts'] },
  { ...life.material, models: ['countRows', 'each', 'chain', 'rows', 'countRows'] },
  { ...life.material, expressions: ['1×9', '24÷6'], models: undefined },
  { ...life.material, expressions: ['12÷5', '3×4'], models: undefined },
  { ...story.material, words: { ...story.material.words, icons: ['step', 'palm', 'pole', 'child', 'line'] } },
  { ...story.material, words: { ...story.material.words, lines: ['身高___，手掌宽_。'] } },
  { ...story.material, scenes: story.material.scenes.slice(1) },
]) assert.equal(practiceMaterial.safeParse(bad).success, false);
try {
  await withBookActivities({ factsLife: life, lengthUnits: story }, async () => {
    await problems();
    await blanks();
  });
} finally {
  await rm(root, { recursive: true, force: true });
}

// 同一套上限只数原笔。首尾观察不消耗手写格，自拟问答占两格。
function boundaries() {
  function rows(n: number, width = 9) {
    const ids = Array.from({ length: n }, (_, i) => '格' + i);
    return Array.from({ length: Math.ceil(n / width) }, (_, i) => ids.slice(i * width, (i + 1) * width));
  }
  const fields = (n: number) => Array.from({ length: n }, (_, i) => [n - i - 1]);
  const stages = (n: number) => Array.from({ length: n }, (_, i) => i);
  for (const n of [1, 48]) {
    const starts = stages(n + 2);
    const plan = {
      page: 143, kind: 'problem' as const, method: '估计', layout: 'lengthLesson' as const, task: 'units' as const,
      heading: '填单位。', badge: '五', groups: rows(n), starts, fields: [[], ...fields(n), []], sequence: starts,
      material: { examples: Array.from({ length: n }, (_, i) => ({
        icon: '课桌' as const, width: 210, height: 140, vertical: false, label: '课桌长' + (50 + i),
      })) },
    };
    const q = mathLesson('单位练习', plan, plan.groups.flat().map(at => ({ at, text: '厘米' }))).zones[0];
    const a = q.teacher!.activity!;
    assert.ok(a.layout === 'lengthLesson');
    a.distanceKey = Array(n).fill('厘米');
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), []);
    if (n === 48) {
      assert.equal(GuideActivitySchema.safeParse({ ...a, groups: rows(n, 10) }).success, false);
      assert.equal(GuideActivitySchema.safeParse({ ...a, material: { examples: [...plan.material.examples, plan.material.examples[0]] } }).success, false);
    }
  }
  const expressions = Array<string>(46).fill('5×6');
  const { models, ...m } = life.material;
  const material = { ...m, expressions, instructions: [...rows(46).map(() => '算一算。'), '自己编一道题。'] };
  const q = mathLesson('分段计算', { ...life, material, groups: [...rows(46), ['问', '答']],
    fields: [...stages(46).map(i => [i]), [46, 47]], sequence: stages(47), starts: stages(47) }, []).zones[0];
  assert.deepEqual(activityProblems(q), []);
  assert.equal(practiceMaterial.safeParse({ ...material, expressions: [...expressions, '2×3'] }).success, false);
  const a = q.teacher!.activity!;
  assert.ok(a.layout === 'practice' && a.material && 'instructions' in a.material);
  a.material.instructions.shift();
  assert.ok(activityProblems(q).length);
}
boundaries();
