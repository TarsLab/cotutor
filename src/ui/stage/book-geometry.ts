/**
 * 课本、照片与作业本共用的纸面坐标。热区和拍照区在缩放或换页后仍须与原纸、原笔对齐。
 * 由 BookStage 铺页和处理命中，窗图只读已铺好的底图和位置。
 */
import type * as Pdfjs from 'pdfjs-dist';
import { bookFrame, bookPageAt, type BookSheet, type PhotoPart, type ReadPart, type SceneCell } from '../../chalk/index.ts';
import { PHOTO_GAPS, homeworkPaper, photoDay, weekOf } from '../../board/lesson.ts';
import { paperBox, paperOffset } from '../../board/photo-strip.ts';
import { HOMEWORK_TITLE, type BookPage, type LessonPage, type PhotoSpace, type ZonePage } from '../../schema/index.ts';
import type { ProseCell } from './book-prose.tsx';
import type { WritingCell } from './book-practice-page.tsx';
import type { PageMaterial } from './book-material.ts';

export type Box = [number, number, number, number];
/** 这一页铺好的样子:铺的什么(课本的 PDF、照片、白纸)、各页在场景里的位置、每页先画的那张、页的行与字(点字用,后到) */
export interface Geo extends PageMaterial {
  loadingInk?: boolean;
  key: string;
  /** 驻留的转屏监听跨课复用，视窗和窗图须归到取样时实际铺好的那一课。 */
  bookPage?: string;
  /** 课本的 PDF(重画清楚的那一块要它);照片、白纸没有 */
  pdf: Pdfjs.PDFDocumentProxy | null;
  /** 本课 PDF 底图统一的目标宽度。铺到一半时其余画布还只有浏览器的默认尺寸。 */
  basePx: number;
  sheets: (BookSheet & { w: number; h: number })[];
  height: number;
  aspect: number;
  base: Map<number, HTMLCanvasElement>;
  /** 先画的那张已经画好的页(交窗里的图要等窗里的页都画好) */
  drawn: Set<number>;
  /** 这一页从头铺到尾了：页都画过，行和字也等到了。翻走时没铺完的，翻回来要重铺 */
  laid?: boolean;
  previewed?: boolean;
  pdfPage?: number;
  lines: BookPage[];
  /** 课本这一课挑好的分块(孩子端那份;/api/kid/textbook/lines 一起给的):能写的格、点读的段照它 */
  zones?: ZonePage[];
  /** 题目已经出现在 PDF 上、点播数据还在路上时，记住孩子最后点的纸面位置。 */
  pendingBookTap?: { x: number; y: number; hand: number };
  /** 翻课的旧笔还没到，先记下点的格；空写字板一旦打开就不会再接收旧笔。 */
  pendingPad?: { cell: SceneCell; hand: number; browse: boolean };
  workbookSubject?: string;
  /** 字行拉完了(课本拉到了、照片认完了;白纸本来就没有):这时还找不到字行的「看」整块铺底 */
  linesDone: boolean;
  /** 文字和分块到齐后合并的原书格，只含位置与书写类型，随本次铺页一起失效。 */
  writingCells?: WritingCell[];
  /** 作业本:分割线、最后那张白纸 */
  hw: HwGeo | null;
  /** 照片页:每张认出的栏目(拍的英语书朗读一个栏目一块;认到了才有)、认完了的那几张(认完才切块,认的时候块不跟着变) */
  parts?: (PhotoPart[] | undefined)[];
  done?: Set<number>;
}

/** 首拍白纸的高度(场景坐标) */
const HW_PAPER_H = 760;
/** 照片册已经铺到的上边缘(origin)、末页白纸的位置(tail)、分割线与每天的起点。 */
export interface HwGeo {
  paper: ReturnType<typeof homeworkPaper>;
  space: PhotoSpace | null;
  origin: number;
  today: string;
  tail: number;
  /** 今天拍过了(白纸上的话不一样) */
  shot: boolean;
  /** 作业本续拍区从照片底边算起，照片间隙也算在里面。 */
  more: boolean;
  hasCards: boolean;
  headers: ReturnType<typeof homeworkPaper>['headers'];
  cards: ReturnType<typeof homeworkPaper>['cards'];
  dividers: { top: number; h: number; day: string; week?: string }[];
  days: { day: string; top: number }[];
}
const WEEKDAY = '日一二三四五六';
const dateOf = (day: string): Date => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
/** 分割线上的一行:今天、星期一 */
export const dayLabel = (day: string, today: string): string => (day === today ? '今天' : `星期${WEEKDAY[dateOf(day).getUTCDay()]}`);
/** 周的宽条:「11月23日 – 29日」,跨月「11月30日 – 12月6日」 */
function weekLabel(day: string): string {
  const a = dateOf(weekOf(day)), b = new Date(a.getTime() + 6 * 86_400_000);
  const m1 = a.getUTCMonth() + 1, m2 = b.getUTCMonth() + 1;
  return `${m1}月${a.getUTCDate()}日 – ${m2 === m1 ? '' : `${m2}月`}${b.getUTCDate()}日`;
}
/** 日期、纸头、字卡和照片共用课状态里的纸面位置。 */
export function hwGeo(p: Extract<LessonPage, { kind: 'photo' }>, paper: ReturnType<typeof homeworkPaper>, space: PhotoSpace | null): HwGeo {
  const today = p.day!;
  const y = (v: number): number => v + paperOffset(space, v);
  const dividers = paper.dividers.map(d => ({ ...d, top: y(d.top) }));
  const headers = paper.headers.map(h => ({ ...h, top: y(h.top) }));
  const cards = paper.cards.map(c => ({ ...c, box: paperBox(space, c.box), content: paperBox(space, c.content) }));
  const shot = p.photos.some(ph => photoDay(ph, today) === today);
  const hasCards = headers.some(header => header.day === today);
  return {
    today, origin: p.origin ?? 0, paper, space, tail: y(paper.tail), headers, cards,
    shot, hasCards, more: p.title === HOMEWORK_TITLE && shot && !hasCards,
    dividers: dividers.map(d => d.h === PHOTO_GAPS.week ? { ...d, week: weekLabel(d.day) } : d), days: dividers,
  };
}

