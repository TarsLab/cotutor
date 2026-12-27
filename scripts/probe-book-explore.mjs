/**
 * 人教二下逐题验收。给 --pdf、--pack、--zone，可用 --entry 从第几问开始，
 * --write 按答卷格序给出逗号分隔的模拟认图结果，--retry 指定先写错的第几格，--wrong 可给这格初次写的数字。
 * --unit 页数 会从一级目录点进整单元并核对退出重进的位置。
 * --project 其他题号列表 用逗号隔开，检查沿途能打开同一份作品并接着画。
 * --try 看大图、打草稿、独立操作和作答，转屏再读提示，跟学中途回题并续做。默认也核对读题和单句提示不会进入示范。
 * --guide-audio 在临时家庭安装带音包并断网重启，逐句核对普通题跟学录音。不能和点读、交卷合用。
 * 走临时家庭的首页和实际讲稿，默认用本机配音和认图替身，不改孩子的书。
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadWorkspace } from '../src/app/workspace.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { bindBookActivities } from '../src/schema/book-activity.ts';
import { columnChecks, columnFacts } from '../src/schema/book-explore-column.ts';
import { rankFacts } from '../src/schema/book-explore-rank.ts';
import { abacusX, beadY } from '../src/schema/book-explore-abacus.ts';
import { axisFacts, axisX } from '../src/schema/book-explore-axis.ts';
import { placeFacts } from '../src/schema/book-explore-place.ts';
import { clockDuration, clockFacts, clockTrack, timeLabel } from '../src/schema/book-explore-clock.ts';
import { followCues } from '../src/schema/book-grid-voice.ts';
import { guidePeek } from '../src/schema/book-explanation.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { exerciseRegions } from '../src/schema/book-regions.ts';
import { MATH_2B_SOURCE, pageGroups, pencilY } from '../src/schema/book-squares.ts';
import { walkZones } from '../src/schema/zones.ts';
import { watchExploreAudio } from './_book-guide-audio.mjs';
import { sendPaper } from './_book-hand-in.mjs';
import { prepareSquares, touchCue, writeBlank } from './_book-squares.mjs';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const flags = ['pdf', 'pack', 'zone', 'browser', 'out', 'entry', 'write', 'retry', 'view', 'read', 'wrong', 'unit', 'project'];
const { values: opts } = parseArgs({ options: {
  ...Object.fromEntries(flags.map(name => [name, { type: 'string' }])),
  'guide-audio': { type: 'boolean' }, try: { type: 'boolean' },
} });
const recorded = opts['guide-audio'];
if (recorded) assert.ok(!opts.read && !opts.write, '断网验收跟学录音时请单独运行点读和交卷');
const { pdf, pack, zone, out, browser: engine = 'chromium' } = opts;
assert.ok(pdf && pack && zone && process.env.PLAYWRIGHT_CORE, '需要 --pdf、--pack、--zone 和 PLAYWRIGHT_CORE');
assert.ok(['webkit', 'chromium'].includes(engine));
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const raw = readFileSync(pack, 'utf8');
const { content: { pages, lessons, source, toc }, audio } = JSON.parse(raw);
assert.equal(source.sha256, MATH_2B_SOURCE);
const activities = lessonActivities(pages, source.sha256);
bindBookActivities(() => activities);
const plan = activities[zone];
assert.equal(plan?.layout, 'explore', zone);
const sheet = pages.find(p => p.page === plan.page);
const mathPage = sheet.printed;
const chapter = lessons.find(l => !l.parent && l.from <= mathPage && l.to >= mathPage);
const mathTitle = chapter.title;
let question;
walkZones(sheet.zones, q => { if (q.id === zone) question = q; });
const first = plan.starts[Number(opts.entry ?? 1) - 1];
assert.ok(Number.isInteger(first));
if (recorded) assert.ok(audio && question.explanation.audio && !plan.parts[plan.starts.indexOf(first)].work?.program?.bundle,
  '断网验收需要随包录音的普通题');
const fields = pageGroups(zone).flat(), values = opts.write?.split(',');
const retry = opts.retry ? Number(opts.retry) - 1 : -1;
if (opts.retry) assert.ok(values && /^\d+$/.test(values[retry]));
if (opts.wrong) assert.ok(retry >= 0 && /^\d+$/.test(opts.wrong) && opts.wrong !== values[retry]);
const answers = values?.map((s, i) => i !== retry ? s : opts.wrong ?? (s === '0' ? '1' : '0'));
// 相容解要重认整行，普通的数字题只重认改动的格。
const part = plan.parts.find((_, i) => plan.fields[i].includes(retry));
const reread = part?.joint ? plan.fields[plan.parts.indexOf(part)].map(i => values[i]).join('\n') : values?.[retry];
if (answers) assert.equal(answers.length, fields.length, zone + ' 交卷格数');
if (out) mkdirSync(out, { recursive: true });
const service = await pageService(probeDir('cotutor-probe-explore-'), {
  sandbox: true, mathTextbook: resolve(pdf), audioMs: 160, mathPage: opts.unit ? chapter.from : mathPage, mathTitle,
  ...(recorded && { offlineOnly: true, practiceOnly: true }),
  squareAnswers: answers && [answers.join('\n'), ...(retry >= 0 ? [reread] : [])],
});
let browser, page;
const shot = async name => {
  if (out && page) await page.screenshot({ path: resolve(out, [engine, zone, name].join('-') + '.png') });
};
try {
  await run();
} catch (e) {
  await shot('现场').catch(() => {});
  throw e;
} finally {
  await page?.unrouteAll({ behavior: 'wait' });
  await browser?.close();
  await service.close();
}

async function run() {
  if (recorded) {
    // 整册带音副本可能超过家长页上传上限。只把文件装进临时家庭，沿用家庭服务的完整安装校验。
    const ws = loadWorkspace(service.workspace);
    assert.ok(ws.sandbox);
    const result = await installZonePack(ws, raw);
    assert.equal(result.pages, pages.length);
    assert.ok(result.guideAudio?.clips);
    await service.restartOffline();
  } else {
    const imported = await fetch(service.base + '/api/parent/books/import',
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw });
    assert.equal(imported.status, 200, await imported.text());
  }
  browser = await playwright[engine].launch(engine === 'chromium'
    ? { args: QUIET_ARGS, executablePath: process.env.CHROME_BIN } : { executablePath: process.env.WEBKIT_BIN });
  const [width, height] = (opts.view ?? '1024x768').split('x').map(Number);
  page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  await prepareSquares(page);
  const frames = followFrames(zone, first, question.explanation.follow);
  const trace = recorded ? await watchExploreAudio(page, service, question, audio, first, frames) : undefined;
  // 点读需进入实时老师页。纯作答验收另走保留原笔的 HTTP 通路。
  if (!opts.read) await page.route('**/api/kid/home*', async route => {
    const home = await (await route.fetch()).json();
    await route.fulfill({ json: { ...home, ready: false } });
  });
  await page.goto(service.base);
  const tile = page.locator('.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]');
  await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(b => b.click());
  const stage = page.frameLocator('#st-frame');
  // 手机横屏换页时，课本已挂入页面，老师的整张纸可能还在滑动。
  await page.waitForFunction(() => {
    const shelf = document.querySelector('#pages'), panel = shelf.querySelector('.pc.front[data-tutor="math-tutor"]');
    return panel && Math.abs(panel.offsetLeft - shelf.firstElementChild.offsetLeft - shelf.scrollLeft) < 2;
  });
  await tile.waitFor();
  if (height <= 465 && width > height) {
    await shot('横屏书架');
    assert.ok(await tile.evaluate(el => {
      const paper = el.closest('.pc').getBoundingClientRect(), book = el.getBoundingClientRect();
      const caption = el.querySelector('.home-caption').getBoundingClientRect();
      return Math.min(book.bottom, paper.bottom) - Math.max(book.top, paper.top) >= 76 &&
        caption.top >= paper.top - 1 && caption.bottom <= paper.bottom + 1 &&
        getComputedStyle(el.querySelector('.home-face')).filter === 'none';
    }), '手机横屏时从首页能看到并点到本地课本');
  }
  const [material] = await Promise.all([page.waitForResponse(r => r.url().includes('/api/kid/textbook/lines?')), tile.tap()]);
  let lines = await material.json();
  if (opts.unit) {
    const first = lines.pages[0];
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    await page.locator('#st-toc').tap();
    await page.locator('#st-toc').waitFor({ state: 'hidden' });
    await stage.locator('canvas.bk-page').nth(toc.length - 1).waitFor();
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    const [l, t, r, b] = chapter.toc.box;
    const row = () => stage.locator('canvas.bk-page').evaluateAll((nodes, { i, x, y }) => {
      const rect = nodes.sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[i].getBoundingClientRect();
      const offset = window.frameElement.getBoundingClientRect();
      return [rect.x + offset.x + x * rect.width, rect.y + offset.y + y * rect.width];
    }, { i: toc.indexOf(chapter.toc.n), x: (l + r) / (2 * first.w), y: (t + b) / (2 * first.w) });
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: (await row())[1] - height * .34 });
    await page.waitForTimeout(350);
    await shot('总目录');
    const fresh = page.waitForResponse(r => r.ok() && r.url().includes('/api/kid/textbook/lines?'));
    await page.touchscreen.tap(...(await row()));
    lines = await (await fresh).json();
    assert.deepEqual(lines.pages.map(p => p.n), Array.from({ length: Number(opts.unit) }, (_, i) => chapter.pages[0] + i));
    await stage.locator('canvas.bk-page').nth(Number(opts.unit) - 1).waitFor();
    await shot('单元起点');
    console.log(engine, mathTitle, '总目录进入', lines.pages.length, '页');
  }
  assert.ok(lines.practiceZones?.includes(zone), '服务端未下发本题 ' + JSON.stringify({
    zone, pages: lines.pages?.map(p => p.n), zones: lines.zones?.length, plans: lines.practiceZones, revision: lines.revision,
  }));
  let summary;
  walkZones(lines.zones.find(p => p.page === plan.page).zones, q => { if (q.id === zone) summary = q; });
  assert.deepEqual(exerciseRegions(summary).map(r => r.id), exerciseRegions(question).map(r => r.id), '首屏保留子问原格');
  assert.doesNotMatch(JSON.stringify(lines.activities), /"keys":|"teacher":|"feedback":/);
  const index = lines.pages.findIndex(p => p.n === plan.page);
  assert.ok(index >= 0, '整单元可到本页');
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  const guide = stage.locator('.bk-lesson-guide'), pad = stage.locator('.bk-lesson-paper');
  const button = selector => stage.locator(selector + '[data-zone="' + zone + '"]');
  const scroll = async y => stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: y - height * .3 });
  async function tap(b) {
    await b.waitFor({ state: 'attached', timeout: 8500 }).catch(e => {
      throw new Error('页面没找到 ' + zone + ' ' + failures.join('，'), { cause: e });
    });
    await scroll((await b.boundingBox()).y);
    await b.tap();
  }
  async function original(box) {
    const { h, w } = lines.pages[index];
    const pos = async () => stage.locator('canvas.bk-page').evaluateAll((sheets, { index, box, aspect }) => {
      const r = sheets.sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[index].getBoundingClientRect();
      const offset = window.frameElement.getBoundingClientRect();
      return [offset.x + r.x + r.width * (box[0] + box[2]) / 2000,
        offset.y + r.y + r.width * aspect * (box[1] + box[3]) / 2000];
    }, { index, box, aspect: h / w });
    await scroll((await pos())[1]);
    await page.touchscreen.tap(...await pos());
  }
  if (opts.read) {
    // 印刷题干的点读和逐问跟学各有入口。用实际读书请求和原题高亮确认轻点没有落进答卷。
    const [x, y] = opts.read.split(',').map(Number);
    await button('.bk-page-number').waitFor({ state: 'attached' });
    const highlight = stage.locator('.bk-say g[data-say] rect').first();
    const result = page.waitForResponse(r => /\/api\/kid\/textbook\/(?:say|read)\?/.test(r.url()), { timeout: 14000 });
    await original([x, y, x, y]);
    const [response] = await Promise.all([result, highlight.waitFor({ state: 'attached', timeout: 14000 })]);
    assert.ok(response.ok(), '点读取得音频或分句');
    assert.equal(await guide.count() + await pad.count(), 0);
    await shot('点读');
    console.log(engine, zone, '原题轻点与高亮通过');
  }
  const cues = [], help = [];
  page.on('request', req => {
    const q = new URL(req.url());
    if (q.searchParams.get('zone') !== zone) return;
    if (q.pathname.endsWith('/grid-voice')) cues.push(q.searchParams);
    if (q.pathname.endsWith('/grid-grade') && req.method() === 'PUT') help.push(req.postDataJSON());
  });
  await tap(button('.bk-page-number'));
  await guide.waitFor();
  if (first) await guide.locator('select.bk-explore-choose').selectOption(String(first));
  const at = '.bk-lesson-guide[data-zone="' + zone + '"][data-start="' + first + '"]';
  const intro = stage.locator(at + '.bk-explore-start');
  const item = plan.parts[plan.starts.indexOf(first)], peek = guidePeek(question.explanation, first);
  const inspect = async hint => {
    await intro.locator('.bk-try-prompt').waitFor();
    assert.equal(await intro.locator('.bk-try-prompt').textContent(), item.prompt);
    assert.equal(await intro.locator('.bk-page-art,.bk-lesson-answer,.bk-roll-past,.bk-page-action,.bk-explore-speech').count(), 0);
    assert.deepEqual(await intro.locator('.bk-try-hint').allTextContents(), hint ? [peek] : []);
    assert.equal(await intro.locator('.bk-try-write').count(), Number(!!item.slots.length));
    assert.equal(await intro.locator('.bk-work-open').count(), Number(!!item.work));
    if (item.crop) await intro.locator('canvas.bk-lesson-crop[data-ready]').waitFor();
    assert.ok(await intro.evaluate(el => [...el.querySelectorAll('select,button')].every(b => {
      const r = b.getBoundingClientRect();
      return r.left >= -1 && r.right <= innerWidth + 1 && r.width >= 42 && r.height >= 42;
    })), '读题操作要能点到');
    assert.ok(await intro.evaluate(el => {
      const body = el.querySelector('.bk-try-body');
      const controls = el.querySelectorAll('.bk-try-hint,.bk-try-actions button');
      return body.scrollWidth <= body.clientWidth + 1 && [...controls].every(b => {
        const r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight + 1 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    }), '展开提示、转屏后仍能看到当前提示和作答、跟学按钮');
  };
  await inspect(false);
  await shot('读题');
  const sketch = opts.try && await tryPaper(intro, item, width, height);
  const checkAttempt = opts.try && await tryMaterial(intro, item);
  if (sketch && plan.starts.length > 1) {
    const other = plan.starts.find(n => n !== first);
    await intro.locator('select').selectOption(String(other));
    const different = stage.locator('.bk-explore-start[data-start="' + other + '"]');
    await different.waitFor();
    if (await different.locator('.bk-try-scratch').count()) {
      await different.locator('.bk-try-scratch').tap();
      assert.equal(await different.locator('.bk-work-surface svg path').count(), 0, '草稿不能串问');
      await different.getByRole('button', { name: '回到题目' }).tap();
    }
    await different.locator('select').selectOption(String(first));
    await sketch(true);
  }
  if (opts.try && item.slots.length) {
    await intro.locator('.bk-try-write').tap();
    await pad.waitFor();
    const id = sheet.page + '.' + fields[plan.fields[plan.starts.indexOf(first)][0]];
    const blank = pad.locator('svg.bk-page-field[data-cell="' + id + '"]');
    await blank.waitFor();
    assert.equal(await blank.locator('path').count(), 0);
    await shot('自己写');
    await pad.locator('.bk-paper-number').tap();
    await inspect(false);
    assert.equal(await intro.locator('select').count(), 0, '答卷内求助不可跳问');
  }
  assert.deepEqual(cues, [], '看题不预取跟学录音');
  assert.deepEqual(help, [], '看题不记求助');
  if (peek) {
    await intro.getByRole('button', { name: '给点提示' }).tap();
    if (trace) await trace.checkPeek(peek, lines.generation);
    if (opts.try) {
      for (const view of [{ width: height, height: width }, { width, height }]) {
        await page.setViewportSize(view);
        await page.waitForFunction(w => innerWidth === w, view.width);
        await inspect(true);
      }
      await shot('转屏');
    }
    await inspect(true);
    if (checkAttempt) await checkAttempt();
    if (sketch) await sketch(true);
    await shot('提示');
    assert.ok(cues.length <= 1 && cues.every(q => q.get('peek') === '1' && Number(q.get('start')) === first),
      '提示只能取当前小问的观察句');
    assert.ok(help.every(h => h.help === 'guided'), '看提示不能记成已示范');
    if (opts.try && !recorded) {
      const ids = plan.fields[plan.starts.indexOf(first)].map(i => sheet.page + '.' + fields[i]);
      assert.deepEqual(help.flatMap(h => h.cells ?? [h.cell]), ids, '提示只记在当前小问');
    }
    await intro.getByRole('button', { name: '收起提示' }).tap();
    await inspect(false);
  }
  if (opts.try && item.slots.length) {
    await intro.locator('.bk-try-write').tap();
    await pad.waitFor();
    await pad.locator('.bk-square-exit').tap();
    await pad.waitFor({ state: 'hidden' });
    await tap(button('.bk-page-number'));
    if (first) await guide.locator('select.bk-explore-choose').selectOption(String(first));
    await inspect(false);
    if (sketch) await sketch(false);
  }
  await intro.locator('.bk-try-guide').tap();
  const spoken = guide.locator('.bk-explore-speech');
  const flip = spoken.locator('button');
  const afterCount = frames.findIndex((frame, i) => frame.action && frames[i - 1]?.counts?.length);
  const pauseAt = afterCount > 0 ? afterCount : 1;
  for (const frame of frames.filter(f => f.action)) {
    const action = stage.locator(at + '[data-step="' + frame.step + '"] .bk-page-action');
    const i = frames.indexOf(frame);
    let { from, to } = await touchCue(action, 22000);
    if (opts.try && i === pauseAt) {
      await trace?.repeatStep(i);
      await guide.locator('.bk-try-back').tap();
      await inspect(false);
      const resume = intro.locator('.bk-try-guide');
      assert.equal(await resume.textContent(), '接着做');
      assert.equal(await intro.locator('.bk-try-restart').textContent(), '从头做');
      const before = cues.length;
      await shot('回看题目');
      assert.equal(cues.length, before, '回题面不自动走到示范');
      const nextVoice = trace && page.waitForRequest(req => req.url().includes('/grid-voice?'));
      await resume.tap();
      ({ from, to } = await touchCue(action, 22000));
      if (trace) {
        const words = followCues(question.explanation.follow, plan.starts, first);
        assert.equal(new URL((await nextVoice).url()).searchParams.get('cue'), String(words.indexOf(frame.speech)), '从当前画面的讲词取音');
      }
      await shot('接着做');
      if (!recorded && item.tool.kind === 'clues') {
        await guide.locator('.bk-try-back').tap();
        await intro.locator('.bk-try-restart').tap();
        for (const earlier of frames.slice(0, i)) {
          await touchCue(stage.locator(at + '[data-step="' + earlier.step + '"] .bk-page-action'), 22000);
          assert.equal(await spoken.locator('span').textContent(), earlier.speech, '从头做重新走过当前问');
          await flip.tap();
        }
        await touchCue(action, 22000);
      }
    }
    assert.equal(await spoken.locator('small').textContent(), (i + 1) + ' / ' + frames.length);
    assert.equal(await action.getAttribute('aria-label'), frame.speech);
    assert.equal(await spoken.locator('span').textContent(), frame.speech, '当前只给这一句');
    if (item.tool.kind === 'clock' && item.tool.mode === 'span' && i === 2) {
      const t = item.tool, { start, elapsed } = clockFacts(t);
      const stop = elapsed * clockTrack(t).split;
      const dial = guide.locator('.bk-roll-current [data-clock]');
      assert.equal(await dial.getAttribute('data-clock'), timeLabel(start + stop, t.minutes === 1 || !!t.second));
      const duration = guide.locator('.bk-roll-current [data-duration]');
      assert.equal(await duration.textContent(), '经过 ' + clockDuration(t, stop));
      console.log(zone, '第一段停在', await dial.getAttribute('data-clock'), await duration.textContent());
    }
    const cards = item.tool.kind === 'clues';
    assert.equal(await flip.count(), Number(cards));
    await shot('操作' + frame.step);
    if (cards && opts.try) {
      assert.equal(await flip.textContent(), frames[frames.indexOf(frame) + 1]?.demo ? '看示范' : '下一步');
      await flip.tap();
    } else if (to) await drag(from, to);
    else await page.touchscreen.tap(from.x, from.y);
  }
  const demo = await stage.locator(at + '[data-demo=ready] .bk-roll-current .bk-lesson-answer')
    .evaluate(el => [...el.children].map(line => line.textContent));
  assert.deepEqual(demo, frames.at(-1).demo);
  assert.equal(await spoken.locator('span').textContent(), frames.at(-1).speech);
  assert.equal(await flip.count(), 0);
  await shot('示范');
  trace?.check(lines.generation);
  const { tool, work } = plan.parts[plan.starts.indexOf(first)];
  if (tool.kind === 'rank' && tool.mode !== 'compare') {
    const cards = guide.locator('svg[data-rank]');
    const controls = guide.getByRole('group', { name: '自己排数卡' });
    const { order } = rankFacts(tool);
    const compare = async indexes => assert.equal(await cards.getAttribute('data-rank'), indexes.join(','));
    const press = i => cards.getByRole('button', { name: '数卡' + tool.numbers[i], exact: true }).tap();
    await compare(order);
    await controls.getByRole('button', { name: '自己排' }).tap();
    await compare([]);
    await press(order[1]);
    await press(order[0]);
    await compare([order[1], order[0]]);
    await press(order[1]);
    await compare([order[0]]);
    await controls.getByRole('button', { name: '退一张' }).tap();
    await compare([]);
    for (const i of order) await press(i);
    await compare(order);
    await shot('自己排数');
    await controls.getByRole('button', { name: '还原' }).tap();
    await compare(order);
  }
  if (tool.kind === 'abacus') {
    const display = guide.locator('svg[data-abacus]');
    const controls = guide.getByRole('group', { name: '分档拨珠' });
    const press = name => controls.getByRole('button', { name, exact: true }).tap();
    const check = async value => assert.equal(await display.getAttribute('data-abacus'), String(value));
    await check(tool.amount);
    await press('换个位');
    const offset = tool.offset === 0 ? 3 : 0;
    assert.equal(await display.getAttribute('data-offset'), String(offset));
    await check(tool.amount);
    await press('清盘');
    await check(0);
    async function finger(place, half, index, entering) {
      const x = abacusX(offset + place);
      const [from, to] = await display.evaluate((el, points) => points.map(([a, b]) => {
        const p = new DOMPoint(a, b).matrixTransform(el.getScreenCTM());
        const shift = window.frameElement.getBoundingClientRect();
        return { x: p.x + shift.x, y: p.y + shift.y };
      }), [[x, beadY(half, index, !entering)], [x, beadY(half, index, entering)]]);
      await drag(from, to);
    }
    await finger(0, 'lower', 3, true);
    await check(3);
    await finger(0, 'upper', 1, true);
    await check(8);
    await finger(1, 'upper', 1, true);
    await check(58);
    await press('拨入下珠');
    await check(68);
    await shot('自己拨算盘');
    await finger(1, 'upper', 1, false);
    await check(18);
    await press('拨回下珠');
    await check(8);
    await press('藏数');
    assert.match(await guide.locator('.bk-roll-current .bk-lesson-answer').textContent(), /请你读/);
    await press('看数');
    await press('清盘');
    await finger(1, 'lower', 5, true);
    await check(50);
    await press('换珠');
    await check(50);
    await press('拨回上珠');
    await check(0);
    await press('还原');
    await check(tool.amount);
  }
  if (tool.kind === 'axis') {
    const { size, tick } = axisFacts(tool);
    const display = guide.locator('svg[data-axis-play]');
    const value = tool.mode === 'unit' ? 1 : tick;
    const test = async pos => {
      const n = Math.round(tool.left + size * pos);
      assert.equal(await display.getAttribute('data-axis-play'), String(n));
      if (tool.mode === 'near') assert.equal(await display.locator('[data-distances]').getAttribute('data-distances'),
        [n - tool.left, tool.right - n].join(','));
    };
    await test(value);
    const [from, to] = await display.evaluate((el, xs) => xs.map(x => {
      const p = new DOMPoint(x, 169).matrixTransform(el.getScreenCTM());
      const offset = window.frameElement.getBoundingClientRect();
      return { x: p.x + offset.x, y: p.y + offset.y };
    }), [axisX(value), axisX(value < 5 ? 8 : 2)]);
    await drag(from, to);
    await test(value < 5 ? 8 : 2);
    const buttons = guide.getByRole('group', { name: '走一小格' });
    await buttons.getByRole('button', { name: '左边刻度' }).tap();
    await test(value < 5 ? 7 : 1);
    await shot('自由标数');
    await buttons.getByRole('button', { name: '还原' }).tap();
    await test(value);
  }
  if (tool.kind === 'column' && !tool.unit) {
    const board = guide.locator('svg[data-column-step]');
    const group = guide.getByRole('group', { name: '回看与验算' });
    const step = async name => group.getByRole('button', { name, exact: true }).tap();
    const value = async text => assert.equal(await board.locator('[data-calculation]').getAttribute('data-calculation'), text);
    await value(String(columnFacts(tool).result));
    for (const { name, tool: trial } of columnChecks(tool)) {
      await step(name);
      await value('');
      const { changes, result } = columnFacts(trial);
      for (const c of changes) {
        await step('下一步');
        await value(c.written.slice().reverse().join(''));
      }
      await step('下一步');
      await value(String(result));
      await shot('验算' + name);
      await step('上一步');
      assert.equal(await board.getAttribute('data-column-step'), String(changes.length));
    }
    await step('原式');
    await value(String(columnFacts(tool).result));
  }
  if (tool.kind === 'place') {
    const { end, column } = placeFacts(tool);
    const display = guide.locator('svg[data-place-play]');
    const controls = guide.getByRole('group', { name: '计数器拨珠' });
    const read = async n => assert.equal(await display.getAttribute('data-place-play'), String(n));
    await read(end);
    const step = 10 ** column;
    const less = end >= step;
    if (tool.limit) {
      assert.equal(await display.getAttribute('data-beads'), String(tool.limit.beads));
      assert.equal(await display.locator('[data-place]').count(), tool.limit.rods);
      assert.equal(await controls.getByRole('button', { name: '＋' + step, exact: true }).isDisabled(), true);
    }
    const adjust = async negative => controls.getByRole('button', { name: (negative ? '−' : '＋') + step, exact: true }).tap();
    await adjust(less);
    await read(end + (less ? -step : step));
    if (tool.limit) assert.equal(await display.getAttribute('data-beads'), String(tool.limit.beads - 1));
    await shot('自由拨珠');
    await adjust(!less);
    await read(end);
    await display.locator('[data-place="1"]').tap();
    assert.equal(await controls.getByRole('button', { name: '十位' }).getAttribute('aria-pressed'), 'true');
    await controls.getByRole('button', { name: '还原' }).tap();
    await read(end);
  }
  if (tool.kind === 'clock') {
    const { end } = clockFacts(tool);
    const buttons = guide.locator('.bk-clock-tools');
    const face = guide.locator('svg[data-clock-play]');
    const read = async t => assert.ok((await face.locator('[data-clock]').getAttribute('data-clock')).startsWith(timeLabel(t)));
    await buttons.getByRole('button', { name: '分针', exact: true }).tap();
    await read(end);
    await buttons.getByRole('button', { name: '＋1分' }).tap();
    await read(end + 60);
    await buttons.getByRole('button', { name: '−1分' }).tap();
    const [from, to] = await face.evaluate(el => [[221, 60], [331, 170]].map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
      const offset = window.frameElement.getBoundingClientRect();
      return { x: p.x + offset.x, y: p.y + offset.y };
    }));
    await drag(from, to);
    await read(end + 900);
    await shot('自由拨针');
    await drag(to, from);
    await read(end);
    await buttons.getByRole('button', { name: '还原' }).tap();
  }
  const paper = guide.locator('.bk-explore-work'), drawing = paper.locator('svg[data-drawing]');
  const timer = paper.locator('.bk-work-timer'), time = timer.locator('output');
  const leave = async () => paper.getByRole('button', { name: '回到讲解' }).tap();
  let drawn, measured, deck, turns;
  const hands = paper.locator('.bk-hand'), spin = paper.locator('[data-spin]');
  const readHands = () => hands.evaluateAll(nodes => nodes.map(n => [n.dataset.held, n.dataset.row]));
  const spinTo = async to => {
    for (let n = turns.length; n < to; n++) {
      await spin.tap();
      await paper.locator('[data-spin]:not([data-spin="' + turns + '"])').waitFor();
      const after = await spin.getAttribute('data-spin');
      assert.equal(after.slice(0, -1), turns);
      assert.equal(after.length, n + 1);
      turns = after;
      for (let i = 0; i < 2; i++) {
        const row = paper.locator('.bk-spin-player').nth(i);
        const values = [...turns.slice(10 * i, 10 * i + 10)].map(d => [1, 1000, 10, 100][d]);
        assert.deepEqual((await row.locator('span').allTextContents()).map(Number), values);
        assert.deepEqual((await row.locator('td').allTextContents()).map(Number),
          [1000, 100, 10, 1].map(v => values.filter(x => x === v).length));
      }
    }
  };
  if (work) {
    await guide.locator('.bk-work-open').tap();
    if (work.play === 'cards') {
      for (const i of [6, 5, 4, 3, 0, 9, 8, 1]) await paper.locator('[data-flip="' + i + '"]').tap();
      assert.equal(await paper.locator('[data-flip]:enabled').count(), 0);
      const held = (await readHands()).map(([s]) => s);
      assert.equal(new Set(held.join('')).size, 8);
      for (const [i, s] of held.entries()) {
        const row = hands.nth(i);
        if (s.includes('0')) assert.equal(await row.locator('[data-digit="0"]').isDisabled(), true);
        for (const d of [...s].sort().reverse()) await row.locator('[data-digit="' + d + '"]').tap();
        assert.equal(await row.getAttribute('data-row'), [...s].sort().reverse().join(''));
      }
      await shot('摆牌');
      await hands.first().locator('[data-take="百"]').tap();
      deck = await readHands();
      assert.equal(deck[0][1].length, 3);
    }
    if (work.play === 'spinner') {
      turns = '';
      await spinTo(12);
      await shot('转盘');
    }
    if (work.play) await paper.getByRole('button', { name: '记一记' }).tap();
    await drawing.waitFor();
    if (work.background) await paper.locator('canvas.bk-lesson-crop[data-ready]').waitFor();
    if (work.paint) {
      const pens = paper.locator('.bk-color-pens button'), circles = paper.locator('.bk-color-circles button');
      assert.equal(await circles.count(), work.paint.count);
      await circles.first().tap();
      await pens.nth(2).tap();
      await circles.last().tap();
      await pens.first().tap();
      await circles.first().tap();
      assert.equal(await circles.first().getAttribute('data-color'), '0');
      await pens.nth(1).tap();
      await circles.first().tap();
    }
    const { x, y, width, height } = await drawing.boundingBox();
    await drag({ x: x + width * .2, y: y + height * .4 }, { x: x + width * .6, y: y + height * .65 });
    drawn = await drawing.locator('path').first().getAttribute('d');
    if (work.seconds) {
      await timer.locator('button').tap();
      await timer.locator('output[data-running=true]').waitFor();
      if (work.blind) assert.doesNotMatch(await time.textContent(), /[0-9]/);
      if (work.blind || work.seconds > 1) await timer.locator('button').tap();
      await timer.locator('output[data-running=false]').waitFor();
      measured = await time.textContent();
      assert.match(measured, work.seconds === 1 ? /^本次 1\.0 秒$/ : /^本次 [0-9]+\.\d 秒$/);
    }
    await shot('记录');
    if (work.pages.length > 1) {
      const last = work.project && work.project.sheets.at(-1) === work.project.open;
      await paper.getByRole('button', { name: last ? '上一页' : '下一页' }).tap();
      assert.equal(await drawing.locator('path').count(), 0);
      await paper.getByRole('button', { name: last ? '下一页' : '上一页' }).tap();
      assert.equal(await drawing.locator('path').first().getAttribute('d'), drawn);
      if (measured) assert.equal(await time.textContent(), measured);
    }
    await leave();
  }
  if (opts.try) {
    const go = guide.locator('.bk-explore-next');
    if (await go.count()) {
      const count = cues.length;
      await go.tap();
      const next = stage.locator('.bk-explore-start[data-phase=prompt]');
      await next.waitFor();
      assert.notEqual(Number(await next.getAttribute('data-start')), first);
      assert.equal(await next.locator('.bk-roll-past,.bk-try-hint,.bk-lesson-answer').count(), 0);
      assert.equal(cues.length, count, '下一问先读题');
      await shot('下一问');
    } else {
      await guide.locator('.bk-try-back').tap();
      await inspect(false);
      assert.equal(await intro.locator('.bk-try-guide').textContent(), '跟老师做', '示范结束回题后不跳到答案');
      if (checkAttempt && !item.slots.length) await checkAttempt();
    }
  }
  await guide.locator('.bk-square-exit').tap();
  await guide.waitFor({ state: 'hidden' });
  console.log(engine, mathTitle, zone, '跟学和示范通过', first, demo);
  if (opts.project) {
    assert.ok(work?.project && drawn);
    const visits = opts.project.split(',');
    for (const [i, next] of visits.entries()) {
      const target = activities[next].parts[0].work.project;
      assert.equal(target.id, work.project.id);
      await tap(stage.locator('.bk-page-number[data-zone="' + next + '"]'));
      await guide.locator('.bk-work-open').tap();
      const select = paper.getByRole('combobox', { name: '选作品页' });
      assert.equal(await select.inputValue(), String(target.sheets.indexOf(target.open)));
      await select.selectOption(String(target.sheets.indexOf(work.project.open)));
      const paths = drawing.locator('path');
      assert.equal(await paths.first().getAttribute('d'), drawn);
      assert.equal(await paths.count(), i ? 2 : 1);
      if (!i) {
        const { x, y, width, height } = await drawing.boundingBox();
        await drag({ x: x + width * .2, y: y + height * .7 }, { x: x + width * .6, y: y + height * .3 });
        assert.equal(await paths.count(), 2);
      }
      await shot('续画-' + next);
      await leave();
      await guide.locator('.bk-square-exit').tap();
      await guide.waitFor({ state: 'hidden' });
    }
    console.log(engine, zone, '跨页续画通过', visits);
  }
  const tick = plan.flowers && exerciseRegions(question)[plan.starts.indexOf(first) * 3];
  const note = tick && '[data-note="' + plan.page + '.' + tick.id + '"]';
  const mark = note && stage.locator(note);
  const selected = pressed => stage.locator(note + '[aria-pressed=' + pressed + ']').waitFor({ state: 'attached' });
  if (mark) {
    await tap(mark);
    await selected(true);
    await mark.tap();
    await selected(false);
    await mark.tap();
    await selected(true);
    await shot('自评');
  }
  if (mark || work) {
    await page.locator('#st-x').tap();
    await page.locator('#stage.on').waitFor({ state: 'hidden' });
    await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(b => b.click());
    await tile.tap();
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    if (mark) await selected(true);
    if (work) {
      if (work.paint) {
        const printed = stage.locator('[data-paint="' + work.paint.cell + '"]');
        await printed.locator('span:first-child[data-color="1"]').waitFor({ state: 'attached' });
        await printed.locator('span:last-child[data-color="2"]').waitFor({ state: 'attached' });
        await scroll((await printed.boundingBox()).y);
        await shot('涂色');
      }
      await tap(button('.bk-page-number'));
      if (first) await guide.locator('select.bk-explore-choose').selectOption(String(first));
      await guide.locator('.bk-work-open').tap();
      if (work.play === 'cards') assert.deepEqual(await readHands(), deck);
      if (work.play === 'spinner') {
        assert.equal(await spin.getAttribute('data-spin'), turns);
        await spinTo(20);
        assert.equal(await spin.isDisabled(), true);
        assert.equal(await paper.locator('output').count(), 0);
        await paper.getByRole('button', { name: '算好后看和' }).tap();
        for (let i = 0; i < 2; i++) {
          const total = [...turns.slice(i * 10, i * 10 + 10)].reduce((sum, d) => sum + [1, 1000, 10, 100][d], 0);
          assert.equal(await paper.locator('output').nth(i).textContent(), '和是 ' + total);
        }
        await shot('算和');
      }
      if (work.play) {
        await paper.getByRole('button', { name: '再来一局' }).tap();
        await paper.getByRole('button', { name: '换一局' }).tap();
        if (turns) assert.equal(await spin.getAttribute('data-spin'), '');
        if (deck) assert.deepEqual(await readHands(), [['', ''], ['', '']]);
        await paper.getByRole('button', { name: '记一记' }).tap();
      }
      assert.equal(await drawing.locator('path').first().getAttribute('d'), drawn);
      if (work.paint) {
        const items = paper.locator('.bk-color-circles button');
        assert.equal(await items.first().getAttribute('data-color'), '1');
        assert.equal(await items.last().getAttribute('data-color'), '2');
      }
      if (measured) assert.equal(await time.textContent(), measured);
      if (opts.project) {
        assert.equal(await drawing.locator('path').count(), 2);
        await paper.getByRole('button', { name: '撤回一笔' }).tap();
        assert.equal(await drawing.locator('path').first().getAttribute('d'), drawn);
      }
      await paper.getByRole('button', { name: '撤回一笔' }).tap();
      assert.equal(await drawing.locator('path').count(), 0);
      if (measured) assert.equal(await time.textContent(), measured);
      await leave();
      await guide.locator('.bk-square-exit').tap();
    }
    console.log(engine, zone, '个人记录与重进通过');
  }
  if (answers) {
    // 原页格按 PDF 原始大小换算。放大答卷则用课本页号和格名。
    async function open() {
      if (pencilY(zone) !== undefined) await tap(button('.bk-page-pencil'));
      else {
        const { box } = exerciseRegions(question).find(r => r.id === fields[0]);
        await original(box);
      }
      await pad.waitFor();
      assert.equal(await pad.getAttribute('data-zone'), zone);
    }
    await open();
    assert.ok(await pad.locator('.bk-paper-number').evaluate(el => {
      const label = document.createRange();
      label.selectNodeContents(el);
      const rect = label.getBoundingClientRect();
      return rect.height <= el.clientHeight + 2 && rect.width <= el.clientWidth + 2;
    }), '题号不应挤出圆钮');
    await shot('答卷');
    const ids = fields.map(id => sheet.page + '.' + id);
    const strokes = [];
    for (const [i, id] of ids.entries()) strokes.push(await writeBlank(page, pad, id, answers[i]));
    async function submit(complete) {
      const [response] = await Promise.all([
        page.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
          (!r.ok() || (await r.json()).verdict !== 'pending')),
        sendPaper(pad),
      ]);
      assert.equal(response.status(), 200);
      const grade = await response.json();
      assert.equal(!!grade.medal, complete, JSON.stringify(grade));
      assert.ok(grade.feedback?.text);
      await pad.locator('.bk-paper-feedback[data-state="' + (complete ? 'complete' : 'retry') + '"]').waitFor();
      await shot(complete ? '交卷' : '订正');
    }
    if (retry >= 0) {
      await submit(false);
      strokes[retry] = await writeBlank(page, pad, ids[retry], values[retry]);
    }
    await submit(true);
    await pad.locator('.bk-page-close').tap();
    const medal = button('.bk-square-medal[data-earned=true]');
    await medal.waitFor({ state: 'attached' });
    await page.locator('#st-x').tap();
    await page.locator('#stage.on').waitFor({ state: 'hidden' });
    await page.locator('#tabs .tab[data-tutor="math-tutor"]').evaluate(b => b.click());
    await tile.tap();
    await medal.waitFor({ state: 'attached' });
    if (opts.unit) {
      await stage.locator('.bk-board[data-phase="ready"]').waitFor();
      await page.waitForTimeout(450);
      const visible = await stage.locator('canvas.bk-page').evaluateAll((nodes, i) => {
        const rect = nodes.sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[i].getBoundingClientRect();
        return rect.top < innerHeight && rect.bottom > 0;
      }, index);
      await shot('原页重进');
      assert.ok(visible, '续学位置应在原页');
    }
    await open();
    for (const [i, id] of ids.entries()) {
      const ink = pad.locator('.bk-page-field[data-cell="' + id + '"] path');
      assert.deepEqual(await ink.evaluateAll(ps => ps.map(p => p.getAttribute('d'))), strokes[i], id + ' 重进原笔');
    }
    await shot('重进');
    console.log(engine, zone, ids.length, '格交卷与重进通过');
  }
  trace?.offline();
  assert.deepEqual(failures, []);
}

