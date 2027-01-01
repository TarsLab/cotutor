#!/usr/bin/env node
/**
 * 孩子端中英文听写转屏。两种写字格的坐标系不同，分别在同一字上横竖来回，验原笔、操作和手动换格。
 * 用临时家庭、静音替身和测试词表。PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-dictation-rotate.mjs [--chromium]
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createPhoto, createSession } from '../src/scenes/dictation/store.ts';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

if (!process.env.PLAYWRIGHT_CORE) throw new Error('需要 PLAYWRIGHT_CORE');
const engine = process.argv.includes('--chromium') ? 'chromium' : 'webkit';
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const service = await pageService(probeDir('cotutor-dictation-rotate-'), { sandbox: true, dictation: true });
const wide = { width: 1133, height: 744 };
let browser;
try {
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const page = await browser.newPage({ viewport: wide, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(service.base);
  const jpeg = await page.evaluate(() => document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]);
  const photo = await createPhoto(service.workspace, Buffer.from(jpeg, 'base64'), new Date(), 'en');
  await createSession(service.workspace, { tutor: 'english-tutor', lang: 'en', photo: photo.id, words: [{ chars: 'apple' }, { chars: 'pear' }] }, new Date());

  for (const chinese of [true, false]) {
    const tutor = chinese ? 'chinese-tutor' : 'english-tutor';
    await page.locator('#tabs [data-tutor="' + tutor + '"]').tap();
    await page.locator('.pc.front[data-tutor="' + tutor + '"] ' + (chinese ? '.bt-x-photo' : '.wordbook-card')).tap();
    if (chinese) {
      await page.locator('#b-pg .bk-row[data-key="阅读1"]').tap();
      await page.locator('#b-start:not(.arm)').tap();
    } else {
      await page.locator('.word-row .word-button.alt').tap();
    }
    const pad = chinese ? '#n-nb .card .pd .padbox' : '#w-pad';
    const ink = page.locator(pad + (chinese ? ' .ink path' : ' .eni path'));
    const tools = chinese ? '#n-nb .card button' : '#v-write button';
    const next = page.locator(chinese ? '.card [data-next]:not(.arm)' : '#w-done:not(.arm)');
    await next.waitFor();
    const box = await page.locator(pad).boundingBox();
    await page.mouse.move(box.x + box.width * .35, box.y + box.height * .42);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .62, box.y + box.height * .55, { steps: 9 });
    await page.mouse.up();
    const path = await ink.getAttribute('d');
    assert.ok(path);
    for (const [width, height] of [[744, 1133], [1133, 744], [390, 844], [844, 390], [390, 844], [320, 568], [568, 320], [375, 667], [667, 375], [1133, 744]]) {
      await page.setViewportSize({ width, height });
      // 中文写字卡和录像视窗在转屏后合并重排。等它贴回当前格，再查控件的真实落点。
      await page.waitForFunction(w => innerWidth === w, width);
      await page.waitForTimeout(400);
      const bad = await page.locator(pad + ',' + tools).evaluateAll(els => els.flatMap(el => {
        const b = el.getBoundingClientRect();
        if (!b.width) return [];
        if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 ||
            !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) return [el.id || el.textContent || el.className];
        return [];
      }));
      assert.deepEqual(bad, [], tutor + ' ' + width + '×' + height + ' 屏外或被挡 ' + bad);
      assert.equal(await ink.getAttribute('d'), path);
      assert.ok(await next.isVisible());
    }
    await next.tap();
    await ink.waitFor({ state: 'detached' });
    await page.locator(chinese ? '.wd.cur .padbox + .padbox.here' : '#w-book .bk.d + .bk.c').waitFor();
    await page.locator('#back').tap();
    await page.locator('#home:not([inert])').waitFor();
    console.log('✓', engine, tutor, '写字转屏十次，笔迹不变，操作未被遮挡，手动换到第二格');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await service.close();
}
