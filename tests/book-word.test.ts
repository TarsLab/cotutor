/**
 * 四种两问应用题都从主线和细分触点跟学。交卷时用模拟识图核对等价写法、错式、
 * 漏答和补交，尤其区分第一问的得数、第二问使用的量和两问各自的单位。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { gradeComment, gradingRows } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { checkWord, wordAnswers } from '../src/runtime/journal/book-word-grade.ts';
import { answerKind, wordPlan } from '../src/schema/book-activity.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { lessonFrames, revealedAnswers } from '../src/schema/book-lesson-steps.ts';
import { pageParts, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { penRow, trayRow, wordLayoutSteps, wordX } from '../src/schema/book-word-steps.ts';
import { legacyVariant } from './_book-layout.ts';
import type { HandInPaper, SquareSubmission } from '../src/schema/index.ts';

const examples = {
  '84-1': ['6×4=24', '24÷8=3', '24', '3'],
  '85-2': ['36÷6=6', '36÷4=9', '6', '9'],
  '85-3': ['27÷9=3', '3+3=6', '3', '6'],
  '85-4': ['63÷9=7', '8×7=56', '7', '56'],
};
const row = (zone: string, ...raw: (string | undefined)[]) => checkWord(wordPlan(zone)!, ['a', 'b', 'c', 'd'], raw);
for (const formula of ['24÷8', '(4×6)÷8', '6×4÷8', '(6+6+6+6)÷8', '6÷(8÷4)', '6÷2'])
  assert.equal(row('84-1', '4x6=24支', formula + '=3（支）', '24', '3').verdict, 'correct', formula);
assert.equal(row('84-1', '6+6+6+6=24', '24/8=3', '24', '3').verdict, 'correct');
assert.equal(row('84-1', '12+12=24', '6÷2=3', '24', '3').verdict, 'correct');
assert.equal(row('85-2', '36÷6=6条', '36÷4=9个', '6', '9').verdict, 'correct');
assert.equal(row('85-3', '27÷9=3元', '27÷9+3=3+3=6（元）', '3', '6').verdict, 'correct');
for (const formula of ['8×7', '8×(63÷9)', '63÷9×8', '8+8+8+8+8+8+8', '63−7', '63-63÷9', '63-7×(9-8)'])
  assert.equal(row('85-4', '63÷9=7（个）', formula + '=56盆', '7', '56').verdict, 'correct', formula);
assert.deepEqual(row('85-4', '63÷9=7', '60-4=56', '7', '56'), { verdict: 'equation', corrections: ['b'] });
assert.deepEqual(row('84-1', '4×6=25', '24÷8=3', '25', '3'), { verdict: 'calculation', corrections: ['a', 'c'] });
assert.deepEqual(row('85-2', '36÷6=6个', '36÷4=9条', '6', '9'), { verdict: 'unit', corrections: ['a', 'b'] });
assert.deepEqual(row('85-3', '27÷9=3', '3+3=6', '3', '5'), { verdict: 'answer', corrections: ['d'] });
assert.deepEqual(row('85-3', '3', '6', '3', '6'), { verdict: 'equation', corrections: ['a', 'b'] });
assert.deepEqual(row('84-1', undefined, '?', undefined, undefined), { verdict: 'unclear', corrections: ['b'] });

// 改动题目中的量，演示和批改应随之改变。
const other = { ...wordPlan('85-4')!, numbers: [35, 7, 5] as [number, number, number] };
assert.deepEqual(legacyVariant(other, other.sequence[1]).at(-1)!.demo, ['35 ÷ 7 = 5（个）', '5 × 5 = 25（盆）', '答：要摆 5 个图案，最后用了 25 盆。']);
assert.equal(checkWord(other, ['a', 'b', 'c', 'd'], ['35÷7=5', '35-10=25', '5', '25']).verdict, 'correct');

// 铅笔总数和人数换了，第二问只需两轮。新稿与反查入口使用相同数量和手势。
const pencils = wordPlan('84-1')!;
const share = { ...pencils, numbers: [4, 3, 6] as [number, number, number] };
const split: LessonEntry = {
  kind: 'lesson', hit: '分给六个人', title: '平均分这 12 支铅笔',
  frames: [
    { phase: 'move', gesture: 'drag', caption: '先分 6 支', speech: '每人先拿一支。', ms: 0 },
    { phase: 'move', gesture: 'drag', caption: '再分 6 支', speech: '剩下六支，再分一轮。', ms: 0 },
    { phase: 'fill', caption: '分了两轮', speech: '六个人，每人两支。', ms: 1650,
      demo: ['4 × 3 = 12（支）', '12 ÷ 6 = 2（支）', '答：每人分到 2 支铅笔。'] },
  ],
};
const divided = renderLayout(wordLayoutSteps(share, share.sequence[1]), split);
const x = wordX(6, 3);
assert.deepEqual(divided.slice(0, 2).map(f => f.action), [0, 1].map(i =>
  ({ gesture: 'drag', from: [x, penRow(2, i)], to: [x, trayRow(2, i)] })));
assert.deepEqual(divided.at(-1)!.demo, split.frames[2].demo);
assert.deepEqual(divided, renderLayout(wordLayoutSteps(share, 2), split));
assert.deepEqual(renderLayout(wordLayoutSteps(pencils, pencils.sequence[1]), split), []);
assert.deepEqual(legacyVariant(share, share.sequence[1]).at(-1)!.demo,
  ['4 × 3 = 12（支）', '12 ÷ 6 = 2（支）', '答：一共有 12 支，每人分到 2 支。']);

const image = 'data:image/jpeg;base64,' + createCanvas(800, 900).toBuffer('image/jpeg', 80).toString('base64');
const root = await mkdtemp(join(tmpdir(), 'book-word-'));
try {
  for (const [zone, expected] of Object.entries(examples)) {
    const plan = wordPlan(zone)!;
    const parts = pageParts(zone);
    const [first, second] = plan.sequence.map(i => parts[i]);
    assert.equal(nextGuideStart(zone, first.start), second.start);
    assert.equal(nextGuideStart(zone, second.start), undefined);
    const ids = gradingRows(zone).flat();
    assert.deepEqual(ids.map(id => answerKind(zone, id)), ['equation', 'equation', 'digits', 'digits']);
    const rule = { zone, answers: wordAnswers(plan, [])! };
    assert.deepEqual([...rule.answers.values()], expected);
    for (const part of parts) {
      const frames = lessonFrames(zone, part.start);
      const final = frames.at(-1)!;
      const last = part.cells.includes(ids[1]);
      assert.equal(nextGuideStart(zone, part.start), last ? undefined : second.start);
      assert.deepEqual(pageCues(zone, part.start), [...new Set(frames.flatMap(f => [f.speech, ...f.counts ?? []]))]);
      assert.ok(frames.length >= 3);
      for (const { action } of frames.slice(0, -1)) {
        assert.ok(action);
        const points = action.gesture === 'tap' ? [action.from] : [action.from, action.to];
        for (const [x, y] of points) assert.ok(x > 0 && x < 800 && y > 0 && y < 340);
      }
      assert.deepEqual(revealedAnswers(part, 0), last && plan.model !== 'caps' ? [ids[2]] : []);
      assert.deepEqual(revealedAnswers(part, final.step), last ? ids : first.cells);
      assert.deepEqual(final.demo!.slice(0, -1).map(s => s.split('（')[0].replaceAll(' ', '')), expected.slice(0, last ? 2 : 1));
      assert.match(final.demo!.at(-1)!, /^答：.+。$/);
    }

    const n = plan.page;
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#' + n, src: '数学.pdf', title: zone, layout: 'math', pages: [n],
      cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    const entries = ids.map((cell, i): SquareSubmission => ({ cell, strokes: [[[10, 10], [40, i < 2 ? 33 : 110], [115, 10]]] }));
    const fields: HandInPaper['fields'] = ids.map((cell, i) => ({ cell, box: [20, 20 + i * 160, 850, 155 + i * 160] }));
    const submit = async (items: SquareSubmission[], answers: string[]) => {
      await updateSheet(root, SQUARES_SOURCE, n, s => {
        for (const item of items) s.cells[item.cell] = item.strokes;
        return true;
      });
      const paper = answerSheet(rule, items, { image, fields });
      assert.ok(paper, zone);
      return gradeSquares(root, page, '模拟', async o => {
        assert.equal(o.image.mime, 'image/jpeg');
        for (const answer of expected.slice(0, 2)) assert.ok(!o.prompt.includes(answer));
        return { ok: true, text: answers.join('\n'), ms: 1 };
      }, items, rule, undefined, undefined, paper);
    };
    const partial = await submit([entries[0], entries[2]], [expected[0], expected[2]]);
    assert.deepEqual(partial, { passed: [ids[0], ids[2]], medal: false, verdict: 'correct' }, zone);
    assert.match(gradeComment(rule, partial, entries) ?? '', /第二问的算式/);
    const complete = await submit(entries, [zone === '85-4' ? '63−7=56（盆）' : expected[1], expected[3]]);
    assert.equal(complete.medal, true, zone);
    assert.deepEqual(complete.passed, ids);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
