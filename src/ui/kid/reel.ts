/**
 * 录像:按时间还原孩子端的课页、声音、字幕与输入，也给家长录像栏提供当时的事件。
 * 实时的轮照通话放(<日期>.live/ 的 reel.json + wav:按下、松手、嘴每句开始放的时刻都记着);不是实时的轮(家长端试发、cotutor send)按开口与定稿时刻排出等待和应答。
 *
 * 两处共用,和 board/presentation.ts 一个做法:服务端 buildReel 算好下发;家长端页面把这份剥掉类型内联,拖进度条时现算 reelFrameAt / reelClock。
 * 所以**只准从 board/presentation.ts 取运行时的东西**(内联时 import 行删掉,页面里本来就有那些函数)、不碰 DOM、不用 enum;顶层名字都带 reel 前缀,免得和页面撞。
 * 时刻都是墙钟毫秒(Date.parse 出来的)。
 */
import { lineDurationMs } from '../../board/presentation.ts';
import type { BoardSection } from '../../board/presentation.ts';
import type { RunEvent } from '../../schema/index.ts';
import type { ConversationMessage } from '../../schema/conversation.ts';
import type { StageRead, ToStage } from '../stage/protocol.ts';
import type { VoiceView } from './voice-view.ts';

type ReelPast = NonNullable<Extract<ToStage, { type: 'lesson' }>['past']>;

/** 孩子当时看到的课页控件。一次变动通常只有几百字节，不必重存整本纸。 */
export interface ReelDesk {
  hand: 'left' | 'right';
  material?: string;
  give: boolean;
  toc: boolean;
  prev: string;
  next: string;
  day: string;
  entries?: { title: string; box: [number, number, number, number] }[];
  menu?: { day: string; n: number; image: string | null }[];
  one: boolean;
  rate: number;
  read: StageRead | null;
  choice?: { text: string; actions: string[] };
  /** 旧录像里下一块的叫法。气泡自己没记时用它。顶栏以前的按钮(shown、reading、readable、again)和读到哪(place)照收，不画 */
  next1?: string;
}

function reelDeskOk(d: ReelDesk): boolean {
  const day = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const title = (s: unknown) => typeof s === 'string' && s.length <= 512;
  const r = d?.read;
  return Boolean(d && (d.material === undefined || /^[0-9a-f]{16}$/.test(d.material)) && ['left', 'right'].includes(d.hand) && [d.give, d.toc, d.one].every(x => typeof x === 'boolean')
    && title(d.prev) && title(d.next) && (d.next1 === undefined || title(d.next1)) && (d.day === '' || day(d.day)) && [0.5, 0.75, 1, 1.25].includes(d.rate)
    && (r === null || (r && Number.isSafeInteger(r.k) && (r.s === undefined || Number.isSafeInteger(r.s)) && ['', 'playing', 'paused', 'loading'].includes(r.mode) && (r.zone === undefined || title(r.zone))))
    && (d.choice === undefined || (typeof d.choice?.text === 'string' && [...d.choice.text].length <= 12 && Array.isArray(d.choice.actions)
      && d.choice.actions.length >= 1 && d.choice.actions.length <= 3
      && d.choice.actions.every(title)))
    && (r?.dismiss === undefined || typeof r.dismiss === 'boolean')
    && (r?.reader === undefined || (typeof r.reader?.open === 'boolean'
      && (r.reader.quietWait === undefined || typeof r.reader.quietWait === 'boolean')
      && [r.reader.title, r.reader.preview].every(n => n === undefined || (Number.isSafeInteger(n) && n >= 0))
      && (r.reader.state === undefined || ['start','title','waiting','reading','paused','done'].includes(r.reader.state))
      && [r.reader.prev, r.reader.next].every(s => s === undefined || (typeof s === 'string' && /^([上下]一[组段题栏块])?$/.test(s)))))
    && (!d.entries || (Array.isArray(d.entries) && d.entries.every(e => e && title(e.title) && Array.isArray(e.box) && e.box.length === 4 && e.box.every(Number.isFinite))))
    && (!d.menu || (Array.isArray(d.menu) && d.menu.every(e => e && day(e.day) && Number.isSafeInteger(e.n) && (e.image === null || (typeof e.image === 'string' && /^\/api\/kid\/(image|homework\/photo)\?/.test(e.image)))))));
}

/** 课本里旧的随书讲解(read.guide)和它的选择按钮已经撤掉，录像上不画。认字的选择照放。 */
function reelDeskNow(d: ReelDesk): ReelDesk {
  const { choice, ...desk } = d;
  const guided = d.read && 'guide' in d.read;
  return { ...desk, ...(guided ? { read: { k: -1, mode: '' } } : {}),
    ...(choice?.actions.every(a => ['听读音', '看笔顺', '学过的课文'].includes(a)) ? { choice } : {}) };
}

function reelSignOk(v: VoiceView): boolean {
  return Boolean(v && typeof v.key === 'string' && /^[a-z-]{1,32}$/.test(v.key)
    && [v.say, v.sub, v.label].every(s => typeof s === 'string' && s.length <= 400)
    && ['', 'say', 'think'].includes(v.bubble) && ['sign', 'give'].includes(v.at) && ['', '开', '关'].includes(v.mic)
    && [v.rest, v.bars, v.dim, v.photo, v.shake].every(x => typeof x === 'boolean') && ['hold', 'toggle', 'hint'].includes(v.press));
}

/** 嘴念一句的时段;audio = 那次通话的声音(相对 conversations/<老师>/),seek = 这句在里面从哪开始(毫秒) */
export interface ReelSay {
  job: string;
  line: number;
  from: number;
  to: number;
  audio: string;
  seek?: number;
}

/** 按住说话收尾时孩子看到的:sent 发出去了 · unclear 没听清· cancel 作废了(触摸被系统收走、切走、关页;以前还有上滑取消) */
export type ReelHoldResult = 'sent' | 'unclear' | 'cancel';

