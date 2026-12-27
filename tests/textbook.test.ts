/**
 * 课本(src/memory/textbook-index.ts 读 PDF 的文字,src/chalk/kit/book.ts 找位置、画法「课本」)。
 * 用的是照人教统编版排法造的一本小书(字是编的,不放真教材的文字):
 *   PDF 第 1 页是目录;印刷页码 = PDF 页 − 1,页码印在页脚;
 *   《小鱼吹泡泡》1–2 页:正文带拼音(自造编码:jJng = jǐng),第 1 段一行、第 2 段从第 1 页底跨到第 2 页顶,后面是认字栏;
 *   《古诗两首》3–4 页,下面两首各一页;语文园地一 5–7 页,按栏目分(第 7 页空着);识字表在最后。
 * 数学(2026-11-15)用 tests/_math-book.ts 照人教版数学排的那本:目录没有点线、单元下面的小节和课题从页里读、例题、栏目和题。
 * 科学(2026-11-24)用 tests/_science-book.ts 照广东版科学排的那本:Unicode 拼音、目录的「/ 页码」和带页码的单元、栏目下面分段。
 */
import { BOOK_MAX_PAGES, BOOK_STANDARD_PAGES, bookCut, bookFind, bookFrame, bookPages, bookPick, bookReadParts, bookReadTexts, mathSay, readClauseAt, readTitleAt, bookRows, bookSheets, bookTarget, bookView, findLesson, lessonName, readLessonText, readSentences, readTimes } from '../src/chalk/index.ts';
import { spacedText, withPinyin, type BookLine, type BookPage } from '../src/schema/index.ts';
import { bookLesson, fitActs, lessonOpen, tocEntries } from '../src/board/lesson-fit.ts';
import { lessonInit } from '../src/board/lesson.ts';
import { buildBookIndex, decodePinyin, pageLines, printedOf } from '../src/memory/textbook-index.ts';
import { pickBook } from '../src/memory/textbook-pdf.ts';
import { H, W, blocksOf, bookSlate, lessonBookOf, pages } from './_book.ts';
import { MW, mathIndexOf, mathPages } from './_math-book.ts';
import { scienceIndexOf } from './_science-book.ts';
import { check, done } from './_check.ts';

// ---- 拼音 ----
check('自造编码的拼音:一个大写字母 = 带调的韵母', decodePinyin('jJng') === 'jǐng' && decodePinyin('lC') === 'lǜ' && decodePinyin('lV') === 'lǚ' && decodePinyin('zuH') === 'zuò' && decodePinyin('shuT') === 'shuō');
check('已经是标准带调字母的原样收;表里没有的大写字母不猜', decodePinyin('jǐng') === 'jǐng' && decodePinyin('xZ') === null);
const p2 = pageLines(pages[1]);
const first = p2.find((l) => l.text === '小鱼在水里吹泡泡。');
check('拼音配给下面中心对得上的那个字;标点不配', first?.chars.map((c) => c.py ?? '_').join(' ') === 'xiǎo yú zài shuǐ lǐ chuī pào pao _', JSON.stringify(first?.chars));
check('拼音不单成一行;页眉、标题各是一行', !p2.some((l) => /[a-z]/.test(l.text)) && p2[0].text === '第一单元·阅读' && p2.some((l) => l.text === '小鱼吹泡泡' && l.chars[0].py === 'xiǎo'));
const split = pageLines({ n: 1, w: W, h: H, items: [{ s: '。 小', f: 'body', x: 100, y: 100, z: 18, w: 39 }] });
check('几个字一段的(「。 小」):照字宽拆开,空格占剩下的', split[0]?.text === '。小' && Math.abs(split[0].chars[1].x1 - 121) < 0.5, JSON.stringify(split));
// 着重号(人教的 KentenGeneric,3.5 号的「3」,印在字下面)、一行里隔开的词(「灌溉田地  发动机器」)
const dotted = pageLines({ n: 1, w: W, h: H, items: [
  { s: '披着衣裳', f: 'FZKTRJK--GBK1-0', x: 100, y: 200, z: 16, w: 64 },
  { s: '鼓着眼睛', f: 'FZKTRJK--GBK1-0', x: 196, y: 200, z: 16, w: 64 },
  { s: '3', f: 'KentenGeneric', x: 106, y: 207, z: 3.5, w: 2 },
  { s: '3', f: 'KentenGeneric', x: 202, y: 207, z: 3.5, w: 2 },
] });
check('着重号不成行,记到正上方那个字上', dotted.length === 1 && dotted[0].text === '披着衣裳鼓着眼睛' && dotted[0].chars.filter((c) => c.dot).map((c) => c.c).join('') === '披鼓', JSON.stringify(dotted));
check('一行里空开一个字宽以上的记在后一个字上;spacedText 留空格、念的时候换顿号', dotted[0]?.chars.filter((c) => c.sp).map((c) => c.c).join('') === '鼓' && spacedText(dotted[0]) === '披着衣裳 鼓着眼睛' && spacedText(dotted[0], '、') === '披着衣裳、鼓着眼睛' && withPinyin(dotted[0]) === '披着衣裳 鼓着眼睛');

