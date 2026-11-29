/** 今天同一位老师的入口按 activity 和完整参数找话题。进门和首页共用，空闲从消息收尾和板上最后一件事算起。 */
import { HOMEWORK_TITLE, spokeIn, threads, type ActivityRun, type ConversationIndex, type ConversationMessage, type Workspace } from '../schema/index.ts';
import { localDate } from '../shared/time.ts';
import { sameRuntime } from './journal/conversation.ts';
import { lastBoardAt } from './journal/board-log.ts';

export const activityKey = (a: ActivityRun, source: { base?: string; book?: string }): string => JSON.stringify([a.name, source.base === 'homework' ? source.book ?? HOMEWORK_TITLE : null, Object.keys(a.params).sort().map((k) => [k, a.params[k]])]);

export function lastActivityAt(messages: readonly ConversationMessage[], boardAt = 0): number {
  return messages.reduce((at, m) => m.bookkeep || m.tidy || m.backMinutes !== undefined ? at
    : Math.max(at, Date.parse(m.at) + (m.timing?.doneMs ?? 0)), boardAt);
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
    if (!first.activity || first.from === 'system' || first.lecture || first.base === 'lecture' || first.eval || index.booked[thread]) continue;
    const key = activityKey(first.activity, first);
    if (!keys.has(key) || !sameRuntime(index, thread, runtime) || !spokeIn(mine, thread)) continue;
    if (!mine.some((m) => m.from === 'kid' && !m.enter && m.backMinutes === undefined && !m.opening && (m.photos?.length || m.action || m.via?.label !== m.text))) continue;
    const at = lastActivityAt(mine, await lastBoardAt(ws, index.tutor, index.date, thread));
    if (now.getTime() - at >= ws.config.kid.resumeHours * 3_600_000 || (matches.get(key)?.at ?? 0) > at) continue;
    const photo = mine.flatMap((m) => m.from === 'kid' ? m.photos ?? [] : []).at(-1);
    matches.set(key, { thread, at, ...(photo ? { photo } : {}) });
  }
  return matches;
}

export const canResume = (a: { base?: string; start?: string }): boolean => a.base !== 'lecture' && (a.start === 'tutor' || ['textbook', 'workbook', 'homework'].includes(a.base ?? ''));
