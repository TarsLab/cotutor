/**
 * 家长首次获取第 61 页签名转盘，家庭服务自动更新已装的一题。查目录和安装分别核对会员及发布签名，
 * 不能靠旧弹窗跳过授权。回退只依赖本机这一代的备份，不需要登录。
 */
import { z } from 'zod';
import { BOOK_INDEX_VERSION, memberCompatible, zoneCatalogPath, type Workspace } from '../../schema/index.ts';
import { MATH_2B_SOURCE } from '../../schema/book-squares.ts';
import { verifyProgramManifest } from '../../schema/program-patch.ts';
import { readZoneBook } from '../../memory/textbook-zones.ts';
import { installedZonesDir } from '../../memory/textbook-disk.ts';
import { isGuideBlocked } from '../../memory/textbook-guide-safety.ts';
import type { GuideUpdateGuard } from '../../memory/textbook-install.ts';
import { bookSelection } from '../textbook-shelf.ts';
import { bookFile, pdfIdentity } from '../../memory/textbook-pdf.ts';
import { installProgramPatch, rollbackProgramPatch } from '../../memory/textbook-program-patch.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { memberSession, memberHttpUrl, MemberRequestError } from './client.ts';
import { download } from './download.ts';

const choice = z.strictObject({ revision: z.int().positive(), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
function compatibleManifest(input: unknown) {
  const proof = verifyProgramManifest(input);
  if (!memberCompatible(PACKAGE_VERSION, proof.minCotutor) || proof.extractor !== BOOK_INDEX_VERSION)
    throw new Error('请先更新 cotutor 再安装第 61 页。');
  return proof;
}

export function programRelease(input: unknown) {
  const parsed = z.looseObject({ url: z.string().max(8192) }).safeParse(input);
  if (!parsed.success) throw new Error('第 61 页的下载清单无效。');
  const { url, ...manifest } = parsed.data;
  const proof = compatibleManifest(manifest);
  const address = memberHttpUrl(url);
  const testing = process.env.COTUTOR_MEMBER_URL && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env.COTUTOR_MEMBER_URL).hostname);
  const local = testing && ['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname);
  if (!local && (address.origin !== 'https://cotutor-env-d2g0rrl8m08d46dec.api.tcloudbasegateway.com' ||
      address.pathname !== '/v1/storages/object/sign/cotutor-beta/programs/v1/math-2b-p61/files/' + proof.sha256 ||
      !address.search || address.hash)) throw new Error('第 61 页的下载地址不符。');
  return { proof, url: address.href };
}

/** 查到的版本和签出下载地址的版本必须完全一致。撤回或鉴权失败交给统一的更新任务处理。 */
export async function autoUpdateProgram(ws: Workspace, session: Pick<Awaited<ReturnType<typeof memberSession>>, 'programRelease'>,
  guard: GuideUpdateGuard, revision: number) {
  if (ws.sandbox || !Number.isSafeInteger(revision) || revision <= 0) return;
  const root = installedZonesDir(ws.root, MATH_2B_SOURCE);
  const key = zoneCatalogPath(MATH_2B_SOURCE, BOOK_INDEX_VERSION);
  const current = await isGuideBlocked(root, revision, 'program') ? undefined : revision;
  if (!await guard.current()) return;
  const latest = compatibleManifest(await session.programRelease(key, true, current));
  if (latest.revision <= revision || await isGuideBlocked(root, latest.revision, 'program')) return;
  if (!await guard.current()) return;
  const { proof, url } = programRelease(await session.programRelease(key, false));
  if (proof.signature !== latest.signature) throw new Error('转盘下载版本已变化，等待下次检查。');
  if (!await guard.current()) return;
  const data = await download({ url, bytes: proof.bytes, sha256: proof.sha256 });
  await installProgramPatch(ws, data, proof, guard);
}

export async function programAction(ws: Workspace, file: string, action: 'check' | 'install' | 'rollback', body: unknown, workspace = () => ws) {
  const pdf = await bookFile(ws.paths.textbooks, file);
  if (!pdf || (await pdfIdentity(pdf)).sha256 !== MATH_2B_SOURCE) throw new Error('请先匹配试点使用的人教数学二下原件。');
  if (action === 'rollback') {
    const back = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) }).safeParse(body);
    if (!back.success) throw new Error('请刷新课本页再回退。');
    return rollbackProgramPatch(ws, MATH_2B_SOURCE, back.data.token);
  }
  const selected = bookSelection(ws, file, MATH_2B_SOURCE, workspace);
  if (!await selected.current()) throw new Error('请先把这册课本设为在学或摆到孩子首页。');
  if ((await readZoneBook(installedZonesDir(ws.root, MATH_2B_SOURCE)))?.pack?.commit)
    throw new Error('这册已安装会员讲稿，第 61 页随整册更新。');
  const session = await memberSession(PACKAGE_VERSION);
  const key = zoneCatalogPath(MATH_2B_SOURCE, BOOK_INDEX_VERSION);
  const raw = await session.programRelease(key, action === 'check').catch(e => {
    if (e instanceof MemberRequestError) {
      if (e.status === 403) throw new MemberRequestError(403, e.reason, '这个家庭还没有开通第 61 页试点。');
      if (e.status === 404) throw new MemberRequestError(404, e.reason, '第 61 页暂时没有可用的讲稿。');
    }
    throw e;
  });
  const { proof, url } = action === 'check' ? { proof: compatibleManifest(raw), url: undefined } : programRelease(raw);
  const { revision, bytes, sha256 } = proof;
  if (await isGuideBlocked(installedZonesDir(ws.root, MATH_2B_SOURCE), revision, 'program'))
    throw new Error('这版转盘已停用，请等待新版本。');
  if (!url) return { revision, bytes, sha256 };
  const requested = choice.safeParse(body);
  if (!requested.success || requested.data.revision !== revision || requested.data.sha256 !== sha256)
    throw new Error('下载版本有变化，请重新检查更新。');
  if (!await selected.current()) throw new Error('课本已更换或撤下，请重新选择。');
  const data = await download({ url, bytes, sha256 });
  if (!await selected.current()) throw new Error('课本已更换或撤下，请重新选择。');
  await installProgramPatch(ws, data, proof);
  return { revision };
}
