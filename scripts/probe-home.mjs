#!/usr/bin/env node
/** 首页的验收。走临时 workspace 的真实服务，用原生点击和横滚验三档尺寸的景、纸和入口，点老师、换边、换样子，天黑和自己学，转屏、册的续页和进门。--out 指定截图目录。 */
import { homeSheet } from '../src/ui/kid/home-panels.ts';
import { typeOnLesson } from './_kid-controls.mjs';
import { probeDir } from './_guard.mjs';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageService } from './_page-service.mjs';
import { probeChrome } from './_probe-chrome.mjs';

const outAt = process.argv.indexOf('--out');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, cond, detail = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`); };

const tmp = probeDir('cotutor-probe-home-');
const service = await pageService(tmp, { homePage: true, textbook: true, sandbox: true, transcript: 'Hello!' });
const { base } = service;
const shots = outAt > 0 ? process.argv[outAt + 1] : join(tmp, 'shots');
mkdirSync(shots, { recursive: true });

const { browser, connect } = probeChrome(tmp);
try {
  const ws = await connect();
  let seq = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails)); return r.result?.result?.value; };
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64')); return join(shots, name); };
  const device = async (w, h, dsf, mobile) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile }); await sleep(400); };
  const until = async (expr, n = 40) => { for (let i = 0; i < n; i++) { if (await evaluate(expr)) return true; await sleep(250); } return false; };
  await send('Runtime.enable');
  await send('Page.enable');
  const tap = async (selector) => {
    const pos = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({ block:'nearest', inline:'nearest', behavior:'instant' }); const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 });
  };
  const pick = async (name) => {
    await tap('#tabs [data-tutor="' + name + '"]');
    ok('页签滚到' + name, await until(`document.querySelector('#tabs [aria-current="page"]')?.dataset.tutor === ${JSON.stringify(name)}`));
    await sleep(500);
  };
  const home = await (await fetch(base + '/api/kid/home')).json();
  function expected(tutor, page) {
    const books = [], actions = [], shelf = [], lessons = [];
    for (const [type, list] of [['tile', page.tiles], ['button', page.buttons]]) for (const e of list) {
      if (e.courseware) continue;
      const id = type + '/' + e.id;
      if (e.kind === 'lecture') lessons.push({ id, shape: '长横', tier: '中', section: 'lecture' });
      else if (type === 'tile' && e.id === 'talk') actions.push({ id, shape: '常横', tier: '中' });
      else if (type === 'button' && e.cover?.kind === 'book') shelf.push({ id, shape: '常竖', tier: '中', section: 'shelf' });
      else if (e.cover) books.push({ id, shape: type === 'button' && e.cover.kind === 'homework' ? '常横' : '常竖', tier: e.cover.kind === 'book' || (type === 'tile' && e.cover.kind === 'homework') ? '大' : '中' });
      else actions.push({ id, shape: '方', tier: '小' });
    }
    if (page.learned) books.push({ id: 'extra/learned', shape: '常横', tier: '中' });
    if (tutor.extras.includes('dictation')) actions.push({ id: 'extra/dictation', shape: '常横', tier: '中' });
    const folder = page.album || page.buttons.some(b => b.courseware) ? [{ id: 'extra/courseware', shape: '常横', tier: '中' }] : [];
    return [...books, ...actions, ...folder, ...shelf, ...lessons];
  }
  const kindOf = (w, h) => Math.min(w, h) < 600 ? 'phone' : w > h ? 'landscape' : 'portrait';
  const geometry = (sheet, items, side = 'left') => {
    const kind = kindOf(sheet.width, sheet.height), want = homeSheet(items, { width: sheet.width, height: sheet.height, kind, side, top: kind === 'phone' && sheet.height > sheet.width ? 124 : 76, foot: 52, left: 0, right: 0 });
    return sheet.cells.length === items.length && sheet.cells.every((cell, i) => cell.id === items[i].id) && want.cells.every(({ id, rect }) => {
      const cell = sheet.cells.find(c => c.id === id);
      return cell && ['x','y','w','h'].every(k => Math.abs(rect[k] - cell[k]) < 1);
    });
  };
  for (const [file, w, h, who] of [
    ['ipad-landscape', 1180, 820, 'chinese-tutor'], ['ipad-portrait', 820, 1180, 'math-tutor'], ['phone', 390, 844, 'english-tutor'],
  ]) {
    await device(w, h, w === 390 ? 2 : 1, w === 390);
    await send('Page.navigate', { url: base });
    await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0");
    const metrics = await evaluate(`(() => {
      const pages = document.querySelector('#pages'), sheets = [...pages.children];
      const bounds = (s) => document.querySelector(s).getBoundingClientRect(), front = document.querySelector('.pc.front');
      const at = (s) => front.querySelector(s).getBoundingClientRect(), who = at('.home-who button'), book = at('.bt'), paper = at('.home-paper'), next = at('.bt:nth-of-type(2)');
      return { snap: getComputedStyle(pages).scrollSnapType, native: getComputedStyle(pages).overflowX, page: getComputedStyle(sheets[0]).overflowY,
        active: document.querySelector('#tabs [aria-selected=true]')?.dataset.tutor, tabBottom: bounds('#tabs').bottom, titleRight: bounds('#ttl').right, tabLeft: bounds('#tabs').left, titleBottom: bounds('#ttl').bottom, tabTop: bounds('#tabs').top,
        who: { x: who.x, mid: who.y + who.height / 2, bottom: who.bottom }, book: { x: book.x, y: book.y }, paper: paper.top, right: bounds('#pages').right, nextLeft: sheets[1].getBoundingClientRect().left,
        sheets: sheets.map(el => ({ tutor: el.dataset.tutor, width: el.clientWidth, height: el.clientHeight,
          cells: [...el.querySelectorAll('.bt')].map(bt => ({ id:bt.dataset.entry,
            x:bt.offsetLeft, y:bt.offsetTop, w:bt.offsetWidth, h:bt.offsetHeight })) })),
        bound: [...pages.querySelectorAll('.bt')].every(bt => {
          const frame = bt.getBoundingClientRect(), cap = bt.querySelector('.home-caption').getBoundingClientRect();
          return cap.width > 0 && cap.height > 0 && Math.abs(cap.left - frame.left) < .1 && Math.abs(cap.bottom - frame.bottom) < .1 &&
            cap.right <= frame.right - 11.9 && cap.top > frame.top;
        }),
        edges: [...pages.querySelectorAll('.bt')].every(bt => {
          const frame = bt.getBoundingClientRect(), face = bt.querySelector('.home-face').getBoundingClientRect();
          return ['left','right','top','bottom'].every(k => Math.abs(face[k] - frame[k]) < .1) && getComputedStyle(bt).boxShadow.includes('inset') === false &&
            bt.title.includes(bt.querySelector('.btx').textContent) && bt.querySelectorAll('.home-caption').length === 1 && !bt.querySelector('.home-number');
        }),
        scenes: sheets.map(el => [...el.querySelectorAll('.home-scene img')].map(i => i.getAttribute('src').split('/').pop())),
        resumes: sheets.every(el => el.querySelector('[data-tile=check] .resume-mark') && el.querySelector('[data-tile=check] .home-ribbon')),
        bodyW: document.scrollingElement.scrollWidth, bodyH: document.scrollingElement.scrollHeight };
    })()`);
    ok(file + ' 原生横翻和页内竖滚，一次露出一张纸', metrics.snap === 'x mandatory' && metrics.native === 'auto' && metrics.page === 'auto' && Math.abs(metrics.nextLeft - metrics.right - 14) <= 1);
    ok(file + ' 招牌和页签贴在景上、互不压着，大书探进景里', metrics.active === 'chinese-tutor' && (metrics.titleRight <= metrics.tabLeft || metrics.titleBottom <= metrics.tabTop) && metrics.tabBottom < metrics.book.y && metrics.book.y < metrics.paper - 40, JSON.stringify(metrics.book));
    ok(file + ' 老师站在左边的纸边上、竖直居中，不压着书', Math.abs(metrics.who.mid - h / 2) < 1 && metrics.who.x < 20 && metrics.who.x + 74 < metrics.book.x && metrics.who.bottom > metrics.paper - 60, JSON.stringify([metrics.who, metrics.paper]));
    ok(file + ' 三科各有各的景', metrics.scenes.map(list => list[0]).join() === 'water-far.webp,math-far.webp,sea-far.webp', JSON.stringify(metrics.scenes));
    ok(file + ' 三位老师每一格的读序、坐标与分格一致', metrics.sheets.every(sheet => geometry(sheet, expected(home.tutors.find(t => t.name === sheet.tutor), home.pages.find(p => p.tutor === sheet.tutor)))));
    ok(file + ' 件铺满整格、不描格框、没有序号，每格一张题签', metrics.edges);
    ok(file + ' 续册有书签和接着，题签是叠在左下角的角签', metrics.resumes && metrics.bound);
    ok(file + ' 屏幕自身没有溢出', metrics.bodyW === w && metrics.bodyH <= h + 1);
    if (who !== 'chinese-tutor') await pick(who);
    await evaluate(`Promise.all(document.querySelector('#ct-mark').getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})))`);
    await until("document.querySelector('.pc.front .home-scene.ready')");
    await evaluate(`Promise.all([...document.querySelectorAll('.pc.front img')].map((img) => img.decode().catch(() => {})))`);
    console.log('  ', await shot(file + '.png'));
  }
  const kidTutor = async (name) => { const h = await (await fetch(base + '/api/kid/home')).json(); return { hand: h.hand, ...h.tutors.find((t) => t.name === name) }; };
  const who = '.pc.front .home-who button', shown = "!document.querySelector('#home-bubble').hidden";
  const spot = () => evaluate(`(() => {
    const box = (e) => { const b = e.getBoundingClientRect(); return { l:b.left, r:b.right, t:b.top, b:b.bottom, w:b.width, h:b.height }; };
    const bubble = document.querySelector('#home-bubble'), f = document.querySelector('.pc.front');
    const all = [...bubble.querySelectorAll('button, a')].filter((el) => el.offsetWidth).map((el) => ({ text: el.textContent.trim(), ...box(el) }));
    return { bubble: box(bubble), tail: box(bubble.querySelector('.bubble-tail')), who: box(f.querySelector('.home-who button')), say: bubble.querySelector('.bubble-say').textContent,
      first: f.querySelector('.bt').getBoundingClientRect().left, face: f.querySelector('.home-who .doll') ? Math.round(new DOMMatrix(getComputedStyle(f.querySelector('.home-who .doll img')).transform).e / f.querySelector('.home-who .doll').clientWidth) : null,
      ring: Math.round(new DOMMatrix(getComputedStyle(f.querySelector('.home-who .ring')).transform).a), rows: all.map((x) => x.text), small: all.filter((x) => x.w < 44 || x.h < 44) };
  })()`);
  // 点老师：三档尺寸各开一次，气泡在屏里、尖角对着老师；按钮够按
  for (const [file, w, h] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-small', 375, 667], ['phone-flat', 844, 390]]) {
    await device(w, h, w === 820 || w === 1180 ? 1 : 2, w < 820 || h < 400);
    await send('Page.navigate', { url: base });
    await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0 && document.querySelector('.pc.front .home-scene.ready')");
    await tap(who);
    await sleep(350);
    let m = await spot();
    ok('点老师 ' + file + '：一句话、三个动作，气泡在屏里，尖角对着他', m.rows.join() === '接着学,站到那边,换个样子' && m.say.length > 0 && m.say.length <= 12 && !m.small.length &&
      m.bubble.l >= m.who.r - 2 && m.bubble.r <= w && m.bubble.t >= 0 && m.bubble.b <= h && Math.abs(m.tail.t + m.tail.h / 2 - m.who.t - m.who.h / 2) < 24, JSON.stringify(m));
    await tap('#hb-look');
    await sleep(100);
    m = await spot();
    ok('换个样子 ' + file + '：八张脸都按得到，不出屏', m.rows.length >= 8 && !m.small.length && m.bubble.t >= 0 && m.bubble.b <= h && m.bubble.r <= w, JSON.stringify([m.bubble, m.small]));
    console.log('  ', await shot('bubble-' + file + '.png'));
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: w - 6, y: h / 2, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: w - 6, y: h / 2, button: 'left', clickCount: 1 });
    ok('点别处收起 ' + file, await until('!(' + shown + ')', 8));
  }
  await device(1180, 820, 1, false);
  await send('Page.navigate', { url: base });
  await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0 && document.querySelector('.pc.front .home-scene.ready')");
  // 换样子：老师当时就变，气泡不收，写进 cotutor.json；连点两张按先后存；存不上退回
  await tap(who);
  await tap('#hb-look');
  await tap('#home-bubble [data-face="🐼"]');
  ok('换成小熊猫：老师当时就变，气泡不收', await until(`document.querySelector('.pc.front .home-who .face').textContent === '🐼' && ${shown} && document.querySelector('#home-bubble [aria-pressed=true]').dataset.face === '🐼'`, 4));
  await sleep(500);
  ok('样子存下了', (await kidTutor('chinese-tutor')).avatar === '🐼');
  await tap('#home-bubble [data-face="⭐"]');
  await tap('#home-bubble [data-face="factory:chinese.webp"]');
  await sleep(600);
  ok('连点两张，留下后点的', (await kidTutor('chinese-tutor')).avatar === 'factory:chinese.webp' && (await spot()).face === 0);
  await evaluate(`(() => { const f = window.fetch; window.homeFetch = f; window.fetch = (url, opts) => opts?.method === 'PUT' ? Promise.resolve(Response.json({ error: 'x' }, { status: 500 })) : f(url, opts); })()`);
  await tap('#home-bubble [data-face="🦉"]');
  await sleep(400);
  ok('没存上：退回原来那张，不出字', await evaluate("document.querySelector('#home-bubble [aria-pressed=true]').dataset.face === 'factory:chinese.webp' && !document.querySelector('#toast.on')"));
  await evaluate('window.fetch = window.homeFetch');
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  ok('Esc 收起，焦点回到老师', await until(`!(${shown}) && document.activeElement === document.querySelector('${who}')`, 4));
  // 站到那边：先走过去，站定再转身，入口整块让开
  const from = await spot();
  await tap(who);
  await tap('#hb-side');
  const steps = [];
  for (let i = 0; i < 12; i++) { steps.push(await spot()); await sleep(60); }
  ok('站到那边：先走，走的时候脸还没转', !(await evaluate(shown)) && steps.some((x) => x.who.l > 200 && x.who.l < 900 && x.face === 0), JSON.stringify(steps.map((x) => [Math.round(x.who.l), x.face])));
  await sleep(1300);
  const to = await spot();
  ok('站定以后脸和 C 环都朝着书，入口整块左移', to.who.r > 1160 && to.face === -8 && to.ring === -1 && from.face === 0 && from.ring === 1 && Math.abs(from.first - to.first - 120) < 1, JSON.stringify([from, to]));
  ok('站哪边存下了，课页也跟着', (await kidTutor('chinese-tutor')).hand === 'left' && await evaluate("document.body.classList.contains('hand-left')"));
  console.log('  ', await shot('teacher-right.png'));
  await tap(who);
  await sleep(300);
  const right = await spot();
  ok('站右边时气泡开在左边', right.bubble.r <= right.who.l + 2 && right.tail.l > right.bubble.l + 200, JSON.stringify([right.bubble, right.tail]));
  // 开着气泡转屏
  for (const [w, h] of [[820, 1180], [1180, 820]]) {
    await device(w, h, 1, false);
    const m = await spot();
    ok('开着气泡转到 ' + w + '：还在屏里、对着老师', m.bubble.l >= 0 && m.bubble.t >= 0 && m.bubble.r <= m.who.l + 2 && Math.abs(m.tail.t + m.tail.h / 2 - m.who.t - m.who.h / 2) < 24, JSON.stringify(m));
  }
  await tap('#hb-side');
  await sleep(1800);
  ok('站回左边', (await kidTutor('chinese-tutor')).hand === 'right' && (await spot()).who.l < 20);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await tap(who);
  await tap('#hb-side');
  await sleep(120);
  ok('减少动态效果：直接站过去', (await spot()).who.r > 1160 && (await spot()).face === -8);
  await tap(who);
  ok('减少动态效果：站在右边也点得开，再点站回来', await until(shown, 4));
  await tap('#hb-side');
  await sleep(120);
  ok('减少动态效果：站回左边', (await spot()).who.l < 20);
  await send('Emulation.setEmulatedMedia', { features: [] });
  await sleep(300);
  // 电脑没开：天黑，都点不了；开了自己亮回来
  await evaluate("window.fetch = (url, opts) => url === '/api/kid/home' ? Promise.reject(new Error('off')) : window.homeFetch(url, opts); document.dispatchEvent(new Event('visibilitychange'))");
  ok('连不上电脑：天黑、贴告示，页签、入口、「我的」都点不了', await until("getComputedStyle(document.querySelector('#home-night')).display === 'block' && document.querySelector('#rest').offsetHeight > 0 && document.querySelector('#pages').inert && document.querySelector('#tabs').inert && document.querySelector('#mine-btn').disabled", 12));
  console.log('  ', await shot('night.png'));
  await evaluate("window.fetch = window.homeFetch; document.dispatchEvent(new Event('visibilitychange'))");
  ok('连上了天亮，又能点', await until("getComputedStyle(document.querySelector('#home-night')).display === 'none' && !document.querySelector('#mine-btn').disabled && !document.querySelector('#pages').inert", 12));
  // 老师没配好：课本照常，别的变灰；书架也空时只剩告示，老师还能点
  const without = (empty) => evaluate(`window.fetch = async (url, opts) => {
    const res = await window.homeFetch(url, opts);
    if (url !== '/api/kid/home') return res;
    const home = await res.json();
    home.ready = false;
    for (const t of home.tutors) t.capabilities = { live:false, tts:false, vision:false };
    if (${empty}) for (const p of home.pages) { p.tiles = p.tiles.filter(t => t.cover?.kind !== 'book'); p.buttons = []; delete p.learned; }
    return Response.json(home);
  }; document.dispatchEvent(new Event('visibilitychange'))`);
  await without(false);
  ok('老师没配好：贴「选一本课本，自己学」，课本能点，检查作业变灰', await until(`(() => {
    const f = document.querySelector('.pc.front'), gate = document.querySelector('#gate').getBoundingClientRect(), book = f.querySelector('.home-textbook'), check = f.querySelector('[data-tile=check]');
    return document.querySelector('#gate').textContent === '选一本课本，自己学' && gate.height > 0 && Math.abs(gate.left + gate.width / 2 - innerWidth / 2) < 1 && gate.bottom < f.querySelector('.home-paper').getBoundingClientRect().top && !book.inert && check.inert && getComputedStyle(check).opacity === '1' && getComputedStyle(check).filter.includes('grayscale');
  })()`, 12));
  await tap(who);
  ok('没配好时老师能点，说的是自己学', await until(`${shown} && document.querySelector('#home-bubble .bubble-say').textContent === '选一本课本，自己学' && !document.querySelector('#hb-go').hidden`, 4));
  await tap('#home-scrim');
  await without(true);
  ok('书架空：纸上写着书架还是空的，没有入口', await until(`(() => {
    const gate = document.querySelector('#gate').getBoundingClientRect(), f = document.querySelector('.pc.front');
    return document.querySelector('#gate').textContent === '书架还是空的请爸爸妈妈放一本课本' && gate.top > f.querySelector('.home-paper').getBoundingClientRect().top && getComputedStyle(f.querySelector('.home-panels')).visibility === 'hidden';
  })()`, 12));
  await tap(who);
  ok('书架空时点老师：没有「接着学」', await until(`${shown} && document.querySelector('#hb-go').hidden && document.querySelector('#home-bubble .bubble-say').textContent === '想让我站哪边？'`, 4));
  await tap('#home-scrim');
  await evaluate("window.fetch = window.homeFetch; document.dispatchEvent(new Event('visibilitychange'))");
  await until("!document.body.classList.contains('gated')", 12);
  // 右下角「我的」：只有使用习惯
  for (const [file, w, h] of [['landscape', 1180, 820], ['portrait', 820, 1180], ['phone', 390, 844], ['phone-small', 375, 667], ['phone-flat', 844, 390]]) {
    await device(w, h, w === 820 || w === 1180 ? 1 : 2, w < 820 || h < 400);
    await send('Page.navigate', { url: base });
    await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0 && !document.querySelector('#mine-btn').hidden");
    await tap('#mine-btn');
    await sleep(350);
    const m = await evaluate(`(() => {
      const box = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l:b.left, r:b.right, t:b.top, b:b.bottom, w:b.width, h:b.height }; };
      const all = [...document.querySelectorAll('#mine button')].filter((el) => el.offsetWidth).map((el) => el.getBoundingClientRect());
      return { btn: box('#mine-btn'), slip: box('#mine'), small: all.filter((x) => x.width < 44 || x.height < 44).length, n: all.length, wide: document.querySelector('#mine-pref-scroll').scrollWidth - document.querySelector('#mine-pref-scroll').clientWidth };
    })()`);
    ok('「我的」' + file + '：按钮在屏底右边、高 44，小纸往上翻、全在屏内，都按得到', w - m.btn.r <= 24 && m.btn.b <= h + 1 && m.btn.h >= 44 && m.slip.b <= m.btn.t && m.slip.t >= 0 && m.slip.l >= 0 && m.slip.r <= w && m.n > 10 && !m.small && m.wide <= 0, JSON.stringify(m));
    console.log('  ', await shot('mine-' + file + '.png'));
    await tap('#mine-x');
    ok('「我的」' + file + '：点 × 收起', await until("document.querySelector('#mine').hidden && document.querySelector('#mine-scrim').hidden && !document.querySelector('#deck').inert", 4));
  }
  await send('Page.navigate', { url: base + '/preview' });
  await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0");
  ok('家长端的预览里「我的」灰着，点老师没反应', await evaluate("document.querySelector('.pc.front .home-who button').click(), document.querySelector('#mine-btn').disabled && !document.querySelector('#mine-btn').hidden && document.querySelector('#home-bubble').hidden"));
  await device(390, 844, 2, true);
  await send('Page.navigate', { url: base });
  await until("document.querySelector('#deck .pc.front .bt')?.offsetHeight > 0");
  await evaluate("document.querySelector('#tabs [aria-selected=true]').focus()");
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key:'Home', code:'Home', windowsVirtualKeyCode:36 });
  ok('键盘切到第一科，只有当前页签和纸内入口可聚焦', await until(`document.activeElement?.dataset.tutor === 'chinese-tutor' && document.querySelectorAll('#tabs [tabindex="0"]').length === 1 &&
    [...document.querySelectorAll('.pc')].every(el => el.inert === !el.classList.contains('front'))`));
  // 在同一页面来回转屏，第一趟在点远处页签的横滚尚未结束时转。
  await device(744, 1047, 2, true);
  await pick('chinese-tutor');
  await tap('#tabs [data-tutor="english-tutor"]');
  const miniLayout = () => evaluate(`(() => {
    const rect = (s) => document.querySelector(s).getBoundingClientRect();
    const pages = document.querySelector('#pages'), front = rect('#pages .pc.front');
    const desk = rect('#home'), title = rect('#ttl'), tab = rect('#tabs .front'), tabs = rect('#tabs');
    return { teacher: document.querySelector('#tabs .front').dataset.tutor,
      deskLeft: desk.left, deskRight: desk.right, titleLeft: title.left, titleRight: title.right, tabsLeft: tabs.left, tabsRight: tabs.right,
      inset: pages.getBoundingClientRect().left, sheetLeft: front.left,
      tabVisible: tab.left >= tabs.left - 1 && tab.right <= tabs.right + 1 };
  })()`);
  const onDesk = (m, w) => Math.abs(m.deskLeft) <= 1 && Math.abs(m.deskRight - w) <= 1 && m.titleLeft >= 0 && m.titleRight <= m.tabsLeft && m.tabsRight <= w;
  for (const [w, h] of [[1133, 658], [744, 1047], [1133, 658], [744, 1047]]) {
    await device(w, h, 2, true);
    const m = await miniLayout();
    ok('iPad mini 转到 ' + w + '，页签和书页仍对准刚选的英语', m.teacher === 'english-tutor' && m.tabVisible && Math.abs(m.sheetLeft - m.inset) <= 1 && onDesk(m, w), JSON.stringify(m));
  }
  // 家里多一科时，标题让出位置，四张页签都完整。探针只有三科，量的时候临时补一张。
  for (const [w, h] of [[375, 667], [744, 1047]]) {
    await device(w, h, 2, true);
    const four = await evaluate(`(() => {
      const tabs = document.querySelector('#tabs'), more = tabs.lastElementChild.cloneNode(true);
      more.removeAttribute('id'); tabs.append(more);
      const r = { need: tabs.scrollWidth, room: tabs.clientWidth, title: document.querySelector('#ttl').offsetWidth, row: getComputedStyle(document.querySelector('#home-head')).flexDirection };
      more.remove();
      return r;
    })()`);
    ok(w + ' 宽放得下四科页签，标题还看得见', four.need <= four.room && four.title >= 100, JSON.stringify(four));
  }
  // WebKit 换过页宽以后，还可能回送上一次的停靠位置。
  await evaluate("document.querySelector('#pages').scrollTo({ left: 758, behavior: 'instant' })");
  ok('迟到的旧滚动不会把书页带回中间一科', await until(`(() => {
    const page = document.querySelector('#pages [data-tutor="english-tutor"]');
    return page.classList.contains('front') && Math.abs(page.getBoundingClientRect().left - document.querySelector('#pages').getBoundingClientRect().left) <= 1;
  })()`));
  // 重放外层文档留着横向偏移的情况。即使外层仍能滚到横屏旧边缘，整张桌面也应贴住视口。
  await evaluate(`(() => {
    const edge = document.createElement('div'); edge.id = 'old-edge';
    edge.style.cssText = 'position:absolute;left:1132px;top:0;width:1px;height:1px';
    document.body.append(edge); window.scrollTo(389, 0);
  })()`);
  const shifted = await miniLayout();
  ok('外层有横向偏移时页签本和孩子名牌仍在视口内', onDesk(shifted, 744), JSON.stringify(shifted));
  await evaluate("document.querySelector('#old-edge').remove(); window.scrollTo(0, 0)");
  await device(390, 844, 2, true);
  // 从第一页用横向滚轮翻到数学，再点页签翻回。输入经浏览器命中测试。
  await pick('chinese-tutor');
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: 330, deltaX: 350, deltaY: 0 });
  ok('手势换页也会选中对应的页签', await until(`document.querySelector('#tabs [aria-current="page"]')?.dataset.tutor === 'math-tutor'`));
  // 让同一张纸经历连续的首页响应，读序、续页和照片变化都走正式的轮询渲染。
  await pick('math-tutor');
  await evaluate(`(async () => {
    const oldFetch = window.fetch, data = await (await oldFetch('/api/kid/home')).json();
    const page = data.pages.find(p => p.tutor === 'math-tutor');
    const lecture = page.buttons.find(b => b.kind === 'lecture');
    window.moreLessons = n => { for (let i = 0; i < n; i++) {
      const id = 'lecture/probe-' + page.buttons.length;
      page.buttons.push({ ...lecture, video: false, id, label: '小课堂' + (page.buttons.length + 1) });
    } };
    window.testPaper = page; window.moreLessons(32);
    window.fetch = (url, opts) => url === '/api/kid/home' ? Promise.resolve(Response.json(data)) : oldFetch(url, opts);
    window.redrawHome = () => document.dispatchEvent(new Event('visibilitychange'));
    window.resetHome = () => { window.fetch = oldFetch; window.redrawHome(); };
    window.redrawHome();
  })()`);
  const dense = '.pc[data-tutor="math-tutor"]';
  const keys = await evaluate(`testPaper.buttons.filter(b => b.id.startsWith('lecture/probe-')).map(b => 'button/' + b.id)`);
  const card = id => dense + ' [data-entry="' + id + '"]';
  await until(`document.querySelector(${JSON.stringify(card(keys.at(-1)))})`);
  const boxOf = id => `document.querySelector(${JSON.stringify(card(id))})`;
  const target = keys[17], first = keys[0];
  await evaluate(`(() => {
    const p = document.querySelector('${dense}'), b = ${boxOf(target)};
    p.scrollTop = b.offsetParent.offsetTop + b.offsetTop + b.offsetHeight * .22;
    window.keptCell = ${boxOf(first)};
  })()`);
  const visibleAnchor = () => evaluate(`(() => {
    const p = document.querySelector('${dense}'), top = p.getBoundingClientRect().top;
    const cards = [...p.querySelectorAll('.bt')];
    const cell = cards.find(c => { const r = c.getBoundingClientRect(); return r.top <= top && r.bottom > top; }) || cards.find(c => c.getBoundingClientRect().top > top);
    const r = cell.getBoundingClientRect();
    return { id:cell.dataset.entry, fraction:(top-r.top)/r.height, scroll:p.scrollTop };
  })()`);
  const scrollToCard = await visibleAnchor();
  ok('数学的长纸已滚过开头', scrollToCard.scroll > 50, JSON.stringify(scrollToCard));
  await evaluate('moreLessons(2); redrawHome()');
  ok('同宽尾加入两节小课堂，按整份入口重排并保留阅读位置和已加载的节点', await until(`document.querySelectorAll('${dense} .bt-lecture').length === testPaper.buttons.filter(b => b.kind === 'lecture').length &&
    keptCell === ${boxOf(first)} && Math.abs(document.querySelector('${dense}').scrollTop - ${scrollToCard.scroll}) < 2`) && await (async () => {
    const sheet = await evaluate(`(() => { const el = document.querySelector('${dense}');
      return { width:el.clientWidth, height:el.clientHeight,
        cells:[...el.querySelectorAll('.bt')].map(b => ({id:b.dataset.entry,x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight})), page:testPaper }; })()`);
    return geometry(sheet, expected(home.tutors.find(t => t.name === 'math-tutor'), sheet.page));
  })());
  await pick('english-tutor');
  await device(1180, 675, 1, false);
  await pick('math-tutor');
  const anchored = anchor => evaluate(`(() => {
    const p = document.querySelector('${dense}'), r = ${boxOf(anchor.id)}.getBoundingClientRect();
    const desired = p.scrollTop + r.top + r.height * ${anchor.fraction} - p.getBoundingClientRect().top;
    return Math.abs(p.scrollTop - Math.min(p.scrollHeight - p.clientHeight, Math.max(0, desired))) < 2;
  })()`);
  ok('另一科转屏后仍能找回数学页原来读到的格', await anchored(scrollToCard));
  const beforeOrder = await visibleAnchor();
  await evaluate(`(() => {
    testPaper.buttons.reverse(); redrawHome();
  })()`);
  ok('中途重排以入口身份恢复原位置和键盘读序', await until(`document.querySelector('${dense} .bt-lecture')?.dataset.bid === testPaper.buttons.find(b => b.kind === 'lecture').id`) && await anchored(beforeOrder));
  // 照片册续着只挂书签、不半开(服务端不给续页的图);半开的续页留给练习册，这里先在纸上加一册练习册，再只让它续上
  ok('照片册续着只挂书签和「接着」，不半开', await evaluate(`(() => {
    const c = document.querySelector('${dense} [data-tile=check]');
    return Boolean(c?.querySelector('.home-ribbon') && c.querySelector('.resume-mark') && !c.querySelector('.open-book'));
  })()`));
  await evaluate(`(() => { const src = '/api/kid/avatar/math-tutor';
    testPaper.buttons.unshift({ kind: 'start', id: 'workbook/probe', label: '练习册', base: 'workbook', cover: { kind: 'workbook', image: src } });
    redrawHome();
  })()`);
  await until(`document.querySelector('${dense} [data-bid="workbook/probe"]')`);
  await sleep(300);
  const beforeLive = await visibleAnchor();
  await evaluate(`(() => { window.held = ${boxOf(first)}; window.heldCheck = document.querySelector('${dense} [data-tile=check]');
    const wb = testPaper.buttons.find(b => b.id === 'workbook/probe');
    wb.live = { thread: '1200-1', image: wb.cover.image };
    redrawHome();
  })()`);
  ok('只更新续册时，其他格中的海报继续沿用', await until(`document.querySelector('${dense} [data-bid="workbook/probe"] .has-page .book-page img')?.naturalWidth && held === ${boxOf(first)} && heldCheck === document.querySelector('${dense} [data-tile=check]')`) && await anchored(beforeLive));
  ok('翻盖和书签都让出整张续页，续页保持原比例', await evaluate(`(() => {
    const spread = document.querySelector('${dense} [data-bid="workbook/probe"] .has-page');
    if (!spread) return false;
    const img = spread.querySelector('.book-page img'), start = img.getBoundingClientRect().left;
    return getComputedStyle(img).objectFit === 'contain' && ['.cv','.home-ribbon'].every(s => spread.querySelector(s).getBoundingClientRect().right <= start + 1);
  })()`));
  await evaluate(`(() => { testPaper.buttons = []; testPaper.tiles = []; testPaper.album = false; redrawHome(); })()`);
  ok('没有入口的老师仍然有自己的空纸', await until(`!document.querySelector('${dense} .bt') && !document.querySelector('${dense} .home-empty').hidden`));
  await evaluate('resetHome()');
  await until(`document.querySelector('${dense} .bt-lecture')`);
  await device(390, 844, 2, true);
  // 同一位老师的左上角返回键，在课件夹、听写和课页之间切换时不挪位置、不换图标。
  const backStyle = (selector) => evaluate(`(() => {
    const el = document.querySelector('${selector}'), r = el.getBoundingClientRect(), css = getComputedStyle(el);
    const icons = [...el.querySelectorAll('svg')].map(svg => [svg.getBoundingClientRect().width, getComputedStyle(svg).color]);
    return { x:r.x, y:r.y, w:r.width, h:r.height, bg:css.backgroundColor, radius:css.borderRadius, icons };
  })()`);
  const backs = new Map();
  for (const [teacher, en] of [['chinese-tutor', false], ['english-tutor', true]]) {
    await pick(teacher);
    await tap('.pc.front .home-courseware');
    await until(`document.querySelector('#cw-folder:not([hidden]) #cw-back.tinted')`);
    const folder = await backStyle('#cw-back');
    backs.set(teacher, folder);
    await tap('#cw-back');
    ok(teacher + ' 从课件夹返回原来的老师', await until(`document.querySelector('#cw-folder').hidden && !document.querySelector('#home').inert && document.querySelector('.pc.front')?.dataset.tutor === '${teacher}'`));
    await tap('.pc.front .bt-x-photo');
    ok(teacher + ' 打开对应的听写页', await until(`location.pathname === '/dictation' && new URLSearchParams(location.search).get('tutor') === '${teacher}' && (new URLSearchParams(location.search).get('lang') === 'en') === ${en}`));
    await until("document.querySelector('#back.tinted')");
    const dictation = await backStyle('#back');
    ok(teacher + ' 课件夹和听写的返回键位置、学科色和图标一致', folder.icons.length === 2 && folder.icons.every(([w]) => w > 0) && JSON.stringify(folder) === JSON.stringify(dictation), JSON.stringify({ folder, dictation }));
    await tap('#back');
    ok(teacher + ' 跨页返回时找回老师和入口焦点', await until(`location.pathname === '/' && document.querySelector('.pc.front')?.dataset.tutor === '${teacher}' && document.activeElement?.dataset.entry === 'extra/dictation'`));
  }
  await pick('chinese-tutor');
  await tap('.pc.front .bt-act[data-bid="activity/看图说话"]');
  ok('看图说话进门就能在末页拍图', await until(`document.querySelector('#stage.on #st-frame')?.contentDocument?.querySelector('.bk-blank b')?.textContent === '把要说的那幅图拍进来'`));
  ok('课页和课件夹的返回键一致', await until(`document.querySelector('#stage').getBoundingClientRect().x === 0`) && JSON.stringify(await backStyle('#st-x')) === JSON.stringify(backs.get('chinese-tutor')));
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  ok('从看图说话本返回时焦点回到原入口', await until("document.activeElement?.dataset.bid === 'activity/看图说话'"));
  await pick('english-tutor');
  // 家长刚撤了这个按钮：进门请求拿到 bad_via，孩子应能回首页选其他入口。
  await evaluate(`(() => { const fetch0 = window.fetch; window.fetch = (url, opts) => {
    if (String(url).includes('/api/kid/enter?')) { window.fetch = fetch0; window.rejectedDoor = true; return Promise.resolve(new Response('{"error":"bad_via"}', { status:400 })); }
    return fetch0(url, opts);
  }; })()`);
  await tap('.pc.front [data-tile="talk"]');
  ok('入口刚撤掉时回到首页', await until(`window.rejectedDoor && !document.querySelector('#tutor.on')`, 12));
  await tap('.pc.front [data-tile="talk"]');
  const oralDay = "(await (await fetch('/api/kid/conversations/english-tutor/today')).json())";
  const ready = (question) => `(async () => { const d = ${oralDay}; return !d.pending && d.messages.some((m) => m.question === ${JSON.stringify(question)} && m.reply); })()`;
  ok('口语课进门就铺英语书、老师等孩子开口', await until(`document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank b')?.textContent === '把今天学的那一页拍进来'`) && await evaluate(`(async () => !${oralDay}.messages.at(-1)?.reply)()`));
  await typeOnLesson(send, evaluate, 'Hello!');
  ok('口语课收到了孩子的话', await until(ready('Hello!')));
  const thread = await evaluate(`(async () => ${oralDay}.messages.find((m) => m.question === 'Hello!')?.thread)()`);
  // 另一台设备进了同一位老师的作业本。这台设备刷新还应回口语课。
  const second = await (await fetch(base + '/api/kid/enter?tutor=english-tutor', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ via: { home: null, button: 'check' } }),
  })).json();
  ok('同一位老师另有一节可打开的课', !!second.thread && second.thread !== thread);
  await evaluate('window.beforeRefresh = true');
  await send('Page.reload');
  const restored = await until(`(async () => {
    const frame = document.querySelector('#tutor.on #stage.on #st-frame');
    if (window.beforeRefresh || !frame || new URL(frame.src).searchParams.get('card') !== 'lesson:' + ${JSON.stringify(thread)}) return false;
    const d = ${oralDay};
    return frame.contentDocument?.querySelector('.bk-blank b')?.textContent === '把今天学的那一页拍进来' && d.messages.some(m => m.thread === ${JSON.stringify(thread)} && m.question === 'Hello!');
  })()`, 80);
  ok('刷新回到刚才的话题和课页', restored, restored ? '' : await evaluate(`JSON.stringify({stage:!!document.querySelector('#stage.on'), frame:document.querySelector('#st-frame')?.src, blank:document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank b')?.textContent, teacher:document.querySelector('.pc.front')?.dataset.tutor})`));
  await tap('#st-x');
  await until(`!document.querySelector('#tutor.on')`);
  await until("document.querySelector('#tabs [data-tutor=\"english-tutor\"]')");
  await pick('english-tutor');
  await tap('.pc.front [data-tile="talk"]');
  ok('口语课回到同一话题，上一句仍是孩子说的 Hello', await until(`(async () => {
    const mine = ${oralDay}.messages.filter((m) => m.thread === ${JSON.stringify(thread)});
    return document.querySelector('#st-frame')?.contentDocument?.querySelector('.bk-blank') && mine.filter((m) => m.reply).length === 1 && mine.find((m) => m.reply)?.question === 'Hello!';
  })()`));
  // 撤掉当前课页后刷新，即使这位老师还有别的话题也要回首页。
  const dir = join(tmp, 'service', '.sandbox', 'ws', 'conversations', 'english-tutor');
  rmSync(join(dir, second.date + '.' + thread + '.lesson.json'));
  await evaluate('window.beforeRefresh = true');
  await send('Page.reload');
  ok('原课页已撤掉，刷新留在首页', await until(`!window.beforeRefresh && document.querySelector('.pc.front')?.getBoundingClientRect().width && !document.querySelector('#tutor.on') && !location.search`));
  await sleep(450);
  ok('没有误开同一位老师的另一节课', await evaluate("!document.querySelector('#st-frame') && !document.body.classList.contains('live')"));
  // 同一份测试书改两个册名。未打开开关时，前面的三档布局仍按单册验。
  const books = join(tmp, 'service', '.sandbox', 'ws', 'vault', '教材');
  for (const file of ['语文二年级下册.pdf', '语文一年级下册.pdf']) {
    copyFileSync(join(books, '语文二年级上册.pdf'), join(books, file));
    const q = new URLSearchParams({ tutor:'chinese-tutor', file, on:'1' });
    ok('家长摆出' + file, (await fetch(base + '/api/parent/books/shelf?' + q, { method:'PUT' })).ok);
  }
  await pick('chinese-tutor');
  await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
  const extra = '.pc.front .home-textbook[data-bid]';
  const folderAt = `(() => {
    const ids = [...document.querySelectorAll('.pc.front .bt')].map(b => b.dataset.entry);
    return [ids.indexOf('extra/courseware'), ids.findIndex(id => id === document.querySelector('${extra}')?.dataset.entry)];
  })()`;
  ok('课件夹排在其他学期的封面前面', await until(`(([folder, cover]) => folder > 0 && folder < cover)(${folderAt})`));
  // 放进第一份课件，次序不变。
  const data = new FormData();
  data.append('tutor', 'chinese-tutor');
  data.append('files', new File([readFileSync(new URL('../grades/grade-2/agents/chinese-tutor/activities/例子图/借伞.jpg', import.meta.url))], '借伞.jpg', { type: 'image/jpeg' }));
  const draft = await (await fetch(base + '/api/parent/courseware/upload', { method:'POST', body:data })).json();
  const { id, revision, name, pages } = draft;
  ok('家长放进一份课件', (await fetch(base + '/api/parent/courseware', { method:'PUT', headers:{ 'content-type':'application/json' },
    body:JSON.stringify({ id, revision, name, tutor:'chinese-tutor', pages, draft:true }) })).ok, JSON.stringify(draft).slice(0, 200));
  await evaluate("document.dispatchEvent(new Event('visibilitychange'))");
  ok('有课件的夹子还在封面前面', await until(`(([folder, cover]) => folder > 0 && folder < cover)(${folderAt})`));
  ok('小封面按学期排在课件夹后，窄屏上年级和上下册同一行', await until(`(() => {
    const covers = [...document.querySelectorAll('${extra}')];
    const dictation = document.querySelector('.pc.front .bt-x-photo');
    const daily = document.querySelector('.pc.front .home-courseware');
    return daily && dictation && !!(dictation.compareDocumentPosition(daily) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      covers.length === 2 && covers.map(b => b.querySelector('.btx').textContent).join('/') === '一年级下册/二年级下册' &&
      covers.every(b => b.offsetTop >= daily.offsetTop + daily.offsetHeight && b.offsetHeight > b.offsetWidth && b.querySelector('.btx').offsetHeight < 21);
  })()`));
  await tap(extra);
  const oldBookOpen = `(async () => {
    const frame = document.querySelector('#tutor.on #stage.on #st-frame');
    if (!frame?.contentDocument?.querySelector('.bk-page')) return false;
    // 新进门时舞台先以 lesson:new 打开，课本目录请求才带有服务端分配的话题。
    const req = performance.getEntriesByType('resource').findLast(r => r.name.includes('/api/kid/textbook/base?'));
    if (!req) return false;
    const {toc} = await (await fetch(req.name)).json();
    return toc?.page.src === '语文一年级下册.pdf';
  })()`;
  ok('点一年级下册直接铺这一册', await until(oldBookOpen));
  await evaluate('window.beforeRefresh = true');
  await send('Page.reload');
  ok('刷新仍在一年级下册', await until('!window.beforeRefresh && ' + oldBookOpen));
  ok('页面没抛异常', errors.length === 0, errors.join(' | '));
  ws.close();
  console.log(bad ? `${bad} 项没过` : '全过');
} finally {
  await service.close(browser);
  console.log(`截图在 ${shots}`);
}
process.exit(bad ? 1 : 0);
