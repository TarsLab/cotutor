/**
 * 人教数学二上第 76 页家庭端换版验收。让孩子在第 58 版写字、圈画、转动右图，
 * 讲解中由另一页唤醒自动更新。继续拼、听、交卷，重进与断网重启再验第 59 版。
 * 走真实页面与本机会员替身。只写临时家庭。配音保留真实解码和播放时钟，扬声器静音。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { sendPaper } from './_book-hand-in.mjs';
import { tapBlank } from './_book-paper-scroll.mjs';
import { closeGuide, prepareSquares, touchCue, writeBlank } from './_book-squares.mjs';
import { startPage76Family } from './_page76-family.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { pdf, base, update, browser: engine = 'chromium', out } } = parseArgs({
  options: Object.fromEntries(['pdf', 'base', 'update', 'browser', 'out'].map(key => [key, { type: 'string' }])),
});
assert.ok(pdf && base && update && process.env.PLAYWRIGHT_CORE && ['chromium', 'webkit'].includes(engine),
  '需要 PLAYWRIGHT_CORE，--pdf 原书 --base 首版目录 --update 新版目录 [--browser chromium|webkit] [--out 截图目录]');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const zone = '76-1.3', sha = data => createHash('sha256').update(data).digest('hex');
function sample(dir, revision) {
  const { content } = JSON.parse(readFileSync(join(dir, 'local.zones.json'), 'utf8'));
  assert.equal(content.revision, revision);
  const { regions, explanation } = content.pages.find(p => p.page === 81).zones[0].children.find(z => z.id === zone);
  const words = explanation.methods.find(m => m.id === '配十').steps[1].say;
  const cues = explanation.follow.entries.find(e => e.hit === '右图').cues;
  return { revision, words, regions, clips: cues.map(text => explanation.audio.clips.find(c => c.textSha256 === sha(text)).sha256) };
}
const first = sample(base, 58), next = sample(update, 59);
assert.notEqual(first.words, next.words);
const tile = '.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]';
const failures = [];
if (out) mkdirSync(out, { recursive: true });
let browser, page, stage, paper, grid, lesson, shotLabel;
const family = await startPage76Family({ pdf, base, update });

async function shot(label) {
  if (out && page && !page.isClosed()) await page.screenshot({ path: join(out, engine + '-' + label + '.png') });
}

async function launch() {
  const origin = family.url;
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
  page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => failures.push(e.message));
  page.on('websocket', ws => { if (new URL(ws.url()).host !== new URL(origin).host) failures.push('非本机连接'); });
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { failures.push('非家庭请求'); return route.abort(); }
    return route.continue();
  });
  await prepareSquares(page);
  // 只记录由跟学 URL 解码、真正播放的非静音音频。预取、备用时钟、交卷提示均不计数。
  await page.addInitScript(() => {
    if (window === window.top) return;
    const raw = new WeakMap(), clips = new WeakMap();
    const read = Response.prototype.arrayBuffer, decode = BaseAudioContext.prototype.decodeAudioData;
    const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
    window.heard = [];
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      if (this.url) {
        const { pathname, searchParams: q } = new URL(this.url);
        if (pathname === '/api/kid/textbook/grid-voice' && !q.has('feedback')) {
          const row = Object.fromEntries(q);
          raw.set(bytes, row);
          void crypto.subtle.digest('SHA-256', bytes).then(h => {
            row.sha = Array.from(new Uint8Array(h), n => n.toString(16).padStart(2, '0')).join('');
          });
        }
      }
      return bytes;
    };
    BaseAudioContext.prototype.decodeAudioData = async function (bytes, ...rest) {
      const clip = raw.get(bytes);
      const buffer = await decode.call(this, bytes, ...rest);
      if (clip) clips.set(buffer, clip);
      return buffer;
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const row = clips.get(this.buffer);
      if (row) row.stopped = true;
      return stop.apply(this, args);
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args), row = clips.get(this.buffer);
      if (row && this.context.state === 'running' && this.buffer.getChannelData(0).some(v => Math.abs(v) > .001)) {
        window.heard.push(row);
        this.addEventListener('ended', () => { row.ended = true; }, { once: true });
      }
      return result;
    };
  });
  await page.goto(origin);
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
  stage = page.frameLocator('#st-frame');
  paper = stage.locator('.bk-grid-paper.bk-page-pad.bk-answer-paper');
  grid = stage.locator('.bk-grid-guide');
  lesson = stage.locator('.bk-square-lesson');
}

const field = i => paper.locator('.bk-page-field[data-cell="81.' + first.regions[i].id + '"]');
const marks = () => paper.locator('.bk-grid-marks').nth(1);
const paths = root => root.locator('path').evaluateAll(list => list.map(p => p.getAttribute('d')));
const grade = () => stage.locator('.bk-square-medal[data-zone="' + zone + '"][data-count="1"]');
const draft = async () => ({ left: await paths(field(0)), middle: await paths(field(1)), marks: await paths(marks()) });
async function drag(from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

async function enter(version, expected) {
  shotLabel = version.revision + ' 进课';
  const generation = family.generation;
  const [lines] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?') && r.ok()),
    page.locator(tile).tap(),
  ]);
  const model = await lines.json();
  assert.equal(model.generation, generation);
  assert.ok(model.practiceZones.includes(zone));
  const sheet = model.pages.find(p => p.n === 81);
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  if (expected) await grade().waitFor();
  // PDF 脚注被裁掉，沿原纸比例投到第三个括号。
  const canvas = stage.locator('canvas.bk-page').first();
  const [x1, y1, x2, y2] = version.regions[2].box;
  const point = async () => {
    const rect = await canvas.boundingBox();
    return { x: rect.x + rect.width * (x1 + x2) / 2000, y: rect.y + rect.width * sheet.h / sheet.w * (y1 + y2) / 2000 };
  };
  if ((await point()).y > 680) {
    await drag({ x: 830, y: 610 }, { x: 830, y: 240 });
    await canvas.evaluate(async el => {
      let y = el.getBoundingClientRect().y, still = 0;
      for (let n = 0; n < 120 && still < 4; n++) {
        await new Promise(requestAnimationFrame);
        const pos = el.getBoundingClientRect().y;
        still = y === pos ? still + 1 : 0;
        y = pos;
      }
    });
  }
  const { x, y } = await point();
  assert.ok(y > 60 && y < 700, '第三空须在屏内 ' + y);
  await page.touchscreen.tap(x, y);
  await paper.waitFor();
  if (expected) {
    assert.deepEqual(await draft(), expected, '已交的原笔、未交的草稿和图上圈画都应保留');
  } else {
    await writeBlank(page, paper, '81.' + version.regions[0].id, '32');
    const box = await marks().boundingBox();
    const y = box.y + box.height * .38;
    await drag({ x: box.x + box.width * .15, y }, { x: box.x + box.width * .73, y });
    assert.equal((await paths(marks())).length, 1);
  }
  await tapBlank(field(2).locator('..'));
  const saved = await draft();
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/kid/textbook/guide?') && new URL(r.url()).searchParams.get('id') === zone),
    paper.locator('.bk-paper-number').tap(),
  ]);
  assert.equal(new URL(response.url()).searchParams.get('generation'), generation);
  const script = await response.json();
  assert.equal(script.methods.find(m => m.id === '配十').steps[1].say, version.words);
  assert.ok(!script.teacher && !script.audio);
  await stage.locator('.bk-grid-guide[data-step="turn"]').waitFor();
  console.log(engine, '进课', version.revision, generation, '原笔', saved.left.length, saved.middle.length, saved.marks.length);
  return saved;
}

async function follow(version, saved, change = false) {
  const generation = family.generation;
  shotLabel = version.revision + ' 右图';
  const before = await grid.evaluate(() => window.heard.length);
  const touch = async target => {
    const { from, gesture } = await touchCue(target);
    assert.equal(gesture, 'tap');
    await page.touchscreen.tap(from.x, from.y);
  };
  await touch(grid);
  await page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.heard.length > n, before);
  if (change) {
    assert.ok(await grid.evaluate((_, n) => !window.heard[n].ended, before), '正在听第一句时开始换版');
    assert.notEqual(await family.advance(), generation);
    await stage.locator('.bk-grid-guide[data-step="move"]').waitFor();
    console.log(engine, '讲解中自动切换到', family.generation);
    for (const [width, height] of [[768, 1024], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await grid.evaluate(el => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await grid.getAttribute('data-step'), 'move');
      await touchCue(grid);
      await shot('课中换版-' + width);
    }
  }
  await stage.locator('.bk-grid-guide[data-step="move"]').waitFor();
  await grid.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true })
    .filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
  const { from, to } = await touchCue(grid);
  await drag(from, to);
  const blank = stage.locator('.bk-square-blank:enabled');
  await blank.waitFor();
  const progress = page.waitForResponse(r => r.url().includes('/grid-grade?') && r.request().method() === 'PUT' &&
    r.request().postDataJSON().help === 'shown', { timeout: 20000 });
  const [shown] = await Promise.all([progress, touch(blank)]);
  assert.ok(shown.ok());
  assert.equal(new URL(shown.url()).searchParams.get('generation'), generation);
  assert.equal(shown.request().postDataJSON().cell, '81.' + version.regions[2].id);
  await stage.locator('.bk-square-lesson[data-ready=true] .bk-square-filled').waitFor({ timeout: 20000 });
  assert.equal(await lesson.locator('.bk-square-filled').last().textContent(), '25');
  const played = await lesson.evaluate((_, n) => window.heard.slice(n), before);
  assert.deepEqual(played.map(row => row.sha), version.clips);
  assert.ok(played.every((row, i) => row.ended && !row.stopped && row.b === family.file && row.zone === zone &&
    row.generation === generation && Number(row.cue) === i), '跟学录音须继续绑定打开时的一代');
  console.log(engine, version.revision, '右图五句录音核对实际播放和摘要通过');
  await closeGuide(page, lesson, paper, true);
  assert.deepEqual(await draft(), saved);
}

async function submit(saved, generation) {
  shotLabel = '旧课交卷';
  await tapBlank(field(0).locator('..'));
  const [response] = await Promise.all([
    page.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
      (!r.ok() || (await r.json()).verdict !== 'pending')),
    sendPaper(paper),
  ]);
  assert.equal(response.status(), 200);
  assert.equal(new URL(response.url()).searchParams.get('generation'), generation);
  assert.equal((await response.json()).verdict, 'correct');
  await grade().waitFor();
  assert.deepEqual(await draft(), saved);
  await writeBlank(page, paper, '81.' + first.regions[1].id, '32');
  const result = await draft();
  assert.equal(result.middle.length, 2);
  return result;
}

async function leave() {
  await paper.locator('.bk-page-close').tap();
  await paper.waitFor({ state: 'hidden' });
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
}

async function closeBrowser() {
  if (page && !page.isClosed()) await page.unrouteAll({ behavior: 'wait' });
  await browser?.close();
}

try {
  await launch();
  const generation = family.generation;
  const saved = await enter(first);
  await follow(first, saved, true);
  const expected = await submit(saved, generation);
  await shot('58-换版后交卷与续写');
  await leave();
  await enter(next, expected);
  await shot('59-重开');
  await follow(next, expected);
  await leave();
  await closeBrowser();
  const installed = family.generation;
  await family.offline();
  assert.equal(family.generation, installed);
  await launch();
  await enter(next, expected);
  await follow(next, expected);
  await shot('59-离线重启');
  await leave();
  assert.equal(family.offlineFetches, 0);
  assert.deepEqual(failures, []);
  console.log(engine, '58 → 59 自动更新，旧课继续、转屏、交卷、重开和断网冷启通过');
} catch (e) {
  await shot('失败-' + shotLabel);
  console.error(engine, shotLabel, failures);
  throw e;
} finally {
  try { await closeBrowser(); }
  finally { await family.close(); }
}
