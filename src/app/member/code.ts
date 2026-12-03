/** 两端对完全相同的 CM1 字节验签。到期日按 UTC+8 的民用日计算，容器与家长电脑可处在不同时区。 */
import { createPublicKey, verify } from 'node:crypto';
import { MemberPayloadSchema, type MemberPayload } from '../../schema/member.ts';

export const memberDay = (date = new Date()): string => new Date(date.getTime() + 8 * 3600_000).toISOString().slice(0, 10);

export function verifyMemberCode(code: string, keys: Readonly<Record<string, string>>, date = new Date(), checkExpiry = true): MemberPayload {
  const invalid = '激活码无效，请核对完整的码。';
  const fields = code.length <= 4096 && /^CM1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(code);
  if (!fields) throw new Error(invalid);
  let payload: MemberPayload;
  try {
    const raw = Buffer.from(fields[1], 'base64url');
    const signature = Buffer.from(fields[2], 'base64url');
    payload = MemberPayloadSchema.parse(JSON.parse(raw.toString('utf8')));
    if (!Object.hasOwn(keys, payload.k)) throw new Error();
    const key = createPublicKey(keys[payload.k]);
    if (key.asymmetricKeyType !== 'ed25519' || signature.length !== 64 || signature.toString('base64url') !== fields[2]
      || raw.toString('base64url') !== fields[1] || !verify(null, Buffer.from('CM1.' + fields[1]), key, signature)) throw new Error();
  } catch { throw new Error(invalid); }
  if (checkExpiry && memberDay(date) > payload.exp) throw new Error('会员有效期到 ' + payload.exp + '。');
  return payload;
}
