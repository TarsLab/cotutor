/** 普通讲稿的原文和声音各自绑定。完整导入、分离下载、断点复用、旧代与损坏修复均只用临时对象。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideAudioSample } from './_guide-audio.ts';
import { guideAudioTexts } from '../src/schema/book-voice-cues.ts';
import { GuideReleaseSchema } from '../src/schema/textbook-guides.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { guideGenerationStats } from '../src/memory/textbook-guide-safety.ts';
import { indexQuestions } from '../src/memory/textbook-questions.ts';
import { guideAudioObjects, prepareGuideAudio, readGuideClip } from '../src/memory/textbook-guide-audio.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';

const root = await mkdtemp(join(tmpdir(), 'guide-audio-'));
try {
  const { pack, script, objects } = guideAudioSample();
  const source = pack.content.source.sha256, clips = script.audio!.clips;
  const words = guideAudioTexts(script);
  assert.deepEqual(script.methods.map(m => m.steps.length), [9, 3]);
  assert.equal(words.length, 37);
  const material = () => kidBookLines(source, [], [{ page: 81,
    zones: [{ id: '76-1.3', kind: 'problem', label: '三图', box: [1, 2, 3, 4], explanation: script }] }]);
  const first = material();
  assert.ok(!first.zones[0].zones[0].explanation?.audio);
  assert.ok(script.audio);
  const imported = parseZonePack(JSON.stringify(pack));
  assert.equal(guideAudioObjects(imported.content).size, 37);
  const local = () => prepareGuideAudio(root, pack);
  assert.deepEqual(await local(), { clips: 37, reused: 0, writtenBytes: 37 * 144 });
  assert.equal((await local())!.reused, 37);
  const read = (text: string) => readGuideClip(root, source, script, text);
  for (const [i, text] of words.entries()) assert.deepEqual((await read(text))?.data, objects.get(clips[i].sha256));
  assert.equal(await read('未收录的句子'), undefined);
  const { audio, ...unit } = pack;
  await assert.rejects(prepareGuideAudio(root, unit), /清单/);
  const key = clips[0].sha256;
  const encoded = audio![key];
  delete audio![key];
  await assert.rejects(local(), /清单/);
  audio![key] = Buffer.alloc(144).toString('base64');
  await assert.rejects(local(), /校验/); // 缓存命中也不能放过坏导入包
  audio![key] = encoded;
  await assert.rejects(prepareGuideAudio(root, { ...pack, audio: { ...audio, ['0'.repeat(64)]: encoded } }), /清单/);
  const other = guideAudioSample();
  other.script.methods[1].steps[1].say = '改字后须重配';
  await assert.rejects(prepareGuideAudio(root, other.pack), /原文/);
  const invalid = guideAudioSample();
  invalid.script.audio!.clips[0].durationMs = 1000;
  await assert.rejects(prepareGuideAudio(root, invalid.pack), /校验/);
  const fake = guideAudioSample();
  const broken = Buffer.alloc(144);
  delete fake.pack.audio![key];
  fake.pack.audio![hash(broken)] = broken.toString('base64');
  fake.script.audio!.clips[0].sha256 = hash(broken);
  await assert.rejects(prepareGuideAudio(root, fake.pack), /校验/);
  const release = GuideReleaseSchema.parse({
    v: 1, source, title: '数学', revision: 59, extractor: unit.content.extractor, commit: '1'.repeat(40), minCotutor: '0.6.7',
    units: [{ id: 'unit', title: '乘除法', sha256: unit.sha256, bytes: 1, url: '/unit' }],
    audio: clips.map(({ sha256, bytes }) => ({ sha256, bytes, url: '/audio/' + sha256 })),
  });
  const files = release.audio!;
  const requested: string[] = [];
  const receive = async (f: typeof files[number]) => { requested.push(f.sha256); return objects.get(f.sha256)!; };
  for (const list of [files.slice(1), [...files, files[0]], [{ ...files[0], bytes: 1 }, ...files.slice(1)]])
    await assert.rejects(prepareGuideAudio(root, unit, { ...release, audio: list }, receive), /清单/);
  await assert.rejects(prepareGuideAudio(root, pack, release, receive), /清单/);
  assert.equal((await prepareGuideAudio(root, unit, release, receive))!.reused, 37);
  assert.deepEqual(requested, []);
  const file = join(guideObjectsDir(root, source), 'audio', key + '.mp3');
  const generation = join(root, 'installed');
  const stats = () => guideGenerationStats(guideObjectsDir(root, source), generation);
  const index = () => indexQuestions(root, source, generation, [{ page: 81,
    zones: [{ id: '76-1.3', kind: 'problem', label: '三图', box: [1, 2, 3, 4], explanation: script }] }]);
  await mkdir(generation);
  await index();
  assert.deepEqual(await stats(), { questions: 1, clips: 37 });
  await writeFile(file, broken);
  assert.equal(await stats(), null, '同样大小的坏录音也不能显示就绪');
  assert.equal(await read(words[0]), undefined);
  await assert.rejects(prepareGuideAudio(root, unit, release, async () => broken), /校验/);
  assert.equal((await prepareGuideAudio(root, unit, release, receive))!.reused, 36);
  assert.deepEqual(requested, [key]);
  assert.deepEqual((await read(words[0]))?.data, objects.get(key));
  assert.deepEqual(await stats(), { questions: 1, clips: 37 });
  delete script.audio;
  await index();
  assert.deepEqual(await stats(), { questions: 1, clips: 0 }, '不把旧版遗留的录音算到新版');
  assert.equal(material().revision, first.revision, '仅录音变化不得重置作答版本');
  unit.sha256 = jsonDigest(unit.content);
  assert.equal(await prepareGuideAudio(root, parseZonePack(JSON.stringify(unit))), undefined);
} finally { await rm(root, { recursive: true, force: true }); }
