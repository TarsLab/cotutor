/**
 * 孩子端把同一话题的画面按批送来。一次写完再发布文件，断线、重启或两个标签页重送，
 * 同一编号只占一份。家长录像同时读老页面逐轮写的 JSONL。文件跟随话题删除。
 */
import { randomUUID } from 'node:crypto';
import { appendFile, link, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { conversationFiles, DATE_RE, spokeIn, type Workspace } from '../../schema/index.ts';
import { lastJobOf } from '../../runtime/journal/conversation.ts';
import { jpegFromDataUrl, jpegInfo } from '../../shared/jpeg.ts';
import { readIndex, readRunFile } from '../../runtime/journal/store.ts';
import { playRecordOk, type PlayRecord } from '../../ui/kid/reel.ts';
import { localDate } from '../../shared/time.ts';
import type { RouteResult } from './app.ts';

const BATCH = /^[a-z0-9]{1,16}-[a-f0-9]{16}-[a-z0-9]{6}$/;
const locks = new Map<string, Promise<unknown>>();

/** 延迟重送和删话题必须先后执行，否则会在删除后重新落下文件。 */
export async function withPlayThread<T>(ws: Workspace, tutor: string, date: string, thread: string, work: () => Promise<T>): Promise<T> {
  const key = conversationFiles(ws.dirs.conversations, tutor, date).playDir(thread);
  const run = (locks.get(key) ?? Promise.resolve()).catch(() => {}).then(work);
  locks.set(key, run);
  try { return await run; } finally { if (locks.get(key) === run) locks.delete(key); }
}

async function publish(file: string, data: Buffer | string): Promise<boolean> {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(tmp, data);
    await link(tmp, file);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    return false;
  } finally { await rm(tmp, { force: true }); }
}

/** 旧轮次只认真正附给老师的图。话题名下的旧图可能被下一轮更新，不能当作当时的原图。 */
export async function paperFile(ws: Workspace, tutor: string, date: string, thread: string, job: string, when: 'sent' | 'reply'): Promise<string | null> {
  const files = conversationFiles(ws.dirs.conversations, tutor, date);
  const file = files.paper(job, when);
  if ((await stat(file).catch(() => null))?.isFile()) return file;
  const shot = files.shot(job);
  if (when !== 'sent' || job === thread || !(await stat(shot).catch(() => null))?.isFile()) return null;
  const run = await readRunFile(ws, tutor, date, job);
  return run?.boards?.includes(relative(ws.root, shot).split(sep).join('/')) ? shot : null;
}

export async function savePlays(ws: Workspace, tutor: string, now: Date, body: Record<string, unknown>): Promise<RouteResult> {
  const { thread, records, batch } = body;
  const today = localDate(now);
  const date = batch === undefined ? today : body.date;
  const bad = { status: 400, json: { error: 'bad_request' } };
  if (typeof thread !== 'string' || !/^\d{4}-\d+$/.test(thread) || !Array.isArray(records) || records.length > 400 ||
      typeof date !== 'string' || !DATE_RE.test(date) || date > today ||
      (batch !== undefined && (typeof batch !== 'string' || !BATCH.test(batch)))) return bad;
  return withPlayThread(ws, tutor, date, thread, async () => {
    const index = await readIndex(ws, tutor, date);
    const first = index.messages.find(m => m.job === thread);
    if (!spokeIn(index.messages, thread) || (batch && first?.reelId !== body.reelId)) return batch === undefined ? { status: 200, json: { kept: 0 } } : { status: 410, json: { error: 'gone' } };
    const files = conversationFiles(ws.dirs.conversations, tutor, date);
    const ms = now.getTime();
    const skew = typeof body.sentAt === 'number' && Math.abs(ms - body.sentAt) < 86_400_000 ? ms - body.sentAt : 0;
    const rows: string[] = [];
    const images: { file: string; bytes: Buffer }[] = [];
    for (const r of records) {
      if (!playRecordOk(r)) { if (batch) return bad; continue; }
      // 新页面在本次访问内只对钟一次，离线到次日再发仍然是原时刻。
      const at = Math.round(r.at + (batch ? 0 : skew));
      if (batch ? Math.abs(at - Date.parse(date + 'T12:00:00')) > 86_400_000 : (at > ms + 60_000 || at < ms - 86_400_000)) { if (batch) return bad; continue; }
      if (r.k === 'paper') {
        const bytes = jpegFromDataUrl(r.image, 3_000_000);
        if (!batch || !bytes || !jpegInfo(bytes) || !index.messages.some(m => m.job === r.job && m.thread === thread && !m.enter)) return bad;
        images.push({ file: files.paper(r.job, r.when), bytes });
        rows.push(JSON.stringify({ k: 'paper', job: r.job, when: r.when, at }));
      } else rows.push(JSON.stringify({ ...r, at }));
    }
    const ack = { status: 200, json: { ...(batch ? { batch } : {}), kept: rows.length } };
    if (!rows.length) return ack;
    const data = rows.join('\n') + '\n';
    if (!batch) { await appendFile(files.play(lastJobOf(index, thread)!), data); return ack; }
    const dir = files.playDir(thread);
    const file = join(dir, batch + '.jsonl');
    const conflict = { status: 409, json: { error: 'batch_conflict' } };
    const existing = await readFile(file, 'utf8').catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') return null;
      throw err;
    });
    if (existing !== null) return existing === data ? ack : conflict;
    await mkdir(dir, { recursive: true });
    for (const im of images) await publish(im.file, im.bytes);
    if (!await publish(file, data) && await readFile(file, 'utf8') !== data) return conflict;
    return ack;
  });
}

export async function readPlays(ws: Workspace, tutor: string, date: string, jobs: ReadonlySet<string>): Promise<PlayRecord[]> {
  const dir = join(ws.dirs.conversations, tutor);
  const out: PlayRecord[] = [];
  const read = async (file: string) => {
    const content = await readFile(file, 'utf8').catch(() => '');
    for (const line of content.split('\n')) if (line) {
      try { const r: unknown = JSON.parse(line); if (playRecordOk(r)) out.push(r); } catch { /* 老文件可能有半行 */ }
    }
  };
  for (const name of (await readdir(dir).catch(() => [] as string[])).sort()) {
    if (!name.startsWith(date + '.')) continue;
    const [, job, kind, ext] = name.split('.');
    if (kind !== 'play' || !jobs.has(job)) continue;
    if (ext === 'jsonl') await read(join(dir, name));
    else if (!ext) for (const part of (await readdir(join(dir, name)).catch(() => [] as string[])).sort()) {
      if (part.endsWith('.jsonl') && BATCH.test(part.slice(0, -6))) await read(join(dir, name, part));
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
