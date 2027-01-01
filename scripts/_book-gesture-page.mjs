/**
 * probe-book-gestures 的浏览器入口。实际挂载孩子端的连续跟学和每次保留的板书。
 * 使用本地测试题随附的编排，省去配音与等候时间。暂停和恢复仍由真实纸面的滚动控制。
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { pageGroups } from '../src/schema/book-squares.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { bindBookActivities } from '../src/schema/book-activity.ts';
import { LessonGuide } from '../src/ui/stage/book-lesson-guide.tsx';
import { BookResources } from '../src/ui/stage/book-resources.tsx';
import { PageGuide, SquareMedal } from '../src/ui/stage/book-square-lesson.tsx';

const root = createRoot(document.getElementById('book'));
const noop = () => {};
const listeners = new Set();
let paused = false, key = 0;
const voice = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  isPaused: () => paused,
  pause(hold) { paused = hold; for (const fn of listeners) fn(); },
  after(ms, fn) { fn(); return noop; },
  async speak() {
    // 末句开始时，示范答卷已在屏幕上，声音还没有结束。
    if (document.querySelector('.bk-guide-roll[data-finished],.bk-explore-next')) throw Error('老师还在说话时不能报讲完或换问');
  },
  stop: noop, prepare: noop, unlock: noop,
};

// 第 76 页的专用画面由原书探针另验。从单空进入的支线没有前页。
const lessons = [];
const { activities, guides, scripts, sample } = __BOOK_TEST_DATA__;
bindBookActivities(() => activities);
const PAGE_STARTS = Object.fromEntries(Object.entries(activities).map(([zone, q]) => [zone, q.starts]));
for (const [zone, starts] of Object.entries(PAGE_STARTS)) {
  const script = guides[zone];
  if (script.entries[0]?.kind !== 'lesson') continue;
  const order = [];
  for (let i = 0; i !== undefined; i = nextGuideStart(zone, i)) order.push(i);
  for (const start of starts) lessons.push({ zone, start, script, past: order.slice(0, Math.max(0, order.indexOf(start))) });
}

function preview(zone) {
  return async ({ id, mode, slot, start, known }) => {
    const stage = guides[zone].entries[PAGE_STARTS[zone].indexOf(start)]?.stage;
    const ref = stage?.instrument;
    if (!(mode === 'guide' && ref?.id === id && ref.slot === slot) &&
        !(mode === 'paper' && stage?.views?.[slot] === id)) throw Error('未授权的跟学教具 ' + id);
    const file = scripts[id];
    return known === file.sha256 ? { bytes: file.bytes, sha256: known } : file;
  };
}

async function render(lesson, visit) {
  const { zone, start, script } = lesson;
  const entry = script.entries[PAGE_STARTS[zone].indexOf(start)];
  const { picture, beats: frames } = entry.stage;
  const expected = entry.frames.at(-1).demo;
  let closed = false, turned;
  const view = createElement(LessonGuide, {
    ...lesson, voice, onReview: noop, onProgress: noop, onNext: at => { turned = at; }, onClose: () => { closed = true; },
  });
  flushSync(() => root.render(createElement(BookResources, { key: ++key, preview: preview(zone) }, view)));
  const guide = document.querySelector('.bk-lesson-guide');
  const where = zone + '/' + start;
  function checkButtons() {
    const exit = guide.querySelector('.bk-square-exit');
    if (closed || !exit || exit.textContent !== '收起' || guide.querySelector('button:not(.bk-page-art,.bk-square-exit,.bk-explore-next)'))
      throw Error(where + ' 收起缺失或多出未编排的按钮');
    // 每种教具都等孩子换问。讲完前和末问都不应显示「下一问」。
    const next = guide.querySelectorAll('button.bk-explore-next');
    const manual = guide.dataset.demo === 'ready' && nextGuideStart(zone, start) !== undefined;
    if (next.length !== Number(manual) || (manual && (next[0].disabled || next[0].textContent !== '下一问')))
      throw Error(where + ' 手动换问的停点有误');
    return exit;
  }
  async function wait(ready, message) {
    // 首帧允许引擎冷启，等待上限要覆盖实际 Worker 的 4.5 秒超时。
    const end = performance.now() + 5000;
    while (!ready()) {
      if (closed) throw Error(where + ' 跟学意外关闭');
      if (performance.now() > end) throw Error(where + message);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  for (const [step, { action: gesture }] of frames.entries()) {
    if (!gesture) continue;
    const frame = { step, action: gesture };
    const id = where + '/' + frame.step;
    await wait(() => {
      // 首次加载表格总结会改变板书高度，已进入回看时翻到本问再从箭头中途接手。
      if (guide.dataset.paused === 'true') {
        const roll = guide.querySelector('.bk-guide-roll');
        roll.scrollTop = roll.scrollHeight;
      }
      return +guide.dataset.step === frame.step && guide.querySelector('.bk-page-action');
    }, '/' + frame.step + ' 指引没有出现');
    if (guide.querySelector('.bk-guide-roll[data-finished]')) throw Error(id + ' 还要动手时不能报讲完');
    checkButtons();
    const action = guide.querySelector('.bk-page-action');
    const route = action.querySelector('.bk-touch-route');
    if (!!route !== !!frame.action.to) throw Error(id + ' 手势与箭头不符');
    const dot = action.querySelector('.bk-touch-origin');
    const at = t => {
      const p = route ? route.getPointAtLength(t * route.getTotalLength()) : new DOMPoint(dot.cx.baseVal.value, dot.cy.baseVal.value);
      const { x, y } = p.matrixTransform((route ?? dot).getScreenCTM());
      return { x, y };
    };
    const result = visit({ id, frame, action, at });
    if (result) return result;
    // 单问的最后一个动作也必须真正触发讲解，不能仅检查下一次指引出现。
    await wait(() => +guide.dataset.step !== frame.step, '/' + frame.step + ' 动作没有完成');
  }
  await wait(() => guide.dataset.demo === 'ready', ' 未停在示范');
  const exit = checkButtons();
  const finished = !!guide.querySelector('.bk-guide-roll[data-finished]');
  if (finished !== (nextGuideStart(zone, start) === undefined)) throw Error(where + ' 只有末组讲完才通知老师签');
  const shown = '.bk-roll-current [aria-label="老师示范"]';
  await wait(() => guide.querySelector(shown), ' 末步示范未就绪');
  const demo = guide.querySelector(shown);
  if (!demo || !demo.getClientRects().length || demo.textContent !== expected.join('') ||
    guide.querySelector('.bk-page-action, .bk-touch-cue')) throw Error(where + ' 末步应保留完整示范');
  if (picture.kind === 'timesLesson' && picture.display === 'frogs') {
    const bounds = guide.querySelector('.bk-roll-current').getBoundingClientRect();
    let bottom = bounds.top;
    for (const line of demo.children) {
      const box = line.getBoundingClientRect();
      if (box.top < bottom - 1 || box.bottom > bounds.bottom + 1) throw Error(where + ' 青蛙接说应逐行完整显示');
      bottom = box.bottom;
    }
  }
  if (turned !== undefined) throw Error(where + ' 未点下一问就翻页');
  if (!finished) {
    const button = guide.querySelector('.bk-explore-next');
    const r = button.getBoundingClientRect();
    if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== button) throw Error(where + ' 换问按钮被遮挡');
    button.click();
    if (turned !== nextGuideStart(zone, start)) throw Error(where + ' 换问目标有误');
  }
  exit.click();
  if (!closed) throw Error(where + ' 收起未生效');
}

// 同一页所有起点留在同一批，横屏、竖屏分别走一遍完整跟学。
const batchOf = ({ zone }) => sample ? 1 : Math.ceil(activities[zone].page / 8);
const samples = new Map();
if (sample) for (const lesson of lessons) {
  const { zone, start, script } = lesson;
  const id = script.entries[PAGE_STARTS[zone].indexOf(start)].stage.instrument.id;
  if (!samples.has(id)) samples.set(id, lesson);
}
window.probe = {
  batches: () => [...new Set(lessons.map(batchOf))].sort((a, b) => a - b),
  medal(id, count) {
    const total = pageGroups(id).flat().length;
    const area = { id, box: [40, 40, 140, 140], top: 0, sy: 1 };
    flushSync(() => root.render(createElement(SquareMedal, { area, count, total, earned: count === total })));
    const mark = document.querySelector('.bk-square-medal');
    if (!mark) return null;
    const ring = mark.querySelector('circle[stroke-dasharray]');
    const dash = parseFloat(getComputedStyle(ring).strokeDasharray);
    return { earned: mark.dataset.earned === 'true', fraction: dash / ring.pathLength.baseVal };
  },
  original([zone, index, single]) {
    const script = guides[zone], start = PAGE_STARTS[zone][index];
    this.turns = [];
    const view = createElement(PageGuide, {
      zone, start, script, voice, onReview: noop, onProgress: noop, onClose: noop,
      onNext: single ? undefined : at => this.turns.push(at),
    });
    flushSync(() => root.render(createElement(BookResources, { key: ++key, preview: preview(zone) }, view)));
    const { stage, kind } = script.entries[index];
    const actions = kind === 'page' ? stage.beats.filter(frame => 'direction' in frame).map(({ step }) =>
      '.bk-page-guide[data-step="' + step + '"] .bk-page-action')
      : stage.motions.filter(m => !m.lit).map(({ step, row }) =>
        '.bk-grid-guide[data-step="' + step + '"][data-row="' + row + '"]');
    return { actions, next: single ? undefined : nextGuideStart(zone, start) };
  },
  async inspect(batch) {
    const selected = sample ? [...samples.values()] : lessons.filter(row => batchOf(row) === batch);
    const errors = [];
    let slides = 0, taps = 0;
    // 逐起点按从课本直接点入来测。完整旧板书只在下方连续跟学、回看与转屏时挂载，
    // 避免为了核对每个落点都重开前面所有问的教具。
    for (const lesson of selected) await render({ ...lesson, past: [] }, ({ id, frame, action, at }) => {
      const slide = !!frame.action.to;
      if (slide) slides++; else taps++;
      for (const t of slide ? [0, .25, .5, .75, 1] : [0]) {
        const { x, y } = at(t), hit = document.elementFromPoint(x, y);
        if (!action.contains(hit) || (slide && (!hit.closest('.bk-roll-origin') || getComputedStyle(hit).touchAction !== 'none'))) {
          errors.push(id + ' 在 ' + t + ' 处没有接住手势');
          break;
        }
      }
      // 每次都从路线中间实际命中的元素按下。合成事件不能捕获指针，后续事件直接发给捕获者。
      if (errors.length) return action.click();
      const down = at(.5), end = at(1);
      const send = (target, type, p) => target.dispatchEvent(new PointerEvent(type, {
        bubbles: true, isPrimary: true, pointerType: 'touch', pointerId: 1, clientX: p.x, clientY: p.y,
      }));
      send(document.elementFromPoint(down.x, down.y), 'pointerdown', down);
      if (slide) send(action, 'pointermove', end);
      send(action, 'pointerup', end);
    });
    return { zones: new Set(selected.map(l => l.zone)).size, starts: selected.length, slides, taps, errors };
  },
  show([zone, start, step]) {
    // 定位指定步骤时，前面的动作通过组件已有的键盘入口完成。
    return render(lessons.find(l => l.zone === zone && l.start === start), ({ id, frame, at, action }) => {
      for (const old of document.querySelectorAll('.bk-roll-past'))
        if (old.querySelector('.bk-roll-origin, .bk-touch-cue') || getComputedStyle(old).touchAction !== 'pan-y')
          throw Error(id + ' 旧板书抢手势');
      return frame.step === step ? { from: at(.5), to: at(1) } : action.click();
    });
  },
};
