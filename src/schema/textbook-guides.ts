/** 随书讲稿从私仓到家庭的契约。册清单完整列出本版单元，文件摘要对应实际下载字节。 */
import { z } from 'zod';
import { IndependentGradingSchema, IndependentPaperSchema } from './book-independent.ts';
import { animationRenderers, openingRenderers } from './scene-renderers.ts';
import { BookProgramSchema, ProgramBundleSchema } from './book-program.ts';
import { GuideActivitySchema } from './book-activity-source.ts';
import { BookExplanationSchema } from './book-explanation.ts';
import { BookProseSchema } from './book-prose.ts';
import { GuideCuesSchema, GuideFeedbackSchema, GuidePrepSchema, GuideTeachingSchema, ZoneFieldsSchema } from './zones.ts';
import { MemberId, MemberVersion, memberCompatible } from './member.ts';
import { TEACHING_TOOL_MIN_VERSION, teachingToolApi, teachingToolId } from './book-teaching-tool.ts';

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
    teaching: GuideTeachingSchema.optional(), activity: GuideActivitySchema.optional(),
    paper: IndependentPaperSchema.optional(), grading: IndependentGradingSchema.optional(), feedback: GuideFeedbackSchema.optional(),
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
// 旧清单逐文件给地址。batch 整册先给摘要，家庭端只为缓存里缺的文件申请短链。
export const GUIDE_FILE_BATCH = 50;
const address = z.string().min(1).max(8192);
export const GuideLinksSchema = z.strictObject({
  revision: positive,
  files: z.array(z.strictObject({ sha256: hash, url: address })).min(1).max(GUIDE_FILE_BATCH),
});
const parts = z.strictObject({
  v: z.literal(1), revision: positive, baseSha256: hash,
  questions: z.array(z.strictObject({
    ...slot, sha256: hash, bytes: positive.max(2 * 1024 * 1024), url: address.optional(),
  })).min(1).max(1024),
}).refine(({ questions }) => new Set(questions.map(q => JSON.stringify([q.page, q.zone]))).size === questions.length,
  '单元逐题清单有重复题区')
  .refine(({ questions }) => questions.reduce((n, q) => n + q.bytes, 0) <= 64 * 1024 * 1024, '单元逐题文件过大');
export const GuidePartsSchema = parts.refine(p => p.questions.every(q => q.url), '逐题文件缺少地址');
export type GuideParts = z.infer<typeof parts>;
// 互动题的讲稿和普通题一样按题拆分。清单以完整摘要另绑脚本、入口和分句，音频仍共用册内对象。
const scriptClip = ProgramBundleSchema.shape.clips.element.pick({ id: true, text: true }).extend({
  sha256: hash, bytes: positive.max(288_000), durationMs: positive.max(120_000),
});
export const GuideProgramSchema = z.strictObject({
  unit: MemberId, ...slot, questionSha256: hash, label: BookProgramSchema.shape.label,
  sha256: hash, bytes: positive.max(131_072),
  clips: z.array(scriptClip).min(1).max(12).refine(cs => new Set(cs.map(c => c.id)).size === cs.length),
});
export type GuideProgram = z.infer<typeof GuideProgramSchema>;

// 同册同一种动景只发一份。图层和三份二进制素材各自按摘要复用，题区和目录键都在签名内。
export const RESOURCE_MIN_VERSION = '0.6.10';
export const ANIMATION_MIN_VERSION = '0.6.12';
export const MULTI_SCENE_MIN_VERSION = '0.6.38';
export function resourceMinimum(resources: { kind: string; animation?: 3; targets?: { page: number }[] }[]) {
  if (resources.some(r => Object.hasOwn(openingRenderers, r.kind))) return MULTI_SCENE_MIN_VERSION;
  // 同页两首诗即使分开发布图层，播放器也须认识一张纸上的多份分镜。
  const pages = new Set<number>();
  for (const r of resources) for (const { page } of r.targets ?? []) {
    if (pages.has(page)) return MULTI_SCENE_MIN_VERSION;
    pages.add(page);
  }
  return resources.some(r => r.animation === 3) ? ANIMATION_MIN_VERSION : RESOURCE_MIN_VERSION;
}
const asset = z.strictObject({ sha256: hash, bytes: positive.max(4 * 1024 * 1024) });
export const GuideResourceSchema = z.strictObject({
  kind: z.enum(['budtip', 'waterfall', 'tower', ...(Object.keys(animationRenderers) as (keyof typeof animationRenderers)[])]),
  sha256: hash, bytes: positive.max(256 * 1024),
  animation: z.literal(3).optional(),
  targets: z.array(z.strictObject({ unit: MemberId, ...slot, anchor: hash, entry: title })).length(1),
  assets: z.strictObject({ ink: asset, far: asset, near: asset }),
}).refine(r => (r.animation === 3) === Object.hasOwn(animationRenderers, r.kind), '动景版本与画法不符');
export type GuideResource = z.infer<typeof GuideResourceSchema>;

// v2 把教具正文与逐单元绑定表分开签入清单。两者只能经本册的批量授权取件。
const GuideToolsSchema = z.strictObject({
  scripts: z.array(z.strictObject({ id: teachingToolId, api: teachingToolApi, sha256: hash, bytes: positive.max(131072) })).min(1).max(512),
  indexes: z.array(z.strictObject({ unit: MemberId, sha256: hash, bytes: positive.max(2097152) })).min(1).max(256),
}).refine(t => new Set(t.scripts.map(s => s.id)).size === t.scripts.length &&
  new Set(t.indexes.map(i => i.unit)).size === t.indexes.length, '随书教具或绑定表重复');
export type GuideTools = z.infer<typeof GuideToolsSchema>;

