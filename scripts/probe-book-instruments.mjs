/**
 * PLAYWRIGHT_CORE=… node scripts/probe-book-instruments.mjs [--before 5d2f97dd] [--browser webkit]
 * 只构建两种教具，以二下实际小问在浏览器里测按需请求、换代、试做和拨动。
 * 可选 --before 同时打包指定本地提交的绘制组件，以同一套教具资源对照每问的静止、途中与终点像素。
 * 拦截家庭取件，只回传经过契约检查的画面，不用实际孩子记录，不写 dist。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { BookInstrumentSchema } from '../src/schema/book-instrument.ts';
import { abacusFacts, usesAbacus } from '../src/schema/book-explore-abacus.ts';
import { MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import { QUIET_ARGS } from './_quiet.mjs';

const { values: { before, browser = 'chromium', guides = '../cotutor-textbook-guides' } } = parseArgs({
  options: { before: { type: 'string' }, browser: { type: 'string' }, guides: { type: 'string' } },
});
assert.ok(process.env.PLAYWRIGHT_CORE && ['chromium', 'webkit'].includes(browser), '需要 PLAYWRIGHT_CORE 以及 chromium 或 webkit');
if (before) assert.match(before, /^[a-f0-9]{7,40}$/);
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const dir = join(guides, 'books/小学/数学/人教版/二年级下册', MATH_2B_SOURCE);
const parts = globSync('units/*/questions/*.json', { cwd: dir }).flatMap(file => read(join(dir, file)).activity?.parts ?? []);
const clocks = parts.filter(p => p.tool.kind === 'clock'), abaci = parts.filter(usesAbacus);
const tools = [...clocks, ...abaci].map(p => p.tool).filter(t => t.kind !== 'place');
assert.ok(clocks.length && abaci.length);
const art = Object.fromEntries(['clock', 'abacus'].map(k => [k, BookInstrumentSchema.parse(read(join(guides, 'resources', k + '.json')))]));
const changed = structuredClone(art);
changed.clock.play.reset = '重新拨针';
changed.abacus.play.clear = '全部拨回';
changed.abacus.bead.travel = [[0,0], [.5,.25], [1,1]];
for (const value of Object.values(changed)) BookInstrumentSchema.parse(value);

const stage = resolve('src/ui/stage');
const result = await build({
  write: false, metafile: true, bundle: true, splitting: true, jsx: 'automatic', format: 'esm', outdir: 'probe',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: before ? [{ name: 'before', setup(ctx) {
    ctx.onResolve({ filter: /^before-(clock|abacus)$/ }, ({ path }) => ({ path, namespace: 'before' }));
    ctx.onLoad({ filter: /.*/, namespace: 'before' }, ({ path }) => ({
      contents: execFileSync('git', ['show', before + ':src/ui/stage/book-explore-' + path.slice(7) + '.tsx'], { encoding: 'utf8' }),
      loader: 'tsx', resolveDir: stage,
    }));
  } }] : [],
  stdin: { loader: 'tsx', resolveDir: stage, contents: `
    import {createRoot} from 'react-dom/client';
    import {flushSync} from 'react-dom';
    import * as instruments from './book-explore-instrument.tsx';
    import {BookResources} from './book-resources.tsx';
    const root = createRoot(document.getElementById('root'));
    window.show = ({tool, source = 'new', step = 0, fraction = 0, mode = 'lesson'}) => {
      const view = window.old ?? instruments;
      const Draw = tool.kind === 'clock' ? view.Clock : view.Abacus;
      const Play = tool.kind === 'clock' ? view.ClockPlay : view.AbacusPlay;
      const trial = {draft: {}, paused:false, change: draft => window.draft = draft};
      const props = mode === 'trial' ? {trial,blank:true} : {title:'',demo:['示范']};
      const reference = window.old ? { art: window.referenceArt[tool.kind] } : {};
      flushSync(() => root.render(<BookResources query={source ? 'revision=' + source : undefined}>
        {mode === 'lesson' ? <svg width="800" height="350" textAnchor="middle"><Draw tool={tool} step={step} fraction={fraction} {...reference}/></svg>
          : mode === 'dial' ? <svg><view.Dial seconds={1200}/></svg> : <Play key={mode} tool={tool} paused={false} {...props}/>}
      </BookResources>));
    };
    ${before ? "window.reference = async () => window.old = {...await import('before-clock'), ...await import('before-abacus')};" : ''}
  ` },
});
const files = new Map(result.outputFiles.map(f => [basename(f.path), f.contents]));
const engine = await playwright[browser].launch(browser === 'chromium' ? { args: QUIET_ARGS } : {});
try {
  const page = await engine.newPage({ viewport: { width: 900, height: 700 } });
  page.setDefaultTimeout(5000);
  const requests = [], chunks = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType:'text/html',
      body: '<meta charset=utf-8><style>svg{display:block;width:800px;height:350px}</style><div id="root"></div><script type=module src="/stdin.js"></script>' });
    if (pathname === '/api/kid/textbook/instrument') {
      const kind = searchParams.get('kind'), revision = searchParams.get('revision');
      requests.push([revision, kind]);
      return route.fulfill({ json: (revision === 'updated' ? changed : art)[kind] });
    }
    const file = basename(pathname);
    if (!files.has(file)) return route.abort();
    chunks.push(result.metafile.outputs['probe/' + file].entryPoint);
    return route.fulfill({ contentType: 'application/javascript', body: Buffer.from(files.get(file)) });
  });
  await page.goto('http://instruments.test/');
  assert.deepEqual(requests, []);
  assert.ok(!chunks.some(file => /book-explore-(clock|abacus)/u.test(file)));
  const clock = {kind:'clock',mode:'read',hour:4,minute:40};
  const abacus = {kind:'abacus',mode:'build',amount:6,offset:0};
  const press = name => page.getByRole('button', { name, exact: true }).click();
  const draw = (tool, source, mode = 'play') => page.evaluate(args => window.show(args), {tool,source,mode});
  const drag = async (a,b) => {
    const rect = await page.locator('svg').boundingBox();
    await page.mouse.move(rect.x + a[0], rect.y + a[1]);
    await page.mouse.down();
    await page.mouse.move(rect.x + b[0], rect.y + b[1], { steps: 8 });
    await page.mouse.up();
  };
  async function play(source) {
    await draw(clock, source);
    const time = async expected => assert.equal(await page.locator('[data-clock]').getAttribute('data-clock'), expected);
    const value = async expected => assert.equal(await page.locator('[data-abacus]').getAttribute('data-abacus'), String(expected));
    await time('4:40');
    if (source === 'new') {
      assert.deepEqual(requests, [['new','clock']]);
      assert.ok(!chunks.some(f => /legacy|abacus/.test(f)));
    }
    await press('＋1分'); await time('4:41');
    await press('还原'); await drag([221,60],[331,170]); await time('4:55');
    await press('秒针'); await press('＋1秒'); await time('4:55:01');
    await draw(clock,source,'dial'); await time('12:20');
    await draw(clock,source,'trial'); await press('＋1分');
    assert.equal(await page.evaluate(() => window.draft.clock.time), 60);
    await draw(abacus,source);
    await value(6); await press('清盘'); await value(0);
    await drag([730,254],[730,203]); await value(3);
    await drag([730,78],[730,121]); await value(8);
    await press('换个位'); await value(8);
    await press('藏数'); assert.match(await page.locator('.bk-lesson-answer').textContent(), /请你读/);
    await press('还原'); await value(6);
    await draw(abacus,source,'trial'); await value(0);
    await press('拨入上珠'); assert.equal(await page.evaluate(() => window.draft.abacus.cols[0].upper),1);
    assert.equal(await page.locator('.bk-lesson-answer').count(),0);
  }
  await play('new');
  assert.deepEqual(requests, [['new','clock'], ['new','abacus']], '同题切换跟学与试做不再请求');
  assert.ok(!chunks.some(f => /legacy/.test(f)));
  await draw(clock,'updated'); await press('重新拨针');
  await draw(abacus,'updated'); await press('全部拨回');
  // 6 的第一步上珠从 y=78 拨至 y=121。在一半处，把行程改为四分之一，仅动态画面变化。
  async function halfway(source) {
    await page.evaluate(args => window.show(args), { tool:abacus, source, step:1, fraction:.5 });
    const bead = page.locator('svg > g').first().locator('g[transform]').first();
    return bead.evaluate(node => node.transform.baseVal[0].matrix.f);
  }
  assert.equal(await halfway('new'), 99.5);
  assert.equal(await halfway('updated'), 88.75);
  const count = requests.length;
  for (const tool of [clock, abacus]) {
    await draw(tool, null);
    assert.equal(await page.locator('[data-clock],[data-abacus]').count(), 0, '无来源时不显示上一代的教具');
  }
  assert.equal(requests.length, count);
  assert.ok(!chunks.some(f => /legacy/.test(f)));
  console.log(browser, '钟面', clocks.length, '算盘', abaci.length, '含计数借用', abaci.filter(p => p.tool.kind === 'place').length,
    '拨动、拖拽、还原、独立草稿、换代、按需加载通过');
  if (before) {
    const cases = tools.flatMap(tool => {
      const n = tool.kind === 'clock' ? 3 : abacusFacts(tool).moves.length + 1;
      return Array.from({ length: n }, (_,step) => [0,.5,1].map(fraction => ({tool,step,fraction}))).flat();
    });
    const diffs = await page.evaluate(async ({ cases, art }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 800; canvas.height = 350;
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      async function pixel(data) {
        window.show(data);
        const svg = document.querySelector('svg');
        if (!svg.childElementCount) await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('教具未显示')), 5000);
          new MutationObserver((_, o) => { o.disconnect(); clearTimeout(timeout); resolve(); }).observe(svg, {childList:true});
        });
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await img.decode();
        ctx.clearRect(0,0,800,350);
        ctx.drawImage(img,0,0);
        return new Uint32Array(ctx.getImageData(0,0,800,350).data.buffer);
      }
      window.referenceArt = art;
      await window.reference();
      const reference = window.old;
      const failures = [];
      for (const data of cases) {
        window.old = reference;
        const prev = await pixel(data);
        window.old = undefined;
        const next = await pixel(data);
        if (prev.some((p,i) => p !== next[i])) failures.push(data);
      }
      return failures;
    }, { cases, art });
    assert.deepEqual(diffs.slice(0,3), []);
    console.log(browser, before, '与随书画面逐像素相同', cases.length, '帧');
  }
  assert.deepEqual(errors, []);
} finally {
  await engine.close();
}
