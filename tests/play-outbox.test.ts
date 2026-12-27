/**
 * 孩子端录像的待发队列(src/ui/kid/play-outbox.ts):上次没送完的批次，开页时从设备读回来重发。
 * 库是手搭的，只实现队列用到的几样。回调抛错就中止事务，和浏览器一样。
 */
import { isDeepStrictEqual } from 'node:util';
import { check, done } from './_check.ts';
import { playOutbox } from '../src/ui/kid/play-outbox.ts';

interface Row { batch: string; tutor: string; date: string; thread: string; records: unknown[] }
const row = (batch: string): Row => ({ batch, tutor: '语文', date: '2026-10-13', thread: 't1', records: [{ k: 'visible', on: true }] });

/** 值为 undefined 的是空壳:编号还在，内容没了。 */
function fakeDb(rows: Map<string, Row | undefined>) {
  const transaction = () => {
    const tx: Record<string, (() => void) | null> = { oncomplete: null, onabort: null, onerror: null };
    let open = true, waiting = 0;
    const settle = () => { if (open && !waiting) { open = false; tx.oncomplete?.(); } };
    const later = (fn: () => void) => {
      waiting++;
      setTimeout(() => {
        waiting--;
        if (!open) return;
        try { fn(); } catch { open = false; tx.onabort?.(); return; }
        settle();
      });
    };
    const objectStore = () => ({
      put: (b: Row) => later(() => { rows.set(b.batch, b); }),
      delete: (key: string) => later(() => { rows.delete(key); }),
      openCursor: () => {
        const req: { result: unknown; onsuccess: (() => void) | null } = { result: null, onsuccess: null };
        const keys = [...rows.keys()].sort();
        const step = (i: number) => later(() => {
          const key = keys[i];
          req.result = key === undefined ? null : { key, primaryKey: key, value: rows.get(key), continue: () => step(i + 1) };
          req.onsuccess?.();
        });
        step(0);
        return req;
      },
    });
    return Object.assign(tx, { objectStore });
  };
  return { open: () => {
    const req: { result: unknown; onsuccess: (() => void) | null } = { result: { transaction }, onsuccess: null };
    setTimeout(() => req.onsuccess?.());
    return req;
  } };
}

const same = (name: string, got: unknown, want: unknown) => check(name, isDeepStrictEqual(got, want), JSON.stringify(got));

async function reopen(rows: Map<string, Row | undefined>) {
  const sent: string[] = [];
  Object.assign(globalThis, {
    indexedDB: fakeDb(rows),
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: async (_url: string, init: { body: string }) => {
      const b = JSON.parse(init.body) as Row;
      sent.push(b.batch);
      return { ok: true, status: 200, json: async () => ({ batch: b.batch, kept: b.records.length }) };
    },
  });
  playOutbox().flush(false);
  await new Promise(r => setTimeout(r, 200));
  return sent;
}

{
  const rows = new Map<string, Row | undefined>([['a-1', row('a-1')], ['a-2', row('a-2')]]);
  same('上次没送完的批次都重发，确认后删掉', { sent: await reopen(rows), left: [...rows.keys()] }, { sent: ['a-1', 'a-2'], left: [] });
}
{
  const rows = new Map<string, Row | undefined>([['a-1', row('a-1')], ['a-2', undefined], ['a-3', row('a-3')]]);
  same('夹着空壳时后面的批次照样送出，空壳一并清掉', { sent: await reopen(rows), left: [...rows.keys()] }, { sent: ['a-1', 'a-3'], left: [] });
}

done();
