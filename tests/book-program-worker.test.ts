/**
 * 在实际 QuickJS Worker 入口模拟平板慢帧。用可控时钟触发中断检查，
 * 避免耗时断言随测试机负载变化，也确保其他程序没有跟着放宽执行预算。
 */
import assert from 'node:assert/strict';

let reply: string | undefined;
interface WorkerScope {
  onmessage?(message: { data: { program?: number; source?: string; input: object } }): Promise<void>;
  postMessage(data: string): void;
}
const worker: WorkerScope = {
  postMessage(data: string) { reply = data; },
};
Object.assign(globalThis, { self: worker });
await import('../src/ui/stage/book-program-worker.ts');

// 有限循环触发解释器的中断回调。启动后第一遍检查起，时钟停在指定的经过时间。
const source = '() => { let n = 0; for (let i = 0; i < 30000; i++) n++; return n; }';
async function run(input: object, elapsed: number) {
  let reads = 0;
  reply = undefined;
  Object.defineProperty(performance, 'now', { configurable: true, value: () => reads++ ? elapsed : 0 });
  try {
    assert.ok(worker.onmessage);
    await worker.onmessage({ data: { source, input } });
    assert.ok(reads > 1, '应至少经过一次中断检查');
    return reply;
  } finally { Reflect.deleteProperty(performance, 'now'); }
}

for (const mode of ['guide', 'paper']) {
  assert.equal(await run({ api: 2, mode }, 220), '30000', mode + ' 能完成 iPad 拨钟的一帧');
  assert.equal(await run({ api: 2, mode }, 350), '', mode + ' 超时仍中断');
}
assert.equal(await run({ api: 3 }, 200), '', '正式答卷仍用独立预算');
assert.equal(await run({}, 100), '', '独立探究仍用独立预算');


// 复用的只有源字符串，每次求值仍有自己的全局对象、输入和种子。独占任务不能覆盖答卷编号。
const program = 's => [s.seed, globalThis.n = (globalThis.n || 0) + 1, typeof programs]';
async function step(seed: number, program?: number, source?: string) {
  reply = undefined;
  await worker.onmessage!({ data: { program, source, input: { api: 3, seed } } });
  return reply;
}
assert.equal(await step(1, 0), '', '不能执行尚未收到的源码');
assert.equal(await step(2, 0, program), '[2,1,"undefined"]');
assert.equal(await step(3, 1, 's => s.seed'), '3');
assert.equal(await step(4, undefined, '() => 9'), '9');
assert.equal(await step(5, 0), '[5,1,"undefined"]');
assert.equal(await step(6, 1), '6');
assert.equal(await step(7, 0, '() => 42'), '42');
assert.equal(await step(8, 0), '42');
for (const i of [-1, 0.5, 4]) assert.equal(await step(9, i, program), '');
