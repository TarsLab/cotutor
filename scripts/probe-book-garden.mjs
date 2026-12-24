#!/usr/bin/env node
/**
 * 拿匹配的统编语文二上原件，在临时家庭验四题的朗读、选组、追问和停点。配音和老师只走本机。
 * 园地一点原文按课文的走法：停着只读点中的一句，在读时跳过去接着读，都不从题首重来。
 * 鼠标从字上滑到空隙不铺整题的底色，点空隙不出声。旁边的泡泡照旧能悬、能点。
 * 园地五从同组第一种讲法切到第二种的短提示，既查实际请求的片段，也查试读时没有标音。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-garden.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图库>]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = (key) => {
  const i = process.argv.indexOf(key);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const file = opt('--pdf'),
  engine = opt('--browser') ?? 'webkit',
  out = opt('--out');
if (!file || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const pack = readFileSync(new URL('../grades/grade-2/textbooks/统编语文二上-语文园地一五六八-四题.zones.json', import.meta.url), 'utf8');
const material = JSON.parse(pack).content;
const bank = material.pages.flatMap(p => p.zones.flatMap(z => z.children ?? [])).find(z => z.id === '63-3.1');
const [travel, clues] = bank.explanation.methods.slice(9);
assert.deepEqual([travel.id, clues.id], ['travel', 'clues']);
const stop = clues.steps[0].hintSteps;
const firstSound = clues.steps.findIndex(s => s.sounds?.[0]?.[0] === '银行');
assert.ok(stop > 0 && stop <= firstSound && clues.steps.slice(0, stop).every(s => !s.sounds && !s.paper));
const paired = travel.steps.findIndex(s => s.sounds?.length === 2);
assert.ok(paired >= 0);
const temp = probeDir('cotutor-probe-garden-');
const service = await pageService(temp, { sandbox: true, chineseTextbook: resolve(file), transcript: '这里为什么这样读', audioMs: 180 });
let browser, page;
async function shot(label) {
  if (!out || !page) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + label + '.png') });
}
try {
  const imported = await fetch(service.base + '/api/parent/books/import', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: pack,
  });
  assert.equal(imported.status, 200, await imported.text());
  browser = await playwright[engine].launch(
    engine === 'chromium'
      ? { executablePath: process.env.CHROME_BIN, args: [...QUIET_ARGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
      : {}
  );
  const landscape = { width: 1024, height: 768 },
    portrait = { width: 768, height: 1024 };
  page = await browser.newPage({ viewport: landscape, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  const failures = [],
    heard = [];
  page.on('pageerror', (e) => {
    failures.push(e.message);
    console.error(e.message);
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.pathname === '/api/kid/textbook/read') heard.push([url.searchParams.get('guide'), url.searchParams.get('method'), r.status()]);
    if (url.pathname.startsWith('/api/kid/textbook/') && r.status() >= 400 && !(r.status() === 503 && url.searchParams.get('method') === 'coat'))
      failures.push(r.status() + ' ' + url.pathname);
  });
  const stage = page.frameLocator('#st-frame'),
    guide = stage.locator('.bk-guide');
  const entry = stage.locator('.bk-guide-entry'),
    choices = stage.locator('.bk-guide-topic');
  const other = page.locator('#st-guide-other');
  const state = (method, step) => stage.locator('.bk-guide[data-method="' + method + '"]' + (step === undefined ? '' : '[data-step="' + step + '"]'));
  const close = async () => {
    await page.locator('#st-guide-close').tap();
    await guide.waitFor({ state: 'detached' });
  };
  const center = async (locator) => {
    await locator.waitFor({ state: 'attached' });
    const r = await locator.boundingBox();
    const dy = r.y + r.height / 2 - page.viewportSize().height * 0.42;
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: dy });
    await page.waitForTimeout(240);
  };
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('kid-mic-ok', '1');
    let mic;
    const wakeMic = () => {
      mic ??= new AudioContext();
      mic.resume().catch(() => {});
    };
    document.addEventListener('pointerdown', wakeMic, true);
    document.addEventListener('touchend', wakeMic, true);
    MediaDevices.prototype.getUserMedia = async () => {
      wakeMic();
      const ac = mic,
        osc = ac.createOscillator(),
        dst = ac.createMediaStreamDestination();
      osc.connect(dst);
      osc.start();
      ac.resume().catch(() => {});
      return dst.stream;
    };
    // 从第几秒起放只写在音频地址的 #t= 里，记下每次开播的地址
    window.playFrom = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.playFrom.push(Number(this.src.split('#t=')[1] ?? -1));
      return play.call(this);
    };
    window.guideTurns = [];
    window.guideBytes = 0;
    window.heardParts = [];
    window.WebSocket = class extends WebSocket {
      send(data) {
        if (typeof data !== 'string') window.guideBytes += data.byteLength || 0;
        else if (JSON.parse(data).body?.k === 'hear') window.heardParts.push(JSON.parse(data).body.text);
        super.send(data);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener('message', (e) => {
          if (typeof e.data === 'string') {
            const m = JSON.parse(e.data);
            if (m.t === 'turn') window.guideTurns.push(m);
          }
        });
      }
    };
  });
  await page.goto(service.base);
  const tile = '.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]';
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').evaluate((b) => b.click());
  await page.waitForFunction((selector) => {
    const el = document.querySelector(selector),
      r = el?.getBoundingClientRect();
    return r && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, tile);
  const lines = () => page.waitForResponse((r) => r.ok() && r.url().includes('/api/kid/textbook/lines?')).then((r) => r.json());
  const ready = lines();
  await page.locator(tile).tap();
  const first = await ready;
  const aspect = first.pages[0].h / first.pages[0].w;
  assert.equal(first.pages[0].n, 16);
  assert.ok(!JSON.stringify(first.zones).includes('"teacher"'));
  await center(entry);
  const at = async (n, x, y) => {
    return page.evaluate(
      ({ n, x, y, aspect }) => {
        const frame = document.querySelector('#st-frame'),
          off = frame.getBoundingClientRect();
        const sheets = [...frame.contentDocument.querySelectorAll('canvas.bk-page')].sort(
          (a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)
        );
        const r = sheets[n].getBoundingClientRect();
        return [off.x + r.x + (x * r.width) / 1000, off.y + r.y + (y * r.width * aspect) / 1000];
      },
      { n, x, y, aspect }
    );
  };
  async function select(topic, count, method) {
    await entry.tap();
    assert.equal(await choices.count(), count);
    await shot('选' + topic);
    await stage.getByRole('button', { name: topic, exact: true }).tap();
    await state(method).waitFor({ state: 'attached' });
    await page.locator('#st-pp.on').waitFor();
    assert.equal(await choices.count(), 0);
  }
  await shot('园地一');
  // 沙盒的鼠标当笔，用触摸指针长按原文。
  const [tx, ty] = await at(0, 203, 669),
    offset = await page.locator('#st-frame').boundingBox();
  const press = { pointerType: 'touch', pointerId: 61, clientX: tx - offset.x, clientY: ty - offset.y };
  await stage.locator('.bk-view').dispatchEvent('pointerdown', press);
  await page.locator('#st-pick').waitFor();
  await stage.locator('.bk-view').dispatchEvent('pointerup', press);
  await shot('字卡');
  assert.equal(await page.locator('#st-pick-x').isVisible(), false);
  await page.locator('#cv-hold').tap();
  await page.locator('#st-pick').waitFor({ state: 'hidden' });
  await entry.tap();
  assert.equal(await choices.count(), 3);
  await page.touchscreen.tap(...(await at(0, 762, 745)));
  await choices.first().waitFor({ state: 'detached' });
  // 第 1 题的第 2 截是「迎上去」，第 5 截是「披红袍」
  const tapAt = async (x, y) => page.touchscreen.tap(...(await at(0, x, y)));
  const lit = (s) => stage.locator('.bk-say g:not(.bk-gone)[data-say^="1.' + s + '."]').waitFor({ state: 'attached' });
  const starts = () => page.evaluate(() => window.playFrom.splice(0));
  const hint = stage.locator('.bk-zone-hint');
  const hovered = async (x, y) => { await page.mouse.move(...(await at(0, x, y))); return hint.count(); };
  for (let y = 604; y < 744; y += 4) assert.equal(await hovered(320, y), 0, '滑过第 1 题不铺底色 ' + y);
  for (let x = 170; x < 760; x += 10) assert.equal(await hovered(x, 687), 0, '两行之间不铺底色 ' + x);
  await starts();
  await tapAt(320, 687);
  await page.waitForTimeout(700);
  assert.deepEqual(await starts(), [], '点空隙不出声');
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: -900 });
  await page.waitForTimeout(240);
  assert.equal(await hovered(780, 232), 1, '泡泡悬着照旧铺一层');
  await center(entry);
  await tapAt(234, 669);
  await lit(2);
  assert.equal(await guide.count(), 0);
  await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
  await lit(2);
  assert.equal(await stage.locator('.bk-read-preview').count(), 0, '点一句只亮这一句');
  assert.deepEqual(await page.evaluate(() => window.heardParts), ['字词句运用第 1 题里的一句']);
  const [one] = await starts();
  assert.ok(one > 0, '停着点一句，从这一句起读 ' + one);
  await shot('点一句');
  await page.locator('#cv-hold').tap();
  await page.locator('#st-reader').getByRole('button', { name: '接着读' }).tap();
  await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
  await tapAt(420, 706);
  await lit(5);
  await lit(6);
  await tapAt(234, 669);
  await lit(2);
  await lit(3);
  const [on, ahead, back] = await starts();
  assert.ok(on === one && ahead > one && back === one, '接着读和跳着读的起点 ' + [on, ahead, back]);
  await shot('跳着读');
  assert.equal(await stage.locator('.bk-read-preview').count(), 0, '连着读也只亮当前这一截');
  await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
  assert.equal(await stage.locator('.bk-say g:not(.bk-gone)').count(), 0, '读完这一题收掉底色');
  assert.ok((await page.evaluate(() => window.heardParts.slice(1))).every(t => t === '字词句运用第 1 题'));
  await page.locator('#cv-hold').tap();
  await page.locator('#st-reader').getByRole('button', { name: '朗读', exact: true }).tap();
  await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
  assert.equal(await page.locator('#st-play').isVisible(), false);
  await page.locator('#cv-hold').tap();
  const pause = page.locator('#st-reader').getByRole('button', { name: '停一下' });
  await pause.waitFor();
  await shot('朗读');
  await pause.tap();
  await page.locator('#cv-hold[data-reader="接着读"]').tap();
  await page.locator('#st-reader').waitFor({ state: 'hidden' });
  await select('迎和追', 3, 'meet');
  await guide.locator('.bk-guide-motion').waitFor();
  await shot('演一演');
  await state('meet', 1).waitFor();
  await page.locator('#st-pp').tap();
  await shot('迎上去');
  await page.setViewportSize(portrait);
  await page.waitForTimeout(460);
  await shot('竖屏');
  await page.setViewportSize(landscape);
  await page.waitForTimeout(460);
  await other.tap();
  await state('fingers').waitFor({ state: 'attached' });
  await shot('换个讲法');
  await close();
  assert.deepEqual(
    heard.filter(([, , status]) => status === 200).map(([, m]) => m),
    [null, 'meet', 'fingers']
  );
  console.log('园地一的朗读、点字、取消选组、换讲法和来回转屏通过');
  const turnTo = async (title) => {
    const { toc } = material.lessons.find((l) => l.title === title);
    await page.locator('#st-toc').tap();
    await entry.waitFor({ state: 'detached' });
    await page.locator('#st-toc').waitFor({ state: 'hidden' });
    await stage.locator('canvas.bk-page').nth(1).waitFor();
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    const [l, t, r, b] = toc.box;
    const point = () => at(material.toc.indexOf(toc.n), ((l + r) * 500) / first.pages[0].w, ((t + b) * 500) / first.pages[0].h);
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await point())[1] - page.viewportSize().height * 0.34 });
    await page.waitForTimeout(320);
    const fresh = lines();
    await page.touchscreen.tap(...(await point()));
    const got = await fresh;
    await page.waitForFunction((t) => document.querySelector('#st-ttl')?.textContent === t, title);
    await center(entry);
    await shot(title);
    return got;
  };
  await turnTo('语文园地五');
  async function ask(phase = '定格', text) {
    if (text) await service.enqueueTranscript(text);
    const btn = await page.locator('#cv-hold').boundingBox();
    const [before, count] = await page.evaluate(() => [window.guideBytes, window.guideTurns.length]);
    await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
    await page.mouse.down();
    try {
      await page.waitForFunction((n) => window.guideBytes >= n + 19200, before);
    } finally {
      await page.mouse.up();
    }
    await page.waitForFunction((n) => window.guideTurns.length > n, count);
    const turn = await page.evaluate(() => window.guideTurns.at(-1));
    const root = join(temp, 'service', '.sandbox', 'ws');
    const run = JSON.parse(readFileSync(join(root, 'conversations', 'chinese-tutor', turn.date + '.' + turn.job + '.run.json'), 'utf8'));
    if (phase !== '开播前') {
      assert.ok(run.boards?.[0], phase + '时应有书页截图');
      assert.equal(readFileSync(join(root, run.boards[0])).readUInt16BE(0), 0xffd8);
      assert.ok(run.prompt.includes(phase === '收起后' ? '本轮第一张附图是提问时的书页，讲解已经收起。' : '本轮第一张附图是提问时书上的定格画面。'));
    }
    return run.prompt;
  }
  const requestHint = async (phase) => {
    const reads = heard.length;
    const prompt = await ask(phase, '银行这一组我想先猜意思。');
    assert.ok(prompt.includes('讲法11') && !prompt.includes('讲法1「'), phase + '时只应给银行和飞行这一组');
    const choice = page.locator('#st-choice');
    const hint = choice.getByRole('button', { name: '给点提示' });
    await hint.waitFor();
    assert.deepEqual(await choice.locator('.bubble-action').allTextContents(), ['给点提示']);
    // 未点时仍是原来的讲法或书页。点了只看当前组的短提示，听不到完整示范。
    assert.equal(heard.length, reads);
    assert.equal(await guide.count(), phase === '定格' ? 1 : 0);
    if (phase === '定格') assert.equal(await guide.getAttribute('data-method'), 'travel');
    await shot(phase + '选提示');
    const read = page.waitForResponse(r => {
      const url = new URL(r.url());
      return url.pathname === '/api/kid/textbook/read' && url.searchParams.get('method') === 'clues' && !url.searchParams.has('audio');
    });
    await hint.tap();
    const response = await read;
    assert.equal(response.status(), 200);
    const params = new URL(response.url()).searchParams;
    assert.equal(params.get('guide'), bank.id);
    assert.equal(params.get('clip'), 'hint');
    assert.equal(params.get('from'), '0');
    assert.equal((await response.json()).times[0].length, stop);
    await state('clues', stop - 1).waitFor();
    await page.locator('#st-pp[data-s^=off]').waitFor();
    assert.equal(await guide.getAttribute('data-step'), String(stop - 1));
    assert.equal(await guide.locator('.bk-guide-sounds, .bk-guide-paper').count(), 0);
    assert.equal(await other.isVisible(), false);
    await page.locator('#st-guide-full').waitFor();
    assert.equal(await choice.isVisible(), false, '提示问完，留出书页让孩子自己试');
    await shot(phase + '短提示');
    return prompt;
  };
  await requestHint('开播前');
  await page.locator('#cv-hold').tap();
  await page.locator('#st-choice').waitFor();
  assert.deepEqual(await page.locator('#st-choice .bubble-action').allTextContents(), ['讲一讲', '再听一遍']);
  await shot('提示后点老师');
  await close();
  await select('银行和飞行', 10, 'travel');
  await state('travel', 0).waitFor();
  assert.equal(await guide.locator('.bk-guide-sounds').count(), 0);
  await guide.locator('.bk-guide-sounds').waitFor();
  await shot('银行');
  await state('travel', paired).waitFor();
  await shot('行');
  await page.locator('#st-pp').tap();
  assert.deepEqual(await guide.locator('.bk-guide-sounds tspan').allTextContents(), ['yín háng', 'fēi xíng']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(450);
  await shot('手机读音');
  await page.setViewportSize(landscape);
  await page.waitForTimeout(450);
  await page.locator('#st-pp').tap();
  await state('travel', travel.steps.length - 1).waitFor();
  assert.equal(await guide.locator('.bk-guide-paper').textContent(), '步行');
  assert.equal(await guide.locator('.bk-guide-sounds').count(), 0);
  await shot('试读');
  await page.locator('#st-pp[data-s^=off]').waitFor();
  assert.equal(await guide.getAttribute('data-step'), String(travel.steps.length - 1));
  const prompt = await requestHint('定格');
  assert.ok(prompt.includes('银行和飞行') && prompt.includes('已播完'));
  assert.ok(prompt.includes('题下白纸已写「步行」') && prompt.includes('讲法「放进句子里」'));
  const ended = await ask();
  assert.match(ended, /本次只播放提示.*已播完/s);
  assert.ok(!ended.includes('题下白纸已写'));
  await page.locator('#cv-hold[data-voice="idle"]').waitFor();
  await page.locator('#st-guide-full').tap();
  await state('clues', firstSound).waitFor();
  await shot('看开头');
  const middle = await ask();
  assert.ok(middle.includes('讲法「先猜意思」') && middle.includes('停在第 ' + (firstSound + 1) + ' 步'));
  assert.ok(middle.includes('标了读音银行（yín háng）') && !middle.includes('题下白纸已写'));
  await page.locator('#cv-hold[data-voice="idle"]').waitFor();
  await close();
  const closed = await requestHint('收起后');
  assert.ok(closed.includes('孩子已收起讲解') && closed.includes('讲法「先猜意思」'));
  await close();
  await select('种子和种地', 10, 'plant');
  assert.equal(await other.isVisible(), false);
  await close();
  console.log('园地五开播前选组、末组定格、气泡换提示、提示停点、同法示范和收起后追问通过');
  await turnTo('语文园地六');
  await page.touchscreen.tap(...(await at(0, 368, 505)));
  const pad = stage.locator('.bk-pad-grid');
  await pad.waitFor();
  const r = await pad.boundingBox();
  await page.mouse.move(r.x + 0.4 * r.width, r.y + 0.3 * r.height);
  await page.mouse.down();
  await page.mouse.move(r.x + 0.6 * r.width, r.y + 0.7 * r.height, { steps: 4 });
  await page.mouse.up();
  await stage.locator('.bk-pad-btns .pri').tap();
  const ink = stage.locator('.bk-cells [data-cell="83.78-格2"]');
  await ink.waitFor({ state: 'attached' });
  const stroke = await ink.getAttribute('d');
  assert.ok(stroke);
  await stage.locator('.bk-pad-x').tap();
  await select('锋、峰、蜂', 3, 'ridge');
  await state('ridge', 2).waitFor();
  await shot('山字旁');
  await page.locator('#st-pp').tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(440);
  await shot('手机偏旁');
  await page.setViewportSize(landscape);
  await page.waitForTimeout(440);
  await page.locator('#st-pp').tap();
  await state('ridge', 3).waitFor();
  assert.equal(await guide.locator('.bk-guide-light').count(), 1);
  await shot('选字');
  await close();
  assert.equal(await ink.getAttribute('d'), stroke);
  console.log('园地六的局部高亮、留空和手写保留通过');
  await turnTo('语文园地八');
  await entry.tap();
  await state('chairs', 0).waitFor();
  await page.locator('#st-pp.on').waitFor();
  await shot('空位');
  await state('chairs', 5).waitFor({ timeout: 25000 });
  assert.equal(await guide.locator('.bk-guide-outline').getAttribute('fill'), 'none');
  await shot('第六幅');
  await other.tap();
  await state('listen').waitFor({ state: 'attached' });
  assert.equal(await guide.locator('*').count(), 0);
  await page.locator('#st-pp.on').waitFor();
  await page.waitForTimeout(260);
  await shot('听一句');
  const fits = async () => {
    const top = (await at(2, 196, 202))[1],
      bottom = (await at(2, 770, 665))[1];
    const cap = await page.locator('#cv-cap').boundingBox();
    const hold = await page.locator('#cv-hold').boundingBox();
    assert.ok(top > 58 && bottom < cap.y, JSON.stringify({ top, bottom, cap }));
    assert.ok(hold.y >= bottom || hold.x + hold.width < (await at(2, 196, 202))[0], JSON.stringify({ top, bottom, hold }));
  };
  await fits();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(440);
  await shot('手机听一句');
  await fits();
  await page.setViewportSize(landscape);
  await page.waitForTimeout(440);
  await fits();
  await close();
  console.log('园地八的留白、无标记听辨和插图取景通过');
  // 回到园地一，模拟配音暂时不可用，仍能看示范和字幕。
  await turnTo('语文园地一');
  let unavailable = 0;
  await page.route('**/api/kid/textbook/read?*', (route) => {
    unavailable++;
    return route.fulfill({ status: 503, body: '' });
  });
  await select('穿和披', 3, 'coat');
  // 前两句先让孩子做动作。无配音时按字幕字数计时，逐步确认尚未亮出答案。
  await state('coat', 1).waitFor({ state: 'attached' });
  assert.equal(await guide.locator('.bk-guide-light').count(), 0);
  assert.match(await page.locator('#cv-cap').textContent(), /哪一次是披/);
  await guide.locator('.bk-guide-light').waitFor();
  assert.equal(await guide.getAttribute('data-step'), '2');
  assert.ok(unavailable && !(await other.isVisible()));
  await shot('只有字幕');
  await close();
  const review = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const query = new URLSearchParams({ file: basename(file), lesson: '语文园地五@68', page: '68', zone: bank.id, method: travel.id, step: String(paired + 1) });
  const voice = review.waitForResponse(
    (r) => r.ok() && r.url().includes('/api/parent/books/guide-read?') && new URL(r.url()).searchParams.get('method') === 'travel'
  );
  await review.goto(service.base + '/parent/book-guides?' + query);
  await review.locator('.bk-guide[data-method="travel"][data-step="' + paired + '"]').first().waitFor();
  assert.equal((await (await voice).json()).times.length, travel.steps.length);
  assert.equal(await review.locator('.methods [role=tab]').count(), 11);
  assert.deepEqual(await review.locator('.bk-guide-sounds tspan').allTextContents(), ['yín háng', 'fēi xíng']);
  if (out) await review.screenshot({ path: join(out, engine + '-家长试听.png') });
  await review.close();
  console.log(engine + ' 无声字幕和家长试听通过');
  assert.deepEqual(failures, []);
} catch (e) {
  await shot('排查');
  throw e;
} finally {
  await browser?.close();
  await service.close();
}
