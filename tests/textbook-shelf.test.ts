/** 多学期课本从家长开关一直走到记账。几本造的课本共用课名和听写行号，用来查串册。 */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startFakeTeacher, FAKE_RUNTIMES } from './_fake-teacher.ts';
import { bookIndexOf } from './_book.ts';
import { dictationBook } from './_dictation-book.ts';
import { bookSeason, bookTitle, selectBooks } from '../src/memory/textbook-shelf.ts';
import { applyMemoryOps, bookMemory } from '../src/memory/vault-notes.ts';
import { extractObservations } from '../src/memory/diary.ts';
import { lookup } from '../src/memory/retrieval.ts';
import { kidHomeView } from '../src/runtime/home/store.ts';
import { lessonPage } from '../src/board/lesson.ts';
import { readLesson, updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { packDryRun } from '../src/runtime/runner.ts';
import { setLearned } from '../src/memory/learned.ts';
import { schoolView, type SchoolProgress } from '../src/schema/school-progress.ts';

const home = mkdtempSync(join(tmpdir(), 'cotutor-shelf-'));
process.env.HOME = home;
const fake = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = fake.baseURL;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readIndex, writeIndex, readRunFile } = await import('../src/runtime/journal/store.ts');
const { startReplay, evalWorkspace } = await import('../src/app/replay.ts');
const tutor = 'chinese-tutor', now = new Date(2026, 11, 7, 14), date = '2026-12-07';
const old = '语文一年级下册-统编版.pdf', early = '语文一年级上册-统编版.pdf';
const current = '语文二年级上册-统编版.pdf', next = '语文二年级下册-统编版.pdf', alt = '语文一年级下册-另一版.pdf';
const profile = { school_start: '2025-09' };
const season = bookSeason(now, profile);
assert.equal(season.term, '二年级上');
for (const [month, term] of [[1,'一年级上'],[2,'一年级下'],[7,'一年级下'],[8,'二年级上'],[9,'二年级上']] as const)
  assert.equal(bookSeason(new Date(2026, month - 1, 1), profile).term, term);
assert.equal(bookSeason(now, { ...profile, semester: '三年级下' }).term, '三年级下');
assert.equal(selectBooks([early, current], now, season, {}).active, current);
assert.equal(selectBooks([early, old], now, season, {}).active, null);
assert.equal(selectBooks([old], now, season, {}).active, old);
assert.equal(selectBooks([early, current], now, bookSeason(now), {}).active, null);
const math = ['数学三年级上册-人教版.pdf', '数学三年级上册-苏教版.pdf'];
assert.equal(selectBooks(math, now, bookSeason(now, { semester: '三年级上' }), { book: '数学一年级上册-苏教版', bookTerm: '二年级下' }).active, math[1]);

const series = "英语-Kid's Box 2.pdf", earlierLevel = "英语-Kid's Box 1.pdf", school = '英语二年级上册-试用版.pdf';
assert.equal(selectBooks([series, earlierLevel], now, season, {}).active, null);
assert.equal(selectBooks([series, school], now, season, {}).active, school);
const chosen = selectBooks([series, school], now, season, { book: bookTitle(series), bookTerm: '一年级下' });
assert.ok(chosen.chosen);
assert.equal(chosen.active, series);
assert.deepEqual(chosen.books, [school]);
assert.deepEqual(chosen.series, [series]);

const { root } = await initWorkspace({ slug: 'shelf', grade: 2, now, dir: join(home, 'ws') });
const config = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(config, 'utf8'));
cfg.runtimes = FAKE_RUNTIMES;
delete cfg.tutors[tutor].runtime;
writeFileSync(config, JSON.stringify(cfg));
const ctx = createContext(loadWorkspace(root), { now: () => now });
const cache = join(root, '.cotutor', 'textbooks'), dir = ctx.ws.paths.textbooks;
const put = (part: string, file = '', on = '1', who = tutor) =>
  route('PUT', '/api/parent/books/' + part + '?' + new URLSearchParams({ tutor: who, file, on }), ctx);
