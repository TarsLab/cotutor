/**
 * 对话索引:一老师一天一份。每条消息 = 脑的一轮 = 一份转录(.log);
 * 索引里的 kidText / artifacts 是孩子视图的物化结果,孩子端不解析日志。跨天自动新开。
 */
import { z } from 'zod';
import { MESSAGE_FROM } from './context-pack.ts';
import { BoardSectionSchema, DeviceSchema } from './board.ts';
import { BookkeepingSchema } from './sections.ts';
import { MessageViaSchema } from './home.ts';
import { ActivityRunSchema } from './activity.ts';
import { MemoryLineSchema, MemoryProposalSchema, PendingCommitSchema } from './memory.ts';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 一轮里孩子选的照片与小课堂新画的截图合计上限。 */
export const KID_IMAGE_LIMIT = 9;
/** 孩子点的按钮。submit 交画，recall 口头回顾学过的课文，answers 请老师直接给这批作业照片的答案。 */
export const KidActionSchema = z.enum(['submit', 'recall', 'answers']);
/** 孩子端设备的编号:服务端种的 cookie,随机 12 位十六进制 */
export const DEVICE_ID_RE = /^[0-9a-f]{12}$/;

export const TimingSchema = z.object({
  /** 进程起来的时刻(ISO,精确到毫秒;消息的 at 只到分钟) */
  startedAt: z.string().min(1),
  /** 首句就绪:嘴能开口的那一刻(头号埋点),第一句出来了就算(讲稿不配音) */
  firstReadyMs: z.number().int().nonnegative().optional(),
  /** 老师进程退出 */
  doneMs: z.number().int().nonnegative().optional(),
});
export type Timing = z.infer<typeof TimingSchema>;

export const SessionSchema = z.object({ id: z.string().min(1), runtime: z.string().min(1) });
export type Session = z.infer<typeof SessionSchema>;

