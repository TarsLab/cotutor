/**
 * 服务的路由层:route(method, path, ctx, body) → {status, json|html},测试不用起端口。
 * 三端的页面与接口都从这里走:孩子端 `/`(kidPage)与 /api/kid/*(首页:课程表 + 老师牌 + 家长发布的牌;对话:服务端过滤后的孩子视图)、
 * 家长端 /parent 与 /api/parent/*(给不懂技术的家长日常用)、工作台 /dev 与其余 /api/*(对话、看原文、cotutor.json 补丁);声音文件从 /api/audio 取。
 * GET /api/kid/homework/example?tutor&date&thread&job&slot 取本轮选定的单题演示，recorded 表示有随题录音。附 audio=1 取这段的步骤时间和点读缓存编号。
 * GET /api/kid/textbook/cover?b[&shelf=书架图版本] 默认取原封面，指定 shelf 时只取该册匹配的书架图。PUT {book,image} 只存 PDF 原封面。
 * GET /api/kid/textbook/recall?tutor&date&thread&char 查本册学过的、含这个字的课文，回 {lessons:[{entry,title}]}。
 * GET /api/kid/textbook/base?tutor[&date&thread] 取课页和目录。语文目录可带 opening（第一课首篇的目录键）和 firstUnit（按课分组的目录键），动景有无仍按 film 核对。
 * GET /api/kid/textbook/lines?b&p[&e&generation&summary=1] 返回本课文字、题区与已核对的公开题面 activities，revision 包含题面参数。
 * GET /api/kid/textbook/film?b&p&e&k[&generation] 查题名块 k 有没有成片和动画，回 {available,canvas?,filmCanvas?}。play=1 取 MP4，play=canvas 取全屏素材，play=landscape 取随书原页插图、环境声和动景编排。
 * GET /api/kid/textbook/paper?b&generation&page&id&key 按本课公开摘要取一道题的卷面或逐问参数。
 * GET /api/kid/textbook/tool?b&generation&page&id&start&slot&mode[&known] 本代小问的跟学或答卷程序。命中摘要仍须授权。
 * 开卷时同题同槽同用途同脚本可用 starts 代替 start，逗号分隔。逐问授权，一份正文，grants 按原序给各问故障票据。
 * GET /api/kid/textbook/guide?b&generation&page&id&program=1 已验签的当代程序另回 programTicket。
 * POST /api/kid/textbook/program-failure {ticket} 报告一次非法画面，重复加载确认后检查可否恢复。
 * GET /api/kid/textbook/grid-grade?tutor&date&thread&base&revision&zone[&generation][&local=1] 取原题进度。all=1 取整课进度，与 zone 互斥。
 * local=1 只在家庭服务核对。自学时 saved 列出 passed 之外已交过的格，verdict=saved 不自动重交，也不发勋章。
 * 同址 PUT {cell, help} 记录引导，POST {submissions:[{cell, strokes, help?}], paper?:{image, fields}, work?, oral?} 批改已保存的原笔。
 * 含通用作答格时 POST 外层为 {version:1,bases,grade}。board 保存时同格带 edit:{version:1,scope,revision,parent?,nonce}。
 * 同题多组共用一份交卷图。fields 按原题顺序列出全部格，submissions 按相同顺序只列待批原笔，互相依赖的行带上同行全部原笔。
 * 琴键题另需 work 算式原笔，口述题带 oral。兼容单格 {cell, strokes, help?}。仅 POST 批改结束时附 feedback {text, voice?}。
 * GET /api/kid/textbook/read?tutor&b&p&e&unit&item 英语 PDF 的 unit 选活动，加 item 单独合成一句。点图用 /api/kid/textbook/say 的 z 选图。两者都可带 generation、revision 对齐打开的课本。
 *   点读、朗读和照片朗读可带 cached=1 只查已审录音与本机的精确缓存，未命中不合成。语文三表整组的 items 给出每项的 MP3 字节范围及音频编号，item 单取同一片段。
 *   原页取音地址没有音色和录音版本，浏览器每次回来取。按编号访问的 /api/kid/reading/<id>.mp3 仍可缓存。
 * 配置热重载:每个请求先读一遍 cotutor.json,原文变了就重读(不比修改时间,Windows 上连写两次常常一样);改坏了留旧配置并把错误挂在 /api/health 上。
 */
