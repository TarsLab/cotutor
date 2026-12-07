#!/usr/bin/env node
/**
 * 点读课文(语文课本的一课,docs/dev/课本.md)的孩子端整条线手动验收:不进 pnpm test,要本机 Chrome 和一本语文课本 PDF;假百炼 + 假老师 + 假配音,不花钱。
 * 搭法同 scripts/probe-book-page.mjs(本进程起服务,临时 workspace 的 教材/ 里链着给的 PDF):
 *  一、首页点语文的「课本」,孩子说「我要预习坐井观天」:翻到这一课;老师的签按过一次就淡成只剩头像。
 *  一之二、平时:页上不画点读的钮;顶栏有「▶ 朗读」、没有 ▶/❚❚ 那一组;老师的签在;课本页的麦克风关着回声消除。
 *  二、停着点第 6 段第 1 截:只读这一截——假配音收到整篇(一次,SSE 带字的时间),那一截铺一层学科色,页上不刷黄、不弹田字格;顶栏的钮一直是 ▶;
 *      顶栏「▶ 朗读」展开成 ▶ · ⏭(只画图标)· 倍速,课名还在,老师的签还在;读到下一截起点停下,底色淡一半留着;报 {k:'read', from: 6, to: 6}。
 *  三、按 ▶:从这一截读下去,底色挪到第二截;不再合成。顶栏的倍速点开落一张小卡片,选 0.75×:钮写 0.75×、卡片收起,接着读。读的时候麦克风开着、不重开。
 *  四、在读时点第 7 段的一截:跳过去接着往下读。
 *  五、按 ❚❚:停在那一秒,底色淡一半;报 read 到第 7 段、0.75 倍速,服务端记进板的日志;再按 ▶ 接着读(不重装、不再合成),再 ❚❚。
 *  五之二、停着点一截,还在读这一截时按 ▶:不停,接着往下读。
 *  六、⏭:读下一段(从它第一截起);轻点老师的签:读停下,泡泡「好,我先停下。」。
 *  六之二、在读时按住一个字:读停在那一秒,田字格浮出来,念这个字(假配音收到这一个字);再按 ▶ 从停下的那一秒接着读,不再合成这一课。
 *  七、孩子再说一句:那一轮的上下文包「孩子做的」里有「自己点了课文听(点读的配音,0.75 倍速)」。
 *  八、正常读不记流水;把页面看到的播放进度冻住(假装播放器进度乱了)按 ▶:流水记一行 stall,放完记一行 early(.cotutor/kid-log/)。
 *  九、翻到下一课:顶栏收回成「▶ 朗读」。
 *  十(给 --math-pdf 时):回首页进数学课本,孩子说「我要预习6的乘法口诀」(老师看例 4);按「▶ 朗读」读窗里那一道题:假配音只收到这一道(算式念成话),
 *      读完停、整道题淡淡留着,▶ 的读屏名「这一题再听一遍」;⏭(读屏名「下一题」)读下一道;按住题里的一个字弹田字格。
 * iPad 横屏各截一张;❚❚ 停下时另核对展开的一组在横屏、竖屏、手机上的间距(竖屏、手机也截)。
 * 用法:node scripts/probe-book-read.mjs --pdf <语文课本 PDF> [--math-pdf <数学课本 PDF>] [--zones <分块包>] [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUIET_ARGS } from './_quiet.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const pdf = opt('--pdf'), mathPdf = opt('--math-pdf');
if (!pdf) { console.error('要 --pdf <课本 PDF>'); process.exit(2); }
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9361;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };
const tmp = probeDir('cotutor-probe-book-read-');
const shots = opt('--out') ?? join(tmp, 'shots');
mkdirSync(shots, { recursive: true });
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import(join(repo, 'src', 'app', 'cli', 'init.ts'));
const { loadWorkspace } = await import(join(repo, 'src', 'app', 'workspace.ts'));
const { createContext, createHandler } = await import(join(repo, 'src', 'app', 'http', 'app.ts'));
const { makeLiveUpgrade } = await import(join(repo, 'src', 'app', 'ws', 'route.ts'));
const { startFakeRealtime } = await import(join(repo, 'tests', '_fake-realtime.ts'));
const { startFakeTeacher } = await import(join(repo, 'tests', '_fake-teacher.ts'));
const { readBoard } = await import(join(repo, 'src', 'runtime', 'journal', 'board-log.ts'));
const { bookIndex } = await import(join(repo, 'src', 'memory', 'textbook-pdf.ts'));
const { bookLesson } = await import(join(repo, 'src', 'board', 'lesson-fit.ts'));
const { bookCut, bookFind, bookReadParts, bookSheets, zoneBlocks } = await import(join(repo, 'src', 'chalk', 'index.ts'));
const { bookZones } = await import(join(repo, 'src', 'memory', 'textbook-zones.ts'));
const { pickZones } = await import(join(repo, 'src', 'schema', 'index.ts'));
const { startFakeTts } = await import(join(repo, 'tests', '_fake-tts.ts'));

const fake = await startFakeRealtime();
fake.audioMs = 300;
const teacher = await startFakeTeacher();
// 点读的声音:假配音给一段解得开的 WAV(字越多越长,最长 4 秒),浏览器真放、放完真有 ended
const tts = await startFakeTts({ tone: true });
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
const wsRoot = join(tmp, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.live = { voices: { 'chinese-tutor': 'Serena', 'math-tutor': 'Serena' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const wsx = loadWorkspace(wsRoot);
mkdirSync(wsx.paths.textbooks, { recursive: true });
const name = basename(pdf);
symlinkSync(resolve(pdf), join(wsx.paths.textbooks, name));
if (mathPdf) symlinkSync(resolve(mathPdf), join(wsx.paths.textbooks, basename(mathPdf)));
if (opt('--zones')) {
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  await installZonePack(wsx.paths.textbooks, readFileSync(opt('--zones'), 'utf8'));
}
const ctx = createContext(wsx);
await ctx.reload();
const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const T = 'chinese-tutor';

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--no-sandbox', '--hide-scrollbars', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${cdp}/json`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  const errors = [];
  /** 页面经实时那条连接发出去的 */
  const frames = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Network.webSocketFrameSent' && m.params.response.opcode === 1) { try { frames.push(JSON.parse(m.params.response.payloadData)); } catch {} }
  };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, n), Buffer.from(r.result.data, 'base64')); return join(shots, n); };
  const until = async (expr, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const v = await evaluate(expr); if (v) return v; await sleep(200); } return null; };
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' || type === 'mouseMoved' ? 0 : 1, clickCount: 1 });
  const tapAt = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(50); await mouse('mouseReleased', x, y); };
  /** 舞台里的板(iframe 里) */
  const STAGE = `document.querySelector('#st-frame')?.contentDocument`;
  const stageEval = (js) => evaluate(`(() => { const d = ${STAGE}; if (!d) return null; return (${js})(d, document.querySelector('#st-frame').getBoundingClientRect()); })()`);
  const camera = () => stageEval(`(d, fr) => { const p = d.querySelector('.bk-paper'), v = d.querySelector('.bk-view'); if (!p || !v) return null; const m = /translate\\(([-\\d.e]+)px, ([-\\d.e]+)px\\) scale\\(([-\\d.e]+)\\)/.exec(p.style.transform); const r = v.getBoundingClientRect(); return m ? { tx: +m[1], ty: +m[2], s: +m[3], left: fr.left + r.left, top: fr.top + r.top, w: r.width, h: r.height } : null; }`);
  const center = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
  /** 孩子按住头像说一句(假嘴把这一次听成 text;走页面自己那条实时连接,老师这一轮页面自己放)。新开的浏览器第一次按麦克风还在热,没收下就再按 */
  const say = async (text) => {
    const n0 = (await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json()).messages?.length ?? 0;
    for (let k = 0; k < 3; k++) {
      fake.kidTexts.push(text);
      // 板开着:按住说话是板角上那颗老师小头像(左栏那颗被舞台盖着)
      const h = await center('#cv-hold');
      await mouse('mouseMoved', h.x, h.y);
      await mouse('mousePressed', h.x, h.y);
      await sleep(1200);
      await mouse('mouseReleased', h.x, h.y);
      for (let i = 0; i < 20; i++) { if (((await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json()).messages?.length ?? 0) > n0) return true; await sleep(250); }
      fake.kidTexts.length = 0;
    }
    return false;
  };
  const bookState = () => stageEval(`(d) => ({ phase: d.querySelector('.bk-board')?.dataset.phase ?? null, pages: d.querySelectorAll('.bk-page').length, rings: d.querySelectorAll('.bk-ring').length, inks: d.querySelectorAll('.bk-ink path').length })`);

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  const day = async () => (await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json());
  const idle = async () => { for (let i = 0; i < 80 && (await day()).messages?.some((m) => m.result === 'running'); i++) await sleep(250); };
  const lit = () => stageEval(`(d) => [...d.querySelectorAll('.bk-say g:not(.bk-gone)')].map((g) => ({ say: g.dataset.say.split('.').slice(0, 2).join('.'), soft: g.classList.contains('bk-soft'), ys: [...g.querySelectorAll('rect')].map((r) => +r.getAttribute('y')) }))`);
  const litSay = (want) => `(() => { const d = ${STAGE}; const g = d && d.querySelector('.bk-say g:not(.bk-gone)'); return g && g.dataset.say.split('.').slice(0, 2).join('.') === ${JSON.stringify(want)} ? true : null; })()`;
  const yellow = () => stageEval(`(d) => d.querySelectorAll('.bk-look rect').length`);
  /** 顶栏那颗钮:off ▶ / wait 转圈 / on ❚❚(dataset.s 后面带着读完一块后的读屏名) */
  const pp = () => evaluate(`document.querySelector('#st-pp')?.dataset.s?.split('|')[0] ?? null`);
  const topBar = () => evaluate(`(() => { const q = (x) => document.querySelector(x), shown = (x) => !q(x).hidden && getComputedStyle(q(x)).display !== 'none'; return { read: shown('#st-read'), label: q('#st-read b')?.textContent ?? '', play: shown('#st-play'), nav: getComputedStyle(q('#st-nav')).display !== 'none' && !!q('#st-ttl').getBoundingClientRect().width, hold: getComputedStyle(q('#cv-hold')).display, rate: q('#st-rate').textContent, next: q('#st-nx').getAttribute('aria-label'), nextText: q('#st-nx').textContent.trim() }; })()`);

  // 麦克风:记每回 getUserMedia 要的什么、开到的轨道
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const md = navigator.mediaDevices; if (!md) return; const orig = md.getUserMedia.bind(md); window.__gum = { calls: [], tracks: [] }; md.getUserMedia = async (c) => { window.__gum.calls.push(JSON.stringify(c)); const st = await orig(c); window.__gum.tracks.push(...st.getTracks()); return st; }; })()` });
  const gum = () => evaluate(`(() => { const g = window.__gum; return { calls: g.calls.length, last: g.calls.at(-1) ?? null, live: g.tracks.filter((t) => t.readyState === 'live').length }; })()`);

  // 一、进课本,翻到坐井观天
  await send('Page.navigate', { url: `${base}/` });
  // 首页是桌上一本书:先点上沿的语文页签,再点「课本」
  const flag = await until(`(() => { const b = document.querySelector('#tabs .tab[data-tutor="${T}"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 30 }; })()`);
  if (flag) { await tapAt(flag.x, flag.y); await sleep(900); }
  const tile = await until(`(() => { const b = document.querySelector('.pc.front[data-tutor="${T}"] .bt-tile[data-tile="textbook"]') ?? document.querySelector('[data-tutor="${T}"] .bt-tile[data-tile="textbook"]'); if (!b) return null; const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
  ok('首页有语文的「课本」方砖', Boolean(tile));
  await tapAt(tile.x, tile.y);
  await until(`(() => { const d = ${STAGE}; return d && d.querySelector('.bk-board')?.dataset.phase === 'ready'; })()`, 20000);
  await idle();
  ok('孩子说「我要预习坐井观天」:收下了', await say('我要预习坐井观天'));
  const landed = await until(`(() => { const d = ${STAGE}; return d && document.querySelector('#st-ttl').textContent === '坐井观天' && d.querySelector('.bk-board')?.dataset.phase === 'ready'; })()`, 25000);
  ok('翻到《坐井观天》', Boolean(landed));
  await sleep(800);
  await until(`document.querySelector('#cv-hold').classList.contains('vb-rest')`, 20000);
  await sleep(400);
  const ghost = await evaluate(`(() => { const b = document.querySelector('#cv-hold'); const ring = b.querySelector('.ring'), face = b.querySelector('.face'); return { ghost: b.classList.contains('ghost'), rest: b.classList.contains('vb-rest'), ring: ring ? +getComputedStyle(ring).opacity : null, face: face ? +getComputedStyle(face).opacity : null, bubble: Boolean(document.querySelector('.vb-say:not([hidden]), .vb-think:not([hidden])')), w: b.getBoundingClientRect().width }; })()`);
  ok('按过一次签、老师说完:淡成三成的头像加一圈 C 环,没有泡泡,能按的宽度不变', ghost.ghost && ghost.rest && Math.abs(ghost.ring - 0.3) < 0.05 && Math.abs(ghost.face - 0.3) < 0.05 && !ghost.bubble && ghost.w > 80, JSON.stringify(ghost));
  await idle();
  await sleep(2500);
  const ix = await bookIndex(wsx.paths.textbooks, join(tmp, 'cache'), name);
  const at = bookLesson(ix, '坐井观天');
  const sheets = bookSheets(at.pages, undefined, bookCut(ix.pages));
  const zones = await bookZones(wsx.paths.textbooks, join(tmp, 'cache'), ix);
  const parts = bookReadParts(at.pages, sheets, zoneBlocks(at.pages, pickZones(zones, at.pages.map((p) => p.n)).pages, ix.layout));
  const k6 = parts.findIndex((p) => p.no === 6), k7 = parts.findIndex((p) => p.no === 7);
  /** 第 k 块第 s 截在屏幕上的中点(窗停稳了再量);不在窗里就滚过去 */
  const clausePt = async (k, sn) => {
    for (let i = 0; i < 3; i++) {
      let c = await camera();
      for (let j = 0; j < 20; j++) { await sleep(300); const n = await camera(); if (n.ty === c.ty && n.tx === c.tx) break; c = n; }
      const b = parts[k].says[sn][0];
      const x = c.left + c.tx + (b[0] + b[2]) / 2 * c.s, y = c.top + c.ty + (b[1] + b[3]) / 2 * c.s;
      if (y > c.top + 90 && y < c.top + c.h - 60) return { x, y };
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c.left + c.w / 2, y: c.top + c.h / 2, deltaX: 0, deltaY: y - (c.top + c.h / 2) });
    }
    return null;
  };

  // 一之二、平时
  const t0 = await topBar(), g0 = await gum();
  ok('平时:页上不画点读的钮;顶栏有「▶ 朗读」,没有 ▶/❚❚ 那一组;老师的签在', t0.read && t0.label === '朗读' && !t0.play && t0.nav && t0.hold !== 'none' && (await stageEval(`(d) => d.querySelectorAll('.bk-read *').length`)) === 0, JSON.stringify(t0));
  ok('课本页的麦克风关着回声消除(开着放会被压低)', g0.live > 0 && JSON.parse(g0.last ?? '{}').audio?.echoCancellation === false, JSON.stringify(g0));
  console.log('  ', await shot('0-进来.png'));

  // 二、停着点第 6 段第 1 截:只读这一截
  const n0 = tts.requests.length, nf1 = frames.length;
  const c60 = await clausePt(k6, 0);
  ok('第 6 段第 1 截在窗里', Boolean(c60));
  await tapAt(c60.x, c60.y);
  // 只读一截:顶栏的钮一直是 ▶(不转圈、不变 ❚❚);读完那一截底色淡一半
  const ppSeen = new Set(), litSeen = [];
  let l0 = null;
  for (let t = 0; t < 25000; t += 100) {
    ppSeen.add(await pp());
    const l = await lit();
    if (l.length && !l[0].soft && !l0) { l0 = l; console.log('  ', await shot('1-只读一截.png')); }
    if (l.length) litSeen.push(`${l[0].say}${l[0].soft ? '~' : ''}`);
    if (l0 && l.length && l[0].soft) break;
    await sleep(100);
  }
  const sent = tts.requests.slice(n0);
  ok('点第 6 段第 1 截:假配音收到整篇一次(SSE,里面有第 6 段)', sent.length === 1 && sent[0].sse && sent[0].text.split('\n').includes(parts[k6].sents.join('')), JSON.stringify({ sent, want: parts[k6].sents }));
  ok('那一截铺一层;页上不刷黄、不弹田字格', l0?.length === 1 && l0[0].say === `${k6}.0` && (await yellow()) === 0 && (await evaluate(`document.querySelector('#st-pick').hidden`)), JSON.stringify(l0));
  ok('只读一截时顶栏的钮一直是 ▶(不转圈、不变 ❚❚)', [...ppSeen].join() === 'off', JSON.stringify([...ppSeen]));
  const t1 = await topBar();
  ok('读过一次:顶栏「▶ 朗读」展开成 ▶ · ⏭ · 倍速,⏭ 只画图标(读屏名「下一段」);课名、老师的签还在', !t1.read && t1.play && t1.nav && t1.hold !== 'none' && t1.rate === '1×' && t1.nextText === '' && t1.next === '下一段', JSON.stringify(t1));
  const stopped = litSeen.at(-1) === `${k6}.0~`;
  const l0b = await lit(), rf0 = frames.slice(nf1).find((f) => f.t === 'board' && f.body?.k === 'read');
  ok('只读这一截:读到下一截起点停下,底色淡一半留在这一截;报 read 第 6 段到第 6 段', Boolean(stopped) && l0b.length === 1 && l0b[0].soft && l0b[0].say === `${k6}.0` && rf0?.body?.from === 6 && rf0.body.to === 6, JSON.stringify({ l0b, rf0 }));

  // 三、▶ 从这一截读下去;倍速;读的时候麦克风开着
  const gBefore = await gum();
  const p1 = await center('#st-pp');
  await tapAt(p1.x, p1.y);
  if (parts[k6].sents.length > 1) ok('按 ▶:从这一截读下去,底色挪到第二截', Boolean(await until(litSay(`${k6}.1`), 20000)));
  ok('接着读不再合成', tts.requests.length === n0 + 1);
  const gReading = await gum();
  ok('读的时候麦克风开着,不重开', gReading.live > 0 && gReading.calls === gBefore.calls, JSON.stringify({ gBefore, gReading }));
  const rb = await center('#st-rate');
  ok('倍速在顶栏,写 1×', Boolean(rb) && rb.y < 90, JSON.stringify(rb));
  await tapAt(rb.x, rb.y);
  await sleep(300);
  const opts = await evaluate(`[...document.querySelectorAll('#cv-rates:not([hidden]) button')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : ''))`);
  const card = await evaluate(`(() => { const r = document.querySelector('#cv-rates').getBoundingClientRect(); return { top: r.top, cx: r.left + r.width / 2 }; })()`);
  ok('点开:从倍速下面落一张小卡片,四档,1× 是现在这档', opts.join() === '1.25×,1×*,0.75×,0.5×' && card.top > rb.y && Math.abs(card.cx - rb.x) < 4, JSON.stringify({ opts, card, rb }));
  console.log('  ', await shot('2-倍速.png'));
  const o75 = await center('#cv-rates button[data-r="0.75"]');
  await tapAt(o75.x, o75.y);
  await sleep(300);
  const r75 = await evaluate(`(() => ({ tx: document.querySelector('#st-rate').textContent, odd: document.querySelector('#st-rate').classList.contains('odd'), closed: document.querySelector('#cv-rates').hidden }))()`);
  ok('选 0.75×:钮写 0.75×、学科色,卡片收起;还在读', r75.tx === '0.75×' && r75.odd && r75.closed && (await pp()) === 'on', JSON.stringify(r75));

  // 四、在读时点第 7 段的一截:跳过去接着读
  const s7 = parts[k7].sents.length > 1 ? 1 : 0;
  const c7 = await clausePt(k7, s7);
  await tapAt(c7.x, c7.y);
  ok('在读时点第 7 段的一截:跳过去,接着读', Boolean(await until(litSay(`${k7}.${s7}`), 15000)) && (await pp()) === 'on');
  if (parts[k7].sents.length > s7 + 1) ok('接着往下读', Boolean(await until(litSay(`${k7}.${s7 + 1}`), 20000)));

  // 五、❚❚ 停在那一秒;▶ 接着读
  const nf2 = frames.length;
  const p2 = await center('#st-pp');
  await tapAt(p2.x, p2.y);
  await sleep(700);
  const lp = await lit(), rf = frames.slice(nf2).find((f) => f.t === 'board' && f.body?.k === 'read');
  ok('按 ❚❚:停下,底色淡一半留着;报 read 到第 7 段、0.75 倍速', (await pp()) === 'off' && lp.length === 1 && lp[0].soft && lp[0].say.startsWith(`${k7}.`) && rf?.body?.to === 7 && !rf.body.done && rf.body.rate === 0.75, JSON.stringify({ lp, rf }));
  console.log('  ', await shot('3-暂停.png'));
  // 展开的那一组横屏、竖屏、手机:▶ · ⏭ · 倍速 · 目录之间空 20,和首页、课名谁也不压谁,都在屏里;钮下面不写读到第几页
  for (const [w, h, name] of [[1180, 820, '横屏'], [744, 1133, '竖屏'], [390, 844, '手机']]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(400);
    const bar = await evaluate(`(() => { const r = (x) => { const e = document.querySelector(x); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return b.width ? [Math.round(b.left), Math.round(b.right)] : null; };
      return { x: r('#st-x'), nav: r('#st-nav'), pp: r('#st-pp'), nx: r('#st-nx'), rate: r('#st-rate'), toc: r('#st-toc'), place: Boolean(document.querySelector('#st-read-place')) }; })()`);
    const row = [bar.x, bar.nav, bar.pp, bar.nx, bar.rate, bar.toc].filter(Boolean);
    const gaps = bar.pp && bar.nx && bar.rate && bar.toc ? [[bar.pp, bar.nx], [bar.nx, bar.rate], [bar.rate, bar.toc]].map(([a, b]) => b[0] - a[1]) : [];
    ok(`${name}(${w} 宽)展开的一组空 20、不压首页和课名、都在屏里,钮下面不写第几页`, gaps.length === 3 && gaps.every((g) => Math.abs(g - 20) <= 1) && row.every((b, i) => i === 0 || row[i - 1][1] <= b[0]) && row[0][0] >= 0 && row.at(-1)[1] <= w && !bar.place, JSON.stringify({ gaps, ...bar }));
    if (w !== 1180) console.log('  ', await shot(`3-暂停-${name}.png`));
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  const log = await readBoard(wsx, T, (await day()).date, (await day()).messages.slice(-1)[0].thread);
  ok('服务端记进板的日志', log.some((e) => e.k === 'read' && e.to === 7), JSON.stringify(log.slice(-3)));
  const n1 = tts.requests.length, lpSay = lp[0]?.say;
  await tapAt(p2.x, p2.y);
  ok('再按 ▶:从停下的那一秒接着读(底色还在那一截,不再合成)', Boolean(await until(`document.querySelector('#st-pp').dataset.s.startsWith('on')`, 8000)) && (await lit())[0]?.say === lpSay && tts.requests.length === n1);
  await tapAt(p2.x, p2.y);
  await sleep(500);

  // 五之二、停着点一截,还在读这一截时按 ▶:不停,接着往下读
  if (parts[k6].sents.length > 2) {
    const c61 = await clausePt(k6, 1);
    await tapAt(c61.x, c61.y);
    await until(litSay(`${k6}.1`), 10000);
    const p4 = await center('#st-pp');
    await tapAt(p4.x, p4.y);
    ok('只读一截时按 ▶:不停,接着往下读(钮变 ❚❚)', Boolean(await until(litSay(`${k6}.2`), 20000)) && (await pp()) === 'on');
  }

  // 六、⏭ 读下一段;轻点签停下
  const nx = await center('#st-nx');
  await tapAt(nx.x, nx.y);
  ok('⏭:读下一段,从它第一截起', Boolean(await until(litSay(`${k6 + 1}.0`), 15000)) && (await pp()) === 'on');
  const sign = await center('#cv-hold .vb-av');
  await tapAt(sign.x, sign.y);
  await sleep(500);
  const stopSay = await evaluate(`document.querySelector('.vb-say:not([hidden]) b')?.textContent ?? null`);
  ok('轻点老师的签:读停下,泡泡「好,我先停下。」', (await pp()) === 'off' && Boolean(stopSay?.includes('停下')), JSON.stringify({ stopSay }));

  // 六之二、在读时按住一个字
  const p5 = await center('#st-pp');
  await tapAt(p5.x, p5.y);
  await until(`document.querySelector('#st-pp').dataset.s.startsWith('on')`, 8000);
  await sleep(600);
  const now = (await lit())[0]?.say ?? `${k6 + 1}.0`, [hk, hs] = now.split('.').map(Number);
  const hp = await clausePt(hk, hs);
  const n2 = tts.requests.length;
  await mouse('mouseMoved', hp.x, hp.y);
  await mouse('mousePressed', hp.x, hp.y);
  await sleep(700);
  await mouse('mouseReleased', hp.x, hp.y);
  await sleep(1200);
  const said = tts.requests.slice(n2);
  ok('在读时按住一个字:读停下,田字格浮出来,念这一个字', !(await evaluate(`document.querySelector('#st-pick').hidden`)) && said.length === 1 && /^\p{Script=Han}$/u.test(said[0].text) && (await pp()) === 'off', JSON.stringify({ said: said.map((r) => r.text) }));
  console.log('  ', await shot('4-按住字.png'));
  const held = (await lit())[0]?.say;
  await evaluate(`document.querySelector('#st-pick').hidden = true, true`);
  await sleep(2500);
  const n3 = tts.requests.length;
  await tapAt(p5.x, p5.y);
  const resumed = Boolean(await until(`document.querySelector('#st-pp').dataset.s.startsWith('on')`, 8000)), litNow = await lit();
  ok('再按 ▶:从停下的那一秒接着读这一课,不再合成', resumed && Boolean(held) && litNow[0]?.say === held && tts.requests.length === n3, JSON.stringify({ resumed, held, litNow, said: tts.requests.slice(n3).map((r) => r.text) }));
  await tapAt(p5.x, p5.y);
  await sleep(500);

  // 七、再说一句:老师看到
  await idle();
  await say('我读完了');
  await sleep(800);
  await idle();
  const last = (await day()).messages.slice(-1)[0];
  const run = JSON.parse(readFileSync(join(wsRoot, 'conversations', T, `${(await day()).date}.${last.job}.run.json`), 'utf8'));
  const pr = run.prompt.slice(run.prompt.indexOf('  board:'), run.prompt.indexOf('  board:') + 2500);
  ok('下一轮的上下文包:孩子做的里有点读', pr.includes('自己点了课文听(点读的配音,0.75 倍速)'), pr);

  // 八、流水:正常读不记;进度冻住记 stall、early
  const flows = () => { try { return readFileSync(join(wsRoot, '.cotutor', 'kid-log', `${new Date().toLocaleDateString('sv')}.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.k === 'read'); } catch { return []; } };
  ok('正常读不记流水', flows().length === 0, JSON.stringify(flows()));
  await evaluate(`(() => { const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime'); window.__ct = d; Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { configurable: true, get() { return 0.5; }, set(v) { d.set.call(this, v); } }); })()`);
  const p3 = await center('#st-pp');
  await tapAt(p3.x, p3.y);
  const rows = await (async () => { for (let t = 0; t < 60000; t += 300) { const r = flows(); if (r.some((x) => x.what === 'early')) return r; await sleep(300); } return flows(); })();
  await evaluate(`Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', window.__ct)`);
  const st = rows.find((r) => r.what === 'stall'), early = rows.find((r) => r.what === 'early');
  ok('进度冻住:记一行 stall、放完记一行 early,带哪一课、看到第几秒', rows.length === 2 && st?.seen === 0.5 && early?.seen === 0.5 && early.end > 3 && early.base.includes('#坐井观天') && early.tutor === T && Boolean(early.thread), JSON.stringify(rows));

  // 九、翻到下一课:顶栏收回
  const nextLesson = await center('#st-next');
  if (nextLesson) {
    await tapAt(nextLesson.x, nextLesson.y);
    await until(`document.querySelector('#st-ttl').textContent !== '坐井观天'`, 15000);
    await sleep(1500);
    const t9 = await topBar();
    ok('翻到下一课:顶栏收回成「▶ 朗读」', t9.read && !t9.play, JSON.stringify(t9));
  }

  // 十、数学:一道题一块
  if (mathPdf) {
    const M = 'math-tutor', mname = basename(mathPdf);
    const x = await center('#st-x');
    await tapAt(x.x, x.y);
    await until(`!document.querySelector('#stage.on')`, 10000);
    const tab = await until(`(() => { const b = document.querySelector('#tabs .tab[data-tutor="${M}"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 30 }; })()`);
    await tapAt(tab.x, tab.y);
    await sleep(900);
    const mt = await until(`(() => { const b = document.querySelector('.pc.front[data-tutor="${M}"] .bt-tile[data-tile="textbook"]'); if (!b) return null; const r = b.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
    await tapAt(mt.x, mt.y);
    await until(`(() => { const d = ${STAGE}; return d && d.querySelector('.bk-board')?.dataset.phase === 'ready'; })()`, 20000);
    const mday = async () => (await (await fetch(`${base}/api/kid/conversations/${M}/today`)).json());
    fake.kidTexts.push('我要预习6的乘法口诀');
    const h = await center('#cv-hold');
    await mouse('mouseMoved', h.x, h.y); await mouse('mousePressed', h.x, h.y); await sleep(1200); await mouse('mouseReleased', h.x, h.y);
    const mlanded = await until(`document.querySelector('#st-ttl').textContent === '6的乘法口诀' && ${STAGE}?.querySelector('.bk-board')?.dataset.phase === 'ready'`, 25000);
    ok('数学:翻到《6的乘法口诀》', Boolean(mlanded));
    for (let i = 0; i < 80 && (await mday()).messages?.some((m) => m.result === 'running'); i++) await sleep(250);
    await sleep(2500);
    const mix = await bookIndex(wsx.paths.textbooks, join(tmp, 'cache'), mname);
    const mat = bookLesson(mix, '6的乘法口诀');
    const msheets = bookSheets(mat.pages, undefined, bookCut(mix.pages));
    const mzones = await bookZones(wsx.paths.textbooks, join(tmp, 'cache'), mix);
    const mparts = bookReadParts(mat.pages, msheets, zoneBlocks(mat.pages, pickZones(mzones, mat.pages.map((p) => p.n)).pages, mix.layout), mix.layout);
    const m0 = await topBar();
    ok('数学课本的一课:顶栏有「▶ 朗读」;切出来一道题一块', m0.read && mparts.length > 1 && mparts.every((pt) => pt.info.label), JSON.stringify({ m0, labels: mparts.map((pt) => pt.info.label) }));
    const nm = tts.requests.length;
    const rdm = await center('#st-read');
    await tapAt(rdm.x, rdm.y);
    const mdone = await until(`(() => { const d = ${STAGE}; const g = d && d.querySelector('.bk-say g:not(.bk-gone)'); return g && g.dataset.say.split('.')[1] === 'all' && g.classList.contains('bk-soft') ? g.dataset.say : null; })()`, 20000);
    const msent = tts.requests.slice(nm), mk = mdone ? Number(mdone.split('.')[0]) : -1;
    const view = await camera();
    const mv = await evaluate(`document.querySelector('#st-pp').getAttribute('aria-label')`);
    ok('按「▶ 朗读」:读窗里那一道题,假配音只收到这一道(算式念成话);读完停,整道题淡淡留着,▶ 是「这一题再听一遍」', msent.length === 1 && mk >= 0 && msent[0].text === mparts[mk].sents.join('') && !msent[0].text.includes('\n') && /等于几/.test(msent.map((r) => r.text).join('') + mparts.map((pt) => pt.sents.join('')).join('')) && (await pp()) === 'off' && mv === '这一题再听一遍', JSON.stringify({ mdone, mv, sent: msent.map((r) => r.text), label: mparts[mk]?.info.label, view }));
    console.log('  ', await shot('6-数学一道题.png'));
    const nxm = await topBar();
    ok('⏭ 的读屏名是「下一题」', nxm.next === '下一题' && nxm.nextText === '', JSON.stringify(nxm));
    if (mk + 1 < mparts.length) {
      const nm2 = tts.requests.length;
      const nxp = await center('#st-nx');
      await tapAt(nxp.x, nxp.y);
      await until(`document.querySelector('#st-pp').dataset.s.startsWith('on')`, 10000);
      ok('⏭:读下一道题', tts.requests.slice(nm2).some((r) => r.text === mparts[mk + 1].sents.join('')) && Boolean(await until(litSay(`${mk + 1}.0`), 5000)), JSON.stringify(tts.requests.slice(nm2).map((r) => r.text)));
      const ppm = await center('#st-pp');
      await tapAt(ppm.x, ppm.y);
      await sleep(400);
    }
    // 按住题里的一个汉字:弹田字格
    const hk = mparts.findIndex((pt) => /\p{Script=Han}{2}/u.test(pt.sents[0]));
    const c = await camera(), bx = mparts[hk].says[0][0];
    const cx = c.left + c.tx + (bx[0] + Math.min(bx[2], bx[0] + 24)) / 2 * c.s, cy = c.top + c.ty + (bx[1] + bx[3]) / 2 * c.s;
    if (cy < c.top + 60 || cy > c.top + c.h - 40) await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c.left + c.w / 2, y: c.top + c.h / 2, deltaX: 0, deltaY: cy - (c.top + c.h / 2) });
    await sleep(800);
    const c2 = await camera();
    const hx = c2.left + c2.tx + (bx[0] + Math.min(bx[2], bx[0] + 24)) / 2 * c2.s, hy = c2.top + c2.ty + (bx[1] + bx[3]) / 2 * c2.s;
    await mouse('mouseMoved', hx, hy); await mouse('mousePressed', hx, hy); await sleep(700); await mouse('mouseReleased', hx, hy);
    await sleep(800);
    ok('数学页按住一个字:弹田字格', !(await evaluate(`document.querySelector('#st-pick').hidden`)), JSON.stringify({ hk, first: mparts[hk]?.sents[0] }));
    console.log('  ', await shot('7-数学按住字.png'));
  }

  ok('页面没有脚本报错', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n截图在 ${shots}`);
  ws.close();
} finally {
  browser?.kill();
  server.close();
  await teacher.close();
  await tts.close();
  await fake.close?.();
}
process.exit(bad ? 1 : 0);
