/**
 * 分块包 v4（*.zones.json）。source 绑定 PDF 字节，revision 是制作方修订号。
 * content 的 JSON 字节以文件内的字段顺序计算 SHA-256。每个页号从 1 起。
 * 页内文字引用是通用索引各行 text 用换行连接后的 UTF-16 [起点, 长度]，串表示人工补字。
 * 缺省 lines 沿用 PDF 索引。整数引用原行，校正行的字框单位与 BookLine 相同。
 * 块与读序沿用 v3 的 role、rows、cont、children，框为从左上角起的千分比。
 */
import { z } from 'zod';
import { bookEdition } from './editions.ts';
import { validPageScenes, ZoneFieldsSchema, ZoneFileSchema, type Zone } from './zones.ts';

const uint = z.int().nonnegative();
const positive = z.int().positive();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const box = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const text = z.union([z.string(), z.array(z.union([z.string(), z.tuple([uint, positive])])).nonempty()]);
export type PackText = z.infer<typeof text>;
export type PackedZone = Omit<Zone, 'label' | 'say' | 'children'> & { label: PackText; say?: PackText; children?: PackedZone[] };
const zone: z.ZodType<PackedZone> = z.lazy(() => ZoneFieldsSchema.extend({ label: text, say: text.optional(), children: z.array(zone).optional() }));
const line = z.object({
  text, x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number(), f: z.string(), z: z.number(), pinyin: z.literal(true).optional(),
  // say = 纸上没印拼音、制作时核定的读音。和 py 分开放，高亮框和课文文字才不会当成头上印了拼音
  chars: z.array(z.object({ x1: z.number(), x2: z.number(), py: z.string().optional(), say: z.string().optional(), sp: z.literal(true).optional(), dot: z.literal(true).optional() })),
});
const lesson = z.object({
  title: z.string().min(1), unit: z.string().nullable(), no: z.string().nullable(), kind: z.enum(['lesson', 'garden', 'other']), parent: z.string().optional(),
  from: z.int(), to: z.int(), pages: z.tuple([positive, positive]),
  toc: z.object({ n: positive, box }).optional(),
  part: z.object({ heading: uint, top: uint.max(1000), bottom: uint.max(1000).optional(), prose: z.literal(true).optional() }).optional(),
});
const { v: _v, zones: _zones, ...pageFields } = ZoneFileSchema.shape;
const page = z.object({
  ...pageFields,
  zones: z.array(zone), base: hash, printed: z.int().nullable(), lines: z.array(z.union([uint, line])).optional(),
  /** 随整课补齐的底页。家庭已有该页的分块时沿用家庭稿。 */
  fallback: z.literal(true).optional(),
}).refine(validPageScenes, '同页动景的页码、篇目、题区或画法有误');
export const ZonePackContentSchema = z.object({
  source: z.object({ sha256: hash, bytes: positive, pages: positive }),
  extractor: positive, revision: positive, layout: z.enum(['prose', 'math', 'science', 'english']),
  toc: z.array(positive), lessons: z.array(lesson), pages: z.array(page).nonempty(),
});
// 本地导入允许带齐 MP3。摘要与字节数由 content 内的逐题引用绑定，会员单元另下缺少的对象。
export const ZonePackSchema = z.strictObject({
  v: z.literal(4), sha256: hash, content: ZonePackContentSchema,
  audio: z.record(hash, z.string().min(4).max(1_398_104)).optional(),
});
export type ZonePack = z.infer<typeof ZonePackSchema>;
export type PackedPage = ZonePack['content']['pages'][number];

/** 社区与会员的同一份下载清单。社区 url 相对清单，会员 url 是短期的对象存储地址。 */
export const ZoneReleaseSchema = z.strictObject({
  v: z.literal(4), source: hash, extractor: positive, revision: positive,
  bytes: positive.max(64 * 1024 * 1024), sha256: hash, url: z.string().min(1),
});
export type ZoneRelease = z.infer<typeof ZoneReleaseSchema>;
export const zoneCatalogPath = (sha256: string, extractor: number): string => 'v4/' + extractor + '/' + sha256 + '.json';

/** GET /v1/textbooks 只列整册基础分块。source 是原件指纹，sha256 是成品文件指纹。加 ?previews=1 时可标记有样课的册。 */
export const MemberTextbookSchema = ZoneReleaseSchema.omit({ v: true, url: true }).extend({
  name: z.string().max(160).refine(name => bookEdition(name)?.name === name), pages: positive,
  preview: z.literal(true).optional(),
});
export type MemberTextbook = z.infer<typeof MemberTextbookSchema>;
export const MemberTextbooksSchema = z.strictObject({ books: z.array(MemberTextbookSchema) })
  .refine(({ books }) => new Set(books.map(b => b.source + '/' + b.extractor)).size === books.length, '课本目录里有重复的原件和提取版本');

/** GET /v1/textbooks/<成品文件指纹>/preview。样课自带短文字、位置和时间，家长端没有 PDF 也能按段点读。 */
const previewSegment = z.strictObject({
  id: z.string().trim().min(1).max(80), kind: z.enum(['title', 'author', 'line']), text: z.string().trim().min(1).max(256),
  box: box.refine(([x, y, right, bottom]) => x >= 0 && y >= 0 && x < right && y < bottom && right <= 1000 && bottom <= 1000),
  startMs: uint, endMs: positive,
});
export const MemberTextbookPreviewSchema = z.strictObject({
  v: z.literal(1), source: hash, sha256: hash, title: z.string().trim().min(1).max(100), page: positive, printed: positive,
  voice: z.literal('龙安灵心'), voiceId: z.literal('longanlingxin_v3.1'), durationMs: positive.max(120_000),
  segments: z.array(previewSegment).min(1).max(100),
  audio: z.strictObject({ url: z.string().min(1).max(8192), sha256: hash, bytes: positive.max(2 * 1024 * 1024) }),
}).refine(({ durationMs, segments }) =>
  new Set(segments.map(s => s.id)).size === segments.length &&
  segments.every((s, i) => s.startMs >= (segments[i - 1]?.endMs ?? 0) && s.startMs < s.endMs && s.endMs <= durationMs),
  '试听片段编号或播放时间有误');
export type MemberTextbookPreview = z.infer<typeof MemberTextbookPreviewSchema>;
