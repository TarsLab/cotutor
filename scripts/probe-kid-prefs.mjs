#!/usr/bin/env node
/**
 * 首页「我的 → 使用习惯」。在临时家庭里点按真按钮，验初值、刷新、转屏、恢复默认，以及老师的样子和站位不受影响。
 * PLAYWRIGHT_CORE=<有 node_modules/playwright-core 的目录> node scripts/probe-kid-prefs.mjs [--browser webkit|chromium] [--out 截图目录]
 */
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const option = flag => process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : undefined;
const engine = option('--browser') ?? 'webkit', out = option('--out');
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw new Error('需要 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
if (out) mkdirSync(out, { recursive: true });
const temp = probeDir('cotutor-probe-prefs-');
const service = await pageService(temp, { sandbox: true });
const landscape = { width: 1133, height: 744 };
const defaults = { directAnswers: 'true', animation: 'false', sound: '跟课文', zhRate: '1×', enRate: '1×', scienceRate: '1×', dictTable: '词语表', zhRepeat: '2 遍', enRepeat: '2 遍' };
const changed = { directAnswers: 'false', animation: 'true', sound: '关', zhRate: '0.75×', enRate: '0.5×', scienceRate: '1.25×', dictTable: '写字表', zhRepeat: '1 遍', enRepeat: '3 遍' };
let browser;
try {
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const errors = [], writes = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (req.method() === 'PUT' && req.url().endsWith('/api/kid/mine')) writes.push(req.postData()); });
  const tap = selector => page.locator(selector).tap();
  const shot = async name => { if (out) await page.screenshot({ path: join(out, name + '.png') }); };
  const expectPrefs = async expected => {
    const prefs = await page.locator('#mine-prefs [data-pref]').evaluateAll(rows => Object.fromEntries(rows.map(el => [
      el.dataset.pref, el.getAttribute('aria-checked') ?? [...el.querySelectorAll('[aria-pressed=true]')].map(b => b.textContent).join(),
    ])));
    assert.deepEqual(prefs, expected);
  };
  const layout = async (name, width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await shot(name);
    const issues = await page.locator('#mine').evaluate(slip => {
      const bad = [], rect = slip.getBoundingClientRect();
      if (rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1) bad.push('纸超出屏幕');
      for (const el of slip.querySelectorAll('button, h2, h3, .mine-in, #mine-pref-scroll, .mine-opts')) {
        if (!el.offsetWidth) continue;
        // 左右站位的选中记号本来就压在按钮右上角。
        if (!el.hasAttribute('data-hand') && el.scrollWidth > el.clientWidth + 1) bad.push('横向溢出 ' + (el.id || el.textContent));
        if (el.matches('button') && (el.offsetWidth < 44 || el.offsetHeight < 44)) bad.push('按键太小 ' + (el.id || el.textContent));
      }
      const scroll = slip.querySelector('#mine-pref-scroll');
      if (Math.min(innerWidth, innerHeight) >= 740 && scroll.scrollHeight > scroll.clientHeight + 1) bad.push('平板需滚动');
      return bad;
    });
    assert.deepEqual(issues, [], name + ' ' + issues);
  };
  await page.goto(service.base);
  await tap('#tabs [data-tutor=math-tutor]');
  await tap('#mine-btn');
  await layout('mine', 1133, 744);
  await tap('#mine-who [data-who=chinese-tutor]');
  for (const selector of ['#mine-faces [data-face="🐼"]', '#mine-side [data-hand=left]']) {
    const saved = page.waitForResponse(r => r.url().endsWith('/api/kid/mine') && r.request().method() === 'PUT');
    await tap(selector);
    assert.equal((await saved).status(), 200);
  }
  await tap('#mine-to-prefs');
  await expectPrefs(defaults);
  await layout('prefs', 1133, 744);
  for (const [key, value] of Object.entries(changed)) {
    const row = page.locator('#mine-prefs [data-pref=' + key + ']');
    if (key === 'sound') await row.getByText('开', { exact: true }).tap();
    await (['directAnswers', 'animation'].includes(key) ? row : row.getByText(value, { exact: true })).tap();
  }
  await expectPrefs(changed);
  await layout('prefs-portrait', 744, 1133);
  await expectPrefs(changed);
  await tap('[data-pref=directAnswers]');
  await layout('prefs-landscape', 1133, 744);
  await expectPrefs({ ...changed, directAnswers: 'true' });
  await tap('[data-pref=directAnswers]');
  await tap('#mine-back');
  assert.equal(await page.locator('#mine-who [aria-pressed=true]').getAttribute('data-who'), 'chinese-tutor');
  assert.equal(await page.locator('#tabs .front').getAttribute('data-tutor'), 'math-tutor');
  await layout('mine-phone', 375, 667);
  await tap('#mine-to-prefs');
  await expectPrefs(changed);
  await layout('prefs-phone', 375, 667);
  // 连点同一处不能误恢复。
  const reset = page.locator('#mine-reset');
  await reset.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await reset.boundingBox();
  const again = () => page.touchscreen.tap(x + width / 2, y + height / 2);
  await again();
  assert(await page.locator('#mine-reset-no').isVisible());
  await shot('prefs-confirm');
  await again();
  assert(await reset.isVisible());
  await expectPrefs(changed);
  await layout('prefs-phone-flat', 844, 390);
  await tap('#mine-reset');
  await page.keyboard.press('Escape');
  assert(await page.locator('#mine-reset').isVisible());
  await page.keyboard.press('Escape');
  assert(await page.locator('#mine-to-prefs').isVisible());
  await tap('#mine-to-prefs');
  await tap('#mine-x');
  await tap('#mine-btn');
  assert(await page.locator('#mine-to-prefs').isVisible());
  await page.setViewportSize(landscape);
  await page.reload();
  await tap('#mine-btn');
  await tap('#mine-to-prefs');
  await expectPrefs(changed);
  await tap('#mine-reset');
  await tap('#mine-reset-yes');
  await expectPrefs(defaults);
  await page.reload();
  await tap('#mine-btn');
  await tap('#mine-who [data-who=chinese-tutor]');
  assert.equal(await page.locator('#mine-faces [aria-pressed=true]').getAttribute('data-face'), '🐼');
  assert.equal(await page.locator('#mine-side [aria-pressed=true]').getAttribute('data-hand'), 'left');
  await tap('#mine-to-prefs');
  await expectPrefs(defaults);
  assert.equal(writes.length, 2, '习惯仅保存在本机');
  assert.deepEqual(errors, []);
  console.log('✓ ' + engine + ' 使用习惯可改可还原，刷新转屏不丢，老师的头像和站位不变');
} finally {
  await browser?.close();
  await service.close();
  if (!process.argv.includes('--keep')) rmSync(temp, { recursive: true, force: true });
}
