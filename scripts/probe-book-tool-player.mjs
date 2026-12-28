#!/usr/bin/env node
/**
 * 只用合成帧和内存响应运行与家庭相同的 QuickJS、跟学插值和答卷滑杆。无需家庭服务、课本或会员密钥。
 * PLAYWRIGHT_CORE=<模块目录> node scripts/probe-book-tool-player.mjs [--browser chromium|webkit]
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';

const { values: { browser: engine } } = parseArgs({ options: { browser: { type: 'string', default: 'chromium' } } });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw Error('需要 PLAYWRIGHT_CORE 和支持的浏览器');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const source = `({mode, params, state, event, seed}) => {
  if (typeof Date !== 'undefined' || typeof Math.random !== 'undefined' || seed !== 17 || params.length !== 42) throw Error();
  const guide = mode === 'guide', x = event.type === 'commit' ? event.value : event.type === 'tap' ? 0 : state.x || 0;
  return {
    state: {x},
    shapes: [
      {kind:'path', d:'M0 200H800', stroke:'#204860'},
      {kind:'group', transform:[{kind:'translate',x:20,y:30},
          {kind:'rotate',cx:100,cy:100,angle:{input:guide?'fraction':'move',from:-30,to:30}}],
        shapes:[{kind:'line',from:[100,100],to:[100,58],stroke:'#234567',width:8},
          {kind:'circle',cx:100,cy:58,r:5,fill:'#cc3300'}]},
      {kind:'text',x:400,y:140,text:guide?event.beat+'/'+event.step:'x='+x}
    ],
    controls: guide ? [] : [{kind:'slider',min:-1,max:1,step:.01,value:x,id:'move',label:'移动'},
      {kind:'button',label:'回正',id:'reset'}]
  };
}`;
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import { createRoot } from 'react-dom/client';
    import { BookResources } from './src/ui/stage/book-resources.tsx';
    import { InstrumentHost } from './src/ui/stage/book-instrument.tsx';
    const root = createRoot(document.getElementById('app'));
    const spec = { api:1,id:'synthetic',slot:'main',modes:['guide','paper'],params:{length:42},stateVersion:1 };
    window.events = [];
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data) { events.push(data.input.event.type); return send.call(this,data); };
    window.openTool = (mode, start = 3, fraction = 0, step = 2) => {
      const tool = <InstrumentHost spec={spec} mode={mode} start={start} fraction={fraction} step={step} beat={step+1}/>;
      root.render(<BookResources query="b=sample&generation=rev&page=7&id=exercise">
        {mode === 'guide' ? <svg viewBox="0 0 800 340">{tool}</svg> : mode ? tool : null}
      </BookResources>);
    };
  ` },
  define: await programDefine(), jsx: 'automatic', bundle: true, minify: true, write: false,
});
const executablePath = engine === 'chromium' ? process.env.CHROME_BIN : process.env.WEBKIT_BIN;
const browser = await playwright[engine].launch({ executablePath, args: engine === 'chromium' ? ['--use-mock-keychain'] : [] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 740 } });
  const calls = [], failures = [], reports = [];
  let sent = 0;
  page.on('pageerror', e => failures.push(e.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), q = url.searchParams;
    if (url.protocol === 'blob:') return route.continue(); // WebKit 也拦截本机 Worker。
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<div id="app"></div>' });
    if (url.pathname === '/api/kid/textbook/program-failure') {
      reports.push(route.request().postDataJSON());
      return route.fulfill({ json: {} });
    }
    if (url.pathname !== '/api/kid/textbook/tool') return route.abort();
    calls.push(Object.fromEntries(q));
    const n = Number(q.get('start'));
    if (n === 7) return route.fulfill({ status: 403 });
    const code = n === 8 ? '()=>({state:{},shapes:[{kind:"html"}]})' : n === 9 ? '()=>{for(;;){}}' : source;
    const sha256 = createHash('sha256').update(code).digest('hex');
    const json = { sha256, bytes: Buffer.byteLength(code), programTicket: 'ticket-' + n };
    if (sha256 !== q.get('known')) { sent++; json.source = code; }
    return route.fulfill({ json });
  });
  await page.goto('https://tools.test/');
  await page.addScriptTag({ content: outputFiles[0].text });
  const open = (...args) => page.evaluate(args => window.openTool(...args), args);
  const angle = value => page.waitForFunction(v =>
    document.querySelector('[data-instrument-art] g')?.getAttribute('transform') === 'translate(20 30) rotate(' + v + ' 100 100)', value);
  const art = page.locator('[data-instrument-art]');
  const events = () => page.evaluate(() => window.events);
  assert.equal(calls.length, 0);
  await open('guide');
  await angle(-30);
  await open('guide', 3, .75);
  await angle(15);
  await open('guide', 3, .25);
  await angle(-15);
  assert.deepEqual(await events(), ['show']);
  await open('guide', 3, 0, 4);
  await page.getByText('5/4').waitFor();
  await open('paper', 6);
  await angle(0);
  const slider = page.getByRole('slider', { name: '移动' });
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2, { steps: 6 });
  await page.waitForFunction(() => Number(document.querySelector('input').value) > .4);
  assert.deepEqual(await events(), ['show', 'show', 'open']);
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('text').textContent !== 'x=0');
  await page.getByRole('button', { name: '回正' }).click();
  await angle(0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2, { steps: 4 });
  await page.waitForFunction(() => Number(document.querySelector('input').value) < -.4);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await angle(0);
  await page.mouse.up();
  assert.deepEqual(await events(), ['show', 'show', 'open', 'commit', 'tap']);
  await slider.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('text').textContent !== 'x=0');
  assert.deepEqual(await events(), ['show', 'show', 'open', 'commit', 'tap', 'commit']);
  assert.equal(sent, 1);
  assert.deepEqual(calls.map(x => [x.slot, x.mode, x.start, !!x.known]), [['main', 'guide', '3', false], ['main', 'paper', '6', true]]);
  await open('paper', 7);
  await page.locator('[data-paper-nav]').waitFor({ state: 'detached' });
  assert.equal(await art.count(), 0);
  await Promise.all([page.waitForRequest('**/program-failure'), open('paper', 8)]);
  await open('paper', 9);
  await page.waitForFunction(() => events.length === 8 && !document.querySelector('[data-paper-nav]'));
  await open('paper', 6);
  await angle(0);
  await open(null);
  await art.waitFor({ state: 'detached' });
  assert.deepEqual(reports, [{ ticket: 'ticket-8' }]);
  assert.deepEqual(failures, []);
  console.log(engine, '逐问教具跟学、回拖、试做、复用、撤权、非法帧和超时通过');
} finally {
  await browser.close();
}
