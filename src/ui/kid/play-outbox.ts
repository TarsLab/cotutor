/**
 * 孩子端录像的待发批次。页面只把已形成第一轮的话题交进来。每批先留在设备上，
 * 服务确认落盘才删。前台普通 POST 能发大窗，退后台的小包可同时走 beacon，仍等下次确认。
 * 同一源有多个标签页时按随机访问号和递增序号去重。旧 iPad 存储不可写时仍尝试从内存交付。
 */
import type { PlayRecord } from './reel.ts';

interface PlayBatch {
  batch: string;
  tutor: string;
  date: string;
  thread: string;
  records: PlayRecord[];
  reelId?: string;
  bytes?: number;
}

export function playOutbox() {
  const pending = new Map<string, PlayBatch>();
  const stored = new Set<string>();
  const prefix = 'cotutor-play/';
  const random = Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join('');
  const writer = Date.now().toString(36) + '-' + random;
  let seq = 0, sending = false;
  const db = new Promise<IDBDatabase | null>(resolve => {
    try {
      const req = indexedDB.open('cotutor-play', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('batches', { keyPath: 'batch' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  const store = async (mode: IDBTransactionMode, op: (s: IDBObjectStore) => void) => {
    const conn = await db;
    if (!conn) return false;
    return new Promise<boolean>(resolve => {
      try {
        const tx = conn.transaction('batches', mode);
        tx.oncomplete = () => resolve(true);
        tx.onabort = tx.onerror = () => resolve(false);
        op(tx.objectStore('batches'));
      } catch { resolve(false); }
    });
  };
  const backup = (b: PlayBatch) => {
    if (stored.has(b.batch)) return;
    try { localStorage.setItem(prefix + b.batch, JSON.stringify(b)); stored.add(b.batch); } catch { /* 内存里的继续交 */ }
  };
  const ready = (async () => {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) {
        const b = JSON.parse(localStorage.getItem(key)!) as PlayBatch;
        if (key === prefix + b.batch) { pending.set(b.batch, b); stored.add(b.batch); }
      }
    } catch { /* 浏览器可能禁用存储 */ }
    // WebKit 18 的无痕窗口里，写到一半就重载的批次会在库里留下只有编号的空壳（2026-12-27 实测）。
    // 回调里读它会抛错并中止整个事务，排在后面的批次每次开页都读不出来。跳过空壳，读完再删。
    const hollow: IDBValidKey[] = [];
    await store('readonly', s => { const r = s.openCursor(); r.onsuccess = () => {
      const c = r.result;
      if (!c) return;
      const b = c.value as PlayBatch | undefined;
      if (b) { pending.set(b.batch, b); stored.add(b.batch); } else hollow.push(c.primaryKey);
      c.continue();
    }; });
    if (hollow.length) void store('readwrite', s => { for (const key of hollow) s.delete(key); });
  })();
  const url = (b: PlayBatch) => '/api/kid/conversations/' + encodeURIComponent(b.tutor) + '/play';
  const body = (b: PlayBatch) => JSON.stringify({ batch: b.batch, date: b.date, thread: b.thread, reelId: b.reelId, records: b.records, sentAt: Date.now() });
  const bytes = (s: string) => new Blob([s]).size;
  const drain = async () => {
    await ready;
    if (sending) return;
    sending = true;
    try {
      for (const b of pending.values()) {
        const r = await fetch(url(b), { method: 'POST', headers: { 'content-type': 'application/json' }, body: body(b) });
        const ack = await r.json();
        if (!(r.ok && ack.batch === b.batch && ack.kept === b.records.length) && !(r.status === 410 && ack.error === 'gone')) continue;
        pending.delete(b.batch); stored.delete(b.batch);
        try { localStorage.removeItem(prefix + b.batch); } catch { /* 没有备用存储 */ }
        await store('readwrite', s => { s.delete(b.batch); });
      }
    } catch { /* 断线和确认丢失都用原编号重发 */ }
    finally { sending = false; }
  };
  const queue = (tutor: string, date: string, thread: string, rows: PlayRecord[], reelId?: string | null) => {
    let records: PlayRecord[] = [], size = 0;
    const seal = () => {
      if (!records.length) return;
      const b = { batch: writer + '-' + (++seq).toString(36).padStart(6, '0'), tutor, date, thread, records, bytes: size, ...(reelId ? { reelId } : {}) };
      pending.set(b.batch, b);
      void store('readwrite', s => { s.put(b); }).then(ok => {
        if (!pending.has(b.batch)) return;
        if (ok) stored.add(b.batch); else backup(b);
      });
      records = []; size = 0;
    };
    for (const r of rows) {
      const n = bytes(JSON.stringify(r)) + 1;
      if (size + n > 128_000 || records.length === 400) seal();
      records.push(r); size += n;
    }
    seal();
  };
  const flush = (leaving: boolean) => {
    if (leaving) {
      let room = 48_000;
      for (const b of pending.values()) {
        backup(b); // 页面可能在 IndexedDB 的事务完成前就被系统收走
        if (!room || (b.bytes ?? 0) > room) continue;
        const blob = new Blob([body(b)], { type: 'text/plain;charset=UTF-8' });
        try { if (blob.size <= room && navigator.sendBeacon?.(url(b), blob)) room -= blob.size; } catch { /* 下次用 POST 重送 */ }
      }
      return;
    }
    void drain();
  };
  return { queue, flush };
}
