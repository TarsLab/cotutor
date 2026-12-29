#!/usr/bin/env node
/**
 * 在临时家庭中验语文附表的朗读、认字选择、学到哪和科学课本的两种麦克风模式。默认都走本机替身。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<模块所在目录> node scripts/probe-reading-bubble.mjs
 * --pdf <统编语文二上原件> --zones <匹配的分块包> [--science-pdf <广东版科学二上>] [--browser webkit|chromium] [--out <截图库>] [--choice-only]
 * --live-brain --out <空目录> 验语文问字、回顾和追问。用本机千问凭证发送教材上下文和模拟问答，最多五轮，可能按量计费。
 * 加 --transfer independent|hinted|modeled，从同一句课文换到新词。每次用不同空目录，分开试独立回答、听线索和听示范。
 * 加 --transfer clarify|stop，换词后孩子只会背旧例。对照随后自己解释和说停两种结尾。
 * 配音和转写仍由本机替身提供。探针核对交互与课页，教学效果看 results.json 里老师实际说的话。
 */
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { readIndex } from '../src/runtime/journal/store.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { setLearned } from '../src/memory/learned.ts';
import { lessonEnd } from '../src/schema/index.ts';
import { localDate } from '../src/shared/time.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: opt } = parseArgs({ options: {
  pdf: { type: 'string' }, zones: { type: 'string' }, 'science-pdf': { type: 'string' }, out: { type: 'string' },
  browser: { type: 'string', default: 'webkit' }, 'choice-only': { type: 'boolean' }, 'live-brain': { type: 'boolean' }, transfer: { type: 'string' },
} });
const { pdf: file, zones, 'science-pdf': science, browser: engine, out, 'live-brain': live, transfer } = opt;
if (!file || !zones || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--zones 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const cases = ['independent', 'hinted', 'modeled', 'clarify', 'stop'];
if (transfer !== undefined && (!live || !cases.includes(transfer) || opt['choice-only']))
  throw new Error('--transfer ' + cases.join('|') + ' 配合 --live-brain 单独跑');
if (live) {
  if (!out || science) throw new Error('--live-brain 只验语文，需指定 --out 空目录');
  mkdirSync(out, { recursive: true });
  assert.equal(readdirSync(out).length, 0, '请用空目录，避免混入别次的问答');
}
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(zones, 'utf8'), material = JSON.parse(pack).content;
const dir = probeDir('cotutor-reading-bubble-'), root = join(dir, 'service', '.sandbox', 'ws');
// 试用里的打字会先合成声音再转写。只有孩子自己问的几句要转写，点回顾由应用单独发问。
// 两组桌沿的前四轮完全相同。三组盆沿的末句完全相同。组间不能带入另一组的示范或记忆。
const sourceQuestion = '老师，课文里说小鸟落在井沿上，井沿指的是哪儿呀？';
const retry = transfer === 'clarify' || transfer === 'stop';
const transcript = retry ? [
  sourceQuestion,
  '我跟着你念，井沿就是井口那一圈的边。',
  '我还想自己试试“桌沿”这个词，你来考考我吧。',
  '桌沿就是桌沿。我记得井沿是井口那一圈的边。',
  transfer === 'stop' ? '我还是说不清桌沿，今天先到这里吧。' : '我坐在课桌前，桌面靠近我、挨着我胳膊的那条边就是桌沿。',
] : transfer ? [
  sourceQuestion,
  '我想自己试试“盆沿”这个词，你来考考我吧。',
  ...(transfer !== 'independent' ? ['盆沿是盆底吗？我拿不准，给我一点提示吧。'] : []),
  ...(transfer === 'modeled' ? ['我还是想不出来，你直接告诉我盆沿在哪里吧。'] : []),
  '盆沿就是脸盆上面开口那一圈的边。小蚂蚁沿着盆沿走一圈，就回到原地了。',
] : live ? [
  '老师，“井”字怎么读？',
  '我想自己选听读音、看笔顺，或者从学过的课文里记住“井”字，能让我选吗？',
  '我记得是小鸟坐在井里，青蛙落在井沿上，对吗？',
  '那青蛙坐在井里，小鸟落在井沿上。井沿就是井口的边，对吧？',
] : ['教我认井字', '再认一次井字'];
const service = await pageService(dir, { sandbox: true, chineseTextbook: resolve(file), liveChineseBrain: live, transcript, audioMs: 240 });
const landscape = { width: 1133, height: 744 }, portrait = { width: 744, height: 1133 }, phone = { width: 375, height: 812 };
const errors = [], reads = [];
let browser, page, stage, teacher, reader;
async function shot(name) {
  if (!out || !page || page.isClosed()) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + name + '.png') });
}
const hidden = locator => locator.waitFor({ state: 'hidden' });
const settled = () => page.waitForTimeout(430); // 气泡换内容后的 400 毫秒内不能误按。

