#!/usr/bin/env node
/**
 * 孩子端断线验收。临时家庭与浏览器间加一段可断开的本机 TCP 转发，真实 Service Worker 和首页轮询都走它。
 * 浏览器的离线模拟对不同引擎的 worker 不一定生效。服务端始终拦截外网，不改机器的网络设置。
 * PLAYWRIGHT_CORE=<含 node_modules 的目录> node scripts/probe-kid-offline.mjs [--browser webkit|chromium] [--out 截图目录]
 * 可加 --pdf <人教数学二上.pdf>，先打包舞台。无 Key 断外网重启，验证孩子从首页翻到已安装的原书。
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { browser: engine, out, pdf } } = parseArgs({ options: {
  browser: { type: 'string', default: 'webkit' }, out: { type: 'string' }, pdf: { type: 'string' },
} });
assert.ok(process.env.PLAYWRIGHT_CORE && ['chromium', 'webkit'].includes(engine), '请设置 PLAYWRIGHT_CORE 并选择 chromium 或 webkit');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
if (out) mkdirSync(out, { recursive: true });
const service = await pageService(probeDir('cotutor-kid-offline-'), {
  sandbox: true, offlineOnly: true, dictation: true, selfStudy: true,
  ...(pdf && { mathTextbook: resolve(pdf), mathPage: 76 }),
});
let browser, down = false;
const clients = new Set();
function cut() {
  down = true;
  for (const socket of clients) socket.destroy();
}
const bridge = createServer(client => {
  if (down) return client.destroy();
  clients.add(client);
  const upstream = connect(Number(new URL(service.base).port), '127.0.0.1');
  for (const socket of [client, upstream]) {
    socket.on('error', () => socket.destroy());
    socket.on('close', () => { clients.delete(client); client.destroy(); upstream.destroy(); });
  }
  client.pipe(upstream);
  upstream.pipe(client);
});
try {
  await service.restartOffline();
  await new Promise((resolve, reject) => {
    bridge.once('error', reject);
    bridge.listen(0, '127.0.0.1', resolve);
  });
  const origin = 'http://127.0.0.1:' + bridge.address().port;
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
  const wide = { width: 1133, height: 744 }, phone = { width: 320, height: 568 };
  const page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true });
  const errors = [];
  const shot = async label => { if (out) await page.screenshot({ path: join(out, engine + '-' + label + '.png') }); };
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => {
    const url = new URL(req.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) errors.push(url.origin);
  });
  await page.goto(origin);
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  if (pdf) {
    await page.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
    await page.locator('.pc.front[data-tutor="math-tutor"] [data-tile="textbook"]').tap();
    const stage = page.frameLocator('#st-frame');
    await stage.locator('.bk-board[data-phase=ready][data-page-kind=book]').waitFor();
    assert.equal(await page.locator('#st-ttl').innerText(), '7～9的表内乘、除法');
    const count = await stage.locator('canvas.bk-page').count();
    assert.ok(count > 0);
    await shot('本机课本');
    await page.locator('#st-x').tap();
    await page.locator('#home:not([inert])').waitFor();
    console.log(engine, '无外网启动，人教数学二上，7～9的表内乘、除法', count, '页');
  }
  cut();
  await page.locator('body.offline #rest').waitFor();
  await page.locator('#pages[inert]').waitFor({ state: 'attached' });
  await shot('首页断线');
  down = false;
  await page.locator('#rest').waitFor({ state: 'hidden' });
  await page.locator('#pages:not([inert]) .pc.front').waitFor();

  for (const [label, path] of [
    ['首页', '/'], ['中文听写', '/dictation?tutor=chinese-tutor'], ['英语听写', '/dictation?lang=en&tutor=english-tutor'],
  ]) {
    cut();
    const response = await page.goto(origin + path);
    assert.ok(response.ok() && response.fromServiceWorker());
    assert.equal(await response.headerValue('cache-control'), 'no-store');
    assert.equal(await page.title(), '老师们休息中');
    const hint = page.locator('#off');
    await hint.waitFor();
    assert.match(await hint.innerText(), /叫爸爸妈妈/);
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    if (path === '/') {
      for (const viewport of [wide, { width: 744, height: 1133 }, phone, { width: 568, height: 320 }, wide]) {
        await page.setViewportSize(viewport);
        await page.waitForFunction(w => innerWidth === w, viewport.width);
        assert.ok(await hint.evaluate(el => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth;
        }), JSON.stringify(viewport));
        await shot('重开-' + viewport.width);
      }
    }
    down = false;
    await page.locator(path === '/' ? '#home .pc.front' : '#back').waitFor();
    assert.equal(page.url(), origin + path);
    console.log(engine, label, '断线重开显示离线页，恢复后自动回原地址');
  }
  assert.equal(service.offlineFetches, 0);
  assert.deepEqual(errors, []);
  console.log('✓', engine, browser.version(), '断网、重开、转屏与恢复通过，外部请求 0');
} finally {
  cut();
  bridge.close();
  await browser?.close();
  await service.close();
}
