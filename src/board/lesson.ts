/**
 * 一节课的状态怎么变:一个纯函数 lessonStep(这节课, 事) → 这节课。
 * 老师讲稿里的动作(落到页上以后的样子,LessonAct;src/board/lesson-fit.ts 填好)和孩子在页上做的事(实时那条连接报来的)都走它。
 * 服务端照它记一节课的状态(src/runtime/journal/lesson-store.ts),孩子端照它一句一句把动作落到页上(念完一句落那一句的),舞台照状态画。
 * 规矩:
 *  - 翻:换到那一页(课本的一课、照片页、白纸页;还没铺过就铺上:老师的一层、孩子的一层都是空的、什么都没请);窗回到页顶,白纸条收起来。翻回铺过的,原来画的都在
 *    (离开的那一页上老师指着字的记号收掉:圈、划、加点跟着话走,不跟着去)
 *  - 孩子拍来了照片(photo):接在照片页后面(没有就开一页,张数不限;带 day 的是作业本今天拍的,照片记着这一天),换到照片页,窗移到新拍的第一张的顶上
 *  - 看:窗移到那一处;那一处有白纸条就打开它(回到这道题,原来摆的还在),没有就收起开着的;小课堂上是放那一段(at)。
 *    看的是别处:这一页上老师的圈、划、加点收掉,老师写的田字格也收
 *  - 圈、划、加点、遮、盖:记号加在这一页上(同一处不重复;再圈一遍算新的)。圈、划、加点记下画它时念完了几句(at)
 *  - said:老师念完一句,said 加一;round:老师开始说新的一轮,各页上老师的圈、划、加点都收掉。
 *    圈、划、加点什么时候是新的、旧的(淡)由 markFresh 算(舞台画、交给老师的窗图都照它);遮、盖留到孩子揭开
 *  - 写、摆:落进「看」着的那道题的白纸条(没有就开一条,紧贴题的下沿);白纸页上整页就是一条(从页顶摆起);照片册里写字可随动作带上落点
 *  - 写的只有汉字、8 个字以内(hanziRows)、那一处的白纸条上还没东西:不进白纸条,弹田字格浮层(hanzi),贴着这一轮最后圈的那一处、没圈就贴着看的那一块;
 *    再写一张换掉它。老师看别处、翻页、擦(擦 全部 连白纸条一起)、孩子关了(hanziOff)、孩子拍了照片就收
 *  - 摆 字卡:作业本照服务端给的格组落卡，同词同音重问时看回原处。
 *  - 建议和气泡只在本轮回答里给孩子选择，不改变孩子的课页、笔迹或播放进度。
 *  - 演示只在本轮讲稿上留下入口，孩子点开课本例题时作业本仍在原处。
 *  - 擦:田字格开着先收它;白纸条开着擦它的最后一样(擦 全部:整条收掉);没开着擦老师最后一个记号
 *  - 请:这一步开放什么(换掉上一次请的;翻到新的一课清空)
 *  - 孩子的事都落在现在这一页上。指着的圈另记笔和描线,没交的留最后三处;交的那轮念到第二句变旧,下一轮、擦掉、翻走收掉。
 *  - 随书教具:连线、染花按题共用一张图，其余按小问记。播放随书讲解不改孩子的摆法。
 * 和 book-cut.ts、book-grid-legacy.ts 一起内联进孩子端页面(剥类型)。上限的数和 src/schema/lesson.ts 的一样(tests/lesson.test.ts 盯着)。
 */
import { petalMask, validPaint } from '../schema/book-petals.ts';
import type { BookCutState, BookGridPose, BookMathTool, BookPractice, Box, CardRun, HomeworkCard, Lesson, LessonAct, LessonEvent, LessonPage, PagePhoto, Strip } from '../schema/index.ts';
import { legacyGrid } from '../schema/book-grid-legacy.ts';
import { isWork, workMove, sameWork, workValid } from '../schema/book-work-moves.ts';
import { cutLimits, gridChallenge, gridMode, gridStart, markStroke, rideLeft, slideLimits } from '../chalk/kit/book-cut.ts';

const LS_PAGES_MAX = 8;
const LS_INK_MAX = 160;
const LS_INK_POINTS = 120;
const LS_PICK_MAX = 30;
const LS_MARKS_MAX = 24;
const LS_STRIP_MAX = 8;
const LS_JOBS_MAX = 60;
const LS_PHOTO_PAGE = '作业';
const LS_WHITE_PAGE = '白纸';
/** 作业本那一页的名字(同 src/schema/lesson.ts 的 HOMEWORK_TITLE) */
const LS_HOMEWORK = '作业本';
/** 场景里一页多宽、照片和照片之间空多少(同 src/chalk/kit/book.ts 的 BOOK_W、BOOK_GAP) */
const LS_W = 1000;
const LS_GAP = 30;
/** 指着字的记号(同 src/schema/lesson.ts 的 LINE_MARKS、MARKS_NEW_MAX、MARK_FRESH_LINES) */
const LS_LINE_MARKS: readonly string[] = ['圈', '划', '加点'];
const LS_NEW_MAX = 3;
const LS_FRESH_LINES = 2;
/** 田字格(同 src/schema/lesson.ts 的 LESSON_CELLS_MAX、LESSON_CELL_STROKES) */
const LS_CELLS_MAX = 120;
const LS_CELL_STROKES = LS_INK_MAX;
const LS_CUT_MAX = 20;
/** 田字格浮层(同 src/schema/lesson.ts 的 HANZI_MAX、HANZI_ROW、HANZI_ROWS) */
const LS_HANZI_MAX = 8;
const LS_HANZI_ROW = 5;
const LS_HANZI_ROWS = 2;
/** 上限与几个名字(测试拿去和 schema、chalk 比) */
export const LESSON_CAPS = { HANZI_MAX: LS_HANZI_MAX, HANZI_ROW: LS_HANZI_ROW, HANZI_ROWS: LS_HANZI_ROWS, PAGES_MAX: LS_PAGES_MAX, INK_MAX: LS_INK_MAX, INK_POINTS: LS_INK_POINTS, PICK_MAX: LS_PICK_MAX, MARKS_MAX: LS_MARKS_MAX, STRIP_ITEMS_MAX: LS_STRIP_MAX, JOBS_MAX: LS_JOBS_MAX, PHOTO_PAGE: LS_PHOTO_PAGE, WHITE_PAGE: LS_WHITE_PAGE, HOMEWORK_TITLE: LS_HOMEWORK, W: LS_W, GAP: LS_GAP, LINE_MARKS: LS_LINE_MARKS, MARKS_NEW_MAX: LS_NEW_MAX, MARK_FRESH_LINES: LS_FRESH_LINES, CELLS_MAX: LS_CELLS_MAX, CELL_STROKES: LS_CELL_STROKES };

