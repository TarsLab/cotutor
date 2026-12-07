/**
 * 语文检查作业从零照片开口、逐句交付、存册和重开。老师、看图和 HOME 都在本次测试里。
 * 用故意念错的讲稿检查嘴能收到什么，以及孩子端逐句重放能否还原服务端的纸面。
 */
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { BoardSection } from '../src/board/presentation.ts';
import type { BookIndex, ConversationMessage, Lesson } from '../src/schema/index.ts';
import { check, done } from './_check.ts';
import { startFakeChat } from './_fake-bailian-chat.ts';
import { FAKE_RUNTIMES } from './_fake-teacher.ts';
import { kidSend } from './_kid-send.ts';
import { writeKeys } from './_keys.ts';

const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-pinyin-')));
process.env.HOME = scratch;
writeKeys(scratch, { payg: 'sk-test' });
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { homeworkPaper, lessonPage, lessonSection } = await import('../src/board/lesson.ts');
const { cardReadings, wordPinyin } = await import('../src/memory/card-readings.ts');
const { homeworkDays, homeworkEntries, keepHomework, keepHomeworkCard } = await import('../src/memory/homework.ts');
const { LessonSchema } = await import('../src/schema/lesson.ts');

const readings = await cardReadings(null);
for (const [char, word, py] of [['桥', '大桥', 'qiáo'], ['桥', '石桥', 'qiáo'], ['雪', '雪花', 'xuě'], ['柳', '柳树', 'liǔ'], ['行', '银行', 'háng'], ['行', '行走', 'xíng']]) {
  check(word + '的' + char + '只核出 ' + py, readings(char, word).join() === py);
}
check('孤立的行有几种音，未知词不借用别的组词', readings('行', '').length > 1 && !readings('行', '桥雪行柳').length);
check('词表没收的组合退回单字：单音字核出，多音字交回老师问清，词里没有这个字不算',
  readings('水', '喝水').join() === 'shuǐ' && !readings('喝', '喝水').length && !readings('桥', '大门').length);
const book: BookIndex = { v: 1, file: '课本', sha: '', title: '课本', layout: 'prose', toc: [], lessons: [], problems: [],
  pages: [{ n: 1, printed: 1, w: 100, h: 100, lines: [{
    text: '银行', x1: 0, x2: 20, y1: 0, y2: 10, z: 10, f: '', chars: [{ c: '银', x1: 0, x2: 10 }, { c: '行', x1: 10, x2: 20, py: 'xíng' }],
  }] }] };
check('同词教材注音与词典冲突时保留两音供交付层澄清', (await cardReadings(book))('行', '银行').length === 2);
// 老师写的田字格:每个字一个读音,教材在先;哪一步有两个读音就空着
const pinyin = await wordPinyin(null);
check('田字格配拼音:词表整个词、单字只有一个读音', pinyin('闪电').join() === 'shǎn,diàn' && pinyin('长大').join() === 'zhǎng,dà' && pinyin('五颜六色').join() === 'wǔ,yán,liù,sè');
check('田字格配拼音:多音字核不准空着', pinyin('喝水').join() === ',shuǐ' && pinyin('的').join() === '');
check('田字格配拼音:教材印在同一个词上的音为准', (await wordPinyin(book))('银行').join() === 'yín,xíng');

