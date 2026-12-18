#!/usr/bin/env node
/**
 * 老师写给孩子看的田字格浮层(一节课的 hanzi,docs/dev/一节课.md)在孩子端的验收(在 pnpm test 里:tests/probe.test.ts 起它,要本机 Chrome,没有就跳过;走真实服务与本地模型替身)。
 * 空作业本先问「欢送怎么写」，再拍一张照片 → 打字(试用里打的字配成童声,假嘴按 transcript 依次转写)「写给我看」:老师圈了再写「闪电」,田字格贴着圈的那一处、每格上面有拼音;轻点页上别处不收，点 × 收起，刷新也不回来;
 * 「写算式」照旧写在白纸条上、不弹卡;回首页进课本的课,「白纸写鼓」翻到白纸，卡在页顶居中(作业本这类照片册里 [[翻 白纸]] 回到册上，不开白纸页)。横屏和手机各截一张。
 *
 * 在自造课本《小鱼吹泡泡》上也验题名、朗读和查字，避免要求测试机安装真教材。
 * 用法:node scripts/probe-hanzi-card.mjs [--out <截图目录>]
 */
import { probeDir, spawn } from './_guard.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const outAt = process.argv.indexOf('--out');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const cdp = 9341;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

const tmp = probeDir('cotutor-probe-hanzi-');
const service = await pageService(tmp, { tutor: 'chinese-tutor', sandbox: true, textbook: true, recall: true, transcript: ['欢送怎么写', '写给我看', '写泡泡', '写算式', '白纸写鼓'], audioMs: 600 });
const { base } = service;
const shots = outAt > 0 ? process.argv[outAt + 1] : join(tmp, 'shots');
mkdirSync(shots, { recursive: true });

const stage = "document.querySelector('#st-frame')";
const card = "document.querySelector('#st-pick')";
const teacherCard = `(${card} && !${card}.hidden && ${card}.dataset.kind === 'teacher')`;

