/** 一节课的状态(src/board/lesson.ts 的 lessonStep):老师的动作、孩子的事各自怎么改它。 */
import { LESSON_CAPS, hanziRows, lessonActs, lessonSection, markFresh, photoGaps, photoSheetBox, weekOf, lessonDone, lessonInit, lessonPage, lessonStep, lessonStrip } from '../src/board/lesson.ts';
import { fitSection, sectionActs } from '../src/board/lesson-fit.ts';
import { parseBoard } from '../src/board/parse.ts';
import { HANZI_MAX, HANZI_ROW, HANZI_ROWS, LESSON_CELLS_MAX, LESSON_CELL_STROKES, LINE_MARKS, MARKS_NEW_MAX, MARK_FRESH_LINES, LESSON_JOBS_MAX, LESSON_INK_MAX, LESSON_INK_POINTS, LESSON_MARKS_MAX, LESSON_PAGES_MAX, LESSON_PICK_MAX, BoardSectionSchema, LessonActSchema, LessonSchema, HOMEWORK_TITLE, PHOTO_PAGE, STRIP_ITEMS_MAX, WHITE_PAGE, type Box, type Lesson, type LessonAct, type LessonEvent, type PageSource } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

const page = (title: string, extra: Partial<Extract<PageSource, { kind: 'book' }>> = {}): Extract<PageSource, { kind: 'book' }> => ({ id: `数学.pdf#${title}`, kind: 'book', src: '数学.pdf', title, pages: [50, 51], cut: 40, layout: 'math', pick: false, ...extra });
const A = (act: LessonAct): LessonEvent => ({ t: 'act', act });
const run = (l: Lesson, ...evs: LessonEvent[]): Lesson => evs.reduce(lessonStep, l);
const B1: Box = [80, 300, 900, 420];
const B2: Box = [80, 700, 900, 820];
const valid = (l: Lesson): boolean => LessonSchema.safeParse(l).success;

check('上限和 schema 一样', LESSON_CAPS.HANZI_MAX === HANZI_MAX && LESSON_CAPS.HANZI_ROW === HANZI_ROW && LESSON_CAPS.HANZI_ROWS === HANZI_ROWS && LESSON_CAPS.PAGES_MAX === LESSON_PAGES_MAX && LESSON_CAPS.INK_MAX === LESSON_INK_MAX && LESSON_CAPS.INK_POINTS === LESSON_INK_POINTS && LESSON_CAPS.PICK_MAX === LESSON_PICK_MAX && LESSON_CAPS.MARKS_MAX === LESSON_MARKS_MAX && LESSON_CAPS.STRIP_ITEMS_MAX === STRIP_ITEMS_MAX && LESSON_CAPS.JOBS_MAX === LESSON_JOBS_MAX && LESSON_CAPS.PHOTO_PAGE === PHOTO_PAGE && LESSON_CAPS.WHITE_PAGE === WHITE_PAGE && LESSON_CAPS.HOMEWORK_TITLE === HOMEWORK_TITLE && LESSON_CAPS.LINE_MARKS.join() === LINE_MARKS.join() && LESSON_CAPS.MARKS_NEW_MAX === MARKS_NEW_MAX && LESSON_CAPS.MARK_FRESH_LINES === MARK_FRESH_LINES && LESSON_CAPS.CELLS_MAX === LESSON_CELLS_MAX && LESSON_CAPS.CELL_STROKES === LESSON_CELL_STROKES);

// ——— 还没有页 ———
{
  const l0 = lessonInit();
  check('还没有页:孩子的事、要页的动作都不改', run(l0, { t: 'stroke', pts: [[1, 1], [2, 2]] }, { t: 'view', box: B1 }, A({ k: '圈', spots: [{ text: '井', box: B1 }] }), A({ k: '写', text: '1', size: '中' }), A({ k: '请', ops: ['圈'] })) === l0);
  check('空的一节课合 schema', valid(l0));
}

// ——— 翻 ———
const toc = run(lessonInit(), A({ k: '翻', page: page('目录', { pages: [3] }) }));
{
  const p = lessonPage(toc);
  check('翻:铺上这一课,老师的、孩子的一层空着,什么都没请', toc.at === '数学.pdf#目录' && p?.teacher.marks.length === 0 && p.kid.ink.length === 0 && p.open.length === 0 && valid(toc), JSON.stringify(toc));
}
const lesson = run(toc, A({ k: '翻', page: page('6的乘法口诀') }));
check('翻到一课:两页都留着,现在是新的', lesson.pages.length === 2 && lesson.at === '数学.pdf#6的乘法口诀' && lesson.look === null && lesson.view === null);

const bookmarked = { ...lesson, pdfPage: 51 };
check('重复铺同一课保留 PDF 页码，换课按新窗取页', run(bookmarked, A({ k: '翻', page: page('6的乘法口诀') })).pdfPage === 51 && run(bookmarked, A({ k: '翻', page: page('7的乘法口诀') })).pdfPage === undefined);

// ——— 看 ———
const look1 = run(lesson, A({ k: '看', label: '例4', box: B1 }));
check('看:记下看的那一处,第一次 n=1', look1.look?.label === '例4' && look1.look.n === 1 && look1.strip === null);
const look2 = run(look1, A({ k: '看', label: '例4', box: B1 }));
check('同一处再看一遍:n 加一(窗再移一次)', look2.look?.n === 2);

