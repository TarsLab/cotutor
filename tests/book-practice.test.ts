/**
 * 数学课本在几次进门之间保留原页笔迹和写字格。用相邻两课共用的一页核对坐标、撤回、恢复和分册，
 * 旧文件里草稿纸上的笔迹不再取出，也不被新笔抹掉。
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { bookPageOf } from '../src/board/lesson-fit.ts';
import { LessonSchema, type BookIndex, type Box, type Lesson, type LessonEvent, type PageSource } from '../src/schema/index.ts';
import { readBookInk, syncBookInk } from '../src/runtime/journal/book-ink.ts';
import { check, done } from './_check.ts';

const root = await mkdtemp(join(tmpdir(), 'cotutor-book-ink-'));
const sheet = (pages: number[], source = 'a'): Extract<PageSource, { kind: 'book' }> => ({
  kind: 'book', src: '数学.pdf', id: '数学.pdf#' + pages[0], pages, title: '第' + pages[0] + '课', layout: 'math', cut: 0, pick: false,
  notebook: { source: source.repeat(64), tops: pages.map((_, i) => i * 1200) },
});
const spread = sheet([80, 81]), single = sheet([81]);
const ringed: Box = [30, 1390, 960, 1750];
const go = (page: PageSource): LessonEvent => ({ t: 'act', act: { k: '翻', page } });
const change = async (before: Lesson, ev: LessonEvent) =>
  LessonSchema.parse(await syncBookInk(root, before, lessonStep(before, ev)));
const pen = (x: number, y: number): LessonEvent => ({ t: 'stroke', pts: [[x,y],[x+10,y+10]] });
const kid = (l: Lesson) => lessonPage(l)!.kid;

async function projectAcrossLessons() {
  const index: BookIndex = {
    v: 20, file: '数学.pdf', sha: 'e'.repeat(16), sha256: 'a'.repeat(64),
    title: '数学', layout: 'math', toc: [], problems: [],
    pages: [88, 89, 90, 91].map(n => ({ n, w: 500, h: 700, lines: [], printed: n - 5 })),
    lessons: [
      { title: '连环画', unit: null, no: null, kind: 'garden', from: 83, to: 86, pages: [88, 91] },
      { title: '动手画', parent: '连环画', unit: '连环画', no: null, kind: 'lesson', from: 84, to: 85, pages: [89, 90] },
      { title: '讲故事', parent: '连环画', unit: '连环画', no: null, kind: 'lesson', from: 85, to: 86, pages: [90, 91] },
    ],
  };
  const open = (entry: string) => bookPageOf({ file: index.file, index }, entry)!;
  const unit = open('连环画'), draw = open('动手画'), share = open('讲故事');
  assert.equal(draw.notebook!.unitStart, 88);
  assert.equal(share.notebook!.unitStart, 88);
  const cover = '88.作品册-story-cover', panel = '88.作品册-story-first', other = '88.原题';
  const write = (l: Lesson, id: string, n: number) =>
    change(l, { t: 'cell', id, strokes: n ? [[[n, 12]]] : [] });
  let start = await change(lessonInit(), go(unit));
  start = await write(await write(start, cover, 10), other, 99);
  await change(start, pen(28, 35));
  const topic = await change(lessonInit(), go(draw));
  assert.deepEqual(kid(topic).cells, { [cover]: [[[10, 12]]] });
  assert.deepEqual(kid(topic).ink, []);
  await write(await write(topic, panel, 20), other, 44);
  const again = await change(lessonInit(), go(share));
  assert.deepEqual(kid(again).cells, { [cover]: [[[10, 12]]], [panel]: [[[20, 12]]] });
  await write(await write(again, panel, 40), cover, 0);
  const read = await readBookInk(root, unit);
  assert.deepEqual(read.cells, { [other]: [[[99, 12]]], [panel]: [[[40, 12]]] });
  assert.deepEqual(read.ink, [[[28, 35], [38, 45]]]);
  assert.deepEqual((await readBookInk(root, sheet([89, 90]))).cells, {});
  assert.deepEqual((await readBookInk(root, { ...draw, notebook: { ...draw.notebook!, source: 'b'.repeat(64) } })).cells, {});
  check('子课只共享同册、同单元的作品页，重进可改画，不能顺带抄写其他页的答卷', true);
}

try {
  await projectAcrossLessons();
  let a = await change(lessonInit(), go(spread));
  a = await change(a, pen(30, 50));
  a = await change(a, { t: 'stroke', pts: [[110, 1250]], ring: { id: 'a'.repeat(32), outline: { boxes: [ringed] } } });
  a = await change(a, { t: 'cell', id: '81.76-格20', strokes: [[[2, 4]]] });
  assert.equal(kid(a).ink.length, 2);
  const b = await change(lessonInit(), go(single));
  assert.deepEqual(kid(b).ink, [[[110, 50]]]);
  assert.deepEqual(kid(b).cells, kid(a).cells);
  assert.deepEqual(kid(b).rings, []);
  assert.deepEqual(await readBookInk(root, sheet([81], 'b')), { ink: [], cells: {} });
  check('原页按物理页换坐标，格子不移位，不带走待交的圈，同名换书不串笔', true);

  a = await change(a, { t: 'editInk', target: '81', op: 'clear' });
  assert.deepEqual(kid(a).rings, []);
  assert.deepEqual(kid(a).ink, [[[30,50],[40,60]]]);
  assert.deepEqual((await readBookInk(root, single)).ink, []);
  a = await change(a, { t: 'editInk', target: '81', op: 'restore' });
  assert.deepEqual(kid(a).inkRingIds, [null, null]);
  assert.deepEqual(kid(a).cells, kid(b).cells);
  check('撤回与清空只改指定的纸，恢复后不多交一个圈', true);

  await Promise.all([change(a, pen(15, 1210)), change(b, pen(16, 15))]);
  const saved = await readBookInk(root, single);
  assert.deepEqual(saved.ink.map(s => s[0][0]).sort((x, y) => x - y), [15,16,110]);
  a = await change(a, go(single));
  a = await change(a, go(spread));
  assert.equal(kid(a).ink.length, 4);
  const long = Array.from({ length: 161 }, (_, i) => pen(i, 82)).reduce(lessonStep, a);
  await syncBookInk(root, a, long);
  assert.equal(kid(await change(lessonInit(), go(spread))).ink.length, 165);
  check('并发写同一原页和换课重开都不丢笔，超过临时笔迹上限仍可读', true);

  const both = sheet([80, 81], 'c'), second = sheet([81], 'c');
  let paper = await change(lessonInit(), go(both));
  paper = await change(paper, pen(14, 40));
  for (const x of [10, 20, 30, 40]) paper = await change(paper, pen(x, 1240));
  const [top, one, two, three, four] = kid(paper).ink;
  const hits: LessonEvent = { t: 'editInk', op: 'erase', target: '81', strokes: [three, one] };
  assert.equal(lessonStep(paper, { ...hits, strokes: [one, top] }), paper, '不接收带有别页笔迹的整个动作');
  assert.equal(lessonStep(paper, { ...hits, strokes: [one, one] }), paper, '相同的笔不能被匹配两次');
  const erased = await change(paper, hits);
  assert.deepEqual(kid(erased).ink, [top, two, four]);
  assert.deepEqual(kid(erased).erased, { target: '81', strokes: [one, three] });
  assert.equal(lessonStep(erased, hits), erased, '过期的命中不能擦掉移到同一位置的后续笔画');
  assert.deepEqual((await readBookInk(root, second)).ink.map(s => s[0]), [[20, 40], [40, 40]]);
  assert.equal(lessonStep(erased, { t: 'editInk', op: 'restore', target: '80' }), erased);
  const restored = await change(erased, { t: 'editInk', op: 'restore', target: '81' });
  assert.deepEqual(kid(restored).ink, [top, two, four, one, three]);
  assert.equal(kid(restored).erased, undefined);
  check('原页橡皮一划擦多笔，一次恢复整组，只有该页的完整命中生效', true);

  const other = await change(lessonInit(), go(second));
  const updated = await change(other, { ...hits, strokes: [kid(other).ink[3]] });
  await change(updated, pen(90, 65));
  await change(restored, { ...hits, strokes: [two] });
  assert.deepEqual((await readBookInk(root, second)).ink.map(s => s[0][0]), [40, 10, 90]);
  check('擦中间一笔不复活另一课删掉的后续笔，也不动另一课刚添的笔', true);

  // 早先的文件和课状态里有题下草稿、教具摆法。读进来就丢，盘上的草稿原样留着。
  const old = sheet([90], 'd'), file = join(root, 'book-ink', 'd'.repeat(64), '90.json');
  const drafts = { '90.旧题': [[[1, 2], [3, 4]]] }, draftStarts = { '90.旧题': 2 };
  await mkdir(join(file, '..'), { recursive: true });
  await writeFile(file, JSON.stringify({ ink: [[[5, 6]]], drafts, draftStarts, cells: {} }));
  assert.deepEqual(await readBookInk(root, old), { ink: [[[5, 6]]], cells: {} });
  const again = await change(await change(lessonInit(), go(old)), pen(20, 30));
  assert.deepEqual(kid(again).ink, [[[5, 6]], [[20, 30], [30, 40]]]);
  const kept = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual([kept.drafts, kept.draftStarts, kept.ink.length], [drafts, draftStarts, 2]);
  const before = structuredClone(again) as any;
  before.practice = { page: 90, zone: '旧题', start: 0, box: ringed };
  Object.assign(before.pages[0].kid, { drafts, draftStarts, cuts: { '90.旧题/0': { revision: '0'.repeat(16), open: true, pose: { rows: [0] } } } });
  assert.deepEqual(LessonSchema.parse(before), LessonSchema.parse(again));
  check('旧草稿不再下发也不抹掉，旧课带着选题和教具照样打得开', true);
} finally {
  await rm(root, { recursive: true, force: true });
}
done();
