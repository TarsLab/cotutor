/** 家长端按需检查。只缓存云端课本元数据，每次显示仍重新比对本地原件和分块。 */
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { z } from 'zod';
import { MemberTextbooksSchema, type MemberTextbook, type Workspace } from '../../schema/index.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { memberCacheScope, memberStatus, MemberRequestError } from './auth.ts';
import { memberSession } from './client.ts';
import { readOptional, writeJson } from './files.ts';

type Catalog = { books: MemberTextbook[]; checkedAt?: number };
const cached = z.strictObject({ scope: z.string(), checkedAt: z.int().nonnegative(), catalog: MemberTextbooksSchema });
const day = 24 * 60 * 60 * 1000;
const checking = new Map<string, Promise<Catalog>>();
const fetching = new Map<string, Promise<Catalog>>();

function once(pending: Map<string, Promise<Catalog>>, key: string, run: () => Promise<Catalog>) {
  const active = pending.get(key);
  if (active) return active;
  const result = run().finally(() => pending.delete(key));
  pending.set(key, result);
  return result;
}

export async function textbookCatalog(ws: Workspace, now: number, automatic: boolean): Promise<Catalog> {
  const scope = await memberCacheScope();
  if (!scope) {
    if (automatic) return { books: [] };
    throw new MemberRequestError(401, 'missing_session', '本机尚未登录，请先登录会员。');
  }
  const file = join(ws.root, '.cotutor', 'member-textbooks.json'), key = file + ':' + scope;
  const denied = (e: unknown) => e instanceof MemberRequestError && (e.status === 401 || e.status === 403);
  const refresh = () => once(fetching, key, async () => {
    try {
      if (automatic) {
        const status = await memberStatus();
        if (!status.loggedIn) throw new MemberRequestError(401, 'unauthorized', '请重新登录会员。');
        if (!status.active) throw new MemberRequestError(403, 'membership_expired', '会员已到期。');
      }
      const service = await memberSession(PACKAGE_VERSION);
      const books = await service.textbooks(true);
      if (await memberCacheScope() !== scope) throw new MemberRequestError(401, 'unauthorized', '本机登录已变化，请刷新。');
      // 缓存不可写时仍可在线查询、安装。
      await writeJson(file, { scope, checkedAt: now, catalog: { books } }).catch(() => {});
      return { books, checkedAt: now };
    } catch (e) {
      if (denied(e) && await memberCacheScope() === scope) await rm(file, { force: true }).catch(() => {});
      throw e;
    }
  });
  if (!automatic) return refresh();
  return once(checking, key, async () => {
    const saved = cached.safeParse(await readOptional(file).catch(() => null)).data;
    const previous = saved && saved.scope === scope && saved.checkedAt <= now
      ? { books: saved.catalog.books, checkedAt: saved.checkedAt } : undefined;
    if (previous && now - previous.checkedAt < day) return previous;
    try { return await refresh(); }
    catch (e) {
      if (denied(e) || await memberCacheScope() !== scope) return { books: [] };
      // 离线保留上次时间，不把这次失败记为已经查过。
      return previous ?? { books: [] };
    }
  });
}
