/** 统编语文的目录身份要穿过课堂、预览、工作台和配音。用同名园地及同页双诗造书，听到的原文直接从假配音的请求核对。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tongbianSample, lessonBookOf } from './_book.ts';
import { startFakeTts } from './_fake-tts.ts';
import { writeKeys } from './_keys.ts';
import { bookPageOf, fitAct, lessonOpen, pageText, tocEntries } from '../src/board/lesson-fit.ts';
import { lessonInit, lessonPage } from '../src/board/lesson.ts';
import { bookFind, bookReadParts, bookReadTexts, numberedPinyin } from '../src/chalk/index.ts';
import { bookLessonKey, pickBookZones, type ZonePage } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-tongbian-test-'));
process.env.HOME = home;
writeKeys(home, { payg: 'test-key' });
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { root } = await initWorkspace({ slug: 'reader', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  const pdf = Buffer.from('%PDF-1.4 synthetic anthology');
  const index = tongbianSample('语文四年级下册-部编版', createHash('sha1').update(pdf).digest('hex').slice(0, 16));
  const book = lessonBookOf(index.file, index);
  // 单独印出的音节各有自己的字行。四声和声母随实际朗读项传给配音。
  const sample = index.pages.find(p=>p.lines.length)!;
  const tokens = ['k','ā','á','ǎ','à','ǜ'];
  const phonicsPage = {...sample,lines:tokens.map((text,i)=>({...sample.lines[0],text,pinyin:true as const,
    x1:i*30,x2:i*30+20,chars:[{c:text,x1:i*30,x2:i*30+20}]}))};
  const phonics = bookReadTexts([phonicsPage],[{kind:'group',role:'pinyin',label:'拼读',text:'',refs:tokens.map((_,i)=>({n:sample.n,i}))}]);
  assert.deepEqual(phonics[0].sents,tokens);
  assert.deepEqual(phonics[0].phonics,{k:'ke5',ā:'a1',á:'a2',ǎ:'a3',à:'a4',ǜ:'yu4'});
  assert.equal(tongbianSample('语文四年级下册-其他版', 'abc').lessons.some((l) => l.part), false);
  const gardens = tocEntries(book)!.entries.filter((e) => e.title.includes('语文园地'));
  assert.deepEqual(gardens.map((e) => e.page.pages), [[3], [4]]);
  assert.equal(bookPageOf(book, '第2单元的语文园地')?.id, gardens[1].page.id);
  const gardenTurn = fitAct(lessonOpen(lessonInit(), book, null, gardens[1].title), { name: '翻', arg: '语文园地' }, { book }).do;
  assert.equal(gardenTurn?.k === '翻' && gardenTurn.page.id, gardens[1].page.id);
  assert.equal(lessonPage(lessonOpen(lessonInit(), book, { title: '语文园地', entry: gardens[1].page.entry }))?.id, gardens[1].page.id);
  const first = bookPageOf(book, '山路')!, second = bookPageOf(book, '春雨')!;
  assert.deepEqual(first.pages, second.pages);
  assert.ok(second.startY! > first.startY!);
  const material = pageText(second, { book });
  assert.equal(bookFind(material.pages, material.sheets, '石径'), null);
  assert.ok(bookFind(material.pages, material.sheets, '细雨'));
  const parts = bookReadParts(material.pages, material.sheets, material.blocks);
  assert.deepEqual(parts.map((p) => p.sents), [['春雨', '宋,方禾'], ['细雨过南墙，', '新芽满小塘。']]);
  assert.ok(parts.every((p) => p.says.every((boxes) => boxes.length && boxes.every((b) => b[1] >= second.startY!))));
  const entry = index.lessons.find((l) => bookLessonKey(l) === second.entry)!;
  const full: ZonePage = { page: 2, zones: [{ id: '1-1', kind: 'group', label: '合篇', box: [0, 0, 1000, 1000], say: '整页念法', children: book.zones.rules[2].zones }] };
  const picked = pickBookZones(index, { rules: {}, vault: { 2: full } }, [2], entry);
  assert.equal(picked.which, 'vault');
  assert.equal(picked.pages[0].zones[0].say, undefined);
  assert.ok(full.zones[0].say && full.zones[0].children?.some((z) => z.label === '山路'));
  assert.ok(!picked.pages[0].zones[0].children?.some((z) => z.label === '山路'));
  const appendix = bookPageOf(book, '识字表')!, list = pageText(appendix, { book });
  const groups = bookReadTexts(list.pages, list.blocks);
  assert.deepEqual(groups.map((x) => [x.label, x.sents, x.readings]), [
    ['阅读第1课', ['教', '花', '叶'], ['jiāo', 'huā', 'yè']], ['阅读第2课', ['教', '种'], ['jiào', 'zhǒng']],
  ]);
  const listParts = bookReadParts(list.pages, list.sheets, list.blocks);
  assert.deepEqual(listParts[1].info.printed, ['4', '5']);
  assert.ok(listParts.every((p) => p.says.every((s) => s.length === 1)));
  assert.deepEqual(['lǘ', 'lüè', 'de'].map(numberedPinyin), ['lv2', 'lve4', 'de5']);
  const gardenText = pageText(gardens[0].page, { book }), taskBlocks = gardenText.blocks.filter((b) => b.role === 'exercise');
  const paragraph = { kind: 'para' as const, no: 3, text: '写稳。', refs: [{ n: 3, i: index.pages[2].lines.findIndex((l) => l.text === '写稳。') }] };
  const withMaterials = (b: typeof taskBlocks[number]) => {
    const start = gardenText.blocks.indexOf(b);
    return gardenText.blocks.slice(start, start + 1 + (b.kids ?? 0));
  };
  assert.deepEqual(bookReadTexts(gardenText.pages, [...withMaterials(taskBlocks[0]), paragraph, ...withMaterials(taskBlocks[1])]).map((t) => t.label),
    ['字词句运用第 1 题', '第3段', '字词句运用第 2 题']);

  const cache = join(root, '.cotutor', 'textbooks');
  await mkdir(ws.paths.textbooks, { recursive: true });
  await mkdir(cache, { recursive: true });
  await writeFile(join(ws.paths.textbooks, index.file), pdf);
  await writeFile(join(cache, index.sha + '.json'), JSON.stringify(index));
  const get = (path: string, q: Record<string, string>) => route('GET', path + '?' + new URLSearchParams(q), ctx);
  const read = (e: string, p = '2-2') => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p, e });
  const one = await read(first.entry!), two = await read(second.entry!);
  assert.deepEqual([one.status, two.status], [200, 200]);
  assert.deepEqual(fake.requests.map((r) => r.text), ['山路，唐,林青\n石径绕山来，松间开紫花。', '春雨，宋,方禾\n细雨过南墙，新芽满小塘。']);
  assert.notEqual((one.json as { audio: string }).audio, (two.json as { audio: string }).audio);
  assert.equal((await read(second.entry!)).status, 200);
  assert.equal((await read(second.entry!, '3-3')).status, 404);
  assert.equal((await read('不存在@2')).status, 404);
  assert.equal(fake.requests.length, 2);
  const listen = (unit: string, item?: string) => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '5-6', e: appendix.entry!, unit, ...(item === undefined ? {} : { item }) });
  const word1 = await listen('0', '0'), word2 = await listen('1', '0');
  assert.equal(word1.status, 200); assert.equal(word2.status, 200);
  assert.deepEqual(fake.requests.slice(2).map((r) => [r.text, r.pronunciation]), [['教', [{ 教: 'jiao1' }]], ['教', [{ 教: 'jiao4' }]]]);
  assert.notEqual((word1.json as { audio: string }).audio, (word2.json as { audio: string }).audio);
  assert.equal((await listen('1')).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '教、种');
  assert.equal((await listen('1', '0')).status, 200);
  assert.equal((await listen('1', '2')).status, 404); assert.equal((await listen('8')).status, 404);
  assert.equal(fake.requests.length, 5);
  const task = await get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '3-3', e: gardens[0].page.entry!, unit: '0' });
  assert.equal(task.status, 200);
  assert.equal(fake.requests.at(-1)?.text, '比较每组词的意思。推开、合上。拿起、放下。');
  const nextTask = await get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '3-3', e: gardens[0].page.entry!, unit: '1' });
  assert.equal(nextTask.status, 200);
  assert.equal(fake.requests.at(-1)?.text, '读一读，试着说一句。风从河面来。雨往河里落。');
  const vocabulary = bookPageOf(book, '词语表')!, wordPage = pageText(vocabulary, { book });
  const wordParts = bookReadParts(wordPage.pages, wordPage.sheets, wordPage.blocks);
  assert.deepEqual(wordParts.map(p => p.sents), [['春雨', '小石桥', '四面八方'], ['学校']]);
  const unmarked = wordPage.blocks.find(b => b.role === 'vocabulary')!;
  assert.deepEqual(bookReadTexts(wordPage.pages, [{ ...unmarked, role: 'writing' }]), []);
  const marked = list.blocks.find(b => b.role === 'literacy')!;
  assert.deepEqual(bookReadTexts(list.pages, [{ ...marked, role: 'writing' }])[0].readings, ['jiāo', 'huā', 'yè']);
  assert.deepEqual(wordParts[0].info.printed, ['6', '6', '7']);
  assert.ok(wordParts.every(p => p.info.list === '词语表' && p.says.every(box => box.length === 1)));
  const word = (item?: string) => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '7-8',
    e: vocabulary.entry!, unit: '0', ...(item === undefined ? {} : { item }) });
  assert.equal((await word('2')).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '四面八方');
  assert.equal((await word()).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '春雨、小石桥、四面八方');
  assert.equal((await word('3')).status, 404);
  assert.equal((await word('-1')).status, 404);
  const parent = await get('/api/parent/books/lesson', { file: index.file, lesson: second.entry! });
  assert.equal(parent.status, 200);
  assert.ok(JSON.stringify(parent.json).includes('细雨过南墙'));
  assert.ok(!JSON.stringify(parent.json).includes('石径绕山来'));
  const work = await get('/api/dev/zones/lesson', { b: index.file, l: second.entry! });
  assert.equal(work.status, 200);
  assert.deepEqual((work.json as { pages: { n: number }[] }).pages.map((p) => p.n), [2]);
  assert.ok(JSON.stringify(work.json).includes('石径绕山来'));
  console.log('目录定位、分篇朗读、按课识字、园地逐题点读、家长预览及共享页精修通过');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
