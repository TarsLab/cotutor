/** 统编语文的目录身份要穿过课堂、预览、工作台和配音。用同名园地及同页双诗造书，听到的原文直接从假配音的请求核对。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tongbianPages } from './_book.ts';
import { partPages } from './_read-pages.ts';
import { buildBookIndex } from '../src/memory/textbook-index.ts';
import { materializePack, parseZonePack } from '../src/memory/textbook-pack.ts';
import { writeZonePages, vaultZonesDir } from '../src/memory/textbook-zones.ts';
import { listReadingHint } from '../src/media/tts-reading.ts';
import { startFakeTts } from './_fake-tts.ts';
import { writeKeys } from './_keys.ts';
import { bookPageOf, fitAct, lessonOpen, pageText, tocEntries } from '../src/board/lesson-fit.ts';
import { lessonInit, lessonPage } from '../src/board/lesson.ts';
import { bookFind, bookReadParts, bookReadTexts, lendSounds, literacyLabel, literacySounds, numberedPinyin } from '../src/chalk/index.ts';
import { bookLessonKey, pickBookZones, type ZonePage } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-tongbian-test-'));
process.env.HOME = home;
writeKeys(home, { payg: 'test-key' });
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { bookFilm, readFilmCanvas } = await import('../src/app/http/book-film.ts');
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { root } = await initWorkspace({ slug: 'reader', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), ctx = createContext(ws);
  const pdf = Buffer.from('%PDF-1.4 synthetic anthology');
  const title = '语文四年级下册-部编版', sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  const base = buildBookIndex(tongbianPages(), {title, sha, file:title+'.pdf'});
  const pack = parseZonePack(await readFile(new URL('fixtures/anthology.zones.json',import.meta.url),'utf8'));
  const {index,pages: packed} = materializePack(pack,base);
  const book = {file:index.file,index,zones:{rules:{},vault:Object.fromEntries(packed.map(p=>[p.page,p]))}};
  // 单独印出的音节各有自己的字行。四声和声母随实际朗读项传给配音。
  const sample = index.pages.find(p=>p.lines.length)!;
  const tokens = ['k','ā','á','ǎ','à','ǜ'];
  const phonicsPage = {...sample,lines:tokens.map((text,i)=>({...sample.lines[0],text,pinyin:true as const,
    x1:i*30,x2:i*30+20,chars:[{c:text,x1:i*30,x2:i*30+20}]}))};
  const phonics = bookReadTexts([phonicsPage],[{kind:'group',role:'pinyin',label:'拼读',text:'',refs:tokens.map((_,i)=>({n:sample.n,i}))}]);
  assert.deepEqual(phonics[0].sents,tokens);
  assert.deepEqual(phonics[0].phonics,{k:'ke5',ā:'a1',á:'a2',ǎ:'a3',à:'a4',ǜ:'yu4'});
  assert.equal(listReadingHint(phonics[0].list), undefined);
  assert.equal(base.lessons.some((l) => l.part), false);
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
  const full: ZonePage = { page: 2, zones: [{ id: '1-1', kind: 'group', label: '合篇', box: [0, 0, 1000, 1000], say: '整页念法', children: book.zones.vault[2].zones }] };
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
  assert.deepEqual(partPages(list.pages, list.sheets, listParts[1]), ['4', '5']);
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
  await writeZonePages(vaultZonesDir(ws.paths.textbooks,index.sha),index,packed,'pack');
  const get = (path: string, q: Record<string, string>) => route('GET', path + '?' + new URLSearchParams(q), ctx);
  // 画里读在整课和单篇里用各自的题名块编号。两首在同一物理页，不能靠页号猜。
  const film = (e: string, k: string, play = false, p = '2-2') =>
    get('/api/kid/textbook/film', { b: index.file, e, p, k, ...(play ? { play: '1' } : {}) });
  const films = join(root, '.cotutor', 'book-films', createHash('sha256').update(pdf).digest('hex'));
  const clip = join(films, second.entry + '.mp4');
  const both = bookPageOf(book, '古诗两首')!.entry!;
  assert.deepEqual((await film(second.entry!, '0')).json, { available: false });
  await mkdir(films, { recursive: true });
  await writeFile(clip, 'video');
  for (const [e, k] of [[second.entry!, '0'], [both, '3']]) {
    assert.deepEqual((await film(e, k)).json, { available: true });
    const video = await film(e, k, true);
    assert.deepEqual([video.status, video.file, video.contentType], [200, clip, 'video/mp4']);
  }
  for (const [e, k] of [[first.entry!, '0'], [second.entry!, '1'], [both, '1'], [both, '-1'], [both, '99'], ['../春雨@2', '0']]) {
    assert.deepEqual((await film(e, k)).json, { available: false });
    assert.equal((await film(e, k, true)).status, 404);
  }
  assert.equal((await film(second.entry!, '0', true, '3-3')).status, 404);
  // 同名旁文件不能给别册或别篇打开庐山场景。素材包只带两张原图和三条声音。
  const still = 'data:image/png;base64,YQ==', mp3 = 'data:audio/mpeg;base64,Yg==';
  const assets = { version: 1, sheet: still, ink: still, voice: mp3, far: mp3, near: mp3 };
  await writeFile(join(films, second.entry + '.canvas.json'), JSON.stringify(assets));
  assert.deepEqual((await film(second.entry!, '0')).json, { available: true });
  assert.equal((await get('/api/kid/textbook/film', { b: index.file, e: second.entry!, p: '2-2', k: '0', play: 'canvas' })).status, 404);
  assert.equal((await get('/api/kid/textbook/film', { b: index.file, e: second.entry!, p: '2-2', k: '0', play: 'landscape' })).status, 404);
  const source = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
  const poem = { ...entry, title: '望庐山瀑布', pages: [45, 46] as [number, number] };
  const page = { ...material.pages[0], n: 45, lines: material.pages[0].lines.map(l => l.text === '春雨' ? { ...l, text: poem.title } : l) };
  const scene = () => bookFilm(root, { ...index, sha256: source, lessons: [poem] }, poem, [page], [{ ...picked.pages[0], page: 45 }], 0);
  const folder = join(root, '.cotutor', 'book-films', source);
  const video = join(folder, '望庐山瀑布@45.mp4'), canvas = join(folder, '望庐山瀑布@45.canvas.json');
  await mkdir(folder);
  await writeFile(canvas, JSON.stringify(assets));
  assert.equal(await scene(), null, '没有影片时不能单独打开全屏画布');
  await writeFile(video, 'video');
  assert.deepEqual(await scene(), { video, canvas });
  assert.deepEqual(await readFilmCanvas(canvas), assets);
  for (const bad of ['<script>', JSON.stringify({ ...assets, voice: 'file:///other.mp3' }), JSON.stringify({ ...assets, script: 'alert(1)' })]) {
    await writeFile(canvas, bad);
    assert.equal(await readFilmCanvas(canvas), null);
  }
  await truncate(canvas, 8 * 1024 * 1024 + 1);
  assert.deepEqual(await scene(), { video });
  assert.equal(await readFilmCanvas(canvas), null);
  if (process.platform !== 'win32') {
    await symlink(clip, join(films, first.entry + '.mp4'));
    assert.equal((await film(first.entry!, '0', true)).status, 404);
    await rm(canvas);
    await symlink(clip, canvas);
    assert.deepEqual(await scene(), { video });
  }
  assert.equal(fake.requests.length, 0);
  const read = (e: string, p = '2-2') => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p, e });
  const one = await read(first.entry!), two = await read(second.entry!);
  assert.deepEqual([one.status, two.status], [200, 200]);
  assert.ok(fake.requests.every(r => !r.instruction));
  assert.deepEqual(fake.requests.map((r) => r.text), ['山路，唐,林青\n石径绕山来，松间开紫花。', '春雨，宋,方禾\n细雨过南墙，新芽满小塘。']);
  assert.notEqual((one.json as { audio: string }).audio, (two.json as { audio: string }).audio);
  assert.equal((await read(second.entry!)).status, 200);
  assert.equal((await read(second.entry!, '3-3')).status, 404);
  assert.equal((await read('不存在@2')).status, 404);
  assert.equal(fake.requests.length, 2);
  const listen = (unit: string, item?: string, options: Record<string, string> = {}) => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '5-6', e: appendix.entry!, unit, ...(item === undefined ? {} : { item }), ...options });
  assert.equal((await listen('1', undefined, { cached: '1' })).status, 404);
  assert.equal(fake.requests.length, 2, '窗口预取不能合成还没缓存的组');
  const word1 = await listen('0', '0'), word2 = await listen('1', '0');
  assert.equal(word1.status, 200); assert.equal(word2.status, 200);
  assert.deepEqual(fake.requests.slice(2).map((r) => [r.text, r.pronunciation]), [['教', [{ 教: 'jiao1' }]], ['教', [{ 教: 'jiao4' }]]]);
  assert.notEqual((word1.json as { audio: string }).audio, (word2.json as { audio: string }).audio);
  const rawGroup = await listen('1');
  assert.equal(rawGroup.status, 200);
  assert.equal(fake.requests.at(-1)?.text, '教、种');
  const charHint = fake.requests.at(-1)?.instruction;
  assert.match(charHint ?? '', /慢.*字与字之间.*停/);
  assert.ok(fake.requests.slice(2).every(r => r.instruction === charHint));
  assert.equal((await listen('1', '0')).status, 200);
  assert.equal((await listen('1', '2')).status, 404); assert.equal((await listen('8')).status, 404);
  assert.equal(fake.requests.length, 5);
  // 预制组和修正过的各项都用新的音频编号。未取过的「种」也无需再调配音。
  const putAudio = async (bytes: Buffer) => {
    const id = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
    await writeFile(join(ws.dirs.tts, id + '.mp3'), bytes);
    return id;
  };
  const clips = [Buffer.alloc(9600, 1), Buffer.alloc(14400, 2)];
  const audio = await putAudio(Buffer.concat(clips));
  const items = await Promise.all(clips.map(async (b, i) => ({
    audio: await putAudio(b), offset: i * 9600, length: b.length, end: b.length / 20,
  })));
  const calibrated = { audio, times: [[0, 480]], end: 1200, items };
  await writeFile(join(ws.dirs.tts, (rawGroup.json as { audio: string }).audio + '.table.json'),
    JSON.stringify({ version: 1, text: '教、种', ...calibrated }));
  assert.deepEqual((await listen('1', undefined, { cached: '1' })).json, calibrated);
  assert.deepEqual((await listen('1')).json, calibrated);
  assert.deepEqual((await listen('1', '1')).json, { audio: items[1].audio, times: [[0]], end: 720 });
  assert.equal((await listen('1', '1', { audio: '1' })).file, join(ws.dirs.tts, items[1].audio + '.mp3'));
  assert.equal(fake.requests.length, 5);
  const task = await get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '3-3', e: gardens[0].page.entry!, unit: '0' });
  assert.equal(task.status, 200);
  assert.equal(fake.requests.at(-1)?.instruction, undefined);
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
  // 写字表只印字:同一叫法的那组借识字表印的读音(多音字照这一课),那组没有的字不念
  const sounds = literacySounds(list.pages, list.blocks);
  assert.deepEqual(sounds, { 阅读第1课: { 教: 'jiāo', 花: 'huā', 叶: 'yè' }, 阅读第2课: { 教: 'jiào', 种: 'zhǒng' } });
  assert.equal(literacyLabel(sounds, { title: '种子', unit: '第一单元·阅读', no: '2' }), '阅读第2课');
  assert.equal(literacyLabel(sounds, { title: '种子', unit: null, no: '9' }), null);
  const bare = list.pages.map((p) => ({ ...p, lines: p.lines.map((l) => ({ ...l, chars: l.chars.map(({ py: _py, ...c }) => c) })) }));
  const writing = { ...marked, role: 'writing' as const, label: '阅读第2课' };
  const lent = bookReadTexts(lendSounds(bare, [writing], sounds, null), [writing]);
  assert.deepEqual([lent[0].sents, lent[0].readings], [['教'], ['jiào']]);
  // 分块包里核定过的读音(say)先用:识字表那组没有的字也念,同一个字以核定的为准
  const verified = bare.map((p) => ({ ...p, lines: p.lines.map((l) => ({ ...l, chars: l.chars.map((c) => {
    const say = { 花: 'huā', 教: 'jiāo' }[c.c];
    return say ? { ...c, say } : c;
  }) })) }));
  const own = bookReadTexts(lendSounds(verified, [writing], sounds, null), [writing]);
  assert.deepEqual([own[0].sents, own[0].readings], [['教', '花'], ['jiāo', 'huā']]);
  assert.equal(listReadingHint(lent[0].list), charHint);
  assert.deepEqual(partPages(wordPage.pages, wordPage.sheets, wordParts[0]), ['6', '6', '7']);
  assert.ok(wordParts.every(p => p.info.list === '词语表' && p.says.every(box => box.length === 1)));
  const word = (item?: string) => get('/api/kid/textbook/read', { b: index.file, tutor: 'chinese-tutor', p: '7-8',
    e: vocabulary.entry!, unit: '0', ...(item === undefined ? {} : { item }) });
  assert.equal((await word('2')).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '四面八方');
  assert.equal((await word()).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '春雨、小石桥、四面八方');
  const wordHint = fake.requests.at(-1)?.instruction;
  assert.match(wordHint ?? '', /慢.*每个词.*自然读完.*词与词之间.*停/);
  assert.equal(fake.requests.at(-2)?.instruction, wordHint);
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
  // 长按一个字念它:照这一处的读音念;只收一个汉字或一个英文词
  const say = (q: Record<string, string>) => get('/api/kid/say', { tutor: 'chinese-tutor', meta: '1', ...q });
  // 同一个字、同一个读音，长按查字与字表慢读分别缓存。
  assert.equal((await say({ t: '教', py: 'jiāo' })).status, 200);
  assert.equal(fake.requests.at(-1)?.text, '教');
  assert.equal(fake.requests.at(-1)?.instruction, undefined);
  assert.equal((await say({ t: '种', py: 'zhòng' })).status, 200);
  assert.deepEqual([fake.requests.at(-1)?.text, fake.requests.at(-1)?.pronunciation], ['种', [{ 种: 'zhong4' }]]);
  assert.equal((await say({ t: 'tall' })).status, 200);
  assert.equal(fake.requests.at(-1)?.text, 'tall');
  assert.deepEqual(await Promise.all([say({ t: '教花' }), say({ t: 'a b' }), say({ t: '教', tutor: 'nobody' })]).then((r) => r.map((x) => x.status)), [404, 404, 404]);
  // 拍的英语书朗读:照这张照片认出的行和栏目切块,一块一块合成;单词表能只念一个词;不在 captures/ 下、没认完、块号不对 404
  const shot = 'captures/2026-12-05/0900-1.jpg', png = Buffer.alloc(32);
  png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1000, 16); png.writeUInt32BE(1300, 20);
  await mkdir(join(root, 'captures', '2026-12-05'), { recursive: true });
  await writeFile(join(root, shot), png);
  const row = (text: string, y: number) => ({ text, box: [100, y, 400, y + 25] });
  await writeFile(join(root, shot + '.words.json'), JSON.stringify({ at: '', state: 'done', items: [], lesson: null, full: [],
    lines: [row('Hello! I am Mia.', 100), row('Nice to meet you.', 140), row('tall short', 400)],
    parts: [{ name: "Let's talk", box: [50, 50, 950, 300] }, { name: "Let's learn", box: [50, 380, 950, 600] }] }));
  const photoRead = (q: Record<string, string>) => get('/api/kid/photo/read', { tutor: 'english-tutor', p: shot, ...q });
  const beforePhoto = fake.requests.length;
  assert.equal((await photoRead({ unit: '0', cached: '1' })).status, 404);
  assert.equal(fake.requests.length, beforePhoto, '查询照片朗读时不调用合成');
  const talk = await photoRead({ unit: '0' });
  assert.equal(talk.status, 200);
  assert.deepEqual((await photoRead({ unit: '0', cached: '1' })).json, talk.json);
  assert.equal((await photoRead({ unit: '0', cached: '1', audio: '1' })).cacheControl, 'no-store');
  assert.equal(fake.requests.at(-1)?.text, 'Hello! I am Mia. Nice to meet you.');
  assert.equal((talk.json as { times: number[][] }).times[0].length, 3);
  assert.equal((await photoRead({ unit: '1', item: '1' })).status, 200);
  assert.equal(fake.requests.at(-1)?.text, 'short');
  assert.deepEqual(await Promise.all([photoRead({ unit: '2' }), photoRead({ unit: '0', item: '0' }), photoRead({ unit: '1', item: '2' }), photoRead({ unit: '0', p: 'vault/x.jpg' }), photoRead({ unit: '0', tutor: 'nobody' })]).then((r) => r.map((x) => x.status)), [404, 404, 404, 404, 404]);
  console.log('目录定位、分篇朗读、按课识字、写字表借读音、长按念字、园地逐题点读、拍的英语书一块一块朗读、家长预览及共享页精修通过');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