/**
 * 实录按话题分批落盘，旧版是每轮一个 play.jsonl。at 是校过双方钟差的服务端时刻。
 * visible = 页面切到后台 / 回来(以前的记录里还有 stage、card、scroll:读到就丢)。
 * 改版(孩子看到什么记什么):view = 孩子屏幕的 CSS 尺寸、键盘高、页面版本;
 * hold = 按住说话的一步(down 按下 / audio 话筒开了 / up 松手,cancel = 不是孩子松的手、是系统抢走了触摸(pointercancel,iPadOS 底部手势),照旧当松手 / end 收尾,r 见 ReelHoldResult,lv = 按下起每 100 毫秒一位的音量 0–9;
 * 以前的记录里还有 slide 上滑进出取消区:「往上滑,松手就不算」2026-12-01 删了,读到就丢);
 * type = 打字(focus 点进输入框 / v 值变了 / send 发了 / blur 收起);ps = 发照片屏(open / tool:crop 裁剪 · pen 圈画 · rot 转 / send / cancel);
 * caption = 课页显示的老师字幕，收起时记空串。
 * lesson = 一节课(课本做底)此刻的样子(src/schema/lesson.ts;孩子端变了停一下记一份,录像照它画课本)
 */
export type PlayRecord = { at: number } & (
  | { k: 'visible'; on: boolean }
  | { k: 'view'; w: number; h: number; kb: number; v: string; stage?: string; theme?: string }
  | { k: 'hold'; e: 'down' | 'audio' | 'up' | 'end'; r?: ReelHoldResult; lv?: string; cancel?: true }
  | { k: 'type'; e: 'focus' | 'v' | 'send' | 'blur'; v?: string }
  | { k: 'ps'; e: 'open' | 'tool' | 'send' | 'cancel'; tool?: string; photo?: string }
  | { k: 'caption'; text: string; cut?: true }
  | { k: 'desk'; d: ReelDesk }
  | { k: 'sign'; v: VoiceView; ghost: boolean }
  | { k: 'paper'; job: string; when: 'sent' | 'reply'; image?: string }
  | { k: 'reader'; audio: string | null; pos: number; rate: number }
  | { k: 'lesson'; l: unknown; past?: ReelPast }
);

/** 一条实录的形状对不对(服务端收、读 play.jsonl 时用;坏的丢掉) */
export function playRecordOk(x: unknown): x is PlayRecord {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  const px = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
  const text = (v: unknown): boolean => v === undefined || (typeof v === 'string' && v.length <= 400);
  if (typeof r.at !== 'number' || !Number.isFinite(r.at)) return false;
  switch (r.k) {
    case 'visible': return typeof r.on === 'boolean';
    case 'view': return px(r.w, 100, 4000) && px(r.h, 100, 4000) && px(r.kb, 0, 2000) && typeof r.v === 'string' && r.v.length <= 16 && [r.stage, r.theme].every(x => x === undefined || (typeof x === 'string' && /^[a-z0-9]{1,20}$/.test(x)));
    case 'hold': return ['down', 'audio', 'up', 'end'].includes(r.e as string) && (r.r === undefined || ['sent', 'unclear', 'cancel'].includes(r.r as string)) && (r.lv === undefined || (typeof r.lv === 'string' && /^[0-9]{0,600}$/.test(r.lv))) && (r.cancel === undefined || r.cancel === true);
    case 'type': return ['focus', 'v', 'send', 'blur'].includes(r.e as string) && text(r.v);
    case 'caption': return typeof r.text === 'string' && r.text.length <= 8192 && (r.cut === undefined || r.cut === true);
    case 'desk': return reelDeskOk(r.d as ReelDesk);
    case 'sign': return typeof r.ghost === 'boolean' && reelSignOk(r.v as VoiceView);
    case 'paper': return typeof r.job === 'string' && /^\d{4}-\d+$/.test(r.job) && (r.when === 'sent' || r.when === 'reply') && (r.image === undefined || typeof r.image === 'string');
    case 'reader': return (r.audio === null || (typeof r.audio === 'string' && /^[a-f0-9]{24}$/.test(r.audio))) && px(r.pos, 0, 86_400_000) && [0.5, 0.75, 1, 1.25].includes(r.rate as number);
    case 'ps': return ['open', 'tool', 'send', 'cancel'].includes(r.e as string) && (r.tool === undefined || (typeof r.tool === 'string' && r.tool.length <= 12)) && (r.photo === undefined || (typeof r.photo === 'string' && r.photo.length <= 512));
    // 一节课的样子:形状照 src/schema/lesson.ts(这里只看个大概;舞台画不出来的不画)
    case 'lesson': { const l = r.l as Record<string, unknown> | null; return Boolean(l) && typeof l === 'object' && l!.v === 1 && Array.isArray(l!.pages)
      && (r.past === undefined || (r.past !== null && typeof r.past === 'object' && Object.values(r.past as ReelPast).every(p =>
        p && Array.isArray(p.ink) && p.ink.every(st => Array.isArray(st) && st.every(pt => Array.isArray(pt) && pt.length === 2 && pt.every(Number.isFinite))) &&
        Array.isArray(p.marks) && p.marks.every(m => m && typeof m.text === 'string' && typeof m.k === 'string' && Array.isArray(m.box) && m.box.length === 4 && m.box.every(Number.isFinite))))); }
    default: return false;
  }
}

/**
 * 一段不是讲稿的声音(都在实时那次通话的录音里):voice = 孩子按住说的那一段(text 是嘴认成的字);mouth = 嘴接住的那句(text 是它说的)。
 * audio 相对 conversations/<老师>/;seek = 这段在 audio 里从哪开始(整次通话是一条声音)
 */
export interface ReelClip {
  kind: 'voice' | 'mouth';
  job: string;
  from: number;
  to: number;
  audio: string;
  text?: string;
  seek?: number;
}

/** 老师的一轮应答从何时起、何时结束、末句是否等孩子回答。 */
export interface ReelTrack {
  job: string;
  at: number;
  doneAt: number;
  ask: boolean;
}

/** 一条消息的旁注:节前的(谁说的、做了什么)在 at 出,节尾的(给家长的、记住了、没成)在 postAt 出 */
export interface ReelNote {
  job: string;
  at: number;
  postAt: number;
}

/** 可压缩的空白:wait = 开口之后老师还没出声(前 REEL_WAIT_KEEP_MS 照放,压的是其余);think = 老师说完到下一次开口。ms = 整段真实时长(标签上写的) */
export interface ReelGap {
  kind: 'wait' | 'think';
  from: number;
  to: number;
  ms: number;
  /** think 被孩子中途的动作(在小课堂上画)切开的后一段:字幕写「又过了」,不是又想了一回 */
  cont?: true;
}

/**
 * 进度条上的点:said 孩子 / 家长开口、ask 老师停下等孩子、error 这轮没成、lecture 开始看小课堂、ink 在小课堂上画了一处、ring 在纸上圈了一处、
 * miss 按住说话没发出去(淡,偶尔一两次不算事)、misses 连着 REEL_MISS_STREAK 次以上没发出去(to 是这一串的末尾)
 */
