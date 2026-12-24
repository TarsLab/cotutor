/**
 * 课本做底(语文、数学的「课本」,activity 头上 base: textbook)服务端那一半:
 * 讲稿里的动作落到页上(src/board/lesson-fit.ts,翻、看、圈换成框);板此刻的样子里的课本(board-pack 的 bookSlateParts);
 * 全流程:还没放课本时不出方砖 → 放了以后点「课本」方砖(不拍照)→ 底是目录 → 老师翻到一课、看第 1 段再看第 2 段 → 孩子挪窗、点字记进日志 → 下一轮老师看到他在看哪里。
 * 书用 tests/_book.ts 造的那本;PDF 是个假文件,它的指纹对上一份事先写好的索引缓存(读 PDF 的那一层走 scripts/probe-book.mjs)。
 */
import type { BookGridTool } from '../src/schema/index.ts';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookIndexOf, bookSlate, lessonBookOf } from './_book.ts';
import { mathIndexOf, MW } from './_math-book.ts';
import { check, done } from './_check.ts';
import { kidSend } from './_kid-send.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';
import { writeKeys } from './_keys.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-board-book-')));
process.env.HOME = home;
writeKeys(home, { payg: 'sk-t' });
delete process.env.COTUTOR_WORKSPACE;

const { bookLesson, fitSection, lessonOpen } = await import('../src/board/lesson-fit.ts');
const { lessonSlateBits, slateOf } = await import('../src/runtime/context/board-pack.ts');
const { renderContextPack } = await import('../src/runtime/context/context-pack.ts');
const { parseActivity, checkActivity } = await import('../src/runtime/activity.ts');
const { readBoard } = await import('../src/runtime/journal/board-log.ts');
const { readIndex } = await import('../src/runtime/journal/store.ts');
const { readLesson } = await import('../src/runtime/journal/lesson-store.ts');
const { kidSaid } = await import('../src/memory/proposals.ts');
const { threadDigest } = await import('../src/runtime/context/thread-digest.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { draftKey, lessonInit, lessonPage } = await import('../src/board/lesson.ts');
const { ruleZones } = await import('../src/memory/textbook-zones-rules.ts');
const { vaultZonesDir, writeZonePages } = await import('../src/memory/textbook-zones.ts');
type Lesson = import('../src/schema/index.ts').Lesson;
type BoardSection = import('../src/schema/index.ts').BoardSection;

const ix = bookIndexOf();

// ---- 铺着页的一节:讲稿里的动作落到页上(纯函数) ----
{
  const b = lessonBookOf('语文一年级下册.pdf', ix);
  const raw = { section: { lines: [{ text: '我们来预习。', ask: false, acts: [{ name: '翻', arg: '小鱼吹泡泡' }, { name: '看', arg: '第 1 段' }] }, { text: '再看第二段。', ask: false, acts: [{ name: '看', arg: '第 2 段' }, { name: '圈', arg: '井沿、没有这个词' }] }] } as BoardSection };
  const fit = fitSection(raw.section, lessonOpen(lessonInit(), b), { book: b });
  check('落到页上:翻到这一课、看换成框;圈找得到的那一处,找不到的记一句', fit.section.lines[0].acts?.[0].do?.k === '翻' && (fit.section.lines[0].acts[1].do as { label: string }).label === '第1段' && (fit.section.lines[1].acts?.[1].do as { spots: unknown[] }).spots.length === 1 && fit.why.length === 1 && fit.why[0].includes('没有这个词'), JSON.stringify([fit.section, fit.why]));
  check('一课、目录铺哪几页', bookLesson(ix, '古诗两首')?.pages.map((p) => p.n).join() === '4,5' && bookLesson(ix, null)?.title === '目录' && bookLesson(ix, '没有') === null);
}

// ---- board: 里的课本 ----
{
  const fish = bookSlate(ix, '小鱼吹泡泡');
  check('一课:底是册名、课名、印的页码;全文一段一行,换页插一行,认字栏带读音', fish.show === '课本《语文一年级下册》:《小鱼吹泡泡》第 1–2 页' && fish.text[0] === '第 1 段 小鱼在水里吹泡泡。' && fish.text.includes('—— 第 2 页 ——') && fish.text.some((t) => t.startsWith('泡(pào)')), JSON.stringify(fish));
  const toc = bookSlate(ix, null);
  check('目录:一单元一行,课名后面是印的页码;下面的一首带点', toc.show.includes('目录') && toc.text[0] === '第一单元·阅读:1 小鱼吹泡泡(1)、2 古诗两首(3)、·静夜思(3)、·春晓(4)、语文园地一(5)' && toc.text[1] === '附录:识字表(8)', JSON.stringify(toc.text));
  const garden = bookSlate(ix, '语文园地一');
  check('语文园地:一个栏目一行', garden.text.filter((t) => t.startsWith('【')).length === 3 && garden.text.some((t) => t.startsWith('【日积月累】')), JSON.stringify(garden.text));
  const T = Date.parse('2026-11-14T10:00:00Z');
  const at = (s: number): string => new Date(T - s * 1000).toISOString();
  const key = '语文一年级下册.pdf#小鱼吹泡泡';
  const bits = lessonSlateBits(lessonInit());
  {
    // 你画的不说圈、划、加点:页上还有的都是上一轮的,老师这一轮一开口就收;遮、盖留到揭开,照说
    const { lessonStep } = await import('../src/board/lesson.ts');
    const { whitePage } = await import('../src/board/lesson-fit.ts');
    const spot = (text: string) => [{ text, box: [10, 10, 60, 40] as [number, number, number, number] }];
    let l = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: whitePage() } });
    for (const k of ['圈', '划', '加点', '盖'] as const) l = lessonStep(l, { t: 'act', act: { k, spots: spot(`${k}的字`) } });
    const drawn = lessonSlateBits(l).drawn ?? '';
    check('你画的:不说圈、划、加点,盖照说', drawn.includes('盖 盖的字') && !/圈|划|加点/.test(drawn), drawn);
    const hz = lessonStep(l, { t: 'act', act: { k: '写', text: '闪电', size: '中' } });
    check('你画的:田字格开着说一句,收了不说', (lessonSlateBits(hz).drawn ?? '').includes('田字格还开着:闪电') && !(lessonSlateBits(lessonStep(hz, { t: 'hanziOff', n: 1 })).drawn ?? '').includes('田字格'), lessonSlateBits(hz).drawn);
  }
  const s1 = slateOf({ page: { id: key, show: fish.show }, others: ['作业照片(1 张)'], events: [{ at: at(60), k: 'turn', job: '1000-1' }, { at: at(30), k: 'pick', text: '泡', base: key }, { at: at(20), k: 'view', text: '第 1 页:第 1–2 段', base: key }, { at: at(5), k: 'view', text: '第 2 页:课文后面的部分', base: key }], lesson: bits, now: T });
  check('board::底是这一页;页集说还铺过哪些;孩子在看是上一轮以后最后停下的地方;页上的字不在这里', s1.base === fish.show && s1.pages === '还铺过:作业照片(1 张)(翻回去写 [[翻 …]])' && s1.view === '第 2 页:课文后面的部分' && s1.did.join() === '点开看了笔顺:泡' && !('text' in s1), JSON.stringify(s1));
  const s2 = slateOf({ page: { id: key, show: fish.show }, others: [], events: [{ at: at(60), k: 'turn', job: '1000-1', told: [key] }, { at: at(50), k: 'view', text: '第 1 页', base: key }, { at: at(40), k: 'turn', job: '1000-2' }], lesson: bits, now: T });
  check('上一轮之前挪的不算「孩子在看」;只铺过这一页不写页集', s2.view === undefined && s2.pages === undefined, JSON.stringify(s2));
  const pack = renderContextPack({ at: '2026-11-14T10:00', plan: [], recent: [], slate: s1, pageNotes: [{ id: key, name: '《小鱼吹泡泡》', text: fish.text }] });
  check('上下文包里多一行「孩子在看」;页上的字是一条 <page> 笔记', pack.includes('    孩子在看: "第 2 页:课文后面的部分"') && pack.includes(`<page id="${key}" name="《小鱼吹泡泡》">\n第 1 段 小鱼在水里吹泡泡。`), pack.slice(pack.indexOf('board:')));
}

// ---- activity 头上的 base ----
{
  const file = (head: string): string => `---\nname: 试\ndescription: 试\n${head}\n---\n\n## 老师怎么带\n\n你是老师。\n第一句: 好。\n收: 好。\n`;
  const issues = (head: string, level = 'fix'): string[] => checkActivity(parseActivity(file(head)).activity).filter((i) => i.level === level).map((i) => i.text);
  check('base: textbook、base: homework 读得出', parseActivity(file('base: textbook')).activity.base === 'textbook' && parseActivity(file('base: homework')).activity.base === 'homework' && !issues('base: textbook').length && !issues('base: homework').length);
  check('base 写了不认得的:要改', issues('base: 课本').some((t) => t.includes('不认得')));
  check('reply: mouth 读得出;写错要改', parseActivity(file('base: homework\nreply: mouth')).activity.reply === 'mouth' && !issues('reply: mouth').length && issues('reply: 嘴').some((t) => t.includes('不认得')));
  check('listen: open 读得出;写错要改', parseActivity(file('base: homework\nlisten: open')).activity.listen === 'open' && !issues('listen: open').length && issues('listen: 一直').some((t) => t.includes('不认得')));
}

