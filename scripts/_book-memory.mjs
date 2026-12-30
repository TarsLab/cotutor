/**
 * probe-book-page-marks.mjs --memory 的同课长测。WebKit 的检查器可持有已退出的子页，
 * 所以进课前关闭 Runtime，只在首页求值。保留 Memory 与自然 GC 事件，绝不主动回收。
 * 输出只含相对时间、构建标识和计数。收卷后仍可取到的弱引用须结合回收时点解读。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

export const questions = [['76-1.2', '.bk-page-field'], ['85-1', '[data-leaf="0"]'], ['89-4', '.bk-cut-boards svg']];
const digest = async () => createHash('sha256').update(await readFile(new URL('../dist/stage/stage.js', import.meta.url))).digest('hex');

// 固定间隔时两台设备复用同一段操作。未开卷的一组也测入口位置、等待相同时间并检查原页。
export async function exercise({ zone, selector, scroll, open, stepMs }) {
  const start = performance.now();
  const win = document.querySelector('#st-frame').contentWindow, doc = win.document;
  const { entries, papers } = window.bookProbe;
  const pen = doc.querySelector('.bk-page-pencil[data-zone="' + zone + '"]');
  const bounds = pen.getBoundingClientRect();
  if (scroll) {
    doc.querySelector('.bk-view').dispatchEvent(new win.WheelEvent('wheel', {
      deltaY: bounds.y + bounds.height / 2 - win.innerHeight / 2, bubbles: true, cancelable: true,
    }));
  }
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function until(check) {
    const start = performance.now();
    while (!check()) {
      if (performance.now() - start > 12000) throw Error('开收卷超时 ' + zone);
      await sleep(30);
    }
  }
  await sleep(320);
  const rect = pen.getBoundingClientRect();
  if (scroll && (rect.bottom <= 0 || rect.top >= win.innerHeight || !rect.height)) throw Error('题目不在视窗内 ' + zone);
  if (scroll) {
    if (Math.abs(bounds.y - rect.y) < 1) throw Error('题目没有移动 ' + zone);
    window.bookProbe.moves++;
  } else if (Math.abs(bounds.y - rect.y) > 1) throw Error('原位组出现移动 ' + zone);
  if (open) {
    pen.click();
    await until(() => doc.querySelector('.bk-lesson-paper[data-zone="' + zone + '"] ' + selector));
    // 同时支持不占布局的旧入口与保留布局的隐藏入口，便于同探针对照。
    if (pen.getClientRects().length && win.getComputedStyle(pen).visibility !== 'hidden') throw Error('开卷后原页入口仍可用');
    const paper = doc.querySelector('.bk-lesson-paper');
    papers.push(new WeakRef(paper));
    await sleep(180);
    paper.querySelector('.bk-page-close').click();
    await until(() => !doc.querySelector('.bk-lesson-paper'));
  } else if (doc.querySelector('.bk-lesson-paper')) throw Error('意外开卷 ' + zone);
  const current = [...doc.querySelectorAll('.bk-page-pencil,.bk-page-number')];
  if (!pen.getClientRects().length || win.getComputedStyle(pen).visibility !== 'visible' || current.length !== entries.length ||
      current.some((el, i) => el !== entries[i].deref())) throw Error('原页入口改变 ' + zone);
  if (Math.abs(pen.getBoundingClientRect().y - rect.y) > 1) throw Error('收卷后位置改变 ' + zone);
  const elapsed = performance.now() - start;
  if (stepMs > elapsed) await sleep(stepMs - elapsed);
  return Math.round(elapsed);
}

function inspect() {
  const doc = document.querySelector('#st-frame')?.contentDocument;
  const canvases = doc ? [...doc.querySelectorAll('canvas')] : [];
  const sharp = doc?.querySelector('canvas.bk-sharp');
  const pages = canvases.filter(c => c.classList.contains('bk-page'));
  const pixels = list => list.reduce((sum, cv) => sum + cv.width * cv.height, 0);
  return {
    nodes: doc?.querySelectorAll('*').length ?? 0, canvases: canvases.length,
    pixels: pixels(canvases), basePixels: pixels(pages), pages: pages.length,
    sharp: sharp ? [sharp.width, sharp.height] : null,
    viewport: [innerWidth, innerHeight, devicePixelRatio],
    counts: window.bookProbe.counts, moves: window.bookProbe.moves,
    live: window.bookProbe.papers.filter(r => r.deref()).length, tracked: window.bookProbe.papers.length,
  };
}

// 退课静置结束后再解引用一次。空文档壳、仍挂着的舞台和等待自然回收的分离节点分别记。
function detached() {
  const { documentRef, entries, papers } = window.bookProbe;
  const old = documentRef.deref();
  return {
    old: !!old, frameCount: document.querySelectorAll('#st-frame').length,
    children: old?.getElementById('root')?.childElementCount ?? 0,
    boards: old?.querySelectorAll('.bk-board').length ?? 0, canvas: old?.querySelectorAll('canvas').length ?? 0,
    entryRefs: entries.filter(r => r.deref()).length, paperRefs: papers.filter(r => r.deref()).length,
  };
}

export async function measureBook({ playwright, page, enter, tools, scroll, open, stepMs }) {
  // Playwright 没有公开的 WebKit 内存会话。仅此探针使用本机进程内接口。
  const session = playwright._toImpl?.(page)?._delegate?._session;
  if (!session) throw Error('需要可读取 WebKit 检查器的本地 playwright-core，已验证 1.47.2');
  const sha256 = await digest(), start = performance.now();
  let workers = 0, samples = 0, pressure = 0;
  let latest, peak = 0, gc = 0, high = 0;
  let previous, maxGapMs = 0, baseline;
  const log = (type, data = {}) => console.log(JSON.stringify({ ms: Math.round(performance.now() - start), type, ...data }));
  const check = async (type, index, actions) => {
    const state = await page.evaluate(inspect);
    log(type, { index, workers, calls: tools.length, actions, ...state, requests });
    const steps = (type === 'round' ? index : 150) * questions.length;
    assert.equal(state.moves, scroll ? steps : 0);
    assert.equal(state.tracked, open ? steps : 0);
    assert.equal(pressure, 0, '收到内存压力事件，停止长测');
    assert.ok(high <= 1.3 * 1024 ** 3, '检查器总量超过 1.3 GiB，停止长测');
    assert.ok(previous !== undefined && performance.now() - previous < 3400 && maxGapMs < 3400, '内存采样中断');
    assert.deepEqual(state.viewport, [744, 1047, 2]);
    if (type === 'homeRest') return;
    assert.deepEqual(state.sharp, [0, 0], '页宽下不应持有隐藏高清像素');
    assert.ok(state.pages > 0 && state.basePixels > 0);
    assert.equal(state.pixels, state.basePixels);
    const layout = [state.nodes, state.canvases, state.pages, state.basePixels];
    baseline ??= layout;
    assert.deepEqual(layout, baseline, '收卷后页面或画布规模改变');
  };
  page.on('worker', worker => {
    workers++;
    worker.once('close', () => workers--);
  });
  session.on('Memory.trackingUpdate', ({ event }) => {
    samples++;
    const now = performance.now();
    if (previous !== undefined) maxGapMs = Math.max(maxGapMs, now - previous);
    previous = now;
    latest = event.categories.reduce((sum, c) => sum + c.size, 0);
    peak = Math.max(peak, latest);
    high = Math.max(high, latest);
    log('memory', Object.fromEntries(event.categories.map(c => [c.type, c.size])));
  });
  session.on('Memory.memoryPressure', () => { pressure++; log('pressure'); });
  session.on('Heap.garbageCollected', ({ collection }) => {
    if (collection.type === 'full') gc++;
    log('gc', { kind: collection.type });
  });
  log('start', { sha256, scroll, open, stepMs, webkit: page.context().browser().version() });
  await session.send('Runtime.disable');
  await session.send('Heap.enable');
  await session.send('Memory.enable');
  await session.send('Memory.startTracking');
  await enter();
  await wait(2500);
  // 只数消息，不保留消息体。首页监听器不能闭包持有已经退出的子页。
  const requests = { board: 0, preview: 0 };
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/kid/textbook/board' && request.method() === 'POST') requests.board++;
    if (path.endsWith('/preview') && request.method() === 'PUT') requests.preview++;
  });
  const count = await page.evaluate(() => {
    const doc = document.querySelector('#st-frame').contentDocument;
    const entries = [...doc.querySelectorAll('.bk-page-pencil,.bk-page-number')].map(el => new WeakRef(el));
    window.bookProbe = { entries, moves: 0, papers: [], documentRef: new WeakRef(doc), counts: { view: 0, peek: 0, shot: 0, lesson: 0 } };
    doc.defaultView.addEventListener('message', e => {
      if (e.source === window && e.data?.source === 'cotutor-stage' && e.data.type === 'lesson') window.bookProbe.counts.lesson++;
    });
    return entries.length;
  });
  await page.evaluate(() => window.addEventListener('message', e => {
    if (e.source !== document.querySelector('#st-frame')?.contentWindow || e.data?.source !== 'cotutor-stage') return;
    if (['view', 'peek', 'shot'].includes(e.data.type)) window.bookProbe.counts[e.data.type]++;
  }));
  assert.ok(count > 0);
  assert.deepEqual(tools, []);
  log('ready', { entries: count, ...await page.evaluate(inspect) });
  peak = gc = 0;
  // 开课时 PDF 和首批脚本的加载不计入切题采样间隔。
  previous = undefined;
  maxGapMs = 0;
  for (let i = 1; i <= 150; i++) {
    const actions = [];
    for (const [zone, selector] of questions) actions.push(await page.evaluate(exercise, { zone, selector, scroll, open, stepMs }));
    await wait(400);
    assert.equal(tools.length, open ? i * questions.length : 0);
    if (open) assert.deepEqual(tools.slice(-questions.length), questions.map(q => q[0]));
    await check('round', i, actions);
    if (i % 50 === 0) {
      assert.ok(peak > 0, '本周期没有内存采样');
      log('cycle', { index: i / 50, peakBytes: peak, lastBytes: latest, fullCollections: gc });
      peak = gc = 0;
    }
  }
  for (const phase of ['book', 'home']) {
    if (phase === 'home') {
      await page.locator('#st-x').tap();
      await page.locator('#st-frame').waitFor({ state: 'detached' });
    }
    log(phase);
    for (const [elapsed, seconds] of [[10, 10], [30, 20], [60, 30]]) {
      await wait(seconds * 1000);
      await check(phase + 'Rest', elapsed);
    }
  }
  await session.send('Memory.stopTracking');
  const released = await page.evaluate(detached);
  log('detached', released);
  assert.equal(released.frameCount + released.boards + released.children + released.canvas, 0, '退课未拆空舞台');
  assert.ok(samples > 0);
  assert.equal(tools.length, open ? 150 * questions.length : 0);
  assert.equal(workers, 0);
  assert.equal(pressure, 0);
  assert.equal(await digest(), sha256);
  log('end', { samples, maxGapMs: Math.round(maxGapMs) });
}
