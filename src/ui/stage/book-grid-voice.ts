/**
 * 数学课本第 76 页的原图引导。进入题目就取回短句，滑动到哪里才念到哪里。
 * 同时划过几个格子也按顺序念。换图、收起时让当前句和等着念的句子一起结束。
 */
import { GRID_HZ } from '../../schema/book-grid-voice.ts';
export { GRID_EQUATIONS } from '../../schema/book-grid-voice.ts';

export class GridVoice {
  private readonly fetcher = new AbortController();
  private readonly queue: { text: string; done(): void }[] = [];
  private clips: Record<string, string> = {};
  private ctx?: AudioContext;
  private cancel?: () => void;

  constructor(tutor: string) {
    const { signal } = this.fetcher;
    void fetch('/api/kid/textbook/grid-voice?' + new URLSearchParams({ tutor }), { signal })
      .then(r => r.status === 200 ? r.json() : null)
      .then(clips => { if (clips && !signal.aborted) this.clips = clips; })
      .catch(() => {});
  }

  /** 从孩子的手势里同步调用。iPad 从后台回来时可能又挂起了。 */
  unlock() {
    if (this.fetcher.signal.aborted) return;
    try {
      const ctx = this.ctx ??= new AudioContext();
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    } catch { /* 没有 Web Audio 时走本机朗读 */ }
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
    const item = this.queue.shift();
    if (!item) return;
    const { text, done } = item;
    let timer: number | undefined;
    let src: AudioBufferSourceNode | undefined, utterance: SpeechSynthesisUtterance | undefined;
    const finish = (cancel = false) => {
      if (this.cancel !== stop) return;
      this.cancel = undefined;
      window.clearTimeout(timer);
      if (src) {
        src.onended = null;
        if (cancel) src.stop();
        src.disconnect();
      }
      if (utterance) {
        utterance.onend = null;
        if (cancel) window.speechSynthesis.cancel();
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
        timer = window.setTimeout(stop, buffer.duration * 1000 + 180);
        src.start();
        return;
      } catch {
        window.clearTimeout(timer);
        src?.disconnect();
        src = undefined;
      }
    }
    // 首次准备声音时点得快，先试设备上的中文音色。即使无声也留出一拍看清当前数字。
    const ms = text.length === 1 ? 320 : text.length * 210;
    timer = window.setTimeout(stop, ms);
    try {
      const synth = window.speechSynthesis;
      const voice = synth?.getVoices().find(v => v.localService && /^zh[-_]CN$/i.test(v.lang));
      if (!voice) return;
      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.voice = voice;
      utterance.onend = () => finish();
      window.clearTimeout(timer);
      timer = window.setTimeout(stop, ms * 1.45 + 160);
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
