/** 同一份答卷和教具在回环地址与局域网 HTTP 下都要校验。用服务端真实索引和含中文的合成脚本检查字节、旧代与取消。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { activities } from './_book-current.ts';
import { kidOutline, paperDetail } from '../src/runtime/journal/book-kid-summary.ts';
import type { BookActivities } from '../src/schema/book-activity.ts';
import { bookDigest } from '../src/ui/stage/book-digest.ts';
import { paperLoader } from '../src/ui/stage/book-paper-load.ts';
import { loadTool } from '../src/ui/stage/book-tool-source.ts';

const originalFetch = globalThis.fetch;
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
const id = '76-1.2', plan = activities[id];
const outline = (): BookActivities => JSON.parse(JSON.stringify({ [id]: kidOutline(plan) }));

async function paper() {
  const detail = JSON.stringify(paperDetail(plan)), plans = outline();
  let body = detail.slice(0, -1);
  globalThis.fetch = async () => new Response(body);
  const load = paperLoader('本册', '本代', plans, () => true);
  await assert.rejects(load(id, false), SyntaxError);
  body = JSON.stringify(paperDetail(activities['76-1.3']));
  await assert.rejects(load(id, false), /答卷摘要不符/);
  assert.equal(plans[id].paper, undefined);
  body = detail;
  await load(id, false);
  assert.deepEqual(plans[id].paper, plan.paper);
  const old = outline();
  await paperLoader('本册', '旧代', old, () => false)(id, false);
  assert.equal(old[id].paper, undefined);
}

async function tool(name: string) {
  const source = '/* 拨一拨 🕒 */', bytes = Buffer.byteLength(source);
  const sha256 = createHash('sha256').update(source).digest('hex');
  const item = { id: name, slot: 'clock', mode: 'guide' as const, start: 0 };
  const scope = { query: 'b=math&generation=a&page=8&id=3-1.1' };
  const controller = new AbortController();
  const ask = (signal = new AbortController().signal) => loadTool(scope, item, signal);
  const known: (string | null)[] = [];
  let body = source.slice(0, -1), cancel = false;
  globalThis.fetch = async url => {
    known.push(new URL(String(url), 'http://family.test').searchParams.get('known'));
    if (cancel) controller.abort();
    return Response.json({ source: body, bytes, sha256 });
  };
  await assert.rejects(ask(), /教具长度不符/);
  body = source.replace('一', '二');
  await assert.rejects(ask(), /教具摘要不符/);
  body = source;
  cancel = true;
  await assert.rejects(ask(controller.signal), /教具已收起/);
  cancel = false;
  assert.equal((await ask()).source, source);
  assert.deepEqual(known, [null, null, null, null], '失败或取消不能缓存字节');
  globalThis.fetch = async url => {
    assert.equal(new URL(String(url), 'http://family.test').searchParams.get('known'), sha256);
    return new Response(null, { status: 403 });
  };
  await assert.rejects(ask(), /教具未就绪/, '已有本地字节仍须获得本次许可');
}

try {
  await paper();
  await tool('native');
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: {} });
  await paper();
  await tool('http');
  // 有原生接口而调用失败时保留异常，不能用兼容分支掩盖。
  const subtle = { async digest() { throw Error('原生接口失败'); } };
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { subtle } });
  await assert.rejects(bookDigest(new Uint8Array(1)), /原生接口失败/);
} finally {
  globalThis.fetch = originalFetch;
  Object.defineProperty(globalThis, 'crypto', originalCrypto);
}