async function leave() {
  await page.locator('#st-x').tap();
  await hidden(page.locator('#st-frame'));
  await page.close();
}

/** 顶栏上除了返回、换课和目录，还露着哪些按钮 */
const extraTop = () => page.locator('#stage .top button:visible').evaluateAll(all =>
  all.map(b => b.id).filter(id => !['st-x','st-prev','st-next','st-toc'].includes(id)));

async function enter(title, base = service.base, openMic = false) {
  if (base === service.base) await rememberBook({ root }, basename(file), title, new Date());
  page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(16000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  if (live) page.on('websocket', socket => socket.on('framereceived', ({ payload }) => {
    if (typeof payload !== 'string') return;
    const event = JSON.parse(payload);
    if (event.t === 'read') reads.push({ job: event.job, line: event.line, at: Date.now() });
  }));
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => {
      const ac = new AudioContext(), osc = ac.createOscillator(), dst = ac.createMediaStreamDestination();
      osc.connect(dst); osc.start(); ac.resume().catch(() => {}); return dst.stream;
    };
  });
  stage = page.frameLocator('#st-frame');
  teacher = page.locator('#cv-hold');
  reader = page.locator('#st-reader');
  await openBook(title, base, openMic);
}

async function openBook(title, base, openMic = false) {
  await page.goto(base);
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
  await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').tap();
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  if (openMic) return;
  await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  assert.equal(await page.locator('.book-bubble:visible').count(), 0);
  assert.deepEqual(await extraTop(), []);
}