export interface ReelMark {
  kind: 'said' | 'ask' | 'error' | 'lecture' | 'ink' | 'ring' | 'miss' | 'misses';
  to?: number;
  at: number;
  job: string;
  label: string;
}

/**
 * 看小课堂的一段(第 5 步):孩子开口那条消息带来的看的过程,换成墙钟。log 每条:那一刻停在课里的哪儿、之后在不在放;
 * marks:画下去的那一刻(at)、画在课里的哪一刻(atMs)与几笔(没记 t 的当在这段末尾)
 */
export interface ReelLecture {
  job: string;
  bundle: string;
  title: string;
  video: boolean;
  from: number;
  to: number;
  log: { at: number; pos: number; play: boolean }[];
  marks: { at: number; atMs: number; svgMs: number; strokes: [number, number][][]; image?: string }[];
}

/** 按住说话的一次:按下 → 话筒开 → 松手 → 收尾 */
export interface ReelHold {
  from: number;
  to: number;
  audioAt: number | null;
  upAt: number | null;
  result: ReelHoldResult | null;
  lv: string;
}

/** 打字的一段:点进输入框到发了 / 收起;vals = 每次值变了 */
export interface ReelType {
  from: number;
  to: number;
  vals: { at: number; v: string }[];
  sent: boolean;
}

/** 发照片屏开着的一段;photo = 发出去的那条的第一张照片(相对 workspace;取消了没有) */
export interface ReelPhotoScreen {
  from: number;
  to: number;
  tools: { at: number; tool: string }[];
  sent: boolean;
  photo: string | null;
}

export interface Reel {
  /** 在末尾等候家长查看时，先前时刻的离线批次也可能刚补到。 */
  recordCount?: number;
  startAt: number;
  endAt: number;
  tracks: ReelTrack[];
  says: ReelSay[];
  clips: ReelClip[];
  notes: ReelNote[];
  /** 开口 → 老师第一声(字幕行「等老师 N 秒」) */
  waits: { job: string; from: number; to: number }[];
  gaps: ReelGap[];
  marks: ReelMark[];
  /** 一节课(铺着页的 activity):孩子端记的每一份样子 */
  lessons?: { at: number; l: unknown; past?: ReelPast }[];
  /** 孩子课页上实际显示的字幕，空串表示收起。 */
  captions?: { at: number; text: string; cut?: true }[];
  desks?: Extract<PlayRecord, { k: 'desk' }>[];
  signs?: Extract<PlayRecord, { k: 'sign' }>[];
  papers?: { job: string; when: 'sent' | 'reply'; at: number }[];
  readers?: Extract<PlayRecord, { k: 'reader' }>[];
  /** 实录:页面切到后台的段 */
  aways: { from: number; to: number }[];
  /** 看小课堂的几段(没有 = 这个话题不是从小课堂开始的,或那时还不记) */
  lectures: ReelLecture[];
  /** 改版补记的:孩子屏幕尺寸、按住说话、打字、发照片屏;连着没发出去的几串 */
  views: { at: number; w: number; h: number; kb: number; v: string; stage?: string; theme?: string }[];
  holds: ReelHold[];
  types: ReelType[];
  photoScreens: ReelPhotoScreen[];
  misses: { from: number; to: number; n: number }[];
}

/** 开口后老师多久没出声以内照真实时间放(这就是孩子感受到的慢) */
export const REEL_WAIT_KEEP_MS = 10000;
/** 老师说完到下一次开口,超过这么久就压 */
export const REEL_THINK_MIN_MS = 5000;
/** 压过的一段空白放多久 */
export const REEL_GAP_PLAY_MS = 1500;
/** 最后一件事之后再留一会儿 */
export const REEL_TAIL_MS = 1500;
/** 按住说话连着几次没发出去(中间一句也没发成)才标出来(待定,真看几个话题再调) */
export const REEL_MISS_STREAK = 3;
/** 「没听清」标多久 */
export const REEL_UNCLEAR_MS = 2500;

/**
 * 实时老师的一次通话(src/runtime/live/call.ts 落的 <日期>.live/<时分秒>.reel.json + .wav):实时的轮照它放,不推算。audio = 两边混好的那一条(相对 conversations/<老师>/);
 * startAt = 通话开始的墙钟毫秒;msgs 的时刻、playing(嘴的声音在孩子端放的时段)都是离开始的毫秒(同 src/runtime/journal/recorder.ts 的 CallReel)
 */
export interface ReelCall {
  audio: string;
  startAt: number;
  msgs: readonly (readonly [number, 'o' | 'i', Record<string, unknown>])[];
  playing: readonly (readonly [number, number])[];
}

export interface ReelInput {
  /** 这个话题的消息,索引顺序 */
  messages: readonly ConversationMessage[];
  /** job → 那轮的事件(没有 events.jsonl 的轮不在) */
  events: Readonly<Record<string, readonly RunEvent[]>>;
  now: number;
  /** 话题里的实录，合并批次与旧文件 */
  plays?: readonly PlayRecord[];
  /** 实时的轮所在的通话;没有通话录像的实时轮当不是实时的(写完那一刻铺上) */
  calls?: readonly ReelCall[];
  rings?: readonly { at: number; label: string }[];
}

/** 本地时间的「2026-09-28T20:29」或 ISO:都给墙钟毫秒;坏的 → NaN */
function reelParse(at: string | undefined): number {
  return at ? Date.parse(at) : NaN;
}

/** 孩子(或家长)这句在进度条上写成什么:给老师看、首页按钮字、原话 */
export function reelSaid(m: Pick<ConversationMessage, 'text' | 'via' | 'action'>): string {
  if (m.action === 'submit') return '给老师看';
  if (m.action === 'recall') return '学过的课文';
  if (m.action === 'answers') return '直接给答案';
  if (m.via) return m.via.label;
  return m.text;
}

/** 按住说话的几次:照 hold 实录分段(按下起、收尾止) */
export function reelHolds(plays: readonly PlayRecord[]): ReelHold[] {
  const holds: ReelHold[] = [];
  let hd: ReelHold | null = null;
  for (const r of plays) {
    if (r.k !== 'hold') continue;
    if (r.e === 'down') { if (hd) holds.push({ ...hd, to: Math.max(hd.to, r.at - 1) }); hd = { from: r.at, to: r.at, audioAt: null, upAt: null, result: null, lv: '' }; continue; }
    if (!hd) continue;
    hd.to = r.at;
    if (r.e === 'audio') hd.audioAt ??= r.at;
    else if (r.e === 'up') hd.upAt ??= r.at;
    else { hd.result = r.r ?? null; hd.lv = r.lv ?? ''; holds.push(hd); hd = null; }
  }
  if (hd) holds.push({ ...hd, to: hd.to + 500 });
  return holds.sort((a, b) => a.from - b.from);
}

