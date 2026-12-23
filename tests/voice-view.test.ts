/**
 * 老师签的样子(src/ui/kid/voice-view.ts):src/ui/dev/voice-scenes.ts 每一格是一条用例(例子即测试),再查几条不变式。
 */
import { check, done } from './_check.ts';
import { voiceIn, voiceView, VOICE_SAYS, VOICE_SILENT_MS, type VoiceIn } from '../src/ui/kid/voice-view.ts';
import { VOICE_SCENES } from '../src/ui/dev/voice-scenes.ts';
import { BUBBLE_ACTIONS, BUBBLE_WORDS } from '../src/ui/kid/bubble-actions.ts';
import { BUBBLE_CHARS } from '../src/ui/kid/bubble-font.ts';

for (const s of VOICE_SCENES) {
  const v = voiceView(voiceIn(s.input));
  check(`${s.group} · ${s.name} → ${s.expect}`, v.key === s.expect, v.key);
}
check('每一格的名字不重', new Set(VOICE_SCENES.map((s) => s.group + s.name)).size === VOICE_SCENES.length);

const V = (p: Partial<VoiceIn>) => voiceView(voiceIn(p));

// 签上只有头像:闲着才淡(头像和 C 环一起三成),别的时候整张,靠泡泡
check('闲着才淡:安静、小课堂、点读、关着麦', [{}, { status: 'lecture' }, { status: 'reading' }, { open: true, muted: true }].every((p) => V(p as Partial<VoiceIn>).rest));
check('不闲着不淡:老师在说、在想、按着、刚进页、有提示', [{ status: 'mouth' }, { pending: true }, { status: 'holding' }, { fresh: true }, { hint: 'stop' }, { turn: true }].every((p) => !V(p as Partial<VoiceIn>).rest));
check('淡着时没有泡泡', VOICE_SCENES.every((s) => !V(s.input).rest || !V(s.input).bubble));
check('刚进页那 5 秒:「按住我,跟我说话!」', V({ fresh: true }).say === VOICE_SAYS.enter[0]);

const finished = V({ guideFinished: true });
check('数学跟学讲完只说一句，仍可按住老师', finished.bubble === 'say' && finished.say === '讲完啦' && !finished.sub && !finished.bars && finished.press === 'hold');
check('关麦时也能看见提示，开关不变', V({ guideFinished: true, open: true, muted: true }).say === '讲完啦' && V({ guideFinished: true, open: true, muted: true }).mic === '关');
check('说话、聆听、思考和主动操作优先于讲完提示', ([
  { status: 'holding' }, { status: 'mouth' }, { open: true, hearing: true }, { pending: true }, { hint: 'tap' },
] satisfies Partial<VoiceIn>[]).every(p => V({ ...p, guideFinished: true }).key === V(p).key));

check('老师在说:头像整张、没有泡泡(说的话在页底字幕条),能按住打断', V({ status: 'mouth' }).bubble === '' && !V({ status: 'mouth' }).rest && V({ status: 'mouth' }).press === 'hold');
const holding = V({ status: 'holding', holdAudio: true });
check('按住:泡泡「嗯,我在听!」带音量条', holding.say === VOICE_SAYS.listen[0] && holding.bars && !holding.sub);
check('老师在想时按住:「好,你接着说!」', V({ status: 'holding', holdAudio: true, pending: true }).say === VOICE_SAYS.more[0]);
check('按住「给老师看」:泡泡出在它上方', V({ status: 'holding', holdAudio: true, give: true }).at === 'give' && V({ status: 'holding', holdAudio: true }).at === 'sign');
check('老师在想:思考泡泡;看图是「让我看看……」', V({ pending: true }).bubble === 'think' && V({ pending: true, photo: true }).say === VOICE_SAYS.look[0]);
check('轻点让老师停下:「好,我先停下。」不晃(头像缩一下)', V({ hint: 'stop' }).say === VOICE_SAYS.stop[0] && !V({ hint: 'stop' }).shake);
check('直接说时保留开麦标记', V({ open: true, hearing: true }).mic === '开');
check('看图途中关麦，等待和开麦标记都在', V({ open: true, pending: true, photo: true, muted: true }).photo && V({ open: true, pending: true, photo: true, muted: true }).mic === '关');
check('看图时再按一次，仍能看到眼睛', V({ pending: true, photo: true, hint: 'busy' }).photo);
check('下一句出声立即结束等待', V({ status: 'mouth', pending: true, hint: 'busy' }).bubble === '');
check('嘴在说时脑还在写:照「老师在说」(嘴的声音优先)', V({ status: 'mouth', pending: true }).key === 'tutor');

