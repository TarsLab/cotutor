/**
 * PLAYWRIGHT_CORE=… node scripts/probe-book-explore-layout.mjs <二下试课稿> [chromium|webkit] [--left] [--follow]
 * 离线挂载每一问的读题页。用等比例空白画布测量题图，不加载原件或音频。
 * --follow 从相邻制稿仓按需取教具，用等效按键走到各问的示范，测量手势坐标。先构建舞台以取得真实样式。
 * 原件内容、触控、交卷和离线播放另用 probe-book-explore.mjs。
 */
import assert from 'node:assert/strict';
import { previewLessonTools } from './_book-lesson-preview.mjs';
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

const { positionals, values } = parseArgs({ allowPositionals: true, options: { left: { type: 'boolean' }, follow: { type: 'boolean' } } });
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
  items.push({ zone: q.id, plan, script: q.explanation.follow, hints: plan.starts.map(at => guidePeek(q.explanation, at)) });
});
const total = items.reduce((n, { plan }) => n + plan.starts.length, 0);
assert.ok(total > 0, '没有探究题');
if (content.pages.length === 97) assert.equal(total, 872, '整册逐问覆盖');

const jsx = `
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { LessonGuide, preloadExploreGuide } from './src/ui/stage/book-lesson-guide.tsx';
import { ExploreStart } from './src/ui/stage/book-explore-start.tsx';
import { BookResources } from './src/ui/stage/book-resources.tsx';
import { bindBookActivities } from './src/schema/book-activity.ts';
const root = createRoot(document.getElementById('root'));
const noop = () => {};
const voice = { after: (_, run) => { run(); return noop; }, speak: async () => {}, prepare: noop, pause: noop,
  subscribe: () => noop, isPaused: () => false, unlock: noop, stop: noop, peek: noop };
const crop = document.createElement('canvas');
crop.width = 1600;
crop.height = Math.round(crop.width * Math.SQRT2);
const records = { image: { crop, sy: Math.SQRT2 }, save: noop };
window.mount = async items => {
  await preloadExploreGuide();
  window.items = items;
  bindBookActivities(() => Object.fromEntries(items.map(x => [x.zone, x.plan])));
};
window.show = ({ zone, plan, hints, script }, start, i, resume) => flushSync(() => root.render(
  <BookResources query={new URLSearchParams({ id: zone, page: plan.page }).toString()}>
  <ExploreStart trial={script.entries[i].stage.views?.trial} zone={zone} key={zone+'/'+i} plan={plan} start={start} peek={hints[i]} records={records}
    voice={voice} draft={{resume}} change={noop} onChoose={noop} onProgress={noop} onGuide={noop}
    onClose={noop} onWrite={plan.parts[i].slots.length ? noop : undefined}/></BookResources>));
window.peek = b => flushSync(() => b.click());
window.trial = ({ zone, plan, script }) => flushSync(() => root.render(
  <BookResources query={new URLSearchParams({ id: zone, page: plan.page }).toString()}>
  <LessonGuide key={'trial/'+zone} zone={zone} start={plan.starts[0]} script={script} voice={voice}
    onReview={noop} onProgress={noop} onClose={noop}/></BookResources>));
window.lesson = ({ zone, plan, script }, start, i) => flushSync(() => root.render(
  <BookResources query={new URLSearchParams({ id: zone, page: plan.page }).toString()}>
  <LessonGuide key={zone+'/'+i} zone={zone} start={start} script={script} records={records} voice={voice}
    attempts={new Map()} onReview={noop} onChoose={noop} onProgress={noop} onNext={noop}
    onClose={noop} onWrite={plan.parts[i].slots.length ? noop : undefined}/></BookResources>));
`;
const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  stdin: { contents: jsx, resolveDir: root, loader: 'tsx' }, bundle: true, write: false, outdir: 'layout',
  jsx: 'automatic', minify: true, define: { ...await programDefine(), __COTUTOR_STAGE__: 'true',
    'process.env.NODE_ENV': '"production"', 'process.env.IS_PREACT': '"false"' },
});