/** 圈是否还要画进窗图。只有交出去的那一轮实际播放第二句才变旧。 */
export const ringFresh = (r: { old?: true }): boolean => !r.old;
const LS_RINGS_MAX = 3;
/** 笔和它的圈 id 一起截尾。交过的笔即使描线已经收掉,以后也不用再归作答区。旧状态按留下的笔画从后往前对一次。 */
export function inkRingIds(kid: LessonPage['kid']): (string | null)[] {
  if (kid.inkRingIds?.length === kid.ink.length) return kid.inkRingIds;
  const ids = kid.ink.map((): string | null => null);
  let end = ids.length;
  for (const ring of [...(kid.rings ?? [])].reverse()) {
    const pts = JSON.stringify(ring.pts);
    for (let i = end - 1; i >= 0; i--) if (JSON.stringify(kid.ink[i]) === pts) {
      ids[i] = ring.id; end = i; break;
    }
  }
  return ids;
}
const dropRings = (p: LessonPage): LessonPage => {
  if (!p.kid.rings?.length) return p;
  const pending = new Set(p.kid.rings.filter((r) => !r.job).map((r) => r.id));
  return { ...p, kid: { ...p.kid, rings: [], inkRingIds: inkRingIds(p.kid).map((id) => id && pending.has(id) ? null : id) } };
};

/** 一页上老师的圈、划、加点都收掉(遮、盖留着) */
const dropLineMarks = (p: LessonPage): LessonPage => (p.teacher.marks.some((m) => LS_LINE_MARKS.includes(m.k)) ? { ...p, teacher: { ...p.teacher, marks: p.teacher.marks.filter((m) => !LS_LINE_MARKS.includes(m.k)) } } : p);

/**
 * 这一页上老师的每个记号此刻是新的还是旧的(照 marks 的先后):
 * 圈、划、加点画它那一句和下一句是新的,再往后是旧的;同时新的最多 3 处(划一句跨行的几截算一处),多的最早那几处算旧的。遮、盖、以前没记 at 的都是新的
 */
export function markFresh(l: Lesson, p: LessonPage): boolean[] {
  const said = l.said ?? 0;
  const fresh = p.teacher.marks.map((m) => m.at === undefined || !LS_LINE_MARKS.includes(m.k) || said - m.at <= LS_FRESH_LINES);
  const seen: string[] = [];
  for (let i = p.teacher.marks.length - 1; i >= 0; i--) {
    const m = p.teacher.marks[i];
    if (!fresh[i] || m.at === undefined || !LS_LINE_MARKS.includes(m.k)) continue;
    const key = `${m.k}|${m.text}`;
    if (!seen.includes(key)) seen.push(key);
    if (seen.indexOf(key) >= LS_NEW_MAX) fresh[i] = false;
  }
  return fresh;
}

/**
 * 作业本的照片页上照片之间空多少(场景坐标):同一天的两张之间 LS_GAP;换了一天空 LS_DAY_GAP(舞台在里面写「星期一」);
 * 换了一周空 LS_WEEK_GAP(一道宽条「11月23日 – 29日」再一行星期几);第一张上面也留一周的地方。舞台照它画分割线(src/ui/stage/book.tsx)
 */
const LS_DAY_GAP = 100;
const LS_WEEK_GAP = 190;
export const PHOTO_GAPS = { same: LS_GAP, day: LS_DAY_GAP, week: LS_WEEK_GAP };

/** 一天在哪一周:那一周的星期一(YYYY-MM-DD) */
export function weekOf(day: string): string {
  const t = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/** 作业本里一张是哪天拍的:照片记着的,没记(以前的)当是页的 day */
export const photoDay = (ph: PagePhoto, pageDay: string): string => ph.day ?? pageDay;

export const sameHomeworkCard = (a: HomeworkCard, b: HomeworkCard): boolean =>
  a.day === b.day && a.char === b.char && a.reading === b.reading && a.word === b.word;

/** 给照片、日期和已排好的字卡接上同一段纸面。格组内的坐标只从课状态读。 */
export function homeworkPaper(photos: readonly PagePhoto[], today: string, origin = 0, runs: readonly CardRun[] = []) {
  const days = new Map<string, number[]>();
  for (const [i, ph] of photos.entries()) {
    const day = photoDay(ph, today);
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push(i);
  }
  const byDay = new Map<string, Map<string | null, CardRun>>();
  for (const run of runs) {
    if (!byDay.has(run.day)) byDay.set(run.day, new Map());
    byDay.get(run.day)!.set(run.after, run);
    if (!days.has(run.day)) days.set(run.day, []);
  }
  if (!days.has(today)) days.set(today, []);
  const dividers: { day: string; top: number; h: number }[] = [];
  const headers: { day: string; top: number }[] = [];
  const cards: { card: HomeworkCard; box: Box; content: Box }[] = [];
  const boxes: Box[] = [];
  let y = origin, previous = '', tail = origin;
  for (const day of [...days.keys()].sort()) {
    const indices = days.get(day)!;
    const h = !previous || weekOf(day) !== weekOf(previous) ? LS_WEEK_GAP : LS_DAY_GAP;
    dividers.push({ day, top: y, h });
    y += h;
    let printed = false, hasHeader = false;
    const addRun = (after: string | null, followed: boolean) => {
      const run = byDay.get(day)?.get(after);
      if (!run?.groups.length) return;
      if (printed) y += LS_GAP;
      if (!hasHeader) { headers.push({ day, top: y }); y += 56; hasHeader = true; }
      let i = 0, bottom = 0;
      const shift = (b: Box): Box => [b[0], b[1] + y, b[2], b[3] + y];
      for (const [j, group] of run.groups.entries()) {
        const g = j === run.groups.length - 1 && (followed || day !== today) ? run.closed ?? group : group;
        for (const c of g.cells) {
          const card = run.cards[i++];
          if (card) cards.push({ card, box: shift(c.box), content: shift(c.content) });
        }
        bottom = g.box[3];
      }
      y += bottom + 16;
      printed = true;
    };
    addRun(null, indices.length > 0);
    for (const [n, i] of indices.entries()) {
      if (printed) y += LS_GAP;
      const ph = photos[i], top = y;
      y += LS_W * ph.h / ph.w;
      boxes[i] = [0, top, LS_W, y];
      printed = true;
      addRun(ph.src, n + 1 < indices.length);
    }
    previous = day;
    tail = y + (printed ? LS_GAP : 0);
  }
  return { dividers, headers, cards, boxes, tail };
}

/** 照片页上每张照片上面空多少(第一张上面的也算):不是作业本(pageDay 没有)的第一张贴着顶、之后都空 LS_GAP;作业本照 PHOTO_GAPS */
export function photoGaps(photos: readonly PagePhoto[], pageDay?: string, runs?: readonly CardRun[]): number[] {
  if (pageDay && runs?.length) {
    const { boxes } = homeworkPaper(photos, pageDay, 0, runs);
    return boxes.map((b, i) => b[1] - (i ? boxes[i - 1][3] : 0));
  }
  return photos.map((ph, i) => {
    if (!pageDay) return i ? LS_GAP : 0;
    if (!i) return LS_WEEK_GAP;
    const a = photoDay(photos[i - 1], pageDay), b = photoDay(ph, pageDay);
    return a === b ? LS_GAP : weekOf(a) === weekOf(b) ? LS_DAY_GAP : LS_WEEK_GAP;
  });
}

/** 照片页上第 i 张(从 0 起)在场景里的框:一张宽 1000,高照宽高比,从上往下连着,中间空的照 photoGaps(pageDay = 作业本的页的 day) */
export function photoSheetBox(photos: readonly PagePhoto[], i: number, pageDay?: string, origin = 0, runs?: readonly CardRun[]): Box {
  if (pageDay && runs?.length) return homeworkPaper(photos, pageDay, origin, runs).boxes[i];
  const gaps = photoGaps(photos, pageDay);
  let top = origin;
  for (let k = 0; k < i; k++) top += gaps[k] + (LS_W * photos[k].h) / photos[k].w;
  top += gaps[i] ?? 0;
  return [0, top, LS_W, top + (LS_W * photos[i].h) / photos[i].w];
}

/** 作业本里一天:「11月20日」(YYYY-MM-DD;老师 [[翻 11月20日]]、给老师的底、孩子在看哪一天都照它) */
export const dayTitle = (day: string): string => `${Number(day.slice(5, 7))}月${Number(day.slice(8, 10))}日`;

/**
 * 老师写的这一行进不进田字格浮层:只有汉字(词和词之间可以空一格)、一共 LS_HANZI_MAX 个字以内,
 * 一行最多 LS_HANZI_ROW 格、最多 LS_HANZI_ROWS 行,只在词和词之间换行。进 = 一行一行的词;不进(有数字、字母、标点,太长,一个词长过一行)= null,写在白纸条上
 */
export function hanziRows(text: string): string[][] | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length || !words.every((w) => /^\p{Script=Han}+$/u.test(w))) return null;
  const len = (w: string): number => Array.from(w).length;
  if (words.reduce((k, w) => k + len(w), 0) > LS_HANZI_MAX) return null;
  const rows: string[][] = [];
  let used = 0;
  for (const w of words) {
    if (len(w) > LS_HANZI_ROW) return null;
    if (rows.length && used + len(w) <= LS_HANZI_ROW) { rows[rows.length - 1].push(w); used += len(w); }
    else { rows.push([w]); used = len(w); }
  }
  return rows.length <= LS_HANZI_ROWS ? rows : null;
}

