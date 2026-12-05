#!/usr/bin/env node
/**
 * 孩子端排版与流式的验收(在 pnpm test 里:tests/probe.test.ts 起它,要本机 Chrome,没有就跳过;走真实服务与本地模型替身):
 * 在试用 workspace 核对三种屏幕的首页与课页，再点课页的打字按钮交给老师。用课页中看得见的两行字检查逐句动作与刷新续课。
 *
 * 用法:node scripts/probe-layout.mjs [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const outAt = process.argv.indexOf('--out');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

const tmp = probeDir('cotutor-probe-layout-');
const service = await pageService(tmp, { homePage: true, sandbox: true, transcript: '写两行', audioMs: 1800 });
const { base } = service;
const shots = outAt > 0 ? process.argv[outAt + 1] : join(tmp, 'shots');
mkdirSync(shots, { recursive: true });

const pageFits = 'document.scrollingElement.scrollWidth <= innerWidth';
const stage = "document.querySelector('#stage.on #st-frame')";
const ready = `${stage}?.contentDocument?.querySelector('.bk-board')?.dataset.phase === 'ready'`;

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); return join(shots, name); };
  const device = async (w, h, dsf, mobile) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile }); await sleep(400); };
  const until = async (expr, n = 40) => { for (let i = 0; i < n; i++) { if (await evaluate(expr)) return true; await sleep(250); } return false; };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  const tap = async (selector) => {
    const pos = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  };
  /** 从首页打开看图说话本，停在最后一张白纸。 */
  const look = async (label, w, h, dsf, mobile, file) => {
    await device(w, h, dsf, mobile);
    if (await evaluate("Boolean(document.querySelector('#tutor.on'))")) await tap('#st-x');
    else await send('Page.navigate', { url: `${base}/` });
    await until(`document.querySelectorAll('#deck .pc.front').length > 0`, 60);
    await sleep(600);
    ok(`${label}:首页不横滚`, await evaluate(pageFits));
    await tap('#tabs [data-tutor="chinese-tutor"]');
    await until("document.querySelector('.pc.front')?.dataset.tutor === 'chinese-tutor'");
    await tap('.pc.front .bt-act[data-bid="activity/看图说话"]');
    ok(`${label}:看图说话本末页可以拍照`, await until(`${stage}?.contentDocument?.querySelector('.bk-blank b')?.textContent === '把要说的那幅图拍进来'`));
    const opened = await until(ready);
    ok(`${label}:课页在视口内`, opened && await evaluate(`(() => { const r = ${stage}.getBoundingClientRect();
      return ${pageFits} && r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1; })()`));
    console.log('  ', await shot(file));
  };
  await look('iPad 横屏', 1180, 820, 1, false, 'layout-ipad.png');
  await look('iPad 竖屏', 820, 1180, 1, false, 'layout-portrait.png');
  await look('手机', 390, 844, 2, true, 'layout-phone.png');

  await device(1180, 820, 1, false);
  const words = `(() => { const d = ${stage}?.contentDocument;
    return [...(d?.querySelectorAll('.bk-strip-text') || [])].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < d.documentElement.clientHeight && r.right > 0 && r.left < d.documentElement.clientWidth;
    }).map(el => el.textContent).join(' '); })()`;
  // 孩子交上一幅图以后，老师能在这幅图下的白纸条上写。
  const pic = fileURLToPath(new URL('../grades/grade-2/agents/chinese-tutor/activities/例子图/借伞.jpg', import.meta.url));
  const picker = await evaluate(`(() => { const f = ${stage}, a = f.getBoundingClientRect(), b = f.contentDocument.querySelector('[data-go="album"]').getBoundingClientRect(); return { x: a.x + b.x + b.width / 2, y: a.y + b.y + b.height / 2 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...picker, button: 'left', clickCount: 1 });
  ok('从相册选打开选图框', await until("document.querySelector('body > input[type=file]:not([capture])')"));
  const doc = await send('DOM.getDocument');
  const input = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: 'body > input[type=file]:not([capture])' });
  await send('DOM.setFileInputFiles', { nodeId: input.result.nodeId, files: [pic] });
  await until("document.querySelector('#ps.on #ps-go:not(:disabled)')");
  await tap('#ps-go');
  ok('照片铺到今天这页', await until(`${stage}?.contentDocument?.querySelector('.bk-blank b')?.textContent === '接着拍下一页' && !document.body.classList.contains('pending')`));
  await tap('#cv-type');
  ok('打字按钮打开输入框', await until("document.activeElement?.id === 'typed'"));
  await send('Input.insertText', { text: '写两行' });
  await tap('#go');
  ok('第一句的动作先在课页上写下小熊', await until(`${words} === '小熊。'`, 64));
  ok('下一句再写西瓜，两行各出现一次', await until(`${words} === '小熊。 西瓜。' && !document.body.classList.contains('pending')`, 64));
  await evaluate('window.beforeLessonReload = true');
  await send('Page.reload');
  ok('刷新续课后仍是这两行，各只写了一次', await until(`!window.beforeLessonReload && ${words} === '小熊。 西瓜。'`));
  console.log('  ', await shot('layout-live.png'));

  ok('页面没抛异常', errors.length === 0, errors.join(' | '));
  console.log(bad ? `${bad} 项没过` : '全过');
} finally {
  await service.close(browser);
  console.log(`截图在 ${shots}`);
}
process.exit(bad ? 1 : 0);
