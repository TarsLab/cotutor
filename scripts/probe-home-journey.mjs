#!/usr/bin/env node
/**
 * 首页课景、书签、惯用手和课页合验。在临时家庭导入三科的原件与分块，按真实目录和页序续学。
 * 先打包舞台。原书在相邻 cotutor-textbook。PLAYWRIGHT_CORE=<含 node_modules 的目录>
 * node scripts/probe-home-journey.mjs [--browser webkit|chromium] [--shots 目录]
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookCut, bookSheets } from '../src/chalk/index.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { rememberBook, lastSpot } from '../src/runtime/journal/book-last.ts';
import { bookLessonKey } from '../src/schema/index.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { browser: engine, shots } } = parseArgs({ options: {
  browser: { type: 'string', default: 'webkit' }, shots: { type: 'string' },
} });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 PLAYWRIGHT_CORE 与 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const kb = await import('../../cotutor-textbook/kb2/book.mjs');
const materials = fileURLToPath(new URL('../../cotutor-textbook/教材/小学/', import.meta.url));
const books = [
  { tutor: 'chinese-tutor', folder: '语文/统编版', name: '语文二年级上册-统编版', title: '小蝌蚪找妈妈', scene: 'pond', n: 6 },
  { tutor: 'math-tutor', folder: '数学/人教版', name: '数学二年级下册-人教版', title: '有余数的除法', scene: 'digits', n: 15 },
  { tutor: 'english-tutor', name: kb.title, title: 'Unit 1 Hello again!', scene: 'letters', n: 11 },
];
if (shots) mkdirSync(shots, { recursive: true });
const service = await pageService(probeDir('cotutor-home-journey-'), { sandbox: true });
const wide = { width: 1133, height: 744 }, tall = { width: 744, height: 1133 };
const flat = { width: 844, height: 390 }, phone = { width: 390, height: 844 };
const short = { width: 568, height: 320 }, small = { width: 320, height: 568 };
let browser;
try {
  const ws = loadWorkspace(service.workspace);
  mkdirSync(ws.paths.textbooks, { recursive: true });
  const targets = new Map();
  for (const { tutor, folder, name, title, n } of books) {
    const file = name + '.pdf';
    copyFileSync(folder ? join(materials, folder, file) : kb.pdf, join(ws.paths.textbooks, file));
    await installZonePack(ws, readFileSync(folder ? join(materials, folder, '分块', name + '.zones.json') : kb.packPath, 'utf8'));
    const use = await fetch(service.base + '/api/parent/books/use?' + new URLSearchParams({ file, tutor }), { method: 'PUT' });
    assert.equal(use.status, 200, await use.text());
    const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file);
    const lesson = bookLesson(index, title);
    const sheet = bookSheets(lesson.pages, undefined, bookCut(index.pages)).find(s => s.n === n);
    targets.set(tutor, { index: lesson.pages.findIndex(pg => pg.n === n), entry: bookLessonKey(lesson.entry) });
    const top = sheet.top + 75;
    await rememberBook(ws, file, lesson.title, new Date(), [0, top, 1000, top + 700], targets.get(tutor).entry, index.sha256);
  }
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async key => { if (shots) await page.screenshot({ path: join(shots, engine + '-' + key + '.jpg'), quality: 84 }); };
  const stage = page.frameLocator('#st-frame');
  await page.goto(service.base);
  const check = async (selector, key) => {
    const issue = await page.locator(selector).evaluateAll(els => els.flatMap(el => {
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return width && height && left >= -1 && top >= -1 && right <= innerWidth + 1 && bottom <= innerHeight + 1 && el.contains(hit)
        ? [] : [el.id || el.className];
    }));
    assert.deepEqual(issue, [], key + ' 按钮越界或中心被挡');
  };
  for (const left of [false, true]) {
    if (left) {
      await page.locator('.pc.front .home-who button').tap();
      const [save] = await Promise.all([page.waitForResponse('**/api/kid/mine'), page.locator('#hb-side').tap()]);
      assert.ok(save.ok());
      await page.locator('body.hand-left').waitFor();
      await page.waitForFunction(() => document.querySelector('.pc.front .home-who').getBoundingClientRect().right >= innerWidth - 20);
      await page.emulateMedia({ reducedMotion: 'reduce' });
    }
    const rotations = left ? [small, short, small, wide, tall, wide] : [tall, wide, phone, flat, phone, wide];
    for (const { tutor, name, title, scene, n } of books) {
      const tag = (left ? 'left-' : 'right-') + scene;
      const tab = page.locator('.tab[data-tutor="' + tutor + '"]');
      // 刚点页签就转，等本次重排完成后再查原来的老师和课景。
      await tab.tap();
      const front = page.locator('.pc.front[data-tutor="' + tutor + '"]');
      const art = front.locator('.home-scene.lesson.ready');
      const who = front.locator('.home-who button');
      const picture = async () => {
        await art.waitFor();
        assert.equal(await tab.getAttribute('aria-selected'), 'true');
        assert.ok((await art.locator('img').first().getAttribute('src')).endsWith('/' + scene + '-0.webp'));
        assert.ok(await art.locator('img').evaluateAll(els => els.every(el => el.complete && el.naturalWidth)));
        assert.equal((await who.boundingBox()).x > page.viewportSize().width / 2, left);
      };
      for (const size of rotations) {
        await page.setViewportSize(size);
        await page.waitForTimeout(430);
        await shot(tag + '-' + size.width);
        await picture();
        await check('.pc.front .home-who button, .pc.front .home-textbook, .tab.front, #mine-btn', tag + size.width);
      }
      // 大书封面和课景是同一个入口。点景，返回时焦点应落在封面。
      await art.tap({ position: { x: 640, y: 158 } });
      await stage.locator('.bk-board[data-phase=ready]').waitFor();
      await page.locator('#book-opening').waitFor({ state: 'detached' });
      const target = targets.get(tutor);
      for (const size of [wide, ...rotations]) {
        await page.setViewportSize(size);
        await page.waitForTimeout(380);
        await shot(tag + '-in-' + size.width);
        assert.ok((await page.locator('#st-ttl').textContent()).includes(title));
        assert.equal((await page.locator('#cv-hold').boundingBox()).x > size.width / 2, left);
        await check('#st-x, #st-toc, #st-nav button:not([hidden]), #cv-hold', tag + '-in-' + size.width);
        // 课名相同也可能落在另一页，按画布的纸面顺序核对真实可见页。
        const centered = await stage.locator('canvas.bk-page').evaluateAll(els => els
          .map(el => el.getBoundingClientRect()).sort((a, b) => a.top - b.top)
          .findIndex(b => b.top <= innerHeight / 2 && b.bottom >= innerHeight / 2));
        assert.equal(centered, target.index, tag + ' 课内第 ' + n + ' 页，窗宽 ' + size.width);
      }
      await page.locator('#st-x').tap();
      await page.locator('#home:not([inert])').waitFor();
      await page.waitForFunction(() => document.activeElement.matches('.pc.front .home-textbook'));
      await page.locator('.pc.front .cv .home-ribbon').waitFor({ state: 'detached' });
      await picture();
      assert.equal((await lastSpot(ws, name + '.pdf')).entry, target.entry);
      console.log('✓', engine, tag, title, 'PDF', n);
    }
  }
  // 用原书首屏的词卡。只暂停第二页取图，让前一页的分块、PDF 渲染和手势仍按真实顺序工作。
  const file = kb.title + '.pdf';
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file);
  const unit = bookLesson(index, 'Unit 2 Back to school');
  await rememberBook(ws, file, unit.title, new Date(), [0, 100, 1000, 800], bookLessonKey(unit.entry), index.sha256);
  await page.route('**/stage/pdf/pdf.min.mjs', route => {
    if (!route.request().frame().parentFrame()) return route.continue();
    return route.fulfill({ contentType: 'text/javascript', body: `
      export * from '/stage/pdf/pdf.min.mjs?original';
      import * as pdf from '/stage/pdf/pdf.min.mjs?original';
      export function getDocument(options) {
        const task = pdf.getDocument(options);
        task.promise.then(doc => {
          const get = doc.getPage.bind(doc);
          let second = 0;
          doc.getPage = async n => {
            // 首次量尺寸，第二次取图。
            if (n === ${unit.pages[1].n} && ++second === 2) await new Promise(resume => window.resumePage = resume);
            return get(n);
          };
        });
        return task;
      }` });
  });
  await page.reload();
  await page.locator('.tab[data-tutor=english-tutor]').tap();
  await page.locator('.pc.front[data-tutor=english-tutor] .home-textbook').tap();
  await stage.locator('.bk-board[data-phase=ready]').waitFor();
  const frame = await (await page.locator('#st-frame').elementHandle()).contentFrame();
  await frame.waitForFunction(() => !!window.resumePage);
  await stage.locator('.en-mark[aria-label="教室里的两种柜子"]').tap();
  const card = stage.locator('.en-study .en-word');
  assert.equal((await card.innerText()).trim(), '翻开词卡');
  await card.tap();
  assert.equal((await card.innerText()).trim(), 'bookcase');
  assert.equal(await stage.locator('.en-mark').count(), 2);
  await frame.evaluate(() => window.resumePage());
  await stage.locator('.en-mark[aria-label="整理书包"]').waitFor({ state: 'attached' });
  assert.equal((await card.innerText()).trim(), 'bookcase');
  await stage.locator('.en-study .en-back').tap();
  await page.locator('#st-x').tap();
  await page.locator('#st-frame').waitFor({ state: 'detached' });
  console.log('✓', engine, '后页未画完就能翻开词卡，后页画完后仍停在原词');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await service.close();
}
