/** 「学到这儿」的线索从哪来:题得了勋章、语文作业照片、按课听写、孩子亲口说学过，各走一遍真的接口；老师看到的那一句也在这里核。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jpeg from 'jpeg-js';
import { check, done } from './_check.ts';
import { bookIndexOf } from './_book.ts';
import { dictationBook } from './_dictation-book.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { learnedView, type ZonePage } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-clues-'));
process.env.HOME = home;
const fake = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = fake.baseURL;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readRunFile } = await import('../src/runtime/journal/store.ts');
const { bookIndex } = await import('../src/memory/textbook-pdf.ts');
const { vaultZonesDir } = await import('../src/memory/textbook-disk.ts');
const { writeZonePages } = await import('../src/memory/textbook-zones.ts');
const { readLearned, setLearned } = await import('../src/memory/learned.ts');
const { learnedLine, noteHomework, noteMedal, saidPlace } = await import('../src/runtime/learned.ts');
const tutor = 'chinese-tutor', now = new Date(2026, 11, 7, 14), date = '2026-12-07';
const current = '语文二年级上册-统编版.pdf', old = '语文二年级下册-另一版.pdf', earlier = '语文一年级下册-统编版.pdf';
try {
  const { root } = await initWorkspace({ slug: 'clues', grade: 2, now, dir: join(home, 'ws') });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(await readFile(config, 'utf8'));
  cfg.runtimes = FAKE_RUNTIMES;
  delete cfg.tutors[tutor].runtime;
  cfg.tutors[tutor].book = current;
  await writeFile(config, JSON.stringify(cfg));
  const ws = loadWorkspace(root), dir = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  await mkdir(dir, { recursive: true });
  await mkdir(cache, { recursive: true });
  for (const file of [current, old, earlier]) {
    const pdf = '%PDF-测试-' + file, sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16), ix = bookIndexOf();
    ix.lessons.push(...dictationBook.lessons.slice(-2));
    ix.pages.push(...dictationBook.pages);
    await writeFile(join(dir, file), pdf);
    await writeFile(join(cache, sha + '.json'), JSON.stringify({ ...ix, sha, file, title: file.replace('.pdf', '') }));
  }
  const index = (await bookIndex(dir, cache, current))!, source = index.sha256!;
  const pages: ZonePage[] = [
    { page: 2, name: '1', kind: '正文', zones: [{ id: '1-1', kind: 'para', label: '第 1 段', box: [90, 200, 900, 500] }, { id: '1-2', kind: 'problem', label: '课后第 1 题', box: [90, 700, 900, 950] }] },
    { page: 3, name: '2', kind: '正文', zones: [{ id: '2-1', kind: 'problem', label: '课后第 1 题', box: [90, 50, 900, 150], cont: '1-2' }, { id: '2-2', kind: 'problem', label: '课后第 2 题', box: [90, 200, 900, 400],
      children: [{ id: '2-2.1', kind: 'group', label: '第一行', box: [90, 300, 900, 400] }] }] },
  ];
  await writeZonePages(vaultZonesDir(dir, index.sha), index, pages, 'workbench');
  const line = async () => { const v = learnedView(index, await readLearned(root, source)); return v && [v.title, v.what, v.by, v.on].join(' '); };

  assert.equal(await learnedLine(ws, current, current, index), '《语文二年级上册-统编版》还没有线，学到哪还不知道。');
  await noteMedal(ws, index, 2, '1-1', now); // 自然段不是题
  await noteMedal(ws, index, 2, '没有', now);
  assert.equal(await line(), null);
  await noteMedal(ws, index, 2, '1-2', now);
  assert.equal(await line(), '小鱼吹泡泡 课后第 1 题 medal ' + date);
  assert.deepEqual((await readLearned(root, source)).line!.place, { page: 3, y: 170, label: '课后第 1 题' });
  await noteMedal(ws, index, 3, '2-2.1', now); // 得勋章的是题里的一块，线仍画在整道题下面
  assert.deepEqual((await readLearned(root, source)).line!.place, { page: 3, y: 420, label: '课后第 2 题' });
  assert.equal(await learnedLine(ws, current, current, index), '《语文二年级上册-统编版》学到〈小鱼吹泡泡〉第2页课后第 2 题（看12月7日的勋章）。');
  assert.equal(await learnedLine(ws, current, earlier, undefined), '《语文一年级下册-统编版》是以前的册，整册学过。');
  assert.match(await learnedLine(ws, current, old, undefined), /还没有线/);
  check('勋章认到题，跨页的题停在末一截，题里的小块算整道题，自然段不算', true);

  assert.deepEqual(await saidPlace(ws, index, '《小鱼吹泡泡》'), { page: 3, y: 1000, entry: '小鱼吹泡泡@2' });
  assert.deepEqual(await saidPlace(ws, index, '《小鱼吹泡泡》课后第2题'), { page: 3, y: 420, label: '课后第 2 题' });
  assert.deepEqual(await saidPlace(ws, index, '春晓'), { page: 5, y: 1000, entry: '春晓@5' });
  for (const bad of ['《小鱼吹泡泡》第9题', '《写字表》', '《没有这课》']) assert.equal(await saidPlace(ws, index, bad), null);

  // 听写:没写几个字就交，不算；写了一半以上才算
  const api = (method: string, path: string, body?: unknown) => route(method, '/api/dictation' + path, ctx, body);
  const row = JSON.stringify({ text: '两', kind: 'char', box: [100, 100, 200, 200] });
  const photoLines = [row, ...['两条小鱼', '哪一只更宽', '他们在水里吹起了圆圆的泡泡'].map((full, i) => JSON.stringify({ full, box: [100, 200 + i * 80, 900, 260 + i * 80] }))].join('\n');
  const ctx = createContext(ws, { now: () => now, look: async o => { o.onDelta?.(photoLines + '\n'); return { ok: true, text: photoLines, ms: 1 }; } });
  const dictate = async (write: number) => {
    const s = (await api('POST', '', { tutor, book: { file: current, table: 'zi', key: '阅读1' } })).json as { id: string; words: unknown[] };
    for (let i = 0; i < write; i++) assert.equal((await api('PUT', `/${s.id}/first/${i}`, { chars: [{ strokes: [[[10, 10, 5], [90, 90, 20]]] }] })).status, 200);
    assert.equal((await api('POST', `/${s.id}/check`)).status, 200);
  };
  await dictate(1);
  assert.equal(await line(), '小鱼吹泡泡 课后第 2 题 medal ' + date);
  await dictate(2);
  assert.equal(await line(), '小鱼吹泡泡 整课 dictation ' + date);
  check('按课听写认到课，写了一半以上才算', true);

  // 作业照片:认完字和写字表对。拉回以前拍的那张不再算
  await setLearned(root, source, { page: 2, y: 100 }, date, new Date(2026, 11, 7, 13, 59, 30));
  const photo = 'captures/' + date + '/1400-1.jpg', before = 'captures/' + date + '/1358-1.jpg';
  await mkdir(join(root, 'captures', date), { recursive: true });
  const image = jpeg.encode({ data: Buffer.alloc(320 * 280 * 4, 255), width: 320, height: 280 }).data;
  for (const f of [photo, before]) await writeFile(join(root, f), image);
  const send = async (text: string, photos: string[] = [], activity = '检查作业') => {
    const run = await ctx.runner.send(tutor, { newThread: true, from: 'kid', text, activity: { name: activity, params: {} }, photos });
    const message = (await run.done).messages.find(m => m.job === run.job)!;
    await ctx.runner.flush();
    return { message, prompt: (await readRunFile(ws, tutor, date, run.job))!.prompt };
  };
  await send('看看这张', [before]);
  assert.equal(await line(), '小鱼吹泡泡  hand ' + date);
  await send('看看这张', [photo], '看图说话');
  await noteHomework(ws, 'math-tutor', photo, now);
  assert.equal(await line(), '小鱼吹泡泡  hand ' + date);
  await rm(join(root, photo + '.words.json'));
  await send('看看这张', [photo]);
  assert.equal(await line(), '小鱼吹泡泡 整课 homework ' + date);
  check('语文作业照片认到课，手动改过以前拍的、别的册子和别的老师的照片都不算', true);

  // 孩子说学过，老师在讲稿后面回报。孩子端看不到这一段，课本里没有的给家长提醒
  const { message, prompt } = await send('语文园地一，这课学过了');
  assert.match(prompt, /learned: .*学到〈小鱼吹泡泡〉第2页，整课学完（看12月7日的作业）/);
  assert.ok(!JSON.stringify(message.section ?? '').includes('没有这课'));
  assert.ok(message.warnings?.some(w => w.includes('《没有这课》') && w.includes('课本里没找到')));
  const state = await readLearned(root, source);
  assert.equal(state.waiting?.by, 'said'); // 隔了一课，等另一天再有一条
  assert.equal(state.waiting?.place.entry, '语文园地一@6');
  check('孩子亲口说的照老师回报的课走，跳得远照样等第二条', true);
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
done();
