#!/usr/bin/env node
/**
 * 在 Safari(WebKit)上走一遍老师签的打断和按住说话提示。轻点 = 停(老师在说、在想都停下这一轮,不开新的),
 * 老师在想时按住 = 接着说(不再被「老师在想」挡回去;那一轮压着,他说了才丢,下一轮上下文包 cut: 0);按着往上滑也照样发(没有上滑取消)。
 * 起因是 11-30《雪孩子》:孩子松手早了马上再按,4 次被挡回去,只好把老师答那半句的话听完;老师在说时点签什么都不发生。
 * 本进程起服务(临时 workspace,语文老师开实时,脑是假老师、嘴是 tests/_fake-realtime.ts,声音拉长好在说着时点),WebKit 的麦克风换成振荡器(同 probe-live-webkit.mjs)。
 * 用法:PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-live-stop.mjs
 */
import { probeDir } from './_guard.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
if (!process.env.PLAYWRIGHT_CORE) { console.error('要 PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录>'); process.exit(2); }
const { webkit } = require(process.env.PLAYWRIGHT_CORE + '/node_modules/playwright-core');
const repo = fileURLToPath(new URL('..', import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import(join(repo, 'src', 'app', 'cli', 'init.ts'));
const { loadWorkspace } = await import(join(repo, 'src', 'app', 'workspace.ts'));
const { createContext, createHandler } = await import(join(repo, 'src', 'app', 'http', 'app.ts'));
const { makeLiveUpgrade } = await import(join(repo, 'src', 'app', 'ws', 'route.ts'));
const { localDate } = await import(join(repo, 'src', 'shared', 'time.ts'));
const { startFakeRealtime } = await import(join(repo, 'tests', '_fake-realtime.ts'));
const { startFakeTeacher } = await import(join(repo, 'tests', '_fake-teacher.ts'));

const fake = await startFakeRealtime();
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
const tmp = probeDir('cotutor-probe-live-stop-');
const wsRoot = join(tmp, 'ws');
await initWorkspace({ slug: 'ray', name: 'Ray', dir: wsRoot });
const cfgFile = join(wsRoot, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8'));
cfg.runtimes = { default: 'stream', stream: { api: 'bailian', model: 'fake-stream' } };
for (const t of Object.values(cfg.tutors)) delete t.runtime;
cfg.live = { voices: { 'chinese-tutor': 'Serena' } };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
const ctx = createContext(loadWorkspace(wsRoot));
await ctx.reload();
const upgrade = makeLiveUpgrade({ endpoint: fake.endpoint });
const server = createServer(createHandler(ctx));
server.on('upgrade', (req, socket, head) => { void upgrade(req, socket, head, ctx).then((took) => { if (!took) socket.destroy(); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// 假麦克风(振荡器)、数排进 AudioContext 的声音;收下服务端发来的消息(看 turn / read / kid)
const INJECT = `(() => {
  window.__played = 0; window.__err = []; window.__in = [];
  window.addEventListener('error', (e) => window.__err.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__err.push(String(e.reason && e.reason.message || e.reason)));
  const AC = window.AudioContext || window.webkitAudioContext;
  const orig = AC.prototype.createBufferSource;
  AC.prototype.createBufferSource = function () { const s = orig.call(this); const st = s.start; s.start = function () { window.__played++; return st.apply(this, arguments); }; return s; };
  MediaDevices.prototype.getUserMedia = async () => { const ctx = new AC(); const osc = ctx.createOscillator(); osc.frequency.value = 440; const dst = ctx.createMediaStreamDestination(); const gain = window.__gain = ctx.createGain(); osc.connect(gain); gain.connect(dst); osc.start(); ctx.resume().catch(() => {}); return dst.stream; };
  const OW = window.WebSocket;
  window.WebSocket = class extends OW { constructor(...a) { super(...a); window.__socket = this; this.addEventListener('message', (e) => { if (typeof e.data === 'string') { try { window.__in.push(JSON.parse(e.data)); } catch {} } }); } };
})();`;

const today = localDate(ctx.now());
const indexOf = () => JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.json`), 'utf8'));
const promptOf = (job) => { try { return JSON.parse(readFileSync(join(wsRoot, 'conversations', 'chinese-tutor', `${today}.${job}.run.json`), 'utf8')).prompt; } catch { return ''; } };
const busyRows = () => { try { return readFileSync(join(wsRoot, '.cotutor', 'voice-diag.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.where === 'busy').length; } catch { return 0; } };
const settled = async () => { const t = Date.now(); while (ctx.runner.running('chinese-tutor') && Date.now() - t < 15000) await sleep(50); };

const browser = await webkit.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
  await page.addInitScript(INJECT);
  if (process.env.PROBE_DEBUG) { page.on('console', (m) => console.log('  [page]', m.type(), m.text())); page.on('pageerror', (e) => console.log('  [pageerror]', e.message)); }
  await page.goto(`${base}/`);
  await page.waitForSelector('#deck .c-tutor', { timeout: 10000 });
  await page.evaluate(() => { try { localStorage.setItem('kid-mic-ok', '1'); } catch {} });
  await page.locator('#tabs [data-tutor="chinese-tutor"]').click();
  await page.locator('.pc.front [data-tile="check"]').click();
  await page.waitForSelector('#stage.on #cv-hold');
  await page.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 10000 });
  const t0 = Date.now(); while (!fake.conns.at(-1)?.session && Date.now() - t0 < 8000) await sleep(50);
  await sleep(500);
  const box = await page.locator('#cv-hold').boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  const voice = () => page.evaluate(() => document.querySelector('#cv-hold').dataset.voice);
  const gain = (v) => page.evaluate((v) => { window.__gain.gain.value = v; }, v);
  /** 签旁边泡泡里的那句(没有泡泡是空的) */
  const bubble = () => page.evaluate(() => document.querySelector('.vb-say:not([hidden]) b, .vb-think:not([hidden]) b')?.textContent ?? '');
  const inbox = () => page.evaluate(() => window.__in.length);
  const since = (n, t) => page.evaluate(([n, t]) => window.__in.slice(n).filter((m) => m.t === t), [n, t]);
  const tap = async () => { await page.mouse.down(); await sleep(40); await page.mouse.up(); };
  const hold = async (ms) => { await page.mouse.down(); await sleep(ms); await page.mouse.up(); };
  /** 脑开始写这一轮(服务端发 turn;页面靠轮询早一点就显示「老师在想」,以 turn 为准) */
  const turnSince = async (n) => { await page.waitForFunction((n) => window.__in.slice(n).some((m) => m.t === 'turn'), n, { timeout: 10000 }).catch(() => {}); return (await since(n, 'turn'))[0]?.job; };

  // 1) 老师在说时轻点签:声音停、签不再是「老师在说」,不开新的一轮
  fake.audioMs = 6000;
  fake.kidText = '老师板书怎么写';
  let n = await inbox();
  await hold(1200);
  const talking = await page.waitForFunction(() => document.querySelector('#cv-hold').dataset.voice === 'tutor', null, { timeout: 15000 }).then(() => true, () => false);
  await sleep(800);
  const n1 = await inbox();
  await tap();
  await sleep(600);
  const v1 = await voice(), b1 = await bubble();
  const cap1 = await page.evaluate(() => { const c = document.querySelector('#cv-cap'); return { on: c.classList.contains('on'), cut: c.classList.contains('cut'), text: c.textContent }; });
  const after1 = await page.evaluate((n) => window.__in.slice(n).map((m) => m.t), n1);
  ok('老师在说时轻点签 → 老师停下:泡泡「好,我先停下。」,不开新的一轮', talking && v1 === 'stop' && b1 === '好，我先停下。' && !after1.includes('turn'), JSON.stringify({ talking, v1, b1, after1 }));
  ok('被打断的那句字幕变淡加「……」,半秒里收掉', !cap1.on || (cap1.cut && cap1.text.endsWith('……')), JSON.stringify(cap1));
  fake.audioMs = 100;
  await settled();
  await sleep(1500);

  // 2) 老师在想时按住:接(不再晃「老师在想」),说了 → 那一轮一句不念,他这句开新的一轮、上下文包 cut: 0
  const busy0 = busyRows();
  fake.kidText = '想很久 二';
  n = await inbox();
  await hold(800);
  const jobA = await turnSince(n);
  fake.kidText = '我还没说完';
  await page.mouse.down(); await sleep(700);
  const v2 = await voice(), b2 = await bubble();
  await page.mouse.up();
  await settled(); await sleep(300); await settled();
  const turns2 = await since(n, 'turn');
  const jobB = turns2.find((m) => m.job !== jobA)?.job;
  const readA = (await since(n, 'read')).filter((m) => m.job === jobA).length;
  ok('老师在想时按住 → 接:泡泡「好,你接着说!」(不是「老师在想」,不记 busy)', /^hold/.test(v2) && b2 === '好，你接着说！' && busyRows() === busy0, JSON.stringify({ v2, b2, busy: busyRows() - busy0 }));
  ok('说了 → 想的那一轮一句不念;他这句开新的一轮,上下文包 cut: 0', Boolean(jobA && jobB) && readA === 0 && promptOf(jobB).includes('    cut: 0\n') && indexOf().messages.find((m) => m.job === jobB)?.text === '我还没说完', JSON.stringify({ jobA, jobB, readA }));
  await page.waitForFunction(() => document.querySelector('#cv-hold').dataset.voice !== 'tutor', null, { timeout: 15000 }).catch(() => {});
  await sleep(1500);

  // 3) 老师在想时轻点签 → 停下这一轮:签不再等(不是「老师在想」),那一轮写完也不念
  fake.kidText = '想很久 三';
  n = await inbox();
  await hold(800);
  const jobC = await turnSince(n);
  await tap();
  await sleep(300);
  const v3 = await voice();
  await settled(); await sleep(1500);
  const v3b = await voice();
  const readC = (await since(n, 'read')).filter((m) => m.job === jobC).length;
  ok('老师在想时轻点签 → 签不再「老师在想」,那一轮写完也一句不念', Boolean(jobC) && v3 !== 'think' && v3b !== 'think' && v3b !== 'tutor' && readC === 0, JSON.stringify({ jobC, v3, v3b, readC }));

  // 4) 按着往上滑也照样发(没有「往上滑,松手就不算」:签在屏幕边的正中,往上只是沿着边走)
  await settled(); await sleep(1500);
  fake.kidText = '往上滑了也算';
  n = await inbox();
  await gain(0.01); await sleep(400);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down(); await sleep(950);
  await page.mouse.move(at.x, at.y - 150, { steps: 6 }); await gain(0); await sleep(3600);
  ok('轻声说话再停顿超过 3 秒:仍显示我在听和音量条', await voice() === 'hold' && await page.locator('.vb-say:not([hidden]) .vb-bars').isVisible(), await bubble());
  await page.mouse.up();
  const jobD = await turnSince(n);
  await page.mouse.move(at.x, at.y);
  ok('按着往上滑 150 点再松手:照样交给老师', Boolean(jobD) && (await since(n, 'kid')).some((m) => String(m.text).includes('往上滑了也算')), JSON.stringify({ jobD }));

  // 5) 新的一下从头算。全零才提醒,采到一点信号就收回。只有这次确实转写为空才提示重说。
  await settled(); await sleep(1500);
  fake.kidText = '';
  n = await inbox();
  await page.mouse.down(); await sleep(3650);
  ok('整段采音都是零:3 秒后提示没有声音', await voice() === 'hold-silent', await bubble());
  await gain(0.01); await sleep(600);
  ok('收到微弱信号就收回提示', await voice() === 'hold', await bubble());
  await page.mouse.up(); await sleep(300);
  const empty = (await since(n, 'kid'))[0];
  ok('这次确实没认出字才说没听清', empty?.drop === 'unclear' && await voice() === 'unclear', JSON.stringify(empty));
  await hold(300);
  ok('按得太短:提示按住,不说没听清', await voice() === 'tap', await bubble());

  // 6) 新的一下已经松手,前一句的空结果才到,不能把这次的等待清掉。
  fake.mute = 1;
  await hold(800); await sleep(100);
  await page.evaluate((m) => window.__socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(m) })), empty);
  ok('旧的空转写晚到:仍等着新一句', await voice() === 'think', await bubble());
  fake.conns.at(-1).sock.sendText(JSON.stringify({ type: 'conversation.item.input_audio_transcription.failed' }));
  await sleep(300);
  ok('转写服务报错:提示重试,不说没听清', await voice() === 'retry', await bubble());

  const err = await page.evaluate(() => window.__err);
  ok('页面没报错', err.length === 0, JSON.stringify(err));
} finally {
  await browser.close();
  server.close();
  fake.close();
  void teacher.close();
}
console.log(bad ? `\n${bad} 项没过` : '\n全过');
process.exit(bad ? 1 : 0);
