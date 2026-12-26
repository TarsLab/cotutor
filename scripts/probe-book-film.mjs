#!/usr/bin/env node
/**
 * 在临时家庭验统编语文二上「画里读」。只给《望庐山瀑布》装片，合篇里的另一首不能误用。
 * 加 --canvas 同时装互动包和成片，只进单篇验互动、切换和退出。否则验合篇和单篇的普通视频。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-film.mjs --pdf <原书> --pack <整册分块> --film <MP4> [--canvas <JSON>] [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), film = opt('--film'), bundle = opt('--canvas');
const engine = opt('--browser') ?? 'webkit', out = opt('--out');
if (!pdf || !pack || !film || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--pack、--film 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const body = readFileSync(pack, 'utf8'), { source, pages } = JSON.parse(body).content;
const temp = probeDir('cotutor-film-');
const service = await pageService(temp, { sandbox: true, chineseTextbook: resolve(pdf), textbookPreset: false });
let browser, page;
async function shot(name) {
  if (!out || !page) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + name + '.png') });
}
function watchCanvasAudio() {
  // 静音只加在最终输出前，保留播放时钟、原始音量和两路水声的混音。
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...args) {
    if (this instanceof AudioBufferSourceNode && this.loop && dest instanceof GainNode) this.waterGain = dest.gain;
    if (!(dest instanceof AudioDestinationNode)) return connect.call(this, dest, ...args);
    const silent = this.context.createGain();
    silent.gain.value = 0;
    connect.call(silent, dest);
    connect.call(this, silent, ...args);
    return dest;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
  // 只数画面打开时起的循环水声和整篇人声，排除实时通话的短音块。
  const sources = window.filmSources = new Set(), start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args);
    if (!document.querySelector('#book-film:not([hidden])') || !(this.loop || this.buffer?.duration > 1)) return;
    sources.add(this);
    this.addEventListener('ended', () => sources.delete(this), { once: true });
  };
  // 主动 stop 后立刻断开节点，ended 可能晚于播放器的状态切换。
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    stop.call(this, when);
    if (when <= this.context.currentTime) sources.delete(this);
  };
}
async function run() {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal(imported.status, 200, await imported.text());
  const ws = loadWorkspace(join(temp, 'service', '.sandbox', 'ws'));
  const dir = join(ws.root, '.cotutor', 'book-films', source.sha256);
  mkdirSync(dir, { recursive: true });
  copyFileSync(film, join(dir, '望庐山瀑布@45.mp4'));
  if (bundle) copyFileSync(bundle, join(dir, '望庐山瀑布@45.canvas.json'));
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const wide = { width: 1133, height: 744 }, tall = { width: 744, height: 1133 };
  page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const errors = [], streams = [];
  page.on('pageerror', e => { if (!/textbook\/pdf.*access control/.test(e.message)) errors.push(e.message); });
  page.on('response', r => { if (r.url().includes('/textbook/film?') && r.url().includes('play=1')) streams.push(r.status()); });
  if (bundle) await page.addInitScript(watchCanvasAudio);
  await page.addInitScript(() => {
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
    // 已播放后才静音，避免掩盖 WebKit 对有声视频的首次点击限制。
    document.addEventListener('playing', e => { if (e.target instanceof HTMLVideoElement) e.target.muted = true; }, true);
    document.addEventListener('ended', e => { if (e.target instanceof HTMLVideoElement) window.filmEnded = true; }, true);
  });
  const stage = page.frameLocator('#st-frame'), reader = page.locator('#reader-film'), video = page.locator('#book-film video');
  const open = async (title, first) => {
    await rememberBook(ws, basename(pdf), title, new Date(), [0, 120, 1000, 820], title + '@' + first, source.sha256);
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    const lines = page.waitForResponse(r => r.ok() && r.url().includes('/api/kid/textbook/lines?'));
    await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first().tap();
    const material = await (await lines).json();
    assert.equal(material.pages[0].n, first);
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
    return material.pages;
  };
  const menu = async (n, available, at) => {
    // 滚完就点头像时，第一次查询就要对应当前诗，不能靠后续查询纠正。
    const response = page.waitForResponse(r => r.url().includes('/textbook/film?') && !r.url().includes('play='));
    if (at) await page.touchscreen.tap(...at);
    else await page.locator('#cv-hold').tap();
    const first = await response;
    assert.equal((await first.json()).available, available, '第 ' + n + ' 页 ' + first.url());
    await page.locator('#st-reader').waitFor();
    assert.equal(await page.locator('#reader-play').textContent(), at ? '从头读' : '朗读');
    await reader.waitFor({ state: available ? 'visible' : 'hidden' });
    console.log(engine, n, at ? '题名' : '老师签', available ? '有画里读' : '只有朗读');
  };
  const locateTitle = async (sheets, n) => {
    const i = sheets.findIndex(p => p.n === n);
    const [l, t, r, b] = pages.find(p => p.page === n).zones.find(z => z.role === 'poem').children[0].rows[0];
    const point = async () => {
      // 舞台倒序插入纸张。分块用完整页的宽高千分比，屏幕上裁过下沿。
      const box = await stage.locator('canvas.bk-page').nth(sheets.length - 1 - i).boundingBox();
      return [box.x + box.width * (l + r) / 2000, box.y + box.width * sheets[i].h / sheets[i].w * (t + b) / 2000];
    };
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await point())[1] - 235 });
    await page.waitForTimeout(400);
    return point();
  };
  const tapTitle = async (sheets, n, available) => menu(n, available, await locateTitle(sheets, n));
  const start = async (button = reader) => {
    await button.tap();
    await page.waitForFunction(() => {
      const v = document.querySelector('#book-film video');
      return v?.currentTime > .35 && v.readyState >= 2 && getComputedStyle(v).opacity === '1';
    });
    assert.ok(await video.evaluate(v => v.videoWidth > 0 && v.playsInline && !v.paused));
  };
  const returned = async () => {
    await page.locator('#book-film').waitFor({ state: 'hidden' });
    assert.equal(await video.count(), 0);
    await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  };
  const interrupt = async () => {
    const hold = await page.locator('#cv-hold').boundingBox();
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down();
    await page.locator('#cv-hold[data-voice^="hold"]').waitFor();
    assert.equal(await page.locator('#book-film video, #film-canvas').count(), 0, '按住老师签时就要停片');
    await page.mouse.up();
  };
  if (bundle) {
    const scene = page.locator('#film-canvas'), canvas = scene.locator('canvas');
    const verses = page.locator('#film-verse button'), toggle = page.locator('#film-toggle'), swap = page.locator('#film-switch');
    const value = key => scene.evaluate((el, k) => Number(el.dataset[k]), key);
    const sound = (water, voice) => page.waitForFunction(([water, voice]) => {
      const active = [...window.filmSources].filter(s => s.context.state !== 'closed');
      return active.length === water + voice && active.filter(s => s.loop).length === water;
    }, [water, voice], { timeout: 2000 });
    const playing = async () => {
      await page.locator('#film-canvas.ready canvas').waitFor();
      await page.waitForFunction(t => Number(document.querySelector('#film-canvas')?.dataset.time) > t + .2, await value('time') || 0);
      await sound(2, 1);
      assert.equal(await toggle.textContent(), '暂停');
      assert.equal(await video.count(), 0);
      assert.equal(await verses.count(), 4);
    };
    const stopped = async () => {
      await sound(0, 0);
      assert.equal(await scene.count(), 0);
      assert.equal(await verses.count(), 0);
    };
    const fromTeacher = async () => {
      await menu(45, true);
      await reader.tap();
      await playing();
    };
    const controls = async () => {
      const missed = await page.locator('#book-film button, #film-distance input').evaluateAll(buttons => buttons.filter(btn => {
        const r = btn.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
          !btn.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }).map(btn => btn.textContent || btn.getAttribute('aria-label')));
      assert.deepEqual(missed, [], '画里读按钮被遮住或落到屏幕外');
    };
    const jump = async i => {
      const before = await value('time');
      await verses.nth(i).tap();
      await page.waitForFunction(i => document.querySelectorAll('#film-verse button')[i]?.getAttribute('aria-current') === 'true', i, { timeout: 1200 });
      await playing();
      assert.ok(await value('time') > before + 1, '点诗句应跳到相应句首');
      assert.equal(await verses.nth(i).getAttribute('aria-current'), 'true');
      assert.equal(await page.locator('#film-verse [aria-current="true"]').count(), 1);
    };
    const drag = async up => {
      const { x, y, width, height } = await canvas.boundingBox(), before = await value('distance');
      await page.mouse.move(x + width / 2, y + height * (up ? .65 : .35));
      await page.mouse.down();
      await page.mouse.move(x + width / 2, y + height * (up ? .35 : .65), { steps: 8 });
      await page.mouse.up();
      await sound(2, 0);
      assert.equal(await toggle.textContent(), '继续');
      const after = await value('distance');
      assert.ok(after >= 0 && after <= 1 && (up ? after > before : after < before), JSON.stringify({ up, before, after }));
      // 留出音量渐变时间。松开后镜头应停住，读取静音输出之前的两路水声。
      await page.waitForTimeout(400);
      assert.equal(await value('distance'), after);
      const gain = await page.evaluate(() => [...window.filmSources].reduce((sum, s) => sum + s.waterGain.value, 0));
      console.log(engine, up ? '上滑拉近' : '下滑拉远', before, '→', after, '水声增益合计', gain);
      return gain;
    };
    await open('望庐山瀑布', 45);
    await fromTeacher();
    await page.waitForTimeout(750);
    await shot('互动横屏');
    await jump(0);
    await page.waitForTimeout(750);
    await toggle.tap();
    await sound(2, 0);
    assert.equal(await toggle.textContent(), '继续');
    const paused = await value('time');
    assert.ok(await canvas.evaluate(async c => {
      const before = c.toDataURL();
      await new Promise(resolve => setTimeout(resolve, 500));
      return c.toDataURL() !== before;
    }), '暂停时水仍在流');
    assert.equal(await value('time'), paused);
    await page.setViewportSize(tall);
    await page.waitForTimeout(400);
    assert.equal(await value('time'), paused);
    await controls();
    await jump(1);
    const near = await drag(true);
    await shot('互动竖屏近景');
    const far = await drag(false);
    assert.ok(near > far, '水声随镜头拉远减弱');
    await shot('互动竖屏远景');
    await toggle.tap();
    await playing();
    await page.setViewportSize(wide);
    await jump(2);
    await controls();
    await page.waitForTimeout(950);
    await shot('互动第三句');
    assert.deepEqual(streams, [], '切到视频前不取视频');
    const at = await value('time');
    await start(swap);
    await stopped();
    await shot('切回视频');
    const position = await video.evaluate(v => v.currentTime);
    assert.ok(position >= at - .1 && position < at + 2, JSON.stringify({ at, position }));
    await swap.tap();
    await playing();
    assert.ok(await value('time') >= position - .1, '切回互动应接上视频进度');
    await page.locator('#film-replay').tap();
    await page.waitForFunction(() => Number(document.querySelector('#film-canvas').dataset.time) < 1.5);
    await playing();
    await page.locator('#film-close').tap();
    await returned();
    await stopped();
    await fromTeacher();
    await jump(3);
    await page.waitForTimeout(1300);
    await shot('互动第四句');
    await returned();
    await stopped();
    await fromTeacher();
    await interrupt();
    await stopped();
    assert.ok(streams.includes(206), '视频支持分段取');
    assert.deepEqual(errors, []);
    console.log(engine, '互动播放、暂停水动、转屏、选句、推拉、重看、切换视频、回课本、播完收起、老师签打断通过');
    return;
  }
  const combined = await open('古诗二首', 44);
  // 只滚动、点老师签，不点题名。来回切换后不能留着另一首的入口。
  for (const n of [44, 45, 44]) {
    await locateTitle(combined, n);
    await menu(n, n === 45);
    await page.locator('#cv-hold').tap();
  }
  await tapTitle(combined, 44, false);
  await page.locator('#cv-hold').tap();
  await tapTitle(combined, 45, true);
  assert.deepEqual(streams, [], '点画里读之前不取视频');
  await start();
  await page.locator('#cv-hold').tap();
  await returned();
  await tapTitle(combined, 45, true);
  await start();
  await interrupt();
  await page.locator('#st-x').tap();
  const single = await open('望庐山瀑布', 45);
  await menu(45, true);
  await shot('老师签');
  await start();
  await page.locator('#film-close').tap();
  await returned();
  await tapTitle(single, 45, true);
  await shot('题名');
  const paper = stage.locator('.bk-paper');
  const before = await paper.boundingBox();
  await start();
  await page.locator('#film-toggle').tap();
  const paused = await video.evaluate(v => v.paused && v.currentTime);
  assert.ok(paused);
  await page.setViewportSize(tall);
  await page.waitForTimeout(400);
  assert.equal(await video.evaluate(v => v.currentTime), paused);
  await shot('暂停竖屏');
  await page.locator('#film-toggle').tap();
  await page.waitForFunction(t => document.querySelector('#book-film video').currentTime > t + .8, paused);
  await page.setViewportSize(wide);
  await page.locator('#film-replay').tap();
  await page.waitForFunction(() => document.querySelector('#book-film video').currentTime < .8);
  await shot('重看横屏');
  await page.locator('#film-close').tap();
  await returned();
  await page.waitForTimeout(400);
  const after = await paper.boundingBox();
  for (const k of ['x', 'y', 'width']) assert.ok(Math.abs(before[k] - after[k]) < 2, JSON.stringify({ before, after }));
  await tapTitle(single, 45, true);
  await start();
  await page.locator('#book-film').waitFor({ state: 'hidden', timeout: 26000 });
  assert.ok(await page.evaluate(() => window.filmEnded), '自然播到片尾才收起');
  await returned();
  assert.ok(streams.includes(206), '视频支持分段取');
  assert.deepEqual(errors, []);
  console.log(engine, '合篇、单篇、题名和老师签入口、老师签打断、暂停继续、转屏、重看、回课本、播完收起通过');
}
try {
  await run();
} catch (e) {
  await shot('排查');
  throw e;
} finally {
  await browser?.close();
  await service.close();
}
