/** 讲稿里的动作落到页上(src/board/lesson-fit.ts):照页的文字层找框、先翻再看、落不了的记一句;铺着页的一节卡都不上页。书是 tests/_math-book.ts 造的,照片认出的字写在这里。 */
import { bookPageOf, fitActs, fitSection, lessonOpen, pageText, sectionActs, whitePage } from '../src/board/lesson-fit.ts';
import { photoText } from '../src/chalk/index.ts';
import { lessonInit, lessonPage, lessonSection, lessonStep, lessonStrip } from '../src/board/lesson.ts';
import { parseBoard } from '../src/board/parse.ts';
import { LessonSchema, LessonActSchema, type Lesson, type LineAct } from '../src/schema/index.ts';
import { mathIndexOf } from './_math-book.ts';
import { bookIndexOf, lessonBookOf } from './_book.ts';
import { check, done } from './_check.ts';

const book = lessonBookOf('数学二年级上册.pdf', mathIndexOf());
const src = { book };
const A = (name: LineAct['name'], arg = ''): LineAct => ({ name, arg });

// ——— 一课当一页 ———
const toc = bookPageOf(book, null);
check('目录当一页:id 是「册子#目录」,数学不开点字', toc?.id === '数学二年级上册.pdf#目录' && toc.title === '目录' && toc.layout === 'math' && toc.pick === false && toc.pages.join() === '1', JSON.stringify(toc));
const five = bookPageOf(book, '5的乘法口诀');
check('一课:照目录找到铺哪几页', five?.title === '5的乘法口诀' && five.pages.length >= 1 && five.cut >= 0, JSON.stringify(five));
check('没有这一课:null', bookPageOf(book, '没有这一课') === null);
const opened = lessonOpen(lessonInit(), book);
check('还没有页:先铺目录;有页就不动', opened.at === '数学二年级上册.pdf#目录' && lessonOpen(opened, book) === opened);

// ——— 圈、划、加点(语文:字头上印着拼音) ———
{
  const zh = lessonBookOf('语文一年级下册.pdf', bookIndexOf());
  const at = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: bookPageOf(zh, '小鱼吹泡泡')! } });
  const words = parseBoard('小鸟的鸟。[[气泡 一起认认这个字！ 听读音、看笔顺、学过的课文 鸟 niǎo]]').section;
  const chinese = { book: zh, bookSubject: '语文' };
  const [choice] = sectionActs(fitSection(words, at, chinese).section);
  check('语文课本的认字气泡带问的字和可选的拼音，不翻页也不写田字格', choice?.k === '气泡' && choice.char === '鸟' &&
    choice.py === 'niǎo' && choice.actions.join() === '听读音,看笔顺,学过的课文' && lessonStep(at, { t: 'act', act: choice }) === at);
  check('认字气泡只在语文课本内页用，数学气泡不进语文课', [
    fitSection(words, lessonOpen(lessonInit(), zh), chinese), fitSection(words, at, { book: zh, bookSubject: '英语' }),
    fitSection(parseBoard('看这里。[[气泡 想听吗？ 再听一遍]]').section, at, chinese),
  ].every(r => !sectionActs(r.section).length));
  for (const partial of [true, false]) {
    const raw = parseBoard('[[翻 古诗两首]]\n小鸟的鸟。[[请 说 鸟]][[气泡 认一认？ 看笔顺 鸟]]\n', { partial }).section;
    const { section, why } = fitSection(raw, at, { ...chinese, recallOnly: true });
    const line = section.lines[0];
    check('口头回顾只念讲稿，拦住句前翻页、跟读和新气泡' + (partial ? '（流式）' : '（定稿）'),
      raw.acts?.[0].name === '翻' && raw.lines[0].echo?.word === '鸟' && !!section.partial === partial && !section.acts &&
      line.text === '小鸟的鸟。' && !line.acts && !line.echo && why.length === 1);
  }
  const r = fitActs(at, [A('圈', '小鸟'), A('加点', '小鸟'), A('划', '泡泡圆圆的，像一个个小月亮'), A('圈', '飞呀')], { book: zh });
  const [ring, dot, hua, plain] = r.acts;
  const rb = ring.do?.k === '圈' ? ring.do.spots[0].box : null, db = dot.do?.k === '加点' ? dot.do.spots[0].box : null;
  check('圈:字头上有拼音就连拼音一起圈(框往上撑一个字高),加点只要字', !!rb && !!db && rb[0] === db[0] && rb[3] === db[3] && db[1] - rb[1] > (db[3] - db[1]) * 0.8, JSON.stringify([rb, db]));
  check('划一句跨了行:一行一截', hua.do?.k === '划' && hua.do.spots.length === 2 && hua.do.spots.every((x) => x.text === '泡泡圆圆的，像一个个小月亮'), JSON.stringify(hua.do));
  const pb = plain.do?.k === '圈' ? plain.do.spots[0].box : null;
  check('圈:头上没印拼音的,框就是字', !!pb && !!rb && pb[3] - pb[1] < (rb[3] - rb[1]) * 0.7, JSON.stringify([pb, rb]));
  const over = fitActs(at, [A('圈', '小鱼、小鸟、泡泡、井沿')], { book: zh });
  check('一句圈了 4 处:做前 3 处,给家长记一句', over.acts[0].do?.k === '圈' && over.acts[0].do.spots.length === 3 && over.why.length === 1 && over.why[0].includes('井沿') && over.why[0].includes('最多'), JSON.stringify(over.why));
}

