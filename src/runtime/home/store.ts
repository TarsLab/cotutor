/** 按老师、activity 和材料列出孩子能打开的册和小课堂。进门时重新校验归属和可用性。 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { BUNDLE_ID_RE, HOME_TILES, bookLessonKey, canonicalSubject, canLearn, learnedView, learnedWhy, tutorTiles, type Workspace, type Activity, type ActivityRun, type HomeVia, type MessageVia } from '../../schema/index.ts';
import { activityKey, canResume, resumableThreads } from '../resume.ts';
import { previewOf } from '../journal/preview.ts';
import { readLesson } from '../journal/lesson-store.ts';
import { lessonPage } from '../../board/lesson.ts';
import { BOOK_TOC, bookCut, bookSheets } from '../../chalk/index.ts';
import { localDate } from '../../shared/time.ts';
import { activityFile, lectureActivity, listActivities } from '../activities.ts';
import { lintActivity, resolveParams } from '../activity.ts';
import { activityLook, homeSheetNumber, type KidCover, type KidHomeButton, type KidHomeTile, type KidHomeLearned, type KidHomeLive } from './home.ts';
import { readIndex } from '../journal/store.ts';
import { bakeSoon, readLecture } from '../lecture.ts';
import { listWorkbooks, readWorkbook } from '../../memory/workbook.ts';
import { bookShelf, tutorBooks } from '../../memory/textbook-shelf.ts';
import { coverText, readCover, shelfCover } from '../../memory/textbook-cover.ts';
import { homeworkFile, latestHomework } from '../../memory/homework.ts';
import { photoBook } from '../homework.ts';
import { bookIndex } from '../../memory/textbook-pdf.ts';
import { bookLesson } from '../../board/lesson-fit.ts';
import { lastSpot } from '../journal/book-last.ts';
import { readLearned } from '../../memory/learned.ts';
import { recentCourses } from '../../memory/courseware.ts';
import { courseAt } from '../courseware.ts';
import { photoCoverKey } from './photo-cover.ts';

/** 孩子端能不能用这个 activity:文件在、检查没有「要改」(提醒不算);用不了 → null */
export async function usableActivity(ws: Workspace, tutor: string, name: string): Promise<Activity | null> {
  const text = await readFile(activityFile(ws.root, tutor, name), 'utf8').catch(() => null);
  if (text === null) return null;
  const { activity, issues } = lintActivity(text, { fileName: name });
  return issues.some((i) => i.level === 'fix') ? null : activity;
}

type Shelf = Awaited<ReturnType<typeof tutorBooks>>;

/** 只有教材文件存在才出入口。PDF 的索引按需读取。 */
export async function bookReady(ws: Workspace, tutor: string, now: Date): Promise<boolean> {
  return Boolean((await tutorBooks(ws, tutor, now)).active);
}

/** 首页先给册名和已存封面，没画过的由孩子端空闲时画 PDF 第一页。 */
async function bookCover(ws: Workspace, tutor: string, book: string): Promise<KidCover> {
  const subject = canonicalSubject(ws.config.tutors[tutor]?.subject);
  const [original, art] = await Promise.all([
    readCover(ws.paths.textbooks, join(ws.root, '.cotutor', 'covers'), book),
    shelfCover(ws.root, ws.paths.textbooks, book),
  ]);
  const url = '/api/kid/textbook/cover?b=' + encodeURIComponent(book);
  return { kind: 'book', book, ...coverText(book, subject ?? null),
    ...(original ? { image: url + '&v=' + original.key } : {}),
    ...(art ? { shelfImage: url + '&shelf=' + art.key } : {}) };
}

/** 这位老师可用的照片册；多个 activity 同名的册只列一次。 */
export async function photoBookNames(ws: Workspace, tutor: string): Promise<string[]> {
  const names = new Set<string>();
  for (const ref of await listActivities(join(ws.root, 'agents'), tutor)) {
    const act = await usableActivity(ws, tutor, ref.name);
    if (act?.base === 'homework') names.add(photoBook(ws, tutor, act.book).title);
  }
  return [...names];
}

