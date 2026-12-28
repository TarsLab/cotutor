/**
 * 整册互动题发布与家庭离线复核共用。签名覆盖原件、修订、按序的单元摘要以及逐题入口与资源。
 * 下载地址与授权会话不参与签名，单题试点和整册使用不同的签名消息前缀。
 */
import { verify } from 'node:crypto';
import { programPublicKey } from './program-patch.ts';
import type { GuideRelease } from './textbook-guides.ts';
export { GuideProgramSchema } from './textbook-guides.ts';

export function guideProgramMessage(r: GuideRelease) {
  return Buffer.from(JSON.stringify(['cotutor.guide-programs.v1', r.source, r.extractor, r.revision, r.commit, r.minCotutor,
    r.units.map(u => [u.id, u.sha256, u.bytes]),
    r.programs?.map(p => [p.unit, p.page, p.zone, p.questionSha256, p.label, p.sha256, p.bytes,
      p.clips.map(c => [c.id, c.text, c.sha256, c.bytes, c.durationMs])]),
  ]));
}

export function verifyGuidePrograms(release: GuideRelease, key = programPublicKey) {
  if (!release.programs && !release.programSignature) return;
  const signature = Buffer.from(release.programSignature ?? '', 'base64');
  if (!release.programs?.length || signature.toString('base64') !== release.programSignature ||
      !verify(null, guideProgramMessage(release), key, signature)) throw new Error('整册互动讲稿未通过签名验证');
}