/** 前奏一段接一段:后一段开始前多久以内结束的前一段算连着(按住说话没认出来、马上又按一次) */
export const REEL_LEAD_GAP_MS = 1500;
/**
 * 每章的章尾:上一章 / 下一章落在这里,不落章头。章尾 = 下一章的前奏开始之前;最后一章是 endAt。
 * starts = 每章开头(墙钟,升序);leads = 孩子为开口做的动作的时段(按住说话、打字、发照片屏);前奏 = 跨过下一章开头、或在它前面
 * REEL_LEAD_GAP_MS 以内结束的那一段,再一段段往前连。章尾不早于这一章的开头
 */
export function reelChapterEnds(starts: readonly number[], leads: readonly { from: number; to: number }[], endAt: number): number[] {
  return starts.map((s, i) => {
    if (i === starts.length - 1) return Math.max(s, endAt);
    let t = starts[i + 1];
    for (;;) {
      const x = leads.reduce((m, l) => (l.from < t && l.to >= t - REEL_LEAD_GAP_MS ? Math.min(m, l.from) : m), t);
      if (x >= t) break;
      t = x;
    }
    return Math.max(s, t - 1);
  });
}

/** 连着没发出去的几串:按时间走,发出去的一次或中间孩子发成了一句(sentAt:开口、打字发出去的时刻)就断开;够 REEL_MISS_STREAK 次才算 */
export function reelMissRuns(holds: readonly ReelHold[], sentAt: readonly number[]): { from: number; to: number; n: number }[] {
  const out: { from: number; to: number; n: number }[] = [];
  let run: ReelHold[] = [];
  const flush = (): void => { if (run.length >= REEL_MISS_STREAK) out.push({ from: run[0].from, to: run[run.length - 1].to, n: run.length }); run = []; };
  for (const x of holds) {
    if (x.result === 'sent') { flush(); continue; }
    if (run.length && sentAt.some((at) => at > run[run.length - 1].to && at < x.from)) flush();
    run.push(x);
  }
  flush();
  return out;
}

/**
 * 一个话题的录像;话题里一轮都没有 → null。实时的轮照通话放(callTrack);不是实时的轮(家长端试发、cotutor send、没有通话录像的)
 * 按写完的时刻排应答(staticTrack)。孩子第一次开口之前的轮(系统起的)也一样,从它自己的时刻起。
 */