async function drag(from, to) {
  if (engine === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    try {
      for (let i = 0; i <= 6; i++) await touch.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6 }],
      });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await touch.detach(); }
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  }
}

// 只在临时纸面写两笔，撤掉一笔。跨答卷、转屏或切问保留，收起整题后清空。
async function tryPaper(intro, item, width, height) {
  const sheet = intro.locator('.bk-try-sheet');
  const close = () => sheet.getByRole('button', { name: '回到题目' }).tap();
  if (item.crop) {
    await intro.getByRole('button', { name: '放大题图' }).tap();
    await sheet.locator('canvas[data-ready]').waitFor();
    assert.equal(await sheet.locator('.bk-try-prompt').textContent(), item.prompt);
    await shot('大图');
    await sheet.locator('.bk-try-large').tap();
  }
  const button = intro.locator('.bk-try-scratch');
  assert.equal(await button.count(), Number(!item.work && !plan.flowers));
  if (!await button.count()) return;
  await button.tap();
  const paper = sheet.locator('svg[aria-label=打草稿]');
  const ink = () => paper.locator('path').evaluateAll(paths => paths.map(p => p.getAttribute('d')));
  const rect = await paper.boundingBox();
  assert.ok(rect && rect.width > 200);
  assert.deepEqual(await ink(), []);
  for (const dy of [.4, .65]) {
    const y = rect.y + rect.height * dy;
    await drag({ x: rect.x + rect.width * .18, y }, { x: rect.x + rect.width * .55, y });
  }
  assert.equal((await ink()).length, 2);
  await shot('草稿');
  await sheet.getByRole('button', { name: '撤回一笔' }).tap();
  const after = await ink();
  assert.equal(after.length, 1);
  await page.setViewportSize({ width: height, height: width });
  await page.waitForFunction(w => innerWidth === w, height);
  assert.deepEqual(await ink(), after, '转屏按纸面坐标保留');
  if (item.crop) {
    await sheet.getByRole('button', { name: '藏起题图' }).tap();
    assert.equal(await sheet.locator('canvas').count(), 0);
    assert.deepEqual(await ink(), after);
  }
  await close();
  await page.setViewportSize({ width, height });
  await page.waitForFunction(w => innerWidth === w, width);
  return async kept => {
    await button.tap();
    assert.deepEqual(await ink(), kept ? after : [], kept ? '保留当前问草稿' : '收起整题清空草稿');
    assert.equal(await sheet.locator('canvas').count(), Number(!kept && !!item.crop));
    await close();
  };
}

