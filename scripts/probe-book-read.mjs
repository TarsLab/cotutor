#!/usr/bin/env node
/**
 * 课文点读的手动验收。临时 workspace 链接传入的教材，本机 Chrome 配合假老师、假嘴和假配音，不进 pnpm test。
 * 从首页打开语文课本，按住老师签说「我要预习坐井观天」，再用纸面和签操作。
 * 核对单句和整篇配音、题名整行、等配音和取消、气泡开合、倍速、切段、停下和重听、长按查字、课页高亮、麦克风和老师拿到的记录。
 * 横屏、竖屏和手机分别验气泡的位置和按钮。冻结播放器进度检查 stall、early 两条流水。翻课收起气泡。
 * 给 --math-pdf 时再进《6的乘法口诀》，验证没有朗读入口、轻点听题和长按查字。
 * 用法:node scripts/probe-book-read.mjs --pdf <语文课本 PDF> [--math-pdf <数学课本 PDF>] [--zones <分块包>] [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROBE_WAV, QUIET_ARGS } from './_quiet.mjs';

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
process.env.HOME = tmp;
const { writeKeys } = await import('../tests/_keys.ts');
writeKeys(tmp, { payg: 'local-probe', workspaceId: 'local-probe' });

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
// 假配音给一段按字数计时的 WAV，浏览器实际解码，放完有 ended。
const tts = await startFakeTts({ wav: PROBE_WAV });
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
process.env.COTUTOR_LIVE_ENDPOINT = fake.endpoint;
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
const wsRoot = join(tmp, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.tutors['chinese-tutor'].book = basename(pdf);
if (mathPdf) cfg.tutors['math-tutor'].book = basename(mathPdf);
cfg.live = { voices: { 'chinese-tutor': 'Serena', 'math-tutor': 'Serena' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const wsx = loadWorkspace(wsRoot);
const cache = join(wsx.root, '.cotutor', 'textbooks');
mkdirSync(wsx.paths.textbooks, { recursive: true });
const name = basename(pdf);
symlinkSync(resolve(pdf), join(wsx.paths.textbooks, name));
if (mathPdf) symlinkSync(resolve(mathPdf), join(wsx.paths.textbooks, basename(mathPdf)));
if (opt('--zones')) {
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  await installZonePack(wsx, readFileSync(opt('--zones'), 'utf8'));
}
const ctx = createContext(wsx);
await ctx.reload();
const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
// 只在验等待提示时拦住配音请求。松开后仍然走正常的配音、缓存和 WAV 播放。
let readGate;
const delayRead = async (check) => {
  readGate = Promise.withResolvers();
  try { await check(); } finally { readGate.resolve(); readGate = null; }
};
const handler = createHandler(ctx);
const server = createServer(async (req, res) => {
  if (readGate && req.url?.startsWith('/api/kid/textbook/read?')) await readGate.promise;
  return handler(req, res);
});
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const T = 'chinese-tutor';

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--mute-audio', '--hide-scrollbars', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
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
  const day = async () => (await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json());
  /** 孩子按住头像说一句(假嘴把这一次听成 text，走页面自己那条实时连接)。新开或换老师后第一次按麦克风还在热，没收下就再按。 */
  const say = async (text, today = day) => {
    const n0 = (await today()).messages?.length ?? 0;
    for (let k = 0; k < 3; k++) {
      fake.kidTexts.push(text);
      // 板开着:按住说话是板角上那颗老师小头像(左栏那颗被舞台盖着)
      const h = await center('#cv-hold');
      await mouse('mouseMoved', h.x, h.y);
      await mouse('mousePressed', h.x, h.y);
      await sleep(1200);
      await mouse('mouseReleased', h.x, h.y);
      for (let i = 0; i < 20; i++) { if (((await today()).messages?.length ?? 0) > n0) return true; await sleep(250); }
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
  const idle = async () => { for (let i = 0; i < 80 && (await day()).messages?.some((m) => m.result === 'running'); i++) await sleep(250); };
  const lit = () => stageEval(`(d) => [...d.querySelectorAll('.bk-say g:not(.bk-gone)')].map((g) => ({ say: g.dataset.say.split('.').slice(0, 2).join('.'), soft: g.classList.contains('bk-soft'), ys: [...g.querySelectorAll('rect')].map((r) => +r.getAttribute('y')) }))`);
  const litSay = (want) => `(() => { const d = ${STAGE}; const g = d && d.querySelector('.bk-say g:not(.bk-gone)'); return g && g.dataset.say.split('.').slice(0, 2).join('.') === ${JSON.stringify(want)} ? true : null; })()`;
  const yellow = () => stageEval(`(d) => d.querySelectorAll('.bk-look rect').length`);
  const mode = "document.querySelector('#cv-hold').dataset.reader";
  const reading = mode + " === '朗读中'";
  const topBar = () => evaluate(`(() => { const q = (x) => document.querySelector(x), shown = (x) => !!q(x)?.offsetWidth; return { extra: [...document.querySelectorAll('#stage .top button')].filter(b => b.offsetWidth && !['st-x','st-prev','st-next','st-toc','st-mark'].includes(b.id)).map(b => b.id), nav: shown('#st-ttl'), hold: getComputedStyle(q('#cv-hold')).display }; })()`);

  // 麦克风:记每回 getUserMedia 要的什么、开到的轨道
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const md = navigator.mediaDevices; if (!md) return; const orig = md.getUserMedia.bind(md); window.__gum = { calls: [], tracks: [] }; md.getUserMedia = async (c) => { window.__gum.calls.push(JSON.stringify(c)); const st = await orig(c); window.__gum.tracks.push(...st.getTracks()); return st; }; })()` });
  const gum = () => evaluate(`(() => { const g = window.__gum; return { calls: g.calls.length, last: g.calls.at(-1) ?? null, live: g.tracks.filter((t) => t.readyState === 'live').length }; })()`);

  // 首页横滚到指定老师后再点方砖。封面换图时可能重画，按下和松开之间换了按钮就再点一次。
  const enterBook = async (tutor) => {
    const tab = await until(`(() => { const b = document.querySelector('#tabs .tab[data-tutor="${tutor}"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 30 }; })()`);
    await tapAt(tab.x, tab.y);
    await sleep(900);
    for (let i = 0; i < 2; i++) {
      const tile = await until(`(() => {
        const b = document.querySelector('.pc.front[data-tutor="${tutor}"] .bt-tile[data-tile="textbook"]');
        if (!b) return null;
        const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return b.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      })()`);
      if (!tile) throw new Error(tutor + ' 没找到「课本」方砖 ' + await shot('首页.png'));
      await tapAt(tile.x, tile.y);
      if (await until(`!!document.querySelector('#stage.on')`, 2500)) break;
    }
    if (!await until(`${STAGE}?.querySelector('.bk-board')?.dataset.phase === 'ready' && !!document.querySelector('#cv-hold')?.offsetWidth`, 20000)) throw new Error(tutor + ' 没打开课本 ' + await shot('进课本.png'));
  };
  // 一、进课本,翻到坐井观天
  await send('Page.navigate', { url: `${base}/` });
  await enterBook(T);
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
  const ix = await bookIndex(wsx.paths.textbooks, cache, name);
  const at = bookLesson(ix, '坐井观天');
  const sheets = bookSheets(at.pages, undefined, bookCut(ix.pages));
  const zones = await bookZones(wsx.paths.textbooks, cache, ix);
  const parts = bookReadParts(at.pages, sheets, zoneBlocks(at.pages, pickZones(zones, at.pages.map((p) => p.n)).pages, ix.layout));
  const k6 = parts.findIndex((p) => p.no === 6), k7 = parts.findIndex((p) => p.no === 7);
  /** 原页框在屏幕上的中点(窗停稳了再量);不在窗里就滚过去 */
  const boxPt = async (b) => {
    for (let i = 0; i < 3; i++) {
      let c = await camera();
      for (let j = 0; j < 20; j++) { await sleep(300); const n = await camera(); if (n.ty === c.ty && n.tx === c.tx) break; c = n; }
      const x = c.left + c.tx + (b[0] + b[2]) / 2 * c.s, y = c.top + c.ty + (b[1] + b[3]) / 2 * c.s;
      if (y > c.top + 90 && y < c.top + c.h - 60) return { x, y };
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c.left + c.w / 2, y: c.top + c.h / 2, deltaX: 0, deltaY: y - (c.top + c.h / 2) });
    }
    return null;
  };
  const clausePt = (k, sn, pageParts = parts) => boxPt(pageParts[k].says[sn][0]);

  // 高亮在 loading 时就能出现。音频真正起播时再核对段首，不能只等第一个绘制帧。
  const started = (k, s = 0) => until(litSay(k + '.' + s) + ' && ' + reading, 5000);
  const press = async sel => {
    const p = await center(sel);
    if (!p) throw new Error('找不到 ' + sel + ' ' + errors.join(' '));
    await tapAt(p.x, p.y);
  };
  const reader = "document.querySelector('#st-reader')";
  const playLabel = "document.querySelector('#reader-play')?.textContent.trim()";
  const soleChoice = (say, id, label) => `(() => {
    const box = ${reader}, buttons = [...box.querySelectorAll('button')].filter(b => b.offsetWidth);
    return box.querySelector('.bubble-say')?.innerText.trim() === ${JSON.stringify(say)} &&
      buttons.length === 1 && buttons[0].id === ${JSON.stringify(id)} && buttons[0].textContent.trim() === ${JSON.stringify(label)};
  })()`;
  const open = async () => {
    if (await evaluate(reader + '.hidden')) await press('#cv-hold');
    if (!await until('!' + reader + '.hidden', 3000)) throw new Error('朗读气泡没打开');
  };
  const t0 = await topBar(), g0 = await gum();
  ok('正文顶栏只留导航，老师签能打开朗读', !t0.extra.length && t0.nav && t0.hold !== 'none' && await evaluate("document.querySelector('#cv-hold').dataset.reader === '朗读'"), JSON.stringify(t0));
  ok('课本页的麦克风关着回声消除(开着放会被压低)', g0.live > 0 && JSON.parse(g0.last ?? '{}').audio?.echoCancellation === false, JSON.stringify(g0));
  console.log('  ', await shot('0-进来.png'));

  // 二、等配音时能取消。作废的请求即使后来拿到声音，也不能自行开读。
  const n0 = tts.requests.length;
  const waitText = '我准备一下';
  await open();
  const preview = `(() => {
    const starts = ${JSON.stringify(parts[k6].says[0])}, rects = [...${STAGE}.querySelectorAll('.bk-read-preview rect')];
    return rects.length === starts.length && rects.every((r, i) => {
      const b = r.getBoundingClientRect(), [l, t, right, bottom] = starts[i];
      return b.bottom > 0 && b.top < innerHeight && r.width.baseVal.value <= right - l + 8 && r.height.baseVal.value <= bottom - t + 8;
    });
  })()`;
  const noBlock = `!${STAGE}.querySelector('.bk-read-preview rect')`;
  ok('点老师只出播放控制，书上淡铺窗内第 6 段的第一截', Boolean(await until(`${playLabel} === '朗读' && ${preview}`, 2000)));
  await sleep(300);
  console.log('  ', await shot('0-朗读.png'));
  await delayRead(async () => {
    await press('#reader-play');
    await sleep(120);
    ok('刚按下朗读时不闪出等待提示', !await center('#reader-stop'));
    ok('等配音时只给「取消」', Boolean(await until(soleChoice(waitText, 'reader-stop', '取消'), 3000)));
    ok('思考泡泡带三个圆点，取消按钮保持小尺寸', await evaluate(`(() => {
      const box = ${reader}, stop = box.querySelector('#reader-stop');
      return box.querySelectorAll('.reader-cloud .vb-dot').length === 3 && stop.offsetWidth === 88 && stop.offsetHeight === 44;
    })()`));
    ok('等配音时只亮第 6 段的第一截', Boolean(await until(`${litSay(k6 + '.0')} && ${noBlock}`, 2000)));
    await sleep(450);
    console.log('  ', await shot('0-等配音.png'));
    await press('#reader-stop');
  });
  await sleep(600);
  ok('取消后回到朗读，保留起读的那一截，配音回来也不出声', await evaluate(`!${reader}.hidden && ${playLabel} === '朗读' && ${mode} === '朗读' && ${preview}`));
  await press('#cv-hold');

  // 停着点第 6 段第 1 截，只读这一截。直接点书只说一句，等配音时不给选择。
  const nf1 = frames.length;
  const c60 = await clausePt(k6, 0);
  ok('第 6 段第 1 截在窗里', Boolean(c60));
  const waitingSay = `[...document.querySelectorAll('.vb-think')].some(b => b.offsetWidth && b.textContent.trim() === '${waitText}')`;
  await delayRead(async () => {
    await tapAt(c60.x, c60.y);
    await sleep(1000);
    ok('点读短暂等待时不闪出提示', !await evaluate(waitingSay));
    ok('直接点书等配音时只说一句，不出按钮', Boolean(await until(`${reader}.hidden && ${waitingSay}`, 3000)));
  });
  ok('点读出声后等待提示收起', Boolean(await until(`${reading} && !${waitingSay}`, 3000)));
  // 只读一截不弹播放控制，读完底色变淡。
  let opened = false;
  const litSeen = [];
  let l0 = null;
  for (let t = 0; t < 25000; t += 100) {
    opened ||= await evaluate('!' + reader + '.hidden');
    const l = await lit();
    if (l.length && !l[0].soft && !l0) { l0 = l; console.log('  ', await shot('1-只读一截.png')); }
    if (l.length) litSeen.push(`${l[0].say}${l[0].soft ? '~' : ''}`);
    if (l0 && l.length && l[0].soft) break;
    await sleep(100);
  }
  const sent = tts.requests.slice(n0);
  ok('按朗读后取消再点第 6 段，假配音只收到整篇一次，包含第 6 段', sent.length === 1 && sent[0].sse && sent[0].text.split('\n').includes(parts[k6].sents.join('')), JSON.stringify({ sent, want: parts[k6].sents }));
  ok('那一截铺一层;页上不刷黄、不弹田字格', l0?.length === 1 && l0[0].say === `${k6}.0` && (await yellow()) === 0 && (await evaluate(`document.querySelector('#st-pick').hidden`)), JSON.stringify(l0));
  ok('只读一截不自动弹播放控制或「读完啦！」', !opened && await evaluate(reader + '.hidden'));
  const t1 = await topBar();
  ok('只读一截后，顶栏仍保留课名和导航', !t1.extra.length && t1.nav && t1.hold !== 'none', JSON.stringify(t1));
  const stopped = litSeen.at(-1) === `${k6}.0~`;
  const l0b = await lit(), rf0 = frames.slice(nf1).find((f) => f.t === 'board' && f.body?.k === 'read');
  ok('只读这一截，到下一截起点停下，底色变淡，报 read 第 6 段到第 6 段', Boolean(stopped) && l0b.length === 1 && l0b[0].soft && l0b[0].say === `${k6}.0` && rf0?.body?.from === 6 && rf0.body.to === 6, JSON.stringify({ l0b, rf0 }));

  // 三、▶ 从这一截读下去;倍速;读的时候麦克风开着
  const gBefore = await gum();
  await open();
  await press('#reader-play');
  if (parts[k6].sents.length > 1) ok('按 ▶:从这一截读下去,底色挪到第二截', Boolean(await until(litSay(`${k6}.1`), 20000)));
  ok('接着读时不铺整段底色', await evaluate(noBlock));
  ok('接着读收起气泡，不再合成', await evaluate(reader + '.hidden') && tts.requests.length === n0 + 1);
  const gReading = await gum();
  ok('读的时候麦克风开着,不重开', gReading.live > 0 && gReading.calls === gBefore.calls, JSON.stringify({ gBefore, gReading }));
  await open();
  await sleep(250);
  const opts = await evaluate(`[...document.querySelectorAll('#reader-speeds button')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : ''))`);
  ok('气泡里有四档倍速，1× 选中', opts.join() === '0.5×,0.75×,1×*,1.25×', JSON.stringify(opts));
  await press('#reader-speeds button[data-r="0.75"]');
  await sleep(200);
  ok('调到 0.75× 继续读，气泡不收，不再合成', await evaluate(`!${reader}.hidden && document.querySelector('#reader-speeds button[aria-pressed=true]').dataset.r === '0.75'`) && await evaluate(reading) && tts.requests.length === n0 + 1);
  console.log('  ', await shot('2-倍速.png'));
  await press('#cv-hold');
  ok('再次点签只收起，不停读', await evaluate(reader + '.hidden') && await evaluate(reading));

  // 四、在读时点第 7 段的一截:跳过去接着读
  const s7 = parts[k7].sents.length > 1 ? 1 : 0;
  const c7 = await clausePt(k7, s7);
  await tapAt(c7.x, c7.y);
  ok('在读时点第 7 段的一截:跳过去,接着读', Boolean(await started(k7, s7)));
  if (parts[k7].sents.length > s7 + 1) ok('接着往下读', Boolean(await until(litSay(`${k7}.${s7 + 1}`), 20000)));

  // 五、❚❚ 停在那一秒;▶ 接着读
  const nf2 = frames.length;
  await open();
  ok('读的时候主按钮是「停一下」', await evaluate(playLabel) === '停一下');
  await press('#reader-play');
  await sleep(700);
  const lp = await lit(), rf = frames.slice(nf2).find((f) => f.t === 'board' && f.body?.k === 'read');
  ok('暂停时不铺整段底色', await evaluate(noBlock));
  ok('按「停一下」换成「接着读」，底色变淡，报 read 到第 7 段、0.75 倍速', await evaluate(`${mode} === '接着读' && ${playLabel} === '接着读'`) && lp.length === 1 && lp[0].soft && lp[0].say.startsWith(`${k7}.`) && rf?.body?.to === 7 && !rf.body.done && rf.body.rate === 0.75, JSON.stringify({ lp, rf }));
  console.log('  ', await shot('3-暂停.png'));
  // 同一节课换方向、换执笔手。不能压到说话的签，每一颗钮的中心都能点。
  for (const [w, h, name, left] of [[1133, 744, '横屏', false], [744, 1133, '竖屏', true], [390, 844, '手机', false], [375, 812, '窄手机', false]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await evaluate(`document.body.classList.toggle('hand-left', ${left})`);
    await sleep(400);
    const fits = await evaluate(`(() => {
      const box = ${reader}, r = box.getBoundingClientRect(), face = document.querySelector('#cv-hold').getBoundingClientRect();
      const controls = [...box.querySelectorAll('button')].filter(b => b.offsetWidth);
      const prev = box.querySelector('#reader-prev'), next = box.querySelector('#reader-next');
      const width = innerWidth < 390 ? r.width <= 280 && Math.abs(innerWidth - r.right - 10) < 1 : r.width === (innerWidth < 600 ? 280 : 340);
      return width && r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight && (${left} ? face.left >= r.right : face.right <= r.left) &&
        prev.getBoundingClientRect().x < next.getBoundingClientRect().x && !prev.disabled && next.disabled &&
        controls.length === 7 && controls.every(b => {
          const p = b.getBoundingClientRect();
          const height = b.dataset.r ? 44 : innerWidth < 600 ? 52 : 58;
          return p.height === height && p.width >= 44 && b.contains(document.elementFromPoint(p.x + p.width/2, p.y + p.height/2));
        });
    })()`);
    ok(name + '气泡在屏内，不挡头像，七颗按钮中心都能命中，下一段在右边且已禁用', fits);
    console.log('  ', await shot('3-暂停-' + name + '.png'));
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  const log = await readBoard(wsx, T, (await day()).date, (await day()).messages.slice(-1)[0].thread);
  ok('服务端记进板的日志', log.some((e) => e.k === 'read' && e.to === 7), JSON.stringify(log.slice(-3)));
  const n1 = tts.requests.length, lpSay = lp[0]?.say;
  await press('#reader-play');
  ok('按「接着读」收起气泡，从停下的那一秒接着读，底色还在那一截，不再合成', Boolean(await until(reading, 8000)) && await evaluate(reader + '.hidden') && (await lit())[0]?.say === lpSay && tts.requests.length === n1);
  await open();
  await sleep(450);
  await press('#reader-play');
  await sleep(500);

  // 六、停着和读着换段都留住气泡。到篇末只出重听，先收起再点题名。
  await press('#reader-prev');
  ok('停着按上一段从段首起读，气泡留着', Boolean(await started(k6)) && !await evaluate(reader + '.hidden'), JSON.stringify(await lit()));
  await sleep(450);
  await press('#reader-next');
  ok('读着按下一段从段首起读，气泡留着', Boolean(await started(k7)) && !await evaluate(reader + '.hidden'), JSON.stringify(await lit()));
  await press('#cv-hold');
  ok('读到篇末自动显示「读完啦！」，只给「再听一遍」', Boolean(await until(soleChoice('读完啦！', 'reader-again', '再听一遍'), 20000)));
  ok('读到篇末不再铺色', Boolean(await until(`${noBlock} && !${STAGE}.querySelector('.bk-say g:not(.bk-gone)')`, 2000)));
  await sleep(250);
  console.log('  ', await shot('3-读完.png'));
  await press('#cv-hold');
  const titlePt = await clausePt(0, 0), cam = await camera();
  await tapAt(cam.left + cam.tx + 820 * cam.s, titlePt.y);
  ok('标题行空白处打开朗读，选速前不出声', Boolean(await until('!' + reader + '.hidden', 3000)) && (await evaluate(mode)) === '朗读');
  ok('题名对应「从头读」，两侧只有图标，上一段禁用', await evaluate(`(() => {
    const prev = document.querySelector('#reader-prev'), next = document.querySelector('#reader-next');
    return ${playLabel} === '从头读' && prev.disabled && !next.disabled && prev.getAttribute('aria-label') === '上一段' &&
      next.getAttribute('aria-label') === '下一段' && !prev.textContent.trim() && !next.textContent.trim();
  })()`));
  await sleep(250);
  await press('#reader-speeds button[data-r="0.5"]');
  ok('开读前也能调速', await evaluate(`document.querySelector('#reader-speeds button[aria-pressed=true]').dataset.r === '0.5'`) && (await evaluate(mode)) === '朗读');
  console.log('  ', await shot('4-标题.png'));
  await press('#reader-play');
  ok('朗读从标题开始，气泡让出纸面', Boolean(await started(0)) && await evaluate(reader + '.hidden'));
  await open();
  await sleep(250);
  await press('#reader-speeds button[data-r="0.75"]');
  const beforePaper = frames.length;
  await tapAt(titlePt.x, titlePt.y);
  // 收起时核对题名。四个字很快就读完，稍后要看是否报了停读或跳段，底色可以正常往下走。
  const closedAtTitle = await until(reader + '.hidden && ' + reading + ' && ' + litSay('0.0'), 1000);
  await open();
  await sleep(250);
  const interrupted = frames.slice(beforePaper).find((f) => f.t === 'board' && f.body?.k === 'read');
  ok('点纸面收起，没有停读或跳段', Boolean(closedAtTitle) && await evaluate(reading) && !interrupted, JSON.stringify({ closedAtTitle, interrupted }));
  await press('#reader-next');
  await started(1);
  await press('#cv-hold');

  // 六之二、在读时按住一个字
  const now = (await lit())[0]?.say ?? `${k6 + 1}.0`, [hk, hs] = now.split('.').map(Number);
  const hp = await clausePt(hk, hs);
  const n2 = tts.requests.length;
  await mouse('mouseMoved', hp.x, hp.y);
  await mouse('mousePressed', hp.x, hp.y);
  await sleep(700);
  await mouse('mouseReleased', hp.x, hp.y);
  await sleep(1200);
  const said = tts.requests.slice(n2);
  ok('在读时按住一个字:读停下,田字格浮出来,念这一个字', !(await evaluate(`document.querySelector('#st-pick').hidden`)) && said.length === 1 && /^\p{Script=Han}$/u.test(said[0].text) && (await evaluate(mode)) === '接着读', JSON.stringify({ said: said.map((r) => r.text) }));
  console.log('  ', await shot('4-按住字.png'));
  const held = (await lit())[0]?.say;
  ok('田字格在老师气泡里，没有关闭按钮', await evaluate("document.querySelector('#st-pick').classList.contains('book-bubble') && !document.querySelector('#st-pick .hz').hidden") && !await center('#st-pick-x'));
  await press('#cv-hold');
  ok('点老师只收起查字卡', await evaluate(`document.querySelector('#st-pick').hidden && ${reader}.hidden`));
  await sleep(1600);
  const n3 = tts.requests.length;
  await open();
  await press('#reader-play');
  const resumed = Boolean(await until(reading, 8000)), litNow = await lit();
  ok('再按 ▶:从停下的那一秒接着读这一课,不再合成', resumed && Boolean(held) && litNow[0]?.say === held && tts.requests.length === n3, JSON.stringify({ resumed, held, litNow, said: tts.requests.slice(n3).map((r) => r.text) }));
  await open();
  await sleep(450);
  await press('#reader-play');
  await sleep(500);

  // 七、再说一句:老师看到
  await idle();
  ok('朗读气泡开着时按住签仍能说话，气泡收起', await say('我读完了') && await evaluate(reader + '.hidden'));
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
  await open();
  await press('#reader-next');
  await sleep(300);
  if (!await evaluate(reader + '.hidden')) await press('#cv-hold');
  const cLast = await clausePt(k7, 0);
  await tapAt(cLast.x, cLast.y);
  const rows = await (async () => { for (let t = 0; t < 60000; t += 300) { const r = flows(); if (r.some((x) => x.what === 'early')) return r; await sleep(300); } return flows(); })();
  await evaluate(`Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', window.__ct)`);
  const st = rows.find((r) => r.what === 'stall'), early = rows.find((r) => r.what === 'early');
  ok('进度冻住:记一行 stall、放完记一行 early,带哪一课、看到第几秒', rows.length === 2 && st?.seen === 0.5 && early?.seen === 0.5 && early.end > 3 && early.base.includes('#坐井观天') && early.tutor === T && Boolean(early.thread), JSON.stringify(rows));

  // 九、翻到下一课收起气泡
  await open();
  const nextLesson = await center('#st-next');
  if (nextLesson) {
    await tapAt(nextLesson.x, nextLesson.y);
    await until(`document.querySelector('#st-ttl').textContent !== '坐井观天'`, 15000);
    await sleep(1500);
    const t9 = await topBar();
    ok('翻到下一课收起气泡，顶栏不留播放控件', !t9.extra.length && await evaluate(reader + '.hidden'), JSON.stringify(t9));
  }

  // 十、数学:一道题一块
  if (mathPdf) {
    const M = 'math-tutor', mname = basename(mathPdf);
    const x = await center('#st-x');
    await tapAt(x.x, x.y);
    await until(`!document.querySelector('#stage.on')`, 10000);
    await enterBook(M);
    const mday = async () => (await (await fetch(`${base}/api/kid/conversations/${M}/today`)).json());
    ok('数学老师收下了「我要预习6的乘法口诀」', await say('我要预习6的乘法口诀', mday));
    const mlanded = await until(`document.querySelector('#st-ttl').textContent === '6的乘法口诀' && ${STAGE}?.querySelector('.bk-board')?.dataset.phase === 'ready'`, 25000);
    ok('数学:翻到《6的乘法口诀》', Boolean(mlanded));
    for (let i = 0; i < 80 && (await mday()).messages?.some((m) => m.result === 'running'); i++) await sleep(250);
    await sleep(2500);
    const mix = await bookIndex(wsx.paths.textbooks, cache, mname);
    const mat = bookLesson(mix, '6的乘法口诀');
    const msheets = bookSheets(mat.pages, undefined, bookCut(mix.pages));
    const mzones = await bookZones(wsx.paths.textbooks, cache, mix);
    const mparts = bookReadParts(mat.pages, msheets, zoneBlocks(mat.pages, pickZones(mzones, mat.pages.map((p) => p.n)).pages, mix.layout), mix.layout);
    const m0 = await topBar();
    ok('数学课本一道题一块，顶栏和老师签都不提供朗读', !m0.extra.length && !await evaluate(mode) && mparts.length > 1 && mparts.every((pt) => pt.info.label), JSON.stringify({ m0, labels: mparts.map((pt) => pt.info.label) }));
    const hearProblem = async (k) => {
      const nm = tts.requests.length, point = await clausePt(k, 0, mparts);
      await tapAt(point.x, point.y);
      const done = await until(`${litSay(k + '.all')} && !!${STAGE}?.querySelector('.bk-say g.bk-soft:not(.bk-gone)')`, 20000);
      const sent = tts.requests.slice(nm).map(r => r.text), bar = await topBar();
      ok('轻点只读「' + mparts[k].info.label + '」，读完整题淡淡留着，不弹气泡', done && sent.length === 1 && sent[0] === mparts[k].sents.join('') && !sent[0].includes('\n') && !bar.extra.length && await evaluate(reader + '.hidden'), JSON.stringify(sent));
    };
    ok('算式念成话', mparts.some(pt => pt.sents.join('').includes('等于几')));
    await hearProblem(0);
    console.log('  ', await shot('6-数学一道题.png'));
    if (mparts.length > 1) await hearProblem(1);
    // 算式念成话后也有汉字。按原页「补全口诀」的「补」字框查字。
    const box = bookFind(mat.pages, msheets, '补');
    const point = box && await boxPt(box);
    if (!point) throw new Error('数学课本里找不到「补」字');
    const { x: hx, y: hy } = point, beforePick = frames.length;
    await mouse('mouseMoved', hx, hy); await mouse('mousePressed', hx, hy); await sleep(700); await mouse('mouseReleased', hx, hy);
    await sleep(800);
    const picked = frames.slice(beforePick).find((f) => f.t === 'board' && f.body?.k === 'pick')?.body?.text;
    ok('数学页按住一个字:弹田字格', picked === '补' && await evaluate(`!!document.querySelector('#st-pick[data-kind="tianzige"]:not([hidden]) .hz')`), JSON.stringify({ picked }));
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
