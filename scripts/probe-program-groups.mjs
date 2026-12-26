/**
 * PLAYWRIGHT_CORE=<包目录> node scripts/probe-program-groups.mjs [--browser chromium|webkit]
 * 用独立的两组图形验证舞台播放器。真实 Worker 在断网浏览器里运行，动作只从上一帧开放的入口来。
 * Chromium 使用 CDP 手势并测试取消，WebKit 使用鼠标拖放。只读程序界面，不需要教材、录音或家庭服务。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

// 任何越权输入都会返回无效画面，让探针立即发现。牌的位置和朝向只由存档决定。
function step({ action, state }) {
  if (action === 'reset') state = '';
  else if (action === 'turn' && !state) state = 'front';
  else if (action === 'swap' && state === 'front') state = 'swapped';
  else if (action === 'move' && state === 'front') state = 'moved';
  else if (action === 'move' && state === 'swapped') state = 'placed';
  else if (action === 'back' && state) state = '';
  else if (action !== 'open') return null;
  const moved = state === 'moved' || state === 'placed';
  const buttons = [{ id: 'reset', label: '重摆' }];
  if (state === 'front') buttons.push({ id: 'swap', label: '换牌' });
  const tile = { kind: 'rect', x: 0, y: 0, width: 100, height: 120, fill: '#075985' };
  return {
    state, message: '移动图形', buttons, cue: 'start',
    shapes: [{ kind: 'text', x: 400, y: 55, size: 26, text: '起点', fill: '#075985' }],
    groups: [
      { id: 'slot', x: 620, y: 210, width: 100, height: 120, items: [{ ...tile, fill: '#eeeeee' }] },
      { id: 'tile', x: moved ? 620 : 80, y: moved ? 210 : 60, width: 100, height: 120,
        items: [tile, { kind: 'text', x: 50, y: 60, text: state === 'swapped' || state === 'placed' ? '9' : state ? '7' : '？', size: 36, fill: '#ffffff' }],
        face: state ? 'front' : 'back', label: '翻面', tap: state ? 'back' : 'turn',
        drops: state && !moved ? [{ target: 'slot', action: 'move' }] : undefined },
    ],
  };
}

const { values: { browser: engine } } = parseArgs({ options: { browser: { type: 'string', default: 'chromium' } } });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw Error('需要 PLAYWRIGHT_CORE，浏览器可选 chromium 或 webkit');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const bundle = await build({
  stdin: {
    loader: 'tsx', resolveDir: fileURLToPath(new URL('.', import.meta.url)),
    contents: `
      import { createRoot } from 'react-dom/client';
      import { ProgramPlayer } from '../src/ui/stage/book-program-player.tsx';
      const log = window.probe = { events: [], saves: [], failed: false };
      const inspect = {
        ready(act) { log.act = act; },
        frame(input, frame) {
          log.events.push(input.action);
          frame.groups[1].tap = 'fake'; // 回放工具即使改了副本也不能改变下一次点击。
        },
      };
      const bundle = { source: ${JSON.stringify(step.toString())}, clips: [{ id: 'start', text: '试一试' }] };
      createRoot(document.getElementById('root')).render(<ProgramPlayer bundle={bundle} inspect={inspect}
        saved="" save={state => log.saves.push(state)} fallback={() => log.failed = true} />);
    `,
  },
  bundle: true, jsx: 'automatic', write: false, minify: true, outdir: 'probe', target: ['es2020', 'safari15'],
  define: { ...await programDefine(), __COTUTOR_STAGE__: 'true', 'process.env.NODE_ENV': '"production"' },
});
const source = ext => bundle.outputFiles.find(f => f.path.endsWith(ext)).text;
const browser = await playwright[engine].launch(engine === 'chromium'
  ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : { executablePath: process.env.WEBKIT_BIN });
try {
  // WebKit 的 offline 还会阻断本机 Worker，两端均路由拦截 HTTP 并核对请求记录。
  const page = await browser.newPage({
    viewport: { width: 1060, height: 780 }, offline: engine === 'chromium', hasTouch: true, isMobile: true, serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
  await page.route(/^https?:/, route => route.abort('internetdisconnected'));
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><div id="root" style="height:90vh;display:flex"></div>');
  await page.addStyleTag({ content: source('.css') });
  await page.addScriptTag({ content: source('.js') });
  const tile = page.locator('svg g[data-group="tile"]');
  const done = state => page.locator('.bk-program[aria-busy="false"][data-state="' + state + '"]').waitFor().catch(async e => {
    console.error(engine, errors, await page.evaluate(() => ({
      events: window.probe?.events, saves: window.probe?.saves, failed: window.probe?.failed,
    })));
    throw e;
  });
  const act = (...ids) => page.evaluate(actions => actions.forEach(id => window.probe.act(id)), ids);
  const point = (x, y) => page.locator('.bk-program svg').evaluate((svg, p) => {
    const at = new DOMPoint(...p).matrixTransform(svg.getScreenCTM());
    return { x: at.x, y: at.y };
  }, [x, y]);
  const touch = engine === 'chromium' && await page.context().newCDPSession(page);
  async function drag(to, finish = 'release') {
    const start = await point(130, 120);
    if (touch) {
      for (let i = 0; i <= 6; i++) await touch.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart', touchPoints: [{
          x: start.x + (to.x - start.x) * i / 6, y: start.y + (to.y - start.y) * i / 6,
        }],
      });
      await touch.send('Input.dispatchTouchEvent', { type: finish === 'cancel' ? 'touchCancel' : 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      await page.mouse.up();
    }
  }
  await done('');
  assert.equal(await tile.getAttribute('aria-label'), '翻面');
  await act('open', 'listen', 'fake', 'move', 'back');
  // 逐帧读可见图元，在翻面的中途它应先变窄，再回到正常宽度。
  const trace = () => tile.evaluateHandle(group => {
    const seen = [], before = window.probe.events.length;
    const sample = () => {
      const box = group.querySelector('rect[fill="#075985"]')?.getBoundingClientRect();
      if (box) seen.push({ x: box.x + box.width / 2, width: box.width });
      if (window.probe.events.length === before) requestAnimationFrame(sample);
    };
    sample();
    return seen;
  });
  const flip = await trace();
  await tile.tap();
  // 先保存再翻面。趁舞台还在动，用预览回放尝试再次触发。
  await page.waitForFunction(() => window.probe.saves.length > 0);
  assert.equal(await page.locator('.bk-program').getAttribute('aria-busy'), 'true');
  await act('turn', 'reset', 'move', 'back');
  await done('front');
  const seen = await flip.jsonValue();
  assert.ok(seen[0].width > 0 && seen.some(b => b.width < seen[0].width * .8), '翻面缺少过渡');
  assert.equal(await tile.textContent(), '7');
  await tile.press('Enter');
  await done('');
  await tile.press('Space');
  await done('front');
  await page.setViewportSize({ width: 390, height: 844 });
  const target = await point(670, 270);
  // 手还没松，预览已换牌。新牌也开放 move，旧牌的松手不能触发它。
  const start = await point(130, 120);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await act('swap');
  await done('swapped');
  await page.mouse.up();
  await drag(await point(420, 260));
  if (touch) await drag(target, 'cancel');
  await done('swapped');
  await drag(target);
  await done('placed');
  assert.equal(await tile.textContent(), '9');
  const box = await tile.boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - target.x) < 2 && Math.abs(box.y + box.height / 2 - target.y) < 2);
  await act('turn', 'move');
  const slide = await trace();
  await tile.tap();
  await done('');
  assert.ok((await slide.jsonValue()).some(b => b.x > start.x + 10 && b.x < target.x - 10), '移动缺少过渡');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await act('turn');
  await done('front');
  await act('move');
  await done('moved');
  const log = await page.evaluate(() => {
    const { events, saves, failed } = window.probe;
    return { events, saves, failed };
  });
  assert.deepEqual(log.events, ['open', 'turn', 'back', 'turn', 'swap', 'move', 'back', 'turn', 'move']);
  assert.deepEqual(log.saves, ['front', '', 'front', 'swapped', 'placed', '', 'front', 'moved']);
  assert.equal(log.failed, false);
  assert.equal(await page.locator('.bk-program svg').getByText('起点').count(), 1);
  assert.deepEqual(errors, []);
  console.log(engine, '按帧授权、翻面、键盘、缩放拖放、回放和离线运行通过');
} finally { await browser.close(); }
