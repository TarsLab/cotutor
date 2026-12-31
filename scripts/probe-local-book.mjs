/**
 * 用临时家庭、合成课本和已审静音样例检查无 Key 自学。回环和普通域名指向同一个临时端口，
 * 后者必须真的缺少安全上下文。故意丢一次请求和一次回执，检查最后一笔恰好写一次。
 * 先 pnpm run build:stage，再设 PLAYWRIGHT_CORE 为本机 playwright-core 包目录并运行本文件。
 * 加 --webkit 用触屏 WebKit 验朗读和转屏。丢回执的手写测试需要 Chromium 的 CDP 笔事件。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PDFDocument } from '@napi-rs/canvas';

const { chromium, webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const safari = process.argv.includes('--webkit');
const temp = mkdtempSync(join(tmpdir(), 'cotutor-local-book-'));
process.env.HOME = process.env.USERPROFILE = temp;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
const external = [], errors = [], calls = [];
const fetchLocal = globalThis.fetch;
globalThis.fetch = (input, ...args) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === '127.0.0.1') return fetchLocal(input, ...args);
  external.push(url.hostname);
  return Promise.reject(Error('只允许访问临时服务'));
};

let server, browser;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  const { bookIndexOf, blocksOf, pages } = await import('../tests/_book.ts');
  const { bookReadTexts } = await import('../src/chalk/index.ts');
  const { cardVoice } = await import('../src/schema/index.ts');
  const { audioDigest } = await import('../src/app/grade-audio.ts');
  const { readManifest, writeManifest } = await import('../src/app/cli/shipped.ts');
  const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
  const { ruleZones } = await import('../src/memory/textbook-zones-rules.ts');
  const { writeZonePages, vaultZonesDir } = await import('../src/memory/textbook-zones.ts');
  const { QUIET_ARGS } = await import('./_quiet.mjs');
  const { root } = await initWorkspace({ slug: 'probe', name: '小明', dir: join(temp, 'home') });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
  const file = cfg.tutors['chinese-tutor'].book = '语文二年级上册.pdf';
  writeFileSync(config, JSON.stringify(cfg));
  const env = { HOME: temp };
  const ctx = createContext(loadWorkspace(root), { env });
  assert.ok(!ctx.ws.sandbox && !ctx.bailian.status().ready);

  const doc = new PDFDocument();
  for (const pg of pages) {
    const g = doc.beginPage(pg.w, pg.h);
    for (const i of pg.items) { g.font = i.z + 'px sans-serif'; g.fillText(i.s, i.x, i.y); }
    doc.endPage();
  }
  const pdf = doc.close(), sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  const index = { ...bookIndexOf(), sha, sha256: audioDigest(pdf), file };
  const cache = join(root, '.cotutor', 'textbooks');
  mkdirSync(cache, { recursive: true });
  mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
  writeFileSync(join(ctx.ws.paths.textbooks, file), pdf);
  writeFileSync(join(cache, sha + '.json'), JSON.stringify(index));
  await writeZonePages(vaultZonesDir(ctx.ws.paths.textbooks, sha), index, ruleZones(index).filter(p => [2, 3].includes(p.page)), 'workbench');
  await rememberBook(ctx.ws, file, '小鱼吹泡泡', new Date());

  // 给第一课装一条真实可解码的静音 MP3。测试从手指点正文走到浏览器 playing 事件。
  const voice = cardVoice(ctx.ws.config.tutors, 'chinese-tutor');
  const first = index.pages.filter(p => [2, 3].includes(p.n));
  const sentences = bookReadTexts(first, blocksOf(first), index.layout).map(t => t.sents);
  const requestSha256 = audioDigest(JSON.stringify([[2, 3], null, null, null, sentences, []]));
  let ms = 0;
  const times = sentences.map(line => line.map(() => (ms += 500)));
  const silence = Buffer.alloc(480 * 250);
  for (let i = 0; i < silence.length; i += 480) silence.set([0xff, 0xf3, 0xe4, 0xc4], i);
  const sha256 = audioDigest(silence);
  const manifest = JSON.stringify({ version: 1, grade: 2, revision: 1, bookSha256: index.sha256, voice,
    reviewedAt: '2026-12-31T10:00:00+08:00', items: [{ scene: 'read', requestSha256, sha256, times }] });
  const hash = audioDigest(manifest), dir = join(root, '.cotutor', 'grade-audio', hash);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), manifest);
  writeFileSync(join(dir, sha256 + '.mp3'), silence);
  await writeManifest(root, { ...await readManifest(root), gradeAudio: [
    { name: 'probe', hash, bookSha256: index.sha256, voice, revision: 1, count: 1 },
  ] });

  const handler = createHandler(ctx), saves = [];
  server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/kid/textbook/board' && url.searchParams.has('save')) {
      saves.push(url.searchParams.get('save'));
      if (saves.length === 1) { res.writeHead(503).end(); return; }
      if (saves.length === 2) res.end = () => res.destroy();
    }
    handler(req, res);
  });
  server.on('upgrade', (req, socket) => { calls.push(req.url); socket.destroy(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const local = 'http://127.0.0.1:' + port, lan = 'http://family.test:' + port;
  ctx.listen = () => ({ https: false, name: lan, ip: local });
  browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chrome', args: [...QUIET_ARGS, '--no-proxy-server', '--host-resolver-rules=MAP family.test 127.0.0.1'] });
  for (const [iteration, origin] of [local, lan].entries()) {
    saves.length = 0;
    const p = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    p.setDefaultTimeout(10000);
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', async r => {
      const url = new URL(r.request().url());
      if (safari && url.origin === lan) {
        const response = await r.fetch({ url: local + url.pathname + url.search });
        return r.fulfill({ response });
      }
      if (url.origin === origin) return r.continue();
      external.push(url.hostname);
      return r.abort();
    });
    await p.addInitScript(() => {
      window.micRequests = 0;
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.micRequests++; throw Error('不应开麦'); };
      window.Audio = class extends Audio {
        constructor(...args) {
          super(...args);
          this.addEventListener('playing', () => { window.playing = this.currentSrc; window.readerAudio = this; });
        }
      };
    });
    await p.goto(origin + '/');
    assert.equal(await p.evaluate(() => isSecureContext), origin === local);
    await p.locator('#tabs [data-tutor=chinese-tutor]').tap();
    assert.ok(await p.locator('#mine-btn').isEnabled());
    await p.locator('#mine-btn').tap();
    await p.locator('#mine-x').tap();
    await p.locator('.pc.front .home-learned').tap();
    await p.locator('#ln-back').tap();
    const stage = p.frameLocator('#st-frame');
    const open = async () => {
      await p.locator('.pc.front .home-textbook').first().tap();
      await stage.locator('.bk-board[data-phase="ready"]').waitFor();
      await stage.locator('.bk-page').first().waitFor();
    };
    await open();
    const lines = stage.locator('.bk-ink path');
    assert.equal(await lines.count(), safari ? 0 : iteration);
    const play = p.locator('#local-play'), menu = p.locator('#local-options');
    await play.waitFor();
    assert.equal(await play.innerText(), '朗读');
    assert.equal(await p.locator('#cv-hold').isVisible(), false);
    // 舞台逐页 prepend，第一张纸在最后。点测试课本「小鱼在水里吹泡泡」这一行。
    const page = await stage.locator('.bk-page').last().boundingBox();
    const meta = p.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
    await p.touchscreen.tap(page.x + page.width * 135 / first[0].w, page.y + page.width * 177 / first[0].w);
    const response = await meta;
    assert.equal(new URL(response.url()).searchParams.get('cached'), '1');
    assert.equal((await response.json()).audio, sha256.slice(0, 24));
    await p.waitForFunction(() => window.playing?.includes('/textbook/read?'));
    assert.equal(new URL(await p.evaluate(() => window.playing)).searchParams.get('cached'), '1');
    // 从单句继续到整篇、暂停、开菜单换倍速、转屏后从原位置接着读。
    const control = text => p.locator('#local-play[data-action="' + text + '"]');
    await control('接着读').tap();
    await control('停一下').tap();
    const at = await p.evaluate(() => window.readerAudio.currentTime);
    assert.ok(at > 0 && await p.evaluate(() => window.readerAudio.paused));
    await menu.tap();
    const speeds = p.locator('#reader-speeds');
    await speeds.locator('button[data-r="0.75"]').tap();
    await p.setViewportSize({ width: 768, height: 1024 });
    assert.equal(await menu.getAttribute('aria-expanded'), 'true');
    const panel = await p.locator('#st-reader').boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width <= 768 && panel.y >= 0 && panel.y + panel.height <= 1024);
    await menu.tap();
    await control('接着读').tap();
    await p.waitForFunction(pos => !readerAudio.paused && readerAudio.currentTime > pos && readerAudio.playbackRate === 0.75, at);
    // 模拟切后台。回前台不抢声，孩子仍能接着读。
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await control('接着读').waitFor();
    assert.ok(await p.evaluate(() => window.readerAudio.paused));
    await p.setViewportSize({ width: 1024, height: 768 });
    // 服务端模拟配置变动。每次都触发页面原有的切回前台检查，不额外调用 UI 内部函数。
    const poll = async state => {
      // 切前台及定时轮询可能还有上一次配置的响应在途中。
      const response = p.waitForResponse(async r => r.url().endsWith('/chinese-tutor/today') && (await r.json()).capabilities.state === state);
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      assert.equal((await (await response).json()).capabilities.state, state);
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await p.locator('#cv-hold').isVisible(), false);
      assert.equal(await p.locator('#st-ttl').innerText(), '小鱼吹泡泡');
    };
    env.COTUTOR_LIVE_ENDPOINT = 'ws://127.0.0.1:' + port + '/should-not-open';
    await poll('ready');
    await ctx.bailian.note('mouth', 'InvalidApiKey');
    await poll('blocked');
    ctx.bailian.fine();
    delete env.COTUTOR_LIVE_ENDPOINT;
    await poll('unconfigured');
    await control('接着读').tap();
    await control('停一下').waitFor();
    await stage.locator('.bk-say g:not(.bk-gone)').first().waitFor();
    await control('停一下').tap();
    if (safari) {
      assert.equal(await p.evaluate(() => window.micRequests), 0);
      const leave = p.waitForResponse(r => r.url().includes('/api/kid/leave?'));
      await p.locator('#st-x').tap();
      assert.equal((await (await leave).json()).gone, true);
      await p.unrouteAll({ behavior: 'wait' });
      await p.close();
      console.log(origin, 'WebKit 朗读、暂停续播、倍速和转屏通过');
      continue;
    }
    const pen = await p.context().newCDPSession(p);
    for (let i = 0; i < 12; i++) {
      await pen.send('Input.dispatchMouseEvent', {
        type: i === 0 ? 'mousePressed' : i === 11 ? 'mouseReleased' : 'mouseMoved', pointerType: 'pen',
        button: 'left', buttons: i < 11 ? 1 : 0, clickCount: 1, x: 245 + i * 13, y: 440 + iteration * 70 + i * 4,
      });
    }
    await lines.nth(iteration).waitFor({ state: 'attached' });
    const leave = p.waitForResponse(r => r.url().includes('/api/kid/leave?'));
    await p.locator('#st-x').tap();
    assert.ok((await leave).ok());
    assert.equal(saves.length, 3);
    assert.equal(new Set(saves).size, 1);
    await open();
    await lines.nth(iteration).waitFor({ state: 'attached' });
    assert.equal(await lines.count(), iteration + 1);
    await p.setViewportSize({ width: 768, height: 1024 });
    await lines.nth(iteration).waitFor({ state: 'visible' });
    // 在整课里丢失本应存在的一段，不能静默走合成或画「读完」。
    writeFileSync(join(dir, sha256 + '.mp3'), Buffer.alloc(silence.length));
    await control('朗读').tap();
    await p.getByText('这一段，自己读一读吧', { exact: true }).waitFor();
    assert.equal(await p.locator('#reader-again').isVisible(), false);
    writeFileSync(join(dir, sha256 + '.mp3'), silence);
    await control('朗读').tap();
    await control('停一下').waitFor();
    await control('停一下').tap();
    assert.equal(await p.evaluate(() => window.micRequests), 0);
    const done = p.waitForResponse(r => r.url().includes('/api/kid/leave?'));
    await p.locator('#st-x').tap();
    assert.equal((await (await done).json()).gone, true);
    await p.close();
    console.log(origin, '进课、本地点读、保存重试、重进和转屏通过');
  }
  assert.deepEqual({ calls, external, errors }, { calls: [], external: [], errors: [] });
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  rmSync(temp, { force: true, recursive: true });
}