/** 白纸页上的白纸条:整页就是一条,从页顶摆起(Strip.box 是它上面那道「题」,白纸页上是页顶一条线) */
const WHITE_LOOK = { label: LS_WHITE_PAGE, box: [0, 0, LS_W, 0] as Box };

/** 还什么都没铺的一节课 */
export const lessonInit = (): Lesson => ({ v: 1, pages: [], at: null, look: null, view: null, strip: null, jobs: [], said: 0 });

/** 现在铺着的那一页 */
export const lessonPage = (l: Lesson): LessonPage | null => l.pages.find((p) => p.id === l.at) ?? null;

/** 现在开着的白纸条 */
export function lessonStrip(l: Lesson): Strip | null {
  const p = lessonPage(l);
  return (l.strip && p ? p.teacher.strips.find((s) => s.key === l.strip) : null) ?? null;
}

/** 换掉现在这一页(别的页原样) */
const onLessonPage = (l: Lesson, f: (p: LessonPage) => LessonPage): Lesson => {
  const at = lessonPage(l);
  const to = at ? f(at) : at;
  return at && to !== at ? { ...l, pages: l.pages.map((p) => (p === at ? to! : p)) } : l;
};

const sameLessonBox = (a: Box, b: Box): boolean => a.every((v, i) => v === b[i]);
const emptyLayers = (): Pick<LessonPage, 'teacher' | 'kid' | 'open'> => ({ teacher: { marks: [], strips: [] }, kid: { ink: [], stripInk: {}, revealed: [], picked: [], turns: {} }, open: [] });

