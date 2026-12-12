/** CLI 和家长端主动调用的家庭会员操作。仅目录和下载清单使用 Bearer，取对象存储的文件另发请求。 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { MEMBER_LOCAL_URL, MEMBER_PUBLIC_KEYS, MemberActivationSchema, MemberCatalogSchema, MemberDownloadSchema, MemberErrorSchema, MemberId, type MemberPayload, memberBook, memberCompatible } from '../../schema/member.ts';
import { EDITIONS } from '../../schema/editions.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { listBooks, bookHalf } from '../../memory/textbook-pdf.ts';
import { scanVault } from '../../memory/vault.ts';
import { pickNotes } from '../../memory/vault-notes.ts';
import { gradeOfSemester } from '../../memory/grade.ts';
import { localDate } from '../../shared/time.ts';
import { verifyMemberCode, memberDay } from './code.ts';
import { readOptional, writeJson } from './files.ts';
import { installMemberItem } from './install.ts';

export const localMemberHost = (url: URL): boolean => ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
export function memberHttpUrl(value: string): URL {
  const url = new URL(value);
  if (url.username || url.password || !(url.protocol === 'https:' || (url.protocol === 'http:' && localMemberHost(url)))) throw new Error('会员服务和下载地址需要 HTTPS，本机可用 HTTP。');
  return url;
}
async function publicKeys(): Promise<Readonly<Record<string, string>>> {
  const file = process.env.COTUTOR_MEMBER_TEST_KEYS;
  if (!file) return MEMBER_PUBLIC_KEYS;
  if (!process.env.COTUTOR_MEMBER_URL || !localMemberHost(memberHttpUrl(process.env.COTUTOR_MEMBER_URL))) throw new Error('测试公钥只能配合显式指定的本机会员服务。');
  const keys = await readOptional(file);
  if (!keys || typeof keys !== 'object' || Array.isArray(keys) || !Object.values(keys).every(v => typeof v === 'string' && v.startsWith('-----BEGIN PUBLIC KEY-----'))) throw new Error('本机测试公钥表读不出来。');
  return keys as Record<string, string>;
}

/** 只读本机已认出的册名和缺科时的年级学期。页面上的匹配依据与真正发出的查询共用这份结果。 */
export async function memberBooks(ws: Workspace, now = new Date()) {
  const names = await listBooks(ws.paths.textbooks, null);
  const books = names.map(memberBook).filter(b => b !== null);
  const match = { books: [...new Set(books.map(b => b.name))], grade: 0, term: '' };
  if (new Set(books.map(b => b.subject)).size < Object.keys(EDITIONS).length) {
    const vault = await scanVault(ws);
    const semester = pickNotes(vault.notes, vault.files, { date: localDate(now) }).semester;
    const grade = gradeOfSemester(semester);
    if (grade) {
      match.grade = grade;
      match.term = semester?.endsWith('下') ? '下' : semester?.endsWith('上') ? '上' : bookHalf(now)[0];
    }
  }
  return match;
}

const activationFile = () => join(homedir(), '.config', 'cotutor', 'member.json');
function statusOf(payload: MemberPayload) {
  return { active: memberDay() <= payload.exp, tail: payload.id.slice(-4), tier: payload.tier, exp: payload.exp };
}
async function savedCode() {
  const saved = await readOptional(activationFile()).catch(e => {
    if (e instanceof SyntaxError) throw new Error('激活码记录读不出来，请重新激活。');
    throw e;
  });
  if (saved === undefined) return null;
  const result = MemberActivationSchema.safeParse(saved);
  if (!result.success) throw new Error('激活码记录读不出来，请重新激活。');
  return result.data.code;
}
export async function memberStatus() {
  const code = await savedCode();
  return code ? statusOf(verifyMemberCode(code, await publicKeys(), new Date(), false)) : { active: false } as const;
}
export async function activateMember(code: string) {
  const payload = verifyMemberCode(code, await publicKeys());
  await writeJson(activationFile(), { code, activatedAt: new Date().toISOString() });
  return statusOf(payload);
}
export const forgetMember = () => rm(activationFile(), { force: true });

export class MemberRequestError extends Error {
  status: number;
  reason: string;
  constructor(status: number, reason: string, message: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}
export function memberMessage(error: unknown): string {
  if (error instanceof Error && (error.message === 'terminated' || ['TimeoutError', 'AbortError'].includes(error.name))) {
    return '下载中断，请检查网络后重试。';
  }
  if (error instanceof Error && error.name !== 'ZodError') return error.message;
  return '会员服务的清单或本机的来源记录格式不对。';
}

/** 每次主动联网操作重新读家庭电脑上的码。地址和鉴权只在服务进程或 CLI 使用。 */
export async function memberSession(version: string) {
  const code = await savedCode();
  if (!code) throw new MemberRequestError(401, 'missing_code', '本机还没有激活码，请先激活。');
  const keys = await publicKeys();
  const payload = verifyMemberCode(code, keys, new Date(), false);
  const checkDate = () => {
    if (memberDay() > payload.exp) throw new MemberRequestError(401, 'expired', '会员有效期到 ' + payload.exp + '。');
  };
  checkDate();
  const base = memberHttpUrl(process.env.COTUTOR_MEMBER_URL || MEMBER_LOCAL_URL);
  async function request(path: string, body?: unknown) {
    checkDate();
    let res: Response;
    try {
      res = await fetch(new URL(path, base), { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30_000),
        headers: { Authorization: 'Bearer ' + code, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    } catch { throw new MemberRequestError(503, 'network', '连不上会员服务，请检查网络后重试。'); }
    const reply: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const err = MemberErrorSchema.safeParse(reply);
      throw new MemberRequestError(res.status, err.success ? err.data.reason : 'service', err.success ? err.data.message : '会员服务暂时没有返回结果。');
    }
    return reply;
  }
  async function catalog(ws: Workspace, now?: Date) {
    const match = await memberBooks(ws, now);
    const params = new URLSearchParams({ cotutor: version });
    if (match.books.length) params.set('books', match.books.join(','));
    if (match.grade) { params.set('grade', String(match.grade)); params.set('term', match.term); }
    const { items } = MemberCatalogSchema.parse(await request('/v1/catalog?' + params));
    return { items, match };
  }
  async function pull(ws: Workspace, id: string, force = false) {
    MemberId.parse(id);
    const manifest = MemberDownloadSchema.parse(await request('/v1/items/' + id + '/download', { cotutor: version }));
    if (manifest.item.id !== id) throw new Error('下载清单与请求的编号不符。');
    if (!memberCompatible(version, manifest.item.minCotutor)) throw new Error('这一套需要 cotutor ' + manifest.item.minCotutor + '。');
    const result = await installMemberItem(ws, manifest, force, async value => {
      checkDate();
      const url = memberHttpUrl(value);
      try { return await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(300_000) }); }
      catch { throw new MemberRequestError(503, 'network', '文件下载中断，请检查网络后重试。'); }
    });
    return { item: manifest.item, ...result };
  }
  const zoneRelease = (key: string) => request('/v1/zones/' + key);
  const guideRelease = (key: string) => request('/v1/guides/' + key + '?cotutor=' + encodeURIComponent(version));
  return { catalog, pull, zoneRelease, guideRelease };
}
