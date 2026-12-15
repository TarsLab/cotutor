#!/usr/bin/env node
/**
 * 录像的实录孩子端这一段的验收(在 pnpm test 里:tests/probe.test.ts 起它,要本机 Chrome,没有就跳过;走真实服务与本地模型替身):
 * 孩子端打字、转屏后读回实录。家长在录像栏跳转能重现两种尺寸，在画面上点击和滚动不操作孩子端。
 *
 * 用法:node scripts/probe-play.mjs
 */
import { probeDir, spawn } from './_guard.mjs';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkLessonPlayback } from './_probe-reel-lessons.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

// 拦下发出去的实录(fetch 与 sendBeacon 两条路都拦)
const TAP = `(() => {
  window.__play = []; window.__stageNotes = []; window.__paper = {};
  window.addEventListener('message', e => { const m = e.data; if (m?.source === 'cotutor-stage' && ['submit','paper'].includes(m.type) && m.image) window.__paper[m.type === 'submit' ? 'sent' : m.job] = m.image; });
  window.addEventListener('message', e => { if (e.data?.type === 'lesson') window.__lastSheet = e.data.lesson; });
  window.addEventListener('message', e => { if (e.data?.source === 'cotutor-stage' && ['material','readParts','read'].includes(e.data.type)) window.__stageNotes.push(e.data); });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function() { window.__playingAudio = this; return play.call(this); };
  const f = window.fetch;
  window.fetch = (url, init) => { if (String(url).endsWith('/play') && init && init.body) window.__play.push(JSON.parse(init.body)); return f(url, init); };
  const b = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
  navigator.sendBeacon = (url, data) => { if (String(url).endsWith('/play')) data.text().then((t) => window.__play.push(JSON.parse(t))); return b ? b(url, data) : true; };
})();`;

