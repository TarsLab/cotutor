/**
 * 英语 PDF 点读，内联进孩子端。窗停稳后串行准备少量可见短句和插图，
 * 点中同一处复用正在取的请求。这里只备配音编号和时间，播放、记账仍由孩子点按触发。
 */
import type { Box } from '../../schema/index.ts';
import type { EnglishTarget } from '../stage/protocol.ts';

type EnglishMeta = { audio: string; times?: number[][]; end?: number };

/** 只挑窗内靠中央的三处。跨行句取离中心最近的那一行，不重复占位。 */
export function englishVisible(targets: EnglishTarget[], view: Box): EnglishTarget[] {
  const [l, t, r, b] = view;
  const seen = new Set<string>();
  return targets.filter(({ box: [x, y, right, bottom] }) => right > l && x < r && bottom > t && y < b)
    .map(target => {
      const [x, y, right, bottom] = target.box;
      return { target, distance: Math.hypot(x + right - l - r, y + bottom - t - b) };
    }).sort((a, b) => a.distance - b.distance)
    .map(({ target }) => target).filter(target => {
      const id = 'z' in target ? 'z' + target.z : target.k + '.' + target.s;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }).slice(0, 3);
}

export class EnglishReading {
  private cache = new Map<string, Promise<EnglishMeta | null>>();
  private prepared = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private queue: string[] = [];
  private busy = false;
  private request: (url: string) => Promise<EnglishMeta | null>;
  private allowed: () => boolean;

  constructor(request: (url: string) => Promise<EnglishMeta | null>, allowed: () => boolean) {
    this.request = request;
    this.allowed = allowed;
  }

  load(url: string): Promise<EnglishMeta | null> {
    const previous = this.cache.get(url);
    if (previous) return previous;
    const task = this.request(url).catch(() => null).then(meta => {
      if (!meta?.audio && this.cache.get(url) === task) this.cache.delete(url);
      return meta;
    });
    this.cache.set(url, task);
    return task;
  }

  /** 新窗替掉旧队列，已发出的留给服务端缓存。每次进一课最多主动准备十二处。 */
  prepare(urls: string[]): void {
    clearTimeout(this.timer);
    this.queue = [];
    this.timer = setTimeout(() => {
      this.queue = urls;
      void this.drain();
    }, 800);
  }

  private async drain(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.queue.length && this.prepared.size < 12 && this.allowed()) {
        const url = this.queue.shift()!;
        if (this.prepared.has(url) || this.cache.has(url)) continue;
        this.prepared.add(url);
        if (!await this.load(url)) break;
      }
    } finally { this.busy = false; }
  }

  clear(): void {
    clearTimeout(this.timer);
    this.queue = [];
    this.prepared.clear();
    this.cache.clear();
  }
}
