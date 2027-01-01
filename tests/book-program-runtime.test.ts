/**
 * 假 Worker 与假时钟核对试课和家庭播放器共用的逐步输入。
 * 动画停稳、声音和转盘显示另在浏览器用真实 Worker 验证。
 */
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import type { ProgramFrame, ProgramInput } from '../src/schema/book-program.ts';
import { onInvalidFrame, programRuntime } from '../src/ui/stage/book-program-runtime.ts';

const timers = new Map<number, () => void>();
let worker: FakeWorker;
let rejectedUrl = '';
type Message = { program: number; source?: string; input: ProgramInput };
class FakeWorker {
  messages: Message[] = [];
  terminated = 0;
  onmessage!: (message: { data: string }) => void;
  onmessageerror!: () => void;
  url: string;
  constructor(url: string) {
    if (!rejectedUrl) { rejectedUrl = url; throw Error('模拟首次启动失败'); }
    this.url = url;
    worker = this;
  }
  postMessage(message: Message) {
    assert.equal(message.program, 0);
    assert.equal(message.source, this.messages.length ? undefined : bundle.source);
    this.messages.push(structuredClone(message));
  }
  terminate() { this.terminated++; }
}
Object.assign(globalThis, {
  Worker: FakeWorker, __BOOK_WORKER__: '',
  window: Object.assign(new EventTarget(), {
    setTimeout(fn: () => void, ms: number) { timers.set(ms, fn); return ms; },
    clearTimeout(timer: number) { timers.delete(timer); },
  }),
});

const bundle = { source: 'test', clips: [{ id: 'start', text: '开始', mp3: '' }] };
const frame: ProgramFrame = { state: '', message: '试一试', shapes: [], cue: 'start', buttons: [{ id: 'spin', label: '转一次' }] };
const frames: { frame: ProgramFrame; input: ProgramInput }[] = [];
let failures = 0;
const open = () => programRuntime(bundle, (frame, input) => frames.push({ frame, input }), () => failures++);
const answer = (change: Partial<ProgramFrame> = {}) => worker.onmessage({ data: JSON.stringify({ ...frame, ...change }) });
let reports = 0;
onInvalidFrame(bundle, () => reports++);
// 构造失败时立刻释放未用到的地址，下次调用应能重新创建。
assert.throws(open, /模拟首次启动失败/);
assert.ok(rejectedUrl.startsWith('blob:'));
assert.equal(resolveObjectURL(rejectedUrl), undefined);
const runtime = open();
const runner = worker!.url;
assert.notEqual(runner, rejectedUrl);
assert.ok(resolveObjectURL(runner));
assert.equal(runtime.step('open', ''), true);
assert.equal(timers.has(4500), true);
assert.equal(runtime.step('spin', '', .3), false);
answer();
assert.equal(timers.size, 0);
assert.deepEqual(frames, [{ frame, input: worker!.messages[0].input }]);
assert.ok(frames[0].input.random >= 0 && frames[0].input.random < 1);
for (const random of [-.1, 1, Infinity, NaN]) assert.equal(runtime.step('spin', '', random), false);
assert.equal(worker!.messages.length, 1);
assert.equal(timers.size, 0);
for (const [i, random] of [0, .25, .999].entries()) {
  const input = { action: 'spin', state: String(i), random };
  assert.equal(runtime.step(input.action, input.state, random), true);
  assert.equal(timers.has(1200), true);
  assert.deepEqual(worker!.messages.at(-1), { program: 0, input });
  answer({ state: String(i + 1) });
  assert.deepEqual(frames.at(-1), { frame: { ...frame, state: String(i + 1) }, input });
}
assert.equal(timers.size, 0);
runtime.step('reset', '3');
runtime.close();
runtime.close();
assert.equal(timers.size, 0);
assert.equal(worker!.terminated, 1);
assert.equal(runtime.step('open', ''), false);
answer();
worker!.onmessageerror();
assert.equal(frames.length, 4);
assert.equal(failures, 0);
assert.equal(reports, 0, '正常帧、关闭和迟到消息都不报告');
for (const stop of [() => worker.onmessage({ data: '' }), () => worker.onmessageerror(), () => timers.get(4500)!()]) {
  const before: number = failures;
  const local = open();
  local.step('open', '');
  stop();
  assert.equal(failures, before + 1);
  assert.equal(reports, 0, '引擎异常、通信故障或超时只在本机降级');
}

for (const invalid of [() => answer({ cue: 'unknown' }), () => answer({ buttons: [] }), () => timers.get(4500)!()]) {
  const old: number = failures;
  const broken = open();
  broken.step('open', '');
  invalid();
  assert.equal(worker!.terminated, 1);
  assert.equal(timers.size, 0);
  assert.equal(broken.step('open', ''), false);
  worker!.onmessageerror();
  answer();
  assert.equal(failures, old + 1);
  assert.equal(frames.length, 4);
}
assert.equal(reports, 1, '同一份包反复打开只报一次');
onInvalidFrame(bundle, () => reports++);
const reopened = open();
assert.equal(worker!.url, runner);
reopened.step('open', '');
worker!.onmessage({ data: 'null' });
assert.equal(reports, 2, '重新获取后可报告新的非法帧');
window.dispatchEvent(new Event('pagehide'));
assert.equal(resolveObjectURL(runner), undefined);
