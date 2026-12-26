/**
 * 二下第 61 页转盘的换包验收。--pdf 原书 --a 十次版 --b 五次版 [--out 截图目录] [--browser chromium|webkit]。
 * 同一个临时家庭和服务进程走家长导入、孩子开书、跟学和重进，区分换稿与重启服务。
 * 加 --publish-trial 才向相邻 cotutor-member 的私有试用区上传并走家长下载，最后离线冷启动。
 * 保留本机笔迹保存，拦截外站和按句取音。prepareSquares 静音但仍记录真实 Web Audio 播放。
 */
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { activeZoneDir, installedZonesDir, guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { parseArgs } from 'node:util';
import { prepareSquares } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { pdf, a, b, out, browser: engine = 'chromium', 'publish-trial': publish } } = parseArgs({
  options: { 'publish-trial': { type: 'boolean' },
    ...Object.fromEntries(['pdf', 'a', 'b', 'out', 'browser'].map(name => [name, { type: 'string' }])) },
});
assert.ok(pdf && a && b && process.env.PLAYWRIGHT_CORE, '需要 --pdf、--a、--b 和 PLAYWRIGHT_CORE');
assert.ok(['chromium', 'webkit'].includes(engine));
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const zone = '61-1.4', failures = [];
function stageDigest() {
  const dir = new URL('../dist/stage/', import.meta.url);
  const hash = createHash('sha256');
  for (const name of readdirSync(dir).filter(n => /\.(js|css|html)$/.test(n)).sort())
    hash.update(name).update(readFileSync(new URL(name, dir)));
  return hash.digest('hex');
}
const initial = stageDigest();
if (out) mkdirSync(out, { recursive: true });
// 本机导入不需要会员仓和云凭据。上传前确认两份均为这份原件的单题样包。
const digest = data => createHash('sha256').update(data).digest('hex');
async function cloud() {
  const fingerprint = digest(readFileSync(pdf));
  // 先固定两版字节。两次安装之间即使制稿端重新导出，也只发布这里校验过的文件。
  const files = new Map([a, b].map(path => [path, readFileSync(path)]));
  const revisions = [...files.values()].map(raw => {
    const pack = parseZonePack(raw.toString());
    assert.deepEqual(pack, JSON.parse(raw), '拒绝夹带额外字段');
    assert.equal(pack.content.source.sha256, fingerprint);
    assert.deepEqual([...activityIndex(pack.content, false).rows.keys()], [zone]);
    return pack.content.revision;
  });
  assert.ok(revisions[0] < revisions[1]);
  const { startProgramTrial } = await import('../../cotutor-member/scripts/beta-program-trial.mjs');
  const channel = await startProgramTrial();
  return { ...channel, publishFile: path => channel.publish(files.get(path)) };
}
const trial = publish ? await cloud() : null;
const service = await pageService(probeDir('cotutor-probe-program-'), {
  sandbox: true, catalog: trial?.catalog, mathTextbook: resolve(pdf), mathPage: 61, mathTitle: '万以内数的认识',
}).catch(async e => { await trial?.close(); throw e; });
let browser, page, stage, game;
const shot = async name => {
  if (out && page) await page.screenshot({ path: resolve(out, [engine, zone, name].join('-') + '.png') });
};
const action = id => game.locator('[data-action="' + id + '"]:enabled');
const state = value => stage.locator('.bk-program[data-state="' + value + '"]').waitFor();
const starts = () => stage.locator('.bk-board').evaluate(() => window.lessonStarts);
const heard = before => page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.lessonStarts > n,
  before, { timeout: 5000 });

