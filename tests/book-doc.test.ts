/**
 * 课页退回首页时 iframe 不一定卸载 React，PDF 也可能还在分段下载。
 * 用可控的 PDF.js 加载任务区分加载中、已完成和失败，检查释放时机和同册重开。
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { openDoc } from '../src/ui/stage/book-material.ts';

const tasks: { finish(): void; fail(): void; closed: number }[] = [];
const ready = () => new Promise<void>(resolve => setImmediate(resolve));
const hide = (persisted: boolean) => window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted }));
Object.assign(globalThis, {
  window: new EventTarget(),
  pdfTestTask() {
    let finish!: () => void, fail!: () => void;
    const promise = new Promise<void>((ok, no) => { finish = ok; fail = () => no(Error('本次取书失败')); });
    const task = { finish, fail, closed: 0, promise, async destroy() { ++this.closed; } };
    tasks.push(task);
    return task;
  },
});
const hooks = registerHooks({
  resolve(path, ctx, next) {
    if (path !== '/stage/pdf/pdf.min.mjs') return next(path, ctx);
    return { shortCircuit: true, url: 'data:text/javascript,export const GlobalWorkerOptions={}, getDocument=globalThis.pdfTestTask' };
  },
});
try {
  // 库还没有装完就离页，不再开启下载。
  const early = openDoc('/first');
  hide(false);
  const stopped = assert.rejects(early, { name: 'AbortError' });
  await ready();
  assert.equal(tasks.length, 0);
  await stopped;

  const a = openDoc('/a'), b = openDoc('/b');
  await ready();
  tasks[0]!.finish();
  await a;
  hide(true);
  assert.equal(openDoc('/a'), a);
  assert.equal(openDoc('/b'), b);
  assert.deepEqual(tasks.map(t => t.closed), [0, 0]);
  hide(false);
  assert.deepEqual(tasks.map(t => t.closed), [1, 1]);

  // 旧任务迟到的失败不应丢掉刚重开的文档。新任务自身失败时，应能重试。
  const reopened = openDoc('/b');
  tasks[1]!.fail();
  await assert.rejects(b);
  assert.equal(openDoc('/b'), reopened);
  tasks[2]!.fail();
  await assert.rejects(reopened);
  assert.equal(tasks[2]!.closed, 1);
  const retry = openDoc('/b');
  await ready();
  tasks[3]!.finish();
  await retry;
  hide(false);
  hide(false);
  assert.deepEqual(tasks.map(t => t.closed), [1, 1, 1, 1]);
} finally {
  hooks.deregister();
}
