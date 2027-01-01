/** 临时 workspace 的自动首页、来路、续课预览与家长记录。 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { homeSheetNumber } from '../src/runtime/home/home.ts';
import { homeSheet, type HomeEntry, type HomeFrame } from '../src/ui/kid/home-panels.ts';
import { HOME_SCENES, homeScene, homePlaceOf, sceneFit } from '../src/ui/kid/home-scene.ts';
import { check, done } from './_check.ts';
import { kidSend as liveSend } from './_kid-send.ts';
import { FAKE_RUNTIMES, startFakeTeacher } from './_fake-teacher.ts';

// 首页的摆法：每样入口都摆上、不叠、不出屏；大书探进景里，首屏看得全；要滚的那几屏，下一排露一截
{
  const entry = (id: string, shape: HomeEntry['shape'], tier: HomeEntry['tier'] = '中', section?: HomeEntry['section']): HomeEntry => ({ id, shape, tier, section, stamp: '', make: () => null as never });
  const zh = [entry('课本', '常竖', '大'), entry('作业', '常竖', '大'), entry('看图', '常横'), entry('学到', '常横'), entry('听写', '常横'), entry('课件', '常横')];
  const shelves: Record<string, HomeEntry[]> = {
    语文: zh, 英语: zh.filter(e => e.id !== '看图'), 只有课本: zh.slice(0, 1), 没有课本: zh.slice(1),
    别的学期: [...zh, ...['一上', '一下', '二下'].map(id => entry(id, '常竖', '中', 'shelf'))],
    小课堂多: [...zh.slice(0, 2), entry('练习册', '常竖'), ...zh.slice(3), ...Array.from({ length: 12 }, (_, i) => entry('课' + i, '长横', '中', 'lecture'))],
  };
  const screens: [string, number, number, HomeFrame['kind']][] = [['横', 1180, 820, 'landscape'], ['横带地址栏', 1180, 746, 'landscape'], ['mini 横', 1133, 658, 'landscape'], ['大屏', 1366, 1024, 'landscape'],
    ['竖', 820, 1180, 'portrait'], ['mini 竖', 744, 1047, 'portrait'], ['手机', 390, 844, 'phone'], ['小手机', 375, 667, 'phone'], ['窄手机', 320, 568, 'phone'], ['手机横', 844, 390, 'phone']];
  for (const [screen, width, height, kind] of screens) {
    const frame = (side: HomeFrame['side'], notch = 0): HomeFrame => ({ width, height, kind, side, top: 76, foot: 52, left: notch, right: notch });
    const bad: string[] = [];
    for (const [name, entries] of Object.entries(shelves)) for (const side of ['left', 'right'] as const) {
      const sheet = homeSheet(entries, frame(side)), cells = sheet.cells, floor = height - 52, at = name + ' ' + side;
      if (cells.length !== entries.length || new Set(cells.map(c => c.id)).size !== entries.length) bad.push(at + ' 缺件');
      if (cells.some(({ rect: a }, i) => a.x < 0 || a.x + a.w > width + 1 || Math.min(a.w, a.h) < 50 || cells.slice(i + 1).some(({ rect: b }) =>
        a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1))) bad.push(at + ' 出屏或叠着');
      const book = cells[0].rect;
      if (book.y > sheet.edge - 40 * Math.min(1, width / 390) || book.y + book.h > floor || book.y < 60) bad.push(at + ' 大书没立在纸边 ' + JSON.stringify([sheet.edge, book]));
      if (sheet.height > height) {
        if (!cells.some(({ rect }) => rect.y <= floor - 24 && rect.y + rect.h > floor + 10)) bad.push(at + ' 看不出下面还有');
        if (sheet.height < Math.max(...cells.map(({ rect }) => rect.y + rect.h)) + 52) bad.push(at + ' 推到底还被那条纸挡着');
      } else if (cells.some(({ rect }) => rect.y + rect.h > floor + 9)) bad.push(at + ' 不能滚却被挡着');
      const who = side === 'left' ? [0, sheet.av + 5] : [width - sheet.av - 5, width];
      if (cells.some(({ rect: r }) => r.x < who[1] && r.x + r.w > who[0] && r.y < height / 2 + sheet.av / 2 && r.y + r.h > height / 2 - sheet.av / 2)) bad.push(at + ' 压着老师');
    }
    check('首页摆法 ' + screen + ' ' + width + '×' + height, !bad.length, bad.join('；'));
  }
  // 手机竖屏整张景往下放，顶上露天空。《静夜思》顶上是墙，刘海再深也要盖到屏幕顶
  const bare: string[] = [];
  for (const [width, height, notch] of [[390, 844, 0], [375, 812, 50], [402, 874, 62], [440, 956, 62], [375, 667, 20], [320, 568, 20]]) for (const [name, entries] of Object.entries(shelves)) {
    const frame: HomeFrame = { width, height, kind: 'phone', side: 'left', top: 76 + notch, foot: notch > 20 ? 86 : 52, left: 0, right: 0 };
    const fit = sceneFit(HOME_SCENES.moon, width, homeSheet(entries, frame).edge, 2, frame.top);
    if (HOME_SCENES.moon.layers.slice(2).some(wall => fit.y + wall.y * fit.s > 0)) bare.push(name + ' ' + width);
  }
  check('《静夜思》的墙盖到屏幕顶', !bare.length, bare.join('；'));
  const ipad: HomeFrame = { width: 1180, height: 820, kind: 'landscape', side: 'left', top: 76, foot: 52, left: 0, right: 0 };
  check('平常六样一屏放得下，九样要滚', homeSheet(zh, ipad).height === 820 && homeSheet(shelves.别的学期, ipad).height > 820);
  const a = homeSheet(zh, ipad).cells, b = homeSheet(zh, { ...ipad, side: 'right' }).cells;
  check('老师换边只是整块横移', a.every((c, i) => Math.abs(c.rect.x - b[i].rect.x - 120) < 1 && c.rect.y === b[i].rect.y && c.rect.w === b[i].rect.w));
}
// 景：四科各有一张，课里画过的用那一课的，图都在包里
{
  check('学科的景、没画过的学科和画过的课', homeScene('shuxue').name === 'math' && homeScene('english').name === 'sea' && homeScene(null).name === 'plain' &&
    homeScene('yuwen', '我是什么').name === 'water' && homeScene('yuwen', '12 坐井观天').name === 'well' && homeScene('shuxue', '坐井观天').lesson === null);
  const math = '数学五年级下册-人教版.pdf', kb = "英语-Kid's Box 2.pdf";
  const samples = [
    ['yuwen', '1 小蝌蚪找妈妈', 'pond'], ['yuwen', '乌鸦喝水', 'crow'], ['yuwen', '望庐山瀑布', 'falls'], ['yuwen', '雪地里的小画家', 'snow'],
    ['yuwen', '要下雨了', 'rain'], ['yuwen', '8 静夜思', 'moon'], ['yuwen', '小池', 'lotus'], ['yuwen', '黄山奇石', 'peaks'],
    ['yuwen', '曹冲称象', 'elephant'], ['yuwen', '鹿角和鹿腿', 'deer'], ['yuwen', '赵州桥', 'bridge'], ['yuwen', '海底世界', 'reef'],
    ['shuxue', '1.百分数的意义', 'kitchen'], ['shuxue', '圆柱的体积', 'blocks'], ['shuxue', '用有序数对确定位置', 'map'],
    ['shuxue', '速度、时间和路程', 'station'], ['shuxue', '单价、数量和总价', 'shop'], ['shuxue', '1.1～5的认识', 'digits'],
    ['shuxue', '2.2、5、3的倍数', 'digits'], ['shuxue', '10000以内数的认识', 'digits'], ['shuxue', '可能性 整理和复习', 'sports'],
    ['shuxue', '练习十八', 'sports', '数学四年级上册-人教版.pdf'], ['shuxue', '平移', 'geometry'], ['shuxue', '平均分', 'kitchen'],
    ['shuxue', '探索图形', 'blocks', math], ['shuxue', '1.分数的意义', 'kitchen'], ['shuxue', '3.圆的面积', 'geometry'], ['shuxue', '认识人民币', 'shop'],
    ['english', 'Unit 1 Hello again!', 'campus', kb], ['english', 'Unit 2 Back to school', 'classroom', kb],
  ];
  for (const [mark, lesson, name, file] of samples) check('课景 ' + lesson, homeScene(mark, lesson, file).name === name);
  check('相似名、泛称异册及未知课不套景', ['圆的面积估算', '数的认识', '探索图形', '整理和复习', '总复习', 'toString'].every(title =>
    homeScene('shuxue', title).name === 'math') && homeScene('shuxue', '练习十八', '数学三年级下册-人教版.pdf').name === 'math' &&
    homeScene('english', 'Unit 1 Hello again!', '普通英语.pdf', 3).name === 'sea' && homeScene('yuwen', '古诗二首').name === 'water');
  const unit1 = 'Unit 1 Hello again!', unit2 = 'Unit 2 Back to school';
  for (const [title, names] of [[unit1, 'campus campus letters letters letters campus'], [unit2, 'classroom classroom satchel classroom letters satchel']]) {
    check('课内按页换景 ' + title, names.split(' ').every((name, i) => homeScene('english', title, kb, i + 1).name === name));
  }
  const tops = [0, 1200, 2540, 3900, 5100, 6280], view = [0, 2220, 1000, 2860];
  const mark = { book: kb, lesson: unit1, entry: unit1 + '@9', ...homeSheetNumber(tops, 20, view) };
  const live = homePlaceOf(kb, { thread: 'now', lesson: unit2, ...homeSheetNumber(tops, 20, [0, 6200, 1000, 6900]) }, mark);
  check('书签按窗中央找页，当天续课只取自己的页序', homePlaceOf(kb, undefined, mark)?.sheet === 3 && live?.sheet === 6 &&
    live.lesson === unit2 && !homePlaceOf(kb, { thread: 'now', lesson: unit1 }, mark)?.sheet &&
    !homeSheetNumber(undefined, 0, view).sheet && !homeSheetNumber(tops, 20, null).sheet && !homeSheetNumber(tops, 20, [0, 0, 1000, 800]).sheet);
  const look = { label: '字母', n: 1, box: [0, 5160, 1000, 5500] as [number, number, number, number] };
  check('老师指向和卡片重进跟舞台用相同的窗', homeSheetNumber(tops, 20, view, look).sheet === 5 &&
    homeSheetNumber(tops, 20, view, { ...look, card: { first: false, repeat: true } }).sheet === 3);
  const gap = [0, 2400, 1000, 2660];
  check('没裁页底时页缝按中线分给两页', homeSheetNumber(tops, 0, gap).sheet === 3 && homeSheetNumber(tops, 20, gap).sheet === 2);
  const last = { book: math, lesson: '探索图形', entry: '探索图形@49' };
  check('跨天只认本册，今天的目录或别的材料不借用书签', homePlaceOf(math, undefined, last) === last &&
    !homePlaceOf(kb, undefined, last) && !homePlaceOf(math, { thread: 'today' }, last) && !homePlaceOf(undefined, { thread: 'x', lesson: '乌鸦喝水' }));
  check('续课优先并保留目录键', homePlaceOf(math, { thread: 'today', lesson: '1.分数的意义', entry: '1.分数的意义@50' }, last)?.entry === '1.分数的意义@50');
  const ids = Object.values(HOME_SCENES).flatMap(s => [...s.layers, ...(s.turn ? [s.turn] : [])].map(l => l.id));
  const files = readdirSync(new URL('../assets/scenery/', import.meta.url)).map(f => f.replace('.webp', ''));
  check('景的图都在，没有多余的', [...new Set(ids)].sort().join() === files.sort().join(), JSON.stringify([ids, files]));
  // 近景错开得最多，挪到头也不露边
  for (const [name, scene] of Object.entries(HOME_SCENES)) for (const [view, w, edge] of [[0, 1180, 462], [0, 1133, 370], [0, 1366, 577], [0, 844, 172], [2, 844, 156], [2, 568, 128], [1, 820, 620], [2, 390, 416]] as const) {
    const top = 76, fit = sceneFit(scene, w, edge, view, top);
    if (scene.framed && edge < w * .26) {
      // 矮横屏的主体不压页签，换边后也不被书挡住；透明图两侧在天空上淡出。
      const left = fit.x + (820 - 96) * fit.s, right = fit.x + 1170 * fit.s;
      if (!fit.compact || left < w * .34 || right > w * .64 || fit.y + 385 * fit.s > edge)
        check('矮横屏完整露出主角 ' + name + ' ' + w, false, JSON.stringify(fit));
      continue;
    }
    if (scene.framed && (fit.y + 145 * fit.s < top - 4 || fit.y + 200 * fit.s > edge))
      check('景的主体能看见 ' + name + ' ' + w, false, JSON.stringify(fit));
    const gap = scene.layers.filter(l => l.x + l.w >= 1560).filter(l => fit.x + (l.x + l.w - l.c) * fit.s < w - 1 || (l.x === 0 && fit.x > 1));
    if (gap.length) check('景铺满 ' + name + ' ' + w, false, gap.map(l => l.id).join());
  }
}

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-home-flow-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
const teacher = await startFakeTeacher();
process.env.COTUTOR_BRAIN_ENDPOINT = teacher.baseURL;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { readIndex } = await import('../src/runtime/journal/store.ts');
const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const cfgFile = join(root, 'cotutor.json');
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>;
cfg.runtimes = { ...FAKE_RUNTIMES };
for (const t of Object.values((cfg as { tutors: Record<string, { runtime?: string }> }).tutors)) delete t.runtime; // 测试都走假老师
cfg.paths = { vault: 'vault' };
writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
mkdirSync(join(root, 'vault'), { recursive: true });
// 语文有课本(只看文件在不在,首页出「课本」那块),数学没有
mkdirSync(join(root, 'vault', '教材'), { recursive: true });
writeFileSync(join(root, 'vault', '教材', '语文二年级上册.pdf'), '%PDF-1.4 假的\n');

let now = new Date(2026, 8, 16, 19, 30);
const ctx = createContext(loadWorkspace(root), { now: () => now });
const wait = async (tutor: string): Promise<void> => {
  for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await new Promise((r) => setTimeout(r, 25));
};
const kidSend = (tutor: string, body: unknown) => liveSend(ctx, tutor, body);
type KidHome = Awaited<ReturnType<typeof import('../src/app/http/app.ts').kidHome>>;
const kidHome = async () => (await route('GET', '/api/kid/home', ctx)).json as KidHome;
const tilesOf = (h: KidHome, tutor: string) => h.pages.find(p => p.tutor === tutor)?.tiles ?? [];

try {
  now = new Date(2026, 8, 17, 21, 30);
  const h0 = await kidHome();
  const { ConversationMessageSchema } = await import('../src/schema/conversation.ts');
  const old = ConversationMessageSchema.parse({ job: '1930-1', thread: '1930-1', at: now.toISOString(), from: 'kid', text: '问一句', via: { home: '旧首页', button: 2, label: '学分数' } });
  check('旧话题能读出当时的按钮文字，丢弃旧首页编号', old.via?.label === '学分数' && old.via.button === 2 && !('home' in old.via));
  const picture = h0.pages.find(p => p.tutor === 'chinese-tutor')?.buttons.find(b => b.id === 'activity/看图说话');
  check('首页按配置生成，空的看图说话本也能打开', h0.pages.length === 3 && picture?.label === '看图说话本');
  const scenery = await route('GET', '/kid/scenery/water-far.webp', ctx);
  check('景的图有地址，没有的和越界的 404', scenery.status === 200 && scenery.contentType === 'image/webp' && !!scenery.file &&
    (await route('GET', '/kid/scenery/no-such.webp', ctx)).status === 404 && (await route('GET', '/kid/scenery/..%2Fhome.css', ctx)).status === 404);
  check('孩子端页面:不是预览', ((await route('GET', '/', ctx)).html ?? '').includes('const MODE = {};'));

  // 点老师「换个样子」里的「自己搭一个」(figshot):cotutor.json 没配就没有;配了首页带端口(缺省 8477),页面自己探它开没开
  check('没配 figshot:首页不带入口', h0.figshot === null, JSON.stringify(h0.figshot));
  const withFigshot = (patch: unknown): void => {
    const c = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>;
    if (patch === undefined) delete c.figshot;
    else c.figshot = patch;
    writeFileSync(cfgFile, JSON.stringify(c, null, 2));
  };
  withFigshot({});
  check('配了 figshot 没写端口:缺省 8477', (await kidHome()).figshot?.port === 8477);
  withFigshot({ port: 8490 });
  check('配了端口就用那个', (await kidHome()).figshot?.port === 8490);
  check('孩子端页面有「自己搭一个」,缺省藏着(探到 figshot 开着才露)', /<a class="bubble-action" id="hb-build" hidden>/.test((await route('GET', '/', ctx)).html ?? ''));
  withFigshot(undefined);
  check('去掉配置入口就没了', (await kidHome()).figshot === null);

  // 常驻入口按学科给缺省，老师可以自行配置。
  type KT = { name: string; extras: string[] };
  const extrasOf = async (): Promise<Record<string, string>> => Object.fromEntries(((await route('GET', '/api/kid/home', ctx)).json as { tutors: KT[] }).tutors.map((t) => [t.name, t.extras.join('+')]));
  const e0 = await extrasOf();
  check('常驻入口:按学科缺省显示语文听写和英语单词本', e0['chinese-tutor'] === 'dictation' && e0['english-tutor'] === 'dictation' && e0['math-tutor'] === '', JSON.stringify(e0));
  const withTutor = (name: string, patch: Record<string, unknown>): void => {
    const c = JSON.parse(readFileSync(cfgFile, 'utf8')) as { tutors: Record<string, Record<string, unknown>> };
    for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete c.tutors[name][k]; else c.tutors[name][k] = v; }
    writeFileSync(cfgFile, JSON.stringify(c, null, 2));
    const t = new Date(Date.now() + 2000 + Math.random() * 1000);
    utimesSync(cfgFile, t, t);
  };
  withTutor('english-tutor', { extras: ['dictation', 'dictation'] });
  withTutor('chinese-tutor', { extras: [] });
  const e1 = await extrasOf();
  check('常驻入口去重，空列表关闭入口', e1['english-tutor'] === 'dictation' && e1['chinese-tutor'] === '', JSON.stringify(e1));
  withTutor('english-tutor', { extras: undefined });
  withTutor('chinese-tutor', { extras: undefined });
  const html = (await route('GET', '/', ctx)).html ?? '';
  check('孩子端页面:没有公共的「拍照听写」卡了,拍照听写在老师卡里', !html.includes('c-snap') && html.includes("'/dictation?tutor='"));

  const ht = await kidHome();
  check('方砖:语文有课本、检查作业;数学没放课本,只有检查作业;英语课本、检查作业、口语课(一直听)', tilesOf(ht, 'chinese-tutor').map((x) => `${x.id}:${x.label}`).join() === 'textbook:课本,check:检查作业' && (tilesOf(ht, 'chinese-tutor')[0] as { base?: string }).base === 'textbook' && tilesOf(ht, 'math-tutor').map((x) => `${x.id}:${x.label}`).join() === 'check:检查作业' && tilesOf(ht, 'english-tutor').map((x) => `${x.id}:${x.label}`).join() === 'textbook:课本,check:检查作业,talk:口语课' && (tilesOf(ht, 'english-tutor')[2] as { listen?: string } | undefined)?.listen === 'open', JSON.stringify(tilesOf(ht, 'english-tutor')));
  check('没放课本的点「课本」400', (await kidSend('math-tutor', { text: '', via: { button: 'textbook' } })).status === 400);
  const sTile = await kidSend('english-tutor', { text: '', via: { button: 'check' } });
  await wait('english-tutor');
  const mt = (await readIndex(ctx.ws, 'english-tutor', '2026-09-17')).messages.find((m) => m.job === (sTile.json as { job: string }).job);
  check('点方砖:新话题、发方砖上的字、记 via、话题照 activity「检查作业」(参数缺省)', sTile.status < 300 && mt?.text === '检查作业' && mt.via?.button === 'check' && mt.activity?.name === '检查作业' && mt.thread === mt.job, JSON.stringify([sTile.status, sTile.json, mt]));
  const ht2 = await kidHome();
  check('首页只给入口，没开口的方砖没有 live', !('today' in ht2) && tilesOf(ht2, 'english-tutor').every((x) => !x.live));
  const photo = 'captures/2026-09-17/1930-1.jpg';
  const index = await readIndex(ctx.ws, 'english-tutor', '2026-09-17');
  const { writeIndex } = await import('../src/runtime/journal/store.ts');
  await writeIndex(ctx.ws, { ...index, messages: index.messages.map((m) => m.job === mt?.job ? { ...m, photos: [photo] } : m) });
  const checkLive = async () => tilesOf(await kidHome(), 'english-tutor').find((x) => x.id === 'check')?.live;
  const preview = await route('PUT', '/api/kid/conversations/english-tutor/preview', ctx, { thread: mt?.thread, image: 'data:image/jpeg;base64,/9j/2Q==' });
  const cl = await checkLive();
  check('照片册续着只给话题，不给续页的图(发过照片、有舞台预览都一样，首页只挂书签)', preview.status === 200 && cl?.thread === mt?.thread && cl?.image === null, JSON.stringify(cl));
  withTutor('english-tutor', { tiles: { check: false } });
  check('关掉的方砖不出', tilesOf(await kidHome(), 'english-tutor').map((x) => x.id).join() === 'textbook,talk');
  check('关掉的方砖点了 400(孩子端刷新首页)', (await kidSend('english-tutor', { text: '', via: { button: 'check' } })).status === 400);
  withTutor('english-tutor', { tiles: undefined });
  const themeCss = await route('GET', '/kid/theme.css', ctx);
  check('孩子端页面带方砖的图，theme.css 带分格、无图封面和题签的样式', ((await route('GET', '/', ctx)).html ?? '').includes('TILE_ART') && ['.home-panels', '.cv.nopic', '.home-caption'].every(s => JSON.stringify(themeCss).includes(s)), JSON.stringify(themeCss).slice(0, 200));

  // ---- 册的方砖带封面:课本先是占位(学科 + 几年级几册),首页画了第 1 页交上来以后换成它;作业本还没拍过只有标签 ----
  type Cover = { kind: string; book?: string; title?: string; sub?: string; image?: string; shelfImage?: string; subject?: string };
  const coverOf = (h: KidHome, tutor: string, id: string): Cover | undefined => (tilesOf(h, tutor).find((x) => x.id === id) as { cover?: Cover } | undefined)?.cover;
  const cv0 = coverOf(await kidHome(), 'chinese-tutor', 'textbook');
  check('课本的封面:还没画是占位,字从文件名认', cv0?.kind === 'book' && cv0.book === '语文二年级上册.pdf' && cv0.title === '语文' && cv0.sub === '二年级 上册' && !cv0.image, JSON.stringify(cv0));
  const hw0 = coverOf(await kidHome(), 'english-tutor', 'check');
  check('作业本的封面:还没拍过只有学科,没有图', hw0?.kind === 'homework' && hw0.subject === '英语' && !hw0.image, JSON.stringify(hw0));
  const JPG = `data:image/jpeg;base64,${Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex').toString('base64')}`;
  check('交封面:不是这里的课本、不是 jpeg 400', (await route('PUT', '/api/kid/textbook/cover', ctx, { book: '数学二年级上册.pdf', image: JPG })).status === 400 && (await route('PUT', '/api/kid/textbook/cover', ctx, { book: '语文二年级上册.pdf', image: 'data:image/png;base64,AAAA' })).status === 400);
  check('交封面:存下', (await route('PUT', '/api/kid/textbook/cover', ctx, { book: '语文二年级上册.pdf', image: JPG })).status === 200);
  const cv1 = coverOf(await kidHome(), 'chinese-tutor', 'textbook');
  const got = cv1?.image ? await route('GET', cv1.image, ctx) : null;
  check('交了以后首页课本那张带图(带指纹破缓存),取得到', Boolean(cv1?.image?.includes('&v=')) && got?.status === 200 && got.contentType === 'image/jpeg', JSON.stringify([cv1, got?.status]));
  check('只有册名相同不配二创图，指定书架图也不会误取原封面', !cv0?.shelfImage && !cv1?.shelfImage &&
    (await route('GET', cv1?.image + '&shelf=missing', ctx)).status === 404);

  // ---- 家长在孩子端试、用完删(备课删掉之后,2026-10-05):话题照孩子的算,删的时候它写进记忆、日记的一起撤 ----
  {
    const { existsSync: exists } = await import('node:fs');
    const convDir = join(root, 'conversations', 'math-tutor');
    // 话题从 activity「聊」开始(tests/_chat.ts):老师记的进那个 activity 那篇
    const { CHAT_RUN, writeChat } = await import('./_chat.ts');
    writeChat(root, ['math-tutor']);
    const memFile = join(root, 'vault', '记忆', '数学老师·聊.md');
    mkdirSync(join(root, 'vault', '记忆'), { recursive: true });
    const memBefore = '---\ncotutor: memory\nagent: math-tutor/聊\n---\n\n家长写在开头的话。\n\n- 2026-09-01 讲慢点他跟得上\n- 2026-09-01 爱用手指数\n- 2026-09-02 喜欢乐高\n';
    writeFileSync(memFile, memBefore);
    const s1 = await ctx.runner.send('math-tutor', { from: 'kid', text: '板书 记住它', newThread: true, activity: CHAT_RUN, live: {} });
    await s1.done;
    const { date: day, thread: th } = s1;
    await (await ctx.runner.send('math-tutor', { from: 'kid', text: '改记忆', thread: th, live: {} })).done;
    const i1 = await readIndex(ctx.ws, 'math-tutor', day);
    const mine = i1.messages.filter((m) => m.thread === th);
    const mem1 = readFileSync(memFile, 'utf8');
    check('孩子说的两轮:from kid、记忆真写了(加两条、改一条、删一条),每轮记下整行原文', mine.length === 2 && mine.every((m) => m.from === 'kid') && mem1.includes('讲角用手指比划他马上懂') && mem1.includes('讲慢点才跟得上') && !mem1.includes('爱用手指数') && mine[0].memoryLines?.length === 2 && mine[1].memoryLines?.length === 2 && mine[1].memoryLines?.some((l) => l.before === '- 2026-09-01 爱用手指数' && l.after === null), JSON.stringify(mine.map((m) => m.memoryLines)));
    await route('POST', `/api/conversations/math-tutor/${day}/bookkeep`, ctx, { threads: [th] });
    await ctx.runner.flush();
    const diaryFile = join(root, 'vault', '日记', `${day}.md`);
    const i2 = await readIndex(ctx.ws, 'math-tutor', day);
    const bkMsg = i2.messages.find((m) => m.thread === th && m.bookkeep);
    const diary1 = exists(diaryFile) ? readFileSync(diaryFile, 'utf8') : '';
    check('记账:日记里有这个话题一段,原文记在记账那轮的 diaryBlock', Boolean(bkMsg?.diaryBlock) && diary1.includes(bkMsg!.diaryBlock!.trim()), diary1);
    const del = await route('DELETE', `/api/conversations/math-tutor/${day}/threads/${encodeURIComponent(th)}`, ctx);
    const undo = (del.json as { undo: { memory: number; diary: number; misses: string[] } }).undo;
    const mem2 = readFileSync(memFile, 'utf8');
    const diary2 = exists(diaryFile) ? readFileSync(diaryFile, 'utf8') : '';
    const after = await readIndex(ctx.ws, 'math-tutor', day);
    const files = readdirSync(convDir).filter((f) => mine.some((m) => f.startsWith(`${day}.${m.job}.`)));
    check('删话题:撤了 4 行记忆(加的删掉、改的换回、删的接回末尾)、日记那段摘掉;家长写的与整理那轮加的不动', del.status === 200 && undo.memory === 4 && undo.diary === 1 && !mem2.includes('讲角用手指比划他马上懂') && !mem2.includes('家长说别出选择题') && mem2.includes('- 2026-09-01 讲慢点他跟得上') && mem2.includes('- 2026-09-01 爱用手指数') && mem2.includes('家长写在开头的话。') && mem2.includes('喜欢乐高') && !diary2.includes(bkMsg!.diaryBlock!.trim()), JSON.stringify({ undo, mem2, diary2 }));
    check('删话题:索引、会话、记账标记、文件都没了;再删 404', !after.messages.some((m) => m.thread === th) && !(th in after.sessions) && !(th in after.booked) && files.length === 0 && (await route('DELETE', `/api/conversations/math-tutor/${day}/threads/${encodeURIComponent(th)}`, ctx)).status === 404, JSON.stringify({ files }));
    // 工作台 / cotutor send 发的也是孩子的话(没有 from: parent 了;旧客户端带 parent 也当 kid)
    const dv = await route('POST', '/api/conversations/math-tutor/messages', ctx, { text: '工作台问一句', from: 'parent', activity: '聊' });
    await wait('math-tutor');
    const dvi = await readIndex(ctx.ws, 'math-tutor', day);
    const dvm = dvi.messages.find((m) => m.job === (dv.json as { job: string }).job);
    const dvk = (await route('GET', '/api/kid/conversations/math-tutor/today', ctx)).json as { messages: { job: string; question: string | null }[] };
    const gone = [(await route('POST', `/api/conversations/math-tutor/${day}/threads/${dvm?.thread}/lesson/hand`, ctx, { label: 'x' })).status, (await route('GET', '/api/lessons', ctx)).status];
    check('工作台发的:记 from kid,孩子端看得到问句;家长端没有备课与交给孩子的接口', dv.status === 202 && dvm?.from === 'kid' && dvk.messages.find((m) => m.job === dvm.job)?.question === '工作台问一句' && gone.every((x) => x >= 400), JSON.stringify({ dvm, gone }));
  }
  {
    // 练习册续着照旧半开：没有舞台预览用最后发的照片，有了用预览
    const { writePracticeWorkbook } = await import('./_lecture-workbook.ts');
    writePracticeWorkbook(ctx.ws.paths.workbooks);
    const wbOf = async () => (await kidHome()).pages.find(p => p.tutor === 'math-tutor')?.buttons.find(b => b.id.startsWith('workbook/'));
    const wbId = (await wbOf())?.id ?? '';
    const sWb = await kidSend('math-tutor', { text: '', via: { button: wbId } });
    await wait('math-tutor');
    const wi = await readIndex(ctx.ws, 'math-tutor', '2026-09-17');
    const wm = wi.messages.find((m) => m.job === (sWb.json as { job: string }).job);
    const shot = 'captures/2026-09-17/1931-1.jpg';
    await writeIndex(ctx.ws, { ...wi, messages: wi.messages.map((m) => m.job === wm?.job ? { ...m, photos: [shot] } : m) });
    const wLive = async () => { const b = await wbOf(); return b && 'live' in b ? b.live : undefined; };
    check('练习册续着、没有舞台预览时用最后发的照片', Boolean(wbId) && (await wLive())?.image === '/api/kid/image?p=' + encodeURIComponent(shot), JSON.stringify([wbId, sWb.status, await wLive()]));
    const wp = await route('PUT', '/api/kid/conversations/math-tutor/preview', ctx, { thread: wm?.thread, image: 'data:image/jpeg;base64,/9j/2Q==' });
    check('练习册续着、舞台预览优先，并带话题和日期', wp.status === 200 && Boolean((await wLive())?.image?.includes('preview?thread=' + wm?.thread + '&date=2026-09-17')));
  }
  const activity = join(root, 'agents', 'math-tutor', 'activities');
  writeFileSync(join(activity, '检查作业.md'), readFileSync(join(activity, '小课堂.md'), 'utf8').replace('name: 小课堂', 'name: 检查作业'));
  const kh = await kidHome();
  const enter = (button: number | string) => route('POST', '/api/kid/enter?tutor=math-tutor', ctx, { via: { button } });
  check('旧数字入口与已经不可用的方砖不能进门', !tilesOf(kh, 'math-tutor').some(t => t.id === 'check') && (await enter(0)).status === 400 && (await enter('check')).status === 400);
} finally {
  await teacher.close();
  rmSync(home, { recursive: true, force: true });
}
done();
