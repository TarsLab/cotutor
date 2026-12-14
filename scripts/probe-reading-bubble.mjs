#!/usr/bin/env node
/**
 * 在临时家庭中验语文附表的朗读、认字选择、学校书签和科学课本的两种麦克风模式。配音、老师、转写都走本机替身。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<模块所在目录> node scripts/probe-reading-bubble.mjs
 * --pdf <统编语文二上原件> --zones <匹配的分块包> [--science-pdf <广东版科学二上>] [--browser webkit|chromium] [--out <截图库>] [--choice-only]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { readIndex } from '../src/runtime/journal/store.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const file = opt('--pdf'), zones = opt('--zones'), science = opt('--science-pdf'), engine = opt('--browser') ?? 'webkit', out = opt('--out');
if (!file || !zones || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--zones 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(zones, 'utf8'), material = JSON.parse(pack).content;
const dir = probeDir('cotutor-reading-bubble-'), root = join(dir, 'service', '.sandbox', 'ws');
const transcript = ['教我认井字', '再认一次井字'];
const service = await pageService(dir, { sandbox: true, chineseTextbook: resolve(file), transcript, audioMs: 240 });
const landscape = { width: 1133, height: 744 }, portrait = { width: 744, height: 1133 }, phone = { width: 375, height: 812 };
const errors = [];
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

async function enter(title, base = service.base, openMic = false) {
  if (base === service.base) await rememberBook({ root }, basename(file), title, new Date());
  page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(16000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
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
  await page.goto(base);
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
  await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').tap();
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  if (openMic) return;
  await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  assert.equal(await page.locator('#st-play:visible, #st-read:visible, .book-bubble:visible').count(), 0);
}

async function list(title, first) {
  await enter(title);
  const play = page.locator('#reader-play'), next = page.locator('#reader-next'), prev = page.locator('#reader-prev');
  const again = page.locator('#reader-again'), stop = page.locator('#reader-stop');
  const preview = stage.locator('.bk-read-preview rect').first();
  const playing = page.locator('#cv-hold[data-reader="朗读中"]');
  const group = () => page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/textbook/read')
    .then(r => new URL(r.url()).searchParams);
  await teacher.tap();
  await play.waitFor();
  await preview.waitFor({ state: 'attached' });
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
    // 只拦住第一次取音频的时间表，给出声前的「不读了」留出操作时间。
    const hold = Promise.withResolvers();
    await page.route('**/api/kid/textbook/read?*', async r => {
      await hold.promise;
      await r.continue();
    }, { times: 1 });
    try {
      await play.tap();
      assert.ok(!await stop.isVisible());
      await stop.waitFor();
      assert.equal(await reader.locator('.bubble-say').textContent(), '等我一下，马上就读！');
      assert.equal(await stop.textContent(), '不读了');
      await shot(title + '-等声音');
      await settled();
      await stop.tap();
      await play.waitFor();
      assert.equal(await play.textContent(), '朗读');
      assert.equal(await preview.getAttribute('y'), before);
    } finally { hold.resolve(); }
    await settled();
  }
  const firstGroup = group();
  await play.tap();
  await playing.waitFor();
  await hidden(reader);
  const q = await firstGroup;
  assert.ok(q.has('unit') && !q.has('item'));
  const start = Number(q.get('unit'));
  if (first) {
    await teacher.tap();
    await reader.getByRole('button', { name: '停一下' }).tap();
    await reader.getByRole('button', { name: '接着读' }).waitFor();
    await play.tap();
    assert.equal(await play.textContent(), '接着读');
    await shot(title + '-停住');
    await settled();
    await reader.locator('[data-r="1.25"]').tap();
    assert.equal(await reader.locator('[aria-pressed=true]').textContent(), '1.25×');
    await play.tap();
    await playing.waitFor();
    await hidden(reader);
  }
  await again.waitFor();
  assert.equal(await reader.locator('.bubble-say').textContent(), '读完啦！');
  assert.deepEqual(await reader.locator('.bubble-action:visible').allTextContents(), ['再听一遍', '下一组']);
  assert.equal(await next.getAttribute('aria-label'), '下一组');
  await shot(title + '-读完');
  if (first) {
    await settled();
    const following = group();
    await next.tap();
    await playing.waitFor();
    assert.equal((await following).get('unit'), String(start + 1));
    await hidden(reader);
    await teacher.tap();
    await reader.getByRole('button', { name: '停一下' }).waitFor();
    const previous = group();
    await prev.tap();
    assert.equal((await previous).get('unit'), String(start));
    await playing.waitFor();
    await reader.getByRole('button', { name: '停一下' }).waitFor();
    await shot(title + '-换组');
    await stage.locator('.bk-view').tap({ position: { x: 728, y: 205 } });
    await hidden(reader);
    await again.waitFor();
    await settled();
    await again.tap();
    await playing.waitFor();
    await hidden(reader);
  }
  await leave();
  console.log(engine, title, '气泡、整组朗读和读完提示通过');
}

