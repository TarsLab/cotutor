/**
 * probe-book-page-marks.mjs --memory 的同课长测。WebKit 的检查器可持有已退出的子页，
 * 所以进课前关闭 Runtime，只在首页求值。保留 Memory 与自然 GC 事件，绝不主动回收。
 * 输出只含时间、构建标识和计数。收卷后仍可取到的弱引用须结合回收时点解读。
 */
import assert from 'node:assert/strict';
import { startMemory } from './_webkit-memory.mjs';
import { setTimeout as wait } from 'node:timers/promises';

export const questions = [['76-1.2', '.bk-page-field'], ['85-1', '[data-leaf="0"]'], ['89-4', '.bk-cut-boards svg']];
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
    const begun = performance.now();
    pen.click();
    await until(() => doc.querySelector('.bk-lesson-paper[data-zone="' + zone + '"] ' + selector));
    // 同时支持不占布局的旧入口与保留布局的隐藏入口，便于同探针对照。
    if (pen.getClientRects().length && win.getComputedStyle(pen).visibility !== 'hidden') throw Error('开卷后原页入口仍可用');
    const paper = doc.querySelector('.bk-lesson-paper');
    if (window.bookProbe.times) window.bookProbe.times.push(Math.round(performance.now() - begun));
    if (papers) papers.push(new WeakRef(paper));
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
    pixels: pixels(canvases), basePixels: pixels(pages), pages: pages.length, baseWidth: pages[0]?.width,
    sharp: sharp ? [sharp.width, sharp.height] : null,
    viewport: [innerWidth, innerHeight, devicePixelRatio],
    counts: window.bookProbe.counts, moves: window.bookProbe.moves,
    live: window.bookProbe.papers?.filter(r => r.deref()).length, tracked: window.bookProbe.papers?.length,
    openMs: window.bookProbe.times.splice(0),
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
    entryRefs: entries.filter(r => r.deref()).length, paperRefs: papers?.filter(r => r.deref()).length,
  };
}

export async function measureBook({
  playwright, page, enter, tools, errors, scroll, open, stepMs, rounds, brief, viewport, lean, delivery, source, pack,
}) {
  const { width, height } = viewport;
  const meter = await startMemory({ playwright, page, scenario: 'paper',
    meta: { rounds, brief, scroll, open, stepMs, lean, viewport, source, pack } });
  await enter();
  await wait(2500);
  // 只在正常组监听消息、巡检答卷弱引用。精简对照仍检查入口身份、授权、退课和压力。
  const count = await page.evaluate(lean => {
    const doc = document.querySelector('#st-frame').contentDocument;
    const entries = [...doc.querySelectorAll('.bk-page-pencil,.bk-page-number')].map(el => new WeakRef(el));
    window.bookProbe = { entries, moves: 0, papers: lean ? null : [], documentRef: new WeakRef(doc),
      counts: lean ? null : { view: 0, peek: 0, shot: 0, lesson: 0 }, times: [] };
    if (!lean) doc.defaultView.addEventListener('message', e => {
      if (e.source === window && e.data?.source === 'cotutor-stage' && e.data.type === 'lesson') window.bookProbe.counts.lesson++;
    });
    return entries.length;
  }, lean);
  if (!lean) await page.evaluate(() => window.addEventListener('message', e => {
    if (e.source !== document.querySelector('#st-frame')?.contentWindow || e.data?.source !== 'cotutor-stage') return;
    if (['view', 'peek', 'shot'].includes(e.data.type)) window.bookProbe.counts[e.data.type]++;
  }));
  assert.ok(count > 0);
  assert.deepEqual(tools, []);
  const initial = await page.evaluate(inspect);
  await meter.mark('ready', { entries: count, ...initial });
  // 固定样本二上 18 页，页宽 1359，按 1.15 判断。只改一像素就会跨过高清重绘阈值。
  assert.equal(initial.pages, 18);
  assert.equal(initial.baseWidth, 1359);
  const sharp = width * 2 > initial.baseWidth * 1.15 ? [width * 2, height * 2] : [0, 0];
  assert.deepEqual(initial.sharp, sharp);
  let baseline;
  const check = async (type, index, actions) => {
    assert.deepEqual(errors, []);
    const state = await page.evaluate(inspect);
    await meter.mark(type, { index, calls: tools.length, actions, ...state, ...delivery });
    const steps = (type === 'round' ? index : rounds) * questions.length;
    assert.equal(state.moves, scroll ? steps : 0);
    if (!lean) assert.equal(state.tracked, open ? steps : 0);
    assert.deepEqual(state.viewport, [width, height, 2]);
    if (type === 'homeRest') return;
    assert.deepEqual(state.sharp, sharp, '页宽下高清层像素异常');
    assert.ok(state.pages > 0 && state.basePixels > 0);
    assert.equal(state.pixels, state.basePixels + sharp[0] * sharp[1]);
    const layout = [state.nodes, state.canvases, state.pages, state.basePixels];
    baseline ??= layout;
    assert.deepEqual(layout, baseline, '收卷后页面或画布规模改变');
  };
  for (let i = 1; i <= rounds; i++) {
    const actions = [];
    for (const [zone, selector] of questions) actions.push(await page.evaluate(exercise, { zone, selector, scroll, open, stepMs }));
    await wait(400);
    assert.equal(tools.length, open ? i * questions.length : 0);
    if (open) assert.deepEqual(tools.slice(-questions.length), questions.map(q => q[0]));
    await check('round', i, actions);
    if (i % 50 === 0) meter.cycle(i / 50);
  }
  for (const phase of ['book', 'home']) {
    if (phase === 'home') {
      await page.locator('#st-x').tap();
      await page.locator('#st-frame').waitFor({ state: 'detached' });
    }
    await meter.mark(phase);
    for (const [elapsed, seconds] of (brief ? [[10, 10]] : [[10, 10], [30, 20], [60, 30]])) {
      await wait(seconds * 1000);
      await check(phase + 'Rest', elapsed);
    }
  }
  const released = await page.evaluate(detached);
  await meter.mark('detached', released);
  assert.equal(released.frameCount + released.boards + released.children + released.canvas, 0, '退课未拆空舞台');
  assert.equal(tools.length, open ? rounds * questions.length : 0);
  assert.deepEqual(errors, []);
  await meter.finish();
}
