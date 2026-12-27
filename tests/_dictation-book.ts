/** 听写用的课本索引样本，保留书后两张表的字距、栏名和分页。 */
import { BOOK_INDEX_VERSION, type BookIndex, type BookLesson, type BookLine, type BookPage } from '../src/schema/index.ts';

/** 一行:words 是一组一组挨着的字,组和组之间空 gap;lead = 行首的编号(和第一组之间空 lead 那么多) */
export function line(y: number, x: number, z: number, words: string[], gap = z, lead?: string): BookLine {
  const chars: BookLine['chars'] = [];
  let cx = x;
  if (lead) { for (const c of lead) { chars.push({ c, x1: cx, x2: cx + z / 2 }); cx += z / 2; } cx += z * 0.8; }
  words.forEach((w, k) => {
    if (k) cx += gap;
    for (const c of w) { chars.push({ c, x1: cx, x2: cx + z }); cx += z; }
  });
  return { text: chars.map((c) => c.c).join(''), x1: x, x2: cx, y1: y - z, y2: y, z, f: 'f', chars };
}
const page = (n: number, printed: number, lines: BookLine[]): BookPage => ({ n, printed, w: 520, h: 736, lines });
const lesson = (title: string, unit: string | null, no: string | null, kind: BookLesson['kind'], pages: [number, number]): BookLesson => ({ title, unit, no, kind, from: pages[0] - 1, to: pages[1] - 1, pages });

export const dictationBook: BookIndex = {
  v: BOOK_INDEX_VERSION, file: '语文二年级上册.pdf', sha: 'x', title: '语文二年级上册', layout: 'prose', toc: [1], problems: [],
  lessons: [
    lesson('小鱼吹泡泡', '第一单元·阅读', '1', 'lesson', [2, 3]),
    lesson('古诗两首', '第一单元·阅读', '2', 'lesson', [4, 5]),
    lesson('语文园地一', null, null, 'garden', [6, 7]),
    lesson('场景歌', '第二单元·识字', '1', 'lesson', [8, 9]),
    lesson('写字表', null, null, 'other', [20, 20]),
    lesson('词语表', null, null, 'other', [21, 22]),
  ],
  pages: [
    page(20, 19, [
      line(40, 200, 24, ['写字表'], 0),
      line(80, 86, 14, ['阅读'], 0),
      line(110, 86, 18, ['两', '条', '哪', '宽'], 9, '1'),
      line(140, 86, 18, ['如', '果', '已'], 9, '2'),
      // 园地的字印在「语文园地一」右边,行高一点,读出来在它前面
      line(168, 172, 18, ['转', '夹'], 9),
      line(166, 91, 12, ['语文园地一'], 0),
      line(200, 86, 14, ['识字'], 0),
      line(230, 86, 18, ['处', '块'], 9, '1'),
      line(700, 250, 12, ['19'], 0),
    ]),
    page(21, 20, [
      line(40, 200, 24, ['词语表'], 0),
      line(80, 64, 14, ['阅读'], 0),
      line(110, 64, 16, ['妈妈', '他们', '四海为家'], 16, '1'),
      // 一行放不下:接着的一行缩进、没有编号
      line(140, 88, 16, ['过去', '孩子']),
      line(170, 64, 16, ['如果', '已经'], 16, '2'),
    ]),
    page(22, 21, [
      line(80, 64, 14, ['识字'], 0),
      line(110, 64, 16, ['树叶', '飞鸟', '花园', '叶子', '红领巾'], 16, '1'),
      line(140, 200, 14, ['（共10个词）'], 0),
      line(700, 250, 12, ['21'], 0),
    ]),
  ],
};
