/**
 * 照片册按册名和学科归档。收照片时把 captures 里的原件另抄进 vault，铺页时从 vault 确认还在的照片。
 * 一节课里带 day 的照片页以册名为 title，这是回看旧话题、取同一本以前的记号时用的名字。
 * 以前的圈、划、加点和孩子的笔换成每张照片自己的坐标，只供看。家长选日期导出，每张照片一页。
 */
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { UsageError } from '../shared/errors.ts';
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { basename, dirname, extname, join, relative, sep } from 'node:path';
import { dayTitle, homeworkPaper, markFresh, photoSheetBox } from '../board/lesson.ts';
import { appendHomeworkCard } from '../board/card-run.ts';
import { readLesson, updateLesson } from './journal/lesson-store.ts';
import { homeworkDates, homeworkDays, homeworkEntries, homeworkFile, homeworkPhotos, keepHomework } from '../memory/homework.ts';
import { DATE_RE, HOMEWORK_TITLE, PHOTO_BOOK_NAME, LINE_MARKS, LessonSchema, PHOTO_PAGE, canonicalSubject, type Box, type CardRun, type Lesson, type PagePhoto, type PageSource, type Workspace } from '../schema/index.ts';
import { imageSize, jpegInfo } from '../shared/jpeg.ts';
import { jpegPdf } from '../shared/pdf.ts';

/** 同一学科的多个 activity 可以填写同一册名。已有的作业本沿用可配置的 homework 路径。 */
export function photoBook(ws: Workspace, tutor: string, title = HOMEWORK_TITLE) {
  if (!PHOTO_BOOK_NAME.test(title)) throw new UsageError('照片册名要写单个目录名');
  const subject = canonicalSubject(ws.config.tutors[tutor]?.subject) ?? tutor;
  const dir = title === HOMEWORK_TITLE ? ws.paths.homework : join(ws.paths.vault, title);
  return { title, subject, dir };
}
export type PhotoBook = ReturnType<typeof photoBook>;

/** captures 里的一张(相对 workspace 根)是哪天、叫什么;不在 captures/<日期>/ 下 = null */
function captureDay(ws: Workspace, rel: string): { day: string; name: string } | null {
  const parts = relative(ws.paths.captures, join(ws.root, rel)).split(sep);
  return parts.length === 2 && DATE_RE.test(parts[0]) ? { day: parts[0], name: parts[1] } : null;
}

/** 作业本有哪几天(从早到晚)、每天几张、章名 */
export async function homeworkDaysOf(book: PhotoBook): Promise<{ day: string; n: number; title: string }[]> {
  return (await homeworkDays(book.dir, book.subject)).filter(d => d.n > 0).map(({ day, n }) => ({ day, n, title: dayTitle(day) }));
}

/** 照片册的话题收到的照片：照原名抄进这本册的那一天(照片落在 captures 的哪一天就是哪一天);抄不进去的不管(照片还在 captures) */
export async function keepPhotos(ws: Workspace, book: PhotoBook, photos: readonly string[]): Promise<void> {
  for (const rel of photos) {
    const at = captureDay(ws, rel);
    if (at) await keepHomework(book.dir, book.subject, at.day, at.name, join(ws.root, rel));
  }
}

/** 作业本里一天的照片(照 vault 里的先后,day 记着那一天);captures 里没有的先从 vault 抄回去,抄不回来、读不出宽高的跳过 */
async function homeworkDayPage(ws: Workspace, book: PhotoBook, day: string) {
  const photos: PagePhoto[] = [], cardRuns: CardRun[] = [];
  for (const entry of await homeworkEntries(book.dir, book.subject, day)) {
    if ('card' in entry) {
      if (entry.card.day !== day) continue;
      const after = photos.at(-1)?.src ?? null, last = cardRuns.at(-1);
      const previous = last?.after === after ? cardRuns.pop() : undefined;
      cardRuns.push(appendHomeworkCard(previous, after, entry.card));
      continue;
    }
    const name = entry.photo;
    const from = await homeworkFile(book.dir, book.subject, day, name);
    if (!from) continue;
    const bytes = await readFile(from).catch(() => null);
    if (!bytes) continue;
    const size = imageSize(bytes);
    if (!size) continue;
    let file = join(ws.paths.captures, day, name);
    try {
      await mkdir(dirname(file), { recursive: true });
      await copyFile(from, file, constants.COPYFILE_EXCL);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') continue;
      // 家长可以往两册放同名的不同照片。保留原 captures 及其认字结果，给另一张图自己的路径。
      const original = await readFile(file).catch(() => null);
      if (!original?.equals(bytes)) {
        const hash = createHash('sha256').update(bytes).digest('hex');
        file = join(dirname(file), hash + extname(name));
        try { await copyFile(from, file, constants.COPYFILE_EXCL); }
        catch (copyErr) { if ((copyErr as NodeJS.ErrnoException).code !== 'EEXIST') continue; }
      }
    }
    photos.push({ src: relative(ws.root, file).split(sep).join('/'), ...size, day });
  }
  return { photos, cardRuns };
}

