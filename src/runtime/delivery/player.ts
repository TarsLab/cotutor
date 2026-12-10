/**
 * 实时老师的孩子端:谁出声、谁停、谁让谁(见 tests/live-player.test.ts)。纯函数,页面只 dispatch、照单执行。
 * 实时时孩子端不念讲稿(嘴照念,声音从 WebSocket 下来,src/runtime/live/call.ts);出声的只有嘴、页上放的小课堂那一段与课文点读。
 * 改规则的顺序:先改 tests/live-player.test.ts 的预期 → 再改这里。
 * 一直听(全双工):孩子不用按,服务端的 VAD 判开口 / 说完;推不推孩子的声音是状态的函数(liveGate),一变就告诉服务端 gate。
 * 请孩子说:讲稿的 [[请 说 …]] 那句放完,轮到他说(turn:按钮呼吸)。
 * 老师的签:轻点 = 停(嘴在说、放小课堂、脑在写都停下这一轮,不开新的);按住 = 说,脑在写时也接(服务端先把那一轮压着,他说了才丢)。
 * 点读:孩子点了课本的一截、按了顶栏的 ▶,孩子端一截一截放这一课的配音(docs/dev/课本.md);是孩子点的,嘴(告诉服务端 hush)、小课堂、脑在写的那一轮都让它;
 * 读的时候老师不出声(停下那一轮以前已经在路上的嘴的声音丢掉);孩子开口、交东西、轻点老师的签就停。
 */

/** quiet 安静 · holding 孩子按着说话 · mouth 嘴的声音在放(或还在来)· lecture 在放页上小课堂的那一段(讲稿的 [[看 0:19–0:30]])· reading 在点读课文 */
export type LiveStatus = 'quiet' | 'holding' | 'mouth' | 'lecture' | 'reading';

export interface LiveModel {
  status: LiveStatus;
  /** 孩子按下时嘴正在说:字幕上那句变淡、加省略号;嘴再出声就清 */
  cut: boolean;
  /** 一直听开着(activity 头上 listen: open,或老师配了 live.listen);hearing = 服务端说孩子在说;ducked = 嘴的声音压低着;muted = 孩子点胶囊关了麦 */
  open: boolean;
  hearing: boolean;
  ducked: boolean;
  muted: boolean;
  /** 刚放完请他说的那句([[请 说 …]]):轮到他说 */
  turn: boolean;
}

/**
 * 孩子做的:press 按满 150 毫秒 · release 松手 · cancel 这一下作废(太短、麦克风没开上、触摸被系统收走)· send 打字发出、给老师看、发照片;
 * 声音的:audio 嘴的一块声音到了 · drained 孩子端的队列放完了(play:刚念完的那句要放页上小课堂的一段,open = 能放、skip = 课包读不出来;
 * echo:刚念完的是请他说的那句 [[请 说 …]])· lectureDone 小课堂那一段放完 / 孩子关了;
 * 服务端的:flush 清播放队列 · drop 连不上 / 断了;页面的:reset 换老师、关老师页;
 * 一直听:listen 进老师页时开或关(activity 头上 listen: open、live.listen) · mute / unmute 点麦克风胶囊 · vad 服务端说孩子开口 / 说完 · duck / unduck 服务端让嘴的声音压低 / 恢复;
 * 点读:read 点了一截、按了 ▶ 或 ⏭(开始读、接着读、跳过去;pending = 脑在写这一轮)· readStop 按了 ❚❚、只读的那一截读完了、长按一个字 · readEnded 读到该停的地方、或读不下去了(没配声音、合成失败);
 * stop 轻点老师的签(pending 同上)
 */
export type LiveEvent =
  | { type: 'press' }
  | { type: 'release' }
  | { type: 'cancel' }
  | { type: 'audio' }
  | { type: 'drained'; play?: 'open' | 'skip'; echo?: true }
  | { type: 'lectureDone' }
  | { type: 'flush' }
  | { type: 'send' }
  | { type: 'drop'; guide?: boolean }
  | { type: 'reset' }
  | { type: 'listen'; open: boolean }
  | { type: 'mute' }
  | { type: 'unmute' }
  | { type: 'vad'; on: boolean }
  | { type: 'duck' }
  | { type: 'unduck' }
  | { type: 'read'; pending: boolean }
  | { type: 'readStop' }
  | { type: 'readEnded' }
  | { type: 'stop'; pending: boolean };

