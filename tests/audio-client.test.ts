/**
 * 孩子端放音那一路(页面脚本 src/ui/kid/audio-client.ts 的 makeAudio)被系统停下以后自己接回来:
 * iPad 上拍照会把 AudioContext 停成 interrupted / suspended,收了相机不一定回来,之后排进去的声音不出声(2026-12-04 真机)。
 * 假的 AudioContext 里跑这段脚本,数 resume 调了几次、停着的那一段怎么收尾(onStall)。孩子端点按时接回来在 WebKit 里验(scripts/probe-live-webkit.mjs)。
 */
import { check, done } from './_check.ts';

const { AUDIO_CLIENT_JS } = await import('../src/ui/kid/audio-client.ts');

check('AUDIO_CLIENT_JS 能插进模板字符串(没有反引号、美元加花括号)', !/`|\$\{/.test(AUDIO_CLIENT_JS));

type Stall = { from: string; ms: number; by: string; ok: boolean };
type Audio = { ctx: FakeCtx | null; wake(): Promise<void>; play(ab: ArrayBuffer): void; revive(by: string): void; close(): void; onStall: ((s: Stall) => void) | null };

/** 假的 AudioContext:resume 放行(ok)时下一拍跑起来并发 statechange;hang 时不回(Safari 不在手势里的样子) */
class FakeCtx {
  static gate: 'ok' | 'hang' = 'ok';
  state = 'running';
  currentTime = 0;
  resumes = 0;
  sampleRate = 48000;
  destination = {};
  onstatechange: (() => void) | null = null;
  set(state: string): void { this.state = state; this.onstatechange?.(); }
  resume(): Promise<void> {
    this.resumes++;
    if (FakeCtx.gate === 'ok' && this.state !== 'running' && this.state !== 'closed') queueMicrotask(() => this.set('running'));
    return Promise.resolve();
  }
  close(): Promise<void> { this.set('closed'); return Promise.resolve(); }
  createGain(): unknown { return { gain: { value: 1, setTargetAtTime() {} }, connect() {} }; }
  createBuffer(_ch: number, n: number, sr: number): unknown { const d = new Float32Array(n); return { duration: n / sr, getChannelData: () => d }; }
  createBufferSource(): unknown { return { buffer: null, onended: null, connect() {}, start() {}, stop() {} }; }
}

const clock = { t: 1_000_000 };
const make = (): Audio => {
  const win = { AudioContext: FakeCtx };
  const makeAudio = new Function('window', 'navigator', 'Date', `${AUDIO_CLIENT_JS}; return makeAudio;`)(win, {}, { now: () => clock.t }) as () => Audio;
  return makeAudio();
};
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const chunk = (): ArrayBuffer => new Int16Array(2400).buffer;

// ---- 在跑着:放声不去碰 resume ----
{
  FakeCtx.gate = 'ok';
  const a = make();
  const stalls: Stall[] = [];
  a.onStall = (s) => stalls.push(s);
  await a.wake();
  const ctx = a.ctx!;
  const r0 = ctx.resumes;
  a.play(chunk()); a.play(chunk());
  a.revive('tap');
  await tick();
  check('在跑着:放声、点按都不再 resume,不记停', ctx.resumes === r0 && stalls.length === 0, JSON.stringify({ resumes: ctx.resumes - r0, stalls }));
}

// ---- 拍照:系统停成 interrupted,收了相机落到 suspended;不在手势里 resume 不回,声音来了再试,放行了就接回来 ----
{
  FakeCtx.gate = 'ok';
  const a = make();
  const stalls: Stall[] = [];
  a.onStall = (s) => stalls.push(s);
  await a.wake();
  const ctx = a.ctx!;
  const r0 = ctx.resumes;
  FakeCtx.gate = 'hang';
  ctx.set('interrupted');
  check('停成 interrupted:马上试着 resume', ctx.resumes === r0 + 1, String(ctx.resumes - r0));
  clock.t += 2000;
  ctx.set('suspended');
  check('收了相机落到 suspended:再试一次', ctx.resumes === r0 + 2, String(ctx.resumes - r0));
  clock.t += 8000;
  FakeCtx.gate = 'ok';
  a.play(chunk());
  await tick();
  check('老师的声音来了:试 resume,跑起来了', ctx.state === 'running' && ctx.resumes === r0 + 3, JSON.stringify({ state: ctx.state, resumes: ctx.resumes - r0 }));
  check('停着的那一段收尾一次:从 interrupted 起、停了 10 秒、是放声接回来的', stalls.length === 1 && stalls[0].from === 'interrupted' && stalls[0].ms === 10000 && stalls[0].by === 'play' && stalls[0].ok, JSON.stringify(stalls));
  a.play(chunk());
  await tick();
  check('接回来以后放声不再 resume、不再记', ctx.resumes === r0 + 3 && stalls.length === 1);
}

// ---- 按住说话(wake)接回来的记 by: wake ----
{
  FakeCtx.gate = 'ok';
  const a = make();
  const stalls: Stall[] = [];
  a.onStall = (s) => stalls.push(s);
  await a.wake();
  const ctx = a.ctx!;
  FakeCtx.gate = 'hang';
  ctx.set('suspended');
  a.play(chunk());
  FakeCtx.gate = 'ok';
  await a.wake();
  await tick();
  check('停着时按住说话:由 wake 接回来', ctx.state === 'running' && stalls.length === 1 && stalls[0].by === 'wake' && stalls[0].from === 'suspended', JSON.stringify(stalls));
}

// ---- 一直没接回来就关了(切后台、离开老师页):记一笔没接回来 ----
{
  FakeCtx.gate = 'ok';
  const a = make();
  const stalls: Stall[] = [];
  a.onStall = (s) => stalls.push(s);
  await a.wake();
  const ctx = a.ctx!;
  FakeCtx.gate = 'hang';
  ctx.set('suspended');
  clock.t += 3000;
  a.close();
  await tick();
  check('停着就关了:收尾一次,ok = false;关了的不再 resume', stalls.length === 1 && !stalls[0].ok && stalls[0].ms === 3000 && ctx.state === 'closed', JSON.stringify(stalls));
  const r = ctx.resumes;
  ctx.set('suspended');
  check('关掉的那个再变状态不理', ctx.resumes === r && stalls.length === 1);
}

// ---- 刚起的那个(不在手势里起的)等着 resume:跑起来不算停过 ----
{
  FakeCtx.gate = 'hang';
  const a = make();
  const stalls: Stall[] = [];
  a.onStall = (s) => stalls.push(s);
  void a.wake();
  const ctx = a.ctx!;
  ctx.state = 'suspended';
  FakeCtx.gate = 'ok';
  ctx.set('running');
  await tick();
  check('刚起的那个跑起来:不记停', stalls.length === 0, JSON.stringify(stalls));
}

done();
