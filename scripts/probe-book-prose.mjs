#!/usr/bin/env node
/**
 * 语文跟学与自己做的真书验收。题目、手势、答案都从给定的讲稿包里读，加题不用改这里。
 * 在临时家庭里按讲稿上的路线划、点、连、盖、描、拖，再到答卷上写字、连线或听词，核对进度、勋章和重进。
 * 配音、老师和认图只走本机替身，写字题的认图回复按答案给，不说明真模型认得准不准。
 * PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-prose.mjs --pdf <原件> --pack <讲稿包> [--zone 题号] [--view 宽x高] [--left] [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { proseSteps, walkZones } from '../src/schema/index.ts';
import { pageService } from './_page-service.mjs';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), only = opt('--zone'), out = opt('--out'), engine = opt('--browser') ?? 'webkit', left = process.argv.includes('--left');
const [width, height] = (opt('--view') ?? '1194x834').split('x').map(Number);
if (!pdf || !pack || !process.env.PLAYWRIGHT_CORE) throw new Error('需要 --pdf、--pack 和 PLAYWRIGHT_CORE');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const text = readFileSync(pack, 'utf8'), { content } = JSON.parse(text);
const found = [];
for (const p of content.pages) walkZones(p.zones, z => { if (z.prose && (!only || z.id === only)) found.push({ page: p.page, zone: z.id, prose: z.prose, box: z.box }); });
assert.ok(found.length, '讲稿包里没有要验的跟学');

const browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
try { for (const q of found) await probe(q); } finally { await browser.close(); }

async function probe({ page: n, zone, prose, box }) {
  const task = prose.task, name = n + '.' + zone, failures = [], asked = [];
  const lesson = content.lessons.findLast(l => l.pages ? l.pages[0] <= n && n <= l.pages.at(-1) : l.from <= n);
  const service = await pageService(probeDir('cotutor-probe-prose-'), { sandbox: true, chineseTextbook: resolve(pdf), transcript: '我说的是' + (task.kind === 'oral' ? task.hear?.words.slice(0, task.hear.least).join('，') : '这道题'),
    audioMs: 180, chineseLesson: { title: lesson.title, page: n, y: box[1] }, squareAnswers: ['?'] });
  let page;
  try {
    const imported = await fetch(service.base + '/api/parent/books/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
    assert.equal(imported.status, 200, await imported.text());
    page = await browser.newPage({ viewport: { width, height }, isMobile: engine === 'webkit', hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: 1 });
    page.setDefaultTimeout(15000);
    // 刷新会取消还在路上的播放记录，WebKit 报成跨域。发件箱下次用原编号重送（src/ui/kid/play-outbox.ts），不算错
    page.on('pageerror', e => { if (!/\/play due to access control checks/.test(e.message)) failures.push(e.message); });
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
    const shot = async label => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: join(out, [zone, width, String(++shots).padStart(2, '0'), label].join('-') + '.png') }); } };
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
    const tapIn = async (locator) => {
      const r = await locator.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: r.y + r.height / 2 - height * .45 });
      await page.waitForTimeout(350);
      await locator.tap();
    };
    await enter();
    const marks = stage.locator('.bk-prose-marks[data-zone="' + zone + '"]'), entry = marks.locator('.bk-prose-entry'), pencil = marks.locator('.bk-page-pencil');
    const guide = stage.locator('.bk-prose'), paper = stage.locator('.bk-prose-paper');
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await entry.boundingBox()).y - height * .3 });
    await page.waitForTimeout(400);
    await shot('原页');
    await tapIn(entry);
    await guide.waitFor();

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
    const save = r => r.request().method() === 'PUT' && r.url().includes('/textbook/prose?');
    const medal = stage.locator('.bk-prose-badge');
    if (task.kind === 'oral') {
      await paper.waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      await shot('自己做');
      if (task.words) {
        const w = paper.locator('.bk-prose-word').nth(7), r = await w.boundingBox();
        await drag(Array.from({ length: 12 }, (_, i) => [r.x + r.width * (.1 + i * .07), r.y + r.height / 2]));
        await page.waitForTimeout(250);
        await shot('听一个词');
        assert.ok(asked.some(([, path, line]) => path === 'prose-voice' && line === task.words[7].id), '划过词要听到这个词');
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
      await tapIn(pencil);
      await paper.waitFor();
      await page.waitForTimeout(300);
      await shot('答卷');
      const submit = paper.getByRole('button', { name: '给老师看' });
      const hand = async () => { const [r] = await Promise.all([page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('/textbook/prose?')), submit.tap()]); return r.json(); };
      if (task.kind === 'link') {
        const end = async id => paper.locator('.bk-prose-links').evaluate((el, at) => { const off = window.frameElement.getBoundingClientRect(), svg = el.querySelector('svg'), r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width; return [off.x + r.x + at[0] * k, off.y + r.y + at[1] * k]; }, (height > width && task.tall ? task.tall : task.wide).spots[id]);
        const link = async ([a, b]) => { const [p, q] = [await end(a), await end(b)]; await Promise.all([page.waitForResponse(save), drag(Array.from({ length: 12 }, (_, i) => [p[0] + (q[0] - p[0]) * i / 11, p[1] + (q[1] - p[1]) * i / 11]))]); };
        const swapped = task.answers.map(([a, b]) => [a, b]);
        const wrong = swapped.slice(2, 4); [wrong[0][1], wrong[1][1]] = [wrong[1][1], wrong[0][1]];
        for (const l of swapped) await link(l);
        await shot('连反一组');
        const first = await hand();
        assert.equal(first.verdict, 'retry');
        await page.waitForTimeout(500);
        await shot('再看看');
        for (const l of task.answers.slice(2, 4)) await link(l);
        const all = await hand();
        assert.equal(all.progress.done, true);
      } else {
        for (const b of task.blanks) {
          const r = await paper.locator('[data-cell="' + b.id + '"]').boundingBox();
          await drag([[.2,.3],[.5,.28],[.8,.3]].map(([x, y]) => [r.x + r.width * x, r.y + r.height * y]));
          const wait = page.waitForResponse(save);
          await drag([[.5,.15],[.5,.5],[.45,.85]].map(([x, y]) => [r.x + r.width * x, r.y + r.height * y]));
          await wait;
        }
        await page.waitForTimeout(300);
        await shot('写好');
        assert.equal((await hand()).verdict, 'unavailable', '替身没给够答案时说看不清');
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
    if (task.kind !== 'write') await medal.first().waitFor();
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
