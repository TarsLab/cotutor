/**
 * 模拟接口(`cotutor mock`):不经真实老师与百炼,用写死的脚本把孩子端页面喂起来,专门测前端的交互逻辑与渲染效果。不需要 workspace。
 * 老师的每一轮从各自的脚本里按顺序取(脚本就是老师会写的正文,过真解析器);脚本用完给一句收尾话。
 * 老师「想」的期间按流式模拟:pending 条目带 partial 讲稿,讲稿一句一句多出来。/api/audio 一律回一段静音(不用浏览器合成声)。
 * 场景:normal(缺省)/ nokey(没配百炼,孩子端只出「老师们还没到」)。
 * 首页是一份写死的「已发布」(mockHomeMd,过真解析器与真排法):语文老师有一个 activity 按钮,数学老师有两个小课堂,英语老师没写(补一张);
 * 发消息带 via 时照真服务的规则换成按钮上的字、开新话题。
 * 老师都走实时老师页,那条 WebSocket 是 mock-live.ts 的假嘴(照脚本「念」静音的声音,不花钱)。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { createServer as createHttp, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseBoard } from '../../board/parse.ts';
import { DictationPropsSchema, stripCard } from '../../board/cards/index.ts';
import { fileURLToPath } from 'node:url';
import { bundleAsset, stageAsset, stageIndex, stageVersion } from '../http/stage.ts';
import { sendFile } from '../http/send-file.ts';
import { HOME_TILES, HOME_TILE_IDS, subjectLang, tutorExtras, type ConversationMessage } from '../../schema/index.ts';
import { NEUTRAL_COLOR, tutorColors } from '../../ui/shared/tutor-color.ts';
import { boardMarkOf } from '../../ui/kid/board-mark.ts';
import { backTutorOf } from '../../ui/kid/tutor-face.ts';
import { ensureBaked, lectureFrameSvg, lecturePage, parseRing, parseSvgMs, readLecture, storedMarks, type Lecture } from '../../runtime/lecture.ts';
import { fitSection } from '../../board/lesson-fit.ts';
import { lessonInit, lessonStep } from '../../board/lesson.ts';
import { tianzigeData } from '../../ui/kid/tianzige.ts';
import { handleDictation, type DictationBookTables, type DictationDeps } from '../dictation/route.ts';
import type { WordRow } from '../../memory/textbook-words.ts';
import type { PhotoItem, PhotoProgress, Recognize } from '../dictation/recognize.ts';
import { lettersData } from '../../ui/kid/letters.ts';
import { mockLiveUpgrade } from './mock-live.ts';
// 回给页面的形状直接用真服务的(app.ts):真接口加字段、改字段,这里不跟就红(2026-10-17;以前 mock 自己拼对象,motto 这种真服务没有的字段只在 mock 下显示)
import type { KidDay, KidHome, KidTutor, Overview, OverviewThread, OverviewTutor } from '../http/app.ts';

/** 看完小课堂的第一问,mock 老师这样答:对着画的地方说,在页上放课里拆开那一捆的那一段([[看 0:19–0:30]]);视频的放轮着分那一段 */
const MOCK_VIDEO_LECTURE_REPLY = [
  '你画的是轮着分的那一下。',
  '',
  '我们回到轮着分的地方,再看一遍。[[看 0:05–0:11]]',
  '',
  '每人分到几块?',
].join('\n');
const MOCK_LECTURE_REPLY = [
  '你画的是右边散的 3 根。8 根要从哪儿拿?',
  '',
  '我们回到拆开那一捆的地方,再看一遍。[[看 0:19–0:30]]',
  '',
  '拿走 8 根,这一捆还剩几根?',
].join('\n');

/** mock 的课包目录:仓库里的样本(tests/fixtures/bundles/),小课堂从这里放 */
export const MOCK_BUNDLES_DIR = fileURLToPath(new URL('../../../tests/fixtures/bundles/', import.meta.url));
/** mock 的视频小课堂目录:仓库里的样本(tests/fixtures/lectures/) */
export const MOCK_LECTURES_DIR = fileURLToPath(new URL('../../../tests/fixtures/lectures/', import.meta.url));
const MOCK_LECTURE_DIRS = { dirs: { bundles: MOCK_BUNDLES_DIR, lectures: MOCK_LECTURES_DIR } };
import { lineDurationMs, plainLine, type BoardSection, type KidLecture } from '../../board/presentation.ts';
import { wavOfPcm } from '../../shared/wav.ts';
import { buildReel, playRecordOk, reelHolds, reelMissRuns, type PlayRecord } from '../../ui/kid/reel.ts';
import { weekOf } from '../../shared/time.ts';
import { lanAddresses, listenInfo, localName, siteUrl } from '../cli/serve.ts';
import { qrPage, type ListenInfo } from '../../ui/parent/qr-page.ts';
import { USER_CERT_DIR } from '../workspace.ts';
import type { KidMessage } from '../../runtime/kid-view.ts';
import { ICON_SIZES, appIconPng, webManifest } from '../../ui/shared/icon.ts';
import { shownAvatar, subjectAvatarFile } from '../http/avatars.ts';
import { canResume, activityKey } from '../../runtime/resume.ts';
import { parseActivity } from '../../runtime/activity.ts';
import { faviconResponse } from '../../ui/shared/favicon.ts';
import { kidPage } from '../../ui/kid/kid-page.ts';
import { KID_SW_JS } from '../../ui/kid/offline-sw.ts';
import { parentPage } from '../../ui/parent/parent-page.ts';
import { activityLook, arrangeHome, homeOwners, kidButtons, kidTiles, parseHome, type KidCover, type KidHomeLive } from '../../runtime/home/home.ts';
import type { TutorButton } from '../../board/cards/index.ts';
import { packageTheme } from '../cli/themes.ts';
import { DEFAULT_GRADE, PACKAGE_GRADES_DIR } from '../cli/grades.ts';
import { cardsCss, PACKAGE_CARDS_DIR } from '../../board/cards/docs.ts';
import { VOICE_GALLERY_PAGE } from '../../ui/dev/voice-gallery-page.ts';

export type MockScenario = 'normal' | 'nokey';

export interface MockTutor {
  name: string;
  display: string;
  subject: string;
  avatar: string;
  /** 每轮一节:老师会写的那种正文(一行一句讲稿,动作写在句子后面) */
  script: string[];
  /** 打开页面时已经讲过的轮数(取脚本前几节) */
  preloaded: number;
  /** 首轮的那句问题(孩子问的;不上板,只进索引) */
  firstQuestion: string;
}

/** 脚本 → 讲稿的一节:走真解析器(mock 也是解析器的一次演练) */
export function sectionFromScript(md: string): BoardSection {
  return parseBoard(md).section;
}

/** 假课本页(选课本页拷成照片的那一页,800 × 1000) */
const MOCK_PAGE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="#fbf8f1"/><text x="400" y="90" font-size="34" font-family="serif" fill="#333" text-anchor="middle">2 我是什么</text><text x="200" y="400" font-size="64" font-family="serif" fill="#222" text-anchor="middle">变</text><text x="360" y="400" font-size="64" font-family="serif" fill="#222" text-anchor="middle">片</text><text x="120" y="800" font-size="26" font-family="serif" fill="#555">朗读课文,说说我是什么。</text></svg>';

