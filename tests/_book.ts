/**
 * 测试用的一本小书(照人教统编版排法造的,字是编的):PDF 第 1 页是目录;印刷页码 = PDF 页 − 1,印在页脚。
 *   《小鱼吹泡泡》1–2 页:正文带拼音(自造编码:jJng = jǐng),第 1 段一行、第 2 段从第 1 页底跨到第 2 页顶,后面是认字栏;
 *   《古诗两首》3–4 页,下面两首各一页;语文园地一 5–7 页,按栏目分(第 7 页空着);识字表在最后。
 * tests/textbook.test.ts、tests/board-page.test.ts 用。真的 PDF(pdf.js 读文字层)走 scripts/probe-book.mjs,拿家长放的教材跑
 */
import { bookLesson, type LessonBook } from '../src/board/lesson-fit.ts';
import { bookSlateParts } from '../src/runtime/context/board-pack.ts';
import { zoneBlocks, type BookBlock } from '../src/chalk/index.ts';
import { PINYIN_TONES, buildBookIndex } from '../src/memory/textbook-index.ts';
import { ruleLessonZones, ruleZones } from '../src/memory/textbook-zones-rules.ts';
import { pickZones, type BookIndex, type BookLayout, type BookPage, type PdfItem, type PdfPage } from '../src/schema/index.ts';

const W = 520, H = 736;
export { W, H };
// 带调的韵母 → 自造字体的大写字母(PINYIN_TONES 反过来)
const ENC = Object.fromEntries(Object.entries(PINYIN_TONES).map(([k, v]) => [v, k]));
const enc = (py: string): string => Array.from(py).map((c) => ENC[c] ?? c).join('');

/** 一行字:一个字一段(真 PDF 也有几个字一段的,见 splitItem 那条);py 给了就在每个字头上印拼音 */
function line(text: string, x: number, y: number, z: number, f: string, py?: string[]): PdfItem[] {
  const out: PdfItem[] = [];
  Array.from(text).forEach((c, k) => {
    const cx = x + k * z;
    out.push({ s: c, f, x: cx, y, z, w: z });
    const p = py?.[k];
    if (p) { const w = p.length * z * 0.3; out.push({ s: enc(p), f: 'py', x: cx + z / 2 - w / 2, y: y - z, z: z * 0.55, w }); }
  });
  return out;
}
const foot = (printed: number): PdfItem => ({ s: String(printed), f: 'num', x: printed % 2 ? 474 : 51, y: H - 49, z: 12, w: 14 });
const page = (n: number, items: PdfItem[]): PdfPage => ({ n, w: W, h: H, items: [...items, foot(n - 1)] });
const entry = (no: string, title: string, at: number, y: number, x = 56): PdfItem[] => [
  ...(no ? [{ s: no, f: 'toc', x, y, z: 14, w: 14 * 0.55 * no.length }] : []),
  { s: title, f: 'toc', x: x + 26, y, z: 14, w: 14 * Array.from(title).length },
  // 点线比字高 4 个点(真目录就这样)
  { s: '..........', f: 'toc', x: x + 30 + 14 * Array.from(title).length, y: y - 4, z: 14, w: 60 },
  { s: String(at), f: 'toc', x: 228, y, z: 14, w: 14 },
];

