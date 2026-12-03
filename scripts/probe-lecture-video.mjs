#!/usr/bin/env node
/**
 * 视频小课堂(第 4 步)的浏览器回归(按需运行,要本机 Chrome;走真实服务与本地模型替身;样本视频 tests/fixtures/lectures/2026-10-06-pingjunfen,18 秒,三句):
 * 2026-11-17(阶段 5)起小课堂是一节课里的一页:点海报,舞台(#st-frame)照一节课的状态铺上这堂课。
 * 首页数学老师卡上第二个小课堂按钮(视频,「18 秒」)→ 点了页上铺这堂课:「开始看」→ 放着:视频在走、字幕是第一句、三段 → 拖到 0:12:视频跟着 →
 * 暂停,在画面上画一处:记号、「画好了」;同一刻再画两笔还是一处 → 拖到另外 5 个时刻各画一笔(6 处),第 7 个时刻画不进去、笔还拿着、字幕说画满了 →
 * 点记号回去擦掉,只留第一处 → 放到结尾 → 能开口了 →
 * 问一句:截图先传进 captures/、消息带着它 → 讲稿 [[看 0:05–0:11]]:念完那句页上放视频那一段、停在 0:11 前、接着念;
 * 家长端那条的画写着「截图附在这一轮(第 1 张图)」;家长看录像点「画了一处」停在那一刻、画着三笔。iPad 横屏,每步截图。
 * 给同一部视频配上练习册后，片尾翻练习，作答时请老师回看片段，播完才翻回原题。
 *
 * 用法:node scripts/probe-lecture-video.mjs [--shots <目录>]
 */
import { typeOnLesson } from './_kid-controls.mjs';
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageService } from './_page-service.mjs';
import { PRACTICE_VIDEO } from '../tests/_lecture-workbook.ts';
import { QUIET_ARGS } from './_quiet.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9342;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (name, cond, detail = '') => {
  if (!cond) process.exitCode = 1;
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
};
const tmp = probeDir('cotutor-probe-lecture-video-');
const service = await pageService(tmp, { homePage: true, lectureWorkbook: true, sandbox: true, transcript: ['放视频片段', '回看第一题'] });
const { base } = service;
const shots = arg('--shots') ?? join(tmp, 'shots');
mkdirSync(shots, { recursive: true });

