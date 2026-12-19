/** 数学整题播放。用散排分数、图标和同行多题验证读法与高亮，不需要教材原件。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { bookReadParts, bookSheets, readClauseAt, zoneBlocks, type BookBlock } from '../src/chalk/kit/book.ts';
import { ZonePageSchema, zonePageProblems, zonesKidPage, zonesReviewPage, type BookLine, type BookPage, type ZonePage } from '../src/schema/index.ts';

function lesson(texts: string[], subs: { at: number[]; label: string; say?: string }[]) {
  const lines: BookLine[] = texts.map((text, i) => ({
    text, f: 'test', z: 10, x1: 20, x2: 20 + text.length * 10, y1: 20 + 30 * i, y2: 30 + 30 * i,
    chars: Array.from(text, (c, j) => ({ c, x1: 20 + 10 * j, x2: 30 + 10 * j })),
  }));
  const pages: BookPage[] = [{ n: 1, w: 1000, h: 1300, printed: 1, lines }];
  const ref = (i: number) => ({ n: 1, i });
  const blocks: BookBlock[] = [{ kind: 'problem', label: '第 1 题', text: texts[0], refs: [ref(0)], kids: subs.length }];
  for (const { at, label, say } of subs) blocks.push({ kind: 'sub', label, say, text: '', refs: at.map(ref) });
  return bookReadParts(pages, bookSheets(pages), blocks, 'math');
}

{
  const parts = lesson(['1填一填。', '31', '+=', '55', '3○5', '□□，□，□，□，□。完成后检查。'], [
    { at: [1, 2, 3], label: '五分之三加五分之一等于□' },
    { at: [4], label: '3○5' },
    { at: [5], label: '填数' },
  ]);
  const { sents, says } = parts[0];
  assert.deepEqual(sents.slice(0, 3), ['填一填。', '五分之三加五分之一等于方框。', '3圆圈5。']);
  assert.deepEqual(says[0], [[30, 20, 70, 30]]);
  assert.deepEqual(says[1], [[20, 50, 40, 60], [20, 80, 40, 90], [20, 110, 40, 120]]);
  assert.deepEqual(says[2], [[20, 140, 50, 150]]);
  assert.ok(says.every(s => s.length));
  assert.deepEqual(says.at(-1), [[130, 170, 190, 180]]);
  assert.deepEqual(readClauseAt(parts, 25, 115, 0), { k: 0, s: 1 });
}
{
  const parts = lesson(['1比较大小。', '3○4。4○5。', '如果++=6，', '那么=（）。', '40120'], [
    { at: [1], label: '逐式读' },
    { at: [2, 3], label: '填数', say: '如果圆加圆加圆等于6，那么圆等于几？' },
    { at: [4], label: '数字卡片', say: '比较40和120。' },
  ]);
  const { sents, says } = parts[0];
  assert.deepEqual(sents, ['比较大小。', '3圆圈4。', '4圆圈5。', '如果圆加圆加圆等于6，', '那么圆等于几？', '比较40和120。']);
  assert.deepEqual(says[1], [[20, 50, 60, 60]]);
  assert.deepEqual(says[2], [[60, 50, 100, 60]]);
  assert.deepEqual(says[3], [[20, 80, 90, 90], [20, 110, 80, 120]]);
  assert.deepEqual(says.at(-1), [[20, 140, 70, 150]]);
  assert.equal(lesson(['1估一估。', '326÷4≈□'], [{ at: [1], label: '326÷4≈□' }])[0].sents[1], '326除以4约等于方框。');
}
{
  assert.deepEqual(lesson(['1一共有多少个△？'], [])[0].sents, ['一共有多少个三角形？']);
  const sub = (say: string) => lesson(['1看图。', '='], [{ at: [1], label: '小鸟', say }])[0].sents;
  assert.deepEqual(sub('飞走几只小鸟？'), ['看图。', '飞走几只小鸟？']);
  assert.deepEqual(sub('写算式。'), ['看图。']);
}

// 题区的原行按行交错，朗读按列。图中的人名和对白要同时亮起，不能读出旁边的答案。
{
  const labels = ['1左边', '右边', '有几人？', '有几本书？', '小花', '我有3本。', '答：3本。'];
  const lines = labels.map((text, i) => ({
    text, f: 'test', z: 10, x1: 10, x2: 10 + text.length * 10, y1: 20 + 30 * i, y2: 30 + 30 * i,
    chars: Array.from(text, (c, j) => ({ c, x1: 10 + 10 * j, x2: 20 + 10 * j })),
  }));
  const pages: BookPage[] = [{ n: 1, w: 1000, h: 1000, printed: 1, lines }];
  const rows = lines.map(l => [l.x1, l.y1, l.x2, l.y2]);
  const sheet = ZonePageSchema.parse({ page: 1, zones: [{
    id: '1-1', kind: 'example', label: '例1', box: [0, 0, 200, 240], rows: rows.slice(0, 4),
    mathRead: [{ rows: [0, 2] }, { rows: [1, 3] }],
    children: [
      { id: '1-1.1', kind: 'figure', label: '读书', box: [0, 130, 200, 190], rows: [rows[4]],
        mathRead: [{ rows: [0, 1], say: '小花有3本。' }],
        children: [{ id: '1-1.1.1', kind: 'bubble', label: '对白', box: [0, 160, 200, 190], rows: [rows[5]] }] },
      { id: '1-1.2', kind: 'table', label: '解答', box: [0, 190, 200, 225], rows: [rows[6]] },
    ],
  }] });
  assert.deepEqual(zonePageProblems(sheet), []);
  for (const view of [sheet, zonesKidPage(sheet), zonesReviewPage(sheet)]) {
    const blocks = zoneBlocks(pages, [view], 'math');
    assert.deepEqual(blocks[0].refs.map(r => r.i), [0, 1, 2, 3]);
    const parts = bookReadParts(pages, bookSheets(pages), blocks, 'math');
    assert.deepEqual(parts[0].sents, ['左边有几人？', '右边有几本书？', '小花有3本。']);
    assert.deepEqual(parts[0].says.map(marks => marks.map(box => box[1])), [[20, 80], [50, 110], [140, 170]]);
    for (const [s, marks] of parts[0].says.entries()) for (const [x, y, u, v] of marks)
      assert.deepEqual(readClauseAt(parts, (x + u) / 2, (y + v) / 2, 0), { k: 0, s });
  }
  assert.ok(zoneBlocks(pages, [sheet], 'prose').every(b => !b.mathRead));
  for (const bad of [[0, 0, 1, 2], [0, 1, 2], [0, 1, 2, 4]]) {
    const copy: ZonePage = structuredClone(sheet);
    copy.zones[0].mathRead = [{ rows: bad }];
    assert.match(zonePageProblems(copy).join(''), /数学点读/);
  }
  const lost = structuredClone(sheet);
  lost.zones[0].rows![1] = [500, 500, 600, 550];
  assert.equal(zoneBlocks(pages, [lost], 'math')[0].mathRead, undefined);
}