export const MOCK_TUTORS: MockTutor[] = [
  {
    name: 'chinese-tutor',
    display: '语文老师',
    subject: '语文',
    avatar: '语',
    preloaded: 1,
    firstQuestion: '画蛇添足是什么意思?',
    script: [
      `你有没有过这种事:本来做得好好的,又多加了一点,结果反而糟了?

这个成语说的是:多做一步,反而坏事。

它出自《战国策》,原文是这样的。

几个人分一壶酒,酒不够大家喝,一个人喝正好,就比赛画蛇,先成者饮酒,谁先画完谁喝。

我想问你:如果第一个画完蛇的人,不给蛇添脚,酒本来是谁的?`,
      `你是这么想的:酒是他自己的。

他多画了脚,蛇就不是蛇了,第二个画完的说,你画的不是蛇。

古人把这件事记成一句话:为蛇足者,终亡其酒。

你说说:画蛇添足,就是做到了还要怎样?`,
      `说得好,这就是画蛇添足要提醒我们的:做到了,就停下来。`,
      `你说的是加油打气的那个鼓励吧,鼓先写,励后写。

鼓是敲鼓的鼓,励是努力的力多一个厂字头,一个人在厂下面使劲。`,
    ],
  },
  {
    name: 'math-tutor',
    display: '数学老师',
    subject: '数学',
    avatar: '数',
    preloaded: 1,
    firstQuestion: '勾股定理是什么?',
    script: [
      `我们先认一认直角三角形的三条边。

两条短边叫直角边,最长的一条叫斜边。

先记住这个公式:直角边² + 直角边² = 斜边²。

拿 3 和 4 试试:9 加 16 等于 25,正好是 5 的平方,所以斜边是 5。

你来算算:两条直角边是 6 和 8,斜边是多少?`,
      `对,6 的平方加 8 的平方是 100,正好是 10 的平方。

反过来也行:知道斜边和一条直角边,也能求另一条。

你来算算:斜边是 13,一条直角边是 5,另一条直角边是多少?`,
      `对,169 减 25 等于 144,12 的平方正好是 144。

我们换一道找规律的题。

你自己说说,每次少几?`,
    ],
  },
  {
    name: 'english-tutor',
    display: '英语老师',
    subject: '英语',
    avatar: '英',
    preloaded: 0,
    firstQuestion: '',
    script: [
      `Today we learn three fruits. 今天学三种水果。

Listen and repeat: apple, banana, orange. 跟着我读。

This is how we spell it: a, p, p, l, e.

Which one do you want to try first? 你先读哪一个?`,
      `Good job! 读得真好。

Find a fruit at home. 找一个家里的水果,拍下来给我看。`,
    ],
  },
];

interface MockMessage {
  job: string;
  /** 话题 id(话题第一条的 job) */
  thread: string;
  at: string;
  question: string | null;
  reply: string | null;
  pending: boolean;
  artifacts: string[];
  section: BoardSection | null;
  /** 按钮发出的开场或回来的提示。 */
  fromHome?: true;
  base?: KidMessage['base'];
  /** 孩子端的动作(继续不计次数) */
  action?: 'submit';
  /** 孩子这条带的照片(假路径;/api/kid/image 给占位图) */
  photos?: string[];
  /** 看完小课堂后的第一条:看的情况与画的(画带那段话;孩子端下发时摘掉) */
  lecture?: KidLecture;
  /** 家长端多看到的看的情况 */
  lectureWatch?: { watchedMs: number; finished: boolean; pauses: number };
  /** 看的过程(录像用;孩子端不下发) */
  lectureLog?: { t: number; pos: number; play: boolean }[];
  /** 实时的一轮(mock 的假嘴发的) */
  live?: true;
}

/** mock 的首页原文(昨晚 21:30 发布的那份) */
export function mockHomeMd(today: string): string {
  return `---
for: ${today}
---

\`\`\`tutor chinese-tutor
activity 看图说话 我要看图说话
讲法: 先请他拍一张图来
\`\`\`

\`\`\`tutor math-tutor
小课堂 2026-09-18-po13-jian-8 13 减 8 怎么拆
小课堂 2026-10-06-pingjunfen 平均分怎么分
activity 做练习册 做练习册
练习册: 第一单元练习
\`\`\`

\`\`\`dictation chinese-tutor
春天
鼓励 鼓励,老师鼓励我的鼓励
叶 树叶的叶
\`\`\`

\`\`\`dictation english-tutor
red
yellow yellow, a yellow bus
🚌 bus
\`\`\`

## 为什么这么排

- mock 的样例
`;
}

/** 拍照认词表的假识别:不看照片,照《小蝌蚪找妈妈》那页回(词语一行、写字一行,宽大没认准,识字不默认选),再回三行全文;一行隔 100 毫秒,像真的一行一行出来 */
const MOCK_SAY: Record<string, string> = { 脑袋: '小蝌蚪的大脑袋', 灰色: '灰色的小蝌蚪', 眼睛: '大大的眼睛', 肚皮: '白白的肚皮', 孩子: '青蛙妈妈的孩子', 宽大: '宽大的嘴巴', 两: '两个人的两', 哪: '在哪里的哪', 塘: '池塘的塘' };
const MOCK_PHOTO: PhotoItem[] = [
  ...['脑袋', '灰色', '眼睛', '肚皮', '孩子', '宽大'].map((text, i): PhotoItem => ({ text, kind: 'word', pick: true, box: [80 + i * 140, 640, 190 + i * 140, 700], sure: text !== '宽大', say: `${text},${MOCK_SAY[text]}` })),
  ...['两', '哪'].map((text, i): PhotoItem => ({ text, kind: 'char', pick: true, box: [80 + i * 92, 480, 150 + i * 92, 550], sure: true, say: `${text},${MOCK_SAY[text]}` })),
  { text: '塘', kind: 'read', pick: false, box: [80, 320, 150, 390], sure: true, say: `塘,${MOCK_SAY['塘']}` },
];
const MOCK_FULL = ['池塘 里 有 一群 小蝌蚪 , 大大的 脑袋 , 黑灰色 的 身子 。', '小蝌蚪 游 哇 游 , 过了 几天 , 长出 两条 后腿 。', '他们 看见 鲤鱼 妈妈 在 教 小鲤鱼 捕食 。'];
/** 听写「选一课」的假课本:书后的词语表、写字表各几行(课名和词是编的,排法照人教统编语文) */
const mockRows = (rows: [string, string, string, string][], each: boolean): WordRow[] => rows.map(([sec, no, lesson, w]) => (sec === '园地'
  ? { key: lesson, sec: null, no: lesson, lesson, words: each ? Array.from(w) : w.split(' '), garden: true as const }
  : { key: sec + no, sec, no, lesson, words: each ? Array.from(w) : w.split(' ') }));
const MOCK_DICTATION_BOOK: DictationBookTables = {
  title: '语文二年级上册(试用)',
  last: '阅读2',
  tables: {
    ci: { title: '词语表', printed: 116, rows: mockRows([
      ['阅读', '1', '春天来了', '春天 花朵 小草 柳树 燕子 发芽 田野'],
      ['阅读', '2', '小河的歌', '小河 唱歌 石头 鱼儿 跳舞 快乐 一起 远方'],
      ['阅读', '3', '下雪了', '雪花 白云 地上 脚印 小狗 小鸡 鼓励'],
      ['识字', '1', '树叶', '树叶 枫树 松树 叶子 红色'],
      ['识字', '2', '拍拍手', '拍手 朋友 你们 我们 大家 回家'],
    ], false) },
    zi: { title: '写字表', printed: 113, rows: mockRows([
      ['阅读', '1', '春天来了', '春花草柳燕芽'],
      ['阅读', '2', '小河的歌', '河唱石鱼跳乐'],
      ['阅读', '3', '下雪了', '雪云脚狗鸡'],
      ['园地', '', '语文园地一', '叶红'],
      ['识字', '1', '树叶', '树枫松'],
    ], true) },
  },
};

/** 英文单词的假识别(英语老师卡上的拍照听写):一页单词表 */
const MOCK_PHOTO_EN: PhotoItem[] = ['red', 'yellow', 'green', 'bus'].map((text, i): PhotoItem => ({ text, kind: 'word', pick: true, box: [80 + i * 200, 600, 240 + i * 200, 660], sure: true, say: `${text}, a ${text} ${text === 'bus' ? 'stop' : 'car'}`, ...(text === 'bus' ? { emoji: '🚌' } : {}) }));
const MOCK_FULL_EN = ['What colour is it', "It's yellow", 'I can see a red bus'];
const mockRecognize: Recognize = async (_image, onProgress, lang) => {
  const t0 = Date.now();
  const en = lang === 'en';
  const p: PhotoProgress = { items: [], lesson: en ? 'Unit 3 Colours' : '小蝌蚪找妈妈', full: [] };
  onProgress({ ...p });
  if (en) {
    for (const it of MOCK_PHOTO_EN) { await new Promise((r) => setTimeout(r, 100)); p.items = [...p.items, it]; onProgress({ ...p }); }
    p.full = MOCK_FULL_EN; onProgress({ ...p });
    return { ok: true, model: 'mock', ...p, ms: Date.now() - t0 };
  }
  for (const it of MOCK_PHOTO) { await new Promise((r) => setTimeout(r, 100)); p.items = [...p.items, it]; onProgress({ ...p }); }
  for (const f of MOCK_FULL) { await new Promise((r) => setTimeout(r, 100)); p.full = [...p.full, f]; onProgress({ ...p }); }
  return { ok: true, model: 'mock', ...p, ms: Date.now() - t0 };
};

