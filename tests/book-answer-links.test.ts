/**
 * 合成配对与斜尺混排卷。点号、先后和拖动方向可以不同，判题只看无向边集。
 * 试做、原笔、编辑版本和教师核对表分开，不能靠讲解参数或题号推断正确配对。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { AnswerSchema, LINKS_MIN_VERSION, packAnswerMinimum, type AnswerEdit, type LinksSlot } from '../src/schema/book-answer.ts';
import { edgeKey, linkInk, readMatch, type Edge } from '../src/schema/legacy-math/network.ts';
import { rayInk } from '../src/schema/legacy-math/protractor.ts';
import type { BookInk, Lesson, ZonePage } from '../src/schema/index.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { answerInkState, answerScopes } from '../src/runtime/journal/book-answer.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { readSheet, resumeAnswerInk, syncBookInk, updateSheet } from '../src/runtime/journal/book-ink.ts';
import { gradeSquares, lessonGrades } from '../src/runtime/journal/book-grid-grade.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const [a, b] = ['7.配对', '7.边'];
const dots = ['甲', '乙', '丙', '丁'].map((name, i) => ({ name, x: 210 + 360 * (i % 2), y: i < 2 ? 80 : 250 }));
const graph = { label: '配成两组', dots, split: 2 };
const slot: LinksSlot = { name: 'group', codec: 'links@1', ...graph };
const view = { kind: 'links', bind: ['group'] };
const answer = { version: 1, slots: [slot], views: [view] };
function sample(edges: Edge[] = [[4, 1], [2, 3]]) {
  const q = structuredClone(source), s = structuredClone(stage);
  const check = { op: 'edgeSet', bind: ['group'], edges };
  const checks = [null, { version: 1, rules: [check] }, { version: 1, rules: [{ op: 'rayDirection', bind: ['side'], direction: 25 }] }];
  Object.assign(q.activity, { answerChecks: checks, groups: [['配对'], ['边']], fields: [[], [0], [1]] });
  Reflect.deleteProperty(q.activity, 'keys');
  const blank = structuredClone({ kind: 'links', rule: 'match', unique: true, ...graph });
  const ray = { version: 1, slots: [{ name: 'side', codec: 'ray@2', start: 305, label: '新边' }],
    views: [{ kind: 'ray', bind: ['side'], clockwise: false }] };
  for (const i of [1, 2]) {
    const tool = { kind: 'instrument', ref: { id: 'demo-pair', api: 2, slot: 'main', modes: i === 1 ? ['guide', 'paper'] : ['guide'],
      stateVersion: 1, params: {} } };
    Object.assign(q.activity.parts[i], { tool, blanks: [i === 1 ? blank : { kind: 'ray', label: '新边', start: 305 }],
      answer: structuredClone(i === 1 ? answer : ray) });
    const row = s.questions[0].entries[i];
    Object.assign(row.picture, { tool });
    row.beats[2].revealed = [i === 1 ? a : b];
  }
  return { q, s, blank, check };
}
function packOf({ q, s }: ReturnType<typeof sample>) { return compile(q, s); }
const replaceThird = (dot: typeof dots[number]) => dots.map((value, i) => i === 2 ? dot : value);
for (const patch of [{ codec: 'links@2' }, { split: 1 }, { split: 3 }, { dots: dots.slice(1) },
  { dots: replaceThird({ ...dots[2], name: '甲' }) }, { dots: replaceThird({ ...dots[0], name: '戊' }) },
  { dots: replaceThird({ ...dots[2], x: -1 }) }, { edges: [[1, 3]] }])
  assert.ok(!AnswerSchema.safeParse({ ...answer, slots: [{ ...slot, ...patch }] }).success);
for (const other of [{ ...view, kind: 'ray', clockwise: true }, { ...view, bind: ['side'] }, { ...view, solution: true }])
  assert.ok(!AnswerSchema.safeParse({ ...answer, views: [other] }).success);
function reject(change: (d: ReturnType<typeof sample>) => void) {
  const data = sample();
  change(data);
  assert.throws(() => packOf(data));
}
reject(({ blank }) => { blank.dots.reverse(); });
reject(({ blank }) => { blank.dots[0].x++; });
reject(({ blank }) => { blank.unique = false; });
reject(({ blank }) => { Object.assign(blank, { equalDecimals: true }); });
reject(({ check }) => { check.bind = ['side']; });
reject(({ check }) => { Object.assign(check, { op: 'rayDirection', direction: 35 }); });
reject(({ q }) => { Reflect.deleteProperty(q.activity.parts[1], 'answer'); });
reject(({ q }) => { q.activity.parts[1].tool.ref!.api = 1; });
reject(({ q }) => { Object.assign(q.activity, { printed: ['配对'] }); });
reject(({ q }) => { q.activity.keys = [['AD,BC']]; });
for (const bad of [[], [[1, 4]], [[1, 1], [2, 3]], [[1, 2], [3, 4]], [[1, 4], [4, 1]], [[1, 4], [2, 4]],
  [[1, 4], [1, 3]], [[1, 4], [2, 5]], [[0, 4], [2, 3]], [[1.5, 4], [2, 3]]])
  assert.throws(() => packOf(sample(bad as Edge[])));
const pack = packOf(sample()), old = compile();
assert.equal(checkGuideRelease(pack), LINKS_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.19'), /低估/);
for (const both of [[old, pack], [pack, old]]) assert.equal(packAnswerMinimum(both), LINKS_MIN_VERSION);
const pages = pack.content.pages as ZonePage[], summary = practiceSummary(pages, sha256);
const changed = packOf(sample([[1, 3], [2, 4]])).content.pages as ZonePage[];
assert.deepEqual(practiceSummary(changed, sha256), summary);
assert.doesNotMatch(JSON.stringify(summary), /"answerChecks"|"keys"|"edgeSet"|"edges"|"teacher"/);
const root = await mkdtemp(join(tmpdir(), 'cotutor-pairs-'));
try {
  await withBookActivities(summary.activities, async () => {
    const rule = squareRule(pages[0], zone)!;
    assert.deepEqual([...rule.answers.values()], ['["AD,BC"]', '["逆时针80°"]']);
    const control = answerScopes(sha256, 7).get(a)!;
    const init = lessonInit();
    const open = () => syncBookInk(root, init, lessonStep(init, { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '配对.pdf#7', title: '图形', src: '配对.pdf', layout: 'math', pages: [7],
      cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
    } } }));
    const bases = (l: Lesson) => lessonPage(l)!.kid.answerBases!;
    let serial = 0;
    const edit = (l: Lesson, id: string): AnswerEdit => ({
      ...bases(l)[id], version: 1, nonce: String(++serial).padStart(32, '0'),
    });
    const write = (l: Lesson, id: string, strokes: BookInk['ink'], e = edit(l, id)) =>
      syncBookInk(root, l, lessonStep(l, { t: 'cell', id, strokes }), e);
    const grade = (l: Lesson, ids: string[], versions = bases(l)) => {
      const page = lessonPage(l)!;
      assert.ok(page.kind === 'book');
      const items = ids.map(cell => ({ cell, strokes: page.kid.cells![cell] }));
      const subset = Object.fromEntries(ids.map(id => [id, versions[id]]));
      return gradeSquares(root, page, '本地', async () => assert.fail('不应识图'),
        items, { ...rule, submissionBases: subset }, undefined, undefined, testSheet(rule, items));
    };
    const initial = await open(), other = await open();
    assert.deepEqual(Object.keys(bases(initial)[a]).sort(), ['revision', 'scope']);
    const partial = linkInk([[3, 0]]), wrong = linkInk([[2, 0], [1, 3]]), right = linkInk([[2, 1], [0, 3]]);
    assert.equal(answerInkState(control, []), 'empty');
    assert.equal(answerInkState(control, partial), 'partial');
    assert.equal(answerInkState(control, right), 'complete');
    for (const bad of [rayInk(25, true), [[[1, 4]]], [[[1, 4], [4, 0]]], [[[1, 4], [4, 4], [2, 4]]],
      ...[[[0, 2], [2, 0]], [[0, 3], [1, 3]], [[0, 3], [0, 2]], [[0, 1]], [[0, 4]], [[0, 0]], [[0, 2.5]]]
        .map(edges => linkInk(edges as Edge[]))] as BookInk['ink'][]) {
      assert.equal(answerInkState(control, bad), undefined);
      await assert.rejects(write(initial, a, bad));
    }
    await assert.rejects(write(initial, a, right, edit(other, b)));
    const firstEdit = edit(initial, a);
    const marked = await write(initial, a, partial, firstEdit);
    assert.deepEqual(bases(await write(initial, a, partial, firstEdit)), bases(marked));
    await assert.rejects(write(other, a, wrong));
    assert.equal((await grade(marked, [a])).verdict, 'pending');
    assert.deepEqual(lessonPage(await resumeAnswerInk(root, initial))!.kid.cells?.[a], partial);
    await write(other, b, rayInk(25, true));
    const attempt = await write(await open(), a, wrong);
    assert.deepEqual((await grade(attempt, [a, b])).passed, [b]);
    const ok = await write(attempt, a, right);
    assert.equal((await grade(ok, [a])).medal, true);
    assert.deepEqual((await lessonGrades(root, changed))[zone].passed, [b]);
    const clear = await write(ok, a, []);
    assert.deepEqual((await lessonGrades(root, pages))[zone].passed, [b]);
    const redone = await write(clear, a, right);
    assert.equal((await grade(redone, [a], bases(ok))).verdict, 'pending');
    assert.equal((await grade(redone, [a])).medal, true);
    // 覆盖旧稿笔迹的两种拖动方向和任意配对顺序，不改动原笔。
    for (const x of [[0, 3], [3, 0]] as Edge[]) for (const y of [[1, 2], [2, 1]] as Edge[]) {
      for (const pairs of [[x, y], [y, x]]) {
        const ink = linkInk(pairs);
        assert.equal(edgeKey(readMatch(slot, ink)!), 'AD,BC');
        await updateSheet(root, sha256, 7, sheet => {
          delete sheet.answerEdits;
          delete sheet.accepted;
          sheet.cells[a] = ink;
          return true;
        });
        assert.deepEqual((await grade(await open(), [a])).passed, [a]);
        assert.deepEqual((await readSheet(root, sha256, 7)).cells[a], ink);
      }
    }
  }, sha256);
} finally {
  await rm(root, { recursive: true, force: true });
}