/** 首批以今天为末日，之后从未铺的最近日期再取十四个日历日。跨过空档，末页上方始终能看到最近一次拍的图。 */
async function photoBatch(ws: Workspace, book: PhotoBook, end: string) {
  const days = (await homeworkDates(book.dir, book.subject)).filter((d) => d <= end);
  const photos: PagePhoto[] = [], cardRuns: CardRun[] = [];
  let endTime = Date.parse(end + 'T00:00:00Z');
  while (days.length) {
    const start = new Date(endTime - 13 * 86_400_000).toISOString().slice(0, 10);
    const at = days.findIndex((d) => d >= start);
    const batch = at < 0 ? [] : days.splice(at);
    for (const day of batch) {
      const items = await homeworkDayPage(ws, book, day);
      photos.push(...items.photos);
      cardRuns.push(...items.cardRuns);
    }
    if (photos.length || cardRuns.length || !days.length) break;
    endTime = Date.parse(days.at(-1)! + 'T00:00:00Z');
  }
  return { photos, ...(cardRuns.length ? { cardRuns } : {}), older: days.at(-1) };
}

/** 照片册的朗读和直接给答案入口由 activity 分别声明。 */
export async function homeworkBookPage(ws: Workspace, book: PhotoBook, today: string, pick: boolean, read = false, directAnswers = false): Promise<Extract<PageSource, { kind: 'photo' }>> {
  return { id: PHOTO_PAGE, kind: 'photo', title: book.title, ...await photoBatch(ws, book, today), pick, ...(read ? { read: true } : {}), ...(directAnswers ? { directAnswers: true } : {}), day: today };
}

/** 续同一天的课时，把别的入口新收的照片接到册尾。旧页、窗、笔迹和已翻开的历史批次都沿用话题里的坐标。 */
export async function resumePhotoBook(ws: Workspace, tutor: string, date: string, thread: string, directAnswers?: boolean): Promise<Lesson> {
  const lesson = await readLesson(ws, tutor, date, thread);
  const album = lesson.pages.find(p => p.kind === 'photo' && p.day === date);
  if (!album) return lesson;
  const { photos } = await homeworkDayPage(ws, photoBook(ws, tutor, album.title), date);
  return updateLesson(ws, tutor, date, thread, l => {
    const page = l.pages.find(p => p.id === album.id);
    if (page?.kind !== 'photo' || page.day !== date || page.title !== album.title) return l;
    const known = new Set(page.photos.map(ph => ph.src));
    const added: PagePhoto[] = [];
    for (const ph of photos) if (!known.has(ph.src)) {
      added.push(ph);
      known.add(ph.src);
    }
    const enabled = directAnswers ?? !!page.directAnswers;
    if (!added.length && !!page.directAnswers === enabled) return l;
    return { ...l, pages: l.pages.map(p => p === page ? { ...page, directAnswers: enabled || undefined, photos: [...page.photos, ...added] } : p) };
  });
}

/** 目录跳转和滚到顶共用。旧照片往负坐标排，孩子眼前的照片、已存的笔和同时到的老师动作都保留原坐标。
 * cursor 是客户已经看到的上一批边界。同一批重试或在两台设备上打开，回到同一个已落盘的位置。 */
export async function earlierPhotos(ws: Workspace, tutor: string, date: string, thread: string, cursor: string) {
  const album = (l: Lesson) => l.pages.find((p) => p.kind === 'photo' && p.day);
  let page = album(await readLesson(ws, tutor, date, thread));
  if (page?.kind !== 'photo' || !page.day) return null;
  if (page.older === cursor) {
    const batch = await photoBatch(ws, photoBook(ws, tutor, page.title), cursor);
    const lesson = await updateLesson(ws, tutor, date, thread, (l) => {
      const p = album(l);
      if (p?.kind !== 'photo' || !p.day || p.older !== cursor) return l;
      const photos = [...batch.photos, ...p.photos];
      const cardRuns = [...(batch.cardRuns ?? []), ...(p.cardRuns ?? [])];
      const first = homeworkPaper(p.photos, p.day!, p.origin, p.cardRuns).dividers[0];
      const placed = homeworkPaper(photos, p.day!, 0, cardRuns).dividers.find(d => d.day === first.day)!;
      const origin = first.top + first.h - placed.top - placed.h;
      return { ...l, pages: l.pages.map((x) => x === p ? { ...p, photos, ...(cardRuns.length ? { cardRuns } : {}), origin, older: batch.older } : x) };
    });
    page = album(lesson);
  }
  if (page?.kind !== 'photo') return null;
  return { photos: page.photos.filter((ph) => (ph.day ?? page.day!) <= cursor), cardRuns: page.cardRuns?.filter(r => r.day <= cursor), origin: page.origin ?? 0, older: page.older };
}

/** 以前的记号:一张照片上别的话题留下的(这张照片自己的坐标:宽 1000,左上角起) */
export interface HomeworkPast {
  /** 老师的圈、划、加点(old = 那个话题结束时已经淡了的) */
  marks: { k: (typeof LINE_MARKS)[number]; text: string; box: Box; old?: true }[];
  /** 孩子的笔 */
  ink: [number, number][][];
}
/** 一张照片最多带多少以前的记号(多的留最近的) */
const PAST_MARKS_MAX = 60;
const PAST_INK_MAX = 400;

