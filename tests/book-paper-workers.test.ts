/**
 * 同一张答卷可同时打开几十个试做和正式小问。假时钟和手动回帧验证共用 Worker 的上限、
 * 各行的独立局面、离开后不回写以及失败时绝不自动重放孩子的交互。
 */
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import type { TeachingToolRef } from '../src/schema/book-teaching-tool.ts';
import { paperSession } from '../src/ui/stage/book-paper-workers.ts';
import { toolRuntime } from '../src/ui/stage/book-tool-runtime.ts';

const workers: FakeWorker[] = [], timers = new Map<number, () => void>();
let serial = 0;
type Message = { source?: string; program: number; input: { api?: number; state?: object; picture?: object; id?: number } };
class FakeWorker {
  url: string;
  log: Message[] = [];
  terminated = false;
  onmessage!: (message: { data: string }) => void;
  constructor(url: string) { this.url = url; workers.push(this); }
  postMessage(message: Message) { assert.ok(!this.terminated); this.log.push(structuredClone(message)); }
  send(data: string) { this.onmessage({ data }); }
  terminate() { this.terminated = true; }
}
Object.assign(globalThis, {
  Worker: FakeWorker, __BOOK_WORKER__: 'runner-only',
  window: Object.assign(new EventTarget(), {
    setTimeout(fn: () => void) { timers.set(++serial, fn); return serial; },
    clearTimeout(id: number) { timers.delete(id); },
  }),
});

const painted = new Set<number>(), failures: boolean[] = [];
const specs = Array.from({ length: 20 }, (_, i): TeachingToolRef => ({
  api: 2, id: 'trial', slot: 'trial', stateVersion: 1, params: { i }, modes: ['guide', 'paper'],
}));
const tools = specs.map((spec, i) => toolRuntime('trial-' + i, spec, 'paper', frame => {
  assert.equal(frame.state.i, i);
  painted.add(i);
}, invalid => failures.push(invalid), { tool: { kind: 'instrument', ref: spec } }));
const ctrl = new AbortController();
const run = paperSession('answer', ctrl.signal, (data, input: { id: number }) => {
  assert.deepEqual(data, input);
  return input;
}, 20);
const results: unknown[] = [];
const done = (value?: object, invalid?: boolean) => results.push(value ?? (invalid ? 'invalid' : 'failed'));
run({ id: 21 }, true, done);
assert.equal(workers.length, 2);
const [one, two] = workers;
assert.equal(one.url, two.url);
assert.equal(timers.size, 2);
// 第一行正在执行，第三行尚未派发。
tools[0]!.close();
tools[2]!.close();
one.send('{}');
assert.deepEqual(failures, []);
for (let i = 1; i < 20; i++) {
  if (i === 2) continue;
  const lane = workers.find(w => w.log.at(-1)?.source === 'trial-' + i)!;
  assert.equal(lane.log.at(-1)!.input.api, 2);
  lane.send(JSON.stringify({ state: { i }, tree: ['button', { onClick: 'go' }, '继续'] }));
  assert.ok(painted.has(i));
}
assert.equal(painted.size, 18);
assert.equal(workers.length, 2);
workers.find(w => w.log.at(-1)?.source === 'answer')!.send('{"id":21}');
assert.deepEqual(results, [{ id: 21 }]);
assert.ok(tools[1]!.act({ type: 'click', target: 'go' }));
assert.deepEqual(one.log.at(-1)?.input.state, { i: 1 });
one.send('');
assert.deepEqual(failures, [false]);
assert.equal(timers.size, 0);
tools.forEach(t => t.close());
assert.ok(!one.terminated);

// 只有初始帧的执行失败可以补一次。超长、非法和不属于本行的帧直接拒收。
run({ id: 22 }, true, done);
one.send('');
assert.equal(timers.size, 1);
one.send('');
for (const data of [' '.repeat(21) + '{"id":22}', '{', '{"id":21}']) {
  run({ id: 22 }, true, done);
  one.send(data);
}
assert.deepEqual(results.splice(1), ['failed', 'invalid', 'invalid', 'invalid']);

// 一个执行器失去响应，另一个照常工作。迟到帧不能顶替新任务，最后离开释放全部资源。
for (const id of [23, 24, 25, 26]) run({ id }, false, done);
timers.values().next().value!();
assert.ok(one.terminated);
assert.equal(workers.length, 3);
assert.equal(workers[2]!.log[0]!.input.id, 25);
one.send('{"id":23}');
two.send('{"id":24}');
assert.deepEqual(results.slice(1), ['failed', { id: 24 }]);
ctrl.abort();
workers[2]!.send('{"id":25}');
assert.equal(results.length, 3);
assert.equal(timers.size, 0);
assert.ok(workers.every(w => w.terminated));
assert.equal(run({ id: 27 }, true, done), false);
const fresh = new AbortController();
paperSession('other', fresh.signal, () => ({}), 10)({}, true, done);
// 只共用内置解释器的地址，不能复用已终止的执行器。离开舞台时撤销，回来后按需重建。
assert.notEqual(workers.at(-1), one);
assert.equal(workers.at(-1)?.url, one.url);
assert.equal(await resolveObjectURL(one.url)?.text(), 'runner-only');
fresh.abort();
assert.ok(workers.every(w => w.terminated));
window.dispatchEvent(new Event('pagehide'));
assert.equal(resolveObjectURL(one.url), undefined);
const back = new AbortController();
paperSession('again', back.signal, () => ({}), 10)({}, true, done);
const last = workers.at(-1)!;
assert.notEqual(last.url, one.url);
assert.equal(await resolveObjectURL(last.url)?.text(), 'runner-only');
back.abort();
window.dispatchEvent(new Event('pagehide'));
assert.equal(resolveObjectURL(last.url), undefined);
assert.equal(timers.size, 0);

