/**
 * 孩子端发一条的验与拼:孩子端只走实时那条连接(src/runtime/live/turns.ts),经 Runner.accept 进来。
 * 验正文、话题、首页按钮、小课堂、activity、照片,拼成 Runner.send 的入参;不对回 reject(状态码 + 错误名),连接上回 {t:'err'}。不起老师。
 */
import { join, relative, sep } from 'node:path';
import { readLesson } from './journal/lesson-store.ts';
import { readActivity } from './activity-state.ts';
import { HomeViaSchema, DeviceSchema, BookPracticePositionSchema, KidActionSchema, KID_IMAGE_LIMIT, HOMEWORK_TITLE, canonicalSubject, type ActivityValue } from '../schema/index.ts';
import { BUNDLE_ID_RE } from '../schema/home.ts';
import { spokeIn, threads } from '../schema/index.ts';
import { MARK_MAX, MARK_MAX_POINTS, MARK_MAX_STROKES } from '../board/lecture.ts';
import { lessonPage } from '../board/lesson.ts';
import type { Workspace } from '../schema/index.ts';
import { messageVia, resolveVia } from './home/store.ts';
import { validDevice } from './journal/kid-log.ts';
import type { IncomingMark } from './lecture.ts';
import type { SendInput } from './runner.ts';
import { capturePathOk, readIndex } from './journal/store.ts';

export interface KidReject {
  status: 400 | 409;
  error: 'bad_request' | 'bad_via' | 'no_thread';
  /** 给人看的一句(多数没有) */
  message?: string;
}

export type KidAccept = { input: SendInput } | { reject: KidReject };

