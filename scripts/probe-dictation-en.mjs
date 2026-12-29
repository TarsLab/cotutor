#!/usr/bin/env node
/**
 * 英文单词听写的浏览器回归(按需运行,要本机 Chrome;走真实服务与本地模型替身):
 * 起临时 workspace 的真实服务,Chrome 开孩子端首页(iPad 横屏 1180×820)→ 把英语老师换到最前 → 点「单词本」进 /dictation?lang=en → 接着写 →
 * 在四线三格里用鼠标写(一个单词一格)→ 第二个点「给答案」:灰单词打底、没写不让过,照着写 → 交上去 → 对一对:三行、蓝字叠着、
 * 没有「再写一遍?」、拿开 / 叠上蓝字 → 自己点「再写一遍」→ 对好了回首页 → 家长页四线三格、录像页一个单词一格。
 * 单词本另走同日两张、跨周、划词重练、续写和册尾选图，在三种视口截图。
 * 手指走 CDP 的 Input.dispatchMouseEvent(经命中判定),不用 dispatchEvent。
 *
 * 用法:node scripts/probe-dictation-en.mjs [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPhoto, createSession, writeSession } from '../src/scenes/dictation/store.ts';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const outAt = process.argv.indexOf('--out');
const out = outAt > 0 ? process.argv[outAt + 1] : null;
if (out) mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, detail = '') => { if (!cond) fails++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

const home = probeDir('cotutor-probe-dictation-en-');
const service = await pageService(home, { dictation: true });
const { base } = service;
const browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(home, 'chrome')}`, `${base}/`], { stdio: 'ignore' });
try {
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page' && t.url.startsWith('http'))?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  const held = []; // 挡住的 /api/kid/home(Fetch.requestPaused)
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } if (m.method === 'Fetch.requestPaused') held.push(m.params.requestId); };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  await send('Runtime.enable');
  await send('Page.enable');
  const shot = async (name) => { if (!out) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `${name}.png`), Buffer.from(r.result.data, 'base64')); };
  const waitFor = async (expr, ms = 8000) => { for (let i = 0; i < ms / 100; i++) { if (await evaluate(expr)) return true; await sleep(100); } return false; };
  const rect = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'nearest' }); const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  const tap = async (sel) => { await waitFor(`!document.querySelector('.main.arm')`, 1500); /* 主按钮换了意思后的半秒保护:等它亮了再点 */ const r = await rect(sel); if (!r) throw new Error(`点不到 ${sel}`); const x = r.x + r.w / 2, y = r.y + r.h / 2; await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(150); };
  const openEnglish = async () => {
    await tap('#tabs [data-tutor="english-tutor"]');
    const settled = await waitFor(`(() => {
      const pages = document.querySelector('#pages'), page = pages.querySelector('.pc.front[data-tutor="english-tutor"]');
      return page && Math.abs(page.getBoundingClientRect().left - pages.getBoundingClientRect().left) <= 1;
    })()`);
    if (!settled) throw new Error('英语页签没有停靠到位');
  };
  const tapText = async (text) => { const sel = await evaluate(`(() => { document.querySelectorAll('[data-probe]').forEach((x) => x.removeAttribute('data-probe')); const b = [...document.querySelectorAll('.view.on button, .view.on a')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) return null; b.setAttribute('data-probe', ${JSON.stringify(text)}); return '[data-probe=' + JSON.stringify(${JSON.stringify(text)}) + ']'; })()`); if (!sel) throw new Error(`找不到按钮 ${text}`); await tap(sel); };
  /** 在四线三格里写一个单词:几笔折线,画在基线上下(尺子 2048 × 512;写字屏看得到哪一段看格子的 viewBox);第一笔竖着冒出最上面那条线(线在 y 80,起笔在 0) */
  const writeWord = async (padSel, n = 3) => {
    const r = await rect(padSel);
    const vb = await evaluate(`(() => { const v = document.querySelector(${JSON.stringify(padSel)}).viewBox.baseVal; return [v.x, v.y, v.width, v.height]; })()`);
    for (let k = 0; k < n; k++) {
      const x0 = 300 + k * 420;
      const pts = [];
      if (k === 0) for (let q = 0; q <= 12; q++) pts.push([x0 + 300, 0 + q * 26]);
      else for (let q = 0; q <= 12; q++) pts.push([x0 + 300 + q * 25, 210 + Math.sin(q / 2) * 100]);
      const s = pts.map(([x, y]) => ({ x: r.x + ((x - vb[0]) / vb[2]) * r.w, y: r.y + ((y - vb[1]) / vb[3]) * r.h }));
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: s[0].x, y: s[0].y, button: 'left', buttons: 1, clickCount: 1 });
      for (const p of s.slice(1)) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s[s.length - 1].x, y: s[s.length - 1].y, button: 'left', buttons: 0, clickCount: 1 });
    }
  };
  const view = () => evaluate(`document.querySelector('.view.on')?.id ?? null`);
  /** 胶囊打开就是念的老师:挡住 /api/kid/home 再打开 url,这时胶囊已经是他的颜色(服务端出页面时插进来的,不等老师名单) */
  const capsuleBeforeHome = async (url) => {
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/kid/home*' }] });
    await send('Page.navigate', { url });
    await waitFor(`!!document.querySelector('#back') && document.readyState !== 'loading'`);
    await sleep(600);
    const b = await evaluate(`(() => { const b = document.querySelector('#back'); return { tinted: b.classList.contains('tinted'), bg: getComputedStyle(b).backgroundColor, ini: Boolean(b.querySelector('.bk-ini')) }; })()`);
    const n = held.length;
    for (const id of held.splice(0)) await send('Fetch.continueRequest', { requestId: id });
    await send('Fetch.disable');
    return { ...b, held: n };
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}/` });
  await waitFor(`!!document.querySelector('#tabs [data-tutor="english-tutor"]')`);
  await openEnglish();
  const root = join(home, 'service', 'ws');
  const initial = await createPhoto(root, Buffer.from(await evaluate("document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]"), 'base64'), new Date(), 'en');
  await createSession(root, { tutor: 'english-tutor', photo: initial.id, lang: 'en', words: [{ chars: 'red' }, { chars: 'yellow', say: 'yellow, a yellow bus' }, { chars: 'bus', emoji: '🚌' }] }, new Date());
  await tap('#deck .pc.front .wordbook-card');
  await waitFor("!!document.querySelector('.word-row')");
  const repeat = '#v-book .dict-repeat';
  ok('单词本默认每词念两遍', await evaluate(`document.querySelector('${repeat}').value === '2'`));
  await evaluate(`document.querySelector('${repeat}').focus()`);
  for (const text of '每词念 3') await send('Input.dispatchKeyEvent', { type:'char', text });
  ok('选三遍，拍照选词也跟着变', await waitFor(`[...document.querySelectorAll('.dict-repeat')].every(x => x.value === '3')`));
  await tap('.word-row .word-button.alt');
  ok('写:第 1 个,四线三格(四条线、第三条基线),气泡里没有单词', await waitFor(`document.querySelector('.view.on')?.id === 'v-write' && document.querySelectorAll('#w-pad .enl line').length === 4 && document.querySelectorAll('#w-pad .enl line.base').length === 1 && !document.body.innerText.includes('red')`));
  ok('写字屏不出 emoji', await evaluate(`!document.body.innerText.includes('🚌')`));
  ok('接着写的第一个词也自动念三遍', await waitFor(`document.querySelector('#w-status').textContent.includes('第 3 遍')`, 10000)
    && await waitFor(`document.querySelector('#w-status').textContent === '听完了就写'`));
  await tap('#w-again');
  ok('手动再念一次就停', await waitFor(`document.querySelector('#w-status').textContent === '听完了就写'`));
  await writeWord('#w-pad');
  ok('写了三笔', (await evaluate(`document.querySelectorAll('#w-pad .eni path').length`)) === 3);
  ok('第一笔冒出最上面那条线,出格的那截照样画着', await evaluate(`(() => { const b = document.querySelector('#w-pad .eni path').getBBox(); return b.y < 40; })()`));
  ok('格子铺满:1180 × 820 上四线带起码 300 高(iPad 实拍原来约 138),横着看得到尺子 1300 宽以上', await evaluate(`(() => { const p = document.querySelector('#w-pad'), v = p.viewBox.baseVal, h = p.getBoundingClientRect().height; return 360 / v.height * h >= 300 && v.width >= 1299; })()`), await evaluate(`(() => { const p = document.querySelector('#w-pad'), v = p.viewBox.baseVal; return [v.x, v.y, v.width, v.height, Math.round(360 / v.height * p.getBoundingClientRect().height)].join(' '); })()`));
  await tap('#w-undo');
  ok('撤销撤一笔', (await evaluate(`document.querySelectorAll('#w-pad .eni path').length`)) === 2);
  await shot('en-02-write');
  const btnsEn = await evaluate(`(() => { const bs = [...document.querySelectorAll('.view.on button.tool, .view.on button.main')].filter((b) => b.getClientRects().length); return { bare: bs.filter((b) => !b.querySelector('svg')).map((b) => b.textContent.trim()), labels: bs.map((b) => b.textContent.trim()) }; })()`);
  ok('写字屏的按钮都带图标,字同语文页:再念 撤销 擦掉 不会写,给答案 写好了', btnsEn.bare.length === 0 && ['再念', '撤销', '擦掉', '不会写,给答案', '写好了'].every((t) => btnsEn.labels.includes(t)), JSON.stringify(btnsEn));
  ok('学科色:写好了是英语老师的绿', await evaluate(`getComputedStyle(document.querySelector('#w-done')).backgroundColor === 'rgb(31, 138, 76)'`));
  ok('出口同老师页:左上角「‹ logo」胶囊,填英语老师的绿(不放老师的脸、不接首字);按钮叫「再念」', await evaluate(`(() => { const b = document.querySelector('#back'); return !!b && !b.hidden && !!b.querySelector('svg.ct-logo') && !b.querySelector('.tfav') && b.classList.contains('tinted') && !b.querySelector('.bk-ini') && getComputedStyle(b).backgroundColor === 'rgb(31, 138, 76)' && b.getBoundingClientRect().left < 30 && !document.body.innerText.includes('回首页') && document.querySelector('#w-again').textContent === '再念'; })()`));
  await tap('#w-done');
  ok('写好了:到第 2 个', await waitFor(`document.querySelector('#w-who').textContent.includes('第 2 个') && document.querySelectorAll('#w-pad .eni path').length === 0`));
  ok('横排的听写本:第 1 条画着刚写的笔,第 2 条描边', await evaluate(`document.querySelectorAll('#w-book .bk').length === 3 && document.querySelectorAll('#w-book .bk.d .eni path').length === 2 && document.querySelector('#w-book .bk.c small').textContent === '2'`));
  await tap('#w-reveal');
  ok('给答案:灰色的 yellow 打底', await waitFor(`document.querySelector('#w-pad .enw.trace')?.getAttribute('data-word') === 'yellow'`));
  const tb = await evaluate(`(() => { const b = document.querySelector('#w-pad .enw.trace').getBBox(); return { top: Math.round(b.y), bottom: Math.round(b.y + b.height), paths: document.querySelectorAll('#w-pad .enw.trace path').length }; })()`);
  ok('打底的单词照四线三格:l 顶第一线(80)、y 到第四线(440),一笔一条线', tb.top <= 82 && tb.top >= 70 && tb.bottom >= 436 && tb.bottom <= 452 && tb.paths >= 6, JSON.stringify(tb));
  await tap('#w-done');
  ok('没照着写就点写好了:不让过', await waitFor(`document.querySelector('#w-who').textContent.includes('第 2 个') && document.querySelector('#w-status').textContent.includes('照着')`));
  await writeWord('#w-pad', 2);
  await shot('en-03-reveal');
  await tap('#w-done');
  await waitFor(`document.querySelector('#w-who').textContent.includes('第 3 个')`);
  await writeWord('#w-pad', 1);
  await tap('#w-done');
  ok('都写完了:交上去', await waitFor(`document.querySelector('.view.on')?.id === 'v-submit'`));
  await tap('#u-go');
  ok('对一对:三行,蓝字叠着(red / yellow / bus),没有「再写一遍?」的问', await waitFor(`document.querySelector('.view.on')?.id === 'v-check' && document.querySelectorAll('#c-rows .row').length === 3 && [...document.querySelectorAll('#c-rows .enw')].map((t) => t.getAttribute('data-word')).join() === 'red,yellow,bus' && !document.body.innerText.includes('这个再写一遍')`));
  ok('emoji 只在对一对出:bus 那行左下有 🚌,别的行没有', await evaluate(`(() => { const r = [...document.querySelectorAll('#c-rows .row')]; return r.length === 3 && r[2].querySelector('.em')?.textContent === '🚌' && !r[0].querySelector('.em') && !r[1].querySelector('.em'); })()`));
  ok('看过答案的那个写着', await evaluate(`document.querySelectorAll('#c-rows .row')[1].innerText.includes('看了答案')`));
  ok('页面上没有叉、没有分数、没有对错的字', await evaluate(`!/[×✗✘]|分数|错|对了/.test(document.body.innerText.replace('对一对', '').replace('对好了', ''))`));
  await shot('en-04-check');
  // 2026-11-09:「对好了」原先跟在最后一行后面,词多了要滑到底;现在一屏高、只滚中间,底栏不动
  const layout = () => evaluate(`(() => {
    const done = document.querySelector('#c-done').getBoundingClientRect(), sc = document.querySelector('#c-scroll');
    return { doneIn: done.top >= 0 && done.bottom <= innerHeight && done.right <= innerWidth, pageScroll: document.scrollingElement.scrollHeight - innerHeight, scrolls: sc.scrollHeight > sc.clientHeight };
  })()`);
  const l1 = await layout();
  ok('对一对:「对好了」在屏幕里,页面本身不滚', l1.doneIn && l1.pageScroll <= 1, JSON.stringify(l1));
  await evaluate(`(() => { const rows = document.querySelector('#c-rows'), r = rows.firstElementChild; for (let i = 0; i < 12; i++) { const x = r.cloneNode(true); x.dataset.probeClone = '1'; rows.append(x); } })()`);
  const l2 = await layout();
  ok('十五行:中间滚,「对好了」还在屏幕里,页面本身不滚', l2.scrolls && l2.doneIn && l2.pageScroll <= 1, JSON.stringify(l2));
  await evaluate(`document.querySelector('#c-scroll').scrollTop = 1e6`);
  await shot('en-04b-check-many');
  await evaluate(`document.querySelector('#c-scroll').scrollTop = 0; document.querySelectorAll('[data-probe-clone]').forEach((x) => x.remove())`);
  await tap('#c-hide');
  ok('拿开蓝字', await waitFor(`document.querySelectorAll('#c-rows .enw').length === 0`));
  await tap('#c-hide');
  await tap('#c-rows .row:first-child .tool');
  ok('自己点再写一遍:上面是 red,下面空格', await waitFor(`document.querySelector('.view.on')?.id === 'v-write' && document.querySelector('#w-model .enm')?.getAttribute('aria-label') === 'red' && !document.querySelector('#w-model').hidden`));
  ok('再写一遍是一层:胶囊收起,右上角 ×,听写本收起', await evaluate(`document.querySelector('#back').hidden && !document.querySelector('#w-x').hidden && document.querySelector('#w-book').hidden`));
  await writeWord('#w-pad', 2);
  await tap('#w-done');
  ok('交了:回对一对,第一行写着又写了一遍', await waitFor(`document.querySelector('.view.on')?.id === 'v-check' && document.querySelectorAll('#c-rows .row')[0].innerText.includes('又写了一遍')`));
  await tap('#c-done');
  ok('对好了:回首页', await waitFor(`location.pathname === '/'`));
  const list = await (await fetch(`${base}/api/dictation`)).json();
  const s = list.sessions.find((x) => x.lang === 'en');
  const recorded = (await (await fetch(base + '/api/dictation/' + s.id)).json()).events;
  const counts = recorded.filter(e => e.word === 0 && e.kind === 'say').map(e => e.n);
  ok('首词自动三遍，手动再念和再写各一遍', counts.join() === '1,2,3,1,1' &&
    recorded.filter(e => e.word === 0 && e.kind === 'again').length === 1, counts.join());
  ok('存下的:lang en、三个单词、看了答案 1 个、对好了', s && s.words.join() === 'red,yellow,bus' && s.revealed === 1 && s.done, JSON.stringify(s));
  await send('Page.navigate', { url: `${base}/parent/dictation` });
  await waitFor(`document.querySelectorAll('#dates button').length > 0`);
  await evaluate(`[...document.querySelectorAll('#dates button')].find((b) => b.dataset.id === ${JSON.stringify(s?.id)})?.click()`);
  ok('家长页:四线三格的格、蓝字叠着、看了答案:yellow、不说逐笔的话', await waitFor(`document.querySelectorAll('svg.tz.en').length >= 3 && document.body.innerText.includes('看了答案:yellow') && !document.body.innerText.includes('笔顺')`));
  await shot('en-05-parent');
  await send('Page.navigate', { url: `${base}/parent/dictation/reel?id=${s?.id}` });
  const K = `document.querySelector('#rl-frame').contentDocument`;
  await waitFor(`!document.querySelector('#reel').hidden`, 10000);
  ok('家长录像不出现报词遍数选择', await evaluate(`!${K}.querySelector('.dict-repeat:not([hidden])')`));
  await evaluate(`(() => { const r = document.querySelector('#rl-seek'); r.value = '0'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); })()`);
  ok('录像:外壳里上半是英文页的录像模式(四线三格)、下半录像栏;一个单词一章(三章 + 对一对)', await waitFor(`!document.querySelector('#reel').hidden && (document.querySelector('#rl-frame').getAttribute('src') || '').includes('lang=en') && ${K}?.querySelector('.view.on')?.id === 'v-write' && ${K}.querySelectorAll('#w-pad .enl line').length === 4 && document.querySelectorAll('#rl-chaps i').length === 3`, 10000), await evaluate(`JSON.stringify({ src: document.querySelector('#rl-frame').getAttribute('src'), chaps: document.querySelectorAll('#rl-chaps i').length })`));
  await tap('#rl-marks i.rv');
  ok('点「给答案」的点:yellow 灰灰地打底,录像栏写给答案', await waitFor(`${K}.querySelector('#w-pad .enw.trace')?.getAttribute('data-word') === 'yellow' && document.querySelector('#rl-cap').textContent.includes('给答案')`), await evaluate(`document.querySelector('#rl-cap').textContent`));
  await tap('#rl-more');
  ok('经过:给答案、照着写、交卷、再写一遍', await waitFor(`(() => { const t = document.querySelector('#rl-log').innerText; return ['给答案', '照着写', '交卷', '再写一遍「red」'].every((x) => t.includes(x)); })()`), await evaluate(`document.querySelector('#rl-log').innerText.slice(0, 500)`));
  await evaluate(`[...document.querySelectorAll('#rl-log li')].find((li) => li.textContent.includes('再写一遍「red」')).setAttribute('data-probe-li', '1')`);
  await tap('[data-probe-li]');
  ok('点经过里的「再写一遍」:上面是 red,右上角 ×', await waitFor(`${K}.querySelector('.view.on')?.id === 'v-write' && ${K}.querySelector('#w-model .enm')?.getAttribute('aria-label') === 'red' && !${K}.querySelector('#w-x').hidden`));
  await shot('en-06-reel');
  const capEnPhoto = await capsuleBeforeHome(`${base}/dictation?tutor=english-tutor&lang=en`);
  ok('老师牌上「单词本」进来(?tutor=):打开就是英语老师的颜色', capEnPhoto.held >= 1 && capEnPhoto.tinted && !capEnPhoto.ini && capEnPhoto.bg === 'rgb(31, 138, 76)', JSON.stringify(capEnPhoto));
  // 后半段使用独立的单词本样本。
  for (const row of (await (await fetch(base + '/api/dictation')).json()).sessions) {
    if (row.photo === initial.id) rmSync(join(root, 'dictation', row.id + '.json'));
  }
  const groups = [['tiger', 'monkey', 'panda', 'elephant'], ['apple', 'banana', 'orange', 'pear', 'grape', 'peach'], ['father', 'mother', 'brother', 'sister', 'family', 'this']];
  const ids = [];
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const dates = [weekAgo, new Date(), new Date()];
  for (const [i, terms] of groups.entries()) {
    const data = await evaluate(`(() => { const c=document.createElement('canvas'); c.width=360; c.height=260; const g=c.getContext('2d'); g.fillStyle='#fffdf8'; g.fillRect(0,0,360,260); g.fillStyle='#464655'; g.font='24px Georgia'; ${JSON.stringify(terms)}.forEach((w,k)=>g.fillText(w,18,35+k*38)); return c.toDataURL('image/jpeg').split(',')[1]; })()`);
    const photo = await createPhoto(root, Buffer.from(data, 'base64'), dates[i], 'en');
    const session = await createSession(root, { words:terms.map(chars => ({ chars })), tutor:'english-tutor', photo:photo.id, lang:'en' }, dates[i]);
    for (let k=0; k<(i===2 ? 2 : terms.length); k++) session.first[k] = { at:session.startedAt, chars:[{strokes:[], undos:0}], judges:[] };
    if (i < 2) session.checkedAt = session.doneAt = session.startedAt;
    await writeSession(root, session); ids.push(session.id);
    if (i === 2) writeFileSync(join(home,'upload.jpg'), Buffer.from(data,'base64'));
  }
  await send('Page.navigate', {url:base + '/'});
  await waitFor(`!!document.querySelector('#tabs [data-tutor="english-tutor"]')`);
  await openEnglish();
  const entry = '#deck .pc.front .wordbook-card';
  ok('英语首页单词本有角签和读屏说明', await waitFor(`document.querySelector('${entry} .btx')?.textContent === '单词本' && document.querySelector('${entry}').getAttribute('aria-description') === '拍过的单词都在这，听写一遍'`));
  ok('页签停在英语，整张单词本卡可见', await waitFor(`(() => { const r = document.querySelector('${entry}').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`));
  await shot('wordbook-home'); await tap(entry);
  const row = (i) => '.word-row[data-id="' + ids[i] + '"]';
  ok('三张照片三行，同日两张分开，周之间有日期条', await waitFor(`document.querySelectorAll('.word-row').length === 3 && document.querySelectorAll('.word-week').length === 2 && document.querySelectorAll('.word-day')[2].textContent === '今天'`));
  await tap(row(1) + ' img'); await tap(row(1) + ' .word-list button:nth-child(3)');
  for (const [width,height,tag] of [[1180,820,'landscape'],[820,1180,'portrait'],[390,844,'phone'],[1180,820,'returned']]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    ok('转屏保留划词与可点的按钮 ' + tag, await waitFor(`document.querySelector('.selected .skip')?.textContent === 'orange' && document.querySelector('.selected .word-button')?.textContent === '听写这 5 个' && document.documentElement.scrollWidth <= innerWidth`));
    ok('重开和转屏保留三遍选项，选择器可点 ' + tag, await evaluate(`(() => {
      const el = document.querySelector('${repeat}'), r = el.getBoundingClientRect();
      return el.value === '3' && r.height >= 44 && document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) === el;
    })()`));
    await shot('wordbook-' + tag);
  }
  await tap(row(1) + ' .word-button');
  ok('重听写直接进第一格，词留在选择页', await waitFor(`!!document.querySelector('#v-write.on') && document.querySelectorAll('#w-book .bk').length === 5 && !document.body.innerText.includes('apple')`));
  const url = base + '/dictation?tutor=english-tutor&lang=en';
  await send('Page.navigate', {url});
  await waitFor(`document.querySelectorAll('.word-row').length === 3`);
  await tap(row(2) + ' .word-button.alt');
  ok('点原行接着写回到第三个', await waitFor(`document.querySelector('#v-write.on #w-who')?.textContent.includes('第 3 个')`));
  await send('Page.navigate', {url});
  await waitFor(`!!document.querySelector('#v-book.on #p-lib')`);
  await send('Page.setInterceptFileChooserDialog',{enabled:true}); await tap('label:has(#p-lib)');
  const doc = (await send('DOM.getDocument')).result.root.nodeId;
  const nodeId = (await send('DOM.querySelector',{nodeId:doc,selector:'#p-lib'})).result.nodeId;
  await send('DOM.setFileInputFiles',{nodeId,files:[join(home,'upload.jpg')]});
  ok('册尾选新图进选词，上传完成', await waitFor(`!!document.querySelector('#v-pick.on') && !document.querySelector('#p-status').textContent.includes('正在')`));
  await tap('#p-add'); await send('Input.insertText',{text:'duck'}); await tap('#p-add-go'); await tap('#p-go');
  ok('新照片选的词能开始听写', await waitFor(`!!document.querySelector('#v-start.on') && document.querySelector('#s-title').textContent.includes('1 个单词')`));
  await send('Page.navigate', {url});
  ok('新拍的一行接在末尾，旧行还在', await waitFor(`document.querySelectorAll('.word-row').length === 4 && document.querySelector('.word-row:last-child .word-list')?.textContent === 'duck'`));
  await tap('#back');
  ok('胶囊回到英语老师的首页', await waitFor(`!!document.querySelector('#deck .pc.front[data-tutor="english-tutor"]')`));
  ws.close();
} finally {
  await service.close(browser);
  console.log(fails ? `${fails} 项没过` : '全过');
  if (out) console.log(`截图在 ${out}`);
}
process.exit(fails ? 1 : 0);
