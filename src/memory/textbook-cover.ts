/**
 * 课本封面。孩子书架的二创图是会员内容，跟着原件内容走，存 `.cotutor/shelf-covers/`，退出登录或断网仍可用。
 * 原封面单独缓存，家长选书、预览和孩子端缺图时都用它。
 * 孩子端首页(家长端首页里的预览也是它)见这一册还没有封面,空闲时用 pdf.js 画第 1 页(长边 480 的 jpeg,src/ui/stage/pdf.ts)交上来,存 `.cotutor/covers/<指纹>.jpg`。
 * 两种图都没有时先露学科色和书名。原封面指纹取文件名、大小、改动时间。能重新生成，不进备份、不拷进 sandbox。
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { englishSeriesTitle } from '../schema/index.ts';
import { jpegFromDataUrl } from '../shared/jpeg.ts';
import { bookFile, cachedPdfIdentity } from './textbook-pdf.ts';

type ShelfCover = { bytes: number; file: string; key: string };
const shelfDir = (root: string) => join(root, '.cotutor', 'shelf-covers');

/** 原件 SHA-256 → 小图。bytes 是 PDF 的大小，file 取小图自己的摘要。没取过或清单坏了当作没有，仍用原封面。 */
async function shelfCovers(root: string): Promise<Record<string, ShelfCover>> {
  try { return JSON.parse(await readFile(join(shelfDir(root), 'books.json'), 'utf8')) ?? {}; }
  catch { return {}; }
}

/** 会员封面由 src/app/member/covers.ts 下载并核对过摘要。先写图再换清单，中断时旧图照用。 */
export async function saveShelfCover(root: string, pdf: { sha256: string; bytes: number }, image: { sha256: string; data: Buffer }): Promise<void> {
  const dir = shelfDir(root), books = await shelfCovers(root), old = books[pdf.sha256];
  await mkdir(dir, { recursive: true });
  const write = async (name: string, data: Buffer | string) => {
    const tmp = join(dir, `${name}.${process.pid}.tmp`);
    await writeFile(tmp, data);
    await rename(tmp, join(dir, name));
  };
  const file = image.sha256 + '.webp';
  await write(file, image.data);
  books[pdf.sha256] = { bytes: pdf.bytes, file, key: image.sha256.slice(0, 16) };
  await write('books.json', JSON.stringify(books, null, 2) + '\n');
  if (old && !Object.values(books).some(b => b.file === old.file) && basename(old.file) === old.file) await rm(join(dir, old.file), { force: true });
}

/** 这份原件已存好的小图摘要，图丢了算没有。 */
export async function savedShelfCover(root: string, sha256: string): Promise<string | null> {
  const file = (await shelfCovers(root))[sha256]?.file;
  if (!file || basename(file) !== file || !(await stat(join(shelfDir(root), file)).catch(() => null))?.isFile()) return null;
  return file.replace(/\.webp$/, '');
}

/** 首页只按大小排除，等浏览器要图时才核对完整指纹，避免第一次开首页就把书架上的整套 PDF 都读一遍。
 * 同样大小的原件共用一组图片版本号，选图只认内容。 */
export async function shelfCover(root: string, dir: string, name: string) {
  const pdf = await bookFile(dir, name);
  if (!pdf) return null;
  const books = await shelfCovers(root), st = await stat(pdf).catch(() => null);
  const version = Object.values(books).filter(b => b.bytes === st?.size).map(b => b.key).join('');
  if (!st || !version) return null;
  const key = createHash('sha1').update([st.ino, st.size, st.ctimeMs, version].join('|')).digest('hex').slice(0, 16);
  return { key, async read() {
    const id = await cachedPdfIdentity(pdf).catch(() => null);
    const art = id && books[id.sha256];
    if (!art || basename(art.file) !== art.file || !art.file.endsWith('.webp')) return null;
    const file = join(shelfDir(root), art.file);
    return (await stat(file).catch(() => null))?.isFile() ? file : null;
  } };
}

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
