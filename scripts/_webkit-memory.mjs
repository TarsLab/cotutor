/**
 * 孩子端长测共用的 WebKit 观察器。进课前关检查器 Runtime，避免调试器持有旧子页。
 * 按宿主时间输出 JSON 行，方便和进程物理占用对时。只存计数，不留请求、画面或孩子的内容。
 * Playwright Core 1.47.2 的本地检查器接口没有公开，浏览器变更后先用短测校验。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const digest = async name => createHash('sha256').update(await readFile(new URL('../dist/stage/' + name, import.meta.url))).digest('hex');

// 单独的诊断组才计工作量。仅在试验课页包装浏览器原方法，首页只保留数字，不持有子页。
// 统计传给执行器的源码字符数，不把字符数当作分配字节数，也不读取孩子的输入或执行结果。
async function observeWork(page) {
  await page.evaluate(() => {
    window.bookWork = { elements: 0, svg: 0, canvases: 0, sharpDraws: 0, sharpFrames: 0, sharpResizes: 0,
      jobs: 0, sourceSends: 0, show: 0, sourceChars: 0 };
  });
  await page.addInitScript(() => {
    if (window === parent || window.frameElement?.id !== 'st-frame') return;
    const work = parent.bookWork;
    if (!work) return;
    const proto = Document.prototype, create = proto.createElement, createNS = proto.createElementNS;
    proto.createElement = function (...args) {
      work.elements++;
      if (args[0] === 'canvas') work.canvases++;
      return create.apply(this, args);
    };
    proto.createElementNS = function (...args) {
      if (args[0] === 'http://www.w3.org/2000/svg') work.svg++;
      return createNS.apply(this, args);
    };
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (job, ...rest) {
      if ((typeof job?.source === 'string' || Number.isInteger(job?.program)) && job.input) {
        work.jobs++;
        if (job.input.event?.type === 'show') work.show++;
        if (typeof job.source === 'string') {
          work.sourceSends++;
          work.sourceChars += job.source.length;
        }
      }
      return post.call(this, job, ...rest);
    };
    // 一次同步贴图可能横跨两页。区分贴了几片、换了几窗、重设了几次展示画布宽高。
    const canvas = HTMLCanvasElement.prototype;
    for (const name of ['width', 'height']) {
      const prop = Object.getOwnPropertyDescriptor(canvas, name);
      Object.defineProperty(canvas, name, { ...prop, set(value) {
        if (this.classList.contains('bk-sharp')) work.sharpResizes++;
        prop.set.call(this, value);
      } });
    }
    const drawing = new WeakSet();
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      const result = draw.apply(this, args);
      if (this.canvas.classList.contains('bk-sharp')) {
        work.sharpDraws++;
        if (!drawing.has(this)) {
          drawing.add(this);
          work.sharpFrames++;
          queueMicrotask(() => drawing.delete(this));
        }
      }
      return result;
    };
  });
}

export async function startMemory({ playwright, page, scenario, meta = {} }) {
  const session = playwright._toImpl?.(page)?._delegate?._session;
  if (!session) throw Error('需要可读取 WebKit 检查器的本地 playwright-core，已验证 1.47.2');
  const trace = process.env.COTUTOR_PROBE_WORK === '1';
  if (trace) await observeWork(page);
  const sha256 = await digest('stage.js'), css = await digest('stage.css');
  const start = performance.now();
  const log = (type, data = {}) => console.log(JSON.stringify({ ms: Math.round(performance.now() - start), type, ...data }));
  let workers = 0, started = 0, maxWorkers = 0, samples = 0, pressure = 0;
  let latest = 0, peak = 0, gc = 0, high = 0, previous, maxGapMs = 0;
  const resources = { guide: 0, paper: 0, tool: 0, known: 0, board: 0, preview: 0 };
  const chunks = new Set();
  page.on('request', request => {
    const { pathname, searchParams } = new URL(request.url());
    if (/^\/stage\/chunk-[A-Za-z0-9_-]+\.js$/.test(pathname)) chunks.add(pathname.slice(7));
    if (pathname === '/api/kid/textbook/board' && request.method() === 'POST') resources.board++;
    if (pathname.endsWith('/preview') && request.method() === 'PUT') resources.preview++;
    if (pathname === '/api/kid/textbook/guide') resources.guide++;
    if (pathname === '/api/kid/textbook/paper') resources.paper++;
    if (pathname === '/api/kid/textbook/tool') {
      resources.tool++;
      if (searchParams.has('known')) resources.known++;
    }
  });
  page.on('worker', worker => {
    started++;
    maxWorkers = Math.max(maxWorkers, ++workers);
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
  function guard() {
    assert.equal(pressure, 0, '收到内存压力事件，停止长测');
    assert.ok(high <= 1.3 * 1024 ** 3, '检查器总量超过 1.3 GiB，停止长测');
    assert.ok(previous !== undefined && performance.now() - previous < 3400 && maxGapMs < 3400, '内存采样中断');
  }
  log('start', { epoch: Date.now(), scenario, sha256, css, trace, webkit: page.context().browser().version(),
    viewport: page.viewportSize(), ...meta });
  await session.send('Runtime.disable');
  await session.send('Heap.enable');
  await session.send('Memory.enable');
  await session.send('Memory.startTracking');
  return {
    async mark(type, data = {}) {
      if (trace) data.work = await page.evaluate(() => window.bookWork);
      log(type, { ...data, workers, started, maxWorkers, resources });
      if (type === 'ready') peak = gc = 0;
      guard();
    },
    cycle(index) {
      assert.ok(peak > 0, '本周期没有内存采样');
      log('cycle', { index, peakBytes: peak, lastBytes: latest, fullCollections: gc });
      peak = gc = 0;
    },
    async finish() {
      guard();
      await session.send('Memory.stopTracking');
      guard();
      assert.ok(samples > 0);
      assert.equal(workers, 0, '退课后仍有执行器');
      assert.equal(pressure, 0);
      assert.equal(await digest('stage.js'), sha256);
      assert.equal(await digest('stage.css'), css);
      log('end', { samples, maxGapMs: Math.round(maxGapMs), workers, started, maxWorkers, resources, chunks: [...chunks].sort() });
    },
  };
}
