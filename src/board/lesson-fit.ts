/**
 * 讲稿里的动作落到页上(纯函数,runner 在流式与定稿时都过一遍):老师写的是页上印的字,应用照页的文字层找到它在哪。
 *  - 翻 课名 / 翻 目录:照课本目录找到这一课铺哪几页;翻 白纸:加一张白纸页(有了就回到它),这节课铺着照片册时是回到册末拍照的那张白纸;翻 作业(今天):回到孩子拍的照片页(作业本);
 *    翻 小课堂:回到那堂课;翻 练习册(或册名):回到铺过的那一册。
 *    作业本是一整本连着滚的一页(老的在上):在作业本上「翻 11月20日」「翻 今天」就是窗移到那一天(落成「看」);在别的页上翻回作业本
 *  - 看 第 3 题 / 例 2 / 原话…:照这一页的分块(课本是这一课挑好的分块文件,src/schema/zones.ts)找到那一块的框(src/chalk/kit/book.ts 的 bookTarget);照片页还认「第 2 张」「第 2 张第 3 题」,练习册「第 2 页」「第 2 页第 3 题」;
 *    作业本上「第 2 张」是今天的第 2 张,以前那天的写「11月20日第 2 张」「11月20日第 2 张第 3 题」,「11月20日」是那一天的第一张
 *  - 看 0:19–0:30 / 0:19 / 课里的一句原话(小课堂页):放那一段,对齐到句(src/board/lecture.ts 的 lectureRange);只写起点放到那一句的末尾
 *  - 圈、划、加点、遮、盖 字词:照字找到框;先在「看」着的那一块里找(找不到的那一处不做)。
 *    圈的框连着字头上的拼音(圈住整个字块,不切拼音那一行);划一句跨了行就一行一截;一句里圈、划、加点最多做 3 处,多写的给家长记一句
 *  - 写、摆:落进「看」着的那道题的白纸条。照片册里写字没指定题时可以贴在当前照片下面。白纸页上整页就是一条。
 *    写的只有汉字、8 个字以内的弹田字格浮层(src/board/lesson.ts 的 hanziRows),不用先看
 *  - 擦、请:照写的做
 *  - 建议:数学课本上只认交题的这一个小问，一轮至多标出一个现有的按钮。
 *  - 气泡:语文认字或园地当前组，数学本轮交的小问或讲解。定稿取第一个有效气泡，已有气泡就不再标建议。
 *  - 演示:作业本上只认本轮给老师的可演示序号，一节讲稿至多选一道。
 * 页的文字层:课本是 PDF 的文字层(src/memory/textbook-index.ts);照片是认字认出的行和题,换成课本的样子(src/chalk/kit/photo.ts);
 * 练习册是 workbook.json 里排版时记下的行和题(src/chalk/kit/workbook.ts);小课堂是每一句的起点与原话;白纸没有。
 * 一节里的动作照先后一个一个落(先翻再看,看的是新的那一页),落不了的记一句给家长(why),动作本身留在讲稿上、不带 do。
 */
import { BOOK_MAX_PAGES, BOOK_STANDARD_PAGES, BOOK_TOC, bookCut, bookFind, bookReadTexts, bookSheets, courseSheets, bookSpot, bookTarget, bookView, findLesson, lessonName, lendSounds, literacyLabel, literacySounds, photoBookPage, workbookLayer, zoneBlocks, type BookBlock, type BookSheet, type FindPrefer, type PhotoText } from '../chalk/index.ts';
import { HOMEWORK_TITLE, LECTURE_PAGE, bookLessonKey, bookPartPage, pickBookZones, LOOK_ROWS_MAX, PHOTO_PAGE, WHITE_PAGE, type BoardSection, type BubbleAct, type GuideTarget, type BookIndex, type BookLesson, type BookPage, type BookZones, type Box, type Lesson, type LessonAct, type LineAct, type PageSource, type Workbook, type ZonePage } from '../schema/index.ts';
import { actParts } from './acts.ts';
import { isQuestion } from './presentation.ts';
import { photoQuestionId } from '../shared/photo-box.ts';
import { clockLabel, lectureRange, parseClock, type LectureClock } from './lecture.ts';
import { dayTitle, hanziRows, homeworkPaper, lessonPage, lessonStep, photoDay, photoGaps, practiceKey, sameHomeworkCard } from './lesson.ts';
import { appendHomeworkCard } from './card-run.ts';
import { photoWindow } from './photo-strip.ts';

/** 一课或目录铺哪几页。认不出时返回 null，同名课文的标题带编号。 */
export function bookLesson(index: BookIndex, name: string | BookLesson | null): { title: string; pages: BookPage[]; entry?: BookLesson } | null {
  if (!name || name === BOOK_TOC) return index.toc.length ? { title: BOOK_TOC, pages: index.pages.filter((p) => index.toc.includes(p.n)) } : null;
  // 一上第 5 课的 k 是矢量字形。旧书签存的是缺字的课名或目录键。
  if (index.sha === 'e00717adad51e15a' && (name === 'gh@37' || name === 'gh')) name = 'gkh@37';
  const l = typeof name !== 'string' ? name : name.includes('@') ? index.lessons.find((e) => bookLessonKey(e) === name) : findLesson(index.lessons, name);
  const limit = index.layout === 'math' ? BOOK_MAX_PAGES : BOOK_STANDARD_PAGES;
  return l ? { title: lessonName(index.lessons, l), pages: index.pages.filter((p) => p.n >= l.pages[0] && p.n <= l.pages[1]).slice(0, limit), entry: l } : null;
}

/** 只有旧版实际用过的铺页上限，才可能是截短的数学单元。 */
export const oldMathPageCount = (count: number) => count === 13 || count === 18;

/** 续课和旧录像只接受从单元首页起，按原顺序铺满旧上限的整段。 */
export function oldMathPrefix(saved: readonly number[], full: readonly number[]): boolean {
  return oldMathPageCount(saved.length) && full.length > saved.length && saved.every((n, i) => n === full[i]);
}

/** 课本做底:这一册的文件名、索引与分块(规则出的、vault 里改好的;src/memory/textbook-zones.ts) */
export interface LessonBook { file: string; index: BookIndex; zones: BookZones }