async function check() {
  let count = 0, scroll = 0, paper = 0, zoom = 0;
  for (const item of window.items) for (const [i, start] of item.plan.starts.entries()) {
    const { plan, zone, hints } = item, part = plan.parts[i];
    const require = (ok, message) => { if (!ok) throw Error(zone + '/' + (i + 1) + ' ' + message); };
    window.show(item, start, i);
    const main = document.querySelector('.bk-explore-start');
    const body = main.querySelector('.bk-try-body');
    if (item.script.entries[i].stage.views?.trial) await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(zone + '/' + (i + 1) + ' 试做未挂载')), 5000);
      const watch = new MutationObserver(() => {
        if (!main.querySelector('.bk-try-play,.bk-try-dial,.bk-try-divide')) return;
        watch.disconnect();
        clearTimeout(timer);
        resolve();
      });
      watch.observe(main, { childList: true, subtree: true });
    });
    require(main.querySelector('.bk-try-prompt')?.textContent === part.prompt &&
      !main.querySelector('.bk-try-hint,.bk-roll-past,.bk-lesson-answer,.bk-page-action,.bk-explore-speech'), '题面或停点');
    require(!!part.crop === !!main.querySelector('canvas[data-ready]') &&
      !!part.slots.length === !!main.querySelector('.bk-try-write') &&
      !!part.work === !!main.querySelector('.bk-work-open'), '题图、作答或记录入口');
    const measure = () => {
      require(body.clientHeight > 100 && main.scrollWidth <= main.clientWidth + 1 &&
        body.scrollWidth <= body.clientWidth + 1, '题干区域过小或溢出');
      for (const line of main.querySelectorAll('.bk-try-rods')) {
        const cells = [...line.children].map(b => b.getBoundingClientRect());
        require(cells.every((r, i) => i === 0 || r.left >= cells[i - 1].right - .1), '计数器相邻按钮重叠');
      }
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

// 跟学按无声节拍逐步走，保留组件的动作停点、数数顺序和示范。点击使用键盘等效路径，
// 所有动作另测屏幕命中坐标。真实拖动、原件、手写和播放时钟由逐题探针核对。
async function follow() {
  let steps = 0, demos = 0, gestures = 0;
  const issues = {};
  for (const item of window.items) for (const [i, start] of item.plan.starts.entries()) {
    const { zone, script } = item;
    const frames = script.entries[i].frames;
    window.lesson(item, start, i);
    const root = document.getElementById('root');
    for (const [j, frame] of frames.entries()) {
      const id = zone + '/' + (i + 1) + '/' + (j + 1);
      function check(ok, message) {
        if (ok) return;
        const issue = issues[message] ??= { count: 0, examples: [] };
        issue.count++;
        if (issue.count <= 5) issue.examples.push(id);
      }
      const button = root.querySelector(j ? '.bk-page-action' : '.bk-try-guide');
      if (!button) throw Error(id + ' 没有下一步操作');
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error(id + ' 未显示本步讲词')), 4000);
        const watch = new MutationObserver(() => {
          const interactive = frame.demo && script.entries[i].stage.views?.demo;
          if (!root.querySelector(interactive ? '.bk-page-art .bk-trial-tools' : '[data-instrument-art]')) return;
          if (root.querySelector('.bk-explore-speech small')?.textContent !== (j + 1) + ' / ' + frames.length) return;
          if (frame.demo && !root.querySelector('[data-demo=ready]')) return;
          watch.disconnect();
          clearTimeout(timer);
          resolve();
        });
        watch.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
        button.click();
      });
      const main = root.querySelector('.bk-lesson-guide');
      const speech = main.querySelector('.bk-explore-speech > span');
      const board = main.querySelector('.bk-guide-roll'), box = board.getBoundingClientRect();
      check(speech.textContent === frame.speech, '讲词和画面不符');
      check(main.scrollWidth <= main.clientWidth + 1 && board.scrollWidth <= board.clientWidth + 1, '横向溢出');
      check(box.height >= 90, '教具过矮');
      check(speech.scrollWidth <= speech.clientWidth + 1 && speech.getBoundingClientRect().bottom <= innerHeight + 1, '讲词截断');
      for (const el of main.querySelectorAll('.bk-roll-heading button,.bk-roll-heading select,.bk-explore-speech button')) {
        const rect = el.getBoundingClientRect();
        const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        check(rect.left >= -1 && rect.right <= innerWidth + 1 && rect.top >= -1 && rect.bottom <= innerHeight + 1 &&
          el.contains(target), '按钮被遮挡');
      }
      const shape = main.querySelector('.bk-page-art > svg');
      check(shape && shape.getBoundingClientRect().height >= 65, '教具被挤掉');
      const art = main.querySelector('.bk-page-action');
      check(!!frame.demo === !!main.dataset.demo && !!frame.gesture === !!art, '动作和示范顺序');
      if (art) {
        const dot = art.querySelector('.bk-touch-origin'), path = art.querySelector('.bk-touch-route');
        check(!!dot && !!path === (frame.gesture !== 'tap'), '指引缺失');
        if (dot) {
          const point = new DOMPoint(dot.cx.baseVal.value, dot.cy.baseVal.value).matrixTransform(dot.getScreenCTM());
          const hit = (p) => art.contains(document.elementFromPoint(p.x, p.y));
          check(hit(point), '手势起点被挡');
          if (path) {
            const start = document.elementFromPoint(point.x, point.y);
            check(start && getComputedStyle(start).touchAction === 'none', '滑动会被滚动接管');
            const dest = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
            check(hit(dest), '手势终点被挡');
          }
        }
        gestures++;
      } else if (frame.demo) {
        check(j === frames.length - 1, '示范过早');
        for (const el of board.querySelectorAll('.bk-trial-tools button,.bk-lesson-answer')) {
          el.scrollIntoView({ block: 'nearest' });
          const r = el.getBoundingClientRect();
          check(r.x >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
            '验算、教具操作或示范被挡');
          if (el.matches('button')) check(r.width >= 42 && r.height >= 42 &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), '教具按钮点不到');
        }
        demos++;
      }
      steps++;
    }
  }
  return { steps, gestures, demos, issues };
}

