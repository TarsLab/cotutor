/** 随书讲稿从私仓到家庭的契约。册清单完整列出本版单元，文件摘要对应实际下载字节。 */
import { z } from 'zod';
import { GuideActivitySchema } from './book-activity-source.ts';
import { BookExplanationSchema } from './book-explanation.ts';
import { BookProseSchema } from './book-prose.ts';
import { GuideCuesSchema, GuideFeedbackSchema, GuidePrepSchema, GuideTeachingSchema, ZoneFieldsSchema } from './zones.ts';
import { MemberId, MemberVersion, memberCompatible } from './member.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const title = z.string().trim().min(1).max(160);
const positive = z.int().positive();
export const GUIDE_MIN_VERSION = '0.6.1';
const location = {
  page: positive,
  zone: title,
  anchor: hash,
};
/** 分讲法的讲解、语文的跟学与自己做、没有步骤可放的备课，三种稿不能混合。 */
export const GuideSourceSchema = z.union([
  z.strictObject({
    ...location, explanation: BookExplanationSchema,
    prep: z.array(GuidePrepSchema).nonempty().optional(), cues: GuideCuesSchema.optional(),
    teaching: GuideTeachingSchema.optional(), activity: GuideActivitySchema.optional(), feedback: GuideFeedbackSchema.optional(),
  }),
  z.strictObject({ ...location, prose: BookProseSchema, cues: GuideCuesSchema.optional() }),
  z.strictObject({
    ...location, cues: GuideCuesSchema,
    coaching: GuidePrepSchema.omit({ method: true, topicCues: true }).extend({ mode: z.enum(['read', 'talk']) }),
  }),
]);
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
// 单元可另列逐题文件。底页摘要绑定原件、题区和所有讲解位置。revision 是单元自己的修订号。
const slot = { page: positive, zone: ZoneFieldsSchema.shape.id };
export const GuideQuestionPartSchema = z.strictObject({
  v: z.literal(1), ...slot, source: hash, anchor: hash,
  explanation: BookExplanationSchema, teacher: ZoneFieldsSchema.shape.teacher,
});
export const GuidePartsSchema = z.strictObject({
  v: z.literal(1), revision: positive, baseSha256: hash,
  questions: z.array(z.strictObject({
    ...slot, sha256: hash, bytes: positive.max(2 * 1024 * 1024), url: z.string().min(1).max(8192),
  })).min(1).max(1024),
}).refine(({ questions }) => new Set(questions.map(q => JSON.stringify([q.page, q.zone]))).size === questions.length,
  '单元逐题清单有重复题区')
  .refine(({ questions }) => questions.reduce((n, q) => n + q.bytes, 0) <= 64 * 1024 * 1024, '单元逐题文件过大');
export type GuideParts = z.infer<typeof GuidePartsSchema>;
export const GuideReleaseSchema = z
  .strictObject({
    v: z.literal(1),
    title,
    source: hash,
    extractor: positive,
    revision: positive,
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    review: positive.optional(), // 旧版清单记的审核 PR 号。现在由负责人按提交确认，不再写
    minCotutor: MemberVersion,
    audio: z.array(z.strictObject({
      sha256: hash, bytes: positive.max(1024 * 1024), url: z.string().min(1),
    })).min(1).max(8192).optional(),
    units: z
      .array(
        z.strictObject({ id: MemberId, title, sha256: hash, bytes: positive.max(64 * 1024 * 1024), url: z.string().min(1), parts: GuidePartsSchema.optional() })
      )
      .min(1)
      .max(256),
  })
  .refine((b) => new Set(b.units.map((u) => u.id)).size === b.units.length, '单元编号重复')
  .refine(b => b.units.every(u => !u.parts || u.parts.revision <= b.revision && memberCompatible(b.minCotutor, '0.6.7')),
    '逐题清单的单元修订或播放器版本不符');
export type GuideRelease = z.infer<typeof GuideReleaseSchema>;
