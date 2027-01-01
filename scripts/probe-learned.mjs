#!/usr/bin/env node
/**
 * 用临时家庭验「学到这儿」:方砖三种样子，点题、拖小旗、翻课、就到这儿、返回不改、存不上、转屏，和平时看课本时的那条线、快速来回翻课。不连外网。先 pnpm run build:stage。
 * PLAYWRIGHT_CORE=<装有 playwright-core 的目录> node scripts/probe-learned.mjs --pdf <人教数学二上.pdf> [--browser webkit|chromium] [--shots 目录]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { readLearned } from '../src/memory/learned.ts';
import { lastSpot } from '../src/runtime/journal/book-last.ts';
import { noteMedal, spotsOn } from '../src/runtime/learned.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const file = opt('--pdf'), engine = opt('--browser') ?? 'webkit', shots = opt('--shots');
if (!file || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
// 快速翻回原课要等跟学题号出现，使用含逐题跟学的同册样本。
const pack = readFileSync(new URL('../tests/fixtures/math-2a-follow.zones.json', import.meta.url), 'utf8');
if (shots) mkdirSync(shots, { recursive: true });
const temp = probeDir('cotutor-learned-'), tutor = 'math-tutor';
const service = await pageService(temp, { tutor, sandbox: true, mathTextbook: resolve(file) });
let browser;
try {
  const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: pack });
  assert.equal(imported.status, 200, await imported.text());
  const ws = loadWorkspace(join(temp, 'service', '.sandbox', 'ws'));
  const book = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), basename(file));
  const n76 = book.pages.find(p => p.printed === 76).n, spots = await spotsOn(ws, book, [n76]);
  const line = async () => (await readLearned(ws.root, book.sha256)).line;
  const before = await lastSpot(ws, book.file);
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: ['--use-mock-keychain'] } : {});
  const wide = { width: 1133, height: 744 }, tall = { width: 744, height: 1133 }, phone = { width: 390, height: 844 };
  const page = await browser.newPage({ viewport: wide, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const errors = [], calls = [];
  // 离开页面时 PDF 还在分段取，WebKit 把停下的那一段也报成访问控制
  page.on('pageerror', e => { if (!/textbook\/pdf.*access control/.test(e.message)) errors.push(e.message); });
  page.on('request', r => { if (r.url().includes('/api/kid/') && r.method() !== 'GET') calls.push(r.method() + ' ' + new URL(r.url()).pathname); });
  const shot = async name => { if (shots) await page.screenshot({ path: join(shots, engine + '-' + name + '.png') }); };
  const home = async () => {
    await page.goto(service.base + '/');
    await page.locator('.tab[data-tutor="' + tutor + '"]').tap();
    await page.locator('.pc[data-tutor="' + tutor + '"].front').waitFor();
    await page.waitForTimeout(500);
  };
  const tile = page.locator('.pc[data-tutor="' + tutor + '"] .home-learned'), layer = page.locator('#ln');
  const flag = page.locator('.ln-flag'), done = page.locator('.ln-done'), why = page.locator('.ln-why');
  const drawn = async n => page.waitForFunction(n => document.querySelector('.ln-sheetbox[data-page="' + n + '"] canvas'), n);
  const lineTop = () => page.locator('.ln-line').evaluate(el => el.getBoundingClientRect().top);
  /** 一道题中间在屏幕上的位置 */
  const spotAt = (zone, page76 = n76) => page.evaluate(([zone, n]) => {
    const s = document.querySelector('.ln-sheetbox[data-page="' + n + '"]').getBoundingClientRect();
    return { x: s.left + s.width * .45, top: s.top, width: s.width };
  }, [zone, page76]);

  // 没有线索:虚线和问号。打开停在最近翻到的地方，页上没有线
  await home();
  assert.deepEqual(errors, []);
  assert.match(await tile.textContent(), /\?.*学到这儿/);
  await shot('1-方砖没有线索');
  await tile.tap();
  await layer.waitFor();
  await page.locator('.ln-toc:visible').waitFor();
  assert.equal(await page.locator('.ln-line').isVisible(), false);
  await shot('2-没有线');
  await page.locator('#ln-back').tap();
  await layer.waitFor({ state: 'hidden' });
  assert.equal(await line(), null);

  // 勋章让线走到第 3 题，方砖换字，不出别的提示
  await noteMedal(ws, book, n76, spots[2].zone, new Date());
  await home();
  const text = (await tile.textContent()).replace(/\s+/g, '');
  assert.ok(text.includes('76页') && text.includes(spots[2].label.replace(/\s+/g, '')) && /看\d+月\d+日的勋章/.test(text), text);
  await shot('3-方砖');
  await tile.tap();
  await drawn(n76);
  assert.match(await why.textContent(), /^看\d+月\d+日的勋章画的$/);
  assert.equal(await done.isVisible(), false);
  const y0 = await lineTop();
  assert.ok(y0 > 300 && y0 < 600, '打开就看得见线 ' + y0);
  await shot('4-打开停在线处');

  // 点前一道题:线挪到它下面，原来的地方留虚线，出「就到这儿」。返回什么都不改
  const boxOf = async s => { const p = await spotAt(s.zone); const full = await page.evaluate(n => document.querySelector('.ln-sheetbox[data-page="' + n + '"]').offsetWidth, n76) * 737 / 521.6; return { x: p.x, y: p.top + (s.top + s.bottom) / 2000 * full }; };
  let at = await boxOf(spots[1]);
  await page.touchscreen.tap(at.x, at.y);
  await done.waitFor();
  await page.waitForTimeout(400);
  assert.ok(await lineTop() < y0 - 20);
  assert.equal(await page.locator('.ln-old').isVisible(), true);
  assert.equal(await why.isVisible(), false);
  await shot('5-点前一道题');
  await page.locator('#ln-back').tap();
  await layer.waitFor({ state: 'hidden' });
  assert.equal((await line()).place.label, spots[2].label);

  // 拖小旗:题名在手指左上方，松手落到最近的一道题下面
  await tile.tap();
  await drawn(n76);
  const f = await flag.boundingBox(), x = f.x + f.width / 2, y = f.y + f.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  at = await boxOf(spots[1]);
  await page.mouse.move(x, y - 40, { steps: 4 });
  await page.mouse.move(x, at.y + 30, { steps: 6 });
  assert.equal(await page.locator('.ln-tip').isVisible(), true);
  const tip = await page.locator('.ln-tip').boundingBox();
  assert.ok(tip.x + tip.width < x - 20 && tip.y + tip.height < at.y + 30, '题名不在手指下面');
  await shot('6-拖着');
  const named = await page.locator('.ln-tip').textContent();
  await page.mouse.up();
  await done.waitFor();
  assert.equal(await page.locator('.ln-tip').isVisible(), false);

  // 就到这儿:约一秒后回学科页，方砖换成手动改的
  const t0 = Date.now();
  await done.tap();
  await layer.waitFor({ state: 'hidden' });
  const took = Date.now() - t0;
  assert.ok(took > 700 && took < 2000, '回学科页用了 ' + took);
  await page.waitForFunction(() => /月\d+日手动改的/.test(document.querySelector('.home-learned .caption-detail')?.textContent ?? ''));
  const saved = await line();
  assert.deepEqual([saved.by, saved.place.label], ['hand', named]);
  await shot('7-改完的方砖');

  // 翻到别的课，再翻到目录，从目录点进一课。封面和目录点了没有线
  await tile.tap();
  await drawn(n76);
  const title = await page.locator('.ln-nav b').textContent();
  await page.locator('.ln-nav button').last().tap();
  await page.waitForFunction(t => document.querySelector('.ln-nav b').textContent !== t, title);
  await page.locator('.ln-toc').tap();
  const toc = book.lessons.find(l => l.toc), tocPage = toc.toc.n;
  await drawn(tocPage);
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.ln-toc').isVisible(), false);
  await shot('8-目录');
  const row = await page.evaluate(([n, box, w]) => { const r = document.querySelector('.ln-sheetbox[data-page="' + n + '"]').getBoundingClientRect(); return { x: r.left + (box[0] + box[2]) / 2 / w * r.width, y: r.top + (box[1] + box[3]) / 2 / w * r.width }; },
    [tocPage, toc.toc.box, book.pages.find(p => p.n === tocPage).w]);
  await page.touchscreen.tap(row.x, row.y);
  await page.waitForFunction(n => { const r = document.querySelector('.ln-sheetbox[data-page="' + n + '"]').getBoundingClientRect(); return r.top > 0 && r.top < 120; }, toc.pages[0]);
  assert.equal(await done.isVisible(), false);
  // 转屏后线和页仍对得上，手机上的小旗只有把手
  await page.locator('#ln-back').tap();
  for (const [name, size] of [['竖屏', tall], ['手机', phone]]) {
    await page.setViewportSize(size);
    await home();
    await shot('9-' + name + '方砖');
    await tile.scrollIntoViewIfNeeded();
    await tile.tap();
    await drawn(n76);
    await page.waitForTimeout(400);
    await shot('9-' + name);
    assert.equal(await page.locator('.ln-flag span').isVisible(), size !== phone);
    // 手机上只留课名那一段，照样能回目录
    assert.equal(await page.locator('.ln-nav button').last().isVisible(), size !== phone);
    assert.ok(await page.locator('.ln-toc').isVisible());
    const [w, l] = [await why.boundingBox(), await page.locator('#ln-back').boundingBox()];
    assert.ok(w.x >= 0 && w.x + w.width <= size.width && (size !== phone || w.y > l.y + l.height));
    if (size !== phone) {
      await page.setViewportSize(wide);
      await page.waitForTimeout(400);
      const [sheet, top] = [await spotAt('', n76), await lineTop()];
      assert.ok(Math.abs(top + 2 - (sheet.top + saved.place.y / 1000 * sheet.width * 737 / 521.6)) < 3, '转屏后线对得上');
    } else {
      at = await boxOf(spots[2]);
      await page.touchscreen.tap(at.x, at.y);
      await done.waitFor();
      await page.waitForTimeout(400);
      await shot('9-手机改线');
    }
    await page.locator('#ln-back').tap();
  }
  // 存不上:回学科页，方砖还是原来的样子，不出字
  await page.setViewportSize(wide);
  await home();
  await page.route('**/api/kid/learned?*', r => r.request().method() === 'PUT' ? r.abort() : r.continue());
  const was = await tile.textContent();
  await tile.tap();
  await drawn(n76);
  at = await boxOf(spots[0]);
  await page.touchscreen.tap(at.x, at.y);
  await done.tap();
  await layer.waitFor({ state: 'hidden' });
  await page.waitForTimeout(600);
  assert.equal(await tile.textContent(), was);
  assert.equal(await page.locator('#toast.on').count(), 0);
  assert.deepEqual(await line(), saved);

  // 改线从头到尾没开话题。平时看课本:线在第 76 页那道题下面，别的页没有，点不着，顶栏没有它的按钮
  assert.deepEqual([...new Set(calls.filter(c => !/log|cover/.test(c)))], ['PUT /api/kid/learned'], '改线不开话题');
  assert.deepEqual(await lastSpot(ws, book.file), before, '不改上次翻到哪');
  const frame = page.frameLocator('#st-frame'), inBook = frame.locator('.bk-learned');
  for (const [name, size] of [['横屏', wide], ['手机', phone]]) {
    await page.setViewportSize(size);
    await home();
    await page.locator('.pc.front [data-tile="textbook"]').tap();
    await inBook.waitFor();
    await page.waitForTimeout(1200);
    const got = await inBook.evaluate(el => {
      const r = el.getBoundingClientRect(), flag = el.querySelector('span'), style = getComputedStyle(el);
      return { left: r.left, right: r.right, top: r.top, width: innerWidth, touch: style.pointerEvents, words: parseFloat(getComputedStyle(flag).fontSize), flag: flag.getBoundingClientRect().height, n: document.querySelectorAll('.bk-learned').length };
    });
    assert.ok(got.n === 1 && got.touch === 'none' && Math.abs(got.right - got.width) < 2 && got.left > 0 && got.left < got.width * .1, JSON.stringify(got));
    assert.equal(got.words > 0, size !== phone);
    assert.ok(Math.abs(got.flag - (size === phone ? 18 : 32)) < 1, '小旗照屏幕大小 ' + got.flag);
    assert.equal((await page.locator('#stage .top').textContent()).includes('学到这儿'), false);
    await shot('10-课本' + name);
    if (size === wide) {
      // 快速来回翻:下一课还没铺好就翻回来，这一课要接着能用，窗停在原来的地方，记着的窗也跟着回来
      const bookFrame = async () => (await page.locator('#st-frame').elementHandle()).contentFrame();
      let book0 = await bookFrame();
      const paperAt = () => book0.evaluate(() => document.querySelector('.bk-paper').style.transform);
      const seen = async () => (await lastSpot(ws, book.file))?.view;
      /** 扣住一类请求，放行前都不回。下一课的 PDF 扣着，它就一定没铺好 */
      const hold = async url => {
        let open, count = 0;
        const gate = new Promise(r => { open = r; }), wait = async r => { count++; await gate; await r.continue().catch(() => {}); };
        await page.route(url, wait);
        return { count: () => count, release: async () => { open(); await page.unroute(url, wait); } };
      };
      const PDF = '**/api/kid/textbook/pdf?*', LINES = '**/api/kid/textbook/lines?*';
      const painted = () => book0.waitForFunction(() => { const all = [...document.querySelectorAll('.bk-page')]; return all.length && all.every(cv => cv.width !== 300); });
      /** 不再「翻课本…」，每页都画过，题号也出来了 */
      const laid = why => book0.waitForFunction(() => !document.querySelector('.stage-wait') && document.querySelector('.bk-learned') && document.querySelector('.bk-page-number')
        && [...document.querySelectorAll('.bk-page')].every(cv => cv.width !== 300), null, { timeout: 8000 }).catch(() => assert.fail(why + '，没铺好'));
      /** 翻走，隔 ms 毫秒翻回来 */
      const flip = async ms => {
        await page.evaluate(async ms => {
          document.querySelector('#st-next').click();
          await new Promise(r => setTimeout(r, ms));
          document.querySelector('#st-prev').click();
        }, ms);
        await page.waitForTimeout(100);
      };
      await laid('打开课本');
      const opened = await paperAt();
      // 先把窗挪开打开时的位置。手机样子的 WebKit 没有滚轮，直接把事件发给纸
      await frame.locator('.bk-view').dispatchEvent('wheel', { deltaY: 160, bubbles: true, cancelable: true });
      await page.waitForTimeout(1200);
      const stopped = await paperAt(), view = await seen();
      assert.ok(stopped !== opened && view, '窗挪开了');
      let pdf = await hold(PDF);
      for (const ms of [0, 30, 60, 400]) {
        await flip(ms);
        await laid('隔 ' + ms + ' 毫秒翻回来');
        assert.equal(await paperAt(), stopped, '隔 ' + ms + ' 毫秒翻回来，窗挪了');
      }
      assert.ok(pdf.count() > 0, '下一课确实没铺好');
      await page.waitForTimeout(1200);
      assert.deepEqual(await seen(), view, '翻回来还记得窗停在哪');
      await pdf.release();
      // 这一课自己的字和题还没到就翻走，翻回来要重新铺完
      await page.locator('#st-x').tap();
      await page.locator('#st-frame').waitFor({ state: 'hidden' });
      const lines = await hold(LINES);
      await home();
      await page.locator('.pc.front [data-tile="textbook"]').tap();
      await inBook.waitFor();
      book0 = await bookFrame();
      await painted();
      assert.equal(await frame.locator('.bk-page-number').count(), 0, '字和题还没到');
      const half = await paperAt();
      pdf = await hold(PDF);
      await flip(60);
      await lines.release();
      await laid('没铺完就翻走再翻回来');
      assert.equal(await paperAt(), half, '没铺完就翻走再翻回来，窗挪了');
      assert.ok(pdf.count() > 0, '下一课确实没铺好');
      await pdf.release();
      await page.locator('#st-next').tap();
      await inBook.waitFor({ state: 'detached' });
      await page.waitForTimeout(600);
      await page.locator('#st-prev').tap();
      await inBook.waitFor();
    }
    await page.locator('#st-x').tap();
    await page.locator('#st-frame').waitFor({ state: 'hidden' });
  }
  assert.deepEqual(errors, []);
  console.log(engine + ' 方砖、点题、拖小旗、目录、就到这儿、返回、存不上、转屏、课本里的线和快速来回翻课全过');
} finally {
  await browser?.close();
  await service.close();
}
