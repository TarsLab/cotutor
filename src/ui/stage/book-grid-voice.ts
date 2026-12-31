/**
 * 课本跟学的手势配音。跟学只取当前小问，交卷只读本次批改返回的一句，开书不合成。
 * 数学的句子按题号从 grid-voice 取，语文的句子在讲稿里，从 prose-voice 取。
 * 提前取后两句，滑过几格按顺序念。断网或超时仍留一拍看数字，避免临时换成别的声音。
 * 孩子提问时下载可以继续，播放、保底时钟和演示一起暂停，收起后迟到的音频一律丢弃。
 */
import type { BookFollow } from '../../schema/book-explanation.ts';
import { explorePlan } from '../../schema/book-activity.ts';
import { pageCues } from '../../schema/book-voice-cues.ts';
import type { PaperFeedback } from '../../schema/book-squares.ts';

/** 随题录音在本地解码。没有录音且没有 query 时只留节拍。 */
export interface VoiceClip { text: string; mp3?: string; query?: Record<string, string> }

export class GridVoice {
  private readonly tutor: string;
  private readonly path: string;
  private readonly source?: { b: string; generation: string };
  private readonly queue: { text: string; done(): void; onMissing?(skipBeat: () => void): void }[] = [];
  private readonly clips = new Map<string, Promise<AudioBuffer | undefined>>();
  private lesson?: { id: string; clips: VoiceClip[]; first: number; script?: BookFollow };
  private loading?: AbortController;
  private bell?: GainNode;
  private disposed = false;
  private ctx?: AudioContext;
  private cancel?: () => void;
  private paused = false;
  private readonly holds = new Set<'teacher' | 'review' | 'notebook'>();
  private readonly listeners = new Set<() => void>();

  private readonly synthesize: boolean;
  constructor(tutor: string, source?: { b: string; generation: string }, path: 'grid-voice' | 'prose-voice' = 'grid-voice', synthesize = true) {
    this.tutor = tutor;
    this.source = source;
    this.path = path;
    this.synthesize = synthesize;
  }

  /** 句子按同一原件和安装代次取音。缺音时只留画面节拍。 */
  prepare(zone: string, start: number, firstCue = 0, script?: BookFollow) {
    const plan = explorePlan(zone);
    const bundle = plan?.parts[plan.starts.indexOf(start)]?.work?.program?.bundle;
    const clips = pageCues(zone, start, script).map((text, cue): VoiceClip => bundle
      ? { text, mp3: bundle.clips.find(c => c.text === text)?.mp3 } : ({ text,
      ...(!this.source ? {} : { query: { zone, start: String(start), cue: String(cue), ...this.source } }) }));
    this.open(zone + '/' + start, clips, firstCue, script);
  }

  /** 独立听数只请求随书稿本问的首句。用题号和起点取音，不需要取回示范或后面的句子。 */
  listenNumber(zone: string, start: number) {
    if (this.disposed || !this.source) return Promise.resolve();
    const id = 'number/' + zone + '/' + start;
    this.open(id, [{ text: id, query: { zone, start: String(start), cue: '0', ...this.source } }]);
    return this.speak(id);
  }

  endNumber() {
    if (this.lesson?.id.startsWith('number/')) this.stop();
  }

  /** 观察句另开一组，不预取后续提示和示范。没有录音时只看文字，不能按客户端传来的文本合成。 */
  peek(zone: string, start: number, text: string) {
    const plan = explorePlan(zone);
    const bundle = plan?.parts[plan.starts.indexOf(start)]?.work?.program?.bundle;
    const mp3 = bundle?.clips.find(c => c.text === text)?.mp3;
    const query = this.source && !mp3 ? { ...this.source, zone, start: String(start), peek: '1' } : undefined;
    this.stop();
    this.open('peek/' + zone + '/' + start, [{ text, mp3, query }]);
    return this.speak(text);
  }

  /** 换一组要念的句子，从 first 起先取三句 */
  open(id: string, clips: VoiceClip[], first = 0, script?: BookFollow) {
    if (this.disposed || (this.lesson?.id === id && this.lesson.first === first && this.lesson.script === script)) return;
    this.stop();
    this.unlock();
    this.lesson = { id, clips, first, script };
    this.preload(first);
  }

  private load(text: string, params: Record<string, string>) {
    const ctx = this.ctx;
    if (!ctx || this.clips.has(text)) return;
    const { signal } = this.loading ??= new AbortController();
    const query = new URLSearchParams({ tutor: this.tutor, ...params });
    if (!this.synthesize) query.set('cached', '1');
    this.clips.set(text, fetch('/api/kid/textbook/' + this.path + '?' + query, { signal })
      .then(async res => res.status === 200 ? ctx.decodeAudioData(await res.arrayBuffer()) : undefined)
      .catch(() => undefined));
  }

