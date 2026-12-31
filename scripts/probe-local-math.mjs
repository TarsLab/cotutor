/**
 * 无 Key 从普通 HTTP 域名进合成数学课，点选、手写、交卷、退出重进后核对家长记录。
 * 题稿、单行答卷程序和判据为本机替身。原笔、交卷、重进和家长记录都走家庭服务。
 * 先 pnpm run build:stage，再设 PLAYWRIGHT_CORE 为本机 playwright-core 包目录运行。可加 --webkit。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { QUIET_ARGS } from './_quiet.mjs';

const { chromium, webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const safari = process.argv.includes('--webkit');
const home = await mkdtemp(join(tmpdir(), 'cotutor-local-math-'));
process.env.HOME = process.env.USERPROFILE = home;
for (const k of Object.keys(process.env)) if (k.startsWith('COTUTOR_')) delete process.env[k];
const errors = [], calls = [];
globalThis.fetch = async () => { errors.push('服务端不应外发'); throw Error('禁止联网'); };
const sheet = `({blanks, ink, event}) => {
  const pick = event?.type === 'click' ? Number(event.target.slice(4)) : 0;
  const selected = pick || ink[0]?.[0]?.[0]?.[0];
  return {v:1, state:{}, tree:{tag:'fragment', children:[
    {tag:'trial'},
    {tag:'div', attrs:{'data-paper-cell':'$0'}, children:blanks[0].choices.map((label,i) =>
      ({tag:'button', attrs:{'aria-pressed':selected===i+1}, events:{click:'pick'+(i+1)}, children:[label]}))},
    {tag:'field', index:1}]},
    ...(pick && {edits:[{cell:0, ink:[[[pick,0]]]}]})};
}`;

let server, browser;
try {
  const { installMathPractice, judge } = await import('../tests/_book-teaching-tool.ts');
  const { withSheetPreview } = await import('../src/runtime/journal/book-sheet-grade.ts');
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
  const { root } = await initWorkspace({ slug: 'local-grade', grade: 2, dir: join(home, 'ws') });
  const ws = loadWorkspace(root), file = ws.config.tutors['math-tutor'].book = '数学二年级上册.pdf';
  const ctx = createContext(ws, { env: { HOME: home } });
  assert.ok(!ws.sandbox && !ctx.bailian.status().ready && !ctx.runner.canLook());
  await installMathPractice(ws, file, new Date());
  const handler = createHandler(ctx);
  server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://family.test');
    // 合成稿只有本地逐页文件。给舞台提供唯一一行的试用程序，家庭服务仍按原件和本课版本交卷。
    if (u.pathname === '/api/kid/textbook/tool') {
      const source = u.searchParams.get('mode') === 'answer' ? sheet : '()=>({state:{},tree:["span",{},"试试看"]})';
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
        source, bytes: Buffer.byteLength(source), sha256: createHash('sha256').update(source).digest('hex'),
      }));
    }
    if (u.pathname === '/api/kid/textbook/lines') {
      const answer = await route('GET', req.url, ctx);
      return res.writeHead(answer.status, { 'content-type': 'application/json' }).end(JSON.stringify({ ...answer.json, generation: 'probe' }));
    }
    if (u.searchParams.get('generation') === 'probe') {
      u.searchParams.delete('generation');
      req.url = u.pathname + u.search;
    }
    if (u.pathname === '/api/kid/textbook/grid-grade' && req.method === 'POST') calls.push(u);
    withSheetPreview(root, () => judge, () => handler(req, res));
  });
  server.on('upgrade', (_, socket) => { errors.push('不应开通话'); socket.destroy(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://family.test:' + server.address().port, local = 'http://127.0.0.1:' + server.address().port;
  ctx.listen = () => ({ https: false, name: origin, ip: local });
  browser = safari ? await webkit.launch({ executablePath: process.env.WEBKIT_BIN }) : await chromium.launch({
    channel: 'chrome', args: [...QUIET_ARGS, '--no-proxy-server', '--host-resolver-rules=MAP family.test 127.0.0.1'],
  });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async r => {
    const url = new URL(r.request().url());
    if (url.protocol === 'blob:') return r.continue();
    if (url.origin !== origin) { errors.push(url.hostname); return r.abort(); }
    if (safari) return r.fulfill({ response: await r.fetch({ url: local + url.pathname + url.search }) });
    return r.continue();
  });
  await page.goto(origin);
  assert.equal(await page.evaluate(() => isSecureContext), false);
  const stage = page.frameLocator('#st-frame');
  const open = async () => {
    await page.locator('#tabs [data-tutor=math-tutor]').tap();
    await page.locator('.pc.front .home-textbook').first().tap();
    await stage.locator('.bk-page-pencil').first().tap();
    await stage.locator('section[data-sheet-ready]').first().waitFor();
  };
  const leave = async () => {
    await stage.locator('.bk-page-close').first().tap();
    const done = page.waitForResponse(r => r.url().includes('/api/kid/leave?'));
    await page.locator('#st-x').tap();
    assert.equal((await (await done).json()).gone, true);
  };
  await open();
  await stage.getByText('甲', { exact: true }).tap();
  await stage.locator('.bk-blank-target').first().tap();
  const b = await stage.locator('.bk-blank-window').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * .22);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * .74, { steps: 14 });
  await page.mouse.up();
  await stage.locator('.bk-blank-zoom path').first().waitFor({ state: 'attached' });
  await stage.getByText('写好了', { exact: true }).tap();
  await stage.locator('.bk-paper-line[data-state=saved]').waitFor();
  assert.equal(calls[0].searchParams.get('local'), '1');
  assert.equal(await stage.locator('.bk-page-submit').count(), 0);
  await leave();
  await open();
  assert.equal(await stage.locator('.bk-page-submit').count(), 0, '已核对过的选择和待一起看的手写都不催交');
  await stage.getByText('乙', { exact: true }).tap();
  await stage.getByText('写好了', { exact: true }).tap();
  await stage.locator('.bk-paper-line[data-state=saved]').waitFor();
  await page.setViewportSize({ width: 768, height: 1024 });
  await leave();
  await open();
  assert.equal(await stage.locator('.bk-page-submit').count(), 0);
  assert.ok(await stage.locator('.bk-blank-target path').count());
  await leave();
  await page.unrouteAll({ behavior: 'wait' });
  const { rows } = (await route('GET', '/api/parent/books/practice?' + new URLSearchParams({ file }), ctx)).json;
  assert.deepEqual(rows.map(r => [r.practiced, r.checked, r.pending]), [[2, 1, 1]]);
  assert.equal(calls.length, 2);
  assert.deepEqual(errors, []);
  console.log(safari ? 'WebKit' : 'Chrome', 'HTTP 数学选择与手写同交、转屏重进和家长记录通过');
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  await rm(home, { recursive: true, force: true });
}
