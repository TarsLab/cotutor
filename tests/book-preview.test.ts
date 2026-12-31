/** 首页收到课本页码后只暂存最后一页。用手动时钟跑真实的孩子页预览队列，覆盖换课、后台与写入失败。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { KID_PAGE } from '../src/ui/kid/kid-page.ts';

const from = KID_PAGE.indexOf('  const PV =');
const end = KID_PAGE.indexOf('  /** 舞台包说话', from);
assert.ok(from > 0 && end > from);
const writes: { path: string; body: { thread: string; page?: string; pdfPage?: number; image?: string } }[] = [];
let fail = false;
const api = async (method: string, path: string, body: typeof writes[number]['body'], options?: { keepalive: boolean }) => {
  assert.equal(method, 'PUT');
  assert.equal(!!options?.keepalive, !!body.pdfPage);
  writes.push({ path, body });
  if (fail) throw Error('模拟保存失败');
};
const fixture = new Function('api', `
  const S = { stage: {}, tutor: { name: '数学' }, thread:'第一课', door:'第一课', date:'2026-12-31' };
  const BP = { base:'textbook' }, LV = { on:false }, LS = { on:true, l:{ at:'目录' } }, ready = [];
  const lsShow = () => { if (!LS.opening) ready.push(LS.l.at); };
  const pickHide = () => {}, lessonStep = (_, ev) => ({ at:ev.act.page.id });
  const lessonUrl = (tutor,date,thread) => '/lesson/' + tutor + '/' + date + '/' + thread;
  const REEL = false, PREVIEW = false, CONV = '/test/';
  const listeners = {}, timers = new Map();
  const window = { addEventListener: (kind, fn) => listeners[kind] = fn };
  const document = { ...window, hidden: true };
  const setTimeout = (fn, ms) => {
    if (ms === 250) return queueMicrotask(fn); // 首次重试
    const key = Symbol(); timers.set(key,fn); return key;
  };
  const clearTimeout = id => timers.delete(id);
  ${KID_PAGE.slice(from, end)}
  ${KID_PAGE.slice(KID_PAGE.indexOf('  const bpLeave ='), KID_PAGE.indexOf('  const bpPick ='))}
  ${KID_PAGE.slice(KID_PAGE.indexOf('  let bookBoardQueue ='), KID_PAGE.indexOf('  const liveDispatch ='))}
  ${KID_PAGE.slice(KID_PAGE.indexOf('  const bpGo ='), KID_PAGE.indexOf("  $('#st-prev').innerHTML"))}
  const open = title => bpGo({ title, page:{ id:title } });
  return { S, listeners, got: previewGot, flush: previewFlush, open, ready, leave:bpLeave,
    stroke: () => { lvSend({ t:'board', body:{ k:'stroke', thread:S.thread } }); return bookBoardQueue; },
    saved: () => Promise.all([PV.books, PV.photos, bookBoardQueue]),
    tick: () => { for (const fn of [...timers.values()]) fn(); } };
`);
const f = fixture(api);
const book = (n: number) => f.got({ page:'乘法', pdfPage:n });
const pages = () => writes.map(w => w.body.pdfPage);
book(75); await f.saved();
assert.deepEqual(pages(), [75], '首张直接保存');
book(76); book(75); f.tick(); await f.saved();
assert.deepEqual(pages(), [75], '短时开收回原处不改首页预览');
book(76); book(78); book(78);
await f.saved();
assert.equal(writes.length, 1);
f.tick(); await f.saved();
assert.deepEqual(pages(), [75, 78], '只落停稳的一张');
book(79); f.listeners.visibilitychange(); f.tick(); await f.saved();
assert.deepEqual(pages(), [75, 78, 79], '切后台立即提交且不会补写两次');
book(80);
f.S.tutor = { name:'语文' };
f.S.thread = '第二课';
f.got({ page:'荷花', pdfPage:4 });
await f.saved();
assert.deepEqual(writes.slice(-2), [
  { path:'/test/数学/preview', body:{ thread:'第一课', page:'乘法', pdfPage:80 } },
  { path:'/test/语文/preview', body:{ thread:'第二课', page:'荷花', pdfPage:4 } },
], '已排队的页码跟着原话题');
fail = true;
f.got({ page:'荷花', pdfPage:5 }); f.listeners.pagehide(); await f.saved();
fail = false;
f.got({ page:'荷花', pdfPage:5 }); f.tick(); await f.saved();
assert.deepEqual(pages().slice(-2), [5, 5], '失败后还能重试同页');
f.got({ page:'荷花', pdfPage:6 }); f.flush(); f.tick(); await f.saved();
assert.deepEqual(pages().slice(-2), [5, 6], '退课只补写最后一页');
f.got({ page:'照片', image:'jpeg' }); await f.saved();
assert.deepEqual(writes.at(-1)?.body, { thread:'第二课', image:'jpeg' }, '图片预览保持即时保存');

// 服务端只接受当前课的页码，且只进门的话题会在离课时删除。手动放行回执，不用真实时钟。
const order: string[] = [];
let resume!: () => void, onStart!: () => void;
const hold = new Promise<void>(resolve => { resume = resolve; });
const started = new Promise<void>(resolve => { onStart = resolve; });
let current = '目录';
const slow = fixture(async (method: string, path: string, body: { title?: string; base?: string; page?: string; pdfPage?: number }) => {
  if (method === 'GET') { order.push('回读' + current); return { lesson:{ at:current } }; }
  if (body.title) {
    if (body.base !== current) { order.push('起点已过期'); throw Object.assign(Error(), { status:409 }); }
    if (body.title === '村居') { onStart(); await hold; }
    if (body.title === '未打开' || body.title === current) return { saved:false };
    current = body.title;
    order.push('翻到' + current);
    if (current === '咏柳') throw Error('翻课已落盘，回执丢失');
    return { saved:true };
  }
  if (path.includes('/leave?')) { order.push('离课'); current = ''; return; }
  order.push(body.page === current ? current + body.pdfPage : '错页');
});
const peek = (page: string, pdfPage: number) => slow.got({ page, pdfPage });
peek('目录', 3); peek('目录', 4);
slow.open('村居'); slow.open('村居'); peek('村居', 7);
await started;
assert.deepEqual(order, ['目录3', '目录4'], '旧课先补交，新课书签等翻课回执');
slow.open('语文园地一'); peek('语文园地一', 16);
resume(); await slow.saved();
assert.deepEqual(order, ['目录3', '目录4', '翻到村居', '村居7', '翻到语文园地一', '语文园地一16']);
assert.deepEqual(slow.ready, ['语文园地一'], '中间课迟到的回执不能提前开启新课答卷');
slow.open('村居'); slow.open('语文园地一'); peek('语文园地一', 16);
await slow.saved();
assert.deepEqual(order.slice(-3), ['翻到村居', '翻到语文园地一', '语文园地一16'], '快速翻回同课也重新交书签');
slow.open('未打开'); peek('未打开', 6);
await slow.saved();
assert.deepEqual(order.slice(-2), ['语文园地一16', '回读语文园地一'], '翻课被拒绝时不交错页书签');
assert.equal(slow.ready.at(-1), '语文园地一');
slow.open('咏柳'); peek('咏柳', 8);
await slow.saved();
assert.deepEqual(order.slice(-4), ['翻到咏柳', '起点已过期', '回读咏柳', '咏柳8']);
assert.equal(slow.ready.at(-1), '咏柳', '回执丢失时按家庭服务的当前课恢复答卷');
slow.open('找春天'); peek('找春天', 9); peek('找春天', 10); slow.leave();
await slow.saved();
assert.deepEqual(order.slice(-4), ['翻到找春天', '找春天9', '找春天10', '离课']);

// 卡住的预览不能拖住当前课的落笔，超时后也要继续翻课。
const actions: string[] = [];
const stalled = fixture(async (method: string, _path: string, body: { k: string }, options: { signal: AbortSignal }) => {
  if (method === 'PUT') {
    actions.push('预览');
    return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
      actions.push('超时');
      reject(Error('模拟超时'));
    }));
  }
  actions.push(body.k);
  return { saved:true };
});
stalled.got({ page:'村居', pdfPage:7 });
await stalled.stroke();
assert.deepEqual(actions, ['预览', 'stroke']);
stalled.open('找春天');
stalled.tick();
await stalled.saved();
assert.deepEqual(actions, ['预览', 'stroke', '超时', 'open']);
console.log('首页书签停稳、复位、后台、连续换课、离课与失败重试通过');
