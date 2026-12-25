/**
 * 「学到这儿」:一册课本里的一条横线。线以上孩子学过了，线以下还不知道。学校讲的、自己提前学的都算，不说明会不会，也不是上次读到哪。
 * 这里是存的形状和走线的规则(纯函数)。读写在 src/memory/learned.ts，线索从哪来在 src/runtime/learned.ts，方砖和改线的那一页在 src/ui/kid/learned.ts。
 * 走线宁可慢:慢了，老师多问一句；快了，老师会用孩子没学过的方法。
 */
import { z } from 'zod';
import { bookLessonKey, type BookIndex, type BookLesson } from './textbook.ts';
import { walkZones, type Zone, type ZonePage } from './zones.ts';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** 线停在哪:PDF 第几页、页上多高(千分比)。label = 画在哪道题下面；entry = 整课学完时那一课的目录键。都没有 = 画在这一页的页底 */
const place = z.object({
  page: z.number().int().positive(), y: z.number().min(0).max(1000),
  label: z.string().min(1).max(80).optional(), entry: z.string().min(1).max(200).optional(),
});
export type LearnedPlace = z.infer<typeof place>;

/** 看什么画的:得了勋章的题、作业照片、按课听写、孩子自己说学过、手动改的 */
export const LEARNED_BY = ['medal', 'homework', 'dictation', 'said', 'hand'] as const;
export type LearnedBy = (typeof LEARNED_BY)[number];
const line = z.object({ place, by: z.enum(LEARNED_BY), on: day });
export type LearnedLine = z.infer<typeof line>;

/** waiting = 跳得远、在等另一天第二条的线索；hand = 上次手动改的时刻，以前的线索不再算 */
export const LearnedSchema = z.object({ line: line.nullable(), waiting: line.optional(), hand: z.string().optional() });
export type Learned = z.infer<typeof LearnedSchema>;
export const NO_LINE: Learned = { line: null };

/** 一条线索。at = 事情发生的时刻(照片按拍的时候)，on = 那天的本地日期 */
export interface LearnedClue { place: LearnedPlace; by: Exclude<LearnedBy, 'hand'>; on: string; at: string }

/** 孩子在改线的那一页点中的地方:一道题的块，或整页(认不出题的页) */
export const LearnedChangeSchema = z.object({
  source: z.string().regex(/^[0-9a-f]{64}$/), page: z.number().int().positive(), zone: z.string().min(1).max(80).optional(),
}).strict();

export const placeOrder = (a: Pick<LearnedPlace, 'page' | 'y'>, b: Pick<LearnedPlace, 'page' | 'y'>): number => a.page - b.page || a.y - b.y;

/** 一课接一课的那一层:语文是课和园地(合篇里的单首不另算一课)，数学是单元下面最小的课题 */
export function learnedCourses(index: Pick<BookIndex, 'lessons' | 'layout'>): BookLesson[] {
  const all = index.lessons.filter(l => l.kind !== 'other');
  const holds = (l: BookLesson) => all.some(c => c !== l && c.parent === l.title && c.pages[0] >= l.pages[0] && c.pages[1] <= l.pages[1]);
  return (index.layout === 'prose' ? all.filter(l => !l.parent) : all.filter(l => !holds(l))).sort((a, b) => a.pages[0] - b.pages[0]);
}

const entryOf = (index: Pick<BookIndex, 'lessons'>, at: LearnedPlace) => at.entry ? index.lessons.find(l => bookLessonKey(l) === at.entry) : undefined;

/** 线停在第几课:整课学完的认那一课，其余按页找最后开始的一课。第一课以前是 -1 */
function courseAt(index: Pick<BookIndex, 'lessons' | 'layout'>, courses: readonly BookLesson[], at: LearnedPlace): number {
  const entry = entryOf(index, at);
  const exact = entry ? courses.findIndex(l => l === entry || (entry.parent === l.title && l.pages[0] <= entry.pages[0] && entry.pages[1] <= l.pages[1])) : -1;
  return exact >= 0 ? exact : courses.filter(l => l.pages[0] <= at.page).length - 1;
}

/**
 * 来了一条线索。线只往后走:这一课和下一课算近，当天就走；再远要等另一天的第二条，停在两条里靠前的那处。
 * 还没有线就照这一条画。手动改过以后，只看改动之后的事。不用动时原样还回来。
 */
export function stepLearned(index: Pick<BookIndex, 'lessons' | 'layout'>, state: Learned, clue: LearnedClue): Learned {
  if (state.hand && clue.at <= state.hand) return state;
  const next: LearnedLine = { place: clue.place, by: clue.by, on: clue.on };
  const { line: now, waiting, ...rest } = state;
  if (!now) return { ...rest, line: next };
  if (placeOrder(clue.place, now.place) <= 0) return state;
  const courses = learnedCourses(index);
  const far = (from: LearnedLine, to: LearnedLine) => courseAt(index, courses, to.place) > courseAt(index, courses, from.place) + 1;
  // 线走近了，等着的那条不再远，也不自己补走
  const keep = (at: LearnedLine, w: LearnedLine | undefined): Learned => ({ ...rest, line: at, ...(w && placeOrder(w.place, at.place) > 0 && far(at, w) ? { waiting: w } : {}) });
  if (!far(now, next)) return keep(next, waiting);
  if (!waiting) return { ...rest, line: now, waiting: next };
  const [front, back] = placeOrder(waiting.place, next.place) <= 0 ? [waiting, next] : [next, waiting];
  // 同一天的两条只算一条，留靠前的
  if (waiting.on === next.on) return front === waiting ? state : { ...rest, line: now, waiting: front };
  return keep(front, back);
}