const homeBooks = async () => {
  const page = (await kidHomeView(ctx.ws, now)).find(p => p.tutor === tutor)!;
  return [...page.tiles, ...page.buttons].flatMap(e => 'cover' in e && e.cover?.kind === 'book' ? [{ id:e.id, label:e.label, file:e.cover.book, live:e.live }] : []);
};
const door = (id: string, book: string) => route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via: { button:id, book } });
const enter = async (file: string) => {
  const row = (await homeBooks()).find(b => b.file === file)!;
  const r = await door(row.id, file);
  assert.equal(r.status, 200);
  return r.json as { thread:string; resumed?:boolean };
};
const say = async (thread: string, text = '小鱼吹泡泡怎么读') => {
  const run = await ctx.runner.send(tutor, { from: 'kid', thread, text });
  await run.done;
  return (await readRunFile(ctx.ws, tutor, date, run.job))!.prompt;
};
const tables = async (file?: string) => (await route('GET', '/api/dictation/book?' + new URLSearchParams({ tutor, ...(file ? { file } : {}) }), ctx)).json as
  { file?:string; choices: {file:string}[]; resume?:string; book:string | null };
const start = (file: string) => route('POST', '/api/dictation', ctx, { tutor, book:{ file, table:'ci', key:'阅读1' } });
try {
  mkdirSync(dir, { recursive:true });
  mkdirSync(cache, { recursive:true });
  {
    // 英语的 PDF、拍照册和口语课各有入口。沿用模拟索引，只验书架选择与进门绑定。
    const en = 'english-tutor', pdfTile = 'englishTextbook';
    const englishHome = async (when = now) => (await kidHomeView(ctx.ws, when)).find(p => p.tutor === en)!;
    const enDoor = (file: string) => route('POST', '/api/kid/enter?tutor=' + en, ctx, { via: { button:pdfTile, book:file } });
    const enabled = (on: boolean) => route('PATCH', '/api/parent/settings', ctx, { tutors:{ [en]:{ tiles:{ [pdfTile]:on } } } });
    assert.equal((await enDoor(series)).status, 400);
    for (const file of [series, school]) {
      const pdf = '%PDF-Test-' + file;
      const sha = createHash('sha1').update(pdf).digest('hex').slice(0,16);
      writeFileSync(join(dir, file), pdf);
      writeFileSync(join(cache, sha + '.json'), JSON.stringify({ ...bookIndexOf(), layout:'english', sha, file, title:bookTitle(file) }));
    }
    const englishBook = async (when = now) => (await englishHome(when)).tiles.find(t => t.id === pdfTile)?.cover;
    const active = await englishBook();
    assert.ok(active?.kind === 'book' && active.book === school);
    assert.equal((await put('shelf', series, '1', en)).status, 200);
    assert.ok((await englishHome()).buttons.some(b => b.label === "Kid's Box 2" && b.base === 'textbook'));
    assert.equal((await put('use', series, '1', en)).status, 200);
    assert.equal(ctx.ws.config.tutors[en].bookTerm, undefined);
    const newTerm = await englishBook(new Date(2027, 2, 20));
    assert.ok(newTerm?.kind === 'book' && newTerm.book === series && newTerm.sub === "Kid's Box 2");
    assert.equal((await enDoor(school)).status, 400);
    const opened = await enDoor(series);
    assert.equal(opened.status, 200);
    const enThread = (opened.json as { thread: string }).thread;
    const englishPage = lessonPage(await readLesson(ctx.ws, en, date, enThread));
    assert.ok(englishPage?.kind === 'book' && englishPage.src === series && englishPage.layout === 'english');
    const message = (await readIndex(ctx.ws, en, date)).messages.find(m => m.thread === enThread);
    assert.ok(message?.activity?.name === '英语课本' && message.base === 'textbook' && message.book === series);
    assert.equal((await enabled(false)).status, 200);
    assert.equal((await englishBook()), undefined);
    assert.equal((await enDoor(series)).status, 400);
    for (const id of ['textbook', 'talk']) {
      const cover = (await englishHome()).tiles.find(t => t.id === id)?.cover;
      assert.ok(cover?.kind === 'homework' && cover.title === '英语书');
    }
    assert.equal((await enabled(true)).status, 200);
    assert.equal((await put('auto', '', '1', en)).status, 200);
    const restored = await englishBook();
    assert.ok(restored?.kind === 'book' && restored.book === school);
  }

  for (const file of [next, current, early, old, alt]) {
    const pdf = '%PDF-测试-' + file;
    const sha = createHash('sha1').update(pdf).digest('hex').slice(0,16);
    const ix = bookIndexOf();
    ix.lessons.push(...dictationBook.lessons.slice(-2));
    ix.pages.push(...dictationBook.pages);
    writeFileSync(join(dir, file), pdf);
    writeFileSync(join(cache, sha + '.json'), JSON.stringify({ ...ix, sha, file, title:bookTitle(file) }));
    writeFileSync(join(dir, bookTitle(file) + '.md'), '---\ncotutor: textbook\nsubject: 语文\nsemester: ' + file.slice(2,6) + '\n---\n## 小鱼吹泡泡\n### 口径\n讲法来自' + bookTitle(file) + '\n');
  }
  assert.deepEqual((await homeBooks()).map(b => b.file), [current]);
  assert.equal((await put('use', old, '1', 'math-tutor')).status, 400);
  assert.equal((await put('shelf', '../' + old)).status, 400);
  assert.equal((await put('shelf', current)).status, 400);
  const switched = await Promise.all([next, old, early].map(file => put('shelf', file)));
  assert.deepEqual(switched.map(r => r.status), [200, 200, 200]);
  const rows = await homeBooks();
  assert.deepEqual(rows.map(r => r.file), [current, early, old, next]);
  assert.equal(rows[2].label, '一年级下册');
  assert.equal((await door(rows[2].id, next)).status, 400);
  assert.equal((await put('shelf', alt)).status, 200);
  assert.equal((await homeBooks()).find(r => r.file === old)?.label, '一年级下册 · 统编版');
  assert.equal((await put('shelf', alt, '0')).status, 200);
  assert.equal((await tables()).file, current);
  assert.deepEqual((await tables()).choices.map(c => c.file), [current, early, old, next]);
  assert.equal((await tables(alt)).book, null);
  assert.equal((await start(alt)).status, 404);
  const dict = await start(old);
  assert.equal(dict.status, 201);
  const id = (dict.json as {id:string}).id;
  assert.equal((await tables(old)).resume, id);
  assert.equal((await tables(current)).resume, undefined);
  assert.ok(!JSON.stringify(dict.json).includes('妈妈'));
  const a = await enter(old);
  const q = new URLSearchParams({ tutor, date, thread:a.thread });
  const base = async () => (await route('GET', '/api/kid/textbook/base?' + q, ctx)).json as { toc: {page: { src:string }} };
  assert.equal((await base()).toc.page.src, old);
  const progressUrl = '/api/kid/textbook/progress?' + q;
  const getProgress = async (url = progressUrl) => (await route('GET', url, ctx)).json as {
    source: string; state: SchoolProgress; pages: { page: number; printed: number }[] };
  const progress = await getProgress();
  assert.deepEqual(progress.state, { revision: 0, current: null });
  // 只有印着页码的页能夹书签；回信不再带目录。
  assert.ok(progress.pages.length > 0 && progress.pages.every(p => p.printed > 0));
  assert.equal('entries' in progress, false);
  const fishLesson = bookIndexOf().lessons.find(l => l.title === '小鱼吹泡泡')!;
  const fishPage = progress.pages.find(p => p.page === fishLesson.pages[0])!;
  const mark = { page: fishPage.page };
  const shown = { ...mark, on: date, entry: '小鱼吹泡泡@' + fishPage.page, title: '小鱼吹泡泡', printed: fishPage.printed };
  const edit = (change: object) => route('PUT', progressUrl, ctx, { source: progress.source, revision: 0, ...change });
  assert.equal((await edit({ mark: { ...mark, page: 9999 } })).status, 400);
  // 日子由服务端记，孩子端带来的不收。
  assert.equal((await edit({ mark: { ...mark, on: '2020-01-01' } })).status, 400);
  assert.equal((await edit({ mark, source: 'f'.repeat(64) })).status, 409);
  assert.deepEqual((await Promise.all([edit({ mark }), edit({ mark })])).map(r => r.status).sort(), [200, 409]);
  assert.equal((await edit({ revision: 1, mark })).status, 200);
  assert.deepEqual((await getProgress()).state, { revision: 1, current: shown, previous: null });
  const progressFile = join(root, 'school-progress', progress.source + '.json');
  const diskMark = { page: mark.page, on: date };
  assert.deepEqual(JSON.parse(readFileSync(progressFile, 'utf8')), { revision: 1, current: diskMark, previous: null });
  // 旧设备留下的目录名即使改掉，进度仍定位在同一页。
  writeFileSync(progressFile, JSON.stringify({ revision: 1, current: { ...diskMark, entry: '旧课名@99' }, previous: null }));
  assert.deepEqual((await getProgress()).state.current, shown);
  // 2026-12-12 以前夹的书签没有日子，照样读得出来。
  writeFileSync(progressFile, JSON.stringify({ revision: 1, current: { page: mark.page }, previous: null }));
  const { on: _on, ...undated } = shown;
  assert.deepEqual((await getProgress()).state.current, undated);
  writeFileSync(progressFile, JSON.stringify({ revision: 1, current: diskMark, previous: null }));
  const reindexed = bookIndexOf();
  const leaf = reindexed.lessons.find(l => l.title === fishLesson.title)!;
  leaf.title = '新课名';
  reindexed.lessons.unshift({ ...leaf, title: '整个单元', pages: [1, 9] });
  assert.deepEqual(schoolView(reindexed, { revision: 1, current: diskMark }).current, { ...diskMark, entry: '新课名@' + leaf.pages[0], title: '新课名', printed: 1 });
  reindexed.lessons = [];
  assert.deepEqual(schoolView(reindexed, { revision: 1, current: diskMark }).current, { ...diskMark, printed: 1 });
  reindexed.pages.find(p => p.n === mark.page)!.printed = null;
  assert.deepEqual(schoolView(reindexed, { revision: 1, current: diskMark }).current, { ...diskMark, printed: null });
  const page = async () => lessonPage(await readLesson(ctx.ws, tutor, date, a.thread))!;
  const initial = await page();
  const prompt = await say(a.thread, '小鱼吹泡泡怎么读，记住它');
  assert.ok(prompt.includes('《' + bookTitle(old) + '》是以前的册，整册学过。'));
  assert.deepEqual((await getProgress()).state.current, shown);
  assert.match(prompt, /孩子现在读二年级上，这是以前学期的课本/);
  assert.ok(prompt.includes('讲法来自' + bookTitle(old)));
  assert.ok(!prompt.includes('讲法来自' + bookTitle(current)));
  const b = await enter(current);
  assert.notEqual(a.thread, b.thread);
  const other = await say(b.thread);
  assert.ok(other.includes('《' + bookTitle(current) + '》还没有线，学到哪还不知道。'));
  const currentUrl = '/api/kid/textbook/progress?' + new URLSearchParams({ tutor, date, thread: b.thread });
  const otherSource = (await getProgress(currentUrl)).source;
  const homeworkContext = () => packDryRun(ctx.ws, tutor, {
    from: 'kid', at: now, text: '这个字怎么写', activity: { name: '检查作业', params: {} },
  });
  const { pack: unmarked } = await homeworkContext();
  assert.equal(unmarked.learned, `《${bookTitle(current)}》还没有线，学到哪还不知道。`);
  await setLearned(root, otherSource, { page: mark.page, y: 300, label: '课后第 1 题' }, date, now);
  assert.equal((await route('PUT', currentUrl, ctx, { source: otherSource, revision: 0, mark })).status, 200);
  const { pack: marked } = await homeworkContext();
  assert.deepEqual(marked, { ...unmarked, learned: `《${bookTitle(current)}》学到〈小鱼吹泡泡〉第1页课后第 1 题（12月7日手动改的）。` });
  const homework = await ctx.runner.send(tutor, { from: 'kid', newThread: true, activity: { name: '检查作业', params: {} }, text: '这个字怎么写' });
  await homework.done;
  assert.ok((await readRunFile(ctx.ws, tutor, date, homework.job))!.prompt.includes('《' + bookTitle(current) + '》学到〈小鱼吹泡泡〉第1页课后第 1 题'));
  const story = { name: '看图说话', params: {} };
  const picture = await packDryRun(ctx.ws, tutor, { from: 'kid', at: now, text: '我们一起看图', activity: story });
  assert.equal(picture.pack.learned, undefined);
  const storyRun = await ctx.runner.send(tutor, { from: 'kid', newThread: true, activity: story, text: '我们一起看图' });
  await storyRun.done;
  assert.ok(!(await readRunFile(ctx.ws, tutor, date, storyRun.job))!.prompt.includes('\n  learned:'));
  assert.equal((await edit({ revision: 1, undo: true })).status, 200);
  assert.deepEqual((await getProgress()).state, { revision: 2, current: null });
  assert.deepEqual((await getProgress(currentUrl)).state.current, shown);
  const lastPage = progress.pages.find(p => p.page === fishLesson.pages[1])!;
  const later = { page: lastPage.page };
  assert.notDeepEqual(later, mark);
  await route('PUT', currentUrl, ctx, { source: otherSource, revision: 1, mark: later });
  assert.deepEqual((await getProgress(currentUrl)).state.current, { ...shown, ...lastPage });
  await route('PUT', currentUrl, ctx, { source: otherSource, revision: 2, undo: true });
  assert.deepEqual((await getProgress(currentUrl)).state.current, shown);
  assert.ok(!other.includes('讲角用手指比划他马上懂'));
  assert.ok(other.includes('讲法来自' + bookTitle(current)));
  assert.equal((await say((await enter(next)).thread)).includes('这是以后学期的课本'), true);
  assert.equal((await enter(old)).thread, a.thread);
  assert.equal((await put('use', next)).status, 200);
  assert.equal((await door('textbook', current)).status, 400);
  assert.deepEqual((await homeBooks()).map(r => r.file), [next, early, old]);
  assert.equal((await tables()).file, next);
  const turn = (await readIndex(ctx.ws, tutor, date)).messages.find(m => m.thread === a.thread && !m.enter && m.text.includes('记住它'))!;
  const replay = await startReplay(ctx.ws, tutor, date, turn.job, { now: () => now });
  await replay.done;
  assert.equal((await readIndex(evalWorkspace(ctx.ws), tutor, date)).messages.at(-1)?.book, old);
  const dry = await packDryRun(ctx.ws, tutor, { from:'kid', at:now, text:'小鱼吹泡泡', activity:{ name:'课本', params:{} } });
  assert.ok(dry.prompt.includes(bookTitle(next)) && dry.prompt.includes('这是以后学期的课本'));
  assert.equal((await base()).toc.page.src, old);
  await ctx.runner.boardEvent(tutor, date, { k:'open', thread:a.thread, base:initial.id, title:'古诗两首' });
  assert.equal((await page()).title, '古诗两首');
  assert.equal((await homeBooks()).find(r => r.file === old)?.live?.lesson, '古诗两首');
  assert.ok((await say(a.thread)).includes(bookTitle(old)));
  assert.equal((await put('auto')).status, 200);
  assert.deepEqual((await homeBooks()).map(r => r.file), [current, early, old, next]);
  const index = await readIndex(ctx.ws, tutor, date);
  const first = index.messages.find(m => m.job === a.thread)!;
  assert.equal(first.book, old);
  delete first.book;
  await writeIndex(ctx.ws, index);
  assert.equal((await enter(old)).thread, a.thread);
  assert.equal((await enter(current)).thread, b.thread);
  assert.equal((await readIndex(ctx.ws, tutor, date)).messages.find(m => m.job === a.thread)?.book, undefined);
  // 同一份旧话题里有两册，无法反查。刷新、首页和记账都不猜。
  const original = await readLesson(ctx.ws, tutor, date, a.thread);
  assert.equal(initial.kind, 'book');
  await updateLesson(ctx.ws, tutor, date, a.thread, l => ({ ...l, pages:[...l.pages, { ...initial, id:'extra', src:current }] }));
  assert.equal((await homeBooks()).find(r => r.file === old)?.live, undefined);
  assert.equal((await base()).toc, null);
  const refresh = await route('GET', '/api/kid/lesson?' + q + '&resume=1', ctx);
  assert.deepEqual(refresh.json, { lesson:null });
  const skipped = await ctx.runner.bookkeep(tutor, date, [a.thread], { tidy:false });
  assert.deepEqual(skipped.queued, []);
  assert.match(skipped.skipped[0].why, /哪一册/);
  await updateLesson(ctx.ws, tutor, date, a.thread, () => original);
  await (await ctx.runner.bookkeep(tutor, date, [a.thread, b.thread], { tidy:false })).done;
  const diary = readFileSync(join(ctx.ws.paths.diary, date + '.md'), 'utf8');
  for (const file of [old,current]) assert.ok(diary.includes('【课本·' + bookTitle(file) + '】'));
  assert.ok(!diary.includes('人教数学一下'));
  const notes = (await import('../src/memory/vault.ts')).scanVault;
  const memory = (await notes(ctx.ws)).notes.find(n => n.props.agent === tutor + '/课本')!.text;
  assert.match(memory, /【课本·语文一年级下册-统编版】 讲角用手指比划/);
  assert.ok(!bookMemory(memory, bookTitle(current)).includes('讲角用手指比划'));
  const both = '- 2026-12-07 【课本·甲】 学到第一课\n- 2026-12-07 【课本·乙】 学到第一课\n';
  const changed = applyMemoryOps(both, [{op:'change',from:'学到第一课',to:'学到第三课'}], date, { book:'甲' });
  assert.ok(changed.text.includes('【课本·甲】 学到第三课') && changed.text.includes('【课本·乙】 学到第一课'));
  assert.equal(applyMemoryOps(both, [{op:'delete', from:'【课本·乙】 学到第一课'}], date, { book:'甲' }).text, both);
  const steps = lookup({ book:'甲', query:'小鱼吹泡泡', textbooks:[{ path:'通用.md', text:'## 小鱼吹泡泡' }],
    diaries:[{ date, path:'昨天.md', text:'## 语文 · 【课本·甲】 一课\n[[通用#小鱼吹泡泡]]\n骨架:先读\n## 语文 · 【课本·乙】 一课\n[[通用#小鱼吹泡泡]]\n骨架:先写' }] });
  assert.match(steps.lines.join(''), /先读/);
  assert.doesNotMatch(steps.lines.join(''), /先写/);
  assert.equal(extractObservations([{date,text:'## 语文 · 【课本·甲】 一课\n- 观察:读了三段\n## 语文 · 【课本·乙】 一课\n- 观察:读了两段'}], {subject:'语文', book:'甲',n:10}).length, 1);
  assert.equal((await put('shelf', old, '0')).status, 200);
  assert.equal((await door(rows[2].id, old)).status, 400);
  assert.equal((await start(old)).status, 404);
  const carried = await ctx.runner.send(tutor, { from:'kid', thread:a.thread, runtime:'stream', text:'接着读' });
  await carried.done;
  assert.notEqual(carried.thread, a.thread);
  assert.equal((await readIndex(ctx.ws, tutor, date)).messages.find(m => m.job === carried.job)?.book, old);
  const revisedBytes = '%PDF-同名改印版', revisedSha = createHash('sha1').update(revisedBytes).digest('hex').slice(0,16);
  writeFileSync(join(cache, revisedSha + '.json'), JSON.stringify({ ...bookIndexOf(), sha:revisedSha }));
  writeFileSync(join(dir, current), revisedBytes);
  const replacement = await getProgress(currentUrl);
  assert.notEqual(replacement.source, otherSource);
  assert.deepEqual(replacement.state, { revision:0, current:null });
  assert.equal((await route('PUT', currentUrl, ctx, { source:otherSource, revision:3, mark })).status, 409);
  console.log('按册选书、学校进度、同名换版、跨册取材和记账通过');
} finally {
  await ctx.runner.flush();
  await fake.close();
  rmSync(home, { recursive:true, force:true });
}