async function install(file) {
  if (trial) {
    const info = await trial.publishFile(file);
    const { revision, source, bytes, sha256 } = info;
    console.log(engine, '云端批次', trial.id, '修订', revision, info.status, '已回读', bytes, sha256);
    // 家长入口只按本机书名查找，不传文件或版本。发布机的本地样包路径不交给家庭进程。
    const parent = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1120, height: 820 } });
    try {
      await parent.goto(service.base + '/parent/books?' + new URLSearchParams({ file: basename(pdf) }));
      const [res] = await Promise.all([
        parent.waitForResponse(r => r.url().includes('/api/parent/books/fetch?') &&
          new URL(r.url()).searchParams.get('source') === 'community', { timeout: 80000 }),
        parent.getByRole('button', { name: '从社区获取', exact: true }).click({ timeout: 15000 }),
      ]);
      const result = await res.json();
      assert.equal(res.status(), 200, result.error ?? '家长下载未成功');
      assert.equal(result.revision, revision);
      assert.equal(result.pages, 1);
      assert.equal(result.sha256, source);
      assert.equal(trial.requests.at(-1), revision);
      assert.ok(!JSON.stringify(result).includes('https://'));
      await parent.getByText('已导入分块包', { exact: true }).waitFor({ timeout: 5000 });
      if (out) await parent.screenshot({ path: resolve(out, engine + '-安装-' + revision + '.png') });
    } finally { await parent.close(); }
    const active = await activeZoneDir(installedZonesDir(service.workspace, source));
    const { pack } = JSON.parse(readFileSync(join(active, 'book.json'), 'utf8'));
    assert.equal(pack.revision, revision);
    const installed = readFileSync(join(guideObjectsDir(service.workspace, source), pack.digest + '.zones.json'));
    assert.equal(digest(installed), sha256);
    assert.equal(installed.length, bytes);
    if (out) writeFileSync(resolve(out, engine + '-' + revision + '.zones.json'), installed);
    console.log(engine, '家长端经同一目录直接下载并安装', revision, '本机复核', installed.length, digest(installed));
    return;
  }
  const result = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: readFileSync(file),
  });
  assert.equal(result.status, 200, await result.text());
}

async function open(expected = '') {
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(el => el.click());
  const [material] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?') && r.ok()),
    page.locator('.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]').tap(),
  ]);
  const lines = await material.json();
  assert.ok(lines.practiceZones?.includes(zone), '首屏未下发转盘入口');
  assert.ok(!/"mp3"\s*:/.test(JSON.stringify(lines)), '首屏提前下载了录音');
  const summary = lines.activities[zone].parts.find(p => p.work?.program)?.work.program;
  assert.ok(summary?.id && !summary.bundle, '首屏只应提供程序入口');
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const number = stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  await number.waitFor({ state: 'attached' });
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await number.boundingBox()).y - 230 });
  const before = await starts();
  const [guide] = await Promise.all([
    page.waitForResponse(r => r.url().includes('/api/kid/textbook/guide?') && r.ok()),
    number.tap(),
  ]);
  const query = new URL(guide.url()).searchParams;
  assert.deepEqual(['id', 'page', 'generation', 'program'].map(k => query.get(k)), [zone, '66', lines.generation, '1']);
  const script = await guide.json();
  assert.ok(!script.teacher && !script.prep && !script.teaching);
  const { programs } = script;
  assert.equal(programs?.length, 1);
  const [{ id, bundle }] = programs;
  assert.equal(id, summary.id);
  assert.ok(bundle.source && bundle.clips.length && bundle.clips.every(c => c.text && c.mp3));
  await heard(before);
  assert.deepEqual(failures, []);
  await stage.locator('.bk-lesson-guide .bk-work-open').tap();
  await state(expected);
  console.log(engine, '已打开', id, lines.generation, '录音', bundle.clips.length, '恢复步数', expected.length);
  return { id, url: guide.url(), generation: lines.generation, source: bundle.source };
}

async function close() {
  await stage.getByRole('button', { name: '回到讲解', exact: true }).tap();
  await stage.locator('.bk-lesson-guide .bk-square-exit').tap();
  await stage.locator('.bk-lesson-guide').waitFor({ state: 'hidden' });
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
}

async function spinTo(count, relay = false) {
  let turns = await game.getAttribute('data-state');
  while (turns.length < count) {
    await action('spin').tap();
    await stage.locator('.bk-program:not([data-state="' + turns + '"])').waitFor();
    const next = await game.getAttribute('data-state');
    assert.equal(next.slice(0, -1), turns);
    assert.match(next, relay ? /^[0-5]+$/ : /^[0-3]+$/);
    turns = next;
  }
  return turns;
}