let browser = null;
try {
  browser = spawn(chrome, [...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdp}`, '--window-size=1180,820', `--user-data-dir=${join(tmp, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) { try { const list = await (await fetch(`http://127.0.0.1:${cdp}/json`)).json(); wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? null; } catch {} if (!wsUrl) await sleep(250); }
  if (!wsUrl) throw new Error('Chrome 没起来');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); return join(shots, name); };
  const until = async (expr, n = 40) => { for (let i = 0; i < n; i++) { if (await evaluate(`Boolean(${expr})`)) return true; await sleep(250); } return false; };
  const click = async (pos) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 }); };
  const tap = async (selector) => click(await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`));
  const say = async (text) => {
    await tap('#cv-type');
    await until("document.activeElement?.id === 'typed'");
    await send('Input.insertText', { text });
    await tap('#go');
    await until("document.body.classList.contains('pending')", 12);
  };
  const settled = () => until("!document.body.classList.contains('pending')", 120);
  /** 卡上画了什么:每行的词(字)、拼音、贴没贴着、白纸页上的 free、框 */
  const cardInfo = `(() => { const b = ${card}; if (!b || b.hidden) return null; const r = b.getBoundingClientRect(), st = document.querySelector('#stage').getBoundingClientRect();
    return { n: b.dataset.n, cls: b.className, rows: [...b.querySelectorAll('.tc-row')].map(row => [...row.querySelectorAll('.tc-word')].map(w => [...w.querySelectorAll('.tc-cell')].map(c => c.querySelector('.hz')?.dataset.ch ?? c.textContent).join(''))),
      py: [...b.querySelectorAll('.tc-py')].map(p => p.textContent), box: [r.left - st.left, r.top - st.top, r.width, r.height].map(Math.round), stage: [st.width, st.height].map(Math.round) }; })()`;
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.setInterceptFileChooserDialog', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}/?tutor=chinese-tutor` });
  ok('作业本打开、能从相册选', await until(`${stage}?.contentDocument?.querySelector('[data-go="album"]') && document.querySelector('#cv-type')?.getBoundingClientRect().width > 0`, 60));

  await say('欢送怎么写');
  ok('没拍照也能直接问写法', await until(teacherCard, 60));
  await settled();
  const direct = await evaluate(cardInfo);
  ok('老师说完仍留着「欢送」两格，没有交卷按钮', direct?.rows.flat().join('') === '欢送' && await evaluate("document.querySelector('#st-act').hidden"), JSON.stringify(direct));
  await shot('hanzi-before-photo.png');
  await tap('#st-pick-x');

  // ---- 拍一张作业照片(看图替身认出第 3 题和「心理辅导室」) ----
  const pic = fileURLToPath(new URL('../grades/grade-2/agents/chinese-tutor/activities/例子图/借伞.jpg', import.meta.url));
  await click(await evaluate(`(() => { const f = ${stage}, a = f.getBoundingClientRect(), b = f.contentDocument.querySelector('[data-go="album"]').getBoundingClientRect(); return { x: a.x + b.x + b.width / 2, y: a.y + b.y + b.height / 2 }; })()`));
  await until("document.querySelector('body > input[type=file]:not([capture])')");
  const doc = await send('DOM.getDocument');
  const input = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: 'body > input[type=file]:not([capture])' });
  await send('DOM.setFileInputFiles', { nodeId: input.result.nodeId, files: [pic] });
  await until("document.querySelector('#ps.on #ps-go:not(:disabled)')");
  await tap('#ps-go');
  ok('照片铺上照片页', await until(`${stage}?.contentDocument?.querySelector('.bk-blank b')?.textContent === '接着拍下一页'`, 60));
  await settled();
  await sleep(1500);

  // ---- 写给我看:圈了再写,卡贴着圈的那一处 ----
  await say('写给我看');
  ok('老师写「闪电」弹出田字格(老师的那张)', await until(teacherCard, 120), await evaluate(`(async () => JSON.stringify((await (await fetch('/api/kid/conversations/chinese-tutor/today')).json()).messages.map(m => [m.question, m.reply, m.base])))()`));
  ok('拼音一起出来:shǎn diàn', await until(`[...${card}.querySelectorAll('.tc-py')].map(p => p.textContent).join(' ') === 'shǎn diàn'`, 20), JSON.stringify(await evaluate(cardInfo)));
  await settled();
  ok('教材没有「闪电」，只出田字格', !(await evaluate(`${card}.querySelector('.tc-art')`)));
  const first = await evaluate(cardInfo);
  ok('一行一个词，两格连着', JSON.stringify(first?.rows) === '[["闪电"]]', JSON.stringify(first));
  ok('贴着圈的那一处(anch,上面或下面有尖角)', /\banch\b/.test(first?.cls ?? '') && /\b(above|below)\b/.test(first?.cls ?? ''), first?.cls);
  ok('卡在舞台里、不出屏', first && first.box[0] >= 0 && first.box[1] >= 0 && first.box[0] + first.box[2] <= first.stage[0] && first.box[1] + first.box[3] <= first.stage[1], JSON.stringify(first?.box));
  console.log('  ', await shot('hanzi-photo.png'));

  // 轻点页上别处(舞台左下角,没有字的地方)不收;点 × 收起，刷新不回来
  await click(await evaluate(`(() => { const r = ${stage}.getBoundingClientRect(); return { x: r.left + 30, y: r.bottom - 30 }; })()`));
  await sleep(800);
  ok('轻点页上别处，老师写的卡还在', await evaluate(teacherCard));
  await tap('#st-pick-x');
  ok('点 × 收起', await until(`${card}.hidden`, 20));
  await sleep(600);
  await send('Page.reload');
  await until(`${stage}?.contentDocument?.querySelector('.bk-board')?.dataset.phase === 'ready'`, 60);
  await sleep(1200);
  ok('刷新后不再弹(孩子收了记进这节课)', !(await evaluate(teacherCard)));

  // 同一课在学校书签以内的「泡泡」带小鱼插图。取图比写字慢，补图后也要贴着原来的位置。
  await say('写泡泡');
  ok('写「泡泡」配上课文插图', await until(`${teacherCard} && ${card}.querySelector('.tc-art')?.naturalWidth > 0`, 100));
  await settled();
  const art = await evaluate(cardInfo);
  ok('配图后仍贴题、整张卡留在舞台上', /\banch\b/.test(art?.cls ?? '') && art?.rows?.[0]?.[0] === '泡泡' && art.box[0] >= 0 && art.box[1] >= 0 && art.box[0] + art.box[2] <= art.stage[0] && art.box[1] + art.box[3] <= art.stage[1], JSON.stringify(art));
  const signFree = `(() => { const s = document.querySelector('#cv-hold').getBoundingClientRect(), b = ${card}.getBoundingClientRect(); return b.left >= s.right || b.right <= s.left || b.top >= s.bottom || b.bottom <= s.top; })()`;
  ok('配图卡避开老师签', await evaluate(signFree));
  console.log('  ', await shot('hanzi-illustration.png'));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(750);
  const narrow = await evaluate(cardInfo);
  ok('窄屏配图放在字格下方，仍能按老师签', await evaluate(`${card}.querySelector('.tc.stack .tc-art')?.offsetHeight > 0 && ${signFree}`) && narrow && narrow.box[0] >= 0 && narrow.box[0] + narrow.box[2] <= narrow.stage[0] && narrow.box[1] >= 0 && narrow.box[1] + narrow.box[3] <= narrow.stage[1], JSON.stringify(narrow));
  console.log('  ', await shot('hanzi-illustration-phone.png'));
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await sleep(750);
  if (await evaluate(teacherCard)) await tap('#st-pick-x');
  ok('收卡时插图一起收', await until(`!${card}.querySelector('.tc-art') && ${card}.hidden`, 20));

  // ---- 写算式:有数字和符号，写在白纸条上 ----
  await say('写算式');
  await settled();
  const strip = `[...(${stage}?.contentDocument?.querySelectorAll('.bk-strip-text') || [])].map(el => el.textContent).join(' ')`;
  ok('算式写在白纸条上、不弹卡', await until(`${strip}.includes('23 + 18 =')`, 40) && !(await evaluate(teacherCard)), await evaluate(strip));

  // ---- 白纸写鼓:换到课本的课(照片册里 [[翻 白纸]] 回到册上),白纸页上卡在页顶居中，下面留给他写 ----
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on') && document.querySelector('.pc[data-tutor="chinese-tutor"]')?.classList.contains('front')`, 40);
  await sleep(800);
  await tap('.pc.front [data-tile="textbook"]');
  ok('回首页进课本的课', await until(`document.querySelector('#tutor.on') && ${stage}?.contentDocument?.querySelector('.bk-board')?.dataset.phase === 'ready' && !${stage}?.contentDocument?.querySelector('.bk-blank') && document.querySelector('#cv-type')?.getBoundingClientRect().width > 0`, 60));
  await sleep(800);
  // 《小鱼吹泡泡》第一张纸的题名和正文位置见 tests/_book.ts。试用里鼠标当笔，手指单独发。
  const controls = "document.querySelector('#st-reader')";
  const sign = "document.querySelector('#cv-hold')";
  const playLabel = "document.querySelector('#reader-play')?.textContent.trim()";
  const touch = async (x, y, ms = 50) => {
    const p = await evaluate(`(() => {
      // 原页从前面插入，按纸面位置找第一张。页脚被裁掉，两轴都照纸宽换算。
      const f = ${stage}, a = f.getBoundingClientRect();
      const b = [...f.contentDocument.querySelectorAll('canvas.bk-page')].map(c => c.getBoundingClientRect()).sort((u, v) => u.top - v.top)[0];
      return {x:a.x + b.x + b.width * ${x} / 520, y:a.y + b.y + b.width * ${y} / 520};
    })()`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
    await sleep(ms);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await touch(400, 87);
  ok('点题名同行的空白处显示「从头读」，课文不自动读', await until(`!${controls}.hidden && ${sign}.dataset.reader === '朗读' && ${playLabel} === '从头读'`, 12));
  await tap('#reader-play');
  ok('朗读时收起气泡，顶栏不留播放按钮', await until(`${controls}.hidden && ${sign}.dataset.reader === '朗读中' && document.querySelector('#st-play').hidden`, 20));
  await tap('#cv-hold');
  ok('轻点头像打开播放控制', await until(`!${controls}.hidden && ${playLabel} === '停一下'`, 8));
  await tap('#reader-play');
  // 原地连点，不能把刚换上来的「接着读」也按下去。
  await tap('#reader-play');
  await sleep(450);
  ok('连点「停一下」后仍停着，气泡显示「接着读」', await evaluate(`!${controls}.hidden && ${playLabel} === '接着读' && ${sign}.dataset.reader === '接着读'`));
  await touch(230, 174);
  await sleep(500);
  ok('气泡外点正文只收起，保留暂停位置', await evaluate(`${controls}.hidden && ${sign}.dataset.reader === '接着读'`));
  await touch(145, 174, 650);
  ok('长按字在签旁出田字格和注音', await until(`${card}.classList.contains('book-bubble') && ${card}.querySelector('.pk-py')?.textContent === 'zài'`, 10));
  ok('签旁的查字卡没有关闭按钮', await evaluate("!document.querySelector('#st-pick-x')?.offsetWidth"));
  await touch(400, 174);
  ok('轻点纸面收起查字卡', await until(`${card}.hidden && ${controls}.hidden`, 8));
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await say('白纸写鼓');
  ok('翻到白纸写「鼓」弹卡', await until(`${teacherCard} && ${card}.classList.contains('free')`, 120), JSON.stringify(await evaluate(cardInfo)));
  await settled();
  await sleep(600);
  const white = await evaluate(cardInfo);
  const mid = white ? white.box[0] + white.box[2] / 2 : 0;
  ok('白纸页上卡在上面居中', white && Math.abs(mid - white.stage[0] / 2) < white.stage[0] * 0.1 && white.box[1] < white.stage[1] * 0.4, JSON.stringify(white));
  ok('单字有拼音 gǔ', white?.py?.join('') === 'gǔ', JSON.stringify(white?.py));
  console.log('  ', await shot('hanzi-white.png'));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(1200);
  const phone = await evaluate(cardInfo);
  ok('手机上卡还开着、不出屏', phone && phone.box[0] >= 0 && phone.box[0] + phone.box[2] <= phone.stage[0], JSON.stringify(phone));
  console.log('  ', await shot('hanzi-phone.png'));

  ok('页面没抛异常', errors.length === 0, errors.join(' | '));
  console.log(bad ? `${bad} 项没过` : '全过');
} finally {
  await service.close(browser);
  console.log(`截图在 ${shots}`);
}
process.exit(bad ? 1 : 0);
