/**
 * 舞台和制稿预览只在打开逐问教具时取源码。窗口共用已经核验的字节，
 * 每个新位置和用途仍须各自取得许可。脚本标识只是已知摘要的提示，不能作为授权。
 */
import { sharedTool, TOOL_START_LIMIT } from '../../schema/book-teaching-tool.ts';

// 制稿审稿页只使用内存快照，构建时去掉家庭取件和故障上报。
declare const __BOOK_PREVIEW_ONLY__: boolean;


export function reportInvalidTool(ticket: string) {
  if ((typeof __BOOK_PREVIEW_ONLY__ === 'undefined' || !__BOOK_PREVIEW_ONLY__)) void fetch('/api/kid/textbook/program-failure', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket }),
  }).catch(() => undefined);
}

export type ToolRequest = { id: string; slot: string; mode: 'guide' | 'paper' | 'answer'; start: number };
type Grant = { start: number; programTicket?: string };
export type ToolFile = { bytes: number; sha256: string; source?: string; programTicket?: string; grants?: Grant[] };
export type ToolPreview = (request: ToolRequest & { known?: string; signal: AbortSignal }) => Promise<ToolFile>;
export type ToolScope = { query?: string; preview?: ToolPreview };

const files = new Map<string, { source: string; bytes: number }>();
const latest = new Map<string, string>();
const loading = new Map<string, Promise<unknown>>();

async function request(scope: ToolScope, item: ToolRequest, signal: AbortSignal, starts: number[]) {
  const digest = latest.get(item.id);
  const known = digest && files.has(digest) ? digest : undefined;
  // 即使其他题在等待期间挤掉了缓存，这次授权请求仍可对照请求时持有的字节。
  const saved = known && files.get(known);
  let file: ToolFile;
  if ((typeof __BOOK_PREVIEW_ONLY__ === 'undefined' || !__BOOK_PREVIEW_ONLY__) && scope.query) {
    const q = new URLSearchParams(scope.query);
    if (starts.length > 1) q.set('starts', starts.join(','));
    else q.set('start', String(item.start));
    q.set('slot', item.slot); q.set('mode', item.mode);
    if (known) q.set('known', known);
    const res = await fetch('/api/kid/textbook/tool?' + q, { signal, cache: 'no-store' });
    if (!res.ok) throw Error('教具未就绪');
    file = await res.json();
  } else if (scope.preview) file = await scope.preview({ ...item, signal, known });
  else throw Error('缺少教具入口');

  const { sha256, bytes, source, grants } = file;
  if (starts.length > 1) {
    if (!Array.isArray(grants) || grants.length !== starts.length || starts.some((n, i) => grants[i]?.start !== n))
      throw Error('教具许可与小问不符');
    const tickets = grants.flatMap(g => g.programTicket === undefined ? [] : [g.programTicket]);
    if (tickets.some(t => !t || typeof t !== 'string') || new Set(tickets).size !== tickets.length)
      throw Error('教具故障票据无效或重复');
  }
  const ticket = (start: number) => starts.length > 1
    ? grants?.find(g => g.start === start)?.programTicket : scope.query ? file.programTicket : undefined;
  if (!/^[a-f0-9]{64}$/.test(sha256) || !Number.isInteger(bytes) || bytes < 1 || bytes > 131072)
    throw Error('教具信息不符');
  if (source === undefined) {
    if (!saved || sha256 !== known || saved.bytes !== bytes) throw Error('教具摘要不符');
    return { source: saved.source, ticket };
  }
  if (typeof source !== 'string' || source.length > bytes) throw Error('教具长度不符');
  const data = new TextEncoder().encode(source);
  if (data.length !== bytes) throw Error('教具长度不符');
  const actual = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  if (Array.from(actual, v => v.toString(16).padStart(2, '0')).join('') !== sha256) throw Error('教具摘要不符');
  if (!signal.aborted) {
    files.set(sha256, { source, bytes });
    latest.set(item.id, sha256);
    if (files.size > 64) files.delete(files.keys().next().value!);
    if (latest.size > 128) latest.delete(latest.keys().next().value!);
  }
  return { source, ticket };
}

async function serial(scope: ToolScope, item: ToolRequest, signal: AbortSignal, starts: number[]) {
  // 同题多问可并行打开不同教具。同一 ID 先等首个请求取得摘要，再各自带 known 复核。
  while (loading.has(item.id)) await loading.get(item.id)?.catch(() => {});
  if (signal.aborted) throw Error('教具已收起');
  const task = request(scope, item, signal, starts);
  loading.set(item.id, task);
  try { return await task; } finally { loading.delete(item.id); }
}

type Caller = { item: ToolRequest; signal: AbortSignal };
type Batch = { calls: Caller[]; result: ReturnType<typeof serial> };
const openings = new WeakMap<ToolScope, Map<string, Batch>>();

async function together(scope: ToolScope, calls: Caller[]) {
  const live = calls.filter(c => !c.signal.aborted);
  if (!live.length) throw Error('教具已收起');
  const { item, signal } = live[0];
  const starts = live.map(c => c.item.start);
  const signals = new Set(live.map(c => c.signal));
  if (signals.size === 1) return serial(scope, item, signal, starts);
  // 收起一行不应取消仍在等许可的其他行。整卷关闭时才中止共同的请求。
  const controller = new AbortController();
  const cancel = () => { if (live.every(c => c.signal.aborted)) controller.abort(); };
  for (const s of signals) s.addEventListener('abort', cancel);
  try { return await serial(scope, item, controller.signal, starts); }
  finally { for (const s of signals) s.removeEventListener('abort', cancel); }
}

async function schedule(scope: ToolScope, item: ToolRequest, signal: AbortSignal) {
  if (!scope.query || !sharedTool(item.mode, item.slot)) return serial(scope, item, signal, [item.start]);
  const key = JSON.stringify([item.id, item.mode, item.slot]);
  let waiting = openings.get(scope);
  if (!waiting) openings.set(scope, waiting = new Map());
  let batch = waiting.get(key);
  if (!batch || batch.calls.length >= TOOL_START_LIMIT || batch.calls.some(c => c.item.start === item.start)) {
    // 只合并同次挂载中已经请求的入口，不推测后续小问，也不复用上次开卷的许可。
    const calls: Caller[] = [];
    const result = Promise.resolve().then(() => {
      if (waiting.get(key)?.calls === calls) waiting.delete(key);
      return together(scope, calls);
    });
    batch = { calls, result };
    waiting.set(key, batch);
  }
  batch.calls.push({ item, signal });
  return batch.result;
}

export async function loadTool(scope: ToolScope, item: ToolRequest, signal: AbortSignal) {
  const { source, ticket } = await schedule(scope, item, signal);
  if (signal.aborted) throw Error('教具已收起');
  return { source, ticket: ticket(item.start) };
}
