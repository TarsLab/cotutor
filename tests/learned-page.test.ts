/** 「学到这儿」的方砖和改线的那一页:首页给哪几位老师出方砖、打开时给什么、怎么改、哪些改不了。页面上的点和拖由 scripts/probe-learned.mjs 验。 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { bookIndexOf } from './_book.ts';
import type { ZonePage } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-learned-page-'));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { kidHomeView } = await import('../src/runtime/home/store.ts');
const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
const { bookIndex } = await import('../src/memory/textbook-pdf.ts');
const { vaultZonesDir } = await import('../src/memory/textbook-disk.ts');
const { writeZonePages } = await import('../src/memory/textbook-zones.ts');
const { readLearned } = await import('../src/memory/learned.ts');
const { noteMedal } = await import('../src/runtime/learned.ts');
const now = new Date(2026, 11, 7, 14), tutor = 'chinese-tutor';
try {
  const { root } = await initWorkspace({ slug: 'page', grade: 2, now, dir: join(home, 'ws') });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(await readFile(config, 'utf8'));
  const books = { [tutor]: '语文二年级上册-统编版.pdf', 'english-tutor': "英语-Kid's Box 2.pdf" };
  for (const [name, book] of Object.entries(books)) cfg.tutors[name].book = book.replace(/\.pdf$/, '');
  await writeFile(config, JSON.stringify(cfg));
  let ws = loadWorkspace(root);
  const dir = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  await mkdir(dir, { recursive: true });
  await mkdir(cache, { recursive: true });
  for (const file of Object.values(books)) {
    const pdf = '%PDF-测试-' + file, sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16), ix = bookIndexOf();
    // 按级别学的英语书只认得出头两页的页码
    if (file.startsWith('英语')) ix.pages.forEach((p, i) => { if (i > 2) p.printed = null; });
    await writeFile(join(dir, file), pdf);
    await writeFile(join(cache, sha + '.json'), JSON.stringify({ ...ix, layout: file.startsWith('英语') ? 'english' : ix.layout, sha, file, title: file.replace('.pdf', '') }));
  }
  const index = (await bookIndex(dir, cache, books[tutor]))!, source = index.sha256!;
  const pages: ZonePage[] = [{ page: 2, name: '1', kind: '正文', zones: [
    { id: '1-1', kind: 'para', label: '第 1 段', box: [90, 200, 900, 500] }, { id: '1-2', kind: 'problem', label: '课后第 1 题', box: [90, 700, 900, 800] }] }];
  await writeZonePages(vaultZonesDir(dir, index.sha), index, pages, 'workbench');
  let ctx = createContext(ws, { now: () => now });
  const tile = async (name = tutor) => (await kidHomeView(ws, now)).find(p => p.tutor === name)!.learned;
  const api = (method: string, body?: unknown, name = tutor) => route(method, '/api/kid/learned?tutor=' + name, ctx, body);
  const view = async () => (await api('GET')).json as { source: string; open: number; line: { why: string } | null; pages: { n: number; h: number; full: number; printed: number | null }[]; courses: { title: string; page: number }[]; toc: { title: string; on: number; page: number }[]; spots: { page: number; zone: string; y: number }[] };

  assert.deepEqual(await tile(), { line: null });
  assert.equal(await tile('english-tutor'), undefined);
  assert.equal(await tile('math-tutor'), undefined);
  assert.equal((await api('GET', undefined, 'english-tutor')).status, 404);
  assert.equal((await api('GET', undefined, '没有这位')).status, 404);
  check('认得出目录和页码的课本才有方砖，还没有线也出', true);

  let v = await view();
  assert.equal(v.source, source);
  assert.equal(v.open, index.lessons.find(l => l.toc)?.toc!.n ?? index.lessons[0].pages[0]); // 一次都没翻过
  assert.equal(v.line, null);
  assert.deepEqual(v.courses.map(c => c.title), ['小鱼吹泡泡', '古诗两首', '语文园地一']);
  assert.deepEqual(v.spots.filter(s => s.page < 6).map(s => [s.page, s.zone]), [[2, '1-2']]);
  assert.ok(v.pages.every(p => p.h <= p.full) && v.pages[0].printed === null);
  await rememberBook(ws, index.file, '古诗两首', now, undefined, '古诗两首@4', source);
  assert.equal((await view()).open, 4);
  check('没有线时停在最近翻到的地方，一次都没翻过停在目录', true);

  await noteMedal(ws, index, 2, '1-2', now);
  assert.deepEqual(await tile(), { line: { title: '小鱼吹泡泡', what: '课后第 1 题', printed: 1, why: '看12月7日的勋章' } });
  const put = async (body: object) => api('PUT', { source, ...body });
  assert.equal((await put({ page: 3 })).status, 200);
  assert.deepEqual(await tile(), { line: { title: '小鱼吹泡泡', what: '整课', printed: 2, why: '12月7日手动改的' } });
  assert.equal((await put({ page: 6 })).status, 200);
  assert.equal((await tile())!.line!.what, null); // 园地的头一页，不是课的最后
  assert.equal((await put({ page: 2, zone: '1-2' })).status, 200); // 手动能往前
  assert.deepEqual((await readLearned(root, source)).line!.place, { page: 2, y: 820, label: '课后第 1 题' });
  check('手动能往前往后，认不出题的页画在页底，正好是课末就算整课', true);

  const kept = await readLearned(root, source);
  for (const [body, status] of [[{ page: 1 }, 400], [{ page: 99 }, 400], [{ page: 2, zone: '1-1' }, 400], [{ page: 2, zone: '没有' }, 400], [{ page: 2, y: 5 }, 400], [{ source: 'a'.repeat(64), page: 2 }, 409]] as const)
    assert.equal((await put(body)).status, status, JSON.stringify(body));
  assert.equal((await api('POST', {})).status, 405);
  assert.deepEqual(await readLearned(root, source), kept);
  const inBook = async () => (await route('GET', '/api/kid/learned?line=1&tutor=' + tutor, ctx)).json as { file: string; line: { page: number; y: number } | null };
  const drawn = await inBook();
  assert.deepEqual([drawn.file, drawn.line?.page, drawn.line?.y], [index.file, 2, 820]);
  check('封面、自然段、旧的一册都改不了', true);

  // 家长能关掉方砖，线和线索照旧
  const rows = async () => ((await route('GET', '/api/parent/home', ctx)).json as { tutors: { name: string; tiles: { id: string; on: boolean }[] }[] }).tutors;
  assert.deepEqual((await rows()).filter(t => t.tiles.some(x => x.id === 'learned')).map(t => t.name), [tutor]);
  assert.equal((await route('PATCH', '/api/parent/settings', ctx, { tutors: { [tutor]: { tiles: { learned: false } } } })).status, 200);
  ws = loadWorkspace(root); ctx = createContext(ws, { now: () => now });
  assert.equal(await tile(), undefined);
  assert.equal((await rows()).find(t => t.name === tutor)!.tiles.find(x => x.id === 'learned')!.on, false);
  assert.deepEqual(await inBook(), { file: index.file, line: null }); // 课本里也不画
  assert.deepEqual(await readLearned(root, source), kept);
  check('家长能像别的方砖一样关掉', true);
} finally { await rm(home, { recursive: true, force: true }); }
done();
