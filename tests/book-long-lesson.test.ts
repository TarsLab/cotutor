/** 旧课只铺过 13 页。用合成的 18 页数学单元核对续课、原页笔迹和旧录像的文字层。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { bookPageOf } from '../src/board/lesson-fit.ts';
import { BOOK_INDEX_VERSION, LessonSchema, type ZonePack } from '../src/schema/index.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { lessonFile, readLesson, updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { makePdf } from './_text-pdf.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-long-lesson-'));
process.env.HOME = home;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { root } = await initWorkspace({ slug: 'lesson', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  const file = '数学二年级上册.pdf', pdf = join(ws.paths.textbooks, file), cache = join(root, '.cotutor', 'textbooks');
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(pdf, makePdf(Array.from({ length: 18 }, (_, i) => [String(i + 1)])));
  const { sha256, bytes } = await pdfIdentity(pdf);
  const base = (await bookIndex(ws.paths.textbooks, cache, file))!;
  const content: ZonePack['content'] = {
    source: { sha256, bytes, pages: 18 }, layout: 'math', toc: [], extractor: BOOK_INDEX_VERSION, revision: 1,
    lessons: [{ title: '乘除法', kind: 'lesson', unit: null, no: null, from: 1, to: 18, pages: [1, 18] }],
    pages: base.pages.map(p => ({ page: p.n, printed: p.n, name: String(p.n), kind: '正文', base: jsonDigest(p),
      zones: [{ id: p.n + '-1', kind: 'problem', label: '第 1 题', box: [40, 100, 600, 300] }] })),
  };
  await installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(content), content }));
  const index = (await bookIndex(ws.paths.textbooks, cache, file, 'installed'))!;
  const entry = '乘除法@1', full = bookPageOf({ file, index }, entry)!;
  const old = { ...full, pages: full.pages.slice(0, 13), notebook: { source: sha256, tops: full.notebook!.tops.slice(0, 13) } };
  const lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: old } });
  const page = lessonPage(lesson)!;
  assert.ok(page.kind === 'book' && page.notebook);
  page.kid.ink = [[[10, 20], [11, 30]]];
  page.kid.noted = true;
  page.kid.cells = { '1.答案': [[[20, 20]]] };
  page.kid.guidanceDone = { '1-1': 'example' };
  lesson.view = [0, 500, 1000, 1250];
  const args = [ws, 'math-tutor', '2026-01-01', '1200-1'] as const;
  const path = lessonFile(...args);
  await mkdir(dirname(path), { recursive: true });
  const saved = JSON.stringify(lesson);
  await writeFile(path, saved);
  await updateSheet(root, sha256, 17, sheet => {
    sheet.ink = [[[30, 40]]];
    sheet.cells = { '17.答案': [[[60, 60]]] };
    return true;
  });
  const restored = await readLesson(...args);
  const now = lessonPage(restored)!;
  assert.ok(now.kind === 'book');
  assert.deepEqual(now.pages, full.pages);
  assert.deepEqual(now.notebook, full.notebook);
  assert.deepEqual(restored.view, lesson.view);
  assert.deepEqual(now.kid.guidanceDone, page.kid.guidanceDone);
  assert.deepEqual(now.kid.ink, [...page.kid.ink, [[30, full.notebook!.tops[16] + 40]]]);
  assert.deepEqual(now.kid.cells, { ...page.kid.cells, '17.答案': [[[60, 60]]] });
  await updateLesson(...args, l => l);
  assert.equal(await readFile(path, 'utf8'), saved, '续课本身不改旧文件');
  await updateLesson(...args, l => lessonStep(l, { t: 'view', box: [0, 700, 1000, 1450] }));
  assert.deepEqual(lessonPage(await readLesson(...args))?.kid.ink, now.kid.ink, '继续学习只补入一次');
  const lines = (p: string) => route('GET', '/api/kid/textbook/lines?' + new URLSearchParams({ b: file, e: entry, p }), ctx);
  for (const n of [13, 18]) {
    const r = await lines('1-' + n);
    assert.equal(r.status, 200);
    assert.equal((r.json as { pages: unknown[] }).pages.length, n);
  }
  for (const bad of ['1-12', '1-14', '2-14']) assert.equal((await lines(bad)).status, 404);
  for (const change of [{ entry: '另一课@1' }, { pages: old.pages.map(n => n + 1) },
    { notebook: { ...old.notebook, source: '0'.repeat(64) } }]) {
    const other: string = JSON.stringify({ ...lesson, pages: [{ ...page, ...change }] });
    await writeFile(path, other);
    assert.deepEqual(await readLesson(...args), LessonSchema.parse(JSON.parse(other)));
  }
} finally {
  await rm(home, { recursive: true, force: true });
}
