/** 家庭端的会员操作，供 CLI、家长页面和已装讲稿自动更新使用。仅目录和下载清单使用 Bearer，取对象存储的文件另发请求。 */
import { MemberCatalogSchema, MemberDownloadSchema, MemberId, memberBook, memberCompatible } from '../../schema/member.ts';
import { MemberTextbooksSchema } from '../../schema/zone-pack.ts';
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
  async function textbooks(previews = false) {
    // 旧服务拒绝查询参数。只有明确拒绝参数时，才重试原来的目录地址。
    const data = await request(previews ? '/v1/textbooks?previews=1' : '/v1/textbooks').catch(e => {
      if (previews && e instanceof MemberRequestError && e.status === 400 && e.reason === 'request') return request('/v1/textbooks');
      throw e;
    });
    return MemberTextbooksSchema.parse(data).books;
  }
  const textbookPreview = (sha256: string) => request('/v1/textbooks/' + sha256 + '/preview');
  const zoneRelease = (key: string) => request('/v1/zones/' + key);
  // 只有旧服务明确拒绝新参数时才重试不带 current 的目录。普通旧版清单从不表示撤回。
  const guideRequest = async (path: string, current?: number) => {
    if (current === undefined) return request(path);
    try { return await request(path + '&current=' + current); }
    catch (e) {
      if (e instanceof MemberRequestError && e.status === 400 && e.reason === 'request') return request(path);
      throw e;
    }
  };
  const guidePath = (key: string) => '/v1/guides/' + key + '?cotutor=' + encodeURIComponent(version);
  const guideRelease = (key: string, current?: number) => guideRequest(guidePath(key), current);
  const guideFiles = (key: string, revision: number, sha256: string[]) => request(guidePath(key), { revision, sha256 });
  const pageGuideRelease = (key: string, revision?: number, current?: number) => {
    const params = new URLSearchParams({ cotutor: version });
    if (revision !== undefined) params.set('revision', String(revision));
    return guideRequest('/v1/page-guides/' + key + '?' + params, current);
  };
  const programRelease = (key: string, check: boolean, current?: number) =>
    guideRequest('/v1/programs/' + key + '?cotutor=' + encodeURIComponent(version) + (check ? '&check=1' : ''), current);
  return { catalog, pull, textbooks, textbookPreview, zoneRelease, guideRelease, guideFiles, pageGuideRelease, programRelease };
}
