/**
 * 孩子端改「学到这儿」的那一页用的接口。规则在 src/schema/learned.ts，页面在 src/ui/kid/learned.ts。
 * GET /api/kid/learned?tutor= 回这位老师在学那册的每页尺寸、课名、目录、能停线的题和现在的线。只读，不开话题，也不改上次翻到哪。
 * 加 line=1 只回 {file,line}，平时看课本画线用。家长关了方砖，课本里也不画。
 * PUT 同一地址，body {source,page,zone?} 把线改到这道题下面，没有 zone 就是这一页的页底，回 {line}。
 * 打开以后换了册回 409，封面、目录这些没印页码的页回 400。两台设备先后改，后按的算。
 */
import type { Workspace } from '../../schema/index.ts';
import { LearnedChangeSchema, learnedCourses, learnedView, learnedWhy, lessonEnd, spotPlace, tutorTiles, type BookIndex, type Learned, type LearnedPlace } from '../../schema/index.ts';
import { bookPageAt, bookSheets, bookCut } from '../../chalk/index.ts';
import { readLearned, setLearned } from '../../memory/learned.ts';
import { learnedBook, spotsOn } from '../../runtime/learned.ts';
import { lastSpot } from '../../runtime/journal/book-last.ts';
import { localDate } from '../../shared/time.ts';
import type { RouteResult } from './app.ts';

/** 孩子端画线、写依据要的几样 */
export function kidLine(index: BookIndex, state: Learned) {
  const at = learnedView(index, state);
  return at && { page: at.page, y: at.y, printed: at.printed, title: at.title, what: at.what, why: learnedWhy(at) };
}

/** 还没有线时打开在哪:最近翻到的那一页，一次都没翻过是目录 */
async function lastPage(ws: Workspace, file: string, index: BookIndex, toc: number): Promise<number> {
  const last = await lastSpot(ws, file);
  if (!last || (last.source && last.source !== index.sha256)) return toc;
  const lesson = index.lessons.find(l => last.entry ? `${l.title}@${l.pages[0]}` === last.entry : l.title === last.title);
  if (!lesson) return toc;
  const pages = index.pages.filter(p => lesson.pages[0] <= p.n && p.n <= lesson.pages[1]);
  return last.view ? bookPageAt(bookSheets(pages, undefined, bookCut(index.pages)), (last.view[1] + last.view[3]) / 2) ?? lesson.pages[0] : lesson.pages[0];
}

export async function learnedRoute(ws: Workspace, method: string, q: URLSearchParams, body: unknown, now: Date): Promise<RouteResult> {
  const tutor = q.get('tutor') ?? '';
  if (method !== 'GET' && method !== 'PUT') return { status: 405, json: { error: 'method_not_allowed' } };
  const book = ws.config.tutors[tutor] ? await learnedBook(ws, tutor, now) : null;
  if (!book) return { status: 404, json: { error: 'not_found' } };
  const { file, index } = book, source = index.sha256!;
  if (method === 'PUT') {
    const change = LearnedChangeSchema.safeParse(body);
    if (!change.success) return { status: 400, json: { error: 'bad_request' } };
    const { page, zone } = change.data;
    if (change.data.source !== source) return { status: 409, json: { error: 'book_changed' } };
    if (!((index.pages.find(p => p.n === page)?.printed ?? 0) > 0)) return { status: 400, json: { error: 'no_page_number' } };
    let place: LearnedPlace;
    if (zone) {
      const spot = (await spotsOn(ws, index, [page])).find(s => s.zone === zone);
      if (!spot) return { status: 400, json: { error: 'no_such_zone' } };
      place = spotPlace(spot);
    } else {
      // 页底正好是一课的最后，就是这一课学完了
      const done = learnedCourses(index).filter(l => l.pages[1] === page).map(lessonEnd).filter(p => p.y === 1000).at(-1);
      place = done ?? { page, y: 1000 };
    }
    return { status: 200, json: { line: kidLine(index, await setLearned(ws.root, source, place, localDate(now), now)) } };
  }
  const line = kidLine(index, await readLearned(ws.root, source));
  if (q.has('line')) return { status: 200, cacheControl: 'no-store', json: { file, line: tutorTiles(ws.config.tutors[tutor]).includes('learned') ? line : null } };
  const cut = bookCut(index.pages), full = bookSheets(index.pages), seen = bookSheets(index.pages, undefined, cut);
  const courses = learnedCourses(index);
  return { status: 200, cacheControl: 'no-store', json: {
    file, source, cut,
    // top、h 是裁掉页底以后的长条，full 是整页高。页宽都是 1000
    pages: index.pages.map((p, i) => ({ n: p.n, top: seen[i].top, h: seen[i].height, full: full[i].height, printed: (p.printed ?? 0) > 0 ? p.printed : null })),
    courses: courses.map(l => ({ title: l.title, page: l.pages[0] })),
    toc: index.lessons.flatMap(l => {
      if (!l.toc) return [];
      const at = index.pages.findIndex(p => p.n === l.toc!.n);
      return at < 0 ? [] : [{ title: l.title, on: l.toc.n, box: l.toc.box.map(v => Math.round(v * seen[at].s)), page: l.pages[0] }];
    }),
    open: await lastPage(ws, file, index, index.lessons.find(l => l.toc)?.toc!.n ?? courses[0].pages[0]),
    spots: (await spotsOn(ws, index, index.pages.map(p => p.n))).map(({ page, zone, label, top, bottom, y }) => ({ page, zone, label, top, bottom, y })),
    line,
  } };
}