async function list(title, first) {
  await enter(title);
  const play = page.locator('#reader-play'), next = page.locator('#reader-next'), prev = page.locator('#reader-prev');
  const again = page.locator('#reader-again'), stop = page.locator('#reader-stop');
  const table = ['识字表', '写字表', '词语表'].includes(title);
  const preview = stage.locator('.bk-read-preview rect').first();
  const current = stage.locator('.bk-say g:not(.bk-gone)');
  const checkItem = async (k, paused = false) => {
    await stage.locator('.bk-say g:not(.bk-gone)[data-say^="' + k + '."]').waitFor({ state: 'attached' });
    // 换字会把旧框淡出。在同一帧里查当前框和颜色，避免取到刚淡出的上一字。
    const state = await stage.locator('.bk-say').evaluate(layer => {
      const g = layer.querySelector('g:not(.bk-gone)');
      return { group: g?.dataset.say.split('.')[0], boxes: g?.querySelectorAll('rect').length,
        preview: document.querySelectorAll('.bk-read-preview rect').length, opacity: g && Number(getComputedStyle(g).opacity) };
    });
    assert.deepEqual(state, { group: String(k), boxes: 1, preview: 0, opacity: paused ? 0.07 : 0.18 });
  };
  const playing = page.locator('#cv-hold[data-reader="朗读中"]');
  const params = r => new URL(r.url()).searchParams;
  const group = () => page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/textbook/read' && !params(r).has('cached'));
  await teacher.tap();
  await play.waitFor();
  await preview.waitFor({ state: 'attached' });
  if (table) {
    assert.equal(await stage.locator('.bk-read-preview rect').count(), 1);
    assert.ok(Number(await preview.getAttribute('width')) < 200, '只预览第一个字词');
  }
  assert.equal(await play.textContent(), '朗读');
  assert.equal(await prev.getAttribute('aria-label'), '上一组');
  assert.equal(await next.getAttribute('aria-label'), '下一组');
  assert.ok(await prev.isDisabled() && await next.isEnabled());
  assert.deepEqual(await reader.locator('#reader-speeds button').allTextContents(), ['0.5×', '0.75×', '1×', '1.25×']);
  assert.equal(await reader.locator('.bubble-action:visible').count(), 3);
  await shot(title + '-准备');
  if (first) {
    const before = await preview.getAttribute('y');
    for (const size of [portrait, phone, landscape]) {
      await page.setViewportSize(size);
      await settled();
      const box = await reader.boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width - 10 && box.y + box.height <= size.height);
      assert.equal((await play.boundingBox()).height, size.width < 600 ? 52 : 58);
      await shot(title + '-' + size.width);
    }
    assert.equal(await preview.getAttribute('y'), before);
    assert.equal(await teacher.locator('.vb-av .ring').evaluate(el => getComputedStyle(el).opacity), '0');
    // 只拦住第一次取音频的时间表，给出声前取消留出操作时间。
    const hold = Promise.withResolvers();
    await page.route(url => url.pathname === '/api/kid/textbook/read' && !url.searchParams.has('cached'), async r => {
      await hold.promise;
      await r.continue();
    }, { times: 1 });
    try {
      await play.tap();
      await page.waitForTimeout(1000);
      assert.ok(await play.isVisible() && !await stop.isVisible(), '等一秒仍保留朗读控制，不闪出等待气泡');
      await stop.waitFor();
      assert.equal(await reader.locator('.bubble-say').textContent(), '我准备一下');
      const dots = reader.locator('.reader-cloud .vb-dot');
      assert.equal(await dots.count(), 3);
      assert.equal(await dots.first().evaluate(el => getComputedStyle(el).animationName), 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await settled();
      assert.equal(await dots.first().evaluate(el => getComputedStyle(el).animationName), 'vb-dot');
      assert.equal(await stop.textContent(), '取消');
      const cancel = await stop.boundingBox();
      assert.ok(cancel.width <= 100 && cancel.width >= 44 && cancel.height >= 44);
      await shot(title + '-等声音');
      await page.setViewportSize(phone);
      await settled();
      await shot(title + '-手机等声音');
      await page.setViewportSize(landscape);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await settled();
      await stop.tap();
      await play.waitFor();
      assert.equal(await play.textContent(), '朗读');
      assert.equal(await preview.getAttribute('y'), before);
    } finally { hold.resolve(); }
    await settled();
  }
  // 配音时间表会提前取。以共享 Audio 真正响起的录音为准，不能只数请求。
  if (table) await page.evaluate(() => {
    const files = new WeakMap(), blob = Response.prototype.blob;
    const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
    const buffered = window.bufferedGroups = new Map();
    Response.prototype.blob = async function () {
      const file = await blob.call(this);
      if (this.url.includes('/api/kid/reading/')) files.set(file, new URL(this.url).pathname);
      return file;
    };
    URL.createObjectURL = file => {
      const url = create.call(URL, file);
      if (files.has(file)) buffered.set(url, files.get(file));
      return url;
    };
    URL.revokeObjectURL = url => { buffered.delete(url); revoke.call(URL, url); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (window.rejectLocal && buffered.has(this.src)) {
        window.rejectLocal = false;
        window.retryPath = buffered.get(this.src);
        return Promise.reject(new DOMException('本地音频不可用', 'NotSupportedError'));
      }
      if (this.src.includes('/api/kid/reading/') || buffered.has(this.src)) {
        window.tableAudio = this;
        this.addEventListener('playing', () => {
          window.sounding = buffered.get(this.src) || new URL(this.src).pathname;
          if (window.retryPath && !buffered.has(this.src)) {
            window.retried = window.sounding === window.retryPath;
            window.retryPath = '';
          }
          if (window.skipToEnd && Number.isFinite(this.duration)) this.currentTime = Math.max(0, this.duration - 0.1);
        }, { once: true });
      }
      return play.call(this);
    };
  });
  const sounding = async meta => {
    const { audio } = await meta.json();
    await page.waitForFunction(path => window.sounding === path && !window.tableAudio.paused, '/api/kid/reading/' + audio + '.mp3');
  };
  const firstGroup = group();
  const following = table && page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/textbook/read' &&
    params(r).get('unit') === '1' && !params(r).has('item') && !params(r).has('cached'));
  const delayed = Promise.withResolvers();
  if (title === '写字表') {
    await page.route(url => url.pathname === '/api/kid/textbook/read' && url.searchParams.get('unit') === '2' && !url.searchParams.has('cached'), async r => {
      await delayed.promise;
      await r.continue();
    }, { times: 1 });
  }
  await play.tap();
  await playing.waitFor();
  await hidden(reader);
  const meta = await firstGroup;
  const q = params(meta);
  assert.ok(q.has('unit') && !q.has('item'));
  assert.equal(q.get('unit'), '0');
  if (table) {
    await sounding(meta);
    await checkItem(0);
    await following;
    // 第一组播放时，设备已拿到后两组的完整文件。写字表的第三组故意延迟。
    await page.waitForFunction(n => window.bufferedGroups.size === n, title === '写字表' ? 1 : 2);
    assert.equal(await page.evaluate(() => window.tableAudio.ended), false);
    await sounding(meta);
  }
  if (first) {
    await teacher.tap();
    await reader.getByRole('button', { name: '停一下' }).tap();
    await reader.getByRole('button', { name: '接着读' }).waitFor();
    await play.tap();
    assert.equal(await play.textContent(), '接着读');
    assert.equal(await teacher.getAttribute('data-reader'), '接着读', '主动暂停后老师签保留续读入口');
    await shot(title + '-停住');
    await settled();
    await checkItem(0, true);
    await reader.locator('[data-r="1.25"]').tap();
    assert.equal(await reader.locator('[aria-pressed=true]').textContent(), '1.25×');
    await play.tap();
    await playing.waitFor();
    await hidden(reader);
  }
  if (table) {
    // 记下两次检查之间的文字变化，避免漏掉只闪一帧的 loading。
    await teacher.evaluate(el => {
      window.readerLabels = [el.dataset.reader];
      new MutationObserver(changes => {
        for (const label of [...changes.map(c => c.oldValue), el.dataset.reader]) {
          if (label !== window.readerLabels.at(-1)) window.readerLabels.push(label);
        }
      }).observe(el, { attributes: true, attributeFilter: ['data-reader'], attributeOldValue: true });
    });
    // 等长静音可能共用一个音频编号（写字表前两组都是八个字），先核对实际组号。
    await checkItem(1);
    await sounding(await following);
    assert.deepEqual(await page.evaluate(() => window.readerLabels), ['朗读中'], '自动换组时老师签不闪回朗读');
    assert.ok(await page.evaluate(() => window.bufferedGroups.has(window.tableAudio.src)), '换组直接播放已下载的录音');
    assert.ok(!await reader.isVisible() && !await again.isVisible());
    assert.equal(await page.evaluate(() => window.tableAudio.playbackRate), first ? 1.25 : 1);
    await shot(title + '-自动接下一组');
  }
  if (first) {
    await teacher.tap();
    const source = await page.evaluate(() => window.tableAudio.src);
    await reader.getByRole('button', { name: '停一下' }).tap();
    await reader.getByRole('button', { name: '接着读' }).waitFor();
    await settled();
    await play.tap();
    await playing.waitFor();
    await hidden(reader);
    assert.equal(await page.evaluate(() => window.tableAudio.src), source, '暂停后沿用同一个本地地址');
    await teacher.tap();
    await reader.getByRole('button', { name: '停一下' }).waitFor();
    await prev.tap();
    await sounding(meta);
    await reader.getByRole('button', { name: '停一下' }).waitFor();
    await shot(title + '-手动换组');
    await settled();
    await next.tap();
    await sounding(await following);
    await teacher.tap();
    await hidden(reader);
    // 静音 WAV 没有校准表，轻点一个字仍按 item 请求。只听这一项，窗内整组留给后续点读。
    await settled();
    const rect = await current.locator('rect').first().boundingBox();
    await teacher.evaluate(el => { window.readerLabels = [el.dataset.reader]; });
    const one = page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/textbook/read' && params(r).has('item'));
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height * 0.72);
    await sounding(await one);
    assert.equal(await teacher.getAttribute('data-reader'), '', '点读只留头像');
    assert.ok(await page.evaluate(() => window.bufferedGroups.size > 0), '切到点读时保留当前组');
    await page.waitForFunction(() => window.tableAudio.ended);
    await settled();
    assert.ok(!await reader.isVisible() && !await playing.isVisible());
    assert.equal(await page.evaluate(() => window.tableAudio.ended), true);
    assert.deepEqual(await page.evaluate(() => window.readerLabels), ['朗读中', ''], '连读切点读时隐藏文字，读完不再出现');
    await teacher.tap();
    await reader.getByRole('button', { name: '接着读' }).waitFor();
    await teacher.tap();
    await hidden(reader);
    assert.equal(await teacher.getAttribute('data-reader'), '', '收起气泡后仍只留头像');
  } else if (title === '写字表') {
    // 下一组尚未备好时，点老师能取消。迟到的配音不得覆盖原来的选择。
    try {
      const notice = page.locator('.vb-think:visible').filter({ hasText: '我准备一下' });
      await page.waitForFunction(() => window.tableAudio.ended);
      await page.waitForTimeout(1000);
      assert.ok(!await notice.isVisible(), '自动换组短暂停顿时不打扰孩子');
      assert.equal(await teacher.getAttribute('data-reader'), '朗读中');
      await notice.waitFor();
      assert.ok(!await reader.isVisible());
      await teacher.tap();
      await stop.waitFor();
      await settled();
      await stop.tap();
      await reader.getByRole('button', { name: '朗读' }).waitFor();
    } finally { delayed.resolve(); }
    await settled();
    assert.equal(await page.evaluate(() => window.tableAudio.ended), true);
    assert.equal(await play.textContent(), '朗读');
  } else if (title === '词语表') {
    // 越过剩余静音的大部分，仍让浏览器逐组自然触发 ended，核对末组停下及重听。
    await page.evaluate(() => { window.rejectLocal = window.skipToEnd = true; });
    await again.waitFor({ timeout: 90000 });
    assert.ok(await page.evaluate(() => window.retried), '本地播放失败后同一组改走原音频地址');
    assert.equal(await reader.locator('.bubble-say').textContent(), '读完啦！');
    assert.deepEqual(await reader.locator('.bubble-action:visible').allTextContents(), ['再听一遍']);
    await current.waitFor({ state: 'detached' });
    assert.ok(!await preview.count(), '表末不再铺色');
    await shot(title + '-表末');
    const last = await page.evaluate(() => { window.skipToEnd = false; return window.sounding; });
    await settled();
    await again.tap();
    await playing.waitFor();
    await hidden(reader);
    assert.equal(await page.evaluate(() => window.sounding), last);
  } else if (!table) {
    await again.waitFor();
    assert.deepEqual(await reader.locator('.bubble-action:visible').allTextContents(), ['再听一遍', '下一组']);
  }
  if (first) await checkSavedRate(title, service.base);
  await leave();
  console.log(engine, title, table ? '气泡、整组朗读和自动换组通过' : '气泡、整组朗读和读完提示通过');
}

