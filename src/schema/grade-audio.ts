/**
 * 按年级、教材原件和音色分发的已审配音。上架、安装和点读共用。
 * 一份 manifest.json 对应一册原件和一个音色，允许只收录已审的部分位置。
 * groupSha256 是 JSON.stringify([表名, 课名, [[字词, 数字拼音], ...]]) 的 UTF-8 摘要。
 * index 从 0 起。sha256 指同目录 <摘要>.mp3 的原始字节，不含 ID3。
 * 整段按 scene 和课本原始请求数组的 JSON 摘要匹配，数组由各播放入口构造。
 * read 带与课本分段逐句对应的起点（毫秒）。跨页句的 turns 按 readTimes 记录每页首字在整段里的毫秒数。
 * 听写可单独修正报词，原始请求仍用于匹配。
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

const position = { requestSha256: hash, sha256: hash };
const turn = z.strictObject({
  k: z.int().nonnegative(), s: z.int().nonnegative(), at: z.int().nonnegative(), n: z.int().positive(),
});
const reading = z.strictObject({
  scene: z.literal('read'), ...position,
  times: z.array(z.array(z.int().nonnegative()).min(1)).min(1).refine(rows =>
    rows.flat().every((t, i, all) => i === 0 || t >= all[i - 1]), '逐句时间不能倒退'),
  turns: z.array(turn).min(2).optional(),
}).refine(({ times, turns }) => !turns || turns.every(({ k, s, at, n }, i) => {
  const start = times[k]?.[s], end = times[k]?.[s + 1] ?? times[k + 1]?.[0];
  if (start === undefined || at < start || (end !== undefined && at >= end)) return false;
  const prev = turns[i - 1], next = turns[i + 1];
  if (prev && at <= prev.at) return false;
  // 读到跨页句就会定位到首条记录，不能只留下翻过去的那一页。
  if (prev?.k === k && prev.s === s) return n > prev.n;
  return next?.k === k && next.s === s;
}), '跨页位置要按顺序落在对应句内，并包含起始页和后续页');
const track = z.discriminatedUnion('scene', [
  z.strictObject({ scene: z.literal('say'), ...position }),
  z.strictObject({ scene: z.literal('prose'), ...position }),
  z.strictObject({ scene: z.literal('dictation'), ...position, cue: z.string().trim().min(1).max(40).optional() }),
  reading,
]);
const entry = z.union([item, track]);
type Entry = z.infer<typeof entry>;
const maxRecording = 4 * 1024 * 1024;
export const GRADE_AUDIO_VOLUME_BYTES = 768 * 1024 * 1024;
export const GRADE_AUDIO_BLOCK_BYTES = 32 * 1024 * 1024;
export function gradeAudioClipLimit(r: Entry) {
  if (!('scene' in r) || r.scene === 'dictation') return 300000;
  return r.scene === 'read' ? GRADE_AUDIO_BLOCK_BYTES : maxRecording;
}

/** 24kHz 的独立帧每 480 字节为 24 毫秒。上架和家庭安装都要核对同一录音的所有引用。 */
export function gradeAudioClipFits(r: Entry, bytes: number) {
  if (!(bytes > 0 && bytes <= gradeAudioClipLimit(r))) return false;
  if (!('scene' in r) || r.scene !== 'read') return true;
  const end = bytes / 480 * 24;
  return r.times.at(-1)!.at(-1)! < end && (r.turns?.at(-1)?.at ?? 0) < end;
}

export const GradeAudioManifestSchema = z.strictObject({
  version: z.literal(1),
  grade: z.number().int().min(1).max(6),
  revision: z.number().int().positive(),
  bookSha256: hash,
  voice: z.string().trim().min(1),
  reviewedAt: z.iso.datetime({ offset: true }),
  items: z.array(entry).min(1).max(10000),
}).refine(m => new Set(m.items.map(r => 'scene' in r ? r.scene + '/' + r.requestSha256 :
  r.groupSha256 + '/' + r.index)).size === m.items.length, '同一个位置不能给两份录音');

export type GradeAudioManifest = z.infer<typeof GradeAudioManifestSchema>;

// 年级包只声明可匹配的原件和最低修订，不包含字词、配音清单、下载凭据和录音。
const dependency = z.strictObject({
  name: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  bookSha256: hash,
  voice: z.string().trim().min(1).max(200),
  minRevision: z.int().positive(),
  grade: z.int().min(1).max(6).optional(),
});
export const GradeAudioDependenciesSchema = z.array(dependency).refine(entries =>
  new Set(entries.map(r => r.bookSha256 + '/' + r.voice)).size === entries.length &&
  new Set(entries.map(r => r.name)).size === entries.length, '已审配音的册和音色或名称重复');
export type GradeAudioDependency = z.infer<typeof dependency>;

// GET /v1/grade-audio/v1/<年级>/<原件摘要>/<音色摘要>.json。清单保留原始字节以沿用已安装的摘要。
const object = z.strictObject({ url: z.string().min(1).max(8192), sha256: hash, bytes: z.int().positive().max(maxRecording) });
const release = dependency.omit({ minRevision: true }).extend({
  grade: z.int().min(1).max(6),
  revision: z.int().positive(),
  count: z.int().positive().max(10000),
  manifest: object.extend({ bytes: z.int().positive().max(8 * 1024 * 1024) }),
});

// v1 每个短链一条录音。v2 按清单中各摘要第一次出现的顺序组成下载块，sizes 依次指定完整 MP3 的字节数。
// 一个长篇可以独占一块。下载块只在传输时使用，安装目录和既有清单仍按独立录音校验。
const block = object.extend({
  bytes: z.int().positive().max(GRADE_AUDIO_BLOCK_BYTES),
  sizes: z.array(z.int().positive().max(GRADE_AUDIO_BLOCK_BYTES).multipleOf(480)).min(1).max(10000),
}).refine(b => b.sizes.reduce((n, size) => n + size, 0) === b.bytes, '已审配音分段长度与块大小不符');

export const GradeAudioReleaseSchema = z.discriminatedUnion('version', [
  release.extend({ version: z.literal(1), clips: z.array(object).min(1).max(10000) }),
  release.extend({ version: z.literal(2), clips: z.array(block).min(1).max(1024) }),
]).refine(r => {
  const count = r.version === 1 ? r.clips.length : r.clips.reduce((n, b) => n + b.sizes.length, 0);
  const limit = r.version === 1 ? 128 * 1024 * 1024 : GRADE_AUDIO_VOLUME_BYTES;
  return count <= r.count && new Set(r.clips.map(c => c.sha256)).size === r.clips.length &&
    r.clips.reduce((n, c) => n + c.bytes, 0) <= limit;
}, '已审配音清单的数量、摘要或总大小有误');
export type GradeAudioRelease = z.infer<typeof GradeAudioReleaseSchema>;
