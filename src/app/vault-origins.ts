/**
 * 家长笔记的来历来自话题索引实际落盘的改动。按老师和日期缓存行的指纹，
 * 同一天续话题、记账、单笔撤回或删话题都会换索引；平时只核对文件版本。
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { conversationFiles, type Workspace } from '../schema/index.ts';
import { listDates, readIndex } from '../runtime/journal/store.ts';

export const fingerprint = (s: string) => createHash('sha256').update(s).digest('hex');
export interface Origin {
  tutor: string;
  date: string;
  thread: string;
  title: string;
}
interface Edit {
  before?: string;
  after?: string;
  at: string;
  origin?: Origin;
}
interface Diary {
  block: string;
  heading: string;
  origin: Origin;
}
interface Day {
  version: string;
  edits: Edit[];
  diaries: Diary[];
}
interface Source {
  tutor: string;
  date: string;
  version: string;
}
export interface Origins {
  memory: Map<string, Origin>;
  diaries: Diary[];
}
export const memoryKey = (owner: string, line: string) => owner + ':' + fingerprint(line);

export async function originSources(ws: Workspace): Promise<Source[]> {
  const dirs = await readdir(ws.dirs.conversations, { withFileTypes: true }).catch(() => []);
  const groups = await Promise.all(
    dirs
      .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(async ({ name: tutor }) => {
        const dates = await listDates(ws, tutor);
        return Promise.all(
          dates.map(async (date) => {
            const st = await stat(conversationFiles(ws.dirs.conversations, tutor, date).index, { bigint: true }).catch(() => null);
            return { tutor, date, version: st ? [st.ino, st.size, st.ctimeNs, st.mtimeNs].join(':') : '' };
          })
        );
      })
  );
  return groups.flat().filter((s) => s.version);
}

async function readDay(ws: Workspace, s: Source): Promise<Day> {
  const { messages } = await readIndex(ws, s.tutor, s.date);
  const titles = new Map<string, string>(),
    activities = new Map<string, string>();
  for (const m of messages) {
    const id = m.bookkeep?.thread ?? m.thread;
    if (m.activity) activities.set(id, m.activity.name);
    if (m.diaryBlock)
      titles.set(
        id,
        m.diaryBlock
          .split('\n')[0]
          .replace(/^##\s+.*? · /, '')
          .trim()
      );
    else if (!titles.has(id)) titles.set(id, (m.via?.label || m.activity?.name || (m.from === 'kid' && m.text) || id).slice(0, 40));
  }
  const edits: Edit[] = [],
    diaries: Diary[] = [];
  for (const m of messages) {
    const thread = m.bookkeep?.thread ?? m.thread;
    const origin = { tutor: s.tutor, date: s.date, thread, title: titles.get(thread) ?? thread };
    // 整理某个 activity 那篇的轮自成话题,改的是那篇
    const activity = typeof m.tidy === 'object' ? m.tidy.activity : activities.get(thread);
    for (const [owner, lines] of [
      [activity ? s.tutor + '/' + activity : s.tutor, m.memoryLines],
      ['all', m.childLines]
    ] as const) {
      for (const l of lines ?? [])
        edits.push({
          at: m.at,
          before: l.before ? memoryKey(owner, l.before) : undefined,
          after: l.after ? memoryKey(owner, l.after) : undefined,
          origin: m.tidy ? undefined : origin
        });
    }
    if (m.diaryBlock) {
      const text = m.diaryBlock.trim();
      diaries.push({ block: fingerprint(text), heading: text.split('\n')[0].trim(), origin });
    }
  }
  return { version: s.version, edits, diaries };
}

export async function vaultOrigins(ws: Workspace, sources: Source[]): Promise<Origins> {
  const file = join(ws.root, '.cotutor', 'vault-origins-v1.json');
  let old: Record<string, Day> = {};
  try {
    old = JSON.parse(await readFile(file, 'utf8')) ?? {};
  } catch {
    /* 派生缓存缺失时从话题索引重建 */
  }
  const days: Record<string, Day> = {};
  let dirty = Object.keys(old).length !== sources.length;
  for (const s of sources) {
    const key = s.tutor + '/' + s.date;
    const day = old[key];
    if (day?.version === s.version && Array.isArray(day.edits) && Array.isArray(day.diaries)) days[key] = day;
    else {
      days[key] = await readDay(ws, s);
      dirty = true;
    }
  }
  if (dirty) {
    const tmp = file + '.' + randomUUID();
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(tmp, JSON.stringify(days), { mode: 0o600 });
      await rename(tmp, file);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  const memory = new Map<string, Origin>();
  const all = Object.values(days);
  for (const edit of all.flatMap((day) => day.edits).sort((a, b) => a.at.localeCompare(b.at))) {
    if (edit.before) memory.delete(edit.before);
    if (edit.after && edit.origin) memory.set(edit.after, edit.origin);
    else if (edit.after) memory.delete(edit.after);
  }
  return { memory, diaries: all.flatMap((d) => d.diaries) };
}