// 从孩子自己的起点操作。转屏、展开提示或回看示范，都不能把手上的物件换成参考摆法。
async function tryMaterial(intro, item) {
  const piles = intro.locator('.bk-try-sets > [data-size]');
  const sizes = () => piles.evaluateAll(nodes => nodes.map(n => Number(n.dataset.size)));
  let attempt;
  if (item.tool.kind === 'divide' && ['pack', 'deal'].includes(item.tool.mode)) {
    const { mode, total, by } = item.tool;
    const board = intro.locator('.bk-try-divide'), loose = board.locator('.bk-try-loose svg');
    assert.equal(await loose.count(), total);
    assert.ok(await loose.evaluateAll(items => items.every(x => x.getBoundingClientRect().width > 30)),
      '每件物品要能看清，按钮内边距不能挤扁图形');
    if (mode === 'pack') {
      const pieces = board.locator('.bk-try-loose button');
      assert.deepEqual(await sizes(), []);
      await pieces.nth(by - 2).tap();
      assert.deepEqual(await sizes(), [by - 1], '可以先试不同的分法');
      await board.getByText('撤回一组').tap();
      assert.equal(await loose.count(), total);
      await pieces.nth(by - 1).tap();
      attempt = [by];
    } else {
      assert.deepEqual(await sizes(), Array(by).fill(0));
      await piles.first().tap();
      await piles.first().tap();
      assert.equal((await sizes())[0], 2);
      await board.getByText('撤回一个').tap();
      await piles.last().tap();
      attempt = [1, ...Array(by - 2).fill(0), 1];
    }
    assert.deepEqual(await sizes(), attempt);
    assert.equal(await loose.count() + await board.locator('.bk-try-sets svg').count(), total);
    await shot('自己分');
  }
  const toy = intro.locator('.bk-try-play');
  const buttonOnToy = name => toy.getByRole('button', { name, exact: true });
  const rememberToy = async () => toy.locator('svg').first().evaluate(el => [
    el.dataset.abacus, el.dataset.rank, el.dataset.axisPlay, el.querySelector('[data-clock]')?.dataset.clock,
    el.querySelector('[data-rods]')?.dataset.rods,
  ]);
  if (item.tool.kind === 'place' && item.tool.mode === 'build') assert.equal(await toy.count(), 1, '有原图也能从空盘试拨');
  if (item.tool.kind === 'place' && item.tool.mode === 'count')
    assert.equal(await toy.count(), item.crop ? 0 : 1, '跳格题读原图，数数题能自己拨');
  if (await toy.count()) {
    const t = item.tool, before = await rememberToy();
    switch (t.kind) {
      case 'clock': {
        const origin = item.crop || t.mode === 'span' ? 0 : clockFacts(t).start;
        assert.equal(before[3], timeLabel(origin, !!t.second || t.mode === 'second'));
        assert.doesNotMatch(await toy.innerText(), /\d:\d/);
        await buttonOnToy('分针').tap();
        await buttonOnToy('＋1分').tap();
        assert.equal((await rememberToy())[3], timeLabel(origin + 60, !!t.second || t.mode === 'second'));
        break;
      }
      case 'abacus':
        assert.equal(before[0], String(t.mode === 'build' ? 0 : t.amount));
        assert.equal(await toy.locator('svg text').filter({ hasText: /^\d+$/ }).count(), 0);
        if (t.mode === 'read') await buttonOnToy('清盘').tap();
        await buttonOnToy('拨入下珠').tap();
        assert.equal((await rememberToy())[0], '1');
        break;
      case 'axis':
        assert.equal(before[2], String(t.left));
        assert.equal(await toy.locator('[data-distances]').count(), 0);
        await buttonOnToy('右边刻度').tap();
        assert.equal((await rememberToy())[2], String(t.left + axisFacts(t).size));
        break;
      case 'rank':
        assert.equal(before[1], '');
        await toy.getByRole('button', { name: '数卡' + t.numbers[1], exact: true }).first().tap();
        assert.equal((await rememberToy())[1], '1');
        break;
      case 'place': {
        const { origin, trades, column } = placeFacts(t);
        if (t.mode === 'count' && before[0] !== undefined) {
          assert.equal(before[0], String(t.from));
          await buttonOnToy('拨入下珠').tap();
          assert.equal((await rememberToy())[0], String(t.from + 1));
          break;
        }
        const rods = () => rememberToy().then(r => r[4].split(',').map(Number).reverse());
        const index = t.mode === 'build' ? 0 : column;
        if (t.mode === 'build') assert.ok((await rods()).every(n => !n));
        else if (t.mode === 'count') {
          const value = (await rods()).reduce((n, b, i) => n + b * 10 ** i, 0);
          assert.equal(value, zone === '88-1.1' ? 4090 : t.from, '从题面给出的数开始');
          assert.equal(await toy.locator('svg text').filter({ hasText: /^\d+$/ }).count(), 0);
        } else assert.deepEqual(await rods(), origin);
        const add = toy.getByRole('button', { name: ['个', '十', '百', '千', '万'][index] + '位添一颗' });
        await add.tap();
        if (t.mode === 'count') {
          for (let i = 1; i <= Math.min(t.times, 10); i++) {
            if (i > 1) await add.tap();
            while ((await rods()).includes(10)) await buttonOnToy('向左换珠').tap();
            const value = (await rods()).reduce((n, b, j) => n + b * 10 ** j, 0);
            assert.equal(value, (zone === '88-1.1' ? 4090 : t.from) + i * Math.abs(t.by));
          }
        } else if (t.mode === 'exchange') {
          for (const [i, expected] of trades.entries()) {
            if (i) await buttonOnToy('向左换珠').tap();
            assert.deepEqual(await rods(), expected);
            await shot('换珠' + i);
          }
        } else if (t.limit?.beads === 10 && t.limit.rods === 4) {
          for (let i = 1; i < 9; i++) await add.tap();
          assert.equal(await add.isDisabled(), true);
          await buttonOnToy('十位添一颗').tap();
          assert.deepEqual(await rods(), [9, 1, 0, 0]);
          assert.equal(await buttonOnToy('千位添一颗').isDisabled(), true);
          await buttonOnToy('十位取一颗').tap();
          assert.equal(await buttonOnToy('千位添一颗').isDisabled(), false);
        }
        break;
      }
      default: assert.fail('试做工具尚未核对 ' + t.kind);
    }
    const play = await rememberToy();
    assert.notDeepEqual(play, before);
    await shot('自己试');
    await buttonOnToy('还原').tap();
    assert.deepEqual(await rememberToy(), before, '还原回到题目的起点');
  }
  if (attempt) return async () => assert.deepEqual(await sizes(), attempt, '保留自己的摆法');
}
