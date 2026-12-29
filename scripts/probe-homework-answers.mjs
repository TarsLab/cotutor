#!/usr/bin/env node
/**
 * 检查作业。用临时试用家庭、假老师、假嘴和手绘题图，验头像入口、预览、偏好保存、按批发送、照片落字和白纸条。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<有 node_modules/playwright-core 的目录> node scripts/probe-homework-answers.mjs [--browser webkit|chromium] [--out 截图目录]
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createCanvas } from '@napi-rs/canvas';
import { initWorkspace } from '../src/app/cli/init.ts';
import { openSandbox } from '../src/app/cli/sandbox.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { createContext, createHandler } from '../src/app/http/app.ts';
import { makeLiveUpgrade } from '../src/app/ws/route.ts';
import { startFakeChat } from '../tests/_fake-bailian-chat.ts';
import { startFakeRealtime } from '../tests/_fake-realtime.ts';
import { startFakeTts } from '../tests/_fake-tts.ts';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS, PROBE_WAV } from './_quiet.mjs';

const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const engine = process.argv.includes('--browser') ? process.argv[process.argv.indexOf('--browser') + 1] : 'webkit';
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const dir = probeDir('cotutor-probe-answers-');
delete process.env.COTUTOR_WORKSPACE;
process.env.HOME = process.env.USERPROFILE = dir;
const seen = [];
let directReply = '第三题是四十二，第四题是六十三。[[答 1 3 @440,400 42]][[答 1 4 @440,800 63]]';
const teacher = await startFakeChat({ reply({ messages }) {
  const content = messages.findLast(m => m.role === 'user').content;
  const text = Array.isArray(content) ? content.map(p => p.text).join('') : content;
  const direct = text.includes('本轮直接给答案。本次交了');
  seen.push(direct);
  return { text: direct ? directReply : '一起看这一题。' };
} });
const mouth = await startFakeRealtime(), tts = await startFakeTts({ wav: PROBE_WAV });
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
process.env.COTUTOR_LIVE_ENDPOINT = mouth.endpoint;
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
const ws = await initWorkspace({ slug: 'probe', name: '小明', dir: join(dir, 'ws') });
const { root } = await openSandbox(ws.root);
const config = join(root, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
cfg.runtimes.api = { api: 'bailian', model: 'fake-stream' };
writeFileSync(config, JSON.stringify(cfg));
const ctx = createContext(loadWorkspace(root));
const upgrade = makeLiveUpgrade({ endpoint: mouth.endpoint });
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then(took => { if (!took) socket.destroy(); }); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
// 横图上 (440,400) 对应原图 (440,120)。第 3 题留空，第 4 题孩子涂掉的地方没有空间再写。
function sheet(factor, dense = false) {
  const canvas = createCanvas(1000, 300), pen = canvas.getContext('2d');
  pen.fillStyle = 'white'; pen.fillRect(0, 0, 1000, 300);
  pen.fillStyle = 'black'; pen.font = '52px sans-serif';
  pen.fillText('3.   6 × ' + factor + ' =', 60, 139);
  pen.fillRect(350, 158, 180, 3);
  if (dense) {
    pen.fillText('4.   9 × 7 =', 60, 259);
    pen.strokeStyle = '#334e7a'; pen.lineWidth = 4;
    pen.beginPath(); pen.moveTo(350, 279);
    for (let x = 350; x < 530; x += 12) { pen.lineTo(x + 6, 200); pen.lineTo(x + 12, 279); }
    pen.stroke();
  }
  return { name: 'homework-' + factor + '.jpg', mimeType: 'image/jpeg', buffer: canvas.toBuffer('image/jpeg') };
}
const photo = sheet(7, true);
const landscape = { width: 1133, height: 744 };
let browser;
try {
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  // WebKit 的 mobile 上下文没有 wheel。用触屏和 iPad 尺寸点按，用滚轮移到白纸条下方。
  const page = await browser.newPage({ viewport: landscape, isMobile: engine !== 'webkit', hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  const errors = [];
  const shot = async name => {
    if (out) await page.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
  };
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    MediaDevices.prototype.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  });
  const stage = page.frameLocator('#st-frame'), sign = page.locator('#cv-hold');
  const idle = page.locator('#cv-hold[data-reader="答案"]');
  const normal = page.locator('#cv-hold[data-reader="作业"]');
  const answers = page.locator('#hw-answers'), check = page.locator('#ps-direct'), go = page.locator('#ps-go');
  const camera = stage.locator('.bk-blank [data-go="camera"]');
  const album = stage.locator('.bk-blank [data-go="album"]');
  const overlay = stage.locator('text.bk-photo-answer'), labels = stage.locator('.bk-strip-text');
  // 逐张比对屏幕坐标，连同照片和文字各自的缩放、平移一起验。画布按本册从上往下排。
  const checkOverlay = async expected => {
    await overlay.filter({ hasText: expected.at(-1) }).first().waitFor();
    const result = await overlay.evaluateAll(items => {
      const pages = [...document.querySelectorAll('canvas.bk-page')].map(p => p.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      return items.map(item => {
        // 以屏上字形为准，WebKit 的 getScreenCTM 在这里没算外层 CSS 缩放。
        const rect = item.getBoundingClientRect();
        const px = rect.left + rect.width / 2, py = rect.top + rect.height / 2;
        const i = pages.findIndex(p => py > p.top && py < p.bottom);
        return { i, text: item.textContent,
          dx: i < 0 ? null : px - (pages[i].left + pages[i].width * .44),
          dy: i < 0 ? null : py - (pages[i].top + pages[i].height * .4),
          visible: rect.width > 0 && rect.height > 0 };
      }).sort((a, b) => a.i - b.i);
    });
    assert.deepEqual(result.map(r => r.text), expected);
    assert.ok(result.every((r, i) => r.i === i && r.visible && Math.abs(r.dx) < 3 && Math.abs(r.dy) < 3), JSON.stringify(result));
  };
  const enter = async (subject, tile = '[data-tile="check"]') => {
    await page.locator('#tabs [data-tutor="' + subject + '-tutor"]').tap();
    await page.locator('.pc.front[data-tutor="' + subject + '-tutor"] ' + tile).tap();
    await album.waitFor();
  };
  const leave = async () => {
    await page.locator('#st-x').tap();
    await page.locator('#stage').waitFor({ state: 'hidden' });
    assert.ok(!await answers.isVisible());
  };
  const choose = async (button, files, direct) => {
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), button.tap()]);
    assert.equal(await picker.element().getAttribute('capture'), button === camera ? 'environment' : null);
    await picker.setFiles(files);
    await go.waitFor();
    assert.ok(!await answers.isVisible(), '从作业页拍照或选图同时收起头像气泡');
    assert.equal(await check.isChecked(), direct);
  };
  const sent = async (subject, n, action, count = 1) => {
    for (let i = 0; i < 120; i++) {
      const r = await fetch(base + '/api/kid/conversations/' + subject + '-tutor/today');
      const rows = (await r.json()).messages.filter(m => m.photos?.length);
      if (rows.length === n && !rows.at(-1).pending) {
        assert.equal(rows.at(-1).action, action);
        assert.equal(rows.at(-1).photos.length, count);
        return;
      }
      await delay(100);
    }
    assert.fail(subject + ' 没有收到第 ' + n + ' 次发来的照片');
  };
  await page.goto(base);
  await enter('math');
  await idle.tap();
  await answers.waitFor();
  assert.deepEqual(await page.locator('#hw-offer button:visible').allTextContents(), ['直接给答案']);
  assert.ok(!await page.locator('#hw-offer .bubble-row').isVisible(), '只有开关时不留空行');
  assert.equal(await answers.getAttribute('aria-checked'), 'true', '第一次检查默认直接给答案');
  await shot('作业选项');
  for (const size of [{ width: 744, height: 1133 }, { width: 375, height: 812 }, landscape]) {
    await page.setViewportSize(size);
    const r = await answers.boundingBox();
    assert.ok(r.x >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height);
    assert.ok(await answers.isVisible() && await answers.getAttribute('aria-checked') === 'true');
  }
  await sign.tap();
  await answers.waitFor({ state: 'hidden' });
  await idle.tap();
  await stage.locator('.bk-view').tap({ position: { x: 860, y: 150 } });
  await answers.waitFor({ state: 'hidden' });
  await idle.tap();
  await answers.waitFor();
  await choose(camera, photo, true);
  await shot('发照片');
  for (const size of [{ width: 744, height: 1133 }, { width: 375, height: 812 }, landscape]) {
    await page.setViewportSize(size);
    const r = await page.locator('#ps-answers').boundingBox();
    assert.ok(r.x >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height);
    assert.ok(await check.isChecked());
  }
  await page.locator('#ps-cancel').tap();
  await idle.tap();
  await answers.waitFor();
  await choose(album, [photo, photo], true);
  await check.tap();
  assert.ok(!await check.isChecked());
  await page.locator('#ps-cancel').tap();
  assert.deepEqual(seen, []);
  await normal.tap();
  assert.equal(await answers.getAttribute('aria-checked'), 'false', '取消预览也保留手选的方式');
  await answers.tap();
  assert.equal(await answers.getAttribute('aria-checked'), 'true');
  await choose(camera, photo, true);
  for (const tool of ['crop', 'pen']) {
    await page.locator('#ps-t-' + tool).tap();
    await page.locator('#ps-' + tool[0] + '-ok').tap();
    assert.ok(await check.isChecked());
  }
  await page.route('**/api/kid/conversations/*/photos', r => r.fulfill({ status: 500, json: {} }), { times: 1 });
  await Promise.all([page.waitForResponse(r => r.status() === 500 && r.url().endsWith('/photos')), go.tap()]);
  await page.locator('#ps-go:enabled').waitFor();
  assert.ok(await check.isChecked());
  assert.deepEqual(seen, []);
  await go.tap();
  await sent('math', 1, 'answers');
  await labels.filter({ hasText: '63' }).first().waitFor();
  await idle.waitFor();
  await shot('照片和纸条');
  for (const size of [landscape, { width: 744, height: 1133 }, { width: 375, height: 812 }, landscape]) {
    await page.setViewportSize(size);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, size.width);
    await checkOverlay(['42']);
    const strip = (await labels.allTextContents()).join(' ');
    assert.match(strip, /4.*63/);
    assert.doesNotMatch(strip, /42/);
  }
  // 白纸条会在作业页下展开，把续拍区推到下一屏。
  await page.mouse.move(820, 380);
  await page.mouse.wheel(0, 2400);
  await page.waitForFunction(() => document.querySelector('#st-frame').contentDocument.querySelector('.bk-blank [data-go="album"]').getBoundingClientRect().bottom <= innerHeight);
  await choose(album, photo, true);
  await check.tap();
  await go.tap();
  await sent('math', 2);
  assert.deepEqual(seen, [true, false]);
  await normal.tap();
  assert.equal(await answers.getAttribute('aria-checked'), 'false');
  await leave();
  await page.reload();
  await page.locator('#mine-btn').tap();
  await page.locator('#mine-to-prefs').tap();
  const pref = page.locator('#mine-prefs [data-pref=directAnswers]');
  await pref.waitFor();
  assert.equal(await pref.getAttribute('aria-checked'), 'false', '使用习惯也显示预览里关掉的选择');
  await page.locator('#mine-x').tap();
  await enter('chinese');
  await normal.tap();
  assert.equal(await answers.getAttribute('aria-checked'), 'false', '换科、刷新后仍是上次的选择');
  await choose(camera, photo, false);
  await page.locator('#ps-cancel').tap();
  await normal.tap();
  await answers.tap();
  assert.equal(await answers.getAttribute('aria-checked'), 'true');
  await leave();
  await enter('english', '[data-tile="textbook"]');
  assert.notEqual(await sign.getAttribute('data-reader'), '答案');
  await choose(album, photo, false);
  assert.ok(!await check.isVisible());
  await page.locator('#ps-cancel').tap();
  await leave();
  cfg.live = { ...cfg.live, listen: 'open' };
  writeFileSync(config, JSON.stringify(cfg));
  await ctx.reload();
  await page.reload();
  await enter('english');
  await sign.tap();
  assert.ok(!await answers.isVisible());
  directReply = '两张的第三题分别是四十二和四十八。[[答 1 3 @440,400 42]][[答 2 3 @440,400 48]]';
  await choose(album, [sheet(7), sheet(8)], true);
  await go.tap();
  await sent('english', 1, 'answers', 2);
  await checkOverlay(['42', '48']);
  assert.equal(await stage.locator('.bk-strip-bg').count(), 0, '两张照片都能写下就不另铺白纸条');
  assert.deepEqual(seen, [true, false, true]);
  assert.deepEqual(errors, []);
  console.log(engine, '作业头像、相机、预览与取消、上传重试、照片原位落字与转屏、写不下退白纸条、默认开启、切科与刷新沿用、英语书与一直听全过');
} finally {
  await browser?.close();
  server.close();
  mouth.close();
  await Promise.all([teacher.close(), tts.close(), ctx.runner.flush()]);
  rmSync(dir, { recursive: true, force: true });
}
