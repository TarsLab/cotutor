#!/usr/bin/env node
/** 小学语文分块手写验收。每册在全新的临时家庭安装本机成品，用 Chromium 的触屏和笔输入在孩子页作答，WebKit 以鼠标代笔。
 * PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/probe-tongbian-ink.mjs [--book 二上] [--browser webkit] [--out 目录] */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS, LOUD } from './_quiet.mjs';
import { lessonName } from '../src/chalk/index.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { checkInk } from './_tongbian-ink.mjs';

const { values } = parseArgs({
  options: {
    book: { type: 'string', multiple: true },
    out: { type: 'string' },
    library: { type: 'string' },
    browser: { type: 'string', default: 'chromium' },
  },
});
assert.ok(!LOUD);
const library = resolve(values.library ?? fileURLToPath(new URL('../../cotutor-textbook/', import.meta.url)));
const engine = values.browser;
assert.ok(engine === 'chromium' || engine === 'webkit');
const out = resolve(values.out ?? join(library, 'Screenshot/语文分块/实测/手写', engine === 'webkit' ? 'WebKit' : ''));
mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(readFileSync(join(library, f), 'utf8'));
const pdfs = read('books.json');
const books = read('docs/分块清单.json').books;
// 同一组测试覆盖田字格、练习填空、表格、长横线以及时间轴。只用本机数据，笔迹不包含人的笔迹。
const samples = {
  一上: ['10-格13', '上'],
  一下: ['3-格2', '春'],
  二上: ['3-格6', '条'],
  二下: ['3-格2', '诗'],
  三上: ['26-格3', '相'],
  三下: ['40-量1', '观察发芽'],
  四上: ['38-格2', '白色'],
  四下: ['12-格1', '山林'],
  五上: ['12-量1-1-1-1', '春天气候温和'],
  五下: ['27-格0', '上山'],
  六上: ['29-量1', '长征'],
  六下: ['18-量1', '年年有余'],
};
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser =
  engine === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({
        executablePath:
          process.env.CHROME_BIN ??
          (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
        args: QUIET_ARGS,
      });
const results = [];
function* regions(z) {
  yield* z.regions ?? [];
  for (const sub of z.children ?? z.zones ?? []) yield* regions(sub);
}
async function run(slug) {
  const [id, answer] = samples[slug];
  const original = pdfs.find((p) => p.key === '小学/语文/统编版/' + slug[0] + '年级' + slug[1] + '册');
  const book = books.find((b) => b.key === original.key),
    pdf = join(library, original.file);
  const pack = readFileSync(join(library, book.file), 'utf8');
  assert.equal(createHash('sha256').update(pack).digest('hex'), book.sha256);
  const { pages, lessons } = JSON.parse(pack).content;
  const p = pages.find((p) => [...regions(p)].some((r) => r.id === id));
  const region = [...regions(p)].find((r) => r.id === id);
  assert.ok(region.kind === 'write' && region.cell !== 'model');
  const entry = lessons.find((l) => l.pages[0] <= p.page && l.pages[1] >= p.page && !l.part);
  const title = lessonName(lessons, entry);
  const dir = probeDir('cotutor-chinese-ink-');
  const service = await pageService(dir, { sandbox: true, chineseTextbook: pdf, textbookPreset: false, audioMs: 180 });
  try {
    const root = join(dir, 'service', '.sandbox', 'ws');
    const res = await fetch(service.base + '/api/parent/books/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: pack,
    });
    assert.equal(res.status, 200, await res.text());
    await rememberBook({ root }, basename(pdf), title, new Date());
    // WebKit 移动设备描述不支持发送滚轮，使用同样的平板视口和触控能力跑桌面 WebKit。
    const page = await browser.newPage({
      viewport: { width: 1024, height: 768 },
      isMobile: engine === 'chromium',
      hasTouch: true,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(8000);
    try {
      const checks = await checkInk(
        page,
        { root, base: service.base, engine, slug, region, pdfPage: p.page, title, answer },
        out,
      );
      const result = {
        slug,
        at: new Date().toISOString(),
        sha256: book.sha256,
        title,
        pdf: p.page,
        printed: p.name,
        region: id,
        label: region.label,
        answer,
        ...checks,
      };
      console.log('通过', slug, title, p.name, id, answer, checks);
      return result;
    } catch (e) {
      await page.screenshot({ path: join(out, slug + '-排查.png') }).catch(() => {});
      throw e;
    } finally {
      await page.close();
    }
  } finally {
    await service.close();
  }
}
try {
  const selected = values.book ?? Object.keys(samples);
  for (const s of selected) {
    try {
      results.push(await run(s));
    } catch (e) {
      console.error('未通过', s, e);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) {
    const file = join(out, '手写验收.json');
    const old = values.book && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    const known = new Map(results.map((r) => [r.slug, r]));
    if (old?.[engine] === browser.version()) {
      for (const item of old.results) {
        if (!known.has(item.slug) && books.some((b) => b.sha256 === item.sha256)) known.set(item.slug, item);
      }
    }
    const combined = Object.keys(samples).flatMap((k) => known.get(k) ?? []);
    if (!values.book) assert.equal(combined.length, 12);
    writeFileSync(
      file,
      JSON.stringify({ at: new Date().toISOString(), [engine]: browser.version(), results: combined }, null, 2) + '\n',
    );
  }
} finally {
  await browser.close();
}
