#!/usr/bin/env node
/**
 * 在临时家庭点开两页练习册，核对页签、下一格、转屏与翻页后的原笔。只往沙盒写，不提交给老师。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-workbook-paper.mjs [--chromium]
 */
import assert from 'node:assert/strict';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { PRACTICE_BOOK, writePracticeWorkbook } from '../tests/_lecture-workbook.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

if (!process.env.PLAYWRIGHT_CORE) throw new Error('需要 PLAYWRIGHT_CORE');
const engine = process.argv.includes('--chromium') ? 'chromium' : 'webkit';
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const service = await pageService(probeDir('cotutor-workbook-'), { sandbox: true });
let browser;
try {
  // 复用饼干页的图片，给两道题各留一个写数的格。两张图尺寸相同，页码必须随视窗变化。
  const books = loadWorkspace(service.workspace).paths.workbooks;
  writePracticeWorkbook(books);
  const dir = join(books, PRACTICE_BOOK), file = join(dir, 'workbook.json');
  const workbook = JSON.parse(readFileSync(file, 'utf8'));
  copyFileSync(join(dir, '01.png'), join(dir, '02.png'));
  workbook.source.printed = [1, 2];
  workbook.pages = [1, 2].map(n => ({
    ...workbook.pages[0], image: { ...workbook.pages[0].image, file: '0' + n + '.png' },
    zones: [{
      id: 'q' + n, kind: 'problem', label: '第 ' + n + ' 题', box: [0, 0, 1000, 1000],
      regions: [0, 1].map(i => ({ id: 'n' + i, kind: 'write', label: '个数', box: [300 + i * 300, 300, 420 + i * 300, 420] })),
      teacher: { goal: '分饼干', answers: [{ at: ['n0'], ok: ['4'] }] },
    }],
  }));
  writeFileSync(file, JSON.stringify(workbook));

  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const wide = { width: 1133, height: 744 };
  const page = await browser.newPage({ viewport: wide, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem('kid-home-front', 'math-tutor'));
  await page.goto(service.base);
  const tile = page.locator('.pc.front [data-bid^="workbook/"]');
  await tile.tap();
  const stage = page.frameLocator('#st-frame');
  const view = stage.locator('.bk-view');
  const badge = page.locator('#st-ttl .wb-page');
  await stage.locator('.bk-board[data-page-kind=workbook][data-phase=ready]').waitFor();
  await badge.getByText('1 / 2').waitFor();
  assert.equal(await page.locator('#st-ttl .wb-name').innerText(), PRACTICE_BOOK);
  const sheets = await stage.locator('.bk-page').evaluateAll(ns => ns.map(el => el.getBoundingClientRect().toJSON()));
  const sheet = sheets.find(r => r.top < 1);
  await view.tap({ position: { x: sheet.left + sheet.width * .36, y: sheet.top + sheet.height * .36 } });
  const pad = stage.locator('.bk-blank-window'), cell = stage.locator('.bk-blank-zoom');
  await pad.waitFor();
  const id = await cell.getAttribute('data-cell');
  assert.ok(id);
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .65, box.y + box.height * .7, { steps: 10 });
  await page.mouse.up();
  await stage.locator('.bk-blank-clear').waitFor();
  await stage.locator('.bk-blank-next').tap();
  await stage.locator('.bk-blank-zoom:not([data-cell="' + id + '"])').waitFor();
  await view.tap({ position: { x: 280, y: 140 } });
  await pad.waitFor({ state: 'hidden' });
  const mark = stage.locator('.bk-cells path[data-cell="' + id + '"]');
  const path = await mark.getAttribute('d');
  assert.ok(path);
  await badge.waitFor({ state: 'hidden' });
  await view.dispatchEvent('wheel', { deltaY: 1800 });
  await badge.getByText('2 / 2').waitFor();
  await page.setViewportSize({ width: wide.height, height: wide.width });
  const frame = await (await page.locator('#st-frame').elementHandle()).contentFrame();
  await frame.waitForFunction(() => innerWidth < innerHeight);
  await view.dispatchEvent('wheel', { deltaY: -1800 });
  await badge.getByText('1 / 2').waitFor();
  assert.equal(await mark.getAttribute('d'), path);
  await page.setViewportSize({ width: 390, height: 550 });
  await frame.waitForFunction(() => innerWidth === 390);
  const back = await page.locator('#st-x').boundingBox(), number = await badge.boundingBox();
  assert.ok(number.y >= back.y + back.height - 2 && number.x + number.width <= back.x + back.width);
  await page.locator('#st-x').tap();
  await page.locator('#home:not([inert])').waitFor();
  assert.deepEqual(errors, []);
  console.log('✓', engine, '练习册的页签跟随视窗，点格书写、下一格、翻页和转屏保留原笔');
} finally {
  await browser?.close();
  await service.close();
}