/**
 * 要做的事,按顺序执行。hold / release / hush / send = 告诉服务端(send 的 body 页面带上);enqueue = 放刚到的这块嘴的声音(没有就丢掉);
 * flush = 清掉孩子端没放的嘴的声音;openLecture / stopLecture = 铺满放 / 停下小课堂那一段(舞台停在那一帧);
 * staged = 告诉服务端那一段放完了(后面的讲稿接着交给嘴);retry = 连不上、断了:回到「正在叫老师」,过一会儿再连;render = 重画字幕与头像;
 * 一直听:listen = 告诉服务端换了模式;gate = 告诉服务端推 / 不推了(on);duck / unduck = 嘴的声音压到三成 / 恢复;
 * 点读:playRead / stopRead = 照页面记着的那一段那一句读 / 停(停在那一秒,再点接着读)
 */
export type LiveEffect =
  | { kind: 'hold' }
  | { kind: 'release' }
  | { kind: 'hush' }
  | { kind: 'send' }
  | { kind: 'enqueue' }
  | { kind: 'flush' }
  | { kind: 'openLecture' }
  | { kind: 'stopLecture' }
  | { kind: 'staged' }
  | { kind: 'retry' }
  | { kind: 'render' }
  | { kind: 'listen' }
  | { kind: 'gate'; on: boolean }
  | { kind: 'duck' }
  | { kind: 'unduck' }
  | { kind: 'playRead' }
  | { kind: 'stopRead' };

export function initialLive(): LiveModel {
  return { status: 'quiet', cut: false, open: false, hearing: false, ducked: false, muted: false, turn: false };
}

/** 一直听时推不推孩子的声音:没关麦,小课堂没在放、没在点读(这些时候进麦的不是对老师说的) */
export function liveGate(m: LiveModel): boolean {
  return m.open && !m.muted && m.status !== 'lecture' && m.status !== 'reading' && m.status !== 'holding';
}

/** 停掉孩子端在出的声音:嘴的清掉、小课堂那一段停下、点读停 */
function hushLocal(m: LiveModel, fx: LiveEffect[]): void {
  if (m.status === 'mouth') fx.push({ kind: 'flush' });
  if (m.status === 'lecture') fx.push({ kind: 'stopLecture' });
  if (m.status === 'reading') fx.push({ kind: 'stopRead' });
}

export function liveStep(model: LiveModel, ev: LiveEvent): { model: LiveModel; effects: LiveEffect[] } {
  const r = liveTransition(model, ev);
  // 推不推变了就告诉服务端(一直听;关的时候孩子说到一半的那句作废)
  if (liveGate(model) !== liveGate(r.model)) r.effects.push({ kind: 'gate', on: liveGate(r.model) });
  return r;
}