let browser = null;
try {
  // CDP 的 click 不算手势:放开自动播放(iPad 上是孩子的那一下)
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  // 页面与舞台里的未捕获异常照原样打出来(舞台包是压缩过的,看行列号对 dist/stage/)
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('  页面异常', JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value; };
  const until = async (expr, n = 80) => { for (let i = 0; i < n; i++) { if (await evaluate(expr).catch(() => false)) return true; await sleep(250); } return false; };
  // 真的鼠标(CDP Input):按下、一串移动、松手,走浏览器的命中判定(页面上盖着什么、pointer-events 关没关都算数;dispatchEvent 直接派到元素上会漏掉)
  const drag = async (pts) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1 });
    for (const p of pts.slice(1)) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1 });
    const z = pts[pts.length - 1];
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: z.x, y: z.y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); const f = join(shots, name); writeFileSync(f, Buffer.from(r.result.data, 'base64')); console.log('  ', f); };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}/` });
  // 首页只展开最前那位(C 版):小课堂按钮在数学老师卡上,先把数学换到最前
  await until(`!!document.querySelector('#tabs [data-tutor="math-tutor"]')`);
  await evaluate(`document.querySelector('#tabs [data-tutor="math-tutor"]').click()`);
  await until(`document.querySelector('#deck .pc.front')?.dataset.tutor === 'math-tutor'`);
  await sleep(900);
  await until(`document.querySelectorAll('.bt-lecture').length > 1`);
  const F = `document.querySelector('#st-frame')`;
  const D = `${F}.contentDocument`;
  const BTN = `document.querySelector('.bt-lecture[data-bid="lecture/2026-10-06-pingjunfen"]')`;

  const btn = await evaluate(`${BTN}?.querySelector('.btx')?.textContent`);
  ok('首页:数学老师卡上的视频小课堂海报,标题和视频预览', btn === '平均分:一个一个轮着分' && await evaluate(`Boolean(${BTN}.querySelector('.lp video'))`), btn);

  await evaluate(`${BTN}.click()`);
  const opened = await until(`document.querySelector('#stage').classList.contains('lcp') && Boolean(${D}?.querySelector('.lc-start')) && Boolean(${D}?.querySelector('video.lc-video'))`);
  const pre = await evaluate(`({ dots: ${D}.querySelectorAll('.lc-seg').length, time: ${D}.querySelector('.lc-time span').textContent, box: (() => { const b = ${D}.querySelector('.lc-vbox').getBoundingClientRect(); return Math.round(b.width / b.height * 100) / 100; })() })`);
  ok('点了:页上铺的是视频,进度条三段、课长 0:18;画框按视频的宽高比(16:9)', opened && pre.dots === 3 && pre.time === '0:00 / 0:18' && Math.abs(pre.box - 16 / 9) < 0.03, JSON.stringify(pre));

  await evaluate(`${D}.querySelector('.lc-start').click()`);
  await sleep(2500);
  const run = await evaluate(`({ time: ${D}.querySelector('.lc-time span').textContent, line: ${D}.querySelector('.lc-line').textContent, t: ${D}.querySelector('video').currentTime, paused: ${D}.querySelector('video').paused })`);
  ok('放着:视频在走,时钟跟视频,字幕是第一句', !run.paused && run.t > 1.5 && /^0:0[1-3] /.test(run.time) && run.line.startsWith('12 块饼干'), JSON.stringify(run));
  await shot('video-playing.png');

  // 拖到 0:12 附近,停下,圈画面中间一块
  const tp = await evaluate(`(() => { const r = ${D}.querySelector('.lc-track').getBoundingClientRect(); return { x: r.left + r.width * (12.4 / 18), y: r.top + r.height / 2 }; })()`);
  await drag([tp, { x: tp.x + 1, y: tp.y }, tp]);
  await sleep(300);
  await evaluate(`${D}.querySelector('.lc-play').click()`);
  await sleep(500);
  const seek = await evaluate(`({ time: ${D}.querySelector('.lc-time span').textContent, t: ${D}.querySelector('video').currentTime, line: ${D}.querySelector('.lc-line').textContent })`);
  ok('拖到 0:12、停下:视频挪过去了,字幕是第三句', /^0:1[23] /.test(seek.time) && seek.t > 11.8 && seek.t < 13.5 && seek.line.startsWith('分完了'), JSON.stringify(seek));
  const ring = await evaluate(`(() => {
    const r = ${D}.querySelector('.lc-over').getBoundingClientRect(); const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5, rx = r.width * 0.15, ry = r.height * 0.18;
    return Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI * 2; return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }; });
  })()`);
  await drag(ring);
  await sleep(300);
  const marked = await evaluate(`(() => { const d = ${D}; return { marks: d.querySelectorAll('.lc-mark').length, line: d.querySelector('.lc-line').textContent, ink: d.querySelectorAll('.lc-over .lc-ink path').length }; })()`);
  ok('在视频上画了一处:进度条上一个蓝记号、「画好了」、画面上留着那一圈', marked.marks === 1 && marked.line.startsWith('画好了,记在 0:1') && marked.ink === 1, JSON.stringify(marked));
  // 同一刻再画两笔(旁边打个钩、划一道):并进这一处,截图重截(三笔都在)
  const count = `(${D}.querySelector('.lc-time small')?.textContent ?? '')`;
  await drag(ring.slice(0, 3).map((p, i) => ({ x: p.x + 60 + i * 12, y: p.y - 20 + (i === 1 ? 14 : 0) })));
  await sleep(300);
  await drag([0, 1, 2, 3].map((i) => ({ x: ring[0].x - 120 + i * 20, y: ring[0].y + 40 })));
  await sleep(300);
  const three = await evaluate(`({ count: ${count}, marks: ${D}.querySelectorAll('.lc-mark').length, ink: ${D}.querySelectorAll('.lc-over .lc-ink path').length })`);
  ok('同一刻再画两笔:还是一处(一个记号、「画了 1 处」),画面上三笔', three.marks === 1 && three.count === '画了 1 处' && three.ink === 3, JSON.stringify(three));
  await shot('video-circle.png');

  // 画满了(一堂最多 6 处,每处一张截图;2026-10-19 真机:满了以后笔还亮着、画面却变成上下滚动):停着拖到另外 5 个时刻各画一笔 → 6 处;
  // 第 7 个时刻再画:笔还拿着、画面还是不滚动、画不进去,字幕说画满了;点记号回到那几处擦掉,只留第一处
  const seekTo = async (sec) => { const p = await evaluate(`(() => { const r = ${D}.querySelector('.lc-track').getBoundingClientRect(); return { x: r.left + r.width * (${sec} / 18), y: r.top + r.height / 2 }; })()`); await drag([p, { x: p.x + 1, y: p.y }, p]); await sleep(300); };
  for (const sec of [2, 4, 6, 8, 10]) { await seekTo(sec); await drag(ring.map((p) => ({ x: p.x, y: p.y - 30 }))); await sleep(300); }
  const six = await evaluate(count);
  await seekTo(15.5);
  await drag(ring.map((p) => ({ x: p.x, y: p.y - 30 })));
  await sleep(300);
  const fullV = await evaluate(`(() => { const d = ${D}; const c = d.querySelector('.lc-canvas'); return { count: ${count}, pen: c.classList.contains('lc-pen'), ta: getComputedStyle(c).touchAction, tool: d.querySelector('.lc-tool').classList.contains('on'), line: d.querySelector('.lc-line').textContent, ink: d.querySelector('.lc-line').classList.contains('ink'), here: d.querySelectorAll('.lc-over .lc-ink path').length }; })()`);
  ok('画满 6 处,第 7 个时刻再画:「画一画」还亮着、画面还拿着笔(描蓝、touch-action: none,手指不会变成滚动),画不进去,字幕说画满了', six === '画了 6 处' && fullV.count === '画了 6 处' && fullV.pen && fullV.ta === 'none' && fullV.tool && fullV.line.startsWith('已经画了 6 处,画满了') && fullV.ink && fullV.here === 0, JSON.stringify({ six, ...fullV }));
  await shot('video-full.png');
  // 点进度条上别的记号回到那一刻、擦掉,只留 0:12 那处
  for (let k = 0; k < 6; k++) {
    const other = await evaluate(`[...${D}.querySelectorAll('.lc-mark')].map((b) => b.getAttribute('aria-label')).find((l) => !l.includes('0:12')) ?? null`);
    if (!other) break;
    await evaluate(`[...${D}.querySelectorAll('.lc-mark')].find((b) => b.getAttribute('aria-label') === ${JSON.stringify(other)}).click()`);
    await sleep(300);
    await evaluate(`[...${D}.querySelectorAll('.lc-tool')].find((b) => b.textContent.includes('擦掉')).click()`);
    await sleep(200);
  }
  const back1 = await evaluate(`({ count: ${count}, marks: [...${D}.querySelectorAll('.lc-mark')].map((b) => b.getAttribute('aria-label')).join() })`);
  ok('点记号回到那几处擦掉:只剩 0:12 那一处', back1.count === '画了 1 处' && /^看 0:12 画的$/.test(back1.marks), JSON.stringify(back1));

  // 放到结尾:能开口了
  await evaluate(`${D}.querySelector('.lc-play').click()`);
  const ended = await until(`${D}.querySelector('.lc-play').textContent.trim() === '再看一遍' && !document.body.classList.contains('nosend')`, 80);
  ok('放到结尾:停在最后一帧、播放钮「再看一遍」,能开口了', ended);
  await shot('video-done.png');

  await typeOnLesson(send, evaluate, '放视频片段');
  const playing = await until(`/^0:(0[5-9]|10) \\/ 0:18$/.test(${D}.querySelector('.lc-time span')?.textContent ?? '') && Boolean(${D}.querySelector('.lc-range'))`, 160);
  const segDone = playing && await until(`(document.querySelector('#cv-cap.on')?.textContent ?? '').includes('放视频片段')`, 120);
  const st = await evaluate(`({ t: ${D}.querySelector('video')?.currentTime, paused: ${D}.querySelector('video')?.paused, lcp: document.querySelector('#stage').classList.contains('lcp') })`);
  ok('问一句;讲稿 [[看 0:05–0:11]]:页上放视频那一段,停在 0:11 前、页还在、字幕接着念', segDone && st.paused && st.t > 10.5 && st.t < 11.2 && st.lcp, JSON.stringify(st));
  await shot('video-seg-done.png');

  const pb = await (await fetch(`${base}/api/conversations/math-tutor/today/board`)).json();
  const pm = pb.messages.find((m) => m.lecture?.video)?.lecture?.marks?.[0];
  await send('Page.navigate', { url: `${base}/parent` });
  // 清单是一天的时间线(最新的在上):数学老师最新那件的 .kid 开录像
  const MATH_EV = `[...document.querySelectorAll('.pev')].find((p) => (p.querySelector('.pv-who')?.textContent ?? '').includes('数学') && (p.querySelector('.pf')?.textContent ?? '').includes('画了'))?.querySelector('.kid')`;
  await until(`Boolean(${MATH_EV})`, 40);
  await evaluate(`${MATH_EV}.click()`);
  await until(`!document.querySelector('#rl').hidden && !document.querySelector('#rl-screen').hidden`, 40);
  // 孩子的屏幕(#rl-frame 里的录像页)装好了再动(没装好时拖进度条会丢);页上的课在它里面的舞台 #st-frame
  await until(`Boolean(document.querySelector('#rl-frame').contentWindow.cotutorReel)`, 40);
  const KF = `document.querySelector('#rl-frame').contentDocument.querySelector('#st-frame')`;
  const KD = `${KF}?.contentDocument`;
  // 停着直接点「画了一处」:页上的课跟到那一刻(2026-10-19:播放器还没在听时页面只发一条 follow,一直停在 0:00;舞台装好时页面再发一次)
  await evaluate(`document.querySelector('#rl-marks i.ink').click()`);
  const reelOn = await until(`Boolean(${KD}?.querySelector('.lc video.lc-video')) && ${KD}.querySelector('video').currentTime > 11.5`, 60);
  await sleep(500);
  const rr = await evaluate(`({ t: ${KD}.querySelector('video').currentTime, ink: ${KD}.querySelectorAll('.lc-over .lc-ink path').length, sub: document.querySelector('#rl-cap').textContent })`);
  ok('家长看录像:点「画了一处」,页上的课也停在画的那一刻、画着那三笔', reelOn && rr.t > 12 && rr.t < 13.5 && rr.ink === 3 && rr.sub.startsWith('⏸ 小课堂停在 0:1'), JSON.stringify(rr));
  await shot('video-reel.png');
  ok('家长端:画带着那段话(那时在讲哪句、截图是这一轮附的第 1 张图)、三笔与截图路径', /^0:1\d 画的,那时在讲『分完了/.test(pm?.text ?? '') && pm.text.endsWith('截图附在这一轮(第 1 张图)') && pm.strokes?.length === 3 && /^captures\//.test(pm.image ?? ''), JSON.stringify(pm));
  await send('Page.navigate', { url: base });
  await until(`!!document.querySelector('#tabs [data-tutor="math-tutor"]')`);
  await evaluate(`document.querySelector('#tabs [data-tutor="math-tutor"]').click()`);
  const practice = `document.querySelector('#deck .pc.front [data-bid="lecture/${PRACTICE_VIDEO}"]')`;
  await until(`Boolean(${practice})`);
  await evaluate(`${practice}.click()`);
  const video = `${D}?.querySelector('video.lc-video')`;
  const workbook = `${D}?.querySelector('.bk-board[data-phase="ready"]')`;
  await until(`Boolean(${D}?.querySelector('.lc-start'))`);
  await evaluate(`${D}.querySelector('.lc-start').click(); (${video}).currentTime = (${video}).duration - 0.75`);
  ok('样课片尾自动打开练习', await until(`Boolean(${workbook})`));
  const { segments } = await (await fetch(`${base}/api/kid/lectures/${PRACTICE_VIDEO}/lecture.json`)).json();
  const sharing = segments.find(s => s.line.startsWith('一个一个轮着分'));
  const from = sharing.start / 1000, to = (sharing.start + sharing.len) / 1000;
  await typeOnLesson(send, evaluate, '回看第一题');
  const started = await until(`(${video})?.currentTime >= ${from} && (${video}).currentTime < ${from + 2}`);
  const nearEnd = started && await until(`(${video})?.currentTime >= ${to - 1} && (${video}).currentTime < ${to}`);
  ok('课后回看轮着分的片段再回练习', nearEnd && await until(`Boolean(${workbook})`), `${from}–${to} 秒`);
} finally {
  await service.close(browser);
}
