#!/usr/bin/env node
/**
 * 英语书、口语课和英语作业的浏览器验收。临时家里放一张以前拍的页，以假老师、假看图和假百炼验末页拍照、
 * 认字圈题、给老师看、老师签旁的朗读气泡（读完一块、换下一块、按住单词看词卡），再从口语课打开同一本（没有朗读），翻旧页、开口练习与拍新页热身。
 * 用法:node scripts/probe-photo-page.mjs [--photo <作业照片>] [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROBE_WAV, QUIET_ARGS } from './_quiet.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const photo = resolve(opt('--photo') ?? join(repo, 'grades', 'grade-2', 'agents', 'math-tutor', 'activities', '例子图', '疏散图-填错.jpg'));
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9361;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };
const tmp = probeDir('cotutor-probe-photo-page-');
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
const { startFakeTts } = await import(join(repo, 'tests', '_fake-tts.ts'));
// 假配音:解得开的 WAV,每个字的时间照字数排(朗读的底色照它走)
const tts = await startFakeTts({ wav: PROBE_WAV });
process.env.COTUTOR_TTS_ENDPOINT = tts.url;

// 假看图:这一张认出一道第 3 题(框住整张)和 (1) 那一行
const LINES = [
  '{"text":"jam","kind":"word","box":[555,420,625,460],"pick":true}',
  '{"full": "2.下面是某小学一层安全疏散示意图。", "box": [50, 45, 540, 90]}',
  '{"full": "(1)心理辅导室的东面有(美术教室)和(楼梯)。", "box": [64, 638, 700, 686]}',
  '{"question": "3", "box": [40, 30, 980, 900]}',
  // 英语课本页的两个栏目:对话一句、单词一排(▶ 朗读一个栏目一块)
  '{"full": "Hello! I am Mia.", "box": [60, 730, 500, 760]}',
  '{"full": "tall short", "box": [60, 800, 400, 840]}',
  '{"part": "Let\'s talk", "box": [40, 700, 980, 775]}',
  '{"part": "Let\'s learn", "box": [40, 785, 980, 880]}',
];
const look = async (o) => { o.onDelta?.(`${LINES.join('\n')}\n`); return { ok: true, text: LINES.join('\n'), ms: 5 }; };

const fake = await startFakeRealtime();
fake.audioMs = 300;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
process.env.COTUTOR_LIVE_ENDPOINT = fake.endpoint;
const wsRoot = join(tmp, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.live = { voices: { 'english-tutor': 'Theo Calm' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const wsx = loadWorkspace(wsRoot);
const previous = new Date();
previous.setDate(previous.getDate() - 1);
const { localDate } = await import(join(repo, 'src', 'shared', 'time.ts'));
const oldDay = join(wsx.paths.vault, '英语书', '英语', localDate(previous));
mkdirSync(oldDay, { recursive: true });
copyFileSync(photo, join(oldDay, '上一页.jpg'));
let now = new Date();
const ctx = createContext(wsx, { look, now: () => now });
await ctx.reload();
const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const T = 'english-tutor';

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
  const STAGE = `document.querySelector('#st-frame')?.contentDocument`;
  const stageEval = (js) => evaluate(`(() => { const d = ${STAGE}; if (!d) return null; return (${js})(d, document.querySelector('#st-frame').getBoundingClientRect()); })()`);
  const center = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
  const day = async (tutor = T) => (await (await fetch(`${base}/api/kid/conversations/${tutor}/today`)).json());
  const idle = async () => { for (let i = 0; i < 60 && (await day()).pending; i++) await sleep(250); };
  const say = async (text) => {
    const n0 = (await day()).messages?.length ?? 0;
    for (let k = 0; k < 3; k++) {
      fake.kidTexts.push(text);
      const h = await center('#cv-hold');
      await mouse('mouseMoved', h.x, h.y);
      await mouse('mousePressed', h.x, h.y);
      await sleep(1200);
      await mouse('mouseReleased', h.x, h.y);
      for (let i = 0; i < 20; i++) { if (((await day()).messages?.length ?? 0) > n0) return true; await sleep(250); }
      fake.kidTexts.length = 0;
    }
    return false;
  };
  const pageState = () => stageEval(`(d) => ({ phase: d.querySelector('.bk-board')?.dataset.phase ?? null, pages: d.querySelectorAll('.bk-page').length, rings: d.querySelectorAll('.bk-ring').length, inks: d.querySelectorAll('.bk-ink path').length })`);

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });

  // 首页从英语书进册
  await send('Page.navigate', { url: `${base}/` });
  // 先点英语页签换到老师那一页,再用鼠标点他的方砖
  await until(`Boolean(document.querySelector('[data-tutor="english-tutor"]'))`);
  await evaluate(`document.querySelector('#tabs .tab[data-tutor="english-tutor"]').click(), true`);
  await until(`document.querySelector('.pc[data-tutor="english-tutor"]').classList.contains('front')`, 5000);
  await sleep(800);
  const tap = async (selector) => { const at = await center(selector); if (!at) throw new Error(selector); await tapAt(at.x, at.y); };
  const upload = async (file = photo) => {
    const at = await stageEval(`(d, f) => { const r = d.querySelector('.bk-blank [data-go="album"]').getBoundingClientRect(); return { x: f.x + r.x + r.width / 2, y: f.y + r.y + r.height / 2 }; }`);
    await tapAt(at.x, at.y);
    if (!await until(`document.querySelector('body > input[type=file]:not([capture])') !== null`)) throw new Error('相册没有打开 ' + JSON.stringify(at));
    const doc = await send('DOM.getDocument');
    const input = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: 'body > input[type=file]:not([capture])' });
    await send('DOM.setFileInputFiles', { nodeId: input.result.nodeId, files: [file] });
    await until(`document.querySelector('#ps.on #ps-go') && !document.querySelector('#ps-go').disabled`);
    // 检查作业这段要验老师按词框圈题，预览里先关掉直接给答案。
    if (await evaluate("document.querySelector('#ps-direct').checked")) await tap('#ps-direct');
    await tap('#ps-go');
  };
  const paper = `${STAGE}?.querySelector('.bk-blank b')`;
  await tap('.pc.front [data-tile="textbook"]');
  ok('课本直接打开英语书，末页拍照', await until(`${paper}?.textContent === '把今天学的那一页拍进来'`));
  const door = (await day()).thread;
  console.log('  ', await shot('1-英语书.png'));
  await upload();
  ok('拍的照片接到旧页后面，白纸仍在最后', await until(`${paper}?.textContent === '接着拍下一页' && ${STAGE}.querySelectorAll('.bk-page').length === 2`));
  await idle();

  // 三、孩子说讲题吧:老师的动作念完那一句落上
  ok('孩子按住说「讲题吧」:收下了', await say('讲题吧'));
  const ringed = await until(`(() => { const d = ${STAGE}; return d && d.querySelectorAll('.bk-ring').length === 1; })()`, 25000);
  ok('老师的动作落下:「心理辅导室」圈上了', Boolean(ringed), JSON.stringify(await pageState()));
  await idle();
  // 「请 圈」写在第二句后面:那一句念完(或嘴静下来 5 秒)才落,笔这时才落得下
  await sleep(6000);
  console.log('  ', await shot('3-看第3题.png'));

  // 直接从显示出来的照片量落点，才能抓到舞台把原图像素又套在千分比词框上的回归。
  const photoPoint = (x, y) => stageEval(`(d, f) => {
      const r = [...d.querySelectorAll('.bk-page')].map(e => e.getBoundingClientRect()).sort((a,b) => a.top - b.top).at(-1);
      return { x: f.x + r.x + r.width * ${x}, y: f.y + r.y + r.height * ${y} };
  }`);
  /** 按住照片上的这一点(长按看字卡;轻点不弹) */
  const holdPhoto = async (x, y) => {
    let pt = await photoPoint(x, y);
    if (pt.y < 90 || pt.y > 720) {
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 400, deltaX: 0, deltaY: Math.round(pt.y - 400) });
      await sleep(500); pt = await photoPoint(x, y);
    }
    await mouse('mouseMoved', pt.x, pt.y); await mouse('mousePressed', pt.x, pt.y); await sleep(700); await mouse('mouseReleased', pt.x, pt.y);
  };
  await holdPhoto(.59, .44);
  const hit = await until("document.querySelector('#st-pick:not([hidden]) .pk-wd')?.dataset.w === 'jam'", 2500);
  ok('按显示尺寸按住词框里的词，弹出对应英文词卡', hit);
  if (hit) await tap('#st-pick-x');
  await holdPhoto(.80, .53);
  await sleep(350);
  ok('按住词旁的空白处保持收卡', await evaluate("document.querySelector('#st-pick').hidden"));
  const doubleTap = async pt => {
    for (let i = 0; i < 2; i++) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(65);
    }
    await sleep(420);
  };
  const width = () => stageEval("d => d.querySelector('.bk-page').getBoundingClientRect().width");
  const originalWidth = await width();
  await doubleTap(await photoPoint(.59, .44));
  const enlarged = await width();
  await holdPhoto(.59, .44);
  const zoomHit = await until("document.querySelector('#st-pick:not([hidden]) .pk-wd')?.dataset.w === 'jam'", 2500);
  ok('双击放大两倍后，原图上的同一个词仍能按住看卡', enlarged > originalWidth * 1.9 && zoomHit);
  if (zoomHit) await tap('#st-pick-x');
  await doubleTap(await photoPoint(.59, .44));

  // 四、笔画一道,给老师看:先交窗里的图,再发交了
  const pen = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
  await pen('mousePressed', 500, 420);
  for (let i = 1; i <= 10; i++) { await pen('mouseMoved', 500 + i * 22, 420 + (i % 2) * 6); await sleep(16); }
  await pen('mouseReleased', 720, 420);
  await sleep(900);
  const go = await center('#st-go');
  ok('画了一笔:「给老师看」出现', (await pageState()).inks === 1 && Boolean(go), JSON.stringify(await pageState()));
  console.log('  ', await shot('4-动了笔.png'));
  const n0 = frames.length;
  if (go) await tapAt(go.x, go.y);
  await sleep(1500);
  const after = frames.slice(n0);
  const shotAt = after.findIndex((f) => f.t === 'board' && f.body?.k === 'shot');
  const sendAt = after.findIndex((f) => f.t === 'send' && f.body?.action === 'submit');
  ok('给老师看:先交窗里的图(base 作业),再发一条交了', shotAt >= 0 && sendAt > shotAt && after[shotAt].body.base === '作业', JSON.stringify(after.map((f) => `${f.t}:${f.body?.k ?? f.body?.action ?? ''}`)));

  // 五、英语「课本」头上 read: aloud。一个栏目一块，读完在老师签旁选下一块。
  await idle();
  const noTop = "![...document.querySelectorAll('#stage .top button')].some(b => b.offsetWidth && !['st-x','st-prev','st-next','st-toc'].includes(b.id))";
  const mode = "document.querySelector('#cv-hold').dataset.reader";
  const reader = "document.querySelector('#st-reader')";
  const playing = `${mode} === '朗读中' && ${reader}.hidden`;
  const done = `!${reader}.hidden && ${reader}.querySelector('.bubble-say')?.textContent === '读完啦！' &&
    document.querySelector('#reader-again')?.offsetWidth && !document.querySelector('#reader-speeds')?.offsetWidth`;
  ok('英语书从老师签打开朗读，顶栏不放播放控制', await until(`${noTop} && ${mode} === '朗读'`));
  await tap('#cv-hold');
  await tap('#reader-speeds [data-r="1.25"]');
  ok('拍照的英语书记在英语课本倍速里', await until("localStorage.getItem('cotutor.kid.preference.enRate') === '1.25'"));
  ok('朗读两边的箭头读作「上一块」「下一块」', await until(`!${reader}.hidden && document.querySelector('#reader-prev')?.getAttribute('aria-label') === '上一块' && document.querySelector('#reader-next')?.getAttribute('aria-label') === '下一块'`));
  await tap('#reader-play');
  ok('读「Let\'s talk」这一块，底色铺在读的那句上', await until(`${playing} && !!${STAGE}?.querySelector('.bk-say g:not(.bk-gone)')`) && tts.requests.at(-1)?.text === 'Hello! I am Mia.', JSON.stringify(tts.requests.at(-1)));
  ok('读完这一块整块淡淡留着，可以再听一遍或读下一块', await until(`${done} && ${STAGE}?.querySelector('.bk-say g.bk-soft:not(.bk-gone)') && document.querySelector('#reader-next')?.innerText.trim() === '下一块'`, 20000));
  await sleep(450);
  console.log('  ', await shot('4a-读完一块.png'));
  await tap('#reader-next');
  ok('读下一块，单词一个一个念', await until(playing) && tts.requests.at(-1)?.text === 'tall, short', JSON.stringify(tts.requests.at(-1)));
  ok('读完最后一块只给「再听一遍」', await until(`${done} && !document.querySelector('#reader-next')?.offsetWidth`, 20000));
  await tap('#cv-hold');
  await holdPhoto(.09, .82);
  ok('按住 tall:词卡下面按自然拼读拆成 t · all', await until(`[...document.querySelectorAll('#st-pick:not([hidden]) .pk-ph span')].map(x => x.textContent).join('·') === 't·all'`, 3000), await evaluate(`document.querySelector('#st-pick')?.innerText`));
  console.log('  ', await shot('4b-朗读词卡.png'));
  const readCalls = tts.requests.length, originalInk = (await pageState()).inks;
  await tap('.pk-ph button:last-child');
  ok('点 all 只重写这一组字母', await until("document.querySelectorAll('.pk-wd .lt:not(.dim)').length === 3 && document.querySelector('.pk-ph button:last-child').ariaPressed === 'true'"));
  await tap('.pk-wd > .pk-actions button:last-child');
  ok('独立试写纸只有空白四线三格和操作按钮', await until("document.querySelectorAll('.pk-pad[open] .grid line').length === 4 && !document.querySelector('.pk-pad .lt, .pk-pad .pk-ph, .pk-pad text, .pk-pad path')"));
  const writeAt = await center('.pk-pad svg');
  await pen('mousePressed', writeAt.x, writeAt.y - 90);
  await pen('mouseMoved', writeAt.x, writeAt.y + 20);
  await pen('mouseReleased', writeAt.x, writeAt.y + 20);
  ok('独立试写一笔，原件上没有新增笔迹', await until("document.querySelectorAll('.pk-pad .pk-ink path').length === 1") && (await pageState()).inks === originalInk);
  console.log('  ', await shot('4c-独立试写.png'));
  await tap('.pk-pad .pk-actions button:first-child');
  await tap('.pk-pad .pk-actions button:last-child');
  ok('撤笔回到当前词卡，没有新增配音', await until("!document.querySelector('.pk-pad[open], .pk-pad .pk-ink path') && document.querySelector('.pk-wd')?.dataset.w === 'tall'") && tts.requests.length === readCalls);
  if (!(await evaluate(`document.querySelector('#st-pick').hidden`))) await tap('#st-pick-x');

  // 在口语课翻到刚才在英语书里见过的旧页，翻页只记住窗的位置。
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  fake.kidText = '';
  const nc = fake.conns.length;
  await evaluate(`document.querySelector('#tabs [data-tutor="english-tutor"]').click()`);
  await until(`document.querySelector('.pc[data-tutor="english-tutor"].front')`);
  await sleep(700);
  await tap('.pc.front [data-tile="talk"]');
  ok('口语课打开同一本，两张照片都在', await until(`${paper} && ${STAGE}.querySelectorAll('.bk-page').length === 2`));
  await sleep(1600);
  ok('口语课没有朗读入口，跟读由老师带', await evaluate(`${noTop} && !${mode} && ${reader}.hidden`));
  const oral = (await day()).thread;
  const replies = async () => (await day()).messages.filter((m) => m.thread === oral && m.reply);
  await tap('#st-toc');
  await until(`document.querySelector('#hwk.on .c')`);
  await tap('#hwk .c');
  ok('只翻旧页时老师安静', await until(`document.querySelector('#st-ttl small') && !document.querySelector('#hwk.on')`) && oral !== door && !(await replies()).length);
  fake.kidTexts.push('练这页');
  ok('孩子开口练这页才有第一轮', await until(`(async () => (await (await fetch('/api/kid/conversations/english-tutor/today')).json()).messages.some(m => m.thread === ${JSON.stringify(oral)} && m.question === '练这页' && m.reply))()`));
  await idle();
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  now = new Date(now.getTime() + 3 * 3_600_000);
  await evaluate(`document.querySelector('#tabs [data-tutor="english-tutor"]').click()`);
  await until(`document.querySelector('.pc[data-tutor="english-tutor"].front')`);
  await sleep(700);
  await tap('.pc.front [data-tile="talk"]');
  await until(`Boolean(${paper})`);
  const nextOral = (await day()).thread;
  ok('超过续话题时限，重新进册仍等孩子开口', nextOral !== oral && !(await day()).messages.some(m => m.thread === nextOral && m.reply));
  await upload();
  const conn = () => fake.conns.slice(nc).at(-1);
  const said = () => conn()?.responses.map((r) => r?.instructions ?? '') ?? [];
  const warm = await (async () => { for (let i = 0; i < 100; i++) { if (said().some((x) => x.includes('我先来:duck!'))) return true; await sleep(200); } return false; })();
  const opening = await day();
  ok('口语课一交照片就带完整热身，嘴一直听', warm && conn()?.session.turn_detection?.type === 'server_vad', JSON.stringify(said()));
  const turn = await until(`document.querySelector('#cv-hold').dataset.voice === 'turn'`, 20000);
  ok('请他说的那句念完:按钮「轮到你说」,服务端不往下念', Boolean(turn) && !said().some((x) => x.includes('小声一点')), JSON.stringify(said()));
  console.log('  ', await shot('5-口语课轮到你.png'));
  const jobs = (d) => d.messages.filter((m) => m.thread === opening.thread).map((m) => m.job).join(',');
  const beforeDuck = jobs(await day('english-tutor'));
  fake.kidTexts.push('duck');
  const next = await (async () => { for (let i = 0; i < 100; i++) { if (said().some((x) => x.includes('小声一点'))) return true; await sleep(200); } return false; })();
  const afterDuck = await day('english-tutor');
  ok('他说了 duck:接着念下一拍,不开新的一轮', next && afterDuck.thread === opening.thread && jobs(afterDuck) === beforeDuck, JSON.stringify(said()));

  // 2026-12-15 检查作业用过的尺寸与动作。交照片后只看着页顶，圈到页尾应当自己跟过去。
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1133, height: 712, deviceScaleFactor: 1, mobile: false });
  await evaluate(`document.querySelector('#tabs [data-tutor="english-tutor"]').click()`);
  await until(`document.querySelector('.pc[data-tutor="english-tutor"].front')`);
  await sleep(700);
  await tap('.pc.front [data-tile="check"]');
  await until(`Boolean(${paper})`);
  // 样张故意留大词距。按字数等分行框会圈进左边的空白，同时也能看出有没有串到 an。
  const sample = join(tmp, 'english.jpg');
  const jpeg = await evaluate(`(() => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 1000;
    g.fillStyle = 'white'; g.fillRect(0, 0, 1000, 1000);
    g.fillStyle = '#212121'; g.font = '54px Arial';
    g.fillText('an', 100, 940); g.fillText('orange', 400, 940);
    return c.toDataURL('image/jpeg').split(',')[1];
  })()`);
  writeFileSync(sample, Buffer.from(jpeg, 'base64'));
  LINES.splice(0, LINES.length, '{"full":"an orange","box":[100,909,570,952],"words":[[100,910,160,941],[400,910,570,952]]}');
  await upload(sample);
  ok('英语作业第一张拍好，下面留着续拍入口', await until(`${STAGE}?.querySelector('.bk-more b')?.textContent === '接着拍下一页'`));
  await idle();
  await sleep(1000);
  const below = await photoPoint(.485, .93);
  ok('圈词前目标在屏幕下方', below.y > 712, JSON.stringify(below));
  ok('请老师圈照片下方的词', await say('圈最下面的词'));
  await until(`${STAGE}?.querySelector('.bk-ring[data-text="orange"]')`);
  await sleep(900);
  const bounds = selector => stageEval(`(d, f) => [...d.querySelectorAll(${JSON.stringify(selector)})].map(el => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent, left: r.left + f.x, right: r.right + f.x, top: r.top + f.y, bottom: r.bottom + f.y };
  })`);
  const [ring] = await bounds('.bk-ring[data-text="orange"]');
  const target = await photoPoint(.485, .93);
  ok('不用孩子手动滚，圈词进入可见区且紧贴对应单词', ring && ring.top > 64 && ring.bottom < 712 - 64 &&
    Math.abs((ring.left + ring.right) / 2 - target.x) < 10 && Math.abs(ring.right - ring.left - 1133 * .17) < 30 &&
    ring.top < target.y && target.y < ring.bottom, JSON.stringify({ ring, target }));
  console.log('  ', await shot('6-作业圈词.png'));
  await idle();
  ok('请老师翻白纸写英文问答', await say('写英文问答'));
  await until(`${STAGE}?.querySelectorAll('.bk-strip text.bk-strip-text').length >= 4`);
  await sleep(900);
  const rows = await bounds('.bk-strip text.bk-strip-text');
  ok('英文整句按词换行，问答都在孩子眼前', rows.map(r => r.text).join(' ') === 'How many teachers are there? There are five thousand teachers.' &&
    rows.every(r => r.top > 64 && r.bottom < 712 - 64 && r.left >= 0 && r.right <= 1133), JSON.stringify(rows));
  console.log('  ', await shot('7-作业问答.png'));
  ok('页面没有脚本报错', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n截图在 ${shots}`);
  ws.close();
} finally {
  browser?.kill();
  server.close();
  await teacher.close();
  await fake.close?.();
  await tts.close();
}
process.exit(bad ? 1 : 0);