// ---- 目录与页码 ----
const ix = buildBookIndex(pages, { file: '语文一年级下册.pdf', sha: 'abc', title: '语文一年级下册' });
check('目录在第 1 页;页脚的页码都读到了', ix.toc.join() === '1' && ix.pages[1].printed === 1 && ix.pages[2].printed === 2 && ix.pages[0].printed === null);
const L = (t: string) => ix.lessons.find((l) => l.title === t);
check('目录:编号、单元、印的页码 → PDF 页;止于下一课的前一页', L('小鱼吹泡泡')?.no === '1' && L('小鱼吹泡泡')?.unit === '第一单元·阅读' && L('小鱼吹泡泡')?.from === 1 && L('小鱼吹泡泡')?.to === 2 && L('小鱼吹泡泡')?.pages.join() === '2,3', JSON.stringify(ix.lessons));
check('点线比字高几个点也认;没编号、缩进的是上一课下面的一首,上一课一直到下一课', L('静夜思')?.parent === '古诗两首' && L('静夜思')?.pages.join() === '4,4' && L('春晓')?.pages.join() === '5,5' && L('古诗两首')?.pages.join() === '4,5');
check('◎ 开头的是语文园地;不缩进、没编号的是附录', L('语文园地一')?.kind === 'garden' && L('语文园地一')?.pages.join() === '6,8' && L('识字表')?.kind === 'other' && L('识字表')?.pages.join() === '9,9');
check('读得好的一册没有问题;文件名不带「数学」是课文的分法', ix.problems.length === 0 && ix.layout === 'prose', JSON.stringify(ix.problems));
const scanned = buildBookIndex([1, 2, 3].map((n) => ({ n, w: W, h: H, items: [] })), { file: 'x.pdf', sha: 'x', title: 'x' });
check('扫描的 PDF(没有文字层):说清读不出字,也没有页码、目录', scanned.problems.some((p) => p.includes('扫描')) && scanned.problems.some((p) => p.includes('页码')) && scanned.problems.some((p) => p.includes('目录')));
check('目录的每一项记下印在哪一行:从编号到页码(点线也算);缩进的那首从它自己的课名起', JSON.stringify(L('小鱼吹泡泡')?.toc) === JSON.stringify({ n: 1, box: [56, 213.68, 235.7, 231.68] }) && L('静夜思')?.toc?.box[0] === 106 && ix.lessons.every((l) => l.toc?.n === 1), JSON.stringify(ix.lessons.map((l) => l.toc)));
{
  // 别的出版社的目录:没有「目录」两个字、没有点线,课名左对齐、页码在右边空开一大截;正文里一行末尾带个数的不算
  const it = (s: string, x: number, y: number, z = 14) => ({ s, f: 't', x, y, z, w: Array.from(s).reduce((a, c) => a + (c.charCodeAt(0) < 0x2000 ? 0.55 : 1), 0) * z });
  const foot = (n: number) => it(String(n), 470, H - 49, 10);
  const other = buildBookIndex([
    { n: 1, w: W, h: H, items: [it('Hello 你好', 80, 200), it('2', 440, 200), it('Colours 颜色', 80, 240), it('5', 440, 240), it('Numbers 数字', 80, 280), it('8', 440, 280)] },
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ n: n + 1, w: W, h: H, items: [it(n === 4 ? '一共有几个苹果?' : '正文', 80, 200), ...(n === 4 ? [it('3', 440, 200), it('还剩几个?', 80, 240), it('2', 440, 240)] : []), foot(n)] })),
  ], { file: 'x.pdf', sha: 'x', title: '英语一年级上册' });
  check('没有「目录」两个字、没有点线的目录也认:一行末尾空开一大截是页码;正文里带数的行不当目录', other.toc.join() === '1' && other.lessons.map((l) => `${l.title}@${l.from}:${l.pages.join('-')}`).join() === 'Hello你好@2:3-5,Colours颜色@5:6-8,Numbers数字@8:9-9' && other.lessons.every((l) => l.toc?.n === 1), JSON.stringify(other.lessons));
  // 目录页自己印 2,单元导入没印页码,正文第一课也从 2 开始。
  const science = buildBookIndex([
    { n: 1, w: W, h: H, items: [it('第一单元看一看', 60, 80), it('1.小草', 60, 160), it('2', 440, 160),
      it('2.小树', 60, 200), it('3', 440, 200), it('单元小结', 60, 240), it('4', 440, 240), foot(2)] },
    { n: 2, w: W, h: H, items: [it('第一单元', 100, 80), it('看一看', 100, 120)] },
    ...[2, 3, 4].map((n) => ({ n: n + 1, w: W, h: H, items: [it('观察', 80, 200), foot(n)] })),
  ], { file: 'science.pdf', sha: 'ocr', title: '科学' });
  check('目录与正文重编号:课名去掉点号编号,页段避开目录,无页码的单元导入单列',
    science.lessons.map((l) => [l.title, l.no, ...l.pages].join(':')).join('|') === '第一单元看一看::2:2|小草:1:3:3|小树:2:4:4|第一单元看一看的单元小结::5:5',
    JSON.stringify(science.lessons));
}
{
  // 统编语文有两个「古诗二首」(第 7 课、第 18 课)
  const twin = (no: string, from: number) => ({ title: '古诗二首', unit: null, no, kind: 'lesson' as const, from, to: from + 1, pages: [from, from + 1] as [number, number] });
  const ls = [twin('7', 39), twin('18', 81)];
  check('一样的课名:写了编号照编号找,没写是第一个;页上的名字带编号', findLesson(ls, '18 古诗二首')?.from === 81 && findLesson(ls, '古诗二首')?.from === 39 && lessonName(ls, ls[1]) === '18 古诗二首' && lessonName(ix.lessons, L('小鱼吹泡泡')!) === '小鱼吹泡泡');
}
check('找一课:课名、带编号、带书名号、只写一半', findLesson(ix.lessons, '小鱼吹泡泡')?.title === '小鱼吹泡泡' && findLesson(ix.lessons, '1 小鱼吹泡泡')?.title === '小鱼吹泡泡' && findLesson(ix.lessons, '《静夜思》')?.title === '静夜思' && findLesson(ix.lessons, '园地一')?.title === '语文园地一' && findLesson(ix.lessons, '坐井观天') === null);

// ---- 一课的结构 ----
const lp = (t: string) => { const l = L(t)!; return ix.pages.filter((p) => p.n >= l.pages[0] && p.n <= l.pages[1]); };
const fish = lp('小鱼吹泡泡');
const blocks = blocksOf(fish);
const paras = blocks.filter((b) => b.kind === 'para');
check('课文按缩进分段:第 2 段跨到下一页接着(下一页第一行顶格)', paras.length === 3 && paras[1].text === '小鱼说：“泡泡圆圆的，像一个个小月亮，飞到天上去。泡泡飞呀飞，飞进了井沿边的小花园。”' && paras[1].refs.map((r) => r.n).join() === '2,2,3', JSON.stringify(paras.map((p) => p.text)));
check('页眉不算;标题在前;正文后面隔开一截的认字栏、课后题各是一块(认字栏带读音)', blocks[0].kind === 'title' && blocks[0].text === '小鱼吹泡泡' && blocks.some((b) => b.kind === 'other' && b.text === '泡(pào)圆(yuán)像(xiàng)井(jǐng)沿(yán)') && blocks.some((b) => b.kind === 'other' && b.text.startsWith('读一读')));
{
  // 正文有阅读链接时，附文单独合成，不能把前面各段也变成按题播放。
  const extra = { ...paras[0], kind: 'problem' as const, role: 'exercise' as const, label: '阅读链接', no: undefined };
  const normal = bookReadTexts(fish, blocks);
  const appended = bookReadTexts(fish, [...blocks, extra]);
  check('正文与附加材料分开，题名仍能从头朗读', appended.at(-1)?.label === '阅读链接' &&
    JSON.stringify(appended.slice(0, -1)) === JSON.stringify(normal));
  const embedded = bookReadTexts(fish, [blocks[0], paras[0], extra, paras[1], paras[2], extra]);
  check('相邻自然段中间的对照表连着读，表后还有正文', embedded.map(t => t.no).slice(0, 5).join() === '0,1,1,2,3' &&
    embedded.slice(0, 5).every(t => !t.label) && embedded[5]?.label === '阅读链接');
  const grouped = bookReadTexts(fish, [extra, ...blocks]);
  check('从独立题开始的园地保留逐项播放', grouped.every(t => t.label));
  const unnamed = bookReadTexts(fish, [blocks[0], ...paras.map(b => ({ ...b, no: undefined }))]);
  check('没有印刷段号的图文块仍报告读到的段', unnamed.map(t => t.no).join() === '0,1,2,3');
}
const poem = blocksOf(lp('静夜思'));
check('诗:一句一段', poem.filter((b) => b.kind === 'para').map((b) => b.text).join('|') === '床前明月光，|疑是地上霜。');
const garden = blocksOf(lp('语文园地一'));
check('语文园地:按栏目分(跨页的栏目也认)', garden.filter((b) => b.kind === 'section').map((b) => b.head).join() === '识字加油站,字词句运用,日积月累' && garden[0].kind === 'title' && garden.find((b) => b.head === '识字加油站')!.text.includes('小(xiǎo)鱼(yú)'));

