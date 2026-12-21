/**
 * 内联进孩子端。语文字词表连读时把接下来两组的时间表和声音一起取到设备上。
 * 仍用孩子点按时解锁的播放器。只交付完整文件，赶不上换组就交回浏览器按原地址播放。
 */
type GroupMeta = { audio: string; times: number[][]; end: number };
type PreparedGroup = {
  task: Promise<GroupMeta | null>;
  download: AbortController;
  local?: { audio: string; src: string };
};

export class TableReading {
  private groups = new Map<string, PreparedGroup>();
  private request: (url: string) => Promise<GroupMeta | null>;
  private audioUrl: (audio: string) => string;

  constructor(request: (url: string) => Promise<GroupMeta | null>, audioUrl: (audio: string) => string) {
    this.request = request;
    this.audioUrl = audioUrl;
  }

  /** 当前组的本地地址留给暂停续播，离开播放范围就释放。 */
  prepare(current: string, next: string[]): void {
    for (const url of this.groups.keys()) {
      if (url !== current && !next.includes(url)) this.drop(url);
    }
    for (const url of next) {
      if (this.groups.has(url)) continue;
      const group = { task: this.request(url).catch(() => null), download: new AbortController() };
      this.groups.set(url, group);
      void this.preload(url, group);
    }
  }

  private async preload(url: string, group: PreparedGroup): Promise<void> {
    const meta = await group.task;
    const { signal } = group.download;
    if (!meta?.audio || signal.aborted) return;
    try {
      const response = await fetch(this.audioUrl(meta.audio), { signal });
      if (response.status !== 200) return;
      const blob = await response.blob();
      if (blob.size && !signal.aborted && this.groups.get(url) === group) {
        group.local = { audio: meta.audio, src: URL.createObjectURL(blob) };
      }
    } catch { /* 预取失败只影响这次提前下载，播放时仍可直接取音频。 */ }
  }

  async load(url: string): Promise<GroupMeta | null> {
    const group = this.groups.get(url);
    if (group) {
      // 时间表还没到时共用请求。此时已要播放，不再同时发起整份下载和媒体分段请求。
      if (!group.local) group.download.abort();
      const meta = await group.task;
      if (meta?.audio || this.groups.get(url) !== group) return meta;
      this.drop(url);
    }
    return this.request(url).catch(() => null);
  }

  source(url: string, audio: string): string | undefined {
    const local = this.groups.get(url)?.local;
    return local && local.audio === audio ? local.src : undefined;
  }

  drop(url: string): void {
    const group = this.groups.get(url);
    if (!group) return;
    group.download.abort();
    if (group.local) URL.revokeObjectURL(group.local.src);
    this.groups.delete(url);
  }

  clear(): void {
    for (const url of this.groups.keys()) this.drop(url);
  }
}