const MessageObjectSchema = z.object({
  /** 一轮的 id(job),也是转录文件名的一段:<date>.<job>.log */
  job: z.string().min(1),
  /** 话题 id = 话题第一条消息的 job(一个话题 = 一段连续问答 = 老师的一个会话;一天可多个) */
  thread: z.string().min(1),
  /** 话题首条的录像编号。分钟内删掉又进门可能重用 job，离线录像仍只交回原话题。 */
  reelId: z.string().uuid().optional(),
  at: z.string().min(1),
  /** 谁发的:孩子(孩子端、工作台、cotutor send 都算)或应用派的任务 */
  from: z.enum(MESSAGE_FROM),
  /** 消息原文(不含上下文包) */
  text: z.string(),
  /** 按钮文案不算孩子的原话。 */
  action: KidActionSchema.optional(),
  /**
   * 进门:孩子点了首页的砖、页铺好了,还没开口。不是一轮:没有转录、没有讲稿,text 是按钮上的字。
   * 记在话题第一条(via、activity、base、listen 都在它上面);孩子说了话、拍照交上来、按「给老师看」才起第一轮。
   * 话题里只有它 = 没开口就走了:不存(Runner.leave 删,下次进门扫掉),在哪儿都当没有(spokeIn)
   */
  enter: z.literal(true).optional(),
  /** 回到这个话题时，距最后一次动静几分钟。与进门一样没有转录。 */
  backMinutes: z.number().int().nonnegative().optional(),
  /** 这条消息带的作业照片(R5):相对 workspace 根的路径(captures/<日期>/<HHMM>-<n>.jpg),上下文包 photos: 段原样给老师 Read;日记永不引用它 */
  photos: z.array(z.string().min(1)).optional(),
  result: z.enum(['running', 'ok', 'error']).default('running'),
  /** 这一轮的 token:输入(含缓存读)与输出;记账、显示都按它(src/shared/tokens.ts)。运行时没报(出错没收尾)就没有 */
  /** cached = 输入里命中缓存的,context = 最后一次请求的输入(这一轮结束时上下文多大);这两样只有 API 运行时报 */
  tokens: z.object({ in: z.number().int().nonnegative(), out: z.number().int().nonnegative(), cached: z.number().int().nonnegative().optional(), context: z.number().int().nonnegative().optional() }).optional(),
  /** 孩子视图文本;null = 这次运行没有给孩子的话(出错或空) */
  kidText: z.string().nullable().optional(),
  /** 本次运行新增的产物 id */
  artifacts: z.array(z.string()).default([]),
  /** 跑这条用的运行时名(runtimes 里的键);换运行时时新开会话 */
  runtime: z.string().optional(),
  /** 不 ok 时的原因(subtype / terminal_reason),家长视图红条 */
  error: z.string().nullable().optional(),
  /** 最终文本解析出的讲稿的一节;null = 这轮没有 */
  section: BoardSectionSchema.nullable().optional(),
  /** 最终文本里第一个 H2 起给家长的尾巴(老师写的任何标题段),孩子看不到 */
  parentText: z.string().optional(),
  /** 解析讲稿时的提醒(动作写错了等),家长视图显示;孩子端不报 */
  warnings: z.array(z.string()).optional(),
  /** 这轮「## 记忆」段真落进 vault 记忆文件的改动:新增的行(带日期)、「改:旧 → 新」、「删:旧」;进孩子的记忆的前面加「孩子的记忆:」;家长视图显示 */
  remembered: z.array(z.string()).optional(),
  /** 同一批改动的整行原文(删话题时按它撤销):before = 改之前那行(新增的为 null),after = 改之后那行(删掉的为 null) */
  memoryLines: z.array(MemoryLineSchema).optional(),
  /** 同上,写进孩子的记忆(`agent: all`)的那几行 */
  childLines: z.array(MemoryLineSchema).optional(),
  /** 记账那轮追加进日记的那一段原文(删话题时从日记里摘掉) */
  diaryBlock: z.string().optional(),
  /** 这轮「## 记忆」段的每一条建议与证据对没对上(2026-10-30,schema/memory.ts);家长视图看哪些没证据、哪些对不上没记 */
  memoryProposals: z.array(MemoryProposalSchema).optional(),
  /** 写 vault 之前记的一笔,写完就没了;还在 = 写到一半断了,下次记账、删话题之前对照文件补记或丢掉(schema/memory.ts) */
  pending: PendingCommitSchema.optional(),
  /** 这轮上下文包里家长笔记的版本:role(profile / entry)→ `路径@hash`;同一话题下一轮对得上就只写「未变」 */
  notes: z.record(z.string(), z.string()).optional(),
  /** 这轮的用时(埋点):都是从 startedAt 起的毫秒数;家长视图每轮一行 */
  timing: TimingSchema.optional(),
  /** 发这条时孩子端是什么端(缺省当平板横屏) */
  device: DeviceSchema.optional(),
  /** 哪一台设备:服务端种的 cookie 编号;工作台、cotutor send 发的没有 */
  deviceId: z.string().regex(DEVICE_ID_RE).optional(),
  /** 这轮是给某个话题记账的任务(from: system,resume 那个话题的会话);跑完老师回的「## 记账」段经应用落进日记 */
  bookkeep: z.object({ thread: z.string().min(1) }).optional(),
  /**
   * 这轮是记账后整理记忆的任务(from: system,新会话):老师回「## 记忆」段的一串增 / 改 / 删,不受每轮条数上限;孩子端看不到。
   * true = 整理老师自己那篇;{ activity } = 整理那个 activity 那篇(agent: <老师>/<activity>),上下文包带的、改删落回的都是它
   */
  tidy: z.union([z.literal(true), z.object({ activity: z.string().min(1) })]).optional(),
  /** 这一轮整段压缩过(API 运行时,上一轮结束时上下文过了 32k):之前的模型历史不再发,前情由应用照索引拼(src/runtime/context/thread-digest.ts) */
  compacted: z.literal(true).optional(),
  /** 最终文本里剥出来的「## 记账」段(物化;日记已按它写好);null = 这轮没有 */
  bookkeeping: BookkeepingSchema.nullable().optional(),
  /** 这轮模型用了哪些工具、读了什么(2026-09-15,从 .log 抽,brain/transcript.ts toolCalls):名字、最要紧的参数、成没成、结果多少字。家长端「看原文」的「读了什么」站;cotutor show 也吐 */
  tools: z.array(z.object({ name: z.string().min(1), arg: z.string(), ok: z.boolean().nullable(), chars: z.number().int().nonnegative() })).optional(),
  /** 这条是回放(cotutor replay,app/replay.ts):原轮的 job。回放落在 evals/ 里,不在 conversations/ */
  replayOf: z.string().min(1).optional(),
  /** 这条是 cotutor activity eval 跑的(落在 evals/,模拟孩子):同回放,不写记忆、不预热 */
  eval: z.literal(true).optional(),
  /** 这一轮走实时:讲稿没配音,由 realtime 模型(嘴)照念;孩子端放的是嘴的声音,以前的话题里这几句不出声 */
  live: z.literal(true).optional(),
  /**
   * 这条是孩子看完小课堂后的第一条:哪份课包、课名、看了多久、看完没、停过几次、画过的几处;家长端「记录」和录像从这里取。
   * again = 问过以后「再看一遍」又画了,这条只为带上新画的。一处画:时刻、SVG 停在哪(缩略图)、几笔(课包坐标)、给老师的那段话、截图
   */
  lecture: z
    .object({
      bundle: z.string().min(1),
      title: z.string(),
      watchedMs: z.number().nonnegative(),
      finished: z.boolean(),
      pauses: z.number().int().nonnegative(),
      again: z.literal(true).optional(),
      /** 视频小课堂(lectures/<id>/);没有 = 课包 */
      video: z.literal(true).optional(),
      /** 一处 = 停在同一刻画的几笔;截图在 captures/ 里(画面叠上那几笔;路径相对 workspace 根)。以前一笔一处(path),读成一笔的 strokes */
      marks: z.array(z.object({ atMs: z.number().nonnegative(), svgMs: z.number().nonnegative(), strokes: z.array(z.array(z.tuple([z.number(), z.number()]))), text: z.string().optional(), image: z.string().optional(), t: z.number().optional() })).optional(),
      /**
       * 看的过程(录像用第 5 步):放 / 停 / 拖到哪 / 放完,一次一条。t = 离这条消息发出去多少毫秒(≤ 0,孩子端自己的钟算,
       * 不用对钟);pos = 那时停在课里的哪一刻;play = 那之后在放。画的 t 同理(这一处第一笔画下去的那一刻)
       */
      log: z.array(z.object({ t: z.number(), pos: z.number().nonnegative(), play: z.boolean() })).optional(),
    })
    .optional(),
  /** 孩子从首页哪个按钮进来的;按钮的 text 就是按钮上的字,不是孩子说的 */
  via: MessageViaSchema.optional().catch(undefined),
  /** 这个话题是从哪个 activity 起的(只记在话题第一条):名字与点的那一刻的参数,话题后面每条都照它带 */
  activity: ActivityRunSchema.optional(),
  /**
   * 话题第一条:这一节课铺哪种页(activity 头上的 base:);这节课的样子在 <date>.<话题>.lesson.json,板的日志在 <date>.<话题>.board.jsonl。
   */
  /** 本轮使用的课件页集，换页集后另起模型会话。 */
  courseView: z.string().optional(),
  base: z.preprocess((v) => v === 'photo' ? undefined : v, z.enum(['textbook', 'lecture', 'workbook', 'courseware', 'homework']).optional()),
  /** 话题第一条记着进门时的照片册名，或课本 PDF 文件名。旧课本从保存的课页认。 */
  book: z.string().optional(),
  /** 话题第一条:这节课一直听(activity 头上 listen: open);孩子端回到这节课照它换 */
  listen: z.literal('open').optional(),
});