/** 照片册的封面:最近的一张照片(裁好、缩好的那张,./photo-cover.ts)和那天(一张都没有就只有字) */
async function homeworkCover(ws: Workspace, tutor: string, name?: string): Promise<KidCover> {
  const { dir, subject, title } = photoBook(ws, tutor, name);
  const last = await latestHomework(dir, subject);
  const file = last && await homeworkFile(dir, subject, last.day, last.name);
  const got = file && await photoCoverKey(ws, file, last.day, last.name);
  if (!last || !got) return { kind: 'homework', title, subject };
  const q = new URLSearchParams({ tutor, book: title, day: last.day, f: last.name, v: got.key });
  return { kind: 'homework', title, subject, image: `/api/kid/homework/cover?${q}`, day: last.day };
}

/** 还没有课本时给家长的一句(家长端首页、doctor) */
export function noBookNote(subject: string | null | undefined): string {
  const sub = canonicalSubject(subject);
  return `还没有这学期的${sub ?? '这一科'}课本。`;
}

/** 孩子端点得进去的 activity:用得了(usableActivity),铺课本的还要有课本(bookReady) */
async function openableActivity(ws: Workspace, tutor: string, name: string, now: Date): Promise<Activity | null> {
  const act = await usableActivity(ws, tutor, name);
  return act && (act.base !== 'textbook' || (await bookReady(ws, tutor, now))) ? act : null;
}

/** 新放的一册头一回要拆整册 PDF，首页不等它，拆完的下一轮再出方砖 */
const LEARNED_WAIT = 400;
// 「学到这儿」是学校进度。另取本册上次翻到的篇目，查目录的方式和 lessonOpen 一致。
// 只查在学册，和进度合用一次索引。今天能续的话题（包括停在目录的）优先于这枚书签。
async function homeBookPlace(ws: Workspace, file: string, progress: boolean, bookmark: boolean) {
  const spot = bookmark ? await lastSpot(ws, file) : null;
  if (!progress && !spot) return {};
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<null>(done => { timer = setTimeout(done, LEARNED_WAIT, null); });
  const index = await Promise.race([bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file).catch(() => null), late]);
  clearTimeout(timer);
  if (!index) return {};
  const back = spot && (!spot.source || spot.source === index.sha256) ? bookLesson(index, spot.entry ?? spot.title) : null;
  const cut = back && spot?.view ? bookCut(index.pages) : 0;
  const last = back?.entry ? {
    book: file, lesson: back.title, entry: bookLessonKey(back.entry),
    ...(spot?.view && homeSheetNumber(bookSheets(back.pages, undefined, cut).map(s => s.top), cut, spot.view)),
  } : null;
  let learned: KidHomeLearned | null = null;
  if (progress && canLearn(index)) {
    const at = learnedView(index, await readLearned(ws.root, index.sha256!).catch(() => ({ line: null })));
    learned = { line: at && { title: at.title, what: at.what, printed: at.printed, why: learnedWhy(at) } };
  }
  return { ...(last ? { last } : {}), ...(learned ? { learned } : {}) };
}

type HomeEntry = Extract<KidHomeButton, { kind: 'start' }> | KidHomeTile;

