/** 孩子确认的学校进度按整册 PDF 指纹存页序号。阅读器与老师从当前索引取对应课名和印刷页码。 */
import { z } from 'zod';
import { bookLessonKey, type BookIndex } from './textbook.ts';

const position = z.object({ page: z.number().int().positive() });
const revision = z.number().int().nonnegative();
export const SchoolProgressSchema = z.object({
  revision, current: position.nullable(), previous: position.nullable().optional(),
});
export type SchoolProgress = z.infer<typeof SchoolProgressSchema>;
export type SchoolPosition = z.infer<typeof position>;
const change = z.object({ source: z.string().regex(/^[0-9a-f]{64}$/), revision });
export const SchoolChangeSchema = z.union([
  change.extend({ mark: position }).strict(), change.extend({ undo: z.literal(true) }).strict(),
]);
export type SchoolChange = z.infer<typeof SchoolChangeSchema>;

export function schoolEntries(index: BookIndex) {
  return index.lessons.filter(l => l.kind !== 'other').map(l => ({
    key: bookLessonKey(l), title: l.title,
    pages: index.pages.filter(p => p.n >= l.pages[0] && p.n <= l.pages[1] && p.printed !== null && p.printed > 0)
      .map(p => ({ page: p.n, printed: p.printed! })),
  })).filter(l => l.pages.length);
}

export function schoolLocation(index: BookIndex, mark: SchoolPosition | null) {
  if (!mark) return null;
  const printed = index.pages.find(p => p.n === mark.page)?.printed ?? 0;
  const entry = index.lessons.filter(l => l.kind !== 'other' && l.pages[0] <= mark.page && mark.page <= l.pages[1])
    .sort((a, b) => (a.pages[1] - a.pages[0]) - (b.pages[1] - b.pages[0]) || Number(!!b.parent) - Number(!!a.parent))[0];
  return { page: mark.page, printed: printed > 0 ? printed : null,
    ...(entry ? { entry: bookLessonKey(entry), title: entry.title } : {}) };
}

/** 目录键只在给阅读器回信时补上，旧设备也能用当前目录回显标记。 */
export function schoolView(index: BookIndex, state: SchoolProgress) {
  return { revision: state.revision, current: schoolLocation(index, state.current),
    ...(state.previous !== undefined ? { previous: schoolLocation(index, state.previous) } : {}) };
}
