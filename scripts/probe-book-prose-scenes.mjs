#!/usr/bin/env node
/**
 * 临时家庭验语文二上三篇课文的动景。走原书、讲稿导入、点读和跨页高亮，不写家里的教材或缓存。
 * 默认用 pageService 的本机静音配音替身（每字 150ms）。--peaks-words 可带《黄山奇石》的词表和相邻 MP3。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-prose-scenes.mjs
 *   --pdf <原书> --pack <整册分块> --assets <各篇 .canvas.json 所在目录> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { landscapeDepth, landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), assets = opt('--assets'), out = opt('--out');
const engine = opt('--browser') ?? 'webkit', words = opt('--peaks-words');
if (!pdf || !pack || !assets || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--pack、--assets 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const body = readFileSync(pack, 'utf8'), { source, pages } = JSON.parse(body).content;
const lessons = [
  { title: '黄山奇石', n: 47, renderer: 'peaks', sides: ['远看', '走近'], sheets: 2, y: .82, read: 2, turn: 4 },
  { title: '坐井观天', n: 59, renderer: 'well', sides: ['井底', '井外'], sheets: 1, y: .78, read: 5, turn: 7 },
  { title: '雾在哪里', n: 89, renderer: 'haze', sides: ['雾散', '雾浓'], sheets: 2, y: .21, read: 4, turn: 6 },
];
const tall = { width: 744, height: 1133 }, wide = { width: 1133, height: 744 };
const temp = probeDir('cotutor-prose-scenes-');
const service = await pageService(temp, { chineseTextbook: resolve(pdf), textbookPreset: false });
let browser, page;
async function shot(name) {
  if (!out || !page) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + name + '.png') });
}
function observeAudio() {
  localStorage.setItem('kid-mic-ok', '1');
  MediaDevices.prototype.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  // 只在最终输出处静音，仍让两路环境声实际解码、混音和停止。
  const loops = window.loops = new Set();
  const connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start;
  AudioNode.prototype.connect = function (dest, ...args) {
    if (!(dest instanceof AudioDestinationNode)) return connect.call(this, dest, ...args);
    const mute = this.context.createGain();
    mute.gain.value = 0;
    connect.call(mute, dest);
    connect.call(this, mute, ...args);
    return dest;
  };
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args);
    if (!this.loop) return;
    loops.add(this);
    this.addEventListener('ended', () => loops.delete(this), { once: true });
  };
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    stop.call(this, when);
    if (when <= this.context.currentTime) loops.delete(this);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.src.includes('/textbook/read?')) window.bookReading = this;
    this.muted = true;
    return play.call(this);
  };
}
async function run() {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  assert.equal(imported.status, 200, await imported.text());
  const ws = loadWorkspace(join(temp, 'service', 'ws'));
  const dir = join(ws.root, '.cotutor', 'book-films', source.sha256);
  mkdirSync(dir, { recursive: true });
  for (const { title, n } of lessons) {
    const name = title + '@' + n + '.canvas.json';
    copyFileSync(join(assets, name), join(dir, name));
  }
  let recording;
  if (words) {
    const { audio } = JSON.parse(readFileSync(words, 'utf8'));
    assert.match(audio, /^[a-f0-9]{24}\.mp3$/);
    mkdirSync(ws.dirs.tts, { recursive: true });
    for (const file of [basename(words), audio]) copyFileSync(join(dirname(words), file), join(ws.dirs.tts, file));
    recording = basename(audio, '.mp3');
  }
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  page = await browser.newPage({ viewport: tall, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => { if (!/textbook\/pdf.*access control/.test(e.message)) errors.push(e.message); });
  await page.addInitScript(observeAudio);
  const stage = page.frameLocator('#st-frame'), hold = page.locator('#cv-hold'), play = page.locator('#reader-play');
  const animation = page.locator('#reader-animation'), sound = page.locator('#reader-water');
  const art = stage.locator('canvas.bk-landscape'), ink = stage.locator('canvas.bk-landscape-text');
  const bar = page.locator('#landscape-bar'), follow = page.locator('#landscape-follow'), range = page.locator('#landscape-distance');
  const distance = async () => Number(await range.inputValue());
  const pressed = async (b, value) => assert.equal(await b.getAttribute('aria-pressed'), String(value), b.toString());
  const loops = n => page.waitForFunction(n => [...window.loops].filter(s => s.context.state !== 'closed').length === n, n);
  const off = async () => {
    await bar.waitFor({ state: 'hidden' });
    await art.first().waitFor({ state: 'detached' });
    await ink.first().waitFor({ state: 'detached' });
    await loops(0);
  };
  const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
  const slide = async (x, to, y) => {
    if (cdp) {
      const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
      await touch('touchStart', x);
      for (let i = 1; i <= 8; i++) await touch('touchMove', x + (to - x) * i / 8);
      await touch('touchEnd');
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(to, y, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(450);
  };
  const drag = async target => {
    const b = await range.boundingBox();
    await slide(b.x + 12 + (b.width - 24) * await distance() / 1000, b.x + (target ? b.width - 4 : 4), b.y + b.height / 2);
    assert.equal(await distance(), target);
  };
  // 字层须非空，且推拉前后取样点的透明度不变。画层另外取样，防止只有滑杆在动。
  const sample = c => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let alpha = 0, green = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      alpha = (alpha * 31 + data[i + 3]) | 0;
      green = (green * 31 + data[i + 1]) | 0;
    }
    return { alpha, green };
  };
  for (const { title, n, renderer, sides, sheets, y, read, turn } of lessons) {
    const scene = pages.find(p => p.page === n).scene;
    assert.equal(scene.design.renderer, renderer);
    console.log(engine, title, recording && n === 47 ? '原录音' : '本机静音配音替身');
    await rememberBook(ws, basename(pdf), title, new Date(), [0, 0, 1000, 1523], title + '@' + n, source.sha256);
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    const lines = page.waitForResponse(r => r.ok() && r.url().includes('/api/kid/textbook/lines?'));
    await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first().tap();
    assert.equal((await (await lines).json()).pages[0].n, n);
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    await page.locator('#cv-hold[data-reader="朗读"]').tap();
    await animation.waitFor();
    await pressed(animation, false);
    await off();
    const loading = page.waitForResponse(r => r.url().includes('/textbook/film?') && r.url().includes('play=landscape'));
    await animation.tap();
    const data = await (await loading).json();
    assert.equal(data.page, n);
    assert.deepEqual(data.design, scene.design);
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await ink.first().waitFor();
    assert.equal(await ink.count(), sheets);
    assert.equal(await art.count(), sheets);
    assert.deepEqual(await page.locator('#landscape-left, #landscape-right').allTextContents(), sides);
    assert.equal(await sound.textContent(), '环境声');
    await loops(2);
    await shot(title + '-开关');
    await sound.tap();
    await loops(0);
    await pressed(animation, true);
    await sound.tap();
    await loops(2);
    await hold.tap();
    await page.locator('#st-reader').waitFor({ state: 'hidden' });
    if (await distance() === 0) await drag(1000);
    await drag(0);
    await pressed(follow, false);
    const box = await ink.first().boundingBox(), original = await ink.first().evaluate(sample);
    assert.ok(original.alpha);
    const low = await art.first().evaluate(sample);
    await shot(title + '-' + sides[0]);
    await slide(box.x + box.width * .17, box.x + box.width * .85, box.y + box.height * y);
    assert.equal(await distance(), 1000, title + '画上横滑 ' + JSON.stringify(box));
    assert.notEqual((await art.first().evaluate(sample)).green, low.green);
    assert.deepEqual(await ink.first().evaluate(sample), original);
    assert.deepEqual(await ink.first().boundingBox(), box);
    await shot(title + '-' + sides[1]);
    await page.setViewportSize(wide);
    await page.waitForTimeout(850);
    assert.equal(await distance(), 1000);
    await shot(title + '-横屏');
    await page.setViewportSize(tall);
    await page.waitForTimeout(750);
    await follow.tap();
    await pressed(follow, true);
    // 部分横屏分镜锚定插画。回到篇首再点老师签，以免按当前窗口从中间段落起读。
    const top = (await ink.first().boundingBox()).y;
    if (top < 0) {
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: top });
      await page.waitForTimeout(450);
    }
    await hold.tap();
    await animation.tap();
    await off();
    await pressed(animation, false);
    await animation.tap();
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await loops(2);
    const timing = page.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
    await play.tap();
    const { times, end, audio } = await (await timing).json();
    if (n === 47 && recording) assert.equal(audio, recording, '需要命中指定录音');
    const clock = scene.design.clock;
    assert.equal(times.flat().length + 1, clock.marks.length);
    await page.waitForFunction(() => window.bookReading?.currentTime > .2);
    const seek = async k => {
      await page.evaluate(t => { window.bookReading.currentTime = t; }, times[k][0] / 1000 + .1);
      await stage.locator('.bk-say g[data-say^="' + k + '."]:not(.bk-gone)').first().waitFor();
      await page.waitForTimeout(650);
    };
    await seek(read);
    await hold.tap();
    // 可用动景由题名接口异步返回，气泡增高会移动播放键。
    await page.locator('#st-reader[data-content="reading"] #reader-animation').waitFor();
    await page.waitForFunction(() => performance.now() >= document.querySelector('#st-reader').blockedUntil);
    await play.tap();
    await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
    await loops(2);
    const paused = await page.evaluate(() => window.bookReading.currentTime);
    await page.waitForTimeout(500);
    const target = landscapeDepth(landscapeTime(times, 0, end, paused * 1000, clock), clock);
    await page.waitForFunction(d => Math.abs(Number(document.querySelector('#landscape-distance').value) / 1000 - d) < .02, target);
    await play.tap();
    await page.waitForFunction(t => !window.bookReading.paused && window.bookReading.currentTime > t, paused);
    await seek(turn);
    await loops(2);
    await shot(title + '-跨页');
    if (sheets > 1) {
      const second = art.nth(1), b = await second.boundingBox();
      assert.ok(b.y < tall.height && b.y + b.height > 0, '读到下一页应当看见第二幅画');
      await drag(0);
      const low = await second.evaluate(sample);
      await shot(title + '-次页' + sides[0]);
      await drag(1000);
      assert.notEqual((await second.evaluate(sample)).green, low.green);
      await shot(title + '-次页' + sides[1]);
      await follow.tap();
    }
    // 结尾在下一页时仍要看见插画。黄山验日出，井边验最后一次抬升，海岸验猫露面。
    const ending = n === 47 ? times[5][2] : n === 59 ? times[7][5] : times[9].at(-1);
    await page.evaluate(at => { window.bookReading.currentTime = at / 1000; }, ending);
    await page.waitForFunction(t => window.bookReading.currentTime >= t, ending / 1000 + (n === 59 ? 1.22 : .6));
    await page.waitForTimeout(300);
    await bar.waitFor();
    const last = await art.last().boundingBox();
    assert.ok(last.y + last.height > tall.height * .36 && last.y < tall.height, '跨页后仍要看见插画');
    await shot(title + '-随读');
    if (n === 59) {
      await page.waitForFunction(() => Number(document.querySelector('#landscape-distance').value) > 960);
    } else if (n === 89) {
      // 从手动最浓处跳到末句，等滑杆缓动到头。
      await page.waitForFunction(() => document.querySelector('#landscape-distance').value === '0');
    }
    await page.locator('#st-x').tap();
    await off();
    await page.waitForTimeout(650);
    assert.deepEqual(errors, []);
    console.log(engine, title, '开关、横滑、转屏、朗读和跨页通过');
  }
}
try {
  await run();
} catch (err) {
  await shot('动景失败').catch(() => {});
  throw err;
} finally {
  await browser?.close();
  await service.close();
}
