/** 新版清单可只有动景、没有脚本和录音。签名必须覆盖教材定位和每个媒体对象，损坏只重取一份。 */
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GuideReleaseSchema, type GuideRelease, type GuideResource } from '../src/schema/textbook-guides.ts';
import { guideProgramMessage, verifyGuidePrograms } from '../src/schema/guide-programs.ts';
import { cacheFiles } from '../src/memory/textbook-guide-files.ts';
import { loadResourceFiles, resourceFiles, sceneFilesPresent } from '../src/memory/textbook-guide-resources.ts';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const blobs = new Map<string, Buffer>();
function file(data: string) {
  const sha256 = createHash('sha256').update(data).digest('hex');
  blobs.set(sha256, Buffer.from(data));
  return { sha256, bytes: Buffer.byteLength(data) };
}
const assets = { ink: file('别册不共享的底图'), far: file('远声'), near: file('近声') };
const target = { unit: 'pond', page: 67, zone: '62-1.1', anchor: '1'.repeat(64), entry: '小池@67' };
const scene: GuideResource = { kind: 'budtip', ...file('图层'), targets: [target], assets };
const plain: GuideRelease = { v: 1, source: 'f'.repeat(64), title: '试读', extractor: 20, revision: 2,
  minCotutor: '0.6.10', commit: 'b'.repeat(40), delivery: 'batch', resources: [scene],
  units: [{ id: target.unit, title: '古诗', sha256: 'a'.repeat(64), bytes: 317 }] };
const signed = GuideReleaseSchema.parse({ ...plain, programSignature: sign(null, guideProgramMessage(plain), privateKey).toString('base64') });
verifyGuidePrograms(signed, publicKey);
for (const change of [
  { minCotutor: '0.6.9' }, { delivery: undefined }, { programSignature: undefined }, { resources: [] },
  { resources: [scene, scene] }, { resources: [{ ...scene, assets: undefined }] },
  { resources: [{ ...scene, kind: 'clock' }] }, { resources: [{ ...scene, bytes: 262145 }] },
  { resources: [{ ...scene, targets: [{ ...target, unit: 'lake' }] }] },
]) assert.equal(GuideReleaseSchema.safeParse({ ...signed, ...change }).success, false);
for (const changed of [
  { ...scene, targets: [{ ...target, page: 68 }] }, { ...scene, kind: 'tower' as const },
  { ...scene, assets: { ...assets, far: assets.near } }, { ...scene, sha256: '9'.repeat(64) },
]) assert.throws(() => verifyGuidePrograms({ ...signed, resources: [changed] }, publicKey), /签名/);

const root = await mkdtemp(join(tmpdir(), 'guide-scene-'));
try {
  const dir = join(root, 'resources');
  const calls: string[] = [];
  const sync = (ref: GuideResource) => cacheFiles(dir, resourceFiles([ref]), async f => {
    calls.push(f.sha256);
    return blobs.get(f.sha256)!;
  });
  assert.equal(await sceneFilesPresent(root, scene), false);
  await sync(scene);
  assert.equal(await sceneFilesPresent(root, scene), true);
  assert.equal(calls.splice(0).length, 4);
  await sync(scene);
  assert.deepEqual(calls, []);
  const next = { ...scene, ...file('图层二') };
  assert.equal(await sceneFilesPresent(root, next), false);
  await sync(next);
  assert.deepEqual(calls.splice(0), [next.sha256]);
  await writeFile(join(dir, assets.near.sha256 + '.mp3'), '损坏');
  await assert.rejects(loadResourceFiles(root, [next]), /损坏/);
  await writeFile(join(dir, assets.near.sha256 + '.mp3'), '');
  assert.equal(await sceneFilesPresent(root, next), false);
  await sync(next);
  assert.deepEqual(calls, [assets.near.sha256]);
  await loadResourceFiles(root, [scene, next]);
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log('随书资源批量签发、独立签名、逐项复用与损坏补取通过');