export function buildReel(input: ReelInput): Reel | null {
  const turns = input.messages.filter((m) => !m.enter && !m.bookkeep && !m.tidy);
  if (!turns.length) return null;
  const firstKid = turns.findIndex((m) => m.from === 'kid');
  const pre = firstKid < 0 ? [] : turns.slice(0, firstKid);
  const live = firstKid < 0 ? turns : turns.slice(firstKid);
  const tracks: ReelTrack[] = [];
  const says: ReelSay[] = [];
  const notes: ReelNote[] = [];
  const waits: Reel['waits'] = [];
  const rings = (input.rings ?? []).filter((r) => Number.isFinite(r.at));
  const marks: ReelMark[] = rings.map((r) => ({ ...r, kind: 'ring', job: '' }));
  const clips: ReelClip[] = [];
  const sectionOf = (m: ConversationMessage): BoardSection | null => (m.result === 'ok' && m.section && m.section.lines.length ? m.section : null);
  const startOf = (m: ConversationMessage): number => {
    const t = reelParse(m.timing?.startedAt);
    return Number.isNaN(t) ? reelParse(m.at) : t;
  };

  // ---- 实时的轮:在哪次通话里(脑开写 turn 的那条带 job);孩子那一下按住的从按下起、打字拍照从发出起 ----
  const callOf = new Map<string, { call: ReelCall; turnAt: number }>();
  for (const call of input.calls ?? []) for (const [t, d, x] of call.msgs) if (d === 'o' && x.t === 'turn' && typeof x.job === 'string') callOf.set(x.job, { call, turnAt: t });
  const callTurn = (m: ConversationMessage): { call: ReelCall; turnAt: number; from: number; sent: number; voice: boolean } | null => {
    const c = m.live ? callOf.get(m.job) : undefined;
    if (!c) return null;
    let hold = -1, sent = -1, voice = false;
    for (const [t, d, x] of c.call.msgs) {
      if (t > c.turnAt) break;
      if (d !== 'i') continue;
      if (x.t === 'hold') hold = t;
      else if (x.t === 'release' || x.t === 'send') { sent = t; voice = x.t === 'release'; }
    }
    return sent < 0 ? null : { ...c, from: voice && hold >= 0 && hold <= sent ? hold : sent, sent, voice };
  };
  /** 实时的一轮照通话放:接住是一段嘴的声音(mouth),每句从孩子端开始放它的那一刻(read)到下一句或这段放完,孩子按住到松手是原声 */
  const callTrack = (m: ConversationMessage, ct: NonNullable<ReturnType<typeof callTurn>>, t0: number, next: number): void => {
    const { call } = ct;
    const W = (t: number): number => call.startAt + t;
    const stop = next - call.startAt;
    marks.push({ kind: 'said', at: W(ct.from), job: m.job, label: reelSaid(m) });
    if (ct.voice && ct.sent > ct.from) clips.push({ kind: 'voice', job: m.job, from: W(ct.from), to: W(ct.sent), audio: call.audio, seek: ct.from, text: m.text });
    const reads = call.msgs.filter(([t, d, x]) => d === 'o' && x.t === 'read' && x.job === m.job && typeof x.line === 'number' && t < stop).map(([t, , x]) => ({ t, line: x.line as number }));
    // 接住:松手 / 发出后第一段嘴的声音,到第一句开始放为止(两段连着时 playing 并成了一段);
    // 脑想得久时嘴垫的那句(call.ts 的 fill)是第一句之前的又一段,同样是嘴的声音,字是它开始放之后的那条 tutor
    const firstRead = Math.min(reads[0]?.t ?? Infinity, stop);
    const before = call.playing.filter(([a]) => a >= ct.sent && a < firstRead);
    const said = [...call.msgs].reverse().find(([t, d, x]) => d === 'o' && x.t === 'tutor' && x.of === 'catch' && typeof x.done === 'string' && t >= ct.sent && t <= ct.turnAt)?.[2].done;
    before.forEach(([a, b], i) => {
      const text = i === 0 ? said : call.msgs.find(([t, d, x]) => d === 'o' && x.t === 'tutor' && x.of === 'catch' && typeof x.done === 'string' && t >= a && t < firstRead)?.[2].done;
      clips.push({ kind: 'mouth', job: m.job, from: W(a), to: W(Math.min(b, firstRead)), audio: call.audio, seek: a, ...(typeof text === 'string' && text ? { text } : {}) });
    });
    if (before[0] && before[0][0] > ct.sent) waits.push({ job: m.job, from: W(ct.sent), to: W(before[0][0]) });
    const s = sectionOf(m);
    if (!s) { notes.push({ job: m.job, at: t0, postAt: Math.min(next, Math.max(t0, W(ct.turnAt))) }); return; }
    reads.forEach((r, i) => {
      const span = call.playing.find(([a, b]) => a <= r.t && r.t < b);
      const after = reads[i + 1];
      const end = after && span && after.t < span[1] ? after.t : span ? span[1] : r.t + lineDurationMs(s.lines[r.line]?.text ?? '');
      says.push({ job: m.job, line: r.line, from: W(r.t), to: W(Math.min(end, stop)), audio: call.audio, seek: r.t });
    });
    const appear = Math.min(W(ct.turnAt), next);
    const track: ReelTrack = { job: m.job, at: appear, doneAt: appear, ask: false };
    const mine = says.filter((x) => x.job === m.job);
    track.doneAt = mine.length ? Math.max(...mine.map((x) => x.to)) : appear;
    track.ask = mine.length === s.lines.length && Boolean(s.lines[s.lines.length - 1]?.ask);
    tracks.push(track);
    notes.push({ job: m.job, at: t0, postAt: track.doneAt });
    if (track.ask) marks.push({ kind: 'ask', at: track.doneAt, job: m.job, label: s.lines[s.lines.length - 1].text });
  };

  /**
   * 不是实时的轮:开口 → 写完(ready all / 索引写入 / 退出)那一刻结束等待。没成的「没成」的点在老师退出那一刻,
   * 节尾旁注那时出来,之前算等老师。said = 要不要「开口」的点(孩子第一次开口之前的系统轮不要;家长页上系统的标「系统」)
   */
  const staticTrack = (m: ConversationMessage, t0: number, next: number, said: boolean): void => {
    const ev = input.events[m.job] ?? [];
    const exitAt = (() => { const e = ev.find((x) => x.lane === 'main' && x.kind === 'exit'); return e ? t0 + e.t : m.timing?.doneMs !== undefined ? t0 + m.timing.doneMs : t0; })();
    if (said) marks.push({ kind: 'said', at: t0, job: m.job, label: reelSaid(m) });
    if (m.result === 'error') {
      marks.push({ kind: 'error', at: exitAt, job: m.job, label: m.error ?? '没成' });
      notes.push({ job: m.job, at: t0, postAt: exitAt });
      if (exitAt > t0) waits.push({ job: m.job, from: t0, to: exitAt });
      return;
    }
    const s = sectionOf(m);
    if (!s) {
      const end = m.result === 'running' ? input.now : exitAt;
      notes.push({ job: m.job, at: t0, postAt: end });
      if (end > t0) waits.push({ job: m.job, from: t0, to: end });
      return;
    }
    const allRel = ev.find((e) => e.lane === 'ready' && e.kind === 'all')?.t ?? ev.find((e) => e.lane === 'index')?.t ?? m.timing?.doneMs ?? 0;
    const at = Math.min(t0 + allRel, next);
    const ask = Boolean(s.lines[s.lines.length - 1]?.ask);
    tracks.push({ job: m.job, at, doneAt: at, ask });
    if (at > t0) waits.push({ job: m.job, from: t0, to: at });
    notes.push({ job: m.job, at: t0, postAt: at });
    if (ask) marks.push({ kind: 'ask', at, job: m.job, label: s.lines[s.lines.length - 1].text });
  };

  // ---- 孩子开口之后的轮 ----
  // t0 = 消息发出去(老师进程起来)的那一刻;实时的轮孩子按住说话从按下起
  const liveCalls = live.map(callTurn);
  const liveStarts = live.map(startOf);
  const speakAt = live.map((_m, k) => { const ct = liveCalls[k]; return ct ? ct.call.startAt + ct.from : liveStarts[k]; });
  for (const [k, m] of live.entries()) {
    const t0 = liveStarts[k];
    const next = k + 1 < live.length ? speakAt[k + 1] : Infinity;
    const ct = liveCalls[k];
    if (ct && m.result !== 'error') callTrack(m, ct, t0, next);
    else staticTrack(m, t0, next, true);
  }

  // ---- 看小课堂(第 5 步):带 lecture.log 的那条,往前铺它的看的过程(t 相对这条发出去的那一刻) ----
  const lectures: ReelLecture[] = [];
  for (const [k, m] of live.entries()) {
    const l = m.lecture;
    if (!l?.log?.length) continue;
    const t0 = liveStarts[k];
    const log = [...l.log].sort((a, b) => a.t - b.t).map((e) => ({ at: t0 + Math.min(0, e.t), pos: e.pos, play: e.play }));
    const from = log[0].at;
    const to = log[log.length - 1].at;
    const lm = (l.marks ?? []).map((x) => ({ at: x.t !== undefined ? t0 + Math.min(0, x.t) : to, atMs: x.atMs, svgMs: x.svgMs, strokes: x.strokes, ...(x.image ? { image: x.image } : {}) }));
    lectures.push({ job: m.job, bundle: l.bundle, title: l.title, video: Boolean(l.video), from, to, log, marks: lm });
    marks.push({ kind: 'lecture', at: from, job: m.job, label: `${l.again ? '又看小课堂' : '看小课堂'} · ${l.title}` });
    for (const x of lm) marks.push({ kind: 'ink', at: x.at, job: m.job, label: `画了一处(课里 ${reelLecClock(x.atMs)})` });
  }

  // ---- 孩子开口之前的轮(系统起的):各从自己的时刻起 ----
  for (const [k, m] of pre.entries()) staticTrack(m, startOf(m), k + 1 < pre.length ? startOf(pre[k + 1]) : (speakAt[0] ?? Infinity), false);
  tracks.sort((a, b) => a.at - b.at);
  says.sort((a, b) => a.from - b.from);

  const plays = [...(input.plays ?? [])].sort((a, b) => a.at - b.at);
  const aways: Reel['aways'] = [];
  plays.forEach((r, i) => {
    if (r.k !== 'visible' || r.on) return;
    const back = plays.slice(i + 1).find((x) => x.k === 'visible' && x.on);
    aways.push({ from: r.at, to: back ? back.at : Math.max(r.at, plays[plays.length - 1].at) });
  });

  // ---- 改版补记的:按住说话、打字、发照片屏、屏幕尺寸 ----
  const holds = reelHolds(plays);
  const types: ReelType[] = [];
  let ty: ReelType | null = null;
  for (const r of plays) {
    if (r.k !== 'type') continue;
    if (r.e === 'focus') { if (ty) types.push(ty); ty = { from: r.at, to: r.at, vals: [], sent: false }; continue; }
    if (!ty) continue;
    ty.to = r.at;
    if (r.e === 'v') ty.vals.push({ at: r.at, v: r.v ?? '' });
    else { ty.sent = r.e === 'send'; types.push(ty); ty = null; }
  }
  if (ty) types.push({ ...ty, to: ty.to + 1000 });
  const photoScreens: ReelPhotoScreen[] = [];
  let ps: ReelPhotoScreen | null = null;
  for (const r of plays) {
    if (r.k !== 'ps') continue;
    if (r.e === 'open') { if (ps) photoScreens.push(ps); ps = { from: r.at, to: r.at, tools: [], sent: false, photo: null }; continue; }
    if (!ps) continue;
    ps.to = r.at;
    if (r.e === 'tool') ps.tools.push({ at: r.at, tool: r.tool ?? '' });
    else {
      ps.sent = r.e === 'send';
      // 发出去的那条:这一刻之后最近的、带照片的那次开口
      if (ps.sent) {
        const photo = r.photo;
        if (photo) ps.photo = live.some(m => m.photos?.includes(photo)) ? photo : null;
        else { const k = live.findIndex((m, i) => liveStarts[i] >= r.at - 2000 && m.photos?.length); if (k >= 0) ps.photo = live[k].photos![0]; }
      }
      photoScreens.push(ps); ps = null;
    }
  }
  if (ps) photoScreens.push({ ...ps, to: ps.to + 1000 });
  const views: Reel['views'] = [];
  for (const r of plays) if (r.k === 'view') views.push({ at: r.at, w: r.w, h: r.h, kb: r.kb, v: r.v, ...(r.stage ? { stage: r.stage } : {}), ...(r.theme ? { theme: r.theme } : {}) });
  // 没发出去的按住:每次一个淡点;连着 REEL_MISS_STREAK 次以上(中间孩子一句也没发成:开口或打字发出去)标成一串
  const MISS_LABEL: Record<ReelHoldResult, string> = { sent: '', unclear: '没听清', cancel: '作废了' };
  for (const x of holds) if (x.result !== 'sent') marks.push({ kind: 'miss', at: x.from, job: '', label: '按住说话没发出去' + (x.result ? ' · ' + MISS_LABEL[x.result] : '') });
  const misses = reelMissRuns(holds, [...speakAt, ...types.filter((t) => t.sent).map((t) => t.to)]);
  for (const x of misses) marks.push({ kind: 'misses', at: x.from, to: x.to, job: '', label: `按住说话连着 ${x.n} 次没发出去` });

  clips.sort((a, b) => a.from - b.from);
  marks.sort((a, b) => a.at - b.at);
  notes.sort((a, b) => a.at - b.at);

  // ---- 起止与空白 ----
  // 孩子开口前和老师说完后都可能转屏或翻页，这些画面也在时间线上。
  const desks = plays.filter(r => r.k === 'desk').map(r => ({ ...r, d: reelDeskNow(r.d) }));
  const signs = plays.filter(r => r.k === 'sign');
  const readers = plays.filter(r => r.k === 'reader');
  const frames = plays.filter((r) => ['view', 'lesson', 'caption', 'desk', 'sign', 'reader', 'paper', 'visible'].includes(r.k));
  const points = [...rings.map((r) => r.at), ...tracks.map((t) => t.at), ...speakAt, ...clips.map((c) => c.from), ...lectures.map((x) => x.from), ...holds.map((x) => x.from), ...types.map((x) => x.from), ...photoScreens.map((x) => x.from)].filter((x) => Number.isFinite(x));
  const startAt = Math.min(frames[0]?.at ?? Infinity, ...points);
  const running = live.some((m) => m.result === 'running');
  const lastAt = Math.max(frames.at(-1)?.at ?? -Infinity, ...rings.map((r) => r.at), ...tracks.map((t) => t.doneAt), ...liveStarts, ...lectures.map((x) => x.to), ...clips.map((c) => c.to), ...notes.map((n) => n.postAt), ...says.map((x) => x.to), ...holds.map((x) => x.to), ...types.map((x) => x.to), ...photoScreens.map((x) => x.to));
  const endAt = running ? Math.max(input.now, lastAt) : lastAt + REEL_TAIL_MS;
  const gaps: ReelGap[] = [];
  for (const w of waits) if (w.to - w.from > REEL_WAIT_KEEP_MS) gaps.push({ kind: 'wait', from: w.from + REEL_WAIT_KEEP_MS, to: w.to, ms: w.to - w.from });
  // 忙的时段(有人在说、老师在写、孩子在录):两段之间超过 REEL_THINK_MIN_MS 的空当压成 think。
  // 空当里孩子在小课堂上画了一处:前后各留 1 秒照真实时间放(压缩时不会一闪而过),空当被切开,后一段标 cont
  const busy: [number, number][] = [
    ...readers.flatMap((r, i): [number, number][] => r.audio ? [[r.at, readers[i + 1]?.at ?? lastAt]] : []),
    ...frames.map((f): [number, number] => [f.at, f.at]),
    ...waits.map((w): [number, number] => [w.from, w.to]),
    ...tracks.map((t): [number, number] => [t.at, t.doneAt]),
    ...says.map((x): [number, number] => [x.from, x.to]),
    ...clips.map((c): [number, number] => [c.from, c.to]),
    // 孩子按着说话、在打字、在发照片屏:照真实时间放
    ...holds.map((x): [number, number] => [x.from, x.to + (x.result === 'unclear' ? REEL_UNCLEAR_MS : 0)]),
    ...types.map((x): [number, number] => [x.from, x.to]),
    ...photoScreens.map((x): [number, number] => [x.from, x.to]),
    // 小课堂在放的时段;停着的不算(孩子停下来想、画,太久照样压)
    ...lectures.flatMap((x) => x.log.flatMap((e, i): [number, number][] => (e.play ? [[e.at, i + 1 < x.log.length ? x.log[i + 1].at : x.to]] : []))),
  ];
  const acts: [number, number][] = [
    ...lectures.flatMap((x) => x.marks.map((c): [number, number] => [c.at - 1000, c.at + 1000])),
  ];
  busy.sort((a, b) => a[0] - b[0]);
  acts.sort((a, b) => a[0] - b[0]);
  const think = (from: number, to: number): void => {
    let cur = from;
    for (const [a, b] of acts) {
      if (b <= cur || a >= to) continue;
      if (a - cur > REEL_THINK_MIN_MS) gaps.push({ kind: 'think', from: cur, to: a, ms: a - cur, ...(cur > from ? { cont: true as const } : {}) });
      cur = Math.max(cur, b);
    }
    if (to - cur > REEL_THINK_MIN_MS) gaps.push({ kind: 'think', from: cur, to, ms: to - cur, ...(cur > from ? { cont: true as const } : {}) });
  };
  let reach = startAt;
  for (const [from, to] of busy) {
    if (from - reach > REEL_THINK_MIN_MS) think(reach, from);
    reach = Math.max(reach, to);
  }
  gaps.sort((a, b) => a.from - b.from);
  const lessons = plays.flatMap((r) => (r.k === 'lesson' ? [{ at: r.at, l: r.l, ...(r.past ? { past: r.past } : {}) }] : [])).sort((a, b) => a.at - b.at);
  const papers = plays.flatMap(r => r.k === 'paper' ? [{ at: r.at, job: r.job, when: r.when }] : []);
  const captions = plays.flatMap((r) => r.k === 'caption' ? [{ at: r.at, text: r.text, ...(r.cut ? { cut: r.cut } : {}) }] : []);
  return { recordCount: plays.length, startAt, endAt, tracks, says, clips, notes, waits, gaps, marks, aways, lectures, views, holds, types, photoScreens, misses, ...(lessons.length ? { lessons } : {}), ...(captions.length ? { captions } : {}), ...(papers.length ? { papers } : {}), ...(desks.length ? { desks } : {}), ...(signs.length ? { signs } : {}), ...(readers.length ? { readers } : {}) };
}