async function recognize() {
  const title = '坐井观天';
  await enter(title);
  const choice = page.locator('#st-choice'), say = choice.locator('.bubble-say');
  const actions = choice.locator('.bubble-action');
  const teacherChoice = page.locator('#cv-hold[aria-controls="st-choice"]');
  const paper = () => stage.locator('.bk-view').tap({ position: { x: 728, y: 205 } });
  const ask = async text => {
    await page.locator('#cv-type').tap();
    await page.locator('#typed').fill(text);
    const got = page.waitForResponse(r => new URL(r.url()).pathname === '/api/kid/textbook/recall');
    await page.locator('#go').tap();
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
  await shot('认字-未夹书签');
  await paper();
  await hidden(choice);
  const saved = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('/textbook/progress?'));
  await page.locator('#st-mark').tap();
  const progress = await saved;
  assert.equal(progress.status(), 200);
  const lessons = await ask(transcript[1]);
  assert.ok(lessons.some(l => l.title === title));
  assert.equal(await say.textContent(), '一起认认井字！');
  assert.equal(await choice.locator('.bubble-say.system').count(), 1);
  assert.deepEqual(await actions.allTextContents(), ['听读音', '看笔顺', '学过的课文']);
  assert.equal(await choice.locator('.primary').count(), 1);
  await shot('认字-有书签');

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
  const q = new URL(progress.url()).searchParams, ws = loadWorkspace(root);
  let sent;
  for (let i = 0; i < 100; i++) {
    const index = await readIndex(ws, q.get('tutor'), q.get('date'));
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
  console.log(engine, '学校书签筛课、认字按钮、字体、听读音、笔顺和原页回顾通过');
}

async function scienceBook(openMic) {
  const local = await pageService(probeDir('cotutor-science-bubble-'), { scienceTextbook: resolve(science), sandbox: true, openMic });
  try {
    await enter('认识空气', local.base, openMic);
    if (openMic) {
      await page.locator('#st-read').waitFor();
      await page.locator('#cv-hold[aria-pressed=true]').tap();
      await page.locator('#cv-hold[aria-pressed=false]').waitFor();
      assert.ok(!await reader.isVisible());
      await shot('科学-关麦');
      await teacher.tap();
      await page.locator('#cv-hold[aria-pressed=true]').waitFor();
      assert.ok(!await reader.isVisible());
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
    }
    await leave();
    console.log(engine, openMic ? '科学一直听开关麦和顶栏朗读通过' : '科学朗读和读完接下一栏通过');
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
  if (!process.argv.includes('--choice-only')) for (const title of tables) await list(title, title === '识字表');
  await recognize();
  if (science) for (const openMic of [false, true]) await scienceBook(openMic);
  assert.deepEqual(errors, []);
} catch (e) {
  await shot('排查');
  throw e;
} finally {
  await browser?.close();
  await service.close();
}
