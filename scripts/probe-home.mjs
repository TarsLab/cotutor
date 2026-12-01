#!/usr/bin/env node
/** 首页页签本的验收。走临时 workspace 的真实服务，用原生点击和横滚验三档尺寸、转屏、册的续页和进门。--out 指定截图目录。 */
import { typeOnLesson } from './_kid-controls.mjs';
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const outAt = process.argv.indexOf('--out');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

const tmp = probeDir('cotutor-probe-home-');
const service = await pageService(tmp, { homePage: true, sandbox: true, transcript: 'Hello!' });
const { base } = service;
const shots = outAt > 0 ? process.argv[outAt + 1] : join(tmp, 'shots');
mkdirSync(shots, { recursive: true });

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
  const tap = async (selector) => {
    const pos = await evaluate(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  };
  const pick = async (name) => {
    await tap('#tabs [data-tutor="' + name + '"]');
    ok('页签滚到' + name, await until(`document.querySelector('#tabs [aria-current="page"]')?.dataset.tutor === ${JSON.stringify(name)}`));
    await sleep(500);
  };
  for (const [file, w, h, who, bookW, smallW, lecW, peek] of [
    ['ipad-landscape', 1180, 820, 'chinese-tutor', 232, 128, 210, 32],
    ['ipad-portrait', 820, 1180, 'math-tutor', 196, 128, 200, 44],
    ['phone', 390, 844, 'english-tutor', 136, 88, 140, 28],
  ]) {
    await device(w, h, w === 390 ? 2 : 1, w === 390);
    await send('Page.navigate', { url: base });
    await until(`document.querySelector('#deck .pc.front .bt')`);
    await sleep(300);
    const metrics = await evaluate(`(() => {
      const pages = document.querySelector('#pages'), sheets = [...pages.querySelectorAll('.pc')];
      const bounds = (s) => document.querySelector(s)?.getBoundingClientRect();
      const tabs = document.querySelector('#tabs').getBoundingClientRect();
      return { snap: getComputedStyle(pages).scrollSnapType, native: getComputedStyle(pages).overflowX,
        page: getComputedStyle(sheets[0]).overflowY, peek: innerWidth - sheets[1].getBoundingClientRect().left,
        active: document.querySelector('#tabs [aria-current="page"]')?.dataset.tutor, tabBottom: tabs.bottom, top: sheets[0].getBoundingClientRect().top,
        book: bounds('.bt-cover')?.width, small: bounds('.small-row > .bt')?.width, lecture: bounds('.bt-lecture')?.width,
        lectureRatio: (bounds('.bt-lecture .lp')?.height || 0) / (bounds('.bt-lecture .lp')?.width || 1),
        flaps: sheets.map((el) => Boolean(el.querySelector('.open-book .cv'))),
        labelGap: Math.min(...[...pages.querySelectorAll('.open-book')].map((book) =>
          book.nextElementSibling.getBoundingClientRect().top - book.querySelector('.cv').getBoundingClientRect().bottom)),
        numbered: sheets.every((el) => [...el.querySelectorAll('.tls .btx')].every((label, i) => getComputedStyle(label, '::before').content === '"' + (i + 1) + '"')),
        ordered: sheets.every((el) => { const rows = [...el.querySelectorAll('.tls')]; return rows.every((r, i) => !i || +rows[i - 1].dataset.row < +r.dataset.row); }),
        bodyW: document.scrollingElement.scrollWidth, bodyH: document.scrollingElement.scrollHeight,
        titleTop: bounds('#ttl')?.top, sheetBottom: sheets[0].getBoundingClientRect().bottom };
    })()`);
    const close = (a, b) => Math.abs(a - b) <= 1;
    ok(file + ' 原生横翻和页内竖滚', metrics.snap === 'x mandatory' && metrics.native === 'auto' && metrics.page === 'auto' && close(metrics.peek, peek), JSON.stringify(metrics));
    ok(file + ' 页签贴着纸的上沿，名牌在纸下', metrics.active === 'chinese-tutor' && Math.abs(metrics.tabBottom - metrics.top) <= 5 && metrics.titleTop > metrics.sheetBottom);
    ok(file + ' 册、小卡、小课堂尺寸', close(metrics.book, bookW) && close(metrics.small, smallW) && close(metrics.lecture, lecW) && Math.abs(metrics.lectureRatio - .62) < .02);
    ok(file + ' 半开的封面让出下面的标题', metrics.labelGap >= 1, String(metrics.labelGap));
    ok(file + ' 半开的封面与页内次序', metrics.flaps.every(Boolean) && metrics.ordered && metrics.numbered);
    ok(file + ' 屏幕自身没有溢出', metrics.bodyW === w && metrics.bodyH <= h + 1);
    if (who !== 'chinese-tutor') await pick(who);
    await evaluate(`Promise.all([...document.querySelectorAll('.pc.front img, #tabs img')].map((img) => img.decode().catch(() => {})))`);
    console.log('  ', await shot(file + '.png'));
  }
  // 在同一页面来回转屏，第一趟在点远处页签的横滚尚未结束时转。
  await device(744, 1047, 2, true);
  await pick('chinese-tutor');
  await tap('#tabs [data-tutor="english-tutor"]');
  const miniLayout = () => evaluate(`(() => {
    const rect = (s) => document.querySelector(s).getBoundingClientRect();
    const pages = document.querySelector('#pages'), front = rect('#pages .pc.front');
    const desk = rect('#home'), title = rect('#ttl'), tab = rect('#tabs .front'), tabs = rect('#tabs');
    return { teacher: document.querySelector('#tabs .front').dataset.tutor,
      deskLeft: desk.left, deskRight: desk.right, titleCenter: (title.left + title.right) / 2,
      inset: parseFloat(getComputedStyle(pages).paddingLeft), sheetLeft: front.left,
      tabVisible: tab.left >= tabs.left - 1 && tab.right <= tabs.right + 1 };
  })()`);
  const onDesk = (m, w) => Math.abs(m.deskLeft) <= 1 && Math.abs(m.deskRight - w) <= 1 && Math.abs(m.titleCenter - w / 2) <= 1;
  for (const [w, h] of [[1133, 658], [744, 1047], [1133, 658], [744, 1047]]) {
    await device(w, h, 2, true);
    const m = await miniLayout();
    ok('iPad mini 转到 ' + w + '，页签和书页仍对准刚选的英语', m.teacher === 'english-tutor' && m.tabVisible && Math.abs(m.sheetLeft - m.inset) <= 1 && onDesk(m, w), JSON.stringify(m));
  }
  // WebKit 换过页宽以后，还可能回送上一次的停靠位置。
  await evaluate("document.querySelector('#pages').scrollTo({ left: 676, behavior: 'instant' })");
  ok('迟到的旧滚动不会把书页带回中间一科', await until(`(() => {
    const page = document.querySelector('#pages [data-tutor="english-tutor"]');
    return page.classList.contains('front') && Math.abs(page.getBoundingClientRect().left - 24) <= 1;
  })()`));
  // 重放外层文档留着横向偏移的情况。即使外层仍能滚到横屏旧边缘，整张桌面也应贴住视口。
  await evaluate(`(() => {
    const edge = document.createElement('div'); edge.id = 'old-edge';
    edge.style.cssText = 'position:absolute;left:1132px;top:0;width:1px;height:1px';
    document.body.append(edge); window.scrollTo(389, 0);
  })()`);
  const shifted = await miniLayout();
  ok('外层有横向偏移时页签本和底部署名仍在视口内', onDesk(shifted, 744), JSON.stringify(shifted));
  await evaluate("document.querySelector('#old-edge').remove(); window.scrollTo(0, 0)");
  await device(390, 844, 2, true);
  // 从第一页用横向滚轮翻到数学，再点页签翻回。输入经浏览器命中测试。
  await pick('chinese-tutor');
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: 330, deltaX: 350, deltaY: 0 });
  ok('手势换页也会选中对应的页签', await until(`document.querySelector('#tabs [aria-current="page"]')?.dataset.tutor === 'math-tutor'`));
  await pick('chinese-tutor');
  await tap('.pc.front .bt-act[data-bid="activity/看图说话"]');
  ok('看图说话进门就能在末页拍图', await until(`document.querySelector('#stage.on #st-frame')?.contentDocument?.querySelector('.bk-blank b')?.textContent === '把要说的那幅图拍进来'`));
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  await pick('english-tutor');
  // 家长刚撤了这个按钮：进门请求拿到 bad_via，孩子应能回首页选其他入口。
  await evaluate(`(() => { const fetch0 = window.fetch; window.fetch = (url, opts) => {
    if (String(url).includes('/api/kid/enter?')) { window.fetch = fetch0; window.rejectedDoor = true; return Promise.resolve(new Response('{"error":"bad_via"}', { status:400 })); }
    return fetch0(url, opts);
  }; })()`);
  await tap('.pc.front [data-tile="talk"]');
  ok('入口刚撤掉时回到首页', await until(`window.rejectedDoor && !document.querySelector('#tutor.on')`, 12));
  await tap('.pc.front [data-tile="talk"]');
  const oralDay = "(await (await fetch('/api/kid/conversations/english-tutor/today')).json())";
  const ready = (question) => `(async () => { const d = ${oralDay}; return !d.pending && d.messages.some((m) => m.question === ${JSON.stringify(question)} && m.reply); })()`;
  ok('口语课进门就铺英语书、老师等孩子开口', await until(`document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank b')?.textContent === '把今天学的那一页拍进来'`) && await evaluate(`(async () => !${oralDay}.messages.at(-1)?.reply)()`));
  await typeOnLesson(send, evaluate, 'Hello!');
  ok('口语课收到了孩子的话', await until(ready('Hello!')));
  const thread = await evaluate(`(async () => ${oralDay}.messages.find((m) => m.question === 'Hello!')?.thread)()`);
  // 另一台设备进了同一位老师的作业本。这台设备刷新还应回口语课。
  const second = await (await fetch(base + '/api/kid/enter?tutor=english-tutor', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ via: { home: null, button: 'check' } }),
  })).json();
  ok('同一位老师另有一节可打开的课', !!second.thread && second.thread !== thread);
  await evaluate('window.beforeRefresh = true');
  await send('Page.reload');
  ok('刷新回到刚才的话题和课页', await until(`(async () => {
    const frame = document.querySelector('#tutor.on #stage.on #st-frame');
    if (window.beforeRefresh || !frame || new URL(frame.src).searchParams.get('card') !== 'lesson:' + ${JSON.stringify(thread)}) return false;
    const d = ${oralDay};
    return frame.contentDocument?.querySelector('.bk-blank b')?.textContent === '把今天学的那一页拍进来' && d.messages.some(m => m.thread === ${JSON.stringify(thread)} && m.question === 'Hello!');
  })()`));
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  await until("document.querySelector('#tabs [data-tutor=\"english-tutor\"]')");
  await pick('english-tutor');
  await tap('.pc.front [data-tile="talk"]');
  ok('口语课回到同一话题，上一句仍是孩子说的 Hello', await until(`(async () => {
    const mine = ${oralDay}.messages.filter((m) => m.thread === ${JSON.stringify(thread)});
    return document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank') && mine.filter((m) => m.reply).length === 1 && mine.find((m) => m.reply)?.question === 'Hello!';
  })()`));
  // 撤掉当前课页后刷新，即使这位老师还有别的话题也要回首页。
  const dir = join(tmp, 'service', '.sandbox', 'ws', 'conversations', 'english-tutor');
  rmSync(join(dir, second.date + '.' + thread + '.lesson.json'));
  await evaluate('window.beforeRefresh = true');
  await send('Page.reload');
  ok('原课页已撤掉，刷新留在首页', await until(`!window.beforeRefresh && document.querySelector('.pc.front')?.getBoundingClientRect().width && !document.querySelector('#tutor.on') && !location.search`));
  await sleep(450);
  ok('没有误开同一位老师的另一节课', await evaluate("!document.querySelector('#st-frame') && !document.body.classList.contains('live')"));
  ok('页面没抛异常', errors.length === 0, errors.join(' | '));
  ws.close();
  console.log(bad ? `${bad} 项没过` : '全过');
} finally {
  await service.close(browser);
  console.log(`截图在 ${shots}`);
}
process.exit(bad ? 1 : 0);
