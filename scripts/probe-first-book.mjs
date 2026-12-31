/**
 * 从空白临时家庭上传两本已知原件。自学全程禁止对外请求，用普通 HTTP 域名模拟孩子设备。
 * 先 pnpm run build:stage，设 PLAYWRIGHT_CORE 为本机 playwright-core 目录，再运行
 * node scripts/probe-first-book.mjs <统编语文二下.pdf> <人教数学二下.pdf> <人教数学二上.pdf> [--webkit]
 * 只读取给定的 PDF。二上在第二次入册前放进临时教材目录，检验一月同时保留两册。
 */
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { QUIET_ARGS } from './_quiet.mjs';

const [chinese, math, upper] = process.argv.slice(2, 5);
assert.ok(upper, '请依次提供统编语文二下、人教数学二下和二上的 PDF 原件');
const safari = process.argv.includes('--webkit');
const { chromium, webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const home = await mkdtemp(join(tmpdir(), 'cotutor-first-book-'));
process.env.HOME = process.env.USERPROFILE = home;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
const errors = [];
globalThis.fetch = async () => { errors.push('服务端外发'); throw Error('自学不应对外请求'); };
let server, browser, parent;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
  const now = () => new Date(2027, 0, 5, 9);
  const { root } = await initWorkspace({ slug: 'first', name: '小明', now: now(), dir: join(home, 'ws') });
  const ctx = createContext(loadWorkspace(root), { env: { HOME: home }, now });
  assert.ok(!ctx.ws.sandbox && !ctx.bailian.status().ready);
  server = createServer(createHandler(ctx));
  server.on('upgrade', (_, socket) => { errors.push('老师连接'); socket.destroy(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const local = 'http://127.0.0.1:' + port, lan = 'http://family.test:' + port;
  ctx.listen = () => ({ https: false, name: lan, ip: local });
  browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chrome',
    args: [...QUIET_ARGS, '--no-proxy-server', '--host-resolver-rules=MAP family.test 127.0.0.1'] });
  const open = async tablet => {
    const page = await browser.newPage({ viewport: tablet ? { width: 1024, height: 768 } : { width: 1160, height: 860 },
      hasTouch: tablet, isMobile: tablet, serviceWorkers: 'block' });
    page.setDefaultTimeout(20000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
    await page.route('**/*', async r => {
      const url = new URL(r.request().url());
      if (url.protocol === 'blob:') return r.continue();
      if (url.origin !== (tablet ? lan : local)) { errors.push(url.hostname); return r.abort(); }
      if (safari && tablet) return r.fulfill({ response: await r.fetch({ url: local + url.pathname + url.search }) });
      return r.continue();
    });
    await page.addInitScript(() => {
      window.micRequests = 0;
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.micRequests++; throw Error('自学不应开麦'); };
    });
    return page;
  };
  parent = await open(false);
  const button = (where, name) => where.getByRole('button', { name, exact: true });
  const setup = parent.locator('#setupbar');
  await parent.goto(local + '/parent/home');
  await button(setup, '2 年级').click();
  await button(setup, '2 年级').waitFor({ state: 'hidden' });
  assert.equal(await parent.locator('#bl-key').isVisible(), false);
  await setup.getByRole('link', { name: '去放课本' }).click();
  await parent.getByText('放入第一本课本').waitFor();
  const shot = async name => {
    if (process.env.PROBE_OUT) await parent.screenshot({ path: join(process.env.PROBE_OUT, name + '.png') });
  };
  await shot('empty');
  const noOverflow = async () => assert.ok(await parent.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  async function upload(file) {
    await button(parent, '传课本').first().click();
    const picker = parent.waitForEvent('filechooser');
    await button(parent, '选文件').click();
    await (await picker).setFiles(resolve(file));
    return parent.locator('#modal');
  }
  // 未匹配版本不根据文件名猜测，保留待整理条目。
  const unmatched = await upload(upper);
  await unmatched.getByText(/未匹配可直接入册/).waitFor();
  assert.equal(await button(unmatched, '确认入册').count(), 0);
  await button(unmatched, '关上').click();
  const confirm = async (pdf, title) => {
    const modal = await upload(pdf);
    await modal.getByText(title, { exact: true }).waitFor();
    await shot(title.startsWith('数学') ? 'mobile-confirm' : 'confirm');
    await button(modal, '确认入册').click();
    await parent.getByText('原件匹配 · ' + title).waitFor();
    await noOverflow();
  };
  await confirm(chinese, '语文二年级下册-统编版');
  await parent.getByText('已在孩子首页', { exact: true }).waitFor();
  await parent.getByText(/已审配音/).first().waitFor();
  await button(parent, '从会员获取').click();
  await parent.locator('#modal').getByText('课本资源未更新').waitFor();
  await button(parent.locator('#modal'), '关上').click();
  await copyFile(upper, join(ctx.ws.paths.textbooks, '数学二年级上册-人教版.pdf'));
  await parent.goto(local + '/parent/books');
  await parent.setViewportSize({ width: 390, height: 740 });
  await parent.getByText('数学二年级上册-人教版', { exact: true }).waitFor();
  await noOverflow();
  await confirm(math, '数学二年级下册-人教版');
  await parent.getByText('随稿录音', { exact: true }).waitFor();
  await shot('mobile-book');
  await button(parent, '摆到孩子首页').click();
  await parent.getByRole('link', {name: '回首页扫码'}).click();
  const code = parent.locator('#kidqr .qrurl');
  await code.waitFor();
  assert.equal(await code.innerText(), lan);
  await shot('mobile-code');
  const child = await open(true);
  await child.goto(await code.innerText());
  assert.equal(await child.evaluate(() => isSecureContext), false);
  const stage = child.frameLocator('#st-frame');
  for (const subject of ['chinese', 'math']) {
    await child.locator('#tabs [data-tutor=' + subject + '-tutor]').tap();
    const books = child.locator('.pc.front .home-textbook[data-local-book]');
    await books.first().waitFor();
    assert.equal(await books.count(), subject === 'math' ? 2 : 1);
    const entered = child.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?') && new URL(r.url()).searchParams.get('b')?.includes('二年级下册'));
    await books.last().tap();
    assert.equal((await entered).status(), 200);
    await stage.locator('.bk-board[data-phase=ready]').waitFor();
    await stage.locator('.bk-page').first().waitFor();
    const leave = child.waitForResponse(r => r.url().includes('/api/kid/leave?'));
    await child.locator('#st-x').tap();
    assert.equal((await (await leave).json()).gone, true);
  }
  const { teachers } = (await route('GET', '/api/parent/books', ctx)).json;
  assert.equal(teachers.find(t => t.subject === '数学').active, '数学二年级上册-人教版.pdf');
  const { steps } = (await route('GET', '/api/parent/setup', ctx)).json;
  assert.deepEqual(steps.filter(s => !s.done && s.required), []);
  assert.equal(await child.evaluate(() => window.micRequests), 0);
  await child.unrouteAll({behavior:'wait'});
  assert.deepEqual(errors, []);
  console.log(safari ? 'WebKit' : 'Chrome', '从空书架确认原件、两册预习、未登录保留原书、HTTP 孩子页开书通过');
} catch (e) {
  console.error(errors, (await parent?.locator('body').innerText().catch(() => ''))?.slice(0, 650));
  throw e;
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  await rm(home, {recursive: true, force: true});
}
