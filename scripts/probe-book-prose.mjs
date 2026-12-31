#!/usr/bin/env node
/**
 * 语文跟学与自己做的真书验收。题目、手势、答案都从给定的讲稿包里读，加题不用改这里。
 * 在临时家庭里按讲稿上的路线划、点、连、盖、描、拖，再到答卷上写字、连线、排序或听词，核对进度、勋章和重进。
 * 进跟学前先听一段朗读，跟学时顶栏不能露出按钮。
 * 写字题从书上的格子进，验大田字格的开合、换格、擦掉、漏填先交、订正和勋章。题面和印上的汉字要按笔画画，不用系统楷体。
 * 配音、老师和认图只走本机替身，写字题的认图回复按答案给，不说明真模型认得准不准。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-prose.mjs --pdf <原件> --pack <讲稿包> [--zone 题号] [--view 宽x高] [--left] [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageRegions, proseSteps, walkZones, zoneRegions } from '../src/schema/index.ts';
import { lessonName } from '../src/chalk/kit/book.ts';
import { lessonAt, pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), only = opt('--zone'), out = opt('--out'), engine = opt('--browser') ?? 'webkit', left = process.argv.includes('--left');
const [width, height] = (opt('--view') ?? '1194x834').split('x').map(Number);
if (!pdf || !pack || !process.env.PLAYWRIGHT_CORE) throw new Error('需要 --pdf、--pack 和 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const text = readFileSync(pack, 'utf8'), { content } = JSON.parse(text);
const found = [];
for (const p of content.pages) walkZones(p.zones, z => { if (z.prose && (!only || z.id === only)) found.push({ page: p.page, zone: z.id, prose: z.prose, box: z.box, regions: zoneRegions(z) }); });
assert.ok(found.length, '讲稿包里没有要验的跟学');

const browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
try { for (const q of found) await probe(q); } finally { await browser.close(); }

/** 这张 PDF 页的高宽比，把千分比换成屏幕距离用 */
async function ratio(n) {
  ratio.doc ??= getDocument({ data: new Uint8Array(readFileSync(resolve(pdf))) }).promise;
  const v = (await (await ratio.doc).getPage(n)).getViewport({ scale: 1 });
  return v.height / v.width;
}
/** 认图替身依次回的字：先漏最后一格、写错倒数第二格，再改对 */
function readings(task) {
  if (task.kind !== 'write') return [];
  const words = task.blanks[0].as === 'words', right = task.blanks.map(b => words ? '蓝蓝的 对' : task.answers[b.id][0]);
  return [[...right.slice(0, -2), words ? '兰兰的 错' : task.blanks[0].as ? '；' : '错'].join('\n'), right.slice(-2).join('\n')];
}