/** 整课学完，线画在这一课的最后。合篇里的单首停在下一首的篇题上 */
export function lessonEnd(entry: BookLesson): LearnedPlace {
  return { page: entry.pages[1], y: entry.part?.bottom ?? 1000, entry: bookLessonKey(entry) };
}

/** 线停着的那一课:整课学完的认那一课，其余取包着这处的最小一节 */
export function learnedLesson(index: Pick<BookIndex, 'lessons'>, at: LearnedPlace): BookLesson | undefined {
  const top = (l: BookLesson) => l.pages[0] === at.page ? l.part?.top ?? 0 : 0;
  const bottom = (l: BookLesson) => l.pages[1] === at.page ? l.part?.bottom ?? 1000 : 1000;
  return entryOf(index, at) ?? index.lessons.filter(l => l.kind !== 'other' && l.pages[0] <= at.page && at.page <= l.pages[1] && top(l) < at.y && at.y <= bottom(l))
    .sort((a, b) => (a.pages[1] - a.pages[0]) - (b.pages[1] - b.pages[0]) || Number(!!b.parent) - Number(!!a.parent))[0];
}

/** 给首页、课本和老师看的一条线。title = 课名，what = 哪道题，或「整课」 */
export interface LearnedView { page: number; y: number; printed: number | null; title: string | null; what: string | null; by: LearnedBy; on: string }
export function learnedView(index: Pick<BookIndex, 'lessons' | 'pages'>, state: Learned): LearnedView | null {
  if (!state.line) return null;
  const { place: at, by, on } = state.line;
  const printed = index.pages.find(p => p.n === at.page)?.printed ?? 0;
  return { page: at.page, y: at.y, printed: printed > 0 ? printed : null, title: learnedLesson(index, at)?.title ?? null,
    what: at.label ?? (at.entry ? '整课' : null), by, on };
}

const NAMES: Record<LearnedBy, string> = { medal: '勋章', homework: '作业', dictation: '听写', said: '', hand: '' };
/** 「12月24日」 */
export function learnedDay(on: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(on);
  return m ? `${Number(m[1])}月${Number(m[2])}日` : '';
}
/** 这条线看什么画的:「看12月24日的勋章」「听你12月20日说的」「12月25日手动改的」 */
export function learnedWhy({ by, on }: Pick<LearnedLine, 'by' | 'on'>, child = '你'): string {
  const d = learnedDay(on);
  return by === 'hand' ? d + '手动改的' : by === 'said' ? `听${child}${d}说的` : `看${d}的${NAMES[by]}`;
}

/** 认得出目录和印刷页码的课本才画得了线。只认出一小截的(按级别学的英语书)不算 */
export const canLearn = (index: Pick<BookIndex, 'lessons' | 'pages' | 'layout' | 'sha256'>): boolean =>
  Boolean(index.sha256) && learnedCourses(index).length > 0 && index.pages.filter(p => (p.printed ?? 0) > 0).length * 2 > index.pages.length;

/** 线能停在下面的一道题。ids = 这道题和它里面各小块的 id，得勋章的可能是其中一块 */
export interface LearnedSpot { page: number; zone: string; ids: string[]; label: string; top: number; bottom: number; y: number }
/** 题和题中间最多往下让多少(千分比)。末一题没有下一题，也只让这么多 */
const SPOT_GAP = 20;

/**
 * 几页上能停线的题:例题、题，里面没有题的栏目自己算一处；自然段、写字格不算。
 * 跨页的题停在末一截下面，所以要连着后一页一起给，不然当它没有跨页。
 */
export function learnedSpots(pages: readonly ZonePage[]): LearnedSpot[] {
  const goesOn = new Set<string>();
  for (const p of pages) walkZones(p.zones, z => { if (z.cont) goesOn.add(z.cont); });
  return pages.flatMap(({ page, zones }) => {
    const found: LearnedSpot[] = [];
    const visit = (z: Zone): boolean => {
      const task = z.kind === 'problem' || z.kind === 'example';
      if (!task && z.kind !== 'column') return false;
      const first = found.length;
      if (!task && (z.children ?? []).map(visit).some(Boolean)) {
        // 栏目名归它下面的头一题，前一题的线不能画到栏目名底下
        if (found[first]) found[first].top = Math.min(found[first].top, z.box[1]);
        return true;
      }
      const ids: string[] = [];
      walkZones([z], c => { ids.push(c.id); });
      if (!goesOn.has(z.id)) found.push({ page, zone: z.id, ids, label: z.label, top: z.box[1], bottom: z.box[3], y: z.box[3] });
      return true;
    };
    zones.forEach(visit);
    for (const s of found) {
      const below = Math.min(1000, ...found.filter(o => o !== s && o.top >= s.bottom).map(o => o.top));
      s.y = Math.round((s.bottom + Math.min((below - s.bottom) / 2, SPOT_GAP)) * 10) / 10;
    }
    return found.sort((a, b) => a.y - b.y);
  });
}

/** 线画在这道题下面 */
export const spotPlace = (s: LearnedSpot): LearnedPlace => ({ page: s.page, y: s.y, label: s.label });
