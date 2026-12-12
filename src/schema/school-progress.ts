/** 孩子在课本里夹的书签(学校进度)按整册 PDF 指纹存页序号和夹的那天。阅读器与老师从当前索引取对应课名和印刷页码。 */
import { z } from 'zod';
import { bookLessonKey, type BookIndex } from './textbook.ts';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** on = 夹的那天(本地日期)。2026-12-12 以前的标记没有。 */
const position = z.object({ page: z.number().int().positive(), on: day.optional() });
const revision = z.number().int().nonnegative();
export const SchoolProgressSchema = z.object({
  revision, current: position.nullable(), previous: position.nullable().optional(),
});
export type SchoolProgress = z.infer<typeof SchoolProgressSchema>;
export type SchoolPosition = z.infer<typeof position>;
const change = z.object({ source: z.string().regex(/^[0-9a-f]{64}$/), revision });
/** 孩子只报页序号，日期由服务端记。 */
export const SchoolChangeSchema = z.union([
  change.extend({ mark: z.object({ page: position.shape.page }).strict() }).strict(), change.extend({ undo: z.literal(true) }).strict(),
]);
export type SchoolChange = z.infer<typeof SchoolChangeSchema>;

/** 能夹书签的页(PDF 页序号)和印着的页码。封面、目录这类没有页码的页不出按钮。 */
export function schoolPages(index: BookIndex): { page: number; printed: number }[] {
  return index.pages.flatMap(p => p.printed !== null && p.printed > 0 ? [{ page: p.n, printed: p.printed }] : []);
}

export function schoolLocation(index: BookIndex, mark: SchoolPosition | null) {
  if (!mark) return null;
  const printed = index.pages.find(p => p.n === mark.page)?.printed ?? 0;
  const entry = index.lessons.filter(l => l.kind !== 'other' && l.pages[0] <= mark.page && mark.page <= l.pages[1])
    .sort((a, b) => (a.pages[1] - a.pages[0]) - (b.pages[1] - b.pages[0]) || Number(!!b.parent) - Number(!!a.parent))[0];
  return { page: mark.page, printed: printed > 0 ? printed : null, ...(mark.on ? { on: mark.on } : {}),
    ...(entry ? { entry: bookLessonKey(entry), title: entry.title } : {}) };
}

/** 目录键只在给阅读器回信时补上，旧设备也能用当前目录回显标记。 */
export function schoolView(index: BookIndex, state: SchoolProgress) {
  return { revision: state.revision, current: schoolLocation(index, state.current),
    ...(state.previous !== undefined ? { previous: schoolLocation(index, state.previous) } : {}) };
}

/** 给老师和家长的一句日期:「12月12日」 */
export function schoolDay(on: string | undefined): string {
  const m = on && /^\d{4}-(\d{2})-(\d{2})$/.exec(on);
  return m ? `${Number(m[1])}月${Number(m[2])}日` : '';
}
