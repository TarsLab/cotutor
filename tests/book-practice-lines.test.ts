/**
 * 另编综合练习从题稿走到家庭端。用手算结果核对原笔格序，防止跟学和批改一起读错行。
 * 连线重交不再发图，量长示范可以引用前面任意一条线段。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { gradeComment, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import type { PracticePlan } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { followFrames, followProblems } from '../src/schema/book-follow.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { matchPaper, measureReference, printedMatch, segmentRows } from '../src/schema/book-practice-lines.ts';
import { practiceMaterial } from '../src/schema/book-practice-source.ts';
import { matchRoute, mixedAt, practiceLayoutSteps, symbolAt } from '../src/schema/book-practice-steps.ts';
import { decodeMatch, encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { drawingFollow, stageTestFollow } from './_book-layout.ts';
import { mathLesson, mathPaper, noLook } from './_book-math-paper.ts';
import { circles, lengths, links, sums } from './_book-practice-lines.ts';

const m = links.material, positions = m.links;
for (const bad of [
  { ...m, rhymes: [...m.rhymes.slice(1), m.rhymes[2]] },
  { ...m, rhymes: ['二五一十', ...m.rhymes.slice(0, -1)] },
  { ...m, links: { ...positions, y: positions.y.slice(1) } },
  { ...m, links: { ...positions, columns: [[20, 15, 30], [42]] } },
  { ...m, links: { ...positions, columns: [[20, 25], [42]] } },
  { ...circles.material, options: { ...circles.material.options, comparisons: ['<', '>'] } },
  { ...circles.material, pairs: [['3', '1=3']] },
  { expressions: ['2×3-7'] },
  { ...lengths.material, segments: [1, 11, 4] },
  { ...lengths.material, guides: lengths.material.guides.slice(1) },
  { ...lengths.material, guides: lengths.material.guides.map((g, i) => i === 1 ? { ...g, reference: 1 } : g) },
]) assert.equal(practiceMaterial.safeParse(bad).success, false, JSON.stringify(bad));

assert.deepEqual(printedMatch(m, 3, 5), { x1: 880, y1: 515, x2: 680, y2: 620 });
assert.deepEqual(printedMatch(m, 0, 6), { x1: 170, y1: 160, x2: 320, y2: 717.5 });
assert.equal(decodeMatch(encodeMatch(6, 7), 7), 6);
assert.equal(decodeMatch(encodeMatch(7, 8), 7), -1);
assert.deepEqual(encodeMatch(7, 7), []);
for (const [left, right, choices] of [[3, 1, 7], [0, 4, 3], [1, 0, 1], [6, 5, 4], [10, 10, 7]]) {
  const col = (n: number) => Array.from({ length: n }, (_, i) => (i + 1) * 80);
  const layout: typeof m = {
    expressions: Array<string>(left + right).fill('12÷3'), rhymes: m.rhymes.slice(-choices),
    links: { ...positions, columns: [col(left), col(right)], y: col(choices) },
  };
  assert.ok(practiceMaterial.safeParse(layout).success);
  const sheet = matchPaper(layout);
  assert.equal(sheet.rows, Math.max(left, right, choices));
  for (let i = 0; i < left + right + choices; i++) {
    const { left: x, width, top } = sheet.style(i);
    assert.equal(sheet.hit((parseFloat(x) + parseFloat(width) / 2) / 100, parseFloat(top) / 100), i);
    if (i >= left + right) continue;
    const route = matchRoute(i, layout);
    assert.equal(route.left, i < left);
    assert.equal(route.row, choices - 1);
    const target = left + right + route.row;
    const [u, v] = sheet.point(target, i);
    assert.equal(sheet.hit(u / 1000, v / 1000), target);
  }
}

assert.deepEqual(m.expressions.map((_, i) => matchRoute(i, m).row), [6, 5, 2, 5]);
assert.equal(symbolAt(0, circles.material).source, 284);
assert.equal(symbolAt(1, circles.material).source, 570);
assert.deepEqual(mixedAt(0, sums.material).jumps.map(j => j.n), [32, 30, 24]);
assert.equal(measureReference(lengths.material, 2), 10);
for (let n = 1; n <= 6; n++) {
  const { rows, top, nearest } = segmentRows(n);
  assert.equal(nearest(top(-1)), -1);
  rows.forEach((y, i) => assert.equal(nearest(y), i));
}

const examples = {
  matchFacts: ['12÷3=4', '6×4=24', '2×6=12', '24÷6=4'],
  symbols: ['12÷6=2', '5×3>13', '6×3=18', '20÷4<6', '2×4=8'],
  mixed: ['6×7-18=24', '3×6+5=23', '5×4-20=0', '3×8+16=40', '5×1+9=14', '6×4-2=22', '5×8+1=41'],
  measure: ['甲线段长1厘米', '乙线段长10厘米', '丙线段长6厘米'],
};
const root = await mkdtemp(join(tmpdir(), 'book-lines-'));
const seen = (text: string) => ({ ok: true as const, ms: 1, text });
async function exercise(p: Extract<PracticePlan, { task: keyof typeof examples }>, expected: string[], promptPattern: RegExp, wrong: number, hint?: RegExp) {
  const id = '另编' + p.task;
  await withBookActivities({ [id]: p }, async () => {
    const ids = p.groups.flat(), writes = printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] }));
    const lesson = mathLesson(id, p, writes), q = lesson.zones[0], a = q.teacher!.activity!;
    const script = q.explanation!, demos = examples[p.task];
    script.follow = stageTestFollow(id, drawingFollow(id, script.methods[0].steps.map(step => step.hit!), demos.map(s => [s])));
    assert.deepEqual(followProblems(id, script), []);
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), []);
    assert.deepEqual(publicActivity(a, q.explanation!), a);
    for (const i of p.sequence) {
      const frames = followFrames(id, p.starts[i], script.follow);
      assert.equal(frames.length, practiceLayoutSteps(p, i).frames.length);
      assert.deepEqual(frames.at(-1)!.demo, [demos[i]]);
    }
    const rule = squareRule(lesson, id);
    assert.ok(rule?.edition);
    assert.deepEqual([...rule.answers.values()], expected);
    const paper = mathPaper(root, rule);
    assert.deepEqual(pageParts(id).map(part => part.cells), p.fields.map(row => row.map(j => paper.ids[j])));
    const match = p.task === 'matchFacts';
    if (match) {
      for (const [i, row] of p.groups.entries()) {
        const slot = ids.indexOf(row[1]);
        paper.items[slot].strokes = encodeMatch(slot === wrong ? 0 : Number(expected[slot]), p.material.rhymes.length);
        assert.equal(paper.paper.fields[i].cell, paper.ids[slot - 1]);
      }
    }
    const notes = (i: number) => {
      const { key, cells: [cell] } = pageParts(id)[i];
      const pos = { base: '模拟', key, revision: '0'.repeat(16), square: { cell, phase: 'write' as const } };
      return squareContext(pos, [lesson], Object.fromEntries(paper.items.map(s => [s.cell, s.strokes])))!.where;
    };
    if (match) assert.match(notes(1), /6×4连到四六二十四.*2×6连到二六十二.*24÷6连到四六二十四/);
    if (p.task === 'measure') assert.match(notes(2), /当前量丙这条线段/);
    await paper.save();
    const result = await paper.submit(async ({ prompt }) => {
      assert.match(prompt, promptPattern);
      const rows = match ? expected.filter((_, i) => !(i % 2)) : expected.slice();
      if (!match) rows[wrong] = p.task === 'symbols' ? '×' : '8';
      return seen(rows.join('\n'));
    });
    assert.deepEqual(result.corrections, [paper.ids[wrong]], JSON.stringify(result));
    if (hint) assert.match(gradeComment(rule, result, paper.items)!, hint);
    const retry = paper.items[wrong];
    if (match) retry.strokes = encodeMatch(Number(expected[wrong]), p.material.rhymes.length);
    else retry.strokes[0][0][0] += 40;
    if (match) assert.match(notes(0), /12÷3连到三四十二/);
    await paper.save([retry]);
    assert.equal((await paper.submit(match ? noLook : async () => seen(expected[wrong]), [retry])).medal, true);
    assert.equal((await paper.status()).medal, true);
    const bad = structuredClone(q);
    const fields = bad.teacher!.activity!.fields;
    if (match) fields[0].reverse();
    else fields[0] = fields[1];
    assert.ok(activityProblems(bad).length);
  });
}

try {
  await exercise(links, '24 5 4 5 4 6 12 2'.split(' '), /右列第1行24÷6.*左列第1行12÷3.*左列第3行2×6/s, 5, /左边第一道的连线/);
  await exercise(circles, [...'＜＝÷＞×'], /20÷4○6.*2×4○8.*12○6=2/s, 2, /第二行第二个圈/);
  await exercise(sums, '14 24 0 22 23 41 40'.split(' '), /5×1\+9等号后.*6×7-18等号后/s, 3);
  await exercise(lengths, ['10', '6', '1'], /乙线段.*丙线段.*甲线段/s, 1, /丙这条线段/);
} finally {
  await rm(root, { recursive: true, force: true });
}