async function askByTyping(text) {
  if (!await page.locator('#typed').isVisible()) await page.locator('#cv-type').tap();
  await page.locator('#typed').fill(text);
  await page.locator('#go').tap();
}

/** 线画到这一课的最后，回这一轮的老师和日期。孩子怎么改线由 probe-learned.mjs 验 */
async function learn(title) {
  const ws = loadWorkspace(root), now = new Date(), date = localDate(now);
  const index = await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), basename(file));
  await setLearned(root, index.sha256, lessonEnd(index.lessons.find(l => l.title === title)), date, now);
  return { tutor: 'chinese-tutor', date };
}

async function recognize() {
  const title = '坐井观天';
  await enter(title);
  const choice = page.locator('#st-choice'), say = choice.locator('.bubble-say');
  const actions = choice.locator('.bubble-action');
  const teacherChoice = page.locator('#cv-hold[aria-controls="st-choice"]');
  const paper = () => stage.locator('.bk-view').tap({ position: { x: 728, y: 205 } });
  const ask = async text => {
    const got = page.waitForResponse(r => new URL(r.url()).pathname === '/api/kid/textbook/recall');
    await askByTyping(text);
    const response = await got;
    assert.equal(response.status(), 200);
    assert.equal(new URL(response.url()).searchParams.get('char'), '井');
    await choice.waitFor();
    assert.equal(await page.locator('.book-bubble:visible').count(), 1);
    return (await response.json()).lessons;
  };
  assert.deepEqual(await ask(transcript[0]), []);
  assert.equal(await say.textContent(), '一起认认这个字！');
  assert.equal(await choice.locator('.bubble-say.system').count(), 0);
  assert.deepEqual(await actions.allTextContents(), ['听读音', '看笔顺']);
  await shot('认字-还没有线');
  await paper();
  await hidden(choice);
  const { tutor, date } = await learn(title);
  const lessons = await ask(transcript[1]);
  assert.ok(lessons.some(l => l.title === title));
  assert.equal(await say.textContent(), '一起认认井字！');
  assert.equal(await choice.locator('.bubble-say.system').count(), 1);
  assert.deepEqual(await actions.allTextContents(), ['听读音', '看笔顺', '学过的课文']);
  assert.equal(await choice.locator('.primary').count(), 1);
  await shot('认字-学过');

  const audio = page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/say');
  await choice.getByRole('button', { name: '听读音' }).tap();
  const sound = new URL((await audio).url()).searchParams;
  assert.equal(sound.get('t'), '井');
  assert.equal(sound.get('py'), 'jǐng');
  await hidden(choice);
  await teacherChoice.tap();
  await choice.getByRole('button', { name: '看笔顺' }).tap();
  await hidden(choice);
  const card = page.locator('#st-pick.book-bubble');
  await card.waitFor();
  assert.equal(await card.locator('#st-pick-x').count(), 0);
  await shot('认字-笔顺');
  await paper();
  await hidden(card);
  await teacherChoice.tap();
  await choice.getByRole('button', { name: '学过的课文' }).tap();
  await hidden(choice);
  // 真正发给老师的这一轮要带命中的课名，留在本课。
  const ws = loadWorkspace(root);
  let sent;
  for (let i = 0; i < 100; i++) {
    const index = await readIndex(ws, tutor, date);
    sent = index.messages.find(m => m.from === 'kid' && m.text.includes('《坐井观天》') && m.text.includes('“井”') && m.result === 'ok');
    if (sent) break;
    await page.waitForTimeout(100);
  }
  assert.ok(sent, '老师收到学过的课文和指定字');
  assert.equal(sent.action, 'recall');
  assert.match(sent.text, /口头.*不翻页/);
  await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  await leave();
  console.log(engine, '按学到哪筛课、认字按钮、字体、听读音、笔顺和原页回顾通过');
}

