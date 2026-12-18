/** 语文课本点读的坐标与分句回归。用自造字行覆盖写字表借音、竖排书签、长按和跨页，测试不依赖原书。 */
import './_check.ts';
import assert from 'node:assert/strict';
import {
  bookPick,
  bookReadParts,
  bookReadTexts,
  bookSheets,
  readClauseAt,
  readLessonText,
  readTimes,
  type BookBlock,
} from '../src/chalk/kit/book.ts';
import type { BookLine, BookPage } from '../src/schema/index.ts';

function page(n: number, text: string, vertical = false): BookPage {
  const top = 20,
    left = 100,
    z = 20;
  const chars = Array.from(text, (c, i) => {
    const x1 = left + (vertical ? 0 : i * z);
    return { c, x1, x2: x1 + z };
  });
  const line: BookLine = {
    text,
    f: 'test',
    z,
    x1: left,
    x2: chars.at(-1)!.x2,
    y1: top,
    y2: top + (vertical ? chars.length * z : z),
    chars,
  };
  return { n, w: 1000, h: 1300, printed: n, lines: [line] };
}
function paragraph(n: number, text: string): BookBlock {
  return { kind: 'para', no: n, refs: [{ n, i: 0 }], text };
}
const marks = (text: string) => Array.from(text, (c, i) => ({ text: c, begin_time: i * 100, end_time: (i + 1) * 100 }));

// 可念的字相距超过六字，前面还有同形字。先借读音再切播放单元，逐字定位也应只用得到读音的那些字。
{
  const a = page(1, '河星云月山川风雪河'),
    b = page(2, '日月星辰海天红花木');
  a.lines[0].chars.at(-1)!.say = 'hé';
  b.lines[0].chars.at(-1)!.py = 'mù';
  const pages = [a, b],
    sheets = bookSheets(pages);
  const blocks: BookBlock[] = [
    {
      kind: 'group',
      role: 'writing',
      label: '第1课',
      text: '',
      refs: [
        { n: 1, i: 0 },
        { n: 2, i: 0 },
      ],
    },
  ];
  const [part] = bookReadParts(pages, sheets, blocks);
  assert.deepEqual(part.sents, ['河', '木']);
  assert.equal(readClauseAt([part], 110, 30), null);
  assert.deepEqual(readClauseAt([part], 270, 30), { k: 0, s: 0 });
  assert.deepEqual(readClauseAt([part], 270, sheets[1].top + 30), { k: 0, s: 1 });
}

// 竖排里左右边相同，整列分字；按在标点上不能选到上一字。照片提供字框时仍使用原字框。
{
  const pages = [page(1, '春风，秋雨。', true)],
    sheets = bookSheets(pages);
  const pick = (y: number) => bookPick(pages, sheets, 110, y);
  assert.equal(pick(30)?.c, '春');
  assert.deepEqual(pick(50), { c: '风', box: [100, 40, 120, 60] });
  assert.equal(pick(70), null);
  assert.equal(pick(110)?.c, '雨');
  const parts = bookReadParts(pages, sheets, [paragraph(1, '春风，秋雨。')]);
  assert.deepEqual(readClauseAt(parts, 110, 110), { k: 0, s: 1 });
  assert.deepEqual(parts[0].says, [[[100, 20, 120, 80]], [[100, 80, 120, 140]]]);
  Object.assign(pages[0].lines[0].chars[1], { y1: 46, y2: 62 });
  assert.deepEqual(pick(52)?.box, [100, 46, 120, 62]);
}

// 逗号和省略号没有自己的配音时间，不能留下可点击的空段，也不能把下一句的起点提前。
{
  const raw = ['……', '……“走吧！”，他笑道。', '图案有、、、。快看！'];
  const pages = raw.map((text, i) => page(i + 1, text));
  const blocks = raw.map((text, i) => paragraph(i + 1, text));
  const texts = bookReadTexts(pages, blocks);
  assert.deepEqual(
    texts.map((t) => [t.no, t.sents]),
    [
      [2, ['……“走吧！”，', '他笑道。']],
      [3, ['图案有、、、。', '快看！']],
    ],
  );
  const audio = readLessonText(texts);
  assert.equal(audio, raw.slice(1).join('\n'));
  const timing = readTimes(texts, marks(audio), pages);
  assert.deepEqual(
    timing.times,
    [
      ['走', '他'],
      ['图', '快'],
    ].map((row) => row.map((c) => audio.indexOf(c) * 100)),
  );
}
console.log('写字表跨页定位、竖排分字与纯标点段的点读回归通过');
