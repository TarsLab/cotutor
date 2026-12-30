/**
 * 整册互动题发布与家庭离线复核共用。签名覆盖原件、修订、按序的单元摘要以及逐题入口与资源。
 * 下载地址与授权会话不参与签名。公钥随应用发布，仅用于核验整册清单。
 */
import { createPublicKey, verify } from 'node:crypto';
import type { GuideRelease } from './textbook-guides.ts';
export { GuideProgramSchema } from './textbook-guides.ts';

export const programPublicKey = createPublicKey(`-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA+/dxQrQtBMtNSMVQXq6zuj6mn2dDsOYxi86+iBAoDaY=
-----END PUBLIC KEY-----`);

export function guideProgramMessage(r: GuideRelease) {
  return Buffer.from(JSON.stringify(['cotutor.guide-programs.v' + r.v, r.source, r.extractor, r.revision, r.commit, r.minCotutor,
    r.units.map(u => [u.id, u.sha256, u.bytes]),
    r.programs?.map(p => [p.unit, p.page, p.zone, p.questionSha256, p.label, p.sha256, p.bytes,
      p.clips.map(c => [c.id, c.text, c.sha256, c.bytes, c.durationMs])]),
    // 无资源的旧版保持签名字节不变。
    ...(r.resources ? [r.resources.map(x => [x.kind, x.sha256, x.bytes,
      x.targets.map(t => [t.unit, t.page, t.zone, t.anchor, t.entry]),
      x.assets ? [x.assets.ink, x.assets.far, x.assets.near].map(a => [a.sha256, a.bytes]) : null,
      ...(x.animation ? [x.animation] : [])])] : []),
    ...(r.tools ? [r.tools.scripts.map(s => [s.id, s.api, s.sha256, s.bytes]),
      r.tools.indexes.map(i => [i.unit, i.sha256, i.bytes])] : []),
  ]));
}

export function verifyGuidePrograms(release: GuideRelease, key = programPublicKey) {
  if ((release.v === 2) !== !!release.tools) throw new Error('随书教具清单版本不符');
  if (!release.programs && !release.resources && !release.tools && !release.programSignature) return;
  const signature = Buffer.from(release.programSignature ?? '', 'base64');
  if ((!release.programs?.length && !release.resources?.length && !release.tools) || signature.toString('base64') !== release.programSignature ||
      !verify(null, guideProgramMessage(release), key, signature)) throw new Error('整册互动讲稿未通过签名验证');
}
