/** 讲稿预览的播放器：照孩子听到的放一整种讲法。
 *  家长端按随题录音或合成配音的时刻推进步骤。缺失随题录音时只走字幕和动作。
 *  旧题没有配音就用系统朗读，一步一句排队连着念，每句开念时对齐到那一步，句内按估时走。
 *  每一步完整放过一次报 done，审稿页据此记「已核」。 */
import type { GuideStep } from '../../chalk/kit/guide-script.ts';

export interface Track {
  /** 每一步从第几毫秒起 */
  times: number[];
  end: number;
  /** true = 配音的真时刻；false = 按字数估的 */
  exact: boolean;
  /** 随题录音不能退回系统语音。 */
  recorded?: boolean;
  /** 整条配音的地址 */
  src?: string;
}
export interface Segment {
  steps: readonly GuideStep[];
  track: Track;
  from: number;
  /** 放到这一步之前停（不含） */
  to: number;
  /** 配音从这一刻接着放 */
  at?: number;
  onStep(step: number, fraction: number, ms: number): void;
  onDone(step: number): void;
}

export class GuidePlayer {
  rate = 1;
  private token = 0;
  private raf = 0;
  private timer = 0;
  private audio: HTMLAudioElement | null = null;
  private held: SpeechSynthesisUtterance[] = [];
  constructor(private on: { end(): void; status(text: string): void }) {}

  /** 在点击里先放一段无声，之后取到配音再放也出得了声（Safari 要在手势里起声音）。 */
  unlock() {
    const a = (this.audio ??= new Audio());
    a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
    void a.play().catch(() => {});
  }

  /** 在点击里调：Safari 要在手势里起声音。 */
  play(queue: Segment[]) {
    this.stop();
    const token = ++this.token;
    const next = (i: number) => {
      if (token !== this.token) return;
      if (i >= queue.length) {
        this.on.end();
        return;
      }
      const seg = queue[i];
      if (seg.track.src) this.playAudio(seg, token, () => next(i + 1));
      else this.speak(seg, token, () => next(i + 1));
    };
    next(0);
  }

  stop() {
    this.token++;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    if (this.audio) {
      this.audio.pause();
      this.audio.onended = null;
      this.audio.onerror = null;
    }
    if (this.held.length) window.speechSynthesis?.cancel();
    this.held = [];
  }

  setRate(rate: number) {
    this.rate = rate;
    if (this.audio) {
      this.audio.defaultPlaybackRate = rate;
      this.audio.playbackRate = rate;
    }
  }

  private playAudio(seg: Segment, token: number, next: () => void) {
    const a = (this.audio ??= new Audio());
    const url = new URL(seg.track.src!, location.href).href;
    if (a.src !== url) a.src = url;
    a.defaultPlaybackRate = this.rate;
    a.playbackRate = this.rate;
    const start = seg.at ?? seg.track.times[seg.from];
    const stop = seg.to < seg.track.times.length ? seg.track.times[seg.to] : Infinity;
    const seek = () => {
      if (token !== this.token) return;
      try {
        a.currentTime = start / 1000;
      } catch {
        /* 元数据到了再定位 */
      }
    };
    seek();
    if (a.readyState < 1) a.addEventListener('loadedmetadata', seek, { once: true });
    let reported = seg.from - 1;
    const finish = () => {
      if (token !== this.token) return;
      cancelAnimationFrame(this.raf);
      // ended 与最后一次动画帧可能不同步，结束必须停在本段的末步和截止时刻。
      a.onended = null;
      a.onerror = null;
      seg.onStep(seg.to - 1, 1, seg.track.times[seg.to] ?? seg.track.end);
      for (let s = reported + 1; s < seg.to; s++) if (seg.track.times[s] >= start - 50) seg.onDone(s);
      a.pause();
      next();
    };
    const tick = () => {
      if (token !== this.token) return;
      const ms = a.currentTime * 1000;
      if (ms >= stop - 20) return finish();
      const s = stepAt(seg.track, ms, seg.from);
      for (; reported + 1 < s; reported++) if (seg.track.times[reported + 1] >= start - 50) seg.onDone(reported + 1);
      seg.onStep(s, fraction(seg.track, s, ms), ms);
      this.raf = requestAnimationFrame(tick);
    };
    a.onended = finish;
    // 加载失败可能同时触发 error 事件和 play() 拒绝，只接管一次时钟。
    let failed = false;
    const fallback = () => {
      if (token !== this.token || failed) return;
      failed = true;
      cancelAnimationFrame(this.raf);
      a.onended = null;
      if (!seg.track.recorded) this.on.status('配音放不出来，改用系统朗读。');
      this.speak({ ...seg, track: { ...seg.track, src: undefined } }, token, next);
    };
    a.onerror = fallback;
    a.play().then(
      () => {
        if (token === this.token && !failed) tick();
      },
      fallback
    );
  }