// ——— 圈、遮、盖 ———
{
  const l = run(look1, A({ k: '圈', spots: [{ text: '一共有多少', box: B1 }] }), A({ k: '盖', spots: [{ text: '6×4=24', box: B2 }, { text: '4×6=24', box: B1 }] }), A({ k: '圈', spots: [{ text: '一共有多少', box: B1 }] }));
  const m = lessonPage(l)!.teacher.marks;
  check('圈、盖:记号加在这一页上,同一处不重复;再圈一遍挪到最后', m.length === 3 && m[0].k === '盖' && m[1].text === '4×6=24' && m[2].k === '圈' && m[2].at === 0 && m[0].at === undefined, JSON.stringify(m));
  const many = run(look1, ...Array.from({ length: LESSON_MARKS_MAX + 3 }, (_, i) => A({ k: '圈', spots: [{ text: `字${i}`, box: B1 }] })));
  check('记号多了丢最早的', lessonPage(many)!.teacher.marks.length === LESSON_MARKS_MAX && lessonPage(many)!.teacher.marks[0].text === '字3');
  // 擦:没开白纸条擦最后一个记号;擦 全部 都擦
  const e1 = run(l, A({ k: '擦', all: false }));
  check('擦:没开白纸条,擦老师最后一个记号', lessonPage(e1)!.teacher.marks.length === 2 && lessonPage(e1)!.teacher.marks.every((x) => x.k === '盖'));
  check('擦 全部:没开白纸条,记号都擦', lessonPage(run(l, A({ k: '擦', all: true })))!.teacher.marks.length === 0);
  check('没有可擦的:原样', run(look1, A({ k: '擦', all: false })) === look1);
}

// ——— 圈、划、加点跟着话走(docs/dev/一节课.md) ———
{
  const ring = (text: string, box: Box = B1): LessonEvent => A({ k: '圈', spots: [{ text, box }] });
  const said: LessonEvent = { t: 'said' };
  const fr = (l: Lesson): string => lessonPage(l)!.teacher.marks.map((m, i) => `${m.text}:${markFresh(l, lessonPage(l)!)[i] ? '新' : '旧'}`).join(' ');
  // 第 1 句圈甲,第 2 句圈乙,第 3 句圈丙、丁
  const s1 = run(look1, ring('甲'), said);
  const s2 = run(s1, ring('乙'), said);
  const s3 = run(s2, ring('丙'), ring('丁'), said);
  check('记下画它时念完几句(at),念完一句 said 加一', lessonPage(s1)!.teacher.marks[0].at === 0 && s1.said === 1 && s3.said === 3 && valid(s3));
  check('画它那一句和下一句是新的', fr(s2) === '甲:新 乙:新');
  check('再往后是旧的', fr(s3) === '甲:旧 乙:新 丙:新 丁:新', fr(s3));
  const s4 = run(s3, ring('戊'));
  check('新的最多 3 处:多的最早那几处算旧的', fr(s4) === '甲:旧 乙:旧 丙:新 丁:新 戊:新', fr(s4));
  const hua = run(look1, A({ k: '划', spots: [{ text: '长句', box: B1 }, { text: '长句', box: B2 }] }), ring('一'), ring('二'));
  check('划一句跨行的几截算一处', fr(hua) === '长句:新 长句:新 一:新 二:新', fr(hua));
  const again = run(s3, said, said, ring('甲'));
  check('再圈一遍:挪到最后、算新的', fr(again).endsWith('甲:新'), fr(again));
  const cov = run(s3, A({ k: '盖', spots: [{ text: '答案', box: B2 }] }), said, said, said);
  const round = run(cov, { t: 'round' });
  check('新的一轮:上一轮的圈、划、加点都收,遮、盖留着', lessonPage(round)!.teacher.marks.map((m) => m.k).join() === '盖' && markFresh(round, lessonPage(round)!)[0]);
  check('没有圈的时候新的一轮:原样', run(lesson, { t: 'round' }) === lesson);
  const away = run(cov, A({ k: '看', label: '练一练第1题', box: B2 }));
  check('看别处:这一页上老师的圈、划、加点收掉,遮、盖留着', lessonPage(away)!.teacher.marks.map((m) => m.k).join() === '盖');
  check('看同一处:不收', lessonPage(run(cov, A({ k: '看', label: '例4', box: B1 })))!.teacher.marks.length === 5);
  const turned = run(cov, A({ k: '翻', page: page('5的乘法口诀') }));
  const back = run(turned, A({ k: '翻', page: page('6的乘法口诀') }));
  check('翻走:离开的那一页上的圈收掉,翻回来不重画', lessonPage(back)!.teacher.marks.map((m) => m.k).join() === '盖');
  // 服务端整节落(lessonSection)和孩子端一句一句落,结果一样
  const sec = { acts: [{ do: { k: '看', label: '例4', box: B1 } as LessonAct }], lines: [{ acts: [{ do: { k: '圈', spots: [{ text: '甲', box: B1 }] } as LessonAct }] }, {}, { acts: [{ do: { k: '划', spots: [{ text: '乙', box: B2 }] } as LessonAct }] }] };
  const whole = lessonSection(s3, sec);
  const byLine = run(lessonActs(run(s3, { t: 'round' }), sec.acts), ...sec.lines.flatMap((x) => [...(x.acts ?? []).map((a) => A(a.do)), said]));
  check('整节落和一句一句落一样', JSON.stringify(whole) === JSON.stringify(byLine) && whole.said === 6 && fr(whole) === '甲:旧 乙:新', fr(whole));
  check('没带动作的一节:只收上一轮的', JSON.stringify(lessonSection(s3, { lines: [{}, {}] })) === JSON.stringify(run(s3, { t: 'round' })));
}