function lessonAct(l: Lesson, a: LessonAct): Lesson {
  switch (a.k) {
    case '建议':
    case '气泡':
    case '演示': return l;
    case '字卡': {
      const p = lessonPage(l);
      if (p?.kind !== 'photo' || p.day !== a.card.day) return l;
      const old = p.cardRuns ?? [];
      const repeat = old.some(r => r.cards.some(c => sameHomeworkCard(c, a.card)));
      const run = a.run;
      const cardRuns = run && !repeat ? [...old.filter(r => r.day !== run.day || r.after !== run.after), run] : old;
      const slot = homeworkPaper(p.photos, a.card.day, p.origin, cardRuns).cards.find(c => sameHomeworkCard(c.card, a.card));
      if (!slot) return l;
      const first = !old.some(r => r.day === p.day);
      return { ...l, pages: l.pages.map(page => page === p ? { ...dropLineMarks(p), cardRuns } : page), strip: null, hanzi: null,
        look: { label: a.card.word || a.card.char, box: slot.box, n: (l.look?.n ?? 0) + 1, card: { first, repeat } } };
    }
    case '翻': {
      const had = l.pages.find((p) => p.id === a.page.id);
      const fresh: LessonPage = { ...a.page, ...emptyLayers() };
      // 铺过的留着(翻回来原来画的都在);多了丢最早的
      let pages = had ? l.pages : [...l.pages, fresh].slice(-LS_PAGES_MAX);
      // 相邻两课可能共用一张原页。重新进这课时按册取最新笔迹，保留老师留在本课的批注。
      if (had?.kind === 'book' && a.page.kind === 'book' && a.page.notebook) {
        if (had.notebook?.source !== a.page.notebook.source) pages = pages.map(p => p === had ? fresh : p);
        else if (l.at !== had.id) pages = pages.map(p => p === had ? { ...had, ...a.page, kid: { ...had.kid,
          ink: [], inkRingIds: undefined, rings: [], cells: {}, drafts: {}, draftStarts: {}, noted: undefined, erased: undefined } } : p);
      }
      // 白纸页:整页就是那一条白纸条,翻回来照样开着
      const white = a.page.kind === 'white' && had?.teacher.strips.some((s) => s.key === LS_WHITE_PAGE) ? LS_WHITE_PAGE : null;
      const left = l.at !== a.page.id ? pages.map((p) => (p.id === l.at ? dropRings(dropLineMarks(p)) : p)) : pages;
      return { ...l, pages: left, at: a.page.id, look: null, practice: undefined, view: null, viewSpace: undefined, pdfPage: l.at === a.page.id ? l.pdfPage : undefined, strip: white, hanzi: null };
    }
    case '看': {
      const p = lessonPage(l);
      const strip = p?.teacher.strips.some((s) => s.key === a.label) ? a.label : null;
      const base = l.look && l.look.label !== a.label ? onLessonPage(l, dropLineMarks) : l;
      // 看的是别处:老师写的田字格收起来(还看着那一处的留着)
      const hanzi = l.look?.label === a.label ? l.hanzi : null;
      const q = l.practice;
      const same = q && !strip && a.box[3] >= q.box[1] && a.box[1] <= q.box[3];
      return { ...base, practice: same ? q : undefined, hanzi, look: { label: a.label, box: a.box, n: (l.look?.n ?? 0) + 1, ...(a.at ? { at: a.at } : {}), ...(a.rows?.length ? { rows: a.rows } : {}) }, strip };
    }
    case '圈':
    case '划':
    case '加点':
    case '遮':
    case '盖':
      return onLessonPage(l, (p) => {
        const line = LS_LINE_MARKS.includes(a.k);
        const same = (m: { k: string; text: string; box: Box }, s: { text: string; box: Box }): boolean => m.k === a.k && m.text === s.text && sameLessonBox(m.box, s.box);
        // 再圈一遍同一处:挪到最后、算新的
        const keep = line ? p.teacher.marks.filter((m) => !a.spots.some((s) => same(m, s))) : p.teacher.marks;
        const add = a.spots.filter((s) => line || !p.teacher.marks.some((m) => same(m, s))).map((s) => ({ k: a.k, text: s.text, box: s.box, ...(line ? { at: l.said ?? 0 } : {}) }));
        return add.length ? { ...p, teacher: { ...p.teacher, marks: [...keep, ...add].slice(-LS_MARKS_MAX) } } : p;
      });
    case '写':
    case '摆': {
      if (a.k === '写' && a.anchor) l = lessonAct(l, { k: '看', ...a.anchor });
      const page = lessonPage(l);
      const look = page?.kind === 'white' ? WHITE_LOOK : l.look;
      // 只有汉字的几个字:白纸条上还没东西就弹田字格,贴着这一轮最后圈的那一处(圈、划、加点每轮一开口就收,留着的都是这一轮的)
      const rows = a.k === '写' ? hanziRows(a.text) : null;
      if (page && rows && !(look && page.teacher.strips.some((s) => s.key === look.label && s.items.length))) {
        const mark = [...page.teacher.marks].reverse().find((m) => LS_LINE_MARKS.includes(m.k));
        const box = page.kind === 'white' ? WHITE_LOOK.box : mark?.box ?? l.look?.box ?? null;
        return { ...l, hanzi: { text: rows.map((r) => r.join(' ')).join(' '), box, n: (l.hanzi?.n ?? 0) + 1 } };
      }
      if (!look || !page) return l;
      const item = a.k === '写' ? { kind: 'write' as const, text: a.text, size: a.size } : { kind: 'shape' as const, kit: a.kit, params: a.params, size: a.size };
      const next = onLessonPage(l, (p) => {
        const had = p.teacher.strips.find((s) => s.key === look.label);
        const strip: Strip = had ? { ...had, items: [...had.items, item].slice(-LS_STRIP_MAX) } : { key: look.label, box: look.box, items: [item] };
        return { ...p, teacher: { ...p.teacher, strips: had ? p.teacher.strips.map((s) => (s === had ? strip : s)) : [...p.teacher.strips, strip] } };
      });
      return { ...next, practice: undefined, strip: look.label };
    }
    case '擦': {
      // 田字格开着:擦先收它;擦 全部 连白纸条(或老师的记号)一起
      if (l.hanzi && !a.all) return { ...l, hanzi: null };
      if (l.hanzi) l = { ...l, hanzi: null };
      const open = lessonStrip(l);
      if (open) {
        const items = a.all ? [] : open.items.slice(0, -1);
        const next = onLessonPage(l, (p) => {
          const strips = items.length ? p.teacher.strips.map((s) => (s === open ? { ...s, items } : s)) : p.teacher.strips.filter((s) => s !== open);
          if (items.length) return { ...p, teacher: { ...p.teacher, strips } };
          // 整条收掉:孩子在上面画的、转的跟着没了(再开一条是新的)
          const stripInk = { ...p.kid.stripInk };
          delete stripInk[open.key];
          const turns = Object.fromEntries(Object.entries(p.kid.turns).filter(([k]) => !k.startsWith(`${open.key}#`)));
          return { ...p, teacher: { ...p.teacher, strips }, kid: { ...p.kid, stripInk, turns } };
        });
        return items.length ? next : { ...next, strip: null };
      }
      return onLessonPage(l, (p) => (p.teacher.marks.length ? { ...p, teacher: { ...p.teacher, marks: a.all ? [] : p.teacher.marks.slice(0, -1) } } : p));
    }
    case '请':
      return onLessonPage(l, (p) => ({ ...p, open: [...a.ops] }));
  }
}

/** 草稿按整道题共用，孩子听过的帮助和本轮的建议按点中的小问区分。 */
export const draftKey = (q: Pick<BookPractice, 'page' | 'zone'>): string => `${q.page}.${q.zone}`;
export const practiceKey = (q: Omit<BookPractice, 'box'>): string => `${draftKey(q)}/${q.start}`;

function sharedCut(tool?: BookMathTool): tool is Extract<BookMathTool, { mode: 'links' | 'petals' }> {
  return tool?.mode === 'links' || tool?.mode === 'petals';
}

/** 教材摘要和已存摆法都只存一次共用原图。请求和听过的帮助仍用当前小问的 practiceKey。 */
export function cutToolKey(q: BookPractice, first?: BookMathTool): string {
  return practiceKey(sharedCut(first) && first.starts.includes(q.start) ? { ...q, start: 0 } : q);
}

export function cutStateKey(kid: LessonPage['kid'], q: BookPractice): string {
  return cutToolKey(q, kid.cuts?.[practiceKey({ ...q, start: 0 })]?.tool);
}

function sameGridPose(a: BookGridPose, b: BookGridPose) {
  const same = (x: number[], y: number[]) => x.length === y.length && x.every((n, i) => n === y[i]);
  if ('work' in a) return 'work' in b && a.work === b.work && sameWork(a.values, b.values);
  if ('marks' in a) return 'marks' in b && same(a.marks, b.marks);
  if ('lines' in a) return 'lines' in b && same(a.lines, b.lines);
  if ('paint' in a) return 'paint' in b && same(a.paint, b.paint);
  if ('groups' in a) return 'groups' in b && a.groups === b.groups;
  if ('bands' in a) return 'bands' in b && a.axis === b.axis && same(a.bands, b.bands);
  if ('jumps' in a) return 'jumps' in b && same(a.jumps, b.jumps);
  if ('piles' in a) return 'piles' in b && same(a.piles, b.piles);
  if ('cars' in a) return 'cars' in b && a.gathered === b.gathered && a.cars.length === b.cars.length
    && a.cars.every((car, i) => same(car, b.cars[i]));
  if ('rows' in a) return 'rows' in b && same(a.rows, b.rows);
  if ('shift' in a) return 'shift' in b && a.shift === b.shift && a.point === b.point && a.compare === b.compare && a.pick === b.pick;
  return 'turns' in b && a.x === b.x && a.y === b.y && a.turns === b.turns;
}

