/** 语文字词表预加载。用内存文件模拟慢请求、换组和翻页，核对复用、回收及下载失败时的回退。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { setImmediate } from 'node:timers/promises';
import { TableReading } from '../src/ui/kid/table-reading.ts';

const meta = (audio: string) => ({ audio, times: [[0]], end: 300 });
const calls: string[] = [], downloads: string[] = [];
let finish!: (m: ReturnType<typeof meta>) => void;
const waiting = new Promise<ReturnType<typeof meta>>(resolve => { finish = resolve; });
let retry = true;
const reading = new TableReading(async url => {
  calls.push(url);
  if (url === 'waiting') return waiting;
  if (url === 'retry' && retry) { retry = false; throw Error('时间表未取到'); }
  return meta(url);
}, id => id);
const original = globalThis.fetch;
let reply!: (r: Response) => void;
let canceled: AbortSignal | undefined;
globalThis.fetch = async (input, options) => {
  const id = String(input);
  downloads.push(id);
  if (id === 'partial') return new Response('half', { status: 206 });
  if (id === 'empty') return new Response('');
  if (id === 'slow') {
    canceled = options?.signal ?? undefined;
    return new Promise<Response>(resolve => { reply = resolve; });
  }
  return new Response(id);
};
try {
  reading.prepare('a', ['b', 'c']);
  await setImmediate();
  const b = reading.source('b', 'b')!;
  assert.equal(await resolveObjectURL(b)?.text(), 'b');
  assert.equal(reading.source('b', 'c'), undefined);
  assert.deepEqual(await reading.load('b'), meta('b'));
  reading.prepare('b', ['c', 'd']);
  await setImmediate();
  assert.equal(reading.source('b', 'b'), b);
  assert.deepEqual(calls, ['b', 'c', 'd']);
  assert.deepEqual(downloads, calls);
  reading.prepare('c', ['d', 'waiting']);
  assert.equal(resolveObjectURL(b), undefined);
  const pending = reading.load('waiting');
  finish(meta('waiting'));
  assert.deepEqual(await pending, meta('waiting'));
  assert.equal(calls.filter(id => id === 'waiting').length, 1);
  assert.ok(!downloads.includes('waiting'), '已经要播放时不再启动后台下载');

  reading.prepare('d', ['partial', 'empty']);
  await setImmediate();
  for (const id of ['partial', 'empty']) {
    assert.deepEqual(await reading.load(id), meta(id));
    assert.equal(reading.source(id, id), undefined);
  }
  reading.prepare('e', ['retry', 'slow']);
  await setImmediate();
  assert.deepEqual(await reading.load('retry'), meta('retry'));
  assert.equal(calls.filter(id => id === 'retry').length, 2);
  reading.clear();
  assert.ok(canceled?.aborted);
  reply(new Response('late'));
  await setImmediate();
  assert.equal(reading.source('slow', 'slow'), undefined);
} finally {
  reading.clear();
  globalThis.fetch = original;
}
