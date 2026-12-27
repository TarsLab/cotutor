/**
 * PLAYWRIGHT_CORE=… node scripts/probe-book-explore-layout.mjs <二下试课稿> [chromium|webkit] [--left]
 * 离线挂载每一问的读题页。用等比例空白画布测量题图，不加载原件、脚本或音频。
 * 先构建舞台以取得真实样式。原件内容、触控、交卷和离线播放另用 probe-book-explore.mjs。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { guidePeek } from '../src/schema/book-explanation.ts';
import { MATH_2B_SOURCE } from '../src/schema/book-squares.ts';
import { walkZones } from '../src/schema/zones.ts';
import { QUIET_ARGS } from './_quiet.mjs';
import { programDefine } from './book-program-build.mjs';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { left: { type: 'boolean' } } });
const [pack, engine = 'chromium'] = positionals;
assert.ok(pack && positionals.length <= 2 && ['chromium', 'webkit'].includes(engine) && process.env.PLAYWRIGHT_CORE,
  '请指定本册试课稿、浏览器和 PLAYWRIGHT_CORE');
const { content } = JSON.parse(readFileSync(pack, 'utf8'));
assert.equal(content.source.sha256, MATH_2B_SOURCE);
const plans = lessonActivities(content.pages, content.source.sha256);
const items = [];
for (const page of content.pages) walkZones(page.zones, q => {
  if (q.teacher?.activity?.layout !== 'explore') return;
  const plan = plans[q.id];
  assert.equal(plan?.layout, 'explore', q.id);
  items.push({ zone: q.id, plan, hints: plan.starts.map(at => guidePeek(q.explanation, at)) });
});
const total = items.reduce((n, { plan }) => n + plan.starts.length, 0);
assert.ok(total > 0, '没有探究题');
if (content.pages.length === 97) assert.equal(total, 872, '整册逐问覆盖');

const jsx = `
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ExploreStart } from './src/ui/stage/book-explore-start.tsx';
import { bindBookActivities } from './src/schema/book-activity.ts';
const root = createRoot(document.getElementById('root'));
const noop = () => {};
const voice = { subscribe: () => noop, isPaused: () => false, unlock: noop, stop: noop, peek: noop };
const crop = document.createElement('canvas');
crop.width = 1600;
crop.height = Math.round(crop.width * Math.SQRT2);
const records = { image: { crop, sy: Math.SQRT2 }, save: noop };
window.mount = items => {
  window.items = items;
  bindBookActivities(() => Object.fromEntries(items.map(x => [x.zone, x.plan])));
};
window.show = ({ zone, plan, hints }, start, i, resume) => flushSync(() => root.render(
  <ExploreStart zone={zone} key={zone+'/'+i} plan={plan} start={start} peek={hints[i]} records={records}
    voice={voice} draft={{resume}} change={noop} onChoose={noop} onProgress={noop} onGuide={noop}
    onClose={noop} onWrite={plan.parts[i].slots.length ? noop : undefined}/>));
window.peek = b => flushSync(() => b.click());
`;
const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  stdin: { contents: jsx, resolveDir: root, loader: 'tsx' }, bundle: true, write: false, outdir: 'layout',
  jsx: 'automatic', minify: true, define: { ...await programDefine(), __COTUTOR_STAGE__: 'true',
    'process.env.NODE_ENV': '"production"', 'process.env.IS_PREACT': '"false"' },
});

function check() {
  let count = 0, scroll = 0, paper = 0, zoom = 0;
  for (const item of window.items) for (const [i, start] of item.plan.starts.entries()) {
    const { plan, zone, hints } = item, part = plan.parts[i];
    const require = (ok, message) => { if (!ok) throw Error(zone + '/' + (i + 1) + ' ' + message); };
    window.show(item, start, i);
    const main = document.querySelector('.bk-explore-start');
    const body = main.querySelector('.bk-try-body');
    require(main.querySelector('.bk-try-prompt')?.textContent === part.prompt &&
      !main.querySelector('.bk-try-hint,.bk-roll-past,.bk-lesson-answer,.bk-page-action,.bk-explore-speech'), '题面或停点');
    require(!!part.crop === !!main.querySelector('canvas[data-ready]') &&
      !!part.slots.length === !!main.querySelector('.bk-try-write') &&
      !!part.work === !!main.querySelector('.bk-work-open'), '题图、作答或记录入口');
    const measure = () => {
      require(body.clientHeight > 100 && main.scrollWidth <= main.clientWidth + 1 &&
        body.scrollWidth <= body.clientWidth + 1, '题干区域过小或溢出');
      for (const el of main.querySelectorAll('button,select,.bk-try-hint')) {
        const r = el.getBoundingClientRect(), name = el.getAttribute('aria-label') || el.textContent;
        require(r.left >= -1 && r.right <= innerWidth + 1, name + ' 超出宽度');
        if (el.matches('button,select')) require(r.width >= 42 && r.height >= 42, name + ' 点按范围过小');
        // 小屏允许上下滑动教具。题头、提示和作答区必须随时在视野内。
        if (body.contains(el)) continue;
        require(r.top >= -1 && r.bottom <= innerHeight + 1 &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), name + ' 被遮住');
      }
    };
    measure();
    if (body.scrollHeight > body.clientHeight + 1) scroll++;
    const enlarge = main.querySelector('.bk-try-enlarge'), scratch = main.querySelector('.bk-try-scratch');
    require(!!enlarge === !!part.crop && !!scratch === (!plan.flowers && !part.work), '大图或草稿纸入口');
    for (const toggle of [enlarge, scratch]) {
      if (!toggle) continue;
      window.peek(toggle);
      const sheet = main.querySelector('.bk-try-sheet');
      require(sheet && sheet.scrollWidth <= sheet.clientWidth + 1 && sheet.scrollHeight <= sheet.clientHeight + 1,
        '大图或纸面溢出');
      require(sheet.querySelector('.bk-try-prompt')?.textContent === part.prompt, '原题条件');
      if (toggle === scratch) {
        const rect = sheet.querySelector('.bk-work-surface').getBoundingClientRect();
        require(rect.width >= 155 && rect.height >= 90, '纸面过小');
        paper++;
      } else {
        require(sheet.querySelector('.bk-try-large canvas[data-ready]'), '大图未画出');
        zoom++;
      }
      window.peek(sheet.querySelector('button'));
    }
    const button = main.querySelector('.bk-try-help [aria-expanded]');
    require(button && hints[i], '缺观察句入口');
    window.peek(button);
    require(main.querySelector('.bk-try-hint')?.textContent === hints[i], '提示串问');
    measure();
    window.show(item, start, i, 1);
    require(main.querySelector('.bk-try-restart') && main.querySelector('.bk-try-guide').textContent === '接着做',
      '跟学返回后可重来或继续');
    measure();
    count++;
  }
  return { count, scroll, paper, zoom };
}

const pw = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const browser = await pw[engine].launch(engine === 'chromium'
  ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
try {
  const page = await browser.newPage({ offline: true, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await page.route(/^https?:/, route => route.abort());
  await page.setContent('<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root" class="bk-board"></div></html>');
  if (values.left) await page.evaluate(() => document.body.classList.add('kt-hand-left'));
  await page.addStyleTag({ path: resolve(root, 'dist/stage/stage.css') });
  await page.addScriptTag({ content: result.outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.evaluate(items => window.mount(items), items);
  for (const [width, height] of [[1024,768], [768,1024], [390,844], [844,390], [320,568], [568,320]]) {
    await page.setViewportSize({ width, height });
    const { count, scroll, paper, zoom } = await page.evaluate(check);
    assert.equal(count, total);
    console.log(engine, width + '×' + height, count, '问通过读题及提示检查，草稿', paper, '问，放大', zoom, '问，题面需滑动', scroll, '问');
  }
} finally { await browser.close(); }