// ---- 分段的几种排法(照统编语文二上量的;直接造行,不走 PDF):字体名每页不一样、诗分节、下一页顶上是插图、认字栏那一排同字号 ----
{
  const ln = (text: string, x: number, y: number, z: number, f: string, adv = 1): BookLine => {
    const cs = Array.from(text);
    return { text, x1: x, x2: x + cs.length * z * adv, y1: y, y2: y + z, z, f, chars: cs.map((c, k) => ({ c, x1: x + k * z * adv, x2: x + k * z * adv + z })) };
  };
  const pg = (n: number, lines: BookLine[]): BookPage => ({ n, printed: n, w: 520, h: 736, lines });
  const head = [ln('树叶信', 220, 70, 27.5, 't'), ln('5', 180, 74, 21, 'n')];
  // 第一页的正文字体叫 a,后面两页叫 b(字更多):第一页的正文不能当成标题;第二页顶上是插图,正文从页中间起
  const a = pg(1, [...head, ln('秋天到了，风姑娘给大家送信。', 86, 150, 18, 'a'), ln('她把树叶轻轻地放进小河里。', 42, 190, 18, 'a')]);
  const b = pg(2, [ln('小河把信送到了小鱼家，小鱼读了读', 86, 390, 18, 'b'), ln('树叶上的字，吐了一串泡泡。', 42, 430, 18, 'b'), ln('小松鼠捡到一片红叶，赶紧去找松果，', 86, 470, 18, 'b')]);
  const c = pg(3, [ln('把松果藏进了大树洞里。', 42, 60, 18, 'b'), ln('秋汽越温滴奔海洋', 160, 160, 18, 'b', 1.44)]);
  const bs = blocksOf([a, b, c]);
  const ps = bs.filter((x) => x.kind === 'para');
  check('分段:一页上没有正文那种字体名,认这一页同字号里字最多的那种(第一页的正文不当标题)', ps[0]?.text.startsWith('秋天到了') && bs[0].kind === 'title' && bs[0].text === '树叶信 5', JSON.stringify(bs.map((x) => [x.kind, x.text])));
  check('分段:下一页顶上是插图、正文从页中间起,上面没有别的字也算接着', ps.length === 3 && ps[1].text.startsWith('小河') && ps[2].text === '小松鼠捡到一片红叶，赶紧去找松果，把松果藏进了大树洞里。', JSON.stringify(ps.map((x) => x.text)));
  check('分段:认字栏那一排(没标点、全是汉字、字距宽)同字号也不算正文', !ps.some((x) => x.text.includes('汽越')) && bs.some((x) => x.kind === 'other' && x.text === '秋汽越温滴奔海洋'));
  // 分节的诗:行距 40、节间 60;第 2 节从第一页底跨到第二页(翻页处正好换节)
  const verse = (y: number, t: string) => ln(t, 187, y, 18, 'p');
  const s1 = pg(1, [ln('风娃娃', 220, 60, 27.5, 't'), verse(146, '孩子如果已经长大，'), verse(186, '就得告别妈妈出发。'), verse(246, '蒲公英准备了小伞，'), verse(286, '把它送给自己的那些小娃娃。')]);
  const s2 = pg(2, [verse(107, '苍耳妈妈有个好办法，'), verse(147, '给孩子穿上小铠甲。'), verse(207, '植物妈妈的办法多，'), verse(247, '不信你就仔细观察。')]);
  const st = blocksOf([s1, s2]).filter((x) => x.kind === 'para');
  check('分段:诗一节一节空开一点就是一段;翻页处正好换节也分开', st.map((x) => x.text).join('|') === '孩子如果已经长大，就得告别妈妈出发。|蒲公英准备了小伞，把它送给自己的那些小娃娃。|苍耳妈妈有个好办法，给孩子穿上小铠甲。|植物妈妈的办法多，不信你就仔细观察。', JSON.stringify(st.map((x) => x.text)));
}