/** 课里的「分:秒」(同 lecture.ts 的 clockLabel;这份文件只准从 board/presentation.ts 取运行时的东西) */
function reelLecClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 播放时钟:压过的空白各放 REEL_GAP_PLAY_MS,其余 1:1。real = 按真实时间(不压)。p = 从 0 起的播放毫秒 */
export interface ReelClock {
  total: number;
  toWall: (p: number) => number;
  toPlay: (w: number) => number;
}

export function reelClock(reel: Pick<Reel, 'startAt' | 'endAt' | 'gaps'>, real: boolean): ReelClock {
  /** 一段:墙钟 [w0, w1) 对播放 [p0, p1) */
  const segs: { w0: number; w1: number; p0: number; p1: number }[] = [];
  let w = reel.startAt;
  let p = 0;
  const push = (to: number, len: number): void => { if (to <= w) return; segs.push({ w0: w, w1: to, p0: p, p1: p + len }); p += len; w = to; };
  if (!real) for (const g of reel.gaps) { if (g.from < w) continue; push(g.from, g.from - w); push(Math.min(g.to, reel.endAt), REEL_GAP_PLAY_MS); }
  push(reel.endAt, reel.endAt - w);
  const lerp = (x: number, a0: number, a1: number, b0: number, b1: number): number => (a1 === a0 ? b0 : b0 + ((x - a0) * (b1 - b0)) / (a1 - a0));
  return {
    total: p,
    toWall: (x) => {
      if (!segs.length) return reel.startAt;
      const s = segs.find((g) => x < g.p1) ?? segs[segs.length - 1];
      return Math.min(s.w1, lerp(Math.max(x, s.p0), s.p0, s.p1, s.w0, s.w1));
    },
    toPlay: (x) => {
      if (!segs.length) return 0;
      const s = segs.find((g) => x < g.w1) ?? segs[segs.length - 1];
      return Math.min(s.p1, lerp(Math.max(x, s.w0), s.w0, s.w1, s.p0, s.p1));
    },
  };
}