// ——— 动作照先后落 ———
{
  const r = fitActs(opened, [A('翻', '5的乘法口诀'), A('看', '例 2'), A('盖', '5×1=5'), A('圈', '没有的字、5×1=5'), A('请', '圈、写')], src);
  const [fan, look, cover, ring, ask] = r.acts;
  check('翻:换成这一课的页', fan.do?.k === '翻' && fan.do.page.title === '5的乘法口诀');
  check('先翻再看:看的是新的那一课,换成框', look.do?.k === '看' && look.do.label === '例2' && look.do.box.length === 4, JSON.stringify(look));
  check('盖:照课本找到框', cover.do?.k === '盖' && cover.do.spots[0].text === '5×1=5');
  check('圈:找得到的那一处落,找不到的记一句', ring.do?.k === '圈' && ring.do.spots.length === 1 && r.why.length === 1 && r.why[0].includes('做了一部分') && r.why[0].includes('没有的字'), JSON.stringify([ring, r.why]));
  check('请:照写的', ask.do?.k === '请' && ask.do.ops.join() === '圈,写');
  check('落完的样子:这一课、看着例 2、盖着、请了圈和写', r.lesson.at === '数学二年级上册.pdf#5的乘法口诀' && r.lesson.look?.label === '例2' && lessonPage(r.lesson)!.teacher.marks.length === 2 && lessonPage(r.lesson)!.open.join() === '圈,写');
}
{
  const r = fitActs(opened, [A('翻', '没有这一课'), A('看', '例 9'), A('写', '5×2=10'), A('圈', '没有的字')], src);
  check('落不了的:不带 do,一处记一句(说清动作和原因)', r.acts.every((a) => !a.do) && r.why.length === 4 && r.why[0].includes('[[翻 没有这一课]]') && r.why[2].includes('看'), JSON.stringify(r.why));
  check('落不了的不改这节课', r.lesson === opened);
  const none = fitActs(lessonInit(), [A('看', '例 2'), A('翻', '6的乘法口诀')], { book: null });
  check('没有课本:看、翻课都落不了', none.acts.every((a) => !a.do) && none.why.length === 2 && none.why[1].includes('能翻的:白纸、作业'), JSON.stringify(none.why));
}
{
  // 白纸条:先看一道题,再摆、写
  const at = fitActs(opened, [A('翻', '6的乘法口诀'), A('看', '例 4'), A('摆', '点阵 6 行 6 个'), A('写', '大 6×6=36'), A('擦')], src);
  const strip = lessonStrip(fitActs(opened, at.acts.slice(0, 4).map(({ name, arg }) => ({ name, arg })), src).lesson);
  check('摆、写落进看着的那道题的白纸条', at.acts[2].do?.k === '摆' && at.acts[3].do?.k === '写' && strip?.key === '例4' && strip.items.length === 2 && at.why.length === 0, JSON.stringify([at.acts, at.why]));
  check('擦:落成擦上一样', at.acts[4].do?.k === '擦' && at.acts[4].do.all === false && lessonStrip(at.lesson)?.items.length === 1);
}

