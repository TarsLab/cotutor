/**
 * 板的日志的读写(形状在 src/schema/board-log.ts):一个话题一份 jsonl,一件事一行,只追加。
 * 同一个文件的追加排成一条链(孩子一秒点两三下,两次 appendFile 不交错也不丢)。读的时候坏行跳过。
 */
import { appendFile, mkdir, open, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { BoardEventSchema, conversationFiles, type BoardEvent, type Workspace } from '../../schema/index.ts';

const chains = new Map<string, Promise<void>>();

export function boardLogFile(ws: Workspace, tutor: string, date: string, thread: string): string {
  return conversationFiles(ws.dirs.conversations, tutor, date).board(thread);
}

/** 追加一件事;写不下不抛(板的日志丢一行不该挡住孩子) */
export function appendBoard(ws: Workspace, tutor: string, date: string, thread: string, ev: BoardEvent): Promise<void> {
  const file = boardLogFile(ws, tutor, date, thread);
  const next = (chains.get(file) ?? Promise.resolve())
    .then(async () => {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, `${JSON.stringify(ev)}\n`);
    })
    .catch(() => undefined);
  chains.set(file, next);
  void next.finally(() => { if (chains.get(file) === next) chains.delete(file); });
  return next;
}

/** 页上圈住了什么。按轮看时,用相邻的交付事件划界,同一毫秒落的两笔也照日志顺序。 */
export function boardRings(events: readonly BoardEvent[], job?: string): { at: number; label: string }[] {
  const rings: { at: number; label: string }[] = [];
  for (const e of events) {
    if (e.k === 'ink' && e.text) rings.push({ at: Date.parse(e.at), label: e.text });
    if (job && e.k === 'turn') {
      if (e.job === job) return rings;
      rings.length = 0;
    }
  }
  return job ? [] : rings;
}

/** 这个话题板上的事,照先后;没有文件回 [] */
export async function readBoard(ws: Workspace, tutor: string, date: string, thread: string): Promise<BoardEvent[]> {
  const file = boardLogFile(ws, tutor, date, thread);
  await chains.get(file);
  const text = await readFile(file, 'utf8').catch(() => '');
  const out: BoardEvent[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = BoardEventSchema.safeParse(JSON.parse(line));
      if (r.success) out.push(r.data);
    } catch { /* 坏行跳过 */ }
  }
  return out;
}

/** 首页轮询只读日志末尾。碰到截断或坏行时沿用完整读取的容错规则。 */
export async function lastBoardAt(ws: Workspace, tutor: string, date: string, thread: string): Promise<number> {
  const file = boardLogFile(ws, tutor, date, thread);
  await chains.get(file);
  const handle = await open(file, 'r').catch(() => null);
  if (!handle) return 0;
  try {
    const { size } = await handle.stat();
    const tail = Buffer.alloc(Math.min(size, 4096));
    await handle.read(tail, 0, tail.length, size - tail.length);
    const line = tail.toString().trimEnd().split('\n').at(-1);
    if (!line) return 0;
    const e = BoardEventSchema.safeParse(JSON.parse(line));
    if (e.success && Number.isFinite(Date.parse(e.data.at))) return Date.parse(e.data.at);
  } catch { /* 末行损坏、超长或正在写，读最后一个完整事件 */ }
  finally { await handle.close(); }
  return Date.parse((await readBoard(ws, tutor, date, thread)).at(-1)?.at ?? '') || 0;
}
