/**
 * 临时家庭中点开老师气泡、课件夹和课本目录，验证转屏、家长选页与原书热区。改线与翻课由 probe-learned.mjs 单独验。
 * 先 pnpm run build:stage。PLAYWRIGHT_CORE=<模块目录> node scripts/probe-paper-controls.mjs
 * --pdf <人教数学二上原件> [--browser webkit|chromium] [--shots 目录]
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { makePdf } from '../tests/_text-pdf.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { pdf, browser: engine, shots } } = parseArgs({ options: {
  pdf: { type: 'string' }, browser: { type: 'string', default: 'webkit' }, shots: { type: 'string' },
} });
if (!pdf || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
if (shots) mkdirSync(shots, { recursive: true });
const service = await pageService(probeDir('cotutor-controls-'), { sandbox: true, mathTextbook: resolve(pdf) });
const wide = { width: 1133, height: 744 }, tall = { width: 744, height: 1133 }, phone = { width: 320, height: 568 };
const sizes = [[wide, 4], [tall, 3], [phone, 2], [wide, 4]];

async function addCourse(name) {
  const tutor = 'math-tutor', data = new FormData();
  data.set('tutor', tutor);
  data.set('files', new File([makePdf([['HIDDEN'], ['TWO'], ['THREE'], ['FOUR'], ['PRIVATE']])], name + '.pdf', { type: 'application/pdf' }));
  const url = service.base + '/api/parent/courseware';
  const upload = await fetch(url + '/upload', { method: 'POST', body: data });
  assert.equal(upload.status, 200);
  const { id, revision } = await upload.json();
  const publish = await fetch(url, {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, revision, tutor, draft: true, name, pages: [2, 3, 4] }),
  });
  assert.equal(publish.status, 200, await publish.text());
}

let browser;
try {
  for (const name of ['图形拼组', '点点和方格', '找一找生活中的图形']) await addCourse(name);
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const tap = selector => page.locator(selector).tap();
  const check = async (name, selector, size) => {
    if (size) await page.setViewportSize(size);
    await page.waitForTimeout(550);
    const outside = await page.locator(selector).evaluateAll(els => els.filter(el => {
      const b = el.getBoundingClientRect();
      return b.width && (b.left < -.5 || b.right > innerWidth + .5 || b.top < -.5 || b.bottom > innerHeight + .5);
    }).map(el => el.outerHTML.slice(0, 120)));
    assert.deepEqual(outside, [], name);
    if (shots) await page.screenshot({ path: join(shots, engine + '-' + name + '-' + page.viewportSize().width + '.png') });
  };
  await page.goto(service.base);
  await tap('.tab[data-tutor="math-tutor"]');
  await page.locator('.pc[data-tutor="math-tutor"].front').waitFor();
  await tap('.pc.front .home-who button');
  for (const [size] of sizes) {
    await check('老师气泡', '#home-bubble, #home-bubble .bubble-action', size);
    assert.ok(await page.locator('#home-bubble').isVisible());
  }
  await page.touchscreen.tap(10, 105);
  await tap('.pc.front .home-courseware');
  const covers = page.locator('#cw-folder [data-course]');
  await covers.first().waitFor();
  assert.equal(await covers.count(), 3);
  for (const [size, columns] of sizes) {
    await check('课件夹', '#cw-back', size);
    assert.equal(await page.locator('#cw-folder .cw-list').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns);
    assert.ok(await covers.evaluateAll(els => els.every(el => el.querySelector('img').getBoundingClientRect().bottom <= el.querySelector('.cw-label').getBoundingClientRect().top)));
  }
  await covers.first().tap();
  await page.locator('#stage.cw-reading #st-toc:visible').waitFor();
  await page.locator('#stage .vb-say:visible').waitFor();
  await check('课中对白', '#stage .vb-say, #st-nav, #st-toc');
  await tap('#st-toc');
  const labels = page.locator('#cw-dir .cw-pages button');
  await labels.first().waitFor();
  assert.deepEqual(await labels.allTextContents(), ['2', '3', '4']);
  await tap('#cw-dir .cw-primary');
  assert.deepEqual(await labels.allTextContents(), ['2', '3', '4']);
  await tap('#cw-dir [aria-label="第 3 页"]');
  await check('只看几页', '#cw-dir .cw-bar button', phone);
  await tap('#cw-dir .cw-primary');
  await page.locator('#cw-all').waitFor();
  await check('选页后', '#st-x, #st-nav, #st-toc, #cw-all');
  await tap('#cw-all');
  await page.locator('#cw-all').waitFor({ state: 'hidden' });
  await page.setViewportSize(wide);
  await tap('#st-x');
  await tap('#cw-back');

  // 拦住第一次进门，确认孩子仍能立即返回。放开后旧请求不得移走新一轮的封面。
  const book = '.pc.front [data-tile="textbook"]', opening = page.locator('#book-opening');
  const enter = '**/api/kid/enter?*';
  const gate = Promise.withResolvers();
  await page.route(enter, async route => { await gate.promise; await route.continue(); }, { times: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await Promise.all([page.waitForRequest(enter), tap(book)]);
  await opening.waitFor();
  assert.equal(await opening.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await tap('#st-x');
  await opening.waitFor({ state: 'detached' });
  gate.resolve();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const next = Promise.withResolvers();
  await page.route(enter, async route => { await next.promise; await route.continue(); }, { times: 1 });
  await Promise.all([page.waitForRequest(enter), tap(book)]);
  await opening.waitFor();
  assert.equal(await opening.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  await check('翻开封面', '#book-opening .binding');
  next.resolve();
  await opening.waitFor({ state: 'detached', timeout: 4500 });
  await page.frameLocator('#st-frame').locator('.bk-board[data-phase=ready]').waitFor();
  const title = await page.locator('#st-ttl').textContent();
  assert.ok(title.includes('表内乘'));
  // 课名长短不同，平板上两支箭头都不挪。到头的那支变淡留位，每段都够手指按
  const strip = () => page.evaluate(() => ['#st-prev', '#st-toc', '#st-next'].map(s => { const b = document.querySelector(s), r = b.getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height, off: b.disabled }; }));
  const first = await strip(), names = [title];
  assert.ok(first.every(b => b.w >= 44 && b.h >= 44), '翻页条每段够手指按');
  for (const way of ['#st-next', '#st-prev']) {
    await tap(way);
    await page.waitForFunction(t => document.querySelector('#st-ttl').textContent !== t, names.at(-1));
    names.push(await page.locator('#st-ttl').textContent());
    const now = await strip();
    assert.deepEqual([now[0].x, now[2].x], [first[0].x, first[2].x]);
  }
  assert.equal(names.at(-1), title);
  await page.frameLocator('#st-frame').locator('.bk-board[data-phase=ready]').waitFor();
  await tap('#st-toc');
  await page.locator('#stage.book-toc').waitFor();
  for (const [size] of sizes) {
    await check('原书目录', '#st-x', size);
    assert.ok(await page.locator('#stage.book-toc').isVisible());
  }
  // 返回目录时窗口停在刚才的课名。转回横屏，直接点原书那一行。
  await page.touchscreen.tap(wide.width / 2, wide.height / 2);
  await page.locator('#st-toc').waitFor();
  assert.equal(await page.locator('#st-ttl').textContent(), title);
  await check('回到原课', '#st-x, #st-nav, #st-toc', phone);
  await tap('#st-x');
  await page.locator(book).waitFor();
  assert.equal(await page.locator(book).evaluate(el => document.activeElement === el), true);
  await page.locator('.pc.front .cv .home-ribbon').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#stage.book-toc').count(), 0);
  console.log(engine, '老师气泡、课件夹、选页、开书返回、原书目录和横竖屏切换全过');
} finally {
  await browser?.close();
  await service.close();
}