/** 给册入口补上可以接着学的话题。索引按老师读一次，预览按话题读一次。 */
async function fillLive(ws: Workspace, tutor: string, now: Date, entries: Map<HomeEntry, string>): Promise<void> {
  if (!entries.size) return;
  const date = localDate(now);
  const index = await readIndex(ws, tutor, date).catch(() => null);
  if (!index) return;
  const matches = await resumableThreads(ws, index, now, new Set(entries.values()));
  // 照片册和课本续着只挂书签，课本另报续到哪一课。课件用第一张许可页作封面，续页只报原页号。
  const photoBooks = new Set([...entries].filter(([entry]) => entry.cover?.kind === 'homework').map(([, key]) => key));
  const live = new Map<string, KidHomeLive>();
  for (const [key, { thread, photo }] of matches) {
    if (photoBooks.has(key)) { live.set(key, { thread, image: null }); continue; }
    const lesson = await readLesson(ws, tutor, date, thread);
    const page = lessonPage(lesson);
    if (page?.kind === 'courseware') {
      live.set(key, { thread, image: null, lesson: '第 ' + courseAt(page, lesson) + ' 页' });
      continue;
    }
    if (page?.kind === 'book') {
      live.set(key, { thread, image: null, ...(page.title !== BOOK_TOC ? {
        lesson: page.title, entry: page.entry, ...homeSheetNumber(page.notebook?.tops, page.cut, lesson.view, lesson.look),
      } : {}) });
      continue;
    }
    const pv = await previewOf(ws, tutor, date, thread);
    const image = pv ? `/api/kid/conversations/${tutor}/preview?thread=${encodeURIComponent(thread)}&date=${date}&v=${pv.mtime}` : photo ? `/api/kid/image?p=${encodeURIComponent(photo)}` : null;
    live.set(key, { thread, image });
  }
  for (const [entry, key] of entries) {
    const match = live.get(key);
    if (match) entry.live = match;
  }
}

export function tutorOrder(ws: Workspace): string[] {
  const names = Object.keys(ws.config.tutors);
  return [...new Set([...(ws.config.kid.tutorOrder ?? []).filter(n => names.includes(n)), ...names])];
}

/** 学科唯一对应一位可见的老师时自动展示；归属不明确的课由家长选择。 */
export async function homeLectures(ws: Workspace) {
  const dirs = await Promise.all([ws.dirs.bundles, ws.dirs.lectures].map(dir => readdir(dir, { withFileTypes: true }).catch(() => [])));
  const ids = new Set(dirs.flat().filter(e => e.isDirectory() && BUNDLE_ID_RE.test(e.name)).map(e => e.name));
  const lessons = [];
  for (const id of [...ids].sort()) {
    const lesson = await readLecture(ws, id);
    if (!lesson) continue;
    const subject = canonicalSubject(lesson.subject);
    const matches = Object.entries(ws.config.tutors).filter(([, t]) => t.enabled && !t.hidden && subject && canonicalSubject(t.subject) === subject);
    const overrides = ws.config.kid.lectures;
    const owner = overrides && Object.hasOwn(overrides, id) ? overrides[id] : matches.length === 1 && matches[0][0];
    lessons.push({ lesson, owner });
  }
  return lessons;
}

/** 家长只能把课放到能打开它的老师页。用于下拉框和保存时的复查。 */
export async function parentLectureChoices(ws: Workspace, now: Date) {
  const lectures = await homeLectures(ws);
  const rows = lectures.map(({ lesson, owner }) => ({ id: lesson.id, title: lesson.title, subject: lesson.subject, owner, tutors: [] as string[] }));
  if (!rows.length) return rows;
  const books = await homeWorkbooks(ws);
  for (const tutor of tutorOrder(ws)) {
    const config = ws.config.tutors[tutor];
    if (!config.enabled || config.hidden) continue;
    const names = new Set((await listActivities(join(ws.root, 'agents'), tutor)).map(ref => ref.name));
    const fallback = await lectureActivity(ws.root, tutor);
    const available = new Map<string, Activity>();
    for (const name of new Set(lectures.map(({ lesson }) => lesson.activity ?? fallback))) {
      if (!name || !names.has(name)) continue;
      const act = await openableActivity(ws, tutor, name, now);
      if (act) available.set(name, act);
    }
    lectures.forEach(({ lesson }, i) => {
      const act = available.get(lesson.activity ?? fallback ?? '');
      if (act && lectureParams(act, lesson, books, config.subject)) rows[i].tutors.push(tutor);
    });
  }
  return rows;
}

async function homeWorkbooks(ws: Workspace) {
  const books = [];
  for (const name of await listWorkbooks(ws.paths.workbooks)) {
    const r = await readWorkbook(ws.paths.workbooks, name);
    if ('wb' in r) books.push({ name, subject: r.wb.subject, title: r.wb.title });
  }
  return books;
}

