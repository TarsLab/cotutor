/**
 * 数学课本第 76 页的原图引导。进入题目就取回短句，滑动到哪里才念到哪里。
 * 同时划过几个格子也按顺序念。孩子提问时声音、保底节拍和演示用同一暂停状态，收起时一起结束。
 */
import { GRID_HZ } from '../../schema/book-grid-voice.ts';
import { SQUARES_ZONE } from '../../schema/book-squares.ts';
export { GRID_EQUATIONS } from '../../schema/book-grid-voice.ts';

export class GridVoice {
  private readonly fetcher = new AbortController();
  private readonly queue: { text: string; done(): void }[] = [];
  private clips: Record<string, string> = {};
  private ctx?: AudioContext;
  private cancel?: () => void;
  private paused = false;
  private readonly listeners = new Set<() => void>();
  private holdSpeech?: (paused: boolean) => void;

  private readonly tutor: string;
  private readonly requested = new Set<string>();

  constructor(tutor: string, zone = SQUARES_ZONE) {
    this.tutor = tutor;
    this.prepare(zone);
  }

  prepare(zone: string) {
    if (this.requested.has(zone)) return;
    this.requested.add(zone);
    const { signal } = this.fetcher;
    void fetch('/api/kid/textbook/grid-voice?' + new URLSearchParams({ tutor: this.tutor, zone }), { signal })
      .then(r => r.status === 200 ? r.json() : null)
      .then(clips => {
        if (clips && !signal.aborted) Object.assign(this.clips, clips);
        else this.requested.delete(zone);
      })
      .catch(() => this.requested.delete(zone));
  }

  /** 从孩子的手势里同步调用。iPad 从后台回来时可能又挂起了。 */
  unlock() {
    if (this.paused || this.fetcher.signal.aborted) return;
    try {
      const ctx = this.ctx ??= new AudioContext();
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    } catch { /* 没有 Web Audio 时走本机朗读 */ }
  }

  isPaused = () => this.paused;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** 只挂起这道题自己的配音环境，实时老师仍可说话。恢复时保留正在播放的音频位置和排队顺序。 */
  pause(paused: boolean) {
    if (this.paused === paused || this.fetcher.signal.aborted) return;
    this.paused = paused;
    if (this.ctx) void (paused ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
    this.holdSpeech?.(paused);
    for (const notify of this.listeners) notify();
    if (!paused && !this.cancel) this.play();
  }

  /** 声音结束后留给孩子看清数字的时间、淡出和防卡超时都不计入问答时间。 */
  after(ms: number, run: () => void) {
    let timer: number | undefined, started = 0;
    const arm = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
        ms = Math.max(0, ms - (performance.now() - started));
      }
      if (this.paused) return;
      started = performance.now();
      const id = window.setTimeout(() => {
        if (timer !== id) return;
        cancel();
        run();
      }, ms);
      timer = id;
    };
    const off = this.subscribe(arm);
    const cancel = () => { off(); window.clearTimeout(timer); timer = undefined; };
    arm();
    return cancel;
  }

  speak(text: string): Promise<void> {
    if (this.fetcher.signal.aborted) return Promise.resolve();
    this.unlock();
    return new Promise(done => {
      this.queue.push({ text, done });
      if (!this.cancel) this.play();
    });
  }

  private play() {
    if (this.paused) return;
    const item = this.queue.shift();
    if (!item) return;
    if (!this.ctx) this.unlock();
    const { text, done } = item;
    let cancelTimer: (() => void) | undefined;
    let src: AudioBufferSourceNode | undefined, utterance: SpeechSynthesisUtterance | undefined;
    const finish = (cancel = false) => {
      if (this.cancel !== stop) return;
      cancelTimer?.();
      // 按下提问前最后一个音刚好播完，ended 也可能在挂起后才送达。
      if (this.paused && !cancel) {
        cancelTimer = this.after(0, () => finish());
        return;
      }
      this.cancel = undefined;
      if (src) {
        src.onended = null;
        if (cancel) src.stop();
        src.disconnect();
      }
      if (utterance) {
        utterance.onend = null;
        if (cancel) window.speechSynthesis.cancel();
        if (this.paused) this.holdSpeech?.(false);
        this.holdSpeech = undefined;
      }
      done();
      this.play();
    };
    const stop = () => finish(true);
    this.cancel = stop;
    const clip = this.clips[text], ctx = this.ctx;
    if (clip && ctx) {
      try {
        const samples = new Int16Array(Uint8Array.from(atob(clip), c => c.charCodeAt(0)).buffer);
        const buffer = ctx.createBuffer(1, samples.length, GRID_HZ), data = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) data[i] = samples[i] / 32768;
        src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.onended = () => finish();
        // WebKit 被来电、锁屏暂停后可能不再触发 ended，不能卡在这一格或回来补播。
        cancelTimer = this.after(buffer.duration * 1000 + 180, stop);
        src.start();
        return;
      } catch {
        cancelTimer?.();
        src?.disconnect();
        src = undefined;
      }
    }
    // 首次准备声音时点得快，先试设备上的中文音色。即使无声也留出一拍看清当前数字。
    const ms = text.length === 1 ? 320 : text.length * 210;
    cancelTimer = this.after(ms, stop);
    try {
      const synth = window.speechSynthesis;
      const voice = synth?.getVoices().find(v => v.localService && /^zh[-_]CN$/i.test(v.lang));
      if (!voice) return;
      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.voice = voice;
      utterance.onend = () => finish();
      cancelTimer();
      cancelTimer = this.after(ms * 1.45 + 160, stop);
      this.holdSpeech = paused => { if (paused) synth.pause(); else synth.resume(); };
      synth.speak(utterance);
    } catch { /* 设备禁止朗读时仅保留节拍 */ }
  }

  stop() {
    const waiting = this.queue.splice(0);
    this.cancel?.();
    for (const item of waiting) item.done();
  }

  dispose() {
    this.fetcher.abort();
    this.stop();
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = undefined;
    this.clips = {};
  }
}
