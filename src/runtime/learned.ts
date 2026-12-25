/**
 * 「学到这儿」的线索从哪来，老师按哪条线判断学过没有。规则在 src/schema/learned.ts，存在 src/memory/learned.ts。
 * 线索四种:得了勋章的题认到题，语文作业照片和按课听写认到课，孩子亲口说学过照他说的。翻页、听朗读、听讲解、跟着做但没得勋章都不算。
 * 记线索是附带的事:读不到课本、对不上题就不记，不能让批改、认字、听写跟着失败。
 */
import { basename, dirname, join } from 'node:path';
import {
  canLearn, canonicalSubject, learnedSpots, learnedView, learnedWhy, lessonEnd, pickBookZones, spotPlace,
  type BookIndex, type BookLesson, type LearnedClue, type LearnedPlace, type LearnedSpot, type Workspace, type ZonePage,
} from '../schema/index.ts';
import { findLesson } from '../chalk/index.ts';
import { noteClue, readLearned } from '../memory/learned.ts';
import { bookIndex } from '../memory/textbook-pdf.ts';
import { bookTitle, tutorBooks, volume } from '../memory/textbook-shelf.ts';
import { bookWordTables, lessonOfRow } from '../memory/textbook-words.ts';
import { bookZones } from '../memory/textbook-zones.ts';
import { readWords, type WordsRecord } from '../scenes/photo-words/store.ts';
import { localDate } from '../shared/time.ts';

const cacheOf = (ws: Workspace) => join(ws.root, '.cotutor', 'textbooks');

/** 这位老师在学的那一册，认得出目录和页码才有线 */
export async function learnedBook(ws: Workspace, tutor: string, now: Date): Promise<{ file: string; index: BookIndex } | null> {
  const file = (await tutorBooks(ws, tutor, now)).active;
  const index = file && await bookIndex(ws.paths.textbooks, cacheOf(ws), file).catch(() => null);
  return index && canLearn(index) ? { file, index } : null;
}

/** 这几页上能停线的题。多读后一页，跨页的题才知道停在哪一截 */
export async function spotsOn(ws: Workspace, index: BookIndex, pages: readonly number[]): Promise<LearnedSpot[]> {
  const all = index.pages.map(p => p.n).filter(n => pages.includes(n) || pages.includes(n - 1));
  const zones = await bookZones(ws.paths.textbooks, cacheOf(ws), index, all);
  return learnedSpots(all.flatMap(n => pickBookZones(index, zones, [n]).pages)).filter(s => pages.includes(s.page));
}

type Clue = Pick<LearnedClue, 'by' | 'place'>;
async function note(ws: Workspace, index: BookIndex, { by, place }: Clue, when: Date): Promise<void> {
  if (canLearn(index)) await noteClue(ws.root, index, { by, place, at: when.toISOString(), on: localDate(when) });
}
const quiet = (work: Promise<unknown>): Promise<void> => work.then(() => undefined, () => undefined);

/** 一道题得了勋章、盖了印:线到这道题下面 */
export function noteMedal(ws: Workspace, index: BookIndex, page: number, zone: string, now: Date): Promise<void> {
  return quiet((async () => {
    // 跨页的题停在后一页的末一截
    const spots = await spotsOn(ws, index, [page, page + 1]);
    const spot = spots.find(s => s.ids.includes(zone)) ?? await continued(ws, index, page, zone, spots);
    if (spot) await note(ws, index, { by: 'medal', place: spotPlace(spot) }, now);
  })());
}
async function continued(ws: Workspace, index: BookIndex, page: number, zone: string, spots: readonly LearnedSpot[]) {
  const next = pickBookZones(index, await bookZones(ws.paths.textbooks, cacheOf(ws), index, [page + 1]), [page + 1]).pages.flatMap(p => p.zones);
  const tail = next.find(z => z.cont === zone);
  return tail && spots.find(s => s.ids.includes(tail.id));
}

/** 照片字太少认不出课；一课的写字表至少对上这么多个字、这么大一份才算 */
const PHOTO_CHARS = 15, ROW_CHARS = 4, ROW_SHARE = .7;
/** 语文作业照片写的是哪一课:认出来的字和书后写字表一课一课地对，对上好几课取最靠后的 */
export function lessonOfPhoto(index: BookIndex, words: Pick<WordsRecord, 'items' | 'lines' | 'full'>): BookLesson | null {
  const chars = new Set([...words.items, ...words.lines ?? []].map(x => x.text).concat(words.full).join('').match(/\p{Script=Han}/gu));
  if (chars.size < PHOTO_CHARS) return null;
  let last: BookLesson | null = null;
  for (const row of bookWordTables(index).zi?.rows ?? []) {
    const hit = row.words.filter(c => chars.has(c)).length;
    if (hit < ROW_CHARS || hit / row.words.length < ROW_SHARE) continue;
    const entry = rowLesson(index, row);
    if (entry && (!last || entry.pages[1] > last.pages[1])) last = entry;
  }
  return last;
}
const rowLesson = (index: BookIndex, row: { garden?: boolean; lesson: string; sec: string | null; no: string }) =>
  row.garden ? index.lessons.find(l => l.title === row.lesson) : lessonOfRow(index.lessons, row.sec, row.no);

