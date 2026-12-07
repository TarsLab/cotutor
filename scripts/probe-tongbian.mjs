/**
 * 给统编语文分块的维护者做本地基线。用教材库的原件和已经导入的制作端分块包，
 * 核对目录跳转、同页选篇、识字表的字音与字框、园地题的读序。原件留在本地教材库。
 * 真书不进测试仓库。在临时教材目录从正常导入入口打开分块包。
 */
import { checkGradeTwo } from './probe-tongbian-grade2.mjs';
import { checkFirstGrade, checkReviewed } from './probe-tongbian-reviewed.mjs';
import { createHash } from 'node:crypto';
import { checkZonePages } from '../src/app/textbook-editor.ts';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { basename, resolve } from 'node:path';
import { bookPageOf, pageText, tocEntries } from '../src/board/lesson-fit.ts';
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
for (const book of books.filter(b => !select || b.file.includes(select[0]+'年级'+select[1]))) {
  const path = resolve(library, book.file);
  const file = basename(path);
  const shelf = await mkdtemp(resolve(tmpdir(), 'cotutor-tongbian-'));
  let index, zones;
  try {
    await symlink(path, resolve(shelf, file));
    const bytes = await readFile(resolve(packs, book.sha256 + '.zones.json'), 'utf8');
    await installZonePack(shelf, bytes);
    index = await bookIndex(shelf, resolve(shelf, 'cache'), file);
    zones = await bookZones(shelf, resolve(shelf, 'cache'), index);
  } finally { await rm(shelf, {recursive:true,force:true}); }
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
  assert.equal(digest(pagesOfZones),expected.zones,file + ' 与核定的逐页分块不同');
  assert.equal(digest(index.lessons.map(e => {const t=read(e); return bookReadParts(t.pages,t.sheets,t.blocks);})),expected.reading,file+' 朗读与核定稿不同');
  const works = index.lessons.filter(l => l.part);
  for (const e of works) {
    const t = read(e), parts = bookReadParts(t.pages, t.sheets, t.blocks);
    assert.equal(parts[0].sents[0], e.title, file + e.title);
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
  const marked = writing.pages.flatMap(p => p.lines.flatMap(l => l.chars.filter(c => c.py && /^\p{Script=Han}$/u.test(c.c))));
  assert.equal(writingParts.flatMap(p => p.readings ?? []).length, marked.length, file + '写字表注音');
  assert.ok(writingParts.every(p => p.readings?.length === p.sents.length), file);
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
  if (index.sha === 'e00717adad51e15a') checkFirstGrade(material,pagesOfZones);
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
  if (reviewed) checkReviewed(material,pagesOfZones,reviewed[0],reviewed.slice(1));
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
