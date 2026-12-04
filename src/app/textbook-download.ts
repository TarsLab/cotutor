/** 根据家庭选中的 PDF 指纹主动查分块包。会员凭据只用于会员清单，两个来源共用文件校验和本地导入。 */
import { createHash } from 'node:crypto';
import { BOOK_INDEX_VERSION, ZoneReleaseSchema, zoneCatalogPath, type Workspace } from '../schema/index.ts';
import { bookFile, pdfIdentity } from '../memory/textbook-pdf.ts';
import { installZonePack } from '../memory/textbook-install.ts';
import { memberHttpUrl, memberSession } from './member/client.ts';
import { PACKAGE_VERSION } from './cli/skeleton.ts';

export async function fetchZonePack(ws: Workspace, file: string, source: 'community' | 'member') {
  const pdf = await bookFile(ws.paths.textbooks, file);
  if (!pdf) throw new Error('请先把这份 PDF 放进教材目录');
  const { sha256 } = await pdfIdentity(pdf);
  const key = zoneCatalogPath(sha256, BOOK_INDEX_VERSION);
  let manifest: unknown, base: URL | undefined;
  if (source === 'member') {
    manifest = await (await memberSession(PACKAGE_VERSION)).zoneRelease(key);
  } else {
    const catalog = process.env.COTUTOR_ZONES_URL;
    if (!catalog) throw new Error('还没有配置社区分块目录');
    base = new URL(key, memberHttpUrl(catalog.replace(/\/?$/, '/')));
    const res = await fetch(base, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(res.status === 404 ? '这份原件还没有分块包' : '社区分块目录暂时无法读取');
    manifest = await res.json();
  }
  const release = ZoneReleaseSchema.parse(manifest);
  if (release.source !== sha256 || release.extractor !== BOOK_INDEX_VERSION) throw new Error('下载清单与选定的原件或提取版本不符');
  const url = memberHttpUrl(new URL(release.url, base).href);
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120_000) });
  if (!res.ok || !res.body) throw new Error('分块包下载失败');
  const reader = res.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  for (; ;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > release.bytes) { await reader.cancel(); throw new Error('分块包超出清单大小'); }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks);
  if (size !== release.bytes || createHash('sha256').update(data).digest('hex') !== release.sha256) throw new Error('分块包下载不完整或校验值不符');
  return installZonePack(ws.paths.textbooks, data.toString('utf8'), release);
}
