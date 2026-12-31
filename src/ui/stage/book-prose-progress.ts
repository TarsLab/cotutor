/**
 * 语文跟学在这一课里的进度：讲到哪一步、写的字、连的线、勋章和印，存在家庭服务里。
 * 孩子的改动先画在眼前，再逐条报上去。没报成的留着，交卷前补报一次，补不上就不交，免得老师看到旧笔迹。
 */
import { useEffect, useMemo, useReducer } from 'react';
import type { ProseProgress, ProseVerdict } from '../../schema/index.ts';
import type { GradeResult } from './book-square-grade.ts';
import type { GridSession } from './protocol.ts';

export type ProseChange = { step: string } | { cell: string; strokes: [number, number][][] } | { links: [string, string][] } | { told: true };
const blank: ProseProgress = { cells: {}, links: [], passed: [], done: false };

function store(query: string, refresh: () => void) {
  const progress: Record<string, ProseProgress> = {};
  const unsent = new Map<string, { key: string; change: ProseChange }>();
  let sending: Promise<void> = Promise.resolve();
  const url = (key: string) => {
    const dot = key.indexOf('.');
    return '/api/kid/textbook/prose?' + query + '&' + new URLSearchParams({ page: key.slice(0, dot), zone: key.slice(dot + 1) });
  };
  const waiting = (key: string) => [...unsent.values()].some(u => u.key === key);
  const flush = () => sending = sending.then(async () => {
    for (const [slot, item] of [...unsent]) {
      if (unsent.get(slot) !== item) continue;
      const res = await fetch(url(item.key), { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.change), keepalive: 'step' in item.change || 'told' in item.change, signal: AbortSignal.timeout(8000) }).catch(() => undefined);
      // 只有读到家庭服务的回执才允许交卷，避免对版本已变的旧答案核对。
      if (!res?.ok) continue;
      const saved = await res.json() as ProseProgress;
      if (unsent.get(slot) === item) unsent.delete(slot);
      if (!waiting(item.key)) { progress[item.key] = saved; refresh(); }
    }
  }).catch(() => {});
  const load = async () => {
    if (!query) return;
    const res = await fetch('/api/kid/textbook/prose?' + query, { cache: 'no-store' }).catch(() => undefined);
    if (!res?.ok) return;
    const all = await res.json() as Record<string, ProseProgress>;
    for (const [key, p] of Object.entries(all)) if (!waiting(key)) progress[key] = p;
    refresh();
  };
  return {
    of: (key: string) => progress[key] ?? blank,
    load,
    save(key: string, change: ProseChange) {
      const old = progress[key] ?? blank;
      if ('step' in change) progress[key] = { ...old, step: change.step || undefined };
      else if ('cell' in change) progress[key] = { ...old, done: false, passed: old.passed.filter(p => p !== change.cell),
        saved: old.saved?.filter(p => p !== change.cell), cells: { ...old.cells, [change.cell]: change.strokes } };
      else if ('links' in change) progress[key] = { ...old, done: false, links: change.links,
        passed: old.passed.filter(p => change.links.some(([a, b]) => a === p && old.links.some(([c, d]) => c === a && d === b))) };
      unsent.set(key + '/' + ('cell' in change ? change.cell : 'links' in change ? '#links' : '#step'), { key, change });
      refresh();
      return flush().then(() => !waiting(key));
    },
    async submit(key: string, local: boolean): Promise<GradeResult> {
      const none: GradeResult = { passed: [], medal: false, verdict: 'unavailable' };
      await flush();
      if (waiting(key)) return none;
      const res = await fetch(url(key) + (local ? '&local=1' : ''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(35000) }).catch(() => undefined);
      if (!res?.ok) return none;
      const { progress: now, verdict, feedback } = await res.json() as { progress: ProseProgress; verdict: ProseVerdict; feedback?: GradeResult['feedback'] };
      if (!waiting(key)) progress[key] = now;
      refresh();
      return { passed: now.passed, medal: now.done, verdict, feedback };
    },
  };
}
export type ProseStore = ReturnType<typeof store> & Pick<GridSession, 'oral' | 'vision'>;

/** query 是这一课的定位，换课、换讲稿版本就重取 */
export function useProseStore(session: GridSession | undefined, base: string | undefined, revision: string | undefined, on: boolean, generation?: string) {
  const query = on && session && base && revision ? new URLSearchParams({ tutor: session.tutor, date: session.date, thread: session.thread, base, revision,
    ...(generation ? { generation } : {}) }).toString() : '';
  const [, refresh] = useReducer(n => n + 1, 0);
  const s = useMemo(() => store(query, refresh), [query]);
  useEffect(() => { void s.load(); }, [s]);
  // 设备权限变化不重建本页队列，仍等原来的笔迹写完。
  const state = useMemo(() => ({ ...s, oral: session?.oral, vision: session?.vision }), [s, session?.oral, session?.vision]);
  return { store: state, query };
}
