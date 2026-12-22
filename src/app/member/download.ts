/** 分块、讲稿和配音只凭对象短链取原始字节，禁止重定向，不携带会员令牌。 */
import { createHash } from 'node:crypto';
import { memberHttpUrl } from './auth.ts';

export async function download(release: { url: string; bytes: number; sha256: string }, base?: URL) {
  const url = memberHttpUrl(new URL(release.url, base).href);
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(120_000) });
  if (!res.ok || !res.body) throw new Error('文件下载失败');
  const reader = res.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  for (; ;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > release.bytes) { await reader.cancel(); throw new Error('文件超出清单大小'); }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks);
  if (size !== release.bytes || createHash('sha256').update(data).digest('hex') !== release.sha256) throw new Error('文件下载不完整或校验值不符');
  return data;
}
