#!/usr/bin/env node
/**
 * 同一份讲解在横竖屏逐步核对小手和操作区，再从箭头中段起手验证拖动与回看。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-gestures.mjs [--browser chromium|webkit] [--sample]
 * 默认逐起点测触摸区域。--sample 每个跟学程序取一个起点，实测棋图、连线、跳格、转向和移尺，
 * 两个模式都实测下方整组回看和转屏。
 * Chromium 使用 CDP 触摸，WebKit 用鼠标拖动。脚本在内存打包原组件，不启动服务或读取家庭数据。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { activities as sourcePlans, guides } from '../tests/_book-current.ts';
import { kidActivity } from '../src/runtime/journal/book-kid-summary.ts';
import { toolReader } from '../../cotutor-textbook-guides/tools/guide-audio/instruments.mjs';
import { programDefine } from './book-program-build.mjs';

const { values: { browser: engine, sample } } = parseArgs({ options: {
  browser: { type: 'string', default: 'chromium' }, sample: { type: 'boolean', default: false },
} });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw Error('需要 PLAYWRIGHT_CORE，浏览器可选 chromium 或 webkit');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const activities = Object.fromEntries(Object.entries(sourcePlans).map(([id, plan]) => [id, kidActivity(plan)]));
const read = toolReader(), scripts = {};
for (const guide of Object.values(guides)) for (const { stage } of guide.entries) {
  for (const id of [stage?.instrument?.id, ...Object.values(stage?.views ?? {})]) {
    if (!id || scripts[id]) continue;
    const data = read(id);
    scripts[id] = { source: data.toString('utf8'), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  }
}
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./_book-gesture-page.mjs', import.meta.url))],
  define: { ...await programDefine(), __BOOK_TEST_DATA__: JSON.stringify({ activities, guides, scripts, sample }) },
  bundle: true, jsx: 'automatic', minify: true, write: false, outdir: 'probe',
});
const source = ext => bundle.outputFiles.find(f => f.path.endsWith(ext)).text;
const browser = await playwright[engine].launch(engine === 'chromium'
  ? { executablePath: process.env.CHROME_BIN, args: ['--use-mock-keychain'] } : {});
try {
  const landscape = { width: 1133, height: 712 }, portrait = { width: 768, height: 1024 };
  const failures = [];
  const url = 'http://127.0.0.1/';
  // 每批使用独立文档，避免整册上千个挂载过的 Worker 与滚动监听器积在同一页面里。
  async function open(viewport) {
    const tab = await browser.newPage({ viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    tab.setDefaultTimeout(5000);
    tab.on('pageerror', error => { failures.push(error.message); console.error(error.message); });
    // 和家庭服务一样在安全上下文中核对脚本摘要，所有响应都留在浏览器内。
    await tab.route(/^https?:/, r => r.request().url() === url ? r.fulfill({ contentType: 'text/html',
      body: '<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}</style><div id="book"></div>' }) : r.abort());
    await tab.goto(url);
    await tab.addStyleTag({ content: source('.css') });
    await tab.addScriptTag({ content: source('.js') });
    return tab;
  }
  const page = await open(landscape);
  const batches = await page.evaluate(() => window.probe.batches());
  // 检查浏览器实际接受的金色弧长，只有做完整张表才绕满一圈。
  for (const [id, total] of [['76-1.3', 3], ['88-1', 70], ['94-2', 158]]) {
    const medal = n => page.evaluate(([id, n]) => window.probe.medal(id, n), [id, n]);
    assert.equal(await medal(0), null);
    for (const n of [1, Math.floor(total / 2), total]) {
      assert.deepEqual(await medal(n), { earned: n === total, fraction: n / total }, id + ' 完成 ' + n + ' 空');
    }
  }
  const touch = engine === 'chromium' && await page.context().newCDPSession(page);
  const roll = page.locator('.bk-guide-roll');
  async function drag(from, to, finish = 'release') {
    if (!touch) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      return page.mouse.up();
    }
    for (let i = 0; i <= 6; i++) await touch.send('Input.dispatchTouchEvent', {
      type: i ? 'touchMove' : 'touchStart', touchPoints: [{
        x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6,
      }],
    });
    // 回看时停稳再抬手。快速甩动到边界后，即使纸面不再移位，惯性仍会接管下一笔。
    if (finish === 'hold') await page.waitForTimeout(180);
    await touch.send('Input.dispatchTouchEvent', { type: finish === 'cancel' ? 'touchCancel' : 'touchEnd', touchPoints: [] });
  }
  // 棋图添列、添行，荷叶斜连，口诀和跳格的弧线。等分的纵横两笔、末张算式卡、
  // 分书、交换数位和换球也从动画中途接手，检查教具是否能留住这次滑动。
  const moves = [
    ['80-1.5', 6, 0], ['80-1.5', 6, 1], ['85-1', 4, 1], ['75-1', 4, 1], ['84-3', 4, 0],
    ['89-4', 5, 0], ['89-4', 5, 3], ['89-5', 26, 0], ['90-1', 0, 0], ['90-4', 3, 0], ['90-5', 7, 1],
    ['91-1', 11, 1], ['91-2', 10, 0], ['92-1', 0, 1], ['92-2', 14, 0],
    ['93-1', 7, 0], ['93-2', 7, 1], ['93-2', 9, 1], ['94-1', 11, 1],
    ['94-2', 17, 1], ['94-2', 31, 1], ['94-2', 35, 0],
    ['95-1', 0, 1], ['95-1', 8, 1], ['95-1', 14, 1], ['95-1', 20, 1], ['95-2', 0, 1], ['95-2', 6, 0],
    ['96-1', 2, 1], ['96-1', 4, 1], ['96-2', 0, 0], ['96-2', 18, 0],
    ['97-1', 28, 1], ['97-2', 0, 1], ['97-2', 12, 1], ['97-3', 10, 3], ['97-4', 4, 0],
    ['97-5', 0, 1], ['97-5', 2, 2], ['97-6', 4, 0], ['97-6', 8, 0],
    ['98-1', 4, 0], ['98-1', 6, 1], ['98-1', 8, 1], ['98-2', 17, 0], ['98-2', 23, 0], ['98-2', 29, 0],
    ['98-3', 5, 1], ['98-3', 10, 1],
    // 挪一块糖、上下两排圈杯子、第二轮发橘子，以及正反向连线和补运算符。
    ['31-1', 9, 1], ['32-3', 6, 1], ['33-1', 7, 0],
    ['47-2', 0, 0], ['47-2', 6, 0], ['47-4', 4, 1], ['48-3', 10, 0],
    // 同一组圆转着数，算式找家，挪三角形，描乘号，数轴跳格，交换乘数，填表。
    ['13-1', 7, 0], ['13-1', 7, 1], ['14-1.1', 4, 0], ['14-1.1', 10, 0],
    ['15-1.2', 3, 1], ['15-2', 0, 1], ['19-1.1', 2, 0], ['19-1.2', 3, 1],
    ['20-1.2', 0, 0], ['24-1.1', 78, 1], ['24-1.2', 6, 1], ['28-1.2', 44, 0], ['29-1.2', 0, 1],
    // 按颜色画圈、涂满六个位置、纽扣二次分类和试配、圈车、图表比较及挑出立体图形。
    ['1-2', 14, 1], ['2-2.1', 2, 0], ['2-2.2', 13, 2], ['5-1', 6, 3], ['6-1', 8, 1],
    ['7-1.1', 2, 0], ['7-1.3', 15, 0], ['8-1.2', 8, 1], ['9-1.2', 6, 1],
    // 转身和转方向牌，面前与手边，两条导览路线，对齐地图和读图上的箭头。
    ['49-1', 5, 0], ['49-1', 8, 0], ['50-1', 4, 1], ['50-2', 4, 0], ['50-3', 4, 0],
    ['51-1', 6, 0], ['51-1', 8, 0], ['51-1', 14, 4], ['51-2', 4, 0],
    ['52-1', 9, 1], ['52-2', 6, 1], ['53-1', 8, 1], ['53-2', 6, 1], ['54-1', 7, 0], ['54-1', 12, 1],
    // 接着量、平移与转尺，非零起点，造船连点、移尺仿画，直路与折线、共用边及缺刻度的尺。
    ['55-1', 8, 1], ['56-1', 4, 0], ['57-3', 2, 1], ['57-3', 7, 1], ['57-5', 6, 1],
    ['58-1', 6, 0], ['59-4', 4, 2], ['60-3', 4, 1], ['61-1', 10, 0], ['61-1', 12, 0],
    ['62-3', 0, 2], ['62-4', 3, 1], ['62-5', 9, 4], ['63-1', 9, 0], ['64-4', 4, 0],
    ['64-4', 12, 1], ['65-2', 6, 0], ['66-3', 6, 3], ['67-1', 4, 5], ['67-5', 4, 1],
    // 从地面量身高，接着量第二拃，区别脚长与一步，沿弯路走，数头长，比较古文的跬和步。
    ['68-1', 2, 0], ['68-2', 14, 0], ['69-1', 0, 1], ['69-2', 2, 0], ['69-2', 6, 0],
    ['69-2', 14, 0], ['70-1', 4, 1], ['70-2', 2, 2], ['70-2', 6, 1], ['71-1', 8, 2],
    ['71-2', 10, 0], ['71-2', 12, 0], ['72-1', 6, 1],
  ];
  const show = move => page.evaluate(m => window.probe.show(m), move);
  const paused = page.locator('.bk-page-guide[data-paused=true] .bk-guide-roll[data-review]');
  let column;
  for (const size of [landscape, portrait]) {
    await page.setViewportSize(size);
    const totals = { zones: 0, starts: 0, slides: 0, taps: 0 };
    for (const batch of batches) {
      const check = await open(size);
      try {
        const result = await check.evaluate(n => window.probe.inspect(n), batch);
        for (const k of Object.keys(totals)) totals[k] += result[k];
        console.log(engine, size.width, '第' + batch + '批', result.starts, '个起点，漏接', result.errors.length);
        assert.deepEqual(result.errors.slice(0, 15), []);
      } finally { await check.close(); }
    }
    assert.ok(totals.starts > 0);
    console.log(engine, size.width, totals);
    await page.bringToFront();
    const trials = sample ? [...moves.slice(0, 5), ['54-1', 12, 0], ['60-1', 6, 1]] : moves;
    for (const move of trials) {
      const { from, to } = await show(move);
      const before = await roll.evaluate(el => el.scrollTop);
      if (move === moves[0]) {
        if (size === landscape) column = { from, to };
        await page.touchscreen.tap(from.x, from.y);
        await page.locator('.bk-page-guide[data-step="0"] .bk-touch-cue').waitFor();
        await drag(from, { x: from.x, y: from.y - 50 });
        if (touch) await drag(from, to, 'cancel');
        await page.locator('.bk-page-guide[data-step="0"] .bk-touch-cue').waitFor();
      }
      await drag(from, to);
      await page.locator('.bk-page-guide[data-step="' + (move[2] + 1) + '"]').waitFor();
      assert.equal(await roll.evaluate(el => el.scrollTop), before, move + ' 动手时不能翻页');
    }
    // 荷叶到莲花是斜线。取起点的高度、终点的横坐标，在同一幅图的另一边翻页。
    const { from: mid, to } = await show(moves[2]);
    const off = { x: to.x, y: 2 * mid.y - to.y };
    assert.ok(await page.evaluate(p => {
      const hit = document.elementFromPoint(p.x, p.y);
      return !!hit.closest('.bk-page-action') && getComputedStyle(hit).touchAction === 'pan-y';
    }, off), '斜线两侧仍应交给纸面');
    if (touch) {
      await drag(off, { x: off.x, y: off.y + 145 }, 'hold');
      await paused.waitFor();
      assert.equal(await page.locator('.bk-roll-origin, .bk-touch-cue').count(), 0);
    }
  }

  // 旧页仍能翻回，回看时转屏不跳步，滚回当前题仍能接着拖。
  await show(moves[0]);
  const box = await roll.boundingBox();
  const from = { x: box.x + box.width / 2, y: box.y + box.height * .2 };
  if (touch) await drag(from, { x: from.x, y: from.y + 250 }, 'hold');
  else await roll.evaluate(el => { el.scrollTop = 0; });
  async function rotateWhileReading(size) {
    const start = await paused.getAttribute('data-review');
    await page.setViewportSize(size);
    await page.waitForFunction(w => innerWidth === w, size.width);
    // 等 ResizeObserver 重新定位板书，转屏期间也要保持暂停。
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await roll.getAttribute('data-review'), start, '转屏后应停在原来的板书');
    await paused.waitFor();
  }
  await rotateWhileReading(landscape);
  // 紧邻当前题的最后一张旧板书，转屏后最容易落进自动续讲的范围。
  await roll.evaluate(el => { el.scrollTop = el.scrollHeight - el.clientHeight - 80; });
  await page.waitForFunction(() => document.querySelector('.bk-roll-past[data-reading]') ===
    [...document.querySelectorAll('.bk-roll-past')].at(-1));
  await rotateWhileReading(portrait);
  await rotateWhileReading(landscape);
  await roll.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.locator('.bk-page-guide[data-step="0"][data-paused=false] .bk-touch-cue').waitFor();
  await drag(column.from, column.to);
  await page.locator('.bk-page-guide[data-step="1"]').waitFor();
  // 手机上的短箭头，从中点到终点还不到十像素。点按、反向和取消都不能算完成。
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForFunction(w => innerWidth === w, width);
    // 跳到最右端的 18 后，沿虚线竖拖。等旧板书滚到位，检查滚动条有没有挡住指引。
    const end = await show(['84-3', 28, 1]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await drag(end.from, end.to);
    await page.locator('.bk-page-guide[data-step="2"] .bk-touch-cue').waitFor();
    for (const move of [['42-1', 0, 1], ['42-1', 2, 0], ['98-1', 2, 0]]) {
      const { from, to } = await show(move);
      await page.touchscreen.tap(from.x, from.y);
      await drag(from, { x: 2 * from.x - to.x, y: 2 * from.y - to.y });
      if (touch) await drag(from, to, 'cancel');
      await page.locator('.bk-page-guide[data-step="' + move[2] + '"] .bk-touch-cue').waitFor();
      await drag(from, to);
      await page.locator('.bk-page-guide[data-step="' + (move[2] + 1) + '"]').waitFor();
    }
  }
  // 原图使用随书手势和命中区。真实拖动、转动三图并听完累计，琴键末步还要检查左右手留白。
  await page.setViewportSize(landscape);
  const pages = ['76-1.1', '76-1.4', '76-1.5', '76-1.3', '76-1.2']
    .flatMap(zone => guides[zone].entries.map((_, index) => [zone, index]));
  for (const item of [['76-1.1', 0, true], ...pages]) {
    const [zone, index] = item;
    const { actions, next } = await page.evaluate(item => window.probe.original(item), item);
    const button = page.getByRole('button', { name: '下一步' });
    for (const action of actions) {
      assert.equal(await button.count(), 0, '组内还要动手时不能换组');
      const [from, to] = await page.locator(action + ' .bk-touch-cue').evaluate(group => {
        const route = group.querySelector('.bk-touch-route'), dot = group.querySelector('.bk-touch-origin');
        const at = t => {
          const p = route ? route.getPointAtLength(t * route.getTotalLength()) : new DOMPoint(dot.cx.baseVal.value, dot.cy.baseVal.value);
          const { x, y } = p.matrixTransform((route ?? dot).getScreenCTM());
          const hit = document.elementFromPoint(x, y);
          if (!hit?.closest('.bk-roll-origin,.bk-grid-area')) throw Error('原图手势不在命中区');
          return { x, y };
        };
        return [at(.5), route && at(1)];
      });
      if (to) await drag(from, to);
      else await page.touchscreen.tap(from.x, from.y);
    }
    if (zone === '76-1.3') await page.locator('.bk-square-blank:enabled').tap();
    await page.locator('.bk-page-guide[data-ready=true]').waitFor();
    assert.equal(await page.locator('.bk-guide-roll[data-finished]').count(), Number(next === undefined));
    assert.equal(await button.count(), Number(next !== undefined));
    assert.deepEqual(await page.evaluate(() => window.probe.turns), []);
    if (next === undefined) continue;
    if (zone === '76-1.3' && index === 0) {
      for (const size of [{ width: 375, height: 812 }, { width: 812, height: 375 }, landscape]) {
        await page.setViewportSize(size);
        for (const left of [true, false]) {
          await page.evaluate(left => document.getElementById('book').classList.toggle('kt-hand-left', left), left);
          assert.ok(await button.evaluate((b, left) => {
            const r = b.getBoundingClientRect();
            const roll = document.querySelector('.bk-guide-roll').getBoundingClientRect();
            const exit = document.querySelector('.bk-page-close').getBoundingClientRect();
            return r.top > exit.bottom && r.width >= 44 && r.height >= 44 &&
              (left ? r.left >= roll.right : r.right <= roll.left) &&
              document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b;
          }, left), size.width + ' 宽的换组按钮不挡图、收起或滚动区域');
        }
      }
    }
    await button.tap();
    assert.deepEqual(await page.evaluate(() => window.probe.turns), [next], zone + ' 点一次只进一组');
  }
  console.log(engine, '原图点阵、添减整组、数列、三幅方格和琴键通过');
  // 琴键示范沿用全宽纸，两侧都要给头像和对白留下位置。
  for (const size of [{ width: 1024, height: 768 }, portrait, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.waitForFunction(w => innerWidth === w, size.width);
    for (const left of [false, true]) {
      const clear = await page.evaluate(left => {
        document.getElementById('book').classList.toggle('kt-hand-left', left);
        const lines = [...document.querySelectorAll('.bk-piano-work path')];
        return lines.length > 0 && lines.every(path => {
          const r = path.getBoundingClientRect();
          const nearBubble = r.bottom > innerHeight / 2 - 124 && r.top < innerHeight / 2 - 44;
          const edge = nearBubble ? 116 : 88;
          return left ? r.right < innerWidth - edge : r.left > edge;
        });
      }, left);
      assert.ok(clear, size.width + ' 宽的琴键示范应让出' + (left ? '右' : '左') + '侧老师签');
    }
  }
  assert.deepEqual(failures, []);
  console.log(engine, '中途起手、反向、回看与转屏通过');
} finally {
  await browser.close();
}