/** 某一刻的样子 */
export interface ReelFrame {
  /** 正在念的一句:offset = 从这句开头过了多久 */
  saying: { job: string; line: number; offset: number; audio: string | null; seek?: number } | null;
  /** 正在放的一段:孩子按住说的、嘴接住的那句(都在通话的录音里) */
  clip: { kind: ReelClip['kind']; job: string; offset: number; audio: string; text?: string; seek?: number } | null;
  /** 此刻的课页字幕。没有实录时按通话里的念句时段还原。 */
  caption: string | null;
  cut: boolean;
  desk: ReelDesk | null;
  sign: NonNullable<Reel['signs']>[number] | null;
  reader: NonNullable<Reel['readers']>[number] | null;
  /** 开口了、老师还没出声:等了多久 */
  wait: { job: string; ms: number } | null;
  gap: ReelGap | null;
  /** 老师停下等孩子(末句问句念完了) */
  asking: boolean;
  /** 一节课(铺着页的 activity)这一刻的样子;不是这种话题 = null */
  lesson: unknown;
  past: ReelPast | null;
  /** 孩子切到别处了(页面在后台) */
  away: boolean;
  /** 在看小课堂:看的是哪一课、停在课里的哪一刻、在不在放、到这一刻画过的几处 */
  lecture: { job: string; bundle: string; title: string; video: boolean; pos: number; playing: boolean; marks: ReelLecture['marks'] } | null;
  /**
   * 孩子按着说话:wait = 话筒还没开(「等一下…」)、live = 在听、tail = 松手了在收尾(「正在听清…」);text = 到这一刻认出的字;
   * lv = 到这一刻为止最近 25 个 100 毫秒的音量(0–9;没记 = null,页面用假波形);diag = 老话题推的
   */
  hold: { phase: 'wait' | 'live' | 'tail'; lv: string | null } | null;
  /** 刚才那一下没听清的 2.5 秒 */
  unclear: boolean;
  /** 在打字:输入框里这一刻的字 */
  typing: { v: string } | null;
  /** 发照片屏开着:最近用的工具、发出去的那张照片 */
  photoScreen: { tool: string; photo: string | null } | null;
  /** 孩子屏幕这一刻的尺寸与键盘高(还没记 = null) */
  view: { w: number; h: number; kb: number } | null;
  /** 在一串连着没发出去的按住里:一共几次、这是第几次(还在两次之间也算) */
  miss: { n: number; k: number } | null;
}

