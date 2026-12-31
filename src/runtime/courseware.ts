/**
 * 选页存在话题里。家长收回页、换老师、孩子再挑页都经这里核对。
 * 每次重排换一个页 id，旧的窗图、讲稿、录音和笔事件不能落到另一组页上。
 */
import { randomUUID } from 'node:crypto';
import { LESSON_INK_MAX, type Lesson, type LessonPage, type Workspace } from '../schema/index.ts';
import { lessonInit, lessonPage, lessonStep } from '../board/lesson.ts';
import { bookPageAt, courseSheets } from '../chalk/index.ts';
import { courseSource, findCourse, openedCourse } from '../memory/courseware.ts';
import { courseSizes } from '../memory/course-pages.ts';
import { readLesson, updateLesson } from './journal/lesson-store.ts';

type Page = Extract<LessonPage, { kind: 'courseware' }>;
export function courseAt(page: Page, lesson: Lesson) {
  const box = lesson.view ?? lesson.look?.box;
  return (box && bookPageAt(courseSheets(page.sheets), (box[1] + box[3]) / 2)) || page.sheets[0].n;
}

function reflow(old: Lesson, page: Omit<Page, 'teacher' | 'kid' | 'open'>, allowed: Set<number>): Lesson {
  const next = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
  const previous = lessonPage(old);
  if (previous?.kind !== 'courseware') return next;
  next.jobs = old.jobs;
  const before = courseSheets(previous.sheets), after = courseSheets(page.sheets);
  const n = courseAt(previous, old);
  const anchor = after.find(s => s.n >= n) ?? after[after.length - 1];
  const top = before.find(s => s.n === n)!.top;
  const view = old.view;
  const y = anchor.top + (anchor.n === n && view ? view[1] - top : 0);
  if (view || y) next.view = [view?.[0] ?? 0, y, view?.[2] ?? 1000, y + (view ? view[3] - view[1] : Math.min(anchor.height, 850))];
  const ink: NonNullable<Lesson['courseInk']> = { ...old.courseInk };
  for (const stroke of previous.kid.ink) {
    const s = stroke.length && before.find(s => stroke[0][1] >= s.top && stroke[0][1] <= s.top + s.height);
    if (s) (ink[s.n] ??= []).push(stroke.map(([x, y]) => [x, y - s.top]));
  }
  const dest = next.pages[0].kid;
  for (const s of after) {
    for (const stroke of ink[s.n] ?? []) dest.ink.push(stroke.map(([x, y]) => [x, y + s.top]));
    delete ink[s.n];
  }
  dest.ink = dest.ink.slice(-LESSON_INK_MAX);
  next.courseInk = Object.fromEntries(Object.entries(ink).filter(([n]) => allowed.has(Number(n))));
  return next;
}

interface Choice { base: string; pages: number[] }
export async function courseLesson(ws: Workspace, tutor: string, date: string, thread: string,
  opts: { open?: string; choice?: Choice; now?: Date } = {}) {
  const old = await readLesson(ws, tutor, date, thread);
  const p = lessonPage(old);
  const id = p?.kind === 'courseware' ? p.src : opts.open;
  if (!id || (p && (p.kind !== 'courseware' || opts.open && opts.open !== p.src))) return null;
  const item = await findCourse(ws, id, tutor);
  // 整组页都已收回，不能在以后重新放开某页时又续到这张旧纸上。
  const retire = async () => {
    if (p) await updateLesson(ws, tutor, date, thread, l => l.at === p.id ? lessonInit() : l);
    return null;
  };
  if (!item) return retire();
  const { record: c } = item;
  const allowed = new Set(c.pages);
  if (p && !p.sheets.some(s => allowed.has(s.n))) return retire();
  const choice = opts.choice;
  if (choice && (choice.base !== p?.id || !choice.pages.length || choice.pages.some(n => !allowed.has(n)))) return null;
  if (opts.now) await openedCourse(ws, id, opts.now);
  const selected = new Set(choice?.pages ?? (p ? p.sheets.map(s => s.n) : c.pages));
  const pages = c.pages.filter(n => selected.has(n));
  if (!pages.length) return null;
  if (p && p.revision === c.revision && p.sheets.length === pages.length && p.sheets.every((s, i) => s.n === pages[i])) {
    return { lesson: old, pages: c.pages };
  }
  const sizes = await courseSizes(await courseSource(ws, item));
  if (sizes.length !== c.total) return null;
  const sheets = pages.map(n => ({ n, w: 1000, h: sizes[n - 1].h * 1000 / sizes[n - 1].w }));
  const next = { kind: 'courseware', tutor, id: '课件#' + randomUUID(), src: id, pick: false, title: c.name, revision: c.revision, sheets } as const;
  const lesson = await updateLesson(ws, tutor, date, thread, l => l.at === old.at ? reflow(l, next, allowed) : l);
  if (lesson.at !== next.id || (await findCourse(ws, id, tutor))?.record.revision !== c.revision) return null;
  return { lesson, pages: c.pages };
}

export function publicLesson({ courseInk: _hidden, lastBookSave: _receipt, ...lesson }: Lesson): Lesson { return lesson; }
