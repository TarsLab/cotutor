/**
 * 孩子书架的二创封面，由 guide-updates 在后台查讲稿之前先取。登录就能取，不看会员期限和开通的册。
 * 只向会员服务发 PDF 的完整 SHA-256。云端没有这一册的封面、撤下封面或断网时，保留本机已有的图。
 */
import { MemberCoverSchema, type Workspace } from '../../schema/index.ts';
import { savedShelfCover, saveShelfCover } from '../../memory/textbook-cover.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { enabledBooks } from '../textbook-shelf.ts';
import { memberCacheScope, MemberRequestError } from './auth.ts';
import { memberSession } from './client.ts';
import { download } from './download.ts';

export const day = 24 * 60 * 60_000;
export const retry = 15 * 60_000;
/** 哪些册该查、查过后隔多久再查。封面和讲稿各用一份，互不推迟。 */
export type Schedule = {
  selected?: (sources: Set<string>) => void;
  idle?: () => boolean;
  due?: (scope: string, source: string) => boolean;
  checked?: (scope: string, source: string, delay: number) => void;
};

async function syncCover(ws: Workspace, pdf: { sha256: string; bytes: number }) {
  const session = await memberSession(PACKAGE_VERSION);
  const cover = MemberCoverSchema.parse(await session.cover(pdf.sha256));
  if (cover.source !== pdf.sha256) throw new Error('封面与原件不符');
  if (await savedShelfCover(ws.root, pdf.sha256) === cover.sha256) return;
  const data = await download(cover);
  if (data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 12) !== 'WEBP') throw new Error('封面不是 WebP');
  await saveShelfCover(ws.root, pdf, { sha256: cover.sha256, data });
}

export async function syncShelfCovers(ws: Workspace, { selected, idle = () => true, due, checked }: Schedule = {}) {
  if (ws.sandbox || !idle()) return;
  const scope = await memberCacheScope();
  if (!scope) return;
  const books = await enabledBooks(ws);
  selected?.(new Set(books.keys()));
  for (const [source, pdf] of books) {
    if (!idle() || await memberCacheScope() !== scope) return;
    if (due?.(scope, source) === false) continue;
    // 云端没有这一册的封面也算查过，当天不再问。断网或文件不对过一会儿再试。
    const delay = await syncCover(ws, pdf).then(() => day,
      e => e instanceof MemberRequestError && e.status === 404 ? day : retry);
    checked?.(scope, source, delay);
  }
}