// ——— 一节里的动作 ———
{
  const parsed = parseBoard('[[翻 5的乘法口诀]]\n我们看例 2。[[看 例 2]]\n先别看答案。[[盖 5×1=5]] [[请 圈]]\n这里没有。[[圈 没有的字]]\n');
  const f = fitSection(parsed.section, opened, src);
  check('fitSection:第一句前面的先落,再一句一句', f.section.acts?.[0].do?.k === '翻' && f.section.lines[0].acts?.[0].do?.k === '看' && f.section.lines[1].acts?.every((a) => a.do) === true && !f.section.lines[2].acts?.[0].do && f.why.length === 1, JSON.stringify([f.section, f.why]));
  const acts = sectionActs(f.section);
  check('sectionActs:落好的照先后排', acts.map((a) => a.k).join() === '翻,看,盖,请');
  const after = acts.reduce((s: Lesson, a) => lessonStep(s, { t: 'act', act: a }), opened);
  check('照它落进状态', after.look?.label === '例2' && lessonPage(after)!.open.join() === '圈');
  check('没有动作的一节原样', fitSection(parseBoard('你好。\n').section, opened, src).section.lines[0].acts === undefined);
}

// ——— 数学课本上请点字不开 ———
{
  const f = fitActs(fitActs(opened, [A('翻', '5的乘法口诀')], src).lesson, [A('请', '点、圈')], src);
  check('数学课本上请点字:点字不开,圈照开,记一句', (f.acts[0].do as { ops: string[] }).ops.join() === '圈' && f.why.some((w) => w.includes('不能点字')), JSON.stringify(f));
}
// ——— 照片页:认出的题、字;白纸页 ———
{
  const ph = { src: 'captures/2026-11-16/1900-1.jpg', w: 2000, h: 1500 };
  const photos = { [ph.src]: { items: [], lines: [{ text: '3.心理辅导室的东面有(  )。', box: [100, 300, 700, 340] as const }], questions: [{ no: '3', box: [80, 280, 920, 600] as const }] } };
  const withPhoto = lessonStep(lessonInit(), { t: 'photo', photos: [ph], pick: false });
  const r = fitActs(withPhoto, [A('看', '第 3 题'), A('圈', '心理辅导室'), A('摆', '方向盘 上 东'), A('看', '第 9 题'), A('看', '第 1 张')], { book: null, photos });
  check('照片页:看第 3 题是题框;圈照认出的行找到;摆进那道题的白纸条', r.acts[0].do?.k === '看' && JSON.stringify((r.acts[0].do as { box: number[] }).box) === '[80,210,920,450]' && r.acts[1].do?.k === '圈' && r.acts[2].do?.k === '摆', JSON.stringify(r.acts.slice(0, 3)));
  check('照片页:认不出的题落不了,说一句;整张写「第 1 张」', !r.acts[3].do && r.why.some((w) => w.includes('第 9 题') && w.includes('认出的题')) && r.acts[4].do?.k === '看' && (r.acts[4].do as { label: string }).label === '第1张', JSON.stringify(r.why));
  const two = lessonStep(withPhoto, { t: 'photo', photos: [{ src: 'captures/2026-11-16/1900-2.jpg', w: 1000, h: 1000 }], pick: false });
  const t2 = fitActs(two, [A('看', '第 2 张第 3 题'), A('看', '第 1 张第 3 题')], { book: null, photos });
  check('两张都可能有第 3 题:写「第 2 张第 3 题」只在那一张里找', !t2.acts[0].do && t2.acts[1].do?.k === '看' && (t2.acts[1].do as { label: string }).label === '第1张第3题', JSON.stringify(t2.acts));
  const w = fitActs(withPhoto, [A('翻', '白纸'), A('写', '23 + 18 ='), A('看', '第 3 题'), A('翻', '作业')], { book: null, photos });
  check('翻 白纸:加一张白纸页;白纸上不用先看就能写;白纸上没有可看的;翻 作业 回到照片', w.acts[0].do?.k === '翻' && w.acts[1].do?.k === '写' && !w.acts[2].do && w.acts[3].do?.k === '翻' && w.lesson.at === '作业' && w.lesson.pages.length === 2, JSON.stringify(w.why));
  check('白纸页上写的落在白纸条上', lessonStrip(fitActs(withPhoto, [A('翻', '白纸'), A('写', '23 + 18 =')], { book: null }).lesson)?.items[0].kind === 'write' && whitePage().kind === 'white');
  check('照片页上没看哪道题:只有汉字的写照样弹田字格(卡在角上),算式要先看', (() => { const f = fitActs({ ...withPhoto, look: null }, [A('写', '闪电'), A('写', '23 + 18 =')], { book: null, photos }); return f.acts[0].do?.k === '写' && f.lesson.hanzi?.text === '闪电' && f.lesson.hanzi.box === null && !f.acts[1].do; })());
  check('还没拍照片:翻 作业 落不了', !fitActs(lessonInit(), [A('翻', '作业')], { book: null }).acts[0].do);
}
{
  const ph = { src: 'captures/2026-11-16/1900-2.jpg', w: 768, h: 1024 };
  const photos = { [ph.src]: { items: [], questions: [
    { section: 'C', no: '4', box: [790, 70, 990, 240] as const },
    { section: 'D', no: '4', box: [70, 650, 960, 720] as const },
  ], lines: [{ text: 'can fan cat', box: [300, 670, 690, 700] as const }] } };
  for (const day of [undefined, '2026-11-16']) {
    const lesson = lessonStep(lessonInit(), { t: 'photo', photos: [{ ...ph, src: 'first.jpg' }, ph], pick: true, day });
    const src = { book: null, photos };
    const { acts } = fitActs(lesson, [A('看', '第2张C4'), A('看', '第2张的 D部分第4题'), A('看', '第2张第4题'), A('看', '第4题'), A('看', '第1张D4')], src);
    const [pan, fan] = acts.map(a => a.do);
    check('同一张照片上下两栏都可定位，未写栏目或张数写错就不移动', pan?.k === '看' && fan?.k === '看' && pan.box[3] < fan.box[1] && fan.label === '第2张D部分第4题' && acts.slice(2).every(a => !a.do));
    const t = pageText(lessonPage(lesson)!, src);
    const notes = photoText(t.pages[1], t.blocks);
    check('给老师的页文字标出风扇题，有图无字的平底锅题也有叫法', notes.includes('D部分第4题 can fan cat') && notes.includes('C部分第4题'));
    const partial = { ...photos[ph.src], questions: photos[ph.src].questions.slice(0, 1), questionsPending: true as const };
    const first = fitActs(lesson, [A('看', '第2张第4题'), A('看', '第2张C4')], { book: null, photos: { [ph.src]: partial } });
    check('还在认这一张时，只认出 C4 也不会把没写栏的第四题跳到 C4', !first.acts[0].do && first.acts[1].do?.k === '看');
    const waiting = fitActs(lesson, [A('看', 'C4')], src);
    const complete = fitActs(lesson, [A('看', 'C4')], { book: null, photos: { ...photos, 'first.jpg': { items: [], lines: [], questions: [] } } });
    check('省略张数时，等其他照片也认完，能唯一找到 C4 才移窗', !waiting.acts[0].do && complete.acts[0].do?.k === '看');
  }
}
// 2026-12-15 英语检查作业，老师边翻白纸边示范问答；末尾的拍照区与板书共存。
{
  const day = '2026-12-15';
  const photos = ['2016-1', '2020-1'].map(n => ({ src: `captures/${day}/${n}.jpg`, w: 1000, h: 1200 }));
  const source = { book: null, photos: {
    [photos[0].src]: { items: [], lines: [
      { text: 'How many desks', box: [100, 100, 430, 145] as const },
      { text: 'are there?', box: [100, 160, 360, 200] as const },
    ], questions: [{ no: '3', box: [80, 80, 860, 240] as const }] },
    [photos[1].src]: { items: [], lines: [], questions: [] },
  } };
  const start = lessonStep(lessonInit(), { t: 'photo', photos, pick: true, day });
  const { sheets } = pageText(lessonPage(start)!, source);
  const view: Lesson['view'] = [0, sheets[1].top, 1000, sheets[1].top + 480];
  const q = 'How many teachers are there?', answer = 'There are five thousand teachers.';
  const direct = fitActs({ ...start, view }, [A('写', q)], source);
  check('孩子已经翻到下一张，直接写也跟着当前照片', lessonStrip(direct.lesson)?.key === '第2张');
  const empty = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    id: '作业', kind: 'photo', title: '作业本', day, pick: true, photos: [{ ...photos[0], day: '2026-12-14' }],
  } } });
  check('今天还没拍，不把板书放到昨天的作业上', !fitActs(empty, [A('写', q)], source).acts[0].do);
  const raw = parseBoard(`我们写下来。[[翻 白纸]][[写 ${q}]]\n再看回答。[[写 ${answer}]]`);
  const fitted = fitSection(raw.section, { ...start, view }, source);
  const acts = sectionActs(fitted.section);
  const shown = LessonSchema.parse(lessonSection(start, fitted.section));
  const strip = lessonStrip(shown);
  check('说完两句，问答在孩子眼前的照片底下，传给舞台的动作也带着落点', !raw.warnings.length && !fitted.why.length &&
    acts.length === 3 && acts[1].k === '写' && acts[1].anchor?.label === '第2张' && 'anchor' in LessonActSchema.parse(acts[1]) &&
    shown.pages.length === 1 && strip?.box[3] === sheets[1].top + sheets[1].height &&
    strip.items.map(it => it.kind === 'write' && it.text).join() === [q, answer].join(), JSON.stringify(fitted.why));
  const erased = fitActs(shown, [A('擦')], source);
  check('擦一次移掉整句，哪怕排成多行', lessonStrip(erased.lesson)?.items.length === 1);
  const over40 = fitActs(erased.lesson, [A('写', 'There are five thousand teachers in this town.')], source);
  check('长英文板书能随课保存', !over40.why.length && LessonSchema.safeParse(over40.lesson).success);
  const atQuestion = fitActs({ ...start, view }, [A('看', '第1张第3题'), A('翻', '白纸'), A('写', q)], source);
  check('刚指了题即使窗还没挪过去，翻白纸也在那道题下面写', !atQuestion.why.length &&
    lessonStrip(atQuestion.lesson)?.box[3] === sheets[0].top + 288, JSON.stringify(atQuestion.why));
  const after = fitActs(start, [A('翻', '白纸')], source).lesson;
  check('只翻白纸仍然留在作业本，没指定哪张就写在今天最后一张下方', !after.look && !lessonStrip(after) &&
    lessonStrip(fitActs(after, [A('写', q)], source).lesson)?.key === '第2张');
  const marks = fitActs(start, [A('看', '第1张'), A('圈', 'How many desks are there?'), A('看', '第2张'), A('圈', 'desks')], source);
  const ring = marks.acts[1].do;
  check('英文问句跨行分开圈，指定另一张且词没找到时不去第一页圈', ring?.k === '圈' && ring.spots.length === 2 &&
    !marks.acts[3].do && marks.why.length === 1, JSON.stringify(marks.why));
  const missing = fitActs(start, [A('看', '第9张'), A('圈', 'desks'), A('写', q), A('看', '第1张'), A('圈', 'desks')], source);
  check('指定的照片没找到就不在别处标，重新看对后能继续圈', missing.acts.slice(0, 3).every(a => !a.do) && missing.acts[4].do?.k === '圈');
  const partial = fitActs(start, [A('看', '第9题'), A('圈', 'desks')], source);
  check('题号没找到，照片上确实有的词仍能圈', !partial.acts[0].do && partial.acts[1].do?.k === '圈');
}
// ——— 同一份作业拍了几张:印的拼音每张都有。先找这一节老师刚看的那块,再找孩子眼前那张,再从最新拍的往前(2026-12-06) ———
{
  const day = '2026-12-06';
  const shots = ['1150-1', '1152-1', '1318-1'].map((n) => ({ src: `captures/${day}/${n}.jpg`, w: 1000, h: 1000 }));
  const sheet = { items: [], lines: [], questions: [], cells: [{ py: 'shī qù', wrote: '是去', box: [100, 250, 280, 290] as const }, { py: 'zhǔ yào', wrote: '', box: [500, 250, 700, 290] as const }] };
  const photos = Object.fromEntries(shots.map((ph) => [ph.src, sheet]));
  const src = { book: null, photos };
  const lesson = lessonStep(lessonInit(), { t: 'photo', photos: shots, pick: true, day });
  const t = pageText(lessonPage(lesson)!, src);
  const on = (box: readonly number[] | undefined): number | undefined => (box ? t.sheets.find((sh) => box[1] >= sh.top && box[3] <= sh.top + sh.height)?.n : undefined);
  const spot = (r: ReturnType<typeof fitActs>, k: number): readonly number[] | undefined => { const d = r.acts[k].do; return d?.k === '圈' ? d.spots[0].box : d?.k === '看' ? d.box : undefined; };
  const sh2 = t.sheets.find((sh) => sh.n === 2)!;
  const view: [number, number, number, number] = [0, sh2.top, 1000, sh2.top + 600];
  const bare = fitActs({ ...lesson, look: null, view: null }, [A('圈', 'zhǔ yào'), A('看', 'shī qù')], src);
  check('没看过、不知道孩子在看哪:圈、看都落在最新拍的那张(以前落在第 1 张)', on(spot(bare, 0)) === 3 && on(spot(bare, 1)) === 3, JSON.stringify(bare.acts));
  const looking = fitActs({ ...lesson, view }, [A('圈', 'zhǔ yào'), A('看', 'zhǔ yào')], src);
  check('孩子的窗停在第 2 张:圈、看都落在第 2 张,不管以前看过的第 1 张', on(spot(looking, 0)) === 2 && on(spot(looking, 1)) === 2, JSON.stringify(looking.acts));
  const fresh = fitActs({ ...lesson, view }, [A('看', '第3张'), A('圈', 'zhǔ yào')], src);
  check('这一节老师刚看了第 3 张(窗正要移过去):圈落在第 3 张,不照孩子原来的窗', on(spot(fresh, 1)) === 3, JSON.stringify(fresh.acts));
  const section = fitSection({ lines: [{ text: '看这张。', ask: false, acts: [A('看', '第1张')] }, { text: '这一格。', ask: false, acts: [A('圈', 'zhǔ yào')] }] }, { ...lesson, view }, src);
  check('一节里前一句看了、后一句圈:圈跟着这一节看的那块', on((section.section.lines[1].acts?.[0].do as { spots: { box: number[] }[] } | undefined)?.spots[0].box) === 1, JSON.stringify(section.section.lines[1].acts));
  check('没看过、窗没记下:以前看过的那块里有就在那块(拍完照窗移到第 1 张)', on(spot(fitActs({ ...lesson, view: null }, [A('圈', 'zhǔ yào')], src), 0)) === 1);
}
done();