let script = '';
const teacher = await startFakeChat({ reply: () => ({ text: script, lineMs: 60 }) });
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
try {
  const { root } = await initWorkspace({ slug: 'cards', name: '小本', dir: join(scratch, 'ws') });
  const configFile = join(root, 'cotutor.json'), config = JSON.parse(readFileSync(configFile, 'utf8'));
  config.runtimes = FAKE_RUNTIMES;
  for (const t of Object.keys(config.tutors)) delete config.tutors[t].runtime;
  writeFileSync(configFile, JSON.stringify(config));
  const ws = loadWorkspace(root), tutor = 'chinese-tutor', via = { button: 'check' };
  let now = new Date(2026, 11, 2, 14);
  const ctx = createContext(ws, { now: () => now, look: async () => ({ ok: true, text: '', ms: 1 }) });
  const enter = async () => String(((await route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via })).json as { thread: string }).thread);
  const current = async (date: string, thread: string) => LessonSchema.parse(((await route('GET', '/api/kid/lesson?' + new URLSearchParams({ tutor, date, thread }), ctx)).json as { lesson: Lesson }).lesson);
  function paper(l: Lesson) {
    const p = lessonPage(l);
    if (p?.kind !== 'photo' || !p.day) throw new Error('没有当天作业本');
    return homeworkPaper(p.photos, p.day, p.origin, p.cardRuns);
  }
  const send = async (thread: string, text: string, reply: string, photos?: string[]) => {
    script = reply;
    const sent = await kidSend(ctx, tutor, { ...(thread ? { thread } : { via }), text, ...(photos ? { photos } : {}) });
    if (!sent.json.job) throw new Error(JSON.stringify(sent));
    for (let i = 0; ctx.runner.running(tutor) && i < 400; i++) await delay(25);
    await ctx.runner.flush();
    const date = String(sent.json.date);
    const index = JSON.parse(readFileSync(join(root, 'conversations', tutor, date + '.json'), 'utf8')) as { messages: ConversationMessage[] };
    return { lesson: await current(date, String(sent.json.thread)), msg: index.messages.find(m => m.job === sent.json.job)! };
  };
  const firstDay = '2026-12-02', thread = await enter(), start = await current(firstDay, thread);
  const bridge = '桥，读 qiáo。[[摆 字卡 桥 qiáo 大桥]]\n第二声，声调标在 a 上。';
  const unclear = await send(thread, '这个字拼音怎么写？', bridge);
  check('空册里没有指代，老师擅自猜了一个真实词也须澄清', unclear.msg.kidText?.includes('哪个词') && !paper(unclear.lesson).cards.length);
  const invented = await send(thread, '行怎么读？', '行，读 háng。[[摆 字卡 行 háng 银行]]');
  check('空册里只问多音字，不能替孩子编一个词核音', invented.msg.kidText?.includes('哪个词') && !paper(invented.lesson).cards.length);
  const first = await send(thread, '大桥的桥，拼音怎么写？', bridge);
  const one = paper(first.lesson), card = one.cards[0]?.card;
  check('零照片从检查作业方砖进，动作随首句，第二句标调', first.msg.section?.lines[0].acts?.[0].do?.k === '字卡' && first.msg.kidText?.includes('标在 a 上') && one.boxes.length === 0 && first.lesson.look?.card?.first);
  check('卡记录来源话题、轮次和当天；首卡占一个格', card?.thread === thread && card.job === first.msg.job && card.day === firstDay && one.cards.length === 1 && one.headers.length === 1);
  const [left, top, right, bottom] = one.cards[0].box;
  const width = right - left, height = bottom - top;
  check('作业本首张拼音字卡采用小档 120 的常竖格',
    Math.abs(Math.sqrt(width * height) - 120) < 1e-6 && Math.abs(height / width - Math.SQRT2) < 1e-6);
  const delivered = lessonSection(start, first.msg.section as BoardSection, first.msg.job);
  check('逐句回放与服务端定稿坐标相同', isDeepStrictEqual(paper(delivered), one), JSON.stringify(paper(delivered)));
  check('同一轮再次完整交付，仍只有一张卡', paper(lessonSection(delivered, first.msg.section!, first.msg.job)).cards.length === 1);
  const repeated = await send(thread, '再说一遍大桥的桥', bridge);
  check('同日重问仍念，原卡提亮', repeated.lesson.look?.card?.repeat && paper(repeated.lesson).cards.length === 1 && repeated.msg.kidText === first.msg.kidText);
  for (const action of ['行 xíng 银行', '行 háng', '桥 123 大桥']) {
    const bad = await send(thread, '再问一个字', '错误读音。[[摆 字卡 ' + action + ']]\n接下去仍然念错。');
    check(action + '先问清，错的讲稿和卡均未交付', bad.msg.kidText?.includes('哪个词') && !bad.msg.kidText.includes('念错') && !bad.msg.section?.lines.some(l => l.acts?.length) && paper(bad.lesson).cards.length === 1, bad.msg.kidText ?? '');
  }
  const wrongWord = await send(thread, '银行的行怎么读', '行，读 xíng。[[摆 字卡 行 xíng 行走]]');
  check('已给出银行，老师换成另一个确有的词也须澄清', wrongWord.msg.kidText?.includes('哪个词') && paper(wrongWord.lesson).cards.length === 1);
  const stone = await send(thread, '石桥的桥', '桥，读 qiǎo。[[摆 字卡 桥 qiáo 石桥]]');
  check('换词同音另印，孩子听到已经核过的音', stone.msg.kidText === '桥，读 qiáo。' && paper(stone.lesson).cards.length === 2);
  const photo = readFileSync(new URL('../grades/grade-2/agents/chinese-tutor/activities/例子图/借伞.jpg', import.meta.url));
  const src = ((await route('POST', '/api/kid/conversations/' + tutor + '/photos', ctx, { image: 'data:image/jpeg;base64,' + photo.toString('base64') })).json as { path: string }).path;
  await send(thread, '', '照片收到了。', [src]);
  await send(thread, '银行的行怎么读', '行，读 háng。[[摆 字卡 行 háng 银行]]');
  const last = await send(thread, '行走的行呢', '行，读 xíng。[[摆 字卡 行 xíng 行走]]');
  const mixed = paper(last.lesson), pb = mixed.boxes[0];
  check('照片前格组封住，照片后另起，两种行不合并', mixed.cards.map(c => c.card.word).join() === '大桥,石桥,银行,行走' && mixed.cards[1].box[3] < pb[1] && pb[3] < mixed.cards[2].box[1] && mixed.headers.length === 1);
  await Promise.all([keepHomeworkCard(ws.paths.homework, '语文', card), keepHomeworkCard(ws.paths.homework, '语文', card)]);
  const entries = await homeworkEntries(ws.paths.homework, '语文', firstDay);
  check('清单并发重放幂等、保留照片实际位置', entries.map(e => 'photo' in e ? e.photo : e.card.word).join() === ['大桥', '石桥', basename(src), '银行', '行走'].join());
  const resumed = await enter();
  check('同日回到原话题保留刚看的位置', resumed === thread && isDeepStrictEqual((await current(firstDay, resumed)).look, last.lesson.look));
  const fresh = await send('', '我们接着看看作业本', '从刚才问过的字接着看。');
  check('同日另开话题，从当天清单恢复整页坐标和词序', fresh.msg.thread !== thread && isDeepStrictEqual(paper(fresh.lesson), mixed));
  now = new Date(2026, 11, 3, 14);
  const tomorrow = await send(await enter(), '大桥的桥', bridge);
  check('跨日再问另起当天的卡', paper(tomorrow.lesson).cards.length === 5 && tomorrow.lesson.look?.card?.first);
  const days = await homeworkDays(ws.paths.homework, '语文');
  check('目录有照片优先首张，只有卡的日期用第一字', days[0]?.first === basename(src) && days[1]?.n === 0 && days[1]?.char === '桥');
  const orderDay = '2026-12-04';
  const work = join(root, src);
  await Promise.all([
    keepHomeworkCard(ws.paths.homework, '语文', { ...card, day: orderDay }),
    keepHomework(ws.paths.homework, '语文', orderDay, '1400-1.jpg', work),
    keepHomeworkCard(ws.paths.homework, '语文', { ...card, day: orderDay, word: '石桥' }),
  ]);
  check('同日照片和字卡紧接着到，清单按接收顺序写', (await homeworkEntries(ws.paths.homework, '语文', orderDay)).map(e => 'card' in e ? e.card.word : e.photo).join() === '大桥,1400-1.jpg,石桥');
  const oldDay = '2026-10-21';
  await keepHomeworkCard(ws.paths.homework, '语文', { ...card, day: oldDay });
  now = new Date(2026, 11, 5, 14);
  const browsing = await enter(), before = await current('2026-12-05', browsing);
  const q = new URLSearchParams({ tutor, date: '2026-12-05', thread: browsing, cursor: oldDay });
  const menu = (await route('GET', '/api/kid/homework/days?' + q, ctx)).json as { days: { day: string; char?: string }[] };
  check('未铺进来的纯字卡日期也有目录缩图', menu.days.some(d => d.day === oldDay && d.char === '桥'));
  await route('POST', '/api/kid/homework/earlier?' + q, ctx, {});
  const expanded = paper(await current('2026-12-05', browsing)), prev = paper(before);
  check('补进旧日字卡到负坐标，已铺的照片与每一格仍在原处', expanded.cards[0].card.day === oldDay && expanded.cards[0].box[1] < 0
    && isDeepStrictEqual(expanded.cards.slice(1), prev.cards) && isDeepStrictEqual(expanded.boxes, prev.boxes));
} finally { await teacher.close(); }
done();
