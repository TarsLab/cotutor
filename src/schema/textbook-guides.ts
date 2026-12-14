/** 随书讲稿从私仓到家庭的契约。册清单完整列出本版单元，文件摘要对应实际下载字节。 */
import { z } from 'zod';
import { BookExplanationSchema } from './book-explanation.ts';
import { GuidePrepSchema } from './zones.ts';
import { MemberId, MemberVersion } from './member.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const title = z.string().trim().min(1).max(160);
const positive = z.int().positive();
export const GUIDE_MIN_VERSION = '0.6.1';
export const GuideSourceSchema = z.strictObject({
  page: positive,
  zone: title,
  anchor: hash,
  explanation: BookExplanationSchema,
  prep: z.array(GuidePrepSchema).nonempty().optional(),
});
// 只取发布所需的源清单字段，旧稿里的制作备注留在内容仓。
export const GuideBookSchema = z
  .object({
    v: z.literal(1),
    title,
    source: hash,
    revision: positive,
    units: z
      .array(z.strictObject({ id: MemberId, title }))
      .min(1)
      .max(256),
  })
  .refine((b) => new Set(b.units.map((u) => u.id)).size === b.units.length, '单元编号重复');
export const GuideReleaseSchema = z
  .strictObject({
    v: z.literal(1),
    title,
    source: hash,
    extractor: positive,
    revision: positive,
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    review: positive,
    minCotutor: MemberVersion,
    units: z
      .array(
        z.strictObject({ id: MemberId, title, sha256: hash, bytes: positive.max(64 * 1024 * 1024), url: z.string().min(1) })
      )
      .min(1)
      .max(256),
  })
  .refine((b) => new Set(b.units.map((u) => u.id)).size === b.units.length, '单元编号重复');
export type GuideRelease = z.infer<typeof GuideReleaseSchema>;
