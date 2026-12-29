/**
 * 点题或播音读不到本机对象时触发校验。只由本机复核决定是否恢复，客户端的网络错误不触发切换。
 * 已验签的互动讲稿每次加载只发一张短期票据。孩子端只回传票据，无权指定册、版本和目录。
 * 凭据只留在家庭服务内存，两次独立加载都出现非法画面才让恢复器核对当前代与可用的上代。
 */
import { randomUUID } from 'node:crypto';
import type { Workspace } from '../../schema/index.ts';
import { MATH_2B_SOURCE } from '../../schema/book-squares.ts';
import { activeZoneDir, installedZonesDir } from '../../memory/textbook-disk.ts';
import { recoverGuide } from '../../memory/textbook-guide-safety.ts';

// 跟学会连续取多段声音。同一册丢了共享录音时，只触发一次后台复核。
const checks = new WeakMap<Workspace, Map<string, { next: number; done: Promise<boolean> }>>();
export function checkGuideFiles(ws: Workspace, source: string) {
  if (ws.sandbox) return;
  const books = checks.get(ws) ?? new Map<string, { next: number; done: Promise<boolean> }>();
  checks.set(ws, books);
  const last = books.get(source);
  if (last && last.next > Date.now()) return last.done;
  const done = recoverGuide(ws, source).catch(() => false);
  books.set(source, { next: Date.now() + 60_000, done });
  return done;
}

type Verified = { active: string; revision: number; book?: { source: string; zone: string } };
type Ticket = Verified & { root: string; expires: number };
const position = (t: Ticket) => JSON.stringify([t.root, t.active, t.revision, t.book?.source, t.book?.zone]);

export function programRecovery(now = Date.now, recover = recoverGuide) {
  // 一次开卷就可能发出 46 张票据。首报只记位置和有效期，不能被重开时新发的票据挤掉。
  const tickets = new Map<string, Ticket>(), failures = new Map<string, number>();
  function prune() {
    const at = now();
    for (const [key, item] of tickets) if (item.expires <= at) tickets.delete(key);
    for (const [key, expires] of failures) if (expires <= at) failures.delete(key);
  }
  async function current(ws: Workspace, active: string, source: string) {
    if (ws.sandbox) return false;
    const dir = await activeZoneDir(installedZonesDir(ws.root, source)).catch(() => undefined);
    return dir === active;
  }
  function issue(ws: Workspace, verified: Verified) {
    if (tickets.size >= 64) tickets.delete(tickets.keys().next().value!);
    const key = randomUUID();
    tickets.set(key, { ...verified, root: ws.root, expires: now() + 10 * 60_000 });
    return key;
  }
  return {
    async issue(ws: Workspace, verified: Verified) {
      if (!await current(ws, verified.active, verified.book?.source ?? MATH_2B_SOURCE)) return;
      prune();
      return issue(ws, verified);
    },
    async issueTools(ws: Workspace, { active, revision, source }: Pick<Verified, 'active' | 'revision'> & { source: string }, zones: string[]) {
      if (!await current(ws, active, source)) return;
      prune();
      return zones.map(zone => issue(ws, { active, revision, book: { source, zone } }));
    },
    async report(ws: Workspace, key: string) {
      if (ws.sandbox) return;
      prune();
      const item = tickets.get(key);
      if (!item || item.root !== ws.root) return;
      tickets.delete(key);
      const at = position(item);
      if (!failures.delete(at)) {
        if (failures.size >= 64) failures.delete(failures.keys().next().value!);
        failures.set(at, item.expires);
        return;
      }
      // 先作废这一批票据，两个同时到达的请求不能让同一故障连续回退。
      for (const [id, other] of tickets) if (position(other) === at) tickets.delete(id);
      await recover(ws, item.book?.source ?? MATH_2B_SOURCE, {
        active: item.active, kind: item.book ? 'book' : 'program', revision: item.revision,
      });
    },
  };
}

export const programHealth = programRecovery();