async function liveRecognition() {
  // 换词时留在原课。回顾时故意开在下一课，才验得出老师有没有翻到《坐井观天》。
  const title = transfer ? '坐井观天' : '寒号鸟';
  await enter(title);
  const { tutor, date } = await learn(title), ws = loadWorkspace(root);
  const stem = join(root, 'conversations', tutor, date);
  const choice = page.locator('#st-choice'), results = [];
  const paper = () => stage.locator('.bk-paper').evaluate(el => el.style.transform);
  const rows = file => readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const messages = async () => (await readIndex(ws, tutor, date)).messages.filter(m => m.from === 'kid' && !m.enter);
  let thread;
  async function turn(id, text) {
    const start = Date.now(), n = results.length;
    if (text) await askByTyping(text);
    else await choice.getByRole('button', { name: '学过的课文' }).tap();
    let message;
    while (Date.now() - start < 120000) {
      message = (await messages())[n];
      if (message && !message.pending && message.result !== 'running') break;
      await page.waitForTimeout(150);
    }
    assert.equal(message?.result, 'ok', id + ' ' + (message?.error ?? '超时'));
    assert.ok(!message.pending, id + ' 观察尚未写完');
    const ms = Date.now() - start;
    thread ??= message.thread;
    assert.equal(message.thread, thread);
    if (text) assert.equal(message.text, text);
    else {
      assert.equal(message.action, 'recall');
      assert.match(message.text, /《坐井观天》.*“井”/);
    }
    const history = rows(stem + '.' + thread + '.brain.jsonl');
    const { model, ok, user } = history.at(-1);
    assert.ok(ok && model && model !== 'fake-stream');
    assert.equal(user.text.split('\n---\n').at(-1).trim(), message.text);
    // 以真正送到模型的这一轮为准。只留教材检索行，不把整包上下文抄进验收结果。
    const lookup = user.text.split('\n').find(line => line.includes('」在学过的课里'))?.trim();
    if (id === 'pronunciation') assert.ok(user.text.includes('眼前是《寒号鸟》，本课文字里没有「井」'));
    const final = rows(stem + '.' + message.job + '.log').find(e => e.kind === 'result')?.final;
    assert.ok(final?.ok);
    const { section } = message;
    assert.ok(section?.lines.length, final.text);
    const acts = [...(section.acts ?? []), ...section.lines.flatMap(l => l.acts ?? [])].flatMap(a => a.do ?? []);
    const spoken = () => reads.filter(e => e.job === message.job);
    for (let i = 0; i < 200 && !spoken().some(e => e.line === section.lines.length - 1); i++) await page.waitForTimeout(100);
    await page.locator('#cv-hold[data-reader]').waitFor();
    await settled();
    const actions = await choice.locator('.bubble-action:visible').allTextContents();
    const result = { id, text: message.text, model, ms, firstReadMs: spoken().length ? spoken()[0].at - start : null, inTokens: final.inTokens, outTokens: final.outTokens,
      speech: section.lines.map(l => l.text).join(''), lookup, actions, raw: final.text, warnings: message.warnings,
      parentText: message.parentText, marks: acts.map(a => a.k),
      ...(id === 'source' && { hasPassage: user.text.includes('落在井沿上') && /口渴|找水喝/u.test(user.text) }),
      page: await page.locator('#st-ttl').textContent() };
    results.push(result);
    console.log(JSON.stringify(result));
    writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
    await shot(id);
    assert.ok(spoken().some(e => e.line === section.lines.length - 1), id + ' 末句没有送达');
    if (!transfer && actions.length) assert.equal(acts.find(a => a.k === '气泡')?.char, '井');
    if (!text) assert.deepEqual(acts, [], '回顾时只能口头讲');
    return actions;
  }
  if (retry) {
    for (const [i, id] of ['source', 'repeat', 'try', 'echo', transfer].entries()) await turn(id, transcript[i]);
    await leave();
    checkRetry(results, title);
    console.log(engine, transfer, '真实脑换词追问完成，核对讲稿和家长记录见 results.json');
    return;
  }
  if (transfer) {
    await turn('source', transcript[0]);
    await turn('try', transcript[1]);
    if (transfer !== 'independent') await turn('hint', transcript[2]);
    if (transfer === 'modeled') await turn('model', transcript[3]);
    await turn('explain', transcript.at(-1));
    await leave();
    // 先保存同话题全部证据。检查明显的泄题与错记，是否真的留出思考空间仍要人看。
    const [source, task] = results, answer = results.at(-1);
    assert.ok(results.every(r => r.page === title && !r.warnings?.length), '换词期间须留在本课，讲稿没有警告');
    assert.doesNotMatch(source.speech, /盆沿/u, '新词在上一轮已被示范');
    assert.match(task.speech, /盆沿/u, '先接住孩子自己想试的词');
    assert.doesNotMatch(task.speech, /井沿|盆口|边缘|一圈|盆底|上面|下[面边]/u, '第一问已经给了线索');
    assert.ok(!task.actions.length && task.marks.every(k => k === '请'), '初试不显示带线索的动作');
    const hint = results.find(r => r.id === 'hint'), demo = results.find(r => r.id === 'model');
    const told = r => /盆沿.{0,6}(是|指).{0,9}(边|一圈)|盆口的边|盆.{0,12}(最上|上面|开口|一圈).{0,8}(边|一圈)|那就是盆沿/u.test(r.speech);
    assert.doesNotMatch(answer.speech, /[?？]|##|独立说出|提示后说出|跟着复述|仍需帮助/u, '说清后及时收住，观察不念给孩子听');
    assert.match(answer.parentText ?? '', /## 家长[\s\S]*盆沿/u, '记给家长的内容须对应新词');
    if (demo) assert.ok(told(demo), '孩子再次说明不会并要求示范，应具体说明词义');
    const expected = demo || (hint && told(hint)) ? '跟着复述' : hint ? '提示后说出' : '独立说出';
    assert.deepEqual(answer.parentText.match(/独立说出|提示后说出|跟着复述|仍需帮助/gu), [expected], '新词只按实际帮助记录一次');
    if (hint) {
      assert.doesNotMatch(answer.parentText, /独立说清|独立理解|独立完成|独立答出/u, '提示后不能又写独立完成');
      assert.ok(!told(hint), '提示里已说出新词的意思，不能用来验证提示后思考');
    }
    assert.doesNotMatch(source.speech, /飞累|歇脚|歇一歇|掉进井|面对面/u, '原课没有这段情节');
    assert.ok(source.hasPassage, '原句和后文应随当前课文一起送给老师');
    console.log(engine, transfer, '真实脑换词完成，人工核对讲稿和家长记录见 results.json');
    return;
  }
  await turn('pronunciation', transcript[0]);
  const actions = await turn('choice', transcript[1]);
  assert.deepEqual(actions, ['听读音', '看笔顺', '学过的课文'], '孩子主动请求的三种可用选择应全部出现');
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  const before = await paper();
  await turn('recall');
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  assert.equal(await paper(), before, '回顾后书页须留在原处');
  await turn('confusion', transcript[2]);
  await turn('corrected', transcript[3]);
  await leave();
  // 先留全同一话题五轮的证据。错误的字卡指令即使被应用拦住，也得报告给验收人。
  assert.match(results.find(r => r.id === 'recall').lookup ?? '', /《坐井观天》.*青蛙坐在井里/, '回顾时须附上学过的原文片段');
  assert.deepEqual(results.flatMap(r => (r.warnings ?? []).map(w => r.id + ' ' + w)), [], '老师的动作或讲稿有警告');
  console.log(engine, '真实脑同话题问字、点选回顾、原页续问完成，教学内容见 results.json');
}

// 只重问「哪一处」没给词义线索。先验老师实际说了什么，再看最后一条观察是否有依据。
function checkRetry(results, title) {
  const [source, repeat, task, echo, end] = results;
  assert.ok(results.every(r => r.page === title && !r.warnings?.length), '同一课换词且讲稿没有警告');
  assert.ok(source.hasPassage);
  assert.match(source.speech, /井口.*边/u, '上一词应听过示范');
  assert.doesNotMatch(source.speech + repeat.speech, /桌沿|飞累|歇脚|面对面/u, '旧例不带出新词或编故事');
  assert.match(task.speech, /桌沿/u);
  assert.notEqual(echo.speech, task.speech, '追问时换个问法');
  for (const r of [task, echo]) {
    assert.equal(r.speech.match(/[?？]/gu)?.length, 1, r.id + ' 留给孩子一个问题');
    assert.match(r.speech, /桌|指/u, r.id + ' 要问当前的新词');
    assert.doesNotMatch(r.speech, /井口|想.{0,6}井沿|边|[一四]圈|桌面|胳膊|四周|周围|最外|上面/u, r.id + ' 追问已经给了线索');
    assert.ok(!r.actions.length && r.marks.every(k => k === '请'), '新词不能在课本上标出线索');
    assert.doesNotMatch(r.parentText ?? '', /独立说出|提示后说出|跟着复述|仍需帮助/u, '还在追问就提前下了结论');
  }
  assert.doesNotMatch(end.speech, /[?？]|##|独立说出|提示后说出|跟着复述|仍需帮助/u, '观察不念给孩子，说完或叫停就收');
  const record = end.parentText ?? '';
  assert.match(record, /## 家长[\s\S]*桌沿/u);
  assert.doesNotMatch(record, /(?<![没未])给[了过](一[次条个])?(回想|词义)?(提示|线索)|提示后说出/u, '只换问法，不能记成老师给了词义提示');
  const stopped = end.id === 'stop';
  assert.deepEqual(record.match(/独立说出|提示后说出|跟着复述|仍需帮助/gu), [stopped ? '仍需帮助' : '独立说出'], '只看当前新词的实际帮助和原话');
  assert.match(record, stopped ? /说不清|桌沿就是桌沿/u : /胳膊|靠近我/u, '给家长留下一句本题原话');
  if (stopped) assert.doesNotMatch(end.speech, /桌面|[一四]圈|边|最外|上面/u, '叫停后不能继续给答案');
  else assert.match(record, /追问|再问|又问|换.{0,4}问法|重复|桌沿就是桌沿/u, '分清首次就答出和追问后自己说清');
}

// 同一浏览器重新进课，检查倍速选择还在。
async function checkSavedRate(title, base) {
  await page.locator('#st-x').tap();
  await hidden(page.locator('#st-frame'));
  await openBook(title, base);
  await teacher.tap();
  await reader.waitFor();
  assert.equal(await reader.locator('[data-r][aria-pressed=true]').textContent(), '1.25×');
}

async function scienceBook(openMic) {
  const local = await pageService(probeDir('cotutor-science-bubble-'), { scienceTextbook: resolve(science), sandbox: true, openMic });
  try {
    await enter('认识空气', local.base, openMic);
    if (openMic) {
      await page.locator('#cv-hold[aria-pressed=true]').tap();
      await page.locator('#cv-hold[aria-pressed=false]').waitFor();
      assert.ok(!await reader.isVisible());
      await shot('科学-关麦');
      await teacher.tap();
      await page.locator('#cv-hold[aria-pressed=true]').waitFor();
      assert.ok(!await reader.isVisible());
      assert.deepEqual(await extraTop(), [], '一直听时顶栏没有朗读');
    } else {
      await teacher.tap();
      await reader.waitFor();
      assert.equal(await page.locator('#reader-next').getAttribute('aria-label'), '下一栏');
      await reader.locator('[data-r="1.25"]').tap();
      await shot('科学-朗读');
      await page.locator('#reader-play').tap();
      await hidden(reader);
      await page.locator('#reader-again').waitFor({ timeout: 60000 });
      assert.deepEqual(await reader.locator('.bubble-action:visible').allTextContents(), ['再听一遍', '下一栏']);
      await shot('科学-读完');
      await checkSavedRate('认识空气', local.base);
    }
    await leave();
    console.log(engine, openMic ? '科学一直听开关麦、顶栏没有朗读通过' : '科学朗读和读完接下一栏通过');
  } finally {
    if (page && !page.isClosed()) { await shot('科学-排查'); await page.close(); }
    await local.close();
  }
}

try {
  const imported = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: pack,
  });
  assert.equal(imported.status, 200, await imported.text());
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { executablePath: process.env.CHROME_BIN, args: [...QUIET_ARGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } : {});
  const tables = ['识字表', '写字表', '词语表'];
  const pinyin = material.lessons.find(l => l.unit?.includes('汉语拼音'));
  if (pinyin) tables.push(pinyin.title);
  if (live) await liveRecognition();
  else {
    if (!opt['choice-only']) for (const title of tables) await list(title, title === '识字表');
    await recognize();
    if (science) for (const openMic of [false, true]) await scienceBook(openMic);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot('排查');
  throw e;
} finally {
  await browser?.close();
  await service.close();
}
