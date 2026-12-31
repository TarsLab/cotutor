/**
 * 家长「第一单元学习小结」用临时家庭和二上原件验。直接在家庭服务记一次跟学和两轮挑战，
 * 验证没有 AI、讲稿和课本答卷时的手机、桌面显示，以及详情自动刷新。原件只读。
 * 设 PLAYWRIGHT_CORE 为本机 playwright-core 目录，运行
 * node scripts/probe-first-unit-summary.mjs <统编语文二上.pdf> [--webkit]
 */
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { QUIET_ARGS } from './_quiet.mjs';

const { chromium, webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const safari = process.argv.includes('--webkit');
const home = await mkdtemp(join(tmpdir(), 'cotutor-first-unit-summary-'));
process.env.HOME = process.env.USERPROFILE = home;
for (const key of Object.keys(process.env)) if (key.startsWith('COTUTOR_')) delete process.env[key];
const errors = [];
globalThis.fetch = async () => { errors.push('服务端外发'); throw Error('读小结不应对外请求'); };
let server, browser;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, createHandler, route } = await import('../src/app/http/app.ts');
  const { firstUnits } = await import('../src/runtime/journal/first-unit-lessons.ts');
  const { noteFirstUnit, firstUnitPlay } = await import('../src/runtime/journal/first-unit.ts');
  const { source, lessons, game } = firstUnits.find(u => u.term === '二上');
  const file = '语文二年级上册-统编版.pdf';
  let clock = Date.UTC(2026, 10, 25, 8);
  const now = () => new Date(clock += 1000);
  const { root } = await initWorkspace({ slug:'summary', grade:2, now:now(), dir:join(home, 'ws') });
  const ctx = createContext(loadWorkspace(root), { env:{ HOME:home }, now });
  assert.ok(!ctx.bailian.status().ready);
  await mkdir(ctx.ws.paths.textbooks, { recursive:true });
  await copyFile(process.argv[2], join(ctx.ws.paths.textbooks, file));
  server = createServer(createHandler(ctx));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const shelf = '/api/parent/books';
  const result = async () => (await route('GET', shelf + '/result?' + new URLSearchParams({ file }), ctx)).json;
  assert.equal((await result()).firstUnit?.term, '二上', '请传入统编版语文二上原件');
  browser = safari ? await webkit.launch() : await chromium.launch({ channel:'chrome', args:QUIET_ARGS });
  const open = async mobile => {
    const viewport = mobile ? { width:390, height:844 } : { width:1160, height:860 };
    const page = await browser.newPage({ viewport, hasTouch:mobile, isMobile:mobile, serviceWorkers:'block' });
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      errors.push(r.request().url());
      return r.abort();
    });
    const card = page.locator('.first-unit');
    const check = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.PROBE_OUT) await card.screenshot({ path:join(process.env.PROBE_OUT, name + '.png') });
    };
    await page.goto(origin + '/parent/books');
    const link = page.getByRole('link', { name:'看结果 ›' });
    if (mobile) await link.tap(); else await link.click();
    await card.getByText('第一单元学习小结').waitFor();
    return { page, card, check, recent:card.locator('.recent') };
  };
  let { page, card, check, recent } = await open(true);
  await card.getByText(/还没有学习记录/).waitFor();
  await check('empty');
  const mark = (index, event) => noteFirstUnit(root, source, lessons[index].entry, event, now());
  const play = body => firstUnitPlay(root, source, lessons[0].entry, body, now());
  await mark(0, 'view');
  await mark(0, { guide:'9.q1' });
  await mark(0, { guide:'9.q1' });
  const { deal } = await play({ op:'open' });
  await play({ op:'save', deal, picks:game.answer.slice(0, 1) });
  await page.reload();
  await recent.getByText('挑战进行中').waitFor();
  await recent.getByText('看过').waitFor();
  await recent.getByText('跟着做过 1 题').waitFor();
  await recent.getByText(lessons[0].ask).waitFor();
  await recent.getByText(/接下来可以读《我是什么》/).waitFor();
  await card.locator('summary').tap();
  assert.equal((await play({ op:'check', deal, picks:game.answer.toReversed() })).state, 'again');
  assert.equal((await play({ op:'check', deal, picks:game.answer })).state, 'done');
  // 不重载，等五秒轮询后逐课详情仍然展开。
  await recent.getByText('提示后完成挑战').waitFor();
  await card.locator('details[open]').getByText(lessons[2].ask).waitFor();
  await check('assisted');
  const next = await play({ op:'open' });
  assert.equal((await play({ op:'check', deal:next.deal, picks:game.answer })).state, 'done');
  await page.reload();
  await recent.getByText('独立完成挑战').waitFor();
  await check('independent');
  await mark(1, { guide:'11.q1' });
  await mark(2, 'view');
  await page.close();
  ({ page, card, check, recent } = await open(false));
  await recent.getByText(lessons[2].ask).waitFor();
  assert.doesNotMatch(await recent.innerText(), /接下来可以读|完成挑战|跟着做过/);
  await card.locator('summary').click();
  await card.locator('details').getByText('独立完成挑战', { exact:true }).waitFor();
  assert.doesNotMatch(await card.innerText(), /提示后完成挑战|已掌握/);
  await check('all');
  await page.getByRole('button', { name:'查看练习记录' }).click();
  await page.getByText(/还没有可以查看的答卷/).waitFor();
  assert.doesNotMatch(JSON.stringify((await result()).firstUnit), /"answer"|"picks"|"deal"|"hint"|"saved"|9\.q1/);
  assert.doesNotMatch(JSON.stringify((await route('GET', shelf, ctx)).json), /firstUnit/);
  await writeFile(join(root, 'book-prose', source, 'first-unit.json'), '{');
  await page.reload();
  await card.getByText(/暂时读不到小结/).waitFor();
  await page.getByRole('button', { name:'查看练习记录' }).waitFor();
  await page.unrouteAll({ behavior:'wait' });
  assert.deepEqual(errors, []);
  console.log(safari ? 'WebKit' : 'Chrome', '家长小结、提示与独立挑战、逐课刷新、原答卷分离及异常显示通过');
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  await rm(home, { recursive:true, force:true });
}