// ---- 点读:一课分成标题和一段一段,一段切成一截一截(停顿处);诗按节;舞台的钮在段首的空白里 ----
check('点读切截:句末和逗号、顿号、冒号后面切,紧跟的引号跟着前一截;空白去掉', readSentences('小鱼说：“泡泡圆圆的！”小鸟 听了。真的吗？').join('|') === '小鱼说：|“泡泡圆圆的！”|小鸟听了。|真的吗？');
check('点读切截:真课文(坐井观天)', readSentences('小鸟回答说：“我从天上来，我飞了一百多里，口渴了，下来找点儿水喝。”').join('|') === '小鸟回答说：|“我从天上来，|我飞了一百多里，|口渴了，|下来找点儿水喝。”');
check('点读切截:顿号也切', readSentences('青蛙、小鸟、蝴蝶都来了。').join('|') === '青蛙、|小鸟、|蝴蝶都来了。');
check('点读切截:不管长短,一个停顿一截;逗号后的引号跟着前一截', readSentences('啊，你来了，好。“你好，”他说。').join('|') === '啊，|你来了，|好。|“你好，”|他说。');
check('点读切截:半角逗号、冒号不切(数里有)', readSentences('一共1,000个，8:30到。').join('|') === '一共1,000个，|8:30到。');
const reads = bookReadTexts(fish, blocks);
check('点读:标题(只读课名)在前,接着一段一块,一段切成一截一截', reads.map((x) => `${x.no}:${x.sents.join('/')}`).join('|') === '0:小鱼吹泡泡|1:小鱼在水里吹泡泡。|2:小鱼说：/“泡泡圆圆的，/像一个个小月亮，/飞到天上去。/泡泡飞呀飞，/飞进了井沿边的小花园。”|3:小鸟听了，/也来吹泡泡。', JSON.stringify(reads));
const poemReads = bookReadTexts(lp('静夜思'), poem);
check('点读:诗一节一块(一行一段的并起来);标题读课名,再读标题下面的诗题', poemReads.map((x) => `${x.no}:${x.sents.join('/')}`).join('|') === '0:古诗两首/静夜思|1:床前明月光，/疑是地上霜。', JSON.stringify(poemReads));
{
  // 段中间的小标题没有段号(《黄帝的传说》的「造车」「造船」):照念，算在后面那一段,后面的段号不跟着多数一段
  const line = (text: string, y: number): BookLine => ({ text, x1: 60, x2: 60 + 18 * text.length, y1: y, y2: y + 18, z: 18, f: 't', chars: Array.from(text).map((c, k) => ({ c, x1: 60 + 18 * k, x2: 78 + 18 * k })) });
  const words = ['从前有一个很爱动脑筋的首领，大家都敬重他。', '造车', '那时候人们出门只能走路，又慢又累。', '后来他们做出了车，出门就方便多了。', '造船', '有一天他看见水面上漂着一片树叶。'];
  const page: BookPage = { n: 1, printed: 1, w: W, h: H, lines: words.map((t, k) => line(t, 100 + 40 * k)) };
  const nos = [1, undefined, 2, 3, undefined, 4];
  const parts = bookReadTexts([page], words.map((text, k) => ({ kind: 'para' as const, text, ...(nos[k] ? { no: nos[k] } : {}), refs: [{ n: 1, i: k }] })));
  check('点读:小标题照念，不占段号', parts.map((x) => x.no).join() === '1,2,2,3,4,4' && parts.map((x) => x.sents.join('')).join('|') === words.join('|'), JSON.stringify(parts.map((x) => [x.no, x.sents])));
}
check('点读:语文园地(按栏目分)不点读', bookReadTexts(lp('语文园地一'), garden).length === 0);
{
  // 整篇一次合成:合成回来的字像百炼那样,标点粘在后一个字前面(「。泡」),一个 100 毫秒;句的起点 = 句里第一个字
  const text = readLessonText(reads);
  check('点读整篇的字:一块一行', text.split('\n').length === reads.length && text.split('\n')[2] === reads[2].sents.join(''), text);
  const words: { text: string; begin_time: number; end_time: number }[] = [];
  let glue = '';
  for (const c of Array.from(text.replace(/\s+/g, ''))) {
    if (/\p{P}/u.test(c)) { glue += c; continue; }
    words.push({ text: glue + c, begin_time: words.length * 100, end_time: words.length * 100 + 100 });
    glue = '';
  }
  if (glue) words[words.length - 1].text += glue;
  const tm = readTimes(reads, words);
  const startOf = (sent: string): number => words.findIndex((w) => w.text.replace(/\p{P}/gu, '').startsWith(Array.from(sent.replace(/\p{P}/gu, ''))[0]) && words.slice(words.indexOf(w)).map((x) => x.text).join('').replace(/\p{P}/gu, '').startsWith(sent.replace(/\p{P}/gu, ''))) * 100;
  check('点读整篇的时间:每块每截从第几毫秒起,标点粘着也对得上;end = 最后一个字读完', tm.times.map((x) => x.length).join() === reads.map((x) => x.sents.length).join() && tm.times[0][0] === 0 && tm.times[2][4] === startOf('泡泡飞呀飞') && tm.times[3][0] === startOf('小鸟听了') && tm.end === words.length * 100, JSON.stringify(tm));
  const short = readTimes(reads, words.slice(0, 3));
  check('点读整篇的时间:后面没对上的句照前一句(不往回走)', short.times.flat().every((t, i, a) => i === 0 || t >= a[i - 1]), JSON.stringify(short));
}
{
  // 页上印阿拉伯数字,合成回来的是汉字(百炼照读法给字):开头对不上的那一截从读出这个数的第一个字起
  const timed = (list: string[]) => list.map((text, i) => ({ text, begin_time: i * 100, end_time: i * 100 + 100 }));
  const say = (...sents: string[][]) => sents.map((x, no) => ({ no, sents: x, line: { n: 1, i: 0 }, rows: [] }));
  const a = readTimes(say(['朱德的扁担'], ['1928年，', '朱德同志。']), timed(['朱', '德', '的', '扁', '担', '。一', '九', '二', '八', '年', '，朱', '德', '同', '志', '。']));
  check('点读整篇的时间:一截开头是数字,从读这个数的第一个字起(不从「年」起)', a.times[1][0] === 500 && a.times[1][1] === 1000, JSON.stringify(a));
  const b = readTimes(say(['生于28。', '9岁。']), timed(['生', '于', '二', '十', '八', '。九', '岁', '。']));
  check('点读整篇的时间:上一截结尾、这一截开头都是数字,从停顿后的第一个字起', b.times[0][0] === 0 && b.times[0][1] === 500, JSON.stringify(b));
  // 识字表、写字表每个字都给了读音:回来的是一段段拼音,时间摊平(2026-12-06 实测)
  const c = readTimes(say(['机', '飞', '吹']), timed(['[j]', '[ī]', '、[f]', '[ēi]', '、[ch]', '[uī]']));
  check('点读整篇的时间:每个字都给了读音,一个字的拼音段对一个字', JSON.stringify(c.times) === '[[0,200,400]]', JSON.stringify(c));
  const d = readTimes(say(['春', '长', '花']), timed(['春', '、[zh]', '[ǎng]', '、花']));
  check('点读整篇的时间:只有一个字给了读音,别的字照字对', JSON.stringify(d.times) === '[[0,100,300]]', JSON.stringify(d));
  const e = readTimes(say(['长大', '认真', '花']), timed(['[zh]', '[ǎng]', '[d]', '[à]', '、[r]', '[èn]', '[zh]', '[ēn]', '、花']));
  check('点读整篇的时间:一个词整个给了读音,从这一段拼音起', JSON.stringify(e.times) === '[[0,400,800]]', JSON.stringify(e));
}
{
  const sh = bookSheets(fish, undefined, bookCut(ix.pages));
  const parts = bookReadParts(fish, sh, blocks);
  const texts = bookReadTexts(fish, blocks), spoken = readLessonText(texts);
  const clock = [...spoken].map((text, i) => ({ text, begin_time: i * 100, end_time: (i + 1) * 100 }));
  const turns = readTimes(texts, clock, fish).turns ?? [];
  const boundary = (spoken.indexOf('泡泡飞呀飞') + '泡泡飞呀'.length) * 100;
  check('跨页的一截连着配音，到下一页第一个「飞」的字音才切页', turns.length === 2 && fish.find((p) => p.n === turns[0].n)?.printed === 1 && fish.find((p) => p.n === turns[1].n)?.printed === 2 && turns[1].at === boundary, JSON.stringify(turns));
  const t = parts.find((x) => x.no === 0)!;
  check('点读的几块:和服务端合成的一样分(标题、每一段都在,不看段首有没有缩进)', parts.map((x) => `${x.no}:${x.sents.length}`).join() === bookReadTexts(fish, blocks).map((x) => `${x.no}:${x.sents.length}`).join(), JSON.stringify(parts.map((x) => x.no)));
  // 正在读的那一截铺在哪:一截一行一个框,从这截第一个字到最后一个字,连着头上的拼音
  const p2 = parts.find((x) => x.no === 2)!;
  const fly = fish.flatMap((pg) => pg.lines.map((l) => ({ pg, l }))).find((x) => x.l.text.endsWith('泡泡飞呀'))!;
  const flyAt = Array.from(fly.l.text).indexOf('泡'), flySh = sh.find((x) => x.n === fly.pg.n)!;
  const says2 = p2.says[4] ?? [];
  check('点读的框:第 2 段第 5 截从「泡泡飞呀」的第一个字起,跨页的照行分框', p2.says.length === 6 && says2.length === 2 && says2[1][1] > flySh.top + flySh.height && Math.abs(says2[0][0] - fly.l.chars[flyAt].x1 * flySh.s) < 1 && says2[0][1] < (flySh.top + fly.l.y1 * flySh.s), JSON.stringify(p2.says));
  check('点读的句框:标题那一句只框课名(不框课号),每块每句都有框', Math.abs(t.says[0][0][0] - fish[0].lines.find((l) => l.text === '小鱼吹泡泡')!.x1 * sh[0].s) < 1 && parts.every((x) => x.says.length === x.sents.length && x.says.every((b) => b.length > 0)), JSON.stringify(parts.map((x) => x.says)));
  // 轻点中哪一截:点在截的框里(四周放宽一点);框外远了不算
  const k2 = parts.indexOf(p2), mid = (b: number[]): [number, number] => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const titleY = mid(t.says[0][0])[1], kt = parts.indexOf(t);
  check('点课号、标题行两侧空白都找得到课名，正文、页外和园地不触发', readTitleAt(parts, 5, titleY) === kt && readTitleAt(parts, 995, titleY) === kt &&
    readTitleAt(parts, 1005, titleY) === null && readTitleAt(parts, ...mid(says2[0])) === null && readTitleAt([{ ...t, info: { label: '我爱阅读' } }], 5, titleY) === null);
  const poem: typeof t = { ...t, says: [[[300, 500, 700, 550]], [[400, 556, 600, 580]]] };
  check('合篇点第二首从第二首起，署名靠得近也留给点读', readTitleAt([t, poem], 960, 520) === 1 && readTitleAt([poem], 500, 557) === null && readTitleAt([poem], 960, 570) === null);
  const hitFly = readClauseAt(parts, ...mid(says2[0]));
  const hitTitle = readClauseAt(parts, ...mid(t.says[0][0]));
  const edge = readClauseAt(parts, t.says[0][0][0] - 4, mid(t.says[0][0])[1]);
  check('点一截:点在「泡泡飞呀」的框里 = 第 2 段第 5 截;点课名 = 标题;课名左边差几点也算;空白处不算', hitFly?.k === k2 && hitFly.s === 4 && hitTitle?.k === parts.indexOf(t) && hitTitle.s === 0 && edge?.k === parts.indexOf(t) && readClauseAt(parts, 5, 5) === null, JSON.stringify({ hitFly, hitTitle, edge }));
}

