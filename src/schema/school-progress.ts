/** 孩子确认的学校进度。按整册 PDF 指纹存，位置用目录项和 PDF 页定位，显示时从索引读印刷页码。 */
import { z } from 'zod';
import { bookLessonKey, type BookIndex } from './textbook.ts';

const position = z.object({ entry: z.string().min(1), page: z.number().int().positive() });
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
  const entry = schoolEntries(index).find(e => e.key === mark.entry);
  const page = entry?.pages.find(p => p.page === mark.page);
  return entry && page ? { title: entry.title, ...page } : null;
}
