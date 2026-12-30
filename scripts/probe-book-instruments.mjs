/**
 * PLAYWRIGHT_CORE=… node scripts/probe-book-instruments.mjs [--browser webkit]
 * 用真实的随书编译器、浏览器 Worker 和舞台输入树检查小问取件、按用途验权、手势、暂停和恢复。
 * 请求只在本地拦截。临时改动一代素材，确认换代不会留用上次的画面和文字。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { browser = 'chromium', guides = '../cotutor-textbook-guides' } } = parseArgs({
  options: { browser: { type: 'string' }, guides: { type: 'string' } },
});
assert.ok(process.env.PLAYWRIGHT_CORE && ['chromium', 'webkit'].includes(browser), '需要 PLAYWRIGHT_CORE 以及 chromium 或 webkit');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const { buildInstrument } = await import(pathToFileURL(resolve(guides, 'instruments/compile.mjs')));
const counts = {};
for (const file of globSync('books/小学/数学/人教版/二年级*册/*/units/*/stage.json', { cwd: guides })) {
  const { questions } = JSON.parse(readFileSync(join(guides, file), 'utf8'));
  for (const q of questions) for (const { views } of q.entries) for (const [slot, id] of Object.entries(views ?? {})) {
    if (!id.startsWith('trial-')) continue;
    const key = slot + '/' + id;
    counts[key] = (counts[key] ?? 0) + 1;
  }
}
const ui = await build({
  stdin: { resolveDir: resolve('src/ui/stage'), loader: 'tsx', contents: `
    import { createRoot } from 'react-dom/client';
    import { flushSync } from 'react-dom';
    import { BookResources } from './book-resources.tsx';
    import { BookView } from './book-view.tsx';
    const root = createRoot(document.querySelector('#root'));
    const drafts = new Map();
    let active;
    function draw() {
      const { id, slot, data, source, start } = active;
      const key = [id, slot, source, start].join('/');
      flushSync(() => root.render(<BookResources query={new URLSearchParams({ id, source }).toString()}>
        <BookView key={key} id={id} slot={slot} start={start} data={data}
          paused={active.paused} initialState={drafts.get(key)}
          onState={state => drafts.set(key, state)} onFailure={() => window.failed = key}/>
      </BookResources>));
    }
    window.pause = paused => { active.paused = paused; draw(); };
    window.show = args => { active = args; window.failed = undefined; draw(); };
  ` },
  bundle: true, write: false, outdir: 'probe', minify: true, jsx: 'automatic',
  define: { ...await programDefine(), 'process.env.NODE_ENV': '"production"', 'process.env.IS_PREACT': 'false' },
});
const instance = await playwright[browser].launch(browser === 'chromium'
  ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
try {
  const page = await instance.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(7000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, async route => {
    const { pathname, searchParams: q } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><style>svg {width:800px;height:350px;display:block;touch-action:none}</style><div id="root"></div>' });
    if (pathname !== '/api/kid/textbook/tool') return route.abort();
    const id = q.get('id'), source = q.get('source'), slot = q.get('slot');
    assert.equal(q.get('mode'), 'paper');
    assert.ok(Object.hasOwn(counts, slot + '/' + id), '本册没有绑定此位置 ' + id + '/' + slot);
    const raw = buildInstrument(id, path => {
      const bytes = readFileSync(join(guides, path));
      return source === 'new' && path === 'resources/clock.json'
        ? Buffer.from(bytes.toString().replace('还原', '重新拨针')) : bytes;
    });
    const sha256 = createHash('sha256').update(raw).digest('hex');
    const cached = sha256 === q.get('known');
    requests.push([id, slot, source, Number(q.get('start')), cached]);
    return route.fulfill({ json: { bytes: raw.length, sha256, ...(!cached && { source: raw.toString() }) } });
  });
  await page.goto('https://instruments.test/');
  await page.addScriptTag({ content: ui.outputFiles.find(f => f.path.endsWith('.js')).text });
  assert.equal(requests.length, 0);
  const show = (id, slot, data, source = 'first', start = 0) =>
    page.evaluate(args => window.show(args), { id: 'trial-' + id, slot, data, source, start });
  const press = name => page.getByRole('button', { name, exact: true }).tap();
  const expect = async (name, value) => {
    const selector = '[data-' + name + '="' + value + '"]';
    await page.waitForFunction(s => window.failed || !!document.querySelector(s), selector);
    assert.equal(await page.evaluate(() => window.failed), undefined, selector + ' 取件或运行失败');
  };
  async function drag(from, to) {
    const [a, b] = await page.locator('svg').first().evaluate((el, points) => points.map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
      return { x: p.x, y: p.y };
    }), [from, to]);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
  }
  const demo = { demo: ['原来的示范'], title: '本问', caption: '请观察' };
  const clock = { tool: { kind: 'clock', mode: 'read', hour: 4, minute: 40 } };
  const abacus = { tool: { kind: 'abacus', mode: 'build', amount: 6, offset: 0 } };
  await show('clock', 'trial', clock);
  await expect('clock', '4:40');
  await drag([221, 65], [326, 170]);
  await expect('clock', '4:55');
  await page.evaluate(() => window.pause(true));
  assert.ok(await page.getByRole('button', { name: '＋1分' }).isDisabled());
  await drag([221, 65], [326, 170]);
  await page.evaluate(() => window.pause(false));
  await press('＋1分');
  await expect('clock', '4:56');
  await show('clock', 'demo', { ...clock, ...demo });
  await expect('clock', '4:40');
  await show('clock', 'trial', clock, 'first', 1);
  await expect('clock', '4:40');
  await show('clock', 'trial', clock);
  await expect('clock', '4:56');
  await show('clock', 'trial', clock, 'new');
  await expect('clock', '4:40');
  await press('重新拨针');
  assert.deepEqual(requests, [
    ['trial-clock', 'trial', 'first', 0, false],
    ['trial-clock', 'demo', 'first', 0, true],
    ['trial-clock', 'trial', 'first', 1, true],
    ['trial-clock', 'trial', 'first', 0, true],
    ['trial-clock', 'trial', 'new', 0, false],
  ]);
  await show('abacus', 'trial', abacus);
  await expect('abacus', 0);
  await drag([730, 78], [730, 115]);
  await expect('abacus', 5);
  await press('拨入下珠');
  await expect('abacus', 6);
  await press('还原');
  await expect('abacus', 0);
  await show('abacus', 'demo', { ...abacus, ...demo });
  await expect('abacus', 6);
  await press('清盘');
  await expect('abacus', 0);
  await show('axis', 'demo', { tool: { kind: 'axis', mode: 'near', left: 100, right: 200, value: 133 }, ...demo });
  await expect('axis-play', 133);
  await drag([240, 164], [536, 167]);
  await expect('axis-play', 170);
  await press('还原');
  await expect('axis-play', 133);
  await show('guess', 'demo', { index: 1, material: { cell: [3, 4], printed: [] }, ...demo });
  await press('第5行第7列，盖住');
  await page.getByRole('button', { name: '第5行第7列，揭开' }).press('Enter');
  await page.getByText('35 ÷ 7 = 5', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(browser, '拨针、拨珠、数线、猜表、暂停、复位、恢复、换问和换代通过', counts);
} finally { await instance.close(); }
