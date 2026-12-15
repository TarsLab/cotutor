/** 用一篇自造的小课文和两道课后题核对舞台、孩子配音与家长试听的编号。
 * 题目只有讲解，不能顶掉原有的课文朗读、击中区域和整课音频缓存。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookPick, bookPlaybackTexts, bookReadTexts, bookSheets, readClauseAt, readLessonText, readPartsOf, readTitleAt, zoneBlocks } from '../src/chalk/index.ts';
import { BOOK_INDEX_VERSION, type BookPage, type ZonePack, type ZonePage } from '../src/schema/index.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { startFakeTts } from './_fake-tts.ts';
import { makePdf } from './_text-pdf.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-lesson-guides-'));
process.env.HOME = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { previewTap } = await import('../src/app/http/book-preview.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { root } = await initWorkspace({ slug: 'lesson', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  await mkdir(ws.paths.textbooks, { recursive: true });
  const file = '语文二年级上册-课文.pdf', pdf = join(ws.paths.textbooks, file);
  await writeFile(pdf, makePdf([['BIRD'], ['QUESTIONS']]));
  const identity = await pdfIdentity(pdf);
  const index = (await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file))!;
  const row = (text: string, y: number) => ({
    text, x1: 20, y1: y, x2: 20 + text.length * 6, y2: y + 6, f: 'test', z: 6,
    chars: [...text].map((_, i) => ({ x1: 20 + i * 6, x2: 26 + i * 6 })),
  });
  const question = (n: number, y: number, hint: string, example: string) => ({
    id: '2-' + n, kind: 'problem' as const, label: '课后第 ' + n + ' 题',
    box: [100, y, 800, y + 50] as [number, number, number, number],
    teacher: { hint: '只给老师的提示' },
    explanation: { entry: [900, y + 25] as [number, number], methods: [
      { id: 'compare', name: '比一比', steps: [{ say: hint, hintSteps: 1, partSteps: 2 }, { say: example }] },
    ] },
  });
  const title = '小鸟来了', lesson = title + '@1';
  const unit: ZonePack['content'] = {
    source: { sha256: identity.sha256, bytes: identity.bytes, pages: 2 },
    layout: 'prose', toc: [], extractor: BOOK_INDEX_VERSION, revision: 1,
    lessons: [{ title, unit: null, no: '1', kind: 'lesson', pages: [1, 2], from: 1, to: 2 }],
    pages: [
      { page: 1, printed: 1, name: '1', kind: '正文', base: jsonDigest(index.pages[0]),
        lines: [row(title, 30), row('一只小鸟，飞进了院子。', 60)],
        zones: [
          { id: '1-1', kind: 'title', label: title, box: [100, 150, 500, 180] },
          { id: '1-2', kind: 'para', label: '第 1 段', box: [100, 300, 800, 330] },
        ] },
      { page: 2, printed: 2, name: '2', kind: '正文', base: jsonDigest(index.pages[1]),
        lines: [row('小鸟在哪里？', 60), row('小鸟是怎么来的？', 100)],
        zones: [
          { ...question(1, 300, '看一看，周围有什么？', '有院墙。'), say: '小鸟在哪里？' },
          question(2, 500, '小鸟的翅膀怎么动？', '拍一拍。'),
        ] },
    ],
  };
  await installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(unit), content: unit }));
  const get = (path: string, q: Record<string, string>) => route('GET', '/api/' + path + '?' + new URLSearchParams(q), ctx);
  const book = { b: file, tutor: 'chinese-tutor', e: lesson, p: '1-2' };
  const material = await get('kid/textbook/lines', { ...book, summary: '1' });
  assert.equal(material.status, 200);
  const { pages, zones, generation, revision } = material.json as { pages: BookPage[]; zones: ZonePage[]; generation: string; revision: string };
  assert.doesNotMatch(JSON.stringify(zones), /只给老师|teacher|prep/);
  const blocks = zoneBlocks(pages, zones), sheets = bookSheets(pages);
  const original = bookReadTexts(pages, blocks.map(({ guide: _guide, ...b }) => b));
  assert.deepEqual(original.map(t => t.sents), [[title], ['一只小鸟，', '飞进了院子。']]);
  assert.deepEqual(bookReadTexts(pages, blocks), original);
  const playback = bookPlaybackTexts(pages, blocks);
  assert.deepEqual(playback.slice(0, original.length), original);
  const parts = readPartsOf(pages, sheets, playback);
  assert.deepEqual(parts.map(p => p.sents.length), [1, 2, 0, 0]);
  assert.deepEqual(parts.slice(2).map(p => p.info.guide?.id), ['2-1', '2-2']);
  assert.equal(parts[3].info.guide?.methods[0].clips?.[0].hint, 1);
  assert.equal(readTitleAt(parts, 110, 165), 0);
  assert.deepEqual(readClauseAt(parts, 110, 315), { k: 1, s: 0 });
  assert.equal(readClauseAt(parts, 110, sheets[1].top + 515), null);
  assert.equal(bookPick(pages, sheets, 110, sheets[1].top + 515)?.c, '小');
  const hear = previewTap(pages[1], zones[1], 110, 315, 'prose', true);
  assert.equal(hear.kind, 'say');
  assert.equal(hear.reading?.text, '小鸟在哪里？');
  assert.match(hear.detail, /按住「小」/);
  assert.deepEqual('guide' in hear && hear.guide, { zone: '2-1', method: 'compare', step: 1 });
  const q = previewTap(pages[1], zones[1], 110, 515, 'prose', true);
  assert.equal(q.kind, 'none');
  assert.deepEqual('guide' in q && q.guide, { zone: '2-2', method: 'compare', step: 1 });
  const read = (extra: Record<string, string>) => get('kid/textbook/read', { ...book, ...extra });
  const full = await read({});
  assert.equal(full.status, 200);
  assert.equal(fake.requests[0].text, readLessonText(original));
  assert.deepEqual((full.json as { times: number[][] }).times.map(t => t.length), [1, 2]);
  const guide = { generation, revision, unit: '3', guide: '2-2', method: 'compare', from: '0', clip: 'hint' };
  for (const change of [{ unit: '0' }, { unit: '2' }, { guide: '2-1' }, { method: '不存在' }])
    assert.equal((await read({ ...guide, ...change })).status, 404);
  assert.equal((await read({ ...guide, revision: '旧版' })).status, 409);
  assert.equal((await read(guide)).status, 200);
  assert.equal(fake.requests[1].text, '小鸟的翅膀怎么动？');
  const child = await read({ ...guide, clip: 'part' });
  assert.equal(child.status, 200);
  assert.equal(fake.requests[2].text, '小鸟的翅膀怎么动？拍一拍。');
  const parent = await get('parent/books/guide-read', { file, lesson, zone: '2-2', method: guide.method, tutor: book.tutor });
  assert.equal(parent.status, 200);
  assert.equal((parent.json as { audio: string }).audio, (child.json as { audio: string }).audio);
  assert.deepEqual((await read({})).json, full.json);
  assert.equal(fake.requests.length, 3, '家长试听复用整段讲解，课文仍复用整篇配音');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
