/**
 * 混合整册探针在临时家庭装好书后调用。以安装稿核对跟学手势、授权位置和交卷原笔。
 * 示例题可以有前置小问，要求答卷是选择题，目标教具能用滑杆和按钮试做。
 * TOOL_SCREENSHOTS 指定临时目录时保存跟学和滑杆试做的全屏图。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { loadWorkspace } from '../src/app/workspace.ts';
import { toolStarts } from '../src/schema/book-teaching-tool.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookCut, bookSheets } from '../src/chalk/index.ts';
import { generationId, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { installedZonePage } from '../src/memory/textbook-zones.ts';
import { readSheet } from '../src/runtime/journal/book-ink.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { stageFrames } from '../src/schema/book-stage-play.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';
import { walkZones } from '../src/schema/zones.ts';
import { sendPaper } from './_book-hand-in.mjs';
import { prepareSquares, touchCue } from './_book-squares.mjs';
import { lessonAt } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

async function locate(root, file, source, n, id) {
  const ws = loadWorkspace(root);
  const index = await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file, 'installed');
  assert.equal(index?.sha256, source);
  const sheet = await installedZonePage(installedZonesDir(root, source), n);
  let q;
  walkZones(sheet.zones, z => { if (z.id === id) q = z; });
  assert.equal(q?.teacher?.activity?.layout, 'mathLesson');
  const entry = lessonAt(index.lessons, n, q.box);
  const lesson = bookLesson(index, entry);
  const { top } = bookSheets(lesson.pages, undefined, bookCut(index.pages)).find(p => p.n === n);
  const { w, h } = index.pages[n - 1];
  const y = Math.max(0, Math.round(top + q.box[1] * h / w - 200));
  await rememberBook(ws, file, lesson.title, new Date(), [0, y, 1000, y + 700], bookLessonKey(entry), source);
  return { q, generation: generationId(index) };
}

async function followTo(tab, stage, q, start, tools, shot) {
  const { follow, methods } = q.explanation;
  const starts = methods[0].steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  assert.ok(starts.includes(start));
  for (const [i, at] of starts.entries()) {
    const here = '.bk-lesson-guide[data-start="' + at + '"]';
    const frames = stageFrames(follow.entries[i]);
    const actions = frames.filter(f => f.action);
    for (const frame of actions) {
      const action = stage.locator(here + '[data-step="' + frame.step + '"] .bk-page-action');
      const { from, to } = await touchCue(action, 20000);
      if (at === start) {
        await action.locator('g[data-instrument-art]').waitFor();
        if (frame === actions.at(-1)) await shot('guide');
      }
      if (to) {
        await tab.mouse.move(from.x, from.y);
        await tab.mouse.down();
        await tab.mouse.move(to.x, to.y, { steps: 10 });
        await tab.mouse.up();
      } else await tab.touchscreen.tap(from.x, from.y);
    }
    const lines = await stage.locator(here + '[data-demo="ready"] .bk-roll-current .bk-lesson-answer')
      .evaluate(node => [...node.children].map(e => e.textContent), undefined, { timeout: 30000 });
    assert.deepEqual(lines, frames.at(-1).demo);
    if (at !== start) assert.ok(tools.every(req => starts.slice(0, i + 1).includes(
      Number(new URL(req.url()).searchParams.get('start')))), '前一问不能预取下一问的教具');
    if (at === start) {
      await stage.locator(here + ' .bk-square-exit').tap();
      await stage.locator('.bk-lesson-guide').waitFor({ state: 'detached' });
      return i;
    }
  }
}

async function tryControls(tab, host, shot) {
  const tree = await host.getAttribute('data-instrument-trial') !== null;
  if (tree) await host.locator('button[aria-expanded=false]').first().tap();
  const slider = host.locator('input[type="range"][aria-label]').first();
  const art = host.locator(tree ? 'svg' : 'g[data-instrument-art]').first();
  await art.waitFor();
  const picture = () => art.innerHTML();
  await host.scrollIntoViewIfNeeded();
  await slider.scrollIntoViewIfNeeded();
  const initial = await picture(), value = await slider.inputValue();
  const { x, y, width, height } = await slider.boundingBox();
  const target = await slider.evaluate(s => s.valueAsNumber > (+s.min + +s.max) / 2 ? .1 : .9);
  await tab.mouse.move(x + width / 2, y + height / 2);
  await tab.mouse.down();
  await tab.mouse.move(x + width * target, y + height / 2, { steps: 8 });
  const changed = async before => {
    await tab.waitForFunction(([node, html]) => node.innerHTML !== html, [await art.elementHandle(), before]);
  };
  await changed(initial);
  await tab.mouse.up();
  assert.notEqual(await slider.inputValue(), value, '松手后保留滑杆值');
  await shot('paper');
  const before = await picture();
  await host.locator(tree ? 'button:not([aria-expanded])' : 'button').first().tap();
  await changed(before);
}

async function submit(tab, paper, activity, page, lastShown) {
  const cells = activity.groups.flat().map(id => page + '.' + id);
  const submissions = [];
  for (const [i, part] of activity.parts.entries()) for (const [j, blank] of part.blanks.entries()) {
    assert.equal(blank.kind, 'choice');
    const k = activity.fields[i][j], cell = cells[k];
    const options = paper.locator('[data-paper-cell="' + cell + '"]');
    assert.equal(await options.locator('[aria-pressed=true]').count(), 0, '试做不能代填答案');
    const answer = activity.keys[k][0], labels = blank.many ? answer.split('、') : [answer];
    for (const label of labels) {
      await options.getByRole('button', { name: label, exact: true }).tap();
      await options.getByRole('button', { name: label, exact: true, pressed: true }).waitFor();
    }
    submissions.push({ cell, strokes: labels.map(label => [[blank.choices.indexOf(label) + 1, 0]]), ...(i <= lastShown && { help: 'shown' }) });
  }
  const [response] = await Promise.all([
    tab.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
      (!r.ok() || (await r.json()).verdict !== 'pending')),
    sendPaper(paper),
  ]);
  assert.equal(response.status(), 200);
  const data = response.request().postDataJSON();
  assert.deepEqual(data.submissions, submissions);
  assert.deepEqual(data.paper.fields.map(f => f.cell), cells);
  assert.match(data.paper.image, /^data:image\/jpeg;base64,/);
  assert.equal((await response.json()).medal, true);
  await paper.locator('.bk-paper-feedback[data-state="complete"]').waitFor();
  return submissions;
}

export async function checkToolStage(service, b, { page, id, start, slot, source }) {
  const { q, generation } = await locate(service.workspace, b, source, page, id);
  const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: QUIET_ARGS });
  const errors = [], tools = [];
  try {
    const tab = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true,
      reducedMotion: 'reduce', serviceWorkers: 'block' });
    const shot = async mode => {
      const dir = process.env.TOOL_SCREENSHOTS;
      if (!dir) return;
      mkdirSync(dir, { recursive: true });
      await tab.screenshot({ path: join(dir, encodeURIComponent(id) + '-' + mode + '.png') });
    };
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', e => errors.push(e.message));
    tab.on('request', req => {
      const path = new URL(req.url()).pathname;
      if (path === '/api/kid/textbook/tool') tools.push(req);
      if (path === '/api/kid/textbook/program-failure') errors.push('教具回报故障');
    });
    tab.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + new URL(res.url()).pathname); });
    await prepareSquares(tab);
    await tab.goto(service.base);
    await tab.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
    await tab.locator('.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]').tap();
    const stage = tab.frameLocator('#st-frame'), zone = '[data-zone="' + id + '"]';
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    const number = stage.locator('.bk-page-number' + zone);
    await number.waitFor();
    assert.equal(tools.length, 0, '课本首屏不能取教具源码');
    await number.tap();
    const part = await followTo(tab, stage, q, start, tools, shot);
    const target = () => tools.filter(req => {
      const query = new URL(req.url()).searchParams;
      return query.get('slot') === slot && toolStarts(query)?.includes(start);
    });
    assert.equal(target().length, 1, '跟学只在进到目标小问时申请教具');
    const pencil = stage.locator('.bk-page-pencil' + zone);
    // 一题可能占整页。按当前课本的滚动方式把页边铅笔移回视口。
    const box = await pencil.boundingBox();
    await tab.mouse.move(512, 384);
    await tab.mouse.wheel(0, box.y + box.height / 2 - 384);
    await pencil.tap();
    const paper = stage.locator('.bk-lesson-paper' + zone);
    const activity = q.teacher.activity;
    const row = activity.parts.slice(0, part).filter(p => p.blanks.length).length;
    await tryControls(tab, paper.locator('.bk-paper-row[data-group="' + row + '"] [data-paper-nav][aria-busy=false]'), shot);
    const submitted = await submit(tab, paper, activity, page, part);
    const { cells } = await readSheet(service.workspace, source, page);
    for (const item of submitted) assert.deepEqual(cells[item.cell], item.strokes, '原页保留孩子选择');
    assert.equal(target().length, 2, '答卷复核许可，试做不重复请求');
    const starts = q.explanation.methods[0].steps.flatMap((s, i) => !i || s.hit ? [i] : []);
    const expected = activity.parts.flatMap(({ tool, sheet }, i) =>
      sheet.id && tool.ref.modes.includes('paper') ? [starts[i]] : []);
    const answers = activity.parts.flatMap(({ sheet }, i) => sheet.id ? [starts[i]] : []);
    const requested = mode => tools.map(req => new URL(req.url()).searchParams)
      .filter(q => q.get('mode') === mode).flatMap(q => toolStarts(q)).sort((a, b) => a - b);
    assert.deepEqual(requested('paper'), expected, '答卷只为声明试做的作答行申请教具');
    assert.deepEqual(requested('answer'), answers, '只为有答格的小问申请作答程序');
    let known;
    for (const [i, mode] of ['guide', 'paper'].entries()) {
      const req = target()[i], query = new URL(req.url()).searchParams;
      const at = toolStarts(query);
      assert.ok(at.includes(start));
      const { start: _start, starts: _starts, ...rest } = Object.fromEntries(query);
      assert.deepEqual(rest, { b, generation, page: String(page), id, slot, mode, ...(known && { known }) });
      const file = await (await req.response()).json();
      if (at.length > 1) assert.deepEqual(file.grants.map(g => g.start), at);
      if (!known) {
        assert.equal(Buffer.byteLength(file.source), file.bytes);
        known = createHash('sha256').update(file.source).digest('hex');
      } else assert.equal(file.source, undefined, '已有同一份源码');
      assert.equal(file.sha256, known);
    }
    assert.deepEqual(errors, []);
    console.log(id, '跟学、试做、交卷与原页回读通过，共用一份教具源码', known);
  } finally { await browser.close(); }
}