function liveTransition(model: LiveModel, ev: LiveEvent): { model: LiveModel; effects: LiveEffect[] } {
  const fx: LiveEffect[] = [];
  let m = model;
  const to = (status: LiveStatus, extra: Partial<LiveModel> = {}): void => { m = { ...m, status, ...extra }; };
  switch (ev.type) {
    case 'press':
      // 一直听时那条是胶囊,不是按住说话
      if (m.status === 'holding' || m.open) break;
      hushLocal(m, fx);
      fx.push({ kind: 'hold' });
      to('holding', { cut: m.status === 'mouth' });
      break;
    case 'release':
      if (m.status !== 'holding') break;
      fx.push({ kind: 'release' });
      to('quiet');
      break;
    case 'cancel':
      if (m.status !== 'holding') break;
      fx.push({ kind: 'hush' });
      to('quiet');
      break;
    case 'audio':
      // 按着:按下前已经在路上的那几块丢掉;在读:读的时候老师不出声(按 ▶ 时停下的那一轮还在路上的几块)
      if (m.status === 'holding' || m.status === 'reading') break;
      if (m.status === 'lecture') fx.push({ kind: 'stopLecture' });
      fx.push({ kind: 'enqueue' });
      if (m.status !== 'mouth') { to('mouth', { cut: false, turn: false }); fx.push({ kind: 'render' }); }
      break;
    case 'drained':
      if (m.status !== 'mouth') break;
      // 放小课堂一段的那句:念完了放那一段;放不了就告诉服务端接着交。[[请 说]]:安静,轮到他说
      if (ev.play === 'open') { fx.push({ kind: 'openLecture' }); to('lecture'); }
      else { if (ev.play === 'skip') fx.push({ kind: 'staged' }); to('quiet', ev.echo ? { turn: true } : {}); }
      fx.push({ kind: 'render' });
      break;
    case 'lectureDone':
      if (m.status !== 'lecture') break;
      fx.push({ kind: 'staged' });
      to('quiet');
      fx.push({ kind: 'render' });
      break;
    case 'flush':
      fx.push({ kind: 'flush' });
      if (m.ducked) { fx.push({ kind: 'unduck' }); m = { ...m, ducked: false }; }
      if (m.status === 'mouth' || m.turn) { to(m.status === 'mouth' ? 'quiet' : m.status, { turn: false }); fx.push({ kind: 'render' }); }
      break;
    case 'send':
      // 同说了一句:手还按着(两根手指)先把那一下作废
      if (m.status === 'holding') fx.push({ kind: 'hush' });
      hushLocal(m, fx);
      fx.push({ kind: 'send' });
      to('quiet', { cut: m.status === 'mouth', turn: false });
      fx.push({ kind: 'render' });
      break;
    case 'drop': {
      fx.push({ kind: 'flush' }, { kind: 'stopLecture' });
      // 随书讲解由孩子端播放。重连实时老师时保留它的时钟和暂停位置。
      if (!ev.guide) fx.push({ kind: 'stopRead' });
      fx.push({ kind: 'retry' });
      if (m.ducked) fx.push({ kind: 'unduck' });
      // 一直听是孩子选的说话方式,不是声音的状态:清了也留着
      m = { ...initialLive(), open: m.open, status: ev.guide && m.status === 'reading' ? 'reading' : 'quiet' };
      break;
    }
    case 'reset':
      fx.push({ kind: 'flush' }, { kind: 'stopLecture' }, { kind: 'stopRead' });
      if (m.ducked) fx.push({ kind: 'unduck' });
      m = { ...initialLive(), open: m.open };
      break;
    case 'listen':
      // 手还按着就换了模式:那一下作废
      if (m.status === 'holding') { fx.push({ kind: 'hush' }); to('quiet'); }
      fx.push({ kind: 'listen' });
      if (m.ducked) fx.push({ kind: 'unduck' });
      m = { ...m, open: ev.open, hearing: false, ducked: false, muted: false };
      fx.push({ kind: 'render' });
      break;
    case 'mute':
    case 'unmute':
      if (!m.open || m.muted === (ev.type === 'mute')) break;
      m = { ...m, muted: ev.type === 'mute', hearing: false };
      fx.push({ kind: 'render' });
      break;
    case 'vad':
      if (!m.open || m.hearing === ev.on) break;
      m = { ...m, hearing: ev.on };
      fx.push({ kind: 'render' });
      break;
    case 'duck':
      if (m.ducked) break;
      m = { ...m, ducked: true };
      fx.push({ kind: 'duck' });
      break;
    case 'unduck':
      if (!m.ducked) break;
      m = { ...m, ducked: false };
      fx.push({ kind: 'unduck' });
      break;
    case 'read':
      // 孩子点的:按着说话时不接;在读就换一段读;嘴在说、在放小课堂、脑在写就掐掉(告诉服务端停下这一轮,不开新的)
      if (m.status === 'holding') break;
      if (m.status === 'reading') { fx.push({ kind: 'playRead' }); break; }
      hushLocal(m, fx);
      if (m.status === 'mouth' || m.status === 'lecture' || ev.pending) fx.push({ kind: 'hush' });
      fx.push({ kind: 'playRead' });
      to('reading', { cut: m.status === 'mouth', turn: false });
      fx.push({ kind: 'render' });
      break;
    case 'readStop':
      if (m.status !== 'reading') break;
      fx.push({ kind: 'stopRead' });
      to('quiet');
      fx.push({ kind: 'render' });
      break;
    case 'readEnded':
      if (m.status !== 'reading') break;
      to('quiet');
      fx.push({ kind: 'render' });
      break;
    case 'stop':
      // 轻点老师的签:嘴在说、在放小课堂那一段、脑在写 → 停下这一轮(告诉服务端,不开新的);在点读 → 读停下(停在那一秒,▶ 接着读);
      // 别的时候不接,页面照旧晃「按住说话」。11-30《雪孩子》:老师在说、在想时孩子不知道怎么停,点一下什么都不发生;按住要满 150 毫秒
      if (m.open) break;
      if (m.status === 'reading') { fx.push({ kind: 'stopRead' }); to('quiet'); fx.push({ kind: 'render' }); break; }
      if (!(m.status === 'mouth' || m.status === 'lecture' || (m.status === 'quiet' && ev.pending))) break;
      hushLocal(m, fx);
      fx.push({ kind: 'hush' });
      to('quiet', { cut: m.status === 'mouth', turn: false });
      fx.push({ kind: 'render' });
      break;
  }
  return { model: m, effects: fx };
}