/** 话题的先后:日期,再是话题 id 的时刻和序号(<HHMM>-<n>) */
const threadKey = (date: string, thread: string): string => {
  const m = /^(\d{4})-(\d+)$/.exec(thread);
  return `${date} ${m ? `${m[1]} ${m[2].padStart(6, '0')}` : thread}`;
};

/**
 * 这几张照片(captures 里的,相对 workspace 根)上别的话题留下的记号,照话题的先后叠起来;键是照片的 src,没有记号的不给。
 * mine = 现在这个话题(它自己的不算,在它之后的也不算);没有(还没进门)= 别的都算。只看同一科、同一册的页。以前的话题读一遍
 */
export async function homeworkPast(ws: Workspace, book: PhotoBook, srcs: readonly string[], mine: { date: string; thread: string } | null): Promise<Record<string, HomeworkPast>> {
  const want = new Set(srcs.filter((src) => captureDay(ws, src)));
  if (!want.size) return {};
  const first = [...want].map((src) => captureDay(ws, src)!.day).sort()[0];
  const upTo = mine ? threadKey(mine.date, mine.thread) : null;
  const found: { key: string; lesson: Lesson }[] = [];
  for (const name of Object.keys(ws.config.tutors).filter((n) => (canonicalSubject(ws.config.tutors[n].subject) ?? n) === book.subject)) {
    const dir = join(ws.dirs.conversations, name);
    for (const f of await readdir(dir).catch(() => [] as string[])) {
      const m = /^(\d{4}-\d{2}-\d{2})\.(.+)\.lesson\.json$/.exec(f);
      if (!m || m[1] < first) continue;
      const key = threadKey(m[1], m[2]);
      if (upTo && key >= upTo) continue;
      const raw = await readFile(join(dir, f), 'utf8').catch(() => '');
      let parsed;
      try { parsed = raw ? LessonSchema.safeParse(JSON.parse(raw)) : null; } catch { parsed = null; }
      if (parsed?.success) found.push({ key, lesson: parsed.data });
    }
  }
  found.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const out: Record<string, HomeworkPast> = {};
  const of = (src: string): HomeworkPast => (out[src] ??= { marks: [], ink: [] });
  for (const { lesson } of found) {
    for (const p of lesson.pages) {
      if (p.kind !== 'photo' || !p.day || p.title !== book.title) continue;
      const fresh = markFresh(lesson, p);
      p.photos.forEach((ph, i) => {
        if (!want.has(ph.src)) return;
        const [, top, , bottom] = photoSheetBox(p.photos, i, p.day, p.origin, p.cardRuns);
        p.teacher.marks.forEach((mk, j) => {
          const cy = (mk.box[1] + mk.box[3]) / 2;
          if (!(LINE_MARKS as readonly string[]).includes(mk.k) || cy < top || cy > bottom) return;
          of(ph.src).marks.push({ k: mk.k as HomeworkPast['marks'][number]['k'], text: mk.text, box: [mk.box[0], mk.box[1] - top, mk.box[2], mk.box[3] - top], ...(fresh[j] ? {} : { old: true as const }) });
        });
        for (const st of p.kid.ink) {
          const y = st[0]?.[1];
          if (y === undefined || y < top || y > bottom) continue;
          of(ph.src).ink.push(st.map(([x, yy]) => [x, yy - top] as [number, number]));
        }
      });
    }
  }
  for (const [src, v] of Object.entries(out)) {
    if (!v.marks.length && !v.ink.length) delete out[src];
    else out[src] = { marks: v.marks.slice(-PAST_MARKS_MAX), ink: v.ink.slice(-PAST_INK_MAX) };
  }
  return out;
}

/** 导出:选的那几天,一张照片一页;不是 jpeg 的跳过(skipped 几张) */
export async function homeworkPdf(book: PhotoBook, days: readonly string[]): Promise<{ pdf: Buffer; pages: number; skipped: number }> {
  const images: Buffer[] = [];
  let skipped = 0;
  for (const day of [...new Set(days)].filter((d) => DATE_RE.test(d)).sort()) {
    for (const name of await homeworkPhotos(book.dir, book.subject, day)) {
      const file = await homeworkFile(book.dir, book.subject, day, name);
      const buf = file ? await readFile(file).catch(() => null) : null;
      if (buf && jpegInfo(buf)) images.push(buf);
      else skipped++;
    }
  }
  return { pdf: jpegPdf(images), pages: images.length, skipped };
}

/** 导出的文件名:「作业本-数学-11月20日至11月23日.pdf」 */
export function homeworkPdfName(book: PhotoBook, days: readonly string[]): string {
  const d = [...days].sort();
  const span = !d.length ? '' : d.length === 1 ? `-${dayTitle(d[0])}` : `-${dayTitle(d[0])}至${dayTitle(d[d.length - 1])}`;
  return `${book.title}-${basename(book.subject)}${span}.pdf`;
}