// ——— 田字格里写的字(孩子的一层;「擦掉」不擦它) ———
{
  const st: [number, number][][] = [[[100, 100], [900, 900]]];
  const c1 = run(look1, { t: 'cell', id: '50.2', strokes: st }, { t: 'cell', id: '50.3', strokes: [...st, ...st] });
  check('写好一格:这一格的笔画记下', lessonPage(c1)!.kid.cells?.['50.2']?.length === 1 && lessonPage(c1)!.kid.cells?.['50.3']?.length === 2 && valid(c1));
  const c2 = run(c1, { t: 'cell', id: '50.2', strokes: [...st, ...st, ...st] });
  check('同一格再放好:整个换掉', lessonPage(c2)!.kid.cells?.['50.2']?.length === 3);
  const c3 = run(c2, { t: 'cell', id: '50.3', strokes: [] });
  check('放好空的:这一格擦干净(键拿掉)', !('50.3' in (lessonPage(c3)!.kid.cells ?? {})) && valid(c3));
  check('「擦掉」不擦田字格里的字', lessonPage(run(c3, { t: 'stroke', pts: [[1, 1], [2, 2]] }, { t: 'wipe' }))!.kid.cells?.['50.2']?.length === 3);
  check('没写过的格放好空的:原样', run(look1, { t: 'cell', id: '9.9', strokes: [] }) === look1);
  const sentence = Array.from({ length: 47 }, () => st[0]);
  const filled = run(look1, { t: 'cell', id: '17.12-量1-1-1-1', strokes: sentence });
  check('语文造句横线可放好完整的“春天气候温和”47 笔', valid(filled) && lessonPage(filled)!.kid.cells?.['17.12-量1-1-1-1']?.length === 47);
  const many = run(look1, ...Array.from({ length: LESSON_CAPS.CELLS_MAX + 2 }, (_, i): LessonEvent => ({ t: 'cell', id: `1.${i}`, strokes: st })));
  check('写满了丢最早写的那一格', Object.keys(lessonPage(many)!.kid.cells ?? {}).length === LESSON_CAPS.CELLS_MAX && !('1.0' in (lessonPage(many)!.kid.cells ?? {})));
  check('一格最多几笔', lessonPage(run(look1, { t: 'cell', id: '1.1', strokes: Array.from({ length: LESSON_CELL_STROKES + 5 }, () => st[0]) }))!.kid.cells?.['1.1']?.length === LESSON_CELL_STROKES);
}