import { lessonActivities, withBookActivities } from '../../memory/textbook-activities.ts';
import { pageGroups, pageNumber } from '../../schema/book-squares.ts';
import { enabledBookFiles } from '../textbook-shelf.ts';
import { gridFeedback, gridVoice } from './grid-voice.ts';
import { bookFilm, readFilmCanvas } from './book-film.ts';
import { proseOutline, type ProseOutline } from '../../schema/book-prose.ts';
import { bookBoard } from './book-board.ts';
import { canUsePayg, modelCapabilities, speechOptions, type ModelCapabilities } from '../machine/model-capabilities.ts';
import { firstUnitEntries } from '../../runtime/journal/first-unit.ts';
import { bookProse } from './book-prose.ts';
import { trialVoice } from './trial-voice.ts';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { appendFile, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { basename, extname, join } from 'node:path';
import { foldRuns, type TranscriptRow } from '../../brain/transcript.ts';
import { RuntimeError } from '../../brain/index.ts';
import { PHOTO_MAX_SIDE } from '../../ui/kid/photo-edit.ts';
import { currentThread, sameRuntime } from '../../runtime/journal/conversation.ts';
import { lessonTextbook, resumeAt } from '../../runtime/resume.ts';
import { learnedLessons } from '../../runtime/textbook-recall.ts';
import { localDate, weekOf } from '../../shared/time.ts';
import { cardVoice, conversationFiles, threads } from '../../schema/index.ts';
import { earlierPhotos, homeworkPast, homeworkPdf, homeworkPdfName, photoBook, resumePhotoBook } from '../../runtime/homework.ts';
import { kidConversation, parentConversation, type KidMessage, type ParentMessage } from '../../runtime/kid-view.ts';
import { coursewareRoute } from './courseware.ts';
import { privateCoursePath } from '../../memory/courseware.ts';
import { courseLesson, publicLesson } from '../../runtime/courseware.ts';
import { previewOf, writePreview } from '../../runtime/journal/preview.ts';
import { parseEvents } from '../../runtime/journal/events.ts';
import { bookLessonKey, bookPartPage, pickBookZones, pageScenes, walkZones, zonesKidPage, TextbookWordSchema, type RunEvent } from '../../schema/index.ts';
import { NEUTRAL_COLOR, SUBJECT_COLORS, TUTOR_PALETTE, tutorColors } from '../../ui/shared/tutor-color.ts';
import { boardMarkOf, type BoardMarkId } from '../../ui/kid/board-mark.ts';
import { boardRings, readBoard } from '../../runtime/journal/board-log.ts';
import { paperFile, readPlays, savePlays, withPlayThread } from './play.ts';
import { buildReel, reelHolds, reelMissRuns, type Reel, type ReelCall } from '../../ui/kid/reel.ts';
import type { CallReel } from '../../runtime/journal/recorder.ts';
import { answerGeneration, answerScopes } from '../../runtime/journal/book-answer.ts';
import { VersionedGradeSchema, SquareGradeSchema, SquareHelpRequestSchema, canonicalSubject, DATE_RE, MESSAGE_FROM, listTutors, spokeIn, subjectLang, type ConversationIndex, type ConversationMessage, type MemoryLine, type TutorExtra } from '../../schema/index.ts';
import type { Device } from '../../board/presentation.ts';
import { ConfigError, patchConfig, reloadIfChanged, workspaceReport } from '../workspace.ts';
import { UsageError } from '../../shared/errors.ts';
import { redactHome } from '../../shared/home.ts';
import type { Workspace } from '../../schema/index.ts';
import { configGapsOf, upgradeConfig } from '../cli/migrate.ts';
import { APPLE_TOUCH_ICON_PATHS, ICON_SIZES, LOGO_MARK_FILE, appIconFile, webManifest } from '../../ui/shared/icon.ts';
import { faviconResponse } from '../../ui/shared/favicon.ts';
import { cookieOf, createAccess, gatePage, isKidPath, remoteHttp, type Access, type Who } from './access.ts';
import { avatarChoices, avatarFile, currentAvatar, shownAvatar } from './avatars.ts';
import { IMAGE_EXT, IMAGE_TYPES } from './image-types.ts';
import { kidMineRoute } from './kid-mine.ts';
import { deviceCookie, newDeviceId, parseKidLog, readDevices, recordKidLog, renameDevice, validDevice } from '../../runtime/journal/kid-log.ts';
import { DEVICE_COOKIE } from '../../schema/kid-device.ts';
import { BUILD, codeChanged, headNow, shortCommit } from '../build.ts';
import { knownLatest, knownNotes } from '../machine/update.ts';
import { isNewer } from '../../shared/upgrade.ts';
import { qrPage, type ListenInfo } from '../../ui/parent/qr-page.ts';
import { kidPage } from '../../ui/kid/kid-page.ts';
import { KID_SW_JS } from '../../ui/kid/offline-sw.ts';
import { parentPage } from '../../ui/parent/parent-page.ts';
import { photoBookNames, kidHomeView } from '../../runtime/home/store.ts';
import { photoCoverFile } from '../../runtime/home/photo-cover.ts';
import { photosOf } from '../../runtime/kid-input.ts';
import { DEV_PAGE } from '../../ui/dev/dev-page.ts';
import { devOverview } from './dev-overview.ts';
import { ActivityConflict, checkDevActivity, findDevActivity, listDevActivities, readDevActivity, restoreDevActivity, saveDevActivity } from './dev-activities.ts';
import { devZoneLesson, listDevZones, readDevWorkbook, readDevZoneLesson } from './dev-zones.ts';
import { doctorWorkspace } from '../cli/doctor.ts';
import { VOICE_GALLERY_PAGE } from '../../ui/dev/voice-gallery-page.ts';
import { BusyError, Runner } from '../../runtime/runner.ts';
import { sendFile } from './send-file.ts';
import { PARENT_NOTES_PAGE } from '../../ui/parent/parent-notes-page.ts';
import { parentVaultRoute } from './parent-vault.ts';
import { PARENT_COURSEWARE_PAGE } from '../../ui/parent/parent-courseware-page.ts';
import { PARENT_BOOKS_PAGE } from '../../ui/parent/parent-books-page.ts';
import { sayBookPreview } from './book-preview.ts';
import { guideTrack } from './guide-track.ts';
import { parentBooksRoute } from './parent-books.ts';
import { parentHomeRoute } from './parent-home.ts';
import { parentMemberRoute } from './parent-member.ts';
import { PARENT_MEMBER_PAGE } from '../../ui/parent/parent-member-page.ts';
import { parentLookRoute } from './parent-look.ts';
import { bailianRoute, createBailian, type Bailian } from '../machine/bailian.ts';
import { PARENT_HOME_PAGE } from '../../ui/parent/parent-home-page.ts';
import { PARENT_SETTINGS_PAGE } from '../../ui/parent/parent-settings-page.ts';
import { dictationRoute } from '../dictation/route.ts';
import { kidWords, readWords } from '../../scenes/photo-words/store.ts';
import { imageSize } from '../../shared/jpeg.ts';
import { bookFile, bookIndex } from '../../memory/textbook-pdf.ts';
import { noteMedal } from '../../runtime/learned.ts';
import { learnedRoute } from './learned.ts';
import { tutorBooks } from '../../memory/textbook-shelf.ts';
import type { Zone } from '../../schema/zones.ts';
import { isDeepStrictEqual } from 'node:util';
import { toolStarts } from '../../schema/book-teaching-tool.ts';
import { checkGuideFiles, programHealth } from './guide-recovery.ts';
import { questionIndex, questionText } from '../../memory/textbook-questions.ts';
import { generationId, guideObjectsDir, indexGeneration, installedZonesDir } from '../../memory/textbook-disk.ts';
import { readSceneResources, sceneFilesPresent } from '../../memory/textbook-guide-resources.ts';
import { installedResourceRefs, readGuideProgram, readTeachingTool } from '../../memory/textbook-guide-programs.ts';
import { isGuideBlocked } from '../../memory/textbook-guide-safety.ts';
import { bookZones, kidBookLines } from '../../memory/textbook-zones.ts';
import { readWorkbook, workbookImageFile } from '../../memory/workbook.ts';
import { readCover, saveCover, shelfCover } from '../../memory/textbook-cover.ts';
import { homeworkDays, homeworkFile } from '../../memory/homework.ts';
import { bookLesson, bookPageOf, characterGroup, lentPages, lessonOpen, oldMathPrefix, tocEntries, type LessonBook } from '../../board/lesson-fit.ts';
import { lessonGrades, rememberSquareHelp, sameSquareGroup, squareInputs, squareRule } from '../../runtime/journal/book-grid-grade.ts';
import { answerSheet, type AnswerSheet } from '../../runtime/journal/book-hand-in.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { kidPracticeSummary, paperDetail } from '../../runtime/journal/book-kid-summary.ts';
import { gradeComment } from '../../runtime/journal/book-grade-rules.ts';
import { readBookInk, resumeAnswerInk } from '../../runtime/journal/book-ink.ts';
import { lastSpot } from '../../runtime/journal/book-last.ts';
import { lessonInit, lessonPage } from '../../board/lesson.ts';
import { readLesson } from '../../runtime/journal/lesson-store.ts';
import { bookPages, bookReadTexts, numberedPinyin, photoBookPage, photoReadTexts, readLessonText, readTimes, workbookLayer, zoneBlocks } from '../../chalk/index.ts';
import { synthesize, synthesizeTimed } from '../../media/tts.ts';
import { listReadingHint, synthesizeReading } from '../../media/tts-reading.ts';
import { approvedReading, characterAudio, tableReading } from './grade-reading.ts';
import { approvedTrack } from '../grade-audio.ts';
import type { Look } from '../../scenes/look.ts';
import { IndexError, capturePathOk, deleteThread, listDates, rateThread, readErrLog, readIndex, readTranscript, undoVaultWrite, writeCapture, type VaultWrite } from '../../runtime/journal/store.ts';
import { memoryLineText } from '../../memory/vault-notes.ts';
import { childItem } from '../../memory/proposals.ts';
import { isAbsolute, resolve, sep } from 'node:path';
import { bundleAsset, stageAsset, stageIndex, stageVersion } from './stage.ts';
import { themeFiles } from './theme.ts';
import { inspectLecture, ensureBaked, lectureFrameSvg, parseRing, parseSvgMs } from '../../runtime/lecture.ts';
import { tianzigeData } from '../../ui/kid/tianzige.ts';
import { lettersData } from '../../ui/kid/letters.ts';
import { fixtureOf, rawView } from './raw-view.ts';
import { DeviceSchema } from '../../schema/index.ts';
import { addTutorHome } from '../cli/tutors.ts';
import { activityRunFor } from '../../runtime/activities.ts';
import { shippedAgents } from '../cli/skeleton.ts';
import { workspaceGradePack } from '../cli/grades.ts';

export interface RouteResult {
  status: number;
  json?: unknown;
  html?: string;
  /** 静态文件(配音);handler 流式发 */
  file?: string;
  /** vault 附件固定 MIME，SVG 独立打开时也在禁用脚本的沙箱中。 */
  sandboxFile?: boolean;
  /** 现生成的二进制(网页图标这些) */
  body?: Uint8Array;
  contentType?: string;
  /** file / body 的缓存策略;不给 = 一天(配音、课包这些不会变);头像会被 figshot 换掉,给 no-cache。json 不给 = no-store(笔顺数据例外,给一天) */
  cacheControl?: string;
  /** 要种的 cookie(/api/auth 对了 PIN) */
  setCookie?: string;
  /** body 是要下载的文件(作业本导出的 PDF):文件名 */
  download?: string;
}

export interface AppContext {
  ws: Workspace;
  runner: Runner;
  /** 当前时间(测试可注入;孩子端「今天」与 today 别名都按它) */
  now: () => Date;
  /** 上次重载失败的原因(配置改坏了),健康接口回报 */
  configError: string | null;
  /** 在哪个地址上听着(serve 在 listen 之后填;扫码页 /qr 每次现问——局域网 IP 会在服务跑着的时候变)。没起端口(测试走 route)→ null */
  listen: (() => ListenInfo) | null;
  /** 现在开着几通电话(serve 接 ws 那边的数;没起端口 → null) */
  openCalls: (() => number) | null;
  /** 重读 cotutor.json(改了才读) */
  reload(): Promise<void>;
  /** 家长端与工作台的锁(access.ts):机器级 PIN，测试可注入。未设时笔记接口仅本机可读 */
  access: Access;
  /** 百炼(bailian.ts)由家长配置。与本机书架、笔迹和已装内容分开判断 */
  bailian: Bailian;
  /** 嘴的连接好了 / 坏了(call.ts 报上来) */
  mouthHealth(why: string | null, midCall?: boolean): Promise<void>;
}

export function createContext(ws: Workspace, opts: { now?: () => Date; env?: NodeJS.ProcessEnv; look?: Look; access?: Access; bailian?: Bailian } = {}): AppContext {
  let configText: string | null = null;
  const ctx: AppContext = {
    ws,
    runner: new Runner(() => ctx.ws, { ...opts, canUsePayg: () => canUsePayg(ctx.bailian) }),
    now: opts.now ?? (() => new Date()),
    configError: null,
    listen: null,
    openCalls: null,
    access: opts.access ?? createAccess({ now: () => ctx.now() }),
    bailian: opts.bailian ?? createBailian({ env: opts.env }),
    async mouthHealth(why, midCall) {
      if (why === null) ctx.bailian.fine('mouth');
      else await ctx.bailian.note(midCall ? 'call' : 'mouth', why);
    },
    async reload() {
      try {
        const r = await reloadIfChanged(ctx.ws, configText);
        ctx.ws = r.ws;
        configText = r.text;
        ctx.configError = null;
      } catch (err) {
        if (!(err instanceof ConfigError)) throw err;
        ctx.configError = err.message;
      }
    },
  };
  // 脑的结果:请求失败(欠费、key 失效)记下给家长看;成功了就算好了。不是请求的错(比如卡住)不算百炼的事
  ctx.runner.onEvent((e) => {
    if (e.event.lane !== 'main' || e.event.kind !== 'exit') return;
    if (e.event.ok) ctx.bailian.fine('brain');
    else if (e.event.reason?.startsWith('api:')) void ctx.bailian.note('brain', e.event.reason);
  });
  return ctx;
}


const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** 一天的家长视图:索引 + 每条消息的转录行(主线 + 子代理折叠)+ 出错时的 err.log 尾巴 */
export interface DayView {
  index: ConversationIndex;
  running: string | null;
  runs: Record<string, TranscriptRow[]>;
  errors: Record<string, string>;
}

export async function dayView(ctx: AppContext, tutor: string, date: string): Promise<DayView> {
  const index = await readIndex(ctx.ws, tutor, date);
  const runs: Record<string, TranscriptRow[]> = {};
  const errors: Record<string, string> = {};
  for (const m of index.messages) {
    const t = await readTranscript(ctx.ws, tutor, date, m.job);
    runs[m.job] = t ? foldRuns(t.items) : [];
    if (m.result === 'error') {
      const tail = (await readErrLog(ctx.ws, tutor, date, m.job)).trim().split('\n').slice(-5).join('\n');
      if (tail) errors[m.job] = tail;
    }
  }
  const active = ctx.runner.running(tutor);
  return { index, running: active && active.date === date ? active.job : null, runs, errors };
}

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** 孩子端看到的老师:enabled 且不 hidden */
export interface KidTutor {
  capabilities: ModelCapabilities;
  name: string;
  display: string;
  avatar: string | null;
  subject: string | null;
  /** 学科色(服务端定好,src/ui/shared/tutor-color.ts;页面不自己算) */
  color: string;
  /** 板的底纹上写哪个学科字(board-mark.ts):三门主科各一个,别的老师 null 不写字 */
  mark: BoardMarkId | null;
  /** 他的听写写哪种:学科是英语(含别名)= en */
  lang: 'zh' | 'en';
  /** 有「点读的声音」(cotutor.json 写的,或出厂三位的缺省;cardVoice):课本上的点读照它出不出钮 */
  hasVoice: boolean;
  /** 卡上的常驻入口:dictation 听写与拍照听写 */
  extras: TutorExtra[];
  /** 实时老师页缺省怎么说话(live.listen):hold 按住说、open 一直听;孩子切过的记在设备上,以那个为准 */
  listen: 'hold' | 'open';
  /** 孩子点老师「换个样子」能挑的样子(avatars.ts);shown 就是换上以后的 avatar,on = 现在这张 */
  faces: { value: string | null; shown: string; label: string; on: boolean }[];
}

export async function kidTutors(ctx: AppContext): Promise<KidTutor[]> {
  const out: KidTutor[] = [];
  const colors = tutorColors(ctx.ws.config.tutors);
  for (const t of listTutors(ctx.ws.config, { kidOnly: true })) {
    out.push({ name: t.name, capabilities: modelCapabilities(ctx, t.name), display: t.display, avatar: shownAvatar(t), subject: t.subject ?? null, color: colors[t.name], mark: boardMarkOf(t.subject), lang: subjectLang(t.subject), hasVoice: Boolean(cardVoice(ctx.ws.config.tutors, t.name)), extras: t.extras, listen: ctx.ws.config.live.listen,
      faces: avatarChoices(ctx.ws, t.name).map(({ value, shown, label }) => ({ value, shown, label, on: shown === currentAvatar(t) })) });
  }
  return out;
}

export interface KidHome {
  title: string;
  date: string;
  tutors: KidTutor[];
  pages: Awaited<ReturnType<typeof kidHomeView>>;
  /** 「换个样子」里「自己搭一个」去哪(figshot pick 在这台电脑的哪个端口);cotutor.json 没配 figshot 就是 null */
  figshot: { port: number } | null;
  /** 哪只手写字(cotutor.json 的 kid.hand):缺省 right,课页上老师站左边;left 站右边。家长端设置页能改,孩子在首页点老师「站到那边」也能改 */
  hand: 'right' | 'left';
  /** 保留给旧页面的百炼配置标记。新页面按老师取 capabilities */
  ready: boolean;
}

export async function kidHome(ctx: AppContext, now: Date): Promise<KidHome> {
  const ws = ctx.ws;
  const date = localDate(now);
  const view = await kidHomeView(ws, now);
  const figshot = ws.config.figshot ? { port: ws.config.figshot.port } : null;
  return { title: ws.config.title, date, tutors: await kidTutors(ctx), pages: view, figshot, hand: ws.config.kid.hand ?? 'right', ready: ctx.bailian.status().ready && !ctx.bailian.blocked() };
}

export interface KidDay {
  capabilities: ModelCapabilities;
  receivedAt: number;
  serverAt: number;
  tutor: string;
  date: string;
  messages: KidMessage[];
  /** 老师正在回的那条 job */
  pending: string | null;
  /** 当前话题(末条消息所在);还没说过话 → null */
  thread: string | null;
}

export async function kidDay(ctx: AppContext, tutor: string, date: string): Promise<KidDay> {
  const receivedAt = ctx.now().getTime();
  const index = await readIndex(ctx.ws, tutor, date);
  const active = ctx.runner.running(tutor);
  const views = new Map<string, string | null>();
  for (const m of index.messages) if (m.base === 'courseware') {
    const thread = m.thread ?? m.job;
    views.set(thread, (await courseLesson(ctx.ws, tutor, date, thread))?.lesson.at ?? null);
  }
  const stamps = new Map(index.messages.map(m => [m.job, m.courseView]));
  const messages = kidConversation(index).filter(m => !views.has(m.thread) || (!!views.get(m.thread) && (m.enter || stamps.get(m.job) === views.get(m.thread))));
  // 流式:正在回的那条带上已经出来的讲稿(partial)
  const partial = active && active.date === date ? ctx.runner.partial(tutor) : null;
  if (partial) {
    const m = messages.find((x) => x.job === active!.job);
    if (m) m.section = partial;
  }
  return { receivedAt, serverAt: ctx.now().getTime(), tutor, capabilities: modelCapabilities(ctx, tutor), date, messages, pending: active && active.date === date ? active.job : null, thread: currentThread(index) };
}

/** 家长端「记录」的一天:形状同 KidDay;答案不剥,系统发的也在 */
export interface ParentDay {
  tutor: string;
  date: string;
  messages: ParentMessage[];
  pending: string | null;
  thread: string | null;
}

export async function parentDay(ctx: AppContext, tutor: string, date: string): Promise<ParentDay> {
  const index = await readIndex(ctx.ws, tutor, date);
  const active = ctx.runner.running(tutor);
  const messages = parentConversation(index);
  const partial = active && active.date === date ? ctx.runner.partial(tutor) : null;
  if (partial) {
    const m = messages.find((x) => x.job === active!.job);
    if (m) m.section = partial;
  }
  return { tutor, date, messages, pending: active && active.date === date ? active.job : null, thread: currentThread(index) };
}

/**
 * 家长端看录像:这个话题的轨道(ui/kid/reel.ts 排)+ 这个话题的家长条目(录像栏的说明用)+ 孩子端条目(孩子的屏幕照它画,
 * 和 /api/kid 一样剥了答案)+ 孩子那台设备(屏幕多大)与老师的脸(孩子屏幕左上角)。话题一轮都没有 → null;孩子没开过口的也有(只有老师一轨)
 */
export interface ParentReel {
  tutor: string;
  date: string;
  thread: string;
  reel: Reel;
  messages: ParentMessage[];
  kid: KidMessage[];
  /** 孩子发这个话题最后一句时的设备;没记 → null(页面按 iPad 横屏) */
  device: Device | null;
  /** 今天的话题:还会长(老师在写、孩子还会接着说),录像停在最后时隔几秒重拿 */
  live: boolean;
  /** 这个话题有实时的轮:孩子的屏幕是实时老师页的样子(左栏大头像 + 字幕、卡角没有钮) */
  realtime: boolean;
  face: { name: string; display: string; avatar: string | null; subject: string | null; color: string };
}
export async function parentReel(ctx: AppContext, tutor: string, date: string, thread: string): Promise<ParentReel | null> {
  const index = await readIndex(ctx.ws, tutor, date);
  const ths = threads(index.messages);
  const mine = index.messages.filter((_m, i) => ths[i] === thread);
  if (!spokeIn(index.messages, thread)) return null;
  const files = conversationFiles(ctx.ws.dirs.conversations, tutor, date);
  const events: Record<string, RunEvent[]> = {};
  for (const m of mine) {
    const text = await readFile(files.events(m.job), 'utf8').catch(() => null);
    if (text !== null) events[m.job] = parseEvents(text);
  }
  const jobs = new Set(mine.map((m) => m.job));
  const plays = await readPlays(ctx.ws, tutor, date, jobs);
  const calls = mine.some((m) => m.live) ? await liveCalls(ctx, tutor, date, jobs) : [];
  const board = await readBoard(ctx.ws, tutor, date, thread);
  const rings = boardRings(board);
  const sent = new Set(plays.flatMap(r => r.k === 'paper' && r.when === 'sent' ? [r.job] : []));
  for (const e of board) if (e.k === 'turn' && jobs.has(e.job) && !sent.has(e.job) && await paperFile(ctx.ws, tutor, date, thread, e.job, 'sent')) {
    plays.push({ k: 'paper', job: e.job, when: 'sent', at: Date.parse(e.at) });
  }
  const reel = buildReel({ messages: mine, events, now: ctx.now().getTime(), plays, calls, rings });
  if (!reel) return null;
  const day = await parentDay(ctx, tutor, date);
  const kid = await kidDay(ctx, tutor, date);
  const device = [...mine].reverse().find((m) => m.device)?.device ?? null;
  const t = ctx.ws.config.tutors[tutor];
  const face = { name: tutor, display: t?.display ?? tutor, avatar: t ? shownAvatar(t) : null, subject: t?.subject ?? null, color: tutorColors(ctx.ws.config.tutors)[tutor] ?? NEUTRAL_COLOR };
  const live = date === localDate(ctx.now()) || mine.some((m) => m.result === 'running');
  return { tutor, date, thread, reel, messages: day.messages.filter((m) => m.thread === thread), kid: kid.messages.filter((m) => m.thread === thread), device, face, live, realtime: mine.some((m) => m.live) };
}

/** 一册课本:索引和分块(src/memory/textbook-zones.ts;规则出的第一次用到时出);读不出 = null */
async function bookOpen(ws: Workspace, name: string, wanted?: number[], generation?: string): Promise<LessonBook | null> {
  const cache = join(ws.root, '.cotutor', 'textbooks');
  const index = await bookIndex(ws.paths.textbooks, cache, name, false, generation).catch(() => null);
  if (!index) return null;
  // 逐句点读只用当前单元的页。语文要跨课借识字表里的读音，仍取全册。
  const pages = index.layout === 'math' || index.layout === 'english' ? wanted : undefined;
  const zones = await bookZones(ws.paths.textbooks, cache, index, pages).catch((e: unknown) => { console.error(`课本《${name}》的分块读不出:${e instanceof Error ? e.message : String(e)}`); return null; });
  return zones ? { file: name, index, zones } : null;
}

async function bookResources(ws: Workspace, index: LessonBook['index'], pages: number[]) {
  const active = indexGeneration.get(index), source = index.sha256;
  if (!active || !source || !generationId(index)) return;
  const release = await installedResourceRefs(active, pages).catch(() => { void checkGuideFiles(ws, source); });
  if (release?.source === source && release.resources &&
      !await isGuideBlocked(installedZonesDir(ws.root, source), release.revision)) return release.resources;
}

/** 孩子端的文字层、朗读和点读取同一目录项。旧页只带课名或页码。 */
async function kidBookMaterial(ws: Workspace, q: URLSearchParams, linesOnly = false) {
  const want = bookPages(q.get('p') ?? '');
  const book = want.length ? await bookOpen(ws, q.get('b') ?? '', want, q.get('generation') ?? undefined) : null;
  if (!book) return null;
  // 已撤下的书仍可回看原页和旧笔，不能从整课接口绕过逐题取稿。语文另有独立的已审音库。
  const inactive = !ws.sandbox && (generationId(book.index) || book.index.layout === 'prose' && !linesOnly) &&
    !(await enabledBookFiles(ws)).has(book.file);
  if (inactive && !linesOnly) return null;
  const key = q.get('e');
  const at = bookLesson(book.index, key ?? q.get('l'));
  // 旧录像保留拍摄时的页数。只让文字层按原范围读取，交卷、点读仍核对完整目录项。
  const matches = at && ((at.pages.length === want.length && at.pages.every((p, i) => p.n === want[i])) ||
    (linesOnly && key && book.index.layout === 'math' && oldMathPrefix(want, at.pages.map(p => p.n))));
  if (key !== null && (!key.includes('@') || !at?.entry || !matches)) return null;
  const entry = matches ? at?.entry : undefined;
  const pages = book.index.pages.filter((p) => want.includes(p.n)).map((p) => bookPartPage(p, entry));
  const zones = pickBookZones(book.index, book.zones, want, entry).pages;
  return { index: book.index, pages: lentPages(book, pages, zones, entry), zones, source: book, entry, inactive };
}

/**
 * 课本做底:这本书的目录当一页(一节课还没开始时孩子端先铺它,窗停在上次翻到的那一课那一行),和目录上能点的那几项(tocEntries:印在哪一行、点了铺哪一页;
 * 孩子端点了就自己先翻过去、在一课里按「目录」回来,不等服务端)。读不出、没有目录 → null
 */
async function bookBase(ws: Workspace, name: string) {
  const book = await bookOpen(ws, name);
  if (!book) return null;
  const l = lessonOpen(lessonInit(), book, await lastSpot(ws, name));
  if (!l.at) return null;
  const toc = tocEntries(book);
  const unit = book.index.layout === 'prose' && firstUnitEntries(book.index.sha256 ?? '');
  const directory = toc && unit ? { ...toc, firstUnit: unit } : toc;
  // 一上目录先列入学篇，合篇则先列总题。只推荐第 1 课本身或这一课下的第一首。
  const { index } = book;
  if (toc && index.layout === 'prose' && generationId(index)) {
    const first = index.lessons.find(l => l.kind === 'lesson' && l.no === '1');
    if (first) {
      const part = index.lessons.find(l => l.part && l.parent === first.title && l.pages[0] >= first.pages[0] && l.pages[1] <= first.pages[1]);
      return { lesson:l, toc:{ ...directory, opening:bookLessonKey(part ?? first) } };
    }
  }
  return { lesson:l, toc:directory };
}

/** 这一天实时老师的通话录像(<日期>.live/<时分秒>.reel.json,src/runtime/live/call.ts 落的)里有这几轮的;声音是同名的 .wav。坏的、没声音的跳过 */
async function liveCalls(ctx: AppContext, tutor: string, date: string, jobs: Set<string>): Promise<ReelCall[]> {
  const dir = join(ctx.ws.dirs.conversations, tutor, `${date}.live`);
  const out: ReelCall[] = [];
  for (const f of (await readdir(dir).catch(() => [] as string[])).filter((x) => /^\d{6}\.reel\.json$/.test(x)).sort()) {
    const r = await readFile(join(dir, f), 'utf8').then((t) => JSON.parse(t) as Partial<CallReel>, () => null);
    const startAt = Date.parse(r?.startedAt ?? '');
    if (!r || !Array.isArray(r.msgs) || !Array.isArray(r.playing) || Number.isNaN(startAt)) continue;
    if (!r.msgs.some((x) => Array.isArray(x) && x[1] === 'o' && x[2]?.t === 'turn' && jobs.has(String(x[2].job)))) continue;
    const wav = f.replace(/\.reel\.json$/, '.wav');
    if (!existsSync(join(dir, wav))) continue;
    out.push({ audio: `${date}.live/${wav}`, startAt, msgs: r.msgs, playing: r.playing });
  }
  return out;
}


/** 家长端「记录」的清单:这一天每位老师几轮、几个话题、停在哪 */
export interface OverviewThread {
  thread: string;
  at: string;
  /** 第一句:孩子的话截 20 字;首页按钮进来的是「首页 · 按钮字」;系统起的话题标出来 */
  title: string;
  from: ConversationMessage['from'];
  via: string | null;
  /**
   * 孩子是点哪颗进来的(记录的卡照搬孩子端那颗):new 新话题(或没从首页进来)、start 开场、continue 接着、lecture 小课堂、activity、system 系统起的;
   * label = 按钮上的字(new 是「新话题」)
   */
  start: { kind: 'new' | 'start' | 'lecture' | 'activity' | 'system'; label: string };
  /** 孩子自己说的第一句(截 30 字;按钮发的那句不算):新话题气泡上的小字 */
  said: string | null;
  /** 最后一轮老师写完(配好音)的时刻(ISO);没有计时的老数据 null */
  endAt: string | null;
  /** 看过小课堂:海报用 */
  lecture?: { bundle: string; title: string; video?: true; watchedMs: number; finished: boolean; marks: number };
  /** 各轮给家长的(去掉「## 家长」)与记住了:宽屏右栏「这一天老师跟你说的」 */
  notes: string[];
  remembered: string[];
  /** 这个话题写进 vault 的每一笔:家长过目、单行撤回(job / kind / n 交给撤回接口);quote = 对上了的孩子原话 */
  writes: { job: string; kind: VaultWrite['kind']; n: number; text: string; quote?: string }[];
  sections: number;
  /** 老师还在写 / 末句问句停下等孩子 / 没停 */
  stoppedAt: 'writing' | 'ask' | null;
  rating: number | null;
  booked: boolean;
  /** 换过运行时:这个话题是在哪个运行时下聊的;老师现在用别的,接不上那时的对话,不记账 */
  oldRuntime?: string;
  /** 按住说话连着几次没发出去(最长的一串,够 REEL_MISS_STREAK 才有) */
  misses?: number;
}
export interface OverviewTutor {
  name: string;
  display: string;
  avatar: string | null;
  subject: string | null;
  color: string;
  turns: number;
  threads: OverviewThread[];
  /** 正在记账(记账或整理记忆的轮还在跑):家长端清单上的「记账」灰掉、行上写「记账中」 */
  booking: boolean;
  /** 卡上的常驻入口:家长端「记录」把听写、口语课挂在常驻它们的老师下面 */
  extras: TutorExtra[];
}

export interface Overview {
  title: string;
  date: string;
  today: string;
  tutors: OverviewTutor[];
  /** 七天日期条:date 所在的七天,每天有话题的老师(听写页面自己从模块接口补) */
  week: { date: string; tutors: string[] }[];
  /** 百炼配好了;没配清单顶上一行叫家长去「首页」配 */
  ready: boolean;
}

/**
 * 一轮写进 vault 的每一笔,给家长过目:记忆的行(memoryLines)、孩子的记忆的行(childLines)、日记那段(diaryBlock)。
 * quote = 那一行对上了的孩子原话(这一轮的 memoryProposals 里核对过的那条)
 */
function vaultWrites(m: ConversationMessage): OverviewThread['writes'] {
  const verified = (m.memoryProposals ?? []).filter((p) => p.check === 'verified' && p.quote);
  const quoteOf = (text: string, child: boolean): string | undefined => verified.find((p) => {
    const item = child ? childItem(p.item) : p.item;
    return item === text || item.replace(/\s*(?:→|->)\s*/, ' → ').endsWith(` → ${text.replace(/^改:.*? → /, '')}`);
  })?.quote;
  const lines = (kind: 'memory' | 'child', ls: readonly MemoryLine[] | undefined): OverviewThread['writes'] => (ls ?? []).map((l, n) => {
    const text = memoryLineText(l);
    const quote = quoteOf(text, kind === 'child');
    return { job: m.job, kind, n, text: kind === 'child' ? `孩子的记忆:${text}` : text, ...(quote ? { quote } : {}) };
  });
  const diary = m.diaryBlock ? [{ job: m.job, kind: 'diary' as const, n: 0, text: `日记:${m.diaryBlock.split('\n')[0].replace(/^##\s*/, '')}` }] : [];
  return [...lines('memory', m.memoryLines), ...lines('child', m.childLines), ...diary];
}

export async function overview(ctx: AppContext, date: string): Promise<Overview> {
  const tutors: OverviewTutor[] = [];
  const colors = tutorColors(ctx.ws.config.tutors);
  for (const t of listTutors(ctx.ws.config, { kidOnly: true })) {
    const index = await readIndex(ctx.ws, t.name, date);
    const ths = threads(index.messages);
    const by = new Map<string, OverviewThread>();
    const diaries: { id: string; m: (typeof index.messages)[number] }[] = [];
    for (const [i, m] of index.messages.entries()) {
      // 记账那轮不算一节,写进日记的那段挂回它记的话题
      if (m.bookkeep && m.diaryBlock) diaries.push({ id: ths[i], m });
      // 只进了门、没开口的话题不存(孩子点回首页、下次进门时删):删掉之前也当没有
      if (m.bookkeep || m.tidy || !spokeIn(index.messages, ths[i])) continue;
      const id = ths[i];
      let th = by.get(id);
      if (!th) {
        const via = m.via?.label ?? null;
        const raw = via ? `首页 · ${via}` : m.from === 'kid' ? m.text : `系统:${m.text}`;
        const b = m.via?.button;
        const kind = m.from === 'system' ? 'system' : m.lecture ? 'lecture' : m.activity ? 'activity' : typeof b === 'number' ? 'start' : 'new';
        th = { thread: id, at: m.at, title: Array.from(raw.trim()).slice(0, 20).join(''), from: m.from, via, start: { kind, label: kind === 'new' ? '新话题' : (via ?? m.lecture?.title ?? '') }, said: null, endAt: null, notes: [], remembered: [], writes: [], sections: 0, stoppedAt: null, rating: index.ratings[id] ?? null, booked: id in index.booked };
        by.set(id, th);
      }
      if (m.lecture && !th.lecture) th.lecture = { bundle: m.lecture.bundle, title: m.lecture.title, ...(m.lecture.video ? { video: true as const } : {}), watchedMs: m.lecture.watchedMs, finished: m.lecture.finished, marks: (m.lecture.marks ?? []).length };
      // 孩子自己说的第一句:首页按钮发出去的那句(正文就是按钮上的字)不算
      if (th.said === null && m.from === 'kid' && m.text.trim() && !(m.via?.label === m.text)) th.said = Array.from(m.text.trim()).slice(0, 30).join('');
      const t0 = Date.parse(m.timing?.startedAt ?? '');
      const dt = m.timing?.doneMs;
      if (Number.isFinite(t0) && dt !== undefined) th.endAt = new Date(t0 + dt).toISOString();
      const tail = (m.parentText ?? '').replace(/^##\s*家长\s*/, '').trim();
      if (tail) th.notes.push(tail);
      if (m.remembered?.length) th.remembered.push(...m.remembered);
      th.writes.push(...vaultWrites(m));
      if (m.result === 'running') th.stoppedAt = 'writing';
      else if (m.result === 'ok' && m.section && m.section.lines.length) {
        th.sections++;
        const last = m.section.lines[m.section.lines.length - 1];
        th.stoppedAt = last?.ask ? 'ask' : null;
      }
    }
    for (const d of diaries) by.get(d.id)?.writes.push(...vaultWrites(d.m));
    // 换过运行时的话题:卡上说一句,记账按钮不算它(runner.bookkeep 也会跳过)
    const runtimeName = ctx.ws.config.tutors[t.name]?.runtime ?? ctx.ws.config.runtimes.default;
    for (const th of by.values()) if (!th.booked && !sameRuntime(index, th.thread, runtimeName)) th.oldRuntime = index.sessions[th.thread].runtime;
    // 按住说话连着没发出去:实录里的 hold;孩子发成的一句(开口、打字发出去)把一串断开
    for (const th of by.values()) {
      const mine = index.messages.filter((_m, i) => ths[i] === th.thread);
      const plays = await readPlays(ctx.ws, t.name, date, new Set(mine.map((m) => m.job)));
      const holds = reelHolds(plays);
      if (!holds.length) continue;
      const sent = [...mine.filter((m) => m.from === 'kid').map((m) => (Date.parse(m.timing?.startedAt ?? '') || Date.parse(m.at))), ...plays.filter((r) => r.k === 'type' && r.e === 'send').map((r) => r.at)];
      const n = Math.max(0, ...reelMissRuns(holds, sent).map((x) => x.n));
      if (n) th.misses = n;
    }
    const booking = index.messages.some((m) => (m.bookkeep || m.tidy) && m.result === 'running');
    tutors.push({ name: t.name, display: t.display, avatar: shownAvatar(t), subject: t.subject ?? null, color: colors[t.name] ?? NEUTRAL_COLOR, turns: index.messages.filter((m) => !m.enter && m.backMinutes === undefined).length, threads: [...by.values()], booking, extras: t.extras });
  }
  const today = localDate(ctx.now());
  const names = tutors.map((t) => t.name);
  const week = await Promise.all(weekOf(date, today).map(async (d) => ({
    date: d,
    tutors: (await Promise.all(names.map(async (n) => ((await readIndex(ctx.ws, n, d)).messages.some((m) => !m.bookkeep && !m.tidy) ? n : null)))).filter((n): n is string => n !== null),
  })));
  return { title: ctx.ws.config.title, date, today, tutors, week, ready: ctx.bailian.status().ready };
}

/** 实时老师一次通话的声音(两边混好的,src/runtime/live/call.ts):<日期>.live/<时分秒>.wav;录像里实时的轮从这里放 */
const LIVE_CALL_RE = /^\d{4}-\d{2}-\d{2}\.live\/\d{6}\.wav$/;
/** 图片文件的扩展名(头像、照片、课本页) */

/** 作业照片一张最多这么大(解码后;页面先缩到长边 PHOTO_MAX_SIDE 的 jpeg,通常几百 KB) */
export const PHOTO_MAX_BYTES = 3_000_000;

/**
 * 上传作业照片(R5):body {image: "data:image/jpeg;base64,…"}(也认 png)→ 落 captures/<日期>/<HHMM>-<n>.jpg → {path, w, h}。
 * 孩子端与家长端同一条路;照片只是落盘,发消息时把 path 放进 photos[] 才到老师那里。
 * w、h 是像素宽高(src/shared/jpeg.ts 的 imageSize):一节课里孩子端照它先把照片铺上照片页(同服务端收到那一条时铺的一样)
 */
async function uploadPhoto(ws: Workspace, body: unknown, now: Date): Promise<RouteResult> {
  if (!isObj(body) || typeof body.image !== 'string') return { status: 400, json: { error: 'bad_request', message: '要 {image: data:image/jpeg;base64,…}' } };
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(body.image);
  if (!m) return { status: 400, json: { error: 'bad_request', message: '只认 data:image/jpeg 或 image/png 的 base64' } };
  const data = Buffer.from(m[2], 'base64');
  if (!data.length || data.length > PHOTO_MAX_BYTES) return { status: 413, json: { error: 'too_large', message: `一张最多 ${PHOTO_MAX_BYTES / 1_000_000} MB,页面该先缩到长边 ${PHOTO_MAX_SIDE}` } };
  const path = await writeCapture(ws, now, data, m[1] === 'png' ? 'png' : 'jpg');
  return { status: 201, json: { path, ...(imageSize(data) ?? {}) } };
}

/** 请求从哪来(createHandler 从请求头取):设备 cookie、来源地址 */
export interface RouteClient {
  /** 网络请求取自实际 TLS 套接字。直接调用 route 时按监听协议判定。 */
  secure?: boolean;
  upload?: IncomingMessage;
  device?: string | null;
  ip?: string;
}

// 课本页也能动用这台电脑的会员登录，和会员页共用 PIN、同源及 JSON 请求检查。
function isMemberRequest({ pathname, searchParams }: URL) {
  return pathname === '/api/parent/member' || pathname.startsWith('/api/parent/member/') ||
    pathname === '/api/parent/books/grade-audio' || (pathname === '/api/parent/books/fetch' && searchParams.get('source') === 'member');
}

function familyOnly(method: string, path: string): RouteResult {
  const message = '请在家庭电脑上打开家长端，或使用已信任的 HTTPS 地址。';
  if (method !== 'GET' || path.startsWith('/api/')) return { status: 403, json: { error: 'secure_required', message } };
  return { status: 403, html: `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>请在家庭电脑上打开</title>
    <main style="font:17px/1.7 system-ui;max-width:26em;margin:15vh auto;padding:20px"><h2>这里可以打开孩子首页</h2><p>${message}</p><a href="/">打开孩子首页</a></main></html>` };
}

/** who:请求是谁发的(createHandler 按来源地址与 cookie 算);直接调 route 的测试与 CLI 缺省 local = 本机免密 */
export async function route(method: string, path: string, ctx: AppContext, body?: unknown, who: Who = 'local', client: RouteClient = {}): Promise<RouteResult> {
  const url = new URL(path, 'http://x');
  const p = url.pathname;
  const secure = client.secure ?? ctx.listen?.().https ?? false;
  const plain = who !== 'local' && !secure;
  const kidPath = isKidPath(p, method, url.searchParams);
  if (plain && !kidPath) return familyOnly(method, p);
  await ctx.reload();
  const ws = ctx.ws;
  try {
    // 服务起来的时刻、版本、跑的是哪个提交;仓里的提交变了 = 代码更新了,重起才用上(build.ts)。
    // pid、mode(后台服务 service / 终端里 foreground)、vault 读不读得到(macOS 上后台服务读「文稿」、iCloud 云盘里的 vault 会被系统拦,没有弹窗):cotutor service status 看
    if (p === '/api/health') {
      // 孩子只用状态码判断家庭服务是否恢复。诊断可能有配置路径、模型故障和家庭运行信息。
      if (plain || (who === 'anon' && await ctx.access.pinSet())) return { status: 200, json: { ok: true } };
      const head = await headNow();
      const vault = await readdir(ws.paths.vault).then(() => 'ok', (err: NodeJS.ErrnoException) => (err.code === 'EPERM' || err.code === 'EACCES' ? 'denied' : 'missing'));
      return { status: 200, json: { ok: true, configError: ctx.configError, started: BUILD.started, version: BUILD.version, commit: shortCommit(BUILD.commit), dirty: BUILD.dirty, head: shortCommit(head), changed: codeChanged(BUILD.commit, head), pid: process.pid, mode: process.env.COTUTOR_SERVICE ? 'service' : 'foreground', vault, calls: ctx.openCalls?.() ?? 0, bailian: ctx.bailian.status().ready, bailianTrouble: ctx.bailian.trouble(), latest: isNewer(knownLatest(), BUILD.version) ? knownLatest() : null, latestNotes: isNewer(knownLatest(), BUILD.version) ? knownNotes() : [] } };
    }
    // 家长端与工作台的锁(access.ts):对 PIN 换 cookie;设了 PIN、没凭证的设备,孩子端以外的页面回输 PIN 的页、接口回 401。没设 PIN 时，笔记接口只给本机
    if (p === '/api/auth') {
      if (method === 'GET') return { status: 200, json: { who, pin: await ctx.access.pinSet() } };
      if (method !== 'POST') return { status: 405, json: { error: 'method_not_allowed' } };
      const r = await ctx.access.login(isObj(body) && typeof body.pin === 'string' ? body.pin : '', { secure });
      if (r.ok) return { status: 200, json: { ok: true }, setCookie: r.cookie };
      return { status: r.retryMs ? 429 : 401, json: { error: r.retryMs ? 'locked' : 'pin', ...(r.retryMs ? { retryMs: r.retryMs } : {}) } };
    }
    const vaultRequest = p === '/api/parent/vault' || p.startsWith('/api/parent/vault/');
    const privateRequest = vaultRequest || p.startsWith('/api/parent/courseware') || isMemberRequest(url);
    if (who !== 'local' && !kidPath && (who === 'anon' || privateRequest)) {
      const pin = await ctx.access.pinSet();
      if (privateRequest && !pin) return { status: 403, json: { error: 'local_only' } };
      if (pin && who === 'anon') return method === 'GET' && !p.startsWith('/api/') ? { status: 401, html: gatePage(ws.config.title) } : { status: 401, json: { error: 'auth', message: '要家长 PIN:在 /parent 或 /dev 上输一次' } };
    }
    if (/^\/api\/(kid|parent)\/courseware(?:\/|$)/.test(p)) return await coursewareRoute(method, url, ctx, body, client.upload);
    if (vaultRequest) return await parentVaultRoute(method, url, ctx, who === 'local');
    if (p === '/parent/notes' && method === 'GET') return { status: 200, html: PARENT_NOTES_PAGE };
    // 工作台概览:近七天的轮数、今天各老师、用量、要看一眼的轮次;体检 = doctor 不带 --live(不花钱)
    if (p === '/api/dev/overview' && method === 'GET') return { status: 200, json: await devOverview(ws) };
    // 孩子端的设备:对话页拿它给每轮写设备名;起名写进设备表,空着 = 去掉名字
    if (p === '/api/dev/devices' && method === 'GET') {
      const table = await readDevices(ws);
      return { status: 200, json: Object.fromEntries(Object.entries(table).map(([id, d]) => [id, { name: d.name ?? null, label: d.label }])) };
    }
    const devRename = /^\/api\/dev\/devices\/([0-9a-f]{12})$/.exec(p);
    if (devRename && method === 'PATCH') {
      if (!isObj(body) || typeof body.name !== 'string') return { status: 400, json: { error: 'bad_request' } };
      return (await renameDevice(ws, devRename[1], body.name)) ? { status: 200, json: { ok: true } } : { status: 404, json: { error: 'no_such_device' } };
    }
    if (p === '/api/dev/doctor' && method === 'POST') {
      const r = await doctorWorkspace(ws.root, { live: false });
      return { status: 200, json: { ok: r.ok, at: new Date().toISOString(), checks: r.checks.map((c) => ({ name: c.name, ok: c.ok, required: c.required, detail: redactHome(c.detail), fix: c.fix })) } };
    }
    // 工作台改 activity:只认 workspace 里列得出的名字;存要带读进来时的 hash,对不上 409
    if (p === '/api/dev/activities' && method === 'GET') return { status: 200, json: await listDevActivities(ws) };
    const da = /^\/api\/dev\/activities\/([a-z0-9][a-z0-9-]*)\/([^/]+?)(\/check|\/restore)?$/.exec(p);
    if (da) {
      const [, tutor, raw, sub] = da;
      let name: string;
      try { name = decodeURIComponent(raw); } catch { return { status: 400, json: { error: 'bad_request' } }; }
      if (!(await findDevActivity(ws, tutor, name))) return { status: 404, json: { error: 'no_such_activity', tutor, name } };
      if (!sub && method === 'GET') return { status: 200, json: await readDevActivity(ws, tutor, name) };
      if (sub === '/check' && method === 'POST') {
        if (!isObj(body) || typeof body.text !== 'string') return { status: 400, json: { error: 'bad_request', message: '要 {text, params?}' } };
        const params = isObj(body.params) ? Object.fromEntries(Object.entries(body.params).filter(([, v]) => typeof v === 'string')) as Record<string, string> : {};
        return { status: 200, json: await checkDevActivity(ws, tutor, name, body.text, params) };
      }
      if (!sub && method === 'PUT') {
        if (!isObj(body) || typeof body.text !== 'string' || typeof body.base !== 'string') return { status: 400, json: { error: 'bad_request', message: '要 {text, base}' } };
        try {
          return { status: 200, json: await saveDevActivity(ws, tutor, name, body.text, body.base) };
        } catch (err) {
          if (err instanceof ActivityConflict) return { status: 409, json: { error: 'conflict', message: '这份文件在别处改过了', hash: err.hash } };
          throw err;
        }
      }
      if (sub === '/restore' && method === 'POST') return { status: 200, json: await restoreDevActivity(ws, tutor, name) };
      return { status: 405, json: { error: 'method_not_allowed' } };
    }
    // 工作台「分块」页(src/app/http/dev-zones.ts):课本一课的分块看、查、存、还原;一课一起存,带读进来时的 version,对不上 409。练习册只看
    if (p === '/api/dev/zones' && method === 'GET') return { status: 200, json: await listDevZones(ws) };
    if (p === '/api/dev/zones/workbook' && method === 'GET') {
      const got = await readDevWorkbook(ws, url.searchParams.get('w') ?? '');
      return got ? { status: 200, json: got } : { status: 404, json: { error: 'no_such_workbook' } };
    }
    if (p === '/api/parent/books/say' && method === 'POST') return await sayBookPreview(ctx, isObj(body) ? body : null);
    if (p === '/api/dev/zones/lesson' && method === 'GET') {
      const ref = await devZoneLesson(ws, url.searchParams.get('b') ?? '', url.searchParams.get('l') ?? '');
      return ref ? { status: 200, json: await readDevZoneLesson(ws, ref) } : { status: 404, json: { error: 'no_such_lesson' } };
    }
    if (p === '/api/workspace' && method === 'GET') return { status: 200, json: workspaceReport(ws) };
    if (p === '/api/config') {
      if (method === 'GET') {
        return {
          status: 200,
          json: {
            title: ws.config.title,
            root: redactHome(ws.root),
            kid: ws.config.kid,
            server: ws.config.server,
            runtime: ws.config.runtimes.default,
            runtimes: Object.keys(ws.config.runtimes).filter((k) => k !== 'default'),
            policyDefaults: ws.config.policyDefaults,
            paths: ws.config.paths,
            resolvedPaths: Object.fromEntries(Object.entries(ws.paths).map(([k, v]) => [k, redactHome(v)])),
            /** 实时老师:总开关、嘴的模型、哪几位老师走实时用哪个音色(家长端「样子与声音」改) */
            live: ws.config.live,
            theme: ws.config.kid.theme,
            https: ws.config.server.https ?? null,
            shipped: (await shippedAgents((await workspaceGradePack(ws.root)).agentsDir)).map((s) => s.name),
            /** 老 workspace 的政策文件缺的出厂件(新老师 / 新运行时 / 模板里的新旗标);设置页据此提示一行 */
            migrate: await configGapsOf(ws.root),
            tutors: listTutors(ws.config),
            /** 学科色:每位老师现在用的(写了的、主科的、自动分的),与工作台点选的色块 */
            colors: tutorColors(ws.config.tutors),
            palette: { subject: SUBJECT_COLORS, auto: TUTOR_PALETTE },
            /** 老师条目的原始政策补丁(页面区分「继承」与「覆盖」) */
            tutorPatches: Object.fromEntries(Object.entries(ws.config.tutors).map(([k, t]) => [k, t.policy ?? {}])),
          },
        };
      }
      if (method === 'PATCH') {
        if (!isObj(body)) return { status: 400, json: { error: 'bad_request', message: '要一个 JSON 对象' } };
        // 孩子那段(kid)工作台不改:按住说话在哪边在家长端设置页(/api/parent/settings),别的直接编辑文件
        await patchConfig(ws, body);
        await ctx.reload();
        return { status: 200, json: { ok: true, tutors: listTutors(ctx.ws.config), runtime: ctx.ws.config.runtimes.default } };
      }
      return { status: 405, json: { error: 'method_not_allowed' } };
    }
    // 政策文件补缺(与 cotutor refresh --config 同一条路):只加缺的出厂件,家长写过的值不动
    if (p === '/api/config/migrate' && method === 'POST') {
      const r = await upgradeConfig(ws.root);
      await ctx.reload();
      return { status: 200, json: { ok: true, gaps: r.gaps, applied: r.applied, installed: r.installed } };
    }
    if (p === '/api/tutors' && method === 'GET') {
      return { status: 200, json: listTutors(ws.config, { kidOnly: url.searchParams.get('kid') === '1' }) };
    }
    // ---- 加老师 / 删老师:与 cotutor add 同一条路(只建老师的家、改 cotutor.json) ----
    if (p === '/api/tutors' && method === 'POST') {
      if (!isObj(body) || typeof body.name !== 'string' || typeof body.display !== 'string' || !body.display.trim()) return { status: 400, json: { error: 'bad_request', message: '要 {name, display, subject?, avatar?, hidden?, description?}' } };
      const name = body.name.trim();
      if (ws.config.tutors[name]) return { status: 409, json: { error: 'exists', message: `cotutor.json 里已经有 ${name}` } };
      const str = (k: string): string | undefined => (typeof body[k] === 'string' && (body[k] as string).trim() ? (body[k] as string).trim() : undefined);
      const r = await addTutorHome(ws.root, name);
      await patchConfig(ws, { tutors: { [name]: { display: body.display.trim(), ...(str('description') ? { description: str('description') } : {}), ...(str('subject') ? { subject: str('subject') } : {}), ...(str('avatar') ? { avatar: str('avatar') } : {}), enabled: true, ...(body.hidden === true ? { hidden: true } : {}) } } });
      await ctx.reload();
      return { status: 201, json: { ok: true, ...r, tutors: listTutors(ctx.ws.config) } };
    }
    const tf = /^\/api\/tutors\/([a-z0-9][a-z0-9-]*)$/.exec(p);
    if (tf) {
      const [, name] = tf;
      if (!ws.config.tutors[name]) return { status: 404, json: { error: 'no_such_tutor', tutor: name } };
      // 删老师:只从 cotutor.json 拿掉;老师的家(activity)、会话与记忆不动
      if (method === 'DELETE') {
        if ((await shippedAgents((await workspaceGradePack(ws.root)).agentsDir)).some((a) => a.name === name)) return { status: 400, json: { error: 'shipped', message: `${name} 是出厂老师,不删;不想用就在老师团页关掉` } };
        await patchConfig(ws, { tutors: { [name]: null } });
        await ctx.reload();
        return { status: 200, json: { ok: true, tutors: listTutors(ctx.ws.config) } };
      }
      return { status: 405, json: { error: 'method_not_allowed' } };
    }

    // ---- 孩子端:过滤在服务端做,永远不带工具 / 错误 / 评判 ----
    if (p === '/api/kid/home' && method === 'GET') {
      const home = await kidHome(ctx, ctx.now());
      if (plain) {
        home.ready = false;
        for (const tutor of home.tutors) tutor.capabilities.live = false;
      }
      return { status: 200, json: home };
    }
    const mine = await kidMineRoute(method, p, ctx, body); if (mine) return mine;
    // 孩子端的流水:一次打开、页面脚本出错;没有设备 cookie 就种一枚
    if (p === '/api/kid/log' && method === 'POST') {
      const row = parseKidLog(body);
      if (!row) return { status: 400, json: { error: 'bad_request' } };
      const known = validDevice(client.device);
      const device = known ?? newDeviceId();
      await recordKidLog(ws, row, { device, ip: client.ip, srv: { v: BUILD.version, commit: shortCommit(BUILD.commit), started: BUILD.started } }, ctx.now()).catch((err) => console.error('kid-log: 落盘失败', err));
      return { status: 200, json: { ok: true }, ...(known ? {} : { setCookie: deviceCookie(device, Boolean(ctx.listen?.().https)) }) };
    }
    // 只接受当前课页和这版分块。local=1 限制为本地核对，即使家长中途开通识图也不发送卷面。
    if (p === '/api/kid/textbook/grid-grade' && (method === 'GET' || method === 'POST' || method === 'PUT')) {
      const q = url.searchParams, tutor = q.get('tutor') ?? '', date = q.get('date') ?? '', thread = q.get('thread') ?? '';
      const teacher = ws.config.tutors[tutor];
      const invalid = { status: 400, json: { error: 'bad_request' } };
      const changed = { status: 409, json: { error: 'page_changed' } };
      const zone = q.get('zone') ?? '';
      const all = q.has('all');
      if (all ? method !== 'GET' || q.get('all') !== '1' || q.getAll('all').length !== 1 || q.has('zone')
        : !zone || q.getAll('zone').length > 1) return invalid;
      if (!teacher?.enabled || canonicalSubject(teacher.subject) !== '数学' || !DATE_RE.test(date) || !/^\d{4}-\d+$/.test(thread)) return invalid;
      const page = lessonPage(await readLesson(ws, tutor, date, thread));
      if (page?.kind !== 'book' || page.layout !== 'math' || page.id !== q.get('base') || !page.notebook) return changed;
      const source = page.notebook.source;
      const book = await kidBookMaterial(ws, new URLSearchParams({ b: page.src, p: page.pages[0] + '-' + page.pages.at(-1),
        ...(q.has('generation') ? { generation: q.get('generation')! } : {}),
        ...(page.entry ? { e: page.entry } : { l: page.title }) }));
      if (!book || book.index.layout !== 'math' || book.index.sha256 !== source) return changed;
      const material = kidBookLines(book.index.sha, book.pages, book.zones);
      if (material.revision !== q.get('revision')) return changed;
      return await withBookActivities(lessonActivities(book.zones, source), async () => {
        const local = q.get('local') === '1';
        if (all) return { status: 200, json: await lessonGrades(ws.root, book.zones, local || !ctx.runner.canLook()), cacheControl: 'no-store' };
        const n = pageNumber(zone);
        if (!pageGroups(zone).length) return invalid;
        if (!page.pages.includes(n)) return changed;
        const sheet = book.zones.find(z => z.page === n);
        if (!sheet) return changed;
        const rule = squareRule(sheet, zone);
        if (!rule) return changed;
        if (method === 'PUT') {
          const parsed = SquareHelpRequestSchema.safeParse(body);
          if (!parsed.success) return invalid;
          const cells = 'cells' in parsed.data ? parsed.data.cells : [parsed.data.cell];
          if (cells.some(cell => !rule.answers.has(cell)) || new Set(cells).size !== cells.length) return invalid;
          await rememberSquareHelp(ws.root, cells, parsed.data.help, rule);
          return { status: 200, json: { ok: true }, cacheControl: 'no-store' };
        }
        let submission, work, oral, paper: AnswerSheet | undefined;
        if (method === 'POST') {
          const wrapped = isObj(body) && 'version' in body ? VersionedGradeSchema.safeParse(body).data : undefined;
          const parsed = SquareGradeSchema.safeParse(wrapped?.grade ?? body);
          if (!parsed.success) return invalid;
          submission = 'submissions' in parsed.data ? parsed.data.submissions : [parsed.data];
          const generation = generationId(book.index);
          // 旧稿和新稿共用原格。旧代允许回看，不能从旧判法覆盖当前代的凭据。
          if (generation) {
            if (generation !== await answerGeneration(ws.root, source)) return changed;
            rule.submissionGeneration = generation;
          }
          const scopes = answerScopes(source, n, generation);
          const guarded = submission.filter(s => scopes.has(s.cell));
          if (guarded.length || wrapped) {
            if (!guarded.length || !wrapped || guarded.length !== Object.keys(wrapped.bases).length ||
                guarded.some(s => scopes.get(s.cell)?.scope !== wrapped.bases[s.cell]?.scope)) return invalid;
            rule.submissionBases = wrapped.bases;
          }
          work = 'work' in parsed.data ? parsed.data.work : undefined;
          oral = 'oral' in parsed.data ? parsed.data.oral : undefined;
          if (!squareInputs(rule, work, oral)) return invalid;
          if ('paper' in parsed.data && parsed.data.paper) {
            paper = answerSheet(rule, submission, parsed.data.paper);
            if (!paper) return invalid;
          } else if (!sameSquareGroup(rule, submission)) return invalid;
        }
        const graded = await ctx.runner.squareGrade(page, submission, rule, work, oral, paper, local);
        if (method === 'POST' && graded.medal) await noteMedal(ws, book.index, n, zone, ctx.now());
        const text = method === 'POST' && gradeComment(rule, graded, submission);
        const { reason: _reason, ...result } = graded;
        const json = text ? { ...result, feedback: gridFeedback(ws, tutor, text) } : result;
        return { status: 200, json, cacheControl: 'no-store' };
      }, source);
    }
    if (p === '/api/kid/textbook/grid-voice' && method === 'GET') return gridVoice(ws, url.searchParams, ctx);
    if (p === '/api/kid/textbook/prose' || p === '/api/kid/textbook/prose-voice' || p === '/api/kid/textbook/first-unit')
      return bookProse({ ctx, now: ctx.now(), method, url, body, material: q => kidBookMaterial(ws, q) });
    // 试用(--sandbox):打的字配成孩子的声音,孩子端当麦克风推给嘴(trial-voice.ts);别处 404
    if (p === '/api/kid/trial/voice' && method === 'POST') return trialVoice(ctx, body);
    // 按住说话的诊断:真机上出错是静默的,哪一步断了只有页面自己知道;只收事件码与毫秒,不收字也不收声音
    if (p === '/api/kid/voice-diag' && method === 'POST') {
      if (!isObj(body) || JSON.stringify(body).length > 4000) return { status: 400, json: { error: 'bad_request' } };
      const row = { at: ctx.now().toISOString(), ...body };
      await mkdir(join(ws.root, '.cotutor'), { recursive: true });
      await appendFile(join(ws.root, '.cotutor', 'voice-diag.jsonl'), `${JSON.stringify(row)}\n`).catch(() => {});
      return { status: 200, json: { ok: true } };
    }
    const kid =/^\/api\/kid\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|messages|preview|photos|play)$/.exec(p);
    if (kid) {
      const [, tutor, tail] = kid;
      const t = ws.config.tutors[tutor];
      if (!t || !t.enabled || t.hidden) return { status: 404, json: { error: 'no_such_tutor' } };
      const date = localDate(ctx.now());
      if (tail === 'play' && method === 'POST') {
        return isObj(body) ? savePlays(ws, tutor, ctx.now(), body) : { status: 400, json: { error: 'bad_request' } };
      }
      // 作业照片(R5):先传图拿 path,再连 path 一起发消息;不起老师、不计上限
      if (tail === 'photos') return method === 'POST' ? uploadPhoto(ws, body, ctx.now()) : { status: 405, json: { error: 'method_not_allowed' } };
      if (tail === 'today' && method === 'GET') {
        const day = await kidDay(ctx, tutor, date);
        if (plain) day.capabilities.live = false;
        return { status: 200, json: day };
      }
      // 话题的预览图(首页续着的册):PUT {thread, page, pdfPage} 记课本页码，其他页交 {thread, image}(只收今天的话题);GET ?thread=&date= 取
      if (tail === 'preview' && method === 'PUT') {
        if (!isObj(body) || typeof body.thread !== 'string') return { status: 400, json: { error: 'bad_request' } };
        return (await writePreview(ws, tutor, date, body.thread, body)) ? { status: 200, json: { ok: true } } : { status: 400, json: { error: 'bad_request' } };
      }
      if (tail === 'preview' && method === 'GET') {
        const d = url.searchParams.get('date') ?? date;
        const pv = DATE_RE.test(d) ? await previewOf(ws, tutor, d, url.searchParams.get('thread') ?? '') : null;
        return pv ? { status: 200, file: pv.file, contentType: 'image/jpeg', cacheControl: 'no-cache' } : { status: 404, json: { error: 'not_found' } };
      }
      // 孩子端发一条只走实时那条连接(/api/live/<老师>/ws,src/runtime/live/turns.ts);没有 HTTP 的发
      return { status: 405, json: { error: 'method_not_allowed' } };
    }
    // 老师头像:现在用的,或 ?a= 指定的那张(avatars.ts)。emoji、越界、不是图、不在都 404,孩子端退回显示 emoji / 首字。no-cache:figshot 换了脸孩子端要马上见到
    const av = /^\/api\/kid\/avatar\/([a-z0-9][a-z0-9-]*)$/.exec(p);
    if (av && method === 'GET') {
      const img = await avatarFile(ws, av[1], url.searchParams.get('a'), url.searchParams.get('turn') === '1');
      return img ? { status: 200, ...img, cacheControl: 'no-cache' } : { status: 404, json: { error: 'not_found' } };
    }
    // 听写的写字卡、孩子端田字格和舞台的笔顺:一个汉字一份 JSON,数据包里现读;不是汉字 / 没有这个字 404(页面只显示字形不动)
    const hz = /^\/api\/kid\/tianzige\/([^/]+)$/.exec(p);
    if (hz && method === 'GET') {
      const d = await tianzigeData(decodeURIComponent(hz[1]));
      return d ? { status: 200, json: d, cacheControl: 'max-age=86400' } : { status: 404, json: { error: 'not_found' } };
    }
    // 老师写的田字格的拼音:这位老师课本上的、词表里的(核不准的是空的;src/memory/card-readings.ts 的 wordPinyin)。只认汉字
    const pyw = /^\/api\/kid\/pinyin\/([a-z0-9][a-z0-9-]*)\/([^/]+)$/.exec(p);
    if (pyw && method === 'GET') {
      const word = decodeURIComponent(pyw[2]);
      if (!ws.config.tutors[pyw[1]] || !/^\p{Script=Han}{1,8}$/u.test(word)) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, json: { py: await ctx.runner.pinyin(pyw[1], word) }, cacheControl: 'no-cache' };
    }
    // 英文单词的笔顺:词里每个字母的点序列(src/chalk/glyphs 现采);写不出的词 404(页面退成字体的字)
    const lt = /^\/api\/kid\/letters\/([^/]+)$/.exec(p);
    if (lt && method === 'GET') {
      const d = lettersData(decodeURIComponent(lt[1]));
      return d ? { status: 200, json: d, cacheControl: 'max-age=86400' } : { status: 404, json: { error: 'not_found' } };
    }
    // 视频小课堂(第 4 步):lectures/<id>/ 的课名与一句一段(舞台包的播放器拼时钟用),与 video.mp4(Range 由 sendFile 管)
    const lv = /^\/api\/kid\/lectures\/([a-z0-9][a-z0-9-]*)\/(lecture\.json|video\.mp4)$/.exec(p);
    if (lv && method === 'GET') {
      const { lecture: l } = await inspectLecture(ws, lv[1]);
      if (!l?.video) return { status: 404, json: { error: 'not_found' } };
      if (lv[2] === 'video.mp4') return { status: 200, file: join(ws.dirs.lectures, lv[1], 'video.mp4'), contentType: 'video/mp4', cacheControl: 'no-cache' };
      return { status: 200, json: { title: l.title, total: l.clock.total, segments: l.clock.segments.map((x) => ({ start: x.start, len: x.len, line: x.line })) } };
    }
    // 图:只认 workspace 根以内的图片文件(作业照片、窗图);越界、不是图、不存在都 404
    if (p === '/api/kid/image' && method === 'GET') {
      const rel = url.searchParams.get('p') ?? '';
      const file = resolve(ws.root, rel);
      const ext = IMAGE_EXT.exec(rel)?.[1]?.toLowerCase() ?? '';
      if (!rel || isAbsolute(rel) || !file.startsWith(ws.root + sep) || !IMAGE_TYPES[ext] || await privateCoursePath(ws, file)) return { status: 404, json: { error: 'not_found' } };
      if (!(await stat(file).catch(() => null))?.isFile()) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, file, contentType: IMAGE_TYPES[ext] };
    }
    // 课本(base: textbook 的 activity,出厂语文、数学的「课本」):PDF 本身(舞台的 pdf.js 分段取,Range 由 sendFile 管)与几页的行和字(点字、找位置);b = 册子的文件名,p = PDF 的几页(59-60)
    if (p === '/api/kid/textbook/pdf' && method === 'GET') {
      const file = await bookFile(ws.paths.textbooks, url.searchParams.get('b') ?? '');
      if (!file) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, file, contentType: 'application/pdf' };
    }
    if (p === '/api/kid/textbook/cover' && (method === 'GET' || method === 'PUT')) {
      const covers = join(ws.root, '.cotutor', 'covers');
      if (method === 'PUT') {
        const ok = isObj(body) && typeof body.book === 'string' && (await saveCover(ws.paths.textbooks, covers, body.book, body.image));
        return ok ? { status: 200, json: { ok: true } } : { status: 400, json: { error: 'bad_request' } };
      }
      const book = url.searchParams.get('b') ?? '', shelf = url.searchParams.get('shelf');
      if (shelf !== null) {
        const art = await shelfCover(ws.root, ws.paths.textbooks, book);
        const file = art?.key === shelf ? await art.read() : null;
        return file ? { status: 200, file, contentType: 'image/webp' } : { status: 404, json: { error: 'not_found' } };
      }
      const got = await readCover(ws.paths.textbooks, covers, book);
      return got ? { status: 200, file: got.file, contentType: 'image/jpeg' } : { status: 404, json: { error: 'not_found' } };
    }
    // 自己看课本时没有通话连接。翻页、书写、挪窗与通话中共用同一份课状态。
    if (p === '/api/kid/textbook/board' && method === 'POST') {
      const tutor = url.searchParams.get('tutor') ?? '', date = localDate(ctx.now());
      if (!ws.config.tutors[tutor] || url.searchParams.get('date') !== date || !isObj(body) ||
        typeof body.thread !== 'string' || !/^\d{4}-\d+$/.test(body.thread)) return { status: 400, json: { error: 'bad_request' } };
      return await bookBoard(ctx, tutor, date, { ...body, thread: body.thread }, url.searchParams.get('save'));
    }
    if (p === '/api/kid/learned') return await learnedRoute(ws, method, url.searchParams, body, ctx.now());
    // 目录预览可取在学册，查学过的课文须绑定孩子打开的课本。
    const recall = p === '/api/kid/textbook/recall' && method === 'GET';
    if (recall || (p === '/api/kid/textbook/base' && method === 'GET')) {
      const q = url.searchParams, tutor = q.get('tutor') ?? '';
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'not_found' } };
      let name: string | null;
      if (recall || q.has('thread') || q.has('date')) {
        const thread = q.get('thread') ?? '', date = q.get('date') ?? '';
        if (!DATE_RE.test(date) || !/^\d{4}-\d+$/.test(thread)) return { status: 400, json: { error: 'bad_request' } };
        const lesson = await readLesson(ws, tutor, date, thread);
        name = lessonTextbook(lesson) ?? null;
        if (recall) {
          const char = q.get('char') ?? '';
          if (!/^\p{Script=Han}$/u.test(char)) return { status: 400, json: { error: 'bad_request' } };
          const lessons = name ? await learnedLessons(ws, tutor, ctx.now(), name, char).catch(() => []) : [];
          return { status: 200, json: { lessons }, cacheControl: 'no-store' };
        }
      } else name = (await tutorBooks(ws, tutor, ctx.now())).active;
      const base = name ? await bookBase(ws, name) : null;
      return { status: 200, json: { lesson: base?.lesson ?? null, toc: base?.toc ?? null } };
    }
    // 练习册(base: workbook;w = 练习册/ 下那一册的文件夹名):第 n 页的图、几页的行和分块(能写的格、点读的块照它)、
    // 点读一块(z = 块的 id,同课本的 /api/kid/textbook/say:用这位老师点读的声音合成那一块的 say,有缓存)。
    // 只给孩子端看得到的:作答区的名字、物件、给老师的答案都不下发(src/schema/workbook.ts 的 workbookKidPage、zonesKidPage)
    if (p.startsWith('/api/kid/workbook/') && method === 'GET') {
      const name = url.searchParams.get('w') ?? '';
      const got = await readWorkbook(ws.paths.workbooks, name);
      if (!('wb' in got)) return { status: 404, json: { error: 'not_found' } };
      if (p === '/api/kid/workbook/image') {
        const file = await workbookImageFile(ws.paths.workbooks, name, got.wb, Number(url.searchParams.get('p')));
        return file ? { status: 200, file, contentType: 'image/png' } : { status: 404, json: { error: 'not_found' } };
      }
      if (p === '/api/kid/workbook/lines') { const layer = workbookLayer(got.wb); return { status: 200, json: { subject: got.wb.subject, pages: layer.pages, zones: layer.zones.map(zonesKidPage) } }; }
      if (p === '/api/kid/workbook/say') {
        const tutor = url.searchParams.get('tutor') ?? '', id = url.searchParams.get('z') ?? '';
        const voice = ws.config.tutors[tutor] ? cardVoice(ws.config.tutors, tutor) : undefined;
        let text = '';
        for (const zp of workbookLayer(got.wb).zones) walkZones(zp.zones, (z) => { if (!text && z.id === id && z.say) text = z.say; });
        if (!voice || !text) return { status: 404, json: { error: 'not_found' } };
        const r = await synthesize({ text, voice }, speechOptions(ctx, voice));
        if (!r.file) { console.error(`点读一块(练习册):「${text}」没合成(${r.error ?? '?'})`); return { status: 404, json: { error: 'no_audio' } }; }
        if (url.searchParams.get('meta') === '1') return { status: 200, json: { audio: basename(r.file, '.mp3') } };
      return { status: 200, file: r.file, contentType: 'audio/mpeg' };
      }
      return { status: 404, json: { error: 'not_found' } };
    }
    // 照片册：GET photo 是目录缩图(原图)；GET cover 是首页封面上那张(裁好、缩好，v 是指纹)；GET days 是目录；GET past 只取窗里的 src。
    // GET illustration 只取语文作业里这个字词的课文插图。POST earlier 按话题、游标向前接两周，不开老师的一轮。
    if (p.startsWith('/api/kid/homework/')) {
      const q = url.searchParams, tutor = q.get('tutor') ?? '';
      const t = ws.config.tutors[tutor];
      if (!t) return { status: 404, json: { error: 'not_found' } };
      if ((p === '/api/kid/homework/photo' || p === '/api/kid/homework/cover') && method === 'GET') {
        const book = photoBook(ws, tutor, q.get('book') ?? undefined);
        if (!(await photoBookNames(ws, tutor)).includes(book.title)) return { status: 404, json: { error: 'not_found' } };
        const day = q.get('day') ?? '', name = q.get('f') ?? '';
        const photo = await homeworkFile(book.dir, book.subject, day, name);
        const file = photo && p === '/api/kid/homework/cover' ? await photoCoverFile(ws, photo, day, name) : photo;
        return file ? { status: 200, file, contentType: IMAGE_TYPES[extname(file).slice(1).toLowerCase()] } : { status: 404, json: { error: 'not_found' } };
      }
      const date = q.get('date') ?? '', thread = q.get('thread') ?? '';
      if (!DATE_RE.test(date) || !/^\d{4}-\d+$/.test(thread)) return { status: 400, json: { error: 'bad_request' } };
      if (p === '/api/kid/homework/earlier' && method === 'POST') {
        const cursor = q.get('cursor') ?? '';
        if (!DATE_RE.test(cursor)) return { status: 400, json: { error: 'bad_request' } };
        const batch = await earlierPhotos(ws, tutor, date, thread, cursor);
        return batch ? { status: 200, json: batch } : { status: 404, json: { error: 'not_found' } };
      }
      if (p === '/api/kid/homework/example' && method === 'GET') {
        const job = q.get('job') ?? '', slot = q.get('slot') ?? '';
        const empty = { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
        if (!/^\d{4}-\d+$/.test(job) || !/^[12]$/.test(slot)) return empty;
        const clip = await ctx.runner.homeworkExample(tutor, date, thread, job, Number(slot)).catch(() => null);
        if (!clip || !ws.sandbox && !(await enabledBookFiles(ws, ctx.now())).has(clip.file)) return empty;
        const { recording, ...visible } = clip;
        if (q.get('audio') !== '1') return { status: 200, json: recording ? { ...visible, recorded: true } : visible, cacheControl: 'no-store' };
        // 只给借例的几步配音，拖到音频末尾也听不到后续解法。
        const guide = clip.zonePage.zones[0]?.explanation;
        if (!guide) return empty;
        if (recording) {
          const track = await guideTrack(ws, recording.source, { ...guide, audio: recording.audio }, guide.methods[0].steps, 'example');
          return track ? { status: 200, json: { times: [track.times], end: track.end, audio: track.audio }, cacheControl: 'no-store' } : empty;
        }
        const voice = cardVoice(ws.config.tutors, tutor);
        if (!voice) return empty;
        const texts = [{ no: 1, line: { n: clip.zonePage.page, i: -1 }, rows: [], sents: guide.methods[0].steps.map(s => s.say) }];
        const r = await synthesizeTimed({ text: readLessonText(texts), voice }, speechOptions(ctx, voice));
        return r.file ? { status: 200, json: { ...readTimes(texts, r.words), audio: basename(r.file, '.mp3') }, cacheControl: 'no-store' } : empty;
      }
      if (p === '/api/kid/homework/illustration' && method === 'GET') {
        const word = q.get('word') ?? '';
        const image = TextbookWordSchema.safeParse(word).success
          ? await ctx.runner.homeworkIllustration(tutor, date, thread, word).catch(() => null) : null;
        return image ? { status: 200, body: image, contentType: 'image/jpeg', cacheControl: 'no-store' }
          : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
      }
      if (method === 'GET') {
        const page = (await readLesson(ws, tutor, date, thread)).pages.find((x) => x.kind === 'photo' && x.day);
        if (page?.kind !== 'photo') return { status: 404, json: { error: 'not_found' } };
        const book = photoBook(ws, tutor, page.title);
        if (p === '/api/kid/homework/days') {
          const days = (await homeworkDays(book.dir, book.subject)).filter((d) => page.older && d.day <= page.older);
          return { status: 200, json: { days } };
        }
        if (p === '/api/kid/homework/past') {
          const visible = new Set(q.getAll('src'));
          const photos = page.photos.filter((ph) => visible.has(ph.src)).map((ph) => ph.src);
          return { status: 200, json: { past: await homeworkPast(ws, book, photos, { date, thread }) } };
        }
      }
      return { status: 404, json: { error: 'not_found' } };
    }
    // 家长端导出作业本:days = 选的那几天(逗号隔开),一张照片一页的 PDF(src/shared/pdf.ts);不是 jpeg 的跳过
    if (p === '/api/parent/homework/pdf' && method === 'GET') {
      const tutor = url.searchParams.get('tutor') ?? '';
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'not_found' } };
      const days = (url.searchParams.get('days') ?? '').split(',').filter((d) => DATE_RE.test(d));
      if (!days.length) return { status: 400, json: { error: 'bad_request', message: '要 days=YYYY-MM-DD,…' } };
      const book = photoBook(ws, tutor, url.searchParams.get('book') ?? undefined);
      if (!(await photoBookNames(ws, tutor)).includes(book.title)) return { status: 404, json: { error: 'not_found' } };
      const r = await homeworkPdf(book, days);
      return { status: 200, body: r.pdf, contentType: 'application/pdf', cacheControl: 'no-store', download: homeworkPdfName(book, days) };
    }
    // 进门(孩子先说):首页 activity 按钮点进来,body 同孩子发的一条少 text({via, device});服务端记一条「进门」、铺好页,不叫老师,回话题 id。
    // 老师正在回上一条 → 409(孩子端过一会儿再进);离开(点回首页)时没开口的话题删掉({thread})
    if (p === '/api/kid/enter' && method === 'POST') {
      const tutor = url.searchParams.get('tutor') ?? '';
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'not_found' } };
      const date = localDate(ctx.now());
      const got = await ctx.runner.accept(tutor, { ...(isObj(body) ? body : {}), text: '' }, date, client.device, true);
      if ('reject' in got) return { status: got.reject.status, json: { error: got.reject.error } };
      if (!got.input.activity || !got.input.via) return { status: 400, json: { error: 'bad_request' } };
      return { status: 200, json: await ctx.runner.enter(tutor, got.input) };
    }
    if (p === '/api/kid/leave' && method === 'POST') {
      const tutor = url.searchParams.get('tutor') ?? '';
      const thread = isObj(body) && typeof body.thread === 'string' ? body.thread : '';
      if (!ws.config.tutors[tutor] || !/^\d{4}-\d+$/.test(thread)) return { status: 400, json: { error: 'bad_request' } };
      return { status: 200, json: { gone: await ctx.runner.leave(tutor, localDate(ctx.now()), thread) } };
    }
    // 一节课此刻的样子(src/runtime/journal/lesson-store.ts):孩子端回到这节课、刷新页面时照它铺
    if (p === '/api/kid/lesson' && method === 'GET') {
      const tutor = url.searchParams.get('tutor') ?? '', date = url.searchParams.get('date') ?? '', thread = url.searchParams.get('thread') ?? '';
      if (!ws.config.tutors[tutor] || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-9A-Za-z.-]{1,40}$/.test(thread)) return { status: 404, json: { error: 'not_found' } };
      if (url.searchParams.has('resume')) {
        const now = ctx.now();
        const home = { status: 200, json: { lesson: null } };
        if (date !== localDate(now)) return home;
        const index = await readIndex(ws, tutor, date);
        const ids = threads(index.messages);
        const mine = index.messages.filter((_, i) => ids[i] === thread);
        const first = mine[0];
        const runtime = ws.config.tutors[tutor].runtime ?? ws.config.runtimes.default;
        if (!first?.base || !first.activity || first.from === 'system' || first.eval || await resumeAt(ws, index, thread, mine, now, runtime) === null) return home;
        if (first.base === 'courseware') {
          const state = await courseLesson(ws, tutor, date, thread);
          return state ? { status: 200, json: { lesson: publicLesson(state.lesson), base: first.base, listen: first.listen } } : home;
        }
        let lesson = first.base === 'homework'
          ? await resumePhotoBook(ws, tutor, date, thread) : await readLesson(ws, tutor, date, thread);
        if (first.base === 'textbook') {
          const book = first.book ?? lessonTextbook(lesson);
          if (!book || !(await bookFile(ws.paths.textbooks, book))) return home;
          lesson = await resumeAnswerInk(ws.root, lesson);
        }
        return lessonPage(lesson) ? { status: 200, json: { lesson: publicLesson(lesson), base: first.base, listen: first.listen } } : home;
      }
      const l = await readLesson(ws, tutor, date, thread);
      if (l.pages.some(p => p.kind === 'courseware')) {
        const state = await courseLesson(ws, tutor, date, thread);
        return { status: 200, json: { lesson: state ? publicLesson(state.lesson) : null } };
      }
      return { status: 200, json: { lesson: lessonPage(l) ? publicLesson(l) : null } };
    }
    // 孩子或老师翻到另一课时单独取这一课的笔迹，避免整册笔迹随目录下发。
    if (p === '/api/kid/textbook/ink' && method === 'GET') {
      const q = url.searchParams, name = q.get('b') ?? '';
      const book = await bookOpen(ws, name, bookPages(q.get('p') ?? ''));
      const page = book && bookPageOf(book, q.get('e'));
      if (!page?.notebook || page.notebook.source !== q.get('source')) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, json: await readBookInk(ws.root, page) };
    }
    // 一课几页的文字层和这一课挑好的分块(孩子端的那份:块的框与种类、能写的格;给老师的、答案不下发)。页上的格照分块给,索引里的 cells 不下发
    if (p === '/api/kid/textbook/lines' && method === 'GET') {
      const book = await kidBookMaterial(ws, url.searchParams, true);
      if (!book) return { status: 404, json: { error: 'not_found' } };
      const material = kidBookLines(book.index.sha, book.pages, book.zones);
      if (book.inactive) {
        // 旧笔迹按题区和格号定位，保留公开的框。只改这次响应，不动已装的原稿。
        for (const sheet of material.zones) walkZones(sheet.zones, z => {
          delete z.explanation;
          delete z.prose;
        });
        return { status: 200, json: material, cacheControl: 'no-store' };
      }
      const generation = generationId(book.index);
      const followZones: string[] = [];
      // 先按完整公开题面计算 revision，再缩小本次响应。没有会员安装代的本地教材也按题取语文板书。
      const brief = url.searchParams.get('summary') === '1';
      const outlines: Record<string, ProseOutline> = {};
      if (brief && book.index.layout === 'prose') for (const pg of material.zones) walkZones(pg.zones, z => {
        if (!z.prose) return;
        outlines[pg.page + '.' + z.id] = proseOutline(z.prose);
        delete z.prose;
      });
      const summary = brief && generation && await questionIndex(book.index);
      if (summary) for (const pg of material.zones) walkZones(pg.zones, z => {
        const script = z.explanation;
        if (!script) return;
        if (script.follow) followZones.push(z.id);
        const hits = new Set(script.methods.flatMap(m => [m.topic, m.fit, ...m.steps.map(step => step.hit)]));
        z.explanation = {
          // 首屏要先把每个小问的原格和整题对应起来，点题后才会另取完整跟学稿。
          ...(script.nested && { nested: true }),
          targets: Object.fromEntries(Object.entries(script.targets ?? {}).filter(([name]) => hits.has(name))),
          methods: script.methods.map(({ steps, ...method }) => ({ ...method, steps: steps.map(step => ({
            say: step.caption ?? step.say, ...(step.hit ? { hit: step.hit } : {}),
          })) })),
        };
      });
      const practice = book.index.layout === 'math' && book.index.sha256 ? kidPracticeSummary(book.zones, book.index.sha256, brief && !!generation) : undefined;
      return { status: 200, json: { ...material, generation, ...practice,
        ...(Object.keys(outlines).length ? { outlines } : {}),
        ...(followZones.length ? { followZones } : {}) } };
    }
    if (p === '/api/kid/textbook/program-failure' && method === 'POST') {
      if (isObj(body) && typeof body.ticket === 'string' && Object.keys(body).length === 1)
        await programHealth.report(ws, body.ticket).catch(() => undefined);
      return { status: 200, json: { ok: true } };
    }
    if (p === '/api/kid/textbook/paper' && method === 'GET') {
      const q = url.searchParams, generation = q.get('generation'), b = q.get('b') ?? '', id = q.get('id');
      const page = Number(q.get('page')), key = q.get('key');
      const missing = { status: 404, json: { error: 'not_found' } };
      const enabled = async () => ws.sandbox || (await enabledBookFiles(ws, ctx.now())).has(b);
      if (!generation || !id || !key || !/^[a-f0-9]{64}$/.test(key) ||
          !Number.isSafeInteger(page) || page <= 0 || !await enabled()) return missing;
      const cache = join(ws.root, '.cotutor', 'textbooks');
      const index = await bookIndex(ws.paths.textbooks, cache, b, false, generation);
      if (!index?.sha256 || index.layout !== 'math' || generationId(index) !== generation) return missing;
      const zones = await bookZones(ws.paths.textbooks, cache, index, [page], true);
      const sheet = zones.vault[page];
      if (!sheet || sheet.page !== page) return missing;
      const plan = lessonActivities([sheet], index.sha256)[id];
      const detail = plan && paperDetail(plan);
      if (!detail || jsonDigest(detail) !== key || !await enabled()) return missing;
      return { status: 200, cacheControl: 'no-store', json: detail };
    }
    if (p === '/api/kid/textbook/tool' && method === 'GET') {
      const q = url.searchParams, generation = q.get('generation'), b = q.get('b') ?? '', id = q.get('id');
      const page = Number(q.get('page')), starts = toolStarts(q), slot = q.get('slot'), mode = q.get('mode');
      const missing = { status: 404, json: { error: 'not_found' } };
      const enabled = async () => ws.sandbox || (await enabledBookFiles(ws, ctx.now())).has(b);
      if (!generation || !id || !slot || !Number.isSafeInteger(page) || page <= 0 || !starts ||
          mode !== 'guide' && mode !== 'paper' && mode !== 'answer' || !await enabled()) return missing;
      const cache = join(ws.root, '.cotutor', 'textbooks');
      const index = await bookIndex(ws.paths.textbooks, cache, b, false, generation);
      if (!index?.sha256 || generationId(index) !== generation) return missing;
      const source = index.sha256, active = indexGeneration.get(index);
      if (!active) return missing;
      const zones = await bookZones(ws.paths.textbooks, cache, index, [page], true);
      const matches: Zone[] = [];
      walkZones(zones.vault[page]?.zones ?? [], zone => { if (zone.id === id) matches.push(zone); });
      // 附加画面只按签名表授权，独立答卷的行号不等于讲解步号。
      if (matches.length !== 1) return missing;
      const teacher = matches[0].teacher;
      if (mode === 'answer' && teacher?.activity?.layout !== 'mathLesson' &&
          !(slot === 'answer' && teacher?.paper)) return missing;
      const entry = await readTeachingTool(guideObjectsDir(ws.root, source), active, source,
        { page, zone: matches[0], start: starts, slot, mode }).catch(() => { void checkGuideFiles(ws, source); });
      if (!entry || await isGuideBlocked(installedZonesDir(ws.root, source), entry.revision) || !await enabled()) return missing;
      const tickets = await programHealth.issueTools(ws, { active, revision: entry.revision, source },
        starts.map(start => JSON.stringify([page, id, start, slot, mode])));
      const access = starts.length === 1 ? { programTicket: tickets?.[0] } :
        { grants: starts.map((start, i) => ({ start, programTicket: tickets?.[i] })) };
      return { status: 200, cacheControl: 'no-store', json: { sha256: entry.sha256, bytes: entry.bytes,
        ...(entry.sha256 !== q.get('known') && { source: entry.source }), ...access } };
    }
    if (p === '/api/kid/textbook/guide' && method === 'GET') {
      const q = url.searchParams, generation = q.get('generation');
      if (!ws.sandbox && !(await enabledBookFiles(ws, ctx.now())).has(q.get('b') ?? ''))
        return { status: 404, json: { error: 'not_found' } };
      const index = generation && await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), q.get('b') ?? '', false, generation);
      const page = Number(q.get('page')), id = q.get('id') ?? '';
      const json = index && await questionText(ws.root, index, page, id);
      if (!json && index && index.sha256 && (await questionIndex(index))?.[JSON.stringify([page, id])])
        void checkGuideFiles(ws, index.sha256);
      // 普通家庭只交付本代签名覆盖的题稿。未签名或校验失败仍可打开原来的跟学和记录纸。
      if (index && json && q.get('program') === '1') {
        const zones = await bookZones(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), index, [page], true);
        const matches: Zone[] = [];
        walkZones(zones.vault[page]?.zones ?? [], z => { if (z.id === id) matches.push(z); });
        const [zone] = matches, activity = zone?.teacher?.activity;
        if (matches.length === 1 && activity?.layout === 'explore') {
          const explanation = JSON.parse(json);
          const matching = isDeepStrictEqual(zone.explanation, explanation);
          const active = indexGeneration.get(index), source = index.sha256;
          if (matching && active && source && generationId(index) &&
              activity.parts.some(part => part.work?.program && !part.work.program.bundle)) {
            const entry = await readGuideProgram(guideObjectsDir(ws.root, source), active, source, page, zone)
              .catch(() => { void checkGuideFiles(ws, source); });
            if (entry && !await isGuideBlocked(installedZonesDir(ws.root, source), entry.revision)) {
              const programTicket = await programHealth.issue(ws, { active, revision: entry.revision, source, zone: id });
              return { status: 200, cacheControl: 'no-store', json: { ...explanation, programs: [entry.program],
                ...(programTicket && { programTicket }) } };
            }
          }
          // 开发沙盒允许试用内嵌程序。普通家庭只从已验签的整册清单按题取程序。
          if (ws.sandbox && matching) {
            const programs = activity.parts.flatMap(p => p.work?.program ?? []);
            return { status: 200, cacheControl: 'no-store', json: { ...explanation, programs } };
          }
        }
      }
      if (!json) return { status: 404, json: { error: 'not_found' } };
      const { audio: _audio, ...script } = JSON.parse(json);
      return { status: 200, body: Buffer.from(JSON.stringify(script)), contentType: 'application/json' };
    }
    if (p === '/api/kid/textbook/film' && method === 'GET') {
      const q = url.searchParams, k = q.get('k') ?? '';
      const book = /^\d+$/.test(k) && q.has('e') ? await kidBookMaterial(ws, q) : null;
      const scenePages = book ? book.zones.filter(z => pageScenes(z).length).map(z => z.page) : [];
      const refs = book && scenePages.length ? await bookResources(ws, book.index, scenePages) : undefined;
      const film = book?.entry && await bookFilm(ws.root, book.index, book.entry, book.pages, book.zones, Number(k), refs);
      const play = q.get('play');
      if (play !== '1' && play !== 'canvas' && play !== 'landscape') {
        const source = book?.index.sha256;
        const canvas = source && film?.resource && await sceneFilesPresent(guideObjectsDir(ws.root, source), film.resource);
        if (source && film?.resource && !canvas) void checkGuideFiles(ws, source);
        return { status: 200, cacheControl:'no-store', json: {
          available: Boolean(film?.video), ...(canvas ? { canvas: true } : {}),
          ...(film?.video && film.canvas ? { filmCanvas: true } : {}),
        } };
      }
      if (play === 'canvas' || play === 'landscape') {
        if (play === 'landscape' && book?.index.sha256 && film?.resource && film.scene) {
          const source = book.index.sha256;
          const json = await readSceneResources(guideObjectsDir(ws.root, source), film.resource, film.scene)
            .catch(() => { void checkGuideFiles(ws, source); });
          if (json) return { status: 200, cacheControl: 'no-store', json };
        }
        const json = play === 'canvas' && film?.video && film.canvas && await readFilmCanvas(film.canvas);
        return json ? { status: 200, json } : { status: 404, json: { error: 'not_found' } };
      }
      return film?.video ? { status: 200, file: film.video, contentType: 'video/mp4', cacheControl: 'no-store' } : { status: 404, json: { error: 'not_found' } };
    }
    // 点读课文(语文课本的一课,docs/dev/课本.md):这一课整篇一次合成(块和句照 bookReadTexts 分,舞台照同一份行摆钮),用这位老师「点读的声音」,
    // 带每个字的时间(有缓存,再读不花钱);回 {times[k][s]: 第 k 块第 s 句从第几毫秒起, end},加 audio=1 回那份声音(同一份缓存,能分段取)。
    // 课文按目录项取稿。有叫法的块一个一个合成:unit = 园地的一题、附表的一组、数学的一道、科学的一栏、英语的一个活动。item 指定附表的一个字词或英语的一句。
    if (p === '/api/kid/textbook/read' && method === 'GET') {
      const q = url.searchParams, tutor = q.get('tutor') ?? '';
      const voice = ws.config.tutors[tutor] ? cardVoice(ws.config.tutors, tutor) : undefined;
      const book = voice ? await kidBookMaterial(ws, q) : null;
      if (!voice || !book) return { status: 404, json: { error: 'not_found' } };
      const { pages, zones } = book;
      const english = book.index.layout === 'english';
      const chinese = book.index.layout === 'prose' && ws.config.tutors[tutor]?.subject === '语文';
      if (english && q.has('revision') && q.get('revision') !== kidBookLines(book.index.sha, pages, zones).revision)
        return { status: 409, json: { error: 'material_changed' } };
      let texts = bookReadTexts(pages, zoneBlocks(pages, zones, book.index.layout), book.index.layout);
      if (!texts.length) return { status: 404, json: { error: 'not_found' } };
      const pronunciation: Record<string, string> = {};
      // 带附文的课文按题名和各段生成一条音轨。点附文时，unit 仍用整课内的原编号。
      const firstUnit = texts.findIndex(t => t.label);
      if (firstUnit > 0 && !q.has('unit')) texts = texts.slice(0, firstUnit);
      else if (firstUnit >= 0) {
        const unit = q.get('unit') ?? '0', item = q.get('item');
        const part = /^\d+$/.test(unit) ? texts[Number(unit)] : undefined;
        // 2026-12-18 英语歌谣实测有连续数十个等长词时间。单句独立配音，避免按下一句的估算起点切掉词尾。
        const canSelect = part?.list || (english && part?.lang === 'en');
        if (!part || !part.label || (item !== null && (!canSelect || !/^\d+$/.test(item) || Number(item) >= part.sents.length))) return { status: 404, json: { error: 'not_found' } };
        if (chinese && listReadingHint(part.list)) {
          const selected = item === null ? null : Number(item), cached = q.get('cached') === '1';
          const table = await tableReading(ws, book.index.sha256, part, voice, selected, cached, speechOptions(ctx, voice, cached));
          if (table === null) return { status: 404, json: { error: cached ? 'not_cached' : 'no_audio' } };
          if (table) return q.get('audio') === '1'
            ? { status: 200, file: join(ws.dirs.tts, table.audio + '.mp3'), contentType: 'audio/mpeg', cacheControl: 'no-store' }
            : { status: 200, json: table };
        }
        const sents = item === null ? part.sents : [part.sents[Number(item)]];
        if (part.phonics) {
          if (item === null) Object.assign(pronunciation, part.phonics);
          else if (part.phonics[sents[0]]) pronunciation[sents[0]] = part.phonics[sents[0]];
        }
        const readings = item === null || !part.readings ? part.readings : [part.readings[Number(item)]];
        if (readings) for (const [i, c] of sents.entries()) {
          const py = numberedPinyin(readings[i]);
          if (!py || (pronunciation[c] && pronunciation[c] !== py)) return { status: 404, json: { error: 'no_reading' } };
          pronunciation[c] = py;
        }
        const rows = item === null ? undefined : part.sentenceRows?.[Number(item)];
        texts = [{ ...part, sents, readings, ...(rows ? { line: rows[0], rows, sentenceRows: [rows] } : {}) }];
      }
      if (book.index.layout === 'prose' && ws.config.tutors[tutor]?.subject === '语文' && (!texts[0].list || texts[0].list === '汉语拼音')) {
        const track = await approvedReading(ws, book.index.sha256, voice, pages.map(p => p.n), q, texts.map(t => t.sents), pronunciation);
        if (track === null) return { status: 404, json: { error: 'no_audio' } };
        if (track) {
          const { file, ...json } = track;
          return q.get('audio') === '1' ? { status: 200, file, contentType: 'audio/mpeg', cacheControl: 'no-store' }
            : { status: 200, json, cacheControl: 'no-store' };
        }
      }
      const opts = speechOptions(ctx, voice, q.get('cached') === '1');
      const text = readLessonText(texts);
      const prose = chinese && !q.has('unit') && !texts[0].label && !Object.keys(pronunciation).length;
      const instruction = chinese ? listReadingHint(texts[0].list) : undefined;
      const r = prose
        ? await synthesizeReading({ text, voice }, opts)
        : await synthesizeTimed({ text, voice, pronunciation, instruction }, { ...opts, englishTap: english && q.has('item') });
      if (!r.file && opts.cacheOnly) return { status: 404, json: { error: 'not_cached' } };
      if (!r.file) { console.error(`点读:《${pages[0]?.n ?? '?'} 页起》整篇 ${text.length} 字没合成(${r.error ?? '?'})`); return { status: 404, json: { error: 'no_audio' } }; }
      if (q.get('audio') === '1') return { status: 200, file: r.file, contentType: 'audio/mpeg', cacheControl: 'no-store' };
      return { status: 200, json: { ...readTimes(texts, r.words, pages), audio: basename(r.file, '.mp3') } };
    }
    // 拍的英语书朗读(activity 头上 read: aloud,docs/dev/照片页.md):p = 哪张照片,unit = 那张的第几块(栏目),item = 单词表里的第几个词;
    // 照这张照片认出的行和栏目切块(photoReadTexts,舞台同一份),用这位老师「点读的声音」合成那一块,回的形状同上面的课本
    if (p === '/api/kid/photo/read' && method === 'GET') {
      const q = url.searchParams, tutor = q.get('tutor') ?? '', rel = q.get('p') ?? '', unit = q.get('unit') ?? '', item = q.get('item');
      const voice = ws.config.tutors[tutor] ? cardVoice(ws.config.tutors, tutor) : undefined;
      if (!voice || !/^\d+$/.test(unit) || (item !== null && !/^\d+$/.test(item)) || !(await capturePathOk(ws, rel))) return { status: 404, json: { error: 'not_found' } };
      const file = join(ws.root, rel);
      const [words, size] = await Promise.all([readWords(file), readFile(file).then(imageSize, () => null)]);
      if (!words || !size) return { status: 404, json: { error: 'not_found' } };
      const { page } = photoBookPage(1, size, { items: [], lines: words.lines ?? [], questions: [], parts: words.parts ?? [] });
      const part = photoReadTexts(page, words.parts ?? [])[Number(unit)];
      if (!part || (item !== null && (!part.list || Number(item) >= part.sents.length))) return { status: 404, json: { error: 'not_found' } };
      const texts = [{ ...part, sents: item === null ? part.sents : [part.sents[Number(item)]] }];
      const text = readLessonText(texts);
      const opts = speechOptions(ctx, voice, q.get('cached') === '1');
      const r = await synthesizeTimed({ text, voice }, opts);
      if (!r.file && opts.cacheOnly) return { status: 404, json: { error: 'not_cached' } };
      if (!r.file) { console.error(`朗读照片:${rel} 第 ${Number(unit) + 1} 块没合成(${r.error ?? '?'})`); return { status: 404, json: { error: 'no_audio' } }; }
      if (q.get('audio') === '1') return { status: 200, file: r.file, contentType: 'audio/mpeg', cacheControl: 'no-store' };
      return { status: 200, json: { ...readTimes(texts, r.words), audio: basename(r.file, '.mp3') } };
    }
    // 点读一块(分块里有念法 say 的块,docs/dev/课本.md):用这位老师「点读的声音」合成那一块的念法(有缓存,同一块同一个音色只合成一次),回声音。
    // 念法由服务端照这一课挑好的分块现取,孩子端只给块的 id;没配声音、没有这一块、合成失败 404
    if (p === '/api/kid/textbook/say' && method === 'GET') {
      const q = url.searchParams, tutor = q.get('tutor') ?? '', id = q.get('z') ?? '';
      const voice = ws.config.tutors[tutor] ? cardVoice(ws.config.tutors, tutor) : undefined;
      if (!voice || !id) return { status: 404, json: { error: 'not_found' } };
      const book = await kidBookMaterial(ws, q);
      if (!book) return { status: 404, json: { error: 'not_found' } };
      const english = book.index.layout === 'english';
      if (english && q.has('revision') && q.get('revision') !== kidBookLines(book.index.sha, book.pages, book.zones).revision)
        return { status: 409, json: { error: 'material_changed' } };
      let text = '', characters = false;
      for (const zp of book.zones) walkZones(zp.zones, z => {
        if (text || z.id !== id || !z.say) return;
        text = z.say;
        characters = z.role === 'characters' && book.index.layout === 'prose' && ws.config.tutors[tutor]?.subject === '语文';
      });
      if (!text) return { status: 404, json: { error: 'not_found' } };
      const chars = characters && /^[\p{Script=Han}、，,。\s]+$/u.test(text) ? text.match(/\p{Script=Han}/gu) : null;
      const reviewed = book.index.layout === 'prose' && ws.config.tutors[tutor]?.subject === '语文'
        ? await approvedTrack(ws, book.index.sha256, voice, 'say', characters ? [id, text, 'characters'] : [id, text]) : undefined;
      if (reviewed === null) return { status: 404, json: { error: 'no_audio' } };
      const opts = speechOptions(ctx, voice, q.get('cached') === '1');
      const r = reviewed ? { file: reviewed.file, error: null } : chars
        ? await characterAudio(ws, book.index.sha256, voice, chars, characterGroup(book.source, book.entry, chars), opts)
        : await synthesize({ text, voice }, { ...opts, englishTap: english });
      if (!r.file && opts.cacheOnly) return { status: 404, json: { error: 'not_cached' } };
      if (!r.file) { console.error(`点读一块:「${text}」没合成(${r.error ?? '?'})`); return { status: 404, json: { error: 'no_audio' } }; }
      if (q.get('meta') === '1') return { status: 200, json: { audio: basename(r.file, '.mp3') } };
      return { status: 200, file: r.file, contentType: 'audio/mpeg', cacheControl: 'no-store' };
    }
    // 长按一个字(英文是一个词)念一遍:用这位老师「点读的声音」;py = 这一处印的、借来的读音(带调号的拼音,一个汉字时照它念,多音字不念错)。
    // 只收一个汉字或一个英文词(孩子在页上按到的),合成有缓存;回 {audio}(meta=1)或那份声音
    if (p === '/api/kid/say' && method === 'GET') {
      const q = url.searchParams, tutor = q.get('tutor') ?? '', t = (q.get('t') ?? '').trim(), py = q.get('py') ?? '';
      const voice = ws.config.tutors[tutor] ? cardVoice(ws.config.tutors, tutor) : undefined;
      if (!voice || !(/^\p{Script=Han}$/u.test(t) || /^[A-Za-z][A-Za-z'’-]{0,29}$/.test(t))) return { status: 404, json: { error: 'not_found' } };
      const tone = py && /^\p{Script=Han}$/u.test(t) ? numberedPinyin(py) : null;
      const opts = speechOptions(ctx, voice, q.get('cached') === '1');
      const r = await synthesizeTimed({ text: t, voice, ...(tone ? { pronunciation: { [t]: tone } } : {}) }, opts);
      if (!r.file && opts.cacheOnly) return { status: 404, json: { error: 'not_cached' } };
      if (!r.file) { console.error(`念一个字:「${t}」没合成(${r.error ?? '?'})`); return { status: 404, json: { error: 'no_audio' } }; }
      if (q.get('meta') === '1') return { status: 200, json: { audio: basename(r.file, '.mp3') } };
      return { status: 200, file: r.file, contentType: 'audio/mpeg', cacheControl: 'no-store' };
    }
    // 照片页的点字:这张作业照片上认出的字词与行框(认是 runner 在后台起的,流式落在照片旁边;舞台轮询)。只认 captures/ 里在的照片
    if (p === '/api/kid/photo-words' && method === 'GET') {
      const rel = url.searchParams.get('p') ?? '';
      if (!(await capturePathOk(ws, rel))) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, json: kidWords(await readWords(join(ws.root, rel))) };
    }
    const reading = /^\/api\/kid\/reading\/([0-9a-f]{24})\.mp3$/.exec(p);
    if (reading && method === 'GET') {
      const file = join(ws.dirs.tts, reading[1] + '.mp3');
      return (await stat(file).catch(() => null))?.isFile() ? { status: 200, file, contentType: 'audio/mpeg' } : { status: 404, json: { error: 'not_found' } };
    }
    const audio = /^\/api\/audio\/([a-z0-9][a-z0-9-]*)\/(.+)$/.exec(p);
    if (audio && method === 'GET') {
      const [, tutor, name] = audio;
      if (!ws.config.tutors[tutor] || !LIVE_CALL_RE.test(name)) return { status: 404, json: { error: 'not_found' } };
      const file = join(ws.dirs.conversations, tutor, name);
      if (!(await stat(file).catch(() => null))?.isFile()) return { status: 404, json: { error: 'not_found' } };
      return { status: 200, file, contentType: 'audio/wav' };
    }

    // 看原文:一轮拆成六站,一个接口给全;/fixture 是原文原样一份
    const rawRe = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2}|today)\/raw\/(\d{4}-\d+)(\/fixture)?$/.exec(p);
    if (rawRe) {
      const [, tutor, d, job, fixture] = rawRe;
      if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const view = await rawView(ws, tutor, d === 'today' ? localDate(ctx.now()) : d, job);
      if (!view) return { status: 404, json: { error: 'not_found', message: `${d} 没有 ${job} 这一轮` } };
      return { status: 200, json: fixture ? fixtureOf(view) : view };
    }

    // 话题打星(《obsidian仓库设计.md》§4):PUT {rating: 1–5 | null};记账:POST {threads?: [..]} → 每个话题一轮记账任务,老师回「## 记账」段,应用写日记
    const rate = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/([^/]+)\/rating$/.exec(p);
    if (rate && method === 'PUT') {
      const [, tutor, date, thread] = rate;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const rating = isObj(body) ? body.rating : undefined;
      if (!(rating === null || (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5))) return { status: 400, json: { error: 'bad_request', message: '要 {rating: 1–5 或 null}' } };
      try {
        const index = await rateThread(ws, tutor, date, decodeURIComponent(thread), rating as number | null);
        return { status: 200, json: { tutor, date, thread: decodeURIComponent(thread), rating: index.ratings[decodeURIComponent(thread)] ?? null, keepScore: ws.config.vault.keepScore } };
      } catch (err) {
        return { status: 404, json: { error: 'no_such_thread', message: err instanceof Error ? err.message : String(err) } };
      }
    }
    // 家长录像的纸面原图，先核对轮次和话题，地址永远不接收文件路径。
    const paper = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/(\d{4}-\d+)\/paper\/(\d{4}-\d+)\/(sent|reply)$/.exec(p);
    if (paper && method === 'GET') {
      const [, tutor, date, thread, job, when] = paper;
      const owned = ws.config.tutors[tutor] && (await readIndex(ws, tutor, date)).messages.some(m => m.thread === thread && m.job === job && !m.enter);
      const file = owned && await paperFile(ws, tutor, date, thread, job, when as 'sent' | 'reply');
      return file ? { status: 200, file, contentType: 'image/jpeg', cacheControl: 'no-store' } : { status: 404, json: { error: 'not_found' } };
    }
    // 看录像:一个话题按时间排好的轨道;没有孩子开口的话题 404
    const reel = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|\d{4}-\d{2}-\d{2})\/threads\/([^/]+)\/reel$/.exec(p);
    if (reel && method === 'GET') {
      const [, tutor, tail, raw] = reel;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const date = tail === 'today' ? localDate(ctx.now()) : tail;
      if (date > localDate(ctx.now()) || Number.isNaN(Date.parse(date))) return { status: 400, json: { error: 'bad_request', message: '日期要是今天或以前' } };
      const r = await parentReel(ctx, tutor, date, decodeURIComponent(raw));
      return r ? { status: 200, json: r } : { status: 404, json: { error: 'no_reel', message: '这个话题没有录像' } };
    }
    // 删掉一个话题(家长端「记录」清单上的「删」):那个话题还有轮在跑就 409;这个话题写进记忆、日记的一起撤(store.deleteThread),回撤了多少
    const del = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/([^/]+)$/.exec(p);
    if (del && method === 'DELETE') {
      const [, tutor, date, raw] = del;
      const thread = decodeURIComponent(raw);
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const target = ws;
      const active = ctx.runner.running(tutor);
      if (active && active.date === date) {
        const idx = await readIndex(target, tutor, date);
        const i = idx.messages.findIndex((m) => m.job === active.job);
        if (i >= 0 && threads(idx.messages)[i] === thread) return { status: 409, json: { error: 'busy', message: '老师还在写这个话题,等它写完再删' } };
      }
      try {
        const { index, undo } = await withPlayThread(target, tutor, date, thread, () => deleteThread(target, tutor, date, thread));
        return { status: 200, json: { tutor, date, thread, threadsLeft: new Set(threads(index.messages)).size, undo } };
      } catch (err) {
        if (err instanceof IndexError) return { status: 404, json: { error: 'no_such_thread', message: err.message } };
        throw err;
      }
    }
    // 撤回话题写进 vault 的一笔(家长端「记录」的「记住了」):{job, kind, n},kind = memory / child / diary;这位老师这天还有轮在跑就 409(会写同一篇)
    const unw = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/threads\/([^/]+)\/vault\/undo$/.exec(p);
    if (unw && method === 'POST') {
      const [, tutor, date, raw] = unw;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const kinds = ['memory', 'child', 'diary'];
      if (!isObj(body) || typeof body.job !== 'string' || typeof body.kind !== 'string' || !kinds.includes(body.kind) || (body.kind !== 'diary' && (typeof body.n !== 'number' || !Number.isInteger(body.n) || body.n < 0))) return { status: 400, json: { error: 'bad_request', message: '要 {job, kind: memory | child | diary, n}' } };
      if (ctx.runner.running(tutor)?.date === date) return { status: 409, json: { error: 'busy', message: '老师还在写,等它写完再撤' } };
      try {
        const { undo } = await undoVaultWrite(ws, tutor, date, decodeURIComponent(raw), { job: body.job, kind: body.kind as VaultWrite['kind'], n: typeof body.n === 'number' ? body.n : 0 });
        return undo.memory || undo.diary ? { status: 200, json: { ok: true, undo } } : { status: 409, json: { error: 'changed', message: undo.misses.join(';') || '找不到那一行,没撤', undo } };
      } catch (err) {
        if (err instanceof IndexError) return { status: 404, json: { error: 'no_such_write', message: err.message } };
        throw err;
      }
    }
    const book = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})\/bookkeep$/.exec(p);
    if (book && method === 'POST') {
      const [, tutor, date] = book;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const only = isObj(body) && Array.isArray(body.threads) ? (body.threads as unknown[]).filter((t): t is string => typeof t === 'string') : undefined;
      const { queued, skipped } = await ctx.runner.bookkeep(tutor, date, only);
      return { status: 202, json: { tutor, date, queued, skipped } };
    }

    // 家长端「记录」:清单与一天的讲稿,都在家长命名空间下;/api/kid/* 不动
    const ov = /^\/api\/overview\/(today|\d{4}-\d{2}-\d{2})$/.exec(p);
    if (ov && method === 'GET') {
      const date = ov[1] === 'today' ? localDate(ctx.now()) : ov[1];
      if (date > localDate(ctx.now()) || Number.isNaN(Date.parse(date))) return { status: 400, json: { error: 'bad_request', message: '日期要是今天或以前' } };
      return { status: 200, json: await overview(ctx, date) };
    }
    const pb = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)\/(today|\d{4}-\d{2}-\d{2})\/board$/.exec(p);
    if (pb && method === 'GET') {
      const [, tutor, tail] = pb;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      const date = tail === 'today' ? localDate(ctx.now()) : tail;
      if (date > localDate(ctx.now()) || Number.isNaN(Date.parse(date))) return { status: 400, json: { error: 'bad_request', message: '日期要是今天或以前' } };
      return { status: 200, json: await parentDay(ctx, tutor, date) };
    }

    const conv = /^\/api\/conversations\/([a-z0-9][a-z0-9-]*)(?:\/([^/]+))?$/.exec(p);
    if (conv) {
      const [, tutor, tail] = conv;
      if (!ws.config.tutors[tutor]) return { status: 404, json: { error: 'no_such_tutor', tutor } };
      if (tail === undefined && method === 'GET') {
        return { status: 200, json: { tutor, today: localDate(ctx.now()), dates: await listDates(ws, tutor), running: ctx.runner.running(tutor) } };
      }
      // 工作台传照片:与孩子端同一条路(落 captures/,回 {path})
      if (tail === 'photos') return method === 'POST' ? uploadPhoto(ws, body, ctx.now()) : { status: 405, json: { error: 'method_not_allowed' } };
      if (tail === 'messages' && method === 'POST') {
        if (!isObj(body) || typeof body.text !== 'string') return { status: 400, json: { error: 'bad_request', message: '要 {text, from?, runtime?, photos?, thread?, activity?, params?}' } };
        // 工作台 /dev 与 cotutor send 发的都算孩子的话(没有 from: parent;旧客户端带 parent 也当 kid)
        const from = body.from === undefined || body.from === 'parent' ? 'kid' : body.from;
        if (!(MESSAGE_FROM as readonly unknown[]).includes(from)) return { status: 400, json: { error: 'bad_request', message: `from 只能是 ${MESSAGE_FROM.join(' / ')}` } };
        const photos = await photosOf(ws, body.photos);
        if (photos === null) return { status: 400, json: { error: 'bad_request', message: 'photos 要是 captures/ 里在的文件(先 POST …/photos 传图拿 path)' } };
        // 工作台 /dev 不带 device,缺省当平板横屏
        const device = body.device === undefined ? undefined : DeviceSchema.safeParse(body.device);
        if (device && !device.success) return { status: 400, json: { error: 'bad_request', message: 'device 只能是 phone / tablet' } };
        const action = body.action === undefined ? undefined : body.action === 'submit' ? ('submit' as const) : null;
        if (action === null) return { status: 400, json: { error: 'bad_request', message: 'action 只能是 submit' } };
        // 新话题从一个 activity 开始(同 cotutor send --activity;没有自由话题):{activity, params?: '名=值;名=值'}
        const activity = typeof body.activity === 'string' && body.activity ? await activityRunFor(ws.root, tutor, body.activity, typeof body.params === 'string' ? body.params : '') : undefined;
        const text = body.text.trim() || activity?.name || '';
        if (!text && !action && !photos?.length) return { status: 400, json: { error: 'bad_request', message: '要说点什么' } };
        const started = await ctx.runner.send(tutor, {
          from: from as (typeof MESSAGE_FROM)[number],
          text,
          action,
          runtime: typeof body.runtime === 'string' ? body.runtime : undefined,
          newThread: Boolean(activity),
          ...(activity ? { activity } : {}),
          thread: typeof body.thread === 'string' ? body.thread : undefined,
          photos,
          device: device?.data,
          // 孩子的话照实时写(同孩子端、同 replay:上下文包带 live:、讲稿不截);嘴不在,接住与打断不带。系统发的不算
          ...(from === 'kid' ? { live: {} } : {}),
        });
        return { status: 202, json: { tutor, date: started.date, job: started.job, thread: started.thread, runtime: started.plan.runtime, resume: started.plan.resume } };
      }
      if (tail !== undefined && tail !== 'messages' && method === 'GET') {
        const date = tail === 'today' ? localDate(ctx.now()) : tail;
        if (!DATE_RE.test(date)) return { status: 400, json: { error: 'bad_request', message: '日期要是 YYYY-MM-DD 或 today' } };
        return { status: 200, json: await dayView(ctx, tutor, date) };
      }
      return { status: 405, json: { error: 'method_not_allowed' } };
    }

    // 孩子端的主题(themes/<kid.theme>/):css 与清单现读,mtime 缓存;坏了退出厂 default(孩子端永远有样子)
    if (method === 'GET' && (p === '/kid/theme.css' || p === '/kid/theme.json')) {
      const t = await themeFiles(ws.root, ws.config.kid.theme);
      if (p === '/kid/theme.css') return { status: 200, html: t.css, contentType: 'text/css; charset=utf-8' };
      return { status: 200, json: { ...t.manifest, theme: ws.config.kid.theme, source: t.source, ...(t.error ? { error: t.error } : {}) } };
    }
    if (method === 'GET' && p === '/kid/logo.webp') return { status: 200, file: LOGO_MARK_FILE, contentType: 'image/webp' };
    // 孩子首页的景(包根 assets/scenery/，哪张用在哪见 src/ui/kid/home-scene.ts)
    const scenery = /^\/kid\/scenery\/([a-z0-9-]+\.webp)$/.exec(p);
    if (method === 'GET' && scenery) {
      const file = fileURLToPath(new URL('../../../assets/scenery/' + scenery[1], import.meta.url));
      return existsSync(file) ? { status: 200, file, contentType: 'image/webp' } : { status: 404, json: { error: 'not_found' } };
    }
    // 舞台包(重卡在 iframe 里开)与课包文件:静态,越界 404
    if (method === 'GET' && p.startsWith('/stage/')) {
      if (p === '/stage/') { const html = await stageIndex(); return html === null ? { status: 404, json: { error: 'not_found' } } : { status: 200, html }; }
      const f = await stageAsset(p);
      return f ? { status: 200, file: f.file, contentType: f.contentType } : { status: 404, json: { error: 'not_found' } };
    }
    // 课包某一刻的画面(首页海报、播放器截图的底):烤过的课包服务端现画;没烤过先烤,烤不了 404
    const frame = /^\/api\/bundles\/([a-z0-9][a-z0-9-]*)\/frame\.svg$/.exec(p);
    if (method === 'GET' && frame) {
      const svg = await lectureFrameSvg(ws, frame[1], parseSvgMs(url.searchParams.get('svg')), parseRing(url.searchParams.get('ring')), { bake: ensureBaked });
      return svg === null ? { status: 404, json: { error: 'not_found' } } : { status: 200, body: Buffer.from(svg), contentType: 'image/svg+xml; charset=utf-8' };
    }
    if (method === 'GET' && p.startsWith('/api/bundles/')) {
      const f = await bundleAsset(ws.dirs.bundles, p);
      return f ? { status: 200, file: f.file, contentType: f.contentType } : { status: 404, json: { error: 'not_found' } };
    }
    // 家长端「首页」的接口(/api/parent/*)
    if (p === '/api/parent/member' || p.startsWith('/api/parent/member/')) return await parentMemberRoute(method, url, ctx, body);
    if (p === '/parent/book-guides' && method === 'GET') {
      const model = '/api/parent/books/guides?' + new URLSearchParams({ file: url.searchParams.get('file') ?? '', lesson: url.searchParams.get('lesson') ?? '' });
      return { status: 200, html: `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>随书讲稿</title><link rel="stylesheet" href="/stage/guide-review.css"><div id="root" data-model="${esc(model)}"></div><script type="module" src="/stage/guide-review.js"></script></html>` };
    }
    if (p === '/api/parent/books' || p.startsWith('/api/parent/books/')) return await parentBooksRoute(method, url, ctx, client.upload);
    const phr = await parentHomeRoute(method, p, ctx, body); if (phr) return phr;
    const plr = await parentLookRoute(method, p, url, ctx, body); if (plr) return plr;
    const blr = await bailianRoute(method, p, ctx, body, who); if (blr) return blr;
    // 听写(路由 src/app/dictation/,页面 src/ui/dictation/,规则与存取 src/scenes/dictation/):/dictation 与 /api/dictation/* 交给它;首页的听写卡在 kid-page 画
    const tx = await dictationRoute(method, url, ctx, body); if (tx) return tx;
    if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
    // 工作台:对话原始视图、看原文、老师团、activity、设置——给有技术背景的家长与开发者;家长端在 /parent
    if (p === '/dev') return { status: 200, html: DEV_PAGE };
    // 按钮样张:老师页那颗「头像 + 按住说话」的每一种样子,调动画时看这一页
    if (p === '/dev/voice') return { status: 200, html: VOICE_GALLERY_PAGE };
    // 主屏幕清单用 workspace 的标题，图标共用 cotutor 的纸雕双 C。图标也 no-cache，换了 logo 重加主屏幕就是新的
    if (p === '/manifest.webmanifest') return { status: 200, json: webManifest(ws.config.title), contentType: 'application/manifest+json; charset=utf-8' };
    // 孩子端的离线页(offline-sw.ts):平板打开时电脑关了、睡着了,给「老师们还没到」,不给浏览器的报错
    if (p === '/sw.js') return { status: 200, body: Buffer.from(KID_SW_JS), contentType: 'text/javascript; charset=utf-8', cacheControl: 'no-cache' };
    const icon = /^\/icon-(\d{2,4})\.png$/.exec(p);
    if (icon || APPLE_TOUCH_ICON_PATHS.includes(p)) {
      const n = ICON_SIZES.find((s) => s === (icon ? Number(icon[1]) : 180));
      return n ? { status: 200, file: appIconFile(n), contentType: 'image/png', cacheControl: 'no-cache' } : { status: 404, json: { error: 'not_found' } };
    }
    // 网页图标(src/ui/shared/favicon.ts):所有页面都是 cotutor 的双 C;no-cache:换了 logo 马上见到
    const fav = faviconResponse(p);
    if (fav) return { status: 200, ...fav, cacheControl: 'no-cache' };
    // 试用(--sandbox):孩子端多一条键盘打字(kid-page.ts 的 TRIAL)
    if (p === '/') return { status: 200, html: kidPage(esc(ws.config.title), ws.sandbox ? { trial: true } : {}, await stageVersion(), (await themeFiles(ws.root, ws.config.kid.theme)).version) };
    // 家长端:也是孩子端页面本身,数据走家长接口(答案在、家长的话在),卡锁着;自己的清单,加到主屏幕才不会拿到孩子端那份
    if (p === '/parent') return { status: 200, html: parentPage(esc(ws.config.title)) };
    // 家长端「首页」(设孩子的首页与几项常改的设置)
    if (p === '/parent/home') return { status: 200, html: PARENT_HOME_PAGE };
    if (p === '/parent/courseware') return { status: 200, html: PARENT_COURSEWARE_PAGE };
    if (p === '/parent/books') return { status: 200, html: PARENT_BOOKS_PAGE };
    // 家长端「设置」(设一次就不常动的:课页上老师站哪边)
    if (p === '/parent/settings') return { status: 200, html: PARENT_SETTINGS_PAGE };
    if (p === '/parent/member') return { status: 200, html: PARENT_MEMBER_PAGE };
    // 二维码的打印页:家长端「扫码打开」的「打印 ›」开它(不在孩子端的入口里)
    if (p === '/parent/qr') {
      const info = ctx.listen?.();
      if (!info) return { status: 404, json: { error: 'not_listening' } };
      const parent = url.searchParams.get('to') === 'parent';
      if (parent && !info.https) return familyOnly(method, p);
      return { status: 200, html: qrPage(ws.config.title, info, url.searchParams.get('via') === 'ip' ? 'ip' : 'name', parent ? 'parent' : 'kid') };
    }
    // 录像里孩子的屏幕:家长端录像时开在 iframe 里;直接打开也能看(调试),?tutor=&date=&thread=[&at=时:分:秒]
    if (p === '/reel') return { status: 200, html: kidPage(esc(ws.config.title), { reel: true, trial: Boolean(ws.sandbox) }, await stageVersion(), (await themeFiles(ws.root, ws.config.kid.theme)).version) };
    if (p === '/preview') return { status: 200, html: kidPage(esc(ws.config.title), { preview: true }, await stageVersion(), (await themeFiles(ws.root, ws.config.kid.theme)).version) };
    if (p === '/parent/manifest.webmanifest') return { status: 200, json: webManifest(`${ws.config.title} · 家长`, { startUrl: '/parent', scope: '/parent' }), contentType: 'application/manifest+json; charset=utf-8' };
    return { status: 404, json: { error: 'not_found', path: p } };
  } catch (err) {
    if (err instanceof BusyError) return { status: 409, json: { error: 'busy', message: err.message } };
    if (err instanceof RuntimeError) return { status: 400, json: { error: 'bad_runtime', message: err.message } };
    if (err instanceof ConfigError) return { status: 422, json: { error: 'config', message: err.message } };
    if (err instanceof IndexError) return { status: 500, json: { error: 'index', message: err.message } };
    if (err instanceof UsageError) return { status: 400, json: { error: 'usage', message: err.message } };
    // 地址里的 % 编码写坏了(decodeURIComponent 抛的):是请求不对,不是服务出错
    if (err instanceof URIError) return { status: 400, json: { error: 'bad_request', message: '地址里的 % 编码不对' } };
    throw err;
  }
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 6_000_000) throw new UsageError('请求体超过 6MB');
    chunks.push(c as Buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw new UsageError('请求体不是合法 JSON');
  }
}

