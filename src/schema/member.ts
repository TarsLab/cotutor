/**
 * 家长命令、会员服务和签发工具共用的 v1 契约，从 cotutor/schema 导出。
 * GET /v1/catalog 查目录，POST /v1/items/<id>/download 取文件清单。下载路径第一段是部件类型对应的目录角色。
 * 公钥按 k 轮换。正式发码时加入公钥，开发钥只在显式选择的本地服务中加载。
 */
import { z } from 'zod';
import { isNewer, isPlainVersion } from '../shared/upgrade.ts';
import { BUNDLE_ID_RE } from './home.ts';
import { EDITIONS, matchEdition } from './editions.ts';

export const memberCompatible = (installed: string, minimum: string): boolean => isPlainVersion(installed) && isPlainVersion(minimum) && !isNewer(minimum, installed);
export const MEMBER_PUBLIC_KEYS: Readonly<Record<string, string>> = Object.freeze({});
export const MEMBER_LOCAL_URL = 'http://127.0.0.1:18783';
export const MemberId = z.string().regex(BUNDLE_ID_RE);
export const MemberVersion = z.string().regex(/^(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})$/);
export const MemberPayloadSchema = z.strictObject({
  id: MemberId, tier: MemberId, exp: z.iso.date(), iat: z.iso.date(), k: MemberId,
}).refine(p => p.iat <= p.exp, '到期日早于签发日');
export type MemberPayload = z.infer<typeof MemberPayloadSchema>;
export const MemberActivationSchema = z.strictObject({
  code: z.string().min(1).max(4096), activatedAt: z.iso.datetime({ offset: true }).optional(),
});

export function memberPathSegment(s: string): boolean {
  return s.length > 0 && s.length <= 180 && !/^[.]|[. ]$|[<>:"/\\|?*\p{Cc}]/u.test(s)
    && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(s);
}
export function memberRelativePath(s: string): boolean {
  return s.length <= 768 && s.split('/').every(memberPathSegment);
}
export const MEMBER_DIRS = { lecture: 'lectures', bundle: 'bundles', workbook: 'workbooks' } as const;
const Part = z.strictObject({ kind: z.enum(['lecture', 'bundle', 'workbook']), name: z.string().max(81).refine(memberPathSegment) })
  .refine(p => p.kind === 'workbook' || BUNDLE_ID_RE.test(p.name), '小课堂目录编号不合规');
export type MemberPart = z.infer<typeof Part>;
export const memberPartPath = (p: MemberPart): string => MEMBER_DIRS[p.kind] + '/' + p.name;
export const memberPathKey = (s: string): string => s.normalize('NFC').toLowerCase();
const unique = (paths: string[]): boolean => new Set(paths.map(memberPathKey)).size === paths.length;
const Subject = z.enum(['语文', '数学', '英语', '科学']);
const Grade = z.number().int().min(1).max(6);
const Term = z.enum(['上', '下']);
const short = z.string().trim().min(1).max(180);
export const MemberItemSchema = z.strictObject({
  id: MemberId, title: short, version: z.number().int().positive(), minCotutor: MemberVersion,
  subject: Subject, grade: Grade, term: Term, source: z.strictObject({ edition: short, unit: short.optional() }),
  summary: z.string().max(600), parts: z.array(Part).min(1).max(64), size: z.number().int().nonnegative(),
}).refine(i => EDITIONS[i.subject].some(e => e.name === i.source.edition), '目录要写教材版本表的全名')
  .refine(i => unique(i.parts.map(memberPartPath)) && unique(i.parts.filter(p => p.kind !== 'workbook').map(p => p.name)), '部件目录或小课堂编号重复');
export type MemberItem = z.infer<typeof MemberItemSchema>;

/** 从家里只发已认出的规范册名。自由命名的 PDF 和歧义简称走年级学期兜底。 */
export function memberBook(name: string) {
  const m = /^(语文|数学|英语|科学)([一二三四五六])年级([上下])册-(.+)$/u.exec(name.replace(/\.pdf$/i, ''));
  if (!m) return null;
  const edition = matchEdition(m[1], m[4]);
  if (edition.kind !== 'known') return null;
  return { name: m[1] + m[2] + '年级' + m[3] + '册-' + edition.edition.name, subject: m[1],
    grade: '一二三四五六'.indexOf(m[2]) + 1, term: m[3], edition: edition.edition.name };
}
export const MemberQuerySchema = z.strictObject({
  cotutor: MemberVersion, books: z.array(z.string().refine(s => memberBook(s)?.name === s)).max(256),
  grade: Grade.optional(), term: Term.optional(),
}).refine(q => !!q.grade === !!q.term, '年级和学期要一起给');
export const MemberCatalogSchema = z.strictObject({ items: z.array(MemberItemSchema) }).refine(c => unique(c.items.map(i => i.id)));
export const MemberDownloadRequest = z.strictObject({ cotutor: MemberVersion });
export const MemberErrorSchema = z.strictObject({ reason: z.string(), message: z.string().min(1), minCotutor: MemberVersion.optional() });
const Digest = z.string().regex(/^sha256:[a-f0-9]{64}$/);
export const MemberFileSchema = z.strictObject({ path: z.string().refine(memberRelativePath), size: z.number().int().nonnegative(), sha256: Digest });
export const MemberDownloadSchema = z.strictObject({
  item: MemberItemSchema,
  files: z.array(MemberFileSchema.extend({ url: z.url({ protocol: /^https?$/ }) })).min(1),
}).refine(({ item, files }) => {
  if (!unique(files.map(f => f.path)) || files.reduce((n, f) => n + f.size, 0) !== item.size) return false;
  const names = new Set(files.map(f => f.path));
  const parts = new Set(item.parts.map(memberPartPath));
  const required = { lecture: ['lecture.md', 'video.mp4'], bundle: ['manifest.json', 'scene.json', 'bake.json'], workbook: ['workbook.json'] };
  return files.every(f => f.path.split('/').length >= 3 && parts.has(f.path.split('/').slice(0, 2).join('/')))
    && item.parts.every(p => required[p.kind].every(n => names.has(memberPartPath(p) + '/' + n)));
}, '文件清单、部件或总大小不一致');
export type MemberDownload = z.infer<typeof MemberDownloadSchema>;
export const MemberSourcesSchema = z.strictObject({
  items: z.record(MemberId, z.strictObject({ title: short.optional(), version: z.number().int().positive(), pulledAt: z.iso.datetime({ offset: true }), files: z.record(z.string(), Digest) })),
});
export type MemberSources = z.infer<typeof MemberSourcesSchema>;

/** 安装进程在 workspace 本地留的恢复日志，只存角色与目录名，重启时从本机配置解析目标。 */
export const MemberTransactionSchema = z.strictObject({
  tx: z.uuid(), phase: z.enum(['preparing', 'moving', 'done']),
  entries: z.array(z.strictObject({ kind: z.enum(['bundle', 'lecture', 'workbook', 'sources']), name: z.string().refine(memberPathSegment), existed: z.boolean() })),
});
export type MemberTransaction = z.infer<typeof MemberTransactionSchema>;
