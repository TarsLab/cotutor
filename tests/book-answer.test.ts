/** 两节课并发编辑同一页的同步记录。原笔可分格合并，迟来的操作和旧版判据都不能换取凭据。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import type { AnswerEdit } from '../src/schema/book-answer.ts';
import { withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares, lessonGrades } from '../src/runtime/journal/book-grid-grade.ts';
import { readSheet, resumeAnswerInk, syncBookInk } from '../src/runtime/journal/book-ink.ts';
import { VersionedGradeSchema, type BookInk, type Lesson, type ZonePage } from '../src/schema/index.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { compile, sha256, source, zone } from './_book-teaching-tool.ts';

const program = '({cells:[c]}) => ({verdict: String(c.ink[0][0][0] - 1) === c.keys[0] ? "correct" : "retry"})';
const [a, b] = ['7.选项', '7.边数'];
const point = (x: number, done: boolean): BookInk['ink'] => [[[x + 1, done ? 2 : 1]]];
function pagesFor(target: number) {
  const q = structuredClone(source);
  const record = { kind: 'record', sync: true, codec: { type: 'point', period: 360, from: 0, span: 180, pending: 1, done: 2 } };
  for (const blank of q.activity.parts[1].blanks) {
    Reflect.deleteProperty(blank, 'choices');
    Object.assign(blank, record);
  }
  q.activity.keys = [[String(target)], ['135']];
  q.activity.judges[1] = { id: 'read-point', bytes: Buffer.byteLength(program),
    sha256: createHash('sha256').update(program).digest('hex') };
  return compile(q).content.pages as ZonePage[];
}
const pages = pagesFor(45), changed = pagesFor(46);
const summary = practiceSummary(pages, sha256);
assert.deepEqual(practiceSummary(changed, sha256), summary);
assert.doesNotMatch(JSON.stringify(summary), /"keys"|"judges"|read-point|"teacher"/);
const root = await mkdtemp(join(tmpdir(), 'cotutor-answer-'));
try {
  await withBookActivities(summary.activities, async () => {
    const rule = squareRule(pages[0], zone)!;
    const start = lessonInit();
    const open = () => syncBookInk(root, start, lessonStep(start, { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#7', src: '数学.pdf', title: '图形', layout: 'math', pages: [7],
      cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
    } } }));
    const bases = (l: Lesson) => lessonPage(l)!.kid.answerBases!;
    let serial = 0;
    const edit = (l: Lesson, id: string): AnswerEdit => ({
      ...bases(l)[id], version: 1, nonce: String(++serial).padStart(32, '0'),
    });
    const write = (l: Lesson, id: string, strokes: BookInk['ink'], e = edit(l, id)) =>
      syncBookInk(root, l, lessonStep(l, { t: 'cell', id, strokes }), e);
    const grade = async (l: Lesson, ids: string[], versions = bases(l), gradingRule = rule) => {
      const page = lessonPage(l)!;
      assert.ok(page.kind === 'book');
      const items = ids.map(cell => ({ cell, strokes: page.kid.cells![cell] }));
      const subset = Object.fromEntries(ids.map(id => [id, versions[id]]));
      const body = { version: 1, bases: subset, grade: { submissions: items } };
      assert.ok(VersionedGradeSchema.safeParse(body).success);
      assert.ok(!VersionedGradeSchema.safeParse({ ...body, verdict: 'correct' }).success);
      return withSheetPreview(root, () => program, () => gradeSquares(root, page, '本地', async () => { throw Error('操作记录不能走识图'); },
        items, { ...gradingRule, submissionBases: subset }, undefined, undefined, testSheet(gradingRule, items)));
    };
    const before = await open(), second = await open();
    const dot = point(45, false), firstPoint = point(45, true), secondPoint = point(135, true);
    const first = edit(before, a);
    for (const bad of [point(181, true), point(0.5, true), [[[12, 52]]], [...firstPoint, ...firstPoint]] as BookInk['ink'][])
      await assert.rejects(write(before, a, bad));
    await assert.rejects(syncBookInk(root, before, lessonStep(before, { t: 'cell', id: a, strokes: firstPoint })));
    await assert.rejects(write(before, a, dot, edit(second, b)));
    const marked = await write(before, a, dot, first);
    assert.deepEqual(bases(await write(before, a, dot, first)), bases(marked));
    await assert.rejects(write(before, a, firstPoint, first));
    await assert.rejects(write(second, a, secondPoint));
    await assert.rejects(write(second, a, secondPoint, { ...edit(second, a), revision: 1, parent: 'a'.repeat(32) }));
    assert.equal((await grade(marked, [a])).medal, false);
    assert.deepEqual((await open()).pages[0].kid.cells?.[a], dot);
    const resumed = await resumeAnswerInk(root, before);
    assert.deepEqual(bases(resumed), bases(marked));
    assert.deepEqual(lessonPage(resumed)!.kid.cells?.[a], dot);
    assert.equal(lessonPage(before)!.kid.cells?.[a], undefined);
    await write(second, b, firstPoint);
    await write(marked, a, firstPoint);
    const wrong = await grade(await open(), [a, b]);
    assert.deepEqual(wrong.passed, [a]);
    assert.equal(wrong.medal, false);
    const correct = await write(await open(), b, secondPoint);
    assert.equal((await grade(correct, [a, b])).medal, true);
    assert.deepEqual((await lessonGrades(root, changed))[zone].passed, [b]);
    const clear = await write(correct, a, []);
    assert.deepEqual((await lessonGrades(root, pages))[zone].passed, [b]);
    const again = await write(clear, a, firstPoint);
    assert.equal((await grade(again, [a], bases(correct))).verdict, 'pending');
    assert.equal((await grade(again, [a])).medal, true);
    assert.equal((await readSheet(root, sha256, 7)).answerEdits![a].revision, 4);
    assert.equal((await grade(again, [a], bases(again), { ...rule, submissionGeneration: '过期' })).verdict, 'pending');
    const another = structuredClone(pages);
    const activity = another[0].zones[0].teacher!.activity!;
    assert.ok(activity.layout === 'mathLesson');
    activity.judges![1]!.sha256 = 'e'.repeat(64);
    assert.notEqual(squareRule(another[0], zone)!.edition, rule.edition);
    assert.deepEqual((await lessonGrades(root, another))[zone].passed, []);
  }, sha256);
} finally {
  await rm(root, { recursive: true, force: true });
}
