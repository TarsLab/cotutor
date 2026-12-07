/**
 * 二上原件的逐页验收，由 probe-tongbian.mjs 调用。2026-12-04 对照原页核定。
 * 页码为印刷页，行号为索引从零起的行。仅保存旧规则 622 个「别的字」的去向、题数和少量校验点。
 */
import assert from 'node:assert/strict';
import { bookPageOf, pageText } from '../src/board/lesson-fit.ts';
import { bookReadParts, bookReadTexts, bookTarget, readClauseAt, readLessonText } from '../src/chalk/kit/book.ts';
import { checkZonePages } from '../src/app/textbook-editor.ts';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { linePermille } from '../src/memory/textbook-zones-rules.ts';
import { bookWordTables } from '../src/memory/textbook-words.ts';
import { bookChrome, needsZones, walkZones } from '../src/schema/index.ts';
import { partPages } from '../tests/_read-pages.ts';

const reviewed = `
3 characters:7-8 models:9-16
4 problem:0-3 group:4-5 bubble:6 group:7-8 bubble:9 problem:10 group:11-13
5 note:4
7 characters:0-1 models:2-9 problem:10-11 group:12 note:13 group:14-15 problem:16 group:17 note:19
10 characters:0-1 models:2-11 problem:12-16
16 para:6-11
17 characters:0 models:1-7 problem:8 bubble:9 problem:10 bubble:11-12 group:13-18 problem:19
18 figure:7 figure:10 figure:14-18 figure:20-22
19 characters:0 models:1-8 problem:9-10 group:11-12 problem:13 group:14-16
22 characters:0 models:1-10 problem:11-12 group:13-18
23 para:6-11
24 para:0-2 characters:3-4 models:5-14 problem:15 bubble:16-17 problem:18 group:19
29 characters:5 models:6-13 problem:14-16
30 chrome:16
31 characters:3 models:4-13 problem:14-16 chrome:17
33 characters:11
34 models:0-9 problem:10 group:11-13 problem:14-17
39 title:2
41 characters:0 models:1-10 problem:11-12 group:13-14 problem:15 group:16-19
42 bubble:8 bubble:10-11 chrome:16
43 characters:11-12
44 models:0-7 problem:8-10 group:11-14 problem:15 group:16-19
46 bubble:1 bubble:3-4 characters:7 models:8-15 problem:16-18 group:19-24
47 bubble:15-16
48 characters:7-8
49 models:0-7 problem:8 group:9 problem:10-11 group:12-17 column:18 bubble:19-23
55 characters:2 models:3-9 problem:10 group:11-13 problem:14-16
58 bubble:8-9
59 characters:0-1 models:2-9 problem:10-12 group:13 problem:14 group:15-20
62 characters:0 models:1-10 problem:11-13 group:14-17 problem:18-19
68 characters:4-5 models:6-11 problem:12-13 group:14-18
71 characters:0 models:1-10 problem:11-14 group:15-18
74 characters:4-5 models:6-13 problem:14-15 group:16 problem:17
77 characters:0 models:1-10 problem:11-13 group:14-16 column:17 bubble:18-22
81 title:2
83 characters:0 models:1-8 problem:9-10 group:11-12
86 characters:3 models:4-11 problem:12-15
90 characters:0 models:1-9 problem:10-11 group:12-15 problem:16-17
97 characters:2 models:3-11 problem:12-16
99 characters:14
100 models:0-7 problem:8-10 group:11-16 problem:17 group:18-22 problem:23-24
103 characters:0-1 models:2-7 problem:8-11 group:12-19
113 writing:6 column:7 writing:8-13 column:14 writing:15
114 writing:0-17
115 writing:0-12 note:13
116 vocabulary:5-7 column:8 vocabulary:9-13 column:14 vocabulary:15-16
117 vocabulary:0-18
118 vocabulary:0-10 note:11
`.trim();
const gardenCounts = [
  [1, 2, 1, 1, 1, 1], [4, 1, 1], [1, 3, 1, 1, 1], [1, 3, 1, 1, 1],
  [1, 3, 1, 1, 2, 1], [1, 1, 1, 2, 1], [1, 4, 1, 1, 1], [1, 2, 1, 1, 2, 1],
];
export function checkGradeTwo(book, pagesOfZones) {
  const { index } = book;
  assert.equal(index.sha, '79f90d0a8dcebe62', '此逐页验收数据对应二上已核对的印次');
  const names = new Map(bookPageNames(index).pages.map(p => [p.n, p]));
  const zones = new Map(pagesOfZones.map(p => [p.page, p]));
  const report = checkZonePages({ ...book, names }, index.lessons, zones, { strict: true });
  assert.deepEqual(report.problems, []);
  const owners = new Map();
  for (const p of index.pages) {
    const sheet = zones.get(p.n), lookup = new Map();
    walkZones(sheet.zones, z => {
      assert.notEqual(z.kind, 'other', '印刷第' + p.printed + '页 ' + z.label);
      for (const rect of z.rows ?? []) {
        assert.ok(!lookup.has(rect.join()), '行重复归属 ' + z.id); lookup.set(rect.join(), z);
      }
    });
    if (!needsZones(sheet.kind)) { assert.equal(sheet.zones.length, 0); continue; }
    const page = p.lines.map(l => bookChrome(p, l) ? 'chrome' : lookup.get(linePermille(p, l).join()));
    assert.ok(page.every(Boolean), '漏行 ' + p.printed);
    owners.set(p.printed, page.map(z => z === 'chrome' ? z : z.role ?? z.kind));
  }
  let count = 0;
  for (const entry of reviewed.split('\n')) {
    const [printed, ...runs] = entry.split(' ');
    for (const run of runs) {
      const [kind, range] = run.split(':'), [a, b = a] = range.split('-').map(Number);
      for (let i = a; i <= b; i++) { assert.equal(owners.get(+printed)[i], kind, '印' + printed + '行' + i); count++; }
    }
  }
  assert.equal(count, 622);
  const read = e => pageText(bookPageOf(book, e), { book });
  const list = read(index.lessons.find(e => e.title === '词语表')), vocab = bookReadParts(list.pages, list.sheets, list.blocks);
  const ci = bookWordTables(index).ci;
  assert.deepEqual(vocab.map(p => p.sents), ci.rows.map(r => r.words));
  assert.equal(vocab.length, 25); assert.equal(vocab.flatMap(p => p.sents).length, 236);
  assert.equal(vocab[0].sents[0], '妈妈'); assert.equal(vocab.at(-1).sents.at(-1), '远方');
  for (const [k, part] of vocab.entries()) for (const [s, boxes] of part.says.entries()) {
    assert.equal(boxes.length, 1, part.sents[s]);
    const [x, y, x2, y2] = boxes[0];
    assert.deepEqual(readClauseAt(vocab, (x + x2) / 2, (y + y2) / 2, 0), { k, s }, part.sents[s]);
  }
  const writing = read(index.lessons.find(e => e.title === '写字表'));
  assert.equal(bookReadTexts(writing.pages, writing.blocks).flatMap(x => x.sents).length, 250);
  const gardens = index.lessons.filter(e => /^语文园地/.test(e.title));
  const spoken = [];
  for (const [i, e] of gardens.entries()) {
    const t = read(e), parts = bookReadParts(t.pages, t.sheets, t.blocks), texts = bookReadTexts(t.pages, t.blocks);
    const columns = new Map();
    for (const [k, p] of parts.entries()) {
      const [col] = p.info.label.split('第');
      columns.set(col, 1 + (columns.get(col) ?? 0));
      assert.ok(bookTarget(t.pages, t.sheets, t.blocks, p.info.label), e.title + p.info.label);
      assert.ok(partPages(t.pages, t.sheets, p).every(Boolean) && p.says.every(boxes => boxes.length), e.title + p.info.label);
      const [x, y, x2, y2] = p.says[0][0];
      assert.equal(readClauseAt(parts, (x + x2) / 2, (y + y2) / 2, 0)?.k, k, e.title + p.info.label);
    }
    assert.deepEqual([...columns.values()], gardenCounts[i], e.title);
    const byLabel = Object.fromEntries(texts.map(x => [x.label, readLessonText([x])]));
    assert.doesNotMatch(Object.values(byLabel).join(''), /本文(?:作者|根据|选自)|仅供个人|[◇◎①]/);
    spoken.push(byLabel);
    if (i === 0) assert.deepEqual([...new Set(partPages(t.pages, t.sheets, parts.find(p => p.info.label === '字词句运用第 2 题')))], ['11', '12']);
    if (i === 3) assert.deepEqual([...new Set(partPages(t.pages, t.sheets, parts.at(-1)))], ['52', '53']);
  }
  assert.match(spoken[0]['字词句运用第 1 题'], /迎上去、追上去。穿衣裳、披红袍。/);
  assert.match(spoken[0]['字词句运用第 2 题'], /开大会。$/);
  assert.match(spoken[0]['日积月累第 1 题'], /^梅花。.*王安石。墙角/);
  assert.match(spoken[4]['字词句运用第 1 题'], /好人、好客。.*银行、飞行。$/);
  assert.match(spoken[5]['日积月累第 1 题'], /《后汉书》。志当存高远。诸葛亮。/);
  assert.doesNotMatch(spoken[5]['识字加油站第 1 题'], /山峰|爆峰|（峰）/);
  assert.match(spoken[7]['口语交际第 2 题'], /认真听，判断别人讲的是哪幅图的内容。$/);
  for (const [title, count] of [['场景歌', 4], ['拍手歌', 10], ['田家四季歌', 4]]) {
    const t = read(index.lessons.find(e => e.title === title));
    assert.equal(bookReadTexts(t.pages, t.blocks).filter(x => x.no > 0).length, count, title);
  }
  console.log(`二上 ${index.pages.length} 张原页全部通过，622 个原 other 逐行核对，8 个园地 58 个播放单元，25 组 236 个词，${report.regions} 个作答区。`);
}
