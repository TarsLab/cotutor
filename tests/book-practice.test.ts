/** 数学课本在几次进门之间保留原页和题下笔迹。用相邻两课共用的一页核对坐标、撤回、恢复和分册。 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { draftKey, lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { LessonSchema, type BookPractice, type Lesson, type LessonEvent, type PageSource } from '../src/schema/index.ts';
import { readBookInk, syncBookInk } from '../src/runtime/journal/book-ink.ts';
import { check, done } from './_check.ts';

const root = await mkdtemp(join(tmpdir(), 'cotutor-book-ink-'));
const sheet = (pages: number[], source = 'a'): Extract<PageSource, { kind: 'book' }> => ({
  kind: 'book', src: '数学.pdf', id: '数学.pdf#' + pages[0], pages, title: '第' + pages[0] + '课', layout: 'math', cut: 0, pick: false,
  notebook: { source: source.repeat(64), tops: pages.map((_, i) => i * 1200) },
});
const spread = sheet([80, 81]), single = sheet([81]);
const q: BookPractice = { page: 81, zone: '76-1.3', box: [30, 1390, 960, 1750], start: 5 };
const key = draftKey(q);
const go = (page: PageSource): LessonEvent => ({ t: 'act', act: { k: '翻', page } });
const change = async (before: Lesson, ev: LessonEvent) =>
  LessonSchema.parse(await syncBookInk(root, before, lessonStep(before, ev)));
const pen = (x: number, y: number, strip?: string): LessonEvent => ({ t: 'stroke', pts: [[x,y],[x+10,y+10]], strip });
const kid = (l: Lesson) => lessonPage(l)!.kid;

try {
  let a = await change(lessonInit(), go(spread));
  a = await change(a, pen(30, 50));
  a = await change(a, { t: 'stroke', pts: [[110, 1250]], ring: { id: 'a'.repeat(32), outline: { boxes: [q.box] } } });
  a = await change(a, { t: 'cell', id: '81.76-格20', strokes: [[[2, 4]]] });
  a = await change(a, { t: 'practice', question: q });
  a = await change(a, pen(50, 100, '@' + key));
  a = await change(a, pen(75, 100, '@' + key));
  assert.equal(kid(a).ink.length, 2);
  assert.equal(kid(a).drafts![key].length, 2);
  const hint = { t: 'guided', key: key + '/5', help: 'hint' } as const;
  const peek = { ...hint, method: '切拼', peek: true } as const;
  const viewed = await change(await change(a, peek), { ...peek, done: true });
  assert.equal(kid(viewed).guidanceDone, undefined, '只看切线不能算看过转动');
  const pair = await change(viewed, { ...hint, method: '配十' });
  const late = await change(pair, { ...hint, method: '切拼', done: true });
  assert.deepEqual(kid(late).guideVisits?.[hint.key], [
    { method: '切拼', clip: 'peek', done: true }, { method: '配十', clip: 'hint', done: false },
  ], '换法后收到旧完成信号，不把正在看的讲法算成完成');
  assert.equal(kid(await change(late, { ...hint, method: '配十', done: true })).guideVisits?.[hint.key].at(-1)?.done, true);
  a = await change(a, { ...hint, done: true });
  assert.equal(kid(a).guidanceDone, undefined, '没开始过，单报完成无效');
  a = await change(a, hint);
  assert.equal(kid(a).guidanceDone, undefined, '打开或暂停不算播完');
  a = await change(a, { t: 'practice', question: { ...q, start: 0 } });
  a = await change(a, { ...hint, done: true });
  assert.equal(kid(a).guidanceDone, undefined, '换到另一小问后不接上次的完成事件');
  a = await change(a, { t: 'practice', question: q });
  a = await change(a, { ...hint, done: true });
  a = await change(a, { t: 'guided', key: key + '/5', help: 'example' });
  assert.equal(kid(a).guidanceDone?.[hint.key], 'hint');
  a = await change(a, { ...hint, help: 'example', done: true });
  a = await change(a, { ...hint, done: true });
  assert.equal(kid(a).guidanceDone?.[hint.key], 'example', '重听提示不回退');
  a = await change(a, { t: 'guided', key: key + '/5', help: 'hint' });
  assert.equal(kid(a).guidance?.[key + '/5'], 'example');
  const b = await change(lessonInit(), go(single));
  assert.equal(kid(b).guideVisits, undefined);
  assert.equal(kid(b).guidance, undefined);
  assert.equal(kid(b).guidanceDone, undefined);
  assert.equal(kid(b).draftStarts![key], 5);
  assert.deepEqual(kid(b).ink, [[[110, 50]]]);
  assert.deepEqual(kid(b).drafts, kid(a).drafts);
  assert.deepEqual(kid(b).cells, kid(a).cells);
  assert.deepEqual(kid(b).rings, []);
  assert.equal(b.practice, undefined);
  assert.deepEqual(await readBookInk(root, sheet([81], 'b')), { ink: [], drafts: {}, draftStarts: {}, cells: {} });
  check('原页按物理页换坐标，格子和草稿不移位，不带走待交的圈，同名换书不串笔', true);

  a = await change(a, { t: 'editInk', target: key, op: 'undo' });
  assert.equal(kid(a).drafts![key].length, 1);
  a = await change(a, { t: 'editInk', target: key, op: 'restore' });
  assert.deepEqual(kid(a).drafts, kid(b).drafts);
  a = await change(a, { t: 'editInk', target: key, op: 'clear' });
  assert.deepEqual((await readBookInk(root, single)).drafts, {});
  a = await change(a, { t: 'editInk', target: key, op: 'restore' });
  a = await change(a, { t: 'practice', question: { ...q, zone: '别题' } });
  assert.equal(lessonStep(a, pen(1, 2, '@' + key)), a);
  a = await change(a, { t: 'editInk', target: key, op: 'clear' });
  assert.deepEqual(kid(a).drafts, kid(b).drafts);
  a = await change(a, { t: 'editInk', target: '81', op: 'clear' });
  assert.deepEqual(kid(a).rings, []);
  assert.deepEqual(kid(a).ink, [[[30,50],[40,60]]]);
  assert.deepEqual((await readBookInk(root, single)).ink, []);
  a = await change(a, { t: 'editInk', target: '81', op: 'restore' });
  assert.deepEqual(kid(a).inkRingIds, [null, null]);
  assert.deepEqual(kid(a).cells, kid(b).cells);
  assert.deepEqual(kid(a).drafts, kid(b).drafts);
  check('撤回与清空只改指定的纸，过期事件不改别题，恢复后不多交一个圈', true);

  await Promise.all([change(a, pen(15, 1210)), change(b, pen(16, 15))]);
  const saved = await readBookInk(root, single);
  assert.deepEqual(saved.ink.map(s => s[0][0]).sort((x, y) => x - y), [15,16,110]);
  a = await change(a, go(single));
  assert.equal(a.practice, undefined);
  a = await change(a, go(spread));
  assert.equal(kid(a).ink.length, 4);
  assert.equal(kid(a).drafts![key].length, 2);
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
} finally {
  await rm(root, { recursive: true, force: true });
}
done();
