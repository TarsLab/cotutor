/** 第 76 页试点只允许已知原件、单页和固定五题。用出厂题稿与假音频，避免测试读到家庭文件或联网。 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideAudioSample } from './_guide-audio.ts';
import { GuideReleaseSchema, ZonePackContentSchema, type Workspace } from '../src/schema/index.ts';
import { downloadPage76Trial, requestPage76Trial } from '../src/app/textbook-download.ts';
import { installPage76Trial, installZonePack } from '../src/memory/textbook-install.ts';
import { splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';

const { pack: original, objects } = guideAudioSample();
const content = ZonePackContentSchema.parse({ ...original.content, revision: 58, toc: [],
  lessons: [{ title: '第76页三图', from: 76, to: 76, pages: [81, 81], unit: null, no: null, kind: 'lesson' }],
  pages: original.content.pages.filter(p => p.printed === 76) });
const pack = { v: 4 as const, content, sha256: jsonDigest(content) };
const descriptor = (data: Buffer) => ({ sha256: hash(data), bytes: data.length, url: 'https://example.invalid/' + hash(data) });
const { questions, baseSha256 } = splitGuideUnit(pack);
const release = GuideReleaseSchema.parse({
  v: 1, title: '数学二上第76页试点', commit: 'b'.repeat(40), source: content.source.sha256,
  minCotutor: '0.6.7', extractor: content.extractor, revision: content.revision,
  units: [{ id: 'math-2a-p76', title: '第76页三图', ...descriptor(Buffer.from(JSON.stringify(pack))),
    parts: { v: 1, revision: content.revision, baseSha256,
      questions: questions.map(({ page, zone, data }) => ({ page, zone, ...descriptor(data) })) } }],
  audio: [...objects.values()].map(descriptor),
});
const root = await mkdtemp(join(tmpdir(), 'page76-family-'));
const ws = { root, paths: { textbooks: join(root, '教材') } } as Workspace;
const receive = async (): Promise<Buffer> => assert.fail('不应下载录音');
const live = globalThis.fetch;
try {
  globalThis.fetch = async () => assert.fail('试点清单不合规时不能取文件');
  await assert.rejects(requestPage76Trial(ws, '无原件.pdf'), /试点使用的人教数学二上原件/);
  const unit = release.units[0];
  const wrongPage = structuredClone(unit);
  wrongPage.parts!.questions[0].page++;
  for (const bad of [{ source: '0'.repeat(64) }, { minCotutor: '0.6.6' }, { units: [wrongPage] }, { audio: undefined },
    { units: [{ ...unit, id: 'other' }] }, { units: [unit, { ...unit, id: 'more' }] }])
    await assert.rejects(downloadPage76Trial(ws, { ...release, ...bad }), /试点清单/);
  await assert.rejects(installZonePack(ws, JSON.stringify(pack), undefined, release, receive), /完整的 100 页/);
  await assert.rejects(installPage76Trial(ws, pack, release, receive), /没有与分块包 SHA-256 相符/);
  const sheet = content.pages[0];
  for (const bad of [{ ...content, pages: [sheet, sheet] }, { ...content, pages: [{ ...sheet, printed: 77 }] },
    { ...content, revision: 59 }, { ...content, lessons: original.content.lessons }]) {
    await assert.rejects(installPage76Trial(ws, { ...pack, content: bad, sha256: jsonDigest(bad) }, release, receive), /试点讲稿/);
  }
  console.log('第 76 页试点与整册安装相互隔离');
} finally {
  globalThis.fetch = live;
  await rm(root, { recursive: true, force: true });
}