// ——— 写的只有汉字、8 个字以内:弹田字格浮层,不进白纸条(docs/dev/一节课.md「写」) ———
{
  const rows = (t: string): string => JSON.stringify(hanziRows(t));
  check('进田字格:只有汉字,词和词之间空一格,一行最多 5 格、两行,只在词之间换行',
    rows('闪电') === '[["闪电"]]' && rows('闪电 打雷') === '[["闪电","打雷"]]' && rows('又大又红的 苹果') === '[["又大又红的"],["苹果"]]' && rows('一心一意 三心二意') === '[["一心一意"],["三心二意"]]' && rows(' 鼓 ') === '[["鼓"]]');
  check('不进田字格:有数字、算式、字母、标点,超过 8 个字,一个词长过一行,排不下两行',
    [ '6×6=36', '23 + 18 =', 'apple', 'It is big.', '图上有一个男孩和小狗。', '东面:卫生保健室', '又大又红的苹果', '一二三四五六七八九', '一二 三四五六 七八', ''].every((t) => hanziRows(t) === null),
    ['又大又红的苹果', '一二 三四五六 七八'].map(rows).join(' '));
  check('八个单字:两行排得下', rows('一 二 三 四 五 六 七 八') === '[["一","二","三","四","五"],["六","七","八"]]');
  const w = (text: string): LessonEvent => A({ k: '写', text, size: '中' });
  const h1 = run(look1, w('闪电'));
  check('写 闪电:弹田字格,贴着看的那一块;不开白纸条', h1.hanzi?.text === '闪电' && h1.hanzi.n === 1 && JSON.stringify(h1.hanzi.box) === JSON.stringify(B1) && h1.strip === null && lessonPage(h1)!.teacher.strips.length === 0 && valid(h1), JSON.stringify(h1.hanzi));
  const ringed = run(look1, A({ k: '圈', spots: [{ text: '闪', box: B2 }] }), w('闪电'));
  check('这一轮圈过一处:卡贴着最后圈的那一处', JSON.stringify(ringed.hanzi?.box) === JSON.stringify(B2));
  const h2 = run(h1, w('打雷'));
  check('再写一张:换掉,n 加一', h2.hanzi?.text === '打雷' && h2.hanzi.n === 2);
  check('写算式:照旧进白纸条,田字格还开着', (() => { const x = run(h1, w('23 + 18 =')); return lessonStrip(x)?.items.length === 1 && x.hanzi?.n === 1; })());
  const filled = run(look1, w('图上有一个男孩和小狗。'), w('在公园里'));
  check('那一处的白纸条上已经有东西:只有汉字的也接着写在白纸条上', !filled.hanzi && lessonStrip(filled)?.items.length === 2 && (lessonStrip(filled)!.items[1] as { text: string }).text === '在公园里');
  const shaped = run(look1, A({ k: '摆', kit: '点阵', params: { 行: '2', 每行: '3' }, size: '中' }), w('长方形'));
  check('先摆了图形再写名字:写在图形下面', !shaped.hanzi && lessonStrip(shaped)?.items.length === 2);
  check('没在看哪道题:卡放在角上(box 是 null)', (() => { const x = run(lesson, w('闪电')); return x.hanzi?.box === null && x.hanzi.text === '闪电' && valid(x); })());
  check('同一处再看一遍:卡留着;看别处、翻页:收起来', run(h1, A({ k: '看', label: '例4', box: B1 })).hanzi?.n === 1
    && run(h1, A({ k: '看', label: '练一练第1题', box: B2 })).hanzi === null && run(h1, A({ k: '翻', page: page('7的乘法口诀') })).hanzi === null);
  const both = run(look1, w('6×6=36'), A({ k: '看', label: '练一练第1题', box: B2 }), w('闪电'));
  const e1 = run(both, A({ k: '擦', all: false }));
  check('擦:田字格开着先收它,别的不动', e1.hanzi === null && lessonPage(e1)!.teacher.strips.length === 1);
  const withStrip = run(look1, w('6×6=36'), A({ k: '看', label: '例4', box: B1 }));
  const e2 = run({ ...withStrip, hanzi: { text: '闪电', box: B1, n: 3 } }, A({ k: '擦', all: true }));
  check('擦 全部:收田字格,白纸条也整条收掉', e2.hanzi === null && e2.strip === null && lessonPage(e2)!.teacher.strips.length === 0);
  check('孩子收了这一张:hanziOff 带对了第几张才收', run(h2, { t: 'hanziOff', n: 2 }).hanzi === null && run(h2, { t: 'hanziOff', n: 1 }).hanzi?.n === 2);
  check('每一轮开口:田字格不跟着收(孩子还照着写)', run(h1, { t: 'round' }).hanzi?.n === 1);
  const white = run(lesson, A({ k: '翻', page: { id: WHITE_PAGE, kind: 'white', title: WHITE_PAGE, pick: false } }), w('鼓'));
  check('白纸页上:卡贴着页顶,白纸里不写', JSON.stringify(white.hanzi?.box) === JSON.stringify([0, 0, 1000, 0]) && !lessonStrip(white)?.items.length);
  check('拍了新照片:收起来', run(h1, { t: 'photo', photos: [{ src: 'a.jpg', w: 1000, h: 1400 }], pick: true }).hanzi === null);
  check('以前的记录没有 hanzi:照样合 schema', valid({ ...h1, hanzi: undefined }) && !LessonSchema.safeParse({ ...h1, hanzi: { text: '', box: null, n: 1 } }).success);
}

// ——— 白纸条:写、摆、擦,一道题一条 ———
{
  check('写:没在看哪道题就不做', run(lesson, A({ k: '写', text: '6×4=24', size: '中' })) === lesson);
  const s1 = run(look1, A({ k: '摆', kit: '点阵', params: { 行: '6', 每行: '6' }, size: '大' }), A({ k: '写', text: '6×6=36', size: '小' }));
  const st = lessonStrip(s1);
  check('摆、写:落进看着的那道题的白纸条(没有就开一条,贴着题)', s1.strip === '例4' && st?.key === '例4' && JSON.stringify(st.box) === JSON.stringify(B1) && st.items.length === 2 && st.items[0].kind === 'shape' && st.items[1].kind === 'write' && valid(s1), JSON.stringify(st));
  const s2 = run(s1, A({ k: '看', label: '练一练第1题', box: B2 }));
  check('看下一道:白纸条收起来,原来的还在', s2.strip === null && lessonStrip(s2) === null && lessonPage(s2)!.teacher.strips.length === 1);
  const s3 = run(s2, A({ k: '看', label: '例4', box: B1 }));
  check('回到这道题:白纸条又打开,原来摆的还在', s3.strip === '例4' && lessonStrip(s3)?.items.length === 2);
  const s4 = run(s3, A({ k: '擦', all: false }));
  check('擦:白纸条开着,擦它的最后一样', lessonStrip(s4)?.items.length === 1 && lessonStrip(s4)!.items[0].kind === 'shape');
  const s5 = run(s4, A({ k: '擦', all: false }));
  check('擦到空:白纸条收掉', s5.strip === null && lessonPage(s5)!.teacher.strips.length === 0);
  check('擦 全部:整条收掉', run(s3, A({ k: '擦', all: true })).strip === null && lessonPage(run(s3, A({ k: '擦', all: true })))!.teacher.strips.length === 0);
  const full = run(look1, ...Array.from({ length: STRIP_ITEMS_MAX + 2 }, (_, i) => A({ k: '写', text: String(i), size: '中' })));
  check('白纸条多了丢最早的一样', lessonStrip(full)!.items.length === STRIP_ITEMS_MAX && (lessonStrip(full)!.items[0] as { text: string }).text === '2');
  // 白纸条开着时圈:还是圈在页上(擦先擦白纸条)
  const ring = run(s1, A({ k: '圈', spots: [{ text: '6', box: B1 }] }), A({ k: '擦', all: false }));
  check('白纸条开着时擦:先擦白纸条,不擦记号', lessonStrip(ring)?.items.length === 1 && lessonPage(ring)!.teacher.marks.length === 1);
}

