/**
 * 二下第 61 页转盘的换包验收。--pdf 原书 --a 十次版 --b 五次版 [--out 截图目录] [--browser chromium|webkit]。
 * 同一个临时家庭和服务进程走家长导入、孩子开书、跟学和重进，区分换稿与重启服务。
 * 加 --publish-trial 才向相邻 cotutor-member 的私有试用区上传并走家长下载，最后离线冷启动。
 * --member-fixtures 签名目录用回环会员服务，读取已签的 A.json、B.json。--member 临时HOME 用已登录的云端试点家庭。
 * --auto-guides 仅与 --member-fixtures 合用。首装 A 后，在孩子转动时由首页触发 B 自动下载，核对在读讲稿、声音、记录纸和离线恢复。
 * 真云先上架 A，日志出现「等待发布」后上架 B，再创建 --out 目录下的 release-B。--member-latest 临时HOME 只验 B。
 * 会员模式使用独立的普通家庭，探针不读取凭据、不签名、不发布。家长课本页完成安装，断网重启后检查续玩和回退。
 * 保留本机笔迹保存，拦截外站和按句取音。prepareSquares 静音但仍记录真实 Web Audio 播放。
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { activeZoneDir, installedZonesDir, guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { verifyProgramPatch } from '../src/schema/program-patch.ts';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { prepareSquares } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';
import { fakeMember } from '../tests/_fake-member.ts';

const { values: { pdf, a, b, out, browser: engine = 'chromium', 'publish-trial': publish, 'auto-guides': autoGuides,
  member: live, 'member-latest': latest, 'member-fixtures': fixtures } } = parseArgs({
  options: { 'publish-trial': { type: 'boolean' }, 'auto-guides': { type: 'boolean' },
    ...Object.fromEntries(['pdf', 'a', 'b', 'out', 'browser', 'member', 'member-latest', 'member-fixtures'].map(name => [name, { type: 'string' }])) },
});
assert.ok(pdf && (a || latest) && b && process.env.PLAYWRIGHT_CORE, '需要 --pdf、--a、--b 和 PLAYWRIGHT_CORE');
assert.ok(['chromium', 'webkit'].includes(engine));
assert.ok([publish, live, latest, fixtures].filter(Boolean).length <= 1, '请选择一种发布或会员验收模式');
assert.ok(!autoGuides || fixtures, '--auto-guides 只用于 --member-fixtures 本机验收');
const signal = out && join(out, 'release-B');
if (live) assert.ok(signal && !existsSync(signal), '先指定没有 release-B 的 --out 目录');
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
const fake = fixtures && await fakeMember();
const member = fake ? { url: fake.url } : live || latest ? { home: resolve(live || latest) } : undefined;
const service = await pageService(probeDir('cotutor-probe-program-'), {
  sandbox: !member, member, autoGuides, catalog: trial?.catalog, mathTextbook: resolve(pdf), mathPage: 61, mathTitle: '万以内数的认识',
}).catch(async e => { await trial?.close(); await fake?.close(); throw e; });
let browser, page, stage, game;
const shot = async name => {
  if (out && page) await page.screenshot({ path: resolve(out, [engine, zone, name].join('-') + '.png') });
};
const action = id => game.locator('[data-action="' + id + '"]:enabled');
const state = value => stage.locator('.bk-program[data-state="' + value + '"]').waitFor();
const starts = () => stage.locator('.bk-board').evaluate(() => window.lessonStarts);
const heard = before => page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.lessonStarts > n,
  before, { timeout: 5000 });

const book = new URLSearchParams({ file: basename(pdf) });
async function post(path, body = {}, expected = 200) {
  const res = await fetch(service.base + '/api/parent/' + path, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: service.base }, body: JSON.stringify(body),
  });
  assert.equal(res.status, expected);
  return res.json();
}

async function checkMember() {
  if (fake) {
    const check = 'books/program-check?' + book;
    await post(check, {}, 401);
    const { attemptId } = await post('member/login/start', { label: '转盘验收' });
    assert.ok((await post('member/login/poll', { attemptId })).loggedIn);
    fake.textbooks.locked = true;
    await post(check, {}, 403);
    fake.textbooks.locked = false;
    assert.ok(!fake.calls.some(c => c.store));
    console.log(engine, '回环会员未登录 401，未开通 403，都没有取文件');
  }
  const { session } = await (await fetch(service.base + '/api/parent/member')).json();
  assert.ok(session.loggedIn, '请先在独立的临时 HOME 登录试点家庭');
  console.log(engine, fake ? '回环会员' : '云端会员', '已登录，普通临时家庭');
}

// 仅在回环服务模拟旧弹窗、确认时失去授权、签名失效与文件损坏。恢复正常后仍用原弹窗安装。
async function failedUpdates(info) {
  const path = 'books/program-install?' + book;
  const root = installedZonesDir(service.workspace, fake.textbooks.program.source);
  const active = await activeZoneDir(root);
  const old = JSON.parse(readFileSync(join(active, '.program.json')));
  const choice = ({ revision, sha256 }) => ({ revision, sha256 });
  await post(path, choice(old), 400);
  fake.textbooks.locked = true;
  await post(path, choice(info), 403);
  fake.textbooks.locked = false;
  const signed = fake.textbooks.program;
  fake.textbooks.program = { ...signed, bytes: signed.bytes + 1 };
  await post(path, choice(info), 400);
  fake.textbooks.program = signed;
  assert.equal(fake.calls.filter(c => c.store).length, 1, '旧弹窗、撤权或坏签名不能触发下载');
  const file = 'program.zones.json';
  fake.state.interrupt = file;
  await post(path, choice(info), 400);
  delete fake.state.interrupt;
  const data = fake.content[file];
  fake.content[file] = Buffer.alloc(data.length);
  await post(path, choice(info), 400);
  fake.content[file] = data;
  assert.equal(await activeZoneDir(root), active);
  const raw = readFileSync(join(active, '.program.zones.json'));
  assert.equal(verifyProgramPatch(raw, JSON.parse(readFileSync(join(active, '.program.json')))).sha256, old.sha256);
  console.log(engine, '旧弹窗、撤权、坏签名、下载中断和等长坏文件均保留已安装的 A 版');
}

async function memberPack(file, rollback = false) {
  const raw = readFileSync(file);
  const { content: { source: { sha256: source }, revision } } = parseZonePack(raw.toString());
  if (fake && !rollback) {
    fake.textbooks.program = JSON.parse(readFileSync(join(fixtures, file === a ? 'A.json' : 'B.json')));
    fake.content['program.zones.json'] = raw;
  }
  const parent = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1120, height: 820 } });
  const press = async (action, name) => {
    const [res] = await Promise.all([
      parent.waitForResponse(r => r.request().method() === 'POST' &&
        new URL(r.url()).pathname === '/api/parent/books/program-' + action, { timeout: 90000 }),
      parent.getByRole('button', { name, exact: true }).click({ timeout: 15000 }),
    ]);
    assert.equal(res.status(), 200, name + ' 未成功');
    const result = await res.json();
    assert.equal(result.revision, revision);
    assert.ok(!/https?:\/\/|signature|Bearer|refreshToken/.test(JSON.stringify(result)));
    return result;
  };
  try {
    await parent.goto(service.base + '/parent/books?' + book);
    if (rollback) await press('rollback', '回退第 61 页');
    else {
      const info = await press('check', '检查第 61 页更新');
      assert.equal(info.bytes, raw.length);
      assert.equal(info.sha256, digest(raw));
      if (fake && file === b) await failedUpdates(info);
      await press('install', '安装第 ' + revision + ' 版');
    }
    await parent.getByText(rollback ? '第 61 页已回退' : '第 61 页已安装', { exact: true }).waitFor({ timeout: 5000 });
    if (out) await parent.screenshot({ path: resolve(out, engine + (rollback ? '-回退-' : '-安装-') + revision + '.png') });
  } finally { await parent.close(); }
  const dir = await activeZoneDir(installedZonesDir(service.workspace, source));
  const installed = readFileSync(join(dir, '.program.zones.json'));
  const manifest = verifyProgramPatch(installed, JSON.parse(readFileSync(join(dir, '.program.json'))));
  assert.equal(manifest.revision, revision);
  assert.ok(raw.equals(installed));
  if (out && !rollback) writeFileSync(resolve(out, engine + '-' + revision + '.zones.json'), installed);
  console.log(engine, rollback ? '离线回退' : '会员安装', revision, '本机验签及逐字节复核通过', installed.length, digest(installed));
}

async function install(file) {
  if (member) return memberPack(file);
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
  if (member) {
    assert.equal(lines.pages.length, 23, '单题安装不应替换原单元目录');
    const column = lines.zones.find(p => p.page === 66)?.zones.find(z => z.id === '61-1');
    assert.equal(column?.children?.length, 4, '同页其余题仍应可见');
    console.log(engine, '保留原单元 23 页和本页 4 道题');
  }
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
  const intro = stage.locator('.bk-explore-start[data-zone="' + zone + '"]');
  await intro.waitFor();
  const poster = intro.locator('.bk-try-program');
  await poster.locator('svg').waitFor();
  assert.equal(await poster.getAttribute('data-state'), expected, '题面预览保留本版已有落点');
  const picture = await poster.locator('svg').textContent();
  assert.equal(await starts(), before, '进题只读题，不自动跟学');
  await intro.locator('.bk-try-guide').tap();
  await heard(before);
  await stage.locator('.bk-try-back').tap();
  assert.deepEqual(failures, []);
  await poster.locator('svg').waitFor();
  await poster.tap();
  await state(expected);
  assert.equal(await stage.locator('.bk-program > svg').textContent(), picture, '题面和开局的扇区与计数一致');
  console.log(engine, '已打开', id, lines.generation, '录音', bundle.clips.length, '恢复步数', expected.length);
  const opened = { id, url: guide.url(), generation: lines.generation, source: bundle.source };
  if (!autoGuides) return opened;
  const dir = join(installedZonesDir(service.workspace, fake.textbooks.program.source), '.packages', lines.generation);
  const raw = readFileSync(join(dir, '.program.zones.json'));
  const { revision } = verifyProgramPatch(raw, JSON.parse(readFileSync(join(dir, '.program.json'))));
  const signed = JSON.parse(raw).content.pages[0].zones[0].children[0].teacher.activity.parts[0].work.program;
  assert.equal(id, signed.id);
  assert.ok(isDeepStrictEqual(bundle, signed.bundle), '点题返回的玩法和录音应与本代签名包相符');
  const audio = Object.fromEntries(signed.bundle.clips.map(c => [c.id, digest(Buffer.from(c.mp3, 'base64'))]));
  return { ...opened, revision, audio };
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

// 记录 Web Audio 实际启动的原始音频摘要。解码和播放仍由浏览器完成，prepareSquares 只把输出静音。
async function traceProgramAudio(target) {
  await target.addInitScript(() => {
    if (window === window.top) return;
    const clips = new WeakMap();
    const decode = AudioContext.prototype.decodeAudioData, start = AudioBufferSourceNode.prototype.start;
    AudioContext.prototype.decodeAudioData = function (data, ...args) {
      const hash = crypto.subtle.digest('SHA-256', data.slice(0)).then(bytes =>
        Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''));
      const task = decode.call(this, data, ...args);
      task.then(buffer => clips.set(buffer, hash), () => {});
      return task;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args);
      window.lastProgramAudio = clips.get(this.buffer);
      return result;
    };
  });
}

async function replay(program, cue) {
  const before = await starts();
  await action('listen').tap();
  await heard(before);
  const sha = await game.evaluate(() => window.lastProgramAudio);
  assert.equal(sha, program.audio[cue], '实际播放的声音应来自本局的签名包');
}

// 模拟孩子在记录纸落笔。由真实输入事件进入保存链，重开时逐笔对照 SVG 路径。
async function paper(expected, row) {
  const work = stage.locator('.bk-explore-work');
  const turns = await game.getAttribute('data-state');
  await work.getByRole('button', { name: '记一记', exact: true }).tap();
  const drawing = work.locator('svg[data-drawing]');
  await drawing.waitFor();
  const paths = () => drawing.locator('path').evaluateAll(nodes => nodes.map(p => p.getAttribute('d')));
  assert.deepEqual(await paths(), expected, '本题手写记录必须来自同一玩法');
  if (row !== undefined) {
    const { x, y, width, height } = await drawing.boundingBox();
    await page.mouse.move(x + width * .2, y + height * row);
    await page.mouse.down();
    await page.mouse.move(x + width * .55, y + height * (row + .12), { steps: 6 });
    await page.mouse.up();
    await drawing.locator('path').nth(expected.length).waitFor({ state: 'attached' });
  }
  const saved = await paths();
  assert.equal(saved.length, expected.length + Number(row !== undefined));
  assert.deepEqual(saved.slice(0, expected.length), expected);
  await shot('记录-' + saved.length + '笔-' + turns.length + '步');
  await work.getByRole('button', { name: '回到游戏', exact: true }).tap();
  await state(turns);
  return saved;
}

async function rotateGame(portrait, expected) {
  const viewport = portrait ? { width: 768, height: 1024 } : { width: 1024, height: 768 };
  await page.setViewportSize(viewport);
  await game.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await state(expected);
  for (const target of [game.locator('svg'), action('spin'), action('listen')]) {
    const rect = await target.boundingBox();
    assert.ok(rect && rect.width > 0 && rect.height > 0 && rect.x >= -1 && rect.y >= -1 &&
      rect.x + rect.width <= viewport.width + 1 && rect.y + rect.height <= viewport.height + 1, '转屏后转盘和按钮应在视口内');
  }
  await shot((portrait ? '竖屏-' : '横屏-') + expected.length + '步');
}

async function updateDuringPlay(first) {
  const prior = await spinTo(9);
  const note = await paper([], .2);
  await service.advanceGuideDay();
  const before = fake.calls.length;
  const next = JSON.parse(readFileSync(join(fixtures, 'B.json')));
  const raw = readFileSync(b);
  verifyProgramPatch(raw, next);
  const root = installedZonesDir(service.workspace, next.source);
  fake.textbooks.program = next;
  fake.content['program.zones.json'] = raw;
  // 卡在第二次下载的响应头前。孩子在旧版转完第十次，等文件到齐再检查原来的声音和记录。
  const pending = Promise.withResolvers(), release = Promise.withResolvers();
  fake.state.onObject = async path => {
    pending.resolve(path);
    await release.promise;
  };
  let turns;
  try {
    const home = await browser.newPage({ serviceWorkers: 'block' });
    try {
      await prepareSquares(home);
      await home.route(/^https?:/, route => new URL(route.request().url()).origin === service.base ? route.continue() : route.abort());
      await Promise.all([home.waitForResponse(r => r.url() === service.base + '/api/kid/home' && r.ok()), home.goto(service.base)]);
    } finally { await home.close(); }
    const timeout = AbortSignal.timeout(15000);
    assert.equal(await Promise.race([pending.promise, new Promise((_, reject) =>
      timeout.addEventListener('abort', () => reject(Error('打开首页没有自动取新版转盘'))))]), 'program.zones.json');
    await rotateGame(true, prior);
    turns = await spinTo(10);
    assert.equal(turns.slice(0, 9), prior);
    assert.equal(basename(await activeZoneDir(root)), first.generation, '下载未完成，不能替换旧版');
  } finally {
    release.resolve();
    delete fake.state.onObject;
  }
  await service.guideIdle();
  const active = await activeZoneDir(root);
  assert.notEqual(basename(active), first.generation);
  const installed = readFileSync(join(active, '.program.zones.json'));
  const proof = verifyProgramPatch(installed, JSON.parse(readFileSync(join(active, '.program.json'))));
  assert.equal(proof.revision, next.revision);
  assert.ok(installed.equals(raw));
  const requests = fake.calls.slice(before).filter(c => c.store || c.url.startsWith('/v1/programs/'));
  assert.equal(requests.length, 3);
  const [check, sign, file] = requests;
  const params = new URL(check.url, fake.url).searchParams;
  assert.ok(check.auth && sign.auth && !file.auth && file.store);
  assert.equal(params.get('check'), '1');
  assert.equal(params.get('current'), String(first.revision));
  assert.ok(!new URL(sign.url, fake.url).searchParams.has('check'));
  await state(turns);
  await replay(first, 'switch');
  const notes = await paper(note, .55);
  // B 版十次结束，原课还能继续转第十一次。三段落点均须在断网回退后逐一还原。
  await rotateGame(false, turns);
  const saved = await spinTo(11);
  assert.equal(saved.slice(0, 10), turns);
  console.log(engine, '首页自动更新', first.revision, '→', next.revision, '仅下载一次', raw.length, '字节，课中转屏、第十次落点、换人录音及两笔记录通过');
  return { ...first, notes, saved };
}

async function startBrowser() {
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
}

async function enter() {
  page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(member ? 25000 : 9500);
  page.on('pageerror', e => failures.push(e.message));
  page.on('websocket', ws => { if (new URL(ws.url()).host !== new URL(service.base).host) failures.push(ws.url()); });
  await prepareSquares(page);
  if (autoGuides) await traceProgramAudio(page);
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(service.base).origin || url.pathname === '/api/kid/textbook/grid-voice') {
      failures.push(url.href);
      return route.abort();
    }
    if (!autoGuides && url.pathname === '/api/kid/home') {
      const home = await (await route.fetch()).json();
      return route.fulfill({ json: { ...home, ready: false } });
    }
    return route.continue();
  });
  await page.goto(service.base);
  stage = page.frameLocator('#st-frame');
  game = stage.locator('.bk-program');
}

async function firstVersion() {
  await install(a);
  await enter();
  const first = await open();
  if (autoGuides) {
    const snapshot = await updateDuringPlay(first);
    await close();
    return snapshot;
  }
  await play('A', 20);
  await action('reset').tap();
  await state('');
  // 两步记录在 A、B 都是合法状态。用它检验隔离，避免 B 忽略多余步数造成误判。
  const saved = await spinTo(2);
  await close();
  assert.equal((await open(saved)).id, first.id);
  await close();
  assert.equal(stageDigest(), initial);
  if (live) {
    console.log(engine, '等待发布 B，发布完成后创建 --out 目录下的 release-B');
    const deadline = Date.now() + 240000;
    while (!existsSync(signal)) {
      if (Date.now() > deadline) throw Error('等待发布 B 超时');
      await delay(500);
    }
  }
  return { ...first, saved };
}

async function checkPrevious(first, second) {
  assert.notEqual(second.id, first.id);
  assert.notEqual(second.generation, first.generation);
  assert.notEqual(second.source, first.source);
  const old = await fetch(first.url);
  assert.equal(old.status, 200);
  const [prior] = (await old.json()).programs;
  assert.equal(prior.id, first.id);
  assert.equal(prior.bundle.source, first.source);
}

try {
  if (member) await checkMember();
  await startBrowser();
  const first = latest ? null : await firstVersion();
  if (!autoGuides) await install(b);
  if (latest) await enter();
  const second = await open();
  if (first) await checkPrevious(first, second);
  if (trial || member) {
    await shot('更新后六格');
    if (autoGuides) {
      assert.equal(second.revision, fake.textbooks.program.revision);
      await replay(second, 'start');
    }
    const turns = await spinTo(2, true);
    const notes = autoGuides && await paper([], .4);
    await close();
    // 退出课本会并发刷新首页。等拦截器处理完再关闭浏览器，避免取消尚未读完的首页请求。
    await page.unrouteAll({ behavior: 'wait' });
    await browser.close();
    await trial?.close();
    if (fake) {
      const checks = fake.calls.filter(c => c.url.startsWith('/v1/programs/v4/20/') && c.url.includes('&check=1'));
      if (!autoGuides) assert.equal(checks.length, 3, '未开通、A、B 分别查过一次目录');
      assert.ok(checks.every(c => c.auth));
      assert.equal(fake.calls.filter(c => c.store).length, autoGuides ? 2 : 4, '自动更新只下载 A、B 各一次，手动模式另验中断和损坏的 B');
      assert.ok(!fake.calls.some(c => c.store && c.auth));
    }
    await service.restartOffline();
    if (member) {
      const { session } = await (await fetch(service.base + '/api/parent/member')).json();
      assert.equal(session.loggedIn, false, '断网重启验收应在未登录的家庭运行');
      console.log(engine, '断网重启后未登录会员');
    }
    await startBrowser();
    await enter();
    const cold = await open(turns);
    assert.equal(cold.id, second.id);
    assert.equal(cold.generation, second.generation);
    assert.equal(await game.locator('svg path').count(), 9);
    if (autoGuides) {
      assert.deepEqual(cold.audio, second.audio);
      await rotateGame(true, turns);
      await paper(notes);
      await replay(cold, 'count');
      await rotateGame(false, turns);
    }
    await shot('断网重进');
    console.log(engine, '重启家庭服务和浏览器，断网读取本地 B 版、录音和两次落点');
  }
  await play('B', 10);
  await action('reset').tap();
  await state('');
  await close();
  if (member && first) {
    await memberPack(a, true);
    const rolled = await open(first.saved);
    assert.equal(rolled.id, first.id);
    assert.equal(rolled.generation, first.generation);
    assert.equal(rolled.source, first.source);
    if (autoGuides) {
      assert.deepEqual(rolled.audio, first.audio);
      await paper(first.notes);
      await play('A', 20);
      console.log(engine, '新旧记录纸独立，离线重启和回退后逐笔复核通过');
    }
    await shot('离线回退');
    await close();
    console.log(engine, '离线回退 A 版并逐一恢复', first.saved.length, '次落点');
  }
  assert.deepEqual(failures, []);
  if (trial || member) {
    assert.equal(service.offlineFetches, 0);
    console.log(engine, '冷启动后家庭进程外部 fetch 次数', service.offlineFetches);
  }
  assert.equal(stageDigest(), initial);
  console.log(engine, '换包前后舞台摘要一致', initial);
  console.log(engine, zone, latest ? '会员 B 版首次安装和离线重进通过' : '同服务换包、保存重进、进度隔离、旧代回读和随包录音通过，孩子页未请求外网或 grid-voice');
} catch (e) {
  console.error('现场', failures, await game?.getAttribute('data-state', { timeout: 500 }).catch(() => undefined));
  await shot('现场').catch(() => {});
  throw e;
} finally {
  await page?.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
  await trial?.close();
  await fake?.close();
}
