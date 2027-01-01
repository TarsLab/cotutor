#!/usr/bin/env node
/**
 * 数学二上同课新旧题与跨课学习。每个模式独立开临时家庭，WebKit 只从首页读取课页，不留元素句柄。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<含 node_modules 的目录> node scripts/probe-book-session-memory.mjs
 * <数学二上.pdf> [--mode repeat|different|study] [--rounds 3] [--rest 10]。静置和退出各等 rest 秒。
 * repeat / different 每轮三题，study 每轮一次停留、书写、转屏和跨科重进，另需同级教材仓的语文二上。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { buildGuideUnit } from '../src/memory/textbook-guide-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { bookLessonKey } from '../src/schema/index.ts';
import { previewLessonTools } from './_book-lesson-preview.mjs';
import { prepareSquares } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { startMemory } from './_webkit-memory.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  mode: { type: 'string', default: 'repeat' }, rounds: { type: 'string' }, rest: { type: 'string', default: '10' },
} });
const { mode } = values, rounds = Number(values.rounds ?? (mode === 'study' ? 1 : 3)), rest = Number(values.rest);
assert.ok(['repeat', 'different', 'study'].includes(mode));
assert.ok(Number.isInteger(rounds) && rounds > 0 && Number.isInteger(rest) && rest >= 10);
assert.ok(positionals.length === 1 && process.env.PLAYWRIGHT_CORE, '需要数学二上 PDF 和 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const root = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
const pdf = resolve(positionals[0]);
const source = createHash('sha256').update(await readFile(pdf)).digest('hex');
const pack = await buildGuideUnit(resolve(root, 'books/小学/数学/人教版/二年级上册', source, 'units/multiplication-7-9'));
const plans = lessonActivities(pack.content.pages, source);
const portrait = { width: 744, height: 1047 };
// 同一个脚本，每组三题依次为复习、应用、复习，均用一行，分别两格、四格、四格。超过三轮后重走这九题以检查补卷复用。
const batches = [['89-3', '85-2', '90-1'], ['90-2', '85-3', '90-4'], ['90-3', '85-4', '90-5']];
const service = await pageService(probeDir('cotutor-book-session-'), { sandbox: true, mathTextbook: pdf, mathPage: 75 });
let browser;
try {
  const imported = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pack),
  });
  assert.equal(imported.status, 200, await imported.text());
  if (mode === 'study') await chineseBook();
  browser = await playwright.webkit.launch({ executablePath: process.env.WEBKIT_BIN });
  const page = await browser.newPage({ viewport: portrait, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(20000);
  const delivery = { sourceBytes: 0, sources: 0 };
  await previewLessonTools(page, pack.content.pages, plans, delivery);
  await prepareSquares(page);
  await page.route('**/api/kid/home*', async route => {
    const home = await (await route.fetch()).json();
    await route.fulfill({ json: { ...home, ready: false } });
  });
  const errors = [], details = new Set(), requests = { paper: 0, tools: 0, sourceNeeded: 0 };
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    const { pathname, searchParams } = new URL(r.url());
    if (pathname === '/api/kid/textbook/paper') { requests.paper++; details.add(searchParams.get('id')); }
    if (pathname === '/api/kid/textbook/tool') {
      requests.tools++;
      if (!searchParams.has('known')) requests.sourceNeeded++;
    }
  });
  await page.goto(service.base);
  await page.evaluate(() => {
    window.lessonCounts = { shot: 0, view: 0, peek: 0 };
    window.closedScenes = [];
    addEventListener('message', e => {
      if (e.source === document.querySelector('#st-frame')?.contentWindow && Object.hasOwn(window.lessonCounts, e.data?.type))
        window.lessonCounts[e.data.type]++;
    });
  });
  const meter = await startMemory({ playwright, page, scenario: 'session-' + mode });
  const mark = async (phase, extra = {}) => {
    assert.deepEqual(errors, []);
    await meter.mark(phase, {
      ...extra, ...requests, ...delivery, paperIds: details.size,
      ...await page.evaluate(() => {
        const doc = document.getElementById('st-frame')?.contentDocument;
        const sheets = [...doc?.querySelectorAll('canvas.bk-page') ?? []];
        const retired = window.closedScenes.map(r => r.deref()).filter(Boolean);
        return {
          messages: window.lessonCounts, pages: sheets.length, nodes: doc?.querySelectorAll('*').length ?? 0,
          pixels: sheets.reduce((sum, el) => sum + el.width * el.height, 0),
          frontHasBook: !doc ? !!document.querySelector('#home .pc.front .home-textbook') : undefined,
          oldScenes: retired.length,
          oldSurfaces: retired.reduce((n, d) => n + d.querySelectorAll('.bk-board,canvas').length, 0),
        };
      }),
    });
  };
  const enter = async (subject = 'math') => {
    const who = subject + '-tutor';
    await page.locator('.tab[data-tutor="' + who + '"]').evaluate(b => b.click());
    await page.locator('#home:not([inert]) .pc.front[data-tutor="' + who + '"] .home-textbook').tap();
    await page.waitForFunction(math => {
      const d = document.querySelector('#st-frame')?.contentDocument;
      return d?.querySelector('.bk-board[data-phase=ready]') && d.querySelectorAll('canvas.bk-page').length &&
        (!math || d.querySelector('.bk-page-pencil[data-zone="76-1.2"]')) && !document.querySelector('#book-opening');
    }, subject === 'math');
    await wait(2300);
  };
  const exit = async () => {
    await page.evaluate(() => {
      const doc = document.getElementById('st-frame').contentDocument;
      window.closedScenes.push(new WeakRef(doc));
    });
    await page.locator('#st-x').tap();
    await page.locator('#st-frame').waitFor({ state: 'detached' });
    // 跨科时首页可能选中别的老师。核对首页可用，等选中目标科目后在 enter 内检查该老师的课本入口。
    await page.locator('#home:not([inert]) #tabs .tab[data-tutor="math-tutor"]').waitFor();
    await wait(500);
    assert.equal(await page.evaluate(() => window.closedScenes.some(ref =>
      ref.deref()?.querySelector('.bk-board,canvas.bk-page,canvas.bk-sharp'))), false, '旧课页没有拆空');
  };
  await enter();
  await mark('ready', { rounds, rest, source, pack: pack.sha256 });
  if (mode === 'study') {
    await study({ page, enter, exit, mark });
  } else {
    const ids = new Set();
    for (let i = 0; i < rounds; i++) {
      const batch = batches[mode === 'repeat' ? 0 : i % batches.length];
      const actions = [];
      for (const zone of batch) {
        const row = plans[zone].paper.rows;
        assert.ok(row.length === 1 && row[0].cells.length === (zone === batch[0] ? 2 : 4) && row[0].sheet.id === 'sheet-upper-stories', zone);
        ids.add(zone);
        actions.push(await page.evaluate(answer, zone));
      }
      await wait(400);
      await mark('round', { index: i + 1, batch, actions, distinct: ids.size });
      assert.equal(requests.tools, 3 * (i + 1));
      assert.ok(requests.paper <= ids.size, '同一题补卷请求重复');
    }
  }
  for (const phase of ['bookRest', 'homeRest']) {
    if (phase === 'homeRest') await exit();
    let previous = 0;
    for (const index of new Set([10, Math.min(rest, 30), rest])) {
      await wait((index - previous) * 1000);
      await mark(phase, { index });
      previous = index;
    }
  }
  await meter.finish();
} finally {
  await browser?.close();
  await service.close();
}