const pw = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const browser = await pw[engine].launch(engine === 'chromium'
  ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
try {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await page.route(/^https?:/, route => route.abort());
  await previewLessonTools(page, content.pages, plans);
  await page.route('https://layout.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root" class="bk-board"></div></html>' }));
  await page.goto('https://layout.test/');
  if (values.left) await page.evaluate(() => document.body.classList.add('kt-hand-left'));
  await page.addStyleTag({ path: resolve(root, 'dist/stage/stage.css') });
  // 正式舞台只在课型分片挂载时加这部分样式，独立探针用相同入口打出的 CSS。
  await page.addStyleTag({ content: result.outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.addScriptTag({ content: result.outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.evaluate(items => window.mount(items), items);
  if (values.follow) {
    // 制稿台没有家庭端草稿、答卷和题图。点击跟学后直接展示选题首步，字幕由台上画面负责。
    await page.evaluate(() => window.trial(window.items.find(item => item.zone === '61-1.4') ?? window.items[0]));
    await page.locator('[data-instrument-art]').first().waitFor();
    const direct = await page.evaluate(() => {
      const item = window.items.find(item => item.zone === '61-1.4') ?? window.items[0];
      return document.querySelector('.bk-lesson-guide')?.dataset.phase === item.script.entries[0].frames[0].phase &&
        !document.querySelector('.bk-explore-start, .bk-explore-speech, .bk-try-back');
    });
    assert.ok(direct, '制稿台预览应直接跟学');
  }
  for (const [width, height] of [[1024,768], [768,1024], [390,844], [844,390], [320,568], [568,320]]) {
    await page.setViewportSize({ width, height });
    if (values.follow) {
      const { steps, gestures, demos, issues } = await page.evaluate(follow);
      console.log(engine, width + '×' + height, steps, '步', gestures, '个动作', demos, '次示范', JSON.stringify(issues));
      assert.equal(total, demos);
      assert.equal(steps, gestures + demos);
      assert.equal(steps, items.reduce((n, x) => n + x.script.entries.reduce((m, e) => m + e.frames.length, 0), 0));
      if (Object.keys(issues).length) process.exitCode = 1;
      continue;
    }
    const { count, scroll, paper, zoom } = await page.evaluate(check);
    assert.equal(count, total);
    console.log(engine, width + '×' + height, count, '问通过读题及提示检查，草稿', paper, '问，放大', zoom, '问，题面需滑动', scroll, '问');
  }
} finally { await browser.close(); }
