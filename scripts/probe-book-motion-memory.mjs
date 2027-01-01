#!/usr/bin/env node
/**
 * 五下同页两道积木题和六上剪拼。WebKit 只从首页求值，退课后检查旧舞台。每个进程只跑一个条件，
 * 分别测打开答卷、打开跟学、不动手等候整句、孩子点一步、动作中途收起。只在临时家庭加载本机未签教具。
 * 先构建舞台，原书和制稿仓放同级。PLAYWRIGHT_CORE=<含 node_modules 的目录> node scripts/probe-book-motion-memory.mjs
 *   --mode paper|open|hold|step|interrupt [--case same|alternate|circle] [--rounds 40] [--rest 60]
 * 每轮打开一次。短测可用 --rounds 4 --rest 10。结果逐行 JSON，时间从点入口到首次可操作，不含闭卷后补足节拍的时间。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookSheets, bookCut } from '../src/chalk/index.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { activeZoneDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { buildGuideUnit } from '../src/memory/textbook-guide-pack.ts';
import { toolScripts } from '../src/memory/textbook-guide-tools.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';
import { prepareSquares } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { lessonAt, pageService } from './_page-service.mjs';
import { startMemory } from './_webkit-memory.mjs';

const { values } = parseArgs({ options: {
  mode: { type: 'string' }, case: { type: 'string', default: 'alternate' },
  rounds: { type: 'string', default: '40' }, rest: { type: 'string', default: '60' },
} });
const { mode, case: group } = values, rounds = Number(values.rounds), rest = Number(values.rest);
assert.ok(['paper', 'open', 'hold', 'step', 'interrupt'].includes(mode), '需要 --mode');
assert.ok(['same', 'alternate', 'circle'].includes(group));
assert.ok(Number.isInteger(rounds) && rounds > 0 && Number.isInteger(rest) && rest >= 10);
assert.ok(process.env.PLAYWRIGHT_CORE, '请设置 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const guides = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
const { toolReader } = await import(pathToFileURL(resolve(guides, 'tools/guide-audio/instruments.mjs')));
const { previewInstruments } = await import(pathToFileURL(resolve(guides, 'tools/preview/kid/instruments.mjs')));
const circle = group === 'circle', volume = circle ? '六年级上册' : '五年级下册';
const questions = circle ? ['61-1'] : group === 'same' ? ['44-2'] : ['44-2', '44-3'];
const pdf = fileURLToPath(new URL('../../cotutor-textbook/教材/小学/数学/人教版/数学' + volume + '-人教版.pdf', import.meta.url));
const source = createHash('sha256').update(await readFile(pdf)).digest('hex');
const pack = await buildGuideUnit(resolve(guides, 'books/小学/数学/人教版', volume, source, 'units', circle ? 'circle' : 'paint'));
const reader = toolReader(), tools = previewInstruments();
const install = tools.prepare(pack, toolScripts(pack).map(({ id, api }) => [id, reader(id, api).toString('utf8'), api]));

// 用实际册的目录、印刷题号和 PDF 页定位。数学课常常只占一页的一段。
async function configure(service) {
  const result = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pack),
  });
  assert.equal(result.status, 200, await result.text());
  const file = basename(pdf), ws = loadWorkspace(service.workspace);
  const generation = basename(await activeZoneDir(installedZonesDir(ws.root, source)));
  install(file, generation);
  const index = await bookIndex(ws.paths.textbooks, resolve(ws.root, '.cotutor/textbooks'), file, 'installed');
  const n = circle ? 66 : 49;
  const sheet = pack.content.pages.find(p => p.page === n);
  const zones = questions.map(id => sheet.zones.find(z => z.id === id));
  assert.ok(zones.every(z => z?.explanation?.follow?.entries[0]?.stage?.picture?.instrument?.params.manualNext));
  const box = zones[0].box;
  const entry = lessonAt(index.lessons, n, box), lesson = bookLesson(index, entry);
  const { top } = bookSheets(lesson.pages, undefined, bookCut(index.pages)).find(s => s.n === n);
  const { h, w } = index.pages[n - 1], y = Math.max(0, Math.round(top + box[1] * h / w - 180));
  await rememberBook(ws, file, lesson.title, new Date(), [0, y, 1000, y + 700], bookLessonKey(entry), source);
}

// 不给 Playwright 保存子页元素句柄。切题只点原页入口，开卷自动定位和收卷复位都由舞台完成。
async function exercise({ mode, zone }) {
  const win = document.querySelector('#st-frame').contentWindow, doc = win.document;
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const until = async (test, phase) => {
    const start = performance.now();
    while (!test()) {
      if (performance.now() - start > 10000) throw Error(zone + ' ' + phase + '超时');
      await pause(20);
    }
  };
  const paper = mode === 'paper', key = '[data-zone="' + zone + '"]';
  const entry = doc.querySelector((paper ? '.bk-page-pencil' : '.bk-page-number') + key);
  const panel = (paper ? '.bk-lesson-paper' : '.bk-lesson-guide') + key;
  const first = paper ? ':is(.bk-page-field,[data-paper-cell])' : '.bk-page-action .bk-touch-origin';
  const original = entry.getBoundingClientRect().top, start = performance.now();
  entry.click();
  await until(() => doc.querySelector(panel + ' ' + first), '等待首帧');
  const openMs = Math.round(performance.now() - start), view = doc.querySelector(panel);
  const step = () => view.dataset.step, cue = () => view.querySelector('.bk-page-action .bk-touch-origin');
  const held = mode === 'hold';
  // 这两道积木题的首句有最短停留时间。等待组覆盖整句，与手动走一步的停留时长相近。
  await pause(held ? 4450 : 180);
  let turnMs;
  if (!paper && (step() !== '0' || !cue())) throw Error('未点按就离开第一步');
  if (mode === 'step' || mode === 'interrupt') {
    // 用实际起手圆心发触摸指针事件，手动演示动画与整句停留各有自己的计时。
    const button = cue().closest('button'), box = cue().getBoundingClientRect();
    const clientX = box.x + box.width / 2, clientY = box.y + box.height / 2;
    if (!button.contains(doc.elementFromPoint(clientX, clientY))) throw Error('手动下一步被挡');
    const t = performance.now();
    for (const type of ['pointerdown', 'pointerup']) {
      button.dispatchEvent(new win.PointerEvent(type, { clientX, clientY, pointerId: 7, button: 0,
        pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true }));
    }
    await pause(180);
    if (cue() || step() !== '0') throw Error('未抓到第一步动画中段');
    if (mode === 'step') {
      await until(() => step() === '1' && cue(), '等待第二步');
      turnMs = Math.round(performance.now() - t);
      await pause(420);
      if (step() !== '1' || !cue()) throw Error('第二步没有等待孩子');
    }
  }
  view.querySelector('.bk-page-close').click();
  await until(() => !view.isConnected, '收起');
  const closeMs = Math.round(performance.now() - start);
  await pause(Math.max(350, 2100 - closeMs));
  if (doc.querySelector('.bk-lesson-guide,.bk-lesson-paper') || !entry.isConnected ||
      Math.abs(entry.getBoundingClientRect().top - original) > 1) throw Error('题签未归位');
  return { zone, openMs, turnMs, closeMs, elapsed: Math.round(performance.now() - start) };
}

function state() {
  const doc = window.oldBook.deref();
  return {
    nodes: doc?.querySelectorAll('*').length ?? 0, canvases: doc?.querySelectorAll('canvas').length ?? 0,
    boards: doc?.querySelectorAll('.bk-board').length ?? 0, frames: document.querySelectorAll('#st-frame').length,
    pixels: [...doc?.querySelectorAll('canvas') ?? []].reduce((s, el) => s + el.width * el.height, 0),
  };
}

const service = await pageService(probeDir('cotutor-motion-memory-'), { sandbox: true, mathTextbook: pdf, textbookPreset: false });
let browser;
try {
  await configure(service);
  browser = await playwright.webkit.launch({ executablePath: process.env.WEBKIT_BIN });
  const page = await browser.newPage({ viewport: { width: 744, height: 1047 }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const errors = [], requests = [];
  let bytes = 0;
  page.on('pageerror', e => errors.push(e.message));
  await prepareSquares(page);
  await page.route('**/api/kid/home*', async route => {
    const home = await (await route.fetch()).json();
    await route.fulfill({ json: { ...home, ready: false } });
  });
  await page.route('**/api/kid/textbook/tool?*', async route => {
    const q = new URL(route.request().url()).searchParams, item = tools.get(q);
    requests.push([q.get('id'), q.get('mode')]);
    if (!item) {
      errors.push('未授权的教具');
      return route.fulfill({ status: 403 });
    }
    if (item.source) bytes += Buffer.byteLength(item.source);
    return route.fulfill({ json: item });
  });
  await page.goto(service.base);
  await page.locator('.tab[data-tutor=math-tutor]').tap();
  const meter = await startMemory({ playwright, page, scenario: 'motion' });
  await page.locator('.pc.front[data-tutor=math-tutor] .home-textbook').tap();
  await page.waitForFunction(ids => {
    const doc = document.querySelector('#st-frame')?.contentDocument;
    return ids.every(id => doc?.querySelector('.bk-page-number[data-zone="' + id + '"]'));
  }, questions);
  await page.evaluate(() => { window.oldBook = new WeakRef(document.querySelector('#st-frame').contentDocument); });
  await wait(2500);
  assert.equal(requests.length, 0);
  await meter.mark('ready', { group, mode, rounds, rest, source, pack: pack.sha256, ...await page.evaluate(state) });
  for (let index = 1; index <= rounds; index++) {
    const zone = questions[(index - 1) % questions.length], at = requests.length;
    const action = await page.evaluate(exercise, { mode, zone });
    const calls = requests.slice(at);
    assert.ok(calls.some(([id, purpose]) => id === zone && purpose === (mode === 'paper' ? 'answer' : 'guide')));
    assert.ok(calls.every(([id]) => id === zone));
    assert.deepEqual(errors, []);
    await meter.mark('round', { index, ...action, toolCalls: requests.length, sourceBytes: bytes, ...await page.evaluate(state) });
  }
  for (const phase of ['book', 'home']) {
    if (phase === 'home') {
      await page.locator('#st-x').tap();
      await page.locator('#st-frame').waitFor({ state: 'detached' });
    }
    await meter.mark(phase);
    let previous = 0;
    for (const index of new Set([10, Math.min(rest, 30), rest])) {
      await wait((index - previous) * 1000);
      const counts = await page.evaluate(state);
      await meter.mark(phase + 'Rest', { index, ...counts });
      if (phase === 'home') assert.equal(counts.frames + counts.boards + counts.canvases, 0);
      previous = index;
    }
  }
  assert.deepEqual(errors, []);
  await meter.finish();
} finally {
  await browser?.close();
  await service.close();
}