/** 这个进程的启动号:每个 JSON 响应都带(x-cotutor-boot)。页面轮询时见它变了 = 服务重起过(多半是换了新代码),空下来就自己重载——iPad 上下拉刷新常拉不到位 */
const BOOT = Date.now().toString(36);

export function createHandler(ctx: AppContext, checkGuides?: (changed?: boolean) => void): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void (async () => {
      let r: RouteResult;
      try {
        const url = new URL(req.url ?? '/', 'http://x');
        const { pathname } = url;
        const method = req.method === 'HEAD' ? 'GET' : (req.method ?? 'GET');
        const secure = 'encrypted' in req.socket && req.socket.encrypted === true;
        // 先判连接，再读请求体、会员会话或 PIN。拒绝时连上传流也不交给各业务入口。
        if (remoteHttp(req.socket) && !isKidPath(pathname, method, url.searchParams)) {
          r = familyOnly(method, pathname);
        } else {
          if (isMemberRequest(url)) {
            const { host, origin } = req.headers;
            const info = ctx.listen?.();
            const scheme = secure ? 'https' : 'http';
            const addr = req.socket.localAddress?.replace(/^::ffff:/, '');
            const hosts = ['127.0.0.1', 'localhost', '[::1]', info && new URL(info.name).hostname, addr?.includes(':') ? '[' + addr + ']' : addr];
            const here = new URL(scheme + '://' + (host || 'invalid'));
            const writing = req.method !== 'GET' && req.method !== 'HEAD';
            if (!host || !hosts.includes(here.hostname) || here.host !== host.toLowerCase() ||
                Number(here.port || (secure ? 443 : 80)) !== req.socket.localPort ||
                ((origin || writing) && origin !== here.origin) || req.headers['sec-fetch-site'] === 'cross-site' ||
                (writing && req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')) {
              throw new UsageError('请从家长端的会员页面操作。');
            }
          }
          const upload = req.method === 'POST' && (pathname === '/api/parent/books/upload' || pathname === '/api/parent/books/import' || pathname === '/api/parent/courseware/upload' || pathname === '/api/kid/courseware/upload') ? req : undefined;
          const body = upload || req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
          // HEAD 照 GET 走路由;Node 对 HEAD 的响应本来就不发正文
          r = await route(method, req.url ?? '/', ctx, body, await ctx.access.whoOf(req), { secure, upload, device: cookieOf(req.headers.cookie, DEVICE_COOKIE), ip: req.socket.remoteAddress });
          // 只在家庭实际使用后唤醒后台，不让检查讲稿拖慢首屏、登录或打开课本。
          if (checkGuides && r.status === 200 && req.headers['sec-fetch-site'] !== 'cross-site' &&
              (req.method === 'GET' && (pathname === '/api/kid/home' || pathname === '/api/parent/books' ||
                pathname === '/api/kid/textbook/lines' && !url.searchParams.has('generation')) ||
               req.method === 'PUT' && ['/api/parent/books/use', '/api/parent/books/auto', '/api/parent/books/shelf'].includes(pathname) ||
               req.method === 'POST' && pathname === '/api/parent/member/login/poll'))
            res.once('finish', () => checkGuides(req.method !== 'GET'));
        }
      } catch (err) {
        r = err instanceof UsageError ? { status: 400, json: { error: 'usage', message: err.message } } : { status: 500, json: { error: 'internal', message: err instanceof Error ? err.message : String(err) } };
        if (r.status === 500) console.error(err);
      }
      // 进程错误可能包含课本绝对路径、配置或模型诊断，不能当作孩子端响应传到另一台设备。
      if (r.status >= 500 && remoteHttp(req.socket)) r = { status: r.status, json: { error: 'unavailable' } };
      if (r.file !== undefined) await sendFile(req, res, r as RouteResult & { file: string });
      else if (r.body !== undefined) {
        res.writeHead(r.status, { 'content-type': r.contentType ?? 'application/octet-stream', 'cache-control': r.cacheControl ?? 'private, max-age=86400', ...(r.download ? { 'content-disposition': `attachment; filename="homework.pdf"; filename*=UTF-8''${encodeURIComponent(r.download)}` } : {}) });
        res.end(Buffer.from(r.body));
      } else if (r.html !== undefined) {
        res.writeHead(r.status, { 'content-type': r.contentType ?? 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        res.end(r.html);
      } else {
        res.writeHead(r.status, { 'content-type': r.contentType ?? 'application/json; charset=utf-8', 'cache-control': r.cacheControl ?? 'no-store', 'x-cotutor-boot': BOOT, ...(r.setCookie ? { 'set-cookie': r.setCookie } : {}) });
        res.end(JSON.stringify(r.json ?? null));
      }
    })();
  };
}
