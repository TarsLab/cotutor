/** 今天同一位老师的入口按 activity 和完整参数找话题。进门和首页共用，空闲从消息收尾和板上最后一件事算起。 */
import { HOMEWORK_TITLE, spokeIn, threads, type ActivityRun, type ConversationIndex, type ConversationMessage, type Lesson, type Workspace } from '../schema/index.ts';
import { localDate } from '../shared/time.ts';
import { sameRuntime } from './journal/conversation.ts';
import { readLesson } from './journal/lesson-store.ts';
import { courseLesson } from './courseware.ts';
import { lastBoardAt } from './journal/board-log.ts';

export function activityKey(a: ActivityRun, source: { base?: string; book?: string }): string {
  const book = source.base === 'textbook' ? ['textbook', source.book]
    : source.base === 'homework' ? source.book ?? HOMEWORK_TITLE : null;
  return JSON.stringify([a.name, book, Object.keys(a.params).sort().map(k => [k, a.params[k]])]);
}

// 旧课本没有记册名。只认本话题保存过的唯一 PDF，不能用今天的在学册猜。
export function lessonTextbook(lesson: Lesson): string | undefined {
  const files = new Set(lesson.pages.flatMap(p => p.kind === 'book' ? [p.src] : []));
  return files.size === 1 ? [...files][0] : undefined;
}

export async function threadTextbook(ws: Workspace, index: ConversationIndex, thread: string, first?: ConversationMessage): Promise<string | undefined> {
  if (first?.base !== 'textbook') return undefined;
  return first.book ?? lessonTextbook(await readLesson(ws, index.tutor, index.date, thread));
}

export function lastActivityAt(messages: readonly ConversationMessage[], boardAt = 0): number {
  return messages.reduce((at, m) => m.bookkeep || m.tidy || m.backMinutes !== undefined ? at
    : Math.max(at, Date.parse(m.at) + (m.timing?.doneMs ?? 0)), boardAt);
}

/** 同一天仍在续课时限内的最后活动时刻。刷新可以接回孩子正在看的那一页，包括尚未开口的课。 */
export async function resumeAt(ws: Workspace, index: ConversationIndex, thread: string, mine: ConversationMessage[], now: Date, runtime: string): Promise<number | null> {
  if (index.date !== localDate(now) || index.booked[thread] || !sameRuntime(index, thread, runtime)) return null;
  if (mine[0]?.base === 'courseware' && !await courseLesson(ws, index.tutor, index.date, thread)) return null;
  const at = lastActivityAt(mine, await lastBoardAt(ws, index.tutor, index.date, thread));
  return now.getTime() - at < ws.config.kid.resumeHours * 3_600_000 ? at : null;
}

export async function resumableThreads(ws: Workspace, index: ConversationIndex, now: Date, keys: ReadonlySet<string>, runtime = ws.config.tutors[index.tutor].runtime ?? ws.config.runtimes.default) {
  const matches = new Map<string, { thread: string; at: number; photo?: string }>();
  if (!keys.size || index.date !== localDate(now)) return matches;
  const ids = threads(index.messages);
  const groups = new Map<string, ConversationMessage[]>();
  for (const [i, m] of index.messages.entries()) {
    const group = groups.get(ids[i]);
    if (group) group.push(m);
    else groups.set(ids[i], [m]);
  }
  for (const [thread, mine] of groups) {
    const first = mine[0];
    if (!first.activity || first.from === 'system' || first.lecture || !canResume(first) || first.eval) continue;
    const file = await threadTextbook(ws, index, thread, first);
    if (first.base === 'textbook' && !file) continue;
    const key = activityKey(first.activity, file ? { base: first.base, book: file } : first);
    if (!keys.has(key) || !spokeIn(mine, thread)) continue;
    if (!mine.some((m) => m.from === 'kid' && !m.enter && m.backMinutes === undefined && (m.photos?.length || m.action || (m.text.trim() && m.via?.label !== m.text)))) continue;
    const at = await resumeAt(ws, index, thread, mine, now, runtime);
    if (at === null || (matches.get(key)?.at ?? 0) > at) continue;
    const photo = mine.flatMap((m) => m.from === 'kid' ? m.photos ?? [] : []).at(-1);
    matches.set(key, { thread, at, ...(photo ? { photo } : {}) });
  }
  return matches;
}

export const canResume = (a: { base?: string }): boolean => a.base === 'textbook' || a.base === 'workbook' || a.base === 'courseware' || a.base === 'homework';