const toc: PdfPage = { n: 1, w: W, h: H, items: [
  { s: '目录', f: 'toc', x: 230, y: 40, z: 20, w: 40 },
  { s: '第一单元·阅读', f: 'toc', x: 54, y: 200, z: 14, w: 98 },
  ...entry('1', '小鱼吹泡泡', 1, 230),
  ...entry('2', '古诗两首', 3, 256),
  ...entry('', '静夜思', 3, 282, 80),
  ...entry('', '春晓', 4, 308, 80),
  ...entry('◎', '语文园地一', 5, 334),
  ...entry('', '识字表', 8, 380, 30),
] };
const B = 'body';
export const pages: PdfPage[] = [
  toc,
  page(2, [
    { s: '第一单元·阅读', f: 'hdr', x: 28, y: 30, z: 16, w: 112 },
    ...line('小鱼吹泡泡', 200, 100, 27.5, 'title', ['xiǎo', 'yú', 'chuī', 'pào', 'pao']),
    // 第 1 段:缩进两个字
    ...line('小鱼在水里吹泡泡。', 100, 183, 18, B, ['xiǎo', 'yú', 'zài', 'shuǐ', 'lǐ', 'chuī', 'pào', 'pao']),
    // 第 2 段:缩进起头,下一行顶格,跨到下一页
    ...line('小鱼说：“泡泡圆圆的，像一个个', 100, 223, 18, B, ['xiǎo', 'yú', 'shuō']),
    ...line('小月亮，飞到天上去。泡泡飞呀', 58, 263, 18, B),
  ]),
  page(3, [
    ...line('飞，飞进了井沿边的小花园。”', 58, 69, 18, B, [undefined, undefined, undefined, undefined, undefined, 'jǐng', 'yán'] as string[]),
    // 第 3 段
    ...line('小鸟听了，也来吹泡泡。', 100, 109, 18, B, ['xiǎo', 'niǎo']),
    // 认字栏:隔开一大截
    ...line('泡圆像井沿', 163, 200, 18, B, ['pào', 'yuán', 'xiàng', 'jǐng', 'yán']),
    ...line('读一读，说一说小鱼的泡泡像什么。', 94, 300, 16, 'q'),
  ]),
  page(4, [
    ...line('古诗两首', 239, 115, 27.5, 'title'),
    ...line('静夜思', 223, 200, 24, 'title'),
    ...line('床前明月光，', 210, 310, 21, B),
    ...line('疑是地上霜。', 210, 354, 21, B),
  ]),
  page(5, [...line('春晓', 223, 200, 24, 'title'), ...line('春眠不觉晓，', 210, 310, 21, B), ...line('处处闻啼鸟。', 210, 354, 21, B)]),
  page(6, [
    ...line('语文园地一', 215, 64, 18, 'h1'),
    ...line('识字加油站', 61, 130, 16, 'sec'),
    ...line('小鱼小鸟小花', 122, 208, 16, 'g', ['xiǎo', 'yú', 'xiǎo', 'niǎo', 'xiǎo', 'huā']),
    ...line('字词句运用', 61, 477, 16, 'sec'),
    ...line('圆圆的泡泡像什么？', 74, 518, 16, 'g'),
  ]),
  page(7, [...line('日积月累', 86, 455, 16, 'sec'), ...line('◎月亮弯弯像小船。', 93, 519, 14, 'g')]),
  page(8, []),
  page(9, [...line('识字表', 200, 60, 20, 'h1')]),
];


/** 这本小书的索引(文件名「语文一年级下册.pdf」) */
export const bookIndexOf = (): BookIndex => buildBookIndex(pages, { file: '语文一年级下册.pdf', sha: 'abc', title: '语文一年级下册' });