export type LessonPhotoText = PhotoText & { needsSections?: true; questionsPending?: true; mathReview?: 'partial' | 'supplemented' };

/** 只供本轮讲稿落动作，随课保存的气泡里没有备课。编号按教材中的讲法顺序。 */
export type GuideOption = {
  slot: number; target: GuideTarget; actions: BubbleAct['actions']; peek: boolean;
  shortOnly?: 'peek' | 'hint'; hintStop?: string; peekStop?: string;
};

/** 页的文字层从哪来:这一科的课本(没有课本的 activity 是 null)、照片页上每张认出的字(照片的路径 → 认出的;还没认出来的没有) */
export interface LessonSource {
  book: LessonBook | null;
  /** 教材的 prose 版式并不限于语文，认字时还要核对这一科。 */
  bookSubject?: string | null;
  /** 点「学过的课文」只听口头回顾。流式首句就可能带翻页动作，要和定稿一起拦。 */
  recallOnly?: true;
  practiceHelp?: { base: string; key: string; hint: boolean; next: 'hint' | 'example' | null; automatic: boolean; holdHelp?: true };
  /** 本轮按教材版本、题目和播放位置核过的讲解所在页。 */
  guidePage?: string;
  guideOptions?: GuideOption[];
  /** 语文只在当前课、当前题组给片段。没打开讲解时，必须明确指定编号。 */
  garden?: { base: string; choices: string[] };
  examples?: { slot: number; name: string; printed: number }[];
  course?: { n: number; text: PhotoText };
  cards?: { tutor: string; thread: string; job: string; question?: string; place?: typeof appendHomeworkCard; readings: (char: string, word: string) => string[] };
  photos?: Readonly<Record<string, LessonPhotoText>>;
  /** 小课堂页的那堂课(src/runtime/lecture.ts 读的):每一句的起点、段长、原话;读不出来、没有小课堂是 null */
  lecture?: { bundle: string; clock: Pick<LectureClock, 'segments' | 'total'> } | null;
  /** 这节课铺过的练习册(名字 → 读出来的那一册;src/memory/workbook.ts);读不出来的没有 */
  workbooks?: Readonly<Record<string, Workbook>>;
}

