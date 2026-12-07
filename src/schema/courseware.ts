/** 课件文件夹和课件.md 的契约。课件身份独立于文件名和老师，一份原件可用不同名字放两次。 */
import { z } from 'zod';

export const CourseMeta = z.object({
  id: z.string().uuid(),
  tutor: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  by: z.enum(['kid', 'parent']),
  added: z.string().datetime(),
  kind: z.enum(['pdf', 'images']),
  total: z.coerce.number().int().positive().max(20000),
  pages: z.string().min(1),
});
export type CourseMeta = z.infer<typeof CourseMeta>;
export type CourseRecord = Omit<CourseMeta, 'pages'> & { name: string; pages: number[]; revision: string };
export type CourseSheet = { n: number; w: number; h: number };
