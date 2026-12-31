/**
 * 家长页能直接确认入册的原件。只用完整文件指纹认版本，文件大小仅用来跳过不可能匹配的大文件。
 * 课本详情和收件箱用同一套册名，语文动景和数学答卷也按这两份原件定位。
 */
import { lstat, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { cachedPdfIdentity, SAFE } from '../memory/textbook-pdf.ts';
import { MATH_2B_SOURCE } from '../schema/book-squares.ts';
import { bookEdition } from '../schema/editions.ts';

export const CHINESE_2B = '86f5a17b3d3703e7a49c1f44aab3612d58590070753fbe80b6dd09953cf0fa19';
const editions = [
  { sha256: CHINESE_2B, bytes: 19_835_956, title: '语文二年级下册-统编版' },
  { sha256: MATH_2B_SOURCE, bytes: 14_496_305, title: '数学二年级下册-人教版' },
];

export function knownBook(sha256?: string) {
  return editions.find(b => b.sha256 === sha256)?.title;
}

export type InboxMatch = { title: string; sha256: string; existing?: string; conflict?: string };

/** 同名异版不换书，同一原件改过册名也不重复入册。确认时还要由 adopt 重读待整理的原件。 */
export async function matchInboxBook(root: string, path: string, bytes: number, files: string[]): Promise<InboxMatch | undefined> {
  if (!editions.some(b => b.bytes === bytes)) return;
  const { sha256 } = await cachedPdfIdentity(path);
  const title = knownBook(sha256);
  if (!title) return;
  const subject = bookEdition(title)!.subject;
  for (const file of files) {
    if (!SAFE.test(file) || !file.includes(subject)) continue;
    const old = join(root, file);
    if ((await stat(old).catch(() => null))?.size === bytes &&
        (await cachedPdfIdentity(old).catch(() => null))?.sha256 === sha256) return { title, sha256, existing: file };
  }
  const occupied = await lstat(join(root, title + '.pdf')).catch(e => { if (e.code !== 'ENOENT') throw e; });
  if (occupied || files.some(f => f.replace(/\.pdf$/i, '') === title))
    return { title, sha256, conflict: '书架上已有同名文件。两份原件都已保留，请先核对版本。' };
  return { title, sha256 };
}
