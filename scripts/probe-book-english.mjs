#!/usr/bin/env node
/**
 * 真实孩子端的英语 PDF 点读。临时家庭用一页自制课本和本机静音配音，保留浏览器的播放时钟和 ended。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<模块所在目录> node scripts/probe-book-english.mjs [--browser webkit|chromium]
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { installEnglishBook } from '../tests/_english-book.ts';
import { WORD_MS } from '../tests/_fake-tts.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { browser: engine } } = parseArgs({ options: { browser: { type: 'string', default: 'webkit' } } });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const dir = probeDir('cotutor-english-book-');
const service = await pageService(dir, { sandbox: true });
let browser;
try {
  const ws = loadWorkspace(join(dir, 'service', '.sandbox', 'ws'));
  // 有些教学包只送照片册。临时家庭借用同名课本入口，点读仍走英语老师的 PDF 和声音。
  const activities = join(ws.dirs.agents, 'english-tutor', 'activities');
  const hasPdf = existsSync(join(activities, '英语课本.md'));
  if (!hasPdf) {
    const file = join(activities, '课本.md');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/base: homework\nbook: 英语书\nread: aloud/, 'base: textbook'));
  }
  const { file, title, rows, sents } = await installEnglishBook(ws);
  await rememberBook(ws, file, title, new Date());
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  const errors = [], audio = new Map(), requests = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.on('response', async response => {
    const url = new URL(response.url());
    if (!['/api/kid/textbook/read', '/api/kid/textbook/say'].includes(url.pathname) || url.searchParams.has('audio')) return;
    if (!response.ok()) { errors.push(response.status() + ' ' + url); return; }
    if (url.pathname.endsWith('/read')) requests.push(url.searchParams.get('item'));
    audio.set((await response.json()).audio, url.searchParams);
  });
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => new MediaStream();
    window.plays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/api/kid/reading/')) {
        const track = { audio: new URL(this.src).pathname.split('/').pop().replace('.mp3', '') };
        window.plays.push(track);
        this.addEventListener('pause', () => { track.paused = true; }, { once: true });
        this.addEventListener('playing', () => { track.start = this.currentTime; track.rate = this.playbackRate; }, { once: true });
        this.addEventListener('ended', () => {
          if (track === window.plays.at(-1)) track.end = this.currentTime;
        }, { once: true });
      }
      return play.call(this);
    };
  });
  // 三句都在窗中央。打开课本后只准备配音，不开播，也不提前合成整题。
  const warmed = page.waitForResponse(r => r.url().includes('/api/kid/textbook/read?') && requests.length === 3);
  const stage = page.frameLocator('#st-frame');
  const openBook = async () => {
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="english-tutor"]').tap();
    await page.locator(`.pc.front[data-tutor="english-tutor"] .bt-tile[data-tile="${hasPdf ? 'englishTextbook' : 'textbook'}"]`).tap();
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
    assert.equal(await page.locator('#st-ttl').textContent(), title);
  };
  await openBook();
  await warmed;
  assert.deepEqual(requests.slice().sort(), ['0', '1', '2']);
  assert.equal(await page.evaluate(() => window.plays.length), 0);
  const tap = async i => {
    const box = await stage.locator('canvas.bk-page').boundingBox(), [x1, y1, x2, y2] = rows[i];
    await page.touchscreen.tap(box.x + box.width * (x1 + x2) / 2000, box.y + box.width * (y1 + y2) / 2000);
  };
  const teacher = page.locator('#cv-hold'), reader = page.locator('#st-reader');
  const wait = page.locator('.vb-think:visible').filter({ hasText: '我准备一下' });
  async function played(n, item, complete = true) {
    await page.waitForFunction(({ n, complete }) => {
      const a = window.plays[n - 1];
      return a?.start !== undefined && (!complete || a.end !== undefined);
    }, { n, complete });
    const tracks = await page.evaluate(() => window.plays);
    assert.equal(tracks.length, n, '迟到的声音不能抢播');
    const { audio: id, start, end } = tracks.at(-1);
    const q = audio.get(id);
    assert.equal(q?.get('unit'), '0');
    assert.equal(q.get('item'), item === null ? null : String(item));
    assert.ok(start < 0.15, '从音频开头放');
    if (complete) {
      const text = item === null ? sents.join(' ') : sents[item];
      const want = (text.replace(/\s/g, '').length + 2) * WORD_MS / 1000;
      assert.ok(Math.abs(end - want) < 0.05, '自然播完 ' + text + '，实际 ' + end);
    }
  }

  async function delayed(pattern, test) {
    const hold = Promise.withResolvers();
    await page.route(pattern, async route => {
      await hold.promise;
      await route.continue();
    }, { times: 1 });
    try { await test(); } finally { hold.resolve(); }
  }
  // 时间表已经准备好了。只拦真正播放时请求的声音，模拟接连两次出声很慢。
  async function slowTap(i, show) {
    await delayed('**/api/kid/reading/*.mp3', async () => {
      const request = page.waitForRequest(r => r.url().includes('/api/kid/reading/'));
      await tap(i);
      await request;
      await page.waitForTimeout(1100);
      assert.ok(!await wait.isVisible());
      if (show) await wait.waitFor({ timeout: 1200 });
      else {
        await page.waitForTimeout(800);
        assert.ok(!await wait.isVisible(), '短时间内不重复说等待');
      }
    });
  }
  await slowTap(1, true);
  await played(1, 1);
  assert.ok(!await wait.isVisible() && !await reader.isVisible());
  await slowTap(2, false);
  await played(2, 2);
  // 刚提示过，等整题配音时也要能取消。晚到的整题音频不能自动播放。
  await teacher.tap();
  await reader.locator('[data-r="0.75"]').tap();
  const read = reader.getByRole('button', { name: '朗读' }), stop = page.locator('#reader-stop');
  const whole = page.waitForResponse(r => r.url().includes('/api/kid/textbook/read?'));
  await delayed('**/api/kid/textbook/read?*', async () => {
    await read.tap();
    await stop.waitFor({ timeout: 1200 });
    await page.waitForTimeout(1300);
    assert.ok(!await reader.locator('.bubble-say').isVisible());
    assert.equal(await stop.textContent(), '取消');
    await stop.tap();
    await read.waitFor();
  });
  await whole;
  await page.waitForTimeout(430);
  assert.equal(await page.evaluate(() => window.plays.length), 2);
  await read.tap();
  await played(3, null);
  assert.equal(await page.evaluate(() => window.plays[2].rate), 0.75);
  const again = page.locator('#reader-again');
  await again.waitFor();
  await page.waitForTimeout(430);
  await again.tap();
  await played(4, null, false);
  await tap(1);
  await played(5, 1, false);
  await tap(0);
  await played(6, 0);
  assert.ok(!await reader.isVisible());
  // 插图正在念，改点一句要立即停图。即便新的声音还没装好，也不能听见上一词继续念。
  const sheet = await stage.locator('canvas.bk-page').boundingBox();
  await page.touchscreen.tap(sheet.x + sheet.width * .765, sheet.y + sheet.width * .28);
  await page.waitForFunction(() => window.plays[6]?.start !== undefined);
  const picture = await page.evaluate(() => window.plays[6].audio);
  assert.equal(audio.get(picture)?.get('z'), '1-1.4');
  await tap(1);
  await played(8, 1);
  assert.ok(await page.evaluate(() => window.plays[6].paused && !window.plays[6].end));
  await page.locator('#st-x').tap();
  await page.locator('#st-frame').waitFor({ state: 'hidden' });
  assert.deepEqual(requests.slice(3), [null], '重复点听复用已取到的配音');
  await openBook();
  await teacher.tap();
  await reader.waitFor();
  assert.equal(await reader.locator('[data-r][aria-pressed=true]').textContent(), '0.75×', '重新打开英语课本保留速度');
  assert.deepEqual(errors, []);
  console.log(engine, '英语课本提前准备、单句播完、等待提示和取消、整题朗读、重听与连续切句通过');
} finally {
  await browser?.close();
  await service.close();
}
