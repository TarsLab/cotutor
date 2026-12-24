#!/usr/bin/env node
/**
 * 统编语文 Apple Pencil 现场验收。Mac 终端执行 node scripts/probe-tongbian-pencil.mjs --lan en0 --open
 * iPad Safari 扫码，按屏幕提示逐册完成。30 分钟或末册完成后关闭，Ctrl+C 也可提前停。
 * 仅开放临时家庭的孩子页和语文实时连接，教师与语音都在本机模拟。默认只监听回环，演练不能写入真机报告。
 * 真实设备还需持笔人确认。用户代理、指针类型与可信事件只能辅助判断，网页没有硬件身份证明能力。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, X509Certificate } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createServer as secureServer } from 'node:https';
import { BlockList, isIPv4 } from 'node:net';
import { homedir, networkInterfaces } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { pencilPage } from './_tongbian-pencil.mjs';
import { isKidPath } from '../src/app/http/access.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { lessonName, bookCut, bookSheets } from '../src/chalk/index.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { qrSvg } from '../src/ui/shared/qr-svg.ts';

const { values } = parseArgs({
  options: {
    lan: { type: 'string' },
    open: { type: 'boolean' },
    book: { type: 'string', multiple: true },
    out: { type: 'string' },
  },
});
const lan = values.lan !== undefined;
const maxSeconds = 1800;
process.env.COTUTOR_PROBE_TIMEOUT = String(maxSeconds + 10);
const { probeDir } = await import('./_guard.mjs');
const { pageService } = await import('./_page-service.mjs');
const lib = fileURLToPath(new URL('../../cotutor-textbook/', import.meta.url));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const pdfs = json(join(lib, 'books.json'));
const packs = json(join(lib, 'docs/分块清单.json')).books;
const sha = (data) => createHash('sha256').update(data).digest('hex');
const token = () => randomBytes(24).toString('base64url');
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve(values.out ?? join(lib, 'Screenshot/语文分块/云端实测/ApplePencil'), runId);
const samples = {
  一上: ['10-格13', '上'],
  一下: ['3-格2', '春'],
  二上: ['3-格6', '条'],
  二下: ['3-格2', '诗'],
  三上: ['26-格3', '相'],
  三下: ['40-量1', '观察发芽'],
  四上: ['38-格2', '白色'],
  四下: ['12-格1', '山林'],
  五上: ['12-量1-1-1-1', '春天气候温和'],
  五下: ['27-格0', '上山'],
  六上: ['29-量1', '长征'],
  六下: ['18-量1', '年年有余'],
};
const selected = values.book ?? Object.keys(samples);
assert.ok(selected.every((s) => Object.hasOwn(samples, s)) && new Set(selected).size === selected.length, '册次无效');
function* regions(p) {
  yield* p.regions ?? [];
  for (const z of p.zones ?? p.children ?? []) yield* regions(z);
}
const results = [];
let sample;
async function prepare() {
  const slug = selected[results.length],
    [id, answer] = samples[slug];
  const b = pdfs.find((p) => p.key === '小学/语文/统编版/' + slug[0] + '年级' + slug[1] + '册');
  const pack = packs.find((p) => p.key === b.key);
  const pdf = join(lib, b.file),
    raw = readFileSync(join(lib, pack.file));
  assert.equal(sha(raw), pack.sha256);
  assert.equal(sha(readFileSync(pdf)), b.sha256);
  assert.equal(pack.source, b.sha256);
  const { pages, lessons } = JSON.parse(raw).content;
  const p = pages.find((p) => [...regions(p)].some((r) => r.id === id));
  const region = [...regions(p)].find((r) => r.id === id);
  assert.ok(region.kind === 'write' && region.cell !== 'model');
  const title = lessonName(
    lessons,
    lessons.find((l) => l.pages[0] <= p.page && p.page <= l.pages[1] && !l.part),
  );
  const dir = probeDir('cotutor-pencil-stage-');
  const service = await pageService(dir, { sandbox: true, chineseTextbook: pdf, textbookPreset: false, audioMs: 180 });
  try {
    const root = join(dir, 'service', '.sandbox', 'ws');
    const imported = await fetch(service.base + '/api/parent/books/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw,
    });
    assert.equal(imported.status, 200, await imported.text());
    const ws = loadWorkspace(root);
    const index = await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), basename(pdf));
    const lesson = bookLesson(index, title);
    const sheets = bookSheets(lesson.pages, undefined, bookCut(index.pages));
    const i = sheets.findIndex((s) => s.n === p.page);
    const aspect = lesson.pages[i].h / lesson.pages[i].w;
    const y = Math.max(0, sheets[i].top + ((region.box[1] + region.box[3]) * aspect) / 2 - 320);
    await rememberBook({ root }, basename(pdf), title, new Date(), [0, y, 1000, y + 640]);
    const info = { slug, answer, title, source: b.sha256, pack: pack.sha256, printed: p.name, cell: p.page + '.' + id };
    const ui = { ...info, i, aspect, box: region.box, lan, index: results.length + 1, count: selected.length, nonce: token() };
    console.log(slug, title, '印刷第' + p.name + '页，待手写');
    return { service, root, info, ui };
  } catch (e) {
    await service.close();
    throw e;
  }
}

const isPrivate = (ip) => isIPv4(ip) && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
const subnet = new BlockList();
let host = '127.0.0.1',
  name = host,
  tls;
if (lan) {
  const addr = networkInterfaces()[values.lan]?.find((a) => !a.internal && isPrivate(a.address));
  assert.ok(addr?.cidr, '请指定连接 iPad 所在私有网络的网卡，如 --lan en0');
  host = addr.address;
  subnet.addSubnet(host, Number(addr.cidr.split('/')[1]));
  const dir = join(homedir(), '.config', 'cotutor', 'certs');
  tls = { cert: readFileSync(join(dir, 'cert.pem')), key: readFileSync(join(dir, 'key.pem')) };
  const cert = new X509Certificate(tls.cert);
  name = execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim().toLowerCase() + '.local';
  assert.ok(
    /^[a-z\d-]+\.local$/.test(name) && cert.checkHost(name) && Date.parse(cert.validTo) > Date.now(),
    '请检查 cotutor 本机 HTTPS 证书',
  );
}
const server = lan ? secureServer(tls) : createServer();
const sockets = new Set();
const qrDir = probeDir('cotutor-pencil-pair-');
const qrFile = join(qrDir, '扫码.html');
const cookie = 'pencil-' + token().slice(0, 8) + '=' + token();
let ticket = token(),
  origin,
  owner,
  authority,
  busy = false,
  stopping = false;
const authorized = (req) => owner && req.socket.remoteAddress === owner && req.headers.cookie?.split(/; */).includes(cookie);
function allowed(req) {
  const addr = req.socket.remoteAddress;
  return (
    req.headers.host === authority &&
    (lan ? isPrivate(addr) && subnet.check(addr) : addr === host) &&
    (!req.headers.origin || req.headers.origin === origin) &&
    (req.method === 'GET' || req.headers.origin === origin)
  );
}
async function packet(req) {
  const chunks = [];
  let length = 0;
  for await (const b of req) {
    length += b.length;
    assert.ok(length < 8192);
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

function ipad(req, device) {
  const ua = req.headers['user-agent'] ?? '';
  return (
    /(?:iPad|Macintosh)/.test(ua) &&
    /Version\/[\d.]+.*Safari\//.test(ua) &&
    !/(?:CriOS|FxiOS|EdgiOS|Chrome|Android|Headless)/.test(ua) &&
    device?.touch > 1 &&
    ['MacIntel', 'iPad'].includes(device.platform) &&
    !device.webdriver &&
    device.secure === true &&
    device.attested === true
  );
}

// 只能读取当前一次临时会话的老师回执。任务号不作为路径的一部分，直接在独立目录中查找。
async function verify(req, record) {
  const { root, info, ui } = sample;
  assert.equal(record.nonce, ui.nonce);
  if (lan) assert.ok(ipad(req, record.device));
  const { strokes, pen, moves, reopened, cell, rotated, returned, erase, submit, inside } = record;
  assert.ok(Number.isInteger(strokes) && strokes > 0 && strokes <= 160 && strokes === reopened);
  assert.ok(!lan || (strokes === pen && Number.isSafeInteger(moves) && moves > 0 && record.trusted === true));
  assert.ok([rotated, returned, inside, erase, submit].every((v) => v === true) && cell === info.cell);
  const folder = join(root, 'conversations', 'chinese-tutor');
  const names = readdirSync(folder);
  const log = names.find((n) => n === record.date + '.' + record.thread + '.brain.jsonl');
  const task = names.find((n) => n === record.date + '.' + record.job + '.run.json');
  assert.ok(log && task);
  const brain = JSON.parse(readFileSync(join(folder, log), 'utf8').trim().split('\n').at(-1));
  const run = json(join(folder, task));
  assert.ok(brain.ok && brain.model === 'fake-stream' && run.boards.length === 1);
  assert.deepEqual(brain.user.boards, run.boards);
  const path = resolve(root, run.boards[0]);
  assert.ok(path.startsWith(root + '/'));
  const jpg = readFileSync(path);
  assert.ok(jpg.length > 1000 && jpg[0] === 255 && jpg[1] === 216);
  const result = {
    ...info,
    at: new Date().toISOString(),
    strokes,
    reopened,
    pen,
    moves,
    rotated,
    returned,
    inside,
    submit,
    erase,
    boardSha256: sha(jpg),
  };
  if (lan) {
    mkdirSync(output, { recursive: true, mode: 0o700 });
    writeFileSync(join(output, info.slug + '-交卷.jpg'), jpg, { mode: 0o600 });
    const entries = [...results, result];
    const report = {
      at: result.at,
      platform: record.device.platform,
      confirmedByWriter: true,
      trustedPen: true,
      mode: 'iPad Safari · 持笔人确认 Apple Pencil',
      completed: entries.length,
      all12: entries.length === 12,
      results: entries,
    };
    writeFileSync(join(output, '真机手写.json'), JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  }
  results.push(result);
  console.log(lan ? '真机验收' : '仅回环演练', info.slug, '已核对', strokes, '笔，交卷、重开和擦除一致');
}

const pair = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{max-width:540px;margin:12vh auto;padding:20px;font:18px/1.65 system-ui;color:#16453a}button{padding:14px;background:#146453;color:white;font:inherit;border-radius:12px;border:0}</style>
<h1>语文 · 手写验收</h1><p>请用手指打开标出的格子，用 Apple Pencil 在下面的白板里作答。写完点书上空白处收起，转屏再转回，交给老师，再打开同一格擦除。</p>
<p>本机临时家庭，模拟老师。验收图和笔数只保存在本机。请勿书写姓名等私人信息。</p>
<button>${lan ? '确认我正在 iPad Safari 上使用 Apple Pencil' : '本机演练，不计入真机结果'}</button>
<script>
const ticket=location.hash.slice(1); history.replaceState(null,'','/pair');
document.querySelector('button').onclick=async e=>{
 const d={touch:navigator.maxTouchPoints,platform:navigator.platform,webdriver:navigator.webdriver,secure:isSecureContext,attested:e.isTrusted};
 const r=await fetch('/pair',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket,d})});
 if(r.ok){sessionStorage.setItem('attested',String(d.attested));location.replace('/')}
 else document.querySelector('p').textContent='请用 iPad Safari 重新扫码。二维码仅限一次。';
};
</script></html>`;
// 先退出课本页，避免下一册准备时旧页面仍在轮询或重连。
const review = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:12vh auto;max-width:560px;padding:20px;font:18px/1.6 system-ui;color:#16453a">
<h2>语文 · 手写验收</h2><p>正在整理手写记录，请稍候。</p>
<button hidden style="font:inherit;padding:10px">重试本册</button>
<script>
const {kind,record}=JSON.parse(sessionStorage.getItem('pencil-review'));
const msg=document.querySelector('p'),button=document.querySelector('button');
async function confirmPage(retry){
 button.hidden=true;
 msg.textContent=retry?'正在重新准备本册。':'正在核对模拟老师收到的交卷图。';
 try{
  // 让刚退出的孩子页先发完最后一批播放记录。
  await new Promise(resolve=>setTimeout(resolve,400));
  const r=await fetch(retry?'/retry':'/finish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(record)});
  if(!r.ok)throw Error('未通过');
  const key='cotutor-pencil-'+record.nonce;
  try {
   indexedDB.deleteDatabase(key);
   for(const k of Object.keys(localStorage))if(k.startsWith(key+'/'))localStorage.removeItem(k);
  }catch{}
  if((await r.json()).done)msg.textContent='${lan ? selected.length + ' 册手写已完成，验收图保存在 Mac 上。' : '回环演练完成，未生成真机验收记录。'}';
  else location.replace('/');
 }catch{
  msg.textContent='记录未通过检查。请重试本册，或在 Mac 终端查看原因。';
  button.hidden=false;
 }
}
button.onclick=()=>confirmPage(true);
confirmPage(kind==='retry');
</script></body></html>`;
async function handle(req, res) {
  res.setHeader('cache-control', 'no-store');
  res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('referrer-policy', 'same-origin');
  res.setHeader('x-frame-options', 'SAMEORIGIN');
  res.setHeader('content-security-policy', "frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
  const end = (status, msg = '') => {
    res.statusCode = status;
    res.end(msg);
  };
  if (!allowed(req)) return end(403);
  if (req.url === '/pair' && ticket) {
    if (req.method === 'GET') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return end(200, pair);
    }
    if (req.method === 'POST') {
      const data = await packet(req);
      if (!ticket || data.ticket !== ticket || (lan && !ipad(req, data.d))) return end(403);
      owner = req.socket.remoteAddress;
      ticket = null;
      rmSync(qrFile, { force: true });
      res.setHeader('set-cookie', cookie + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxSeconds + (lan ? '; Secure' : ''));
      return end(204);
    }
  }
  if (!authorized(req)) return end(403);
  if (busy || !sample) return end(409);
  if (req.url === '/review' && req.method === 'GET') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return end(200, review);
  }
  if (req.method === 'POST' && ['/finish', '/retry'].includes(req.url)) {
    busy = true;
    try {
      const record = await packet(req);
      if (record.nonce !== sample.ui.nonce) return end(409);
      if (req.url === '/finish') await verify(req, record);
      const done = results.length === selected.length;
      for (const socket of sockets) socket.destroy();
      await sample.service.close();
      sample = null;
      if (!done) sample = await prepare();
      end(200, JSON.stringify({ done }));
      if (done) {
        if (lan) console.log('结果', output);
        setTimeout(stop, 1500);
      }
    } finally {
      busy = false;
    }
    return;
  }
  const p = req.url.split('?')[0];
  if (
    !isKidPath(p) ||
    /\\|%2[ef]|%5c|\.\./i.test(p) ||
    ['/api/auth', '/api/health', '/sw.js'].includes(p) ||
    !['GET', 'POST', 'PUT'].includes(req.method) ||
    (req.method !== 'GET' &&
      !/^\/api\/kid\/(?:enter|leave|log|voice-diag|conversations\/chinese-tutor\/(?:play|preview)|textbook\/(?:cover|board|progress))$/.test(
        p,
      ))
  )
    return end(404);
  if (p === '/') {
    // 录像队列跟随临时家庭。上一册退出时待确认的片段不送到下一册。
    const html = (await (await fetch(sample.service.base + '/')).text()).replaceAll('cotutor-play', 'cotutor-pencil-' + sample.ui.nonce);
    res.setHeader('content-type', 'text/html; charset=utf-8');
    const hook = '<script>(' + pencilPage.toString() + ')(' + JSON.stringify(sample.ui).replaceAll('<', '\\u003c') + ')</script>';
    return end(
      200,
      html.replace(/<meta charset="utf-8">/i, (h) => h + hook),
    );
  }
  const target = new URL(sample.service.base);
  const upstream = request(
    {
      host: '127.0.0.1',
      port: target.port,
      path: req.url,
      method: req.method,
      headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
    },
    (r) => {
      res.statusCode = r.statusCode;
      res.setHeader('content-type', r.headers['content-type'] ?? 'application/octet-stream');
      r.pipe(res);
    },
  );
  upstream.on('error', () => res.destroy());
  req.pipe(upstream);
}
server.on('request', (req, res) =>
  handle(req, res).catch((e) => {
    console.warn('验收未完成', e.message);
    if (!res.headersSent) res.writeHead(422);
    res.end();
  }),
);
server.on('upgrade', (req, socket, head) => {
  if (!sample || busy || !allowed(req) || !authorized(req) || req.headers.origin !== origin || req.url !== '/api/live/chinese-tutor/ws')
    return socket.destroy();
  const bridge = request({
    host: '127.0.0.1',
    port: new URL(sample.service.base).port,
    path: req.url,
    headers: {
      upgrade: 'websocket',
      connection: 'Upgrade',
      'sec-websocket-version': '13',
      'sec-websocket-key': req.headers['sec-websocket-key'] ?? '',
    },
  });
  bridge.on('error', () => socket.destroy());
  bridge.on('response', () => socket.destroy());
  bridge.on('upgrade', (reply, peer, extra) => {
    sockets.add(socket);
    socket.on('close', () => {
      sockets.delete(socket);
      peer.destroy();
    });
    peer.on('close', () => socket.destroy());
    peer.on('error', () => socket.destroy());
    socket.on('error', () => peer.destroy());
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
        reply.headers['sec-websocket-accept'] +
        '\r\n\r\n',
    );
    if (head.length) peer.write(head);
    if (extra.length) socket.write(extra);
    socket.pipe(peer).pipe(socket);
  });
  bridge.end();
});
async function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  server.closeAllConnections();
  for (const socket of sockets) socket.destroy();
  rmSync(qrDir, { recursive: true, force: true });
  await sample?.service.close();
}
try {
  sample = await prepare();
  await new Promise((ok, no) => {
    server.once('error', no);
    server.listen(0, host, ok);
  });
  authority = name + ':' + server.address().port;
  origin = (lan ? 'https' : 'http') + '://' + authority;
  const url = origin + '/pair#' + ticket;
  const qr = qrSvg(url);
  assert.ok(qr);
  writeFileSync(
    qrFile,
    `<!doctype html><meta charset="utf-8"><title>手写验收</title>
  <main style="margin:5vh auto;text-align:center;max-width:440px;font:18px/1.6 system-ui"><h1>语文 · 手写验收</h1>
  <p>${lan ? 'iPad 接入与 Mac 相同的 Wi-Fi，使用 Safari 扫码进入。' : '仅供本机演练，不接受真机结果。'}</p>${qr}
  <p><a href="${url}" rel="noreferrer">打开一次性入口</a></p><p>请勿转发。30 分钟后自动关闭。</p></main>`,
    { mode: 0o600 },
  );
  console.log('本机扫码页', qrFile);
  if (values.open) execFileSync('open', [qrFile]);
  setTimeout(stop, maxSeconds * 1000).unref();
} catch (e) {
  await stop();
  throw e;
}