// 直接从原位打开，保留产品自身的定位和复位，去掉手动滚动距离差异。点题计时只等本题的第一个可点控件。
async function answer(zone) {
  const d = document.getElementById('st-frame').contentDocument;
  const pencil = d.querySelector('.bk-page-pencil[data-zone="' + zone + '"]');
  if (!pencil) throw Error('没有答卷入口 ' + zone);
  const start = performance.now();
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function until(fn) {
    while (!fn()) {
      if (performance.now() - start > 12000) throw Error('答卷未就绪 ' + zone);
      await pause(15);
    }
  }
  pencil.click();
  const selector = '.bk-lesson-paper[data-zone="' + zone + '"]';
  await until(() => d.querySelector(selector + ' .bk-blank-target:enabled'));
  const readyMs = Math.round(performance.now() - start);
  await pause(180);
  const fields = d.querySelectorAll(selector + ' .bk-page-field').length;
  d.querySelector(selector + ' .bk-page-close').click();
  await until(() => !d.querySelector('.bk-lesson-paper'));
  const elapsed = performance.now() - start;
  if (elapsed < 700) await pause(700 - elapsed);
  return { zone, readyMs, fields, elapsed: Math.round(elapsed) };
}

// 语文用同一临时家庭的第二本科目，防止仅点页签、从未进入另一科的课页。
async function chineseBook() {
  const folder = fileURLToPath(new URL('../../cotutor-textbook/教材/小学/语文/统编版/', import.meta.url));
  const name = '语文二年级上册-统编版', file = name + '.pdf', ws = loadWorkspace(service.workspace);
  await copyFile(join(folder, file), join(ws.paths.textbooks, file));
  await installZonePack(ws, await readFile(join(folder, '分块', name + '.zones.json'), 'utf8'));
  const r = await fetch(service.base + '/api/parent/books/use?' + new URLSearchParams({ file, tutor: 'chinese-tutor' }), { method: 'PUT' });
  assert.equal(r.status, 200, await r.text());
  const idx = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file);
  const lesson = bookLesson(idx, '小蝌蚪找妈妈');
  await rememberBook(ws, file, lesson.title, new Date(), [0, 110, 1000, 820], bookLessonKey(lesson.entry), idx.sha256);
}

