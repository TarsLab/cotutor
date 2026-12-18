/** 用自制的扫描页验英语课本。单元名、插图与换行的英文句子须在老师和孩子两端指向同一处。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { buildBookIndex, jsonDigest, materializePack, parseZonePack } from '../src/lib/textbook.ts';
import { zonesKidPage, type ZonePack } from '../src/schema/index.ts';
import { bookReadParts, bookReadTexts, bookSayZones, bookSheets, bookTeacherLines, findLesson,
  readClauseAt, readLessonText, sayZoneAt, zoneBlocks } from '../src/chalk/index.ts';
import { bookSlateParts } from '../src/runtime/context/board-pack.ts';

const base = buildBookIndex([1, 2].map(n => ({ n, w: 1000, h: 1000, items: [] })),
  { file: '英语-科学探险.pdf', sha: '123', title: '英语-科学探险' });
assert.equal(base.layout, 'english');
assert.equal(base.problems.length, 3);
base.problems.push('其他提醒');
function line(text: string, y: number) {
  return { text, f: 'English', z: 32, x1: 100, x2: 100 + text.length * 20, y1: y, y2: y + 40,
    chars: [...text].map((_, i) => ({ x1: 100 + i * 20, x2: 120 + i * 20 })) };
}
const content: ZonePack['content'] = {
  source: { sha256: 'a'.repeat(64), bytes: 123, pages: 2 }, extractor: base.v, revision: 1, layout: base.layout, toc: [],
  lessons: [{ title: 'Unit 2 In class!', from: 8, to: 9, pages: [1, 2], unit: null, no: null, kind: 'lesson' }],
  pages: base.pages.map(p => ({
    page: p.n, printed: p.n + 7, name: String(p.n + 7), kind: '正文', base: jsonDigest(p),
    lines: [line('Listen.', 100), line('There are 12', 200), line('red pens.', 300)],
    zones: [{ id: p.n + '-1', kind: 'problem', label: '第 ' + p.n + ' 题', rows: [], box: [0, 0, 900, 900],
      teacher: { note: '教师提示' + p.n }, children: [
        { id: p.n + '-1.1', kind: 'sub', label: '指令', say: 'Listen.', box: [100, 100, 240, 140], rows: [[100, 100, 240, 140]] },
        { id: p.n + '-1.2', kind: 'sub', label: '第一句', say: 'There are twelve red pens.', box: [100, 200, 340, 340],
          rows: [[100, 200, 340, 240], [100, 300, 280, 340]] },
        { id: p.n + '-1.3', kind: 'figure', label: '插图', say: 'pen', box: [100, 400, 400, 600], rows: [] },
      ] }],
  })),
};
const { index, pages } = materializePack(parseZonePack(JSON.stringify({ v: 4, sha256: jsonDigest(content), content })), base);
assert.deepEqual(index.problems, ['其他提醒']);
const unit = index.lessons[0];
const lessons = [{ ...unit, title: 'Unit 12 In the park' }, unit];
for (const query of ['Unit 2', 'u2', '第 2 单元', '第二单元', 'In Class', 'unit 2 in class!']) assert.equal(findLesson(lessons, query), unit, query);
assert.equal(findLesson(lessons, 'Unit 1'), null);
assert.equal(findLesson(lessons, '第十二单元'), lessons[0]);
const visible = pages.map(zonesKidPage);
assert.doesNotMatch(JSON.stringify(visible), /教师提示/);
const sheets = bookSheets(index.pages);
const kid = zoneBlocks(index.pages, visible, index.layout);
const teacher = zoneBlocks(index.pages, pages, index.layout);
const texts = bookReadTexts(index.pages, kid, index.layout);
assert.deepEqual(texts, bookReadTexts(index.pages, teacher, index.layout));
assert.equal(readLessonText(texts), ['Listen. There are twelve red pens.', 'Listen. There are twelve red pens.'].join('\n'));
assert.equal(readLessonText([{ ...texts[0], sents: ['Listen.', 'bag', 'box', 'pen'] }]), 'Listen. bag, box, pen');
const parts = bookReadParts(index.pages, sheets, kid, index.layout);
assert.equal(parts.length, 2);
assert.equal(parts[0].info.lang, 'en');
for (const y of [220, 320]) assert.deepEqual(readClauseAt(parts, 120, y), { k: 0, s: 1 });
assert.equal(readClauseAt(parts, 120, 270), null);
assert.equal(readClauseAt(parts, 120, 500), null);
assert.equal(sayZoneAt(bookSayZones(index.pages, sheets, visible), 120, 500)?.id, '1-1.3');
const notes = bookTeacherLines(index.pages, sheets, teacher, [[0, 10, 1000, 800]]).join('\n');
assert.match(notes, /教师提示1/);
assert.doesNotMatch(notes, /教师提示2/);
const slate = bookSlateParts(index, { title: unit.title, pages: index.pages }, pages);
assert.match(slate.text.join('\n'), /—— 第 9 页 ——\n〔第 2 题〕/);
console.log('英语单元、扫描页、教师提示、跨行点读和插图通过');
