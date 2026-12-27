/**
 * 给统编语文分块的维护者做本地基线。用教材库的原件和已经导入的制作端分块包，
 * 核对目录跳转、同页选篇、识字表的字音与字框、园地题的读序。原件留在本地教材库。
 * 真书不进测试仓库。在临时教材目录从正常导入入口打开分块包。
 */
import { checkGradeTwo } from './probe-tongbian-grade2.mjs';
import { checkCells } from './_tongbian-ink.mjs';
import { checkFirstGrade, checkReviewed } from './probe-tongbian-reviewed.mjs';
import { createHash } from 'node:crypto';
import { checkZonePages } from '../src/app/textbook-editor.ts';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { configTemplate } from '../src/app/cli/skeleton.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { basename, resolve } from 'node:path';
import { bookPageOf, lentPages, pageText, tocEntries } from '../src/board/lesson-fit.ts';
import { BOOK_MAX_PAGES, bookReadParts, bookReadTexts, lessonName, numberedPinyin, readLessonText, readTimes, zoneBlocks } from '../src/chalk/kit/book.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { partPages } from '../tests/_read-pages.ts';
import { bookZones } from '../src/memory/textbook-zones.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { walkZones } from '../src/schema/zones.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';

const [library, packs, select] = process.argv.slice(2);
if (!library || !packs || process.argv.length > 5 || (select && !/^[一二三四五六][上下]$/.test(select))) {
  console.error('用法：node scripts/probe-tongbian.mjs <cotutor-textbook 目录> <分块包目录> [册次，如一上]');
  process.exit(2);
}

const catalog = JSON.parse(await readFile(resolve(library, 'books.json'), 'utf8'));
const books = catalog.filter(b => b.stage === '小学' && b.subject === '语文' && b.edition === '统编版');
assert.equal(books.length, 12, '书目应包含小学六个年级的上下册');
assert.equal(new Set(books.map(b => b.key)).size, 12, '十二册应各有独立书目');

