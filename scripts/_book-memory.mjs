/**
 * probe-book-page-marks.mjs --memory 的同课长测。WebKit 的检查器可持有已退出的子页，
 * 所以进课前关闭 Runtime，只在首页求值。保留 Memory 与自然 GC 事件，绝不主动回收。
 * 输出只含相对时间、构建标识和计数。收卷后仍可取到的弱引用须结合回收时点解读。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const questions = [['76-1.2', '.bk-page-field'], ['85-1', '[data-leaf="0"]'], ['89-4', '.bk-cut-boards svg']];
const digest = async () => createHash('sha256').update(await readFile(new URL('../dist/stage/stage.js', import.meta.url))).digest('hex');

async function exercise({ zone, selector, scroll }) {
  const win = document.querySelector('#st-frame').contentWindow, doc = win.document;
  const { entries, papers } = window.bookProbe;
  const pen = doc.querySelector('.bk-page-pencil[data-zone="' + zone + '"]');
  if (scroll) {
    const bounds = pen.getBoundingClientRect();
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
  pen.click();
  await until(() => doc.querySelector('.bk-lesson-paper[data-zone="' + zone + '"] ' + selector));
  if (pen.getClientRects().length) throw Error('开卷后原页仍可见');
  const paper = doc.querySelector('.bk-lesson-paper');
  papers.push(new WeakRef(paper));
  await sleep(180);
  paper.querySelector('.bk-page-close').click();
  await until(() => !doc.querySelector('.bk-lesson-paper'));
  const current = [...doc.querySelectorAll('.bk-page-pencil,.bk-page-number')];
  if (!pen.getClientRects().length || current.length !== entries.length ||
      current.some((el, i) => el !== entries[i].deref())) throw Error('原页入口改变 ' + zone);
}

function inspect() {
  const doc = document.querySelector('#st-frame')?.contentDocument;
  const canvases = doc ? [...doc.querySelectorAll('canvas')] : [];
  return {
    nodes: doc?.querySelectorAll('*').length ?? 0, canvases: canvases.length,
    pixels: canvases.reduce((sum, cv) => sum + cv.width * cv.height, 0),
    live: window.bookProbe.papers.filter(r => r.deref()).length, tracked: window.bookProbe.papers.length,
  };
}

export async function measureBook({ playwright, page, enter, tools, scroll }) {
  // Playwright 没有公开的 WebKit 内存会话。仅此探针使用本机进程内接口。
  const session = playwright._toImpl?.(page)?._delegate?._session;
  if (!session) throw Error('需要可读取 WebKit 检查器的本地 playwright-core，已验证 1.47.2');
  const sha256 = await digest(), start = performance.now();
  let workers = 0, samples = 0, pressure = 0;
  let latest, peak = 0, gc = 0;
  const log = (type, data = {}) => console.log(JSON.stringify({ ms: Math.round(performance.now() - start), type, ...data }));
  const check = async (type, index) => log(type, { index, workers, calls: tools.length, ...await page.evaluate(inspect) });
  page.on('worker', worker => {
    workers++;
    worker.once('close', () => workers--);
  });
  session.on('Memory.trackingUpdate', ({ event }) => {
    samples++;
    latest = event.categories.reduce((sum, c) => sum + c.size, 0);
    peak = Math.max(peak, latest);
    log('memory', Object.fromEntries(event.categories.map(c => [c.type, c.size])));
  });
  session.on('Memory.memoryPressure', () => { pressure++; log('pressure'); });
  session.on('Heap.garbageCollected', ({ collection }) => {
    if (collection.type === 'full') gc++;
    log('gc', { kind: collection.type });
  });
  log('start', { sha256, scroll, webkit: page.context().browser().version() });
  await session.send('Runtime.disable');
  await session.send('Heap.enable');
  await session.send('Memory.enable');
  await session.send('Memory.startTracking');
  await enter();
  await wait(2500);
  const count = await page.evaluate(() => {
    const doc = document.querySelector('#st-frame').contentDocument;
    const entries = [...doc.querySelectorAll('.bk-page-pencil,.bk-page-number')].map(el => new WeakRef(el));
    window.bookProbe = { entries, papers: [] };
    return entries.length;
  });
  assert.ok(count > 0);
  assert.deepEqual(tools, []);
  log('ready', { entries: count });
  peak = gc = 0;
  for (let i = 1; i <= 150; i++) {
    for (const [zone, selector] of questions) await page.evaluate(exercise, { zone, selector, scroll });
    await wait(400);
    assert.equal(tools.length, i * questions.length);
    assert.deepEqual(tools.slice(-3), questions.map(q => q[0]));
    assert.equal(pressure, 0, '收到内存压力事件，停止长测');
    await check('round', i);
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
  assert.ok(samples > 0);
  assert.equal(workers, 0);
  assert.equal(pressure, 0);
  assert.equal(await digest(), sha256);
  log('end', { samples });
}
