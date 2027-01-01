#!/usr/bin/env node
/**
 * WebKit 触屏验收首页与两种听写。孩子端只占一条历史，退回后恢复原来的学科与入口。
 * 另触发 pageshow.persisted，确保恢复时载入新页面。用带本机老师替身的临时家庭，让听写按钮可用。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-kid-nav-webkit.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';

if (!process.env.PLAYWRIGHT_CORE) throw new Error('需要 PLAYWRIGHT_CORE');
const { webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const service = await pageService(probeDir('cotutor-probe-kid-nav-'), { sandbox: true });
let browser;
try {
  browser = await webkit.launch();
  const wide = { width: 1133, height: 744 }, tall = { width: 744, height: 1133 };
  const page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const length = () => page.evaluate(() => history.length);
  const restore = async () => {
    const loaded = page.waitForEvent('load');
    await page.evaluate(() => {
      window.__mark = 1;
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await loaded;
    assert.equal(await page.evaluate(() => window.__mark), undefined);
  };
  // 先访问同一台临时服务的一张静态图，确保历史里真有一页可退。
  const before = service.base + '/kid/scenery/water-far.webp';
  await page.goto(before);
  await page.goto(service.base);
  const count = await length();
  const entry = '.pc.front a[data-entry="extra/dictation"]:not([inert])';
  for (const tutor of ['chinese-tutor', 'english-tutor']) {
    await page.locator('.tab[data-tutor="' + tutor + '"]').tap();
    const tile = page.locator('.pc[data-tutor="' + tutor + '"].front').locator('a[data-entry="extra/dictation"]:not([inert])');
    await tile.tap();
    await page.waitForURL(url => url.pathname === '/dictation' && url.searchParams.get('tutor') === tutor);
    assert.equal(new URL(page.url()).searchParams.get('lang') === 'en', tutor === 'english-tutor');
    assert.equal(await length(), count);
    await page.setViewportSize(tall);
    await page.locator('#back').tap();
    await page.waitForURL(service.base + '/');
    await tile.waitFor();
    await page.waitForFunction(sel => document.activeElement === document.querySelector(sel), entry);
    await page.setViewportSize(wide);
    assert.equal(await length(), count);
    console.log('✓', tutor, '转屏返回原学科，焦点回到入口，浏览历史不增加');
  }
  await page.goBack();
  assert.equal(page.url(), before);
  await page.goForward();
  await page.locator(entry).waitFor();
  await restore();
  await page.locator(entry).tap();
  await page.waitForURL(/\/dictation\?/);
  await page.locator('#back').waitFor();
  await restore();
  await page.locator('#back').waitFor();
  assert.deepEqual(errors, []);
  console.log('✓ WebKit 后退、前进、首页与听写页缓存恢复');
} finally {
  await browser?.close();
  await service.close();
}