// 连续切题复用空闲解释器，终止尚未返回的任务。迟到帧、旧定时器和旧局面均不能进入下一题。
const firstPaper = new AbortController();
const firstRun = paperSession('left', firstPaper.signal, () => ({}), 10);
firstRun({ id: 30 }, true, done);
firstRun({ id: 31 }, true, done);
const [idle, busy] = workers.slice(-2);
idle.send('{}');
firstPaper.abort();
assert.ok(!idle.terminated && busy.terminated);
assert.equal(timers.size, 1);
const count = workers.length;
const secondPaper = new AbortController();
const secondRun = paperSession('right', secondPaper.signal, () => ({ id: 32 }), 10);
assert.equal(timers.size, 0);
secondRun({ id: 32 }, true, done);
assert.equal(workers.length, count);
assert.deepEqual(idle.log.at(-1), { program: 1, source: 'right', input: { id: 32 } });
busy.send('{}');
idle.send('{}');
assert.deepEqual(results.slice(3), [{}, { id: 32 }]);
secondPaper.abort();
timers.values().next().value!();
assert.ok(idle.terminated);
assert.equal(timers.size, 0);
const leave = new AbortController();
paperSession('page', leave.signal, () => ({}), 10)({}, true, done);
const parked = workers.at(-1)!;
parked.send('{}');
leave.abort();
assert.ok(!parked.terminated);
window.dispatchEvent(new Event('pagehide'));
assert.ok(parked.terminated);
assert.equal(timers.size, 0);

// 退课时页面根先卸载仍开着的卷，最后一个空闲 Worker 不能再等八秒。
const unmount = new AbortController();
window.addEventListener('pagehide', () => unmount.abort(), { once: true });
paperSession('open', unmount.signal, () => ({}), 10)({}, true, done);
const active = workers.at(-1)!;
active.send('{}');
assert.ok(!active.terminated);
window.dispatchEvent(new Event('pagehide'));
assert.ok(active.terminated);
assert.equal(timers.size, 0);

// 拖动未完成时连续播放只取最新输入，已恢复的局面和最后的交互结果均须保留。
const seen: unknown[] = [];
const view = toolRuntime('view', { params: {}, view: 'page' }, 'paper', frame => seen.push(frame.state),
  () => assert.fail('合法画面'), { step: 0 }, undefined, { x: 4 });
const lane = workers.find(w => w.log.at(-1)?.source === 'view')!;
assert.deepEqual(lane.log.at(-1)?.input.state, { x: 4 });
lane.send(JSON.stringify({ state: { x: 4 }, tree: ['button', { onClick: 'move' }] }));
assert.ok(view.act({ type: 'click', target: 'move' }));
view.refresh({ step: 1 });
view.refresh({ step: 2 });
lane.send(JSON.stringify({ state: { x: 5 }, tree: ['div', {}] }));
assert.equal(lane.log.length, 3);
assert.deepEqual(lane.log.at(-1)?.input.picture, { step: 2 });
assert.deepEqual(lane.log.at(-1)?.input.state, { x: 5 });
view.close();
lane.send(JSON.stringify({ state: { x: 6 }, tree: ['div', {}] }));
assert.deepEqual(seen, [{ x: 4 }, { x: 5 }]);
assert.equal(timers.size, 0);
window.dispatchEvent(new Event('pagehide'));

// 脚本编号只在一台 Worker 内有效。重开同一题换输入，换版要传新源码，环形覆盖后必须补发。
const activeRows = new AbortController();
const send = (source: string, id: number) => {
  const job = paperSession(source, activeRows.signal, () => ({}), 64);
  job({ id }, true, value => assert.ok(value));
  const current = workers.find(w => !w.terminated && w.log.at(-1)?.input.id === id)!;
  assert.equal(current.log.at(-1)?.input.id, id);
  return current;
};
const left = send('same', 31), right = send('same', 32);
assert.notEqual(left, right);
for (const w of [left, right]) {
  assert.equal(w.log[0].source, 'same');
  w.send('{}');
}
assert.equal(send('same', 33), left);
assert.deepEqual(left.log.at(-1), { program: left.log[0].program, input: { id: 33 } });
left.send('{}');
for (let i = 0; i < 4; i++) {
  assert.equal(send('version-' + i, 34 + i), left);
  assert.equal(left.log.at(-1)?.source, 'version-' + i);
  left.send('{}');
}
assert.equal(send('same', 38).log.at(-1)?.source, 'same');
left.send('{}');
activeRows.abort();
timers.values().next().value!();
assert.ok(left.terminated && right.terminated);
const again = new AbortController();
paperSession('same', again.signal, () => ({}), 64)({}, true, () => {});
assert.equal(workers.at(-1)!.log[0].source, 'same');
again.abort();
window.dispatchEvent(new Event('pagehide'));
