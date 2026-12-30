/**
 * 合成一个有观察问、试做和正式作答的单元。检查公开投影、跟学动作、教师判据和交卷凭据。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { practiceSummary } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares, lessonGrades, squareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { SHEET_MIN_VERSION } from '../src/schema/book-answer.ts';
import type { SquareSubmission, ZonePage } from '../src/schema/index.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { compile, judge, entries, sha256, source, stage, zone } from './_book-teaching-tool.ts';
const pack = compile();
assert.equal(checkGuideRelease(pack), SHEET_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.31'), /低估/);
const sheets = pack.content.pages as ZonePage[];
const summary = practiceSummary(sheets, sha256);
assert.deepEqual(summary.practiceZones, [zone]);
assert.doesNotMatch(JSON.stringify(summary), /"keys"|"answers"|"judges"|shape-check|"teacher"|"demo"|"speech"|"drawings"/);
const changed = structuredClone(source);
changed.activity.keys[0] = ['甲'];
assert.deepEqual(practiceSummary(compile(changed).content.pages as ZonePage[], sha256), summary);
const incomplete = structuredClone(pack.content);
delete incomplete.pages[0].zones[0].explanation!.follow!.entries[1].stage;
assert.throws(() => checkedActivityIndex(incomplete), /编排/);

function reject(change: (q: typeof source, row: typeof entries[number]) => void) {
  const q = structuredClone(source), s = structuredClone(stage);
  change(q, s.questions[0].entries[1]);
  assert.throws(() => compile(q, s));
}
reject(q => { Object.assign(q.explanation.follow, { drawings: {} }); });
reject(q => { Object.assign(q.activity, { answerChecks: [] }); });
reject(q => { q.explanation.follow.entries.pop(); });
reject(q => { q.activity.parts[1].tool.ref!.modes = ['guide']; });
reject(q => { q.activity.parts[2].tool.ref!.modes = ['guide', 'paper']; });
reject(q => { q.activity.parts[1].blanks[1].kind = 'unknown'; });
reject(q => { q.activity.keys[0] = ['丙']; });
reject(q => { q.activity.fields[1].reverse(); });
reject(q => { q.explanation.follow.entries[1].frames[1].phase = 'submitted'; });
reject(q => { q.explanation.follow.entries[1].frames[0].demo = ['过早揭晓']; });
reject((_, e) => { e.picture.tool.ref!.params.span++; });
reject((_, e) => { e.beats[1].step = 0; });
reject((_, e) => { e.beats[1].action!.from[0] = 801; });
reject((_, e) => { delete e.beats[1].action; });
reject((_, e) => { e.beats[1].revealed = ['7.选项']; });
reject((_, e) => { e.beats[2].revealed = ['7.别题']; });

await withBookActivities(summary.activities, async () => {
  const parts = pageParts(zone), { key, start, cells } = parts[1];
  assert.deepEqual(parts.map(p => p.cells), [[], ['7.选项', '7.边数'], []]);
  const follow = sheets[0].zones[0].explanation!.follow;
  assert.deepEqual(followFrames(zone, 0, follow)[0].picture, entries[0].picture);
  const frames = followFrames(zone, start, follow);
  assert.deepEqual(frames[1].picture, entries[1].picture);
  assert.deepEqual(frames[1].action, entries[1].beats[1].action);
  const pos = { base: '图形', revision: '0'.repeat(16), key };
  const item: SquareSubmission = { cell: cells[0], strokes: [[[2, 0]]] };
  assert.match(squareContext({ ...pos, square: { cell: item.cell, phase: 'write' } }, sheets, { [item.cell]: item.strokes })!.where, /孩子选的是「乙」/);
  const rule = squareRule(sheets[0], zone)!;
  const book = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#7', src: '数学.pdf', title: '图形', layout: 'math', pages: [7],
    cut: 0, pick: false, notebook: { source: sha256, tops: [0] },
  } } }));
  assert.ok(book?.kind === 'book');
  const root = await mkdtemp(join(tmpdir(), 'cotutor-instrument-'));
  try {
    const items: SquareSubmission[] = [item, { cell: cells[1], strokes: [[[100, 10], [10, 250]]] }];
    await updateSheet(root, sha256, 7, s => { for (const it of items) s.cells[it.cell] = it.strokes; return true; });
    const graded = await withSheetPreview(root, (book, id) => book === sha256 && id === 'shape-check' ? judge : undefined,
      () => gradeSquares(root, book, '模拟', async ({ prompt }) => {
        assert.match(prompt, /边的条数/);
        assert.doesNotMatch(prompt, /选择图形/);
        return { ok: true, text: '4', ms: 1 };
      }, items, rule, undefined, undefined, testSheet(rule, items)));
    assert.equal(graded.medal, true);
    assert.equal((await lessonGrades(root, sheets))[zone].medal, true);
    await updateSheet(root, sha256, 7, s => { s.cells[item.cell] = [[[1, 0]]]; return true; });
    assert.deepEqual((await lessonGrades(root, sheets))[zone].passed, [cells[1]]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, sha256);
console.log('随书教具和观察问、揭晓、作答和批改通过');
