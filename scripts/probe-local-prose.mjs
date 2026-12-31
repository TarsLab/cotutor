/**
 * 普通家庭不开老师，进合成的语文园地，验原格写字、连线和跟学。口头题讲完可以直接回课本。
 * 先 pnpm run build:stage，再设 PLAYWRIGHT_CORE 为本机 playwright-core 包目录并运行本文件。
 * Chrome 和 --webkit 都用普通 HTTP 域名，书、答案和进度全在临时家庭。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { QUIET_ARGS } from './_quiet.mjs';

const { chromium, webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const safari = process.argv.includes('--webkit');
const temp = mkdtempSync(join(tmpdir(), 'cotutor-family-prose-'));
process.env.HOME = process.env.USERPROFILE = temp;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
const errors = [], requests = [];
globalThis.fetch = async () => { errors.push('服务端不应外发'); throw Error('禁止联网'); };
let server, browser;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
  const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
  const { installProseBook, oral } = await import('../tests/_book-prose.ts');
  const { saveProse } = await import('../src/runtime/journal/book-prose.ts');
  const { root } = await initWorkspace({ slug: 'prose', name: '小明', dir: join(temp, 'ws') });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
  const file = cfg.tutors['chinese-tutor'].book = '语文二年级上册.pdf';
  writeFileSync(config, JSON.stringify(cfg));
  const ctx = createContext(loadWorkspace(root), { env: { HOME: temp } });
  assert.ok(!ctx.ws.sandbox && !ctx.bailian.status().ready);
  const { pdf } = await installProseBook(ctx.ws, file);
  // 上次在能和老师通话的设备上停在口述，换到自学平板应回到跟学。
  await saveProse(root, createHash('sha256').update(pdf).digest('hex'), 8, 'o', oral, { step: 'do' });
  await rememberBook(ctx.ws, file, '语文园地一', new Date());
  server = createServer(createHandler(ctx));
  server.on('upgrade', (_, socket) => { errors.push('不应开通话'); socket.destroy(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const local = 'http://127.0.0.1:' + port, lan = 'http://family.test:' + port;
  ctx.listen = () => ({ https: false, name: lan, ip: local });
  browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chrome',
    args: [...QUIET_ARGS, '--no-proxy-server', '--host-resolver-rules=MAP family.test 127.0.0.1'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  const changes = [];
  let recorded = false;
  await page.route('**/*', async r => {
    const url = new URL(r.request().url());
    if (url.origin !== lan) { errors.push(url.hostname); return r.abort(); }
    if (url.pathname.endsWith('/prose') && url.searchParams.get('zone') === 'o' && r.request().method() === 'PUT')
      changes.push(r.request().postDataJSON());
    if (url.pathname.endsWith('/prose-voice')) {
      requests.push(url.searchParams);
      if (recorded && url.searchParams.get('line') === 'fly') {
        // 第二遍用短静音模拟随书录音，覆盖配音播完自动进入下一步的情形。
        const silence = Buffer.alloc(480 * 20);
        for (let i = 0; i < silence.length; i += 480) silence.set([0xff, 0xf3, 0xe4, 0xc4], i);
        return r.fulfill({ contentType: 'audio/mpeg', body: silence });
      }
    }
    if (safari) return r.fulfill({ response: await r.fetch({ url: local + url.pathname + url.search }) });
    return r.continue();
  });
  await page.goto(lan);
  assert.equal(await page.evaluate(() => isSecureContext), false);
  const stage = page.frameLocator('#st-frame'), paper = stage.locator('.bk-prose-paper');
  const marks = zone => stage.locator('.bk-prose-marks[data-zone="' + zone + '"]');
  const entry = zone => marks(zone).locator('.bk-prose-entry');
  const open = async () => {
    const progress = page.waitForResponse(r => r.url().includes('/textbook/prose?') && r.request().method() === 'GET');
    await page.locator('#tabs [data-tutor=chinese-tutor]').tap();
    await page.locator('.pc.front .home-textbook').first().tap();
    await entry('w').waitFor();
    return (await (await progress).json())['8.o'];
  };
  const leave = async () => {
    const response = page.waitForResponse(r => r.url().includes('/api/kid/leave?'));
    await page.locator('#st-x').tap();
    assert.equal((await (await response).json()).gone, true);
  };
  const drag = async ([a, ...path]) => {
    await page.mouse.move(...a);
    await page.mouse.down();
    for (const b of path) await page.mouse.move(...b);
    await page.mouse.up();
  };
  const show = async zone => {
    const y = (await entry(zone).boundingBox()).y;
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: y - 250 });
    await page.waitForTimeout(350);
  };
  const submit = async label => {
    const result = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/textbook/prose?'));
    await paper.getByRole('button', { name: label }).tap();
    assert.equal(new URL((await result).url()).searchParams.get('local'), '1');
    return (await result).json();
  };
  const close = () => paper.locator('.bk-page-close').tap();
  assert.equal((await open()).step, 'do');
  // 格心相对题号偏移 94、20 个千分点，和合成书的视口一起缩放。
  const desk = paper.locator('.bk-blank-window');
  const openBlank = async () => {
    await show('w');
    const at = await entry('w').boundingBox(), k = (await stage.locator('.bk-page').last().boundingBox()).width / 1000;
    await page.touchscreen.tap(at.x + at.width / 2 + 94 * k, at.y + at.height / 2 + 20 * k * 736 / 520);
    await desk.waitFor();
  };
  const line = async y => {
    const b = await desk.boundingBox();
    await drag([.25,.4,.6,.75].map(x => [b.x + b.width * x, b.y + b.height * y]));
  };
  await openBlank();
  await line(.3);
  const saved = await submit('写好了');
  assert.equal(saved.verdict, 'saved');
  assert.equal(saved.progress.done, false);
  assert.ok(saved.progress.cells.a.length);
  await paper.locator('[data-state=saved]').waitFor();
  assert.equal(await paper.locator('.bk-page-submit').count(), 0);
  await close();

  await show('l');
  await marks('l').locator('.bk-page-pencil').tap();
  const link = paper.locator('.bk-prose-links');
  await link.waitFor();
  const box = await link.boundingBox();
  await drag(Array.from({ length: 12 }, (_, i) => [box.x + box.width * (100 + 200 * i / 11) / 600, box.y + box.height * (120 - 70 * i / 11) / 200]));
  const checked = await submit('核对一下');
  assert.ok(checked.progress.done);
  await close();
  const learn = async () => {
    await show('o');
    await entry('o').tap();
    const guide = stage.locator('.bk-prose');
    const finished = page.waitForResponse(r => r.url().includes('/textbook/prose?') &&
      r.request().method() === 'PUT' && r.request().postDataJSON().step === '');
    await drag(await guide.locator('.bk-prose-cue > path').first().evaluate(el => {
      const off = window.frameElement.getBoundingClientRect(), m = el.getScreenCTM();
      return Array.from({ length: 25 }, (_, i) => {
        const p = el.getPointAtLength(el.getTotalLength() * i / 24).matrixTransform(m);
        return [off.x + p.x, off.y + p.y];
      });
    }));
    assert.equal((await finished).status(), 200);
    if (recorded) await guide.locator('.bk-guide-roll[data-finished]').waitFor();
    else await guide.getByText('喜鹊飞过去劝它。', { exact: true }).waitFor();
    assert.equal(await paper.count(), 0);
    await guide.getByRole('button', { name: '回课本' }).tap();
    await guide.waitFor({ state: 'detached' });
    assert.equal(await marks('o').locator('.bk-prose-badge').count(), 0);
    assert.deepEqual(changes.splice(0), [{ step: 'fly' }, { step: '' }]);
  };
  await learn();
  await page.setViewportSize({ width: 768, height: 1024 });
  await leave();

  recorded = true;
  assert.equal((await open()).step, undefined);
  await marks('w').locator('.bk-prose-written path').first().waitFor({ state: 'attached' });
  await marks('l').locator('.bk-prose-badge').waitFor({ state: 'attached' });
  await learn();
  await openBlank();
  assert.equal(await paper.locator('.bk-page-submit').count(), 0);
  await line(.6);
  assert.equal((await submit('写好了')).progress.cells.a.length, 2);
  await paper.locator('[data-state=saved]').waitFor();
  await close();
  await leave();
  const parent = await route('GET', '/api/parent/books/practice?' + new URLSearchParams({ file }), ctx);
  assert.deepEqual(parent.json.rows.map(r => [r.zone, r.practiced, r.checked, r.pending]), [['w',1,0,1], ['l',1,1,0]]);
  // 返回首页会再取一次书架，等 WebKit 正在转发的请求返回再关页。
  await page.unrouteAll({ behavior: 'wait' });
  await page.close();
  // 家长在家庭电脑上打开该册详情。合篇中间页也要对到课名，待一起看的题排在前面。
  const family = await browser.newPage({ viewport: { width: 390, height: 740 }, serviceWorkers: 'block' });
  family.setDefaultTimeout(8000);
  family.on('pageerror', e => errors.push(e.message));
  await family.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin === local) return r.continue();
    errors.push(url.hostname);
    return r.abort();
  });
  await family.goto(local + '/parent/books?' + new URLSearchParams({ file }));
  await family.getByRole('button', { name: '查看练习记录' }).click();
  const summary = family.locator('#modalBody');
  await summary.getByText('练过 2 道题，共 2 处。已核对 1 处，待一起看 1 处。').waitFor();
  const rows = summary.locator('.line');
  assert.equal(await rows.count(), 2);
  assert.ok((await rows.allTextContents()).every(text => text.includes('语文园地一')));
  assert.equal(await rows.last().locator('.chip').count(), 0);
  assert.ok(await summary.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await family.close();
  assert.ok(requests.length && requests.every(q => q.get('cached') === '1' && q.get('line') !== 'ask'));
  assert.deepEqual(errors, []);
  console.log(safari ? 'WebKit' : 'Chrome', 'HTTP 语文自学、跟学结束回课本、转屏、重进和家长记录通过');
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  rmSync(temp, { recursive: true, force: true });
}
