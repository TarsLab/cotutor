/**
 * 家长命令、会员服务和上架工具共用的 v1 契约，从 cotutor/schema 导出。
 * GET /v1/catalog 查目录，POST /v1/items/<id>/download 取文件清单。下载路径第一段是部件类型对应的目录角色。
 * POST /api/pair 发起浏览器确认，仅在此接口收发设备标识。POST /api/claim 换取设备会话，POST /api/refresh 轮换，GET /v1/me 查状态，POST /api/logout 退出。
 */
import { z } from 'zod';
import { isNewer, isPlainVersion } from '../shared/upgrade.ts';
import { BUNDLE_ID_RE } from './home.ts';
import { EDITIONS, bookEdition } from './editions.ts';

export const memberCompatible = (installed: string, minimum: string): boolean => isPlainVersion(installed) && isPlainVersion(minimum) && !isNewer(minimum, installed);
export const MemberId = z.string().regex(BUNDLE_ID_RE);
export const MemberVersion = z.string().regex(/^(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})$/);
export const MemberToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const MemberDeviceKey = z.string().regex(/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/);
const timestamp = z.iso.datetime({ offset: true });
export const MemberDeviceSchema = z.object({
  id: z.uuid(), label: z.string().min(1).max(32), issued: timestamp, current: z.boolean(),
});
export const MemberStatusSchema = z.object({
  devices: z.array(MemberDeviceSchema).min(1).max(2), active: z.boolean(),
  coverageEnd: timestamp, betaEnd: timestamp, serverTime: timestamp,
  accessExpiresAt: timestamp.optional(), sessionExpiresAt: timestamp.optional(), sessionMaxEnd: timestamp.optional(),
  // 这家开通了讲解的册，规范册名。旧服务不给这一项
  books: z.array(z.string().min(1).max(60)).max(200).optional(),
});
export type MemberStatus = z.infer<typeof MemberStatusSchema>;
export const MemberPairSchema = z.object({
  ticket: z.string().regex(/^[A-Za-z0-9_-]{1,550}\.[A-Za-z0-9_-]{43}$/), secret: MemberToken,
  deviceKey: MemberDeviceKey.optional(),
  check: z.string().regex(/^[A-Z0-9]{6}$/), expires: z.number().int().positive(), link: z.url(),
});
export const MemberClaimSchema = MemberStatusSchema.extend({ token: MemberToken, refreshToken: MemberToken.optional() });
export const MemberRefreshSchema = MemberClaimSchema.extend({ refreshToken: MemberToken });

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
export const memberBook = bookEdition;
export const MemberQuerySchema = z.strictObject({
  cotutor: MemberVersion, books: z.array(z.string().refine(s => memberBook(s)?.name === s)).max(256),
  grade: Grade.optional(), term: Term.optional(),
}).refine(q => !!q.grade === !!q.term, '年级和学期要一起给');
export const MemberCatalogSchema = z.strictObject({ items: z.array(MemberItemSchema) }).refine(c => unique(c.items.map(i => i.id)));
export const MemberDownloadRequest = z.strictObject({ cotutor: MemberVersion });
/** 仅用于已装讲稿的撤回通知。旧服务缺少版本、权限或返回任意错误均不能触发本地回退。 */
export const GuideWithdrawalSchema = z.strictObject({
  reason: z.literal('guide_withdrawn'), source: z.string().regex(/^[0-9a-f]{64}$/),
  extractor: z.int().positive(), revision: z.int().positive(),
  withdrawn: z.array(z.int().positive()).min(1).max(1000),
}).refine(r => r.withdrawn.includes(r.revision) && new Set(r.withdrawn).size === r.withdrawn.length);
/** GET /v1/covers/v1/<PDF SHA-256>.json。书架封面登录就给，不看会员期限和开通的册。 */
export const MemberCoverSchema = z.strictObject({
  v: z.literal(1), source: z.string().regex(/^[0-9a-f]{64}$/), sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.int().positive().max(1024 * 1024), url: z.url({ protocol: /^https?$/ }),
});
export const MemberErrorSchema = z.strictObject({
  reason: z.string(), message: z.string().min(1).optional(), minCotutor: MemberVersion.optional(), retryAt: timestamp.optional(),
});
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
