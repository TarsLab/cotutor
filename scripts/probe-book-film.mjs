#!/usr/bin/env node
/**
 * 在临时家庭验统编语文二上「画里读」。只给《望庐山瀑布》装片，合篇里的另一首不能误用。
 * 加 --canvas 同时装互动包和成片，只进单篇验互动、切换和退出。否则验合篇和单篇的普通视频。
 * 同时加 --landscape 验原页动景，指定《望庐山瀑布》单篇录音的 .words.json，配套 MP3 放在旁边。
 * 另加 --tower <素材包> --tower-words <词表> 验《登鹳雀楼》单篇与合篇切换，第一首只装原页动景。
 * --combined-words <合篇词表> 接着读到第二首，验收第一首镜头和环境声的结束位置。
 * --landscape 需要 --pack 带有本篇的动景设计。逐笔图层取自相邻 cotutor-textbook-guides 或 COTUTOR_GUIDES。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-film.mjs --pdf <原书> --pack <整册分块> --film <MP4> [--canvas <JSON> [--landscape <词表>]] [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { sceneService } from './_scene-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), film = opt('--film'), bundle = opt('--canvas');
const landscape = opt('--landscape'), engine = opt('--browser') ?? 'webkit', out = opt('--out');
const tower = opt('--tower'), towerWords = opt('--tower-words'), combinedWords = opt('--combined-words');
if (combinedWords && !tower) throw new Error('合篇录音验收需要 --tower');
if ((tower || towerWords) && !(landscape && tower && towerWords)) throw new Error('登楼动画需同时传 --landscape、--tower 和 --tower-words');
if (process.argv.includes('--landscape') && (!landscape || !bundle)) throw new Error('原页动画需要 --canvas <JSON> 和 --landscape <词表>');
if (!pdf || !pack || !film || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--pack、--film 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const body = readFileSync(pack, 'utf8'), { source, pages } = JSON.parse(body).content;
const temp = probeDir('cotutor-film-');
// 原页用全新临时家庭，试用界面会把 WebKit 的鼠标拖动当作 Apple Pencil 写字。
const service = landscape
  ? await sceneService(temp, pdf, body, new Map([[45, bundle], ...(tower ? [[44, tower]] : [])]))
  : await pageService(temp, { sandbox: true, chineseTextbook: resolve(pdf), textbookPreset: false });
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
  HTMLMediaElement.prototype.play = function () {
    if (this.src.includes('/textbook/read?')) window.bookReading = this;
    this.muted = true;
    return play.call(this);
  };
  // 只数画面打开时起的循环水声和整篇人声，排除实时通话的短音块。
  const sources = window.filmSources = new Set(), start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args);
    if (!document.querySelector('#book-film:not([hidden]), #landscape-bar:not([hidden])') || !(this.loop || this.buffer?.duration > 1)) return;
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
  if (!landscape) {
    const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    assert.equal(imported.status, 200, await imported.text());
  }
  const ws = service.ws ?? loadWorkspace(join(temp, 'service', '.sandbox/ws'));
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
    console.log(engine, n, at ? '题名' : '老师签', available ? '有画里读' : '无成片');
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
  const sound = (water, voice = 0) => page.waitForFunction(([water, voice]) => {
    const active = [...window.filmSources].filter(s => s.context.state !== 'closed');
    return active.length === water + voice && active.filter(s => s.loop).length === water;
  }, [water, voice], { timeout: 3000 });
  if (landscape) {
    mkdirSync(ws.dirs.tts, { recursive: true });
    const recording = file => {
      const { audio, words } = JSON.parse(readFileSync(file, 'utf8'));
      assert.match(audio, /^[a-f0-9]{24}\.mp3$/);
      for (const f of [basename(file), audio]) copyFileSync(join(dirname(file), f), join(ws.dirs.tts, f));
      return { audio, words };
    };
    const waterfallRead = recording(landscape), towerRead = tower && recording(towerWords);
    const animation = page.locator('#reader-animation'), water = page.locator('#reader-water'), mute = page.locator('#landscape-mute');
    const bar = page.locator('#landscape-bar'), follow = page.locator('#landscape-follow'), range = page.locator('#landscape-distance');
    const overlay = stage.locator('canvas.bk-landscape'), ink = stage.locator('canvas.bk-landscape-text');
    const hold = page.locator('#cv-hold'), play = page.locator('#reader-play');
    const position = () => page.evaluate(() => window.bookReading.currentTime);
    const distance = async () => Number(await range.inputValue());
    const pressed = async (button, on) => assert.equal(await button.getAttribute('aria-pressed'), String(on), button.toString());
    const loaded = [];
    page.on('request', r => {
      if (!r.url().includes('/textbook/film?')) return;
      const mode = new URL(r.url()).searchParams.get('play');
      if (mode) loaded.push(mode);
    });
    const enable = async (n = 45, switching = false) => {
      await animation.waitFor();
      await pressed(animation, false);
      if (!switching) assert.ok(await bar.isHidden() && await overlay.isHidden() && await water.isHidden());
      const response = page.waitForResponse(r => r.url().includes('/textbook/film?') && r.url().includes('play=landscape'));
      await animation.tap();
      const data = await (await response).json(), scene = pages.find(p => p.page === n)?.scene;
      assert.deepEqual(Object.keys(data).sort(), ['design', 'far', 'ink', 'layers', 'near', 'page', 'version']);
      assert.equal(data.page, n);
      assert.deepEqual(data.design, scene.design);
      assert.equal(data.layers.v, 1);
      assert.equal(data.layers.renderer, scene.design.renderer);
      console.log(engine, '已加载随书动景', scene.entry);
      await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
      assert.equal(await range.getAttribute('aria-label'), scene.design.slider.label);
      assert.equal(await page.locator('#landscape-left').textContent(), scene.design.slider.left);
      assert.equal(await page.locator('#landscape-right').textContent(), scene.design.slider.right);
      await overlay.waitFor();
      await ink.waitFor();
      await sound(2);
      await pressed(animation, true);
      await pressed(water, true);
      await pressed(follow, true);
    };
    const off = async () => {
      await bar.waitFor({ state: 'hidden' });
      await overlay.waitFor({ state: 'hidden' });
      await ink.waitFor({ state: 'hidden' });
      await sound(0);
    };
    const startRead = async ({ audio, words }, lengths = [2, 4]) => {
      const timing = page.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
      await play.tap();
      const read = await (await timing).json();
      assert.equal(read.audio, basename(audio, '.mp3'), '必须命中指定录音');
      assert.deepEqual(read.times.map(row => row.length), lengths);
      assert.equal(read.end, words.at(-1).end_time);
      await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
      await page.locator('#st-reader').waitFor({ state: 'hidden' });
      return read;
    };
    const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
    const slide = async (x, to, y = 460) => {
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
      await page.waitForTimeout(100);
    };
    const combined = await open('古诗二首', 44);
    if (tower) {
      await tapTitle(combined, 44, false);
      assert.deepEqual(loaded, [], '打开朗读气泡时不取素材');
      await enable(44);
    } else {
      await menu(44, false);
      assert.ok(await animation.isHidden());
    }
    await hold.tap();
    await locateTitle(combined, 45);
    await menu(45, true);
    assert.deepEqual(loaded, tower ? ['landscape'] : [], '打开朗读气泡时不取素材');
    await enable(45, !!tower);
    await hold.tap();
    await page.locator('#st-x').tap();
    await off();
    // 等离开合篇时的最后一次书页位置上报结束，再设单篇的起点。
    await page.waitForTimeout(650);
    if (combinedWords) {
      const both = recording(combinedWords);
      await open('古诗二首', 44);
      await menu(44, false);
      await enable(44);
      const { times } = await startRead(both, [1, 2, 4, 2, 4]);
      await page.waitForFunction(() => Number(document.querySelector('#landscape-distance').value) > 840, null, { timeout: 18000 });
      const t = await position() * 1000;
      assert.ok(t > times[2][3] && t < times[3][0], '合读在第一首末句登高 ' + t);
      await off();
      await page.waitForFunction(t => !window.bookReading.paused && window.bookReading.currentTime > t, times[3][0] / 1000);
      await page.locator('#st-x').tap();
      await page.waitForTimeout(650);
      console.log(engine, '合读到第二首时登楼动景和环境声收起，继续原录音');
    }
    if (tower) {
      await open('登鹳雀楼', 44);
      await menu(44, false);
      await enable(44);
      assert.equal(await water.textContent(), '环境声');
      await shot('登楼开关');
      const { times } = await startRead(towerRead);
      await stage.locator('.bk-say g[data-say^="1.0"]:not(.bk-gone)').first().waitFor();
      await page.waitForTimeout(700);
      const inFrame = async () => {
        const box = await overlay.boundingBox();
        assert.ok(box.y + box.width * .535 >= 58 && box.y + box.width * 1.1 < wide.height,
          '横屏第一句和楼顶需同时留在窗内 ' + JSON.stringify(box));
      };
      await inFrame();
      await shot('白日依山尽');
      await hold.tap();
      await play.tap();
      await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
      const paused = await position();
      await page.setViewportSize(tall);
      await page.waitForTimeout(450);
      await water.tap();
      await sound(0);
      await pressed(animation, true);
      await water.tap();
      await sound(2);
      await hold.tap();
      await page.waitForTimeout(550);
      // 左下楼顶所在的画框。登高后这一带该露出河湾，原字层在这里应当全透明。
      const roof = c => {
        const data = c.getContext('2d').getImageData(c.width * .16, c.height * .63, c.width * .22, c.height * .08).data;
        let dark = 0, opaque = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3]) opaque++;
          if (data[i + 1] < 145) dark++;
        }
        return { dark, opaque };
      };
      const gains = () => page.evaluate(() => [...window.filmSources].filter(s => s.loop).map(s => s.waterGain.value));
      const low = await gains(), tiles = (await overlay.evaluate(roof)).dark;
      assert.ok(tiles > 1000 && !(await ink.evaluate(roof)).opaque, '楼顶应在动画层，不能印在原字层');
      await shot('登楼楼下');
      const box = await ink.boundingBox();
      await slide(box.x + box.width * .18, box.x + box.width * .8, box.y + box.height * .72);
      await pressed(follow, false);
      assert.equal(await distance(), 1000);
      await page.waitForTimeout(550);
      const high = await gains();
      assert.ok(high[0] < low[0] && high[1] > low[1], JSON.stringify({ low, high }));
      assert.ok((await overlay.evaluate(roof)).dark < tiles * .15, '登高应看见楼后的河湾');
      assert.deepEqual(await ink.boundingBox(), box);
      await shot('登楼楼上');
      const track = await range.boundingBox();
      await slide(track.x + track.width - 12, track.x + 4, track.y + track.height / 2);
      assert.equal(await distance(), 0);
      assert.equal(await position(), paused);
      await follow.tap();
      await hold.tap();
      await play.tap();
      await page.waitForFunction(t => window.bookReading.currentTime > t, times[1][2] / 1000);
      assert.ok(await distance() < 200, '第三句仍在低处');
      await shot('欲穷千里目');
      await page.waitForFunction(() => Number(document.querySelector('#landscape-distance').value) > 900);
      assert.ok(await position() >= times[1][3] / 1000, '第四句随朗读登楼');
      await page.locator('#reader-again').waitFor();
      await hold.tap();
      await page.setViewportSize(wide);
      await page.waitForTimeout(450);
      assert.ok(await distance() > 950, '读完停在楼上');
      await sound(2);
      await inFrame();
      await shot('更上一层楼');
      await page.locator('#st-x').tap();
      await off();
      await page.waitForTimeout(650);
      console.log(engine, '合篇切换、原页登高、随读收镜、转屏和环境声通过，河声和风声增益', low, '→', high);
    }
    const single = await open('望庐山瀑布', 45);
    await menu(45, true);
    await enable();
    await shot('原页动画开关');
    await water.tap();
    await sound(0);
    await pressed(animation, true);
    assert.equal(await mute.getAttribute('aria-label'), '打开水声');
    await water.tap();
    await sound(2);
    const read = await startRead(waterfallRead);
    const lit = stage.locator('.bk-say g:not(.bk-gone)').first();
    await lit.waitFor();
    const begin = await position();
    await mute.tap();
    await sound(0);
    await pressed(mute, false);
    assert.ok(await position() > begin && await lit.isVisible());
    await mute.tap();
    await sound(2);
    assert.equal(await mute.getAttribute('aria-label'), '关闭水声');
    const before = await distance();
    await slide(145, 485);
    await pressed(follow, false);
    const close = await distance();
    assert.ok(close > before);
    await slide(300, 115);
    const far = await distance();
    assert.ok(far < close);
    assert.ok(await page.evaluate(() => !window.bookReading.paused));
    console.log(engine, '画上推拉', before, '→', close, '→', far);
    await follow.tap();
    await pressed(follow, true);
    await page.waitForFunction(() => window.bookReading.currentTime > 4.5);
    await shot('原页横屏朗读');
    await hold.tap();
    await play.tap();
    await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
    const paused = await position();
    await sound(2);
    await page.setViewportSize(tall);
    await page.waitForTimeout(450);
    await page.locator('#reader-speeds [data-r="0.5"]').tap();
    assert.equal(await position(), paused);
    await overlay.waitFor();
    await shot('原页竖屏暂停');
    await hold.tap();
    await page.locator('#st-reader').waitFor({ state: 'hidden' });
    await shot('原页竖屏全景');
    // 顺着原生滑杆拖动，起点对准直径 24px 的滑块。每一次都从当前读数拿位置。
    const track = await range.boundingBox();
    const knob = v => track.x + 12 + (track.width - 24) * v / 1000;
    // 保留一份原字图在浏览器里，逐像素查文字、拼音、页码。字行外不该带进旧山壁和旧屋顶。
    const original = await ink.evaluateHandle(c => c.getContext('2d').getImageData(0, 0, c.width, c.height));
    const rows = pages.find(p => p.page === 45).zones.find(z => z.role === 'poem').children.flatMap(z => z.rows);
    const pageBox = await stage.locator('canvas.bk-page').nth(single.length - 1).boundingBox();
    const inkBox = await ink.boundingBox(), highlight = await lit.boundingBox();
    const visible = pageBox.height / inkBox.height;
    const coverage = await original.evaluate(({ width, height, data }, { rows, visible }) => {
      let count = 0, outside = 0;
      // 课本本身裁掉了原 PDF 最底端的版权行，只查屏上可见部分。
      for (let i = 0; i < width * Math.floor(height * visible); i++) {
        if (!data[i * 4 + 3]) continue;
        count++;
        const x = (i % width) * 1000 / width, y = Math.floor(i / width) * 1000 / height;
        if (x < 150 && y > 900) continue;
        if (!rows.some(([l, t, r, b]) => x >= l - 20 && x <= r + 20 && y >= t - 35 && y <= b + 6)) outside++;
      }
      return { ratio: count / (width * height), outside };
    }, { rows, visible });
    assert.ok(coverage.ratio > .005 && coverage.ratio < .08 && !coverage.outside, JSON.stringify(coverage));
    // 截取真实合成的页面，单看动画画布会漏掉从遮罩底下透出的旧图。
    const { createCanvas, loadImage } = await import('@napi-rs/canvas');
    const samples = [];
    for (const [v, name] of [[0, '远看'], [500, '中景'], [1000, '走近'], [0, '复原']]) {
      const target = v === 500 ? knob(v) : v ? track.x + track.width - 4 : track.x + 4;
      await slide(knob(await distance()), target, track.y + track.height / 2);
      await pressed(follow, false);
      const actual = await distance();
      assert.ok(Math.abs(actual - v) < 15, JSON.stringify({ name, actual, v }));
      await page.waitForTimeout(400);
      const stable = await ink.evaluate((c, old) => {
        if (c.width !== old.width || c.height !== old.height) return false;
        const now = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        // 透明度要求完全一致。RGB 容许一次预乘、反预乘颜色时的舍入误差。
        for (let i = 0; i < now.length; i++) {
          if (Math.abs(now[i] - old.data[i]) > (i % 4 === 3 ? 0 : 1)) return false;
        }
        return true;
      }, original);
      assert.ok(stable, name + '时原字层发生变化');
      assert.deepEqual(await ink.boundingBox(), inkBox, name + '时文字或拼音移动');
      assert.deepEqual(await lit.boundingBox(), highlight, name + '时朗读高亮移动');
      const path = out && join(out, engine + '-原页滑杆' + name + '.png');
      const frame = await loadImage(await page.screenshot({ path }));
      const c = createCanvas(frame.width, frame.height).getContext('2d');
      c.drawImage(frame, 0, 0);
      // iPad mini 竖屏同一视口。取绿色分量区分墨迹和纸色，按字区、村落、瀑布分别比。
      const green = (...box) => c.getImageData(...box).data.filter((_, i) => i % 4 === 1);
      // 取题名和作者之间的空隙，只看字后山石，避开字形与朗读底色。
      samples.push({ rocks: green(259, 254, 220, 34), roofs: green(100, 817, 525, 130), falls: green(598, 391, 52, 225) });
      console.log(engine, name, actual);
    }
    await original.dispose();
    const [distant, middle, nearView, restored] = samples;
    // 统计原来有墨迹、现在没有的位置，水雾的轻微亮度起伏不算移动。
    const moved = (a, b) => a.filter((v, i) => v < 145 && b[i] >= 145).length / a.filter(v => v < 145).length;
    const shifts = samples.slice(1).map(s => moved(distant.roofs, s.roofs));
    console.log(engine, '村落原有深色像素移出比例（中、近、复原）', shifts);
    assert.ok(shifts[0] > .25 && shifts[1] > .25 && shifts[2] < .05, '村落应跟随镜头移动，拉远后回到原位');
    const rocksChanged = s => s.rocks.filter((v, i) => Math.abs(v - distant.rocks[i]) > 15).length / s.rocks.length;
    assert.ok(rocksChanged(middle) > .1 && rocksChanged(nearView) > .1 && rocksChanged(restored) < .05,
      '题名和作者间应透出随镜头移动的山石，拉远后回到原位');
    assert.ok(distant.falls.some((v, i) => Math.abs(v - restored.falls[i]) > 12), '朗读暂停时水流继续');
    assert.equal(await position(), paused);
    await sound(2);
    await follow.tap();
    await pressed(follow, true);
    await hold.tap();
    await play.waitFor();
    await page.setViewportSize(wide);
    await page.waitForTimeout(450);
    await play.tap();
    await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
    await page.waitForFunction(t => window.bookReading.currentTime > t + .15, paused);
    assert.ok(await position() < paused + 1, '接着读从原处继续');
    assert.equal(await page.evaluate(() => window.bookReading.playbackRate), .5);
    await hold.tap();
    // 等异步返回的动画开关排好，避免正好在按下与抬起之间改变倍速按钮位置。
    await water.waitFor();
    await page.locator('#reader-speeds [data-r="1.25"]').tap();
    assert.equal(await page.evaluate(() => window.bookReading.playbackRate), 1.25);
    await hold.tap();
    await page.waitForFunction(() => window.bookReading.currentTime > 8.6);
    const remote = await distance();
    await page.waitForFunction(() => window.bookReading.currentTime > 12);
    assert.ok(await distance() > remote + 200, '飞流直下跟随朗读走近');
    await shot('原页飞流直下');
    await page.waitForFunction(() => window.bookReading.currentTime > 14.5);
    await shot('原页银河');
    await page.locator('#reader-again').waitFor();
    await hold.tap();
    await sound(2);
    const slider = await range.boundingBox();
    await page.touchscreen.tap(slider.x + slider.width * .7, slider.y + slider.height / 2);
    await pressed(follow, false);
    const fixed = await distance();
    assert.ok(fixed > 500);
    const paper = stage.locator('canvas.bk-page').nth(single.length - 1);
    const width = (await paper.boundingBox()).width;
    await page.touchscreen.tap(240, 460);
    await page.touchscreen.tap(240, 460);
    await page.waitForTimeout(500);
    assert.ok((await paper.boundingBox()).width > width * 1.8, '双击放大');
    await slide(145, 485);
    assert.equal(await distance(), fixed, '放大后左右拖动只移动书页');
    await page.touchscreen.tap(240, 460);
    await page.touchscreen.tap(240, 460);
    await page.waitForTimeout(500);
    await tapTitle(single, 45, true);
    await play.tap();
    await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
    await page.waitForFunction(() => window.bookReading.currentTime > .5 && document.querySelector('#st-reader').hidden);
    // 在原页上直接点「遥看」，沿用课本分块的行框而非动画坐标。
    const [l, t, r, b] = pages.find(p => p.page === 45).zones.find(z => z.role === 'poem').children[1].rows[1];
    const box = await paper.boundingBox();
    const y = box.y + box.width * single[0].h / single[0].w * (t + b) / 2000;
    assert.ok(y > 0 && y < wide.height, JSON.stringify({ box, y }));
    await page.touchscreen.tap(box.x + box.width * (l + r) / 2000, y);
    await stage.locator('.bk-say g[data-say^="1.1"]:not(.bk-gone)').waitFor({ timeout: 2500 });
    // 先铺高亮，原播放器重装这一课的录音、定位到句首后才开始播放。
    await page.waitForFunction(t => !window.bookReading.paused && Math.abs(window.bookReading.currentTime - t) < 1,
      read.times[1][1] / 1000, { timeout: 2500 });
    await shot('原页点读第二句');
    await hold.tap();
    const at = await position();
    await animation.tap();
    await off();
    await page.waitForFunction(t => !window.bookReading.paused && window.bookReading.currentTime > t + .4, at);
    assert.ok(await lit.isVisible(), '关动画保留朗读和高亮');
    assert.deepEqual(loaded, Array(combinedWords ? 5 : tower ? 4 : 2).fill('landscape'));
    assert.deepEqual(errors, []);
    console.log(engine, '合篇进出、原页动画、独立水声、原声朗读、高亮、推拉、跟随、变速、转屏、双击放大、原文跳读、关动画保留朗读通过');
    return;
  }
  if (bundle) {
    const scene = page.locator('#film-canvas'), canvas = scene.locator('canvas');
    const verses = page.locator('#film-verse button'), toggle = page.locator('#film-toggle'), swap = page.locator('#film-switch');
    const value = key => scene.evaluate((el, k) => Number(el.dataset[k]), key);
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
