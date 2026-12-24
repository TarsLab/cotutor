#!/usr/bin/env node
/**
 * 拿匹配的统编语文二上原件和整册讲稿，在临时家庭验语文园地的点读。配音只走本机。
 * 园地一点原文按课文的走法：停着只读点中的一句，在读时跳过去接着读，都不从题首重来。
 * 鼠标从字上滑到空隙不铺整题的底色，点空隙不出声。旁边的泡泡照旧能悬、能点。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-garden.mjs --pdf <原件> --pack <整册讲稿> [--browser webkit|chromium] [--out <截图库>]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = (key) => {
  const i = process.argv.indexOf(key);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const file = opt('--pdf'),
  source = opt('--pack'),
  engine = opt('--browser') ?? 'webkit',
  out = opt('--out');
if (!file || !source || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--pack 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(source, 'utf8');
const material = JSON.parse(pack).content;
const temp = probeDir('cotutor-probe-garden-');
const service = await pageService(temp, { sandbox: true, chineseTextbook: resolve(file), audioMs: 180 });
let browser, page;
async function shot(label) {
  if (!out || !page) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + label + '.png') });
}
try {
  const imported = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: pack,
  });
  assert.equal(imported.status, 200, await imported.text());
  browser = await playwright[engine].launch(
    engine === 'chromium'
      ? { executablePath: process.env.CHROME_BIN, args: [...QUIET_ARGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
      : {}
  );
  const landscape = { width: 1024, height: 768 },
    portrait = { width: 768, height: 1024 };
  page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  const failures = [];
  page.on('pageerror', (e) => {
    failures.push(e.message);
    console.error(e.message);
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith('/api/kid/textbook/') && r.status() >= 400) failures.push(r.status() + ' ' + url.pathname);
  });
  const stage = page.frameLocator('#st-frame');
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    // 从第几秒起放只写在音频地址的 #t= 里，记下每次开播的地址
    window.playFrom = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.playFrom.push(Number(this.src.split('#t=')[1] ?? -1));
      return play.call(this);
    };
    window.heardParts = [];
    window.WebSocket = class extends WebSocket {
      send(data) {
        if (typeof data === 'string' && JSON.parse(data).body?.k === 'hear') window.heardParts.push(JSON.parse(data).body.text);
        super.send(data);
      }
    };
  });
  await page.goto(service.base);
  const tile = '.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]';
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').evaluate((b) => b.click());
  await page.waitForFunction((selector) => {
    const el = document.querySelector(selector),
      r = el?.getBoundingClientRect();
    return r && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, tile);
  const lines = () => page.waitForResponse((r) => r.ok() && r.url().includes('/api/kid/textbook/lines?')).then((r) => r.json());
  const ready = lines();
  await page.locator(tile).tap();
  const { pages: [first] } = await ready;
  const aspect = first.h / first.w;
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const at = async (n, x, y) => {
    return page.evaluate(
      ({ n, x, y, aspect }) => {
        const frame = document.querySelector('#st-frame'),
          off = frame.getBoundingClientRect();
        const sheets = [...frame.contentDocument.querySelectorAll('canvas.bk-page')].sort(
          (a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)
        );
        const r = sheets[n].getBoundingClientRect();
        return [off.x + r.x + (x * r.width) / 1000, off.y + r.y + (y * r.width * aspect) / 1000];
      },
      { n, x, y, aspect }
    );
  };
  // 从目录翻到园地一，把第 1 题滚到屏幕中间
  const { toc } = material.lessons.find((l) => l.title === '语文园地一');
  await page.locator('#st-toc').tap();
  await page.locator('#st-toc').waitFor({ state: 'hidden' });
  await stage.locator('canvas.bk-page').nth(1).waitFor();
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const wheel = async (y, share) => {
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: y - page.viewportSize().height * share });
    await page.waitForTimeout(320);
  };
  const [l, t, r, b] = toc.box;
  const row = () => at(material.toc.indexOf(toc.n), ((l + r) * 500) / first.w, ((t + b) * 500) / first.h);
  await wheel((await row())[1], 0.34);
  const fresh = lines();
  await page.touchscreen.tap(...(await row()));
  const garden = await fresh;
  assert.equal(garden.pages[0].n, 16);
  assert.ok(!JSON.stringify(garden.zones).includes('"teacher"'));
  await page.waitForFunction(() => document.querySelector('#st-ttl')?.textContent === '语文园地一');
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const center = async () => wheel((await at(0, 320, 687))[1], 0.42);
  await center();
  await shot('园地一');
  // 沙盒的鼠标当笔，用触摸指针长按原文。
  const [tx, ty] = await at(0, 203, 669),
    offset = await page.locator('#st-frame').boundingBox();
  const press = { pointerType: 'touch', pointerId: 61, clientX: tx - offset.x, clientY: ty - offset.y };
  await stage.locator('.bk-view').dispatchEvent('pointerdown', press);
  await page.locator('#st-pick').waitFor();
  await stage.locator('.bk-view').dispatchEvent('pointerup', press);
  await shot('字卡');
  assert.equal(await page.locator('#st-pick-x').isVisible(), false);
  await page.locator('#cv-hold').tap();
  await page.locator('#st-pick').waitFor({ state: 'hidden' });
  // 第 1 题的第 2 截是「迎上去」，第 5 截是「披红袍」
  const tapAt = async (x, y) => page.touchscreen.tap(...(await at(0, x, y)));
  const lit = (s) => stage.locator('.bk-say g:not(.bk-gone)[data-say^="1.' + s + '."]').waitFor({ state: 'attached' });
  const starts = () => page.evaluate(() => window.playFrom.splice(0));
  const hint = stage.locator('.bk-zone-hint');
  const hovered = async (x, y) => { await page.mouse.move(...(await at(0, x, y))); return hint.count(); };
  for (let y = 604; y < 744; y += 4) assert.equal(await hovered(320, y), 0, '滑过第 1 题不铺底色 ' + y);
  for (let x = 170; x < 760; x += 10) assert.equal(await hovered(x, 687), 0, '两行之间不铺底色 ' + x);
  await starts();
  await tapAt(320, 687);
  await page.waitForTimeout(700);
  assert.deepEqual(await starts(), [], '点空隙不出声');
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: -900 });
  await page.waitForTimeout(240);
  assert.equal(await hovered(780, 232), 1, '泡泡悬着照旧铺一层');
  await center();
  await tapAt(234, 669);
  await lit(2);
  await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
  await lit(2);
  assert.equal(await stage.locator('.bk-read-preview').count(), 0, '点一句只亮这一句');
  assert.deepEqual(await page.evaluate(() => window.heardParts), ['字词句运用第 1 题里的一句']);
  const [one] = await starts();
  assert.ok(one > 0, '停着点一句，从这一句起读 ' + one);
  await shot('点一句');
  await page.locator('#cv-hold').tap();
  await page.locator('#st-reader').getByRole('button', { name: '接着读' }).tap();
  await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
  await tapAt(420, 706);
  await lit(5);
  await lit(6);
  await tapAt(234, 669);
  await lit(2);
  await lit(3);
  const [on, ahead, back] = await starts();
  assert.ok(on === one && ahead > one && back === one, '接着读和跳着读的起点 ' + [on, ahead, back]);
  await shot('跳着读');
  assert.equal(await stage.locator('.bk-read-preview').count(), 0, '连着读也只亮当前这一截');
  await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  assert.equal(await stage.locator('.bk-say g:not(.bk-gone)').count(), 0, '读完这一题收掉底色');
  assert.ok((await page.evaluate(() => window.heardParts.slice(1))).every(t => t === '字词句运用第 1 题'));
  await page.locator('#cv-hold').tap();
  await page.locator('#st-reader').getByRole('button', { name: '朗读', exact: true }).tap();
  await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
  await page.locator('#cv-hold').tap();
  const pause = page.locator('#st-reader').getByRole('button', { name: '停一下' });
  await pause.waitFor();
  await shot('朗读');
  await pause.tap();
  await page.locator('#cv-hold[data-reader="接着读"]').tap();
  await page.locator('#st-reader').waitFor({ state: 'hidden' });
  assert.deepEqual(failures, []);
  console.log(engine, '语文园地的点读、接着读、跳着读、点字和鼠标滑过通过');
} catch (e) {
  await shot('排查');
  throw e;
} finally {
  await browser?.close();
  await service.close();
}
