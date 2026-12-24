/**
 * 发消息 = 拼上下文包 → 请脑(src/brain/,应用直连百炼;同一话题接着它的会话)→ 统一事件落 conversations/<老师>/<日期>.<job>.log → 索引更新
 * (最终文本 → 讲稿的一节 section + 家长尾巴 parentText + 解析提醒 warnings)。
 * 流式:脑的正文随流回报,这里拼当前回复正文 → parseBoard(partial) → 内存里的 partial section(孩子端 pending 条目带着它);讲稿不配音,交给实时的嘴照念。
 * 一老师同时只跑一条(老师还在回上一条就 409),跨天自动新开(索引按本地日期分文件,新文件没有会话就新开)。
 * 话题:一天可多个,每个话题自己的会话(index.sessions[thread]);newThread / 系统消息 / 今天第一条开新话题(不接会话),
 * 指定 thread 接着今天的旧话题(接它的会话),缺省接当前话题。孩子先说的 activity 点进来先「进门」(enter):话题有了、页铺好了、不请脑,
 * 孩子开口那条才是第一轮;没开口就走了的话题不存(leave 删、下次进门扫掉)。
 * 埋点:每轮记 timing(这一轮起的时刻、第一句出来、脑回完,毫秒),家长视图每轮一行。
 * 代码里还叫「进程」的地方指的就是脑这一轮。
 */
import { randomUUID } from 'node:crypto';
import { BOOK_SHOT_B64_MAX, imageSize, jpegFromDataUrl } from '../shared/jpeg.ts';
import { lectureDid, lecturePage, readLecture, storedMarks, type IncomingMark, type Lecture } from './lecture.ts';
import { access, appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { buildContextPack } from './context/context-pack.ts';
import { addMessage, applyRun, jobId, sameRuntime, sessionFor } from './journal/conversation.ts';
import { localDate, localMinute } from '../shared/time.ts';
import { conversationFiles, HOMEWORK_TITLE, pickBookZones, RingIdSchema, RingOutlineSchema, spokeIn, threads } from '../schema/index.ts';
import { bookkeepingPrompt, kidQuestions, textbookHeadings } from '../memory/diary.ts';
import { actsGuide } from '../board/acts-guide.ts';
import { activityBase, usesSchoolProgress, parseActivity, renderTutorSection } from './activity.ts';
import { activityFile } from './activities.ts';
import { readActivity, threadActivity } from './activity-state.ts';
import { lookupTextbook, recallPicture } from './textbook-recall.ts';
import { askedWord } from '../memory/retrieval.ts';
import { createBrain, getRuntime, type BrainExecutor, type BrainRequest, type RunPlan, type ToolSet } from '../brain/index.ts';
import { lineFlags, parseBoard } from '../board/parse.ts';
import { clockLabel, lectureLines } from '../board/lecture.ts';
import type { BoardSection, Device } from '../board/presentation.ts';
import { deriveKidView, truncateReply } from './kid-view.ts';
import { parseSections } from '../board/sections.ts';
import { threadDigest } from './context/thread-digest.ts';
import { type RunEvent, type RunEventEnvelope, type RunEventInput } from '../schema/index.ts';
import { CELL_UNIT, LESSON_CELL_STROKES, LESSON_INK_POINTS, PEN_ASKS, PHOTO_PAGE, PhotoSpaceSchema, type ActivityBase, type Box, type Lesson, type LessonAct, type LessonEvent, type LessonPage, type PagePhoto, canonicalSubject, subjectLang, MEMORY_MAX_PER_TURN, MEMORY_MAX_PER_THREAD, MEMORY_TIDY_CAP, VAULT_PACK_ROLES, resolvePolicy, type ContextPack, type ConversationIndex, type MemoryProposal, type PendingMemory, type ActivityRun, type ConversationMessage, type MessageFrom, type MessageVia, type Policy, type Timing, type Workbook } from '../schema/index.ts';
import { UsageError } from '../shared/errors.ts';
import type { Workspace } from '../schema/index.ts';
import { deleteThread, readIndex, readRunFile, snapshotSources, writeIndex, writeRunFile } from './journal/store.ts';
import { readTextbooks, scanVault, writeVaultMemory, type MemoryPlan } from '../memory/vault.ts';
import { learningContext, type PackReport } from '../memory/context.ts';
import { childChanges, planDiary, planMemory, recoverPending, threadMemory, threadMemoryAdds, writeDiaryBlock } from '../memory/commit.ts';
import { kidSaid } from '../memory/proposals.ts';
import type { Retrieved } from '../memory/retrieval.ts';
import { memoryCount, textHash, tidyMemoryPrompt } from '../memory/vault-notes.ts';
import { TUTOR_RULES_PATH, tutorRulesBody } from './context/tutor-rules.ts';
import { kidInput, type KidAccept } from './kid-input.ts';
import { compatibleLine } from '../shared/qianwen.ts';
import { lookAt } from '../media/vision.ts';
import { illustrationField } from './illustration-ink.ts';
import { paperPoint, SQUARES_SOURCE } from '../schema/book-squares.ts';
import { squareContext } from './context/book-teaching.ts';
import { proseContext, prosePlace, saidEnough, type ProsePlace } from './context/book-prose.ts';
import type { AnswerSheet } from './journal/book-hand-in.ts';
import { proseProgress, gradeProse, readProse, sealProse, wordImage } from './journal/book-prose.ts';
import { gradeSquares, squareHistory, type SquareRule, type SquareSubmission } from './journal/book-grid-grade.ts';
import type { Look } from '../scenes/look.ts';
import { photoPromptFrom, recognizeWith, type Recognize } from '../scenes/photo-words/recognize.ts';
import { missingMathText, missingPhotoSections, readWords, startWords } from '../scenes/photo-words/store.ts';
import { activityKey, canResume, resumableThreads, threadTextbook } from './resume.ts';
import { appendBoard, readBoard } from './journal/board-log.ts';
import { bookSlateParts, clipNote, lessonSlateBits, slateOf, type PageNote } from './context/board-pack.ts';
import { bookGuideContext, cutPracticeFocus, cutPracticeNote, gardenOffer, guideMenu, guideVisitNote, oralPractice, playbackOffer, practiceContext, practiceOffer, practiceOfferNote, practiceProgress } from './context/book-explanation.ts';
import { practiceReply, practiceTurn, type PracticeHistory, type PracticeTurn } from './context/book-practice-reply.ts';
import { attachHomeworkMethods, homeworkExample } from './context/homework-methods.ts';
import { isBookCellId, BookCutActionSchema, BookInkEditSchema, BookPracticePositionSchema, BookPracticeSchema, type BoardEvent, type BookProse, type BookGuidePosition, type BookPracticePosition } from '../schema/index.ts';
import { photoWindow } from '../board/photo-strip.ts';
import { homeworkClues, homeworkQuestion } from '../board/homework-question.ts';
import { cropPhotoDetail } from '../media/photo-detail.ts';
import { bookLesson, lentPages, bookPageOf, fitSection, homeworkLabels, lessonOpen, pageText, photoView, sectionActs, tocEntries, whitePage, type LessonBook, type LessonPhotoText, type LessonSource } from '../board/lesson-fit.ts';
import { readWorkbook } from '../memory/workbook.ts';
import { bookLast, lastSpot, rememberBook } from './journal/book-last.ts';
import { homeworkBookPage, keepPhotos, photoBook, resumePhotoBook, type PhotoBook } from './homework.ts';
import { keepHomeworkCard } from '../memory/homework.ts';
import { turnCardLayout } from '../board/card-run.ts';
import { cardReadings, wordPinyin } from '../memory/card-readings.ts';
import { cutStateKey, dayTitle, draftKey, homeworkPaper, inkRingIds, lessonDone, lessonPage, lessonSection, lessonStep, photoDay, practiceKey } from '../board/lesson.ts';
import { courseAt, courseLesson } from './courseware.ts';
import { courseSource, findCourse, openedCourse } from '../memory/courseware.ts';
import { courseLines, courseImage } from '../memory/course-pages.ts';
import { courseRange } from '../shared/courseware.ts';
import { readLesson, updateLesson } from './journal/lesson-store.ts';
import { gridMode } from '../chalk/kit/book-cut.ts';
import { BOOK_TOC, bookRegions, bookRingAt, RING_ZONE_LIMIT, bookRingLine, bookTeacherLines, bookView, bookZoneInk, photoBookPage, photoText, pickable, workbookPage, workbookPageId, workbookText } from '../chalk/index.ts';
import { bookIndex } from '../memory/textbook-pdf.ts';
import { hasSchoolProgress, readSchoolProgress } from '../memory/school-progress.ts';
import { schoolDay, schoolLocation } from '../schema/school-progress.ts';
import { tutorBooks, bookTitle as volumeTitle } from '../memory/textbook-shelf.ts';
import { lessonActivities, withBookActivities, withWritingActivities } from '../memory/textbook-activities.ts';
import { generationId } from '../memory/textbook-disk.ts';
import { bookZones, kidBookLines } from '../memory/textbook-zones.ts';

/** 课本做底的 activity:家长在按钮上填的这个参数说的是哪一课,进门直接铺它(出厂的课本叫「范围」) */
const ENTER_RANGE = '范围';
/** 给老师的底里列作业本最近这么多天(再早的也在本子里,老师写那天的日子就翻得到) */
const HOMEWORK_TURN_DAYS = 14;
const isMathHomework = (base: ActivityBase | null | undefined, subject?: string): boolean => base === 'homework' && canonicalSubject(subject) === '数学';

/** 讲稿只给本轮选中的一条开入口。请求与回报都从定稿读回出处，孩子端不能指定课本和题区。 */
function offeredExample(last: ConversationMessage | undefined, job: unknown, slot: unknown) {
  if (!last || last.job !== job || last.from !== 'kid' || last.result !== 'ok' || !last.section || last.eval || last.replayOf) return;
  return sectionActs(last.section).find((a): a is Extract<LessonAct, { k: '演示' }> => a.k === '演示' && a.slot === slot);
}

/** 今天只进了门、没开口的话题(不存:进门时、点回首页时删) */
const quietThreads = (index: { messages: readonly ConversationMessage[] }): string[] => [...new Set(threads(index.messages))].filter((th) => !spokeIn(index.messages, th));

export class BusyError extends Error {
  constructor(tutor: string, job: string) {
    super(`${tutor} 还在回上一条(${job}),等它说完再发`);
  }
}

export interface SendInput {
  /** 服务端核过首页入口的 PDF 文件名。 */
  textbook?: string;
  from: MessageFrom;
  /** 从首页的 activity 按钮起的新话题(或 cotutor send --activity):哪个 activity、点的那一刻的参数;记在这条消息上,话题后面每条照它带 */
  activity?: ActivityRun;
  /** 给老师看(窗里的图)时可以是空的 → 「(给老师看,没说话)」 */
  text: string;
  /** 孩子端的动作:「给老师看」或「学过的课文」 */
  action?: ConversationMessage['action'];
  /** 随书讲解在孩子开口那刻的位置及同一帧的 JPEG，随这条问题交付。 */
  guide?: BookGuidePosition;
  guideImage?: string;
  /** 打开草稿时提问，按这次的小问和教材版本核对题图。 */
  practice?: BookPracticePosition & { image?: string };
  /** 运行时名,缺省 cotutor.json 的 runtimes.default */
  runtime?: string;
  /** 开新话题:不 resume、不带旧话题卡上的状态;话题 id = 这条的 job */
  newThread?: boolean;
  /** 接着今天的某个话题聊(话题 id);缺省 = 当前(末条所在的)话题。from: system 的永远开新话题 */
  thread?: string;
  /** 孩子端是什么端(记进消息);缺省当平板横屏 */
  device?: Device;
  /** 哪一台设备(服务端从 cookie 取) */
  deviceId?: string;
  /** 记到哪一天的索引(缺省今天);记账给昨天的话题用 */
  date?: string;
  /** 这轮是记账任务(《obsidian仓库设计.md》§6):resume 那个话题的会话,老师回「## 记账」段,应用写日记 */
  bookkeep?: { thread: string };
  /** 这轮是记账后整理记忆:新会话,「## 记忆」段不受每轮条数上限,孩子端看不到。true = 老师自己那篇;{ activity } = 那个 activity 那篇 */
  tidy?: true | { activity: string };
  /** 这条带的作业照片(相对 workspace 根,已由路由验过在 captures/ 里;R5):进上下文包 photos: 段,老师自己 Read 看图;文字可以空 */
  photos?: string[];
  /** 这条是回放(app/replay.ts):原轮的 job,记进消息;调用方已经把 Runner 指到 evals/ */
  replayOf?: string;
  /** cotutor activity eval 跑的一轮:不写记忆 */
  eval?: true;
  /** 孩子看完小课堂后的第一条:上下文包带 lecture:(课的每句、看的情况、画过的几处),消息记 lecture;again = 问过以后再看一遍又画了 */
  lecture?: { bundle: string; watchedMs: number; finished: boolean; pauses: number; again?: boolean; marks?: IncomingMark[]; log?: { t: number; pos: number; play: boolean }[] };
  /** 孩子从首页哪个按钮进来的,记进消息 */
  via?: MessageVia;
  /** 这一轮走实时:讲稿不配音(拍关就就绪)、交给嘴照念;消息记 live,上下文包带 live:(嘴接住时说的、上一轮念到第几句被打断;请他说的那几拍、应用起的这一轮) */
  live?: NonNullable<ContextPack['live']>;
}

/** 页上一件事记下以后回通话的:say = 嘴照念的(点字的念法);shot = 窗图 */
export type BoardDone = { thread: string; say: string | null; shot?: true };

type ComparedStep = Extract<BoardEvent, { k: 'turn' }>['compared'];
interface LessonSlateOptions extends Pick<SendInput, 'guide' | 'guideImage' | 'practice'> {
  compact: boolean;
  /** 新会话、压缩或上一轮失败时，先前的讲稿可能不在老师的历史里。 */
  refreshGuide: boolean;
  math: boolean;
  verify: string | null;
  kidText: string;
  history?: PracticeHistory;
  fresh: readonly string[];
  /** 孩子这条带来的小课堂观看记录。 */
  did?: readonly string[];
  /** 这节课是否认照片上的字。 */
  reads?: boolean;
}

export interface SendStarted {
  tutor: string;
  date: string;
  job: string;
  /** 这条消息所在的话题 */
  thread: string;
  reelId?: string;
  /** 这节课的 activity 头上写了 reply: mouth:孩子作答以后嘴先答(实时那条线照它走,src/runtime/live/call.ts) */
  reply?: 'mouth';
  /** 这一轮实际收下的圈,让孩子端只标这些,后落的笔留到下一轮。 */
  rings?: { base: string; ids: string[] };
  plan: RunPlan;
  /** 老师说完(进程退出、索引写好)后 resolve */
  done: Promise<ConversationIndex>;
}

interface Active {
  textbook?: string;
  job: string;
  date: string;
  done: Promise<ConversationIndex>;
  /** 还在说的时候已经解析出来的讲稿(句已按 replyMaxChars 截) */
  partial: BoardSection | null;
  /** 这一轮走实时:讲稿不配音 */
  live?: boolean;
  /** 一节课(activity 头上写了 base:):页的文字层从哪来,和这一轮开始时这节课的样子(讲稿里的动作照它落到页上,src/board/lesson-fit.ts) */
  lesson?: { base: ActivityBase; src: LessonSource; at: Lesson; cardBook?: PhotoBook };
}

export type { PackReport } from '../memory/context.ts';
export { BOOK_SHOT_B64_MAX };

/** 课本索引的缓存(相对 workspace 根;能重新生成,不进备份) */
const BOOK_CACHE = '.cotutor/textbooks';
/** 课本上揭开的(盖住的算式)最多几个字:同 [[盖 …]] 一处的上限 */
const BOOK_MARK_CHARS = 12;
/** 孩子还没挪过窗(舞台挪停了才报 view):当他在看第一页,给老师的照它给 */
const firstSheet = (sheets: readonly { top: number; height: number }[]): Box | null => (sheets[0] ? [0, sheets[0].top, 1000, sheets[0].top + sheets[0].height] : null);
const RING_CROP_B64_MAX = 3_800_000; // 原屏像素的局部图;给 4 MiB 的 WS 消息留出笔和框的位置。
/** 舞台交来的图(data:image/jpeg;base64,…)→ 字节;不是 jpeg、太大回 null */
const jpegBytes = (v: unknown): Buffer | null => jpegFromDataUrl(v, BOOK_SHOT_B64_MAX);

/** API 运行时的长话题:上一轮结束时上下文(tokens.context)过了这么多,这一轮整段压缩(2026-10-29 定 32k) */
export const COMPACT_TOKENS = 32_000;

/**
 * 这一轮该不该整段压缩:这个话题最近一轮报的上下文(只有 API 运行时报)过了 COMPACT_TOKENS,而且上一轮不是刚压缩过的
 * (压缩完还过线,说明系统提示与笔记本身就大,再压也小不下去,隔一轮再看)
 */
function dueCompact(messages: readonly ConversationMessage[], ths: readonly string[], thread: string): boolean {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (ths[i] !== thread) continue;
    if (messages[i].compacted) return false;
    if (messages[i].tokens?.context !== undefined) return messages[i].tokens!.context! >= COMPACT_TOKENS;
  }
  return false;
}

/**
 * 上下文包的取材(《obsidian仓库设计.md》§7 每轮那行):课程表命中的时段 + 老师守则(老师)+ 当前学期 + 档案与入口文件的原文(按 entryChars 截)
 * + 参考路径 + 本周计划里本老师的行 + 最近 14 天日记里本学科的「- 观察:」行。
 * 守则与笔记原文总是带上;同一话题里没改过的由 send 换成「未变」。
 */