export interface MockRouteResult {
  status: number;
  json?: unknown;
  html?: string;
  /** 静态文件(舞台包、课包) */
  file?: string;
  /** 现生成的二进制(主屏幕图标、网页图标) */
  body?: Uint8Array;
  /** html / file / body / json 的 content-type */
  contentType?: string;
  /** body 的缓存策略;不给 = 一小时 */
  cacheControl?: string;
}

export interface MockOptions {
  scenario?: MockScenario;
  /** 老师「想」多久(毫秒);测试传 0 */
  delayMs?: number;
  now?: () => Date;
  title?: string;
}

export interface Mock {
  route(method: string, path: string, body?: unknown): Promise<MockRouteResult>;
  /** 孩子端发一条(同真服务只走实时那条连接:mock-live.ts 收到了交给它,测试也用它);回的形状同路由,收下 202 + {job, thread} */
  kidSend(tutor: string, body: unknown): Promise<MockRouteResult>;
  /** 等所有还在「想」的老师答完(测试用) */
  settle(): Promise<void>;
  /** 等这一轮的老师答完(mock 的假嘴等它写完再「念」) */
  settleJob(job: string): Promise<void>;
  handler(req: IncomingMessage, res: ServerResponse): void;
  /** 在哪个地址上听着(serveMock 在 listen 之后填;扫码页 /parent/qr 每次现问) */
  listen: (() => ListenInfo) | null;
}