/** 分物允许不平均，盘里不能为负，也不能超出总数。长条转动时变宽或变高就贴边放回。 */
function fitGridPose(tool: BookMathTool, pose: BookGridPose, turning = false): BookGridPose | undefined {
  if ('work' in pose) return isWork(tool) && tool.mode === pose.work && workValid(tool, pose.values) ? pose : undefined;
  if ('marks' in pose) {
    if (tool.mode !== 'mark' || tool.items.length < 2 || tool.items.length > 12) return;
    const n = tool.items.length, trees = tool.trees?.length;
    if (tool.subject === 'road' ? trees !== n + 1 : trees !== undefined) return;
    if (tool.subject === 'week' ? tool.days?.length !== n : tool.days !== undefined) return;
    return new Set(pose.marks).size === pose.marks.length && pose.marks.every(i =>
      Number.isInteger(i) && i >= 0 && i < n + (trees ?? 0)) ? pose : undefined;
  }
  if ('lines' in pose) {
    if (tool.mode !== 'links' || pose.lines.length !== tool.leaves.length || tool.leaves.length < tool.flowers.length
      || tool.flowers.length < 2 || tool.flowers.length > 10 || pose.lines.length > 12) return;
    return pose.lines.every(i => Number.isInteger(i) && i >= -1 && i < tool.flowers.length) ? pose : undefined;
  }
  if ('paint' in pose) {
    if (tool.mode !== 'petals' || pose.paint.length !== tool.flowers.length || pose.paint.length < 2 || pose.paint.length > 9
      || tool.flowers.some(f => f.length < 3 || f.length > 9 || f.length !== tool.flowers[0].length)
      || !Number.isInteger(tool.printed) || tool.printed < 0 || tool.printed >= pose.paint.length) return;
    return validPaint(tool, pose.paint) ? pose : undefined;
  }
  if ('groups' in pose) return tool.mode === 'groups' && Number.isInteger(pose.groups) && pose.groups >= 0 && pose.groups <= 12
    ? pose : undefined;
  if ('bands' in pose) {
    if (tool.mode !== 'array' || ![tool.height, tool.width].every(n => Number.isInteger(n) && n >= 2 && n <= 10)) return;
    if (tool.each !== undefined && tool.each !== tool.height && tool.each !== tool.width) return;
    const { axis, bands } = pose;
    if (!bands.length) return axis === null ? pose : undefined;
    const limit = axis === 'row' ? tool.height : axis === 'column' ? tool.width : 0;
    return new Set(bands).size === bands.length && bands.every(i => Number.isInteger(i) && i >= 0 && i < limit) ? pose : undefined;
  }
  if ('jumps' in pose) {
    if (tool.mode !== 'jump' || pose.jumps.length > 20) return;
    return pose.jumps.every((n, i) => Number.isInteger(n) && n >= 0 && n <= 100
      && Math.abs(n - (pose.jumps[i - 1] ?? tool.start)) === tool.stride) ? pose : undefined;
  }
  if ('piles' in pose) {
    const { piles } = pose;
    if (tool.mode !== 'share' || !piles.length || piles.length > 10 || ('parts' in tool && piles.length !== tool.parts)) return;
    return piles.every(n => Number.isInteger(n) && n >= 0) && piles.reduce((a, b) => a + b, 0) <= tool.total ? pose : undefined;
  }
  if ('cars' in pose) {
    if (tool.mode !== 'ride' || !pose.cars.length || pose.cars.length > 10 || pose.cars.some(car =>
      car.length > tool.seats || car.some(i => !Number.isInteger(i) || i < 0 || i >= tool.cabins))) return;
    return rideLeft(tool, pose).every(n => n >= 0) ? pose : undefined;
  }
  if ('rows' in pose) return tool.mode === 'rows' && pose.rows.every(i => Number.isInteger(i) && i >= 0 && i < tool.rows.length)
    ? pose : undefined;
  if ('shift' in pose) {
    if (tool.mode !== 'slide') return;
    const { min, max } = slideLimits(tool);
    if (pose.point !== undefined && (!gridChallenge(tool, pose) || !Number.isInteger(pose.point) ||
      pose.point < 0 || pose.point >= tool.rows.length)) return;
    if (pose.compare && pose.point === undefined) return;
    if (pose.pick !== undefined && (!pose.compare || !Number.isInteger(pose.pick) || pose.pick < 0 || pose.pick >= tool.rows.length)) return;
    return Number.isInteger(pose.shift) && pose.shift >= min && pose.shift <= max ? pose : undefined;
  }
  if (tool.mode !== 'stair' || !Number.isInteger(pose.x) || !Number.isInteger(pose.y)
      || !Number.isInteger(pose.turns) || pose.turns < 0 || pose.turns > 3) return;
  const { minX, maxX, minY, maxY } = cutLimits(pose, tool);
  if (turning) return { ...pose, x: Math.max(minX, Math.min(maxX, pose.x)), y: Math.max(minY, Math.min(maxY, pose.y)) };
  if (pose.x >= minX && pose.x <= maxX && pose.y >= minY && pose.y <= maxY) return pose;
}

/** 只有最早的三幅方格图可以不带工具配置。 */
const oldGridTool = (mode: BookMathTool['mode']) => mode === 'rows' || mode === 'slide' || mode === 'stair' ? legacyGrid(mode) : undefined;

const toggleGridBand = (selected: number[], index: number) =>
  selected.includes(index) ? selected.filter(i => i !== index) : [...selected, index];

/** 从同页同版、预印格相同的表取孩子填的卡。不复制遮盖、十字或操作记录。 */
function tableSeed(kid: LessonPage['kid'], page: number, revision: string, tool: BookMathTool) {
  if (tool.mode !== 'cards' || tool.layout.kind !== 'table' || !tool.layout.carry) return;
  const table = tool.layout, n = (table.size ?? 9) ** 2;
  for (const [key, cut] of Object.entries(kid.cuts ?? {})) {
    if (!key.startsWith(page + '.') || cut.revision !== revision || cut.tool?.mode !== 'cards' ||
        !('work' in cut.pose) || cut.pose.work !== 'cards') continue;
    const prev = cut.tool.layout;
    if (prev.kind !== 'table' || prev.carry || prev.form !== table.form || prev.size !== table.size ||
        prev.fixed.length !== table.fixed.length || !prev.fixed.every(([i,v])=>table.fixed.some(([j,w])=>j===i && w===v))) continue;
    const values = [...cut.pose.values.slice(0, n), ...Array(n + 1).fill(0)];
    if (workValid(tool, values)) return { work: tool.mode, values };
  }
}