/** 同名园地与同页双诗。两首诗、旁注和认字栏共用一张纸，检验朗读取到的实际字行。 */
export function tongbianSample(title: string, sha: string): BookIndex {
  const row = (s: string, p: number, y: number, x?: number) => entry('', s, p, y, x).map((item) => item.s === String(p) ? { ...item, x: 365 } : item);
  const raw = [
    { n: 1, w: W, h: H, items: [
      ...line('第一单元', 45, 70, 14, 'toc'),
      ...row('.1*.古诗两首', 1, 100), ...row('...山路', 1, 130, 84), ...row('...春雨', 1, 160, 84),
      ...row('.◎.语文园地', 2, 190), ...line('第二单元', 45, 230, 14, 'toc'),
      ...row('.◎.语文园地', 3, 260), ...row('识字表', 4, 290, 30), ...row('词语表', 6, 320, 30),
    ] },
    page(2, [
      ...line('1古诗两首', 120, 50, 21, 'title'), ...line('山路', 145, 110, 18, 'title'),
      ...line('[唐]林青', 145, 140, 12, 'author'), ...line('石径绕山来，', 95, 177, 18, 'verse'),
      ...line('注释', 335, 180, 10, 'note'), ...line('松间开紫花。', 95, 207, 18, 'verse'),
      ...line('春雨', 145, 405, 18, 'title'), ...line('[宋]方禾', 145, 435, 12, 'author'),
      ...line('细雨过南墙，', 95, 475, 18, 'verse'), ...line('①〔南墙〕南边的墙。', 335, 486, 10, 'note'),
      ...line('新芽满小塘。', 95, 507, 18, 'verse'), ...line('墙塘', 148, 578, 18, 'verse', ['qiáng', 'táng']),
    ]),
    page(3, [...line('语文园地', 140, 90, 21, 'title'), ...line('字词句运用', 50, 130, 16, 'section'),
      ...line('比较每组词的意思。', 65, 180, 16, 'prompt'),
      ...line('推开', 80, 215, 16, 'body'), ...line('拿起', 210, 215, 16, 'body'),
      ...line('合上', 80, 248, 16, 'body'), ...line('放下', 210, 248, 16, 'body'),
      ...line('读一读，试着说一句。', 65, 300, 16, 'prompt'),
      ...line('◇风从河面来。', 75, 345, 16, 'body'), ...line('◇雨往河里落。', 75, 390, 16, 'body'),
      ...line('书写提示', 50, 445, 16, 'section'), ...line('写稳。', 80, 480, 16, 'body')]),
    page(4, line('语文园地', 140, 90, 21, 'title')),
    page(5, [...line('识字表', 140, 90, 21, 'title'), ...line('阅读', 52, 135, 14, 'heading'),
      ...line('1教花', 60, 178, 18, 'chars', ['', 'jiāo', 'huā']),
      ...line('叶', 78, 212, 18, 'chars', ['yè']),
      ...line('2教', 60, 260, 18, 'chars', ['', 'jiào'])]),
    page(6, [...line('种', 78, 90, 18, 'chars', ['zhǒng']), ...line('（共五个字）', 60, 140, 12, 'note')]),
    page(7, [...line('词语表', 140, 90, 21, 'title'), ...line('阅读', 52, 135, 14, 'heading'),
      ...line('1春雨', 60, 178, 16, 'words'), ...line('小石桥', 124, 178, 16, 'words')]),
    page(8, [...line('四面八方', 76, 90, 16, 'words'), ...line('2学校', 60, 135, 16, 'words'),
      ...line('（共4个词）', 230, 180, 12, 'note')]),
  ];
  return buildBookIndex(raw, { title, file: title + '.pdf', sha });
}

/** 一册当课本做底(src/board/lesson-fit.ts 的 LessonBook):分块照规则出,vault 里没有改好的 */
export const lessonBookOf = (file: string, index: BookIndex): LessonBook => ({ file, index, zones: { rules: Object.fromEntries(ruleZones(index).map((z) => [z.page, z])), vault: {} } });

/** 这几页当一课:规则出分块、再读回来的块(运行时看到的就是这个) */
export const blocksOf = (ps: readonly BookPage[], layout: BookLayout = 'prose'): BookBlock[] => zoneBlocks(ps, ruleLessonZones(ps, layout), layout);

/** 给老师看的课本(board-pack 的 bookSlateParts):这一课照规则出的分块 */
export const bookSlate = (index: BookIndex, name: string | null, last?: string | null): { show: string; text: string[] } => {
  const at = bookLesson(index, name)!;
  return bookSlateParts(index, at, pickZones(lessonBookOf(index.file, index).zones, at.pages.map((p) => p.n)).pages, last);
};
