/**
 * 照片册在 vault 的 <册名>/<学科>/<日期>/ 下按天收照片。调用方传入册的根目录，作业本可经路径角色 homework 改目录。
 * 日期和照片清单从目录现读，家长删掉的照片不再铺页或导出。话题里的页和旧记号见 src/runtime/homework.ts。
 */
import { constants } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DATE_RE, HomeworkDaySchema, type HomeworkCard, type HomeworkEntry } from '../schema/index.ts';

/** 作业本里收哪几种图(captures 里孩子端缩好的 jpeg;工作台传的可能是 png) */
const PHOTO_RE = /^[^/\\.][^/\\]{0,80}\.(jpe?g|png)$/i;
/** 学科(文件夹名):不带路径分隔、不以点开头 */
const SUBJECT_RE = /^[^/\\.][^/\\]{0,40}$/;

/** 一天里的照片照拍的先后:文件名是 <HHMM>-<n>,按数排 */
const byName = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });
const manifest = '当天清单.json';
const dayWrites = new Map<string, Promise<void>>();

/** 一天有哪几张(文件名,照先后);没有这一天 = [] */
export async function homeworkPhotos(dir: string, subject: string, day: string): Promise<string[]> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day)) return [];
  const names = await readdir(join(dir, subject, day)).catch(() => [] as string[]);
  return names.filter((n) => PHOTO_RE.test(n)).sort(byName);
}

async function savedDay(file: string): Promise<HomeworkEntry[] | null> {
  try { return HomeworkDaySchema.parse(JSON.parse(await readFile(file, 'utf8'))).entries; }
  catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e; }
}

/** 老册从照片名取顺序。家长新放的照片接在末尾，已删的照片从册中收起。 */
function presentEntries(entries: HomeworkEntry[], photos: string[]): HomeworkEntry[] {
  const left = new Set(photos);
  const kept = entries.filter(e => 'card' in e || left.delete(e.photo));
  return [...kept, ...[...left].map(photo => ({ photo }))];
}

export async function homeworkEntries(dir: string, subject: string, day: string): Promise<HomeworkEntry[]> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day)) return [];
  const file = join(dir, subject, day, manifest);
  await dayWrites.get(file)?.catch(() => {});
  return presentEntries(await savedDay(file) ?? [], await homeworkPhotos(dir, subject, day));
}

/** 一孩一进程。同一本同一天的照片和字卡串行合并，写完临时文件才替换当天清单。 */
function recordDay(dir: string, subject: string, day: string, card?: HomeworkCard, photo?: { name: string; from: string }): Promise<void> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day)) throw new Error('册的学科或日期无效');
  const folder = join(dir, subject, day), file = join(folder, manifest);
  const next = (dayWrites.get(file) ?? Promise.resolve()).catch(() => {}).then(async () => {
    if (photo) {
      await mkdir(folder, { recursive: true });
      try { await copyFile(photo.from, join(folder, photo.name), constants.COPYFILE_EXCL); }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
    }
    const saved = await savedDay(file);
    if (!saved && !card) return;
    const entries = presentEntries(saved ?? [], await homeworkPhotos(dir, subject, day));
    if (card && !entries.some(e => 'card' in e && e.card.char === card.char && e.card.word === card.word && e.card.reading === card.reading)) entries.push({ card });
    if (JSON.stringify(entries) === JSON.stringify(saved)) return;
    await mkdir(folder, { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify({ v: 1, day, entries }, null, 2) + '\n');
    await rename(file + '.tmp', file);
  });
  dayWrites.set(file, next);
  const release = () => { if (dayWrites.get(file) === next) dayWrites.delete(file); };
  void next.then(release, release);
  return next;
}

export const keepHomeworkCard = (dir: string, subject: string, card: HomeworkCard): Promise<void> => recordDay(dir, subject, card.day, card);

/** 日期目录只列名字，铺新的一批时才打开对应几天。 */
export async function homeworkDates(dir: string, subject: string): Promise<string[]> {
  if (!SUBJECT_RE.test(subject)) return [];
  return (await readdir(join(dir, subject)).catch(() => [] as string[])).filter((d) => DATE_RE.test(d) && Number.isFinite(Date.parse(d + 'T00:00:00Z'))).sort();
}

/** 这一科有照片或字卡的日期，缩图优先取第一张照片，只有字卡时取首字 */
export async function homeworkDays(dir: string, subject: string): Promise<{ day: string; n: number; first?: string; char?: string }[]> {
  const days = await homeworkDates(dir, subject);
  const out = [];
  for (const day of days) {
    const entries = await homeworkEntries(dir, subject, day);
    const photos = entries.flatMap(e => 'photo' in e ? [e.photo] : []);
    const first = entries.find(e => 'card' in e);
    if (photos.length) out.push({ day, n: photos.length, first: photos[0] });
    else if (first && 'card' in first) out.push({ day, n: 0, char: first.card.char });
  }
  return out;
}

/** 最近的一张(最晚有照片的那天的最后一张;首页作业本的封面用):一张都没有 = null。从最晚那天往前找,不把每天都列一遍 */
export async function latestHomework(dir: string, subject: string): Promise<{ day: string; name: string } | null> {
  const days = (await homeworkDates(dir, subject)).reverse();
  for (const day of days) {
    const names = await homeworkPhotos(dir, subject, day);
    if (names.length) return { day, name: names[names.length - 1] };
  }
  return null;
}

/** 一张的路径;名字不对、不在 = null */
export async function homeworkFile(dir: string, subject: string, day: string, name: string): Promise<string | null> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day) || !PHOTO_RE.test(name)) return null;
  const file = join(dir, subject, day, name);
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
}

/** 抄一张进来(那一天、照原名);已经在的不动。回抄没抄成(名字不对、写不进去都是 false,不抛) */
export async function keepHomework(dir: string, subject: string, day: string, name: string, from: string): Promise<boolean> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day) || !PHOTO_RE.test(name)) return false;
  try {
    await recordDay(dir, subject, day, undefined, { name, from });
    return true;
  } catch {
    return false;
  }
}