const tmp = probeDir('cotutor-probe-play-');
const service = await pageService(tmp, { tutor: 'chinese-tutor', sandbox: true, textbook: true, transcript: '讲题', audioMs: 850 });
const { base } = service;

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const until = async (expr, n = 40) => { for (let i = 0; i < n; i++) { if (await evaluate('Boolean(' + expr + ')')) return true; await sleep(250); } return false; };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: TAP });

  const key = async (name) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: name, code: name }); };
  const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await resize(1180, 820);
  // ---- 孩子端 ----
  await send('Page.navigate', { url: `${base}/?tutor=chinese-tutor` });
  const tap = async (selector) => {
    const pos = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  };
  const paper = "document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-paper')";
  const readCamera = (root) => `(() => { const paper = ${root}; if (!paper) return null;
    const m = new DOMMatrix(paper.style.transform); return [m.a, m.e, m.f]; })()`;
  const childCamera = readCamera(paper);
  ok('试用课页显示打字按钮', await until(`document.querySelector('#cv-type')?.getBoundingClientRect().width > 0 && Boolean(${paper})`));
  const homework = doc => `(() => { const d = ${doc}, bk = d.querySelector('#st-frame')?.contentDocument;
    const text = sel => bk?.querySelector(sel)?.innerText ?? '';
    return [text('.bk-blank b'), text('[data-go=camera]'), text('[data-go=album]'), !d.querySelector('#st-toc').hidden]; })()`;
  await until("document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank b')");
  const blank = await evaluate(homework('document'));
  await tap('#st-toc');
  await until("document.querySelector('#hwk.on .row button')");
  await sleep(60);
  const menuAt = await evaluate('Date.now()');
  await sleep(250);
  await tap('#hwk-x');
  await tap('#cv-type');
  await until(`document.activeElement?.id === 'typed'`);
  await send('Input.insertText', { text: '画蛇' });
  await sleep(500);
  const inputFrame = (doc) => `(() => { const d = ${doc}, el = d.querySelector('#typed'), r = el.getBoundingClientRect();
    return { text: el.value, x: r.x, y: r.y, w: r.width, h: r.height }; })()`;
  const input = await evaluate(inputFrame('document'));
  ok('孩子在横屏课页上看见打的字', input.text === '画蛇' && input.w > 0 && input.h > 0);
  await tap('#go');
  const cap = "document.querySelector('#cv-cap')";
  // 回放要对照孩子确实看清的一帧。刚加上 on 时还在淡入，取到的可能是透明的起始帧。
  ok('孩子课页显示老师正在说的字幕', await until(`${cap}.classList.contains('on') && ${cap}.textContent.length > 0 && Number(getComputedStyle(${cap}).opacity) === 1`));
  const caption = await evaluate(`({ text: ${cap}.textContent, at: Date.now() })`);
  ok('说完后孩子课页的字幕收起', await until(`!${cap}.classList.contains('on')`, 80));
  await sleep(150);
  const afterCaption = await evaluate('Date.now()');
  const normal = await evaluate(childCamera);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const point = await evaluate(`(() => { const r = document.querySelector('#st-frame').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  for (let i = 0; i < 2; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  ok('孩子双击课页放到两倍', await until(`Math.abs(${childCamera}?.[0] - ${normal?.[0] * 2}) < .002`));
  await resize(820, 1180);
  await sleep(2200);
  await tap('#cv-type');
  await until("document.activeElement?.id === 'typed'");
  await send('Input.insertText', { text: '转屏' });
  await sleep(550);
  const portraitInput = await evaluate(inputFrame('document'));
  ok('孩子转成竖屏后也能看见打的字', portraitInput.text === '转屏' && portraitInput.w > 0 && portraitInput.h > 0);
  await key('Escape');
  const recordedCamera = await evaluate(childCamera);
  await evaluate(`window.dispatchEvent(new Event('pagehide'))`);
  await sleep(500);
  const sent = await evaluate(`window.__play`);
  const recs = [...new Map(sent.map(b => [b.batch, b])).values()].flatMap(b => b.records);
  const thread = await evaluate(`(async () => (await (await fetch('/api/kid/conversations/chinese-tutor/today')).json()).thread)()`);
  ok('发出去了:话题是当前话题,带 sentAt', sent.length > 0 && sent.every((b) => b.thread === thread && typeof b.sentAt === 'number'), JSON.stringify(sent.map((b) => ({ thread: b.thread, n: b.records.length }))));
  ok('不再记播放位置(讲稿不念了)', !recs.some((r) => r.k === 'play' || r.k === 'autoplay'), JSON.stringify(recs.map((r) => r.k)));
  const types = recs.filter((r) => r.k === 'type');
  const es = types.map((r) => r.e);
  ok('打字:先记开,再记打的字,按顺序', es[0] === 'focus' && types.some((r) => r.e === 'v' && r.v === '画蛇') && types.every((r, i) => i === 0 || types[i - 1].at <= r.at), JSON.stringify(types));
  ok('没有卡的记录(弹窗、卡的改动)', !recs.some((r) => r.k === 'stage' || r.k === 'card' || r.k === 'scroll'));

  // ---- 家长端看同一个话题:不记 ----
  await send('Page.navigate', { url: `${base}/parent` });
  await resize(1180, 820);
  // 清单是一天的时间线:每个话题一条 .pev,上面的 .kid 按钮开录像;今天只有语文老师聊过
  await until(`document.querySelectorAll('.pev .kid').length > 0`);
  await tap('.pev .kid');
  await until(`!document.querySelector('#rl').hidden && !document.querySelector('#rl-screen').hidden`);
  const frame = "document.querySelector('#rl-frame')";
  const screen = frame + '.contentWindow';
  const sizeIs = (w, h) => `${screen}.cotutorReel && ${screen}.innerWidth === ${w} && ${screen}.innerHeight === ${h}`;
  ok('录像最后一帧还原孩子的竖屏', await until(sizeIs(820, 1180)));
  const seek = (wall) => evaluate(`${screen}.cotutorReel.seekWall(${wall})`);
  await seek(menuAt);
  ok('作业本的拍照、相册、目录与孩子端相同；倒回打开目录的时刻看到当天的卡片', blank[1] === '拍照' && blank[2] === '从相册选' && blank[3] &&
    await until(`JSON.stringify(${homework(screen + '.document')}) === ${JSON.stringify(JSON.stringify(blank))} && ${screen}.document.querySelector('#hwk.on .row button')`), JSON.stringify({ blank, shown: await evaluate(homework(screen + '.document')), menu: await evaluate(screen + ".document.querySelector('#hwk').className") }));
  for (const [orientation, expected] of [['横屏', input], ['竖屏', portraitInput]]) {
    const entered = types.find((r) => r.e === 'v' && r.v === expected.text);
    if (entered) await seek(entered.at + 100);
    ok(`倒回${orientation}打字时刻，输入框的文字、位置和尺寸都与孩子端相同`, Boolean(entered) &&
      await until(`JSON.stringify(${inputFrame(screen + '.document')}) === ${JSON.stringify(JSON.stringify(expected))}`));
  }
  await seek(afterCaption);
  const replayCap = screen + '.' + cap;
  ok('跳到字幕淡出后，课页字幕已收起', await until(`!${replayCap}.classList.contains('on')`));
  await seek(caption.at);
  const visibleCap = `${replayCap}.classList.contains('on') && ${replayCap}.textContent === ${JSON.stringify(caption.text)} && Number(${screen}.getComputedStyle(${replayCap}).opacity) > 0`;
  ok('往回拖，字幕出现在孩子看到的课页上', await until(visibleCap));
  await sleep(4200);
  ok('暂停在说话的一帧，字幕仍显示原句', await evaluate(visibleCap));
  await key('Home');
  ok('录像栏回开头还原横屏', await until(sizeIs(1180, 820)));
  await key('End');
  ok('再跳到结尾回到竖屏', await until(sizeIs(820, 1180)));

  const replayCamera = readCamera(screen + '.' + paper);
  ok('竖屏课页与孩子当时的位置和倍率一致', await until(`(() => { const got = ${replayCamera}, want = ${JSON.stringify(recordedCamera)};
    return got && want && Math.abs(got[0] - want[0]) < .002 && Math.abs(got[1] - want[1]) <= 1 && Math.abs(got[2] - want[2]) <= 1; })()`));
  const state = `(() => { const f = ${screen}, book = f.document.querySelector('#st-frame')?.contentDocument;
    return [f.cotutorReel.get().p, f.document.querySelector('#tutor').className, book?.querySelector('.bk-paper')?.style.transform]; })()`;
  const pos = await evaluate(`(() => { const r = ${frame}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await evaluate(`(() => { const f = ${screen}; window.reelInputs = 0;
    for (const doc of [f.document, f.document.querySelector('#st-frame')?.contentDocument].filter(Boolean)) {
      for (const k of ['pointerdown', 'click', 'wheel', 'touchstart']) doc.addEventListener(k, () => window.reelInputs++, true);
    }
  })()`);
  const before = await evaluate(state);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...pos, deltaX: 0, deltaY: 240 });
  for (const [type, span] of [['touchStart', 25], ['touchMove', 70], ['touchEnd', 0]]) {
    const touchPoints = span ? [-span, span].map((dx, id) => ({ x: pos.x + dx, y: pos.y, id })) : [];
    await send('Input.dispatchTouchEvent', { type, touchPoints });
  }
  await sleep(350);
  ok('画面不接收点击、滚轮和双指手势，播放位置和课页不动',
    (await evaluate('window.reelInputs')) === 0 && JSON.stringify(await evaluate(state)) === JSON.stringify(before));
  ok('家长看录像时孩子端不写实录', (await evaluate(`${screen}.__play.length`)) === 0);
  // 在这个临时 sandbox 里做一段只有通话和时间线的录像。重新走家长入口读取落盘的数据。
  const dir = join(tmp, 'service', '.sandbox', 'ws', 'conversations', 'chinese-tutor');
  const date = (await (await fetch(base + '/api/kid/conversations/chinese-tutor/today')).json()).date;
  const batches = join(dir, date + '.' + thread + '.play');
  const legacy = readdirSync(batches).filter(n => n.endsWith('.jsonl')).sort().flatMap(n =>
    readFileSync(join(batches, n), 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
  ).filter(r => ['view','visible','type','hold','ps'].includes(r.k)).map(({ stage, theme, ...row }) => JSON.stringify(row));
  writeFileSync(join(dir, date + '.' + thread + '.play.jsonl'), legacy.join('\n') + '\n');
  rmSync(batches, { recursive: true });
  await send('Page.navigate', { url: base + '/parent' });
  await until("document.querySelector('.pev .kid')");
  await tap('.pev .kid');
  await until(`${screen}?.cotutorReel && !${screen}.document.querySelector('#rl-caption').hidden`);
  const reel = await (await fetch(base + '/api/conversations/chinese-tutor/today/threads/' + thread + '/reel')).json();
  const voiced = reel.reel.says.find((say) => say.audio && say.to > say.from);
  if (!voiced) throw new Error('测试通话没有录到老师的声音');
  const line = reel.kid.find((m) => m.job === voiced.job).section.lines[voiced.line].text;
  await seek(voiced.from + 10);
  ok('没有快照和字幕实录时，画面只显示通话对应的字幕', !reel.reel.lessons && !reel.reel.captions &&
    await until(`(() => { const d = ${screen}.document; return d.querySelector('#rl-caption').innerText === ${JSON.stringify(line.replaceAll('[', '').replaceAll(']', ''))} && !d.querySelector('#st-frame') && d.querySelector('#wrap').inert && !d.querySelector('#bar').offsetHeight; })()`));
  await tap('#rl-play');
  ok('这段录像可以播放原声和查看时间线', await until("window.__cotutorAudio.currentSrc.includes('.wav') && window.__cotutorAudio.currentTime > 0") &&
    await evaluate(`${screen}.cotutorReel.events().length > 0`));
  await checkLessonPlayback({ base, send, tap, evaluate, until, ok, tmp });
  console.log(bad ? `${bad} 项没过` : '全过');
} finally {
  await service.close(browser);
}
process.exit(bad ? 1 : 0);