/** 一题可以有几幅图。只更新当前小问可操作的图，收起再开沿用原摆法，换版后必须重新打开。 */
function cutStep(l: Lesson, { key, revision, action }: Extract<LessonEvent, { t: 'cut' }>): Lesson {
  const p = lessonPage(l), q = l.practice;
  if (p?.kind !== 'book' || p.layout !== 'math' || !p.notebook || !q || !p.pages.includes(q.page) || practiceKey(q) !== key) return l;
  const { op } = action;
  const kid = p.kid, current = cutStateKey(kid, q), incoming = op === 'open' ? action.tool : undefined;
  if (sharedCut(incoming)) {
    const { starts } = incoming, entries = incoming.mode === 'links' ? incoming.leaves : incoming.flowers;
    if (starts.length !== entries.length || starts[0] !== 0 || !starts.includes(q.start)
      || starts.some((n, i) => !Number.isInteger(n) || n > 159 || (i > 0 && n <= starts[i - 1]))) return l;
  }
  const target = !incoming ? current : sharedCut(incoming) ? practiceKey({ ...q, start: 0 }) : key;
  const old = kid.cuts?.[target];
  if (current !== target && kid.cuts?.[current]?.revision === revision) return l;
  if (old?.revision === revision && sharedCut(old.tool) && !old.tool.starts.includes(q.start)) return l;
  const save = (cut: BookCutState) => onLessonPage(l, page => {
    const cuts = { ...kid.cuts, [target]: cut };
    // 换版时同一入口可能从共用图改为独立图。旧图不能盖住刚开的新图。
    if (current !== target) delete cuts[current];
    return { ...page, kid: { ...kid, cuts } };
  });
  if (op === 'open') {
    const mode = action.mode ?? action.tool?.mode ?? 'stair';
    if (action.tool && action.tool.mode !== mode) return l;
    if (old?.revision === revision) {
      if (old.open || gridMode(old.pose) !== mode) return l;
      const tool = old.tool ?? action.tool ?? oldGridTool(mode);
      return tool && fitGridPose(tool, old.pose) ? save({ ...old, tool, open: true }) : l;
    }
    const tool = action.tool ?? oldGridTool(mode);
    if (!tool) return l;
    const seed = tableSeed(kid, q.page, revision, tool);
    const pose = fitGridPose(tool, seed ?? gridStart(tool));
    return pose ? save({ revision, open: true, tool, ...(seed && { seed }), pose, moves: 0, history: [], actions: [] }) : l;
  }
  if (!old?.open || old.revision !== revision) return l;
  if (op === 'close') return save({ ...old, open: false });
  const before = old.pose, tool = old.tool ?? oldGridTool(gridMode(before));
  if (!tool || ('delta' in action && action.delta !== 1 && action.delta !== -1)) return l;
  let pose: BookGridPose | undefined;
  switch (op) {
    case 'work': {
      if (!isWork(tool) || !('work' in before) || tool.mode !== before.work) return l;
      const values = workMove(tool, before.values, action.input);
      if (values) pose = { work: tool.mode, values };
      break;
    }
    case 'mark': {
      if (tool.mode !== 'mark' || !('marks' in before)) return l;
      const { indices } = action, n = tool.items.length, limit = n + (tool.trees?.length ?? 0);
      if (!Array.isArray(indices) || !indices.length || indices.length > n + 1 || new Set(indices).size !== indices.length ||
          indices.some(i => !Number.isInteger(i) || i < 0 || i >= limit || (i < n) !== (indices[0] < n))) return l;
      pose = { marks: markStroke(before.marks, indices) };
      break;
    }
    case 'link': {
      if (tool.mode !== 'links' || !('lines' in before)) return l;
      const { leaf, flower } = action;
      if ((action.reverse !== undefined && action.reverse !== true) || !Number.isInteger(leaf) || leaf < 0 || leaf >= before.lines.length
        || !Number.isInteger(flower) || flower < 0 || flower >= tool.flowers.length) return l;
      const lines = before.lines.slice();
      lines[leaf] = lines[leaf] === flower ? -1 : flower;
      pose = { lines };
      break;
    }
    case 'petal': case 'bloom': {
      const { flower } = action;
      if (tool.mode !== 'petals' || !('paint' in before) || !Number.isInteger(flower)
        || flower < tool.printed || flower >= before.paint.length) return l;
      const paint = before.paint.slice();
      if (op === 'petal') {
        if (!Number.isInteger(action.petal) || action.petal < 0 || action.petal >= tool.flowers[flower].length) return l;
        paint[flower] ^= 1 << action.petal;
      } else {
        const full = petalMask(tool.flowers[flower].length);
        paint[flower] = paint[flower] === full ? 0 : full;
      }
      pose = { paint };
      break;
    }
    case 'group': if ('groups' in before) pose = { groups: before.groups + action.delta }; break;
    case 'jump': {
      if (tool.mode !== 'jump' || !('jumps' in before)) return l;
      const from = before.jumps.at(-1) ?? tool.start;
      pose = { jumps: [...before.jumps, from + tool.stride * action.delta] };
      break;
    }
    case 'deal': {
      if (!('piles' in before) || !Number.isInteger(action.pile) || action.pile < 0 || action.pile >= before.piles.length) return l;
      const piles = before.piles.slice();
      piles[action.pile] += action.delta;
      pose = { piles };
      break;
    }
    case 'plate':
      if (tool.mode === 'share' && 'each' in tool && 'piles' in before) pose = { piles: [...before.piles, 0] };
      break;
    case 'gather':
      if (tool.mode === 'ride' && 'cars' in before && !before.gathered && rideLeft(tool, before).some(n => n > 0))
        pose = { ...before, gathered: true };
      break;
    case 'car':
      if ('cars' in before) pose = { ...before, cars: [...before.cars, []] };
      break;
    case 'ride':
      if (!('cars' in before) || !Number.isInteger(action.car) || action.car < 0 || action.car >= before.cars.length) return l;
      pose = { ...before, cars: before.cars.map((car, i) => i === action.car ? [...car, action.cabin] : car) };
      break;
    case 'row': if ('rows' in before) pose = { rows: toggleGridBand(before.rows, action.row) }; break;
    case 'band': {
      if (!('bands' in before)) return l;
      const { axis, index } = action;
      const bands = before.axis === axis ? toggleGridBand(before.bands, index) : [index];
      pose = { axis: bands.length ? axis : null, bands };
      break;
    }
    case 'slide':
      if ('shift' in before && !before.compare && before.shift !== action.shift) pose = { shift: action.shift };
      break;
    case 'point': case 'pick':
      if ('shift' in before && !!before.compare === (op === 'pick') && Number.isInteger(action.row))
        pose = { ...before, [op]: action.row };
      break;
    case 'compare':
      if ('shift' in before && before.point !== undefined) pose = { ...before, compare: true };
      break;
    case 'turn': if ('turns' in before) pose = { ...before, turns: (before.turns + 1) % 4 }; break;
    case 'move': if ('turns' in before) pose = { ...before, x: action.x, y: action.y }; break;
    case 'undo': pose = old.history.at(-1); break;
    case 'reset': pose = old.seed ?? gridStart(tool); break;
  }
  if (pose) pose = fitGridPose(tool, pose, op === 'turn');
  if (!pose || sameGridPose(pose, before)) return l;
  const history = op === 'undo' ? old.history.slice(0, -1) : [...old.history, before].slice(-LS_CUT_MAX);
  const visit = kid.guideVisits?.[key]?.at(-1), started = kid.guidance?.[key], done = kid.guidanceDone?.[key];
  const step = { op, pose, ...('row' in action && { row: action.row }), ...(op === 'deal' && { pile: action.pile }),
    ...(sharedCut(tool) && { start: q.start }),
    ...(op === 'link' && { leaf: action.leaf, ...(action.reverse && { reverse: action.reverse }) }),
    ...('flower' in action && { flower: action.flower }), ...(op === 'petal' && { petal: action.petal }),
    ...(op === 'ride' && { cabin: action.cabin, car: action.car }),
    ...(op === 'band' && { axis: action.axis, index: action.index }),
    ...(op === 'work' && { input: action.input.slice() }),
    ...(op === 'mark' && { indices: action.indices.slice() }),
    ...('delta' in action && { delta: action.delta }), ...(visit && { visit }), ...(started && { started }), ...(done && { done }) };
  return save({ ...old, pose, history, moves: old.moves + 1, actions: [...old.actions, step].slice(-LS_CUT_MAX) });
}