export async function gatherContext(ws: Workspace, tutor: string, input: { from: MessageFrom; at: Date; agent?: string; query?: string; textbook?: string; referenceBook?: string }, report?: PackReport): Promise<ContextPack & { retrieved: Retrieved[] }> {
  const t = ws.config.tutors[tutor];
  const policy = resolvePolicy(ws.config, tutor);
  const pack: ContextPack = { at: localMinute(input.at), plan: [], recent: [] };
  // vault 那几段(src/memory/context.ts):activity 话题的记忆是它自己的(agent: <老师>/<activity>);档案、入口文件、日记观察照旧共用
  const mem = await learningContext(ws, { at: input.at, textbook: input.textbook, referenceBook: input.referenceBook, agent: input.agent ?? tutor, subject: t?.subject, display: t?.display, teacher: Boolean(t), ...(input.query ? { query: input.query } : {}), limits: { entryChars: policy.contextPack.entryChars, planLines: policy.contextPack.planLines, recent: policy.contextPack.recent } }, report);
  if (mem.slot) pack.slot = mem.slot;
  if (mem.semester) pack.semester = mem.semester;
  if (mem.textbook) pack.textbook = mem.textbook;
  pack.notes = [];
  // 老师的公共守则:机器技能 cotutor-tutor 的原文,排在家长笔记前面(不截;同一话题没改过由 send 换成「未变」)
  try {
    pack.notes.push({ role: 'rules', path: TUTOR_RULES_PATH, text: tutorRulesBody(await readFile(join(ws.root, TUTOR_RULES_PATH), 'utf8')) });
    pack.rules = TUTOR_RULES_PATH;
  } catch {
    pack.rules = `缺:${TUTOR_RULES_PATH} 不在(cotutor refresh 补)`;
  }
  pack.notes.push(...mem.notes);
  pack.profile = mem.profile;
  if (mem.child !== undefined) pack.child = mem.child;
  if (mem.entry !== undefined) pack.entry = mem.entry;
  pack.memory = mem.memory;
  if (mem.teacherMemory) pack.teacherMemory = mem.teacherMemory;
  if (mem.lesson) pack.lesson = mem.lesson;
  if (mem.refs) pack.refs = mem.refs;
  pack.plan = mem.plan;
  pack.recent = mem.recent;
  if (mem.lookup.length) pack.lookup = mem.lookup;
  pack.vault = vaultPack(ws.paths);
  return { ...pack, retrieved: mem.retrieved };
}

/**
 * activity 的那两段:`activity:`(名字、参数)每条都带;
 * 「老师怎么带」那节(按参数裁过、剥了注释)作为一条笔记放进话题第一条(<cotutor-activity>),
 * 续话题没改过写「未变」(同守则)。文件不在、读不了 → activityGuide 写「缺」。返回给这轮的提醒。
 */
export async function attachActivity(ws: Workspace, tutor: string, pack: ContextPack, run: ActivityRun, inSystem = false): Promise<string[]> {
  pack.activity = { name: run.name, params: run.params };
  const path = relative(ws.root, activityFile(ws.root, tutor, run.name)).split(sep).join('/');
  const text = await readFile(join(ws.root, path), 'utf8').catch(() => null);
  if (text === null) {
    pack.activityGuide = `缺:${path} 不在`;
    return [`activity ${run.name}:${path} 不在,老师没拿到「老师怎么带」`];
  }
  const a = parseActivity(text).activity;
  // activity 已经是这个会话的系统提示:不再在第一条里带原文
  if (inSystem) {
    pack.activityGuide = ACTIVITY_IN_SYSTEM;
    return [];
  }
  const body = renderTutorSection(a, { params: run.params });
  if (body === null) return [];
  const notes = pack.notes ?? [];
  const at = notes.findIndex((n) => n.role === 'rules');
  notes.splice(at + 1, 0, { role: 'activityGuide', path, text: body });
  pack.notes = notes;
  pack.activityGuide = path;
  return [];
}

/** activity 在系统提示里时,上下文包 activityGuide 那一行 */
export const ACTIVITY_IN_SYSTEM = '已在你的系统提示里(这个话题的 activity,照它带)';

/**
 * activity 话题的系统提示(九点五):人设与做法都是 activity 自己的。
 *   body   「老师怎么带」按参数裁好、剥了注释
 *   guide  讲稿与动作怎么写(assets/动作怎么写.md)
 *   memory 这个 activity 自己的记忆:agent: <老师>/<activity>,文件名 <老师显示名>·<activity>
 * activity 文件不在、没有「老师怎么带」→ null(系统提示只剩一句「你是这个家的…」)。
 */
export interface ActivityParts {
  body: string;
  guide: string;
  memory: { agent: string; display: string };
}

export async function activityParts(ws: Workspace, tutor: string, run: ActivityRun): Promise<ActivityParts | null> {
  const a = await readActivity(ws, tutor, run.name);
  if (!a?.tutor) return null;
  const body = renderTutorSection(a, { params: run.params }) ?? '';
  return { body, guide: actsGuide(a.cards), memory: activityMemory(ws, tutor, run.name) };
}

/** 一个 activity 自己那篇记忆认谁:agent: <老师>/<activity>,文件名 <老师显示名>·<activity> */
export const activityMemory = (ws: Workspace, tutor: string, activity: string): { agent: string; display: string } => ({ agent: `${tutor}/${activity}`, display: `${ws.config.tutors[tutor]?.display ?? tutor}·${activity}` });

/**
 * 系统提示:activity 话题 = 它的「老师怎么带」+ 讲稿与动作怎么写,上下文包只写一行「已在系统提示里」。
 * 没有 activity 的(记账、整理记忆这种系统任务,以前不走 activity 的话题接着聊):一句「你是这个家的…」,要做什么写在消息里。
 */
async function systemParts(ws: Workspace, tutor: string, act: ActivityParts | null = null): Promise<{ systemBody: string; activityInSystem: boolean }> {
  if (act) return { systemBody: `${act.body}\n\n${act.guide}`, activityInSystem: true };
  return { systemBody: bareSystem(ws, tutor), activityInSystem: false };
}

/** 没有 activity 的那一句系统提示 */
export const bareSystem = (ws: Workspace, tutor: string): string => `你是这个家的${ws.config.tutors[tutor]?.display ?? tutor},对面是一个孩子。`;

/** 这轮带的笔记版本:role → `路径@hash`(记进消息;同一话题下一轮对得上就不再带原文) */
export function noteVersions(pack: ContextPack): Record<string, string> {
  return Object.fromEntries((pack.notes ?? []).map((n) => [n.role, `${n.path}@${textHash(n.text)}`]));
}

/** 续会话时:上一轮这个话题已经带过、版本没变的笔记去掉原文,YAML 里注明「未变」 */
export function dropSeenNotes(pack: ContextPack, seen: Record<string, string>): ContextPack {
  const now = noteVersions(pack);
  const keep = (pack.notes ?? []).filter((n) => seen[n.role] !== now[n.role]);
  const out: ContextPack = { ...pack, notes: keep };
  for (const n of pack.notes ?? []) if (!keep.includes(n)) out[n.role] = `${pack[n.role]}(未变,原文在本话题前面)`;
  return out;
}

/** 这个话题里最近一次记下的笔记版本(新话题、没记过 → {}) */
export function seenNotes(messages: readonly ConversationMessage[], thread: string): Record<string, string> {
  const ths = threads(messages);
  for (let i = messages.length - 1; i >= 0; i--) if (ths[i] === thread && messages[i].notes) return messages[i].notes as Record<string, string>;
  return {};
}

/** 只读工具读得到的目录:workspace 根(作业照片、技能)与 vault(教材、日记) */
export function readDirsOf(ws: Workspace): string[] {
  return [...new Set([ws.root, ws.paths.vault])];
}

/** 不带工具的口头提问，替老师查一个完整字词。教材笔记里的会认、会写分类照旧保留。 */
async function attachWordRecall(pack: ContextPack, ws: Workspace, tutor: string, now: Date, text: string, readOnly = false) {
  const word = askedWord(text);
  if (!word) return;
  const result = await lookupTextbook(ws, tutor, now, word, readOnly).catch(() => '');
  if (result) (pack.lookup ??= []).push('按学校进度查「' + word + '」 ' + result);
}

/** 课堂和干跑都从同一册取进度。干跑即使需要重建索引也不写缓存。 */
async function schoolContext(ws: Workspace, file: string, opts: { index?: LessonBook['index']; readOnly?: boolean; needIndex?: boolean; methods?: boolean } = {}) {
  let index = opts.index;
  try {
    if (!index && (opts.needIndex || await hasSchoolProgress(ws.root))) {
      index = await bookIndex(ws.paths.textbooks, join(ws.root, BOOK_CACHE), file, opts.readOnly) ?? undefined;
      if (!index) throw new Error('课本暂时读不到');
    } else if (!index && opts.methods) {
      index = await bookIndex(ws.paths.textbooks, join(ws.root, BOOK_CACHE), file, 'installed') ?? undefined;
    }
    const at = index?.sha256
      ? schoolLocation(index, (await readSchoolProgress(ws.root, index.sha256)).current)
      : null;
    const title = index?.title ?? volumeTitle(file);
    const schoolProgress = at
      ? `孩子标记《${title}》${at.title ? '〈' + at.title + '〉' : ''}${at.printed ? '第' + at.printed : 'PDF第' + at.page}页${at.on ? '（' + schoolDay(at.on) + '标记）' : ''}。`
      : `《${title}》尚未标记学校进度。`;
    return { index, schoolProgress, mark: at?.page };
  } catch {
    const problem = `《${volumeTitle(file)}》的学校进度暂时读不到。`;
    return { index, problem, schoolProgress: problem };
  }
}

/** 干跑:现在给这位老师发这句话,上下文包会是什么样、每段从哪来、截了多少;不起模型、不写盘 */
export async function packDryRun(ws: Workspace, tutor: string, input: { from: MessageFrom; at: Date; text: string; activity?: ActivityRun }): Promise<{ prompt: string; pack: ContextPack; report: PackReport }> {
  const t = ws.config.tutors[tutor];
  if (!t) throw new UsageError(`没有叫 ${tutor} 的老师;cotutor.json 的 tutors 里有:${Object.keys(ws.config.tutors).join('、')}`);
  const report = {} as PackReport;
  const act = input.activity ? await activityParts(ws, tutor, input.activity) : null;
  const def = input.activity && await readActivity(ws, tutor, input.activity.name);
  const file = usesSchoolProgress(def) ? (await tutorBooks(ws, tutor, input.at)).active : null;
  const textbook = def?.base === 'textbook' ? file ?? undefined : undefined;
  const methods = input.from === 'kid' && isMathHomework(def ? activityBase(def) : null, t.subject);
  const referenceBook = methods ? file ?? undefined : undefined;
  const pack = await gatherContext(ws, tutor, { from: input.from, at: input.at, textbook, referenceBook, ...(input.from === 'kid' ? { query: input.text } : {}), ...(act ? { agent: act.memory.agent } : {}) }, report);
  if (file && input.from === 'kid') {
    const school = await schoolContext(ws, file, { readOnly: true, methods });
    pack.schoolProgress = school.schoolProgress;
    if (methods && school.index && !school.problem) await attachHomeworkMethods(ws, pack, {
      index: school.index, mark: school.mark, at: input.at, activity: input.activity, speech: input.text,
    });
  }
  const policy = resolvePolicy(ws.config, tutor);
  if (policy.tools !== 'on' && input.from === 'kid' && usesSchoolProgress(def) && canonicalSubject(t.subject) === '语文')
    await attachWordRecall(pack, ws, tutor, input.at, input.text, true);
  // 和 send 同一条规矩:孩子的话不带工具时,只有工具才用得上的路径不进包
  if (policy.tools !== 'on' && input.from === 'kid') { delete pack.refs; delete pack.vault; }
  const parts = await systemParts(ws, tutor, act);
  if (input.activity) await attachActivity(ws, tutor, pack, input.activity, parts.activityInSystem);
  return { prompt: buildContextPack(pack, input.text, policy.contextPack), pack, report };
}

/** 上下文包的 vault: 段:root 绝对,其余角色相对 root;在 root 外面(家长把日记指到别处)就给绝对路径 */
export function vaultPack(paths: Workspace['paths']): NonNullable<ContextPack['vault']> {
  const root = paths.vault;
  const out: NonNullable<ContextPack['vault']> = { root };
  for (const r of VAULT_PACK_ROLES) {
    const p = paths[r];
    if (!p) continue;
    const rel = relative(root, p);
    out[r] = !rel || rel.startsWith('..') || isAbsolute(rel) ? p : rel.split(sep).join('/');
  }
  return out;
}

export class Runner {
  private readonly active = new Map<string, Active>();
  // 关闭通话和点回首页走两条连接。等已收到的落笔写完，才可清掉没开口的话题。
  private readonly writing = new Map<string, Set<Promise<void>>>();
  trackBoard(tutor: string, work: Promise<void>): void {
    const pending = this.writing.get(tutor) ?? new Set<Promise<void>>();
    this.writing.set(tutor, pending);
    pending.add(work);
    const done = () => { pending.delete(work); if (!pending.size) this.writing.delete(tutor); };
    void work.then(done, done);
  }
  /** 还在后台跑的资产生成(测试与关服前 flush) */
  private readonly background = new Set<Promise<void>>();
  private readonly getWs: () => Workspace;
  private readonly opts: { now?: () => Date; env?: NodeJS.ProcessEnv; look?: Look };
  private readonly listeners = new Set<(e: RunEventEnvelope) => void>();
  /** noteEvent 每个事件文件一条追加链 */
  private readonly notes = new Map<string, Promise<void>>();
  /** 脑执行:请模型、读输出(src/brain/) */
  readonly brain: BrainExecutor;
  /** key、假端点从哪读的环境(测试注入) */
  get env(): NodeJS.ProcessEnv | undefined {
    return this.opts.env;
  }
  /** 当前的 workspace(cotutor.json 热重载后是新的;实时老师经它拿) */
  get ws(): Workspace {
    return this.getWs();
  }
  /** 认照片上的字词交给谁看(测试注入假的);COTUTOR_VISION_ENDPOINT:测试与探针指到假百炼 */
  private readonly look: Look;
  constructor(getWs: () => Workspace, opts: { now?: () => Date; env?: NodeJS.ProcessEnv; look?: Look } = {}) {
    this.getWs = getWs;
    this.opts = opts;
    const env0 = opts.env ?? process.env;
    const vision = env0.COTUTOR_VISION_ENDPOINT || undefined;
    // 脑指到了假百炼(测试、探针)而看图没指:不连真的,当没认成
    const offline = Boolean(env0.COTUTOR_BRAIN_ENDPOINT) && !vision;
    this.look = opts.look ?? (offline ? async () => ({ ok: false as const, error: 'no_endpoint', ms: 0 }) : (o) => lookAt({ ...o, env: opts.env, ...(vision ? { endpoint: vision } : {}) }));
    // API 运行时的 key 与配音、画图同一套选法(~/.config/cotutor/):Token Plan 有这个模型就走它,否则百炼按量;只有按量 key、没有业务空间 id 也能用(走公网域名)。
    // COTUTOR_BRAIN_ENDPOINT:测试与探针指到假百炼
    const env = opts.env ?? process.env;
    this.brain = createBrain({ workspace: () => { const ws = this.getWs(); return { config: ws.config, root: ws.root }; }, line: (model) => compatibleLine(model, env), endpoint: env.COTUTOR_BRAIN_ENDPOINT || undefined });
  }

  /** 课本交整张答卷和待批原笔，和拍照认字共用视觉模型及离线保护。 */
  squareGrade(page: Extract<LessonPage, { kind: 'book' }>, submission?: SquareSubmission | SquareSubmission[], rule?: SquareRule, work?: SquareSubmission['strokes'], oral?: string, paper?: AnswerSheet) {
    const ws = this.getWs();
    return gradeSquares(ws.root, page, ws.config.dictation.model, this.look, submission, rule, work, oral, paper);
  }

  /** 语文跟学交卷。批的是已存下的笔迹，不收孩子端另传的图 */
  proseGrade(source: string, page: number, zone: string, prose: BookProse) {
    const ws = this.getWs();
    return gradeProse(ws.root, source, page, zone, prose, ws.config.dictation.model, this.look);
  }

  /** 孩子端发一条的验与拼(HTTP 与实时老师共用,./kid-input.ts):拼成 send 的入参,或回 reject;不起老师 */
  accept(tutor: string, body: unknown, date: string, deviceId?: string | null, entering = false): Promise<KidAccept> {
    return kidInput(this.getWs(), tutor, body, date, deviceId, entering, this.opts.now?.() ?? new Date());
  }

  /**
   * 一节课里孩子在页上做了一件事(实时那条连接报来的,src/runtime/live/call.ts 的 {t:'board'}):验过、落进这节课的状态、记进板的日志,不起老师。
   * base 是孩子那头现在铺的那一页(页的 id);和这节课现在的页对不上(他那头还没换过来)就不落。
   *  - 落一笔 {k:'stroke', pts, strip?}、擦掉 {k:'wipe'}、白纸条里的方向盘转了 {k:'turn', item, deg}:不念、不催,他按「给老师看」或开口时随那一轮交
   *  - 窗停下来 {k:'view', box}:照页的文字层说成一句(「第 55 页:第 7 段」「第 1 张:第 3 题」)记下
   *  - 窗里的图 {k:'shot', box, image}(jpeg data URL):只留最新一张,下一轮附给老师;不算孩子动了手
   *  - 点字 {k:'pick', text}:回这个字词的念法(照片上认字时模型写好的「傍,傍晚的傍」,嘴照念;没有就念它自己);揭开 {k:'reveal', text}:嘴不念
   *  - 自己翻页 {k:'open', title}:目录上点了一课(title 是目录上那一项,tocEntries),在一课里按「目录」回去(title = 目录,窗停在刚才那一课那一行),或翻到上一课、下一课(目录上的另一项)。
   *    照这本书的目录翻过去、记进板的日志;点的是一课就记下这本书翻到哪了(book-last)。不叫老师:下一轮「孩子做的」说他自己翻到了哪
   *  - 数学课本选题和收草稿 {k:'practice', question?}，提示或示范开始、播完 {k:'guided', key, help, done?:true}，按原笔擦除、撤回、清空、恢复 {k:'editInk', target, op, strokes?}，都不叫老师
   *  - 课本教具操作 {k:'cut', key, revision, generation?, action}，每次松手最多交一步，随课保存
   *  - 点读了一回 {k:'read', from, to, done?, rate?}(rate = 不是 1× 的倍速)(课本上点了标题或段首,孩子端放的配音;读到停下才报):记一笔,不叫老师
   *  作业本是连着滚的一整本:孩子滚到哪天、在目录上点了哪天都是挪窗(view),窗停下来说成「11月20日第 1 张:第 3 题」
   * 话题不是今天的一节课、东西不对:回 null,什么都不记
   */
  async boardEvent(tutor: string, date: string, body: unknown): Promise<BoardDone | null> {
    const ws = this.getWs();
    if (!body || typeof body !== 'object') return null;
    const b = body as Record<string, unknown>;
    if (typeof b.thread !== 'string' || typeof b.base !== 'string') return null;
    const thread = b.thread;
    const index = await readIndex(ws, tutor, date);
    const ths = threads(index.messages);
    const first = index.messages.find((_, i) => ths[i] === thread);
    if (!first?.base) return null;
    if (first.base === 'courseware' && (await courseLesson(ws, tutor, date, thread))?.lesson.at !== b.base) return null;
    if (b.k === 'example') {
      const act = offeredExample(index.messages[ths.lastIndexOf(thread)], b.job, b.slot);
      if (first.base !== 'homework' || b.base !== PHOTO_PAGE || !act) return null;
      const at = (this.opts.now ?? (() => new Date()))().toISOString();
      await appendBoard(ws, tutor, date, thread, { at, k: 'example', base: b.base, printed: act.printed, name: act.name, done: b.done === true });
      return null;
    }
    return this.boardStep(ws, tutor, date, thread, b.base, b);
  }

