/**
 * 在实际 QuickJS Worker 入口模拟平板慢帧。用可控时钟触发中断检查，
 * 避免耗时断言随测试机负载变化，也确保其他程序没有跟着放宽执行预算。
 */
import assert from 'node:assert/strict';

let reply: string | undefined;
interface WorkerScope {
  onmessage?(message: { data: { source: string; input: object } }): Promise<void>;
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
