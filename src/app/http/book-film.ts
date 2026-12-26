/**
 * 孩子课本题名气泡和视频取流共用。合篇和独立打开时题名块序号不同，
 * 只从服务端重建的题名找作品，按原书指纹和目录键取家庭本地成片。
 */
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { bookReadTexts, zoneBlocks } from '../../chalk/index.ts';
import { bookLessonKey, type BookIndex, type BookLesson, type BookPage, type ZonePage } from '../../schema/index.ts';

export async function bookFilm(root: string, index: BookIndex, entry: BookLesson, pages: BookPage[], zones: ZonePage[], k: number): Promise<string | null> {
  const sha = index.sha256;
  if (index.layout !== 'prose' || !sha || !/^[a-f0-9]{64}$/.test(sha)) return null;
  const part = bookReadTexts(pages, zoneBlocks(pages, zones, index.layout), index.layout)[k];
  if (!part || part.no !== 0 || part.label) return null;
  const lesson = index.lessons.find(l => (l === entry || (l.parent === entry.title && l.part)) &&
    l.pages[0] === part.line.n && l.title === part.sents[0]);
  if (!lesson || /[/:\\\0]/.test(lesson.title)) return null;
  let dir = root;
  for (const segment of ['.cotutor', 'book-films', sha]) {
    dir = join(dir, segment);
    if (!(await lstat(dir).catch(() => null))?.isDirectory()) return null;
  }
  const file = join(dir, bookLessonKey(lesson) + '.mp4');
  const st = await lstat(file).catch(() => null);
  return st?.isFile() && st.size > 0 ? file : null;
}