const pad = (n: number): string => String(n).padStart(2, '0');
const localDate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function createMock(opts: MockOptions = {}): Mock {
  const scenario = opts.scenario ?? 'normal';
  const delay = opts.delayMs ?? 1800;
  const now = opts.now ?? (() => new Date());
  const yesterday = (): string => localDate(new Date(now().getTime() - 86400000));
  const title = opts.title ?? '小明的老师们';
  const messages = new Map<string, MockMessage[]>();
  const doors = new Map<string, { tutor: string; date: string; key: string; base?: KidMessage['base']; sample?: string; lesson?: string }>();
  /** 孩子端传上来的照片和板，按上传路径返回原图。 */
  const uploads = new Map<string, { type: string; data: Buffer }>();
  /** 以前的:昨天每位讲过课的老师有一个话题(拿脚本最后一节充数),只读回放用 */
  const past = new Map<string, MockMessage[]>();
  const cursor = new Map<string, number>();
  const inflight = new Map<string, Promise<void>>();
  let seq = 0;
  /** 孩子端发来的实录(不打盘):老师 → [{话题, 记录}] */
  const mockPlays: Record<string, { thread: string; rec: PlayRecord }[]> = {};
  const nextJob = (): string => { const d = now(); return `${pad(d.getHours())}${pad(d.getMinutes())}-${++seq}`; };
  for (const t of MOCK_TUTORS) {
    const list: MockMessage[] = [];
    for (let i = 0; i < t.preloaded && i < t.script.length; i++) {
      const section = sectionFromScript(t.script[i]);
      const job = nextJob();
      list.push({ job, thread: list[0]?.thread ?? job, at: now().toISOString(), question: i === 0 ? t.firstQuestion : '继续', reply: section.lines[section.lines.length - 1]?.text ?? null, pending: false, artifacts: [], section });
    }
    // 三种册各有一个已经开口的话题，和进门、记账、预览共用同一份 mock 记录。
    if (!list.length && t.name === 'english-tutor') {
      const job = nextJob();
      list.push({ job, thread: job, at: now().toISOString(), question: '这两个单词怎么读？', reply: '我们一起读一遍。', pending: false, artifacts: [], section: sectionFromScript('我们一起读一遍。') });
    }
    const sample = t.name === 'chinese-tutor' ? 'book' : t.name === 'math-tutor' ? 'workbook' : 'homework';
    const name = { book: '课本', workbook: '做练习册', homework: '检查作业' }[sample];
    const params: Record<string, string> = sample === 'workbook' ? { 练习册: '第一单元练习' } : {};
    doors.set(list[0].thread, { tutor: t.name, date: localDate(now()), key: activityKey({ name, params }), sample, ...(sample === 'book' ? { lesson: '雪孩子' } : {}) });
    messages.set(t.name, list);
    cursor.set(t.name, Math.min(t.preloaded, t.script.length));
    if (t.preloaded && t.script.length) {
      const section = sectionFromScript(t.script[t.script.length - 1]);
      const job = `0930-${t.name.length}`;
      past.set(t.name, [{ job, thread: job, at: `${yesterday()}T09:30`, question: '昨天问的:' + t.firstQuestion, reply: section.lines[section.lines.length - 1]?.text ?? null, pending: false, artifacts: [], section }]);
    }
  }
  /** 话题打星(家长端清单上):<老师>/<话题> → 1–5;记过账的话题(同样的键) */
  const ratings = new Map<string, number>();
  const booked = new Set<string>();
  /** 下发孩子端的形状(同真服务 kid-view):家长那段话不下发 */
  const kidMessage = async (m: MockMessage): Promise<KidMessage> => {
    const { action: _a, lectureWatch: _w, lectureLog: _l, ...rest } = m;
    if (rest.lecture?.marks) rest.lecture = { ...rest.lecture, marks: rest.lecture.marks.map(({ text: _t, ...k }) => k) };
    return { ...rest, section: m.section };
  };
  // 学科色同真服务:按老师的先后定(src/ui/shared/tutor-color.ts)
  const colors = tutorColors(Object.fromEntries(MOCK_TUTORS.map((t) => [t.name, { subject: t.subject }])));
  const tutorsJson = (): KidTutor[] => MOCK_TUTORS.map((t) => ({ name: t.name, display: t.display, avatar: shownAvatar({ subject: t.subject }), subject: t.subject, color: colors[t.name], mark: boardMarkOf(t.subject), lang: subjectLang(t.subject), hasVoice: false, extras: tutorExtras({ subject: t.subject }), listen: 'hold' }));
  /** 小课堂:样本课包与样本视频在仓库里(tests/fixtures/bundles/、lectures/),起来时和真服务一样读一遍(readLecture)、记住 */
  const lectures = new Map<string, Lecture>();
  const lecturesLoaded = (async () => {
    for (const dir of [MOCK_BUNDLES_DIR, MOCK_LECTURES_DIR]) {
      for (const id of await readdir(dir).catch(() => [] as string[])) { const l = await readLecture(MOCK_LECTURE_DIRS, id); if (l && !lectures.has(id)) lectures.set(id, l); }
    }
  })();
  const mockLecture = (id: string): (Lecture & { ms: number }) | null => { const l = lectures.get(id); return l ? { ...l, ms: l.clock.total } : null; };
  const tutorLooks = new Map(MOCK_TUTORS.map((t) => {
    const looks = new Map<string, ReturnType<typeof activityLook>>();
    for (const activity of [...HOME_TILES.map((t) => t.activity), '做练习册', '看图说话']) {
      const file = join(PACKAGE_GRADES_DIR, `grade-${DEFAULT_GRADE}`, 'agents', t.name, 'activities', `${activity}.md`);
      if (existsSync(file)) looks.set(activity, activityLook(parseActivity(readFileSync(file, 'utf8')).activity));
    }
    return [t.name, looks] as const;
  }));
  const home = (): KidHome => {
    const d = now();
    const parsed = parseHome(mockHomeMd(localDate(d))).cards;
    const names = MOCK_TUTORS.map((t) => t.name);
    const ownerOf = homeOwners(parsed, names);
    const owners = new Map(parsed.map((c, i) => [c, ownerOf[i]]));
    const cards = arrangeHome(parsed, names).map((c) => {
      if (c.kind !== 'tutor') return { ...stripCard(c), owner: owners.get(c) ?? null }; // 同真服务:答案(听写卡的字)不下发;非老师卡带归属
      const name = String(c.props.tutor);
      // 方砖:照出厂年级包里这位老师家里有没有那个 activity 文件(语文、数学有课本、检查作业,英语有预习、检查作业、复习、口语课;真服务看 workspace 里的,课本还要有课本 PDF)
      const subject = MOCK_TUTORS.find((t) => t.name === name)?.subject ?? name;
      const looks = tutorLooks.get(name)!;
      const covers = new Map<string, KidCover>([['课本', { kind: 'book', book: `${subject}二年级上册.pdf`, title: subject, sub: '二年级 上册', image: '/mock/pages/' + (subject === '数学' ? 'math' : 'chinese') + '-cover.svg' }], ['检查作业', { kind: 'homework', subject, ...(subject === '英语' ? { image: '/mock/pages/homework.svg', day: localDate(d) } : {}) }]]);
      const source = (c.props.buttons ?? []) as TutorButton[];
      const tiles = kidTiles(HOME_TILE_IDS, { usable: (a) => looks.has(a), covers, looks }).map((t) => ({ ...t, live: canResume(t) ? liveOf(name, t.label, {}) : undefined }));
      const buttons = kidButtons(source, { lecture: (id) => Boolean(mockLecture(id)), look: (a) => looks.get(a) ?? {}, today: localDate(d) }).map((b) => {
        if (b.kind === 'lecture') {
          const l = mockLecture(b.bundle);
          return l ? { ...b, title: l.title, ms: l.ms, ...(l.video ? { video: true as const } : {}) } : b;
        }
        const src = source[b.id];
        if (src.kind !== 'activity') return b;
        return { ...b, ...(b.base === 'workbook' ? { cover: { kind: 'workbook', image: '/mock/pages/workbook-cover.svg' }, workbook: src.params.练习册 } : {}), live: canResume(b) ? liveOf(name, src.activity, src.params) : undefined };
      });
      return { kind: 'tutor', props: { tutor: name, tiles, buttons } };
    });
    // figshot:和配了 figshot 的 workspace 一样给端口;这台电脑上 figshot 没开着,页面照样藏着这张卡
    return { title, date: localDate(d), tutors: tutorsJson(), home: mockHomeId(), cards, figshot: { port: 8477 }, hand: 'right', ready: scenario !== 'nokey' };
  };
  const previews = new Map<string, { data: Buffer; at: number }>();
  function liveOf(tutor: string, name: string, params: Record<string, string>) {
    const key = activityKey({ name, params });
    const list = messages.get(tutor) ?? [];
    const spoke = new Set(list.filter((m) => !m.fromHome).map((m) => m.thread));
    const last = [...list].reverse().find((m) => {
      const door = doors.get(m.thread);
      return spoke.has(m.thread) && door?.key === key && door.date === localDate(now()) && !booked.has(tutor + '/' + m.thread) && now().getTime() - Date.parse(m.at) < 2 * 3_600_000;
    });
    if (!last) return undefined;
    const thread = last.thread, door = doors.get(thread)!;
    const pv = previews.get(tutor + '|' + thread);
    const photo = (messages.get(tutor) ?? []).filter((m) => m.thread === thread).flatMap((m) => m.photos ?? []).at(-1);
    const image = pv ? `/api/kid/conversations/${tutor}/preview?thread=${thread}&v=${pv.at}` : photo ? '/api/kid/image?p=' + encodeURIComponent(photo) : door.sample ? '/mock/pages/' + door.sample + '.svg' : null;
    return { thread, image, ...(door.lesson ? { lesson: door.lesson } : {}) };
  }
  const mockHomeId = (): string => `${yesterday()}-2130`;
  let dictationRoot: string | null = null;
  // 听写的暂存放临时目录,进程退出时删掉(不删每起一次 mock 留一个,攒到上千个)
  const dictationDir = (): string => {
    if (dictationRoot) return dictationRoot;
    const dir = (dictationRoot = mkdtempSync(join(tmpdir(), 'cotutor-mock-dictation-')));
    process.once('exit', () => rmSync(dir, { recursive: true, force: true }));
    return dir;
  };
  const dictationDeps = (): DictationDeps => ({
    root: dictationDir(),
    now,
    card: async (home, n) => {
      if (home !== mockHomeId()) return null;
      const c = parseHome(mockHomeMd(localDate(now()))).cards.filter((x) => x.kind === 'dictation')[n];
      const r = c ? DictationPropsSchema.safeParse(c.props) : null;
      return r?.success ? r.data : null;
    },
    // 同真服务:卡上写的(或拍照听写从哪位老师卡上进来的)老师在就用他,不然语文老师
    reader: (t) => (t && MOCK_TUTORS.some((x) => x.name === t) ? t : 'chinese-tutor'),
    display: (t) => MOCK_TUTORS.find((x) => x.name === t)?.display ?? '老师',
    face: (t) => backTutorOf(Object.fromEntries(MOCK_TUTORS.map((x) => [x.name, { display: x.display, subject: x.subject }])), t),
    // 念的是一段 0.8 秒的静音(不配音、不念浏览器合成声):页面照真服务那样放音频、等放完
    say: async () => {
      const f = join(dictationDir(), 'say-silence.wav');
      if (!existsSync(f)) writeFileSync(f, wavOfPcm(Buffer.alloc(24000 * 2 * 0.8), 24000));
      return f;
    },
    voiced: () => true,
    medians: async (ch) => (await tianzigeData(ch))?.medians ?? null,
    recognize: mockRecognize,
    // 语文老师有一册假课本的词语表、写字表(字是编的),上次翻到第 2 课;别的老师没有课本(听写页直接拍照)
    book: async (t) => (t === 'chinese-tutor' ? MOCK_DICTATION_BOOK : null),
  });
  /** via → 按钮(真服务在 runtime/home/store.ts resolveVia;mock 从同一份原文取) */
  const mockButton = (name: string, via: unknown): TutorButton | null => {
    if (!isObj(via)) return null;
    const tile = HOME_TILES.find((t) => t.id === via.button);
    if (tile) return { kind: 'activity', label: tile.activity, activity: tile.activity, params: {} };
    if (via.home !== mockHomeId() || typeof via.button !== 'number') return null;
    const card = parseHome(mockHomeMd(localDate(now()))).cards.find((c) => c.kind === 'tutor' && c.props.tutor === name);
    return ((card?.props.buttons ?? []) as TutorButton[])[via.button] ?? null;
  };
  const answer = (m: MockMessage, full: BoardSection | null): void => {
    if (full) {
      m.section = full;
      m.reply = full.lines[full.lines.length - 1]?.text ?? null;
    } else {
      m.section = sectionFromScript('这个我们明天接着说,好不好?');
      m.reply = '这个我们明天接着说,好不好?';
    }
    m.pending = false;
  };
  /** 流式模拟:想的期间每隔一段多露一句讲稿,整段想完才定稿 */
  const think = (t: MockTutor, m: MockMessage, cur = cursor): Promise<void> => {
    const i = cur.get(t.name) ?? 0;
    // 看完小课堂的第一问:老师在页上放课里的那一段([[看 0:19–0:30]]);不占脚本的位置
    const lectureFirst = Boolean(m.lecture && !m.lecture.again);
    const step = lectureFirst ? (m.lecture?.video ? MOCK_VIDEO_LECTURE_REPLY : MOCK_LECTURE_REPLY) : t.script[i];
    if (!lectureFirst) cur.set(t.name, i + 1);
    // 看完小课堂的那一问:讲稿里的动作落到页上的小课堂(同 runner 的 fitBoard),孩子端照它在页上放那一段
    const lt = lectureFirst && m.lecture ? mockLecture(m.lecture.bundle) : null;
    const full = step ? (lt ? fitSection(sectionFromScript(step), lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: lecturePage(lt) } }), { book: null, lecture: { bundle: lt.id, clock: lt.clock } }).section : sectionFromScript(step)) : null;
    const n = full ? full.lines.length : 0;
    const tick = delay / (n + 1);
    return new Promise<void>((resolve) => {
      let k = 0;
      const reveal = (): void => {
        k++;
        if (k <= n && full) {
          m.section = { lines: full.lines.slice(0, k), ...(full.acts ? { acts: full.acts } : {}), partial: true };
          setTimeout(reveal, tick);
        } else {
          answer(m, full);
          resolve();
        }
      };
      setTimeout(reveal, tick);
    });
  };
  /** internal = 实时那条连接交来的孩子发的一条(kidSend);HTTP 上不收(同真服务) */
  const routeIn = async (method: string, path: string, body?: unknown, internal = false): Promise<MockRouteResult> => {
    await lecturesLoaded;
    const url = new URL(path, 'http://x');
    const p = url.pathname;
    // mock 就是开发者在试:孩子端多一条键盘打字(kid-page.ts 的 TRIAL)
    if (p === '/') return { status: 200, html: kidPage(title, { trial: true }, await stageVersion()) };
    if (p === '/parent/qr') return mock.listen ? { status: 200, html: qrPage(title, mock.listen(), url.searchParams.get('via') === 'ip' ? 'ip' : 'name', url.searchParams.get('to') === 'parent' ? 'parent' : 'kid') } : { status: 404, json: { error: 'not_listening' } };
    if (p === '/dev/voice') return { status: 200, html: VOICE_GALLERY_PAGE };
    if (p === '/manifest.webmanifest') return { status: 200, json: webManifest(title), contentType: 'application/manifest+json; charset=utf-8' };
    if (p === '/sw.js') return { status: 200, body: Buffer.from(KID_SW_JS), contentType: 'text/javascript; charset=utf-8', cacheControl: 'no-cache' };
    // 家长端「记录」:自己的一页(parent-page.ts);清单接口照真服务(答案不剥,第一节带一条给家长的尾巴与记忆)。mock 没有工作台 /dev
    if (p === '/parent') return { status: 200, html: parentPage(title) };
    if (p === '/reel') return { status: 200, html: kidPage(title, { reel: true }, await stageVersion()) };
    if (p === '/preview') return { status: 200, html: kidPage(title, { preview: true }, await stageVersion()) };
    if (p === '/parent/manifest.webmanifest') return { status: 200, json: webManifest(`${title} · 家长`, { startUrl: '/parent', scope: '/parent' }), contentType: 'application/manifest+json; charset=utf-8' };
    // 主题:mock 没有 workspace,直接给包里的出厂 default
    if (p === '/kid/theme.css') return { status: 200, html: `${cardsCss()}\n\n${(await packageTheme()).css}`, contentType: 'text/css; charset=utf-8' };
    if (p === '/kid/theme.json') return { status: 200, json: (await packageTheme()).manifest };
    const icon = /^\/icon-(\d{2,4})\.png$/.exec(p);
    if (icon) {
      const n = Number(icon[1]);
      return (ICON_SIZES as readonly number[]).includes(n) ? { status: 200, body: appIconPng(n), contentType: 'image/png' } : { status: 404, json: { error: 'not_found' } };
    }
    const fav = faviconResponse(p);
    if (fav) return { status: 200, ...fav, cacheControl: 'no-cache' };
    if (p === '/api/health') return { status: 200, json: { ok: true, mock: true, scenario } };
    const sample = /^\/mock\/pages\/((?:book|homework|workbook|workbook-cover|chinese-cover|math-cover)\.svg)$/.exec(p);
    if (method === 'GET' && sample) return { status: 200, file: join(PACKAGE_CARDS_DIR, 'tutor', 'mock-pages', sample[1]), contentType: 'image/svg+xml' };
    if (method === 'GET' && p.startsWith('/api/kid/avatar/')) {
      const file = subjectAvatarFile(MOCK_TUTORS.find((t) => t.name === p.slice('/api/kid/avatar/'.length))?.subject);
      return file ? { status: 200, file, contentType: 'image/webp' } : { status: 404 };
    }
    if (p === '/api/kid/home' && method === 'GET') return { status: 200, json: home() };
    if (p === '/api/kid/enter' && method === 'POST') {
      const tutor = url.searchParams.get('tutor') ?? '';
      const b = isObj(body) ? mockButton(tutor, body.via) : null;
      if (!b || b.kind !== 'activity') return { status: 400, json: { error: 'bad_via' } };
      const list = messages.get(tutor) ?? [];
      if (list.some((m) => m.pending)) return { status: 409, json: { error: 'busy' } };
      const date = localDate(now());
      const props = home().cards.find((c) => c.props.tutor === tutor)?.props;
      const entries = [...(props?.tiles ?? []) as { id: string; live?: KidHomeLive }[], ...(props?.buttons ?? []) as { id: number; live?: KidHomeLive }[]];
      const match = entries.find((x) => isObj(body) && isObj(body.via) && x.id === body.via.button)?.live;
      if (match) return { status: 200, json: { tutor, date, thread: match.thread, resumed: true } };
      const thread = nextJob();
      doors.set(thread, { tutor, date, key: activityKey({ name: b.activity, params: b.params }), base: tutorLooks.get(tutor)?.get(b.activity)?.base });
      return { status: 200, json: { tutor, date, thread } };
    }
    if (p === '/api/kid/lesson' && method === 'GET') {
      const thread = url.searchParams.get('thread') ?? '', tutor = url.searchParams.get('tutor') ?? '';
      const door = doors.get(thread);
      if (!door || door.tutor !== tutor || door.date !== url.searchParams.get('date')) return { status: 404, json: { error: 'not_found' } };
      const last = [...(mockPlays[tutor] ?? [])].reverse().find((p) => p.thread === thread && p.rec.k === 'lesson')?.rec;
      const lesson = last?.k === 'lesson' ? last.l : door.base === 'photo' ? lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: { id: '白纸', kind: 'white', title: '白纸', pick: false } } }) : null;
      return { status: 200, json: { lesson } };
    }
    if (p === '/api/kid/leave' && method === 'POST') {
      const tutor = url.searchParams.get('tutor') ?? '';
      if (isObj(body) && typeof body.thread === 'string' && doors.get(body.thread)?.tutor === tutor && !messages.get(tutor)?.some((m) => m.thread === body.thread)) doors.delete(body.thread);
      return { status: 200, json: { ok: true } };
    }
    // 孩子端的流水(kid-log.ts):mock 照收,不落盘
    if (p === '/api/kid/log' && method === 'POST') return { status: 200, json: { ok: true } };
    // 听写(src/app/dictation/,和真服务同一套接口):卡从 mock 的首页取,存在临时目录,念的是静音
    const tx = await handleDictation(method, url, dictationDeps(), body); if (tx) return tx;
    const ov = /^\/api\/overview\/(today|\d{4}-\d{2}-\d{2})$/.exec(p);
    if (ov && method === 'GET') {
      const today = localDate(now());
      const date = ov[1] === 'today' ? today : ov[1];
      if (date > today) return { status: 400, json: { error: 'bad_request' } };
      const listOf = (name: string, d = date): MockMessage[] => (d === today ? messages.get(name) : d === yesterday() ? past.get(name) : undefined) ?? [];
      const tutors: OverviewTutor[] = MOCK_TUTORS.map((t) => {
        const list = listOf(t.name);
        const by = new Map<string, OverviewThread>();
        for (const m of list) {
          let th = by.get(m.thread);
          if (!th) {
            th = { thread: m.thread, at: m.at, title: Array.from((m.question ?? '').trim()).slice(0, 20).join(''), from: 'kid', via: null, start: { kind: 'new', label: '新话题' }, said: (m.question ?? '').trim() || null, endAt: null, notes: [], remembered: [], writes: [], sections: 0, stoppedAt: null, rating: ratings.get(`${t.name}/${m.thread}`) ?? null, booked: booked.has(`${t.name}/${m.thread}`) };
            by.set(m.thread, th);
          }
          // 给家长的、记住了:同下面一天的记录那个接口,那天第一条带
          if (m === list[0] && !m.pending) { th.notes.push('第一遍就答上了,后面那句是我故意留的:看他会不会自己往下想。'); th.remembered.push(`${date} 讲故事时爱抢着说结局,可以先让他猜`); }
          if (m.pending) th.stoppedAt = 'writing';
          else if (m.section && m.section.lines.length) { th.sections++; th.stoppedAt = m.section.lines[m.section.lines.length - 1]?.ask ? 'ask' : null; }
        }
        // 按住说话连着没发出去:攒着的实录里的 hold;mock 的消息没有真时刻,发成的一句只认打字发出去的
        if (date === today) for (const th of by.values()) {
          const plays = (mockPlays[t.name] ?? []).filter((x) => x.thread === th.thread).map((x) => x.rec);
          const n = Math.max(0, ...reelMissRuns(reelHolds(plays), plays.filter((r) => r.k === 'type' && r.e === 'send').map((r) => r.at)).map((x) => x.n));
          if (n) th.misses = n;
        }
        return { name: t.name, display: t.display, avatar: t.avatar, subject: t.subject, color: colors[t.name], turns: list.length, threads: [...by.values()], booking: false, extras: tutorExtras({ subject: t.subject }) };
      });
      const week = weekOf(date, today).map((d) => ({ date: d, tutors: MOCK_TUTORS.filter((t) => listOf(t.name, d).length).map((t) => t.name) }));
      const out: Overview = { title, date, today, tutors, week, ready: scenario !== 'nokey' };
      return { status: 200, json: out };
    }
    const pb = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|\d{4}-\d{2}-\d{2})\/board$/.exec(p);
    if (pb && method === 'GET') {
      const [, name, tail] = pb;
      const t = MOCK_TUTORS.find((x) => x.name === name);
      if (!t) return { status: 404, json: { error: 'no_such_tutor' } };
      const today = localDate(now());
      const date = tail === 'today' ? today : tail;
      if (date > today) return { status: 400, json: { error: 'bad_request' } };
      const list = (date === today ? messages.get(name) : date === yesterday() ? past.get(name) : undefined) ?? [];
      const out = await Promise.all(list.map(async (m, i) => {
        return { ...m, from: 'kid' as const, ...(i === 0 && !m.pending ? { parentText: '## 家长\n第一遍就答上了,后面那句是我故意留的:看他会不会自己往下想。', remembered: [`${date} 讲故事时爱抢着说结局,可以先让他猜`] } : {}) };
      }));
      const pending = list.find((m) => m.pending);
      return { status: 200, json: { tutor: name, date, messages: out, pending: pending ? pending.job : null, thread: list.length ? list[list.length - 1].thread : null } };
    }
    // 看录像:mock 的消息没有真时刻(种子全是同一刻),照一个固定节奏排——
    // 等老师 3 秒(第二轮 14 秒,看「等老师」的压缩)、念完孩子想 8 秒(第一轮 40 秒,看「孩子想了」)
    /** 看小课堂的那条:录像要它的看的过程(mock 的家长端条目带着 lecture 与 lectureLog) */
    const lectureOfMock = (m: Record<string, unknown>): { lecture?: NonNullable<ConversationMessage['lecture']> } => {
      const l = m.lecture as KidLecture | undefined;
      if (!l) return {};
      return { lecture: { bundle: l.bundle, title: l.title, watchedMs: 0, finished: true, pauses: 0, ...(l.again ? { again: true as const } : {}), ...(l.video ? { video: true as const } : {}), ...(l.marks ? { marks: l.marks } : {}), ...(Array.isArray(m.lectureLog) ? { log: m.lectureLog as { t: number; pos: number; play: boolean }[] } : {}) } };
    };
    const rl = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|\d{4}-\d{2}-\d{2})\/threads\/([^/]+)\/reel$/.exec(p);
    if (rl && method === 'GET') {
      const [, name, tail, raw] = rl;
      const board = await route('GET', `/api/conversations/${name}/${tail}/board`);
      if (board.status !== 200) return board;
      const day = board.json as { date: string; messages: (Record<string, unknown> & { job: string; thread: string; from: 'kid'; question: string | null; pending: boolean; section: BoardSection | null; action?: 'submit' })[] };
      const thread = decodeURIComponent(raw);
      const mine = day.messages.filter((m) => m.thread === thread);
      let t = now().getTime() - 10 * 60000;
      const starts: number[] = [];
      const conv = mine.map((m, k) => {
        const wait = k === 1 ? 14000 : 3000;
        starts.push(t);
        const startedAt = new Date(t).toISOString();
        t += wait + (m.section?.lines ?? []).reduce((n, l) => n + lineDurationMs(l.text) + 200, 0) + (k === 0 ? 40000 : 8000);
        return { job: m.job, thread, at: startedAt, from: m.from, text: m.question ?? '', result: m.pending ? ('running' as const) : ('ok' as const), artifacts: [], section: m.section, timing: { startedAt, doneMs: wait }, ...(m.action ? { action: m.action } : {}), ...lectureOfMock(m) };
      });
      const plays = (mockPlays[name] ?? []).filter((x) => x.thread === thread).map((x) => x.rec);
      const reel = buildReel({ messages: conv, events: {}, now: now().getTime(), plays });
      // mock 的孩子接口只认 today 是今天(写日期的走「以前的」那份)
      const kidDay = await route('GET', `/api/kid/conversations/${name}/${tail === localDate(now()) ? 'today' : tail}`);
      const kid = kidDay.status === 200 ? (kidDay.json as { messages: { thread: string }[] }).messages.filter((m) => m.thread === thread) : [];
      const tt = MOCK_TUTORS.find((x) => x.name === name);
      const face = { name, display: tt?.display ?? name, avatar: tt?.avatar ?? null, subject: tt?.subject ?? null, color: colors[name] ?? NEUTRAL_COLOR, mark: boardMarkOf(tt?.subject) };
      return reel ? { status: 200, json: { tutor: name, date: day.date, thread, reel, messages: mine, kid, device: null, face } } : { status: 404, json: { error: 'no_reel' } };
    }
    // 记账(家长端清单上的「记账」):这天还没记过的话题都算记了(真服务是每个话题起一轮老师;mock 立刻记上)
    const bk = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/bookkeep$/.exec(p);
    if (bk && method === 'POST') {
      const [, name] = bk;
      const list = messages.get(name);
      if (!list) return { status: 404, json: { error: 'no_such_tutor' } };
      const queued = [...new Set(list.filter((m) => m.section && !m.pending).map((m) => m.thread))].filter((th) => !booked.has(`${name}/${th}`));
      for (const th of queued) booked.add(`${name}/${th}`);
      return { status: 202, json: { tutor: name, queued, skipped: [] } };
    }
    // 删掉一个话题:列表里去掉;还在想的 409(mock 没有 vault,撤销记 0)
    const del = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/([^/]+)$/.exec(p);
    if (del && method === 'DELETE') {
      const [, name, , thread] = del;
      const store = messages;
      const list = store.get(name);
      if (!list || !list.some((m) => m.thread === thread)) return { status: 404, json: { error: 'no_such_thread' } };
      if (list.some((m) => m.thread === thread && m.pending)) return { status: 409, json: { error: 'busy' } };
      store.set(name, list.filter((m) => m.thread !== thread));
      ratings.delete(`${name}/${thread}`);
      return { status: 200, json: { tutor: name, thread, undo: { memory: 0, diary: 0, misses: [] } } };
    }
    const rate = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/([^/]+)\/rating$/.exec(p);
    if (rate && method === 'PUT') {
      const [, name, , thread] = rate;
      if (!MOCK_TUTORS.some((x) => x.name === name)) return { status: 404, json: { error: 'no_such_tutor' } };
      const rating = isObj(body) ? body.rating : undefined;
      if (!(rating === null || (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5))) return { status: 400, json: { error: 'bad_request' } };
      if (rating === null) ratings.delete(`${name}/${thread}`); else ratings.set(`${name}/${thread}`, rating);
      return { status: 200, json: { tutor: name, thread, rating } };
    }
    const pk = p;
    const kid = /^\/api\/kid\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|messages|preview|photos|play|\d{4}-\d{2}-\d{2})$/.exec(pk);
    if (kid) {
      const [, name, tail] = kid;
      const t = MOCK_TUTORS.find((x) => x.name === name);
      if (!t) return { status: 404, json: { error: 'no_such_tutor' } };
      const list = messages.get(name) ?? [];
      const date = localDate(now());
      // 录像的实录:收下就丢(mock 的录像按固定节奏排,不用它);不收的话页面每 10 秒撞一个 404
      // 实录:不打盘,攒在内存里给录像用(按 sentAt 校钟、形状不对的丢掉,同真服务)
      if (tail === 'play' && method === 'POST') {
        if (!isObj(body) || typeof body.thread !== 'string' || !Array.isArray(body.records)) return { status: 200, json: { kept: 0 } };
        const skew = typeof body.sentAt === 'number' ? now().getTime() - body.sentAt : 0;
        const kept = (body.records as unknown[]).filter((x): x is PlayRecord => playRecordOk(x)).map((x) => ({ ...x, at: Math.round(x.at + skew) }));
        (mockPlays[name] ??= []).push(...kept.map((rec) => ({ thread: body.thread as string, rec })));
        return { status: 200, json: { kept: kept.length } };
      }
      // 作业照片:不落盘,回一个像样的假路径(缩略图由 /api/kid/image 的占位 svg 顶)
      if (tail === 'photos' && method === 'POST') {
        if (!isObj(body) || typeof body.image !== 'string' || !body.image.startsWith('data:image/')) return { status: 400, json: { error: 'bad_request' } };
        const d = now();
        const up = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(body.image);
        const path = `captures/${date}/${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}-${list.length + 1 + uploads.size}.${up && up[1] === 'image/png' ? 'png' : 'jpg'}`;
        if (up) uploads.set(path, { type: up[1], data: Buffer.from(up[2], 'base64') });
        return { status: 201, json: { path } };
      }
      if (tail === 'today' && method === 'GET') {
        const shown = (messages.get(name) ?? []);
        const pending = shown.find((m) => m.pending);
        const out: KidDay = { tutor: name, date, messages: await Promise.all(shown.map(kidMessage)), pending: pending ? pending.job : null, thread: shown.length ? shown[shown.length - 1].thread : null };
        return { status: 200, json: out };
      }
      // 话题的预览图:同真服务,存在内存里
      if (tail === 'preview' && method === 'PUT') {
        const m = isObj(body) && typeof body.image === 'string' ? /^data:image\/jpeg;base64,(.+)$/.exec(body.image) : null;
        if (!m || !isObj(body) || typeof body.thread !== 'string' || !list.some((x) => x.thread === body.thread)) return { status: 400, json: { error: 'bad_request' } };
        previews.set(`${name}|${body.thread}`, { data: Buffer.from(m[1], 'base64'), at: Date.now() });
        return { status: 200, json: { ok: true } };
      }
      if (tail === 'preview' && method === 'GET') {
        const pv = previews.get(`${name}|${url.searchParams.get('thread') ?? ''}`);
        return pv ? { status: 200, body: pv.data, contentType: 'image/jpeg' } : { status: 404, json: { error: 'not_found' } };
      }
      if (/^\d{4}-/.test(tail) && method === 'GET') {
        if (tail > date) return { status: 400, json: { error: 'bad_request' } };
        const old = tail === yesterday() ? (past.get(name) ?? []) : [];
        const out: KidDay = { tutor: name, date: tail, messages: await Promise.all(old.map(kidMessage)), pending: null, thread: old.length ? old[old.length - 1].thread : null };
        return { status: 200, json: out };
      }
      if (tail === 'messages' && method === 'POST' && internal) {
        if (!isObj(body) || typeof body.text !== 'string') return { status: 400, json: { error: 'bad_request' } };
        const action = body.action === 'submit' ? ('submit' as const) : undefined;
        const photos = Array.isArray(body.photos) ? (body.photos as unknown[]).filter((x): x is string => typeof x === 'string') : [];
        const button = body.via === undefined ? undefined : mockButton(name, body.via);
        if (button === null) return { status: 400, json: { error: 'bad_via' } };
        let said = body.text;
        // 新话题只从按钮开始(同真服务);mock 今天还没有话题时下面照收(探针直接发一句就能看老师的脚本)
        let newThread = false;
        let wantThread = body.thread;
        // 小课堂:看完才能开口,字是孩子说的,新话题;画的那几处现算成一段话(同 runner)。问过以后再看一遍又画了:同一话题的下一条带上(again)
        // 一处几笔(strokes);以前一笔一处(path),照读
        const marksIn = isObj(body.lecture) && Array.isArray(body.lecture.marks) ? (body.lecture.marks as { atMs: number; strokes?: [number, number][][]; path?: [number, number][]; image?: string; t?: number }[]).map(({ path, strokes, ...m }) => ({ ...m, strokes: strokes ?? (path ? [path] : []) })) : [];
        const logIn = isObj(body.lecture) && Array.isArray(body.lecture.log) ? (body.lecture.log as { t: number; pos: number; play: boolean }[]) : [];
        const lec = isObj(body.lecture) && typeof body.lecture.bundle === 'string' ? { bundle: body.lecture.bundle, finished: body.lecture.finished === true, again: false, watchedMs: Number(body.lecture.watchedMs) || 0, pauses: Number(body.lecture.pauses) || 0 } : null;
        if (lec && (typeof button !== 'object' || button === null || button.kind !== 'lecture')) {
          const from = list.find((x) => x.thread === body.thread && x.lecture && !x.lecture.again);
          if (!from || from.lecture?.bundle !== lec.bundle || (!marksIn.length && !logIn.length)) return { status: 400, json: { error: 'bad_request' } };
          lec.again = true;
        }
        if (typeof button === 'object' && button !== null && button.kind === 'lecture') {
          if (!lec || lec.bundle !== button.bundle || !lec.finished) return { status: 400, json: { error: 'bad_request' } };
          newThread = true; wantThread = undefined;
        } else if (button) {
          said = button.label;
          newThread = true; wantThread = undefined;
        }
        if (!said.trim() && !action && !photos.length) return { status: 400, json: { error: 'bad_request' } };
        if (list.some((m) => m.pending)) return { status: 409, json: { error: 'busy' } };
        const text = said.trim() || (action === 'submit' ? '(给老师看,没说话)' : photos.length === 1 ? '(拍了一张)' : photos.length ? `(拍了 ${photos.length} 张)` : '');
        const job = nextJob();
        // 话题:newThread → 自己的 job;指定的要在今天的列表里;缺省接当前(末条)的
        let thread = job;
        if (!newThread && typeof wantThread === 'string' && doors.get(wantThread)?.tutor === name) thread = wantThread;
        else if (!newThread && list.length) {
          if (wantThread !== undefined) {
            if (typeof wantThread !== 'string' || !list.some((x) => x.thread === wantThread)) return { status: 400, json: { error: 'bad_request' } };
            thread = wantThread;
          } else thread = list[list.length - 1].thread;
        }
        const lt = lec ? mockLecture(lec.bundle) : null;
        const marks = lt ? storedMarks(lt, marksIn, photos.length) : [];
        const m: MockMessage = { job, thread, at: now().toISOString(), question: text, reply: null, pending: true, artifacts: [], section: null, ...(body.opening === true ? { fromHome: true as const } : {}), ...(body.live === true ? { live: true as const } : {}), ...(action ? { action } : {}), ...(photos.length ? { photos } : {}), ...(lec ? { lecture: { bundle: lec.bundle, title: lt?.title ?? lec.bundle, ...(lec.again ? { again: true as const } : {}), ...(lt?.video ? { video: true as const } : {}), ...(marks.length ? { marks } : {}) }, lectureWatch: { watchedMs: lec.watchedMs, finished: lec.finished, pauses: lec.pauses }, ...(logIn.length ? { lectureLog: logIn } : {}) } : {}) };
        if (!list.some((x) => x.thread === thread)) m.base = doors.get(thread)?.base;
        list.push(m);
        const done = think(t, m, cursor).then(() => { inflight.delete(m.job); });
        inflight.set(m.job, done);
        return { status: 202, json: { tutor: name, date, job: m.job, thread } };
      }
      return { status: 405, json: { error: 'method_not_allowed' } };
    }
    const hz = /^\/api\/kid\/tianzige\/([^/]+)$/.exec(p);
    if (hz) {
      // 田字格:数据包就在 node_modules 里,mock 也给真笔顺
      const d = await tianzigeData(decodeURIComponent(hz[1]));
      return d ? { status: 200, json: d } : { status: 404, json: { error: 'not_found' } };
    }
    const lt = /^\/api\/kid\/letters\/([^/]+)$/.exec(p);
    if (lt) {
      // 英文单词:字形包就在 node_modules 里,mock 也给真笔顺
      const d = lettersData(decodeURIComponent(lt[1]));
      return d ? { status: 200, json: d } : { status: 404, json: { error: 'not_found' } };
    }
    // 课本页(vault 里教材旁边的图):语文老师有一册一页,就是假课本页;选了拷成一张「照片」,照假课本页认字
    if (p === '/api/kid/textbook-pages' && method === 'GET') return { status: 200, json: { books: url.searchParams.get('tutor') === 'chinese-tutor' ? [{ book: '语文二年级上册', pages: [{ file: '005.png', n: 5 }] }] : [] } };
    if (p === '/api/kid/textbook-page' && method === 'GET') return url.searchParams.get('f') === '005.png' ? { status: 200, contentType: 'image/svg+xml', html: MOCK_PAGE_SVG } : { status: 404, json: { error: 'not_found' } };
    if (p === '/api/kid/textbook-page' && method === 'POST') {
      if (!isObj(body) || body.file !== '005.png') return { status: 404, json: { error: 'not_found' } };
      const path = `captures/${localDate(now())}/tb-${uploads.size + 1}.jpg`;
      uploads.set(path, { type: 'image/svg+xml', data: Buffer.from(MOCK_PAGE_SVG) });
      return { status: 200, json: { path } };
    }
    if (p === '/api/kid/image') {
      // 图片卡:任何路径都给一张占位 svg(写着路径),前端能看到版式
      const rel = url.searchParams.get('p') ?? '';
      const up = uploads.get(rel);
      if (up) return { status: 200, contentType: up.type, body: up.data };
      const esc = rel.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
      return { status: 200, contentType: 'image/svg+xml', html: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7d9a8"/><stop offset="1" stop-color="#8fbf9f"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><circle cx="260" cy="250" r="90" fill="#e8743b"/><circle cx="420" cy="230" r="80" fill="#f4c542"/><circle cx="560" cy="270" r="85" fill="#e0508a"/><text x="400" y="460" font-size="22" text-anchor="middle" fill="#2b2b2b" font-family="sans-serif">${esc}</text></svg>` };
    }
    if (p.startsWith('/stage/') && method === 'GET') {
      if (p === '/stage/') { const html = await stageIndex(); return html === null ? { status: 404, json: { error: 'not_found' } } : { status: 200, html }; }
      const f = await stageAsset(p);
      return f ? { status: 200, file: f.file, contentType: f.contentType } : { status: 404, json: { error: 'not_found' } };
    }
    // 视频小课堂:同真服务(app.ts)
    const lv = /^\/api\/kid\/lectures\/([a-z0-9][a-z0-9-]*)\/(lecture\.json|video\.mp4)$/.exec(p);
    if (lv && method === 'GET') {
      const l = lectures.get(lv[1]);
      if (!l?.video) return { status: 404, json: { error: 'not_found' } };
      if (lv[2] === 'video.mp4') return { status: 200, file: join(MOCK_LECTURES_DIR, lv[1], 'video.mp4'), contentType: 'video/mp4' };
      return { status: 200, json: { title: l.title, total: l.clock.total, segments: l.clock.segments.map((x) => ({ start: x.start, len: x.len, line: x.line })) } };
    }
    const frame = /^\/api\/bundles\/([a-z0-9][a-z0-9-]*)\/frame\.svg$/.exec(p);
    if (frame && method === 'GET') {
      const svg = await lectureFrameSvg({ dirs: { bundles: MOCK_BUNDLES_DIR } }, frame[1], parseSvgMs(url.searchParams.get('svg')), parseRing(url.searchParams.get('ring')), { bake: ensureBaked });
      return svg === null ? { status: 404, json: { error: 'not_found' } } : { status: 200, body: Buffer.from(svg), contentType: 'image/svg+xml; charset=utf-8' };
    }
    if (p.startsWith('/api/bundles/') && method === 'GET') {
      const f = await bundleAsset(MOCK_BUNDLES_DIR, p);
      return f ? { status: 200, file: f.file, contentType: f.contentType } : { status: 404, json: { error: 'not_found' } };
    }
    // 配音:mock 不配音,一律回 0.8 秒的静音
    if (p.startsWith('/api/audio/') && method === 'GET') return { status: 200, contentType: 'audio/wav', body: wavOfPcm(Buffer.alloc(24000 * 2 * 0.8), 24000) };
    // 字幕重放:真服务端给 src/runtime/live/call.ts 落的那份嘴的声音;mock 没有嘴,每句按字数估多长、放一段静音
    const mouth = /^\/api\/kid\/conversations\/([a-z0-9][a-z0-9-]*)\/mouth\/(\d{4}-\d{2}-\d{2})\/(\d{4}-\d+)$/.exec(p);
    if (mouth && method === 'GET') {
      const day = (await route('GET', `/api/kid/conversations/${mouth[1]}/today`)).json as KidDay | undefined;
      const m = day?.messages.find((x) => x.job === mouth[3]);
      const said = m && m.live && m.section ? m.section.lines : [];
      if (!said.length) return { status: 404, json: { error: 'not_found' } };
      let at = 0;
      const lines = said.map((l, line) => { const r = { line, ms: at }; at += lineDurationMs(plainLine(l.text)); return r; });
      return { status: 200, json: { audio: `/api/mock/silence.wav?ms=${at}`, ms: at, lines } };
    }
    if (p === '/api/mock/silence.wav' && method === 'GET') {
      const ms = Math.min(120_000, Math.max(0, Number(url.searchParams.get('ms')) || 0));
      return { status: 200, contentType: 'audio/wav', body: wavOfPcm(Buffer.alloc(Math.round(ms * 24) * 2), 24000) };
    }
    if (p.startsWith('/api/')) return { status: 404, json: { error: 'not_found', path: p } };
    return { status: 404, json: { error: 'not_found', path: p } };
  };
  const settle = async (): Promise<void> => { await Promise.all([...inflight.values()]); };
  const handler = (req: IncomingMessage, res: ServerResponse): void => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      let body: unknown;
      try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined; } catch { body = undefined; }
      const r = await route(req.method ?? 'GET', req.url ?? '/', body);
      if (r.file !== undefined) await sendFile(req, res, { status: r.status, file: r.file, contentType: r.contentType, cacheControl: 'private, max-age=3600' });
      else if (r.body !== undefined) { res.writeHead(r.status, { 'content-type': r.contentType ?? 'application/octet-stream', 'cache-control': r.cacheControl ?? 'private, max-age=3600' }); res.end(Buffer.from(r.body)); }
      else if (r.html !== undefined) { res.writeHead(r.status, { 'content-type': r.contentType ?? 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(r.html); }
      else { res.writeHead(r.status, { 'content-type': r.contentType ?? 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(r.json ?? null)); }
    })().catch((err) => { res.writeHead(500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'internal', message: String(err) })); });
  };
  const settleJob = async (job: string): Promise<void> => { await inflight.get(job); };
  const route = (method: string, path: string, body?: unknown): Promise<MockRouteResult> => routeIn(method, path, body);
  const kidSend = (tutor: string, body: unknown): Promise<MockRouteResult> => routeIn('POST', `/api/kid/conversations/${tutor}/messages`, isObj(body) ? { ...body, live: true } : body, true);
  const mock: Mock = { route, kidSend, settle, settleJob, handler, listen: null };
  return mock;
}

