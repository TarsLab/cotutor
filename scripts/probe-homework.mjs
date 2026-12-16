#!/usr/bin/env node
/**
 * 作业本(数学「检查作业」,activity 头上 base: homework)孩子端的手动验收:不进 pnpm test,要本机 Chrome;假百炼 + 假老师 + 假看图,不花钱。
 * 本进程起服务(临时 workspace):先当是 11 月 13 日、20 日,孩子检查作业各拍了一张(20 日那张上画了一笔);再拨到 11 月 23 日(星期一),无头 Chrome 开孩子端:
 *  一、点「检查作业」:直接铺照片册:13 日、20 日的照片连着,周与周之间一道宽条,最后「今天」一张白纸(拍照、从相册选);
 *      窗停在白纸的顶上,顶栏「今天」、有目录,没有前后天、右上角没有拍照;20 日那张进窗时取那天画的一笔。
 *  二、手指往下拖(往上滚):顶栏换成「星期五 11月20日」。
 *  三、目录:一周一排、老的在上,卡下只写星期几、今天还没拍是虚线框;点 13 日那张:目录收起,滚到那一天,顶栏「星期五 11月13日」,窗停下报给服务端(「11月13日第1张」)。
 *  四、目录点「今天」回到白纸;白纸上按「从相册选」,选一张、发给老师:照片接在后面,白纸上写「接着拍下一页」。
 *  笔(pointerType = pen):以前那天的照片上画一道不留笔;今天拍的照片上老师没请也能画,留下一笔、报给服务端。
 *  五、滚到底、横竖转屏、双击放大再横滚：续拍区不超过半屏，两颗按钮始终在窗内。
 *  服务是试用(sandbox),能落笔的页上鼠标就是笔,所以往上滚用手指(触摸)拖。
 * --picture-book 走看图说话按钮，再验今天的白纸条与返回续话题，并在同一节课里转屏截图。
 * 用法:node scripts/probe-homework.mjs [--picture-book] [--photo <照片>] [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROBE_WAV, QUIET_ARGS } from './_quiet.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const picture = args.includes('--picture-book');
const T = picture ? 'chinese-tutor' : 'math-tutor';
const bookTitle = picture ? '看图说话本' : '作业本';
const entry = picture ? '.bt-act[data-bid="activity/看图说话"]' : '.bt-tile[data-tile="check"]';
const paperTitle = picture ? '把要说的那幅图拍进来' : '把写好的作业拍进来';
const photo = resolve(opt('--photo') ?? join(repo, 'grades', 'grade-2', 'agents', T, 'activities', '例子图', picture ? '借伞.jpg' : '疏散图-填错.jpg'));
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9363;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };
const tmp = probeDir('cotutor-probe-homework-');
const shots = opt('--out') ?? join(tmp, 'shots');
mkdirSync(shots, { recursive: true });
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import(join(repo, 'src', 'app', 'cli', 'init.ts'));
const { loadWorkspace } = await import(join(repo, 'src', 'app', 'workspace.ts'));
const { createContext, createHandler, route } = await import(join(repo, 'src', 'app', 'http', 'app.ts'));
const { makeLiveUpgrade } = await import(join(repo, 'src', 'app', 'ws', 'route.ts'));
const { startFakeRealtime } = await import(join(repo, 'tests', '_fake-realtime.ts'));
const { startFakeTeacher } = await import(join(repo, 'tests', '_fake-teacher.ts'));
const { kidSend } = await import(join(repo, 'tests', '_kid-send.ts'));
const { photoSheetBox } = await import(join(repo, 'src', 'board', 'lesson.ts'));

const look = async (o) => {
  const lines = ['{"question":"1","box":[40,30,980,900]}'];
  if (picture) lines.push('{"full":"小狗","box":[500,350,585,390]}');
  const text = lines.join('\n');
  o.onDelta?.(text + '\n');
  return { ok: true, text, ms: 5 };
};
const fake = await startFakeRealtime();
fake.audioMs = 300;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
const { root } = await initWorkspace({ slug: 'ray', name: 'Ray', dir: join(tmp, 'ws') });
const { openSandbox } = await import('../src/app/cli/sandbox.ts');
const wsRoot = (await openSandbox(root)).root;
const { startFakeTts } = await import('../tests/_fake-tts.ts');
const { TRIAL_KID_VOICE } = await import('../src/app/http/trial-voice.ts');
// 看图说话一直听，模拟孩子打字的童声需要有非零采样才能触发开口。
const tts = await startFakeTts({ wav: PROBE_WAV, vadVoice: picture ? TRIAL_KID_VOICE : undefined });
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
const answer = '小狗抬头看着男孩';
fake.kidText = picture ? answer : '写两行';
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.live = { voices: { [T]: 'Serena' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const wsx = loadWorkspace(wsRoot);
let now = new Date(2026, 10, 13, 19, 5);
// 一直听时，设备只送静音；模拟孩子的作答由试用页的打字入口送出。
const { wavOfPcm } = await import('../src/shared/wav.ts');
const micFile = join(tmp, 'quiet.wav');
writeFileSync(micFile, wavOfPcm(Buffer.alloc(32000), 16000));
const ctx = createContext(wsx, { look, now: () => now });
await ctx.reload();
if (picture) {
  cpSync(join(repo, 'tests/fixtures/lectures'), join(wsRoot, 'lectures'), { recursive: true });
  const older = join(wsx.paths.vault, bookTitle, '语文', '2026-11-03');
  mkdirSync(older, { recursive: true });
  cpSync(photo, join(older, '原图.jpg'));
  const file = join(wsRoot, 'lectures', '2026-10-06-pingjunfen', 'lecture.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace('subject: 数学', 'subject: 语文\nactivity: 看图说话'));
}

// 11 月 13 日、20 日:检查作业各拍了一张,20 日那张上孩子画了一笔
for (const [d, ink] of [[13, false], [20, true]]) {
  now = new Date(2026, 10, d, 19, 5);
  const home = (await route('GET', '/api/kid/home', ctx)).json;
  const up = (await route('POST', `/api/kid/conversations/${T}/photos`, ctx, { image: `data:image/jpeg;base64,${readFileSync(photo).toString('base64')}` })).json;
  const sent = await kidSend(ctx, T, { text: '', via: { button: picture ? 'activity/看图说话' : 'check' }, photos: [up.path] });
  for (let i = 0; i < 200 && ctx.runner.running(T); i++) await sleep(25);
  await ctx.runner.flush();
  if (!ink) continue;
  if (picture) {
    await kidSend(ctx, T, { thread: sent.json.thread, text: answer });
    for (let i = 0; i < 200 && ctx.runner.running(T); i++) await sleep(25);
  }
  // 画在这一天自己那张上(作业本里上面还有以前那天的)
  const l = (await route('GET', `/api/kid/lesson?tutor=${T}&date=2026-11-${d}&thread=${sent.json.thread}`, ctx)).json.lesson;
  const pg = l.pages.find((x) => x.id === '作业');
  const top = photoSheetBox(pg.photos, pg.photos.length - 1, pg.day)[1];
  await ctx.runner.boardEvent(T, `2026-11-${d}`, { k: 'stroke', thread: sent.json.thread, base: '作业', pts: Array.from({ length: 12 }, (_, i) => [200 + i * 40, top + 300 + (i % 2) * 20]) });
}
now = new Date(2026, 10, 23, 19, 0);

const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
const requests = [];
const handler = createHandler(ctx);
const server = createServer((req, res) => {
  if (req.url?.includes('/api/kid/homework/')) requests.push(new URL(req.url, 'http://localhost'));
  return handler(req, res);
});
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--no-sandbox', '--hide-scrollbars', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${micFile}`, '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${cdp}/json`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const shot = async (n) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, n), Buffer.from(r.result.data, 'base64')); return join(shots, n); };
  const until = async (expr, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const v = await evaluate(expr); if (v) return v; await sleep(200); } return null; };
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' || type === 'mouseMoved' ? 0 : 1, clickCount: 1 });
  const tapAt = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(50); await mouse('mouseReleased', x, y); };
  const STAGE = `document.querySelector('#st-frame')?.contentDocument`;
  const DOUBLE_WAIT = 400;
  const center = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
  const tapSel = async (sel) => { const c = await center(sel); if (c) await tapAt(c.x, c.y); return Boolean(c); };
  const tapText = async (sel, text) => {
    const c = await until(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(text)}) && x.getBoundingClientRect().width > 0); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`, 6000);
    if (c) await tapAt(c.x, c.y);
    return Boolean(c);
  };
  const bar = () => evaluate(`({ ttl: document.querySelector('#st-ttl').textContent, toc: !document.querySelector('#st-toc').hidden, prev: !document.querySelector('#st-prev').hidden, next: !document.querySelector('#st-next').hidden })`);
  const stage = () => evaluate(`(() => { const d = ${STAGE}; if (!d) return null; return { phase: d.querySelector('.bk-board')?.dataset.phase ?? null, past: d.querySelectorAll('.bk-past path').length, next: d.querySelector('.bk-next')?.textContent ?? null }; })()`);

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });

  const ttl = () => evaluate(`document.querySelector('#st-ttl').textContent`);
  const inStage = (sel) => evaluate(`(() => { const f = document.querySelector('#st-frame'), d = f?.contentDocument; const el = d?.querySelector(${JSON.stringify(sel)}); if (!el) return null; const a = f.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: a.left + r.left + r.width / 2, y: a.top + r.top + r.height / 2, top: a.top + r.top }; })()`);
  // 手指拖(试用里能落笔的页上鼠标是笔,拖不动页)
  const drag = async (x, y0, y1) => {
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let k = 1; k <= 12; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + ((y1 - y0) * k) / 12 }] }); await sleep(30); }
    await sleep(150);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // 笔画一道(Apple Pencil 是 pointerType = pen)
  const pen = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
  const penStroke = async ({ x, y }) => { await pen('mousePressed', x, y); for (let k = 1; k <= 14; k++) { await pen('mouseMoved', x + k * 12, y + (k % 2) * 12); await sleep(16); } await pen('mouseReleased', x + 168, y); await sleep(400); };
  const inkPaths = () => evaluate(`${STAGE}?.querySelectorAll('.bk-ink path').length ?? -1`);
  /** 作业本里一张照片(按上下排,which = 0 最上、-1 最下)露在窗里的那块的左中:落笔的地方;露得太少回 null */
  const photoSpot = (which) => evaluate(`(() => { const f = document.querySelector('#st-frame'), d = f?.contentDocument; const pages = [...(d?.querySelectorAll('.bk-page') ?? [])].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)); const el = pages.at(${which}); if (!el) return null; const a = f.getBoundingClientRect(), r = el.getBoundingClientRect(); const top = Math.max(a.top + r.top, a.top + 90), bottom = Math.min(a.top + r.bottom, a.top + a.height - 90); return bottom - top > 80 ? { x: a.left + Math.max(r.left, 0) + 160, y: Math.round((top + bottom) / 2) } : null; })()`);
  const serverInk = () => fetch(`${base}/api/kid/conversations/${T}/today`).then((r) => r.json()).then((j) => { const th = j.messages?.at(-1)?.thread; return th ? fetch(`${base}/api/kid/lesson?tutor=${T}&date=2026-11-23&thread=${th}`).then((r) => r.json()).then((x) => x.lesson?.pages.find((pg) => pg.id === '作业')?.kid.ink.length ?? -1) : -1; });

  // 一、首页点数学的「检查作业」:直接铺一整本,窗停在最后那张白纸
  await send('Page.navigate', { url: `${base}/` });
  await until(`Boolean(document.querySelector('[data-tutor="${T}"]'))`);
  await evaluate(`document.querySelector('#tabs .tab[data-tutor="${T}"]').click(), true`);
  await until(`document.querySelector('.pc[data-tutor="${T}"]').classList.contains('front')`, 5000);
  await sleep(800);
  const hwCover = await until(`(() => { const c = document.querySelector('[data-tutor="${T}"] ${entry}'); const img = c?.querySelector('.cv-hw.pic .print img'); return img?.complete && img.naturalWidth ? { day: new URL(img.src).searchParams.get('day'), long: Math.max(img.naturalWidth, img.naturalHeight), label: c.querySelector('.lesson-title')?.textContent || c.querySelector('.btx').textContent } : null; })()`);
  ok(bookTitle + '的封面贴着最近那一张(缩好的)', hwCover?.label === bookTitle && hwCover?.day === '2026-11-20' && hwCover.long <= 640, JSON.stringify(hwCover));
  console.log('  ', await shot('0-首页.png'));
  const tile = await until(`(() => { const b = document.querySelector('[data-tutor="${T}"] ${entry}'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await tapAt(tile.x, tile.y);
  const laid = await until(`(() => { const d = ${STAGE}; return d && d.querySelector('.bk-board')?.dataset.phase === 'ready' && d.querySelector('.bk-blank') && d.querySelectorAll('.bk-past path').length > 0; })()`, 20000);
  await sleep(1200);
  const st1 = await evaluate(`(() => { const d = ${STAGE}; return { divs: [...d.querySelectorAll('.bk-div')].map((x) => (x.querySelector('.wk')?.textContent ?? '') + '|' + x.querySelector('.dy').textContent), blank: d.querySelector('.bk-blank b')?.textContent, buttons: [...d.querySelectorAll('.bk-blank [data-go]')].filter((el) => el.getBoundingClientRect().width > 0).map((el) => el.dataset.go) }; })()`);
  const paper = await inStage('.bk-blank');
  const b1 = await bar();
  ok(bookTitle + '直接铺一整本，最后是白纸，旧笔迹在以前的照片上', Boolean(laid) && st1.buttons.join() === 'camera,album' && JSON.stringify(st1.divs) === JSON.stringify(['11月9日 – 15日|星期五', '11月16日 – 22日|星期五', '11月23日 – 29日|今天']) && st1.blank === paperTitle, JSON.stringify(st1));
  ok('窗停在白纸的顶上(上半是 20 日那张,下半是白纸);顶栏「今天」、有目录,没有前后天', paper && paper.top > 250 && paper.top < 560 && b1.ttl === '今天' && b1.toc && !b1.prev && !b1.next, JSON.stringify({ paper, b1 }));
  console.log('  ', await shot('1-进门.png'));

  if (picture) {
    const seen = requests.filter((q) => q.pathname.endsWith('/past')).flatMap((q) => q.searchParams.getAll('src'));
    ok('进门只铺最近两周，只取进窗那张的旧记号', await evaluate(`${STAGE}.querySelectorAll('.bk-page').length === 2`) && seen.length === 1 && seen[0].includes('/2026-11-20/'), JSON.stringify(seen));
    ok('看图说话本的白纸有拍整幅图的说明', await evaluate(`${STAGE}.querySelector('.bk-blank small')?.textContent === '整幅图都拍进来;没有图,直接说也行'`));
    for (const [name, width, height] of [['iPad竖屏', 820, 1180], ['手机', 390, 844], ['iPad横屏', 1180, 820]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await sleep(450);
      const b = await inStage('.bk-blank [data-go="camera"]');
      ok(name + '仍在今天、拍照按钮在窗里', await ttl() === '今天' && b && b.y >= 0 && b.y < height && b.x >= 0 && b.x < width, JSON.stringify(b));
      await shot('看图说话-' + name + '.png');
    }
  }

  // 二、往上滚:顶栏跟着写那一天
  await drag(590, 200, 760);
  const up20 = await until(`document.querySelector('#st-ttl').textContent === '星期五11月20日'`, 6000);
  ok('手指往下拖(往上滚):顶栏换成「星期五 11月20日」', Boolean(up20), await ttl());
  await sleep(800);
  console.log('  ', await shot('2-往上滚.png'));
  if (picture) ok('以前那天留着老师的圈和孩子的笔，白纸条没有带过来', await evaluate(`${STAGE}.querySelector('.bk-past .bk-mark') && ${STAGE}.querySelector('.bk-past-ink') && !${STAGE}.querySelector('.bk-strip-text')`));

  // 三、目录:一周一排;点 13 日那张滚过去
  await tapSel('#st-toc');
  const toc = await until(`(() => { const s = [...document.querySelectorAll('#hwk.on section')]; return s.length ? s.map((x) => x.querySelector('h4').textContent + ':' + [...x.querySelectorAll('.c')].map((c) => c.querySelector('b').textContent + (c.classList.contains('none') ? '(还没拍)' : '') + (c.classList.contains('cur') ? '*' : '')).join(',')) : null; })()`, 5000);
  ok('目录:一周一排、老的在上;卡下只写星期几;今天还没拍是虚线框;窗停在的那天描出来', JSON.stringify(toc) === JSON.stringify([...(picture ? ['11月2日 – 8日:星期二'] : []), '11月9日 – 15日:星期五', '11月16日 – 22日:星期五*', '11月23日 – 29日:今天(还没拍)']), JSON.stringify(toc));
  await sleep(600);
  console.log('  ', await shot('3-目录.png'));
  await tapSel('#hwk .c[aria-label*="11月13日"]');
  const at13 = await until(`!document.querySelector('#hwk').classList.contains('on') && document.querySelector('#st-ttl').textContent === '星期五11月13日'`, 8000);
  const viewed = await until(`fetch('/api/kid/conversations/${T}/today').then((r) => r.json()).then((j) => { const th = j.messages?.at(-1)?.thread; return th ? fetch('/api/kid/lesson?tutor=${T}&date=2026-11-23&thread=' + th).then((r) => r.json()).then((x) => (x.lesson?.view?.[1] ?? 9999) < 400 ? x.lesson.view : null) : null; })`, 8000);
  ok('点 13 日:目录收起,滚到那一天,顶栏「星期五 11月13日」,窗停下报给服务端', Boolean(at13) && Array.isArray(viewed) && viewed[1] < 400, JSON.stringify({ ttl: await ttl(), viewed }));
  await sleep(800);
  console.log('  ', await shot('4-11月13日.png'));
  const spot13 = await photoSpot(0);
  if (spot13) await penStroke(spot13);
  ok('笔在以前那天(13 日)的照片上画一道:不留笔', Boolean(spot13) && (await inkPaths()) === 0, JSON.stringify({ spot13, ink: await inkPaths() }));

  if (picture) {
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 590, y: 360, deltaX: 0, deltaY: -150 });
    ok('滚到顶部接上上一批，13 日那张仍在眼前', await until(`${STAGE}.querySelectorAll('.bk-page').length === 3`) && (await ttl()) === '星期五11月13日');
    const prior = () => requests.filter((q) => q.pathname.endsWith('/past')).flatMap((q) => q.searchParams.getAll('src')).filter((s) => s.includes('/2026-11-03/'));
    ok('刚接上的旧照片还在窗外，没有取它的记号', !prior().length);
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 590, y: 360, deltaX: 0, deltaY: -1800 });
    const at3 = await until("document.querySelector('#st-ttl').textContent === '星期二11月3日'");
    ok('旧照片进窗后只取一次记号', at3 && prior().length === 1);
  }

  // 四、回到今天,白纸上从相册选一张发给老师
  await tapSel('#st-toc');
  await until(`document.querySelector('#hwk').classList.contains('on')`, 4000);
  await tapSel('#hwk section:last-child .c');
  await until(`document.querySelector('#st-ttl').textContent === '今天'`, 8000);
  await sleep(900);
  const alb = await inStage('.bk-blank [data-go="album"]');
  if (alb) await tapAt(alb.x, alb.y);
  await sleep(DOUBLE_WAIT);
  const doc = await send('DOM.getDocument', { depth: 1 });
  const input = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: 'body > input[type=file]:not([capture])' });
  if (input.result?.nodeId) await send('DOM.setFileInputFiles', { nodeId: input.result.nodeId, files: [photo] });
  const psOn = await until(`(() => { const b = document.querySelector('#ps.on #ps-go'); return b && !b.disabled; })()`, 10000);
  ok('白纸上按「从相册选」:开相册,选了进发照片屏', Boolean(alb) && Boolean(input.result?.nodeId) && Boolean(psOn), JSON.stringify({ alb, input: input.result?.nodeId, psOn }));
  await tapSel('#ps-go');
  const got = await until(`(() => { const d = ${STAGE}; return d?.querySelector('.bk-blank b')?.textContent === '接着拍下一页' ? [...d.querySelectorAll('.bk-div')].length : null; })()`, 15000);
  for (let i = 0; i < 60 && (await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json()).messages?.some((m) => m.result === 'running'); i++) await sleep(250);
  await sleep(1200);
  const why = await evaluate(`(() => { const d = ${STAGE}; return { pages: d?.querySelectorAll('.bk-page').length, blank: d?.querySelector('.bk-blank b')?.textContent, phase: d?.querySelector('.bk-board')?.dataset.phase, divs: d?.querySelectorAll('.bk-div').length }; })()`);
  const msgs = (await (await fetch(`${base}/api/kid/conversations/${T}/today`)).json()).messages?.map((m) => ({ t: m.text, p: m.photos?.length, enter: m.enter })) ?? null;
  ok('发了一张:接在后面(今天那道宽条还在),白纸上写「接着拍下一页」,顶栏「今天」', got === (picture ? 4 : 3) && (await ttl()) === '今天', JSON.stringify({ got, ttl: await ttl(), why, msgs }));
  console.log('  ', await shot('5-今天拍了.png'));
  const spotToday = await photoSpot(-1);
  if (spotToday) await penStroke(spotToday);
  const inkToday = await until(`${STAGE}?.querySelectorAll('.bk-ink path').length === 1`, 4000);
  const inkSaved = await (async () => { for (let i = 0; i < 20; i++) { const n = await serverInk(); if (n === 1) return n; await sleep(200); } return serverInk(); })();
  ok('笔在今天拍的照片上画一道(老师没请):留下一笔,报给服务端,有「擦掉」', Boolean(spotToday) && Boolean(inkToday) && inkSaved === 1 && Boolean(await evaluate(`Boolean(${STAGE}?.querySelector('.bk-wipe'))`)), JSON.stringify({ spotToday, ink: await inkPaths(), inkSaved }));
  console.log('  ', await shot('6-今天画了一笔.png'));
  if (!picture) {
    const bottom = (deltaX = 0) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 590, y: 360, deltaX, deltaY: 10000 });
    const checkCapture = async (name, zoom = 1) => {
      await sleep(450);
      const state = await evaluate(`(() => {
        const d = ${STAGE}, view = d.querySelector('.bk-view').getBoundingClientRect();
        const last = [...d.querySelectorAll('.bk-page')].map(el => el.getBoundingClientRect()).sort((a, b) => b.bottom - a.bottom)[0];
        const blank = d.querySelector('.bk-blank').getBoundingClientRect(), buttons = [...d.querySelectorAll('.bk-blank [data-go]')].map(el => el.getBoundingClientRect());
        const center = (buttons[0].left + buttons[1].right) / 2;
        return { height: view.height, occupied: view.bottom - last.bottom, end: view.bottom - blank.bottom, zoom: last.width / view.width,
          centered: Math.abs(center - view.left - view.width / 2) < 1,
          visible: buttons.length === 2 && buttons.every(b => b.height >= 44 && b.left >= view.left && b.right <= view.right && b.top >= last.bottom && b.bottom <= view.bottom) };
      })()`);
      ok(name + '续拍区含间隙不超过半屏，按钮居中且可见', state.occupied <= Math.min(260, state.height / 2) + 1
        && state.occupied >= Math.min(220, state.height / 2) - 1 && Math.abs(state.end) < 1 && Math.abs(state.zoom - zoom) < .01
        && state.centered && state.visible && await ttl() === '今天', JSON.stringify(state));
      await shot('7-续拍-' + name + '.png');
    };
    await bottom();
    await checkCapture('iPad横屏');
    for (const [name, width, height] of [['iPad竖屏', 820, 1180], ['手机竖屏', 390, 844], ['手机横屏', 844, 390], ['转回iPad横屏', 1180, 820]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await checkCapture(name);
    }
    for (let i = 0; i < 2; i++) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 700, y: 300 }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await sleep(750);
    await bottom(2000);
    await checkCapture('放大后拖到右下角', 2);
    for (const [action, attr] of [['camera', 'capture'], ['album', 'multiple']]) {
      const button = await inStage('.bk-blank [data-go="' + action + '"]');
      await tapAt(button.x, button.y);
      ok('放大后点续拍按钮仍能打开 ' + action, await until(`Boolean(document.querySelector('body > input[type=file][${attr}]'))`, 3000));
    }
  }
  if (picture) {
    const strip = `Array.from(${STAGE}?.querySelectorAll('.bk-strip-text') || [], el => el.textContent).join(' ')`;
    const before = (await route('GET', `/api/kid/conversations/${T}/today`, ctx)).json.messages.at(-1).thread;
    await tapSel('#cv-type');
    await until("document.activeElement?.id === 'typed'");
    await send('Input.insertText', { text: answer });
    await tapSel('#go');
    ok('今天图下的白纸条写着孩子说的那句话', await until(strip + " === '小狗抬头看着男孩。'", 18000), await evaluate(strip));
    const stripVisible = `(() => {
      const d = ${STAGE}, line = d?.querySelector('.bk-strip-text'), paper = d?.querySelector('.bk-blank');
      if (!line || !paper) return false;
      const r = line.getBoundingClientRect();
      return r.top > 60 && r.bottom < d.documentElement.clientHeight && r.bottom < paper.getBoundingClientRect().top;
    })()`;
    ok('孩子眼前能读到白纸条，册尾拍照区排在文字下方', await until(stripVisible));
    await shot('看图说话-今天的白纸条.png');
    await tapSel('#st-x');
    await until("!document.querySelector('#tutor').classList.contains('on')");
    const homeEntry = `.pc.front[data-tutor="${T}"] ${entry}`;
    await until(`document.querySelector(${JSON.stringify(homeEntry + ' .home-ribbon')})`);
    const hit = await tapSel(homeEntry);
    const back = await until(strip + " === '小狗抬头看着男孩。'", 12000);
    const today = (await route('GET', `/api/kid/conversations/${T}/today`, ctx)).json;
    ok('回首页再进同一个话题，白纸条仍在', hit && back && today.messages.at(-1)?.thread === before, JSON.stringify({ hit, back, before, after: today.messages.at(-1)?.thread, bar: await bar() }));
    // 同一本也能从小课堂进：先真的播到片尾，再在册上等孩子。
    await tapSel('#st-x');
    await until("!document.querySelector('#tutor.on')");
    const lectures = '.pc.front .bt-lecture';
    await until("document.querySelector('.pc.front .bt-lecture')");
    const calls = teacher.requests.length;
    await evaluate(`document.querySelector(${JSON.stringify(lectures)}).scrollIntoView({block:'center'})`);
    await tapSel(lectures);
    const play = await until(`Boolean(${STAGE}?.querySelector('.lc-start'))`);
    ok('从小课堂进，先播放课，输入条收着', play && await evaluate("document.body.classList.contains('nosend')"));
    const button = await inStage('.lc-start');
    if (button) await tapAt(button.x, button.y);
    const switched = await until(`${STAGE}?.querySelector('.bk-blank b') && !document.body.classList.contains('nosend')`, 32000);
    const indexFile = join(wsx.dirs.conversations, T, '2026-11-23.json');
    const door = JSON.parse(readFileSync(indexFile, 'utf8')).messages.at(-1);
    ok('课放完自动翻开这本，只有进门、老师还没接话', switched && door.enter && teacher.requests.length === calls, JSON.stringify(door.thread));
    await tapSel('#cv-type');
    await until("document.activeElement?.id === 'typed'");
    fake.kidText = '我想接着说那幅图';
    await send('Input.insertText', { text: fake.kidText });
    await tapSel('#go');
    const spoke = await until(`fetch('/api/kid/conversations/${T}/today').then(r => r.json()).then(j => j.messages.find(m => m.thread === ${JSON.stringify(door.thread)} && m.lecture?.bundle === '2026-10-06-pingjunfen' && m.question === '我想接着说那幅图' && m.reply))`);
    ok('孩子开口才有第一轮，带着刚看完的小课堂', Boolean(spoke) && teacher.requests.length > calls);
  }
  ok('页面没有脚本报错', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`\n截图在 ${shots}`);
  ws.close();
} finally {
  browser?.kill();
  server.close();
  await tts.close();
  await teacher.close();
  await fake.close?.();
}
process.exit(bad ? 1 : 0);