// ---- 找位置 ----
const sheets = bookSheets(fish);
check('几页从上往下排:一页宽 1000,页间空一截', sheets.length === 2 && sheets[0].top === 0 && Math.abs(sheets[1].top - (1000 * H / W + 30)) < 0.01);
const t2 = bookTarget(fish, sheets, blocks, '第 2 段');
check('看第 2 段:框从第 1 页底跨到第 2 页顶', t2?.label === '第2段' && t2.box[1] < sheets[1].top && t2.box[3] > sheets[1].top, JSON.stringify(t2));
const t13 = bookTarget(fish, sheets, blocks, '第1-3段');
check('看第 1–3 段;第 2 页(整页);一句原话(不管标点)', t13?.label === '第1–3段' && Math.abs(bookTarget(fish, sheets, blocks, '第 2 页')!.box[1] - sheets[1].top) < 0.1 && bookTarget(fish, sheets, blocks, '泡泡飞呀飞，飞进了')?.box[3]! > sheets[1].top && bookTarget(fish, sheets, blocks, '开头')?.label === '开头');
check('看栏目名;认不出 = null', bookTarget(lp('语文园地一'), bookSheets(lp('语文园地一')), garden, '日积月累')?.label === '日积月累' && bookTarget(fish, sheets, blocks, '第 9 段') === null && bookTarget(fish, sheets, blocks, '没有这句话') === null);
const well = bookFind(fish, sheets, '井沿');
const hitWell = well ? bookPick(fish, sheets, (well[0] + well[2]) / 2, (well[1] + well[3]) / 2) : null;
check('圈字找到的框,点它中间就是那个字(带拼音)', Boolean(well) && hitWell?.c === '井' && hitWell.py === 'jǐng', JSON.stringify({ well, hitWell }));
const twice = bookFind(fish, sheets, '井沿', { near: [[0, sheets[1].top + 150, 1000, sheets[1].top + 450]] });
check('同一个词出现两处:先找挨着窗的那一处(认字栏里的)', Boolean(twice && well && twice[1] > well[1] + 100), JSON.stringify({ twice, well }));
check('点在空白处、点到标点:不算', bookPick(fish, sheets, 5, 5) === null);
const rows13 = bookRows(fish, sheets, t13!.box);
check('没带 rows 的「看」照框挑字行:块里一行一段、从上到下,都在块里', rows13.length >= 3 && rows13.every((r, i) => r[1] >= t13!.box[1] - 0.5 && r[3] <= t13!.box[3] + 0.5 && r[0] < r[2] && (i === 0 || r[1] > rows13[i - 1][1])), JSON.stringify({ box: t13!.box, rows13 }));
const rowWell = well ? bookRows(fish, sheets, well) : [];
check('看一个词:只刷那几个字,不刷整行', rowWell.length === 1 && Math.abs(rowWell[0][0] - well![0]) < 1 && Math.abs(rowWell[0][2] - well![2]) < 1, JSON.stringify({ rowWell, well }));
check('没有文字层(白纸、照片没认完):没有字行,舞台整块铺', bookRows([], sheets, t13!.box).length === 0);
const lines13 = paras.flatMap((b) => b.refs).length;
check('「看」带上字行(舞台照它刷荧光):几段就是这几段的行,从上到下;跨页的段不把两页中间的东西带进来', t13!.rows.length === lines13 && t13!.rows.every((r, i) => i === 0 || r[1] > t13!.rows[i - 1][1]) && t2!.rows.length === paras[1].refs.length, JSON.stringify({ lines13, rows: t13!.rows.length }));
const pg2 = bookTarget(fish, sheets, blocks, '第 2 页')!;
check('看整页:字行不带页眉', pg2.rows.length > 0 && pg2.rows.length < fish[1].lines.length && pg2.rows.every((r) => r[1] > sheets[1].top), JSON.stringify({ rows: pg2.rows.length, lines: fish[1].lines.map((l) => l.text) }));
const span = bookTarget(fish, sheets, blocks, '泡泡飞呀飞，飞进了')!;
check('看跨行的一句原话:每行只刷那一截', span.rows.length === 2 && span.rows[0][1] < sheets[1].top && span.rows[1][1] > sheets[1].top && span.rows.every((r) => r[3] - r[1] < 40), JSON.stringify(span.rows));
check('窗里看得见什么:哪几页、哪几段', bookView(fish, sheets, blocks, [0, 0, 1000, sheets[1].top + 300]) === '第 1–2 页:第 1–3 段' && bookView(fish, sheets, blocks, [0, sheets[1].top + 350, 1000, sheets[1].top + 700]).startsWith('第 2 页:课文后面'), bookView(fish, sheets, blocks, [0, 0, 1000, sheets[1].top + 300]));