// ——— 请 ———
{
  const r1 = run(look1, A({ k: '请', ops: ['圈', '写'] }));
  check('请:这一步开放什么', JSON.stringify(lessonPage(r1)!.open) === '["圈","写"]');
  const r2 = run(r1, A({ k: '请', ops: ['转'] }));
  check('再请:换掉上一次请的', JSON.stringify(lessonPage(r2)!.open) === '["转"]');
  const r3 = run(r1, A({ k: '翻', page: page('7的乘法口诀') }));
  check('翻到新的一课:什么都没请', lessonPage(r3)!.open.length === 0);
}

// ——— 孩子的事 ———
{
  const k1 = run(look1, { t: 'stroke', pts: [[100, 320], [140, 360]] }, { t: 'stroke', pts: [[200, 320]] }, { t: 'stroke', pts: [] });
  check('一笔:落在这一页上(空的不算)', lessonPage(k1)!.kid.ink.length === 2);
  check('擦掉自己画的', lessonPage(run(k1, { t: 'wipe' }))!.kid.ink.length === 0);
  const long = run(look1, { t: 'stroke', pts: Array.from({ length: LESSON_INK_POINTS + 50 }, (_, i) => [i, i] as [number, number]) });
  check('一笔的点多了截掉', lessonPage(long)!.kid.ink[0].length === LESSON_INK_POINTS);
  const lots = run(look1, ...Array.from({ length: LESSON_INK_MAX + 5 }, (_, i): LessonEvent => ({ t: 'stroke', pts: [[i, i]] })));
  check('笔多了丢最早的', lessonPage(lots)!.kid.ink.length === LESSON_INK_MAX && lessonPage(lots)!.kid.ink[0][0][0] === 5 && valid(lots));
  const r = run(look1, { t: 'reveal', text: '6×4=24' }, { t: 'reveal', text: '6×4=24' }, { t: 'pick', text: '傍' }, { t: 'pick', text: '傍' });
  check('揭开记一次;点字照先后都记', JSON.stringify(lessonPage(r)!.kid.revealed) === '["6×4=24"]' && lessonPage(r)!.kid.picked.length === 2);
  check('窗停在哪', JSON.stringify(run(look1, { t: 'view', box: B2 }).view) === JSON.stringify(B2));
  const t = run(look1, { t: 'turn', item: '例4#0', deg: -90 }, { t: 'turn', item: '例4#1', deg: 450 });
  check('白纸条里的图形转到多少度(0–359)', lessonPage(t)!.kid.turns['例4#0'] === 270 && lessonPage(t)!.kid.turns['例4#1'] === 90);
  const back = run(k1, A({ k: '翻', page: page('7的乘法口诀') }), A({ k: '翻', page: page('6的乘法口诀') }));
  check('翻走再翻回来:原来画的都在;窗回到页顶', lessonPage(back)!.kid.ink.length === 2 && back.look === null);
  check('孩子的事改的都合 schema', valid(k1) && valid(r) && valid(t));
}

// 圈跟着笔保存,交付和变淡各自认这一轮的 job。
{
  const id = (i: number) => i.toString(16).padStart(32, '0');
  const ring = (i: number): LessonEvent => ({ t: 'stroke', pts: [[i, i]], ring: { id: id(i), outline: { boxes: [B1] } } });
  const rings = (s: Lesson) => lessonPage(s)!.kid.rings ?? [];
  const four = run(lesson, ring(1), ring(2), ring(3), ring(4));
  check('未交的最多三圈,第一个只留笔迹', rings(four).map((r) => r.pts[0][0]).join() === '2,3,4' && lessonPage(four)!.kid.ink.length === 4);
  const lots = run(four, ...Array.from({ length: LESSON_INK_MAX }, (): LessonEvent => ({ t: 'stroke', pts: [[100, 100]] })));
  check('笔迹截断以后圈的点仍在', rings(lots)[0].pts[0][0] === 2 && lessonPage(lots)!.kid.ink[0][0][0] === 100 && valid(lots));
  const sent = run(four, { t: 'ringsSent', job: 'a', ids: [id(2), id(3), id(4)] }, { t: 'round', job: 'a' }, ring(5));
  check('本轮的 round 保留交出的圈,晚落的还没交', rings(sent).length === 4 && rings(sent)[0].sent === 0 && !rings(sent)[3].job && valid(sent));
  const oral = lessonSection(sent, { lines: [{}, {}] }, 'a');
  check('纯口头回复定稿时圈仍新,过期的播放事件无效', !rings(oral)[0].old && run(oral, { t: 'ringSecond', job: 'other' }) === oral);
  const old = run(oral, { t: 'ringSecond', job: 'a' });
  check('第二句开始只淡这一轮交过的', rings(old).filter((r) => r.old).length === 3 && !rings(old)[3].old && valid(old));
  check('下一轮只收已交的,笔迹留着', rings(run(old, { t: 'round', job: 'b' })).length === 1 && lessonPage(old)!.kid.ink.length === 5);
  check('擦掉、翻走再回来,已交和未交的圈都收', !rings(run(old, { t: 'wipe' })).length &&
    !rings(run(old, A({ k: '翻', page: page('别的课') }), A({ k: '翻', page: page('6的乘法口诀') }))).length);
  check('旧 lesson.json 没有 rings 照空的读', rings(LessonSchema.parse(JSON.parse(JSON.stringify(lesson)))).length === 0);
}