console.log('| 册次 | PDF 页 | 园地 | 未到应在页 | 有朗读稿的园地 | 园地播放单元 | 页上块 | 别的字 | 含别的字的页 |');
console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
// 词界和次序的独立校验值来自 Poppler 的 -layout 输出，去掉课号、栏目名和总数说明。
const wordLists = new Map([
  ['79f90d0a8dcebe62', '9cbcb0880538d55d'], ['e250d5c2a0ee6171', '08e34c0cb136d399'],
  ['f421e7f5318b8d7b', 'c509271caae777d9'], ['d7efc40e1a24b929', '52e1dddee8235a40'],
  ['81fa4b178db2ec50', '467da6992a0d20da'], ['46ac939cbb0bda4e', '8d071644787b9ac3'],
  ['b9451ec369978511', '2712c7f5685d7a2e'], ['02e4016282fe0437', '2382accb7e8a5a4e'],
  ['1935212f90196050', '04fc86c2f4dba3ac'], ['af2cdab93300b594', '3da62f0a6bc548cc'],
]);
// 来自拆仓前人工验收的结果，包含每个目录项的字音、框和跨页位置。
const baseline = JSON.parse(await readFile(new URL('./tongbian-review/分块包摘要.json',import.meta.url),'utf8'));
const digest = value => createHash('sha256').update(JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v)).digest('hex');
const totals = { tasks: 0, vocabulary: 0, vocabularyGroups: 0, words: 0, entries: 0, gardens: 0, works: 0, shared: 0, lists: 0, units: 0, characters: 0 };
const selected = books.filter(b => !select || b.file.includes(select[0]+'年级'+select[1]));
if (select) assert.equal(selected.length, 1, '找不到唯一的册次：' + select);
for (const book of selected) {
  const path = resolve(library, book.file);
  const file = basename(path);
  const home = await mkdtemp(resolve(tmpdir(), 'cotutor-tongbian-'));
  let index, zones, packHash;
  try {
    const root = resolve(home, 'workspace'), cache = resolve(root, '.cotutor', 'textbooks');
    await mkdir(root);
    await writeFile(resolve(root, 'cotutor.json'), configTemplate({ slug: 'probe', port: 5181, tutors: [], vault: resolve(home, 'vault') }));
    const ws = loadWorkspace(root), shelf = ws.paths.textbooks;
    await mkdir(shelf, { recursive: true });
    await symlink(path, resolve(shelf, file));
    const bytes = await readFile(resolve(packs, basename(file, '.pdf') + '.zones.json'), 'utf8').catch(err => {
      if (err.code !== 'ENOENT') throw err;
      return readFile(resolve(packs, book.sha256 + '.zones.json'), 'utf8');
    });
    packHash = createHash('sha256').update(bytes).digest('hex');
    const installed = await installZonePack(ws, bytes);
    assert.equal(installed.sha256, book.sha256, file);
    assert.equal(installed.pages, book.pages, file);
    index = await bookIndex(shelf, cache, file, 'installed');
    assert.ok(index, file + ' 没读到已安装的分块索引');
    zones = await bookZones(shelf, cache, index, undefined, true);
    assert.deepEqual(zones.problems, []);
    assert.equal(Object.keys(zones.vault).length, book.pages, file + ' 缺少已安装的页');
  } finally { await rm(home, {recursive:true,force:true}); }
  const pagesOfZones = Object.values(zones.vault);
  const rules = zones.vault;
  const material = { file, index, zones }, toc = tocEntries(material);
  const read = (entry) => pageText(bookPageOf(material, entry), { book: material });
  assert.equal(new Set(index.lessons.map(bookLessonKey)).size, index.lessons.length, file);
  for (const e of index.lessons) {
    assert.equal(bookPageOf(material, lessonName(index.lessons, e)).entry, bookLessonKey(e), file + e.title);
    assert.equal(toc.entries.find(t => t.page.entry === bookLessonKey(e))?.page.pages[0], e.pages[0], file + e.title);
  }
  const expected = baseline[book.sha256];
  assert.ok(expected, file + ' 这个印次还没有核定记录');
  assert.equal(index.lessons.length, expected.lessons);
  // 2026-12-18 另核定教材库校订版。先认逐页分块，再核该版朗读和行归属，不能混用两版。
  const actual = digest(pagesOfZones);
  const revised = actual !== expected.zones;
  // 同样的分块框内也可能补了原件文字层缺失的字。实测修订包另核文件、逐页框和朗读三项。
  const cloud = expected.cloud?.pack === packHash ? expected.cloud : null;
  const voice = expected.voice?.pack === packHash ? expected.voice : null;
  const playback = voice ?? cloud ?? (expected.playback?.pack === packHash ? expected.playback : null);
  if (playback) assert.equal(actual, playback.zones, file + ' 实测修订包的逐页分块不同');
  const proof = (playback || actual === expected.proofread?.zones) ? expected.proofread : null;
  const rows = proof ? { ...expected.reviewedRows, ...proof.rows } : revised ? expected.reviewedRows : undefined;
  if (revised && !proof) assert.equal(actual, expected.reviewedZones, file + ' 与核定的逐页分块不同');
  if (proof) checkCells(index.lessons.map(read), pagesOfZones, file);
  // 核定稿逐句记印刷页和高亮框。还原当时的字段，排除后来界面增加的整块外框。
  const reading = index.lessons.map(e => {
    const t = read(e);
    return bookReadParts(t.pages, t.sheets, t.blocks).map(({ no, sents, says, info }) => ({
      no, sents, says, info: { printed: partPages(t.pages, t.sheets, { says }), label: info.label, list: info.list },
    }));
  });
  // 旧包仍按各版分块核验。同一版因分句或正文与附文分开播放而有新签名时，必须匹配新签名。
  const variant = proof ? 'proofread' : revised ? 'reviewed' : 'original';
  const prior = proof ? proof.reading : revised ? expected.reviewedReading ?? expected.reading : expected.reading;
  const expectedReading = playback?.reading ?? expected.playerReading?.[variant] ?? prior;
  assert.equal(digest(reading), expectedReading, file + ' 朗读与核定稿不同');
  if (proof) {
    // 独立于整册摘要，确保没有整课漏读、课后题混入正文或目录重复收录。
    for (const [i,e] of index.lessons.entries()) {
      if (!['写字表','常用偏旁名称表','笔画名称表'].includes(e.title)) {
        assert.ok(reading[i].length > 0, file + ' 无朗读内容 ' + e.title);
      }
    }
    const lesson = name => {
      const k = index.lessons.findIndex(e => e.title === name);
      assert.ok(k >= 0, name);
      return reading[k].map(part => part.sents.join(''));
    };
    if (expected.grade === '一下') {
      const songs = lesson('快乐读书吧读读童谣和儿歌');
      assert.equal(songs.length, 2);
      assert.match(songs[0], /^摇摇船。.*还有饼儿还有糕。$/);
      assert.match(songs[1], /^小刺猬理发。.*是个小娃娃。$/);
    }
    if (expected.grade === '二下') {
      const dishes = lesson('中国美食').join('').replace(/[、。]/g, '');
      assert.equal(dishes, '中国美食凉拌菠菜香煎豆腐红烧茄子烤鸭水煮鱼葱爆羊肉小鸡炖蘑菇蒸饺炸酱面小米粥蛋炒饭');
      if (playback) assert.ok(lesson('枫树上的喜鹊').includes('我知道，这便是ɑ、o、e。'));
      if (cloud) {
        const maple = lesson('枫树上的喜鹊');
        assert.match(maple[1], /枫树上有一个喜鹊窝，我喜欢极了。$/);
        assert.doesNotMatch(maple.join(''), /我能猜出|的意思。/);
        const prompts = pagesOfZones.find(p => p.name === '48').zones.filter(z => z.kind === 'bubble');
        assert.deepEqual(prompts.map(z => z.say), ['我能猜出“绿荫”的意思。']);
        // 2026-12-25 改过段号的四课。诗照节、儿歌照句，小标题照念、不占段号。
        const nos = title => reading[index.lessons.findIndex(e => e.title === title)].map(p => p.no).join();
        assert.equal(nos('雷锋叔叔，你在哪里'), '0,1,2,3,4,5');
        assert.equal(nos('神州谣'), '0,1,2,3,4');
        assert.equal(nos('传统节日'), '0,1,2,3,4,5,6,7,8');
        assert.equal(nos('黄帝的传说'), '0,1,2,2,3,4,5,5,6,7,8');
        const tasks = Object.fromEntries(pagesOfZones.flatMap(p => p.zones).map(z => [z.id, z]));
        for (const [id, kinds] of [['34-12', 'figure,figure'], ['64-2', 'table'], ['89-9', 'figure'], ['102-12', 'table'], ['105-14', 'table']])
          assert.equal(tasks[id].children.map(z => z.kind).join(), kinds, id + ' 的材料没归到题里');
        assert.equal(tasks['79-3'].children[0].regions.length, 12, '第 79 页写字题应有 12 格');
        // 配音前定稿的朗读稿。日记日期、色卡、同偏旁的字各自停顿，连着印的词不拆开。
        const garden = name => lesson(name).join('\n');
        assert.match(garden('语文园地二'), /1960年8月20日。望花区.*1961年10月15日。今天是星期日/s);
        assert.match(garden('语文园地四'), /像一片柔软的绿毯。天上的云、.*好像一群小绵羊。大树、/);
        assert.match(garden('语文园地四'), /狗，汪汪汪，狗咬猫/);
        assert.match(garden('语文园地五'), /《弟子规》/);
        assert.match(garden('语文园地七'), /一位裁缝师傅做件衣裳/);
        assert.match(garden('语文园地八'), /铲（铲子）。橙（橙子）、木、柿（柿子）。/);
      }
    }
    if (expected.grade === '三上') {
      assert.match(lesson('司马光')[1], /^群儿戏于庭.*儿得活。$/);
      assert.match(lesson('秋天的雨')[1], /^秋天的雨，是一把钥匙。/);
    }
    if (expected.grade === '三下') {
      assert.match(lesson('守株待兔')[1], /^宋人有耕者.*而身为宋国笑。$/);
      assert.doesNotMatch(lesson('我变成了一棵树').join(''), /梳理与交流/);
      assert.match(lesson('昆虫备忘录').join(''), /蜻蜓就有复眼，苍蝇也有。/);
    }
    if (expected.grade === '四上') {
      assert.equal(index.lessons.find(e => e.title === '蟋蟀的住宅').to, 42);
      assert.equal(index.lessons.find(e => e.title === '口语交际爱护眼睛，保护视力').from, 43);
    }
    if (expected.grade === '六上') {
      assert.equal(lesson('桥').length, 28);
      assert.equal(lesson('桥').at(-1), '她丈夫和她儿子。');
      assert.match(lesson('宇宙生命之谜').join(''), /-50～150℃.*300～400℃/);
    }
    if (expected.grade === '六下') {
      const spring = lesson('北京的春节');
      assert.equal(spring.length, 16);
      assert.match(spring[14], /而且过得分外热闹。$/);
      assert.match(spring[15], /除夕噼里啪啦大笑着走来/);
    }
  }
  // 两篇习作例文交接处，前一篇的收尾和后一篇的首段分别只读一遍。
  const boundary = {
    三上: [67, '还是骂了火车一顿。', '我的故乡在江南'],
    三下: [67, '结多少童话。', '有一条尾巴'],
    五下: [80, '就是她寄的啊！', '放学以后'],
  }[expected.grade];
  if (revised && boundary) {
    const [printed, end, start] = boundary;
    const i = index.lessons.findIndex(e => e.from === printed);
    assert.equal(index.lessons[i - 1].to, printed);
    assert.ok(reading[i - 1].at(-1).sents.join('').endsWith(end), file + ' 前一篇末段缺字');
    assert.ok(reading[i][1].sents.join('').startsWith(start), file + ' 后一篇开头串读');
  }
  const works = index.lessons.filter(l => l.part);
  for (const e of works) {
    const t = read(e), parts = bookReadParts(t.pages, t.sheets, t.blocks);
    assert.equal(parts[0].sents[0], e.title.replace(/^习作例文：\s*/, ''), file + e.title);
    assert.ok(parts.length >= 2 && parts.every(p => p.says.every(boxes => boxes.length)), file + e.title);
  }
  const list = index.lessons.find(e => e.title === '识字表');
  if (list) {
    const t = read(list), items = bookReadTexts(t.pages, t.blocks);
    const annotated = t.pages.flatMap(p => p.lines.filter(l => l.chars.some(c => c.py)).flatMap(l => l.chars.filter(c => /^\p{Script=Han}$/u.test(c.c))));
    assert.ok(annotated.every(c => c.py && numberedPinyin(c.py)), file);
    assert.equal(items.flatMap(x => x.sents).length, annotated.length, file);
    assert.ok(items.every(x => x.label && x.readings?.length === x.sents.length && x.sents.every(s => /^\p{Script=Han}$/u.test(s))), file);
    const parts = bookReadParts(t.pages, t.sheets, t.blocks);
    assert.ok(parts.every(x => x.says.every(boxes => boxes.length === 1)), file);
    totals.lists++; totals.units += items.length; totals.characters += annotated.length;
    if (index.title.includes('二年级上')) {
      const first = items.find(x => x.label === '阅读第1课'), second = items.find(x => x.label === '阅读第2课');
      assert.equal(first.readings[first.sents.indexOf('教')], 'jiāo');
      assert.equal(second.readings[second.sents.indexOf('没')], 'mò');
    }
  }
  const writing = read(index.lessons.find(e => e.title === '写字表'));
  const writingParts = bookReadTexts(writing.pages, writing.blocks);
  const marked = writing.pages.flatMap(p => p.lines.flatMap(l => l.chars.filter(c => (c.py ?? c.say) && /^\p{Script=Han}$/u.test(c.c))));
  assert.equal(writingParts.flatMap(p => p.readings ?? []).length, marked.length, file + '写字表注音');
  assert.ok(writingParts.every(p => p.readings?.length === p.sents.length), file);
  // 2026-12-27 的配音准备版，既核原有字框，又核借音后的整表，防止没印拼音的字被跳过。
  if (voice) {
    const entry = index.lessons.find(e => e.title === '写字表');
    const pages = lentPages(material, writing.pages, writing.pages.map(p => rules[p.n]), entry);
    const lent = bookReadTexts(pages, writing.blocks);
    assert.equal(lent.flatMap(p => p.sents).length, voice.writing, file + ' 写字表有漏项');
    assert.ok(lent.every(p => p.readings?.length === p.sents.length && p.readings.every(numberedPinyin)), file);
    const names = index.lessons.filter(e => e.title.endsWith('名称表')).flatMap(e =>
      pagesOfZones.filter(p => p.page >= e.pages[0] && p.page <= e.pages[1])
        .flatMap(p => p.zones.filter(z => z.kind === 'table' && z.say)));
    assert.equal(names.length, voice.names, file + ' 笔画、偏旁名称有漏项');
    assert.ok(names.every(z => z.say === z.label && !z.say.endsWith('表头')), file);
  }
  // 二下写字表只印汉字，识字表里没有的字由分块包补读音，250 个字都要念得出来。
  if (index.sha === 'e250d5c2a0ee6171') {
    const entry = index.lessons.find(e => e.title === '写字表');
    const lent = bookReadTexts(lentPages(material, writing.pages, writing.pages.map(p => rules[p.n]), entry), writing.blocks);
    const said = new Map(lent.map(p => [p.label, Object.fromEntries(p.sents.map((c, i) => [c, p.readings[i]]))]));
    assert.equal(lent.flatMap(p => p.sents).length, 250, file + '写字表应有 250 个字');
    for (const [label, c, py] of [['阅读第2课', '冲', 'chōng'], ['阅读第5课', '背', 'bēi'], ['识字第3课', '觉', 'jué'],
      ['阅读第8课', '结', 'jiē'], ['阅读第10课', '教', 'jiāo'], ['阅读第20课', '倒', 'dào']]) assert.equal(said.get(label)?.[c], py, label + c);
  }
  const vocabulary = index.lessons.find(e => e.title === '词语表');
  if (vocabulary) {
    const t = read(vocabulary), parts = bookReadParts(t.pages, t.sheets, t.blocks);
    const words = parts.flatMap(x => x.sents);
    assert.ok(parts.length && parts.every(p => p.info.list === '词语表' && p.says.every(boxes => boxes.length === 1)), file);
    assert.equal(createHash('sha256').update(words.join('\n')).digest('hex').slice(0, 16), wordLists.get(index.sha), file + '词序或词界');
    totals.vocabulary++; totals.vocabularyGroups += parts.length; totals.words += words.length;
  }
  const checked = index.lessons.filter(e => /^(语文园地|识字表$|写字表$|词语表$)/.test(e.title));
  const names = new Map(bookPageNames(index).pages.map(p => [p.n, p]));
  const pages = pagesOfZones.filter(p => checked.some(e => e.pages[0] <= p.page && p.page <= e.pages[1]));
  const strict = checkZonePages({ ...material, names }, checked, new Map(pages.map(p => [p.page, p])), { strict: true });
  assert.deepEqual(strict.problems, [], file);
  const gardens = index.lessons.filter(entry => entry.title.includes('语文园地'));
  const pending = new Set();
  let wrongPage = 0, withText = 0, tasks = 0, count = 0, other = 0;
  for (const entry of gardens) {
    const title = lessonName(index.lessons, entry);
    const target = toc?.entries.find(item => item.title === title);
    const n = target?.page.pages[0];
    if (n !== entry.pages[0] || index.pages.find(p => p.n === n)?.printed !== entry.from) wrongPage++;
    const pages = index.pages.filter(p => p.n >= entry.pages[0] && p.n <= entry.pages[1]).slice(0, BOOK_MAX_PAGES);
    const blocks = zoneBlocks(pages, pages.map(p => rules[p.n]), index.layout);
    const t = read(entry), parts = bookReadParts(t.pages, t.sheets, blocks);
    assert.ok(parts.length && parts.every(p => p.info.label && partPages(t.pages, t.sheets, p).every(Boolean) && p.says.every(rects => rects.length)), file + title);
    withText++; tasks += parts.length;
  }
  if (index.title.includes('二年级上')) {
    checkGradeTwo(material, pagesOfZones);
  }
  if (index.sha === 'e00717adad51e15a') checkFirstGrade(material,pagesOfZones,rows);
  const reviewed = {
    'e250d5c2a0ee6171': ['二下',45,351],
    'f421e7f5318b8d7b': ['三上',45,465],
    'd7efc40e1a24b929': ['三下',48,451],
    '81fa4b178db2ec50': ['四上',61,589],
    '46ac939cbb0bda4e': ['四下',79,667],
    'b9451ec369978511': ['五上',47,538],
    '02e4016282fe0437': ['五下',71,804],
    '1935212f90196050': ['六上',59,735],
    'af2cdab93300b594': ['六下',76,869],
    '33fbaa6f12924f7e': ['一下',42,316],
  }[index.sha];
  if (reviewed) checkReviewed(material, pagesOfZones, reviewed[0], reviewed.slice(1), rows);
  if (index.title.includes('六年级下')) {
    const t = read(index.lessons.find(e => e.title === '北京的春节')), texts = bookReadTexts(t.pages, t.blocks);
    const spoken = readLessonText(texts), pos = spoken.indexOf('色味双美');
    assert.ok(pos >= 0);
    const words = [...spoken].map((text, i) => ({ text, begin_time: i * 100, end_time: (i + 1) * 100 }));
    assert.ok(readTimes(texts, words, t.pages).turns.some(turn => t.pages.find(p => p.n === turn.n)?.printed === 3 && turn.at === (pos + 3) * 100));
  }
  for (const page of pagesOfZones) {
    walkZones(page.zones, zone => {
      count++;
      if (zone.kind === 'other') { other++; pending.add(page.page); }
    });
  }
  console.log(`| ${book.key.split('/').at(-1)} | ${index.pages.length} | ${gardens.length} | ${wrongPage} | ${withText} | ${tasks} | ${count} | ${other} | ${pending.size} |`);
  assert.equal(wrongPage, 0, file);
  assert.equal(other, 0, file + ' 发现未分类的文字块');
  totals.entries += index.lessons.length; totals.gardens += gardens.length; totals.tasks += tasks;
  totals.works += works.length; totals.shared += works.filter(e => works.some(o => o !== e && o.pages[0] === e.pages[0])).length;
}
console.log(`共核对 ${totals.entries} 个目录项、${totals.gardens} 个园地。合篇中的 ${totals.works} 篇作品可单独选读，${totals.shared} 篇与另一篇共用起页。`);
console.log(`${totals.lists} 册识字表共 ${totals.units} 组、${totals.characters} 个注音字次。`);
console.log(`共 ${totals.tasks} 个园地播放单元，${totals.vocabulary} 册词语表共 ${totals.vocabularyGroups} 组、${totals.words} 个词次，词界与独立抽取的原书逐词相符。`);
