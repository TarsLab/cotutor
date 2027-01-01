#!/usr/bin/env node
/**
 * 用临时家庭验数学检查作业借看课本，口述、老师和点读全走本机替身。先 pnpm run build:stage。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-homework-example.mjs --pdf <人教数学二上.pdf> [--browser webkit|chromium]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { readLearned, setLearned } from '../src/memory/learned.ts';
import { lastSpot } from '../src/runtime/journal/book-last.ts';
import { localDate } from '../src/shared/time.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const file = opt('--pdf'), engine = opt('--browser') ?? 'webkit';
if (!file || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url), 'utf8');
const temp = probeDir('cotutor-example-'), tutor = 'math-tutor';
const transcript = '我写了六八四十八，七八五十四，怎么用前一格检查？想看数花瓣';
const service = await pageService(temp, { tutor, sandbox: true, mathTextbook: resolve(file), transcript, audioMs: 360 });
let browser;
try {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pack });
  assert.equal(imported.status, 200, await imported.text());
  const ws = loadWorkspace(join(temp, 'service', '.sandbox', 'ws'));
  const book = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), basename(file));
  const mark = { page: book.pages.find(p => p.printed === 76).n, y: 1000 };
  const today = localDate(new Date());
  await setLearned(ws.root, book.sha256, mark, today, new Date());
  const spot = await lastSpot(ws, book.file);
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { executablePath: process.env.CHROME_BIN, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio', '--use-mock-keychain'] } : {});
  const landscape = { width: 1133, height: 744 };
  const page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => {
      const ac = new AudioContext(), osc = ac.createOscillator(), dst = ac.createMediaStreamDestination();
      osc.connect(dst); osc.start(); ac.resume().catch(() => {}); return dst.stream;
    };
  });
  await page.goto(service.base + '/?tutor=' + tutor);
  const original = await page.locator('#st-frame').elementHandle();
  const bubble = page.locator('#hw-offer'), teacher = page.locator('#cv-hold[data-reader="例题"]');
  const offer = page.locator('#hw-watch'), play = page.locator('#hw-play'), back = page.locator('#hw-back');
  const layer = page.frameLocator('#hw-scene iframe').locator('.bk-guide');
  await page.locator('#cv-type').tap();
  await page.locator('#typed').fill(transcript);
  await page.locator('#go').tap();
  await offer.waitFor();
  assert.equal(await bubble.locator('.bubble-say').textContent(), '课本里有一道像的。');
  assert.deepEqual(await bubble.locator('button:visible').allTextContents(), ['看例题']);
  assert.equal(await offer.locator('svg').count(), 1);
  for (const size of [{ width: 744, height: 1133 }, { width: 375, height: 812 }, landscape]) {
    await page.setViewportSize(size);
    const r = await bubble.boundingBox(), b = await offer.boundingBox();
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width - 10 && r.y + r.height <= size.height);
    assert.equal(b.height, size.width < 600 ? 52 : 58);
  }
  await page.frameLocator('#st-frame').locator('.bk-view').tap({ position: { x: 680, y: 160 } });
  await bubble.waitFor({ state: 'hidden' });
  await teacher.tap();
  await offer.waitFor();
  assert.deepEqual(await bubble.locator('button:visible').allTextContents(), ['直接给答案', '看例题']);
  await teacher.tap();
  await bubble.waitFor({ state: 'hidden' });
  await teacher.tap();
  const meta = page.waitForResponse(r => r.url().includes('/homework/example?') && r.url().includes('audio=1'));
  await offer.tap();
  assert.ok(!await bubble.isVisible());
  assert.match(await page.locator('#hw-title').textContent(), /第75页/);
  assert.equal((await meta).status(), 200);
  await page.locator('#hw-play:not(:disabled)').waitFor();
  await layer.waitFor();
  assert.equal(await layer.getAttribute('data-method'), '跳八');
  await play.tap();
  assert.equal(await play.textContent(), '继续');
  await page.waitForTimeout(100);
  const paused = await layer.getAttribute('data-fraction');
  for (const size of [{ width: 744, height: 1133 }, { width: 390, height: 844 }, landscape]) {
    await page.setViewportSize(size);
    const r = await page.locator('#hw-example').boundingBox();
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width + 1 && r.y + r.height <= size.height + 1);
    assert.equal(await layer.getAttribute('data-fraction'), paused);
  }
  await play.tap();
  await page.getByText('再看', { exact: true }).waitFor();
  assert.match(await page.locator('#hw-caption').textContent(), /从八再跳八.*？$/);
  assert.equal(await layer.getAttribute('data-step'), '2');
  await play.tap();
  await page.frameLocator('#hw-scene iframe').locator('.bk-guide[data-step="0"]').waitFor();
  await back.tap();
  assert.ok(await original.evaluate(el => el.isConnected));
  assert.ok(!await offer.isVisible());
  await teacher.tap();
  await page.route('**/api/kid/homework/example?**&audio=1', r => r.fulfill({ status: 204 }));
  const silent = page.waitForResponse(r => r.url().includes('/homework/example?') && r.url().includes('audio=1'));
  await offer.tap();
  assert.equal((await silent).status(), 204);
  // 只导入题区的课本沿字幕逐步亮出花朵。等第一朵亮起，再看第二朵有没有跟上，并停在提问处。
  const lights = step => page.frameLocator('#hw-scene iframe')
    .locator(`.bk-guide[data-step="${step}"] .bk-guide-light:not([fill-opacity="0"])`);
  await lights(1).waitFor();
  assert.match(await page.locator('#hw-caption').textContent(), /一朵有八瓣/);
  await lights(2).nth(1).waitFor();
  await page.getByText('再看', { exact: true }).waitFor();
  assert.equal(await lights(2).count(), 2);
  assert.match(await page.locator('#hw-caption').textContent(), /从八再跳八.*？$/);
  await back.tap();
  assert.ok(await original.evaluate(el => el.isConnected));
  assert.deepEqual((await readLearned(ws.root, book.sha256)).line, { place: mark, by: 'hand', on: today });
  assert.deepEqual(await lastSpot(ws, book.file), spot);
  assert.deepEqual(errors, []);
  console.log(engine, '例题气泡、点纸面和老师收起、点读配音、暂停转屏、重播、无声播放、作业原页和「学到这儿」的线全过');
} finally {
  await browser?.close();
  await service.close();
}