// ——— 页多了丢最早的(不是现在这一页) ———
{
  const many = run(lessonInit(), ...Array.from({ length: LESSON_PAGES_MAX + 2 }, (_, i) => A({ k: '翻', page: page(`第${i}课`) })));
  check('页多了丢最早的', many.pages.length === LESSON_PAGES_MAX && many.at === `数学.pdf#第${LESSON_PAGES_MAX + 1}课` && many.pages[0].title === '第2课');
}

// ——— 落进来过的那几轮 ———
{
  const d = lessonDone(lessonDone(lessonInit(), 'j1'), 'j1');
  check('lessonDone:记下这一节,同一节不重记', JSON.stringify(d.jobs) === '["j1"]' && valid(d));
  const many = Array.from({ length: LESSON_JOBS_MAX + 3 }, (_, i) => `j${i}`).reduce(lessonDone, lessonInit());
  check('几轮多了丢最早的', many.jobs.length === LESSON_JOBS_MAX && many.jobs[0] === 'j3');
}

// ——— 一节的动作照先后落 ———
{
  const l = lessonActs(lesson, [{ do: { k: '看', label: '例4', box: B1 } }, {}, { do: { k: '摆', kit: '点阵', params: { 行: '6', 每行: '6' }, size: '中' } }]);
  check('lessonActs:带 do 的照先后落,没落上的跳过', l.look?.label === '例4' && lessonStrip(l)?.items.length === 1);
}
// ——— 试写后的建议 ———
{
  const book = page('拼方格', { notebook: { source: 'a'.repeat(64), tops: [0, 1000] } });
  const question = { page: 50, zone: '格', start: 3, box: B1 };
  const sheet = run(lessonInit(), A({ k: '翻', page: book }), { t: 'practice', question });
  const help = { base: book.id, key: '50.格/3', hint: true, next: 'hint' as const, automatic: false };
  const src = { book: null, practiceHelp: help };
  const { section } = parseBoard('[[建议 提示]]\n想一想往哪移。[[建议 讲解]]');
  const result = fitSection(section, sheet, src);
  const actions = sectionActs(result.section), a = actions[0];
  check('脑给了两种建议，只在定稿末句标出本轮的一种，不记成播放，也不改课页', actions.length === 1 && !result.why.length &&
    !result.section.acts?.length && result.section.lines.at(-1)?.acts?.[0].arg === '提示' &&
    a?.k === '建议' && a.key === help.key && a.help === 'hint' && run(sheet, A(a)) === sheet &&
    BoardSectionSchema.safeParse(result.section).success && !LessonActSchema.safeParse({ ...a, help: 'score' }).success);
  const auto = { book: null, practiceHelp: { ...help, next: 'example' as const, automatic: true } };
  for (const text of ['想想从哪儿开始。', '想想从哪儿开始。[[建议 提示]]']) {
    const fitted = fitSection(parseBoard(text).section, sheet, auto);
    const [b, extra] = sectionActs(fitted.section);
    check('明确求助时即使漏写或重复提示，也只建议讲解 ' + text, !extra && b?.k === '建议' && b.help === 'example'
      && fitted.section.lines[0].text === '想想从哪儿开始。' && fitted.section.lines[0].acts?.[0].arg === '讲解');
  }
  check('只交草稿时老师没建议就不补，听完示范也不反复推荐', [
    fitSection(parseBoard('这一步是怎么想的？').section, sheet, src),
    fitSection(section, sheet, { book: null, practiceHelp: { ...help, next: null } }),
  ].every(r => !sectionActs(r.section).length));
  check('还在说、只给动作或已经翻离原题，不显示建议', [
    fitSection({ ...section, partial: true }, sheet, auto),
    fitSection(parseBoard('[[建议 讲解]]').section, sheet, auto),
    fitSection(parseBoard('[[建议 提示]]换一张纸。[[翻 白纸]]').section, sheet, auto),
  ].every(r => !sectionActs(r.section).some(a => a.k === '建议')));
  const changed = run(sheet, { t: 'practice', question: { ...question, start: 0 } });
  check('小问、课页或轮次变化以后，旧建议都不生效', [
    fitSection(result.section, changed, src), fitSection(result.section, sheet, { book: null }),
    fitSection(result.section, sheet, { book: null, practiceHelp: { ...help, base: '别课' } }),
    fitSection(result.section, run(sheet, { t: 'practice' }), src),
  ].every(r => !sectionActs(r.section).length));
  const choose = '[[气泡 想先怎么做？ 给点提示、讲一讲]]';
  const mark = parseBoard('[[气泡 这个字呢？ 听读音 鸟]]\n一起看。' + choose + '\n看这一排。[[气泡 再来一次？ 再听一遍]][[建议 讲解]]').section;
  const picked = fitSection(mark, sheet, auto), [bubble, extra] = sectionActs(picked.section);
  check('只在末句放首个适用的气泡，省去老师写的建议和自动建议，动作不改课页或播放进度', !extra &&
    picked.why.length === 2 && !picked.section.acts?.length && !picked.section.lines[0].acts?.length &&
    !picked.section.lines.at(-1)?.acts?.some(a => a.name === '建议') && bubble?.k === '气泡' &&
    bubble.actions.join() === '给点提示,讲一讲' && bubble.text === '想先怎么做？' && run(sheet, A(bubble)) === sheet &&
    BoardSectionSchema.safeParse(picked.section).success && !LessonActSchema.safeParse({ ...bubble, actions: ['评分'] }).success &&
    !LessonActSchema.safeParse({ ...bubble, icon: 'star' }).success);
  check('写错气泡、学科不符或选的动作此刻都用不了，仍照原来的办法给建议', [
    fitSection(parseBoard('一起看。[[气泡 读吗？ 听读音 鸟]]').section, sheet, auto),
    fitSection(parseBoard('一起看。[[气泡 看看？ 看答案]]').section, sheet, auto),
    fitSection(parseBoard('一起看。[[气泡 换个讲法？ 换个讲法、再听一遍]][[建议 讲解]]').section, sheet, { book: null, practiceHelp: { ...help, next: 'example' } }),
    fitSection(parseBoard('一起看。[[气泡 要提示吗？ 给点提示]]').section, sheet, { book: null, practiceHelp: { ...auto.practiceHelp, hint: false } }),
  ].every(r => {
    const [a, extra] = sectionActs(r.section);
    return !extra && a?.k === '建议' && a.help === 'example';
  }));
  const offer = parseBoard('一起看。' + choose).section;
  check('未定稿、只有动作、换小问、翻离原题和没有交题或讲解的页都不出气泡', [
    fitSection({ ...offer, partial: true }, sheet, auto), fitSection(parseBoard(choose).section, sheet, auto),
    fitSection(offer, changed, src), fitSection(parseBoard('一起看。' + choose + '[[翻 白纸]]').section, sheet, auto),
    fitSection(offer, sheet, { book: null }), fitSection(offer, sheet, { book: null, guidePage: '别课' }),
  ].every(r => !sectionActs(r.section).some(a => a.k === '气泡')));
  const guide = parseBoard('换个角度看。[[气泡 要不要换个讲法？ 换个讲法、再听一遍]]').section;
  const [again] = sectionActs(fitSection(guide, run(sheet, { t: 'practice' }), { book: null, guidePage: book.id }).section);
  check('核过位置的随书讲解也能给选择，不必交草稿', again?.k === '气泡' && again.actions.join() === '换个讲法,再听一遍');
  const target = { method: '配十', origin: 3, from: 0, page: 50, id: '格' };
  const options = { ...src, guideOptions: [{ target, slot: 2, peek: true, actions: ['给点提示' as const, '讲一讲' as const] }] };
  const pick = (arg: string, l = sheet) => fitSection(parseBoard('先看这里。[[气泡 看一看？ ' + arg + ']]').section, l, options);
  const exact = pick('给点提示 观察2');
  const [short] = sectionActs(exact.section);
  check('只让模型选号，服务端还原观察段和小问，序号不念给孩子', short?.k === '气泡' && short.target?.method === '配十'
    && short.target.peek && short.target.origin === 3 && short.target.from === 0 && exact.section.lines[0].text === '先看这里。'
    && BoardSectionSchema.safeParse(exact.section).success);
  check('未备的讲法、无效的观察和过期小问不能偷偷退回整题', [
    pick('给点提示 讲法1'), pick('讲一讲 观察2'), pick('换个讲法 讲法2'), pick('讲一讲 讲法2', changed),
    pick('讲一讲 讲法13'), pick('再听一遍 讲法2'), pick('给点提示 观察0'),
  ].every(r => !sectionActs(r.section).length));
}
// ——— 作业本上的课本例题 ———
{
  const photo = { src: 'captures/a.jpg', w: 1000, h: 1500 };
  const hw = run(lessonInit(), { t: 'photo', photos: [photo], pick: false, day: '2026-11-23' }, { t: 'view', box: B1 });
  const plain = run(lessonInit(), { t: 'photo', photos: [photo], pick: false });
  const src = { book: null, examples: [{ slot: 2, name: '跳八', printed: 75 }] };
  const { section } = parseBoard('先看课本上这道题。[[演示 1]][[演示 2]]\n看一看。[[演示 2]]');
  const result = fitSection(section, hw, src);
  const acts = sectionActs(result.section), a = acts[0];
  check('演示只认本轮标出的序号，前面没选上的不占名额', result.why.length === 2 && acts.length === 1 &&
    a?.k === '演示' && a.slot === 2 && a.name === '跳八' && a.printed === 75 &&
    result.section.lines[0].acts?.[1].do === a && BoardSectionSchema.safeParse(result.section).success);
  check('演示不翻页、不动窗，动作记录也不认越界序号', run(hw, A(a)) === hw && !LessonActSchema.safeParse({ ...a, slot: 3 }).success);
  const mixed = fitSection(parseBoard('先看一道题。[[演示 2]][[气泡 先听听？ 给点提示]]').section, hw, src);
  check('作业本只认演示，误写的课本气泡不影响看例题', sectionActs(mixed.section).length === 1 &&
    sectionActs(mixed.section)[0]?.k === '演示' && mixed.why.length === 1);
  check('普通照片页、课本页、没有本轮候选的作业本都不演示，旧的 do 也丢掉', [fitSection(section, plain, src), fitSection(section, lesson, src),
    fitSection(result.section, hw, { book: null })].every(r => !sectionActs(r.section).length && r.why.length === 3));
  const lead = parseBoard('[[演示 2]]\n一起看。[[演示 1]][[演示 2]]').section;
  const both = { ...src, examples: [...src.examples, { slot: 1, name: '添七', printed: 73 }] };
  const first = fitSection(lead, hw, both);
  check('第一句前已选过，同一节后面换题或重选都跳过', first.section.acts?.[0].do?.k === '演示' &&
    sectionActs(first.section).length === 1 && first.why.length === 2 && !sectionActs(lead).length);
}
// ——— 照片页、白纸页(阶段 3) ———
{
  const p1 = { src: 'captures/a.jpg', w: 2000, h: 1500 }, p2 = { src: 'captures/b.jpg', w: 1000, h: 1000 };
  const one = run(lessonInit(), { t: 'photo', photos: [p1], pick: true });
  const op = lessonPage(one);
  check('拍来一张:开一页照片页,铺上、窗移到它的顶上(当老师看了它)', one.at === PHOTO_PAGE && op?.kind === 'photo' && op.photos.length === 1 && op.pick && one.look?.label === '第1张' && one.look.n === 1 && valid(one), JSON.stringify(one));
  const both = run(one, { t: 'photo', photos: [p2, p1], pick: true });
  const bp = lessonPage(both);
  check('再拍一张:接在后面(拍过的不重复),窗移到新的那张', bp?.kind === 'photo' && bp.photos.map((x) => x.src).join() === 'captures/a.jpg,captures/b.jpg' && both.look?.label === '第2张' && both.look.box[1] === 780, JSON.stringify(both.look));
  check('照片一张一张从上往下连着:一张宽 1000,中间空 30', JSON.stringify(photoSheetBox([p1, p2], 1)) === '[0,780,1000,1780]');
  const full = run(lessonInit(), { t: 'photo', photos: Array.from({ length: 20 }, (_, i) => ({ src: `captures/${i}.jpg`, w: 10, h: 10 })), pick: true });
  check('张数不限;宽高不对的不收', (lessonPage(full) as { photos: unknown[] }).photos.length === 20 && LessonSchema.safeParse(full).success && run(lessonInit(), { t: 'photo', photos: [{ src: 'x', w: 0, h: 10 }], pick: true }).at === null);
  const day = run(lessonInit(), { t: 'photo', photos: [{ src: 'captures/a.jpg', w: 10, h: 10 }], pick: true, day: '2026-11-23' });
  const dp = lessonPage(day) as { title: string; day?: string; photos: { day?: string }[] };
  check('带 day 新开的照片页是作业本:名字「作业本」,拍来的记着今天', dp.title === HOMEWORK_TITLE && dp.day === '2026-11-23' && dp.photos[0].day === '2026-11-23' && LessonSchema.safeParse(day).success);
  const book = (['2026-11-19', '2026-11-20', '2026-11-20', '2026-11-23'] as const).map((d, i) => ({ src: `captures/${d}/${i}.jpg`, w: 1000, h: 1000, day: d }));
  check('作业本里照片之间:第一张上面留一周的,换天 100,同一天 30,换周 190;不是作业本的照旧', JSON.stringify(photoGaps(book, '2026-11-23')) === '[190,100,30,190]' && photoSheetBox(book, 1, '2026-11-23')[1] === 1290 && JSON.stringify(photoGaps(book)) === '[0,30,30,30]', JSON.stringify(photoGaps(book, '2026-11-23')));
  check('一周从星期一起', weekOf('2026-11-22') === '2026-11-16' && weekOf('2026-11-23') === '2026-11-23' && weekOf('2026-12-01') === '2026-11-30');
  const hwBook = run(lessonInit(), A({ k: '翻', page: { id: PHOTO_PAGE, kind: 'photo', title: HOMEWORK_TITLE, photos: book.slice(0, 3), pick: false, day: '2026-11-23' } }));
  check('一张都没有的作业本也铺得上', LessonSchema.safeParse(run(lessonInit(), A({ k: '翻', page: { id: PHOTO_PAGE, kind: 'photo', title: HOMEWORK_TITLE, photos: [], pick: false, day: '2026-11-23' } }))).success);
  const hw2 = run(hwBook, { t: 'photo', photos: [{ src: 'captures/2026-11-23/x.jpg', w: 1000, h: 500 }], pick: false, day: '2026-11-23' });
  check('作业本拍来的接在整本后面:窗移到它,看的是今天的第 1 张', (lessonPage(hw2) as { photos: unknown[] }).photos.length === 4 && hw2.look?.label === '第1张' && hw2.look.box[1] === photoSheetBox((lessonPage(hw2) as { photos: typeof book }).photos, 3, '2026-11-23')[1], JSON.stringify(hw2.look));
  const white = run(both, A({ k: '翻', page: { id: WHITE_PAGE, kind: 'white', title: WHITE_PAGE, pick: false } }), A({ k: '写', text: '23 + 18 =', size: '大' }), A({ k: '摆', kit: '点阵', params: { 行: '2', 每行: '9' }, size: '中' }));
  check('白纸页:不用先看,写、摆都落在整页那一条白纸条上', white.at === WHITE_PAGE && lessonStrip(white)?.key === WHITE_PAGE && lessonStrip(white)?.items.length === 2 && valid(white), JSON.stringify(white.pages.map((p) => p.id)));
  const back = run(white, { t: 'photo', photos: [], pick: true });
  check('没拍新的:回到照片页', back.at === PHOTO_PAGE);
  const again = run(back, A({ k: '翻', page: { id: WHITE_PAGE, kind: 'white', title: WHITE_PAGE, pick: false } }));
  check('翻回白纸页:原来写的都在,白纸条开着', again.strip === WHITE_PAGE && lessonStrip(again)?.items.length === 2);
}
done();