export const GuideReleaseSchema = z
  .strictObject({
    v: z.union([z.literal(1), z.literal(2)]),
    title,
    source: hash,
    extractor: positive,
    revision: positive,
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    review: positive.optional(), // 旧版清单记的审核 PR 号。现在由负责人按提交确认，不再写
    minCotutor: MemberVersion,
    delivery: z.literal('batch').optional(),
    resources: z.array(GuideResourceSchema).min(1).max(38).optional(),
    tools: GuideToolsSchema.optional(),
    programs: z.array(GuideProgramSchema).min(1).max(512).optional(),
    programSignature: z.string().regex(/^[A-Za-z0-9+/]{86}==$/).optional(),
    audio: z.array(z.strictObject({
      sha256: hash, bytes: positive.max(1024 * 1024), url: address.optional(),
    })).min(1).max(8192).optional(),
    units: z
      .array(
        z.strictObject({ id: MemberId, title, sha256: hash, bytes: positive.max(64 * 1024 * 1024), url: address.optional(), parts: parts.optional() })
      )
      .min(1)
      .max(256),
  })
  .refine((b) => new Set(b.units.map((u) => u.id)).size === b.units.length, '单元编号重复')
  .refine(b => b.units.every(u => !u.parts || u.parts.revision <= b.revision && memberCompatible(b.minCotutor, '0.6.7')),
    '逐题清单的单元修订或播放器版本不符')
  .refine(b => {
    const batch = b.delivery === 'batch';
    if (batch && (!memberCompatible(b.minCotutor, '0.6.7') || !b.audio && !b.resources && !b.units.some(u => u.parts))) return false;
    const seen = new Map<string, number>();
    const valid = (f: { sha256: string; bytes: number; url?: string }) => {
      if (batch !== (f.url === undefined) || seen.has(f.sha256) && seen.get(f.sha256) !== f.bytes) return false;
      seen.set(f.sha256, f.bytes);
      return true;
    };
    const audio = b.audio ?? [];
    if ((b.v === 2) !== !!b.tools || !!(b.programs || b.resources || b.tools) !== !!b.programSignature) return false;
    if (b.tools) {
      const ids = new Set(b.units.map(u => u.id));
      if (!batch || !memberCompatible(b.minCotutor, TEACHING_TOOL_MIN_VERSION) || !b.units.every(u => u.parts) ||
          !b.tools.scripts.every(valid) || !b.tools.indexes.every(i => ids.has(i.unit) && valid(i))) return false;
    }
    if (b.resources) {
      if (!batch || !memberCompatible(b.minCotutor, resourceMinimum(b.resources)) ||
          new Set(b.resources.map(x => x.kind)).size !== b.resources.length) return false;
      const ids = new Set(b.units.map(u => u.id));
      const zones = new Set<string>(), entries = new Set<string>();
      for (const r of b.resources) {
        if (!valid(r) || !Object.values(r.assets).every(valid)) return false;
        for (const t of r.targets) {
          const zone = t.page + '/' + t.zone, part = t.page + '/' + t.entry;
          if (!ids.has(t.unit) || zones.has(zone) || entries.has(part)) return false;
          zones.add(zone);
          entries.add(part);
        }
      }
    }
    if (b.programs) {
      if (!batch || !memberCompatible(b.minCotutor, '0.6.8') || !b.units.every(u => u.parts)) return false;
      const clips = new Map(audio.map(c => [c.sha256, c.bytes]));
      const units = new Map(b.units.map(u => [u.id, u.parts!]));
      const zones = new Set<string>();
      for (const p of b.programs) {
        if (zones.has(p.zone) || !valid(p) || !units.get(p.unit)?.questions.some(q =>
          q.page === p.page && q.zone === p.zone && q.sha256 === p.questionSha256) ||
          p.clips.some(c => clips.get(c.sha256) !== c.bytes)) return false;
        zones.add(p.zone);
      }
    }
    return b.units.every(u => valid(u) && (!u.parts || u.parts.questions.every(valid))) &&
      audio.every(valid) && new Set(audio.map(a => a.sha256)).size === audio.length &&
      audio.reduce((sum, a) => sum + a.bytes, 0) <= 512 * 1024 * 1024;
  }, '讲稿文件地址、摘要或录音大小与交付方式不符');
export type GuideRelease = z.infer<typeof GuideReleaseSchema>;

/**
 * 备课电脑开服时从制稿仓现编的整册资源清单。不经会员服务，也不签名，只由本机同步写进安装代，
 * 摘要登记在 book.json。没有发布提交的安装代才认它，会员清单始终要验签。
 */
export const LocalGuideSchema = z.strictObject({
  v: z.literal(1), local: z.literal(true), title, source: hash, extractor: positive, revision: positive,
  units: z.array(z.strictObject({
    id: MemberId, title, sha256: hash, bytes: positive.max(64 * 1024 * 1024), parts: parts.optional(),
  })).min(1).max(256),
  resources: z.array(GuideResourceSchema).min(1).max(38).optional(),
  tools: GuideToolsSchema.optional(),
}).refine(b => !!(b.resources || b.tools), '本机清单没有动景或教具')
  .refine(b => new Set(b.units.map(u => u.id)).size === b.units.length &&
    (!b.tools || b.units.every(u => u.parts)), '本机清单的单元重复或缺少逐题索引');
export type LocalGuide = z.infer<typeof LocalGuideSchema>;
/** 安装后按页取动景、按问取教具，只用两种清单共有的这几项。 */
export type GuideContents = Pick<GuideRelease, 'source' | 'extractor' | 'revision' | 'units' | 'resources' | 'tools' | 'programs'>;