/** 「看」小课堂:「0:19–0:30」「0:19」(放到那一句的末尾),或课里一句原话的一截(放那一句);对齐到句 */
export function lectureTarget(clock: Pick<LectureClock, 'segments' | 'total'>, what: string): { label: string; at: [number, number] } | null {
  const t = what.trim();
  const m = /^(\d{1,2}(?::\d{2}){1,2})\s*(?:(?:[–—~～]|-|到|至)+\s*(\d{1,2}(?::\d{2}){1,2}))?$/.exec(t);
  let r: { start: number; end: number } | null = null;
  if (m) {
    const from = parseClock(m[1]);
    const to = m[2] ? parseClock(m[2]) : undefined;
    if (from === null || to === null) return null;
    r = lectureRange(clock, from, to);
  } else {
    const bare = (x: string): string => x.replace(/[\s,，。.!！?？、;；:：「」『』“”"']/g, '');
    const want = bare(t);
    const seg = want ? clock.segments.find((x) => bare(x.line ?? '').includes(want)) : undefined;
    if (seg) r = { start: seg.start, end: seg.start + seg.len };
  }
  return r ? { label: `${clockLabel(r.start)}–${clockLabel(r.end)}`, at: [r.start, r.end] } : null;
}

/** 一课(或目录)当一页铺:页的样子(老师的一层、孩子的一层由 lessonStep 补) */
export function bookPageOf(book: Pick<LessonBook, 'file' | 'index'>, name: string | BookLesson | null): Extract<PageSource, { kind: 'book' }> | null {
  const at = bookLesson(book.index, name);
  if (!at || !at.pages.length) return null;
  const { entry, pages } = at;
  const cut = bookCut(book.index.pages);
  return { id: `${book.file}#${at.title}`, kind: 'book', src: book.file, title: at.title, pages: pages.map((p) => p.n),
    ...(entry && book.index.layout === 'math' && book.index.sha256
      ? { notebook: { source: book.index.sha256, tops: bookSheets(pages, undefined, cut).map(s => s.top) } } : {}),
    ...(entry ? { entry: bookLessonKey(entry) } : {}), ...(entry?.part ? { startY: r1(entry.part.top * pages[0].h / pages[0].w) } : {}),
    cut, layout: book.index.layout, pick: book.index.layout === 'prose' };
}

/** 认字栏整组点读和页面借音从同一册、同一份识字表分块取字。 */
function literacyTable(book: Pick<LessonBook, 'index' | 'zones'>, entry?: BookLesson) {
  const at = bookLesson(book.index, '识字表');
  if (!at?.entry || !at.pages.length || at.entry === entry) return;
  const pages = at.pages.map(p => bookPartPage(p, at.entry));
  const zones = pickBookZones(book.index, book.zones, pages.map(p => p.n), at.entry).pages;
  return { pages, blocks: zoneBlocks(pages, zones, book.index.layout) };
}

/** 随课认字栏只借整组相同的识字表。合篇里的单首古诗没有课号，须先找回所属课。 */
export function characterGroup(book: LessonBook, entry: BookLesson | undefined, chars: string[]) {
  const table = literacyTable(book, entry);
  if (!table) return;
  const groups = bookReadTexts(table.pages, table.blocks).filter(g => g.list === '识字表' && g.label);
  const lesson = entry?.parent ? book.index.lessons.find(l => l.title === entry.parent &&
    l.pages[0] <= entry.pages[0] && l.pages[1] >= entry.pages[1]) : entry;
  const label = lesson && literacyLabel(Object.fromEntries(groups.map(g => [g.label!, true])), lesson);
  const matches = groups.filter(g => (!label || g.label === label) &&
    g.sents.length === chars.length && g.sents.every((c, i) => c === chars[i]));
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * 语文课本里没印拼音的字借读音(BookChar 的 say,src/chalk/kit/book.ts 的 lendSounds):这一册识字表读回来的组,写字表、词语表的组照叫法借,
 * 一课的正文照这一课在识字表的那一组借、再借这一课别处印的。孩子端的文字层(田字格的拼音)和点读(写字表只印汉字的组)用同一份。没有识字表就只借这一课别处印的
 */
export function lentPages(book: { index: BookIndex; zones: BookZones }, pages: BookPage[], zones: ZonePage[], entry: BookLesson | undefined): BookPage[] {
  if (book.index.layout !== 'prose') return pages;
  const table = literacyTable(book, entry);
  const list = table ? literacySounds(table.pages, table.blocks) : {};
  return lendSounds(pages, zoneBlocks(pages, zones, book.index.layout), list, entry ? literacyLabel(list, entry) : null);
}

/** 白纸页(一节课只有一张,翻回来原来摆的都在) */
export const whitePage = (): PageSource => ({ id: WHITE_PAGE, kind: 'white', title: WHITE_PAGE, pick: false });

/** 一页的文字层:几页(课本的 PDF 页、照片一张一页)、在场景里的位置、分好的块;白纸、对不上的课本是空的 */
export function pageText(p: PageSource, src: LessonSource): { pages: BookPage[]; sheets: BookSheet[]; blocks: BookBlock[]; zones: ZonePage[]; pendingQuestionPages?: number[] } {
  if (p.kind === 'book') {
    if (!src.book || p.src !== src.book.file) return { pages: [], sheets: [], blocks: [], zones: [] };
    const entry = bookLesson(src.book.index, p.entry ?? p.title)?.entry;
    const pages = src.book.index.pages.filter((x) => p.pages.includes(x.n)).map((pg) => bookPartPage(pg, entry));
    const zones = pickBookZones(src.book.index, src.book.zones, p.pages, entry).pages;
    return { pages, sheets: bookSheets(pages, undefined, p.cut), blocks: zoneBlocks(pages, zones, p.layout), zones };
  }
  if (p.kind === 'photo') {
    const layers = p.photos.map((ph, i) => photoBookPage(i + 1, ph, src.photos?.[ph.src] ?? null));
    const pages = layers.map((x) => x.page);
    const pendingQuestionPages = p.photos.flatMap((ph, i) => {
      const text = src.photos?.[ph.src];
      return !text || text.questionsPending ? [i + 1] : [];
    });
    return { pages, sheets: bookSheets(pages, undefined, 0, photoGaps(p.photos, p.day, p.cardRuns), p.origin), blocks: layers.flatMap((x) => x.blocks), zones: [], pendingQuestionPages };
  }
  if (p.kind === 'courseware') {
    const layers = p.sheets.map(s => photoBookPage(s.n, s, src.course?.n === s.n ? src.course.text : null));
    return { pages: layers.map(x => x.page), sheets: courseSheets(p.sheets), blocks: layers.flatMap(x => x.blocks), zones: [] };
  }
  if (p.kind === 'workbook') {
    const wb = src.workbooks?.[p.src];
    if (!wb) return { pages: [], sheets: [], blocks: [], zones: [] };
    const layer = workbookLayer(wb);
    return { ...layer, sheets: bookSheets(layer.pages) };
  }
  return { pages: [], sheets: [], blocks: [], zones: [] };
}

/** 照片页上的「第 2 张」「第 2 张第 3 题」,练习册上的「第 2 页」「第 2 页第 3 题」 */
const SHEET = { 张: /^第?(\d+)张(?:照片)?的?(.*)$/, 页: /^第?(\d+)页(?:的?第?(\d{1,2})题)?$/ } as const;

type PhotoPage = Extract<PageSource, { kind: 'photo' }>;

/** 照片可按栏目和号找题。省略的栏或张数只有一种可能才移动，课本、练习册仍按自己的分块规则找。 */
function photoBlockTarget(t: ReturnType<typeof pageText>, what: string, sheet?: number, prefer?: FindPrefer) {
  const id = photoQuestionId(what);
  if (!id) return sheet === undefined ? bookTarget(t.pages, t.sheets, t.blocks, what, prefer) : null;
  const blocks = t.blocks.filter(b => (sheet === undefined || b.area?.n === sheet) && b.no === Number(id.no) && (!id.section || b.head === id.section + '部分'));
  if (blocks.length !== 1) return null;
  // 同张可能还会流出另一栏的 4，没指明张数时别张也可能有 C4。
  const unfinished = t.pendingQuestionPages?.filter(n => sheet === undefined || n === sheet);
  if (unfinished?.some(n => !id.section || n !== blocks[0].area?.n)) return null;
  return bookTarget(t.pages, t.sheets, blocks, '第' + id.no + '题');
}

/** 作业本里每一张:哪天拍的、是那天的第几张(从 1 起)、给老师看的名字(今天的「第2张」,以前的「11月20日第2张」) */
export function homeworkLabels(p: PhotoPage): { day: string; k: number; label: string }[] {
  const today = p.day ?? '';
  const seen = new Map<string, number>();
  return p.photos.map((ph) => {
    const day = photoDay(ph, today);
    const k = (seen.get(day) ?? 0) + 1;
    seen.set(day, k);
    return { day, k, label: day === today ? `第${k}张` : `${dayTitle(day)}第${k}张` };
  });
}

/** 作业本里说的是哪一天:「今天」、「11月20日」、「2026-11-20」;这本里没有那天 = null */
function homeworkDay(p: PhotoPage, name: string): string | null {
  const t = name.replace(/\s/g, '');
  if (t === '今天' || t === PHOTO_PAGE) return p.day ?? null;
  const days = [...new Set([...p.photos.map((ph) => photoDay(ph, p.day ?? '')), ...(p.cardRuns ?? []).map(r => r.day)])];
  return days.find((d) => d === t || dayTitle(d) === t) ?? null;
}

/** 作业本上「看」:「11月20日」(那天的第一张)、「第 2 张」(今天的)、「11月20日第 2 张」、「…第 3 题」;别的同课本 */
function homeworkTarget(p: PhotoPage, t: ReturnType<typeof pageText>, what: string, prefer?: FindPrefer): { label: string; box: Box; rows?: Box[] } | null {
  const w = what.replace(/\s/g, '');
  const m = /^(今天|\d{1,2}月\d{1,2}日|\d{4}-\d{2}-\d{2})?的?(?:第?(\d+)张(?:照片)?的?(.*))?$/.exec(w);
  if (!m || (!m[1] && !m[2])) return photoBlockTarget(t, what, undefined, prefer);
  const day = m[1] ? homeworkDay(p, m[1]) : (p.day ?? null);
  if (!day) return null;
  if (!m[2] && p.day && p.cardRuns?.some(r => r.day === day && !r.after)) {
    const first = homeworkPaper(p.photos, p.day, p.origin, p.cardRuns).cards.find(c => c.card.day === day);
    if (first) return { label: day === p.day ? '今天' : dayTitle(day), box: first.box };
  }
  const labels = homeworkLabels(p);
  const i = labels.findIndex((x) => x.day === day && x.k === (m[2] ? Number(m[2]) : 1));
  const sh = i >= 0 ? t.sheets.find((x) => x.n === i + 1) : undefined;
  if (!sh) return null;
  const name = m[2] ? labels[i].label : day === p.day ? '今天' : dayTitle(day);
  if (!m[3]) return { label: name, box: [0, sh.top, 1000, sh.top + sh.height] };
  const hit = photoBlockTarget(t, m[3], i + 1);
  return hit ? { label: `${name}${hit.label}`, box: hit.box, rows: hit.rows } : null;
}

/** 窗停下来的那一块说成一句(给老师的「孩子在看」):照片页「第 1 张:第 3 题」;作业本带哪天(「11月20日第 1 张:第 3 题」),窗在最后那张白纸上说白纸 */
export function photoView(p: PhotoPage, t: ReturnType<typeof pageText>, box: Box): string {
  const said = bookView(t.pages, t.sheets, t.blocks, box, '张');
  if (!p.day) return said;
  const visible = p.cardRuns?.length ? homeworkPaper(p.photos, p.day, p.origin, p.cardRuns).cards.filter(({ box: b }) =>
    b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]) : [];
  const words = visible.length ? '问过的字：' + visible.slice(0, 24).map(({ card: c }) => [c.char, c.reading, c.word].filter(Boolean).join('／')).join('、') : '';
  const labels = homeworkLabels(p);
  const shown = t.sheets.filter((s) => s.top < box[3] && s.top + s.height > box[1]).map((s) => labels[s.n - 1]).filter(Boolean);
  const rest = said.replace(/^第 [\d–]+ 张:?/, '').replace(/^空白处$/, '');
  if (!shown.length) return words || (p.cardRuns?.some(r => r.day === p.day) ? p.title + '的空白处' : `${p.title}最后那张白纸(拍照的地方)`);
  const days = [...new Set(shown.map((x) => x.day))];
  const where = days.length > 1 ? `${shown[0].label}到${shown[shown.length - 1].label}` : shown.length > 1 ? `${shown[0].label}–${shown[shown.length - 1].k}张` : shown[0].label;
  return [where, rest, words].filter(Boolean).join(':');
}

/** 「看」照片页、练习册:第几张(页)、第几张(页)的第几题;别的同课本 */
function photoTarget(t: ReturnType<typeof pageText>, what: string, unit: keyof typeof SHEET = '张', prefer?: FindPrefer): { label: string; box: Box; rows?: Box[] } | null {
  const m = SHEET[unit].exec(what.replace(/\s/g, ''));
  if (!m) return unit === '张' ? photoBlockTarget(t, what, undefined, prefer) : bookTarget(t.pages, t.sheets, t.blocks, what, prefer);
  const n = Number(m[1]), sh = t.sheets.find((x) => x.n === n);
  if (!sh) return null;
  if (!m[2]) return { label: `第${n}${unit}`, box: [0, sh.top, 1000, sh.top + sh.height] };
  const hit = unit === '张' ? photoBlockTarget(t, m[2], n) : bookTarget(t.pages, t.sheets, t.blocks.filter((b) => b.area?.n === n), `第${m[2]}题`);
  return hit ? { label: `第${n}${unit}${hit.label}`, box: hit.box, rows: hit.rows } : null;
}

/** 翻到哪:白纸、照片页(作业、照片)、课本的一课或目录 */
function turnTo(l: Lesson, name: string, src: LessonSource): { page: PageSource } | { why: string } {
  const hwBook = l.pages.find((x): x is Extract<typeof x, { kind: 'photo' }> => x.kind === 'photo' && Boolean(x.day));
  if (name === WHITE_PAGE || name === '白板' || name === '白纸页') {
    // 照片册的课里,上下文包和 activity 管册末拍照的那张叫「白纸」,老师照着写 [[翻 白纸]] 是让孩子去拍照。
    // 另开的白纸页上没有拍照钮、也没有回册上的入口,孩子困在一张空白页上(2026-12-05 检查作业实测),所以回到册上:从别的页翻回来,舞台把窗停在拍照处
    if (hwBook) {
      const { teacher: _t, kid: _k, open: _o, ...page } = hwBook;
      return { page };
    }
    return { page: whitePage() };
  }
  if (name === LECTURE_PAGE || name === '课' || name === '视频') {
    const p = l.pages.find((x) => x.kind === 'lecture');
    if (!p) return { why: '这节课没有小课堂' };
    const { teacher: _t, kid: _k, open: _o, ...page } = p;
    return { page };
  }
  // 作业本的一天(「11月20日」「2026-11-20」)也是回到作业本那一页
  if (name === PHOTO_PAGE || name === '照片' || name === '作业照片' || name === '今天' || (hwBook && (name === hwBook.title || homeworkDay(hwBook, name)))) {
    const p = l.pages.find((x) => x.kind === 'photo');
    if (!p) return { why: '孩子还没拍照片,没有照片页可翻' };
    const { teacher: _t, kid: _k, open: _o, ...page } = p;
    return { page };
  }
  const wb = l.pages.find((x) => x.kind === 'workbook' && (name === '练习册' || name === x.title || name === x.src));
  if (wb) {
    const { teacher: _t, kid: _k, open: _o, ...page } = wb;
    return { page };
  }
  if (!src.book) return { why: `这节课没有课本,翻不了「${name}」(能翻的:白纸、作业${l.pages.some((x) => x.kind === 'workbook') ? '、练习册' : ''})` };
  const current = lessonPage(l);
  const unit = name === '语文园地' && current?.kind === 'book' && current.src === src.book.file
    ? bookLesson(src.book.index, current.entry ?? current.title)?.entry?.unit : null;
  const garden = unit ? src.book.index.lessons.find((x) => x.unit === unit && /^语文园地[一二三四五六七八九]?$/.test(x.title)) : null;
  const page = bookPageOf(src.book, garden ?? (name === BOOK_TOC ? null : name));
  return page ? { page } : { why: `课本里没有「${name}」这一课` };
}

/**
 * 看、圈、划、加点、遮、盖找一段原文,页上有好几处时先找哪儿(FindPrefer):
 * 这一节里老师刚看过的那一块(窗正要移过去);没看过就孩子的窗停在的地方,再是以前看过的那一块;都不在,照片从最新拍的那张往前找。
 * 这一节里看过 = look 换了(lessonStep 每看一次换一个新的);start 是这一节落动作之前的状态
 */
function findPrefer(l: Lesson, start: Lesson, photo: boolean): FindPrefer {
  if (l.look && l.look !== start.look) return { near: [l.look.box], latest: photo };
  const view = l.view ? (photo ? photoWindow(l.viewSpace ?? null, l.view) : l.view) : null;
  return { near: [view, l.look?.box ?? null].filter((b): b is Box => b !== null), latest: photo };
}

/** 末页是拍照入口。老师在照片册上「翻 白纸」后写字，仍贴在刚讲的题或眼前这张下面。
 * 没有对应题框时用整张照片。今天还没拍时，不能凭空在以前的作业上写。 */
function photoWriteAnchor(p: PhotoPage, before: Lesson): { label: string; box: Box } | undefined {
  if (!p.day) return;
  const boxes = homeworkPaper(p.photos, p.day, p.origin, p.cardRuns).boxes;
  const labels = homeworkLabels(p);
  const today = (i: number) => labels[i].day === p.day;
  const view = before.at === p.id && before.view ? photoWindow(before.viewSpace ?? null, before.view) : null;
  const look = before.at === p.id && !before.look?.card ? before.look : null;
  const visible = (b: Box) => !view || (b[1] < view[3] && b[3] > view[1]);
  if (look && visible(look.box)) {
    const i = boxes.findIndex((b, i) => today(i) && look.box[1] >= b[1] && look.box[3] <= b[3]);
    // 刚拍完时「第几张」的看框只含页顶，整张的板书仍要在照片底下。
    if (i >= 0) return { label: look.label, box: labels[i].label === look.label ? boxes[i] : look.box };
  }
  let best = -1, overlap = 0;
  boxes.forEach((b, i) => {
    if (!today(i)) return;
    const height = view ? Math.max(0, Math.min(view[3], b[3]) - Math.max(view[1], b[1])) : 0;
    if (height >= overlap) { best = i; overlap = height; }
  });
  if (best >= 0) return { label: labels[best].label, box: boxes[best] };
}

/** 一个动作落到页上;落不了回 why(给家长的一句)。start = 这一节落动作之前的状态(findPrefer) */
export function fitAct(l: Lesson, a: LineAct, src: LessonSource, start: Lesson = l): { do: LessonAct; why?: string } | { why: string; do?: undefined } {
  let parts;
  try { parts = actParts(a); } catch (e) { return { why: e instanceof Error ? e.message : String(e) }; }
  if (parts.name === '翻') {
    // 作业本上翻到一天:作业本是连着滚的一整本,翻一天就是窗移到那一天
    const cur = lessonPage(l);
    if (cur?.kind === 'photo' && cur.day && homeworkDay(cur, parts.lesson)) {
      const hit = homeworkTarget(cur, pageText(cur, src), parts.lesson);
      if (hit) return { do: { k: '看', label: hit.label, box: hit.box } };
    }
    if (cur?.kind === 'courseware') return { why: '课件由孩子在目录里选页，指一页用「看 第几页」' };
    const r = turnTo(l, parts.lesson, src);
    return 'page' in r ? { do: { k: '翻', page: r.page } } : { why: r.why };
  }
  const p = lessonPage(l);
  if (!p) return { why: '页上还没有东西' };
  const q = l.practice, offer = src.practiceHelp;
  const practice = offer && p.kind === 'book' && p.layout === 'math' && p.notebook && q &&
    p.id === offer.base && practiceKey(q) === offer.key;
  const garden = p.kind === 'book' && p.layout === 'prose' && src.bookSubject === '语文' &&
    src.garden?.base === p.id ? src.garden : undefined;
  switch (parts.name) {
    case '气泡': {
      if (p.kind !== 'book' || p.title === BOOK_TOC) return { why: '气泡只放在课本的一课里' };
      if (parts.char) {
        if (src.bookSubject !== '语文' || p.layout !== 'prose') return { why: '认字气泡只在语文课本上用' };
      } else if (!garden && (p.layout !== 'math' || (!practice && src.guidePage !== p.id))) {
        return { why: '这一轮没有可选的随书讲解' };
      } else if (parts.slot) {
        const option = src.guideOptions?.find(t => t.slot === parts.slot);
        if (!option || (parts.peek && !option.peek) || (practice && (q.zone !== option.target.id ||
            q.page !== option.target.page || q.start !== option.target.origin))) return { why: '这一轮没有这段讲法' };
        // 孩子说清只看到哪一步时，由老师选方法，播放长度按孩子的要求。未指定长度照老师的选择。
        const peek = option.shortOnly ? option.shortOnly === 'peek' : parts.peek;
        const actions = parts.actions.filter(a => option.actions.includes(a) && (!peek || a === '给点提示'));
        if (!actions.some(a => a !== '再听一遍')) return { why: '这段讲法没有这项操作' };
        return { do: { k: '气泡', text: parts.text, actions, target: { ...option.target, ...(peek ? { peek: true } : {}) } } };
      } else if (garden) {
        const actions = parts.actions.filter(a => garden.choices.includes(a));
        if (!actions.length) return { why: '这一轮没有这项操作，请按园地当前组指定讲法' };
        return { do: { k: '气泡', text: parts.text, actions } };
      } else if (practice && !parts.actions.some(a => a === '讲一讲' || (a === '给点提示' && offer.hint))) {
        return { why: '这几个动作在当前小问上都用不了' };
      }
      const { name: k, slot, peek, ...fields } = parts;
      return { do: { k, ...fields } };
    }
    case '建议': {
      if (!practice) return { why: '这一轮没有正在试做的数学小问' };
      if (parts.help !== offer.next) return { why: '这一步不建议播放这段讲解' };
      return { do: { k: '建议', key: offer.key, help: parts.help } };
    }
    case '演示': {
      if (p.kind !== 'photo' || !p.day) return { why: '课本例题只在作业本上演示' };
      const { slot } = parts;
      const example = src.examples?.find(e => e.slot === slot);
      if (!example) return { why: '这一轮没有这个序号的可演示例题' };
      return { do: { k: '演示', slot, name: example.name, printed: example.printed } };
    }
    case '字卡': {
      if (p.kind !== 'photo' || !p.day || !src.cards) return { why: '字卡只摆在头上写了 cards: pinyin 的 activity 的当天照片册上' };
      const { char, reading, word } = parts;
      const question = src.cards.question?.replace(/[「」“”『』\s]/gu, '') || '';
      const hasPointer = p.kid.picked.length > 0 || !!p.kid.rings?.length;
      const empty = !p.photos.length && !p.cardRuns?.length && !hasPointer;
      const unclear = /^(?:老师[，,、]?)?(?:这|那)(?:个|一)字/u.test(question) && !question.includes(char);
      if ((empty && unclear) || (word && question.includes('的' + char) && !question.includes(word))
        || (empty && word && question.includes(char) && !question.includes(word))) return { why: '孩子还没指清这个字或提问里的词' };
      const readings = src.cards.readings(char, word);
      if (readings.length !== 1 || readings[0] !== reading) return { why: '提问词和读音尚未核对，请先问清' };
      const { tutor, thread, job } = src.cards;
      const card = { char, reading, word, tutor, thread, job, day: p.day };
      const existing = p.cardRuns?.flatMap(r => r.cards).find(c => sameHomeworkCard(c, card));
      if (existing) return { do: { k: '字卡', card: existing } };
      const after = p.photos.filter(ph => photoDay(ph, p.day!) === p.day).at(-1)?.src ?? null;
      const previous = p.cardRuns?.find(r => r.day === p.day && r.after === after);
      return { do: { k: '字卡', card, run: (src.cards.place ?? appendHomeworkCard)(previous, after, card) } };
    }
    case '看': {
      if (p.kind === 'white') return { why: '白纸页上没有可看的,直接摆、写' };
      if (p.kind === 'lecture') {
        const c = src.lecture && src.lecture.bundle === p.bundle ? src.lecture.clock : null;
        if (!c) return { why: `小课堂《${p.title}》读不出来,放不了` };
        const hit = lectureTarget(c, parts.target);
        return hit ? { do: { k: '看', label: hit.label, box: [0, 0, 0, 0], at: hit.at } } : { why: `「${parts.target}」在小课堂《${p.title}》里找不到(写 0:19–0:30,或课里一句原话)` };
      }
      const t = pageText(p, src);
      const prefer = findPrefer(l, start, p.kind === 'photo');
      const hit = p.kind === 'photo' ? (p.day ? homeworkTarget(p, t, parts.target, prefer) : photoTarget(t, parts.target, '张', prefer)) : p.kind === 'workbook' || p.kind === 'courseware' ? photoTarget(t, parts.target, '页', prefer) : bookTarget(t.pages, t.sheets, t.blocks, parts.target, prefer);
      return hit ? { do: { k: '看', label: hit.label, box: hit.box, ...(hit.rows?.length ? { rows: hit.rows.slice(0, LOOK_ROWS_MAX) } : {}) } } : { why: `「${parts.target}」在《${p.title}》里找不到${p.kind === 'photo' ? '(照片上认出的题要能确定到一道，同号题请注明哪一张、哪一栏)' : ''}` };
    }
    case '圈':
    case '划':
    case '加点':
    case '遮':
    case '盖': {
      if (p.kind === 'lecture') return { why: `小课堂上${parts.name}不了:请孩子停住了自己画` };
      const t = pageText(p, src);
      const prefer = findPrefer(l, start, p.kind === 'photo');
      const name = parts.name;
      // 已经指了某张照片时，没认出词也不能挪去旧照片上圈同一个词。
      const focus = p.kind === 'photo' && l.look !== start.look && l.look?.box;
      const pages = focus ? t.pages.filter((_, i) => t.sheets[i].top < focus[3] && t.sheets[i].top + t.sheets[i].height > focus[1]) : t.pages;
      const spots = parts.spots.flatMap((text): { text: string; box: Box }[] => {
        if (name === '遮' || name === '盖') { const box = bookFind(pages, t.sheets, text, prefer); return box ? [{ text, box }] : []; }
        const hit = bookSpot(pages, t.sheets, text, prefer);
        if (!hit) return [];
        if (name === '划' || (name === '圈' && hit.rows.length > 1 && /[A-Za-z]/.test(text))) return hit.rows.map((box) => ({ text, box }));
        const [x1, y1, x2, y2] = hit.box;
        // 拼音印在字的正上方,大约一个字高(同舞台的「遮」)
        return [{ text, box: name === '圈' && hit.py ? [x1, r1(y1 - (y2 - y1) * 0.95), x2, y2] : hit.box }];
      });
      const lost = parts.spots.filter((text) => !spots.some((s) => s.text === text));
      const why = [
        ...(lost.length ? [`${name}的「${lost.join('」「')}」在《${p.title}》里找不到`] : []),
        ...(parts.over?.length ? [`一句最多${name} ${parts.spots.length} 处,「${parts.over.join('」「')}」没做`] : []),
      ].join(';');
      if (!spots.length) return { why };
      return { do: { k: name, spots }, ...(why ? { why } : {}) };
    }
    case '写':
    case '摆':
      if (p.kind === 'lecture') return { why: `小课堂上${parts.name}不了:[[翻 白纸]] 再${parts.name}` };
      if (parts.name === '写' && p.kind === 'photo' && p.day && !hanziRows(parts.text) &&
        (!l.look || (p.title === HOMEWORK_TITLE && !l.strip && l.look === start.look && !l.look.card))) {
        const anchor = photoWriteAnchor(p, start);
        if (anchor) return { do: { k: '写', text: parts.text, size: parts.size, anchor } };
        return { why: '今天还没拍照片，请先拍一张，再看题写字' };
      }
      if (!l.look && p.kind !== 'white' && !(parts.name === '写' && hanziRows(parts.text))) return { why: `${parts.name}要先「看」一道题(白纸条贴着那道题的下沿),或 [[翻 白纸]]` };
      return { do: parts.name === '写' ? { k: '写', text: parts.text, size: parts.size } : { k: '摆', kit: parts.kit, params: parts.params, size: parts.size } };
    case '擦':
      return { do: { k: '擦', all: parts.all } };
    case '请': {
      // 点字只在能点的页上(数学的课本、照片上点的是数和算式,不弹)
      const ops = p.pick ? parts.ops : parts.ops.filter((o) => o !== '点');
      return ops.length ? { do: { k: '请', ops }, ...(ops.length < parts.ops.length ? { why: `《${p.title}》上不能点字` } : {}) } : { why: `《${p.title}》上不能点字` };
    }
  }
}

/** 一串动作照先后落;回落好的(带 do 的)、到这里时这节课的样子、落不了的那几句 */
export function fitActs(l: Lesson, acts: readonly LineAct[], src: LessonSource, start: Lesson = l): { acts: LineAct[]; lesson: Lesson; why: string[] } {
  const why: string[] = [];
  let offered = false, suggested = false, bubbled = false;
  let s = l;
  let beforeWhite = start, missedPhoto = false;
  const out = acts.map((a) => {
    const { do: _old, ...bare } = a;
    if (a.name === '气泡' && bubbled) {
      why.push(`[[气泡 ${a.arg}]] 没做:一轮只出一个气泡`);
      return bare;
    }
    if (a.name === '建议' && suggested) {
      why.push(`[[建议 ${a.arg}]] 没做:一轮只建议一次`);
      return bare;
    }
    if (a.name === '演示' && offered) {
      why.push(`[[演示 ${a.arg}]] 没做:一轮只演示一道课本例题`);
      return bare;
    }
    if (missedPhoto && ['写', '摆', '圈', '划', '加点', '盖', '遮'].includes(a.name)) {
      why.push(`[[${a.name} ${a.arg}]] 没做:刚才指定的位置没找到`);
      return bare;
    }
    const r = fitAct(s, bare, src, a.name === '写' ? beforeWhite : start);
    // 说错了第几张不能在另一张上画。只报题号时，题框还没认出也能凭原文圈词。
    if (a.name === '看' && lessonPage(s)?.kind === 'photo') missedPhoto = !r.do && /\d+\s*张/.test(a.arg);
    if (!r.do) { why.push(`[[${a.name}${a.arg ? ` ${a.arg}` : ''}]] 没做:${r.why}`); return bare; }
    if (r.why) why.push(`[[${a.name}${a.arg ? ` ${a.arg}` : ''}]] 做了一部分:${r.why}`);
    if (r.do.k === '建议') suggested = true;
    if (r.do.k === '气泡') bubbled = true;
    if (r.do.k === '演示') offered = true;
    if (r.do.k === '翻') {
      missedPhoto = false;
      if (r.do.page.kind === 'photo') beforeWhite = s.look !== start.look && s.look ? { ...s, view: null } : s;
    }
    s = lessonStep(s, { t: 'act', act: r.do });
    return { ...bare, do: r.do };
  });
  return { acts: out, lesson: s, why };
}

/** 一节的动作照孩子看到的先后排，第一句前面的，再一句一句。 */
const orderedActs = (section: BoardSection): LineAct[] => [...(section.acts ?? []), ...section.lines.flatMap(l => l.acts ?? [])];

/** 一节里落好的动作，定稿时 runner 照它把这一节落进一节课的状态。 */
export function sectionActs(section: BoardSection): LessonAct[] {
  return orderedActs(section).flatMap((a) => (a.do ? [a.do] : []));
}

/** 选择只放在定稿末句，让前面的翻页、换题先落，最后再由 fitAct 核对。
 * 孩子明确求助或老师写了建议时照小问进度备一个建议，气泡用不上才显示。 */
function finalChoices(section: BoardSection, offer: LessonSource['practiceHelp']): BoardSection {
  const all = orderedActs(section);
  const choices = all.filter(a => a.name === '气泡');
  const suggest = offer && (offer.automatic || all.some(a => a.name === '建议'));
  if (!choices.length && !suggest) return section;
  const keep = (a: LineAct) => a.name !== '气泡' && a.name !== '建议';
  const lines = section.lines.map(line => line.acts ? { ...line, acts: line.acts.filter(keep) } : line);
  const last = lines.at(-1);
  if (!offer?.holdHelp && !section.partial && last?.text.trim()) {
    if (suggest && offer.next) choices.push({ name: '建议', arg: offer.next === 'hint' ? '提示' : '讲解' });
    if (choices.length) lines[lines.length - 1] = { ...last, acts: [...(last.acts ?? []), ...choices] };
  }
  return { ...section, acts: section.acts?.filter(keep), lines };
}

/** 老师偶尔把停点原话夹在邀请和气泡之间。流式先留住可能重复的末句，
 * 定稿只在有效的指定讲法前去掉逐字重复的段落。没给气泡、另有板书或改说别的话都保留。 */
function invitation(section: BoardSection, lesson: Lesson, src: LessonSource): BoardSection {
  if (!src.garden || !section.lines.length || section.acts?.some(a => a.name === '翻')) return section;
  let lines = section.lines;
  let choice: LineAct | undefined;
  let options = src.guideOptions ?? [];
  for (const [i, line] of lines.entries()) {
    if (line.acts?.some(a => a.name === '翻')) return section;
    const bubble = line.acts?.find(a => a.name === '气泡');
    if (!bubble) continue;
    const act = fitAct(lesson, bubble, src).do;
    if (act?.k !== '气泡' || act.char || !line.text.trim()) return section;
    lines = lines.slice(0, i + 1);
    choice = bubble;
    options = options.filter(o => o.target.method === act.target?.method);
    break;
  }
  if (!choice && !section.partial) return section;
  const stops = options.flatMap(o => [o.hintStop, o.peekStop]).filter((s): s is string => !!s);
  // 邀请和提示也可能写在同一行。只在完整句界处分开，整行都是提示时不删空。
  const last = lines.at(-1)!;
  if (!last.echo && last.acts?.every(a => a === choice) !== false) {
    const stop = stops.find(s => last.text.endsWith(s));
    const text = stop && last.text.slice(0, -stop.length).trimEnd();
    if (text && /[。！？?!]$/u.test(text)) {
      return { ...section, lines: [...lines.slice(0, -1), { ...last, text, ask: isQuestion(text) }] };
    }
  }
  let tail = '';
  for (let i = lines.length - 1; i > 0 && stops.length; i--) {
    if (lines[i].acts?.some(a => a !== choice)) break;
    tail = lines[i].text.trim() + tail;
    if (!tail || !stops.some(stop => choice ? stop === tail : stop.startsWith(tail))) continue;
    lines = lines.slice(0, i);
    const prev = lines[i - 1];
    if (choice) lines[i - 1] = { ...prev, acts: [...(prev.acts ?? []), choice] };
    break;
  }
  return { ...section, lines };
}

/** 一节里讲稿的动作都落到页上(第一句前面的先落,再一句一句);回换好的一节和落不了的那几句 */
export function fitSection(section: BoardSection, l: Lesson, src: LessonSource, warnings: readonly string[] = []): { section: BoardSection; why: string[] } {
  if (src.recallOnly) {
    const lines = section.lines.map(({ text, ask }) => ({ text, ask }));
    const why = orderedActs(section).length ? ['口头回顾学过的课文，只念讲稿，略去所有动作'] : [];
    return { section: { ...section, acts: undefined, lines }, why };
  }
  const clarify = (): BoardSection => ({ ...section, acts: undefined, lines: [{ text: '你问的是哪个词里的字？请把整个词说给我听，或者指给我看。', ask: true }] });
  if (src.cards && warnings.some(w => /\[\[摆\s+字卡(?:\s|\])/.test(w))) return { section: clarify(), why: [] };
  section = finalChoices(invitation(section, l, src), src.practiceHelp);
  const all = orderedActs(section);
  if (!all.length) return { section, why: [] };
  const { acts, why } = fitActs(l, all, src);
  if (src.cards && acts.some(a => a.name === '摆' && /^字卡(?:\s|$)/.test(a.arg) && !a.do)) {
    return { section: clarify(), why };
  }
  // 一节里的演示、建议和气泡各限一次。落完再照原位置分回各句，落不了的也保留原文。
  let at = 0;
  const next = () => acts[at++];
  const lead = section.acts?.map(next);
  const lines = section.lines.map(x => x.acts?.length ? { ...x, acts: x.acts.map(next) } : x);
  const last = lines.at(-1);
  if (last?.acts?.some(a => a.do?.k === '气泡')) last.acts = last.acts.filter(a => a.name !== '建议');
  for (const line of lines) {
    const card = line.acts?.find(a => a.do?.k === '字卡')?.do;
    if (card?.k === '字卡') line.text = `${card.card.char}，读 ${card.card.reading}。`;
  }
  return { section: { ...section, lines, ...(lead ? { acts: lead } : {}) }, why };
}

/** 目录上能点的一项:课名、印在目录哪一行(场景坐标,目录那几页从上往下连着)、点了铺哪一页 */
export interface TocEntry { title: string; box: Box; page: Extract<PageSource, { kind: 'book' }> }

/** 目录这一页和它上面能点的那几项(读出了印在哪一行、翻得过去的);没有目录 = null */
export function tocEntries(book: LessonBook): { page: Extract<PageSource, { kind: 'book' }>; entries: TocEntry[] } | null {
  const page = bookPageOf(book, null);
  if (!page) return null;
  const sheets = bookSheets(book.index.pages.filter((p) => page.pages.includes(p.n)), undefined, page.cut);
  const entries: TocEntry[] = [];
  for (const l of book.index.lessons) {
    const sh = l.toc ? sheets.find((x) => x.n === l.toc!.n) : undefined;
    const to = sh ? bookPageOf(book, l) : null;
    if (!sh || !to) continue;
    const [x1, y1, x2, y2] = l.toc!.box;
    entries.push({ title: to.title, box: [r1(x1 * sh.s), r1(sh.top + y1 * sh.s), r1(x2 * sh.s), r1(sh.top + y2 * sh.s)], page: to });
  }
  return { page, entries };
}
const r1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * 还没有页的一节课(课本做底):want = 家长在按钮上填的范围(找得到这一课就直接铺它),再是 last = 这本书上次翻到的那一课(直接铺它,窗摆回上次停的地方);
 * 都没有(或找不到)铺目录,窗停在目录上 last 那一行
 */
export function lessonOpen(l: Lesson, book: LessonBook, last?: string | { title: string; entry?: string; view?: Box } | null, want?: string | null): Lesson {
  if (l.at) return l;
  const spot = typeof last === 'string' ? { title: last } : (last ?? null);
  const asked = want ? bookPageOf(book, want) : null;
  if (asked && asked.title !== BOOK_TOC) return lessonStep(l, { t: 'act', act: { k: '翻', page: asked } });
  const back = spot ? bookPageOf(book, spot.entry ?? spot.title) : null;
  if (back && back.title !== BOOK_TOC) {
    const s = lessonStep(l, { t: 'act', act: { k: '翻', page: back } });
    return spot?.view ? lessonStep(s, { t: 'view', box: spot.view }) : s;
  }
  const page = bookPageOf(book, null);
  if (!page) return l;
  const s = lessonStep(l, { t: 'act', act: { k: '翻', page } });
  const at = spot ? tocEntries(book)?.entries.find((e) => e.title === spot.title) : undefined;
  return at ? lessonStep(s, { t: 'view', box: at.box }) : s;
}