  /** 系统朗读：一步一句排队连着念。2 秒内没开念（没有中文声音）就只走字幕和动作。 */
  private speak(seg: Segment, token: number, next: () => void) {
    const synth = seg.track.recorded ? undefined : window.speechSynthesis;
    let step = seg.from,
      anchor = performance.now(),
      mode: 'wait' | 'speech' | 'silent' = synth ? 'wait' : 'silent';
    const length = (s: number) => (s + 1 < seg.track.times.length ? seg.track.times[s + 1] : seg.track.end) - seg.track.times[s];
    const tick = () => {
      if (token !== this.token) return;
      const spent = (performance.now() - anchor) * this.rate;
      if (mode === 'wait') seg.onStep(step, 0, seg.track.times[step]);
      else if (mode === 'speech') seg.onStep(step, Math.min(0.97, spent / length(step)), seg.track.times[step] + Math.min(spent, length(step)));
      else {
        let ms = seg.track.times[step] + spent;
        while (step < seg.to && ms >= seg.track.times[step] + length(step)) {
          seg.onDone(step);
          ms -= length(step);
          anchor += length(step) / this.rate;
          step++;
        }
        if (step >= seg.to) return next();
        seg.onStep(step, fraction(seg.track, step, ms), ms);
      }
      this.raf = requestAnimationFrame(tick);
    };
    const silent = () => {
      if (token !== this.token || mode !== 'wait') return;
      if (this.held.length) synth?.cancel();
      this.held = [];
      this.on.status('这台设备不能朗读，只放字幕和动作。');
      mode = 'silent';
      anchor = performance.now();
    };
    this.held = [];
    if (synth)
      for (let s = seg.from; s < seg.to; s++) {
        const u = new SpeechSynthesisUtterance(seg.steps[s].say);
        u.lang = 'zh-CN';
        u.rate = this.rate;
        u.onstart = () => {
          if (token !== this.token || mode === 'silent') return;
          if (mode === 'wait') this.on.status('');
          mode = 'speech';
          clearTimeout(this.timer);
          for (let k = step; k < s; k++) seg.onDone(k);
          step = s;
          anchor = performance.now();
        };
        u.onend = () => {
          if (token !== this.token || mode !== 'speech' || s !== seg.to - 1) return;
          seg.onDone(s);
          cancelAnimationFrame(this.raf);
          this.held = [];
          next();
        };
        this.held.push(u);
        synth.speak(u);
      }
    else this.on.status(seg.track.recorded ? '随题录音不可用，只放字幕和动作。' : '这台设备不能朗读，只放字幕和动作。');
    this.timer = window.setTimeout(silent, 2000);
    tick();
  }
}

export function stepAt(track: Track, ms: number, from = 0) {
  let s = from;
  while (s + 1 < track.times.length && track.times[s + 1] <= ms) s++;
  return s;
}
export function fraction(track: Track, s: number, ms: number) {
  const end = s + 1 < track.times.length ? track.times[s + 1] : track.end;
  return end > track.times[s] ? Math.max(0, Math.min(1, (ms - track.times[s]) / (end - track.times[s]))) : 1;
}