/** 一课连着几张原页。按起笔点把整笔归到同一张原页。 */
export function inkSheet(p: Extract<LessonPage, { kind: 'book' }>, y: number): number {
  const tops = p.notebook?.tops;
  let i = 0;
  while (tops && i + 1 < tops.length && y >= tops[i + 1]) i++;
  return p.pages[i];
}

function editBookInk(l: Lesson, ev: Extract<LessonEvent, { t: 'editInk' }>): Lesson {
  const { target, op } = ev;
  return onLessonPage(l, p => {
    if (p.kind !== 'book' || !p.notebook) return p;
    const kid = p.kid, draft = l.practice && target === draftKey(l.practice);
    if (!draft && !p.pages.some(n => target === String(n))) return p;
    const strokes = draft ? kid.drafts?.[target] ?? [] : kid.ink;
    const indices = strokes.flatMap((s, i) => draft || String(inkSheet(p, s[0][1])) === target ? [i] : []);
    const restore = op === 'restore' && kid.erased?.target === target ? kid.erased.strokes : [];
    if (op === 'restore' ? !restore.length : !indices.length) return p;
    // 一次抬笔是一组可恢复的删除。只在目标页按原笔和次数匹配；有一笔对不上就丢弃迟到的整组。
    const remove = new Set<number>();
    if (op === 'erase') {
      if (draft || !Array.isArray(ev.strokes) || !ev.strokes.length || ev.strokes.length > indices.length) return p;
      const hits = new Map<string, number>();
      for (const line of ev.strokes) {
        const key = JSON.stringify(line);
        hits.set(key, (hits.get(key) ?? 0) + 1);
      }
      for (const i of indices) {
        const key = JSON.stringify(strokes[i]), n = hits.get(key);
        if (!n) continue;
        remove.add(i);
        if (n === 1) hits.delete(key);
        else hits.set(key, n - 1);
        if (!hits.size) break;
      }
      if (hits.size) return p;
    } else if (op === 'undo') remove.add(indices[indices.length - 1]);
    else if (op === 'clear') for (const i of indices) remove.add(i);
    else if (op !== 'restore') return p;
    const kept = strokes.filter((_, i) => !remove.has(i)).concat(restore);
    const erased = remove.size ? { target, strokes: [...remove].map(i => strokes[i]) } : undefined;
    if (draft) {
      const drafts = { ...kid.drafts };
      if (kept.length) drafts[target] = kept;
      else delete drafts[target];
      return { ...p, kid: { ...kid, drafts, erased } };
    }
    // 恢复时不把旧笔重新当作指给老师的圈。
    const ids = inkRingIds(kid).filter((_, i) => !remove.has(i)).concat(restore.map(() => null));
    return { ...p, kid: { ...kid, ink: kept, erased, inkRingIds: ids, rings: kid.rings?.filter(r => ids.includes(r.id)) } };
  });
}

