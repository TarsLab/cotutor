/** 工作台可预览的老师签状态，也是 voice-view.test.ts 的状态用例。 */
import type { VoiceIn } from '../kid/voice-view.ts';

export interface VoiceScene {
  /** 样张上的分组 */
  group: string;
  name: string;
  /** 什么时候是它(一句) */
  note: string;
  input: Partial<VoiceIn>;
  /** 样张里用哪位老师的样子:语文(按住说)/ 英语(口语课一直听) */
  tutor: 'chinese' | 'english';
  /** voiceView 该给的 key */
  expect: string;
}

export const VOICE_SCENES: VoiceScene[] = [
  { group: '老师这边', name: '刚进页', note: '进页那 5 秒签还没淡:头像整张,气泡「按住我,跟我说话!」', input: { fresh: true }, tutor: 'chinese', expect: 'enter' },
  { group: '老师这边', name: '数学跟学讲完', note: '最后一句结束后短暂提示，示范答卷留在原处', input: { guideFinished: true }, tutor: 'chinese', expect: 'guide-finished' },
  { group: '老师这边', name: '安静 · 淡着', note: '进页 5 秒后或按过一次:闲着时头像和 C 环一起淡到三成', input: {}, tutor: 'chinese', expect: 'idle' },
  { group: '老师这边', name: '正在叫老师', note: '刚进老师页、换连接,嘴还没连上(一两秒);头像发灰', input: { ready: false }, tutor: 'chinese', expect: 'connecting' },
  { group: '老师这边', name: '老师在说', note: '头像整张、不画环、没有泡泡;说的话在页底字幕条', input: { status: 'mouth' }, tutor: 'chinese', expect: 'tutor' },
  { group: '老师这边', name: '老师在想', note: '思考泡泡:一串小圆圈从头像冒上去', input: { pending: true }, tutor: 'chinese', expect: 'think' },
  { group: '老师这边', name: '在看你的图片', note: '思考泡泡「让我看看……」', input: { pending: true, photo: true }, tutor: 'chinese', expect: 'photo' },
  { group: '老师这边', name: '点一下让老师停下', note: '老师在说、在想时轻点签:头像缩一下,泡泡留 2 秒', input: { hint: 'stop' }, tutor: 'chinese', expect: 'stop' },
  { group: '孩子这边', name: '按着在说', note: '泡泡在头像右上方,手指挡不住;音量条跟着他的声音跳', input: { status: 'holding', holdAudio: true }, tutor: 'chinese', expect: 'hold' },
  { group: '孩子这边', name: '话筒还没开', note: '刚按下,麦克风还在开(这时说的进不去)', input: { status: 'holding' }, tutor: 'chinese', expect: 'hold-wait' },
  { group: '孩子这边', name: '话筒没信号', note: '麦克风开好 3 秒还没采到非零信号才提醒，轻声和停顿不提醒', input: { status: 'holding', holdAudio: true, silentMs: 3200 }, tutor: 'chinese', expect: 'hold-silent' },
  { group: '孩子这边', name: '老师在想时按住', note: '我还没说完:老师那一轮先压着,他说了才丢', input: { status: 'holding', holdAudio: true, pending: true }, tutor: 'chinese', expect: 'hold-more' },
  { group: '孩子这边', name: '按住「给老师看」', note: '泡泡出在「给老师看」上方', input: { status: 'holding', holdAudio: true, give: true }, tutor: 'chinese', expect: 'hold-give' },
  { group: '孩子这边', name: '没听清', note: '整句转写完仍没有字，没交给老师', input: { hint: 'unclear' }, tutor: 'chinese', expect: 'unclear' },
  { group: '孩子这边', name: '再试一次', note: '麦克风没开上或转写没完成', input: { hint: 'retry' }, tutor: 'chinese', expect: 'retry' },
  { group: '孩子这边', name: '点一下(老师没在说)', note: '不到 150 毫秒就松手,老师没在说也没在想', input: { hint: 'tap' }, tutor: 'chinese', expect: 'tap' },
  { group: '孩子这边', name: '老师在想时按了(没在实时)', note: '嘴没连着时不接,晃一下', input: { pending: true, hint: 'busy' }, tutor: 'chinese', expect: 'busy' },
  { group: '别的声音', name: '小课堂在放', note: '课里原来的声音在舞台上放', input: { status: 'lecture' }, tutor: 'chinese', expect: 'lecture' },
  { group: '别的声音', name: '轮到你说(按住说)', note: '老师请他说的那句([[请 说 …]])念完', input: { turn: true }, tutor: 'english', expect: 'turn-hold' },
  { group: '一直听', name: '刚进页', note: '不用按,这颗是麦克风开关', input: { open: true, fresh: true }, tutor: 'english', expect: 'open-enter' },
  { group: '一直听', name: '在听', note: '闲着时同样淡下去,开麦标记留着', input: { open: true }, tutor: 'english', expect: 'open' },
  { group: '一直听', name: '孩子在说', note: '服务端判出孩子开口', input: { open: true, hearing: true }, tutor: 'english', expect: 'open-kid' },
  { group: '一直听', name: '老师在说', note: '头像整张,保留开麦标记', input: { open: true, status: 'mouth' }, tutor: 'english', expect: 'open-tutor' },
  { group: '一直听', name: '孩子插话', note: '孩子直接开口,泡泡写「嗯,我在听!」', input: { open: true, status: 'mouth', hearing: true, ducked: true }, tutor: 'english', expect: 'interrupt' },
  { group: '一直听', name: '老师在想', note: '脑在写', input: { open: true, pending: true }, tutor: 'english', expect: 'open-think' },
  { group: '一直听', name: '正在看图', note: '看图时也显示麦克风状态', input: { open: true, pending: true, photo: true }, tutor: 'english', expect: 'open-photo' },
  { group: '一直听', name: '点签关麦', note: '泡泡说一句,留 2 秒', input: { open: true, muted: true, hint: 'mute' }, tutor: 'english', expect: 'mute' },
  { group: '一直听', name: '麦关了', note: '标记显示麦克风已关', input: { open: true, muted: true }, tutor: 'english', expect: 'muted' },
  { group: '一直听', name: '麦关了、老师在说', note: '老师签安静地显示关麦标记', input: { open: true, muted: true, status: 'mouth' }, tutor: 'english', expect: 'muted-tutor' },
  { group: '一直听', name: '轮到你(跟读)', note: '请他说的那句([[请 说 …]])念完等他说', input: { open: true, turn: true }, tutor: 'english', expect: 'turn' },
];