/** 取时刻之前最后一条，同一毫秒的记录照孩子端顺序。拖回去也从这份记录重画。 */
function reelLast<T extends { at: number }>(rows: readonly T[] | undefined, t: number): T | null {
  if (!rows?.length) return null;
  let lo = 0, hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid].at <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo ? rows[lo - 1] : null;
}

export function reelFrameAt(reel: Reel, t: number): ReelFrame {
  let saying: ReelFrame['saying'] = null;
  const cap = reelLast(reel.captions, t);
  const caption = cap?.text ?? null;
  for (const x of reel.says) {
    if (x.from > t) break;
    saying = t < x.to ? { job: x.job, line: x.line, offset: t - x.from, audio: x.audio, ...(x.seek !== undefined ? { seek: x.seek } : {}) } : null;
  }
  let clip: ReelFrame['clip'] = null;
  for (const c of reel.clips) if (c.from <= t && t < c.to) clip = { kind: c.kind, job: c.job, offset: t - c.from, audio: c.audio, ...(c.text !== undefined ? { text: c.text } : {}), ...(c.seek !== undefined ? { seek: c.seek } : {}) };
  const w = reel.waits.find((x) => x.from <= t && t < x.to);
  const gap = reel.gaps.find((g) => g.from <= t && t < g.to) ?? null;
  let tr: ReelTrack | undefined;
  for (const x of reel.tracks) { if (x.at > t) break; tr = x; }
  const asking = !saying && !w && Boolean(tr && tr.ask && tr.doneAt <= t);
  const away = reel.aways.some((a) => a.from <= t && t < a.to);
  const hd = (reel.holds ?? []).find((x) => x.from <= t && t < x.to) ?? null;
  let hold: ReelFrame['hold'] = null;
  if (hd) {
    const i = Math.floor((t - hd.from) / 100);
    const lv = hd.lv ? hd.lv.slice(Math.max(0, i - 24), i + 1).padStart(25, '0') : null;
    hold = { phase: hd.upAt !== null && t >= hd.upAt ? 'tail' : hd.audioAt === null || t < hd.audioAt ? 'wait' : 'live', lv };
  }
  const unclear = !hd && (reel.holds ?? []).some((x) => x.result === 'unclear' && x.to <= t && t < x.to + REEL_UNCLEAR_MS);
  const tp = (reel.types ?? []).find((x) => x.from <= t && t < x.to);
  let typing: ReelFrame['typing'] = null;
  if (tp) { let v = ''; for (const x of tp.vals) if (x.at <= t) v = x.v; typing = { v }; }
  const pss = (reel.photoScreens ?? []).find((x) => x.from <= t && t < x.to);
  let photoScreen: ReelFrame['photoScreen'] = null;
  if (pss) { let tool = ''; for (const x of pss.tools) if (x.at <= t) tool = x.tool; photoScreen = { tool, photo: pss.photo }; }
  let view: ReelFrame['view'] = null;
  for (const x of reel.views ?? []) { if (x.at > t && view) break; view = { w: x.w, h: x.h, kb: x.at <= t ? x.kb : 0 }; }
  const ms = (reel.misses ?? []).find((x) => x.from <= t && t < x.to);
  const miss = ms ? { n: ms.n, k: (reel.holds ?? []).filter((x) => x.result !== 'sent' && x.from >= ms.from && x.from <= t).length } : null;
  const sheet = reelLast(reel.lessons, t) ?? (!reel.desks?.length ? reel.lessons?.[0] : undefined);
  let lesson: unknown = sheet?.l ?? null;
  const lecture = reelLectureAt(reel.lectures ?? [], t);
  // 在看小课堂:页上是那堂课(第一遍看的时候第一条还没发,孩子端还没记一节课的样子,照这堂课铺一页)
  if (lecture && lesson) lesson = lectureLesson(lesson, lecture);
  return { saying, clip, caption, past: sheet?.past ?? null, cut: Boolean(cap?.cut), desk: reelLast(reel.desks, t)?.d ?? null, sign: reelLast(reel.signs, t), reader: reelLast(reel.readers, t), wait: w ? { job: w.job, ms: t - w.from } : null, gap, asking, lesson, away, lecture, hold, unclear, typing, photoScreen, view, miss };
}

/** 看小课堂时翻到实录中的小课堂页。讲解后接照片册时，观看记录可能早于第一份照片册快照。 */
function lectureLesson(lesson: unknown, x: NonNullable<ReelFrame['lecture']>): unknown {
  const l = lesson as { pages?: { id: string; kind: string; bundle?: string }[] };
  if (!Array.isArray(l.pages)) return null;
  const recorded = l.pages.find((p) => p.kind === 'lecture' && p.bundle === x.bundle);
  if (recorded) return { ...l, at: recorded.id };
  const page = { id: '小课堂', kind: 'lecture', title: x.title || x.bundle, bundle: x.bundle, video: x.video, ms: 0, pick: false, teacher: { marks: [], strips: [] }, kid: { ink: [], stripInk: {}, revealed: [], picked: [], turns: {} }, open: [] };
  return { ...l, pages: [...l.pages.filter((p) => p.id !== page.id), page], at: page.id };
}

/** 这一刻在不在看小课堂:最近一条看的记录;在放的按真实时间往前推(推不过下一条) */
function reelLectureAt(lectures: readonly ReelLecture[], t: number): ReelFrame['lecture'] {
  const l = lectures.find((x) => x.from <= t && t <= x.to);
  if (!l) return null;
  let i = 0;
  for (let k = 0; k < l.log.length; k++) if (l.log[k].at <= t) i = k;
  const e = l.log[i];
  const next = l.log[i + 1];
  const pos = e.play ? e.pos + Math.max(0, Math.min(t, next ? next.at : t) - e.at) : e.pos;
  return { job: l.job, bundle: l.bundle, title: l.title, video: l.video, pos, playing: e.play && t < l.to, marks: l.marks.filter((x) => x.at <= t) };
}

/** 「2 分 10 秒」「23 秒」「1 小时 5 分」 */
export function reelDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m} 分 ${s % 60} 秒` : `${m} 分`;
  return m % 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分` : `${Math.floor(m / 60)} 小时`;
}