// ---- 课本的几何(画法「课本」那张卡 2026-11-16 删了,老师写动作;几何还在) ----
check('窗:要看的那一块留边;没给就是第一页上面;太小就放大到页宽的三分之一为止', bookFrame(t2!.box, sheets)[1] < t2!.box[1] && bookFrame(null, sheets)[1] === 0 && bookFrame([500, 500, 520, 520], sheets)[2] >= 333);
// 页底没有字的那一条不铺、页和页直接连着;没裁的照原来整页排、中间空一条
const cut = bookCut(ix.pages);
const joined = bookSheets(fish, undefined, cut);
const lowest = Math.max(...ix.pages.flatMap((p) => p.lines.map((l) => (l.y2 * 1000) / p.w)));
check('裁页底:整册一个数,印得最低的那行字还在;裁了的页直接连着,字的位置在页里不变', cut > 0 && cut === bookCut(ix.pages) && (H * 1000) / W - cut > lowest && joined[1].top === joined[0].height && joined[0].height === sheets[0].height - cut && bookFind(fish, joined, '井沿')?.[0] === bookFind(fish, sheets, '井沿')?.[0]);
check('没裁的页之间空着', sheets[1].top === sheets[0].height + 30);
check('页的存法读回来', bookPages('59-60').join() === '59,60' && bookPages('x').length === 0);