/** 家长端选归属、孩子端列材料和进门共用，册名照这位老师的参数名填。 */
function lectureParams(act: Activity, lesson: { workbook?: string }, books: Awaited<ReturnType<typeof homeWorkbooks>>, subject: string | undefined) {
  const param = act.params.find(p => p.type === '练习册');
  if (lesson.workbook && (act.base !== 'workbook' || !param)) return null;
  const supplied = lesson.workbook && param ? { [param.name]: lesson.workbook } : {};
  const params = resolveParams(act, supplied);
  if (params.issues.length) return null;
  if (act.base === 'workbook' && (!param || !books.some(b => b.name === params.values[param.name] && b.subject === canonicalSubject(subject)))) return null;
  return params.values;
}

type ResolvedVia =
  | { kind: 'activity'; label: string; activity: string; params: ActivityRun['params']; textbook?: string }
  | { kind: 'lecture'; label: string; bundle: string; activity: ActivityRun };

async function tutorEntries(ws: Workspace, tutor: string, now: Date, books: Awaited<ReturnType<typeof homeWorkbooks>>, lectures: Awaited<ReturnType<typeof homeLectures>>, preview: boolean, shelf?: Shelf) {
  const buttons: KidHomeButton[] = [];
  const tiles: KidHomeTile[] = [];
  const routes = new Map<string, ResolvedVia>();
  const live = new Map<HomeEntry, string>();
  let album = false;
  const config = ws.config.tutors[tutor];
  const refs = await listActivities(join(ws.root, 'agents'), tutor);
  const defaultLecture = lectures.some(({ lesson, owner }) => owner === tutor && !lesson.activity) ? await lectureActivity(ws.root, tutor) : null;
  for (const { name } of refs) {
    const act = await usableActivity(ws, tutor, name);
    if (!act) continue;
    if (act.base === 'textbook') shelf ??= await tutorBooks(ws, tutor, now);
    const look = activityLook(act);
    const add = (entry: HomeEntry, raw: Record<string, string>, textbook?: string) => {
      const params = resolveParams(act, raw);
      if (params.issues.length) return;
      routes.set(entry.id, { kind: 'activity', label: entry.label, activity: name, params: params.values, ...(textbook ? { textbook } : {}) });
      if (canResume(act)) live.set(entry, activityKey({ name, params: params.values }, textbook ? { base: act.base, book: textbook } : act));
      if ('kind' in entry) buttons.push(entry); else tiles.push(entry);
    };
    if (act.base === 'courseware') {
      if (name !== '看课件') continue;
      album = ws.config.kid.coursewareAlbum !== false;
      for (const c of await recentCourses(ws, tutor)) {
        const image = '/api/kid/courseware/thumb?' + new URLSearchParams({ id: c.id, tutor, p: String(c.pages[0]), v: c.revision });
        add({ kind: 'start', id: 'courseware/' + c.id, label: c.name, courseware: c.id, ...look, cover: { kind: 'courseware', image } }, { 课件: c.id });
      }
      continue;
    }
    const tile = HOME_TILES.find(t => t.activity === name);
    if (tile && tutorTiles(config).includes(tile.id) && act.base !== 'lecture' && act.base !== 'workbook') {
      if (act.base === 'textbook') {
        for (const { file, label } of shelf!.choices) {
          const cover = preview ? await bookCover(ws, tutor, file) : undefined;
          if (file === shelf!.active) add({ id: tile.id, label: name, ...look, cover }, {}, file);
          else add({ kind: 'start', id: 'textbook/' + tile.id + '/' + encodeURIComponent(file), label, ...look, cover }, {}, file);
        }
      } else {
        const cover = preview && act.base === 'homework' ? await homeworkCover(ws, tutor, act.book) : undefined;
        add({ id: tile.id, label: name, ...look, cover }, {});
      }
    } else if (!tile && act.base === 'homework') {
      const cover = preview ? await homeworkCover(ws, tutor, act.book) : undefined;
      add({ kind: 'start', id: 'activity/' + name, label: act.book ?? name, ...look, cover }, {});
    } else if (act.base === 'workbook') {
      const param = act.params.find(p => p.type === '练习册');
      if (param) for (const book of books.filter(b => b.subject === canonicalSubject(config.subject))) {
        add({ kind: 'start', id: 'workbook/' + encodeURIComponent(name) + '/' + encodeURIComponent(book.name), label: book.title, workbook: book.name, ...look, cover: { kind: 'workbook', image: '/api/kid/workbook/image?w=' + encodeURIComponent(book.name) + '&p=1' } }, { [param.name]: book.name });
      }
    }
    if (act.base === 'textbook' && !shelf?.active) continue;
    for (const { lesson, owner } of lectures) {
      if (owner !== tutor || (lesson.activity ?? defaultLecture) !== name) continue;
      const params = lectureParams(act, lesson, books, config.subject);
      if (!params) continue;
      const id = 'lecture/' + lesson.id;
      routes.set(id, { kind: 'lecture', label: lesson.title, bundle: lesson.id, activity: { name, params } });
      buttons.push({ kind: 'lecture', id, label: lesson.title, title: lesson.title, bundle: lesson.id, ms: lesson.clock.total, ...(lesson.video ? { video: true } : {}), ...look });
      if (preview && !lesson.video && !lesson.baked) bakeSoon(ws.dirs.bundles, lesson.id);
    }
  }
  tiles.sort((a, b) => HOME_TILES.findIndex(t => t.id === a.id) - HOME_TILES.findIndex(t => t.id === b.id));
  if (preview) await fillLive(ws, tutor, now, live);
  return { buttons, tiles, routes, album };
}

