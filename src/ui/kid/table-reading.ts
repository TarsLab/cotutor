/**
 * 内联进孩子端。语文字词表在窗里时只取已有录音，连读出声后才允许配后两组。
 * 点读从下载好的整组取完整 MP3 帧，让同一个播放器自然停下，避免定时器切掉尾音。
 */
import type { Box } from '../../schema/index.ts';

type TableItem = { audio: string; offset: number; length: number; end: number };
type GroupMeta = { audio: string; times: number[][]; end: number; items?: TableItem[] };
type PreparedGroup = {
  task: Promise<GroupMeta | null>;
  meta?: GroupMeta | null;
  download: AbortController;
  local?: { file: Blob; src: string; clips: Map<string, string> };
};

/** 初次打开没有保存的窗时先取开头三组，舞台交来窗图后按实测的可见范围更新。 */
export function visibleTableGroups(boxes: (Box | undefined)[], view?: Box | null): number[] {
  const result: number[] = [];
  boxes.forEach((box, k) => {
    if (!box) return;
    if (!view ? result.length < 3 : box[0] < view[2] && box[2] > view[0] && box[1] < view[3] && box[3] > view[1]) result.push(k);
  });
  return result;
}

export class TableReading {
  private groups = new Map<string, PreparedGroup>();
  private visible: string[] = [];
  private current = '';
  private next: string[] = [];
  private request: (url: string) => Promise<GroupMeta | null>;
  private audioUrl: (audio: string) => string;

  constructor(request: (url: string) => Promise<GroupMeta | null>, audioUrl: (audio: string) => string) {
    this.request = request;
    this.audioUrl = audioUrl;
  }

  /** 窗停下时只读缓存。孩子挪窗不会触发配音，也不打断已在连读或暂停的组。 */
  show(urls: string[]): void {
    this.visible = urls;
    this.prune();
    for (const url of urls) this.start(url, true);
  }

  prepare(current: string, next: string[]): void {
    this.current = current;
    this.next = next;
    this.prune();
    for (const url of next) this.start(url, false);
  }

  private prune(): void {
    for (const url of this.groups.keys()) {
      if (url !== this.current && !this.next.includes(url) && !this.visible.includes(url)) this.drop(url);
    }
  }

  private start(url: string, cached: boolean): void {
    const old = this.groups.get(url);
    if (old && (cached || old.meta !== null)) return;
    const task = this.request(cached ? url + '&cached=1' : url).catch(() => null);
    const group = { task, download: new AbortController() };
    this.groups.set(url, group);
    void this.preload(url, group, cached);
  }

  private async preload(url: string, group: PreparedGroup, cached: boolean): Promise<void> {
    const meta = await group.task;
    group.meta = meta?.audio ? meta : null;
    const { signal } = group.download;
    if (signal.aborted) return;
    if (!meta?.audio) {
      // 还在查窗内缓存时开始了连读，缓存未命中再取一次正常配音。
      if (cached && this.next.includes(url)) this.start(url, false);
      return;
    }
    try {
      const response = await fetch(this.audioUrl(meta.audio), { signal });
      if (response.status !== 200) return;
      const blob = await response.blob();
      if (blob.size && !signal.aborted && this.groups.get(url) === group) {
        group.local = { file: blob, src: URL.createObjectURL(blob), clips: new Map() };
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

  /** 单独播放时从零计时，录像也用片段自己的编号。没有校准表时仍按 item 请求。 */
  item(url: string, s: number, count: number): GroupMeta | undefined {
    const meta = this.groups.get(url)?.meta;
    const item = meta?.items?.length === count && meta.times?.[0]?.length === count ? meta.items[s] : undefined;
    if (item?.audio && item.end > 0) return { audio: item.audio, times: [[0]], end: item.end };
  }

  source(url: string, audio: string): string | undefined {
    const group = this.groups.get(url), local = group?.local;
    if (!local) return;
    if (group.meta?.audio === audio) return local.src;
    const previous = local.clips.get(audio);
    if (previous) return previous;
    const item = group.meta?.items?.find(part => part.audio === audio);
    if (!item) return;
    const { offset, length } = item;
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length <= 0 || offset + length > local.file.size) return;
    try {
      const src = URL.createObjectURL(local.file.slice(offset, offset + length, 'audio/mpeg'));
      local.clips.set(audio, src);
      return src;
    } catch { return; }
  }

  drop(url: string): void {
    const group = this.groups.get(url);
    if (!group) return;
    group.download.abort();
    if (group.local) {
      URL.revokeObjectURL(group.local.src);
      for (const src of group.local.clips.values()) URL.revokeObjectURL(src);
    }
    this.groups.delete(url);
  }

  clear(): void {
    this.current = '';
    this.visible = [];
    this.next = [];
    for (const url of this.groups.keys()) this.drop(url);
  }
}
