/**
 * 混合册必须用出版方签名把脚本、题稿和逐句录音绑定在同一修订上。
 * 用每次新建的临时密钥做正反例，不依赖实书或私有签名材料。
 */
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { guideProgramMessage, verifyGuidePrograms } from '../src/schema/guide-programs.ts';
import { GuideReleaseSchema, type GuideRelease } from '../src/schema/textbook-guides.ts';
import { attachGuidePrograms } from '../src/memory/textbook-guide-programs.ts';
import { guideAudioSample } from './_guide-audio.ts';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const audio = { sha256: 'a'.repeat(64), bytes: 3021 };
const q = { page: 85, zone: '80-1.1', sha256: 'b'.repeat(64), bytes: 2457 };
const parts = { v: 1 as const, revision: 61, baseSha256: 'c'.repeat(64), questions: [q] };
const unit = { id: 'trees', title: '走一走', sha256: 'd'.repeat(64), bytes: 33123, parts };
const p = {
  page: q.page, zone: q.zone, questionSha256: q.sha256, unit: unit.id, label: '走一走',
  sha256: 'e'.repeat(64), bytes: 1095, clips: [{ ...audio, id: 'walk', text: '走一段。', durationMs: 1950 }],
};
const unsigned: GuideRelease = { v: 1, title: '数学', source: 'f'.repeat(64), commit: '0'.repeat(40),
  minCotutor: '0.6.8', extractor: 20, revision: 62, delivery: 'batch', units: [unit], audio: [audio], programs: [p] };
const programSignature = sign(null, guideProgramMessage(unsigned), privateKey).toString('base64');
const r = GuideReleaseSchema.parse({ ...unsigned, programSignature });
verifyGuidePrograms(r, publicKey);
assert.throws(() => verifyGuidePrograms(r), /签名/, '家庭服务不能接受测试密钥');
const { programs, ...plain } = unsigned;
verifyGuidePrograms(GuideReleaseSchema.parse({ ...plain, minCotutor: '0.6.7' }));

for (const change of [
  { programSignature: undefined }, { programs: undefined }, { delivery: undefined }, { minCotutor: '0.6.7' },
  { programs: [p, p] }, { programs: [{ ...p, page: 80 }] }, { programs: [{ ...p, unit: 'other' }] },
  { programs: [{ ...p, questionSha256: unit.sha256 }] }, { units: [{ ...unit, parts: undefined }] },
  { audio: [] }, { audio: [{ ...audio, bytes: 100 }] }, { audio: [{ ...audio, url: '/temporary' }] },
]) assert.equal(GuideReleaseSchema.safeParse({ ...r, ...change }).success, false);

for (const change of [
  { source: q.sha256 }, { commit: '1'.repeat(40) }, { extractor: 21 }, { revision: 63 }, { minCotutor: '0.6.9' },
  { units: [{ ...unit, sha256: q.sha256 }] }, { programs: [{ ...p, label: '再走一步' }] },
  { programs: [{ ...p, sha256: audio.sha256 }] }, { programs: [{ ...p, questionSha256: audio.sha256 }] },
  { programs: [{ ...p, clips: [{ ...p.clips[0], text: '走两段。' }] }] },
  { programs: [{ ...p, clips: [{ ...p.clips[0], durationMs: 2010 }] }] },
  { programSignature: programSignature + '\n' },
]) assert.throws(() => verifyGuidePrograms({ ...r, ...change }, publicKey), /签名/);

const { audio: _inline, ...pack } = guideAudioSample().pack;
assert.throws(() => attachGuidePrograms(pack, [{ ...p, zone: '999-9.9' }], () => assert.fail('不得读取缺题脚本')), /未交付/);
assert.throws(() => attachGuidePrograms(pack, [{ ...p, zone: '76-1.3' }], () => assert.fail('普通题不得挂程序')), /独立探究题/);
console.log('整册互动讲稿的独立资源、签名、版本和题稿绑定通过');
