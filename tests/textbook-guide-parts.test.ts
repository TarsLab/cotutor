/** 用第 76 页出厂讲稿验证逐题更新。模拟服务只提供被修改的题，改修订号不应下载所有讲稿。 */
import assert from 'node:assert/strict';
import { guideAudioSample } from './_guide-audio.ts';
import { checkGuideParts, rebuildGuideUnit, splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { GuidePartsSchema, GuideReleaseSchema, type GuideParts } from '../src/schema/textbook-guides.ts';
import { ZonePackContentSchema, type ZonePack } from '../src/schema/index.ts';

const sample = guideAudioSample();
const { audio, ...base } = sample.pack;
// 制稿器按契约排列字段后再计算单元摘要，测试夹具追加的 audio 字段也要归位。
function canonical(pack: ZonePack) {
  pack.content = ZonePackContentSchema.parse(pack.content);
  pack.sha256 = jsonDigest(pack.content);
}
canonical(base);
const original = JSON.stringify(base);
const zone = '76-1.3';
const files = new Map<string, Buffer>();
function descriptor(page: number, zone: string, data: Buffer) {
  const sha256 = hash(data);
  files.set(sha256, data);
  return { page, zone, sha256, bytes: data.length, url: '/questions/' + sha256 };
}
function partsFor(pack: ZonePack) {
  const { baseSha256, questions } = splitGuideUnit(pack);
  return GuidePartsSchema.parse({
    v: 1, revision: pack.content.revision, baseSha256,
    questions: questions.map(q => descriptor(q.page, q.zone, q.data)),
  });
}
const before = partsFor(base);
const requested: string[] = [];
const receive = async (q: GuideParts['questions'][number]) => { requested.push(q.zone); return files.get(q.sha256)!; };
assert.equal(before.questions.length, 34);
checkGuideParts(base, before);
const unchanged = await rebuildGuideUnit(base, before, receive);
assert.ok(unchanged?.equals(Buffer.from(original)));
assert.deepEqual(requested, []);
assert.equal(JSON.stringify(base), original, '提取或复用不得改动上版原包');

const updated = guideAudioSample();
delete updated.pack.audio;
const step = updated.script.methods[1].steps[1];
const clip = updated.script.audio!.clips.find(c => c.textSha256 === hash(step.say))!;
step.say = '一个和九个凑成十。第二排三个，倒数第二排七个，又凑成十。';
clip.textSha256 = hash(step.say);
clip.sha256 = hash('另录一句');
const next = updated.pack;
next.content.revision++;
canonical(next);
const after = partsFor(next);
assert.equal(after.baseSha256, before.baseSha256);
const rebuilt = await rebuildGuideUnit(base, after, receive);
assert.deepEqual(requested, [zone]);
assert.ok(rebuilt?.equals(Buffer.from(JSON.stringify(next))), '重建须与完整发布单元逐字节相同');
checkGuideParts(parseZonePack(rebuilt!.toString()), after);
assert.equal(JSON.stringify(base), original);
assert.throws(() => checkGuideParts(base, { ...after, revision: before.revision }), /讲稿不符/);

const onlyRevision = { ...before, revision: before.revision + 1 };
requested.length = 0;
const newNumber = await rebuildGuideUnit(base, onlyRevision, receive);
assert.equal(parseZonePack(newNumber!.toString()).content.revision, onlyRevision.revision);
assert.deepEqual(requested, []);
const moved = structuredClone(next);
moved.content.pages[0].base = 'd'.repeat(64);
assert.equal(await rebuildGuideUnit(base, partsFor(moved), receive), undefined, '换底页须取完整单元');
assert.deepEqual(requested, []);
assert.throws(() => splitGuideUnit({ ...base, audio }), /独立交付/);

const target = after.questions.find(q => q.zone === zone)!;
const other = after.questions.find(q => q.zone !== zone)!;
const replace = (change: Partial<typeof target>) =>
  ({ ...after, questions: after.questions.map(q => q === target ? { ...q, ...change } : q) });
assert.throws(() => GuidePartsSchema.parse(replace({ page: other.page, zone: other.zone })), /重复/);
assert.throws(() => GuidePartsSchema.parse(replace({ bytes: 2 * 1024 * 1024 + 1 })));
await assert.rejects(rebuildGuideUnit(base, { ...after, questions: after.questions.slice(1) }, receive), /题区/);
await assert.rejects(rebuildGuideUnit(base, replace({ page: target.page + 1 }), receive), /题区/);
await assert.rejects(rebuildGuideUnit(base, after, async f => Buffer.alloc(f.bytes)), /校验/);
const raw = JSON.parse(files.get(target.sha256)!.toString());
for (const change of [{ source: 'a'.repeat(64) }, { anchor: 'b'.repeat(64) }, { zone: other.zone }, { page: target.page + 1 }]) {
  const file = descriptor(target.page, target.zone, Buffer.from(JSON.stringify({ ...raw, ...change })));
  await assert.rejects(rebuildGuideUnit(base, replace(file), receive), /原件或题区/);
}
const { source, extractor, revision } = next.content;
const release = {
  v: 1, source: source.sha256, title: '数学', revision, extractor, commit: '1'.repeat(40), minCotutor: '0.6.7',
  units: [{ id: 'unit', title: '乘除法', sha256: hash(rebuilt!), bytes: rebuilt!.length, url: '/unit', parts: after }],
};
GuideReleaseSchema.parse(release);
assert.throws(() => GuideReleaseSchema.parse({ ...release, revision: revision - 1 }), /修订/);
assert.throws(() => GuideReleaseSchema.parse({ ...release, minCotutor: '0.6.6' }), /播放器/);
GuideReleaseSchema.parse({ ...release, minCotutor: '0.6.6', units: [{ ...release.units[0], parts: undefined }] });