// ---- 数学课本 ----
const mx = mathIndexOf();
check('数学:文件名带「数学」照数学分;页脚是页码挨着单元名(拆成几段)的,页码取最靠页边的那个', mx.layout === 'math' && mx.problems.length === 0 && mx.pages.map((p) => p.printed ?? '-').join(' ') === '- 1 2 3 4 5 6 7 8' && printedOf(mathPages[4]) === 4, JSON.stringify(mx.pages.map((p) => p.printed)));
const ML = (t: string) => mx.lessons.find((l) => l.title === t);
check('没有点线的目录:序号、单元名、页码各一段也认;没序号的是综合实践', mx.toc.join() === '1' && ML('分类与整理')?.no === '一' && ML('分类与整理')?.pages.join() === '2,3' && ML('1～6的表内乘法')?.no === '二' && ML('1～6的表内乘法')?.pages.join() === '4,7' && ML('校园小导游')?.kind === 'garden' && ML('校园小导游')?.no === null, JSON.stringify(mx.lessons));
check('没点线的目录:一项的范围从左边的大号序号到页码;页里读出来的小节、课题不在目录上', ML('1～6的表内乘法')?.toc?.box[0] === 79 && (ML('1～6的表内乘法')?.toc?.box[2] ?? 0) > 455 && !ML('5的乘法口诀')?.toc, JSON.stringify(ML('1～6的表内乘法')?.toc));
{
  const t = tocEntries(lessonBookOf('数学.pdf', mx))!;
  check('目录上能点的几项:场景坐标、点了铺那个单元(铺不下的照最多几页)', t.page.title === '目录' && t.entries.map((e) => `${e.title}:${e.page.pages.join(',')}`).join(' ') === '分类与整理:2,3 1～6的表内乘法:4,5,6,7 校园小导游:8,9' && t.entries.every((e) => e.box[0] > 100 && e.box[2] > e.box[0]), JSON.stringify(t.entries));
  const mb = lessonBookOf('数学.pdf', mx);
  const back = lessonOpen(lessonInit(), mb, '校园小导游');
  const want = lessonOpen(lessonInit(), mb, '校园小导游', '5的乘法口诀');
  check('进门铺哪:家长填的范围那一课 → 上次翻到的那一课 → 目录(没记过、找不到的从页顶看)', back.at === '数学.pdf#校园小导游' && want.at === '数学.pdf#5的乘法口诀' && lessonOpen(lessonInit(), mb, '校园小导游', '没有这课').at === '数学.pdf#校园小导游' && lessonOpen(lessonInit(), mb).view === null && lessonOpen(lessonInit(), mb, '没有这课').at === '数学.pdf#目录' && lessonOpen(lessonInit(), mb, '没有这课').view === null, JSON.stringify([back.at, want.at]));
}
check('单元下面的小节、课题从页里的标题读出来:上一层是 parent;课题止于下一个课题', ML('1.乘法的初步认识')?.parent === '1～6的表内乘法' && ML('1.乘法的初步认识')?.pages.join() === '5,7' && ML('5的乘法口诀')?.parent === '1.乘法的初步认识' && ML('5的乘法口诀')?.pages.join() === '6,6' && ML('6的乘法口诀')?.pages.join() === '7,7' && ML('认识东、南、西、北')?.parent === '校园小导游', JSON.stringify(mx.lessons));
check('图里的大字(便利店)、栏目名(练一练、你知道吗)、翻页后再印一次的综合实践名不算一课', mx.lessons.length === 7 && !mx.lessons.some((l) => ['便利店', '练一练', '你知道吗？'].includes(l.title)) && mx.lessons.filter((l) => l.title === '校园小导游').length === 1, mx.lessons.map((l) => l.title).join());
check('找一课:课名里的数不当编号去掉(6的乘法口诀 ≠ 5的乘法口诀);小节的「1.」可写可不写', findLesson(mx.lessons, '6的乘法口诀')?.title === '6的乘法口诀' && findLesson(mx.lessons, '5的乘法口诀')?.title === '5的乘法口诀' && findLesson(mx.lessons, '乘法的初步认识')?.title === '1.乘法的初步认识' && findLesson(mx.lessons, '1.乘法的初步认识')?.title === '1.乘法的初步认识');
const unit = bookLesson(mx, '1～6的表内乘法')!.pages;
const mb = blocksOf(unit, 'math');
const kinds = mb.map((b) => (b.kind === 'example' ? `例${b.no}` : b.kind === 'problem' ? `${b.head}${b.no}` : b.kind === 'section' ? `【${b.head}】` : b.kind === 'title' ? `#${b.text}` : b.kind)).join(' ');
check('数学一课的块:标题(单元页的序号和单元名合成一个)、例题、栏目、栏目下面的题,按页的先后', kinds === '#二 1～6的表内乘法 other #1.乘法的初步认识 例1 【你知道吗？】 #5的乘法口诀 例2 【练一练】 练一练1 练一练2 练一练3 练一练4 #6的乘法口诀 例3 例4', kinds);
const B = (k: string, no?: number) => mb.find((b) => b.kind === k && (no === undefined || b.no === no))!;
check('例题号和题目同一行(空开一截)、单独一行都认;题目数字起头的(4 + 18袋饼干)也分得开;「17世纪」挨着字的不是例题', B('example', 4).text === '18袋饼干，每2袋一份。' && B('example', 1).text.startsWith('（1）小飞机里共有多少人？') && B('example', 2).text.startsWith('5×1=5') && B('section').text === '17世纪开始使用的乘号。', JSON.stringify(mb.map((b) => b.text)));
check('题号比题目低一点也算这道题的;页顶的题号不当页码;并排的两道题各管各的那一栏', B('problem', 1).text === '算一算，说一说口诀。' && B('problem', 3).text === '填一填。 5×2=' && B('problem', 4).text === '连一连。 3×5=', JSON.stringify(mb.filter((b) => b.kind === 'problem').map((b) => b.text)));
check('页脚(页码、挨着的单元名)不进任何一块;单元页上的引导语、图里的字另成一块,不并进标题', !mb.some((b) => b.text.includes('的表内乘法') && b.kind !== 'title') && mb[1].kind === 'other' && mb[1].text === '便利店 请提出用加法解决的问题，写出算式。', JSON.stringify(mb.slice(0, 2)));
const mr = bookReadTexts(unit, mb, 'math');
check('数学点读:一道题一块(例题、栏目下的题),只读题目、不读课题和栏目名;算式念成话(5×2= 念「5乘2等于几」);例题号挨着题目的去掉', mr.map((x) => `${x.label}:${x.sents.join('/')}`).join('|') === '例 1:（1）小飞机里共有多少人？/3加3加3加3加3等于15。/上面的加法算式有什么共同特点？|例 2:5乘1等于5。/一五得五。|练一练第 1 题:算一算，/说一说口诀。|练一练第 2 题:照样子连一连，/再说一说。|练一练第 3 题:填一填。/5乘2等于几？|练一练第 4 题:连一连。/3乘5等于几？|例 3:一共坐了多少人？/想一想怎样算。|例 4:18袋饼干，/每2袋一份。' && mr.every((x) => !x.column && !x.list), JSON.stringify(mr.map((x) => [x.label, x.sents])));
check('算式的念法:等号后面空着念「等于几」,口诀的空念「得几」,别处的括号、方框照念;文字层丢了的空照位置补方框', ['6×4=□', '一六得（）', '6只（）条腿', '3×6−7=', '12÷3=', '□+3=8', '9×=', '5>3'].map(mathSay).join('|') === '6乘4等于几|一六得几|6只括号条腿|3乘6减7等于几|12除以3等于几|方框加3等于8|9乘方框等于几|5大于3');
const ms = bookSheets(unit);
const look = (q: string) => bookTarget(unit, ms, mb, q);
check('看:例 2、练一练第 4 题、只写第 3 题(这一课第一个第 3 题)', look('例 2')?.label === '例2' && look('练一练第 4 题')?.label === '练一练第4题' && look('第3题')?.label === '练一练第3题' && look('做一做第 1 题') === null && look('例 7') === null);
const lx = look('练一练')!, p4 = look('练一练第4题')!;
check('看栏目名:连着下面的题(跨页也连上)', lx.label === '练一练' && lx.box[3] >= p4.box[3] && lx.box[1] < ms[3].top, JSON.stringify({ lx, p4 }));
check('窗里看得见什么:例几、栏目;栏目名没露出来的说哪个栏目第几题', bookView(unit, ms, mb, [0, ms[2].top, 1000, ms[2].top + ms[2].height]) === '第 5 页:例2、练一练' && bookView(unit, ms, mb, [0, ms[3].top, 1000, ms[3].top + 300]) === '第 6 页:练一练第 3–4 题', bookView(unit, ms, mb, [0, ms[3].top, 1000, ms[3].top + 300]));
const toc2 = bookSlate(mx, null);
check('给老师的目录:一个单元一行,后面是小节、课题(课题带点);综合实践也一行', toc2.text.join('|') === '一 分类与整理(1)|二 1～6的表内乘法(3):1.乘法的初步认识(4)、·5的乘法口诀(5)、·6的乘法口诀(6)|校园小导游(7):认识东、南、西、北(7)', JSON.stringify(toc2.text));
const five = bookSlate(mx, '5的乘法口诀');
check('给老师的一课:标题、例题、栏目、下面的题照叫法缩进', five.show === '课本《数学二年级上册》:《5的乘法口诀》第 5 页' && five.text.join('|') === '标题:5的乘法口诀|例 2 5×1=5 一五得五|【练一练】|  练一练第 1 题 算一算，说一说口诀。|  练一练第 2 题 照样子连一连，再说一说。', JSON.stringify(five));
const mbook = lessonBookOf('数学二年级上册.pdf', mx);
const opened = lessonOpen(lessonInit(), mbook);
const f1 = fitActs(opened, [{ name: '翻', arg: '5的乘法口诀' }, { name: '看', arg: '例 2' }], { book: mbook });
const look1 = f1.acts[1].do as { k: string; label: string; box: number[]; rows?: number[][] } | undefined;
check('落到页上:数学课的「看 例 2」照数学的分法换成框', (f1.acts[0].do as { page: { pages: number[] } }).page.pages.join() === '6' && look1?.label === '例2' && look1.box.length === 4 && Boolean(look1.rows?.length) && f1.lesson.look?.rows?.length === look1.rows!.length, JSON.stringify(f1.acts));
const guide = bookLesson(mx, '校园小导游')!.pages;
const gs = bookSheets(guide);
const twelve = bookFind(guide, gs, '12');
check('找字:在一行里的那一处优先(表头末尾的 1 接下一格的 2 凑出的「12」不算)', Boolean(twelve) && twelve![1] > gs[1].top + (310 * 1000) / MW, JSON.stringify(twelve));
const fit2 = fitActs(f1.lesson, [{ name: '盖', arg: '5×1=5、没有的式子' }], { book: mbook });
const cov = fit2.acts[0].do as { k: string; spots: { text: string; box: number[] }[] } | undefined;
check('盖:写课本上印的算式,落到页上换成框;找不到的不画、记下来', cov?.spots.length === 1 && cov.spots[0].text === '5×1=5' && cov.spots[0].box.length === 4 && fit2.why.length === 1 && fit2.why[0].includes('没有的式子'), JSON.stringify(fit2));
const overLimit = BOOK_MAX_PAGES + 1;
const long = { ...mx, lessons: [{ title: '长', unit: null, no: null, kind: 'lesson' as const, from: 1, to: overLimit, pages: [1, overLimit] as [number, number] }], pages: Array.from({ length: overLimit }, (_, k) => ({ n: k + 1, printed: k, w: 500, h: 700, lines: [] })) };
check('数学长单元的铺页和按页读取共用上限，其他学科保持原上限', bookLesson(long, '长')?.pages.length === BOOK_MAX_PAGES &&
  bookLesson({ ...long, layout: 'prose' }, '长')?.pages.length === BOOK_STANDARD_PAGES && bookPages(`1-${BOOK_MAX_PAGES}`).length === BOOK_MAX_PAGES && bookPages(`1-${BOOK_MAX_PAGES + 1}`).length === 0);

