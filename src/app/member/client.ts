/** CLI 和家长端主动调用的家庭会员操作。仅目录和下载清单使用 Bearer，取对象存储的文件另发请求。 */
import { MemberCatalogSchema, MemberDownloadSchema, MemberId, memberBook, memberCompatible } from '../../schema/member.ts';
import { EDITIONS } from '../../schema/editions.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { listBooks, bookHalf } from '../../memory/textbook-pdf.ts';
import { scanVault } from '../../memory/vault.ts';
import { pickNotes } from '../../memory/vault-notes.ts';
import { gradeOfSemester } from '../../memory/grade.ts';
import { localDate } from '../../shared/time.ts';
import { memberHttpUrl, memberRequest, MemberRequestError } from './auth.ts';
export { memberHttpUrl, MemberRequestError } from './auth.ts';
import { installMemberItem } from './install.ts';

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

export function memberMessage(error: unknown): string {
  if (error instanceof Error && (error.message === 'terminated' || ['TimeoutError', 'AbortError'].includes(error.name))) {
    return '下载中断，请检查网络后重试。';
  }
  if (error instanceof Error && error.name !== 'ZodError') return error.message;
  return '会员服务的清单或本机的来源记录格式不对。';
}

/** 会员凭据只发给创建它的服务，存储链接另走不带凭据的请求。 */
export async function memberSession(version: string) {
  const request = await memberRequest();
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