// 开麦等待不计入无信号时间。轻声、停顿和采音全零走 probe-live-stop.mjs 的模拟麦克风。
check('麦克风还在开:不提示没听到声音', V({ status: 'holding', silentMs: VOICE_SILENT_MS }).key === 'hold-wait');
check('麦克风开好后无信号不满 3 秒:继续显示音量条', V({ status: 'holding', holdAudio: true, silentMs: VOICE_SILENT_MS - 1 }).bars);
check('开好 3 秒仍无信号:提醒没听到声音,不要求大声说', V({ status: 'holding', holdAudio: true, silentMs: VOICE_SILENT_MS }).say === VOICE_SAYS.silent[0] && !VOICE_SAYS.silent[1]);
check('采音或转写没完成:提示重试,不说没听清', V({ hint: 'retry' }).say === VOICE_SAYS.retry[0] && !VOICE_SAYS.retry[0].includes('没听清'));
check('没有「往上滑,松手就不算」(签在屏幕边的正中)', !VOICE_SCENES.some((s) => s.expect === 'cancel') && !Object.values(VOICE_SAYS).flat().some((x) => /不算/.test(x)));

// 接不接按
check('实时老师在想时按住照样接(按住 = 接着说)', V({ pending: true }).press === 'hold');
check('本地讲解期间重连，老师签让出书面，按签仍能看到连接状态', !V({ ready: false, guide: true, status: 'reading' }).bubble && V({ ready: false, guide: true, hint: 'connecting' }).key === 'connecting');
check('嘴还没连上:不接(不掉进板书的识别)', V({ ready: false }).press === 'hint' && V({ ready: false, status: 'mouth' }).key === 'connecting');
check('一直听:都是开关麦', VOICE_SCENES.filter((s) => s.input.open).every((s) => V(s.input).press === 'toggle'));
check('一直听时点一下没按住的提示不出(点一下就是开关麦)', V({ open: true, hint: 'tap' }).key === 'open');

// 提示:晃一下;平时不晃
check('提示都晃一下', (['busy', 'connecting', 'unclear', 'retry', 'tap'] as const).every((h) => V({ hint: h, pending: h === 'busy' }).shake));
check('没提示时不晃', VOICE_SCENES.filter((s) => !s.input.hint).every((s) => !V(s.input).shake));
check('忙时轻点仍只显示「老师在想」', V({ pending: true, hint: 'busy' }).say === VOICE_SAYS.think[0] && !V({ pending: true, hint: 'busy' }).sub);

// 每一句:老师的口气,短;气泡的字都在字体子集里(改了 VOICE_SAYS 跑 pnpm run gen:bubble-font)
const lines = Object.values(VOICE_SAYS);
check('主句不超过 12 个字、小句不超过 10 个字', lines.every(([a, b]) => [...a].length <= 12 && [...b].length <= 10), JSON.stringify(lines.filter(([a, b]) => [...a].length > 12 || [...b].length > 10)));
check('动作表字数、填色和描线路径', Object.entries(BUBBLE_ACTIONS).every(([name, paths]) => [...name].length <= 5 && paths.length === 2 && paths.some(p => p.startsWith('M'))));
const readWait = V({ status:'reading', readWait:true });
check('轻点书等待用思考泡泡，出声就收，按住或开麦不会抢签', readWait.bubble === 'think' && readWait.say === '我准备一下'
  && !V({ status:'reading' }).bubble && V({ status:'holding', readWait:true }).say === VOICE_SAYS.listen[0]
  && V({ status:'reading', readWait:true, open:true }).press === 'toggle');
const missing = [...new Set([...lines.flat(), ...BUBBLE_WORDS].join(''))].filter((c) => c.trim() && !BUBBLE_CHARS.includes(c));
check('气泡的字都在站酷快乐体子集里', missing.length === 0, missing.join(''));
check('不用「发送」「取消」这种词', !lines.flat().some((x) => /发送|取消/.test(x)));

// 穷举:每种状态 × 开关组合都给得出一种样子,不抛
const statuses: VoiceIn['status'][] = ['quiet', 'holding', 'mouth', 'lecture', 'reading'];
let n = 0, bad = 0;
for (const status of statuses) for (let bits = 0; bits < 1 << 11; bits++) {
  const b = (k: number) => Boolean(bits & (1 << k));
  const v = V({ status, open: b(0), hearing: b(1), ducked: b(2), muted: b(3), turn: b(4), pending: b(5), photo: b(6), ready: !b(7), holdAudio: b(8), give: b(9), fresh: b(10) });
  n++;
  if (!v.key || (v.bubble && !v.say) || (v.rest && v.bubble) || !v.label || !['hold', 'hint', 'toggle'].includes(v.press)) bad++;
}
check(`穷举 ${n} 种组合都有样子`, bad === 0, String(bad));

done();