  /** boardEvent 的后半:话题与页已经验过 */
  private async boardStep(ws: Workspace, tutor: string, date: string, thread: string, base: string, b: Record<string, unknown>): Promise<BoardDone | null> {
    const at = (this.opts.now ?? (() => new Date()))().toISOString();
    /** 落进这节课的状态,回落完的样子;那一页不是现在的就不落(回 null) */
    const step = async (ev: LessonEvent, crop?: { id: string; jpeg: Buffer }): Promise<Lesson | null> => {
      let after = null as Lesson | null;
      await updateLesson(ws, tutor, date, thread, (l) => {
        if (l.at !== base) return l;
        const p = lessonPage(l);
        if (ev.t === 'stroke' && ev.ring && (!p || (p.kind !== 'workbook' && !(p.kind === 'book' && p.layout !== 'prose' && p.title !== BOOK_TOC)) || p.open.some((o) => PEN_ASKS.includes(o)))) {
          after = lessonStep(l, { ...ev, ring: undefined });
        } else after = lessonStep(l, ev);
        if ((ev.t === 'cut' || ev.t === 'editInk') && after === l) { after = null; return l; }
        return after;
      }, crop);
      return after;
    };
    if (b.k === 'ringSecond') {
      if (typeof b.job === 'string') await step({ t: 'ringSecond', job: b.job });
      return null;
    }
    if (b.k === 'open') {
      if (typeof b.title !== 'string' || !b.title || b.title.length > 80) return null;
      const cur = lessonPage(await readLesson(ws, tutor, date, thread));
      if (!cur || cur.id !== base || cur.kind !== 'book') return null;
      const now = (this.opts.now ?? (() => new Date()))();
      const { book } = await this.bookOf(ws, tutor, now, cur.src);
      const toc = b.title === BOOK_TOC;
      // 目录上点一课;一课里回目录,或翻到上一课、下一课(目录上的另一项);同一课、目录上点目录不翻
      if (!book || book.file !== cur.src || b.title === cur.title) return null;
      const entries = tocEntries(book)?.entries ?? [];
      const page = toc ? bookPageOf(book, null) : (entries.find((e) => b.entry ? e.page.entry === b.entry : e.title === b.title)?.page ?? null);
      if (!page) return null;
      const back = toc ? entries.find((e) => e.title === cur.title)?.box : undefined;
      let ok = false;
      await updateLesson(ws, tutor, date, thread, (l) => {
        if (l.at !== base) return l;
        ok = true;
        const s = lessonStep(l, { t: 'act', act: { k: '翻', page } });
        return back ? lessonStep(s, { t: 'view', box: back }) : s;
      });
      if (!ok) return null;
      await appendBoard(ws, tutor, date, thread, { at, k: 'open', text: page.title, base: page.id });
      if (!toc) await rememberBook(ws, book.file, page.title, now, undefined, page.entry, book.index.sha256);
      return { thread, say: null };
    }
    // 点读了一回:只记一笔(读到哪停的),不念、不叫老师——他在听课文
    if (b.k === 'read') {
      const int = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 999;
      if (!int(b.from) || !int(b.to)) return null;
      const cur = lessonPage(await readLesson(ws, tutor, date, thread));
      if (!cur || cur.id !== base || cur.kind !== 'book') return null;
      const rate = b.rate === 0.5 || b.rate === 0.75 || b.rate === 1.25 ? b.rate : undefined;
      await appendBoard(ws, tutor, date, thread, { at, k: 'read', base, from: b.from, to: b.to, ...(b.done === true ? { done: true as const } : {}), ...(rate ? { rate } : {}) });
      return { thread, say: null };
    }
    // 点读一块:孩子点了分块里的一块听它的念法、按 ▶ 读完一个单元(课本的一题一组一栏、拍的英语书的一个栏目;声音孩子端自己放),记一笔,不叫老师
    if (b.k === 'hear') {
      if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 60) return null;
      const cur = lessonPage(await readLesson(ws, tutor, date, thread));
      if (!cur || cur.id !== base || (cur.kind !== 'book' && !(cur.kind === 'photo' && cur.read))) return null;
      await appendBoard(ws, tutor, date, thread, { at, k: 'hear', base, text: b.text.trim() });
      return { thread, say: null };
    }
    // 孩子收了老师写的那张田字格(×、长按了别的字、翻页):不记板的日志,不叫老师
    if (b.k === 'unhanzi') {
      if (typeof b.n !== 'number' || !Number.isInteger(b.n) || b.n < 0) return null;
      return (await step({ t: 'hanziOff', n: b.n })) ? { thread, say: null } : null;
    }
    if (b.k === 'turn') {
      if (typeof b.item !== 'string' || b.item.length > 60 || typeof b.deg !== 'number' || !Number.isFinite(b.deg)) return null;
      return (await step({ t: 'turn', item: b.item, deg: b.deg })) ? { thread, say: null } : null;
    }
    if (b.k === 'practice') {
      const question = b.question == null ? undefined : BookPracticeSchema.safeParse(b.question).data;
      if (b.question != null && !question) return null;
      return await step({ t: 'practice', question }) ? { thread, say: null } : null;
    }
    if (b.k === 'cut') {
      const position = BookPracticePositionSchema.safeParse(b).data;
      const action = BookCutActionSchema.safeParse(b.action).data;
      if (!position || !action) return null;
      const { key, revision, generation } = position;
      // 只在开板时查教材。之后每步由 lessonStep 在落盘时核对当前页、小问、版本和开板状态。
      if (action.op === 'open') {
        const l = await readLesson(ws, tutor, date, thread), page = lessonPage(l), q = l.practice;
        if (page?.id !== base || page.kind !== 'book' || page.layout !== 'math' || !page.notebook || !q || practiceKey(q) !== key) return null;
        const { book } = await this.bookOf(ws, tutor, this.opts.now?.() ?? new Date(), page.src, generation);
        if (!book || book.index.sha256 !== page.notebook.source || (generation && generationId(book.index) !== generation)) return null;
        const paper = pageText(page, { book });
        const tool = practiceContext(q, paper.zones, 0)?.cut;
        if (!tool || tool.mode !== (action.mode ?? 'stair')) return null;
        const pages = lentPages(book, paper.pages, paper.zones, bookLesson(book.index, page.entry ?? page.title)?.entry);
        if (kidBookLines(book.index.sha, pages, paper.zones).revision !== revision) return null;
        return await step({ t: 'cut', key, revision, action: { ...action, tool } }) ? { thread, say: null } : null;
      }
      return await step({ t: 'cut', key, revision, action }) ? { thread, say: null } : null;
    }
    if (b.k === 'guided') {
      if (typeof b.key !== 'string' || (b.help !== 'hint' && b.help !== 'example')) return null;
      if (b.done !== undefined && b.done !== true) return null;
      if (b.method !== undefined && (typeof b.method !== 'string' || !b.method || b.method.length > 80)) return null;
      if (b.peek !== undefined && (b.peek !== true || !b.method || b.help !== 'hint')) return null;
      return await step({ t: 'guided', key: b.key, help: b.help, ...(b.method ? { method: b.method } : {}),
        ...(b.peek ? { peek: true } : {}), ...(b.done ? { done: true } : {}) }) ? { thread, say: null } : null;
    }
    if (b.k === 'editInk') {
      const edit = BookInkEditSchema.safeParse(b).data;
      if (!edit) return null;
      const after = await step({ t: 'editInk', ...edit });
      if (!after) return null;
      const draft = after.practice && edit.target === draftKey(after.practice) ? practiceKey(after.practice) : undefined;
      await appendBoard(ws, tutor, date, thread, { at, k: 'ink', base, draft, edit: edit.op });
      return { thread, say: null };
    }
    if (b.k === 'stroke' || b.k === 'wipe') {
      const pts = b.k === 'stroke' && Array.isArray(b.pts) ? b.pts.slice(0, LESSON_INK_POINTS) : [];
      const ok = pts.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100_000));
      if (b.k === 'stroke' && (!pts.length || !ok)) return null;
      const id = b.k === 'stroke' && b.ring === true && b.strip === undefined ? RingIdSchema.safeParse(b.ringId).data : undefined;
      const outline = id ? RingOutlineSchema.safeParse(b.outline).data : undefined;
      let ring = id && outline ? { id, outline } : undefined;
      let ringText = '';
      if (ring) {
        const lesson = await readLesson(ws, tutor, date, thread);
        const p = lessonPage(lesson);
        if (p?.id === base && (p.kind === 'book' || p.kind === 'workbook') && !p.open.some((o) => PEN_ASKS.includes(o))) {
          const src = await this.lessonSource(ws, tutor, p.kind === 'book', lesson);
          const subject = p.kind === 'workbook' ? src.workbooks?.[p.src]?.subject : null;
          if (p.kind === 'workbook' && subject !== '数学' && subject !== '科学') ring = undefined;
          else {
            const t = pageText(p, src);
            const hit = bookRingAt(pts as [number, number][], t.pages, t.sheets, t.zones);
            if (hit) ringText = bookRingLine(hit.result);
          }
        }
      }
      const jpeg = ring && jpegFromDataUrl(b.crop, RING_CROP_B64_MAX);
      if (typeof b.strip === 'string' && b.strip.length > 150) return null;
      const after = await step(b.k === 'stroke' ? { t: 'stroke', pts: pts as [number, number][], ...(typeof b.strip === 'string' ? { strip: b.strip } : {}), ring } : { t: 'wipe' }, ring && jpeg ? { id: ring.id, jpeg } : undefined);
      if (!after) return null;
      const draft = after.practice && b.strip === '@' + draftKey(after.practice) ? practiceKey(after.practice) : undefined;
      await appendBoard(ws, tutor, date, thread, { at, k: 'ink', base, draft, ...(ringText && lessonPage(after)?.kid.rings?.some((r) => r.id === id) ? { text: ringText } : {}), ...(b.k === 'wipe' ? { wipe: true as const } : {}) });
      return { thread, say: null };
    }
    // 课本的田字格里写了一笔、擦掉了:这一格的笔画整个换掉(空的 = 擦干净了)
    if (b.k === 'cell') {
      const strokes = Array.isArray(b.strokes) ? b.strokes : null;
      if (typeof b.id !== 'string' || !isBookCellId(b.id)) return null;
      const id = b.id;
      const pt = (p: unknown): boolean => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && paperPoint(p[0], p[1]);
      if (!strokes || strokes.length > LESSON_CELL_STROKES || !strokes.every((st) => Array.isArray(st) && st.length > 0 && st.length <= LESSON_INK_POINTS && st.every(pt))) return null;
      if (strokes.some(st => st.some(([x, y]: number[]) => x < 0 || x > CELL_UNIT || y > CELL_UNIT))) {
        const role = await withWritingActivities(ws.root, Number(id.split('.')[0]), () => illustrationField(id)?.role);
        if (role !== 'keysWork' && role !== 'gridWork') return null;
      }
      const after = await step({ t: 'cell', id: b.id, strokes: strokes as [number, number][][] });
      if (!after) return null;
      const model = typeof b.text === 'string' && b.text.length <= 4 && b.text.trim() ? b.text.trim() : undefined;
      await appendBoard(ws, tutor, date, thread, { at, k: 'cell', base, id: b.id, ...(model ? { text: model } : {}), ...(b.blank === true ? { blank: true as const } : {}), ...(strokes.length ? {} : { clear: true as const }) });
      return { thread, say: null };
    }
    if (b.k === 'view' || b.k === 'shot') {
      const box = Array.isArray(b.box) && b.box.length === 4 && b.box.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (b.box as [number, number, number, number]) : null;
      const shot = b.k === 'shot' ? jpegBytes(b.image) : null;
      if (!box || (b.k === 'shot' && !shot)) return null;
      const lesson = await readLesson(ws, tutor, date, thread);
      const page = lessonPage(lesson);
      if (!page || page.id !== base) return null;
      // 窗里的图:语文课本、目录不要(课文就是字,都在页的文字层里,每轮多一张图只多花钱);数学、科学课本、照片、白纸要(数、图、孩子写的在图上);
      // 语文课本上孩子在田字格里写了字也要(写成什么样只有图上有)
      const wrote = Object.keys(page.kid.cells ?? {}).length > 0;
      if (shot && page.kind === 'book' && (page.layout === 'prose' || page.title === BOOK_TOC) && !wrote) return null;
      const src = page.kind === 'courseware' ? { book: null } : await this.lessonSource(ws, tutor, page.kind === 'book', lesson);
      const t = pageText(page, src);
      const space = page.kind === 'photo' && page.day && b.space ? PhotoSpaceSchema.safeParse(b.space).data : undefined;
      const photoBox = page.kind === 'photo' && page.day ? photoWindow(space ?? null, box) : undefined;
      const text = (page.kind === 'courseware' ? '第 ' + courseAt(page, { ...lesson, view: box }) + ' 页' : photoBox && photoBox[3] === photoBox[1] ? '题下的白纸条' : page.kind === 'white' ? '白纸' : page.kind === 'photo' ? photoView(page, t, photoBox ?? box) : bookView(t.pages, t.sheets, t.blocks, lesson.practice?.box ?? box, '页', { labels: page.kind === 'workbook' })).slice(0, 80);
      if (shot) {
        if (page.kind === 'courseware' && !await step({ t: 'view', box })) return null;
        const file = conversationFiles(ws.dirs.conversations, tutor, date).shot(thread);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, shot);
        await rename(`${file}.tmp`, file);
        await appendBoard(ws, tutor, date, thread, { at, k: 'shot', text, base, ...(photoBox ? { photoBox } : {}) });
        return { thread, say: null, shot: true };
      }
      await appendBoard(ws, tutor, date, thread, { at, k: 'view', text, base, ...(photoBox ? { photoBox } : {}) });
      await step({ t: 'view', box, space });
      // 这一册翻到哪、窗停在哪(下次进门摆回来);目录不记
      if (page.kind === 'book' && page.title !== BOOK_TOC) await rememberBook(ws, page.src, page.title, new Date(at), box, page.entry, src.book?.index.sha256);
      else if (page.kind === 'workbook') await rememberBook(ws, workbookPageId(page.src), page.title, new Date(at), box);
      return { thread, say: null };
    }
    // 揭开的可以是盖住的算式(盖: 6×4=24),不只是字词
    if ((b.k !== 'pick' && b.k !== 'reveal') || typeof b.text !== 'string' || !(pickable(b.text) || (b.k === 'reveal' && b.text.trim().length > 0 && Array.from(b.text).length <= BOOK_MARK_CHARS))) return null;
    const text = b.text;
    if (!(await step(b.k === 'reveal' ? { t: 'reveal', text } : { t: 'pick', text }))) return null;
    await appendBoard(ws, tutor, date, thread, { at, k: b.k, text, base });
    // 揭开:露出来就够了,嘴不念(他在自己认)
    if (b.k === 'reveal') return { thread, say: null };
    // 照片上认字时模型写好了念法(「傍,傍晚的傍」)就念它
    const page = lessonPage(await readLesson(ws, tutor, date, thread));
    for (const ph of page?.kind === 'photo' ? page.photos : []) {
      const item = (await readWords(join(ws.root, ph.src)))?.items.find((x) => x.text === text && x.say?.trim());
      if (item) return { thread, say: item.say!.trim() };
    }
    return { thread, say: text };
  }

  /** 讲稿里的动作落到页上(src/board/lesson-fit.ts):照这一轮开始时这节课的样子一个一个落;不铺页的原样 */
  private fitBoard(section: BoardSection, active: Active, warnings: readonly string[]): { section: BoardSection; why: string[] } {
    if (!active.lesson) return { section, why: [] };
    return fitSection(section, active.lesson.at, active.lesson.src, warnings);
  }

  /** 话题绑定的课本。只有没指定册的场景才取在学册;教材目录下没有、读不了回 problem(给老师的底、家长端) */
  private async bookOf(ws: Workspace, tutor: string, now: Date, file?: string | null, generation?: string): Promise<{ book: LessonBook | null; problem?: string }> {
    const subject = canonicalSubject(ws.config.tutors[tutor]?.subject);
    const name = file === undefined ? (await tutorBooks(ws, tutor, now)).active : file;
    if (!name) return { book: null, problem: `教材文件夹里没有${subject || '这一科'}的课本 PDF` };
    const index = await bookIndex(ws.paths.textbooks, join(ws.root, BOOK_CACHE), name, false, generation).catch((e: unknown) => { void e; return null; });
    if (!index) return { book: null, problem: `课本《${name}》读不出来` };
    const zones = await bookZones(ws.paths.textbooks, join(ws.root, BOOK_CACHE), index);
    const problems = [...index.problems, ...zones.problems];
    return { book: { file: name, index, zones }, ...(problems.length ? { problem: `课本《${name}》:${problems.join(';')}` } : {}) };
  }

  /** 照片页上每张认出的字(还没认、没认成的没有);running = 还在认的那几张 */
  private async photoTexts(ws: Workspace, l: Lesson): Promise<{ photos: Record<string, LessonPhotoText>; running: string[] }> {
    const photos: Record<string, LessonPhotoText> = {};
    const running: string[] = [];
    for (const p of l.pages) {
      if (p.kind !== 'photo') continue;
      for (const ph of p.photos) {
        const rec = await readWords(join(ws.root, ph.src));
        if (!rec) continue;
        if (rec.state === 'running') running.push(ph.src);
        const needsSections = rec.state === 'done' && missingPhotoSections(rec);
        photos[ph.src] = {
          items: rec.items.flatMap((x) => (x.box ? [{ text: x.text, box: x.box }] : [])), lines: rec.lines ?? [], ...(rec.cells?.length ? { cells: rec.cells } : {}),
          questions: needsSections ? [] : rec.questions ?? [],
          ...((rec.state !== 'done' && !rec.mathReview) || needsSections ? { questionsPending: true } : {}),
          ...(needsSections ? { needsSections: true } : {}), ...(rec.mathReview ? { mathReview: rec.mathReview } : {}),
        };
      }
    }
    return { photos, running };
  }

  /** 页的文字层从哪来(找框、说窗里是哪):课本(要的话)、照片认出的字、小课堂的每一句、铺过的练习册 */
  private async lessonSource(ws: Workspace, tutor: string, withBook: boolean, l: Lesson): Promise<LessonSource> {
    const page = withBook && lessonPage(l);
    const book = page && page.kind === 'book' ? (await this.bookOf(ws, tutor, this.opts.now?.() ?? new Date(), page.src)).book : null;
    return { book, photos: (await this.photoTexts(ws, l)).photos, lecture: await this.lectureOf(ws, l), workbooks: await this.workbooksOf(ws, l) };
  }

  /** 这节课铺过的练习册(现读 vault 的练习册/;读不出来的不在里面) */
  private async workbooksOf(ws: Workspace, l: Lesson): Promise<Record<string, Workbook>> {
    const out: Record<string, Workbook> = {};
    for (const p of l.pages) {
      if (p.kind !== 'workbook' || out[p.src]) continue;
      const r = await readWorkbook(ws.paths.workbooks, p.src);
      if ('wb' in r) out[p.src] = r.wb;
    }
    return out;
  }

  /** 这节课铺着的小课堂(页集里那一页的课包或视频);没有、读不出来 → null */
  private async lectureOf(ws: Workspace, l: Lesson): Promise<LessonSource['lecture']> {
    const p = l.pages.find((x) => x.kind === 'lecture');
    const got = p && p.kind === 'lecture' ? await readLecture(ws, p.bundle) : null;
    return got ? { bundle: got.id, clock: got.clock } : null;
  }

  /** 这一条带的照片的宽高(照片页照它排);读不出的不铺 */
  private async photoSizes(ws: Workspace, photos: readonly string[]): Promise<PagePhoto[]> {
    const out: PagePhoto[] = [];
    for (const src of photos) {
      const size = imageSize(await readFile(join(ws.root, src)).catch(() => Buffer.alloc(0)));
      if (size) out.push({ src, ...size });
    }
    return out;
  }

  /**
   * 一节课(activity 头上 base:)这一轮开始时的样子:从小课堂按钮进来的先铺那堂课;课本做底的先铺目录;练习册铺参数说的那一册(读不出来铺白纸,给家长记一句);
   * 这一条带的照片接在照片页后面(没有就开一页);
   * 作业本(base: homework):还没铺作业本就铺(最近拍过的那些天,今天拍过的也在;一张没拍过也铺,舞台只画最后那张白纸),拍来的接在后面;
   * 这一条带的照片抄进作业本(src/runtime/homework.ts)。
   * 练习册还没有页就铺一张白纸页。落盘,回页的文字层从哪来、这节课现在的样子。
   * 孩子端照同样的规矩先落在自己那一份上(拍的照片发出去就铺、不等老师)
   */
  private async lessonOn(ws: Workspace, tutor: string, now: Date, date: string, thread: string, base: ActivityBase, photos: readonly string[], lecture: Lecture | null, material: { workbook: string | null; course?: string | null; bookTitle?: string; read?: boolean; want?: string | null; archive?: boolean }): Promise<{ src: LessonSource; lesson: Lesson; problem?: string; running: string[] }> {
    if (base === 'courseware') {
      if (photos.length || lecture || !material.course) throw new UsageError('请从课件夹打开课件');
      const state = await courseLesson(ws, tutor, date, thread, { open: material.course, now });
      if (!state) throw new UsageError('这份课件现在看不了');
      return { src: { book: null }, lesson: state.lesson, running: [] };
    }
    const { workbook, bookTitle, want = null } = material;
    const got = base === 'textbook' ? await this.bookOf(ws, tutor, now, bookTitle ?? null) : { book: null };
    const { book } = got;
    let problem = 'problem' in got ? got.problem : undefined;
    const wbRead = base === 'workbook' ? (workbook ? await readWorkbook(ws.paths.workbooks, workbook) : { why: '这个 activity 没给练习册参数' }) : null;
    if (wbRead && 'why' in wbRead) problem = `练习册:${wbRead.why}`;
    const last = book ? await lastSpot(ws, book.file) : null;
    const wbLast = workbook ? await lastSpot(ws, workbookPageId(workbook)) : null;
    const sizes = await this.photoSizes(ws, photos);
    // 数学的照片上点的是数和算式,不弹田字格(同数学课本)
    const subject = canonicalSubject(ws.config.tutors[tutor]?.subject);
    const pick = subject !== '数学';
    // 作业本(这一条的照片抄进去之前的;这节课铺过就不再读)
    const hw = base === 'homework' ? photoBook(ws, tutor, bookTitle) : null;
    const hwBook = hw && !(await readLesson(ws, tutor, date, thread)).pages.some((p) => p.id === PHOTO_PAGE) ? await homeworkBookPage(ws, hw, date, pick, material.read === true) : null;
    const lesson = await updateLesson(ws, tutor, date, thread, (l) => {
      // 小课堂(孩子端点了按钮就铺上、先看完才开口;服务端收到第一条时照同样的规矩铺)
      let s = lecture && !l.pages.some((p) => p.kind === 'lecture') ? lessonStep(l, { t: 'act', act: { k: '翻', page: lecturePage(lecture) } }) : l;
      s = book ? lessonOpen(s, book, last, want) : s;
      // 练习册:这一册还没铺过才铺(铺过的翻回来原样在)
      // 第一次铺这一册:窗摆回上次停的地方
      if (workbook && wbRead && 'wb' in wbRead && !s.pages.some((p) => p.kind === 'workbook' && p.src === workbook)) {
        s = lessonStep(s, { t: 'act', act: { k: '翻', page: workbookPage(workbook, wbRead.wb) } });
        if (wbLast?.view) s = lessonStep(s, { t: 'view', box: wbLast.view });
      }
      if (hwBook && !s.pages.some((p) => p.id === PHOTO_PAGE)) s = lessonStep(s, { t: 'act', act: { k: '翻', page: hwBook } });
      if (sizes.length) s = lessonStep(s, { t: 'photo', photos: sizes, pick, ...(hw ? { day: date, book: hw.title } : {}) });
      else if (base === 'workbook' && !s.at) s = lessonStep(s, { t: 'act', act: { k: '翻', page: whitePage() } });
      return s;
    });
    // 本话题先按交照片的动作移窗，再让其他入口从共用册看到新页。刷新补页不会抢先把这批当成已有照片。
    if (hw && photos.length && material.archive) await keepPhotos(ws, hw, photos);
    const texts = await this.photoTexts(ws, lesson);
    return { src: { book, bookSubject: subject, photos: texts.photos, lecture: await this.lectureOf(ws, lesson), workbooks: await this.workbooksOf(ws, lesson) }, lesson, running: texts.running, ...(problem ? { problem } : {}) };
  }

  /**
   * 一节课这一轮给老师的「页此刻的样子」(board:)和页的文字层(这一轮第一次看到的页印的字;压缩以后重给现在这一页)。
   * 上一轮以后舞台交过窗里的图(shot)就挪成这一轮的(<date>.<job>.shot.jpg),shot 是它的绝对路径,随这一轮附给老师。
   * told = 这一轮给了哪几页的字(收尾记进板的日志,以后不重给)
   */
  private async lessonSlate(ws: Workspace, tutor: string, date: string, thread: string, job: string,
    x: { src: LessonSource; lesson: Lesson; problem?: string; running: string[] }, now: Date, opts: LessonSlateOptions,
  ): Promise<{ slate: NonNullable<ContextPack['slate']>; notes: PageNote[]; told: string[]; guide?: string; compared?: ComparedStep; practice?: PracticeTurn; practiceHelp?: LessonSource['practiceHelp']; guideOptions?: LessonSource['guideOptions']; garden?: LessonSource['garden']; boards: string[]; photoViewBox: Box | null; prose?: ProsePlace & { source: string } }> {
    x.lesson = await updateLesson(ws, tutor, date, thread, (l) => {
      const rings = lessonPage(l)?.kid.rings;
      return rings?.length ? lessonStep(l, { t: 'ringsSent', job, ids: rings.filter((r) => !r.job).map((r) => r.id) }) : l;
    });
    const page = lessonPage(x.lesson);
    const events = (await readBoard(ws, tutor, date, thread)).filter(e => page?.kind !== 'courseware' || e.k === 'turn' || ('base' in e && e.base === page.id));
    const turns = events.filter(e => e.k === 'turn');
    const from = turns.length ? events.lastIndexOf(turns[turns.length - 1]) + 1 : 0;
    let compared: ComparedStep;
    const told = new Set(opts.compact ? [] : turns.flatMap(e => e.told ?? []));
    const notes: PageNote[] = [];
    /** 课本、练习册上孩子用笔写、圈、画的,照作答区说成几句(上一轮以后落过笔才说) */
    let inked: string[] = [];
    /** 只给老师的分块提示和照片来源说明 */
    let teacher: string[] = [];
    /** 课本、练习册格子的名字(分块的作答区):孩子在格里写了哪几格,照名字说 */
    let cellLabels: Record<string, string> | undefined;
    const lastWindow = [...events].reverse().find(e => (e.k === 'view' || e.k === 'shot') && e.base === page?.id);
    const photoViewBox = lastWindow && (lastWindow.k === 'view' || lastWindow.k === 'shot') && lastWindow.photoBox
      || (page?.kind === 'photo' && x.lesson.view ? photoWindow(x.lesson.viewSpace ?? null, x.lesson.view) : null);
    const position = opts.practice ?? opts.guide;
    if (position?.generation && page?.kind === 'book' && position.base === page.id &&
        x.src.book && generationId(x.src.book.index) !== position.generation) {
      const pinned = await this.bookOf(ws, tutor, now, page.src, position.generation);
      if (pinned.book) x.src = { ...x.src, book: pinned.book };
    }
    const paper = page?.kind === 'workbook' || (page?.kind === 'book' && page.title !== BOOK_TOC) ? pageText(page, x.src) : null;
    const material = position && page?.kind === 'book' && x.src.book && paper && position.base === page.id
      && (!position.generation || position.generation === generationId(x.src.book.index))
      ? lentPages(x.src.book, paper.pages, paper.zones, bookLesson(x.src.book.index, page.entry ?? page.title)?.entry) : null;
    const frame = opts.guide && page && x.src.book && paper && material
      && (!opts.practice || (x.lesson.practice && opts.practice.key === practiceKey(x.lesson.practice) && opts.practice.revision === opts.guide.revision))
      ? bookGuideContext(opts.guide, page.id, x.src.book.index.sha, material, paper.zones, opts.practice ? x.lesson.practice : undefined) : undefined;
    const q = x.lesson.practice;
    const current = opts.practice && material && x.src.book && paper
      && kidBookLines(x.src.book.index.sha, material, paper.zones).revision === opts.practice.revision;
    const plans = x.src.book?.index.sha256 === SQUARES_SOURCE && paper ? lessonActivities(paper.zones) : {};
    const square = current && opts.practice?.square && !opts.guide && paper && page?.kind === 'book' && page.layout === 'math'
      && page.notebook?.source === SQUARES_SOURCE && x.src.book?.index.sha256 === SQUARES_SOURCE
      ? withBookActivities(plans, () => squareContext(opts.practice!, paper.zones, page.kid.cells)) : undefined;
    const askedAt = current && opts.practice?.prose && !opts.guide && paper && page?.kind === 'book'
      ? prosePlace(opts.practice.key, opts.practice.prose, paper.zones) : undefined;
    const prose = askedAt && { ...askedAt, source: x.src.book!.index.sha256 ?? x.src.book!.index.sha };
    const matching = current && opts.practice && !opts.practice.square && q && opts.practice.key === practiceKey(q);
    const practice = matching && opts.practice && q && page?.kind === 'book' && page.layout === 'math' && page.notebook
      ? practiceTurn(opts.practice, q, page.kid) : undefined;
    const reply = practice && opts.history
      ? practiceReply(turns.at(-1), practice, opts.history, events.slice(from).some(e => e.k === 'ink' || e.k === 'cell')) : undefined;
    // 口头换题时原页仍在屏幕上，保留本轮附图，不再附原题的定格、备课或帮助。
    const oral = page?.kind === 'book' && page.layout === 'math' && (x.lesson.practice || opts.guide || square)
      ? oralPractice(opts.kidText, reply?.oral) : undefined;
    if (practice && oral) practice.oralJob = oral.oralJob ?? job;
    const guide = oral ? undefined : frame;
    const answer = opts.practice && jpegBytes(opts.practice.image);
    let handwriting: Buffer | undefined;
    let asked: string | undefined, practiceHelp: LessonSource['practiceHelp'], guideOptions: LessonSource['guideOptions'], garden: LessonSource['garden'];
    let show = '还没有页';
    if (page?.kind === 'courseware') {
      const item = await findCourse(ws, page.src, tutor);
      const n = courseAt(page, x.lesson);
      if (!item || item.record.revision !== page.revision || !item.record.pages.includes(n)) throw new UsageError('课件已更新');
      show = '课件《' + page.title + '》，要看第 ' + courseRange(page.sheets.map(s => s.n)) + ' 页，眼前是第 ' + n + ' 页';
      const source = await courseSource(ws, item);
      const lines = await courseLines(source, n).catch(() => []);
      if (lines.length) x.src.course = { n, text: { lines, questions: [], items: [] } };
      else if (opts.reads) {
        const file = await courseImage(source, n, false);
        if ((await courseLesson(ws, tutor, date, thread))?.lesson.at !== page.id) throw new UsageError('课件已更新');
        await this.startPhotoWords(ws, tutor, '看课件', [relative(ws.root, file)], true).catch(() => {});
        const rec = await readWords(file);
        if (rec) x.src.course = { n, text: { lines: rec.lines ?? [], questions: rec.questions ?? [], items: [] } };
      }
      if (x.src.course) {
        const layer = photoBookPage(n, page.sheets.find(s => s.n === n)!, x.src.course.text);
        notes.push({ id: page.id + '#' + n, name: '第 ' + n + ' 页', text: clipNote(photoText(layer.page, layer.blocks)) });
      }
    } else if (page?.kind === 'book') {
      const at = x.src.book && page.src === x.src.book.file ? bookLesson(x.src.book.index, page.entry ?? page.title) : null;
      const parts = at && x.src.book ? bookSlateParts(x.src.book.index, at, paper?.zones ?? pickBookZones(x.src.book.index, x.src.book.zones, at.pages.map((p) => p.n)).pages, page.title === BOOK_TOC ? await bookLast(ws, x.src.book.file) : null) : null;
      show = parts?.show ?? `课本《${page.src}》读不出来`;
      if (parts && !told.has(page.id)) notes.push({ id: page.id, name: page.title === BOOK_TOC ? '目录' : `《${page.title}》`, text: clipNote(parts.text) });
      if (guide && (opts.refreshGuide || turns.at(-1)?.guide !== guide.note.id)) notes.push(guide.note);
    } else if (page?.kind === 'photo' && page.day) {
      // 作业本:一整本连着滚(老的在上);今天拍的几张、以前那几天、孩子在看哪儿。字只给今天的和孩子眼前那几张
      if (opts.math && page.photos.length && !opts.fresh.length) {
        teacher.push('本轮没有新照片。原图、局部和补认的文字只反映拍照时的纸面。窗图能看到屏幕上的笔迹，看不到拍照后在纸上做的修改。');
      }
      const labels = homeworkLabels(page);
      const today = page.photos.flatMap((ph, i) => (photoDay(ph, page.day!) === page.day ? [i] : []));
      const reads = opts.reads !== false;
      const wait = reads ? today.filter((i) => x.running.includes(page.photos[i].src) || !x.src.photos?.[page.photos[i].src]).map((i) => labels[i].k) : [];
      const note = wait.length ? `;第 ${wait.join('、')} 张${opts.fresh.length ? '刚拍来、图附在这一轮,字' : '的字'}还在认` : !reads && today.length ? `;这节课不认照片上的字${opts.fresh.length ? ',图附在这一轮' : ''}` : '';
      const n = today.length;
      const cards = (page.cardRuns ?? []).flatMap(r => r.cards);
      const days = [...new Set([...page.photos.map((ph) => photoDay(ph, page.day!)), ...cards.map(c => c.day)])].filter(d => d !== page.day).sort();
      const todayCards = cards.filter(c => c.day === page.day);
      const recent = days.slice(-HOMEWORK_TURN_DAYS).map(d => `${dayTitle(d)}(${labels.filter(l => l.day === d).length} 张${cards.some(c => c.day === d) ? '，有字卡' : ''})`);
      const lastPhotoDay = labels.filter(l => l.day !== page.day).at(-1)?.day;
      const photoExample = lastPhotoDay ? `,看那天的一张写 [[看 ${dayTitle(lastPhotoDay)}第1张]]` : '';
      const more = recent.length ? `;往前还有 ${recent.join('、')}${days.length > recent.length ? ` 等 ${days.length} 天` : ''}(窗移到那天写 [[翻 ${dayTitle(days[days.length - 1])}]]${photoExample};以前的照片上留着那时的记号,只看,孩子擦不掉、也写不上)` : '';
      show = `${page.title}(拍的照片按天攒成一本,老的在上、新拍的接在后面,${todayCards.length ? '在「问过的字」旁拍照' : '末尾只供拍照，示范写在题下的白纸条上'}):今天${n ? `拍了 ${n} 张(第 1${n > 1 ? `–${n}` : ''} 张)${note}` : '还没拍'}${more}`;
      // 孩子眼前那几张(窗停在以前那天)也给字
      if (todayCards.length) show += '。今天问过的字：' + todayCards.slice(-20).map(c => [c.char, c.reading, c.word].filter(Boolean).join('／')).join('、') + '。';
      const positions = homeworkPaper(page.photos, page.day, page.origin, page.cardRuns).boxes;
      const near = (b: Box | null | undefined): number[] => b ? positions.flatMap((p, i) => p[1] < b[3] && p[3] > b[1] ? [i] : []) : [];
      for (const i of [...new Set([...today, ...near(photoViewBox), ...near(x.lesson.look?.box)])].sort((a, b) => a - b)) {
        const ph = page.photos[i], t = x.src.photos?.[ph.src];
        const id = `${PHOTO_PAGE}#${ph.src}${t?.questions.some(q => q.section) ? '#分栏' : ''}${t?.mathReview ? '#' + t.mathReview : ''}`;
        if (!t || x.running.includes(ph.src) || told.has(id)) continue;
        const layer = photoBookPage(i + 1, ph, t);
        const lines = photoText(layer.page, layer.blocks);
        if (t.mathReview === 'partial' || (opts.math && missingMathText(t))) lines.unshift('部分题框里的文字没认全，读题请看照片。');
        notes.push({ id, name: labels[i].label, text: clipNote(lines) });
      }
    } else if (page?.kind === 'photo') {
      const n = page.photos.length;
      const reads = opts.reads !== false;
      const wait = reads ? page.photos.flatMap((ph, i) => (x.running.includes(ph.src) || !x.src.photos?.[ph.src] ? [i + 1] : [])) : [];
      const note = wait.length ? `;第 ${wait.join('、')} 张${opts.fresh.length ? '刚拍来、图附在这一轮,字' : '的字'}还在认` : !reads ? `;这节课不认照片上的字${opts.fresh.length ? ',图附在这一轮' : ''}` : '';
      show = `孩子拍的作业照片 ${n} 张(从上往下连着${n > 1 ? `,第 1–${n} 张` : ''})${note}`;
      page.photos.forEach((ph, i) => {
        const t = x.src.photos?.[ph.src];
        const id = `${PHOTO_PAGE}#${ph.src}${t?.questions.some(q => q.section) ? '#分栏' : ''}`;
        if (!t || x.running.includes(ph.src) || told.has(id)) return;
        const layer = photoBookPage(i + 1, ph, t);
        notes.push({ id, name: `第${i + 1}张`, text: clipNote(photoText(layer.page, layer.blocks)) });
      });
    } else if (page?.kind === 'workbook') {
      const wb = x.src.workbooks?.[page.src];
      const n = page.sheets.length;
      show = wb ? `练习册《${page.title}》${n} 页(从上往下连着;看一道写 [[看 第 3 题]],题号一册里贯穿)` : `练习册《${page.title}》读不出来了`;
      if (wb && paper) {
        paper.pages.forEach((pg) => {
          const id = `${page.id}#${pg.n}`;
          if (!told.has(id)) notes.push({ id, name: `《${page.title}》第${pg.n}页`, text: clipNote(workbookText(paper.blocks, pg.n)) });
        });
      }
    } else if (page?.kind === 'white') show = '白纸(老师摆、写的都在上面)';
    else if (page?.kind === 'lecture') {
      const c = x.src.lecture && x.src.lecture.bundle === page.bundle ? x.src.lecture.clock : null;
      show = `小课堂《${page.title}》(${page.video ? '视频' : '课包'},${clockLabel(page.ms)};放课里一段写 [[看 0:19–0:30]])${c ? '' : ';课读不出来了,放不了'}`;
    }
    // 配套练习第一页就交给老师课里的原话与时刻，他可以照题的提示放一段再翻回原题。
    const film = page?.kind === 'workbook' ? x.lesson.pages.find(p => p.kind === 'lecture') : page;
    if (film?.kind === 'lecture' && x.src.lecture?.bundle === film.bundle && !told.has(film.id)) {
      notes.push({ id: film.id, name: `小课堂《${film.title}》`, text: clipNote(lectureLines(x.src.lecture.clock)) });
    }
    if (!page && x.problem) show = `课本:${x.problem}(请家长放进 vault 的教材文件夹)`;
    const others = x.lesson.pages.filter((p) => p !== page).map((p) => (p.kind === 'book' ? `《${p.title}》` : p.kind === 'photo' ? (p.day ? p.title : `作业照片(${p.photos.length} 张)`) : p.kind === 'lecture' ? `小课堂《${p.title}》` : p.kind === 'workbook' ? `练习册《${p.title}》` : '白纸'));
    if (paper && page) {
      const { pages, sheets, zones, blocks } = paper;
      const regions = bookRegions(pages, sheets, zones);
      cellLabels = Object.fromEntries(regions.map((r) => [r.id, r.label]));
      const boxes = [x.lesson.practice?.box ?? x.lesson.view ?? firstSheet(sheets), x.lesson.look?.box].filter((b): b is Box => Boolean(b));
      const lines: string[] = [];
      const pointed = new Set<string>();
      const pointedTopics: { zone: string; topic: string }[] = [];
      for (const r of page.kid.rings ?? []) {
        if (r.job !== job) continue;
        const ring = bookRingAt(r.pts, pages, sheets, zones);
        if (!ring || !('poly' in ring.result)) continue;
        const hit = ring.result;
        pointedTopics.push(...ring.topics);
        lines.push(bookRingLine(hit));
        for (const z of ('cont' in hit ? [hit.cont] : hit.zones.slice(0, RING_ZONE_LIMIT))) {
          boxes.push(z.box);
          pointed.add(z.id);
        }
      }
      teacher = oral?.notes ?? (opts.practice ? [] : bookTeacherLines(pages, sheets, blocks, boxes));
      // lookup 可能来自别课。按本课裁过的正文核对单字，免得老师在当前页找旧课的句子。
      if (page.kind === 'book' && page.title !== BOOK_TOC && x.src.bookSubject === '语文' && pages.length) {
        if (page.layout === 'prose' && (!opts.guide || guide)) {
          const visible = new Set(sheets.filter(s => boxes.some(b => b[1] < s.top + s.height && b[3] > s.top)).map(s => s.n));
          const offer = gardenOffer(opts.kidText, zones, visible, guide, pointed, pointedTopics);
          if (offer) {
            asked = offer.zone;
            // 这道题已按组选好备课，整题提示可能会提前说出纸条上的词。
            teacher = offer.notes;
            if (offer.options.length) {
              guideOptions = offer.options;
              garden = { base: page.id, choices: offer.choices };
            }
          }
        }
        const word = askedWord(opts.kidText);
        if (word && /^\p{Script=Han}$/u.test(word) && !pages.some(p => p.lines.some(l => l.text.includes(word)))) {
          teacher.unshift(`眼前是《${page.title}》，本课文字里没有「${word}」。lookup 的出处只供口头回想。本页找不到这个字，不能对它或旧课原句用「看」「圈」「划」「加点」。认字可用气泡。`);
        }
      }
      if (guide?.choices.length && page.kind === 'book' && page.layout === 'math') {
        const offer = playbackOffer(opts.kidText, guide);
        guideOptions = offer.options;
        teacher.unshift(...offer.notes);
      }
      inked = lines.map((line, i) => lines.length > 1 ? `第 ${i + 1} 圈:${line}` : line);
      // 收起以后圈了或说起另一题，就按那一题帮。
      if (prose && !(opts.practice!.prose!.closed && asked && asked !== prose.zone)) {
        const saved = proseProgress(prose.prose, (await readProse(ws.root, prose.source, prose.page))[prose.zone]);
        const said = proseContext(prose, opts.practice!.prose!, saved);
        if (said) { teacher = said.teacher; inked.unshift(said.where); }
        const t = prose.prose.task, written = t.kind === 'write' ? t.blanks.filter(b => saved.cells[b.id]?.length) : [];
        if (written.length && opts.practice!.prose!.phase === 'do') {
          handwriting = await wordImage(written.map(b => saved.cells[b.id]), 'image/jpeg', written[0].as);
          inked.push('附图是孩子写的字，从左到右是' + written.map(b => b.label).join('、') + '。');
        }
      }
      if (square && !oral) {
        teacher = square.teacher;
        inked.unshift(square.where);
        const history = square.cell ? await withBookActivities(plans, () => squareHistory(ws.root, square.cell!, paper!.zones)) : {};
        const help = history.help === 'shown' ? '本空曾显示过得数。' : history.help === 'guided' ? '本空曾开启引导。' : '';
        const passed = history.accepted && { direct: '交卷前没有本空的随书引导记录', guided: '交卷前开启过引导', shown: '交卷前演示过得数', unknown: '当时的帮助情况不详' }[history.accepted];
        if (help || passed) inked.push(help + (passed ? '原书已保存的这份作答通过了批改，' + passed + '。' : ''));
      } else if (q && !opts.practice?.square && page.kind === 'book' && page.layout === 'math' && page.notebook) {
        const key = practiceKey(q);
        const context = (!opts.practice || matching) && practiceContext(q, zones, page.kid.drafts?.[draftKey(q)]?.length ?? 0, practice?.compare);
        if (context && oral) {
          if (matching && answer) practiceHelp = { base: page.id, key, hint: context.hint, ...oral.buttons };
        } else if (context) {
          const started = page.kid.guidance?.[key], done = page.kid.guidanceDone?.[key];
          // 同一大题的草稿共用，随书帮助分小问记。没有播放记录也可能得到过口头提示。
          const sibling = !started && !done && !page.kid.guideVisits?.[key]?.length
            && [...Object.keys(page.kid.guidance ?? {}), ...Object.keys(page.kid.guideVisits ?? {})].some(k => k.startsWith(draftKey(q) + '/'));
          const changes = events.slice(from).flatMap(e => e.k === 'ink' && e.base === page.id && e.draft === key ? [e.edit ?? 'stroke'] : []);
          const wrote = changes.includes('stroke');
          const edited = changes.some(change => change !== 'stroke');
          inked.unshift(context.where + (wrote ? '这一轮选中这个小问时在草稿上动过笔。' : '')
            + (edited ? '这一轮改动过草稿，撤回、清空或恢复过笔迹。' : '')
            + (practice?.compare ? '' : practiceProgress(started, done))
            + (sibling && !practice?.compare ? '本话题同题的别的小问用过随书帮助，本小问没有提示或示范的播放记录。口头帮助看对话。' : ''));
          if (!practice?.compare) inked.push(...guideVisitNote(context.options, page.kid.guideVisits?.[key]));
          const savedKey = cutStateKey(page.kid, q);
          const cut = page.kid.cuts?.[savedKey];
          const offer = practiceOffer(opts.kidText, context.hint, started, done, !!reply?.note);
          let focus = '';
          const showingGuide = !!guide && !opts.practice && opts.guide?.id === q.zone && !opts.guide.closed && opts.guide.page === q.page
            && (opts.guide.origin ?? opts.guide.from) === q.start;
          if (cut && context.cut && gridMode(cut.pose) === context.cut.mode && (matching || showingGuide) && position?.revision === cut.revision) {
            const note = cutPracticeNote(cut, context.cut, context.target, showingGuide, context.cutOptions, opts.practice?.cut);
            if (note) inked.push(note);
            // 收起面板、接着回答或再交同一张图，照常给过程，不把同一步再次单列。
            // 只记开口时定格的步号，按住后继续动手的部分仍可随下一轮交来。
            const at = opts.practice?.cut;
            if (matching && at && (practice?.compare || !offer.automatic) && !offer.holdHelp && !turns.some(({ compared: c }) =>
                c && c.base === page.id && c.key === savedKey && c.revision === cut.revision && c.moves >= at.moves)) {
              focus = cutPracticeFocus(cut, context.cut, q.start, at);
              if (focus) compared = { base: page.id, key: savedKey, revision: cut.revision, moves: at.moves };
            }
          }
          if (matching && answer) {
            // 换图时仍要交附图，但原题的提示和示范都不适用于新图。
            practiceHelp = { base: page.id, key, hint: context.hint,
              ...(practice?.compare ? { next: null, automatic: false, holdHelp: true } : offer) };
            teacher = [practiceOfferNote(practiceHelp, context.hint), context.reference, ...context.prep];
            if (!practiceHelp.holdHelp) {
              guideOptions = context.options;
              teacher.push(...guideMenu(context.options));
            }
          } else teacher.unshift(...context.prep);
          if (focus) teacher.unshift(focus);
          if (reply?.note) teacher.unshift(reply.note);
        }
      }
      if (events.slice(from).some((e) => e.k === 'ink' && e.base === page.id && !e.draft)) {
        const ids = inkRingIds(page.kid);
        inked.push(...bookZoneInk(regions, page.kid.ink.filter((_, i) => !ids[i])));
      }
    }
    const files = conversationFiles(ws.dirs.conversations, tutor, date);
    const fresh = page?.kind === 'courseware'
      ? lastWindow?.k === 'shot' && events.indexOf(lastWindow) >= from
      : page ? events.slice(from).some((e) => e.k === 'shot' && e.base === page.id) : false;
    const frozen = frame && !opts.practice && jpegBytes(opts.guideImage);
    let shot: string | undefined;
    const image = prose ? handwriting : practiceHelp || (square && !oral) ? answer : frozen;
    if (image) {
      // 试写时录像保留孩子眼前的窗，给脑的整题与草稿另存。演示定格时两者是同一帧。
      shot = practiceHelp || square || prose ? files.shot(job) : files.paper(job, 'sent');
      await mkdir(dirname(shot), { recursive: true });
      await writeFile(shot, image);
    } else if (fresh && !frame && !opts.practice) shot = await rename(files.shot(thread), files.shot(job)).then(() => files.shot(job), () => undefined);
    const did = [...(opts.did ?? []), ...(guide?.progress ?? []), ...inked];
    if (practiceHelp) did.push('本轮第一张附图是选中的题目和孩子的草稿，含屏幕外的笔迹。');
    else if (square && !oral) did.push(image ? '附图只含本问印刷原图和提问时打开的作答区（如有）。三幅图共用的演算纸上可能还有其他小问的草稿。演示进度以上述文字为准。' : '本轮只收到操作进度，不能据此判断笔迹。');
    else if (opts.practice && !prose) did.push(!answer ? '这一轮没收到题图，手写内容看不到。' : '交题时的小问或教材与当前页面对不上，未附题图。');
    if (frozen) did.push(opts.guide?.closed ? '本轮第一张附图是提问时的书页，讲解已经收起。' : '本轮第一张附图是提问时书上的定格画面。');
    const boards = shot ? [shot] : [];
    for (const ring of page?.kid.rings ?? []) {
      if (ring.job !== job) continue;
      const crop = files.ringCrop(job, ring.id);
      if (await access(crop).then(() => true, () => false)) boards.push(crop);
    }
    if (opts.verify && page?.kind === 'photo' && page.day && page.photos.length) {
      const q = homeworkQuestion(page, x.src.photos, opts.verify, photoViewBox, x.lesson.look);
      const dest = files.question(job);
      if (q && await cropPhotoDetail({ photo: join(ws.root, q.src), box: q.box, dest }).catch(() => false)) {
        boards.push(dest);
        teacher.push(`最后一张附图是${q.label}的原照片局部。辨不清的数字请孩子读一遍。`);
      } else teacher.push('拿不准哪道题、哪个数字，请孩子指题或读一遍。');
    }
    const slate = withBookActivities(plans, () => slateOf({ page: { id: page?.id ?? '#', show }, others, events, lesson: lessonSlateBits(x.lesson), now: now.getTime(), ...(shot && !frame && !opts.practice ? { shot: true } : {}), ...(did.length ? { did } : {}), ...(teacher.length ? { teacher } : {}), ...(cellLabels ? { cellLabels } : {}) }));
    return { slate, notes, told: notes.map((n) => n.id), guide: guide?.note.id, compared, practice, practiceHelp, guideOptions, garden, boards, photoViewBox, ...(prose ? { prose } : {}) };
  }

  /**
   * 进门先找今天可续的话题，找到就记下离开了几分钟，保留页的状态。新话题进门时，孩子点了首页的砖(activity eval 也先进门)。不请脑:记一条「进门」(话题第一条,带 via、activity、base、listen;text 是按钮上的字),
   * 把页铺好(课本:家长填的「范围」那一课 → 上次翻到的那一课 → 目录;练习册:按钮挂的那一册;作业本:整本,最后一张白纸;照片页:白纸)就回。
   * 孩子开口那条接着这个话题(kidInput 照进门那条补上按钮的讲法)。今天这位老师只进了门的旧话题(没开口就走了、页面没来得及说)先扫掉。
   * 老师正在回上一条 → BusyError(收尾时要整份重写索引,这时插一条会被盖掉;孩子端过一会儿再进)
   */
  async enter(tutor: string, input: SendInput): Promise<{ tutor: string; date: string; thread: string; resumed?: true }> {
    const ws = this.getWs();
    const t = ws.config.tutors[tutor];
    if (!t) throw new UsageError(`没有叫 ${tutor} 的老师`);
    if (!t.enabled) throw new UsageError(`${t.display} 已关闭`);
    if (!input.activity) throw new UsageError('进门要从一个 activity 开始');
    const busy = this.active.get(tutor);
    if (busy) throw new BusyError(tutor, busy.job);
    const now = (this.opts.now ?? (() => new Date()))();
    const date = localDate(now);
    this.active.set(tutor, { job: '(进门)', date, partial: null, done: new Promise<never>(() => {}) });
    try {
      await Promise.all(this.writing.get(tutor) ?? []);
      for (const th of quietThreads(await readIndex(ws, tutor, date))) await deleteThread(ws, tutor, date, th).catch(() => undefined);
      const index = await readIndex(ws, tutor, date);
      const job = jobId(now, index.messages.length + 1);
      const actDef = await readActivity(ws, tutor, input.activity.name);
      if (!actDef) throw new UsageError(`${t.display} 家里没有「${input.activity.name}」这个 activity`);
      const base = activityBase(actDef);
      const bookTitle = base === 'textbook' ? input.textbook ?? (await tutorBooks(ws, tutor, now)).active ?? undefined : actDef.book;
      if (!input.eval && !input.lecture && canResume(actDef)) {
        const key = activityKey(input.activity, { base, book: bookTitle });
        const match = (await resumableThreads(ws, index, now, new Set([key]), input.runtime ?? t.runtime)).get(key);
        if (match) {
          if (base === 'courseware') await openedCourse(ws, String(input.activity.params.课件), now);
          if (activityBase(actDef) === 'homework') await resumePhotoBook(ws, tutor, date, match.thread);
          const backMinutes = Math.max(0, Math.round((now.getTime() - match.at) / 60_000));
          await writeIndex(ws, addMessage(index, { job, thread: match.thread, at: localMinute(now), from: 'kid', text: '', backMinutes, result: 'ok', artifacts: [] }));
          return { tutor, date, thread: match.thread, resumed: true };
        }
      }
      const wbParam = actDef.params.find((p) => p.type === '练习册');
      const param = (name: string | undefined): string | null => (name ? String(input.activity?.params?.[name] ?? '').trim() || null : null);
      const wbName = wbParam ? param(wbParam.name) ?? (wbParam.default !== undefined ? String(wbParam.default) : null) : null;
      const lecture = input.lecture ? await readLecture(ws, input.lecture.bundle) : null;
      if (input.lecture && !lecture) throw new UsageError('小课堂没有可播放的课');
      const les = await this.lessonOn(ws, tutor, now, date, job, base, [], lecture, { workbook: wbName, course: param('课件'), bookTitle, read: actDef.read === 'aloud', want: base === 'textbook' ? param(ENTER_RANGE) : null });
      const msg = addMessage(index, { job, thread: job, reelId: randomUUID(), at: localMinute(now), from: 'kid', text: input.text.trim() || input.activity.name, enter: true, ...(input.via ? { via: input.via } : {}), ...(input.eval ? { eval: true as const } : {}), activity: input.activity, base, ...((base === 'textbook' || base === 'homework') && bookTitle ? { book: bookTitle } : {}), ...(actDef.listen === 'open' ? { listen: 'open' as const } : {}), ...(input.device ? { device: input.device } : {}), ...(input.deviceId ? { deviceId: input.deviceId } : {}), ...(les.problem ? { warnings: [les.problem] } : {}), result: 'ok', artifacts: [], kidText: null });
      await writeIndex(ws, msg);
      return { tutor, date, thread: job };
    } finally { this.active.delete(tutor); }
  }

  /** 孩子点回首页:这个话题只进了门、没开口,就删掉(不存);开过口的、老师正在回的不动 */
  async leave(tutor: string, date: string, thread: string): Promise<boolean> {
    const ws = this.getWs();
    if (this.active.has(tutor)) return false;
    this.active.set(tutor, { job: '(离开)', date, partial: null, done: new Promise<never>(() => {}) });
    try {
      await Promise.all(this.writing.get(tutor) ?? []);
      const index = await readIndex(ws, tutor, date);
      if (!quietThreads(index).includes(thread)) return false;
      await deleteThread(ws, tutor, date, thread);
      return true;
    } finally { this.active.delete(tutor); }
  }

  running(tutor: string): { job: string; date: string } | null {
    const a = this.active.get(tutor);
    return a ? { job: a.job, date: a.date } : null;
  }

  /** 等所有后台资产生成完(测试用) */
  async flush(): Promise<void> {
    while (this.background.size) await Promise.all([...this.background]);
  }

  /** 订阅每一轮的事件(runtime/journal/events.ts;cotutor send 现场打印、serve --trace);返回退订函数。事件同时追加到 <日期>.<job>.events.jsonl */
  onEvent(fn: (e: RunEventEnvelope) => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** 别处给某一轮补事件(实时老师的嘴,src/runtime/live/call.ts;t 已经换成离这一轮老师进程起来的毫秒):追加到 events.jsonl、给订阅者;这一轮跑完了也行 */
  async noteEvent(tutor: string, date: string, job: string, event: RunEvent): Promise<void> {
    const file = conversationFiles(this.getWs().dirs.conversations, tutor, date).events(job);
    // 同一个文件按序追加(几条一起来时不乱序)
    const chain = (this.notes.get(file) ?? Promise.resolve()).then(() => appendFile(file, `${JSON.stringify(event)}\n`)).catch(() => {});
    this.notes.set(file, chain);
    void chain.finally(() => { if (this.notes.get(file) === chain) this.notes.delete(file); });
    await chain;
    for (const fn of this.listeners) {
      try {
        fn({ tutor, date, job, event });
      } catch {
        /* 订阅者的错不影响 */
      }
    }
  }

  /** 老师写的田字格上一个词每个字的拼音(核不准的空着;src/memory/card-readings.ts 的 wordPinyin),先查这位老师这学期的课本 */
  async pinyin(tutor: string, word: string): Promise<string[]> {
    const ws = this.getWs();
    const { book } = await this.bookOf(ws, tutor, (this.opts.now ?? (() => new Date()))());
    const key = book?.index.sha ?? '';
    if (this.pinyinOf?.key !== key) this.pinyinOf = { key, read: wordPinyin(book?.index ?? null) };
    return (await this.pinyinOf.read)(word);
  }
  private pinyinOf: { key: string; read: Promise<(word: string) => string[]> } | null = null;

  /** 只给启用了学校进度的语文作业本取图。实时嘴念到「写」时整轮讲稿可能还没落盘。 */
  async homeworkIllustration(tutor: string, date: string, thread: string, word: string): Promise<Buffer | null> {
    const ws = this.getWs();
    if (canonicalSubject(ws.config.tutors[tutor]?.subject) !== '语文') return null;
    const { messages } = await readIndex(ws, tutor, date);
    const activity = threadActivity(messages, thread);
    const def = activity && await readActivity(ws, tutor, activity.name);
    if (def?.base !== 'homework' || !usesSchoolProgress(def)) return null;
    const lesson = await readLesson(ws, tutor, date, thread);
    if (!lesson.pages.some(p => p.kind === 'photo' && p.day)) return null;
    if (lesson.hanzi?.text !== word) {
      const last = messages[threads(messages).lastIndexOf(thread)];
      const active = this.active.get(tutor);
      const section = last?.section ?? (active && active.date === date && active.job === last?.job ? active.partial : null);
      if (!section || !sectionActs(section).some(a => a.k === '写' && a.text === word)) return null;
    }
    return recallPicture(ws, tutor, (this.opts.now ?? (() => new Date()))(), word);
  }

  /** 数学作业里的课本演示。换题、切册、换包或不再用学校进度，都要重新取材。 */
  async homeworkExample(tutor: string, date: string, thread: string, job: string, slot: number) {
    const ws = this.getWs();
    if (!isMathHomework('homework', ws.config.tutors[tutor]?.subject)) return null;
    const { messages } = await readIndex(ws, tutor, date);
    const act = offeredExample(messages[threads(messages).lastIndexOf(thread)], job, slot);
    if (!act) return null;
    const activity = threadActivity(messages, thread);
    const def = activity && await readActivity(ws, tutor, activity.name);
    if (def?.base !== 'homework' || !usesSchoolProgress(def)) return null;
    const page = lessonPage(await readLesson(ws, tutor, date, thread));
    if (page?.kind !== 'photo' || !page.day) return null;
    const source = (await readRunFile(ws, tutor, date, job))?.sources?.bookMethods?.[slot - 1];
    if (!source?.demoSteps || source.name !== act.name || source.printed !== act.printed) return null;
    return homeworkExample(ws, tutor, (this.opts.now ?? (() => new Date()))(), source);
  }

  /** 正在回的那条已经出来的讲稿(流式);没在跑或还没出来 → null */
  partial(tutor: string): BoardSection | null {
    return this.active.get(tutor)?.partial ?? null;
  }

  async send(tutor: string, input: SendInput): Promise<SendStarted> {
    const ws = this.getWs();
    const t = ws.config.tutors[tutor];
    if (!t) throw new UsageError(`没有叫 ${tutor} 的老师;cotutor.json 的 tutors 里有:${Object.keys(ws.config.tutors).join('、')}`);
    if (!t.enabled) throw new UsageError(`${t.display} 已关闭(cotutor.json tutors.${tutor}.enabled = false),打开再发`);
    const photos = input.photos?.filter(Boolean) ?? [];
    // 小课堂画的一处带一张截图:和照片一样进上下文包 photos:(排在孩子拍的后面),这一轮带工具读图;消息的 photos 只记孩子拍的
    const shots = input.lecture?.marks?.flatMap((m) => (m.image ? [m.image] : [])) ?? [];
    const seen = [...photos, ...shots];
    const text = input.text.trim() || (input.action === 'submit' ? '(给老师看,没说话)' : photos.length ? (photos.length === 1 ? '(拍了一张)' : `(拍了 ${photos.length} 张)`) : '');
    if (!text) throw new UsageError('消息是空的');
    const busy = this.active.get(tutor);
    if (busy) throw new BusyError(tutor, busy.job);
    const now = (this.opts.now ?? (() => new Date()))();
    const date = input.date ?? localDate(now);
    // 占位要在第一个 await 之前:查完 busy 到请脑之间十几个 await,孩子连点两下两条都过检查、算出同一个 job、起两轮。
    // 占位先进 map,job 等读了索引再填;起不来(索引坏、话题不在、CLI 没起)就放掉占位
    const active: Active = { job: '(准备中)', date, partial: null, done: new Promise<never>(() => {}) };
    this.active.set(tutor, active);
    try {
      return await this.begin(ws, tutor, input, { t, now, date, photos, seen, text }, active);
    } catch (err) {
      if (this.active.get(tutor) === active) this.active.delete(tutor);
      throw err;
    }
  }

  /**
   * 孩子这条带的照片,照这个 activity「认字收到什么」的要求认出字词和它们在照片上的位置,存在照片旁边(src/scenes/photo-words/store.ts)。
   * 新交的照片后台逐行落盘。读旧照片上的分栏题时，先等题框补全再交给老师。activity 没有那一节就不认。
   */
  private async startPhotoWords(ws: Workspace, tutor: string, activity: string, photos: readonly string[], wait = false): Promise<void> {
    const def = await readActivity(ws, tutor, activity);
    const tool = def?.tools.find(x => x.tool === '认字');
    if (!def || !tool) return;
    // 全文的每一行也要框:正文里没被挑出来的字,孩子也能点
    // 认中文还是英文:照这位老师的学科(英语老师认单词)
    const lang = subjectLang(ws.config.tutors[tutor]?.subject);
    const base = activityBase(def);
    // 英语书和口语课按栏目朗读，作业本逐词定位。补认旧照片的栏目时只会用到题框。
    const wordBoxes = !wait && lang === 'en' && base === 'homework' && (def.book ?? HOMEWORK_TITLE) === HOMEWORK_TITLE;
    const text = photoPromptFrom(tool.prompt, lang, { boxed: true, wordBoxes });
    const model = ws.config.dictation.model;
    const read = (prompt: string): Recognize => (image, progress) => recognizeWith(this.look, image, progress, { model, text: prompt, lang });
    const mathRetry = isMathHomework(base, ws.config.tutors[tutor]?.subject)
      ? read(text + '\n刚才只找到了题框。请逐题读框里的算式、题目和图上能看清的字，每一行都给 full 和 box。空着的答案留空。') : undefined;
    const pending = [];
    for (const rel of photos) {
      const bg = (await startWords(join(ws.root, rel), read(text), { now: this.opts.now, mathRetry, waitForActive: wait }))?.done;
      if (!bg) continue;
      this.background.add(bg);
      if (wait) pending.push(bg);
      void bg.then(() => this.background.delete(bg), () => this.background.delete(bg));
    }
    await Promise.all(pending);
  }

  /** send 的后半:占位已在 active 里,这里读索引、拼包、起进程;抛了由 send 放掉占位 */
  private async begin(ws: Workspace, tutor: string, input: SendInput, prep: { t: Workspace['config']['tutors'][string]; now: Date; date: string; photos: string[]; seen: string[]; text: string }, active: Active): Promise<SendStarted> {
    const { t, now, date, photos, seen, text } = prep;
    const index = await readIndex(ws, tutor, date);
    const job = jobId(now, index.messages.length + 1);
    // 话题:新开(newThread / 没指定话题的系统消息 / 今天第一条)= 自己的 job;指定的要在这天的索引里;缺省接当前话题。会话按话题 resume
    const known = threads(index.messages);
    let thread: string;
    if (input.newThread || (input.from === 'system' && !input.thread) || !known.length) thread = job;
    else if (input.thread) {
      if (!known.includes(input.thread)) throw new UsageError(`${date} 没有话题 ${input.thread};有:${[...new Set(known)].join('、')}`);
      thread = input.thread;
    } else thread = known[known.length - 1];
    const { name: runtimeName } = getRuntime(ws.config, input.runtime ?? t.runtime);
    // 话题只属于开它的那种运行时:会话是别的运行时的(换过运行时)就接不上,这条开新话题,不把两种会话混在一个话题里;记账在 bookkeep 里先跳过了
    // 换了运行时开的新话题照旧是原来那个话题的 activity(话题从 activity 开始)
    const carried = thread !== job && !input.bookkeep && !sameRuntime(index, thread, runtimeName) ? threadActivity(index.messages, thread) : undefined;
    const original = thread;
    if (carried !== undefined) thread = job;
    const fresh = thread === job;
    const reelId = fresh ? randomUUID() : index.messages.find(m => m.job === thread)?.reelId;
    const first = index.messages.find((_, i) => known[i] === original);
    const course = !fresh && first?.base === 'courseware' ? await courseLesson(ws, tutor, date, thread) : undefined;
    if (course === null) throw new UsageError('这份课件现在看不了');
    const previous = course && index.messages.filter((m, i) => known[i] === thread && m.courseView && m.result === 'ok').at(-1);
    const session = fresh || (course && previous?.courseView !== course.lesson.at) ? null : sessionFor(index, thread);
    // 长话题整段压缩(API 运行时):之前的模型历史不再发,前情照索引拼;这一轮笔记带全文,不写「未变」(原文所在的那几轮不发了)
    const compact = !fresh && (!course || !!session) && dueCompact(index.messages, known, thread);
    // activity:新话题照这条带的,续话题照话题第一条记的。系统提示、卡、记忆都是它的(记账轮也是,接着同一个会话);上下文包的 activity 段记账轮不带
    const threadRun = fresh ? (input.activity ?? carried ?? null) : threadActivity(index.messages, thread);
    // 新话题都从一个 activity 开始(没有自由话题);系统任务(记账、整理记忆)不在此列
    if (fresh && !threadRun && input.from === 'kid') throw new UsageError('开新话题要从一个 activity 开始:孩子端点首页的按钮、方砖;cotutor send 加 --activity <名>');
    const act = threadRun ? await activityParts(ws, tutor, threadRun) : null;
    // 记忆认谁:activity 话题是它自己那篇;整理某个 activity 那篇的轮(不是 activity 话题,不铺页)带的也是那篇
    const memoryAgent = act?.memory.agent ?? (typeof input.tidy === 'object' ? activityMemory(ws, tutor, input.tidy.activity).agent : undefined);
    const actDef = threadRun ? await readActivity(ws, tutor, threadRun.name) : null;
    // 记账、换运行时后的新话题也沿用原册。旧话题认不出时，绝不用现在的在学册代替。
    active.textbook = first ? await threadTextbook(ws, index, original, first)
      : actDef?.base === 'textbook' ? input.textbook ?? (await tutorBooks(ws, tutor, now)).active ?? undefined : undefined;
    const policy = resolvePolicy(ws.config, tutor);
    const { systemBody, activityInSystem } = await systemParts(ws, tutor, act);
    const activityRun = input.bookkeep ? null : threadRun;
    const last = index.messages[known.lastIndexOf(thread)];
    // 一节课(activity 头上 base:;记在话题第一条):每一轮带页此刻的样子,第一次看到的页带上它印的字
    // 小课堂:课包现读;读不出来(删了、坏了)就不带,这条照发,家长端提醒
    const lecture = input.lecture ? await readLecture(ws, input.lecture.bundle) : null;
    const marks = input.lecture?.marks?.length ? storedMarks(lecture, input.lecture.marks, photos.length) : [];
    const lectureWarn = input.lecture && !lecture ? [`小课堂:${input.lecture.bundle} 读不出来(bundles/ 与 lectures/ 下都没有能放的),老师没拿到课的内容`] : [];
    // 铺哪种页:activity 头上的 base(没写当 photo);从小课堂按钮进来的,页上还先铺那堂课(lessonOn)。不带 activity 的系统任务、以前不铺页的话题不铺
    const freshBase: ActivityBase | null = actDef ? activityBase(actDef) : input.lecture ? 'lecture' : null;
    const pageBase: ActivityBase | null = input.bookkeep ? null : fresh ? (activityRun || input.lecture ? freshBase : null) : (first?.base ?? null);
    // 练习册:这个 activity 里类型是「练习册」的那个参数(家长在首页按钮上填的,话题第一条记着)
    const wbParam = actDef?.params.find((p) => p.type === '练习册');
    const wbName = wbParam ? String(threadRun?.params?.[wbParam.name] ?? wbParam.default ?? '').trim() || null : null;
    const bookTitle = pageBase === 'textbook' ? active.textbook : fresh ? actDef?.book : first?.book;
    const les = pageBase ? await this.lessonOn(ws, tutor, now, date, thread, pageBase, photos, lecture, { workbook: wbName, course: String(threadRun?.params.课件 ?? ''), bookTitle, read: actDef?.read === 'aloud', archive: !input.eval && !input.replayOf }) : null;
    const math = isMathHomework(pageBase, t.subject);
    const methods = math && input.from === 'kid' && usesSchoolProgress(actDef);
    const file = pageBase === 'homework' && usesSchoolProgress(actDef) ? (await tutorBooks(ws, tutor, now)).active : pageBase === 'textbook' ? bookTitle : null;
    const school = file && les ? await schoolContext(ws, file, { index: les.src.book?.index, needIndex: pageBase === 'homework' && actDef?.cards === 'pinyin', methods }) : null;
    if (les && pageBase) {
      if (input.action === 'recall') les.src.recallOnly = true;
      // 出不出字卡只看 activity 头上的 cards:(src/schema/activity.ts),卡记进这个话题的那本册
      const cardBook = pageBase === 'homework' && actDef?.cards === 'pinyin' ? photoBook(ws, tutor, bookTitle) : null;
      if (cardBook) {
        const index = school ? school.index : (await this.bookOf(ws, tutor, now)).book?.index;
        les.src.cards = { tutor, thread, job, question: input.text, place: turnCardLayout(), readings: await cardReadings(index ?? null) };
      }
      active.lesson = { base: pageBase, src: les.src, at: les.lesson, ...(cardBook && !input.eval && !input.replayOf ? { cardBook } : {}) };
    }
    const photoPage = les && lessonPage(les.lesson);
    if (threadRun && input.from === 'kid' && !input.replayOf && !input.eval) {
      const read = new Set(photos);
      if (math && les && photoPage?.kind === 'photo' && photoPage.day) {
        const view = les.lesson.view ? photoWindow(les.lesson.viewSpace ?? null, les.lesson.view) : les.lesson.look?.box;
        const positions = homeworkPaper(photoPage.photos, photoPage.day, photoPage.origin, photoPage.cardRuns).boxes;
        photoPage.photos.forEach((ph, i) => {
          if (photoDay(ph, date) !== date && !(view && positions[i][1] < view[3] && positions[i][3] > view[1])) return;
          const words = les.src.photos?.[ph.src];
          if (les.running.includes(ph.src) || (words && !words.mathReview && missingMathText(words))) read.add(ph.src);
        });
      }
      if (read.size) await this.startPhotoWords(ws, tutor, threadRun.name, [...read]).catch(() => undefined);
      if (les && photoPage?.kind === 'photo' && /题|部分|[A-Z]\s*\d/i.test(text)) {
        const view = les.lesson.view ? photoWindow(les.lesson.viewSpace ?? null, les.lesson.view) : les.lesson.look?.box;
        const boxes = photoPage.day ? homeworkPaper(photoPage.photos, photoPage.day, photoPage.origin, photoPage.cardRuns).boxes : [];
        const old = photoPage.photos.filter((ph, i) => les.src.photos?.[ph.src]?.needsSections &&
          (!photoPage.day || photoDay(ph, date) === date || text.includes(dayTitle(photoDay(ph, date))) || (view && boxes[i][1] < view[3] && boxes[i][3] > view[1])));
        if (old.length) {
          await this.startPhotoWords(ws, tutor, threadRun.name, old.map(ph => ph.src), true).catch(() => undefined);
          les.src.photos = (await this.photoTexts(ws, les.lesson)).photos;
        }
      }
    }
    // 只说「写完了」「填好了」时，旧题的裁图不能用来核对刚改的纸面。
    const verify = math && !photos.length && input.from === 'kid' && (input.action === 'submit' || /[写填](?!好|完)|答案|看清|看看|核对|检查|读作|对[吗不]|看得清/.test(text)) ? text : null;
    const slate = les ? await this.lessonSlate(ws, tutor, date, thread, job, les, now, {
      compact, refreshGuide: compact || !session || last?.result !== 'ok', math, verify, fresh: photos,
      kidText: input.from === 'kid' ? input.text : '',
      // 只交图、应用代问和打断（包括一句没听到的 cut: 0）都不作上一问的口头回答。
      history: last && input.from === 'kid' && input.text.trim() && !input.action && !photos.length && !input.live?.app &&
        input.live?.cut === undefined && !input.eval && !input.replayOf
        ? { last, find: id => index.messages.find((m, i) => known[i] === thread && m.job === id) } : undefined,
      guide: input.guide, guideImage: input.guideImage, practice: input.practice, did: input.lecture ? lectureDid(lecture, input.lecture, marks) : [],
      reads: !actDef || actDef.tools.some(t => t.tool === '认字'),
    }) : null;
    // 每轮都可用指向的题取材，即便这张照片的文字层在本话题里已经发过。
    const clues = methods && les && photoPage?.kind === 'photo'
      ? homeworkClues(photoPage, les.src.photos, input.text, slate?.photoViewBox ?? null, les.lesson.look, photos) : [];
    const referenceBook = methods ? file ?? undefined : undefined;
    const query = input.from === 'kid' ? [text, clues.map(c => c.text).join('。').slice(0, 1200)].join(' ').trim() : '';
    const gathered = await gatherContext(ws, tutor, { from: input.from, at: now, textbook: active.textbook, referenceBook, ...(query ? { query } : {}), ...(memoryAgent ? { agent: memoryAgent } : {}) });
    const activityWarn = activityRun ? await attachActivity(ws, tutor, gathered, activityRun, activityInSystem) : [];
    // 家长笔记原文:新会话整篇带;续会话时这个话题带过、没改的只写「未变」
    const notes = noteVersions(gathered);
    const pack = session && !compact ? dropSeenNotes(gathered, seenNotes(index.messages, thread)) : gathered;
    // 这轮带不带工具(policy.tools):孩子说的话缺省不带,只凭上下文包答;带照片的(要 Read 看图)、
    // 系统任务带只读的(以前是整份白名单,照片里一句话就能让老师拿 Bash 读写 workspace 外);policy.tools: on 的老师总是整份。
    // 不带的那轮,只有工具才用得上的路径(refs / vault)不进包
    const tools: ToolSet = course || actDef?.base === 'courseware' ? 'off' : policy.tools === 'on' ? 'on' : input.from !== 'kid' || seen.length > 0 ? 'read' : 'off';
    const recall = input.from === 'kid' && !course && usesSchoolProgress(actDef) && canonicalSubject(t.subject) === '语文';
    if (tools === 'off') {
      delete pack.refs; delete pack.vault;
      if (recall) await attachWordRecall(pack, ws, tutor, now, input.text);
    }
    if (seen.length) { pack.photos = seen; pack.photoFiles = seen.map((p) => join(ws.root, p)); }
    if (last?.backMinutes !== undefined && !input.bookkeep) pack.backMinutes = last.backMinutes;
    if (les?.problem) activityWarn.push(les.problem);
    if (school?.problem) activityWarn.push(school.problem);
    if (school) pack.schoolProgress = school.schoolProgress;
    const bookMethods = methods && school?.index && !school.problem ? await attachHomeworkMethods(ws, pack, {
      index: school.index, mark: school.mark, at: now, activity: activityRun, speech: input.text, photos: clues, notes: gathered.notes,
      pending: photos.some(src => !les?.src.photos?.[src] || les.running.includes(src)),
    }) : undefined;
    if (active.lesson && bookMethods && !input.eval && !input.replayOf) {
      active.lesson.src.examples = bookMethods.flatMap((m, i) => m.demoSteps ? [{ slot: i + 1, name: m.name, printed: m.printed }] : []);
    }
    if (slate) {
      if (active.lesson && !input.eval && !input.replayOf) {
        if (slate.guideOptions) active.lesson.src.guideOptions = slate.guideOptions;
        if (slate.garden) active.lesson.src.garden = slate.garden;
        if (slate.practiceHelp) active.lesson.src.practiceHelp = slate.practiceHelp;
        else if (slate.guideOptions && slate.guide && input.guide && !input.guide.closed) active.lesson.src.guidePage = input.guide.base;
      }
      pack.slate = slate.slate;
      // 只带同一话题上一轮没落下的动作名。不要把诊断、模型原文或家长端的提醒塞进提示词。
      if (photoPage?.kind === 'photo' && photoPage.day && last?.warnings?.length && !photos.length) {
        const missed = new Set(last.warnings.flatMap(w => {
          const m = /^(?:讲稿里的 )?\[\[(写|摆|圈|划|看|加点)(?:\s[^\]]*)?\]\] (?:没做|做了一部分)/u.exec(w);
          return m ? [m[1]] : [];
        }));
        if (missed.size) {
          const note = `上一轮有些「${[...missed].join('、')}」动作没有显示。以「你画的」和窗图为准。需要示范时先看题再写，别让孩子去拍照处找字。`;
          pack.slate.teacher = [note, ...(pack.slate.teacher ?? [])];
        }
      }
      if (slate.notes.length) pack.pageNotes = slate.notes;
      // 附给老师的图只有一条路:这一轮新拍的照片附整张(读题,images),窗里的那一块附这一轮(孩子眼前的样子,boards,以后换成一句占位);照片在页上,不进 photos:

      delete pack.photos;
      delete pack.photoFiles;
    }
    // 小课堂上画的一处带一张截图,排在这一轮新拍的照片后面(storedMarks 的那段话照这个顺序说第几张)
    const images = slate ? seen.map((p) => join(ws.root, p)) : (pack.photoFiles ?? []);
    if (input.live) {
      const l = input.live;
      pack.live = { ...(l.caught ? { caught: l.caught } : {}), ...(l.cut !== undefined ? { cut: l.cut } : {}), ...(l.echo?.length ? { echo: l.echo } : {}), ...(l.mouth?.length ? { mouth: l.mouth } : {}), ...(l.app ? { app: l.app } : {}) };
    }
    const courseView = pageBase === 'courseware' ? les?.lesson.at : course?.lesson.at;
    if (courseView && ((course && course.lesson.at !== courseView) || (await courseLesson(ws, tutor, date, thread))?.lesson.at !== courseView)) throw new UsageError('课件已更新');
    const prompt = buildContextPack(pack, text, policy.contextPack);
    const req: BrainRequest = { agent: tutor, prompt, systemBody, runtime: input.runtime ?? t.runtime, effort: policy.effort, tools, readDirs: readDirsOf(ws), session, ...(compact ? { compact: { digest: threadDigest(index.messages.filter((m, i) => known[i] === thread && (!courseView || m.courseView === courseView))) } } : {}), ...(images.length ? { images } : {}), ...(slate?.boards.length ? { boards: slate.boards } : {}) };
    if (recall && tools !== 'off') req.lookupTextbook = word => lookupTextbook(ws, tutor, now, word);
    const plan = this.brain.plan(req);

    // 原声:落在这轮旁边(删话题一起删);写不下就当没有,消息照发
    const started = addMessage(index, { job, thread, ...(courseView ? { courseView } : {}), ...(fresh ? { reelId } : {}), at: pack.at, from: input.from, text, ...(input.action ? { action: input.action } : {}), ...(photos.length ? { photos } : {}), ...(input.device ? { device: input.device } : {}), ...(input.deviceId ? { deviceId: input.deviceId } : {}), ...(input.bookkeep ? { bookkeep: input.bookkeep } : {}), ...(input.tidy ? { tidy: input.tidy } : {}), ...(input.replayOf ? { replayOf: input.replayOf } : {}), ...(input.eval ? { eval: true as const } : {}), ...(input.live ? { live: true as const } : {}), ...(input.via ? { via: input.via } : {}), ...(input.lecture ? { lecture: { bundle: input.lecture.bundle, title: lecture?.title ?? input.lecture.bundle, watchedMs: input.lecture.watchedMs, finished: input.lecture.finished, pauses: input.lecture.pauses, ...(input.lecture.again ? { again: true as const } : {}), ...(lecture?.video ? { video: true as const } : {}), ...(marks.length ? { marks } : {}), ...(input.lecture.log?.length ? { log: input.lecture.log } : {}) } } : {}), ...(Object.keys(notes).length ? { notes } : {}), ...(fresh && activityRun ? { activity: activityRun } : {}), ...(fresh && pageBase ? { base: pageBase } : {}), ...(fresh && (pageBase === 'homework' || pageBase === 'textbook') && bookTitle ? { book: bookTitle } : {}), ...(fresh && actDef?.listen === 'open' ? { listen: 'open' as const } : {}), ...(compact ? { compacted: true as const } : {}), ...(lectureWarn.length || activityWarn.length ? { warnings: [...lectureWarn, ...activityWarn] } : {}), result: 'running', artifacts: [], runtime: plan.runtime });
    await writeIndex(ws, started);
    // 板的日志记一笔:这一轮把板交给了老师(下一轮「孩子做的」从这之后算;给了全文的下一轮写「未变」)
    if (slate) await appendBoard(ws, tutor, date, thread, { at: now.toISOString(), k: 'turn', job,
      ...(slate.told.length ? { told: slate.told } : {}), ...(slate.guide ? { guide: slate.guide } : {}),
      ...(slate.compared && { compared: slate.compared }), ...(slate.practice && { practice: slate.practice }) });
    // 口头题：孩子真说到了题里的内容，就在书上盖印。重放和评测不算。
    if (slate?.prose && input.practice?.prose?.phase === 'do' && !input.practice.prose.closed && input.from === 'kid' && !input.eval && !input.replayOf && saidEnough(slate.prose.prose.task, input.text))
      await sealProse(ws.root, slate.prose.source, slate.prose.page, slate.prose.zone, slate.prose.prose, now);
    // 运行记录:除了系统提示的来源(activity 文件)与技能,还记这轮带进上下文的每篇笔记、替老师查的每个文件,事后重建得出老师看到的是哪一版
    const notesSent = (pack.notes ?? []).map((n) => ({ role: n.role, path: n.path, hash: textHash(n.text), chars: n.text.length, ...(n.cut ? { cut: true as const } : {}) }));
    await writeRunFile(ws, tutor, date, job, { at: pack.at, prompt, boards: req.boards?.map((p) => relative(ws.root, p).split(sep).join('/')), plan, sources: { ...(await snapshotSources(ws, threadRun ? activityFile(ws.root, tutor, threadRun.name) : null)), notes: notesSent, retrieved: gathered.retrieved, ...(bookMethods ? { bookMethods } : {}) } });

    active.job = job;
    if (input.live) active.live = true;
    // 实时的一轮讲稿是嘴念的,不按 replyMaxChars 截(截了孩子听到半句:10-20「题目已经…」后面「你补上 ēng 就行」没了)
    const runPolicy = input.live ? { ...policy, replyMaxChars: Number.MAX_SAFE_INTEGER } : policy;
    active.done = this.spawn(ws, tutor, date, job, thread, req, plan, runPolicy, active).finally(() => {
      if (this.active.get(tutor) === active) this.active.delete(tutor);
    });
    const page = les && lessonPage(les.lesson);
    const sent = page?.kid.rings?.filter((r) => r.job === job);
    return { tutor, date, job, thread, ...(reelId ? { reelId } : {}), ...(page && sent?.length ? { rings: { base: page.id, ids: sent.map((r) => r.id) } } : {}), ...(actDef?.reply === 'mouth' ? { reply: 'mouth' as const } : {}), plan, done: active.done };
  }

  /**
   * 记账(《obsidian仓库设计.md》§4 / §6):家长晚上点一次。这天索引里每个还没记过、有孩子的话或打了分的话题,各起一轮记账任务
   * (from: system、resume 那个话题的会话,消息正文是 bookkeepingPrompt),顺着跑,老师回的「## 记账」段由 settleDiary 落进日记。
   * 立刻返回排了哪些、跳过哪些;链在后台跑(flush 会等,done 也行)。老师正忙 → BusyError。
   * tidy: false 记完不整理记忆(自动记账记今天的话题时,孩子晚上可能还来,src/runtime/auto-bookkeep.ts)。
   */
  async bookkeep(tutor: string, date: string, only?: string[], opts: { tidy?: boolean } = {}): Promise<{ queued: string[]; skipped: { thread: string; why: string; oldRuntime?: string }[]; done: Promise<void> }> {
    const ws = this.getWs();
    const t = ws.config.tutors[tutor];
    if (!t) throw new UsageError(`没有叫 ${tutor} 的老师;cotutor.json 的 tutors 里有:${Object.keys(ws.config.tutors).join('、')}`);
    // 上次记到一半断了的(写完日记、没记进索引):先对照日记补记,不然这里当没记过又记一遍。老师正跑着时它的 pending 是真在写,不碰
    const read = await readIndex(ws, tutor, date);
    const recovered = this.active.get(tutor) ? { index: read, changed: false } : await recoverPending(ws, read);
    if (recovered.changed) await writeIndex(ws, recovered.index);
    const index = recovered.index;
    // 整理记忆那轮自成一个话题,不是学的东西,不记账
    const ids = threads(index.messages);
    const all = [...new Set(ids.filter((_, i) => !index.messages[i].tidy))];
    const titles = new Map<string, string>();
    const queued: string[] = [];
    const skipped: { thread: string; why: string; oldRuntime?: string }[] = [];
    const runtimeName = t.runtime ?? ws.config.runtimes.default;
    for (const th of only ?? all) {
      if (!all.includes(th)) skipped.push({ thread: th, why: `${date} 没有这个话题` });
      else if (index.booked[th]) skipped.push({ thread: th, why: `记过了(${index.booked[th]})` });
      // 换过运行时:老师接不上那时的对话,硬记就是编(2026-10-31 副本上试过,还被整理进了记忆)
      else if (!sameRuntime(index, th, runtimeName)) skipped.push({ thread: th, why: `这个话题是在「${index.sessions[th].runtime}」下聊的,老师现在用「${runtimeName}」,接不上那时的对话,不记账`, oldRuntime: index.sessions[th].runtime });
      else if (!only && !kidQuestions(index.messages, th).length && index.ratings[th] === undefined) skipped.push({ thread: th, why: '没有孩子的话也没打分' });
      else {
        const first = index.messages[ids.indexOf(th)];
        if (first.base === 'courseware') {
          const state = await courseLesson(ws, tutor, date, th);
          if (!state || !index.messages.some((m, i) => ids[i] === th && m.courseView === state.lesson.at && m.result === 'ok')) {
            skipped.push({ thread: th, why: '课件已变更，当前选页还没有可记的对话' });
            continue;
          }
        }
        const file = await threadTextbook(ws, index, th, first);
        if (first.base === 'textbook' && !file) {
          skipped.push({ thread: th, why: '旧话题里认不出是哪一册课本，保留原记录，跳过记账' });
          continue;
        }
        if (file) titles.set(th, volumeTitle(file));
        queued.push(th);
      }
    }
    if (!queued.length) return { queued, skipped, done: Promise.resolve() };
    const busy = this.active.get(tutor);
    if (busy) throw new BusyError(tutor, busy.job);
    const headings = textbookHeadings(await readTextbooks(ws));
    const chain = (async () => {
      for (const th of queued) {
        try {
          const idx = await readIndex(ws, tutor, date);
          // 话题里有照片:提示词多一句,让 summary 把册子 / 页 / 题号 / 题面写成文字(日记不存图,《obsidian仓库设计.md》§5)
          const ths = threads(idx.messages);
          const title = titles.get(th);
          const base = idx.messages[ths.indexOf(th)]?.base;
          const scope = base === 'courseware' ? (await courseLesson(ws, tutor, date, th))?.lesson.at : undefined;
          const history = scope ? idx.messages.filter((m, i) => ths[i] === th && m.courseView === scope) : idx.messages;
          const photos = idx.messages.reduce((n, m, i) => n + (ths[i] === th ? (m.photos?.length ?? 0) : 0), 0);
          const started = await this.send(tutor, { from: 'system', text: bookkeepingPrompt({ thread: th, rating: idx.ratings[th], keepScore: ws.config.vault.keepScore, book: title, headings: title ? headings.filter(h => h.startsWith(title + '#')) : headings, photos, mathHomework: isMathHomework(base, t.subject), memory: threadMemory(history, th) }), thread: th, date, bookkeep: { thread: th } });
          await started.done;
        } catch {
          /* 这条记不了(老师忙 / 起不来),下一条照记;索引里没记 booked,再点一次记账会重试 */
        }
      }
      // 账记完,这位老师整理一遍记忆:自己那篇和这天用过的 activity 那几篇(新会话,结果直接落盘;《obsidian仓库设计.md》§8)
      if (opts.tidy === false) return;
      try {
        await this.tidyMemory(tutor, date);
      } catch {
        /* 整理不了(老师忙 / 起不来)不影响记账;下次记账再整理 */
      }
    })();
    this.background.add(chain);
    void chain.finally(() => this.background.delete(chain));
    return { queued, skipped, done: chain };
  }

  /**
   * 记账后整理记忆:老师自己那篇(agent: <老师>),和这天话题里用过的每个 activity 那篇(agent: <老师>/<activity>),
   * 有条目的各起一轮(新会话、from: system、tidy),一篇跑完再下一篇;回整理了哪几篇(agent),一篇都没有回 []。
   * 新记忆都进 activity 那篇,不整理它们就只会越攒越多。老师回的「## 记忆」段照单落回那一篇(planMemoryOf 不限条数)。
   * 起不来(老师忙)就抛,前面整理完的照算
   */
  async tidyMemory(tutor: string, date: string): Promise<string[]> {
    const ws = this.getWs();
    const index = await readIndex(ws, tutor, date);
    const used = [...new Set(index.messages.flatMap((m) => (m.activity ? [m.activity.name] : [])))];
    const targets: { agent: string; tidy: true | { activity: string } }[] = [{ agent: tutor, tidy: true }, ...used.map((activity) => ({ agent: activityMemory(ws, tutor, activity).agent, tidy: { activity } }))];
    const memories = (await scanVault(ws)).notes.filter((n) => n.props.cotutor === 'memory');
    const tidied: string[] = [];
    for (const { agent, tidy } of targets) {
      const note = memories.find((n) => n.props.agent?.trim() === agent);
      const count = note ? memoryCount(note.text) : 0;
      if (!count) continue;
      const started = await this.send(tutor, { from: 'system', text: tidyMemoryPrompt({ date, count, cap: MEMORY_TIDY_CAP, diaryFile: join(ws.paths.diary, `${date}.md`) }), date, tidy });
      await started.done;
      tidied.push(agent);
    }
    return tidied;
  }

  /**
   * 「## 记忆」段 → 建议与要怎么改,还不写:讲课的轮每轮最多 MEMORY_MAX_PER_TURN 条(记账轮对一遍这个话题记的,最多 MEMORY_MAX_PER_THREAD 条),
   * 一个话题(连记账轮)新增最多 MEMORY_MAX_PER_THREAD 条
   * (threadDone = 前面几轮新增了几条;整理轮都不限,给 null);回放、eval 不写。
   * 证据对孩子在这个话题里说过的话(整理轮自成话题,对这一天的);老师写的 `孩子:` 进孩子的记忆。
   * seen = 这轮上下文包里老师看到的那两篇的版本(消息的 notes.memory / notes.child,`路径@hash`)
   */
  private async planMemoryOf(ws: Workspace, tutor: string, date: string, items: string[], asked: ConversationMessage | undefined, said: readonly string[], threadDone: number | null, clip: number, owner?: { agent: string; display: string }, book?: string): Promise<{ proposals: MemoryProposal[]; plan: MemoryPlan | null; child: MemoryPlan | null; warnings: string[] }> {
    if (asked?.replayOf || asked?.eval) return { proposals: [], plan: null, child: null, warnings: [asked.eval ? 'eval 不写记忆' : '回放不写记忆'] };
    const seenOf = (v: string | undefined): { path: string; hash: string; clip: number } | undefined => {
      const at = v?.lastIndexOf('@') ?? -1;
      return v && at > 0 ? { path: v.slice(0, at), hash: v.slice(at + 1), clip } : undefined;
    };
    const seen = seenOf(asked?.notes?.memory);
    const childSeen = seenOf(asked?.notes?.child);
    const shared = Boolean(ws.config.tutors[tutor]);
    return planMemory(ws, { book, agent: owner?.agent ?? tutor, display: owner?.display ?? ws.config.tutors[tutor]?.display ?? tutor, items, max: asked?.tidy ? null : asked?.bookkeep ? MEMORY_MAX_PER_THREAD : MEMORY_MAX_PER_TURN, ...(asked?.tidy || threadDone === null ? {} : { thread: { done: threadDone, max: MEMORY_MAX_PER_THREAD } }), date, said, shared, ...(seen ? { seen } : {}), ...(childSeen ? { childSeen } : {}) });
  }

  private async spawn(ws: Workspace, tutor: string, date: string, job: string, thread: string, req: BrainRequest, plan: RunPlan, policy: Policy, active: Active): Promise<ConversationIndex> {
    const replyMaxChars = policy.replyMaxChars;
    const files = conversationFiles(ws.dirs.conversations, tutor, date);
    // 埋点:从这一轮起算,firstReadyMs = 第一句出来(嘴能开口),doneMs = 脑回完
    const t0 = Date.now();
    const timing: Timing = { startedAt: new Date(t0).toISOString() };
    const since = (): number => Date.now() - t0;
    // 事件:每道工序的关键点发一条,追加到 events.jsonl(按序),同时给内存里的订阅者;写盘失败不影响这一轮
    let eventsChain: Promise<void> = Promise.resolve();
    const events: RunEvent[] = [];
    const emit = (e: RunEventInput): void => {
      const event = { t: since(), ...e } as RunEvent;
      events.push(event);
      eventsChain = eventsChain.then(() => appendFile(files.events(job), `${JSON.stringify(event)}\n`)).catch(() => {});
      for (const fn of this.listeners) {
        try {
          fn({ tutor, date, job, event });
        } catch {
          /* 订阅者的错不影响这一轮 */
        }
      }
    };
    // 讲稿不配音(嘴照念):第一句出来就能开口(记 firstReadyMs、发 ready:speak)
    let linesSeen = 0;
    const speak = (): void => {
      if (timing.firstReadyMs !== undefined) return;
      timing.firstReadyMs = since();
      emit({ lane: 'ready', kind: 'speak' });
    };
    // 流式:脑的正文变了就(节流 150ms)重解析成 partial 讲稿
    let dirty = false;
    let timer: NodeJS.Timeout | null = null;
    const reparse = (): void => {
      timer = null;
      if (!dirty) return;
      dirty = false;
      // 先剥「## 记账」再解析,和定稿的 deriveKidView 同一条路;不剥的话固定段写在前面的那轮流式时什么都出不来(2026-09-13 控制台里看见的)
      const parsed = parseBoard(parseSections(brainRun.text()).body, { partial: true });
      const section = this.fitBoard(parsed.section, active, parsed.warnings.map(w => w.text)).section;
      const lines = section.lines.map((l) => ({ ...l, text: truncateReply(l.text, replyMaxChars).text }));
      active.partial = lines.length || section.acts?.length ? { lines, partial: true, ...(section.acts ? { acts: section.acts } : {}) } : null;
      if (lines.length) speak();
      for (; linesSeen < lines.length; linesSeen++) emit({ lane: 'main', kind: 'line', line: linesSeen, text: lines[linesSeen].text, ...lineFlags(lines[linesSeen]) });
    };
    // 请老师(src/brain/):正文、工具随流回报
    const brainRun = this.brain.start(req, plan, { tutor, files: { log: files.log(job), err: files.err(job), history: files.brain(thread) }, stall: policy.stall }, {
      onStart: (s) => emit({ lane: 'main', kind: 'start', cli: s.cli, runtime: s.runtime, resume: s.resume }),
      onText: () => {
        dirty = true;
        if (!timer) timer = setTimeout(reparse, 150);
      },
      onTool: (tl) => emit({ lane: 'main', kind: 'tool', name: tl.name }),
      onExit: (at) => {
        timing.doneMs = at - t0;
        if (timer) clearTimeout(timer);
      },
    });
    const { transcript, tools, warnings } = await brainRun.done;
    emit({ lane: 'main', kind: 'exit', ok: transcript.final.ok, ...(transcript.final.reason ? { reason: transcript.final.reason } : {}), ...(transcript.final.inTokens !== undefined ? { tokens: { in: transcript.final.inTokens, out: transcript.final.outTokens ?? 0 } } : {}), ...(transcript.final.numTurns !== undefined ? { turns: transcript.final.numTurns } : {}) });
    const kidView = deriveKidView(transcript, { replyMaxChars });
    kidView.warnings.push(...warnings);
    if (kidView.section) {
      // 这一轮写着的时候后台可能刚认完字:定稿前再读一遍
      if (active.lesson) active.lesson = { ...active.lesson, src: { ...active.lesson.src, photos: (await this.photoTexts(ws, active.lesson.at)).photos } };
      const fit = this.fitBoard(kidView.section, active, kidView.warnings);
      kidView.section = fit.section;
      kidView.kidText = fit.section.lines.map(line => line.text).join('\n') || null;
      kidView.warnings.push(...fit.why);
      // 这一节落好的动作照先后落进这节课的状态(先收上一轮的圈、划、加点,一句一句落、记念完几句,同孩子端);落的是现在的样子(这一轮写着的时候孩子可能又画了、揭了)
      if (active.lesson) {
        const acts = sectionActs(fit.section);
        const cardBook = active.lesson.cardBook;
        if (cardBook) {
          for (const a of acts) if (a.k === '字卡') {
            try { await keepHomeworkCard(cardBook.dir, cardBook.subject, a.card); }
            catch (error) { kidView.warnings.push(`字卡「${a.card.char}」当天清单写入失败：${error instanceof Error ? error.message : String(error)}`); }
          }
        }
        await updateLesson(ws, tutor, date, thread, (l) => (l.jobs.includes(job) || (active.lesson?.base === 'courseware' && l.at !== active.lesson.at.at) ? l : lessonDone(lessonSection(l, fit.section, job), job)));
        // 老师翻到了课本的一课:记下这本书翻到哪了(下次目录停在这一课)
        const went = [...acts].reverse().find((a): a is Extract<LessonAct, { k: '翻' }> => a.k === '翻');
        if (went?.page.kind === 'book' && went.page.title !== BOOK_TOC) await rememberBook(ws, went.page.src, went.page.title, (this.opts.now ?? (() => new Date()))(), undefined, went.page.entry, active.lesson.src.book?.index.sha256);
      }
    }
    // 整块出的(没走流式):句子这时才第一次见到,也发一遍
    if (kidView.section) {
      for (; linesSeen < kidView.section.lines.length; linesSeen++) emit({ lane: 'main', kind: 'line', line: linesSeen, text: kidView.section.lines[linesSeen].text, ...lineFlags(kidView.section.lines[linesSeen]) });
    }
    if (timing.firstReadyMs === undefined && (kidView.section?.lines.length || kidView.kidText)) timing.firstReadyMs = since();
    if (kidView.section) emit({ lane: 'ready', kind: 'all', lines: kidView.section.lines.length });
    // 重新读索引再并入:跑的这段时间里别的字段(比如家长改了别的)不被旧对象盖掉
    const latest = await readIndex(ws, tutor, date);
    const jobAt = latest.messages.findIndex((m) => m.job === job);
    const run = jobAt >= 0 ? threadActivity(latest.messages, threads(latest.messages)[jobAt]) : null;
    const actFile = run ? await readActivity(ws, tutor, run.name) : null;
    let next = applyRun(latest, job, { transcript, kidView, runtime: plan.runtime, timing, tools });
    const patch = (f: (m: ConversationMessage) => ConversationMessage): void => { next = { ...next, messages: next.messages.map((m) => (m.job === job ? f(m) : m)) }; };
    const asked = latest.messages.find((m) => m.job === job);
    // 老师不直接写 vault,回的段由应用落盘;写了什么、没写成为什么都在这条的 warnings 里(家长视图看 remembered 与提醒)
    // 「## 记忆」段:每条是建议,证据对不上孩子说过的不记;其余增 / 改 / 删落进这位 agent 的记忆文件,memoryLines 留给删话题时撤
    // 记进哪篇:整理某个 activity 那篇的轮落回那篇;activity 话题进它自己那篇;别的(整理老师自己那篇)进老师那篇
    const owner = typeof asked?.tidy === 'object' ? activityMemory(ws, tutor, asked.tidy.activity) : actFile && run ? activityMemory(ws, tutor, run.name) : undefined;
    const book = active.textbook && volumeTitle(active.textbook);
    const memory = kidView.memory.length ? await this.planMemoryOf(ws, tutor, date, kidView.memory, asked, kidSaid(latest.messages, asked?.tidy ? null : thread), asked?.tidy ? null : threadMemoryAdds(latest.messages, thread, job), policy.contextPack.entryChars, owner, book) : null;
    if (memory?.proposals.length) patch((m) => ({ ...m, memoryProposals: memory.proposals }));
    // 记账那轮:「## 记账」段 → 这个话题在日记里的一段;写进去的原文记在这轮上,删话题时从日记里摘掉(memory/vault.ts 的 undoThreadVault)
    const bookThread = asked?.bookkeep?.thread;
    const t = ws.config.tutors[tutor];
    const diary = bookThread ? planDiary({ date, book, index: next, thread: bookThread, bookkeeping: kidView.bookkeeping, subject: t?.subject ?? t?.display ?? tutor, keepScore: ws.config.vault.keepScore }) : null;
    const vaultWarnings = [...(memory?.warnings ?? []), ...(diary ? ('warning' in diary ? [diary.warning] : diary.notes) : [])];
    // 先在索引上记一笔 pending,再写 vault,写完换成结果(《运行层行为设计》§5):中间断了,下次记账、删话题前由 recoverPending 对照文件补
    const mp = memory?.plan;
    const cp = memory?.child;
    const db = diary && 'block' in diary && bookThread ? { file: diary.file, block: diary.block, thread: bookThread } : null;
    const pendingOf = (x: MemoryPlan): PendingMemory => ({ file: x.file, base: x.base === null ? null : textHash(x.base), hash: textHash(x.text), changes: x.changes, lines: x.lines });
    if (mp || cp || db) {
      const pending = { ...(mp ? { memory: pendingOf(mp) } : {}), ...(cp ? { child: pendingOf(cp) } : {}), ...(db ? { diary: db } : {}) };
      patch((m) => ({ ...m, pending }));
      await writeIndex(ws, next);
      patch(({ pending: _, ...m }) => m);
    }
    const remembered: string[] = [];
    for (const [x, child] of [[mp, false], [cp, true]] as [MemoryPlan | null | undefined, boolean][]) {
      if (!x) continue;
      const w = await writeVaultMemory(ws, x).catch((err: unknown) => `${child ? '孩子的记忆' : '记忆'}没写进去:${err instanceof Error ? err.message : String(err)}`);
      if (w) { vaultWarnings.push(w); continue; }
      remembered.push(...(child ? childChanges(x.changes) : x.changes));
      patch((m) => (child ? { ...m, childLines: x.lines } : { ...m, memoryLines: x.lines }));
    }
    if (remembered.length) patch((m) => ({ ...m, remembered }));
    if (db) {
      try {
        await writeDiaryBlock(ws, date, db.block);
        patch((m) => ({ ...m, diaryBlock: db.block }));
        next = { ...next, booked: { ...next.booked, [db.thread]: job } };
        emit({ lane: 'ledger', kind: 'diary', thread: db.thread, file: db.file });
      } catch (err) {
        vaultWarnings.push(`记账:日记没写进去:${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (vaultWarnings.length) patch((m) => ({ ...m, warnings: [...(m.warnings ?? []), ...vaultWarnings] }));
    await writeIndex(ws, next);
    emit({ lane: 'index', kind: 'written', warnings: next.messages.find((m) => m.job === job)?.warnings?.length ?? 0 });
    await eventsChain;
    return next;
  }
}