/** 语文作业照片认完字以后。按拍的那天算，补认旧照片不当成今天的事 */
export function noteHomework(ws: Workspace, tutor: string, photo: string, now: Date): Promise<void> {
  return quiet((async () => {
    const m = /^(\d{2})(\d{2})-/.exec(basename(photo)), day = basename(dirname(photo));
    if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(day) || canonicalSubject(ws.config.tutors[tutor]?.subject) !== '语文') return;
    const words = await readWords(join(ws.root, photo));
    const book = words?.state === 'done' ? await learnedBook(ws, tutor, now) : null;
    const entry = words && book?.index.layout === 'prose' ? lessonOfPhoto(book.index, words) : null;
    if (book && entry) await note(ws, book.index, { by: 'homework', place: lessonEnd(entry) }, new Date(`${day}T${m[1]}:${m[2]}:00`));
  })());
}

/** 交上来的一次听写里要看的几样。听写自成一块，外面不引它的类型 */
interface Written { lang?: 'en'; book?: { file?: string; table: 'ci' | 'zi'; key: string }; words: readonly unknown[]; first: readonly ({ chars: readonly { strokes: readonly unknown[] }[] } | null)[] }
/** 按课听写交了:至少写了一半的词 */
export function noteDictation(ws: Workspace, s: Written, now: Date): Promise<void> {
  return quiet((async () => {
    const at = s.lang !== 'en' && s.book?.file ? s.book : null;
    const wrote = s.first.filter(a => a?.chars.some(c => c.strokes.length)).length;
    if (!at || wrote * 2 < s.words.length) return;
    const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), at.file!);
    const row = index && bookWordTables(index)[at.table]?.rows.find(r => r.key === at.key);
    const entry = row && rowLesson(index, row);
    if (entry) await note(ws, index, { by: 'dictation', place: lessonEnd(entry) }, now);
  })());
}

/** 老师回报的一条「《课名》哪道题」落在哪。对不上回 null */
export async function saidPlace(ws: Workspace, index: BookIndex, item: string): Promise<LearnedPlace | null> {
  const m = /^《([^》]+)》\s*(.*)$/.exec(item.trim());
  const entry = findLesson(index.lessons, m?.[1] ?? item);
  if (!entry || entry.kind === 'other') return null;
  const ask = (m?.[2] ?? '').replace(/[\s。.]/g, '');
  if (!ask) return lessonEnd(entry);
  const spots = await spotsOn(ws, index, index.pages.map(p => p.n).filter(n => entry.pages[0] <= n && n <= entry.pages[1]));
  const name = (s: LearnedSpot) => s.label.replace(/\s/g, '');
  const same = spots.filter(s => name(s) === ask), hits = same.length ? same : spots.filter(s => name(s).endsWith(ask));
  return hits.length === 1 ? spotPlace(hits[0]) : null;
}

/** 孩子亲口说学过。file 是这个话题的课本，作业本用在学的那一册。回没认出来的几条，给家长端提醒 */
export async function noteSaid(ws: Workspace, file: string, items: readonly string[], when: Date): Promise<string[]> {
  const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), file).catch(() => null);
  if (!index || !canLearn(index)) return [];
  const missed: string[] = [];
  for (const item of items) {
    const place = await saidPlace(ws, index, item).catch(() => null);
    if (place) await quiet(note(ws, index, { by: 'said', place }, when)); else missed.push(item);
  }
  return missed;
}

/** 学到哪一处为止。换到下一册以后，同版更早的册整册算学过 */
export type Through = Pick<LearnedPlace, 'page' | 'y'>;
const WHOLE: Through = { page: Infinity, y: 1000 };
export async function learnedThrough(ws: Workspace, active: string | null, file: string, index: BookIndex | undefined): Promise<Through | null> {
  if (active && isEarlier(active, file)) return WHOLE;
  return index?.sha256 && canLearn(index) ? (await readLearned(ws.root, index.sha256)).line?.place ?? null : null;
}
export function isEarlier(active: string, file: string): boolean {
  const now = volume(active), v = volume(file);
  return Boolean(now.term) && v.edition === now.edition && v.order < now.order;
}

/** 上下文包的 learned 一行:哪一册学到哪、看什么知道的 */
export async function learnedLine(ws: Workspace, active: string | null, file: string, index: BookIndex | undefined): Promise<string> {
  const title = `《${index?.title ?? bookTitle(file)}》`;
  if (active && isEarlier(active, file)) return title + '是以前的册，整册学过。';
  const state = index?.sha256 && canLearn(index) ? await readLearned(ws.root, index.sha256) : null;
  const at = state && index && learnedView(index, state);
  if (!at) return title + '还没有线，学到哪还不知道。';
  return `${title}学到${at.title ? '〈' + at.title + '〉' : ''}${at.printed ? '第' + at.printed : 'PDF第' + at.page}页${at.what === '整课' ? '，整课学完' : at.what ?? ''}（${learnedWhy(at, '孩子')}）。`;
}

/** 分块里这一页排在线下面的块，同页的题也分得清 */
export const belowLine = (sheet: ZonePage | undefined, through: Through): Set<string> =>
  new Set(sheet?.page === through.page ? learnedSpots([sheet]).filter(s => s.top >= through.y).flatMap(s => s.ids) : []);
