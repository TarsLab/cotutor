/** 用第 76 页五道题中的三图题和本地合成录音，验证未完成的恢复、损坏的共享文件和旧代保护。 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideAudioSample } from './_guide-audio.ts';
import type { Workspace, ZonePage } from '../src/schema/index.ts';
import { MATH_2B_SOURCE, SQUARES_SOURCE as source } from '../src/schema/book-squares.ts';
import { checkGuideFiles } from '../src/app/http/guide-recovery.ts';
import { maintainGuides } from '../src/app/member/guide-updates.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { blockGuideRevision, isGuideBlocked, prepareGuideRestore, recoverGuide, GuideRestoreSchema } from '../src/memory/textbook-guide-safety.ts';
import { indexQuestions } from '../src/memory/textbook-questions.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { readZoneBook, writeZonePages } from '../src/memory/textbook-zones.ts';

const root = await mkdtemp(join(tmpdir(), 'guide-safety-')), ws = { root } as Workspace;
const base = installedZonesDir(root, source), objects = guideObjectsDir(root, source), audio = join(objects, 'audio');
const pointer = join(base, '.current'), sample = guideAudioSample();
const active = () => activeZoneDir(base);
const blocked = (revision: number) => isGuideBlocked(base, revision, 'page');
async function install(revision: number) {
  const previous = await active(), id = randomUUID(), dir = join(base, '.packages', id);
  const script = structuredClone(sample.script), clip = script.audio!.clips[0];
  const bytes = Buffer.from(sample.objects.get(clip.sha256)!);
  bytes[bytes.length - 1] = revision + 100;
  clip.sha256 = hash(bytes);
  const mp3 = join(audio, clip.sha256 + '.mp3');
  await writeFile(mp3, bytes);
  const page: ZonePage = { name: '76', kind: '正文', page: 81, zones: [
    { id: '76-1.3', label: '三图', kind: 'problem', box: [0, 0, 1000, 1000], explanation: script },
  ] };
  await writeZonePages(dir, { sha: 'a'.repeat(16), title: '数学' }, [page], 'pack');
  await indexQuestions(root, source, dir, [page]);
  const question = join(objects, 'questions', hash(JSON.stringify(script)) + '.json');
  const pack = { sha256: source, revision, digest: hash(id), commit: 'f'.repeat(40),
    units: [{ id: 'math-2a-p76', title: '第76页三图', sha256: hash(id) }] };
  const meta = join(dir, 'book.json');
  await writeFile(meta, JSON.stringify({ ...await readZoneBook(dir), pack }));
  await writeFile(join(dir, '.index.json'), '{}');
  if (previous !== base) await prepareGuideRestore(previous, dir, source, revision, 'page');
  await writeFile(pointer, id);
  return { dir, mp3, bytes, question, meta, failure: { active: dir, kind: 'page' as const, revision, withdrawn: [revision] } };
}

try {
  await mkdir(audio, { recursive: true });
  for (const [id, bytes] of sample.objects) await writeFile(join(audio, id + '.mp3'), bytes);
  const first = await install(1), second = await install(2);
  const receipt = JSON.parse(await readFile(join(second.dir, '.guide-restore'), 'utf8'));
  const crossing = { ...receipt, previousKind: 'program' };
  assert.equal(GuideRestoreSchema.safeParse(crossing).success, false);
  assert.equal(GuideRestoreSchema.safeParse({ ...crossing, kind: 'book' }).success, false);
  assert.equal(GuideRestoreSchema.safeParse({ ...crossing, source: MATH_2B_SOURCE }).success, false);
  assert.equal(GuideRestoreSchema.safeParse({ ...crossing, source: MATH_2B_SOURCE, kind: 'book' }).success, true);
  assert.equal(await recoverGuide(ws, source), false);
  assert.equal(await recoverGuide(ws, source, { ...second.failure, current: async () => false }), false);
  assert.equal(await recoverGuide(ws, source, { ...second.failure, kind: 'book' }), false);
  assert.equal(await recoverGuide(ws, source, first.failure), false);
  assert.equal(await blocked(2), false);
  await blockGuideRevision(base, 2, 'page');
  await maintainGuides(ws);
  assert.equal(await active(), first.dir, '隔离落盘后中断，离线启动完成切换');
  assert.equal(await isGuideBlocked(base, 2, 'book'), false);
  const third = await install(3);
  await writeFile(third.mp3, Buffer.alloc(third.bytes.length));
  await maintainGuides(ws, () => false);
  assert.equal(await active(), third.dir);
  await maintainGuides(ws, () => true, []);
  assert.equal(await active(), third.dir, '未上架的册不做日常巡检');
  await maintainGuides(ws, () => true, [source]);
  assert.equal(await active(), first.dir, '录音等长损坏');
  assert.equal(await blocked(3), true);
  const fourth = await install(4);
  await rm(fourth.question);
  const pending = checkGuideFiles(ws, source);
  assert.equal(checkGuideFiles(ws, source), pending);
  assert.equal(await pending, true, '丢了题稿');
  assert.equal(await active(), first.dir);
  const fifth = await install(5), sixth = await install(6);
  assert.equal(await recoverGuide(ws, source, { ...sixth.failure, withdrawn: [5, 6] }), true);
  assert.equal(await active(), first.dir, '跳过同时撤回的两代');
  assert.equal(await blocked(fifth.failure.revision), true);
  const seventh = await install(7);
  await rm(first.mp3);
  assert.equal(await recoverGuide(ws, source, seventh.failure), false, '上一代缺音频，保留指针');
  assert.equal(await active(), seventh.dir);
  await writeFile(first.mp3, first.bytes);
  await maintainGuides(ws);
  assert.equal(await active(), first.dir);
  const eighth = await install(8);
  const before = await readFile(eighth.meta, 'utf8');
  await writeFile(eighth.meta, before.replace('数学', '家长手校'));
  assert.equal(await recoverGuide(ws, source, eighth.failure), false);
  assert.equal(await blocked(8), true, '撤回版本须停用，手校页面仍留在原位');
  assert.equal(await active(), eighth.dir);
  await writeFile(eighth.meta, before);
  await writeFile(first.meta, '{}');
  assert.equal(await recoverGuide(ws, source, eighth.failure), false, '备份内容被改过');
  assert.equal(await active(), eighth.dir);
  console.log('中断后离线恢复、损坏录音与题稿、跨代撤回和手校保护通过');
} finally { await rm(root, { recursive: true, force: true }); }