async function play(version, count) {
  const before = await starts();
  await action('listen').tap();
  await heard(before);
  await shot(version + '-开局');
  const relay = version === 'B';
  const turns = await spinTo(count, relay);
  await action('reveal').waitFor();
  assert.equal(await action('spin').count(), 0);
  const sums = () => game.locator('svg text').evaluateAll(nodes =>
    nodes.map(n => n.textContent).filter(s => s.startsWith('和是 ')));
  assert.deepEqual(await sums(), []);
  await shot(version + '-算一算');
  await action('reveal').tap();
  await state(turns + '.s');
  await action('reset').waitFor();
  const wheel = relay ? [1, 5, 10, 50, 100, 1000] : [1, 1000, 10, 100];
  const totals = [0, 0];
  [...turns].forEach((digit, i) => { totals[relay ? i % 2 : Math.floor(i / 10)] += wheel[digit]; });
  assert.deepEqual(await sums(), totals.map(n => '和是 ' + n));
  await shot(version + '-揭晓');
  console.log(engine, version, '转盘记录', turns, '播放次数', await starts());
}

async function startBrowser() {
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
}

async function enter() {
  page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(9500);
  page.on('pageerror', e => failures.push(e.message));
  page.on('websocket', ws => { if (new URL(ws.url()).host !== new URL(service.base).host) failures.push(ws.url()); });
  await prepareSquares(page);
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(service.base).origin || url.pathname === '/api/kid/textbook/grid-voice') {
      failures.push(url.href);
      return route.abort();
    }
    if (url.pathname === '/api/kid/home') {
      const home = await (await route.fetch()).json();
      return route.fulfill({ json: { ...home, ready: false } });
    }
    return route.continue();
  });
  await page.goto(service.base);
  stage = page.frameLocator('#st-frame');
  game = stage.locator('.bk-program');
}

try {
  await startBrowser();
  await install(a);
  await enter();
  const first = await open();
  await play('A', 20);
  await action('reset').tap();
  await state('');
  // 两步记录在 A、B 都是合法状态。用它检验隔离，避免 B 忽略多余步数造成误判。
  const saved = await spinTo(2);
  await close();
  assert.equal((await open(saved)).id, first.id);
  await close();
  assert.equal(stageDigest(), initial);
  await install(b);
  const second = await open();
  assert.notEqual(second.id, first.id);
  assert.notEqual(second.generation, first.generation);
  assert.notEqual(second.source, first.source);
  const old = await fetch(first.url);
  assert.equal(old.status, 200);
  const [prior] = (await old.json()).programs;
  assert.equal(prior.id, first.id);
  assert.equal(prior.bundle.source, first.source);
  if (trial) {
    await shot('更新后六格');
    const turns = await spinTo(2, true);
    await close();
    // 退出课本会并发刷新首页。等拦截器处理完再关闭浏览器，避免取消尚未读完的首页请求。
    await page.unrouteAll({ behavior: 'wait' });
    await browser.close();
    await trial.close();
    await service.restartOffline();
    await startBrowser();
    await enter();
    const cold = await open(turns);
    assert.equal(cold.id, second.id);
    assert.equal(cold.generation, second.generation);
    assert.equal(await game.locator('svg path').count(), 9);
    await shot('断网重进');
    console.log(engine, '关闭目录并重启家庭服务和浏览器，断网读取本地 B 版、录音和两次落点');
  }
  await play('B', 10);
  await action('reset').tap();
  await state('');
  await close();
  assert.deepEqual(failures, []);
  if (trial) {
    assert.equal(service.offlineFetches, 0);
    console.log(engine, '冷启动后家庭进程外部 fetch 次数', service.offlineFetches);
  }
  assert.equal(stageDigest(), initial);
  console.log(engine, '换包前后舞台摘要一致', initial);
  console.log(engine, zone, '同服务换包、保存重进、进度隔离、旧代回读和随包录音通过，孩子页未请求外网或 grid-voice');
} catch (e) {
  console.error('现场', failures, await game?.getAttribute('data-state', { timeout: 500 }).catch(() => undefined));
  await shot('现场').catch(() => {});
  throw e;
} finally {
  await page?.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
  await trial?.close();
}