const reject = (status: KidReject['status'], error: KidReject['error'], message?: string): { reject: KidReject } => ({ reject: { status, error, ...(message ? { message } : {}) } });

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export async function kidInput(ws: Workspace, tutor: string, body: unknown, date: string, deviceId?: string | null, entering = false, now = new Date()): Promise<KidAccept> {
  if (!isObj(body) || typeof body.text !== 'string') return reject(400, 'bad_request');
  const action = body.action === undefined ? undefined : KidActionSchema.safeParse(body.action).data;
  if (body.action !== undefined && !action) return reject(400, 'bad_request');
  const photos = await photosOf(ws, body.photos);
  if (photos === null) return reject(400, 'bad_request');
  const thread = body.thread === undefined ? undefined : typeof body.thread === 'string' && /^\d{4}-\d+$/.test(body.thread) ? body.thread : null;
  if (thread === null) return reject(400, 'bad_request');
  const today = await readIndex(ws, tutor, date);
  const device = body.device === undefined ? undefined : DeviceSchema.safeParse(body.device);
  if (device && !device.success) return reject(400, 'bad_request');
  // 首页的按钮:via 带入口标识和可选的封面册名,服务端按当前老师与可用材料解析入口;对不上就 400(孩子端刷新首页)
  const via = body.via === undefined ? undefined : HomeViaSchema.safeParse(body.via);
  if (via && !via.success) return reject(400, 'bad_request');
  const button = via ? await resolveVia(ws, tutor, via.data!, now) : null;
  if (via && !button) return reject(400, 'bad_via');
  let text = body.text;
  // 新话题只从首页的按钮(activity、方砖、小课堂)开始(没有自由话题);别的都接着今天的一个话题
  let newThread = false;
  let pick = thread;
  let activity: { name: string; params: Record<string, ActivityValue> } | undefined;
  // 小课堂:看完才能开口——这一条要带 lecture(哪份课包、看完了、看了多久、停过几次、画过的几处),字是孩子说的;新开话题。
  // 问过以后「再看一遍」:同一话题的下一条带 lecture(新画的、又看的过程;话题得是从这份课包开始的)
  let lecture: (NonNullable<ReturnType<typeof lectureOf>> & { again?: true }) | null | undefined = lectureOf(body.lecture);
  if (lecture === null) return reject(400, 'bad_request');
  if (lecture) {
    const shots = lecture.marks.flatMap((k) => (k.image ? [k.image] : []));
    if (shots.length + (photos?.length ?? 0) > KID_IMAGE_LIMIT) return reject(400, 'bad_request', `照片和画的截图一共最多 ${KID_IMAGE_LIMIT} 张`);
    for (const x of shots) if (!(await capturePathOk(ws, x))) return reject(400, 'bad_request');
  }
  if (lecture && button?.kind !== 'lecture') {
    if (!thread || via) return reject(400, 'bad_request');
    const ids = threads(today.messages);
    const mine = today.messages.filter((_, i) => ids[i] === thread);
    const firstWatch = mine.find((m) => m.lecture && !m.lecture.again)?.lecture;
    if (firstWatch) {
      if (firstWatch.bundle !== lecture.bundle || (!lecture.marks.length && !lecture.log.length)) return reject(400, 'bad_request');
      lecture = { ...lecture, again: true };
    } else {
      const door = mine[0];
      if (!door?.enter || (door.base !== 'homework' && door.base !== 'workbook') || !lecture.finished || spokeIn(mine, thread)) return reject(400, 'bad_request');
      const bundle = lecture.bundle;
      const lesson = await readLesson(ws, tutor, date, thread);
      if (!lesson.pages.some((p) => p.kind === 'lecture' && p.bundle === bundle)) return reject(400, 'bad_request');
    }
  }
  if (button?.kind === 'lecture') {
    if (!lecture || lecture.bundle !== button.bundle || !lecture.finished) return reject(400, 'bad_request', '小课堂要看完才能问');
    if (button.activity) activity = button.activity;
    if (entering) {
      const base = activity && (await readActivity(ws, tutor, activity.name))?.base;
      if (base !== 'homework' && base !== 'workbook') return reject(400, 'bad_request');
    }
    newThread = true;
    pick = undefined;
  }
  // activity 按钮(含方砖):新开话题、发按钮上的字;参数是 resolveVia 按 activity 文件解析好的,记在这条消息上
  if (button?.kind === 'activity') {
    text = button.label;
    newThread = true;
    pick = undefined;
    activity = { name: button.activity, params: button.params };
  }
  if (photos?.length) {
    const ids = threads(today.messages);
    const door = today.messages.find((_, i) => ids[i] === (thread ?? ids.at(-1)));
    if (button ? button.kind === 'activity' && button.activity === '看课件' : door?.base === 'courseware') return reject(400, 'bad_request');
  }
  if (!entering && !text.trim() && action !== 'submit' && !photos?.length) return reject(400, 'bad_request');
  // 「直接给答案」只随已进门的照片册交图。小课堂也能挂照片册，不能从那里借这个入口。
  if (action === 'answers') {
    if (entering || !thread || button || lecture || body.practice !== undefined || text || !photos?.length)
      return reject(400, 'bad_request');
    const door = today.messages.find(m => m.job === thread);
    // 直接带孩子第一句话进入的作业话题没有单独的 enter 记录，核对话题首轮和当前作业本。
    if (door?.from !== 'kid' || door.thread !== thread || door.base !== 'homework' || !door.activity ||
      door.lecture || door.eval || door.replayOf) return reject(400, 'bad_request');
    const act = await readActivity(ws, tutor, door.activity.name);
    if (act?.base !== 'homework' || act.answers !== 'direct' || !act.tutor) return reject(400, 'bad_request');
    const lesson = await readLesson(ws, tutor, date, thread);
    const page = lessonPage(lesson);
    if (page?.kind !== 'photo' || !page.directAnswers || page.day !== date || page.title !== (act.book ?? HOMEWORK_TITLE) ||
      lesson.pages.some(p => p.kind === 'lecture')) return reject(400, 'bad_request');
    // 张号按本批顺序。只收今天刚上传的原图，路径和 writeCapture 返回的写法一致，旧照片不能重用。
    const dir = relative(ws.root, join(ws.paths.captures, date)).split(sep).join('/') + '/';
    const batch = new Set(photos);
    if (batch.size !== photos.length || page.photos.some(p => batch.has(p.src)) ||
      photos.some(src => !src.startsWith(dir) || !/^\d{4}-\d+\.(?:jpg|png)$/.test(src.slice(dir.length)))) return reject(400, 'bad_request');
  }
  // 「学过的课文」是已有语文课本话题里的口头提问，不接受新入口或交题。
  if (action === 'recall' && (entering || !thread || button || lecture || photos?.length || body.practice ||
    canonicalSubject(ws.config.tutors[tutor]?.subject) !== '语文' || today.messages.find(m => m.job === thread)?.base !== 'textbook')) {
    return reject(400, 'bad_request');
  }
  // 不开新话题的:要接着今天的一个话题(写了 thread 就是它,没写是最后那个);一个也没有 → 400,孩子端回首页从按钮开始
  if (!newThread) {
    const ths = threads(today.messages);
    if (pick ? !ths.includes(pick) : !ths.length) return reject(400, 'no_thread', '先从首页的按钮开始');
  }
  const practice = entering || !body.practice ? undefined : BookPracticePositionSchema.safeParse(body.practice).data;
  if (!entering && body.practice !== undefined && !practice) return reject(400, 'bad_request');
  const image = typeof body.image === 'string' ? body.image : undefined;
  return { input: { from: 'kid', text, action, newThread, thread: pick, device: device?.data, ...(validDevice(deviceId) ? { deviceId: deviceId! } : {}), photos, ...(via && button ? { via: messageVia(via.data!, button) } : {}), ...(activity ? { activity } : {}), ...(button?.kind === 'activity' && button.textbook ? { textbook: button.textbook } : {}), ...(lecture ? { lecture } : {}), ...(practice ? { practice: { ...practice, image } } : {}) } };
}

