/** 家庭只给缺失文件申请本批地址。验证错版、漏项、未授权和损坏重试均不会把短链当作永久对象。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { guideFiles } from '../src/app/member/guide-files.ts';
import { guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { prepareGuideAudio } from '../src/memory/textbook-guide-audio.ts';
import { GuideReleaseSchema, zoneCatalogPath } from '../src/schema/index.ts';
import { guideAudioSample } from './_guide-audio.ts';
import { hash } from '../src/memory/textbook-update.ts';

const { pack, script, objects } = guideAudioSample();
delete pack.audio;
const source = pack.content.source.sha256, extractor = pack.content.extractor;
const clips = script.audio!.clips;
for (let i = clips.length; i < 108; i++) {
  const text = '听第' + i + '句。', data = Buffer.from(objects.values().next().value!);
  data[143] = i + 1;
  const sha256 = hash(data);
  objects.set(sha256, data);
  script.methods.at(-1)!.steps.push({ ...script.methods.at(-1)!.steps.at(-1)!, say: text });
  clips.push({ sha256, textSha256: hash(text), bytes: data.length, durationMs: 24 });
}
const release = GuideReleaseSchema.parse({
  v: 1, title: '逐题分发', commit: 'a'.repeat(40), minCotutor: '0.6.7', revision: 59, source, extractor, delivery: 'batch',
  units: [{ id: 'unit', title: '单元', sha256: pack.sha256, bytes: 1536 }],
  audio: clips.map(({ sha256, bytes }) => ({ sha256, bytes })),
});
const audio = release.audio!;
for (const bad of [
  { delivery: undefined }, { minCotutor: '0.6.6' }, { audio: audio.concat(audio[0]) },
  { units: [{ ...release.units[0], url: 'https://test.invalid/u' }] },
  { audio: [{ ...audio[0], url: 'https://test.invalid/old' }, ...audio.slice(1)] },
]) assert.equal(GuideReleaseSchema.safeParse({ ...release, ...bad }).success, false);

const root = await mkdtemp(join(tmpdir(), 'batch-guides-'));
const live = globalThis.fetch;
try {
  let downloaded = 0;
  const link = (sha256: string) => ({ sha256, url: 'https://test.invalid/' + sha256 + '?temporary' });
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    assert.equal(req.redirect, 'error');
    assert.ok(!req.headers.has('authorization'));
    const url = new URL(req.url);
    assert.equal(url.origin, 'https://test.invalid');
    downloaded++;
    return new Response(new Uint8Array(objects.get(url.pathname.slice(1))!));
  };
  const install = (receive: ReturnType<typeof guideFiles>) => prepareGuideAudio(root, pack, release, receive);
  for (const wrong of [
    { revision: 58, files: audio.slice(0, 50).map(c => link(c.sha256)) },
    { revision: 59, files: audio.slice(0, 49).map(c => link(c.sha256)) },
    { revision: 59, files: audio.slice(1, 51).map(c => link(c.sha256)) },
    { revision: 59, files: audio.slice(0, 50).map(() => link(audio[0].sha256)) },
    { revision: 59, files: audio.slice(0, 50).map(c => ({ ...link(c.sha256), url: 'http://test.invalid/file' })) },
  ]) await assert.rejects(install(guideFiles(release, async () => wrong)));
  assert.equal(downloaded, 0);
  let allowed = true;
  const interrupted = guideFiles(release, async (_key, revision, ids) => {
    allowed = false;
    return { revision, files: ids.map(link) };
  }, () => allowed);
  await assert.rejects(install(interrupted), /暂停取包/);
  assert.equal(downloaded, 0, '签名后停用课本，不再取文件');
  const batches: string[][] = [];
  let interrupt = true;
  const receive = () => guideFiles(release, async (key, revision, ids) => {
    assert.equal(key, zoneCatalogPath(source, extractor));
    assert.equal(revision, 59);
    batches.push(ids);
    if (interrupt && batches.length === 2) throw Error('已撤回');
    return { revision, files: ids.map(link).reverse() };
  });
  await assert.rejects(install(receive()), /已撤回/);
  assert.deepEqual(batches.map(b => b.length), [50, 50]);
  assert.equal(downloaded, 50);
  batches.length = 0;
  interrupt = false;
  assert.deepEqual(await install(receive()), { clips: 108, reused: 50, writtenBytes: 58 * 144 });
  assert.deepEqual(batches.flat(), clips.slice(50).map(c => c.sha256));
  batches.length = 0;
  assert.equal((await install(receive()))?.reused, 108);
  assert.equal(batches.length, 0);
  const bad = clips[10].sha256;
  await writeFile(join(guideObjectsDir(root, source), 'audio', bad + '.mp3'), Buffer.alloc(144));
  assert.equal((await install(receive()))?.reused, 107);
  assert.deepEqual(batches, [[bad]]);
  assert.equal(downloaded, 109);
} finally {
  globalThis.fetch = live;
  await rm(root, { recursive: true, force: true });
}