  private preload(at: number) {
    if (!this.lesson || at < 0) return;
    for (const { text, query, mp3 } of this.lesson.clips.slice(at, at + 3)) {
      const ctx = this.ctx;
      if (mp3 && ctx && !this.clips.has(text)) {
        this.clips.set(text, Promise.resolve().then(() =>
          ctx.decodeAudioData(Uint8Array.from(atob(mp3), c => c.charCodeAt(0)).buffer)).catch(() => undefined));
      } else if (query) this.load(text, query);
    }
  }

  feedback({ text, voice }: PaperFeedback) {
    if (this.disposed || !voice) return;
    this.stop();
    this.unlock();
    this.load(text, { feedback: voice });
    return this.speak(text);
  }

  /** 两声短音只在答卷上新得章时响，和老师的声音一起随离开而停。 */
  award() {
    const ctx = this.ctx;
    if (!ctx || this.disposed || this.paused || ctx.state !== 'running') return;
    const bell = this.bell = ctx.createGain();
    bell.connect(ctx.destination);
    const start = ctx.currentTime;
    for (const [i, hz] of [659, 988].entries()) {
      const note = ctx.createOscillator(), at = start + i * .11;
      note.frequency.value = hz;
      note.connect(bell);
      bell.gain.setValueAtTime(0, at);
      bell.gain.linearRampToValueAtTime(.045, at + .012);
      bell.gain.exponentialRampToValueAtTime(.0001, at + (i ? .28 : .1));
      note.start(at);
      note.stop(at + (i ? .3 : .105));
    }
  }

  /** 从孩子的手势里同步调用。iPad 从后台回来时可能又挂起了。 */
  unlock() {
    if (this.disposed) return;
    try {
      // 直接从原书进来，第一次交卷可能正赶上孩子提问。先准备好解码，等问答结束再播放。
      const ctx = this.ctx ??= new AudioContext();
      if (!this.paused && ctx.state !== 'running') void ctx.resume().catch(() => {});
    } catch { /* 平板禁用 Web Audio 时保留画面节拍。 */ }
  }

  isPaused = () => this.paused;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** 只挂起这道题自己的配音环境，实时老师仍可说话。恢复时保留正在播放的音频位置和排队顺序。 */
  pause(hold: boolean, reason: 'teacher' | 'review' | 'notebook' = 'teacher') {
    // 回看时可以按住老师签提问。松手或翻回当前页都只能解除自己的暂停。
    if (hold) this.holds.add(reason);
    else this.holds.delete(reason);
    const paused = this.holds.size > 0;
    if (this.paused === paused || this.disposed) return;
    this.paused = paused;
    if (this.ctx) void (paused ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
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

  /** 只有公开讲词才提供缺音提示。孩子亲自点继续的页面可以跳过保底节拍。 */
  speak(text: string, onMissing?: (skipBeat: () => void) => void): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.unlock();
    this.preload(this.lesson?.clips.findIndex(c => c.text === text) ?? -1);
    return new Promise(done => {
      this.queue.push({ text, done, onMissing });
      if (!this.cancel) this.play();
    });
  }

  private play() {
    if (this.paused) return;
    const item = this.queue.shift();
    if (!item) return;
    const { text, done } = item;
    let cancelTimer: (() => void) | undefined;
    let src: AudioBufferSourceNode | undefined;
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
      done();
      this.play();
    };
    const stop = () => finish(true);
    this.cancel = stop;
    const ctx = this.ctx, clip = this.clips.get(text);
    const beat = () => {
      cancelTimer = this.after(text.length === 1 ? 320 : text.length * 210, stop);
      item.onMissing?.(stop);
    };
    if (!clip || !ctx) { beat(); return; }
    const start = (buffer: AudioBuffer) => {
      if (this.cancel !== stop) return;
      try {
        src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.onended = () => finish();
        // WebKit 被来电、锁屏暂停后可能不再触发 ended，不能卡在这一格或回来补播。
        cancelTimer = this.after(buffer.duration * 1000 + 180, stop);
        src.start();
      } catch {
        cancelTimer?.();
        src?.disconnect();
        src = undefined;
        beat();
      }
    };
    // 开场和交卷时没有提前取音的机会，留足服务端的 8 秒合成时间。
    // 已预取的后续短句仍然只等一小会，超时或离开后不在下一步补播。
    const opening = !this.lesson || this.lesson.clips[this.lesson.first]?.text === text;
    let expired = false;
    cancelTimer = this.after(opening && this.synthesize ? 8500 : 3200, () => {
      expired = true;
      if (item.onMissing) beat(); else stop();
    });
    void clip.then(buffer => {
      if (expired || this.cancel !== stop) return;
      cancelTimer?.();
      const begin = () => buffer ? start(buffer) : beat();
      if (this.paused) cancelTimer = this.after(0, begin);
      else begin();
    });
  }

  stop() {
    this.loading?.abort();
    this.loading = undefined;
    this.bell?.disconnect();
    this.bell = undefined;
    this.lesson = undefined;
    this.clips.clear();
    const waiting = this.queue.splice(0);
    this.cancel?.();
    for (const item of waiting) item.done();
  }

  dispose() {
    this.disposed = true;
    this.stop();
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = undefined;
  }
}
