/**
 * 舞台和制稿预览只在打开逐问教具时取源码。窗口共用已经核验的字节，
 * 每个新位置和用途仍须各自取得许可。脚本标识只是已知摘要的提示，不能作为授权。
 */
export type ToolRequest = { id: string; slot: string; mode: 'guide' | 'paper' | 'answer'; start: number };
export type ToolFile = { bytes: number; sha256: string; source?: string; programTicket?: string };
export type ToolPreview = (request: ToolRequest & { known?: string; signal: AbortSignal }) => Promise<ToolFile>;
export type ToolScope = { query?: string; preview?: ToolPreview };

const files = new Map<string, { source: string; bytes: number }>();
const latest = new Map<string, string>();
const loading = new Map<string, Promise<unknown>>();

async function request(scope: ToolScope, item: ToolRequest, signal: AbortSignal) {
  const digest = latest.get(item.id);
  const known = digest && files.has(digest) ? digest : undefined;
  // 即使其他题在等待期间挤掉了缓存，这次授权请求仍可对照请求时持有的字节。
  const saved = known && files.get(known);
  let file: ToolFile;
  if (scope.query) {
    const q = new URLSearchParams(scope.query);
    q.set('start', String(item.start)); q.set('slot', item.slot); q.set('mode', item.mode);
    if (known) q.set('known', known);
    const res = await fetch('/api/kid/textbook/tool?' + q, { signal, cache: 'no-store' });
    if (!res.ok) throw Error('教具未就绪');
    file = await res.json();
  } else if (scope.preview) file = await scope.preview({ ...item, signal, known });
  else throw Error('缺少教具入口');

  const { sha256, bytes, source } = file;
  if (!/^[a-f0-9]{64}$/.test(sha256) || !Number.isInteger(bytes) || bytes < 1 || bytes > 131072)
    throw Error('教具信息不符');
  if (source === undefined) {
    if (!saved || sha256 !== known || saved.bytes !== bytes) throw Error('教具摘要不符');
    return { source: saved.source, ticket: scope.query ? file.programTicket : undefined };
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
  return { source, ticket: scope.query ? file.programTicket : undefined };
}

export async function loadTool(scope: ToolScope, item: ToolRequest, signal: AbortSignal) {
  // 同题多问可并行打开不同教具。同一 ID 先等首个请求取得摘要，再各自带 known 复核。
  while (loading.has(item.id)) await loading.get(item.id)?.catch(() => {});
  if (signal.aborted) throw Error('教具已收起');
  const task = request(scope, item, signal);
  loading.set(item.id, task);
  try { return await task; } finally { loading.delete(item.id); }
}
