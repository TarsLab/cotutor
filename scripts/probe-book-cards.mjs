/**
 * 二下第 61 页翻卡。node scripts/probe-book-cards.mjs --pdf 原件 --a A.zones.json [--browser chromium|webkit] [--out 截图目录]
 * 也可传入含本页的多单元试课包，交替打开两题，核对两份脚本、录音和进度。
 * 临时家庭的试用副本只从文件导入，家长和孩子都不登录会员。保留真实跟学取稿、静音解码、手势和落盘。
 * 依次翻牌后用各自的实际牌面推算期望结果，横竖屏、记录纸和离线重启都不能重新抽牌。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { walkZones } from '../src/schema/zones.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { previewLessonTools } from './_book-lesson-preview.mjs';
import { prepareSquares } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { pdf, a, browser: engine = 'chromium', out } } = parseArgs({
  options: Object.fromEntries(['pdf', 'a', 'browser', 'out'].map(k => [k, { type: 'string' }])),
});
assert.ok(pdf && a && process.env.PLAYWRIGHT_CORE, '需要 --pdf、--a 和 PLAYWRIGHT_CORE');
assert.ok(['chromium', 'webkit'].includes(engine));
const raw = readFileSync(a), zone = '61-1.3';
const pack = parseZonePack(raw.toString('utf8'));
const programs = new Map();
const wheel = '61-1.4';
walkZones(pack.content.pages.find(p => p.printed === 61).zones, q => {
  const program = q.teacher?.activity?.parts?.[0]?.work?.program;
  if (program) programs.set(q.id, program);
});
assert.ok(programs.get(zone)?.bundle);
if (pack.content.pages.length > 1) assert.ok(programs.get(wheel)?.bundle);
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const service = await pageService(probeDir('cotutor-probe-cards-'), {
  sandbox: true, offlineOnly: true, practiceOnly: true, mathTextbook: resolve(pdf), mathPage: 61, mathTitle: '万以内数的认识',
});
const landscape = { width: 1024, height: 768 }, portrait = { width: 768, height: 1024 };
const errors = [];
let browser, page, stage, game;
const group = id => game.locator('g[data-group="' + id + '"]');
const action = id => game.locator('[data-action="' + id + '"]:enabled');
const shot = name => out && page && page.screenshot({ path: resolve(out, engine + '-61-1.3-' + name + '.png') });
const saved = () => game.getAttribute('data-state');
const restored = state => stage.locator('.bk-program[aria-busy="false"][data-state="' + state + '"]').waitFor();

async function change(perform) {
  const prior = await saved();
  await perform();
  await stage.locator('.bk-program[aria-busy="false"]:not([data-state="' + prior + '"])').waitFor();
}

async function hear(trigger) {
  const count = await stage.locator('.bk-board').evaluate(() => window.lessonStarts);
  await trigger.tap();
  await page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.lessonStarts > n, count);
}

async function open(state = '') {
  page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  await prepareSquares(page);
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.origin !== service.base || url.pathname === '/api/kid/textbook/grid-voice') {
      errors.push(url.pathname);
      return route.abort();
    }
    if (url.pathname === '/api/kid/home') {
      const home = await (await route.fetch()).json();
      if (home.ready) errors.push('试课不应开启通话');
      return route.fulfill({ json: home });
    }
    return route.continue();
  });
  const { pages, source } = pack.content;
  await previewLessonTools(page, pages, lessonActivities(pages, source.sha256));
  await page.goto(service.base);
  stage = page.frameLocator('#st-frame');
  game = stage.locator('.bk-program');
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
  // 页签先选中，书架才开始横滚。等停到数学页再点书，避免触摸打断切换而点到相邻页。
  await page.waitForFunction(() => {
    const shelf = document.querySelector('#pages');
    const panel = shelf.querySelector('.pc.front[data-tutor="math-tutor"]');
    return panel && Math.abs(panel.offsetLeft - shelf.firstElementChild.offsetLeft - shelf.scrollLeft) < 2;
  });
  const get = path => page.waitForResponse(r => r.url().includes('/api/kid/textbook/' + path + '?') && r.ok());
  const [book] = await Promise.all([get('lines'),
    page.locator('.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]').tap()]);
  const lines = await book.json();
  assert.ok(lines.practiceZones.includes(zone));
  for (const [id, program] of programs) {
    const entry = lines.activities[id].parts[0].work.program;
    assert.ok(entry.id === program.id && !entry.bundle);
  }
  assert.ok(!/"mp3"\s*:/.test(JSON.stringify(lines)));
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  await enter(zone, state);
}

async function scrollToQuestion(zone) {
  const number = stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await number.boundingBox()).y - 230 });
  return number;
}

// 进题保持安静。第一次明确点跟学听开场，续局可从题面直达游戏。
async function openGame(zone, before, expected, listen = false) {
  const intro = stage.locator('.bk-explore-start[data-zone="' + zone + '"]');
  await intro.waitFor();
  const poster = intro.locator('.bk-try-program');
  await poster.locator('svg').waitFor();
  assert.equal(await poster.getAttribute('data-state'), expected, '预览局面不能重置进度');
  assert.equal(await poster.locator('[role=button],[data-action],[tabindex]').count(), 0, '预览图里没有可用动作');
  const drawing = await poster.locator('svg').textContent();
  if (!expected) await shot(zone + '-题面');
  assert.equal(await intro.evaluate(() => window.lessonStarts), before, '读题不应播放任何跟学录音');
  if (listen) {
    await hear(intro.locator('.bk-try-guide'));
    await stage.locator('.bk-try-back').tap();
  }
  await (listen ? intro.locator('.bk-work-open') : poster).tap();
  await restored(expected);
  assert.equal(await game.locator('svg').textContent(), drawing, '打开前后核对画面');
}

async function enter(zone, state) {
  const program = programs.get(zone);
  const number = await scrollToQuestion(zone);
  const before = await number.evaluate(() => window.lessonStarts);
  const [response] = await Promise.all([page.waitForResponse(r => r.url().includes('/api/kid/textbook/guide?') &&
    new URL(r.url()).searchParams.get('id') === zone && r.ok()), number.tap()]);
  const guide = await response.json();
  assert.ok(!guide.teacher && !guide.prep && !guide.teaching);
  assert.ok(isDeepStrictEqual(guide.programs, [program]), '点题应取到本地原包的脚本和录音');
  await openGame(zone, before, state, !state);
  await hear(action('listen'));
}

async function rotate(viewport) {
  const state = await saved();
  await page.setViewportSize(viewport);
  await game.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await restored(state);
  for (const target of [game.locator('svg'), action('listen')]) {
    const box = await target.boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0 && box.x >= -1 && box.y >= -1 &&
      box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1);
  }
}

async function paper(note) {
  const state = await saved();
  await stage.getByRole('button', { name: '记一记', exact: true }).tap();
  const sheet = stage.locator('svg[data-drawing]');
  if (!note) {
    const { x, y, width, height } = await sheet.boundingBox();
    await page.mouse.move(x + .2 * width, y + .3 * height);
    await page.mouse.down();
    await page.mouse.move(x + .5 * width, y + .4 * height, { steps: 6 });
    await page.mouse.up();
  }
  const path = await sheet.locator('path').getAttribute('d');
  assert.ok(path && (!note || note === path));
  await stage.getByRole('button', { name: '回到游戏', exact: true }).tap();
  await restored(state);
  return path;
}

try {
  if (raw.byteLength > 64 * 1024 * 1024) {
    // 大型带音副本只允许从本机文件导入临时家庭，家长页上传限制不变。
    const ws = loadWorkspace(service.workspace);
    assert.ok(ws.sandbox);
    const result = await installZonePack(ws, raw.toString('utf8'));
    assert.equal(result.pages, pack.content.pages.length);
    assert.ok(result.guideAudio?.clips);
  } else {
    const result = await fetch(service.base + '/api/parent/books/import', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: raw,
    });
    assert.equal(result.status, 200, await result.text());
  }
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
  await open();
  await shot('翻牌');
  const cards = [];
  for (let i = 0; i < 8; i++) {
    if (i === 3) await rotate(portrait);
    const card = group('card-' + i);
    await change(() => card.tap());
    const digit = await card.locator('text').textContent();
    assert.match(digit, /^\d$/);
    cards.push({ id: 'card-' + i, digit });
  }
  assert.equal(new Set(cards.map(c => c.digit)).size, 8);
  await shot('竖屏');
  const rows = [cards.slice(0, 4), cards.slice(4)].map(hand => hand.sort((a, b) => b.digit - a.digit));
  const order = rows.flat(), numbers = rows.map(row => row.map(c => c.digit).join(''));
  // 先拖到百位，和直接点牌落到千位区分开。落点只负责几何命中，自己不截获指针。
  const from = group(order[1].id), to = group('slot-1');
  const card = await from.boundingBox(), slot = await to.boundingBox();
  await change(async () => {
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
    await page.mouse.down();
    await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2, { steps: 8 });
    await page.mouse.up();
  });
  const placed = await from.boundingBox();
  assert.ok(Math.hypot(placed.x - slot.x, placed.y - slot.y) < 3, '百位未吸附');
  await rotate(landscape);
  await change(() => group(order[0].id).tap());
  const state = await saved(), note = await paper();
  await stage.getByRole('button', { name: '回到讲解', exact: true }).tap();
  await stage.locator('.bk-lesson-guide .bk-square-exit').tap();
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await page.unrouteAll({ behavior: 'wait' });
  await page.close();
  await service.restartOffline();
  await open(state);
  await paper(note);
  await shot('续局');
  for (const { id } of order.slice(2)) await change(() => group(id).tap());
  await change(() => action('compare').tap());
  const text = await game.locator('svg text').allTextContents();
  for (const number of numbers) assert.ok(text.includes(number), '比较页缺少实际摆出的四位数 ' + number);
  assert.ok(text.includes(numbers[0] > numbers[1] ? '>' : '<'));
  await shot('比较');
  await change(() => action('switch').tap());
  assert.match(await saved(), /\.min\.--------$/);
  for (const { id, digit } of cards) assert.equal(await group(id).locator('text').textContent(), digit);
  if (programs.has(wheel)) {
    const cardsState = await saved();
    const back = async () => {
      await stage.getByRole('button', { name: '回到讲解', exact: true }).tap();
      await stage.locator('.bk-lesson-guide .bk-square-exit').tap();
      await stage.locator('.bk-lesson-guide').waitFor({ state: 'hidden' });
    };
    await back();
    await enter(wheel, '');
    await change(() => action('spin').tap());
    const turns = await saved();
    assert.match(turns, /^[0-3]$/);
    await shot('同页转盘');
    await back();
    // 同一课内再次打开可复用已装入的题稿，不强求再发一次加载请求。
    for (const [id, expected] of [[zone, cardsState], [wheel, turns]]) {
      const number = await scrollToQuestion(id);
      const before = await number.evaluate(() => window.lessonStarts);
      await number.tap();
      await openGame(id, before, expected);
      await hear(action('listen'));
      if (id === zone) await back();
    }
    console.log(engine, '同页两题互换，仍各自保留局面与录音');
  }
  assert.deepEqual(errors, []);
  assert.equal(service.offlineFetches, 0);
  console.log(engine, zone, '原包跟学与互动录音、两人翻牌、转屏、点选拖放、断网重启续局、笔迹和换目标通过', numbers);
} catch (error) {
  console.error(engine, errors, await game?.getAttribute('data-state', { timeout: 500 }).catch(() => {}));
  if (out && page) await shot('现场').catch(() => {});
  throw error;
} finally {
  if (page && !page.isClosed()) await page.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
}
