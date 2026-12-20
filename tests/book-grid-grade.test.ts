/**
 * 人教二上第 76 页只给已经保存且经认图的那一版手写记分。用课页事件写临时原页，
 * 认图用替身逐次放行，复现重复交题和认图期间改笔，整个测试不连真实老师。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { readBookInk, syncBookInk } from '../src/runtime/journal/book-ink.ts';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { gradeSquares, rememberSquareHelp, squareHistory } from '../src/runtime/journal/book-grid-grade.ts';
import type { Look } from '../src/scenes/look.ts';
import { check, done } from './_check.ts';

type Pen = [number, number][][];
const root = await mkdtemp(join(tmpdir(), 'cotutor-grid-grade-'));
const cells = ['81.76-格0', '81.76-格1', '81.76-格2'];
const pen: Pen = [
  [[180, 90], [270, 50], [405, 85], [320, 210], [425, 295], [310, 390], [180, 350]],
  [[520, 105], [600, 55], [770, 100], [550, 370], [800, 370]],
];
const changed: Pen = [...pen, [[825, 110], [825, 360]]];
const last: Pen = [
  [[180, 90], [270, 50], [435, 85], [205, 370], [440, 370]],
  [[770, 60], [530, 60], [525, 205], [670, 160], [780, 220], [715, 370], [520, 360]],
];
const calls: Parameters<Look>[0][] = [];
let read: Look = async () => ({ ok: true, text: '32', ms: 1 });
const look: Look = async o => { calls.push(o); return read(o); };
function answer(text: string) {
  read = async () => ({ ok: true, text, ms: 1 });
}
function waitForLook(text: string) {
  let begin!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { begin = resolve; });
  const wait = new Promise<void>(resolve => { release = resolve; });
  read = async () => { begin(); await wait; return { ok: true, text, ms: 1 }; };
  return { started, release };
}

function open(source = 'a', pages = [81]) {
  let lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#' + pages[0], src: '数学.pdf', title: '第76页', layout: 'math', pages, cut: 0, pick: false,
    notebook: { source: source.length === 1 ? source.repeat(64) : source, tops: pages.map((_, i) => i * 1300) },
  } } });
  // 故意保留进课时的空页，批改必须按原件和物理页读磁盘，不能依赖当前话题里的副本。
  const page = lessonPage(lesson);
  assert.ok(page?.kind === 'book');
  return {
    async write(i: number, strokes: Pen) {
      lesson = await syncBookInk(root, lesson, lessonStep(lesson, { t: 'cell', id: cells[i], strokes }));
    },
    ink: () => readBookInk(root, page),
    status: () => gradeSquares(root, page, 'test-vision', look),
    submit: (i: number, strokes: Pen) => gradeSquares(root, page, 'test-vision', look, { cell: cells[i], strokes }),
  };
}

try {
  const book = open();
  const empty = { passed: [], medal: false };
  assert.deepEqual(await book.status(), empty);
  assert.equal((await book.submit(0, pen)).verdict, 'pending');
  const dot: Pen = [[[127, 42], [129, 47]]];
  await book.write(0, dot);
  assert.equal((await book.submit(0, dot)).verdict, 'unclear');
  await book.write(0, pen);
  assert.equal((await book.submit(0, [])).verdict, 'pending');
  assert.equal((await book.submit(0, changed)).verdict, 'pending');
  assert.deepEqual(await book.status(), empty);
  assert.equal(calls.length, 0);
  check('没有落盘、空格、误触小点或笔迹不匹配时不送认图，保存不自动记分', true);

  const first = waitForLook('32');
  const both = Promise.all([book.submit(0, pen), book.submit(0, structuredClone(pen))]);
  await first.started;
  assert.deepEqual(await book.status(), empty);
  first.release();
  for (const result of await both) assert.deepEqual(result, { passed: [cells[0]], medal: false, verdict: 'correct' });
  await book.write(0, structuredClone(pen));
  assert.equal((await book.submit(0, pen)).verdict, 'correct');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'test-vision');
  assert.match(calls[0].image.mime, /^image\/(png|jpeg)$/);
  assert.ok(calls[0].image.data.length > 100);
  assert.doesNotMatch(calls[0].prompt, /32|25|格0|数学\.pdf/);
  check('同格同笔迹同时或再次交题只读一张图，认图提示不带题号、文件名和标准答案', true);

  await book.write(2, last);
  answer('32');
  assert.equal((await book.submit(2, last)).verdict, 'retry');
  answer('我猜是25');
  assert.equal((await book.submit(2, last)).verdict, 'unclear');
  read = async () => ({ ok: false, error: '模拟离线', ms: 1 });
  assert.equal((await book.submit(2, last)).verdict, 'unavailable');
  read = async () => { throw new Error('模拟超时'); };
  assert.equal((await book.submit(2, last)).verdict, 'unavailable');
  assert.deepEqual(await book.status(), { passed: [cells[0]], medal: false });
  assert.notDeepEqual(calls[0].image.data, calls[1].image.data);
  check('右图不能按左图判，模型附加说明时不猜数字，认图不可用不判错也不发勋章', true);

  await book.write(1, pen);
  answer('25');
  assert.equal((await book.submit(1, pen)).verdict, 'retry');
  assert.equal((await book.submit(2, last)).verdict, 'correct');
  answer('32');
  assert.deepEqual(await book.submit(1, pen), { passed: cells, medal: true, verdict: 'correct' });
  const count = calls.length;
  assert.deepEqual(await open('a', [80, 81]).status(), { passed: cells, medal: true });
  assert.deepEqual(await book.ink(), {
    ink: [], draftStarts: {}, drafts: {}, cells: { [cells[0]]: pen, [cells[1]]: pen, [cells[2]]: last },
  }, '原页只下发笔迹，不带批改凭据');
  const other = open('b');
  await other.write(0, pen);
  assert.deepEqual(await other.status(), empty);
  assert.equal(calls.length, count);
  check('三空分别核对，乱序答对后重进相邻课仍有勋章，同名不同原件不串进度', true);

  await book.write(2, changed);
  const partial = { passed: cells.slice(0, 2), medal: false };
  assert.deepEqual(await book.status(), partial);
  const late = waitForLook('25');
  const waiting = book.submit(2, changed);
  await late.started;
  await book.write(2, pen);
  late.release();
  assert.deepEqual(await waiting, { ...partial, verdict: 'pending' });
  assert.deepEqual(await book.status(), partial);
  await book.write(2, last);
  assert.deepEqual(await book.status(), partial, '改回先前的笔迹也要重新交题');
  await book.write(0, []);
  assert.deepEqual(await book.status(), { passed: [cells[1]], medal: false });
  check('改笔或擦空仅影响该空，等待中又改笔时旧认图结果不能恢复勋章', true);

  const pilot = open(SQUARES_SOURCE);
  answer('32');
  await pilot.write(0, pen);
  await pilot.submit(0, pen);
  await rememberSquareHelp(root, cells[0], 'shown');
  assert.deepEqual(await squareHistory(root, cells[0]), { accepted: 'direct', help: 'shown' });
  await rememberSquareHelp(root, cells[1], 'guided');
  await pilot.write(1, pen);
  await pilot.submit(1, pen);
  assert.deepEqual(await squareHistory(root, cells[1]), { accepted: 'guided', help: 'guided' });
  await rememberSquareHelp(root, cells[2], 'shown');
  await rememberSquareHelp(root, cells[2], 'guided');
  assert.deepEqual(await pilot.status(), partial);
  await pilot.write(2, last);
  answer('25');
  assert.equal((await pilot.submit(2, last)).medal, true);
  assert.deepEqual(await squareHistory(root, cells[2]), { accepted: 'shown', help: 'shown' });
  assert.deepEqual(Object.keys(await pilot.ink()).sort(), ['cells', 'draftStarts', 'drafts', 'ink']);
  await pilot.write(2, []);
  assert.deepEqual(await squareHistory(root, cells[2]), { help: 'shown' });
  check('三种帮助程度同一枚勋章，重听不改已有记录，擦改只撤回对应凭据', true);
} finally {
  await rm(root, { recursive: true, force: true });
}
done();
