/**
 * 上下文包:应用在每条消息前拼的固定 YAML 块,后面接家长笔记的原文段。老师不用自己找上下文。
 * 孩子由 workspace 决定,不进包。
 */
import { z } from 'zod';
import { ActivityValueSchema } from './activity.ts';

/** 消息是谁发的:孩子(孩子端、工作台、cotutor send),或应用派的任务(记账、整理记忆、画图作业)。上下文包里不写,老师面前只有孩子;系统任务的消息正文自己说明是什么活 */
export const MESSAGE_FROM = ['kid', 'system'] as const;
export type MessageFrom = (typeof MESSAGE_FROM)[number];

export const ContextPackSchema = z.object({
  /** 本地时间,分钟精度,如 2026-09-08T16:20 */
  at: z.string().min(1),
  backMinutes: z.number().int().nonnegative().optional(),
  /** 课程表命中的时段,如「数学 16:00-17:00」 */
  slot: z.string().optional(),
  /** 老师守则(机器技能 cotutor-tutor 的 SKILL.md,老师才带):相对 workspace 根的路径 + 状态(未变 / 缺);原文在 notes */
  rules: z.string().optional(),
  /** 当前学期(档案的 school_start 按日期算,或档案 semester 覆盖),如「二年级上」;算不出不写 */
  semester: z.string().optional(),
  /** 本话题绑定的课本和它与孩子当前学期的关系，记账轮也带。 */
  textbook: z.string().optional(),
  /** 孩子标记的学校页码，供课本和启用 schoolProgress 的照片册读取。 */
  schoolProgress: z.string().optional(),
  /** 同一册最近翻到哪。和学校书签独立，不说明已经学会。 */
  readingPosition: z.string().optional(),
  /** 数学检查作业可借用的课本讲法，逐条带出处。 */
  bookMethods: z.array(z.string()).max(2).optional(),
  /** 档案(vault 里 `cotutor: profile` 的那篇):相对 vault 根的路径 + 状态(未变 / 截断 / 缺);原文在 notes */
  profile: z.string().optional(),
  /** 这位老师的入口文件(`cotutor: subject`,subject 与学期对上的那篇):路径 + 状态;原文在 notes(《obsidian仓库设计.md》2026-09-17) */
  entry: z.string().optional(),
  /** 这位 agent 的记忆文件(`cotutor: memory`、`agent: <名>`):路径 + 状态,或「还没有」;原文在 notes */
  memory: z.string().optional(),
  /** 孩子的记忆(`cotutor: memory`、`agent: all`,所有老师共用):路径 + 状态,或「还没有」;原文在 notes。老师才带 */
  child: z.string().optional(),
  /** activity 话题另带这位老师自己那篇记忆(`agent: <老师>`;以前不走 activity 的话题记在这里):路径 + 状态;原文在 notes。只读,新记的进 memory 那篇 */
  teacherMemory: z.string().optional(),
  /** 应用替老师查好的(memory/retrieval.ts):孩子问到的字在这学期生字表的哪一课、会认还是会写;以前讲过那一课的骨架。孩子的话不带工具,这几行代替老师自己 Grep */
  lookup: z.array(z.string()).optional(),
  /** 家长写的那一课的口径(教材那一节的 `### 口径`)在哪:路径 + 课题 + 状态;原文在 notes(<vault-note role="lesson">)。孩子提到那一课、或问到那一课要会写的字时才有 */
  lesson: z.string().optional(),
  /** 参考资料的绝对路径:这科这学期的教材 + 档案与入口文件里的 [[链接]];只给路径,老师要用自己 Read(这轮带工具才给) */
  refs: z.array(z.string()).optional(),
  /** 整篇带进来的原文(话题第一条、或话题里改过了才带):老师守则(rules)与家长笔记;接在 YAML 块后面,不进 YAML */
  notes: z.array(z.object({ role: z.enum(['rules', 'activityGuide', 'profile', 'child', 'entry', 'teacherMemory', 'memory', 'lesson']), path: z.string().min(1), text: z.string(), cut: z.literal(true).optional() })).optional(),
  /** 这个话题的 activity 文件(「老师怎么带」那节,按参数裁过,后面接这个 activity 多带的卡的写法):相对 workspace 根的路径 + 状态(未变 / 缺);原文在 notes(<cotutor-activity>) */
  activityGuide: z.string().optional(),
  /** 本周计划里与本老师相关的行(已按 planLines 截) */
  plan: z.array(z.string()).default([]),
  /** 最近 N 条本学科观察(从日记的「- 观察:」行抽,最近 14 天,已按 recent 截) */
  recent: z.array(z.object({ date: z.string(), claim: z.string() })).default([]),
  /**
   * 这一轮走实时:嘴(realtime 模型)已经替老师接住了孩子,讲稿交给嘴照念、不配音。caught = 嘴接住时说的那句;cut = 上一轮的讲稿念到第几句被孩子打断(1 起;0 = 一句都没念到就被打断了;没打断不写)。
   * echo = 你请孩子说的那几拍(讲稿的 [[请 说 …]]),一拍一行(应用按转写记,src/board/echo.ts);
   * mouth = 嘴先答的 activity 里,上一轮以后嘴替你接的那几句(孩子说的、嘴说的,一句一行);
   * app = 这一轮不是孩子说的:quiet = 你请他说,他没开口(连着两拍,或最后那句请他说的)。
   */
  live: z
    .object({
      caught: z.string().optional(),
      cut: z.number().int().nonnegative().optional(),
      echo: z.array(z.string()).optional(),
      mouth: z.array(z.string()).optional(),
      app: z.enum(['quiet']).optional(),
    })
    .optional(),
  /**
   * 一节课(铺着页的 activity):页此刻的样子,每一轮都带(应用写的;src/runtime/context/board-pack.ts)。
   * base 现在铺的那一页 · pages 这节课还铺过哪些页 · drawn 你在页上画着的 · ops 现在开放给孩子的 · did 孩子从上一轮到现在做的(合并过)·
   * recent 他最近点的那一项(30 秒内,孩子说「这个」时指它)· view 孩子现在看着哪里(上一轮以后窗停下的地方;附了那一块的图就注一句、图随这一轮附上)·
 * teacher 课本窗里那几块只给老师的话(练什么、卡住怎么引、答案)。
   * 页上印的字不在这里,在 pageNotes(第一次看到那一页时给一次)
   */
  slate: z
    .object({
      base: z.string().min(1),
      pages: z.string().optional(),
      drawn: z.string().optional(),
      ops: z.array(z.string()).default([]),
      did: z.array(z.string()).default([]),
      recent: z.string().optional(),
      view: z.string().optional(),
      /** 课本窗里那几块只给你的话:练什么、卡住怎么引、答案(编程助手、家长写进分块的;没写的块不说) */
      teacher: z.array(z.string()).optional(),
    })
    .optional(),
  /**
   * 页的文字层:这一轮第一次看到的那几页上印的字,一页一条(<page id name>);给过的不重给,压缩以后重给现在这一页。
   * 课本是一课分好段的正文,照片是认字认出的行(带题号),一行一句
   */
  pageNotes: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), text: z.array(z.string()) })).optional(),
  /**
   * 孩子从首页的 activity 进来的话题:哪个 activity、家长填的参数(点的那一刻,补了缺省)。
   * 话题里每条都带;放在 YAML 块最后,键序固定(name、params;参数照文件「家长填的」的顺序)
   */
  activity: z.object({ name: z.string().min(1), params: z.record(z.string(), ActivityValueSchema).default({}) }).optional(),
  /** 这条消息带的作业照片(相对 workspace 根,一行一张;老师先 Read 再答;R5) */
  photos: z.array(z.string()).optional(),
  /** photos 里同一批照片的绝对路径,顺序一一对应:Read 工具只认绝对路径,老师的 cwd 在 agents/<名>/,不给就得先 find 一轮(2026-09-18 真跑) */
  photoFiles: z.array(z.string()).optional(),
  /** 家长的 Obsidian 仓库在哪(《obsidian仓库设计.md》§7):root 绝对路径,其余角色相对 root(在 root 外面就是绝对路径) */
  vault: z
    .object({
      root: z.string().min(1),
      diary: z.string().optional(),
      plans: z.string().optional(),
      timetable: z.string().optional(),
      reference: z.string().optional(),
    })
    .optional(),
});
export const VAULT_PACK_ROLES = ['diary', 'plans', 'timetable', 'reference'] as const;
export type ContextPack = z.infer<typeof ContextPackSchema>;
