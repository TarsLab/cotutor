#!/usr/bin/env node
/** 用临时 workspace 和本机模型替身验收照片上传、工作台缩略图和孩子从册尾选图、裁剪、圈画、发送。 */
import { tapControl } from './_kid-controls.mjs';
import { probeDir, spawn } from './_guard.mjs';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { QUIET_ARGS } from './_quiet.mjs';
import { liveSend, startChat } from './_live-send.mjs';

const keep = process.argv.includes('--keep');
const shotsAt = process.argv.indexOf('--shots');
const shots = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
const repo = fileURLToPath(new URL('..', import.meta.url));
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 8792;
const cdp = 9334;
const base = `http://127.0.0.1:${port}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (name, cond, detail = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); if (!cond) process.exitCode = 1; };

// ---- 临时 workspace:假 CLI 当老师、端口 8792 ----
const home = probeDir('cotutor-probe-photo-');
const root = join(home, 'ws');
const run = (args, opts = {}) => new Promise((resolve, reject) => { const p = spawn(process.execPath, [join(repo, 'bin', 'cotutor.js'), ...args], { env: { ...process.env, HOME: home, COTUTOR_WORKSPACE: '' }, stdio: 'pipe', ...opts }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('exit', (c) => (c === 0 ? resolve(out) : reject(new Error(out)))); });
await run(['init', 'probe', '--dir', root, '--name', '小探']);
const cfgFile = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
// 老师是假老师(tests/_fake-teacher.ts,逐行吐),serve 经 COTUTOR_BRAIN_ENDPOINT 找它
const { startFakeTeacher } = await import(join(repo, 'tests', '_fake-teacher.ts'));
const teacher = await startFakeTeacher();
cfg.runtimes.default = 'fake';
// 出厂老师写死了 runtime(api):去掉,都走假老师(不然这里叫的是真百炼)
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.runtimes.fake = { api: 'bailian', model: 'fake-stream' };
cfg.server.port = port;
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));

// 老师都走实时:嘴是假百炼,serve 认 COTUTOR_LIVE_ENDPOINT(当百炼配好了)
const { startFakeRealtime } = await import(join(repo, 'tests', '_fake-realtime.ts'));
const mouth = await startFakeRealtime();
const serve = spawn(process.execPath, [join(repo, 'bin', 'cotutor.js'), 'serve', '--workspace', root, '--http'], { env: { ...process.env, HOME: home, COTUTOR_LIVE_ENDPOINT: mouth.endpoint, COTUTOR_BRAIN_ENDPOINT: teacher.baseURL }, stdio: 'ignore', detached: keep });
for (let i = 0; i < 40; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {} await sleep(250); }
const api = async (method, path, body) => { const r = await fetch(base + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };

let browser = null;
try {
  // ---- 传图 → 只带照片发一条 → 假老师看图 ----
  const png = Buffer.from(await (await fetch(`${base}/icon-192.png`)).arrayBuffer());
  const up = await api('POST', '/api/kid/conversations/math-tutor/photos', { image: `data:image/png;base64,${png.toString('base64')}` });
  const photo = up.json?.path;
  ok('传图:201、落 captures/<日期>/<HHMM>-1.png、文件在', up.status === 201 && /^captures\/\d{4}-\d{2}-\d{2}\/\d{4}-1\.png$/.test(photo ?? '') && existsSync(join(root, photo ?? 'x')), JSON.stringify(up.json));
  // 话题都从 activity 开始(2026-11-16):先开一个「聊」,照片接着它发
  await startChat(base, root, 'math-tutor');
  for (let i = 0; i < 80; i++) { const d = (await api('GET', '/api/kid/conversations/math-tutor/today')).json; if (d && !d.pending && d.messages.every((m) => !m.pending)) break; await sleep(250); }
  const sent = await liveSend(base, 'math-tutor', { text: '', photos: [photo], device: 'tablet-landscape' });
  ok('只带照片发一条 → 202', sent.status === 202, JSON.stringify(sent.json));
  let today = null;
  for (let i = 0; i < 80; i++) { today = (await api('GET', '/api/kid/conversations/math-tutor/today')).json; if (today && !today.pending && today.messages.every((m) => !m.pending)) break; await sleep(250); }
  const msg = today?.messages.find((m) => m.job === sent.json?.job);
  ok('孩子的消息记录这张照片', msg?.question === '(拍了一张)' && msg?.photos?.[0] === photo);
  const parentDay = (await api('GET', '/api/conversations/math-tutor/today')).json;
  const pm = parentDay?.index?.messages.find((m) => m.job === sent.json?.job);
  ok('家长记录能打开原图', pm?.photos?.[0] === photo && (await fetch(base + '/api/kid/image?p=' + encodeURIComponent(photo))).ok);

  // ---- Chrome:开老师页 ----
  const url = `${base}/dev?tutor=math-tutor`;
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(home, 'chrome')}`, url], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page' && t.url.startsWith('http'))?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  await send('Runtime.enable');
  const until = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 200) { if (await evaluate(expr)) return true; await sleep(200); } return false; };
  let thumbs = null;
  for (let i = 0; i < 40 && !thumbs; i++) { thumbs = await evaluate(`(() => { const im = document.querySelector('.ask .q .photos img'); return im ? im.getAttribute('src') : null; })()`); if (!thumbs) await sleep(250); }
  ok('家长端那轮的问句下有缩略图', typeof thumbs === 'string' && thumbs.includes('/api/kid/image?p='), String(thumbs));

  // ---- 发照片屏:相册选 2 张 → 第一张裁掉右边、画一笔 → 打一句 → 发一条 ----
  for (let i = 0; i < 80; i++) { const d = (await api('GET', '/api/kid/conversations/math-tutor/today')).json; if (d && !d.pending && d.messages.every((m) => !m.pending)) break; await sleep(250); }
  const icons = await Promise.all([192, 512].map(async n => Buffer.from(await (await fetch(`${base}/icon-${n}.png`)).arrayBuffer())));
  const picks = Array.from({ length: 10 }, (_, i) => join(home, `pick-${i}.png`));
  picks.forEach((file, i) => writeFileSync(file, icons[i % 2]));
  await send('Page.navigate', { url: base });
  await until(`document.querySelector('#tabs [data-tutor="math-tutor"]')?.offsetWidth`);
  await tapControl(send, evaluate, '#tabs [data-tutor="math-tutor"]');
  await until("document.querySelector('.pc.front')?.dataset.tutor === 'math-tutor'");
  await sleep(600);
  await tapControl(send, evaluate, '.pc.front [data-tile="check"]');
  await send('Page.enable');
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  const album = '.bk-blank [data-go="album"]';
  if (!await until(`Boolean(document.querySelector('#st-frame')?.contentDocument?.querySelector('${album}'))`)) throw new Error('作业本末页没有相册按钮 ' + await evaluate(`JSON.stringify({body:document.body.className, subject:document.querySelector('.pc.front')?.dataset.tutor, page:document.querySelector('#st-frame')?.contentDocument?.body.innerText.slice(0,120)})`));
  await sleep(400);
  await tapControl(send, evaluate, album, '#st-frame');
  if (!await until("Boolean(document.querySelector('body > input[type=file][multiple]'))")) throw new Error('点击册尾没有打开相册 ' + await evaluate(`(() => { const f = document.querySelector('#st-frame'), a = f.getBoundingClientRect(), r = f.contentDocument.querySelector('${album}').getBoundingClientRect(); return JSON.stringify([a.toJSON(),r.toJSON(),innerWidth,innerHeight,document.body.className,document.elementFromPoint(a.x+r.x+r.width/2,a.y+r.y+r.height/2)?.id]); })()`));
  await send('DOM.enable');
  const docNode = await send('DOM.getDocument', { depth: -1 });
  const inputNode = await send('DOM.querySelector', { nodeId: docNode.result.root.nodeId, selector: 'body > input[type=file][multiple]' });
  await send('DOM.setFileInputFiles', { nodeId: inputNode.result.nodeId, files: picks });
  ok('选十张时说明数量和上限，可以重新选，尚未进入发送', await until("document.querySelector('#sheet.on #sheet-note')?.textContent.includes('选了 10 张，这次最多发 9 张') && !document.querySelector('#ps.on')"));
  await tapControl(send, evaluate, '#sheet .opts label:first-child');
  const retry = await send('DOM.querySelector', { nodeId: docNode.result.root.nodeId, selector: '#sheet input[multiple]' });
  await send('DOM.setFileInputFiles', { nodeId: retry.result.nodeId, files: picks.slice(0, 6) });
  let opened = null;
  for (let i = 0; i < 40 && !opened; i++) { opened = await evaluate(`(() => { const ps = document.querySelector('#ps'); return ps.classList.contains('on') && document.querySelector('#ps-cv').width > 0 ? { strip: document.querySelectorAll('#ps-strip .t').length } : null; })()`); if (!opened) await sleep(250); }
  ok('相册选六张，预览与已选数量都是六张', opened?.strip === 6 && await evaluate("document.querySelector('#ps-count').textContent === '已选 6 张'"), JSON.stringify(opened));
  const shot = async (name) => { if (!shots) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, `ps-${name}.png`), Buffer.from(r.result.data, 'base64')); };
  await shot('view');
  const tap = (sel) => tapControl(send, evaluate, sel);
  const rect = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().toJSON()`);
  const drag = async (x, y, dx, dy) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, buttons: 1, button: 'left', clickCount: 1 });
    for (const t of [.25, .5, .75, 1]) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + t * dx, y: y + t * dy, buttons: 1, button: 'left' });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx, y: y + dy, buttons: 0, button: 'left', clickCount: 1 });
  };
  await tap('#ps-t-crop');
  await shot('crop');
  const grip = await rect('#ps-crop .se');
  await drag(grip.x + grip.width / 2, grip.y + grip.height / 2, -80, 0);
  await tap('#ps-c-ok');
  const cv = await rect('#ps-cv');
  await tap('#ps-t-pen');
  await drag(cv.x + 20, cv.y + 20, 60, 60);
  ok('裁掉右边后画面变窄，圈画可以撤销', cv.width < .95 * cv.height && await evaluate("!document.querySelector('#ps-p-undo').disabled"));
  await tap('#ps-p-ok');
  await shot('edited');
  const before = (await api('GET', '/api/kid/conversations/math-tutor/today')).json?.messages.length ?? 0;
  await tap('#ps-go');
  let mine = null;
  for (let i = 0; i < 80 && !mine; i++) { const d = (await api('GET', '/api/kid/conversations/math-tutor/today')).json; const m = d?.messages[before]; if (m && !m.pending) mine = m; else await sleep(250); }
  const closed = await evaluate(`!document.querySelector('#ps').classList.contains('on')`);
  ok('六张按一条消息发送并全部落盘', closed && mine?.question === '(拍了 6 张)' && new Set(mine.photos).size === 6 && mine.photos.every((p) => /^captures\/\d{4}-\d{2}-\d{2}\/\d{4}-\d+\.jpg$/.test(p)), JSON.stringify({ closed, q: mine?.question, photos: mine?.photos }));
  const sizes = await evaluate(`Promise.all(${JSON.stringify(mine?.photos ?? [])}.map((p) => new Promise((r) => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.onerror = () => r(null); im.src = '/api/kid/image?p=' + encodeURIComponent(p); })))`);
  ok('只有第一张裁过，六张仍照选择顺序', sizes?.[0] && sizes[0][0] < sizes[0][1] && sizes[0][1] === 192 && sizes.slice(1).every(([w,h], i) => w === h && w === [512,192][i % 2]), JSON.stringify(sizes));
  ws.close();
} catch (err) {
  console.error('✗ 探针出错:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  mouth.close();
  void teacher.close();
  browser?.kill();
  if (keep) { serve.unref(); console.log(`留着:workspace ${root},serve ${base}(pid ${serve.pid},自己 kill)`); }
  else { serve.kill(); await sleep(800); rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
}
