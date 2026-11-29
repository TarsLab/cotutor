/**
 * 照片册在 vault 的 <册名>/<学科>/<日期>/ 下按天收照片。调用方传入册的根目录，作业本可经路径角色 homework 改目录。
 * 日期和照片清单从目录现读，家长删掉的照片不再铺页或导出。话题里的页和旧记号见 src/runtime/homework.ts。
 */
import { copyFile, mkdir, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { DATE_RE } from '../schema/index.ts';

/** 作业本里收哪几种图(captures 里孩子端缩好的 jpeg;工作台传的可能是 png) */
const PHOTO_RE = /^[^/\\.][^/\\]{0,80}\.(jpe?g|png)$/i;
/** 学科(文件夹名):不带路径分隔、不以点开头 */
const SUBJECT_RE = /^[^/\\.][^/\\]{0,40}$/;

/** 一天里的照片照拍的先后:文件名是 <HHMM>-<n>,按数排 */
const byName = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

/** 一天有哪几张(文件名,照先后);没有这一天 = [] */
export async function homeworkPhotos(dir: string, subject: string, day: string): Promise<string[]> {
  if (!SUBJECT_RE.test(subject) || !DATE_RE.test(day)) return [];
  const names = await readdir(join(dir, subject, day)).catch(() => [] as string[]);
  return names.filter((n) => PHOTO_RE.test(n)).sort(byName);
}

/** 日期目录只列名字，铺新的一批时才打开对应几天。 */
export async function homeworkDates(dir: string, subject: string): Promise<string[]> {
  if (!SUBJECT_RE.test(subject)) return [];
  return (await readdir(join(dir, subject)).catch(() => [] as string[])).filter((d) => DATE_RE.test(d) && Number.isFinite(Date.parse(d + 'T00:00:00Z'))).sort();
}

/** 这一科的作业本有哪几天(有照片的,从早到晚)和每天几张 */
export async function homeworkDays(dir: string, subject: string): Promise<{ day: string; n: number; first: string }[]> {
  const days = await homeworkDates(dir, subject);
  const out = [];
  for (const day of days) {
    const names = await homeworkPhotos(dir, subject, day);
    if (names.length) out.push({ day, n: names.length, first: names[0] });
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
  const to = join(dir, subject, day);
  if (await homeworkFile(dir, subject, day, name)) return true;
  try {
    await mkdir(to, { recursive: true });
    await copyFile(from, join(to, name));
    return true;
  } catch {
    return false;
  }
}
