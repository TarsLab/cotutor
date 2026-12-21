/** 语文字词表预加载。用内存文件模拟窗内缓存、点读、慢请求、换组和翻页，核对切片、回收和回退。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { setImmediate } from 'node:timers/promises';
import { TableReading, visibleTableGroups } from '../src/ui/kid/table-reading.ts';

assert.deepEqual(visibleTableGroups([[0, 0, 10, 10], [0, 10, 10, 20], [10, 10, 20, 20], undefined, [5, 15, 15, 25]], [0, 10, 10, 20]), [1, 4]);
assert.deepEqual(visibleTableGroups([[0, 0, 10, 10], undefined, [0, 10, 10, 20], [0, 20, 10, 30], [0, 30, 10, 40]], null), [0, 2, 3]);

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

  const row = 'read?unit=0', next = 'read?unit=1', last = 'read?unit=2';
  const hit = {
    audio: 'firstSECONDthird', times: [[0, 840, 1720]], end: 2550,
    items: [
      { audio: 'first', offset: 0, length: 5, end: 625 },
      { audio: 'second', offset: 5, length: 6, end: 720 },
      { audio: 'pastEnd', offset: 11, length: 25, end: 619 },
    ],
  };
  let release!: () => void;
  const slowMiss = new Promise<null>(resolve => { release = () => resolve(null); });
  const requests: string[] = [];
  const tables = new TableReading(async url => {
    requests.push(url);
    if (url === row + '&cached=1') return hit;
    if (url === last + '&cached=1') return slowMiss;
    if (url.endsWith('&cached=1')) throw Error('缓存未命中');
    return meta(url);
  }, id => id);
  tables.show([row, next, last]);
  await setImmediate();
  tables.show([row, next, last]);
  assert.deepEqual(requests, [row, next, last].map(url => url + '&cached=1'), '打开和重复上报窗都不请求新配音');
  assert.equal(tables.item(next, 0, 1), undefined);
  assert.equal(tables.item(row, 1, 2), undefined, '项数不对时不套用缓存');
  assert.equal(tables.item(row, 3, 3), undefined);
  assert.deepEqual(tables.item(row, 1, 3), { audio: 'second', times: [[0]], end: 720 });
  const src = tables.source(row, 'second')!;
  assert.equal(await resolveObjectURL(src)?.text(), 'SECOND');
  assert.equal(resolveObjectURL(src)?.type, 'audio/mpeg');
  assert.equal(tables.source(row, 'second'), src);
  assert.equal(tables.source(row, 'pastEnd'), undefined, '不让 Blob.slice 静默截短越界的片段');
  assert.deepEqual(await tables.load(row), hit);
  tables.prepare(row, [next, last]);
  release();
  await setImmediate();
  assert.deepEqual(requests.slice(3), [next, last], '连读时，已知未命中和仍在查缓存的组各配一次');
  assert.equal((await tables.load(last))?.audio, last);
  assert.equal(tables.item(last, 0, 1), undefined, '没有校准表仍走单项请求');
  tables.show([next]);
  assert.equal(tables.source(row, 'second'), src, '滚动不打断当前播放');
  tables.prepare(next, []);
  assert.equal(resolveObjectURL(src), undefined);
  assert.equal(tables.source(row, hit.audio), undefined);
  const active = tables.source(next, next)!;
  assert.ok(resolveObjectURL(active));
  tables.clear();
  assert.equal(resolveObjectURL(active), undefined);
} finally {
  reading.clear();
  globalThis.fetch = original;
}
