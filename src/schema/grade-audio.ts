/**
 * 按年级、教材原件和音色分发的已审配音。上架、安装和点读共用。
 * 一份 manifest.json 对应一册原件和一个音色，允许只收录已审的部分位置。
 * groupSha256 是 JSON.stringify([表名, 课名, [[字词, 数字拼音], ...]]) 的 UTF-8 摘要。
 * index 从 0 起。sha256 指同目录 <摘要>.mp3 的原始字节，不含 ID3。
 */
import { z } from 'zod';

const hash = z.string().regex(/^[0-9a-f]{64}$/);
const item = z.strictObject({
  table: z.enum(['识字表', '写字表', '词语表']),
  label: z.string().min(1),
  groupSha256: hash,
  index: z.number().int().nonnegative(),
  text: z.string().min(1),
  py: z.string(),
  sha256: hash,
}).refine(r => r.table === '词语表' ? r.py === '' : /^\p{Script=Han}$/u.test(r.text) && /^[a-z]{1,6}[1-5]$/.test(r.py),
  '字表单字要有数字拼音，词语表不标单字拼音');

export const GradeAudioManifestSchema = z.strictObject({
  version: z.literal(1),
  grade: z.number().int().min(1).max(6),
  revision: z.number().int().positive(),
  bookSha256: hash,
  voice: z.string().trim().min(1),
  reviewedAt: z.iso.datetime({ offset: true }),
  items: z.array(item).min(1),
}).refine(m => new Set(m.items.map(r => r.groupSha256 + '/' + r.index)).size === m.items.length, '同一个位置不能给两份录音');

export type GradeAudioManifest = z.infer<typeof GradeAudioManifestSchema>;

// 年级包只声明可匹配的原件和最低修订，不包含字词、配音清单、下载凭据和录音。
const dependency = z.strictObject({
  name: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  bookSha256: hash,
  voice: z.string().trim().min(1).max(200),
  minRevision: z.int().positive(),
});
export const GradeAudioDependenciesSchema = z.array(dependency).refine(entries =>
  new Set(entries.map(r => r.bookSha256 + '/' + r.voice)).size === entries.length &&
  new Set(entries.map(r => r.name)).size === entries.length, '已审配音的册和音色或名称重复');
export type GradeAudioDependency = z.infer<typeof dependency>;

// GET /v1/grade-audio/v1/<年级>/<原件摘要>/<音色摘要>.json。清单保留原始字节以沿用已安装的摘要。
const object = z.strictObject({ url: z.string().min(1).max(8192), sha256: hash, bytes: z.int().positive().max(300000) });
export const GradeAudioReleaseSchema = dependency.omit({ minRevision: true }).extend({
  version: z.literal(1),
  grade: z.int().min(1).max(6),
  revision: z.int().positive(),
  count: z.int().positive().max(10000),
  manifest: object.extend({ bytes: z.int().positive().max(8 * 1024 * 1024) }),
  clips: z.array(object).min(1).max(10000),
}).refine(r => r.clips.length <= r.count && new Set(r.clips.map(c => c.sha256)).size === r.clips.length &&
  r.clips.reduce((n, c) => n + c.bytes, 0) <= 128 * 1024 * 1024, '已审配音清单的数量、摘要或总大小有误');
export type GradeAudioRelease = z.infer<typeof GradeAudioReleaseSchema>;