/** 消息里的 photos[]:都得是 captures/ 里在的文件(相对 workspace 根);不合法 → null */
export async function photosOf(ws: Workspace, v: unknown): Promise<string[] | null | undefined> {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > KID_IMAGE_LIMIT || !v.every((p): p is string => typeof p === 'string')) return null;
  for (const p of v) if (!(await capturePathOk(ws, p))) return null;
  return v;
}

/** 一处画里一笔最多几个点(播放器抽到 MARK_STROKE_POINTS,这里松一点);一条消息最多几处、一处几笔几个点见 src/board/lecture.ts */
const MAX_STROKE_POINTS = 400;
/** 看的过程最多几条(拖进度条只记松手那一下,一堂课几十条) */
const MAX_WATCH_LOG = 500;
type WatchLog = { t: number; pos: number; play: boolean }[];

/** 孩子看完小课堂带来的:{bundle, watchedMs, finished, pauses, marks?};没带 undefined,形状不对 null(路由回 400) */
function lectureOf(v: unknown): { bundle: string; watchedMs: number; finished: boolean; pauses: number; marks: IncomingMark[]; log: WatchLog } | null | undefined {
  if (v === undefined) return undefined;
  if (!isObj(v) || typeof v.bundle !== 'string' || !BUNDLE_ID_RE.test(v.bundle) || typeof v.watchedMs !== 'number' || !(v.watchedMs >= 0) || v.watchedMs > 6 * 3600_000 || typeof v.finished !== 'boolean') return null;
  const pauses = v.pauses === undefined ? 0 : v.pauses;
  if (typeof pauses !== 'number' || !Number.isInteger(pauses) || pauses < 0 || pauses > 999) return null;
  const raw = v.marks === undefined ? [] : v.marks;
  if (!Array.isArray(raw) || raw.length > MARK_MAX) return null;
  const marks: IncomingMark[] = [];
  const point = (p: unknown): [number, number] | null => (Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e5) ? [Math.round(p[0] as number), Math.round(p[1] as number)] : null);
  for (const m of raw as unknown[]) {
    if (!isObj(m) || typeof m.atMs !== 'number' || !(m.atMs >= 0) || m.atMs > 6 * 3600_000) return null;
    // 一处 = 停在同一刻画的几笔(strokes);以前一笔一处(path),照读
    const rawStrokes = Array.isArray(m.strokes) ? (m.strokes as unknown[]) : Array.isArray(m.path) ? [m.path] : null;
    if (!rawStrokes || !rawStrokes.length || rawStrokes.length > MARK_MAX_STROKES) return null;
    const strokes: [number, number][][] = [];
    for (const st of rawStrokes) {
      if (!Array.isArray(st) || st.length < 2 || st.length > MAX_STROKE_POINTS) return null;
      const pts = st.map(point);
      if (pts.some((p) => p === null)) return null;
      strokes.push(pts as [number, number][]);
    }
    if (strokes.reduce((n, st) => n + st.length, 0) > MARK_MAX_POINTS) return null;
    // 截图(先 POST photos 拿到的 captures/ 路径;在不在由路由再查)
    if (m.image !== undefined && (typeof m.image !== 'string' || m.image.length > 200)) return null;
    // 画下去的那一刻(离发出去多少毫秒,≤ 0;录像用)
    const t = m.t === undefined ? undefined : typeof m.t === 'number' && Number.isFinite(m.t) && m.t <= 0 && m.t > -6 * 3600_000 ? Math.round(m.t) : null;
    if (t === null) return null;
    marks.push({ atMs: Math.round(m.atMs), strokes, ...(typeof m.image === 'string' ? { image: m.image } : {}), ...(t !== undefined ? { t } : {}) });
  }
  // 看的过程(录像用):放 / 停 / 拖到哪,一次一条,t ≤ 0
  const rawLog = v.log === undefined ? [] : v.log;
  if (!Array.isArray(rawLog) || rawLog.length > MAX_WATCH_LOG) return null;
  const log: WatchLog = [];
  for (const e of rawLog as unknown[]) {
    if (!isObj(e) || typeof e.t !== 'number' || !Number.isFinite(e.t) || e.t > 0 || e.t < -6 * 3600_000 || typeof e.pos !== 'number' || !(e.pos >= 0) || e.pos > 6 * 3600_000 || typeof e.play !== 'boolean') return null;
    log.push({ t: Math.round(e.t), pos: Math.round(e.pos), play: e.play });
  }
  return { bundle: v.bundle, watchedMs: Math.round(v.watchedMs), finished: v.finished, pauses, marks, log };
}
