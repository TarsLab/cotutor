/** 「学到这儿」的线:哪些题能停、近的当天走、远的等另一天第二条、手动优先、换目录后仍停在原处，以及两台设备先后写。 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { learnedCourses, learnedSpots, learnedView, learnedWhy, lessonEnd, NO_LINE, spotPlace, stepLearned, type BookIndex, type BookLesson, type Learned, type LearnedClue, type Zone, type ZonePage } from '../src/schema/index.ts';
import { noteClue, readLearned, setLearned } from '../src/memory/learned.ts';
import { check, done } from './_check.ts';

const lesson = (title: string, pages: [number, number], more: Partial<BookLesson> = {}): BookLesson =>
  ({ title, unit: null, no: null, kind: 'lesson', from: pages[0], to: pages[1], pages, ...more });
const sha256 = 'a'.repeat(64);
const book = (lessons: BookLesson[], layout: BookIndex['layout'] = 'prose'): BookIndex => ({
  v: 1, file: '语文二年级上册.pdf', sha: 'x', sha256, title: '语文二年级上册', layout, toc: [1], problems: [], lessons,
  pages: Array.from({ length: 30 }, (_, i) => ({ n: i + 1, printed: i < 5 ? null : i - 4, w: 500, h: 700, lines: [] })),
});
const [snow, garden, praise, boat, river] = [lesson('雪孩子', [6, 9]), lesson('语文园地七', [10, 12], { kind: 'garden' }), lesson('称赞', [13, 15]), lesson('纸船和风筝', [16, 18]), lesson('快乐的小河', [19, 21])];
const cn = book([snow, garden, praise, boat, river, lesson('写字表', [22, 24], { kind: 'other' })]);
const clue = (l: BookLesson, on: string, by: LearnedClue['by'] = 'homework'): LearnedClue => ({ place: lessonEnd(l), by, on, at: on + 'T08:00:00.000Z' });
const walk = (start: Learned, ...clues: LearnedClue[]) => clues.reduce((s, c) => stepLearned(cn, s, c), start);
const at = (s: Learned) => learnedView(cn, s)?.title ?? null;

{
  const first = walk(NO_LINE, clue(garden, '2026-12-14'));
  assert.equal(at(first), '语文园地七');
  const next = walk(first, clue(praise, '2026-12-15', 'dictation'));
  assert.deepEqual(learnedView(cn, next), { page: 15, y: 1000, printed: 10, title: '称赞', what: '整课', by: 'dictation', on: '2026-12-15' });
  assert.equal(walk(next, clue(snow, '2026-12-20')), next);
  assert.equal(walk(next, clue(praise, '2026-12-20')), next);
  check('没有线就画一条，这一课和下一课当天走，复习旧课和重做同一课都不动', true);

  const far = walk(first, clue(river, '2026-12-15'));
  assert.equal(at(far), '语文园地七');
  assert.equal(at(walk(far, clue(river, '2026-12-15', 'dictation'))), '语文园地七');
  assert.equal(at(walk(far, clue(river, '2026-12-17', 'dictation'))), '快乐的小河');
  // 两条都跳得远，停在靠前的那处；靠后的那条已经是下一课，不留
  const both = walk(far, clue(boat, '2026-12-17'));
  assert.equal(at(both), '纸船和风筝');
  assert.equal(both.waiting, undefined);
  // 同一天两条远的，留靠前的
  assert.equal(at(walk(far, clue(boat, '2026-12-15'), clue(river, '2026-12-18'))), '纸船和风筝');
  // 自己一课一课走到了，等着的那条就没用了
  const reached = walk(far, clue(praise, '2026-12-16'));
  assert.equal(at(reached), '称赞');
  assert.equal(at(walk(reached, clue(boat, '2026-12-16'))), '纸船和风筝');
  assert.equal(walk(reached, clue(boat, '2026-12-16')).waiting, undefined);
  check('跳得远的等另一天第二条，同一天两条只算一条，走近了不再等', true);

  const hand: Learned = { line: { place: lessonEnd(garden), by: 'hand', on: '2026-12-18' }, hand: '2026-12-18T09:00:00.000Z' };
  assert.equal(walk(hand, clue(praise, '2026-12-17')), hand);
  const moved = walk(hand, clue(praise, '2026-12-19', 'medal'));
  assert.equal(at(moved), '称赞');
  assert.equal(moved.hand, hand.hand);
  assert.equal(walk(moved, clue(boat, '2026-12-17')), moved);
  check('手动拉回以后，以前的作业作废，新的照常往后走', true);
}

const z = (id: string, kind: Zone['kind'], top: number, bottom: number, more: Partial<Zone> = {}): Zone => ({ id, kind, label: id + '题', box: [90, top, 900, bottom], ...more });
{
  const page: ZonePage = { page: 7, zones: [z('2-1', 'title', 20, 60), z('2-2', 'example', 80, 300, { children: [z('2-2.1', 'sub', 200, 300)] }),
    z('2-3', 'column', 320, 700, { children: [z('2-3.1', 'problem', 340, 400), z('2-3.2', 'problem', 430, 690)] }),
    z('2-4', 'column', 720, 800, { children: [z('2-4.1', 'para', 730, 790)] }), z('2-5', 'problem', 900, 980)] };
  const next: ZonePage = { page: 8, zones: [z('3-1', 'problem', 30, 200, { cont: '2-5' }), z('3-2', 'para', 220, 400)] };
  assert.deepEqual(learnedSpots([page, next]).map(s => [s.page, s.zone, s.y]), [[7, '2-2', 310], [7, '2-3.1', 415], [7, '2-3.2', 705], [7, '2-4', 820], [8, '3-1', 220]]);
  assert.deepEqual(learnedSpots([page])[0].ids, ['2-2', '2-2.1']);
  assert.equal(learnedSpots([{ page: 9, zones: [z('4-1', 'para', 20, 900)] }]).length, 0);
  check('例题、题和没有题的栏目能停线，线在两题中间；跨页的题停在末一截下面；只有课文的页没有题', true);
}
{
  const unit = lesson('表内除法', [6, 20]), first = lesson('除法的初步认识', [7, 12], { parent: '表内除法' }), share = lesson('平均分', [7, 9], { parent: '除法的初步认识' });
  const divide = lesson('除法', [10, 12], { parent: '除法的初步认识' }), quotient = lesson('求商', [13, 20], { parent: '表内除法' }), metre = lesson('厘米和米', [21, 25]), clock = lesson('认识时间', [26, 28]);
  const math = book([unit, first, share, divide, quotient, metre, clock], 'math');
  assert.deepEqual(learnedCourses(math).map(l => l.title), ['平均分', '除法', '求商', '厘米和米', '认识时间']);
  const on = (page: number, y: number, day: string): LearnedClue => ({ place: { page, y, label: '练一练第 2 题' }, by: 'medal', on: day, at: day + 'T08:00:00.000Z' });
  const start = stepLearned(math, NO_LINE, on(8, 400, '2026-12-01'));
  assert.equal(stepLearned(math, start, on(8, 200, '2026-12-02')), start);
  assert.deepEqual(learnedView(math, stepLearned(math, start, on(11, 300, '2026-12-01'))), { page: 11, y: 300, printed: 6, title: '除法', what: '练一练第 2 题', by: 'medal', on: '2026-12-01' });
  assert.equal(stepLearned(math, start, on(14, 300, '2026-12-01')).line!.place.page, 8);
  const poems = lesson('古诗二首', [6, 7]), one = lesson('登鹳雀楼', [6, 6], { parent: '古诗二首', part: { heading: 0, top: 0, bottom: 600 } });
  const two = lesson('望庐山瀑布', [6, 7], { parent: '古诗二首', part: { heading: 9, top: 600 } });
  const poetry = book([poems, one, two, lesson('黄山奇石', [8, 9])]);
  assert.deepEqual(learnedCourses(poetry).map(l => l.title), ['古诗二首', '黄山奇石']);
  const half = stepLearned(poetry, NO_LINE, { ...clue(one, '2026-12-01'), by: 'said' });
  assert.equal(half.line!.place.y, 600);
  assert.equal(learnedView(poetry, half)!.title, '登鹳雀楼');
  assert.equal(learnedView(poetry, { line: { place: { page: 6, y: 800 }, by: 'hand', on: '2026-12-01' } })!.title, '望庐山瀑布');
  // 重新认过目录，课名和目录键都换了，线还在原处
  const renamed = book([lesson('古诗两首', [6, 7])]);
  assert.deepEqual(learnedView(renamed, half), { page: 6, y: 600, printed: 1, title: '古诗两首', what: '整课', by: 'said', on: '2026-12-01' });
  check('数学按最小的课题算远近，合篇的单首停在自己的末尾，换了目录仍停在原处', true);
}
assert.deepEqual((['medal', 'homework', 'dictation', 'said', 'hand'] as const).map(by => learnedWhy({ by, on: '2026-12-04' })),
  ['看12月4日的勋章', '看12月4日的作业', '看12月4日的听写', '听你12月4日说的', '12月4日手动改的']);
assert.equal(learnedWhy({ by: 'said', on: '2026-12-04' }, '孩子'), '听孩子12月4日说的');

const root = await mkdtemp(join(tmpdir(), 'cotutor-learned-'));
try {
  assert.deepEqual(await readLearned(root, sha256), NO_LINE);
  // 谁先拿到锁不一定。相邻的两课怎么排都停在后一课，写丢一条才会停在前一课
  await Promise.all([noteClue(root, cn, clue(garden, '2026-12-14')), noteClue(root, cn, clue(snow, '2026-12-14')), noteClue(root, cn, clue(snow, '2026-12-14', 'dictation'))]);
  assert.equal(at(await readLearned(root, sha256)), '语文园地七');
  const spot = spotPlace({ page: 14, zone: '10-1', ids: ['10-1'], label: '课后第 1 题', top: 100, bottom: 200, y: 210 });
  await setLearned(root, sha256, spot, '2026-12-15', new Date('2026-12-15T01:00:00.000Z'));
  await noteClue(root, cn, clue(praise, '2026-12-14'));
  const kept = await readLearned(root, sha256);
  assert.deepEqual(kept, { line: { place: { page: 14, y: 210, label: '课后第 1 题' }, by: 'hand', on: '2026-12-15' }, hand: '2026-12-15T01:00:00.000Z' });
  assert.deepEqual(JSON.parse(await readFile(join(root, 'learned', sha256 + '.json'), 'utf8')), kept);
  await assert.rejects(readLearned(root, '../x'));
  await writeFile(join(root, 'learned', sha256 + '.json'), '{坏的');
  await assert.rejects(readLearned(root, sha256));
  check('几条线索同时到不丢，手动改动盖过以前的线索', true);
} finally { await rm(root, { recursive: true, force: true }); }
done();