// 从真实题签进卷，等落笔回显到原页，换一科读完再回来。书签用同一个铅笔的屏幕位置核对。
async function study({ page, enter, exit, mark }) {
  const pencil = zone => '.bk-page-pencil[data-zone="' + zone + '"]';
  const y = zone => page.evaluate(s => document.querySelector('#st-frame').contentDocument
    .querySelector(s).getBoundingClientRect().y, pencil(zone));
  async function center(zone) {
    await page.evaluate(s => {
      const w = document.querySelector('#st-frame').contentWindow, d = w.document;
      const r = d.querySelector(s).getBoundingClientRect();
      d.querySelector('.bk-view').dispatchEvent(new w.WheelEvent('wheel', {
        bubbles: true, deltaY: r.top + r.height / 2 - w.innerHeight / 2,
      }));
    }, pencil(zone));
    await wait(2100);
    assert.ok(Math.abs(await y(zone) - portrait.height / 2) < 70);
  }
  async function doubleTap(zoom) {
    await page.evaluate(() => {
      const w = document.querySelector('#st-frame').contentWindow;
      for (let i = 0; i < 2; i++) for (const phase of ['down', 'up']) {
        w.document.querySelector('.bk-view').dispatchEvent(new w.PointerEvent('pointer' + phase, {
          bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, pointerId: 5,
          button: 0, buttons: phase === 'down' ? 1 : 0, clientX: w.innerWidth / 2, clientY: w.innerHeight / 2,
        }));
      }
    });
    await page.waitForFunction(on => {
      const cv = document.querySelector('#st-frame').contentDocument.querySelector('canvas.bk-sharp');
      return on ? cv.width > 0 && cv.style.display === 'block' : !cv.width && !cv.height;
    }, zoom);
    await wait(500);
  }
  const ink = () => page.evaluate(() => [...document.querySelector('#st-frame').contentDocument.querySelectorAll('.bk-cells path[data-cell]')]
    .map(p => p.dataset.cell + ':' + p.getAttribute('d')));
  for (let index = 1; index <= rounds; index++) {
    await wait(3600);
    await mark('reading', { index });
    // 重进已落在原题，相同视窗按设计不会再发窗图。先实际翻到另一页，再计数。
    if (index > 1) await center('85-1');
    const shots = await page.evaluate(() => window.lessonCounts.shot);
    await center('76-1.2');
    assert.ok(await page.evaluate(() => window.lessonCounts.shot) > shots, '停稳后没有窗图');
    const before = await ink();
    await page.evaluate(s => document.querySelector('#st-frame').contentDocument.querySelector(s).click(), pencil('76-1.2'));
    await page.waitForFunction(() => !!document.querySelector('#st-frame').contentDocument.querySelector('.bk-lesson-paper .bk-blank-target:enabled'));
    await page.evaluate(() => document.querySelector('#st-frame').contentDocument.querySelector('.bk-lesson-paper .bk-blank-target:enabled').click());
    await page.waitForFunction(() => !!document.querySelector('#st-frame').contentDocument.querySelector('.bk-blank-zoom'));
    await wait(400);
    const rect = await page.evaluate(() => {
      const host = document.querySelector('#st-frame'), { x, y } = host.getBoundingClientRect();
      const r = host.contentDocument.querySelector('.bk-blank-zoom').getBoundingClientRect();
      return [x + r.x + .4 * r.width, y + r.y + .32 * r.height, r.width * .09, r.height * .28];
    });
    await page.mouse.move(rect[0], rect[1]);
    await page.mouse.down();
    await page.mouse.move(rect[0] + rect[2], rect[1] + rect[3], { steps: 8 });
    await page.mouse.up();
    await wait(400);
    await page.evaluate(() => document.querySelector('#st-frame').contentDocument.querySelector('.bk-lesson-paper .bk-page-close').click());
    await page.waitForFunction(n => document.querySelector('#st-frame').contentDocument
      .querySelectorAll('.bk-cells path[data-cell]').length > n, before.length);
    const saved = await ink();
    await mark('written', { index, strokes: saved.length });
    await center('85-1');
    await doubleTap(true);
    await mark('zoomed', { index });
    await doubleTap(false);
    for (const size of [{ width: 1047, height: 744 }, portrait]) {
      await page.setViewportSize(size);
      await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, size.width);
      await wait(750);
      assert.deepEqual(await ink(), saved);
    }
    await center('76-1.2');
    const stop = await y('76-1.2');
    await mark('turned', { index });
    await exit();
    await mark('leftMath', { index });
    await enter('chinese');
    assert.match(await page.locator('#st-ttl').innerText(), /小蝌蚪找妈妈/);
    await mark('chinese', { index });
    await exit();
    await mark('leftChinese', { index });
    await enter();
    assert.ok(Math.abs(await y('76-1.2') - stop) < 2, '重进后书签移位');
    assert.deepEqual(await ink(), saved, '重进后原笔改变');
    await mark('round', { index, strokes: saved.length });
  }
}
