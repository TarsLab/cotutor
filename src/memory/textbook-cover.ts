/**
 * 课本封面。孩子书架的二创图跟着原件内容走，原封面仍单独缓存，家长选书、预览和孩子端缺图时都用它。
 * 孩子端首页(家长端首页里的预览也是它)见这一册还没有封面,空闲时用 pdf.js 画第 1 页(长边 480 的 jpeg,src/ui/stage/pdf.ts)交上来,存 `.cotutor/covers/<指纹>.jpg`。
 * 两种图都没有时先露学科色和书名。原封面指纹取文件名、大小、改动时间。能重新生成，不进备份、不拷进 sandbox。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { englishSeriesTitle } from '../schema/index.ts';
import { jpegFromDataUrl } from '../shared/jpeg.ts';
import { bookFile, cachedPdfIdentity } from './textbook-pdf.ts';

type ShelfCover = { bytes: number; file: string; key: string };

/** 小图清单由 scripts/sync-textbook-covers.mjs 生成。首页只按大小排除，等浏览器要图时才核对完整指纹，
 * 避免第一次开首页就把书架上的整套 PDF 都读一遍。同样大小的原件共用一组图片版本号，选图只认内容。 */
export function shelfCoverReader(folder: string) {
  let books: Record<string, ShelfCover> = {};
  try {
    books = JSON.parse(readFileSync(join(folder, 'books.json'), 'utf8')) ?? {};
  } catch { /* 没随包带图时仍用原封面 */ }
  const versions = new Map<number, string>();
  for (const { bytes, key } of Object.values(books)) versions.set(bytes, (versions.get(bytes) ?? '') + key);
  return async (dir: string, name: string) => {
    const pdf = await bookFile(dir, name);
    if (!pdf) return null;
    const st = await stat(pdf).catch(() => null);
    const version = st && versions.get(st.size);
    if (!st || !version) return null;
    const key = createHash('sha1').update([st.ino, st.size, st.ctimeMs, version].join('|')).digest('hex').slice(0, 16);
    return { key, async read() {
      const id = await cachedPdfIdentity(pdf).catch(() => null);
      const art = id && books[id.sha256];
      if (!art || basename(art.file) !== art.file || !art.file.endsWith('.webp')) return null;
      const file = join(folder, art.file);
      return (await stat(file).catch(() => null))?.isFile() ? file : null;
    } };
  };
}

export const shelfCover = shelfCoverReader(fileURLToPath(new URL('../../assets/textbook-covers/', import.meta.url)));

/** 交上来的封面 base64 最多多长(长边 480 的 jpeg 几十 KB) */
const COVER_B64_MAX = 400_000;

/** 一册的封面指纹;册子不在 = null */
async function coverKey(dir: string, name: string): Promise<string | null> {
  const file = await bookFile(dir, name);
  const st = file ? await stat(file).catch(() => null) : null;
  return st ? createHash('sha1').update(`${name}|${st.size}|${Math.round(st.mtimeMs)}`).digest('hex').slice(0, 16) : null;
}

/** 这一册画好的封面:路径和指纹(孩子端拿指纹破缓存);册子不在、还没画 = null。cacheDir = `<workspace>/.cotutor/covers` */
export async function readCover(dir: string, cacheDir: string, name: string): Promise<{ file: string; key: string } | null> {
  const key = await coverKey(dir, name);
  if (!key) return null;
  const file = join(cacheDir, `${key}.jpg`);
  return (await stat(file).catch(() => null))?.isFile() ? { file, key } : null;
}

/** 存孩子端画的封面(jpeg 的 data URL);册子不在、不是 jpeg、太大 → false */
export async function saveCover(dir: string, cacheDir: string, name: string, image: unknown): Promise<boolean> {
  const buf = jpegFromDataUrl(image, COVER_B64_MAX);
  const key = buf ? await coverKey(dir, name) : null;
  if (!buf || !key) return false;
  await mkdir(cacheDir, { recursive: true });
  const file = join(cacheDir, `${key}.jpg`);
  await writeFile(`${file}.${process.pid}.tmp`, buf);
  await rename(`${file}.${process.pid}.tmp`, file);
  return true;
}

/** 占位封面上的字:学科(文件名里有就用它)+「二年级 上册」(文件名「语文二年级上册-人教统编版.pdf」里认的;认不出 = 空) */
export function coverText(name: string, subject: string | null): { title: string; sub: string } {
  const series = englishSeriesTitle(name);
  if (series) return { title: '英语', sub: series };
  const base = name.replace(/\.pdf$/i, '');
  const m = /([一二三四五六七八九]年级)\s*([上下]册)?/.exec(base);
  const title = subject && base.includes(subject) ? subject : (m ? base.slice(0, m.index) : base.split(/[-_ ]/)[0]).trim() || base;
  return { title, sub: m ? [m[1], m[2]].filter(Boolean).join(' ') : '' };
}
