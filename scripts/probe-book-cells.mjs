#!/usr/bin/env node
/**
 * 在书上写字的白板验收。格子的位置从给定的讲稿包里读。
 * 写字表：点描红格开白板，看书让没让开、范字摆在哪、写一笔存一笔、下一格、擦掉、收起后书挪没挪回去、刷新后字还在。
 * 方框、括号、横线：白板的形状照书上的空，没有十字线和范字，按钮都够得着。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-cells.mjs --pdf <原件> --pack <讲稿包> --page <PDF 第几页> [--view 宽x高] [--left] [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { TIAN } from '../src/shared/tian.ts';
import { lessonName } from '../src/chalk/kit/book.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), n = Number(opt('--page')), out = opt('--out'), engine = opt('--browser') ?? 'webkit', left = process.argv.includes('--left');
const [width, height] = (opt('--view') ?? '1194x834').split('x').map(Number), narrow = width <= 640;
if (!pdf || !pack || !n || !process.env.PLAYWRIGHT_CORE) throw new Error('需要 --pdf、--pack、--page 和 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const text = readFileSync(pack, 'utf8'), { content } = JSON.parse(text), sheet = content.pages.find(p => p.page === n);
const lesson = content.lessons.findLast(l => l.pages ? l.pages[0] <= n && n <= l.pages.at(-1) : l.from <= n);
/** 这一页上能写的格。跟学题里的空归答卷，不算 */
const cells = [...sheet.regions ?? []];
const collect = (zones, prose) => { for (const z of zones ?? []) { const own = prose || !!z.prose; if (!own) cells.push(...z.regions ?? []); collect(z.zones ?? z.children, own); } };
collect(sheet.zones, false);
const trace = cells.filter(c => c.cell === 'trace').at(-1), blanks = cells.filter(c => c.cell === 'blank');
assert.ok(trace || blanks.length, '这一页没有能单独写的格');

// 页底有一条不铺,高度从原件量
const whole = (await (await getDocument({ data: new Uint8Array(readFileSync(resolve(pdf))) }).promise).getPage(n)).getViewport({ scale: 1 }), tall = whole.height / whole.width;

const browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
// 各单元的「语文园地」同名，要带上单元名去开
const service = await pageService(probeDir('cotutor-probe-cells-'), { sandbox: true, chineseTextbook: resolve(pdf), chineseLesson: { title: lessonName(content.lessons, lesson), page: n, y: Math.max(0, (trace ?? blanks[0]).box[1] - 200) } });
const failures = [];
try {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
  assert.equal(imported.status, 200, await imported.text());
  const page = await browser.newPage({ viewport: { width, height }, isMobile: engine === 'webkit', hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: 1 });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => { if (!/\/api\/kid\/\S+ due to access control checks/.test(e.message)) failures.push(e.message); });
  page.on('response', r => { if (new URL(r.url()).pathname.startsWith('/api/kid/') && r.status() >= 400) failures.push(r.status() + ' ' + r.url()); });
  if (left) await page.route(u => u.pathname === '/api/kid/home', async route => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...await res.json(), hand: 'left' } });
  });
  let shots = 0;
  const shot = async label => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: join(out, [n, width, left ? 'left' : 'right', String(++shots).padStart(2, '0'), label].join('-') + '.png') }); } };
  const stage = page.frameLocator('#st-frame'), desk = stage.locator('.bk-cell-desk'), board = desk.locator('.bk-blank-window');
  const look = desk.locator('.bk-look > svg'), wipe = desk.locator('.bk-blank-clear'), next = desk.getByRole('button', { name: '下一格' });
  const enter = async () => {
    await page.goto(service.base);
    if (!await page.locator('#tutor.on').waitFor({ timeout: 2500 }).then(() => true, () => false)) {
      await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').evaluate(b => b.click());
      const tile = page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]');
      await tile.waitFor(); await page.waitForTimeout(500); await tile.tap();
    }
    await stage.locator('.bk-page').first().waitFor({ state: 'attached' });
    await page.waitForTimeout(1200);
  };
  /** 书上这一格此刻在屏幕上哪 */
  const at = c => stage.locator('.bk-view').evaluate((_, [i, [l, t, r, b], tall]) => {
    const all = [...document.querySelectorAll('.bk-page')].map(x => x.getBoundingClientRect()).sort((a, b) => a.top - b.top), p = all[i], f = window.frameElement.getBoundingClientRect();
    return { x: f.x + p.x + l / 1000 * p.width, y: f.y + p.y + t / 1000 * p.width * tall, width: (r - l) / 1000 * p.width, height: (b - t) / 1000 * p.width * tall };
  }, [n - lesson.pages[0], c.box, tall]);
  const tap = r => page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  const scrollTo = async (c, y) => { await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await at(c)).y - y }); await page.waitForTimeout(500); };
  const ink = c => stage.locator('.bk-cells [data-cell="' + n + '.' + c.id + '"]').count();
  const near = (a, b, d = 1.5) => Math.abs(a - b) <= d;
  /** 在白板上写两笔 */
  const write = async (lines = [[[.2,.3],[.5,.28],[.8,.3]], [[.5,.15],[.5,.5],[.45,.85]]]) => {
    const r = await board.boundingBox();
    for (const line of lines) {
      const pts = line.map(([x, y]) => [r.x + r.width * x, r.y + r.height * y]);
      await page.mouse.move(...pts[0]); await page.mouse.down();
      for (const p of pts.slice(1)) { await page.mouse.move(...p, { steps: 6 }); }
      await page.mouse.up(); await page.waitForTimeout(120);
    }
  };
  /** 白板、范字、按钮都在屏幕里，互不相压，老师签也不压着 */
  const laidOut = async (extra = []) => {
    const boxes = [];
    for (const [name, l] of [['白板', board], ['擦掉', wipe], ['下一格', next], ...extra]) if (await l.count()) boxes.push([name, await l.boundingBox()]);
    const sign = await page.locator('#cv-hold').boundingBox();
    if (sign) boxes.push(['老师', sign]);
    for (const [name, r] of boxes) assert.ok(r.x >= -1 && r.y >= -1 && r.x + r.width <= width + 1 && r.y + r.height <= height + 1, name + ' 出了屏幕 ' + JSON.stringify(r));
    for (const [i, [a, p]] of boxes.entries()) for (const [b, q] of boxes.slice(i + 1))
      assert.ok(p.x + p.width <= q.x + 1 || q.x + q.width <= p.x + 1 || p.y + p.height <= q.y + 1 || q.y + q.height <= p.y + 1, a + ' 压着 ' + b + ' ' + JSON.stringify([p, q]));
    return Object.fromEntries(boxes);
  };
  await enter();

  if (trace) {
    const row = cells.filter(c => c.cell !== 'model' && c.cell !== 'blank' && near((c.box[1] + c.box[3]) / 2, (trace.box[1] + trace.box[3]) / 2, 6) && c.box[0] > trace.box[0]).sort((a, b) => a.box[0] - b.box[0]);
    assert.ok(row.length, '描红格右边要有空格');
    await scrollTo(trace, height - 150);
    await page.waitForTimeout(500);
    const before = await at(trace);
    await shot('点之前');
    await tap(before);
    await board.waitFor();
    await page.waitForTimeout(700);
    await shot('白板打开');
    const top = (await desk.locator('.bk-blank-desk').boundingBox()).y, open = await board.boundingBox(), cell = await at(trace);
    assert.ok(cell.y >= 60 && cell.y + cell.height <= top - 8, '这一格要露在白板上面 ' + JSON.stringify([cell, top]));
    assert.ok(near(open.width, open.height) && open.width >= 180, '白板要是够写的正方形 ' + JSON.stringify(open));
    const model = await look.boundingBox();
    assert.ok(near(model.width, model.height) && model.width >= 110, '范字格的大小 ' + JSON.stringify(model));
    assert.equal(model.x < open.x, !left, '范字放在不拿笔的那一边');
    // 范字自己写一遍笔顺，孩子不用等
    await stage.locator('.bk-look-run').first().waitFor({ state: 'attached' });
    await write([[[.2,.3],[.5,.28],[.8,.3]]]);
    assert.equal(await ink(trace), 1, '写一笔，书上跟着显示一笔');
    assert.equal(await stage.locator('.bk-cells [data-cell="' + n + '.' + trace.id + '"]').first().getAttribute('stroke'), TIAN.kid);
    await write([[[.5,.15],[.5,.5],[.45,.85]]]);
    const placed = await laidOut([['范字', look]]);
    await page.waitForTimeout(2600);
    await shot('描红');
    // 下一格：白板不动，换成右边的空格，范字留着
    await next.tap();
    await page.waitForTimeout(500);
    assert.deepEqual(await board.boundingBox(), placed.白板, '换格时白板不动');
    await write();
    assert.deepEqual([await ink(trace), await ink(row[0])], [2, 2]);
    await page.waitForTimeout(200);
    await shot('下一格');
    // 擦掉只清眼前这一格
    await wipe.tap();
    await page.waitForTimeout(200);
    assert.deepEqual([await ink(trace), await ink(row[0])], [2, 0]);
    assert.equal(await wipe.count(), 0, '没有字就没有擦掉');
    await write();
    // 点书上的空白收起，书回到原来的地方
    await page.touchscreen.tap(left ? 20 : width - 20, Math.min(top - 60, height * .4));
    await desk.waitFor({ state: 'detached' });
    await page.waitForTimeout(700);
    await shot('收起');
    const back = await at(trace);
    assert.ok(near(back.y, before.y) && near(back.x, before.x), '收起后书要挪回去 ' + JSON.stringify([before, back]));
    // 打开着白板翻书：格子还看得见就留着，看不见就收起
    await tap(await at(row.at(-1)));
    await board.waitFor();
    await page.waitForTimeout(500);
    if (row.at(-1) === cells.filter(c => ['trace', 'empty'].includes(c.cell)).at(-1)) assert.equal(await next.count(), 0, '最后一格没有下一格');
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: -height * .8 });
    await desk.waitFor({ state: 'detached' });
    await page.waitForTimeout(700);
    await enter();
    assert.deepEqual([await ink(trace), await ink(row[0])], [2, 2], '刷新后字还在');
  }
  for (const [i, c] of [...blanks].sort((a, b) => (b.box[2] - b.box[0]) - (a.box[2] - a.box[0])).filter((c, i, all) => i === 0 || i === all.length - 1).entries()) {
    await scrollTo(c, height * .45);
    await shot('填空' + (i + 1) + '点之前');
    await tap(await at(c));
    await board.waitFor();
    await page.waitForTimeout(500);
    assert.equal(await look.count() + await desk.locator('.bk-tian-cross').count(), 0, '填空没有范字和十字线');
    await write([[[.4,.6],[.5,.7],[.45,.8]]]);
    assert.equal(await ink(c), 1);
    await laidOut();
    await shot('填空' + (i + 1));
    const r = await board.boundingBox(), place = await at(c);
    console.log('填空', c.id, '书上', (place.width / place.height).toFixed(2), '白板', Math.round(r.width) + 'x' + Math.round(r.height));
    assert.ok(near(r.width / r.height / (place.width / place.height), 1, .06), '白板的形状要照书上的空');
    await page.touchscreen.tap(left ? 20 : width - 20, 120);
    await desk.waitFor({ state: 'detached' });
    await page.waitForTimeout(500);
  }
  assert.deepEqual(failures, []);
  console.log('✓ 第', n, '页', width + 'x' + height, left ? '左手' : '右手');
} finally {
  await browser.close();
  await service.close();
}