// ---- 全流程 ----
{
  const teacher = await startFakeTeacher();
  process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;
  const { root } = await initWorkspace({ slug: 'book', name: '小书', dir: join(home, 'ws-book') });
  const cfgFile = join(root, 'cotutor.json');
  const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as { runtimes: unknown; tutors: Record<string, { runtime?: string }> };
  cfg.runtimes = { ...FAKE_RUNTIMES };
  for (const t of Object.values(cfg.tutors)) delete t.runtime;
  writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
  let now = new Date(2026, 10, 14, 10, 0);
  const ctx = createContext(loadWorkspace(root), { now: () => now });
  const T = 'chinese-tutor';
  const date = '2026-11-14';
  const wait = async (): Promise<void> => { for (let i = 0; i < 200 && ctx.runner.running(T); i++) await new Promise((r) => setTimeout(r, 25)); await ctx.runner.flush(); };
  const promptOf = (job: string): string => (JSON.parse(readFileSync(join(root, 'conversations', T, `${date}.${job}.run.json`), 'utf8')) as { prompt: string }).prompt;
  const index = (): { messages: { job: string; base?: string; section?: BoardSection; warnings?: string[] }[] } => JSON.parse(readFileSync(join(root, 'conversations', T, `${date}.json`), 'utf8'));
  const ws = loadWorkspace(root);

  const h = (await route('GET', '/api/kid/home', ctx)).json as import('../src/app/http/app.ts').KidHome;
  check('还没放课本:语文、数学的牌上都不出「课本」,点了 400', h.pages.filter((c) => c.tutor === T || c.tutor === 'math-tutor').every((c) => !c.tiles?.some((x) => x.id === 'textbook')) && (await kidSend(ctx, T, { text: '', via: { button: 'textbook' } })).status === 400, JSON.stringify(h.pages.map((c) => c.tiles)));
  const parentTile = ((await route('GET', '/api/parent/home', ctx)).json as { tutors: { name: string; tiles: { id: string; noBook?: string }[] }[] }).tutors.find((t) => t.name === T)?.tiles.find((x) => x.id === 'textbook');
  const parentPage = (await route('GET', '/parent/home', ctx)).html ?? '';
  check('家长端的课本方砖提示缺本科教材，有上传入口', Boolean(parentTile?.noBook?.includes('这学期的语文课本')) && parentPage.includes("href: '/parent/books'") && parentPage.includes('去传 ›'), JSON.stringify(parentTile));

  // 话题里课本不在了(终端 send、进来以后家长挪走了):老师的底说没有,家长端记一行
  const none = await ctx.runner.send(T, { from: 'kid', text: '我想看课本', newThread: true, activity: { name: '课本', params: {} } });
  await wait();
  const pr0 = promptOf(String(none.job));
  check('教材文件夹里没有课本 PDF:底说没有、请家长放;家长端记一行', pr0.includes('底: "课本:教材文件夹里没有语文的课本 PDF(请家长放进 vault 的教材文件夹)"') && (index().messages.find((m) => m.job === none.job)?.warnings ?? []).some((w) => w.includes('没有语文的课本')), pr0.slice(pr0.indexOf('board:'), pr0.indexOf('board:') + 160));

  // 放一本:假 PDF + 对得上指纹的索引缓存
  const pdf = Buffer.from('%PDF-1.4 假的,只为算指纹\n');
  mkdirSync(ws.paths.textbooks, { recursive: true });
  writeFileSync(join(ws.paths.textbooks, '语文一年级下册.pdf'), pdf);
  writeFileSync(join(ws.paths.textbooks, '数学一年级下册.pdf'), pdf);
  const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  mkdirSync(join(root, '.cotutor', 'textbooks'), { recursive: true });
  writeFileSync(join(root, '.cotutor', 'textbooks', `${sha}.json`), JSON.stringify({ ...ix, sha }));

  now = new Date(2026, 10, 14, 10, 5);
  const tile = ((await route('GET', '/api/kid/home', ctx)).json as typeof h).pages.find((c) => c.tutor === T)?.tiles?.find((x) => x.id === 'textbook');
  check('放了课本:首页的语文「课本」方砖出来,铺课本(孩子端不到拍照屏)', tile?.base === 'textbook', JSON.stringify(tile));
  const first = await kidSend(ctx, T, { text: '', via: { button: 'textbook' } });
  await wait();
  const job1 = String(first.json.job);
  const thread = String(first.json.thread);
  const pr1 = promptOf(job1);
  check('点方砖进来(不拍照):话题记 base: textbook;底是目录,目录的字是一条 <page>(一单元一行)', index().messages.find((m) => m.job === job1)?.base === 'textbook' && pr1.includes('底: "课本《语文一年级下册》:目录(还没翻到哪一课)"') && pr1.includes('<page id="语文一年级下册.pdf#目录" name="目录">\n第一单元·阅读:1 小鱼吹泡泡(1)'), pr1.slice(pr1.indexOf('board:'), pr1.indexOf('board:') + 200));

  now = new Date(2026, 10, 14, 10, 6);
  const second = await kidSend(ctx, T, { text: '我要预习小鱼', thread });
  await wait();
  const job2 = String(second.json.job);
  const m2 = index().messages.find((m) => m.job === job2);
  const s2 = m2?.section;
  const l2 = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  check('老师写的动作落到页上:第一句念完翻、看第 1 段;第二句念完看第 2 段、圈、请圈', s2 !== undefined && s2.lines[0].acts?.map((a) => a.do?.k).join() === '翻,看' && s2.lines[1].acts?.map((a) => a.do?.k).join() === '看,圈,请', JSON.stringify(s2));
  const resume = async (th: string) => ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${th}&resume=1`, ctx)).json as { lesson: Lesson | null }).lesson;
  const beforeExpiry = now;
  check('刷新按指定话题取原课页，没有课页时回首页', (await resume(thread))?.at === l2.at && await resume(none.thread) === null);
  now = new Date(now.getTime() + (ws.config.kid.resumeHours + 1) * 3_600_000);
  check('超过续课时限后刷新回首页', await resume(thread) === null);
  now = new Date(beforeExpiry.getTime() + 86_400_000);
  check('隔天刷新回首页', await resume(thread) === null);
  now = beforeExpiry;
  const file = join(root, 'conversations', T, date + '.json');
  const savedIndex = readFileSync(file, 'utf8');
  const finished = JSON.parse(savedIndex);
  finished.booked[thread] = date;
  writeFileSync(file, JSON.stringify(finished));
  check('已记账的话题不能刷新续课', await resume(thread) === null);
  const changed = JSON.parse(savedIndex);
  changed.sessions[thread].runtime = 'retired';
  writeFileSync(file, JSON.stringify(changed));
  check('原话题的运行时已更换，刷新回首页', await resume(thread) === null);
  writeFileSync(file, savedIndex);
  check('一节课的状态:这一课、看着第 2 段、圈着井沿', l2.at === '语文一年级下册.pdf#小鱼吹泡泡' && l2.look?.label === '第2段' && lessonPage(l2)!.teacher.marks.map((m) => m.text).join() === '井沿', JSON.stringify(l2));
  check('圈的词课本里没有:家长端记一行', (m2?.warnings ?? []).some((w) => w.includes('没有这个词')), JSON.stringify(m2?.warnings));
  check('翻到这一课以前的那一轮:给了目录的字(记了 told)', (await readBoard(ws, T, date, thread)).some((e) => e.k === 'turn' && [e.told].flat().includes('语文一年级下册.pdf#目录')));

  // 孩子在板上:点字(嘴念这个字)、挪窗(记成一句、不念、不催)
  const base = '语文一年级下册.pdf#小鱼吹泡泡';
  const pick = await ctx.runner.boardEvent(T, date, { k: 'pick', thread, text: '泡', base });
  const view = await ctx.runner.boardEvent(T, date, { k: 'view', thread, base, box: [0, 1385, 1000, 1985] });
  check('点字:嘴念这个字;挪窗:不念', pick?.say === '泡' && view?.say === null, JSON.stringify([pick, view]));
  // 旧话题只有窗和低清截图，也能直接找到 PDF 页；新舞台回报实际停下来的物理页。
  const previewPath = `/api/kid/conversations/${T}/preview`;
  const textbookLive = async () => {
    const home = (await route('GET', '/api/kid/home', ctx)).json as typeof h;
    return home.pages.find((c) => c.tutor === T)?.tiles?.find((x) => x.id === 'textbook')?.live;
  };
  await route('PUT', previewPath, ctx, { thread, image: 'data:image/jpeg;base64,/9j/2Q==' });
  const legacy = await textbookLive();
  check('旧截图上的课本按窗的位置取 PDF 第 3 页', legacy?.pdf?.book === '语文一年级下册.pdf' && legacy.pdf.page === 3 && !legacy.image, JSON.stringify(legacy));
  const inClass = lessonPage(l2);
  check('首页沿用课本页已经算好的页脚裁剪量', inClass?.kind === 'book' && inClass.cut > 0 && legacy?.pdf?.cut === inClass.cut, JSON.stringify(legacy?.pdf));
  const savePage = (page: string, pdfPage: number) => route('PUT', previewPath, ctx, { thread, page, pdfPage });
  check('舞台停回 PDF 第 2 页，首页跟着换页', (await savePage(base, 2)).status === 200 && (await textbookLive())?.pdf?.page === 2);
  check('别课迟到的页码和本课以外的页码不覆盖当前页', (await savePage('目录', 3)).status === 400 && (await savePage(base, 1)).status === 400 && (await textbookLive())?.pdf?.page === 2);
  const bad = await Promise.all([
    ctx.runner.boardEvent(T, date, { k: 'view', thread, base, box: [0, 1] }),
    ctx.runner.boardEvent(T, date, { k: 'view', thread, base: '没有.pdf#小鱼吹泡泡', box: [0, 0, 1, 1] }),
    ctx.runner.boardEvent(T, date, { k: 'view', thread, base: 'captures/a.jpg', box: [0, 0, 1, 1] }),
    ctx.runner.boardEvent(T, date, { k: 'pick', thread, text: '泡', base: '../x.pdf#小鱼吹泡泡' }),
  ]);
  check('不对的不记:框不是四个数、不是现在这一页(别的册子、照片、越界的册名)', bad.every((x) => x === null), JSON.stringify(bad));
  const log = await readBoard(ws, T, date, thread);
  const v = log.find((e) => e.k === 'view');
  check('挪窗记成一句:哪一页、看得见什么', v?.k === 'view' && v.text === '第 2 页:第 2–3 段', JSON.stringify(v));

  // 课本的田字格里写字:落进孩子的一层、记进板的日志;不对的不收
  const cell = await ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.0', strokes: [[[100, 120], [880, 900]], [[500, 80], [500, 950]]], text: '泡' });
  const badCells = await Promise.all([
    ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '../2', strokes: [] }),
    ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.1', strokes: [[[100, 5000]]] }),
    ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.1', strokes: 'x' }),
  ]);
  const lCell = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  const cellLog = (await readBoard(ws, T, date, thread)).filter((e) => e.k === 'cell');
  check('田字格里写好了:状态里这一格两笔,日志记照着哪个字写的;请着用笔也不替他交', cell?.say === null && !('asked' in cell) && lessonPage(lCell)!.kid.cells?.['2.0']?.length === 2 && cellLog.length === 1 && cellLog[0].k === 'cell' && cellLog[0].text === '泡', JSON.stringify([cell, lessonPage(lCell)!.kid.cells, cellLog]));
  check('田字格:id 不对、坐标出格、笔画不是数组都不收', badCells.every((x) => x === null), JSON.stringify(badCells));
  // 白板写一笔存一笔:同一格又写了一笔;另一格写了又擦掉
  await ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.0', strokes: [[[100, 120], [880, 900]], [[500, 80], [500, 950]], [[200, 700], [800, 700]]], text: '泡' });
  for (const strokes of [[[[100, 120], [880, 900]]], []]) await ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.1', strokes, text: '泡' });
  // 点读了两回:从标题读到第 2 段停了;第 3 段 0.75 倍速读到了最后。不叫老师,下一轮老师在「孩子做的」里看到
  const read1 = await ctx.runner.boardEvent(T, date, { k: 'read', thread, base, from: 0, to: 2 });
  const read2 = await ctx.runner.boardEvent(T, date, { k: 'read', thread, base, from: 3, to: 3, done: true, rate: 0.75 });
  const badReads = await Promise.all([
    ctx.runner.boardEvent(T, date, { k: 'read', thread, base, from: -1, to: 2 }),
    ctx.runner.boardEvent(T, date, { k: 'read', thread, base, from: 0, to: 1.5 }),
    ctx.runner.boardEvent(T, date, { k: 'read', thread, base: '语文一年级下册.pdf#目录', from: 0, to: 1 }),
  ]);
  check('点读了一回:记一笔,不念;号不对、不是现在这一页的不收', read1?.say === null && read2 !== null && badReads.every((x) => x === null) && (await readBoard(ws, T, date, thread)).filter((e) => e.k === 'read').length === 2, JSON.stringify([read1, read2, badReads]));
  // 编程助手改好了这一课的分块(vault 的 教材/.zones/):第 2 段写了给老师的话、念法,还量了一个自己起名的填空格;孩子在那一格里填了
  let sayId = '';
  {
    const rz = ruleZones({ ...ix, sha });
    const edited = [2, 3].map((n) => {
      const zp = structuredClone(rz.find((z) => z.page === n)!);
      for (const z of zp.zones) if (z.label === '第 2 段') {
        z.teacher = { goal: '读出小鱼的话', hint: '先找引号', answers: [{ at: ['泡泡格'], ok: ['月亮'] }] };
        z.say = '小鱼说泡泡像月亮。';
        sayId = z.id;
        if (n === 2) z.regions = [{ id: '泡泡格', kind: 'write', label: '「像一个个」后面的空', box: [z.box[0], z.box[1], z.box[0] + 20, z.box[1] + 10], src: 'measured' }];
      }
      return zp;
    });
    await writeZonePages(vaultZonesDir(ws.paths.textbooks, sha), { title: ix.title, sha }, edited, 'agent');
  }
  const named = await ctx.runner.boardEvent(T, date, { k: 'cell', thread, base, id: '2.泡泡格', strokes: [[[100, 120], [880, 900]]], blank: true });
  check('量的格(id 是编程助手起的名字)也收', named !== null && (await readBoard(ws, T, date, thread)).some((e) => e.k === 'cell' && e.id === '2.泡泡格'), JSON.stringify(named));
  now = new Date(2026, 10, 14, 10, 6, 20);
  const third = await kidSend(ctx, T, { text: '这个字怎么读', thread });
  await wait();
  const pr3 = promptOf(String(third.json.job));
  check('下一轮:孩子做的里说他点读了哪几段、在哪停的', pr3.includes('自己点了课文听(点读的配音):从标题读到第 2 段,在第 2 段停了') && pr3.includes('自己点了课文听(点读的配音,0.75 倍速):读了第 3 段,读完了全文'), pr3.slice(pr3.indexOf('board:'), pr3.indexOf('board:') + 700));
  check('下一轮:孩子做的里说他在田字格里写了几个、照着哪个字;同一格写了几笔还是一个字,擦掉的不算', pr3.includes('在田字格里写了 1 个字(照着「泡」写的),写成什么样看图') && pr3.includes('擦掉了格子里写的'), pr3.slice(pr3.indexOf('board:'), pr3.indexOf('board:') + 500));
  check('下一轮:填的空照分块的名字说', pr3.includes('在页上的空(方框、括号)里填了 1 处:「第 2 段的「像一个个」后面的空」,填的什么看图'), pr3.slice(pr3.indexOf('board:'), pr3.indexOf('board:') + 900));
  check('下一轮:窗里那一段只给老师的话(练什么、卡住怎么引、答案照格子的名字)', pr3.includes('给老师的:') && pr3.includes('- "第 2 段:练 读出小鱼的话"') && pr3.includes('卡住了:先找引号') && pr3.includes('答案 「像一个个」后面的空:月亮'), pr3.slice(pr3.indexOf('board:'), pr3.indexOf('board:') + 1200));
  check('下一轮:底是这一课,这一课的字分好段(第一次看到,给一条 <page>);他点了什么、最近点的、他在看哪里', pr3.includes('底: "课本《语文一年级下册》:《小鱼吹泡泡》第 1–2 页"') && pr3.includes('第 1 段 小鱼在水里吹泡泡。') && pr3.includes('点开看了笔顺:泡') && pr3.includes('孩子在看: "第 2 页:第 2–3 段"'), pr3.slice(pr3.indexOf('board:'), pr3.indexOf('board:') + 400));
  // 点读一块:点了第 2 段听它的念法(声音孩子端自己放),记一笔、不叫老师;下一轮老师看到
  const heard = await ctx.runner.boardEvent(T, date, { k: 'hear', thread, base, text: '第 2 段' });
  const badHear = await Promise.all([ctx.runner.boardEvent(T, date, { k: 'hear', thread, base, text: '' }), ctx.runner.boardEvent(T, date, { k: 'hear', thread, base: '语文一年级下册.pdf#目录', text: '第 2 段' })]);
  check('点读一块:记一笔,不念;没叫法、不是现在这一页的不收', heard?.say === null && badHear.every((x) => x === null) && (await readBoard(ws, T, date, thread)).filter((e) => e.k === 'hear').length === 1, JSON.stringify([heard, badHear]));
  now = new Date(2026, 10, 14, 10, 8);
  const fourth = await kidSend(ctx, T, { text: '不存在的课', thread });
  await wait();
  const pr4 = promptOf(String(fourth.json.job));
  const m4 = index().messages.find((m) => m.job === fourth.json.job);
  const l4 = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  check('下一轮:孩子做的里说他点了哪一块听', pr4.includes('自己点了「第 2 段」听(点读的配音)'), pr4.slice(pr4.indexOf('board:'), pr4.indexOf('board:') + 600));
  check('再下一轮:这一课的字不重给;翻不到的课还在这一课,家长端记一行', !pr4.includes('<page ') && l4.at === '语文一年级下册.pdf#小鱼吹泡泡' && (m4?.warnings ?? []).some((w) => w.includes('坐井观天')), JSON.stringify(m4?.warnings));
  // 孩子在课本上点了、揭了、挪了:一节课的状态里也有
  check('点字、挪窗也落进一节课的状态', lessonPage(l4)!.kid.picked.join() === '泡' && JSON.stringify(l4.view) === '[0,1385,1000,1985]', JSON.stringify(l4));

  // 孩子端取课本:PDF(能分段取)、几页的行和字
  const got = await route('GET', `/api/kid/textbook/pdf?b=${encodeURIComponent('语文一年级下册.pdf')}`, ctx);
  const lines = (await route('GET', `/api/kid/textbook/lines?b=${encodeURIComponent('语文一年级下册.pdf')}&p=2-3`, ctx)).json as { pages: { n: number; lines: { text: string }[] }[] };
  check('孩子端取课本:PDF 给文件;几页的行和字只给要的那几页', got.status === 200 && got.contentType === 'application/pdf' && Boolean(got.file?.endsWith('语文一年级下册.pdf')) && lines.pages.map((p) => p.n).join() === '2,3' && lines.pages[0].lines.some((l) => l.text === '小鱼在水里吹泡泡。'));
  const base0 = (await route('GET', `/api/kid/textbook/base?tutor=${T}`, ctx)).json as { lesson: Lesson | null; toc: { page: { kind: string; title: string; pages: number[]; src: string; pick: boolean } } | null };
  const at0 = base0.lesson ? lessonPage(base0.lesson) : null;
  const toc0 = base0.toc?.page;
  check('课本话题刚开:老师翻到过《小鱼吹泡泡》,孩子端要来的就是那一课;目录也一起给(这一科这学期那一册、目录那几页、能点字)', at0?.title === '小鱼吹泡泡' && toc0?.kind === 'book' && toc0.title === '目录' && toc0.pages.join() === '1' && toc0.src === '语文一年级下册.pdf' && toc0.pick === true, JSON.stringify(base0));
  check('英语老师没有课本:lesson 是 null;没有这位老师 404', ((await route('GET', '/api/kid/textbook/base?tutor=english-tutor', ctx)).json as { lesson: unknown }).lesson === null && (await route('GET', '/api/kid/textbook/base?tutor=nobody', ctx)).status === 404);
  check('一节课的状态:老师、日期、话题不对的 404;没有的 lesson 是 null', (await route('GET', `/api/kid/lesson?tutor=nobody&date=${date}&thread=${thread}`, ctx)).status === 404 && (await route('GET', `/api/kid/lesson?tutor=${T}&date=x&thread=${thread}`, ctx)).status === 404 && ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=0000-9`, ctx)).json as { lesson: unknown }).lesson === null);
  const nf = await Promise.all([route('GET', `/api/kid/textbook/pdf?b=${encodeURIComponent('../cotutor.json')}`, ctx), route('GET', '/api/kid/textbook/pdf?b=x.pdf', ctx), route('GET', `/api/kid/textbook/lines?b=${encodeURIComponent('语文一年级下册.pdf')}&p=x`, ctx)]);
  check('越界、不在、页写错:404', nf.every((r) => r.status === 404));
  // 点读:第 k 块第 s 句的声音,字由服务端照课本取,用这位老师点读的声音合成(假配音)
  const { startFakeTts, WORD_MS } = await import('./_fake-tts.ts');
  const tts = await startFakeTts();
  process.env.COTUTOR_TTS_ENDPOINT = tts.url;
  const rd = (q: string, tutor = T) => route('GET', `/api/kid/textbook/read?tutor=${tutor}&b=${encodeURIComponent('语文一年级下册.pdf')}&${q}`, ctx);
  const r0 = await rd('p=2-3'), rAudio = await rd('p=2-3&audio=1'), rAgain = await rd('p=2-3');
  const said = tts.requests[0];
  const flat = (said?.text ?? '').replace(/\s+/g, '');
  const at = (sent: string): number => (Array.from(flat.slice(0, flat.indexOf(sent))).length + 1) * WORD_MS;
  const times = (r0.json as { times: number[][]; end: number }).times;
  check('点读:整篇一次合成(SSE 带字的时间;语文出厂的龙安灵心走 3.1-plus),一块一行', tts.requests.length === 1 && said.sse === true && said.model === 'qwen-audio-3.1-tts-plus' && said.voice === 'longanlingxin_v3.1' && said.text.split('\n')[0] === '小鱼吹泡泡' && said.text.split('\n').length === 4, JSON.stringify(tts.requests));
  check('点读:回每块每截从第几毫秒起(第 2 段第 5 截「泡泡飞呀飞」照字对上)', r0.status === 200 && times.map((x) => x.length).join() === '1,1,6,2' && times[0][0] === WORD_MS && times[2][4] === at('泡泡飞呀飞') && times[3][0] === at('小鸟听了'), JSON.stringify([r0.json, flat]));
  check('点读:audio=1 给那份声音;再要不再合成', rAudio.status === 200 && rAudio.contentType === 'audio/mpeg' && readFileSync(rAudio.file!, 'utf8') === `fake-mp3:longanlingxin_v3.1:${said.text}` && rAgain.status === 200 && tts.requests.length === 1, JSON.stringify([rAudio, tts.requests.length]));
  const rBad = await Promise.all([rd('p=x'), rd('p=2-3', 'nobody'), route('GET', `/api/kid/textbook/read?tutor=${T}&b=${encodeURIComponent('没有这本.pdf')}&p=2-3`, ctx)]);
  check('点读:页写错、没有这位老师、没有这本书:404', rBad.every((r) => r.status === 404), JSON.stringify(rBad.map((r) => r.status)));
  const sy = (z: string) => route('GET', `/api/kid/textbook/say?tutor=${T}&b=${encodeURIComponent('语文一年级下册.pdf')}&p=2-3&z=${encodeURIComponent(z)}`, ctx);
  const n0 = tts.requests.length;
  const [say1, say2, sNone] = [await sy(sayId), await sy(sayId), await sy('没有这块')];
  check('点读一块:照分块的念法用点读的声音合成、回声音;再要不再合成;没有这块(或没写念法)404', say1.status === 200 && say1.contentType === 'audio/mpeg' && readFileSync(say1.file!, 'utf8') === 'fake-mp3:longanlingxin_v3.1:小鱼说泡泡像月亮。' && say2.status === 200 && tts.requests.length === n0 + 1 && sNone.status === 404, JSON.stringify([say1.status, say1.file, sNone.status, tts.requests.slice(n0)]));
  delete process.env.COTUTOR_TTS_ENDPOINT;
  await tts.close();

  // ---- 目录能点:孩子端要目录时一起要能点的那几项;一课里按「目录」回去、在目录上点一课翻过去,都不叫老师,下一轮「孩子做的」带上 ----
  type Toc = { page: { id: string; title: string }; entries: { title: string; box: number[]; page: { id: string; title: string; pages: number[] } }[] };
  const base1 = (await route('GET', `/api/kid/textbook/base?tutor=${T}`, ctx)).json as { lesson: Lesson; toc: Toc };
  const fish = base1.toc.entries.find((e) => e.title === '小鱼吹泡泡');
  check('目录上能点的几项:印在哪一行(场景坐标)、点了铺哪一页;缩进的那首也能点', base1.toc.page.title === '目录' && base1.toc.entries.map((e) => e.title).join() === '小鱼吹泡泡,古诗两首,静夜思,春晓,语文园地一,识字表' && fish?.page.pages.join() === '2,3' && base1.toc.entries.find((e) => e.title === '静夜思')?.page.pages.join() === '4', JSON.stringify(base1.toc));
  const tocAt = lessonOpen(lessonInit(), lessonBookOf('语文一年级下册.pdf', ix), '没有这一课');
  check('老师翻到过《小鱼吹泡泡》:这本书记着上次到这(直接铺它);记着的那一课找不到才铺目录,窗停在它那一行', lessonPage(base1.lesson)?.title === '小鱼吹泡泡' && lessonPage(tocAt)?.title === '目录' && JSON.parse(readFileSync(join(root, '.cotutor', 'book-last.json'), 'utf8'))['语文一年级下册.pdf']?.title === '小鱼吹泡泡', JSON.stringify(base1.lesson.view));
  const toBack = await ctx.runner.boardEvent(T, date, { k: 'open', thread, base, title: '目录' });
  const lBack = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  check('一课里按「目录」:翻回目录,窗停在刚才那一课那一行', toBack?.say === null && lBack.at === '语文一年级下册.pdf#目录' && JSON.stringify(lBack.view) === JSON.stringify(fish?.box), JSON.stringify([toBack, lBack.at, lBack.view]));
  const tocId = '语文一年级下册.pdf#目录';
  const wrong = await Promise.all([
    ctx.runner.boardEvent(T, date, { k: 'open', thread, base: tocId, title: '目录' }),
    ctx.runner.boardEvent(T, date, { k: 'open', thread, base: tocId, title: '坐井观天' }),
    ctx.runner.boardEvent(T, date, { k: 'open', thread, base, title: '古诗两首' }),
    ctx.runner.boardEvent(T, date, { k: 'open', thread, base: tocId, title: 3 }),
  ]);
  check('不翻:目录上点「目录」、目录上没有的课、不是现在这一页、课名不是字', wrong.every((x) => x === null), JSON.stringify(wrong));
  const opened = await ctx.runner.boardEvent(T, date, { k: 'open', thread, base: tocId, title: '古诗两首' });
  const lOpen = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  const opens = (await readBoard(ws, T, date, thread)).filter((e) => e.k === 'open');
  check('目录上点了一课:翻过去、记进板的日志、记下这本书翻到哪了', opened?.say === null && lOpen.at === '语文一年级下册.pdf#古诗两首' && lOpen.view === null && opens.map((e) => `${e.text}@${e.base}`).join() === `目录@${tocId},古诗两首@语文一年级下册.pdf#古诗两首` && JSON.parse(readFileSync(join(root, '.cotutor', 'book-last.json'), 'utf8'))['语文一年级下册.pdf']?.title === '古诗两首', JSON.stringify([opened, lOpen.at, opens]));
  // 挪窗停下:这一册记下窗停在哪,下次进门(孩子端先要的那份也一样)摆回来
  const gushiBase = '语文一年级下册.pdf#古诗两首';
  await ctx.runner.boardEvent(T, date, { k: 'view', thread, base: gushiBase, box: [0, 300, 1000, 900] });
  const spot1 = JSON.parse(readFileSync(join(root, '.cotutor', 'book-last.json'), 'utf8'))['语文一年级下册.pdf'];
  const back1 = ((await route('GET', `/api/kid/textbook/base?tutor=${T}`, ctx)).json as { lesson: Lesson }).lesson;
  check('挪窗停下:记下这一课和窗;再进门直接铺这一课,窗摆回那里', spot1?.title === '古诗两首' && JSON.stringify(spot1.view) === '[0,300,1000,900]' && lessonPage(back1)?.title === '古诗两首' && JSON.stringify(back1.view) === '[0,300,1000,900]', JSON.stringify([spot1, back1.view]));
  // 一课里翻到别的课(上一课、下一课):翻过去、不叫老师;换了一课,记的窗清掉
  const prev = await ctx.runner.boardEvent(T, date, { k: 'open', thread, base: gushiBase, title: '小鱼吹泡泡' });
  const lPrev = ((await route('GET', `/api/kid/lesson?tutor=${T}&date=${date}&thread=${thread}`, ctx)).json as { lesson: Lesson }).lesson;
  const spot2 = JSON.parse(readFileSync(join(root, '.cotutor', 'book-last.json'), 'utf8'))['语文一年级下册.pdf'];
  const same = await ctx.runner.boardEvent(T, date, { k: 'open', thread, base: '语文一年级下册.pdf#小鱼吹泡泡', title: '小鱼吹泡泡' });
  check('一课里翻到上一课:翻过去,记下的换成这一课(窗清掉);翻到自己这一课不理', prev?.say === null && lPrev.at === '语文一年级下册.pdf#小鱼吹泡泡' && spot2?.title === '小鱼吹泡泡' && spot2.view === undefined && same === null, JSON.stringify([prev, lPrev.at, spot2, same]));
  await ctx.runner.boardEvent(T, date, { k: 'open', thread, base: '语文一年级下册.pdf#小鱼吹泡泡', title: '古诗两首' });
  const homeNow = (await route('GET', '/api/kid/home', ctx)).json as import('../src/app/http/app.ts').KidHome;
  const live = homeNow.pages.find((c) => c.tutor === T)?.tiles?.find((x) => x.id === 'textbook')?.live;
  check('首页课本方砖带停留的课名', live?.thread === thread && live.lesson === '古诗两首', JSON.stringify(live));
  now = new Date(2026, 10, 14, 10, 9);
  const fifth = await kidSend(ctx, T, { text: '这一课讲什么', thread });
  await wait();
  const pr5 = promptOf(String(fifth.json.job));
  check('他下一次开口:老师看到底是这一课、孩子做的是自己点过来的', pr5.includes('底: "课本《语文一年级下册》:《古诗两首》') && pr5.includes('自己在目录上点了《古诗两首》,翻到了这一课'), pr5.slice(pr5.indexOf('board:'), pr5.indexOf('board:') + 400));
  check('给老师的目录:说一句上次翻到哪一课', bookSlate(ix, null, '古诗两首').show === '课本《语文一年级下册》:目录(还没翻到哪一课;上次翻到《古诗两首》)');
  const backSlate = slateOf({ page: { id: tocId, show: '目录' }, others: [], events: [{ at: '2026-11-14T02:00:00.000Z', k: 'open', text: '目录', base: tocId }], lesson: { ops: [], covers: { 遮: [], 盖: [] }, revealed: [] }, now: Date.parse('2026-11-14T02:00:05.000Z') });
  check('孩子自己按「目录」回去的:孩子做的里说一句', backSlate.did.includes('自己按「目录」翻回了目录'), JSON.stringify(backSlate.did));
  check('课名不是字的 open:收不下', (await kidSend(ctx, T, { text: '', open: 5, thread })).status === 400);
  now = new Date(2026, 10, 14, 10, 10);
  const asked = await kidSend(ctx, T, { text: '教我认井字，“井”字怎么读？', thread });
  await wait();
  check('旧课问字，给老师注明本课里找不到原字', typeof asked.json.job === 'string' && promptOf(asked.json.job).includes('本课文字里没有「井」'));
  const spoken = index().messages.find(m => m.job === asked.json.job)?.section?.lines.at(-1);
  const word = spoken?.acts?.[0]?.do;
  check('课本上问一个字，气泡只跟在末句动作里，话里不念按钮名', spoken?.text === '我们看看这个字。' &&
    word?.k === '气泡' && word.char === '井' && word.py === 'jǐng' && word.actions.join() === '听读音,看笔顺,学过的课文', JSON.stringify(spoken));
  // 用同一段会让假老师翻页的话，核对只有点按钮的这一轮会拦住翻页，不靠识别请求里的字。
  const request = '能帮我回想预习小鱼吹泡泡时学的字吗？';
  const place = join(root, '.cotutor', 'book-last.json');
  const before = readFileSync(place, 'utf8');
  now = new Date(2026, 10, 14, 10, 11);
  const reminder = await kidSend(ctx, T, { text: request, action: 'recall', thread });
  await wait();
  const transcript = (await readIndex(ws, T, date)).messages;
  const recalled = transcript.find(m => m.job === reminder.json.job);
  check('点学过的课文，老师照常收到文字，孩子只听讲稿，课页和上次阅读位置都不变',
    recalled?.action === 'recall' && recalled.text === request && promptOf(recalled.job).includes(request) &&
    recalled.section?.lines[0]?.text.includes('小鱼吹泡泡') && !recalled.section.acts && recalled.section.lines.every(l => !l.acts) &&
    (await readLesson(ws, T, date, thread)).at === gushiBase && readFileSync(place, 'utf8') === before, JSON.stringify(recalled?.section));
  check('按钮请求不算孩子说过的话，压缩历史也标明来自应用',
    !kidSaid(transcript, thread).includes(request) && !kidSaid(transcript, null).includes(request) &&
    !!recalled && threadDigest([recalled]).includes('应用:' + request));
  now = new Date(2026, 10, 14, 10, 12);
  const nextLesson = await kidSend(ctx, T, { text: request, thread });
  await wait();
  check('孩子下一轮亲口说同一句话，老师又能翻课',
    index().messages.find(m => m.job === nextLesson.json.job)?.section?.lines[0].acts?.[0].do?.k === '翻' &&
    (await readLesson(ws, T, date, thread)).at === base);
  check('口头回顾必须带文字，不能从首页直接开新话题', (await kidSend(ctx, T, { text: '', action: 'recall', thread })).status === 400 &&
    (await kidSend(ctx, T, { text: request, action: 'recall', via: { button: 'textbook' } })).status === 400);

  // ---- 数学:课本做底、不开点字;窗停下来以后舞台交的图,下一轮附给老师 ----
  const M = 'math-tutor';
  const mpdf = Buffer.from('%PDF-1.4 假的数学课本\n');
  writeFileSync(join(ws.paths.textbooks, '数学一年级下册.pdf'), mpdf);
  const msha = createHash('sha1').update(mpdf).digest('hex').slice(0, 16);
  writeFileSync(join(root, '.cotutor', 'textbooks', `${msha}.json`), JSON.stringify({ ...mathIndexOf(), sha: msha }));
  const mtile = ((await route('GET', '/api/kid/home', ctx)).json as typeof h).pages.find((c) => c.tutor === M)?.tiles?.find((x) => x.id === 'textbook');
  const mbase0 = (await route('GET', `/api/kid/textbook/base?tutor=${M}`, ctx)).json as { lesson: Lesson | null };
  const mtoc = mbase0.lesson ? lessonPage(mbase0.lesson) : null;
  check('数学「课本」方砖也铺课本;目录当一页,不开点字、什么都没请', mtile?.base === 'textbook' && mtoc?.kind === 'book' && mtoc.src === '数学一年级下册.pdf' && mtoc.title === '目录' && mtoc.pick === false && mtoc.open.length === 0, JSON.stringify({ mtile, mbase0 }));
  const mRun = (job: string): { prompt: string; boards?: string[] } => JSON.parse(readFileSync(join(root, 'conversations', M, `${date}.${job}.run.json`), 'utf8'));
  const mPrompt = (job: string): string => mRun(job).prompt;
  const mIndex = (): { messages: { job: string; section?: BoardSection }[] } => JSON.parse(readFileSync(join(root, 'conversations', M, `${date}.json`), 'utf8'));
  const mwait = async (): Promise<void> => { for (let i = 0; i < 200 && ctx.runner.running(M); i++) await new Promise((r) => setTimeout(r, 25)); await ctx.runner.flush(); };
  now = new Date(2026, 10, 14, 11, 0);
  const mt1 = await kidSend(ctx, M, { text: '', via: { button: 'textbook' } });
  await mwait();
  const mth = String(mt1.json.thread);
  check('数学课本不接口头回顾语文课文的动作', (await kidSend(ctx, M, { text: request, action: 'recall', thread: mth })).status === 400);
  const mp1 = mPrompt(String(mt1.json.job));
  check('数学的目录:一个单元一行,后面是小节、课题;没请就什么都不开放(数学课本不开点字)', mp1.includes('二 1～6的表内乘法(3):1.乘法的初步认识(4)、·5的乘法口诀(5)、·6的乘法口诀(6)') && mp1.includes('开放: "无"'), mp1.slice(mp1.indexOf('board:'), mp1.indexOf('board:') + 300));
  now = new Date(2026, 10, 14, 11, 1);
  const mt2 = await kidSend(ctx, M, { text: '我要预习乘法口诀', thread: mth });
  await mwait();
  const ms2 = mIndex().messages.find((m) => m.job === mt2.json.job)?.section;
  const ml2 = (await route('GET', `/api/kid/lesson?tutor=${M}&date=${date}&thread=${mth}`, ctx)).json as { lesson: Lesson | null };
  check('讲稿里的动作落到页上:翻(第一句前面)、看例 2 换成框', ms2?.acts?.[0]?.do?.k === '翻' && ms2.lines[0].acts?.[0]?.do?.k === '看' && (ms2.lines[0].acts![0].do as { label: string }).label === '例2', JSON.stringify(ms2));
  check('一节课的状态:翻到这一课、看着例 2、记下这一节;没请就什么都不开放', ml2.lesson?.at === '数学一年级下册.pdf#5的乘法口诀' && ml2.lesson.look?.label === '例2' && ml2.lesson.jobs.includes(String(mt2.json.job)) && lessonPage(ml2.lesson)!.open.length === 0, JSON.stringify(ml2.lesson));
  const JPG = `data:image/jpeg;base64,${Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex').toString('base64')}`;
  const mbase = '数学一年级下册.pdf#5的乘法口诀';
  const shotFile = join(root, 'conversations', M, `${date}.${mth}.shot.jpg`);
  const shot = await ctx.runner.boardEvent(M, date, { k: 'shot', thread: mth, base: mbase, box: [0, 0, 1000, 800], image: JPG });
  check('窗里的图:存成这个话题最新的一张,记进板的日志(不念、不算孩子动了手)', shot?.shot === true && shot.say === null && existsSync(shotFile) && (await readBoard(ws, M, date, mth)).some((e) => e.k === 'shot' && e.base === mbase && e.text.includes('例2')), JSON.stringify(shot));
  const badShots = await Promise.all([
    ctx.runner.boardEvent(M, date, { k: 'shot', thread: mth, base: mbase, box: [0, 0, 1000, 800], image: 'data:image/png;base64,iVBORw0KGgo=' }),
    ctx.runner.boardEvent(M, date, { k: 'shot', thread: mth, base: mbase, box: [0, 0, 1000, 800] }),
    ctx.runner.boardEvent(T, date, { k: 'shot', thread, base: gushiBase, box: [0, 0, 1000, 800], image: JPG }),
    ctx.runner.boardEvent(M, date, { k: 'shot', thread: mth, base: '数学一年级下册.pdf#目录', box: [0, 0, 1000, 800], image: JPG }),
  ]);
  check('不收非 JPEG、无图，以及语文、数学课本翻页前的旧窗图', badShots.every((x) => x === null), JSON.stringify(badShots));
  // 圈附近的图和对应的笔一起挤出、擦掉或归到孩子发起的那一轮。
  const ringIds = [1, 2, 3, 4].map((n) => String(n).padStart(32, '0'));
  const addRing = (ringId: string) => ctx.runner.boardEvent(M, date, {
    k: 'stroke', thread: mth, base: mbase, ring: true, ringId, crop: JPG,
    pts: Array.from({ length: 33 }, (_, i) => {
      const angle = Math.PI * i / 16;
      const first = ringIds.indexOf(ringId) % 2 === 1;
      return [((first ? 201 : 396) + (first ? 31 : 40) * Math.cos(angle)) * 1000 / MW, (279 + 15 * Math.sin(angle)) * 1000 / MW];
    }), outline: { boxes: [[343, 510, 430, 550]] },
  });
  const pending = (id: string) => join(root, 'conversations', M, `${date}.${mth}.pending-ring.${id}.jpg`);
  for (const id of ringIds) await addRing(id);
  check('圈的局部图:只留最后三个没交的', !existsSync(pending(ringIds[0])) && ringIds.slice(1).every((id) => existsSync(pending(id))));
  now = new Date(2026, 10, 14, 11, 2);
  const mt3 = await kidSend(ctx, M, { text: '这是几个', thread: mth });
  await mwait();
  const mj3 = String(mt3.json.job);
  const mp3 = mPrompt(mj3);
  const hist = readFileSync(join(root, 'conversations', M, `${date}.${mth}.brain.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { user: { boards?: string[] } });
  check('下一轮:图挪成这一轮的、附给老师;孩子在看注一句图附上了', !existsSync(shotFile) && existsSync(join(root, 'conversations', M, `${date}.${mj3}.shot.jpg`)) && (hist[hist.length - 1].user.boards ?? []).some((b) => b.endsWith(`${mj3}.shot.jpg`)) && mp3.includes('(这一块的图附在这一轮)'), JSON.stringify({ hist: hist.map((x) => x.user.boards), view: mp3.slice(mp3.indexOf('孩子在看'), mp3.indexOf('孩子在看') + 60) }));
  const boards = [`${date}.${mj3}.shot.jpg`, ...ringIds.slice(1).map((id) => `${date}.${mj3}.ring.${id}.jpg`)].map((name) => join('conversations', M, name));
  const attached = hist.at(-1)?.user.boards;
  const expectRings = ['第 1 圈:在「例 2」里圈了「5×1=5」', '第 2 圈:在「例 2」里圈了「一五得五」', '第 3 圈:在「例 2」里圈了「5×1=5」'];
  check('数学课本:三圈照落笔先后交,第一个被挤走', expectRings.every((s) => mp3.includes(s)) && mp3.indexOf(expectRings[0]) < mp3.indexOf(expectRings[1]), mp3.slice(mp3.indexOf('孩子做的'), mp3.indexOf('孩子做的') + 400));
  check('开口的这一轮依次附窗图和三个圈的局部图', JSON.stringify(attached) === JSON.stringify(boards) && boards.every((f) => existsSync(join(root, f))) && ringIds.every((id) => !existsSync(pending(id))), JSON.stringify(attached));
  now = new Date(2026, 10, 14, 11, 3);
  const mt4 = await kidSend(ctx, M, { text: '还有呢', thread: mth });
  await mwait();
  const hist4 = readFileSync(join(root, 'conversations', M, `${date}.${mth}.brain.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { user: { boards?: string[] } });
  check('再下一轮没有新的图:不附、不注', !(hist4[hist4.length - 1].user.boards ?? []).length && !mPrompt(String(mt4.json.job)).includes('图附在这一轮'));
  await addRing(ringIds[0]);
  await ctx.runner.boardEvent(M, date, { k: 'wipe', thread: mth, base: mbase });
  check('擦掉时一起收走没交的圈图', !existsSync(pending(ringIds[0])));
  {
    await addRing(ringIds[0]);
    await addRing(ringIds[1]);
    const inkPage = lessonPage(await readLesson(ws, M, date, mth));
    if (inkPage?.kind !== 'book') throw new Error('需要课本页');
    const erase = { k: 'editInk', thread: mth, base: mbase, op: 'erase', target: String(inkPage.pages[0]), strokes: [inkPage.kid.ink[0]] };
    const malformed = await Promise.all([
      { strokes: [] }, { strokes: [[[1, Infinity]]] }, { strokes: [[['1', 1]]] },
      { strokes: [Array(121).fill([1, 2])] }, { strokes: [[[1, 2]]] }, { target: '999' },
    ].map(bad => ctx.runner.boardEvent(M, date, { ...erase, ...bad })));
    check('原页橡皮不收空操作、无效笔画、过期笔画或不在这节课上的页', malformed.every(v => v === null));
    const rubbed = await route('POST', '/api/kid/textbook/board?tutor=' + M + '&date=' + date, ctx, erase);
    const staleErase = await ctx.runner.boardEvent(M, date, erase);
    const edited = (await readBoard(ws, M, date, mth)).filter(e => e.k === 'ink' && e.edit === 'erase');
    check('原页橡皮只删除命中的圈和局部图，重复投递不重复记，日志不抄笔迹',
      (rubbed.json as { saved: boolean }).saved && !staleErase && edited.length === 1 && !('strokes' in edited[0]) &&
      !existsSync(pending(ringIds[0])) && existsSync(pending(ringIds[1])), JSON.stringify([rubbed.json, edited]));
    await ctx.runner.boardEvent(M, date, { k: 'editInk', thread: mth, base: mbase, op: 'restore', target: erase.target });
    const recovered = lessonPage(await readLesson(ws, M, date, mth))!.kid;
    check('恢复橡皮擦掉的原笔不重复交圈', recovered.ink.length === 2 && recovered.rings?.length === 1 &&
      recovered.rings[0].id === ringIds[1] && !existsSync(pending(ringIds[0])));
    await ctx.runner.boardEvent(M, date, { k: 'wipe', thread: mth, base: mbase });
  }
  // 孩子在课本上落笔、擦掉:落进一节课的状态,下一轮「孩子做的」数笔
  const st1 = await ctx.runner.boardEvent(M, date, { k: 'stroke', thread: mth, base: mbase, pts: [[100, 200], [140, 260]] });
  const st2 = await ctx.runner.boardEvent(M, date, { k: 'stroke', thread: mth, base: mbase, pts: [[300, 200], [320, 220]] });
  const stBad = await Promise.all([
    ctx.runner.boardEvent(M, date, { k: 'stroke', thread: mth, base: mbase, pts: [] }),
    ctx.runner.boardEvent(M, date, { k: 'stroke', thread: mth, base: mbase, pts: [['a', 1]] }),
    ctx.runner.boardEvent(M, date, { k: 'stroke', thread: mth, base: '数学一年级下册.pdf#目录', pts: [[1, 1]] }),
  ]);
  check('落笔:记进一节课的状态,不念、不催;空的、坏的、不是现在这一页的不收', st1?.say === null && st2 !== null && stBad.every((x) => x === null) && lessonPage(((await route('GET', `/api/kid/lesson?tutor=${M}&date=${date}&thread=${mth}`, ctx)).json as { lesson: Lesson }).lesson)!.kid.ink.length === 2, JSON.stringify([st1, stBad]));
  now = new Date(2026, 10, 14, 11, 3, 30);
  const mathPage = lessonPage(ml2.lesson!);
  if (mathPage?.kind !== 'book' || !mathPage.notebook || !mathPage.entry) throw new Error('数学课须记录原件和目录项');
  const inkQuery = new URLSearchParams({ b: mathPage.src, p: mathPage.pages[0] + '-' + mathPage.pages.at(-1),
    e: mathPage.entry, source: mathPage.notebook.source });
  const notes = await route('GET', '/api/kid/textbook/ink?' + inkQuery, ctx);
  check('翻回来按原件和课取两笔，取不到老师的动作', notes.status === 200 && (notes.json as { ink: unknown[] }).ink.length === 2 && !JSON.stringify(notes.json).includes('teacher'));
  inkQuery.set('source', '0'.repeat(64));
  check('同名原件换了不能取旧笔', (await route('GET', '/api/kid/textbook/ink?' + inkQuery, ctx)).status === 404);
  const mt35 = await kidSend(ctx, M, { text: '我写好了', thread: mth });
  await mwait();
  check('下一轮:孩子做的里有写画了几笔', mPrompt(String(mt35.json.job)).includes('在页上写画了 2 笔'), mPrompt(String(mt35.json.job)).slice(mPrompt(String(mt35.json.job)).indexOf('孩子做的'), mPrompt(String(mt35.json.job)).indexOf('孩子做的') + 80));
  // 动手:例 4 下面摆一个点阵(白纸条),请他圈
  now = new Date(2026, 10, 14, 11, 3, 40);
  await kidSend(ctx, M, { text: '我想摆一摆', thread: mth });
  await mwait();
  const ml36 = (await route('GET', `/api/kid/lesson?tutor=${M}&date=${date}&thread=${mth}`, ctx)).json as { lesson: Lesson };
  check('摆:看着的那道题下面开一条白纸条,点阵摆在上面;请了圈', ml36.lesson.strip !== null && lessonPage(ml36.lesson)!.teacher.strips[0]?.items[0]?.kind === 'shape' && lessonPage(ml36.lesson)!.open.join() === '圈', JSON.stringify(ml36.lesson));
  await ctx.runner.boardEvent(M, date, { k: 'wipe', thread: mth, base: mbase });
  now = new Date(2026, 10, 14, 11, 3, 50);
  const mt37 = await kidSend(ctx, M, { text: '回课本吧', thread: mth });
  await mwait();
  const mp37 = mPrompt(String(mt37.json.job));
  check('下一轮:你画的有白纸条里的点阵;孩子做的里有擦掉了', mp37.includes('白纸条:点阵 6 行 6 个') && mp37.includes('擦掉了自己画的') && mp37.includes('开放: "圈"'), mp37.slice(mp37.indexOf('board:'), mp37.indexOf('board:') + 600));
  const ml37 = (await route('GET', `/api/kid/lesson?tutor=${M}&date=${date}&thread=${mth}`, ctx)).json as { lesson: Lesson };
  check('擦 全部:白纸条收掉', ml37.lesson.strip === null && lessonPage(ml37.lesson)!.teacher.strips.length === 0, JSON.stringify(lessonPage(ml37.lesson)!.teacher));
  // 盖住印好的算式,孩子点开
  now = new Date(2026, 10, 14, 11, 4);
  await kidSend(ctx, M, { text: '我先想一想', thread: mth });
  await mwait();
  const rv = await ctx.runner.boardEvent(M, date, { k: 'reveal', thread: mth, text: '5×1=5', base: mbase });
  const rvBad = await ctx.runner.boardEvent(M, date, { k: 'reveal', thread: mth, text: '一二三四五六七八九十一二三', base: mbase });
  check('揭开盖住的算式:课本上收下(不念);太长的不收', rv?.say === null && rvBad === null, JSON.stringify([rv, rvBad]));
  now = new Date(2026, 10, 14, 11, 5);
  const mt6 = await kidSend(ctx, M, { text: '是5', thread: mth });
  await mwait();
  const mp6 = mPrompt(String(mt6.json.job));
  check('下一轮:你画的照这节课的状态(看哪里、盖了什么;课在底里,不写应用填的书、页),孩子做的里有揭开了盖住的', mp6.includes('你画的: "看 例2;盖 5×1=5"') && mp6.includes('揭开了盖住的:5×1=5') && !mp6.includes('书 数学'), mp6.slice(mp6.indexOf('你画的'), mp6.indexOf('你画的') + 160));

  // 给例 2 配两道口算和三幅可动手的图。每次交题前都先送一张普通窗图，确认它不能顶替本轮的题图。
  const book = { ...mathIndexOf(), sha: msha };
  const page = ruleZones(book).find(p => p.page === 6)!;
  const exercise = page.zones.find(z => z.kind === 'example')!;
  const numbers = (first: number, n: number) => Array.from({ length: n }, (_, i) => first + i);
  exercise.explanation = {
    targets: { 左式: [[150, 260, 340, 360]], 右式: [[420, 260, 650, 360]], 楼梯: [[680, 260, 870, 360]],
      整排: [[150, 375, 340, 450]], 错排: [[420, 375, 650, 450]] },
    grids: {
      楼梯: {
        box: [680, 260, 870, 360], rows: [[4, 1], [3, 3], [2, 5], [1, 7], [0, 9]],
        cut: { line: [[4, 1], [4, 5]], cells: [1, 4, 5, 9, 10, 11, 16, 17, 18, 19], pivot: [2, 3], to: [7, 2], quarters: -1 },
      },
      整排: { box: [150, 375, 340, 450], rows: [[0, 5], [0, 5], [0, 5], [0, 5], [0, 5], [0, 5]] },
      错排: { box: [420, 375, 650, 450], rows: [[2, 4], [0, 4], [0, 4]] },
    },
    methods: [{ id: '口诀', name: '想口诀', steps: [
      { hit: '左式', say: '一五得几？', hintSteps: 1, partSteps: 2 },
      { say: '一五得五。', paper: '左式 5 × 1 = 5' },
      { hit: '右式', say: '二五一十。', paper: '右式 5 × 2 = 10', partSteps: 1 },
      { hit: '楼梯', say: '切下左边的一块。', grid: { id: '楼梯', tool: 'cut', cut: 'line' }, peekSteps: 1, hintSteps: 2, partSteps: 3 },
      { say: '转一转，拼到右上角。', grid: { id: '楼梯', cut: 'move' } },
      { say: '一共有几排？', grid: { id: '楼梯', cut: 'joined' } },
      { hit: '整排', say: '数一排。', grid: { id: '整排', tool: 'rows', lit: numbers(0, 5) }, partSteps: 2 },
      { say: '有几排？', grid: { id: '整排', lit: numbers(0, 30) } },
      { hit: '错排', say: '第一排能怎么挪？', grid: { id: '错排', tool: 'slide', lit: numbers(0, 4) }, hintSteps: 1, partSteps: 2 },
      { say: '再看看。', grid: { id: '错排', moves: numbers(0, 4).map(i => [i, -2, 0]) } },
    ] }],
  };
  await writeZonePages(vaultZonesDir(ws.paths.textbooks, msha), book, [page], 'agent');
  const { revision, gridTools } = (await route('GET', '/api/kid/textbook/lines?b=数学一年级下册.pdf&p=6&l=5的乘法口诀', ctx)).json as { revision: string; gridTools: Record<string, BookGridTool> };
  const onPage = { thread: mth, base: mbase };
  const question = { page: page.page, zone: exercise.id, box: ml2.lesson!.look!.box, start: 0 };
  const draft = draftKey(question);
  const practice = { base: mbase, key: draft + '/0', revision };
  const answer = Buffer.from('ffd8ffe000104a46494600010100000200020000ffd9', 'hex');
  const submit = async (position: typeof practice & { cut?: { moves: number; open: boolean } },
    image = 'data:image/jpeg;base64,' + answer.toString('base64'), text = '', opts?: Parameters<typeof kidSend>[3]) => {
    now = new Date(now.getTime() + 60000);
    const window = await ctx.runner.boardEvent(M, date, { ...onPage, k: 'shot', box: question.box, image: JPG });
    check('交题前另有一张窗图', window?.shot);
    const sent = await kidSend(ctx, M, { ...(!text ? { action: 'submit' } : {}), text, thread: mth, practice: position, image }, opts);
    await mwait();
    const section = mIndex().messages.find(m => m.job === sent.json.job)?.section;
    const acts = [...(section?.acts ?? []), ...(section?.lines.flatMap(l => l.acts ?? []) ?? [])];
    return { ...mRun(String(sent.json.job)), suggestion: acts.find(a => a.do?.k === '建议')?.do, bubble: acts.find(a => a.do?.k === '气泡')?.do };
  };
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question });
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'stroke', strip: '@' + draft, pts: [[10, 30], [50, 35]] });
  const sent = await submit(practice);
  check('交题只附整题与草稿，备课跟着当前小问', sent.boards?.length === 1 && readFileSync(join(root, sent.boards[0])).equals(answer)
    && sent.prompt.includes('左式 5 × 1 = 5') && !sent.prompt.includes('右式 5 × 2 = 10') && sent.prompt.includes('在草稿上动过笔'));
  check('单一提示也标明讲稿会问什么，不增加讲法编号', sent.prompt.includes('讲稿自己会说到「一五得几？」') && !sent.prompt.includes('气泡仅可指定'));
  check('老师建议听提示，动作绑定本轮小问', sent.suggestion?.k === '建议' && sent.suggestion.help === 'hint'
    && sent.suggestion.key === practice.key, JSON.stringify(sent.suggestion));
  const choice = await submit(practice, undefined, '提示和讲解都想看看');
  check('老师按本小问选动作，交给孩子端核对可用的讲法和顺序', !choice.suggestion && choice.bubble?.k === '气泡' &&
    choice.bubble.text === '先选一种吧！' && choice.bubble.actions.join() === '讲一讲,换个讲法,给点提示' &&
    choice.prompt.includes('气泡可选「给点提示」「讲一讲」'), JSON.stringify(choice.bubble));
  const solo = await submit(practice, undefined, '提示和讲解都想看看，不过这题先让我自己试。');
  check('同样的气泡动作，孩子明确先自己试时不主动弹出', !solo.bubble && !solo.suggestion && solo.prompt.includes('本轮不弹帮助气泡'));
  const oral = await submit(practice, undefined, '提示和讲解都想看看。这道口头题，三排书从上到下有2、8、7本，给点提示吧。');
  check('口头题求助不推荐旧题的提示或气泡', !oral.bubble && !oral.suggestion && oral.prompt.includes('本轮不弹帮助气泡')
    && oral.prompt.includes('第3排（最后）有7') && !oral.prompt.includes('左式 5 × 1 = 5') && !oral.prompt.includes('讲稿自己会说到'));
  const backToBook = await submit(practice, undefined, '回到课本，给点提示吧。');
  check('再问书上的题仍能推荐提示', backToBook.suggestion?.k === '建议' && backToBook.suggestion.help === 'hint');
  const frame = { base: mbase, revision, page: question.page, id: exercise.id, method: '口诀', from: 0, origin: 0,
    step: 0, fraction: 1, audio: false, done: true, clip: 'hint' };
  const askFrame = async (text: string, closed: boolean, image = JPG, active = frame) => {
    now = new Date(now.getTime() + 60000);
    const sent = await kidSend(ctx, M, { thread: mth, text, image, ...(closed ? { guide: { ...active, closed }, practice } : { guide: active }) });
    await mwait();
    return mRun(String(sent.json.job));
  };
  const oralBook = '换口头题，三排书从上到下有2、8、7本，给点提示。';
  for (const reply of [await askFrame(oralBook, false), await askFrame(oralBook, true), await askFrame(oralBook, true, '')]) {
    check('讲解中、收起后或题图未交上，口头题不带旧讲稿和停点', reply.prompt.includes('第3排（最后）有7')
      && !/一五得几|完整备课讲稿|定格步骤的字幕|收起前的字幕|讲解还开着/u.test(reply.prompt));
  }
  const returned = await askFrame('回到书上，刚才问什么？', false);
  check('回到书上，眼前讲解的停点和重听入口仍在', returned.prompt.includes('定格步骤的字幕「一五得几？」')
    && returned.prompt.includes('只重播眼前片段，不写编号') && returned.prompt.includes('完整备课讲稿'));
  const staleChoice = await submit({ ...practice, revision: '0'.repeat(16) }, undefined, '提示和讲解都想看看');
  check('交题版本失效时，讲稿仍然能听，老师给的气泡不再生效', !staleChoice.bubble && !staleChoice.suggestion && !staleChoice.boards?.length);
  const guided = { ...onPage, k: 'guided', key: practice.key, help: 'hint' };
  await ctx.runner.boardEvent(M, date, guided);
  check('播放完成只认 true', (await ctx.runner.boardEvent(M, date, { ...guided, done: 'true' })) === null);
  const paused = await submit(practice, undefined, '老师，我不会做。');
  check('刚开始提示就收起，明确求助仍先标提示，老师不用写动作', paused.suggestion?.k === '建议' && paused.suggestion.help === 'hint'
    && paused.prompt.includes('这个小问已开始过提示') && paused.prompt.includes('说完后标出「给点提示」'));
  await ctx.runner.boardEvent(M, date, { ...guided, done: true });
  const more = await submit(practice);
  check('播完提示后再交草稿，老师即使重复建议提示，也只标讲解', more.suggestion?.k === '建议' && more.suggestion.help === 'example'
    && more.suggestion.key === practice.key && more.prompt.includes('这个小问已播完提示') && more.prompt.includes('本小问只可用 [[建议 讲解]]'), JSON.stringify(more.suggestion));
  const again = await submit(practice, undefined, '我听完提示还是不会。');
  check('播完提示仍求助，老师漏写建议也会标出讲解', again.suggestion?.k === '建议' && again.suggestion.help === 'example'
    && again.prompt.includes('说完后标出「讲一讲」'));
  const reason = await submit(practice, undefined, '我算出来了，可是我不知道怎么说。');
  check('只想说说做法，继续交图给老师，不标按钮', reason.boards?.length === 1 && !reason.suggestion && reason.prompt.includes('本轮不标出建议按钮'));
  for (const stale of [{ ...practice, key: draft + '/2' }, { ...practice, revision: '0'.repeat(16) }]) {
    const skipped = await submit(stale, undefined, '我不会。');
    check('小问或教材版本不同，不交图也不沿用上轮建议', !skipped.boards?.length && !skipped.suggestion
      && skipped.prompt.includes('未附题图') && !skipped.prompt.includes('说完后标出'), JSON.stringify(stale));
  }
  const broken = await submit(practice, 'data:image/jpeg;base64,YmFk', '我不会。');
  check('题图损坏就明说看不到，不拿窗图顶替，也不把旧笔迹当成本轮新写', !broken.boards?.length && !broken.suggestion
    && broken.prompt.includes('手写内容看不到') && !broken.prompt.includes('在草稿上动过笔') && !broken.prompt.includes('说完后标出'));
  await ctx.runner.boardEvent(M, date, { ...guided, help: 'example' });
  await ctx.runner.boardEvent(M, date, { ...guided, help: 'example', done: true });
  const afterExample = await submit(practice, undefined, '我还是不会。');
  check('讲解也播完了，仍能提问，不反复标出按钮', !afterExample.suggestion && afterExample.prompt.includes('这个小问已播完示范讲解')
    && afterExample.prompt.includes('本轮不标出建议按钮') && afterExample.boards?.length === 1);
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 2 } });
  const right = { ...practice, key: draft + '/2' };
  const other = await submit(right, undefined, '我不会。');
  check('换到没有提示的小问，先口头引导，不沿用刚才的进度', other.prompt.includes('本轮不标出建议按钮')
    && other.prompt.includes('右式 5 × 2 = 10') && other.prompt.includes('本小问没有提示或示范的播放记录')
    && !other.prompt.includes('这个小问已') && !other.suggestion);
  const requested = await submit(right, undefined, '给我讲一讲。');
  check('明确想听讲解时可以直接标出', requested.suggestion?.k === '建议' && requested.suggestion.key === right.key && requested.suggestion.help === 'example');
  const stairs = { ...practice, key: draft + '/3' }, stale = { ...stairs, revision: '0'.repeat(16) };
  const cut = (action: unknown, position = stairs) => ctx.runner.boardEvent(M, date, { ...onPage, k: 'cut', ...position, action });
  const aligned = { ...practice, key: draft + '/6' }, staggered = { ...practice, key: draft + '/8' };
  check('三幅图各有入口，口算不能开拼图', Object.keys(gridTools).length === 3 && gridTools[stairs.key].mode === 'stair'
    && gridTools[aligned.key].mode === 'rows' && gridTools[staggered.key].mode === 'slide' && await cut({ op: 'open' }, right) === null);
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 3 } });
  check('孩子只拿到原图和可动格，不能冒充讲稿指定拼块', !/"(pivot|to|quarters|moves|target)"/.test(JSON.stringify(gridTools))
    && await cut({ op: 'open', tool: gridTools[stairs.key] }) === null);
  check('拼图未开或版本不符时不接动作', await cut({ op: 'open' }, stale) === null && await cut({ op: 'turn' }) === null);
  check('选中楼梯图才能开拼图，动手不叫老师', (await cut({ op: 'open' }))?.say === null && (await cut({ op: 'turn' }))?.say === null);
  check('不收越界、过期或夹带结果的动作', await cut({ op: 'move', x: 7, y: 0 }) === null
    && await cut({ op: 'reset' }, stale) === null && await cut({ op: 'move', x: 5, y: 0, square: true }) === null);
  const peek = { ...guided, key: stairs.key, method: '口诀', peek: true };
  await ctx.runner.boardEvent(M, date, peek);
  await ctx.runner.boardEvent(M, date, { ...peek, done: true });
  const watching = await askFrame('我刚才是怎么转的？', false, JPG, { ...frame, from: 3, origin: 3, step: 3, clip: 'peek' });
  check('看切线时追问，老师能分清讲解画面和先前的摆法', watching.prompt.includes('楼梯已画出切线')
    && /眼前是随书讲解.*逆时针转了四分之一圈/u.test(watching.prompt) && !/拼成5行5列|动手对照/u.test(watching.prompt));
  await cut({ op: 'move', x: 5, y: 0 });
  const saved = lessonPage(await readLesson(ws, M, date, mth))?.kid.cuts?.[stairs.key];
  check('随课保存先转后移及两步之间的切线提示', saved?.actions.map(a => a.op).join() === 'turn,move'
    && !saved.actions[0].visit && saved.actions[1].visit?.clip === 'peek' && saved.actions[1].visit.done
    && 'turns' in saved.pose && saved.pose.turns === 1 && saved.pose.x === 5 && saved.pose.y === 0, JSON.stringify(saved));
  const frozen = { ...stairs, cut: { moves: 1, open: true } };
  const beforeMove = await submit(frozen, undefined, '我转到这儿了。');
  check('按住说话后挪过去的那一步留给下一轮，转动的对照只进备课', /方格切拼.*孩子最近1步.*逆时针转了四分之一圈/u.test(beforeMove.prompt)
    && /给老师的:[^]*动手对照.*转动/u.test(beforeMove.prompt) && !beforeMove.prompt.includes('拼成5行5列'));
  const movedPuzzle = { ...stairs, cut: { moves: 2, open: true } };
  const puzzle = await submit(movedPuzzle);
  check('交给老师的有本小问动手先后和拼成的形状', puzzle.boards?.length === 1 &&
    /方格切拼.*逆时针转了四分之一圈.*观察段播完.*向右移5格、向上移1格.*拼成5行5列的正方形/u.test(puzzle.prompt)
    && /动手对照.*移动/u.test(puzzle.prompt),
    puzzle.prompt.slice(puzzle.prompt.indexOf('孩子做的'), puzzle.prompt.indexOf('孩子做的') + 800));
  const explained = await submit(movedPuzzle, undefined, '每一排都有五格。');
  check('说出做法时保留图和过程，同一步不再单列', explained.prompt.includes('拼成5行5列') && !explained.prompt.includes('动手对照'));
  check('过期交题不再带出切拼过程', !/方格切拼|动手对照/u.test((await submit({ ...stale, cut: frozen.cut })).prompt));
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 2 } });
  const switched = await submit(right);
  check('换回口算不接上一幅图的动作，也不带切拼过程', await cut({ op: 'reset' }) === null &&
    switched.prompt.includes('右式 5 × 2 = 10') && !switched.prompt.includes('方格切拼'));
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 6 } });
  check('整排图不让孩子自行指定其他工具', await cut({ op: 'open' }, aligned) === null && await cut({ op: 'open', mode: 'slide' }, aligned) === null
    && (await cut({ op: 'open', mode: 'rows' }, aligned))?.say === null && await cut({ op: 'turn' }, aligned) === null);
  check('六排的教具能点末排，越界的第七排不收', (await cut({ op: 'row', row: 5 }, aligned))?.say === null
    && await cut({ op: 'row', row: 6 }, aligned) === null);
  await cut({ op: 'row', row: 0 }, aligned);
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 8 } });
  check('错排图拒绝上一问迟到的动作和跨工具操作', await cut({ op: 'row', row: 1 }, aligned) === null
    && (await cut({ op: 'open', mode: 'slide' }, staggered))?.say === null && await cut({ op: 'row', row: 1 }, staggered) === null);
  check('从错开的原排出发，只能移到纸边', await cut({ op: 'slide', shift: 2 }, staggered) === null
    && (await cut({ op: 'slide', shift: -2 }, staggered))?.say === null);
  const held = { ...staggered, cut: { moves: 1, open: true } };
  for (const text of ['先让我自己试试。', '给点提示。', '换一道口头题，三排书从上到下有2、8、7本。']) {
    const reply = await submit(held, undefined, text);
    check('要自己来、要听提示或换口头题时不推着追问 ' + text, !reply.prompt.includes('动手对照'));
  }
  const moved = await submit(held);
  check('新图只移动第一排，交题只讲本问', /平移方格.*第1排向左移2格.*3排已对齐，每排4格/u.test(moved.prompt)
    && /动手对照.*靠右2格.*对齐/u.test(moved.prompt) && !/方格切拼|逐排数方格/u.test(moved.prompt));
  const stuck = await submit(held, undefined, '挪完了，我还是不会。');
  check('回答只接上轮讲稿里的问句，留给老师口头提示，不把家长段或自动建议带进来',
    /上一轮你问.*挪完以后，方格总数会变吗？/u.test(stuck.prompt) && !/移动前后的区别|动手对照|说完后标出/u.test(stuck.prompt)
    && !stuck.suggestion && !stuck.bubble);
  const requestedHint = await submit(held, undefined, '给点提示。');
  check('口头提示后点名要听片段，仍可标出本小问的提示', requestedHint.prompt.includes('这一排现在有几格？') && requestedHint.suggestion?.k === '建议'
    && requestedHint.suggestion.key === held.key && requestedHint.suggestion.help === 'hint');

  await submit(held);
  check('重复交图没有口头回答', !(await submit(held)).prompt.includes('上一轮你问'));
  const interrupted = await submit(held, undefined, '我还没说完。', { live: { cut: 0 } });
  check('追问一句也没念到，不把孩子的话接成回答', interrupted.prompt.includes('cut: 0') && !interrupted.prompt.includes('上一轮你问'));
  await submit(held);
  const another = '格子没多没少，我想再试一道。';
  await submit(held, undefined, another);
  const total = await submit(held, undefined, '我数了六格。');
  const method = await submit(held, undefined, '三格加三格，挪一下也没有变。');
  for (const reply of [total, method]) {
    check('只报得数、接着讲做法，口头题条件都还在，原题备课和按钮不跟来',
      /刚出的口头题.*两排方格，每排三格。上面一排向右挪一格，现在一共几格？/u.test(reply.prompt)
      && !/平移方格|第一排能怎么挪|动手对照/u.test(reply.prompt) && !reply.suggestion && !reply.bubble);
  }
  check('用新题继续追问做法，保留老师实际问过的话', method.prompt.includes('你是怎么想到六格的？'));
  await submit(held, undefined, another);
  const paperAgain = await submit(held, undefined, '回到书上，给点提示。');
  check('老师刚出口头题，孩子点名回书上，恢复原图和原题建议', !paperAgain.prompt.includes('刚出的口头题')
    && paperAgain.prompt.includes('平移方格') && paperAgain.suggestion?.k === '建议' && paperAgain.suggestion.key === held.key);
  await submit(held);
  await ctx.runner.boardEvent(M, date, { ...onPage, k: 'practice', question: { ...question, start: 6 } });
  const counted = await submit({ ...aligned, cut: { moves: 2, open: false } }, undefined, '给点提示。');
  check('同题另一个小问不带上幅图的追问', !counted.prompt.includes('上一轮你问'));
  check('点排没有预制提示，口头引导仍有本问的动手对照，不带其他两幅图', /逐排数方格.*点亮第6排.*点亮第1排/u.test(counted.prompt)
    && /动手对照.*第1排亮了/u.test(counted.prompt) && !/平移方格|方格切拼/u.test(counted.prompt));
  const malformed = await kidSend(ctx, M, { action: 'submit', text: '', thread: mth, practice: { ...practice, revision: '坏版本' }, image: JPG });
  check('交题参数坏了不当成普通窗图提交', malformed.status === 400 && malformed.json.error === 'bad_request', JSON.stringify(malformed));
  await teacher.close();
}

done();