export function lessonStep(l: Lesson, ev: LessonEvent): Lesson {
  switch (ev.t) {
    case 'act':
      return lessonAct(l, ev.act);
    case 'practice': {
      const p = lessonPage(l), q = ev.question;
      if (p?.kind !== 'book' || !p.notebook || (q && !p.pages.includes(q.page))) return l;
      return { ...l, practice: q, strip: null, look: null, hanzi: null };
    }
    case 'cut':
      return cutStep(l, ev);
    case 'guided': {
      const key = l.practice && practiceKey(l.practice);
      if (!key || key !== ev.key) return l;
      return onLessonPage(l, p => {
        let kid = p.kid;
        if (ev.method) {
          const visits = kid.guideVisits?.[key] ?? [];
          const clip = ev.peek ? 'peek' as const : ev.help;
          const last = visits.at(-1);
          if (ev.done && (!last || last.done || last.method !== ev.method || last.clip !== clip)) return p;
          const next = [...(ev.done ? visits.slice(0, -1) : visits.slice(-5)), { method: ev.method, clip, done: !!ev.done }];
          kid = { ...kid, guideVisits: { ...kid.guideVisits, [key]: next } };
          // 只看过观察段，下一次仍可请求完整提示。
          if (ev.peek) return { ...p, kid };
        }
        const field = ev.done ? 'guidanceDone' : 'guidance';
        const prior = kid[field]?.[key], started = kid.guidance?.[key];
        if (prior === ev.help || prior === 'example' || (ev.done && started !== ev.help && started !== 'example'))
          return kid === p.kid ? p : { ...p, kid };
        return { ...p, kid: { ...kid, [field]: { ...kid[field], [key]: ev.help } } };
      });
    }
    case 'editInk':
      return editBookInk(l, ev);
    case 'stroke': {
      if (!ev.pts.length) return l;
      const pts = ev.pts.slice(0, LS_INK_POINTS);
      // 草稿是孩子自己的纸，坐标已经从题下换成纸内坐标。过期的笔不能落到下一题。
      if (ev.strip?.startsWith('@') && ev.strip !== l.strip) {
        if (!l.practice || ev.strip !== '@' + draftKey(l.practice)) return l;
        const key = draftKey(l.practice), start = l.practice.start;
        return onLessonPage(l, p => ({ ...p, kid: { ...p.kid, erased: undefined,
          draftStarts: { ...p.kid.draftStarts, [key]: start },
          drafts: { ...p.kid.drafts, [key]: [...(p.kid.drafts?.[key] ?? []), pts] } } }));
      }
      // 落在白纸条上的(那一条开着才算):跟着白纸条,收起来就看不见
      const strip = ev.strip && ev.strip === l.strip && lessonStrip(l) ? ev.strip : null;
      if (strip) return onLessonPage(l, (p) => ({ ...p, kid: { ...p.kid, stripInk: { ...p.kid.stripInk, [strip]: [...(p.kid.stripInk[strip] ?? []), pts].slice(-LS_INK_MAX) } } }));
      return onLessonPage(l, (p) => {
        const book = p.kind === 'book' && p.notebook;
        const first = book ? 0 : -LS_INK_MAX;
        const ink = [...p.kid.ink, pts].slice(first);
        if (book && p.kid.erased) p = { ...p, kid: { ...p.kid, erased: undefined } };
        const ring = ev.strip ? undefined : ev.ring;
        if (!ring && !p.kid.inkRingIds && !p.kid.rings?.length) return { ...p, kid: { ...p.kid, ink } };
        const ids = [...inkRingIds(p.kid), ring?.id ?? null].slice(first);
        if (!ring) return { ...p, kid: { ...p.kid, ink, inkRingIds: ids } };
        const rings = p.kid.rings ?? [];
        const pending = [...rings.filter((r) => !r.job), { ...ring, pts }];
        const evicted = pending.length > LS_RINGS_MAX ? pending.shift() : undefined;
        return { ...p, kid: { ...p.kid, ink, inkRingIds: evicted ? ids.map((id) => id === evicted.id ? null : id) : ids,
          rings: [...rings.filter((r) => r.job), ...pending] } };
      });
    }
    case 'ringsSent':
      return onLessonPage(l, (p) => {
        if (!p.kid.rings?.length) return p;
        const rings = p.kid.rings.filter((r) => !r.job || r.job === ev.job).map((r) =>
          !r.job && ev.ids.includes(r.id) ? { ...r, job: ev.job, sent: l.said ?? 0 } : r);
        return { ...p, kid: { ...p.kid, rings } };
      });
    case 'ringSecond':
      return onLessonPage(l, (p) => p.kid.rings?.some((r) => r.job === ev.job && ringFresh(r))
        ? { ...p, kid: { ...p.kid, rings: p.kid.rings.map((r) => r.job === ev.job ? { ...r, old: true } : r) } } : p);
    case 'wipe':
      return onLessonPage(l, (p) => {
        const open = l.strip && p.kid.stripInk[l.strip]?.length ? l.strip : null;
        if (!p.kid.ink.length && !open) return p;
        const stripInk = { ...p.kid.stripInk };
        if (open) delete stripInk[open];
        if (open && p.kind === 'book' && p.notebook) return { ...p, kid: { ...p.kid, stripInk } };
        return { ...p, kid: { ...p.kid, rings: [], inkRingIds: [], ink: [], stripInk } };
      });
    case 'reveal':
      return onLessonPage(l, (p) => (p.kid.revealed.includes(ev.text) ? p : { ...p, kid: { ...p.kid, revealed: [...p.kid.revealed, ev.text] } }));
    case 'pick':
      return onLessonPage(l, (p) => ({ ...p, kid: { ...p.kid, picked: [...p.kid.picked, ev.text].slice(-LS_PICK_MAX) } }));
    case 'hanziOff':
      return l.hanzi && l.hanzi.n === ev.n ? { ...l, hanzi: null } : l;
    case 'view':
      return lessonPage(l) ? { ...l, view: ev.box, viewSpace: ev.space } : l;
    case 'cell': {
      if (!ev.id) return l;
      return onLessonPage(l, (p) => {
        const cells = { ...(p.kid.cells ?? {}) };
        const strokes = ev.strokes.filter((st) => st.length).slice(0, LS_CELL_STROKES).map((st) => st.slice(0, LS_INK_POINTS));
        if (!strokes.length && !cells[ev.id]) return p;
        delete cells[ev.id];
        if (strokes.length) {
          // 只有临时纸写满了才丢最早写的那一格
          const keys = Object.keys(cells);
          if (keys.length >= LS_CELLS_MAX && !(p.kind === 'book' && p.notebook)) delete cells[keys[0]];
          cells[ev.id] = strokes;
        }
        return { ...p, kid: { ...p.kid, cells } };
      });
    }
    case 'said':
      return { ...l, said: (l.said ?? 0) + 1 };
    case 'round': {
      const pages = l.pages.map((page) => {
        const p = dropLineMarks(page);
        if (!p.kid.rings?.some((r) => r.job && r.job !== ev.job)) return p;
        return { ...p, kid: { ...p.kid, rings: p.kid.rings.filter((r) => !r.job || r.job === ev.job) } };
      });
      return pages.some((p, i) => p !== l.pages[i]) ? { ...l, pages } : l;
    }
    case 'turn':
      return onLessonPage(l, (p) => ({ ...p, kid: { ...p.kid, turns: { ...p.kid.turns, [ev.item]: ((Math.round(ev.deg) % 360) + 360) % 360 } } }));
    case 'photo': {
      if (l.at !== LS_PHOTO_PAGE) l = onLessonPage(l, dropRings);
      const had = l.pages.find((p) => p.id === LS_PHOTO_PAGE);
      const old = had && had.kind === 'photo' ? had.photos : [];
      const add = ev.photos.filter((x) => x.w > 0 && x.h > 0 && !old.some((o) => o.src === x.src)).map((x) => (ev.day ? { ...x, day: ev.day } : x));
      if (!add.length) return had ? { ...l, at: LS_PHOTO_PAGE } : l;
      const photos = [...old, ...add];
      const page: LessonPage = had && had.kind === 'photo' ? { ...had, photos } : { id: LS_PHOTO_PAGE, kind: 'photo', title: ev.day ? ev.book ?? LS_HOMEWORK : LS_PHOTO_PAGE, photos, pick: ev.pick, ...(ev.day ? { day: ev.day } : {}), ...emptyLayers() };
      const pages = had ? l.pages.map((p) => (p === had ? page : p)) : [...l.pages, page].slice(-LS_PAGES_MAX);
      // 窗移到新拍的第一张的顶上(当老师「看」了它:舞台照 look.n 移窗);作业本里是今天的第几张
      const first = old.length;
      const b = photoSheetBox(photos, first, page.day, page.origin, page.cardRuns);
      const nth = page.kind === 'photo' && page.day ? photos.filter((x) => photoDay(x, page.day!) === page.day).length - add.length : first;
      return { ...l, pages, at: LS_PHOTO_PAGE, strip: null, hanzi: null, view: null, viewSpace: undefined, look: { label: `第${nth + 1}张`, box: [b[0], b[1], b[2], Math.min(b[3], b[1] + LS_W * 0.6)], n: (l.look?.n ?? 0) + 1 } };
    }
  }
}

/** 这一节(老师那一轮)落进来了:记下它的 job(孩子端回来时不再落一遍) */
export const lessonDone = (l: Lesson, job: string): Lesson => (l.jobs.includes(job) ? l : { ...l, jobs: [...l.jobs, job].slice(-LS_JOBS_MAX) });

/** 一节里的动作照先后都落上(第一句前面的、每一句的;落不了的跳过) */
export function lessonActs(l: Lesson, acts: readonly { do?: LessonAct }[]): Lesson {
  return acts.reduce((s, a) => (a.do ? lessonStep(s, { t: 'act', act: a.do }) : s), l);
}

/** 带动作没有 */
const hasActs = (sec: { acts?: readonly { do?: LessonAct }[]; lines: readonly { acts?: readonly { do?: LessonAct }[] }[] }): boolean => Boolean(sec.acts?.some((a) => a.do) || sec.lines.some((x) => x.acts?.some((a) => a.do)));

/**
 * 老师的一节整个落进这节课(服务端定稿时;孩子端一句一句落,照的是同一个先后):
 * 先收上一轮的圈、划、加点(round),再落第一句前面的动作,再一句一句:落这一句的动作、said 加一。没带动作的一节只收上一轮的
 */
export function lessonSection(l: Lesson, sec: { acts?: readonly { do?: LessonAct }[]; lines: readonly { acts?: readonly { do?: LessonAct }[] }[] }, job?: string): Lesson {
  let s = lessonStep(l, { t: 'round', job });
  if (!hasActs(sec)) return s;
  s = lessonActs(s, sec.acts ?? []);
  for (const line of sec.lines) s = lessonStep(lessonActs(s, line.acts ?? []), { t: 'said' });
  return s;
}