export interface ServeMockOptions extends MockOptions {
  port?: number;
  host?: string;
  /** 强制 HTTP(缺省:机器级证书在就走 HTTPS,iPad 上按住说话要它) */
  http?: boolean;
}

export interface ServeMockResult {
  server: Server;
  mock: Mock;
  port: number;
  https: boolean;
  urls: string[];
  /** 扫码页:在这台电脑上打开的那条 */
  qrPage: string;
}

export async function serveMock(opts: ServeMockOptions = {}): Promise<ServeMockResult> {
  const mock = createMock(opts);
  let tls: { cert: Buffer; key: Buffer } | null = null;
  if (!opts.http) {
    try {
      tls = { cert: readFileSync(join(USER_CERT_DIR, 'cert.pem')), key: readFileSync(join(USER_CERT_DIR, 'key.pem')) };
    } catch {
      tls = null;
    }
  }
  const server = tls ? createHttps(tls, mock.handler) : createHttp(mock.handler);
  { const up = mockLiveUpgrade(mock); server.on('upgrade', (req, socket, head) => { if (!up(req, socket, head)) socket.destroy(); }); }
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? 8790, opts.host ?? '0.0.0.0', () => resolve());
  });
  const port = (server.address() as { port: number }).port;
  const scheme = tls ? 'https' : 'http';
  const urls = [localName(), ...lanAddresses()].map((h) => siteUrl(scheme, h, port));
  mock.listen = () => listenInfo(Boolean(tls), port);
  return { server, mock, port, https: Boolean(tls), urls, qrPage: siteUrl(scheme, 'localhost', port, '/parent/qr') };
}