/** 旧开场消息里应用代发的按钮字读进来就丢，老师那轮的讲稿照读。 */
export const ConversationMessageSchema = z.preprocess(
  (row) => row && typeof row === 'object' && 'opening' in row && row.opening === true ? { ...row, text: '' } : row,
  MessageObjectSchema,
);
export type ConversationMessage = z.infer<typeof ConversationMessageSchema>;

export const ConversationIndexSchema = z.object({
  tutor: z.string().min(1),
  date: z.string().regex(DATE_RE),
  /** 当前话题(末条消息所在)的会话;首条消息跑完后写入。每个话题自己的会话在 sessions 里,这里只是最新那条 */
  session: SessionSchema.nullable().default(null),
  /** 话题 id → 那个话题的会话;今天的旧话题接着聊就 resume 它 */
  sessions: z.record(z.string(), SessionSchema).default({}),
  /** 只有能定位话题的轮次才进索引。其余字段仍按消息契约校验，损坏的索引不能被覆盖。 */
  messages: z.preprocess(
    (rows) => Array.isArray(rows) ? rows.filter((m) => !(m && typeof m.job === 'string' && m.thread === undefined)) : rows,
    z.array(ConversationMessageSchema),
  ).default([]),
  /** 话题 id → 家长打的星(1–5;《obsidian仓库设计.md》§4:打分的单位是话题;≥ vault.keepScore 记账时才沉淀摘要) */
  ratings: z.record(z.string(), z.number().int().min(1).max(5)).default({}),
  /** 话题 id → 记账那轮的 job(记过的不再记;日记里已有这个话题的一段) */
  booked: z.record(z.string(), z.string().min(1)).default({}),
});
export type ConversationIndex = z.infer<typeof ConversationIndexSchema>;

/** 这个话题孩子开过口没有:除了进门那条还有别的消息。没开口的话题不存、不列、不记账 */
export function spokeIn(messages: readonly Pick<ConversationMessage, 'job' | 'from' | 'thread' | 'enter'>[], thread: string): boolean {
  const ths = threads(messages);
  return messages.some((m, i) => ths[i] === thread && !m.enter);
}

/** 与消息顺序对应的话题编号。 */
export function threads(messages: readonly Pick<ConversationMessage, 'thread'>[]): string[] {
  return messages.map((m) => m.thread);
}