export async function activityEntries(ws: Workspace, tutor: string) {
  const config = ws.config.tutors[tutor];
  if (!config?.enabled || config.hidden) return [];
  const [books, lessons] = await Promise.all([homeWorkbooks(ws), homeLectures(ws)]);
  const { routes } = await tutorEntries(ws, tutor, new Date(), books, lessons, false);
  return [...routes.values()].map(r => ({
    activity: r.kind === 'lecture' ? r.activity.name : r.activity,
    kind: r.kind, label: r.label,
    params: Object.fromEntries(Object.entries(r.kind === 'lecture' ? r.activity.params : r.params).map(([k, v]) => [k, String(v)])),
  }));
}

export async function kidHomeView(ws: Workspace, now: Date, preview = true) {
  const [books, lessons] = await Promise.all([homeWorkbooks(ws), homeLectures(ws)]);
  const pages = [];
  const shelf = await bookShelf(ws, now);
  for (const tutor of tutorOrder(ws)) {
    const t = ws.config.tutors[tutor];
    if (!t.enabled || t.hidden) continue;
    const booksOf = shelf(tutor);
    const { buttons, tiles, album } = await tutorEntries(ws, tutor, now, books, lessons, preview, booksOf);
    const bookmark = tiles.some(b => b.cover?.kind === 'book') && ![...tiles, ...buttons].some(b => b.base === 'textbook' && 'live' in b && b.live);
    const place = preview && booksOf.active ? await homeBookPlace(ws, booksOf.active, tutorTiles(t).includes('learned'), bookmark) : {};
    pages.push({ tutor, buttons, tiles, ...(album ? { album } : {}), ...place });
  }
  return pages;
}

export async function resolveVia(ws: Workspace, tutor: string, via: HomeVia, now = new Date()): Promise<ResolvedVia | null> {
  const config = ws.config.tutors[tutor];
  if (!config?.enabled || config.hidden) return null;
  const books = via.button.startsWith('workbook/') || via.button.startsWith('lecture/') ? await homeWorkbooks(ws) : [];
  const lectures = via.button.startsWith('lecture/') ? await homeLectures(ws) : [];
  const entry = (await tutorEntries(ws, tutor, now, books, lectures, false)).routes.get(via.button);
  // 常驻「课本」的 id 不变，若轮询间隙家长换了在学，不把旧封面带到新册。
  if (via.book && (entry?.kind !== 'activity' || entry.textbook !== via.book)) return null;
  return entry ?? null;
}

export function messageVia(via: HomeVia, entry: ResolvedVia): MessageVia {
  return { button: via.button, label: entry.label };
}
