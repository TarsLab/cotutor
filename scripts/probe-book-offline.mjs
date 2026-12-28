/**
 * 断网后才开本地 HTML。用真实 Web Audio 检查播放开始和结束，按原始讲稿重算两版和，
 * 另验证卡住的脚本会被终止，退出后仍能用另一份讲稿。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { html, a, b, browser: engine = 'chromium', out } } = parseArgs({ options: Object.fromEntries(
  ['html', 'a', 'b', 'browser', 'out'].map(name => [name, { type: 'string' }])) });
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const browser = await playwright[engine].launch(engine === 'chromium'
  ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
const page = await browser.newPage({ viewport: { width: 1060, height: 820 }, offline: engine === 'chromium',
  hasTouch: true, serviceWorkers: 'block' });
page.setDefaultTimeout(8000);
const failures = [];
page.on('pageerror', e => failures.push(e.message));
page.on('request', r => { if (/^https?:/.test(r.url())) failures.push(r.url()); });
page.on('console', msg => { if (['error', 'warning'].includes(msg.type())) console.error(msg.text().slice(0, 200)); });
await page.addInitScript(() => {
  window.audioLog = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const item = { duration: this.buffer.duration, ended: false };
    this.addEventListener('ended', () => { item.ended = true; });
    window.audioLog.push(item);
    return start.apply(this, args);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...more) {
    if (dest !== this.context.destination) return connect.call(this, dest, ...more);
    const mute = this.context.createGain();
    mute.gain.value = 0;
    connect.call(mute, dest);
    return connect.call(this, mute);
  };
});
if (out) mkdirSync(out, { recursive: true });
const shot = name => out && page.screenshot({ path: resolve(out, engine + '-离线-' + name + '.png') });
const action = id => page.locator('[data-action="' + id + '"]:enabled');
const game = page.locator('.bk-program');
const file = page.locator('input[type=file]');
const state = () => game.getAttribute('data-state');
// 轮询在探针端进行，避免 WebKit 的 waitForFunction 在页面 CSP 下动态编译表达式。
async function until(check, arg, ms = 8000) {
  const deadline = Date.now() + ms;
  while (!await page.evaluate(check, arg)) {
    if (Date.now() >= deadline) throw Error('离线互动未按时就绪 ' + arg);
    await page.waitForTimeout(45);
  }
}
try {
  // WebKit 的 offline 会连 file: 导航也拦截。两端均先禁用所有 HTTP 请求，再冷开文件。
  await page.route(/^https?:/, route => route.abort('internetdisconnected'));
  if (engine === 'chromium') await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve(html)).href);
  await action('spin').waitFor();
  await shot('开局');
  const clips = await page.evaluate(async () => {
    const demos = JSON.parse(document.getElementById('programs').textContent);
    const ctx = new AudioContext();
    try {
      return await Promise.all(demos.flatMap(d => d.program.bundle.clips).map(async clip => {
        const audio = await ctx.decodeAudioData(Uint8Array.from(atob(clip.mp3), c => c.charCodeAt(0)).buffer);
        return [audio.duration, audio.getChannelData(0).some(i => Math.abs(i) > .015)];
      }));
    } finally { await ctx.close(); }
  });
  assert.equal(clips.length, 16);
  assert.ok(clips.every(([duration, sound]) => duration > 1 && sound));
  // 同名玩法在切题栏仍要能区分。带编号的入口从文件冷开时就能选中对应那一版。
  const labels = await page.locator('nav button').allTextContents();
  assert.equal(new Set(labels).size, 2);
  const second = await page.evaluate(() => JSON.parse(document.getElementById('programs').textContent)[1].program.id);
  for (const [hash, index] of [[second, 1], ['missing', 0]]) {
    await page.goto('about:blank');
    await page.goto(pathToFileURL(resolve(html)).href + '#' + hash);
    await action('spin').waitFor();
    assert.equal(await page.locator('nav button[aria-pressed=true]').textContent(), labels[index]);
    assert.equal(await game.locator('svg path').count(), (index ? 6 : 4) + 3);
  }
  for (const [i, path] of [a, b].entries()) {
    await file.setInputFiles(resolve(path));
    await page.locator('footer span').filter({ hasText: i ? 'B.zones.json' : 'A.zones.json' }).waitFor();
    await action('spin').waitFor();
    const wheel = i ? [1, 5, 10, 50, 100, 1000] : [1, 1000, 10, 100];
    await until(n => document.querySelectorAll('.bk-program svg path').length === n + 3, wheel.length);
    assert.equal(await state(), '');
    const n = await page.evaluate(() => window.audioLog.length);
    await action('listen').tap();
    await until(k => window.audioLog[k]?.ended, n, 14000);
    const heard = await page.evaluate(k => window.audioLog[k].duration, n);
    assert.ok(Math.abs(heard - clips[i * 8][0]) < 0.1);
    await action('spin').tap();
    await game.locator('button:disabled').first().waitFor();
    assert.equal(await state(), '');
    await action('spin').waitFor();
    const first = await state();
    assert.equal(first.length, 1);
    const angle = await game.locator('svg g').evaluate(g => parseFloat(g.style.transform.split('(')[1]) % 360);
    assert.equal(angle, (Number(first) + .5) * 360 / wheel.length);
    await shot(i ? '六格' : '四格');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const count = i ? 10 : 20;
    for (let j = 1; j < count; j++) {
      await action('spin').tap();
      await until(k => document.querySelector('.bk-program').dataset.state.length === k, j + 1);
    }
    const digits = await state(), sums = [0, 0];
    [...digits].forEach((digit, j) => { sums[i ? j % 2 : Math.floor(j / 10)] += wheel[digit]; });
    assert.equal(await game.getByText(/^和是 /).count(), 0);
    await action('reveal').tap();
    await action('reset').waitFor();
    assert.deepEqual(await game.getByText(/^和是 /).allTextContents(), sums.map(s => '和是 ' + s));
    await shot(i ? '六格和' : '四格和');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    console.log(engine, i ? 'B' : 'A', digits, sums, '听完', heard.toFixed(2), '秒');
  }
  const broken = JSON.parse(readFileSync(a, 'utf8'));
  const program = broken.content.pages[0].zones[0].children[0].teacher.activity.parts[0].work.program;
  program.id = '0123456789abcdef';
  program.bundle.source = '() => { while (true) {} }';
  await file.setInputFiles({ name: 'timeout.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(broken)) });
  await page.getByRole('status').filter({ hasText: '休息' }).waitFor();
  await page.locator('nav button').first().tap();
  await action('reset').waitFor();
  assert.deepEqual(failures, []);
  console.log(engine, '冷启动、断网换包、16 段有声录音、指针落点、两局求和和超时回退通过');
} catch (e) {
  await shot('现场');
  console.error(failures, await page.evaluate(() => window.audioLog));
  throw e;
} finally { await browser.close(); }
