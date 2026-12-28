/**
 * 第 61 页会员单题包。家庭服务查目录、安装和离线重进时用同一发布公钥核验。
 * 版本、题号、原件和文件摘要一起签名。短期下载地址只存在于网络响应中。
 */
import { createHash, createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';
import { MATH_2B_SOURCE } from './book-squares.ts';
import { MemberVersion } from './member.ts';

export const programPublicKey = createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA+/dxQrQtBMtNSMVQXq6zuj6mn2dDsOYxi86+iBAoDaY=
-----END PUBLIC KEY-----`);
const record = z.strictObject({
  v: z.literal(1), source: z.literal(MATH_2B_SOURCE), extractor: z.literal(20), zone: z.literal('61-1.4'),
  revision: z.int().positive(), bytes: z.int().positive().max(8 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/), minCotutor: MemberVersion,
  signature: z.string().regex(/^[A-Za-z0-9+/]{86}==$/),
});
export type ProgramPatch = z.infer<typeof record>;

export function verifyProgramManifest(manifest: unknown): ProgramPatch {
  const parsed = record.safeParse(manifest);
  if (!parsed.success) throw new Error('第 61 页的讲稿清单不符。');
  const m = parsed.data;
  const data = JSON.stringify(['cotutor.program.v1', m.source, m.extractor, m.zone, m.revision, m.bytes, m.sha256, m.minCotutor]);
  const signature = Buffer.from(m.signature, 'base64');
  if (signature.toString('base64') !== m.signature || !verify(null, Buffer.from(data), programPublicKey, signature))
    throw new Error('第 61 页的讲稿未通过签名验证。');
  return m;
}

export function verifyProgramPatch(raw: Buffer, manifest: unknown): ProgramPatch {
  const m = verifyProgramManifest(manifest);
  if (raw.length !== m.bytes || createHash('sha256').update(raw).digest('hex') !== m.sha256)
    throw new Error('第 61 页的讲稿与签名文件不一致。');
  return m;
}
