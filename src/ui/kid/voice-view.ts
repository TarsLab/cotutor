/**
 * 孩子端和工作台共用的老师签状态。签上只画头像:闲着、淡下去以后头像和一圈 C 环一起淡到三成;
 * 签说的话都是签旁边的对白气泡,老师在想是思考泡泡,出在按着的那颗(头像,或「给老师看」)上方偏外侧——手指从下面来,
 * 头像下面那块按着时看不见(2026-12-01 家长发现)。气泡里是老师对孩子说话的口气;设计稿「老师签 · 漫画对白」。
 */
/** 按下去:hold 按住说话 · toggle 点一下开 / 关麦(一直听)· hint 不接、晃一下说为什么 */
export type VoicePress = 'hold' | 'toggle' | 'hint';
/**
 * 刚才那一下的提示(页面留 2 秒):busy 不在实时、老师在想时按了 · connecting 嘴还没连上时按了 · unclear 确认转写为空 · retry 采音或转写没完成 ·
 * tap 点一下没按住(老师没在说)· stop 点一下让老师停下了 · mute / unmute 一直听时点签关、开麦
 */
export type VoiceHint = '' | 'busy' | 'connecting' | 'unclear' | 'retry' | 'tap' | 'stop' | 'mute' | 'unmute';

export interface VoiceIn {
  /** liveStep 的状态(src/runtime/delivery/player.ts 的 LiveStatus) */
  status: 'quiet' | 'holding' | 'mouth' | 'lecture' | 'reading';
  /** 一直听;hearing 服务端说孩子在说;ducked 嘴的声音压低着;muted 关了麦;turn 请他说的那句念完了,等他说([[请 说 …]]) */
  open: boolean;
  hearing: boolean;
  ducked: boolean;
  muted: boolean;
  turn: boolean;
  /** 脑在写(页面的 S.pending) */
  pending: boolean;
  /** 这一轮发的是照片(脑在读图) */
  photo: boolean;
  /** 嘴连上了(页面的 LV.ready) */
  ready: boolean;
  /** 孩子正在看随书讲解，通话重连时让出书面。 */
  guide?: boolean;
  /** 轻点纸面后还没有出声，已到朗读提示的时间。 */
  readWait?: boolean;
  /** 数学跟学末句和示范均已结束，短暂借用对白气泡。 */
  guideFinished?: boolean;
  holdAudio: boolean;
  /** 从麦克风开好起一直没采到非零信号的时长(毫秒)。这一下只要有过信号就一直是 0 */
  silentMs: number;
  /** 按着的是「给老师看」(按住它说):气泡出在它上方 */
  give: boolean;
  /** 刚进页那 5 秒,签还没淡 */
  fresh: boolean;
  hint: VoiceHint;
}

export interface VoiceView {
  key: string;
  /** 签旁边的泡泡:say 对白 · think 思考泡泡 · '' 没有 */
  bubble: '' | 'say' | 'think';
  /** 泡泡里的主句、小句 */
  say: string;
  sub: string;
  /** 对白气泡里画孩子的音量条(按着、一直听时他在说) */
  bars: boolean;
  /** 泡泡出在哪颗上方:sign 头像 · give 「给老师看」 */
  at: 'sign' | 'give';
  /** 签闲着(没在说、没在想、没按着、没有泡泡):页面淡过以后头像和 C 环一起三成 */
  rest: boolean;
  /** 嘴还没连上:头像发灰 */
  dim: boolean;
  mic: '' | '开' | '关';
  photo: boolean;
  shake: boolean;
  press: VoicePress;
  /** 读屏读的一句 */
  label: string;
}

/** 麦克风开好后一直没信号才提醒。音量大小和说话间的停顿都不作判断 */
export const VOICE_SILENT_MS = 3000;

/** 签说的每一句:[主句, 小句]。改了要跑 pnpm run gen:bubble-font(气泡的字体只取这些字) */
export const VOICE_SAYS = {
  enter: ['按住我，跟我说话！', ''],
  enterOpen: ['我在听，直接说吧！', ''],
  connecting: ['我马上就来，等等我！', ''],
  listen: ['嗯，我在听！', ''],
  readWait: ['我准备一下', ''],
  guideFinished: ['讲完啦', ''],
  more: ['好，你接着说！', ''],
  give: ['我边看边听，你说！', ''],
  silent: ['咦？我没听到声音', ''],
  think: ['嗯……让我想想', ''],
  look: ['让我看看……', ''],
  stop: ['好，我先停下。', '想说话，就按住我'],
  unclear: ['刚才没听清，再说一遍？', ''],
  retry: ['再按住我试试吧！', ''],
  tap: ['想跟我说话吗？', '按住我说'],
  turn: ['轮到你啦！', '按住我说'],
  turnOpen: ['轮到你啦！', '直接说吧'],
  mute: ['好，我先不听啦', '点我，我再听'],
} as const satisfies Record<string, readonly [string, string]>;