async function probe({ page: n, zone, prose, box, regions }) {
  const task = prose.task, name = n + '.' + zone, failures = [], asked = [];
  const lesson = lessonAt(content.lessons, n, box);
  // 各单元的「语文园地」同名，要带上单元名去开
  const service = await pageService(probeDir('cotutor-probe-prose-'), { sandbox: true, chineseTextbook: resolve(pdf), transcript: '我说的是' + (task.kind === 'oral' ? task.hear?.words.slice(0, task.hear.least).join('，') : '这道题'),
    audioMs: 180, chineseLesson: { title: lessonName(content.lessons, lesson), page: n, y: box[1] }, proseAnswers: readings(task) });
  let page;
  try {
    const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
    assert.equal(imported.status, 200, await imported.text());
    page = await browser.newPage({ viewport: { width, height }, isMobile: engine === 'webkit', hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: 1 });
    page.setDefaultTimeout(15000);
    // 刷新会取消还在路上的请求，WebKit 报成跨域。页面和接口同源，没有真的跨域，不算错
    page.on('pageerror', e => { if (!/\/api\/kid\/\S+ due to access control checks/.test(e.message)) failures.push(e.message); });
    const details = [];
    page.on('request', request => {
      const url = new URL(request.url());
      if (request.method() === 'GET' && url.pathname === '/api/kid/textbook/prose' && url.searchParams.has('zone'))
        details.push([url.searchParams.get('page'), url.searchParams.get('zone')]);
    });
    page.on('response', r => {
      const url = new URL(r.url());
      if (url.pathname.startsWith('/api/kid/textbook/prose')) asked.push([r.request().method(), url.pathname.split('/').at(-1), url.searchParams.get('line') ?? '', r.status()]);
      if (url.pathname.startsWith('/api/kid/') && r.status() >= 400) failures.push(r.status() + ' ' + r.request().method() + ' ' + url.pathname + url.search);
    });
    // 假麦：一直有声音进来，不碰真的麦克风
    await page.addInitScript(() => {
      if (window !== window.top) return;
      localStorage.setItem('kid-mic-ok', '1');
      let mic;
      const wake = () => { mic ??= new AudioContext(); mic.resume().catch(() => {}); };
      document.addEventListener('pointerdown', wake, true);
      document.addEventListener('touchend', wake, true);
      MediaDevices.prototype.getUserMedia = async () => {
        wake();
        const osc = mic.createOscillator(), dst = mic.createMediaStreamDestination();
        osc.connect(dst); osc.start();
        return dst.stream;
      };
      window.sentBytes = 0; window.turns = 0;
      window.WebSocket = class extends WebSocket {
        send(data) { if (typeof data !== 'string') window.sentBytes += data.byteLength || 0; super.send(data); }
        constructor(...args) { super(...args); this.addEventListener('message', e => { if (typeof e.data === 'string' && JSON.parse(e.data).t === 'turn') window.turns++; }); }
      };
    });
    // 老师站右边是孩子在首页选的，随首页数据下发
    if (left) await page.route(u => u.pathname === '/api/kid/home', async route => {
      const res = await route.fetch();
      await route.fulfill({ response: res, json: { ...await res.json(), hand: 'left' } });
    });
    let shots = 0;
    /** 题面、板书和印上的汉字都按笔画画，不能落到系统楷体上，Safari 会换成宋体 */
    const drawn = async () => assert.deepEqual(await stage.locator(':is(.bk-prose,.bk-prose-paper,.bk-prose-badge) svg text').evaluateAll(all =>
      all.filter(t => /Kaiti/.test(getComputedStyle(t).fontFamily) && /\p{Script=Han}/u.test(t.textContent)).map(t => t.textContent)), [], '这几个字用了系统楷体');
    const shot = async label => { await drawn(); if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: join(out, [zone, width, String(++shots).padStart(2, '0'), label].join('-') + '.png') }); } };
    const stage = page.frameLocator('#st-frame');
    const enter = async () => {
      await page.goto(service.base);
      // 刷新后直接回到正上着的课
      if (await page.locator('#tutor.on').waitFor({ timeout: 2500 }).then(() => true, () => false)) {
        await stage.locator('.bk-prose-marks[data-zone="' + zone + '"]').waitFor({ state: 'attached' });
        return void await page.waitForTimeout(500);
      }
      await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').evaluate(b => b.click());
      const tile = page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]');
      await tile.waitFor();
      await page.waitForTimeout(500);
      await tile.tap();
      await stage.locator('.bk-prose-marks[data-zone="' + zone + '"]').waitFor({ state: 'attached' });
      await page.waitForTimeout(500);
    };
    // 窄屏上老师的头像停在左边正中，会盖住题首标记，所以滚到头像上方再点
    const tapIn = async (locator) => {
      const r = await locator.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: r.y + r.height / 2 - height * .3 });
      await page.waitForTimeout(350);
      // 一课的最后一页滚不上去，就往下让一让
      try { await locator.tap({ timeout: 3000 }); }
      catch { await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: -height * .25 }); await page.waitForTimeout(350); await locator.tap(); }
    };
    await enter();
    const marks = stage.locator('.bk-prose-marks[data-zone="' + zone + '"]'), entry = marks.locator('.bk-prose-entry'), pencil = marks.locator('.bk-page-pencil');
    const guide = stage.locator('.bk-prose'), paper = stage.locator('.bk-prose-paper');
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await entry.boundingBox()).y - height * .3 });
    await page.waitForTimeout(400);
    await shot('原页');
    // 先听一段朗读再停下。进了跟学，顶栏不能留着播放键，按到会在跟学里念课文
    const sign = page.locator('#cv-hold'), play = page.locator('#reader-play');
    await page.locator('#cv-hold[data-reader="朗读"]').waitFor();
    await sign.tap();
    await play.tap();
    await page.locator('#cv-hold[data-reader="朗读中"]').waitFor();
    await sign.tap();
    await page.waitForTimeout(450);
    if (await page.locator('#reader-play[data-action="停一下"]').isVisible()) await play.tap();
    await page.keyboard.press('Escape');
    assert.deepEqual(details, [], '原页不取跟学正文');
    await tapIn(entry);
    await guide.waitFor();
    assert.deepEqual(details, [[String(n), zone]], '点击仅取当前一题');
    assert.deepEqual(await page.locator('#stage .top button:visible').evaluateAll(all => all.map(b => b.id)), [], '跟学时顶栏还露着按钮');
    // 第一张板书可以只有画
    if (prose.boards[0].wide.art.some(s => s.k === 'text' && s.face !== 'sans' && !s.after)) await guide.locator('[data-hanzi]').first().waitFor({ state: 'attached' });

    /** 沿画面上的点拖。鼠标当手指用，走真实的指针事件 */
    const drag = async (points, upto = 1) => {
      const last = Math.max(1, Math.round((points.length - 1) * upto));
      await page.mouse.move(...points[0]);
      await page.mouse.down();
      for (const p of points.slice(1, last + 1)) { await page.mouse.move(...p); await page.waitForTimeout(8); }
      await page.mouse.up();
    };
    const cuePoints = () => guide.locator('.bk-roll-current .bk-prose-cue > path').first().evaluate(el => {
      const off = window.frameElement.getBoundingClientRect(), m = el.getScreenCTM(), total = el.getTotalLength();
      return Array.from({ length: 25 }, (_, i) => { const p = el.getPointAtLength(total * i / 24).matrixTransform(m); return [off.x + p.x, off.y + p.y]; });
    });
    const save = r => r.request().method() === 'PUT' && r.url().includes('/textbook/prose?');
    /** 书上印的一格在屏幕上的位置。从题首标记量过去 */
    const fromBook = async (i = 0) => {
      const r = await entry.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: r.y - height * .3 });
      await page.waitForTimeout(350);
      const at = await entry.boundingBox(), k = await stage.locator('svg:has(> .bk-cells)').evaluate(el => el.getBoundingClientRect().width / el.viewBox.baseVal.width);
      const [l, t, rr, bb] = (regions.find(g => g.id === task.blanks[i].region) ?? pageRegions(content.pages.find(p => p.page === n)).find(g => g.id === task.blanks[i].region)).box;
      let y = at.y + at.height / 2 + ((t + bb) / 2 - prose.entry[1]) * await ratio(n) * k;
      // 横着拿手机，题首和空不在同一屏
      if (y > height * .8) { await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: y - height * .5 }); await page.waitForTimeout(350); y += (await entry.boundingBox()).y - at.y; }
      await page.touchscreen.tap(at.x + at.width / 2 + ((l + rr) / 2 - prose.entry[0]) * k, y);
      await paper.waitFor();
    };
    const desk = paper.locator('.bk-blank-window'), target = b => paper.locator('.bk-blank-target:has([data-cell="' + b.id + '"])');
    const ink = b => target(b).locator('path').count();
    /** 在大田字格里写两笔 */
    const write = async () => {
      const r = await desk.boundingBox(), to = ([x, y]) => [r.x + r.width * x, r.y + r.height * y];
      for (const line of [[[.2,.3],[.5,.28],[.8,.3]], [[.5,.15],[.5,.5],[.45,.85]]]) await Promise.all([page.waitForResponse(save), drag(line.map(to))]);
    };
    const writeAll = async (hand, submit) => {
      const blanks = task.blanks, last = blanks.at(-1), wrong = blanks.at(-2);
      assert.equal(await pencil.count(), 0, '写字题从书上的格子进，页边不放铅笔');
      const open = await desk.boundingBox();
      const long = blanks[0].as === 'words';
      assert.ok(long ? open.width / open.height > 2.9 && open.width >= 230 : Math.abs(open.width - open.height) < 1.5 && open.width >= 180, '白板大小不对 ' + JSON.stringify(open));
      assert.equal(await target(blanks[0]).getAttribute('aria-pressed'), 'true', '点书上哪一格就开哪一格');
      for (const b of blanks) {
        const r = await target(b).boundingBox(), hit = await target(b).locator('i').boundingBox();
        assert.ok(hit.width >= 43.9 && hit.height >= 43.9 && r.y > 40 && r.x >= 0 && r.x + r.width <= width && r.y + r.height <= height
          && (r.y + r.height <= open.y || r.x + r.width <= open.x || open.x + open.width <= r.x), b.id + ' 要够点，不能被白板盖住 ' + JSON.stringify(r));
      }
      assert.equal(await paper.getByRole('button', { name: '橡皮擦' }).count(), 0);
      assert.equal(await submit.isEnabled(), false);
      const place = await target(last).boundingBox();
      for (const b of blanks.slice(0, -1)) {
        if (b !== blanks[0]) await target(b).tap();
        assert.deepEqual(await desk.boundingBox(), open, '换格时白板不动');
        await write();
        // 老师和按钮都不压着白板
        const parts = await Promise.all([page.locator('#cv-hold').boundingBox(), ...[desk, paper.locator('.bk-blank-clear'), paper.locator('.bk-blank-next'), submit].map(async l => await l.count() ? l.boundingBox() : null)]);
        for (const [i, p] of parts.entries()) for (const q of parts.slice(i + 1)) assert.ok(!p || !q || p.x + p.width <= q.x + 1 || q.x + q.width <= p.x + 1 || p.y + p.height <= q.y + 1 || q.y + q.height <= p.y + 1, '叠在一起了 ' + JSON.stringify([p, q]));
        assert.equal(await ink(b), 2, '小格跟着显示');
        assert.equal(await target(b).getAttribute('aria-pressed'), 'true', '写完不自动跳格');
        if (b === blanks[0]) await shot('写一格');
      }
      // 擦掉只清眼前这一格，换别的格接着写
      await Promise.all([page.waitForResponse(save), paper.locator('.bk-blank-clear').tap()]);
      assert.deepEqual(await Promise.all([ink(wrong), ink(blanks[0])]), [0, blanks[0] === wrong ? 0 : 2]);
      await write();
      // 点题面空白处收起，字留着，题面不挪动
      const top = await paper.locator('.bk-prose-question').boundingBox();
      await page.touchscreen.tap(top.x + top.width / 2, top.y + 5);
      await desk.waitFor({ state: 'detached' });
      assert.deepEqual(await target(last).boundingBox(), place, '收起时题面不挪动');
      assert.equal(await paper.getByRole('button', { name: '橡皮擦' }).count(), 0);
      await shot('收起');
      // 漏一格先问。去补写打开漏的那一格
      await submit.tap();
      await paper.getByText('还有 1 处没写，可以先交。').waitFor();
      await page.waitForTimeout(300);
      await shot('漏一格');
      await paper.getByRole('button', { name: '去补写' }).tap();
      assert.equal(await target(last).getAttribute('aria-pressed'), 'true');
      await desk.waitFor();
      await submit.tap();
      await desk.waitFor({ state: 'detached' });
      const early = await hand(paper.getByRole('button', { name: '先交' }));
      assert.equal(early.verdict, 'retry');
      await page.waitForTimeout(500);
      assert.equal(await desk.count(), 0, '批完白板不自己弹出');
      assert.equal(await target(wrong).getAttribute('aria-pressed'), 'true', '要改的第一格亮起来');
      assert.equal(await submit.isEnabled(), false, '没改就不用再交');
      await shot('再看看');
      // 旧字还在，落下第一笔就清掉
      await target(wrong).tap();
      await desk.waitFor();
      assert.equal(await ink(wrong), 2);
      await shot('改这一格');
      await write();
      assert.equal(await ink(wrong), 2, '旧字没有清掉');
      await target(last).tap();
      await write();
      const all = await hand(submit);
      assert.equal(all.progress.done, true, JSON.stringify(all));
      await medal.first().waitFor();
      // 得了勋章再从书上点进来，先看整张，再点格还能写
      await page.waitForTimeout(700);
      await shot('勋章');
      await paper.locator('.bk-page-close').tap();
      await paper.waitFor({ state: 'detached' });
      await fromBook(1 % blanks.length);
      assert.equal(await desk.count(), 0);
      await target(last).tap();
      await desk.waitFor();
      assert.equal(await submit.count(), 0);
    };
    const steps = proseSteps(prose);
    for (const [i, step] of steps.entries()) {
      await stage.locator('.bk-prose[data-step="' + step.id + '"] .bk-roll-current .bk-prose-hand').waitFor({ timeout: 20000 });
      if (i < 6 || i === steps.length - 1) await shot('跟学' + (i + 1) + '-' + step.do);
      const hand = guide.locator('.bk-roll-current .bk-prose-hand');
      const area = await hand.boundingBox();
      assert.ok(area.width >= 44 && area.height >= 44, step.id + ' 起手区太小 ' + JSON.stringify(area));
      if (step.do === 'light') await hand.tap();
      else {
        // 先走一半松手。拖着走停在原处，连线退回起点，两种都不能算做完
        if (i < 3 && step.do !== 'trace') {
          await drag(await cuePoints(), .5);
          await page.waitForTimeout(450);
          assert.equal(await guide.getAttribute('data-done'), null, step.id + ' 走一半不能算做完');
          await shot('跟学' + (i + 1) + '-半路');
        }
        const strokes = step.do === 'trace' ? prose.boards.flatMap(b => b.wide.art).find(s => s.lit?.step === step.id).lit.strokes.length : 1;
        for (let k = 0; k < strokes; k++) { await guide.locator('.bk-roll-current .bk-prose-cue').waitFor(); await drag(await cuePoints()); await page.waitForTimeout(300); }
      }
      await stage.locator('.bk-prose[data-step="' + step.id + '"][data-done]').waitFor({ timeout: 4000 });
      await page.waitForTimeout(150);
      if (i < 6 || i === steps.length - 1) await shot('跟学' + (i + 1) + '-做完');
      if (i === 1) {
        // 中途收起，下次从这一步接着讲
        await guide.locator('.bk-page-exit').tap();
        await guide.waitFor({ state: 'detached' });
        await page.waitForTimeout(300);
        await tapIn(entry);
        await guide.waitFor();
        const at = await guide.getAttribute('data-step');
        assert.ok([step.id, steps[i + 1]?.id].includes(at), '收起后应接着讲，现在是 ' + at);
        if (at === step.id) {
          const again = guide.locator('.bk-roll-current .bk-prose-hand');
          if (step.do === 'light') await again.tap();
          else for (let k = 0, all = step.do === 'trace' ? 9 : 1; k < all; k++) {
            if (await guide.getAttribute('data-done') !== null) break;
            await guide.locator('.bk-roll-current .bk-prose-cue').waitFor(); await drag(await cuePoints()); await page.waitForTimeout(300);
          }
        }
      }
    }
    for (const s of steps) assert.ok(asked.some(([, path, line, status]) => path === 'prose-voice' && line === s.id && status === 200), '这一步没有配音：' + s.id);
    const medal = stage.locator('.bk-prose-badge');
    if (task.kind === 'oral') {
      await paper.waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await shot('自己做');
      if (task.words) {
        const k = Math.min(7, task.words.length - 1), w = paper.locator('.bk-prose-word').nth(k), r = await w.boundingBox();
        // 跟学讲完后切到答卷，按这一次划词等对应的响应。截图耗时不等于取音耗时。
        const [response] = await Promise.all([
          page.waitForResponse(res => {
            const url = new URL(res.url());
            return url.pathname === '/api/kid/textbook/prose-voice' && url.searchParams.get('line') === task.words[k].id;
          }),
          drag(Array.from({ length: 12 }, (_, i) => [r.x + r.width * (.1 + i * .07), r.y + r.height / 2])),
        ]);
        assert.equal(response.status(), 200, '划过词要听到这个词');
        await shot('听一个词');
      }
      // 按住老师说一句，说到了题里的内容就盖印
      assert.equal(await medal.count(), 0, '还没说过不能有印');
      const btn = await page.locator('#cv-hold').boundingBox(), bytes = await page.evaluate(() => window.sentBytes);
      await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
      await page.mouse.down();
      await page.waitForFunction(n => window.sentBytes >= n + 19200, bytes);
      await shot('按住说');
      await page.mouse.up();
      await page.waitForFunction(() => window.turns > 0);
      await medal.first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(700);
      await shot('盖印');
    } else {
      await page.waitForTimeout(2500);
      await shot('跟学讲完');
      await guide.locator('.bk-page-exit').tap();
      await guide.waitFor({ state: 'detached' });
      if (task.kind !== 'write') { await tapIn(pencil); await paper.waitFor(); }
      else await fromBook();
      await page.waitForTimeout(300);
      await shot('答卷');
      const submit = paper.getByRole('button', { name: '给老师看' });
      const hand = async (button = submit) => { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/textbook/prose?')), button.tap()]); return r.json(); };
      if (task.kind !== 'write') {
        const end = async id => paper.locator('.bk-prose-links').evaluate((el, at) => { const off = window.frameElement.getBoundingClientRect(), svg = el.querySelector('svg'), r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width; return [off.x + r.x + at[0] * k, off.y + r.y + at[1] * k]; }, (height > width && task.tall ? task.tall : task.wide).spots[id]);
        const link = async ([a, b]) => { const [p, q] = [await end(a), await end(b)]; await Promise.all([page.waitForResponse(save), drag(Array.from({ length: 12 }, (_, i) => [p[0] + (q[0] - p[0]) * i / 11, p[1] + (q[1] - p[1]) * i / 11]))]); };
        // 先连错两条再改。连线换掉同一组里的两头，排序跳过第二样
        const order = task.kind === 'order', right = order ? task.answers.slice(1).map((b, i) => [task.answers[i], b]) : task.answers;
        const side = ([a]) => task.columns.findIndex(c => c.left.includes(a));
        const i = order ? 0 : right.findIndex((l, i) => right[i + 1] && side(l) === side(right[i + 1])), pair = right.slice(i, i + 2);
        const wrong = order ? [[pair[0][0], pair[1][1]], ...right.slice(2)] : right.map(l => l === pair[0] ? [l[0], pair[1][1]] : l === pair[1] ? [l[0], pair[0][1]] : l);
        for (const l of wrong) await link(l);
        await shot('连错一处');
        const first = await hand();
        assert.equal(first.verdict, 'retry');
        await page.waitForTimeout(500);
        await shot('再看看');
        if (order) await link(wrong[0]);
        for (const l of pair) await link(l);
        const all = await hand();
        assert.equal(all.progress.done, true);
      } else {
        await writeAll(hand, submit);
      }
      await page.waitForTimeout(1200);
      await shot('交卷以后');
    }
    await paper.locator('.bk-page-close').tap();
    await paper.waitFor({ state: 'detached' });
    await page.waitForTimeout(500);
    await shot('回到原页');
    await enter();
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await entry.boundingBox()).y - height * .3 });
    await page.waitForTimeout(400);
    await medal.first().waitFor();
    if (task.kind !== 'oral') assert.ok(await marks.locator('.bk-prose-written').count(), '重进后书上要有孩子写的');
    await shot('重进');
    assert.deepEqual(failures, []);
    console.log(engine, width + 'x' + height, zone, '通过');
  } catch (e) {
    if (page && out) await page.screenshot({ path: join(out, zone + '-' + width + '-出错.png') }).catch(() => {});
    console.error(zone, width, failures, asked.slice(-6));
    throw e;
  } finally {
    await page?.close();
    await service.close();
  }
}