/** 画拍照区与限制滚动用同一段纸面。续拍区按屏幕像素排，首拍和字卡保留半屏，转回来时仍能停在原处。 */
export const captureTop = (hw: HwGeo): number => hw.more ? hw.tail - PHOTO_GAPS.same : hw.tail;
export function captureHeight(hw: HwGeo, vh: number, scale: number): number {
  if (hw.more) return Math.min(240, vh / 2) / scale;
  const half = vh / (2 * scale);
  return hw.hasCards ? half : Math.max(HW_PAPER_H, half);
}
export const captureBottom = (hw: HwGeo, vh: number, scale: number): number => captureTop(hw) + captureHeight(hw, vh, scale);

/** 老师要看的那一块 → 窗里留出来的那一块(四周留边、太小放大;src/chalk/kit/book.ts 的 bookFrame) */
export const frameBox = (box: Box, sheets: readonly BookSheet[]): Box => { const f = bookFrame(box, sheets); return [f[0], f[1], f[0] + f[2], f[1] + f[3]]; };

/** 一页怎么铺:几张(各自的宽高,PDF 的点或照片的像素)、几号;白纸的高跟着白纸条 */
export function sourceKey(p: LessonPage | null, whiteH: number): string {
  if (!p) return '';
  if (p.kind === 'book') return JSON.stringify(['book', p.id, p.entry, p.pages, p.cut, p.startY]);
  if (p.kind === 'courseware') return p.id;
  if (p.kind === 'photo') return JSON.stringify(['photo', p.day, p.origin, p.photos.map(ph => ph.src), p.cardRuns?.map(r => [r.day, r.after, r.cards.map(c => [c.char, c.reading, c.word])])]);
  if (p.kind === 'workbook') return `workbook|${p.src}|${p.sheets.length}`;
  return `white|${Math.ceil(whiteH / 400)}`;
}
export const paddedBox = ([l, t, r, b]: Box, pad: number): Box => [l - pad, t - pad, r + pad, b + pad];

/** 整块预览按页分别合框，避开中间的页脚和页眉。 */
export function readPreviewBoxes(part: ReadPart | undefined, sheets: readonly BookSheet[]): Box[] {
  if (!part) return [];
  const pages = new Map<number, Box>();
  for (const [l, t, r, b] of part.says.flat()) {
    const n = bookPageAt(sheets, (t + b) / 2);
    if (n === undefined) continue;
    const box = pages.get(n);
    pages.set(n, box ? [Math.min(l, box[0]), Math.min(t, box[1]), Math.max(r, box[2]), Math.max(b, box[3])] : [l, t, r, b]);
  }
  return [...pages.values()].map(box => paddedBox(box, 8));
}

const TOC_GROW = 0.2;
/** 目录上每一项能点的范围:那一行左右各宽一点,上下撑到和上下邻行(左右叠着的)之间的中线,最多再撑 TOC_GROW 行高 */
export function tocAreas(entries: readonly { title: string; box: Box }[]): { title: string; box: Box; hit: Box }[] {
  return entries.map((e) => {
    const [x1, y1, x2, y2] = e.box;
    const h = y2 - y1, grow = h * TOC_GROW;
    const side = entries.filter((o) => o !== e && o.box[0] < x2 && o.box[2] > x1);
    const above = Math.max(-Infinity, ...side.filter((o) => o.box[3] <= y1).map((o) => o.box[3]));
    const below = Math.min(Infinity, ...side.filter((o) => o.box[1] >= y2).map((o) => o.box[1]));
    const top = Math.max(y1 - grow, Number.isFinite(above) ? (above + y1) / 2 : -Infinity);
    const bottom = Math.min(y2 + grow, Number.isFinite(below) ? (y2 + below) / 2 : Infinity);
    return { title: e.title, box: e.box, hit: [x1 - 12, top, x2 + 12, bottom] as Box };
  });
}

/** 场景里的一格是不是跟学题的这一空 */
export const overlaps = ({ top, sy, box: [l, t, r, b] }: ProseCell, cell: Box) => {
  const x = (cell[0] + cell[2]) / 2, y = (cell[1] + cell[3]) / 2;
  return x >= l && x <= r && y >= top + sy * t && y <= top + sy * b;
};
