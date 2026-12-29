/**
 * 四上 32-2 的真实答卷。跟学按逐问手势走，答卷从实体尺面落笔。
 * 控件、交卷请求和重启后原笔分别核对，避免前端拿自己的渲染结果当作批改成功。
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookCut, bookSheets } from '../src/chalk/index.ts';
import { installedZonesDir } from '../src/memory/textbook-disk.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { installedZonePage } from '../src/memory/textbook-zones.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { stageFrames } from '../src/schema/book-stage-play.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';
import { walkZones } from '../src/schema/zones.ts';
import { sendPaper } from './_book-hand-in.mjs';
import { prepareSquares, touchCue } from './_book-squares.mjs';
import { lessonAt } from './_page-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const landscape = { width: 1024, height: 768 }, portrait = { width: 768, height: 1024 };
const [right, left] = ['37.题32-2-问1-答1', '37.题32-2-问2-答1'];
const out = process.env.TOOL_SCREENSHOTS;
const button = (row, name) => row.getByRole('button', { name, exact: true });
const shot = (tab, name) => out && tab.screenshot({ path: join(out, name + '.png') });

// 只预置上次翻到的课页。每次重启都从孩子首页重进，题目、跟学和答卷走线上同一路由。
async function locate(root, { b, page, source, id }) {
  const ws = loadWorkspace(root);
  const index = await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), b, 'installed');
  assert.equal(index?.sha256, source);
  const sheet = await installedZonePage(installedZonesDir(root, source), page);
  let q;
  walkZones(sheet.zones, zone => { if (zone.id === id) q = zone; });
  const entry = lessonAt(index.lessons, page, q.box);
  const lesson = bookLesson(index, entry);
  const { top } = bookSheets(lesson.pages, undefined, bookCut(index.pages)).find(p => p.n === page);
  const { w, h } = index.pages[page - 1];
  const y = Math.max(0, Math.round(top + q.box[1] * h / w - 200));
  await rememberBook(ws, b, lesson.title, new Date(), [0, y, 1000, y + 700], bookLessonKey(entry), source);
  return q.explanation.follow;
}

async function follow(tab, stage, script, requests) {
  for (const [i, start] of [0, 4].entries()) {
    const here = '.bk-lesson-guide[data-start="' + start + '"]';
    const frames = stageFrames(script.entries[i], script.drawings);
    assert.equal(frames.filter(f => f.action).length, 5);
    for (const { step } of frames.filter(f => f.action)) {
      const action = stage.locator(here + '[data-step="' + step + '"] .bk-page-action');
      const { from, to } = await touchCue(action, 20000);
      await action.locator('g[data-instrument-art]').waitFor();
      assert.deepEqual([...new Set(requests.map(r => r.start))], [0, 4].slice(0, i + 1), '只取已进入的小问');
      if (to) {
        await tab.mouse.move(from.x, from.y);
        await tab.mouse.down();
        await tab.mouse.move(to.x, to.y, { steps: 10 });
        await tab.mouse.up();
      } else await tab.touchscreen.tap(from.x, from.y);
    }
    const demo = stage.locator(here + '[data-demo=ready] .bk-roll-current .bk-lesson-answer');
    assert.equal(await demo.textContent({ timeout: 30000 }), '60°');
    await shot(tab, '跟学' + (i + 1));
  }
  await stage.locator('.bk-lesson-guide .bk-square-exit').tap();
  await stage.locator('.bk-lesson-guide').waitFor({ state: 'detached' });
}

async function open(tab, base, { id, page, b, generation }, script) {
  const stage = tab.frameLocator('#st-frame'), zone = '[data-zone="' + id + '"]';
  const requests = [];
  tab.on('request', req => {
    const url = new URL(req.url());
    if (url.pathname !== '/api/kid/textbook/tool') return;
    const { start, known, ...rest } = Object.fromEntries(url.searchParams);
    requests.push({ start: +start, known, rest });
  });
  await prepareSquares(tab);
  await tab.goto(base);
  await tab.locator('#tabs .tab[data-tutor="math-tutor"]').tap();
  await tab.locator('.pc.front[data-tutor="math-tutor"] .bt-tile[data-tile="textbook"]').tap();
  await stage.locator('.bk-board[data-phase=ready]').waitFor();
  const number = stage.locator('.bk-page-number' + zone);
  await number.waitFor();
  assert.deepEqual(requests, [], '进入书页无教具请求');
  if (script) {
    await number.tap();
    await follow(tab, stage, script, requests);
    assert.equal(requests.filter(r => !r.known).length, 1, '当前问和上方示范共用一份源码');
    for (const { rest } of requests)
      assert.deepEqual(rest, { b, generation, id, page: String(page), slot: 'main', mode: 'guide' });
  }
  const count = requests.length;
  await stage.locator('.bk-page-pencil' + zone).tap();
  const paper = stage.locator('.bk-lesson-paper' + zone);
  const ray = cell => paper.locator('.bk-ray[data-paper-cell="' + cell + '"]');
  const rightRow = ray(right), leftRow = ray(left);
  await rightRow.waitFor();
  assert.equal(await paper.locator('.bk-ray').count(), 2);
  assert.match(await rightRow.locator('svg').getAttribute('aria-label'), /右.*逆时针/);
  assert.match(await leftRow.locator('svg').getAttribute('aria-label'), /左.*顺时针/);
  return { rightRow, leftRow, paper, requests, count };
}

async function state(row, value, joined = false) {
  const actual = await row.evaluate(el => [el.dataset.direction, el.dataset.joined, el.dataset.preview]);
  assert.deepEqual(actual, value === undefined ? [undefined, undefined, undefined] : [String(value), String(joined), undefined]);
}

// SVG 内的方向均从水平向右起算。拖动期间只显示预览，松手后才出现正式的点。
async function pick(tab, row, angle, drag = false) {
  const [x, y, cx, cy] = await row.locator('svg').evaluate((svg, angle) => {
    svg.scrollIntoView({ block: 'center', behavior: 'instant' });
    const point = a => {
      const rad = a * Math.PI / 180;
      const p = new DOMPoint(290 + 235 * Math.cos(rad), 285 - 235 * Math.sin(rad)).matrixTransform(svg.getScreenCTM());
      const frame = window.frameElement.getBoundingClientRect();
      return [p.x + frame.x, p.y + frame.y];
    };
    return [...point(angle), ...point(90)];
  }, angle);
  if (drag) {
    await tab.mouse.move(cx, cy);
    await tab.mouse.down();
    await tab.mouse.move(x, y, { steps: 8 });
    assert.equal(await row.getAttribute('data-direction'), null);
    assert.equal(Number(await row.getAttribute('data-preview')), angle);
    await tab.mouse.up();
  } else await tab.touchscreen.tap(x, y);
  await state(row, angle);
}

async function submit(tab, paper, sent, passed, name) {
  const [response] = await Promise.all([
    tab.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
      (!r.ok() || (await r.json()).verdict !== 'pending')),
    sendPaper(paper),
  ]);
  assert.equal(response.status(), 200);
  const { version, bases, grade: { submissions, paper: { fields, image } } } = response.request().postDataJSON();
  assert.equal(version, 1);
  assert.deepEqual(Object.keys(bases), sent.map(([cell]) => cell));
  for (const { revision, parent } of Object.values(bases)) {
    assert.ok(revision > 0);
    assert.match(parent, /^[0-9a-f]{32}$/);
  }
  assert.deepEqual(submissions.map(({ cell, strokes }) => [cell, strokes]), sent);
  assert.deepEqual(fields.map(f => f.cell), [right, left]);
  assert.ok(fields[0].box[3] <= fields[1].box[1], '交卷图中两把尺各有独立区域');
  assert.match(image, /^data:image\/jpeg;base64,/);
  if (out) writeFileSync(join(out, name + '.jpg'), Buffer.from(image.split(',')[1], 'base64'));
  const grade = await response.json();
  assert.deepEqual(grade.passed, passed);
  assert.equal(grade.medal, passed.length === 2);
  const state = grade.medal ? 'complete' : grade.verdict === 'correct' ? 'partial' : 'retry';
  await paper.locator('.bk-paper-feedback[data-state=' + state + ']').waitFor();
}

async function write(tab, { rightRow, leftRow, paper }, ink) {
  await state(rightRow);
  await state(leftRow);
  assert.ok(await button(rightRow, '连到顶点').isDisabled());
  await pick(tab, rightRow, 59, true);
  await button(rightRow, '往左一小格').tap();
  await state(rightRow, 60);
  await button(rightRow, '连到顶点').tap();
  await state(rightRow, 60, true);
  await tab.setViewportSize(portrait);
  await state(rightRow, 60, true);
  await button(leftRow, '从中间选点').tap();
  await state(leftRow, 90);
  await button(leftRow, '重画').tap();
  await state(leftRow);
  await button(leftRow, '撤销').tap();
  await state(leftRow, 90);
  await pick(tab, leftRow, 60);
  await shot(tab, '标点竖屏');
  await tab.setViewportSize(landscape);
  await state(leftRow, 60);
  await state(rightRow, 60, true);
  await shot(tab, '标点横屏');
  await submit(tab, paper, [[right, [[[61, 51]]]]], [right], '只交已连边');
  for (let tries = 0; tries < 60 && !(await ink()).cells[left]; tries++) await delay(50);
  const sheet = await ink();
  assert.deepEqual(sheet.cells[right], [[[61, 51]]]);
  assert.deepEqual(sheet.cells[left], [[[61, 50]]], '未连边的标点也要保留');
  assert.ok(sheet.accepted?.[right] && !sheet.accepted?.[left]);
}

async function finish(tab, { rightRow, leftRow, paper }, ink) {
  await state(rightRow, 60, true);
  await state(leftRow, 60);
  await button(leftRow, '连到顶点').tap();
  await submit(tab, paper, [[left, [[[61, 51]]]]], [right], '反向连边');
  assert.ok(!(await ink()).accepted?.[left]);
  await pick(tab, leftRow, 121);
  await button(leftRow, '往右一小格').tap();
  await state(leftRow, 120);
  await button(leftRow, '连到顶点').tap();
  await state(leftRow, 120, true);
  await submit(tab, paper, [[left, [[[121, 51]]]]], [right, left], '两问完成');
  const sheet = await ink();
  assert.deepEqual(sheet.cells[right], [[[61, 51]]]);
  assert.deepEqual(sheet.cells[left], [[[121, 51]]]);
  assert.ok(sheet.accepted?.[right] && sheet.accepted?.[left]);
  await shot(tab, '完成');
}

export async function checkRay(service, options) {
  const engine = process.env.PLAYWRIGHT_ENGINE || 'chromium';
  assert.ok(['chromium', 'webkit'].includes(engine));
  const pw = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const browser = await pw[engine].launch(engine === 'webkit' ? {} : { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS });
  const errors = [], previous = new Map();
  if (out) mkdirSync(out, { recursive: true });
  try {
    const script = await locate(service.workspace, options);
    for (const step of [write, finish]) {
      const tab = await browser.newPage({ viewport: landscape, hasTouch: true, isMobile: true,
        serviceWorkers: 'block', reducedMotion: 'reduce' });
      tab.setDefaultTimeout(20000);
      const writes = [];
      const record = body => {
        if (body.k === 'cell' && [right, left].includes(body.id)) writes.push(body);
      };
      tab.on('request', req => {
        if (new URL(req.url()).pathname === '/api/kid/textbook/board') record(req.postDataJSON());
      });
      tab.on('websocket', socket => socket.on('framesent', ({ payload }) => {
        if (typeof payload !== 'string' || !payload.startsWith('{')) return;
        const { t, body } = JSON.parse(payload);
        if (t === 'board') record(body);
      }));
      tab.on('pageerror', e => errors.push(e.message));
      tab.on('response', r => {
        const path = new URL(r.url()).pathname;
        if (r.status() >= 400 || path.endsWith('/program-failure')) errors.push(r.status() + ' ' + path);
      });
      try {
        const ui = await open(tab, service.base, options, step === write && script);
        await step(tab, ui, options.ink);
        assert.equal(writes.length, step === write ? 7 : 4);
        assert.equal(new Set(writes.map(w => w.edit.nonce)).size, writes.length);
        for (const { id, edit } of writes) {
          assert.equal(edit.version, 1);
          assert.equal(edit.parent, previous.get(id)?.nonce, '重启和切问都须沿用本格前一笔');
          assert.equal(edit.revision, previous.has(id) ? previous.get(id).revision + 1 : 0);
          previous.set(id, edit);
        }
        assert.equal(ui.requests.length, ui.count, '独立答卷不申请跟学程序');
        assert.deepEqual(errors, []);
      } catch (e) {
        await shot(tab, '中断');
        console.error(errors);
        throw e;
      } finally { await tab.close(); }
      if (step === write) await service.restartOffline();
    }
    assert.deepEqual(service.squareImages, [], '射线按原笔核对，整卷不交给识图');
    console.log(engine, '两问跟学、转屏、标点、微调、离线恢复、反向改画、交卷和凭据通过');
  } finally { await browser.close(); }
}