// ---- 科学课本 ----
const sx = scienceIndexOf();
const SL = (t: string) => sx.lessons.find((l) => l.title === t);
check('科学:文件名带「科学」是 science 的分法;读得好的没有问题', sx.layout === 'science' && sx.problems.length === 0, JSON.stringify(sx.problems));
const sq = sx.pages[3].lines.find((l) => l.text.startsWith('从上述'));
check('Unicode 拼音(ɡ 当 g、ɑ 当 a)配到字上,不单成一行', sq?.chars.map((c) => c.py ?? '_').join(' ') === 'cóng shàng shù xiàn xiàng zhōng _ nǐ fā xiàn le shén ma _' && !sx.pages[3].lines.some((l) => /[a-zɡɑ]/.test(l.text)), JSON.stringify(sq?.chars));
check('目录:「/ 页码」也认;带页码的单元自己是一项、只管单元页;「第1课」是课号', SL('空气和水')?.unit === '第1单元 空气和水' && SL('空气和水')?.no === null && SL('空气和水')?.pages.join() === '2,2' && SL('认识空气')?.no === '1' && SL('认识空气')?.unit === '第1单元 空气和水' && SL('认识空气')?.pages.join() === '3,4' && SL('观察水')?.pages.join() === '5,5' && JSON.stringify(SL('认识空气')?.toc?.box.slice(0, 1)) === '[82]', JSON.stringify(sx.lessons));
const air = bookLesson(sx, '认识空气')!.pages;
const sb = blocksOf(air, 'science');
check('科学的一课:栏目带序号;段号整课连着数;段记着在哪个栏目下', sb.filter((b) => b.kind === 'section').map((b) => b.head).join() === '问题与想法 1,探索与实践 1,讨论与发现 1,思考与练习' && sb.filter((b) => b.kind === 'para').map((b) => `${b.no}${b.head ?? ''}`).join() === '1,2问题与想法 1,3探索与实践 1,4探索与实践 1,5讨论与发现 1,6思考与练习', JSON.stringify(sb));
check('科学:和正文并排的安全提示不打断这一段;跨页的栏目接着', sb.find((b) => b.no === 3)?.text === '准备一个保鲜袋，观察袋内是否有东西。' && sb.some((b) => b.kind === 'other' && b.text === '不要被牙签扎到。' && b.head === '探索与实践 1') && sb.find((b) => b.no === 5)?.refs[0].n === 4);
const ss = bookSheets(air);
const ex1 = bookTarget(air, ss, sb, '探索与实践1');
check('看栏目(空格可有可无):连着这个栏目下的段、提示、表,到下一个栏目为止', ex1?.label === '探索与实践 1' && ex1.rows.length === 7 && bookTarget(air, ss, sb, '探索与实践 1')?.rows.length === 7, JSON.stringify(ex1));
const sr = bookReadTexts(air, sb, 'science');
check('科学点读:一个栏目一块(读到栏末停),课题不念;开头那段自成一块;安全提示照读,图里的字、表里的字不读', sr.every((x) => x.column) && sr.map((x) => `${x.label}:${x.sents.join('/')}`).join('|') === '第 1 段:雨后的公园里，/他们在说什么？|问题与想法 1:空气在哪里？|探索与实践 1:准备一个保鲜袋，/观察袋内是否有东西。/不要被牙签扎到。/将袋口打开，/抖动几下。|讨论与发现 1:从上述现象中，/你发现了什么？|思考与练习:1.空气有什么特征呢？', JSON.stringify(sr.map((x) => [x.label, x.sents])));
const sp = bookSlate(sx, '认识空气');
check('给老师的科学课:栏目、段、图里的字', sp.text.includes('【探索与实践 1】') && sp.text.includes('  第 3 段 准备一个保鲜袋，观察袋内是否有东西。') && sp.text.includes('空气在哪里？'), JSON.stringify(sp));
check('给老师的科学目录:一个单元一行,单元页也是一项', bookSlate(sx, null).text.join('|') === '第1单元 空气和水:空气和水(1)、1 认识空气(2)、2 观察水(4)', JSON.stringify(bookSlate(sx, null).text));

// ---- 挑这学期的那一册 ----
const names = ['语文二年级上册.pdf', '语文二年级下册.pdf'];
check('挑这学期的那一册:2–7 月下册,其余上册;只有一册就是它', pickBook(names, new Date(2026, 2, 1)) === '语文二年级下册.pdf' && pickBook(names, new Date(2026, 10, 14)) === '语文二年级上册.pdf' && pickBook(['语文.pdf'], new Date()) === '语文.pdf' && pickBook([], new Date()) === null);

done();
