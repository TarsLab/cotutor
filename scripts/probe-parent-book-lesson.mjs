#!/usr/bin/env node
/**
 * 在运行中的试用服务从家长书架选课，核对 PDF、分块、课堂文字和原页试听。
 * PLAYWRIGHT_CORE=<已有 node_modules/playwright-core 的目录> node scripts/probe-parent-book-lesson.mjs
 *   --base <试用地址> --book 数学 --lesson 7～9的乘法口诀 [--engine chromium|webkit] [--phone]
 *   [--tap write|char|say|guide] [--listen] [--shots <目录>]。--listen 会播放选到的念法或讲稿，可给试用服务配 tests/_fake-tts.ts。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? fallback : process.argv[i + 1];
};
const base = arg('base'),
  book = arg('book', '数学'),
  title = arg('lesson'),
  engine = arg('engine', 'chromium'),
  kind = arg('tap', 'write'),
  shots = arg('shots');
const phone = process.argv.includes('--phone'),
  listen = process.argv.includes('--listen');
if (!base || !title || !process.env.PLAYWRIGHT_CORE) throw Error('请给试用服务 --base、--lesson 和 PLAYWRIGHT_CORE');
async function json(path) {
  const r = await fetch(new URL(path, base));
  assert.equal(r.status, 200, path);
  return r.json();
}
assert.ok((await json('/api/workspace')).sandbox, '探针只在试用服务运行');
const shelf = await json('/api/parent/books'),
  t = shelf.teachers.find((t) => t.active?.includes(book));
assert.ok(t, '书架里要有对应课本');
const file = t.active,
  q = new URLSearchParams({ file }),
  result = await json('/api/parent/books/result?' + q),
  row = result.lessons.find((l) => l.title === title);
assert.ok(row, '课目录里要有这一课');
q.set('lesson', row.key);
q.set('tutor', t.tutor);
const api = '/api/parent/books/lesson?' + q,
  data = await json(api);
const require = createRequire(import.meta.url),
  pw = require(join(process.env.PLAYWRIGHT_CORE, 'node_modules/playwright-core'));
const browser = await pw[engine].launch(),
  size = phone ? { width: 390, height: 844 } : engine === 'webkit' ? { width: 1133, height: 744 } : { width: 1200, height: 920 };
const ctx = await browser.newContext({
  ...(engine === 'webkit' ? pw.devices['iPad Mini landscape'] : {}),
  viewport: size,
  deviceScaleFactor: 1,
  locale: 'zh-CN',
  reducedMotion: 'reduce'
});
const page = await ctx.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
if (listen) await page.addInitScript(() => {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.addEventListener('playing', () => {
      if (this.currentSrc.startsWith('blob:') || this.currentSrc.includes('/api/parent/books/guide-read')) document.body.dataset.previewPlayed = 'yes';
    }, { once: true });
    return play.call(this);
  };
});
const shot = async (name) => {
  if (shots) {
    await mkdir(shots, { recursive: true });
    await page.screenshot({
      path: join(shots, '05-' + (phone ? '手机' : engine === 'webkit' ? 'iPad' : '桌面') + name + '.png'),
      animations: 'disabled'
    });
  }
};
async function point() {
  for (const p of data.pages) {
    let boxes = (kind === 'write' ? p.cells : p.blocks).map((b) => b.box);
    if (kind === 'char') {
      const raw = await json('/api/kid/textbook/lines?' + new URLSearchParams({ b: file, p: String(p.n) }));
      const lines = raw.pages?.[0]?.lines ?? [];
      boxes = lines.flatMap((l) =>
        l.chars
          .filter((c) => /\p{Script=Han}/u.test(c.c))
          .map((c) => [(c.x1 * 1000) / p.w, (l.y1 * 1000) / p.h, (c.x2 * 1000) / p.w, (l.y2 * 1000) / p.h])
      );
    }
    for (const box of boxes.slice(0, 80)) {
      for (const f of kind === 'say' ? [0.5, 0.1, 0.9] : [0.5]) {
        const x = box[0] + (box[2] - box[0]) * f,
          y = (box[1] + box[3]) / 2,
          hit = await json(api + '&' + new URLSearchParams({ page: p.n, x, y }));
        const ids = new Set(),
          byId = new Map(p.blocks.map((b) => [b.id, b]));
        let z = byId.get(hit.selected);
        while (z) {
          ids.add(z.lineId);
          z = byId.get(z.parent);
        }
        if (hit.kind === kind && data.lines.some((l) => ids.has(l.id))) return { p, x, y, hit };
      }
    }
  }
  throw Error('这一课没找到同时在课堂文字里出现的 ' + kind + ' 位置');
}
try {
  await page.goto(base + '/parent/books');
  const start = page
    .locator('.book')
    .filter({ hasText: file.replace(/\.pdf$/i, '') })
    .getByText('看一课', { exact: true })
    .first();
  await start.click();
  await page.locator('.pv-dir .pv-link').first().waitFor();
  if (phone) {
    assert.equal(await page.locator('.pv-pages:visible').count(), 0);
    await shot('课目录');
  }
  await page.locator('.pv-link').filter({ hasText: title }).first().click();
  const { p, x, y, hit } = await point(),
    paper = page.locator('.pv-page[data-page="' + p.n + '"]');
  await paper.scrollIntoViewIfNeeded();
  await page.waitForFunction((n) => document.querySelector('.pv-page[data-page="' + n + '"]')?.dataset.drawn === 'true', p.n);
  const canvas = paper.locator('canvas');
  assert.ok(
    await canvas.evaluate((c) => {
      const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let dark = 0;
      for (let i = 0; i < pixels.length; i += 64) if (pixels[i + 3] > 0 && pixels[i] < 180) dark++;
      return dark > 50;
    }),
    '应能看到 PDF 的实际像素'
  );
  const layer = paper.locator('.pv-overlay'),
    rect = await layer.boundingBox();
  await layer.click({ position: { x: (rect.width * x) / 1000, y: (rect.height * y) / 1000 } });
  await page.locator('.pv-summary[data-kind="' + kind + '"]').waitFor();
  assert.ok((await page.locator('.pv-summary').innerText()).includes(hit.label));
  assert.ok(await paper.locator('.pv-box.active').count());
  if (phone) await page.getByRole('button', { name: '老师读到的这一课' }).click();
  await page.locator('.pv-lines .active:visible').first().waitFor();
  assert.deepEqual(
    await page.locator('.pv-lines > div').allTextContents(),
    data.lines.map((l) => l.text)
  );
  assert.ok(await page.getByText('这里列出老师读到的课本文字。', { exact: false }).isVisible());
  await shot(phone ? '课本文字' : '看一课');
  if (phone) {
    await page.getByRole('button', { name: '当孩子点', exact: true }).click();
    await shot('点块说明');
  }
  if (listen && !hit.guide) {
    const audio = page.waitForResponse((r) => r.url().endsWith('/api/parent/books/say'));
    await page.getByRole('button', { name: '念一遍', exact: false }).click();
    assert.equal((await audio).status(), 200);
    await page.waitForFunction(() => document.body.dataset.previewPlayed === 'yes');
  }
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: '导入分块包', exact: true }).filter({visible: true}).click(),
  ]);
  assert.equal(await chooser.element().getAttribute('accept'), '.zones.json,application/json');
  await chooser.setFiles([]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.getByRole('link', { name: '试听讲稿', exact: true }).count(), data.guides ? 1 : 0, '这一课有讲解才出「试听讲稿」');
  if (data.guides) {
    await page.getByRole('link', { name: hit.guide ? '预览这道题' : '试听讲稿', exact: true }).click();
    await page.locator('.steps .step, .script .empty').first().waitFor();
    const at = new URL(page.url()).searchParams;
    assert.equal(at.get('page'), String(p.n));
    if (hit.guide) {
      assert.equal(at.get('zone'), hit.selected);
      assert.equal(at.get('method'), hit.guide.method);
      assert.equal(at.get('step'), String(hit.guide.step));
      await page.locator('.bk-guide').waitFor();
      assert.ok(await page.locator('.steps .step.cur .say').innerText());
      if (listen) {
        const audio = page.waitForResponse((r) => r.url().includes('/api/parent/books/guide-read') && r.url().includes('audio=1'));
        await page.getByRole('button', { name: '从这一步放', exact: true }).click();
        assert.ok([200, 206].includes((await audio).status()));
        await page.waitForFunction(() => document.body.dataset.previewPlayed === 'yes');
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log(engine, size, file, title, kind, hit.label, 'PDF、课堂文字、分块包入口、出口验证通过' + (listen ? '，已播放试听' : ''));
} finally {
  await browser.close();
}
