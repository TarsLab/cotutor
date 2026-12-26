/** 用已发布的第 14 版签名清单验证家庭端的信任边界。测试不持有签名密钥，也不联网取包。 */
import assert from 'node:assert/strict';
import { programRelease } from '../src/app/member/program.ts';
import { verifyProgramManifest, verifyProgramPatch } from '../src/schema/program-patch.ts';
import { MATH_2B_SOURCE } from '../src/schema/book-squares.ts';

const record = {
  v: 1, source: MATH_2B_SOURCE, extractor: 20, zone: '61-1.4', revision: 14, bytes: 420116,
  sha256: 'bcbd65a4cb81ffed293ca522466b3434c5249e041904572d547a7c526b757956', minCotutor: '0.6.6',
  signature: 'GEILepto5rEG3I0DFoXJlfHuRQggMrMIBVeO+dkHRAzG2W0OVg+81/vzGvAwThztb26ZGxkrqyIoDT7m9/o1CA==',
};
delete process.env.COTUTOR_MEMBER_URL;
assert.deepEqual(verifyProgramManifest(record), record);
for (const change of [
  { revision: 15 }, { v: 2 }, { bytes: 1 }, { sha256: 'a'.repeat(64) }, { minCotutor: '0.6.5' },
  { zone: '61-1.3' }, { source: 'a'.repeat(64) }, { extractor: 21 }, { url: 'override' }, { signature: '' },
]) assert.throws(() => verifyProgramManifest({ ...record, ...change }));
assert.throws(() => verifyProgramPatch(Buffer.alloc(record.bytes), record), /不一致/);
const origin = 'https://cotutor-env-d2g0rrl8m08d46dec.api.tcloudbasegateway.com';
const path = '/v1/storages/object/sign/cotutor-beta/programs/v1/math-2b-p61/files/' + record.sha256;
const url = origin + path + '?token=test';
assert.deepEqual(programRelease({ ...record, url }), { proof: record, url });
for (const other of [url.replace('https:', 'http:'), origin + path, url + '#x',
  url.replace('math-2b-p61', 'other'), url.replace(record.sha256, 'f'.repeat(64)), url.replace('https://', 'https://user@'),
  'https://example.invalid' + path + '?test', 'http://127.0.0.1/file']) {
  assert.throws(() => programRelease({ ...record, url: other }));
}
console.log('签名清单、版本绑定和私有下载地址检查通过');