export function voiceIn(p: Partial<VoiceIn> = {}): VoiceIn {
  return { status: 'quiet', open: false, hearing: false, ducked: false, muted: false, turn: false, pending: false, photo: false, ready: true, holdAudio: false, silentMs: 0, give: false, fresh: false, hint: '', ...p };
}

export function voiceView(i: VoiceIn): VoiceView {
  const mic = i.open ? (i.muted ? '关' : '开') : '';
  const look = (key: string, o: Partial<VoiceView> = {}): VoiceView => {
    const v: VoiceView = { key, bubble: '', say: '', sub: '', bars: false, at: 'sign', rest: false, dim: false, mic, photo: false, shake: false, press: i.open ? 'toggle' : 'hold', label: '', ...o };
    v.label = [v.say, v.sub].filter(Boolean).join('，') || (i.open ? (i.muted ? '老师，点一下开麦' : '老师，点一下关麦') : '老师，按住说话');
    return v;
  };
  const say = (key: string, s: readonly [string, string], o: Partial<VoiceView> = {}): VoiceView => look(key, { bubble: 'say', say: s[0], sub: s[1], ...o });
  const think = (key: string, s: readonly [string, string], o: Partial<VoiceView> = {}): VoiceView => look(key, { bubble: 'think', say: s[0], ...o });
  const S = VOICE_SAYS;

  if (i.guide && !i.ready && !i.hint) return look('reading', { rest: true, press: 'hint', mic: '' });
  if (!i.ready || i.hint === 'connecting') return say('connecting', S.connecting, { dim: true, shake: Boolean(i.hint), press: 'hint', mic: '' });
  if (i.status === 'holding') {
    const at = i.give ? 'give' : 'sign';
    const what = i.give ? S.give : i.pending ? S.more : S.listen;
    if (!i.holdAudio) return say('hold-wait', what, { at });
    if (i.silentMs >= VOICE_SILENT_MS) return say('hold-silent', S.silent, { at });
    return say(i.give ? 'hold-give' : i.pending ? 'hold-more' : 'hold', what, { at, bars: true });
  }
  if (i.open && i.hearing && !i.muted) return say(i.status === 'mouth' ? 'interrupt' : 'open-kid', S.listen, { bars: true });
  // 老师在说:头像整张,不画环、不出泡泡(说的话在页底字幕条)
  if (i.status === 'mouth') return look(i.open ? (i.muted ? 'muted-tutor' : 'open-tutor') : 'tutor');
  if (i.status === 'reading' && i.readWait && !i.open) return think('read-wait', S.readWait);
  if (!i.open && (i.status === 'lecture' || i.status === 'reading')) return look(i.status, { rest: true });
  if (i.hint === 'stop') return say('stop', S.stop);
  if (i.pending) {
    // 实时老师在想时按住照样接(按住 = 接着说);不在实时时按了才是 busy,晃一下
    const busy = i.hint === 'busy' && !i.open;
    const key = busy ? 'busy' : (i.open ? 'open-' : '') + (i.photo ? 'photo' : 'think');
    return think(key, i.photo ? S.look : S.think, { photo: i.photo, shake: busy });
  }
  if (i.open && (i.hint === 'mute' || i.hint === 'unmute')) return say(i.hint, i.hint === 'mute' ? S.mute : S.enterOpen);
  if (i.guideFinished && !i.turn && !i.hint) return say('guide-finished', S.guideFinished);
  if (i.open && i.muted) return look('muted', { rest: true });
  if (i.turn) return say(i.open ? 'turn' : 'turn-hold', i.open ? S.turnOpen : S.turn);
  if (!i.open && i.hint === 'unclear') return say('unclear', S.unclear, { shake: true });
  if (!i.open && i.hint === 'retry') return say('retry', S.retry, { shake: true });
  if (!i.open && i.hint === 'tap') return say('tap', S.tap, { shake: true });
  if (i.fresh) return say(i.open ? 'open-enter' : 'enter', i.open ? S.enterOpen : S.enter);
  return look(i.open ? 'open' : i.status === 'quiet' ? 'idle' : i.status, { rest: true });
}
