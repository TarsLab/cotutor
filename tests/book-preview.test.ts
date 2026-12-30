/** 首页收到课本页码后只暂存最后一页。用手动时钟跑真实的孩子页预览队列，覆盖换课、后台与写入失败。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { KID_PAGE } from '../src/ui/kid/kid-page.ts';

const from = KID_PAGE.indexOf('  const PV =');
const end = KID_PAGE.indexOf('  /** 舞台包说话', from);
assert.ok(from > 0 && end > from);
const writes: { path: string; body: { thread: string; page?: string; pdfPage?: number; image?: string } }[] = [];
let fail = false;
const api = async (method: string, path: string, body: typeof writes[number]['body'], options: { keepalive: boolean }) => {
  assert.equal(method, 'PUT');
  assert.equal(options.keepalive, !!body.pdfPage);
  writes.push({ path, body });
  if (fail) throw Error('模拟保存失败');
};
const f = new Function('api', `
  const S = { stage: {}, tutor: { name: '数学' }, thread:'第一课' };
  const REEL = false, PREVIEW = false, CONV = '/test/';
  const listeners = {}, timers = new Map();
  const window = { addEventListener: (kind, fn) => listeners[kind] = fn };
  const document = { ...window, hidden: true };
  const setTimeout = fn => { const key = Symbol(); timers.set(key,fn); return key; };
  const clearTimeout = id => timers.delete(id);
  ${KID_PAGE.slice(from, end)}
  return { S, listeners, got: previewGot, flush: previewFlush, saved: () => PV.saving,
    tick: () => { for (const fn of [...timers.values()]) fn(); } };
`)(api);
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
console.log('首页书签停稳、复位、后台、换话题与失败重试通过');
